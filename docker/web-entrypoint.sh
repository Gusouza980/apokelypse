#!/bin/sh
# Arranque del nginx: elige el modo (cloud / emu / local) y, si hay variables
# de entorno, escribe en offline.js la config de Firebase, hosts extra y
# mantenimiento. EasyPanel / .env inyectan esas variables en runtime.
set -e
MODE="${PS_MODE:-cloud}"
DEST=/usr/share/nginx/html/offline.js

if [ "$MODE" = "local" ]; then
  cp /opt/offline/offline.local.js "$DEST"
elif [ "$MODE" = "emu" ]; then
  cp /opt/offline/offline.emu.js "$DEST"
else
  cp /opt/offline/offline.cloud.js "$DEST"
fi

js_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

{
  echo ""
  echo "/* runtime env (web-entrypoint.sh) */"
  maint=$(printf '%s' "${PS_MAINTENANCE:-}" | tr 'A-Z' 'a-z')
  case "$maint" in
    1|true|yes|on) echo "window.PS_MAINTENANCE = true;" ;;
  esac

  if [ -n "${PS_ALLOWED_HOSTS:-}" ]; then
    printf 'window.PS_ALLOWED_HOSTS = ['
    first=1
    oldifs=$IFS
    IFS=,
    for h in $PS_ALLOWED_HOSTS; do
      h=$(printf '%s' "$h" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
      [ -z "$h" ] && continue
      if [ "$first" = 1 ]; then first=0; else printf ', '; fi
      printf '"%s"' "$(js_escape "$h")"
    done
    IFS=$oldifs
    echo '];'
  fi

  if [ -n "${FIREBASE_API_KEY:-}" ]; then
    echo "window.PS_FIREBASE_OVERRIDE = {"
    printf '  apiKey: "%s"' "$(js_escape "$FIREBASE_API_KEY")"
    [ -n "${FIREBASE_AUTH_DOMAIN:-}" ] && printf ',\n  authDomain: "%s"' "$(js_escape "$FIREBASE_AUTH_DOMAIN")"
    [ -n "${FIREBASE_PROJECT_ID:-}" ] && printf ',\n  projectId: "%s"' "$(js_escape "$FIREBASE_PROJECT_ID")"
    [ -n "${FIREBASE_STORAGE_BUCKET:-}" ] && printf ',\n  storageBucket: "%s"' "$(js_escape "$FIREBASE_STORAGE_BUCKET")"
    [ -n "${FIREBASE_MESSAGING_SENDER_ID:-}" ] && printf ',\n  messagingSenderId: "%s"' "$(js_escape "$FIREBASE_MESSAGING_SENDER_ID")"
    [ -n "${FIREBASE_APP_ID:-}" ] && printf ',\n  appId: "%s"' "$(js_escape "$FIREBASE_APP_ID")"
    [ -n "${FIREBASE_DATABASE_URL:-}" ] && printf ',\n  databaseURL: "%s"' "$(js_escape "$FIREBASE_DATABASE_URL")"
    echo ""
    echo "};"
  fi
} >> "$DEST"

exec /docker-entrypoint.sh nginx -g 'daemon off;'
