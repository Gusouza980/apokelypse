# Ataques — animações, VFX e fluxo para criar um golpe novo

Este documento explica **onde** o jogo desenha e anima os ataques, e **qual ordem de passos** seguir para adicionar um movimento novo ao catálogo.

Relacionado: [`docs/vfx-prototipos.md`](vfx-prototipos.md) (formas pixel novas), previews em `tools/*-ataques-preview.html`.

---

## Visão geral: três camadas

| Camada | Papel | Arquivos principais |
|--------|--------|---------------------|
| **Dados** | Definição do golpe (`id`, `kind`, números, descrição, pool por tipo) | [`js/data/moves/<tipo>.js`](../js/data/moves/) (um por tipo) + motor em [`js/data/moves.js`](../js/data/moves.js) |
| **Gameplay** | Quando dispara, quem atinge, dano, campos persistentes (jet, pulse, patch…) | [`js/systems/combat.js`](../js/systems/combat.js) |
| **Visual** | Sprites pixel do golpe, partículas, raios, cortes | [`js/entities/vfx.js`](../js/entities/vfx.js), [`js/entities/fx.js`](../js/entities/fx.js), [`js/entities/projectile.js`](../js/entities/projectile.js) |

Há ainda uma quarta peça **só do Pokémon**, não do VFX do ataque:

| | |
|--|--|
| Animação do **companion** ao lançar | [`js/entities/player.js`](../js/entities/player.js) → `cast(m)` escolhe `Attack`, `Shoot`, `Charge` ou `Walk` no animator PMD ([`js/core/sprites.js`](../js/core/sprites.js)). |

```mermaid
flowchart LR
  subgraph dados [Dados]
    M[moves.js RAW]
  end
  subgraph loop [Cada frame]
    T[Combat.tick]
    R[Combat.run]
    U[Combat.updateFields]
    D[Draw ground + entidades]
    P[Projectiles.draw]
    A[Combat.drawAirFields]
    F[FX.draw]
  end
  M --> T
  T --> R
  R --> U
  U --> D
  D --> P --> A --> F
```

---

## O que é “animação” neste projeto

Convém separar três coisas que jogadores misturam como “animação de ataque”:

### 1. Sprite do Pokémon (PMD)

- Folhas `Idle`, `Walk`, `Attack`, `Shoot`, `Charge` em `assets/sprites/…`
- `player.cast(m)` mapeia `m.kind` → animação e ajusta velocidade à recarga (`cd`)
- **`jet`** e **`homing`/`bounce`/`charge`/`spin`/`quake`/`vortex`/`shove`/`stun`** caem no fallback `Attack` se não estiverem no mapa — vale acrescentar entrada explícita ao criar um `kind` muito usado
- Som: `G.Audio.sfx('shot', { kind, type })` no mesmo `cast`

### 2. Formas do golpe (`G.VFX`)

- **Sprites procedural pixel art**: chama, gota, `firearc`, `flamejet`, `groundfire`, etc. em `G.VFX.SHAPES`
- Paleta por tipo em `G.VFX.PAL`; desenho com `G.VFX.draw(ctx, shape, pal, x, y, opts)`
- Casos **não-sprite** (desenho procedural maior): `drawPulse`, `drawSignalBeam`, `drawFlameCone` (via `FX.beam`), `drawThunderShock`, `drawHorn`, `drawSting`, `drawGust`…

### 3. Efeitos de combate (`G.FX`)

- Partículas, anéis, listras, **feixes sustained** (`beam` com `flamejet`), cortes (`slash`), números de dano
- Atualização: `G.FX.update(dt)`; desenho: `G.FX.draw(ctx)` — tipicamente **depois** dos projetiles

---

## Como o visual se liga ao movimento: `G.VFX.forMove`

Mapa por `id` em `G.VFX.MOVE` dentro de [`vfx.js`](../js/entities/vfx.js):

