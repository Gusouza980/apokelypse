# Plano: Traits de companheiros (ajudantes da run)

- Data: 2026-11-03
- Pedido original: Reformular companheiros — sem melhorias, só ataques e potencializadores; traits de companheiro com raridade que buffam o jogador; raridade do parceiro (comum 1 trait / incomum 2 / raro 3 / lendário 4) sorteada na captura, com chances bem raras no lendário; seta e contorno nos atordoados; todos os capturados entram na coleção no fim da run, mesmo os descartados; feedback de captura explícito, com efeito forte em traits/companheiros lendários. Ajudar a pensar a pool e as raridades.
- Resultado visível ao jogador: capturar um ajudante vira uma caçada — raridade + traits na cara, o parceiro certo muda a run (dano/resistência de tipo, Hydro Pump nas cartas, slots, shiny…), atordoados impossíveis de perder de vista, e recusar o time não perde o Pokémon da coleção.
- Fora de escopo: cooperativo/PvP (ajudantes já desligados); emblemas do jogador (`G.Traits` / `ptraitOwn`); melhorias permanentes de espécie no menu (`pupg`); eficiência 35–50% dos ataques do ajudante; chance de stun (1%) e de Pokébola (40%); capturar lendário de grieta; parceiro do menu (`save.partner`).

## 1. Contexto atual (como está hoje)

Dois conceitos no código — este plano mexe só no segundo:

- **Compañero / parceiro:** Pokémon com que se joga (`save.partner`). Não muda.
- **Ayudante / ajudante:** até 2 aliados capturados em solo (`G.RunAllies`). É isto.

Onde vive:

- [`js/systems/run-allies.js`](js/systems/run-allies.js) → `tryStun` (L41), `startCapture`/`drawCine`/`finishCapture`/`applyMeta`/`resolvePreview` (L227–361), `levelRandomSkill` (L395)
- [`js/entities/run-ally.js`](js/entities/run-ally.js) → `RunAlly` construtor aplica `G.Traits.apply(this, [meta.traitId])` (L92); `rollLoadout` sorteia ataques + potenciadores + **mejoras** (L99–107)
- [`js/ui/run-ui.js`](js/ui/run-ui.js) → `showAllyPreview` / `paintAllyRun` / `fillLoadout` (mostra Mejoras); `showOver` lista `allyCaptures` (L615)
- [`js/ui/hud.js`](js/ui/hud.js) → `drawAlliesPanel` (Ataques/Potenciadores/Mejoras, L327–344); `drawStunToasts` lista canto inferior direito (L350) — **sem seta, sem contorno**
- [`js/entities/enemy.js`](js/entities/enemy.js) → `draw` capturável: só pulso de escala (L850–860)
- [`js/data/traits.js`](js/data/traits.js) → emblemas de espécie (30% no gacha/captura). **Não** é o novo sistema
- [`js/ui/ally-capture-ui.js`](js/ui/ally-capture-ui.js) → stub vazio; a cine está em `drawCine`
- [`js/systems/events.js`](js/systems/events.js) → `edgeArrow` (L399) para reusar em atordoado fora da tela
- [`js/systems/rift.js`](js/systems/rift.js) → `drawLegCapture` raios dourados (L136–152) para copiar no lendário
- [`js/systems/region-boss.js`](js/systems/region-boss.js) → `drawOutlined` (L1466) padrão de contorno (8 offsets)

Fluxo atual:

1. Morte elegível → 1% `capturable`, 55 s, banner + lista HUD.
2. Perto + C/toque → cine Pokébola (40%).
3. Sucesso → `metaFromEnemy` (IV + emblema 30%) → `applyMeta` (espécie nova entra na hora; repetido vai a `pending`) → `#scr-ally-preview` (loadout com mejoras) → unir / deixar ir / substituir.
4. Recusar **não** desfaz `applyMeta`. Fim de run: `#over-allies` + Conservar IV.

O jogador não vê raridade de ajudante (não existe). Trait de emblema no ally é opcional e aplica no **aliado**, não no jogador.

## 2. Objetivo da mudança

### 2.1 Regras de raridade do ajudante (sorteio na captura)

Pesos somam 100. Lendário = 1 em 100 capturas.

- Común → 1 trait → peso 70 (70%)
- Inusual → 2 traits → peso 22 (22%)
- Raro → 3 traits → peso 7 (7%)
- Legendario → 4 traits → peso 1 (1%)

Com stun 1% × captura 40% = 0,4% das mortes viram captura. Companheiro lendário ≈ 0,004% das mortes elegíveis (~1 a cada 30–60 runs se o jogador caçar os atordoados). Traits sempre saem (não há o 30% dos emblemas).

