# Plano: Run Dock (identidade Shell C na partida)

- Data: 2026-10-26
- Pedido original: propostas para a tela da run alinhadas à identidade visual do Shell C (layout dos ataques, informações, level up, pausa), com cenários reais. Direção escolhida: **R1 Run Dock**, peças da R2 só depois.
- Resultado visível ao jogador: HUD e overlays da partida usam os mesmos painéis, bordas e tipografia do menu lateral; informações mais legíveis (chips, dock único, pausa/level up sem caixa PMD antiga).
- Fora de escopo: barra lateral `#shell-nav` durante a run; R2 (topbar DOM / skill-dock HTML); R3 (HUD mínimo + pausa 3 colunas); rebalanceamento; mecânicas coop novas; `#scr-over` além de herdar a classe do overlay; `index.html` à mão; deploy/Discord envio; alterar `G.Touch` layout editor.

Referência visual: [`tools/run-ui-preview.html`](../../tools/run-ui-preview.html) (conceito R1, cenários C1–C4). Propostas: [`2026-10-26-run-ui-propostas.md`](2026-10-26-run-ui-propostas.md).

```mermaid
flowchart LR
  tokens[css/run.css]
  hud[js/ui/hud.js]
  pause[css + dev.html scr-pause]
  lvl[css + dev.html scr-levelup]
  tokens --> hud
  tokens --> pause
  tokens --> lvl
```

## 1. Contexto atual (como está hoje)

- HUD: [`js/ui/hud.js`](../../js/ui/hud.js) `G.HUD.draw(ctx, w, h, pl, st)`. Tudo no canvas: XP 7px no topo; nome 13px + Nv. 11px + barra HP 11×168 em `(16,20)`; buffs 9px em pílulas; relógio 26px centro; uma string 10px `DIFF · BIOMA · N DERROTADOS · N MONEDAS`; clima canto direito; boss barra y=70 largura 420; dock inferior via `barLayout` + `drawBar` (grupos Objeto/Ataques/Potenciadores/Mejoras, slots 48→28px); aliados `drawAlliesPanel` 204×152 à esquerda.
- Chrome do menu some na run: [`js/game.js`](../../js/game.js) chama `G.UI.chrome(false)` ao entrar na partida.
- Pausa: [`js/ui/run-ui.js`](../../js/ui/run-ui.js) `showPause` / `renderPause` / `paintRun` / `paintSheet`. Markup [`dev.html`](../../dev.html) `#scr-pause` `.box.pause-box`. CSS [`css/style.css`](../../css/style.css) `.pause-*` (stats 9–12px, sheet 280px).
- Level up: `G.RunUI.showLevelUp` + `renderCards`. `#scr-levelup` `.box.center` + `.cards` coluna única `min(560px)`. Estados: `replace`, `ban-pick`, `vitamin-pick`, `.done` / `.picked`.
- Overlays irmãos: `#scr-bond`, `#scr-item`, `#scr-ally`, `#scr-tide`, `#scr-ally-preview` (já reusa `.pause-box`).
- Tokens do menu: [`css/shell.css`](../../css/shell.css) `:root` `--shell-*` e `--shell-fs-*`. Canvas **não** lê CSS automaticamente.

## 2. Objetivo da mudança

- Painéis da HUD com fundo opaco `#152a52` (~92%), borda 2px `rgba(244,248,255,0.22)`, radius 12px.
- Player card ≥ 280×72; HP barra 14px com `1840 / 2100` dentro; buffs como chips 10–11px.
- Relógio 32px; meta em chips separados (dificuldade, bioma, KO, moedas) — **não** uma string única.
- Boss barra **abaixo** dos chips (não competindo com o relógio).
- Dock: um retângulo só; divisores verticais entre grupos; slot mínimo **44px** desktop / **40px** mobile antes de encolher (hoje desce a 28).
- Aliados: estado colapsado (retrato 48px + HP) com clique/toque para expandir; persistir em variável de módulo (não precisa save).
- Pausa e level up: classe `.run-overlay-panel` no lugar visual de `.box`; dim `#050914` 88%; tipografia `--shell-fs-ui` (13px) / títulos 22–24px; level up cartas em **grid 3 colunas** desktop; sheet da pausa min 300px.
- Textos de canvas passam por `G.T(...)` com chave ES (hoje vários estão hardcoded).