| Chave | Uso |
|-------|-----|
| `proj` | Forma em projéteis, novas, orbes, meteoros, torretas |
| `beam` | Forma que viaja pelo raio (`lightning`, `flamejet`, `wave`…) |
| `melee` | Extra no golpe corpo a corpo (`impact`, `vine`, `horn`, `cross`…) |
| `aura` / `buff` | Partícula do buff (`sun`, `arrow`, `bubble`…) |
| `trail` | Partícula da estela (`ember`, `spark`, `dirt`…) |
| `pal` | Paleta se não for a do `type` |
| `pulse: true` | HUD / ícone tratam como pulso 360° (ex.: `heat-wave`) |

Se faltar entrada em `MOVE`, cai no **shape padrão do tipo** (`TYPE_SHAPE`, ex. fogo → `fire`).

Documentação inline no topo de `vfx.js` e comentário **“cómo se ve cada movimiento”** antes de `const MOVE`.

---

## `kind`: comportamento em `combat.js`

O campo **`kind`** no `RAW` de `moves.js` escolhe a função em `Combat.run` (comentário grande no topo de `moves.js` lista todos).

Resumo do que **desenha** em cada família:

| `kind` | Onde aparece o VFX |
|--------|---------------------|
| `projectile`, `homing`, `bounce`, `cone` | `G.Projectiles` usa `vis.proj`; `FX.trail` se houver |
| `beam`, `charge` | `G.FX.beam` + forma em `vis.beam` |
| `jet` | Campo `fields` + `G.FX.beam` sustain + `drawFlameCone` |
| `pulse` | Campo `pulse` + `G.VFX.drawPulse` em `drawAirFields` |
| `orbit` | Orbes em `G.Projectiles.spawnOrb` |
| `melee`, `gust`, `sting` | `G.FX.slash` / `drawGust` / `drawSting` |
| `nova` | Vários projéteis + `FX.ring` |
| `aura` | Aura contínua em `aura()` |
| `buff` | `G.Buffs.cast` + `FX.ring` + `FX.sp(vis.buff)` |
| `trail` | Campos `patch` + `G.VFX.draw(groundfire…)` no chão |
| `mine`, `turret`, `meteor`, `vortex`, `stunzone`, `sweep` | `fields` + trechos em `drawGroundFields` / `drawAirFields` |
| `dash` | `FX.sp` ao longo do traço + `FX.slash` no fim |
| `chain` | `FX.arcBolt` ou lógica específica do id |

Se o comportamento **já existe** num `kind`, um golpe novo em geral **não precisa** de código em `combat.js` — só dados + `MOVE` em `vfx.js`.

---

## Escada e evolução próprias de um golpe (2026-11-18)

- `RAW` aceita `ladder: 'nome'` para usar uma escada de `LADDERS` que não é a do `kind` (ex.: `cutter`, `bouncy`, `shuriken` nos golpes de Água novos).
- A evolução de um golpe específico vai em `EVO_MODS_ID[id]` (manda sobre `EVO_MODS[kind]`). Chaves aditivas novas em `applyMods`: `crit`, `hitsMin`, `hitsMax`.
- Campos de golpe lidos pelo combate: `crit` (soma à chance de crítico), `leech` (cura % do dano), `both` (Hidrocorte corta também para trás), `boomerang` (a shuriken volta ao esgotar alcance ou perfuração).
- Desenhos de água com código próprio: [`js/entities/vfx-water.js`](../js/entities/vfx-water.js) (carregar depois de `vfx.js` e `fx.js`). Registra `G.VFX.BEAM_DRAW.<forma>` (Hidrobomba, Rayo Burbuja), `drawWhirlpool`, `drawRain`, `G.FX.waterBlade`, `G.FX.bubblePop` e `G.FX.rainShower`.
- Na [página de preview de água](../tools/agua-ataques-preview.html), `#debug` na URL congela o loop e expõe `shot(id, tempo, x, y, w, h, zoom)` para ampliar um quadro.

---

## Planta (2026-11-19)

