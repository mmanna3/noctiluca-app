import Toast from "react-native-toast-message";
import { router } from "expo-router";
import { useAuth } from "@/hooks/use-auth";
import { useEstadoSync } from "@/sync/estado-sync";

export class HttpClientWrapper {
	private publicRoutes = ["/api/Auth/login", "/api/Publico"];

	fetch(url: RequestInfo, init?: RequestInit): Promise<Response> {
		const token = useAuth.getState().token;
		const isPublicRoute = this.isPublicRoute(url.toString());

		if (token && !isPublicRoute) {
			if (!init) {
				init = {};
			}
			if (!init.headers) {
				init.headers = {};
			}

			const headers =
				init.headers instanceof Headers
					? Object.fromEntries(init.headers.entries())
					: (init.headers as Record<string, string>);

			init.headers = {
				...headers,
				Authorization: `Bearer ${token}`,
			};
		}

		const { incrementarSolicitudes, decrementarSolicitudes } = useEstadoSync.getState();
		incrementarSolicitudes();
		// Se descuenta una sola vez por solicitud: antes, un 401/403 descontaba en el
		// `then` y otra vez en el `catch` (por el throw), y "Guardando…" se apagaba
		// antes de tiempo si había otras solicitudes en curso.
		return fetch(url as RequestInfo, init)
			.finally(() => decrementarSolicitudes())
			.then(async (response) => {
				if (response.status === 401 && !isPublicRoute) {
					useAuth.getState().logout();
					Toast.show({ type: "error", text1: "Token vencido" });
					router.replace("/login");
					throw new Error("Token vencido");
				} else if (response.status === 403 && !isPublicRoute) {
					useAuth.getState().logout();
					Toast.show({ type: "error", text1: "Usuario no tiene permisos" });
					router.replace("/login");
					throw new Error("Usuario no tiene permisos");
				}
				return response;
			});
	}

	private isPublicRoute(url: string): boolean {
		return this.publicRoutes.some((route) => url.includes(route));
	}
}
