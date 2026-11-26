#!/usr/bin/env python3
"""Cinco ideias de shiny da linha do Pichu. Só troca a paleta do Idle de frente.

O contorno preto e o olho branco ficam. A barriga e a orelha de dentro do
Raichu seguem a cor nova do Pikachu. Na Noite, esse amarelo vira o acento
(bochecha, barriga e orelha) e o corpo escurece.

  python3 tools/pichu_shiny_opcoes.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

KEEP = {(0, 0, 0), (255, 255, 255)}

# Pichu é o mais claro, Pikachu o saturado, Raichu o mais fundo.
# A barriga e a orelha interna do Raichu usam o amarelo do Pikachu.
SAKURA = {
    (255, 255, 143): (255, 214, 232),
    (223, 183, 71): (236, 156, 190),
    (255, 247, 0): (255, 86, 164),
    (223, 183, 0): (210, 36, 116),
    (167, 111, 0): (132, 24, 72),
    (191, 119, 39): (168, 48, 100),
    (223, 175, 103): (204, 96, 140),
    (215, 63, 0): (228, 140, 16),
    (255, 135, 95): (255, 214, 88),
    (255, 175, 71): (228, 40, 120),
    (223, 135, 31): (168, 16, 80),
    (167, 95, 31): (116, 16, 60),
    (119, 63, 0): (68, 8, 36),
    (183, 135, 39): (148, 36, 76),
    (255, 247, 159): (255, 186, 214),
    (215, 191, 103): (236, 112, 164),
}
GELO = {
    (255, 255, 143): (214, 244, 255),
    (223, 183, 71): (136, 196, 236),
    (255, 247, 0): (40, 196, 255),
    (223, 183, 0): (8, 124, 216),
    (167, 111, 0): (12, 44, 120),
    (191, 119, 39): (28, 76, 160),
    (223, 175, 103): (72, 128, 188),
    (215, 63, 0): (236, 108, 12),
    (255, 135, 95): (255, 196, 72),
    (255, 175, 71): (20, 100, 216),
    (223, 135, 31): (8, 60, 156),
    (167, 95, 31): (8, 36, 104),
    (119, 63, 0): (4, 16, 64),
    (183, 135, 39): (16, 52, 120),
    (255, 247, 159): (180, 236, 255),
    (215, 191, 103): (72, 172, 232),
}
MENTA = {
    (255, 255, 143): (214, 255, 216),
    (223, 183, 71): (116, 210, 140),
    (255, 247, 0): (40, 214, 104),
    (223, 183, 0): (8, 148, 64),
    (167, 111, 0): (8, 76, 44),
    (191, 119, 39): (20, 108, 60),
    (223, 175, 103): (56, 148, 92),
    (215, 63, 0): (212, 36, 52),
    (255, 135, 95): (255, 146, 124),
    (255, 175, 71): (12, 156, 92),
    (223, 135, 31): (4, 100, 60),
    (167, 95, 31): (4, 68, 44),
    (119, 63, 0): (4, 36, 24),
    (183, 135, 39): (12, 84, 48),
    (255, 247, 159): (180, 255, 196),
    (215, 191, 103): (64, 186, 108),
}
LILAS = {
    (255, 255, 143): (236, 214, 255),
    (223, 183, 71): (186, 140, 228),
    (255, 247, 0): (176, 72, 255),
    (223, 183, 0): (120, 24, 196),
    (167, 111, 0): (68, 12, 116),
    (191, 119, 39): (100, 32, 156),
    (223, 175, 103): (148, 84, 176),
    (215, 63, 0): (228, 140, 16),
    (255, 135, 95): (255, 210, 72),
    (255, 175, 71): (120, 32, 196),
    (223, 135, 31): (76, 12, 136),
    (167, 95, 31): (60, 8, 100),
    (119, 63, 0): (32, 4, 60),
    (183, 135, 39): (84, 24, 116),
    (255, 247, 159): (220, 186, 255),
    (215, 191, 103): (156, 88, 216),
}
# Corpo noite. O amarelo do Pikachu não serve para a barriga do Raichu.
NOITE = {
    172: {
        (255, 255, 143): (118, 142, 204),
        (223, 183, 71): (64, 84, 148),
        (167, 111, 0): (24, 32, 72),
        (191, 119, 39): (44, 56, 108),
        (215, 63, 0): (255, 188, 16),
        (255, 135, 95): (255, 236, 112),
        # Raio do Hurt. Já é azul-claro e continua legível no corpo noite.
        (143, 223, 255): (143, 223, 255),
    },
    25: {
        (255, 247, 0): (56, 76, 148),
        (223, 183, 0): (24, 36, 88),
        (167, 111, 0): (12, 16, 44),
        (191, 119, 39): (28, 36, 80),
        (223, 175, 103): (64, 76, 124),
        (215, 63, 0): (255, 188, 16),
        (255, 135, 95): (255, 236, 112),
        # Raio do Hurt. Já é azul-claro e continua legível no corpo noite.
        (143, 223, 255): (143, 223, 255),
    },
    26: {
        (255, 175, 71): (32, 40, 96),
        (223, 135, 31): (16, 20, 56),
        (167, 95, 31): (12, 16, 44),
        (119, 63, 0): (8, 8, 28),
        (183, 135, 39): (24, 28, 64),
        (255, 247, 0): (255, 228, 40),
        (223, 183, 0): (216, 156, 8),
        (255, 247, 159): (255, 246, 176),
        (215, 191, 103): (232, 188, 48),
        # Boca aberta no Shoot, e um marrom raro nas costas.
        (255, 199, 215): (255, 236, 112),
        (255, 143, 175): (255, 188, 16),
        (167, 111, 0): (12, 16, 44),
    },
}

FRAMES = {172: (32, 48), 25: (40, 56), 26: (40, 56)}


def front(dex: int, shiny: bool) -> Image.Image:
    w, h = FRAMES[dex]
    folder = ROOT / "assets" / "pokemon" / str(dex)
    path = folder / "s" / "Idle.png" if shiny else folder / "Idle.png"
    im = Image.open(path).convert("RGBA")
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
    tile = 10
    draw = ImageDraw.Draw(box)
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            fill = (54, 48, 44, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 28, 26, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox())
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2 + 4))
    return box


PICHU_ANIMS = {
    "Idle": (32, 48, 4),
    "Walk": (32, 48, 8),
    "Attack": (72, 80, 10),
    "Shoot": (72, 80, 10),
    "Charge": (24, 40, 10),
    "Hurt": (40, 48, 2),
    "Faint": (32, 40, 4),
}
PIKA_ANIMS = {
    "Idle": (40, 56, 6),
    "Walk": (32, 40, 4),
    "Attack": (80, 80, 10),
    "Shoot": (40, 56, 11),
    "Charge": (40, 40, 10),
    "Hurt": (48, 64, 2),
    "Faint": (40, 40, 4),
}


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


def apply_sheet(dex: int, anims: dict) -> None:
    """Grava a Noite em assets/pokemon/{dex}/s/, a partir da folha normal."""
    src_dir = ROOT / "assets" / "pokemon" / str(dex)
    dest_dir = src_dir / "s"
    table = NOITE[dex]
    for anim, (w, h, n) in anims.items():
        src = Image.open(src_dir / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src, table))
        dest = dest_dir / f"{anim}.png"
        painted.save(dest, optimize=True)
        got = Image.open(dest)
        if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
            raise SystemExit(f"saiu {anim} {got.size} {got.mode} {got.info.get('transparency')}")
        print(dex, anim, expect)
    print("ok", dest_dir)


def apply_pikachu() -> None:
    apply_sheet(25, PIKA_ANIMS)


def apply_pichu() -> None:
    apply_sheet(172, PICHU_ANIMS)


# O Faint shiny do Raichu reusa a grade do Hurt (sa em sprites-meta).
RAICHU_ANIMS = {
    "Idle": (40, 56, 6),
    "Walk": (40, 48, 4),
    "Attack": (72, 80, 10),
    "Shoot": (40, 56, 11),
    "Charge": (40, 48, 10),
    "Hurt": (56, 64, 2),
}


def apply_raichu() -> None:
    apply_sheet(26, RAICHU_ANIMS)
    src = Image.open(ROOT / "assets" / "pokemon" / "26" / "Hurt.png").convert("RGBA")
    expect = (56 * 2, 64 * 8)
    if src.size != expect:
        raise SystemExit(f"Hurt {src.size} != {expect}")
    painted = to_paletted(recolor(src, NOITE[26]))
    dest = ROOT / "assets" / "pokemon" / "26" / "s" / "Faint.png"
    painted.save(dest, optimize=True)
    got = Image.open(dest)
    if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
        raise SystemExit(f"saiu Faint {got.size} {got.mode} {got.info.get('transparency')}")
    print(26, "Faint", expect)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    species = [
        ("Pichu", 172),
        ("Pikachu", 25),
        ("Raichu", 26),
    ]
    columns = [
        ("Normal", None, False, "amarelo, bochecha vermelha"),
        ("Atual", None, True, "dourado, quase igual"),
        ("Sakura", SAKURA, False, "rosa, bochecha dourada"),
        ("Gelo", GELO, False, "azul-gelo, bochecha âmbar"),
        ("Menta", MENTA, False, "verde-água, bochecha coral"),
        ("Lilás", LILAS, False, "roxo, bochecha dourada"),
        ("Noite", NOITE, False, "azul-noite, bochecha amarela"),
    ]
    pad = 14
    cell_w, cell_h = 228, 300
    label_h = 28
    head = 86
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + len(species) * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (18, 16, 20, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 12), "Linha do Pichu — cinco ideias de shiny", font=font, fill=(244, 236, 220, 255))
    draw.text((pad, 42), "Contorno preto e olho branco ficam. A barriga do Raichu segue a cor do Pikachu.", font=small, fill=(176, 164, 148, 255))
    draw.text((pad, 62), "Na Noite o amarelo sai do corpo e fica na bochecha, na barriga e na orelha.", font=small, fill=(176, 164, 148, 255))
    for col, (title, table, shiny, note) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head), title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, head + 28), note, font=small, fill=(176, 164, 148, 255))
        for row, (name, dex) in enumerate(species):
            im = front(dex, shiny)
            if table is not None:
                mapped = table[dex] if dex in table else table
                im = recolor(im, mapped)
            y = head + 56 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(210, 198, 180, 255))
            canvas.alpha_composite(cell(im, 5, cell_w, cell_h), (x, y + label_h))
    canvas.save(OUT / "pichu-linha-shiny-opcoes.png")
    print("ok", OUT / "pichu-linha-shiny-opcoes.png")


if __name__ == "__main__":
    import sys
    if "--apply-pikachu" in sys.argv:
        apply_pikachu()
    elif "--apply-pichu" in sys.argv:
        apply_pichu()
    elif "--apply-raichu" in sys.argv:
        apply_raichu()
    else:
        main()
