import { opcionesDeCarpetas } from "@/utils/opciones-carpetas";
import type { CarpetaLocal } from "@/sync/tipos";

const carpeta = (c: Partial<CarpetaLocal> & { clientId: string; titulo: string }): CarpetaLocal => ({
	version: 0,
	...c,
});

describe("opcionesDeCarpetas", () => {
	it("pone 'otros' primero, después cada raíz con sus subcarpetas, sin objetivos", () => {
		const opciones = opcionesDeCarpetas([
			carpeta({ clientId: "d", titulo: "diario", serverId: 1, posicion: 1 }),
			carpeta({ clientId: "s", titulo: "sueños", carpetaPadreId: 1 }),
			carpeta({ clientId: "p", titulo: "privada", serverId: 2, posicion: 2, requiereAutenticacion: true }),
			carpeta({ clientId: "o", titulo: "objetivos", serverId: 3, propositoCarpeta: 1 }),
			carpeta({ clientId: "x", titulo: "otros", serverId: 4, posicion: 9 }),
		]);
		expect(opciones.map((o) => o.ruta)).toEqual(["/otros", "/diario", "/diario/sueños", "/privada"]);
		expect(opciones.find((o) => o.ruta === "/privada")?.esPrivada).toBe(true);
	});

	it("ofrece 'otros' aunque todavía no exista", () => {
		const [primera] = opcionesDeCarpetas([carpeta({ clientId: "d", titulo: "diario" })]);
		expect(primera.ruta).toBe("/otros");
		expect(primera.carpeta).toBeUndefined();
	});
});
