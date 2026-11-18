# Redesign da run — propostas (identidade Shell C)

> **Decisão (2026-10-26):** **R1 — Run Dock** como primeira entrega, **roubando peças da R2** numa fase posterior (topbar DOM só para meta/clima/boss, depois de playtest mobile). Preview interativo: [`tools/run-ui-preview.html`](../../tools/run-ui-preview.html). Plano de implementação: [`2026-10-26-run-ui-implementacao.md`](2026-10-26-run-ui-implementacao.md).

**Status:** propostas + mockups. Não é implementação da HUD no jogo.

**Escopo desta fase:** escolha de direção visual, documento, preview C1–C4 e plano executável. A run **não** ganha `#shell-nav`; continuidade = tokens e componentes do Shell C.

**Referências de código hoje**

| Área | Onde | Notas |
|------|------|--------|
| HUD in-run (canvas) | [`js/ui/hud.js`](../../js/ui/hud.js) `draw()` | XP topo 7px; relógio 26px centro; barra de slots inferior (`Objeto` / `Ataques` / `Potenciadores` / `Mejoras`); aliados coluna esquerda ~204×152px; boss ~420px @ y=70 |
| Pausa / loadout | [`js/ui/run-ui.js`](../../js/ui/run-ui.js) `renderPause()` | DOM: `#scr-pause`, grid stats 6 colunas, `#pause-slots` + `#pause-sheet` (280px) |
| Level up | [`js/ui/run-ui.js`](../../js/ui/run-ui.js) + `#scr-levelup` em [`dev.html`](../../dev.html) | `.box` ~560px, `.cards`, reroll/ban/skip, modos `replace` / vitamina |
| Identidade menu | [`css/shell.css`](../../css/shell.css), [`docs/design/shell-ui-identidade.md`](../design/shell-ui-identidade.md) | **Exceção explícita:** pausa, level up e fim de run permanecem overlay — não há `#app-shell` na run (`G.UI.chrome(false)` em [`js/game.js`](../../js/game.js)) |

```mermaid
flowchart TB
  subgraph canvas [Canvas game]
    World[Mundo + entidades]
    HudDraw[G.HUD.draw]
  end
  subgraph dom [Overlays DOM]
    Pause[scr-pause]
    Level[scr-levelup]
    Bond[scr-bond / item / tide / ally]
    Over[scr-over]
  end
  World --> HudDraw
  GameState --> Pause
  GameState --> Level
  GameState --> Bond
  GameState --> Over
```

---

## Diagnóstico (por que mexer agora)

1. **Dois “mundos” visuais:** menu shell (painéis `--shell-elev-*`, tipografia 13–14px UI sans, bordas 2px) vs run (HUD canvas com fontes 9–13px, painéis semi-transparentes genéricos) vs modais `.box` PMD clássico na pausa/level up.
2. **Informação densa no centro-topo:** relógio 26px + linha única longa (`DIFICULTAD · BIOMA · DERROTADOS · MONEDAS`) compete com barra de boss, HYPER, grieta/PvP ([`hud.js`](../../js/ui/hud.js) ~461–634).
3. **Barra de ataques encolhe cedo:** 8+ slots → ícones 36–28px; rótulos de grupo 9px; difícil ler cooldown/nível em mobile ([`barLayout`](../../js/ui/hud.js) ~850–868).
4. **Pausa já é “quase shell”** (split slots + ficha), mas tipografia **9–11px** em stats ([`css/style.css`](../../css/style.css) ~1036–1092) — abaixo dos tokens `--shell-fs-*` do menu.
5. **Level up** continua caixa estreita central; em coop + segunda carta + vetar, a hierarquia de ações fica apertada ([`dev.html`](../../dev.html) `#scr-levelup`).

**Preservar:** leitura durante combate (contraste, poucos cliques), joysticks/toques (`G.Touch` em [`hud.js`](../../js/ui/hud.js)), modo espectador (`G.Watch.viewing`), cooperativo (colegas + setas), pixel art no mundo.

---

## Princípios — “Run Shell” (extensão da identidade C **sem** nav lateral)

