#!/usr/bin/env bash
# Corre los tests e2e del iPhone: backend falso nuevo (5074), Metro de esta carpeta (8085)
# y los flujos de Maestro en el simulador que se indique (por defecto, el primero encendido).
# Uso: .maestro/correr.sh [UDID] [flujo.yaml ...]
set -euo pipefail
cd "$(dirname "$0")/.."
UDID="${1:-$(xcrun simctl list devices booted | grep -Eo '[0-9A-F-]{36}' | head -1)}"
shift || true
FLUJOS=("$@"); [ ${#FLUJOS[@]} -eq 0 ] && FLUJOS=(.maestro)

# La app de desarrollo carga el JS de este Metro (no del 8081).
xcrun simctl spawn "$UDID" defaults write com.mmanna3.noctiluca RCT_jsLocation "localhost:8085"

lsof -tiTCP:5074 -sTCP:LISTEN | xargs kill 2>/dev/null || true
node .maestro/backend-falso.mjs > /tmp/noctiluca-backend-falso.log 2>&1 &
BACKEND=$!
trap 'kill $BACKEND 2>/dev/null || true' EXIT

if ! curl -s localhost:8085/status | grep -q running; then
	echo "Levantá Metro en otra terminal: EXPO_PUBLIC_API_URL=http://localhost:5074 npx expo start --port 8085"
	exit 1
fi

maestro --device "$UDID" test "${FLUJOS[@]}"
