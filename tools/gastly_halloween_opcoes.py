#!/usr/bin/env python3
"""Prévia do Gastly (dex 92) nas seis ideias de Halloween.

Não grava folha do jogo. Um quadro do Idle, no lugar, só para comparar o look.
  python3 tools/gastly_halloween_opcoes.py
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

GAS_L = (183, 151, 223)
GAS_M = (143, 103, 191)
RIM = (87, 47, 159)
WHITE = (255, 255, 255)
HI = (191, 207, 247)
MOUTH = (215, 63, 0)
MOUTH_DK = (159, 0, 0)
MOUTH_HI = (255, 135, 95)

# Vela: névoa quase preta, miolo em fogo espectral.
CANDLE_L = (28, 32, 36, 255)
CANDLE_M = (16, 18, 22, 255)
CANDLE_RIM = (10, 28, 18, 255)
FLAME_DK = (8, 72, 32, 255)
FLAME = (32, 168, 64, 255)
FLAME_HI = (168, 255, 140, 255)
FLAME_HOT = (230, 255, 214, 255)
EYE_GLOW = (214, 255, 196, 255)

# Lençol.
SHEET_L = (244, 240, 228, 255)
SHEET_M = (188, 180, 164, 255)
SHEET_RIM = (96, 90, 82, 255)
HOLE = (18, 14, 22, 255)
HOLE_EDGE = (42, 36, 48, 255)

# Abóbora acesa por dentro.
PUMP_GAS_L = (112, 64, 156, 255)
PUMP_GAS_M = (64, 32, 104, 255)
RIND = (132, 58, 16, 255)
RIND_DK = (88, 36, 12, 255)
PUMP = (232, 120, 24, 255)
PUMP_HI = (255, 176, 64, 255)
PUMP_HOT = (255, 214, 128, 255)
CARVE = (28, 12, 8, 255)

# Necrotério.
COLD_L = (176, 188, 196, 255)
COLD_M = (104, 118, 128, 255)
COLD_RIM = (48, 58, 70, 255)
COLD_VOID = (16, 14, 24, 255)
EYE_RED = (220, 40, 32, 255)
EYE_RED_HI = (255, 132, 112, 255)
BONE = (236, 224, 196, 255)
BONE_DK = (176, 156, 120, 255)
DRIED = (132, 52, 44, 255)

# Ectoplasma.
TOX = (186, 255, 48, 255)
TOX_MID = (96, 176, 24, 255)
TOX_DK = (28, 64, 8, 255)
SICK = (236, 216, 48, 255)
SICK_HI = (255, 248, 168, 255)

# Doce.
CANDY_W = (255, 248, 236, 255)
CANDY_O = (255, 136, 36, 255)
CANDY_Y = (255, 214, 64, 255)
CANDY_DK = (196, 96, 20, 255)

BONE_AT = {(24, 0), (25, 0), (24, 1)}
# Pontas soltas da névoa. Marca, não um aro.
TOX_AT = {(13, 1), (11, 2), (30, 2), (33, 4), (35, 7), (12, 10), (20, 0)}
TOX_MID_AT = {(27, 1), (19, 2), (15, 3)}


def front_frame() -> Image.Image:
    sheet = Image.open(ROOT / "assets/pokemon/92/Idle.png").convert("RGBA")
    w, h = 48, 56
    # Quadro 2: a boca e os olhos estão no meio do ciclo, sem cortar o topo.
    return sheet.crop((2 * w, 0, 3 * w, h))


def components(fr: Image.Image, rgb: tuple[int, int, int]) -> list[list[tuple[int, int]]]:
    w, h = fr.size
    seen: set[tuple[int, int]] = set()
    out: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen:
                continue
            p = fr.getpixel((x, y))
            if p[3] == 0 or p[:3] != rgb:
                continue
            q = deque([(x, y)])
            seen.add((x, y))
            cells: list[tuple[int, int]] = []
            while q:
                cx, cy = q.popleft()
                cells.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if (nx, ny) in seen or not (0 <= nx < w and 0 <= ny < h):
                        continue
                    np = fr.getpixel((nx, ny))
                    if np[3] and np[:3] == rgb:
                        seen.add((nx, ny))
                        q.append((nx, ny))
            out.append(cells)
    out.sort(key=len, reverse=True)
    return out


def paint(fr: Image.Image, kind: str) -> Image.Image:
    void = set(components(fr, (0, 0, 0))[0])
    im = fr.copy()
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            src = (r, g, b)
            if kind == "vela":
                px[x, y] = _vela(src, (x, y), void)
            elif kind == "lencol":
                px[x, y] = _lencol(src, (x, y), void)
            elif kind == "abobora":
                px[x, y] = _abobora(src, (x, y), void)
            elif kind == "necroterio":
                px[x, y] = _necro(src, (x, y), void)
            elif kind == "ectoplasma":
                px[x, y] = _tox(src, (x, y), void)
            elif kind == "doce":
                px[x, y] = _doce(src, (x, y), void)
            else:
                raise ValueError(kind)
    return im


def _vela(src, xy, void):
    x, y = xy
    if src == GAS_L:
        return CANDLE_L
    if src == GAS_M:
        return CANDLE_M
    if src == RIM:
        return CANDLE_RIM
    if xy in void:
        # Chama: mais quente embaixo, onde está a boca.
        t = (y - 15) / 12
        if t < 0.35:
            return FLAME_DK
        if t < 0.7:
            return FLAME
        return FLAME_HI
    if src == WHITE:
        return EYE_GLOW
    if src == HI:
        return FLAME_HOT
    if src == MOUTH:
        return FLAME_HOT
    if src == MOUTH_HI:
        return (255, 255, 236, 255)
    if src == MOUTH_DK:
        return FLAME
    if src == (0, 0, 0):
        return (4, 20, 10, 255)
    return (*src, 255)


def _lencol(src, xy, void):
    if src == GAS_L:
        return SHEET_L
    if src == GAS_M:
        return SHEET_M
    if src == RIM:
        return SHEET_RIM
    if xy in void:
        # O pano cobre o buraco do meio. Os olhos é que ficam vazados.
        return SHEET_L
    if src in (WHITE, (0, 0, 0)):
        return HOLE
    if src == HI:
        return HOLE_EDGE
    if src == MOUTH:
        return HOLE
    if src == MOUTH_DK:
        return HOLE
    if src == MOUTH_HI:
        return HOLE_EDGE
    return (*src, 255)


def _abobora(src, xy, void):
    if src == GAS_L:
        return PUMP_GAS_L
    if src == GAS_M:
        return PUMP_GAS_M
    if src == RIM:
        return RIND
    if xy in void:
        return PUMP if (xy[0] + xy[1]) % 5 else PUMP_HI
    if src in (WHITE, (0, 0, 0)):
        return CARVE
    if src == HI:
        return PUMP_HOT
    if src == MOUTH:
        return PUMP_HI
    if src == MOUTH_HI:
        return PUMP_HOT
    if src == MOUTH_DK:
        return RIND_DK
    return (*src, 255)


def _necro(src, xy, void):
    if xy in BONE_AT and src in (GAS_L, GAS_M):
        return BONE if xy != (25, 0) else BONE_DK
    if src == GAS_L:
        return COLD_L
    if src == GAS_M:
        return COLD_M
    if src == RIM:
        return COLD_RIM
    if xy in void:
        return COLD_VOID
    if src == WHITE:
        return EYE_RED
    if src == HI:
        return EYE_RED_HI
    if src == MOUTH:
        return DRIED
    if src == MOUTH_HI:
        return (176, 96, 80, 255)
    if src == MOUTH_DK:
        return (72, 24, 28, 255)
    if src == (0, 0, 0):
        return (8, 6, 12, 255)
    return (*src, 255)


def _tox(src, xy, void):
    if xy in TOX_AT and src in (GAS_L, GAS_M):
        return TOX
    if xy in TOX_MID_AT and src in (GAS_L, GAS_M):
        return TOX_MID
    if src == WHITE:
        return SICK
    if src == HI:
        return SICK_HI
    if src == MOUTH:
        return TOX
    if src == MOUTH_HI:
        return (236, 255, 180, 255)
    if src == MOUTH_DK:
        return (12, 8, 14, 255)
    if src == (0, 0, 0) and xy not in void:
        return TOX_DK
    return (*src, 255)


def _doce(src, xy, void):
    if xy in void:
        y = xy[1]
        if y <= 18:
            return CANDY_W
        if y <= 22:
            return CANDY_O
        return CANDY_Y
    if src == MOUTH:
        return CANDY_Y
    if src == MOUTH_HI:
        return CANDY_W
    if src == MOUTH_DK:
        return CANDY_DK
    return (*src, 255)


def zoom(im: Image.Image, scale: int) -> Image.Image:
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def board(frames: list[tuple[str, str, Image.Image]]) -> Image.Image:
    scale = 6
    pad = 18
    label_h = 54
    cell_w = 48 * scale
    cell_h = 56 * scale
    cols = 3
    rows = 2
    width = cols * cell_w + (cols + 1) * pad
    height = 64 + rows * (label_h + cell_h) + (rows + 1) * pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    draw.text((pad, 16), "Gastly — seis ideias de Halloween", font=font, fill=(244, 236, 220, 255))
    for i, (title, note, im) in enumerate(frames):
        c, r = i % cols, i // cols
        x = pad + c * (cell_w + pad)
        y = 64 + r * (label_h + cell_h + pad)
        draw.text((x, y), title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, y + 28), note, font=small, fill=(176, 164, 148, 255))
        # Fundo xadrez claro atrás do sprite, para o lençol e a névoa preta lerem.
        checker = Image.new("RGBA", (cell_w, cell_h), (0, 0, 0, 0))
        cd = ImageDraw.Draw(checker)
        tile = 12
        for ty in range(0, cell_h, tile):
            for tx in range(0, cell_w, tile):
                if ((tx // tile) + (ty // tile)) % 2 == 0:
                    cd.rectangle((tx, ty, tx + tile, ty + tile), fill=(46, 40, 54, 255))
                else:
                    cd.rectangle((tx, ty, tx + tile, ty + tile), fill=(32, 26, 40, 255))
        sprite = zoom(im, scale)
        checker.alpha_composite(sprite)
        canvas.alpha_composite(checker, (x, y + label_h))
    return canvas


def main() -> None:
    base = front_frame()
    specs = [
        ("vela", "1. Vela no cemitério", "névoa preta, miolo em chama verde"),
        ("lencol", "2. Lençol", "pano claro, olhos e boca vazados"),
        ("abobora", "3. Abóbora", "rosto entalhado, aceso por dentro"),
        ("necroterio", "4. Necrotério", "gás frio, olho vermelho, lasca de osso"),
        ("ectoplasma", "5. Ectoplasma", "roxo com pontas de lodo neon"),
        ("doce", "6. Doce", "miolo em candy corn, névoa roxa"),
    ]
    frames = []
    for kind, title, note in specs:
        im = paint(base, kind)
        frames.append((title, note, im))
        zoom(im, 8).save(OUT / f"gastly-hw-{kind}-8x.png")
    board(frames).save(OUT / "gastly-halloween-opcoes.png")
    zoom(base, 8).save(OUT / "gastly-hw-base-8x.png")
    print("ok", OUT / "gastly-halloween-opcoes.png")


if __name__ == "__main__":
    main()
