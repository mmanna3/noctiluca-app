import { SyncPullDTO, SyncPushDTO, SyncPushResultDTO } from "@/api/clients";

const mockCambios = jest.fn();
const mockAplicar = jest.fn();
const mockToast = jest.fn();

jest.mock("../db");
jest.mock("@/api/api", () => ({
	api: {
		cambios: (...args: unknown[]) => mockCambios(...args),
		aplicar: (...args: unknown[]) => mockAplicar(...args),
	},
}));
jest.mock("@react-native-community/netinfo", () => ({ addEventListener: jest.fn() }));
jest.mock("../widgets-objetivos", () => ({ actualizarWidgetsObjetivos: jest.fn() }));
jest.mock("react-native-toast-message", () => ({ show: (...args: unknown[]) => mockToast(...args) }));

const db = require("../db") as typeof import("../db") & { __reiniciar: () => void };
const { sincronizar, iniciarSync } = require("../sync-engine") as typeof import("../sync-engine");
const { guardarEscritoLocal } = require("../repositorio-escritos") as typeof import("../repositorio-escritos");
const { useAuth } = require("@/hooks/use-auth") as typeof import("@/hooks/use-auth");
const { useEstadoSync } = require("../estado-sync") as typeof import("../estado-sync");

const ID = "escrito-1";

/** Deja que corran las sincronizaciones encadenadas (la que se pide mientras otra está en curso). */
const esperarSyncs = async () => {
	for (let i = 0; i < 50; i++) await new Promise((r) => setTimeout(r, 0));
};

const pullVacio = () => new SyncPullDTO({ cursor: 10, hayMas: false });

const escritoServidor = (titulo: string, cuerpo: string, version: number) =>
	({
		id: 7,
		clientId: ID,
		titulo,
		cuerpo,
		carpetaClientId: "carpeta-1",
		version,
		estaEnPapelera: false,
	}) as never;

const resultado = (clientOpId: string, estado: string, version?: number) =>
	new SyncPushResultDTO({
		cursor: 10,
		resultados: [{ clientOpId, clientEntityId: ID, estado, serverId: 7, version } as never],
	});

beforeEach(async () => {
	db.__reiniciar();
	mockCambios.mockReset();
	mockAplicar.mockReset();
	mockToast.mockReset();
	useAuth.setState({ token: "token", isAuthenticated: true });
	useEstadoSync.setState({ online: true, sincronizando: false, syncInicialCompleto: false });
	await db.escritosDb.put({
		clientId: ID,
		serverId: 7,
		titulo: "título",
		cuerpo: "versión vieja",
		carpetaClientId: "carpeta-1",
		version: 1,
		estaEnPapelera: false,
		pendiente: false,
	});
});

describe("sincronizar: ediciones durante el envío", () => {
	test("si se sigue escribiendo mientras viaja el cambio, el pull no pisa el texto nuevo", async () => {
		await guardarEscritoLocal({ clientId: ID, titulo: "título", cuerpo: "A" });
		await esperarSyncs();
		mockAplicar.mockReset();
		mockCambios.mockReset();

		// Primer envío: mientras el servidor procesa "A", se escribe "AB".
		mockAplicar.mockImplementationOnce(async (dto: SyncPushDTO) => {
			await guardarEscritoLocal({ clientId: ID, titulo: "título", cuerpo: "AB" });
			return resultado(dto.operaciones![0].clientOpId!, "aplicado", 2);
		});
		// El pull trae lo que el servidor tiene: "A".
		mockCambios.mockResolvedValueOnce(
			new SyncPullDTO({ cursor: 2, hayMas: false, escritos: [escritoServidor("título", "A", 2)] }),
		);
		mockAplicar.mockImplementationOnce(async (dto: SyncPushDTO) =>
			resultado(dto.operaciones![0].clientOpId!, "aplicado", 3),
		);
		mockCambios.mockResolvedValue(pullVacio());

		await sincronizar();
		await esperarSyncs();

		const local = await db.escritosDb.porClientId(ID);
		expect(local?.cuerpo).toBe("AB");

		// El segundo envío parte de la versión que confirmó el primero (no es un "conflicto").
		const segundoEnvio = mockAplicar.mock.calls[1][0] as SyncPushDTO;
		expect(segundoEnvio.operaciones![0].payload).toMatchObject({ cuerpo: "AB" });
		expect(segundoEnvio.operaciones![0].baseVersion).toBe(2);
		expect(local?.version).toBe(3);
		expect(local?.pendiente).toBe(false);
		expect(await db.outboxDb.todas()).toHaveLength(0);
	});
});

