#!/usr/bin/env python3
"""Gera assets/cenario/natal.png: atlas único do mundo natalino (G.Xmas, js/world/xmas.js).
Pixel art desenhada por código, determinista, sem anti-aliasing, contorno #0c1424 em tudo
(mesmo estilo dos atlas da Lua Nova e da Tundra). Layout (x, y, w, h), igual a xmas.js:

  y=0   pinheiro nevado      4× 30×40  x = 0,30,60,90       (substitui 'tree' dos biomas)
        pinheiro enfeitado   2× 30×44  x = 120,150          (quadros A/B das luzes)
        boneco de neve       2× 18×26  x = 180,198          (cartola+cachecol vermelho / gorro+verde)
        bengala gigante      2× 12×34  x = 216,228          (gancho p/ esquerda / direita)
        poste com guirlanda  1× 12×40  x = 240
  y=44  pedra nevada         2× 22×17  x = 0,22             (inteira / rachada)
        azevinho             2× 20×17  x = 44,64            (2 quadros de vento)
        estampas             4×  8×8   x = 84,92,100,108    (geada, pegadas, raminho, rachadura)
        presente             2× 16×16  x = 120,136          (vermelho / verde)
        pilha de presentes   1× 24×16  x = 152
        trenó                1× 30×18  x = 176
  y=64  pinheiro gigante     2× 60×92  x = 0,60             (quadros A/B das luzes)
        casinha              2× 52×50  x = 120,172          (madeira vermelha / pedra azul)

  python3 tools/make_natal_atlas.py [saida.png]
"""
import math, random, sys
from PIL import Image

W, H = 256, 156
im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
px = im.load()


