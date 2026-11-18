# Identidade visual — Shell (modelo C)

**Status:** em implementação (shell + Dex-2 no `dev.html`, 2026-10-26).  
**Escopo:** menus e telas fora de partida (`#scr-*`), começando pelo shell global e pela coleção (Pokédex).  
**Referência interativa (menu):** [`tools/menu-redesign-preview.html`](../../tools/menu-redesign-preview.html) — aba **C · Shell lateral**.  
**Referência interativa (Pokédex):** [`tools/dex-redesign-preview.html`](../../tools/dex-redesign-preview.html).

---

## 1. Intenção de design

O jogo deixa de ser uma pilha de **modais `.box` fullscreen** e passa a ser um **aplicativo com navegação persistente**: barra lateral fixa (desktop) ou drawer (mobile), área principal contínua e subtelas em **lista + detalhe** no mesmo viewport.

| Manter | Evoluir |
|--------|---------|
| Paleta azul PMD, `--gold`, bordas claras | Caixa única central → **painéis planos** dentro do shell |
| Silkscreen em títulos e CTAs | Texto auxiliar em **UI sans** (legibilidade) |
| Sprites canvas, ícones do jogo | Topbar integrada ao shell, sem duplicar Ajustes |
| i18n por chave ES + `lang-pt.js` | Novos rótulos: chave ES + PT na mesma alteração |

Tom: **Mundo Misterioso modernizado** — não flat corporativo; profundidade por gradientes suaves, bordas de 2px e highlight dourado na rota ativa.

---

## 2. Tokens CSS

Adicionar em `:root` (ou `css/shell.css` importado após `style.css`) **sem remover** tokens atuais — o shell estende, não substitui de uma vez.

```css
:root {
  /* —— shell: superfícies —— */
  --shell-bg: #060b16;
  --shell-nav-bg: linear-gradient(180deg, #0f1a32 0%, #080e1c 100%);
  --shell-main-bg: #050914;
  --shell-elev-1: rgba(44, 81, 159, 0.35);
  --shell-elev-2: rgba(26, 49, 112, 0.55);
  --shell-border: rgba(244, 248, 255, 0.1);
  --shell-border-strong: rgba(244, 248, 255, 0.22);

  /* —— shell: dimensões —— */
  --shell-nav-w: 220px;
  --shell-nav-w-collapsed: 72px;
  --shell-top-h: 44px;
  --shell-gap: 16px;
  --shell-radius: 12px;
  --shell-radius-sm: 8px;

  /* —— shell: tipografia —— */
  --shell-font-ui: system-ui, 'Segoe UI', sans-serif;
  --shell-text-muted: #8fa8d8;
  --shell-nav-muted: var(--muted);

  /* —— shell: estados —— */
  --shell-nav-active-bg: linear-gradient(90deg, rgba(255, 210, 63, 0.18), transparent);
  --shell-nav-active-border: var(--gold);
  --shell-focus-ring: 0 0 0 2px var(--edge-out), 0 0 0 4px var(--gold);
}
```

**Regra:** componentes **dentro do shell** usam `--shell-*` para fundo/borda; CTAs primários continuam `--gold` / `.btn.gold`; modais legados (pausa, level up) mantêm `.box` até migrarem.

---

## 3. Anatomia do layout

```
┌─────────────────────────────────────────────────────────────┐
│ shell-topbar (economia, conta, atalhos globais)              │
├─── shell-nav ───┬─── shell-main ─────────────────────────────┤
│ logo compacto   │  shell-page-header (título + ações)         │
│ nav-item × N    │  shell-toolbar (filtros, busca, tabs)       │
│ …               │  shell-body (split | grid | cards)          │
│ nav-item Ajustes│    ├─ shell-pane-list                       │
│ (margin-top:auto)│   └─ shell-pane-detail                     │
└─────────────────┴─────────────────────────────────────────────┘
```

### 3.1 `#app-shell` (novo wrapper)

