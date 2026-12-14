import {
	carpetaRaizDe,
	esCarpetaPrivada,
	errorEnPasswordNueva,
	escritoEsPrivado,
	evaluarDestinoPrivado,
	filtrarEscritosPublicos,
	pantallaPuedeSerPrivada,
	rechazoDelBackend,
	rutaDePantalla,
} from "../privacidad-core";
import { CarpetaLocal, EscritoLocal } from "@/sync/tipos";

const carpeta = (over: Partial<CarpetaLocal> & { clientId: string }): CarpetaLocal => ({
	titulo: "c",
	version: 1,
	...over,
});

describe("privacidad-core", () => {
	const carpetas: CarpetaLocal[] = [
		carpeta({ clientId: "r1", serverId: 1, titulo: "Pública", requiereAutenticacion: false }),
		carpeta({
			clientId: "r2",
			serverId: 2,
			titulo: "Privada",
			requiereAutenticacion: true,
		}),
		carpeta({
			clientId: "s1",
			serverId: 3,
			titulo: "Sub",
			carpetaPadreId: 2,
		}),
	];

	test("carpetaRaizDe resuelve subcarpeta hasta raíz", () => {
		expect(carpetaRaizDe(3, carpetas)?.serverId).toBe(2);
	});

	test("esCarpetaPrivada usa raíz", () => {
		expect(esCarpetaPrivada(1, carpetas)).toBe(false);
		expect(esCarpetaPrivada(2, carpetas)).toBe(true);
		expect(esCarpetaPrivada(3, carpetas)).toBe(true);
	});

	test("escritoEsPrivado por carpetaId", () => {
		const escrito: EscritoLocal = {
			clientId: "e1",
			titulo: "x",
			cuerpo: "",
			version: 1,
			carpetaId: 3,
		};
		expect(escritoEsPrivado(escrito, carpetas)).toBe(true);
	});

	test("evaluarDestinoPrivado rutas especiales", () => {
		expect(evaluarDestinoPrivado("/modo-lectura", {}, carpetas)).toBe("modo_lectura");
		expect(evaluarDestinoPrivado("/papelera", {}, carpetas)).toBe("papelera");
		expect(evaluarDestinoPrivado("/carpetas-privadas", {}, carpetas)).toBe("config_privacidad");
	});

	test("evaluarDestinoPrivado carpeta pública no requiere sesión", () => {
		expect(
			evaluarDestinoPrivado("/1/escritos", { carpetaId: "1" }, carpetas),
		).toBeNull();
	});

	test("evaluarDestinoPrivado carpeta privada requiere sesión", () => {
		expect(
			evaluarDestinoPrivado("/2/escritos", { carpetaId: "2" }, carpetas),
		).toBe("carpeta_privada");
	});

	test("filtrarEscritosPublicos excluye privados", () => {
		const escritos: EscritoLocal[] = [
			{ clientId: "e1", titulo: "a", cuerpo: "", version: 1, carpetaId: 1 },
			{ clientId: "e2", titulo: "b", cuerpo: "", version: 1, carpetaId: 2 },
		];
		const filtrados = filtrarEscritosPublicos(escritos, carpetas);
		expect(filtrados).toHaveLength(1);
		expect(filtrados[0].clientId).toBe("e1");
	});

	describe("jerarquías profundas y carpetas sin subir", () => {
		const arbol: CarpetaLocal[] = [
			...carpetas,
			// Privada (2) > Sub (3) > Nieta (4) > Bisnieta (5)
			carpeta({ clientId: "n1", serverId: 4, carpetaPadreId: 3 }),
			carpeta({ clientId: "b1", serverId: 5, carpetaPadreId: 4 }),
			// Creada offline bajo la privada: sin serverId, solo con el clientId del padre.
			carpeta({ clientId: "offline-1", carpetaPadreClientId: "r2" }),
			carpeta({ clientId: "offline-2", carpetaPadreClientId: "offline-1" }),
			// Creada offline bajo la pública.
			carpeta({ clientId: "offline-pub", carpetaPadreClientId: "r1" }),
		];

		test("una sub-subcarpeta (o más abajo) de una privada es privada", () => {
			expect(esCarpetaPrivada(4, arbol)).toBe(true);
			expect(esCarpetaPrivada(5, arbol)).toBe(true);
			expect(carpetaRaizDe(5, arbol)?.serverId).toBe(2);
		});

		test("las carpetas se encuentran también por clientId", () => {
			expect(esCarpetaPrivada("r2", arbol)).toBe(true);
			expect(esCarpetaPrivada("offline-1", arbol)).toBe(true);
			expect(esCarpetaPrivada("offline-2", arbol)).toBe(true);
			expect(esCarpetaPrivada("offline-pub", arbol)).toBe(false);
		});

		test("un escrito offline (carpetaId 0 en el DTO) usa el clientId de su carpeta", () => {
			const escrito: EscritoLocal = {
				clientId: "e9",
				titulo: "x",
				cuerpo: "",
				version: 0,
				carpetaId: 0,
				carpetaClientId: "offline-1",
			};
			expect(escritoEsPrivado(escrito, arbol)).toBe(true);
		});

		test("una marca de privada en una subcarpeta también cuenta", () => {
			const conSubPrivada = [
				carpeta({ clientId: "p", serverId: 10 }),
				carpeta({ clientId: "h", serverId: 11, carpetaPadreId: 10, requiereAutenticacion: true }),
				carpeta({ clientId: "nh", serverId: 12, carpetaPadreId: 11 }),
			];
			expect(esCarpetaPrivada(10, conSubPrivada)).toBe(false);
			expect(esCarpetaPrivada(12, conSubPrivada)).toBe(true);
		});

		test("un ciclo en los datos no cuelga", () => {
			const ciclo = [
				carpeta({ clientId: "a", serverId: 20, carpetaPadreId: 21 }),
				carpeta({ clientId: "b", serverId: 21, carpetaPadreId: 20 }),
			];
			expect(esCarpetaPrivada(20, ciclo)).toBe(false);
		});

		test("ids vacíos o 0 no matchean ninguna carpeta", () => {
			expect(esCarpetaPrivada(0, arbol)).toBe(false);
			expect(esCarpetaPrivada("", arbol)).toBe(false);
			expect(esCarpetaPrivada(undefined, arbol)).toBe(false);
		});
	});

	describe("escrito en la ruta", () => {
		const privado: EscritoLocal = { clientId: "ep", titulo: "", cuerpo: "", version: 1, carpetaId: 2 };

		test("un escrito privado pide sesión aunque la URL diga una carpeta pública", () => {
			expect(
				evaluarDestinoPrivado("/1/escritos/ver/ep", { carpetaId: "1", id: "ep" }, carpetas, privado),
			).toBe("carpeta_privada");
		});

		test("desde la búsqueda, un escrito offline llega con carpetaId 0", () => {
			expect(
				evaluarDestinoPrivado("/0/escritos/ver/ep", { carpetaId: "0", id: "ep" }, carpetas, privado),
			).toBe("carpeta_privada");
		});
	});

	describe("pantallas del Stack", () => {
		test("rutaDePantalla reemplaza los parámetros", () => {
			expect(rutaDePantalla("[carpetaId]/escritos/ver/[id]", { carpetaId: "2", id: "abc" })).toBe(
				"/2/escritos/ver/abc",
			);
			expect(rutaDePantalla("papelera/ver/[id]", { id: "5" })).toBe("/papelera/ver/5");
			expect(rutaDePantalla("modo-lectura", undefined)).toBe("/modo-lectura");
			expect(rutaDePantalla("habitos/index", undefined)).toBe("/habitos");
		});

		test("pantallaPuedeSerPrivada", () => {
			expect(pantallaPuedeSerPrivada("[carpetaId]/escritos", { carpetaId: "1" })).toBe(true);
			expect(pantallaPuedeSerPrivada("[carpetaId]/nuevo", { carpetaId: "1" })).toBe(true);
			expect(pantallaPuedeSerPrivada("papelera", undefined)).toBe(true);
			expect(pantallaPuedeSerPrivada("papelera/ver/[id]", { id: "1" })).toBe(true);
			expect(pantallaPuedeSerPrivada("modo-lectura", undefined)).toBe(true);
			expect(pantallaPuedeSerPrivada("carpetas-privadas", undefined)).toBe(true);
			expect(pantallaPuedeSerPrivada("(tabs)", undefined)).toBe(false);
			expect(pantallaPuedeSerPrivada("habitos/index", undefined)).toBe(false);
			expect(pantallaPuedeSerPrivada("nuevo", undefined)).toBe(false);
		});
	});
});

