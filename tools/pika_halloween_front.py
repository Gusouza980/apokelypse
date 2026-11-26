#!/usr/bin/env python3
"""Esboço de frente (quadro 0 do Idle) da linha Pikachu em Halloween.

Não grava a folha do jogo: só tools/out, no tamanho do quadro original.
A silhueta e o pé ficam no lugar. Muda o que o dono pediu: corpo em
decomposição, olhos vermelhos, uma orelha pela metade e, no lugar da
bochecha esquerda do Pokémon (direita da imagem, ele olha para a gente),
um buraco com osso.

  python3 tools/pika_halloween_front.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

# Pelagem doente. Ainda lê amarelo, mas bilioso, mais morto na sombra.
FUR_HI = (198, 170, 58, 255)
FUR = (142, 110, 36, 255)
FUR_LO = (82, 60, 26, 255)
# Laranja do Raichu, apodrecido. A barriga continua outra matéria.
OR_HI = (190, 118, 52, 255)
OR = (142, 78, 32, 255)
OR_LO = (96, 50, 26, 255)
OR_DK = (62, 32, 16, 255)
# Barriga morta: marfim sujo, não branco de olho.
BELLY_HI = (220, 208, 180, 255)
BELLY = (176, 160, 128, 255)
BELLY_LO = (132, 112, 84, 255)
# Extremidade (orelha sã, mão, raio): amarelo mais seco que o corpo.
ZAP_HI = (232, 204, 72, 255)
ZAP = (184, 148, 40, 255)
# Ferida. Cada cor é uma marca, não uma faixa.
MOLD = (86, 96, 44, 255)
FLESH = (156, 60, 48, 255)
FLESH_DK = (100, 36, 34, 255)
# Cavidade vermelha-escura, não preta: o preto fica só no contorno.
HOLE = (58, 16, 20, 255)
HOLE_DK = (28, 8, 12, 255)
BONE_HI = (250, 244, 226, 255)
BONE = (214, 192, 156, 255)
BONE_LO = (158, 132, 100, 255)
# Bochecha que sobrou: sangue seco, para o buraco ter com o que contrastar.
CHEEK = (144, 36, 32, 255)
CHEEK_HI = (184, 80, 60, 255)
NOSE = (96, 28, 28, 255)
# Olho vermelho. O pixel quente é o brilho; o escuro é a pupila.
EYE_HOT = (255, 72, 52, 255)
EYE = (168, 12, 20, 255)
EYE_DK = (88, 0, 12, 255)
INK = (0, 0, 0, 255)

FRAME = {172: (32, 48), 25: (40, 56), 26: (40, 56)}


def load_front(dex):
    w, h = FRAME[dex]
    im = Image.open(ROOT / f"assets/pokemon/{dex}/Idle.png").convert("RGBA")
    return im.crop((0, 0, w, h))


def expect(pix, x, y, rgb):
    got = pix[x, y]
    if got[3] < 128 or got[:3] != rgb:
        raise SystemExit(f"pixel ({x},{y}) era {got}, esperava {rgb}")


def put(pix, x, y, color):
    pix[x, y] = color


def erase(pix, pts):
    for x, y in pts:
        pix[x, y] = (0, 0, 0, 0)


def recolor(pix, w, h, table):
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a < 128:
                pix[x, y] = (0, 0, 0, 0)
                continue
            key = (r, g, b)
            if key in table:
                pix[x, y] = table[key]


def paint_pichu(src):
    """Orelha longa da esquerda da imagem fica. A da direita (esquerda dele) cai pela metade."""
    fr = src.copy()
    pix = fr.load()
    # Conferência na folha base, antes de pintar.
    expect(pix, 11, 18, (255, 255, 255))
    expect(pix, 18, 18, (255, 255, 255))
    expect(pix, 10, 20, (215, 63, 0))
    expect(pix, 20, 20, (215, 63, 0))
    expect(pix, 22, 10, (0, 0, 0))
    recolor(pix, 32, 48, {
        (255, 255, 143): FUR_HI,
        (223, 183, 71): FUR,
        (191, 119, 39): FUR_LO,
        (167, 111, 0): FUR_LO,
        (215, 63, 0): CHEEK,
        (255, 135, 95): CHEEK_HI,
        (255, 255, 255): (255, 255, 255, 255),
        (0, 0, 0): INK,
    })
    # Olhos.
    put(pix, 11, 18, EYE_HOT)
    put(pix, 12, 18, EYE)
    put(pix, 11, 19, EYE_DK)
    put(pix, 18, 18, EYE_HOT)
    put(pix, 19, 18, EYE)
    put(pix, 17, 19, EYE_DK)
    # Nariz no meio, para não virar uma terceira bochecha.
    put(pix, 15, 20, NOSE)
    put(pix, 15, 21, FLESH_DK)
    # Bochecha esquerda dele (direita da imagem). Osso na bolinha,
    # buraco encostado nos dois lados de dentro.
    put(pix, 19, 20, HOLE)
    put(pix, 20, 20, BONE_HI)
    put(pix, 19, 21, HOLE_DK)
    # Orelha esquerda dele pela metade. A ponta (y10, cinco pixels pretos)
    # some. O que resta é um coto: contorno em degrau e o corte por dentro.
    erase(pix, [(x, 10) for x in range(22, 27)])
    erase(pix, [(19, 11), (20, 11), (24, 11), (25, 11)])
    put(pix, 21, 11, INK)
    put(pix, 22, 11, INK)
    put(pix, 23, 11, INK)
    put(pix, 21, 12, FLESH)
    put(pix, 22, 12, BONE_HI)
    put(pix, 23, 12, FLESH_DK)
    # Uma ferida só na barriga, osso dentro do buraco.
    put(pix, 13, 24, HOLE)
    put(pix, 14, 25, BONE_HI)
    put(pix, 13, 25, FLESH)
    return fr


def paint_pikachu(src):
    fr = src.copy()
    pix = fr.load()
    expect(pix, 15, 19, (255, 255, 255))
    expect(pix, 22, 19, (255, 255, 255))
    expect(pix, 14, 21, (215, 63, 0))
    expect(pix, 24, 21, (215, 63, 0))
    expect(pix, 26, 8, (0, 0, 0))
    recolor(pix, 40, 56, {
        (255, 247, 0): FUR_HI,
        (223, 183, 0): FUR,
        (167, 111, 0): FUR_LO,
        (215, 63, 0): CHEEK,
        (255, 135, 95): CHEEK_HI,
        (255, 255, 255): (255, 255, 255, 255),
        (0, 0, 0): INK,
    })
    # Olhos vermelhos. O branco vira o brilho; o preto do olho, a íris.
    put(pix, 15, 19, EYE_HOT)
    put(pix, 16, 19, EYE)
    put(pix, 15, 20, EYE_DK)
    put(pix, 22, 19, EYE_HOT)
    put(pix, 23, 19, EYE)
    put(pix, 21, 20, EYE_DK)
    # Bochecha direita da imagem = esquerda do Pikachu.
    # Osso em pé dentro do buraco, não uma barra.
    put(pix, 24, 21, HOLE_DK)
    put(pix, 22, 22, HOLE)
    put(pix, 23, 22, BONE_HI)
    put(pix, 24, 22, HOLE_DK)
    put(pix, 23, 23, BONE)
    put(pix, 24, 23, HOLE)
    # Presa de um pixel, mais clara que o pelo, pendurada na boca.
    put(pix, 19, 22, BONE_HI)
    # Orelha esquerda dele pela metade: somem as três fileiras da ponta
    # (y8–y10). O coto é o corte, contornado, com carne e osso por dentro.
    erase(pix, [(26, 8)])
    erase(pix, [(25, 9), (26, 9), (27, 9)])
    erase(pix, [(24, 10), (25, 10), (26, 10), (27, 10)])
    # Degrau: a direita sobe dois pixels, a esquerda desce. Não é um corte reto.
    erase(pix, [(23, 11)])
    put(pix, 26, 10, INK)
    put(pix, 27, 10, INK)
    put(pix, 24, 11, INK)
    put(pix, 25, 11, INK)
    put(pix, 26, 11, FLESH)
    put(pix, 27, 11, INK)
    put(pix, 23, 12, INK)
    put(pix, 24, 12, FLESH)
    put(pix, 25, 12, BONE_HI)
    put(pix, 26, 12, FLESH_DK)
    # Três feridas separadas. Cada uma cabe em 2 px e não encontra a outra.
    put(pix, 18, 25, MOLD)
    put(pix, 17, 26, FLESH)
    put(pix, 18, 26, FLESH_DK)
    put(pix, 20, 28, HOLE)
    put(pix, 20, 29, BONE_HI)
    put(pix, 21, 29, FLESH)
    put(pix, 15, 30, FLESH_DK)
    put(pix, 16, 30, MOLD)
    return fr


def paint_raichu(src):
    fr = src.copy()
    pix = fr.load()
    expect(pix, 16, 18, (255, 255, 255))
    expect(pix, 22, 18, (255, 255, 255))
    expect(pix, 25, 19, (255, 247, 0))
    expect(pix, 32, 8, (0, 0, 0))
    # Branco de cima é olho. Branco de baixo é barriga.
    for y in range(56):
        for x in range(40):
            r, g, b, a = pix[x, y]
            if a < 128:
                pix[x, y] = (0, 0, 0, 0)
                continue
            key = (r, g, b)
            if key == (255, 255, 255):
                pix[x, y] = (255, 255, 255, 255) if y < 22 else BELLY_HI
            elif key == (255, 247, 159):
                pix[x, y] = BELLY
            elif key == (215, 191, 103):
                pix[x, y] = BELLY_LO
            elif key == (255, 247, 0):
                pix[x, y] = ZAP_HI
            elif key == (223, 183, 0):
                pix[x, y] = ZAP
            elif key == (255, 175, 71):
                pix[x, y] = OR_HI
            elif key == (223, 135, 31):
                pix[x, y] = OR
            elif key == (183, 135, 39):
                pix[x, y] = OR_LO
            elif key == (167, 95, 31):
                pix[x, y] = OR_LO
            elif key == (119, 63, 0):
                pix[x, y] = OR_DK
            elif key == (0, 0, 0):
                pix[x, y] = INK
            else:
                raise SystemExit(f"Raichu cor nova {(r, g, b)} em ({x},{y})")
    # Olhos: o branco e o laranja de dentro do contorno.
    put(pix, 16, 18, EYE_HOT)
    put(pix, 17, 18, EYE)
    put(pix, 22, 18, EYE_HOT)
    put(pix, 21, 18, EYE_DK)
    # Bochecha da esquerda da imagem fica sangue seco (a marca que sobra).
    for x, y, col in (
        (13, 19, CHEEK_HI), (14, 19, CHEEK),
        (13, 20, CHEEK), (14, 20, CHEEK), (15, 20, CHEEK_HI),
        (14, 21, CHEEK), (15, 21, CHEEK_HI),
    ):
        put(pix, x, y, col)
    # Bochecha esquerda dele: buraco. Osso em curva curta, 3 px, no fundo escuro.
    put(pix, 24, 19, HOLE)
    put(pix, 25, 19, HOLE_DK)
    put(pix, 23, 20, HOLE)
    put(pix, 24, 20, BONE_HI)
    put(pix, 25, 20, BONE)
    put(pix, 23, 21, HOLE_DK)
    put(pix, 24, 21, BONE_LO)
    # Orelha esquerda dele pela metade. Some a ponta (y8–y10, até x32).
    # O coto fica em y11–y13, contornado, com o osso no corte.
    erase(pix, [(x, 8) for x in range(28, 33)])
    erase(pix, [(x, 9) for x in range(26, 32)])
    erase(pix, [(x, 10) for x in range(24, 31)])
    erase(pix, [(23, 11), (24, 11), (28, 11), (29, 11)])
    put(pix, 25, 11, INK)
    put(pix, 26, 11, INK)
    put(pix, 27, 11, INK)
    put(pix, 24, 12, INK)
    put(pix, 25, 12, FLESH)
    put(pix, 26, 12, BONE_HI)
    put(pix, 27, 12, INK)
    erase(pix, [(28, 12)])
    put(pix, 25, 13, FLESH_DK)
    put(pix, 26, 13, BONE)
    put(pix, 27, 13, INK)
    erase(pix, [(28, 13)])
    # A aba de baixo da orelha (y14) não pode continuar mais comprida que o coto.
    put(pix, 27, 14, INK)
    put(pix, 28, 14, INK)
    erase(pix, [(29, 14), (30, 14)])
    # Duas feridas no laranja, separadas. A barriga não vira costela.
    put(pix, 16, 22, FLESH)
    put(pix, 17, 23, HOLE)
    put(pix, 14, 28, FLESH_DK)
    put(pix, 14, 29, MOLD)
    return fr


PAINT = {172: paint_pichu, 25: paint_pikachu, 26: paint_raichu}
NAME = {172: "Pichu", 25: "Pikachu", 26: "Raichu"}


def content_box(im, pad=2):
    pix = im.load()
    w, h = im.size
    xs, ys = [], []
    for y in range(h):
        for x in range(w):
            if pix[x, y][3] >= 128:
                xs.append(x)
                ys.append(y)
    return (
        max(0, min(xs) - pad),
        max(0, min(ys) - pad),
        min(w, max(xs) + pad + 1),
        min(h, max(ys) + pad + 1),
    )


def assert_clean(im, label):
    """Cor encostada no vazio, ou contorno sem vizinho, quebra o sprite."""
    pix = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a < 128:
                continue
            neigh = []
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if 0 <= xx < w and 0 <= yy < h and pix[xx, yy][3] >= 128:
                    neigh.append(True)
                else:
                    neigh.append(False)
            if (r, g, b) != (0, 0, 0):
                if not all(neigh):
                    raise SystemExit(f"{label}: cor sem contorno em ({x},{y})")
            else:
                # A ponta do raio do Raichu liga na diagonal. Órfão é quem
                # não encosta em ninguém nem na diagonal.
                touch = any(neigh)
                if not touch:
                    for dx, dy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
                        xx, yy = x + dx, y + dy
                        if 0 <= xx < w and 0 <= yy < h and pix[xx, yy][3] >= 128:
                            touch = True
                            break
                if not touch:
                    raise SystemExit(f"{label}: contorno órfão em ({x},{y})")


def check_marks(im, label):
    """Marca escura contínua de mais de 3 px no miolo: o defeito da costela."""
    pix = im.load()
    w, h = im.size
    bad = {HOLE, HOLE_DK, FLESH_DK, MOLD}
    for y in range(h):
        run = 0
        for x in range(w):
            if pix[x, y] in bad:
                run += 1
                if run > 3:
                    raise SystemExit(f"{label}: faixa escura em y={y}")
            else:
                run = 0
    for x in range(w):
        run = 0
        for y in range(h):
            if pix[x, y] in bad:
                run += 1
                if run > 3:
                    raise SystemExit(f"{label}: faixa escura em x={x}")
            else:
                run = 0


def zoom_crop(im, box, scale):
    crop = im.crop(box)
    return crop.resize((crop.size[0] * scale, crop.size[1] * scale), Image.NEAREST)


# Shiny é troca de tinta. Osso, olho vermelho, buraco e orelha ficam no pixel.
# 1. Hematoma: pelo roxo, bochecha vinho, miolo da orelha sã em ouro fraco.
PURPLE = {
    FUR_HI[:3]: (206, 156, 204, 255),
    FUR[:3]: (150, 72, 158, 255),
    FUR_LO[:3]: (86, 36, 96, 255),
    MOLD[:3]: (154, 176, 64, 255),
    CHEEK[:3]: (120, 28, 52, 255),
    CHEEK_HI[:3]: (168, 56, 80, 255),
}
EAR_GOLD = {
    FUR_HI[:3]: (214, 184, 86, 255),
    FUR[:3]: (168, 132, 52, 255),
    FUR_LO[:3]: (112, 84, 36, 255),
}
# Miolo da orelha da esquerda da imagem, acima da linha da cabeça.
EAR_CORE = ((13, 11), (13, 12), (14, 12), (13, 13), (14, 13), (15, 13))

# 2. Necrotério: pelo cinza-azulado, bolor azul, bochecha em hematoma frio.
# Osso segue marfim. O olho vermelho é o quente do rosto.
COLD = {
    FUR_HI[:3]: (164, 176, 184, 255),
    FUR[:3]: (104, 118, 128, 255),
    FUR_LO[:3]: (58, 70, 82, 255),
    MOLD[:3]: (48, 124, 116, 255),
    FLESH[:3]: (132, 78, 84, 255),
    FLESH_DK[:3]: (84, 48, 58, 255),
    HOLE[:3]: (36, 20, 36, 255),
    HOLE_DK[:3]: (18, 12, 24, 255),
    CHEEK[:3]: (112, 64, 148, 255),
    CHEEK_HI[:3]: (160, 112, 176, 255),
}


def apply_map(im, table):
    out = im.copy()
    pix = out.load()
    missing = set()
    for y in range(out.size[1]):
        for x in range(out.size[0]):
            p = pix[x, y]
            if p[3] < 128 or p[:3] == (0, 0, 0):
                continue
            if p[:3] not in table:
                missing.add(p[:3])
                continue
            pix[x, y] = table[p[:3]]
    if missing:
        raise SystemExit(f"shiny sem mapa para {sorted(missing)}")
    return out


def shiny_examples(normal):
    """Duas opções do Pikachu, em cima do mesmo desenho."""
    identity = {}
    pix = normal.load()
    for y in range(normal.size[1]):
        for x in range(normal.size[0]):
            p = pix[x, y]
            if p[3] >= 128 and p[:3] != (0, 0, 0):
                identity[p[:3]] = p
    purple = apply_map(normal, {**identity, **PURPLE})
    pp = purple.load()
    for x, y in EAR_CORE:
        pp[x, y] = EAR_GOLD[normal.load()[x, y][:3]]
    cold = apply_map(normal, {**identity, **COLD})
    return purple, cold


def save_shiny_sheet(normal, base):
    purple, cold = shiny_examples(normal)
    box = content_box(base, pad=3)
    scale = 10
    gap = 16
    label_h = 22
    cells = (
        ("normal", zoom_crop(normal, box, scale)),
        ("1  hematoma roxo", zoom_crop(purple, box, scale)),
        ("2  necrotério", zoom_crop(cold, box, scale)),
    )
    col_w = max(im.size[0] for _, im in cells)
    height = label_h + cells[0][1].size[1] + gap
    sheet = Image.new("RGBA", (col_w * 3 + gap * 4, height + gap), (48, 42, 52, 255))
    draw = ImageDraw.Draw(sheet)
    for i, (label, im) in enumerate(cells):
        x = gap + i * (col_w + gap)
        draw.text((x, 4), label, fill=(236, 224, 206, 255))
        sheet.paste(im, (x + (col_w - im.size[0]) // 2, label_h))
    path = OUT / "pikachu-halloween-shiny-opcoes.png"
    sheet.save(path)
    purple.save(OUT / "pikachu-halloween-shiny-roxo.png")
    cold.save(OUT / "pikachu-halloween-shiny-frio.png")
    print(path)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    scale = 10
    gap = 18
    label_h = 22
    cells = []
    pikachu = None
    for dex in (172, 25, 26):
        base = load_front(dex)
        skin = PAINT[dex](base)
        assert_clean(skin, NAME[dex])
        check_marks(skin, NAME[dex])
        if dex == 25:
            pikachu = (skin, base)
        box = content_box(base, pad=3)
        # O mesmo recorte nos dois, para ver se o pé e a orelha sã não andaram.
        cells.append((NAME[dex], zoom_crop(base, box, scale), zoom_crop(skin, box, scale)))
        skin.resize((skin.size[0] * 8, skin.size[1] * 8), Image.NEAREST).save(
            OUT / f"{NAME[dex].lower()}-halloween-front-8x.png"
        )
        skin.save(OUT / f"{NAME[dex].lower()}-halloween-front.png")
    col_w = max(a.size[0] for _, a, _b in cells)
    row_h = max(a.size[1] + b.size[1] for _, a, b in cells)
    sheet = Image.new(
        "RGBA",
        (col_w * 3 + gap * 4, label_h + row_h + gap * 3),
        (48, 42, 52, 255),
    )
    draw = ImageDraw.Draw(sheet)
    for i, (name, base, skin) in enumerate(cells):
        x = gap + i * (col_w + gap)
        draw.text((x, 4), f"{name}   base | halloween", fill=(236, 224, 206, 255))
        sheet.paste(base, (x, label_h))
        sheet.paste(skin, (x, label_h + base.size[1] + gap))
    path = OUT / "pika-linha-halloween-front.png"
    sheet.save(path)
    print(path)
    save_shiny_sheet(*pikachu)


if __name__ == "__main__":
    main()