- Desenhos próprios em [`js/entities/vfx-grass.js`](../js/entities/vfx-grass.js) (carregar depois de `vfx-water.js`): formas `leafblade`, `seed`, `bseed`; `G.VFX.PROJ_DRAW[id]` (desenho próprio do projétil, lido em `projectile.js`: `energy-ball`, `leaf-tornado`, `seed-bomb`); `BEAM_DRAW.sunbeam`; `FX.vine/vineArc/leafStorm/pollenBurst/energyBurst/sunCharge/grassBurst/grassTrail/flowerPatch` e `VFX.drawLeafShield`.
- Escadas novas: `vine`, `tornado`, `bullet`, `seedbomb`, `trailblaze`. Campos de golpe lidos pelo combate: `blast` (explosão de pólen), `hop` (quica 1×), `arcVines`, `splash` (+`radius`), `tick` (dano por tick de projétil que atravessa), `unbalance` (cancela golpes preparados, nunca em chefes via `Enemy.cancelAttack` + `Hazards.cancelFrom`), `leafShield` (Abrecaminos: `Player.leafShield/leafShieldT`, −3 de dano por acúmulo).
- Melhoria nova `syn_multi` («Ráfaga extra»): `multiAdd` (base em `Player.multiBase`).
- Rayo Solar: `charge` agora sustenta o raio `dur` s e golpeia a cada 0,12 s (campo `charge` com `firing`).
- Na página de preview, cada cartão guarda a sua lista de FX de Planta (`FX.grassSwap`, `FX.grassKeep`), porque o loop limpa o FX a cada cartão.

---

## Psíquico (2026-11-27)

Fio do tipo «Mente Quebrada» (fichas em [`docs/ataques/psiquico-fichas.md`](ataques/psiquico-fichas.md)): Confusión (`conf`, até 6 acúmulos) → Resonancia (dano ×(1 + 0,04·k·acúmulos), `G.TypeStatus.psychicMul`, aplicada em `dressHit`) → Cosecha (`reap`, gasta acúmulos: +12 % cada) → Desvarío (ao chegar a 6; `G.Combat.desvario`).

- Código: [`js/systems/combat-psychic.js`](../js/systems/combat-psychic.js) (Desvarío, Cosecha, ecos, zonas, `confAdd`/`confDurAdd`, ganchos por `kind`) e [`js/entities/vfx-psychic.js`](../js/entities/vfx-psychic.js) (formas pixel, `FX.harvest/waveHit/psiWave/mistField/eyeMark/teleEcho/trickRoom/orbBurst…`, `PROJ_DRAW` de `confusion`, `mist-ball`, `psychic`, `psycho-cut`, `stored-power`, `BEAM_DRAW.mindray`). O combate chama o visual com guarda `G.FX.x && G.FX.x(...)`.
- Estado: `conf`/`confT`, `desvT`, `_confHold` (Espacio Raro segura o relógio) em `type-status.js`; `seedConf(e, n, ctx, dur)` semeia Confusión com contexto de golpe.
- Campos de golpe (catálogo em `moves/psychic.js`, lista completa no comentário de cabeçalho): `conf`, `reap`, `mindK`, `weave`, `split`, `mist*`, `spiral`, `focus`, `reapBack/backMul`, `equalize/pullBack`, `carry/loop/forceDesv`, `future/predict/fall`, `blink/invuln/echo*`, `mindZone/holdConf/zonePull/beat*`, `storedStacks/storedDmg/orbBurst`, `confAdd`, `mindAdd/confDur`.
- Escadas novas: `wavelet` (Confusión) e `mindnova` (Psíquico). Golpes novos: `psyshock`, `future-sight`, `teleport`, `trick-room`, `stored-power`. Melhoria nova `syn_mind` («Mente abierta», `Player.mindOpen`). A conquista `evoAll` agora conta 64 golpes.
- Cada cartão da página de preview alterna entre variantes (base, evolução, casos especiais).

---

## Ordem de desenho na partida

Em [`js/game.js`](../js/game.js) (`render`):

1. Chão, líquidos, hazards  
2. `Combat.drawGroundFields` (minas, patches, avisos de stun…)  
3. Entidades ordenadas por Y (inimigos, jogador…)  
4. **`Projectiles.draw`** (disparos e orbes)  
5. **`Combat.drawAirFields`** (jet/sweep air, pulse, torretas, meteoros no ar)  
6. **`FX.draw`** (feixes, raios, partículas, slashes)

Projetiles especiais (desenho custom, não só `G.VFX.draw`):