Constante: `G.AllyTraits.ALLY_RARITY = ['Común', 'Inusual', 'Raro', 'Legendario']` (índices 0–3). Cores CSS já existentes: `r1` cinza, `r2` verde, `r3` azul, `r5` dourado (pular `r4` no companheiro).

### 2.2 Raridade de cada trait (independente do companheiro)

Mesmos nomes dos emblemas, pesos somam 100, lendária = 1% por slot:

- Común 60 · Inusual 25 · Raro 11 · Épico 3 · Legendario 1

Um comum **pode** nascer com trait lendária (1%). Um lendário tem 4 rolls → ~3,9% de ter pelo menos uma trait lendária. Isso deixa até o comum instigante.

Mesma família + mesmo alvo (tipo ou move) no mesmo ajudante: rerrolar. Duas famílias iguais com tipos diferentes: ok. Dois ajudantes: traits **somam**, com os caps já do jogador (`dmgReduce` 70%, etc.).

### 2.3 Pool de traits (buffam o JOGADOR, só enquanto o ajudante está no time)

Módulo novo `G.AllyTraits` em [`js/data/ally-traits.js`](js/data/ally-traits.js). **Não** reusar `G.Traits.apply` (ele **substitui** `pl.traitAtkType` e não tem unapply). Nomes com “Vínculo …” para não misturar com “Emblema …”.

Valores um pouco abaixo dos emblemas nos tiers baixos (captura sempre traz traits; 2 ajudantes somam). Lendárias iguais aos emblemas.

Famílias (id, min raridade, vals por raridade 0–4, nome ES, desc ES):

- `hp` min 0 — `[6, 10, 14, 22, 32]` — `Vínculo Vital {x}` — `+{x} de vida.`
- `atk` min 0 — `[0.03, 0.05, 0.08, 0.12, 0.18]` — `Vínculo del Puño {x}` — `+{x}% de daño.`
- `spd` min 0 — `[0.03, 0.04, 0.06, 0.09, 0.14]` — `Vínculo del Corredor {x}` — `+{x}% de velocidad.`
- `typeAtk` min 0 type — `[0.06, 0.10, 0.14, 0.20, 0.28]` — `Vínculo del {x} {x}` — `+{x}% de daño de tipo {x}.` (tipo uniforme em `G.U.TYPE_NAME`)
- `typeDef` min 0 type — iguais ao typeAtk — `Vínculo frente al {x} {x}` — `-{x}% de daño recibido de tipo {x}.`
- `cdr` min 1 — `[null, 0.03, 0.05, 0.08, 0.12]` — `Vínculo de los Reflejos {x}` — `-{x}% de recarga.`
- `area` min 1 — `[null, 0.05, 0.08, 0.13, 0.20]` — `Vínculo de la Onda {x}` — `+{x}% de área de ataque.`
- `xp` min 2 — `[null, null, 0.08, 0.12, 0.18]` — `Vínculo del Aprendiz {x}` — `+{x}% de experiencia.`
- `coins` min 2 — `[null, null, 0.08, 0.12, 0.18]` — `Vínculo de la Fortuna {x}` — `+{x}% de Pokémonedas.`
- `dr` min 2 — `[null, null, 0.03, 0.05, 0.08]` — `Vínculo de la Coraza {x}` — `+{x}% de reducción de daño.`
- `learn` min 2 move — `[null, null, 1, 1, 1]` — `Tutor: {x}` — `Puedes aprender {x} al subir de nivel.`
- `crit` min 3 — `[null, null, null, 0.04, 0.07]` — `Vínculo Crítico {x}` — `+{x}% de críticos.`
- `double` min 3 — `[null, null, null, 0.04, 0.08]` — `Vínculo Doble {x}` — `+{x}% de elegir dos cartas.`
- `slotDmg` min 4 — `[null, null, null, null, 1]` — `Vínculo del Arsenal` — `+1 hueco de ataque.`
- `slotBuf` min 4 — `[null, null, null, null, 1]` — `Vínculo del Aura` — `+1 hueco de potenciador.`
- `slotStat` min 4 — `[null, null, null, null, 1]` — `Vínculo del Saco` — `+1 hueco de mejora.`
- `shots` min 4 — `[null, null, null, null, 1]` — `Vínculo de la Andanada` — `+1 proyectil.`
- `orbit` min 4 — `[null, null, null, null, 1]` — `Vínculo Orbital` — `+1 orbe en ataques que giran.`
- `shiny` min 4 — `[null, null, null, null, 0.2/4096]` — `Vínculo Brillante` — `+0,2/4096 de shiny salvaje.`