def rgb(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


EDGE = rgb('#0c1424')
NEEDLE = [rgb(c) for c in ('#0f2a24', '#173f31', '#215a3f', '#2f7650')]
SNOW = [rgb(c) for c in ('#8ea4cc', '#c6d8f0', '#eef5ff')]
WHITE = rgb('#ffffff')
TRUNK = [rgb('#3a2620'), rgb('#5c3b2a')]
RED = [rgb(c) for c in ('#6e1020', '#b01e2e', '#e3404e', '#ff8c8c')]
GRN = [rgb(c) for c in ('#103f26', '#1c6a3a', '#33a052', '#7fd88a')]
GOLD = [rgb(c) for c in ('#7a4e10', '#c48a1c', '#f6c840', '#fff0a0')]
BLUE = [rgb(c) for c in ('#1d3a78', '#2f62b8', '#5a9ae8', '#b4dcff')]
WOOD = [rgb(c) for c in ('#3e2218', '#5e3424', '#7e4a30', '#9a6240')]
STONE = [rgb(c) for c in ('#36405a', '#4c5876', '#66749a', '#8a98ba')]
GLASS = [rgb(c) for c in ('#c86a1c', '#ffb347', '#ffdc8a', '#fff6d6')]
ROCK = [rgb(c) for c in ('#4a5670', '#66748e', '#8a98b0')]
HOLLY = [rgb(c) for c in ('#0e3524', '#185a36', '#2a8048')]
IRON = [rgb(c) for c in ('#1a1e2a', '#2c3242', '#454d62')]
COAL = rgb('#1a1a24')
CARROT = [rgb('#c8501a'), rgb('#ff8a2a')]
LIGHTS = [rgb('#ff4a5a'), rgb('#ffd34a'), rgb('#5ad0ff'), rgb('#7dff7a'), rgb('#ff8ad8')]


def hsh(x, y, s):
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


class Spr:
    def __init__(s, ox, oy, w, h): s.ox, s.oy, s.w, s.h = ox, oy, w, h

    def set(s, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < s.w and 0 <= y < s.h: px[s.ox + x, s.oy + y] = c

    def get(s, x, y):
        x, y = int(x), int(y)
        if 0 <= x < s.w and 0 <= y < s.h: return px[s.ox + x, s.oy + y]
        return (0, 0, 0, 0)

    def rect(s, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): s.set(x, y, c)

    def ell(s, cx, cy, rx, ry, fn):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                nx, ny = (x + .5 - cx) / rx, (y + .5 - cy) / ry
                d = nx * nx + ny * ny
                if d <= 1:
                    c = fn(x, y, nx, ny, d)
                    if c: s.set(x, y, c)

    def outline(s, col=EDGE):
        add = []
        for y in range(s.h):
            for x in range(s.w):
                if s.get(x, y)[3] == 0 and any(s.get(x + dx, y + dy)[3] > 0 and s.get(x + dx, y + dy) != col
                                               for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    add.append((x, y))
        for x, y in add: s.set(x, y, col)

    def copy_from(s, o):
        for y in range(s.h):
            for x in range(s.w): s.set(x, y, o.get(x, y))


# ---------------------------------------------------------------- pinheiros
def pine_body(S, cx, tiers, seed, trunk_y=(30, 38), snow=.30):
    """Saias triangulares com neve no topo de cada camada (luz de cima-esquerda)."""
    for y in range(trunk_y[0], trunk_y[1]):
        for x in range(cx - 2, cx + 2): S.set(x, y, TRUNK[0 if x in (cx - 2, cx + 1) else 1])
    S.set(cx - 3, trunk_y[1] - 1, TRUNK[0]); S.set(cx + 2, trunk_y[1] - 1, TRUNK[0])
    for t, (y0, y1, hw) in enumerate(tiers):
        for y in range(y0, y1 + 1):
            k = (y - y0) / max(1, y1 - y0)
            half = 1 + hw * k + (hsh(y, t, 7 + seed) - .5) * 1.2
            for x in range(int(cx - half), int(cx + half) + 1):
                dx = (x - cx) / max(1, half)
                lit = -dx * .6 - k * .5 + (hsh(x, y, 11 + seed) - .5) * .3
                c = NEEDLE[3 if lit > .45 else 2 if lit > 0 else 1 if lit > -.5 else 0]
                snowline = y0 + 1 + (y1 - y0) * (snow + .16 * -dx) + (hsh(x, t, 21 + seed) - .5) * 2.5
                if y <= snowline:
                    c = SNOW[2] if lit > .2 else SNOW[1] if lit > -.4 else SNOW[0]
                S.set(x, y, c)
        for x in (int(cx - hw) + 1, int(cx + hw) - 1):
            if hsh(x, t, 31 + seed) > .4: S.set(x, y1 + 1, SNOW[0])
    S.set(cx, tiers[0][0] - 1, SNOW[2]); S.set(cx - 1, tiers[0][0], SNOW[1])


PINE_TIERS = [
    [(2, 13, 6), (9, 22, 9), (17, 31, 12)],
    [(3, 12, 5), (8, 19, 8), (14, 26, 10), (21, 32, 12)],
    [(4, 16, 7), (12, 27, 11), (20, 32, 13)],
    [(1, 11, 5), (7, 18, 7), (13, 24, 9), (19, 31, 11)],
]


def pine(i):
    S = Spr(i * 30, 0, 30, 40)
    cx = 15 + [0, -1, 1, 0][i]
    pine_body(S, cx, PINE_TIERS[i], i)
    S.outline()
    random.seed(70 + i)
    for _ in range(2):
        t = random.choice(PINE_TIERS[i])
        x = cx + random.randint(-t[2] // 2, t[2] // 2); y = (t[0] + t[1]) // 2
        if S.get(x, y)[3] and S.get(x, y) != EDGE: S.set(x, y, WHITE)


def star(S, cx, cy, big=False):
    """Estrela dourada de 5 ou 7 px com núcleo claro."""
    pts = [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1), (0, -2), (-2, 0), (2, 0), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1)]
    if big: pts += [(0, -3), (-3, 0), (3, 0), (-2, 2), (2, 2)]
    for dx, dy in pts:
        S.set(cx + dx, cy + dy, GOLD[2] if abs(dx) + abs(dy) <= 1 else GOLD[1])
    S.set(cx, cy, GOLD[3]); S.set(cx - 1, cy - 1, GOLD[3])


def lit_pixels(S):
    """Pixels de agulha (verdes) — onde cabem guirlanda e luzes."""
    return [(x, y) for y in range(S.h) for x in range(S.w) if S.get(x, y) in NEEDLE]


def deco_pine(frame):
    S = Spr(120 + frame * 30, 0, 30, 44)
    tiers = [(5, 15, 5), (11, 23, 8), (17, 30, 10), (23, 36, 12)]
    cx = 15
    pine_body(S, cx, tiers, 9, trunk_y=(34, 42), snow=.16)
    # guirlanda dourada: diagonais que descem pela copa
    for t, (y0, y1, hw) in enumerate(tiers):
        for x in range(cx - hw, cx + hw + 1):
            y = int(y0 + (y1 - y0) * .62 + (x - cx) * (.35 if t % 2 else -.35))
            c = S.get(x, y)
            if c in NEEDLE or c in SNOW: S.set(x, y, GOLD[2] if (x + t) % 3 else GOLD[1])
    # luzes: a cada ~4 px ao longo das bordas das saias, cor alterna por quadro
    n = 0
    for t, (y0, y1, hw) in enumerate(tiers):
        for x in range(cx - hw + 1, cx + hw, 3):
            y = y1 - 1 - (abs(x - cx) * 0) - (1 if hsh(x, t, 5) > .5 else 0)
            if S.get(x, y) in NEEDLE or S.get(x, y) in SNOW:
                S.set(x, y, LIGHTS[(n + frame * 2) % 5]); n += 1
    # bolas: 2×2 com brilho
    for (bx, by, col) in ((12, 19, RED), (19, 26, BLUE), (10, 31, GOLD), (17, 33, RED)):
        S.set(bx, by, col[2]); S.set(bx + 1, by, col[1]); S.set(bx, by + 1, col[1]); S.set(bx + 1, by + 1, col[0])
        S.set(bx, by, col[3])
    S.outline()
    star(S, cx, 3)


def giant(frame):
    """Pinheiro central da vila: 6 saias, guirlanda espiral, bolas, luzes A/B, estrela, presentes ao pé."""
    S = Spr(frame * 60, 64, 60, 92)
    cx = 30
    tiers = [(8, 20, 6), (15, 30, 10), (23, 40, 14), (31, 51, 18), (40, 62, 22), (50, 74, 26)]
    pine_body(S, cx, tiers, 3, trunk_y=(72, 82), snow=.12)
    # guirlanda dourada em espiral (zigue-zague por camada)
    for t, (y0, y1, hw) in enumerate(tiers):
        sgn = 1 if t % 2 else -1
        for x in range(cx - hw, cx + hw + 1):
            y = int(round(y0 + (y1 - y0) * .55 + (x - cx) * .32 * sgn))
            if S.get(x, y) in NEEDLE or S.get(x, y) in SNOW:
                S.set(x, y, GOLD[3] if (x % 4 == 0) else GOLD[2])
                if S.get(x, y + 1) in NEEDLE: S.set(x, y + 1, GOLD[0])
    # bolas 3×3 com brilho, distribuídas a mão
    balls = [(24, 27, RED), (35, 33, BLUE), (21, 42, GOLD), (38, 45, RED), (28, 49, BLUE), (16, 56, RED),
             (44, 57, GOLD), (25, 63, RED), (35, 66, BLUE), (12, 70, GOLD), (47, 70, RED), (30, 38, RED)]
    for (bx, by, col) in balls:
        if S.get(bx + 1, by + 1) not in NEEDLE and S.get(bx + 1, by + 1) not in SNOW: continue
        for dx, dy, k in ((1, 0, 1), (0, 1, 1), (1, 1, 2), (2, 1, 1), (1, 2, 0), (0, 2, 0), (2, 2, 0), (2, 0, 1), (0, 0, 1)):
            S.set(bx + dx, by + dy, col[k])
        S.set(bx + 1, by, col[3]); S.set(bx, by + 1, col[3]) if False else None
        S.set(bx + 1, by - 1, GOLD[1])                    # gancho
    # luzes: pontinhos ao longo das bordas das saias e algumas soltas
    n = 0
    for t, (y0, y1, hw) in enumerate(tiers):
        for x in range(cx - hw + 2, cx + hw - 1, 3):
            y = y1 - 1 - (1 if (x // 3) % 2 else 0)
            if S.get(x, y) in NEEDLE or S.get(x, y) in SNOW:
                S.set(x, y, LIGHTS[(n + frame * 3) % 5]); n += 1
        for x in range(cx - hw // 2, cx + hw // 2 + 1, 5):
            y = (y0 + y1) // 2 + (2 if (x // 5) % 2 else -1)
            if S.get(x, y) in NEEDLE:
                S.set(x, y, LIGHTS[(n + frame * 3) % 5]); n += 1
    # presentes ao pé (sobre um monte de neve)
    S.ell(cx, 84, 26, 5, lambda x, y, nx, ny, d: SNOW[2] if ny < -.3 and nx < .3 else SNOW[1] if d < .7 else SNOW[0])
    def box(x0, y0, w, h, col, rib):
        top = 3
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                c = col[2] if y < y0 + top else (col[1] if x < x0 + w - 2 else col[0])
                S.set(x, y, c)
        rx = x0 + w // 2
        for y in range(y0, y0 + h): S.set(rx, y, rib[2] if y < y0 + top else rib[1])
        for x in range(x0, x0 + w): S.set(x, y0 + 1, rib[2])
        S.set(rx - 1, y0 - 1, rib[2]); S.set(rx + 1, y0 - 1, rib[2]); S.set(rx - 2, y0 - 1, rib[1]); S.set(rx + 2, y0 - 1, rib[1])
        S.set(rx, y0 - 1, rib[3])
    box(9, 79, 9, 8, RED, GOLD)
    box(42, 80, 9, 7, GRN, RED)
    box(17, 82, 8, 7, BLUE, [WHITE, SNOW[1], WHITE, WHITE])
    box(35, 83, 8, 6, GOLD, RED)
    box(25, 85, 10, 6, RED, [WHITE, SNOW[1], WHITE, WHITE])
    S.outline()
    star(S, cx, 5, big=True)


# ---------------------------------------------------------------- boneco de neve
def snowman(v):
    S = Spr(180 + v * 18, 0, 18, 26)
    shade = lambda x, y, nx, ny, d: SNOW[2] if (nx * -.6 + ny * -.8) > .35 else SNOW[1] if (nx * -.6 + ny * -.8) > -.45 else SNOW[0]
    S.ell(9, 20, 6.5, 5.5, shade)
    S.ell(9, 13, 5, 4.2, shade)
    S.ell(9, 7.5, 3.8, 3.6, shade)
    # olhos, nariz de cenoura, botões
    S.set(8, 7, COAL); S.set(10, 7, COAL)
    S.set(9, 8, CARROT[1]); S.set(10, 8, CARROT[0]); S.set(11, 9, CARROT[0])
    for y in (12, 15, 19): S.set(9, y, COAL)
    # cachecol
    sc = RED if v == 0 else GRN
    for x in range(6, 13): S.set(x, 10, sc[2] if x < 10 else sc[1])
    S.set(11, 11, sc[1]); S.set(11, 12, sc[2]); S.set(12, 12, sc[0])
    # braços de galho
    for i, (x, y) in enumerate(((3, 12), (2, 11), (1, 10), (2, 9))): S.set(x, y, TRUNK[1])
    for (x, y) in ((14, 12), (15, 11), (16, 10), (16, 9)): S.set(x, y, TRUNK[1])
    if v == 0:      # cartola
        S.rect(6, 4, 12, 4, IRON[1]); S.rect(7, 0, 11, 3, IRON[1]); S.rect(7, 3, 11, 3, RED[2])
        S.set(7, 0, IRON[2]); S.set(8, 0, IRON[2])
    else:           # gorro de lã com pompom
        S.rect(6, 4, 12, 4, WHITE)
        S.ell(9, 3, 3.2, 2.2, lambda x, y, nx, ny, d: GRN[2] if nx < 0 else GRN[1])
        S.set(9, 0, WHITE); S.set(10, 0, SNOW[1]); S.set(9, 1, WHITE)
    S.outline()


# ---------------------------------------------------------------- bengala
def cane(v):
    S = Spr(216 + v * 12, 0, 12, 34)
    # gancho: meio anel (raio 2..4.3) em volta de (7, 6.5), perna direita curta; haste x 3..5
    body = set()
    for y in range(0, 34):
        for x in range(0, 12):
            r = math.hypot(x + .5 - 7, y + .5 - 6.5)
            if y + .5 <= 6.5 and 1.9 <= r <= 4.4: body.add((x, y))
            if 9 <= x <= 10 and 6 <= y <= 9: body.add((x, y))
            if 3 <= x <= 5 and 6 <= y <= 30: body.add((x, y))
    for (x, y) in body:
        stripe = ((x + y) // 2) % 2
        lit = (x <= 3) or (y <= 3 and x <= 7)
        c = (RED[2] if lit else RED[1]) if stripe else (WHITE if lit else SNOW[1])
        if x == 5 and y > 6: c = RED[0] if stripe else SNOW[0]
        S.set(x, y, c)
    for x in range(1, 8): S.set(x, 31, SNOW[1]); S.set(x, 32, SNOW[0])
    for x in range(2, 7): S.set(x, 30, SNOW[2])
    S.outline()
    if v == 1:  # espelha
        tmp = [[S.get(x, y) for x in range(12)] for y in range(34)]
        for y in range(34):
            for x in range(12): S.set(x, y, tmp[y][11 - x])


# ---------------------------------------------------------------- poste
def lamp():
    S = Spr(240, 0, 12, 40)
    for y in range(12, 38):
        for x in (5, 6): S.set(x, y, IRON[2] if x == 5 else IRON[1])
    S.rect(3, 37, 8, 38, IRON[1]); S.rect(4, 36, 7, 36, IRON[2])
    # lanterna
    S.rect(3, 5, 8, 11, GLASS[2])
    S.rect(4, 6, 7, 10, GLASS[3]); S.set(7, 10, GLASS[1]); S.set(4, 10, GLASS[2])
    for y in range(5, 12): S.set(3, y, IRON[1]); S.set(8, y, IRON[1])
    S.rect(2, 4, 9, 4, IRON[2]); S.rect(3, 3, 8, 3, IRON[1]); S.rect(4, 2, 7, 2, IRON[1])
    S.rect(2, 12, 9, 12, IRON[1])
    # neve no telhadinho
    S.rect(3, 1, 8, 1, SNOW[2]); S.set(2, 2, SNOW[1]); S.set(9, 2, SNOW[1]); S.set(9, 3, SNOW[0])
    # guirlanda no poste com laço
    S.ell(5.5, 19, 3.4, 3.0, lambda x, y, nx, ny, d: (HOLLY[2] if ny < 0 else HOLLY[1]) if d > .25 else None)
    S.set(4, 17, RED[2]); S.set(7, 20, RED[2]); S.set(3, 20, RED[2])
    S.set(5, 22, RED[2]); S.set(6, 22, RED[2]); S.set(4, 23, RED[1]); S.set(7, 23, RED[1])
    S.outline()


# ---------------------------------------------------------------- pedra, azevinho, estampas
def rock(v):
    S = Spr(v * 22, 44, 22, 17)
    for y in range(2, 16):
        for x in range(1, 21):
            nx, ny = (x - 10.5) / 9.5, (y - 9.5) / 7
            if nx * nx + ny * ny + (hsh(x, y, 61) - .5) * .08 > 1: continue
            lit = -nx * .55 - ny * .85 + (hsh(x, y, 62) - .5) * .25
            c = ROCK[2 if lit > .4 else 1 if lit > -.15 else 0]
            # capa de neve na metade de cima, franja irregular
            if y < 8 + (hsh(x, 0, 63) - .5) * 3 - nx * 1.2:
                c = SNOW[2] if lit > .3 else SNOW[1] if lit > -.3 else SNOW[0]
            S.set(x, y, c)
    for x, y in ((6, 4), (7, 4), (6, 5)): S.set(x, y, WHITE)
    if v == 1:
        for x, y in ((10, 8), (10, 9), (11, 10), (10, 11), (12, 11), (13, 12), (8, 12), (7, 13)): S.set(x, y, EDGE)
    S.outline()


def holly(v):
    """Touceira de capim com geada e bagas vermelhas de inverno (2 quadros de vento). Leve: o capim
    comum vem em manchas grandes, então nada de moita fechada."""
    S = Spr(44 + v * 20, 44, 20, 17)
    blades = 11; sway = 1.2 if v else 0
    G3 = [rgb('#1d4a3a'), rgb('#3f7a62'), rgb('#9fc8c0')]
    for pas in range(2):
        for b in range(pas, blades, 2):
            t = b / (blades - 1)
            x0 = 3 + t * 13 + (hsh(b, 7, 52) - .5) * 2
            hgt = 6 + int(hsh(b, 3, 51) * 5) + (3 if abs(t - .5) < .25 else 0)
            lean = (t - .5) * 7 + sway * (.6 + hsh(b, 1, 53))
            for i in range(hgt + 1):
                k = i / hgt
                x = round(x0 + lean * k * k); y = 16 - i
                c = G3[2] if k > .72 else G3[1] if k > .25 else G3[0]
                if pas == 0 and k <= .72: c = G3[0]
                S.set(x, y, c)
                if i < hgt * .45: S.set(x + 1, y, G3[0])
                if i == hgt: S.set(x, y - 1, WHITE if b % 2 else SNOW[1])
    # raminho de bagas no meio
    sx = 9 + (1 if v else 0)
    for (x, y, c) in ((sx, 8, RED[2]), (sx + 1, 8, RED[1]), (sx, 9, RED[1]), (sx - 2, 10, RED[2]), (sx - 2, 11, RED[1])):
        S.set(x, y, c)
    S.set(sx, 8, RED[3])
    for x in range(2, 18):
        if hsh(x, 0, 57) > .35: S.set(x, 16, SNOW[1]); S.set(x, 15, SNOW[2] if hsh(x, 1, 58) > .6 else SNOW[1])
    S.outline(rgb('#0b1f18'))


def stamp(v):
    S = Spr(84 + v * 8, 44, 8, 8)
    if v == 0:      # geada (cruz) com toque dourado
        for d in (1, 2):
            for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)): S.set(3 + dx, 3 + dy, WHITE if d == 1 else rgb('#cfe6ff', 170))
        S.set(3, 3, WHITE); S.set(6, 6, rgb('#ffe9a0', 140))
    elif v == 1:    # pegadas
        for (ox, oy) in ((1, 1), (4, 4)):
            for x, y in ((0, 0), (1, 0), (0, 1), (1, 1), (0, 2), (1, 2)): S.set(ox + x, oy + y, rgb('#3e5276', 160))
    elif v == 2:    # raminho de azevinho caído
        for x, y in ((1, 4), (2, 3), (3, 3), (4, 4), (5, 4), (2, 5), (3, 5)): S.set(x, y, HOLLY[2])
        for x, y in ((4, 5), (5, 6), (6, 5)): S.set(x, y, HOLLY[1])
        S.set(4, 2, RED[2]); S.set(5, 2, RED[2]); S.set(4, 1, RED[3])
    else:           # rachadura de gelo
        for x, y in ((0, 4), (1, 4), (2, 3), (3, 3), (4, 4), (5, 4), (6, 5), (7, 5), (3, 2), (3, 1), (4, 5), (4, 6)):
            S.set(x, y, rgb('#2f4f80', 200))
        for x, y in ((2, 4), (5, 5)): S.set(x, y, rgb('#e6f4ff', 200))


# ---------------------------------------------------------------- presentes, trenó
def gift_box(S, x0, y0, w, h, col, rib, top=4):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            if y < y0 + top: c = col[3] if (y == y0 and x < x0 + w - 2) else col[2]
            else: c = col[1] if x < x0 + w - 3 else col[0]
            S.set(x, y, c)
    rx = x0 + w // 2
    for y in range(y0, y0 + h): S.set(rx, y, rib[2] if y < y0 + top else rib[1])
    for x in range(x0, x0 + w): S.set(x, y0 + top // 2, rib[2])
    # laço
    for (dx, dy, k) in ((-1, -1, 2), (-2, -2, 2), (-3, -1, 1), (-2, -1, 1), (1, -1, 2), (2, -2, 2), (3, -1, 1), (2, -1, 1), (0, -1, 3)):
        S.set(rx + dx, y0 + dy, rib[k])


def gift(v):
    S = Spr(120 + v * 16, 44, 16, 16)
    gift_box(S, 2, 4, 12, 11, RED if v == 0 else GRN, GOLD if v == 0 else [WHITE, SNOW[1], WHITE, WHITE])
    for x in range(2, 14): S.set(x, 4, SNOW[2] if hsh(x, 3, 90) > .3 else S.get(x, 4))
    S.outline()


def gift_pile():
    S = Spr(152, 44, 24, 16)
    gift_box(S, 1, 7, 10, 8, GRN, RED, 3)
    gift_box(S, 12, 6, 11, 9, BLUE, GOLD, 3)
    gift_box(S, 6, 2, 9, 6, RED, [WHITE, SNOW[1], WHITE, WHITE], 3)
    S.outline()


def sled():
    S = Spr(176, 44, 30, 18)
    # saco de presentes
    S.ell(17, 7, 7, 5.5, lambda x, y, nx, ny, d: WOOD[3] if nx * -.6 + ny * -.8 > .3 else WOOD[2] if d < .75 else WOOD[1])
    S.set(17, 2, GOLD[2]); S.set(16, 1, GOLD[2]); S.set(18, 1, GOLD[2])
    gift_box(S, 8, 4, 7, 6, RED, GOLD, 2)
    # corpo do trenó (vermelho) com friso dourado
    for y in range(10, 14):
        for x in range(4, 26):
            c = RED[2] if y == 10 else RED[1] if x < 23 else RED[0]
            S.set(x, y, c)
    for x in range(4, 26): S.set(x, 12, GOLD[2] if x % 3 else GOLD[1])
    S.rect(2, 8, 4, 13, RED[1]); S.set(2, 8, RED[2]); S.set(3, 8, RED[3])
    # patins dourados curvos
    for x in range(3, 28): S.set(x, 16, GOLD[1])
    S.set(28, 15, GOLD[1]); S.set(29, 14, GOLD[2]); S.set(28, 13, GOLD[2])
    for x in (7, 15, 22): S.set(x, 14, GOLD[0]); S.set(x, 15, GOLD[0])
    S.outline()


# ---------------------------------------------------------------- casinha
def house(v):
    S = Spr(120 + v * 52, 64, 52, 50)
    wall = WOOD if v == 0 else STONE
    trim = RED if v == 0 else GRN
    # fachada (y 30..47), x 4..47
    for y in range(29, 48):
        for x in range(4, 48):
            if v == 0:      # tábuas horizontais
                c = wall[2] if (y - 29) % 4 else wall[1]
                if x in (4, 47): c = wall[0]
            else:           # pedra em fiadas
                row = (y - 29) // 3
                c = wall[2] if ((x + row * 3) % 7) and (y - 29) % 3 else wall[1]
                if hsh(x // 7, row, 91) > .8 and (y - 29) % 3: c = wall[3]
                if x in (4, 47): c = wall[0]
            S.set(x, y, c)
    for x in range(4, 48): S.set(x, 47, wall[0])
    # telhado de duas águas (cumeeira horizontal em y=12): água de trás curta e mais escura,
    # água da frente longa e clara, fiadas de telha aparecendo sob a neve e beiral recortado.
    tile = trim
    for y in range(3, 31):
        k = (y - 3) / 27
        x0 = int(7 - 5 * k); x1 = int(44 + 5 * k)
        for x in range(x0, x1 + 1):
            n = (hsh(x, y, 92) - .5) * .3
            if y < 12:                                   # água de trás
                c = SNOW[1] if (x - x0) / max(1, x1 - x0) + n < .55 else SNOW[0]
            else:                                        # água da frente
                lit = -(x - 25.5) / 24 * .45 + n
                c = SNOW[2] if lit > -.05 else SNOW[1]
                if (y - 12) % 5 == 4 and hsh(x // 3, y, 96) > .45: c = SNOW[0] if hsh(x, y, 97) > .5 else tile[1]
            if x in (x0, x1): c = tile[0] if y > 12 else SNOW[0]
            S.set(x, y, c)
    for x in range(8, 44): S.set(x, 12, WHITE); S.set(x, 11, SNOW[0])
    for x in range(8, 44): S.set(x, 3, SNOW[0])
    # beiral: telhas na borda e neve pendendo em ondas
    for x in range(2, 50):
        S.set(x, 30, tile[1] if x % 2 else tile[2]); S.set(x, 31, tile[0])
        if 3 < x < 48 and hsh(x // 3, 0, 98) > .45:
            S.set(x, 30, SNOW[1]); S.set(x, 31, SNOW[0])
    # sincelos sob o beiral
    for x in range(5, 47, 3):
        L = 1 + int(hsh(x, 32, 95) * 3)
        for i in range(L): S.set(x, 32 + i, BLUE[3] if i == 0 else SNOW[1])
    # chaminé
    S.rect(36, 0, 41, 8, STONE[2] if v == 0 else WOOD[2]); S.rect(36, 0, 41, 1, SNOW[2])
    for y in range(2, 9): S.set(41, y, STONE[1] if v == 0 else WOOD[1])
    # luzinhas no beiral (fio + bulbos)
    for i, x in enumerate(range(5, 47, 4)):
        S.set(x, 33 + (i % 2), LIGHTS[i % 5])
    # porta com guirlanda
    S.rect(22, 36, 29, 47, WOOD[1] if v == 1 else trim[1])
    S.rect(23, 37, 28, 46, WOOD[2] if v == 1 else trim[2])
    for y in range(37, 47): S.set(25, y, WOOD[0] if v == 1 else trim[0])
    S.set(27, 42, GOLD[2])
    S.ell(25.5, 39.5, 2.6, 2.4, lambda x, y, nx, ny, d: (HOLLY[2] if ny < 0 else HOLLY[1]) if d > .2 else None)
    S.set(25, 42, RED[2]); S.set(26, 42, RED[2])
    S.rect(21, 47, 30, 47, STONE[3])
    # janelas acesas (cruz de caixilho), uma de cada lado; v1 tem janela redonda acima da porta
    for wx in (9, 36):
        S.rect(wx - 1, 35, wx + 7, 44, trim[0])
        for y in range(36, 44):
            for x in range(wx, wx + 7):
                k = (y - 36) / 7
                c = GLASS[3] if k < .3 else GLASS[2] if k < .7 else GLASS[1]
                if x == wx + 3 or y == 39: c = trim[1]
                S.set(x, y, c)
        S.rect(wx - 1, 44, wx + 7, 44, SNOW[2])   # neve no peitoril
        S.set(wx + 1, 37, WHITE)
    S.outline()


for i in range(4): pine(i)
for f in range(2): deco_pine(f); giant(f)
for v in range(2): snowman(v); cane(v); rock(v); holly(v); gift(v); house(v)
lamp()
for v in range(4): stamp(v)
gift_pile(); sled()
out = sys.argv[1] if len(sys.argv) > 1 else 'assets/cenario/natal.png'
im.save(out, optimize=True)
print(out, im.size)
