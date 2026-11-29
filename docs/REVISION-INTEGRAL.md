# Revisión integral de noctiluca-app

> Noviembre de 2026, rama `claude/revision-integral-69ec21`. Parte de `b7bfa92` (el guard de carpetas privadas ya montado).
> Revisé el código, el `git log`, los planes del repo paraguas (`PLAN_WEB.md`, `PLAN_OBJETIVOS.md`, `TODO.md`, `docs/CONTEXTO-NOCTILUCA.md`), el backend (solo lectura) y usé la web de verdad contra un backend falso. En el iPhone solo miré el simulador, que corre `main` (ver "Qué no pude verificar").

## 1. Qué es Noctiluca y qué la hace única

Noctiluca es un **cuaderno personal de una sola persona**: el lugar donde mana escribe, piensa y se organiza. No es una app de notas para equipos ni un gestor de proyectos. Tiene tres cosas que casi ninguna app junta, y las junta en una sola pantalla:

1. **Escritos en carpetas** (diario, conclusiones, música, la banda…), con carpetas privadas detrás de contraseña o Face ID, tacho y búsqueda.
2. **Hábitos** chicos y diarios (sí/no o minutos, como máximo 5 activos), arriba del inicio, con recordatorios locales en el iPhone.
3. **Objetivos por horizonte de tiempo**: hoy, semana, mes, año y "5 años", con planificación de días y semanas futuras, histórico y widgets de iOS.

Las decisiones que la diferencian, y que conviene proteger:

- **La estética de rutas.** Los botones son caminos: `/`, `< /diario`, `/tacho`, `+ subcarpeta`. Las acciones son palabras en minúscula ("guardar", "restaurar"). Texto negro sobre blanco, una sola tipografía (Instrument Sans) y casi ningún ícono. Se parece más a una terminal amable o a Claude que a una app de productividad. Es la cara de la app: cualquier mejora tiene que poder decirse con una palabra o una ruta.
- **Escribir primero.** El "+" flotante abre un escrito en blanco con el teclado arriba; si no elegís carpeta, va a `/otros` ("sin catalogar") y queda primera en el inicio para ordenarla después. Salir con el gesto de volver guarda. No hay formularios ni títulos obligatorios.
- **Offline primero de verdad.** Todo se lee de SQLite y se escribe ahí; un outbox sube los cambios cuando hay red. La app abre y funciona sin conexión, en el iPhone y en la web (OPFS, con una sola pestaña dueña de la base).
- **El tiempo como eje.** El tracker de la semana arriba del inicio, objetivos que van del día al lustro, el histórico. La pregunta de la app no es "¿dónde guardé esto?", sino "¿qué hago hoy, esta semana, estos cinco años?".
- **Privacidad sin ceremonia.** Las carpetas privadas se piden solo al entrar, la sesión dura 5 minutos y no se corta en medio de un escrito. La búsqueda no muestra lo privado. Hay verificador offline de la contraseña.
- **Límites a propósito.** Cinco hábitos activos y un nivel de subcarpetas. Son decisiones de diseño, no carencias.

Qué **no** es, y está bien que no sea: no tiene tags, backlinks, markdown enriquecido, colaboración, adjuntos, plantillas ni bases de datos. Sumar eso la volvería otra app.

## 2. Comparación con apps del estilo

