import { api } from "@/api/api";
import { SyncOpDTO, SyncPushDTO } from "@/api/clients";
import { useAuth } from "@/hooks/use-auth";
import NetInfo from "@react-native-community/netinfo";
import { AppState } from "react-native";
import Toast from "react-native-toast-message";
import {
	carpetasDb,
	encolarOperacion,
	escritosDb,
	guardarCursor,
	habitosDb,
	itemsObjetivoDb,
	leerCursor,
	listasObjetivoDb,
	notificarCambio,
	obtenerDeviceId,
	outboxDb,
	registrosHabitoDb,
} from "./db";
import { recalcularEstado, refrescarPendientes, useEstadoSync } from "./estado-sync";
import { fechaCalendarioDesdeApi } from "./fechas";
import { nuevoId } from "./ids";
import { compactar } from "./outbox";
import { OperacionOutbox } from "./tipos";
import { actualizarWidgetsObjetivos } from "./widgets-objetivos";

let enEjecucion = false;
let pendienteDeCorrer = false;

/**
 * Espera antes de reintentar solo tras un sync fallido: 15 s, 30 s, 1 min… hasta
 * 5 min. Sin esto, si el backend se caía con la red "conectada", lo pendiente
 * quedaba esperando a la próxima edición, a volver a la app o a tocar el indicador.
 */
export const retrasoReintentoMs = (fallosSeguidos: number): number =>
	Math.min(15_000 * 2 ** Math.max(0, fallosSeguidos - 1), 5 * 60_000);

let fallosSeguidos = 0;
let timerReintento: ReturnType<typeof setTimeout> | undefined;

const programarReintento = (): void => {
	clearTimeout(timerReintento);
	fallosSeguidos += 1;
	timerReintento = setTimeout(() => void sincronizar(), retrasoReintentoMs(fallosSeguidos));
};

/** Encola una sincronización, coalesciendo llamadas mientras una está en curso. */
export const sincronizarPronto = (): void => {
	void sincronizar();
};

export const sincronizar = async (): Promise<void> => {
	if (enEjecucion) {
		pendienteDeCorrer = true;
		return;
	}
	if (!useAuth.getState().token) return;
	if (!useEstadoSync.getState().online) {
		await refrescarPendientes();
		return;
	}

	enEjecucion = true;
	useEstadoSync.getState().setSincronizando(true);
	let syncOk = false;
	try {
		const { huboRechazos, escritosRechazados } = await push();
		// Un rechazo deja lo local distinto del servidor, y la versión ganadora puede
		// ser anterior al cursor: se trae todo de nuevo para quedar iguales.
		await pull(huboRechazos);
		await rescatarEscritosRechazados(escritosRechazados);
		actualizarWidgetsObjetivos();
		syncOk = true;
		useEstadoSync.getState().setError(undefined);
	} catch (error) {
		// No perder el outbox ante errores (red, 401, etc.): quedan pendientes.
		useEstadoSync.getState().setError((error as Error)?.message ?? "Error de sincronización");
	} finally {
		enEjecucion = false;
		useEstadoSync.getState().setSincronizando(false);
		if (syncOk) {
			fallosSeguidos = 0;
			clearTimeout(timerReintento);
			const store = useEstadoSync.getState();
			store.setSyncInicialCompleto(true);
			store.setEstado(recalcularEstado(store.pendientes, store.online));
		}
		await refrescarPendientes();
		if (!syncOk && useAuth.getState().token) programarReintento();
		if (pendienteDeCorrer) {
			pendienteDeCorrer = false;
			void sincronizar();
		}
	}
};

const fechaCalendario = (d?: Date): string | undefined => (d ? fechaCalendarioDesdeApi(d) : undefined);

