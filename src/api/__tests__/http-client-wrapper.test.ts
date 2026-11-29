jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
jest.mock("react-native-toast-message", () => ({ show: jest.fn() }));

import { HttpClientWrapper } from "../http-client-wrapper";
import { useEstadoSync } from "@/sync/estado-sync";
import { useAuth } from "@/hooks/use-auth";

const respuesta = (status: number) => ({ status }) as Response;

beforeEach(() => {
	useEstadoSync.setState({ solicitudesActivas: 0 });
	useAuth.setState({ token: "t", logout: jest.fn() });
});

describe("HttpClientWrapper: contador de solicitudes activas", () => {
	test("un 401 descuenta una sola vez (no apaga 'Guardando…' de otra solicitud en curso)", async () => {
		let resolverOtra!: (r: Response) => void;
		global.fetch = jest
			.fn()
			.mockImplementationOnce(() => new Promise<Response>((r) => (resolverOtra = r)))
			.mockImplementationOnce(async () => respuesta(401));
		const cliente = new HttpClientWrapper();

		const otra = cliente.fetch("http://x/api/Sync/cambios");
		await expect(cliente.fetch("http://x/api/Sync/aplicar")).rejects.toThrow("Token vencido");
		expect(useEstadoSync.getState().solicitudesActivas).toBe(1);

		resolverOtra(respuesta(200));
		await otra;
		expect(useEstadoSync.getState().solicitudesActivas).toBe(0);
	});

	test("un error de red también descuenta", async () => {
		global.fetch = jest.fn().mockRejectedValue(new TypeError("Failed to fetch"));
		await expect(new HttpClientWrapper().fetch("http://x/api/Sync/cambios")).rejects.toThrow();
		expect(useEstadoSync.getState().solicitudesActivas).toBe(0);
	});
});
