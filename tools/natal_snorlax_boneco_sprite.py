#!/usr/bin/env python3
"""Skin natalina "Boneco de Neve" do Snorlax (dex 143), evolução do Munchlax Boneco de Neve.

Gera as 7 animações (Idle, Walk, Attack, Shoot, Charge, Hurt, Faint), normal e
shiny, com a mesma geometria das folhas originais (G.SPRITE_META[143]).
O quadro 0 do Idle de frente (Snorlax dormindo) é o aprovado em
tools/natal_ideias_sprite.py (build_snorlax, ideia "boneco-de-neve"); a mesma
receita vale para todos os quadros, no molde de tools/natal_munchlax_boneco_sprite.py.

  python3 tools/natal_snorlax_boneco_sprite.py            # gera em tools/out/natal-snorlax-boneco/ (+ s/)
  python3 tools/natal_snorlax_boneco_sprite.py --apply    # + grava em assets/pokemon/143/boneco-de-neve/ (+ s/)
  python3 tools/natal_snorlax_boneco_sprite.py --check    # + conferências, _check/ampliadas, _check/ancoras.txt
                                                          #   e _check/antes_depois.png (contra _anterior/)
  python3 tools/natal_snorlax_boneco_sprite.py --anchors  # imprime a âncora automática de cada pose

Shiny: como no Pão de Mel e no Munchlax, a shiny da skin sai com a MESMA arte
da normal (as faíscas de shiny do jogo vão por cima). A shiny original do
Snorlax não é troca 1:1 em algumas folhas, mas a skin recolore todos os papéis.

Como funciona
-------------
0. Poses: as folhas do Snorlax só têm 6 poses por direção (dormindo, bocejo,
   2 passos, investida, dano); o resto dos quadros é a mesma pose transladada,
   e as direções 5/6/7 são o espelho exato de 3/2/1. Cada (pose, direção 0..4)
   é pintada UMA vez e carimbada em todos os quadros que a repetem (espelhada
   nas direções 5..7, com a cartola e a ponta desenhadas sem espelhar): nada
   pisca entre quadros. Ajustes à mão por pose em SPEC.
1. Recolor por papel (o mesmo do aprovado): corpo branco-azulado, barriga
   branca, pés azulados, olhos de carvão, sombra do queixo azulada, boca
   aberta de carvão (como no Munchlax).
2. Âncora da cabeça por pose: o molde das orelhas do Idle 0 de cada direção é
   procurado no quadro (máscara + contorno): linha do topo da cabeça (yb) e
   borda esquerda da aba (x0). Onde o molde erra (cabeça para trás), SPEC["hat"].
3. Cartola rígida (ver hat_fit): tudo da cabeça acima da aba é apagado (as
   orelhas ficam sob a cartola) e a cartola aprovada é carimbada (aba 18 px,
   contorno embaixo, sombra na testa). Copa de 8 no Idle (a aprovada) e de 5
   nas outras animações, onde não há folga acima da cabeça; no dano/desmaio
   ela acompanha a cabeça inclinada (tilt).
4. Cachecol: de frente/costas o desenho aprovado (curva no pescoço, listras
   de 2 px, sombra embaixo); de lado/diagonal uma faixa de 3 linhas que vai de
   borda a borda do tronco, seguindo o pescoço da pose. Só pinta a região
   principal do corpo: braço, mão e pé contornados ficam POR CIMA do cachecol.
5. Ponta pendurada: de frente (0), de perfil esquerdo (6) e na diagonal
   sudoeste (7), as vistas em que o lado esquerdo do Snorlax aparece. Sai por
   baixo do braço/ao lado dele, nunca por cima; onde o braço ou o pé passam na
   frente, a ponta fica cortada por eles. Botões de carvão nas vistas com a
   barriga à mostra (0, 1, 7).
6. Sorriso de pedrinhas: só no Snorlax dormindo de frente (Idle 0), como o aprovado.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEX = 143
SKIN_ID = "boneco-de-neve"
SRC = ROOT / "assets" / "pokemon" / str(DEX)
OUT = ROOT / "tools" / "out" / "natal-snorlax-boneco"
CHECK = OUT / "_check"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]
# G.SPRITE_META[143].a: w, h, n
META = {"Idle": (32, 64, 6), "Walk": (32, 48, 4), "Attack": (64, 88, 10), "Shoot": (40, 56, 12),
        "Charge": (32, 48, 10), "Hurt": (48, 64, 2), "Faint": (48, 64, 2)}

K = (0, 0, 0)
WHITE = (255, 255, 255)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# Papéis do Snorlax
S_B, S_C, S_I = (95, 135, 135), (63, 87, 71), (159, 175, 159)
S_D, S_E, S_F, S_G = (255, 231, 159), (223, 175, 103), (191, 119, 39), (119, 63, 0)
S_L = (215, 223, 223)                       # garra/dente cinza-claro (poses acordado)
MOUTH = {(159, 0, 0): rgb("#2c2830"), (223, 119, 31): rgb("#3c3844"), (255, 135, 95): rgb("#585868")}
BODY = {S_B: rgb("#f4f8ff"), S_C: rgb("#b4c8e4"), S_I: rgb("#d8e4f4"),
        S_D: rgb("#ffffff"), S_E: rgb("#dce8f8"), S_F: rgb("#a8bcd8"), S_L: rgb("#dce8f8")}
COAL = rgb("#2c2830")
CHIN = rgb("#b4c8e4")

RED = ["#e8343c", "#b81c34", "#7c1028"]
PINE = ["#4cac54", "#2c7c40", "#1c5434"]
HAT = {"a": "#585868", "b": "#3c3844", "c": "#22222c", "r": RED[0], "s": RED[1]}
# Copa: 8 linhas no aprovado (Idle 0). As folhas do Snorlax têm pouca folga
# em cima (no Walk a orelha fica a 3 px da borda do quadro), então a copa
# encolhe para caber no quadro, sempre de cima para baixo, mantendo a faixa
# vermelha e a base preta.
_A, _R, _S = "abbbbbbbbbbc", "rrrrrrrrrrrs", "ssssssssssss"
CROWNS = {8: [_A] * 4 + [_R, _S] + [_A] * 2, 7: [_A] * 3 + [_R, _S] + [_A] * 2,
          6: [_A] * 2 + [_R, _S] + [_A] * 2, 5: [_A, _R, _S, _A, _A], 4: [_A, _R, _S, _A],
          3: [_A, _R, _S], 2: [_A, _R]}
BRIM = ["abbbbbbbbbbbbbbbbc", "cccccccccccccccccc"]

# Âncora no Idle 0 de cada direção (0..4; 5..7 são espelhos): linha do topo da
# cabeça e borda esquerda da aba (copa centrada na orelha de perfil/diagonal).
YB0 = {0: 11, 4: 11, 1: 12, 2: 12, 3: 12, 5: 12, 6: 12, 7: 12}
X00 = {0: 7, 1: 7, 2: 6, 3: 7, 4: 7, 5: 8, 6: 8, 7: 8}


# Cartola rígida. Idle: a copa alta aprovada (8); quando o Snorlax se estica
# e a cabeça encosta no topo do quadro, a aba desce até 2 px na testa em vez
# de a copa encolher. Demais animações (pouca folga em cima: no Walk a orelha
# fica a 3 px da borda): copa de 5, sempre igual, com a aba enterrada na testa
# (3 px de frente/costas, 2 px nas outras vistas, onde yb já é o topo da cabeça).
CROWN_IDLE, CROWN_PLAY = 8, 5
SINK_PLAY = {0: 3, 4: 3, 1: 2, 2: 2, 3: 2}


def hat_fit(anim, r, yb, sink=None):
    if anim == "Idle":
        return CROWN_IDLE, max(0, CROWN_IDLE + 1 - yb)
    return CROWN_PLAY, max(SINK_PLAY[r] if sink is None else sink, CROWN_PLAY + 1 - yb)


def rnd(v):
    return int(v + 0.5) if v >= 0 else -int(-v + 0.5)


def hat_pixels(x0, hb, crown_h, tilt=0.0, mirrored=False):
    """Cartola em coordenadas do quadro. Origem local: canto esquerdo da aba."""
    loc = {}
    crown = CROWNS[crown_h]
    for j, row in enumerate(crown):
        for i, ch in enumerate(row):
            loc[(3 + i, j - len(crown))] = rgb(HAT[ch])
    for j, row in enumerate(BRIM):
        for i, ch in enumerate(row):
            loc[(i, j)] = rgb(HAT[ch])
    for i in range(18):
        loc[(i, 2)] = K
    if mirrored:                            # o quadro é desenhado espelhado e desvirado depois
        loc = {(17 - x, y): c for (x, y), c in loc.items()}
    px = {}
    for (x, y), c in loc.items():
        x1 = x - rnd(tilt * (y - 0.5))
        y1 = y + rnd(tilt * (x1 - 8.5))
        px[(x0 + x1, hb + y1)] = c
    assert len(px) == len(loc)
    return px


def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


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


def cells_of(pm, body):
    """Regiões 4-conexas de pixels não pretos do corpo (cada parte contornada)."""
    pts = {p for p in body if pm[p] != K}
    seen, out = set(), []
    for p in pts:
        if p in seen:
            continue
        comp, st = {p}, [p]
        seen.add(p)
        while st:
            for q in N4(*st.pop()):
                if q in pts and q not in seen:
                    seen.add(q)
                    comp.add(q)
                    st.append(q)
        out.append(comp)
    return out


ARM_COLORS = {S_B, S_C, S_I, S_L, WHITE}


def arm_in_band(pm, body, band, xa, xb, strict=False):
    def outer(p):
        return any(q not in body for q in N4(*p))
    seeds = []
    for y in band:
        x = xa
        while x <= xb:
            if (x, y) in body and pm[(x, y)] != K:
                x1 = x
                while (x1 + 1, y) in body and pm[(x1 + 1, y)] != K:
                    x1 += 1
                if strict:                  # o trecho inteiro, mesmo começando fora da faixa
                    while (x - 1, y) in body and pm[(x - 1, y)] != K:
                        x -= 1
                lk, rk = (x - 1, y), (x1 + 1, y)
                if (x1 - x + 1 <= 6 and lk in body and rk in body
                        and not outer(lk) and not outer(rk)
                        and all(pm[(i, y)] in ARM_COLORS for i in range(x, x1 + 1))):
                    seeds.append((x, x1, y))
                x = x1 + 1
            else:
                x += 1
    # cresce só para cima e para os lados, perto do trecho (o braço desce até
    # ali; o tronco embaixo também é verde-azulado e não pode entrar)
    arm = set()
    for xa0, xb0, ys0 in seeds:
        grown = {(i, ys0) for i in range(xa0, xb0 + 1)}
        st = list(grown)
        while st:
            for q in N4(*st.pop()):
                if (q[1] in band and q[1] <= ys0 and xa0 - 1 <= q[0] <= xb0 + (1 if strict else 2) and q in body
                        and q not in grown and pm[q] in ARM_COLORS):
                    grown.add(q)
                    st.append(q)
        arm |= grown
    return arm


def frame_pm(sheet, anim, r, c):
    w, h, _ = META[anim]
    fr = sheet.crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


_TEMPL = {}


def ear_template(idle, r):
    if r not in _TEMPL:
        pm = frame_pm(idle, "Idle", r, 0)
        body = components(pm)[0]
        _TEMPL[r] = {p: (pm[p] == K) for p in body if p[1] <= YB0[r] + 1}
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
                            s -= 1
                    elif f:
                        s += 2 if (pm[q] == K) == t else 1
                    else:
                        s -= 2
            if s > best[0]:
                best = (s, dx, dy)
    return best[0] / (2 * len(T)), YB0[r] + best[2], X00[r] + best[1]


def paint_frame(pm, body, r, yb, x0, sleeping_front, crown_h=8, sink=0, spec=None, mirrored=False):
    spec = spec or {}
    tilt = spec.get("tilt", 0.0)
    out = dict(pm)
    # 1. recolor por papel
    for p in body:
        c = pm[p]
        if c in BODY:
            out[p] = BODY[c]
        elif c in MOUTH:
            out[p] = MOUTH[c]
        elif c == S_G:
            out[p] = COAL if p[1] < yb + 11 else CHIN
    # 2. sorriso do Snorlax dormindo (Idle 0 de frente), como o aprovado
    if sleeping_front:
        y = yb + 11
        for x in range(x0 + 5, x0 + 13):
            out[(x, y)] = WHITE if x0 + 6 <= x <= x0 + 11 else rgb("#dce8f8")
        out[(x0 + 4, y)] = out[(x0 + 13, y)] = rgb("#dce8f8")
        for q in ((x0 + 5, y), (x0 + 7, y + 1), (x0 + 10, y + 1), (x0 + 12, y)):
            out[q] = COAL
    # 3. cartola (rígida: copa de altura fixa; "sink" = quanto a aba desce na
    # testa; "tilt" = inclinação, por dois cisalhamentos, sem buraco nem pixel dobrado)
    hb = yb + sink
    hatpx = hat_pixels(x0, hb, crown_h, tilt, mirrored)

    def brim_y(x):
        return hb + 1 + rnd(tilt * (x - x0 - 8.5))
    hx = [q[0] for q in hatpx]
    hy = [q[1] for q in hatpx]
    for p in list(out):
        if p in body:
            if x0 - 1 <= p[0] <= x0 + 18 and p[1] <= brim_y(p[0]):
                del out[p]
    # risco de efeito (fora do corpo) que encosta na cartola: sai inteiro
    ring = {(x + i, y + j) for (x, y) in hatpx for i in (-1, 0, 1) for j in (-1, 0, 1)}
    for comp in components({p: 1 for p in pm if p not in body}):
        if comp & ring:
            for p in comp:
                del out[p]
    # vinco da orelha (traço preto interno) que sobraria pendurado embaixo da
    # aba nas vistas de lado/diagonal: vira neve (de frente/costas fica o aprovado)
    if r not in (0, 4):
        gone = {p for p in body if pm[p] == K and x0 - 1 <= p[0] <= x0 + 18 and p[1] <= brim_y(p[0]) + 1}
        inner = {p for p in body if p in out and pm[p] == K and brim_y(p[0]) + 1 < p[1] <= brim_y(p[0]) + 5
                 and all((p[0] + i, p[1] + j) in body for i in (-1, 0, 1) for j in (-1, 0, 1))}
        st, crease = list(gone), set()
        while st:
            x, y = st.pop()
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    q = (x + i, y + j)
                    if q in inner and q not in crease:
                        crease.add(q)
                        st.append(q)
        for p in sorted(crease, key=lambda q: -q[1]):
            nb = [out[q] for q in N4(*p) if q in out and q in body and out[q] != K and q not in crease]
            out[p] = max(set(nb), key=nb.count) if nb else rgb("#b4c8e4")
    out.update(hatpx)
    for (x, y), col in list(hatpx.items()):
        if col == K:
            continue
        for q in N4(x, y):
            if q not in out:
                out[q] = K
    for x in range(x0, x0 + 18):
        q = (x, brim_y(x) + 2)
        if q in body and q not in hatpx and out.get(q) == rgb("#f4f8ff"):
            out[q] = rgb("#b4c8e4")
    # 4. cachecol
    sx, ys = spec.get("sc", (x0, yb))
    slope = spec.get("slope", 0.0)
    lo, hi = spec.get("cols", (1, 16))

    def soff(dx):
        return rnd(slope * (dx - 8.5))

    def s_top(dx):
        i, j = dx - lo, hi - dx
        return ys + soff(dx) + (13 if (i in (1, 2) or j in (1, 2)) and i and j else 14)

    def s_bot(dx):
        return ys + soff(dx) + (15 if min(dx - lo, hi - dx) <= 1 else 16)

    # O cachecol passa POR BAIXO do braço: só pinta a "cela" principal do
    # corpo (maior região sem contorno, 4-vizinhos, do quadro original). O
    # braço, a mão e o pé contornados são celas à parte e ficam como estão
    # (recoloridos de neve, com o contorno original por cima do cachecol).
    cells = sorted(cells_of(pm, body), key=len, reverse=True)
    main = cells[0] if cells else set()
    # Braço que cruza o pescoço sem virar uma região à parte (perfil/diagonal,
    # mão junto à boca): na faixa do cachecol, um trecho curto (até 6 px) preso
    # entre dois contornos internos é o braço; ele cresce pelos pixels
    # verde-azulados/garra vizinhos (sem passar por contorno nem pela barriga
    # creme) dentro da faixa, só para cima e até 1-2 px para os lados, e nada
    # disso recebe cachecol.
    band = range(min(s_top(d) for d in range(lo, hi + 1)), max(s_bot(d) for d in range(lo, hi + 1)) + 1)
    if "band" in spec:
        band = range(min(y for _, y in spec["band"]), max(y for _, y in spec["band"]) + spec.get("thick", 3))
        if spec.get("arm"):
            main -= arm_in_band(pm, body, band, min(x for x, _ in spec["band"]), max(x for x, _ in spec["band"]), True)
    else:
        main -= arm_in_band(pm, body, band, sx + lo, sx + hi)
    main -= set(spec.get("keep", ()))       # pixels que ficam por cima do cachecol (à mão)
    scarf, under = {}, []
    if "band" in spec:
        # faixa à mão: pontos de controle (x, y do topo), interpolados; "thick" linhas
        pts = sorted(spec["band"])
        thick = spec.get("thick", 3)
        for (xa, ya), (xb, yb2) in zip(pts, pts[1:]):
            for x in range(xa, xb + 1):
                y0 = ya + rnd((yb2 - ya) * (x - xa) / max(1, xb - xa))
                cols = PINE if ((x - pts[0][0] + spec.get("phase", 0)) // 2) % 2 == 0 else RED
                cap = (x == pts[0][0] and "l" in spec.get("cap", "")) or (x == pts[-1][0] and "r" in spec.get("cap", ""))
                for y in range(y0, y0 + thick):
                    if (x, y) in main:
                        k = 0 if y == y0 else (2 if y == y0 + thick - 1 else 1)
                        scarf[(x, y)] = rgb(cols[2 if cap else k])  # ponta que some sob o braço: sombra
                under.append((x, y0 + thick))
    else:
        for dx in range(lo, hi + 1):
            x = sx + dx
            cols = PINE if ((dx - 1) // 2) % 2 == 0 else RED
            y0, y1 = s_top(dx), s_bot(dx)
            for y in range(y0, y1 + 1):
                q = (x, y)
                if q in main:
                    k = 0 if y == y0 else (2 if y == y1 else 1)
                    scarf[q] = rgb(cols[k])
            if lo < dx < hi:
                under.append((x, y1 + 1))
    # ponta que some atrás de mão/braço sem contorno (área "keep"): coluna em sombra
    keep = spec.get("keep", ())
    for (x, y) in list(scarf):
        if any((x + i, y) in keep and (x + i, y) in body and pm[(x + i, y)] != K for i in (-1, 1)):
            fam = PINE if scarf[(x, y)] in [rgb(c) for c in PINE] else RED
            scarf[(x, y)] = rgb(fam[2])
    # pedacinho solto (menos de 4 px, espremido entre braço e contorno) não entra
    for comp in components(scarf):
        if len(comp) < 4:
            for q in comp:
                del scarf[q]
    out.update(scarf)
    for q in under:
        if q in main and (q[0], q[1] - 1) in scarf and out[q] in (WHITE, rgb("#f4f8ff")):
            out[q] = rgb("#dce8f8")
    # 5. ponta pendurada: de frente, de perfil esquerdo e na diagonal sudoeste
    # (o lado esquerdo do Snorlax, onde a ponta cai, fica à vista). Só pinta na
    # cela principal: braço/mão (com contorno) passam por cima da ponta.
    tail = spec.get("tail", (x0 + 11, ys + 17, 5, True) if r == 0 else None)
    pal = {"a": PINE[0], "b": PINE[1], "c": PINE[2], "d": RED[0], "e": RED[1], "o": RED[2]}
    if isinstance(tail, list):              # células à mão: [((x, y), letra)]
        tcells = tail
    elif tail:
        tx, ty, n, tip = tail
        rows = (["KabcK", "KdeoK"] * 3)[:n] + ([".a.c."] if tip else [])
        if mirrored:
            rows = [row[::-1] for row in rows]
        tcells = [((tx + i, ty + j), ch) for j, row in enumerate(rows) for i, ch in enumerate(row)]
        if "tail" not in spec and not all(q in body and (ch in "K." or q in main) for q, ch in tcells):
            tcells = []
    else:
        tcells = []
    for q, ch in tcells:
        if ch != "." and q in main:
            out[q] = K if ch == "K" else rgb(pal[ch])
    # botões de carvão (vistas com a barriga à mostra)
    btn = spec.get("btn", [(x0 + 8, ys + by) for by in (19, 21, 23)] if r == 0 else [])
    for bx, by in btn:
        bcells = [(bx, by), (bx + 1, by)]
        if all(q in main and pm[q] in (S_D, S_E) and out[q] in (WHITE, rgb("#dce8f8")) for q in bcells):
            for q in bcells:
                out[q] = COAL
    return out


# ---------------------------------------------------------------------------
# Poses. As folhas do Snorlax só têm 6 poses por direção (o resto é a mesma
# pose transladada) e as direções 5, 6, 7 são o espelho exato de 3, 2, 1.
# Cada (pose, direção 0..4) é pintada uma vez, em coordenadas do quadro-fonte
# da pose, e carimbada nos quadros que a repetem: zero "pisca" entre quadros.
POSE_SRC = {"sleep": ("Idle", 0), "yawn": ("Idle", 1), "walk1": ("Walk", 1), "walk3": ("Walk", 3),
            "lunge": ("Charge", 0), "hurt": ("Hurt", 0)}

# Ajustes à mão por (pose, direção 0..4), em coordenadas do quadro-fonte:
#   hat=(x0, yb)  borda esquerda da aba e linha do topo da cabeça; sink = quanto a aba desce (fora do Idle)
#   tilt          inclinação da cartola (tangente; >0 = tomba para a direita)
#   sc=(sx, ys), slope, cols=(lo, hi)   cachecol
#   btn=[(x, y)...]  botões de carvão
SPEC: dict = {
    # --- andar, passo 1 (perna esquerda/da frente levantada, braço para a frente)
    ("walk1", 0): dict(tail=(19, 21, 4, False)),      # o pé levantado passa na frente do fim da ponta
    ("walk1", 1): dict(tailm=dict(y=22, rows=[(13, "Kabc"), (13, "Kde"), (13, "Kabc"), (13, "Kdeo"),
                                               (13, "KabcK"), (14, "a.c")])),
    ("walk1", 2): dict(keep_rect=[(20, 22, 20, 22)],      # garra da mão fica por cima do cachecol
                       tailm=dict(y=26, rows=[(11, "KdeoK"), (11, "KabcK"), (11, ".a.c.")])),
    # --- andar, passo 2 (braço para trás)
    ("walk3", 1): dict(band=[(9, 20), (20, 20), (22, 19), (24, 19)],   # até o contorno do braço (que foi para trás)
                       keep_rect=[(9, 20, 9, 20)],
                       tailm=dict(y=23, rows=[(17, "KabcK"), (17, "KdeoK"), (17, "KabcK"), (18, "KdeK"),
                                               (19, "KaK")])),
    ("walk3", 2): dict(tailm=(16, 23, 4, True), keep_rect=[(15, 19, 16, 21)]),
    ("walk1", 3): dict(keep_rect=[(19, 20, 25, 23)]),
    ("walk3", 3): dict(keep_rect=[(17, 19, 20, 26)]),
    # --- bocejo/espreguiçar (Idle 1-5, Attack 0-1, Shoot 0-2): cabeça para trás, braços para cima
    # (cabeça para trás: a aba fica mais alta para não tapar a boca aberta: sink)
    ("yawn", 0): dict(sc=(0, -3), sink=1),
    ("yawn", 1): dict(hat=(6, 10), sink=0, band=[(12, 21), (24, 21)], cap="l", btn=[(19, 25), (19, 27), (18, 29)],
                      tailm=(12, 24, 5, True)),
    ("yawn", 2): dict(hat=(5, 10), sink=0, band=[(7, 21), (23, 21)], keep_rect=[(10, 19, 15, 24)],
                      tailm=(16, 24, 5, True)),
    ("yawn", 3): dict(hat=(5, 12), sink=0, band=[(6, 23), (22, 23)]),
    ("yawn", 4): dict(sc=(0, -3), sink=1),
    # --- investida (Attack 5-8, Shoot 3-10, Charge): corpo inclinado para a frente
    ("lunge", 0): dict(tail=(19, 24, 3, False), btn=[]),
    ("lunge", 1): dict(band=[(9, 19), (25, 19)], btn=[], tailm=(13, 22, 4, True)),
    ("lunge", 2): dict(band=[(14, 15), (23, 17)], arm=False, cap="l", tailm=(16, 19, 5, True)),
    ("lunge", 3): dict(band=[(6, 14), (23, 14)]),
    ("lunge", 4): dict(sc=(0, -4)),
    # --- dano/desmaio (Hurt, Faint): caído para trás, cabeça inclinada
    ("hurt", 0): dict(tail=(26, 26, 3, False), btn=[(23, 27), (23, 29)]),
    ("hurt", 1): dict(hat=(9, 10), tilt=-0.25, band=[(12, 23), (18, 24), (21, 23), (24, 21), (26, 19)],
                      btn=[(27, 24), (28, 26)], tailm=(15, 27, 4, True)),
    ("hurt", 2): dict(hat=(12, 11), tilt=-0.25, band=[(13, 20), (17, 21), (22, 22), (23, 23), (30, 23)],
                      keep_rect=[(17, 24, 21, 30)], tailm=(23, 26, 5, True)),
    ("hurt", 3): dict(tilt=0.25, band=[(13, 22), (25, 24)]),
    ("hurt", 4): dict(band=[(14, 28), (32, 28)]),
}
# Padrão por direção, relativo à âncora (x0, yb): faixa do cachecol nas vistas
# de lado/diagonal e ponta pendurada nas vistas espelhadas (7 = espelho de 1,
# 6 = espelho de 2), já em coordenadas da pose canônica.
DIR_BAND = {1: [(5, 14), (13, 14), (15, 13), (17, 13)],
            2: [(0, 13), (10, 13), (11, 14), (18, 14)],
            3: [(-1, 13), (16, 13)]}
DIR_ARM = {2}
DIR_TAILM = {1: (5, 17), 2: (10, 17)}


DIR_BTN = {1: [(12, 18), (12, 20), (11, 22)]}


def tail_cells(y, rows, flip=None):
    """rows = [(x, "Kabc"), ...] a partir da linha y; flip = M para vir das
    coordenadas da direção espelhada (x -> M[0] - x, y -> y + M[1])."""
    cells = []
    for j, (x, pat) in enumerate(rows):
        for i, ch in enumerate(pat):
            cells.append(((flip[0] - (x + i), y + j + flip[1]) if flip else (x + i, y + j), ch))
    return cells


def pose_spec(pose, r, x0, yb, mirrored, M=None):
    spec = dict(SPEC.get((pose, r), {}))
    dx, dy = spec.pop("sc", (0, 0))
    if "band" not in spec and r in DIR_BAND:
        spec["band"] = [(x0 + x + dx, yb + y + dy) for x, y in DIR_BAND[r]]
        spec.setdefault("arm", r in DIR_ARM)
    elif "band" not in spec and (dx or dy):
        spec["sc"] = (x0 + dx, yb + dy)     # frente/costas: o desenho aprovado, deslocado
    if "btn" not in spec and r in DIR_BTN:
        spec["btn"] = [(x0 + x + dx, yb + y + dy) for x, y in DIR_BTN[r]]
    if "keep_rect" in spec:                 # retângulos (x0, y0, x1, y1) que ficam por cima do cachecol
        spec["keep"] = {(x, y) for xa, ya, xb, yb2 in spec.pop("keep_rect")
                        for x in range(xa, xb + 1) for y in range(ya, yb2 + 1)}
    tm = spec.pop("tailm", "auto")
    tail = spec.pop("tail", None)
    if r == 0:
        if tail is None and (dx or dy):
            tail = (x0 + 11 + dx, yb + 17 + dy, 5, True)
    elif mirrored and r in DIR_TAILM and tm:
        tail = (x0 + DIR_TAILM[r][0] + dx, yb + DIR_TAILM[r][1] + dy, 5, True) if tm == "auto" else tm
    else:
        tail = None
    if isinstance(tail, dict):
        tail = tail_cells(tail["y"], tail["rows"], M if r else None)
    if tail is not None:
        spec["tail"] = tail
    return spec


def pm_key(pm):
    bx = min(x for x, _ in pm)
    by = min(y for _, y in pm)
    return hash(frozenset(((x - bx, y - by), c) for (x, y), c in pm.items())), bx, by


def build():
    idle = Image.open(SRC / "Idle.png").convert("RGBA")
    srcs = {a: Image.open(SRC / f"{a}.png").convert("RGBA") for a in ANIMS}
    canon = {}
    for pose, (anim, c) in POSE_SRC.items():
        for r in range(5):
            pm = frame_pm(srcs[anim], anim, r, c)
            key, bx, by = pm_key(pm)
            body = components(pm)[0]
            score, yb, x0 = find_anchor(idle, r, pm, body)
            x0, yb = SPEC.get((pose, r), {}).get("hat", (x0, yb))
            canon[key] = dict(pose=pose, r=r, pm=pm, body=body, bx=bx, by=by, yb=yb, x0=x0)
            print("ancora", pose, r, "x0", x0, "yb", yb, "bbox", bx, by) if "--anchors" in sys.argv else None
    for pose, (anim, c) in POSE_SRC.items():        # x da direção espelhada -> x canônico = M - x
        w = META[anim][0]
        for r in (5, 6, 7):
            pm = {(w - 1 - x, y): col for (x, y), col in frame_pm(srcs[anim], anim, r, c).items()}
            key, bx, by = pm_key(pm)
            canon[key]["M"] = (w - 1 - bx + canon[key]["bx"], canon[key]["by"] - by)
    sheets, report, cache = {}, [], {}
    for anim in ANIMS:
        w, h, n = META[anim]
        src = srcs[anim]
        assert src.size == (w * n, h * 8), (anim, src.size)
        sheet = Image.new("RGBA", src.size, (0, 0, 0, 0))
        px = sheet.load()
        for r in range(8):
            for c in range(n):
                pm = frame_pm(src, anim, r, c)
                if not pm:
                    continue
                mirrored = r > 4
                if mirrored:
                    pm = {(w - 1 - x, y): col for (x, y), col in pm.items()}
                key, bx, by = pm_key(pm)
                cn = canon[key]
                ox, oy = bx - cn["bx"], by - cn["by"]
                crown_h, sink = hat_fit(anim, cn["r"], cn["yb"] + oy, SPEC.get((cn["pose"], cn["r"]), {}).get("sink"))
                smile = anim == "Idle" and c == 0 and r == 0
                ck = (key, mirrored, crown_h, sink, smile)
                if ck not in cache:
                    spec = pose_spec(cn["pose"], cn["r"], cn["x0"], cn["yb"], mirrored, cn.get("M"))
                    cache[ck] = paint_frame(cn["pm"], cn["body"], cn["r"], cn["yb"], cn["x0"],
                                            smile, crown_h, sink, spec, mirrored)
                report.append((anim, r, c, cn["pose"], cn["yb"] + oy, cn["x0"] + ox, crown_h, sink))
                for (x, y), col in cache[ck].items():
                    x, y = x + ox, y + oy
                    if mirrored:
                        x = w - 1 - x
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


def check(sheets, report):
    sys.path.insert(0, str(ROOT / "tools"))
    import natal_ideias_sprite as ideias
    appr = {i[0]: i[4] for i in ideias.build_snorlax()}["boneco-de-neve"]
    w, h, _ = META["Idle"]
    f0 = sheets["Idle"].crop((0, 0, w, h))
    diff = [(x, y) for y in range(h) for x in range(w) if appr.getpixel((x, y)) != f0.getpixel((x, y))
            and (appr.getpixel((x, y))[3] or f0.getpixel((x, y))[3])]
    print(f"quadro 0 igual ao aprovado: {not diff} {diff[:8]}")
    CHECK.mkdir(parents=True, exist_ok=True)
    with open(CHECK / "ancoras.txt", "w") as f:
        for row in report:
            f.write(" ".join(map(str, row)) + "\n")
    before = OUT / "_anterior"
    if before.exists():                      # folha comparativa antes | depois (poses x 8 direções)
        cols = [("Idle", 0), ("Idle", 3), ("Walk", 0), ("Walk", 1), ("Walk", 3), ("Charge", 0), ("Hurt", 0)]
        Z, cw, ch, gap = 4, 44, 50, 6
        sheet = Image.new("RGBA", ((cw * 2 + gap) * len(cols) * Z, ch * 8 * Z), (70, 90, 120, 255))
        for ci, (anim, c) in enumerate(cols):
            aw, ah, _ = META[anim]
            olds = Image.open(before / f"{anim}.png").convert("RGBA")
            for r in range(8):
                box = (c * aw, r * ah, (c + 1) * aw, (r + 1) * ah)
                pair = [olds.crop(box), sheets[anim].crop(box)]
                bb = [p.getbbox() for p in pair]
                x0 = (min(b[0] for b in bb) + max(b[2] for b in bb)) // 2 - cw // 2
                y1 = max(b[3] for b in bb) + 1
                for k, im in enumerate(pair):
                    t = im.crop((x0, y1 - ch, x0 + cw, y1)).resize((cw * Z, ch * Z), Image.NEAREST)
                    sheet.alpha_composite(t, ((ci * (cw * 2 + gap) + k * cw) * Z, r * ch * Z))
        sheet.save(CHECK / "antes_depois.png")
        print("antes/depois ->", (CHECK / "antes_depois.png").relative_to(ROOT),
              "(colunas: Idle 0, Idle 3, Walk 0, Walk 1, Walk 3, Charge 0, Hurt 0; em cada uma antes | depois; linhas = direções 0..7)")
    cuts = [r for r in report if r[0] == "CORTE"]
    print("pixels cortados na borda:", len(cuts), cuts[:5])
    for anim in ANIMS:
        orig = Image.open(SRC / f"{anim}.png").convert("RGBA")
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
        hatc = {rgb(v) for v in HAT.values()}
        sc = {rgb(v) for v in RED + PINE}
        extra = [(x, y) for y in range(H) for x in range(W) if ps[x, y][3] and not po[x, y][3]]
        bad = [q for q in extra if ps[q][:3] not in hatc and not (
            ps[q][:3] == K and any(0 <= q[0] + i < W and 0 <= q[1] + j < H and ps[q[0] + i, q[1] + j][3]
                                   and ps[q[0] + i, q[1] + j][:3] in hatc
                                   for i in (-1, 0, 1) for j in (-1, 0, 1)))]
        lone = []
        for y in range(H):
            for x in range(W):
                if ps[x, y][3] and ps[x, y][:3] in sc and ps[x, y][:3] not in hatc:
                    nb = sum(1 for nx, ny in N4(x, y) if 0 <= nx < W and 0 <= ny < H and ps[nx, ny][3]
                             and ps[nx, ny][:3] in sc)
                    if nb == 0:
                        lone.append((x, y))
        print(f"  {anim}: fora da máscara (sem ser cartola) {len(bad)} {bad[:4]}; "
              f"pixel de cachecol solto {len(lone)} {lone[:4]}")
        print(f"  {anim}: bordas novas sem contorno {len(new_gaps)} {sorted(new_gaps)[:4]}; "
              f"cores originais que ficaram {left}")
        Z = 3
        bg = Image.new("RGBA", ((W * 2 + 8) * Z, H * Z), (70, 90, 120, 255))
        bg.alpha_composite(orig.resize((W * Z, H * Z), Image.NEAREST), (0, 0))
        bg.alpha_composite(sk.resize((W * Z, H * Z), Image.NEAREST), ((W + 8) * Z, 0))
        bg.save(CHECK / f"{anim}.png")


def main():
    args = sys.argv[1:]
    sheets, report = build()
    for anim, im in sheets.items():
        save_png(im, OUT / f"{anim}.png")
        save_png(im, OUT / "s" / f"{anim}.png")
    if "--check" in args:
        check(sheets, report)
    if "--apply" in args:
        dst = SRC / SKIN_ID
        for anim, im in sheets.items():
            save_png(im, dst / f"{anim}.png")
            save_png(im, dst / "s" / f"{anim}.png")
        print("gravado em", dst.relative_to(ROOT))
    print("ok ->", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
