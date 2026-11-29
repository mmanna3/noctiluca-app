import PedirPassword from "@/components/pedir-password";
import { useSesionPrivada } from "@/hooks/use-sesion-privada";
import { useTodasLasCarpetasLocal } from "@/sync/lecturas";
import { CarpetaLocal } from "@/sync/tipos";
import { OpcionCarpeta as Opcion, opcionesDeCarpetas } from "@/utils/opciones-carpetas";
import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/texto";

interface Props {
	/** Carpeta actual (clientId o id de servidor). Vacía = "otros". */
	carpetaClientId?: string;
	carpetaId?: number;
	/** Recibe la carpeta elegida, o `undefined` si eligió "otros" y todavía no existe. */
	onElegir: (carpeta: CarpetaLocal | undefined) => void;
	disabled?: boolean;
	/** Título de la hoja (por defecto "Mover a…"). */
	tituloHoja?: string;
}

/**
 * Chip con la carpeta donde está (o va a quedar) un escrito. Al tocarlo abre una
 * hoja con todas las carpetas para cambiarla. Las privadas piden contraseña si
 * no hay sesión privada activa.
 */
const SelectorCarpeta = ({ carpetaClientId, carpetaId, onElegir, disabled, tituloHoja = "Mover a…" }: Props) => {
	const carpetas = useTodasLasCarpetasLocal();
	const sesionActiva = useSesionPrivada((s) => s.sesionActiva);
	const [abierto, setAbierto] = useState(false);
	// La hoja se apoya en el borde de abajo: que la lista no quede debajo de la barrita de inicio del iPhone.
	const { bottom: margenInferior } = useSafeAreaInsets();
	const [pidiendoPassword, setPidiendoPassword] = useState<Opcion | null>(null);

	const opciones = useMemo(() => opcionesDeCarpetas(carpetas ?? []), [carpetas]);

	const actual = opciones.find((o) =>
		carpetaClientId !== undefined || carpetaId !== undefined
			? o.carpeta !== undefined &&
				(o.carpeta.clientId === carpetaClientId || (carpetaId !== undefined && o.carpeta.serverId === carpetaId))
			: o === opciones[0],
	);

	const cerrar = () => {
		setAbierto(false);
		setPidiendoPassword(null);
	};

	const elegir = (opcion: Opcion) => {
		if (opcion.esPrivada && !sesionActiva()) {
			setPidiendoPassword(opcion);
			return;
		}
		cerrar();
		if (opcion !== actual) onElegir(opcion.carpeta);
	};

	return (
		<>
			<Pressable
				onPress={disabled ? undefined : () => setAbierto(true)}
				disabled={disabled}
				accessibilityRole="button"
				accessibilityLabel={`Carpeta: ${actual?.ruta ?? ""}. Cambiar carpeta`}
				className={`flex-row items-center gap-1 h-9 pl-3 pr-2 rounded-full bg-gray-100 shrink ${disabled ? "opacity-50" : "active:opacity-40 web:cursor-pointer hover:bg-gray-200"}`}
			>
				<Text className="text-sm text-slate-700 shrink" numberOfLines={1}>
					{actual?.ruta ?? "…"}
				</Text>
				<Ionicons name="chevron-down" size={14} color="#334155" />
			</Pressable>

			<Modal visible={abierto} transparent animationType="fade" onRequestClose={cerrar}>
				{/* Al pedir contraseña aparece el teclado: la hoja sube para que no lo tape. */}
				<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
					<Pressable onPress={cerrar} className="flex-1 bg-black/30 justify-end md:justify-center">
						<Pressable
							onPress={() => undefined}
							className="bg-white w-full max-w-md self-center rounded-t-2xl md:rounded-2xl pt-4 max-h-[75%] web:cursor-default"
							style={{ paddingBottom: Math.max(margenInferior, 16) + 8 }}
						>
							<View className="flex-row items-center justify-between px-5 pb-2">
								<Text className="text-base font-semibold text-slate-900">
									{pidiendoPassword ? pidiendoPassword.ruta : tituloHoja}
								</Text>
								<Pressable
									onPress={pidiendoPassword ? () => setPidiendoPassword(null) : cerrar}
									accessibilityLabel={pidiendoPassword ? "Volver a la lista" : "Cerrar"}
									className="h-9 w-9 items-center justify-center rounded-full active:opacity-40 web:cursor-pointer hover:bg-gray-100"
								>
									<Ionicons name={pidiendoPassword ? "chevron-back" : "close"} size={20} color="#64748b" />
								</Pressable>
							</View>
							{pidiendoPassword ? (
								<View className="px-5">
									<PedirPassword
										compacto
										motivo="carpeta_privada"
										onDesbloqueado={() => {
											const opcion = pidiendoPassword;
											cerrar();
											if (opcion !== actual) onElegir(opcion.carpeta);
										}}
									/>
								</View>
							) : (
								<ScrollView>
									{opciones.map((o) => {
										const elegida = o === actual;
										return (
											<Pressable
												key={o.clave}
												onPress={() => elegir(o)}
												accessibilityRole="button"
												accessibilityState={{ selected: elegida }}
												className={`flex-row items-center gap-2 min-h-12 py-3 pr-5 active:bg-gray-100 web:cursor-pointer hover:bg-gray-50 ${o.esSubcarpeta ? "pl-10" : "pl-5"}`}
											>
												<Text
													className={`flex-1 text-base ${elegida ? "font-semibold text-slate-900" : "text-slate-700"}`}
													numberOfLines={1}
												>
													{o.esSubcarpeta ? o.carpeta?.titulo : o.ruta}
												</Text>
												{o.esPrivada && !o.esSubcarpeta && (
													<Ionicons name="lock-closed" size={14} color="#9ca3af" />
												)}
												{elegida && <Ionicons name="checkmark" size={18} color="#0f172a" />}
											</Pressable>
										);
									})}
								</ScrollView>
							)}
						</Pressable>
					</Pressable>
				</KeyboardAvoidingView>
			</Modal>
		</>
	);
};

export default SelectorCarpeta;
