#!/usr/bin/env python3
"""Gera assets/cenario/tundra-aurora.png: atlas único do cenário do evento
Charmander vs Suicune ("Tundra da Aurora"). Pixel art desenhada por código, determinista.
Mesmo layout do atlas da Lua Nova (tools/make_moon_atlas.py), para js/world/aurora-tundra.js:
  pinheiros 4× 30×40  em y=0,  x = 0,30,60,90       (pinheiro nevado, 4 silhuetas)
  gelo      2× 22×17  em y=40, x = 0,22             (menir de gelo inteiro / rachado)
  capim     2× 20×17  em y=40, x = 44,64            (capim com geada, 2 quadros)
  estampas  3×  8×8   em y=40, x = 84,92,100        (cintilação, pegadas, rachadura de gelo)
Paleta: opção A de tools/cenario-tundra-preview.html.

  python3 tools/make_tundra_atlas.py [saida.png]
"""
import math, random, sys
from PIL import Image

W, H = 128, 64
im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
px = im.load()


def rgb(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


NEEDLE = [rgb(c) for c in ('#163640', '#1f4752', '#2f6268', '#4b8084')]
SNOW = [rgb(c) for c in ('#9fb8da', '#cfe1f7', '#f4f9ff')]
TRUNK = [rgb('#2a2438'), rgb('#40364e')]
ICE = [rgb(c) for c in ('#3f6fae', '#6f9ad0', '#a8ccf0', '#e6f4ff')]
GRASS = [rgb('#3e7684'), rgb('#6ea8b4'), rgb('#bfe2ea')]
EDGE = rgb('#0e1830')
WHITE = rgb('#ffffff'); MINT = rgb('#9ff5d6'); VIOLET = rgb('#c4a8ff'); CYAN = rgb('#8fe8ff')


def hsh(x, y, s):
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


class Spr:
    def __init__(s, ox, oy, w, h): s.ox, s.oy, s.w, s.h = ox, oy, w, h

    def set(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h: px[s.ox + x, s.oy + y] = c

    def get(s, x, y):
        if 0 <= x < s.w and 0 <= y < s.h: return px[s.ox + x, s.oy + y]
        return (0, 0, 0, 0)

    def outline(s, col):
        add = []
        for y in range(s.h):
            for x in range(s.w):
                if s.get(x, y)[3] == 0 and any(s.get(x + dx, y + dy)[3] > 0 and s.get(x + dx, y + dy) != col
                                               for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    add.append((x, y))
        for x, y in add: s.set(x, y, col)


def pine(i):
    """Pinheiro em camadas (saias triangulares) com neve no topo de cada camada."""
    S = Spr(i * 30, 0, 30, 40)
    cx = 15 + [0, -1, 1, 0][i]
    tiers = [  # (y do topo, y da base, meia-largura na base)
        [(2, 13, 6), (9, 22, 9), (17, 31, 12)],
        [(3, 12, 5), (8, 19, 8), (14, 26, 10), (21, 32, 12)],
        [(4, 16, 7), (12, 27, 11), (20, 32, 13)],
        [(1, 11, 5), (7, 18, 7), (13, 24, 9), (19, 31, 11)],
    ][i]
    for y in range(30, 38):
        for x in range(cx - 2, cx + 2): S.set(x, y, TRUNK[0 if x in (cx - 2, cx + 1) else 1])
    for x, y in ((cx - 3, 37), (cx + 2, 37)): S.set(x, y, TRUNK[0])
    for t, (y0, y1, hw) in enumerate(tiers):
        for y in range(y0, y1 + 1):
            k = (y - y0) / max(1, y1 - y0)
            half = 1 + hw * k + (hsh(y, t, 7 + i) - .5) * 1.2
            for x in range(int(cx - half), int(cx + half) + 1):
                dx = (x - cx) / max(1, half)
                lit = -dx * .6 - k * .5 + (hsh(x, y, 11 + i) - .5) * .3
                c = NEEDLE[3 if lit > .45 else 2 if lit > 0 else 1 if lit > -.5 else 0]
                # neve: faixa de cima de cada camada, mais grossa no lado iluminado, com franja irregular
                snowline = y0 + 1 + (y1 - y0) * (.32 + .18 * dx * -1) + (hsh(x, t, 21 + i) - .5) * 2.5
                if y <= snowline:
                    c = SNOW[2] if lit > .2 else SNOW[1] if lit > -.4 else SNOW[0]
                S.set(x, y, c)
            # ponta da saia caída com neve (pixel de neve pendurado na borda)
        for x in (int(cx - hw) + 1, int(cx + hw) - 1):
            if hsh(x, t, 31 + i) > .4: S.set(x, y1 + 1, SNOW[0])
    # ponta da copa
    S.set(cx, tiers[0][0] - 1, SNOW[2]); S.set(cx - 1, tiers[0][0], SNOW[1])
    S.outline(EDGE)
    # cintilação de geada: 2 pixels brancos nas camadas
    random.seed(70 + i)
    for _ in range(2):
        t = random.choice(tiers)
        x = cx + random.randint(-t[2] // 2, t[2] // 2); y = (t[0] + t[1]) // 2
        if S.get(x, y)[3]: S.set(x, y, WHITE)


def ice(v):
    """Menir de gelo: 3 cristais, o do meio mais alto; v=1 rachado."""
    S = Spr(v * 22, 40, 22, 17)
    shards = [(11, 1, 4.2), (6, 6, 3.0), (16, 5, 3.2)]  # (cx, topo, meia-largura na base)
    for (cx, top, hw) in shards:
        for y in range(top, 16):
            k = (y - top) / (15 - top)
            half = .6 + hw * min(1, k * 1.6)
            for x in range(int(cx - half), int(cx + half) + 1):
                dx = (x - cx) / max(.6, half)
                if dx < -.15: c = ICE[2]            # face iluminada
                elif dx < .35: c = ICE[1]
                else: c = ICE[0]
                if y == top or (abs(dx) < .2 and y < top + 3): c = ICE[3]
                S.set(x, y, c)
    for x in range(3, 20):  # base de neve
        if S.get(x, 15)[3] or S.get(x, 14)[3]: S.set(x, 15, SNOW[1]); S.set(x, 16, SNOW[0])
    # brilho interno (aresta clara)
    for y in range(3, 12): S.set(10, y, ICE[3] if y % 3 else WHITE)
    if v == 1:
        for x, y in ((11, 4), (12, 5), (11, 6), (12, 7), (13, 8), (12, 9), (10, 9), (9, 10), (7, 9), (6, 10)):
            S.set(x, y, EDGE)
        for x, y in ((12, 6), (11, 9)): S.set(x, y, CYAN)
    S.outline(EDGE)


def grass(v):
    S = Spr(44 + v * 20, 40, 20, 17)
    blades = 11; sway = 1.2 if v else 0
    for pas in range(2):
        for b in range(pas, blades, 2):
            t = b / (blades - 1)
            x0 = 3 + t * 13 + (hsh(b, 7, 52) - .5) * 2
            hgt = 7 + int(hsh(b, 3, 51) * 5) + (3 if abs(t - .5) < .25 else 0)
            lean = (t - .5) * 7 + sway * (.6 + hsh(b, 1, 53))
            for i in range(hgt + 1):
                k = i / hgt
                x = round(x0 + lean * k * k); y = 16 - i
                c = GRASS[2] if k > .7 else GRASS[1] if k > .25 else GRASS[0]
                if pas == 0 and k <= .7: c = GRASS[0]
                S.set(x, y, c)
                if i < hgt * .45: S.set(x + 1, y, GRASS[0])
                if i == hgt: S.set(x, y - 1, WHITE if b % 2 else SNOW[1])   # geada na ponta
    for x in range(2, 18):  # monte de neve na base
        if hsh(x, 0, 57) > .35: S.set(x, 16, SNOW[1]); S.set(x, 15, SNOW[2] if hsh(x, 1, 58) > .6 else SNOW[1])
    S.outline(rgb('#13283e'))


def stamp(v):
    S = Spr(84 + v * 8, 40, 8, 8)
    if v == 0:      # cintilação de geada (cruz) com toque de aurora
        for d in (1, 2):
            for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)): S.set(3 + dx, 3 + dy, WHITE if d == 1 else rgb('#bff4ff', 170))
        S.set(3, 3, WHITE); S.set(6, 6, rgb('#9ff5d6', 150)); S.set(0, 6, rgb('#c4a8ff', 130))
    elif v == 1:    # pegadas na neve (2 marcas)
        for (ox, oy) in ((1, 1), (4, 4)):
            for x, y in ((0, 0), (1, 0), (0, 1), (1, 1), (0, 2), (1, 2)): S.set(ox + x, oy + y, rgb('#3e5a86', 170))
            S.set(ox, oy - 1 if oy else oy, rgb('#3e5a86', 120))
    else:           # rachadura de gelo
        for x, y in ((0, 4), (1, 4), (2, 3), (3, 3), (4, 4), (5, 4), (6, 5), (7, 5), (3, 2), (3, 1), (4, 5), (4, 6)):
            S.set(x, y, rgb('#2f4f80', 200))
        for x, y in ((2, 4), (5, 5)): S.set(x, y, rgb('#e6f4ff', 200))


for i in range(4): pine(i)
for v in range(2): ice(v); grass(v)
for v in range(3): stamp(v)
out = sys.argv[1] if len(sys.argv) > 1 else 'assets/cenario/tundra-aurora.png'
im.save(out, optimize=True)
print(out, im.size)
