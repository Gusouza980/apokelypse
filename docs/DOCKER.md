# Jugar con Docker (sin internet)

Sirve el juego en tu ordenador y, si quieres, las cuentas, el ranking y el
cooperativo, **sin conectar con Firebase ni con ningún CDN**. La primera
construcción de las imágenes sí necesita red (baja nginx, Node, Java y los
emuladores). A partir de ahí, `docker compose up` funciona sin conexión.

Hace falta [Docker](https://docs.docker.com/get-docker/) con Compose v2.
Cuenta con **~2 GB de RAM** para el modo completo (el emulador de Firebase
lleva Java).

## Arranque

Desde la carpeta del proyecto:

```
docker compose up --build
```

Cuando acabe de levantar, abre **http://localhost:8000**.

- Crea una cuenta con nombre y contraseña (o entra con el Google *falso* del
  emulador: no usa tu Gmail de verdad).
- La partida, los amigos y el ranking se quedan en un volumen de Docker
  (`firebase_data`): sobreviven a `docker compose stop`.
- El cooperativo entre pestañas o PCs de la misma red va por WebRTC directo,
  sin STUN de Google.

Para parar: `Ctrl+C` y, si quieres apagar del todo, `docker compose down`.
El volumen no se borra. Para empezar de cero: `docker compose down -v`.

### Solo el juego (menos RAM)

Sin cuentas en la nube ni ranking. El guardado es el `localStorage` del
navegador, igual que al abrir `index.html` de un doble clic:

```
PS_MODE=local docker compose up web --build
```

## En el móvil u otro PC de la red

Sustituye `localhost` por la IP de la máquina que corre Docker
(p. ej. `http://192.168.1.20:8000`). Hay que tener abiertos en el cortafuegos
los puertos **8000, 8080, 9000 y 9099**.

## Puertos

| Puerto | Qué es |
|---|---|
| 8000 | El juego |
| 9099 | Emulador de cuentas (Auth) |
| 8080 | Emulador de Firestore |
| 9000 | Emulador de Realtime Database (salas) |
| 4000 | Interfaz de los emuladores (opcional, http://localhost:4000) |

Si 8000 u 8080 ya están ocupados, cámbialos en `docker-compose.yml`
(`"TU_PUERTO:80"` para el juego; si cambias 8080/9000/9099, cámbialos en los
cuatro sitios: compose, `docker/firebase.json` y `docker/offline.emu.js`).

## Qué no va igual que en pokesurvivor.com

- **Entrar con Google** abre el selector *falso* del emulador, no Google de
  verdad (no hay internet).
- El cooperativo sólo funciona en la misma red local (sin STUN/TURN).
- `version.json` es el de esta copia: el actualizador no habla con la web
  oficial.

La web publicada no cambia: `js/core/firebase-config.js` sigue apuntando al
proyecto real. Docker inyecta `/offline.js` sólo dentro del contenedor.
