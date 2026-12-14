// Backend falso con estado para los tests e2e de Maestro: imita lo mínimo de la API de Noctiluca
// con datos de ejemplo, guarda lo que la app sube y lo devuelve en los pulls. /__control?caido=1 lo "cae".
import http from "node:http";

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role: "Administrador", name: "mana", exp: 4102444800 })}.firma`;

const hoy = new Date();
const iso = (diasAtras) => new Date(hoy.getTime() - diasAtras * 86400000).toISOString();
const clave = (d) => d.toISOString().slice(0, 10);
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const carpetasBase = [
	["diario", 0], ["escritos", 0], ["música", 0], ["conclusiones", 0], ["mandarina", 0], ["privado", 1],
	["proyectos y cosas pendientes del año que viene", 0],
];
const carpetas = carpetasBase.map(([titulo, priv], i) => ({
	id: i + 1, clientId: uid(i + 1), titulo, version: 1, posicion: i, criterioDeOrden: 1,
	requiereAutenticacion: !!priv, esSistema: false, cantidadDeEscritos: 0,
}));

const textos = [
	["Sobre el silencio", "Hay algo en las mañanas temprano que no se puede explicar. El ruido de la ciudad todavía no llegó y uno puede escuchar lo que piensa.\n\nAyer volví a caminar por la costanera. El río estaba quieto, casi espejado."],
	["Ideas para la banda", "- probar el tema nuevo en Re menor\n- grabar las voces con el micrófono prestado\n- pensar el orden del setlist para el sábado"],
	["Conclusiones del mes", "Dormir bien cambia todo. Cuando duermo siete horas, el resto del día se acomoda solo."],
	["Carta que no voy a mandar", "Querido F.: hace mucho que quiero escribirte esto y nunca encuentro el momento."],
	["Lista de libros", "Rayuela, Los detectives salvajes, El entenado, La invención de Morel."],
	["Gimnasio: rutina nueva", "Lunes y jueves: piernas. Martes y viernes: espalda y hombros. Miércoles: descanso activo."],
	["Sueño raro", "Estaba en una casa con infinitas habitaciones y todas daban al mismo patio."],
	["Una idea larga para un cuento sobre el faro abandonado de la costa", "El farero se fue un invierno y nadie volvió a prender la luz. Los barcos aprendieron a guiarse por otra cosa."],
	["Borrador descartado", "Esto quedó en la papelera."],
];
const escritos = textos.map(([titulo, cuerpo], i) => ({
	id: i + 1, clientId: uid(100 + i), titulo, cuerpo, carpetaId: (i % 2) + 1, carpetaClientId: uid((i % 2) + 1),
	version: 1, fechaHoraCreacion: iso(i * 3 + 1), fechaHoraEdicion: iso(i * 2), estaEnPapelera: titulo === "Borrador descartado",
}));
// Un escrito en la carpeta privada, para probar el pedido de contraseña.
const carpetaPrivada = carpetas.find((c) => c.requiereAutenticacion);
escritos.push({
	id: escritos.length + 1, clientId: uid(100 + escritos.length), titulo: "Secreto", cuerpo: "Esto solo se ve con la contraseña.",
	carpetaId: carpetaPrivada.id, carpetaClientId: carpetaPrivada.clientId, version: 1,
	fechaHoraCreacion: iso(1), fechaHoraEdicion: iso(0), estaEnPapelera: false,
});
for (const c of carpetas) c.cantidadDeEscritos = escritos.filter((e) => e.carpetaId === c.id).length;

const habitos = [["meditar", 1], ["entrenar", 1], ["cantar", 2, 30], ["leer", 1], ["practicar escalas en el piano antes de cenar", 2, 45]].map(([nombre, tipo, meta], i) => ({
	id: i + 1, clientId: uid(200 + i), nombre, tipo, activo: true, posicion: i, metaMinutos: meta, version: 1,
}));
const registrosHabito = [];
let r = 0;
for (let d = 0; d < 20; d++) for (const h of habitos) if ((d + h.id) % 3 !== 0) {
	const f = new Date(hoy.getTime() - d * 86400000);
	registrosHabito.push({
		id: ++r, clientId: uid(1000 + r), habitoId: h.id, habitoClientId: h.clientId, fecha: clave(f) + "T00:00:00",
		valorBooleano: h.tipo === 1 ? (d + h.id) % 5 !== 0 : undefined, valorNumerico: h.tipo === 2 ? ((d + h.id) % 5 === 0 ? 0 : 20 + (d % 4) * 5) : undefined, version: 1,
	});
}

const listaHoy = { id: 1, clientId: uid(300), tipo: 1, clavePeriodo: clave(hoy), fechaInicio: clave(hoy) + "T00:00:00", fechaFin: clave(hoy) + "T00:00:00", fechaCreacion: iso(0), version: 1 };
const itemsObjetivo = ["terminar el capítulo 3", "llamar a mamá", "ensayar 30 minutos", "ordenar el escritorio", "revisar las correcciones del editor y mandar la versión final antes del viernes"].map((texto, i) => ({
	id: i + 1, clientId: uid(400 + i), texto, completado: i < 2, posicion: i, listaTipo: 1, listaClavePeriodo: clave(hoy), version: 1,
	listaObjetivoClientId: listaHoy.clientId, listaObjetivoId: 1,
}));

// Semana planificada a futuro (dentro de dos semanas), con clave ISO `YYYY-Www` como la app.
const claveSemana = (d) => {
	const c = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
	c.setUTCDate(c.getUTCDate() + 4 - (c.getUTCDay() || 7));
	const semana = Math.ceil(((c - Date.UTC(c.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
	return `${c.getUTCFullYear()}-W${String(semana).padStart(2, "0")}`;
};
const claveSemanaFutura = claveSemana(new Date(hoy.getTime() + 14 * 86400000));
const listaSemanaFutura = { id: 2, clientId: uid(301), tipo: 2, clavePeriodo: claveSemanaFutura, fechaCreacion: iso(0), version: 1 };
itemsObjetivo.push(...["preparar el viaje a Rosario", "mandar el presupuesto de la grabación"].map((texto, i) => ({
	id: 10 + i, clientId: uid(410 + i), texto, completado: false, posicion: i, listaTipo: 2, listaClavePeriodo: claveSemanaFutura, version: 1,
	listaObjetivoClientId: listaSemanaFutura.clientId, listaObjetivoId: 2,
})));

// Estado mutable: lo que la app sube queda guardado y vuelve en los pulls.
const colecciones = { carpeta: carpetas, escrito: escritos, habito: habitos, registroHabito: registrosHabito, listaObjetivo: [listaHoy, listaSemanaFutura], itemObjetivo: itemsObjetivo };
let cursor = 999;
let proximoId = 5000;
let caido = false;
const cambios = []; // { cursor, tipo, entidad }
const aplicar = (o) => {
	const lista = colecciones[o.entityType];
	if (!lista) return { clientOpId: o.clientOpId, clientEntityId: o.clientEntityId, estado: "error" };
	let e = lista.find((x) => x.clientId === o.clientEntityId);
	if (o.operation === "delete") {
		if (e) lista.splice(lista.indexOf(e), 1);
		cambios.push({ cursor: ++cursor, eliminado: { tipoEntidad: o.entityType[0].toUpperCase() + o.entityType.slice(1), clientId: o.clientEntityId } });
		return { clientOpId: o.clientOpId, clientEntityId: o.clientEntityId, estado: "aplicado", serverId: e?.id, version: (e?.version ?? 0) + 1 };
	}
	if (!e) { e = { id: proximoId++, clientId: o.clientEntityId, version: 0 }; lista.push(e); }
	Object.assign(e, o.payload, { version: e.version + 1 });
	// Como el backend real: las referencias vuelven como id de servidor.
	if (o.entityType === "carpeta") e.carpetaPadreId = carpetas.find((c) => c.clientId === e.carpetaPadreClientId)?.id;
	if (o.entityType === "escrito") e.carpetaId = carpetas.find((c) => c.clientId === e.carpetaClientId)?.id ?? e.carpetaId;
	cambios.push({ cursor: ++cursor, tipo: o.entityType, entidad: e });
	return { clientOpId: o.clientOpId, clientEntityId: o.clientEntityId, estado: "aplicado", serverId: e.id, version: e.version };
};
const plural = { carpeta: "carpetas", escrito: "escritos", habito: "habitos", registroHabito: "registrosHabito", listaObjetivo: "listasObjetivo", itemObjetivo: "itemsObjetivo" };
const pullDesde = (desde) => {
	const r = { cursor, hayMas: false, carpetas: [], escritos: [], habitos: [], registrosHabito: [], listasObjetivo: [], itemsObjetivo: [], eliminados: [] };
	if (desde < 999) {
		for (const [t, l] of Object.entries(colecciones)) r[plural[t]] = [...l];
		return r;
	}
	const vistos = new Set();
	for (const c of cambios.filter((c) => c.cursor > desde).reverse()) {
		if (c.eliminado) { r.eliminados.push(c.eliminado); continue; }
		if (vistos.has(c.entidad.clientId)) continue;
		vistos.add(c.entidad.clientId);
		r[plural[c.tipo]].push(c.entidad);
	}
	return r;
};

const send = (res, code, body) => {
	res.writeHead(code, {
		"Content-Type": "application/json",
		"Access-Control-Allow-Origin": "*",
		"Access-Control-Allow-Headers": "*",
		"Access-Control-Allow-Methods": "*",
	});
	res.end(body === undefined ? "" : JSON.stringify(body));
};

http.createServer((req, res) => {
	let data = "";
	req.on("data", (c) => (data += c));
	req.on("end", () => {
		const url = new URL(req.url, "http://x");
		console.log(req.method, url.pathname);
		if (req.method === "OPTIONS") return send(res, 204);
		if (url.pathname === "/__control") {
			if (url.searchParams.has("caido")) caido = url.searchParams.get("caido") === "1";
			return send(res, 200, { caido, cursor, escritos: escritos.map((e) => ({ titulo: e.titulo, cuerpo: e.cuerpo, papelera: e.estaEnPapelera, version: e.version })), carpetas: carpetas.map((c) => c.titulo) });
		}
		if (caido) return send(res, 503, { error: "caído" });
		if (url.pathname === "/api/Auth/login") return send(res, 200, { exito: true, token });
		// Cualquier contraseña vale salvo "mal" (para probar el error).
		if (url.pathname === "/api/Auth/validar-password") {
			const { password } = JSON.parse(data || "{}");
			// Como el backend real: una contraseña incorrecta vuelve con 400.
			return password && password !== "mal"
				? send(res, 200, { exito: true })
				: send(res, 400, { exito: false, error: "Contraseña incorrecta" });
		}
		// Cambio de contraseña: la actual vale salvo "mal"; la nueva no puede ser vacía.
		if (url.pathname === "/api/Auth/cambiar-mi-password") {
			const { passwordActual, passwordNuevo } = JSON.parse(data || "{}");
			if (!passwordActual || passwordActual === "mal")
				return send(res, 400, { exito: false, error: "La contraseña actual no es correcta" });
			if (!passwordNuevo || !passwordNuevo.trim())
				return send(res, 400, { exito: false, error: "La contraseña nueva no puede estar vacía" });
			return send(res, 200, { exito: true });
		}
		if (url.pathname === "/api/Sync/cambios") {
			const desde = Number(url.searchParams.get("desde") ?? 0);
			return send(res, 200, pullDesde(desde));
		}
		if (url.pathname === "/api/Sync/aplicar") {
			const ops = JSON.parse(data || "{}").operaciones ?? [];
			const resultados = ops.map(aplicar);
			return send(res, 200, { cursor, resultados });
		}
		if (url.pathname === "/api/Papelera") return send(res, 200, escritos.filter((e) => e.estaEnPapelera));
		if (url.pathname.startsWith("/api/Carpeta")) return send(res, 200, carpetas);
		if (url.pathname.startsWith("/api/Escrito")) return send(res, 200, escritos);
		return send(res, 200, []);
	});
}).listen(Number(process.env.PUERTO ?? 5074), () => console.log(`backend falso en ${process.env.PUERTO ?? 5074}`));