- `thunder-shock` → `drawThunderShock`  
- `electro-ball` → `drawElectroBall`  
- `megahorn` → melee próprio + `drawHorn`

Padrão para novo projétil “diferente”: ramo em `projectile.js` `draw` **ou** forma nova em `vfx.js`.

---

## Checklist: novo ataque com `kind` **existente**

Ordem recomendada (a mais frequente no repo):

### 1. Catálogo — `js/data/moves/<tipo>.js`

> Desde 2026-11-19 o catálogo está dividido: cada tipo tem `raw` (os golpes), `physical`, `evo` e `evoMods` no seu arquivo; `moves.js` ficou só com o motor (escadas `LADDERS`, instância, `EVO_MODS` por `kind`, UI). Escada nova ou `EVO_MODS[kind]` novo ainda vão em `moves.js`. Para conferir que uma refatoração não mudou o catálogo: `node tools/balance/ataques_balance.js --snapshot-check`.

- [ ] Objeto em `RAW`: `id` (slug inglês), `name` e `desc` **em espanhol** (chave i18n), `type`, `kind`, números (`dmg`, `cd`, `radius`, …)
- [ ] Estados: `burn` / `poison` / `infest` / `slow` / `stun` se aplicável (fogo → `burn: 1`)
- [ ] Pool automático: qualquer movimento com `type` entra em `POOL[type]` e aparece nas cartas para Pokémon daquele tipo
- [ ] Se for físico, adicionar `id` em `PHYSICAL` (senão fica especial)
- [ ] Escada de nível: vem de `LADDERS[kind]` — só criar ladder nova se o `kind` for novo
- [ ] Evolução dourada (opcional): entrada em `EVO` + condição; `EVO_MODS[kind]` já cobre o salto de stats

### 2. Aparência — `js/entities/vfx.js`

- [ ] Entrada em `G.VFX.MOVE['seu-id']` apontando para shapes já aprovadas **ou** forma nova (passo 2b)
- [ ] Se o HUD/Área precisar tratar o ícone: `pulse: true`, `melee: 'horn'`, etc., seguindo vizinhos do mesmo `kind`

### 2b. Forma pixel **nova** (só se necessário)

1. Protótipo em `G.VFX.SHAPES` com bloco `proto` (nome, paleta, usos)  
2. Validar em [`tools/vfx-preview.html`](../tools/vfx-preview.html) e registrar em [`docs/vfx-prototipos.md`](vfx-prototipos.md)  
3. Mapear no `MOVE` do golpe

Desenhos grandes (onda 360°, feixe inseto, raio): funções dedicadas em `vfx.js` e chamadas a partir de `combat.js` ou `fx.js`.

### 3. Gameplay — `js/systems/combat.js` e `combat-<tipo>.js`

