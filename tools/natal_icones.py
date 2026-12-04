"""Ícones pixel art do Natal (fatia 1): bengala de doce (moeda Bastões de Doce).

Gera assets/ui/bastao-doce.png (arte 16x16 ampliada 2x = 32x32, mesmo tamanho
de assets/ui/abobora.png) e uma prévia ampliada em tools/out/natal-icones.png.
Uso: python tools/natal_icones.py
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'ui', 'bastao-doce.png')
PREVIEW = os.path.join(ROOT, 'tools', 'out', 'natal-icones.png')

K = (27, 21, 40, 255)          # contorno (o mesmo K de js/ui/icons.js)
RED = (229, 52, 60, 255)
RED_D = (160, 24, 44, 255)
RED_L = (255, 122, 116, 255)
WHITE = (250, 246, 250, 255)
WHITE_D = (206, 192, 214, 255)
SHINE = (255, 255, 255, 255)

N = 16


# Desenhado à mão (16x16). Listras diagonais "/" contínuas da haste até a ponta do gancho;
# luz vem de cima/esquerda. k contorno · L/R/r vermelho claro/médio/escuro · H/W/w branco.
ART = [
    '......kkkk......',
    '.....kLLHHk.....',
    '....kLRWWRrk....',
    '...kHRRwwRRrk...',
    '...kHWrkkHRrk...',
    '...kLWwkkHWrk...',
    '...kLRwkkLWwk...',
    '...kHRrkkLRwk...',
    '...kHWrk.kkk....',
    '...kLWwk........',
    '...kLRwk........',
    '...kHRrk........',
    '...kHWrk........',
    '...kLWwk........',
    '...kLRwk........',
    '....kkk.........',
]
PAL = {'k': K, 'L': RED_L, 'R': RED, 'r': RED_D, 'H': SHINE, 'W': WHITE, 'w': WHITE_D}


def build():
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for y, row in enumerate(ART):
        for x, ch in enumerate(row):
            if ch in PAL:
                im.putpixel((x, y), PAL[ch])
    return im


def main():
    art = build()
    big = art.resize((N * 2, N * 2), Image.NEAREST)
    big.save(OUT)
    os.makedirs(os.path.dirname(PREVIEW), exist_ok=True)
    prev = Image.new('RGBA', (N * 16 + 120, N * 16), (30, 34, 54, 255))
    prev.alpha_composite(art.resize((N * 16, N * 16), Image.NEAREST))
    prev.alpha_composite(big, (N * 16 + 20, 20))
    prev.alpha_composite(art.resize((20, 20), Image.NEAREST), (N * 16 + 20, 80))
    prev.save(PREVIEW)
    print('ok', OUT, PREVIEW)


if __name__ == '__main__':
    main()