| Tema | Referencias | Haría mejor a Noctiluca siendo Noctiluca | La volvería genérica |
|---|---|---|---|
| Capturar rápido | Apple Notes, Bear, Drafts, Things (Quick Entry) | Ya está el "+" con `/otros`. Faltan: **atajo de teclado en la web** (`n` o `⌘K` → nuevo escrito, `/` → buscar), un **widget o atajo de iOS "escribir"** (igual que los de objetivos) y una acción de la hoja de compartir del iPhone que mande texto a `/otros`. | Inbox con estados, recordatorios en los escritos, captura por voz con IA. |
| Organizar | Obsidian, Bear, Notion | Lo que hay alcanza (carpetas y un nivel de subcarpetas). Faltan cosas básicas que hoy no tienen UI: **renombrar una carpeta, marcarla como privada, reordenarlas y elegir el orden de los escritos** (el criterio existe en la base). Con rutas: "renombrar /diario". | Tags, backlinks, grafo, bases de datos, bloques. |
| Buscar | Bear, Apple Notes | Ya es local, sin acentos ni mayúsculas, con prioridad al título. Mejoraría **resaltar el término y mostrar el fragmento** donde aparece, y **buscar también en lo privado cuando la sesión está abierta**. | Búsqueda semántica o filtros complejos. |
| Diario | Day One | El TODO pide "diario por mes". Algo muy Noctiluca: `/diario` agrupado por mes ("2026-11") en vez de una carpeta por mes, y **"hace un año escribiste…"** en el inicio, en una línea. | Mapas, clima, fotos, rachas de escritura. |
| Privacidad | Day One, Bear, Apple Notes (notas bloqueadas) | El modelo de sesión de 5 minutos está bien pensado. Faltan: **Face ID con el llavero de verdad** (ver Seguridad) y **cerrar la sesión privada al mandar la app a segundo plano** en el iPhone. | Cifrado de extremo a extremo con frase de recuperación (mucha complejidad para un solo usuario). |
| Hábitos | Streaks, Loop Habit Tracker | El tope de 5 y el tracker semanal son el estilo de Streaks, y está bien. Loop aporta la **fuerza del hábito** (un puntaje que perdona un día suelto) en vez de rachas que se rompen: sería un dato de texto en el resumen ("meditar · 82%"). | Gamificación, insignias, rachas con fuego, estadísticas a pantalla completa. |
| Objetivos | Things (Hoy / Próximo / Algún día), Notion | Los horizontes día → lustro son lo más original de la app. Falta el gesto natural de **pasar lo no hecho**: "pasar a mañana" o "pasar a la semana que viene" en un objetivo sin completar (Things lo resuelve con fechas). También **arrastrar para reordenar** en la web en vez de ↑/↓. | Proyectos, áreas, subtareas, fechas límite, prioridades. |
| Sync | Bear (CloudKit), Obsidian Sync, Day One | El modelo outbox con last-write-wins está bien para una persona. Le faltaba no perder texto en las carreras (arreglado) y mostrar lo que no subió (arreglado). Falta un **historial de versiones** por escrito (aunque sean las últimas 10), que es la red de seguridad de Bear y Obsidian. | Edición colaborativa en tiempo real, CRDTs. |
| Escritorio y celular | Bear, Things, Obsidian | En escritorio, la app todavía se siente como un celular estirado: barra de pestañas abajo, scroll interno, sin atajos. Lo que propone `PLAN_WEB.md` (puntos 4 y 5) va bien: **pestañas como rutas arriba** (`/  objetivos`) en pantallas anchas, scroll de página y **breadcrumb `/diario/título`** en el escrito. | Panel de tres columnas al estilo de Mail, que rompe el "una cosa por pantalla". |

## 3. Cómo verifiqué

- **Web:** export de producción (`expo export --platform web --clear`) con `EXPO_PUBLIC_API_URL=http://localhost:5074` (comprobado en el bundle: `new Client("http://localhost:5074")`; la URL de Plesk aparece solo dentro del `app.json` embebido, que no se usa cuando está la variable), una copia del backend falso en el 5074 y el servidor estático en el 8084. Recorrí a 1440px y a 390px: login, inicio, carpetas, subcarpetas, escritos, tacho, búsqueda, carpeta privada, objetivos (hoy, planificar), administrar hábitos y la reconexión con el backend caído.
- **iPhone:** simulador aparte ("iPhone 16 Pro", iOS 18.3) con la misma build de desarrollo, cargando el JS de esta rama desde un Metro propio en el 8085 contra un backend falso **con estado** (`.maestro/backend-falso.mjs`, 5074). 9 flujos de Maestro en `.maestro/flujos/`, todos en verde: login con Enter (los datos aparecen sin recargar), login con el servidor caído, escrito → tacho → restaurar → eliminar para siempre, crear carpeta y subcarpeta con Enter, carpeta "vacía" con escritos en el tacho, desbloquear privada con Enter (contraseña mala y buena), backend caído → "Error al sincronizar" → reintento solo y subida, objetivos con Enter, y el tracker del inicio que se desplaza con las carpetas. Cómo correrlos: `.maestro/README.md`.
- **Automático:** `chequear-textos.mjs` (28 pantallas a 390px) y `e2e-pestanas.mjs` (recargas, dos y tres pestañas, "Usar acá"): todo OK salvo lo que se cuenta en 5.10.
- **Tests:** de 208 a 231 tests; el motor de sync tenía cero. Los tests nuevos de los bugs de sync **fallan con el código anterior** (lo comprobé reemplazando `sync-engine.ts` por el de `b7bfa92`).
- `npx tsc --noEmit`, `npm run lint` (sin errores; quedan los 2 warnings que ya estaban) y `npx jest` antes de cada commit.

