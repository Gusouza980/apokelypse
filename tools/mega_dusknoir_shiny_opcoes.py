#!/usr/bin/env python3
"""Dez ideias de shiny do Mega Dusknoir (só paleta; prévia em tools/out/).

Âncoras: portal de almas, guia fúnebre, olho ciclópeo, marcas zigzag, braços brancos.

  python3 tools/mega_dusknoir_shiny_opcoes.py
  python3 tools/mega_dusknoir_shiny_opcoes.py --apply SLUG

SLUG: canal, funeral, brasa, eclipse, fosforo, bronze, miragem, lunar, polar, maldito
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools/out"
SRC = ROOT / "assets/pokemon/477/mega"
DEST = SRC / "s"
W, H = 88, 88
ANIMS = {
    "Idle": (88, 88, 6),
    "Walk": (88, 88, 8),
    "Attack": (128, 112, 12),
    "Shoot": (112, 96, 11),
    "Charge": (112, 96, 10),
    "Hurt": (136, 112, 2),
    "Faint": (96, 80, 6),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

_KEYS = (
    (0, 0, 0),
    (36, 29, 40),
    (52, 47, 54),
    (58, 38, 14),
    (67, 15, 84),
    (76, 67, 80),
    (97, 81, 101),
    (106, 78, 26),
    (109, 99, 110),
    (115, 27, 134),
    (127, 126, 128),
    (138, 30, 18),
    (141, 102, 149),
    (144, 142, 147),
    (149, 114, 30),
    (150, 83, 110),
    (161, 160, 161),
    (176, 60, 192),
    (179, 182, 176),
    (185, 151, 13),
    (193, 158, 49),
    (194, 198, 189),
    (201, 137, 209),
    (201, 151, 106),
    (210, 176, 18),
    (212, 214, 209),
    (215, 141, 214),
    (231, 202, 42),
    (236, 235, 235),
    (238, 214, 118),
    (241, 219, 93),
)

_KEY_ROLE = {
    (36, 29, 40): "body_deep",
    (52, 47, 54): "body_dark",
    (58, 38, 14): "trim_dark",
    (67, 15, 84): "purple_deep",
    (76, 67, 80): "body_mid",
    (97, 81, 101): "body_main",
    (106, 78, 26): "trim_brown",
    (109, 99, 110): "body_soft",
    (115, 27, 134): "purple_accent",
    (127, 126, 128): "metal_mid",
    (138, 30, 18): "seal_red",
    (141, 102, 149): "purple_soft",
    (144, 142, 147): "metal_dark",
    (149, 114, 30): "gold_dark",
    (150, 83, 110): "mauve",
    (161, 160, 161): "metal_light",
    (176, 60, 192): "purple_bright",
    (179, 182, 176): "ghost_light",
    (185, 151, 13): "gold_mid",
    (193, 158, 49): "gold_warm",
    (194, 198, 189): "armor_white",
    (201, 137, 209): "purple_glow",
    (201, 151, 106): "skin_warm",
    (210, 176, 18): "gold_main",
    (212, 214, 209): "armor_hi",
    (215, 141, 214): "purple_hi",
    (231, 202, 42): "gold_bright",
    (236, 235, 235): "armor_peak",
    (238, 214, 118): "gold_pale",
    (241, 219, 93): "gold_light",
}


def _pal(roles: dict[str, tuple[int, int, int]]) -> dict[tuple[int, int, int], tuple[int, int, int]]:
    out: dict[tuple[int, int, int], tuple[int, int, int]] = {}
    for key in _KEYS:
        if key == (0, 0, 0):
            continue
        role = _KEY_ROLE.get(key)
        if not role:
            out[key] = key
            continue
        out[key] = roles.get(role, key)
    return out


# Shiny oficial Dusknoir: corpo azul-turquesa, marcas douradas
_CANAL = _pal({
    "body_deep": (22, 48, 62),
    "body_dark": (28, 62, 78),
    "body_mid": (38, 88, 108),
    "body_main": (52, 118, 142),
    "body_soft": (68, 138, 158),
    "purple_deep": (30, 70, 88),
    "purple_accent": (44, 110, 130),
    "purple_soft": (72, 150, 168),
    "purple_bright": (88, 175, 192),
    "purple_glow": (100, 190, 205),
    "purple_hi": (118, 210, 220),
    "mauve": (58, 105, 125),
    "trim_dark": (18, 42, 55),
    "trim_brown": (28, 58, 72),
    "seal_red": (40, 95, 115),
    "metal_dark": (78, 98, 108),
    "metal_mid": (98, 118, 128),
    "metal_light": (130, 148, 158),
    "ghost_light": (160, 178, 188),
    "armor_white": (200, 218, 225),
    "armor_hi": (218, 232, 238),
    "armor_peak": (238, 245, 248),
    "gold_dark": (165, 130, 28),
    "gold_mid": (200, 168, 32),
    "gold_warm": (215, 182, 48),
    "gold_main": (228, 198, 42),
    "gold_bright": (245, 220, 72),
    "gold_pale": (248, 232, 120),
    "gold_light": (252, 238, 150),
    "skin_warm": (72, 125, 145),
})

_FUNERAL = _pal({
    "body_deep": (18, 18, 22),
    "body_dark": (32, 32, 38),
    "body_mid": (48, 50, 58),
    "body_main": (62, 64, 72),
    "body_soft": (78, 80, 88),
    "purple_deep": (40, 38, 58),
    "purple_accent": (58, 56, 82),
    "purple_soft": (88, 86, 108),
    "purple_bright": (110, 108, 132),
    "purple_glow": (130, 128, 155),
    "purple_hi": (155, 152, 178),
    "mauve": (95, 88, 108),
    "trim_dark": (28, 26, 32),
    "trim_brown": (42, 40, 48),
    "seal_red": (72, 68, 82),
    "metal_dark": (105, 108, 118),
    "metal_mid": (138, 142, 152),
    "metal_light": (175, 178, 188),
    "ghost_light": (195, 198, 208),
    "armor_white": (218, 220, 228),
    "armor_hi": (232, 234, 242),
    "armor_peak": (248, 248, 252),
    "gold_dark": (120, 125, 138),
    "gold_mid": (148, 152, 165),
    "gold_warm": (175, 178, 192),
    "gold_main": (195, 198, 212),
    "gold_bright": (215, 218, 232),
    "gold_pale": (232, 235, 245),
    "gold_light": (245, 247, 252),
    "skin_warm": (88, 85, 98),
})

_BRASA = _pal({
    "body_deep": (32, 18, 12),
    "body_dark": (48, 28, 18),
    "body_mid": (68, 38, 22),
    "body_main": (88, 48, 28),
    "body_soft": (105, 58, 35),
    "purple_deep": (58, 22, 18),
    "purple_accent": (95, 35, 22),
    "purple_soft": (125, 48, 32),
    "purple_bright": (155, 62, 38),
    "purple_glow": (185, 78, 48),
    "purple_hi": (210, 95, 58),
    "mauve": (118, 52, 38),
    "trim_dark": (42, 24, 15),
    "trim_brown": (78, 42, 25),
    "seal_red": (165, 42, 28),
    "metal_dark": (95, 68, 55),
    "metal_mid": (125, 92, 72),
    "metal_light": (158, 122, 98),
    "ghost_light": (185, 148, 118),
    "armor_white": (215, 175, 138),
    "armor_hi": (232, 195, 158),
    "armor_peak": (245, 218, 185),
    "gold_dark": (165, 58, 18),
    "gold_mid": (205, 88, 28),
    "gold_warm": (235, 118, 38),
    "gold_main": (255, 148, 48),
    "gold_bright": (255, 185, 72),
    "gold_pale": (255, 215, 118),
    "gold_light": (255, 235, 165),
    "skin_warm": (195, 105, 65),
})

_ECLIPSE = _pal({
    "body_deep": (8, 6, 18),
    "body_dark": (18, 14, 32),
    "body_mid": (32, 26, 48),
    "body_main": (48, 38, 68),
    "body_soft": (62, 52, 85),
    "purple_deep": (55, 18, 95),
    "purple_accent": (95, 35, 145),
    "purple_soft": (125, 62, 175),
    "purple_bright": (155, 88, 205),
    "purple_glow": (185, 118, 225),
    "purple_hi": (210, 145, 245),
    "mauve": (88, 48, 125),
    "trim_dark": (22, 16, 38),
    "trim_brown": (38, 28, 55),
    "seal_red": (125, 42, 165),
    "metal_dark": (78, 72, 95),
    "metal_mid": (108, 105, 128),
    "metal_light": (145, 142, 168),
    "ghost_light": (175, 172, 198),
    "armor_white": (205, 202, 228),
    "armor_hi": (225, 222, 245),
    "armor_peak": (242, 240, 255),
    "gold_dark": (125, 95, 35),
    "gold_mid": (165, 128, 48),
    "gold_warm": (195, 158, 62),
    "gold_main": (225, 188, 78),
    "gold_bright": (245, 215, 105),
    "gold_pale": (252, 232, 145),
    "gold_light": (255, 245, 175),
    "skin_warm": (118, 72, 155),
})

_FOSFORO = _pal({
    "body_deep": (12, 28, 18),
    "body_dark": (18, 42, 28),
    "body_mid": (28, 62, 42),
    "body_main": (42, 88, 58),
    "body_soft": (58, 115, 72),
    "purple_deep": (22, 55, 38),
    "purple_accent": (35, 95, 62),
    "purple_soft": (48, 125, 82),
    "purple_bright": (62, 155, 102),
    "purple_glow": (88, 185, 125),
    "purple_hi": (118, 215, 155),
    "mauve": (52, 108, 75),
    "trim_dark": (16, 38, 25),
    "trim_brown": (32, 65, 42),
    "seal_red": (48, 125, 68),
    "metal_dark": (72, 108, 85),
    "metal_mid": (98, 138, 108),
    "metal_light": (130, 168, 138),
    "ghost_light": (165, 198, 168),
    "armor_white": (195, 228, 198),
    "armor_hi": (218, 245, 218),
    "armor_peak": (238, 255, 238),
    "gold_dark": (125, 185, 48),
    "gold_mid": (165, 215, 62),
    "gold_warm": (195, 235, 78),
    "gold_main": (225, 255, 95),
    "gold_bright": (245, 255, 130),
    "gold_pale": (252, 255, 175),
    "gold_light": (255, 255, 210),
    "skin_warm": (88, 155, 105),
})

_BRONZE = _pal({
    "body_deep": (38, 28, 18),
    "body_dark": (55, 42, 28),
    "body_mid": (72, 58, 38),
    "body_main": (92, 75, 48),
    "body_soft": (112, 95, 62),
    "purple_deep": (48, 35, 28),
    "purple_accent": (75, 55, 42),
    "purple_soft": (105, 78, 58),
    "purple_bright": (135, 102, 72),
    "purple_glow": (165, 128, 88),
    "purple_hi": (195, 155, 108),
    "mauve": (98, 72, 55),
    "trim_dark": (42, 32, 22),
    "trim_brown": (68, 52, 35),
    "seal_red": (125, 68, 42),
    "metal_dark": (98, 78, 52),
    "metal_mid": (128, 105, 72),
    "metal_light": (165, 138, 98),
    "ghost_light": (195, 168, 125),
    "armor_white": (218, 195, 148),
    "armor_hi": (235, 215, 168),
    "armor_peak": (248, 232, 195),
    "gold_dark": (125, 88, 35),
    "gold_mid": (165, 118, 48),
    "gold_warm": (195, 145, 62),
    "gold_main": (225, 175, 78),
    "gold_bright": (245, 205, 105),
    "gold_pale": (252, 225, 145),
    "gold_light": (255, 238, 178),
    "skin_warm": (155, 115, 82),
})

_MIRAGEM = _pal({
    "body_deep": (48, 58, 72),
    "body_dark": (68, 78, 95),
    "body_mid": (88, 98, 118),
    "body_main": (108, 118, 142),
    "body_soft": (128, 138, 162),
    "purple_deep": (55, 68, 95),
    "purple_accent": (75, 95, 128),
    "purple_soft": (98, 125, 162),
    "purple_bright": (125, 155, 195),
    "purple_glow": (155, 185, 225),
    "purple_hi": (185, 215, 245),
    "mauve": (108, 125, 155),
    "trim_dark": (58, 48, 42),
    "trim_brown": (88, 72, 58),
    "seal_red": (125, 95, 78),
    "metal_dark": (118, 128, 142),
    "metal_mid": (148, 158, 172),
    "metal_light": (178, 188, 202),
    "ghost_light": (205, 215, 228),
    "armor_white": (228, 235, 245),
    "armor_hi": (238, 245, 252),
    "armor_peak": (252, 252, 255),
    "gold_dark": (165, 145, 55),
    "gold_mid": (205, 178, 68),
    "gold_warm": (235, 205, 82),
    "gold_main": (245, 225, 105),
    "gold_bright": (252, 238, 138),
    "gold_pale": (255, 248, 175),
    "gold_light": (255, 252, 205),
    "skin_warm": (155, 138, 118),
})

_LUNAR = _pal({
    "body_deep": (38, 22, 48),
    "body_dark": (58, 32, 72),
    "body_mid": (78, 45, 95),
    "body_main": (98, 58, 118),
    "body_soft": (118, 72, 138),
    "purple_deep": (72, 28, 88),
    "purple_accent": (108, 42, 125),
    "purple_soft": (142, 62, 155),
    "purple_bright": (175, 88, 185),
    "purple_glow": (205, 118, 210),
    "purple_hi": (230, 148, 228),
    "mauve": (125, 72, 142),
    "trim_dark": (48, 28, 58),
    "trim_brown": (78, 45, 88),
    "seal_red": (195, 62, 95),
    "metal_dark": (118, 105, 132),
    "metal_mid": (148, 138, 162),
    "metal_light": (185, 178, 198),
    "ghost_light": (215, 210, 228),
    "armor_white": (235, 232, 248),
    "armor_hi": (245, 242, 252),
    "armor_peak": (255, 252, 255),
    "gold_dark": (145, 125, 165),
    "gold_mid": (175, 155, 195),
    "gold_warm": (205, 185, 225),
    "gold_main": (228, 210, 245),
    "gold_bright": (245, 232, 255),
    "gold_pale": (252, 245, 255),
    "gold_light": (255, 252, 255),
    "skin_warm": (165, 95, 142),
})

_POLAR = _pal({
    "body_deep": (28, 42, 62),
    "body_dark": (42, 62, 88),
    "body_mid": (58, 85, 118),
    "body_main": (78, 108, 142),
    "body_soft": (98, 130, 162),
    "purple_deep": (48, 72, 105),
    "purple_accent": (72, 105, 142),
    "purple_soft": (98, 135, 175),
    "purple_bright": (125, 165, 205),
    "purple_glow": (155, 195, 235),
    "purple_hi": (185, 220, 248),
    "mauve": (88, 118, 155),
    "trim_dark": (38, 55, 75),
    "trim_brown": (62, 82, 105),
    "seal_red": (95, 125, 162),
    "metal_dark": (108, 128, 148),
    "metal_mid": (138, 158, 178),
    "metal_light": (175, 192, 210),
    "ghost_light": (205, 218, 235),
    "armor_white": (228, 238, 248),
    "armor_hi": (240, 248, 255),
    "armor_peak": (252, 255, 255),
    "gold_dark": (125, 148, 175),
    "gold_mid": (155, 178, 205),
    "gold_warm": (185, 205, 228),
    "gold_main": (210, 225, 245),
    "gold_bright": (232, 242, 255),
    "gold_pale": (245, 250, 255),
    "gold_light": (255, 255, 255),
    "skin_warm": (118, 148, 185),
})

_MALDITO = _pal({
    "body_deep": (32, 22, 12),
    "body_dark": (48, 32, 18),
    "body_mid": (62, 42, 25),
    "body_main": (78, 52, 32),
    "body_soft": (92, 62, 38),
    "purple_deep": (48, 28, 55),
    "purple_accent": (72, 42, 82),
    "purple_soft": (95, 58, 108),
    "purple_bright": (118, 75, 132),
    "purple_glow": (142, 95, 155),
    "purple_hi": (165, 118, 175),
    "mauve": (88, 58, 72),
    "trim_dark": (42, 28, 15),
    "trim_brown": (68, 45, 28),
    "seal_red": (125, 48, 58),
    "metal_dark": (105, 82, 42),
    "metal_mid": (138, 112, 62),
    "metal_light": (175, 148, 88),
    "ghost_light": (205, 182, 118),
    "armor_white": (235, 215, 148),
    "armor_hi": (245, 232, 175),
    "armor_peak": (255, 245, 205),
    "gold_dark": (185, 145, 28),
    "gold_mid": (215, 178, 42),
    "gold_warm": (235, 205, 58),
    "gold_main": (252, 228, 78),
    "gold_bright": (255, 245, 118),
    "gold_pale": (255, 252, 165),
    "gold_light": (255, 255, 205),
    "skin_warm": (195, 145, 72),
})

THEMES: list[tuple[str, str, dict]] = [
    ("Canal", "Shiny clássico: turquesa do portal, marcas douradas", _CANAL),
    ("Funeral", "Luto: cinza-chumbo, prata fria, olho pérola", _FUNERAL),
    ("Brasa", "Chama de túmulo: carvão e âmbar nas marcas zigzag", _BRASA),
    ("Eclipse", "Antimatéria: roxo profundo, halo violeta, ouro lunar", _ECLIPSE),
    ("Fósforo", "Cemitério: verde fosforescente no olho e nas marcas", _FOSFORO),
    ("Bronze", "Sino fúnebre: cobre envelhecido, patina e latão", _BRONZE),
    ("Miragem", "Dimensão espiritual: névoa azul, areia e ouro pálido", _MIRAGEM),
    ("Lunar", "Caçador noturno: violeta sangue, prata e selos rubros", _LUNAR),
    ("Polar", "Alma gelada: gelo azul, braços brancos, brilho frio", _POLAR),
    ("Maldito", "Ouro amaldiçoado: corpo derretido em ouro, sombra roxa", _MALDITO),
]

THEME_BY_SLUG = {t[0].lower(): t[2] for t in THEMES}
for slug, (_, _, tbl) in zip(
    ["canal", "funeral", "brasa", "eclipse", "fosforo", "bronze", "miragem", "lunar", "polar", "maldito"],
    THEMES,
):
    THEME_BY_SLUG[slug] = tbl


def recolor(im: Image.Image, table: dict) -> Image.Image:
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            key = (r, g, b)
            if key in KEEP:
                continue
            if key in table:
                nr, ng, nb = table[key]
                px[x, y] = (nr, ng, nb, a)
    return out


def front(shiny: bool) -> Image.Image:
    path = SRC / ("s/" if shiny else "") / "Idle.png"
    if not path.is_file():
        path = SRC / "Idle.png"
    im = Image.open(path).convert("RGBA")
    fw, fh = W, H
    return im.crop((0, 0, fw, fh))


def validate_all() -> None:
    for anim, (w, h, n) in ANIMS.items():
        p = SRC / f"{anim}.png"
        im = Image.open(p)
        if im.size != (w * n, h * 8):
            raise SystemExit(f"{anim}: {im.size} != {(w * n, h * 8)}")


def cell(im: Image.Image, scale: int, cw: int, ch: int) -> Image.Image:
    box = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    tile = 10
    draw = ImageDraw.Draw(box)
    for ty in range(0, ch, tile):
        for tx in range(0, cw, tile):
            fill = (38, 32, 48, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (22, 18, 28, 255)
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

    columns: list[tuple[str, str, dict | str]] = [("Normal", "mega base (paleta atual)", "normal")]
    columns += [(t, n, m) for t, n, m in THEMES]

    scale = 3
    pad = 10
    label_h = 48
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h
    cols = 4
    rows = (len(columns) + cols - 1) // cols
    gw = pad + cols * cell_w + (cols - 1) * pad
    gh = 78 + rows * cell_h + (rows - 1) * pad
    canvas = Image.new("RGBA", (gw, gh), (14, 12, 20, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 10), "Mega Dusknoir — 10 shinies (Idle de frente)", font=font, fill=(220, 210, 235, 255))
    draw.text(
        (pad, 32),
        "Fantasma · guia de almas · portal zigzag. Contorno preto fixo. Nada gravado até você escolher.",
        font=small,
        fill=(156, 148, 172, 255),
    )

    for i, (title, note, table) in enumerate(columns):
        col, row = i % cols, i // cols
        x0 = pad + col * (cell_w + pad)
        y0 = 78 + row * (cell_h + pad)
        draw.rectangle((x0, y0, x0 + cell_w, y0 + cell_h), fill=(28, 24, 38, 255))
        draw.text((x0 + 6, y0 + 4), title, font=font, fill=(232, 220, 245, 255))
        words = note.split()
        line_a = " ".join(words[:8]) if len(words) > 8 else note
        line_b = " ".join(words[8:]) if len(words) > 8 else ""
        draw.text((x0 + 6, y0 + 22), line_a, font=small, fill=(156, 148, 168, 255))
        if line_b:
            draw.text((x0 + 6, y0 + 34), line_b, font=small, fill=(156, 148, 168, 255))
        im = front(False) if table == "normal" else recolor(front(False), table)
        tile = cell(im, scale, cell_w - 4, cell_h - label_h)
        canvas.alpha_composite(tile, (x0 + 2, y0 + label_h))

    out_path = OUT / "mega-dusknoir-shiny-opcoes.png"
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