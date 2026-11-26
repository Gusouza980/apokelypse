# Folhas de sprite — definições obrigatórias para um Pokémon novo

Guia para produzir e cadastrar as **folhas de animação** que o motor exige para um Pokémon aparecer desenhado no jogo.

**Escopo:** `assets/pokemon/{dex}/` + a entrada em `G.SPRITE_META` (`js/data/sprites-meta.js`). Sem essa entrada, o dex pode existir na Pokédex e mesmo assim **não** entra no gacha, no selvagem, na fenda nem como aliado.

Isto não é CSS. “Folha” aqui é a sprite sheet no formato SpriteCollab / Mundo Misterioso.

Brief para quem só vai desenhar (sem cadastrar): [`docs/prompt-folhas-monstro-novo.md`](prompt-folhas-monstro-novo.md). Skin que recolore uma folha já aceita: skill `pokesurvivor-criar-skin` — a skin **não** muda `w`, `h`, `n` nem a âncora.

---

## Fluxo (da folha até o pixel na tela)

```mermaid
sequenceDiagram
  participant PNG as assets/pokemon/{dex}/{Anim}.png
  participant M as G.SPRITE_META
  participant S as sprites.js
  participant A as Animator

  Note over M: w, h, n, r, d, ax, ay, s, sh
  A->>S: sheet(dex, anim, shiny)
  S->>M: animMeta — qual retângulo cortar
  S->>PNG: Image em assets/pokemon/{dex}/[s/]{Anim}.png
  A->>A: update(dt) avança o quadro com d[i] em 1/60 s
  A->>A: draw — pés em (x, y) usando ax, ay
```

O loader **não mede** o PNG para descobrir a grade. Ele confia na meta e recorta `n` colunas de `w` por `r` linhas de `h`. PNG e meta divergentes = quadro cortado, direção errada ou bolinha cinza de reserva.

Ponto de desenho: `G.Sprites.Animator` em `js/core/sprites.js`. Escala fixa `PX = 2` (1 px de arte = 2 px de mundo). O canvas da run desenha com `imageSmoothingEnabled = false`.

---

## Arquivos

| Papel | Arquivo | O que fazer aqui |
|-------|---------|------------------|
| **Folhas** | `assets/pokemon/{dex}/{Anim}.png` | Sete nomes exatos. `{dex}` é o número da Pokédex, sem zeros à esquerda (`4`, não `0004`). |
| **Shiny** | `assets/pokemon/{dex}/s/{Anim}.png` | Os mesmos sete, só se houver shiny. Mesma grade da forma normal, salvo o caso raro de `sa`. |
| **Geometria** | `js/data/sprites-meta.js` → `G.SPRITE_META[dex]` | **Gerado** por `tools/fetch_sprites.py`. Não editar a linha à mão sem gravar o mesmo objeto em `tools/cache/{dex}.json` — o script reescreve o arquivo inteiro a partir do cache e do SpriteCollab, e uma linha só no `.js` **some**. |
| **Flutua** | `tools/hover_flags.py` | Relê o Idle e grava `hv: 1` em quem não toca o chão. Pode rodar depois da meta pronta. |
| **Loader** | `js/core/sprites.js` | Não muda para um Pokémon comum. Lê a meta e o caminho acima. |
| **Script no dev** | `dev.html` | `sprites-meta.js` antes de `js/core/sprites.js`. Pokémon comum não pede script novo. |
| **Ficha (fora da folha)** | `js/data/pokedex.js`, `js/data/evo.js` | Também gerados (`tools/fetch_pokedex.py`, `tools/fetch_evo.py`). A Pokédex só lista quem tem Idle + Walk + Attack no SpriteCollab. Sem ficha, a folha existe e ninguém a sorteia. |
| **Protótipo sem mexer nos gerados** | `js/data/dev-sprite-lab.js` | Dex `9999`, só com `?dev`. Espelha o contrato desta página em `PACK`. |

