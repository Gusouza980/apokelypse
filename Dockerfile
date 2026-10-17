# syntax=docker/dockerfile:1
# PokéSurvivor — imagen para jugar sin internet.
#   web       nginx + juego + SDK de Firebase local
#   firebase  emuladores Auth / Firestore / Realtime Database
#
# La primera construcción necesita red (baja las bases y los emuladores).
# Después, `docker compose up` funciona sin conexión.

FROM alpine:3.21 AS firebase-sdk
RUN apk add --no-cache curl
WORKDIR /sdk
# Misma versión que carga js/core/db.js desde gstatic en la web publicada.
ARG FIREBASE_JS=13.0.0
RUN curl -fsSL -O "https://www.gstatic.com/firebasejs/${FIREBASE_JS}/firebase-app-compat.js" \
 && curl -fsSL -O "https://www.gstatic.com/firebasejs/${FIREBASE_JS}/firebase-auth-compat.js" \
 && curl -fsSL -O "https://www.gstatic.com/firebasejs/${FIREBASE_JS}/firebase-firestore-compat.js" \
 && curl -fsSL -O "https://www.gstatic.com/firebasejs/${FIREBASE_JS}/firebase-database-compat.js"

# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/web-entrypoint.sh /web-entrypoint.sh
COPY docker/offline.emu.js docker/offline.local.js /opt/offline/
COPY --from=firebase-sdk /sdk /usr/share/nginx/html/vendor/firebase
COPY . /usr/share/nginx/html
RUN chmod +x /web-entrypoint.sh \
 && rm -rf /usr/share/nginx/html/docker /usr/share/nginx/html/Dockerfile \
           /usr/share/nginx/html/docker-compose.yml /usr/share/nginx/html/.git
ENV PS_MODE=emu
EXPOSE 80
ENTRYPOINT ["/web-entrypoint.sh"]

# ---------------------------------------------------------------------------
FROM node:22-bookworm-slim AS firebase
RUN apt-get update \
 && apt-get install -y --no-install-recommends openjdk-17-jre-headless curl \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g firebase-tools@13.35.1
WORKDIR /app
COPY docker/firebase.json docker/firebaserc.json ./
RUN mv firebaserc.json .firebaserc
COPY firestore.rules firestore.indexes.json database.rules.json ./
# Baja los JARs de los emuladores AHORA, para que el arranque ya no necesite red.
RUN firebase setup:emulators:firestore \
 && firebase setup:emulators:database \
 && firebase setup:emulators:ui
COPY docker/firebase-entrypoint.sh /firebase-entrypoint.sh
RUN chmod +x /firebase-entrypoint.sh \
 && mkdir -p /data
ENV JAVA_TOOL_OPTIONS="-Xmx512m"
EXPOSE 4000 8080 9000 9099
VOLUME /data
ENTRYPOINT ["/firebase-entrypoint.sh"]
