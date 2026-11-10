#!/usr/bin/env python3
"""Lençol de Halloween da linha Gastly, Haunter e Gengar.

A nuvem do Gastly é fumaça vermelha. O rosto continua lençol: um olho
rasgado do lado esquerdo dele, a boca em chama, remendo e alinhavo.
Haunter e Gengar são lençol por inteiro. O olho são é vermelho e o outro
é rasgo. Haunter fura o pano com as mãos e perde a ponta de um dedo.
Gengar corta a ponta do meio e rasga o sorriso.

O shiny Luar troca o pano para azul e o vermelho para ciano.
Parte da folha base, no mesmo tamanho.

  python3 tools/ghost_lencol_sprite.py
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image

import gastly_halloween_opcoes as gastly_base
import ghost_halloween_opcoes as ghost_base

ROOT = Path(__file__).resolve().parents[1]

SHEETS = {
    92: {
        "Idle": (48, 56, 6), "Walk": (48, 64, 12), "Attack": (64, 80, 13),
        "Shoot": (48, 64, 11), "Charge": (40, 56, 10), "Hurt": (56, 64, 2),
        "Faint": (56, 64, 2),
    },
    93: {
        "Idle": (32, 56, 4), "Walk": (32, 56, 10), "Attack": (72, 80, 12),
        "Shoot": (56, 56, 12), "Charge": (40, 56, 10), "Hurt": (40, 64, 2),
        "Faint": (40, 64, 2),
    },
    94: {
        "Idle": (32, 40, 8), "Walk": (32, 40, 4), "Attack": (72, 80, 11),
        "Shoot": (56, 64, 12), "Charge": (32, 40, 10), "Hurt": (48, 56, 2),
        "Faint": (32, 40, 4),
    },
}
ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")

GAS = {(183, 151, 223), (143, 103, 191), (87, 47, 159)}
WHITE = (255, 255, 255)
HI = (191, 207, 247)
MOUTH = (215, 63, 0)
MOUTH_DK = (159, 0, 0)
MOUTH_HI = (255, 135, 95)
MOUTH_COLS = {MOUTH, MOUTH_DK, MOUTH_HI}
TOOTH_COLS = {(103, 135, 175), (55, 63, 143)}
FACE_COLS = {(0, 0, 0), WHITE, HI, MOUTH, MOUTH_DK, MOUTH_HI}

SHEET_L = (244, 240, 228, 255)
SHEET_M = (188, 180, 164, 255)
SHEET_RIM = (96, 90, 82, 255)
SMOKE_OF = {
    (183, 151, 223): (255, 132, 80, 255),
    (143, 103, 191): (188, 36, 32, 255),
    (87, 47, 159): (116, 16, 22, 255),
}
FLAME_OF = {
    MOUTH_DK: (112, 12, 16, 255),
    MOUTH: (210, 36, 24, 255),
    MOUTH_HI: (255, 176, 112, 255),
}
EYE = (204, 28, 28, 255)
EYE_DK = (120, 12, 18, 255)
EYE_LIT = (240, 64, 48, 255)
EYE_GLINT = (255, 188, 168, 255)
PATCH = (164, 122, 88, 255)
PATCH_DK = (116, 82, 58, 255)
THREAD = (48, 36, 40, 255)
FRAY = (236, 228, 208, 255)
HOLE = (18, 14, 22, 255)
CLEAR = (0, 0, 0, 0)

# Lado esquerdo do Pokémon. Na frente (dir 0) isso é a direita da imagem.
DAMAGE_RIGHT = {0: True, 1: True, 2: True, 3: False, 4: False, 5: False, 6: False, 7: True}
NEAR4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
NEAR8 = NEAR4 + ((1, 1), (-1, 1), (1, -1), (-1, -1))


def inside(w, h, x, y):
    return 0 <= x < w and 0 <= y < h


def components(cells):
    pending = set(cells)
    out = []
    while pending:
        start = pending.pop()
        q = deque([start])
        comp = []
        while q:
            x, y = q.popleft()
            comp.append((x, y))
            for dx, dy in NEAR8:
                n = (x + dx, y + dy)
                if n in pending:
                    pending.remove(n)
                    q.append(n)
        out.append(comp)
    return out


def collect(fr: Image.Image):
    w, h = fr.size
    src = fr.load()
    gas, white, hi, mouth, tooth = set(), [], [], [], []
    for y in range(h):
        for x in range(w):
            p = src[x, y]
            if p[3] == 0:
                continue
            rgb = p[:3]
            if rgb in GAS:
                gas.add((x, y))
            elif rgb == WHITE:
                white.append((x, y))
            elif rgb == HI:
                hi.append((x, y))
            elif rgb in MOUTH_COLS:
                mouth.append((x, y))
            elif rgb in TOOTH_COLS:
                tooth.append((x, y))
    return gas, white, hi, mouth, tooth


def smoke_pixels(fr: Image.Image) -> set[tuple[int, int]]:
    """Toda a nuvem, menos o rosto e duas camadas de gás em volta dele."""
    w, h = fr.size
    src = fr.load()
    gas, face = set(), set()
    for y in range(h):
        for x in range(w):
            p = src[x, y]
            if not p[3]:
                continue
            if p[:3] in SMOKE_OF:
                gas.add((x, y))
            elif p[:3] in FACE_COLS:
                face.add((x, y))
    cloth = set(face)
    for _ in range(2):
        grown = set(cloth)
        for x, y in cloth:
            for dx, dy in NEAR4:
                n = (x + dx, y + dy)
                if n in gas or n in face:
                    grown.add(n)
        cloth = grown
    return gas - cloth


def paint_frame(fr: Image.Image, dex: int, direction: int) -> Image.Image:
    if dex == 92:
        im = gastly_base.paint(fr, "lencol")
    elif dex == 93:
        im = ghost_base.paint_haunter(fr, "lencol")
    else:
        im = ghost_base.paint_gengar(fr, "lencol")
    px = im.load()
    w, h = im.size
    gas, white, hi, mouth, tooth = collect(fr)
    src = fr.load()
    right = DAMAGE_RIGHT[direction]

    if dex == 92:
        for x, y in smoke_pixels(fr):
            if px[x, y][3] == 0:
                continue
            tone = SMOKE_OF.get(src[x, y][:3])
            if tone is not None:
                px[x, y] = tone
        _gastly_marks(px, src, gas, white, hi, mouth, right, direction, w, h)
    elif dex == 93:
        _haunter_marks(px, src, fr, gas, white, hi, mouth, right, direction, w, h)
    else:
        _gengar_marks(px, src, gas, white, hi, mouth, tooth, right, direction, w, h)
    return im


def _merge_eyes(eyes):
    """Junta o brilho que ficou solto da pupila. Dois olhos separados continuam dois."""
    groups = [set(e) for e in eyes if e]
    changed = True
    while changed:
        changed = False
        for i in range(len(groups)):
            for j in range(i + 1, len(groups)):
                close = any(max(abs(a[0] - b[0]), abs(a[1] - b[1])) <= 2 for a in groups[i] for b in groups[j])
                if close:
                    groups[i] |= groups[j]
                    del groups[j]
                    changed = True
                    break
            if changed:
                break
    return [list(g) for g in groups]


def _split_eyes(eyes, right, direction):
    if not eyes:
        return [], []
    # De perfil só um olho aparece. O maior é ele; um ponto solto não rouba o rasgo.
    if direction in (2, 3, 5, 6):
        main = max(eyes, key=len)
        if direction in (2, 3):
            return main, []
        return [], main
    if len(eyes) == 1:
        only = eyes[0]
        return (only, []) if right else ([], only)
    eyes = sorted(eyes, key=lambda c: sum(p[0] for p in c) / len(c))
    return (eyes[-1], eyes[0]) if right else (eyes[0], eyes[-1])


def _flame_and_pupils(mouth):
    if not mouth:
        return set(), []
    groups = components(mouth)
    groups.sort(key=len, reverse=True)
    flame = set(groups[0])
    fy = sum(p[1] for p in flame) / len(flame)
    pupils = []
    for group in groups[1:]:
        gy = sum(p[1] for p in group) / len(group)
        if gy >= fy - 2:
            flame.update(group)
        else:
            pupils.append(group)
    return flame, pupils


def _attach(eyes, extras):
    if not eyes:
        return eyes
    out = [list(e) for e in eyes]
    for group in extras:
        cx = sum(p[0] for p in group) / len(group)
        cy = sum(p[1] for p in group) / len(group)
        host = min(
            out,
            key=lambda e: abs(sum(p[0] for p in e) / len(e) - cx) + abs(sum(p[1] for p in e) / len(e) - cy),
        )
        host.extend(group)
    return out


def _rip(eye, right, gas):
    """Rasgo curto na borda de fora. O resto do olho fecha em pano."""
    eye_set = set(eye)
    if not eye_set:
        return set()
    side = 1 if right else -1
    rows = {}
    for p in eye_set:
        rows.setdefault(p[1], []).append(p)
    ys = sorted(rows)
    if len(eye_set) <= 8:
        holes = set(rows[ys[0]])
        if len(ys) > 1:
            outer = max(rows[ys[1]], key=lambda p: p[0] * side)
            inward = (outer[0] - side, outer[1])
            holes.add(inward if inward in eye_set else outer)
        return holes
    start_y = next((y for y in ys if len(rows[y]) >= 2), ys[0])
    start = max(rows[start_y], key=lambda p: p[0] * side)
    if len(eye_set) < 14:
        holes = {start}
        for dy in (1, 2):
            for dx in (0, -side):
                p = (start[0] + dx, start[1] + dy)
                if p in eye_set:
                    holes.add(p)
        return holes
    holes = set()
    for dy in range(3):
        p = (start[0], start[1] + dy)
        if p in eye_set:
            holes.add(p)
        out = (start[0] + side, start[1] + dy)
        if dy < 2 and out in gas:
            holes.add(out)
    return holes


def _gastly_marks(px, src, gas, white, hi, mouth, right, direction, w, h):
    flame, pupils = _flame_and_pupils(mouth)
    ys = sorted(p[1] for p in white + hi)
    # O grosso dos olhos, sem o branco solto da boca. A chama fica abaixo disso.
    eye_max = ys[int((len(ys) - 1) * 0.8)] if ys else -1
    if flame and min(p[1] for p in flame) <= eye_max:
        pupils = pupils + [list(flame)]
        flame = set()
    flame_top = min((p[1] for p in flame), default=999)
    eyes = []
    for comp in components(white + hi):
        kept = [p for p in comp if p[1] < flame_top]
        if kept:
            eyes.append(kept)
    eyes = _merge_eyes(_attach(eyes, pupils))
    damaged, _intact = _split_eyes(eyes, right, direction)
    holes = _rip(damaged, right, gas)
    for x, y in damaged:
        if (x, y) not in holes:
            px[x, y] = SHEET_L
    for x, y in holes:
        if inside(w, h, x, y) and px[x, y][3]:
            px[x, y] = HOLE
    for x, y in flame:
        px[x, y] = FLAME_OF[src[x, y][:3]]
    _patch_beside(px, gas, flame, right, w, h)
    _knot(px, gas, right, w, h)


def _cloth(px, x, y):
    return px[x, y][3] and px[x, y][:3] in (
        SHEET_L[:3], SHEET_M[:3], SHEET_RIM[:3],
        (255, 132, 80), (188, 36, 32), (116, 16, 22),
    )


def _patch_beside(px, gas, anchor, right, w, h):
    if not anchor:
        return
    side = 1 if right else -1
    edge = max(anchor, key=lambda p: (p[0] * side, p[1]))
    spots = [(1, 1), (2, 1), (0, 2), (1, 2), (1, 3)]
    blob = []
    for dx, dy in spots:
        x, y = edge[0] + dx * side, edge[1] + dy
        if inside(w, h, x, y) and (x, y) in gas and _cloth(px, x, y) and (x, y) not in anchor:
            blob.append((x, y))
    if len(blob) < 3:
        return
    for i, p in enumerate(blob):
        px[p] = PATCH_DK if i == 3 else PATCH
    for dx, dy in ((1, 0), (-1, 2)):
        x, y = edge[0] + dx * side, edge[1] + dy
        if inside(w, h, x, y) and _cloth(px, x, y) and (x, y) not in blob and (x, y) not in anchor:
            px[x, y] = THREAD


def _knot(px, gas, right, w, h):
    smoke = [p for p in gas if px[p][:3] in ((255, 132, 80), (188, 36, 32), (116, 16, 22))]
    if not smoke:
        return
    tip = min(smoke, key=lambda p: (p[1], -p[0] if right else p[0]))
    if tip[1] > 6:
        return
    px[tip] = CLEAR
    ix, iy = tip[0] - (1 if right else -1), tip[1]
    if inside(w, h, ix, iy) and (ix, iy) in gas and px[ix, iy][3]:
        px[ix, iy] = (116, 16, 22, 255)


def _red(px, src, eye, dex):
    for x, y in eye:
        rgb = src[x, y][:3]
        if rgb == HI:
            px[x, y] = EYE_GLINT
        elif rgb == MOUTH_DK:
            px[x, y] = EYE_DK
        elif rgb == MOUTH:
            px[x, y] = EYE
        elif rgb == MOUTH_HI or (dex == 94 and rgb == WHITE):
            px[x, y] = EYE_LIT
        else:
            px[x, y] = EYE


def _close_rip(px, src, eye, right, gas, w, h):
    holes = _rip(eye, right, gas)
    for x, y in eye:
        if (x, y) not in holes:
            px[x, y] = SHEET_L
    for x, y in holes:
        if inside(w, h, x, y) and px[x, y][3]:
            px[x, y] = HOLE


def _haunter_marks(px, src, fr, gas, white, hi, mouth, right, direction, w, h):
    flame, pupils = _flame_and_pupils(mouth)
    eyes = _merge_eyes(_attach(components(white + hi), pupils))
    damaged, intact = _split_eyes(eyes, right, direction)
    _red(px, src, intact, 93)
    _close_rip(px, src, damaged, right, gas, w, h)
    if len(eyes) >= 2:
        _forehead(px, eyes, w, h)
    _haunter_hands(px, fr, right, w, h)


def _forehead(px, eyes, w, h):
    a, b = sorted(eyes, key=lambda e: sum(p[0] for p in e) / len(e))[:2]
    x0 = int(sum(p[0] for p in a) / len(a))
    x1 = int(sum(p[0] for p in b) / len(b))
    y = min(min(p[1] for p in a), min(p[1] for p in b)) - 3
    spots = [(x0 + 2, y), ((x0 + x1) // 2, y + 2), (x1 - 2, y + 1)]
    placed = []
    for x, yy in spots:
        if not inside(w, h, x, yy):
            continue
        if px[x, yy][:3] not in (SHEET_L[:3], SHEET_M[:3]):
            continue
        if any(abs(x - ox) + abs(yy - oy) <= 1 for ox, oy in placed):
            continue
        px[x, yy] = THREAD
        placed.append((x, yy))


def _haunter_hands(px, fr, right, w, h):
    parts = ghost_base.purple_parts(fr)
    if len(parts) < 2:
        return
    hands = []
    for part in parts[1:]:
        if len(part) >= 8:
            hands.append(part)
    body_x = w / 2
    for hand in hands:
        hx = sum(p[0] for p in hand) / len(hand)
        outward = 1 if hx >= body_x else -1
        top = min(p[1] for p in hand)
        row = [p for p in hand if p[1] == top]
        if not row:
            continue
        outer = max(row, key=lambda p: p[0] * outward)
        px[outer] = HOLE
        fx, fy = outer[0] + outward, outer[1] + 1
        if inside(w, h, fx, fy) and (fx, fy) in hand and px[fx, fy][3]:
            px[fx, fy] = FRAY
        if (outward > 0) != right:
            continue
        outer_x = max((p[0] for p in hand), default=None) if outward > 0 else min((p[0] for p in hand), default=None)
        col = [p for p in hand if p[0] == outer_x]
        if not col:
            continue
        tip = max(col, key=lambda p: p[1])
        px[tip] = CLEAR
        for nx, ny in ((tip[0], tip[1] + 1), (tip[0] + outward, tip[1])):
            if inside(w, h, nx, ny) and px[nx, ny][:3] == (0, 0, 0):
                px[nx, ny] = CLEAR
        ax, ay = tip[0], tip[1] - 1
        if (ax, ay) in hand and px[ax, ay][3]:
            px[ax, ay] = HOLE
        rx, ry = tip[0], tip[1] - 2
        if (rx, ry) in hand and px[rx, ry][:3] in (SHEET_L[:3], SHEET_M[:3]):
            px[rx, ry] = SHEET_RIM


def _gengar_marks(px, src, gas, white, hi, mouth, tooth, right, direction, w, h):
    tooth_top = min((p[1] for p in tooth), default=999)
    upper = [p for p in white + hi + mouth if p[1] < tooth_top]
    eyes = _merge_eyes(components(upper) if upper else [])
    damaged, intact = _split_eyes(eyes, right, direction)
    _red(px, src, intact, 94)
    _close_rip(px, src, damaged, right, gas, w, h)
    grin = tooth + [p for p in mouth + white + hi if p[1] >= tooth_top]
    if grin:
        side = 1 if right else -1
        edge = max(grin, key=lambda p: (p[0] * side, p[1]))
        for dx, dy in ((1, 0), (1, 1), (2, 1)):
            x, y = edge[0] + dx * side, edge[1] + dy
            # O sorriso rompe o contorno: pano e a linha preta da borda.
            if inside(w, h, x, y) and px[x, y][3] and (px[x, y][:3] == (0, 0, 0) or (x, y) in gas):
                px[x, y] = HOLE
        for dx, dy in ((0, -2), (2, -1), (4, -2)):
            x, y = edge[0] + dx * side, edge[1] + dy
            if inside(w, h, x, y) and px[x, y][:3] in (SHEET_L[:3], SHEET_M[:3], SHEET_RIM[:3]):
                px[x, y] = THREAD
        _patch_from(px, gas, edge, side, w, h)
    _cut_spike(px, w, h, right)


def _patch_from(px, gas, edge, side, w, h):
    spots = [(0, 3), (1, 3), (0, 4), (1, 4), (2, 5)]
    blob = []
    for dx, dy in spots:
        x, y = edge[0] + dx * side, edge[1] + dy
        if inside(w, h, x, y) and (x, y) in gas and px[x, y][:3] in (SHEET_L[:3], SHEET_M[:3], SHEET_RIM[:3]):
            blob.append((x, y))
    for i, p in enumerate(blob):
        px[p] = PATCH_DK if i == 0 else PATCH


def _cut_spike(px, w, h, right):
    """Corta a ponta do meio quando ela é um pico fino, não a cabeça redonda."""
    opaque = {(x, y) for y in range(h) for x in range(w) if px[x, y][3]}
    if len(opaque) < 8:
        return
    xs = [x for x, y in opaque if y < h * 0.45]
    if not xs:
        return
    cx = (min(xs) + max(xs)) / 2
    near = [p for p in opaque if abs(p[0] - cx) <= 4 and p[1] <= 10]
    if not near:
        return
    tip = min(near, key=lambda p: (p[1], abs(p[0] - cx)))
    row = [p for p in opaque if p[1] == tip[1] and abs(p[0] - tip[0]) <= 3]
    if len(row) > 2:
        return
    # Só corta se houver outras pontas dos dois lados. De perfil a cabeça
    # redonda não perde um pixel no meio do nada.
    tops = {}
    for x, y in opaque:
        if y <= 10:
            tops[x] = min(tops.get(x, 99), y)
    peaks = []
    seen = set()
    for x, y in tops.items():
        if x in seen:
            continue
        left = x
        while left - 1 in tops and tops[left - 1] == y:
            left -= 1
        right_x = x
        while right_x + 1 in tops and tops[right_x + 1] == y:
            right_x += 1
        for k in range(left, right_x + 1):
            seen.add(k)
        if tops.get(left - 1, 99) > y and tops.get(right_x + 1, 99) > y:
            peaks.append((left + right_x) / 2)
    if not any(x < tip[0] - 2 for x in peaks) or not any(x > tip[0] + 2 for x in peaks):
        return
    side = 1 if right else -1
    cap = [tip]
    for dx in (-1, 0, 1):
        p = (tip[0] + dx, tip[1] + 1)
        if p in opaque:
            cap.append(p)
    for x, y in cap:
        px[x, y] = CLEAR
    base_y = tip[1] + 2
    for dx, color in ((-side, SHEET_L), (0, SHEET_RIM), (side, HOLE)):
        x, y = tip[0] + dx, base_y
        if inside(w, h, x, y) and px[x, y][3] and px[x, y][:3] != (0, 0, 0):
            px[x, y] = color


# Shiny Luar. O rasgo, o alinhavo e o contorno ficam. O pano vira azul de luar
# e o vermelho (fumaça, chama, olho são) vira ciano.
LUAR_KEEP = {(0, 0, 0), (18, 14, 22), (42, 36, 48), (48, 36, 40)}
LUAR = {
    (244, 240, 228): (214, 232, 244),
    (188, 180, 164): (156, 180, 196),
    (96, 90, 82): (64, 88, 108),
    (255, 252, 244): (236, 248, 255),
    (236, 228, 208): (210, 228, 236),
    (255, 132, 80): (128, 228, 255),
    (188, 36, 32): (20, 148, 188),
    (116, 16, 22): (8, 64, 96),
    (210, 36, 24): (24, 168, 200),
    (112, 12, 16): (8, 72, 100),
    (255, 176, 112): (186, 248, 255),
    (204, 28, 28): (16, 160, 196),
    (120, 12, 18): (8, 64, 92),
    (240, 64, 48): (72, 210, 232),
    (255, 188, 168): (200, 248, 255),
    (164, 122, 88): (96, 118, 132),
    (116, 82, 58): (56, 74, 88),
}


def apply_luar(im: Image.Image) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0 or (r, g, b) in LUAR_KEEP:
                continue
            nxt = LUAR.get((r, g, b))
            if nxt is None:
                missing.add((r, g, b))
                continue
            px[x, y] = (*nxt, 255)
    if missing:
        raise SystemExit(f"luar sem mapa para {sorted(missing)}")
    return out


def to_paletted(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    colors = {(0, 0, 0, 0)}
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            colors.add(px[x, y])
    ordered = [(0, 0, 0, 0)] + sorted(c for c in colors if c[3])
    if len(ordered) > 256:
        raise SystemExit(f"paleta {len(ordered)} > 256")
    index = {c: i for i, c in enumerate(ordered)}
    pal = []
    for r, g, b, _a in ordered:
        pal.extend((r, g, b))
    pal.extend([0, 0, 0] * (256 - len(ordered)))
    out = Image.new("P", im.size)
    out.putpalette(pal)
    dst = out.load()
    for y in range(im.height):
        for x in range(im.width):
            dst[x, y] = index[px[x, y]]
    out.info["transparency"] = 0
    return out


def build(dex: int, anim: str) -> Image.Image:
    w, h, n = SHEETS[dex][anim]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png").convert("RGBA")
    if src.size != (w * n, h * 8):
        raise SystemExit(f"{dex} {anim} {src.size} != {(w * n, h * 8)}")
    out = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(8):
        for col in range(n):
            fr = src.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
            out.paste(paint_frame(fr, dex, row), (col * w, row * h))
    return out


def main() -> None:
    for dex in (92, 93, 94):
        dest = ROOT / "assets" / "pokemon" / str(dex) / "halloween"
        shiny = dest / "s"
        dest.mkdir(parents=True, exist_ok=True)
        shiny.mkdir(parents=True, exist_ok=True)
        for anim in ANIMS:
            sheet = build(dex, anim)
            to_paletted(sheet).save(dest / f"{anim}.png", optimize=True)
            to_paletted(apply_luar(sheet)).save(shiny / f"{anim}.png", optimize=True)
            w, h, n = SHEETS[dex][anim]
            for folder in (dest, shiny):
                got = Image.open(folder / f"{anim}.png")
                if got.size != (w * n, h * 8) or got.mode != "P" or got.info.get("transparency") != 0:
                    raise SystemExit(f"saiu {folder} {anim} {got.size} {got.mode} {got.info.get('transparency')}")
            print(dex, anim, "normal+luar", (w * n, h * 8))
    print("ok")


if __name__ == "__main__":
    main()
