#!/usr/bin/env python3
"""Delibird Gigantamax (dex 225, forma "gmax") — chefe da Run de Natal.

Ficha: docs/ataques/ficha-delibird-gmax.md §1 (alternativa A). Parte das 7
folhas do Delibird (assets/pokemon/225/{Idle,Walk,Attack,Shoot,Charge,Hurt,
Faint}.png, 8 direções) e veste a forma Gigantamax:
  * saco de presentes gigante (vermelho, boca de pelúcia branca) transbordando
    caixas com fita (dourada / verde) e uma bengala doce — ocupa o lugar da
    cauda-saco e é o volume principal da silhueta;
  * gorro de Papai Noel com pompom sobre o topete vermelho;
  * cachecol listrado de bengala no pescoço, com ponta solta;
  * sino dourado no cachecol (vistas de frente);
  * vermelho mais profundo (#d8343c / #9a1c2a) e branco neve com sombra azulada.

Arte 1x (o jogo desenha em escala 3). O quadro cresce para caber o saco:
o meta (w, h, ax, ay por animação) é calculado aqui e gravado em
js/data/gmax-forms.js -> G.GMAX_FORM[225] (mesmo formato de G.SPRITE_META).
O ancla ao chão continua nos pés do Delibird.

Como funciona
-------------
Cada quadro é reconhecido como (pose-base, deslocamento), como no gerador do
Pão de Mel (tools/natal_pao_de_mel_sprite.py): as 10 poses-base por direção
(Idle 0/1, Walk 0/1/3, Shoot 4, Hurt 0, Faint 0/1/2) cobrem os 7 x 8 x n
quadros (Attack e Charge repetem o Walk deslocado). O ponto de apoio de tudo é
o TOPETE (crista vermelha do alto da cabeça), achado sozinho em cada pose:
  * gorro: base no alto do topete, ponta caída para trás;
  * cachecol e sino: deslocamento fixo por direção a partir do topete
    (andam com a cabeça no sobe-e-desce do Idle);
  * saco: idem, atrás do corpo nas vistas de frente/perfil e na frente nas de
    costas (de costas a cauda fica do lado da câmera).
Ajustes por pose (Hurt, Faint, Shoot) ficam em POSE_FIX. A cauda-saco branca
original sai SEMPRE (o saco vermelho é o único); onde a detecção automática
falha, ela é marcada à mão em TAIL_FIX (sementes/retângulos + retoque do corpo),
e o --test confere que nenhuma pose deixa a cauda branca à mostra.
Mesmo desenho de origem -> mesma pintura (cache por desenho normalizado),
então o Attack/Charge saem idênticos ao Walk deslocado, e o shiny sai com a
MESMA arte de adereços (só a pele do Delibird muda: rosa/roxo do shiny).
O shiny Faint é outra folha (= Hurt, 56x72 x2): "sa" no meta, como no 225.

  python3 tools/delibird_gmax_sprite.py            # gera em tools/out/delibird-gmax (+ _check/)
  python3 tools/delibird_gmax_sprite.py --apply    # + assets/pokemon/225/gmax/ (+ s/) e js/data/gmax-forms.js
  python3 tools/delibird_gmax_sprite.py --test     # testes de consistência (lê os assets gravados)
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
DEX = 225
SRC = ROOT / "assets" / "pokemon" / str(DEX)
DST = SRC / "gmax"
OUT = ROOT / "tools" / "out" / "delibird-gmax"
CHECK = OUT / "_check"
META_JS = ROOT / "js" / "data" / "gmax-forms.js"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]
CLEAR = (0, 0, 0, 0)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# --------------------------------------------------------------------------
# Paleta
# --------------------------------------------------------------------------
K = (0, 0, 0)
# Cores do Delibird original (normal) -> papel.
O_W, O_L, O_B, O_D, O_DD = (255, 255, 255), (191, 207, 247), (103, 135, 175), (79, 95, 151), (55, 63, 143)
O_R, O_RD = (215, 63, 0), (159, 0, 0)
O_Y0, O_Y1, O_Y2 = (255, 247, 0), (223, 183, 0), (167, 111, 0)
RED = (O_R, O_RD)
WHITE = (O_W, O_L, O_B, O_D, O_DD)
YELLOW = (O_Y0, O_Y1, O_Y2)

# Pele Gigantamax (folha normal): vermelho mais profundo, branco neve.
SKIN = {
    O_R: rgb("#d8343c"), O_RD: rgb("#9a1c2a"),
    O_W: rgb("#f4f8ff"), O_L: rgb("#c9d6ea"),
}

# Adereços (iguais no normal e no shiny).
P = {
    "#": K,
    # vermelho do saco e do gorro (rampa de 4)
    "H": rgb("#f0646a"), "R": rgb("#d8343c"), "r": rgb("#9a1c2a"), "q": rgb("#5c0f1c"),
    # pelúcia / neve (sombra azulada)
    "W": rgb("#f4f8ff"), "l": rgb("#c9d6ea"), "b": rgb("#8a9ec4"),
    # dourado (fita, sino)
    "Y": rgb("#fff3a0"), "G": rgb("#ffd23f"), "g": rgb("#d9800f"), "n": rgb("#8a4a08"),
    # verde pinheiro (caixa)
    "V": rgb("#6fe09a"), "E": rgb("#2fb86a"), "e": rgb("#1b7a44"),
}
ACC_COLORS = set(P.values())


def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def N8(x, y):
    return [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]


def flood(seed, ok, nb=N4):
    seen = {seed}
    st = [seed]
    while st:
        p = st.pop()
        for n in nb(*p):
            if n not in seen and ok(n):
                seen.add(n)
                st.append(n)
    return seen


# --------------------------------------------------------------------------
# Sprites dos adereços (desenhados por código, contorno automático)
# --------------------------------------------------------------------------
def outline(fill):
    """Contorno de 1 px por fora de `fill` (vizinhança N4)."""
    out = {}
    for p in fill:
        for n in N4(*p):
            if n not in fill:
                out[n] = K
    return out


def ascii_sprite(rows, ox, oy):
    """Sprite a partir de linhas de texto; (ox, oy) = célula de origem."""
    res = {}
    for y, line in enumerate(rows):
        for x, ch in enumerate(line):
            if ch != ".":
                res[(x - ox, y - oy)] = P[ch]
    return res


def box(x0, y0, w, h, fill, shade, light, ribbon, rshade, bow=True):
    """Caixa de presente com fita em cruz e laço. (x0, y0) = canto de cima-
    esquerda do contorno; w x h incluindo o contorno."""
    px = {}
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            edge = x in (x0, x0 + w - 1) or y in (y0, y0 + h - 1)
            px[(x, y)] = K if edge else fill
    ix0, ix1, iy0, iy1 = x0 + 1, x0 + w - 2, y0 + 1, y0 + h - 2
    for x in range(ix0, ix1 + 1):
        px[(x, iy0)] = light                       # tampa iluminada
    for y in range(iy0 + 1, iy1 + 1):
        px[(ix1, y)] = shade                       # lado na sombra
    cx = x0 + w // 2 - (1 if w % 2 == 0 else 0)
    for y in range(iy0, iy1 + 1):
        px[(cx, y)] = ribbon if y == iy0 else rshade if y > iy0 + 2 else ribbon
    ry = iy0 + 2
    if ry <= iy1:
        for x in range(ix0, ix1 + 1):
            px[(x, ry)] = rshade if x == ix1 else ribbon
        px[(cx, ry)] = ribbon
    if bow:
        # laço: duas alças de 1 px com contorno, sobre a tampa
        for dx, ch in ((-2, K), (-1, ribbon), (0, K), (1, ribbon), (2, K)):
            px[(cx + dx, y0 - 1)] = ch
        for dx in (-2, -1, 1, 2):
            px.setdefault((cx + dx, y0 - 2), K)
        px[(cx, y0)] = K
    return px


def cane(x0, y0, length):
    """Bengala doce: gancho para a direita, haste para baixo, listras de 1 px."""
    rows = [
        ".####.",
        "#WRWR#",
        "#R##W#",
        "#W#.#.",
    ]
    for i in range(length):
        rows.append("#R#" if i % 2 == 0 else "#W#")
    return {(x + x0, y + y0): c for (x, y), c in ascii_sprite(rows, 0, 0).items()}


def sack(tipped=False):
    """Saco gigante. Origem (0, 0) = centro da base do saco (no chão).
    Devolve dict pixel -> cor."""
    BH = 15
    hw = [8, 9, 10, 10, 11, 11, 11, 11, 11, 11, 10, 10, 9, 8, 6]
    assert len(hw) == BH
    bag = set()
    for i, w in enumerate(hw):
        y = i - (BH - 1)
        for x in range(-w, w + 1):
            bag.add((x, y))
    edge = {p for p in bag if any(n not in bag for n in N4(*p))}
    px = {}
    for (x, y) in bag:
        i = y + BH - 1
        w = hw[i]
        u = x / (w + 0.5)
        if (x, y) in edge:
            px[(x, y)] = K
            continue
        c = "R"
        # luz de cima-esquerda: mancha clara oval no ombro esquerdo
        if -0.78 <= u <= -0.30 and 2 <= i <= 8 and not (i == 2 and u < -0.6) and not (i == 8 and u < -0.6):
            c = "H"
        # sombra: lado direito e faixa de baixo
        if u >= 0.55 or i >= BH - 4 or (u >= 0.35 and i >= BH - 7):
            c = "r"
        px[(x, y)] = P[c]
    # sombra mais escura colada no contorno de baixo/direita
    for (x, y) in bag:
        if (x, y) in edge:
            continue
        i = y + BH - 1
        if (x + 1, y) in edge and x > 0 or (x, y + 1) in edge and x > -hw[i] // 2:
            px[(x, y)] = P["q"]
    # dobras do pano que descem da boca (franzido)
    for (x, i) in ((-4, 1), (-4, 2), (-5, 3), (3, 1), (3, 2), (4, 3), (4, 4), (-1, 1), (0, 2)):
        y = i - (BH - 1)
        if (x, y) in px and px[(x, y)] != K:
            px[(x, y)] = P["r"] if px[(x, y)] != P["r"] else P["q"]
    top = -(BH - 1)          # 1ª linha do saco

    # presentes saindo da boca (atrás da pelúcia)
    gifts = {}
    gifts.update(cane(4, top - 11, 9))
    gifts.update(box(-9, top - 8, 9, 8, P["G"], P["g"], P["Y"], P["R"], P["r"]))
    gifts.update(box(0, top - 6, 8, 7, P["E"], P["e"], P["V"], P["G"], P["g"]))
    # pelúcia da boca: 2 linhas de pelo (clara em cima, sombra com tufos)
    cuff = set()
    cy0 = top - 3
    for y in range(cy0, cy0 + 4):
        r = 9 if y in (cy0, cy0 + 3) else 10
        for x in range(-r, r + 1):
            cuff.add((x, y))
    cpx = {}
    for p in cuff:
        x, y = p
        if any(n not in cuff for n in N4(*p)):
            cpx[p] = K
        elif y == cy0 + 1:
            cpx[p] = P["l"] if x >= 7 else P["W"]
        else:
            cpx[p] = P["b"] if x >= 7 or (x + 2) % 4 == 0 else P["l"]
    res = dict(px)
    res.update(gifts)
    res.update(cpx)
    if tipped:
        res = {(y, -x): c for (x, y), c in res.items()}
    return res


def hat(flop):
    """Gorro de Papai Noel. Origem = centro do alto do topete (linha do
    contorno de cima do topete). flop: +1 ponta para a direita, -1 esquerda."""
    rows = [
        "........###",
        ".......#WWl#",
        "...#####Wlb#",
        "..#HRRRr####",
        ".#HRRRRr#...",
        ".#HRRRRRr#..",
        "#WWWWWWWWl#.",
        "#lWWWWWWlbb#",
        ".##########.",
    ]
    spr = ascii_sprite(rows, 5, 7)
    if flop < 0:
        spr = {(-x, y): c for (x, y), c in spr.items()}
        # luz continua da esquerda: troca realce/sombra do cone espelhado
        sw = {P["H"]: P["r"], P["r"]: P["H"]}
        spr = {p: sw.get(c, c) for p, c in spr.items()}
    return spr


def bell():
    return ascii_sprite([
        "..#..",
        ".#Y#.",
        "#YGg#",
        "#Ggn#",
        "#####",
    ], 2, 0)


# --------------------------------------------------------------------------
# Leitura das folhas
# --------------------------------------------------------------------------
def sprite_meta():
    txt = (ROOT / "js" / "data" / "sprites-meta.js").read_text()
    m = re.search(rf"^\s*{DEX}: (\{{.*\}}),?\s*$", txt, re.M)
    return json.loads(m.group(1))


META = sprite_meta()


def gmeta(anim, shiny):
    if shiny and anim in META.get("sa", {}):
        return META["sa"][anim]
    return META["a"][anim]


def load_rgba(path):
    return Image.open(path).convert("RGBA")


def pixmap(fr):
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(fr.height) for x in range(fr.width) if px[x, y][3] >= 128}


def norm(pm):
    mx = min(p[0] for p in pm)
    my = min(p[1] for p in pm)
    return frozenset(((x - mx, y - my), c) for (x, y), c in pm.items()), (mx, my)


def split_fx(pm):
    """(corpo, efeitos): pedaço sem nenhum pixel preto (riscos de susto do
    Hurt) fica com a cor original, por cima de tudo."""
    body, fx = {}, {}
    seen = set()
    for p in pm:
        if p in seen:
            continue
        comp = flood(p, lambda n: n in pm, N8)
        seen |= comp
        dst = body if any(pm[q] == K for q in comp) else fx
        for q in comp:
            dst[q] = pm[q]
    return body, fx


def shiny_map():
    """Cor shiny -> cor normal (mesmo desenho, outra paleta)."""
    mp = {}
    for a in ANIMS:
        n, s = load_rgba(SRC / f"{a}.png"), load_rgba(SRC / "s" / f"{a}.png")
        if n.size != s.size:
            continue
        pn, ps = n.load(), s.load()
        for y in range(n.height):
            for x in range(n.width):
                if pn[x, y][3] >= 128 and ps[x, y][3] >= 128:
                    mp.setdefault(ps[x, y][:3], pn[x, y][:3])
    return mp


class Sheets:
    def __init__(self, shiny):
        self.shiny = shiny
        sub = "s/" if shiny else ""
        self.img = {a: load_rgba(SRC / f"{sub}{a}.png") for a in ANIMS}
        self.mp = shiny_map() if shiny else {}

    def dims(self, anim):
        m = gmeta(anim, self.shiny)
        return m["w"], m["h"], m["n"]

    def frame(self, anim, row, col):
        """(pixmap em cores NORMAIS para reconhecer, pixmap original)."""
        w, h, _ = self.dims(anim)
        pm = pixmap(self.img[anim].crop((col * w, row * h, (col + 1) * w, (row + 1) * h)))
        if not self.shiny:
            return pm, pm
        return {p: self.mp.get(c, c) for p, c in pm.items()}, pm


# --------------------------------------------------------------------------
# Poses-base e ajustes por direção
# --------------------------------------------------------------------------
BASES = {"A": ("Idle", 0), "B": ("Idle", 1), "C": ("Walk", 0), "D": ("Walk", 1), "E": ("Walk", 3),
         "F": ("Shoot", 4), "G": ("Hurt", 0), "H": ("Faint", 0), "I": ("Faint", 1), "J": ("Faint", 2)}

# Por direção (0 Down · 1 DownRight · 2 Right · 3 UpRight · 4 Up · 5 UpLeft · 6 Left · 7 DownLeft):
#   sack:  (dx, dy) da base do saco a partir do topete; z "back"/"front"
#   flop:  lado em que cai a ponta do gorro
#   scarf: (dy, x_esq, x_dir) faixa do cachecol (relativo ao topete), ponta: lado
#   bell:  (dx, dy) do sino, ou None
DIRS = {
    0: {"sack": (8, 21), "flop": 1, "scarf": (11, -5, 5, -1), "bell": (0, 15)},
    1: {"sack": (8, 21), "flop": -1, "scarf": (13, -6, 6, -1), "bell": (2, 15)},
    2: {"sack": (-8, 20), "flop": -1, "scarf": (11, -5, 7, -1), "bell": (6, 13)},
    3: {"sack": (-8, 20), "flop": -1, "scarf": (10, -6, 6, -1), "bell": None},
    4: {"sack": (-7, 21), "flop": 1, "scarf": (10, -7, 7, 1), "bell": None},
    5: {"sack": (4, 21), "flop": 1, "scarf": (10, -6, 6, 1), "bell": None},
    6: {"sack": (8, 20), "flop": 1, "scarf": (11, -7, 5, 1), "bell": (-6, 13)},
    7: {"sack": (8, 21), "flop": 1, "scarf": (13, -6, 6, 1), "bell": (-2, 15)},
}
POSE_FIX = {
    # Shoot 4 de lado-esquerda: cabeça jogada para trás, topete escondido
    (6, "F"): {"c": (16, 9), "scarf": (13, -7, 5, 1), "bell": None},
    # caído: sem sino; deitado (J) também sem cachecol
    (6, "I"): {"bell": None}, (2, "I"): {"bell": None},
    # deitado (J): o saco fica atrás das pernas, longe do corpo (vermelho
    # sobre vermelho não se lê)
    (6, "J"): {"bell": None, "scarf": None, "sack": (15, 16), "tail_top": 0},
    (2, "J"): {"bell": None, "scarf": None, "sack": (-15, 16), "tail_top": 0},
}
# Cauda-saco branca original marcada à mão onde a detecção automática não a
# tira (ver marked_tail / apply_patch): coordenadas relativas ao canto do
# desenho (min x, min y do corpo da pose-base).
TAIL_FIX = {
    # Idle de lado-esquerda: a cauda passa por baixo e na frente do corpo;
    # sai e ganha barriga + pés (como no Walk da mesma direção)
    (6, "A"): {"tail": [(5, 21)], "patch": [(6, 20, [
        ".##rrrRRRRRRr#",
        "..#rrrrRRRRrr#",
        "..#rrrrrrrrr##",
        "..#nyn###nyn#.",
        ".#yyyyn#yyyyn#",
        ".#############",
    ])]},
    (6, "B"): {"tail": [(8, 24, 0, 18, 40, 40)], "patch": [(5, 21, [
        "..#RRr#rRRRRr#",
        "..#rr#rrRRRrr#",
        "..##rrrrrrrr##",
        "..#nyn###nyn#.",
        ".#yyyyn#yyyyn#",
        ".#############",
    ])]},
    # Hurt (cauda jogada para o lado/para trás): sai inteira
    (0, "G"): {"tail": [(23, 6)]}, (1, "G"): {"tail": [(5, 15)]}, (2, "G"): {"tail": [(5, 20)]},
    (3, "G"): {"tail": [(8, 25)]}, (4, "G"): {"tail": [(3, 25)]},
    (5, "G"): {"tail": [(15, 25)]}, (6, "G"): {"tail": [(20, 21)]},
    (7, "G"): {"tail": [(26, 16)]},
    # Faint deitado: cachecol na diagonal do pescoço (entre a cabeça e o corpo)
    (6, "J"): {"acc_patch": [(6, 8, [
        ".........#Rr#",
        "........#Rr#.",
        "........#Wl#.",
        ".......#Wl#..",
        "......#Rr#...",
        ".....#Rr#....",
        "....#Wl#.....",
        "...#Wl#......",
        "..#Rr#.......",
        ".#Rr#........",
        "#Wl#.........",
    ]), (8, 13, [
        "..#..",
        ".#Y#.",
        "#YGg#",
        "#Ggn#",
        "#####",
    ])]},
}


def mirror_fix(fix, width):
    """Mesma marcação para o desenho espelhado (largura `width` do corpo)."""
    res = {}
    for k in ("patch", "acc_patch"):
        if k in fix:
            res[k] = [(width - x - len(rows[0]), y, [r[::-1] for r in rows]) for x, y, rows in fix[k]]
    return res


# Faint deitado para a direita (linha 2) = espelho do da linha 6 (36 px)
TAIL_FIX[(2, "J")] = mirror_fix(TAIL_FIX[(6, "J")], 36)
HAT_DY = 3   # o gorro desce sobre o topete (a aba fica logo acima dos olhos)
FAINT_LEFT = ("H", "I", "J")
STILL = "ABCDEFG"   # poses em que o saco fica parado no chão (ver Builder.sack_at)


def crest(pm):
    """Topete: o pedaço vermelho (N4) mais alto. Devolve (x, y) = centro do
    alto do topete, na linha do contorno de cima."""
    reds = {p for p, c in pm.items() if c in RED}
    best = None
    seen = set()
    for p in sorted(reds, key=lambda q: (q[1], q[0])):
        if p in seen:
            continue
        comp = flood(p, lambda n: n in reds)
        seen |= comp
        top = min(q[1] for q in comp)
        if best is None or top < best[0]:
            best = (top, comp)
    top, comp = best
    xs = sorted(q[0] for q in comp if q[1] <= top + 1)
    cx = (xs[0] + xs[-1] + 1) // 2
    return cx, top - 1


# --------------------------------------------------------------------------
# Pintura de um quadro
# --------------------------------------------------------------------------
def tail_of(pm, cx, cy, side, top=8):
    """Cauda-saco do Delibird: o pedaço branco (N4) mais para o lado do saco
    na metade de baixo do corpo. Devolve (pixels da cauda, contorno só dela)."""
    whites = {p for p, c in pm.items() if c in WHITE}
    best, seen = None, set()
    for p in sorted(whites, key=lambda q: (q[1], q[0])):
        if p in seen:
            continue
        comp = flood(p, lambda n: n in whites)
        seen |= comp
        # a cauda fica embaixo; pedaço que sobe até a cara (peito branco
        # emendado na cauda sem contorno) não é cauda: fica como está
        if len(comp) < 6 or max(q[1] for q in comp) < cy + 14 or min(q[1] for q in comp) < cy + top:
            continue
        score = side * sum(q[0] for q in comp) / len(comp)
        if best is None or score > best[0]:
            best = (score, comp)
    if best is None:
        return set(), set()
    t = best[1]
    rim = set()
    for q in t:
        for n in N8(*q):
            if pm.get(n) == K and n not in rim:
                # contorno que também separa outra parte do corpo fica
                if not any(m in pm and pm[m] != K and m not in t for m in N4(*n)):
                    rim.add(n)
    return t, rim


def marked_tail(pm, marks, org):
    """Cauda marcada à mão (TAIL_FIX "tail"): cada marca é um ponto-semente
    (x, y) — flood N4 pelo branco/sombra azulada —, uma semente com o flood
    preso a uma caixa (x, y, x0, y0, x1, y1), ou um retângulo (x0, y0, x1, y1)
    apagado inteiro (qualquer cor, contorno incluído).
    Coordenadas relativas ao canto do desenho (min x, min y do corpo)."""
    whites = {p for p, c in pm.items() if c in WHITE}
    t, box_px = set(), set()
    for m in marks:
        if len(m) in (2, 6):
            s = (m[0] + org[0], m[1] + org[1])
            assert s in whites, f"semente da cauda fora do branco: {m}"
            if len(m) == 2:
                t |= flood(s, lambda n: n in whites)
            else:
                bx0, by0, bx1, by1 = m[2] + org[0], m[3] + org[1], m[4] + org[0], m[5] + org[1]
                t |= flood(s, lambda n: n in whites and bx0 <= n[0] <= bx1 and by0 <= n[1] <= by1)
        else:
            x0, y0, x1, y1 = m
            box_px |= {(x + org[0], y + org[1]) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)
                       if (x + org[0], y + org[1]) in pm}
    t |= {p for p in box_px if pm[p] != K}
    rim = {p for p in box_px if pm[p] == K}
    for q in t:
        for n in N8(*q):
            if pm.get(n) == K and n not in rim:
                # contorno que também separa outra parte do corpo fica
                if not any(m in pm and pm[m] != K and m not in t for m in N4(*n)):
                    rim.add(n)
    return t, rim


PATCH_CH = {"#": K, "W": O_W, "l": O_L, "b": O_B, "d": O_D, "D": O_DD,
            "R": O_R, "r": O_RD, "Y": O_Y0, "y": O_Y1, "n": O_Y2}


def apply_patch(body, patch, org):
    """Retoque à mão do corpo (POSE_FIX "patch" = (x, y, linhas)), em cores
    do Delibird normal: '.' mantém, 'x' apaga, o resto pinta (PATCH_CH)."""
    px, py, rows = patch
    for j, line in enumerate(rows):
        for i, ch in enumerate(line):
            q = (px + i + org[0], py + j + org[1])
            if ch == ".":
                continue
            if ch == "x":
                body.pop(q, None)
            else:
                body[q] = PATCH_CH[ch]


def compose(pm, row, pose, off=(0, 0), sack_at=None):
    """pm em cores normais (só corpo, sem efeitos). Devolve dict pixel ->
    ("body", cor_normal) | ("acc", cor), em coordenadas do quadro de origem."""
    cfg = dict(DIRS[row])
    cfg.update(POSE_FIX.get((row, pose), {}))
    cfg.update(TAIL_FIX.get((row, pose), {}))
    org = (min(p[0] for p in pm), min(p[1] for p in pm))
    if "c" in cfg:       # topete escondido (cabeça jogada para trás): marcado à mão
        cx, cy = cfg["c"][0] + off[0], cfg["c"][1] + off[1]
    else:
        cx, cy = crest(pm)
    sdx, sdy = cfg["sack"]
    tail, rim = tail_of(pm, cx, cy, 1 if sdx > 0 else -1, cfg.get("tail_top", 8))
    # o saco assenta no chão: a base nunca fica acima do pé da cauda
    if sack_at is not None and "sack" not in POSE_FIX.get((row, pose), {}):
        sx, sy = sack_at
    else:
        sx, sy = cx + sdx, cy + sdy
        if tail:
            sy = max(sy, max(q[1] for q in tail | rim) - 1)
    sk = {(x + sx, y + sy): c for (x, y), c in sack(cfg.get("tipped", False)).items()}
    # A cauda-saco vira o saco gigante: o saco branco original sai do desenho
    # SEMPRE (o saco vermelho é o único). Onde a detecção automática erra, a
    # cauda vem marcada à mão em POSE_FIX "tail".
    if "tail" in cfg:
        tail, rim = marked_tail(pm, cfg["tail"], org)
        gone = tail | rim
    else:
        cover = len(tail & set(sk)) / len(tail) if tail else 0
        gone = tail | {q for q in rim if q in sk or q in tail} if cover >= 0.8 else set()
    body = {p: c for p, c in pm.items() if p not in gone}
    if "patch" in cfg:
        for patch in cfg["patch"]:
            apply_patch(body, patch, org)
    # fecha o contorno onde a cauda encostava no corpo sem linha preta
    shut = set()
    for q in gone:
        if q not in body and any(body.get(n, K) != K for n in N4(*q) if n in body):
            shut.add(q)
    for q in shut:
        body[q] = K
    out = {p: ("acc", c) for p, c in sk.items() if p not in body}
    out.update({p: ("body", c) for p, c in body.items()})

    def put(spr, x0, y0):
        for (x, y), c in spr.items():
            out[(x + x0, y + y0)] = ("acc", c)

    # cachecol: faixa listrada (2 linhas) entre contornos, curvada no meio
    if cfg.get("scarf"):
        dy, xl, xr, side = cfg["scarf"]
        y0 = cy + dy
        x0, x1 = cx + xl, cx + xr
        for x in range(x0, x1 + 1):
            mid = (x - x0) / max(1, x1 - x0)
            sag = 1 if 0.25 <= mid <= 0.75 else 0
            for k in range(4):
                q = (x, y0 + k + sag)
                if q not in body or body[q] in YELLOW:
                    continue
                if k in (0, 3) or x in (x0, x1):
                    c = K
                else:
                    stripe = ((x + q[1]) // 2) % 2 == 0
                    c = (P["R"] if k == 1 else P["r"]) if stripe else (P["W"] if k == 1 else P["l"])
                out[q] = ("acc", c)
        # ponta solta caindo do lado `side`
        ex = (x0 + 1) if side < 0 else (x1 - 2)
        end = {}
        for k in range(5):
            for j in range(2):
                q = (ex + j, y0 + 2 + k)
                stripe = (k % 2 == 0)
                end[q] = (P["R"] if j == 0 else P["r"]) if stripe else (P["W"] if j == 0 else P["l"])
        # franja: um dente no pé
        end.pop((ex + (1 if side < 0 else 0), y0 + 6))
        for q, c in outline(set(end)).items():
            if q not in end:
                out[q] = ("acc", c)
        for q, c in end.items():
            out[q] = ("acc", c)
    for ax0, ay0, rows in cfg.get("acc_patch", ()):
        for j, line in enumerate(rows):
            for i, ch in enumerate(line):
                if ch != ".":
                    out[(ax0 + i + org[0], ay0 + j + org[1])] = ("acc", P[ch])
    if cfg.get("bell"):
        bx, by = cfg["bell"]
        put(bell(), cx + bx, cy + by)
    put(hat(cfg["flop"]), cx, cy + cfg.get("hat_dy", HAT_DY))
    # topete que ainda aparece por baixo da aba: vira testa branca (sombra
    # da aba logo abaixo dela)
    if "c" not in cfg:
        reds = {q for q, c in body.items() if c in RED}
        top = {q for q in reds if q[1] == cy + 1}
        tuft = set()
        for q in top:
            if q not in tuft:
                tuft |= flood(q, lambda n: n in reds)
        for q in tuft:
            if out.get(q, ("",))[0] == "body":
                up = out.get((q[0], q[1] - 1), ("",))[0]
                out[q] = ("body", O_L if up == "acc" else O_W)
    return out


# --------------------------------------------------------------------------
# Folhas
# --------------------------------------------------------------------------
class Builder:
    def __init__(self):
        self.base = Sheets(False)
        self._bs = {}
        self._ground = {}
        self.cache = {}

    def base_shapes(self, row):
        if row not in self._bs:
            res = {}
            for pose, (anim, col) in BASES.items():
                pm, _ = self.base.frame(anim, row, col)
                res[pose] = norm(split_fx(pm)[0])
            self._bs[row] = res
        return self._bs[row]

    def sack_at(self, row, pose, off):
        """O saco está no chão: nas poses em pé (Idle, Walk, e Shoot/Hurt pela
        diferença de ancla da folha) fica parado no mesmo ponto por direção,
        em vez de balançar com a cabeça. Ponto = média dos topetes do Idle/
        Walk + deslocamento da direção; a base cobre a cauda de todas."""
        if pose not in STILL:
            return None
        if row not in self._ground:
            xs, ys = [], []
            sdx, sdy = DIRS[row]["sack"]
            for p in "ABCDE":
                anim, col = BASES[p]
                pm, _ = self.base.frame(anim, row, col)
                body = split_fx(pm)[0]
                cx, cy = crest(body)
                tail, rim = tail_of(body, cx, cy, 1 if sdx > 0 else -1)
                xs.append(cx + sdx)
                ys.append(max([cy + sdy] + ([max(q[1] for q in tail | rim) - 1] if tail else [])))
            self._ground[row] = (int(round(sum(xs) / len(xs))), max(ys))
        gx, gy = self._ground[row]
        a0, a1 = META["a"]["Idle"], META["a"][BASES[pose][0]]
        return (gx + int(a1["ax"] - a0["ax"]) + off[0], gy + int(a1["ay"] - a0["ay"]) + off[1])

    def match(self, body, row):
        shape, (fx, fy) = norm(body)
        for pose, (bshape, (bx, by)) in self.base_shapes(row).items():
            if shape == bshape:
                return pose, (fx - bx, fy - by)
        return None

    def paint(self, body, row, where):
        key, (x0, y0) = norm(body)
        hit = self.match(body, row)
        if hit is None:
            raise SystemExit(f"{where}: sem pose-base")
        pose, off = hit
        # O Faint deita sempre para a esquerda (mesmo desenho em 7 linhas):
        # veste como a linha 6, e o mesmo desenho sai igual em todas.
        prow = 6 if pose in FAINT_LEFT and row != 2 else row
        ck = (prow, key)
        if ck not in self.cache:
            res = compose(body, prow, pose, off, self.sack_at(prow, pose, off))
            self.cache[ck] = {(x - x0, y - y0): v for (x, y), v in res.items()}
        return {(x + x0, y + y0): v for (x, y), v in self.cache[ck].items()}

    def frames(self, shiny):
        """{anim: [[dict por coluna] por linha]} com cores finais e efeitos."""
        sh = Sheets(shiny) if shiny else self.base
        # pixel de corpo retocado (cor que não é a do original ali): no shiny
        # vira a cor shiny equivalente
        inv = {}
        for s_c, n_c in sh.mp.items():
            inv.setdefault(n_c, s_c)
        res = {}
        for anim in ANIMS:
            w, h, n = sh.dims(anim)
            rows = []
            for row in range(8):
                cols = []
                for col in range(n):
                    pm, orig = sh.frame(anim, row, col)
                    if not pm:
                        cols.append({})
                        continue
                    body, fx = split_fx(pm)
                    comp = self.paint(body, row, f"{'s/' if shiny else ''}{anim} linha {row} quadro {col}")
                    fin = {}
                    for p, (kind, c) in comp.items():
                        if kind == "body":
                            if not shiny:
                                fin[p] = SKIN.get(c, c)
                            else:
                                fin[p] = orig[p] if pm.get(p) == c else inv.get(c, c)
                        else:
                            fin[p] = c
                    for p in fx:
                        fin[p] = orig[p] if shiny else SKIN.get(fx[p], fx[p])
                    cols.append(fin)
                rows.append(cols)
            res[anim] = rows
        return res


def geometry(frames_n, frames_s):
    """Margens por animação: o quadro cresce para caber os adereços em todos
    os quadros (normal e shiny). Mesma margem nas duas variantes quando a
    folha é a mesma; o Faint shiny (= Hurt) tem a sua."""
    geo = {}
    for shiny, frames in ((False, frames_n), (True, frames_s)):
        for anim in ANIMS:
            m = gmeta(anim, shiny)
            w, h = m["w"], m["h"]
            x0, y0, x1, y1 = 0, 0, w - 1, h - 1
            for rows in frames[anim]:
                for fr in rows:
                    for (x, y) in fr:
                        x0, y0, x1, y1 = min(x0, x), min(y0, y), max(x1, x), max(y1, y)
            geo[(shiny, anim)] = (x0, y0, x1, y1)
    out = {}
    for shiny in (False, True):
        for anim in ANIMS:
            same = gmeta(anim, False) == gmeta(anim, True)
            bbs = [geo[(s, anim)] for s in (False, True)] if same else [geo[(shiny, anim)]]
            x0 = min(b[0] for b in bbs); y0 = min(b[1] for b in bbs)
            x1 = max(b[2] for b in bbs); y1 = max(b[3] for b in bbs)
            m = gmeta(anim, shiny)
            # margem esquerda = direita (ancla centrada como no original)
            padx = max(-x0, x1 - (m["w"] - 1))
            top, bot = -y0, max(0, y1 - (m["h"] - 1))
            out[(shiny, anim)] = {"pl": padx, "pt": top, "w": m["w"] + 2 * padx, "h": m["h"] + top + bot}
    return out


def render(frames, geo, shiny):
    sheets, meta = {}, {}
    for anim in ANIMS:
        m = gmeta(anim, shiny)
        g = geo[(shiny, anim)]
        W, H, n = g["w"], g["h"], m["n"]
        img = Image.new("RGBA", (W * n, H * 8), CLEAR)
        px = img.load()
        for row in range(8):
            for col in range(n):
                for (x, y), c in frames[anim][row][col].items():
                    px[col * W + x + g["pl"], row * H + y + g["pt"]] = (*c, 255)
        sheets[anim] = img
        meta[anim] = {"w": W, "h": H, "n": n, "r": 8, "d": m["d"],
                      "ax": m["ax"] + g["pl"], "ay": m["ay"] + g["pt"]}
    return sheets, meta


def build_all():
    b = Builder()
    fn = b.frames(False)
    fs = b.frames(True)
    geo = geometry(fn, fs)
    sn, mn = render(fn, geo, False)
    ss, ms = render(fs, geo, True)
    meta = {"s": 2, "a": mn, "sh": 1}
    sa = {a: ms[a] for a in ANIMS if ms[a] != mn[a]}
    if sa:
        meta["sa"] = sa
    return sn, ss, meta


# --------------------------------------------------------------------------
# Saída
# --------------------------------------------------------------------------
def save_png(im, path):
    """PNG indexado com as cores exatas (as folhas originais são "P")."""
    cols = sorted({c for c in im.getdata() if c[3]})
    if len(cols) > 255 or any(c[3] != 255 for c in cols):
        im.save(path, optimize=True)
        return
    idx = {c: i + 1 for i, c in enumerate(cols)}
    out = Image.new("P", im.size, 0)
    out.putdata([idx.get(c, 0) for c in im.getdata()])
    flat = [0, 0, 0] + [v for c in cols for v in c[:3]]
    out.putpalette(flat + [0] * (768 - len(flat)))
    out.save(path, optimize=True, transparency=0)


def meta_js(meta):
    body = json.dumps(meta, separators=(",", ":"))
    return (
        "/* ============ gmax-forms.js — GERADO por tools/delibird_gmax_sprite.py, não editar ============\n"
        " * Formas Gigantamax: assets/pokemon/{dex}/gmax/ (+ s/). Mesmo formato de G.SPRITE_META\n"
        " * (s, a{w,h,n,r,d,ax,ay}, sh, sa). Uso: new G.Sprites.Animator(dex, escala, shiny, 'gmax').\n"
        " */\n"
        f"G.GMAX_FORM = {{\n  {DEX}: {body}\n}};\n"
    )


def check_sheet(sheets, meta, path, scale=4, bases=BASES):
    """Todas as linhas x poses-base lado a lado, ampliado, fundo de neve."""
    W = sum(meta["a"][a]["w"] for a, _ in bases.values()) * scale + 6 * len(bases)
    H = max(meta["a"][a]["h"] for a, _ in bases.values()) * scale
    img = Image.new("RGBA", (W, 8 * (H + 6)), (214, 226, 240, 255))
    for row in range(8):
        ox = 0
        for anim, col in bases.values():
            m = meta["a"][anim]
            fr = sheets[anim].crop((col * m["w"], row * m["h"], (col + 1) * m["w"], (row + 1) * m["h"]))
            img.alpha_composite(fr.resize((m["w"] * scale, m["h"] * scale), Image.NEAREST), (ox, row * (H + 6)))
            ox += m["w"] * scale + 6
    img.save(path)


# --------------------------------------------------------------------------
# Testes (--test): lêem as folhas gravadas em assets/pokemon/225/gmax/
# --------------------------------------------------------------------------
def frame_of(img, m, row, col):
    return img.crop((col * m["w"], row * m["h"], (col + 1) * m["w"], (row + 1) * m["h"]))


def lint_frame(out, src, pad):
    """(sem contorno, soltos): pixel de cor encostado no vazio e pixel sem
    nenhum vizinho. Não conta o que já era assim no original (riscos do Hurt)."""
    bad, lone = [], []
    for (x, y), c in out.items():
        o = (x - pad[0], y - pad[1])
        orig_same = src.get(o) is not None
        if not any(n in out for n in N8(x, y)):
            if not orig_same:
                lone.append((x, y))
            continue
        if c == K:
            continue
        if any(n not in out for n in N4(x, y)):
            if orig_same and any((n[0] - pad[0], n[1] - pad[1]) not in src for n in N4(x, y) if n not in out):
                continue
            bad.append((x, y))
    return bad, lone


def run_tests():
    fails = []

    def check(ok, msg):
        if not ok:
            fails.append(msg)

    sn, ss, meta = build_all()
    # 1. meta gravada = meta gerada
    txt = META_JS.read_text() if META_JS.exists() else ""
    mm = re.search(rf"^  {DEX}: (\{{.*\}})$", txt, re.M)
    check(mm and json.loads(mm.group(1)) == meta, "gmax-forms.js desatualizado (rodar --apply)")
    mp = shiny_map()
    check(not any(c in mp and c != K for c in ACC_COLORS), "cor de adereço coincide com cor shiny")
    trans = {c: SKIN.get(n, n) for c, n in mp.items()}
    srcs = {False: Sheets(False), True: Sheets(True)}
    groups = {}
    for shiny, built in ((False, sn), (True, ss)):
        for anim in ANIMS:
            label = f"{'s/' if shiny else ''}{anim}"
            path = DST / ("s" if shiny else "") / f"{anim}.png"
            if not path.exists():
                check(False, f"{label}: falta {path.relative_to(ROOT)}")
                continue
            raw = Image.open(path)
            check(raw.mode == "P", f"{label}: PNG não indexado ({raw.mode})")
            img = raw.convert("RGBA")
            m = meta.get("sa", {}).get(anim, meta["a"][anim]) if shiny else meta["a"][anim]
            # 2. tamanho da folha = meta
            check(img.size == (m["w"] * m["n"], m["h"] * 8), f"{label}: tamanho {img.size} != meta")
            # 3. arquivo = gerador
            check(img.tobytes() == built[anim].tobytes(), f"{label}: arquivo desatualizado (rodar --apply)")
            g = gmeta(anim, shiny)
            pad = (int(m["ax"] - g["ax"]), int(m["ay"] - g["ay"]))
            check(m["ax"] - pad[0] == g["ax"] and m["ay"] - pad[1] == g["ay"], f"{label}: ancla fora do lugar")
            nbad = nlone = 0
            for row in range(8):
                for col in range(m["n"]):
                    pm, orig = srcs[shiny].frame(anim, row, col)
                    out = pixmap(frame_of(img, m, row, col))
                    if not pm:
                        check(not out, f"{label} {row}/{col}: quadro vazio ganhou pixels")
                        continue
                    # 4. pés no lugar: a fileira de baixo do Delibird (pés) não muda
                    bottom = max(y for _, y in pm)
                    for (x, y), c in orig.items():
                        if y == bottom and c in YELLOW:
                            q = (x + pad[0], y + pad[1])
                            check(out.get(q) == c, f"{label} {row}/{col}: pé mudou em {(x, y)}")
                    # 5. contorno e pixels soltos
                    bad, lone = lint_frame(out, orig, pad)
                    nbad += len(bad)
                    nlone += len(lone)
                    # 6. mesmo desenho de origem -> mesma saída deslocada (normal e shiny)
                    body, fxp = split_fx(pm)
                    key, (sx, sy) = norm(body)
                    o = {(x - sx - pad[0], y - sy - pad[1]): (trans.get(c, c) if shiny else c) for (x, y), c in out.items()
                         if (x - pad[0], y - pad[1]) not in fxp}
                    hit = Builder.match(BUILDER, body, row)
                    prow = 6 if hit and hit[0] in FAINT_LEFT and row != 2 else row
                    gk = (prow, key)
                    check(hit is not None, f"{label} {row}/{col}: sem pose-base")
                    # (no saco parado no chão o deslocamento entra igual: Attack/Charge = Walk deslocado)
                    k_out = frozenset(o.items())
                    if gk in groups and groups[gk][0] != k_out:
                        check(False, f"{label} {row}/{col}: difere de {groups[gk][1]} (mesmo desenho)")
                    groups.setdefault(gk, (k_out, f"{label} {row}/{col}"))
            check(nbad == 0, f"{label}: {nbad} pixels de cor sem contorno")
            check(nlone == 0, f"{label}: {nlone} pixels soltos")
    # 8. nenhuma pose deixa à mostra a cauda-saco branca original: a cauda de
    # cada pose-base (marcada à mão em TAIL_FIX ou achada por tail_of) não
    # pode sobrar com cor de corpo branca/azulada no desenho final
    for row in range(8):
        for pose, (anim, col) in BASES.items():
            pm, _ = BUILDER.base.frame(anim, row, col)
            body = split_fx(pm)[0]
            prow = 6 if pose in FAINT_LEFT and row != 2 else row
            cfg = dict(DIRS[prow])
            cfg.update(POSE_FIX.get((prow, pose), {}))
            cfg.update(TAIL_FIX.get((prow, pose), {}))
            org = (min(p[0] for p in body), min(p[1] for p in body))
            if "tail" in cfg:
                tail = marked_tail(body, cfg["tail"], org)[0]
            else:
                cx, cy = crest(body)
                tail = tail_of(body, cx, cy, 1 if cfg["sack"][0] > 0 else -1, cfg.get("tail_top", 8))[0]
            res = BUILDER.paint(body, row, f"{anim} linha {row}")
            left = [q for q in tail if res.get(q, ("",))[0] == "body" and res[q][1] in WHITE]
            check(not left, f"{anim} linha {row} (pose {pose}): {len(left)} pixels da cauda branca à mostra")
    # 7. shiny = mesma arte da normal (traduzindo a pele) quando o desenho é o mesmo
    for anim in ANIMS:
        if gmeta(anim, False) != gmeta(anim, True):
            continue
        a = sn[anim].load()
        b = ss[anim].load()
        W, H = sn[anim].size
        diff = 0
        for y in range(H):
            for x in range(W):
                pa, pb = a[x, y], b[x, y]
                if pa[3] != pb[3] or (pa[3] and trans.get(pb[:3], pb[:3]) != pa[:3]):
                    diff += 1
        check(diff == 0, f"{anim}: shiny difere da normal em {diff} pixels além da pele")
    print(len(groups), "desenhos distintos conferidos")
    for f in fails[:40]:
        print("FALHA", f)
    print("ok: todos os testes passaram" if not fails else f"{len(fails)} falhas")
    return 1 if fails else 0


BUILDER = None


def main():
    sn, ss, meta = build_all()
    OUT.mkdir(parents=True, exist_ok=True)
    CHECK.mkdir(parents=True, exist_ok=True)
    for d, sheets in ((OUT, sn), (OUT / "s", ss)):
        d.mkdir(parents=True, exist_ok=True)
        for a, im in sheets.items():
            save_png(im, d / f"{a}.png")
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1))
    check_sheet(sn, meta, CHECK / "poses.png")
    check_sheet(ss, {"a": {a: meta.get("sa", {}).get(a, meta["a"][a]) for a in ANIMS}}, CHECK / "poses-shiny.png",
                bases={k: v for k, v in BASES.items() if v[0] != "Faint"})
    if "--apply" in sys.argv:
        for d, sheets in ((DST, sn), (DST / "s", ss)):
            d.mkdir(parents=True, exist_ok=True)
            for a, im in sheets.items():
                save_png(im, d / f"{a}.png")
        META_JS.write_text(meta_js(meta))
        print("gravado em", DST.relative_to(ROOT), "e", META_JS.relative_to(ROOT))
    for a in ANIMS:
        m = meta["a"][a]
        print(f"  {a}: {m['w']}x{m['h']} x{m['n']} ancla ({m['ax']}, {m['ay']})")
    print("ok")


if __name__ == "__main__":
    if "--test" in sys.argv:
        BUILDER = Builder()
        sys.exit(run_tests())
    main()