## 3. O que não se deve fazer

- Não editar `index.html` à mão (só `dev.html`; `index.html` sai do `tools/build.js`).
- Não colocar PT-BR como string-fonte no JS/HTML (chave = espanhol).
- Não enviar Discord.
- Não mexer em Firebase, Cloudflare, `updater.js`, `version.json` à mão.
- Não criar `#app-shell` / nav lateral na run.
- Não migrar HUD para DOM (isso é R2).
- Não reescrever `G.Touch` / `G.LayoutUI` além de continuar usando `G.Touch.spot('bar')` e `spot('pause')`.
- Não alterar hit-test de setas de grieta/shiny/coop.
- Não mudar lógica de `reroll` / `ban` / `skip` / `replace` — só CSS/markup/layout das cartas.
- Não refatorar `paintSheet` internamente além do necessário para classes CSS.
- Não implementar R3 nem skill-dock HTML.

## 4. Arquivos que serão tocados

| Arquivo | Por quê | Task |
|---------|---------|------|
| `css/run.css` (novo) | Tokens run + overlays `.run-overlay-panel`, dim, grid de cartas, pausa | T1 |
| `dev.html` | `<link>` `css/run.css`; classes em `#scr-levelup`, `#scr-pause`, overlays irmãos | T1, T5, T6, T7 |
| `js/ui/hud.js` | Player card, chips, dock, boss Y, aliados colapsáveis, `G.T` | T2, T3, T4, T8 |
| `css/style.css` | Só o necessário para não conflitar (não reescrever `.box` global) | T5, T6 |
| `js/data/lang-pt.js` | Frases novas de HUD/overlay se a chave ES for nova | T8 |
| `js/data/changelog.js` | `chg` da data de implementação | T8 |
| `js/data/lang-en.js` | Só se o changelog/HUD exigir par EN já existente no arquivo (changelog já tem coluna EN) | T8 |

**Não tocar:** `js/game.js` (chrome já some), `js/ui/shell.js`, `index.html`, `js/app.min.js`, Firebase, `tools/build.js` salvo se o dono pedir publicar.

## 5. Tasks (ordem de implementação)

### Task T1 — Tokens e overlay CSS

- **Dependências:** nenhuma
- **Arquivos:** `css/run.css` (criar), `dev.html`
- **Contexto:** `dev.html` já liga `css/style.css` e `css/shell.css` (~linhas 82–83). Run precisa de um arquivo **depois** de `shell.css` para reusar `--shell-*` e sobrescrever só overlays da partida.
- **Fazer:**
  1. Criar `css/run.css` com:
     ```css
     .scr.run-dim { background: rgba(5, 9, 20, 0.88); }
     .run-overlay-panel { /* fundo var(--shell-elev-1); borda 2px var(--shell-border-strong); radius 12px; sem box-shadow triplo do .box; sem animation pop pesada se prefers-reduced-motion */ }
     ```
     Copiar medidas de painel do preview (padding 16–18px).
  2. Em `dev.html`, após `css/shell.css`: `<link rel="stylesheet" href="css/run.css">`.
  3. Definir no topo de `run.css` um bloco comentado com hex do canvas (para T2 copiar): `--shell-elev-1: #152a52`, border `#f4f8ff` @ 22%, gold `#ffd23f`.
- **Não fazer:** alterar `.box` global; migrar markup ainda (T5/T6).
- **Textos:** N/A
- **Critérios de aceite:**
  - [ ] `css/run.css` carregado em `dev.html`
  - [ ] Menu/shell inalterados (as regras são `.run-*` / `#scr-pause` / `#scr-levelup` scoped)
- **Validação desta task:**
  - Browser: `http://127.0.0.1:5599/dev.html?dev` — menu ainda Shell C
  - Network: `run.css` 200

### Task T2 — HUD: player card, meta chips, boss, clima

