#!/bin/sh
set -e
IMPORT=""
if [ -d /data ] && [ "$(ls -A /data 2>/dev/null || true)" ]; then
  IMPORT="--import=/data"
fi
# exec: Docker manda SIGTERM al proceso 1 y --export-on-exit guarda las cuentas.
# shellcheck disable=SC2086
exec firebase emulators:start \
  --project demo-ps \
  --only auth,firestore,database \
  $IMPORT \
  --export-on-exit=/data
