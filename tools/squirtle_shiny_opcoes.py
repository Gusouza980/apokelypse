#!/usr/bin/env python3
"""Ideias de shiny da linha Squirtle. Só troca a paleta do Idle de frente.

O contorno preto, o olho branco e o brilho creme do jato (Hurt) ficam.
A casco (marrom) e o corpo (azul) mudam juntos, com lógica de tartaruga aquática.

  python3 tools/squirtle_shiny_opcoes.py           # sete opções, só Squirtle
  python3 tools/squirtle_shiny_opcoes.py linha     # Coral, Biolum. e Pérola na linha
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
FRAMES = {7: (32, 32), 8: (24, 40), 9: (40, 40)}

KEEP = {(0, 0, 0), (255, 255, 255), (255, 231, 159)}

# Corpo: claro, meio, sombra. Casco: escuro, claro. Barriga, bochecha, olho.
MARINHA = {
    (127, 207, 255): (184, 228, 196),
    (31, 159, 231): (96, 176, 132),
    (0, 103, 183): (32, 104, 72),
    (215, 223, 223): (214, 244, 220),
    (127, 143, 151): (48, 120, 88),
    (191, 119, 39): (156, 96, 40),
    (223, 175, 103): (220, 168, 96),
    (175, 183, 191): (236, 220, 180),
    (159, 0, 0): (159, 0, 0),
    (215, 63, 0): (228, 120, 48),
    (255, 135, 95): (255, 168, 104),
}
CORAL = {
    (127, 207, 255): (255, 196, 176),
    (31, 159, 231): (232, 128, 112),
    (0, 103, 183): (168, 72, 88),
    (215, 223, 223): (255, 224, 208),
    (127, 143, 151): (200, 96, 104),
    (191, 119, 39): (24, 140, 152),
    (223, 175, 103): (96, 204, 212),
    (175, 183, 191): (255, 240, 228),
    (159, 0, 0): (180, 24, 64),
    (215, 63, 0): (255, 196, 64),
    (255, 135, 95): (255, 220, 120),
}
BIOLUM = {
    (127, 207, 255): (120, 88, 220),
    (31, 159, 231): (64, 40, 168),
    (0, 103, 183): (28, 16, 96),
    (215, 223, 223): (180, 160, 255),
    (127, 143, 151): (40, 24, 120),
    (191, 119, 39): (0, 148, 168),
    (223, 175, 103): (72, 236, 240),
    (175, 183, 191): (200, 216, 255),
    (159, 0, 0): (255, 64, 200),
    (215, 63, 0): (0, 255, 220),
    (255, 135, 95): (120, 255, 240),
}
PEROLA = {
    (127, 207, 255): (236, 220, 248),
    (31, 159, 231): (196, 168, 224),
    (0, 103, 183): (128, 96, 168),
    (215, 223, 223): (252, 244, 255),
    (127, 143, 151): (160, 128, 192),
    (191, 119, 39): (212, 140, 176),
    (223, 175, 103): (255, 216, 232),
    (175, 183, 191): (255, 252, 255),
    (159, 0, 0): (168, 64, 120),
    (215, 63, 0): (255, 200, 140),
    (255, 135, 95): (255, 228, 200),
}
PANTANO = {
    (127, 207, 255): (148, 168, 104),
    (31, 159, 231): (96, 120, 64),
    (0, 103, 183): (48, 68, 36),
    (215, 223, 223): (176, 192, 140),
    (127, 143, 151): (72, 88, 48),
    (191, 119, 39): (72, 56, 36),
    (223, 175, 103): (120, 96, 60),
    (175, 183, 191): (156, 144, 112),
    (159, 0, 0): (120, 48, 32),
    (215, 63, 0): (168, 128, 48),
    (255, 135, 95): (196, 156, 72),
}

# Mesma lógica nos três estágios: azul vira corpo novo, marrom vira casco novo.
CORAL_LINE = {
    7: CORAL,
    8: {
        (183, 207, 255): (255, 196, 176),
        (135, 159, 255): (232, 128, 112),
        (87, 103, 183): (168, 72, 88),
        (119, 63, 0): (8, 104, 120),
        (175, 103, 31): (24, 140, 152),
        (223, 119, 31): (48, 168, 176),
        (255, 151, 71): (96, 204, 212),
        (223, 175, 103): (128, 224, 228),
        (183, 191, 199): (255, 240, 228),
    },
    9: {
        (183, 207, 255): (255, 196, 176),
        (103, 135, 175): (232, 128, 112),
        (79, 95, 151): (200, 100, 104),
        (55, 63, 143): (168, 72, 88),
        (119, 63, 0): (8, 104, 120),
        (175, 103, 31): (24, 140, 152),
        (223, 175, 103): (96, 204, 212),
        (183, 191, 199): (255, 240, 228),
    },
}
BIOLUM_LINE = {
    7: BIOLUM,
    8: {
        (183, 207, 255): (120, 88, 220),
        (135, 159, 255): (64, 40, 168),
        (87, 103, 183): (28, 16, 96),
        (119, 63, 0): (0, 96, 112),
        (175, 103, 31): (0, 148, 168),
        (223, 119, 31): (32, 176, 196),
        (255, 151, 71): (72, 236, 240),
        (223, 175, 103): (120, 255, 248),
        (183, 191, 199): (200, 216, 255),
    },
    9: {
        (183, 207, 255): (120, 88, 220),
        (103, 135, 175): (80, 56, 190),
        (79, 95, 151): (64, 40, 168),
        (55, 63, 143): (28, 16, 96),
        (119, 63, 0): (0, 96, 112),
        (175, 103, 31): (0, 148, 168),
        (223, 175, 103): (72, 236, 240),
        (183, 191, 199): (200, 216, 255),
    },
}
PEROLA_LINE = {
    7: PEROLA,
    8: {
        (183, 207, 255): (236, 220, 248),
        (135, 159, 255): (196, 168, 224),
        (87, 103, 183): (128, 96, 168),
        (119, 63, 0): (160, 96, 132),
        (175, 103, 31): (212, 140, 176),
        (223, 119, 31): (228, 168, 200),
        (255, 151, 71): (255, 216, 232),
        (223, 175, 103): (255, 232, 244),
        (183, 191, 199): (255, 252, 255),
    },
    9: {
        (183, 207, 255): (236, 220, 248),
        (103, 135, 175): (216, 192, 236),
        (79, 95, 151): (196, 168, 224),
        (55, 63, 143): (128, 96, 168),
        (119, 63, 0): (160, 96, 132),
        (175, 103, 31): (212, 140, 176),
        (223, 175, 103): (255, 216, 232),
        (183, 191, 199): (255, 252, 255),
    },
}


def front(dex: int, shiny: bool = False) -> Image.Image:
    folder = ROOT / "assets" / "pokemon" / str(dex)
    path = folder / "s" / "Idle.png" if shiny else folder / "Idle.png"
    im = Image.open(path).convert("RGBA")
    w, h = FRAMES[dex]
    return im.crop((0, 0, w, h))


def recolor(im: Image.Image, table: dict) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0 or (r, g, b) in KEEP:
                continue
            nxt = table.get((r, g, b))
            if nxt is None:
                missing.add((r, g, b))
                continue
            px[x, y] = (*nxt, 255)
    if missing:
        raise SystemExit(f"sem mapa para {sorted(missing)}")
    return out


def cell(im: Image.Image, scale: int, w: int, h: int) -> Image.Image:
    box = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    tile = 10
    draw = ImageDraw.Draw(box)
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            fill = (40, 52, 64, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (24, 32, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox())
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2 + 8))
    return box


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    columns = [
        ("Normal", None, False, "azul clássico, casco caramelo"),
        ("Atual", None, True, "azul acinzentado, pouco contraste"),
        ("Marinha", MARINHA, False, "tartaruga marinha, casco âmbar"),
        ("Coral", CORAL, False, "pele de recife, casco turquesa"),
        ("Biolum.", BIOLUM, False, "fundo do mar, casco que brilha"),
        ("Pérola", PEROLA, False, "madrepérola, casco rosado"),
        ("Pântano", PANTANO, False, "charco, musgo e lama"),
    ]
    pad = 14
    cell_w, cell_h = 200, 240
    head = 92
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + cell_h + pad
    canvas = Image.new("RGBA", (width, height), (14, 20, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
    draw.text((pad, 10), "Squirtle — cinco ideias de shiny", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 36),
        "Temática aquática / tartaruga. Contorno, olho e jato creme do Hurt ficam.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    draw.text(
        (pad, 54),
        "Cada opção troca corpo e casco; bochechas mudam só se sumirem no corpo novo.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    for col, (title, table, shiny, note) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head - 34), title, font=font, fill=(220, 236, 244, 255))
        # Quebra legenda longa em duas linhas
        words = note.split()
        line_a, line_b = note, ""
        if len(note) > 28:
            mid = len(words) // 2
            line_a = " ".join(words[:mid])
            line_b = " ".join(words[mid:])
        draw.text((x, head - 14), line_a, font=small, fill=(156, 176, 192, 255))
        if line_b:
            draw.text((x, head + 2), line_b, font=small, fill=(156, 176, 192, 255))
        im = front(7, shiny)
        if table is not None:
            im = recolor(im, table)
        y = head + (22 if line_b else 8)
        canvas.alpha_composite(cell(im, 8, cell_w, cell_h), (x, y))
    out_path = OUT / "squirtle-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


def main_linha() -> None:
    """Coral, Biolum. e Pérola — Squirtle, Wartortle e Blastoise."""
    OUT.mkdir(parents=True, exist_ok=True)
    species = [("Squirtle", 7), ("Wartortle", 8), ("Blastoise", 9)]
    columns = [
        ("Normal", None, "referência"),
        ("Coral", CORAL_LINE, "recife"),
        ("Biolum.", BIOLUM_LINE, "fundo do mar"),
        ("Pérola", PEROLA_LINE, "madrepérola"),
    ]
    pad = 14
    cell_w, cell_h = 220, 280
    label_h = 24
    head = 72
    scale = {7: 8, 8: 6, 9: 6}
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + len(species) * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (14, 20, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
    draw.text((pad, 10), "Linha Squirtle — Coral, Biolum. e Pérola", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 38),
        "Idle de frente (quadro 0). Contorno, olho e jato creme ficam.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    for col, (title, tables, note) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head - 28), title, font=font, fill=(220, 236, 244, 255))
        draw.text((x, head - 8), note, font=small, fill=(156, 176, 192, 255))
        for row, (name, dex) in enumerate(species):
            im = front(dex, shiny=False)
            if tables is not None:
                im = recolor(im, tables[dex])
            y = head + 16 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(210, 198, 180, 255))
            canvas.alpha_composite(cell(im, scale[dex], cell_w, cell_h), (x, y + label_h))
    out_path = OUT / "squirtle-linha-shiny-coral-biolum-perola.png"
    canvas.save(out_path)
    print("ok", out_path)


if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1 and sys.argv[1] == "linha":
        main_linha()
    else:
        main()
