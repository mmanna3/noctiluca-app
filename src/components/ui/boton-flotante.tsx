import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "react-native";

interface Props {
	onClick: () => void;
	accessibilityLabel: string;
}

/** Espacio a dejar al final de una lista para que el botón flotante no tape el último ítem. */
export const ESPACIO_BOTON_FLOTANTE = 96;

/** Botón redondo "+" que flota abajo a la derecha de la pantalla. */
const BotonFlotante = ({ onClick, accessibilityLabel }: Props) => (
	<Pressable
		onPress={onClick}
		accessibilityRole="button"
		accessibilityLabel={accessibilityLabel}
		className="absolute right-0 bottom-4 h-14 w-14 rounded-full bg-slate-900 items-center justify-center active:opacity-70 active:scale-95 web:cursor-pointer hover:bg-slate-700"
		style={{ boxShadow: "0 6px 16px rgba(15, 23, 42, 0.28)" }}
	>
		<Ionicons name="add" size={30} color="white" />
	</Pressable>
);

export default BotonFlotante;
