import { EstadoGuardado } from "@/sync/tipos";

const textoGlobal: Record<EstadoGuardado, string> = {
	guardado: "Sincronizado ✓",
	guardando: "Pendiente de subir",
	pendiente: "Pendiente de subir",
	"sin-conexion": "Sin conexión",
	error: "Error al sincronizar",
};

export interface EntradaIndicador {
	estado: EstadoGuardado;
	online: boolean;
	guardando: boolean;
	muertas: number;
	syncInicialCompleto: boolean;
}

interface VistaIndicador {
	etiqueta: string;
	claseTexto: string;
	/** Tocar reintenta las operaciones que el motor dejó de intentar solo. */
	reintentaMuertas: boolean;
}

/**
 * Qué dice el indicador de arriba a la derecha. Lo más importante es no decir
 * "Sincronizado ✓" cuando hay cambios que no llegaron al servidor.
 */
export const vistaIndicador = ({ estado, online, guardando, muertas, syncInicialCompleto }: EntradaIndicador): VistaIndicador => {
	if (guardando) return { etiqueta: "Guardando…", claseTexto: "text-gray-500", reintentaMuertas: false };
	if (muertas > 0) {
		const etiqueta = muertas === 1 ? "1 cambio sin subir · reintentar" : `${muertas} cambios sin subir · reintentar`;
		return { etiqueta, claseTexto: "text-red-500", reintentaMuertas: true };
	}
	if (!online) return { etiqueta: "Sin conexión", claseTexto: "text-amber-600", reintentaMuertas: false };
	// Antes del primer sync el estado todavía no dice nada (no hay nada "pendiente de subir").
	if (!syncInicialCompleto && estado !== "error") {
		return { etiqueta: "Conectando…", claseTexto: "text-gray-500", reintentaMuertas: false };
	}
	if (estado === "error") return { etiqueta: textoGlobal.error, claseTexto: "text-red-500", reintentaMuertas: false };
	if (estado === "guardado") return { etiqueta: textoGlobal.guardado, claseTexto: "text-gray-500", reintentaMuertas: false };
	return { etiqueta: textoGlobal[estado], claseTexto: "text-amber-600", reintentaMuertas: false };
};