- Envolve `#topbar` reformulada + `#shell-nav` + container das telas.
- Telas que migram deixam de usar `.scr.dim` fullscreen; passam a `.shell-view` com `display:none` / `.on`.
- **Exceções** (permanecem overlay fullscreen): `#scr-pause`, `#scr-levelup`, `#scr-over`, `#scr-login`, fluxo de partida.

### 3.2 Barra lateral (`shell-nav`)

| Elemento | Classe | Comportamento |
|----------|--------|----------------|
| Marca | `.shell-brand` | Logo reduzido; link “Início” / Jogar |
| Item | `.shell-nav-item` | Ícone + rótulo; `aria-current="page"` quando ativo |
| Ativo | `.shell-nav-item.on` | Faixa dourada à esquerda + texto `--gold` |
| Rodapé nav | último item | Ajustes, `margin-top: auto` |

**Ordem sugerida (igual menu atual):** Jogar, Pokémon, Melhorias, Maestria, Gacha, Loja, Missões, Amigos, Ranking, Ajustes.

Ícones: reutilizar pseudo-elementos / sprites de `menu-item::before` onde existirem; senão emoji temporário até arte.

### 3.3 Área principal (`shell-main`)

- `padding`: `calc(var(--shell-top-h) + 12px)` topo, `28px` laterais (desktop).
- **Page header:** `h1` Silkscreen + descrição opcional em `--shell-font-ui`.
- **Toolbar:** busca, chips, abas de geração — **sticky** abaixo do header ao rolar lista.
- **Body:** flex/grid com `min-height: 0` para scroll interno (crítico na Dex).

### 3.4 Topbar (`shell-topbar`)

- Mesma altura `--shell-top-h`, fundo `rgba(5,10,25,.95)`, border-bottom `--shell-border`.
- Conteúdo: moedas, tickets, usuário, Novidades, Wiki, Som, Salvar nuvem.
- **Não** repetir entradas da nav (ex.: segundo Ajustes só na nav ou só na topbar — preferência: **nav**).

---

## 4. Componentes reutilizáveis

| Componente | Classe | Uso |
|------------|--------|-----|
| Painel plano | `.shell-panel` | Fundo `--shell-elev-1`, borda `--shell-border`, radius `--shell-radius` |
| Split lista/detalhe | `.shell-split` | `grid-template-columns: minmax(0,1fr) min(360px,38%)`; gap `--shell-gap` |
| Card de atalho | `.shell-card` | Preview na home (Jogar): dificuldade, parceiro, co-op |
| Chip / filtro | `.chip` | Manter classe atual; dentro do shell, fundo mais escuro |
| Campo busca | `.shell-search` | Input full-width na toolbar; ícone lupa |
| Botão primário | `.btn.gold` | Inalterado |
| Botão secundário | `.btn.ghost` | Inalterado |
| Empty state | `.shell-empty` | Texto `--shell-font-ui`, CTA opcional |
| Badge contagem | `.shell-badge` | Ex.: `847/1025` na nav Pokémon |

### 4.1 `.shell-panel` vs `.box`

| | `.box` (legado) | `.shell-panel` |
|---|-----------------|----------------|
| Sombra externa pesada | Sim | Não (só borda + leve inset) |
| Uso | Popups, login | Conteúdo embutido no main |
| Animação `pop` | Sim | Fade curto ou nenhuma |

Migração gradual: Dex dentro do main usa `.shell-panel`; Novidades/Wiki podem ficar `.box` modal no primeiro sprint.

---

## 5. Navegação e estados (JS)

Contrato sugerido (implementação futura em `js/ui/shell.js`):

```text
G.UI.shell.show(viewId)   // ex.: 'dex', 'play', 'upgrades'
G.UI.shell.view           // view ativa
```

- `data-go` do menu atual mapeia para `viewId`.
- Histórico: **voltar** = view anterior ou `play`; mobile drawer fecha ao escolher item.
- `Escape`: fecha drawer > limpa busca > volta view (não sair do jogo).

---

## 6. Breakpoints

