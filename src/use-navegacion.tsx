import { TipoListaObjetivoEnum } from "@/api/clients";
import { useRouter, usePathname, useLocalSearchParams } from "expo-router";

const useNavegacion = () => {
	const router = useRouter();
	const pathname = usePathname();
	const { carpetaId, id, listaId } = useLocalSearchParams<{
		carpetaId?: string;
		id?: string;
		listaId?: string;
	}>();

	/**
	 * "Volver" real: hace pop de la pantalla actual (lo mismo que el gesto de
	 * swipe-back de iOS), en vez de reemplazarla por una instancia nueva de la
	 * pantalla de origen. Usar `replace` acá duplicaba entradas en el historial
	 * nativo y hacía que el gesto pareciera no hacer nada (volvía a una
	 * pantalla idéntica en vez de a la de abajo). Solo cae a `rutaSiNoHayHistorial`
	 * si la pantalla se abrió sin historial previo (ej. deep link directo).
	 */
	const volver = (rutaSiNoHayHistorial: Parameters<typeof router.replace>[0]) => {
		if (router.canGoBack()) router.back();
		else router.replace(rutaSiNoHayHistorial);
	};

	return {
		escritoId: id,
		carpetaId: carpetaId,
		listaId,
		irALogin: () => router.replace("/login"),
		irAlInicio: () => volver("/"),
		volver,
		verEscritosDeLaCarpeta: (cId: number | string) => router.push(`/${cId}/escritos`),
		volverAEscritosHome: (carpetaIdDestino?: string | number) => {
			const idCarpeta = carpetaIdDestino ?? carpetaId;
			volver(`/${idCarpeta}/escritos`);
		},
		/**
		 * `reemplazar: true` saca la pantalla actual del historial en vez de
		 * apilar sobre ella — se usa al abrir el escrito recién creado desde
		 * "nuevo", para que el "atrás" en el visor no vuelva al formulario
		 * vacío de creación sino a la carpeta.
		 */
		irAVerEscrito: (escritoId: string, carpetaIdOverride?: string | number, reemplazar?: boolean) => {
			const idCarpeta = carpetaIdOverride ?? carpetaId;
			const navegar = reemplazar ? router.replace : router.push;
			if (pathname.includes("/papelera")) {
				navegar(`/papelera/ver/${escritoId}`);
			} else {
				navegar(`/${idCarpeta}/escritos/ver/${escritoId}`);
			}
		},
		volverAPapelera: () => volver("/papelera"),
		irANuevoEscrito: (carpetaIdDestino?: string | number) => {
			const idCarpeta = carpetaIdDestino ?? carpetaId;
			router.push(`/${idCarpeta}/nuevo`);
		},
		irANuevoEscritoSinCarpeta: () => router.push("/nuevo"),
		irACarpeta: (cId: number | string) => router.push(`/${cId}/escritos`),
		irANuevaCarpeta: () => router.push("/nueva-carpeta"),
		irANuevaSubcarpeta: () => router.push(`/${carpetaId}/nueva-subcarpeta`),
		irAPapelera: () => router.push("/papelera"),
		irAModoLectura: () => router.push("/modo-lectura"),
		irAHabitos: () => router.push("/habitos"),
		irACambiarPassword: () => router.push("/cambiar-password"),
		irAResumenHabitos: () => router.push("/resumen-habitos"),
		irAListaObjetivos: (listaIdDestino: number) =>
			router.push(`/lista-objetivos/${listaIdDestino}`),
		irACarpetasPrivadas: () => router.push("/carpetas-privadas"),
		irAAdministrarHabitos: () => router.push("/administrar-habitos"),
		irABuscarEscritos: () => router.push("/buscar-escritos"),
		irAHistoricoObjetivos: (tipo: TipoListaObjetivoEnum) =>
			router.push(`/historico-objetivos?tipo=${tipo}`),
	};
};

export default useNavegacion;
