# CLAUDE.md — noctiluca-app

App Expo (React Native) para escribir y pensar: carpetas y escritos, carpetas privadas, hábitos y objetivos (día, semana, mes, año, lustro). Compila para **iPhone** (distribución interna vía EAS) y **web** (export estático en EAS Hosting). Reemplazó a `noctiluca-fe`, que queda solo como referencia.

Qué es la app, qué la hace distinta y qué hay que cuidar: `docs/REVISION-INTEGRAL.md`. Trabajo pendiente, listo para retomar: `docs/PROPUESTAS.md`.

## Comandos

```bash
npm start              # Dev server (dev build)
npm run ios            # Simulador iOS
npm run web            # Web en navegador (en dev muestra un overlay de NativeWind: usar el export)
npm run lint           # ESLint
npx tsc --noEmit       # Tipos
npx jest               # Tests (correr los tres antes de cada commit; CI hace lo mismo)
npm run desplegar:web  # Export web (--clear) + EAS Hosting
eas build --platform ios --profile internal   # Build para iPhone
```

## Estructura

```
src/
  app/          # Expo Router — pantallas (archivo = ruta). (app)/(tabs) = "/" y "objetivos"
  api/          # Cliente generado (clients.ts, NO editar a mano) + wrapper HTTP
  components/   # Componentes reutilizables (ui/) y guards (base local, sesión privada)
  pantallas/    # Piezas grandes de pantalla (escritos, hábitos, objetivos)
  hooks/        # Auth, biometría, sesión privada, autoguardado
  sync/         # Offline-first: SQLite, outbox, motor de sync, lecturas
  privacidad/   # Reglas puras de carpetas privadas
  notificaciones/ # Recordatorios locales de hábitos (solo iPhone)
  utils/        # Utilidades puras
targets/widget/ # Widgets de iOS (objetivos), con @bacons/apple-targets
```

## Cómo fluyen los datos (offline-first)

- **La UI lee de SQLite, nunca de la API**: `src/sync/lecturas.ts` (hooks con `useLiveQuery`) arma los DTOs con la lógica pura de `lecturas-core.ts`.
- **Las escrituras van a `src/sync/repositorio-*.ts`**: guardan en SQLite, encolan una operación en el outbox (`encolarOperacion` + `compactar`) y llaman a `sincronizarPronto()`.
- **`sync-engine.ts`** hace push del outbox y pull desde un cursor contra el `SyncController` del backend (last-write-wins por versión y timestamp). Un rechazo dispara un pull completo y, si era un escrito, guarda lo local como "(conflicto)".
- En web la base es OPFS y solo una pestaña puede abrirla (`candado-base-core.ts`).
- Todavía usan la API directo (React Query) y no andan offline: administrar hábitos, modo lectura y carpetas privadas. No sumar pantallas así.

## Convenciones

- Todo en **español** (código, nombres, UI, comentarios)
- Tabs (4 espacios), comillas dobles, punto y coma
- Componentes: PascalCase; hooks: `usar-` o `use-` kebab-case; utils: kebab-case
- `@/` es alias a `src/`
- **Textos**: importar `Text` y `TextInput` de `@/components/ui/texto`, nunca de `react-native`. Así se aplica la tipografía (Instrument Sans en toda la app, también en los escritos) con el peso de la clase `font-*` (ver el comentario en ese archivo).
- **Estética**: minimalista y de texto. Botones como rutas (`/`, `< /carpeta`, `/tacho`), acciones en minúscula ("guardar", "restaurar", "+ subcarpeta"), nada de íconos de colores ni tarjetas. Si se puede decir con una palabra, no va un ícono.
- **Campos**: `Input` de `@/components/ui/input-ui` con `onSubmit` para que Enter envíe.
- Cambios solo de web: variantes `web:` / `md:` de NativeWind, sin afectar al iPhone.

## Tests

- Jest + Testing Library (`jest-expo`). La lógica pura va en `*-core.ts` / `utils/` y se testea directo.
- Para el motor de sync y los repositorios: `jest.mock("../db")` usa la base en memoria de `src/sync/__mocks__/db.ts` (ver `sync-engine.test.ts`).
- **iPhone (e2e)**: flujos de Maestro en `.maestro/flujos/` contra un backend falso con estado (`.maestro/backend-falso.mjs`). Cómo correrlos y trucos para escribirlos: `.maestro/README.md`. Sumar un flujo por cada cosa visible nueva.
- Verificación visual en web: `../scripts/capturas-web/` (repo paraguas). Exportar **siempre con `--clear`** y con `EXPO_PUBLIC_API_URL` apuntando al backend falso, y revisar en el bundle que no apunte a producción.

## Backend

- API: variable de entorno `EXPO_PUBLIC_API_URL` → `.env.local` (si no, `extra.apiUrl` de `app.json`, que es producción).
- El backend (`noctiluca-be`) no se toca desde acá: si algo necesita cambios ahí, se propone.
- Documentación OpenAPI en `/swagger` del backend. Regenerar `src/api/clients.ts` con `../scripts/generar-contrato-be-en-app.sh`.

## Tech stack

- Expo SDK 57, React Native 0.86, React 19 (React Compiler activado)
- Expo Router (file-based routing, Stack nativo con gesto de volver en iOS)
- NativeWind v4 (Tailwind en RN)
- Zustand (estado global)
- TanStack React Query v5 (solo las pantallas que aún usan la API)
- expo-sqlite (base local; en web sobre OPFS con COOP/COEP)
- expo-secure-store (JWT en iOS), localStorage (JWT en web)
- expo-local-authentication (Face ID), expo-crypto (verificador offline de la contraseña)
- expo-notifications (recordatorios locales de hábitos, solo iPhone: `src/notificaciones/`)
- @bacons/apple-targets (widgets de objetivos)
- @expo/vector-icons (Ionicons)
