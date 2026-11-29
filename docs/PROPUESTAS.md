# Propuestas pendientes de noctiluca-app

Trabajo que salió de la revisión integral (`docs/REVISION-INTEGRAL.md`, rama `claude/revision-integral-69ec21`, PR mmanna3/noctiluca-app#1) y que **no** se implementó porque es grande, discutible o toca la identidad de la app. Este documento está pensado para que una sesión nueva, sin contexto, tome una propuesta y la lleve a cabo.

## Antes de empezar cualquiera

1. Leer `CLAUDE.md` (raíz del repo paraguas y el de esta app) y la sección 1 de `docs/REVISION-INTEGRAL.md`: qué es Noctiluca y qué cuidar (estética de texto y rutas, escribir primero, offline-first, sin tags ni gamificación).
2. Reglas de la casa: todo en español, tabs, comillas dobles, punto y coma; `Text`/`TextInput` de `@/components/ui/texto`; `Input` de `@/components/ui/input-ui` con `onSubmit`; nunca editar `src/api/clients.ts` a mano (`../scripts/generar-contrato-be-en-app.sh`); el backend (`noctiluca-be`) no se toca desde acá: si hace falta, se propone.
3. Cómo fluyen los datos: la UI lee de SQLite (`src/sync/lecturas.ts` + `lecturas-core.ts`); las escrituras van a `src/sync/repositorio-*.ts`, que guardan en SQLite, encolan en el outbox (`encolarOperacion` + `compactar`) y llaman a `sincronizarPronto()`; `src/sync/sync-engine.ts` hace push/pull contra `SyncController` (last-write-wins por `baseVersion` y timestamp).
4. Verificar:
   - `npm run lint`, `npx tsc --noEmit` y `npx jest` antes de cada commit (el CI corre lo mismo).
   - Lógica pura en `*-core.ts` o `utils/` con tests directos. Motor de sync y repositorios: `jest.mock("../db")` usa la base en memoria `src/sync/__mocks__/db.ts` (ejemplo: `src/sync/__tests__/sync-engine.test.ts`). Ojo: `import()` dinámico no anda en Jest.
   - iPhone: flujos de Maestro en `.maestro/` (ver su `README.md`). Sumar un flujo por cada cosa visible que se agregue.
   - Web: `../scripts/capturas-web/` (export con `--clear` y `EXPO_PUBLIC_API_URL` al backend falso; revisar en el bundle que no apunte a producción).
5. Commits chicos, uno por idea, con tests. Rama propia y PR contra `main`.

El orden sugerido es el de la lista: primero lo que protege datos, después lo que completa funciones, al final lo estético.

---

## P1. Administrar hábitos offline (por el outbox)

**Problema.** `src/app/(app)/administrar-habitos.tsx` usa la API directo (`api.habitoAll`, `habitoPOST`, `habitoPUT`, `habitoDELETE` con React Query). Sin conexión la lista sale vacía ("0/5 hábitos activos") mientras el inicio, que lee SQLite, muestra 5. Crear o editar offline falla. Hoy, después de guardar, se llama a `pedirSync` para que el inicio se entere (commit `80f745f`), pero es un parche.

**Lo que ya existe.**
- Tabla local `habitos` (`habitosDb` en `src/sync/db.ts`) y el pull de hábitos en `sync-engine.ts` (`for (const h of res.habitos ?? [])`).
- El tipo de entidad `"habito"` ya está en `TipoEntidadSync` (`src/sync/tipos.ts`) y `tablaDe()` lo resuelve.
- Backend: `HabitoSyncPayload` (`noctiluca-be/Api/Core/DTOs/Sync/SyncPushDTO.cs`) = `{ nombre, tipo, activo, posicion, metaMinutos }`. El delete por sync existe (`SyncCore.Eliminar`), pero **no** respeta la regla "no borrar si tiene registros" del ABM REST.
- `src/sync/repositorio-habitos.ts` solo tiene `guardarRegistroHabitoLocal`.
- Lecturas: buscar en `lecturas.ts` el hook de hábitos que usa el tracker del inicio (`src/pantallas/habitos/habit-tracker-home.tsx`).

**Diseño propuesto.**
- En `repositorio-habitos.ts` agregar `crearHabitoLocal`, `editarHabitoLocal` (nombre, tipo, meta, posición) y `cambiarActivoHabitoLocal`, con el mismo patrón que `repositorio-carpetas.ts`: `put` con `pendiente: true` + `encolarOperacion(clientId, compactar, { entityType: "habito", operation: "upsert", baseVersion, payload })` + `sincronizarPronto()`.
- **Borrar sigue siendo online** y solo si no tiene registros: el botón de borrar consulta la base local (`registrosHabitoDb`) y, si hay registros, ofrece "desactivar". Si no hay conexión, el botón borrar se deshabilita con el texto "borrar necesita conexión". (Alternativa: borrar por outbox y que el backend lo rechace si tiene registros; requiere cambio en el backend, ver P10.)
- La pantalla pasa a leer con un hook nuevo `useHabitosAdministrables()` (todos, activos e inactivos, ordenados por posición) en `lecturas.ts`, con su lógica pura en `lecturas-core.ts` o `habitos-core.ts`.
- Sacar `useApiQuery`/`useApiMutation` de la pantalla y el `pedirSync` de `despuesDeExito`.
- Reordenar (flechas ↑/↓) = `editarHabitoLocal` de las dos posiciones afectadas.

**Tests.**
- Repositorio: crear/editar/desactivar dejan la entidad pendiente y una sola operación compactada en el outbox (mock de db).
- Lógica pura del orden y del filtro activos/inactivos.
- Maestro: offline (`ACCION: caer`), crear un hábito en administrar → aparece en el tracker del inicio al instante; levantar → el backend falso lo tiene (`/__control`). Hay que sumar `habitos` a lo que devuelve `/__control` en `.maestro/backend-falso.mjs`.

**Hecho cuando.** Con el backend caído se puede crear, editar, reordenar y desactivar; el inicio lo muestra enseguida; al volver la conexión se sube solo; borrar con registros no es posible desde ningún camino.

---

## P2. Modo lectura y carpetas privadas: leer de SQLite y decidir si se linkean

**Problema.** `src/app/(app)/modo-lectura.tsx` (`api.escritoAll()`) y `src/app/(app)/carpetas-privadas.tsx` (`api.carpetaAll()`) leen de la API y **no hay ningún link** hacia ellas. Modo lectura figura en el TODO como función deseada.

**Decisión del dueño (preguntar antes de codear):** ¿se linkean desde el menú `/` o se borran?

**Si se mantienen.**
- Cambiar las lecturas por hooks de `lecturas.ts` (ya existen `useTodasLasCarpetasLocal`, `useCarpeta`, `useEscrito`; sumar los que falten con su lógica en `lecturas-core.ts`).
- Carpetas privadas debe pasar por `GuardSesionPrivada` / el pedido de contraseña igual que una carpeta privada del inicio.
- Linkear desde `src/app/(app)/habitos/index.tsx` (el menú `/`).
- Maestro: un flujo que entra a cada una offline.

**Si se borran.** Borrar las pantallas, sus entradas en `use-navegacion` y cualquier mención en docs. Revisar que ningún test las importe.

---

## P3. Gestión de carpetas: renombrar, privada, reordenar, orden de escritos

**Problema.** No hay UI para renombrar una carpeta, marcarla como privada, reordenarla ni elegir el criterio de orden de sus escritos. El backend ya lo soporta: `CarpetaSyncPayload` = `{ titulo, requiereAutenticacion, posicion, criterioDeOrden, carpetaPadreClientId, propositoCarpeta }`.

**Diseño propuesto (respetando la estética de rutas).**
- En el encabezado de `src/app/(app)/[carpetaId]/escritos.tsx`, a la derecha, una acción de texto `…` (o `editar`) que abre una hoja con acciones en minúscula: `renombrar`, `hacer privada` / `hacer pública`, `ordenar por: creación · edición · título`, `subir` / `bajar`.
- `renombrar` con `Input` y Enter (`onSubmit`).
- En `repositorio-carpetas.ts`: `actualizarCarpetaLocal(clientId, cambios)` que hace merge con lo local y encola un upsert con `payloadDeCarpeta` completo (el backend reemplaza todos los campos) y `baseVersion: actual.version`.
- Hacer privada una carpeta exige pedir la contraseña (mismo flujo que desbloquear) para no poder "esconder" algo sin saberla, y hacer pública también.
- No permitir nada de esto en carpetas `esSistema` (objetivos) ni en "otros" (renombrarla la sacaría de su rol: ver `src/utils/carpeta-otros.ts`).
- `ordenarEscritos(escritos, criterio)` ya existe en `lecturas-core.ts`: solo hay que guardar el criterio.

**Tests.** Repositorio (payload completo, baseVersion); lógica de qué acciones se ofrecen según el tipo de carpeta; Maestro: renombrar con Enter y ver el nombre nuevo en el inicio y en el encabezado.

---

## P4. Face ID con el llavero de verdad y privadas que se cierran al salir

**Problema (seguridad).** `src/hooks/use-biometria.ts` guarda la contraseña en SecureStore con `requireAuthentication: false` (líneas ~35, ~44, ~56). El Face ID que se pide antes es solo de interfaz: mientras el teléfono está desbloqueado, la contraseña se puede leer del llavero sin biometría.

**Diseño propuesto.**
- Guardar con `requireAuthentication: true` (control de acceso biométrico del llavero; opcionalmente `keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY`). La lectura dispara el Face ID del sistema por sí misma: `autenticarConBiometria` sobra antes de `leerCredencialConBiometria`.
- `hayCredencialGuardada` no puede leer el valor sin disparar Face ID: guardar aparte un indicador sin protección (por ejemplo, la clave `biometria-activa` = `"1"`).
- Migración: si existe la credencial vieja (sin protección), leerla una vez, borrarla y volver a guardarla protegida (o pedir que se entre con contraseña una vez).
- Cambiar la contraseña invalida la credencial: si el login con la guardada da `false`, borrarla.
- **Sesión privada al ir a segundo plano:** hoy dura 5 minutos en memoria (`DURACION_SESION_PRIVADA_MS` en `src/privacidad/privacidad-core.ts`, store en `src/hooks/use-sesion-privada.ts`). Agregar un `AppState.addEventListener("change")` que llame a `limpiarSesion()` (o que acorte el vencimiento) al pasar a `background`. Decidir con el dueño si al volver en menos de N segundos se mantiene.
- Relacionado: el verificador para desbloquear privadas **offline** (`verificadorOffline`) vive solo en memoria y se pierde al cerrar la app, así que después de reabrir sin conexión no se pueden desbloquear las privadas. Si se quiere que funcione, guardar el hash (no la contraseña) en SecureStore al registrarlo.

**Tests.** Unit de la lógica de migración y de "qué hacer si el login con la credencial guardada falla" (extraer a `*-core.ts`). **Probar en un iPhone real**: el simulador simula Face ID (Features → Face ID → Enrolled / Matching Face) pero no garantiza el comportamiento del llavero.

**Hecho cuando.** La credencial no se puede leer sin Face ID; la instalación existente migra sin perder el ingreso con Face ID; las privadas se cierran al ir a segundo plano (según lo que decida el dueño).

---

## P5. Cerrar sesión en la web debería borrar la base local

**Problema (privacidad).** Cerrar sesión (`useAuth.getState().logout()` desde `src/app/(app)/habitos/index.tsx`) borra el token pero deja en el navegador toda la base SQLite (OPFS), también los escritos privados. En una compu compartida, eso queda ahí.

**Diseño propuesto.**
- Al tocar "Cerrar sesión": si el outbox está vacío (`outboxDb.todas()` sin operaciones), cerrar la base y borrarla (en web, borrar el archivo OPFS: ver `src/sync/apertura-base.web.ts`; en iOS, `SQLite.deleteDatabaseAsync`), y borrar el cursor. Si hay pendientes, mostrar "Hay N cambios sin subir. Si cerrás sesión ahora se pierden." con `sincronizar y cerrar` / `cerrar igual` / `cancelar`.
- Al cerrar sesión, liberar el candado de pestaña (`candado-base-core.ts`) para que otra pestaña pueda abrir.
- En iPhone el riesgo es menor (dispositivo personal): se puede aplicar lo mismo o solo en web (`Platform.OS === "web"`). Preguntar al dueño.

**Tests.** Lógica de decisión pura (outbox vacío o no → acción); test e2e en web en `../scripts/capturas-web/`: cerrar sesión y verificar que al volver a entrar se hace un pull desde 0.

---

## P6. Escritorio (`PLAN_WEB.md`, puntos 4 y 5)

Leer `../PLAN_WEB.md` (repo paraguas) completo: tiene el diagnóstico y las decisiones pendientes. En resumen:
- En pantallas anchas (`md:`), la barra de pestañas de celular pasa a rutas arriba (`/` · `objetivos`), y se usa el scroll de la página en vez del scroll interno.
- Breadcrumb `/carpeta/título` en el escrito.
- Atajos: `n` nuevo escrito, `/` buscar, `Esc` volver (solo web, ignorados mientras se escribe en un campo).
- Solo variantes `web:` / `md:` de NativeWind: **no cambiar nada en el iPhone** (verificar con los flujos de Maestro).
- Verificación visual con `chequear-textos.mjs` a 390px y capturas a 1440px.

---

## P7. Objetivos: pasar lo no hecho y reordenar en la web

- "pasar a mañana" / "pasar a la semana que viene" para un ítem no completado: una acción de texto en el ítem (`→ mañana`) que crea el ítem en la lista del período siguiente (`repositorio-objetivos.ts`, claves de período en `src/utils/objetivos.ts`) y borra el original. Mantener el texto y la posición al final.
- Reordenar con arrastre en la web (en el iPhone ya hay un mecanismo; revisar `src/pantallas/objetivos/editor-lista-objetivos.tsx`).
- Bug chico relacionado: la etiqueta del año en objetivos se calcula al cargar el módulo. Si la app queda abierta en el cambio de año, muestra el anterior. Calcularla en render (o con un hook que cambie a medianoche).

---

## P8. Historial de versiones por escrito

**Por qué.** Es la mejor red de seguridad de una app de escribir: hoy, si algo pisa un texto (o queda como "(conflicto)"), no hay vuelta atrás.

**Diseño propuesto (solo local, primera etapa).**
- Tabla nueva `versionesEscrito (clientId, guardadoEn, titulo, cuerpo)` en `src/sync/db.ts` (con su migración de esquema) y en el mock `src/sync/__mocks__/db.ts`.
- Guardar una versión cuando el autoguardado (`src/hooks/use-autoguardado.ts`) sube un cambio y pasaron más de X minutos desde la última versión, y siempre antes de que un pull pise un texto local o se cree una copia "(conflicto)" (en `sync-engine.ts`).
- Mantener las últimas N (por ejemplo, 50) por escrito.
- UI: en el escrito, una acción de texto `versiones` que lista fecha y hora y permite ver y `restaurar` (restaurar = guardar como edición nueva, con su propia versión).
- Segunda etapa (opcional, requiere backend): subir las versiones.

**Tests.** Repositorio (cuándo se guarda una versión y el recorte a N); motor de sync (antes de pisar, guarda versión); Maestro: editar, ver la versión anterior, restaurarla.

---

## P9. Unificar el lenguaje y el menú

- "tacho" en todos lados: el pedido de contraseña dice "Papelera" (buscar `Papelera` en `src/components/` y `src/app/`). Ojo: los nombres de código (`usePapelera`, rutas `papelera`) pueden quedar; lo que cambia es el texto visible.
- Minúsculas en el menú: "Hábitos", "Resumen Semanal", "Nueva carpeta", "Tacho", "Cerrar sesión" → `/hábitos`, `/resumen`, `+ carpeta`, `/tacho`, `cerrar sesión`.
- El menú `/` (`src/app/(app)/habitos/index.tsx`, componente `PastillaAcceso`) usa botones grandes con borde e íconos: pasarlo a una lista de rutas de texto, como el resto de la app.
- "Crear carpeta" se confirma tocando el botón de volver (`< Crear carpeta`). Con Enter funcionando, conviene que el botón diga `< /` y que la acción sea Enter o un `crear` a la derecha. Además, después de crear vuelve al menú: mejor ir al inicio (donde se ve la carpeta nueva) o directo a la carpeta.
- Si se cambian textos, actualizar los selectores de los flujos de `.maestro/`.

---

## P10. Backend (proponer al dueño, no tocar desde acá)

En `noctiluca-be/Api/Core/Servicios/SyncCore.cs`, método `Eliminar`:
- **Delete de carpeta:** hoy hace `_db.Carpetas.Remove(carpeta)` y los escritos se borran en cascada **sin tombstones**, así que otros dispositivos no se enteran y quedan escritos huérfanos. La app ya no borra carpetas con escritos en el tacho (commit `fdfeb8d`), pero el backend debería rechazar el delete si la carpeta tiene escritos (estado `rechazado` o `error`) o generar tombstones para cada escrito.
- **Delete de hábito:** no respeta "no borrar si tiene registros" (sí lo hace el ABM REST). Rechazarlo igual que el REST. Esto habilita borrar hábitos por outbox (P1).
- Sacar `ObjetivoController` y sus servicios: no tienen uso (ya anotado en `PLAN_OBJETIVOS.md`).
- El login tiene el usuario fijo "mana" en la app (`src/app/login.tsx`). Para una app de un usuario es aceptable; si se quiere, leerlo de la configuración.

---

## P11. Rendimiento de las lecturas

`src/sync/use-live-query.ts` relee tablas enteras en cada cambio local (cada lectura hace `SELECT *` y filtra en JS). Con miles de escritos o registros de hábitos va a pesar, sobre todo en web.
- Medir primero: armar una base con 5.000 escritos y 20.000 registros (script en el mock o en el backend falso) y medir el tiempo de `useCarpeta` y del tracker.
- Si hace falta: consultas por carpeta (`WHERE carpetaClientId = ?`), por rango de fechas para registros, e índices en SQLite. Mantener la lógica pura en `lecturas-core.ts`.
- Que `notificarCambio` diga qué tabla cambió, para no recalcular lo que no depende de ella.

---

## P12. Editor: avisar si llega una versión más nueva mientras está abierto

Si un escrito está abierto y llega por el pull una versión más nueva (editada en otro dispositivo), el editor no se entera y al seguir escribiendo la pisa (ahora, si pierde, queda como "(conflicto)"). Propuesta: en `src/app/(app)/[carpetaId]/escritos/ver/[id].tsx`, si la `version` del escrito en SQLite cambia y no es por un envío propio, mostrar arriba "Este escrito cambió en otro dispositivo · `ver` · `seguir con el mío`". Depende de P8 para poder ofrecer "ver la otra".

---

## P13. Accesibilidad que falta

En esta rama, `Boton` aceptó `accessibilityLabel` y se etiquetaron: el menú `/`, la lupa, "volver" en el escrito y en el menú, "al tacho" y "eliminar para siempre". Falta:
- Las flechas ↑/↓ y los tachos de `administrar-habitos.tsx` y de `editor-lista-objetivos.tsx`.
- Los "volver" que son solo un ícono en las demás pantallas (buscar `chevron-back` sin texto al lado).
- Revisar con VoiceOver en el simulador (Accessibility Inspector de Xcode) que el orden de lectura del inicio tenga sentido.
