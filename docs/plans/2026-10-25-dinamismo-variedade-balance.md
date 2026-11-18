# Plano: Dinamismo, variedade e balance (A → B → C)

- Data: 2026-10-25
- Pedido original: pensar em novas adições para o jogo ficar mais dinâmico, variado e balanceado
- Resultado visível ao jogador: a run muda de verdade no mapa (campeões e eventos de regra), as cartas/itens criam builds distintos, e a cada 4 min o jogador escolhe a maré; Fácil paga um pouco mais de tickets e tanques late levam um furo de dano puro
- Fora de escopo: novo modo, terceiro ajudante, mais gacha/loja/maestria, aceitar/recusar eventos (v1 é automático como horda/ouro), editar `index.html` à mão, deploy/Discord, nerf de ajudantes (buff de 21-10 ainda assenta)

Escolha do dono (2026-10-25): os quatro eixos. Ordem de implementação **A (com D) → B → C**. Cada fase pode ir sozinha a produção; não começar B antes de A estar jogável.

```mermaid
flowchart LR
  faseA[FaseA_campeoes_eventos_balance]
  faseB[FaseB_cartas_itens_skip]
  faseC[FaseC_mare_escolha_bioma]
  faseA --> faseB --> faseC
```

## 1. Contexto atual (como está hoje)

- Loop da run: [`js/game.js`](js/game.js) `update` (~833). Bioma a cada 240 s → `G.World.setBiome` → `G.SpawnTheme.offer`.
- Elenco: [`js/data/enemies.js`](js/data/enemies.js) `rollRun` / `bagAt` / `behaviorOf`.
- Spawn: [`js/systems/spawner.js`](js/systems/spawner.js) `spawnOne` (~86). Elite invisível só se `count >= cap() * 0.85` (+60% HP, +25% dmg, +60% XP). **Não tem modificador visível.**
- Eventos: [`js/systems/events.js`](js/systems/events.js) ciclo 240–300 s, pool `horde | gold | lost` + duendes. Coop opcode `ev` (`s`/`e`/`lp`/`rw`/`lx`). Banner HUD em `drawHud` (~302).
- Maré: [`js/systems/spawn-theme.js`](js/systems/spawn-theme.js) sorteia 1 tema, `show` em `#scr-tide` ([`dev.html`](dev.html) ~663), `rollCast` no mesmo `offer` **antes** do confirmar. Opcode `td` com um id.
- Clima: [`js/systems/weather.js`](js/systems/weather.js) `force(kind, dur)` já existe (arena da grieta). Opcode `wx`.
- Cartas: [`js/systems/levelup.js`](js/systems/levelup.js) `candidates` — peso 2× se o movimento encaixa no lado físico/especial; zero sinergia por `kind`.
- Itens: [`js/data/items.js`](js/data/items.js) 11 entradas, 1 slot (`pl.item` / `hasItem`). Wiki live `items` em [`js/ui/wiki-ui.js`](js/ui/wiki-ui.js).
- Skip: [`js/data/vitamins.js`](js/data/vitamins.js) `rollPair` = 2 de 6 vitaminas; UI [`js/ui/run-ui.js`](js/ui/run-ui.js) `skip` / `renderVitaminCards`.
- Dano no jogador: [`js/entities/player.js`](js/entities/player.js) `hurt(amount, type, pure, cat)` — `pure` ignora defesa e redução; cap `reduction` 80%; carta Coraza cap 70% em [`levelup.js`](js/systems/levelup.js). Contato melee: [`js/systems/combat.js`](js/systems/combat.js) ~1024 `pl.hurt(e.dmg, e.atkType, false, e.cat)`.
- Fácil tickets: [`js/data/tiers.js`](js/data/tiers.js) `ticketMul: 0.55` (perk “−45% tickets”).
- Sentença: [`js/systems/judgment.js`](js/systems/judgment.js) `update` fight; Endless não tem `winArena`.
- Coop inimigo novo: [`js/net/coop.js`](js/net/coop.js) `enemyAdded` → `['ne', id, dex, x, y, boss, shiny, hp, dmg, behavior]`; `applyHostEvent` `ne` → `EnemyMgr.addRemote`.
- Ajudante: [`js/systems/run-allies.js`](js/systems/run-allies.js) `eligible` já exclui golden/thief/legend/judge.
- Biomas: [`js/world/tiles.js`](js/world/tiles.js) `BIOMES[0..2]` Bosque / Cueva / Volcán; `G.World.biome` getter. Armadilhas em [`js/world/world.js`](js/world/world.js) ~152 (`hs < 0.0032`).
- Perigos: [`js/systems/hazards.js`](js/systems/hazards.js) `add({ kind:'zone', ... })`.
- Stun em inimigo: `Enemy` já tem `stunT` (~150, 293).
- i18n: chave = espanhol no código; PT-BR em [`js/data/lang-pt.js`](js/data/lang-pt.js). Changelog ES+EN em [`js/data/changelog.js`](js/data/changelog.js) **e** a mesma frase ES → PT na mesma entrega. Não editar `index.html`.

## 2. Objetivo da mudança

### Fase A — no mapa (dinamismo) + números de balance

**Campeões.** Depois do minuto 2, ~3,5 % dos `spawnOne` (não chefe, não thief, não grieta/Sentença) nascem campeão com **1** mod visível. Máx. **3** vivos. Stats: +50% HP, +20% dmg, +80% XP (pierce: +30% HP e dmg ×0,85 em vez de +50/+20). Mods:

| id | Efeito | Visual |
|----|--------|--------|
| `shield` | `e.shield = round(maxHp * 0,4)` (já existe bolha azul) | anel ciano + ícone `shield` |
| `boom` | ao `die()` (não remote): `G.Hazards.add` zone r=70, delay=0,35 s, `dmg = e.dmg * 2`, `type = e.atkType`, **não** pure | anel laranja + ícone `bomb` se existir, senão `area` |
| `haste` | `e.spd *= 1,45` | anel amarelo + ícone `boot` |
| `heal` | a cada 1,2 s cura inimigos num raio 110 em 4% `maxHp` (não remote) | anel verde + ícone `heart` |
| `typed` | `e.dmg *= 1,35`; anel da cor `G.U.TYPE_COLOR[e.atkType]` | ícone `type:<atkType>` |
| `pierce` | contato melee chama `pl.hurt(..., true)` (pure). Peso de sorteio **1**; os outros peso **2** | anel branco + ícone `fist` |

Elite-por-cap **permanece** (número invisível). Campeão pode empilhar com ele.

Não captura como ajudante: `eligible` retorna false se `e.champ`.

**Eventos de regra** no mesmo ciclo de 4–5 min. Pool vira 7 ids, exclui `last` como hoje. Duração regra = **40 s** (horda/ouro continuam 30). Sem aceitar/recusar.

| id | Extra no `ev` | Efeito |
|----|----------------|--------|
| `horde` / `gold` / `lost` | iguais | iguais |
| `nomag` | `''` | todos `G.Game.everyone()`: `magnet *= 0,15` no start, `/= 0,15` no end; flag `_evtMag` para não aplicar duas vezes |
| `pressure` | `''` | `xpMul *= 1,8` e `Events.hurtMul = 1,35` (ver `player.hurt`) no start; reverter no end |
| `wlock` | kind de clima (`sun`/`rain`/`sand`/`snow`/`fog`) | `G.Weather.force(kind, 40)` + broadcast `wx` se host |
| `swarm` | `''` | `Events.spawnMul = 1,8`; `Spawner.rate` multiplica |

**Balance (D, só números, nesta fase):**

- Fácil `ticketMul`: **0,55 → 0,70**. Perk e blurb: “−45% tickets” → “−30% tickets”.
- Sentença **Endless** (`!G.Tiers.winArena()`): a partir de `arenaT >= 480`, a cada 70 s o host chama `Weather.force` no próximo de `['sun','rain','sand','snow','fog']` e manda `wx`. Não muda Difícil (vitória aos 15 min).
- Não mexer STAB 1,2, Coraza, cap 80%, ajudantes.

### Fase B — build

- Em `candidates`, movimento `new` com o mesmo `kind` já equipado: peso `* 1,6` se 1 cópia, `* 2,0` se ≥2. Continua o peso físico/especial.
- 6 cartas `stat` novas, só aparecem se elegíveis, peso 6, `max` baixo, **bônus não requisito**:

| id | Elegível se | Efeito | max |
|----|-------------|--------|-----|
| `syn_shot` | algum move `projectile`/`cone`/`homing`/`bounce` | `countAdd += 1` | 2 |
| `syn_mine` | algum `mine` | `pl.synMine = (pl.synMine\|\|1)*1,3` raio e `*1,2` dmg nas minas | 2 |
| `syn_dash` | algum `dash` | `pl.synDash = true` → dash dmg `*1,2` e cd `*0,85` | 1 |
| `syn_orbit` | algum `orbit` | `countAdd += 1` | 2 |
| `syn_aura` | algum `aura` ou `trail` | `pl.synAura = (pl.synAura\|\|1)*1,25` no `rad` desses kinds | 2 |
| `syn_cover` | sempre | em `atkFor`/`hit`: se `m.type !== tipos[0]` do mon, dmg `*1,12` por stack | 3 |

- 5 itens novos (ainda 1 slot). Nomes ES (chave) / efeito:

  1. `kingsrock` Roca del Rey — 12% no `hit` a inimigo: `e.stunT = max(stunT, 0,6)` (não boss/judge).
  2. `metronome` Metrónomo — cada KO `pl.metro = min(0,15, (pl.metro\|\|0)+0,03)`; `atkMul` efetivo `*(1+metro)`; ao `hurt` com dano real (`!pure` ok) `metro = 0`.
  3. `typegem` Gema — ao matar, 8 s `pl.gemType = e.types[0]`; `typeK` / `atkFor` usam `gemType` no lugar do tipo do move.
  4. `eviolite` Evolución — se `G.Evo.isRoot(pl.mon.dex)`, `dmgReduce += 0,18` no `on`; `off` reverte.
  5. `weatherrock` Roca clima — se há clima: `atkMul * 1,2` e `Weather.hurts` retorna false para o jogador local com o item (não toma chip). Sem clima, item inerte.

- Skip: 70% `Vitamins.rollPair()` como hoje; 30% `rollIdentity()` — 2 de:

  | id | Título ES | Efeito |
  |----|-----------|--------|
  | `rr_tok` | Cambio extra | `pl.rrTok = (pl.rrTok\|\|0)+1` (mesmo campo que orbe de chefe; `run-ui.js` `rerollsLeft` já soma) |
  | `ban_tok` | Veto extra | `pl.banTok = (pl.banTok\|\|0)+1` |
  | `bitter` | Baya amarga | `pl.heal(maxHp*0,25)` e `atkMul *= 0,92` (run) |

  UI: `renderVitaminCards` aceita entradas sem `sprite` (usa `G.Icons.html(v.icon \|\| 'berry')`).

### Fase C — maré e bioma

