#!/usr/bin/env python3
"""Skin natalina "Pão de Mel" da linha Pichu -> Pikachu -> Raichu.

Gera as 7 animações (Idle, Walk, Attack, Shoot, Charge, Hurt, Faint), normal
e shiny, com o mesmo tamanho de quadro das folhas originais (geometria de
G.SPRITE_META, sem G.SKIN_SPRITE). --apply grava em
assets/pokemon/{172,25,26}/pao-de-mel/ e .../pao-de-mel/s/; sem --apply só em
tools/out/natal-pao-de-mel/<poke>/ (+ s/). Preview: tools/preview_pao_de_mel.html.

Shiny: o shiny desta linha é o mesmo desenho com outra paleta; cada cor shiny
é traduzida para a normal de mesmo papel, então a folha shiny sai com a MESMA
arte da normal (as faíscas de shiny do jogo continuam por cima). O Faint shiny
do Raichu é outra folha (= Hurt, 56x64 x2, "sa" no meta) e sai igual ao Hurt.

Mesma receita do Pão de Mel de tools/natal_pikachu_sprite.py (rampa de
biscoito #dc9048/#b06430/#7c4424, glacê branco por dentro do contorno com
sombra azulada, bochechas de bala rosa, botões vermelho e verde), com ajustes:
  * glacê: linha contínua com um "dente" para dentro a cada 4 px onde a massa
    é grossa (borda ondulada). Zigue-zague de degrau inteiro foi testado e, no
    tamanho real, virava pontilhado: piorava a leitura.
  * glacê nunca vira mancha: em parte de 2 px de largura (bracinho, ponta de
    orelha) o anel inteiro ficaria branco, então só fica o pixel que encosta em
    massa;
  * glacê chega a 1 px de olho/bochecha (antes 2: a lateral da cabeça ficava
    sem glacê);
  * botões de bala de 2x2 com brilho e sombra (antes 1 px cada, ilegíveis);
  * sombra escura solta (pinta no marrom) vira meio-tom.

Como funciona
-------------
Cada quadro é reconhecido como (pose-base, deslocamento) comparando com os
quadros-base de cada direção (igualdade exata de pixels), e os pontos marcados
na pose-base andam junto. Pontos por pose-base em LM_<POKÉMON>:
  chest: pixel de cima-esquerda do 1º botão (None = de costas, sem botão)
  btn:   forma dos botões (ver BUTTONS): "h" lado a lado, "v" um sobre o
         outro, "s" perfil 1x2, "p"/"q" Pichu (2x1)
  cheek: sementes das bochechas amarelas do Raichu nas vistas sem olho
  o:     (opcional) âncora do padrão do glacê; sem ela usa o olho, que anda
         com a cabeça, então o glacê não "pisca" no sobe-e-desce do Idle
Linhas 5, 6, 7 são espelhos exatos de 3, 2, 1 quando "mirror" (Pikachu,
Pichu): pinta-se a linha-base e vira-se o resultado. O Raichu tem arte própria
nas 8 direções (cauda sempre do mesmo lado), então tem 8 x 3 poses marcadas.

Mesmo desenho de origem -> mesma pintura (cache por desenho normalizado): o
Attack que repete o Walk deslocado, o Faint que começa no quadro do Idle, as
linhas repetidas do Faint e a shiny saem idênticas, só deslocadas.
Efeitos soltos sem contorno (gotas de suor e risquinhos do Hurt) ficam com a
cor original e não entram na pintura.
"cheek" marcado à mão desliga a detecção automática da bochecha (Raichu de
olho fechado, ou orelha perto do olho).

Pose nova: o gerador para no 1º quadro sem pose-base (ou sem marca) e diz
qual é; acrescentar o quadro em "bases" (letra nova), rodar --marks
[--poses=EF] para ver só as poses-base que a pintura usa, e marcar "chest" em
LM nas linhas que mostram a barriga.

  python3 tools/natal_pao_de_mel_sprite.py            # gera em tools/out
  python3 tools/natal_pao_de_mel_sprite.py --apply    # + grava em assets/pokemon/*/pao-de-mel
  python3 tools/natal_pao_de_mel_sprite.py raichu     # só um
  python3 tools/natal_pao_de_mel_sprite.py --check    # + folhas ampliadas em _check/
  python3 tools/natal_pao_de_mel_sprite.py --marks --poses=DEFG
  python3 tools/natal_pao_de_mel_sprite.py --test     # testes de consistência (lê assets)
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out" / "natal-pao-de-mel"
CHECK = OUT / "_check"
CLEAR = (0, 0, 0, 0)
SKIN_ID = "pao-de-mel"  # assets/pokemon/{dex}/pao-de-mel/ (+ s/), id em G.Skins


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# --------------------------------------------------------------------------
# Paleta Pão de Mel (a mesma do Pikachu Pão de Mel original)
# --------------------------------------------------------------------------
PAL = {
    "F0": rgb("#dc9048"), "F1": rgb("#b06430"), "F2": rgb("#7c4424"),
    "F3": rgb("#5a2c1a"),                       # 4º tom (só Raichu: marrom escuro)
    "C0": rgb("#ff6c8c"), "C1": rgb("#ffb4c8"),  # bala rosa (escuro, claro)
    # barriga do Raichu: massa clara (mesma família do biscoito)
    "BW": rgb("#fce0b0"), "B0": rgb("#f2c286"), "B1": rgb("#dc9c5c"), "B2": rgb("#b06430"),
    # glacê
    "I0": (255, 255, 255), "I1": (222, 230, 242), "I2": (172, 184, 208),
    "K": (0, 0, 0), "EW": (255, 255, 255),
}
# Botões de bala 2x2: brilho, base, sombra.
BTN = {
    "r": [rgb("#ff8c98"), rgb("#e82838"), rgb("#a01428")],
    "g": [rgb("#8ce890"), rgb("#3cb050"), rgb("#1c7838")],
}

# --------------------------------------------------------------------------
# Pokémon
# --------------------------------------------------------------------------
# Mapeamento cor original -> papel. Y* (amarelo do Raichu) vira bochecha onde
# há semente "cheek"; o resto (orelha por dentro e raio da cauda) vira glacê.
PIKACHU_ROLES = {
    (255, 247, 0): "F0", (223, 183, 0): "F1", (223, 175, 103): "F1",
    (191, 119, 39): "F2", (167, 111, 0): "F2",
    (215, 63, 0): "C0", (255, 135, 95): "C1",
    (255, 255, 255): "EW", (0, 0, 0): "K",
}
PICHU_ROLES = {
    (255, 255, 143): "F0", (223, 183, 71): "F1",
    (191, 119, 39): "F2", (167, 111, 0): "F2",
    (215, 63, 0): "C0", (255, 135, 95): "C1",
    (255, 255, 255): "EW", (0, 0, 0): "K",
}
RAICHU_ROLES = {
    (255, 175, 71): "F0", (223, 135, 31): "F1", (167, 95, 31): "F2", (119, 63, 0): "F3",
    (255, 247, 0): "Y0", (223, 183, 0): "Y1",
    (255, 247, 159): "B0", (215, 191, 103): "B1", (183, 135, 39): "B2",
    (255, 255, 255): "W",  # olho (EW) ou barriga (BW): decide pela vizinhança
    (0, 0, 0): "K",
    # Shoot/Charge: boca aberta (rosa) vira bala rosa; um marrom do Pikachu solto.
    (255, 143, 175): "C0", (255, 199, 215): "C1", (167, 111, 0): "F2",
}

# Pikachu: pontos copiados de tools/natal_pikachu_sprite.py (crown -> o).
# Coordenadas na folha da pose-base (Walk 32x40 em A/B/C, Idle 40x56 em D).
LM_PIKACHU = {
    0: {"A": {"o": (15, 6), "chest": (13, 19), "btn": "h"},
        "B": {"o": (15, 7), "chest": (13, 20), "btn": "h"},
        "C": {"o": (15, 7), "chest": (13, 20), "btn": "h"},
        "D": {"o": (19, 9), "chest": (17, 20), "btn": "h"}},
    1: {"A": {"o": (16, 6), "chest": (14, 19), "btn": "h"},
        "B": {"o": (16, 7), "chest": (14, 20), "btn": "h"},
        "C": {"o": (16, 7), "chest": (14, 20), "btn": "h"},
        "D": {"o": (22, 11), "chest": (14, 22), "btn": "h"}},
    2: {"A": {"o": (17, 7), "chest": (18, 18), "btn": "s"},
        "B": {"o": (17, 8), "chest": (18, 19), "btn": "s"},
        "C": {"o": (17, 8), "chest": (17, 18), "btn": "s"},
        "D": {"o": (23, 11), "chest": (18, 20), "btn": "s"}},
    3: {"A": {"o": (17, 6), "chest": None},
        "B": {"o": (17, 7), "chest": None},
        "C": {"o": (17, 8), "chest": None},
        "D": {"o": (23, 8), "chest": None}},
    4: {"A": {"o": (14, 6), "chest": None},
        "B": {"o": (14, 7), "chest": None},
        "C": {"o": (14, 7), "chest": None},
        "D": {"o": (18, 7), "chest": None}},
}

# Pichu: corpinho mínimo. De frente, 2 balas de 2x1 lado a lado ("p");
# de lado/diagonal não cabe: bala vermelha 2x1 em cima da verde ("q").
LM_PICHU = {
    0: {"A": {"chest": (13, 25), "btn": "p"},
        "B": {"chest": (12, 23), "btn": "p"},
        "C": {"chest": (14, 23), "btn": "p"}},
    1: {"A": {"chest": (14, 25), "btn": "q"},
        "B": {"chest": (15, 22), "btn": "q"},
        "C": {"chest": (16, 23), "btn": "q"}},
    2: {"A": {"chest": (16, 24), "btn": "q"},
        "B": {"chest": (15, 22), "btn": "q"},
        "C": {"chest": (14, 23), "btn": "q"}},
    3: {"A": {"chest": None}, "B": {"chest": None}, "C": {"chest": None}},
    4: {"A": {"chest": None}, "B": {"chest": None}, "C": {"chest": None}},
}

# Raichu: 8 direções com arte própria. Botões de 2x2 sobre a barriga de massa
# clara: de frente lado a lado ("h", como o Pikachu), na diagonal um em cima
# do outro ("v"). Bolinha de 5 px ("+") foi testada e parecia flor/trevo.
LM_RAICHU = {
    0: {"A": {"chest": (17, 21), "btn": "h"}, "B": {"chest": (17, 22), "btn": "h"},
        "C": {"chest": (17, 22), "btn": "h"}},
    1: {"A": {"chest": (22, 20)}, "B": {"chest": (22, 21)}, "C": {"chest": (22, 21)}},
    # de perfil o braço cobre a barriga: sem botão
    2: {"A": {"chest": None}, "B": {"chest": None}, "C": {"chest": None}},
    # de costas na diagonal só aparece a bochecha (sem olho): semente à mão
    3: {"A": {"chest": None, "cheek": [(25, 15)]}, "B": {"chest": None, "cheek": [(24, 17)]},
        "C": {"chest": None, "cheek": [(26, 16)]}},
    4: {"A": {"chest": None}, "B": {"chest": None}, "C": {"chest": None}},
    5: {"A": {"chest": None, "cheek": [(12, 15)]}, "B": {"chest": None, "cheek": [(12, 16)]},
        "C": {"chest": None, "cheek": [(13, 16)]}},
    6: {"A": {"chest": None}, "B": {"chest": None}, "C": {"chest": None}},
    7: {"A": {"chest": (16, 20)}, "B": {"chest": (16, 21)}, "C": {"chest": (16, 21)}},
}

# --------------------------------------------------------------------------
# Poses novas (Attack, Shoot, Charge, Hurt, Faint). Marcadas à mão nas folhas
# de --marks / ASCII: botões no mesmo lugar do corpo que no Walk (logo abaixo
# da boca/bochecha, centrados entre os olhos de frente, na frente da barriga
# de perfil). Deitado (Faint) não tem botão: a barriga fica para baixo.
# --------------------------------------------------------------------------
_NONE = {"chest": None}
for _row, _poses in {
    0: {"E": {"chest": (18, 29), "btn": "h"},   # Shoot 4 / Charge: braços abertos
        "F": {"chest": (21, 27), "btn": "h"},   # Hurt
        "G": _NONE, "H": _NONE, "I": _NONE},
    1: {"E": {"chest": (22, 29), "btn": "h"}, "F": {"chest": (19, 26), "btn": "h"},
        "G": _NONE, "H": _NONE, "I": _NONE},
    2: {"E": {"chest": (25, 25), "btn": "s"}, "F": {"chest": (23, 28), "btn": "s"},
        "G": _NONE, "H": _NONE, "I": _NONE},
    3: {"E": _NONE, "F": _NONE, "G": _NONE, "H": _NONE, "I": _NONE},
    4: {"E": _NONE, "F": _NONE, "G": _NONE, "H": _NONE, "I": _NONE},
}.items():
    LM_PIKACHU[_row].update({k: dict(v) for k, v in _poses.items()})

for _row, _poses in {
    0: {"E": {"chest": (33, 61), "btn": "p"},   # Attack 5 / Charge: braços para cima
        "F": {"chest": (18, 23), "btn": "p"},   # Hurt
        "G": _NONE, "H": _NONE, "I": _NONE},
    1: {"E": {"chest": (58, 60), "btn": "q"}, "F": {"chest": (17, 23), "btn": "q"},
        "G": _NONE, "H": _NONE, "I": _NONE},
    2: {"E": {"chest": (60, 39), "btn": "q"}, "F": {"chest": (17, 26), "btn": "q"},
        "G": _NONE, "H": _NONE, "I": _NONE},
    3: {"E": _NONE, "F": _NONE, "G": _NONE, "H": _NONE, "I": _NONE},
    4: {"E": _NONE, "F": _NONE, "G": _NONE, "H": _NONE, "I": _NONE},
}.items():
    LM_PICHU[_row].update({k: dict(v) for k, v in _poses.items()})

# Raichu: D = Attack 3 (agachado: a barriga vira uma faixa de 3 px na
# diagonal -> bala 2x1 sobre 2x1, "q"), E = Shoot 4, F = Charge, G = Hurt.
_FAINT = {"H": _NONE, "I": _NONE, "J": _NONE}
_NOCHEEK = {"chest": None, "cheek": []}  # amarelo perto do "olho" é orelha
for _row, _poses in {
    0: {"D": {"chest": (34, 39), "btn": "h"},
        "E": {"chest": (17, 23), "btn": "h", "cheek": [(13, 15), (25, 15)]},
        "F": {"chest": (18, 19), "btn": "h", "cheek": [(14, 11), (26, 11)]},
        "G": {"chest": (25, 29), "btn": "h", "cheek": [(22, 23), (32, 23)]}, **_FAINT,
        # Faint deitado de olho fechado: bochecha à mão (as outras linhas
        # repetem o mesmo quadro e saem do cache)
        "I": {"chest": None, "cheek": [(12, 17)]}, "J": {"chest": None, "cheek": [(8, 25)]}},
    1: {"D": {"chest": (44, 39), "btn": "q"},
        "E": {"chest": (22, 21), "cheek": [(26, 13), (17, 16)]},
        "F": {"chest": (22, 16), "cheek": [(26, 8), (17, 11)]},
        "G": {"chest": (26, 28), "cheek": [(32, 23)]}, **_FAINT},
    2: {"D": _NONE, "E": _NONE, "F": {"chest": None, "cheek": [(22, 8)]},
        "G": {"chest": None, "cheek": [(25, 26)]}, **_FAINT,
        "I": {"chest": None, "cheek": [(26, 17)]}, "J": {"chest": None, "cheek": [(29, 25)]}},
    3: {"D": {"chest": None, "cheek": [(49, 16)]}, "E": _NOCHEEK, "F": _NOCHEEK, "G": _NONE, **_FAINT},
    4: {"D": _NONE, "E": _NOCHEEK, "F": _NOCHEEK, "G": _NONE, **_FAINT},
    5: {"D": {"chest": None, "cheek": [(20, 16)]}, "E": _NOCHEEK, "F": _NOCHEEK, "G": _NONE, **_FAINT},
    6: {"D": _NONE, "E": _NONE, "F": {"chest": None, "cheek": [(15, 8)]},
        "G": {"chest": None, "cheek": [(29, 26)]}, **_FAINT},
    7: {"D": {"chest": (26, 39), "btn": "q"},
        "E": {"chest": (16, 21), "cheek": [(13, 13), (20, 16)]},
        "F": {"chest": (16, 16), "cheek": [(13, 8), (20, 11)]},
        "G": {"chest": (28, 28), "cheek": [(23, 23)]}, **_FAINT},
}.items():
    LM_RAICHU[_row].update({k: dict(v) for k, v in _poses.items()})

for _r in LM_RAICHU.values():
    for _p in _r.values():
        _p.setdefault("btn", "v")

ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]

POKES = {
    "pichu": {
        "dex": 172, "nome": "Pichu", "anims": ANIMS, "mirror": True,
        "roles": PICHU_ROLES,
        # Attack/Shoot repetem A/B/C deslocados; Charge = E.
        "bases": {"A": ("Walk", 0), "B": ("Walk", 1), "C": ("Walk", 5),
                  "E": ("Attack", 5), "F": ("Hurt", 0),
                  "G": ("Faint", 0), "H": ("Faint", 1), "I": ("Faint", 2)},
        "lm": LM_PICHU,
    },
    "pikachu": {
        "dex": 25, "nome": "Pikachu", "anims": ANIMS, "mirror": True,
        "roles": PIKACHU_ROLES,
        # Attack repete A/B/D; Shoot 0-3 = A; Charge = E.
        "bases": {"A": ("Walk", 0), "B": ("Walk", 1), "C": ("Walk", 3), "D": ("Idle", 1),
                  "E": ("Shoot", 4), "F": ("Hurt", 0),
                  "G": ("Faint", 0), "H": ("Faint", 1), "I": ("Faint", 2)},
        "lm": LM_PIKACHU,
    },
    "raichu": {
        "dex": 26, "nome": "Raichu", "anims": ANIMS, "mirror": False,
        "roles": RAICHU_ROLES,
        # Attack 0-2 e Shoot 0-3 repetem A/B deslocados.
        "bases": {"A": ("Walk", 0), "B": ("Walk", 1), "C": ("Walk", 3),
                  "D": ("Attack", 3), "E": ("Shoot", 4), "F": ("Charge", 0), "G": ("Hurt", 0),
                  "H": ("Faint", 0), "I": ("Faint", 1), "J": ("Faint", 2)},
        "lm": LM_RAICHU,
    },
}


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------
def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def N8(x, y):
    return [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]


def sprite_meta(dex):
    """Lê a geometria do jogo em js/data/sprites-meta.js (gerado)."""
    txt = (ROOT / "js" / "data" / "sprites-meta.js").read_text()
    m = re.search(rf"^\s*{dex}: (\{{.*\}}),?\s*$", txt, re.M)
    if not m:
        raise SystemExit(f"dex {dex} sem meta")
    return json.loads(m.group(1))


def pixmap(fr):
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(fr.height) for x in range(fr.width) if px[x, y][3] >= 128}


def norm(pm):
    mx = min(p[0] for p in pm)
    my = min(p[1] for p in pm)
    return frozenset(((x - mx, y - my), c) for (x, y), c in pm.items()), (mx, my)


def split_fx(pm):
    """(corpo, efeitos). Efeito = pedaço solto sem nenhum pixel de contorno
    preto (gotas de suor do Hurt, risquinhos de susto): fica com a cor
    original e não entra na pintura nem no reconhecimento da pose."""
    body, fx = {}, {}
    seen = set()
    for p in pm:
        if p in seen:
            continue
        comp = flood(p, lambda n: n in pm)
        seen |= comp
        dst = body if any(pm[q] == (0, 0, 0) for q in comp) else fx
        for q in comp:
            dst[q] = pm[q]
    # Gota de suor encostada no contorno: o pedaço sem preto que tem o azul
    # do suor também é efeito.
    # Risquinho de susto que só encosta no contorno pela diagonal: pedaço sem
    # nenhum vizinho preto de lado também é efeito (a massa sempre encosta de
    # lado no contorno).
    seen = set()
    K = (0, 0, 0)
    for p in list(body):
        if p in seen or p not in body or body[p] == K:
            continue
        comp = flood(p, lambda n: n in body and body[n] != K, N4)
        seen |= comp
        sweat = any(body[q] == FX_COLOR for q in comp)
        loose = not any(body.get(n) == K for q in comp for n in N4(*q))
        if sweat or loose:
            for q in comp:
                fx[q] = body.pop(q)
    # mesma ordem do quadro (a pintura não depende dela, mas fica estável)
    return {p: pm[p] for p in pm if p in body}, {p: pm[p] for p in pm if p in fx}


FX_COLOR = (143, 223, 255)


def body_only(pm):
    return split_fx(pm)[0]


def load_rgba(path):
    return Image.open(path).convert("RGBA")


def shiny_map(src, anims):
    """Cor shiny -> cor normal, lendo as duas folhas pixel a pixel (mesmo
    desenho, outra paleta). Folha de tamanho diferente (Faint shiny do Raichu)
    fica de fora."""
    mp = {}
    for a in anims:
        n, s = load_rgba(src / f"{a}.png"), load_rgba(src / "s" / f"{a}.png")
        if n.size != s.size:
            continue
        pn, ps = n.load(), s.load()
        for y in range(n.height):
            for x in range(n.width):
                if pn[x, y][3] >= 128 and ps[x, y][3] >= 128:
                    mp.setdefault(ps[x, y][:3], pn[x, y][:3])
    return mp


def recolor(img, mp):
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            c = px[x, y]
            if c[3] >= 128 and c[:3] in mp:
                px[x, y] = (*mp[c[:3]], c[3])
    return out


class Poke:
    """shiny=True: lê assets/pokemon/{dex}/s/ e traduz as cores shiny para as
    normais (mesmo papel), então a pintura é a mesma e a folha sai com o
    tamanho da shiny original (G.SPRITE_META "sa")."""

    def __init__(self, key, shiny=False):
        self.key = key
        self.shiny = shiny
        self.cfg = POKES[key]
        self.meta = sprite_meta(self.cfg["dex"])
        self.src = ROOT / "assets" / "pokemon" / str(self.cfg["dex"])
        if shiny:
            mp = shiny_map(self.src, self.cfg["anims"])
            self.sheets = {a: self._shiny_sheet(a, mp) for a in self.cfg["anims"]}
        else:
            self.sheets = {a: load_rgba(self.src / f"{a}.png") for a in self.cfg["anims"]}
        # Poses-base sempre da folha normal (as marcas são dela).
        self.base_sheets = ({a: load_rgba(self.src / f"{a}.png") for a in self.cfg["anims"]}
                            if shiny else self.sheets)

    def _shiny_sheet(self, anim, mp):
        """Folha shiny traduzida para as cores normais. Se é o mesmo desenho
        da normal (mesmo tamanho, mesma silhueta e cada pixel com o mesmo
        papel), usa-se a normal tal qual: o mapa de cores pode ser ambíguo
        (o Raichu shiny usa um só azul para dois marrons de mesmo papel)."""
        s = load_rgba(self.src / "s" / f"{anim}.png")
        n = load_rgba(self.src / f"{anim}.png")
        roles = self.cfg["roles"]
        if n.size == s.size:
            pn, ps = n.load(), s.load()
            same = True
            for y in range(n.height):
                for x in range(n.width):
                    a, b = pn[x, y], ps[x, y]
                    if (a[3] >= 128) != (b[3] >= 128):
                        same = False
                    elif a[3] >= 128 and roles.get(a[:3], a[:3]) != roles.get(mp.get(b[:3]), mp.get(b[:3])):
                        same = False
                    if not same:
                        break
                if not same:
                    break
            if same:
                return n
        return recolor(s, mp)

    def gmeta(self, anim, base=False):
        if self.shiny and not base and anim in self.meta.get("sa", {}):
            return self.meta["sa"][anim]
        return self.meta["a"][anim]

    def dims(self, anim, base=False):
        m = self.gmeta(anim, base)
        return m["w"], m["h"], m["n"]

    def base_frame(self, anim, row, col):
        w, h, _ = self.dims(anim, base=True)
        return self.base_sheets[anim].crop((col * w, row * h, (col + 1) * w, (row + 1) * h))

    def frame(self, anim, row, col):
        w, h, _ = self.dims(anim)
        return self.sheets[anim].crop((col * w, row * h, (col + 1) * w, (row + 1) * h))

    def base_shapes(self, row):
        cache = self.__dict__.setdefault("_bs", {})
        if row not in cache:
            cache[row] = {pose: norm(body_only(pixmap(self.base_frame(anim, row, col))))
                          for pose, (anim, col) in self.cfg["bases"].items()}
        return cache[row]

    def match(self, pm, row):
        """(pose, dx, dy): o quadro é a pose-base deslocada por (dx, dy)."""
        shape, (fx, fy) = norm(pm)
        for pose, (bshape, (bx, by)) in self.base_shapes(row).items():
            if shape == bshape:
                return pose, fx - bx, fy - by
        return None


# --------------------------------------------------------------------------
# Pintura
# --------------------------------------------------------------------------
BODY = ("F0", "F1", "F2", "F3", "B0", "B1", "B2", "BW")
ICED = ("F0", "F1", "F2", "B0", "B1", "B2", "BW")  # F3 (cabo da cauda do Raichu) fica massa
FACE_R = 1   # glacê não chega a menos de 1 px de olho e bochecha
BUMP = 4     # um dente de glacê a cada 4 px de borda
DESPECKLE = True  # sombra escura solta vira meio-tom (tira as pintas)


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


def flood(seed, ok, nb=N8):
    seen = {seed}
    st = [seed]
    while st:
        p = st.pop()
        for n in nb(*p):
            if n not in seen and ok(n):
                seen.add(n)
                st.append(n)
    return seen


def roles_of(pm, table, lm):
    roles = {}
    for p, c in pm.items():
        r = table.get(c)
        if r is None:
            raise SystemExit(f"cor sem papel {c}")
        roles[p] = r
    # Branco do Raichu: barriga (encosta no creme) ou olho.
    whites = [p for p, r in roles.items() if r == "W"]
    for p in whites:
        comp = flood(p, lambda n: roles.get(n) in ("W", "BW"))
        belly = len(comp) >= 3 or any(roles.get(n, "")[:1] == "B" for q in comp for n in N8(*q))
        for q in comp:
            roles[q] = "BW" if belly else "EW"
    # Amarelo: bochecha (mancha amarela a até 2 px de um olho, ou com
    # semente "cheek" marcada à mão nas vistas sem olho); glacê no resto
    # (orelha por dentro, raio da cauda).
    eyes = [p for p, r in roles.items() if r == "EW"]
    seeds = list(lm.get("cheek", ()))
    # Com "cheek" marcado à mão, só valem as sementes marcadas (pose em que o
    # olho fica longe da bochecha, ou orelha perto do olho).
    for p, r in roles.items():
        if "cheek" in lm:
            break
        if r[:1] == "Y" and any(max(abs(p[0] - e[0]), abs(p[1] - e[1])) <= 2 for e in eyes):
            seeds.append(p)
    for s in seeds:
        if roles.get(s, "")[:1] not in ("Y", "C"):
            raise SystemExit(f"semente de bochecha fora do amarelo {s}")
        # Semente já pintada por outra (Raichu: amarelo a até 2 px do olho)
        # passa ao tom escuro da bala: sombra rosa junto ao olho. É o visual
        # aprovado do Idle/Walk; a ordem é a do quadro (linha a linha), então
        # o mesmo desenho sai sempre igual.
        for q in flood(s, lambda n: roles.get(n, "")[:1] == "Y", N4):
            roles[q] = "C1" if roles[q] == "Y0" else "C0"
    for p, r in roles.items():
        if r[:1] == "Y":
            roles[p] = "YI0" if r == "Y0" else "YI1"
    # Ruído: no amarelo a sombra escura solta quase some, mas no marrom do
    # biscoito vira pinta. Sombra F2 isolada (sem vizinho escuro/contorno)
    # passa a meio-tom F1; linhas e manchas de sombra ficam.
    if DESPECKLE:
        dark = ("F2", "F3", "K")
        lone = [p for p, r in roles.items()
                if r == "F2" and not any(roles.get(n) in dark for n in N4(*p))]
        for p in lone:
            roles[p] = "F1"
    return roles


def face_zone(roles, r=FACE_R):
    zone = set()
    for (x, y), role in roles.items():
        if role in ("EW", "C0", "C1"):
            for dx in range(-r, r + 1):
                for dy in range(-r, r + 1):
                    zone.add((x + dx, y + dy))
    return zone


def icing(roles, dist, face, o):
    """Glacê: linha contínua logo por dentro do contorno (como no Pão de Mel
    original) com um dente para dentro a cada BUMP px -> borda ondulada de
    glacê confeitado. O dente só entra onde a massa é grossa (atrás dele ainda
    há massa), senão a parte fina fica só com a linha."""
    def body(p):
        return roles.get(p) in ICED and p not in face

    ring = {p for p in roles if body(p) and dist.get(p) == 2}
    # Glacê é linha sobre a massa, nunca mancha: em parte de 2 px de largura
    # (bracinho do Pichu, ponta de orelha) o anel inteiro viraria branco.
    # Só fica o pixel que encosta em massa que não é glacê.
    ring = {p for p in ring if any(roles.get(n) in BODY and n not in ring for n in N4(*p))}
    ox, oy = o
    ice = set(ring)
    for p in ring:
        x, y = p
        for n in N4(*p):
            if not (body(n) and dist.get(n) == 3 and n not in ring):
                continue
            # dente para dentro: borda horizontal conta em x, vertical em y
            u = (x - ox) if n[0] == x else (y - oy)
            if u % BUMP:
                continue
            behind = (2 * n[0] - x, 2 * n[1] - y)
            if body(behind) and dist.get(behind, 0) >= 4:
                ice.add(n)
            break
    return ice


def paint(fr_pm, roles, lm):
    opaque = set(fr_pm)
    dist = dist_to_clear(opaque)
    face = face_zone(roles)
    out = {}
    for p, r in roles.items():
        if r in ("YI0", "YI1"):
            out[p] = PAL["I0"] if r == "YI0" else PAL["I1"]
        else:
            out[p] = PAL[r]
    for p in icing(roles, dist, face, anchor(roles, lm)):
        r = roles[p]
        out[p] = PAL["I1"] if r in ("F2", "F3", "B2") else PAL["I0"]
    # Botões de bala.
    if lm.get("chest"):
        bx, by = lm["chest"]
        for dx, dy, col, t in BUTTONS[lm.get("btn", "v")]:
            q = (bx + dx, by + dy)
            if roles.get(q) not in BODY:
                raise SystemExit(f"botão fora da massa em {q}")
            out[q] = BTN[col][t]
    return out


# Formas dos botões: (dx, dy, cor, tom) a partir do ponto "chest".
# tom 0 = brilho, 1 = base, 2 = sombra.
_SQ = [(0, 0, 0), (1, 0, 1), (0, 1, 1), (1, 1, 2)]
_PLUS = [(0, -1, 1), (-1, 0, 1), (0, 0, 0), (1, 0, 1), (0, 1, 2)]
BUTTONS = {
    # 2x2 vermelho em cima, 2x2 verde embaixo (Pikachu)
    "v": [(x, y, "r", t) for x, y, t in _SQ] + [(x, y + 3, "g", t) for x, y, t in _SQ],
    # 2x2 lado a lado, centrado no peito (Pikachu de frente: em pé, o "v"
    # ficava colado na boca e parecia língua)
    "h": [(x, y, "r", t) for x, y, t in _SQ] + [(x + 3, y, "g", t) for x, y, t in _SQ],
    # bala redonda de 5 px, vermelha em cima, verde embaixo (Raichu)
    "+": [(x, y, "r", t) for x, y, t in _PLUS] + [(x, y + 4, "g", t) for x, y, t in _PLUS],
    # perfil: 1x2 + 1x2 (brilho em cima, sombra embaixo)
    "s": [(0, 0, "r", 0), (0, 1, "r", 2), (0, 3, "g", 0), (0, 4, "g", 2)],
    # Pichu de frente: 2x1 + 2x1 lado a lado
    "p": [(0, 0, "r", 0), (1, 0, "r", 1), (3, 0, "g", 0), (4, 0, "g", 1)],
    # Pichu de lado: 2x1 vermelho em cima de 2x1 verde
    "q": [(0, 0, "r", 0), (1, 0, "r", 1), (0, 1, "g", 1), (1, 1, "g", 2)],
}


def anchor(roles, lm):
    """Âncora do padrão do zigue-zague: o olho de cima-esquerda (anda com a
    cabeça), ou o ponto "o" marcado, ou o canto do quadro (vistas de costas)."""
    if lm.get("o"):
        return lm["o"]
    eyes = [p for p, r in roles.items() if r == "EW"]
    if eyes:
        return min(eyes, key=lambda p: (p[1], p[0]))
    return (min(p[0] for p in roles), min(p[1] for p in roles))


def to_img(out, w, h):
    img = Image.new("RGBA", (w, h), CLEAR)
    px = img.load()
    for (x, y), c in out.items():
        px[x, y] = (*c, 255)
    return img


def shifted(lm, dx, dy):
    res = {}
    for k, v in lm.items():
        if v is None or isinstance(v, str):
            res[k] = v
        elif k == "cheek":
            res[k] = [(a + dx, b + dy) for a, b in v]
        else:
            res[k] = (v[0] + dx, v[1] + dy)
    return res


# --------------------------------------------------------------------------
# Folhas
# --------------------------------------------------------------------------
LENIENT = False  # --marks: pose sem marca vira "sem botão" só para listar o que falta


def build(poke, cache=None):
    """Pinta todas as folhas. `cache`: desenho de origem normalizado -> pintura
    normalizada. O mesmo desenho (em qualquer linha, animação ou na shiny
    traduzida) sai sempre igual, só deslocado. Passar o cache da folha normal
    para a shiny garante a mesma arte nas duas."""
    cfg = poke.cfg
    cache = {} if cache is None else cache
    sheets = {}
    used = set()

    def paint_frame(pm, row, where):
        key, (fx0, fy0) = norm(pm)
        if key in cache:
            return {(x + fx0, y + fy0): c for (x, y), c in cache[key].items()}
        hit = poke.match(pm, row)
        if hit is None:
            raise SystemExit(f"{poke.key} {where}: sem pose-base")
        pose, dx, dy = hit
        try:
            base_lm = cfg["lm"][row][pose]
        except KeyError:
            if not LENIENT:
                raise SystemExit(f"{poke.key} {where}: falta marcar pose {pose} na linha {row}")
            base_lm = {"chest": None}
        used.add((row, pose))
        lm = shifted(base_lm, dx, dy)
        roles = roles_of(pm, cfg["roles"], lm)
        res = paint(pm, roles, lm)
        cache[key] = {(x - fx0, y - fy0): c for (x, y), c in res.items()}
        return res

    def mirrored(src, target):
        flip = {(-x, y): c for (x, y), c in src.items()}
        tx = min(p[0] for p in target)
        ty = min(p[1] for p in target)
        fx = min(p[0] for p in flip)
        fy = min(p[1] for p in flip)
        moved = {(x - fx + tx, y - fy + ty): c for (x, y), c in flip.items()}
        return moved if set(moved) == set(target) else None

    for anim in cfg["anims"]:
        w, h, n = poke.dims(anim)
        out = Image.new("RGBA", (w * n, h * 8), CLEAR)
        painted = {}
        # Pikachu/Pichu: 5, 6, 7 são espelhos de 3, 2, 1 -> pinta-se a linha
        # de origem e vira-se. Quando não é espelho (o Faint deita sempre para
        # o mesmo lado), o quadro vai pelo cache/pose-base como qualquer outro.
        for row in range(8):
            for col in range(n):
                pm = pixmap(poke.frame(anim, row, col))
                if not pm:
                    continue
                body, fx = split_fx(pm)
                res = None
                if cfg["mirror"] and row >= 5:
                    # desenho já pintado (o Faint repete o quadro do Idle ←)
                    # vale mais que o espelho: mesma origem, mesma saída
                    key, (fx0, fy0) = norm(body)
                    if key in cache:
                        res = {(x + fx0, y + fy0): c for (x, y), c in cache[key].items()}
                    else:
                        res = mirrored(painted[(8 - row, col)], body)
                        if res is not None:
                            cache[key] = {(x - fx0, y - fy0): c for (x, y), c in res.items()}
                if res is None:
                    res = paint_frame(body, row if row < 5 or not cfg["mirror"] else 8 - row,
                                      f"{anim} linha {row} quadro {col}")
                painted[(row, col)] = res
                full = dict(res)
                full.update(fx)
                out.paste(to_img(full, w, h), (col * w, row * h))
        sheets[anim] = out
    return sheets, used


def lint(sheet, label, orig=None):
    """Pixel de cor encostado no vazio ou pixel solto = defeito (mostra quantos).
    Com `orig`, não conta o que já era assim no original (suor, risquinhos)."""
    px = sheet.load()
    po = orig.load() if orig is not None else None
    w, h = sheet.size
    bad = 0
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0 or px[x, y][:3] == (0, 0, 0):
                continue
            if any(not (0 <= a < w and 0 <= b < h) or px[a, b][3] == 0 for a, b in N4(x, y)):
                if po is not None and po[x, y][:3] != (0, 0, 0):
                    continue  # já era cor na borda no original (mesma silhueta)
                bad += 1
    if bad:
        print(f"  aviso {label}: {bad} pixels de cor sem contorno")


# --------------------------------------------------------------------------
# Conferência
# --------------------------------------------------------------------------
def check_sheet(poke, sheets, path, scale=5):
    """8 direções (linhas) x poses-base, original | skin, recortado no
    retângulo que contém todos os quadros, ampliado."""
    cfg = poke.cfg
    picks = list(cfg["bases"].values())
    boxes = []
    for anim, col in picks:
        w, h, _ = poke.dims(anim)
        bb = [w, h, 0, 0]
        for row in range(8):
            fb = sheets[anim].crop((col * w, row * h, (col + 1) * w, (row + 1) * h)).getbbox()
            if fb:
                bb = [min(bb[0], fb[0]), min(bb[1], fb[1]), max(bb[2], fb[2]), max(bb[3], fb[3])]
        boxes.append(bb)
    cws = [(b[2] - b[0]) * scale for b in boxes]
    ch = max(b[3] - b[1] for b in boxes) * scale
    W = sum(2 * c + 3 * scale for c in cws)
    H = 8 * (ch + scale)
    sheet = Image.new("RGBA", (W, H), (58, 74, 96, 255))
    for row in range(8):
        ox = 0
        for (anim, col), bb, cw in zip(picks, boxes, cws):
            w, h, _ = poke.dims(anim)
            for k, im in enumerate((poke.sheets[anim], sheets[anim])):
                fr = im.crop((col * w, row * h, (col + 1) * w, (row + 1) * h)).crop(bb)
                z = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
                sheet.alpha_composite(z, (ox + k * cw, row * (ch + scale)))
            ox += 2 * cw + 3 * scale
    sheet.save(path)


def marks(poke, path, scale=12, only_poses=None, only_rows=None):
    """Poses-base com grade de 1 px, coordenadas e pontos marcados.
    only_poses: letras (--poses=EFG); only_rows: pares (linha, pose) que a
    pintura usa de fato (as outras linhas vêm de espelho ou cache)."""
    cfg = poke.cfg
    rows = sorted({r for r, _ in only_rows}) if only_rows else (range(5) if cfg["mirror"] else range(8))
    poses = [(k, v) for k, v in cfg["bases"].items() if not only_poses or k in only_poses]
    cw = max(poke.dims(a)[0] for _, (a, _) in poses)
    ch = max(poke.dims(a)[1] for _, (a, _) in poses)
    W = len(poses) * (cw * scale + 30)
    H = len(rows) * (ch * scale + 30)
    img = Image.new("RGBA", (W, H), (40, 52, 70, 255))
    d = ImageDraw.Draw(img)
    for i, row in enumerate(rows):
        for j, (pose, (anim, col)) in enumerate(poses):
            if only_rows and (row, pose) not in only_rows:
                continue
            w, h, _ = poke.dims(anim)
            ox, oy = j * (cw * scale + 30) + 24, i * (ch * scale + 30) + 24
            fr = poke.frame(anim, row, col)
            img.alpha_composite(fr.resize((w * scale, h * scale), Image.NEAREST), (ox, oy))
            for x in range(w + 1):
                d.line([(ox + x * scale, oy), (ox + x * scale, oy + h * scale)],
                       fill=(255, 255, 255, 110 if x % 5 == 0 else 35))
            for y in range(h + 1):
                d.line([(ox, oy + y * scale), (ox + w * scale, oy + y * scale)],
                       fill=(255, 255, 255, 110 if y % 5 == 0 else 35))
            for x in range(0, w, 5):
                d.text((ox + x * scale + 2, oy - 12), str(x), fill=(255, 255, 255, 255))
            for y in range(0, h, 5):
                d.text((ox - 20, oy + y * scale + 2), str(y), fill=(255, 255, 255, 255))
            d.text((ox, oy + h * scale + 2), f"linha {row} pose {pose} ({anim} {col})", fill=(255, 220, 120, 255))
            lm = cfg["lm"].get(row, {}).get(pose, {})
            cols = {"o": (0, 255, 255), "chest": (255, 0, 255), "cheek": (0, 255, 0)}
            for k, v in lm.items():
                pts = v if k == "cheek" else ([v] if isinstance(v, tuple) else [])
                for (x, y) in pts:
                    d.rectangle([ox + x * scale, oy + y * scale, ox + (x + 1) * scale - 1, oy + (y + 1) * scale - 1],
                                outline=(*cols.get(k, (255, 255, 0)), 255), width=2)
    img.save(path)


# --------------------------------------------------------------------------
# Testes (--test): lê as folhas gravadas em assets/pokemon/{dex}/pao-de-mel/
# --------------------------------------------------------------------------
# Idle/Walk aprovados pelo dono (sha256 dos pixels RGBA, 16 primeiros).
APPROVED = {
    ("pichu", "Idle"): "a70bb01364ed2e75", ("pichu", "Walk"): "83b4674f579cd452",
    ("pikachu", "Idle"): "a835b356b4ee9d0b", ("pikachu", "Walk"): "37418e64f46df40f",
    ("raichu", "Idle"): "bcc6e8b5ba0e0869", ("raichu", "Walk"): "298db83e44f3b1df",
}


def run_tests():
    import hashlib
    fails = []

    def check(ok, msg):
        if not ok:
            fails.append(msg)

    for key in POKES:
        normal = Poke(key)
        dst = normal.src / SKIN_ID
        cache = {}
        built_n, _ = build(normal, cache)
        built_s, _ = build(Poke(key, shiny=True), cache)
        groups = {}  # desenho de origem normalizado -> saída normalizada
        for shiny, built in ((False, built_n), (True, built_s)):
            poke = Poke(key, shiny=shiny)
            for anim in poke.cfg["anims"]:
                label = f"{key} {'s/' if shiny else ''}{anim}"
                path = dst / ("s" if shiny else "") / f"{anim}.png"
                if not path.exists():
                    check(False, f"{label}: falta {path.relative_to(ROOT)}")
                    continue
                out = load_rgba(path)
                orig = load_rgba(poke.src / ("s" if shiny else "") / f"{anim}.png")
                # 1. mesmo tamanho da folha original (normal ou shiny)
                check(out.size == orig.size, f"{label}: tamanho {out.size} != original {orig.size}")
                # 2. o arquivo é o que o gerador produz agora
                check(out.tobytes() == built[anim].tobytes(), f"{label}: arquivo desatualizado (rodar --apply)")
                # 3. mesma silhueta: a skin não muda a geometria
                ao = [p[3] >= 128 for p in orig.getdata()]
                aa = [p[3] >= 128 for p in out.getdata()]
                check(ao == aa, f"{label}: silhueta diferente do original")
                # 4. nenhuma cor original sobrando (fora efeitos: suor/susto)
                w, h, n = poke.dims(anim)
                for row in range(8):
                    for col in range(n):
                        box = (col * w, row * h, (col + 1) * w, (row + 1) * h)
                        src = pixmap(poke.sheets[anim].crop(box))
                        if not src:
                            continue
                        res = pixmap(out.crop(box))
                        body, fx = split_fx(src)
                        for p, c in body.items():
                            if res[p] == c and c not in ((0, 0, 0), (255, 255, 255)):
                                check(False, f"{label} {row}/{col}: cor original {c} em {p}")
                                break
                        # 5. mesmo desenho de origem -> mesma saída deslocada
                        k_src, (sx, sy) = norm(src)
                        k_out = frozenset(((x - sx, y - sy), c) for (x, y), c in res.items())
                        if k_src in groups and groups[k_src][0] != k_out:
                            check(False, f"{label} {row}/{col}: difere de {groups[k_src][1]} (mesmo desenho)")
                        groups.setdefault(k_src, (k_out, f"{label} {row}/{col}"))
                if not shiny and (key, anim) in APPROVED:
                    hx = hashlib.sha256(out.tobytes()).hexdigest()[:16]
                    check(hx == APPROVED[(key, anim)], f"{label}: mudou o {anim} aprovado")
        # 6. shiny com o mesmo desenho da normal = mesma arte
        for anim in built_n:
            if built_n[anim].size == built_s[anim].size:
                n_img, s_img = load_rgba(normal.src / f"{anim}.png"), load_rgba(normal.src / "s" / f"{anim}.png")
                if [p[3] >= 128 for p in n_img.getdata()] == [p[3] >= 128 for p in s_img.getdata()]:
                    check(built_n[anim].tobytes() == built_s[anim].tobytes(),
                          f"{key} {anim}: shiny saiu diferente da normal")
        print("testado", key, "-", len(groups), "desenhos distintos")
    for f in fails[:40]:
        print("FALHA", f)
    print("ok: todos os testes passaram" if not fails else f"{len(fails)} falhas")
    return 1 if fails else 0


def save_png(im, path):
    """PNG indexado com as cores exatas (como as folhas originais, que são
    "P"): ~3x menor que RGBA. Índice 0 = transparente."""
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


def save_sheets(sheets, d):
    d.mkdir(parents=True, exist_ok=True)
    for anim, im in sheets.items():
        save_png(im, d / f"{anim}.png")


def main():
    global LENIENT
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--") and "=" in a)
    OUT.mkdir(parents=True, exist_ok=True)
    CHECK.mkdir(parents=True, exist_ok=True)
    for key in POKES:
        if only and key not in only:
            continue
        poke = Poke(key)
        if "--marks" in sys.argv:
            # Só as poses-base que a pintura usa de verdade (linha a linha).
            LENIENT = True
            _, used = build(poke)
            poses = set(opt.get("poses", "")) or None
            marks(poke, CHECK / f"marks-{key}.png", only_poses=poses,
                  only_rows={u for u in used if not poses or u[1] in poses})
            print("marcas", key, sorted(u for u in used if not poses or u[1] in poses))
            continue
        cache = {}
        sheets, _ = build(poke, cache)
        shiny, _ = build(Poke(key, shiny=True), cache)
        d = OUT / key
        for anim, im in sheets.items():
            lint(im, f"{key} {anim}", poke.sheets[anim])
        save_sheets(sheets, d)
        save_sheets(shiny, d / "s")
        # Mesmo tamanho de quadro do original: a geometria é a do jogo
        # (G.SPRITE_META), sem entrada em G.SKIN_SPRITE.
        meta = {a: {k: poke.meta["a"][a][k] for k in ("w", "h", "n", "r", "d", "ax", "ay")}
                for a in poke.cfg["anims"]}
        (d / "meta.json").write_text(json.dumps({"s": poke.meta.get("s", 1), "a": meta}, indent=1))
        if "--apply" in sys.argv:
            dst = poke.src / SKIN_ID
            save_sheets(sheets, dst)
            save_sheets(shiny, dst / "s")
            print("  gravado em", dst.relative_to(ROOT))
        if "--check" in sys.argv:
            check_sheet(poke, sheets, CHECK / f"{key}.png")
        print("ok", key)
    manifest = [{"id": k, "nome": v["nome"], "dex": v["dex"]} for k, v in POKES.items()]
    (OUT / "pokes.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    if "--test" in sys.argv:
        sys.exit(run_tests())
    main()
