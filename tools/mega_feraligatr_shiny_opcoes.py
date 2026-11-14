#!/usr/bin/env python3
"""Dez ideias de shiny do Mega Feraligatr (só paleta; prévia em tools/out/).

Âncoras: jacaré de água, mega bípede, espinhos e ventre claro.

  python3 tools/mega_feraligatr_shiny_opcoes.py
  python3 tools/mega_feraligatr_shiny_opcoes.py --apply NOME

NOME: esmeralda, obsidiana, albino, sangue, gelo, ouro, toxina, safira, fossil, tempestade
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
SRC = ROOT / "assets" / "pokemon" / "160" / "mega"
DEST = SRC / "s"
W, H = 64, 64
ANIMS = {
    "Idle": (64, 64, 6),
    "Walk": (64, 64, 8),
    "Attack": (144, 96, 12),
    "Shoot": (112, 88, 11),
    "Charge": (80, 72, 10),
    "Hurt": (80, 88, 2),
    "Faint": (80, 64, 6),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

# Chaves na ordem do extract de paleta (corpo, escamas, neutros, ventre, laranja, espinhos)
_KEYS = (
    (26, 26, 34),
    (46, 46, 58),
    (90, 90, 106),
    (43, 83, 104),
    (63, 122, 148),
    (106, 159, 181),
    (143, 184, 216),
    (207, 228, 242),
    (138, 127, 128),
    (189, 181, 181),
    (242, 238, 238),
    (181, 165, 107),
    (205, 191, 130),
    (237, 227, 165),
    (255, 154, 60),
    (255, 226, 122),
    (107, 42, 42),
    (156, 63, 63),
    (194, 85, 85),
    (176, 58, 58),
    (232, 112, 138),
)


def pack(*vals: tuple[int, int, int]) -> dict[tuple[int, int, int], tuple[int, int, int]]:
    if len(vals) != len(_KEYS):
        raise ValueError(f"esperado {len(_KEYS)} cores, veio {len(vals)}")
    return dict(zip(_KEYS, vals))


ESMERALDA = pack(
    (20, 40, 28),
    (32, 64, 44),
    (56, 96, 68),
    (40, 104, 56),
    (56, 136, 72),
    (88, 168, 96),
    (120, 200, 128),
    (184, 232, 168),
    (72, 88, 64),
    (136, 152, 112),
    (212, 228, 184),
    (168, 184, 104),
    (200, 216, 136),
    (232, 240, 168),
    (224, 200, 64),
    (240, 232, 120),
    (48, 72, 40),
    (64, 104, 48),
    (88, 128, 56),
    (72, 96, 44),
    (136, 176, 88),
)

OBSIDIANA = pack(
    (12, 10, 18),
    (24, 20, 32),
    (48, 40, 56),
    (56, 32, 88),
    (80, 48, 120),
    (120, 72, 152),
    (160, 104, 184),
    (200, 168, 216),
    (88, 72, 96),
    (136, 120, 144),
    (200, 188, 208),
    (168, 152, 176),
    (192, 176, 200),
    (224, 212, 232),
    (255, 96, 168),
    (255, 168, 208),
    (120, 24, 88),
    (168, 40, 120),
    (200, 56, 144),
    (144, 32, 104),
    (232, 96, 176),
)

ALBINO = pack(
    (232, 220, 216),
    (216, 200, 196),
    (184, 168, 164),
    (248, 216, 208),
    (240, 192, 184),
    (232, 168, 160),
    (224, 144, 136),
    (216, 120, 128),
    (200, 188, 184),
    (232, 224, 220),
    (255, 252, 248),
    (255, 240, 224),
    (255, 232, 216),
    (255, 248, 240),
    (255, 200, 168),
    (255, 224, 192),
    (224, 136, 136),
    (240, 160, 160),
    (248, 184, 184),
    (216, 120, 120),
    (248, 176, 184),
)

SANGUE_LUNAR = pack(
    (24, 12, 20),
    (48, 20, 32),
    (72, 40, 48),
    (104, 32, 48),
    (136, 48, 56),
    (176, 72, 72),
    (208, 104, 96),
    (232, 144, 128),
    (96, 72, 72),
    (144, 112, 112),
    (216, 192, 192),
    (184, 144, 120),
    (216, 176, 144),
    (240, 208, 176),
    (255, 136, 64),
    (255, 192, 120),
    (160, 24, 48),
    (200, 40, 64),
    (232, 64, 80),
    (176, 32, 56),
    (248, 112, 128),
)

GELO_POLAR = pack(
    (40, 56, 72),
    (64, 88, 112),
    (104, 128, 152),
    (72, 136, 168),
    (96, 168, 200),
    (136, 200, 232),
    (176, 224, 248),
    (216, 240, 255),
    (120, 136, 152),
    (176, 192, 208),
    (240, 248, 255),
    (200, 224, 240),
    (224, 240, 252),
    (248, 252, 255),
    (192, 232, 255),
    (224, 244, 255),
    (104, 136, 176),
    (136, 168, 208),
    (168, 200, 232),
    (120, 152, 192),
    (200, 224, 248),
)

OURO_PANTANO = pack(
    (32, 24, 12),
    (56, 40, 20),
    (88, 64, 32),
    (104, 72, 24),
    (136, 96, 32),
    (168, 128, 48),
    (200, 160, 72),
    (232, 192, 104),
    (96, 80, 56),
    (144, 128, 96),
    (216, 200, 160),
    (200, 168, 80),
    (232, 200, 112),
    (248, 224, 144),
    (255, 192, 64),
    (255, 224, 128),
    (136, 72, 24),
    (168, 96, 32),
    (200, 120, 40),
    (152, 80, 28),
    (224, 152, 64),
)

BIOTOXINA = pack(
    (32, 40, 16),
    (48, 56, 24),
    (72, 80, 40),
    (80, 128, 32),
    (104, 168, 48),
    (136, 200, 72),
    (168, 232, 96),
    (200, 248, 128),
    (88, 96, 48),
    (128, 136, 72),
    (184, 192, 104),
    (176, 192, 64),
    (208, 224, 96),
    (232, 240, 128),
    (224, 255, 48),
    (240, 255, 120),
    (104, 48, 120),
    (136, 64, 152),
    (168, 80, 184),
    (120, 56, 136),
    (192, 104, 200),
)

SAFIRA = pack(
    (16, 24, 48),
    (24, 40, 72),
    (48, 64, 104),
    (24, 72, 120),
    (32, 104, 152),
    (48, 144, 192),
    (72, 184, 224),
    (120, 216, 248),
    (72, 80, 96),
    (120, 136, 160),
    (200, 208, 224),
    (168, 184, 208),
    (200, 216, 232),
    (232, 240, 248),
    (64, 192, 224),
    (120, 224, 248),
    (200, 64, 96),
    (224, 88, 120),
    (248, 112, 144),
    (176, 56, 88),
    (248, 136, 168),
)

FOSSIL = pack(
    (48, 40, 32),
    (72, 60, 48),
    (104, 88, 72),
    (96, 72, 48),
    (128, 104, 72),
    (160, 136, 96),
    (192, 168, 120),
    (224, 200, 160),
    (88, 80, 72),
    (136, 128, 120),
    (216, 208, 192),
    (184, 160, 120),
    (216, 192, 152),
    (240, 224, 184),
    (224, 152, 72),
    (240, 184, 112),
    (136, 72, 48),
    (168, 96, 64),
    (200, 120, 80),
    (152, 80, 56),
    (216, 136, 104),
)

TEMPESTADE = pack(
    (32, 28, 48),
    (48, 44, 72),
    (80, 72, 104),
    (64, 56, 120),
    (88, 72, 152),
    (120, 96, 184),
    (152, 128, 208),
    (184, 168, 232),
    (96, 88, 112),
    (144, 136, 168),
    (216, 212, 232),
    (184, 176, 200),
    (208, 200, 224),
    (232, 228, 248),
    (255, 220, 64),
    (255, 240, 128),
    (120, 64, 160),
    (152, 88, 192),
    (184, 112, 224),
    (136, 72, 176),
    (208, 144, 240),
)

THEMES: list[tuple[str, str, dict]] = [
    ("Esmeralda", "pantanal — rei verde, espinhos musgo", ESMERALDA),
    ("Obsidiana", "vidro vulcânico — carvão e magenta", OBSIDIANA),
    ("Albino", "jacaré leucístico — rosa e creme", ALBINO),
    ("Sangue lunar", "lua de sangue — escamas rubi", SANGUE_LUNAR),
    ("Gelo polar", "ártico — gelo e ventre neve", GELO_POLAR),
    ("Ouro pantano", "predador dourado — cobre e âmbar", OURO_PANTANO),
    ("Biotoxina", "algas tóxicas — verde-limão e violeta", BIOTOXINA),
    ("Safira", "oceano profundo — safira e coral", SAFIRA),
    ("Fóssil", "fóssil vivo — areia, osso e ferrugem", FOSSIL),
    ("Tempestade", "tempestade elétrica — roxo e raio", TEMPESTADE),
]

THEME_BY_SLUG = {
    "esmeralda": ESMERALDA,
    "obsidiana": OBSIDIANA,
    "albino": ALBINO,
    "sangue": SANGUE_LUNAR,
    "sangue-lunar": SANGUE_LUNAR,
    "gelo": GELO_POLAR,
    "gelo-polar": GELO_POLAR,
    "ouro": OURO_PANTANO,
    "toxina": BIOTOXINA,
    "safira": SAFIRA,
    "fossil": FOSSIL,
    "fosso": FOSSIL,
    "tempestade": TEMPESTADE,
}


def load_idle() -> Image.Image:
    return Image.open(SRC / "Idle.png").convert("RGBA")


def front() -> Image.Image:
    return load_idle().crop((0, 0, W, H))


def recolor(im: Image.Image, table: dict) -> Image.Image:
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
        raise SystemExit(
            "sem mapa: " + ", ".join(f"#{r:02x}{g:02x}{b:02x}" for r, g, b in sorted(missing))
        )
    return out


def validate_all() -> None:
    for _name, _note, table in THEMES:
        for anim in ANIMS:
            im = Image.open(SRC / f"{anim}.png").convert("RGBA")
            recolor(im, table)


def cell(im: Image.Image, scale: int, cw: int, ch: int) -> Image.Image:
    box = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    tile = 10
    draw = ImageDraw.Draw(box)
    for ty in range(0, ch, tile):
        for tx in range(0, cw, tile):
            fill = (54, 48, 44, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 28, 26, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox() or (0, 0, im.width, im.height))
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((cw - drawn.width) // 2, (ch - drawn.height) // 2 + 6))
    return box


def to_paletted(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    colors = {(0, 0, 0, 0)}
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            colors.add(px[x, y])
    ordered = [(0, 0, 0, 0)] + sorted(c for c in colors if c[3])
    if len(ordered) > 256:
        raise SystemExit(f"paleta {len(ordered)} > 256")
    index = {c: i for i, c in enumerate(ordered)}
    pal = []
    for r, g, b, _a in ordered:
        pal.extend((r, g, b))
    pal.extend([0, 0, 0] * (256 - len(ordered)))
    out = Image.new("P", im.size)
    out.putpalette(pal)
    dst = out.load()
    for y in range(im.height):
        for x in range(im.width):
            dst[x, y] = index[px[x, y]]
    out.info["transparency"] = 0
    return out


def apply_sheets(table: dict) -> None:
    for _n, _d, t in THEMES:
        if t is table:
            break
    else:
        pass
    validate_map = table
    for anim in ANIMS:
        im = Image.open(SRC / f"{anim}.png").convert("RGBA")
        recolor(im, validate_map)
    DEST.mkdir(parents=True, exist_ok=True)
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(SRC / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src, validate_map))
        painted.save(DEST / f"{anim}.png", optimize=True)
        print("ok", anim, expect)
    print("gravado em", DEST)


def preview_grid() -> None:
    validate_all()
    OUT.mkdir(parents=True, exist_ok=True)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
        small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)
    except OSError:
        font = ImageFont.load_default()
        small = font

    columns: list[tuple[str, str, dict | None]] = [
        ("Normal", "arte mega atual", None),
    ]
    columns += [(t, n, m) for t, n, m in THEMES]

    scale = 5
    pad = 12
    label_h = 38
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h
    cols = 6
    rows = (len(columns) + cols - 1) // cols
    gw = pad + cols * cell_w + (cols - 1) * pad
    gh = 78 + rows * cell_h + (rows - 1) * pad
    canvas = Image.new("RGBA", (gw, gh), (14, 18, 24, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 10), "Mega Feraligatr — 10 shines (Idle frente)", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 34),
        "Jacaré de água / tipo Água. Contorno e olho ficam. Nada gravado em assets até você escolher.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    for i, (title, note, table) in enumerate(columns):
        col, row = i % cols, i // cols
        x0 = pad + col * (cell_w + pad)
        y0 = 78 + row * (cell_h + pad)
        draw.rectangle((x0, y0, x0 + cell_w, y0 + cell_h), fill=(24, 28, 34, 255))
        draw.text((x0 + 8, y0 + 6), title, font=font, fill=(232, 220, 200, 255))
        words = note.split()
        line_a = " ".join(words[:5]) if len(words) > 5 else note
        line_b = " ".join(words[5:]) if len(words) > 5 else ""
        draw.text((x0 + 8, y0 + 24), line_a, font=small, fill=(156, 168, 184, 255))
        if line_b:
            draw.text((x0 + 8, y0 + 36), line_b, font=small, fill=(156, 168, 184, 255))
        im = front()
        if table is not None:
            im = recolor(im, table)
        tile = cell(im, scale, cell_w - 4, cell_h - label_h)
        canvas.alpha_composite(tile, (x0 + 2, y0 + label_h))

    out_path = OUT / "mega-feraligatr-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


def preview_compare() -> None:
    """Frente maior: normal vs cada tema (2 colunas de miniaturas)."""
    OUT.mkdir(parents=True, exist_ok=True)
    scale = 6
    pad = 10
    big_w, big_h = W * scale + 40, H * scale + 50
    tw, th = W * 3 + 20, H * 3 + 20
    n_rows = len(THEMES)
    gh = pad + big_h + pad + n_rows * (th + 28) + pad
    gw = pad + big_w + pad + tw + pad
    canvas = Image.new("RGBA", (gw, gh), (14, 18, 24, 255))
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
    except OSError:
        font = ImageFont.load_default()
    draw.text((pad, 8), "Normal", font=font, fill=(220, 236, 244, 255))
    canvas.alpha_composite(cell(front(), scale, big_w, big_h), (pad, 24))
    y = 24 + big_h + pad
    for title, note, table in THEMES:
        draw.text((pad + big_w + pad, y), f"{title} — {note}", font=font, fill=(200, 212, 228, 255))
        canvas.alpha_composite(cell(recolor(front(), table), 3, tw, th), (pad + big_w + pad, y + 14))
        y += th + 28
    out_path = OUT / "mega-feraligatr-shiny-lista.png"
    canvas.save(out_path)
    print("ok", out_path)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", metavar="SLUG", help="gravar pasta mega/s/ (slug do tema)")
    args = ap.parse_args()
    if args.apply:
        slug = args.apply.lower().strip()
        table = THEME_BY_SLUG.get(slug)
        if not table:
            print("slug inválido:", slug, file=sys.stderr)
            print("opções:", ", ".join(sorted(set(THEME_BY_SLUG))))
            raise SystemExit(1)
        apply_sheets(table)
        return
    preview_grid()
    preview_compare()


if __name__ == "__main__":
    main()
