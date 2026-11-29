import GuardSesionPrivada from "@/components/guard-sesion-privada";
import IndicadorSync from "@/components/indicador-sync";
import { RequiereAutenticacion } from "@/components/requiere-autenticacion";
import { iniciarNotificacionesHabitos } from "@/notificaciones/notificaciones";
import { router, Stack } from "expo-router";
import { useEffect } from "react";
import { Platform, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Agenda y mantiene las notificaciones de hábitos (solo iPhone) mientras hay sesión. */
function NotificacionesHabitos() {
	useEffect(() => iniciarNotificacionesHabitos((ruta) => router.push(ruta as never)), []);
	return null;
}

const esWeb = Platform.OS === "web";

/** Margen lateral de las pantallas en el iPhone: lo mismo que `px-5` (en nativo NativeWind usa rem = 14). */
const MARGEN_LATERAL = 17.5;

export default function AppLayout() {
	return (
		<RequiereAutenticacion>
			<SafeAreaView className="flex-1 bg-white" edges={["top", "bottom"]}>
				<NotificacionesHabitos />
				{/*
				 * En el iPhone el Stack ocupa todo el ancho y el margen va dentro de cada
				 * pantalla: si el margen envolviera al Stack, un toque en el borde de la
				 * pantalla caería fuera de él y el gesto de deslizar para volver no andaría.
				 * En la web se mantiene la columna centrada.
				 */}
				<View className={esWeb ? "flex-1 px-5 max-w-2xl md:max-w-4xl md:px-8 w-full self-center" : "flex-1"}>
					<View className={esWeb ? "" : "px-5"}>
						<IndicadorSync />
					</View>
					<View className="flex-1 pt-1">
						{/*
						 * Stack nativo (y no Slot) para tener la transición y el gesto de
						 * deslizar desde el borde para volver en iOS. Sin encabezado: cada
						 * pantalla dibuja el suyo.
						 */}
						<Stack
							screenOptions={{
								headerShown: false,
								contentStyle: {
									backgroundColor: "#ffffff",
									paddingHorizontal: esWeb ? 0 : MARGEN_LATERAL,
								},
							}}
							screenLayout={({ route, children }) => (
								<GuardSesionPrivada
									nombre={route.name}
									params={route.params as Record<string, string | undefined> | undefined}
								>
									{children}
								</GuardSesionPrivada>
							)}
						/>
					</View>
				</View>
			</SafeAreaView>
		</RequiereAutenticacion>
	);
}
