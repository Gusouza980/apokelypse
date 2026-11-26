#!/usr/bin/env python3
"""Cinco ideias de variante shiny "Tóxico" para o Koffing (corpo preto, fumaça neon).

Parte da folha NORMAL (paleta limpa) e gera as 7 folhas de cada ideia em
tools/out/koffing_toxico/<id>/<Anim>.png (mesma geometria do sprite base) e uma
folha de contato tools/out/koffing_toxico/contato.png.

  python3 tools/koffing_toxico_previews.py

Quando o dono escolher, as folhas vão para assets/pokemon/109/<id>/s/ (ver skins.js).
"""
from __future__ import annotations

import colorsys
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "pokemon" / "109"
OUT = ROOT / "tools" / "out" / "koffing_toxico"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]
# largura/altura do fotograma e nº de fotogramas (js/data/sprites-meta.js)
GEO = {"Idle": (32, 56, 6), "Walk": (32, 56, 10), "Attack": (72, 80, 15), "Shoot": (40, 56, 16),
       "Charge": (40, 56, 10), "Hurt": (48, 56, 2), "Faint": (48, 56, 2)}

# cores da folha normal
BODY_L, BODY_M, BODY_D = (183, 151, 223), (143, 103, 191), (87, 47, 159)
SMOKE_L, SMOKE_D, SMOKE_B = (223, 183, 0), (167, 111, 0), (255, 247, 0)
MOUTH_D, MOUTH_M, MOUTH_L = (159, 0, 0), (215, 63, 0), (255, 135, 95)

# corpo preto: luz, meio, sombra (com um fiapo de violeta para não ficar chapado)
BLK_L, BLK_M, BLK_D = (54, 50, 68), (30, 28, 42), (14, 12, 22)

PINK, GREEN, PURPLE = 316, 112, 274


def hsv(h: float, s: float, v: float) -> tuple[int, int, int]:
    r, g, b = colorsys.hsv_to_rgb((h % 360) / 360.0, max(0, min(1, s)), max(0, min(1, v)))
    return (round(r * 255), round(g * 255), round(b * 255))


def mix(a, b, k):
    return tuple(round(a[i] * (1 - k) + b[i] * k) for i in range(3))


def neon_set(h: float) -> dict:
    """Todas as cores que dependem do tom neon."""
    return {
        SMOKE_L: hsv(h, 0.92, 1.0),
        SMOKE_D: hsv(h, 1.0, 0.62),
        SMOKE_B: hsv(h, 0.30, 1.0),
        MOUTH_D: hsv(h, 1.0, 0.42),
        MOUTH_M: hsv(h, 0.95, 0.88),
        MOUTH_L: hsv(h, 0.45, 1.0),
        BODY_L: mix(BLK_L, hsv(h, 0.9, 0.9), 0.13),   # brilho do corpo puxa o neon
        BODY_M: BLK_M,
        BODY_D: BLK_D,
    }


def solid(h: float):
    m = neon_set(h)
    return lambda c, x, y, fi, n: m.get(c)


def aurora(c, x, y, fi, n):
    """Cada baforada tem o seu tom: rosa -> roxo -> ciano -> verde, e o ciclo corre com o quadro."""
    t = ((x * 0.035 + y * 0.03 + fi / n) % 1.0)
    tri = 1 - abs(2 * t - 1)               # 0..1..0
    tri = round(tri * 7) / 7               # 8 degraus: fica pixel art
    h = PINK + (GREEN - PINK) * tri        # 316 -> 112 pelo roxo e o ciano
    if c in (BODY_L, BODY_M, BODY_D):      # o corpo só respira no tom do quadro
        t0 = round((1 - abs(2 * (fi / n) - 1)) * 7) / 7
        return neon_set(PINK + (GREEN - PINK) * t0)[c]
    return neon_set(h).get(c)


def radiativo(c, x, y, fi, n):
    """Fumaça roxa, boca verde e poros que acendem e apagam no corpo."""
    m = neon_set(PURPLE)
    g = neon_set(GREEN)
    if c in (MOUTH_D, MOUTH_M, MOUTH_L):
        return g[c]
    if c == BODY_M:
        # poros: pontos fixos no quadro, cada um com a sua fase
        k = (x * 7 + (y % 56) * 13) % 17
        if k in (0, 6, 12) and (fi + x) % 3 != 0:
            return hsv(GREEN, 0.85, 1.0)
        if k in (3, 9, 15) and (fi + x) % 3 == 1:
            return hsv(GREEN, 1.0, 0.65)
    return m.get(c)


