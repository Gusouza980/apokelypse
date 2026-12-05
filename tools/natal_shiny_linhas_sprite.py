#!/usr/bin/env python3
"""Prévia das SHINY escolhidas das skins de Natal em toda a linha evolutiva (quadro 0 do Idle, de frente).

Escolhas do dono (tools/natal_shiny_ideias_sprite.py):
  Pão de Mel       -> "Chocolate com Glacê de Ouro"  Pichu (172) -> Pikachu (25) -> Raichu (26)
  Suéter Natalino  -> "Noite de Natal"               Caterpie (10) -> Metapod (11) -> Butterfree (12)
  Boneco de Neve   -> "Bala de Menta"                Munchlax (446) -> Snorlax (143)
  Floco de Neve    -> "Geada Dourada"                Celebi (251)

A receita é por papel de cor: cada cor da skin normal de cada forma (o quadro 0
de assets/pokemon/<dex>/<skin>/Idle.png) vira a cor da shiny escolhida, com os
mesmos detalhes (listras de bala, brilho dourado, pontinhos de estrela...). A
forma do meio de cada linha que já tinha a ideia (Pikachu, Caterpie, Munchlax,
Celebi) sai pixel a pixel igual à opção escolhida; o script confere.

  python3 tools/natal_shiny_linhas_sprite.py            # prévias: tools/out/natal-shiny-linhas/<linha>/<dex>.png
  python3 tools/natal_shiny_linhas_sprite.py --check    # + folhas completas em tools/out/natal-shiny-linhas/folhas/<dex>/
                                                        #   e conferências ampliadas em .../_check/
  python3 tools/natal_shiny_linhas_sprite.py --apply    # + grava as folhas shiny em assets/pokemon/<dex>/<skin>/s/
  (pode passar dex para limitar: ... --check 25 26)

Folhas completas: a mesma receita em cada quadro de cada animação, a partir da
folha normal da skin (assets/pokemon/<dex>/<skin>/<Anim>.png) e do original
(para saber o que era olho, cauda amarela etc.). Detalhes de posição seguem o
desenho do quadro: brilho dourado acima do olho direito (Pão de Mel); cauda e
floco dourados do Caterpie pela mancha amarela que termina em ponta e pelo
floco da skin; floco e ponta do Metapod pela ponta do casulo; estrelas da
Butterfree pela coluna dos olhos; listras de bala com a fase presa à borda da
aba da cartola (não andam entre quadros); floco do Celebi pela mesma pintura do
gerador do Floco. Efeitos soltos sem contorno ficam como na skin normal.
Prévia: tools/preview_shiny_linhas_natal.html. Não grava nada em assets/.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out" / "natal-shiny-linhas"
IDEIAS = ROOT / "tools" / "out" / "natal-shiny"
K = (0, 0, 0)
WHITE = (255, 255, 255)

# G.SPRITE_META[dex].a.Idle: w, h
SIZE = {172: (32, 48), 25: (40, 56), 26: (40, 56), 10: (32, 32), 11: (32, 40), 12: (32, 56),
        446: (24, 40), 143: (32, 64), 251: (24, 56)}
NOMES = {172: "Pichu", 25: "Pikachu", 26: "Raichu", 10: "Caterpie", 11: "Metapod", 12: "Butterfree",
         446: "Munchlax", 143: "Snorlax", 251: "Celebi"}


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def hexc(c):
    return "#%02x%02x%02x" % c


def frame0(path, w, h):
    im = Image.open(path).convert("RGBA").crop((0, 0, w, h))
    px = im.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


def N8(x, y):
    return [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]


def recolor(base, cmap, skip=()):
    out = dict(base)
    for p, c in base.items():
        if p in skip:
            continue
        h = hexc(c)
        if h in cmap:
            out[p] = rgb(cmap[h])
    return out


def eye_whites(base, orig):
    """Brilho do olho: branco no original e ainda branco na skin."""
    return {p for p, c in base.items() if c == WHITE and orig.get(p) == WHITE}


def dot(out, base, p, col, allowed):
    if p in base and hexc(base[p]) in allowed:
        out[p] = rgb(col)
        return True
    return False


def dot_near(out, base, p, col, allowed, r=2):
    """Põe o brilho no pixel permitido mais perto de p (até r px)."""
    cands = [(abs(dx) + abs(dy), (p[0] + dx, p[1] + dy)) for dx in range(-r, r + 1) for dy in range(-r, r + 1)]
    for _, q in sorted(cands):
        if dot(out, base, q, col, allowed):
            return q
    return None


# ==========================================================================
# Pão de Mel -> "Chocolate com Glacê de Ouro"
# ==========================================================================
PAO = {
    "#dc9048": "#8c5030", "#b06430": "#5c3020", "#7c4424": "#341810",   # massa -> chocolate amargo
    "#5a2c1a": "#1c0c06",                                                 # 4º tom do Raichu
    "#ffffff": "#ffe8a0", "#dee6f2": "#e0b860",                           # glacê -> creme dourado
    "#ff6c8c": "#e83c6c", "#ffb4c8": "#ff8cb0",                           # bochechas de framboesa
    "#ff8c98": "#ff9cb0", "#e82838": "#d01c48", "#a01428": "#7c0828",     # botão rubi
    "#8ce890": "#9cf0b0", "#3cb050": "#18a058", "#1c7838": "#0c5c30",     # botão esmeralda
    # barriga do Raichu (massa clara) -> chocolate ao leite
    "#fce0b0": "#d8a070", "#f2c286": "#b87c50", "#dc9c5c": "#9c6038",
}


def pao(dex, base, orig):
    eyes = eye_whites(base, orig)
    out = recolor(base, PAO, skip=eyes)
    # brilho dourado no alto da cabeça: 2 px acima do olho da direita (Pikachu: (22, 17))
    ex = max(eyes, key=lambda p: (p[0], -p[1]))
    dot_near(out, base, (ex[0], ex[1] - 2), "#fff0c0", {"#dc9048"})
    return out


# ==========================================================================
# Suéter Natalino -> "Noite de Natal"
# ==========================================================================
NOITE = {
    # lã vermelha -> azul-meia-noite
    "#ec5a60": "#4a5cb0", "#d8343c": "#2c3c8c", "#8c1828": "#182058", "#f8a0a0": "#7c8cd8",
    # verde -> pinheiro azulado
    "#5cc458": "#3cb0a0", "#2c9048": "#1c7c78", "#1c5c38": "#0c4c4c", "#a8e8a0": "#80e0d0",
    # zigue-zague -> prata
    "#ffffff": "#eef2fc", "#c8d4e8": "#9ca8c8",
}
GOLD = {"L": "#fff4a0", "M": "#ffd040", "D": "#b07818", "FLAKE": "#ffd848"}
NAVY = {"#d8343c", "#8c1828"}


def sueter(dex, base, orig):
    if dex == 12:
        reds = {(255, 135, 95), (215, 63, 0), (159, 0, 0)}
        eyes = {p for p, c in base.items() if c == WHITE and orig.get(p) == WHITE
                and any(orig.get(q) in reds for q in N8(*p))}
    else:
        eyes = eye_whites(base, orig)
    out = recolor(base, NOITE, skip=eyes)
    if dex == 10:
        # cauda acesa como a estrela da árvore + floco dourado + 2 estrelinhas na lã
        tipmap = {"#5cc458": GOLD["L"], "#2c9048": GOLD["M"], "#1c5c38": GOLD["D"]}
        for p, c in base.items():
            if p[1] <= 8 and hexc(c) in tipmap:
                out[p] = rgb(tipmap[hexc(c)])
        for p in ((15, 9), (14, 10), (16, 10), (15, 11)):
            out[p] = rgb(GOLD["FLAKE"])
        for p in ((13, 17), (18, 10)):
            dot(out, base, p, "#ffffff", NAVY)
    elif dex == 11:
        # o floco da ponta do casulo vira a estrela dourada; a pontinha da ponta acende
        for p in ((15, 10), (14, 11), (16, 11), (15, 12)):
            out[p] = rgb(GOLD["FLAKE"])
        for p, c in base.items():
            if c == WHITE and orig.get(p) == WHITE and p[1] <= 9:     # brilho da ponta
                out[p] = rgb(GOLD["L"])
        for p in ((12, 14), (19, 13)):
            dot_near(out, base, p, "#ffffff", NAVY | {"#ec5a60"})
    elif dex == 12:
        # estrelinhas na lã das asas (uma em cada asa) e brilho dourado no meio da faixa
        for p in ((8, 12), (23, 12)):
            dot_near(out, base, p, "#ffffff", NAVY)
        for p in ((10, 23), (21, 23)):
            dot_near(out, base, p, GOLD["FLAKE"], {"#ec5a60", "#d8343c"})
    return out


# ==========================================================================
# Boneco de Neve -> "Bala de Menta"
# ==========================================================================
MENTA = {
    "#f4f8ff": "#f2fff9", "#e4eef8": "#e2faf0", "#dce8f8": "#ccf4e4", "#b4c8e4": "#96dcc4",
    "#8ca0c4": "#58b496", "#a8bcd8": "#88ceb6", "#d8e4f4": "#e0f8ee",
    "#4cac54": "#78e0b8", "#2c7c40": "#2c9c78", "#1c5434": "#1c6c50",
    "#2c2830": "#4c1c1c",
}
STRIPE = {"#e8343c": "#ffffff", "#b81c34": "#f0d8dc", "#7c1028": "#d8b8c0"}


def boneco(dex, base, orig):
    out = recolor(base, MENTA)
    hat_y = 9 if dex == 446 else 14          # abaixo disso: rosto e corpo
    for p, c in base.items():
        h = hexc(c)
        if h in STRIPE and p[0] % 2 == 0:
            out[p] = rgb(STRIPE[h])         # faixa da cartola e cachecol listrados de bala
        if h == "#585868" and p[1] >= hat_y:
            out[p] = rgb("#8c4c3c")         # brilho do olho de chocolate
    return out


# ==========================================================================
# Floco de Neve -> "Geada Dourada"
# ==========================================================================
def celebi(dex, base, orig):
    flake_c = (11, 14)
    flake = {(11 + dx, 14 + dy) for dx, dy in [(-2, -2), (0, -2), (2, -2), (-1, -1), (0, -1), (1, -1),
             (-2, 0), (-1, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (-2, 2), (0, 2), (2, 2)]}
    cmap = {"#2c5cb0": "#c87c28", "#5c9ce4": "#f0a848", "#a8d4f8": "#ffd890", "#e8f6ff": "#fff4dc",
            "#a0d0f8": "#ffe0a8", "#d8f0ff": "#fff0cc", "#ffffff": "#fffaf0",
            "#8c6ce0": "#ff6c8c", "#3c2c8c": "#a83058", "#2c1c64": "#6c1c3c"}
    out = recolor(base, cmap, skip={(8, 19), (14, 19), flake_c} | flake)
    for p in flake:
        out[p] = rgb("#e86c1c")
    return out


LINHAS = [
    {"id": "pao-de-mel", "skin": "pao-de-mel", "skin_nome": "Pão de Mel",
     "shiny_nome": "Chocolate com Glacê de Ouro", "dex": [172, 25, 26], "fn": pao,
     "ideia": ("pikachu", "chocolate-ouro", 25),
     "frase": "Chocolate amargo, glacê de creme dourado, bochechas de framboesa e botões de rubi e "
              "esmeralda; o Raichu ganha barriga de chocolate ao leite e o tom mais escuro da massa."},
    {"id": "sueter-natalino", "skin": "sueter-natalino", "skin_nome": "Suéter Natalino",
     "shiny_nome": "Noite de Natal", "dex": [10, 11, 12], "fn": sueter,
     "ideia": ("caterpie", "noite-de-natal", 10),
     "frase": "Lã azul-meia-noite, verde-pinheiro azulado, zigue-zague de prata e o dourado da "
              "estrela: cauda e floco no Caterpie, floco e ponta no Metapod, brilho na faixa da Butterfree."},
    {"id": "boneco-de-neve", "skin": "boneco-de-neve", "skin_nome": "Boneco de Neve",
     "shiny_nome": "Bala de Menta", "dex": [446, 143], "fn": boneco,
     "ideia": ("munchlax", "bala-de-menta", 446),
     "frase": "Sombras verde-menta na neve, faixa da cartola e cachecol listrados de vermelho e "
              "branco e olhos e botões de chocolate; no Snorlax a cartola maior ganha as mesmas listras."},
    {"id": "floco-de-neve", "skin": "floco-de-neve", "skin_nome": "Floco de Neve",
     "shiny_nome": "Geada Dourada", "dex": [251], "fn": celebi,
     "ideia": ("celebi", "geada-dourada", 251),
     "frase": "Geada ao nascer do sol: pele pêssego e dourada, asas creme, floco laranja e olhos rosados."},
]

# Região mostrada na prévia (o quadro tem muito vazio)
VIEW = {172: [4, 6, 28, 32], 25: [8, 6, 34, 35], 26: [4, 4, 38, 38], 10: [6, 0, 26, 24],
        11: [4, 4, 28, 30], 12: [2, 0, 30, 30], 446: [0, 0, 24, 26], 143: [0, 0, 32, 41],
        251: [0, 3, 24, 31]}


def save_indexed(pm, w, h, path):
    cols = []
    for c in pm.values():
        if c not in cols:
            cols.append(c)
    assert len(cols) < 255
    im = Image.new("P", (w, h), 0)
    flat = [0, 0, 0]
    for c in cols:
        flat += list(c)
    im.putpalette(flat + [0] * (768 - len(flat)))
    idx = {c: i + 1 for i, c in enumerate(cols)}
    px = im.load()
    for p, c in pm.items():
        px[p] = idx[c]
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, transparency=0)



# ==========================================================================
# FOLHAS COMPLETAS (--apply): a mesma receita em todos os quadros
# ==========================================================================
import sys  # noqa: E402

ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]
# G.SPRITE_META[dex].a: w, h, n
META = {
    10: {"Idle": (32, 32, 10), "Walk": (32, 32, 3), "Attack": (64, 64, 11), "Shoot": (32, 40, 8),
         "Charge": (24, 40, 10), "Hurt": (48, 56, 2), "Faint": (48, 56, 2)},
    11: {"Idle": (32, 40, 4), "Walk": (32, 48, 10), "Attack": (72, 80, 10), "Shoot": (32, 48, 13),
         "Charge": (24, 40, 10), "Hurt": (48, 64, 2), "Faint": (48, 64, 2)},
    12: {"Idle": (32, 56, 4), "Walk": (32, 56, 12), "Attack": (72, 80, 14), "Shoot": (40, 56, 16),
         "Charge": (32, 56, 10), "Hurt": (56, 72, 2), "Faint": (56, 72, 2)},
    25: {"Idle": (40, 56, 6), "Walk": (32, 40, 4), "Attack": (80, 80, 10), "Shoot": (40, 56, 11),
         "Charge": (40, 40, 10), "Hurt": (48, 64, 2), "Faint": (40, 40, 4)},
    26: {"Idle": (40, 56, 6), "Walk": (40, 48, 4), "Attack": (72, 80, 10), "Shoot": (40, 56, 11),
         "Charge": (40, 48, 10), "Hurt": (56, 64, 2), "Faint": (40, 48, 4)},
    143: {"Idle": (32, 64, 6), "Walk": (32, 48, 4), "Attack": (64, 88, 10), "Shoot": (40, 56, 12),
          "Charge": (32, 48, 10), "Hurt": (48, 64, 2), "Faint": (48, 64, 2)},
    172: {"Idle": (32, 48, 4), "Walk": (32, 48, 8), "Attack": (72, 80, 10), "Shoot": (72, 80, 10),
          "Charge": (24, 40, 10), "Hurt": (40, 48, 2), "Faint": (32, 40, 4)},
    251: {"Idle": (24, 56, 6), "Walk": (24, 48, 8), "Attack": (72, 80, 16), "Shoot": (40, 64, 13),
          "Charge": (24, 48, 10), "Hurt": (48, 72, 2), "Faint": (32, 48, 4)},
    446: {"Idle": (24, 40, 4), "Walk": (24, 40, 4), "Attack": (64, 80, 13), "Shoot": (32, 48, 12),
          "Charge": (24, 40, 10), "Hurt": (40, 56, 2), "Faint": (40, 40, 4)},
}
LINE_OF = {d: L for L in LINHAS for d in L["dex"]}


def comps8(pts):
    pts = set(pts)
    seen, out = set(), []
    for p in pts:
        if p in seen:
            continue
        comp, st = {p}, [p]
        seen.add(p)
        while st:
            for q in N8(*st.pop()):
                if q in pts and q not in seen:
                    seen.add(q)
                    comp.add(q)
                    st.append(q)
        out.append(comp)
    out.sort(key=len, reverse=True)
    return out


def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def crop_pm(sheet, w, h, r, c):
    fr = sheet.crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


# ---- receitas por quadro (base = quadro da skin normal, orig = quadro original) ----
def frame_pao(dex, base, orig, body, r):
    eyes = {p for p in body if base[p] == WHITE and orig.get(p) == WHITE}
    out = recolor({p: base[p] for p in body}, PAO, skip=eyes)
    if eyes:
        ex = max(eyes, key=lambda p: (p[0], -p[1]))
        dot_near(out, base, (ex[0], ex[1] - 2), "#fff0c0", {"#dc9048"})
    return out


CAT_YELLOW = {(255, 247, 0), (223, 183, 0), (167, 111, 0)}
CAT_BODY = {(95, 183, 39), (39, 135, 0), (215, 239, 167), (159, 207, 111)}
CAT_ANT = {(159, 0, 0), (255, 135, 95)}
SKIN_GREENS = {"#5cc458", "#2c9048", "#1c5c38"}


def frame_sueter(dex, base, orig, body, r):
    sub = {p: base[p] for p in body}
    if dex == 12:
        reds = {(255, 135, 95), (215, 63, 0), (159, 0, 0)}
        eyes = {p for p in body if base[p] == WHITE and orig.get(p) == WHITE
                and any(orig.get(q) in reds for q in N8(*p))}
    else:
        eyes = {p for p in body if base[p] == WHITE and orig.get(p) == WHITE}
    out = recolor(sub, NOITE, skip=eyes)
    if dex == 10:
        # cauda: das manchas amarelas do original, a que fica mais longe da antena
        # vermelha (a cabeça); as outras são as manchas do corpo, que ficam verdes
        ys = [p for p in body if orig.get(p) in CAT_YELLOW]
        ant = [p for p in body if orig.get(p) in CAT_ANT]
        tail = set()
        if ys and ant:
            def far(comp):
                return min(max(abs(p[0] - a[0]), abs(p[1] - a[1])) for p in comp for a in ant)
            def solid(q):
                return q in body and base[q] != K

            def tipped(comp):     # termina em ferrão: ponta de 1 px de largura por 2 px ou mais
                for p in comp:
                    nb = [q for q in N4(*p) if solid(q)]
                    if len(nb) != 1:
                        continue
                    q = nb[0]
                    dx, dy = q[0] - p[0], q[1] - p[1]
                    side = [(q[0] + dy, q[1] + dx), (q[0] - dy, q[1] - dx)]
                    if not any(solid(t) for t in side):
                        return True
                return False
            cands = [cp for cp in comps8(ys) if tipped(cp)]
            if cands:
                best = max(cands, key=far)
                if far(best) >= 4:
                    tail = best
        near = {p for p in body if hexc(base[p]) in SKIN_GREENS
                and any(abs(p[0] - t[0]) <= 2 and abs(p[1] - t[1]) <= 2 and
                        max(abs(p[0] - t[0]), abs(p[1] - t[1])) <= 2 for t in tail)
                and any(q in tail or (abs(q[0] - p[0]) <= 1 and q in tail) for q in
                        [(p[0], p[1] - 1), (p[0], p[1] - 2), (p[0], p[1] + 1), (p[0], p[1] + 2)])}
        tipmap = {"#5cc458": GOLD["L"], "#2c9048": GOLD["M"], "#1c5c38": GOLD["D"]}
        for p in tail | near:
            if hexc(base[p]) in tipmap:
                out[p] = rgb(tipmap[hexc(base[p])])
        # floco: branco da skin que no original era corpo (o zigue-zague vem da antena)
        tips = [p for p in body if orig.get(p) == (255, 247, 0)]
        if tips:
            tx, ty = min(tips, key=lambda p: (p[1], p[0]))
            cx, cy = tx, ty + 6
            cells = [(cx, cy - 1), (cx - 1, cy), (cx + 1, cy), (cx, cy + 1)]
            if all(base.get(q) == WHITE and orig.get(q) in CAT_BODY for q in cells):
                for q in cells:
                    out[q] = rgb(GOLD["FLAKE"])
                for dx, dy in ((-2, 7), (3, 0)):
                    dot(out, base, (cx + dx, cy + dy), "#ffffff", NAVY)
    elif dex == 11:
        top = min(y for _, y in body)
        row = sorted(x for x, y in body if y == top)
        tx, ty = row[len(row) // 2], top
        for p in eyes:
            if max(abs(p[0] - tx), abs(p[1] - ty)) <= 3:
                out[p] = rgb(GOLD["L"])                  # brilho da ponta acende
        cx, cy = tx, ty + 4
        cells = [(cx, cy - 1), (cx - 1, cy), (cx + 1, cy), (cx, cy + 1)]
        if all(base.get(q) == WHITE and orig.get(q) != WHITE for q in cells):
            for q in cells:
                out[q] = rgb(GOLD["FLAKE"])
            for dx, dy in ((-3, 3), (4, 2)):
                dot_near(out, base, (cx + dx, cy + dy), "#ffffff", NAVY | {"#ec5a60"})
    elif dex == 12:
        F_EYES = {(255, 135, 95), (215, 63, 0), (159, 0, 0)}
        F_BLUE = {(127, 207, 255), (31, 159, 231)}
        ey_px = [p for p in body if orig.get(p) in F_EYES]
        blue = [p for p in body if orig.get(p) in F_BLUE]
        if ey_px:
            sx0, sx1 = min(x for x, _ in ey_px), max(x for x, _ in ey_px)
            ey = min(y for _, y in ey_px)
            bx = [x for x, y in blue if y >= ey]
            if bx:
                sx0, sx1 = min(sx0, min(bx)), max(sx1, max(bx))
        else:
            top = min(y for _, y in body)
            xs = [x for x, _ in body]
            ey = top + 12
            cxm = (min(xs) + max(xs)) // 2
            sx0, sx1 = cxm - 3, cxm + 2
        for p in ((sx0 - 5, ey - 6), (sx1 + 5, ey - 6)):
            dot_near(out, base, p, "#ffffff", NAVY)
        for p in ((sx0 - 3, ey + 5), (sx1 + 3, ey + 5)):
            dot_near(out, base, p, GOLD["FLAKE"], {"#ec5a60", "#d8343c"})
    return out


HAT_COLS = {(0x58, 0x58, 0x68), (0x3c, 0x38, 0x44), (0x22, 0x22, 0x2c)}
HAT_CORE = {(0x3c, 0x38, 0x44), (0x22, 0x22, 0x2c), (0xe8, 0x34, 0x3c), (0xb8, 0x1c, 0x34)}


def frame_boneco(dex, base, orig, body, r):
    out = recolor({p: base[p] for p in body}, MENTA)
    hat = {p for p in body if base[p] in HAT_COLS
           and (base[p] != (0x58, 0x58, 0x68) or any(base.get(q) in HAT_CORE for q in N8(*p)))}
    # fase das listras presa à aba (borda esquerda da cartola): não "anda" entre quadros
    left = min(x for x, _ in hat) if hat else 0
    for p in body:
        h = hexc(base[p])
        if h in STRIPE and (p[0] - left) % 2 == 1:
            out[p] = rgb(STRIPE[h])
        if base[p] == (0x58, 0x58, 0x68) and p not in hat:
            out[p] = rgb("#8c4c3c")
    return out


_CEL = None


def frame_celebi(dex, base, orig, body, r):
    global _CEL
    if _CEL is None:
        sys.path.insert(0, str(ROOT / "tools"))
        import natal_celebi_floco_sprite as cel
        _CEL = cel
    # onde o gerador do Floco pôs o floco neste quadro: roda a pintura com uma cor-sentinela
    ob = _CEL.components(orig)[0]
    keep = _CEL.FLAKE
    _CEL.FLAKE = (1, 2, 3)
    try:
        t = _CEL.paint(orig, ob, r, {})
    finally:
        _CEL.FLAKE = keep
    flake = {p for p, c in t.items() if c == (1, 2, 3)}
    center = {p for p, c in t.items() if c == WHITE and orig.get(p) != WHITE and p in flake | {
        q for f in flake for q in N8(*f)}}
    eyecols = {(0x8c, 0x6c, 0xe0), (0x3c, 0x2c, 0x8c), (0x2c, 0x1c, 0x64)}
    eyehl = {p for p in body if base[p] == WHITE and orig.get(p) == WHITE
             and any(base.get(q) in eyecols for q in N4(*p))}
    cmap = {"#2c5cb0": "#c87c28", "#5c9ce4": "#f0a848", "#a8d4f8": "#ffd890", "#e8f6ff": "#fff4dc",
            "#a0d0f8": "#ffe0a8", "#d8f0ff": "#fff0cc", "#ffffff": "#fffaf0",
            "#8c6ce0": "#ff6c8c", "#3c2c8c": "#a83058", "#2c1c64": "#6c1c3c",
            "#2c1c64": "#6c1c3c"}
    out = recolor({p: base[p] for p in body}, cmap, skip=eyehl | flake | center)
    for p in flake:
        if p in body:
            out[p] = rgb("#e86c1c")
    return out


FRAME_FN = {"pao-de-mel": frame_pao, "sueter-natalino": frame_sueter,
            "boneco-de-neve": frame_boneco, "floco-de-neve": frame_celebi}


def shiny_sheets(dex):
    L = LINE_OF[dex]
    pdir = ROOT / "assets" / "pokemon" / str(dex)
    sheets, stats = {}, {"efeitos": 0}
    for anim in ANIMS:
        w, h, n = META[dex][anim]
        sk = Image.open(pdir / L["skin"] / f"{anim}.png").convert("RGBA")
        og = Image.open(pdir / f"{anim}.png").convert("RGBA")
        assert sk.size == og.size == (w * n, h * 8), (dex, anim, sk.size)
        sheet = Image.new("RGBA", sk.size, (0, 0, 0, 0))
        px = sheet.load()
        for r in range(8):
            for c in range(n):
                base = crop_pm(sk, w, h, r, c)
                if not base:
                    continue
                orig = crop_pm(og, w, h, r, c)
                comps = comps8(base)
                # efeito solto = parte sem contorno preto (suor, risquinhos): fica como na skin normal
                body = set()
                for k, comp in enumerate(comps):
                    if k == 0 or any(base[p] == K for p in comp):
                        body |= comp
                    else:
                        stats["efeitos"] += len(comp)
                out = dict(base)
                out.update(FRAME_FN[L["id"]](dex, base, orig, body, r))
                for (x, y), col in out.items():
                    px[c * w + x, r * h + y] = (*col, 255)
        sheets[anim] = sheet
    return sheets, stats


def save_sheet(im, path):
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


def check_sheets(dex, sheets, stats):
    L = LINE_OF[dex]
    pdir = ROOT / "assets" / "pokemon" / str(dex)
    w, h, _ = META[dex]["Idle"]
    prev = Image.open(OUT / L["id"] / f"{dex}.png").convert("RGBA")
    f0 = sheets["Idle"].crop((0, 0, w, h))
    same = list(prev.getdata()) == list(f0.getdata())
    mapped = {"pao-de-mel": PAO, "sueter-natalino": NOITE, "boneco-de-neve": MENTA,
              "floco-de-neve": {"#2c5cb0": 1, "#5c9ce4": 1, "#a8d4f8": 1, "#e8f6ff": 1, "#a0d0f8": 1,
                                "#d8f0ff": 1}}[L["id"]]
    print(f"{NOMES[dex]} ({dex}): quadro 0 igual ao preview aprovado: {same}; pixels de efeito mantidos: {stats['efeitos']}")
    CHECK = OUT / "_check"
    CHECK.mkdir(parents=True, exist_ok=True)
    for anim in ANIMS:
        nk = Image.open(pdir / L["skin"] / f"{anim}.png").convert("RGBA")
        sh = sheets[anim]
        a = list(nk.getdata())
        b = list(sh.getdata())
        mask = all((p[3] >= 128) == (q[3] >= 128) for p, q in zip(a, b))
        outline = all((p[3] >= 128 and p[:3] == K) == (q[3] >= 128 and q[:3] == K) for p, q in zip(a, b))
        left = {}
        for p, q in zip(a, b):
            if q[3] >= 128 and p[:3] == q[:3] and hexc(p[:3]) in mapped:
                left[hexc(p[:3])] = left.get(hexc(p[:3]), 0) + 1
        print(f"  {anim}: tamanho {sh.size} máscara igual {mask} contorno igual {outline} "
              f"cores da skin normal que ficaram {left}")
        Z = 3
        W, H = sh.size
        bg = Image.new("RGBA", ((W * 2 + 8) * Z, H * Z), (70, 90, 120, 255))
        bg.alpha_composite(nk.resize((W * Z, H * Z), Image.NEAREST), (0, 0))
        bg.alpha_composite(sh.resize((W * Z, H * Z), Image.NEAREST), ((W + 8) * Z, 0))
        bg.save(CHECK / f"{dex}-{NOMES[dex].lower()}-{anim}.png")


def sheets_main(args):
    dexes = [int(a) for a in args if a.isdigit()] or [d for L in LINHAS for d in L["dex"]]
    for dex in dexes:
        sheets, stats = shiny_sheets(dex)
        L = LINE_OF[dex]
        for anim, im in sheets.items():
            save_sheet(im, OUT / "folhas" / str(dex) / f"{anim}.png")
        if "--check" in args:
            check_sheets(dex, sheets, stats)
        if "--apply" in args:
            dst = ROOT / "assets" / "pokemon" / str(dex) / L["skin"] / "s"
            for anim, im in sheets.items():
                save_sheet(im, dst / f"{anim}.png")
            print("  gravado em", dst.relative_to(ROOT))


def main():
    data = []
    for L in LINHAS:
        formas = []
        for dex in L["dex"]:
            w, h = SIZE[dex]
            pdir = ROOT / "assets" / "pokemon" / str(dex)
            base = frame0(pdir / L["skin"] / "Idle.png", w, h)
            orig = frame0(pdir / "Idle.png", w, h)
            osh = frame0(pdir / "s" / "Idle.png", w, h)
            out = L["fn"](dex, base, orig)
            assert set(out) == set(base) and all((out[p] == K) == (base[p] == K) for p in base)
            left = sorted({hexc(base[p]) for p in base if out[p] == base[p] and base[p] not in (K, WHITE)})
            od = OUT / L["id"]
            save_indexed(orig, w, h, od / f"{dex}-original.png")
            save_indexed(osh, w, h, od / f"{dex}-original-shiny.png")
            save_indexed(base, w, h, od / f"{dex}-skin.png")
            save_indexed(out, w, h, od / f"{dex}.png")
            formas.append({"dex": dex, "nome": NOMES[dex], "w": w, "h": h, "view": VIEW[dex]})
            print(f"{L['id']} {dex}: cores da skin que ficaram iguais: {left}")
        # a forma que já tinha a ideia sai igual à opção escolhida
        poke, oid, dex = L["ideia"]
        a = Image.open(IDEIAS / poke / f"{oid}.png").convert("RGBA")
        b = Image.open(OUT / L["id"] / f"{dex}.png").convert("RGBA")
        print(f"  {NOMES[dex]} igual à opção escolhida '{oid}': {list(a.getdata()) == list(b.getdata())}")
        data.append({"id": L["id"], "skin": L["skin_nome"], "shiny": L["shiny_nome"], "frase": L["frase"],
                     "formas": formas})
    (OUT / "dados.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
    if any(a in sys.argv for a in ("--apply", "--check", "--folhas")):
        sheets_main(sys.argv[1:])
