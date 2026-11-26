#!/usr/bin/env python3
"""Prévia da lanterna com desgaste. Não grava a folha do jogo.

A abóbora lisa lia como recolor. Aqui a casca perde um pedaço, a vela
escorre e o caule (ou a vela apagada) quebra. O ferro continua fosco.
A espectral só troca a paleta deste desenho.

  python3 tools/magnemite_halloween_detalhe.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

P_DK = (104, 36, 8, 255)
CAVITY = (48, 14, 8, 255)
STEM_DK = (18, 58, 16, 255)
WAX_HI = (220, 204, 168, 255)
WAX = (168, 144, 104, 255)
WAX_DK = (96, 72, 44, 255)
THREAD = (88, 52, 36, 255)
WEB = (232, 226, 210, 255)
CLEAR = (0, 0, 0, 0)

# A espectral que o dono escolheu, mais a cera e o alinhavo deste desenho.
ESPECTRAL = {
    (255, 214, 112): (196, 244, 150),
    (232, 124, 28): (40, 168, 80),
    (176, 68, 12): (16, 92, 44),
    (104, 36, 8): (8, 44, 22),
    (132, 180, 68): (196, 160, 232),
    (42, 108, 32): (96, 48, 132),
    (18, 58, 16): (44, 20, 68),
    (48, 14, 8): (44, 8, 32),
    (255, 176, 40): (255, 72, 164),
    (255, 252, 220): (255, 214, 236),
    (52, 28, 14): (48, 16, 32),
    (255, 112, 24): (220, 36, 120),
    (255, 188, 48): (255, 112, 176),
    (255, 248, 208): (255, 220, 240),
    (215, 63, 0): (255, 176, 40),
    (0, 103, 183): (72, 216, 255),
    (31, 159, 231): (186, 244, 255),
    WAX_HI[:3]: (244, 214, 224),
    WAX[:3]: (188, 132, 156),
    WAX_DK[:3]: (112, 64, 84),
    THREAD[:3]: (72, 36, 88),
    WEB[:3]: (214, 206, 232),
}
KEEP = {
    (0, 0, 0),
    (176, 168, 152),
    (108, 104, 96),
    (64, 60, 56),
    (36, 34, 32),
}


def front(dex: int, w: int, h: int) -> Image.Image:
    im = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "halloween" / "Idle.png").convert("RGBA")
    return im.crop((0, 0, w, h))


def put(px, x, y, color):
    if px[x, y][3] < 128:
        raise SystemExit(f"pixel vazio em {(x, y)}")
    px[x, y] = color


def magnemite(src: Image.Image) -> Image.Image:
    im = src.copy()
    px = im.load()
    # Caule partido: sai o lado direito inteiro, não só um pixel.
    put(px, 12, 5, CLEAR)
    put(px, 13, 6, CLEAR)
    put(px, 12, 6, STEM_DK)
    # Pedaço faltando na bochecha, aberto até o contorno.
    put(px, 13, 10, CLEAR)
    put(px, 14, 10, CLEAR)
    put(px, 14, 11, CLEAR)
    put(px, 15, 11, CLEAR)
    put(px, 14, 12, CLEAR)
    put(px, 15, 12, CLEAR)
    put(px, 16, 12, CLEAR)
    put(px, 13, 11, CAVITY)
    # Dois pontos de alinhavo, um em cima e um embaixo, sem se encostar.
    put(px, 10, 9, THREAD)
    put(px, 9, 15, THREAD)
    # Cera escorrendo da janela, dois pixels, sem virar risco.
    put(px, 12, 15, WAX)
    put(px, 13, 15, WAX_DK)
    return im


def magneton(src: Image.Image) -> Image.Image:
    im = src.copy()
    px = im.load()
    # Cada esfera quebra de um jeito. A de cima perde a folha da direita.
    put(px, 17, 3, CLEAR)
    put(px, 17, 4, CLEAR)
    put(px, 15, 13, WAX_HI)
    put(px, 16, 13, WAX)
    # A da esquerda perde um pedaço na lateral, contorno incluído.
    put(px, 8, 15, CLEAR)
    put(px, 9, 15, CLEAR)
    put(px, 8, 16, CLEAR)
    put(px, 9, 16, CLEAR)
    put(px, 10, 15, CAVITY)
    # A da direita tem a casca comida e dois pontos de alinhavo, separados.
    put(px, 23, 15, CLEAR)
    put(px, 24, 15, CLEAR)
    put(px, 22, 15, CAVITY)
    put(px, 21, 16, THREAD)
    put(px, 19, 19, THREAD)
    return im


def magnezone(src: Image.Image) -> Image.Image:
    im = src.copy()
    px = im.load()
    # As duas velas apagadas voltam a ser cera. A da direita derreteu.
    for x, y in ((6, 10), (8, 10), (6, 11), (8, 11), (7, 12)):
        put(px, x, y, WAX)
    put(px, 7, 10, WAX_HI)
    put(px, 7, 11, WAX)
    put(px, 7, 13, WAX_DK)
    put(px, 26, 10, CLEAR)
    put(px, 27, 10, CLEAR)
    put(px, 25, 10, WAX_HI)
    put(px, 24, 10, WAX)
    put(px, 24, 11, WAX)
    put(px, 25, 11, WAX)
    put(px, 26, 11, WAX_DK)
    put(px, 25, 12, WAX_DK)
    put(px, 25, 13, WAX)
    # Pedaço faltando na borda direita, em degrau. O ímã ao lado fica.
    put(px, 25, 18, CLEAR)
    put(px, 26, 18, CLEAR)
    put(px, 28, 18, CLEAR)
    put(px, 29, 18, CLEAR)
    put(px, 30, 18, CLEAR)
    put(px, 27, 19, CLEAR)
    put(px, 25, 19, CAVITY)
    put(px, 26, 19, CAVITY)
    # Cera da janela grande, descendo três pixels.
    put(px, 16, 22, WAX_HI)
    put(px, 16, 23, WAX)
    put(px, 16, 24, WAX_DK)
    # Teia no pé esquerdo: um canto, não uma linha atravessando a perna.
    put(px, 3, 20, WEB)
    put(px, 4, 20, WEB)
    put(px, 4, 19, WEB)
    # Rachadura curta, em degrau, longe dos gomos.
    put(px, 10, 16, P_DK)
    put(px, 9, 17, P_DK)
    # Alinhavo ao lado da mordida. Nenhum ponto encosta no outro.
    put(px, 22, 16, THREAD)
    put(px, 24, 17, THREAD)
    put(px, 25, 20, THREAD)
    return im


def recolor(im: Image.Image) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0 or (r, g, b) in KEEP:
                continue
            nxt = ESPECTRAL.get((r, g, b))
            if nxt is None:
                missing.add((r, g, b))
                continue
            px[x, y] = (*nxt, 255)
    if missing:
        raise SystemExit(f"sem mapa para {sorted(missing)}")
    return out


def dark_runs(im: Image.Image) -> int:
    """Maior risco escuro contínuo. O oco da mordida entra na conta."""
    px = im.load()
    w, h = im.size
    dark = {P_DK[:3], CAVITY[:3]}
    longest = 1
    for x in range(w):
        run = 0
        for y in range(h):
            if px[x, y][3] >= 128 and px[x, y][:3] in dark:
                run += 1
                longest = max(longest, run)
            else:
                run = 0
    for y in range(h):
        run = 0
        for x in range(w):
            if px[x, y][3] >= 128 and px[x, y][:3] in dark:
                run += 1
                longest = max(longest, run)
            else:
                run = 0
    return longest


def cell(im: Image.Image, scale: int, w: int, h: int) -> Image.Image:
    box = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    tile = 12
    draw = ImageDraw.Draw(box)
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            fill = (46, 40, 54, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 26, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox())
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2 + 8))
    return box


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    made = [
        ("Magnemite", "caule partido, bochecha comida, cera", magnemite(front(81, 24, 32))),
        ("Magneton", "cada esfera quebrada de um jeito", magneton(front(82, 32, 40))),
        ("Magnezone", "vela derretida, borda comida, alinhavo", magnezone(front(462, 32, 56))),
    ]
    for name, _note, im in made:
        run = dark_runs(im)
        if run > 2:
            raise SystemExit(f"{name}: risco escuro de {run}px")
        print(name, "risco", run)

    pad = 16
    cell_w, cell_h = 280, 360
    label_h = 52
    head = 72
    width = pad + 2 * cell_w + pad
    height = head + 3 * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    draw.text((pad, 14), "Lanterna gasta — normal e espectral", font=font, fill=(244, 236, 220, 255))
    draw.text((pad, 44), "O ferro fica. A casca perde pedaço, a cera escorre e o caule quebra.", font=small, fill=(176, 164, 148, 255))
    draw.text((pad, head), "Normal", font=font, fill=(244, 236, 220, 255))
    draw.text((pad + cell_w + pad, head), "Espectral", font=font, fill=(244, 236, 220, 255))
    for row, (name, note, im) in enumerate(made):
        y = head + 36 + row * (label_h + cell_h)
        shiny = recolor(im)
        for col, painted in enumerate((im, shiny)):
            x = pad + col * (cell_w + pad)
            draw.text((x, y), name, font=small, fill=(244, 236, 220, 255))
            draw.text((x, y + 20), note, font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(painted, 8, cell_w, cell_h), (x, y + label_h))
        im.resize((im.width * 10, im.height * 10), Image.NEAREST).save(OUT / f"{name.lower()}-halloween-detalhe-10x.png")
        shiny.resize((shiny.width * 10, shiny.height * 10), Image.NEAREST).save(
            OUT / f"{name.lower()}-halloween-espectral-10x.png"
        )
    path = OUT / "magnemite-linha-halloween-detalhe.png"
    canvas.save(path)
    print("ok", path)


if __name__ == "__main__":
    main()
