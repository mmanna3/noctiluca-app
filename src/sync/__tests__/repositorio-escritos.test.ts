jest.mock("../db");
jest.mock("../sync-engine", () => ({ sincronizarPronto: jest.fn() }));

const db = require("../db") as typeof import("../db") & { __reiniciar: () => void };
const { cambiarPapeleraLocal, crearEscritoLocal, eliminarEscritoDefinitivoLocal } =
	require("../repositorio-escritos") as typeof import("../repositorio-escritos");
const { papeleraDesde } = require("../lecturas-core") as typeof import("../lecturas-core");

beforeEach(async () => {
	db.__reiniciar();
	await db.carpetasDb.put({ clientId: "c1", serverId: 1, titulo: "diario", version: 1 });
	await db.escritosDb.put({
		clientId: "e1",
		serverId: 10,
		titulo: "Sueño raro",
		cuerpo: "una casa con infinitas habitaciones",
		carpetaClientId: "c1",
		carpetaId: 1,
		version: 3,
		estaEnPapelera: true,
	});
});

describe("tacho", () => {
	test("lista lo tirado con la carpeta de origen, sin depender del servidor", async () => {
		const tacho = papeleraDesde(await db.carpetasDb.todas(), await db.escritosDb.todos());
		expect(tacho.map((e) => [e.titulo, e.carpetaTitulo])).toEqual([["Sueño raro", "diario"]]);
	});

	test("restaurar lo saca del tacho y encola el cambio", async () => {
		await cambiarPapeleraLocal("e1", false);
		expect((await db.escritosDb.porClientId("e1"))?.estaEnPapelera).toBe(false);
		const [op] = await db.outboxDb.todas();
		expect(op).toMatchObject({ operation: "upsert", baseVersion: 3, payload: { estaEnPapelera: false } });
	});

	test("eliminar para siempre lo borra local y encola un delete", async () => {
		await eliminarEscritoDefinitivoLocal("e1");
		expect(await db.escritosDb.porClientId("e1")).toBeUndefined();
		const ops = await db.outboxDb.todas();
		expect(ops).toHaveLength(1);
		expect(ops[0]).toMatchObject({ operation: "delete", clientEntityId: "e1", baseVersion: 3 });
	});

	test("eliminar un escrito que nunca subió deja un solo delete (no el alta)", async () => {
		const id = await crearEscritoLocal({ titulo: "borrador", cuerpo: "x", carpetaClientId: "c1" });
		await cambiarPapeleraLocal(id, true);
		await eliminarEscritoDefinitivoLocal(id);
		const ops = (await db.outboxDb.todas()).filter((o) => o.clientEntityId === id);
		expect(ops.map((o) => o.operation)).toEqual(["delete"]);
	});
});