| Token / padrão | Uso na run |
|----------------|------------|
| `--shell-main-bg`, `--shell-elev-1/2`, `--shell-border-strong` | Painéis HUD (canvas ou DOM), modais de pausa/level up |
| `--shell-font-ui` + `--shell-fs-ui` (13px) / `--shell-fs-body` (14px) | Texto auxiliar; títulos Silkscreen mantidos |
| Faixa dourada 3px à esquerda | Seções na pausa (já existe em `.pause-section-hdr` — alinhar espessura/cor ao shell) |
| `.shell-pane` mental | Blocos com scroll interno, `min-height: 0` |
| Overlay | Fundo escurecido **mais uniforme** (`#050914` @ 88%) em vez de gradiente roxo genérico `.scr.dim` — mundo ainda visível |

**Regra:** na run **não** aparece `#shell-nav`; continuidade = mesmos tokens e componentes (chip, gen-tab, btn).

---

## Cenários simulados (casos reais)

Usar estes quatro vignettes no preview e no playtest. Números plausíveis para Hyper / min 18+.

### C1 — Solo, min 22, Hyper, boss + clima

- **Pokémon:** Dragonite Nv. 24 · 1840/2100 PS · evo hint “Evo Nv. 30”
- **Buffs:** `ATK ×3`, `VEL ×2`, `Fuego +15%`, altar “Poder Brillo 12s”
- **Topo:** `HYPER` · relógio `22:47` · `HYPER · BOSQUE NEBLINOSO · 847 DERROTADOS · 12.340 MONEDAS`
- **Clima:** `LLUVIA · 34s` (canto superior direito)
- **Boss:** Garchomp campeón — barra 78% · nome sobre a barra
- **Barra inferior:** Objeto Leftovers · 2 ataques (Dragon Pulse 4/5 CD parcial, Thunder Wave 3/3) · 2 potenciadores · 3 mejoras (Velocidad 2/5, Ataque 3/5, Regeneración 1/3)
- **Radar tesouro** ativo (perk) + **grieta** aberta a 180 m (seta roxa pulsando)
- **Desktop 1920×1080:** nada pode tapar o centro inferior (mira manual).

### C2 — Co-op 3 jogadores, tu caído, aliados na run

- **Esquerda:** cards aliados (Blastoise Nv. 19, Gardevoir Nv. 21) com mini-moves + XP
- **Coop strip:** barras HP de “Ana” e “Pedro” sob teus buffs; Pedro **CAÍDO** piscando
- **Tu:** morto — banner “Has caído: un compañero puede levantarte” + barra revive 45%
- **Botão** “Viendo a Ana · cambiar (E)”
- **Setas** borda: Pedro a 42 m (vermelho), Ana a 8 m
- **Mobile:** barra de skills **reposicionável** + pause 40×40 + lock dash

### C3 — Level up Nv. 16, segunda carta, coop esperando

- **Título:** ¡Nivel 16!
- **Cartas (3):** “+10% Ataque especial (3/5)”, “Nuevo: Aura Sphere (Potenciador)”, “Proteína (vitamina)” — uma com borda evo dourada
- **Ações:** Cambiar opciones (0) oculto · Vetar (1) · Saltar · tecla R/B/Espaço visível
- **Coop:** linha `Esperando a Pedro y Ana…` (`#lvl-wait`)
- **Depois da 1ª pick:** “Elige una segunda carta” + cartas `.done` com `.picked`
- **Modo replace (stress):** fundo vermelho `.replace`, “¿A quién echamos?” — mesma gramática visual, cor de alerta shell (não caixa rosa isolada)

### C4 — Pausa mid-run, aba Ayudantes, build “apertada”

- **Header:** Pausa · Continuar / Ajustes / Abandonar · aviso coop “Partida en grupo: el juego sigue…”
- **Tabs:** Tu Pokémon | Ayudantes · chip Gardevoir #2 selecionado
- **Run strip (6 cols):** PS 2100, Ataque 1.42× (+cap), … + overview “Daño total +18% · Crítico 12%” + chips affixes Hyper
- **Slots:** 1 objeto + 2+2 moves + 3 stats — um slot vazio “Hueco libre”
- **Sheet direita:** move selecionado — nome, tipo, DPS estimado, descrição 3 linhas, sinergias maestria
- **Mobile 390×844:** stats 3 colunas; sheet **abaixo** dos slots (stack), não ao lado

