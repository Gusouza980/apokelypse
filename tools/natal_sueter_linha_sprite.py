#!/usr/bin/env python3
"""Skin natalina "Suéter Natalino" da linha Caterpie (10) -> Metapod (11) -> Butterfree (12).

Gera as 7 animações (Idle, Walk, Attack, Shoot, Charge, Hurt, Faint), normal e
shiny, com a mesma geometria das folhas originais (G.SPRITE_META). O quadro 0
do Idle de frente de cada estágio é o aprovado em tools/natal_ideias_sprite.py
(build_caterpie / build_metapod / build_butterfree, ideia "sueter-natalino");
aqui a mesma receita vale para todos os quadros.

  python3 tools/natal_sueter_linha_sprite.py            # gera em tools/out/natal-sueter-linha/<poke>/ (+ s/)
  python3 tools/natal_sueter_linha_sprite.py --apply    # + grava em assets/pokemon/{10,11,12}/sueter-natalino/ (+ s/)
  python3 tools/natal_sueter_linha_sprite.py --check    # + conferências (quadro 0, contorno, cores) e folhas ampliadas

Shiny: como no Pão de Mel, a folha shiny original tem a mesma máscara e só
troca cores; toda a arte da skin é recolorida, então a shiny sai com a MESMA
arte da normal (as faíscas de shiny do jogo vão por cima). A forma "mega" do
Butterfree e qualquer outra pasta ficam de fora.

Limpeza em relação ao preview aprovado (igual nos três estágios): a faixa
"xadrez" de 2 linhas (que no tamanho real virava rosa) passou a ser uma linha
de zigue-zague de 1 px em 3 linhas, e a barra verde do Metapod ganhou malha
canelada (colunas alternadas), para ler como roupa de lã. O Caterpie não
muda (o zigue-zague dele já é o V da antena). natal_ideias_sprite.py usa esta
mesma receita para o quadro 0.

Receita (por papel de cor, sem âncora à mão)
--------------------------------------------
Caterpie: corpo vermelho de lã, barriga e manchas verdes, o V da antena vira o
  zigue-zague branco; floquinho branco 6 px abaixo da ponta amarela da cauda.
Metapod: casulo vermelho; pela distância (8-vizinhos, dentro do sprite) até a
  ponta do casulo, a faixa 13-15 vira a linha de zigue-zague branca (fase
  presa à ponta, não ao quadro, para não "piscar") e de 16 em diante a barra
  verde de malha canelada; floquinho 4 px abaixo da ponta. Isso segue a curva
  do casulo de perfil.
Butterfree: asas de lã vermelha com o desenho em verde e a linha de
  zigue-zague branca na altura da testa (3 linhas acima dos olhos); tronco e
  cabeça verdes (coluna entre os olhos, dos olhos para baixo). Sem olho à vista
  (costas) não há tronco à mostra e a faixa fica no topo do sprite + 9..11.
Efeitos soltos (suor do Hurt, brilho amarelo do Attack do Metapod, pó do Shoot
da Butterfree) ficam com a cor original.
"""
from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SKIN_ID = "sueter-natalino"
OUT = ROOT / "tools" / "out" / "natal-sueter-linha"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]

# G.SPRITE_META[dex].a (js/data/sprites-meta.js): w, h, n
META = {
    10: {"Idle": (32, 32, 10), "Walk": (32, 32, 3), "Attack": (64, 64, 11), "Shoot": (32, 40, 8),
         "Charge": (24, 40, 10), "Hurt": (48, 56, 2), "Faint": (48, 56, 2)},
    11: {"Idle": (32, 40, 4), "Walk": (32, 48, 10), "Attack": (72, 80, 10), "Shoot": (32, 48, 13),
         "Charge": (24, 40, 10), "Hurt": (48, 64, 2), "Faint": (48, 64, 2)},
    12: {"Idle": (32, 56, 4), "Walk": (32, 56, 12), "Attack": (72, 80, 14), "Shoot": (40, 56, 16),
         "Charge": (32, 56, 10), "Hurt": (56, 72, 2), "Faint": (56, 72, 2)},
}
POKES = {"caterpie": 10, "metapod": 11, "butterfree": 12}

K = (0, 0, 0)
WHITE = (255, 255, 255)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# Paleta do suéter (a mesma do preview aprovado)
SR = [rgb("#ec5a60"), rgb("#d8343c"), rgb("#8c1828")]       # vermelho: claro, médio, escuro
SR_PALE = rgb("#f8a0a0")                                      # 4º tom do Metapod
SG = [rgb("#5cc458"), rgb("#2c9048"), rgb("#1c5c38")]       # verde
SG_PALE = rgb("#a8e8a0")
ZZ_SHADE = rgb("#c8d4e8")                                     # sombra do zigue-zague (Caterpie)


def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def N8(x, y):
    return [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]


