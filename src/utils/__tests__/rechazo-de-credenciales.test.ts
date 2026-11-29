import { ApiException } from "@/api/clients";
import { esRechazoDeCredenciales } from "../rechazo-de-credenciales";

const apiException = (status: number) => new ApiException("error", status, "", {}, null);

describe("esRechazoDeCredenciales", () => {
	test("400, 401 y 403 son 'la contraseña no sirve'", () => {
		expect([400, 401, 403].map((s) => esRechazoDeCredenciales(apiException(s)))).toEqual([true, true, true]);
	});

	test("un 500 o 503 no lo es: el problema es el servidor", () => {
		expect(esRechazoDeCredenciales(apiException(500))).toBe(false);
		expect(esRechazoDeCredenciales(apiException(503))).toBe(false);
	});

	test("un error de red tampoco: no hay que decir 'contraseña incorrecta'", () => {
		expect(esRechazoDeCredenciales(new TypeError("Network request failed"))).toBe(false);
		expect(esRechazoDeCredenciales(new Error("fetch failed: Could not connect to the server."))).toBe(false);
		expect(esRechazoDeCredenciales(undefined)).toBe(false);
	});
});