| Viewport | Nav | Main |
|----------|-----|------|
| `≥ 900px` | `--shell-nav-w` fixa, rótulos visíveis | Split Dex lista + detalhe lado a lado |
| `720–899px` | Colapsada `--shell-nav-w-collapsed`, só ícones + tooltip | Split com detalhe mais estreito |
| `< 720px` | **Drawer** (overlay); hamburger na topbar | Lista full width; detalhe = **sheet** bottom ou rota full |

`prefers-reduced-motion`: desligar `transform` em hover de células; manter só mudança de borda/cor.

---

## 7. Pokédex dentro do shell

Requisitos funcionais (paridade com `js/ui/menu.js`):

- Abas de geração, busca, tipo, chips (Tenho / Faltam / Shiny / …), ordenação, grid virtualizado (`IntersectionObserver`).
- Painel detalhe: sprite grande, shiny toggle, stats, traits, escolher parceiro.
- **Shell:** filtros na `shell-toolbar` sticky; grid no `shell-pane-list`; detalhe no `shell-pane-detail` sempre visível em desktop.

Três layouts de referência (mockups): ver [`tools/dex-redesign-preview.html`](../../tools/dex-redesign-preview.html) e seção 8 abaixo.

---

## 8. Variantes de visualização — Pokédex (seleção)

Documentação das opções no preview; escolher **uma** (ou híbrido) antes de alterar `dev.html`.

| ID | Nome | Ideia | Melhor em |
|----|------|-------|-----------|
| **Dex-1** | Split clássico | Toolbar + grid células + painel detalhe fixo | Desktop padrão; menor diff do código atual |
| **Dex-2** | Lista compacta | Linhas densas (sprite + nome + badges); detalhe hero grande | Muitos Pokémon visíveis; scan rápido |
| **Dex-3** | Trilho de filtros | Coluna estreita só chips/gens; grid central; detalhe direita | Muitos filtros ativos; usuário power |
| **Dex-4** | Catálogo cards | Cards maiores com tipo/raridade; detalhe slide-over | Mobile/tablet; descoberta visual |

**Recomendação técnica:** implementar **Dex-1** primeiro (mapeia 1:1 para `#dex-grid` + `#dex-detail`); evoluir toolbar para **Dex-3** se filtros continuarem crowded.

---

## 9. Plano de arquivos (implementação)

| Arquivo | Ação |
|---------|------|
| `css/shell.css` | Novo — tokens + layout shell + componentes |
| `dev.html` | Wrapper `#app-shell`, `#shell-nav`, reorganizar `#scr-menu` → `#shell-play` |
| `js/ui/shell.js` | Novo — nav, drawer, `show(view)` |
| `js/ui/menu.js` | Dex: montar DOM dentro de panes shell (IDs estáveis ou migrar seletores) |
| `js/ui/ui.js` | Integrar shell com `G.UI.show` |
| `tools/build.js` | Incluir `shell.css` no bundle se separado |

**Ordem sugerida:** (1) CSS + HTML shell vazio, (2) home Jogar preview, (3) Dex Dex-1, (4) demais telas.

---

## 10. Acessibilidade e i18n

- Nav: `<nav aria-label="…">` com chave ES traduzida via `G.T`.
- Item ativo: `aria-current="page"`.
- Foco visível: `--shell-focus-ring` em nav e células da Dex.
- Drawer mobile: trap focus, `aria-modal="true"`.
- Copy nova na UI: chave ES em HTML/JS + entrada em `js/data/lang-pt.js`.

---

## 11. Checklist de aceite — fase “shell base”

- [ ] Nav persistente visível em `dev.html?dev` fora de partida.
- [ ] Trocar de destino não recarrega página; parceiro/canvas menu não pisca desnecessariamente.
- [ ] Topbar única; moedas/tickets atualizam como hoje.
- [ ] Mobile: drawer abre/fecha; Dex usa sheet ou split conforme breakpoint.
- [ ] Pausa / level up / game over ainda overlay acima do shell (`z-index` > shell).
- [ ] PT-BR padrão; nenhuma string nova só em espanhol no popup.

---

## 12. Histórico

| Data | Nota |
|------|------|
| 2026-10-26 | Modelo **C** escolhido; documento de identidade criado; mockups Dex publicados em `tools/dex-redesign-preview.html`. |