- Overlay da maré mostra **2 temas** distintos (`roll` duas vezes, `avoidId` o outro e `lastId`). Jogador (host no coop) clica um; **só então** `Spawner.rollCast(theme)` e o opcode de apply.
- Coop: `['td','offer', idA, idB]` → convidados veem as duas, botões desligados, texto “El anfitrión elige la marea”. Host escolhe → `['td','apply', id]` → todos `show` o escolhido → `holdAll` / `confirm` como hoje. Convidado sozinho **não** sorteia.
- Peso de cobertura: 40% das `offer` do host, se o parceiro local/host tem tipo primário T e `resist:T` é `viable`, forçar esse tema como **uma** das duas cartas (a outra livre).
- Bioma `G.World.biome % 3` (ignorar arenas ≥ `Tiles.ARENA`):
  - **0 Bosque:** em `world.js` geração de specials, se `biome % 3 === 0` e `biome < ARENA`, o intervalo de trap passa a `hs` 0,0011–**0,0055** (mais armadilhas em chunks novos).
  - **1 Cueva:** em `spawnOne`, 35% das vezes se a bag tiver algum `beamer`/`zoner`/`fan`, sortear só entre esses.
  - **2 Volcán:** a cada 14 s (`spawner.update` ou `game.update`), se bioma volcán e não rift/Sentença/chefe vivo, host `Hazards.add` zone r=38, delay=0,9, `type:'fire'`, `dmg = 10 + floor(t/50)`, cor `#ff8d3d`, perto de um jogador vivo a 40–90 px. Não pure.

## 3. O que não se deve fazer

- Não editar `index.html` à mão (só `dev.html`; `index.html` sai de `tools/build.js`).
- Não colocar PT-BR como string-fonte no JS/HTML (chave = espanhol).
- Não enviar Discord nesta entrega.
- Não mexer em Firebase Identity Platform, Cloudflare pago, `updater.js`, `version.json` à mão.
- Não refatorar arquivos vizinhos “já que está mexendo”.
- Não adicionar aceitar/recusar nos eventos, terceiro ajudante, 2º slot de item, ondas com downtime, novo modo.
- Não nerfar ajudantes `allyEff`, STAB `MONO_K`, cap Coraza/reduction.
- Não mudar pity/gacha/loja Kecleon.
- Não empilhar 4+ campeões; não campeão em thief/boss/legend/judge.
- Não `rollCast` antes da escolha na Fase C (hoje o `offer` faz isso no rAF — **tem que atrasar**).
- Não quebrar opcode `td` antigo: se `ev[1]` não for `'offer'`/`'apply'`, tratar como id de tema (compat com watch/host velho durante a própria sessão).

## 4. Arquivos que serão tocados

| Arquivo | Por quê | Task |
|---------|---------|------|
| `js/systems/spawner.js` | chance de campeão; `spawnMul`; Cueva/Volcán | A1, A4, C3 |
| `js/entities/enemy.js` | campo `champ`, draw, heal tick, boom no `die` | A1, A2 |
| `js/systems/combat.js` | pierce pure; kingsrock; typegem; syn dmg/rad/cd | A2, B2, B3 |
| `js/net/coop.js` | `ne` + champ; `td` offer/apply | A3, C2 |
| `js/systems/run-allies.js` | `eligible` exclui `champ` | A1 |
| `js/systems/events.js` | 4 ids novos, HUD, apply/revert | A4, A5 |
| `js/entities/player.js` | `hurt` × `Events.hurtMul`; metro/gem | A4, B3 |
| `js/systems/weather.js` | chip ignora `weatherrock`; force já existe | A4, B3 |
| `js/data/tiers.js` | Fácil 0,70 | A6 |
| `js/systems/judgment.js` | clima rotativo Endless | A6 |
| `js/ui/hud.js` ou `events.drawHud` | banner regra + seta campeão | A5 |
| `js/systems/levelup.js` | peso kind + STATS sinergia | B1, B2 |
| `js/data/items.js` | 5 itens | B3 |
| `js/ui/icons.js` | ícones dos 5 itens (clonar paleta) | B3 |
| `js/data/vitamins.js` | `rollSkip` 70/30 | B4 |
| `js/ui/run-ui.js` | cartas skip sem sprite | B4 |
| `dev.html` + `css/style.css` | `#tide-opts` duas cartas | C1 |
| `js/systems/spawn-theme.js` | dois temas, delay rollCast, cobertura | C1, C2 |
| `js/world/world.js` | mais traps no Bosque | C3 |
| `js/data/wiki.js` | textos mech/modes/items | A7, B5, C4 |
| `js/data/changelog.js` + `js/data/lang-pt.js` | frases inteiras | A7, B5, C4 |
| `js/ui/test.js` | se já houver debug de events/spawner, expor `debugChamp` | A1 |

Arquivos que **não** tocar: `index.html`, `js/app.min.js`, `version.json`, `js/core/updater.js`, `js/core/firebase-config.js`, `js/systems/gacha.js`, `js/data/shop.js`, `js/data/mastery.js`, `js/data/trainer.js` (exceto se um getter de ticket já lê `Tiers` — não precisa).

## 5. Tasks (ordem de implementação)

### Task A1 — Campeão no spawn

