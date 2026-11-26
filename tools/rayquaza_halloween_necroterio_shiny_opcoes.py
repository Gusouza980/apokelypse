#!/usr/bin/env python3
"""Cinco shinies da skin Halloween Necrotério do Rayquaza (dex 384).

Só troca paleta em cima da arte Necrotério já definida; não grava em assets.

  python3 tools/rayquaza_halloween_necroterio_shiny_opcoes.py
  python3 tools/rayquaza_halloween_necroterio_shiny_opcoes.py valid
"""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

SPEC = importlib.util.spec_from_file_location(
    "rayquaza_halloween_opcoes", ROOT / "tools/rayquaza_halloween_opcoes.py"
)
RQ = importlib.util.module_from_spec(SPEC)
assert SPEC.loader
SPEC.loader.exec_module(RQ)

W, H = RQ.W, RQ.H
ROW_FACE = RQ.ROW_FACE
ROW_SIDE = RQ.ROW_SIDE

KEEP = {(0, 0, 0)}

# Cores da skin Necrotério (Idle, 8 direções, com carimbos).
# Cada shiny remapeia este conjunto inteiro.
LUAR = {
    (32, 24, 48): (28, 24, 40),
    (72, 88, 120): (72, 92, 128),
    (148, 168, 196): (128, 156, 192),
    (210, 222, 238): (188, 208, 232),
    (236, 244, 252): (220, 232, 248),
    (186, 255, 148): (255, 236, 168),
    (186, 96, 220): (224, 196, 112),
    (128, 56, 168): (168, 128, 64),
    (72, 232, 128): (160, 208, 255),
    (10, 8, 14): (12, 16, 32),
    (18, 12, 22): (24, 32, 48),
    (183, 207, 255): (200, 224, 255),
}

BILIAR = {
    (32, 24, 48): (24, 32, 16),
    (72, 88, 120): (72, 96, 40),
    (148, 168, 196): (120, 148, 56),
    (210, 222, 238): (196, 216, 88),
    (236, 244, 252): (232, 244, 120),
    (186, 255, 148): (255, 96, 192),
    (186, 96, 220): (232, 64, 160),
    (128, 56, 168): (192, 32, 128),
    (72, 232, 128): (220, 255, 64),
    (10, 8, 14): (16, 8, 20),
    (18, 12, 22): (32, 16, 28),
    (183, 207, 255): (255, 200, 230),
}

BRASA = {
    (32, 24, 48): (28, 20, 16),
    (72, 88, 120): (88, 72, 64),
    (148, 168, 196): (132, 112, 96),
    (210, 222, 238): (176, 152, 128),
    (236, 244, 252): (212, 188, 160),
    (186, 255, 148): (255, 184, 88),
    (186, 96, 220): (232, 128, 48),
    (128, 56, 168): (176, 80, 32),
    (72, 232, 128): (255, 200, 120),
    (10, 8, 14): (20, 8, 4),
    (18, 12, 22): (40, 20, 8),
    (183, 207, 255): (255, 220, 160),
}

SANGUE = {
    (32, 24, 48): (36, 24, 28),
    (72, 88, 120): (104, 72, 80),
    (148, 168, 196): (168, 128, 132),
    (210, 222, 238): (212, 176, 168),
    (236, 244, 252): (240, 208, 196),
    (186, 255, 148): (220, 96, 88),
    (186, 96, 220): (168, 40, 56),
    (128, 56, 168): (120, 24, 40),
    (72, 232, 128): (255, 72, 64),
    (10, 8, 14): (24, 4, 8),
    (18, 12, 22): (48, 12, 16),
    (183, 207, 255): (255, 160, 148),
}

AURORA = {
    (32, 24, 48): (16, 12, 40),
    (72, 88, 120): (40, 32, 88),
    (148, 168, 196): (72, 56, 128),
    (210, 222, 238): (104, 88, 168),
    (236, 244, 252): (140, 124, 200),
    (186, 255, 148): (120, 255, 220),
    (186, 96, 220): (255, 120, 200),
    (128, 56, 168): (80, 200, 255),
    (72, 232, 128): (220, 255, 255),
    (10, 8, 14): (8, 4, 24),
    (18, 12, 22): (16, 12, 40),
    (183, 207, 255): (200, 255, 255),
}

THEMES = [
    ("Luar", LUAR, "espectro prateado; anéis em bronze lunar; olhos gelo"),
    ("Biliar", BILIAR, "corpo bile; anéis magenta; olhos limão ácido"),
    ("Brasa", BRASA, "cinza de cinzeiro; anéis cobre; olhos chama pálida"),
    ("Sangue", SANGUE, "marfim sujo; anéis vinho seco; olhos rubi"),
    ("Aurora", AURORA, "índigo ozônio; anéis ciano e rosa; olhos polar"),
]

