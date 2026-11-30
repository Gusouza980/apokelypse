#!/usr/bin/env python3
"""Dez ideias de skin shiny "Gelo" para o Charmander (evento semanal).

Não é recolor chapado: cada pixel é classificado por região (contorno, corpo
luz/meio/sombra, barriga, chama da cauda, olho) comparando a folha normal com a
shiny atual — onde a shiny mantém o laranja é chama, o resto é corpo. Com isso
cada ideia pinta texturas próprias (facetas, rachaduras, geada, brilho que
varre, aurora que corre com o quadro, contorno que brilha em volta da chama).

  python3 tools/charmander_gelo_opcoes.py

Gera tools/out/charmander_gelo/<id>/<Anim>.png (mesma geometria do sprite base)
e tools/out/charmander_gelo/contato.png. Preview: tools/charmander-gelo-preview.html
"""
from __future__ import annotations

import colorsys
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "pokemon" / "4"
OUT = ROOT / "tools" / "out" / "charmander_gelo"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]
# largura, altura, nº de fotogramas (js/data/sprites-meta.js, dex 4)
GEO = {"Idle": (32, 40, 4), "Walk": (32, 32, 4), "Attack": (64, 64, 11), "Shoot": (32, 40, 10),
       "Charge": (32, 40, 10), "Hurt": (48, 56, 2), "Faint": (32, 32, 4)}

# ---- cores da folha normal ----
OUTL = (0, 0, 0)
ORA_L, ORA_M, ORA_D = (255, 135, 95), (215, 63, 0), (159, 0, 0)
YEL_B, YEL_M, YEL_D = (255, 247, 0), (223, 183, 0), (167, 111, 0)
EYE = {(79, 95, 151), (191, 207, 247), (103, 135, 175)}
WHITE = (255, 255, 255)


def hsv(h, s, v):
    r, g, b = colorsys.hsv_to_rgb((h % 360) / 360.0, max(0, min(1, s)), max(0, min(1, v)))
    return (round(r * 255), round(g * 255), round(b * 255))


def hx(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, k):
    k = max(0.0, min(1.0, k))
    return tuple(round(a[i] * (1 - k) + b[i] * k) for i in range(3))


def h2(x, y, s=0):
    """hash inteiro estável 0..1"""
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def dith(k, x, y):
    """True se o degrau k (0..1) acende este pixel (dither ordenado 4x4)."""
    return k * 16 > BAYER[y % 4][x % 4] + 0.5


