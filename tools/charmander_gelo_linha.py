#!/usr/bin/env python3
"""Skins shiny de gelo para a linha do Charmander (4, 5, 6): as 3 finalistas
de tools/charmander_gelo_opcoes.py — Gelo Negro, Aurora Boreal e Gelo Rachado.

Cada pixel é classificado por região comparando a folha normal com a shiny
atual (par normal->shiny): contorno, corpo luz/meio/sombra, barriga, chama,
olho e, no Charizard, a membrana da asa. Cada ideia pinta as regiões com
texturas próprias (reflexo que varre, aurora que corre, rachaduras que pulsam).

  python3 tools/charmander_gelo_linha.py          # gera as prévias
  python3 tools/charmander_gelo_linha.py --apply  # copia gelo-aurora para assets/

Gera tools/out/charmander_gelo_linha/<id>/<dex>/<Anim>.png e contato.png.
Preview: tools/charmander-gelo-linha-preview.html
"""
from __future__ import annotations

import argparse
import colorsys
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out" / "charmander_gelo_linha"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]

# largura, altura, nº de fotogramas (js/data/sprites-meta.js)
GEO = {
    4: {"Idle": (32, 40, 4), "Walk": (32, 32, 4), "Attack": (64, 64, 11), "Shoot": (32, 40, 10),
        "Charge": (32, 40, 10), "Hurt": (48, 56, 2), "Faint": (32, 32, 4)},
    5: {"Idle": (32, 56, 6), "Walk": (24, 32, 4), "Attack": (72, 80, 14), "Shoot": (48, 48, 12),
        "Charge": (32, 48, 10), "Hurt": (48, 64, 2), "Faint": (40, 32, 4)},
    6: {"Idle": (40, 48, 4), "Walk": (40, 48, 4), "Attack": (80, 88, 14), "Shoot": (56, 56, 11),
        "Charge": (48, 48, 10), "Hurt": (64, 64, 2), "Faint": (48, 48, 4)},
    "6m": {"Idle": (48, 56, 4), "Walk": (48, 56, 4), "Attack": (88, 96, 14), "Shoot": (56, 64, 11),
           "Charge": (48, 56, 10), "Hurt": (64, 64, 2), "Faint": (64, 64, 2)},
}
SRCDIR = {4: "4", 5: "5", 6: "6", "6m": "6/mega"}

