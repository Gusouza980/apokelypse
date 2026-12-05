#!/usr/bin/env python3
"""Ideias de SHINY para as skins natalinas (só o quadro 0 do Idle, de frente).

Hoje a shiny de cada skin sai com a mesma arte da normal (o jogo só põe as
faíscas). Aqui ficam 5 conceitos de shiny "de verdade" para cada skin, partindo
do quadro 0 da skin normal já aprovada (assets/pokemon/<dex>/<skin>/Idle.png):

  Caterpie   (10)  sueter-natalino
  Munchlax   (446) boneco-de-neve
  Pikachu    (25)  pao-de-mel
  Celebi     (251) floco-de-neve

Cada pixel da skin normal recebe um PAPEL (pela cor e, quando a mesma cor tem
dois usos, pela posição: faixa da cartola x cachecol, glacê x brilho do olho,
floco x corpo...). Cada opção dá uma paleta nova por papel e, se o conceito
pede, detalhes de material: fio metálico, cristais, açúcar, estrelas (sempre
por dentro do contorno; contorno, forma e máscara do quadro não mudam).

  python3 tools/natal_shiny_ideias_sprite.py     # gera tools/out/natal-shiny/<poke>/<id>.png e ideias.json
Prévia: tools/preview_shiny_natal.html (servidor 5599).
Não grava nada em assets/.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out" / "natal-shiny"
K = (0, 0, 0)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def frame0(path, w, h):
    im = Image.open(path).convert("RGBA").crop((0, 0, w, h))
    px = im.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


# ==========================================================================
# Papéis por Pokémon
# ==========================================================================
def roles_caterpie(pm, orig):
    eye = {p for p, c in orig.items() if c == (255, 255, 255)}      # brilho do olho e boca
    flake = {(15, 9), (14, 10), (16, 10), (15, 11)}
    m = {"#d8343c": "RM", "#8c1828": "RD", "#5cc458": "GL", "#2c9048": "GM", "#1c5c38": "GD",
         "#ffffff": "ZZ", "#c8d4e8": "ZZS"}
    r = {}
    for p, c in pm.items():
        h = "#%02x%02x%02x" % c
        if c == K:
            continue
        if p in eye:
            r[p] = "EYE"
        elif p in flake:
            r[p] = "FLAKE"
        elif p[1] <= 8:                       # ponta da cauda (era amarela)
            r[p] = {"GL": "TL", "GM": "TM", "GD": "TD"}.get(m.get(h), m.get(h, "?"))
        else:
            r[p] = m.get(h, "?")
    return r


def roles_munchlax(pm, orig):
    r = {}
    m = {"#585868": "HA", "#3c3844": "HB", "#22222c": "HC", "#e8343c": "R0", "#b81c34": "R1",
         "#8ca0c4": "S5", "#b4c8e4": "S4", "#dce8f8": "S3", "#e4eef8": "S2", "#f4f8ff": "S1",
         "#ffffff": "S0", "#2c2830": "COAL", "#4cac54": "G0", "#2c7c40": "G1", "#a8bcd8": "FOOT"}
    for p, c in pm.items():
        if c == K:
            continue
        h = "#%02x%02x%02x" % c
        role = m.get(h, "?")
        if p[1] >= 9:
            if role in ("R0", "R1"):
                role = "SC" + role            # cachecol vermelho
            elif role in ("G0", "G1"):
                role = "SC" + role            # cachecol verde
            elif role == "HA":
                role = "COALHI"               # brilho do olho de carvão
        else:
            if role in ("R0", "R1"):
                role = "BAND" + role[1]
        r[p] = role
    return r


def roles_pikachu(pm, orig):
    eye = {p for p, c in orig.items() if c == (255, 255, 255)}
    m = {"#dc9048": "C1", "#b06430": "C2", "#7c4424": "C3", "#ffffff": "I0", "#dee6f2": "I1",
         "#ff6c8c": "CH0", "#ffb4c8": "CH1", "#ff8c98": "BR0", "#e82838": "BR1", "#a01428": "BR2",
         "#8ce890": "BG0", "#3cb050": "BG1", "#1c7838": "BG2"}
    r = {}
    for p, c in pm.items():
        if c == K:
            continue
        r[p] = "EYE" if p in eye else m.get("#%02x%02x%02x" % c, "?")
    return r


CEL_FLAKE_C = (11, 14)
CEL_FLAKE = {(11 + dx, 14 + dy) for dx, dy in [(-2, -2), (0, -2), (2, -2), (-1, -1), (0, -1), (1, -1),
             (-2, 0), (-1, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (-2, 2), (0, 2), (2, 2)]}


def roles_celebi(pm, orig):
    m = {"#2c5cb0": "B3", "#5c9ce4": "B2", "#a8d4f8": "B1", "#e8f6ff": "B0", "#a0d0f8": "FR1",
         "#d8f0ff": "FR0", "#ffffff": "WING", "#8c6ce0": "EY0", "#3c2c8c": "EY1", "#2c1c64": "EY2"}
    r = {}
    for p, c in pm.items():
        if c == K:
            continue
        if p == CEL_FLAKE_C:
            r[p] = "FLC"
        elif p in CEL_FLAKE:
            r[p] = "FL"
        elif p in ((8, 19), (14, 19)):
            r[p] = "EYEHL"
        else:
            r[p] = m.get("#%02x%02x%02x" % c, "?")
    return r


# ==========================================================================
# Detalhes de material (sempre por dentro do contorno)
# ==========================================================================
def sprinkle(out, roles, which, col, test):
    """Troca para col os pixels de papel em which cuja posição passa em test(x, y)."""
    for p, r in roles.items():
        if r in which and test(*p):
            out[p] = rgb(col)


def dots(out, roles, pts, col, allowed=None):
    for p in pts:
        if p in roles and (allowed is None or roles[p] in allowed):
            out[p] = rgb(col)


# ==========================================================================
# Opções
# ==========================================================================
def opt(id_, nome, frase, pal, extra=None, swatch=None):
    return {"id": id_, "nome": nome, "frase": frase, "pal": pal, "extra": extra,
            "swatch": swatch or list(dict.fromkeys(v for v in pal.values()))[:5]}


# ---- Caterpie: suéter --------------------------------------------------------
def _lurex(out, roles):
    # fio dourado: um ponto de lurex a cada 5 px no vermelho, em diagonal
    sprinkle(out, roles, {"RM", "GM"}, "#f0c050", lambda x, y: (x * 2 + y) % 5 == 0)
    dots(out, roles, [(13, 13), (18, 17)], "#fff6c8", {"GL", "GM", "RM"})


def _night(out, roles):
    dots(out, roles, [(13, 17), (18, 10)], "#ffffff", {"RM", "RD"})


def _aurora_zz(out, roles):
    xs = [p[0] for p, r in roles.items() if r in ("ZZ", "ZZS")]
    x0, x1 = min(xs), max(xs)
    ramp = ["#80fff0", "#a0ffb0", "#c8f0ff", "#d0a8ff", "#ff9cf0"]
    for p, r in roles.items():
        if r in ("ZZ", "ZZS"):
            k = round((p[0] - x0) / max(1, x1 - x0) * (len(ramp) - 1))
            out[p] = rgb(ramp[k])
    dots(out, roles, [(15, 10)], "#ffffff", {"RM", "RD"})


CATERPIE = [
    opt("lurex-dourado", "Lurex Dourado",
        "O suéter de festa: lã cereja e verde-esmeralda tramadas com fio dourado de lurex em "
        "diagonal, cauda e zigue-zague de ouro, o dourado do Caterpie shiny.",
        {"RM": "#b8203c", "RD": "#6c1028", "GL": "#40b864", "GM": "#1c7c48", "GD": "#0c4c30",
         "TL": "#fff6b0", "TM": "#ffd040", "TD": "#b07818", "ZZ": "#fff8e0", "ZZS": "#e8c060",
         "FLAKE": "#fff4a0"}, _lurex),
    opt("mostarda-shiny", "Tricô Mostarda",
        "O suéter tricotado nas cores do Caterpie shiny: lã mostarda e ocre, desenho e antena "
        "em vermelho-vivo e o zigue-zague amarelo-limão.",
        {"RM": "#df9f27", "RD": "#af7f17", "GL": "#ff5a3c", "GM": "#df170f", "GD": "#8c0c08",
         "TL": "#ffff4f", "TM": "#ffe737", "TD": "#ff972f", "ZZ": "#ffff4f", "ZZS": "#ffe737",
         "FLAKE": "#ffffff"}),
    opt("noite-de-natal", "Noite de Natal",
        "Lã azul-meia-noite com o verde virando pinheiro azulado, zigue-zague de prata e a ponta "
        "da cauda acesa como a estrela da árvore.",
        {"RM": "#2c3c8c", "RD": "#182058", "GL": "#3cb0a0", "GM": "#1c7c78", "GD": "#0c4c4c",
         "TL": "#fff4a0", "TM": "#ffd040", "TD": "#b07818", "ZZ": "#eef2fc", "ZZS": "#9ca8c8",
         "FLAKE": "#ffd848"}, _night),
    opt("la-de-neve", "Lã de Neve",
        "O suéter nórdico ao contrário: lã cor de neve com o desenho em vermelho e o zigue-zague "
        "verde-pinheiro; parece outro tricô, mas é o mesmo molde.",
        {"RM": "#f4efe4", "RD": "#c8bfb0", "GL": "#ff5060", "GM": "#d8283c", "GD": "#8c1028",
         "TL": "#ff6c78", "TM": "#d8283c", "TD": "#8c1028", "ZZ": "#3cac54", "ZZS": "#1c6c38",
         "FLAKE": "#d8283c"}),
    opt("aurora-de-la", "Aurora de Lã",
        "Lã verde-petróleo escura, o desenho em violeta e o zigue-zague tingido de aurora, do "
        "ciano ao rosa, como luz do norte bordada.",
        {"RM": "#1c6c68", "RD": "#0c3c44", "GL": "#b07cf0", "GM": "#7c48c8", "GD": "#4c2888",
         "TL": "#a0ffe0", "TM": "#40d0b0", "TD": "#1c7c78", "FLAKE": "#e0fff8"}, _aurora_zz),
]


# ---- Munchlax: boneco de neve ------------------------------------------------
def _crystal(out, roles):
    # cristais de gelo: pontinhos ciano espalhados na neve, sem encostar um no outro
    sprinkle(out, roles, {"S2", "S1"}, "#bff4ff", lambda x, y: (x * 3 + y * 5) % 7 == 0)
    dots(out, roles, [(8, 10), (17, 18)], "#ffffff", {"S2", "S3", "S4"})
    # neve em cima da aba
    for p, r in roles.items():
        if r in ("HA", "HB") and p[1] == 7:
            out[p] = rgb("#e8f8ff" if p[0] % 3 else "#bfe8f8")


def _gold_snow(out, roles):
    dots(out, roles, [(8, 10), (16, 18)], "#ffffff", {"S2", "S3", "S1"})


def _night_snow(out, roles):
    dots(out, roles, [(12, 2)], "#ffe070", {"HB"})            # estrela na copa
    dots(out, roles, [(12, 3)], "#b08c30", {"HB"})
    dots(out, roles, [(7, 14), (17, 19)], "#ffffff", {"S2", "S3", "S4"})


def _mint(out, roles):
    # faixa da cartola e cachecol vermelho listrados de branco (bala de menta)
    for p, r in roles.items():
        if r in ("BAND0", "BAND1", "SCR0", "SCR1") and p[0] % 2 == 0:
            out[p] = rgb("#ffffff" if r in ("BAND0", "SCR0") else "#f0d8dc")


MUNCHLAX = [
    opt("neve-azul-shiny", "Neve Azul",
        "A neve ganha o azul do Munchlax shiny, do branco-gelo ao azul-cobalto nas sombras, e "
        "faixa e cachecol trocam o vermelho pelo amarelo-oliva da barriga dele.",
        {"S0": "#f4faff", "S1": "#dceeff", "S2": "#bcdcf8", "S3": "#a4cef4", "S4": "#6aa8e8",
         "S5": "#4183de", "FOOT": "#3962bd", "HA": "#4a5a80", "HB": "#2c3858", "HC": "#1a2038",
         "BAND0": "#eee683", "BAND1": "#b4b462", "SCR0": "#eee683", "SCR1": "#b4b462",
         "SCG0": "#52acee", "SCG1": "#3962bd", "COAL": "#1a2038", "COALHI": "#6aa8e8"},
        lambda o, r: dots(o, r, [(8, 10), (16, 18)], "#ffffff", {"S2", "S3", "S4"})),
    opt("neve-de-cristal", "Neve de Cristal",
        "Boneco de neve recém-congelado: cristais de gelo ciano brilhando na neve, aba coberta "
        "de neve, faixa e cachecol de gelo e olhos de safira.",
        {"S5": "#6ab8d8", "S4": "#a0dcf0", "FOOT": "#8cc8e0", "BAND0": "#7ce0ff", "BAND1": "#38a8d8",
         "SCR0": "#eef4fc", "SCR1": "#a8b8d0", "SCG0": "#7ce0e0", "SCG1": "#2c9cb0",
         "COAL": "#1c3c8c", "COALHI": "#5c8cf0"}, _crystal),
    opt("boneco-dourado", "Boneco Dourado",
        "Neve à luz de vela, cor de champanhe, com a cartola de veludo vinho e faixa de ouro; "
        "o dourado puxa o amarelo-oliva do Munchlax shiny.",
        {"S0": "#fffcf0", "S1": "#fff4d8", "S2": "#fbe8c0", "S3": "#f0d8a8", "S4": "#d8b880",
         "S5": "#a8844c", "FOOT": "#c8a068", "HA": "#a83858", "HB": "#7c1c3c", "HC": "#4c0c24",
         "BAND0": "#ffe070", "BAND1": "#d8a020", "SCR0": "#ffe070", "SCR1": "#d8a020",
         "SCG0": "#3c9c58", "SCG1": "#1c6038", "COAL": "#4c3018", "COALHI": "#8c6838"}, _gold_snow),
    opt("noite-estrelada", "Noite Estrelada",
        "O boneco sob a lua: neve lavanda, cartola azul-noite com estrela dourada, faixa de prata "
        "e cachecol violeta e prata.",
        {"S0": "#f6f4ff", "S1": "#e6e2fc", "S2": "#d2cef4", "S3": "#c2beec", "S4": "#9890d0",
         "S5": "#6c64a8", "FOOT": "#8880c0", "HA": "#4c58a8", "HB": "#2a3070", "HC": "#161a44",
         "BAND0": "#eef0fa", "BAND1": "#a8b0d0", "SCR0": "#a878e8", "SCR1": "#7048b0",
         "SCG0": "#c0ccf0", "SCG1": "#7888c0", "COAL": "#1a1840", "COALHI": "#5c5ca0"}, _night_snow),
    opt("bala-de-menta", "Bala de Menta",
        "Boneco de bala de menta: sombras verde-menta na neve, faixa e cachecol listrados de "
        "vermelho e branco e olhos de chocolate.",
        {"S1": "#f2fff9", "S2": "#e2faf0", "S3": "#ccf4e4", "S4": "#96dcc4", "S5": "#58b496",
         "FOOT": "#88ceb6", "SCG0": "#78e0b8", "SCG1": "#2c9c78", "COAL": "#4c1c1c",
         "COALHI": "#8c4c3c"}, _mint),
]


# ---- Pikachu: pão de mel -----------------------------------------------------
def _choco(out, roles):
    dots(out, roles, [(22, 17)], "#fff0c0", {"C1"})


def _sugar(out, roles):
    # açúcar cristal espalhado no biscoito + glacê com reflexo
    sprinkle(out, roles, {"C1"}, "#fff4dc", lambda x, y: (x * 5 + y * 3) % 11 == 0)
    sprinkle(out, roles, {"C1"}, "#d8ecff", lambda x, y: (x * 5 + y * 3) % 11 == 6)
    dots(out, roles, [(16, 15), (24, 18)], "#ffffff", {"C1", "C2"})


def _goldleaf(out, roles):
    dots(out, roles, [(17, 16), (22, 21), (16, 26)], "#fffbe0", {"C1"})


def _navy(out, roles):
    dots(out, roles, [(17, 16), (21, 24)], "#c8d8ff", {"C1"})


PIKACHU = [
    opt("pao-de-mel-azul", "Pão de Mel Azul-Noite",
        "Massa de biscoito azul-noite como o Pikachu shiny, glacê branco, bochechas de bala "
        "dourada e botões de estrela de ouro e de prata.",
        {"C1": "#4058a0", "C2": "#28387a", "C3": "#182458", "I0": "#f6f8ff", "I1": "#b8c8e8",
         "CH0": "#ffbc10", "CH1": "#ffec70", "BR0": "#fff4b0", "BR1": "#ffbc10", "BR2": "#b07808",
         "BG0": "#ffffff", "BG1": "#c8d4e8", "BG2": "#8c9cc0"}, _navy),
    opt("chocolate-ouro", "Chocolate com Glacê de Ouro",
        "Biscoito de chocolate amargo com glacê de creme dourado, bochechas de framboesa e botões "
        "de rubi e esmeralda.",
        {"C1": "#8c5030", "C2": "#5c3020", "C3": "#341810", "I0": "#ffe8a0", "I1": "#e0b860",
         "CH0": "#e83c6c", "CH1": "#ff8cb0", "BR0": "#ff9cb0", "BR1": "#d01c48", "BR2": "#7c0828",
         "BG0": "#9cf0b0", "BG1": "#18a058", "BG2": "#0c5c30"}, _choco),
    opt("acucar-cristal", "Açúcar Cristal",
        "Massa cor de mel coberta de açúcar cristal que brilha, glacê com reflexo azulado e "
        "botões de confeito rosa e azul.",
        {"C1": "#eca850", "C2": "#c47434", "I1": "#a8d0ff", "BR0": "#ffb0d8", "BR1": "#ff5ca8",
         "BR2": "#b0287c", "BG0": "#b0f0ff", "BG1": "#38b8e8", "BG2": "#1c6ca0"}, _sugar),
    opt("folha-de-ouro", "Folha de Ouro",
        "Biscoito banhado em folha de ouro com glacê real vermelho, bochechas de pérola rosa e "
        "botões de pérola; o brilho do ouro fica em três pontinhos.",
        {"C1": "#f0c040", "C2": "#c08c20", "C3": "#7c5410", "I0": "#e8283c", "I1": "#a01428",
         "CH0": "#ffa8b8", "CH1": "#ffe0e8", "BR0": "#ffffff", "BR1": "#e0e8f0", "BR2": "#a8b4c8",
         "BG0": "#ffffff", "BG1": "#e0e8f0", "BG2": "#a8b4c8"}, _goldleaf),
    opt("baunilha-morango", "Baunilha e Morango",
        "Biscoito amanteigado de baunilha com glacê de morango, bochechas vermelhas e botões de "
        "menta e de chocolate.",
        {"C1": "#f8dca0", "C2": "#e0b070", "C3": "#a87840", "I0": "#ffa8c8", "I1": "#e8709c",
         "CH0": "#e82838", "CH1": "#ff8c98", "BR0": "#c8ffe8", "BR1": "#5cd8a8", "BR2": "#2c9070",
         "BG0": "#c08860", "BG1": "#7c4c2c", "BG2": "#3c1c10"}),
]


# ---- Celebi: floco de neve -----------------------------------------------------
def _glass(out, roles):
    # brilhos de prisma: um rosa, um amarelo, um ciano, nas faces claras
    dots(out, roles, [(10, 15)], "#ffb0e0", {"B0", "B1", "B2"})
    dots(out, roles, [(13, 16)], "#fff0a0", {"B0", "B1", "B2"})
    dots(out, roles, [(8, 23)], "#a0fff0", {"B0", "B1", "B2"})


def _polar(out, roles):
    # estrelas: pontinhos brancos na pele azul-noite
    sprinkle(out, roles, {"B2", "B1"}, "#ffffff", lambda x, y: (x * 7 + y * 3) % 13 == 0)


def _aurora_wing(out, roles):
    for p, r in roles.items():
        if r == "WING":
            out[p] = rgb("#b0fff0" if p[0] < 11 else "#e8d0ff")


CELEBI = [
    opt("floco-rosa", "Floco Rosa",
        "A geada fica rosa como o Celebi shiny, o floco vira magenta com o centro branco e os "
        "olhos voltam ao verde do shiny.",
        {"B3": "#c03c8c", "B2": "#ef5faf", "B1": "#f797cf", "B0": "#ffdfef", "FR1": "#ffb0e0",
         "FR0": "#ffd8f0", "FL": "#8c1c64", "FLC": "#ffffff", "EY0": "#6fc75f", "EY1": "#1f8747",
         "EY2": "#0c4c24"}, lambda o, r: dots(o, r, [(10, 23)], "#ffffff", {"B0", "B1"})),
    opt("aurora-boreal", "Aurora Boreal",
        "Geada com luz de aurora: pele verde-água e menta, antenas lavanda, asas do ciano ao "
        "lilás e o floco ciano aceso; olhos magenta.",
        {"B3": "#1c5c6c", "B2": "#2cb0a0", "B1": "#a0f0d8", "B0": "#f0fff8", "FR1": "#c8b0ff",
         "FR0": "#e4d8ff", "FL": "#2cc8d8", "FLC": "#ffffff", "EY0": "#ff7ce0", "EY1": "#9c2ca0",
         "EY2": "#5c1c6c"}, _aurora_wing),
    opt("cristal-prismatico", "Cristal Prismático",
        "Celebi de cristal de gelo quase transparente, borda azul-safira firme, floco violeta e "
        "três reflexos de prisma (rosa, amarelo, ciano) como luz passando pelo gelo.",
        {"B3": "#2c4c9c", "B2": "#a8d8f0", "B1": "#e8fbff", "B0": "#ffffff", "FR1": "#e0f4ff",
         "FR0": "#ffffff", "WING": "#f4fcff", "FL": "#6c5cd0", "FLC": "#ffffff", "EY0": "#40d0f0",
         "EY1": "#1c7cb0", "EY2": "#0c3c6c"}, _glass),
    opt("geada-dourada", "Geada Dourada",
        "Geada ao nascer do sol: pele pêssego e dourada, asas branco-creme, floco laranja e olhos "
        "rosados; um Celebi de manhã de Natal.",
        {"B3": "#c87c28", "B2": "#f0a848", "B1": "#ffd890", "B0": "#fff4dc", "FR1": "#ffe0a8",
         "FR0": "#fff0cc", "WING": "#fffaf0", "FL": "#e86c1c", "FLC": "#ffffff", "EY0": "#ff6c8c",
         "EY1": "#a83058", "EY2": "#6c1c3c"}),
    opt("noite-polar", "Noite Polar",
        "Celebi da noite polar: pele azul-meia-noite salpicada de estrelas, floco branco com "
        "miolo dourado e olhos de ouro.",
        {"B3": "#141c4c", "B2": "#2c3c8c", "B1": "#5c70c8", "B0": "#8c9ce0", "FR1": "#c8d4ff",
         "FR0": "#e0e8ff", "WING": "#dce4ff", "FL": "#ffffff", "FLC": "#ffe070", "EY0": "#ffd040",
         "EY1": "#a07c10", "EY2": "#4c3c08"}, _polar),
]


POKES = [
    {"id": "caterpie", "nome": "Caterpie", "dex": 10, "skin": "sueter-natalino", "skin_nome": "Suéter Natalino",
     "w": 32, "h": 32, "view": [6, 0, 26, 24], "roles": roles_caterpie, "opts": CATERPIE},
    {"id": "munchlax", "nome": "Munchlax", "dex": 446, "skin": "boneco-de-neve", "skin_nome": "Boneco de Neve",
     "w": 24, "h": 40, "view": [0, 0, 24, 26], "roles": roles_munchlax, "opts": MUNCHLAX},
    {"id": "pikachu", "nome": "Pikachu", "dex": 25, "skin": "pao-de-mel", "skin_nome": "Pão de Mel",
     "w": 40, "h": 56, "view": [8, 6, 34, 35], "roles": roles_pikachu, "opts": PIKACHU},
    {"id": "celebi", "nome": "Celebi", "dex": 251, "skin": "floco-de-neve", "skin_nome": "Floco de Neve",
     "w": 24, "h": 56, "view": [0, 3, 24, 31], "roles": roles_celebi, "opts": CELEBI},
]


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


def main():
    data = []
    for P in POKES:
        d, w, h = P["dex"], P["w"], P["h"]
        base = frame0(ROOT / "assets" / "pokemon" / str(d) / P["skin"] / "Idle.png", w, h)
        orig = frame0(ROOT / "assets" / "pokemon" / str(d) / "Idle.png", w, h)
        oshiny = frame0(ROOT / "assets" / "pokemon" / str(d) / "s" / "Idle.png", w, h)
        roles = P["roles"](base, orig)
        unknown = {p for p, r in roles.items() if r == "?"}
        assert not unknown, (P["id"], sorted(unknown)[:5])
        od = OUT / P["id"]
        save_indexed(orig, w, h, od / "original.png")
        save_indexed(oshiny, w, h, od / "original-shiny.png")
        save_indexed(base, w, h, od / "skin.png")
        meta = []
        for o in P["opts"]:
            out = dict(base)
            for p, r in roles.items():
                if r in o["pal"]:
                    out[p] = rgb(o["pal"][r])
            if o["extra"]:
                o["extra"](out, roles)
            assert set(out) == set(base) and all((out[p] == K) == (base[p] == K) for p in base)
            save_indexed(out, w, h, od / f"{o['id']}.png")
            meta.append({"id": o["id"], "nome": o["nome"], "frase": o["frase"], "paleta": o["swatch"]})
        (od / "ideias.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        data.append({"id": P["id"], "nome": P["nome"], "dex": d, "skin": P["skin_nome"], "w": w, "h": h,
                     "view": P["view"], "ideias": meta})
        print(P["id"], len(meta), "opções")
    (OUT / "dados.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