- **Dependências:** T1
- **Arquivos:** `js/ui/hud.js`
- **Contexto:** `draw()` a partir da linha da barra XP (~386). Nome/HP ~404–426; buffs ~428–458; relógio/meta ~461–474; clima ~476–489; boss ~491–499. Helpers já existentes: `roundRect`, `bar`, `F(w,s)`.
- **Fazer:**
  1. No início do módulo, constantes de cor alinhadas ao shell:
     `ELEV = 'rgba(21,42,82,0.92)'`, `BORDER = 'rgba(244,248,255,0.22)'`, `RADIUS = 12`.
     Opcional: ler `getComputedStyle(document.documentElement).getPropertyValue('--shell-elev-1')`.
  2. XP: altura **8px** (hoje 7).
  3. Substituir bloco nome+HP por um `roundRect` 280×(72 + linha de chips se houver buffs) em `(12, 16)`:
     - Nome 15px, `Nv. N` gold 11px, hint `Evo Nv.X` se `G.Evo.nextAt` (texto existente).
     - Barra HP **14px** de altura, texto `ceil(hp) / round(maxHp)` centrado **dentro** da barra (hoje está ao lado).
  4. Buffs: chips 18px altura, fonte 10–11px, gap 4px, wrap abaixo do card (podem aumentar a altura do card; empurrar `drawCoop` com o `y` final — hoje `drawCoop(..., py + (bx > px ? 56 : 40))`).
  5. Relógio **32px** centro. Segunda linha: chips individuais. Labels atuais a traduzir com `G.T`:
     - Chave ES: `DERROTADOS` → PT `DERROTADOS` (ou `KO` se quiser curto; **manter** `DERROTADOS` como chave se já existe; se não existir, chave `Derrotados` / PT `Derrotados`). Preferir chips curtos: chave `KO` só se criar par ES/PT/EN. **Recomendação:** chip `847` + `G.T('derrotados')` minúsculo no UI sans não existe no canvas — usar `G.T('Derrotados')` e PT `Derrotados`.
     - Moedas: `G.T('Monedas')` (já usado no jogo) + número.
     - Dificuldade: `G.Tiers.name()` já vem traduzível se passar por `G.T`.
     - Bioma: `G.World.biomeName()`.
     - HYPER: manter palavra `HYPER` (nome de modo; não traduzir).
  6. Clima: mesmo canto, painel `roundRect` shell (não só texto solto).
  7. Boss: `y` = abaixo dos chips meta (calcular `metaBottom + 10`, mínimo ~86). Largura `min(420, w-80)` igual hoje. Nome 11px sobre a barra.
  8. Não mover setas de grieta/shiny além do necessário para não sobrepor o player card (já usam `clamp` com margem 60–70).
- **Não fazer:** redesenhar a skill bar (T3); aliados (T4); DOM.
- **Textos:**
  - Chave ES: `Derrotados` → PT-BR: `Derrotados`
  - Chave ES: `Monedas` (já existe) → não duplicar
  - Chave ES: `Nv.` (já usado)
- **Critérios de aceite:**
  - [ ] C1 visual: card opaco, chips, relógio 32px, boss abaixo, clima em painel
  - [ ] Mira do mouse no centro inferior **não** coberta pelo card/clima
  - [ ] Com PT-BR os chips não misturam espanhol novo (conferir `Derrotados` / `Monedas`)
- **Validação desta task:**
  - `http://127.0.0.1:5599/dev.html?dev` — começar run fácil, sobreviver 30s, olhar HUD
  - Hyper se possível via `?dev` / desbloquear: chips gold HYPER
  - Redimensionar janela: chips wrap sem tapar o sprite do jogador no centro

### Task T3 — Run Dock (barra de slots)

- **Dependências:** T2
- **Arquivos:** `js/ui/hud.js` (`barLayout`, `drawBar`, `drawSlot`)
- **Contexto:** `barLayout` ~850–868 escolhe `S` 48/42/36 e desce até 28 se `widthOf(S) > w-16`. `drawBar` pinta um `roundRect` **por grupo**. `drawSlot` ícone + `drawSlotLevel`.
- **Fazer:**
  1. `drawBar`: primeiro um único `roundRect` para a dock inteira (`lay.width` × `lay.height+4`) com `ELEV` + `BORDER` 2px radius 12. Depois grupos **sem** caixa própria; divisor vertical 1px `BORDER` entre grupos.
  2. `barLayout`: `S` inicial 48; `while (S > 44 && widthOf(S) > maxW) S -= 2` em desktop (`w >= 720`); em `w < 720` mínimo **40**. Se ainda não couber, permitir wrap? **Não** — manter uma linha (touch reposiciona a barra). Se não couber, só então descer até 36 (nunca 28).
  3. Títulos de grupo: fonte 10–11px `--` equivalente, cor `#8fa8d8`.
  4. Badge de nível: canto inferior direito, cor do tipo (já existe `drawSlotLevel`).
