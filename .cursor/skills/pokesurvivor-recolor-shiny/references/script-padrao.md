# Script padrão — prévia de shiny

## Esqueleto mínimo (Python + Pillow)

```python
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
FRAMES = {dex: (w, h), ...}  # Idle quadro 0, de sprites-meta.js
KEEP = {(0, 0, 0), (255, 255, 255), ...}

def front(dex: int, shiny: bool = False) -> Image.Image:
    folder = ROOT / "assets" / "pokemon" / str(dex)
    path = folder / ("s/Idle.png" if shiny else "Idle.png")
    im = Image.open(path).convert("RGBA")
    w, h = FRAMES[dex]
    return im.crop((0, 0, w, h))

def recolor(im, table: dict) -> Image.Image:
    # KEEP passa; cor ausente em table -> SystemExit com lista
    ...

def cell(im, scale, w, h) -> Image.Image:
    # tabuleiro 10px + composite centralizado, NEAREST
    ...
```

## Extrair paleta (rodar uma vez por dex)

```bash
python3 - <<'PY'
from pathlib import Path
from PIL import Image
from collections import Counter
for dex in [7, 8, 9]:
    c = Counter()
    for anim in ("Idle","Walk","Attack","Shoot","Charge","Hurt","Faint"):
        im = Image.open(Path("assets/pokemon")/str(dex)/f"{anim}.png").convert("RGBA")
        for r,g,b,a in im.getdata():
            if a and (r,g,b) not in {(0,0,0),(255,255,255)}:
                c[(r,g,b)] += 1
    print(dex, *sorted(c), sep="\n  ")
PY
```

Validar o mapa recolorindo **cada** animação antes de `--apply`.

## Mapas por linha

Quando `87,103,183` no Wartortle equivale a `0,103,183` no Squirtle, não reutilizar um único `dict` — defina `TEMA_LINE = {7: {...}, 8: {...}, 9: {...}}`.

Ordem típica de rampa:
- corpo: claro → meio → sombra (todos os azuis/tons de pele do estágio);
- casco: escuro → claro (marrons, carambolas do estágio);
- cinza de barriga → tom que combine com o tema;
- vermelho/laranja: manter se ainda ler; mudar se sumir no corpo novo.

## `to_paletted` (gravar no jogo)

Copiar de `tools/pichu_shiny_opcoes.py` (`to_paletted`, `apply_sheet`): índice 0 transparente, modo `P`, `transparency=0`, tamanho da folha igual à normal.

## Saídas esperadas

| Arquivo | Conteúdo |
|---------|----------|
| `tools/out/{especie}-shiny-opcoes.png` | Normal, Atual, ~5 ideias (forma base) |
| `tools/out/{especie}-linha-shiny-....png` | Normal + favoritas × estágios |
| `tools/out/{especie}-shiny-idle-dirs.png` | Após aplicar: 8 dir × estágio |

## Exemplo de nomes de tema (Squirtle, água/tartaruga)

| Tema | Âncora espécie/tipo |
|------|---------------------|
| Marinha | tartaruga marinha, casco âmbar |
| Coral | recife, pele salmão, casco turquesa |
| Biolum. | fundo do mar, casco ciano |
| Pérola | madrepérola, lavanda e nacre |
| Pântano | charco, musgo |

O agente deve inventar lista **nova** para cada Pokémon — esta tabela é só formato.