- **Dependências:** nenhuma
- **Arquivos:** `js/systems/spawner.js`, `js/entities/enemy.js`, `js/systems/run-allies.js`
- **Contexto:** `spawnOne` cria `new G.Enemy(def, ...)` e às vezes `makeShiny`/`makeGolden`. `Enemy` já tem `shield`, `golden`, anel no `draw` (~711). `RunAllies.eligible` (~32).
- **Fazer:**
  1. Constante `CHAMP_FROM = 120`, `CHAMP_P = 0.035`, `CHAMP_MAX = 3`, `CHAMPS = [{id:'shield',w:2}, … pierce w:1]`.
  2. `function champCount()` = `EnemyMgr.all().filter(e => e.champ && !e.dead).length`.
  3. Depois de construir `e` em `spawnOne`, se `t >= 120` e `champCount() < 3` e `!e.boss` e `def.behavior !== 'thief'` e `Math.random() < CHAMP_P`, `e.makeChamp(pickWeighted)`.
  4. `Enemy.makeChamp(id)`: seta `this.champ = id`; aplica HP/dmg/XP; `shield`/`haste`/`typed` na hora. `boom`/`heal`/`pierce` só flag.
  5. `eligible`: `if (e.champ) return false`.
  6. `?dev`: `G.Spawner.debugChamp(id)` força o próximo spawn.
- **Não fazer:** mudar elite-por-cap; campeão em `spawnBoss`.
- **Critérios de aceite:**
  - [ ] Após o minuto 2, aparecem campeões com anel (draw na A2; nesta task pelo menos `e.champ` setado).
  - [ ] Nunca mais de 3 vivos; thief/chefe não viram campeão.
  - [ ] Ajudante não captura campeão.
- **Validação:** `http://127.0.0.1:5599/dev.html?dev` — consola `G.Spawner.debugChamp('shield')` e esperar um spawn (ou matar até o cap). Conferir `G.EnemyMgr.all().filter(e=>e.champ)`.

### Task A2 — Visual + mods combat

- **Dependências:** A1
- **Arquivos:** `js/entities/enemy.js`, `js/systems/combat.js`, `js/systems/events.js` (seta HUD)
- **Fazer:**
  1. `draw`: se `this.champ`, anel como golden com cor do mod; ícone acima (mapa `CHAMP_ICON`). Barra de HP sempre visível no campeão.
  2. `update` do Enemy: se `champ==='heal'` e host, timer 1,2 s, `queryCircle` 110, `e.hp = min(maxHp, hp+maxHp*0.04)` nos vivos não remote.
  3. `die`: se `champ==='boom'` e !remote, `G.Hazards.add({ kind:'zone', x, y, r:70, delay:0.35, dmg: this.dmg*2, type: this.atkType, color: G.U.TYPE_COLOR[this.atkType] })`.
  4. `combat.js` contato (~1024): se `e.champ==='pierce'`, `pl.hurt(e.dmg, e.atkType, true, e.cat)`; senão como hoje.
  5. `Events.drawHud` / `edgeArrow`: campeões vivos como thief, cor do mod, label `name + ' · ' + título curto`.
- **Não fazer:** mudar golden/shiny.
- **Textos:**
  - Chave ES / PT-BR: `Campeón` / `Campeão`; `Escudo` / `Escudo`; `Estalla` / `Explode`; `Presteza` / `Presteza`; `Cura a los suyos` / `Cura os aliados`; `Tipo reforzado` / `Tipo reforçado`; `Golpe puro` / `Golpe puro`
- **Aceite:** [ ] anel+ícone visíveis; boom telegrafa zona; pierce fura Coraza (número maior com defesa alta); heal pulsa vida em vizinhos.
- **Validação:** `debugChamp` para cada id; tank build (várias Coraza) vs `pierce` vs `typed`.

### Task A3 — Coop campeão

- **Dependências:** A1
- **Arquivos:** `js/net/coop.js`, `js/entities/enemy.js` (`addRemote`)
- **Fazer:**
  1. `enemyAdded`: `emit(['ne', …, e.behavior, e.champ || ''])` — **último** campo novo.
  2. `applyHostEvent` `ne`: passar `champ: ev[10] || ''` a `addRemote`.
  3. `addRemote`: se `o.champ`, `e.makeChamp(o.champ)` **depois** de maxHp da rede (não multiplicar HP de novo se `maxHp` já veio do host). Ordem: criar Enemy, set remote, `if (o.champ) e.champ = o.champ` **sem** reaplicar ×HP (host já mandou hp). Ainda assim chamar draw flags (anel). Extrair `applyChampVisual(id)` separado de `makeChamp` se preciso: host usa os dois; remote só visual + `champ` id para pierce/heal locais.
  4. Pierce no convidado: o `hurt` é local, `e.champ` precisa estar setado. Heal/boom só no host.
- **Não fazer:** novo opcode.
- **Aceite:** [ ] convidado vê anel/ícone; pierce fura no convidado; boom explode para os dois (`hz` já sincroniza hazards).
- **Validação:** coop local 2 abas se o ambiente permitir; senão revisar o pacote `ne` no código e o caminho `addRemote`.

### Task A4 — Eventos de regra (lógica)

- **Dependências:** nenhuma (paralelo A1)
- **Arquivos:** `js/systems/events.js`, `js/entities/player.js`, `js/systems/spawner.js`
- **Contexto:** `update` sorteia `['horde','gold','lost'].filter(id !== last)` e `start`. `onNet` `s` monta `cur`. `end` zera `cur`. `DUR = 30`.
- **Fazer:**
  1. `RULE_DUR = 40`. Pool `['horde','gold','lost','nomag','pressure','wlock','swarm']`.
  2. `start`: ramos novos. `wlock`: `kind = G.U.pick(Object.keys(G.Weather.KINDS))`, `G.Weather.force(kind, RULE_DUR)`, host `broadcast(['wx', kind, RULE_DUR])`.
  3. `nomag`/`pressure`: iterar `G.Game.everyone()`, aplicar; guardar em `cur.applied = true`.
  4. `end()`: reverter magnet/xpMul/`hurtMul`/`spawnMul`. Se `wlock`, não `Weather.clear` (deixa acabar os 40 s).
  5. `player.hurt`: se `!pure && G.Events.hurtMul`, `amount *= G.Events.hurtMul` **depois** dos abil, **antes** de reduction (o furo do tanque no pressure é intencional).
  6. `Spawner.rate`: `* (G.Events.spawnMul || 1)`.
  7. `onNet` `s`: `dur = ev[4] || (ev[2]==='lost' ? Infinity : DUR)`; `type = ev[3]`. Host `broadcast(['ev','s', id, extra, dur])`.
  8. Convidado `nomag`/`pressure`: aplicar nos everyone locais ao receber `s` (senão só o host sente). Reverter no `e`.
