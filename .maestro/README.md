# Tests e2e del iPhone (Maestro)

Flujos de [Maestro](https://maestro.dev) que manejan la app de desarrollo en el simulador de iOS contra un backend falso. No tocan producción.

## Qué hay

- `flujos/` — un archivo por flujo (login, escritos y tacho, carpetas, privadas, sync con el backend caído, objetivos, hábitos del inicio).
- `comun/entrar.yaml` — arranca la app de cero (sin base local ni sesión) y entra con Enter.
- `backend-falso.mjs` — imita lo mínimo de la API con datos de ejemplo y **guarda lo que la app sube** (ids y versiones crecientes, pulls desde un cursor). `GET /__control` devuelve su estado; `?caido=1` hace que conteste 503 a todo y `?caido=0` lo levanta.
- `scripts/backend.js` — lo usan los flujos (`runScript`) para caer o levantar el backend y leer su estado.
- `correr.sh` — corre todo.

## Cómo correrlos

1. Un simulador con la app de desarrollo instalada (`npm run ios` una vez). Para no pisar el que usás a diario, se puede crear otro y copiarle la app:
   ```bash
   xcrun simctl create "Noctiluca e2e" "iPhone 16 Pro" com.apple.CoreSimulator.SimRuntime.iOS-18-3
   xcrun simctl boot <UDID>
   xcrun simctl install <UDID> <ruta a Noctiluca.app de la build de desarrollo>
   ```
2. Metro de esta carpeta en el **8085**, apuntando al backend falso:
   ```bash
   EXPO_PUBLIC_API_URL=http://localhost:5074 npx expo start --port 8085
   ```
3. Los tests:
   ```bash
   .maestro/correr.sh <UDID>                                # todos
   .maestro/correr.sh <UDID> .maestro/flujos/02-escrito-y-tacho.yaml   # uno
   ```
   `correr.sh` levanta un backend falso nuevo en el 5074 (así cada corrida parte de los mismos datos) y le dice a la app de ese simulador que cargue el JS del 8085 (`RCT_jsLocation`). Para volver al Metro de siempre: `xcrun simctl spawn <UDID> defaults delete com.mmanna3.noctiluca RCT_jsLocation`.

## Al escribir flujos

- `back` no hace nada en iOS: tocar el botón de volver (los que son solo un ícono tienen `accessibilityLabel="volver"`).
- Las filas de las listas se leen como "título, subtítulo" (ej. `"diario, 4 escritos"`, `"29.11.26, Título, cuerpo"`): usar regex `".*Título.*"`.
- Los botones con ícono más texto empiezan con el glifo del ícono: `".*guardar"`, `".*Tacho"`.
- Lo que está detrás de la barra de pestañas cuenta como "visible": después de `scrollUntilVisible`, un `scroll` más.
- `maestro hierarchy` muestra lo que Maestro ve en la pantalla actual.
- Entrar con la contraseña deja las carpetas privadas abiertas 5 minutos (en memoria): para ver el pedido de contraseña, `stopApp` + `launchApp`.
- Muy de vez en cuando Maestro reporta "App crashed" justo al relanzar con `clearState` sin que haya crash de verdad (no queda reporte en `~/Library/Logs/DiagnosticReports`): volver a correr.