**Tutor (`learn`):** o movimento sai do `G.Moves.poolFor(ally.mon)` (ataques, `kind !== 'buff'`), excluindo o que já está em `G.Moves.poolFor(player.mon)` e moves já tutoreados. É o caso Charizard + Hidrobomba. ID: `learn:hydro-pump:2`. Se o pool extra estiver vazio, rerrolar a família. Peso extra `w: 2` em Raro/Épico para o tutor aparecer um pouco mais que um stat aleatório (é o gancho da caçada).

**Órbita:** campo novo `pl.orbitAdd`. Em [`js/systems/combat.js`](js/systems/combat.js) `shots()`: se `m.kind === 'orbit'`, somar `pl.orbitAdd`. Não usar só `countAdd` (senão Andanada e Órbita viram a mesma coisa).

**Apply / unapply:** `G.AllyTraits.apply(pl, ids, +1)` e `apply(pl, ids, -1)`. Multiplicativos: `*= (1+v)` / `/= (1+v)`. Aditivos: `+= sign * v`. `typeAtk`/`typeDef`: **somar** em `pl.traitAtkType` / `pl.traitDefType` (não substituir). `learn`: `pl.allyLearnMoves` Set add/delete. `shiny`/`double`: `G.Trainer.run`. Chamar apply em `spawnReady`; unapply em `resolvePreview` quando der `splice` no substituto. Recusar preview: nunca aplica.

**Emblema de espécie (30%):** manter `G.Traits.roll()` na captura só como drop de coleção (chip pequeno “Emblema”). **Não** aplicar no ajudante (`apagar` `G.Traits.apply(this, [meta.traitId])` no construtor). A festa visual é raridade + vínculos.

**Loadout do ajudante:** `rollLoadout` só ataques + potenciadores. `levelRandomSkill` só sobe move existente (tirar branch `stat` / `takeStat`). HUD/pausa/preview: coluna Mejoras some; entra bloco de vínculos.

### 2.4 Atordoados visíveis

- Contorno verde `#7dffb0` no sprite (padrão `drawOutlined` de [`region-boss.js`](js/systems/region-boss.js) L1466, 8 offsets, pulso de alpha).
- Seta no mundo acima da cabeça (sempre, não só quando perto).
- Fora da tela: `G.Events.edgeArrow(ctx, w, h, cam, e.x, e.y, '#7dffb0', nome, F)` em `hud.js` (ou `drawHud` de allies).
- Manter lista inferior direita e prompt C quando perto.

### 2.5 Coleção no fim, inclusive descartado

Hoje espécie nova já entra em `applyMeta` **antes** do preview. Manter isso (crash-safe). Mudança: UI do fim deixa explícito que **toda** captura bem-sucedida (unir, deixar ir, ou não substituir) está em `runCaught`.

- `runCaught` ganha `kept` (entrou no time em algum momento) e `allyRarity`.
- Card: `Nuevo` / `repetido` + `en el equipo` / `liberado` + Conservar IV se repetido.
- Shiny capturado com sucesso: chamar `G.onShinyCaught` em `applyMeta` se `meta.shiny` (hoje o campo existe e não é usado no sucesso).

### 2.6 Feedback de captura

Rolar meta (raridade + traits + IV + emblema) quando a cine passa a `result` com sucesso, guardar em `cine.meta`.

1. Canvas `result` (~0,7 s): “¡Has capturado a {x}!” + selo de raridade. Se ajudante lendário: raios dourados iguais a `rift.js` L136–152, `shadowColor #ffd76a`, SFX `legend`. Se alguma trait for lendária: segundo pulso dourado / texto `¡Vínculo legendario!`.
2. “¡Vamos!” abre `#scr-ally-preview` com `#ap-reveal` no topo: sprite, selo, chips de vínculo (`trait-chip rN`) entrando em stagger 220 ms; chip `r5` com pulse CSS; se raridade 3 ou trait r=4, classe `ally-reveal-leg` (raios CSS).
3. Abaixo: ataques + potenciadores (sem mejoras) + unir / deixar ir.

Não revelar raridade **antes** da captura (o atordoado não mostra o quão bom é).

### 2.7 Idioma

Chaves em espanhol no JS/HTML; frase inteira em [`js/data/lang-pt.js`](js/data/lang-pt.js) na mesma entrega; EN em [`js/data/lang-en.js`](js/data/lang-en.js) e changelog. Nunca PT-BR como string-fonte.

## 3. O que não se deve fazer

