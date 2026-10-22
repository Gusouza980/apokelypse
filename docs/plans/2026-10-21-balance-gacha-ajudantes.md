---
name: Balance gacha ajudantes
overview: Balanceamento (gacha +50%, eficiência/XP dos ajudantes) e aba na pausa para ver stats e skills dos companheiros capturados na run.
todos:
  - id: t1-gacha-refund
    content: "T1: Atualizar REFUND +50% em js/systems/gacha.js"
    status: completed
  - id: t2-ally-eff
    content: "T2: allyEff 0.35 base + fallbacks em trainer.js, run-ally.js, buffs.js"
    status: completed
  - id: t3-ally-xp
    content: "T3: onPlayerXp — 3× amount se level < jogador, senão amount"
    status: completed
  - id: t5-pause-allies
    content: "T5: Aba Companheiros no scr-pause (dev.html, run-ui.js, CSS)"
    status: completed
  - id: t4-docs-i18n
    content: "T4: changelog.js, lang-pt.js, wiki.js (balance + pausa)"
    status: completed
isProject: false
---

# Plano: Gacha, ajudantes (balance) e ficha na pausa

- Data: 2026-10-21
- Pedido original: (1) +50% moedas em cópias repetidas no gacha; (2) eficiência base dos companheiros 35%, máx. 50% com treinador; (3) XP 3× do jogador até igualar nível, depois mesma XP por orb; (4) **no menu de pausa, ver detalhes dos companheiros (status, skills, etc.), com aba dedicada**.
- Resultado visível ao jogador: repetidos pagam mais; ajudantes mais fortes e XP catch-up; na pausa (solo, com ajudantes) dá para alternar entre **seu Pokémon** e **cada ajudante** com a mesma profundidade da ficha de movimentos/melhorias.
- Fora de escopo: cooperativo/PvP (ajudantes não existem), editar `index.html` à mão, deploy/Discord automático.

## 1. Contexto atual

**Gacha — repetidos**

- [`js/systems/gacha.js`](js/systems/gacha.js): `REFUND = { 1: 8, 2: 15, 3: 30, 4: 60, 5: 150 }`; repetido → `save.coins += refund`.

**Ajudantes — eficiência e XP**

- Eficiência: [`js/data/trainer.js`](js/data/trainer.js) `allyEff: 0.15 + L('ally') * 0.05`; [`js/entities/run-ally.js`](js/entities/run-ally.js) / [`js/systems/buffs.js`](js/systems/buffs.js) com fallback `0.15`.
- XP: [`js/systems/run-allies.js`](js/systems/run-allies.js) `onPlayerXp` → `amount * 0.4` por ajudante; [`js/game.js`](js/game.js) passa `raw * pl.xpMul`.

**Pausa — só o parceiro**

- Markup: [`dev.html`](dev.html) `#scr-pause` → `#pause-run` (stats), `#pause-slots` + `#pause-sheet` (movimentos/melhorias).
- Lógica: [`js/ui/run-ui.js`](js/ui/run-ui.js) — `showPause` → `renderPause()` → `paintRun(pl)`, slots do `G.Game.player`, `paintSheet(sheetEl, pl)` com `G.Moves.sheet(m, pl)`.
- In-game, ajudantes aparecem no canvas ([`js/ui/hud.js`](js/ui/hud.js) `drawAlliesPanel`: nome, nível, barra XP, ícones + tooltip hover/touch) — **não há equivalente na pausa**.
- Ajuda existente: [`css/style.css`](css/style.css) já tem `.tabs` (usar o mesmo padrão visual).

```mermaid
flowchart TB
  pause[scr-pause]
  pause --> tabPlayer[Aba Tu Pokémon]
  pause --> tabAllies[Aba Ayudantes]
  tabAllies --> pick[Ajudante 1 ou 2]
  pick --> runStats[pause-run stats]
  pick --> slots[pause-slots + pause-sheet]
```

## 2. Objetivo da mudança (regras exatas)

| Mudança | Antes | Depois |
|--------|--------|--------|
| Refund gacha (1–5★) | 8 / 15 / 30 / 60 / 150 | **12 / 23 / 45 / 90 / 225** |
| Eficiência ajudante | 15% … 30% | **35% … 50%** |
| XP ajudante (nível &lt; jogador) | 40% do `amount` | **`amount × 3`** |
| XP ajudante (nível ≥ jogador) | 40% do `amount` | **`amount × 1`** |
| Pausa | Só parceiro | Aba **Ayudantes** se `G.RunAllies.allies.length > 0` (solo) |

`amount` = `raw * pl.xpMul` por orb de XP.

## 3. O que não se deve fazer

- Não editar `index.html` à mão (só `dev.html`).
- Não duplicar todo `run-ui.js` — reutilizar `paintSheet` / estrutura de `renderPause` parametrizando a **unidade** (`Player` ou `RunAlly`).
- Não mostrar aba Ayudantes em coop/PvP ou sem ajudantes na run.
- Não mover lógica de combate; só UI de pausa.
- Demais itens iguais ao plano anterior (i18n ES como chave, etc.).

