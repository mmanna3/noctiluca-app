import { CarpetaDTO } from "@/api/clients";
import { Boton } from "@/components/ui/botones";
import BotonFlotante, { ESPACIO_BOTON_FLOTANTE } from "@/components/ui/boton-flotante";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import ListaItem from "@/components/ui/lista-item";
import useNavegacion from "@/use-navegacion";
import HabitTrackerHome from "@/pantallas/habitos/habit-tracker-home";
import { useCarpetasRaiz } from "@/sync/lecturas";
import { esCarpetaObjetivos } from "@/utils/objetivos";
import { esTituloOtros } from "@/utils/carpeta-otros";
import { FlatList, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const esOtros = (c: CarpetaDTO): boolean => esTituloOtros(c.titulo) && !c.esSistema && !c.requiereAutenticacion;

const subtituloCarpeta = (c: CarpetaDTO): string => {
	const cantidad = c.cantidadDeEscritos ?? 0;
	const escritos = cantidad === 1 ? "1 escrito" : `${cantidad} escritos`;
	return esOtros(c) ? `sin catalogar · ${escritos}` : escritos;
};

export default function Inicio() {
	const { irAHabitos, irABuscarEscritos, verEscritosDeLaCarpeta, irANuevoEscritoSinCarpeta } = useNavegacion();

	const data = useCarpetasRaiz();

	if (data === undefined) {
		return (
			<View className="flex-1 justify-center items-center gap-2">
				<LoadingSpinner />
			</View>
		);
	}

	// La carpeta de sistema "objetivos" (y sus subcarpetas día/semana/mes) ahora
	// se muestran en sus propias tabs; no tiene sentido repetirla acá.
	// "otros" (lo sin catalogar) va primera, para que se note lo que falta ordenar.
	const carpetasRaiz = data
		.filter((c) => !esCarpetaObjetivos(c.propositoCarpeta))
		.sort((a, b) => Number(esOtros(b)) - Number(esOtros(a)));

	return (
		<View className="flex-1">
			<Encabezado>
				<Boton soloBorde onClick={irAHabitos} accessibilityLabel="menú">
					/
				</Boton>
				<Boton soloBorde onClick={irABuscarEscritos} accessibilityLabel="buscar">
					<Ionicons name="search-outline" size={20} color="#0f172a" />
				</Boton>
			</Encabezado>
			<Cuerpo className="flex-1">
				{/*
				 * El tracker va como encabezado de la lista (y no arriba de ella) para que
				 * scrollee toda la pantalla: si no, en el iPhone ocupaba media pantalla fija
				 * y las carpetas quedaban en un scroll interno de tres filas.
				 */}
				<FlatList
					data={carpetasRaiz}
					ListHeaderComponent={<HabitTrackerHome onVerTodos={irAHabitos} />}
					keyboardShouldPersistTaps="handled"
					automaticallyAdjustKeyboardInsets
					contentContainerStyle={{ paddingBottom: ESPACIO_BOTON_FLOTANTE }}
					keyExtractor={(item) => String(item.id ?? item.clientId ?? item.titulo)}
					renderItem={({ item }) => (
						<ListaItem
							titulo={item.titulo ?? ""}
							tituloEspaciado
							subtitulo={subtituloCarpeta(item)}
							icono={
								item.requiereAutenticacion ? (
									<Ionicons name="lock-closed" size={14} color="#9ca3af" />
								) : undefined
							}
							onClick={() => {
								const destino = item.id ?? item.clientId;
								if (destino !== undefined) verEscritosDeLaCarpeta(destino);
							}}
						/>
					)}
				/>
			</Cuerpo>
			<BotonFlotante onClick={irANuevoEscritoSinCarpeta} accessibilityLabel="Escribir algo nuevo" />
		</View>
	);
}