describe("sincronizar: cambio rechazado por uno más nuevo de otro dispositivo", () => {
	test("trae todo de nuevo y guarda lo escrito acá como copia en conflicto", async () => {
		mockAplicar.mockImplementation(async () => new SyncPushResultDTO({ cursor: 10, resultados: [] }));
		mockCambios.mockResolvedValue(pullVacio());
		await guardarEscritoLocal({ clientId: ID, titulo: "título", cuerpo: "lo que escribí offline" });
		await esperarSyncs();
		await db.guardarCursor(50);
		mockAplicar.mockReset();
		mockCambios.mockReset();

		mockAplicar.mockImplementationOnce(async (dto: SyncPushDTO) =>
			resultado(dto.operaciones![0].clientOpId!, "rechazado", 5),
		);
		mockAplicar.mockImplementation(async (dto: SyncPushDTO) =>
			new SyncPushResultDTO({
				cursor: 10,
				resultados: (dto.operaciones ?? []).map((o) => ({ clientOpId: o.clientOpId, estado: "aplicado", version: 1 }) as never),
			}),
		);
		mockCambios.mockImplementation(async (desde: number) =>
			desde === 0
				? new SyncPullDTO({ cursor: 50, hayMas: false, escritos: [escritoServidor("título", "lo del otro dispositivo", 5)] })
				: pullVacio(),
		);

		await sincronizar();
		await esperarSyncs();

		// Pull completo (desde 0): la versión ganadora puede ser anterior al cursor.
		expect(mockCambios).toHaveBeenCalledWith(0);
		const todos = await db.escritosDb.todos();
		const original = todos.find((e) => e.clientId === ID);
		const copia = todos.find((e) => e.clientId !== ID);
		expect(original?.cuerpo).toBe("lo del otro dispositivo");
		expect(copia?.titulo).toBe("título (conflicto)");
		expect(copia?.cuerpo).toBe("lo que escribí offline");
		expect(copia?.carpetaClientId).toBe("carpeta-1");
		expect(mockToast).toHaveBeenCalled();
	});

	test("si el texto no cambió (solo se movió al tacho, por ejemplo), no crea copia", async () => {
		mockAplicar.mockImplementationOnce(async (dto: SyncPushDTO) =>
			resultado(dto.operaciones![0].clientOpId!, "rechazado", 5),
		);
		mockCambios.mockResolvedValue(
			new SyncPullDTO({ cursor: 50, hayMas: false, escritos: [escritoServidor("título", "versión vieja", 5)] }),
		);
		await db.outboxDb.put({
			clientOpId: "op-1",
			entityType: "escrito",
			operation: "upsert",
			clientEntityId: ID,
			baseVersion: 1,
			clientTimestamp: new Date().toISOString(),
			payload: { titulo: "título", cuerpo: "versión vieja", estaEnPapelera: true },
			intentos: 0,
		});

		await sincronizar();
		await esperarSyncs();

		expect(await db.escritosDb.todos()).toHaveLength(1);
		expect(mockToast).not.toHaveBeenCalled();
	});
});

describe("sincronizar: errores repetidos", () => {
	test("después de 5 errores la operación queda muerta y se cuenta aparte", async () => {
		await db.outboxDb.put({
			clientOpId: "op-1",
			entityType: "escrito",
			operation: "upsert",
			clientEntityId: ID,
			baseVersion: 1,
			clientTimestamp: new Date().toISOString(),
			payload: { titulo: "t", cuerpo: "c" },
			intentos: 4,
		});
		mockAplicar.mockResolvedValue(resultado("op-1", "error"));
		mockCambios.mockResolvedValue(pullVacio());

		await sincronizar();
		await esperarSyncs();

		expect(useEstadoSync.getState().muertas).toBe(1);
		expect(useEstadoSync.getState().pendientes).toBe(0);
	});
});

describe("iniciarSync", () => {
	test("si ya estaba iniciado (arrancó sin sesión), al volver a llamarlo sincroniza igual", async () => {
		mockCambios.mockResolvedValue(pullVacio());
		useAuth.setState({ token: null });
		iniciarSync();
		await esperarSyncs();
		expect(mockCambios).not.toHaveBeenCalled();

		// Login: ahora hay token.
		useAuth.setState({ token: "token" });
		iniciarSync();
		await esperarSyncs();
		expect(mockCambios).toHaveBeenCalled();
	});
});

describe("retrasoReintentoMs", () => {
	test("crece al doble desde 15 s y se queda en 5 min", () => {
		const { retrasoReintentoMs } = require("../sync-engine") as typeof import("../sync-engine");
		expect([1, 2, 3, 4, 5, 6, 10].map(retrasoReintentoMs)).toEqual([
			15_000, 30_000, 60_000, 120_000, 240_000, 300_000, 300_000,
		]);
	});
});
