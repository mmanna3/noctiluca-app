import type { EscritoDTO } from "@/api/clients";
import { CarpetaLocal, EscritoLocal } from "@/sync/tipos";

export type MotivoSesionPrivada =
	| "carpeta_privada"
	| "modo_lectura"
	| "papelera"
	| "config_privacidad";

export const DURACION_SESION_PRIVADA_MS = 5 * 60 * 1000;

/**
 * Busca una carpeta por el id que usan las rutas y los DTOs: puede ser el id de
 * servidor (numérico) o el clientId (carpetas creadas offline que todavía no
 * subieron). Los ids vacíos o 0 no matchean nada.
 */
export const buscarCarpeta = (
	carpetas: CarpetaLocal[],
	id: number | string | undefined | null,
): CarpetaLocal | null => {
	if (id === undefined || id === null || id === "" || id === 0) return null;
	const texto = String(id);
	if (/^\d+$/.test(texto)) {
		const porServer = carpetas.find((c) => c.serverId === Number(texto));
		if (porServer) return porServer;
	}
	return carpetas.find((c) => c.clientId === texto) ?? null;
};

const padreDe = (c: CarpetaLocal, carpetas: CarpetaLocal[]): CarpetaLocal | null =>
	buscarCarpeta(carpetas, c.carpetaPadreId) ?? buscarCarpeta(carpetas, c.carpetaPadreClientId);

/**
 * La carpeta y todos sus ancestros, de la carpeta hacia la raíz. Corta si
 * encuentra un ciclo (no debería pasar, pero los datos vienen de afuera).
 */
const cadenaHastaLaRaiz = (carpeta: CarpetaLocal, carpetas: CarpetaLocal[]): CarpetaLocal[] => {
	const cadena: CarpetaLocal[] = [];
	const vistas = new Set<string>();
	let actual: CarpetaLocal | null = carpeta;
	while (actual && !vistas.has(actual.clientId)) {
		vistas.add(actual.clientId);
		cadena.push(actual);
		actual = padreDe(actual, carpetas);
	}
	return cadena;
};

/** Sube la jerarquía (a cualquier profundidad) hasta la carpeta raíz. */
export const carpetaRaizDe = (
	carpetaId: number | string | undefined,
	carpetas: CarpetaLocal[],
): CarpetaLocal | null => {
	const carpeta = buscarCarpeta(carpetas, carpetaId);
	if (!carpeta) return null;
	const cadena = cadenaHastaLaRaiz(carpeta, carpetas);
	return cadena[cadena.length - 1];
};

/**
 * Una carpeta es privada si ella o cualquiera de sus ancestros lo es. Normalmente
 * la marca está en la raíz, pero mirar toda la cadena no deja huecos si algún
 * día se marca una subcarpeta.
 */
export const esCarpetaPrivada = (
	carpetaId: number | string | undefined,
	carpetas: CarpetaLocal[],
): boolean => {
	const carpeta = buscarCarpeta(carpetas, carpetaId);
	if (!carpeta) return false;
	return cadenaHastaLaRaiz(carpeta, carpetas).some((c) => c.requiereAutenticacion === true);
};

/**
 * Mira tanto `carpetaId` como `carpetaClientId`: un escrito creado offline tiene
 * `carpetaId` vacío (o 0 en el DTO) y solo el clientId de su carpeta.
 */
export const escritoEsPrivado = (
	escrito: EscritoLocal | EscritoDTO,
	carpetas: CarpetaLocal[],
): boolean =>
	esCarpetaPrivada(escrito.carpetaId, carpetas) ||
	esCarpetaPrivada(escrito.carpetaClientId, carpetas);

/**
 * Decide si la ruta necesita la sesión privada. `escrito` es el de la ruta, si
 * hay uno: se mira aparte porque el `carpetaId` de la URL lo pone quien navega
 * (`/1/escritos/ver/<escrito de una carpeta privada>` no tiene que pasar).
 */
