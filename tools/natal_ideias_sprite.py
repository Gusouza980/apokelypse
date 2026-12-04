#!/usr/bin/env python3
"""Ideias de skins de Natal: Celebi (251), Caterpie (10) e Snorlax (143).

Só o quadro 0 do Idle, linha 0 (de frente). Não integra nada ao jogo.
Cada ideia parte do quadro original, recolore por papel de cor (e, se preciso,
por região) e acrescenta acessórios desenhados pixel a pixel, com contorno
preto automático (anel 4-vizinho) onde o acessório sai da silhueta.

Grava:
  tools/out/natal-celebi/<id>.png    (24x56, PNG de paleta, índice 0 transparente)
  tools/out/natal-caterpie/<id>.png  (32x32)
  tools/out/natal-snorlax/<id>.png   (32x64)
  tools/out/natal-<poke>/original.png e ideias.json (nome, conceito, paleta)
O preview fica em tools/out/natal-ideias-preview.html.

  python3 tools/natal_ideias_sprite.py           # gera tudo
  python3 tools/natal_ideias_sprite.py --check   # + folha ampliada em tools/out/natal-ideias-check.png
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

POKES = {
    "celebi": {"dex": 251, "w": 24, "h": 56, "nome": "Celebi"},
    "caterpie": {"dex": 10, "w": 32, "h": 32, "nome": "Caterpie"},
    "snorlax": {"dex": 143, "w": 32, "h": 64, "nome": "Snorlax"},
    "munchlax": {"dex": 446, "w": 24, "h": 40, "nome": "Munchlax"},
    "metapod": {"dex": 11, "w": 32, "h": 40, "nome": "Metapod"},
    "butterfree": {"dex": 12, "w": 32, "h": 56, "nome": "Butterfree"},
}

K = (0, 0, 0)


def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# Paletas natalinas comuns (as mesmas do teste do Pikachu).
RED = ["#e8343c", "#b81c34", "#7c1028"]
WHITE = ["#ffffff", "#c8d4e8", "#8ca0c4"]
GOLD = ["#fff070", "#f0b428", "#b47414"]
PINE = ["#4cac54", "#2c7c40", "#1c5434"]


# --------------------------------------------------------------------------
# Utilidades
# --------------------------------------------------------------------------
def base_frame(poke):
    p = POKES[poke]
    im = Image.open(ROOT / "assets" / "pokemon" / str(p["dex"]) / "Idle.png").convert("RGBA")
    return im.crop((0, 0, p["w"], p["h"]))


def recolor(im, mapping, region=None):
    """mapping: {rgb_original: hex_novo}. region(x, y) -> bool limita a troca."""
    px = im.load()
    m = {k: hx(v) for k, v in mapping.items()}
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128 or (region and not region(x, y)):
                continue
            if (r, g, b) in m:
                px[x, y] = (*m[(r, g, b)], 255)


def paint(im, x0, y0, rows, pal, ring=True):
    """Desenha rows em (x0, y0). '.' = nada, 'K' = contorno, outras letras = pal.
    ring: contorno preto nos vizinhos transparentes do que foi pintado."""
    px = im.load()
    done = []
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch == ".":
                continue
            x, y = x0 + i, y0 + j
            if not (0 <= x < im.width and 0 <= y < im.height):
                continue
            col = K if ch == "K" else hx(pal[ch])
            px[x, y] = (*col, 255)
            if ch != "K":
                done.append((x, y))
    if ring:
        for x, y in done:
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < im.width and 0 <= ny < im.height and px[nx, ny][3] < 128:
                    px[nx, ny] = (*K, 255)


def setpx(im, pts, col):
    px = im.load()
    for x, y in pts:
        px[x, y] = (*hx(col), 255)


def save_indexed(im, path):
    """PNG de paleta com índice 0 transparente, como as folhas do jogo."""
    cols = []
    for p in im.getdata():
        if p[3] >= 128 and p[:3] not in cols:
            cols.append(p[:3])
    assert len(cols) < 255, "cores demais"
    pal_im = Image.new("P", im.size, 0)
    flat = [0, 0, 0]
    for c in cols:
        flat += list(c)
    flat += [0] * (768 - len(flat))
    pal_im.putpalette(flat)
    idx = {c: i + 1 for i, c in enumerate(cols)}
    pal_im.putdata([idx[p[:3]] if p[3] >= 128 else 0 for p in im.getdata()])
    pal_im.save(path, transparency=0)


# ==========================================================================
# CELEBI (24x56). Papéis da folha original:
#   b 39,135,0  verde escuro    c 95,183,39   verde médio
#   e 159,207,111 verde claro   g 215,239,167 verde-limão claro
#   d 135,159,255 / f 183,207,255 / h 87,103,183  azul (olhos e pontas)
#   W 255,255,255 asas (e brilho do olho em (8,19) e (14,19))
# ==========================================================================
C_B, C_C, C_E, C_G = (39, 135, 0), (95, 183, 39), (159, 207, 111), (215, 239, 167)
C_D, C_F, C_H, C_W = (135, 159, 255), (183, 207, 255), (87, 103, 183), (255, 255, 255)
CEL_EYE = {(7, 18), (8, 18), (7, 19), (8, 19), (14, 18), (15, 18), (14, 19), (15, 19)}


def cel_greens(im, b, c, e, g):
    recolor(im, {C_B: b, C_C: c, C_E: e, C_G: g})


def cel_wings(im, w, f=None, d=None):
    m = {C_W: w}
    if f:
        m[C_F] = f
    if d:
        m[C_D] = d
    recolor(im, m, region=lambda x, y: (x, y) not in CEL_EYE)


def build_celebi():
    ideas = []

    # 1. Coroa de Azevinho ---------------------------------------------------
    im = base_frame("celebi")
    pal = {"a": PINE[0], "b": PINE[1], "c": PINE[2], "r": "#ff4048", "s": "#a8102c", "w": "#ffd0d0"}
    # folhas saindo da cabeça para os lados, bagas por cima da ponta
    paint(im, 4, 7, [
        "aa.........aa..",
        "Kaab.....baaK..",
        ".Kcbb...bbcK...",
    ], pal)
    paint(im, 8, 3, [
        "..wr..",
        "..rs..",
        "wr..wr",
        "rs..rs",
    ], pal)
    ideas.append(("coroa-de-azevinho", "Coroa de Azevinho",
                  "Uma coroinha de azevinho com três bagas vermelhas presa na ponta da cabeça; "
                  "o verde do Celebi já é verde de folha, então o acessório parece nascer dele.",
                  ["#4cac54", "#2c7c40", "#ff4048", "#a8102c"], im))

    # 2. Bola de Natal -------------------------------------------------------
    im = base_frame("celebi")
    cel_greens(im, "#7c1028", "#c8243c", "#ec5a60", "#ffb4a8")
    cel_wings(im, GOLD[0], f="#f0b428", d="#b47414")
    # tampa dourada e argola por cima da ponta
    paint(im, 9, 2, [
        ".KK.",
        "K..K",
        ".KK.",
    ], {}, ring=False)
    paint(im, 9, 5, [
        "abbc",
    ], {"a": GOLD[0], "b": GOLD[1], "c": GOLD[2]})
    # brilho de vidro na lateral da cabeça
    setpx(im, [(8, 14), (7, 15), (7, 16)], "#ffffff")
    ideas.append(("bola-de-natal", "Bola de Natal",
                  "A cabeça em gota vira um enfeite de vidro vermelho com tampa e argola dourada; "
                  "as asas ficam douradas como o glitter do enfeite.",
                  ["#c8243c", "#ec5a60", "#f0b428", "#fff070"], im))

    # 3. Fada Açucarada --------------------------------------------------------
    im = base_frame("celebi")
    cel_greens(im, "#8c2c78", "#d860a8", "#f4a0cc", "#ffe0f0")
    cel_wings(im, "#e8f4ff", f="#b8d0ff", d="#8c9cf0")
    # tiara dourada com pedra rosa sobre a testa
    paint(im, 9, 9, [
        "a.p.a",
        "bbbbb",
    ], {"a": GOLD[0], "b": GOLD[1], "p": "#ff5cb0"}, ring=False)
    ideas.append(("fada-acucarada", "Fada Açucarada",
                  "A Fada Açucarada do Quebra-Nozes: corpo de bala de açúcar rosa, asas de vidro "
                  "lilás e tiara dourada; Celebi já é uma fadinha, só troca de figurino.",
                  ["#d860a8", "#f4a0cc", "#e8f4ff", "#f0b428"], im))

    # 4. Espírito do Natal Passado --------------------------------------------
    im = base_frame("celebi")
    cel_greens(im, "#6c74b4", "#a8b4e8", "#dce2fa", "#ffffff")
    cel_wings(im, "#fff4c0", f="#fff4c0", d="#f0c860")
    recolor(im, {C_D: "#f0b428", C_F: "#fff070", C_H: "#b47414"},
            region=lambda x, y: (x, y) in CEL_EYE)
    # chama de vela saindo da ponta da cabeça
    paint(im, 10, 1, [
        ".a.",
        ".a.",
        "abo",
        "abo",
        ".o.",
    ], {"a": "#ffffff", "b": "#fff070", "o": "#f09028"})
    ideas.append(("natal-passado", "Espírito do Natal Passado",
                  "O fantasma do Natal Passado de Dickens, que tem uma luz acesa na cabeça: Celebi "
                  "viaja no tempo, então vira um espírito branco-luar com chama de vela na ponta e olhos dourados.",
                  ["#ffffff", "#a8b4e8", "#6c74b4", "#fff070"], im))

    # 5. Floco de Neve ---------------------------------------------------------
    im = base_frame("celebi")
    cel_greens(im, "#2c5cb0", "#5c9ce4", "#a8d4f8", "#e8f6ff")
    cel_wings(im, "#ffffff", f="#d8f0ff", d="#a0d0f8")
    recolor(im, {C_D: "#3c2c8c", C_F: "#8c6ce0", C_H: "#2c1c64"},
            region=lambda x, y: (x, y) in CEL_EYE)
    # floco de neve azul-escuro na testa
    setpx(im, [(9, 12), (11, 12), (13, 12), (10, 13), (11, 13), (12, 13),
               (9, 14), (10, 14), (12, 14), (13, 14), (10, 15), (11, 15), (12, 15),
               (9, 16), (11, 16), (13, 16)], "#2c5cb0")
    setpx(im, [(11, 14)], "#ffffff")
    ideas.append(("floco-de-neve", "Floco de Neve",
                  "Recolor de gelo: corpo azul-cristal, asas brancas de geada, olhos violeta e um "
                  "floco de neve na testa, como se Celebi tivesse congelado numa manhã de Natal.",
                  ["#2c5cb0", "#5c9ce4", "#e8f6ff", "#8c6ce0"], im))
    return ideas


# ==========================================================================
# CATERPIE (32x32). Papéis:
#   b 255,247,0 / c 223,183,0 / d 167,111,0   amarelo (manchas, ponta da cauda)
#   e 95,183,39 / f 39,135,0                  verde do corpo
#   g 215,239,167 / h 159,207,111             verde claro (rosto, barriga)
#   j 159,0,0 / k 255,135,95                  antena vermelha (V na testa)
# ==========================================================================
T_B, T_C, T_D = (255, 247, 0), (223, 183, 0), (167, 111, 0)
T_E, T_F, T_G, T_H = (95, 183, 39), (39, 135, 0), (215, 239, 167), (159, 207, 111)
T_J, T_K = (159, 0, 0), (255, 135, 95)


def build_caterpie():
    ideas = []

    # 1. Galhada de Rena -------------------------------------------------------
    im = base_frame("caterpie")
    recolor(im, {T_J: "#6c3c24", T_K: "#c88850"})
    pal = {"a": "#f4dcb0", "b": "#c49c68"}
    paint(im, 7, 9, [
        "a.a............a.a",
        "a.a............a.a",
        ".aab..........baa.",
        "...bb........bb...",
    ], pal)
    paint(im, 14, 16, [
        "rw",
        "sr",
    ], {"r": "#ff2c3c", "s": "#a8102c", "w": "#ffc0c0"}, ring=False)
    ideas.append(("galhada-de-rena", "Galhada de Rena",
                  "A antena em forquilha do Caterpie vira galhada de rena castanha e o focinho ganha "
                  "um nariz vermelho brilhante.",
                  ["#c88850", "#6c3c24", "#f4dcb0", "#ff2c3c"], im))

    # 2. Meia de Natal ---------------------------------------------------------
    im = base_frame("caterpie")
    # meia vermelha cobrindo o corpo de baixo, aba de pelo branco
    px = im.load()
    for y in range(18, 22):
        for x in range(9, 23):
            if px[x, y][3] >= 128 and px[x, y][:3] != K:
                px[x, y] = (*hx(RED[1] if x > 16 else RED[0]), 255)
    paint(im, 10, 16, [
        "KwwwvwwwwvwwK",
        "Kwvwwwvwwwvw",
    ], {"w": WHITE[0], "v": WHITE[1]}, ring=False)
    setpx(im, [(13, 19), (18, 20)], "#ffffff")  # flocos bordados
    ideas.append(("meia-de-natal", "Meia de Natal",
                  "Caterpie metido numa meia de Natal pendurada: corpo vermelho com aba de pelo "
                  "branco e flocos bordados; só a cabeça curiosa fica de fora.",
                  ["#e8343c", "#b81c34", "#ffffff", "#c8d4e8"], im))

    # 3. Suéter Natalino -------------------------------------------------------
    im = base_frame("caterpie")
    recolor(im, {T_E: "#d8343c", T_F: "#8c1828",
                 T_G: "#5cc458", T_H: "#2c9048",
                 T_B: "#5cc458", T_C: "#2c9048", T_D: "#1c5c38"})
    # o V da antena vira a faixa de zigue-zague branca do tricô
    recolor(im, {T_J: "#c8d4e8", T_K: "#ffffff"})
    # floquinho de lã no alto
    setpx(im, [(15, 9), (14, 10), (16, 10), (15, 11)], "#ffffff")
    ideas.append(("sueter-natalino", "Suéter Natalino",
                  "O 'suéter feio' de Natal: corpo vermelho de lã, barriga e manchas verde-pinheiro e "
                  "o V da antena vira a faixa de zigue-zague branca do tricô, com um floquinho no alto.",
                  ["#d8343c", "#8c1828", "#fffaf0", "#2c9048"], im))

    # 4. Pisca-Pisca -----------------------------------------------------------
    im = base_frame("caterpie")
    recolor(im, {T_E: "#3c7c48", T_F: "#1c4c2c", T_G: "#a8d0a0", T_H: "#6ca478"})
    # cada mancha amarela vira uma lâmpada de cor diferente
    setpx(im, [(13, 15), (13, 16)], "#ff4048")
    setpx(im, [(18, 15), (18, 16)], "#40a0ff")
    setpx(im, [(11, 17), (12, 17)], "#ffe040")
    setpx(im, [(19, 17), (20, 17)], "#ff70e0")
    setpx(im, [(13, 15), (18, 15)], "#ffffff")
    recolor(im, {T_B: "#fff8a0", T_C: "#ffd030", T_D: "#e08c10"})  # ponta da cauda acesa
    recolor(im, {T_J: "#a8102c", T_K: "#ff6060"})
    # lâmpadas do fio saindo pelos lados do corpo
    for (x, y, c) in ((11, 9, "#ffe040"), (20, 9, "#ff4048"), (9, 16, "#40a0ff"), (22, 16, "#5cdc60")):
        paint(im, x, y, ["w", "c"], {"w": "#ffffff", "c": c})
    ideas.append(("pisca-pisca", "Pisca-Pisca",
                  "Caterpie é feito de gomos, como um fio de luzinhas: corpo verde-fio escuro e "
                  "cada mancha amarela vira uma lâmpada de cor diferente, com a ponta da cauda acesa.",
                  ["#3c7c48", "#ff4048", "#40a0ff", "#ffe040"], im))

    # 5. Bom Velhinho ----------------------------------------------------------
    im = base_frame("caterpie")
    # barba branca sob os olhos
    paint(im, 11, 16, [
        "..vwwwwv..",
        "wwwvwwvwww",
        ".wvwwwwvw.",
        "..wwvvww..",
        "...vwwv...",
        "....wv....",
    ], {"w": WHITE[0], "v": WHITE[1]}, ring=True)
    # gorro sobre a cabeça, ponta caída para o lado
    paint(im, 11, 6, [
        ".......pp.",
        "......cpqp",
        ".....abc..",
        "...aaabbc.",
        "..aaaaabbc",
        "wwwwwwwwwv",
    ], {"a": RED[0], "b": RED[1], "c": RED[2], "w": WHITE[0], "v": WHITE[1],
        "p": WHITE[0], "q": WHITE[1]})
    ideas.append(("bom-velhinho", "Bom Velhinho",
                  "Papai Noel completo em versão lagarta: gorro vermelho caído e barbona branca "
                  "por baixo dos olhões, deixando a antena vermelha à mostra como laço.",
                  ["#e8343c", "#b81c34", "#ffffff", "#c8d4e8"], im))
    return ideas


# ==========================================================================
# SNORLAX (32x64), quadro 0 = sentado dormindo. Papéis:
#   b 95,135,135 / c 63,87,71    corpo verde-azulado
#   d 255,231,159 / e 223,175,103 / f 191,119,39   barriga, rosto, pés
#   g 119,63,0 olhos fechados    W 255,255,255 dentes/garras   i 159,175,159 garras
# Rosto: linhas 17..23. Barriga: linhas 24..35.
# ==========================================================================
S_B, S_C = (95, 135, 135), (63, 87, 71)
S_D, S_E, S_F, S_G = (255, 231, 159), (223, 175, 103), (191, 119, 39), (119, 63, 0)
S_W, S_I = (255, 255, 255), (159, 175, 159)


def build_snorlax():
    ideas = []

    # 1. Protetor de Orelha e Cachecol ---------------------------------------
    im = base_frame("snorlax")
    pal = {"a": RED[0], "b": RED[1], "c": RED[2], "w": WHITE[0], "v": WHITE[1]}
    # arco por cima da cabeça e pompons nas orelhas
    paint(im, 9, 9, ["..cccccccccccc.."], pal)
    paint(im, 6, 10, [
        ".aab.",
        "aawab",
        "aaabc",
        ".bcc.",
    ], pal)
    paint(im, 21, 10, [
        ".aab.",
        "aawab",
        "aaabc",
        ".bcc.",
    ], pal)
    # cachecol listrado no pescoço, ponta caindo sobre a barriga
    paint(im, 8, 23, [
        "aawwaawwaawwaawa",
        "bbvvbbvvbbvvbbvb",
    ], pal, ring=False)
    paint(im, 18, 25, [
        "aab",
        "wwv",
        "aab",
        "wwv",
        "w.v",
    ], pal)
    ideas.append(("protetor-de-orelha", "Protetor de Orelha",
                  "Acessório simples para a soneca no frio: protetores de orelha vermelhos e "
                  "cachecol listrado com a ponta caindo na barriga.",
                  ["#e8343c", "#b81c34", "#ffffff", "#5f8787"], im))

    # 2. Papai Noel ------------------------------------------------------------
    im = base_frame("snorlax")
    recolor(im, {S_B: "#e03c40", S_C: "#9c1c30", S_I: "#e0b8b8"})
    # cinto preto com fivela dourada
    px = im.load()
    for x in range(5, 27):
        for y in (30, 31):
            if px[x, y][3] >= 128 and px[x, y][:3] in (S_D, S_E):
                px[x, y] = (40, 32, 40, 255)
    paint(im, 14, 29, [
        "abba",
        "aKKa",
        "abba",
    ], {"a": GOLD[1], "b": GOLD[0]}, ring=False)
    # gorro
    paint(im, 7, 3, [
        ".............pp.",
        "..........cbcpqp",
        "........aabbc...",
        "......aaaabbc...",
        "....aaaaaabbbc..",
        "..aaaaaaaaabbbc.",
        ".wwwwwwwwwwwwwwv",
        ".vwwwwwwwwwwwwvv",
    ], {"a": RED[0], "b": RED[1], "c": RED[2], "w": WHITE[0], "v": WHITE[1],
        "p": WHITE[0], "q": WHITE[1]})
    ideas.append(("papai-noel", "Papai Noel",
                  "Fantasia completa: Snorlax já tem o corpo do Bom Velhinho, então ganha o terno "
                  "vermelho, a barriga clara vira o forro e entram gorro e cinto com fivela dourada.",
                  ["#e03c40", "#9c1c30", "#ffe79f", "#f0b428"], im))

    # 3. Panetone --------------------------------------------------------------
    im = base_frame("snorlax")
    recolor(im, {S_B: "#c8843c", S_C: "#8c5024", S_I: "#e8c8a0"})
    recolor(im, {S_D: "#fff0c0", S_E: "#f0d088"}, region=lambda x, y: y >= 24)
    # frutas cristalizadas e uvas-passas no miolo
    setpx(im, [(11, 26), (20, 28), (14, 33)], "#e8343c")
    setpx(im, [(17, 25), (9, 30), (22, 32)], "#4cac54")
    setpx(im, [(13, 29), (19, 31), (16, 27)], "#f08c20")
    setpx(im, [(23, 27), (10, 33), (17, 30)], "#5c2c1c")
    # açúcar cristal e amêndoas na casca do topo
    setpx(im, [(10, 13), (14, 12), (18, 14), (21, 12), (12, 15)], "#fff8e8")
    setpx(im, [(16, 13), (11, 12)], "#f0d088")
    # forma de papel dourado listrado na base
    px = im.load()
    for y in range(29, 36):
        for x in range(im.width):
            if px[x, y][3] >= 128 and px[x, y][:3] in (hx("#c8843c"), hx("#8c5024")):
                px[x, y] = (*hx(GOLD[1] if x % 3 else GOLD[2]), 255)
    ideas.append(("panetone", "Panetone",
                  "O doce de Natal do Brasil: Snorlax redondo vira um panetone de casca dourada "
                  "e barriga de miolo fofo com frutas cristalizadas e passas, açúcar no topo e forma de papel dourado.",
                  ["#c8843c", "#8c5024", "#fff0c0", "#e8343c"], im))

    # 4. Chocolate Quente ------------------------------------------------------
    im = base_frame("snorlax")
    recolor(im, {S_B: "#8c5838", S_C: "#5c3424", S_I: "#c8a890"})
    recolor(im, {S_D: "#f0d0a8", S_E: "#c89c74"}, region=lambda x, y: y < 24)
    recolor(im, {S_D: "#fffaf4", S_E: "#e8dcd0"}, region=lambda x, y: y >= 24)
    # marshmallows no alto da cabeça
    paint(im, 12, 8, [
        "www....",
        "wwvppq.",
        "vvvppq.",
    ], {"w": "#fffaf4", "v": "#e0d4cc", "p": "#ffd4dc", "q": "#e8a8b8"})
    ideas.append(("chocolate-quente", "Chocolate Quente",
                  "Recolor de caneca de inverno: corpo de cacau, barriga de chantili e "
                  "marshmallows na cabeça; combina com o Snorlax guloso que só pensa em comer e dormir.",
                  ["#8c5838", "#5c3424", "#fffaf4", "#f4c8d0"], im))

    # 5. Coberto de Neve -------------------------------------------------------
    im = base_frame("snorlax")
    recolor(im, {S_B: "#7ca4b4", S_C: "#4c6878"})
    sn = {"w": "#ffffff", "v": "#d0e4f4", "u": "#98b8d8"}
    # monte de neve no topo da cabeça, cobrindo as orelhas
    paint(im, 7, 9, [
        "..wwww......wwww..",
        ".wwwwwwwwwwwwwwwww",
        "vwwwwvwwwwwvwwwwwv",
        ".uvv..uv.vu..vvu..",
    ], sn)
    # neve nos ombros e pingentes de gelo
    paint(im, 3, 22, [
        "..ww",
        ".wwv",
        "wvu.",
    ], sn)
    paint(im, 25, 22, [
        "ww..",
        "vww.",
        ".uvw",
    ], sn)
    ideas.append(("coberto-de-neve", "Coberto de Neve",
                  "Snorlax dormiu tanto que a nevasca o cobriu: monte de neve na cabeça e nos "
                  "ombros, pelagem azulada de frio; a ideia mais 'cena' das cinco.",
                  ["#7ca4b4", "#4c6878", "#ffffff", "#98b8d8"], im))

    # 6. Boneco de Neve (sem nariz de cenoura) ------------------------------------
    im = base_frame("snorlax")
    recolor(im, {S_B: "#f4f8ff", S_C: "#b4c8e4", S_I: "#d8e4f4"})
    recolor(im, {S_D: "#ffffff", S_E: "#dce8f8", S_F: "#a8bcd8"})
    # olhos de carvão (linha 20); a sombra do queixo (linha 24) fica azulada
    recolor(im, {S_G: "#2c2830"}, region=lambda x, y: y < 22)
    recolor(im, {S_G: "#b4c8e4"}, region=lambda x, y: y >= 22)
    coal = "#2c2830"
    # boca: some a boca e os dentes do Snorlax; sorriso de pedrinhas de carvão
    for x in range(12, 20):
        setpx(im, [(x, 22)], "#ffffff" if 13 <= x <= 18 else "#dce8f8")
    setpx(im, [(11, 22), (20, 22)], "#dce8f8")
    setpx(im, [(12, 22), (14, 23), (17, 23), (19, 22)], coal)
    # botões de carvão na barriga
    setpx(im, [(15, 30), (16, 30), (15, 32), (16, 32), (15, 34), (16, 34)], coal)
    # cartola preta com faixa vermelha: a aba assenta nas linhas 11-12 (onde
    # ficam as orelhas) e cobre a cabeça de borda a borda; contorno embaixo.
    hat = {"a": "#585868", "b": "#3c3844", "c": "#22222c", "r": RED[0], "s": RED[1]}
    paint(im, 10, 3, [
        "abbbbbbbbbbc",
        "abbbbbbbbbbc",
        "abbbbbbbbbbc",
        "abbbbbbbbbbc",
        "rrrrrrrrrrrs",
        "ssssssssssss",
        "abbbbbbbbbbc",
        "abbbbbbbbbbc",
    ], hat)
    paint(im, 7, 11, [
        "abbbbbbbbbbbbbbbbc",
        "cccccccccccccccccc",
        "KKKKKKKKKKKKKKKKKK",
    ], hat)
    # sombra da aba na testa
    recolor(im, {hx("#f4f8ff"): "#b4c8e4"}, region=lambda x, y: y == 14)
    # cachecol verde e vermelho em volta do pescoço, de uma borda à outra,
    # caindo no meio (curva) e com a ponta pendurada do lado direito
    G3, R3 = PINE, RED
    px = im.load()
    top = {8: 25, 9: 24, 10: 24, 21: 24, 22: 24, 23: 25}
    bot = {8: 26, 9: 26, 22: 26, 23: 26}
    for x in range(8, 24):
        cols = G3 if ((x - 8) // 2) % 2 == 0 else R3   # listras de 2 px
        y0, y1 = top.get(x, 25), bot.get(x, 27)
        for y in range(y0, y1 + 1):
            k = 0 if y == y0 else (2 if y == y1 else 1)  # claro / médio / escuro
            px[x, y] = (*hx(cols[k]), 255)
    # sombra do cachecol na barriga
    for x in range(9, 23):
        y = bot.get(x, 27) + 1
        if px[x, y][:3] in (hx("#ffffff"), hx("#f4f8ff")):
            px[x, y] = (*hx("#dce8f8"), 255)
    # ponta pendurada à direita (listras horizontais) com franja
    paint(im, 18, 28, [
        "KabcK",
        "KdeoK",
        "KabcK",
        "KdeoK",
        "KabcK",
        ".a.c.",
    ], {"a": G3[0], "b": G3[1], "c": G3[2], "d": R3[0], "e": R3[1], "o": R3[2]}, ring=False)
    ideas.append(("boneco-de-neve", "Boneco de Neve",
                  "Snorlax vira o boneco de neve da família: corpo branco-azulado, botões e sorriso "
                  "de carvão, cartola preta com faixa vermelha assentada sobre as orelhas e cachecol "
                  "verde e vermelho em volta do pescoço. Sem nariz de cenoura.",
                  ["#f4f8ff", "#b4c8e4", "#3c3844", "#e8343c"], im))
    return ideas

# ==========================================================================
# MUNCHLAX (24x40), quadro 0 de frente. Papéis:
#   e 127,167,167 claro  a 95,127,119 médio  b 79,143,143 (só nas orelhas)
#   c 63,95,103 escuro   d 39,71,79 mais escuro          corpo
#   f 191,215,215 / g 255,255,255 olhos (g também dentes e pés)
#   k 247,239,159 / i 239,199,87 / j 191,143,87 / h 143,103,31  creme (focinho, barriga, pés)
# Orelhas: linhas 2..8. Olhos: x9-10 e x14-15, linhas 11..13 (pupila em (10,12) e (14,12)).
# Focinho creme: linhas 14..17. Pescoço (sombra sob o focinho): linha 18.
# ==========================================================================
M_E, M_A, M_B = (127, 167, 167), (95, 127, 119), (79, 143, 143)
M_C, M_D = (63, 95, 103), (39, 71, 79)
M_F, M_G = (191, 215, 215), (255, 255, 255)
M_K, M_I, M_J, M_H = (247, 239, 159), (239, 199, 87), (191, 143, 87), (143, 103, 31)


def build_munchlax():
    ideas = []

    # Boneco de Neve (mesmo conceito do Snorlax) -------------------------------
    im = base_frame("munchlax")
    px = im.load()
    coal, coal_hi = "#2c2830", "#585868"
    # olhos de carvão (bloco 2x3 de cada olho, com um brilho)
    for ex in (9, 14):
        setpx(im, [(ex + i, y) for i in (0, 1) for y in (11, 12, 13)], coal)
        setpx(im, [(ex, 11)], coal_hi)
    # corpo branco-azulado (um pouco mais azul que a barriga, para o focinho destacar)
    recolor(im, {M_E: "#f4f8ff", M_A: "#e4eef8", M_B: "#d0dff0", M_C: "#b4c8e4", M_D: "#8ca0c4"})
    recolor(im, {M_K: "#ffffff", M_I: "#f4f8ff", M_J: "#dce8f8", M_H: "#b4c8e4"}, region=lambda x, y: y < 22)
    recolor(im, {M_I: "#a8bcd8"}, region=lambda x, y: y >= 22)   # almofadas dos pés
    # boca: some a boca aberta e os dentes; sorriso de pedrinhas de carvão
    for x in range(10, 15):
        setpx(im, [(x, 15)], "#ffffff")
    setpx(im, [(9, 15), (11, 16), (13, 16), (15, 15)], coal)
    # cartola: limpa as orelhas e assenta a aba nas linhas 7-8 (base das orelhas)
    for y in range(0, 9):
        for x in range(im.width):
            px[x, y] = (0, 0, 0, 0)
    hat = {"a": "#585868", "b": "#3c3844", "c": "#22222c", "r": RED[0], "s": RED[1]}
    paint(im, 8, 2, [
        "abbbbbbbc",
        "abbbbbbbc",
        "rrrrrrrrs",
        "sssssssss",
        "abbbbbbbc",
    ], hat)
    paint(im, 5, 7, [
        "abbbbbbbbbbbbbc",
        "ccccccccccccccc",
    ], hat)
    paint(im, 7, 9, ["KKKKKKKKKKK"], {}, ring=False)
    # sombra da aba na testa (linha 10)
    recolor(im, {hx("#e4eef8"): "#b4c8e4", hx("#f4f8ff"): "#dce8f8"}, region=lambda x, y: y == 10)
    # cachecol verde e vermelho no pescoço, de um ombro ao outro, em curva
    top = {7: 17, 17: 17}
    bot = {7: 18, 17: 18}
    for x in range(7, 18):
        cols = PINE if ((x - 7) // 2) % 2 == 0 else RED
        y0, y1 = top.get(x, 18), bot.get(x, 19)
        for y in range(y0, y1 + 1):
            px[x, y] = (*hx(cols[0] if y == y0 else cols[2] if y == y1 and y1 - y0 > 1 else cols[1]), 255)
    # sombra do cachecol logo abaixo
    for x in range(8, 15):
        if px[x, 20][:3] != K:
            px[x, 20] = (*hx("#dce8f8" if px[x, 20][:3] in (hx("#ffffff"), hx("#f4f8ff")) else "#b4c8e4"), 255)
    # ponta pendurada do lado direito
    paint(im, 14, 20, [
        "KabK",
        "Kd.K",
    ], {"a": PINE[0], "b": PINE[1], "d": RED[0]}, ring=False)
    # botões de carvão
    setpx(im, [(12, 21)], coal)
    ideas.append(("boneco-de-neve", "Boneco de Neve",
                  "O mesmo boneco de neve do Snorlax em versão filhote: corpo branco-azulado, olhos, "
                  "sorriso e botão de carvão, cartola preta com faixa vermelha cobrindo as orelhas e "
                  "cachecol verde e vermelho no pescoço. Sem nariz de cenoura.",
                  ["#f4f8ff", "#b4c8e4", "#3c3844", "#e8343c"], im))
    return ideas


# ==========================================================================
# Linha do Caterpie: as mesmas 5 ideias, adaptadas a cada estágio.
# Ids iguais aos do Caterpie, para o preview montar a linha por ideia.
# ==========================================================================
def body_px(im, region=None):
    """Pixels opacos que não são contorno (opcional: região)."""
    px = im.load()
    return [(x, y) for y in range(im.height) for x in range(im.width)
            if px[x, y][3] >= 128 and px[x, y][:3] != K and (region is None or region(x, y))]


def fill(im, pts, col):
    px = im.load()
    c = hx(col)
    for p in pts:
        px[p] = (*c, 255)


# Paletas compartilhadas com o Caterpie
ANT = {"a": "#f4dcb0", "b": "#c49c68"}
NOSE = {"r": "#ff2c3c", "s": "#a8102c", "w": "#ffc0c0"}
SANTA = {"a": RED[0], "b": RED[1], "c": RED[2], "w": WHITE[0], "v": WHITE[1], "p": WHITE[0], "q": WHITE[1]}
SWEATER_RED = ["#ec5a60", "#d8343c", "#8c1828"]
SWEATER_GREEN = ["#5cc458", "#2c9048", "#1c5c38"]
LIGHTS_GREEN = ["#a8d0a0", "#6ca478", "#3c7c48", "#1c4c2c"]
BULBS = ["#ffe040", "#ff4048", "#40a0ff", "#5cdc60", "#ff70e0"]

def sueter_frame(poke):
    """Quadro 0 do Suéter Natalino pela receita da skin completa (natal_sueter_linha_sprite.py)."""
    sys.path.insert(0, str(ROOT / "tools"))
    import natal_sueter_linha_sprite as sl
    im = base_frame(poke)
    px = im.load()
    pm = {(x, y): px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3] >= 128}
    body = sl.components(pm)[0]
    out = sl.PAINT[sl.POKES[poke]](pm, body)
    for p, col in out.items():
        px[p] = (*col, 255)
    return im


# METAPOD (32x40) ----------------------------------------------------------
#   e 39,135,0 escuro  b 95,183,39 médio  c 159,207,111 claro  d 215,239,167 claríssimo
#   a 255,255,255 olhos. Ponta: linhas 7..13. Olhos: linhas 15..18. Base: até a linha 26.
P_E, P_B, P_C, P_D, P_A = (39, 135, 0), (95, 183, 39), (159, 207, 111), (215, 239, 167), (255, 255, 255)


def build_metapod():
    ideas = []

    # 1. Galhada de Rena: galhada saindo dos ombros da ponta, nariz vermelho
    im = base_frame("metapod")
    paint(im, 7, 9, [
        "a.a............a.a",
        "a.a............a.a",
        ".aab..........baa.",
        "...bb........bb...",
    ], ANT)
    paint(im, 15, 19, ["rw", "sr"], NOSE, ring=False)
    ideas.append(("galhada-de-rena", "Galhada de Rena",
                  "A galhada sai dos ombros da ponta do casulo, no mesmo desenho da do Caterpie, "
                  "e o nariz vermelho fica logo abaixo dos olhos.",
                  ["#c88850", "#f4dcb0", "#5fb727", "#ff2c3c"], im))

    # 2. Meia de Natal: metade de baixo do casulo dentro da meia
    im = base_frame("metapod")
    px = im.load()
    for (x, y) in body_px(im, lambda x, y: y >= 21):
        px[x, y] = (*hx(RED[1] if x > 15 else RED[0]), 255)
    paint(im, 9, 19, [
        "KwwwvwwwvwwwK",
        ".KwvwwwvwwwK.",
    ], {"w": WHITE[0], "v": WHITE[1]}, ring=False)
    fill(im, [(13, 22), (18, 24)], "#ffffff")
    ideas.append(("meia-de-natal", "Meia de Natal",
                  "O casulo pendurado dentro da meia vermelha, com a aba de pelo branco logo "
                  "abaixo dos olhos e flocos bordados.",
                  ["#e8343c", "#b81c34", "#ffffff", "#c8d4e8"], im))

    # 3. Suéter Natalino: casulo de lã vermelha, faixa de zigue-zague branca e barra verde
    # (revisado na skin completa: linha de zigue-zague limpa e barra canelada,
    # mesma receita de tools/natal_sueter_linha_sprite.py)
    im = sueter_frame("metapod")
    ideas.append(("sueter-natalino", "Suéter Natalino",
                  "O casulo vestido de suéter: lã vermelha em cima, linha de zigue-zague branca, "
                  "barra verde de malha canelada embaixo e o floquinho de lã na ponta.",
                  ["#d8343c", "#8c1828", "#ffffff", "#2c9048"], im))

    # 4. Pisca-Pisca: casulo verde-fio, ponta acesa e lâmpadas em volta
    im = base_frame("metapod")
    recolor(im, {P_E: LIGHTS_GREEN[3], P_B: LIGHTS_GREEN[2], P_C: LIGHTS_GREEN[1], P_D: LIGHTS_GREEN[0]})
    recolor(im, {hx(LIGHTS_GREEN[3]): "#e08c10", hx(LIGHTS_GREEN[2]): "#ffd030",
                 hx(LIGHTS_GREEN[1]): "#fff8a0", hx(LIGHTS_GREEN[0]): "#fff8a0"},
            region=lambda x, y: y <= 10)
    for (x, y, c) in ((10, 11, BULBS[1]), (20, 11, BULBS[2]), (6, 15, BULBS[3]),
                      (24, 15, BULBS[0]), (8, 20, BULBS[4]), (22, 20, BULBS[1])):
        paint(im, x, y, ["w", "c"], {"w": "#ffffff", "c": c})
    ideas.append(("pisca-pisca", "Pisca-Pisca",
                  "O casulo verde-escuro enrolado no fio: a ponta acende como a cauda do Caterpie "
                  "e seis lâmpadas coloridas saem pelos lados.",
                  ["#3c7c48", "#ff4048", "#40a0ff", "#ffe040"], im))

    # 5. Bom Velhinho: a ponta do casulo vira o gorro, a base vira a barba
    im = base_frame("metapod")
    recolor(im, {P_E: RED[2], P_B: RED[1], P_C: RED[0], P_D: "#ff7c80", P_A: "#ffb0b0"},
            region=lambda x, y: y <= 13)
    recolor(im, {P_E: WHITE[2], P_B: WHITE[1], P_C: WHITE[0], P_D: WHITE[0]},
            region=lambda x, y: y >= 20)
    paint(im, 9, 14, ["KwwwvwwwvwwwK"], {"w": WHITE[0], "v": WHITE[1]})   # aba: o anel fecha o contorno
    paint(im, 14, 5, [".pp", "pqp"], SANTA)
    ideas.append(("bom-velhinho", "Bom Velhinho",
                  "A ponta do casulo já tem forma de gorro: vira vermelha com aba de pelo e pompom; "
                  "a base pontuda vira a barbona branca por baixo dos olhos.",
                  ["#e8343c", "#b81c34", "#ffffff", "#c8d4e8"], im))
    return ideas


# BUTTERFREE (32x56) -------------------------------------------------------
#   asas: c 255,255,255 / b 215,223,223 / e 175,183,191 claras; desenho d 127,143,151 e a 71,103,111
#   corpo/cabeça: a e d (x 13..18); olhos f 255,135,95 / g 215,63,0; mãos e pés h 127,207,255 / i 31,159,231
#   antenas: linhas pretas de (12,6) e (19,6) até a cabeça (linha 15). Olhos: linhas 18-19.
F_A, F_B, F_C, F_D, F_E = (71, 103, 111), (215, 223, 223), (255, 255, 255), (127, 143, 151), (175, 183, 191)


def bf_wing(x, y):
    return x <= 12 or x >= 19 or (y <= 15 and (x <= 13 or x >= 18))


def build_butterfree():
    ideas = []

    # 1. Galhada de Rena: galhada na ponta das antenas, desenho das asas castanho, nariz vermelho
    im = base_frame("butterfree")
    recolor(im, {F_A: "#6c3c24", F_D: "#c88850"}, region=bf_wing)
    paint(im, 8, 1, [
        "a.a..",
        "a.a..",
        ".aab.",
        "...b.",
        "...bb",
    ], ANT)
    paint(im, 19, 1, [
        "..a.a",
        "..a.a",
        ".baa.",
        ".b...",
        "bb...",
    ], ANT)
    paint(im, 15, 20, ["rw", "sr"], NOSE, ring=False)
    ideas.append(("galhada-de-rena", "Galhada de Rena",
                  "As antenas terminam em galhada, o desenho das asas fica castanho de rena e o "
                  "nariz vermelho brilha no lugar da boca.",
                  ["#c88850", "#6c3c24", "#f4dcb0", "#ff2c3c"], im))

    # 2. Meia de Natal: cada asa é uma meia vermelha pendurada, com aba de pelo no alto
    im = base_frame("butterfree")
    recolor(im, {F_C: RED[0], F_B: RED[0], F_E: RED[1], F_D: RED[1], F_A: RED[2]}, region=bf_wing)
    px = im.load()
    for (x, y) in body_px(im, lambda x, y: bf_wing(x, y) and y <= 9):
        px[x, y] = (*hx(WHITE[1] if y == 9 or x in (5, 26) else WHITE[0]), 255)
    fill(im, [p for p in [(8, 13), (10, 17), (7, 20), (23, 13), (21, 17), (24, 20)]
              if p in set(body_px(im))], "#ffffff")
    ideas.append(("meia-de-natal", "Meia de Natal",
                  "As duas asas viram meias de Natal penduradas: vermelhas, com a aba de pelo "
                  "branco em cima e flocos bordados; o corpinho fica como é.",
                  ["#e8343c", "#b81c34", "#ffffff", "#c8d4e8"], im))

    # 3. Suéter Natalino: asas de lã vermelha com o desenho em verde e zigue-zague branco; tronco verde
    im = sueter_frame("butterfree")
    ideas.append(("sueter-natalino", "Suéter Natalino",
                  "As asas viram o suéter: lã vermelha, o desenho delas em verde e uma linha de "
                  "zigue-zague branca; o tronco fica verde como a barriga do Caterpie.",
                  ["#d8343c", "#8c1828", "#2c9048", "#ffffff"], im))

    # 4. Pisca-Pisca: asas verde-guirlanda com lâmpadas na borda, pontas das antenas acesas
    im = base_frame("butterfree")
    recolor(im, {F_C: LIGHTS_GREEN[1], F_B: LIGHTS_GREEN[1], F_E: LIGHTS_GREEN[2],
                 F_D: LIGHTS_GREEN[2], F_A: LIGHTS_GREEN[3]}, region=bf_wing)
    inside = set(body_px(im))
    spots = [(8, 7), (5, 11), (5, 16), (8, 21), (23, 7), (26, 11), (26, 16), (23, 21)]
    for i, (x, y) in enumerate(spots):
        if (x, y) in inside and (x, y + 1) in inside:
            fill(im, [(x, y)], "#ffffff")
            fill(im, [(x, y + 1)], BULBS[i % len(BULBS)])
    paint(im, 12, 4, ["w", "c"], {"w": "#fff8a0", "c": "#ffd030"})
    paint(im, 19, 4, ["w", "c"], {"w": "#fff8a0", "c": "#ffd030"})
    ideas.append(("pisca-pisca", "Pisca-Pisca",
                  "As asas viram guirlanda verde com lâmpadas coloridas na borda e as pontas das "
                  "antenas acendem, como a cauda do Caterpie e a ponta do Metapod.",
                  ["#6ca478", "#3c7c48", "#ff4048", "#ffe040"], im))

    # 5. Bom Velhinho: gorro na cabeça entre as antenas e barba sob os olhos
    im = base_frame("butterfree")
    paint(im, 12, 10, [
        "......pp",
        ".....cpq",
        "....abc.",
        "..aaabbc",
        ".aaaaabc",
        "wwwwwwwv",
    ], SANTA)
    paint(im, 13, 20, [
        "vwwwwv",
        "wwvvww",
        "wvwwvw",
        ".wwww.",
        "..wv..",
    ], {"w": WHITE[0], "v": WHITE[1]})
    ideas.append(("bom-velhinho", "Bom Velhinho",
                  "Gorro vermelho na cabeça, entre as antenas, e barba branca por baixo dos olhos "
                  "vermelhos; as asas brancas ficam como a capa de neve.",
                  ["#e8343c", "#b81c34", "#ffffff", "#c8d4e8"], im))
    return ideas


BUILDERS = {"celebi": build_celebi, "caterpie": build_caterpie, "snorlax": build_snorlax,
            "munchlax": build_munchlax, "metapod": build_metapod, "butterfree": build_butterfree}

# Região mostrada no preview (o quadro tem muito vazio embaixo).
VIEW = {"celebi": (0, 0, 24, 32), "caterpie": (4, 0, 28, 25), "snorlax": (0, 0, 32, 41), "munchlax": (0, 0, 24, 26),
        "metapod": (4, 0, 28, 30), "butterfree": (2, 0, 30, 30)}

PAGE = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Ideias de Skins de Natal</title>
<style>
@font-face{font-family:Silkscreen;src:url('../../assets/fonts/Silkscreen-Regular.ttf');font-display:swap}
:root{--bg:#0c1222;--card:#151d33;--line:#2a3858;--txt:#eef2fc;--dim:#9aa8cc;--acc:#e8c44a;--stage:#3a4a60}
body[data-bg="grama"]{--stage:#4f8a3c}
body[data-bg="neve"]{--stage:#dfe8f2}
body[data-bg="noite"]{--stage:#0a0e18}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--txt);font:13px/1.45 system-ui,sans-serif}
body{padding:16px 16px 48px;max-width:1400px;margin:0 auto}
h1{font:18px Silkscreen,system-ui,sans-serif;margin:0 0 4px}
h2.poke{font:15px Silkscreen,system-ui,sans-serif;color:var(--acc);margin:26px 0 10px}
p.sub{color:var(--dim);font-size:12px;margin:0 0 14px;max-width:95ch}
.bar{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-bottom:8px;font-size:12px;color:var(--dim)}
.bar button{background:#1a2850;color:var(--txt);border:1px solid var(--line);font:11px Silkscreen,system-ui,sans-serif;padding:6px 9px;border-radius:7px;cursor:pointer}
.bar button.on{background:#2a4a90;border-color:var(--acc)}
.row{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:6px}
.card.ref{border-style:dashed}
.stage{background:var(--stage);border-radius:8px;display:flex;align-items:flex-end;justify-content:center;gap:10px;padding:8px;min-height:120px}
.stage canvas{image-rendering:pixelated;image-rendering:crisp-edges;display:block}
.card h3{font:12px Silkscreen,system-ui,sans-serif;color:var(--acc);margin:2px 0 0;font-weight:normal}
.card p{font-size:12px;color:var(--dim);margin:0}
.sw{display:flex;gap:4px;margin-top:auto}
.sw i{width:16px;height:16px;border-radius:3px;border:1px solid #0006;display:block}
.file{font:10px ui-monospace,monospace;color:#6c7aa0;word-break:break-all}
.line{display:flex;flex-direction:column;gap:12px}
.lcard{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px}
.lcard.ref{border-style:dashed}
.lcard h3{font:13px Silkscreen,system-ui,sans-serif;color:var(--acc);margin:0 0 8px;font-weight:normal}
.lrow{display:flex;flex-wrap:wrap;gap:10px;align-items:stretch}
.lstep{flex:1 1 220px;display:flex;flex-direction:column;gap:6px}
.lstep .stage{min-height:150px}
.lstep b{font:11px Silkscreen,system-ui,sans-serif;color:var(--txt);font-weight:normal}
.lstep p{font-size:12px;color:var(--dim);margin:0}
.arrow{align-self:center;font-size:20px;color:var(--acc)}
</style>
</head>
<body data-bg="padrao">
<h1>Ideias de skins de Natal: Celebi, linha do Caterpie, Snorlax e Munchlax</h1>
<p class="sub">5 ideias por Pokémon (Munchlax: só o Boneco de Neve; Caterpie: cada ideia na linha
Caterpie → Metapod → Butterfree), só o quadro 0 do Idle de frente, geradas por
<code>tools/natal_ideias_sprite.py</code> a partir da folha original (mesmo tamanho de quadro).
Ampliado em escala inteira; à direita de cada sprite, o tamanho real do jogo. Não estão no jogo.</p>
<div class="bar">Fundo:
  <button data-bg="padrao" class="on">padrão</button><button data-bg="grama">grama</button>
  <button data-bg="neve">neve</button><button data-bg="noite">noite</button>
  &nbsp; Zoom: <button data-z="4">4x</button><button data-z="5" class="on">5x</button><button data-z="7">7x</button>
</div>
<div id="root"></div>
<script>
const DATA = __DATA__;
let Z = 5;
const imgs = [];
function draw() {
  for (const k of imgs) {
    const [x0, y0, x1, y1] = k.view, w = x1 - x0, h = y1 - y0;
    k.big.width = w * Z; k.big.height = h * Z;
    const c = k.big.getContext('2d'); c.imageSmoothingEnabled = false;
    c.drawImage(k.img, x0, y0, w, h, 0, 0, w * Z, h * Z);
    k.small.width = w; k.small.height = h;
    k.small.getContext('2d').drawImage(k.img, x0, y0, w, h, 0, 0, w, h);
  }
}
const root = document.getElementById('root');
const LINE = ['caterpie', 'metapod', 'butterfree'];
function addStage(parent, p, id) {
  const st = document.createElement('div'); st.className = 'stage';
  const big = document.createElement('canvas'), small = document.createElement('canvas');
  st.append(big, small); parent.appendChild(st);
  const img = new Image(); img.onload = draw; img.src = 'natal-' + p.id + '/' + id + '.png';
  imgs.push({img, big, small, view: p.view});
}
function lineSection() {
  const ps = LINE.map(id => DATA.find(p => p.id === id));
  const h = document.createElement('h2'); h.className = 'poke';
  h.textContent = 'Linha do Caterpie: Caterpie (10) → Metapod (11) → Butterfree (12)';
  root.appendChild(h);
  const wrap = document.createElement('div'); wrap.className = 'line'; root.appendChild(wrap);
  const ids = [{id: 'original', nome: 'Originais'}, ...ps[0].ideias.map(s => ({id: s.id, nome: s.nome}))];
  for (const it of ids) {
    const card = document.createElement('div'); card.className = 'lcard' + (it.id === 'original' ? ' ref' : '');
    const t = document.createElement('h3'); t.textContent = it.nome; card.appendChild(t);
    const row = document.createElement('div'); row.className = 'lrow'; card.appendChild(row);
    ps.forEach((p, i) => {
      if (i) { const a = document.createElement('div'); a.className = 'arrow'; a.textContent = '→'; row.appendChild(a); }
      const step = document.createElement('div'); step.className = 'lstep'; row.appendChild(step);
      addStage(step, p, it.id);
      const s = p.ideias.find(q => q.id === it.id);
      const b = document.createElement('b'); b.textContent = p.nome; step.appendChild(b);
      const d = document.createElement('p');
      d.textContent = s ? s.conceito : 'Quadro 0 do Idle do jogo.';
      step.appendChild(d);
      const f = document.createElement('div'); f.className = 'file';
      f.textContent = 'tools/out/natal-' + p.id + '/' + it.id + '.png'; step.appendChild(f);
    });
    wrap.appendChild(card);
  }
}
for (const p of DATA) {
  if (p.id === 'metapod' || p.id === 'butterfree') continue;
  if (p.id === 'caterpie') { lineSection(); continue; }
  const h = document.createElement('h2'); h.className = 'poke'; h.textContent = p.nome + ' (dex ' + p.dex + ', quadro ' + p.w + 'x' + p.h + ')';
  root.appendChild(h);
  const row = document.createElement('div'); row.className = 'row'; root.appendChild(row);
  const list = [{id: 'original', nome: p.nome + ' original', conceito: 'Referência: quadro 0 do Idle do jogo.', paleta: [], ref: true}, ...p.ideias];
  for (const s of list) {
    const card = document.createElement('div'); card.className = 'card' + (s.ref ? ' ref' : '');
    const file = 'natal-' + p.id + '/' + s.id + '.png';
    card.innerHTML = '<div class="stage"></div><h3></h3><p></p><div class="sw"></div><div class="file"></div>';
    card.querySelector('h3').textContent = s.nome;
    card.querySelector('p').textContent = s.conceito;
    card.querySelector('.file').textContent = 'tools/out/' + file;
    for (const c of s.paleta) { const i = document.createElement('i'); i.style.background = c; i.title = c; card.querySelector('.sw').appendChild(i); }
    const big = document.createElement('canvas'), small = document.createElement('canvas');
    card.querySelector('.stage').append(big, small);
    row.appendChild(card);
    const img = new Image(); img.onload = draw; img.src = file;
    imgs.push({img, big, small, view: p.view});
  }
}
document.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => {
  document.body.dataset.bg = b.dataset.bg;
  document.querySelectorAll('[data-bg]').forEach(o => o.classList.toggle('on', o === b));
});
document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => {
  Z = +b.dataset.z; draw();
  document.querySelectorAll('[data-z]').forEach(o => o.classList.toggle('on', o === b));
});
</script>
</body>
</html>
"""


