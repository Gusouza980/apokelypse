#!/usr/bin/env python3
"""Cinco ideias de shiny da linha do Magnemite. Só troca a paleta do Idle de frente.

O contorno preto fica. O olho branco do Magnemite e do Magneton fica.
O olho vermelho e a antena de ouro do Magnezone ficam, salvo quando o corpo
novo engoliria a antena (no Latão ela vira cobre, para continuar lendo à parte).

O polo muda só quando a cor nova do metal o apagaria: no Cobre o vermelho
some, então os polos viram estanho e verdete; no Cobalto o azul some, então
o polo sul vira cobre.

  python3 tools/magnemite_shiny_opcoes.py
  python3 tools/magnemite_shiny_opcoes.py --apply
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

# Contorno, olho branco e o raio creme do Hurt/Faint (não é metal).
KEEP = {(0, 0, 0), (255, 255, 255), (255, 231, 159)}

# Corpo: sombra, meio, parafuso, brilho.
# Polos do 81: (215, 63, 0) norte, (0, 103, 183) sul.
# Polos do 82: (215, 63, 0) norte, (31, 159, 231) sul.
COBRE = {
    (71, 103, 111): (96, 44, 20),
    (127, 143, 151): (184, 92, 40),
    (175, 183, 191): (220, 140, 80),
    (215, 223, 223): (250, 206, 156),
    (215, 63, 0): (232, 236, 230),
    (0, 103, 183): (24, 140, 96),
    (31, 159, 231): (72, 204, 144),
}
LATAO = {
    (71, 103, 111): (96, 68, 20),
    (127, 143, 151): (188, 144, 48),
    (175, 183, 191): (220, 186, 96),
    (215, 223, 223): (252, 232, 168),
    (215, 63, 0): (176, 28, 24),
    (159, 0, 0): (112, 12, 8),
    (0, 103, 183): (16, 72, 148),
    (31, 159, 231): (48, 144, 216),
}
CROMO = {
    (71, 103, 111): (36, 56, 92),
    (127, 143, 151): (176, 196, 214),
    (175, 183, 191): (214, 228, 240),
    (215, 223, 223): (244, 250, 255),
    (215, 63, 0): (228, 24, 32),
    (0, 103, 183): (0, 80, 220),
    (31, 159, 231): (32, 164, 255),
}
COBALTO = {
    (71, 103, 111): (20, 32, 80),
    (127, 143, 151): (44, 84, 168),
    (175, 183, 191): (96, 140, 204),
    (215, 223, 223): (176, 214, 248),
    (215, 63, 0): (230, 48, 32),
    (0, 103, 183): (168, 88, 28),
    (31, 159, 231): (224, 136, 48),
}
MAGNETITA = {
    (71, 103, 111): (28, 24, 32),
    (127, 143, 151): (72, 66, 76),
    (175, 183, 191): (118, 110, 120),
    (215, 223, 223): (186, 178, 186),
    (215, 63, 0): (224, 64, 24),
    (0, 103, 183): (32, 132, 204),
    (31, 159, 231): (80, 188, 240),
}

# Magnezone: a cúpula e os ímãs laterais seguem o metal.
# A placa de baixo continua um tom à parte. O olho vermelho fica.
# A antena fica, menos no Latão, em que o corpo já é ouro.
ZONA = {
    "Cobre": {
        (71, 71, 79): (56, 24, 12),
        (87, 111, 119): (120, 52, 24),
        (127, 135, 143): (168, 80, 36),
        (159, 159, 175): (196, 112, 60),
        (191, 199, 199): (228, 164, 104),
        (239, 239, 247): (252, 214, 168),
        (119, 143, 183): (36, 112, 80),
        (159, 183, 255): (104, 196, 140),
        (223, 159, 39): (223, 159, 39),
        (255, 215, 0): (255, 215, 0),
        (215, 63, 0): (215, 63, 0),
        (159, 0, 0): (159, 0, 0),
    },
    "Latão": {
        (71, 71, 79): (64, 44, 12),
        (87, 111, 119): (120, 84, 24),
        (127, 135, 143): (168, 124, 36),
        (159, 159, 175): (200, 160, 64),
        (191, 199, 199): (232, 196, 104),
        (239, 239, 247): (252, 232, 176),
        (119, 143, 183): (176, 148, 48),
        (159, 183, 255): (236, 208, 104),
        (223, 159, 39): (160, 64, 20),
        (255, 215, 0): (255, 148, 48),
        (215, 63, 0): (215, 63, 0),
        (159, 0, 0): (159, 0, 0),
        (255, 135, 111): (255, 135, 111),
    },
    "Cromo": {
        (71, 71, 79): (28, 40, 64),
        (87, 111, 119): (64, 88, 120),
        (127, 135, 143): (150, 176, 200),
        (159, 159, 175): (190, 210, 226),
        (191, 199, 199): (226, 236, 244),
        (239, 239, 247): (248, 252, 255),
        (119, 143, 183): (80, 148, 220),
        (159, 183, 255): (168, 214, 255),
        (223, 159, 39): (223, 159, 39),
        (255, 215, 0): (255, 215, 0),
        (215, 63, 0): (215, 63, 0),
        (159, 0, 0): (159, 0, 0),
    },
    "Cobalto": {
        (71, 71, 79): (12, 20, 48),
        (87, 111, 119): (24, 44, 100),
        (127, 135, 143): (40, 72, 148),
        (159, 159, 175): (64, 104, 180),
        (191, 199, 199): (120, 164, 220),
        (239, 239, 247): (190, 220, 250),
        (119, 143, 183): (28, 112, 216),
        (159, 183, 255): (132, 190, 255),
        (223, 159, 39): (223, 159, 39),
        (255, 215, 0): (255, 215, 0),
        (215, 63, 0): (215, 63, 0),
        (159, 0, 0): (159, 0, 0),
    },
    "Magnetita": {
        (71, 71, 79): (16, 14, 18),
        (87, 111, 119): (40, 36, 44),
        (127, 135, 143): (68, 62, 72),
        (159, 159, 175): (100, 94, 104),
        (191, 199, 199): (150, 144, 152),
        (239, 239, 247): (200, 196, 202),
        (119, 143, 183): (36, 48, 72),
        (159, 183, 255): (96, 120, 156),
        (223, 159, 39): (223, 159, 39),
        (255, 215, 0): (255, 215, 0),
        (215, 63, 0): (215, 63, 0),
        (159, 0, 0): (159, 0, 0),
    },
}

FRAMES = {81: (24, 32), 82: (32, 40), 462: (32, 56)}

# w, h, quadros. Igual a G.SPRITE_META. A folha shiny não muda a grade.
ANIMS = {
    81: {
        "Idle": (24, 32, 4),
        "Walk": (24, 32, 6),
        "Attack": (72, 72, 19),
        "Shoot": (32, 32, 7),
        "Charge": (24, 32, 10),
        "Hurt": (48, 56, 2),
        "Faint": (48, 56, 2),
    },
    82: {
        "Idle": (32, 40, 4),
        "Walk": (32, 48, 8),
        "Attack": (72, 72, 10),
        "Shoot": (32, 48, 7),
        "Charge": (32, 40, 10),
        "Hurt": (48, 64, 2),
        "Faint": (48, 64, 2),
    },
    462: {
        "Idle": (32, 56, 13),
        "Walk": (32, 56, 6),
        "Attack": (72, 80, 17),
        "Shoot": (48, 64, 14),
        "Charge": (32, 48, 10),
        "Hurt": (48, 72, 2),
        "Faint": (48, 72, 2),
    },
}


def front(dex: int) -> Image.Image:
    w, h = FRAMES[dex]
    im = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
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
            fill = (48, 50, 56, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (28, 30, 34, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox())
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2 + 4))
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


def apply() -> None:
    """Grava o Latão em assets/pokemon/{dex}/s/, a partir da folha normal."""
    tables = {81: LATAO, 82: LATAO, 462: ZONA["Latão"]}
    for dex, anims in ANIMS.items():
        src_dir = ROOT / "assets" / "pokemon" / str(dex)
        dest_dir = src_dir / "s"
        for anim, (w, h, n) in anims.items():
            src = Image.open(src_dir / f"{anim}.png").convert("RGBA")
            expect = (w * n, h * 8)
            if src.size != expect:
                raise SystemExit(f"{dex} {anim} {src.size} != {expect}")
            painted = to_paletted(recolor(src, tables[dex]))
            dest = dest_dir / f"{anim}.png"
            painted.save(dest, optimize=True)
            got = Image.open(dest)
            if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
                raise SystemExit(f"saiu {dex} {anim} {got.size} {got.mode} {got.info.get('transparency')}")
            print(dex, anim, expect)
    dirs_preview()
    print("ok", ROOT / "assets" / "pokemon")


def dirs_preview() -> None:
    """Oito direções do Idle shiny, mais a frente ampliada."""
    OUT.mkdir(parents=True, exist_ok=True)
    names = ["Baixo", "Baixo-dir", "Direita", "Cima-dir", "Cima", "Cima-esq", "Esquerda", "Baixo-esq"]
    species = [("Magnemite", 81), ("Magneton", 82), ("Magnezone", 462)]
    scale = 4
    pad = 12
    cell_w, cell_h = 150, 230
    head = 64
    width = pad + 8 * cell_w
    height = head + 3 * (cell_h + 28) + pad
    canvas = Image.new("RGBA", (width, height), (16, 16, 18, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 12), "Latão — Idle shiny, oito direções", font=font, fill=(244, 236, 220, 255))
    draw.text((pad, 40), "Quadro 0 de cada linha. O raio do dano não entra aqui.", font=small, fill=(176, 164, 148, 255))
    for row, (name, dex) in enumerate(species):
        w, h = FRAMES[dex]
        sheet = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "s" / "Idle.png").convert("RGBA")
        y = head + row * (cell_h + 28)
        draw.text((pad, y), name, font=small, fill=(210, 198, 180, 255))
        for col in range(8):
            frame = sheet.crop((0, col * h, w, (col + 1) * h))
            x = pad + col * cell_w
            draw.text((x, y + 18), names[col], font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(frame, scale, cell_w - 8, cell_h - 36), (x, y + 40))
            if col in (0, 2, 4):
                zoom = frame.resize((frame.width * 8, frame.height * 8), Image.NEAREST)
                zoom.save(OUT / f"latao-{dex}-r{col}-8x.png")
    canvas.save(OUT / "magnemite-linha-latao-idle-dirs.png")
    print("ok", OUT / "magnemite-linha-latao-idle-dirs.png")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    species = [("Magnemite", 81), ("Magneton", 82), ("Magnezone", 462)]
    columns = [
        ("Normal", None, "aço fosco, polos clássicos"),
        ("Cobre", COBRE, "enrolamento, estanho e verdete"),
        ("Latão", LATAO, "ferradura polida"),
        ("Cromo", CROMO, "níquel claro, polos vivos"),
        ("Cobalto", COBALTO, "liga azul, sul de cobre"),
        ("Magnetita", MAGNETITA, "ferro negro, polos em brasa"),
    ]
    pad = 14
    cell_w, cell_h = 248, 250
    label_h = 26
    head = 78
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + len(species) * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (16, 16, 18, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 12), "Linha do Magnemite — cinco ideias de shiny", font=font, fill=(244, 236, 220, 255))
    draw.text(
        (pad, 42),
        "Contorno e olho ficam. O metal muda por inteiro. O polo só muda quando some no corpo novo.",
        font=small,
        fill=(176, 164, 148, 255),
    )
    for col, (title, table, note) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head), title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, head + 26), note, font=small, fill=(176, 164, 148, 255))
        for row, (name, dex) in enumerate(species):
            im = front(dex)
            if table is not None:
                mapped = ZONA[title] if dex == 462 else table
                im = recolor(im, mapped)
            y = head + 52 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(210, 198, 180, 255))
            canvas.alpha_composite(cell(im, 6, cell_w, cell_h), (x, y + label_h))
    canvas.save(OUT / "magnemite-linha-shiny-opcoes.png")
    print("ok", OUT / "magnemite-linha-shiny-opcoes.png")


if __name__ == "__main__":
    import sys
    if "--apply" in sys.argv:
        apply()
    else:
        main()