def components(pm, nb=N8):
    seen, comps = set(), []
    for p in pm:
        if p in seen:
            continue
        comp, st = {p}, [p]
        seen.add(p)
        while st:
            q0 = st.pop()
            for q in nb(*q0):
                if q in pm and q not in seen:
                    seen.add(q)
                    comp.add(q)
                    st.append(q)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    return comps


# --------------------------------------------------------------------------
# Caterpie
# --------------------------------------------------------------------------
T_B, T_C, T_D = (255, 247, 0), (223, 183, 0), (167, 111, 0)
T_E, T_F, T_G, T_H = (95, 183, 39), (39, 135, 0), (215, 239, 167), (159, 207, 111)
T_J, T_K = (159, 0, 0), (255, 135, 95)
T_MOUTH = (215, 63, 0)            # boca aberta do Hurt/Faint
CAT_MAP = {T_E: SR[1], T_F: SR[2], T_G: SG[0], T_H: SG[1], T_B: SG[0], T_C: SG[1], T_D: SG[2],
           T_J: ZZ_SHADE, T_K: WHITE, T_MOUTH: SR[2]}


def flake(out, body, pm, cx, cy):
    cells = [(cx, cy - 1), (cx - 1, cy), (cx + 1, cy), (cx, cy + 1)]
    if all(q in body and pm[q] != K for q in cells + [(cx, cy)]):
        for q in cells:
            out[q] = WHITE


def paint_caterpie(pm, body):
    out = dict(pm)
    for p in body:
        if pm[p] in CAT_MAP:
            out[p] = CAT_MAP[pm[p]]
    tips = [p for p in body if pm[p] == T_B]
    if tips:
        tx, ty = min(tips, key=lambda p: (p[1], p[0]))
        flake(out, body, pm, tx, ty + 6)
    return out


# --------------------------------------------------------------------------
# Metapod
# --------------------------------------------------------------------------
P_E, P_B, P_C, P_D = (39, 135, 0), (95, 183, 39), (159, 207, 111), (215, 239, 167)
MET_RED = {P_E: SR[2], P_B: SR[1], P_C: SR[0], P_D: SR_PALE}
MET_GREEN = {P_E: SG[2], P_B: SG[1], P_C: SG[0], P_D: SG_PALE}
# Distância à ponta (no Idle 0 a ponta da base fica a 20): zigue-zague em
# 13-15 e barra verde de 16 em diante; se o casulo do quadro for mais curto
# (o Attack "endurecido" fica achatado), as faixas encolhem na proporção.
ZZ_D0, GREEN_D0, LEN0 = 13, 16, 20
DARKER = {P_D: P_C, P_C: P_B, P_B: P_E, P_E: P_E}


def zigzag(r, u):
    """Linha de zigue-zague de 1 px em 3 linhas (período 4)."""
    return (r == 0 and u == 0) or (r == 1 and u in (1, 3)) or (r == 2 and u == 2)