> **Divisão do combate (2026-11-19, em andamento).** `combat.js` segue sendo o motor (tick, `run` por `kind`, campos, colisão, `hit`). O código que só existe para um tipo vai saindo para `js/systems/combat-<tipo>.js`, que se carrega logo depois de `combat.js` (ver `dev.html`), pega os helpers em `G.Combat.ctx` (`castLook, rad, wid, sz, foes, allFoes, hit, segDist2, payload, shots, fields, pending`; `ghost` lê-se SEMPRE como `C.ghost`, muda em vivo) e se registra com `G.Combat.register({...})`; o motor chama como `X.nome(...)`.
> Já migrado: **Planta** → [`combat-grass.js`](../js/systems/combat-grass.js) (seedBlast, energyImpact, impactEnd, cancelFoe, vineWhip, tickVine, trailblaze) **Veneno** → [`combat-poison.js`](../js/systems/combat-poison.js) (splat, stingAims, venomTargets/venomPre, toxicTick, spikeThrow/caltrops, acidPick/acidBurst, gasPuff, sludgeMoat, crossFly; estados «Gravemente envenenado» e «Corroído» em `enemy.js`, visual em `vfx-poison.js`) **Voador** → [`combat-flying.js`](../js/systems/combat-flying.js) (gustFling, wingFeathers, flyDash/aerialRedash/braveGo, whirlwind + campo `windwall`, flyHit/splitBlade, vortexToss/vortexDrift) e **Aço** → [`combat-steel.js`](../js/systems/combat-steel.js) (steelClaw/steelBeam/steelRail, magnet, gyroMul, spikeBed, ironBash, magnetBoom; visual em `vfx-steel.js`) e **Normal** → [`combat-normal.js`](../js/systems/combat-normal.js) (Revancha `pl.grit`: gritAdd/gritMul/hurtHook; tackle/tackleShock, gigaImpact, extreme/priorityFire, rapidSpin/spinRoll, uproarCd, substitute/decoyFor/decoyFrom + campos `decoy`/`decoyNet`, bestLine/prism, superFang/fangBite, swiftTargets/swiftCarry, triTag/triHit/triSplit, explosion/boom/chainBoom, fakeOutMul/fakeOutStun, retaliateTarget; visual em `vfx-normal.js`). Campos novos do catálogo Normal em `moves/normal.js`: `combo`, `grit`, `gritGain`, `priority`, `falloff`, `decoy`/`lure`, `bestLine`, `fang`/`fangCap`, `seekFar`, `tri`, `hpCost`, `windup`, `fresh`, `seekAttacker`, e `normalOnly: 1` (o golpe só entra no `poolFor` de Pokémon de tipo Normal). Ganchos fora do arquivo: `player.hurt` → `G.Combat.onHurt`, `enemy.js`/`game` → `G.Combat.decoyFor`, `projectile.js` (`falloff`), `buffs.js` (Tambor dá Revancha), `coop.js` (evento `dc`: o Sustituto de um convidado). Ainda no `combat.js`: fantasma (hex/curses, ladrão, ladinhos, splinter), água (aquaCutter, popBubble), elétrico (thunderWave), inseto (megahorn, sweep), fogo (jet) etc. **Dragão** nasce direto em [`combat-dragon.js`](../js/systems/combat-dragon.js) (sem migração): Herida (`X.wound`, estado `wound` em `type-status.js`), mira `prey` (`preyPick`), Frenesí (`frenzyHit`), `dragonFork`/`dragonEmber`/`pounce`/`tailReturn`/`outrageEnd`/`dracoMeteor`/`cometShards`/`dragonLeap`/`shedBurst`/`spaceRift`; campos próprios do catálogo documentados na cabeçalha de `moves/dragon.js`; visual em `vfx-dragon.js`. **Terra** → [`combat-ground.js`](../js/systems/combat-ground.js) (migrado do `combat.js`; ficha em [`ataques-terra-ficha.md`](ataques-terra-ficha.md)): primitiva `terrain` (campo `kind:'terrain'`, cap 6 por jogador, 12 no grupo `stake`), Anclado→`G.TypeStatus.groundMul` (`seismK`, `root: n`, aplicado em `dressHit`), `mudMiss/mudBomb`, `bulldoze` (Sacudida), `bonePlant/boneTip` (`plant` em `projectile.js`), `spikeAhead/minePop` (cadeia), `sandTomb/sandField`, `magnitude`, `dig`, `stompZone`, `arrowRain`, `drillStrike/drillEnd` (rampa por alvo, tabela limpa no fim), Recogida/Chapoteo Lodo (`groundTick`, `rootAdd`, `groundBuff`) e Tormenta Arena (`sandstorm`, id `sandstorm-ground`; o `sandstorm` de Pedra segue intocado, e `G.Weather.ensure`); campos do catálogo documentados no cabeçalho de `moves/ground.js`; visual em `vfx-ground.js`.
> **Ganchos genéricos do motor (19-11-2026, usados pelo Voador, valem para qualquer tipo):**
> - `pending` aceita `kind: 'x'` + `fn: 'nome'`: ao vencer o `t`, o motor chama `X[fn](item)` (função registrada com `register`). Ex.: `pending.push({ t: 0.35, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'braveGo', col, vis })`.
> - `register({ fieldTick: { <kind>: (f, dt) => true se o campo acabou } })`: tick de campos próprios (`fields.push({ kind: '<kind>', ... })`); soma-se aos existentes, não pisa.
> - `hit(pl, e, dmg, col, dx, dy, knock, m, forceCrit)`: o 9.º argumento `forceCrit` garante crítico (não vale em ghost) e `hit` **devolve `{ crit }`** (sempre, também em chefe/ghost), para o módulo reagir ao crítico (ex.: Aire Afilado parte a lâmina, Golpe Aéreo).
> - `ctx` expõe também `cancelFoe, radMul, shotSpd, reach`.
> **Regra:** ao reformular um tipo que ainda vive no `combat.js`, primeiro migre o bloco dele para `combat-<tipo>.js` (sem mudar comportamento) e só depois altere. `fields`/`pending` nunca se reatribuem (mutar no sítio), senão os módulos ficam com a referência velha.
> **Prova de que a migração não mudou nada:** `tools/balance/combat_fingerprint.js` (`run.ab`), teste A/B na mesma página com semente fixa em todos os 149 ataques, evoluídos e em modo fantasma.

