import { Boton } from "@/components/ui/botones";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import useNavegacion from "@/use-navegacion";
import { useEscrito } from "@/sync/lecturas";
import { cambiarPapeleraLocal, eliminarEscritoDefinitivoLocal } from "@/sync/repositorio-escritos";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/texto";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";

/**
 * Un escrito del tacho, de solo lectura. "restaurar" lo devuelve a su carpeta;
 * "eliminar" pide una segunda confirmación porque no tiene vuelta atrás.
 */
export default function VerEscritoPapelera() {
	const { volverAPapelera, escritoId } = useNavegacion();
	const [ocupado, setOcupado] = useState(false);
	const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);

	const data = useEscrito(escritoId);

	const restaurar = async () => {
		if (!data?.clientId || ocupado) return;
		setOcupado(true);
		await cambiarPapeleraLocal(data.clientId, false);
		const destino = data.carpetaTitulo ? ` en /${data.carpetaTitulo}` : "";
		Toast.show({ type: "success", text1: `'${data.titulo || "sin título"}' restaurado${destino}` });
		volverAPapelera();
	};

	const eliminarDefinitivamente = async () => {
		if (!data?.clientId || ocupado) return;
		if (!confirmandoEliminar) {
			setConfirmandoEliminar(true);
			return;
		}
		setOcupado(true);
		await eliminarEscritoDefinitivoLocal(data.clientId);
		Toast.show({ type: "success", text1: `'${data.titulo || "sin título"}' eliminado para siempre` });
		volverAPapelera();
	};

	if (data === undefined) {
		return (
			<View className="flex-1 justify-center items-center">
				<LoadingSpinner />
			</View>
		);
	}

	if (!data) {
		return (
			<View className="flex-1 justify-center items-center">
				<Text className="text-gray-500">No se encontró el escrito</Text>
			</View>
		);
	}

	return (
		<ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
			<Encabezado>
				<Boton soloBorde onClick={volverAPapelera}>
					<Ionicons name="chevron-back" size={16} color="#0f172a" />
					 /tacho
				</Boton>
				<View className="flex-row items-center gap-1 shrink ml-3">
					<Boton sinBorde onClick={() => void restaurar()} disabled={ocupado}>
						restaurar
					</Boton>
					<Boton
						sinBorde
						onClick={() => void eliminarDefinitivamente()}
						disabled={ocupado}
						accessibilityLabel={confirmandoEliminar ? "¿eliminar para siempre?" : "eliminar para siempre"}
					>
						{confirmandoEliminar ? (
							<Text className="text-red-600 font-medium">¿eliminar para siempre?</Text>
						) : (
							<Ionicons name="trash-outline" size={20} color="#94a3b8" />
						)}
					</Boton>
				</View>
			</Encabezado>
			<Cuerpo className="flex-1">
				{data.carpetaTitulo && (
					<Text className="text-xs web:text-sm text-gray-400 mb-1">desde /{data.carpetaTitulo}</Text>
				)}
				<Text className="text-xl font-semibold text-slate-900 mb-2">{data.titulo}</Text>
				<Text className="text-base text-slate-700" selectable>
					{data.cuerpo}
				</Text>
			</Cuerpo>
		</ScrollView>
	);
}
