import { outboxDb } from "./db";
import { refrescarPendientes } from "./estado-sync";
import { sincronizarPronto } from "./sync-engine";

/** Dispara una sincronización manual (ej. botón del indicador de sync). */
export const pedirSync = (): void => {
	sincronizarPronto();
};

/**
 * Reintento manual: vuelve a encolar las operaciones que el motor dejó de
 * intentar después de 5 errores y sincroniza.
 */
export const reintentarNoSubidos = async (): Promise<void> => {
	await outboxDb.revivirMuertas();
	await refrescarPendientes();
	sincronizarPronto();
};