Origem das folhas oficiais: [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) (CC BY-NC 4.0), baixadas por `python tools/fetch_sprites.py` ou `python tools/fetch_sprites.py {dex} {dex}`.

---

## Grade (igual em toda folha)

| Eixo | Regra |
|------|--------|
| Colunas | Um quadro por coluna. Quantidade = `n` daquela animação. |
| Linhas | **Sempre 8.** `r` na meta é `8`. |
| Largura do PNG | `w × n` |
| Altura do PNG | `h × 8` |
| Dentro da mesma animação | Todo quadro e toda direção usam o mesmo `w` e o mesmo `h`. |
| Entre animações | `w`, `h` e `n` **podem** mudar. A âncora é o que mantém o pé no mesmo ponto do mundo. |

### Ordem das linhas (de cima para baixo, índice 0–7)

O motor escolhe a linha com `dirFromAngle`. A ordem não é negociável:

| `r` | Direção |
|-----|---------|
| 0 | Baixo (frente, olhando para o jogador da câmera) |
| 1 | Baixo-direita |
| 2 | Direita |
| 3 | Cima-direita |
| 4 | Cima (costas) |
| 5 | Cima-esquerda |
| 6 | Esquerda |
| 7 | Baixo-esquerda |

Se `r` for menor que 8, as direções que sobram repetem a última linha (`Math.min(dir, r - 1)`). Entregar 4 direções e espelhar no código **não** existe.

---

## Sete animações — nome do arquivo é a chave

O `Animator` pede o nome em inglês, com esta capitalização. Outro nome não é lido.

| Arquivo | Quem pede | O que a pose precisa mostrar |
|---------|-----------|------------------------------|
| `Idle.png` | Parado, stun, gelo, e **reserva** enquanto outra folha carrega. Também define raio de corpo e altura da barra de vida. | Respiração, piscar, cauda ou chama. Poucos quadros. |
| `Walk.png` | Andando (`loop`). A velocidade da folha escala com a velocidade da entidade. | Ciclo que fecha no último quadro de volta ao primeiro. |
| `Attack.png` | Golpe próximo: `melee`, `nova`, `pulse`, `dash`, `gust`, `sting`. Inimigo no contato. | Antecipação → impacto → volta. Pode ter quadro maior. |
| `Shoot.png` | Disparo: `beam`, `projectile`, `boomerang`, `chain`, `cone`, `sweep`. | O efeito sai da boca, da mão ou do núcleo **na direção da linha**. |
| `Charge.png` | Preparo: `windup`, `burrow`, `aura`, `buff`, `orbit`, `mine`, `meteor`, `turret`. Evolução também usa. | Encolher, brilhar ou concentrar. |
| `Hurt.png` | Dano no inimigo (`play`, uma vez). | Recuo curto. O habitual no catálogo é 2 quadros. |
| `Faint.png` | Morte do jogador e do inimigo, com `{ hold: true }`. | Cambaleia e fica no chão. O **último quadro permanece** na tela. |

`trail` no jogador usa `Walk` e não relança pose a cada poça.

Quem baixa do SpriteCollab (`tools/fetch_sprites.py`) **não inclui** o dex se faltar `Idle`, `Walk` ou `Attack` no tracker. As outras quatro, se a fonte não tiver, são copiadas de um substituto (`Shoot`←`Attack`, `Charge`←`Idle`, `Hurt`←`Idle`, `Faint`←`Hurt`). Arte nova feita à mão entrega as **sete** de verdade: um `Shoot` que é o `Attack` repetido passa no loader e mente na hora do disparo.

Se a meta não tem a chave pedida, o loader troca por `Idle` e, sem `Idle`, por `Walk`. Sem as duas, `draw` pinta uma bolinha (`#6b7a94`) no lugar do Pokémon.

---

## Campos obrigatórios em `G.SPRITE_META[dex]`

Exemplo real (Bulbasaur, dex 1), condensado:

