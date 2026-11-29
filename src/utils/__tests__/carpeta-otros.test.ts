import { buscarCarpetaOtros } from "@/utils/carpeta-otros";
import type { CarpetaLocal } from "@/sync/tipos";

const carpeta = (c: Partial<CarpetaLocal> & { clientId: string; titulo: string }): CarpetaLocal => ({
	version: 0,
	...c,
});

describe("buscarCarpetaOtros", () => {
	it("encuentra la raíz llamada 'otros' sin importar mayúsculas ni espacios", () => {
		const otros = carpeta({ clientId: "b", titulo: " Otros " });
		expect(buscarCarpetaOtros([carpeta({ clientId: "a", titulo: "diario" }), otros])).toBe(otros);
	});

	it("ignora subcarpetas, privadas y de sistema", () => {
		expect(
			buscarCarpetaOtros([
				carpeta({ clientId: "a", titulo: "otros", carpetaPadreId: 3 }),
				carpeta({ clientId: "b", titulo: "otros", carpetaPadreClientId: "x" }),
				carpeta({ clientId: "c", titulo: "otros", requiereAutenticacion: true }),
				carpeta({ clientId: "d", titulo: "otros", esSistema: true }),
			]),
		).toBeUndefined();
	});

	it("si hay varias, devuelve la de menor posición", () => {
		const primera = carpeta({ clientId: "a", titulo: "otros", posicion: 1 });
		expect(buscarCarpetaOtros([carpeta({ clientId: "b", titulo: "otros", posicion: 5 }), primera])).toBe(primera);
	});
});
