import type { CarpetaLocal } from "@/sync/tipos";
import { buscarCarpetaOtros, esCarpetaRaizLocal, TITULO_CARPETA_OTROS } from "@/utils/carpeta-otros";
import { esCarpetaObjetivos } from "@/utils/objetivos";

/** Una carpeta elegible como destino; `carpeta` vacía = "otros" todavía no creada. */
export interface OpcionCarpeta {
	clave: string;
	ruta: string;
	carpeta?: CarpetaLocal;
	esSubcarpeta: boolean;
	esPrivada: boolean;
}

const porPosicion = (a: CarpetaLocal, b: CarpetaLocal) => (a.posicion ?? 0) - (b.posicion ?? 0);

const esHijaDe = (hija: CarpetaLocal, padre: CarpetaLocal): boolean =>
	(hija.carpetaPadreClientId !== undefined && hija.carpetaPadreClientId === padre.clientId) ||
	(hija.carpetaPadreId !== undefined && hija.carpetaPadreId !== null && hija.carpetaPadreId === padre.serverId);

/**
 * Lista plana de destinos: "otros" primero, después cada carpeta raíz seguida de
 * sus subcarpetas. Deja afuera las carpetas de objetivos (tienen su propia tab).
 */
export const opcionesDeCarpetas = (carpetas: CarpetaLocal[]): OpcionCarpeta[] => {
	const elegibles = carpetas.filter((c) => !esCarpetaObjetivos(c.propositoCarpeta));
	const otros = buscarCarpetaOtros(elegibles);
	const raices = elegibles.filter((c) => esCarpetaRaizLocal(c) && c !== otros).sort(porPosicion);

	const opciones: OpcionCarpeta[] = [
		otros
			? { clave: otros.clientId, ruta: `/${otros.titulo}`, carpeta: otros, esSubcarpeta: false, esPrivada: false }
			: { clave: "otros-nueva", ruta: `/${TITULO_CARPETA_OTROS}`, esSubcarpeta: false, esPrivada: false },
	];
	for (const raiz of raices) {
		const esPrivada = raiz.requiereAutenticacion === true;
		opciones.push({ clave: raiz.clientId, ruta: `/${raiz.titulo}`, carpeta: raiz, esSubcarpeta: false, esPrivada });
		for (const hija of elegibles.filter((c) => esHijaDe(c, raiz)).sort(porPosicion)) {
			opciones.push({
				clave: hija.clientId,
				ruta: `/${raiz.titulo}/${hija.titulo}`,
				carpeta: hija,
				esSubcarpeta: true,
				esPrivada,
			});
		}
	}
	return opciones;
};
