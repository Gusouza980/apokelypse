#!/usr/bin/env python3
"""Teste: 10 skins natalinas do Pikachu (dex 25), só Idle e Walk.

Não integra nada ao jogo. Grava em tools/out/natal-pikachu/<skin>/{Idle,Walk}.png
e o preview fica em tools/preview_skins_natal.html.

Como funciona
-------------
A folha do Pikachu tem só 4 poses distintas por direção:
  A = Walk 0 (= Walk 2 = Idle 0 deslocado), B = Walk 1, C = Walk 3,
  D = Idle 1 (Idle 2..5 são o mesmo desenho subindo e descendo).
E as linhas 5, 6, 7 são o espelho exato das linhas 3, 2, 1.

Então cada quadro é reconhecido como (pose, deslocamento) e os pontos de
referência (topo da cabeça, nariz, peito) são marcados à mão nas 20 poses
base (5 direções x 4 poses). Os acessórios são desenhados pixel a pixel por
direção e presos a esses pontos, por isso acompanham a cabeça quadro a quadro.
Contorno dos acessórios é automático (anel 4-vizinho preto), sem anti-aliasing.

  python3 tools/natal_pikachu_sprite.py          # gera tudo
  python3 tools/natal_pikachu_sprite.py --check  # + folha de conferência ampliada
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "pokemon" / "25"
OUT = ROOT / "tools" / "out" / "natal-pikachu"
CHECK = OUT / "_check"

SHEETS = {"Idle": (40, 56, 6), "Walk": (32, 40, 4)}
# Folga em cima de cada quadro para os chapéus não cortarem. O meta.json
# gerado já desconta (ay + PAD), no formato de G.SKIN_SPRITE.
PAD = 8
META = {
    "Idle": {"d": [40, 2, 3, 3, 3, 2], "ax": 19.5, "ay": 31.5},
    "Walk": {"d": [8, 10, 8, 10], "ax": 15.5, "ay": 23.5},
}
BASES = {"A": ("Walk", 0), "B": ("Walk", 1), "C": ("Walk", 3), "D": ("Idle", 1)}

INK = (0, 0, 0, 255)
CLEAR = (0, 0, 0, 0)

# Cores originais -> papel.
ROLE_OF = {
    (255, 247, 0): "F0",
    (223, 183, 0): "F1",
    (223, 175, 103): "F1",
    (191, 119, 39): "F2",
    (167, 111, 0): "F2",
    (215, 63, 0): "C0",
    (255, 135, 95): "C1",
    (255, 255, 255): "EW",
    (0, 0, 0): "K",
}
ORIGINAL = {
    "F0": (255, 247, 0), "F1": (223, 183, 0), "F2": (167, 111, 0),
    "C0": (215, 63, 0), "C1": (255, 135, 95),
}

# --------------------------------------------------------------------------
# Pontos de referência por direção (linha 0..4) e pose, em coordenadas da
# folha base da pose (Walk 32x40 para A/B/C, Idle 40x56 para D).
#   crown: centro do topo da cabeça (linha do contorno)
#   nose:  pixel do nariz (só onde o rosto aparece)
#   chest: centro do peito (botões do pão de mel)
# --------------------------------------------------------------------------
LM = {
    0: {"A": {"crown": (15, 6), "nose": (15, 13), "chest": (15, 18)},
        "B": {"crown": (15, 7), "nose": (15, 14), "chest": (15, 19)},
        "C": {"crown": (15, 7), "nose": (15, 14), "chest": (15, 19)},
        "D": {"crown": (19, 9), "nose": (19, 14), "chest": (19, 21)}},
    1: {"A": {"crown": (16, 6), "nose": (19, 13), "chest": (16, 18), "wing": (12, 14)},
        "B": {"crown": (16, 7), "nose": (19, 14), "chest": (16, 19), "wing": (12, 15)},
        "C": {"crown": (16, 7), "nose": (19, 14), "chest": (16, 19), "wing": (12, 15)},
        "D": {"crown": (22, 11), "nose": (25, 17), "chest": (18, 23), "wing": (14, 21)}},
    2: {"A": {"crown": (17, 7), "nose": (23, 14), "chest": (19, 19), "wing": (13, 14)},
        "B": {"crown": (17, 8), "nose": (23, 15), "chest": (19, 20), "wing": (13, 15)},
        "C": {"crown": (17, 8), "nose": (23, 15), "chest": (19, 20), "wing": (13, 15)},
        "D": {"crown": (23, 11), "nose": (29, 18), "chest": (19, 22), "wing": (14, 19)}},
    3: {"A": {"crown": (17, 6), "nose": None, "chest": None, "back": (16, 15)},
        "B": {"crown": (17, 7), "nose": None, "chest": None, "back": (16, 16)},
        "C": {"crown": (17, 8), "nose": None, "chest": None, "back": (16, 17)},
        "D": {"crown": (23, 8), "nose": None, "chest": None, "back": (21, 18)}},
    4: {"A": {"crown": (14, 6), "nose": None, "chest": None, "back": (15, 16)},
        "B": {"crown": (14, 7), "nose": None, "chest": None, "back": (15, 17)},
        "C": {"crown": (14, 7), "nose": None, "chest": None, "back": (15, 17)},
        "D": {"crown": (18, 7), "nose": None, "chest": None, "back": (19, 16)}},
}


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------
def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def load(anim):
    return Image.open(SRC / f"{anim}.png").convert("RGBA")


def crop(im, anim, row, col):
    w, h, _ = SHEETS[anim]
    return im.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))


def pixmap(fr):
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(fr.height) for x in range(fr.width) if px[x, y][3] >= 128}


def match_pose(frame_pm, bases_pm):
    """(pose, dx, dy) com frame = base deslocada por (dx, dy). Exige igualdade exata."""
    fx = min(p[0] for p in frame_pm)
    fy = min(p[1] for p in frame_pm)
    for pose, bpm in bases_pm.items():
        bx = min(p[0] for p in bpm)
        by = min(p[1] for p in bpm)
        dx, dy = fx - bx, fy - by
        if len(bpm) != len(frame_pm):
            continue
        if all(frame_pm.get((x + dx, y + dy)) == c for (x, y), c in bpm.items()):
            return pose, dx, dy
    raise SystemExit("quadro sem pose correspondente")


def shifted(lm, dx, dy):
    out = {}
    for k, v in lm.items():
        out[k] = None if v is None else (v[0] + dx, v[1] + dy)
    return out


# --------------------------------------------------------------------------
# Acessórios: desenho por direção. Cada letra é um papel da paleta do
# acessório; '.' é vazio. 'anchor' = pixel do desenho que cai no ponto.
# O contorno preto é posto à volta automaticamente.
# --------------------------------------------------------------------------
class Acc:
    def __init__(self, rows, anchor, at="crown", behind=False, ring=True):
        self.rows = rows
        self.anchor = anchor
        self.at = at
        self.behind = behind
        self.ring = ring


# Gorro de Papai Noel. a/b/c vermelho (luz à esquerda), w/v pelo branco,
# p/q pompom. A ponta cai para trás (para o lado nas vistas de frente/costas).
SANTA = {
    0: Acc([
        ".......pp..",
        "......cpqp.",
        ".....abcq..",
        "....aabbc..",
        "...aaaabc..",
        "..aaaaabbc.",
        ".wwwwwwwwv.",
        ".vwwwwwwvv.",
    ], (5, 7)),
    1: Acc([
        "pp.........",
        "pqpc.......",
        ".qbba......",
        "...bbaa....",
        "...cbaaa...",
        "...cbbaaa..",
        "..wwwwwwwv.",
        "..vwwwwwvv.",
    ], (6, 7)),
    2: Acc([
        "pp..........",
        "qpbc........",
        ".qbbaa......",
        "...bbaaa....",
        "...cbbaaa...",
        "...cbbaaaa..",
        "..wwwwwwwwv.",
        "..vwwwwwwvv.",
    ], (7, 7)),
    3: Acc([
        "pp.........",
        "qpbc.......",
        ".qbbaa.....",
        "...bbaaa...",
        "...cbbaaa..",
        "..wwwwwwwv.",
        "..vwwwwwvv.",
    ], (6, 6)),
    4: Acc([
        "..pp.......",
        ".pqpb......",
        "..qbaa.....",
        "...baaa....",
        "...aaaabc..",
        "..aaaaabbc.",
        ".wwwwwwwwv.",
        ".vwwwwwwvv.",
    ], (5, 7)),
}

# Gorro de elfo: cone alto e reto, faixa em zigue-zague, guizo dourado.
ELF = {
    0: Acc([
        ".....pp....",
        ".....pq....",
        "....ab.....",
        "....aab....",
        "...aaabc...",
        "...aaabc...",
        "..aaaabbc..",
        ".wvwvwvwvw.",
    ], (5, 7)),
    1: Acc([
        "..pp.......",
        "..pq.......",
        "...ba......",
        "...baa.....",
        "...cbaa....",
        "...cbaaa...",
        "...cbbaaa..",
        "..vwvwvwvw.",
    ], (6, 7)),
    2: Acc([
        "pp.........",
        "pq.........",
        ".ba........",
        ".bbaa......",
        "..cbaaa....",
        "..cbbaaa...",
        "..cbbaaaa..",
        ".wvwvwvwvw.",
    ], (6, 7)),
    3: Acc([
        ".pp........",
        ".pq........",
        "..ba.......",
        "..bba......",
        "..cbaa.....",
        "..cbaaa....",
        "..cbbaaa...",
        ".vwvwvwvw..",
    ], (5, 7)),
    4: Acc([
        "......pp...",
        "......qp...",
        ".....cb....",
        ".....cbb...",
        "....cbbaa..",
        "....cbbaa..",
        "...cbbaaaa.",
        ".wvwvwvwvw.",
    ], (5, 7)),
}

# Touca de dormir comprida, listrada, caída para trás com pompom.
NIGHTCAP = {
    0: Acc([
        "..........pp",
        ".......abcpq",
        "......aab.c.",
        "....aaab....",
        "...aaaabc...",
        "..aaaaaabc..",
        ".wwwwwwwwww.",
    ], (6, 6)),
    1: Acc([
        "pp..........",
        "qpcb........",
        ".c.bba......",
        "....baa.....",
        "...cbaaa....",
        "...cbaaaa...",
        "..wwwwwwwww.",
    ], (7, 6)),
    2: Acc([
        "pp..........",
        "qpcb........",
        ".c.bbaa.....",
        "....bbaaa...",
        "...cbbaaaa..",
        "..wwwwwwwww.",
    ], (7, 5)),
    3: Acc([
        "pp..........",
        "qpcb........",
        ".c.bba......",
        "...cbaa.....",
        "...cbbaaa...",
        "..wwwwwwww..",
    ], (6, 5)),
    4: Acc([
        "..........pp",
        "........bcpq",
        ".......aab.c",
        ".....aaab...",
        "...caaaab...",
        "..wwwwwwwww.",
    ], (6, 5)),
}

# Cartola do boneco de neve: copa alta, faixa vermelha, aba larga.
_TOP = Acc([
    "...abbbc...",
    "...abbbc...",
    "...abbbc...",
    "...rrrrs...",
    ".aabbbbbcc.",
], (5, 4))
TOPHAT = {r: _TOP for r in range(5)}

# Galhada da rena: dois galhos em forquilha, abrindo para fora.
_ANT2 = Acc([
    "a.a.....a.a",
    "a.a.....a.a",
    ".aab...baa.",
    "...b...b...",
    "...b...b...",
], (5, 4))
ANTLERS = {r: _ANT2 for r in range(5)}

# Estrela dourada da ponta da árvore.
_STAR = Acc([
    "...a...",
    "..aab..",
    "aaaabbc",
    ".abbbc.",
    ".bc.cc.",
], (3, 5))
STAR = {r: _STAR for r in range(5)}

# Laço de presente.
_BOW = Acc([
    "aa.....bc",
    "abb.k.bbc",
    "abbbkbbbc",
    "abb.k.bbc",
    "aa.....bc",
], (4, 5))
BOW = {r: _BOW for r in range(5)}

# Auréola flutuante, atrás das orelhas.
_HALO = Acc([
    ".abbbbc.",
    "a......c",
    ".bbbbcc.",
], (4, 5), behind=True)
HALO = {r: _HALO for r in range(5)}

# Asinhas. De frente e de lado ficam atrás do corpo (só aparece a ponta);
# de costas ficam por cima, nas omoplatas.
_WING_FRONT = Acc([
    "aa...................aa",
    "aaa.................aaa",
    ".aaab.............baaa.",
    ".aabbbbb.......bbbbbaa.",
    "..abbbbb.......bbbbba..",
    "...bbbbb.......bbbbb...",
], (11, 5), at="chest", behind=True)
_WING_BACK = Acc([
    "aa...............aa",
    "aaaa...........aaaa",
    ".aaaab.......baaaa.",
    "..aabbb.....bbbaa..",
    "...abbb.....bbba...",
    "....abb.....bba....",
    ".....b.......b.....",
], (9, 4), at="back")
_WING_SIDE = Acc([
    "aa....",
    "aaab..",
    ".aabbb",
    "..abbb",
    "...abb",
    "....b.",
], (4, 4), at="wing")
WINGS = {0: _WING_FRONT, 1: _WING_SIDE, 2: _WING_SIDE, 3: _WING_BACK, 4: _WING_BACK}


# --------------------------------------------------------------------------
# Skins
# --------------------------------------------------------------------------
def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


SKINS = [
    {
        "id": "papai-noel", "nome": "Papai Noel",
        "desc": "Gorro vermelho com aba de pelo branco e pompom caído.",
        "fur": None, "cheek": None,
        "acc": [(SANTA, {"a": "#e8343c", "b": "#b81c34", "c": "#7c1028",
                         "w": "#ffffff", "v": "#c8d4e8", "p": "#ffffff", "q": "#c8d4e8"})],
    },
    {
        "id": "rena", "nome": "Rena do Nariz Vermelho",
        "desc": "Pelo castanho, galhada de rena e nariz vermelho brilhante.",
        "fur": ["#c8804c", "#9c5c34", "#6c3c24"], "cheek": ["#e86c60", "#f8a890"],
        "acc": [(ANTLERS, {"a": "#f4dcb0", "b": "#c49c68"})],
        "nose": True,
    },
    {
        "id": "elfo", "nome": "Elfo Ajudante",
        "desc": "Gorro verde pontudo com faixa em zigue-zague e guizo dourado.",
        "fur": None, "cheek": None,
        "acc": [(ELF, {"a": "#5cc458", "b": "#2c9048", "c": "#1c5c38",
                       "w": "#e8343c", "v": "#ffffff", "p": "#ffe060", "q": "#d89c20"})],
    },
    {
        "id": "boneco-de-neve", "nome": "Boneco de Neve",
        "desc": "Pelo de neve com sombra azulada, cartola, nariz de cenoura e botões de carvão.",
        "fur": ["#fafcff", "#c4d8ee", "#8ca0c4"], "cheek": ["#f08ca0", "#ffc4cc"],
        "acc": [(TOPHAT, {"a": "#585868", "b": "#383844", "c": "#22222c",
                          "r": "#e8343c", "s": "#a81c30"})],
        "carrot": True, "buttons": [(44, 44, 56), (44, 44, 56)],
    },
    {
        "id": "pao-de-mel", "nome": "Pão de Mel",
        "desc": "Biscoito de gengibre com glacê branco na borda e botões de bala.",
        "fur": ["#dc9048", "#b06430", "#7c4424"], "cheek": ["#ff6c8c", "#ffb4c8"],
        "acc": [],
        "icing": True, "buttons": [(232, 40, 56), (60, 176, 80)],
    },
    {
        "id": "bengala-doce", "nome": "Bengala Doce",
        "desc": "Pelo branco de açúcar, orelhas, cauda e patas listradas de vermelho, bochechas de menta.",
        "fur": ["#ffffff", "#e0dcea", "#ada0c4"], "cheek": ["#3cc078", "#a0ecbc"],
        "stripe": ["#e8283c", "#b8182c", "#801028"],
        "acc": [],
    },
    {
        "id": "pinheirinho", "nome": "Pinheirinho",
        "desc": "Pelo verde de pinheiro, estrela no topo e pisca-pisca.",
        "fur": ["#4cac54", "#2c7c40", "#1c5434"], "cheek": ["#e8283c", "#ff9c9c"],
        "acc": [(STAR, {"a": "#fff070", "b": "#f0b428", "c": "#b47414"})],
        "lights": True,
    },
    {
        "id": "anjo", "nome": "Anjinho",
        "desc": "Pelo marfim dourado, auréola flutuando e asinhas brancas.",
        "fur": ["#fffae8", "#f0dca8", "#cca86c"], "cheek": ["#f49cac", "#ffd0d8"],
        "acc": [(WINGS, {"a": "#ffffff", "b": "#c8d8f0"}),
                (HALO, {"a": "#fff4a0", "b": "#f8d048", "c": "#c89420"})],
    },
    {
        "id": "presente", "nome": "Presente",
        "desc": "Embrulhado em papel vermelho, fita dourada cruzando o corpo e laço na cabeça.",
        "fur": ["#e8404c", "#b42438", "#7c142c"], "cheek": ["#ffd84c", "#fff0a0"],
        "acc": [(BOW, {"a": "#fff07c", "b": "#f0bc30", "c": "#b47c18", "k": "#b47c18"})],
        "ribbon": ["#ffe070", "#e8b030", "#a87018"],
    },
    {
        "id": "noite-feliz", "nome": "Noite Feliz",
        "desc": "Pelo azul de noite estrelada e touca de dormir listrada.",
        "fur": ["#7488e0", "#4c58b4", "#343880"], "cheek": ["#ffd060", "#fff0b0"],
        "acc": [(NIGHTCAP, {"a": "#fff4d8", "b": "#e4d0a0", "c": "#a89464",
                            "w": "#ffffff", "p": "#ffffff", "q": "#c8d4e8"})],
        "stars": True,
    },
]


# --------------------------------------------------------------------------
# Pintura de um quadro
# --------------------------------------------------------------------------
def roles_of(pm):
    roles = {}
    for p, c in pm.items():
        r = ROLE_OF.get(c)
        if r is None:
            raise SystemExit(f"cor sem papel {c}")
        roles[p] = r
    return roles


def dist_to_clear(opaque):
    dist = {}
    q = []
    for p in opaque:
        if any(n not in opaque for n in N4(*p)):
            dist[p] = 1
            q.append(p)
    i = 0
    while i < len(q):
        p = q[i]
        i += 1
        for n in N4(*p):
            if n in opaque and n not in dist:
                dist[n] = dist[p] + 1
                q.append(n)
    return dist


def thin_parts(opaque, r=2):
    """Partes finas (orelhas, cauda, patas): o que some numa abertura 5x5."""
    k = [(dx, dy) for dx in range(-r, r + 1) for dy in range(-r, r + 1)]
    core = {(x, y) for x, y in opaque if all((x + dx, y + dy) in opaque for dx, dy in k)}
    opened = {(x + dx, y + dy) for x, y in core for dx, dy in k}
    return opaque - opened


# Centro da cabeça abaixo do topo, por direção (bengala: cabeça fica branca).
HEAD_DY = {0: 5, 1: 5, 2: 5, 3: 5, 4: 5}


def is_fur(r):
    return r in ("F0", "F1", "F2")


def face_zone(roles, lm):
    """Pixels perto de olho, bochecha, boca e nariz: padrão nenhum entra."""
    dist_ok = set()
    feats = [p for p, r in roles.items() if r in ("EW", "C0", "C1")]
    if lm.get("nose"):
        feats.append(lm["nose"])
    zone = set()
    for x, y in feats:
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                zone.add((x + dx, y + dy))
    return zone | dist_ok


def paint(fr, row, lm, skin, tick):
    """tick = índice do quadro na animação (pisca-pisca)."""
    pm = pixmap(fr)
    roles = roles_of(pm)
    opaque = set(pm)
    w, h = fr.size
    out = {}
    fur = [rgb(c) for c in skin["fur"]] if skin.get("fur") else None
    cheek = [rgb(c) for c in skin["cheek"]] if skin.get("cheek") else None
    stripe = [rgb(c) for c in skin["stripe"]] if skin.get("stripe") else None
    cx, cy = lm["crown"]
    dist = dist_to_clear(opaque)
    face = face_zone(roles, lm)
    ribbon = (lm.get("chest") or lm.get("back")) if skin.get("ribbon") else None
    ribbon_cols = [rgb(c) for c in skin["ribbon"]] if ribbon else None

    for p, r in roles.items():
        if r == "K":
            out[p] = (0, 0, 0)
        elif r == "EW":
            out[p] = (255, 255, 255)
        elif r in ("C0", "C1"):
            out[p] = cheek[0 if r == "C0" else 1] if cheek else ORIGINAL[r]
        else:
            t = int(r[1])
            hx, hy = p[0] - cx, p[1] - (cy + HEAD_DY[row])
            in_head = (hx * hx) / 56.0 + (hy * hy) / 36.0 <= 1.0
            if ribbon and not in_head and p not in face and (
                    (p[0] in (ribbon[0] - 1, ribbon[0]) and p[1] >= ribbon[1] - 1)
                    or p[1] in (ribbon[1] + 1, ribbon[1] + 2)):
                out[p] = ribbon_cols[t]
                continue
            if stripe and not in_head and p not in face and ((p[0] - cx) + (p[1] - cy)) % 5 in (0, 1):
                out[p] = stripe[t]
            else:
                out[p] = fur[t] if fur else ORIGINAL[r]

    # Pão de mel: glacê branco contínuo por dentro do contorno.
    if skin.get("icing"):
        for p, r in roles.items():
            if is_fur(r) and dist.get(p) == 2 and p not in face:
                out[p] = (255, 255, 255) if r != "F2" else (222, 230, 242)

    # Pinheiro: pisca-pisca; noite: estrelinhas; presente: bolinhas.
    if skin.get("lights") or skin.get("stars") or skin.get("dots"):
        if skin.get("lights"):
            cols = [(255, 72, 72), (255, 224, 80), (96, 176, 255)]
        elif skin.get("stars"):
            cols = [(255, 244, 176)]
        else:
            cols = [(255, 236, 236)]
        for (x, y), r in roles.items():
            if not is_fur(r) or dist.get((x, y), 0) < 3 or (x, y) in face:
                continue
            u, v = x - cx, y - cy
            if v < 2:
                continue
            if skin.get("dots"):
                if v % 4 != 1 or (u + (v // 4) * 2) % 4 != 0:
                    continue
            elif (u * 2 + v * 3) % 7 != 0:
                continue
            if any(not is_fur(roles.get((x + dx, y + dy), "")) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                continue
            k = (u + v + tick) % len(cols)
            out[(x, y)] = cols[k]

    # Botões (pão de mel: balas; boneco: carvão).
    if skin.get("buttons") and lm.get("chest"):
        bx, by = lm["chest"]
        for (x, y), col in zip(((bx, by), (bx, by + 3)), skin["buttons"]):
            if is_fur(roles.get((x, y), "")):
                out[(x, y)] = col

    # Nariz vermelho da rena / cenoura do boneco.
    if lm.get("nose"):
        nx, ny = lm["nose"]
        tip = []
        if skin.get("nose"):
            out[(nx, ny)] = (240, 32, 40)
            if roles.get((nx, ny - 1), "").startswith("F"):
                out[(nx, ny - 1)] = (255, 150, 150)
            if row == 2:
                # de perfil o nariz sai um pixel para fora do focinho
                out[(nx, ny)] = (255, 120, 120)
                tip = [((nx + 1, ny), (200, 16, 32))]
        if skin.get("carrot"):
            out[(nx, ny)] = (244, 128, 32)
            if row == 2:
                tip = [((nx + 1, ny), (244, 128, 32)), ((nx + 2, ny), (204, 88, 20))]
        for p, col in tip:
            out[p] = col
        for p, _ in tip:
            for n in N4(*p):
                if n not in out:
                    out[n] = (0, 0, 0)

    # Acessórios.
    acc_mask = set()
    for table, pal in skin["acc"]:
        acc = table[row]
        if lm.get(acc.at) is None:
            continue
        ax, ay = acc.anchor
        bx, by = lm[acc.at]
        pal_rgb = {k: rgb(v) for k, v in pal.items()}
        placed = {}
        for ty, line in enumerate(acc.rows):
            for tx, ch in enumerate(line):
                if ch == ".":
                    continue
                p = (bx + tx - ax, by + ty - ay)
                if not (0 <= p[0] < w and 0 <= p[1] < h):
                    raise SystemExit(f"acessório fora do quadro {skin['id']} linha {row}")
                if acc.behind and p in out:
                    continue
                col = pal_rgb[ch]
                if skin.get("cap_stripes") and table is NIGHTCAP and ch in "abc":
                    if (p[0] - bx + p[1] - by) % 4 in (0, 1):
                        col = rgb(skin["cap_stripes"]) if ch == "a" else (200, 140, 30)
                placed[p] = col
        for p, col in placed.items():
            out[p] = col
        acc_mask |= set(placed)
        if acc.ring:
            for p in placed:
                for n in N4(*p):
                    if n in placed:
                        continue
                    if acc.behind and n in out and n not in acc_mask:
                        continue
                    if 0 <= n[0] < w and 0 <= n[1] < h:
                        out[n] = (0, 0, 0)

    img = Image.new("RGBA", (w, h), CLEAR)
    px = img.load()
    for (x, y), c in out.items():
        px[x, y] = (*c, 255)
    return img


# --------------------------------------------------------------------------
# Folhas
# --------------------------------------------------------------------------
def build(skin):
    sheets = {}
    for anim, (w, h, n) in SHEETS.items():
        src = load(anim)
        out = Image.new("RGBA", (w * n, (h + PAD) * 8), CLEAR)
        for row in range(5):
            bases = {k: pixmap(crop(load(a), a, row, c)) for k, (a, c) in BASES.items()}
            for col in range(n):
                fr = Image.new("RGBA", (w, h + PAD), CLEAR)
                fr.paste(crop(src, anim, row, col), (0, PAD))
                pose, dx, dy = match_pose(pixmap(fr), bases)
                lm = shifted(LM[row][pose], dx, dy)
                img = paint(fr, row, lm, skin, col)
                out.paste(img, (col * w, row * (h + PAD)))
        h += PAD
        for row, mirror in ((5, 3), (6, 2), (7, 1)):
            for col in range(n):
                fr = out.crop((col * w, mirror * h, (col + 1) * w, (mirror + 1) * h))
                out.paste(fr.transpose(Image.FLIP_LEFT_RIGHT), (col * w, row * h))
        sheets[anim] = out
    return sheets


def lint(sheet, label):
    """Pixel solto (sem vizinho 4) ou cor encostada no vazio = defeito."""
    px = sheet.load()
    w, h = sheet.size
    bad = 0
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                continue
            ns = [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
            op = [0 <= a < w and 0 <= b < h and px[a, b][3] > 0 for a, b in ns]
            if not any(op):
                bad += 1
            elif px[x, y][:3] != (0, 0, 0) and not all(op):
                bad += 1
    if bad:
        print(f"  aviso {label}: {bad} pixels sem contorno/soltos")


def check_sheet(skin, sheets, path, scale=6):
    """Conferência: 5 direções (linhas) x 4 poses base (colunas), ampliadas."""
    picks = [("Walk", 0), ("Walk", 1), ("Walk", 3), ("Idle", 1)]
    cell_w, cell_h = 32, 36
    W = 4 * (cell_w * scale + 4)
    H = 5 * (cell_h * scale + 4)
    sheet = Image.new("RGBA", (W, H), (58, 74, 96, 255))
    for row in range(5):
        for j, (anim, col) in enumerate(picks):
            w, h, _ = SHEETS[anim]
            h += PAD
            fr = sheets[anim].crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
            fr = fr.crop((4, 4, 36, 4 + cell_h)) if anim == "Idle" else fr.crop((0, 0, 32, cell_h))
            z = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
            sheet.alpha_composite(z, (j * (cell_w * scale + 4), row * (cell_h * scale + 4)))
    sheet.save(path)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    CHECK.mkdir(parents=True, exist_ok=True)
    manifest = []
    for skin in SKINS:
        if only and skin["id"] not in only:
            continue
        sheets = build(skin)
        d = OUT / skin["id"]
        d.mkdir(parents=True, exist_ok=True)
        for anim, im in sheets.items():
            lint(im, f"{skin['id']} {anim}")
            im.save(d / f"{anim}.png", optimize=True)
        manifest.append({"id": skin["id"], "nome": skin["nome"], "desc": skin["desc"]})
        if "--check" in sys.argv:
            check_sheet(skin, sheets, CHECK / f"{skin['id']}.png")
        print("ok", skin["id"])
    meta = {a: {"w": SHEETS[a][0], "h": SHEETS[a][1] + PAD, "n": SHEETS[a][2], "r": 8,
                "d": META[a]["d"], "ax": META[a]["ax"], "ay": META[a]["ay"] + PAD} for a in SHEETS}
    (OUT / "meta.json").write_text(json.dumps({"s": 1, "a": meta}, indent=1))
    if not only:
        (OUT / "skins.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