---

## Proposta R1 — **Run Dock** (escolhida)

**Ideia:** Manter [`G.HUD.draw`](../../js/ui/hud.js) no canvas, mas redesenhar **como painéis shell**: bordas 2px, cantos 12px, fundos sólidos `--shell-elev-1` (opacos ~92%), tipografia +1–2px.

### Layout (desktop)

```text
┌─ XP (gradiente, 8px alto) ─────────────────────────────────────────┐
│ [Card jogador 280px]     RELÓGIO 22:47      [Clima] [Pause*]        │
│ Nome Nv HP barra buffs   chips meta abaixo   *só touch              │
│ [Aliados colapsável]     BOSS barra (se houver)                      │
│                                                                      │
│                         ÁREA DE JOGO                                 │
│                                                                      │
│         ═══ Run Dock (painel único, largura max 960) ═══             │
│  Objeto │ Ataques (2) │ Potenciadores (2) │ Mejoras (3)             │
└──────────────────────────────────────────────────────────────────────┘
```

**Mudanças concretas**

- **Player card (top-left):** bloco 280×72 mínimo — nome 15px, HP barra 14px alta, PS numérico dentro da barra; buffs viram **chips** estilo `.chip` (altura 18px, `--shell-fs-caption`).
- **Meta centro:** relógio 32px; **segunda linha quebrada** em chips: `[Hyper] [Bosque] [847 KO] [12.3k ₽]` em vez de string única 10px.
- **Run Dock:** um único `roundRect` shell; grupos separados por divisor vertical 1px; slots **mínimo 44px** desktop / 40px mobile antes de encolher; nível do move em badge canto (cor do tipo).
- **Aliados:** coluna esquerda **colapsável** (chevron) — fechado = retratos 48px + barra HP; aberto = cards atuais mais legíveis (fonte 12px).

**Modais (R1):** pausa/level up mantêm DOM; trocar `.box` por `.run-overlay-panel` (classes shell). Level up: largura `min(720px, 100%)`, cartas em grid 3 colunas iguais altura.

**C1–C4:** boss e grieta ficam **abaixo** dos chips meta (não entre relógio e boss barra competindo); C4 pausa ganha +2px em `.pause-run b` e sheet 320px.

| Prós | Contras |
|------|---------|
| Menor risco; um arquivo principal [`hud.js`](../../js/ui/hud.js) + CSS overlay | Ainda duplica componentes chip (canvas vs DOM) |
| Performance previsível | Limites de texto longo em canvas |

**Esforço:** médio-alto (HUD redraw + CSS modais).

---

## Proposta R2 — **Command Strip híbrido** (fase 2, peças a roubar)

**Ideia:** Parte do HUD vira **DOM fixo** sobre `#game` (como topbar do shell, mas só na run): relógio, meta, boss, clima, player HP. Canvas desenha **só** mundo, setas, aliados opcionais, e **ícones de skill** (ou skills 100% DOM na dock inferior).

### Layout

```text
┌ run-topbar (shell-topbar clone, 48px) ──────────────────────────────┐
│ Dragonite Lv24 ████░░ 1840/2100  │  22:47  │ Hyper·Bioma·KOs·₽ │ ☁ │
└─────────────────────────────────────────────────────────────────────┘
│ boss bar full-bleed quando activo                                     │
┌ run-skill-dock (DOM, flex) ─────────────────────────────────────────┐
│ [Obj] [ATK][ATK] [BUF][BUF] [STAT×3]  — tooltip HTML no hover       │
└─────────────────────────────────────────────────────────────────────┘
```

**Casos reais**

- **C1:** boss bar colada sob topbar; clima vira chip clicável (tooltip efeito LLUVIA); buffs scroll horizontal na player strip.
- **C2:** topbar mostra ícones HP dos mates (3 círculos 24px); caído = anel vermelho; clique abre sheet lateral **DOM**.
- **C3/C4:** pausa **reutiliza componentes** da skill-dock (mesma célula `.pause-mv` = `.run-slot`).

