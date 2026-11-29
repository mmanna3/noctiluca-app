import { pedirSync, reintentarNoSubidos } from "@/sync/pedir-sync";
import { useEstadoSync } from "@/sync/estado-sync";
import { vistaIndicador } from "@/utils/vista-indicador-sync";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/ui/texto";
import Toast from "react-native-toast-message";

const IndicadorSync = () => {
	const online = useEstadoSync((s) => s.online);
	const pendientes = useEstadoSync((s) => s.pendientes);
	const muertas = useEstadoSync((s) => s.muertas);
	const estado = useEstadoSync((s) => s.estado);
	const sincronizando = useEstadoSync((s) => s.sincronizando);
	const syncInicialCompleto = useEstadoSync((s) => s.syncInicialCompleto);
	const solicitudesActivas = useEstadoSync((s) => s.solicitudesActivas);
	const guardando = solicitudesActivas > 0 || sincronizando;

	const { etiqueta, claseTexto, reintentaMuertas } = vistaIndicador({
		estado,
		online,
		guardando,
		muertas,
		syncInicialCompleto,
	});

	const alPresionar = () => {
		if (!online) {
			Toast.show({ type: "error", text1: "Sin conexión — no se puede sincronizar ahora" });
			return;
		}
		if (reintentaMuertas) void reintentarNoSubidos();
		else pedirSync();
	};

	return (
		<View className="flex-row justify-end w-full pt-3 pb-0">
			<TouchableOpacity
				onPress={alPresionar}
				disabled={guardando}
				accessibilityRole="button"
				accessibilityLabel={`Estado de sincronización: ${etiqueta}. Tocá para sincronizar.`}
				className={`flex-row items-center gap-1.5 ${guardando ? "opacity-80" : ""}`}
			>
				<Text className={`text-xs web:text-sm ${claseTexto}`}>{etiqueta}</Text>
				{pendientes > 0 && (
					<View className="min-w-[1.125rem] rounded-full bg-amber-100 px-1 items-center justify-center">
						<Text className="text-amber-800 text-[10px] web:text-xs font-medium leading-4 text-center">
							{pendientes > 99 ? "99+" : pendientes}
						</Text>
					</View>
				)}
			</TouchableOpacity>
		</View>
	);
};

export default IndicadorSync;
