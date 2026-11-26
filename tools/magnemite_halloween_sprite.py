#!/usr/bin/env python3
"""Skin de Halloween da linha Magnemite.

Recolore a folha base no lugar. A esfera vira casca de abóbora, o olho vira
janela de vela, o parafuso vira caule e as ferraduras ficam ferro fosco, com
as pontas vermelha e azul. No Magnezone a antena é o pavio com a chama na
ponta, e os dois parafusos da cúpula viram vela apagada. Sem shiny e sem
cor de ataque.

  python3 tools/magnemite_halloween_sprite.py
  python3 tools/magnemite_halloween_sprite.py --sheets
"""
from __future__ import annotations

import json
import re
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

P_HI = (255, 214, 112, 255)
P = (232, 124, 28, 255)
P_LO = (176, 68, 12, 255)
P_DK = (104, 36, 8, 255)
PUMPKIN = (P_HI, P, P_LO, P_DK)

STEM_HI = (132, 180, 68, 255)
STEM = (42, 108, 32, 255)
STEM_DK = (18, 58, 16, 255)

CAVITY = (48, 14, 8, 255)
GLOW = (255, 176, 40, 255)
CORE = (255, 252, 220, 255)

IRON_HI = (176, 168, 152, 255)
IRON = (108, 104, 96, 255)
IRON_LO = (64, 60, 56, 255)
IRON_DK = (36, 34, 32, 255)
IRON_RAMP = (IRON_HI, IRON, IRON_LO, IRON_DK)

WAX_HI = (220, 204, 168, 255)
WAX = (168, 144, 104, 255)
WAX_DK = (96, 72, 44, 255)

WICK = (52, 28, 14, 255)
FLAME_EDGE = (255, 112, 24, 255)
FLAME = (255, 188, 48, 255)
FLAME_CORE = (255, 248, 208, 255)
THREAD = (88, 52, 36, 255)
WEB = (232, 226, 210, 255)
CLEAR = (0, 0, 0, 0)

RED = (215, 63, 0, 255)
BLUE = (0, 103, 183, 255)
BLUE_HI = (31, 159, 231, 255)
INK = (0, 0, 0, 255)

TIPS = {
    (215, 63, 0): RED,
    (0, 103, 183): BLUE,
    (31, 159, 231): BLUE_HI,
}
WHITE = (255, 255, 255)
HURT = (255, 231, 159)
GOLD = {(223, 159, 39), (255, 215, 0)}
EYE_RED = {(159, 0, 0), (215, 63, 0)}
LIGHT = (239, 239, 247)

# Metal, do mais claro ao mais escuro. O branco do olho não entra aqui.
METAL = {
    HURT: 0,
    LIGHT: 0,
    (215, 223, 223): 0,
    (191, 199, 199): 1,
    (175, 183, 191): 1,
    (159, 159, 175): 2,
    (127, 143, 151): 2,
    (127, 135, 143): 2,
    (87, 111, 119): 3,
    (71, 103, 111): 3,
    (71, 71, 79): 3,
}
BLUE_METAL = {
    (159, 183, 255): 0,
    (119, 143, 183): 2,
}

ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")
DEXES = (81, 82, 462)


def load_meta():
    text = (ROOT / "js" / "data" / "sprites-meta.js").read_text()
    out = {}
    for dex in DEXES:
        m = re.search(rf"^\s*{dex}: (\{{.*\}}),$", text, re.M)
        if not m:
            raise SystemExit(f"sem meta do dex {dex}")
        out[dex] = json.loads(m.group(1))
    return out


META = load_meta()


def components(pix, w, h):
    seen = set()
    groups = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen:
                continue
            p = pix[x, y]
            if p[3] < 128 or p[:3] == (0, 0, 0):
                continue
            q = deque([(x, y)])
            seen.add((x, y))
            cells = []
            while q:
                cx, cy = q.popleft()
                cells.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if (nx, ny) in seen or not (0 <= nx < w and 0 <= ny < h):
                        continue
                    np = pix[nx, ny]
                    if np[3] < 128 or np[:3] == (0, 0, 0):
                        continue
                    seen.add((nx, ny))
                    q.append((nx, ny))
            groups.append(cells)
    return groups


def cluster(points, dist=2):
    pending = set(points)
    groups = []
    while pending:
        start = pending.pop()
        group = [start]
        wave = [start]
        while wave:
            x, y = wave.pop()
            near = [p for p in pending if max(abs(p[0] - x), abs(p[1] - y)) <= dist]
            for p in near:
                pending.remove(p)
                group.append(p)
                wave.append(p)
        groups.append(group)
    return groups


def level_of(rgb):
    if rgb in TIPS or rgb == WHITE or rgb[:3] == (0, 0, 0):
        return None
    if rgb in METAL:
        return METAL[rgb]
    if rgb in BLUE_METAL:
        return BLUE_METAL[rgb]
    return None