**Level up:** layout **split** estilo gacha shell — esquerda cartas 65%, direita painel “Detalhe da recompensa” ao hover/foco.

| Prós | Contras |
|------|---------|
| Tipografia e i18n unificados (`G.T`, PT-BR) | Novo módulo e.g. `run-chrome.js` + sync resize |
| Tooltips ricos sem desenhar no canvas | Cuidado com pointer-events / touch |

**Esforço:** alto. **Não entra na primeira entrega.** Depois do playtest de R1, migrar só **meta + clima + boss** para DOM (não a skill bar inteira).

---

## Proposta R3 — **Tactical wide** (descartada nesta sprint)

**Ideia:** Durante jogo, **minimalismo extremo** no canvas. **Toda informação densa** vai para pausa rápida (Tab / botão “Build”) e modais shell fullscreen.

**Por que não agora:** jogadores casuais perdem info se não souberem pausar; redesign profundo de [`run-ui.js`](../../js/ui/run-ui.js); o campo de visão extra só se justifica após playtest Hyper se R1 ainda tapar demais o centro.

Fica como referência no preview para comparar.

---

## Tratamento unificado dos overlays de run

Aplicar em R1 (ajustar intensidade nas fases seguintes):

| Tela | ID | Proposta visual |
|------|-----|-----------------|
| Pausa | `#scr-pause` | Painel full viewport; header `shell-page-head`; botões `Continuar` gold; stats com `--shell-fs-ui`; sheet min 300px |
| Level up | `#scr-levelup` | Grid cartas; barra ações sticky; estados ban/replace/vitamin com **borda semântica** (vermelho=danger shell, dourado=evo) |
| Vínculo / Objeto / Aliado / Marea | `#scr-bond` etc. | Mesmo container; marea (`#scr-tide`) com biome hero + chips opções (como diff cards shell) |
| Ally preview | `#scr-ally-preview` | Reutilizar layout pausa (já usa `.pause-box`) — classe visual `run-overlay-panel` |
| Game over | `#scr-over` | Fora do escopo fino desta entrega, mas mesma borda shell no resumo se o CSS for compartilhado |

**Coop na pausa:** manter `#pause-coop` como `--shell-fs-small` banner amarelo discreto abaixo do header.

**Ajustes na pausa:** comportamento atual ([`settings-ui.js`](../../js/ui/settings-ui.js) overlay) mantido.

---

## Comparativo rápido

| Critério | R1 Run Dock | R2 Híbrido | R3 Tactical |
|----------|-------------|------------|-------------|
| Legibilidade mobile | Boa | Muito boa | Média in-run / ótima pausa |
| Continuidade Shell C | Boa | Muito boa | Máxima na pausa |
| Risco regressão touch | Baixo | Médio | Médio |
| Esforço | M | Alto | Muito alto |
| C1 boss+meta | Resolve com chips | Resolve melhor | Minimal in-run |
| C4 pausa densa | Melhora CSS | Componentes shared | Dashboard completo |
| **Decisão** | **Agora** | **Peças depois** | **Não nesta sprint** |

---

## Decisão e próximos passos

**R1 “Run Dock” agora + roubar peças da R2 aos poucos** (topbar DOM só para meta/clima/boss quando validado em mobile).

Motivos: maior parte do HUD já está em [`hud.js`](../../js/ui/hud.js); pausa/level up já são DOM e ganham shell só com CSS + markup leve; entrega visível alinhada ao menu **sem** reescrever hit-tests da skill bar de uma vez.

1. Preview: [`tools/run-ui-preview.html`](../../tools/run-ui-preview.html) — abas R1/R2/R3 × cenários C1–C4.
2. Implementação: [`2026-10-26-run-ui-implementacao.md`](2026-10-26-run-ui-implementacao.md).

**Fora de escopo destas propostas:** rebalanceamento de gameplay, mudança de mecânicas coop, alteração de `index.html` manual, deploy, R3 como entrega.