## 4. Diagnóstico priorizado

Ordenado por impacto para el dueño. ✅ = arreglado en esta rama (ver sección 5). 💡 = propuesta (sección 6).

### Alto: se puede perder lo escrito o quedar desincronizado sin saberlo

1. ✅ **Texto que se sigue escribiendo durante un envío.** Pasos: escribir en un escrito, y mientras el autoguardado sube el cambio, seguir escribiendo. Al confirmarse el primer envío el escrito quedaba "no pendiente" y el pull lo pisaba con la versión del servidor (más vieja). Además, el segundo envío salía con la `baseVersion` vieja, el servidor lo veía como cambio concurrente y decidía por timestamp: **si el reloj del teléfono atrasa unos segundos respecto al del servidor, ese texto se rechazaba y se perdía.**
2. ✅ **Cambios rechazados descartados en silencio.** Pasos: editar un escrito offline en el iPhone, editarlo después en la web, reconectar el iPhone. El servidor rechaza lo del iPhone (es más viejo): el iPhone lo marcaba como subido, seguía mostrando su versión para siempre (la ganadora tiene una versión anterior al cursor y no vuelve a bajar) y decía "Sincronizado ✓".
3. ✅ **Operaciones "muertas" invisibles.** Una operación que fallaba 5 veces dejaba de contarse y el indicador decía "Sincronizado ✓" con cambios sin subir.
4. ✅ **Borrar una carpeta "vacía" con escritos en el tacho los borraba para siempre.** Pasos: tirar al tacho el único escrito de una carpeta, entrar a la carpeta ("No hay escritos") y tocar "¿Eliminar carpeta?". En el servidor, borrar la carpeta borra en cascada sus escritos sin tombstone, y en local se borraban sin encolar nada.
5. ✅ **Después del login la app quedaba vacía.** Pasos: entrar con contraseña en una instalación nueva (o después de cerrar sesión). No se sincronizaba hasta recargar o volver a la app, porque `iniciarSync()` ya había corrido sin sesión al arrancar.
6. ✅ **Con el backend caído y la red "conectada" no se reintentaba.** Lo pendiente esperaba a otra edición, a volver a la app o a tocar el indicador.

### Medio: funciones rotas o incompletas

7. ✅ **Tacho**: no se podía restaurar; leía de la API (no andaba offline, lo recién tirado no aparecía por la caché, un escrito sin subir no se podía abrir); borraba para siempre con un toque.
8. ✅ **Crear subcarpeta** no tenía botón. Además, una subcarpeta de una carpeta todavía sin subir aparecía en la raíz.
9. ✅ **Enter no enviaba** en el login, el desbloqueo de privadas, crear carpeta ni "Agregar objetivo". La búsqueda no tomaba foco.
10. ✅ **Administrar hábitos** guarda por REST y el tracker lee SQLite: un hábito nuevo o desactivado no se veía en el inicio hasta el próximo sync.
11. 💡 **Pantallas que siguen contra la API** (no andan offline): administrar hábitos (offline la lista sale vacía: "0/5 hábitos activos" mientras el inicio muestra 5), modo lectura y carpetas privadas.
12. 💡 **Pantallas sin ningún link**: `/modo-lectura` (está en el TODO como función deseada) y `/carpetas-privadas`.
13. 💡 **Sin UI para**: renombrar carpetas, marcarlas como privadas, reordenarlas, elegir el criterio de orden de los escritos.
14. ✅ **Desbloquear privadas con el backend caído** daba error aunque hubiera verificador offline.

### UX y lenguaje

