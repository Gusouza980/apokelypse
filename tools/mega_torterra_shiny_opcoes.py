#!/usr/bin/env python3
"""Dez ideias de shiny do Mega Torterra (só paleta; prévia em tools/out/).

Âncoras: tartaruga-árvore, Grama/Terra, continente nas costas, flores na crosta.

  python3 tools/mega_torterra_shiny_opcoes.py
  python3 tools/mega_torterra_shiny_opcoes.py --apply SLUG

SLUG: outono, cerejeira, savana, musgo, vulcao, geada, toxico, litoral, trigo, aurora
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
SRC = ROOT / "assets/pokemon/389/mega"
DEST = SRC / "s"
W, H = 80, 72
ANIMS = {
    "Idle": (80, 72, 6),
    "Walk": (80, 72, 8),
    "Attack": (128, 104, 12),
    "Shoot": (104, 88, 11),
    "Charge": (96, 80, 10),
    "Hurt": (96, 88, 2),
    "Faint": (88, 72, 6),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

# Todas as cores não-KEEP do sprite (30)
_KEYS = (
    (23, 62, 35),
    (68, 134, 64),
    (61, 35, 34),
    (248, 236, 161),
    (211, 210, 210),
    (45, 99, 48),
    (245, 108, 123),
    (50, 50, 54),
    (124, 87, 67),
    (118, 116, 125),
    (94, 163, 90),
    (248, 137, 145),
    (241, 239, 237),
    (92, 90, 98),
    (86, 59, 49),
    (180, 63, 89),
    (68, 68, 74),
    (219, 82, 104),
    (148, 146, 152),
    (149, 50, 73),
    (144, 194, 125),
    (184, 183, 182),
    (245, 190, 194),
    (110, 41, 58),
    (169, 20, 35),
    (67, 94, 162),
    (158, 122, 100),
    (199, 197, 133),
    (80, 94, 154),
    (190, 138, 150),
)

# Papel de cada cor na arte (mapeamento consistente entre temas)
_KEY_ROLE = {
    (23, 62, 35): "folha_esc",
    (68, 134, 64): "folha",
    (61, 35, 34): "terra",
    (248, 236, 161): "claro",
    (211, 210, 210): "pedra",
    (45, 99, 48): "folha_med",
    (245, 108, 123): "flor",
    (50, 50, 54): "pedra_esc",
    (124, 87, 67): "casca",
    (118, 116, 125): "pedra",
    (94, 163, 90): "folha_clara",
    (248, 137, 145): "flor_clara",
    (241, 239, 237): "neve",
    (92, 90, 98): "pedra_med",
    (86, 59, 49): "terra_esc",
    (180, 63, 89): "flor",
    (68, 68, 74): "pedra_esc",
    (219, 82, 104): "flor",
    (148, 146, 152): "pedra",
    (149, 50, 73): "flor_esc",
    (144, 194, 125): "folha_luz",
    (184, 183, 182): "pedra",
    (245, 190, 194): "flor_pale",
    (110, 41, 58): "flor_esc",
    (169, 20, 35): "flor_viva",
    (67, 94, 162): "agua",
    (158, 122, 100): "casca",
    (199, 197, 133): "areia",
    (80, 94, 154): "agua_esc",
    (190, 138, 150): "flor_pale",
}

ROLES = (
    "folha_esc",
    "folha",
    "folha_med",
    "folha_clara",
    "folha_luz",
    "terra",
    "terra_esc",
    "casca",
    "areia",
    "claro",
    "neve",
    "pedra_esc",
    "pedra_med",
    "pedra",
    "agua",
    "agua_esc",
    "flor_viva",
    "flor_esc",
    "flor",
    "flor_clara",
    "flor_pale",
)


def build_table(role_rgb: dict[str, tuple[int, int, int]]) -> dict:
    out = {}
    for key in _KEYS:
        role = _KEY_ROLE[key]
        if role not in role_rgb:
            raise ValueError(f"tema sem papel {role}")
        out[key] = role_rgb[role]
    return out


def pal(**kw: tuple[int, int, int]) -> dict[str, tuple[int, int, int]]:
    return {r: kw[r] for r in ROLES}


OUTONO = build_table(
    pal(
        folha_esc=(120, 48, 24),
        folha=(168, 88, 32),
        folha_med=(200, 112, 40),
        folha_clara=(232, 152, 56),
        folha_luz=(248, 184, 88),
        terra=(88, 48, 28),
        terra_esc=(56, 32, 20),
        casca=(144, 80, 40),
        areia=(232, 200, 120),
        claro=(248, 220, 160),
        neve=(248, 232, 208),
        pedra_esc=(72, 56, 48),
        pedra_med=(120, 96, 80),
        pedra=(168, 136, 112),
        agua=(104, 136, 168),
        agua_esc=(80, 104, 136),
        flor_viva=(200, 48, 24),
        flor_esc=(160, 40, 32),
        flor=(224, 96, 48),
        flor_clara=(248, 144, 72),
        flor_pale=(248, 184, 136),
    )
)

CEREJEIRA = build_table(
    pal(
        folha_esc=(56, 88, 48),
        folha=(88, 136, 72),
        folha_med=(120, 168, 96),
        folha_clara=(168, 208, 128),
        folha_luz=(200, 232, 168),
        terra=(96, 56, 52),
        terra_esc=(72, 40, 44),
        casca=(136, 88, 88),
        areia=(248, 224, 216),
        claro=(255, 240, 248),
        neve=(255, 248, 252),
        pedra_esc=(88, 72, 80),
        pedra_med=(136, 120, 128),
        pedra=(184, 168, 176),
        agua=(136, 168, 200),
        agua_esc=(104, 128, 168),
        flor_viva=(224, 48, 104),
        flor_esc=(184, 40, 88),
        flor=(248, 120, 168),
        flor_clara=(255, 168, 200),
        flor_pale=(255, 208, 224),
    )
)

SAVANA = build_table(
    pal(
        folha_esc=(104, 88, 32),
        folha=(144, 120, 48),
        folha_med=(184, 152, 56),
        folha_clara=(216, 184, 72),
        folha_luz=(240, 208, 96),
        terra=(120, 72, 40),
        terra_esc=(88, 48, 28),
        casca=(160, 104, 56),
        areia=(232, 200, 128),
        claro=(248, 232, 168),
        neve=(248, 240, 216),
        pedra_esc=(96, 80, 64),
        pedra_med=(144, 120, 96),
        pedra=(192, 160, 128),
        agua=(120, 144, 168),
        agua_esc=(88, 112, 144),
        flor_viva=(200, 120, 40),
        flor_esc=(168, 96, 32),
        flor=(232, 160, 56),
        flor_clara=(248, 192, 96),
        flor_pale=(248, 216, 160),
    )
)

MUSGO = build_table(
    pal(
        folha_esc=(16, 56, 40),
        folha=(32, 96, 64),
        folha_med=(48, 128, 80),
        folha_clara=(72, 168, 104),
        folha_luz=(120, 200, 136),
        terra=(48, 40, 32),
        terra_esc=(32, 28, 24),
        casca=(88, 72, 56),
        areia=(168, 184, 128),
        claro=(200, 216, 160),
        neve=(216, 232, 192),
        pedra_esc=(40, 48, 44),
        pedra_med=(64, 80, 72),
        pedra=(96, 120, 104),
        agua=(48, 112, 104),
        agua_esc=(32, 88, 80),
        flor_viva=(88, 168, 64),
        flor_esc=(64, 136, 48),
        flor=(104, 192, 80),
        flor_clara=(136, 216, 112),
        flor_pale=(184, 232, 160),
    )
)

VULCAO = build_table(
    pal(
        folha_esc=(48, 24, 24),
        folha=(72, 32, 28),
        folha_med=(104, 48, 32),
        folha_clara=(136, 64, 40),
        folha_luz=(168, 88, 48),
        terra=(40, 32, 32),
        terra_esc=(24, 20, 20),
        casca=(72, 48, 40),
        areia=(184, 120, 72),
        claro=(232, 168, 96),
        neve=(248, 200, 160),
        pedra_esc=(32, 28, 32),
        pedra_med=(56, 48, 56),
        pedra=(88, 72, 80),
        agua=(120, 40, 32),
        agua_esc=(88, 32, 24),
        flor_viva=(248, 64, 24),
        flor_esc=(200, 48, 16),
        flor=(248, 104, 40),
        flor_clara=(248, 144, 64),
        flor_pale=(248, 184, 120),
    )
)

GEADA = build_table(
    pal(
        folha_esc=(48, 80, 88),
        folha=(72, 120, 128),
        folha_med=(104, 152, 168),
        folha_clara=(144, 192, 208),
        folha_luz=(184, 224, 240),
        terra=(88, 72, 64),
        terra_esc=(64, 48, 48),
        casca=(128, 104, 96),
        areia=(216, 224, 232),
        claro=(240, 248, 255),
        neve=(252, 252, 255),
        pedra_esc=(72, 80, 88),
        pedra_med=(120, 128, 144),
        pedra=(168, 176, 192),
        agua=(104, 152, 192),
        agua_esc=(72, 112, 160),
        flor_viva=(136, 168, 208),
        flor_esc=(104, 136, 184),
        flor=(168, 200, 232),
        flor_clara=(192, 224, 248),
        flor_pale=(216, 232, 248),
    )
)

TOXICO = build_table(
    pal(
        folha_esc=(48, 24, 72),
        folha=(72, 40, 112),
        folha_med=(104, 56, 144),
        folha_clara=(136, 80, 176),
        folha_luz=(168, 112, 208),
        terra=(56, 40, 48),
        terra_esc=(40, 28, 36),
        casca=(96, 72, 88),
        areia=(184, 168, 200),
        claro=(216, 200, 232),
        neve=(232, 224, 248),
        pedra_esc=(48, 40, 56),
        pedra_med=(80, 72, 96),
        pedra=(120, 112, 136),
        agua=(88, 48, 160),
        agua_esc=(64, 32, 128),
        flor_viva=(200, 40, 200),
        flor_esc=(160, 32, 168),
        flor=(232, 72, 232),
        flor_clara=(248, 120, 248),
        flor_pale=(248, 184, 248),
    )
)

LITORAL = build_table(
    pal(
        folha_esc=(24, 88, 88),
        folha=(40, 136, 128),
        folha_med=(56, 168, 152),
        folha_clara=(88, 200, 176),
        folha_luz=(136, 232, 200),
        terra=(80, 64, 48),
        terra_esc=(56, 44, 36),
        casca=(120, 96, 72),
        areia=(248, 232, 184),
        claro=(255, 248, 216),
        neve=(255, 252, 240),
        pedra_esc=(64, 72, 80),
        pedra_med=(104, 120, 136),
        pedra=(152, 168, 184),
        agua=(40, 144, 192),
        agua_esc=(24, 112, 168),
        flor_viva=(248, 104, 128),
        flor_esc=(200, 80, 104),
        flor=(248, 144, 160),
        flor_clara=(255, 184, 192),
        flor_pale=(255, 216, 220),
    )
)

TRIGO = build_table(
    pal(
        folha_esc=(136, 112, 32),
        folha=(184, 152, 40),
        folha_med=(216, 184, 48),
        folha_clara=(248, 216, 72),
        folha_luz=(255, 232, 120),
        terra=(104, 72, 40),
        terra_esc=(72, 48, 28),
        casca=(160, 112, 64),
        areia=(248, 224, 152),
        claro=(255, 248, 192),
        neve=(255, 252, 232),
        pedra_esc=(96, 80, 56),
        pedra_med=(144, 120, 88),
        pedra=(192, 168, 120),
        agua=(136, 160, 184),
        agua_esc=(104, 128, 160),
        flor_viva=(224, 160, 32),
        flor_esc=(184, 128, 24),
        flor=(248, 192, 48),
        flor_clara=(255, 216, 96),
        flor_pale=(255, 232, 160),
    )
)

AURORA = build_table(
    pal(
        folha_esc=(32, 48, 96),
        folha=(48, 72, 144),
        folha_med=(64, 104, 184),
        folha_clara=(104, 152, 216),
        folha_luz=(152, 192, 248),
        terra=(56, 48, 72),
        terra_esc=(40, 32, 56),
        casca=(104, 88, 120),
        areia=(200, 192, 232),
        claro=(232, 224, 248),
        neve=(248, 240, 255),
        pedra_esc=(48, 44, 64),
        pedra_med=(80, 72, 104),
        pedra=(120, 112, 144),
        agua=(88, 200, 232),
        agua_esc=(64, 168, 200),
        flor_viva=(200, 80, 232),
        flor_esc=(168, 56, 200),
        flor=(232, 120, 248),
        flor_clara=(248, 168, 255),
        flor_pale=(248, 208, 255),
    )
)

THEMES: list[tuple[str, str, dict]] = [
    ("Outono", "floresta de outono — folhas cobre e âmbar", OUTONO),
    ("Cerejeira", "cerejeira em flor — rosa e verde tenro", CEREJEIRA),
    ("Savana", "estação seca — amarelo ouro e terra quente", SAVANA),
    ("Musgo", "floresta ancestral — musgo e sombra fria", MUSGO),
    ("Vulcão", "crosta vulcânica — carvão e brasa", VULCAO),
    ("Geada", "montanha gelada — gelo e pinho azulado", GEADA),
    ("Tóxico", "pântano corrupto — roxo e verde veneno", TOXICO),
    ("Litoral", "costa — turquesa, areia e coral", LITORAL),
    ("Trigo", "campo de trigo — dourado e palha", TRIGO),
    ("Aurora", "aurora boreal — ciano, violeta e biolum", AURORA),
]

THEME_BY_SLUG = {
    "outono": OUTONO,
    "cerejeira": CEREJEIRA,
    "savana": SAVANA,
    "musgo": MUSGO,
    "vulcao": VULCAO,
    "vulcão": VULCAO,
    "geada": GEADA,
    "toxico": TOXICO,
    "tóxico": TOXICO,
    "litoral": LITORAL,
    "trigo": TRIGO,
    "aurora": AURORA,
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

    columns: list[tuple[str, str, dict | None]] = [("Normal", "arte mega atual", None)]
    columns += [(t, n, m) for t, n, m in THEMES]

    scale = 4
    pad = 10
    label_h = 42
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h
    cols = 6
    rows = (len(columns) + cols - 1) // cols
    gw = pad + cols * cell_w + (cols - 1) * pad
    gh = 78 + rows * cell_h + (rows - 1) * pad
    canvas = Image.new("RGBA", (gw, gh), (14, 18, 24, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 10), "Mega Torterra — 10 shines (Idle frente)", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 32),
        "Grama/Terra · tartaruga-continente. Contorno preto fixo. Nada gravado até você escolher.",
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
        line_a = " ".join(words[:6]) if len(words) > 6 else note
        line_b = " ".join(words[6:]) if len(words) > 6 else ""
        draw.text((x0 + 6, y0 + 22), line_a, font=small, fill=(156, 168, 184, 255))
        if line_b:
            draw.text((x0 + 6, y0 + 34), line_b, font=small, fill=(156, 168, 184, 255))
        im = front()
        if table is not None:
            im = recolor(im, table)
        tile = cell(im, scale, cell_w - 4, cell_h - label_h)
        canvas.alpha_composite(tile, (x0 + 2, y0 + label_h))

    out_path = OUT / "mega-torterra-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


def preview_compare() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    scale = 5
    pad = 10
    big_w, big_h = W * scale + 40, H * scale + 50
    tw, th = W * 3 + 20, H * 3 + 20
    gh = pad + big_h + pad + len(THEMES) * (th + 28) + pad
    gw = pad + big_w + pad + tw + pad
    canvas = Image.new("RGBA", (gw, gh), (14, 18, 24, 255))
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)
    except OSError:
        font = ImageFont.load_default()
    draw.text((pad, 8), "Normal", font=font, fill=(220, 236, 244, 255))
    canvas.alpha_composite(cell(front(), scale, big_w, big_h), (pad, 24))
    y = 24 + big_h + pad
    for title, note, table in THEMES:
        draw.text((pad + big_w + pad, y), f"{title} — {note}", font=font, fill=(200, 212, 228, 255))
        canvas.alpha_composite(cell(recolor(front(), table), 3, tw, th), (pad + big_w + pad, y + 14))
        y += th + 28
    out_path = OUT / "mega-torterra-shiny-lista.png"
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
            print("opções:", ", ".join(sorted(k for k in THEME_BY_SLUG if k.isascii())))
            raise SystemExit(1)
        apply_sheets(table)
        return
    preview_grid()
    preview_compare()


if __name__ == "__main__":
    main()