export const evaluarDestinoPrivado = (
	pathname: string,
	params: Record<string, string | undefined>,
	carpetas: CarpetaLocal[],
	escrito?: EscritoLocal | EscritoDTO | null,
): MotivoSesionPrivada | null => {
	const ruta = pathname.replace(/\/+$/, "") || "/";

	if (ruta === "/modo-lectura") return "modo_lectura";
	if (ruta === "/carpetas-privadas") return "config_privacidad";
	if (ruta === "/papelera" || ruta.startsWith("/papelera/")) return "papelera";

	const carpetaId = params.carpetaId;
	if (carpetaId && esCarpetaPrivada(carpetaId, carpetas)) return "carpeta_privada";
	if (escrito && escritoEsPrivado(escrito, carpetas)) return "carpeta_privada";

	return null;
};

/**
 * Arma la ruta de una pantalla del Stack a partir de su nombre de archivo
 * (`[carpetaId]/escritos/ver/[id]`) y sus parámetros: `/2/escritos/ver/abc`.
 */
export const rutaDePantalla = (
	nombre: string,
	params: Record<string, string | undefined> | undefined,
): string => {
	const conParams = nombre
		.replace(/\[([^\]]+)\]/g, (_, clave: string) => params?.[clave] ?? "")
		.replace(/(^|\/)index$/, "");
	return `/${conParams}`.replace(/\/+$/, "") || "/";
};

/**
 * Pantallas que pueden necesitar la sesión privada. Las demás (pestañas,
 * hábitos, objetivos…) ni siquiera consultan la base para decidir.
 */
export const pantallaPuedeSerPrivada = (
	nombre: string,
	params: Record<string, string | undefined> | undefined,
): boolean => {
	const ruta = rutaDePantalla(nombre, params);
	return (
		!!params?.carpetaId ||
		ruta === "/modo-lectura" ||
		ruta === "/carpetas-privadas" ||
		ruta === "/papelera" ||
		ruta.startsWith("/papelera/")
	);
};

export const filtrarEscritosPublicos = <T extends EscritoLocal | EscritoDTO>(
	escritos: T[],
	carpetas: CarpetaLocal[],
): T[] => escritos.filter((e) => !escritoEsPrivado(e, carpetas));

export const etiquetaMotivoSesionPrivada = (motivo: MotivoSesionPrivada): string => {
	switch (motivo) {
	case "carpeta_privada":
		return "Esta carpeta es privada";
	case "modo_lectura":
		return "Modo lectura";
	case "papelera":
		return "Papelera";
	case "config_privacidad":
		return "Carpetas privadas";
	}
};

/**
 * El backend contesta los rechazos de Auth (contraseña incorrecta, etc.) con 400 y
 * `{ exito: false, error }`, y el cliente generado lo convierte en una excepción.
 * Si el error es ese rechazo, devuelve la respuesta del backend; si es otra cosa
 * (red, 500…), `undefined`.
 */
export const rechazoDelBackend = (
	error: unknown,
): { exito: false; error?: string } | undefined => {
	const e = error as { isApiException?: boolean; status?: number; response?: string } | null;
	if (!e || e.isApiException !== true || e.status !== 400) return undefined;
	try {
		const cuerpo = JSON.parse(e.response ?? "") as { error?: unknown } | null;
		const mensaje = typeof cuerpo?.error === "string" && cuerpo.error ? cuerpo.error : undefined;
		return { exito: false, error: mensaje };
	} catch {
		return { exito: false };
	}
};

/** Chequeo antes de mandar el cambio de contraseña. Devuelve el error a mostrar, o null. */
export const errorEnPasswordNueva = (nueva: string, repetida: string): string | null => {
	if (nueva.trim() === "") return "Escribí la contraseña nueva";
	if (nueva !== repetida) return "Las contraseñas nuevas no coinciden";
	return null;
};
