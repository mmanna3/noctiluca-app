import SelectorCarpeta from "@/components/selector-carpeta";
import { Boton } from "@/components/ui/botones";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { TextInput } from "@/components/ui/texto";
import useNavegacion from "@/use-navegacion";
import { useTodasLasCarpetasLocal } from "@/sync/lecturas";
import { obtenerOCrearCarpetaOtros } from "@/sync/repositorio-carpetas";
import { crearEscritoLocal } from "@/sync/repositorio-escritos";
import { CarpetaLocal } from "@/sync/tipos";
import { buscarCarpetaOtros } from "@/utils/carpeta-otros";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import Toast from "react-native-toast-message";

interface Props {
	/** Carpeta desde la que se abrió (id de servidor o clientId). Sin carpeta = "otros". */
	carpetaInicial?: string;
}

/** Elegida por el usuario en el selector; `undefined` dentro = "otros" aún sin crear. */
type Eleccion = { carpeta: CarpetaLocal | undefined } | null;

/**
 * Escribir un escrito nuevo. Se guarda al tocar "guardar" o al salir con el
 * gesto de volver; si quedó vacío no se crea nada.
 */
export default function NuevoEscrito({ carpetaInicial }: Props) {
	const { volver } = useNavegacion();
	const carpetas = useTodasLasCarpetasLocal();
	const [titulo, setTitulo] = useState("");
	const [cuerpo, setCuerpo] = useState("");
	const [eleccion, setEleccion] = useState<Eleccion>(null);
	const [guardando, setGuardando] = useState(false);
	const creado = useRef(false);

	const carpetaDeInicio =
		carpetaInicial !== undefined
			? carpetas?.find((c) => c.clientId === carpetaInicial || String(c.serverId) === carpetaInicial)
			: buscarCarpetaOtros(carpetas ?? []);
	const destino = eleccion ? eleccion.carpeta : carpetaDeInicio;

	/** Crea el escrito (una sola vez). Devuelve la carpeta donde quedó, o null si no había nada. */
	const crear = async (): Promise<CarpetaLocal | null> => {
		if (creado.current || (!titulo.trim() && !cuerpo.trim())) return null;
		creado.current = true;
		const carpeta = destino ?? (await obtenerOCrearCarpetaOtros());
		await crearEscritoLocal({
			titulo: titulo.trim(),
			cuerpo,
			carpetaClientId: carpeta.clientId,
			carpetaId: carpeta.serverId,
		});
		return carpeta;
	};

	// Si sale con el gesto de volver (o cierra la pantalla) sin tocar "guardar", se guarda igual.
	const crearRef = useRef(crear);
	crearRef.current = crear;
	useEffect(() => () => void crearRef.current(), []);

	const guardarYVolver = async () => {
		if (guardando) return;
		setGuardando(true);
		const carpeta = await crear();
		if (carpeta) Toast.show({ type: "success", text1: `Guardado en /${carpeta.titulo}` });
		volver("/");
	};

	return (
		<ScrollView
			style={{ flex: 1 }}
			contentContainerStyle={{ flexGrow: 1 }}
			keyboardShouldPersistTaps="handled"
			automaticallyAdjustKeyboardInsets
		>
			<Encabezado>
				<Boton soloBorde onClick={guardarYVolver} disabled={guardando}>
					{guardando ? <LoadingSpinner /> : <Ionicons name="chevron-back" size={16} color="#0f172a" />}
					 guardar
				</Boton>
				<View className="flex-row items-center gap-2 shrink ml-3">
					<SelectorCarpeta
						carpetaClientId={destino?.clientId}
						onElegir={(carpeta) => setEleccion({ carpeta })}
						tituloHoja="Guardar en…"
						disabled={guardando || carpetas === undefined}
					/>
				</View>
			</Encabezado>
			<Cuerpo className="flex-1">
				<TextInput
					value={titulo}
					onChangeText={setTitulo}
					placeholder="Título (opcional)"
					className="text-xl font-semibold text-slate-900 py-2 mb-2"
				/>
				<View className="pt-4 flex-1">
					<TextInput
						value={cuerpo}
						onChangeText={setCuerpo}
						placeholder="Escribí lo que quieras…"
						multiline
						autoFocus
						textAlignVertical="top"
						className="flex-1 text-base text-slate-900 py-2"
					/>
				</View>
			</Cuerpo>
		</ScrollView>
	);
}