```javascript
1: {
  s: 1,
  sh: 1,
  a: {
    Idle:   { w: 32, h: 40, n: 3,  r: 8, d: [40, 6, 6], ax: 15.5, ay: 23.5 },
    Walk:   { w: 40, h: 40, n: 6,  r: 8, d: [4, 4, 4, 4, 4, 4], ax: 19.5, ay: 23.5 },
    Attack: { w: 64, h: 72, n: 11, r: 8, d: [4, 2, 4, 2, 2, 2, 2, 2, 2, 2, 4], ax: 31.5, ay: 39.5 }
    // Shoot, Charge, Hurt, Faint — mesma forma
  }
}
```

### Por Pokémon

| Campo | Obrigatório | Efeito no jogo |
|-------|-------------|----------------|
| `a` | Sim | Mapa das sete animações. Sem `a.Idle` e sem `a.Walk`, não desenha. |
| `s` | Sim | Tamanho da sombra no chão. Inteiro `0`, `1` ou `2`. O raio horizontal da elipse é `[5, 8, 12][s]` px de arte, vezes `PX` (2) e a escala da entidade. A elipse é achatada (`ry = rx × 0,42`) e sai **no ponto dos pés**, não no centro do quadro. Meta ausente usa `1`. |
| `sh` | Se houver shiny | `1` liga `assets/pokemon/{dex}/s/`. Sem `sh`, o pedido shiny é ignorado e sai a forma normal. |
| `sa` | Só se o shiny tiver outra grade | Objeto no mesmo formato de `a`, **apenas** as animações cuja geometria difere (Pidgey e Raichu têm `sa.Faint` porque o shiny reusa a grade do Hurt). O resto do shiny herda `a`. |
| `sm` | Só se faltar folha shiny | Lista de nomes (`["Shoot", "Faint"]`) que **não** existem em `s/`. O pedido dessas animações cai no `Idle` shiny (ou `Walk`). **Não** volta para o PNG normal daquela animação. |
| `hv` | Se o corpo não toca o chão no Idle | `1` = passa por cima de pedra e água (`G.Sprites.hovers`). Tipo Voador **não** implica `hv`: Pidgey caminha. Quem marca é `tools/hover_flags.py`: no quadro 0 da linha 0 do Idle, se o pixel opaco mais baixo fica 1 px ou mais **acima** de `ay`, grava `hv`. |

`vs` (escala extra de desenho, entre 0 e 2) existe em mega, skin com folha própria e no lab `9999`. A folha base de um Pokémon comum **não** usa `vs`. Não pré-escalar o PNG para “ficar maior”: isso dobra a memória da folha e desalinha a âncora.

### Por animação (dentro de `a`, e de `sa` quando houver)

Todos obrigatórios em cada animação presente:

| Campo | Significado | Se estiver errado |
|-------|-------------|-------------------|
| `w`, `h` | Largura e altura de **um** quadro, em px de arte. | O recorte come o quadro vizinho ou deixa faixa vazia. |
| `n` | Número de colunas usadas. | Quadro a mais é ignorado. Quadro a menos lê fora da imagem. |
| `r` | Número de linhas. No jogo, **8**. | Direção alta repete a última linha. |
| `d` | Duração de cada quadro em ticks de **1/60 s**. Comprimento = `n`. Cada valor **> 0**. | `0`, ausente ou array curto: o `Animator` para naquele quadro e a animação não avança (`update` zera `t` e sai). |
| `ax`, `ay` | Ponto dos pés **dentro do quadro**. Origem = canto superior esquerdo. Pode ser `.5`. | O sprite pula ao trocar Idle → Walk → Attack, a sombra fica fora dos pés e a barra de vida flutua. |

Desenho: com escala `k = 2 × scaleDaEntidade`, o canto do quadro vai para `(x - ax × k, y - ay × k)`, e `(x, y)` são os pés no mundo.

