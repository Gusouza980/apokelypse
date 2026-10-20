#!/usr/bin/env bash
# Servidor estático local para probar dev.html. Puerto fijo: 5599.
# Si ya hay algo escuchando en 5599, no levanta otra instancia.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT=5599
HOST=127.0.0.1
URL="http://${HOST}:${PORT}/dev.html?dev"

listening() {
  if command -v ss >/dev/null 2>&1; then
    ss -ltn 2>/dev/null | grep -q ":${PORT} "
    return
  fi
  if command -v lsof >/dev/null 2>&1; then
    lsof -iTCP:"${PORT}" -sTCP:LISTEN -t >/dev/null 2>&1
    return
  fi
  return 1
}

if listening; then
  echo "Servidor local já ativo em ${URL} (porta ${PORT}). Não inicia outra instância."
  exit 0
fi

cd "$ROOT"
echo "Iniciando servidor em ${URL}"
exec python3 -m http.server "$PORT" --bind "$HOST"