def paint_metapod(pm, body):
    out = dict(pm)
    top = min(y for _, y in body)
    row = sorted(x for x, y in body if y == top)
    tip = (row[len(row) // 2], top)
    dist = {tip: 0}
    dq = deque([tip])
    while dq:
        p = dq.popleft()
        for q in N8(*p):
            if q in body and q not in dist:
                dist[q] = dist[p] + 1
                dq.append(q)
    tx, ty = tip
    dmax = max(dist.values())
    z0 = min(ZZ_D0, round(dmax * ZZ_D0 / LEN0))      # só encolhe (casulo achatado);
    g0 = min(GREEN_D0, round(dmax * GREEN_D0 / LEN0))  # esticado de perfil fica igual
    for p in body:
        c = pm[p]
        if c not in MET_RED:
            continue
        d = dist.get(p, 0)
        if d >= g0:
            # barra de malha canelada: colunas alternadas um tom mais escuras
            out[p] = MET_GREEN[DARKER[c] if (p[0] - tx) % 2 == 0 else c]
        elif d >= z0 and d - z0 < 3 and zigzag(d - z0, (p[0] - tx) % 4):
            out[p] = WHITE
        else:
            out[p] = MET_RED[c]
    flake(out, body, pm, tx, ty + 4)
    return out


# --------------------------------------------------------------------------
# Butterfree
# --------------------------------------------------------------------------
F_A, F_B, F_C, F_D, F_E = (71, 103, 111), (215, 223, 223), (255, 255, 255), (127, 143, 151), (175, 183, 191)
F_EYES = {(255, 135, 95), (215, 63, 0), (159, 0, 0)}
F_BLUE = {(127, 207, 255), (31, 159, 231)}
WING_MAP = {F_C: SR[0], F_B: SR[1], F_E: SR[2], F_D: SG[0], F_A: SG[2]}
BODY_MAP = {F_A: SG[2], F_D: SG[1], F_E: SG[0]}


def paint_butterfree(pm, body):
    out = dict(pm)
    eyes = [p for p in body if pm[p] in F_EYES]
    blue = [p for p in body if pm[p] in F_BLUE]
    if eyes:
        sx0, sx1 = min(x for x, _ in eyes), max(x for x, _ in eyes)
        ey = min(y for _, y in eyes)
        # coluna do corpo: entre os olhos; se a mão/pé azul encosta, inclui
        bx = [x for x, y in blue if y >= ey]
        if bx:
            sx0, sx1 = min(sx0, min(bx)), max(sx1, max(bx))
    else:
        sx0 = sx1 = None
        # de costas: sem olho, a faixa fica na mesma altura que de frente
        # (topo do sprite + 12, como os olhos no Idle 0) e a fase vem do centro
        top = min(y for _, y in body)
        xs = [x for x, _ in body]
        ey = top + 12
        bx0 = (min(xs) + max(xs)) // 2 - 3

    def is_body(x, y):
        return sx0 is not None and sx0 <= x <= sx1 and y >= ey - 2

    def eye_hl(p):
        return any(pm.get(q) in F_EYES for q in N8(*p))

    for p in body:
        c = pm[p]
        x, y = p
        if c in (F_C, F_B):
            if c == F_C and eye_hl(p) and is_body(x, y):
                continue                     # brilho do olho
            out[p] = WING_MAP[c]
        elif c in (F_A, F_D, F_E):
            out[p] = BODY_MAP[c] if is_body(x, y) else WING_MAP[c]
    if ey is not None:
        for p in body:
            x, y = p
            if pm[p] == K or is_body(x, y) or not (ey - 3 <= y <= ey - 1):
                continue
            if pm[p] in WING_MAP and zigzag(y - (ey - 3), (x - (sx0 if sx0 is not None else bx0)) % 4):
                out[p] = WHITE
    return out


PAINT = {10: paint_caterpie, 11: paint_metapod, 12: paint_butterfree}


# --------------------------------------------------------------------------
def frame_pm(sheet, w, h, r, c):
    fr = sheet.crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


def build(dex):
    sheets = {}
    for anim in ANIMS:
        w, h, n = META[dex][anim]
        src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png").convert("RGBA")
        assert src.size == (w * n, h * 8), (dex, anim, src.size)
        sheet = Image.new("RGBA", src.size, (0, 0, 0, 0))
        px = sheet.load()
        for r in range(8):
            for c in range(n):
                pm = frame_pm(src, w, h, r, c)
                if not pm:
                    continue
                body = components(pm)[0]
                out = PAINT[dex](pm, body)
                for (x, y), col in out.items():
                    px[c * w + x, r * h + y] = (*col, 255)
        sheets[anim] = sheet
    return sheets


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


def check(dex, poke, sheets):
    """Quadro 0 = aprovado; sem novas bordas sem contorno; cores originais só nos efeitos/olhos."""
    sys.path.insert(0, str(ROOT / "tools"))
    import natal_ideias_sprite as ideias
    appr = {i[0]: i[4] for i in getattr(ideias, f"build_{poke}")()}["sueter-natalino"]
    w, h, _ = META[dex]["Idle"]
    f0 = sheets["Idle"].crop((0, 0, w, h))
    same = list(appr.convert("RGBA").getdata()) == list(f0.getdata())
    print(f"  {poke}: quadro 0 igual ao aprovado: {same}")
    for anim in ANIMS:
        orig = Image.open(ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png").convert("RGBA")
        sk = sheets[anim]
        po, ps = orig.load(), sk.load()
        W, H = sk.size

        def gaps(p):
            g = set()
            for y in range(H):
                for x in range(W):
                    if p[x, y][3] and p[x, y][:3] != K:
                        for nx, ny in N4(x, y):
                            if not (0 <= nx < W and 0 <= ny < H) or p[nx, ny][3] == 0:
                                g.add((x, y))
                                break
            return g
        new_gaps = gaps(ps) - gaps(po)
        left = {}
        for y in range(H):
            for x in range(W):
                if ps[x, y][3] and ps[x, y][:3] == po[x, y][:3] and ps[x, y][:3] not in (K, WHITE):
                    left[ps[x, y][:3]] = left.get(ps[x, y][:3], 0) + 1
        print(f"    {anim}: bordas novas sem contorno {len(new_gaps)}; cores originais que ficaram {left}")


def main():
    args = sys.argv[1:]
    for poke, dex in POKES.items():
        sheets = build(dex)
        for anim, im in sheets.items():
            save_png(im, OUT / poke / f"{anim}.png")
            save_png(im, OUT / poke / "s" / f"{anim}.png")
        if "--check" in args:
            check(dex, poke, sheets)
        if "--apply" in args:
            dst = ROOT / "assets" / "pokemon" / str(dex) / SKIN_ID
            for anim, im in sheets.items():
                save_png(im, dst / f"{anim}.png")
                save_png(im, dst / "s" / f"{anim}.png")
            print("gravado em", dst.relative_to(ROOT))
    print("ok ->", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