- Não editar `index.html` à mão (só `dev.html`; `index.html` sai de `tools/build.js`).
- Não colocar PT-BR como string-fonte no JS/HTML.
- Não enviar Discord.
- Não mexer em Firebase Identity Platform, Cloudflare pago, `updater.js`, `version.json` à mão.
- Não refatorar `G.Traits` / gacha / maestria / `pupg`.
- Não aplicar vínculos com `G.Traits.apply` no player (quebra type maps e não desfaz).
- Não persistir vínculos no save (são só da run).
- Não mostrar raridade no atordoado antes da Pokébola.
- Não ligar ajudantes no coop.
- Não alterar STUN_CHANCE / CAPTURE_CHANCE / MAX=2 / allyEff.
- Não auto-sobrescrever IVs de repetido (Continua Conservar).
- Não commitar/deployar salvo o dono pedir.

## 4. Arquivos que serão tocados

- [`js/data/ally-traits.js`](js/data/ally-traits.js) (novo) — pool, roll, apply/unapply, chips — T1
- [`dev.html`](dev.html) — `<script>` + markup `#ap-reveal` — T1, T4
- [`js/systems/run-allies.js`](js/systems/run-allies.js) — roll raridade, cine, apply/unapply, runCaught — T2, T4, T7
- [`js/entities/run-ally.js`](js/entities/run-ally.js) — sem mejoras, campos `allyRarity` / `allyTraits` — T2
- [`js/systems/levelup.js`](js/systems/levelup.js) — pool + `pl.allyLearnMoves` — T3
- [`js/systems/combat.js`](js/systems/combat.js) — `orbitAdd` em `shots()` — T3
- [`js/ui/ally-capture-ui.js`](js/ui/ally-capture-ui.js) — reveal HTML — T4
- [`css/style.css`](css/style.css) — reveal, pulse lendário, selo — T4
- [`js/ui/run-ui.js`](js/ui/run-ui.js) — preview/pausa/over — T5, T7
- [`js/ui/hud.js`](js/ui/hud.js) — card sem mejoras + setas — T5, T6
- [`js/entities/enemy.js`](js/entities/enemy.js) — contorno + seta mundo — T6
- [`js/data/wiki.js`](js/data/wiki.js) — texto Ayudantes — T8
- [`js/data/lang-pt.js`](js/data/lang-pt.js), [`js/data/lang-en.js`](js/data/lang-en.js), [`js/data/changelog.js`](js/data/changelog.js) — T9

Não tocar: `index.html`, `traits.js` (só deixar de `apply` no ally), `gacha.js`, `db.js` schema, `updater.js`, `rift.js` (só copiar o padrão visual), Firebase.

O plano completo deve ser gravado em [`docs/plans/2026-11-03-traits-companheiros.md`](docs/plans/2026-11-03-traits-companheiros.md) na primeira task de implementação (o modo Plan não escreve o ficheiro).

## 5. Tasks (ordem de implementação)

### Task T0 — Gravar o plano no repo

- **Dependências:** nenhuma
- **Arquivos:** `docs/plans/2026-11-03-traits-companheiros.md`
- **Fazer:** copiar este plano para o ficheiro (formato do template).
- **Não fazer:** mudar regras ou pool.
- **Aceite:** ficheiro existe e um modelo fraco consegue implementar só com ele.
- **Validação:** abrir o markdown; secções 1–11 presentes.

### Task T1 — Módulo `G.AllyTraits`

- **Dependências:** T0
- **Arquivos:** `js/data/ally-traits.js` (criar), `dev.html` (script **depois** de `js/data/traits.js` e **antes** de `run-ally.js`)
- **Contexto:** copiar o formato de [`js/data/traits.js`](js/data/traits.js): `FAM`, `parse`, `pickRarity`, `name`/`desc` com `G.I18n.t` / `G.I18n.f`, `chipHtml` com `trait-chip r${r+1}`. IDs: `fam:r`, `fam:type:r`, `learn:moveId:r`.
- **Fazer:**
  1. Constantes da secção 2.1–2.3.
  2. `rollAllyRarity()` → `{ r, nTraits }`.
  3. `rollTrait(r, ctx)` — `ctx = { allyMon, playerMon, usedIds }`; famílias com `min<=r` e `vals[r]!=null`; peso `w` (learn=2).
  4. `rollLoad(allyMon, playerMon, allyR)` → array de ids, sem duplicar família+alvo.
  5. `apply(pl, ids, sign)` (+1/−1) como na 2.3.
  6. `debugForce({ allyR, ids })` se `?dev` (consome uma vez, como `G.Traits` `forceId`).
  7. Export: `rollAllyRarity`, `rollLoad`, `parse`, `name`, `desc`, `apply`, `chipHtml`, `bindChip`, `ALLY_RARITY`, `rarityName`, `debugForce`.
