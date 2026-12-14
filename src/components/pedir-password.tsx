import { api } from "@/api/api";
import { ValidarPasswordDTO } from "@/api/clients";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input-ui";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useAuth } from "@/hooks/use-auth";
import { autenticarConBiometria, biometriaDisponible } from "@/hooks/use-biometria";
import { registrarSesionTrasPassword, useSesionPrivada } from "@/hooks/use-sesion-privada";
import {
	etiquetaMotivoSesionPrivada,
	MotivoSesionPrivada,
	respuestaRechazoValidarPassword,
} from "@/privacidad/privacidad-core";
import { useEffect, useState } from "react";
import { View, TouchableOpacity } from "react-native";
import { Text } from "@/components/ui/texto";
import NetInfo from "@react-native-community/netinfo";
import { Ionicons } from "@expo/vector-icons";

interface Props {
	motivo?: MotivoSesionPrivada;
	onDesbloqueado?: () => void;
	compacto?: boolean;
}

const PedirPassword = ({ motivo, onDesbloqueado, compacto = false }: Props) => {
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [usarFaceId, setUsarFaceId] = useState(false);
	const userName = useAuth((s) => s.userName);
	const { validarOffline, renovarSesion } = useSesionPrivada();
	const verificadorOffline = useSesionPrivada((s) => s.verificadorOffline);

	useEffect(() => {
		void biometriaDisponible().then(setUsarFaceId);
	}, []);

	useEffect(() => {
		if (usarFaceId) void desbloquearConFaceId();
	}, [usarFaceId]);

	const desbloquearConFaceId = async () => {
		setError("");
		setIsLoading(true);
		try {
			const titulo = motivo ? etiquetaMotivoSesionPrivada(motivo) : "Desbloquear";
			const autenticado = await autenticarConBiometria(titulo);
			if (autenticado) {
				renovarSesion();
				onDesbloqueado?.();
			}
		} catch {
			setError("Error al autenticar con Face ID");
		} finally {
			setIsLoading(false);
		}
	};

	const handleSubmit = async () => {
		if (isLoading) return;
		if (!password) {
			setError("Escribí la contraseña");
			return;
		}
		setError("");
		setIsLoading(true);

		try {
			const estado = await NetInfo.fetch();
			const puedeValidarOffline = !!verificadorOffline;
			const userId = userName ?? "mana";

			// "Conectado" no garantiza llegar al backend (wifi sin internet, backend
			// caído): si la validación online falla por red, se intenta offline.
			let respuestaOnline: { exito?: boolean; error?: string } | undefined;
			if (estado.isConnected ?? false) {
				try {
					respuestaOnline = await api.validarPassword(new ValidarPasswordDTO({ password }));
				} catch (errorRed) {
					// Una contraseña incorrecta vuelve como 400: es una respuesta, no un error de red.
					respuestaOnline = respuestaRechazoValidarPassword(errorRed);
					if (!respuestaOnline && !puedeValidarOffline) throw errorRed;
				}
			}

			if (respuestaOnline) {
				if (respuestaOnline.exito) {
					await registrarSesionTrasPassword(password, userId);
					onDesbloqueado?.();
				} else {
					setError(respuestaOnline.error ?? "Contraseña incorrecta");
				}
			} else if (puedeValidarOffline) {
				const valido = await validarOffline(password, userId);
				if (valido) {
					renovarSesion();
					onDesbloqueado?.();
				} else {
					setError("Contraseña incorrecta");
				}
			} else {
				setError("Necesitás conexión para desbloquear por primera vez");
			}
		} catch {
			setError("Error al validar la contraseña");
		} finally {
			setIsLoading(false);
		}
	};

	const titulo = motivo ? etiquetaMotivoSesionPrivada(motivo) : "Contraseña requerida";

	return (
		<View
			className={
				compacto
					? "py-4"
					: "flex-1 items-center justify-center bg-transparent"
			}
		>
			<Card className={compacto ? "w-full border-gray-200" : "w-[350px]"}>
				<CardContent>
					<Text className="text-sm text-gray-600 mb-3 text-center">{titulo}</Text>
					<View className="gap-4">
						{usarFaceId && (
							<TouchableOpacity
								onPress={desbloquearConFaceId}
								disabled={isLoading}
								className={`w-full bg-slate-900 h-12 px-4 rounded items-center justify-center flex-row gap-2 ${isLoading ? "opacity-50" : ""}`}
							>
								<Ionicons name="scan-outline" size={20} color="white" />
								<Text className="text-white text-sm font-medium">Face ID</Text>
							</TouchableOpacity>
						)}

						<Input
							type="password"
							value={password}
							onChange={setPassword}
							placeholder="Contraseña"
							required
							disabled={isLoading}
							autoFocus={!usarFaceId}
							onSubmit={() => void handleSubmit()}
						/>

						{error !== "" && (
							<Text className="text-sm text-red-500 text-center">{error}</Text>
						)}

						<TouchableOpacity
							onPress={handleSubmit}
							disabled={isLoading}
							className={`w-full border border-slate-900 h-11 px-4 rounded items-center justify-center ${isLoading ? "opacity-50" : ""}`}
						>
							{isLoading ? <LoadingSpinner /> : <Text className="text-slate-900 text-base font-medium">Desbloquear</Text>}
						</TouchableOpacity>
					</View>
				</CardContent>
			</Card>
		</View>
	);
};

export default PedirPassword;