`d` típico no catálogo: Idle com um quadro longo (~30–40) e piscadas curtas; Walk em 4–8; Attack com o impacto em ticks de 1–2; Hurt `[2, 8]`; Faint que deita no fim. O `hold` da morte já congela o último quadro — um `d` enorme no fim não substitui o desenho de “deitado”.

### O que a meta do Idle ainda controla

- **Raio de colisão** (`bodyRadius`): `clamp(w × 0,22, 5, 26) × 2 × escala`. Idle muito largo empurra o corpo.
- **Altura da barra e dos números** (`bodyHeight`): `ay × 2 × escala`. `ay` é a distância dos pés até o topo útil, não a altura do PNG.

Por isso o Idle de frente é a folha que se mede primeiro.

---

## Âncora (a regra que mais quebra folha nova)

Em **cada** animação e **cada** direção, o mesmo ponto do corpo (os pés, ou o centro da sombra se flutua) cai no pixel `(ax, ay)` daquele quadro.

Attack e Shoot podem ser maiores. O impacto cresce para fora; os pés não sobem nem descem dentro do quadro. Se o quadro cresce 16 px para cada lado e 16 px para cima, `ax` e `ay` sobem esses 16 px em relação ao Idle — o pé continua no mesmo lugar do mundo.

Conferir: sobrepor o quadro 0 do Idle e do Walk na mesma direção. O pé não pode andar 1 px entre os dois. O gerador oficial tira `ax, ay` do centro opaco do `-Shadow.png` do SpriteCollab; arte nova escolhe o pixel do pé à mão e **repete** nas oito linhas.

`hv` e a âncora conversam: em quem flutua, `ay` fica **abaixo** do corpo (a sombra é mais baixa que o pixel opaco). Se você encostar `ay` no corpo de um flutuador, `hover_flags.py` tira o `hv` e ele passa a colidir com pedra.

---

## Shiny

- Pasta `s/` com os mesmos sete nomes.
- Mesmos `w`, `h`, `n`, `r`, `ax`, `ay` e o mesmo `d`, salvo entrada explícita em `sa`.
- Só troca paleta. Não redesenha silhueta, não desloca o pé, não muda o número de quadros.
- `sh: 1` na meta. Sem isso o jogo nem pede o arquivo.
- Faíscas douradas em volta do corpo são do `Animator` (`drawSparkles`). Não desenhar brilho na folha.

---

## PNG

- Um arquivo por animação. Não empilhar animações no mesmo PNG.
- Paleta (modo P), no máximo 256 cores. O `fetch_sprites.py` grava assim de propósito: a folha ocupa cerca da metade e o índice transparente vem primeiro.
- Índice 0 = transparente por completo. Sem alpha suave, sem anti-alias, sem borda cinza de redimensionamento.
- Vizinho mais próximo ao exportar. Nunca bilinear.
- O loader do navegador até aceita RGBA, mas o contrato do projeto é a paleta. Folha de IA em RGBA com outro tamanho não entra (há exemplo solto que **não** serve de modelo: ver a skill de skin).

Estilo de arte (contorno de 1 px, 3–5 tons por material, oito direções desenhadas, sem faixa escura atravessando o torso): o brief em [`docs/prompt-folhas-monstro-novo.md`](prompt-folhas-monstro-novo.md). Idle jogável típico ~24–40 px de largura; criatura grande ~48–56 px de altura no Idle. Lê bem em 2×.

---

## Variantes (mesmo contrato, outro registro)

Não usar estes caminhos para o Pokémon base.

