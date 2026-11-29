/**
 * Base local en memoria con la misma interfaz que `../db.ts`, para testear el
 * motor de sync y los repositorios sin SQLite. Se usa con `jest.mock("../db")`
 * (o la ruta que corresponda): Jest toma este archivo automáticamente.
 */
import {
	CarpetaLocal,
	EscritoLocal,
	HabitoLocal,
	ItemObjetivoLocal,
	ListaObjetivoLocal,
	OperacionOutbox,
	RegistroHabitoLocal,
} from "../tipos";

const tabla = <T extends { clientId: string }>() => {
	const filas = new Map<string, T>();
	return {
		filas,
		todos: async (): Promise<T[]> => [...filas.values()].map((f) => ({ ...f })),
		porClientId: async (clientId: string): Promise<T | undefined> => {
			const f = filas.get(clientId);
			return f ? { ...f } : undefined;
		},
		put: async (f: T): Promise<void> => {
			filas.set(f.clientId, { ...f });
		},
		delete: async (clientId: string): Promise<void> => {
			filas.delete(clientId);
		},
	};
};

const escritos = tabla<EscritoLocal>();
const carpetas = tabla<CarpetaLocal>();
const habitos = tabla<HabitoLocal>();
const registros = tabla<RegistroHabitoLocal>();
const listas = tabla<ListaObjetivoLocal>();
const items = tabla<ItemObjetivoLocal>();
const outbox = new Map<string, OperacionOutbox>();
const meta = new Map<string, string>();

export const escritosDb = {
	...escritos,
	porServerId: async (serverId: number) => [...escritos.filas.values()].find((e) => e.serverId === serverId),
};
export const carpetasDb = {
	...carpetas,
	todas: carpetas.todos,
	porServerId: async (serverId: number) => [...carpetas.filas.values()].find((c) => c.serverId === serverId),
};
export const habitosDb = habitos;
export const registrosHabitoDb = {
	...registros,
	porHabitoYFecha: async (habitoClientId: string, fecha: string) =>
		[...registros.filas.values()].find((r) => r.habitoClientId === habitoClientId && r.fecha === fecha),
	deletePorHabito: async (habitoClientId: string) => {
		for (const r of [...registros.filas.values()]) if (r.habitoClientId === habitoClientId) registros.filas.delete(r.clientId);
	},
};
export const listasObjetivoDb = { ...listas, todas: listas.todos };
export const itemsObjetivoDb = items;

export const outboxDb = {
	todas: async (): Promise<OperacionOutbox[]> => [...outbox.values()].map((o) => ({ ...o })),
	porEntidad: async (clientEntityId: string) =>
		[...outbox.values()].filter((o) => o.clientEntityId === clientEntityId).map((o) => ({ ...o })),
	contarActivas: async () => [...outbox.values()].filter((o) => !o.muerta).length,
	contarMuertas: async () => [...outbox.values()].filter((o) => o.muerta).length,
	revivirMuertas: async () => {
		for (const o of outbox.values()) if (o.muerta) outbox.set(o.clientOpId, { ...o, muerta: false, intentos: 0 });
	},
	put: async (o: OperacionOutbox) => {
		outbox.set(o.clientOpId, { ...o });
	},
	deletePorEntidad: async (clientEntityId: string) => {
		for (const o of [...outbox.values()]) if (o.clientEntityId === clientEntityId) outbox.delete(o.clientOpId);
	},
	delete: async (clientOpId: string) => {
		outbox.delete(clientOpId);
	},
};

export const encolarOperacion = async (
	clientEntityId: string,
	compactar: (pendientes: OperacionOutbox[], nueva: OperacionOutbox) => OperacionOutbox[],
	nueva: OperacionOutbox,
): Promise<void> => {
	const compactadas = compactar(await outboxDb.porEntidad(clientEntityId), nueva);
	await outboxDb.deletePorEntidad(clientEntityId);
	for (const op of compactadas) await outboxDb.put(op);
};

export const notificarCambio = (): void => {};
export const suscribirseACambios = (): (() => void) => () => {};
export const leerCursor = async (): Promise<number> => Number(meta.get("cursor") ?? "0");
export const guardarCursor = async (cursor: number): Promise<void> => {
	meta.set("cursor", String(cursor));
};
export const obtenerDeviceId = async (): Promise<string> => "dispositivo-de-prueba";

/** Vacía todas las tablas (llamar en `beforeEach`). */
export const __reiniciar = (): void => {
	for (const t of [escritos, carpetas, habitos, registros, listas, items]) t.filas.clear();
	outbox.clear();
	meta.clear();
};
