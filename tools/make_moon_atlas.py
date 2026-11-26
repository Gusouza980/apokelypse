#!/usr/bin/env python3
"""Gera assets/cenario/lua-nova.png: atlas único (≤512×512) do cenário do evento
Koffing vs Cresselia ("Vale da Lua Nova"). Pixel art desenhada por código, determinista.
Layout (x, y, w, h) — tem de bater com js/world/moon-valley.js:
  árvores  4× 30×40  em y=0,  x = 0,30,60,90
  rochas   2× 22×17  em y=40, x = 0,22          (menir inteiro / rachado)
  capim    2× 20×17  em y=40, x = 44,64         (2 quadros de balanço)
  lírios   3×  8×8   em y=40, x = 84,92,100     (estampas de chão)
"""
import math, random, sys
from PIL import Image

W, H = 128, 64
im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
px = im.load()

def rgb(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

LEAF = [rgb(c) for c in ('#4a4a92', '#6a68b8', '#9a96e0', '#c9f2e2')]
TRUNK = [rgb('#2f2a55'), rgb('#4a4380')]
ROCK = [rgb('#6f7cac'), rgb('#94a2d0'), rgb('#c4d0f2')]
GRASS = [rgb('#3f9b86'), rgb('#6fd0b0'), rgb('#b6f6dc')]
EDGE = rgb('#141638')
MINT = rgb('#9ff3d2'); PINK = rgb('#ffb3e1'); WHITE = rgb('#ffffff'); GLOW = rgb('#7fe6ff')
DARK = rgb('#3a3c6e')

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
                if s.get(x, y)[3] == 0:
                    if any(s.get(x + dx, y + dy)[3] > 0 and s.get(x + dx, y + dy) != col for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))):
                        add.append((x, y))
        for x, y in add: s.set(x, y, col)

def tree(i):
    S = Spr(i * 30, 0, 30, 40)
    blobs = [
        [(15, 18, 10), (8, 22, 6), (21, 22, 6), (15, 10, 7)],
        [(15, 14, 8), (15, 23, 7), (15, 7, 5)],
        [(8, 18, 7), (21, 18, 7), (15, 14, 9), (15, 21, 7)],
        [(12, 16, 9), (20, 20, 6), (17, 9, 6), (7, 23, 5)],
    ][i]
    # tronco
    for y in range(27, 38):
        for x in range(13, 18): S.set(x, y, TRUNK[0 if x in (13, 17) else 1])
    for x, y in ((12, 37), (18, 37), (11, 38), (19, 38)): S.set(x, y, TRUNK[0])
    low = {}
    for y in range(1, 33):
        for x in range(1, 29):
            for (cx, cy, r) in blobs:
                dx, dy = x - cx, y - cy
                d = math.hypot(dx, dy) + (hsh(x, y, 3 + i) - .5) * 1.4
                if d <= r:
                    lit = -dx / r * .55 - dy / r * .8 + (hsh(x, y, 9 + i) - .5) * .35
                    k = 3 if lit > .62 else 2 if lit > .12 else 1 if lit > -.38 else 0
                    S.set(x, y, LEAF[k]); low[x] = max(low.get(x, 0), y)
                    break
    S.outline(EDGE)
    # cápsulas luminosas penduradas (mesma pegada: ficam dentro da caixa 30×40)
    cols = sorted(low)
    random.seed(40 + i)
    for x in random.sample(cols[3:-3], 3):
        y0 = max(4, low[x] - 5)          # dentro da copa, perto da borda de baixo: lê bem em 2×
        c = MINT if (x + i) % 2 else PINK
        S.set(x, y0 - 1, EDGE)
        for yy in (y0, y0 + 1): S.set(x, yy, c); S.set(x + 1, yy, c)
        S.set(x, y0, WHITE); S.set(x - 1, y0 + 1, GLOW); S.set(x + 2, y0, GLOW)

def rock(v):
    S = Spr(v * 22, 40, 22, 17)
    for y in range(2, 16):
        for x in range(1, 21):
            nx, ny = (x - 10.5) / 9.5, (y - 9.5) / 7
            d = nx * nx + ny * ny + (hsh(x, y, 61) - .5) * .08
            if d > 1: continue
            lit = -nx * .55 - ny * .85 + (hsh(x, y, 62) - .5) * .25
            c = ROCK[2 if lit > .4 else 1 if lit > -.15 else 0]
            if y >= 14: c = ROCK[0]
            S.set(x, y, c)
    # meia-lua entalhada
    for y in range(3, 14):
        for x in range(5, 17):
            a = math.hypot(x - 10.5, y - 8.2) <= 4.2
            b = math.hypot(x - 12.2, y - 7.2) <= 3.5
            if a and not b: S.set(x, y, DARK)
    if v == 1:
        for x, y in ((9,4),(10,5),(10,6),(11,7),(10,8),(12,8),(13,9),(8,9),(7,10)): S.set(x, y, EDGE)
        for x, y in ((9,3),(11,6)): S.set(x, y, MINT)
    S.outline(EDGE)

def grass(v):
    S = Spr(44 + v * 20, 40, 20, 17)
    blades = 11; sway = 1.2 if v else 0
    for pas in range(2):
        for b in range(pas, blades, 2):
            t = b / (blades - 1)
            x0 = 3 + t * 13 + (hsh(b, 7, 52) - .5) * 2
            hgt = 8 + int(hsh(b, 3, 51) * 6) + (3 if abs(t - .5) < .25 else 0)
            lean = (t - .5) * 7 + sway * (.6 + hsh(b, 1, 53))
            for i in range(hgt + 1):
                k = i / hgt
                x = round(x0 + lean * k * k); y = 16 - i
                c = GRASS[2] if k > .78 else GRASS[1] if k > .25 else GRASS[0]
                if pas == 0 and k <= .78: c = GRASS[0]
                S.set(x, y, c)
                if i < hgt * .45: S.set(x + 1, y, GRASS[0])
                if i == hgt and b % 3 == 0: S.set(x, y - 1, WHITE)   # ponta brilhante
    S.outline(rgb('#16304a'))

def lily(v):
    S = Spr(84 + v * 8, 40, 8, 8)
    cx = cy = 3.5
    for k in range(5 + v % 2):
        a = k / (5 + v % 2) * 6.283 + v
        for r in (1, 2):
            S.set(round(cx + math.cos(a) * r), round(cy + math.sin(a) * r), WHITE if r == 2 else rgb('#d2b8ff'))
    S.set(3, 3, MINT); S.set(4, 4, MINT)
    for x, y in ((0, 3), (7, 4), (3, 0), (4, 7)): S.set(x, y, rgb('#7fe6ff', 110))

for i in range(4): tree(i)
for v in range(2): rock(v); grass(v)
for v in range(3): lily(v)
out = sys.argv[1] if len(sys.argv) > 1 else 'assets/cenario/lua-nova.png'
im.save(out, optimize=True)
print(out, im.size)
