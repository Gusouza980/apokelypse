#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Prévia da frente do Mega Feraligatr (fan). Não grava folha do jogo.

Pixel art no jeito do SpriteCollab: paleta chapada, contorno preto de
1 px, sem antialias. PNG de paleta, índice 0 transparente.

  python3 tools/mega_feraligatr_front.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

OUTL = (0, 0, 0, 255)
BD = (0, 80, 148, 255)
BM = (16, 132, 196, 255)
BL = (128, 208, 248, 255)
CD = (176, 116, 40, 255)
CM = (232, 184, 88, 255)
CL = (255, 232, 168, 255)
SD = (128, 28, 36, 255)
SM = (184, 44, 48, 255)
SL = (232, 112, 88, 255)
AD = (10, 12, 18, 255)
AM = (28, 32, 44, 255)
AL = (78, 86, 102, 255)
EYE = (220, 32, 36, 255)
WHITE = (255, 255, 255, 255)
CLAW = (180, 188, 204, 255)
PINK = (232, 104, 120, 255)
GREEN = (40, 148, 64, 255)
MOUTH = (32, 8, 16, 255)
MASK = (8, 10, 20, 255)

W = H = 78
CX = 36


def blank():
    return Image.new("RGBA", (W, H), (0, 0, 0, 0))


def put(im, x, y, col):
    if 0 <= x < W and 0 <= y < H:
        im.putpixel((x, y), col)


def shade(x, y, cx, cy, dark, mid, light):
    lit = (cx - x) * 0.5 + (cy - y) * 0.65
    if lit > 1.15:
        return light
    if lit < -0.85:
        return dark
    return mid


def ellipse(im, cx, cy, rx, ry, dark, mid, light, y0=None, y1=None):
    for y in range(cy - ry, cy + ry + 1):
        if y0 is not None and y < y0:
            continue
        if y1 is not None and y > y1:
            continue
        for x in range(cx - rx, cx + rx + 1):
            nx = 0 if rx == 0 else (x - cx) / rx
            ny = 0 if ry == 0 else (y - cy) / ry
            if nx * nx + ny * ny <= 1:
                put(im, x, y, shade(x, y, cx, cy, dark, mid, light))


def diamond(im, cx, cy, rx, ry, dark, mid, light):
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            if abs(x - cx) * ry + abs(y - cy) * rx <= rx * ry:
                put(im, x, y, shade(x, y, cx, cy, dark, mid, light))


def fill_poly(im, pts, dark, mid, light):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
    layer = blank()
    ImageDraw.Draw(layer).polygon(pts, fill=(255, 0, 0, 255))
    lp = layer.load()
    for y in range(H):
        for x in range(W):
            if lp[x, y][3]:
                put(im, x, y, shade(x, y, cx, cy, dark, mid, light))


