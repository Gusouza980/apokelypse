#!/usr/bin/env python3
"""Mega Charizard Y shiny — tema Noturno azul (referência Mega X escuro).

Corpo carvão, barriga azul-gelo, asas azul vivo, olhos vermelhos e chamas ciano.
Só prévia até o dono pedir --apply.

  python3 tools/mega_charizard_y_shiny_opcoes.py
  python3 tools/mega_charizard_y_shiny_opcoes.py --apply
"""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
SRC = ROOT / "assets" / "pokemon" / "10006" / "mega"
DEST = SRC / "s"
DEX = 10006
W, H = 56, 72
ANIMS = {
    "Idle": (56, 72, 5),
    "Walk": (56, 72, 5),
    "Attack": (72, 80, 15),
    "Shoot": (64, 88, 18),
    "Charge": (56, 64, 10),
    "Hurt": (56, 72, 2),
    "Faint": (56, 72, 2),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

# Laranja do Y → carvão; creme → barriga gelo; azul de asa → azul saturado; olhos vermelhos.
NOTURNO_AZUL = {
    (128, 32, 5): (34, 34, 36),
    (212, 74, 12): (48, 48, 50),
    (255, 129, 27): (64, 64, 66),
    (255, 172, 69): (78, 78, 80),
    (166, 116, 35): (116, 136, 148),
    (222, 198, 87): (146, 166, 178),
    (252, 237, 145): (184, 200, 212),
    (176, 184, 192): (96, 112, 128),
    (0, 41, 89): (46, 70, 128),
    (0, 85, 128): (70, 116, 182),
    (16, 127, 172): (108, 162, 222),
    (200, 1, 0): (204, 20, 32),
}

# Carga/Shoot partilham pixels de fogo com o laranja do corpo: mapa alternativo só na prévia de chama.
CHAMA_CIAN = NOTURNO_AZUL | {
    (128, 32, 5): (20, 76, 156),
    (212, 74, 12): (36, 125, 195),
    (255, 129, 27): (52, 162, 225),
    (255, 172, 69): (98, 202, 246),
    (252, 237, 145): (152, 226, 255),
}


def load_idle() -> Image.Image:
    return Image.open(SRC / "Idle.png").convert("RGBA")


def idle_frame(row: int, col: int = 0) -> Image.Image:
    im = load_idle()
    return im.crop((col * W, row * H, (col + 1) * W, (row + 1) * H))


def front() -> Image.Image:
    return idle_frame(0, 0)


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
            "sem mapa para " + ", ".join(f"#{r:02x}{g:02x}{b:02x}" for r, g, b in sorted(missing))
        )
    return out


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
    box.alpha_composite(drawn, ((cw - drawn.width) // 2, (ch - drawn.height) // 2 + 4))
    return box


def label(draw: ImageDraw.ImageDraw, text: str, x: int, y: int, font: ImageFont.ImageFont) -> None:
    draw.text((x + 1, y + 1), text, fill=(0, 0, 0, 200), font=font)
    draw.text((x, y), text, fill=(240, 232, 220, 255), font=font)


def validate_anims() -> None:
    for anim in ANIMS:
        im = Image.open(SRC / f"{anim}.png").convert("RGBA")
        recolor(im, NOTURNO_AZUL)


def apply_sheets() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(SRC / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src, NOTURNO_AZUL))
        dest = DEST / f"{anim}.png"
        painted.save(dest, optimize=True)
        print(anim, expect)
    print("ok", DEST)


def preview() -> None:
    validate_anims()
    OUT.mkdir(parents=True, exist_ok=True)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 13)
        font_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)
    except OSError:
        font = ImageFont.load_default()
        font_sm = font

    scale = 6
    pad = 14
    label_h = 22
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2 + label_h

    row_imgs = [
        ("Normal (mega Y)", front()),
        ("Noturno azul", recolor(front(), NOTURNO_AZUL)),
    ]
    cmp_w = len(row_imgs) * cell_w + pad
    cmp = Image.new("RGBA", (cmp_w, cell_h + pad), (18, 16, 20, 255))
    draw = ImageDraw.Draw(cmp)
    for i, (title, frame) in enumerate(row_imgs):
        x0 = pad + i * cell_w
        draw.rectangle((x0, pad, x0 + cell_w - pad, pad + cell_h), fill=(28, 24, 28, 255))
        label(draw, title, x0 + 8, pad + 4, font_sm)
        tile = cell(frame, scale, cell_w - pad, cell_h - label_h - 8)
        cmp.alpha_composite(tile, (x0, pad + label_h))
    cmp_path = OUT / "mega-charizard-y-shiny-noturno-frente.png"
    cmp.save(cmp_path)

    dir_names = ["Baixo", "Baixo-dir", "Dir", "Cima-dir", "Cima", "Cima-esq", "Esq", "Baixo-esq"]
    cols = 4
    cells: list[tuple[str, Image.Image]] = []
    for row in range(8):
        cells.append((dir_names[row], recolor(idle_frame(row, 0), NOTURNO_AZUL)))
    ch = Image.open(SRC / "Charge.png").convert("RGBA")
    cw, ch_h, _ = ANIMS["Charge"]
    cells.append(("Carga (quadro 0)", recolor(ch.crop((0, 0, cw, ch_h)), CHAMA_CIAN)))
    atk = Image.open(SRC / "Attack.png").convert("RGBA")
    aw, ah, _ = ANIMS["Attack"]
    cells.append(("Ataque (quadro 0)", recolor(atk.crop((0, 0, aw, ah)), NOTURNO_AZUL)))

    rows_n = (len(cells) + cols - 1) // cols
    gw = cols * cell_w + pad
    gh = rows_n * cell_h + pad + 20
    grid = Image.new("RGBA", (gw, gh), (18, 16, 20, 255))
    draw_g = ImageDraw.Draw(grid)
    label(draw_g, "Noturno azul — 8 direções", pad, 4, font)
    y0 = pad + 20
    for i, (title, frame) in enumerate(cells):
        col, row = i % cols, i // cols
        x0 = pad + col * cell_w
        yy = y0 + row * cell_h
        draw_g.rectangle((x0, yy, x0 + cell_w - pad, yy + cell_h), fill=(28, 24, 28, 255))
        label(draw_g, title, x0 + 8, yy + 4, font_sm)
        sc = 4 if frame.width > 64 else scale
        tile = cell(frame, sc, cell_w - pad, cell_h - label_h - 8)
        grid.alpha_composite(tile, (x0, yy + label_h))
    grid_path = OUT / "mega-charizard-y-shiny-noturno-idle-dirs.png"
    grid.save(grid_path)

    zoom = cell(recolor(front(), NOTURNO_AZUL), 10, W * 10 + 40, H * 10 + 40)
    zoom_path = OUT / "mega-charizard-y-shiny-noturno-zoom.png"
    zoom.save(zoom_path)

    print("ok", cmp_path)
    print("ok", grid_path)
    print("ok", zoom_path)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    if args.apply:
        apply_sheets()
        return
    preview()


if __name__ == "__main__":
    main()
