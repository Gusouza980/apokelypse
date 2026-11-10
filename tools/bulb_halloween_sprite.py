#!/usr/bin/env python3
"""Skin de Halloween da linha Bulbasaur.

Recolore a folha base no lugar: o bulbo vira abóbora (fundo em arco, não um corte)
e o corpo vira folha seca. Mesma grade do sprite original. Sem shiny e sem cor de ataque.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"


def load_meta():
    text = (ROOT / "js" / "data" / "sprites-meta.js").read_text()
    out = {}
    for dex in (1, 2, 3):
        m = re.search(rf"^\s*{dex}: (\{{.*\}}),$", text, re.M)
        if not m:
            raise SystemExit(f"sem meta do dex {dex}")
        out[dex] = json.loads(m.group(1))
    return out


META = load_meta()

LEAF_HI = (222, 196, 122, 255)
LEAF = (176, 132, 58, 255)
LEAF_LO = (122, 82, 36, 255)
LEAF_DK = (78, 48, 22, 255)
LEAF_RAMP = (LEAF_HI, LEAF, LEAF_LO, LEAF_DK)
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
ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")
# Frente e três-quartos mostram o entalhe. Costas e lado são a casca.
FACE_ROWS = {0, 1, 7}
BELLY_ROWS = {0, 1, 7}


def leaf_of(rgb, x, y):
    r, g, b = rgb
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    i = 0 if lum > 200 else 1 if lum > 150 else 2 if lum > 90 else 3
    if (x + y * 2) % 4 == 0:
        i = min(3, i + 1)
    elif (x * 3 + y) % 5 == 0:
        i = max(0, i - 1)
    return LEAF_RAMP[i]


def is_green(rgb):
    r, g, b = rgb
    return g > r + 12 and g > b + 12 and g > 70


def is_dark_green(rgb):
    r, g, b = rgb
    return is_green(rgb) and r < 130 and g < 200


def is_warm(rgb):
    r, g, b = rgb
    return r > 145 and r > b + 35 and g < r + 30


def is_flower(rgb):
    r, g, b = rgb
    if r > 150 and r >= g - 10 and r > b + 25:
        return True
    if r > 190 and g > 150 and b < 90:
        return True
    return False


def eye_rgb(rgb):
    return rgb in ((159, 0, 0), (255, 135, 95), (255, 255, 255))


def neighbors8(x, y):
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            if a or b:
                yield x + a, y + b


def components(pts):
    left = set(pts)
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


def bulb_core(dex, pix, opaque):
    core = set()
    for x, y in opaque:
        rgb = pix[x, y][:3]
        if rgb == (0, 0, 0):
            continue
        if dex == 1 and is_dark_green(rgb):
            core.add((x, y))
        elif dex == 2 and (is_warm(rgb) or is_dark_green(rgb)):
            core.add((x, y))
        elif dex == 3 and is_flower(rgb):
            core.add((x, y))
    if not core:
        return set()
    comps = components(core)
    # O bulbo é o maior grupo. Olho e mancha do corpo ficam de fora.
    comps.sort(key=len, reverse=True)
    bulb = set(comps[0])
    if dex == 2 and len(comps) > 1 and len(comps[1]) > len(comps[0]) * 0.45:
        # Folhas dos dois lados às vezes separam do botão.
        bulb |= comps[1]
    return bulb


def close_mask(bulb, pix, opaque, passes):
    """Fecha listra e buraco interno sem engolir o corpo."""
    mask = set(bulb)
    for _ in range(passes):
        add = []
        for x, y in opaque:
            if (x, y) in mask or pix[x, y][:3] == (0, 0, 0):
                continue
            n = sum((a, b) in mask for a, b in neighbors8(x, y))
            if n >= 5:
                add.append((x, y))
        mask.update(add)
    return mask


def round_shell(grown, opaque, pix, dex):
    """A casca segue o bulbo, com o fundo em arco: desce no meio e sobe nas laterais."""
    xs = [x for x, _ in grown]
    ys = [y for _, y in grown]
    left, right, top, bot = min(xs), max(xs), min(ys), max(ys)
    cx = (left + right) / 2
    half = max(2.0, (right - left) / 2)
    height = max(4.0, bot - top)
    dip = max(3.2, height * 0.36)
    lift = max(2.6, height * 0.24)

    def limit(x):
        tt = min(abs(x + 0.5 - cx) / half, 1.0)
        # Curva fechada no meio: a última linha da abóbora fica com 2 px, não uma faixa.
        power = 2 if half < 5.5 else 4
        return bot - lift * tt * tt + dip * (1 - tt * tt) ** power

    shell = set()
    for x, y in opaque:
        rgb = pix[x, y][:3]
        if dex == 3 and is_green(rgb) and abs(x + 0.5 - cx) > half * 0.8:
            continue
        on_plant = (x, y) in grown or (rgb == (0, 0, 0) and (x, y) in grown)
        under = bot < y + 0.5 <= limit(x) and y <= bot + dip
        if eye_rgb(rgb) and y > bot and (x, y) not in grown:
            continue
        if (on_plant or under or rgb == (0, 0, 0) and under) and y + 0.5 <= limit(x) + 0.85:
            if rgb == (0, 0, 0) and not _enclosed(opaque, x, y, 128):
                continue
            shell.add((x, y))
    return shell or grown, cx, (top + bot) / 2, half, max(height / 2, 2)


def tone(x, y, cx, cy, rx, ry, rim):
    nx = (x - cx) / rx
    ny = (y - cy) / ry
    light = (-0.7 * nx) + (-0.95 * ny)
    groove = min(abs(abs(x - cx) - rx * 0.34), abs(abs(x - cx) - rx * 0.68)) < 0.55
    if rim:
        return P_DK
    if groove:
        return P_LO if (int(y) % 2 == 0) else P_DK
    if light > 0.5:
        return P_HI
    if light > 0.02:
        return P_MID
    return P_LO


def paint_frame(dex, pix, w, h, row):
    opaque = {(x, y) for y in range(h) for x in range(w) if pix[x, y][3]}
    core = bulb_core(dex, pix, opaque)
    if not core:
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        op = out.load()
        for y in range(h):
            for x in range(w):
                op[x, y] = pix[x, y]
        return out
    grown = close_mask(core, pix, opaque, 2 if dex != 3 else 1)
    shell, cx, cy, rx, ry = round_shell(grown, opaque, pix, dex)

    rim = {(x, y) for x, y in shell if (x, y + 1) not in shell and (x, y + 1) in opaque}
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    op = out.load()
    by1 = max(y for _, y in grown)
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if not a:
                continue
            if (x, y) in shell:
                op[x, y] = tone(x, y, cx, cy, rx, ry, (x, y) in rim)
                continue
            if dex == 3 and is_green((r, g, b)) and y <= by1 + 2:
                op[x, y] = VINE if (x + y) % 2 else STEM
                continue
            if (r, g, b) == (0, 0, 0):
                op[x, y] = INK
                continue
            below = y > max(yy for _, yy in shell)
            if below and (r, g, b) == (159, 0, 0):
                op[x, y] = EYE_RED
            elif below and (r, g, b) == (255, 135, 95):
                op[x, y] = EYE_PEACH
            elif below and (r, g, b) == (255, 255, 255):
                op[x, y] = EYE_WHITE
            else:
                op[x, y] = leaf_of((r, g, b), x, y)

    def put(x, y, col):
        if (x, y) in shell:
            op[x, y] = col

    icx = int(round(cx))
    top = min(y for _, y in shell)
    for dy in range(2):
        put(icx, top + dy, STEM if dy else STEM_DK)
        put(icx - 1, top + dy, STEM_DK)
    put(icx + 1, top + 1, VINE)

    if row in FACE_ROWS and dex in (2, 3) and (row == 0 or dex == 3):
        _carve(op, put, dex, icx, cy, row)

    _speckle(op, w, h, shell)
    return out


def _enclosed(opaque, x, y, w):
    return any((xx, y) in opaque for xx in range(x)) and any((xx, y) in opaque for xx in range(x + 1, w))


def _carve(op, put, dex, icx, cy, row):
    shift = -1 if row == 1 else 1 if row == 7 else 0
    icx += shift
    if dex == 2:
        for sign in (-1, 1):
            put(icx + 3 * sign, int(cy), CAVITY)
            put(icx + 2 * sign, int(cy) + 1, CAVITY)
        for x, y in (
            (icx - 2, int(cy) + 2), (icx - 1, int(cy) + 2),
            (icx, int(cy) + 3),
            (icx + 1, int(cy) + 2), (icx + 2, int(cy) + 2),
        ):
            put(x, y, CAVITY)
        put(icx, int(cy) + 2, TOOTH)
        return
    for sign in (-1, 1):
        ox = icx + 4 * sign
        put(ox, int(cy) - 1, CAVITY)
        put(ox + sign, int(cy) - 1, GLOW)
        put(ox + 2 * sign, int(cy) - 1, GLOW_CORE)
        put(ox, int(cy), CAVITY)
        put(ox + sign, int(cy), GLOW_CORE)
        put(ox + 2 * sign, int(cy), GLOW_HOT)
        put(ox + sign, int(cy) + 1, CAVITY)
    my = int(cy) + 2
    for dx in range(-3, 4):
        put(icx + dx, my, CAVITY)
        put(icx + dx, my + 1, GLOW_HOT if abs(dx) <= 1 else CAVITY)
    put(icx, my + 1, GLOW_CORE)
    put(icx - 2, my, TOOTH)
    put(icx + 2, my, TOOTH)
    for dx, length in ((-3, 2), (-1, 1), (1, 3), (3, 2)):
        for k in range(length):
            put(icx + dx, my + 2 + k, TOOTH if k == 0 else TOOTH_LO)


def _speckle(op, w, h, shell):
    for y in range(h):
        run = 0
        prev = None
        for x in range(w):
            p = op[x, y]
            if (x, y) in shell or p not in LEAF_RAMP:
                run = 0
                prev = None
                continue
            if p == prev:
                run += 1
                if run >= 3:
                    i = LEAF_RAMP.index(p)
                    op[x, y] = LEAF_RAMP[max(0, i - 1)] if i else LEAF
                    run = 0
            else:
                run = 1
            prev = op[x, y]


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


def frame_image(src, col, row, w, h):
    fr = src.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
    return fr


def paint_sheet(dex, anim):
    meta = META[dex]["a"][anim]
    w, h, n = meta["w"], meta["h"], meta["n"]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png").convert("RGBA")
    if src.size != (w * n, h * 8):
        raise SystemExit(f"base {dex} {anim} {src.size} != {(w * n, h * 8)}")
    out = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(8):
        for col in range(n):
            fr = frame_image(src, col, row, w, h)
            painted = paint_frame(dex, fr.load(), w, h, row)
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
    print(dest.relative_to(ROOT), im.size)


def preview_idle():
    zoom = 6
    names = {1: "bulbasaur", 2: "ivysaur", 3: "venusaur"}
    for dex, name in names.items():
        meta = META[dex]["a"]["Idle"]
        w, h = meta["w"], meta["h"]
        src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
        sheet = Image.new("RGBA", (w * zoom * 8 + 28, h * zoom), (12, 16, 28, 255))
        for row in range(8):
            fr = src.crop((0, row * h, w, (row + 1) * h))
            painted = paint_frame(dex, fr.load(), w, h, row)
            sheet.paste(painted.resize((w * zoom, h * zoom), Image.NEAREST), (row * (w * zoom + 4), 0))
        path = OUT / f"{name}-halloween-idle-dirs.png"
        sheet.save(path)
        print(path)


# Folha seca -> roxo tóxico. Abóbora -> verde espectral. Olho, dente e brasa ficam.
SHINY = {
    (222, 196, 122): (214, 156, 242, 255),
    (176, 132, 58): (168, 56, 214, 255),
    (122, 82, 36): (112, 32, 156, 255),
    (78, 48, 22): (62, 14, 88, 255),
    (255, 214, 120): (230, 255, 206, 255),
    (232, 126, 28): (176, 255, 140, 255),
    (186, 72, 12): (48, 190, 78, 255),
    (112, 36, 8): (14, 96, 40, 255),
    (58, 96, 28): (10, 64, 36, 255),
    (46, 110, 36): (18, 90, 48, 255),
    (22, 64, 18): (6, 36, 20, 255),
}


def to_shiny(im):
    im = im.convert("RGBA")
    out = im.copy()
    px = im.load()
    op = out.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3] == 0:
                continue
            op[x, y] = SHINY.get(p[:3], p)
    return out


def build_shiny():
    names = {1: "bulbasaur", 2: "ivysaur", 3: "venusaur"}
    for dex in (1, 2, 3):
        src_dir = ROOT / "assets" / "pokemon" / str(dex) / "halloween"
        dest_dir = src_dir / "s"
        dest_dir.mkdir(parents=True, exist_ok=True)
        idle = None
        for name in ANIMS:
            src = Image.open(src_dir / f"{name}.png")
            painted = to_shiny(src)
            meta = META[dex]["a"][name]
            expect = (meta["w"] * meta["n"], meta["h"] * 8)
            if painted.size != expect:
                raise SystemExit(f"shiny {dex} {name} {painted.size} != {expect}")
            to_paletted(painted).save(dest_dir / f"{name}.png")
            if name == "Idle":
                idle = painted
            print(dest_dir.relative_to(ROOT) / f"{name}.png", painted.size)
        w, h = META[dex]["a"]["Idle"]["w"], META[dex]["a"]["Idle"]["h"]
        zoom = 8
        fr = idle.crop((0, 0, w, h)).resize((w * zoom, h * zoom), Image.NEAREST)
        OUT.mkdir(parents=True, exist_ok=True)
        fr.save(OUT / f"{names[dex]}-halloween-shiny-front.png")


def main():
    import sys
    if "--shiny" in sys.argv:
        build_shiny()
        return
    preview_idle()
    if "--sheets" not in sys.argv:
        return
    for dex in (1, 2, 3):
        for anim in ANIMS:
            save_sheet(dex, anim, paint_sheet(dex, anim))


if __name__ == "__main__":
    main()