15. ✅ En el iPhone el tracker ocupaba media pantalla fija y las carpetas quedaban en un scroll interno de 3 o 4 filas.
16. ✅ Con un nombre de carpeta largo el encabezado se salía de la pantalla.
17. ✅ Antes del primer sync el indicador decía "Pendiente de subir" sin nada pendiente.
18. 💡 Mezcla de nombres: "Tacho" en el menú, "Papelera" en el pedido de contraseña, `/tacho` en el encabezado. "Resumen Semanal" con mayúscula en el menú contra "objetivos" en minúscula. Los botones grandes con borde del menú `/` rompen la estética de rutas.
19. 💡 "Crear carpeta" se confirma tocando el botón de volver (`< Crear carpeta`). Es coherente con "salir guarda" del escrito, pero no se entiende a la primera: con Enter funcionando ahora, conviene que el botón diga `< /` y que la acción sea Enter o un "crear" a la derecha.
20. 💡 La etiqueta del año en objetivos ("2026") se calcula al cargar el módulo: si la app queda abierta en el cambio de año, muestra el anterior.
21. 💡 En escritorio: barra de pestañas de celular, scroll interno, sin atajos de teclado (`PLAN_WEB.md`, puntos 4 y 5).

### Deuda técnica

22. ✅ El motor de sync no tenía tests. Ahora tiene una base en memoria (`src/sync/__mocks__/db.ts`) y tests de las carreras.
23. ✅ El pull de registros de hábitos era O(n²): leía la tabla entera por cada registro.
24. ✅ El contador de solicitudes activas se descontaba dos veces en un 401/403.
25. 💡 El editor de un escrito no se actualiza si llega una versión más nueva mientras está abierto; al seguir escribiendo la pisa (ahora, si pierde, queda como "(conflicto)", pero lo ideal es avisar en el momento).
26. 💡 `useLiveQuery` relee tablas enteras en cada cambio local (cada lectura hace `SELECT *`). Con miles de escritos o registros va a pesar; conviene consultas por carpeta o fecha.
27. 💡 Código muerto en el backend: `ObjetivoController` y sus servicios no tienen consumidores (ya anotado en `PLAN_OBJETIVOS.md`).
28. 💡 Accesibilidad: casi ningún `Pressable` tiene `accessibilityRole`/`accessibilityLabel`; los íconos solos (lupa, tacho, flechas ↑/↓) no se anuncian bien en VoiceOver.

### Seguridad y privacidad

29. 💡 **Face ID guarda la contraseña en SecureStore con `requireAuthentication: false`**: el pedido de Face ID es solo de interfaz y la contraseña se puede leer del llavero sin biometría mientras el teléfono está desbloqueado. Lo correcto es `requireAuthentication: true` (control de acceso del llavero). Requiere migrar la credencial guardada y probarlo en un iPhone real.
30. 💡 **Cerrar sesión en la web no borra la base local (OPFS)**: todos los escritos, también los privados, quedan en el navegador. Borrarla al cerrar sesión perdería lo que no subió, así que la propuesta es: si el outbox está vacío, borrar; si no, avisar.
31. 💡 El login tiene el usuario fijo ("mana"). Para una app de un solo usuario es aceptable, pero conviene leerlo de la configuración.
32. 💡 **Backend:** el delete de hábito por sync no respeta la regla "no borrar si tiene registros" que sí aplica el ABM REST; y el delete de carpeta borra en cascada sus escritos sin tombstones.

## 5. Qué arreglé

Commits chicos sobre `b7bfa92`, cada uno con `tsc`, `lint` y `jest` en verde:

| Commit | Qué |
|---|---|
| `c11b9be` | **sync:** no perder lo escrito durante un envío (entidad sigue pendiente y la operación siguiente parte de la versión confirmada); ante un rechazo, pull completo y copia "(conflicto)" si el texto difería; sincronizar tras el login; pull de registros O(n). Tests nuevos que fallan con el código anterior. |
| `57a78ee` | **indicador:** "N cambios sin subir · reintentar" en rojo (toca → reencola y sincroniza); "Conectando…" antes del primer sync. |
| `aa5db13` | **tacho:** lee de SQLite; restaurar; eliminar para siempre con segunda confirmación y offline; muestra de qué carpeta salió cada escrito. |
| `2ec6f6e` | **Enter envía** en login, nueva carpeta/subcarpeta y objetivos (el foco queda para cargar varios). Test de pantalla. |
| `fdfeb8d` | **carpetas:** botón "+ subcarpeta" (un nivel); no borrar una carpeta con escritos en el tacho; subcarpetas creadas offline van adentro de su padre. |
| `ba4eb24` | **privadas:** Enter desbloquea; si el backend no responde, valida offline. |
| `f1df42a` | **http:** el contador de solicitudes se descuenta una sola vez. |
| `8994f0a` | **inicio:** el tracker scrollea junto con las carpetas. |
| `30e5006` | **encabezado:** nombres de carpeta largos se cortan con "…". |
| `46ee1f6` | **sync:** reintento solo a los 15 s, 30 s, 1 min… hasta 5 min. |
| `a07b720` | **buscar:** foco al abrir. |
| `80f745f` | **hábitos:** al guardar en administrar, se pide un sync para que el inicio lo muestre. |
| `1712e6f` | `CLAUDE.md` de la app al día. |
| (siguiente) | **login:** con el servidor caído o un 5xx decía "Usuario o contraseña incorrectos"; ahora "No se pudo conectar con el servidor". Solo 400/401/403 cuentan como contraseña incorrecta. Encontrado al probar en el iPhone. |
| (siguiente) | **accesibilidad:** `Boton` acepta `accessibilityLabel` y tiene rol de botón; etiquetas en menú, buscar, volver, al tacho y eliminar para siempre. |
| (siguiente) | **e2e iPhone:** 9 flujos de Maestro, backend falso con estado y `correr.sh` en `.maestro/`. |