- **Não fazer:** pausar o jogo; UI de escolha.
- **Aceite:** [ ] a cada 4–5 min pode sair regra; magnet volta no fim; pressure aumenta números de dano e XP; swarm adensa spawn; wlock pinta clima.
- **Validação:** `G.Events.debugStart('nomag')` etc. (já existe `debugStart`). Testar altar Ímã no meio de `nomag` (flag `_evtMag` evita double).

### Task A5 — Banner e textos dos eventos

- **Dependências:** A4
- **Arquivos:** `js/systems/events.js`
- **Fazer:** `announce` + `drawHud` para os 4 ids. `say(G.T(frase), …)`.
- **Textos:**
  - `¡El imán se seca!` → `O ímã seca!`
  - `¡Presión! Más experiencia, más daño recibido` → `Pressão! Mais experiência, mais dano recebido`
  - `¡El clima se queda: {x}!` → `O clima fica: {x}!` (usar `G.I18n.f` / `Tf`; `{x}` = `G.T(Weather.KINDS[kind].name)`)
  - `¡Enjambre! Salen más salvajes` → `Enxame! Saem mais selvagens`
  - HUD: `IMÁN SECO` / `PRESIÓN` / `CLIMA FIJO` / `ENJAMBRE` + segundos; PT via `G.T`
- **Aceite:** [ ] banner no topo como HORDA/HORA DORADA; PT-BR no idioma padrão; ES/EN via dicionário.
- **Validação:** `?dev` + `?pt` (URL `dev.html?pt&dev` se o i18n aceitar query; senão Ajustes → Português) e Ajustes ES.

### Task A6 — Balance Fácil + Sentença Endless

- **Dependências:** nenhuma
- **Arquivos:** `js/data/tiers.js`, `js/systems/judgment.js`
- **Fazer:**
  1. Fácil `ticketMul: 0.70`; perk `['−45% tickets', -1]` → `['−30% tickets', -1]`; blurb se citar 45%, alinhar.
  2. Em `judgment.update` fase fight, se `authority()` e `!winAt` e `arenaT >= 480`: timer `wxT`; a cada 70 s `force` próximo clima + `broadcast wx`.
- **Não fazer:** mudar `winArena` do Difícil; mudar affixes.
- **Textos:** chave `−30% tickets` / PT `−30% tickets` (mesmo símbolo). Blurb Fácil se mudar frase inteira, traduzir em `lang-pt.js`.
- **Aceite:** [ ] Fácil dropa mais tickets (~27% a mais que 0,55). Endless após 8 min na arena o clima troca sozinho. Difícil 15:00 inalterado.
- **Validação:** Fácil 2 min, contar tickets vs memória; Endless `G.Judgment` + adiantar tempo se houver debug, senão ler o timer no código.

### Task A7 — Wiki + changelog + lang-pt (Fase A)

- **Dependências:** A1–A6
- **Arquivos:** `js/data/wiki.js` (mech eventos + novo bloco campeões), `js/data/changelog.js` (data do dia da implementação, `new`/`chg`), `js/data/lang-pt.js`
- **Fazer:** frases **inteiras**. Atualizar parágrafo Eventos da wiki (hoje só horda/ouro/perdido). Dificuldades: Fácil −30% tickets.
- **Textos changelog (ES / EN / PT-BR):**
  - new: `De vez en cuando un salvaje sale campeón: escudo, explosión al caer, más velocidad, cura a los suyos, tipo reforzado o golpe que ignora tu reducción de daño.` / `Now and then a wild Pokémon spawns as a champion: shield, explosion on death, extra speed, healing allies, a boosted type, or a hit that ignores your damage reduction.` / `De vez em quando um selvagem nasce campeão: escudo, explosão ao cair, mais velocidade, cura os aliados, tipo reforçado ou golpe que ignora a sua redução de dano.`
  - new: `Los eventos de mitad de partida también pueden secar el imán, subir experiencia y daño recibido, fijar el clima o soltar un enjambre.` / `Mid-run events can also dry your magnet, raise XP and damage taken, lock the weather or start a swarm.` / `Os eventos no meio da partida também podem secar o ímã, subir experiência e dano recebido, fixar o clima ou soltar um enxame.`
  - chg: `En Fácil los tickets bajan un 30 % (antes un 45 %).` / `On Easy, tickets are 30% lower (was 45%).` / `No Fácil os tickets caem 30 % (antes 45 %).`
  - chg: `En Endless, a partir de 8 minutos en la arena de Arceus el clima va rotando.` / `In Endless, after 8 minutes in Arceus’s arena the weather starts rotating.` / `No Endless, a partir de 8 minutos na arena de Arceus o clima vai rotacionando.`
- **Aceite:** [ ] Novidades em PT sem espanhol; `node tools/discord_patch_notes.js --dry-run --title "teste"` (não enviar) — se o script exigir título, usar esse; JSON sem ES típico nas linhas novas.
- **Validação:** popup Novidades; Wiki → Mecânica; Ajustes ES/EN.

### Task B1 — Peso de `kind` nas cartas

