#!/usr/bin/env python3
"""Prévia da linha Gastly nas três ideias escolhidas: lençol, abóbora, necrotério.

Não grava folha do jogo. Um quadro de frente do Idle de cada espécie.
Haunter: a cabeça segue a ideia e as mãos mudam de matéria (pano, gás, osso).
Gengar: o corpo segue a ideia, as pontas da cabeça ficam roxas na abóbora
e os dentes viram osso no necrotério.

  python3 tools/ghost_halloween_opcoes.py
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from gastly_halloween_opcoes import (
    BONE,
    BONE_DK,
    CARVE,
    COLD_L,
    COLD_M,
    COLD_RIM,
    DRIED,
    EYE_RED,
    EYE_RED_HI,
    HOLE,
    HOLE_EDGE,
    PUMP,
    PUMP_GAS_L,
    PUMP_GAS_M,
    PUMP_HI,
    PUMP_HOT,
    RIND,
    RIND_DK,
    SHEET_L,
    SHEET_M,
    SHEET_RIM,
    front_frame as gastly_frame,
    paint as paint_gastly,
)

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
TOOTH = (103, 135, 175)
TOOTH_DK = (55, 63, 143)
PURPLE = {GAS_L, GAS_M, RIM}

BONE_HI = (250, 244, 226, 255)
HAND_DK = (48, 24, 80, 255)
EYE_RED_DK = (120, 16, 20, 255)


def frame(dex: int, w: int, h: int) -> Image.Image:
    sheet = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
    return sheet.crop((0, 0, w, h))


def purple_parts(fr: Image.Image) -> list[list[tuple[int, int]]]:
    w, h = fr.size
    seen: set[tuple[int, int]] = set()
    parts: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen:
                continue
            p = fr.getpixel((x, y))
            if p[3] == 0 or p[:3] not in PURPLE:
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
                    if np[3] and np[:3] in PURPLE:
                        seen.add((nx, ny))
                        q.append((nx, ny))
            parts.append(cells)
    parts.sort(key=len, reverse=True)
    return parts


def haunter_hands(fr: Image.Image) -> set[tuple[int, int]]:
    """As duas mãos soltas. A cabeça é o bloco grande; as pontas dos dedos também."""
    parts = purple_parts(fr)
    hands: set[tuple[int, int]] = set()
    for part in parts[1:]:
        if len(part) >= 20 or (len(part) == 1 and part[0][1] >= 28):
            hands.update(part)
    return hands


def shade_body(src: tuple[int, int, int], light, mid, dark):
    if src == GAS_L:
        return light
    if src == GAS_M:
        return mid
    if src == RIM:
        return dark
    return None


def paint_haunter(fr: Image.Image, kind: str) -> Image.Image:
    hands = haunter_hands(fr)
    im = fr.copy()
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            src = (r, g, b)
            hand = (x, y) in hands
            if kind == "lencol":
                px[x, y] = _haunter_lencol(src, hand)
            elif kind == "abobora":
                px[x, y] = _haunter_abobora(src, hand)
            elif kind == "necroterio":
                px[x, y] = _haunter_necro(src, hand)
            else:
                raise ValueError(kind)
    return im


def _haunter_lencol(src, hand):
    if hand:
        body = shade_body(src, (255, 252, 244, 255), SHEET_L, SHEET_M)
    else:
        body = shade_body(src, SHEET_L, SHEET_M, SHEET_RIM)
    if body:
        return body
    if src in (WHITE, HI, MOUTH, MOUTH_DK, MOUTH_HI):
        return HOLE if src != HI else HOLE_EDGE
    return (*src, 255)


def _haunter_abobora(src, hand):
    if hand:
        body = shade_body(src, PUMP_GAS_L, PUMP_GAS_M, HAND_DK)
    else:
        body = shade_body(src, PUMP_HI, PUMP, RIND)
    if body:
        return body
    # O olho inteiro é o entalhe. O brilho claro do olho, aqui, é a maior
    # parte dele — se virar luz, o buraco some.
    if src in (WHITE, HI):
        return CARVE
    if src == MOUTH:
        return PUMP_HI
    if src == MOUTH_HI:
        return PUMP_HOT
    if src == MOUTH_DK:
        return RIND_DK
    return (*src, 255)


def _haunter_necro(src, hand):
    if hand:
        body = shade_body(src, BONE_HI, BONE, BONE_DK)
    else:
        body = shade_body(src, COLD_L, COLD_M, COLD_RIM)
    if body:
        return body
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
    return (*src, 255)


def paint_gengar(fr: Image.Image, kind: str) -> Image.Image:
    im = fr.copy()
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            src = (r, g, b)
            # As três pontas ficam acima da testa. No y 8 a cabeça já é redonda.
            spike = y <= 7 and src in PURPLE
            if kind == "lencol":
                px[x, y] = _gengar_lencol(src)
            elif kind == "abobora":
                px[x, y] = _gengar_abobora(src, spike)
            elif kind == "necroterio":
                px[x, y] = _gengar_necro(src, y)
            else:
                raise ValueError(kind)
    return im


def _gengar_lencol(src):
    body = shade_body(src, SHEET_L, SHEET_M, SHEET_RIM)
    if body:
        return body
    if src == HI:
        return HOLE_EDGE
    if src in (WHITE, MOUTH, MOUTH_DK, MOUTH_HI, TOOTH, TOOTH_DK):
        return HOLE
    return (*src, 255)


def _gengar_abobora(src, spike):
    if spike:
        body = shade_body(src, PUMP_GAS_L, PUMP_GAS_M, HAND_DK)
    else:
        body = shade_body(src, PUMP_HI, PUMP, RIND)
    if body:
        return body
    if src == HI:
        return PUMP_HOT
    if src in (WHITE, MOUTH, MOUTH_DK, MOUTH_HI, TOOTH, TOOTH_DK):
        return CARVE
    return (*src, 255)


def _gengar_necro(src, y):
    body = shade_body(src, COLD_L, COLD_M, COLD_RIM)
    if body:
        return body
    # Olho fica acima da boca. Dente é a fileira de baixo.
    if y <= 16:
        if src == WHITE:
            return EYE_RED
        if src == HI:
            return EYE_RED_HI
        if src in (MOUTH, MOUTH_HI):
            return EYE_RED
        if src == MOUTH_DK:
            return EYE_RED_DK
        return (*src, 255)
    if src in (WHITE, HI):
        return BONE_HI
    if src == TOOTH:
        return BONE
    if src == TOOTH_DK:
        return BONE_DK
    if src == MOUTH_DK:
        return (72, 24, 28, 255)
    return (*src, 255)


def zoom(im: Image.Image, scale: int) -> Image.Image:
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def place(canvas: Image.Image, sprite: Image.Image, box: tuple[int, int, int, int]) -> None:
    x0, y0, x1, y1 = box
    bb = sprite.getbbox()
    crop = sprite.crop(bb)
    scale = 6
    drawn = zoom(crop, scale)
    cell = Image.new("RGBA", (x1 - x0, y1 - y0), (0, 0, 0, 0))
    draw = ImageDraw.Draw(cell)
    tile = 12
    for ty in range(0, cell.height, tile):
        for tx in range(0, cell.width, tile):
            fill = (46, 40, 54, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 26, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    ox = (cell.width - drawn.width) // 2
    oy = (cell.height - drawn.height) // 2
    cell.alpha_composite(drawn, (ox, oy))
    canvas.alpha_composite(cell, (x0, y0))


def board(grid: list[list[tuple[str, Image.Image]]]) -> Image.Image:
    cols = ["Lençol", "Abóbora", "Necrotério"]
    rows = ["Gastly", "Haunter", "Gengar"]
    pad = 16
    head_h = 36
    row_h = 28
    cell_w = 210
    cell_h = 230
    width = pad + 92 + 3 * cell_w + 4 * pad
    height = 58 + head_h + 3 * (row_h + cell_h) + 4 * pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
    draw.text((pad, 16), "Linha Gastly — lençol, abóbora e necrotério", font=font, fill=(244, 236, 220, 255))
    top = 58
    for i, title in enumerate(cols):
        x = pad + 92 + pad + i * (cell_w + pad)
        draw.text((x, top), title, font=font, fill=(244, 236, 220, 255))
    for r, name in enumerate(rows):
        y = top + head_h + r * (row_h + cell_h + pad)
        draw.text((pad, y + 8), name, font=small, fill=(176, 164, 148, 255))
        for c in range(3):
            note, im = grid[r][c]
            x = pad + 92 + pad + c * (cell_w + pad)
            draw.text((x, y), note, font=small, fill=(176, 164, 148, 255))
            place(canvas, im, (x, y + row_h, x + cell_w, y + row_h + cell_h))
    return canvas


def main() -> None:
    haunter = frame(93, 32, 56)
    gengar = frame(94, 32, 40)
    kinds = ("lencol", "abobora", "necroterio")
    notes = {
        "lencol": ("olho e boca vazados", "mãos de pano", "sorriso vazado"),
        "abobora": ("rosto aceso", "cabeça acesa, mãos roxas", "corpo aceso, pontas roxas"),
        "necroterio": ("gás frio, lasca de osso", "mãos de osso", "dentes de osso"),
    }
    species = (
        ("gastly", gastly_frame(), paint_gastly),
        ("haunter", haunter, paint_haunter),
        ("gengar", gengar, paint_gengar),
    )
    grid = []
    for name, base, painter in species:
        row = []
        idx = {"gastly": 0, "haunter": 1, "gengar": 2}[name]
        for kind in kinds:
            im = painter(base, kind)
            zoom(im, 8).save(OUT / f"{name}-hw-{kind}-8x.png")
            row.append((notes[kind][idx], im))
        grid.append(row)
    board(grid).save(OUT / "ghost-linha-halloween-opcoes.png")
    print("ok", OUT / "ghost-linha-halloween-opcoes.png")


if __name__ == "__main__":
    main()
