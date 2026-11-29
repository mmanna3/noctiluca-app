import { CarpetaDTO, EscritoDTO, ListaObjetivoDTO, TipoListaObjetivoEnum } from "@/api/clients";
import { buscarEscritosDesde } from "./busqueda-core";
import { carpetasDb, escritosDb, habitosDb, itemsObjetivoDb, listasObjetivoDb, registrosHabitoDb } from "./db";
import {
	aEscritoDTO,
	carpetaDesde,
	carpetaPorPropositoDesde,
	carpetasRaizDesde,
	DiaObjetivoFuturo,
	diasObjetivosFuturosDesde,
	HistoricoObjetivoResumen,
	historicoObjetivosDesde,
	listaObjetivosDesde,
	listaObjetivosPorIdDesde,
	papeleraDesde,
	SemanaObjetivoFutura,
	semanasObjetivosFuturasDesde,
	TrackerHabitoView,
	trackerDiaDesde,
} from "./lecturas-core";
import { cantidadSinMarcar, HabitoResumenLocal, resumenSemanalDesde } from "./habitos-core";
import { CarpetaLocal, EscritoLocal } from "./tipos";
import { useLiveQuery } from "./use-live-query";

/**
 * Capa de lectura offline-first: reconstruye los DTOs que la UI ya consume
 * (`CarpetaDTO`/`EscritoDTO`) a partir de la base local (SQLite), de forma
 * reactiva con `useLiveQuery`. La fuente de verdad es SQLite; el motor de sync
 * la mantiene al día contra el backend. La lógica pura de reconstrucción vive
 * en `lecturas-core.ts`.
 */

/** Carpetas raíz (para el Inicio), ordenadas por posición, con sus conteos. */
export const useCarpetasRaiz = (): CarpetaDTO[] | undefined =>
	useLiveQuery(async () => {
		const [carpetas, escritos] = await Promise.all([carpetasDb.todas(), escritosDb.todos()]);
		return carpetasRaizDesde(carpetas, escritos);
	}, []);

/** Detalle de una carpeta por su id de servidor, o su clientId si aún no fue sincronizada. */
export const useCarpeta = (idOClientId: number | string | undefined): CarpetaDTO | undefined | null =>
	useLiveQuery(async () => {
		const [carpetas, escritos] = await Promise.all([carpetasDb.todas(), escritosDb.todos()]);
		return carpetaDesde(idOClientId, carpetas, escritos);
	}, [idOClientId]);

/** Escritos en el tacho, más recientes primero, con el título de la carpeta de donde salieron. */
export const usePapelera = (): EscritoDTO[] | undefined =>
	useLiveQuery(async () => {
		const [carpetas, escritos] = await Promise.all([carpetasDb.todas(), escritosDb.todos()]);
		return papeleraDesde(carpetas, escritos);
	}, []);

/** Todas las carpetas locales (crudas), para evaluar accesos a carpetas privadas. */
export const useTodasLasCarpetasLocal = (): CarpetaLocal[] | undefined =>
	useLiveQuery(() => carpetasDb.todas(), []);

/**
 * Busca escritos vigentes en la base local (título + cuerpo), ignorando
 * mayúsculas y acentos (ver `normalizarTextoBusqueda` en `busqueda-core.ts`).
 * `activa` evita reconsultar SQLite en cada tecla antes del mínimo de
 * caracteres (ver `MINIMO_CARACTERES_BUSQUEDA` en `utils/busqueda.ts`).
 */
export const useBuscarEscritos = (consulta: string, activa: boolean): EscritoDTO[] | undefined =>
	useLiveQuery(async () => {
		if (!activa) return [];
		const [carpetas, escritos] = await Promise.all([carpetasDb.todas(), escritosDb.todos()]);
		return buscarEscritosDesde(carpetas, escritos, consulta);
	}, [consulta, activa]);

/** Id (servidor o clientId) de la carpeta de sistema con un propósito dado. */
export const useCarpetaPorProposito = (proposito: number): number | string | undefined =>
	useLiveQuery(async () => carpetaPorPropositoDesde(await carpetasDb.todas(), proposito), [proposito]);

/**
 * Lo que necesita el guard de privacidad para decidir sobre una pantalla: todas
 * las carpetas y, si la pantalla es de un escrito, ese escrito (null si no existe).
 */
