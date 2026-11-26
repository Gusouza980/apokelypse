#!/usr/bin/env python3
"""Três ideias de shiny do lençol. Só troca a paleta da folha já aceita.

O buraco, o alinhavo e o contorno ficam escuros. O que muda é o pano
e o vermelho (fumaça, chama e o olho são).

  python3 tools/ghost_lencol_shiny_opcoes.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

KEEP = {
    (0, 0, 0),
    (18, 14, 22),
    (42, 36, 48),
    (48, 36, 40),
}

# Pano, depois o vermelho (fumaça, chama, olho), depois o remendo.
LILAS = {
    (244, 240, 228): (236, 224, 248),
    (188, 180, 164): (184, 164, 204),
    (96, 90, 82): (92, 76, 116),
    (255, 252, 244): (250, 244, 255),
    (236, 228, 208): (236, 220, 244),
    (255, 132, 80): (255, 150, 214),
    (188, 36, 32): (196, 36, 140),
    (116, 16, 22): (112, 16, 72),
    (210, 36, 24): (214, 40, 132),
    (112, 12, 16): (116, 12, 64),
    (255, 176, 112): (255, 196, 224),
    (204, 28, 28): (204, 32, 140),
    (120, 12, 18): (112, 12, 68),
    (240, 64, 48): (240, 72, 168),
    (255, 188, 168): (255, 196, 220),
    (164, 122, 88): (156, 96, 124),
    (116, 82, 58): (104, 56, 80),
}
LUAR = {
    (244, 240, 228): (214, 232, 244),
    (188, 180, 164): (156, 180, 196),
    (96, 90, 82): (64, 88, 108),
    (255, 252, 244): (236, 248, 255),
    (236, 228, 208): (210, 228, 236),
    (255, 132, 80): (128, 228, 255),
    (188, 36, 32): (20, 148, 188),
    (116, 16, 22): (8, 64, 96),
    (210, 36, 24): (24, 168, 200),
    (112, 12, 16): (8, 72, 100),
    (255, 176, 112): (186, 248, 255),
    (204, 28, 28): (16, 160, 196),
    (120, 12, 18): (8, 64, 92),
    (240, 64, 48): (72, 210, 232),
    (255, 188, 168): (200, 248, 255),
    (164, 122, 88): (96, 118, 132),
    (116, 82, 58): (56, 74, 88),
}
ESPECTRO = {
    (244, 240, 228): (206, 214, 196),
    (188, 180, 164): (140, 150, 132),
    (96, 90, 82): (62, 72, 58),
    (255, 252, 244): (232, 240, 224),
    (236, 228, 208): (214, 224, 204),
    (255, 132, 80): (176, 255, 140),
    (188, 36, 32): (48, 190, 78),
    (116, 16, 22): (14, 96, 40),
    (210, 36, 24): (48, 190, 78),
    (112, 12, 16): (10, 64, 28),
    (255, 176, 112): (214, 255, 186),
    (204, 28, 28): (40, 180, 72),
    (120, 12, 18): (10, 72, 32),
    (240, 64, 48): (150, 240, 120),
    (255, 188, 168): (220, 255, 200),
    (164, 122, 88): (110, 102, 64),
    (116, 82, 58): (68, 62, 36),
}


def front(dex: int, w: int, h: int, col: int) -> Image.Image:
    im = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "halloween" / "Idle.png").convert("RGBA")
    return im.crop((col * w, 0, (col + 1) * w, h))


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
        raise SystemExit(f"sem mapa para {missing}")
    return out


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
    species = [
        ("Gastly", front(92, 48, 56, 2)),
        ("Haunter", front(93, 32, 56, 0)),
        ("Gengar", front(94, 32, 40, 0)),
    ]
    columns = [
        ("Normal", None),
        ("Lilás", LILAS),
        ("Luar", LUAR),
        ("Espectral", ESPECTRO),
    ]
    notes = [
        "pano cru, fumaça vermelha",
        "pano lavanda, fumaça magenta",
        "pano de luar, fumaça ciano",
        "pano de cinza, fogo verde",
    ]
    pad = 16
    cell_w, cell_h = 250, 280
    label_h = 52
    head = 64
    width = pad + 4 * cell_w + 3 * pad
    height = head + 3 * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    draw.text((pad, 16), "Lençol — três shinies", font=font, fill=(244, 236, 220, 255))
    for col, ((title, table), note) in enumerate(zip(columns, notes)):
        x = pad + col * (cell_w + pad)
        draw.text((x, head), title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, head + 26), note, font=small, fill=(176, 164, 148, 255))
        for row, (name, im) in enumerate(species):
            painted = im if table is None else recolor(im, table)
            y = head + label_h + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(painted, 5, cell_w, cell_h), (x, y + 22))
            if row == 0:
                painted.resize((painted.width * 8, painted.height * 8), Image.NEAREST).save(
                    OUT / f"gastly-shiny-{title.lower()}-8x.png"
                )
    canvas.save(OUT / "ghost-lencol-shiny-opcoes.png")
    print("ok", OUT / "ghost-lencol-shiny-opcoes.png")


if __name__ == "__main__":
    main()