- [ ] **Nada**, na maioría dos casos
- [ ] Só se o golpe precisar de lógica única (ex.: `megahorn`, `thunder-wave`, métricas de `jet`/`fire-spin`): ramo por `m.id` ou ajuste fino na função do `kind`

### 4. Animação e áudio do Pokémon — `js/entities/player.js`

- [ ] Se o `kind` for novo ou o timing parecer errado: mapear em `cast(m)` → `anim` e `SND`
- [ ] Para `trail`, animação é `Walk` e **não** há som a cada tick

### 5. UI / cartas

- Ícones compostos em `js/ui/icons.js` (emblema de tipo + família) — em geral **sem** trabalho extra por golpe
- Tags de mecânica: `KIND_TAGS` / `TAG_LABEL` em `moves.js` (já cobrem `kind`)

### 6. Tradução e novidades (obrigatório se mudança visível ao jogador)

- [ ] `desc` nova ou alterada → par completo em [`js/data/lang-pt.js`](../js/data/lang-pt.js) (frase espanhola **inteira** como chave)
- [ ] Entrada em [`js/data/changelog.js`](../js/data/changelog.js) (ES + EN na data) + mesma frase ES → PT em `lang-pt.js`

### 7. Teste local

- Servidor: `bash tools/dev_server.sh` → `http://127.0.0.1:5599/dev.html?dev`
- Página de preview por tipo (ex.: [`tools/fogo-ataques-preview.html`](../tools/fogo-ataques-preview.html)): cartão + canvas que espelham `G.VFX` + `G.FX` sem partida completa

---

## Checklist: `kind` **novo** (raro)

1. Comentar o `kind` no cabeçalho de `moves.js`  
2. `case` em `Combat.run` + implementação (`function seuKind(pl, m)`)  
3. Se persistir no mapa: tipo em `fields`, ramos em `updateFields`, `drawGroundFields` e/ou `drawAirFields`  
4. `LADDERS.seuKind` em `moves.js`  
5. `KIND_TAGS` e texto em `TAG_LABEL` / `kindLabel` se existir  
6. `player.cast(m)`: anim + som  
7. Documentar aqui e em changelog  

Antes de inventar `kind`, procurar um existente próximo (ex.: `pulse` para onda 360°, `jet` para chama sustentada, `sweep` para laser que gira).

---

## Previews HTML por tipo

Páginas standalone (sem build):

