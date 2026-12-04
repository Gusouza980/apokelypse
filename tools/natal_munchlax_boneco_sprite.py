#!/usr/bin/env python3
"""Skin natalina "Boneco de Neve" do Munchlax (dex 446).

Gera as 7 animações (Idle, Walk, Attack, Shoot, Charge, Hurt, Faint), normal e
shiny, com a mesma geometria das folhas originais (G.SPRITE_META[446]).
O quadro 0 do Idle de frente é o aprovado em tools/natal_ideias_sprite.py
(build_munchlax): esta receita é a mesma, generalizada para todos os quadros.

  python3 tools/natal_munchlax_boneco_sprite.py            # gera em tools/out/natal-munchlax-boneco/
  python3 tools/natal_munchlax_boneco_sprite.py --apply    # + grava em assets/pokemon/446/boneco-de-neve/ (+ s/)
  python3 tools/natal_munchlax_boneco_sprite.py --check    # + folhas ampliadas em .../_check/ e relatório de âncoras

Shiny: a folha shiny original é a mesma arte com outra paleta (troca de cor
1:1, mesma máscara), então, como no Pão de Mel, a shiny da skin sai com a MESMA
arte da normal (as faíscas de shiny do jogo continuam por cima).

Como funciona
-------------
1. Recolor por papel (corpo branco-azulado, creme vira neve, pés azulados,
   olhos/dentes viram carvão, boca aberta vira carvão).
2. Âncora da cabeça por quadro: o molde das orelhas (linhas do topo até a aba)
   do Idle 0 de cada direção é procurado no quadro (máscara + contorno). Dá a
   linha da aba (yb) e o centro (xc). Quadros em que a cabeça gira (Hurt,
   Faint, Shoot erguendo a cabeça) têm âncora à mão em MANUAL.
3. Tudo da cabeça acima da aba é apagado (as orelhas ficam sob a cartola), a
   cartola é carimbada (copa 9 px, aba 15 px, contorno embaixo) e a testa
   ganha a sombra da aba.
4. Cachecol: faixa listrada de 2 px no pescoço (yb+11), pontas subindo,
   pintada só por dentro do contorno; ponta pendurada e botão de carvão de
   frente; sem rosto de costas (as costas não têm olho nem boca no original).
5. Faint: a cartola cai da cabeça e fica no chão ao lado (quadros 2 e 3).
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEX = 446
SKIN_ID = "boneco-de-neve"
SRC = ROOT / "assets" / "pokemon" / str(DEX)
OUT = ROOT / "tools" / "out" / "natal-munchlax-boneco"
CHECK = OUT / "_check"

# G.SPRITE_META[446].a (js/data/sprites-meta.js): w, h, n
ANIMS = {
    "Idle": (24, 40, 4), "Walk": (24, 40, 4), "Attack": (64, 80, 13), "Shoot": (32, 48, 12),
    "Charge": (24, 40, 10), "Hurt": (40, 56, 2), "Faint": (40, 40, 4),
}

K = (0, 0, 0)
CLEAR = (0, 0, 0, 0)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# Papéis do Munchlax original
M_E, M_A, M_B = (127, 167, 167), (95, 127, 119), (79, 143, 143)
M_C, M_D = (63, 95, 103), (39, 71, 79)
M_F, M_G = (191, 215, 215), (255, 255, 255)
M_K, M_I, M_J, M_H = (247, 239, 159), (239, 199, 87), (191, 143, 87), (143, 103, 31)
M_R1, M_R2, M_R3 = (167, 0, 0), (215, 47, 7), (255, 87, 15)   # boca aberta
BODY = {M_E: "#f4f8ff", M_A: "#e4eef8", M_B: "#d0dff0", M_C: "#b4c8e4", M_D: "#8ca0c4"}
CREAM = {M_K: "#ffffff", M_I: "#f4f8ff", M_J: "#dce8f8", M_H: "#b4c8e4"}
FEET = {M_K: "#ffffff", M_I: "#a8bcd8", M_J: "#a8bcd8", M_H: "#8ca0c4", M_G: "#ffffff", M_F: "#dce8f8"}
MOUTH = {M_R1: "#2c2830", M_R2: "#3c3844", M_R3: "#585868"}
COAL, COAL_HI = rgb("#2c2830"), rgb("#585868")
ORIG = set(BODY) | set(CREAM) | {M_F, M_G} | set(MOUTH)

RED = ["#e8343c", "#b81c34", "#7c1028"]
PINE = ["#4cac54", "#2c7c40", "#1c5434"]
HAT = {"a": "#585868", "b": "#3c3844", "c": "#22222c", "r": RED[0], "s": RED[1]}
CROWN = ["abbbbbbbc", "abbbbbbbc", "rrrrrrrrs", "sssssssss", "abbbbbbbc"]
BRIM = ["abbbbbbbbbbbbbc", "ccccccccccccccc"]

# Âncora no Idle 0 de cada direção: aba na linha 7, centro da cabeça.
YB0 = 7
XC0 = {0: 12, 1: 13, 2: 12, 3: 13, 4: 12, 5: 11, 6: 12, 7: 11}
FRONT = {0, 1, 7}          # de frente / diagonal de frente: rosto, botão, ponta do cachecol
BACK = {3, 4, 5}           # de costas: sem rosto
FACING = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -1, 6: -1, 7: -1}

# Cachecol por vista: (início, fim) em relação a xc e se as pontas sobem.
# De perfil as pontas não sobem (a da frente cairia no queixo).
SCARF = {0: (-5, 5, True), 1: (-5, 5, True), 7: (-5, 5, True), 4: (-5, 5, True),
         3: (-5, 5, True), 5: (-5, 5, True), 2: (-5, 4, False), 6: (-4, 5, False)}

# Correções à mão da âncora detectada: (anim, dir) -> {quadros: (dyb, dxc, dys)}.
# dys mexe só no cachecol (yb + 11 + dys). Shoot 1..4: cabeça erguida, o
# molde das orelhas casa mal (marcado nas folhas ASCII: base das orelhas e
# centro da cabeça; o pescoço fica mais perto da aba).
SHOOT_UP = range(1, 5)
DELTA = {
    ("Shoot", 0): {c: (0, 0, -1) for c in SHOOT_UP},
    ("Shoot", 1): {c: (-1, 2, 0) for c in SHOOT_UP},
    ("Shoot", 2): {c: (-3, 2, 0) for c in range(0, 5)},
    ("Shoot", 3): {c: (-1, 1, 0) for c in SHOOT_UP},
    ("Shoot", 4): {c: (-1, 0, -2) for c in SHOOT_UP},
    ("Shoot", 5): {c: (0, -1, -2) for c in SHOOT_UP},
    ("Shoot", 6): {c: (-3, -2, 0) for c in range(0, 5)},
    ("Shoot", 7): {c: (-1, -2, 0) for c in SHOOT_UP},
    # Hurt de perfil: cabeça baixa, o pescoço sobe 1 px
    ("Hurt", 2): {0: (0, 0, -1), 1: (0, 0, -1)},
    ("Hurt", 6): {0: (0, 0, -1), 1: (0, 0, -1)},
}

# Faint: todas as linhas mostram o perfil para a esquerda, menos a 2 (direita).
# Quadros 0 e 1 em pé (âncora à mão); 2 e 3 deitado: a cartola caiu e fica no
# chão do lado oposto à cabeça, e o cachecol segue a faixa creme do pescoço.
FAINT_STAND = {
    "L": {0: (7, 20), 1: (7, 16)},
    "R": {0: (7, 20), 1: (7, 23)},
}


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------
def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def frame_pm(sheet, anim, r, c):
    w, h, _ = ANIMS[anim]
    fr = sheet.crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


def components(pm):
    seen, comps = set(), []
    for p in pm:
        if p in seen:
            continue
        comp, st = {p}, [p]
        seen.add(p)
        while st:
            x, y = st.pop()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if q in pm and q not in seen:
                        seen.add(q)
                        comp.add(q)
                        st.append(q)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    return comps


# --------------------------------------------------------------------------
# Âncora por molde das orelhas
# --------------------------------------------------------------------------
_TEMPL = {}


def ear_template(idle, r):
    if r not in _TEMPL:
        pm = frame_pm(idle, "Idle", r, 0)
        body = components(pm)[0]
        _TEMPL[r] = {p: (pm[p] == K) for p in body if p[1] <= YB0 + 1}
    return _TEMPL[r]


def find_anchor(idle, r, pm, body):
    T = ear_template(idle, r)
    tx = [x for x, _ in T]
    ty = [y for _, y in T]
    x0, x1, y0, y1 = min(tx), max(tx), min(ty), max(ty)
    top = min(y for _, y in body)
    bx = [x for x, y in body if y <= top + 3]
    best = (-1e9, 0, 0)
    for dy in range(top - y0 - 2, top - y0 + 4):
        for dx in range(min(bx) - x1 - 2, max(bx) - x0 + 3):
            s = 0
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    t = T.get((x, y))
                    q = (x + dx, y + dy)
                    f = q in body
                    if t is None:
                        if f and y + dy < top + (y1 - y0) - 1:
                            s -= 1          # quadro tem pixel onde o molde é vazio
                    elif f:
                        s += 2 if (pm[q] == K) == t else 1
                    else:
                        s -= 2
            if s > best[0]:
                best = (s, dx, dy)
    full = 2 * len(T)
    return best[0] / full, YB0 + best[2], XC0[r] + best[1]


# --------------------------------------------------------------------------
# Pintura de um quadro
# --------------------------------------------------------------------------
BACK_CREAM = {M_K: "#f4f8ff", M_I: "#e4eef8", M_J: "#d0dff0", M_H: "#b4c8e4"}


def paint_frame(pm, body, r, yb, xc, w, h, hat=True, ysc=None):
    """pm: pixels originais; r: vista (0..7); devolve dict (x,y)->rgb da skin."""
    out = dict(pm)
    ys = max(y for _, y in body)
    if ysc is None:
        ysc = yb + 11                  # linha do cachecol (centro)
    feet_y = ys - 2
    cream = BACK_CREAM if r in BACK else CREAM

    # 1. recolor por papel
    eye = set()
    for p in body:
        c = pm[p]
        x, y = p
        if c in BODY:
            out[p] = rgb(BODY[c])
        elif c in MOUTH:
            out[p] = rgb(MOUTH[c])
        elif c in (M_G, M_F):
            if y < ysc - 1:
                out[p] = COAL
                eye.add(p)
            else:
                out[p] = rgb(FEET[c])
        elif c in CREAM:
            out[p] = rgb(FEET[c]) if y >= feet_y else rgb(cream[c])
    # pupila preta no meio do olho vira carvão; brilho no canto de cima
    for p in body:
        if pm[p] == K and sum(q in eye for q in N4(*p)) >= 3:
            out[p] = COAL
            eye.add(p)
    for comp in components({p: 1 for p in eye}):
        if len(comp) >= 4:
            tl = min(comp, key=lambda q: (q[1], q[0]))
            out[tl] = COAL_HI

    if not hat:
        return out

    # 2. sorriso de frente (boca fechada "kjghgjk" do Idle/Walk): pedrinhas
    if r == 0:
        for (x, y) in list(body):
            row = [pm.get((x + i, y)) for i in range(7)]
            if row == [M_K, M_J, M_G, M_H, M_G, M_J, M_K]:
                for i in range(7):
                    out[(x + i, y)] = rgb("#ffffff")
                out[(x, y)] = COAL
                out[(x + 6, y)] = COAL
                out[(x + 2, y + 1)] = COAL
                out[(x + 4, y + 1)] = COAL

    # 3. cartola: apaga a cabeça acima da aba e carimba
    for p in list(out):
        if p in body and p[1] <= yb + 1 and abs(p[0] - xc) <= 8:
            del out[p]
        elif p not in body and yb - 7 <= p[1] <= yb + 3 and abs(p[0] - xc) <= 9:
            del out[p]                  # risco de suor do Hurt atrás da cartola
    hatpx = {}
    for j, row in enumerate(CROWN):
        for i, ch in enumerate(row):
            hatpx[(xc - 4 + i, yb - 5 + j)] = rgb(HAT[ch])
    for j, row in enumerate(BRIM):
        for i, ch in enumerate(row):
            hatpx[(xc - 7 + i, yb + j)] = rgb(HAT[ch])
    for i in range(15):
        hatpx[(xc - 7 + i, yb + 2)] = K
    out.update(hatpx)
    for (x, y) in list(hatpx):
        if hatpx[(x, y)] == K:
            continue
        for q in N4(x, y):
            if q not in out:
                out[q] = K
    # sombra da aba na testa
    for x in range(xc - 7, xc + 8):
        q = (x, yb + 3)
        if q in out and q in body:
            if out[q] == rgb("#e4eef8"):
                out[q] = rgb("#b4c8e4")
            elif out[q] == rgb("#f4f8ff"):
                out[q] = rgb("#dce8f8")

    # 4. cachecol verde e vermelho, pontas subindo
    lo, hi, rise = SCARF[r]
    xl, xr = xc + lo, xc + hi
    for x in range(xl, xr + 1):
        cols = PINE if ((x - xl) // 2) % 2 == 0 else RED
        y0, y1 = (ysc - 1, ysc) if rise and x in (xl, xr) else (ysc, ysc + 1)
        for y in range(y0, y1 + 1):
            q = (x, y)
            if q in body and pm[q] != K:
                out[q] = rgb(cols[0] if y == y0 else cols[1])
    # sombra logo abaixo
    if r in FRONT:
        for x in range(xc - 4, xc + 3):
            q = (x, ysc + 2)
            if q in body and pm[q] != K:
                out[q] = rgb("#dce8f8") if out[q] in (rgb("#ffffff"), rgb("#f4f8ff")) else rgb("#b4c8e4")
    # 5. ponta pendurada e botão (só de frente)
    if r in FRONT:
        tx = xc + 2 + FACING[r]
        tail = ["KabK", "Kd.K"]
        cells = [((tx + i, ysc + 2 + j), tail[j][i]) for i in range(4) for j in range(2)]
        if all(q in body and (ch in "K." or pm[q] != K) for q, ch in cells):
            pal = {"a": PINE[0], "b": PINE[1], "d": RED[0]}
            for j, row in enumerate(tail):
                for i, ch in enumerate(row):
                    if ch == ".":
                        continue
                    out[(tx + i, ysc + 2 + j)] = K if ch == "K" else rgb(pal[ch])
        bq = (xc + FACING[r], yb + 14)
        if bq in body and pm[bq] != K and all(q in body and pm[q] != K for q in N4(*bq)):
            out[bq] = COAL
    return out


# Cartola caída de lado: a aba fica em pé (2 colunas de 15) e a copa deitada.
# Colunas da esquerda para a direita: baixo da aba, cima da aba, copa.
def _lying_hat():
    cols = []
    cols.append(["c"] * 15)
    cols.append(["a"] + ["b"] * 13 + ["c"])
    crown_rows = [CROWN[4], CROWN[3], CROWN[2], CROWN[1], CROWN[0]]
    for cr in crown_rows:
        cols.append(["."] * 3 + list(cr) + ["."] * 3)
    return cols


def faint_lying(pm, body, out, side):
    """side = -1: cabeça à esquerda (cartola à direita); +1: o contrário."""
    # cachecol na faixa creme do pescoço (o que não é pé)
    ys = max(y for _, y in body)
    band = max(components({p: 1 for p in body if pm[p] in CREAM}), key=len)
    for p in band:
        c = pm[p]
        if True:
            x, y = p
            k = ((y - side * x) // 2) % 2
            cols = PINE if k == 0 else RED
            out[p] = rgb(cols[{M_K: 0, M_I: 0, M_J: 1, M_H: 2}[c]])
    # cartola no chão, do lado oposto à cabeça, 1 px de folga
    cols = _lying_hat()
    if side == 1:
        cols = cols[::-1]
    xs_body = [x for x, y in body]
    gy = ys - 1                          # última linha com cor (o contorno fica embaixo)
    x0 = max(xs_body) + 3 if side == -1 else min(xs_body) - 3 - len(cols) + 1
    hatpx = {}
    for i, col in enumerate(cols):
        for j, ch in enumerate(col):
            if ch != ".":
                hatpx[(x0 + i, gy - 14 + j)] = rgb(HAT[ch])
    out.update(hatpx)
    for (x, y) in list(hatpx):
        for q in N4(x, y):
            if q not in out:
                out[q] = K


# --------------------------------------------------------------------------
def build(check=False):
    idle = Image.open(SRC / "Idle.png").convert("RGBA")
    sheets, report = {}, []
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(SRC / f"{anim}.png").convert("RGBA")
        assert src.size == (w * n, h * 8), (anim, src.size)
        sheet = Image.new("RGBA", src.size, CLEAR)
        for r in range(8):
            for c in range(n):
                pm = frame_pm(src, anim, r, c)
                comps = components(pm)
                body = comps[0]
                view, ysc = r, None
                if anim == "Faint":
                    side = "R" if r == 2 else "L"
                    view = 2 if side == "R" else 6
                    if c in FAINT_STAND[side]:
                        yb, xc = FAINT_STAND[side][c]
                        score = 1.0
                        out = paint_frame(pm, body, view, yb, xc, w, h)
                    else:
                        score, yb, xc = 1.0, -1, -1
                        out = paint_frame(pm, body, view, 0, 0, w, h, hat=False)
                        faint_lying(pm, body, out, 1 if side == "R" else -1)
                else:
                    score, yb, xc = find_anchor(idle, r, pm, body)
                    d = DELTA.get((anim, r), {}).get(c)
                    if d:
                        yb, xc = yb + d[0], xc + d[1]
                        ysc = yb + 11 + d[2]
                    out = paint_frame(pm, body, view, yb, xc, w, h, ysc=ysc)
                # efeitos soltos (suor do Hurt): só a cor clara do original sai
                for comp in comps[1:]:
                    for p in comp:
                        if out.get(p) == pm[p] and pm[p] in (M_F, M_E):
                            out[p] = rgb("#dce8f8" if pm[p] == M_F else "#b4c8e4")
                report.append((anim, r, c, round(score, 2), yb, xc))
                px = sheet.load()
                for (x, y), col in out.items():
                    if 0 <= x < w and 0 <= y < h:
                        px[c * w + x, r * h + y] = (*col, 255)
                    else:
                        report.append(("CORTE", anim, r, c, x, y))
        sheets[anim] = sheet
    return sheets, report


def save_png(im, path):
    cols = []
    for p in im.getdata():
        if p[3] >= 128 and p[:3] not in cols:
            cols.append(p[:3])
    assert len(cols) < 255
    out = Image.new("P", im.size, 0)
    flat = [0, 0, 0]
    for c in cols:
        flat += list(c)
    out.putpalette(flat + [0] * (768 - len(flat)))
    idx = {c: i + 1 for i, c in enumerate(cols)}
    out.putdata([idx[p[:3]] if p[3] >= 128 else 0 for p in im.getdata()])
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path, optimize=True, transparency=0)


def main():
    check = "--check" in sys.argv
    sheets, report = build(check)
    for anim, im in sheets.items():
        save_png(im, OUT / f"{anim}.png")
        save_png(im, OUT / "s" / f"{anim}.png")
    if check:
        CHECK.mkdir(parents=True, exist_ok=True)
        with open(CHECK / "ancoras.txt", "w") as f:
            for row in report:
                f.write(" ".join(map(str, row)) + "\n")
        for anim, im in sheets.items():
            w, h, n = ANIMS[anim]
            orig = Image.open(SRC / f"{anim}.png").convert("RGBA")
            Z = 4
            W, H = im.width, im.height
            bg = Image.new("RGBA", ((W * 2 + 8) * Z, H * Z), (70, 90, 120, 255))
            bg.alpha_composite(orig.resize((W * Z, H * Z), Image.NEAREST), (0, 0))
            bg.alpha_composite(im.resize((W * Z, H * Z), Image.NEAREST), ((W + 8) * Z, 0))
            bg.save(CHECK / f"{anim}.png")
    if "--apply" in sys.argv:
        dst = SRC / SKIN_ID
        for anim, im in sheets.items():
            save_png(im, dst / f"{anim}.png")
            save_png(im, dst / "s" / f"{anim}.png")
        print("gravado em", dst.relative_to(ROOT))
    print("ok ->", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