def iron_of(level):
    return IRON_RAMP[min(3, level if level is not None else 2)]


def pumpkin_of(level, x, cx, y, mid_y):
    """Casca. O marrom mais escuro fica só para o gomo, não para a sombra."""
    base = (0, 1, 1, 2)[min(3, 1 if level is None else level)]
    if x > cx and base < 2:
        base += 1
    if y >= mid_y and base < 2:
        base += 1
    return (P_HI, P, P_LO)[base]


def clamp_dark(pix, w, h):
    """Nenhum risco escuro atravessa o corpo. O gomo fica em 2 px."""
    for x in range(w):
        run = []
        for y in range(h + 1):
            dark = y < h and pix[x, y][:3] == P_DK[:3]
            if dark:
                run.append(y)
            elif run:
                if len(run) > 2:
                    for yy in run[2:]:
                        pix[x, yy] = P_LO
                run = []
    for y in range(h):
        run = []
        for x in range(w + 1):
            dark = x < w and pix[x, y][:3] == P_DK[:3]
            if dark:
                run.append(x)
            elif run:
                if len(run) > 2:
                    for xx in run[2:]:
                        pix[xx, y] = P_LO
                run = []


def paint_eye(pix, src, whites):
    """Janela de vela. O branco das bordas vira o buraco; o miolo, a chama."""
    for group in cluster(whites, 2):
        if len(group) == 1:
            pix[group[0]] = CORE
            continue
        cx = sum(p[0] for p in group) / len(group)
        cy = sum(p[1] for p in group) / len(group)
        ranked = sorted(group, key=lambda p: (p[0] - cx) ** 2 + (p[1] - cy) ** 2)
        if len(group) <= 4:
            pix[ranked[0]] = CORE
            for p in ranked[1:]:
                pix[p] = GLOW
        else:
            inner = 1 if len(group) < 8 else 2
            glow_n = max(2, len(group) // 3)
            for i, p in enumerate(ranked):
                if i < inner:
                    pix[p] = CORE
                elif i < inner + glow_n:
                    pix[p] = GLOW
                else:
                    pix[p] = CAVITY
        filled = set(group)
        for x, y in group:
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if (nx, ny) in filled:
                    continue
                if src[nx, ny][3] < 128 or src[nx, ny][:3] != (0, 0, 0):
                    continue
                touches = sum(
                    (nx + dx, ny + dy) in filled
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                )
                if touches >= 3:
                    pix[nx, ny] = CORE
                    filled.add((nx, ny))


def paint_stem(pix, src, cells):
    for x, y in cells:
        rgb = src[x, y][:3]
        if rgb == WHITE or level_of(rgb) == 0:
            pix[x, y] = STEM_HI
        else:
            pix[x, y] = STEM
    if len(cells) >= 3:
        right = max(cells, key=lambda p: (p[0], p[1]))
        if pix[right] != STEM_HI:
            pix[right] = STEM_DK


def paint_iron(pix, src, cells):
    for x, y in cells:
        rgb = src[x, y][:3]
        if rgb in TIPS:
            pix[x, y] = TIPS[rgb]
        else:
            pix[x, y] = iron_of(level_of(rgb))


def foot_row(cells):
    """Os dois tocos de baixo do Magnemite, quando estão grudados na esfera."""
    max_y = max(y for _, y in cells)
    xs = sorted({x for x, y in cells if y == max_y})
    if len(xs) < 2 or len(xs) > 6:
        return []
    if max(xs) - min(xs) < 3:
        return []
    if all(x in xs for x in range(min(xs), max(xs) + 1)):
        return []
    return [(x, max_y) for x in xs]


def add_grooves(pix, shell, eyes):
    if len(shell) < 8:
        return
    shell_set = set(shell)

    def place(x, y):
        pts = []
        for dy in (0, 1, -1):
            if (x, y + dy) in shell_set and pix[x, y + dy] in (P_HI, P, P_LO):
                pts.append((x, y + dy))
            if len(pts) == 2 and abs(pts[0][1] - pts[1][1]) == 1:
                break
        if len(pts) == 2 and abs(pts[0][1] - pts[1][1]) == 1:
            for p in pts:
                pix[p] = P_DK

    if eyes:
        ex = sum(p[0] for p in eyes) / len(eyes)
        ey = int(sum(p[1] for p in eyes) / len(eyes))
        left = min(p[0] for p in eyes) - 1
        right = max(p[0] for p in eyes) + 1
        place(left, ey)
        place(right, ey)
        if pix[left, ey] != P_DK if (left, ey) in shell_set else True:
            place(left - 1, ey - 1)
        if pix[right, ey] != P_DK if (right, ey) in shell_set else True:
            place(right + 1, ey - 1)
    else:
        cx = sum(p[0] for p in shell) / len(shell)
        cy = int(sum(p[1] for p in shell) / len(shell))
        place(int(cx) - 3, cy)
        place(int(cx) + 3, cy)


def paint_sphere_frame(src, dex):
    w, h = src.size
    base = src.load()
    out = src.copy()
    pix = out.load()
    for y in range(h):
        for x in range(w):
            if pix[x, y][3] < 128:
                pix[x, y] = (0, 0, 0, 0)

    groups = components(base, w, h)
    info = []
    for cells in groups:
        colors = [base[x, y][:3] for x, y in cells]
        info.append({
            "cells": cells,
            "n": len(cells),
            "whites": [(x, y) for (x, y), c in zip(cells, colors) if c == WHITE],
            "tips": sum(c in TIPS for c in colors),
            "min_y": min(y for _, y in cells),
            "max_y": max(y for _, y in cells),
            "cx": sum(x for x, _ in cells) / len(cells),
        })

    def only_flash(g):
        cols = {base[x, y][:3] for x, y in g["cells"]}
        return cols <= {WHITE, HURT} and bool(cols)

    # Faísca do golpe: branco e creme soltos, sem metal. Não viram olho.
    for g in info:
        if only_flash(g):
            for x, y in g["cells"]:
                pix[x, y] = base[x, y]

    stem = None
    candidates = [g for g in info if 5 <= g["n"] <= 14 and g["tips"] == 0 and not only_flash(g)]
    if candidates:
        stem = min(candidates, key=lambda g: (g["min_y"], g["cx"]))
    stem_cells = set(stem["cells"]) if stem else set()
    # O brilho solto logo abaixo do parafuso.
    if stem:
        for g in info:
            if g is stem or g["n"] > 2 or g["tips"] or g["whites"]:
                continue
            if stem["max_y"] <= g["min_y"] <= stem["max_y"] + 2 and abs(g["cx"] - stem["cx"]) <= 2:
                stem_cells.update(g["cells"])

    neck = set()
    if stem:
        for g in info:
            if g["cells"][0] in stem_cells or g["tips"] or g["whites"] or g["n"] > 4:
                continue
            if stem["max_y"] < g["min_y"] <= stem["max_y"] + 3 and abs(g["cx"] - stem["cx"]) <= 3:
                neck.update(g["cells"])

    bodies = []
    irons = []
    for g in info:
        if only_flash(g):
            continue
        cells = [p for p in g["cells"] if p not in stem_cells and p not in neck]
        if not cells:
            continue
        if g["tips"] and g["n"] < 18:
            irons.append(cells)
        elif g["n"] >= 15 or len(g["whites"]) >= 2:
            bodies.append(cells)
        elif g["n"] >= 15:
            bodies.append(cells)
        else:
            irons.append(cells)

    if stem_cells:
        paint_stem(pix, base, list(stem_cells))

    for cells in irons:
        paint_iron(pix, base, cells)

    for cells in bodies:
        xs = [x for x, _ in cells]
        ys = [y for _, y in cells]
        cx = sum(xs) / len(xs)
        mid = sum(ys) / len(ys)
        whites = [(x, y) for x, y in cells if base[x, y][:3] == WHITE]
        feet = set(foot_row(cells)) if dex == 81 else set()
        for x, y in cells:
            if (x, y) in feet or (x, y) in whites:
                continue
            rgb = base[x, y][:3]
            if rgb in TIPS:
                pix[x, y] = TIPS[rgb]
            else:
                pix[x, y] = pumpkin_of(level_of(rgb), x, cx, y, mid)
        if whites:
            paint_eye(pix, base, whites)
        if feet:
            paint_iron(pix, base, list(feet))
        shell = [(x, y) for x, y in cells if (x, y) not in whites and (x, y) not in feet]
        add_grooves(pix, shell, whites)

    for x, y in neck:
        rgb = base[x, y][:3]
        pix[x, y] = pumpkin_of(level_of(rgb), x, stem["cx"], y, stem["max_y"])
    clamp_dark(pix, w, h)
    return out


def paint_magnezone_frame(src):
    w, h = src.size
    base = src.load()
    out = src.copy()
    pix = out.load()
    for y in range(h):
        for x in range(w):
            if pix[x, y][3] < 128:
                pix[x, y] = (0, 0, 0, 0)

    groups = components(base, w, h)
    if not groups:
        return out
    groups.sort(key=len, reverse=True)
    main = groups[0]
    xs = [x for x, _ in main]
    ys = [y for _, y in main]
    minx, maxx = min(xs), max(xs)
    miny, maxy = min(ys), max(ys)
    cx = sum(xs) / len(xs)
    cy = sum(ys) / len(ys)
    span = max(4, maxx - minx)

    gold = [(x, y) for x, y in main if base[x, y][:3] in GOLD]
    eye = [(x, y) for x, y in main if base[x, y][:3] in EYE_RED]
    tip = max(gold, key=lambda p: (p[0] - cx) ** 2 + (p[1] - cy) ** 2) if gold else None
    flame = set()
    if tip:
        flame = {p for p in gold if max(abs(p[0] - tip[0]), abs(p[1] - tip[1])) <= 2}
    wick = [p for p in gold if p not in flame]

    wax = set()
    bump_pts = []
    for x, y in main:
        if (x, y) in flame or (x, y) in set(gold) or (x, y) in set(eye):
            continue
        if y > miny + 0.45 * (maxy - miny + 1):
            continue
        if abs(x - cx) < 0.22 * span:
            continue
        bump_pts.append((x, y))
    for group in cluster(bump_pts, 1):
        if 4 <= len(group) <= 16:
            wax.update(group)

    for cells in groups[1:]:
        cols = {base[x, y][:3] for x, y in cells}
        # O brilho do dano usa o amarelo da antena, solto do corpo.
        if cols and cols <= GOLD:
            for x, y in cells:
                pix[x, y] = base[x, y]
            continue
        ccy = sum(y for _, y in cells) / len(cells)
        if ccy < cy and len(cells) <= 12:
            wax.update(cells)
        else:
            paint_iron(pix, base, cells)

    for x, y in main:
        if (x, y) in wax or (x, y) in set(gold) or (x, y) in set(eye):
            continue
        rgb = base[x, y][:3]
        outer = abs(x - cx) > 0.38 * span
        mid_band = miny + 0.28 * (maxy - miny) <= y <= miny + 0.78 * (maxy - miny)
        if rgb in BLUE_METAL and outer:
            pix[x, y] = iron_of(BLUE_METAL[rgb])
            continue
        if rgb not in EYE_RED and outer and mid_band and rgb in METAL and METAL[rgb] <= 1:
            pix[x, y] = iron_of(METAL[rgb])
            continue
        tone = pumpkin_of(level_of(rgb), x, cx, y, cy)
        if y >= cy and tone == P_HI:
            tone = P
        if y >= cy + 0.22 * (maxy - miny) and tone == P:
            tone = P_LO
        pix[x, y] = tone

    if eye:
        paint_eye(pix, base, eye)
        ex = sum(p[0] for p in eye) / len(eye)
        ey = sum(p[1] for p in eye) / len(eye)
        for y in range(int(ey) - 3, int(ey) + 4):
            for x in range(int(ex) - 4, int(ex) + 5):
                if not (0 <= x < w and 0 <= y < h):
                    continue
                if (x, y) in set(eye) or pix[x, y] in (CORE, GLOW, CAVITY, FLAME, FLAME_CORE):
                    continue
                if pix[x, y] in (P_HI, P) and abs(x - ex) <= 3 and not (y < ey - 1):
                    pix[x, y] = P_LO
        shell = [(x, y) for x, y in main if pix[x, y] in (P_HI, P, P_LO) and y < ey]
        add_grooves(pix, shell, eye)

    for x, y in wick:
        pix[x, y] = WICK
    if tip:
        pix[tip] = FLAME
        for x, y in flame:
            if (x, y) == tip:
                continue
            pix[x, y] = FLAME_EDGE if abs(x - tip[0]) >= abs(y - tip[1]) else FLAME
        for x, y in main:
            if base[x, y][:3] != LIGHT:
                continue
            if max(abs(x - tip[0]), abs(y - tip[1])) <= 2:
                pix[x, y] = FLAME_CORE

    for x, y in wax:
        rgb = base[x, y][:3]
        lv = level_of(rgb)
        pix[x, y] = WAX_HI if lv == 0 else WAX_DK if lv == 3 else WAX
    clamp_dark(pix, w, h)
    return out


SHELL = {P_HI[:3], P[:3], P_LO[:3]}
EYE_COL = {CAVITY[:3], GLOW[:3], CORE[:3]}
STEM_COL = {STEM[:3], STEM_HI[:3], STEM_DK[:3]}
IRON_COL = {IRON_HI[:3], IRON[:3], IRON_LO[:3], IRON_DK[:3]}
DARK_COL = {P_DK[:3], CAVITY[:3]}
# O lado direito da tela é a bochecha comida quando o bicho olha para a câmera.
BITE_RIGHT = {0: True, 1: True, 2: True, 3: False, 4: False, 5: False, 6: False, 7: True}


def _pix_groups(pix, w, h, colors):
    seen = set()
    groups = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or pix[x, y][3] < 128 or pix[x, y][:3] not in colors:
                continue
            q = deque([(x, y)])
            seen.add((x, y))
            cells = []
            while q:
                cx, cy = q.popleft()
                cells.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if (nx, ny) in seen or not (0 <= nx < w and 0 <= ny < h):
                        continue
                    if pix[nx, ny][3] < 128 or pix[nx, ny][:3] not in colors:
                        continue
                    seen.add((nx, ny))
                    q.append((nx, ny))
            groups.append(cells)
    return groups


def _can_dark(pix, w, h, x, y):
    """Um pixel escuro a mais não pode passar de 2 no fio."""
    def arm(dx, dy):
        n = 0
        nx, ny = x + dx, y + dy
        while 0 <= nx < w and 0 <= ny < h and pix[nx, ny][3] >= 128 and pix[nx, ny][:3] in DARK_COL:
            n += 1
            nx += dx
            ny += dy
        return n
    return arm(1, 0) + arm(-1, 0) < 2 and arm(0, 1) + arm(0, -1) < 2


def _open(pix, w, h, x, y):
    if not (0 <= x < w and 0 <= y < h):
        return False
    rgb = pix[x, y]
    if rgb[3] < 128:
        return False
    if rgb[:3] in EYE_COL or rgb[:3] in IRON_COL or rgb in (FLAME, FLAME_EDGE, FLAME_CORE, WICK):
        return False
    if rgb[:3] in SHELL or rgb[:3] == (0, 0, 0) or rgb[:3] in STEM_COL:
        pix[x, y] = CLEAR
        return True
    return False


def _chip_stem(pix, w, h, stem, right):
    if len(stem) < 3:
        return
    sign = 1 if right else -1
    rows = {}
    for x, y in stem:
        rows.setdefault(y, []).append(x)
    top = min(rows)
    for y in (top, top + 1):
        xs = rows.get(y)
        if not xs:
            continue
        edge = max(xs) if right else min(xs)
        _open(pix, w, h, edge, y)
        inward = edge - sign
        if (inward, y) in set(stem) and pix[inward, y][:3] in STEM_COL and pix[inward, y] != STEM_HI:
            pix[inward, y] = STEM_DK


def _notch(pix, w, h, shell, right):
    if len(shell) < 8:
        return
    ys = [y for _, y in shell]
    miny, maxy = min(ys), max(ys)
    height = max(1, maxy - miny)
    band = [(x, y) for x, y in shell if miny + 0.08 * height <= y <= miny + 0.62 * height]
    if len(band) < 4:
        return
    edge = max(x for x, _ in band) if right else min(x for x, _ in band)
    sign = 1 if right else -1
    ys_edge = sorted(y for x, y in band if x == edge)
    y0 = ys_edge[len(ys_edge) // 2]
    for x, y in ((edge, y0), (edge, y0 - 1), (edge + sign, y0), (edge + sign, y0 - 1), (edge + sign, y0 + 1)):
        _open(pix, w, h, x, y)
    inner = (edge - sign, y0)
    touches_eye = False
    if 0 <= inner[0] < w and 0 <= inner[1] < h:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = inner[0] + dx, inner[1] + dy
            if 0 <= nx < w and 0 <= ny < h and pix[nx, ny][:3] in EYE_COL:
                touches_eye = True
    if inner in set(shell) and pix[inner][:3] in SHELL and not touches_eye and _can_dark(pix, w, h, *inner):
        pix[inner] = CAVITY


def _main_eye(eye):
    pending = set(eye)
    groups = []
    while pending:
        start = pending.pop()
        group = [start]
        wave = [start]
        while wave:
            x, y = wave.pop()
            near = [p for p in pending if max(abs(p[0] - x), abs(p[1] - y)) <= 1]
            for p in near:
                pending.remove(p)
                group.append(p)
                wave.append(p)
        groups.append(group)
    return max(groups, key=len) if groups else []


def _stitches(pix, shell, eye, right, beside_bite=False):
    """Dois pontos separados. No Magnemite ficam na bochecha oposta; nos outros, ao lado da mordida."""
    if len(shell) < 8:
        return
    edge = max(x for x, _ in shell) if right else min(x for x, _ in shell)
    bright = {p for p in eye if pix[p][:3] in (GLOW[:3], CORE[:3])}
    cands = []
    for x, y in shell:
        dist = (edge - x) if right else (x - edge)
        if beside_bite:
            if not 1 <= dist <= 3:
                continue
        elif abs(x - (min(x2 for x2, _ in shell) if right else max(x2 for x2, _ in shell))) > 2:
            continue
        if any(abs(x - ex) + abs(y - ey) == 1 for ex, ey in bright):
            continue
        if pix[x, y][:3] not in SHELL:
            continue
        cands.append((x, y))
    if len(cands) < 2:
        return
    cands.sort(key=lambda p: p[1])
    a, b = cands[0], cands[-1]
    if abs(a[1] - b[1]) < 3:
        return
    pix[a] = THREAD
    pix[b] = THREAD


def _drip(pix, shell, eye, right, down=0):
    if not eye:
        return
    shell_set = set(shell)
    ey = max(y for _, y in eye)
    ex = sum(x for x, _ in eye) / len(eye)
    colors = (WAX_HI, WAX, WAX_DK)
    placed = []
    if down:
        cx = int(round(ex))
        for y in range(ey + 1, ey + 1 + down):
            if (cx, y) in shell_set and pix[cx, y][:3] in SHELL:
                placed.append((cx, y))
            if len(placed) >= down:
                break
    else:
        sign = 1 if right else -1
        below = [p for p in shell if p[1] == ey + 1 and abs(p[0] - ex) <= 2 and pix[p][:3] in SHELL]
        same = [p for p in shell if p[1] == ey and (p[0] - ex) * sign > 0 and pix[p][:3] in SHELL]
        pool = below or same
        pool.sort(key=lambda p: abs(p[0] - ex))
        placed = pool[:2]
    for i, p in enumerate(placed):
        pix[p] = colors[min(i, 2)]


def _bodies(pix, w, h):
    return [g for g in _pix_groups(pix, w, h, SHELL | EYE_COL) if len(g) >= 8]


def _stem_for(pix, w, h, body):
    stems = _pix_groups(pix, w, h, STEM_COL)
    if not stems or not body:
        return []
    cx = sum(x for x, _ in body) / len(body)
    top = min(y for _, y in body)
    near = []
    for stem in stems:
        scx = sum(x for x, _ in stem) / len(stem)
        sy = max(y for _, y in stem)
        if abs(scx - cx) <= 4 and sy <= top + 2:
            near.append(stem)
    if not near:
        return []
    return min(near, key=lambda s: min(y for _, y in s))


def wear_spheres(pix, w, h, dex, right):
    bodies = _bodies(pix, w, h)
    if not bodies:
        return
    if dex == 81 or len(bodies) == 1:
        body = max(bodies, key=len)
        eye = [p for p in body if pix[p][:3] in EYE_COL]
        shell = [p for p in body if pix[p][:3] in SHELL]
        # A tampinha debaixo do caule fica solta do corpo. Entra no alinhavo.
        minx, maxx = min(x for x, _ in body), max(x for x, _ in body)
        top = min(y for _, y in body)
        for y in range(max(0, top - 4), top):
            for x in range(max(0, minx - 1), min(w, maxx + 2)):
                if pix[x, y][:3] in SHELL:
                    shell.append((x, y))
        _chip_stem(pix, w, h, _stem_for(pix, w, h, body), right)
        _notch(pix, w, h, shell, right)
        _stitches(pix, shell, _main_eye(eye), right, beside_bite=False)
        _drip(pix, shell, _main_eye(eye), right)
        return
    bodies = sorted(bodies, key=lambda g: min(y for _, y in g))
    top = bodies[0]
    lowers = bodies[1:]
    eye = _main_eye([p for p in top if pix[p][:3] in EYE_COL])
    shell = [p for p in top if pix[p][:3] in SHELL]
    _chip_stem(pix, w, h, _stem_for(pix, w, h, top), right)
    _drip(pix, shell, eye, right)
    if not lowers:
        return
    by_x = sorted(lowers, key=lambda g: sum(x for x, _ in g) / len(g))
    # A esfera da direita do bicho leva o alinhavo. De costas, ela está à esquerda da tela.
    stitched = by_x[-1] if right else by_x[0]
    plain = by_x[0] if right else by_x[-1]
    seen = []
    for body, stitches in ((stitched, True), (plain, False)):
        if any(body is other for other in seen):
            continue
        seen.append(body)
        sh = [p for p in body if pix[p][:3] in SHELL]
        ey = [p for p in body if pix[p][:3] in EYE_COL]
        cx = sum(x for x, _ in body) / len(body)
        midx = sum(sum(x for x, _ in g) / len(g) for g in lowers) / len(lowers)
        outer_right = cx >= midx
        _notch(pix, w, h, sh, outer_right)
        if stitches:
            _stitches(pix, sh, ey, outer_right, beside_bite=True)


def _nubs(shell, cx, span):
    if not shell:
        return [], []
    miny = min(y for _, y in shell)
    maxy = max(y for _, y in shell)
    upper = [p for p in shell if p[1] <= miny + 0.25 * max(1, maxy - miny) and abs(p[0] - cx) > 0.28 * span]
    if not upper:
        return [], []

    def side(points, right_side):
        if not points:
            return []
        edge = max(x for x, _ in points) if right_side else min(x for x, _ in points)
        near = [p for p in points if abs(p[0] - edge) <= 2]
        top = min(y for _, y in near)
        # Só o parafuso que se destaca. Não desce pelo ombro.
        return [p for p in near if p[1] <= top + 3]

    left = side([p for p in upper if p[0] < cx], False)
    right = side([p for p in upper if p[0] > cx], True)
    return left, right


def _paint_nub(pix, cells, melt, w, h, outer):
    if len(cells) < 3:
        return
    for x, y in cells:
        if pix[x, y][:3] in SHELL:
            pix[x, y] = WAX
    ys = [y for _, y in cells]
    top = min(ys)
    top_cells = [(x, y) for x, y in cells if y == top]
    if top_cells:
        pix[top_cells[len(top_cells) // 2]] = WAX_HI
    low = max(ys)
    for x, y in cells:
        if y == low and pix[x, y][:3] in (WAX[:3], WAX_HI[:3]):
            pix[x, y] = WAX_DK
    if not melt or not top_cells:
        return
    edge = max(top_cells, key=lambda p: p[0] * outer)
    _open(pix, w, h, edge[0], edge[1])
    _open(pix, w, h, edge[0] + outer, edge[1])
    below = (edge[0], edge[1] + 1)
    if 0 <= below[0] < w and 0 <= below[1] < h and pix[below][:3] in (WAX[:3], WAX_HI[:3], *SHELL):
        pix[below] = WAX_DK


def _web(pix, w, h, foot):
    if len(foot) < 3:
        return
    iron = [p for p in foot if pix[p][:3] in IRON_COL]
    if len(iron) < 3:
        return
    top = min(iron, key=lambda p: (p[1], p[0]))
    corner = [top]
    for nxt in ((top[0] + 1, top[1]), (top[0], top[1] + 1)):
        if nxt in set(iron):
            corner.append(nxt)
    if len(corner) < 2:
        return
    for p in corner[:3]:
        pix[p] = WEB


def wear_magnezone(pix, w, h, right):
    bodies = _bodies(pix, w, h)
    if not bodies:
        return
    body = max(bodies, key=len)
    shell = [p for p in body if pix[p][:3] in SHELL]
    eye = [p for p in body if pix[p][:3] in EYE_COL]
    if len(shell) < 12:
        return
    cx = sum(x for x, _ in shell) / len(shell)
    span = max(4, max(x for x, _ in shell) - min(x for x, _ in shell))
    left, right_nub = _nubs(shell, cx, span)
    _paint_nub(pix, left, melt=not right, w=w, h=h, outer=-1)
    _paint_nub(pix, right_nub, melt=right, w=w, h=h, outer=1)
    # A casca mudou: tira os pixels que viraram cera antes da mordida.
    shell = [p for p in shell if pix[p][:3] in SHELL]
    _notch(pix, w, h, shell, right)
    _drip(pix, shell, _main_eye(eye), right, down=3)
    # Rachadura curta no lado oposto à mordida, no alto da cúpula, em diagonal.
    sign = -1 if right else 1
    ys = [y for _, y in shell]
    top = min(ys)
    height = max(1, max(ys) - top)
    band = [p for p in shell if top + 0.15 * height <= p[1] <= top + 0.45 * height]
    if right:
        edge = min(x for x, _ in band) if band else None
    else:
        edge = max(x for x, _ in band) if band else None
    if edge is not None:
        near = [p for p in band if abs(p[0] - edge) <= 2 and pix[p][:3] in SHELL]
        near.sort(key=lambda p: p[1])
        for a in near:
            b = (a[0] + sign, a[1] + 1)
            if b in set(shell) and pix[b][:3] in SHELL and _can_dark(pix, w, h, *a) and _can_dark(pix, w, h, *b):
                pix[a] = P_DK
                pix[b] = P_DK
                break
    _stitches(pix, [p for p in shell if pix[p][:3] in SHELL], eye, right, beside_bite=True)
    feet = _pix_groups(pix, w, h, IRON_COL)
    cy = sum(y for _, y in body) / len(body)
    feet = [f for f in feet if sum(y for _, y in f) / len(f) > cy and len(f) <= 40]
    if feet:
        web_side = min if right else max
        foot = web_side(feet, key=lambda f: sum(x for x, _ in f) / len(f))
        _web(pix, w, h, foot)


def apply_wear(pix, w, h, dex, direction):
    right = BITE_RIGHT.get(direction, True)
    if dex == 462:
        wear_magnezone(pix, w, h, right)
    else:
        wear_spheres(pix, w, h, dex, right)
    clamp_dark(pix, w, h)


def paint_frame(dex, src, direction=0):
    if dex == 462:
        out = paint_magnezone_frame(src)
    else:
        out = paint_sphere_frame(src, dex)
    apply_wear(out.load(), out.size[0], out.size[1], dex, direction)
    return out


def leftover(src, painted):
    bad = []
    w, h = src.size
    a, b = src.load(), painted.load()
    allowed = {INK[:3], RED[:3], BLUE[:3], BLUE_HI[:3]}
    for y in range(h):
        for x in range(w):
            if a[x, y][3] < 128:
                continue
            rgb = b[x, y][:3]
            if a[x, y][:3] == (0, 0, 0):
                if rgb not in ((0, 0, 0), CORE[:3]):
                    bad.append((x, y, rgb))
            elif rgb == a[x, y][:3] and (a[x, y][:3] in (WHITE, HURT) or a[x, y][:3] in GOLD):
                continue
            elif rgb in METAL or rgb in BLUE_METAL or rgb in GOLD or rgb in EYE_RED or rgb == WHITE or rgb == HURT or rgb == LIGHT:
                if rgb not in allowed:
                    bad.append((x, y, rgb))
    return bad


def frame_of(sheet, col, row, w, h):
    return sheet.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))


def paint_sheet(dex, anim):
    meta = META[dex]["a"][anim]
    w, h, n = meta["w"], meta["h"], meta["n"]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png").convert("RGBA")
    if src.size != (w * n, h * 8):
        raise SystemExit(f"base {dex} {anim} {src.size} != {(w * n, h * 8)}")
    out = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(8):
        for col in range(n):
            fr = frame_of(src, col, row, w, h)
            painted = paint_frame(dex, fr, row)
            missed = leftover(fr, painted)
            if missed:
                raise SystemExit(f"{dex} {anim} dir {row} quadro {col}: sobrou {missed[:6]}")
            out.paste(painted, (col * w, row * h))
    return out


def to_paletted(im):
    im = im.convert("RGBA")
    colors = {(0, 0, 0, 0)}
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            colors.add(px[x, y])
    ordered = [(0, 0, 0, 0)] + sorted(c for c in colors if c[3])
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


# A espectral aprovada. O ferro, o brilho do dano e o amarelo solto da faísca ficam.
SHINY = {
    P_HI[:3]: (196, 244, 150),
    P[:3]: (40, 168, 80),
    P_LO[:3]: (16, 92, 44),
    P_DK[:3]: (8, 44, 22),
    STEM_HI[:3]: (196, 160, 232),
    STEM[:3]: (96, 48, 132),
    STEM_DK[:3]: (44, 20, 68),
    CAVITY[:3]: (44, 8, 32),
    GLOW[:3]: (255, 72, 164),
    CORE[:3]: (255, 214, 236),
    WICK[:3]: (48, 16, 32),
    FLAME_EDGE[:3]: (220, 36, 120),
    FLAME[:3]: (255, 112, 176),
    FLAME_CORE[:3]: (255, 220, 240),
    RED[:3]: (255, 176, 40),
    BLUE[:3]: (72, 216, 255),
    BLUE_HI[:3]: (186, 244, 255),
    WAX_HI[:3]: (244, 214, 224),
    WAX[:3]: (188, 132, 156),
    WAX_DK[:3]: (112, 64, 84),
    THREAD[:3]: (72, 36, 88),
    WEB[:3]: (214, 206, 232),
}
SHINY_KEEP = {
    (0, 0, 0),
    IRON_HI[:3], IRON[:3], IRON_LO[:3], IRON_DK[:3],
    WHITE, HURT,
    (223, 159, 39), (255, 215, 0),
}


def recolor_shiny(im):
    out = im.copy()
    px = out.load()
    missing = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0 or (r, g, b) in SHINY_KEEP:
                continue
            nxt = SHINY.get((r, g, b))
            if nxt is None:
                missing.add((r, g, b))
                continue
            px[x, y] = (*nxt, 255)
    if missing:
        raise SystemExit(f"shiny sem mapa para {sorted(missing)}")
    return out


def save_sheet(dex, anim, im):
    meta = META[dex]["a"][anim]
    w, h, n = meta["w"], meta["h"], meta["n"]
    if im.size != (w * n, h * 8):
        raise SystemExit(f"folha {dex} {anim} {im.size}")
    dest = ROOT / "assets" / "pokemon" / str(dex) / "halloween" / f"{anim}.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    to_paletted(im).save(dest)
    shiny = ROOT / "assets" / "pokemon" / str(dex) / "halloween" / "s" / f"{anim}.png"
    shiny.parent.mkdir(parents=True, exist_ok=True)
    to_paletted(recolor_shiny(im)).save(shiny)
    print(dest.relative_to(ROOT), im.size)


def preview_idle():
    OUT.mkdir(parents=True, exist_ok=True)
    names = {81: "magnemite", 82: "magneton", 462: "magnezone"}
    zoom = 6
    for dex, name in names.items():
        meta = META[dex]["a"]["Idle"]
        w, h = meta["w"], meta["h"]
        src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
        sheet = Image.new("RGBA", (w * zoom * 8 + 28, h * zoom), (18, 14, 22, 255))
        for row in range(8):
            fr = frame_of(src, 0, row, w, h)
            painted = paint_frame(dex, fr, row)
            missed = leftover(fr, painted)
            if missed:
                raise SystemExit(f"{name} dir {row}: sobrou {missed[:8]}")
            sheet.paste(
                painted.resize((w * zoom, h * zoom), Image.NEAREST),
                (row * (w * zoom + 4), 0),
            )
        path = OUT / f"{name}-halloween-idle-dirs.png"
        sheet.save(path)
        print(path)


def main():
    import sys
    if "--preview" in sys.argv or "--sheets" not in sys.argv:
        preview_idle()
    if "--sheets" not in sys.argv:
        return
    for dex in DEXES:
        for anim in ANIMS:
            save_sheet(dex, anim, paint_sheet(dex, anim))


if __name__ == "__main__":
    main()
