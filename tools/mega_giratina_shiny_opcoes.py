#!/usr/bin/env python3
"""Dez ideias de shiny do Mega Giratina (só paleta; prévia em tools/out/).

Âncoras: Giratina Renegado, Mundo Distorsão, antimatter, Turnback Cave, Origem.

  python3 tools/mega_giratina_shiny_opcoes.py
  python3 tools/mega_giratina_shiny_opcoes.py --apply SLUG

SLUG: antimatéria, renegado, grimorio, fenda, jade, flagelo, prisma, eclipse, inferno, espectro
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools/out"
SRC = ROOT / "assets/pokemon/487/mega"
DEST = SRC / "s"
W, H = 162, 88
ANIMS = {
    "Idle": (162, 88, 8),
    "Walk": (140, 86, 8),
    "Attack": (174, 108, 12),
    "Shoot": (174, 90, 11),
    "Charge": (146, 84, 10),
    "Hurt": (180, 104, 2),
    "Faint": (168, 84, 6),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

_KEYS = (
    (38, 11, 48), (59, 21, 71), (61, 9, 35), (74, 35, 84), (86, 13, 109),
    (91, 9, 46), (96, 50, 99), (102, 34, 27), (116, 17, 142), (118, 70, 125), (125, 8, 52),
    (131, 21, 115), (143, 99, 146), (147, 15, 184), (153, 50, 175),
    (156, 75, 39), (155, 94, 75), (167, 5, 53), (168, 33, 91), (169, 118, 174),
    (178, 26, 220), (187, 127, 175), (192, 65, 219), (193, 141, 194),
    (197, 106, 121), (210, 171, 207), (213, 32, 106), (217, 129, 48),
    (219, 95, 235), (221, 10, 68), (223, 46, 232), (225, 20, 195),
    (226, 199, 223), (229, 151, 63), (230, 148, 240), (238, 211, 156),
    (242, 198, 247), (243, 190, 89), (247, 231, 247), (248, 227, 152),
)

_KEY_ROLE = {
    (38, 11, 48): "body_deep",
    (59, 21, 71): "body_mid",
    (61, 9, 35): "body_shadow",
    (74, 35, 84): "body",
    (86, 13, 109): "wing_dark",
    (116, 17, 142): "wing",
    (91, 9, 46): "crimson_deep",
    (96, 50, 99): "mist_dark",
    (102, 34, 27): "rust_dark",
    (118, 70, 125): "mist_mid",
    (125, 8, 52): "crimson",
    (131, 21, 115): "wing_mid",
    (143, 99, 146): "mist",
    (147, 15, 184): "wing",
    (153, 50, 175): "wing_bright",
    (156, 75, 39): "rust",
    (155, 94, 75): "rust_mid",
    (167, 5, 53): "crimson_bright",
    (168, 33, 91): "crimson_wing",
    (169, 118, 174): "mist_bright",
    (178, 26, 220): "wing_glow",
    (187, 127, 175): "mist_light",
    (192, 65, 219): "wing_hot",
    (193, 141, 194): "mist_pale",
    (197, 106, 121): "mist_rose",
    (210, 171, 207): "body_pale",
    (213, 32, 106): "crimson_hot",
    (217, 129, 48): "gold_dark",
    (219, 95, 235): "wing_neon",
    (221, 10, 68): "crimson_core",
    (223, 46, 232): "wing_pulse",
    (225, 20, 195): "wing_edge",
    (226, 199, 223): "body_light",
    (229, 151, 63): "gold",
    (230, 148, 240): "wing_light",
    (238, 211, 156): "gold_skin",
    (242, 198, 247): "highlight",
    (243, 190, 89): "gold_bright",
    (247, 231, 247): "highlight_white",
    (248, 227, 152): "gold_pale",
}

ROLES = tuple(sorted(set(_KEY_ROLE.values())))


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


ANTIMATERIA = build_table(pal(
    body_deep=(18, 28, 40), body_mid=(32, 48, 72), body_shadow=(12, 20, 32), body=(48, 72, 104),
    wing_dark=(24, 88, 112), wing_mid=(40, 128, 152), wing=(56, 168, 192), wing_bright=(88, 200, 224),
    wing_glow=(120, 232, 248), wing_hot=(144, 240, 255), wing_neon=(168, 248, 255), wing_pulse=(104, 224, 240),
    wing_edge=(72, 192, 216), wing_light=(192, 248, 255),
    crimson_deep=(40, 56, 72), crimson=(56, 80, 104), crimson_bright=(72, 104, 128), crimson_wing=(48, 96, 120),
    crimson_core=(64, 120, 144), crimson_hot=(80, 144, 168),
    gold_dark=(136, 152, 168), gold=(192, 208, 224), gold_bright=(216, 232, 248), gold_pale=(232, 240, 255),
    gold_skin=(200, 216, 232),
    mist_dark=(56, 64, 80), mist_mid=(80, 96, 112), mist=(104, 120, 136), mist_bright=(136, 152, 168),
    mist_light=(168, 184, 200), mist_pale=(200, 216, 224), mist_rose=(184, 200, 216), body_pale=(216, 224, 232),
    body_light=(232, 240, 248), highlight=(240, 248, 255), highlight_white=(248, 252, 255),
    rust_dark=(64, 72, 80), rust=(96, 104, 112), rust_mid=(120, 128, 136),
))

RENEGADO = build_table(pal(
    body_deep=(32, 32, 40), body_mid=(48, 48, 56), body_shadow=(24, 24, 32), body=(72, 72, 88),
    wing_dark=(168, 128, 40), wing_mid=(200, 152, 48), wing=(232, 184, 56), wing_bright=(248, 208, 72),
    wing_glow=(255, 224, 96), wing_hot=(255, 232, 120), wing_neon=(255, 240, 144), wing_pulse=(248, 216, 88),
    wing_edge=(232, 192, 64), wing_light=(255, 248, 176),
    crimson_deep=(88, 64, 40), crimson=(120, 88, 48), crimson_bright=(152, 112, 56), crimson_wing=(184, 136, 64),
    crimson_core=(216, 160, 72), crimson_hot=(248, 184, 80),
    gold_dark=(40, 40, 48), gold=(56, 56, 72), gold_bright=(80, 80, 96), gold_pale=(104, 104, 120),
    gold_skin=(72, 72, 88),
    mist_dark=(88, 80, 72), mist_mid=(112, 104, 96), mist=(136, 128, 120), mist_bright=(168, 160, 152),
    mist_light=(200, 192, 184), mist_pale=(224, 216, 208), mist_rose=(208, 192, 176), body_pale=(232, 224, 216),
    body_light=(240, 232, 224), highlight=(248, 240, 232), highlight_white=(252, 248, 244),
    rust_dark=(64, 56, 48), rust=(96, 88, 72), rust_mid=(120, 112, 96),
))

GRIMORIO = build_table(pal(
    body_deep=(56, 40, 32), body_mid=(88, 64, 48), body_shadow=(40, 28, 24), body=(120, 88, 64),
    wing_dark=(48, 24, 64), wing_mid=(72, 32, 96), wing=(96, 40, 128), wing_bright=(128, 56, 160),
    wing_glow=(160, 72, 192), wing_hot=(184, 88, 216), wing_neon=(208, 104, 232), wing_pulse=(144, 64, 176),
    wing_edge=(112, 48, 144), wing_light=(232, 184, 248),
    crimson_deep=(88, 16, 32), crimson=(120, 24, 40), crimson_bright=(152, 32, 48), crimson_wing=(104, 20, 36),
    crimson_core=(184, 40, 56), crimson_hot=(216, 56, 72),
    gold_dark=(136, 88, 40), gold=(184, 120, 48), gold_bright=(216, 152, 64), gold_pale=(232, 184, 96),
    gold_skin=(200, 152, 88),
    mist_dark=(104, 88, 72), mist_mid=(136, 120, 104), mist=(168, 152, 128), mist_bright=(200, 184, 160),
    mist_light=(224, 208, 184), mist_pale=(240, 224, 200), mist_rose=(216, 176, 152), body_pale=(248, 232, 208),
    body_light=(252, 240, 224), highlight=(255, 248, 232), highlight_white=(255, 252, 244),
    rust_dark=(72, 48, 32), rust=(104, 72, 48), rust_mid=(136, 96, 64),
))

FENDA = build_table(pal(
    body_deep=(12, 16, 32), body_mid=(20, 28, 56), body_shadow=(8, 12, 24), body=(32, 40, 80),
    wing_dark=(16, 72, 48), wing_mid=(24, 104, 72), wing=(32, 136, 88), wing_bright=(48, 168, 112),
    wing_glow=(64, 200, 136), wing_hot=(88, 232, 160), wing_neon=(112, 248, 184), wing_pulse=(56, 184, 120),
    wing_edge=(40, 152, 96), wing_light=(160, 255, 200),
    crimson_deep=(40, 24, 64), crimson=(56, 32, 88), crimson_bright=(72, 40, 112), crimson_wing=(48, 28, 72),
    crimson_core=(88, 48, 128), crimson_hot=(104, 56, 152),
    gold_dark=(88, 104, 48), gold=(136, 168, 64), gold_bright=(168, 200, 80), gold_pale=(200, 232, 104),
    gold_skin=(152, 184, 88),
    mist_dark=(32, 40, 56), mist_mid=(48, 64, 80), mist=(64, 88, 104), mist_bright=(88, 112, 128),
    mist_light=(112, 136, 152), mist_pale=(136, 160, 176), mist_rose=(120, 144, 160), body_pale=(160, 184, 200),
    body_light=(184, 208, 224), highlight=(208, 232, 248), highlight_white=(232, 248, 255),
    rust_dark=(48, 56, 40), rust=(72, 88, 56), rust_mid=(96, 112, 72),
))

JADE = build_table(pal(
    body_deep=(16, 48, 32), body_mid=(24, 72, 48), body_shadow=(12, 32, 24), body=(40, 104, 72),
    wing_dark=(32, 88, 64), wing_mid=(48, 120, 88), wing=(64, 152, 112), wing_bright=(88, 184, 136),
    wing_glow=(112, 216, 160), wing_hot=(136, 232, 184), wing_neon=(160, 248, 200), wing_pulse=(96, 200, 144),
    wing_edge=(72, 168, 120), wing_light=(184, 248, 216),
    crimson_deep=(40, 72, 48), crimson=(56, 96, 64), crimson_bright=(72, 120, 80), crimson_wing=(48, 88, 56),
    crimson_core=(88, 136, 88), crimson_hot=(104, 160, 104),
    gold_dark=(136, 104, 40), gold=(200, 168, 56), gold_bright=(232, 200, 72), gold_pale=(248, 224, 104),
    gold_skin=(184, 152, 72),
    mist_dark=(56, 88, 72), mist_mid=(80, 112, 96), mist=(104, 136, 120), mist_bright=(136, 168, 144),
    mist_light=(168, 200, 176), mist_pale=(200, 232, 208), mist_rose=(184, 200, 168), body_pale=(224, 248, 224),
    body_light=(232, 255, 232), highlight=(240, 255, 240), highlight_white=(248, 255, 248),
    rust_dark=(64, 88, 56), rust=(96, 120, 88), rust_mid=(120, 144, 104),
))

FLAGELO = build_table(pal(
    body_deep=(24, 24, 28), body_mid=(40, 40, 48), body_shadow=(16, 16, 20), body=(64, 64, 72),
    wing_dark=(88, 16, 24), wing_mid=(120, 24, 32), wing=(152, 32, 40), wing_bright=(184, 48, 56),
    wing_glow=(216, 64, 72), wing_hot=(232, 88, 96), wing_neon=(248, 112, 120), wing_pulse=(200, 56, 64),
    wing_edge=(168, 40, 48), wing_light=(255, 160, 168),
    crimson_deep=(72, 8, 16), crimson=(104, 16, 24), crimson_bright=(136, 24, 32), crimson_wing=(88, 12, 20),
    crimson_core=(168, 32, 40), crimson_hot=(200, 48, 56),
    gold_dark=(88, 72, 48), gold=(136, 112, 72), gold_bright=(168, 136, 88), gold_pale=(200, 168, 104),
    gold_skin=(152, 128, 88),
    mist_dark=(72, 72, 80), mist_mid=(96, 96, 104), mist=(120, 120, 128), mist_bright=(144, 144, 152),
    mist_light=(168, 168, 176), mist_pale=(192, 192, 200), mist_rose=(176, 160, 160), body_pale=(216, 216, 224),
    body_light=(232, 232, 240), highlight=(240, 240, 248), highlight_white=(248, 248, 252),
    rust_dark=(72, 56, 48), rust=(104, 88, 72), rust_mid=(136, 120, 104),
))

PRISMA = build_table(pal(
    body_deep=(32, 56, 72), body_mid=(48, 88, 104), body_shadow=(24, 40, 56), body=(72, 120, 136),
    wing_dark=(152, 40, 120), wing_mid=(184, 56, 152), wing=(216, 72, 184), wing_bright=(232, 104, 200),
    wing_glow=(248, 136, 216), wing_hot=(255, 168, 232), wing_neon=(255, 200, 248), wing_pulse=(248, 120, 208),
    wing_edge=(200, 64, 168), wing_light=(255, 224, 248),
    crimson_deep=(72, 48, 88), crimson=(104, 72, 120), crimson_bright=(136, 96, 152), crimson_wing=(88, 56, 104),
    crimson_core=(168, 112, 176), crimson_hot=(200, 136, 208),
    gold_dark=(168, 136, 48), gold=(232, 200, 64), gold_bright=(255, 232, 88), gold_pale=(255, 248, 128),
    gold_skin=(216, 184, 88),
    mist_dark=(80, 96, 112), mist_mid=(104, 120, 136), mist=(128, 144, 160), mist_bright=(160, 176, 192),
    mist_light=(192, 208, 224), mist_pale=(224, 232, 248), mist_rose=(208, 192, 216), body_pale=(232, 240, 248),
    body_light=(240, 248, 255), highlight=(248, 252, 255), highlight_white=(252, 255, 255),
    rust_dark=(88, 72, 64), rust=(120, 104, 88), rust_mid=(144, 128, 112),
))

ECLIPSE = build_table(pal(
    body_deep=(32, 32, 56), body_mid=(48, 48, 88), body_shadow=(24, 24, 40), body=(72, 72, 120),
    wing_dark=(24, 40, 104), wing_mid=(32, 56, 136), wing=(48, 72, 168), wing_bright=(72, 104, 200),
    wing_glow=(96, 136, 232), wing_hot=(120, 168, 248), wing_neon=(144, 192, 255), wing_pulse=(88, 120, 216),
    wing_edge=(64, 96, 184), wing_light=(184, 216, 255),
    crimson_deep=(56, 40, 72), crimson=(80, 56, 96), crimson_bright=(104, 72, 120), crimson_wing=(72, 48, 88),
    crimson_core=(128, 88, 144), crimson_hot=(152, 104, 168),
    gold_dark=(168, 144, 64), gold=(232, 208, 88), gold_bright=(255, 232, 120), gold_pale=(255, 248, 160),
    gold_skin=(216, 192, 104),
    mist_dark=(80, 80, 112), mist_mid=(104, 104, 136), mist=(128, 128, 168), mist_bright=(160, 160, 200),
    mist_light=(192, 192, 224), mist_pale=(224, 224, 248), mist_rose=(208, 192, 216), body_pale=(232, 232, 248),
    body_light=(240, 240, 255), highlight=(248, 248, 255), highlight_white=(252, 252, 255),
    rust_dark=(72, 64, 88), rust=(104, 96, 120), rust_mid=(128, 120, 144),
))

INFERNO = build_table(pal(
    body_deep=(24, 16, 16), body_mid=(40, 24, 24), body_shadow=(16, 8, 8), body=(64, 40, 32),
    wing_dark=(200, 48, 16), wing_mid=(232, 72, 24), wing=(248, 104, 32), wing_bright=(255, 136, 48),
    wing_glow=(255, 168, 72), wing_hot=(255, 200, 104), wing_neon=(255, 224, 136), wing_pulse=(255, 152, 56),
    wing_edge=(248, 120, 40), wing_light=(255, 240, 184),
    crimson_deep=(120, 16, 8), crimson=(152, 24, 16), crimson_bright=(184, 32, 24), crimson_wing=(136, 20, 12),
    crimson_core=(216, 48, 24), crimson_hot=(248, 72, 40),
    gold_dark=(168, 88, 24), gold=(248, 168, 48), gold_bright=(255, 200, 72), gold_pale=(255, 224, 120),
    gold_skin=(232, 152, 64),
    mist_dark=(72, 48, 48), mist_mid=(104, 72, 72), mist=(136, 96, 96), mist_bright=(168, 120, 120),
    mist_light=(200, 144, 144), mist_pale=(232, 176, 168), mist_rose=(216, 136, 128), body_pale=(248, 200, 184),
    body_light=(255, 224, 208), highlight=(255, 240, 224), highlight_white=(255, 248, 240),
    rust_dark=(88, 48, 32), rust=(120, 72, 48), rust_mid=(152, 96, 64),
))

ESPECTRO = build_table(pal(
    body_deep=(56, 48, 80), body_mid=(88, 72, 120), body_shadow=(40, 32, 64), body=(120, 104, 160),
    wing_dark=(64, 72, 168), wing_mid=(88, 96, 200), wing=(112, 120, 232), wing_bright=(144, 152, 248),
    wing_glow=(176, 184, 255), wing_hot=(200, 208, 255), wing_neon=(224, 224, 255), wing_pulse=(160, 168, 240),
    wing_edge=(128, 136, 216), wing_light=(240, 240, 255),
    crimson_deep=(88, 64, 120), crimson=(120, 88, 152), crimson_bright=(152, 112, 184), crimson_wing=(104, 72, 136),
    crimson_core=(184, 136, 208), crimson_hot=(216, 160, 232),
    gold_dark=(184, 184, 200), gold=(232, 232, 248), gold_bright=(248, 248, 255), gold_pale=(255, 255, 255),
    gold_skin=(216, 216, 232),
    mist_dark=(104, 96, 136), mist_mid=(136, 128, 168), mist=(168, 160, 200), mist_bright=(200, 192, 232),
    mist_light=(232, 224, 248), mist_pale=(248, 240, 255), mist_rose=(224, 208, 232), body_pale=(248, 244, 255),
    body_light=(252, 248, 255), highlight=(255, 252, 255), highlight_white=(255, 255, 255),
    rust_dark=(96, 88, 104), rust=(128, 120, 136), rust_mid=(152, 144, 160),
))

THEMES: list[tuple[str, str, dict]] = [
    ("Antimatéria", "Mundo Distorsão — aço-fantasma, asas ciano, ouro cromado", ANTIMATERIA),
    ("Renegado", "O exilado — corpo cinza-frio, asas douradas rebeldes", RENEGADO),
    ("Grimório", "Proibido em Sinnoh — pergaminho, tinta violeta, ouro cobre", GRIMORIO),
    ("Fenda", "Grieta antimatéria — abismo azul, tendrils verde-espectral", FENDA),
    ("Jade maldito", "Dragão oriental — jade profundo, coroa dourada", JADE),
    ("Flagelo", "Turnback Cave — ferro enferrujado, asas sangue, ouro opaco", FLAGELO),
    ("Prisma", "Ira prismática — corpo turquesa, asas magenta, ouro solar", PRISMA),
    ("Eclipse", "Sombra lunar — corpo lavanda, asas noite, ouro luar", ECLIPSE),
    ("Inferno", "Origem em fúria — carvão, chamas brancas, ouro fundido", INFERNO),
    ("Espectro real", "Lendário Fantasma — violeta etéreo, asas reais, platina", ESPECTRO),
]

THEME_BY_SLUG = {
    "antimateria": ANTIMATERIA,
    "renegado": RENEGADO,
    "grimorio": GRIMORIO,
    "fenda": FENDA,
    "jade": JADE,
    "flagelo": FLAGELO,
    "prisma": PRISMA,
    "eclipse": ECLIPSE,
    "inferno": INFERNO,
    "espectro": ESPECTRO,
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
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 15)
        small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 9)
    except OSError:
        font = ImageFont.load_default()
        small = font

    columns: list[tuple[str, str, dict | str]] = [
        ("Normal", "Mega atual (não shiny)", "normal"),
    ]
    columns += [(t, n, m) for t, n, m in THEMES]

    scale = 2
    pad = 8
    label_h = 48
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h
    cols = 3
    rows = (len(columns) + cols - 1) // cols
    gw = pad + cols * cell_w + (cols - 1) * pad
    gh = 82 + rows * cell_h + (rows - 1) * pad
    canvas = Image.new("RGBA", (gw, gh), (14, 18, 24, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 8), "Mega Giratina — 10 shines (Idle frente)", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 28),
        "Fantasma/Dragão · Renegado do Mundo Distorsão. Contorno preto fixo. Nada gravado até escolher.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    draw.text(
        (pad, 44),
        "Aplicar: python3 tools/mega_giratina_shiny_opcoes.py --apply <slug>",
        font=small,
        fill=(140, 160, 176, 255),
    )

    for i, (title, note, table) in enumerate(columns):
        col, row = i % cols, i // cols
        x0 = pad + col * (cell_w + pad)
        y0 = 82 + row * (cell_h + pad)
        draw.rectangle((x0, y0, x0 + cell_w, y0 + cell_h), fill=(24, 28, 34, 255))
        draw.text((x0 + 6, y0 + 4), title, font=font, fill=(232, 220, 200, 255))
        words = note.split()
        line_a = " ".join(words[:6]) if len(words) > 6 else note
        line_b = " ".join(words[6:12]) if len(words) > 6 else ""
        line_c = " ".join(words[12:]) if len(words) > 12 else ""
        draw.text((x0 + 6, y0 + 22), line_a, font=small, fill=(156, 168, 184, 255))
        if line_b:
            draw.text((x0 + 6, y0 + 33), line_b, font=small, fill=(156, 168, 184, 255))
        if line_c:
            draw.text((x0 + 6, y0 + 44), line_c, font=small, fill=(156, 168, 184, 255))
        if table == "normal":
            im = front(False)
        else:
            im = recolor(front(False), table)
        tile = cell(im, scale, cell_w - 4, cell_h - label_h)
        canvas.alpha_composite(tile, (x0 + 2, y0 + label_h))

    out_path = OUT / "mega-giratina-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", metavar="SLUG", help="gravar pasta mega/s/")
    args = ap.parse_args()
    if args.apply:
        slug = args.apply.lower().strip().replace("é", "e")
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