#!/usr/bin/env python3
"""Prévia de frente (quadro 0 do Idle) da linha Bulbasaur em Halloween.

Não grava a folha do jogo: só tools/out, no tamanho do quadro original.
A silhueta e o pé não mudam. O bulbo vira abóbora; o corpo, folha seca.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

# Folha seca: claro, miolo, sombra, nervura. Sem faixa atravessando o corpo.
LEAF_HI = (222, 196, 122, 255)
LEAF = (176, 132, 58, 255)
LEAF_LO = (122, 82, 36, 255)
LEAF_DK = (78, 48, 22, 255)

# Abóbora.
P_HI = (255, 214, 120, 255)
P_MID = (232, 126, 28, 255)
P_LO = (186, 72, 12, 255)
P_DK = (112, 36, 8, 255)
STEM = (46, 110, 36, 255)
STEM_DK = (22, 64, 18, 255)
VINE = (58, 96, 28, 255)
CAVITY = (42, 10, 8, 255)
GLOW = (255, 236, 120, 255)
GLOW_HOT = (255, 168, 40, 255)
GLOW_CORE = (255, 255, 236, 255)
TOOTH = (255, 246, 224, 255)
TOOTH_LO = (214, 186, 140, 255)
EYE_RED = (159, 0, 0, 255)
EYE_WHITE = (255, 255, 255, 255)
EYE_PEACH = (255, 135, 95, 255)
INK = (0, 0, 0, 255)

FRAME = {1: (32, 40), 2: (32, 32), 3: (32, 32)}
# Primeira linha do corpo (abaixo do bulbo), olhando a folha de frente.
BODY_Y = {1: 15, 2: 10, 3: 13}


LEAF_RAMP = (LEAF_HI, LEAF, LEAF_LO, LEAF_DK)


def leaf_of(rgb, x, y):
    r, g, b = rgb
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    if lum > 200:
        i = 0
    elif lum > 150:
        i = 1
    elif lum > 90:
        i = 2
    else:
        i = 3
    # Salpico: quebra mancha lisa sem desenhar uma faixa.
    if (x + y * 2) % 4 == 0:
        i = min(3, i + 1)
    elif (x * 3 + y) % 5 == 0:
        i = max(0, i - 1)
    return LEAF_RAMP[i]


def is_eye(rgb):
    return rgb in ((159, 0, 0), (255, 135, 95), (255, 255, 255))


def enclosed(opaque, x, y, w):
    """Preto com desenho dos dois lados: miolo do bulbo, não o contorno de fora."""
    left = any((xx, y) in opaque for xx in range(x))
    right = any((xx, y) in opaque for xx in range(x + 1, w))
    return left and right


# Elipse da abóbora. O fundo desce no meio e sobe nas laterais.
# (cx, cy, rx, ry) — o corte horizontal antigo era o defeito.
PUMPKIN = {
    1: (15.5, 10.4, 4.5, 6.2),
    2: (15.5, 6.2, 6.0, 6.4),
    3: (16.0, 6.4, 6.4, 7.15),
}


def in_ellipse(x, y, cx, cy, rx, ry):
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0


def keeps_eye(dex, x, y, rgb, opaque, pix):
    """Olho do Pokémon, não o entalhe da abóbora."""
    if dex == 1 and y >= 19 and rgb in ((159, 0, 0), (255, 135, 95), (255, 255, 255)):
        return True
    if dex == 2 and y >= 16 and rgb in ((159, 0, 0), (255, 135, 95), (255, 255, 255)):
        return True
    if dex == 3 and y >= 15 and rgb == (159, 0, 0):
        return True
    if dex == 3 and y >= 15 and rgb == (255, 255, 255):
        return any(
            (x + a, y + b) in opaque and pix[x + a, y + b][:3] == (159, 0, 0)
            for a in (-1, 0, 1) for b in (-1, 0, 1)
        )
    return False


def pumpkin_tone(x, y, cx, cy, rx, ry, rim):
    nx = (x - cx) / rx
    ny = (y - cy) / ry
    light = (-0.65 * nx) + (-0.9 * ny)
    # Gomos: sulco mais escuro, sem virar uma faixa no corpo (a máscara já acaba na elipse).
    groove = min(abs(abs(x - cx) - 2.0), abs(abs(x - cx) - 4.5)) < 0.55
    if rim:
        return P_DK
    if groove:
        return P_LO if light > 0 else P_DK
    if light > 0.55:
        return P_HI
    if light > 0.05:
        return P_MID
    return P_LO


def paint(dex):
    w, h = FRAME[dex]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
    fr = src.crop((0, 0, w, h))
    pix = fr.load()
    body_y = BODY_Y[dex]
    opaque = {(x, y) for y in range(h) for x in range(w) if pix[x, y][3]}
    cx, cy, rx, ry = PUMPKIN[dex]

    shell = set()
    vine = set()
    for y in range(h):
        for x in range(w):
            if (x, y) not in opaque:
                continue
            rgb = pix[x, y][:3]
            if keeps_eye(dex, x, y, rgb, opaque, pix):
                continue
            inside = in_ellipse(x + 0.5, y + 0.5, cx, cy, rx, ry)
            # Preto interno também entra, para a casca fechar sem um rasgo.
            if rgb == (0, 0, 0) and not (inside and enclosed(opaque, x, y, w)):
                continue
            if not inside:
                if dex == 3 and rgb[1] > rgb[0] + 30 and rgb[1] > rgb[2] and y < body_y:
                    vine.add((x, y))
                continue
            shell.add((x, y))

    if not shell:
        raise SystemExit(f"sem abóbora no dex {dex}")

    rim = {(x, y) for x, y in shell if (x, y + 1) not in shell}
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a == 0:
                continue
            if (x, y) in shell:
                op[x, y] = pumpkin_tone(x, y, cx, cy, rx, ry, (x, y) in rim)
                continue
            if (x, y) in vine:
                op[x, y] = VINE if (x + y) % 2 else STEM
                continue
            if (r, g, b) == (0, 0, 0):
                op[x, y] = INK
                continue
            if keeps_eye(dex, x, y, (r, g, b), opaque, pix) or is_eye((r, g, b)) and y >= body_y - 1:
                if (r, g, b) == (159, 0, 0):
                    op[x, y] = EYE_RED
                elif (r, g, b) == (255, 135, 95):
                    op[x, y] = EYE_PEACH
                elif (r, g, b) == (255, 255, 255):
                    op[x, y] = EYE_WHITE
                else:
                    op[x, y] = leaf_of((r, g, b), x, y)
            else:
                op[x, y] = leaf_of((r, g, b), x, y)

    def put(x, y, col):
        if (x, y) in shell:
            op[x, y] = col
            rim.discard((x, y))

    icx = int(round(cx))
    top = min(y for _, y in shell)
    # Caule no topo, curto, com uma folha de lado.
    for dy in range(3 if dex > 1 else 2):
        put(icx, top + dy, STEM if dy else STEM_DK)
        put(icx - 1, top + dy, STEM_DK)
    put(icx + 1, top + 1, VINE)
    put(icx + 2, top + 2, STEM)

    if dex == 2:
        # Entalhe maior: olhos triangulares e boca torta, acima da borda curva.
        for sign in (-1, 1):
            put(icx + 3 * sign, int(cy), CAVITY)
            put(icx + 4 * sign, int(cy), CAVITY)
            put(icx + 3 * sign, int(cy) + 1, CAVITY)
            put(icx + 2 * sign, int(cy) + 1, CAVITY)
        for x, y in (
            (icx - 2, int(cy) + 3), (icx - 1, int(cy) + 3),
            (icx, int(cy) + 4),
            (icx + 1, int(cy) + 3), (icx + 2, int(cy) + 3),
        ):
            put(x, y, CAVITY)
        put(icx, int(cy) + 3, TOOTH)
    elif dex == 3:
        # Olhos acesos grandes, boca acesa e presas separadas. Cabe na elipse.
        for sign in (-1, 1):
            ox = icx + 4 * sign
            put(ox, int(cy) - 2, CAVITY)
            put(ox + sign, int(cy) - 2, GLOW)
            put(ox + 2 * sign, int(cy) - 2, GLOW_CORE)
            put(ox, int(cy) - 1, CAVITY)
            put(ox + sign, int(cy) - 1, GLOW_CORE)
            put(ox + 2 * sign, int(cy) - 1, GLOW_HOT)
            put(ox + sign, int(cy), CAVITY)
            put(ox + 2 * sign, int(cy), CAVITY)
        my = int(cy) + 2
        for dx in range(-3, 4):
            put(icx + dx, my, CAVITY)
            put(icx + dx, my + 1, GLOW_HOT if abs(dx) <= 1 else CAVITY)
        put(icx, my + 1, GLOW_CORE)
        # Presas de cima, isoladas, entrando na boca.
        put(icx - 2, my, TOOTH)
        put(icx + 2, my, TOOTH)
        # Presas de baixo, comprimentos diferentes, com buraco entre elas.
        for dx, length in ((-3, 2), (-1, 1), (1, 3), (3, 2)):
            for k in range(length):
                put(icx + dx, my + 2 + k, TOOTH if k == 0 else TOOTH_LO)
            if dx < 3:
                put(icx + dx + 1, my + 2, CAVITY)

    speckle_body(op, w, h, body_y)
    # Sombra de contato segue a borda curva, um pixel sob cada ponto do aro.
    for x, y in list(rim):
        below = (x, y + 1)
        if below in opaque and below not in shell and op[x, y + 1] in LEAF_RAMP:
            op[x, y + 1] = LEAF_DK

    return fr, out


def speckle_body(op, w, h, body_y):
    """Nenhuma cor de folha corre mais de 3 px na horizontal ou na vertical."""
    for y in range(body_y, h):
        run = 0
        prev = None
        for x in range(w):
            p = op[x, y]
            if p in LEAF_RAMP and p == prev:
                run += 1
                if run >= 3:
                    i = LEAF_RAMP.index(p)
                    op[x, y] = LEAF_RAMP[max(0, i - 1)] if i else LEAF
                    run = 0
            else:
                run = 1 if p in LEAF_RAMP else 0
            prev = op[x, y]
    for x in range(w):
        run = 0
        prev = None
        for y in range(body_y, h):
            p = op[x, y]
            if p in (LEAF_LO, LEAF_DK) and p == prev:
                run += 1
                if run >= 3:
                    op[x, y] = LEAF
                    run = 0
            else:
                run = 1 if p in (LEAF_LO, LEAF_DK) else 0
            prev = op[x, y]


def save_pair(dex, name):
    base, skin = paint(dex)
    w, h = base.size
    zoom = 8
    sheet = Image.new("RGBA", (w * zoom * 2 + 8, h * zoom), (12, 16, 28, 255))
    sheet.paste(base.resize((w * zoom, h * zoom), Image.NEAREST), (0, 0))
    sheet.paste(skin.resize((w * zoom, h * zoom), Image.NEAREST), (w * zoom + 8, 0))
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}-halloween-front.png"
    sheet.save(path)
    skin.resize((w * zoom, h * zoom), Image.NEAREST).save(OUT / f"{name}-halloween-front-only.png")
    print(path)


def main():
    save_pair(1, "bulbasaur")
    save_pair(2, "ivysaur")
    save_pair(3, "venusaur")


if __name__ == "__main__":
    main()