ANIMS = {
    "Idle": (80, 120),
    "Walk": (80, 128),
    "Attack": (176, 144),
    "Shoot": (112, 120),
    "Charge": (80, 120),
    "Hurt": (80, 136),
    "Faint": (80, 136),
}


def necrotério_frame(fr: Image.Image, *, stamp: bool) -> Image.Image:
    if stamp:
        return RQ.paint(fr, "necroterio")
    out = fr.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = RQ.recolor_necroterio((r, g, b), x, y)
    return out


def necrotério_sheet(name: str) -> Image.Image:
    fw, fh = ANIMS[name]
    sheet = Image.open(ROOT / "assets/pokemon/384" / f"{name}.png").convert("RGBA")
    sw, sh = sheet.size
    cols = sw // fw
    rows = sh // fh
    out = sheet.copy()
    for row in range(rows):
        for col in range(cols):
            x0, y0 = col * fw, row * fh
            fr = sheet.crop((x0, y0, x0 + fw, y0 + fh))
            stamp = name == "Idle" and row == ROW_FACE and col == 0
            painted = necrotério_frame(fr, stamp=stamp)
            out.paste(painted, (x0, y0))
    return out


def front_necro(row: int = ROW_FACE) -> Image.Image:
    return RQ.paint(RQ.idle_row(row), "necroterio")


def recolor(im: Image.Image, table: dict[tuple[int, int, int], tuple[int, int, int]]) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing: set[tuple[int, int, int]] = set()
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


def cell(im: Image.Image, scale: int, cw: int, ch: int) -> Image.Image:
    box = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    tile = 12
    draw = ImageDraw.Draw(box)
    for ty in range(0, ch, tile):
        for tx in range(0, cw, tile):
            fill = (46, 40, 54, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 26, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    bb = im.getbbox()
    crop = im.crop(bb) if bb else im
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((cw - drawn.width) // 2, (ch - drawn.height) // 2 + 4))
    return box


def validate() -> None:
    for name in ANIMS:
        base = necrotério_sheet(name)
        palette = {
            p[:3]
            for y in range(base.height)
            for x in range(base.width)
            if (p := base.getpixel((x, y)))[3] and p[:3] not in KEEP
        }
        for title, table, _ in THEMES:
            recolor(base, table)
        extra = palette - set().union(*(t.keys() for _, t, _ in THEMES))
        if extra:
            raise SystemExit(f"{name}: cores fora dos mapas: {sorted(extra)}")
    print("ok validação — 7 animações × 5 temas")


def board() -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    views = [
        ("Frente", ROW_FACE),
        ("Lado", ROW_SIDE),
    ]
    columns = [("Necrotério", None)] + [(t, tbl) for t, tbl, _ in THEMES]
    pad = 14
    cell_w, cell_h = 200, 300
    label_h = 34
    head = 72
    cols = len(columns)
    rows = len(views)
    width = pad + cols * (cell_w + pad)
    height = head + rows * (label_h + cell_h + pad) + pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)

    draw.text((pad, 12), "Rayquaza Halloween Necrotério — 5 shinies", font=font, fill=(244, 236, 220, 255))
    draw.text(
        (pad, 38),
        "Só paleta. O contorno preto permanece.",
        font=small,
        fill=(176, 164, 148, 255),
    )

    for ci, (col_title, table) in enumerate(columns):
        x = pad + ci * (cell_w + pad)
        note = "referência da skin" if table is None else next(n for t, tbl, n in THEMES if t == col_title)
        draw.text((x, head), col_title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, head + 22), note, font=small, fill=(176, 164, 148, 255))

        for ri, (view_name, row) in enumerate(views):
            base = front_necro(row)
            painted = base if table is None else recolor(base, table)
            y = head + 48 + ri * (label_h + cell_h + pad)
            draw.text((x, y), view_name, font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(painted, 5, cell_w, cell_h), (x, y + 18))
            if ri == 0 and table is not None:
                zoom = painted.resize((painted.width * 8, painted.height * 8), Image.NEAREST)
                slug = col_title.lower()
                zoom.save(OUT / f"rayquaza-hw-necro-shiny-{slug}-frente-8x.png")

    out = OUT / "rayquaza-halloween-necroterio-shiny-opcoes.png"
    canvas.save(out)
    front_necro().resize((W * 8, H * 8), Image.NEAREST).save(
        OUT / "rayquaza-hw-necro-base-frente-8x.png"
    )
    return out


def main() -> None:
    if "valid" in sys.argv:
        validate()
        return
    validate()
    path = board()
    print("ok", path)


if __name__ == "__main__":
    main()
