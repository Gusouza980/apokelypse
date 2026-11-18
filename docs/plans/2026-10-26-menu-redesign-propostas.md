# Redesign de menus — diagnóstico e propostas (2026-10-26)

> **Decisão (2026-10-26):** modelo **C — Shell lateral**. Identidade visual documentada em [`docs/design/shell-ui-identidade.md`](../design/shell-ui-identidade.md). Mockups da Pokédex: [`tools/dex-redesign-preview.html`](../../tools/dex-redesign-preview.html).

## Objetivo

Modernizar a UI/UX dos **menus e telas fora de partida**, mantendo a alma de **Mundo Misterioso / Apokelypse**, reduzindo carga cognitiva e melhorando mobile + desktop.

**Mockups interativos:** abrir [`tools/menu-redesign-preview.html`](../../tools/menu-redesign-preview.html) via dev server (`http://127.0.0.1:5599/tools/menu-redesign-preview.html`).

---

## Diagnóstico do layout atual

| Problema | Onde | Impacto |
|----------|------|---------|
| Lista plana com **10 entradas** iguais | `#scr-menu` `.menu-list` | Difícil escanear; “Jogar” compete visualmente só por tamanho de fonte |
| **Topbar** separada do menu (moedas, ajustes duplicados) | `#topbar` + itens do menu | Dois lugares para mesma ação; mobile apertado |
| Subtítulos **some** em viewports baixas | `@media` em `css/style.css` | Perde contexto (“Gacha” vira rótulo seco) |
| Todas as telas = **modal `.box` fullscreen** | `#scr-dex`, `#scr-gacha`, etc. | Funciona, mas sensação repetitiva; muito scroll em Dex/Maestria |
| Identidade PMD forte | `.box`, bordas duplas | Nostálgico e coerente; porém pode parecer “datado” se nada mais evoluir |

**O que preservar:** paleta (`--box1`, `--gold`), Silkscreen, canvas do parceiro, ícones por destino (`menu-item::before`), i18n por chave ES.

---

## Princípios transversais (qualquer proposta escolhida)

1. **Hierarquia:** uma ação primária (Jogar), 3–4 grupos semânticos, resto secundário.
2. **Informação viva:** subtítulos com dados reais (`menu-dex-count`, tickets, missões prontas) — não texto estático genérico.
3. **Topbar enxuta:** economia + conta + atalhos globais (Novidades, Wiki, Som); evitar segundo botão de Ajustes no menu se já está na barra.
4. **Subtelas:** padrão **lista + detalhe** onde hoje há só lista (Dex, Maestria, Melhorias por Pokémon).
5. **Motion:** só em feedback (hover, abrir painel); respeitar `prefers-reduced-motion`.
6. **Implementação incremental:** primeiro menu + tokens CSS; depois migrar telas uma a uma.

---

## Proposta A — PMD evoluído (evolução conservadora)

**Ideia:** Mesmo split esquerda (logo + parceiro) / direita (navegação), mas a coluna direita vira **painel categorizado** com grid 2×N e CTA “Jogar” destacado.

| Prós | Contras |
|------|---------|
| Menor risco; jogadores reconhecem o jogo | Menos “uau” visual que B |
| Encaixa no HTML atual com refactor moderado | Desktop largo ainda “vazio” à esquerda |
| Agrupamento resolve scan de 10 itens | |

**Esforço estimado:** médio — reestruturar `dev.html` do menu, CSS, pouca lógica JS.

**Telas secundárias:** manter modais; aplicar **cabecalho de grupo** e breadcrumbs dentro da `.box`.

---

## Proposta B — Acampamento (hub emocional)

**Ideia:** Menu = **base/c acampamento** com Jogar no centro e nós orbitais para modos principais; parceiro em chip flutuante.

| Prós | Contras |
|------|---------|
| Fantasia forte; foto de capa/marketing | Precisa **arte de fundo** (bioma, acampamento, parallax leve) |
| Jogar é inequívoco | Layout orbital é chato em telas muito baixas |
| Secundários (Maestria, Loja) em pills | Reorganização maior de `data-go` / foco |

**Esforço estimado:** alto — layout novo + assets + reposition mobile.

**Telas secundárias:** transição “zoom” do nó para modal (opcional).

---

## Proposta C — Shell lateral (desktop-first, split global)

**Ideia:** **Sidebar fixa** com destinos; conteúdo principal = preview ou tela embutida (não sempre modal fullscreen). Dex/Maestria nativamente em duas colunas.

| Prós | Contras |
|------|---------|
| Melhor UX em telas complexas (Dex, Maestria) | Mobile precisa drawer ou bottom sheet |
| Sensação “app moderna” sem abandonar pixel | Refator grande: `#scr-*` viram painéis no shell |
| Co-op e “preparar run” num só lugar | |

**Esforço estimado:** alto — arquitetura de navegação (`ui/nav.js` ou similar).

**Híbrido recomendado:** Shell em `min-width: 900px`; ab abaixo disso usar **D**.

---

## Proposta D — Dock mobile-first

**Ideia:** **5 abas** fixas (Início, Coleção, Jogar, Gacha, Mais); home = parceiro + lista agrupada; “Mais” = Ranking, Amigos, Ajustes, Wiki.

| Prós | Contras |
|------|---------|
| Padrão familiar (jogos mobile) | Desktop precisa coluna central ou combinar com C |
| Polegar alcança navegação | “Jogar” no dock + botão grande pode redundar |
| Fim dos 2×5 grids apertados atuais | |

**Esforço estimado:** médio-alto — nova nav + rotas por aba; testes em `?dev` mobile.

---

## Matriz de decisão rápida

| Critério | A | B | C | D |
|----------|---|---|---|---|
| Mantém identidade PMD | ●●● | ●● | ●● | ●● |
| Melhora mobile | ●● | ●● | ● | ●●● |
| Melhora Dex/Maestria | ● | ● | ●●● | ●● |
| Esforço de implementação | M | A | A | M-A |
| Impacto marketing/screenshots | ● | ●●● | ●● | ●● |

---

## Recomendação do agente (para debate)

1. **Curto prazo:** implementar **A** no menu principal (ganho rápido, baixo risco).
2. **Médio prazo:** adotar **split lista/detalhe** das telas pesadas (peça central de **C**), sem sidebar ainda.
3. **Longo prazo:** escolher **B** *ou* **C+D híbrido** conforme prioridade (fantasia vs. produtividade).

---

## Próximo passo após sua escolha

Informe **A / B / C / D** (ou combinação, ex.: “A + split do C para Dex”). Então:

1. Spec fina de componentes (`MenuGroup`, `NavRail`, tokens).
2. Plano de arquivos (`dev.html`, `css/style.css`, eventual `css/shell.css`).
3. Entrada em `changelog.js` + `lang-pt.js` só se houver copy nova visível.
4. Implementação em fases com critérios de aceite testáveis no `dev.html?dev`.
