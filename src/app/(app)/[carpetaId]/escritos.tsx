import { CarpetaDTO } from "@/api/clients";
import { Boton } from "@/components/ui/botones";
import BotonFlotante, { ESPACIO_BOTON_FLOTANTE } from "@/components/ui/boton-flotante";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import ListaItem from "@/components/ui/lista-item";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import useNavegacion from "@/use-navegacion";
import { useCarpeta } from "@/sync/lecturas";
import { eliminarCarpetaLocal } from "@/sync/repositorio-carpetas";
import { useState } from "react";
import { FlatList, View } from "react-native";
import { Text } from "@/components/ui/texto";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";

const subtituloCarpeta = (c: CarpetaDTO): string => {
	const cantidad = c.cantidadDeEscritos ?? 0;
	if (cantidad === 1) return "1 escrito";
	return `${cantidad} escritos`;
};

export default function VerCarpeta() {
	const { irAlInicio, irACarpeta, irANuevoEscrito, irAVerEscrito, irANuevaSubcarpeta, carpetaId } = useNavegacion();
	const [eliminando, setEliminando] = useState(false);

	const data = useCarpeta(carpetaId);

	// irAlInicio hace pop (router.back()) a la pantalla anterior, sea la
	// carpeta padre o Inicio, según de dónde vino el usuario.
	const volver = irAlInicio;

	const eliminarCarpeta = async () => {
		if (!data?.clientId || eliminando) return;
		setEliminando(true);
		const resultado = await eliminarCarpetaLocal(data.clientId);
		if (!resultado.eliminada) {
			setEliminando(false);
			const n = resultado.escritosEnTacho;
			Toast.show({
				type: "error",
				text1: n === 1 ? "Tiene 1 escrito en el tacho" : `Tiene ${n} escritos en el tacho`,
				text2: "Restauralos o eliminalos para siempre antes de borrar la carpeta.",
			});
			return;
		}
		Toast.show({ type: "success", text1: `Carpeta '${data.titulo}' eliminada` });
		volver();
	};

	if (data === undefined) {
		return (
			<View className="flex-1 justify-center items-center">
				<LoadingSpinner />
			</View>
		);
	}

	const tieneSubcarpetas = !!(data?.cantidadDeSubCarpetas && data.cantidadDeSubCarpetas > 0);
	const tieneEscritos = !!(data?.cantidadDeEscritos && data.cantidadDeEscritos > 0);
	const esCarpetaSistema = data?.esSistema === true;
	const estaVacia = !tieneEscritos && !tieneSubcarpetas;
	// Un solo nivel de subcarpetas (ver TODO.md): solo las carpetas raíz pueden tener.
	const puedeTenerSubcarpetas = !esCarpetaSistema && (data?.carpetaPadreId === undefined || data?.carpetaPadreId === null);

	return (
		<View className="flex-1">
			<Encabezado>
				<Boton soloBorde truncar onClick={volver}>
					<Ionicons name="chevron-back" size={16} color="#0f172a" />
					/{data?.titulo ?? ""}
				</Boton>
				{puedeTenerSubcarpetas && (
					<Boton sinBorde onClick={irANuevaSubcarpeta} className="shrink-0 ml-2">
						<Text className="text-gray-500 font-medium">+ subcarpeta</Text>
					</Boton>
				)}
			</Encabezado>
			<Cuerpo className="flex-1">
				{estaVacia ? (
					<View className="flex-1 justify-center items-center">
						<Text className="text-sm text-gray-500">No hay escritos en esta carpeta.</Text>
						{!esCarpetaSistema && (
							<Boton soloBorde onClick={eliminarCarpeta} disabled={eliminando} className="mt-4">
								{eliminando ? <LoadingSpinner /> : "¿Eliminar carpeta?"}
							</Boton>
						)}
					</View>
				) : (
					<FlatList
						contentContainerStyle={{ paddingBottom: ESPACIO_BOTON_FLOTANTE }}
						data={[
							...(tieneSubcarpetas ? (data?.subCarpetas ?? []) as CarpetaDTO[] : []).map(
								(c) => ({ tipo: "carpeta" as const, item: c }),
							),
							...(tieneEscritos ? (data?.escritos ?? []) : []).map(
								(e) => ({ tipo: "escrito" as const, item: e }),
							),
						]}
						keyExtractor={(x) => `${x.tipo}-${x.item.id ?? (x.item as { titulo?: string }).titulo}`}
						renderItem={({ item: x }) => {
							if (x.tipo === "carpeta") {
								const c = x.item as CarpetaDTO;
								const destino = c.id ?? c.clientId;
								return (
									<ListaItem
										titulo={c.titulo ?? ""}
										tituloEspaciado
										subtitulo={subtituloCarpeta(c)}
										onClick={() => destino !== undefined && irACarpeta(destino)}
									/>
								);
							}
							const e = x.item;
							return (
								<ListaItem
									titulo={(e as { titulo?: string }).titulo ?? ""}
									subtitulo={((e as { cuerpo?: string }).cuerpo ?? "").slice(0, 80)}
									fecha={(e as { fechaHoraCreacion?: Date | string }).fechaHoraCreacion?.toString()}
									onClick={() => irAVerEscrito(
										((e as { id?: number; clientId?: string }).id ?? (e as { clientId?: string }).clientId ?? "").toString(),
										carpetaId,
									)}
								/>
							);
						}}
					/>
				)}
			</Cuerpo>
			<BotonFlotante
				onClick={() => irANuevoEscrito(data?.id ?? carpetaId)}
				accessibilityLabel={`Escribir algo nuevo en /${data?.titulo ?? ""}`}
			/>
		</View>
	);
}