const pull = async (completo = false): Promise<void> => {
	const cursor = completo ? 0 : await leerCursor();
	const res = await api.cambios(cursor);

	for (const c of res.carpetas ?? []) {
		if (!c.clientId) continue;
		const local = await carpetasDb.porClientId(c.clientId);
		if (local?.pendiente) continue;
		if (local?.serverId && local.version > (c.version ?? 0)) continue;
		await carpetasDb.put({
			clientId: c.clientId,
			serverId: c.id,
			titulo: c.titulo ?? "",
			version: c.version ?? 0,
			posicion: c.posicion,
			criterioDeOrden: c.criterioDeOrden,
			carpetaPadreId: c.carpetaPadreId ?? undefined,
			esSistema: c.esSistema,
			requiereAutenticacion: c.requiereAutenticacion,
			propositoCarpeta: c.propositoCarpeta ?? undefined,
		});
	}

	for (const e of res.escritos ?? []) {
		if (!e.clientId) continue;
		const local = await escritosDb.porClientId(e.clientId);
		if (local?.pendiente) continue;
		await escritosDb.put({
			clientId: e.clientId,
			serverId: e.id,
			titulo: e.titulo ?? "",
			cuerpo: e.cuerpo ?? "",
			carpetaClientId: e.carpetaClientId,
			carpetaId: e.carpetaId,
			version: e.version ?? 0,
			fechaHoraCreacion: e.fechaHoraCreacion?.toISOString?.() ?? undefined,
			fechaHoraEdicion: e.fechaHoraEdicion?.toISOString?.() ?? undefined,
			estaEnPapelera: e.estaEnPapelera ?? false,
			pendiente: false,
		});
	}

	for (const h of res.habitos ?? []) {
		if (!h.clientId) continue;
		const local = await habitosDb.porClientId(h.clientId);
		if (local?.pendiente) continue;
		await habitosDb.put({
			clientId: h.clientId,
			serverId: h.id,
			nombre: h.nombre ?? "",
			tipo: h.tipo ?? 1,
			activo: h.activo ?? true,
			posicion: h.posicion ?? 0,
			metaMinutos: h.metaMinutos,
			version: h.version ?? 0,
			pendiente: false,
		});
	}

	for (const r of res.registrosHabito ?? []) {
		if (!r.clientId || !r.habitoClientId) continue;
		const local = await registrosHabitoDb.porClientId(r.clientId);
		if (local?.pendiente) continue;
		await registrosHabitoDb.put({
			clientId: r.clientId,
			serverId: r.id,
			habitoClientId: r.habitoClientId,
			habitoId: r.habitoId,
			fecha: fechaCalendario(r.fecha) ?? local?.fecha ?? "",
			valorBooleano: r.valorBooleano,
			valorNumerico: r.valorNumerico,
			version: r.version ?? 0,
			pendiente: false,
		});
	}

	for (const l of res.listasObjetivo ?? []) {
		if (!l.clientId || l.tipo == null || !l.clavePeriodo) continue;
		await listasObjetivoDb.put({
			clientId: l.clientId,
			serverId: l.id,
			tipo: l.tipo,
			clavePeriodo: l.clavePeriodo,
			fechaInicio: l.fechaInicio?.toISOString?.(),
			fechaFin: l.fechaFin?.toISOString?.(),
			fechaCreacion: l.fechaCreacion?.toISOString?.(),
			version: l.version ?? 0,
		});
	}

	for (const i of res.itemsObjetivo ?? []) {
		if (!i.clientId || i.listaTipo == null || !i.listaClavePeriodo) continue;
		const local = await itemsObjetivoDb.porClientId(i.clientId);
		if (local?.pendiente) continue;
		await itemsObjetivoDb.put({
			clientId: i.clientId,
			serverId: i.id,
			listaTipo: i.listaTipo,
			listaClavePeriodo: i.listaClavePeriodo,
			texto: i.texto ?? "",
			completado: i.completado ?? false,
			posicion: i.posicion ?? 0,
			fechaCompletado: i.fechaCompletado?.toISOString?.(),
			version: i.version ?? 0,
			pendiente: false,
		});
	}

	for (const t of res.eliminados ?? []) {
		if (!t.clientId) continue;
		if (t.tipoEntidad === "Escrito") await escritosDb.delete(t.clientId);
		if (t.tipoEntidad === "Carpeta") await carpetasDb.delete(t.clientId);
		if (t.tipoEntidad === "Habito") {
			await habitosDb.delete(t.clientId);
			await registrosHabitoDb.deletePorHabito(t.clientId);
		}
		if (t.tipoEntidad === "ItemObjetivo") await itemsObjetivoDb.delete(t.clientId);
	}

	if (res.cursor != null) await guardarCursor(res.cursor);
	notificarCambio();
};

