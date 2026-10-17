# syntax=docker/dockerfile:1
# PokéSurvivor
#   web         nginx + juego (docker compose local; target: web)
#   firebase    emuladores Auth / Firestore / Realtime Database (target: firebase)
#   production  nginx + Firebase en la nube — último estadio, el que construye
#               EasyPanel / `docker build` sin --target. Puerto 80. Config en .env.
#
# Local: docker compose up web --build --no-deps -d
# Producción (EasyPanel): Dockerfile en la raíz, puerto 80, sin build target.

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
COPY docker/offline.emu.js docker/offline.local.js docker/offline.cloud.js /opt/offline/
COPY --from=firebase-sdk /sdk /usr/share/nginx/html/vendor/firebase
COPY . /usr/share/nginx/html
COPY index.html version.json /usr/share/nginx/html/
COPY js /usr/share/nginx/html/js
RUN chmod +x /web-entrypoint.sh \
 && rm -rf /usr/share/nginx/html/docker /usr/share/nginx/html/Dockerfile \
           /usr/share/nginx/html/docker-compose.yml /usr/share/nginx/html/.git \
           /usr/share/nginx/html/.env /usr/share/nginx/html/.env.example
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

# ---------------------------------------------------------------------------
# Producción (EasyPanel / Digital Ocean): último estadio = imagen por defecto.
FROM web AS production
ENV PS_MODE=cloud
EXPOSE 80
