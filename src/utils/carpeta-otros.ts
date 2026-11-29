import { esCarpetaObjetivos } from "@/utils/objetivos";
import type { CarpetaLocal } from "@/sync/tipos";

/**
 * "otros" es la carpeta por defecto de los escritos sin catalogar (los que se
 * crean con el botón "+" de Inicio). Es una carpeta común, que se reconoce por
 * su nombre: si no existe, se crea sola la primera vez que hace falta.
 */
export const TITULO_CARPETA_OTROS = "otros";

const normalizar = (texto: string): string =>
	texto.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export const esTituloOtros = (titulo: string | undefined): boolean =>
	normalizar(titulo ?? "") === TITULO_CARPETA_OTROS;

export const esCarpetaRaizLocal = (c: CarpetaLocal): boolean =>
	(c.carpetaPadreId === undefined || c.carpetaPadreId === null) && !c.carpetaPadreClientId;

/** La carpeta "otros" (raíz, no privada, no de sistema), si existe. */
export const buscarCarpetaOtros = (carpetas: CarpetaLocal[]): CarpetaLocal | undefined =>
	carpetas
		.filter(
			(c) =>
				esCarpetaRaizLocal(c) &&
				esTituloOtros(c.titulo) &&
				!c.esSistema &&
				!esCarpetaObjetivos(c.propositoCarpeta) &&
				!c.requiereAutenticacion,
		)
		.sort((a, b) => (a.posicion ?? 0) - (b.posicion ?? 0))[0];
