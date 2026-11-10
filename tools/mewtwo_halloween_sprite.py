#!/usr/bin/env python3
"""Skin de Halloween do Mewtwo (dex 150).

Parte das folhas do SpriteCollab e reescreve a cor no mesmo quadro.
Corpo preto, barriga e cauda em verde neon, olho verde, orelha oca,
presa, garra e um corte no tubo da barriga. O shiny magenta só troca
o neon; o desenho fica.

  python3 tools/mewtwo_halloween_sprite.py

Saída: assets/pokemon/150/halloween/{Anim}.png
       assets/pokemon/150/halloween/s/{Anim}.png
"""
from __future__ import annotations

from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
DEX = ROOT / "assets" / "pokemon" / "150"

# (w, h, quadros, direções) — igual a G.SPRITE_META[150]
SHEETS = {
    "Idle": (32, 64, 8, 8),
    "Walk": (48, 56, 6, 8),
    "Attack": (80, 88, 11, 8),
    "Shoot": (56, 64, 13, 8),
    "Charge": (32, 56, 10, 8),
    "Hurt": (48, 72, 2, 8),
    "Faint": (40, 48, 4, 8),
}

SPEC = (96, 104, 112, 255)
HI = (52, 58, 64, 255)
MID = (26, 30, 34, 255)
LO = (12, 16, 20, 255)
INK = (0, 0, 0, 255)
HOT = (186, 255, 128, 255)
NEON = (32, 214, 64, 255)
DEEP = (0, 112, 40, 255)
EYE = (232, 255, 196, 255)
EYE_RIM = (120, 255, 70, 255)
GLINT = (240, 255, 214, 255)
PUPIL = (4, 18, 10, 255)
FANG = (236, 228, 206, 255)
EAR_HOLE = (4, 6, 8, 255)
# A bola psíquica do Shoot fica verde nos dois, igual ao ataque no jogo.
# Não entra no mapa do shiny.
PROJ_HI = (188, 255, 130, 255)
PROJ_LO = (36, 216, 68, 255)

WHITE = (255, 255, 255)
LIGHT = (215, 223, 223)
GRAY = (151, 159, 167)
DARK = (71, 103, 111)
P_HOT = (215, 151, 223)
P_MID = (175, 111, 183)
P_DEEP = (135, 63, 135)
BLUE_HI = (183, 207, 255)
BLUE_LO = (135, 159, 255)
HURT_MOUTH = (215, 63, 0)

BODY_SRC = {WHITE: SPEC, LIGHT: HI, GRAY: MID, DARK: LO}
PURPLE_SRC = {P_HOT: HOT, P_MID: NEON, P_DEEP: DEEP}
EXTRA_SRC = {BLUE_HI: PROJ_HI, BLUE_LO: PROJ_LO, HURT_MOUTH: NEON}

# Shiny A: o corpo preto fica; o neon da barriga, cauda e olho vira magenta.
MAGENTA = {
    HOT: (255, 186, 226, 255),
    NEON: (226, 48, 150, 255),
    DEEP: (122, 0, 72, 255),
    EYE: (255, 228, 246, 255),
    EYE_RIM: (255, 100, 180, 255),
    GLINT: (255, 240, 250, 255),
}

# Quadro 0 do Idle, o que foi aceito. A detecção tem de cair nestes pixels.
EXPECT = {
    "front": {
        "ears": {(11, 11), (19, 11)},
        "eyes": {(12, 19), (18, 19)},
        "rims": {(11, 19), (19, 19)},
        "gem": {(15, 14)},
        "fangs": {(14, 21), (16, 21)},
        "claws": {(3, 24), (6, 24), (8, 24), (22, 24), (24, 24), (27, 24)},
        "slits": {(15, 30), (15, 31)},
        "glint": set(),
    },
    "side": {
        "ears": {(16, 10)},
        "eyes": {(18, 19)},
        "rims": {(17, 19)},
        "gem": {(17, 13)},
        "fangs": {(19, 18)},
        "claws": {(25, 17), (23, 18), (25, 18)},
        "slits": set(),
        "glint": {(2, 28)},
    },
}