| Variante | Pasta | Registro | Nota |
|----------|-------|----------|------|
| Mega | `assets/pokemon/{dex}/mega/` e `mega/s/` | `G.MEGA_SPRITE` em `js/data/mega-sprites.js` (`tools/fetch_mega_sprites.py`) | Mesmos campos. `vs` opcional, 0–2, só escala o desenho. |
| Skin que **reusa** a grade | `assets/pokemon/{dex}/{id}/` | `SKIN_FORMS` + `G.Skins`. Geometria continua `G.SPRITE_META[dex]` | Não criar `w`/`h` novos. |
| Skin com folha própria | a mesma pasta da skin | `G.SKIN_SPRITE` em `js/data/skin-sprites.js` | Só quando a silhueta não cabe na meta base (Giratina Origen, dex 487). |
| Kyurem Branco / Negro | `assets/pokemon/646/white/` e `black/` | `G.KYUREM_FORM` | Dex fixo 646. |

---

## Testar

1. Servidor: `bash tools/dev_server.sh` → `http://127.0.0.1:5599/dev.html?dev` (se a 5599 já escuta, não subir outro).
2. No console, com o dex no lugar: `G.SPRITE_META[4]` e `G.Sprites.preload([4])`.
3. Conferir pixel a pixel, antes de jogar: largura do PNG === `w * n`, altura === `h * 8`, `d.length === n`, todo `d[i] > 0`.
4. Na run (menu com esse companheiro, ou selvagem desse dex): Idle parado, Walk ao mover, um golpe `Attack` e um `Shoot`, dano (`Hurt` no inimigo), morte (`Faint` segura o último quadro). Trocar de animação não pode fazer o corpo pular.
5. Shiny: a faísca aparece e o pé continua no mesmo pixel da forma normal.
6. Se `hv` deveria estar ligado: andar por cima de água rasa e de pedra. Se não deveria: os dois bloqueiam.

Protótipo de folha que ainda não deve ir para a Pokédex: dex `9999` em `js/data/dev-sprite-lab.js` (`?dev`), em vez de enfiar linha temporária em `sprites-meta.js`.

---

## Checklist — Pokémon novo

1. Sete PNG em `assets/pokemon/{dex}/`, nomes exatos, 8 linhas, paleta, índice 0 transparente.
2. Tabela `w`, `h`, `n`, `r: 8`, `d` (tamanho `n`, valores > 0), `ax`, `ay` — e o PNG bate com `w × n` por `h × 8`.
3. O pé (ou a sombra, se flutua) no mesmo pixel lógico nas sete animações e nas oito direções.
4. Entrada em `G.SPRITE_META` **e** o mesmo objeto em `tools/cache/{dex}.json`, para o próximo `fetch_sprites.py` não apagar.
5. `s` em `0`, `1` ou `2`. `sh: 1` só com a pasta `s/` completa (ou `sm` listando o que falta de propósito).
6. `python tools/hover_flags.py` se o corpo não pisa no `ay`.
7. Ficha em `js/data/pokedex.js` e linha em `js/data/evo.js` se o monstro for jogável. Esses dois arquivos são gerados: uma linha só neles também some no próximo fetch. Pokémon oficial que o Collab passou a ter: `fetch_sprites.py` daquele dex, depois `fetch_pokedex.py` e `fetch_evo.py`.
8. `js/data/changelog.js` (ES + EN) e a mesma frase inteira em `js/data/lang-pt.js`, se o jogador for ver o Pokémon novo.

**Não** editar `index.html`. **Não** editar `sprites-meta.js` “só desta vez” sem o cache. **Não** mudar `js/core/sprites.js` para abrir exceção de grade.

---

## Modelo para preencher antes de cadastrar

```json
{
  "s": 1,
  "sh": 0,
  "hv": 0,
  "a": {
    "Idle":   { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] },
    "Walk":   { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] },
    "Attack": { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] },
    "Shoot":  { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] },
    "Charge": { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] },
    "Hurt":   { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] },
    "Faint":  { "w": 0, "h": 0, "n": 0, "r": 8, "ax": 0, "ay": 0, "d": [] }
  }
}
```

`d[i]` é a duração do quadro `i` em 1/60 s. `sh: 1` exige os sete PNG em `s/`. `sa` só entra se algum desses números mudar no shiny.
