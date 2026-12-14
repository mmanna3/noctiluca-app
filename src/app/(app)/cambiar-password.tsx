import { api } from "@/api/api";
import { CambiarMiPasswordDTO } from "@/api/clients";
import { Boton } from "@/components/ui/botones";
import Cuerpo from "@/components/ui/cuerpo";
import Encabezado from "@/components/ui/encabezado";
import { Input } from "@/components/ui/input-ui";
import { useAuth } from "@/hooks/use-auth";
import {
	autenticarConBiometria,
	biometriaDisponible,
	guardarCredencialParaBiometria,
	hayCredencialGuardada,
	leerCredencialConBiometria,
} from "@/hooks/use-biometria";
import { registrarSesionTrasPassword } from "@/hooks/use-sesion-privada";
import { errorEnPasswordNueva, rechazoDelBackend } from "@/privacidad/privacidad-core";
import useNavegacion from "@/use-navegacion";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Toast from "react-native-toast-message";
import { Text } from "@/components/ui/texto";
import { Ionicons } from "@expo/vector-icons";

/**
 * Cambia la contraseña (la misma del login y de las carpetas privadas). El backend
 * pide la actual: en el iPhone la pone Face ID (es la que guardó el login en el
 * llavero); en la web, o si la guardada ya no vale, se escribe.
 */
export default function CambiarPassword() {
	const { volver } = useNavegacion();
	const userName = useAuth((s) => s.userName);
	const [actual, setActual] = useState("");
	const [nueva, setNueva] = useState("");
	const [repetida, setRepetida] = useState("");
	const [error, setError] = useState("");
	const [guardando, setGuardando] = useState(false);
	const [conFaceId, setConFaceId] = useState(false);

	useEffect(() => {
		const comprobar = async () => {
			setConFaceId((await biometriaDisponible()) && (await hayCredencialGuardada()));
		};
		void comprobar();
	}, []);

	const pasarAEscribirLaActual = (mensaje: string) => {
		setConFaceId(false);
		setError(mensaje);
	};

	const guardar = async () => {
		if (guardando) return;
		const errorNueva = errorEnPasswordNueva(nueva, repetida);
		if (errorNueva) {
			setError(errorNueva);
			return;
		}
		if (!conFaceId && actual === "") {
			setError("Escribí la contraseña actual");
			return;
		}
		setError("");
		setGuardando(true);
		try {
			let passwordActual = actual;
			if (conFaceId) {
				if (!(await autenticarConBiometria("Cambiar la contraseña"))) return;
				const guardada = await leerCredencialConBiometria();
				if (!guardada) {
					pasarAEscribirLaActual("Escribí la contraseña actual");
					return;
				}
				passwordActual = guardada;
			}

			try {
				await api.cambiarMiPassword(
					new CambiarMiPasswordDTO({ passwordActual, passwordNuevo: nueva }),
				);
			} catch (errorApi) {
				const rechazo = rechazoDelBackend(errorApi);
				if (!rechazo) throw errorApi;
				// Con Face ID la actual sale del llavero: si el backend no la acepta es que
				// la contraseña se cambió en otro lado y la guardada quedó vieja.
				if (conFaceId && rechazo.error === "La contraseña actual no es correcta") {
					pasarAEscribirLaActual("La contraseña guardada en este iPhone ya no es la actual: escribila");
				} else {
					setError(rechazo.error ?? "No se pudo cambiar la contraseña");
				}
				return;
			}

			await Promise.all([
				guardarCredencialParaBiometria(nueva),
				registrarSesionTrasPassword(nueva, userName ?? "mana"),
			]);
			Toast.show({ type: "success", text1: "Contraseña cambiada" });
			volver("/habitos");
		} catch {
			setError("No se pudo cambiar la contraseña (¿hay conexión?). Probá de nuevo.");
		} finally {
			setGuardando(false);
		}
	};

	return (
		<View className="flex-1">
			<Encabezado>
				<Boton soloBorde onClick={() => volver("/habitos")}>
					<Ionicons name="chevron-back" size={16} color="#0f172a" />
					 Contraseña
				</Boton>
			</Encabezado>
			<Cuerpo>
				<View className="gap-4 w-full md:max-w-[350px]">
					{!conFaceId && (
						<Input
							type="password"
							value={actual}
							onChange={setActual}
							placeholder="Contraseña actual"
							disabled={guardando}
							autoFocus
							accessibilityLabel="contraseña actual"
						/>
					)}
					<Input
						type="password"
						value={nueva}
						onChange={setNueva}
						placeholder="Contraseña nueva"
						disabled={guardando}
						autoFocus={conFaceId}
						accessibilityLabel="contraseña nueva"
					/>
					<Input
						type="password"
						value={repetida}
						onChange={setRepetida}
						placeholder="Repetir la contraseña nueva"
						disabled={guardando}
						onSubmit={() => void guardar()}
						accessibilityLabel="repetir la contraseña nueva"
					/>
					{error !== "" && <Text className="text-sm text-red-500">{error}</Text>}
					<Boton soloBorde onClick={() => void guardar()} disabled={guardando}>
						{conFaceId ? "guardar con Face ID" : "guardar"}
					</Boton>
					<Text className="text-xs text-gray-500">
						Es la misma contraseña para entrar y para las carpetas privadas.
					</Text>
				</View>
			</Cuerpo>
		</View>
	);
}