## 4. Arquivos que serão tocados

| Arquivo | Por quê | Task |
|---------|---------|------|
| [`js/systems/gacha.js`](js/systems/gacha.js) | REFUND +50% | T1 |
| [`js/data/trainer.js`](js/data/trainer.js), [`js/entities/run-ally.js`](js/entities/run-ally.js), [`js/systems/buffs.js`](js/systems/buffs.js) | Eficiência 35–50% | T2 |
| [`js/systems/run-allies.js`](js/systems/run-allies.js) | XP catch-up | T3 |
| [`dev.html`](dev.html) | Tabs + seletor de ajudante no `#scr-pause` | T5 |
| [`css/style.css`](css/style.css) | Estilo `.pause-tabs` / pills (reutilizar `.tabs` se couber) | T5 |
| [`js/ui/run-ui.js`](js/ui/run-ui.js) | Estado da aba, `paintAllyRun`, `renderPause` para ajudante | T5 |
| [`js/data/changelog.js`](js/data/changelog.js), [`js/data/lang-pt.js`](js/data/lang-pt.js), [`js/data/wiki.js`](js/data/wiki.js) | Novidades + wiki | T4 |

**Opcional mínimo:** [`js/game.js`](js/game.js) — se `pauseKey(i)` deve funcionar na aba ajudante (teclas 1–8 nos movimentos do ajudante selecionado); espelhar comportamento da aba do jogador.

## 5. Tasks

### Task T1 — Gacha: +50% moedas em repetidos

*(Igual ao plano anterior.)*

- **Arquivos:** `js/systems/gacha.js`
- **Fazer:** `REFUND` → `{ 1: 12, 2: 23, 3: 45, 4: 90, 5: 225 }`.
- **Aceite:** repetido 3★ = 45 moedas; shiny repetido 1★ = 36.

### Task T2 — Eficiência base 35% (máx. 50%)

*(Igual ao plano anterior.)*

- **Arquivos:** `trainer.js`, `run-ally.js`, `buffs.js`
- **Fazer:** `0.35 + L('ally') * 0.05`; fallbacks `0.35`.

### Task T3 — XP: 3× jogador até nível igual; depois 100%

*(Igual ao plano anterior.)*

- **Arquivos:** `run-allies.js` → `onPlayerXp`.

### Task T5 — Pausa: aba Companheiros (stats + skills)

- **Dependências:** nenhuma (pode implementar em paralelo a T1–T3; testar com ajudante capturado).
- **Arquivos:** `dev.html`, `css/style.css`, `js/ui/run-ui.js` (+ opcional `js/game.js` para `pauseKey`).

**HTML (`dev.html`, dentro de `.pause-box`, após `#pause-coop` e antes de `#pause-run`):**

1. `<div id="pause-tabs" class="tabs pause-tabs hidden">` com dois botões:
   - `data-tab="player"`: chave ES **`Tu Pokémon`** (ativo por padrão).
   - `data-tab="ally"`: chave ES **`Ayudantes`**.
2. `<div id="pause-ally-pick" class="pause-ally-pick hidden">` — pills **Ayudante 1** / **Ayudante 2** (só os slots ocupados; usar nome curto do Pokémon no label, ex. `Bulbasaur · 1`).

**Estado em `run-ui.js`:**

```javascript
let pauseTab = 'player';   // 'player' | 'ally'
let pauseAllyIx = 0;
let pauseFocus = null;     // existente; reset ao trocar aba/ajudante
```

**`showPause(coop)`:**

- Se `coop` ou `!G.RunAllies?.allies.length`: esconder `#pause-tabs` e `#pause-ally-pick`; forçar `pauseTab = 'player'`.
- Senão: mostrar tabs; `wirePauseTabs()` uma vez (onclick → trocar tab, `G.Audio.sfx('select')`, `renderPause()`).

**Refatorar `renderPause()`:**

1. Se `pauseTab === 'player'`: fluxo atual (`paintRun(pl)`, groups de `pl.dmgMoves` / `bufMoves` / `statLoad`, `paintSheet(el, pl)`).
2. Se `pauseTab === 'ally'`: `const a = G.RunAllies.allies[pauseAllyIx]`; se faltar, fallback para player.
   - Chamar **`paintAllyRun(a)`** (nova) no `#pause-run`.
   - Montar os mesmos três grupos (**Ataques**, **Potenciadores**, **Mejoras**) a partir de `a.dmgMoves`, `a.bufMoves`, `a.statLoad` / `a.maxDmg` etc.
   - `paintSheet(sheetEl, a)` — generalizar assinatura: segundo arg é **`pl` ou `RunAlly`** (ambos têm `dmgMoves`, `buffs`, `cdMul`, `level`, `statsTaken`, `masteryOn`…).