def outline(src):
    out = blank()
    sp, op = src.load(), out.load()
    for y in range(H):
        for x in range(W):
            op[x, y] = sp[x, y]
    for y in range(H):
        for x in range(W):
            if sp[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H and sp[nx, ny][3]:
                    op[x, y] = OUTL
                    break
    return out


def blit(dst, src):
    dp, sp = dst.load(), src.load()
    for y in range(H):
        for x in range(W):
            if sp[x, y][3]:
                dp[x, y] = sp[x, y]


def stamp(dst, draw):
    layer = blank()
    draw(layer)
    blit(dst, outline(layer))


def spike(im, cx, base, height, lean):
    tip_y = base - height
    tip_x = cx + lean
    for y in range(tip_y, base + 1):
        t = (y - tip_y) / height
        mid = int(round(tip_x + (cx - tip_x) * t))
        col = SL if t < 0.25 else SD if (t > 0.7 or y == tip_y) else SM
        put(im, mid, y, SL if y <= tip_y + 1 else col)
        if t > 0.55:
            put(im, mid - 1, y, SD)
            put(im, mid + 1, y, SL)


def paint():
    im = blank()

    # Sete espinhos, finos, com vão preto entre eles. A base entra na cabeça.
    for cx, height, lean in (
        (14, 11, -3),
        (58, 11, 3),
        (20, 14, -2),
        (52, 14, 2),
        (26, 13, -1),
        (46, 13, 1),
        (CX, 17, 0),
    ):
        stamp(im, lambda layer, c=cx, h=height, ln=lean: spike(layer, c, 22, h, ln))

    body = blank()
    ellipse(body, 28, 54, 4, 4, BD, BM, BL)
    ellipse(body, 44, 54, 4, 4, BD, BM, BL)
    ellipse(body, CX, 42, 11, 10, BD, BM, BL)
    ellipse(body, CX, 26, 12, 8, BD, BM, BL)
    # braço azul até onde a manopla encosta
    ellipse(body, 22, 36, 6, 4, BD, BM, BL)
    ellipse(body, 50, 36, 6, 4, BD, BM, BL)
    fill_poly(body, [(24, 28), (48, 28), (46, 38), (26, 38)], CD, CM, CL)
    ellipse(body, CX, 29, 6, 4, BD, BM, BL, y1=31)
    fill_poly(body, [(31, 38), (41, 38), (43, 52), (29, 52)], CD, CM, CL)
    blit(im, outline(body))

    face = blank()
    for ex, sign in ((29, 1), (43, -1)):
        for i in range(4):
            put(face, ex + sign * i, 23 + (i > 2), MASK)
            put(face, ex + sign * i, 24, MASK)
        put(face, ex - sign, 25, WHITE)
        put(face, ex, 25, WHITE)
        put(face, ex, 26, EYE)
        put(face, ex + sign, 26, EYE)
        put(face, ex - sign, 26, EYE)
    put(face, 34, 31, MASK)
    put(face, 38, 31, MASK)
    for x in range(33, 40):
        put(face, x, 35, MOUTH)
    put(face, 33, 34, MOUTH)
    put(face, 39, 34, MOUTH)
    for fx in (31, 40):
        put(face, fx, 34, WHITE)
        put(face, fx, 35, WHITE)
        put(face, fx, 36, WHITE)
        put(face, fx, 37, CLAW)
    blit(im, face)

    def tongue(layer):
        put(layer, 35, 36, PINK)
        put(layer, 36, 36, PINK)
        put(layer, 35, 37, PINK)
        put(layer, 36, 37, GREEN)
        put(layer, 35, 38, GREEN)
        put(layer, 36, 38, GREEN)
    stamp(im, tongue)

    # Braços, pernas e garras entram como bloco desenhado, com o contorno
    # fechado. Placa solta em cima do elipse furava o sprite.
    LIMB = {
        "g": AL, "a": AM, "k": AD, "b": BM, "d": BD, "l": BL,
        "w": WHITE, "n": CLAW, "c": CM, "h": CL,
    }

    def glyph(rows, x0, y0, mirror=False):
        layer = blank()
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == ".":
                    continue
                col = LIMB[ch]
                px = (len(row) - 1 - x) if mirror else x
                put(layer, x0 + px, y0 + y, col)
        blit(im, outline(layer))

    arm = [
        "..gggg..",
        ".gaaaag.",
        "gaaaaak.",
        "wgaaaakn",
        "ww.aaakn",
        "w...wakn",
        ".w...wn.",
        "w....wn.",
        ".w...n..",
    ]
    glyph(arm, 10, 30)
    glyph(arm, 55, 30, mirror=True)
    leg = [
        ".gag.",
        "gaaag",
        "aaaak",
        ".bdb.",
        "w.b.w",
        ".wnw.",
        "n.n.n",
    ]
    glyph(leg, 26, 49)
    glyph(leg, 42, 49, mirror=True)
    return im


def crop(im):
    return im.crop(im.getbbox())


def to_palette(im):
    px = im.load()
    seen = {}
    order = []
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            key = (r, g, b)
            if key not in seen:
                seen[key] = len(order) + 1
                order.append(key)
    pal = Image.new("P", im.size)
    raw = [0, 0, 0]
    for r, g, b in order:
        raw.extend((r, g, b))
    raw.extend([0] * (768 - len(raw)))
    pal.putpalette(raw)
    dst = pal.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            dst[x, y] = 0 if not a else seen[(r, g, b)]
    pal.info["transparency"] = 0
    return pal, len(order)


def preview(native, scale, path):
    big = native.convert("RGBA").resize(
        (native.width * scale, native.height * scale), Image.NEAREST
    )
    bg = Image.new("RGBA", big.size, (14, 16, 22, 255))
    bg.alpha_composite(big)
    bg.convert("RGB").save(path)


def comparison(native):
    base = Image.open(ROOT / "assets/pokemon/160/Idle.png").convert("RGBA").crop((0, 0, 40, 56))
    scale = 6
    gap = 16
    b1 = base.resize((base.width * scale, base.height * scale), Image.NEAREST)
    b2 = native.convert("RGBA").resize((native.width * scale, native.height * scale), Image.NEAREST)
    height = max(b1.height, b2.height) + 16
    canvas = Image.new("RGB", (b1.width + b2.width + gap * 3, height), (14, 16, 22))
    canvas.paste(b1.convert("RGB"), (gap, (height - b1.height) // 2), b1)
    canvas.paste(b2.convert("RGB"), (gap * 2 + b1.width, (height - b2.height) // 2), b2)
    canvas.save(OUT / "mega-feraligatr-frente-comparacao.png")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    im = crop(paint())
    pal, n = to_palette(im)
    path = OUT / "mega-feraligatr-front.png"
    pal.save(path)
    shown = Image.open(path).convert("RGBA")
    # O preto do contorno tem de sobreviver à paleta.
    blacks = sum(1 for px in shown.getdata() if px[:3] == (0, 0, 0) and px[3])
    if blacks < 40:
        raise SystemExit(f"contorno preto sumiu ({blacks})")
    preview(shown, 8, OUT / "mega-feraligatr-front-8x.png")
    comparison(shown)
    print(f"native {shown.size} cores {n} contorno {blacks}")


if __name__ == "__main__":
    main()