K, W_ = (0, 0, 0), (255, 255, 255)
# (cor normal, cor shiny atual) -> região. None no shiny = qualquer.
PAIRS = {
    4: {
        ((255, 135, 95), (245, 207, 130)): "BL", ((215, 63, 0), (233, 157, 71)): "BM",
        ((159, 0, 0), (205, 111, 5)): "BD", ((159, 0, 0), (245, 207, 130)): "BL",
        ((255, 247, 0), (255, 254, 206)): "YL", ((223, 183, 0), None): "YM", ((167, 111, 0), None): "YD",
        ((255, 247, 0), (255, 247, 0)): "F1", ((255, 135, 95), (255, 135, 95)): "F2",
        ((215, 63, 0), (215, 63, 0)): "F3", ((159, 0, 0), (159, 0, 0)): "F4",
        ((79, 95, 151), None): "ED", ((103, 135, 175), None): "EM", ((191, 207, 247), None): "EL",
    },
    5: {  # o Charmeleon só tem dois tons de corpo
        ((215, 63, 0), (247, 207, 123)): "BL", ((159, 0, 0), (203, 131, 46)): "BM",
        ((215, 63, 0), (203, 131, 46)): "BM",
        ((255, 231, 159), None): "YL", ((255, 135, 95), (245, 249, 205)): "YL",
        ((223, 175, 103), None): "YM", ((191, 119, 39), None): "YD",
        ((255, 247, 0), None): "F1", ((255, 135, 95), (255, 135, 95)): "F2",
        ((215, 63, 0), (215, 63, 0)): "F3", ((159, 0, 0), (215, 63, 0)): "F4", ((167, 111, 0), None): "F4",
        ((0, 103, 183), None): "ED", ((143, 223, 255), None): "EL",
    },
    6: {
        ((255, 135, 95), (127, 119, 135)): "BL", ((215, 63, 0), (95, 95, 103)): "BM",
        ((159, 0, 0), (71, 71, 79)): "BD",
        ((255, 247, 0), (240, 227, 186)): "YL", ((223, 183, 0), None): "YM", ((167, 111, 0), None): "YD",
        ((255, 247, 0), (255, 247, 0)): "F1", ((255, 135, 95), (207, 95, 15)): "F2",
        ((255, 135, 95), (255, 135, 95)): "F1", ((215, 63, 0), (207, 95, 15)): "F3",
        ((55, 63, 143), None): "WM", ((159, 0, 0), (151, 31, 55)): "WD", ((159, 0, 0), (175, 39, 79)): "WL",
        ((0, 0, 0), (98, 24, 32)): "WK",
        ((191, 207, 247), None): "EL",
    },
    "6m": {  # Mega Charizard X: corpo preto em 4 tons, azul = barriga + membrana da asa
        ((103, 103, 103), None): "BL", ((79, 79, 79), None): "BM", ((63, 63, 63), None): "BD",
        ((40, 40, 39), None): "BK",
        ((79, 111, 183), None): "WL", ((47, 87, 127), None): "WM", ((7, 55, 119), None): "WD",
        ((7, 39, 79), None): "WX", ((39, 95, 127), None): "HT",
        ((151, 231, 247), None): "F1", ((103, 191, 231), None): "F2", ((15, 135, 223), None): "F3",
        ((183, 0, 0), None): "ER",
    },
}
BODY = ("BL", "BM", "BD", "BK", "YL", "YM", "YD")
WING = ("WL", "WM", "WD", "WK", "WX", "HT")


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
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xFFFFFFFF
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def labels(dex, anim):
    src = ROOT / "assets" / "pokemon" / SRCDIR[dex]
    a = Image.open(src / f"{anim}.png").convert("RGBA")
    s = Image.open(src / "s" / f"{anim}.png").convert("RGBA")
    pa, ps = a.load(), s.load()
    W, H = a.size
    tab = PAIRS[dex]
    L = [[None] * W for _ in range(H)]
    unk = set()
    for y in range(H):
        for x in range(W):
            r, g, b, al = pa[x, y]
            if al == 0:
                continue
            c, cs = (r, g, b), ps[x, y][:3]
            k = tab.get((c, cs)) or tab.get((c, None))
            if k is None:
                k = "O" if c == K else ("W" if c == W_ else None)
            if k is None:
                unk.add((c, cs))
                k = "?"
            L[y][x] = k
    if unk:
        print("  sem região", dex, anim, sorted(unk)[:6])
    for y in range(H):  # contorno encostado na chama
        for x in range(W):
            if L[y][x] != "O":
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < W and 0 <= yy < H and (L[yy][xx] or "").startswith("F"):
                    L[y][x] = "OF"
                    break
    rim = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if L[y][x] in BODY:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if not (0 <= xx < W and 0 <= yy < H) or L[yy][xx] in (None, "O"):
                        rim[y][x] = True
                        break
    return a, L, rim


class Px:
    __slots__ = ("k", "x", "y", "u", "v", "lx", "ly", "fi", "n", "rim", "dex")


def build(fn, dex, anim):
    a, L, rim = labels(dex, anim)
    fw, fh, n = GEO[dex][anim]
    W, H = a.size
    box = {}
    for y in range(H):
        for x in range(W):
            k = L[y][x]
            if k and (k in BODY or k in WING or k == "O"):
                key = (x // fw, y // fh)
                b = box.get(key)
                if b is None:
                    box[key] = [x, y, x, y]
                else:
                    b[0], b[1], b[2], b[3] = min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y)
    out = a.copy()
    po, pa = out.load(), a.load()
    p = Px()
    p.dex = dex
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
            p.fi, p.n, p.rim = fi, n, rim[y][x]
            c = fn(p)
            if c:
                po[x, y] = (*c, pa[x, y][3])
    return out