| Página | Tipo |
|--------|------|
| [`tools/raio-ataques-preview.html`](../tools/raio-ataques-preview.html) | Elétrico |
| [`tools/inseto-ataques-preview.html`](../tools/inseto-ataques-preview.html) | Inseto |
| [`tools/fogo-ataques-preview.html`](../tools/fogo-ataques-preview.html) | Fogo |
| [`tools/fantasma-ataques-preview.html`](../tools/fantasma-ataques-preview.html) | Fantasma |
| [`tools/agua-ataques-preview.html`](../tools/agua-ataques-preview.html) | Água |
| [`tools/vento-ataques-preview.html`](../tools/vento-ataques-preview.html) | Voador |
| [`tools/planta-ataques-preview.html`](../tools/planta-ataques-preview.html) | Planta |
| [`tools/fada-ataques-preview.html`](../tools/fada-ataques-preview.html) | Fada |
| [`tools/veneno-ataques-preview.html`](../tools/veneno-ataques-preview.html) | Veneno |
| [`tools/aco-ataques-preview.html`](../tools/aco-ataques-preview.html) | Aço |
| [`tools/normal-ataques-preview.html`](../tools/normal-ataques-preview.html) | Normal (carrega só `vfx-normal.js`: mostra os desenhos, não a mecânica) |
| [`tools/dragao-ataques-preview.html`](../tools/dragao-ataques-preview.html) | Dragão (carrega só `vfx-dragon.js`: desenhos, não a mecânica) |
| [`tools/ground-ataques-preview.html`](../tools/ground-ataques-preview.html) | Terra (carrega `vfx-ground.js`: desenhos, não a mecânica) |
| [`tools/psiquico-ataques-preview.html`](../tools/psiquico-ataques-preview.html) | Psíquico (carrega `vfx-psychic.js`: desenhos, não a mecânica) |
| [`tools/vfx-preview.html`](../tools/vfx-preview.html) | Formas e pulso genérico |

`vento-ataques-preview.html` carrega `vfx-flying.js` (só visual; não carrega `combat-flying.js`, então mostra os desenhos, não a mecânica). Mecânica de Voador: testar em `dev.html?dev`.

Padrão: `base href="/"`, scripts `util`, `sprites`, `vfx`, (`fx` + `settings` se usar feixe), `js/data/moves/<tipo>.js` (os 18, antes de `moves.js`) e `moves.js`; um canvas por `id`; loop com `G.Sprites.Animator` + `G.VFX.draw` / `G.FX`.

Ao adicionar vários golpes de um tipo, estender a página de preview correspondente **antes** de fechar o visual em produção.

---

## Cooperativo e fantasmas

- `ghostCast` repete o visual sem dano (`ghost = true`)
- Projéteis/orbes amigos respeitam `G.Settings.skillAlpha()`
- Recarga e execução: cada cliente roda `Combat.tick` só para o seu jogador; aliados veem cópias via rede

---

## Export e build

- `moves.js` entra em `tools/export_data.js` → `tools/cache/gamedata.json` (wiki/ferramentas externas)
- Jogável: editar **`dev.html`**; produção: `node tools/build.js` gera `index.html` e `app.min.js` (não editar `index.html` à mão)

---

## Exemplo mínimo mental

**Novo golpe de fogo, projétil, mesma bola que Ascuas:**

1. `RAW`: `{ id: 'blaze-kick', name: 'Patada Ígnea', type: 'fire', kind: 'projectile', …, burn: 1 }`  
2. `MOVE`: `'blaze-kick': { proj: 'fire', trail: 'ember' }` (ou omitir se igual ao padrão do tipo)  
3. `PHYSICAL.add('blaze-kick')` se for físico  
4. `lang-pt.js` + changelog  
5. Carta no gacha de level-up para tipos `fire` automaticamente  

**Novo visual de area tipo Onda Ígnea:** reutilizar `kind: 'pulse'`, `MOVE: { pulse: true }`, `G.VFX.drawPulse` já integrado em `drawAirFields`.

---

## Referência rápida de arquivos

