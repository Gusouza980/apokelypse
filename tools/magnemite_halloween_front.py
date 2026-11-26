#!/usr/bin/env python3
"""Prévia de frente (quadro 0 do Idle) da linha Magnemite em Halloween.

Lanterna de abóbora. A esfera vira casca, o olho vira janela de vela,
o parafuso vira caule e as ferraduras ficam ferro fosco, com as pontas
vermelha e azul. No Magnezone a antena é o pavio com a chama, e os dois
parafusos da cúpula viram vela apagada. Não grava a folha do jogo.

  python3 tools/magnemite_halloween_front.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

P_HI = (255, 214, 112, 255)
P = (232, 124, 28, 255)
P_LO = (176, 68, 12, 255)
P_DK = (104, 36, 8, 255)

STEM_HI = (132, 180, 68, 255)
STEM = (42, 108, 32, 255)
STEM_DK = (18, 58, 16, 255)

CAVITY = (48, 14, 8, 255)
GLOW = (255, 176, 40, 255)
GLOW_HOT = (255, 228, 128, 255)
CORE = (255, 252, 220, 255)

IRON_HI = (176, 168, 152, 255)
IRON = (108, 104, 96, 255)
IRON_LO = (64, 60, 56, 255)
IRON_DK = (36, 34, 32, 255)

WAX_HI = (220, 204, 168, 255)
WAX = (168, 144, 104, 255)
WAX_DK = (96, 72, 44, 255)

WICK = (52, 28, 14, 255)
FLAME_EDGE = (255, 112, 24, 255)
FLAME = (255, 188, 48, 255)
FLAME_CORE = (255, 248, 208, 255)

RED = (215, 63, 0, 255)
BLUE = (0, 103, 183, 255)
BLUE_HI = (31, 159, 231, 255)
INK = (0, 0, 0, 255)

FRAME = {81: (24, 32), 82: (32, 40), 462: (32, 56)}
NAME = {81: "Magnemite", 82: "Magneton", 462: "Magnezone"}

# Metal da esfera, do mais claro ao mais escuro.
METAL = {
    (255, 255, 255): 0,
    (239, 239, 247): 0,
    (215, 223, 223): 0,
    (191, 199, 199): 1,
    (175, 183, 191): 1,
    (159, 159, 175): 2,
    (127, 143, 151): 2,
    (127, 135, 143): 2,
    (87, 111, 119): 3,
    (71, 103, 111): 3,
    (71, 71, 79): 3,
}
# Azul do prato e dos ímãs do Magnezone.
BLUE_METAL = {
    (159, 183, 255): 0,
    (119, 143, 183): 2,
}
TIPS = {
    (215, 63, 0): RED,
    (0, 103, 183): BLUE,
    (31, 159, 231): BLUE_HI,
}
PUMPKIN = (P_HI, P, P_LO, P_DK)
IRON_RAMP = (IRON_HI, IRON, IRON_LO, IRON_DK)


def load_front(dex):
    w, h = FRAME[dex]
    im = Image.open(ROOT / f"assets/pokemon/{dex}/Idle.png").convert("RGBA")
    return im.crop((0, 0, w, h))


def opaque(im):
    pix = im.load()
    w, h = im.size
    return {(x, y) for y in range(h) for x in range(w) if pix[x, y][3] >= 128}


def paint_copy(src):
    out = src.copy()
    pix = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            if pix[x, y][3] < 128:
                pix[x, y] = (0, 0, 0, 0)
    return out


def pumpkin_at(level, x, cx, y, shade_from):
    i = level
    if x > cx:
        i += 1
    if y >= shade_from:
        i += 1
    return PUMPKIN[min(3, i)]


def iron_at(level):
    return IRON_RAMP[min(3, level)]


def apply(pix, pts, color):
    for x, y in pts:
        pix[x, y] = color


def paint_magnemite(src):
    out = paint_copy(src)
    pix = out.load()
    cx = 11

    body = (
        [(9, 10), (10, 11), (8, 11), (9, 11), (8, 12), (9, 14), (10, 15),
         (13, 14), (12, 15), (9, 12), (11, 11), (12, 11), (8, 13), (13, 11),
         (14, 12), (8, 14), (9, 15), (14, 11), (13, 12), (13, 10), (14, 13),
         (14, 14), (13, 15), (10, 9), (12, 9), (11, 9)]
    )
    for x, y in body:
        pix[x, y] = pumpkin_at(METAL[src.getpixel((x, y))[:3]], x, cx, y, 14)

    # Dois gomos curtos, um de cada lado, sem entrar no olho.
    apply(pix, [(8, 12), (8, 13)], P_DK)
    apply(pix, [(14, 12), (14, 13)], P_DK)

    # Janela triangular. O (11, 14) era o preto interno do olho.
    apply(pix, [(10, 12), (12, 12), (9, 13), (13, 13), (10, 14), (12, 14)], CAVITY)
    apply(pix, [(11, 12), (10, 13), (12, 13), (11, 15)], GLOW)
    apply(pix, [(11, 13), (11, 14)], CORE)

    # Caule no lugar do parafuso. Sem o corte horizontal da fenda.
    apply(pix, [(10, 5), (11, 5), (12, 5), (11, 6), (12, 6), (11, 7), (12, 7)], STEM)
    apply(pix, [(9, 6), (10, 7)], STEM_HI)
    apply(pix, [(10, 6), (13, 6)], STEM_DK)

    # Ferraduras e os dois tocos de baixo.
    apply(pix, [(4, 10), (18, 10), (8, 16), (13, 16)], IRON_HI)
    apply(pix, [(5, 10), (17, 10), (4, 14), (5, 14), (17, 14), (18, 14),
                (6, 11), (16, 11), (9, 16), (14, 16)], IRON)
    apply(pix, [(6, 13), (16, 13)], IRON_LO)
    pix[3, 10] = RED
    pix[19, 14] = RED
    pix[19, 10] = BLUE
    pix[3, 14] = BLUE
    return out


def paint_magneton(src):
    out = paint_copy(src)
    pix = out.load()

    def shell(pts, cx, shade_from):
        for x, y in pts:
            pix[x, y] = pumpkin_at(METAL[src.getpixel((x, y))[:3]], x, cx, y, shade_from)

    top = [
        (14, 7), (15, 7), (13, 8), (13, 9), (18, 8), (17, 7), (19, 8), (18, 7),
        (13, 12), (19, 9), (19, 10), (19, 11), (19, 12), (14, 8), (16, 8),
        (15, 9), (14, 10), (17, 8), (16, 9), (13, 10), (17, 9), (13, 11),
        (18, 9), (14, 13), (18, 10), (18, 13), (15, 8), (14, 9), (14, 12),
        (15, 13), (16, 13), (18, 12), (17, 13),
    ]
    left = [
        (11, 13), (12, 14), (11, 15), (12, 15), (13, 15), (9, 15), (10, 16),
        (10, 17), (14, 16), (10, 18), (11, 19), (14, 17), (12, 13), (9, 17),
        (15, 16), (15, 17), (15, 15), (14, 18), (13, 19), (15, 18), (14, 19),
        (11, 14), (10, 14), (10, 15), (11, 16), (13, 16), (12, 16), (9, 16),
        (13, 17), (13, 18), (12, 19),
    ]
    right = [
        (20, 13), (21, 13), (22, 14), (23, 15), (23, 16), (23, 17), (17, 17),
        (17, 18), (18, 19), (20, 14), (21, 14), (20, 15), (21, 15), (19, 15),
        (22, 15), (22, 16), (18, 16), (22, 17), (18, 17), (22, 18), (21, 19),
        (17, 15), (18, 18), (19, 19), (20, 16), (21, 17), (21, 18), (20, 19),
        (21, 16), (19, 16), (17, 16),
    ]
    shell(top, 16, 12)
    shell(left, 12, 17)
    shell(right, 20, 17)

    apply(pix, [(13, 8), (13, 9)], P_DK)
    apply(pix, [(19, 8), (19, 9)], P_DK)
    apply(pix, [(10, 15), (10, 16)], P_DK)
    apply(pix, [(14, 16), (14, 17)], P_DK)
    apply(pix, [(18, 16), (18, 17)], P_DK)
    apply(pix, [(22, 15), (22, 16)], P_DK)

    # Olho de cima. Os dois brancos de baixo ficam casca: senão viram furos soltos.
    apply(pix, [(15, 10), (17, 10), (14, 11), (18, 11), (15, 12), (17, 12)], CAVITY)
    apply(pix, [(16, 10), (15, 11), (17, 11)], GLOW)
    apply(pix, [(16, 11), (16, 12)], CORE)
    apply(pix, [(14, 14), (18, 14)], P)
    # Olhos de baixo: três pixels, a chama ocupa o olho inteiro.
    apply(pix, [(11, 17), (11, 18)], GLOW)
    pix[12, 17] = CORE
    apply(pix, [(19, 17), (19, 18)], GLOW)
    pix[20, 17] = CORE

    # Caule da esfera de cima.
    apply(pix, [(15, 3), (17, 4), (15, 4)], STEM)
    apply(pix, [(17, 3), (16, 4)], STEM_HI)
    pix[16, 3] = STEM_DK
    pix[16, 6] = STEM

    def iron_component(pts):
        for x, y in pts:
            src_c = src.getpixel((x, y))[:3]
            if src_c in TIPS:
                pix[x, y] = TIPS[src_c]
            else:
                pix[x, y] = iron_at(METAL[src_c])

    for pts in (
        [(11, 6), (9, 7), (11, 7), (10, 8), (12, 7), (10, 7), (11, 8), (9, 4), (10, 5), (8, 6)],
        [(21, 6), (23, 7), (21, 7), (22, 8), (22, 7), (20, 7), (21, 8), (23, 4), (22, 5), (24, 6)],
        [(6, 11), (6, 12), (7, 13), (7, 12), (8, 13), (8, 14)],
        [(26, 11), (26, 12), (25, 13), (25, 12), (24, 13), (24, 14)],
        [(5, 13), (5, 14), (6, 15), (7, 16), (6, 14), (7, 15)],
        [(27, 13), (27, 14), (26, 15), (25, 16), (26, 14), (25, 15)],
        [(7, 18), (8, 18), (7, 19), (8, 19)],
        [(24, 18), (25, 19), (25, 18), (24, 19)],
        [(10, 21), (11, 21), (10, 22), (10, 23)],
        [(21, 21), (22, 22), (22, 21), (22, 23)],
        [(12, 22), (12, 23)],
        [(20, 22), (20, 23)],
    ):
        iron_component(pts)
    return out


def paint_magnezone(src):
    out = paint_copy(src)
    pix = out.load()
    w, h = out.size
    cx = 16

    antenna = {
        (15, 6), (16, 6), (17, 6), (15, 7), (16, 7), (17, 7),
        (15, 8), (16, 8), (17, 8), (16, 9), (16, 10), (16, 11),
        (15, 12), (16, 12), (17, 12), (15, 13), (16, 13), (17, 13), (16, 14),
    }
    eye = {(x, y) for y in (19, 20, 21) for x in (15, 16, 17)}
    screws = {
        (6, 10), (7, 10), (8, 10), (6, 11), (7, 11), (8, 11), (7, 12), (7, 13),
        (24, 10), (25, 10), (26, 10), (24, 11), (25, 11), (26, 11), (25, 12), (25, 13),
    }
    # As pernas são os dois blocos de baixo, soltos do prato.
    legs = {(x, y) for y in range(24, 30) for x in list(range(3, 9)) + list(range(24, 30))}

    for y in range(h):
        for x in range(w):
            r, g, b, a = src.getpixel((x, y))
            if a < 128 or (r, g, b) == (0, 0, 0):
                continue
            if (x, y) in antenna or (x, y) in eye or (x, y) in screws or (x, y) in legs:
                continue
            side_magnet = (r, g, b) in BLUE_METAL and (x <= 10 or x >= 22)
            # O cinza e o branco dentro da ferradura, fora do prato.
            in_shoe = (x <= 8 or x >= 24) and 14 <= y <= 22
            if side_magnet or in_shoe:
                level = BLUE_METAL.get((r, g, b), METAL.get((r, g, b), 2))
                pix[x, y] = iron_at(level)
                continue
            level = METAL.get((r, g, b), BLUE_METAL.get((r, g, b)))
            if level is None:
                continue
            # A chama é só a janela. Abaixo da cúpula o brilho do metal não passa de laranja.
            tone = pumpkin_at(level, x, cx, y, 22)
            if y >= 18 and tone == P_HI:
                tone = P
            if y >= 23 and tone == P:
                tone = P_LO
            pix[x, y] = tone

    # Aro escuro em volta da janela, para o buraco não se misturar com a casca.
    for y in range(18, 23):
        for x in range(12, 21):
            if (x, y) in eye or pix[x, y][3] < 128 or pix[x, y][:3] == (0, 0, 0):
                continue
            if pix[x, y] in (P_HI, P) and abs(x - 16) <= 3:
                pix[x, y] = P_LO

    apply(pix, [(12, 13), (12, 14)], P_DK)
    apply(pix, [(20, 13), (20, 14)], P_DK)

    apply(pix, [(15, 19), (17, 19), (15, 21), (17, 21)], CAVITY)
    apply(pix, [(16, 19), (15, 20), (17, 20), (16, 21)], GLOW)
    pix[16, 20] = CORE

    apply(pix, [(16, 6), (15, 7), (17, 7), (16, 8)], FLAME)
    apply(pix, [(15, 6), (17, 6), (15, 8), (17, 8)], FLAME_EDGE)
    pix[16, 7] = FLAME_CORE
    apply(pix, [(16, 9), (16, 10), (16, 11), (15, 12), (16, 12), (17, 12),
                (15, 13), (16, 13), (17, 13), (16, 14)], WICK)

    apply(pix, [(7, 10), (25, 10), (7, 12), (25, 12)], WAX_HI)
    apply(pix, [(6, 10), (8, 10), (6, 11), (24, 10), (26, 10), (24, 11)], WAX)
    apply(pix, [(7, 11), (8, 11), (7, 13), (25, 11), (26, 11), (25, 13)], WAX_DK)

    for y in range(h):
        for x in range(w):
            if (x, y) not in legs:
                continue
            src_c = src.getpixel((x, y))[:3]
            if src_c == (0, 0, 0) or src.getpixel((x, y))[3] < 128:
                continue
            pix[x, y] = iron_at(METAL[src_c])
    return out


def assert_same_silhouette(base, skin, name):
    if opaque(base) != opaque(skin):
        raise SystemExit(f"{name}: a silhueta mudou")
    bp, sp = base.load(), skin.load()
    w, h = base.size
    for y in range(h):
        for x in range(w):
            if bp[x, y][3] < 128:
                continue
            if bp[x, y][:3] == (0, 0, 0) and sp[x, y][:3] != (0, 0, 0):
                # Só o preto interno do olho vira a chama.
                if (x, y) not in ((11, 14), (16, 12)):
                    raise SystemExit(f"{name}: contorno pintado em {(x, y)}")


def content_box(im, pad=2):
    pix = im.load()
    w, h = im.size
    xs, ys = [], []
    for y in range(h):
        for x in range(w):
            if pix[x, y][3] >= 128:
                xs.append(x)
                ys.append(y)
    return (
        max(0, min(xs) - pad),
        max(0, min(ys) - pad),
        min(w, max(xs) + 1 + pad),
        min(h, max(ys) + 1 + pad),
    )


def zoom_crop(im, scale, pad=2):
    box = content_box(im, pad)
    crop = im.crop(box)
    return crop.resize((crop.size[0] * scale, crop.size[1] * scale), Image.NEAREST)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    paint = {81: paint_magnemite, 82: paint_magneton, 462: paint_magnezone}
    scale = 8
    gap = 18
    label_h = 16
    cells = []
    for dex in (81, 82, 462):
        base = load_front(dex)
        skin = paint[dex](base)
        assert_same_silhouette(base, skin, NAME[dex])
        cells.append((NAME[dex], zoom_crop(base, scale), zoom_crop(skin, scale)))
        skin.save(OUT / f"{NAME[dex].lower()}-halloween-front.png")
        zoom_crop(skin, scale, pad=1).save(OUT / f"{NAME[dex].lower()}-halloween-front-8x.png")

    col_w = max(max(a.size[0], b.size[0]) for _, a, b in cells)
    row_h = max(a.size[1] + b.size[1] for _, a, b in cells)
    sheet = Image.new(
        "RGBA",
        (col_w * 3 + gap * 4, label_h + row_h + gap * 3),
        (28, 22, 32, 255),
    )
    draw = ImageDraw.Draw(sheet)
    for i, (name, base, skin) in enumerate(cells):
        x = gap + i * (col_w + gap)
        draw.text((x, 2), name, fill=(236, 224, 206, 255))
        sheet.paste(base, (x + (col_w - base.size[0]) // 2, label_h), base)
        sheet.paste(skin, (x + (col_w - skin.size[0]) // 2, label_h + base.size[1] + gap), skin)
    path = OUT / "magnemite-linha-halloween-front.png"
    sheet.save(path)
    print(path)


if __name__ == "__main__":
    main()
