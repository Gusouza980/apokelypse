#!/usr/bin/env python3
"""Lençol da linha Gastly com as marcas combinadas.

O pano rasga sempre do lado esquerdo do Pokémon (direita da imagem).
Cada marca segue um pixel que já existia: nó na ponta, buraco torto,
alinhavo com intervalo, remendo irregular, fiapo na saída da mão,
dedo sem ponta, ponta do meio cortada num degrau.

Não grava a folha do jogo.
  python3 tools/ghost_lencol_detalhe.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import ghost_halloween_opcoes as base

OUT = Path(__file__).resolve().parents[1] / "tools" / "out"

# Pano sujo do remendo, e a linha. O buraco continua mais escuro que a linha,
# para o ponto não parecer um furo.
PATCH = (164, 122, 88, 255)
PATCH_DK = (116, 82, 58, 255)
THREAD = (48, 36, 40, 255)
# Fiapo: um fio mais claro que a dobra, solto na borda.
FRAY = (236, 228, 208, 255)
RIM = base.SHEET_RIM
LIGHT = base.SHEET_L
MID = base.SHEET_M
HOLE = base.HOLE
# Chama do Gastly. O claro fica no miolo, onde o sprite já era o ponto quente.
FLAME_DK = (112, 12, 16, 255)
FLAME = (210, 36, 24, 255)
FLAME_HOT = (255, 176, 112, 255)
# Fumaça em volta do lençol. A ponta clara segue o tom claro do fio.
SMOKE_L = (255, 132, 80, 255)
SMOKE = (188, 36, 32, 255)
SMOKE_DK = (116, 16, 22, 255)
SMOKE_OF = {
    (183, 151, 223): SMOKE_L,
    (143, 103, 191): SMOKE,
    (87, 47, 159): SMOKE_DK,
}
# Olho são. A pupila continua mais escura e o brilho original vira reflexo.
EYE_DK = (120, 12, 18, 255)
EYE = (204, 28, 28, 255)
EYE_LIT = (240, 64, 48, 255)
EYE_GLINT = (255, 188, 168, 255)


def paint(px, x, y, color):
    r, g, b, a = px[x, y]
    if a == 0:
        raise SystemExit(f"pixel vazio em ({x},{y})")
    px[x, y] = color


def wipe(px, x, y):
    if px[x, y][3] == 0:
        raise SystemExit(f"nada para apagar em ({x},{y})")
    px[x, y] = (0, 0, 0, 0)


def gastly_smoke(fr: Image.Image) -> set[tuple[int, int]]:
    """Toda a nuvem, menos o rosto.

    O rosto é a abertura, os olhos e a boca, mais duas camadas do gás que
    os envolvem. O restante do gás é fumaça. A borda acompanha esse contorno.
    """
    face_src = {(0, 0, 0), (255, 255, 255), (191, 207, 247), (215, 63, 0), (159, 0, 0), (255, 135, 95)}
    gas = set()
    face = set()
    w, h = fr.size
    for y in range(h):
        for x in range(w):
            p = fr.getpixel((x, y))
            if not p[3]:
                continue
            if p[:3] in SMOKE_OF:
                gas.add((x, y))
            elif p[:3] in face_src:
                face.add((x, y))
    # Duas camadas: o pano do rosto, colado na abertura. Não é uma faixa reta.
    cloth = set(face)
    for _ in range(2):
        grown = set(cloth)
        for x, y in cloth:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if n in gas or n in face:
                    grown.add(n)
        cloth = grown
    return gas - cloth


def gastly(fr: Image.Image) -> Image.Image:
    im = base.paint_gastly(fr, "lencol")
    px = im.load()

    # Nó torto. A ponta que ia para a direita some (está dobrada para dentro).
    # O que fica é o aperto, escuro, e um fio solto dois pixels ao lado.
    wipe(px, 25, 0)
    paint(px, 24, 0, THREAD)
    paint(px, 24, 1, LIGHT)
    paint(px, 27, 1, FRAY)

    # O olho da direita da imagem vira um rasgo curto. O miolo do olho
    # volta a ser pano; o rasgo fica na borda e desce um degrau.
    close = [
        (26, 23), (26, 24),
        (27, 22), (27, 23), (27, 24), (27, 25),
        (28, 21), (28, 22), (28, 23), (28, 27),
        (29, 20), (29, 21), (29, 22), (29, 23), (29, 24), (29, 25),
        (30, 19), (30, 20), (30, 21), (30, 22), (30, 23), (30, 24),
        (31, 18), (31, 22), (31, 23),
        (26, 20), (26, 21), (26, 22),
    ]
    for x, y in close:
        paint(px, x, y, LIGHT)
    # Rasgo na borda: dois pixels de largura e um degrau para baixo.
    # O pixel (33, 20) volta a pano para o furo não ficar solto.
    paint(px, 33, 20, MID)
    for x, y in ((31, 19), (32, 19), (31, 20), (32, 20), (31, 21)):
        paint(px, x, y, HOLE)

    # Remendo irregular embaixo, no lado rasgado. Falta um canto de propósito.
    for x, y in ((31, 27), (32, 27), (30, 28), (31, 29)):
        paint(px, x, y, PATCH)
    paint(px, 31, 28, PATCH_DK)
    # Dois pontos, com pano no meio. Um em cima do remendo, outro na lateral.
    paint(px, 31, 26, THREAD)
    paint(px, 29, 28, THREAD)

    # A chama é a boca. Cada tom do sprite vira um tom da chama, no mesmo lugar.
    for x, y in ((19, 26), (22, 26), (22, 28), (27, 26), (27, 28), (30, 26)):
        paint(px, x, y, FLAME_DK)
    for x, y in (
        (20, 26), (22, 27), (23, 27), (23, 28), (24, 27), (25, 27),
        (26, 27), (26, 28), (27, 27), (29, 26),
    ):
        paint(px, x, y, FLAME)
    paint(px, 24, 28, FLAME_HOT)
    paint(px, 25, 28, FLAME_HOT)

    # A nuvem inteira, fora do rosto. O tom claro do gás vira a ponta da fumaça.
    for x, y in gastly_smoke(fr):
        if px[x, y][3] == 0:
            continue
        if px[x, y] in (HOLE, PATCH, PATCH_DK, FLAME, FLAME_DK, FLAME_HOT):
            continue
        if px[x, y] == THREAD and (x, y) != (24, 0):
            continue
        tone = SMOKE_DK if (x, y) == (24, 0) else SMOKE_OF.get(fr.getpixel((x, y))[:3])
        if tone is not None:
            paint(px, x, y, tone)
    return im


def haunter(fr: Image.Image) -> Image.Image:
    im = base.paint_haunter(fr, "lencol")
    px = im.load()

    # Alinhavo na testa, entre os olhos. Três pontos, nenhum colado no outro.
    paint(px, 14, 16, THREAD)
    paint(px, 16, 17, THREAD)
    paint(px, 15, 19, THREAD)

    # O olho da direita da imagem é um rasgo curto, em degrau.
    for x, y in ((17, 21), (18, 20), (18, 21), (19, 19), (20, 19)):
        paint(px, x, y, LIGHT)
    # (22, 21) fica pano: furar ali soltava um ponto fora do rasgo.
    paint(px, 22, 20, MID)
    paint(px, 22, 21, MID)
    for x, y in ((21, 19), (20, 20), (21, 20)):
        paint(px, x, y, HOLE)
    # O olho da esquerda da imagem está inteiro: vermelho, com o reflexo no alto.
    for x, y in ((10, 20), (11, 20), (11, 21), (13, 21)):
        paint(px, x, y, EYE)
    for x, y in ((10, 19), (11, 19), (12, 19), (13, 20), (14, 21)):
        paint(px, x, y, EYE_GLINT)

    # Saída de cada mão, só por fora: um furo e um fiapo, em diagonal.
    paint(px, 7, 24, HOLE)
    paint(px, 6, 25, FRAY)
    paint(px, 24, 24, HOLE)
    paint(px, 25, 25, FRAY)

    # O dedo de fora da mão esquerda perde a ponta. O corte mostra o escuro
    # por dentro e a borda desfia. O dedo do meio continua longo, então o
    # corte não fica reto.
    wipe(px, 26, 29)
    wipe(px, 26, 30)
    wipe(px, 27, 29)
    paint(px, 26, 28, HOLE)
    paint(px, 26, 27, RIM)
    return im


def gengar(fr: Image.Image) -> Image.Image:
    im = base.paint_gengar(fr, "lencol")
    px = im.load()

    # Ponta do meio, cortada como a orelha do Pichu: some a ponta e um
    # lado perde um pixel a mais. As outras duas pontas não entram.
    wipe(px, 15, 4)
    wipe(px, 14, 5)
    wipe(px, 15, 5)
    wipe(px, 16, 5)
    paint(px, 14, 6, LIGHT)
    paint(px, 15, 6, RIM)
    paint(px, 16, 6, HOLE)

    # Olho da direita da imagem: fenda curta, dobrada, menor que o outro.
    for x, y in ((18, 14), (19, 15), (20, 14), (20, 17)):
        paint(px, x, y, LIGHT)
    for x, y in ((19, 13), (20, 13), (19, 14)):
        paint(px, x, y, HOLE)
    # O olho da esquerda da imagem está inteiro. A pupila fica escura.
    for x, y in ((10, 13), (11, 13)):
        paint(px, x, y, EYE_DK)
    for x, y in ((10, 14), (11, 15)):
        paint(px, x, y, EYE)
    for x, y in ((11, 14), (13, 15), (12, 14)):
        paint(px, x, y, EYE_LIT)
    paint(px, 10, 17, EYE_GLINT)

    # O sorriso rompe a borda e desce um degrau na bochecha.
    for x, y in ((20, 18), (20, 19), (21, 19)):
        paint(px, x, y, HOLE)
    # Alinhavo em volta do canto, com intervalo. Nenhum ponto encosta no outro.
    paint(px, 19, 16, THREAD)
    paint(px, 21, 17, THREAD)
    paint(px, 23, 16, THREAD)

    # Remendo na barriga, logo abaixo, com um degrau no canto de cima.
    for x, y in ((20, 21), (19, 22), (20, 22), (21, 23)):
        paint(px, x, y, PATCH)
    paint(px, 19, 21, PATCH_DK)
    return im


def zoom(im: Image.Image, scale: int) -> Image.Image:
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def cell(sprite: Image.Image, scale: int, w: int, h: int) -> Image.Image:
    box = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(box)
    tile = 12
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            fill = (46, 40, 54, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 26, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = sprite.crop(sprite.getbbox())
    drawn = zoom(crop, scale)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2))
    return box


def board(frames: list[tuple[str, str, Image.Image]]) -> Image.Image:
    pad = 18
    cell_w, cell_h = 280, 300
    label_h = 58
    width = pad + 3 * cell_w + 2 * pad
    height = 56 + label_h + cell_h + pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    draw.text((pad, 14), "Lençol — nó, rasgo e remendo", font=font, fill=(244, 236, 220, 255))
    for i, (title, note, im) in enumerate(frames):
        x = pad + i * (cell_w + pad)
        y = 56
        draw.text((x, y), title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, y + 28), note, font=small, fill=(176, 164, 148, 255))
        canvas.alpha_composite(cell(im, 8, cell_w, cell_h), (x, y + label_h))
    return canvas


def main() -> None:
    frames = [
        ("Gastly", "fumaça e boca vermelhas", gastly(base.gastly_frame())),
        ("Haunter", "olho são vermelho, dedo curto", haunter(base.frame(93, 32, 56))),
        ("Gengar", "olho são vermelho, sorriso aberto", gengar(base.frame(94, 32, 40))),
    ]
    board(frames).save(OUT / "ghost-lencol-detalhe.png")
    for title, _note, im in frames:
        crop = im.crop(im.getbbox())
        zoom(crop, 10).save(OUT / f"{title.lower()}-lencol-detalhe-10x.png")
    print("ok", OUT / "ghost-lencol-detalhe.png")


if __name__ == "__main__":
    main()