| Arquivo | Conteúdo |
|---------|-----------|
| [`js/data/moves/<tipo>.js`](../js/data/moves/) | Golpes de cada tipo, físicos, evolução própria |
| [`js/data/moves.js`](../js/data/moves.js) | Motor: pool, escadas de nível, instância, evolução por `kind` |
| [`js/systems/combat.js`](../js/systems/combat.js) | Motor: lógica por `kind`, campos, colisão |
| [`js/systems/combat-<tipo>.js`](../js/systems/) | Código de combate próprio de um tipo (hoje `combat-grass.js`, `combat-flying.js`, `combat-poison.js`, `combat-steel.js`, `combat-normal.js`, `combat-dragon.js`, `combat-ground.js` e `combat-psychic.js`) |
| [`js/entities/vfx-poison.js`](../js/entities/vfx-poison.js) | Desenhos próprios do Veneno (`FX.badPoison/acidHiss`, `VFX.drawStatusBadPoison/drawStatusCorrode`, poça de lodo, púas); carregar depois de `vfx.js`/`fx.js` |
| [`js/entities/vfx-flying.js`](../js/entities/vfx-flying.js) | Desenhos próprios do Voador (formas `feather/airblade/wisp`, `PROJ_DRAW.gust`, `FX.windWall/hurricane/braveAura/braveTrail/crossCut/featherBurst/toss`); carregar depois de `vfx.js`/`fx.js`; `combat-flying.js` chama via `G.FX` |
| [`js/entities/vfx-normal.js`](../js/entities/vfx-normal.js) | Desenhos próprios do Normal (Revancha, Derribo, Gigaimpacto, boneco-isca, prisma, estrelas, triângulos, Explosión, palmada, punho); carregar depois de `vfx.js`/`fx.js`; `combat-normal.js` chama via `G.FX` |
| [`js/entities/vfx-steel.js`](../js/entities/vfx-steel.js) | Desenhos próprios do Aço (`FX.steelClaw/gyroBall/steelRail/steelBed/ironHead/magnetStick/crush`, formas `gyroball/knuckle/helm`); carregar depois de `vfx.js`/`fx.js`; `combat-steel.js` chama via `G.FX` |
| [`js/entities/vfx-dragon.js`](../js/entities/vfx-dragon.js) | Desenhos próprios do Dragão (`BEAM_DRAW.dragonflame`, formas `dbreath/scale/dracocomet`, `FX.dragonFork/dragonEmber/dragonClaw/dragonTail/rampage/dragonRoar/dracoComet/spaceRift/shed/frenzy`, `VFX.drawStatusWound`); carregar depois de `vfx-normal.js`; `combat-dragon.js` chama via `G.FX` |
| [`js/entities/vfx-ground.js`](../js/entities/vfx-ground.js) | Desenhos próprios da Terra (`FX.terrain*`, poço de areia, estacas, broca, rocha, lasca, `FX.sandstorm`; carregar antes de `projectile.js`); `combat-ground.js` chama via `G.FX` |
| [`js/entities/vfx-psychic.js`](../js/entities/vfx-psychic.js) | Desenhos próprios do Psíquico (ver seção Psíquico); carregar depois de `vfx.js`/`fx.js`; `combat-psychic.js` chama via `G.FX` |
| [`js/entities/vfx.js`](../js/entities/vfx.js) | Shapes, paletas, `forMove`, desenhos especiais |
| [`js/entities/fx.js`](../js/entities/fx.js) | Partículas, feixes, flashes |
| [`js/entities/projectile.js`](../js/entities/projectile.js) | Projéteis/orbes voando |
| [`js/entities/player.js`](../js/entities/player.js) | Animação PMD ao disparar |
| [`js/systems/levelup.js`](../js/systems/levelup.js) | Cartas que aplicam `Moves.instance` / `levelUp` |
| [`js/data/type-status.js`](../js/data/type-status.js) | Estados por tipo (fogo usa `burn` no inimigo, não overlay de tipo) |

---

*Última revisão: 2026-11-27 — ataques de psíquico (`vfx-psychic.js`, `combat-psychic.js`, preview `psiquico-ataques-preview.html`, `psychicMul`/`reap`/`conf`, Desvarío); 2026-11-20 — ataques de terra (`vfx-ground.js`, `combat-ground.js`, preview `ground-ataques-preview.html`, `groundMul`/`seismK`/`terrain`); ataques de dragão (`vfx-dragon.js`, `combat-dragon.js`, preview `dragao-ataques-preview.html`, estado `wound`, `woundK`/`prey`); 2026-11-19 — ataques de normal (`vfx-normal.js`, `combat-normal.js`, preview `normal-ataques-preview.html`, `normalOnly`); ataques de aço (`vfx-steel.js`, `combat-steel.js`, preview `aco-ataques-preview.html`); antes: 2026-11-18 — ataques de água novos (`ladder`, `EVO_MODS_ID`, `vfx-water.js`); 2026-11-17 — inclui previews fogo/raio/inseto e famílias `jet`, `pulse`, `sweep`.*