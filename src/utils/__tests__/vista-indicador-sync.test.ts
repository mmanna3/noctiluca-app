import { vistaIndicador } from "@/utils/vista-indicador-sync";

const base = { estado: "guardado" as const, online: true, guardando: false, muertas: 0, syncInicialCompleto: true };

describe("vistaIndicador", () => {
	test("con operaciones muertas no dice 'Sincronizado' y ofrece reintentar", () => {
		const vista = vistaIndicador({ ...base, muertas: 2 });
		expect(vista.etiqueta).toBe("2 cambios sin subir · reintentar");
		expect(vista.reintentaMuertas).toBe(true);
		expect(vista.claseTexto).toContain("red");
	});

	test("antes del primer sync no dice 'Pendiente de subir'", () => {
		const vista = vistaIndicador({ ...base, estado: "guardando", syncInicialCompleto: false });
		expect(vista.etiqueta).toBe("Conectando…");
	});

	test("sin conexión lo dice aunque no haya terminado el primer sync", () => {
		expect(vistaIndicador({ ...base, online: false, syncInicialCompleto: false }).etiqueta).toBe("Sin conexión");
	});

	test("un error se muestra aunque no haya terminado el primer sync", () => {
		expect(vistaIndicador({ ...base, estado: "error", syncInicialCompleto: false }).etiqueta).toBe("Error al sincronizar");
	});

	test("todo subido: 'Sincronizado ✓'", () => {
		expect(vistaIndicador(base).etiqueta).toBe("Sincronizado ✓");
	});

	test("mientras guarda: 'Guardando…'", () => {
		expect(vistaIndicador({ ...base, guardando: true, muertas: 3 }).etiqueta).toBe("Guardando…");
	});
});