# ---------------------------------------------------------------- Gelo Negro
# Gelo escuro e lustroso, borda com luz ciano, reflexo que varre o corpo na
# diagonal e chama prismática. Asa: gelo translúcido azul-petróleo com veios.
def v_negro(p):
    sweep = (p.fi / p.n) * 1.6 - 0.3
    d = abs((p.u + p.v) / 2 - sweep)
    if p.k in BODY:
        base = {"BL": hx("2a3550"), "BM": hx("1a2238"), "BD": hx("0e1324"),
                "YL": hx("4a6488"), "YM": hx("34486a"), "YD": hx("24324e")}[p.k]
        if p.dex == 5 and p.k == "BL":
            base = hx("222c44")
        if d < 0.04:
            return hx("bff4ff")
        if d < 0.09:
            return mix(base, hx("5ad8ff"), 0.5)
        if p.rim and p.k in ("BL", "YL"):
            return hx("4fc8f0") if p.u > 0.5 or p.v < 0.3 else hx("2e7cb0")
        if p.rim and h2(p.lx, p.ly, p.fi) > 0.95:
            return hx("ffffff")
        return base
    if p.k in WING:
        base = {"WL": hx("5fb8d8"), "WM": hx("1f5a78"), "WD": hx("143e58"), "WK": hx("0a1a2c")}[p.k]
        if p.k == "WM" and (p.lx + p.ly * 2) % 9 == 0:   # veios de gelo
            base = hx("3f8fb4")
        if d < 0.05 and p.k != "WK":
            return mix(base, hx("dffaff"), 0.7)
        return base
    if p.k.startswith("F"):
        hue = [190, 280, 320, 160, 210][int(h2(p.x // 2, p.y // 2, p.fi // 2) * 5)]
        s, v = {"F1": (0.1, 1.0), "F2": (0.5, 1.0), "F3": (0.8, 0.95), "F4": (0.9, 0.7)}[p.k]
        return hsv(hue, s, v)
    return {"O": hx("04060c"), "OF": hx("3a5a8c"),
            "ED": hx("2f9ad0"), "EM": hx("2f9ad0"), "EL": hx("5ad8ff")}.get(p.k)


# ---------------------------------------------------------------- Aurora Boreal
# Corpo azul-noite; a chama é uma aurora verde -> ciano -> violeta que corre com
# o quadro e o brilho do corpo pega o tom. No Charizard a asa inteira é aurora.
def aurora_h(t):
    t = round((1 - abs(2 * (t % 1.0) - 1)) * 7) / 7
    return 150 + (285 - 150) * t


def v_aurora(p):
    hb = aurora_h(p.fi / p.n / 2)
    if p.k.startswith("F") or p.k == "OF":
        h = aurora_h(p.x * 0.06 + p.y * 0.05 + p.fi / p.n)
        return {"F1": hsv(h, 0.15, 1.0), "F2": hsv(h, 0.7, 1.0), "F3": hsv(h, 0.95, 0.85),
                "F4": hsv(h, 1.0, 0.55), "OF": hsv(h, 1.0, 0.4)}[p.k]
    if p.k in WING:
        if p.k == "WK":
            return hx("070a1c")
        h = aurora_h(p.u * 0.9 - p.v * 0.5 + p.fi / p.n)   # cortinas que andam pela asa
        sv = {"WL": (0.35, 1.0), "WM": (0.75, 0.8), "WD": (0.9, 0.5)}[p.k]
        if p.k == "WM" and ((p.lx // 2 + p.fi) % 4 == 0):    # faixas verticais da cortina
            sv = (0.5, 0.95)
        return hsv(h, *sv)
    m = {"BL": mix(hx("2c4a8c"), hsv(hb, 0.8, 0.9), 0.22), "BM": hx("1c2c63"), "BD": hx("111a40"),
         "YL": hx("cfe8ff"), "YM": hx("8cb2e6"), "YD": hx("5a77b8"),
         "O": hx("070a1c"), "ED": hx("3fc0a8"), "EM": hx("3fc0a8"), "EL": hx("6ef0d0")}
    if p.dex == 5 and p.k == "BL":
        return mix(hx("24407c"), hsv(hb, 0.8, 0.9), 0.2)
    return m.get(p.k)


def v_aurora_mega(p):
    """Mega Charizard X: preto vira azul-noite, todo o azul (barriga, pescoço,
    membrana da asa) vira cortina de aurora e as chamas azuis viram aurora viva."""
    hb = aurora_h(p.fi / p.n / 2)
    if p.k.startswith("F") or p.k == "OF":
        h = aurora_h(p.x * 0.05 + p.y * 0.04 + p.fi / p.n)
        return {"F1": hsv(h, 0.15, 1.0), "F2": hsv(h, 0.6, 1.0), "F3": hsv(h, 0.95, 0.9),
                "OF": hsv(h, 1.0, 0.42)}[p.k]
    if p.k in WING:
        h = aurora_h(p.u * 0.9 - p.v * 0.5 + p.fi / p.n)
        sv = {"WL": (0.35, 1.0), "WM": (0.75, 0.78), "WD": (0.9, 0.52), "WX": (0.95, 0.34),
              "HT": (0.5, 1.0)}[p.k]
        if p.k == "WM" and ((p.lx // 2 + p.fi) % 4 == 0):
            sv = (0.5, 0.95)
        return hsv(h, *sv)
    return {"BL": mix(hx("34569a"), hsv(hb, 0.8, 0.9), 0.22), "BM": hx("23397a"), "BD": hx("1a2a5e"),
            "BK": hx("111a40"), "O": hx("070a1c"), "ER": hx("6ef0d0")}.get(p.k)


# ---------------------------------------------------------------- Gelo Rachado
# Azul-gelo com rachaduras de energia ciano que pulsam; chama azul profunda.
# Asa: placa de gelo clara, também rachada.
def voronoi_edge(x, y, cell=7, seed=11):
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
    glow = abs(((p.fi / p.n) * 2) % 2 - 1)
    crack = mix(hx("22b8f0"), hx("b8f6ff"), glow)
    cell = 7 if p.dex == 4 else 10
    thin = 0.9 if p.dex == 4 else 0.7
    if p.k in ("BL", "BM", "BD"):
        c = {"BL": hx("6a8fc8"), "BM": hx("44649e"), "BD": hx("2a3f72")}[p.k]
        if voronoi_edge(p.lx, p.ly, cell) < thin:
            return crack
        return c
    if p.k in WING:
        c = {"WL": hx("d6eeff"), "WM": hx("8cbce6"), "WD": hx("5a86c0"), "WK": hx("0e1d44")}[p.k]
        if p.k in ("WM", "WD") and voronoi_edge(p.lx, p.ly, cell, 23) < thin:
            return crack
        return c
    return {"YL": hx("f2fbff"), "YM": hx("cfe6f6"), "YD": hx("97badc"),
            "F1": hx("bff4ff"), "F2": hx("3aa8ff"), "F3": hx("1a5ee0"), "F4": hx("0d2c90"),
            "O": hx("0e1d44"), "OF": hx("1d4ed0"),
            "ED": hx("1f4f9a"), "EM": hx("3d7cc4"), "EL": hx("d8f6ff")}.get(p.k)


VARIANTS = [
    ("gelo-negro", "Gelo Negro", "gelo escuro lustroso, borda ciano, reflexo que varre, chama prismática; asa de gelo translúcido", v_negro),
    ("gelo-aurora", "Aurora Boreal", "azul-noite, chama aurora verde → ciano → violeta; no Charizard a asa inteira é aurora", v_aurora),
    ("gelo-rachado", "Gelo Rachado", "rachaduras de energia ciano que pulsam, chama azul profunda; asa de placa de gelo rachada", v_rachado),
]
DEXES = [(4, "Charmander"), (5, "Charmeleon"), (6, "Charizard")]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for vid, _n, _d, fn in VARIANTS:
        for dex, _ in DEXES:
            d = OUT / vid / str(dex)
            d.mkdir(parents=True, exist_ok=True)
            for a in ANIMS:
                build(fn, dex, a).save(d / f"{a}.png")
    d = OUT / "gelo-aurora" / "6-mega"
    d.mkdir(parents=True, exist_ok=True)
    for a in ANIMS:
        build(v_aurora_mega, "6m", a).save(d / f"{a}.png")
    (OUT / "variants.json").write_text(json.dumps(
        [{"id": v[0], "name": v[1], "desc": v[2]} for v in VARIANTS], ensure_ascii=False), encoding="utf-8")
    # contato: Idle quadro 0, direção de frente e de lado; linhas = ideias, colunas = evolução
    z = 4
    cw, ch = 48 * z, 56 * z
    rows = [("normal", None)] + [(v[0], v) for v in VARIANTS]
    sheet = Image.new("RGBA", (cw * 6, ch * len(rows)), (34, 38, 52, 255))
    for r, (vid, _v) in enumerate(rows):
        for c, (dex, _) in enumerate(DEXES):
            fw, fh, _n = GEO[dex]["Idle"]
            pth = (ROOT / "assets" / "pokemon" / str(dex) / "Idle.png") if vid == "normal" else OUT / vid / str(dex) / "Idle.png"
            im = Image.open(pth).convert("RGBA")
            for j, dr in enumerate((0, 2)):
                cell = im.crop((0, dr * fh, fw, dr * fh + fh)).resize((fw * z, fh * z), Image.NEAREST)
                sheet.alpha_composite(cell, ((c * 2 + j) * cw + (cw - fw * z) // 2, r * ch + ch - fh * z))
    sheet.save(OUT / "contato.png")
    print("ok", OUT)


def to_paletted(im):
    """RGBA -> PNG paletado com o índice 0 transparente (como os assets do jogo)."""
    im = im.convert("RGBA")
    px = im.load()
    colors = set()
    for y in range(im.height):
        for x in range(im.width):
            c = px[x, y]
            colors.add(c if c[3] else (0, 0, 0, 0))
    ordered = [(0, 0, 0, 0)] + sorted(c for c in colors if c[3])
    if len(ordered) > 256:
        raise SystemExit(f"paleta {len(ordered)} > 256")
    if any(c[3] != 255 for c in ordered[1:]):
        raise SystemExit("alfa parcial: o PNG paletado só guarda transparente ou opaco")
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
            c = px[x, y]
            dst[x, y] = index[c if c[3] else (0, 0, 0, 0)]
    out.info["transparency"] = 0
    return out


def apply_sheets():
    """gelo-aurora -> assets/pokemon/{4,5,6}/gelo-aurora/s/ e o Mega X -> 6/gelo-aurora/mega/s/."""
    pokemon = ROOT / "assets" / "pokemon"
    jobs = [(OUT / "gelo-aurora" / str(d), pokemon / str(d) / "gelo-aurora" / "s", pokemon / str(d) / "s")
            for d in (4, 5, 6)]
    jobs.append((OUT / "gelo-aurora" / "6-mega", pokemon / "6" / "gelo-aurora" / "mega" / "s",
                 pokemon / "6" / "mega" / "s"))
    for src_dir, dest, base in jobs:
        dest.mkdir(parents=True, exist_ok=True)
        for a in ANIMS:
            src = Image.open(src_dir / f"{a}.png")
            expect = Image.open(base / f"{a}.png").size
            if src.size != expect:
                raise SystemExit(f"{src_dir.name}/{a} {src.size} != {expect} (folha base)")
            out = dest / f"{a}.png"
            to_paletted(src).save(out, optimize=True)
            got = Image.open(out)
            if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
                raise SystemExit(f"saiu {out} {got.size} {got.mode} {got.info.get('transparency')}")
        print("ok", dest.relative_to(ROOT))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true",
                    help="copiar gelo-aurora para assets/pokemon/{4,5,6}/gelo-aurora/ (gera antes, se faltar)")
    if ap.parse_args().apply:
        if not (OUT / "gelo-aurora" / "6-mega" / "Faint.png").exists():
            main()
        apply_sheets()
    else:
        main()
