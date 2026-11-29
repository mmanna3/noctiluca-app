// Habla con el backend falso (scripts/capturas-web/backend-falso.mjs del repo paraguas).
// Uso desde un flujo: runScript con env ACCION=caer | levantar | estado.
var base = typeof BACKEND !== "undefined" ? BACKEND : "http://localhost:5074";
var accion = typeof ACCION !== "undefined" ? ACCION : "estado";
var q = accion === "caer" ? "?caido=1" : accion === "levantar" ? "?caido=0" : "";
var r = http.get(base + "/__control" + q);
output.backend = json(r.body);