def n4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def components(pts):
    pts = set(pts)
    seen = set()
    out = []
    for p in pts:
        if p in seen:
            continue
        stack = [p]
        seen.add(p)
        comp = []
        while stack:
            x, y = stack.pop()
            comp.append((x, y))
            for q in n4(x, y):
                if q in pts and q not in seen:
                    seen.add(q)
                    stack.append(q)
        out.append(comp)
    return out


def cluster_x(pts, gap=2):
    pts = sorted(pts)
    groups = []
    for p in pts:
        if groups and p[0] - groups[-1][-1][0] <= gap and abs(p[1] - groups[-1][-1][1]) <= 1:
            groups[-1].append(p)
        else:
            groups.append([p])
    return groups


def features(frame):
    """Marcas a partir do quadro original. Nada aqui atravessa o torso."""
    w, h = frame.size
    px = frame.load()
    body, pur, outline = set(), set(), set()
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] == 0:
                continue
            rgb = p[:3]
            if rgb in BODY_SRC:
                body.add((x, y))
            elif rgb in PURPLE_SRC:
                pur.add((x, y))
            elif rgb == (0, 0, 0):
                outline.add((x, y))
            elif rgb not in EXTRA_SRC:
                raise SystemExit(f"cor fora da paleta {rgb} em {(x, y)}")
    marks = {k: set() for k in ("ears", "eyes", "rims", "gem", "fangs", "claws", "slits", "glint")}
    if not body and not pur:
        return marks

    opaque_y = [y for y in range(h) if any(px[x, y][3] for x in range(w))]
    top, bot = min(opaque_y), max(opaque_y)
    pcomps = components(pur)

    eyes = []
    for comp in pcomps:
        if len(comp) == 1 and px[comp[0]][:3] == P_DEEP and comp[0][1] < top + (bot - top) * 0.55:
            eyes.append(comp[0])
    eyes.sort()
    marks["eyes"] = set(eyes)

    for ex, ey in eyes:
        horiz = [q for q in ((ex - 1, ey), (ex + 1, ey)) if q in body]
        if not horiz:
            continue
        if len(eyes) >= 2:
            mid = sum(e[0] for e in eyes) / len(eyes)
            marks["rims"].add(max(horiz, key=lambda q: abs(q[0] - mid)))
        else:
            marks["rims"].add(horiz[0])

    caps = [(x, y) for x, y in body if (x, y - 1) in outline]
    if caps:
        y0 = min(y for _, y in caps)
        caps = [p for p in caps if p[1] == y0]
        head = [p for p in body if y0 < p[1] <= y0 + 12]
        cx = median(p[0] for p in head) if head else w / 2
        groups = cluster_x(caps, gap=2)
        if len(groups) >= 2:
            marks["ears"] = {min(g, key=lambda q: abs(q[0] - cx)) for g in groups}
        elif groups:
            marks["ears"] = {min(groups[0], key=lambda q: (abs(q[0] - cx), px[q][0] + px[q][1] + px[q][2]))}

    if len(eyes) >= 2 and eyes[-1][0] - eyes[0][0] >= 4:
        gcx = round(sum(e[0] for e in eyes) / len(eyes))
        ey = min(e[1] for e in eyes)
        col = [y for y in range(top, ey) if (gcx, y) in body and (gcx, y) not in marks["ears"]]
        if len(col) >= 2:
            marks["gem"].add((gcx, col[1]))
        for ex, ey in (eyes[0], eyes[-1]):
            dx = 2 if ex == eyes[0][0] else -2
            q = (ex + dx, ey + 2)
            if q in body and q not in marks["eyes"] and q not in marks["rims"]:
                marks["fangs"].add(q)
    elif len(eyes) == 1:
        ex, ey = eyes[0]
        gem_row = None
        for y in range(top + 2, ey):
            if sum(1 for x in range(w) if (x, y) in body) >= 6:
                gem_row = y
                break
        if gem_row is not None:
            head = [p for p in body if top <= p[1] <= ey]
            cx = median(p[0] for p in head) if head else ex
            cands = [(x, gem_row) for x in range(w)
                     if (x, gem_row) in body and px[x, gem_row][:3] == WHITE
                     and (x, gem_row) not in marks["ears"]]
            if cands:
                marks["gem"].add(min(cands, key=lambda q: abs(q[0] - ex) + 0.35 * abs(q[0] - cx)))
        tails = [c for c in pcomps if len(c) > 8]
        if tails:
            tail = max(tails, key=len)
            tcx = sum(p[0] for p in tail) / len(tail)
            face = 1 if tcx < ex else -1
            q = (ex + face, ey - 1)
            if q in body:
                marks["fangs"].add(q)

    # O tronco é o maior trecho contínuo de corpo. O braço aberto não entra,
    # senão o dedo fica "dentro" e perde a garra.
    best_len = 0
    core = None
    for y in range(h):
        x = 0
        while x < w:
            if (x, y) in body:
                a = x
                while x < w and (x, y) in body:
                    x += 1
                if x - a > best_len:
                    best_len = x - a
                    core = (a, x - 1)
            else:
                x += 1
    if core:
        lo, hi = core
        for y in range(h):
            segs = []
            x = 0
            while x < w:
                if (x, y) in body:
                    a = x
                    while x < w and (x, y) in body:
                        x += 1
                    if x - a <= 2:
                        segs.append((a, x - 1))
                else:
                    x += 1
            group = []
            groups = []
            for seg in segs:
                if group and seg[0] - group[-1][1] == 2 and (seg[0] - 1, y) in outline:
                    group.append(seg)
                else:
                    if len(group) >= 2:
                        groups.append(group)
                    group = [seg]
            if len(group) >= 2:
                groups.append(group)
            for group in groups:
                if any(not (b < lo or a > hi) for a, b in group):
                    continue
                gcx = (group[0][0] + group[-1][1]) / 2
                outer_left = gcx < (lo + hi) / 2
                for a, b in group:
                    tip = a if outer_left else b
                    marks["claws"].add((tip, y))
                    above = (tip, y - 1)
                    if above in body and px[above][:3] == DARK:
                        seg = next(s for s in group if s[0] <= tip <= s[1])
                        end = seg[0] if outer_left else seg[1]
                        if above[0] == end:
                            marks["claws"].add(above)

    if pcomps:
        biggest = max(pcomps, key=len)
        mid_y = (top + bot) / 2
        for comp in pcomps:
            if comp is biggest or len(comp) < 8:
                continue
            cxs = [p[0] for p in comp]
            cys = [p[1] for p in comp]
            if max(cxs) - min(cxs) < 2 or max(cys) - min(cys) < 3:
                continue
            if sum(cys) / len(cys) <= mid_y:
                continue
            mx = int(median(cxs))
            hot = [p for p in comp if p[0] == mx and px[p][:3] == P_HOT]
            hot.sort(key=lambda p: -p[1])
            marks["slits"].update(hot[:2])

        tail = max(pcomps, key=len)
        txs = [p[0] for p in tail]
        if max(txs) - min(txs) >= 10:
            head = [p for p in body if p[1] <= top + 16]
            cx = median(p[0] for p in head) if head else w / 2
            far = min(txs) if abs(min(txs) - cx) >= abs(max(txs) - cx) else max(txs)
            col = [p for p in tail if p[0] == far and px[p][:3] == P_HOT]
            if col:
                marks["glint"].add(min(col, key=lambda p: p[1]))

    marks["claws"] -= marks["eyes"] | marks["rims"] | marks["ears"] | marks["fangs"]
    return marks


