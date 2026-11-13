#!/usr/bin/env python3
"""Mega Charizard X shiny — tema Sangue e cinza (referência do dono).

Corpo vermelho, barriga e interior da asa cinza escuro, chamas em fumaça
cinza e olhos dourados.

  python3 tools/mega_charizard_x_shiny_opcoes.py          # prévia
  python3 tools/mega_charizard_x_shiny_opcoes.py --apply  # assets/6/mega/s/
"""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
SRC = ROOT / "assets" / "pokemon" / "6" / "mega"
DEST = SRC / "s"
DEX = 6
W, H = 48, 56
ANIMS = {
    "Idle": (48, 56, 4),
    "Walk": (48, 56, 4),
    "Attack": (88, 96, 14),
    "Shoot": (56, 64, 11),
    "Charge": (48, 56, 10),
    "Hurt": (64, 64, 2),
    "Faint": (64, 64, 2),
}

KEEP = {(0, 0, 0), (255, 255, 255)}

# Normal mega X → paleta da imagem de referência (sangue, carvão, fumaça).
SANGUE_CINZA = {
    # Corpo (ex-preto / cinza do mega X)
    (40, 40, 39): (98, 18, 20),
    (63, 63, 63): (128, 28, 28),
    (79, 79, 79): (158, 38, 34),
    (103, 103, 103): (188, 54, 46),
    # Barriga, pescoço e membrana interna das asas (ex-azul escuro)
    (7, 39, 79): (26, 26, 28),
    (7, 55, 119): (32, 32, 34),
    (47, 87, 127): (40, 40, 42),
    (79, 111, 183): (48, 48, 50),
    # Chifres / pontas com brilho âmbar (transição entre corpo e chama)
    (39, 95, 127): (200, 88, 36),
    # Chamas → fumaça cinza (boca, cauda, Charge/Shoot)
    (15, 135, 223): (104, 104, 108),
    (103, 191, 231): (148, 148, 154),
    (151, 231, 247): (192, 192, 200),
    # Olhos vermelhos → dourado da referência
    (183, 0, 0): (244, 196, 52),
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


def apply_sheets() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(SRC / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src, SANGUE_CINZA))
        dest = DEST / f"{anim}.png"
        painted.save(dest, optimize=True)
        got = Image.open(dest)
        if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
            raise SystemExit(f"saiu {anim} {got.size} {got.mode} {got.info.get('transparency')}")
        print(anim, expect)
    print("ok", DEST)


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
        recolor(im, SANGUE_CINZA)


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

    # Grade: Normal | Sangue e cinza (frente)
    row_imgs = [
        ("Normal (mega X)", front()),
        ("Sangue e cinza", recolor(front(), SANGUE_CINZA)),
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
    cmp_path = OUT / "mega-charizard-x-shiny-sangue-frente.png"
    cmp.save(cmp_path)

    # 8 direções + Attack frame 0 (chama na boca)
    dir_names = ["Baixo", "Baixo-dir", "Dir", "Cima-dir", "Cima", "Cima-esq", "Esq", "Baixo-esq"]
    cols = 4
    grid_cells: list[tuple[str, Image.Image]] = []
    for row in range(8):
        grid_cells.append((dir_names[row], recolor(idle_frame(row, 0), SANGUE_CINZA)))
    atk = Image.open(SRC / "Attack.png").convert("RGBA")
    aw, ah, an = ANIMS["Attack"]
    atk0 = atk.crop((0, 0, aw, ah))
    grid_cells.append(("Ataque (quadro 0)", recolor(atk0, SANGUE_CINZA)))
    ch = Image.open(SRC / "Charge.png").convert("RGBA")
    cw, ch_h, cn = ANIMS["Charge"]
    ch0 = ch.crop((0, 0, cw, ch_h))
    grid_cells.append(("Carga (quadro 0)", recolor(ch0, SANGUE_CINZA)))

    rows_n = (len(grid_cells) + cols - 1) // cols
    gw = cols * cell_w + pad
    gh = rows_n * cell_h + pad
    grid = Image.new("RGBA", (gw, gh), (18, 16, 20, 255))
    draw_g = ImageDraw.Draw(grid)
    label(draw_g, "Sangue e cinza — 8 direções + ataque", pad, 4, font)
    y0 = pad + 20
    for i, (title, frame) in enumerate(grid_cells):
        col = i % cols
        row = i // cols
        x0 = pad + col * cell_w
        yy = y0 + row * cell_h
        draw_g.rectangle((x0, yy, x0 + cell_w - pad, yy + cell_h), fill=(28, 24, 28, 255))
        label(draw_g, title, x0 + 8, yy + 4, font_sm)
        sc = 4 if frame.width > 60 else scale
        tile = cell(frame, sc, cell_w - pad, cell_h - label_h - 8)
        grid.alpha_composite(tile, (x0, yy + label_h))
    grid_path = OUT / "mega-charizard-x-shiny-sangue-idle-dirs.png"
    grid.save(grid_path)

    # Zoom frente grande para comparar com a arte de referência
    zoom = cell(recolor(front(), SANGUE_CINZA), 10, W * 10 + 40, H * 10 + 40)
    zoom_path = OUT / "mega-charizard-x-shiny-sangue-zoom.png"
    zoom.save(zoom_path)

    print("ok", cmp_path)
    print("ok", grid_path)
    print("ok", zoom_path)


def idle_dirs_applied(scale: int = 6) -> None:
    """Prévia 8 direções a partir da folha shiny gravada."""
    im = Image.open(DEST / "Idle.png").convert("RGBA")
    pad = 8
    cell_w, cell_h = W * scale + pad * 2, H * scale + pad * 2
    cols = 4
    names = ["Baixo", "Baixo-dir", "Dir", "Cima-dir", "Cima", "Cima-esq", "Esq", "Baixo-esq"]
    rows_n = 2
    grid = Image.new("RGBA", (cols * cell_w + pad, rows_n * cell_h + pad), (18, 16, 20, 255))
    for i in range(8):
        frame = im.crop((0, i * H, W, (i + 1) * H))
        col, row = i % cols, i // cols
        tile = cell(frame, scale, cell_w, cell_h)
        grid.alpha_composite(tile, (pad + col * cell_w, pad + row * cell_h))
    path = OUT / "mega-charizard-x-shiny-applied-idle-dirs.png"
    grid.save(path)
    print("ok", path)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="gravar em assets/pokemon/6/mega/s/")
    args = ap.parse_args()
    if args.apply:
        apply_sheets()
        idle_dirs_applied()
        return
    preview()


if __name__ == "__main__":
    main()