export const useDatosGuardPrivado = (
	idEscrito: string | undefined,
): { carpetas: CarpetaLocal[]; escrito: EscritoLocal | null } | undefined =>
	useLiveQuery(async () => {
		const carpetas = await carpetasDb.todas();
		if (!idEscrito) return { carpetas, escrito: null };
		const escrito = /^\d+$/.test(idEscrito)
			? await escritosDb.porServerId(Number(idEscrito))
			: await escritosDb.porClientId(idEscrito);
		return { carpetas, escrito: escrito ?? null };
	}, [idEscrito]);

/** Un escrito por su clientId (GUID) o su id de servidor. */
export const useEscrito = (idOClientId: string | undefined): EscritoDTO | undefined | null =>
	useLiveQuery(async () => {
		if (!idOClientId) return null;
		const esNumerico = /^\d+$/.test(idOClientId);
		const escrito = esNumerico
			? await escritosDb.porServerId(Number(idOClientId))
			: await escritosDb.porClientId(idOClientId);
		if (!escrito) return null;
		const carpeta = escrito.carpetaClientId
			? await carpetasDb.porClientId(escrito.carpetaClientId)
			: escrito.carpetaId !== undefined
				? await carpetasDb.porServerId(escrito.carpetaId)
				: undefined;
		const carpetaTitulo = carpeta?.titulo;
		return aEscritoDTO(escrito, carpetaTitulo);
	}, [idOClientId]);

/** Tracker de hábitos para un día (activos + registro del día). */
export const useTrackerDia = (fecha: Date): TrackerHabitoView[] | undefined =>
	useLiveQuery(async () => {
		const [habitos, registros] = await Promise.all([habitosDb.todos(), registrosHabitoDb.todos()]);
		return trackerDiaDesde(habitos, registros, fecha);
	}, [fecha.getTime()]);

/** Cantidad de hábitos activos sin marcar en cada uno de los `dias` (misma posición). */
export const useSinMarcarPorDia = (dias: Date[]): number[] | undefined =>
	useLiveQuery(async () => {
		const [habitos, registros] = await Promise.all([habitosDb.todos(), registrosHabitoDb.todos()]);
		return dias.map((dia) => cantidadSinMarcar(habitos, registros, dia));
	}, [dias.map((d) => d.getTime()).join(",")]);

/** Resumen semanal de hábitos calculado desde la base local (offline). */
export const useResumenSemanal = (fechaSemana: Date): HabitoResumenLocal[] | undefined =>
	useLiveQuery(async () => {
		const [habitos, registros] = await Promise.all([habitosDb.todos(), registrosHabitoDb.todos()]);
		return resumenSemanalDesde(habitos, registros, fechaSemana);
	}, [fechaSemana.getTime()]);

/** Lista de objetivos por tipo (día/semana/mes) y clave de período. */
export const useListaObjetivos = (
	tipo: TipoListaObjetivoEnum | undefined,
	clavePeriodo: string | undefined,
): ListaObjetivoDTO | undefined =>
	useLiveQuery(async () => {
		if (tipo == null || !clavePeriodo) return undefined;
		const [listas, items] = await Promise.all([listasObjetivoDb.todas(), itemsObjetivoDb.todos()]);
		return listaObjetivosDesde(listas, items, tipo, clavePeriodo);
	}, [tipo, clavePeriodo]);

/** Lista de objetivos por id de servidor (vista histórica). */
export const useListaObjetivosPorId = (listaId: number | undefined): ListaObjetivoDTO | undefined | null =>
	useLiveQuery(async () => {
		if (!listaId) return null;
		const [listas, items] = await Promise.all([listasObjetivoDb.todas(), itemsObjetivoDb.todos()]);
		return listaObjetivosPorIdDesde(listas, items, listaId);
	}, [listaId]);

/** Días futuros con al menos un objetivo planificado (offline-first). */
export const useDiasObjetivosFuturos = (): DiaObjetivoFuturo[] | undefined =>
	useLiveQuery(async () => diasObjetivosFuturosDesde(await itemsObjetivoDb.todos()), []);

/** Semanas futuras con al menos un objetivo planificado (offline-first). */
export const useSemanasObjetivosFuturas = (): SemanaObjetivoFutura[] | undefined =>
	useLiveQuery(async () => semanasObjetivosFuturasDesde(await itemsObjetivoDb.todos()), []);

/** Histórico de períodos con objetivos para un tipo (día/semana/mes), offline-first. */
export const useHistoricoObjetivos = (tipo: TipoListaObjetivoEnum | undefined): HistoricoObjetivoResumen[] | undefined =>
	useLiveQuery(async () => {
		if (tipo == null) return [];
		const [listas, items] = await Promise.all([listasObjetivoDb.todas(), itemsObjetivoDb.todos()]);
		return historicoObjetivosDesde(listas, items, tipo);
	}, [tipo]);