- **Dependências:** Fase A fechada (ou pelo menos A7 commitado se fatiar PRs)
- **Arquivos:** `js/systems/levelup.js`
- **Fazer:** `kindCount(pl, kind)` nos `dmgMoves`+`bufMoves`. No loop de `new`, `w *= kindCount>=2 ? 2 : kindCount>=1 ? 1.6 : 1` **depois** do peso fit.
- **Não fazer:** mudar evo/up.
- **Aceite:** [ ] com 2 minas, cartas `mine` saem mais; Pokémon especial continua vendo especiais.
- **Validação:** `?dev` level-up forçado se existir; senão run curta com Púas e rerolls.

### Task B2 — Cartas de sinergia + cobertura

- **Dependências:** B1
- **Arquivos:** `js/systems/levelup.js`, `js/entities/player.js`, `js/systems/combat.js`
- **Fazer:** 6 entradas em `STATS` (ou array `SYNERGY` concatenado em `candidates`, para não poluir vitaminas). `apply` seta flags. `combat.rad` / `mines` dmg / dash cd+dmg / `atkFor` cobertura. Persistência no snapshot do player (`backup`/`restore` ~197) se a run serializa esses campos — copiar o padrão de `countAdd`.
- **Não fazer:** carta que trave outras (mutually exclusive).
- **Textos (título / desc ES → PT):**
  - `Andanada afín` / `+1 proyectil en ataques a distancia que ya usas.` → `Salva afim` / `+1 projétil nos ataques à distância que você já usa.`
  - `Campo minado` / `Tus minas son un 30 % más grandes y pegan un 20 % más.` → `Campo minado` / `Suas minas ficam 30 % maiores e batem 20 % mais.`
  - `Embiste` / `Tus embestidas pegan un 20 % más y recargan un 15 % más rápido.` → `Arremete` / `Suas investidas batem 20 % mais e recarregam 15 % mais rápido.`
  - `Órbita extra` / `+1 orbe en los ataques que giran a tu alrededor.` → `Órbita extra` / `+1 orbe nos ataques que giram à sua volta.`
  - `Aura amplia` / `+25 % de área en auras y rastros.` → `Aura ampla` / `+25 % de área em auras e rastros.`
  - `Cobertura` / `+12 % de daño con ataques que no son de tu tipo principal.` → `Cobertura` / `+12 % de dano com ataques que não são do seu tipo principal.`
- **Aceite:** [ ] cartas só aparecem com o kind certo; `Cobertura` sempre pode aparecer; STAB principal não ganha o 12%.
- **Validação:** Púas → Campo minado; monotipo fogo com Cobertura + movimento água bate mais.

### Task B3 — 5 itens mecânicos

- **Dependências:** nenhuma (paralelo B1)
- **Arquivos:** `js/data/items.js`, `js/ui/icons.js`, `js/systems/combat.js`, `js/entities/player.js`, `js/systems/weather.js`
- **Fazer:** append em `LIST`. Ícones: copiar `leftovers`/`choiceband`/`focussash` em `UI` de `icons.js` com paleta nova; ids iguais aos itens. Wiki live pega `LIST` sozinho.
  - `kingsrock` em `hit()` após dano, 12%, não boss/judge.
  - `metronome`: `Progress.kill` ou `Enemy.die` host → se killer é player local, stack; `atkFor` multiplica; `hurt` real zera.
  - `typegem`: 8 s timer no player; `typeK` usa `pl.gemType || m.type`.
  - `eviolite` `on`/`off` dmgReduce; se evoluir no meio da run (`Evolve`), `off`+`on` de novo ou checar `isRoot` no `hurt`.
  - `weatherrock`: `Weather.hurts` se `pl.hasItem('weatherrock')` return false; `atkMul` no `on` só funciona com clima — melhor hook em `atkFor`: se item e `G.Weather.current`, `*1.2` (não no `on`, senão fica ligado sem clima).
- **Não fazer:** segundo slot; mudar os 11 antigos.
- **Textos:** nomes/desc ES no `items.js`; PT em `lang-pt.js` frase inteira de cada `name` e `desc`.
- **Aceite:** [ ] baú/chefe pode dropar os 5; troca de item chama `off`; wiki lista 16.
- **Validação:** `G.Items.roll` várias vezes; equipar cada um numa run `?dev`.

### Task B4 — Skip com identidade

- **Dependências:** nenhuma
- **Arquivos:** `js/data/vitamins.js`, `js/ui/run-ui.js`
- **Fazer:** `rollSkip()` 70/30. `IDENTITY` com `id, title, desc, color, icon, applyOnce`. `skip()` usa `rollSkip`. `renderVitaminCards`: se `v.sprite` img, senão `Icons.html`.
- **Não fazer:** mudar os 6 vitaminas.
- **Textos:** ver tabela Fase B; PT das 3 identidades.
- **Aceite:** [ ] ~1 em 3 skips não é vitamina; Cambio extra sobe o contador de reroll; Baya amarga cura e baixa atk.
- **Validação:** spam skip em level-ups `?dev`.

### Task B5 — Changelog/wiki/lang-pt Fase B