def write_preview(all_meta):
    (OUT / "natal-ideias-preview.html").write_text(
        PAGE.replace("__DATA__", json.dumps(all_meta, ensure_ascii=False)), encoding="utf-8")


def main():
    sheet_rows = []
    all_meta = []
    for poke, fn in BUILDERS.items():
        d = OUT / f"natal-{poke}"
        d.mkdir(parents=True, exist_ok=True)
        orig = base_frame(poke)
        save_indexed(orig, d / "original.png")
        ideas = fn()
        meta = []
        for id_, nome, conceito, paleta, im in ideas:
            assert im.size == orig.size
            save_indexed(im, d / f"{id_}.png")
            meta.append({"id": id_, "nome": nome, "conceito": conceito, "paleta": paleta})
        (d / "ideias.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        p = POKES[poke]
        all_meta.append({"id": poke, "nome": p["nome"], "dex": p["dex"], "w": p["w"], "h": p["h"],
                         "view": VIEW[poke], "ideias": meta})
        sheet_rows.append([orig] + [i[4] for i in ideas])
        print(poke, len(ideas), "ideias ->", d.relative_to(ROOT))
    write_preview(all_meta)
    if "--check" in sys.argv:
        Z = 8
        W = max(sum(f.width for f in r) + 4 * len(r) for r in sheet_rows)
        H = sum(max(f.height for f in r) + 4 for r in sheet_rows)
        bg = Image.new("RGBA", (W * Z, H * Z), (70, 90, 120, 255))
        y = 0
        for r in sheet_rows:
            x = 0
            for f in r:
                bg.alpha_composite(f.resize((f.width * Z, f.height * Z), Image.NEAREST), (x * Z, y * Z))
                x += f.width + 4
            y += max(f.height for f in r) + 4
        bg.save(OUT / "natal-ideias-check.png")


if __name__ == "__main__":
    main()