Verificado en la web: login nuevo con Enter (los datos aparecen sin recargar), tacho → restaurar, "+ subcarpeta" con Enter, dos objetivos seguidos con Enter, inicio a 390px, nombre largo, edición con el backend caído y subida automática al volver, crear un hábito dispara el sync.

## 6. Qué propongo y no hice

Lo dejo afuera porque es grande, discutible o toca la identidad de la app. **El detalle para implementar cada una (archivos, diseño, tests, criterios de "hecho") está en `docs/PROPUESTAS.md`**, pensado para que lo tome una sesión nueva.

1. **Pasar administrar hábitos, modo lectura y carpetas privadas a SQLite.** Para hábitos hace falta decidir qué pasa con "no borrar si tiene registros" offline (hoy solo lo valida el REST): propongo que el borrado siga siendo online y crear, editar y desactivar vayan por el outbox.
2. **Decidir qué hacer con `/modo-lectura` y `/carpetas-privadas`:** linkearlas desde el menú `/` (modo lectura está en el TODO) o borrarlas.
3. **Gestión de carpetas con rutas:** renombrar, marcar como privada, reordenar y elegir el orden de los escritos, desde un "…" en el encabezado de la carpeta. El backend ya lo soporta por sync.
4. **Face ID con el llavero** (`requireAuthentication: true`) y cerrar la sesión privada al ir a segundo plano. Hay que probarlo en un iPhone real.
5. **Cerrar sesión en la web:** borrar OPFS si no hay nada pendiente; si hay, avisar.
6. **Escritorio (`PLAN_WEB.md` 4 y 5):** pestañas como rutas arriba en pantallas anchas, scroll de página, breadcrumb `/carpeta/título` en el escrito y atajos de teclado (`n` nuevo, `/` buscar, `Esc` volver).
7. **Objetivos:** "pasar a mañana / a la semana que viene" para lo no hecho, y arrastrar para reordenar en la web.
8. **Historial de versiones por escrito** (las últimas N en SQLite y, si se quiere, en el backend). Es la mejor red de seguridad para una app de escribir.
9. **Unificar el lenguaje:** "tacho" en todos lados, minúsculas en el menú y el menú `/` como lista de rutas (`/tacho`, `/hábitos`, `/resumen`) en vez de botones con borde.
10. **Backend:** que el delete de carpeta por sync no borre escritos en cascada sin tombstones (o que lo rechace), que el delete de hábito por sync respete la regla de registros, y sacar `ObjetivoController`, que no tiene uso.
11. **Accesibilidad:** roles y etiquetas en los botones de solo ícono.

## 7. Qué no pude verificar

- **iPhone real.** Todo lo del iPhone fue en el simulador (ver sección 3). No probé en un dispositivo, ni el scroll del inicio con el teclado abierto en los campos de minutos.
- **Face ID, widgets y notificaciones:** no los toqué ni los probé.
- **El backend real:** todo fue contra backends falsos. El de la web (`scripts/capturas-web/backend-falso.mjs`) siempre responde "aplicado" con `serverId` 5000+i; el de Maestro guarda estado e imita ids, versiones y `carpetaPadreId`, pero tampoco rechaza nada. Los rechazos se probaron con tests, no contra el backend.
- `chequear-textos.mjs` sigue marcando la pantalla de nombre largo, porque el texto cortado con "…" se cuenta como "desborda su caja". Es intencional: ya no hay página más ancha que la pantalla.
