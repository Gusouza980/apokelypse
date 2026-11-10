#!/usr/bin/env python3
"""Prévia de teste do Mewtwo de Halloween (dex 150).

Não grava a folha do jogo. Só o quadro 0 do Idle, de frente e de lado,
em tools/out. O corpo vira preto; barriga, cauda e olho, verde neon.
Shiny é só troca de paleta do mesmo desenho.

  python3 tools/mewtwo_halloween_preview.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
IDLE = ROOT / "assets" / "pokemon" / "150" / "Idle.png"

# Corpo frio, perto do preto. O claro ainda é o brilho original.
SPEC = (96, 104, 112, 255)
HI = (52, 58, 64, 255)
MID = (26, 30, 34, 255)
LO = (12, 16, 20, 255)
INK = (0, 0, 0, 255)

# Verde neon da barriga e da cauda. O olho é mais claro que o tubo.
HOT = (186, 255, 128, 255)
NEON = (32, 214, 64, 255)
DEEP = (0, 112, 40, 255)
EYE = (232, 255, 196, 255)
EYE_RIM = (120, 255, 70, 255)
GLINT = (240, 255, 214, 255)
PUPIL = (4, 18, 10, 255)
CRACK = (150, 255, 90, 255)
CRACK_DIM = (40, 190, 60, 255)
FANG = (236, 228, 206, 255)
EAR_HOLE = (4, 6, 8, 255)

BODY = {
    (255, 255, 255): SPEC,
    (215, 223, 223): HI,
    (151, 159, 167): MID,
    (71, 103, 111): LO,
}
PURPLE = {
    (215, 151, 223): HOT,
    (175, 111, 183): NEON,
    (135, 63, 135): DEEP,
}

# (x, y, cor, cores já recoloridas que podem receber o carimbo)
FRONT = [
    ((11, 11), EAR_HOLE, {SPEC}),
    ((19, 11), EAR_HOLE, {SPEC}),
    ((12, 19), EYE, {DEEP}),
    ((18, 19), EYE, {DEEP}),
    ((11, 19), EYE_RIM, {SPEC}),
    ((19, 19), EYE_RIM, {SPEC}),
    ((15, 14), EYE_RIM, {SPEC}),
    ((14, 21), FANG, {HI}),
    ((16, 21), FANG, {HI}),
    ((3, 24), FANG, {MID}),
    ((6, 24), FANG, {MID}),
    ((8, 24), FANG, {SPEC}),
    ((22, 24), FANG, {SPEC}),
    ((24, 24), FANG, {MID}),
    ((27, 24), FANG, {MID}),
    ((15, 30), PUPIL, {HOT}),
    ((15, 31), PUPIL, {HOT}),
]
SIDE = [
    ((16, 10), EAR_HOLE, {HI}),
    ((18, 19), EYE, {DEEP}),
    ((17, 19), EYE_RIM, {HI}),
    ((17, 13), EYE_RIM, {SPEC}),
    ((19, 18), FANG, {MID}),
    ((25, 17), FANG, {LO}),
    ((23, 18), FANG, {LO}),
    ((25, 18), FANG, {HI}),
    ((2, 28), GLINT, {HOT}),
]

# Shiny: o desenho não muda. Magenta e âmbar trocam o neon; espectro clareia o corpo.
MAGENTA = {
    HOT: (255, 186, 226, 255),
    NEON: (226, 48, 150, 255),
    DEEP: (122, 0, 72, 255),
    EYE: (255, 228, 246, 255),
    EYE_RIM: (255, 100, 180, 255),
    GLINT: (255, 240, 250, 255),
    CRACK: (255, 120, 190, 255),
    CRACK_DIM: (180, 30, 110, 255),
}
AMBER = {
    HOT: (255, 214, 110, 255),
    NEON: (230, 140, 16, 255),
    DEEP: (128, 64, 0, 255),
    EYE: (255, 248, 220, 255),
    EYE_RIM: (255, 196, 60, 255),
    GLINT: (255, 236, 190, 255),
    CRACK: (255, 180, 40, 255),
    CRACK_DIM: (190, 110, 10, 255),
}
SPECTER = {
    SPEC: (232, 224, 206, 255),
    HI: (196, 184, 158, 255),
    MID: (148, 132, 110, 255),
    LO: (92, 76, 62, 255),
    FANG: (64, 42, 40, 255),
}


def frame(sheet, row):
    return sheet.crop((0, row * 64, 32, row * 64 + 64)).convert("RGBA")


def paint(src, stamps, view):
    im = src.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3] == 0 or p[:3] == (0, 0, 0):
                continue
            rgb = p[:3]
            if rgb in BODY:
                px[x, y] = BODY[rgb]
            elif rgb in PURPLE:
                px[x, y] = PURPLE[rgb]
            else:
                raise SystemExit(f"{view}: cor fora da paleta {rgb} em {(x, y)}")
    for (x, y), color, allowed in stamps:
        cur = px[x, y]
        if cur[:3] not in {c[:3] for c in allowed}:
            raise SystemExit(f"{view}: carimbo {(x, y)} achou {cur}, esperava {allowed}")
        px[x, y] = color
    return im


def recolor(im, table):
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            p = px[x, y]
            if p[3] == 0 or p == INK:
                continue
            if p not in table:
                continue
            px[x, y] = table[p]
    return out


def known_colors(im):
    found = set()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3]:
                found.add(p)
    return found


def trim(im, pad=2):
    bb = im.getbbox()
    x0, y0, x1, y1 = bb
    return im.crop((
        max(0, x0 - pad),
        max(0, y0 - pad),
        min(im.width, x1 + pad),
        min(im.height, y1 + pad),
    ))


def fit_font(size):
    path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    if Path(path).exists():
        return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def sheet_of(rows, scale, bg):
    """rows: [(rótulo, imagem frente, imagem lado)] já recortadas."""
    font = fit_font(18)
    gap = 28
    label_h = 28
    cells = []
    for label, front, side in rows:
        cells.append((label, front.resize((front.width * scale, front.height * scale), Image.NEAREST),
                      side.resize((side.width * scale, side.height * scale), Image.NEAREST)))
    col_w = max(max(f.width, s.width) for _, f, s in cells)
    row_h = max(max(f.height, s.height) for _, f, s in cells)
    width = gap + col_w + gap + col_w + gap
    height = gap + len(cells) * (label_h + row_h + gap)
    canvas = Image.new("RGBA", (width, height), bg)
    draw = ImageDraw.Draw(canvas)
    y = gap
    for label, front, side in cells:
        draw.text((gap, y), label, fill=(230, 230, 226, 255), font=font)
        y += label_h
        for i, im in enumerate((front, side)):
            x = gap + i * (col_w + gap) + (col_w - im.width) // 2
            yy = y + (row_h - im.height) // 2
            canvas.alpha_composite(im, (x, yy))
        y += row_h + gap
    return canvas


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    idle = Image.open(IDLE)
    src = {"front": frame(idle, 0), "side": frame(idle, 2)}
    normal = {
        "front": paint(src["front"], FRONT, "frente"),
        "side": paint(src["side"], SIDE, "lado"),
    }
    variants = {
        "normal": normal,
        "magenta": {k: recolor(v, MAGENTA) for k, v in normal.items()},
        "amber": {k: recolor(v, AMBER) for k, v in normal.items()},
        "espectro": {k: recolor(v, SPECTER) for k, v in normal.items()},
    }
    # Magenta e âmbar trocam o brilho e deixam o corpo. Espectro faz o inverso.
    glow = {HOT, NEON, DEEP, EYE, EYE_RIM, GLINT, CRACK, CRACK_DIM}
    body = {SPEC, HI, MID, LO, FANG}
    keep = {
        "magenta": {INK, PUPIL, EAR_HOLE} | body,
        "amber": {INK, PUPIL, EAR_HOLE} | body,
        "espectro": {INK, PUPIL, EAR_HOLE} | glow,
    }
    for name, table in (("magenta", MAGENTA), ("amber", AMBER), ("espectro", SPECTER)):
        missing = set()
        for view in normal.values():
            for color in known_colors(view):
                if color in keep[name] or color in table:
                    continue
                missing.add(color)
        if missing:
            raise SystemExit(f"shiny {name} sem mapa para {missing}")

    bg = (20, 22, 28, 255)
    hero = sheet_of([
        ("Original", trim(src["front"]), trim(src["side"])),
        ("Halloween — preto, verde neon", trim(normal["front"]), trim(normal["side"])),
    ], 8, bg)
    hero.save(OUT / "mewtwo-halloween-teste.png")

    options = sheet_of([
        ("Normal — preto e verde neon", trim(normal["front"]), trim(normal["side"])),
        ("Shiny A — magenta", trim(variants["magenta"]["front"]), trim(variants["magenta"]["side"])),
        ("Shiny B — âmbar", trim(variants["amber"]["front"]), trim(variants["amber"]["side"])),
        ("Shiny C — espectro (corpo de osso)", trim(variants["espectro"]["front"]), trim(variants["espectro"]["side"])),
    ], 6, bg)
    options.save(OUT / "mewtwo-halloween-shiny-opcoes.png")

    for view in ("front", "side"):
        zoom = trim(normal[view]).resize(
            (trim(normal[view]).width * 8, trim(normal[view]).height * 8), Image.NEAREST)
        plate = Image.new("RGBA", zoom.size, bg)
        plate.alpha_composite(zoom)
        plate.save(OUT / f"mewtwo-halloween-{view}-8x.png")
        normal[view].save(OUT / f"mewtwo-halloween-{view}.png")
    print("ok", OUT)


if __name__ == "__main__":
    main()