**`paintAllyRun(a)` — conteúdo sugerido (paridade útil, sem inventar stats que RunAlly não tem):**

- Cabeçalho implícito no grid: nome + **Nv. X** + barra/texto **XP** `a.xp / a.xpNext`.
- **Stats base** (via `G.U.playStats(a.mon, false, a.iv, false)` ou getters já em `a`): PS, Ataque, Defesa, At. Esp., Def. Esp., Velocidade (mesmo estilo `pause-base-cell` que `paintRun`).
- **Visión general:** Ataque físico/especial (`a.atkFor({ cat: 'physical'|'special' })`), Velocidad (`signedPct` em `a.spd` vs base), Recarga (`a.cdMul` / maestría se `a.masteryOn`), **Eficiencia** = `(G.Trainer.run?.allyEff ?? 0.35)` em % (deixa claro o multiplicador da run).
- Buffs ativos (`a.buffs`) como em `paintRun`.
- **Não** listar magnet/coins/mastery global do save do parceiro — só o que pertence ao ajudante.
- Se `a.traitId` e `G.Traits`: uma linha **Trait** (nome traduzido via `G.T` se existir chave).

**`paintSheet(el, unit)`:**

- Trocar `pl` por `unit` internamente; `G.Moves.sheet(m, unit)` já funciona para `RunAlly` (usa `cdMul`, `countAdd`, `radiusMul`, `statsTaken`).
- Manter DPS/daño total nos movimentos de dano (`m.dealt`) **se** o combate dos ajudantes incrementar `dealt` nos mesmos objetos de movimento; se estiver sempre 0, ainda mostrar recarga/desc/área (não bloquear a task por isso).

**Hint:** `#pause-loadout-hint` — mesma string ES **`Toca un movimiento o una mejora para verlo.`** (já traduzida em PT); ou chave nova **`Elige un ayudante y toca un movimiento o mejora.`** só na aba ally (+ `lang-pt.js`).

**CSS:** `.pause-tabs` margin-bottom; `.pause-ally-pick` flex gap; botão ativo `.gold` ou `.on` como `.pause-mv.sel`.

**Não fazer:**

- Nova tela/modal separada de `#scr-pause`.
- Puxar retrato sprite grande (opcional futuro); ícones de movimento bastam.
- Alterar `drawAlliesPanel` do HUD (continua na partida).

**Critérios de aceite:**

- [ ] Run solo com 1–2 ajudantes: pausa mostra abas **Tu Pokémon** / **Ayudantes**.
- [ ] Aba Ayudantes: seletor 1/2; `#pause-run` mostra stats; clicar movimento/melhoria preenche `#pause-sheet` com nome, descrição, recarga, etc.
- [ ] Coop ou zero ajudantes: só ficha do jogador (tabs hidden).
- [ ] PT-BR: labels das abas via `G.T(...)` / i18n.

**Validação:** `http://127.0.0.1:5599/dev.html?dev&pt` → capturar ajudante → Esc pausa → alternar abas e movimentos; mobile: toque nos botões.

### Task T4 — Changelog, i18n PT e wiki

- **Dependências:** T1–T3, T5
- **Arquivos:** `changelog.js`, `lang-pt.js`, `wiki.js`
- **Changelog ES (+ EN + lang-pt.js)** — quatro bullets, frase inteira:
  1. Gacha repetidos +50% (12, 23, 45, 90, 225).
  2. Eficiencia 35–50%.
  3. XP catch-up 3× / paridade.
  4. **`En pausa puedes ver los stats, movimientos y mejoras de tus ayudantes (pestaña Ayudantes).`**
- **Wiki (Ayudantes):** mencionar que a ficha completa também está na pausa, não só no painel lateral in-game.
- **lang-pt.js:** traduções das chaves novas (`Tu Pokémon`, `Ayudantes`, hint opcional, bullet changelog).

## 6. Critérios de aceite globais

- [ ] Balance T1–T3 + pausa T5 em run solo com ajudantes.
- [ ] Coop/PvP inalterados.
- [ ] Novidades PT-BR sem espanhol vazando nas linhas novas.

## 7. Riscos e notas

- **Layout:** `pause-box` já é largo (`min(920px)`); aba ally com muitos stats pode precisar scroll vertical — aceitável; não reduzir fonte global.
- **`paintSheet` generalizado:** testar evolução pendente do ajudante (`G.Evo.pending(a)`) se `evoInfo` usar `statsTaken` do unit.
- Gravar cópia final em [`docs/plans/2026-10-21-balance-gacha-ajudantes.md`](docs/plans/2026-10-21-balance-gacha-ajudantes.md) após implementação.

## 8. Ordem de implementação

T1 → T2 → T3 → **T5** → T4 → teste manual (gacha, XP catch-up, pausa com 2 ajudantes).