- **Não fazer:** gravar no save; chamar `G.Traits.apply`.
- **Aceite:**
  - [ ] `rollAllyRarity` em 10000 rolls: Común ~70%, Legendario ~1% (±0,4 pp)
  - [ ] Lendário sempre 4 traits; comum 1
  - [ ] `learn` nunca devolve move já no pool do player
  - [ ] Script carrega sem erro em `dev.html?dev`
- **Validação:** consola `http://127.0.0.1:5599/dev.html?dev` — `G.AllyTraits.rollAllyRarity()`, `G.AllyTraits.rollLoad(G.DEX_BY[9], G.DEX_BY[6], 3)` (Blastoise + Charizard, 4 traits).

### Task T2 — Captura: raridade, traits no player, sem mejoras

- **Dependências:** T1
- **Arquivos:** `js/systems/run-allies.js`, `js/entities/run-ally.js`
- **Contexto:** `metaFromEnemy` hoje (L299–307) só IV + emblema. `RunAlly.rollLoadout` (L99) pega `G.LevelUp.STATS`. Construtor L92 aplica emblema no ally.
- **Fazer:**
  1. `metaFromEnemy`: além de IV/emblema, `allyRarity = G.AllyTraits.rollAllyRarity()`, `allyTraits = G.AllyTraits.rollLoad(...)`. Player = `G.Game.player`.
  2. Rolagem no instante em que a cine vai a `result` com sucesso; `cine.meta = meta` (a T4 usa isto). `finishCapture` reutiliza `cine.meta`, não rola de novo.
  3. `RunAlly`: `this.allyRarity`, `this.allyTraits`; **apagar** `G.Traits.apply(this, [meta.traitId])`.
  4. `rollLoadout`: só `dmgPool`/`bufPool`. Não chamar `takeStat`.
  5. `levelRandomSkill`: só branch `move`. Se não houver upgrade, return.
  6. `spawnReady`: `G.AllyTraits.apply(pl, a.allyTraits, +1)`.
  7. Antes de `allies.splice(idx, 1)`: `apply(pl, old.allyTraits, -1)`.
  8. `applyMeta` / `runCaught` incluem `allyRarity`, `allyTraits`, `kept: false` (T7 marca `kept`).
- **Não fazer:** mudar stun/capture chance; persistir traits.
- **Aceite:**
  - [ ] Ajudante novo sem `statLoad`
  - [ ] Unir aplica buffs no player (ex. atkMul sobe); deixar ir não aplica
  - [ ] Substituir desfaz o antigo e aplica o novo
  - [ ] Emblema 30% continua no save, não no combate do ally
- **Validação:** `?dev` → `G.RunAllies.DEBUG = 1` (ou `debugStunNext(1)`), matar selvagem, capturar, unir, olhar `G.Game.player.atkMul` / `allyLearnMoves`; recusar outro e confirmar que não muda.

### Task T3 — Tutor no level-up + órbita

- **Dependências:** T2
- **Arquivos:** `js/systems/levelup.js`, `js/systems/combat.js`
- **Contexto:** `candidates` L93 usa só `G.Moves.poolFor(pl.mon)`. `shots()` L103–107 usa `countAdd` também em orbit.
- **Fazer:**
  1. Em `candidates`, unir `poolFor` com `[...(pl.allyLearnMoves || [])]`, sem duplicar, sem `hasMove` / `banned`.
  2. Em `shots()`: `extra = countAdd + (m.kind==='orbit' ? (pl.orbitAdd|0) : 0)`.
- **Não fazer:** mudar pesos das outras cartas; dar o move de graça (só passa a **poder** sair).
- **Aceite:**
  - [ ] Com vínculo Tutor Hidrobomba e Charizard, Hidrobomba pode sair nas 3 cartas
  - [ ] Sem o vínculo, não sai
  - [ ] `orbitAdd` só aumenta orbes, não projéteis de outros kinds
- **Validação:** `?dev`, forçar trait `learn:hydro-pump:2` via `debugForce`, unir, subir nível até a carta aparecer. Forçar `orbit:4` com um move orbit e contar orbes.

### Task T4 — Animação de captura (raridade + traits)

- **Dependências:** T2
- **Arquivos:** `js/systems/run-allies.js` (`drawCine`), `js/ui/ally-capture-ui.js`, `css/style.css`, `dev.html` (`#scr-ally-preview`)
- **Contexto:** `drawCine` L149–225 só mostra nome. Raios lendários: `rift.js` L136–152. Chips: `G.AllyTraits.chipHtml` + `G.Traits.bindChip` padrão.
- **Fazer:**
  1. `result` sucesso: selo `G.AllyTraits.rarityName(cine.meta.allyRarity.r)` na cor `r1/r2/r3/r5`. Lendário: raios + glow dourado + `G.Audio.sfx('legend')` (já toca em `finishCapture`; mover para este beat se duplicar). Trait r=4: linha `¡Vínculo legendario!` em `#ffe7a0`.
  2. Em `dev.html`, dentro de `#scr-ally-preview`, **antes** de `#ap-run`:

