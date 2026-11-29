import NuevoEscrito from "@/pantallas/escritos/nuevo-escrito";
import useNavegacion from "@/use-navegacion";

/** Escrito nuevo desde el "+" de una carpeta: arranca en esa carpeta. */
export default function NuevoEscritoEnCarpeta() {
	const { carpetaId } = useNavegacion();
	return <NuevoEscrito carpetaInicial={carpetaId} />;
}
