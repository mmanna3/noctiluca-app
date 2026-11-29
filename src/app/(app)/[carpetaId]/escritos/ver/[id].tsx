import { Boton } from "@/components/ui/botones";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useAutoguardado } from "@/hooks/use-autoguardado";
import useNavegacion from "@/use-navegacion";
import { useEscrito } from "@/sync/lecturas";
import { cambiarPapeleraLocal, moverEscritoLocal } from "@/sync/repositorio-escritos";
import { obtenerOCrearCarpetaOtros } from "@/sync/repositorio-carpetas";
import SelectorCarpeta from "@/components/selector-carpeta";
import { CarpetaLocal } from "@/sync/tipos";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Text, TextInput } from "@/components/ui/texto";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";

export default function VerEscrito() {
	const { volverAEscritosHome, escritoId } = useNavegacion();
	const [eliminando, setEliminando] = useState(false);
	const [titulo, setTitulo] = useState("");
	const [cuerpo, setCuerpo] = useState("");
	const [inicializado, setInicializado] = useState<string | null>(null);

	const data = useEscrito(escritoId);

	useEffect(() => {
		if (data?.clientId && inicializado !== data.clientId) {
			setTitulo(data.titulo ?? "");
			setCuerpo(data.cuerpo ?? "");
			setInicializado(data.clientId);
		}
	}, [data, inicializado]);

	const { flush } = useAutoguardado(
		data?.clientId
			? {
				clientId: data.clientId,
				titulo: data.titulo ?? "",
				cuerpo: data.cuerpo ?? "",
			}
			: undefined,
		titulo,
		cuerpo,
	);

	const volver = () => {
		void flush();
		volverAEscritosHome();
	};

	const moverA = async (carpeta: CarpetaLocal | undefined) => {
		if (!data?.clientId) return;
		await flush();
		const destino = carpeta ?? (await obtenerOCrearCarpetaOtros());
		await moverEscritoLocal(data.clientId, destino);
		Toast.show({ type: "success", text1: `Movido a /${destino.titulo}` });
	};

	const eliminarYVolver = async () => {
		if (!data?.clientId || eliminando) return;
		setEliminando(true);
		await cambiarPapeleraLocal(data.clientId, true);
		Toast.show({ type: "success", text1: `'${data.titulo}' al tacho` });
		volverAEscritosHome();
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
		<ScrollView
			style={{ flex: 1 }}
			contentContainerStyle={{ flexGrow: 1 }}
			keyboardShouldPersistTaps="handled"
			automaticallyAdjustKeyboardInsets
		>
			<Encabezado>
				<Boton soloBorde onClick={volver} accessibilityLabel="volver">
					<Ionicons name="chevron-back" size={16} color="#0f172a" />
				</Boton>
				<View className="flex-row items-center gap-1 shrink ml-3">
					<SelectorCarpeta
						carpetaClientId={data.carpetaClientId}
						carpetaId={data.carpetaId || undefined}
						onElegir={(carpeta) => void moverA(carpeta)}
						disabled={eliminando || data.estaEnPapelera === true}
					/>
					<Boton sinBorde onClick={eliminarYVolver} disabled={eliminando} accessibilityLabel="al tacho">
						{eliminando ? (
							<LoadingSpinner />
						) : (
							<Ionicons name="trash-outline" size={20} color="#94a3b8" />
						)}
					</Boton>
				</View>
			</Encabezado>
			<Cuerpo className="flex-1">
				<TextInput
					value={titulo}
					onChangeText={setTitulo}
					placeholder="Título"
					className="text-xl font-semibold text-slate-900 py-2 mb-2"
				/>
				<TextInput
					value={cuerpo}
					onChangeText={setCuerpo}
					placeholder="Texto"
					multiline
					textAlignVertical="top"
					className="flex-1 text-base text-slate-900"
				/>
			</Cuerpo>
		</ScrollView>
	);
}