VARIANTS = [
    ("toxico-rosa", "Tóxico Rosa", solid(PINK)),
    ("toxico-verde", "Tóxico Verde", solid(GREEN)),
    ("toxico-roxo", "Tóxico Roxo", solid(PURPLE)),
    ("toxico-aurora", "Tóxico Aurora", aurora),
    ("toxico-radiativo", "Tóxico Radiativo", radiativo),
]


def build(fn, anim: str) -> Image.Image:
    im = Image.open(SRC / f"{anim}.png").convert("RGBA")
    fw, _fh, n = GEO[anim]
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            fi = x // fw
            out = fn((r, g, b), x % fw, y, fi, n)
            if out:
                px[x, y] = (*out, a)
    return im


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for vid, _name, fn in VARIANTS:
        d = OUT / vid
        d.mkdir(exist_ok=True)
        for a in ANIMS:
            build(fn, a).save(d / f"{a}.png")
    (OUT / "variants.json").write_text(
        json.dumps([{"id": v[0], "name": v[1]} for v in VARIANTS], ensure_ascii=False), encoding="utf-8")
    # folha de contato: Idle (fila 0 = de frente) de cada ideia, ampliado
    z = 5
    fw, fh, n = GEO["Idle"]
    cols = n
    W, H = fw * z * cols, fh * z
    sheet = Image.new("RGBA", (W, H * (len(VARIANTS) + 1)), (34, 34, 44, 255))
    for r, (vid, _n, _f) in enumerate([("../../../../assets/pokemon/109/s", "", None)] + VARIANTS):
        p = (SRC / "s" / "Idle.png") if r == 0 else OUT / vid / "Idle.png"
        row = Image.open(p).convert("RGBA").crop((0, 0, fw * n, fh)).resize((W, H), Image.NEAREST)
        sheet.alpha_composite(row, (0, r * H))
    sheet.save(OUT / "contato.png")
    print("ok", OUT)


# ---- Weezing (110): mesma ideia Aurora, outras cores de origem ----
W_GEO = {"Idle": (32, 64, 11), "Walk": (32, 56, 6), "Attack": (72, 80, 12), "Shoot": (48, 64, 13),
         "Charge": (40, 56, 10), "Hurt": (40, 64, 2), "Faint": (40, 64, 2)}
W_BODY_L, W_BODY_M, W_BODY_D = (215, 151, 223), (175, 111, 183), (135, 63, 135)
W_SMOKE_L, W_SMOKE_D, W_SMOKE_B = (223, 175, 103), (191, 119, 39), (255, 231, 159)
W_MOUTH = (215, 63, 0)


def w_neon(h):
    return {
        W_SMOKE_L: hsv(h, 0.92, 1.0),
        W_SMOKE_D: hsv(h, 1.0, 0.62),
        W_SMOKE_B: hsv(h, 0.30, 1.0),
        W_MOUTH: hsv(h, 0.95, 0.88),
        W_BODY_L: mix(BLK_L, hsv(h, 0.9, 0.9), 0.13),
        W_BODY_M: BLK_M,
        W_BODY_D: BLK_D,
    }


def w_aurora(c, x, y, fi, n):
    t = ((x * 0.035 + y * 0.03 + fi / n) % 1.0)
    tri = round((1 - abs(2 * t - 1)) * 7) / 7
    if c in (W_BODY_L, W_BODY_M, W_BODY_D):
        t0 = round((1 - abs(2 * (fi / n) - 1)) * 7) / 7
        return w_neon(PINK + (GREEN - PINK) * t0)[c]
    return w_neon(PINK + (GREEN - PINK) * tri).get(c)


def main_weezing() -> None:
    src = ROOT / "assets" / "pokemon" / "110"
    out = ROOT / "tools" / "out" / "weezing_toxico" / "toxico-aurora"
    out.mkdir(parents=True, exist_ok=True)
    for a in ANIMS:
        im = Image.open(src / f"{a}.png").convert("RGBA")
        fw, _fh, n = W_GEO[a]
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, al = px[x, y]
                if al == 0:
                    continue
                o = w_aurora((r, g, b), x % fw, y, x // fw, n)
                if o:
                    px[x, y] = (*o, al)
        im.save(out / f"{a}.png")
    fw, fh, n = W_GEO["Idle"]
    z = 4
    sheet = Image.new("RGBA", (fw * z * n, fh * z * 2), (34, 34, 44, 255))
    for r, p in enumerate([src / "s" / "Idle.png", out / "Idle.png"]):
        row = Image.open(p).convert("RGBA").crop((0, 0, fw * n, fh)).resize((fw * z * n, fh * z), Image.NEAREST)
        sheet.alpha_composite(row, (0, r * fh * z))
    sheet.save(out.parent / "contato.png")
    print("ok", out)


if __name__ == "__main__":
    main()
    main_weezing()
