#!/usr/bin/env python3
"""Dez ideias de shiny do Mega Dragapult (só paleta; prévia em tools/out/).

Âncoras: dart-fantasma, Dragão/Fantasma, caçador furtivo, nadadeiras douradas.

  python3 tools/mega_dragapult_shiny_opcoes.py
  python3 tools/mega_dragapult_shiny_opcoes.py --apply SLUG

SLUG: dourado, espectral, obsidiana, mercurio, toxico, inferno, coral, eclipse, plasma, bosque
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools/out"
SRC = ROOT / "assets/pokemon/887/mega"
DEST = SRC / "s"
W, H = 96, 80
ANIMS = {
    "Idle": (96, 80, 6),
    "Walk": (96, 80, 8),
    "Attack": (144, 104, 12),
    "Shoot": (120, 88, 11),
    "Charge": (112, 88, 10),
    "Hurt": (128, 96, 2),
    "Faint": (96, 72, 6),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

_KEYS = (
    (106, 23, 49),
    (45, 49, 60),
    (82, 87, 100),
    (237, 88, 123),
    (97, 203, 189),
    (247, 248, 247),
    (218, 68, 105),
    (65, 69, 79),
    (46, 110, 119),
    (150, 27, 65),
    (241, 110, 139),
    (122, 217, 203),
    (163, 233, 221),
    (179, 154, 128),
    (31, 32, 41),
    (181, 40, 81),
    (110, 112, 117),
    (54, 17, 29),
    (138, 140, 144),
    (167, 169, 173),
    (228, 226, 225),
    (67, 162, 156),
    (150, 72, 87),
    (200, 199, 199),
    (151, 122, 127),
    (241, 159, 176),
    (227, 201, 178),
    (227, 214, 28),
    (100, 92, 48),
    (216, 205, 25),
)

_KEY_ROLE = {
    (106, 23, 49): "accent_v",
    (54, 17, 29): "accent_v",
    (150, 27, 65): "accent_dark",
    (181, 40, 81): "accent",
    (150, 72, 87): "accent_mid",
    (218, 68, 105): "accent_hot",
    (237, 88, 123): "accent_bright",
    (241, 110, 139): "accent_light",
    (241, 159, 176): "accent_pale",
    (46, 110, 119): "dragon_deep",
    (67, 162, 156): "dragon_mid",
    (97, 203, 189): "dragon",
    (122, 217, 203): "dragon_light",
    (163, 233, 221): "dragon_glow",
    (31, 32, 41): "ghost_0",
    (45, 49, 60): "ghost_1",
    (65, 69, 79): "ghost_2",
    (82, 87, 100): "ghost_3",
    (110, 112, 117): "ghost_4",
    (138, 140, 144): "ghost_5",
    (167, 169, 173): "ghost_6",
    (200, 199, 199): "ghost_7",
    (228, 226, 225): "ghost_8",
    (247, 248, 247): "ghost_9",
    (100, 92, 48): "gold_dark",
    (216, 205, 25): "gold",
    (227, 214, 28): "gold_bright",
    (151, 122, 127): "belly_dark",
    (179, 154, 128): "belly",
    (227, 201, 178): "belly_light",
}

ROLES = tuple(sorted(set(_KEY_ROLE.values()), key=lambda x: (
    x.startswith("ghost"),
    x.startswith("dragon"),
    x.startswith("accent"),
    x.startswith("gold"),
    x.startswith("belly"),
    x,
)))


def build_table(role_rgb: dict[str, tuple[int, int, int]]) -> dict:
    out: dict[tuple[int, int, int], tuple[int, int, int]] = {}
    for key in _KEYS:
        role = _KEY_ROLE[key]
        if role not in role_rgb:
            raise ValueError(f"tema sem papel {role}")
        out[key] = role_rgb[role]
    return out


def pal(**kw: tuple[int, int, int]) -> dict[str, tuple[int, int, int]]:
    return {r: kw[r] for r in ROLES}


def _ghost(mid: tuple[int, int, int], hi: tuple[int, int, int]) -> dict[str, tuple[int, int, int]]:
    return {
        "ghost_0": (mid[0] // 2, mid[1] // 2, mid[2] // 2),
        "ghost_1": mid,
        "ghost_2": tuple(min(255, c + 12) for c in mid),
        "ghost_3": tuple(min(255, c + 24) for c in mid),
        "ghost_4": tuple(min(255, c + 36) for c in mid),
        "ghost_5": tuple(min(255, c + 48) for c in mid),
        "ghost_6": tuple(min(255, c + 60) for c in mid),
        "ghost_7": tuple(min(255, c + 72) for c in mid),
        "ghost_8": hi,
        "ghost_9": (min(255, hi[0] + 8), min(255, hi[1] + 8), min(255, hi[2] + 8)),
    }


def _dragon(base: tuple[int, int, int], light: tuple[int, int, int]) -> dict[str, tuple[int, int, int]]:
    return {
        "dragon_deep": tuple(max(0, c - 40) for c in base),
        "dragon_mid": tuple(max(0, c - 16) for c in base),
        "dragon": base,
        "dragon_light": light,
        "dragon_glow": tuple(min(255, c + 24) for c in light),
    }


DOURO = build_table({
    **_ghost((40, 42, 52), (236, 238, 240)),
    **_dragon((56, 168, 152), (104, 232, 216)),
    "accent_v": (88, 72, 32),
    "accent_dark": (136, 104, 40),
    "accent": (168, 128, 48),
    "accent_mid": (136, 104, 48),
    "accent_hot": (200, 152, 56),
    "accent_bright": (213, 176, 28),
    "accent_light": (232, 200, 72),
    "accent_pale": (249, 248, 107),
    "gold_dark": (112, 96, 48),
    "gold": (232, 216, 64),
    "gold_bright": (248, 232, 88),
    "belly_dark": (144, 120, 96),
    "belly": (200, 176, 136),
    "belly_light": (232, 216, 184),
})

ESPECTRAL = build_table({
    **_ghost((48, 44, 72), (248, 244, 255)),
    **_dragon((88, 200, 220), (168, 240, 248)),
    "accent_v": (72, 48, 120),
    "accent_dark": (104, 72, 168),
    "accent": (136, 104, 200),
    "accent_mid": (120, 96, 176),
    "accent_hot": (160, 128, 216),
    "accent_bright": (192, 168, 240),
    "accent_light": (216, 200, 248),
    "accent_pale": (240, 232, 255),
    "gold_dark": (120, 104, 168),
    "gold": (200, 184, 248),
    "gold_bright": (232, 224, 255),
    "belly_dark": (136, 128, 176),
    "belly": (184, 176, 216),
    "belly_light": (232, 224, 248),
})

OBSIDIANA = build_table({
    **_ghost((16, 14, 22), (200, 196, 204)),
    **_dragon((40, 88, 104), (72, 136, 152)),
    "accent_v": (48, 16, 56),
    "accent_dark": (88, 32, 104),
    "accent": (128, 48, 144),
    "accent_mid": (104, 40, 120),
    "accent_hot": (152, 56, 168),
    "accent_bright": (184, 72, 200),
    "accent_light": (216, 120, 224),
    "accent_pale": (240, 168, 232),
    "gold_dark": (80, 64, 40),
    "gold": (168, 144, 88),
    "gold_bright": (216, 184, 104),
    "belly_dark": (96, 72, 88),
    "belly": (144, 112, 128),
    "belly_light": (200, 168, 184),
})

MERCURIO = build_table({
    **_ghost((56, 60, 68), (248, 248, 252)),
    **_dragon((136, 168, 184), (200, 224, 232)),
    "accent_v": (72, 88, 104),
    "accent_dark": (104, 128, 152),
    "accent": (136, 168, 192),
    "accent_mid": (120, 144, 168),
    "accent_hot": (168, 192, 216),
    "accent_bright": (192, 216, 240),
    "accent_light": (216, 232, 248),
    "accent_pale": (240, 248, 255),
    "gold_dark": (144, 152, 168),
    "gold": (216, 224, 240),
    "gold_bright": (248, 252, 255),
    "belly_dark": (152, 160, 168),
    "belly": (200, 208, 216),
    "belly_light": (232, 240, 248),
})

TOXICO = build_table({
    **_ghost((32, 40, 32), (216, 232, 200)),
    **_dragon((56, 184, 72), (120, 232, 136)),
    "accent_v": (48, 104, 32),
    "accent_dark": (72, 144, 40),
    "accent": (104, 184, 56),
    "accent_mid": (88, 160, 48),
    "accent_hot": (136, 200, 64),
    "accent_bright": (168, 232, 88),
    "accent_light": (200, 248, 128),
    "accent_pale": (232, 255, 168),
    "gold_dark": (104, 136, 40),
    "gold": (184, 232, 56),
    "gold_bright": (232, 255, 104),
    "belly_dark": (104, 136, 80),
    "belly": (152, 184, 104),
    "belly_light": (200, 232, 152),
})

INFERNO = build_table({
    **_ghost((40, 28, 24), (248, 232, 216)),
    **_dragon((184, 72, 40), (248, 136, 72)),
    "accent_v": (104, 24, 16),
    "accent_dark": (152, 40, 24),
    "accent": (200, 64, 32),
    "accent_mid": (168, 48, 28),
    "accent_hot": (232, 96, 40),
    "accent_bright": (248, 136, 56),
    "accent_light": (255, 184, 104),
    "accent_pale": (255, 216, 160),
    "gold_dark": (136, 72, 24),
    "gold": (248, 184, 48),
    "gold_bright": (255, 216, 96),
    "belly_dark": (168, 104, 72),
    "belly": (216, 152, 104),
    "belly_light": (248, 200, 152),
})

CORAL = build_table({
    **_ghost((72, 56, 64), (255, 248, 244)),
    **_dragon((40, 168, 168), (104, 216, 200)),
    "accent_v": (136, 56, 72),
    "accent_dark": (184, 72, 96),
    "accent": (224, 104, 128),
    "accent_mid": (200, 88, 112),
    "accent_hot": (248, 136, 152),
    "accent_bright": (255, 168, 176),
    "accent_light": (255, 200, 200),
    "accent_pale": (255, 232, 224),
    "gold_dark": (168, 120, 80),
    "gold": (248, 200, 128),
    "gold_bright": (255, 232, 168),
    "belly_dark": (184, 136, 120),
    "belly": (232, 184, 160),
    "belly_light": (255, 224, 200),
})

ECLIPSE = build_table({
    **_ghost((20, 24, 48), (220, 224, 248)),
    **_dragon((24, 64, 120), (56, 104, 168)),
    "accent_v": (56, 40, 104),
    "accent_dark": (88, 64, 144),
    "accent": (120, 96, 184),
    "accent_mid": (104, 80, 160),
    "accent_hot": (144, 112, 200),
    "accent_bright": (184, 152, 232),
    "accent_light": (216, 184, 248),
    "accent_pale": (240, 224, 255),
    "gold_dark": (136, 104, 40),
    "gold": (248, 200, 64),
    "gold_bright": (255, 232, 120),
    "belly_dark": (104, 96, 136),
    "belly": (152, 144, 184),
    "belly_light": (200, 192, 232),
})

PLASMA = build_table({
    **_ghost((32, 28, 56), (240, 236, 255)),
    **_dragon((48, 120, 248), (104, 184, 255)),
    "accent_v": (88, 32, 168),
    "accent_dark": (128, 48, 200),
    "accent": (168, 72, 232),
    "accent_mid": (144, 56, 216),
    "accent_hot": (184, 96, 248),
    "accent_bright": (216, 136, 255),
    "accent_light": (232, 184, 255),
    "accent_pale": (248, 216, 255),
    "gold_dark": (88, 72, 200),
    "gold": (184, 160, 255),
    "gold_bright": (232, 216, 255),
    "belly_dark": (120, 104, 184),
    "belly": (168, 152, 216),
    "belly_light": (216, 200, 248),
})

BOSQUE = build_table({
    **_ghost((32, 40, 32), (232, 240, 224)),
    **_dragon((40, 120, 72), (88, 168, 104)),
    "accent_v": (56, 72, 32),
    "accent_dark": (88, 104, 40),
    "accent": (120, 136, 56),
    "accent_mid": (104, 120, 48),
    "accent_hot": (136, 160, 64),
    "accent_bright": (168, 192, 88),
    "accent_light": (200, 224, 120),
    "accent_pale": (232, 248, 160),
    "gold_dark": (104, 88, 40),
    "gold": (200, 176, 72),
    "gold_bright": (232, 208, 104),
    "belly_dark": (120, 104, 72),
    "belly": (168, 144, 104),
    "belly_light": (216, 192, 152),
})

THEMES: list[tuple[str, str, dict]] = [
    ("Dourado", "Como o shiny oficial — dardos âmbar, escamas turquesa", DOURO),
    ("Espectral", "Fantasma púrpura-cinza, brilho ectoplásmico", ESPECTRAL),
    ("Obsidiana", "Corpo negro-violeta, magenta vulcânico", OBSIDIANA),
    ("Mercúrio", "Aço lunar, escamas gelo-prata", MERCURIO),
    ("Tóxico", "Veneno neon, carcaça musgo", TOXICO),
    ("Inferno", "Dragão ígneo, sombra carvão", INFERNO),
    ("Coral", "Recife — salmão e água-viva", CORAL),
    ("Eclipse", "Noite estrelada — ouro solar nos acentos", ECLIPSE),
    ("Plasma", "Raios azul-elétrico e violeta", PLASMA),
    ("Bosque", "Camuflagem floresta — verdes e castanho", BOSQUE),
]

THEME_BY_SLUG = {
    "dourado": DOURO,
    "espectral": ESPECTRAL,
    "obsidiana": OBSIDIANA,
    "mercurio": MERCURIO,
    "toxico": TOXICO,
    "inferno": INFERNO,
    "coral": CORAL,
    "eclipse": ECLIPSE,
    "plasma": PLASMA,
    "bosque": BOSQUE,
}


def load_idle(shiny: bool = False) -> Image.Image:
    p = SRC / ("s/Idle.png" if shiny else "Idle.png")
    return Image.open(p).convert("RGBA")


def front(shiny: bool = False) -> Image.Image:
    return load_idle(shiny).crop((0, 0, W, H))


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
    pal_data = []
    for r, g, b, _a in ordered:
        pal_data.extend((r, g, b))
    pal_data.extend([0, 0, 0] * (256 - len(ordered)))
    out = Image.new("P", im.size)
    out.putpalette(pal_data)
    dst = out.load()
    for y in range(im.height):
        for x in range(im.width):
            dst[x, y] = index[px[x, y]]
    out.info["transparency"] = 0
    return out


def apply_sheets(table: dict) -> None:
    for anim in ANIMS:
        recolor(Image.open(SRC / f"{anim}.png").convert("RGBA"), table)
    DEST.mkdir(parents=True, exist_ok=True)
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(SRC / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src, table))
        painted.save(DEST / f"{anim}.png", optimize=True)
        print("ok", anim, expect)
    print("gravado em", DEST)


def preview_grid() -> None:
    validate_all()
    OUT.mkdir(parents=True, exist_ok=True)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 17)
        small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 10)
    except OSError:
        font = ImageFont.load_default()
        small = font

    columns: list[tuple[str, str, dict | str]] = [
        ("Normal", "mega atual (não shiny)", "normal"),
        ("Atual", "shiny aplicado no jogo hoje", "atual"),
    ]
    columns += [(t, n, m) for t, n, m in THEMES]

    scale = 3
    pad = 10
    label_h = 42
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h
    cols = 4
    rows = (len(columns) + cols - 1) // cols
    gw = pad + cols * cell_w + (cols - 1) * pad
    gh = 78 + rows * cell_h + (rows - 1) * pad
    canvas = Image.new("RGBA", (gw, gh), (14, 18, 24, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 10), "Mega Dragapult — 10 shines (Idle frente)", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 32),
        "Dragão/Fantasma · caçador furtivo. Contorno preto fixo. Nada gravado até você escolher.",
        font=small,
        fill=(156, 176, 192, 255),
    )

    for i, (title, note, table) in enumerate(columns):
        col, row = i % cols, i // cols
        x0 = pad + col * (cell_w + pad)
        y0 = 78 + row * (cell_h + pad)
        draw.rectangle((x0, y0, x0 + cell_w, y0 + cell_h), fill=(24, 28, 34, 255))
        draw.text((x0 + 6, y0 + 4), title, font=font, fill=(232, 220, 200, 255))
        words = note.split()
        line_a = " ".join(words[:7]) if len(words) > 7 else note
        line_b = " ".join(words[7:]) if len(words) > 7 else ""
        draw.text((x0 + 6, y0 + 22), line_a, font=small, fill=(156, 168, 184, 255))
        if line_b:
            draw.text((x0 + 6, y0 + 34), line_b, font=small, fill=(156, 168, 184, 255))
        if table == "normal":
            im = front(False)
        elif table == "atual":
            im = front(True) if (SRC / "s/Idle.png").is_file() else front(False)
        else:
            im = recolor(front(False), table)
        tile = cell(im, scale, cell_w - 4, cell_h - label_h)
        canvas.alpha_composite(tile, (x0 + 2, y0 + label_h))

    out_path = OUT / "mega-dragapult-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", metavar="SLUG", help="gravar pasta mega/s/")
    args = ap.parse_args()
    if args.apply:
        slug = args.apply.lower().strip()
        table = THEME_BY_SLUG.get(slug)
        if not table:
            print("slug inválido:", slug, file=sys.stderr)
            print("opções:", ", ".join(sorted(THEME_BY_SLUG)))
            raise SystemExit(1)
        apply_sheets(table)
        return
    preview_grid()


if __name__ == "__main__":
    main()