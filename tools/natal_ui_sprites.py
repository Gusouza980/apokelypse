"""Pixel art da interface de Natal (fatia 2A): enfeites do tema `season-natal`.

Gera em assets/ui/:
  azevinho.png     ramo de azevinho (2 folhas + 3 bagas) para os cantos dos painéis (arte 1x)
  gorro-natal.png  gorro de Papai Noel sobre a Pokébola do logo (arte ampliada 8x: o logo
                   não é pixel art e é reduzido com suavização, então o gorro já vai grande)
  floco.png        floco de neve 9x9 (aba e cartaz do gacha)
  neve.png         ladrilho 96x96 de flocos para a neve que cai no menu/login (repete)
  neve-borda.png   ladrilho 24x6 de neve acumulada na borda de cima dos painéis (repete em x)
  luzes.png        ladrilho 24x10 de pisca-pisca (fio + 3 lâmpadas) para repetir na horizontal
e uma prévia ampliada em tools/out/natal-ui-sprites.png.
Uso: python tools/natal_ui_sprites.py
"""
import math
import os
import random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UI = os.path.join(ROOT, 'assets', 'ui')
PREVIEW = os.path.join(ROOT, 'tools', 'out', 'natal-ui-sprites.png')

K = (27, 21, 40, 255)            # contorno (o mesmo K de js/ui/icons.js e natal_icones.py)
G_D = (18, 92, 52, 255)          # verde-pinheiro escuro
G_M = (40, 150, 78, 255)         # verde médio
G_L = (110, 214, 120, 255)       # verde claro (luz)
R_M = (229, 52, 60, 255)         # vermelho-natal
R_D = (150, 20, 36, 255)
R_L = (255, 130, 122, 255)
W = (250, 248, 252, 255)
W_D = (200, 212, 232, 255)
H = (255, 255, 255, 255)
GOLD = (255, 210, 63, 255)
GOLD_D = (196, 130, 20, 255)
ICE = (127, 224, 255, 255)


def outline(im, color=K):
    """Contorno de 1 px (vizinhança 4) em volta de tudo que for opaco."""
    w, h = im.size
    px = im.load()
    solid = [[px[x, y][3] > 0 for x in range(w)] for y in range(h)]
    for y in range(h):
        for x in range(w):
            if solid[y][x]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and solid[ny][nx]:
                    px[x, y] = color
                    break
    return im


BERRY = ['hRR', 'RRr', 'Rrr']


def holly():
    """Ramo 30x19: duas folhas a 45° abrindo em V, três bagas no meio, embaixo.

    A folha é traçada em coordenadas diagonais (s = x+y ao longo, d = x-y de lado), o que
    dá bordas em escada limpas. Três espinhos de cada lado; duas cores (luz em cima,
    sombra embaixo da nervura) e um fio claro na borda de cima. Contorno automático.
    """
    w, h = 30, 19
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = im.load()
    pal = {'R': R_M, 'r': R_D, 'h': H}
    ox = oy = 2
    s0, s1 = 1, 21                              # ponta (alto-esquerda) .. talo
    for y in range(h):
        for x in range(15):
            lx, ly = x - ox, y - oy
            s, d = lx + ly, lx - ly
            if not (s0 <= s <= s1):
                continue
            t = (s - s0) / (s1 - s0)
            half = 2.9 * math.sin(math.pi * min(1.0, t * 1.1)) ** 0.7
            if 0.15 < t < 0.85:                  # espinhos (+) e recortes (-) entre eles
                k = min(abs(s - sp) for sp in (5, 9, 13, 17))
                half += {0: 2.1, 1: 0.6, 2: -1.0}.get(k, 0)
            if t > 0.88:
                half = 0.4                       # talo fino
            if abs(d) > half:
                continue
            if d > 0:
                c = G_L if d >= half - 1 else G_M
            else:
                c = G_D
            px[x, y] = c
            px[w - 1 - x, y] = c                 # direita (espelho)
    berries = ((11, 14), (16, 14), (13, 11))
    for bx, by in berries:                            # contorno próprio por cima das folhas
        for y in range(by - 1, by + 4):
            for x in range(bx - 1, bx + 4):
                edge_x = x in (bx - 1, bx + 3)
                edge_y = y in (by - 1, by + 3)
                if edge_x != edge_y:                  # anel sem os cantos: fica redondinho
                    px[x, y] = K
    for bx, by in berries:
        for y, row in enumerate(BERRY):
            for x, ch in enumerate(row):
                px[bx + x, by + y] = pal[ch]
    outline(im)
    return im


def hat():
    """Gorro 26x22 inclinado para a direita, ponta caída com pompom."""
    w, h = 26, 22
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # corpo vermelho (polígono sem anti-aliasing)
    d.polygon([(3, 17), (6, 9), (10, 4), (15, 2), (20, 3), (23, 6), (22, 9), (19, 7), (16, 7), (17, 11), (20, 17)], fill=R_M)
    px = im.load()
    # sombra do lado direito e luz à esquerda
    for y in range(h):
        row = [x for x in range(w) if px[x, y][3] and px[x, y] == R_M]
        if not row:
            continue
        lo, hi = min(row), max(row)
        for x in row:
            if x >= hi - 1 and y > 6:
                px[x, y] = R_D
            elif x <= lo + 1 and 5 < y < 16:
                px[x, y] = R_L
    for x, y in ((19, 7), (20, 8), (21, 8), (16, 8), (16, 9)):
        if px[x, y][3]:
            px[x, y] = R_D
    # faixa de pelúcia branca
    d.rounded_rectangle((1, 15, 22, 20), radius=2, fill=W)
    for x in range(2, 22):
        px[x, 19] = W_D
        if x % 4 == 1:
            px[x, 18] = W_D
    for x in range(3, 20, 5):
        px[x, 16] = H
    # pompom
    for y in range(h):
        for x in range(w):
            if (x - 22.5) ** 2 + (y - 8.5) ** 2 <= 6.5:
                px[x, y] = W_D if (x - 22.5) + (y - 8.5) > 1.2 else W
    px[21, 7] = H
    outline(im)
    return im


