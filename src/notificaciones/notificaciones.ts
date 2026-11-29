import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import { habitosDb, registrosHabitoDb, suscribirseACambios } from "@/sync/db";
import {
	esperarPreferenciasNotificaciones,
	usePreferenciasNotificaciones,
} from "@/hooks/use-preferencias-notificaciones";
import {
	ID_RESUMEN_SEMANAL,
	planDeNotificaciones,
	recordatoriosPendientes,
	RUTA_RESUMEN_SEMANAL,
} from "./notificaciones-core";

/**
 * Notificaciones locales de hábitos (sin push ni backend: iOS las dispara
 * aunque la app esté cerrada y sin conexión).
 *
 * - 23:59: iOS no corre código a esa hora para decidir si avisar, así que se
 *   agenda de antemano un recordatorio por día con hábitos sin marcar y se
 *   recalcula en cada cambio de la base local (marcar, sync) y al volver a la
 *   app. Si el día queda todo marcado, su recordatorio se cancela.
 * - Domingos 18:00: recordatorio semanal fijo que abre el resumen.
 *
 * Cada una se puede apagar con su switch en la pantalla Hábitos
 * (`usePreferenciasNotificaciones`); apagarla cancela lo ya agendado.
 */

Notifications.setNotificationHandler({
	handleNotification: async () => ({
		shouldShowBanner: true,
		shouldShowList: true,
		shouldPlaySound: false,
		shouldSetBadge: false,
	}),
});

const pedirPermiso = async (): Promise<boolean> => {
	const actual = await Notifications.getPermissionsAsync();
	if (actual.granted) return true;
	if (!actual.canAskAgain) return false;
	return (await Notifications.requestPermissionsAsync()).granted;
};

const agendarResumenSemanal = async (): Promise<void> => {
	await Notifications.scheduleNotificationAsync({
		identifier: ID_RESUMEN_SEMANAL,
		content: {
			title: "Resumen semanal",
			body: "Terminó la semana: mirá cómo te fue con tus hábitos.",
			data: { url: RUTA_RESUMEN_SEMANAL },
		},
		// weekday: 1 = domingo (calendario gregoriano de iOS).
		trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 18, minute: 0 },
	});
};

let reprogramando = Promise.resolve();

/**
 * Deja agendado exactamente lo que corresponde según los switches y los
 * hábitos sin marcar: cancela lo que sobra y (re)agenda lo que falta.
 */
const reprogramar = (): Promise<void> => {
	reprogramando = reprogramando.then(async () => {
		const preferencias = usePreferenciasNotificaciones.getState();
		const [habitos, registros, agendadas] = await Promise.all([
			habitosDb.todos(),
			registrosHabitoDb.todos(),
			Notifications.getAllScheduledNotificationsAsync(),
		]);
		const plan = planDeNotificaciones(
			agendadas.map((n) => n.identifier),
			recordatoriosPendientes(habitos, registros),
			preferencias,
		);
		for (const id of plan.cancelar) await Notifications.cancelScheduledNotificationAsync(id);
		if (!plan.agendar.length && !plan.resumenSemanal) return;
		if (!(await pedirPermiso())) return;
		if (plan.resumenSemanal) await agendarResumenSemanal();
		// Reagendar con el mismo identifier reemplaza la anterior (actualiza el texto).
		for (const r of plan.agendar) {
			await Notifications.scheduleNotificationAsync({
				identifier: r.id,
				content: { title: r.titulo, body: r.cuerpo, data: { url: "/" } },
				trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.fecha },
			});
		}
	}).catch((e) => console.warn("No se pudieron reprogramar las notificaciones de hábitos", e));
	return reprogramando;
};

/** Si iOS deja mostrar las notificaciones de la app (el usuario puede apagarlas en Ajustes). */
export const notificacionesPermitidasPorElSistema = async (): Promise<boolean> => {
	const permisos = await Notifications.getPermissionsAsync();
	return permisos.granted || permisos.canAskAgain;
};

/**
 * Pide permiso, agenda las notificaciones y las mantiene al día. `alTocar`
 * recibe la ruta a abrir cuando se toca una notificación. Devuelve la limpieza.
 */
export const iniciarNotificacionesHabitos = (alTocar: (ruta: string) => void): (() => void) => {
	let activo = true;
	let temporizador: ReturnType<typeof setTimeout> | undefined;
	const pedirReprogramacion = () => {
		clearTimeout(temporizador);
		temporizador = setTimeout(() => void reprogramar(), 1000);
	};

	// El arranque en frío puede entregar el mismo toque por las dos vías.
	let ultimoToque = "";
	const abrirRuta = (respuesta: Notifications.NotificationResponse | null) => {
		if (!respuesta) return;
		const clave = `${respuesta.notification.request.identifier}|${respuesta.notification.date}`;
		if (clave === ultimoToque) return;
		ultimoToque = clave;
		Notifications.clearLastNotificationResponse();
		const url = respuesta.notification.request.content.data?.url;
		if (typeof url === "string" && url !== "/") alTocar(url);
	};

	let cancelarCambios = () => {};
	let cancelarPreferencias = () => {};
	void esperarPreferenciasNotificaciones().then(async () => {
		if (!activo) return;
		await reprogramar();
		cancelarCambios = suscribirseACambios(pedirReprogramacion);
		// Un switch cambiado se aplica enseguida (y pide permiso si hace falta).
		cancelarPreferencias = usePreferenciasNotificaciones.subscribe(() => void reprogramar());
	});

	// Si la app se abrió tocando una notificación (arranque en frío).
	void Notifications.getLastNotificationResponseAsync().then((r) => {
		if (activo) abrirRuta(r);
	});
	const subRespuesta = Notifications.addNotificationResponseReceivedListener(abrirRuta);
	// Al volver a primer plano puede haber cambiado el día: completar la ventana.
	const subAppState = AppState.addEventListener("change", (estado) => {
		if (estado === "active") pedirReprogramacion();
	});

	return () => {
		activo = false;
		clearTimeout(temporizador);
		cancelarCambios();
		cancelarPreferencias();
		subRespuesta.remove();
		subAppState.remove();
	};
};
