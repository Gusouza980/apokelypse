#!/bin/sh
# El estado de los emuladores vive en RAM. El volumen /data es el dump
# (cuentas, Firestore, RTDB).
#
# firebase emulators:export NO puede apuntar al mount del volumen: --force
# intenta sustituir el directorio y Docker no deja. Se vuelca a /tmp y se copia.
set -e
mkdir -p /data
chmod 777 /data 2>/dev/null || true

DUMP=/tmp/emu-dump

IMPORT=""
if [ -f /data/firebase-export-metadata.json ]; then
  IMPORT="--import=/data"
  echo "firebase: importando cuentas de /data"
else
  echo "firebase: /data vacío — emuladores empiezan de cero"
fi

# Hijo, no exec: el shell atrapa SIGTERM y vuelca con los emuladores aún vivos.
# shellcheck disable=SC2086
firebase emulators:start \
  --project demo-ps \
  --only auth,firestore,database \
  $IMPORT &
EMU_PID=$!

export_now() {
  rm -rf "$DUMP"
  if firebase emulators:export --project demo-ps --force "$DUMP" >/tmp/emu-export.log 2>&1; then
    rm -rf /data/auth_export /data/firestore_export /data/database_export
    rm -f /data/firebase-export-metadata.json
    cp -a "$DUMP"/. /data/
  else
    echo "firebase: export falló (ver /tmp/emu-export.log)" >&2
  fi
}

# Volcado cada 30 s cuando Firestore ya responde (cubre kill/recreate).
(
  i=0
  while [ "$i" -lt 90 ]; do
    if curl -sf --connect-timeout 1 http://127.0.0.1:8080/ >/dev/null 2>&1; then break; fi
    i=$((i + 1))
    sleep 1
  done
  while kill -0 "$EMU_PID" 2>/dev/null; do
    export_now
    sleep 30
  done
) &

shutdown() {
  echo "firebase: parando — exportando a /data"
  export_now
  kill -TERM "$EMU_PID" 2>/dev/null || true
  wait "$EMU_PID" 2>/dev/null || true
  exit 0
}
trap shutdown TERM INT
wait "$EMU_PID" || true
export_now
