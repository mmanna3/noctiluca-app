import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

/** Qué notificaciones de hábitos quiere recibir el usuario (solo iPhone). */
export interface PreferenciasNotificaciones {
	/** Aviso de las 23:59 si quedaron hábitos sin marcar. */
	recordatorioDiario: boolean;
	/** Aviso de los domingos 18:00 para ver el resumen semanal. */
	resumenSemanal: boolean;
}

interface PreferenciasNotificacionesState extends PreferenciasNotificaciones {
	setRecordatorioDiario: (valor: boolean) => void;
	setResumenSemanal: (valor: boolean) => void;
}

export const usePreferenciasNotificaciones = create<PreferenciasNotificacionesState>()(
	persist(
		(set) => ({
			recordatorioDiario: true,
			resumenSemanal: true,
			setRecordatorioDiario: (valor) => set({ recordatorioDiario: valor }),
			setResumenSemanal: (valor) => set({ resumenSemanal: valor }),
		}),
		{
			name: "preferencias-notificaciones",
			storage: createJSONStorage(() => AsyncStorage),
		},
	),
);

/** Espera a que las preferencias guardadas se carguen de AsyncStorage. */
export const esperarPreferenciasNotificaciones = (): Promise<void> =>
	usePreferenciasNotificaciones.persist.hasHydrated()
		? Promise.resolve()
		: new Promise((resolve) => {
			const cancelar = usePreferenciasNotificaciones.persist.onFinishHydration(() => {
				cancelar();
				resolve();
			});
		});