- **Dependências:** B1–B4
- **Arquivos:** `changelog.js`, `lang-pt.js`, `wiki.js` (Movimientos + Objetos; vitaminas no parágrafo skip)
- **Textos changelog:**
  - new: `Las cartas de nivel favorecen el tipo de ataque que ya usas (minas, embestidas, orbes…) y hay mejoras de sinergia, incluida Cobertura para ataques de otro tipo.` / EN equivalente / `As cartas de nível favorecem o tipo de ataque que você já usa (minas, investidas, orbes…) e há melhorias de sinergia, inclusive Cobertura para ataques de outro tipo.`
  - new: `Cinco objetos nuevos: Roca del Rey, Metrónomo, Gema, Evolución y Roca clima.` / `Five new items: King's Rock, Metronome, Gem, Eviolite and Weather Rock.` / `Cinco objetos novos: Rocha do Rei, Metrônomo, Gema, Evolução e Rocha clima.`
  - chg: `Al saltar cartas, a veces eliges un cambio extra, un veto extra o una baya con contraprestación, no sólo vitaminas.` / `When you skip cards, you sometimes pick an extra reroll, an extra ban or a berry with a downside, not just vitamins.` / `Ao pular cartas, às vezes você escolhe um reroll extra, um veto extra ou uma baga com contrapartida, não só vitaminas.`
- **Aceite:** [ ] PT completo; wiki objetos 16 linhas live.
- **Validação:** dry-run Discord; Novidades; Wiki.

### Task C1 — UI duas marés (solo)

- **Dependências:** Fase B fechada (C mexe no overlay que A não toca além de textos)
- **Arquivos:** `dev.html`, `css/style.css`, `js/systems/spawn-theme.js`
- **Contexto:** `#scr-tide` tem um `h1#tide-title`, um `p#tide-desc`, um `#tide-go`. `offer` sorteia 1, `show`, rAF `rollCast`.
- **Fazer:**
  1. Markup: `#tide-opts` com 2 botões `.tide-opt` (título+desc). `#tide-go` começa disabled até selecionar. Não apagar kicker/biome/wait.
  2. `offer`: `roll` A, `roll` B com `avoidId` A e lastId. **Não** `rollCast`. `pending = [thA, thB]`. `showChoice`.
  3. Clique numa carta: `selected = theme`, highlight CSS, enable go.
  4. `confirm`: se não `selected`, return. Aí `current = selected`, `lastId = current.id`, **agora** `Spawner.rollCast(current, t0)` (guardar `t0` no offer), depois `finish`/hold como hoje.
  5. CSS: duas cartas lado a lado; no mobile (`max-width: 520px`) coluna.
- **Não fazer:** três opções; skip da maré.
- **Textos:** `Elige la marea` / `Escolha a maré`; botão continua `¡Vamos!` / já traduzido.
- **Aceite:** [ ] 2 temas diferentes; elenco só muda depois do Vamos; Escape/guard 0,6 s igual.
- **Validação:** começar run; minuto 0 overlay; escolher cada lado em runs distintas e ver elenco (`G.Enemies` / tipos na tela).

### Task C2 — Coop maré + cobertura

- **Dependências:** C1
- **Arquivos:** `js/systems/spawn-theme.js`, `js/net/coop.js` (se o switch `td` só chama `onEvent`, pode ficar só spawn-theme)
- **Fazer:**
  1. Host `broadcast(['td','offer', idA, idB])`. `onEvent`: se `ev[1]==='offer'`, `showChoice` sem botões clicáveis no convidado; waitEl `El anfitrión elige la marea` / `O anfitrião escolhe a maré`.
  2. Host ao confirmar: `broadcast(['td','apply', id])` então rollCast + hold.
  3. `ev[1]==='apply'`: `current = byId(ev[2])`, `show(current)`, convidado ainda precisa Vamos/hold.
  4. Fallback: `ev[1]` é id antigo → `applyRemote(ev[1])` como hoje.
  5. Cobertura 40%: no host `offer`, se `Math.random()<0.4` e `resist:${prim}` viable, essa é a carta A.
- **Aceite:** [ ] convidado não sorteia elenco diferente; host escolhe; 2 clientes confirmam como hoje.
- **Validação:** coop 2 jogadores no minuto 0 e no 4:00.

### Task C3 — Regras de bioma

- **Dependências:** nenhuma (paralelo C1, mas testar depois de C1 para ver a troca de mapa)
- **Arquivos:** `js/world/world.js`, `js/systems/spawner.js`
- **Fazer:** Bosque traps; Cueva 35% bag filtrada; Volcán hazard 14 s. Não nas arenas `biome >= G.Tiles.ARENA` (constante 3).
- **Não fazer:** mudar paletas; lava extra (já queima).
- **Aceite:** [ ] Bosque tem mais traps andando chunks novos; Cueva sai mais beam/zone/fan; Volcán telegrafa fogo no chão.
- **Validação:** `G.World.setBiome(0|1|2)` em `?dev` se não quebrar fade; senão esperar 4/8 min.

### Task C4 — Changelog/wiki/lang-pt Fase C

- **Dependências:** C1–C3
- **Arquivos:** `wiki.js` (Mareas + bioma se não houver bloco), `changelog.js`, `lang-pt.js`
- **Textos changelog:**
  - chg: `Al cambiar de mapa eliges entre dos mareas; el elenco se arma cuando confirmas.` / `On map change you pick between two tides; the cast is built when you confirm.` / `Ao mudar de mapa você escolhe entre duas marés; o elenco é montado quando você confirma.`
  - new: `Cada bioma cambia un poco el combate: más trampas en el bosque, más ataques a distancia en la cueva y zonas de fuego en el volcán.` / `Each biome changes combat a bit: more traps in the forest, more ranged attacks in the cave and fire zones in the volcano.` / `Cada bioma muda um pouco o combate: mais armadilhas no bosque, mais ataques à distância na caverna e zonas de fogo no vulcão.`
- **Wiki:** substituir “se sortea una marea” por escolha entre duas; uma linha por bioma.
- **Aceite:** [ ] PT; dry-run Discord.
- **Validação:** Novidades + Wiki Mecânica.

### Task R — Regressão (obrigatória no fim de cada fase que for a produção)

