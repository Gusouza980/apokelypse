#!/usr/bin/env python3
"""Prévia de frente do Mewtwo com chifres no lugar das orelhas.

Não grava folha do jogo. Só o quadro 0 do Idle, de frente, em tools/out.
As orelhas saem. Os chifres são pixels novos, maiores que as orelhas.

  python3 tools/mewtwo_chifres_preview.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
IDLE = ROOT / "assets" / "pokemon" / "150" / "Idle.png"

INK = (0, 0, 0, 255)
# Queratina escura. Crista quente só no lado da luz; a raiz é quase preta.
HI = (188, 136, 108, 255)
MID = (118, 66, 56, 255)
LO = (72, 38, 40, 255)
DEEP = (40, 20, 24, 255)

# Chifre esquerdo, já com a cor. A ponta abre para fora e a base
# entra na testa. K contorno, H crista, M meio, L sombra, D raiz.
# A linha de baixo (y12) é desenhada à parte: o contorno extra da
# base não pode ser copiado da esquerda para a direita.
LEFT = {
    (3, 2): "K",
    (3, 3): "K", (4, 3): "H", (5, 3): "K",
    (4, 4): "K", (5, 4): "H", (6, 4): "K",
    (4, 5): "K", (5, 5): "H", (6, 5): "M", (7, 5): "K",
    (5, 6): "K", (6, 6): "H", (7, 6): "M", (8, 6): "K",
    (5, 7): "K", (6, 7): "H", (7, 7): "M", (8, 7): "L", (9, 7): "K",
    (6, 8): "K", (7, 8): "H", (8, 8): "M", (9, 8): "L", (10, 8): "K",
    (6, 9): "K", (7, 9): "M", (8, 9): "L", (9, 9): "D", (10, 9): "D", (11, 9): "K",
    (7, 10): "K", (8, 10): "L", (9, 10): "D", (10, 10): "D", (11, 10): "D", (12, 10): "K",
    (8, 11): "K", (9, 11): "D", (10, 11): "D", (11, 11): "D", (12, 11): "D", (13, 11): "K",
}
# Base cravada na testa. O lado de fora leva contorno; o miolo encosta
# na pele, sem um traço preto cortando o chifre.
LEFT_ROOT = {
    (8, 12): "K", (9, 12): "K",
    (10, 12): "D", (11, 12): "D", (12, 12): "D",
    (13, 12): "K",
}
RIGHT_ROOT = {
    (17, 12): "K",
    (18, 12): "D", (19, 12): "D", (20, 12): "D",
    (21, 12): "K", (22, 12): "K",
}
TONE = {"K": INK, "H": HI, "M": MID, "L": LO, "D": DEEP}


def mirror(x: int) -> int:
    """Espelha no eixo do crânio (x10↔x20)."""
    return 30 - x


def pixels():
    """Esq + dir. No direito, a cor clara continua no lado esquerdo do chifre."""
    out = dict(LEFT)
    rows = {}
    for (x, y), tone in LEFT.items():
        rows.setdefault(y, []).append((x, tone))
    for y, cells in rows.items():
        cells.sort()
        tones = [t for _, t in cells]
        # Espelha a forma. O degradê não espelha: claro à esquerda, escuro à direita.
        xs = [mirror(x) for x, _ in cells]
        xs.sort()
        for x, tone in zip(xs, tones):
            out[(x, y)] = tone
    out.update(LEFT_ROOT)
    out.update(RIGHT_ROOT)
    # Vale entre os chifres: o topo da testa, um px abaixo da base.
    for x in range(14, 17):
        out[(x, 12)] = "K"
    return out


def paint(frame: Image.Image) -> Image.Image:
    im = frame.copy()
    px = im.load()
    # Orelhas e o vão entre elas. Somem antes de entrar o chifre.
    for y in (10, 11, 12):
        for x in range(32):
            px[x, y] = (0, 0, 0, 0)
    for (x, y), tone in pixels().items():
        px[x, y] = TONE[tone]
    return im


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sheet = Image.open(IDLE).convert("RGBA")
    src = sheet.crop((0, 0, 32, 64))
    out = paint(src)

    pts = pixels()
    ear_box = {(x, y) for y in (10, 11) for x in list(range(9, 13)) + list(range(17, 21))}
    body = {
        (255, 255, 255, 255),
        (215, 223, 223, 255),
        (151, 159, 167, 255),
        (71, 103, 111, 255),
    }
    px = out.load()
    leftovers = [p for p in ear_box if px[p] in body]
    if leftovers:
        raise SystemExit(f"orelha ainda visível em {leftovers}")
    # O traço da testa não pode ter furo entre os chifres.
    for x in range(8, 23):
        if px[x, 12][3] == 0:
            raise SystemExit(f"furo na testa em {(x, 12)}")

    ys = [y for _, y in pts]
    xs_l = [x for (x, _), tone in LEFT.items()]
    height = max(ys) - min(ys) + 1
    width = max(xs_l) - min(xs_l) + 1
    if height <= 2 or width <= 4:
        raise SystemExit(f"chifre pequeno demais: {width}x{height}")

    bb = out.getbbox()
    pad = 6
    crop = out.crop((
        max(0, bb[0] - pad),
        max(0, bb[1] - pad),
        min(out.width, bb[2] + pad),
        min(out.height, bb[3] + pad),
    ))
    scale = 12
    big = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    bg = Image.new("RGBA", big.size, (72, 76, 88, 255))
    bg.alpha_composite(big)
    dest = OUT / "mewtwo-chifres-frente.png"
    bg.save(dest)
    print(f"ok {dest} chifre {width}x{height}px (orelha era 4x2)")


if __name__ == "__main__":
    main()