def paint(frame):
    marks = features(frame)
    out = frame.copy()
    px = out.load()
    w, h = out.size
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] == 0 or p[:3] == (0, 0, 0):
                continue
            rgb = p[:3]
            if rgb in BODY_SRC:
                px[x, y] = BODY_SRC[rgb]
            elif rgb in PURPLE_SRC:
                px[x, y] = PURPLE_SRC[rgb]
            elif rgb in EXTRA_SRC:
                px[x, y] = EXTRA_SRC[rgb]
            else:
                raise SystemExit(f"cor fora da paleta {rgb} em {(x, y)}")
    role = (
        ("ears", EAR_HOLE), ("eyes", EYE), ("rims", EYE_RIM), ("gem", EYE_RIM),
        ("fangs", FANG), ("claws", FANG), ("slits", PUPIL), ("glint", GLINT),
    )
    for key, color in role:
        for x, y in marks[key]:
            if px[x, y][3] == 0:
                raise SystemExit(f"marca {key} em transparente {(x, y)}")
            px[x, y] = color
    return out, marks


def recolor(im, table):
    out = im.copy()
    px = out.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p in table:
                px[x, y] = table[p]
    return out


def to_paletted(im):
    im = im.convert("RGBA")
    colors = {(0, 0, 0, 0)}
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            colors.add(px[x, y])
    ordered = [(0, 0, 0, 0)] + sorted(c for c in colors if c[3] != 0)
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


