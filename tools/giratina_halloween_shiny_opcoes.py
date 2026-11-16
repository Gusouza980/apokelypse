#!/usr/bin/env python3
"""Dez ideias de shiny da skin Halloween do Giratina (dex 487, pasta halloween/).

Só paleta; prévia em tools/out/. Não grava em assets até --apply.

  python3 tools/giratina_halloween_shiny_opcoes.py
  python3 tools/giratina_halloween_shiny_opcoes.py --apply <slug>

SLUG: espectro, abobora, gelo, necrose, eter, ferrugem, ouro, esmeralda, veludo, inferno
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools/out"
SRC = ROOT / "assets/pokemon/487/halloween"
DEST = SRC / "s"

W, H = 146, 100
KEEP = {(0, 0, 0)}
ANIMS = {
    "Idle": (146, 100, 8),
    "Walk": (146, 96, 8),
    "Attack": (216, 126, 12),
    "Shoot": (164, 116, 11),
    "Charge": (150, 98, 10),
    "Hurt": (156, 104, 2),
    "Faint": (174, 108, 6),
}

_KEYS = (
    (38, 22, 32), (50, 31, 49), (66, 43, 64), (74, 18, 33), (83, 49, 80),
    (94, 18, 29), (97, 71, 88), (106, 81, 40), (117, 24, 50), (118, 90, 105),
    (118, 102, 50), (124, 54, 117), (138, 108, 51), (140, 111, 122), (156, 30, 62),
    (161, 136, 142), (165, 51, 121), (165, 173, 56), (166, 215, 109), (175, 138, 68),
    (181, 132, 111), (181, 156, 165), (187, 73, 177), (188, 12, 44), (197, 48, 83),
    (200, 175, 187), (202, 221, 144), (216, 171, 90), (219, 196, 202), (220, 127, 185),
    (226, 23, 58), (228, 166, 156), (231, 224, 219), (236, 227, 162), (238, 99, 120),
    (239, 53, 86), (241, 204, 118), (244, 216, 197), (245, 242, 239), (71, 56, 30),
)

_KEY_ROLE = {
    (38, 22, 32): "body_deep",
    (50, 31, 49): "body_deep",
    (66, 43, 64): "body_mid",
    (74, 18, 33): "crimson_deep",
    (83, 49, 80): "body",
    (94, 18, 29): "crimson_deep",
    (97, 71, 88): "body",
    (71, 56, 30): "bone_dark",
    (106, 81, 40): "bone",
    (138, 108, 51): "bone",
    (175, 138, 68): "bone_mid",
    (216, 171, 90): "bone_mid",
    (241, 204, 118): "bone_pale",
    (236, 227, 162): "bone_pale",
    (118, 102, 50): "ect_dark",
    (165, 173, 56): "ect_dark",
    (166, 215, 109): "ect",
    (202, 221, 144): "ect_bright",
    (117, 24, 50): "crimson",
    (156, 30, 62): "crimson",
    (188, 12, 44): "crimson",
    (197, 48, 83): "crimson",
    (226, 23, 58): "crimson",
    (124, 54, 117): "claw",
    (165, 51, 121): "claw",
    (187, 73, 177): "claw",
    (220, 127, 185): "claw_bright",
    (238, 99, 120): "claw_bright",
    (239, 53, 86): "claw_bright",
    (118, 90, 105): "body_soft",
    (140, 111, 122): "body_soft",
    (161, 136, 142): "body_pale",
    (181, 132, 111): "body_pale",
    (181, 156, 165): "body_pale",
    (200, 175, 187): "body_pale",
    (219, 196, 202): "body_pale",
    (228, 166, 156): "body_pale",
    (231, 224, 219): "body_pale",
    (244, 216, 197): "body_pale",
    (245, 242, 239): "body_pale",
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


ESPECTRO = build_table(pal(
    body_deep=(16, 24, 40), body_mid=(32, 48, 72), body=(56, 80, 112), body_soft=(88, 112, 144),
    body_pale=(184, 208, 232),
    bone_dark=(72, 88, 112), bone=(136, 160, 192), bone_mid=(176, 200, 224), bone_pale=(216, 232, 248),
    ect_dark=(32, 96, 112), ect=(96, 200, 224), ect_bright=(176, 240, 255),
    crimson_deep=(48, 56, 96), crimson=(112, 128, 184),
    claw=(64, 96, 144), claw_bright=(144, 192, 240),
))

ABOBORA = build_table(pal(
    body_deep=(48, 24, 8), body_mid=(88, 48, 16), body=(136, 72, 24), body_soft=(176, 104, 40),
    body_pale=(232, 168, 88),
    bone_dark=(96, 56, 16), bone=(176, 112, 32), bone_mid=(224, 152, 48), bone_pale=(248, 200, 96),
    ect_dark=(40, 88, 24), ect=(80, 168, 48), ect_bright=(160, 232, 96),
    crimson_deep=(112, 24, 8), crimson=(200, 56, 24),
    claw=(184, 64, 16), claw_bright=(255, 136, 48),
))

GELO = build_table(pal(
    body_deep=(16, 32, 48), body_mid=(32, 64, 88), body=(56, 96, 128), body_soft=(96, 144, 176),
    body_pale=(200, 224, 240),
    bone_dark=(80, 120, 144), bone=(144, 184, 208), bone_mid=(192, 224, 240), bone_pale=(232, 248, 255),
    ect_dark=(48, 112, 120), ect=(128, 208, 216), ect_bright=(200, 248, 255),
    crimson_deep=(24, 64, 96), crimson=(80, 160, 200),
    claw=(64, 128, 176), claw_bright=(160, 216, 248),
))

NECROSE = build_table(pal(
    body_deep=(12, 16, 8), body_mid=(32, 40, 24), body=(56, 64, 40), body_soft=(88, 96, 64),
    body_pale=(160, 168, 128),
    bone_dark=(64, 72, 48), bone=(128, 136, 96), bone_mid=(176, 184, 136), bone_pale=(216, 224, 176),
    ect_dark=(24, 72, 16), ect=(64, 160, 32), ect_bright=(144, 224, 80),
    crimson_deep=(56, 16, 16), crimson=(128, 40, 32),
    claw=(88, 56, 104), claw_bright=(168, 96, 152),
))

ETER = build_table(pal(
    body_deep=(24, 16, 40), body_mid=(56, 40, 88), body=(96, 72, 144), body_soft=(136, 112, 184),
    body_pale=(208, 192, 232),
    bone_dark=(88, 64, 120), bone=(144, 120, 176), bone_mid=(192, 168, 216), bone_pale=(232, 216, 248),
    ect_dark=(32, 96, 120), ect=(96, 200, 232), ect_bright=(176, 240, 255),
    crimson_deep=(80, 40, 112), crimson=(160, 96, 200),
    claw=(96, 64, 176), claw_bright=(160, 232, 255),
))

FERRUGEM = build_table(pal(
    body_deep=(32, 20, 12), body_mid=(64, 40, 24), body=(104, 64, 40), body_soft=(144, 96, 64),
    body_pale=(200, 152, 112),
    bone_dark=(80, 56, 32), bone=(136, 96, 56), bone_mid=(184, 136, 80), bone_pale=(224, 184, 120),
    ect_dark=(56, 72, 24), ect=(120, 144, 48), ect_bright=(184, 200, 96),
    crimson_deep=(88, 24, 16), crimson=(168, 48, 32),
    claw=(112, 48, 40), claw_bright=(200, 80, 56),
))

OURO = build_table(pal(
    body_deep=(40, 32, 8), body_mid=(88, 72, 16), body=(136, 112, 32), body_soft=(176, 152, 64),
    body_pale=(232, 216, 128),
    bone_dark=(96, 80, 24), bone=(176, 144, 48), bone_mid=(224, 192, 80), bone_pale=(255, 232, 144),
    ect_dark=(56, 96, 32), ect=(120, 184, 64), ect_bright=(200, 240, 128),
    crimson_deep=(112, 48, 16), crimson=(200, 96, 40),
    claw=(184, 96, 24), claw_bright=(255, 168, 64),
))

ESMERALDA = build_table(pal(
    body_deep=(8, 32, 24), body_mid=(16, 64, 48), body=(32, 104, 80), body_soft=(64, 144, 112),
    body_pale=(144, 200, 168),
    bone_dark=(48, 88, 64), bone=(96, 144, 104), bone_mid=(144, 184, 136), bone_pale=(200, 232, 200),
    ect_dark=(24, 88, 48), ect=(64, 176, 96), ect_bright=(160, 240, 176),
    crimson_deep=(16, 72, 56), crimson=(40, 136, 104),
    claw=(32, 120, 96), claw_bright=(96, 216, 168),
))

VELUDO = build_table(pal(
    body_deep=(32, 8, 40), body_mid=(64, 24, 80), body=(96, 48, 112), body_soft=(136, 80, 152),
    body_pale=(200, 160, 208),
    bone_dark=(80, 48, 88), bone=(144, 104, 152), bone_mid=(184, 144, 192), bone_pale=(232, 200, 240),
    ect_dark=(40, 24, 56), ect=(104, 64, 128), ect_bright=(176, 128, 200),
    crimson_deep=(80, 16, 48), crimson=(168, 48, 88),
    claw=(128, 32, 96), claw_bright=(216, 96, 168),
))

INFERNO = build_table(pal(
    body_deep=(16, 8, 8), body_mid=(40, 24, 16), body=(72, 40, 24), body_soft=(112, 64, 40),
    body_pale=(176, 120, 88),
    bone_dark=(88, 48, 16), bone=(168, 96, 32), bone_mid=(224, 144, 48), bone_pale=(255, 200, 120),
    ect_dark=(96, 24, 8), ect=(240, 120, 32), ect_bright=(255, 216, 160),
    crimson_deep=(112, 8, 8), crimson=(232, 48, 24),
    claw=(200, 64, 16), claw_bright=(255, 160, 64),
))

THEMES: list[tuple[str, str, dict]] = [
    ("Espectro", "Lua na Distorsão — corpo aço, névoa ciano, garras prata", ESPECTRO),
    ("Abóbora", "Jack-o'-lantern — massa laranja, ectoplasma verde, ouro grelha", ABOBORA),
    ("Gelo", "Fantasma do inverno — violeta gelo, osso gelado, bruma ácida", GELO),
    ("Necrose", "Putrefação — carcaça musgo, osso amarelado, garras fungo", NECROSE),
    ("Éter", "Zumbi cósmico — indigo profundo, chama ciano, garras violeta", ETER),
    ("Ferrugem", "Portão enferrujado — ferro Turnback, sangue seco, limo", FERRUGEM),
    ("Ouro maldito", "Relíquia amaldiçoada — corpo âmbar, verde veneno, rubi", OURO),
    ("Esmeralda", "Jade dos mortos — dragão verde, garras esmeralda, ouro fosco", ESMERALDA),
    ("Veludo", "Salão gotico — púrpura royal, asas ameixa, ouro pálido", VELUDO),
    ("Inferno", "Chama fantasma — carvão, fogo laranja, garras em brasa", INFERNO),
]

THEME_BY_SLUG = {
    "espectro": ESPECTRO,
    "abobora": ABOBORA,
    "gelo": GELO,
    "necrose": NECROSE,
    "eter": ETER,
    "ferrugem": FERRUGEM,
    "ouro": OURO,
    "esmeralda": ESMERALDA,
    "veludo": VELUDO,
    "inferno": INFERNO,
}


def load_idle(shiny: bool = False) -> Image.Image:
    sub = "s/" if shiny else ""
    return Image.open(SRC / f"{sub}Idle.png").convert("RGBA")


def front(shiny: bool = False) -> Image.Image:
    return load_idle(shiny).crop((0, 0, W, H))


def recolor(im: Image.Image, table: dict) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing: set[tuple[int, int, int]] = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 40 or (r, g, b) in KEEP:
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
            fill = (48, 36, 32, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (28, 22, 20, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox() or (0, 0, im.width, im.height))
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((cw - drawn.width) // 2, max(4, (ch - drawn.height) // 2)))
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
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 14)
        small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 9)
    except OSError:
        font = ImageFont.load_default()
        small = font

    columns: list[tuple[str, str, dict | str]] = [
        ("Halloween", "Skin atual (não shiny)", "normal"),
    ]
    columns += [(t, n, m) for t, n, m in THEMES]

    scale = 1
    pad = 8
    label_h = 52
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h
    cols = 4
    rows = (len(columns) + cols - 1) // cols
    gw = pad + cols * cell_w + (cols - 1) * pad
    gh = 78 + rows * cell_h + (rows - 1) * pad
    canvas = Image.new("RGBA", (gw, gh), (14, 12, 18, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 6), "Giratina Halloween — 10 shinies (Idle frente)", font=font, fill=(232, 220, 200, 255))
    draw.text(
        (pad, 24),
        "Origem · skin Mimikyu. Contorno preto fixo. Nada em assets/487/halloween/s/ até escolher.",
        font=small,
        fill=(156, 148, 168, 255),
    )
    draw.text(
        (pad, 38),
        "Aplicar: python3 tools/giratina_halloween_shiny_opcoes.py --apply <slug>",
        font=small,
        fill=(140, 132, 152, 255),
    )

    shiny_exists = (SRC / "s" / "Idle.png").is_file()
    if shiny_exists:
        draw.text((pad, 52), "Coluna Atual: shiny já em disco.", font=small, fill=(200, 176, 120, 255))

    for i, (title, note, table) in enumerate(columns):
        col, row = i % cols, i // cols
        x0 = pad + col * (cell_w + pad)
        y0 = 78 + row * (cell_h + pad)
        draw.rectangle((x0, y0, x0 + cell_w, y0 + cell_h), fill=(28, 24, 30, 255))
        draw.text((x0 + 6, y0 + 4), title, font=font, fill=(240, 220, 200, 255))
        words = note.split()
        line_a = " ".join(words[:7])
        line_b = " ".join(words[7:14]) if len(words) > 7 else ""
        line_c = " ".join(words[14:]) if len(words) > 14 else ""
        draw.text((x0 + 6, y0 + 22), line_a, font=small, fill=(152, 144, 164, 255))
        if line_b:
            draw.text((x0 + 6, y0 + 33), line_b, font=small, fill=(152, 144, 164, 255))
        if line_c:
            draw.text((x0 + 6, y0 + 44), line_c, font=small, fill=(152, 144, 164, 255))
        if table == "normal":
            im = front(False)
        else:
            im = recolor(front(False), table)
        tile = cell(im, scale, cell_w - 4, cell_h - label_h)
        canvas.alpha_composite(tile, (x0 + 2, y0 + label_h))

    out_path = OUT / "giratina-halloween-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)
    zoom = front(False)
    zoom = zoom.resize((zoom.width * 4, zoom.height * 4), Image.NEAREST)
    zpath = OUT / "giratina-hw-base-frente-4x.png"
    cell(zoom, 1, zoom.width + 16, zoom.height + 16).save(zpath)
    print("ok", zpath)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", metavar="SLUG", help="gravar pasta halloween/s/")
    args = ap.parse_args()
    if args.apply:
        slug = args.apply.lower().strip().replace("é", "e")
        table = THEME_BY_SLUG.get(slug)
        if not table:
            print("slug:", ", ".join(sorted(THEME_BY_SLUG)))
            sys.exit(1)
        apply_sheets(table)
        return
    preview_grid()


if __name__ == "__main__":
    main()