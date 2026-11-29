import { Boton } from "@/components/ui/botones";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import ListaItem from "@/components/ui/lista-item";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import useNavegacion from "@/use-navegacion";
import { usePapelera } from "@/sync/lecturas";
import { FlatList, View } from "react-native";
import { Text } from "@/components/ui/texto";
import { Ionicons } from "@expo/vector-icons";

/**
 * El tacho: escritos borrados, leídos de la base local (anda offline y muestra
 * al instante lo que se acaba de tirar). Desde cada uno se puede restaurar o
 * borrar para siempre.
 */
export default function Papelera() {
	const { irAlInicio, irAVerEscrito } = useNavegacion();
	const data = usePapelera();

	return (
		<View className="flex-1">
			<Encabezado>
				<Boton soloBorde onClick={irAlInicio}>
					<Ionicons name="chevron-back" size={16} color="#0f172a" />
					 /tacho
				</Boton>
			</Encabezado>
			<Cuerpo className="flex-1">
				{data === undefined ? (
					<View className="flex-1 justify-center items-center">
						<LoadingSpinner />
					</View>
				) : data.length === 0 ? (
					<View className="flex-1 justify-center items-center">
						<Text className="text-sm text-gray-500">El tacho está vacío.</Text>
					</View>
				) : (
					<FlatList
						data={data}
						keyExtractor={(item) => String(item.clientId ?? item.id)}
						renderItem={({ item }) => {
							const vistaPrevia = (item.cuerpo ?? "").slice(0, 80);
							const origen = item.carpetaTitulo ? `/${item.carpetaTitulo}` : undefined;
							return (
								<ListaItem
									titulo={item.titulo || "sin título"}
									subtitulo={[origen, vistaPrevia].filter(Boolean).join(" · ")}
									fecha={item.fechaHoraCreacion?.toString()}
									onClick={() => irAVerEscrito(String(item.clientId ?? item.id ?? ""), undefined)}
								/>
							);
						}}
					/>
				)}
			</Cuerpo>
		</View>
	);
}
