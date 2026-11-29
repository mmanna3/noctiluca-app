import { usePreferenciasNotificaciones } from "@/hooks/use-preferencias-notificaciones";
import { notificacionesPermitidasPorElSistema } from "@/notificaciones/notificaciones";
import { useEffect, useState } from "react";
import { AppState, Linking, Platform, Switch, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/ui/texto";

interface FilaProps {
	titulo: string;
	detalle: string;
	valor: boolean;
	onCambiar: (valor: boolean) => void;
}

function FilaSwitch({ titulo, detalle, valor, onCambiar }: FilaProps) {
	return (
		<View className="flex-row items-center justify-between py-2 gap-3">
			<View className="flex-1">
				<Text className="text-sm text-slate-900">{titulo}</Text>
				<Text className="text-xs text-gray-500">{detalle}</Text>
			</View>
			<Switch value={valor} onValueChange={onCambiar} accessibilityLabel={titulo} />
		</View>
	);
}

/**
 * Switches de las notificaciones de hábitos. Solo en el iPhone: en web no hay
 * notificaciones locales. Si iOS las tiene apagadas desde Ajustes, lo avisa,
 * porque ahí los switches no alcanzan.
 */
export default function AjustesNotificaciones() {
	const { recordatorioDiario, resumenSemanal, setRecordatorioDiario, setResumenSemanal } =
		usePreferenciasNotificaciones();
	const [permitidas, setPermitidas] = useState(true);

	useEffect(() => {
		const revisar = () => void notificacionesPermitidasPorElSistema().then(setPermitidas);
		revisar();
		// Al volver de Ajustes puede haber cambiado.
		const sub = AppState.addEventListener("change", (estado) => {
			if (estado === "active") revisar();
		});
		return () => sub.remove();
	}, []);

	if (Platform.OS === "web") return null;

	return (
		<View className="mt-2 pt-4 border-t border-gray-100">
			<Text className="text-xs text-gray-500 mb-1">Notificaciones</Text>
			<FilaSwitch
				titulo="Hábitos sin marcar"
				detalle="Todos los días a las 23:59, si quedó alguno sin marcar"
				valor={recordatorioDiario}
				onCambiar={setRecordatorioDiario}
			/>
			<FilaSwitch
				titulo="Resumen semanal"
				detalle="Los domingos a las 18:00"
				valor={resumenSemanal}
				onCambiar={setResumenSemanal}
			/>
			{!permitidas && (recordatorioDiario || resumenSemanal) && (
				<TouchableOpacity onPress={() => void Linking.openSettings()} className="py-2">
					<Text className="text-xs text-amber-600">
						Las notificaciones de Noctiluca están apagadas en los Ajustes del iPhone. Tocá acá para activarlas.
					</Text>
				</TouchableOpacity>
			)}
		</View>
	);
}