```html
<div id="ap-reveal" class="ally-reveal"></div>
```

  3. `G.AllyCaptureUI.mountReveal(el, meta, ally)` preenche sprite (`G.UI.spriteCanvas`), selo, chips em stagger (`animation-delay: i*220ms`). Classe `ally-reveal-leg` se `allyRarity.r===3` ou alguma trait `r===4`.
  4. CSS: `@keyframes ally-chip-in`, `@keyframes ally-gold-pulse` no `.trait-chip.r5`, raios em `.ally-reveal-leg` (pseudo-elementos ou 10 spans, dourado `#ffd76a`). Selo `.ally-rarity.r1`…`.r5`.
  5. `showAllyPreview` chama `mountReveal`. Falha da Pokébola: cine vermelha atual, sem reveal.
- **Não fazer:** partículas WebGL; revelar no atordoado.
- **Textos:**
  - ES `¡Vínculo legendario!` / PT `Vínculo lendário!`
  - ES `Ayudante {x}` / PT `Ajudante {x}` (selo; `{x}` = Común/Inusual/Raro/Legendario já traduzidos)
- **Aceite:**
  - [ ] Comum: selo cinza, 1 chip, sem raios
  - [ ] Lendário: raios + 4 chips; impossível não ver que é especial
  - [ ] Trait r5 pulsa dourado
  - [ ] PT-BR sem espanhol neste fluxo
- **Validação:** forçar `debugForce({ allyR: 3 })` e um roll comum; gravar os dois caminhos. Mobile: chips não saem da caixa.

### Task T5 — HUD, pausa e preview sem mejoras

- **Dependências:** T2, T4
- **Arquivos:** `js/ui/hud.js`, `js/ui/run-ui.js`, `dev.html` (subs da preview)
- **Fazer:**
  1. `drawAlliesPanel`: remover bloco Mejoras; `cardH` ~118. Linha “Vínculos” com até 4 marcas coloridas (círculo `rN`) ou ícones; tooltip no hover já existente (`allyHits`).
  2. `paintAllyRun`: em vez de célula Trait emblema, lista `G.AllyTraits.name` de `a.allyTraits` + raridade do ajudante.
  3. `fillLoadout` / `renderPause` grupos do **ally**: só Ataques e Potenciadores (player na pausa **mantém** Mejoras).
  4. Subs: `Mira sus ataques y decide.` → `Mira sus ataques, potenciadores y vínculos y decide.`; `Toca un movimiento o una mejora para verlo.` no preview do ally → `Toca un movimiento para verlo.`
- **Não fazer:** mudar HUD do player; esconder traits no mobile (ícone do ally fica; detalhe na pausa).
- **Aceite:**
  - [ ] Zero “Mejoras” no card/pausa/preview do ajudante
  - [ ] Player na pausa ainda vê Mejoras
  - [ ] Vínculos visíveis no desktop e na ficha
- **Validação:** desktop + viewport estreito (toque). Pausa aba Ayudantes e aba do player.

### Task T6 — Seta e contorno nos atordoados

- **Dependências:** nenhuma (pode paralelo a T1–T5)
- **Arquivos:** `js/entities/enemy.js`, `js/ui/hud.js` (ou `run-allies.js` se a seta mundo ficar no `drawPrompt`)
- **Contexto:** `enemy.draw` L850; `Events.edgeArrow` L399; lista HUD L350.
- **Fazer:**
  1. Se `this.capturable`: antes do sprite, 8 draws offset 2–3 px, cor `#7dffb0`, alpha `0.45 + 0.25*sin(t)`. Depois o sprite (pulso atual mantém).
  2. Seta mundo: triângulo a `y - bodyH - 36`, bob, cor `#7dffb0` (pode viver em `drawPrompt` sempre que `e.capturable`, não só `near`).
  3. Off-screen: para cada `EnemyMgr` capturável, `G.Events.edgeArrow(..., '#7dffb0', e.name, F)`.
  4. Coop: não desenhar (já `eligible`/`drawStunToasts` saem se coop).
- **Não fazer:** seta em corpse normal; mudar câmera.
- **Aceite:**
  - [ ] Na tela: contorno + seta por cima
  - [ ] Fora da tela: seta na borda com nome
  - [ ] Lista + prompt C continuam
- **Validação:** `DEBUG=1`, matar 2, um na tela e um longe; coop não mostra.

