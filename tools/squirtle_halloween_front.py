#!/usr/bin/env python3
"""Prévia de frente (quadro 0 do Idle) da linha Squirtle em Halloween.

Não grava a folha do jogo: só tools/out, no tamanho do quadro original.
Casco continua lanterna. O corpo é zumbi: pele cinza-verde, olho oco,
buraco isolado na carne (1–2 px, sem faixa). Canhões do Blastoise seguem
abóbora oca, com uma lasca.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

P_HI = (255, 214, 120, 255)
P_MID = (232, 126, 28, 255)
P_LO = (186, 72, 12, 255)
P_DK = (112, 36, 8, 255)
STEM = (46, 110, 36, 255)
STEM_DK = (22, 64, 18, 255)
CAVITY = (42, 10, 8, 255)
GLOW = (255, 236, 140, 255)
GLOW_HOT = (255, 176, 48, 255)
GLOW_CORE = (255, 252, 230, 255)
CREAM = (255, 228, 168, 255)
CREAM_LO = (214, 168, 96, 255)
INK = (0, 0, 0, 255)
# Carne de morto. O claro ainda é o brilho original; o escuro, a sombra.
FLESH_HI = (176, 188, 150, 255)
FLESH = (104, 124, 98, 255)
FLESH_LO = (58, 72, 60, 255)
FLESH_DK = (32, 40, 36, 255)
FLESH_RAMP = (FLESH_HI, FLESH, FLESH_LO, FLESH_DK)
DRIED = (198, 196, 164, 255)
DRIED_LO = (146, 140, 108, 255)
BRUISE = (112, 62, 78, 255)
SOCKET = (14, 4, 8, 255)
RAW = (156, 52, 46, 255)
HOLE = (26, 6, 10, 255)
FLESH_LEVEL = {
    7: {(127, 207, 255): 0, (31, 159, 231): 1, (0, 103, 183): 2},
    8: {(135, 159, 255): 0, (87, 103, 183): 2, (183, 207, 255): 0},
    9: {(103, 135, 175): 0, (79, 95, 151): 1, (55, 63, 143): 2},
}

FRAME = {7: (32, 32), 8: (24, 40), 9: (40, 40)}
SHELL_BROWN = {(191, 119, 39), (175, 103, 31), (119, 63, 0)}
SHELL_TAN = {(223, 175, 103)}
BELLY = {(255, 231, 159)}


def flesh_at(level, x, y):
    """Mancha a carne. O passo extra é um pixel, não uma listra."""
    if (x * 5 + y * 3) % 8 == 0:
        level = min(3, level + 1)
    elif (x + y * 2) % 11 == 0 and level > 0:
        level -= 1
    return FLESH_RAMP[level]


def carve(op, x, y, col, onto):
    cur = op[x, y]
    if cur[3] == 0 or cur == INK or cur not in onto:
        print(f"  buraco fora da carne: {(x, y)} {cur}")
        return
    op[x, y] = col


def pumpkin_band(x, y, xs, ys):
    """Borda do casco vista de frente. A massa é laranja; o brilho é só o lábio de cima."""
    top, bot = min(ys), max(ys)
    left, right = min(xs), max(xs)
    if y == bot:
        return P_DK
    if x == left or x == right:
        return P_LO
    if y == top:
        return GLOW if left + 2 <= x <= right - 2 else P_HI
    if y >= bot - 1:
        return P_LO
    return P_MID


def paint_squirtle(pix, op, opaque):
    shell = [(x, y) for x, y in opaque if pix[x, y][:3] in SHELL_BROWN | SHELL_TAN | {(175, 183, 191)}]
    xs = [x for x, _ in shell]
    ys = [y for _, y in shell]
    for y in range(32):
        for x in range(32):
            if (x, y) not in opaque:
                continue
            rgb = pix[x, y][:3]
            if rgb == (0, 0, 0):
                op[x, y] = INK
            elif rgb in ((255, 255, 255), (159, 0, 0)):
                op[x, y] = SOCKET
            elif rgb == (255, 135, 95):
                op[x, y] = RAW
            elif rgb == (215, 63, 0):
                op[x, y] = SOCKET if x == 15 else RAW
            elif rgb in BELLY:
                op[x, y] = CREAM
            elif rgb in SHELL_BROWN or rgb in SHELL_TAN or rgb == (175, 183, 191):
                op[x, y] = pumpkin_band(x, y, xs, ys)
            else:
                op[x, y] = flesh_at(FLESH_LEVEL[7].get(rgb, 1), x, y)
    # Feridas: um poço e, às vezes, a borda rasgada em cima. Nada se encosta.
    skin = set(FLESH_RAMP) | {BRUISE}
    for pt, col in (
        ((15, 5), RAW), ((15, 6), HOLE),
        ((13, 11), HOLE), ((12, 11), BRUISE),
        ((17, 11), HOLE),
        ((9, 13), RAW), ((9, 14), HOLE),
        ((11, 18), HOLE),
    ):
        carve(op, pt[0], pt[1], col, skin)


def paint_wartortle(pix, op, opaque):
    shell = [(x, y) for x, y in opaque if pix[x, y][:3] in {(175, 103, 31)} | SHELL_TAN]
    xs = [x for x, _ in shell]
    ys = [y for _, y in shell]
    for y in range(40):
        for x in range(24):
            if (x, y) not in opaque:
                continue
            rgb = pix[x, y][:3]
            if rgb == (0, 0, 0):
                op[x, y] = INK
                continue
            if rgb == (119, 63, 0):
                op[x, y] = SOCKET
                continue
            if rgb in BELLY:
                op[x, y] = CREAM
                continue
            if rgb in SHELL_BROWN or rgb in SHELL_TAN:
                op[x, y] = pumpkin_band(x, y, xs, ys)
                continue
            eye = (x, y) in {(7, 13), (16, 13), (7, 14), (16, 14), (7, 15), (16, 15), (9, 15), (14, 15)}
            if rgb == (255, 255, 255):
                if eye:
                    op[x, y] = RAW if y == 15 and x in (9, 14) else SOCKET
                else:
                    op[x, y] = DRIED if y <= 9 else DRIED_LO
                continue
            if rgb == (183, 207, 255) and (y <= 9 or x <= 6 or x >= 17):
                op[x, y] = DRIED_LO
                continue
            if rgb == (183, 191, 199):
                op[x, y] = DRIED_LO
                continue
            op[x, y] = flesh_at(FLESH_LEVEL[8].get(rgb, 1), x, y)
    skin = set(FLESH_RAMP) | {DRIED, DRIED_LO, BRUISE}
    for pt, col in (
        ((11, 9), RAW), ((11, 10), HOLE),
        ((14, 12), HOLE), ((15, 12), BRUISE),
        ((6, 7), HOLE),
        ((5, 17), HOLE), ((4, 17), BRUISE),
    ):
        carve(op, pt[0], pt[1], col, skin)


def is_cannon(x, y, rgb):
    side = x <= 14 or x >= 25
    if not side or y > 16 or y < 4:
        return False
    if rgb in ((255, 255, 255), (183, 191, 199)):
        return True
    if rgb == (119, 63, 0) and y >= 10:
        return True
    if rgb == (175, 103, 31) and y <= 5:
        return True
    if rgb == (103, 135, 175) and (x <= 12 or x >= 27):
        return True
    return False


def paint_blastoise(pix, op, opaque):
    cap = []
    band = []
    cannons = []
    for x, y in opaque:
        rgb = pix[x, y][:3]
        if is_cannon(x, y, rgb):
            cannons.append((x, y))
        elif rgb in SHELL_BROWN and y <= 5:
            cap.append((x, y))
        elif rgb == (175, 103, 31) and y >= 15:
            # O marrom do meio da barriga é a costura do plastrão, não a borda.
            if y == 18 and 17 <= x <= 22:
                continue
            band.append((x, y))
    cap_xs = [x for x, _ in cap] or [0]
    band_xs = [x for x, _ in band]
    band_ys = [y for _, y in band]

    # Boca de cada canhão: buraco de 2 px com um núcleo aceso. Não desce o tubo.
    mouths = {
        (9, 7): CAVITY, (10, 7): CAVITY, (10, 8): GLOW_CORE, (9, 8): GLOW_HOT,
        (30, 7): CAVITY, (29, 7): CAVITY, (29, 8): GLOW_CORE, (30, 8): GLOW_HOT,
    }

    for y in range(40):
        for x in range(40):
            if (x, y) not in opaque:
                continue
            rgb = pix[x, y][:3]
            if rgb == (0, 0, 0):
                op[x, y] = INK
                continue
            if (x, y) in mouths and is_cannon(x, y, rgb):
                op[x, y] = mouths[(x, y)]
                continue
            if is_cannon(x, y, rgb):
                outer = x <= 9 or x >= 30
                top = y <= 6
                if rgb == (119, 63, 0):
                    op[x, y] = CAVITY
                elif outer and not top:
                    op[x, y] = P_LO
                elif top:
                    op[x, y] = P_HI
                elif rgb == (255, 255, 255):
                    op[x, y] = P_HI
                else:
                    op[x, y] = P_MID
                continue
            if (x, y) in {(p[0], p[1]) for p in cap}:
                # Cúpula vista por cima: laranja, caule no meio, sem cara.
                if (x, y) in ((19, 2), (20, 2)):
                    op[x, y] = STEM if x == 19 else STEM_DK
                elif y <= 2:
                    op[x, y] = P_HI
                elif x == min(cap_xs) or x == max(cap_xs):
                    op[x, y] = P_DK
                else:
                    op[x, y] = P_MID if y <= 3 else P_LO
                continue
            if rgb == (119, 63, 0) and y >= 9:
                op[x, y] = RAW
                continue
            if (x, y) in {(p[0], p[1]) for p in band}:
                op[x, y] = pumpkin_band(x, y, band_xs, band_ys)
                continue
            if rgb == (175, 103, 31) and y == 18 and 17 <= x <= 22:
                op[x, y] = (160, 96, 48, 255)
                continue
            if rgb in SHELL_TAN:
                op[x, y] = CREAM_LO
                continue
            if rgb in BELLY:
                op[x, y] = CREAM if y < 23 else CREAM_LO
                continue
            if rgb == (255, 255, 255):
                op[x, y] = SOCKET if x in (15, 24) else DRIED
                continue
            if rgb == (183, 191, 199):
                op[x, y] = DRIED_LO
                continue
            op[x, y] = flesh_at(FLESH_LEVEL[9].get(rgb, 1), x, y)

    # Olho some: o branco e o pixel de carne ao lado viram cova.
    for pt in ((15, 9), (16, 9), (15, 10), (24, 9), (23, 9), (24, 10)):
        if op[pt][3] and op[pt] != INK:
            op[pt] = SOCKET
    for pt in ((16, 10), (23, 10)):
        if op[pt][3] and op[pt] != INK:
            op[pt] = RAW

    skin = set(FLESH_RAMP) | {BRUISE, CREAM, CREAM_LO}
    for pt, col in (
        ((20, 5), RAW), ((20, 6), HOLE),
        ((17, 8), HOLE), ((18, 8), BRUISE),
        ((10, 17), HOLE), ((11, 17), BRUISE),
        ((20, 19), HOLE),
    ):
        carve(op, pt[0], pt[1], col, skin)
    # Lasca num canhão, um pixel, longe da boca.
    carve(op, 13, 12, HOLE, {P_HI, P_MID, P_LO, P_DK})

    for x, y in cap:
        below = (x, y + 1)
        if below in opaque and op[below] in FLESH_RAMP and y >= 4:
            op[below] = GLOW_HOT


def break_flat(op, w, h):
    """Quebra uma faixa de laranja idêntico. O casco continua uma peça só."""
    deep = (204, 98, 18, 255)
    for y in range(h):
        run = []

        def flush():
            if len(run) >= 4:
                for i, x in enumerate(run):
                    if i % 3 == 2:
                        op[x, y] = deep
            run.clear()

        for x in range(w):
            if op[x, y] == P_MID:
                run.append(x)
            else:
                flush()
        flush()


PAINT = {7: paint_squirtle, 8: paint_wartortle, 9: paint_blastoise}
NAME = {7: "squirtle", 8: "wartortle", 9: "blastoise"}


def paint(dex):
    w, h = FRAME[dex]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
    fr = src.crop((0, 0, w, h))
    pix = fr.load()
    opaque = {(x, y) for y in range(h) for x in range(w) if pix[x, y][3]}
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    PAINT[dex](pix, op, opaque)
    break_flat(op, w, h)
    return fr, out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    zoom = 8
    tiles = []
    for dex in (7, 8, 9):
        base, skin = paint(dex)
        w, h = base.size
        sheet = Image.new("RGBA", (w * zoom * 2 + 12, h * zoom), (8, 10, 16, 255))
        sheet.paste(base.resize((w * zoom, h * zoom), Image.NEAREST), (0, 0))
        sheet.paste(skin.resize((w * zoom, h * zoom), Image.NEAREST), (w * zoom + 12, 0))
        path = OUT / f"{NAME[dex]}-halloween-front.png"
        sheet.save(path)
        skin.resize((w * zoom, h * zoom), Image.NEAREST).save(OUT / f"{NAME[dex]}-halloween-front-only.png")
        tiles.append((base, skin))
        print(path)

    gap = 16
    height = max(t[0].size[1] for t in tiles) * zoom
    width = sum(t[0].size[0] * zoom for t in tiles) + gap * (len(tiles) + 1)
    row = Image.new("RGBA", (width, height + gap), (8, 10, 16, 255))
    cursor = gap
    for base, skin in tiles:
        w, h = skin.size
        row.paste(skin.resize((w * zoom, h * zoom), Image.NEAREST), (cursor, gap))
        cursor += w * zoom + gap
    both = OUT / "squirtle-line-halloween-fronts.png"
    row.save(both)
    print(both)


if __name__ == "__main__":
    main()