/** Lo que se sabe de un escrito local cuyo cambio el servidor rechazó por ser más viejo. */
interface EscritoRechazado {
	clientId: string;
	titulo: string;
	cuerpo: string;
	carpetaClientId?: string;
	carpetaId?: number;
}

interface ResultadoPush {
	/** Hubo al menos un rechazo: lo local quedó desfasado y hay que traer todo de nuevo. */
	huboRechazos: boolean;
	escritosRechazados: EscritoRechazado[];
}

const push = async (): Promise<ResultadoPush> => {
	const resultado: ResultadoPush = { huboRechazos: false, escritosRechazados: [] };
	const todas = await outboxDb.todas();
	const ops = todas.filter((o) => !o.muerta);
	if (ops.length === 0) return resultado;

	const deviceId = await obtenerDeviceId();
	const dto = new SyncPushDTO({
		deviceId,
		operaciones: ops.map(
			(o) =>
				new SyncOpDTO({
					clientOpId: o.clientOpId,
					entityType: o.entityType,
					operation: o.operation,
					clientEntityId: o.clientEntityId,
					baseVersion: o.baseVersion,
					clientTimestamp: new Date(o.clientTimestamp),
					payload: o.payload,
				}),
		),
	});

	const res = await api.aplicar(dto);

	for (const r of res.resultados ?? []) {
		const op = ops.find((o) => o.clientOpId === r.clientOpId);
		if (!op) continue;

		if (r.estado === "aplicado" || r.estado === "duplicado") {
			// Primero se saca la operación confirmada: así `confirmarLocal` ve si
			// quedó otra más nueva de la misma entidad (encolada durante el envío).
			await outboxDb.delete(op.clientOpId);
			await confirmarLocal(op, r.serverId, r.version);
		} else if (r.estado === "rechazado") {
			resultado.huboRechazos = true;
			await outboxDb.delete(op.clientOpId);
			if (op.entityType === "escrito" && op.operation === "upsert") {
				const local = await escritosDb.porClientId(op.clientEntityId);
				if (local) {
					resultado.escritosRechazados.push({
						clientId: local.clientId,
						titulo: local.titulo,
						cuerpo: local.cuerpo ?? "",
						carpetaClientId: local.carpetaClientId,
						carpetaId: local.carpetaId,
					});
				}
			}
			await confirmarLocal(op, undefined, undefined);
		} else {
			const intentos = op.intentos + 1;
			await outboxDb.put({ ...op, intentos, muerta: intentos >= 5 });
		}
	}

	notificarCambio();
	return resultado;
};

/**
 * Cómo leer y guardar cada tipo de entidad local, para confirmar operaciones
 * sin repetir un `switch` por tabla.
 */
interface TablaSincronizable {
	porClientId: (clientId: string) => Promise<{ serverId?: number; version: number; pendiente?: boolean } | undefined>;
	put: (entidad: never) => Promise<void>;
}

const tablaDe = (entityType: OperacionOutbox["entityType"]): TablaSincronizable => {
	switch (entityType) {
	case "carpeta":
		return carpetasDb as TablaSincronizable;
	case "habito":
		return habitosDb as TablaSincronizable;
	case "registroHabito":
		return registrosHabitoDb as TablaSincronizable;
	case "itemObjetivo":
		return itemsObjetivoDb as TablaSincronizable;
	default:
		return escritosDb as TablaSincronizable;
	}
};

