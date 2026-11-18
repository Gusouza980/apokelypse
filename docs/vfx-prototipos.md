# Novas formas de VFX

Formas geradas em `js/entities/vfx.js` (mesmo sistema das 23 anteriores: pixel art + paleta do tipo).
Preview: [`tools/vfx-preview.html`](../tools/vfx-preview.html)
(`http://127.0.0.1:5599/tools/vfx-preview.html`).

**Todas aprovadas em 2026-10-25** e ligadas em `G.VFX.forMove`. Evoluções usam o mesmo `id` do ataque-base, então herdam a forma.

Status possíveis: `pendente` · `aprovada` · `revisar` · `rejeitada`.

## Lista

| id | Nome | Paleta | Ataques no jogo | Flags | Status | Notas |
|---|---|---|---|---|---|---|
| `comet` | Cometa | dragon | Hiperrayo, Furia Dragón / Cometa Draco, Puño Meteoro | dir, 3 frames | aprovada | |
| `cube` | Cubo | ice | Granizo / Alud, Liofilización | spin, 2 frames | aprovada | |
| `wave` | Onda | water | Hidrobomba | dir, 3 frames | aprovada | Surf continua bolha (mesmo id que Burbuja) |
| `pillar` | Pilar | electric | Onda Trueno | 3 frames | aprovada | Zona de atordoar elétrica |
| `cross` | Cruz | bug | Picadura / Tijera X, Garra Dragón, Tajo Umbrío | 2 frames | aprovada | |
| `eye` | Olho | ghost | Tinieblas / Pesadilla, Pulso Umbrío | 3 frames (pisca) | aprovada | |
| `moon` | Lua | fairy | Luz de Luna | 2 frames | aprovada | |
| `sun` | Sol | fire | Día Soleado, Sol Matinal, Rayo Solar | 3 frames | aprovada | |
| `gem` | Gema | rock | Joya de Luz, Poder Pasado, Foco Resplandor | 2 frames | aprovada | |
| `tornado` | Tornado | flying | Remolino, Torbellino, Bucle Arena | 3 frames | aprovada | |
| `petal` | Pétala | grass | Hoja Afilada / Lluevehojas, Tormenta Floral / Danza Pétalo, Viento Feérico | spin | aprovada | |
| `bone` | Osso | ground | Huesomerang / Ataque Óseo | spin | aprovada | |
| `firearc` | Anel de Fogo | fire | Giro Fuego / Fuego Sagrado | dir, 3 frames | aprovada | |
| `flamejet` | Lança-chamas | fire | Lanzallamas / Sofoco | dir, 3 frames | aprovada | |
| `groundfire` | Chama do Chão | fire | Rueda Fuego / Envite Ígneo | 3 frames | aprovada | |
| `pulse` | Pulso | psychic | Onda Ígnea / Heat Wave | 360°, 3 frames | aprovada | Onda que nasce no centro, abre até um alcance e dá dano em todo o caminho. Preview usa `G.VFX.drawPulse`. |