- **Dependências:** a fase que vai sair
- **Arquivos:** nenhum novo
- **Fazer:** roteiro da seção 7 na fase correspondente.
- **Não fazer:** refator extra se passar.
- **Aceite:** [ ] solo + (se possível) coop; PT/ES; mobile layout maré; `?dev`; PvP não mostra maré (`shouldOffer` já false em pvp — não regressar).

## 6. Critérios de aceite globais

- [ ] Fase A: campeões visíveis + 4 eventos de regra + Fácil 0,70 + Endless clima após 8 min na arena
- [ ] Fase B: sinergias gated + 5 itens + skip 70/30
- [ ] Fase C: 2 marés, rollCast depois do confirm, 3 regras de bioma
- [ ] Bordas: sem save, `?dev`, guest coop, PvP, Sentença, grieta (eventos/campeões/maré não reabrem dentro)
- [ ] PT-BR completo; ES/EN não quebrados
- [ ] Changelog só mudança visível; chave ES = frase inteira em `lang-pt.js`
- [ ] Sem texto de jogador hardcoded sem `G.T` / `G.I18n.pick` / `G.I18n.f`

## 7. Validação final (o implementador executa)

1. Servidor: se a porta 5599 já escuta, não levantar outro; senão `bash tools/dev_server.sh`.
2. URL: `http://127.0.0.1:5599/dev.html?dev`
3. Roteiro:
   - **Feliz A:** run Fácil, `debugChamp` nos 6 ids; `debugStart` nos 4 eventos; ver tickets vs memória; (Endless) só se conseguir chegar ou debug de Judgment.
   - **Borda A:** altar Ímã durante `nomag`; 3 campeões teto; thief não campeão.
   - **Feliz B:** build minas + carta sinergia; skip até sair identidade; baú item novo.
   - **Feliz C:** overlay 2 cartas no start e no 4:00; Bosque/Cueva/Volcán.
   - **Idioma:** Ajustes Português (padrão do projeto) e Espanhol no overlay da maré, banners de evento, Novidades, Wiki.
   - **Mobile:** overlay 2 cartas em viewport estreita (~390 px) se as DevTools permitirem.
4. `node tools/discord_patch_notes.js --dry-run --title "teste"` — JSON 100% PT-BR nas linhas novas; **não enviar**.
5. Não precisa `tools/build.js` até o dono pedir publish.

## 8. Ordem e tamanho

- Ordem: A1 → A2 → A3 (A4 paralelo a A1) → A5 → A6 → A7 → R(A) → B1 → B2 (B3/B4 paralelos a B1) → B5 → R(B) → C1 → C2 (C3 paralelo a C1) → C4 → R(C)
- Paralelo: A4 ∥ A1; B3 ∥ B1; B4 ∥ B1; C3 ∥ C1
- Estimativa: A1 M, A2 M, A3 S, A4 M, A5 S, A6 S, A7 S, B1 S, B2 M, B3 M, B4 S, B5 S, C1 M, C2 M, C3 M, C4 S, R S cada

## 9. Riscos e regressões

| Risco | Por que pode acontecer | Como o implementador evita / testa |
|-------|------------------------|-------------------------------------|
| Elenco da maré muda no overlay, não no Vamos | `offer` hoje dá `rollCast` no rAF | C1 **remove** esse rAF; só `confirm` chama `rollCast` |
| Convidado com HP de campeão dobrado | `makeChamp` no `addRemote` remultiplica | A3: remote só seta `champ` visual; HP já vem no `ne` |
| `nomag` permanente | `end` não reverte se a run vai à grieta/Sentença | `end` também em `reset()` de Events; `game` já chama `Events.reset` ao sair |
| Pressure + Coraza ainda imortal | hurtMul antes da reduction pode não bastar | pierce no campeão é o furo; não mexer cap |
| Ícone de item em branco na wiki | `Icons.html(it.id)` sem entrada | B3 clona mapa 12×12 |
| Opcode `td` quebra sessão mista | formato novo | fallback id cru |
| Volcán fogo na arena da grieta | biome index ≥ 3 | guardar `biome < Tiles.ARENA` |
| i18n misto no Discord | changelog sem frase em `lang-pt.js` | A7/B5/C4 na mesma entrega da feature |
| Coop eventos: guest sem magnet nerf | só host aplicava | A4 aplica no `onNet` `s` |

## 10. Decisões já tomadas

- Quatro eixos, ordem A (+D) → B → C; cada fase publicável sozinha.
- Eventos de regra **automáticos** (sem pacto Hades) nesta versão.
- Sem segundo slot de item; sinergias são bônus, não lock.
- Fácil tickets 0,70 não 0,55; sem nerf de STAB; cobertura é carta opt-in.
- Campeão `pierce` é o anti-tanque (pure no contato), não chefes do mapa inteiros.
- Maré: host escolhe no coop (não voto).
- Bioma só os 3 da run, não arenas de grieta.
- Ajudantes intocados.

Se no meio da Fase A o dono quiser só A em produção: parar após R(A), changelog só linhas A.

## 11. Prompt curto para o modelo implementador

Implemente o plano em `docs/plans/2026-10-25-dinamismo-variedade-balance.md` na ordem das tasks (A depois B depois C). Não saia do escopo da seção 3. Feche os critérios de aceite de cada task antes da próxima. Idioma do jogador: PT-BR (regra `idioma-pt-br`: chave ES no código, frase inteira em `js/data/lang-pt.js`). Não edite `index.html`. Não faça deploy nem commit a menos que eu peça. Servidor só na porta 5599 (`bash tools/dev_server.sh` se ainda não estiver no ar). URL de teste: `http://127.0.0.1:5599/dev.html?dev`.
