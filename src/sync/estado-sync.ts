import { create } from "zustand";
import { outboxDb } from "./db";
import { EstadoGuardado } from "./tipos";

interface EstadoSyncState {
	estado: EstadoGuardado;
	pendientes: number;
	/** Operaciones que fallaron 5 veces: no se reintentan solas y no deben pasar desapercibidas. */
	muertas: number;
	online: boolean;
	sincronizando: boolean;
	syncInicialCompleto: boolean;
	solicitudesActivas: number;
	ultimoError?: string;
	setEstado: (estado: EstadoGuardado) => void;
	setPendientes: (pendientes: number) => void;
	setMuertas: (muertas: number) => void;
	setOnline: (online: boolean) => void;
	setSincronizando: (sincronizando: boolean) => void;
	setSyncInicialCompleto: (completo: boolean) => void;
	setError: (mensaje?: string) => void;
	incrementarSolicitudes: () => void;
	decrementarSolicitudes: () => void;
}

export const useEstadoSync = create<EstadoSyncState>((set) => ({
	estado: "guardando",
	pendientes: 0,
	muertas: 0,
	online: true,
	sincronizando: false,
	syncInicialCompleto: false,
	solicitudesActivas: 0,
	setEstado: (estado) => set({ estado }),
	setPendientes: (pendientes) => set({ pendientes }),
	setMuertas: (muertas) => set({ muertas }),
	setOnline: (online) => set({ online }),
	setSincronizando: (sincronizando) => set({ sincronizando }),
	setSyncInicialCompleto: (syncInicialCompleto) => set({ syncInicialCompleto }),
	setError: (ultimoError) => set({ ultimoError, estado: ultimoError ? "error" : "guardado" }),
	incrementarSolicitudes: () => set((s) => ({ solicitudesActivas: s.solicitudesActivas + 1 })),
	decrementarSolicitudes: () => set((s) => ({ solicitudesActivas: Math.max(0, s.solicitudesActivas - 1) })),
}));

export const recalcularEstado = (pendientes: number, online: boolean): EstadoGuardado => {
	if (pendientes === 0) return "guardado";
	if (!online) return "sin-conexion";
	return "guardando";
};

/** Relee el outbox y actualiza el contador/estado visible. */
export const refrescarPendientes = async (): Promise<void> => {
	const [total, muertas] = await Promise.all([outboxDb.contarActivas(), outboxDb.contarMuertas()]);
	const store = useEstadoSync.getState();
	store.setPendientes(total);
	store.setMuertas(muertas);
	if (!store.syncInicialCompleto) return;
	if (store.estado !== "error" || total === 0) store.setEstado(recalcularEstado(total, store.online));
};