def flake():
    art = [
        '....W....',
        '.W..W..W.',
        '..W.W.W..',
        '...WIW...',
        'WWWIHIWWW',
        '...WIW...',
        '..W.W.W..',
        '.W..W..W.',
        '....W....',
    ]
    im = Image.new('RGBA', (9, 9), (0, 0, 0, 0))
    pal = {'W': W, 'I': ICE, 'H': H}
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch in pal:
                im.putpixel((x, y), pal[ch])
    return im


def snow_tile():
    """96x96, repete sem emenda: flocos de 1 px (mais) e de 2x2 (menos), alfas variados."""
    n = 96
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    rnd = random.Random(1225)
    px = im.load()
    for _ in range(26):
        px[rnd.randrange(n), rnd.randrange(n)] = (255, 255, 255, rnd.choice((120, 170, 220)))
    for _ in range(7):
        x, y = rnd.randrange(n), rnd.randrange(n)
        for dx in (0, 1):
            for dy in (0, 1):
                px[(x + dx) % n, (y + dy) % n] = (236, 246, 255, 200 if (dx, dy) != (0, 0) else 240)
    return im


def snow_cap():
    """24x6: neve acumulada sobre a borda de cima de um painel. Repete em x."""
    art = [
        '...hW.........hWW.......',
        '..WWWW......WWWWWW....W.',
        '.WWWWWWW..WWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWW',
        'bWWWWbbWWWWWbWWWWWbbWWWb',
        '.b..b..bb..b.b.bb..b..b.',
    ]
    pal = {'W': W, 'h': H, 'b': W_D}
    im = Image.new('RGBA', (24, 6), (0, 0, 0, 0))
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            if ch in pal:
                im.putpixel((x, y), pal[ch])
    return im


def lights_tile():
    """24x10: fio que ondula e 3 lâmpadas (vermelha, dourada, verde). Repete em x."""
    w, h = 24, 10
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = im.load()
    for x in range(w):
        y = 1 + round(1.2 * (1 - math.cos(2 * math.pi * x / 8)) / 2)
        px[x, y] = G_D
    bulbs = ((4, R_M, R_D, R_L), (12, GOLD, GOLD_D, (255, 244, 176, 255)), (20, G_M, G_D, G_L))
    for bx, c, cd, cl in bulbs:
        px[bx, 3] = (120, 130, 150, 255)          # soquete
        px[bx + 1, 3] = (90, 100, 120, 255)
        for y in range(4, 8):
            for x in (bx, bx + 1):
                px[x, y] = c
        px[bx, 4] = cl
        px[bx + 1, 7] = cd
        px[bx, 8] = cd
        px[bx + 1, 8] = cd
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(im)
    # contorno só nas lâmpadas (o fio fica fino)
    o = out.load()
    for bx, *_ in bulbs:
        for y in range(3, 10):
            for x in range(bx - 1, bx + 3):
                if o[x, y][3] == 0 and any(
                        0 <= x + dx < w and 3 <= y + dy < 9 and bx <= x + dx <= bx + 1 and o[x + dx, y + dy][3]
                        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    o[x, y] = K
    return out


def main():
    os.makedirs(UI, exist_ok=True)
    hol, gor, flo, sno, lig, cap = holly(), hat(), flake(), snow_tile(), lights_tile(), snow_cap()
    hol.save(os.path.join(UI, 'azevinho.png'))
    gor.resize((gor.width * 8, gor.height * 8), Image.NEAREST).save(os.path.join(UI, 'gorro-natal.png'))
    flo.save(os.path.join(UI, 'floco.png'))
    sno.save(os.path.join(UI, 'neve.png'))
    lig.save(os.path.join(UI, 'luzes.png'))
    cap.save(os.path.join(UI, 'neve-borda.png'))

    os.makedirs(os.path.dirname(PREVIEW), exist_ok=True)
    s = 8
    prev = Image.new('RGBA', (640, 260), (14, 24, 52, 255))
    x = 10
    for im in (hol, gor, flo, lig, cap):
        big = im.resize((im.width * s, im.height * s), Image.NEAREST)
        prev.alpha_composite(big, (x, 10))
        x += big.width + 14
    prev.alpha_composite(sno.resize((96, 96), Image.NEAREST), (10, 125))
    strip = Image.new('RGBA', (24 * 8, 10), (0, 0, 0, 0))
    for i in range(8):
        strip.alpha_composite(lig, (i * 24, 0))
    prev.alpha_composite(strip.resize((strip.width * 2, 20), Image.NEAREST), (160, 200))
    prev.save(PREVIEW)
    print('ok', PREVIEW)


if __name__ == '__main__':
    main()
