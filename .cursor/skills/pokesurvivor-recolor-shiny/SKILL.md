---
name: pokesurvivor-recolor-shiny
description: >-
  Recolor de shiny de Pokémon no PokéSurvivor: ideias temáticas (espécie e
  tipo), prévia em PNG e mapa de paleta por estágio. Usar quando o usuário
  pedir shiny, recolor de shiny, nova paleta shiny, preview de shiny, melhorar
  shiny que não contrasta, ou escolher cor da linha evolutiva.
---

# Recolor de shiny (PokéSurvivor)

Shiny aqui é **só troca de paleta** na folha normal (`assets/pokemon/{dex}/`), não redesenho. Para skin temática com arte nova, usar `pokesurvivor-criar-skin`.

## O que o dono espera (prioridade)

1. **Ideias ancoradas no Pokémon** — cada proposta parte do que ele *é* (bicho real, lenda, habitat, comportamento) **e** do **tipo** (e tipo secundário, se houver). Nome curto + uma linha de conceito em PT-BR (ex.: “Coral — recife; pele salmão, casco turquesa”).
2. **Prévia da linha evolutiva inteira** — sempre que existir evolução no jogo com o mesmo dex em `js/data/sprites-meta.js`, a grade mostra **todos os estágios** (Idle de frente, quadro 0). Não entregar só a forma base, salvo se o dono pedir só um dex.
3. **Contraste com o normal e com o shiny atual** — na primeira rodada incluir colunas **Normal** e **Atual** (folha `s/` hoje) ao lado das ideias novas.
4. **Não gravar em `assets/.../s/`** até o dono **escolher** a opção (ou pedir aplicar). Até lá: script em `tools/` + PNG em `tools/out/`.

## Antes de pintar

1. Confirmar **quais dex** entram (um Pokémon ou a linha).
2. Ler paleta real: todos os pixels opacos de `Idle`, `Walk`, `Attack`, `Shoot`, `Charge`, `Hurt`, `Faint` em cada dex — **cada estágio pode ter cores diferentes**.
3. Ler `G.SPRITE_META` / `js/data/sprites-meta.js` para `w`, `h` do Idle (crop do quadro 0).
4. Anotar o que **não muda** neste projeto:
   - contorno preto `(0,0,0)`;
   - olho branco `(255,255,255)`;
   - acentos de animação que sumiriam se recoloridos (ex.: creme do jato no Hurt — ver `KEEP` nos scripts existentes).
5. Separar papéis de cor no sprite (corpo, casco/capacete, barriga, bochecha, etc.) e mapear **cada papel em conjunto** em todas as ideias — não só o azul “porque é água”.

## Ideias (quantidade e qualidade)

- Primeira entrega: **cinco ideias** distintas (paletas visualmente diferentes entre si).
- Se o dono destacar favoritas, gerar prévia **só dessas** na **linha completa** (com coluna Normal de referência).
- Evitar ideias genéricas (“azul mais escuro”, “rosa”) sem ligar à espécie ou ao tipo.
- Referências boas no repo: `tools/pichu_shiny_opcoes.py`, `tools/magnemite_shiny_opcoes.py`, `tools/squirtle_shiny_opcoes.py`.

## Script e prévia

Seguir o padrão em [references/script-padrao.md](references/script-padrao.md):

- `tools/{especie}_shiny_opcoes.py` — mapas `dict[(r,g,b)] -> (r,g,b)` por tema; por linha evolutiva, **um mapa por dex** quando as cores base divergem.
- `recolor()` deve falhar listando cores sem mapa (não deixar pixel antigo por engano).
- PNG: fundo escuro, tabuleiro no tile, escala nearest integer, nomes em `tools/out/`.
- Comandos típicos:
  - `python3 tools/{especie}_shiny_opcoes.py` — ideias na forma base (ou grade ampla);
  - `python3 tools/{especie}_shiny_opcoes.py linha` — favoritas na linha evolutiva.

## Depois que o dono escolher

Só então:

1. Aplicar o mapa em **todas** as animações de cada dex (`to_paletted` + `recolor`, como em `pichu_shiny_opcoes.py --apply-*`).
2. Gravar em `assets/pokemon/{dex}/s/{Anim}.png` sem alterar grade (mesmo `w×n`, 8 linhas).
3. Prévia extra: Idle nas **8 direções** em `tools/out/` (padrão magnemite/deploy da skill criar-skin).
4. **Changelog + `lang-pt.js`** só se o dono pedir publicar; shiny visível conta como mudança de jogo.

## Não fazer

- Não commitar nem deploy sem pedido.
- Não usar shiny da comunidade/canal oficial como alvo obrigatório — o jogo pode divergir de propósito.
- Não substituir o processo de **skin** (pasta `{id}/`, `skins.js`) por recolor global em `s/`.
- Não mostrar só uma espécie se a conversa é “linha do X”.

## Responder ao dono

Após gerar PNG: tabela curta (ideia × conceito × o que muda), caminho do arquivo em `tools/out/`, e perguntar qual opção aplicar (e se quer prévia 8 dir antes de gravar).