- **Não fazer:** tooltips HTML; mudar ordem dos grupos; esconder slots vazios (continuam `pad()`).
- **Textos:** títulos `Objeto`, `Ataques`, `Potenciadores`, `Mejoras` — passar por `G.T` (chaves já usadas no menu/pausa).
- **Critérios de aceite:**
  - [ ] Um painel contínuo, 4 grupos, slots ≥ 40px em 390px de largura simulada
  - [ ] Touch: `G.Touch.spot('bar')` ainda move o bloco inteiro
  - [ ] Cooldown overlay e lock dash inalterados funcionalmente
- **Validação:** run com 2+2+3 slots preenchidos (level up até ter build); mobile DevTools 390×844.

### Task T4 — Aliados colapsáveis

- **Dependências:** T2
- **Arquivos:** `js/ui/hud.js` `drawAlliesPanel`
- **Contexto:** cards 204×152, x=8. Hits em `allyHits` para tooltip de moves.
- **Fazer:**
  1. `let alliesCollapsed = false` no módulo.
  2. Desenhar chevron 16px no canto do primeiro card; `G.Touch.addButton` + hit canvas (mouse) para toggle. Em desktop, clique na faixa 20×20.
  3. Colapsado: cada aliado 56×56 (retrato + HP 4px). Expandido: layout atual com fontes 12px (nome) em vez de 11px.
  4. Recalcular `allyHits` só no modo expandido.
- **Não fazer:** persistir em `localStorage` (opcional depois); mudar `G.RunAllies` gameplay.
- **Critérios de aceite:**
  - [ ] Com 2 aliados, colapsar libera ~150px de campo à esquerda
  - [ ] Tooltip de move só com painel aberto
- **Validação:** run até capturar ajudante (`scr-ally-preview`); colapsar/expandir.

### Task T5 — Pausa shell

- **Dependências:** T1
- **Arquivos:** `dev.html`, `css/run.css`, `css/style.css` (overrides mínimos se conflito)
- **Contexto:** `#scr-pause` em `dev.html` (`.box.pause-box`). `renderPause` não precisa mudar estrutura de IDs (`pause-run`, `pause-slots`, `pause-sheet`, `pause-tabs`, `pause-coop`).
- **Fazer:**
  1. `#scr-pause`: classes `scr dim run-dim hidden` (manter `scr` + `hidden` para `G.UI`). Trocar `class="box pause-box"` por `class="run-overlay-panel pause-box"`.
  2. Em `run.css`:
     - `#scr-pause .pause-box { width: min(960px, 100%); max-height: calc(100dvh - 24px); }`
     - `.pause-run b { font-size: 14px; }` `.pause-run span { font-size: 11px; font-family: var(--shell-font-ui); }`
     - `.pause-sheet { min-width: 300px; min-height: 300px; max-height: 360px; background: var(--shell-elev-2); border: 2px solid var(--shell-border-strong); }`
     - `.pause-mv` / `.pause-section-hdr` alinhar a tokens (faixa gold 3px já existe)
     - `@media (max-width: 960px)` já empilha `.pause-body` — manter
  3. Header: `h2` 22–24px; botões inalterados (`btn gold` Continuar).
- **Não fazer:** dashboard 3 colunas (R3); mudar `paintRun` HTML além de classes se necessário.
- **Textos:** nenhum novo (já passam por `G.T` em `paintRun`).
- **Critérios de aceite:**
  - [ ] Esc abre pausa com painel shell (sem sombra PMD tripla)
  - [ ] Aba Ayudantes + sheet ≥ 300px desktop
  - [ ] Ajustes na pausa continua overlay (`settings-ui.js` intocado)
- **Validação:** Esc no meio da run; trocar aba; Continuar; Ajustes → Cerrar volta à pausa.

