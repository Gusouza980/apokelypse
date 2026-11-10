#!/usr/bin/env python3
"""Skin de Halloween da linha Squirtle: zumbi com casco-lanterna.

Recolore a folha base no lugar. Mesma grade do sprite original.
  python3 tools/squirtle_halloween_sprite.py          # folhas + prévia
  python3 tools/squirtle_halloween_sprite.py preview  # só a prévia do Idle

Saída: assets/pokemon/{7,8,9}/halloween/{Anim}.png
       assets/pokemon/{7,8,9}/halloween/s/{Anim}.png
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")
DEXES = (7, 8, 9)

FLESH_HI = (176, 188, 150, 255)
FLESH = (104, 124, 98, 255)
FLESH_LO = (58, 72, 60, 255)
FLESH_DK = (32, 40, 36, 255)
FLESH_RAMP = (FLESH_HI, FLESH, FLESH_LO, FLESH_DK)
DRIED = (198, 196, 164, 255)
DRIED_LO = (146, 140, 108, 255)
BRUISE = (112, 62, 78, 255)
SOCKET = (14, 4, 8, 255)
RAW = (156, 52, 46, 255)
HOLE = (26, 6, 10, 255)
P_HI = (255, 214, 120, 255)
P_MID = (232, 126, 28, 255)
P_LO = (186, 72, 12, 255)
P_DK = (112, 36, 8, 255)
STEM = (46, 110, 36, 255)
STEM_DK = (22, 64, 18, 255)
GLOW = (255, 236, 140, 255)
GLOW_HOT = (255, 176, 48, 255)
GLOW_CORE = (255, 252, 230, 255)
CREAM = (255, 228, 168, 255)
CREAM_LO = (214, 168, 96, 255)
SEAM = (160, 96, 48, 255)
INK = (0, 0, 0, 255)
TOOTH = (232, 220, 196, 255)
SPRAY = (255, 214, 140, 255)

BODY = {
    7: {(127, 207, 255): 0, (31, 159, 231): 1, (0, 103, 183): 2,
        (215, 223, 223): 0, (127, 143, 151): 2},
    8: {(135, 159, 255): 0, (87, 103, 183): 2},
    9: {(103, 135, 175): 0, (79, 95, 151): 1, (55, 63, 143): 2},
}
# Marrom que pode ser casco. Pedaço pequeno na cara vira olho oco ou boca.
SHELL_COL = {
    7: {(191, 119, 39), (223, 175, 103), (175, 183, 191)},
    8: {(175, 103, 31), (223, 175, 103), (119, 63, 0), (223, 119, 31), (255, 151, 71)},
    9: {(119, 63, 0), (175, 103, 31)},
}
SHELL_TONE = {
    7: {(191, 119, 39): P_MID, (223, 175, 103): P_HI, (175, 183, 191): P_LO},
    8: {(119, 63, 0): P_DK, (175, 103, 31): P_LO, (223, 119, 31): P_MID,
        (255, 151, 71): P_HI, (223, 175, 103): P_HI},
    9: {(119, 63, 0): P_LO, (175, 103, 31): P_MID},
}
BELLY = {(255, 231, 159)}
BELLY_TAN = {9: {(223, 175, 103)}}
MOUTH = {(215, 63, 0)}
EYE_RED = {(159, 0, 0)}
EYE_PEACH = {(255, 135, 95)}
WHITE = (255, 255, 255)
GRAY = (183, 191, 199)
TUFT = (183, 207, 255)
FACE_ROWS = {0, 1, 7}
BACK_ROWS = {3, 4, 5}

# Shiny: carne roxa, casco verde espectral. Os buracos ficam no mesmo pixel.
SHINY = {
    FLESH_HI[:3]: (214, 176, 228, 255),
    FLESH[:3]: (150, 96, 176, 255),
    FLESH_LO[:3]: (96, 48, 128, 255),
    FLESH_DK[:3]: (52, 24, 72, 255),
    DRIED[:3]: (214, 186, 228, 255),
    DRIED_LO[:3]: (160, 120, 184, 255),
    BRUISE[:3]: (120, 48, 96, 255),
    RAW[:3]: (168, 48, 112, 255),
    P_HI[:3]: (186, 255, 150, 255),
    P_MID[:3]: (64, 190, 72, 255),
    P_LO[:3]: (24, 120, 48, 255),
    P_DK[:3]: (12, 64, 28, 255),
    CREAM[:3]: (230, 210, 245, 255),
    CREAM_LO[:3]: (186, 150, 214, 255),
    SEAM[:3]: (120, 64, 112, 255),
    GLOW[:3]: (210, 255, 186, 255),
    GLOW_HOT[:3]: (120, 220, 90, 255),
    GLOW_CORE[:3]: (236, 255, 220, 255),
    SPRAY[:3]: (186, 240, 150, 255),
    TOOTH[:3]: (236, 220, 245, 255),
    STEM[:3]: (36, 90, 48, 255),
    STEM_DK[:3]: (16, 52, 28, 255),
}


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


def components(points):
    left = set(points)
    out = []
    while left:
        start = left.pop()
        stack = [start]
        comp = {start}
        while stack:
            x, y = stack.pop()
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n in left:
                    left.remove(n)
                    comp.add(n)
                    stack.append(n)
        out.append(comp)
    return out


def neighbors(x, y):
    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        yield x + a, y + b


def flesh_at(level, x, y):
    if (x * 5 + y * 3) % 8 == 0:
        level = min(3, level + 1)
    elif (x + y * 2) % 11 == 0 and level > 0:
        level -= 1
    return FLESH_RAMP[level]


def nearest(mask, x, y, rad=3):
    if (x, y) in mask:
        return x, y
    best = None
    best_d = rad * rad + 1
    for dy in range(-rad, rad + 1):
        for dx in range(-rad, rad + 1):
            p = (x + dx, y + dy)
            d = dx * dx + dy * dy
            if p in mask and d < best_d:
                best, best_d = p, d
    return best


def split_shell(dex, pix, opaque, row):
    pts = [(x, y) for x, y in opaque if pix[x, y][:3] in SHELL_COL[dex]]
    if not pts:
        return set(), set()
    comps = components(pts)
    comps.sort(key=len, reverse=True)
    shell = set(comps[0])
    face = set()
    body_cols = BODY[dex]
    for comp in comps[1:]:
        touches_shell = any(
            (x + a, y + b) in shell
            for x, y in comp for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)
            if a or b
        )
        touches_face = False
        for x, y in comp:
            for nx, ny in neighbors(x, y):
                if (nx, ny) not in opaque:
                    continue
                rgb = pix[nx, ny][:3]
                if rgb in body_cols or rgb == WHITE or rgb in EYE_RED:
                    touches_face = True
                    break
            if touches_face:
                break
        if row in FACE_ROWS and len(comp) <= 8 and touches_face and not touches_shell:
            face |= comp
        else:
            shell |= comp
    return shell, face


def touches(comp, pix, opaque, pred):
    for x, y in comp:
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                n = (x + a, y + b)
                if n in opaque and pred(pix[n][:3]):
                    return True
    return False


def eye_reds(pix, opaque):
    """Vermelho longe do casco é olho. O mesmo vermelho dentro da concha fica nela."""
    reds = [p for p in opaque if pix[p][:3] in EYE_RED or pix[p][:3] in EYE_PEACH]
    eyes = set()
    shellish = SHELL_COL[7] | SHELL_COL[8] | SHELL_COL[9]
    for comp in components(reds):
        if touches(comp, pix, opaque, lambda c: c in shellish):
            continue
        eyes |= comp
    return eyes


def eye_whites(dex, pix, opaque, pupils, red_eyes):
    whites = [p for p in opaque if pix[p][:3] == WHITE]
    eyes, shine = set(), set()
    if not whites:
        return eyes, shine
    top = min(y for _, y in opaque)
    for comp in components(whites):
        on_shell = touches(comp, pix, opaque, lambda c: c in SHELL_COL[dex] or c in BELLY)
        on_eye = any(
            (x + a, y + b) in red_eyes or (x + a, y + b) in pupils
            for x, y in comp for a in (-1, 0, 1) for b in (-1, 0, 1)
        )
        on_body = touches(comp, pix, opaque, lambda c: c in BODY[dex])
        on_cannon = touches(comp, pix, opaque, lambda c: c == GRAY)
        on_tuft = touches(comp, pix, opaque, lambda c: c == TUFT)
        high = min(y for _, y in comp) <= top + 5
        if on_shell or on_cannon or on_tuft or high:
            shine |= comp
        elif on_eye or (on_body and len(comp) <= 16):
            eyes |= comp
        else:
            shine |= comp
    return eyes, shine


def paint_frame(dex, src, row):
    w, h = src.size
    pix = src.load()
    opaque = {(x, y) for y in range(h) for x in range(w) if pix[x, y][3]}
    shell, marks = split_shell(dex, pix, opaque, row)
    reds = eye_reds(pix, opaque)
    eyes, white_other = eye_whites(dex, pix, opaque, marks, reds)
    eyes |= {p for p in reds if pix[p][:3] in EYE_RED}
    shell_reds = {p for p in opaque if pix[p][:3] in EYE_RED | EYE_PEACH and p not in reds}
    shell |= shell_reds
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    belly_tan = BELLY_TAN.get(dex, set())

    for y in range(h):
        for x in range(w):
            if (x, y) not in opaque:
                continue
            rgb = pix[x, y][:3]
            if rgb == (0, 0, 0):
                op[x, y] = INK
            elif (x, y) in marks or (x, y) in eyes:
                op[x, y] = SOCKET
            elif (x, y) in reds and pix[x, y][:3] in EYE_PEACH:
                op[x, y] = RAW
            elif (x, y) in white_other and (dex == 7 or touches([(x, y)], pix, opaque, lambda c: c in SHELL_COL[dex])):
                op[x, y] = P_HI
            elif rgb in MOUTH:
                op[x, y] = RAW
            elif rgb in BELLY:
                op[x, y] = CREAM
            elif rgb in belly_tan:
                op[x, y] = CREAM_LO
            elif (x, y) in shell_reds:
                op[x, y] = P_LO
            elif (x, y) in shell:
                op[x, y] = SHELL_TONE[dex].get(rgb, P_MID)
            elif dex == 9 and rgb == GRAY:
                op[x, y] = P_MID
            elif dex == 9 and (x, y) in white_other:
                op[x, y] = P_HI
            elif dex == 9 and rgb == TUFT:
                op[x, y] = SPRAY
            elif dex == 8 and (rgb == TUFT or (x, y) in white_other or rgb == GRAY):
                op[x, y] = DRIED if rgb == WHITE or (x, y) in white_other else DRIED_LO
            elif rgb in BODY[dex]:
                op[x, y] = flesh_at(BODY[dex][rgb], x, y)
            else:
                op[x, y] = flesh_at(1, x, y)

    # Boca do Squirtle: o miolo abre, as pontas ficam rasgadas.
    if dex == 7:
        for y in range(h):
            run = []

            def flush(run=run, y=y):
                if len(run) >= 3:
                    op[run[len(run) // 2], y] = SOCKET
                run.clear()

            for x in range(w):
                if pix[x, y][:3] in MOUTH:
                    run.append(x)
                else:
                    flush()
            flush()

    # Olho do Wartortle: a fileira de baixo da cova é a borda crua.
    if dex == 8 and eyes:
        for comp in components(eyes):
            bot = max(y for _, y in comp)
            for x, y in comp:
                if y == bot:
                    op[x, y] = RAW

    # Pupila do Blastoise já é SOCKET; o branco do olho também.
    # A borda de baixo do olho branco fica crua.
    if dex == 9 and eyes:
        for comp in components(eyes):
            bot = max(y for _, y in comp)
            for x, y in comp:
                if y == bot:
                    op[x, y] = RAW

    seam_pass(dex, pix, op, opaque, shell)
    stem_and_face(op, shell, opaque, row)
    cannon_mouths(dex, op, w, h, shell)
    wounds(dex, op, w, h, shell, row)
    return out


def seam_pass(dex, pix, op, opaque, shell):
    """Marrom no meio da barriga do Blastoise continua costura, não uma faixa laranja."""
    if dex != 9:
        return
    belly_cols = BELLY | BELLY_TAN[9]
    for x, y in list(shell):
        if pix[x, y][:3] != (175, 103, 31):
            continue
        left = any(pix[xx, y][:3] in belly_cols for xx in range(x) if (xx, y) in opaque)
        right = any(pix[xx, y][:3] in belly_cols for xx in range(x + 1, 80) if (xx, y) in opaque)
        if left and right:
            op[x, y] = SEAM


def stem_and_face(op, shell, opaque, row):
    if len(shell) < 30:
        return
    xs = [x for x, _ in shell]
    ys = [y for _, y in shell]
    top = min(ys)
    figure_top = min(y for _, y in opaque)
    cx = int(round(sum(xs) / len(xs)))
    cy = int(round(sum(ys) / len(ys)))

    def put(x, y, col):
        if (x, y) in shell and op[x, y] != INK:
            op[x, y] = col

    # Caule só quando a cúpula é o topo do desenho (costas e lado).
    if top <= figure_top + 2:
        put(cx, top, STEM_DK)
        put(cx, top + 1, STEM)
        put(cx - 1, top + 1, STEM_DK)

    if row not in BACK_ROWS or len(shell) < 28:
        return
    span = 2 if max(xs) - min(xs) < 11 else max(2, (max(xs) - min(xs)) // 5)
    used = set()

    def put_near(dx, dy, col):
        p = nearest(shell, cx + dx, cy + dy, 2)
        if p and p not in used:
            op[p] = col
            used.add(p)

    put_near(-span, -1, HOLE)
    put_near(span, -1, HOLE)
    put_near(0, 2, GLOW)
    if span > 2:
        put_near(-span, 2, HOLE)
        put_near(span, 2, HOLE)
        put_near(0, 1, TOOTH)


def cannon_mouths(dex, op, w, h, shell):
    if dex != 9:
        return
    cannons = {(x, y) for y in range(h) for x in range(w)
               if op[x, y] in (P_HI, P_MID, P_LO, P_DK) and (x, y) not in shell}
    if len(cannons) < 20:
        return
    body = {(x, y) for y in range(h) for x in range(w) if op[x, y] in FLESH_RAMP}
    if not body:
        return
    bcx = sum(x for x, _ in body) / len(body)
    bcy = sum(y for _, y in body) / len(body)
    for comp in components(cannons):
        if len(comp) < 18:
            continue
        tip = max(comp, key=lambda p: (p[0] - bcx) ** 2 + (p[1] - bcy) ** 2 * 0.35)
        tx, ty = tip
        op[tx, ty] = GLOW_CORE
        for nx, ny in neighbors(tx, ty):
            if (nx, ny) in comp:
                op[nx, ny] = HOLE
                break


def wounds(dex, op, w, h, shell, row):
    if row not in FACE_ROWS and row not in (2, 6):
        return
    body = {(x, y) for y in range(h) for x in range(w) if op[x, y] in FLESH_RAMP}
    if len(body) < 12:
        return
    shell_top = min((y for _, y in shell), default=h)
    head = {p for p in body if p[1] < shell_top - 1} or {
        p for p in body if p[1] <= sorted(y for _, y in body)[max(0, len(body) // 3)]
    }
    if len(head) < 8:
        head = body
    hx = [x for x, _ in head]
    hy = [y for _, y in head]
    left, right, top, bot = min(hx), max(hx), min(hy), max(hy)

    def at(fx, fy):
        x = int(round(left + (right - left) * fx))
        y = int(round(top + (bot - top) * fy))
        p = nearest(body, x, y)
        if not p:
            return None
        px, py = p
        if op[px, py] not in FLESH_RAMP:
            return None
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                q = (px + a, py + b)
                if q in body and op[q] in (SOCKET, RAW, HOLE):
                    return None
        return p

    holes = []
    if row in FACE_ROWS:
        holes.append(at(0.50, 0.22))
        if row == 0:
            holes.append(at(0.22, 0.78))
            holes.append(at(0.80, 0.78))
        elif row == 1:
            holes.append(at(0.18, 0.72))
        else:
            holes.append(at(0.82, 0.72))
    else:
        holes.append(at(0.40 if row == 2 else 0.60, 0.55))

    used = set()
    for p in holes:
        if not p or p in used:
            continue
        x, y = p
        if op[x, y] not in FLESH_RAMP:
            continue
        op[x, y] = HOLE
        used.add((x, y))
        above = (x, y - 1)
        if above in body and op[above] in FLESH_RAMP:
            op[above] = RAW
            used.add(above)
        side = (x - 1, y) if (x - 1, y) in body else (x + 1, y)
        if side in body and op[side] in FLESH_RAMP and side not in used:
            op[side] = BRUISE

    # Um braço, quando a pata sai do bloco da cabeça.
    arms = [p for p in body if p[0] < left - 1 or p[0] > right + 1]
    if arms and row in FACE_ROWS:
        ax, ay = min(arms, key=lambda p: p[1])
        if op[ax, ay] in FLESH_RAMP:
            op[ax, ay] = HOLE

    if dex == 9 and row in FACE_ROWS:
        cream = [(x, y) for y in range(h) for x in range(w) if op[x, y] == CREAM]
        if cream:
            cx = sum(x for x, _ in cream) / len(cream)
            cy = sum(y for _, y in cream) / len(cream)
            x, y = min(cream, key=lambda p: (p[0] - cx) ** 2 + (p[1] - cy) ** 2)
            op[x, y] = HOLE


def break_flat(im):
    op = im.load()
    w, h = im.size
    deep = (204, 98, 18, 255)
    for y in range(h):
        run = []

        def flush():
            if len(run) >= 5:
                for i, x in enumerate(run):
                    if i % 4 == 3:
                        op[x, y] = deep
            run.clear()

        for x in range(w):
            if op[x, y] == P_MID:
                run.append(x)
            else:
                flush()
        flush()
    return im


def to_paletted(im):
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


def to_shiny(im):
    im = im.convert("RGBA")
    out = im.copy()
    px, op = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3] == 0:
                continue
            op[x, y] = SHINY.get(p[:3], p)
    return out


def paint_sheet(dex, anim):
    meta = META[dex]["a"][anim]
    w, h, n = meta["w"], meta["h"], meta["n"]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png").convert("RGBA")
    if src.size != (w * n, h * 8):
        raise SystemExit(f"base {dex} {anim} {src.size} != {(w * n, h * 8)}")
    out = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(8):
        for col in range(n):
            fr = src.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
            painted = break_flat(paint_frame(dex, fr, row))
            out.paste(painted, (col * w, row * h))
    return out


def save_sheet(dex, anim, im):
    meta = META[dex]["a"][anim]
    w, h, n = meta["w"], meta["h"], meta["n"]
    if im.size != (w * n, h * 8):
        raise SystemExit(f"folha {dex} {anim} {im.size}")
    dest = ROOT / "assets" / "pokemon" / str(dex) / "halloween" / f"{anim}.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    to_paletted(im).save(dest)
    shiny = dest.parent / "s" / f"{anim}.png"
    shiny.parent.mkdir(parents=True, exist_ok=True)
    to_paletted(to_shiny(im)).save(shiny)
    print(dest.relative_to(ROOT), im.size)


def preview_idle():
    zoom = 6
    names = {7: "squirtle", 8: "wartortle", 9: "blastoise"}
    OUT.mkdir(parents=True, exist_ok=True)
    for dex, name in names.items():
        meta = META[dex]["a"]["Idle"]
        w, h, n = meta["w"], meta["h"], meta["n"]
        src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
        sheet = Image.new("RGBA", (w * zoom * 8 + 28, h * zoom), (8, 10, 16, 255))
        for row in range(8):
            fr = src.crop((0, row * h, w, (row + 1) * h))
            painted = break_flat(paint_frame(dex, fr, row))
            sheet.paste(painted.resize((w * zoom, h * zoom), Image.NEAREST), (row * (w * zoom + 4), 0))
        path = OUT / f"{name}-halloween-idle-dirs.png"
        sheet.save(path)
        # Frente do quadro 0, para comparar com a prévia aprovada.
        front = break_flat(paint_frame(dex, src.crop((0, 0, w, h)), 0))
        front.resize((w * 8, h * 8), Image.NEAREST).save(OUT / f"{name}-halloween-front-sheet.png")
        print(path)


def main(preview_only=False):
    preview_idle()
    if preview_only:
        return
    for dex in DEXES:
        for anim in ANIMS:
            save_sheet(dex, anim, paint_sheet(dex, anim))


if __name__ == "__main__":
    import sys
    main(preview_only="preview" in sys.argv)
