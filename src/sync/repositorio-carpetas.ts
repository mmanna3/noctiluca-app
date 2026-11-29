import { carpetasDb, encolarOperacion, escritosDb } from "./db";
import { nuevoId } from "./ids";
import { compactar } from "./outbox";
import { sincronizarPronto } from "./sync-engine";
import { CarpetaLocal } from "./tipos";
import { buscarCarpetaOtros, TITULO_CARPETA_OTROS } from "@/utils/carpeta-otros";

/** Payload de upsert de carpeta que espera el backend (CarpetaSyncPayload). */
const payloadDeCarpeta = (c: CarpetaLocal, carpetaPadreClientId?: string) => ({
	titulo: c.titulo,
	requiereAutenticacion: c.requiereAutenticacion ?? false,
	posicion: c.posicion ?? 0,
	criterioDeOrden: c.criterioDeOrden ?? 1,
	carpetaPadreClientId,
	propositoCarpeta: c.propositoCarpeta,
});

/**
 * Alta offline de una carpeta (o subcarpeta). Devuelve el clientId.
 * `carpetaPadreClientId` permite anidar bajo una carpeta creada offline que
 * todavía no tiene `serverId` asignado (aún no sincronizó).
 */
export const crearCarpetaLocal = async (params: {
	titulo: string;
	carpetaPadreId?: number;
	carpetaPadreClientId?: string;
}): Promise<string> => {
	const clientId = nuevoId();

	const carpetaPadreClientId =
		params.carpetaPadreClientId ??
		(params.carpetaPadreId !== undefined
			? (await carpetasDb.porServerId(params.carpetaPadreId))?.clientId
			: undefined);

	const esRaiz = params.carpetaPadreId === undefined && carpetaPadreClientId === undefined;
	const todas = await carpetasDb.todas();
	const hermanas = todas.filter((c) =>
		esRaiz
			? c.carpetaPadreId === undefined || c.carpetaPadreId === null
			: (params.carpetaPadreId !== undefined && c.carpetaPadreId === params.carpetaPadreId) ||
				(carpetaPadreClientId !== undefined && c.carpetaPadreClientId === carpetaPadreClientId),
	);
	const posicion = hermanas.reduce((max, c) => Math.max(max, c.posicion ?? 0), 0) + 1;

	const carpeta: CarpetaLocal = {
		clientId,
		titulo: params.titulo,
		version: 0,
		posicion,
		criterioDeOrden: 1,
		carpetaPadreId: params.carpetaPadreId,
		carpetaPadreClientId,
		esSistema: false,
		requiereAutenticacion: false,
		pendiente: true,
	};

	await carpetasDb.put(carpeta);
	await encolarOperacion(clientId, compactar, {
		clientOpId: nuevoId(),
		entityType: "carpeta",
		operation: "upsert",
		clientEntityId: clientId,
		clientTimestamp: new Date().toISOString(),
		payload: payloadDeCarpeta(carpeta, carpetaPadreClientId),
		intentos: 0,
	});

	void sincronizarPronto();
	return clientId;
};

let creandoOtros: Promise<CarpetaLocal> | null = null;

/**
 * Devuelve la carpeta "otros" (la de los escritos sin catalogar), creándola
 * offline si todavía no existe. Serializa las llamadas para no crear dos.
 */
export const obtenerOCrearCarpetaOtros = async (): Promise<CarpetaLocal> => {
	const existente = buscarCarpetaOtros(await carpetasDb.todas());
	if (existente) return existente;
	if (!creandoOtros) {
		creandoOtros = (async () => {
			const clientId = await crearCarpetaLocal({ titulo: TITULO_CARPETA_OTROS });
			const creada = await carpetasDb.porClientId(clientId);
			if (!creada) throw new Error("No se pudo crear la carpeta 'otros'");
			return creada;
		})().finally(() => {
			creandoOtros = null;
		});
	}
	return creandoOtros;
};

/** Resultado de intentar borrar una carpeta. */
export type ResultadoEliminarCarpeta =
	| { eliminada: true }
	| { eliminada: false; escritosEnTacho: number };

/**
 * Borra una carpeta vacía (y limpia localmente sus descendientes), offline-first.
 *
 * Si le quedan escritos en el tacho no la borra: en el servidor, borrar la
 * carpeta borra en cascada sus escritos (también los del tacho) sin dejar
 * rastro para los otros dispositivos, y el tacho dejaría de ser recuperable.
 */
export const eliminarCarpetaLocal = async (clientId: string): Promise<ResultadoEliminarCarpeta> => {
	const carpeta = await carpetasDb.porClientId(clientId);
	if (!carpeta) return { eliminada: true };

	// Recolectar subcarpetas descendientes (por serverId o clientId del padre) para limpieza local.
	const todas = await carpetasDb.todas();
	const aBorrar = new Set<string>([clientId]);
	let cambio = true;
	while (cambio) {
		cambio = false;
		for (const c of todas) {
			const padre = todas.find(
				(p) =>
					(p.serverId !== undefined && p.serverId === c.carpetaPadreId) ||
					(c.carpetaPadreClientId !== undefined && p.clientId === c.carpetaPadreClientId),
			);
			if (padre && aBorrar.has(padre.clientId) && !aBorrar.has(c.clientId)) {
				aBorrar.add(c.clientId);
				cambio = true;
			}
		}
	}

	const escritos = await escritosDb.todos();
	const deLaCarpeta = escritos.filter(
		(e) =>
			(e.carpetaClientId !== undefined && aBorrar.has(e.carpetaClientId)) ||
			todas.some((c) => aBorrar.has(c.clientId) && c.serverId !== undefined && c.serverId === e.carpetaId),
	);
	const escritosEnTacho = deLaCarpeta.filter((e) => e.estaEnPapelera).length;
	if (escritosEnTacho > 0) return { eliminada: false, escritosEnTacho };

	for (const e of deLaCarpeta) await escritosDb.delete(e.clientId);

	for (const id of aBorrar) await carpetasDb.delete(id);

	await encolarOperacion(clientId, compactar, {
		clientOpId: nuevoId(),
		entityType: "carpeta",
		operation: "delete",
		clientEntityId: clientId,
		baseVersion: carpeta.version,
		clientTimestamp: new Date().toISOString(),
		payload: {},
		intentos: 0,
	});

	void sincronizarPronto();
	return { eliminada: true };
};