/**
 * Después de que el servidor procesó una operación: guarda el id y la versión
 * que devolvió y saca la marca de "pendiente".
 *
 * Si mientras viajaba la operación se encoló otra de la misma entidad (por
 * ejemplo, se siguió escribiendo durante el envío), la entidad sigue pendiente:
 * si no, el `pull` que viene después la pisaría con la versión del servidor,
 * que es más vieja que lo que hay en pantalla. Además, esa operación siguiente
 * pasa a partir de la versión recién confirmada, para que el servidor no la
 * tome como un cambio concurrente (y la rechace si el reloj del teléfono
 * atrasa respecto al del servidor).
 */
const confirmarLocal = async (op: OperacionOutbox, serverId?: number, version?: number): Promise<void> => {
	const restantes = await outboxDb.porEntidad(op.clientEntityId);
	if (version !== undefined) {
		for (const siguiente of restantes) await outboxDb.put({ ...siguiente, baseVersion: version });
	}

	const tabla = tablaDe(op.entityType);
	const local = await tabla.porClientId(op.clientEntityId);
	if (!local) return;
	await tabla.put({
		...local,
		serverId: serverId ?? local.serverId,
		version: version ?? local.version,
		pendiente: restantes.length > 0,
	} as never);
};

/**
 * Si el servidor rechazó un cambio de un escrito porque tenía uno más nuevo
 * (otro dispositivo), el `pull` completo ya trajo la versión del servidor. Para
 * no perder lo que se escribió acá, si el texto difiere se guarda como un
 * escrito nuevo "(conflicto)" en la misma carpeta.
 */
const rescatarEscritosRechazados = async (rechazados: EscritoRechazado[]): Promise<void> => {
	for (const r of rechazados) {
		const actual = await escritosDb.porClientId(r.clientId);
		if (actual && actual.titulo === r.titulo && (actual.cuerpo ?? "") === r.cuerpo) continue;
		if (!r.titulo.trim() && !r.cuerpo.trim()) continue;
		const titulo = `${r.titulo.trim() || "sin título"} (conflicto)`;
		const clientId = nuevoId();
		const ahora = new Date().toISOString();
		const carpetaClientId = actual?.carpetaClientId ?? r.carpetaClientId;
		await escritosDb.put({
			clientId,
			titulo,
			cuerpo: r.cuerpo,
			carpetaClientId,
			carpetaId: actual?.carpetaId ?? r.carpetaId,
			version: 0,
			fechaHoraCreacion: ahora,
			fechaHoraEdicion: ahora,
			estaEnPapelera: false,
			pendiente: true,
		});
		await encolarOperacion(clientId, compactar, {
			clientOpId: nuevoId(),
			entityType: "escrito",
			operation: "upsert",
			clientEntityId: clientId,
			clientTimestamp: ahora,
			payload: { titulo, cuerpo: r.cuerpo, carpetaClientId, estaEnPapelera: false, fechaHoraCreacion: ahora },
			intentos: 0,
		});
		pendienteDeCorrer = true;
		Toast.show({
			type: "error",
			text1: "Había una versión más nueva en otro dispositivo",
			text2: `Lo que escribiste acá quedó en '${titulo}'`,
		});
	}
};

let syncIniciado = false;

/**
 * Arranca el motor: escucha conectividad (NetInfo) y foreground (AppState),
 * y dispara una sincronización inicial.
 */
export const iniciarSync = (): void => {
	// Si ya estaba andando (por ejemplo, arrancó sin sesión y ahora se entró con
	// contraseña), igual se sincroniza: si no, tras el login la app queda vacía
	// hasta recargar.
	if (syncIniciado) {
		void sincronizar();
		return;
	}
	syncIniciado = true;

	NetInfo.addEventListener((state) => {
		const online = state.isConnected ?? false;
		const eraOffline = !useEstadoSync.getState().online;
		useEstadoSync.getState().setOnline(online);
		if (online && eraOffline) void sincronizar();
		else if (!online) void refrescarPendientes();
	});

	AppState.addEventListener("change", (nextState) => {
		if (nextState === "active") void sincronizar();
	});

	void refrescarPendientes();
	void sincronizar();
};