### Task T7 — Fim de run: todos os capturados

- **Dependências:** T2
- **Arquivos:** `js/systems/run-allies.js`, `js/ui/run-ui.js`
- **Fazer:**
  1. `resolvePreview`: se `idx >= 0`, `runCaught` desse meta `kept = true`. Decline deixa `kept: false`.
  2. `showOver`: cada card mostra `¡nuevo!` / `repetido`, `en el equipo` / `liberado`, raridade, Conservar se pendente.
  3. `applyMeta`: se `meta.shiny` e `G.onShinyCaught`, registrar shiny (objeto mínimo `{ dex, shiny: true }` no formato que `showOver` já usa em `r.caught`).
- **Não fazer:** grant atrasado (espécie nova continua imediata); auto-Conservar IV.
- **Textos:** ES `en el equipo` / `liberado` → PT `no time` / `liberado`.
- **Aceite:**
  - [ ] Deixar ir um novo: aparece no over como liberado + está no Dex
  - [ ] Unir: `en el equipo`
  - [ ] Repetido liberado: Conservar ainda funciona
- **Validação:** capturar novo e recusar; acabar run; Dex + over. Repetido + Conservar.

### Task T8 — Wiki

- **Dependências:** T2 (texto final)
- **Arquivos:** `js/data/wiki.js` bloco `Ayudantes en la run` (~L204–213)
- **Fazer:** reescrever os 3 parágrafos ES+EN: sem mejoras aleatórias; raridade 70/22/7/1 e 1–4 vínculos no jogador; tutor; atordoado com seta/contorno; coleção mesmo se liberar. PT-BR via frase inteira em `lang-pt.js` (T9).
- **Não fazer:** wiki de emblemas / coop.
- **Aceite:** Ajuda → Ayudantes descreve o sistema novo; EN também.

### Task T9 — i18n + changelog

- **Dependências:** T4, T5, T7, T8 (strings finais)
- **Arquivos:** `js/data/lang-pt.js`, `js/data/lang-en.js`, `js/data/changelog.js` (bloco `2026-11-03` já existe — **acrescentar** `new`/`chg`, não criar outra data se ainda for 3/11; se o implementador trabalhar noutro dia, usar a data do dia)
- **Textos (frase inteira):**

Vínculos (nome + desc de cada família da 2.3), selo, cine, preview, over, wiki.

Changelog ES / EN / PT (PT só em lang-pt, chave = ES):

- new ES: `Los ayudantes de la run ya no traen mejoras: salen con rareza (común a legendario) y vínculos que te buffean mientras luchan a tu lado.`
- new EN: `Run helpers no longer roll stat upgrades: they come with a rarity (common to legendary) and bonds that buff you while they fight beside you.`
- new PT: `Os ajudantes da run já não trazem melhorias: saem com raridade (comum a lendário) e vínculos que te buffam enquanto lutam ao teu lado.`
- new ES: `Un ayudante común trae 1 vínculo; inusual 2; raro 3; legendario 4. Los vínculos legendarios y los ayudantes legendarios son muy raros.`
- new ES: `Algunos vínculos enseñan un ataque de su especie (puede salir en tus cartas de nivel), suben daño o resistencia de un tipo, huecos, área, proyectiles u orbes.`
- chg ES: `Los salvajes aturdidos llevan un contorno y una flecha (también fuera de pantalla) para que no se te escapen.`
- chg ES: `Todo Pokémon que captures en la run entra en tu colección al acabar, aunque lo hayas dejado ir.`

(Completar EN + PT frase inteira iguais em sentido.)

- **Não fazer:** Discord real; PT como chave.
- **Aceite:**
  - [ ] Ajustes PT: zero espanhol no fluxo captura/pausa/over/wiki
  - [ ] ES e EN não quebram
  - [ ] `node tools/discord_patch_notes.js --dry-run --title "Ajudantes com vínculos"` JSON 100% PT-BR (não enviar)
- **Validação:** `?pt&dev`, `?en&dev`; dry-run.

### Task T10 — Regressão e QA

- **Dependências:** T1–T9
- **Arquivos:** só se achar bug
- **Fazer:** roteiro da secção 7. Corrigir regressões (coop, emblemas, IVs, shiny escape).
- **Não fazer:** scope creep.
- **Aceite:** checklist global (secção 6) marcado.
- **Validação:** secção 7.

## 6. Critérios de aceite globais

