import PedirPassword from "@/components/pedir-password";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useSesionPrivada } from "@/hooks/use-sesion-privada";
import {
	evaluarDestinoPrivado,
	pantallaPuedeSerPrivada,
	rutaDePantalla,
} from "@/privacidad/privacidad-core";
import { useDatosGuardPrivado } from "@/sync/lecturas";
import { ReactElement, useEffect, useState } from "react";
import { View } from "react-native";

type Params = Record<string, string | undefined>;

interface Props {
	/** Nombre de la pantalla en el Stack: el archivo de la ruta, p. ej. `[carpetaId]/escritos`. */
	nombre: string;
	params: Params | undefined;
	children: ReactElement;
}

/**
 * Envuelve cada pantalla del Stack de `(app)` (vía `screenLayout`) y pide la
 * contraseña antes de mostrar una carpeta privada, un escrito de una carpeta
 * privada, la papelera, el modo lectura o la config de privacidad (ver
 * `evaluarDestinoPrivado`). Va por pantalla y no alrededor del Stack para no
 * desmontar el historial y para que cada pantalla apilada decida con sus
 * propios parámetros.
 */
export default function GuardSesionPrivada({ nombre, params, children }: Props) {
	if (!pantallaPuedeSerPrivada(nombre, params)) return children;
	return (
		<GuardPantallaPrivada nombre={nombre} params={params}>
			{children}
		</GuardPantallaPrivada>
	);
}

/**
 * La sesión privada dura `DURACION_SESION_PRIVADA_MS`, pero no se corta en medio
 * de una pantalla: la que se abrió (o desbloqueó) con la sesión activa sigue
 * visible mientras esté en el Stack. Si no, al vencer se cerraría el escrito
 * mientras se escribe (esto se vuelve a renderizar con cada autoguardado).
 */
function GuardPantallaPrivada({ nombre, params, children }: Props) {
	const ruta = rutaDePantalla(nombre, params);
	const idEscrito = ruta.includes("/escritos/ver/") ? params?.id : undefined;
	const datos = useDatosGuardPrivado(idEscrito);
	const sesionActiva = useSesionPrivada((s) => s.sesionActiva());
	const [yaDesbloqueada, setYaDesbloqueada] = useState(false);

	const motivo = datos ? evaluarDestinoPrivado(ruta, params ?? {}, datos.carpetas, datos.escrito) : null;

	useEffect(() => {
		if (motivo && sesionActiva) setYaDesbloqueada(true);
	}, [motivo, sesionActiva]);

	if (datos === undefined) {
		return (
			<View className="flex-1 items-center justify-center">
				<LoadingSpinner />
			</View>
		);
	}

	if (motivo && !sesionActiva && !yaDesbloqueada) {
		return <PedirPassword motivo={motivo} />;
	}

	return children;
}
