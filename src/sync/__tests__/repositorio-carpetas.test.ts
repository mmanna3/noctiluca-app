jest.mock("../db");
jest.mock("../sync-engine", () => ({ sincronizarPronto: jest.fn() }));

const db = require("../db") as typeof import("../db") & { __reiniciar: () => void };
const { eliminarCarpetaLocal } = require("../repositorio-carpetas") as typeof import("../repositorio-carpetas");

beforeEach(async () => {
	db.__reiniciar();
	await db.carpetasDb.put({ clientId: "c1", serverId: 1, titulo: "vieja", version: 2 });
});

describe("eliminarCarpetaLocal", () => {
	test("no borra una carpeta con escritos en el tacho (el servidor los borraría en cascada)", async () => {
		await db.escritosDb.put({ clientId: "e1", serverId: 9, titulo: "t", cuerpo: "", carpetaId: 1, version: 1, estaEnPapelera: true });

		const resultado = await eliminarCarpetaLocal("c1");

		expect(resultado).toEqual({ eliminada: false, escritosEnTacho: 1 });
		expect(await db.carpetasDb.porClientId("c1")).toBeDefined();
		expect(await db.escritosDb.porClientId("e1")).toBeDefined();
		expect(await db.outboxDb.todas()).toHaveLength(0);
	});

	test("borra una carpeta vacía y encola el delete", async () => {
		const resultado = await eliminarCarpetaLocal("c1");

		expect(resultado).toEqual({ eliminada: true });
		expect(await db.carpetasDb.porClientId("c1")).toBeUndefined();
		const [op] = await db.outboxDb.todas();
		expect(op).toMatchObject({ entityType: "carpeta", operation: "delete", baseVersion: 2 });
	});
});