- [ ] Captura feliz: cine raridade → reveal traits → unir → player buffado; ally só ataca/buffa
- [ ] Deixar ir: coleção ok, sem buff, card “liberado” no over
- [ ] 2 ajudantes: traits somam; substituir desfaz o antigo
- [ ] Tutor aparece nas cartas só com o vínculo
- [ ] Atordoado: contorno + seta on/off-screen
- [ ] Lendário (ally ou trait) tem VFX dourado óbvio
- [ ] PT-BR completo; ES/EN ok; changelog no dia
- [ ] Coop sem setas/captura; emblemas/gacha iguais
- [ ] Sem PT hardcoded; sem `index.html` manual

## 7. Validação final (o implementador executa)

1. Porta 5599: se já escuta, não subir outra; senão `bash tools/dev_server.sh`.
2. URL: `http://127.0.0.1:5599/dev.html?dev`
3. Roteiro:
   - Consola: `G.RunAllies.debugStunNext(3)`; `G.AllyTraits.debugForce({ allyR: 0 })`; matar; capturar comum; ver 1 chip; unir; card sem Mejoras; pausa com vínculos.
   - `debugForce({ allyR: 3 })`; capturar; raios + 4 chips; unir.
   - `debugForce` com `ids: ['learn:hydro-pump:2']` e player Charizard; level-up até Hidrobomba.
   - Capturar e **Dejarlo ir**; acabar run (morrer ou quit); over “liberado”; Dex tem a espécie se era nova.
   - Atordoado: longe (seta borda) e perto (contorno + seta + C).
   - Ajustes → Português: captura/pausa/over/Ajuda. Espanhol e English: sem chave crua óbvia.
   - `?dev` coop rápido: sem stun/seta.
4. `node tools/discord_patch_notes.js --dry-run --title "Ajudantes com vínculos"` — JSON PT-BR, não enviar.
5. Sem `tools/build.js` neste plano.

## 8. Ordem e tamanho

Ordem: T0 → T1 → T2 → T3 e T4 em paralelo após T2 → T5 após T4 → T6 paralelo desde T0 → T7 após T2 → T8 após T2 → T9 no fim dos textos → T10.

- T0 S · T1 M · T2 M · T3 S · T4 L · T5 M · T6 S · T7 S · T8 S · T9 M · T10 M

## 9. Riscos e regressões

- Apply sem unapply / `G.Traits.apply` no player: type maps do emblema somem; buffs ficam ao substituir. Mitigar: só `AllyTraits.apply` ±1; teste substituir.
- `learn` no pool do próprio player: carta inútil. Filtrar `poolFor(player)`.
- Dois overlay (cine + preview): travar input. `Game.setCapture(true)` até fechar preview (já é assim).
- Card HUD menor no mobile: só ícone (já); pausa tem o detalhe.
- Shiny atordoado que escapa: `release` / falha já chamam `onShinyCaught`; sucesso agora também. Não duplicar no escape.
- i18n: nome `Vínculo del {x} {x}` precisa de `G.I18n.f` com tipo + raridade, igual `Emblema del {x} {x}`.
- Wiki/changelog sem PT: Discord e Novidades vazam ES. T9 obrigatória.
- Balance: 2 lendários = 8 vínculos. Caps atuais + 1% de lendário. Se quebrar, baixar vals, não a regra 1–4.

## 10. Decisões já tomadas

- Ajudantes da run, não o parceiro do menu.
- Sistema novo `G.AllyTraits` (não misturar com emblemas).
- Emblema 30% na captura **fica** como drop de coleção, sem aplicar no ally; a festa é o vínculo.
- Raridade do ally 70/22/7/1; trait 60/25/11/3/1; rolls independentes.
- Tutor sai do pool da **espécie do ajudante**, não de uma lista global.
- Traits só enquanto está no time; 2 ajudantes somam.
- Grant de espécie nova continua **na captura** (não no fim); o fim só deixa o “liberado” explícito.
- IVs de repetido: Conservar manual (não overwrite).
- Órbita = `orbitAdd`, não `countAdd`.
- Raridade escondida até a Pokébola fechar.

Aberto só para o dono se quiser tunar **antes** de implementar (não bloqueia): pesos 70/22/7/1 e os vals da 2.3. Recomendação: começar com estes números.

## 11. Prompt curto para o modelo implementador

Implemente o plano em `docs/plans/2026-11-03-traits-companheiros.md` na ordem das tasks (grave o ficheiro na T0 se ainda não existir). Não saia do escopo da secção 3. Feche os critérios de aceite de cada task antes da próxima. Idioma do jogador: PT-BR (regra `idioma-pt-br`; chave ES + `lang-pt.js` na mesma alteração). Use `G.AllyTraits`, nunca `G.Traits.apply` no player para vínculos. Servidor só na 5599 (`bash tools/dev_server.sh`). Não faça deploy nem commit a menos que eu peça.