describe("rechazoDelBackend", () => {
	const apiException = (status: number, response: string) => ({ isApiException: true, status, response });

	it("un 400 del backend es una contraseña incorrecta, con el mensaje del backend", () => {
		expect(
			rechazoDelBackend(apiException(400, JSON.stringify({ exito: false, error: "Contraseña incorrecta" }))),
		).toEqual({ exito: false, error: "Contraseña incorrecta" });
	});

	it("un 400 sin cuerpo legible sigue siendo un rechazo", () => {
		expect(rechazoDelBackend(apiException(400, ""))).toEqual({ exito: false });
	});

	it("los errores de red y del servidor no son un rechazo", () => {
		expect(rechazoDelBackend(new TypeError("Failed to fetch"))).toBeUndefined();
		expect(rechazoDelBackend(apiException(500, "boom"))).toBeUndefined();
		expect(rechazoDelBackend(null)).toBeUndefined();
	});
});

describe("errorEnPasswordNueva", () => {
	it("pide la nueva si está vacía o en blanco", () => {
		expect(errorEnPasswordNueva("", "")).toBe("Escribí la contraseña nueva");
		expect(errorEnPasswordNueva("  ", "  ")).toBe("Escribí la contraseña nueva");
	});

	it("avisa si la repetida no coincide", () => {
		expect(errorEnPasswordNueva("nueva-1", "nueva-2")).toBe("Las contraseñas nuevas no coinciden");
	});

	it("deja pasar una nueva bien repetida", () => {
		expect(errorEnPasswordNueva("nueva-1", "nueva-1")).toBeNull();
	});
});