def build(name):
    fw, fh, n, rows = SHEETS[name]
    src = Image.open(DEX / f"{name}.png").convert("RGBA")
    if src.size != (fw * n, fh * rows):
        raise SystemExit(f"{name} é {src.size}, esperado {(fw * n, fh * rows)}")
    sheet = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(rows):
        for col in range(n):
            frame = src.crop((col * fw, row * fh, (col + 1) * fw, (row + 1) * fh))
            painted, _marks = paint(frame)
            sheet.paste(painted, (col * fw, row * fh))
    normal = to_paletted(sheet)
    shiny = to_paletted(recolor(sheet, MAGENTA))
    dest = DEX / "halloween" / f"{name}.png"
    dest_s = DEX / "halloween" / "s" / f"{name}.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest_s.parent.mkdir(parents=True, exist_ok=True)
    normal.save(dest, optimize=True)
    shiny.save(dest_s, optimize=True)
    return sheet


def check_accepted():
    idle = Image.open(DEX / "Idle.png").convert("RGBA")
    fw, fh = 32, 64
    views = {"front": (0, 0), "side": (0, 2)}
    for name, (col, row) in views.items():
        frame = idle.crop((col * fw, row * fh, (col + 1) * fw, (row + 1) * fh))
        _painted, marks = paint(frame)
        for key, want in EXPECT[name].items():
            got = marks[key]
            if got != want:
                raise SystemExit(f"{name} {key}: saiu {sorted(got)}, esperado {sorted(want)}")


def trim(im, pad=2):
    bb = im.getbbox()
    if not bb:
        return im
    x0, y0, x1, y1 = bb
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def preview(idle_sheet):
    """Oito direções do Idle, quadro 0, normal e shiny."""
    fw, fh = 32, 64
    scale = 5
    labels = ["frente", "diag.", "lado", "diag. costas", "costas", "diag. costas", "lado", "diag."]
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    font = ImageFont.truetype(font_path, 14) if Path(font_path).exists() else ImageFont.load_default()
    cells = []
    for row, label in enumerate(labels):
        frame = trim(idle_sheet.crop((0, row * fh, fw, (row + 1) * fh)))
        cells.append((label, frame, trim(recolor(frame, MAGENTA))))
    gap, label_h = 12, 18
    col_w = max(max(a.width, b.width) for _, a, b in cells) * scale
    row_h = max(max(a.height, b.height) for _, a, b in cells) * scale
    width = gap + 2 * (col_w + gap)
    height = gap + len(cells) * (label_h + row_h + gap)
    bg = (20, 22, 28, 255)
    canvas = Image.new("RGBA", (width, height), bg)
    draw = ImageDraw.Draw(canvas)
    y = gap
    for label, normal, shiny in cells:
        draw.text((gap, y), f"{label}  ·  normal / shiny", fill=(230, 230, 226, 255), font=font)
        y += label_h
        for i, im in enumerate((normal, shiny)):
            z = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
            x = gap + i * (col_w + gap) + (col_w - z.width) // 2
            yy = y + (row_h - z.height) // 2
            canvas.alpha_composite(z, (x, yy))
        y += row_h + gap
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "mewtwo-halloween-idle-dirs.png"
    canvas.save(path)
    return path


def main():
    check_accepted()
    idle = None
    for name in SHEETS:
        sheet = build(name)
        if name == "Idle":
            idle = sheet
        print(name, "ok")
    print(preview(idle))


if __name__ == "__main__":
    main()