### Task T6 — Level up shell

- **Dependências:** T1
- **Arquivos:** `dev.html`, `css/run.css`, opcionalmente `js/ui/run-ui.js` só se o grid exigir classe no `#cards`
- **Contexto:** `#cards` é flex coluna. `renderCards` cria `.card`. Largura `#scr-levelup .box { width: min(560px, 100%); }`.
- **Fazer:**
  1. Markup: `#scr-levelup` `run-dim`; inner `run-overlay-panel` no lugar de `.box.center` (manter `center` para título).
  2. CSS:
     ```css
     #scr-levelup .run-overlay-panel { width: min(720px, 100%); }
     #scr-levelup .cards {
       display: grid;
       grid-template-columns: repeat(3, minmax(0, 1fr));
       width: 100%;
     }
     @media (max-width: 720px) {
       #scr-levelup .cards { grid-template-columns: 1fr; }
     }
     ```
     Cartas: altura mínima ~150px, `flex-direction: column` **dentro** do `.card` no overlay (hoje é row). Se o row ainda couber em 3 colunas estreitas, manter row empilhando ícone+texto.
  3. Estados: `.replace` usa borda/fundo danger shell (`#5a1822` / `#ff6b78`) em vez do gradiente rosa antigo — redefinir em `run.css` com especificidade `#scr-levelup.replace`.
  4. Barra de botões (`lvl-reroll`, `lvl-ban`, `lvl-skip`) sticky no fundo do painel (`position: sticky; bottom: 0`).
- **Não fazer:** split detalhe à direita (R2); mudar `renderCards` strings.
- **Critérios de aceite:**
  - [ ] 3 cartas lado a lado em desktop ≥ 900px
  - [ ] 1 coluna em 390px
  - [ ] Vetar / segunda carta / replace visuais sem quebrar clique nem teclas 1–3, R, B, Espaço, Esc
- **Validação:** subir 1 nível; R reroll se houver; B veto; Espaço skip; coop se possível (wait visível).

### Task T7 — Overlays irmãos (bond, item, ally, tide, preview)

- **Dependências:** T5, T6
- **Arquivos:** `dev.html`, `css/run.css`
- **Fazer:** aplicar `run-dim` + `run-overlay-panel` em `#scr-bond`, `#scr-item`, `#scr-ally`, `#scr-tide`, `#scr-ally-preview` (este último já compartilha `.pause-box` — só trocar `.box` → `run-overlay-panel`). Tide: chips de opção com borda `--shell-border-strong` (não redesenhar lógica de `tide-ui`).
- **Não fazer:** novo fluxo de captura; mudar copy.
- **Critérios de aceite:**
  - [ ] Cada overlay abre e fecha como hoje
  - [ ] Preview de aliado ainda mostra slots + sheet
- **Validação:** objeto no chão; marea ao mudar bioma; captura de ajudante.

### Task T8 — i18n + changelog

- **Dependências:** T2 (strings da HUD)
- **Arquivos:** `js/ui/hud.js`, `js/data/lang-pt.js`, `js/data/changelog.js`
- **Fazer:**
  1. Toda string nova/alterada no canvas: `G.T('Clave en español')`.
  2. `lang-pt.js` frase inteira. Exemplos:
     - `'Derrotados': 'Derrotados'`
     - Se o hint de controles for tocado, já existe tradução — reusar.
  3. Changelog data **do dia da implementação**, `chg`:
     - ES: `La interfaz de la partida usa el mismo estilo del menú: paneles planos, letras más grandes y la pausa y el nivel sin caja antigua.`
     - EN: `The run UI matches the menu style: flat panels, larger type, and pause/level-up without the old modal box.`
     - PT (lang-pt.js): `A interface da partida segue o visual do menu: painéis planos, letras maiores e pausa/nível sem a caixa antiga.`
- **Não fazer:** Discord `--dry-run` enviado; inventar título de embed.
- **Critérios de aceite:**
  - [ ] PT-BR no popup Novidades sem espanhol nesta linha
  - [ ] ES e EN do changelog preenchidos
- **Validação:** Ajustes → idioma PT, EN, ES na HUD (chips) e Novidades.

### Task T9 — Regressão

