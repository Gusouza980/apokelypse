#!/bin/sh
set -e
MODE="${PS_MODE:-emu}"
if [ "$MODE" = "local" ]; then
  cp /opt/offline/offline.local.js /usr/share/nginx/html/offline.js
else
  cp /opt/offline/offline.emu.js /usr/share/nginx/html/offline.js
fi
exec /docker-entrypoint.sh nginx -g 'daemon off;'
