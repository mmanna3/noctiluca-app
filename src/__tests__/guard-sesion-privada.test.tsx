import { act, render } from "@testing-library/react-native";
import { Text } from "react-native";
import GuardSesionPrivada from "@/components/guard-sesion-privada";
import { useSesionPrivada } from "@/hooks/use-sesion-privada";
import { DURACION_SESION_PRIVADA_MS } from "@/privacidad/privacidad-core";
import { CarpetaLocal, EscritoLocal } from "@/sync/tipos";

// La base local se reemplaza por mockDatos fijos; PedirPassword, por un texto
// reconocible (su lógica de red y Face ID no es lo que se prueba acá).
let mockDatos: { carpetas: CarpetaLocal[]; escrito: EscritoLocal | null } | undefined;
const mockConsultasDeEscrito: (string | undefined)[] = [];

jest.mock("@/sync/lecturas", () => ({
	useDatosGuardPrivado: (idEscrito: string | undefined) => {
		mockConsultasDeEscrito.push(idEscrito);
		return mockDatos;
	},
}));

jest.mock("@/components/pedir-password", () => {
	const { Text: TextoRN } = jest.requireActual("react-native");
	return {
		__esModule: true,
		default: ({ motivo }: { motivo?: string }) => <TextoRN>{`PIDE_PASSWORD:${motivo}`}</TextoRN>,
	};
});

const carpetas: CarpetaLocal[] = [
	{ clientId: "pub", serverId: 1, titulo: "pública", version: 1 },
	{ clientId: "priv", serverId: 2, titulo: "privada", version: 1, requiereAutenticacion: true },
];

const escritoPrivado: EscritoLocal = { clientId: "e-priv", serverId: 10, titulo: "", cuerpo: "", version: 1, carpetaId: 2 };

const pantalla = <Text>CONTENIDO</Text>;

const renderGuard = (nombre: string, params?: Record<string, string>) =>
	render(
		<GuardSesionPrivada nombre={nombre} params={params}>
			{pantalla}
		</GuardSesionPrivada>,
	);

beforeEach(() => {
	mockDatos = { carpetas, escrito: null };
	mockConsultasDeEscrito.length = 0;
	useSesionPrivada.getState().limpiarSesion();
	jest.useRealTimers();
});

describe("GuardSesionPrivada", () => {
	it("deja pasar las pantallas que no pueden ser privadas sin consultar la base", async () => {
		const { getByText } = await renderGuard("(tabs)");
		expect(getByText("CONTENIDO")).toBeTruthy();
		expect(mockConsultasDeEscrito).toHaveLength(0);
	});

	it("deja pasar una carpeta pública", async () => {
		const { getByText } = await renderGuard("[carpetaId]/escritos", { carpetaId: "1" });
		expect(getByText("CONTENIDO")).toBeTruthy();
	});

	it("pide la contraseña en una carpeta privada sin sesión", async () => {
		const { getByText, queryByText } = await renderGuard("[carpetaId]/escritos", { carpetaId: "2" });
		expect(getByText("PIDE_PASSWORD:carpeta_privada")).toBeTruthy();
		expect(queryByText("CONTENIDO")).toBeNull();
	});

	it("muestra la carpeta privada con la sesión activa", async () => {
		useSesionPrivada.getState().renovarSesion();
		const { getByText } = await renderGuard("[carpetaId]/escritos", { carpetaId: "2" });
		expect(getByText("CONTENIDO")).toBeTruthy();
	});

	it("no muestra nada mientras la base no respondió", async () => {
		mockDatos = undefined;
		const { queryByText } = await renderGuard("[carpetaId]/escritos", { carpetaId: "2" });
		expect(queryByText("CONTENIDO")).toBeNull();
		expect(queryByText(/PIDE_PASSWORD/)).toBeNull();
	});

	it("bloquea un escrito privado aunque la URL nombre una carpeta pública", async () => {
		mockDatos = { carpetas, escrito: escritoPrivado };
		const { getByText } = await renderGuard("[carpetaId]/escritos/ver/[id]", { carpetaId: "1", id: "10" });
		expect(getByText("PIDE_PASSWORD:carpeta_privada")).toBeTruthy();
		expect(mockConsultasDeEscrito).toContain("10");
	});

	it("pide la contraseña en la papelera", async () => {
		const { getByText } = await renderGuard("papelera");
		expect(getByText("PIDE_PASSWORD:papelera")).toBeTruthy();
	});

	it("al desbloquear muestra la pantalla", async () => {
		const { getByText, findByText } = await renderGuard("[carpetaId]/escritos", { carpetaId: "2" });
		expect(getByText("PIDE_PASSWORD:carpeta_privada")).toBeTruthy();
		await act(async () => useSesionPrivada.getState().renovarSesion());
		expect(await findByText("CONTENIDO")).toBeTruthy();
	});

	describe("vencimiento de la sesión", () => {
		it("no saca de una pantalla ya abierta cuando vence la sesión", async () => {
			jest.useFakeTimers();
			useSesionPrivada.getState().renovarSesion();
			const { getByText, rerender } = await renderGuard("[carpetaId]/escritos", { carpetaId: "2" });
			expect(getByText("CONTENIDO")).toBeTruthy();

			// Vence la sesión y la pantalla se vuelve a renderizar (como con cada autoguardado).
			jest.setSystemTime(Date.now() + DURACION_SESION_PRIVADA_MS + 1000);
			expect(useSesionPrivada.getState().sesionActiva()).toBe(false);
			await act(async () => {
				rerender(
					<GuardSesionPrivada nombre="[carpetaId]/escritos" params={{ carpetaId: "2" }}>
						{pantalla}
					</GuardSesionPrivada>,
				);
			});
			expect(getByText("CONTENIDO")).toBeTruthy();
		});

		it("una pantalla nueva vuelve a pedir la contraseña después del vencimiento", async () => {
			jest.useFakeTimers();
			useSesionPrivada.getState().renovarSesion();
			jest.setSystemTime(Date.now() + DURACION_SESION_PRIVADA_MS + 1000);
			const { getByText } = await renderGuard("[carpetaId]/escritos", { carpetaId: "2" });
			expect(getByText("PIDE_PASSWORD:carpeta_privada")).toBeTruthy();
		});
	});
});