# ---- classificação por região ----
def labels(anim):
    a = Image.open(SRC / f"{anim}.png").convert("RGBA")
    s = Image.open(SRC / "s" / f"{anim}.png").convert("RGBA")
    pa, ps = a.load(), s.load()
    W, H = a.size
    L = [[None] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            r, g, b, al = pa[x, y]
            if al == 0:
                continue
            c = (r, g, b)
            same = ps[x, y][:3] == c
            if c == OUTL:
                k = "O"
            elif c in EYE:
                k = "E"
            elif c == WHITE:
                k = "W"
            elif c == ORA_L:
                k = "F2" if same else "BL"
            elif c == ORA_M:
                k = "F3" if same else "BM"
            elif c == ORA_D:
                k = "F4" if same else "BD"
            elif c == YEL_B:
                k = "F1" if same else "YL"
            elif c == YEL_M:
                k = "YM"
            elif c == YEL_D:
                k = "YD"
            else:
                k = "?"
            L[y][x] = k
    # contorno que encosta na chama vira "OF" (brilho em volta da chama)
    for y in range(H):
        for x in range(W):
            if L[y][x] != "O":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < W and 0 <= yy < H and (L[yy][xx] or "").startswith("F"):
                    L[y][x] = "OF"
                    break
    # borda: corpo encostado no contorno
    rim = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if L[y][x] in ("BL", "BM", "BD", "YL", "YM", "YD"):
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if not (0 <= xx < W and 0 <= yy < H) or L[yy][xx] in (None, "O"):
                        rim[y][x] = True
                        break
    return a, L, rim


class Px:
    """Contexto de um pixel: região, coordenadas locais ao corpo, quadro, borda."""
    __slots__ = ("k", "x", "y", "u", "v", "lx", "ly", "fi", "n", "row", "rim", "fw", "fh")


def build(fn, anim):
    a, L, rim = labels(anim)
    fw, fh, n = GEO[anim]
    W, H = a.size
    # caixa do corpo (sem chama) por quadro, para texturas que andam com o corpo
    box = {}
    for y in range(H):
        for x in range(W):
            k = L[y][x]
            if k and not k.startswith("F") and k != "OF":
                key = (x // fw, y // fh)
                b = box.get(key)
                if b is None:
                    box[key] = [x, y, x, y]
                else:
                    b[0], b[1], b[2], b[3] = min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y)
    out = a.copy()
    po, pa = out.load(), a.load()
    p = Px()
    for y in range(H):
        for x in range(W):
            k = L[y][x]
            if k is None:
                continue
            fi, row = x // fw, y // fh
            b = box.get((fi, row), [fi * fw, row * fh, fi * fw + fw - 1, row * fh + fh - 1])
            p.k, p.x, p.y = k, x % fw, y % fh
            p.lx, p.ly = x - b[0], y - b[1]
            p.u = (x - b[0]) / max(1, b[2] - b[0])
            p.v = (y - b[1]) / max(1, b[3] - b[1])
            p.fi, p.n, p.row, p.rim, p.fw, p.fh = fi, n, row, rim[y][x], fw, fh
            c = fn(p)
            if c:
                po[x, y] = (*c, pa[x, y][3])
    return out


# ---- paletas base reutilizáveis ----
def ramp(L, M, D):
    return {"BL": L, "BM": M, "BD": D}


def std(body, belly, flame, outline=None, oflame=None, eye=None):
    """Mapa simples região -> cor."""
    m = {}
    m.update({"BL": body[0], "BM": body[1], "BD": body[2]})
    m.update({"YL": belly[0], "YM": belly[1], "YD": belly[2]})
    m.update({"F1": flame[0], "F2": flame[1], "F3": flame[2], "F4": flame[3]})
    if outline:
        m["O"] = outline
        m["OF"] = oflame or outline
    elif oflame:
        m["OF"] = oflame
    if eye:
        m.update(eye)
    return m


NAVY = hx("10183a")
EYE_ICE = {(79, 95, 151): hx("1f4f9a"), (191, 207, 247): hx("d8f6ff"), (103, 135, 175): hx("3d7cc4")}


# 1 — Chama Glacial: o clássico bem feito. Azul-gelo, barriga de neve,
#     chama que vira fogo frio ciano com núcleo branco e halo no contorno.
def v_glacial(p):
    m = std((hx("a8dcff"), hx("5ea2e6"), hx("2e5cb0")),
            (hx("f4fbff"), hx("c8e3f6"), hx("8fb4dc")),
            (hx("ffffff"), hx("8ff0ff"), hx("2fb4f0"), hx("1868c8")),
            outline=NAVY, oflame=hx("1a7fd0"), eye=EYE_ICE)
    if p.k == "BL" and p.rim and p.v < 0.5:  # luz fria no topo da cabeça
        return hx("e2f5ff")
    return m.get(p.k)


# 2 — Cristal: corpo em facetas diagonais (como gelo lapidado), quinas brancas
#     e a chama vira um cristal de gelo (sem contorno escuro, só azul claro).
def v_cristal(p):
    pal = [hx("d6f6ff"), hx("9fe2f6"), hx("6cc2e8"), hx("3f8fcf"), hx("2a5fa8")]
    base = {"BL": 1, "BM": 2, "BD": 3, "YL": 0, "YM": 1, "YD": 2}
    if p.k in base:
        i = base[p.k]
        band = ((p.lx + p.ly) // 4) % 3          # facetas em diagonal
        if band == 0:
            i = max(0, i - 1)
        elif band == 2:
            i = min(4, i + 1)
        if p.rim and p.k in ("BL", "YL"):
            i = 0
        return pal[i]
    m = {"F1": hx("ffffff"), "F2": hx("e4fbff"), "F3": hx("a4e8ff"), "F4": hx("5cb6ec"),
         "O": hx("17306a"), "OF": hx("4d9fe0")}
    m.update(EYE_ICE)
    return m.get(p.k)


# 3 — Aurora: corpo azul-noite profundo e a chama é uma aurora boreal que
#     corre verde -> ciano -> violeta com o quadro; o brilho do corpo pega o tom.
def v_aurora(p):
    t0 = round((1 - abs(2 * (p.fi / p.n) - 1)) * 6) / 6
    hb = 150 + (285 - 150) * t0
    if p.k.startswith("F") or p.k == "OF":
        t = (p.x * 0.06 + p.y * 0.05 + p.fi / p.n) % 1.0
        t = round((1 - abs(2 * t - 1)) * 7) / 7
        h = 150 + (285 - 150) * t
        return {"F1": hsv(h, 0.15, 1.0), "F2": hsv(h, 0.7, 1.0), "F3": hsv(h, 0.95, 0.85),
                "F4": hsv(h, 1.0, 0.55), "OF": hsv(h, 1.0, 0.4)}[p.k]
    m = std((mix(hx("2c4a8c"), hsv(hb, 0.8, 0.9), 0.22), hx("1c2c63"), hx("111a40")),
            (hx("cfe8ff"), hx("8cb2e6"), hx("5a77b8")),
            (0, 0, 0, 0), outline=hx("070a1c"),
            eye={(79, 95, 151): hx("6ef0d0"), (191, 207, 247): hx("e8fffb"), (103, 135, 175): hx("3fc0a8")})
    return m.get(p.k)


# 4 — Geada: azul profundo em cima e geada branca subindo dos pés em
#     pontas irregulares (como vidro congelado), com cristais soltos acima.
def v_geada(p):
    if p.k in ("BL", "BM", "BD"):
        deep = {"BL": hx("4f8fe0"), "BM": hx("2c5fb8"), "BD": hx("1a3a80")}[p.k]
        frost = {"BL": hx("ffffff"), "BM": hx("cfe8fa"), "BD": hx("8fb6e0")}[p.k]
        col = p.lx // 2
        line = 0.62 - 0.22 * h2(col, 0, 5) - (0.1 if col % 2 else 0)   # pontas
        if p.v > line:
            return frost
        if p.v > line - 0.08 and dith(0.5, p.lx, p.ly):
            return frost
        if h2(p.lx, p.ly, 7) > 0.95 and p.k == "BL":
            return hx("dff2ff")
        return deep
    m = std((0, 0, 0), (hx("ffffff"), hx("d8ecfa"), hx("9fbfe0")),
            (hx("ffffff"), hx("d4f4ff"), hx("7fd0f6"), hx("3a8ad6")),
            outline=hx("0c1a40"), oflame=hx("5aa8e8"), eye=EYE_ICE)
    return m.get(p.k)


# 5 — Noite Polar: índigo escuro com flocos de neve que piscam no corpo,
#     barriga lavanda-gelo e chama prateada.
def v_noite(p):
    if p.k in ("BL", "BM", "BD"):
        c = {"BL": hx("5562b4"), "BM": hx("343b86"), "BD": hx("1e2156")}[p.k]
        hv = h2(p.lx, p.ly, 3)
        if hv > 0.9:
            ph = (p.fi + int(hv * 97)) % 4
            if ph == 0:
                return hx("ffffff")
            if ph == 1:
                return hx("b7c6ff")
        return c
    m = std((0, 0, 0), (hx("e6e2ff"), hx("b4b2ee"), hx("7f7cc8")),
            (hx("ffffff"), hx("dfe8ff"), hx("9fb2f0"), hx("5a64c4")),
            outline=hx("0a0b24"), oflame=hx("6c7ce0"),
            eye={(79, 95, 151): hx("8fa0ff"), (191, 207, 247): hx("ffffff"), (103, 135, 175): hx("6170e0")})
    return m.get(p.k)


# 6 — Neve Polar: branco de neve com sombras azuladas e contorno azul-marinho
#     suave; a chama é um gelo azul vivo, contraste forte com o corpo claro.
def v_polar(p):
    m = std((hx("ffffff"), hx("d2e4f4"), hx("98b4d6")),
            (hx("cdf4ff"), hx("94dcf4"), hx("5eaedc")),
            (hx("e8ffff"), hx("5ad8ff"), hx("1c8fe8"), hx("0e4fb0")),
            outline=hx("23356e"), oflame=hx("0e5cc4"),
            eye={(79, 95, 151): hx("1a3c86"), (191, 207, 247): hx("bfe8ff"), (103, 135, 175): hx("2f63b4")})
    return m.get(p.k)


# 7 — Iceberg: topo da cabeça com capa de neve que desce em dither até um
#     corpo turquesa; a chama congela num cristal verde-água.
def v_iceberg(p):
    if p.k in ("BL", "BM", "BD"):
        snow = {"BL": hx("ffffff"), "BM": hx("d6eef6"), "BD": hx("9cc6da")}[p.k]
        sea = {"BL": hx("6fe0dc"), "BM": hx("23a6b4"), "BD": hx("13667e")}[p.k]
        col = p.lx // 2
        line = 0.26 + 0.16 * h2(col, 1, 9)  # borda da neve escorre irregular
        if p.v < line:
            return snow
        if p.v < line + 0.06 and dith(0.5, p.lx, p.ly):
            return snow
        return sea
    m = std((0, 0, 0), (hx("e6fffb"), hx("aef0ea"), hx("6cc6c6")),
            (hx("ffffff"), hx("b8fff2"), hx("4cdcd0"), hx("1a8c96")),
            outline=hx("0c2c3a"), oflame=hx("2aa6a8"),
            eye={(79, 95, 151): hx("0f5a6a"), (191, 207, 247): hx("d8fffa"), (103, 135, 175): hx("23909c")})
    return m.get(p.k)


# 8 — Fogo-Frio Violeta: lavanda gelada, chama violeta -> rosa com núcleo
#     branco que pulsa, contorno da chama acende em magenta.
def v_violeta(p):
    pulse = (p.fi % 2 == 0)
    m = std((hx("d8ccff"), hx("a08ee8"), hx("6a56bc")),
            (hx("f6f2ff"), hx("d4ccf2"), hx("a69ad6")),
            (hx("ffffff") if pulse else hx("ffe6ff"), hx("ff9cf0"), hx("c04ee8"), hx("6a24b4")),
            outline=hx("1c1240"), oflame=hx("b02cc8") if pulse else hx("7a1ea0"),
            eye={(79, 95, 151): hx("7c3cd0"), (191, 207, 247): hx("f2e0ff"), (103, 135, 175): hx("a46ae6")})
    return m.get(p.k)


# 9 — Gelo Negro: corpo de gelo escuro e lustroso, borda com luz ciano, um
#     reflexo que varre o corpo na diagonal e chama prismática (cada faísca de uma cor).
def v_negro(p):
    if p.k in ("BL", "BM", "BD", "YL", "YM", "YD"):
        base = {"BL": hx("2a3550"), "BM": hx("1a2238"), "BD": hx("0e1324"),
                "YL": hx("4a6488"), "YM": hx("34486a"), "YD": hx("24324e")}[p.k]
        sweep = (p.fi / p.n) * 1.6 - 0.3      # faixa de luz anda pelo corpo
        d = abs((p.u + p.v) / 2 - sweep)
        if d < 0.04:
            return hx("bff4ff")
        if d < 0.09:
            return mix(base, hx("5ad8ff"), 0.5)
        if p.rim and p.k in ("BL", "YL"):
            return hx("4fc8f0") if p.u > 0.5 or p.v < 0.3 else hx("2e7cb0")
        if p.rim and h2(p.lx, p.ly, p.fi) > 0.95:
            return hx("ffffff")
        return base
    if p.k in ("F1", "F2", "F3", "F4"):
        hue = [190, 280, 320, 160, 210][int(h2(p.x // 2, p.y // 2, p.fi // 2) * 5)]
        s, v = {"F1": (0.1, 1.0), "F2": (0.5, 1.0), "F3": (0.8, 0.95), "F4": (0.9, 0.7)}[p.k]
        return hsv(hue, s, v)
    m = {"O": hx("04060c"), "OF": hx("3a5a8c")}
    m.update({(79, 95, 151): hx("5ad8ff"), (191, 207, 247): hx("ffffff"), (103, 135, 175): hx("2f9ad0")})
    return m.get(p.k)


# 10 — Gelo Rachado: azul-pálido com rachaduras que brilham ciano e pulsam,
#      como se houvesse energia gelada por dentro; chama azul profunda.
def voronoi_edge(x, y, cell=6, seed=11):
    cx, cy = x // cell, y // cell
    d1 = d2 = 1e9
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            gx, gy = cx + ox, cy + oy
            px = gx * cell + h2(gx, gy, seed) * cell
            py = gy * cell + h2(gx, gy, seed + 1) * cell
            d = (px - x) ** 2 + (py - y) ** 2
            if d < d1:
                d1, d2 = d, d1
            elif d < d2:
                d2 = d
    return d2 ** 0.5 - d1 ** 0.5


def v_rachado(p):
    if p.k in ("BL", "BM", "BD"):
        c = {"BL": hx("6a8fc8"), "BM": hx("44649e"), "BD": hx("2a3f72")}[p.k]
        if voronoi_edge(p.lx, p.ly, cell=7) < 1.0:
            glow = abs(((p.fi / p.n) * 2) % 2 - 1)
            return mix(hx("38d8ff"), hx("e8ffff"), glow)
        return c
    m = std((0, 0, 0), (hx("f2fbff"), hx("cfe6f6"), hx("97badc")),
            (hx("bff4ff"), hx("3aa8ff"), hx("1a5ee0"), hx("0d2c90")),
            outline=hx("0e1d44"), oflame=hx("1d4ed0"), eye=EYE_ICE)
    return m.get(p.k)


VARIANTS = [
    ("gelo-glacial", "Chama Glacial", "azul-gelo, barriga de neve, fogo frio ciano com halo", v_glacial),
    ("gelo-cristal", "Cristal", "corpo em facetas lapidadas, cauda vira cristal de gelo", v_cristal),
    ("gelo-aurora", "Aurora Boreal", "azul-noite, chama aurora verde → ciano → violeta que corre", v_aurora),
    ("gelo-geada", "Geada", "azul profundo com geada subindo dos pés em pontas", v_geada),
    ("gelo-noite", "Noite Polar", "índigo com flocos de neve que piscam, chama prateada", v_noite),
    ("gelo-polar", "Neve Polar", "branco de neve, contorno marinho, chama azul viva", v_polar),
    ("gelo-iceberg", "Iceberg", "capa de neve na cabeça descendo até turquesa", v_iceberg),
    ("gelo-violeta", "Fogo-Frio Violeta", "lavanda gelada, chama violeta/rosa que pulsa", v_violeta),
    ("gelo-negro", "Gelo Negro", "gelo escuro lustroso, borda ciano, reflexo que varre, chama prismática", v_negro),
    ("gelo-rachado", "Gelo Rachado", "rachaduras de energia ciano que pulsam, chama azul profunda", v_rachado),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for vid, _name, _d, fn in VARIANTS:
        d = OUT / vid
        d.mkdir(exist_ok=True)
        for a in ANIMS:
            build(fn, a).save(d / f"{a}.png")
    (OUT / "variants.json").write_text(json.dumps(
        [{"id": v[0], "name": v[1], "desc": v[2]} for v in VARIANTS], ensure_ascii=False), encoding="utf-8")
    # folha de contato: Idle quadro 0, 8 direções, original + shiny + 10 ideias
    z = 4
    fw, fh, _n = GEO["Idle"]
    rows = [SRC / "Idle.png", SRC / "s" / "Idle.png"] + [OUT / v[0] / "Idle.png" for v in VARIANTS]
    sheet = Image.new("RGBA", (fw * z * 8, fh * z * len(rows)), (34, 38, 52, 255))
    for r, pth in enumerate(rows):
        im = Image.open(pth).convert("RGBA")
        for d in range(8):
            cell = im.crop((0, d * fh, fw, d * fh + fh)).resize((fw * z, fh * z), Image.NEAREST)
            sheet.alpha_composite(cell, (d * fw * z, r * fh * z))
    sheet.save(OUT / "contato.png")
    print("ok", OUT)


if __name__ == "__main__":
    main()
