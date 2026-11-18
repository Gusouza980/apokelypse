# Plano: Pathing dos selvagens (sem amontoar)

- Data: 2026-10-25
- Pedido original: melhorar o movimento dos Pokémon selvagens; hoje eles se juntam, curandeiros/tanques ficam imortais e o jogador consegue circular o “montinho” até o tope de spawn.
- Resultado visível ao jogador: a horda vem para cima, mas espalhada — cada um chega por um lado, não vira uma bola única no jogador.
- Fora de escopo: nerf numérico de cura/escudo (`healAround` 7 %), mudar `BASE_CAP` / densidade de spawn, novo pathfinding (BFS), alterar chefes/lendários/Sentença, PvP, gacha/loja, `index.html`, deploy/Discord.

```mermaid
flowchart LR
  chase[dir_ate_o_jogador]
  path[G.Path.dirFor_obstaculos]
  slot[angulo_unico_por_id]
  sep[EnemyMgr.separate]
  chase --> path --> slot --> sep
```

## 1. Contexto atual (como está hoje)

- Movimento: [`js/entities/enemy.js`](js/entities/enemy.js) `Enemy.update`. Quase todos fazem `G.U.norm(pl.x - this.x, pl.y - this.y)` — a mesma reta até o jogador.
- Obstáculos: [`js/systems/pathing.js`](js/systems/pathing.js) `G.Path.dirFor`. Com linha de visão limpa devolve `null` e **todo mundo** volta à reta.
- Afastamento: `EnemyMgr.separate`. Só empurrava sobreposição de corpo `(r1+r2)*0.82`, força `42 * dt`, no máximo 6 vizinhos. Grid `CELL = 52`. Roda só no host / solo.
- Personalidades: `keepsDistance()` = `ranged|fan|beamer|zoner|healer|summoner`. `shielder` e `tank` NÃO mantêm distância.
- Cura: `healAround` raio 150, 7 % HP. Escudo: `castShields` raio 160, até 6 aliados.

## 2. Objetivo da mudança

Três camadas, todas no host, sem opcode novo:

1. **Espaço pessoal** em `separate`: descanso `(r1+r2) * 1.55`, força `88 * dt`, teto de vizinhos **10**. Continua respeitando `G.World.collide` nos que não voam.
2. **Ângulo único** em `Enemy.update`, depois de `Path.dirFor` e `sideT`, antes de calcular `vx/vy`. `slotA = (this.id * 2.399963229728653) % (Math.PI * 2)`. Ponto desejado = jogador + `(cos(slotA), sin(slotA)) * ring`. Misturar com a direção de perseguição: `w = clamp((220 - dist) / 140, 0, 0.65)`.
3. **Anel por papel** (`ring`): melee 40; `shielder` 95; quem já usa `keepsDistance()` usa `(def.range || 200) * 0.82`.
4. **Descolar bolo**: se `queryCircle` raio 52 tiver ≥ 4 vivos além de si, empurrão 0,40 para longe do centróide. Não aplicar em dash/aim de charger, nem em jump, fuse, thief, boss, legend, judge.

## 3. O que não se deve fazer

- Não editar `index.html` à mão.
- Não PT-BR como string-fonte no JS.
- Não enviar Discord.
- Não mexer em `healAround`, `castShields`, `BASE_CAP`, `DENSITY`, `supportMul`, `HEAL_FROM`.
- Não reescrever `pathing.js`.
- Não adicionar campo extra no pacote coop.

## 4. Arquivos

- `js/entities/enemy.js` — `separate` + `steerCrowd`.
- `js/data/changelog.js` + `js/data/lang-pt.js` + `js/data/wiki.js`.