- **Dependências:** T1–T8
- **Arquivos:** nenhum novo
- **Fazer:** roteiro da seção 7.
- **Critérios de aceite:** lista global abaixo.

## 6. Critérios de aceite globais

- [ ] HUD R1 reconhecível vs preview C1 (card, chips, dock único, boss abaixo)
- [ ] Pausa e level up sem `.box` PMD (sem borda 3px + shadow 3px + inset)
- [ ] Touch: joystick, pausa, lock dash, barra arrastável
- [ ] Coop: mates, setas, revive, `#pause-coop`, `#lvl-wait`
- [ ] Espectador `G.Watch.viewing`: HUD desenha e retorna cedo como hoje (não desenhar dock se o código atual já corta — **manter** o `if (watching) { ctx.restore(); return; }` **antes** da dock; não “consertar” isso)
- [ ] PT-BR completo nas strings novas; ES/EN não quebrados
- [ ] Changelog só desta mudança de UI
- [ ] Sem PT-BR hardcoded no JS/HTML

## 7. Validação final (o implementador executa)

1. Porta 5599: se já escuta, não levantar outro; senão `bash tools/dev_server.sh`.
2. Preview: `http://127.0.0.1:5599/tools/run-ui-preview.html` — conferir R1 C1–C4 como alvo.
3. Jogo: `http://127.0.0.1:5599/dev.html?dev`
   - Começar run, conferir HUD (C1).
   - Esc: pausa (C4), Continuar, Ajustes, Esc.
   - Subir nível: 3 cartas (C3), teclas 1–3.
   - Mobile DevTools 390×844 e 844×390 (landscape).
   - Se possível: 1 ajudante + colapsar; clima; boss.
4. Idioma PT e ES nos chips da HUD.
5. `node tools/discord_patch_notes.js --dry-run --title "HUD da partida"` — JSON 100% PT-BR; **não enviar**.
6. Não precisa `tools/build.js` nesta entrega.

## 8. Ordem e tamanho

- Ordem: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9
- Paralelo possível: T5 com T2 (CSS pausa vs canvas); T6 com T3. T4 depois de T2 (posição Y). T8 no fim das strings.
- Estimativa: T1 S, T2 L, T3 M, T4 M, T5 S, T6 M, T7 S, T8 S, T9 M

## 9. Riscos e regressões

| Risco | Por que pode acontecer | Como o implementador evita / testa |
|-------|------------------------|-------------------------------------|
| Dock cobre joystick | Barra mais alta (títulos + padding) | Manter `by0 = h - lay.height - 18 - safeArea`; conferir touch |
| Player card cobre radar tesouro | Radar hoje em `py+58` | Empurrar radar para baixo do card (`cy = playerCardBottom + 12`) |
| Chips meta largos no mobile | 4 chips + relógio 32px | Wrap; no `w < 500` relógio 26px e chips 10px |
| Grid 3 cartas espreme texto | `.card` era row 560px | `flex-wrap`; min-height; mobile 1 col |
| `G.T` faltando vaza ES | Canvas não usava i18n | Toda string nova na mesma PR em `lang-pt.js` |
| Pausa coop “o jogo segue” | Overlay mais opaco | Dim 88% é só o scr; não pausar simulação (já é assim) |
| Watch/host | Early return da dock | Não mover o `if (watching)` para depois da dock |

## 10. Decisões já tomadas

- **R1 agora**; R2 só meta/clima/boss em DOM **depois** de playtest (outro plano).
- R3 descartada nesta sprint.
- Sem nav lateral na run.
- Aliados colapsáveis **não** persistem no save.
- Slots nunca abaixo de 36px (alvo 44/40).
- Changelog entra porque a mudança é visível ao jogador.

## 11. Prompt curto para o modelo implementador

Implemente o plano em `docs/plans/2026-10-26-run-ui-implementacao.md` na ordem das tasks T1–T9. Não saia do escopo da seção 3 (sem R2/R3, sem nav na run, sem editar `index.html`). Feche os critérios de aceite de cada task antes da próxima. Alvo visual: `tools/run-ui-preview.html` conceito R1. Idioma do jogador: PT-BR (regra `idioma-pt-br`); chaves ES + `lang-pt.js` na mesma alteração. Não faça deploy nem commit a menos que eu peça.
