#!/usr/bin/env python3
"""Três ideias de shiny da abóbora-lanterna. Só troca a paleta da folha já aceita.

O ferro fosco das ferraduras fica. O que muda é a casca, o caule, a vela
(e a chama do Magnezone, que segue a vela) e as pontas dos ímãs.

  python3 tools/magnemite_halloween_shiny_opcoes.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

# Contorno e ferro fosco. As pontas vermelha e azul não entram aqui.
KEEP = {
    (0, 0, 0),
    (176, 168, 152),
    (108, 104, 96),
    (64, 60, 56),
    (36, 34, 32),
}

# Casca, caule, cavidade, brilho da vela, miolo, pavio, chama, pontas.
AMEIXA = {
    (255, 214, 112): (236, 196, 228),
    (232, 124, 28): (168, 64, 124),
    (176, 68, 12): (104, 32, 72),
    (104, 36, 8): (56, 16, 40),
    (132, 180, 68): (168, 208, 72),
    (42, 108, 32): (48, 112, 36),
    (18, 58, 16): (20, 56, 16),
    (48, 14, 8): (32, 40, 12),
    (255, 176, 40): (186, 220, 56),
    (255, 252, 220): (240, 255, 200),
    (52, 28, 14): (40, 32, 14),
    (255, 112, 24): (150, 200, 32),
    (255, 188, 48): (214, 236, 80),
    (255, 248, 208): (248, 255, 214),
    (215, 63, 0): (255, 96, 164),
    (0, 103, 183): (32, 188, 208),
    (31, 159, 231): (144, 240, 255),
}
LUAR = {
    (255, 214, 112): (196, 220, 248),
    (232, 124, 28): (72, 112, 188),
    (176, 68, 12): (36, 56, 120),
    (104, 36, 8): (16, 24, 64),
    (132, 180, 68): (176, 228, 200),
    (42, 108, 32): (40, 112, 96),
    (18, 58, 16): (16, 52, 44),
    (48, 14, 8): (48, 20, 8),
    (255, 176, 40): (255, 196, 64),
    (255, 252, 220): (255, 248, 214),
    (52, 28, 14): (48, 24, 10),
    (255, 112, 24): (255, 140, 32),
    (255, 188, 48): (255, 196, 64),
    (255, 248, 208): (255, 244, 200),
    (215, 63, 0): (255, 176, 32),
    (0, 103, 183): (148, 88, 240),
    (31, 159, 231): (196, 164, 255),
}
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
}


def front(dex: int, w: int, h: int) -> Image.Image:
    im = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "halloween" / "Idle.png").convert("RGBA")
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
    tile = 12
    draw = ImageDraw.Draw(box)
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            fill = (46, 40, 54, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 26, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox())
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2 + 6))
    return box


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    species = [
        ("Magnemite", front(81, 24, 32)),
        ("Magneton", front(82, 32, 40)),
        ("Magnezone", front(462, 32, 56)),
    ]
    columns = [
        ("Normal", None),
        ("Ameixa", AMEIXA),
        ("Luar", LUAR),
        ("Espectral", ESPECTRAL),
    ]
    notes = [
        "casca laranja, vela amarela",
        "casca ameixa, vela verde",
        "casca de luar, vela âmbar",
        "casca verde, vela magenta",
    ]
    pad = 16
    cell_w, cell_h = 230, 340
    label_h = 36
    head = 78
    width = pad + 4 * cell_w + 3 * pad
    height = head + 3 * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    draw.text((pad, 14), "Linha Magnemite — três shinies", font=font, fill=(244, 236, 220, 255))
    draw.text((pad, 44), "O ferro das ferraduras fica. Mudam a casca, a vela e as pontas.", font=small, fill=(176, 164, 148, 255))
    for col, ((title, table), note) in enumerate(zip(columns, notes)):
        x = pad + col * (cell_w + pad)
        draw.text((x, head), title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, head + 28), note, font=small, fill=(176, 164, 148, 255))
        for row, (name, im) in enumerate(species):
            painted = im if table is None else recolor(im, table)
            y = head + 56 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(painted, 6, cell_w, cell_h), (x, y + 22))
            if row == 0:
                zoom = painted.resize((painted.width * 8, painted.height * 8), Image.NEAREST)
                zoom.save(OUT / f"magnemite-shiny-{title.lower()}-8x.png")
    canvas.save(OUT / "magnemite-linha-halloween-shiny-opcoes.png")
    print("ok", OUT / "magnemite-linha-halloween-shiny-opcoes.png")


if __name__ == "__main__":
    main()
