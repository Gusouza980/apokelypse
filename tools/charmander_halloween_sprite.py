#!/usr/bin/env python3
"""Esqueleto de Halloween da linha Charmander.

Parte das folhas do SpriteCollab e reescreve só a cor, no mesmo tamanho de
quadro. Idle/Walk/Attack/Shoot/Charge/Hurt/Faint continuam alinhados pela
âncora do jogo.

  python3 tools/charmander_halloween_sprite.py        # Charmeleon e Charizard
  python3 tools/charmander_halloween_sprite.py 4      # refaz o Charmander

Saída: assets/pokemon/{dex}/halloween/{Anim}.png
       assets/pokemon/{dex}/halloween/s/{Anim}.png  (shiny roxa, chama verde)
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

# Geometria igual à de js/data/sprites-meta.js. (w, h, quadros, direções)
SHEETS = {
    4: {
        "Idle": (32, 40, 4, 8),
        "Walk": (32, 32, 4, 8),
        "Attack": (64, 64, 11, 8),
        "Shoot": (32, 40, 10, 8),
        "Charge": (32, 40, 10, 8),
        "Hurt": (48, 56, 2, 8),
        "Faint": (32, 32, 4, 8),
    },
    5: {
        "Idle": (32, 56, 6, 8),
        "Walk": (24, 32, 4, 8),
        "Attack": (72, 80, 14, 8),
        "Shoot": (48, 48, 12, 8),
        "Charge": (32, 48, 10, 8),
        "Hurt": (48, 64, 2, 8),
        "Faint": (40, 32, 4, 8),
    },
    6: {
        "Idle": (40, 48, 4, 8),
        "Walk": (40, 48, 4, 8),
        "Attack": (80, 88, 14, 8),
        "Shoot": (56, 56, 11, 8),
        "Charge": (48, 48, 10, 8),
        "Hurt": (64, 64, 2, 8),
        "Faint": (48, 48, 4, 8),
    },
}

BONE_HI = (255, 252, 242, 255)
BONE = (236, 220, 188, 255)
BONE_LO = (176, 148, 108, 255)
CAVITY = (48, 22, 28, 255)
SOCKET = (20, 8, 14, 255)
FLAME_HOT = (230, 255, 206, 255)
FLAME = {
    (255, 247, 0): (176, 255, 140, 255),
    (223, 183, 0): (48, 190, 78, 255),
    (167, 111, 0): (14, 96, 40, 255),
}
def lum(rgb):
    r, g, b = rgb
    return 0.299 * r + 0.587 * g + 0.114 * b


def is_flame_yellow(rgb):
    """Amarelo de chama. A barriga creme tem azul e não entra aqui."""
    r, g, b = rgb
    return b < 30 and r > 140 and g > 70 and g > b + 40


def is_white(rgb):
    r, g, b = rgb
    return r > 240 and g > 240 and b > 240


def is_eye_blue(rgb):
    """Pupila e brilho do olho. O azul da asa do Charizard fica de fora."""
    r, g, b = rgb
    return b > r + 40 and b > 100 and g > 80 and r < 220


def bone_tier(rgb):
    value = lum(rgb)
    if value >= 155:
        return BONE_HI
    if value >= 85:
        return BONE
    return BONE_LO


def flame_tier(rgb):
    value = lum(rgb)
    if value >= 200:
        return (176, 255, 140, 255)
    if value >= 130:
        return (48, 190, 78, 255)
    return (14, 96, 40, 255)


def tear_tier(rgb):
    value = lum(rgb)
    if value > 200:
        return (210, 235, 200, 255)
    if value > 120:
        return (140, 196, 150, 255)
    return (40, 96, 64, 255)


def components(points):
    pts = set(points)
    seen = set()
    comps = []
    for p in points:
        if p in seen:
            continue
        stack = [p]
        seen.add(p)
        comp = []
        while stack:
            x, y = stack.pop()
            comp.append((x, y))
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if (nx, ny) in pts and (nx, ny) not in seen:
                    seen.add((nx, ny))
                    stack.append((nx, ny))
        comps.append(comp)
    return comps


def bounds(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def neighbors(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def touches(pt, group):
    return any(n in group for n in neighbors(*pt))


def flood(seeds, allowed):
    seen = set()
    stack = []
    for p in seeds:
        if p in allowed and p not in seen:
            seen.add(p)
            stack.append(p)
    while stack:
        x, y = stack.pop()
        for n in neighbors(x, y):
            if n in allowed and n not in seen:
                seen.add(n)
                stack.append(n)
    return seen


def interior_dist(body, fw, fh):
    """Distância de cada pixel do corpo até o contorno ou o vazio."""
    dist = {}
    stack = []
    for y in range(fh):
        for x in range(fw):
            if (x, y) not in body:
                dist[(x, y)] = 0
                stack.append((x, y))
    i = 0
    while i < len(stack):
        x, y = stack[i]
        i += 1
        for n in neighbors(x, y):
            if n in body and n not in dist:
                dist[n] = dist[(x, y)] + 1
                stack.append(n)
    return dist


def process_frame(src, ox, oy, fw, fh):
    """Esqueleto: o corpo vira osso, o peito abre e a cauda ganha vértebras."""
    frame = src.crop((ox, oy, ox + fw, oy + fh)).convert("RGBA")
    pix = frame.load()
    yellow = []
    flesh = []
    eye = []
    outline = set()
    for y in range(fh):
        for x in range(fw):
            r, g, b, a = pix[x, y]
            if a < 128:
                pix[x, y] = (0, 0, 0, 0)
                continue
            rgb = (r, g, b)
            if rgb == (0, 0, 0):
                outline.add((x, y))
            elif is_flame_yellow(rgb):
                yellow.append((x, y))
            elif is_white(rgb) or is_eye_blue(rgb):
                eye.append((x, y))
            else:
                flesh.append((x, y))

    if not outline and not flesh and not yellow:
        return frame

    opaque = outline | set(flesh) | set(yellow) | set(eye)
    bx0, by0, bx1, by1 = bounds(opaque)
    bh = by1 - by0 + 1
    yellow_set = set(yellow)
    flesh_set = set(flesh)

    belly = set()
    flame = set()
    for comp in components(yellow):
        cy = sum(p[1] for p in comp) / len(comp)
        exposed = 0
        for x, y in comp:
            if any(not (0 <= nx < fw and 0 <= ny < fh) or pix[nx, ny][3] < 128 for nx, ny in neighbors(x, y)):
                exposed += 1
        low = cy >= by0 + bh * 0.60
        enclosed = exposed <= max(1, len(comp) // 3)
        if low and enclosed and len(comp) >= 4:
            belly.update(comp)
        else:
            flame.update(comp)

    eye_pts = set()
    claw_pts = set()
    tear_pts = set()
    flame_white = set()
    for comp in components(eye):
        cy = sum(p[1] for p in comp) / len(comp)
        on_flame = any(touches(p, yellow_set) for p in comp)
        on_body = any(touches(p, flesh_set) or touches(p, outline) for p in comp)
        has_blue = any(is_eye_blue(pix[x, y][:3]) for x, y in comp)
        if on_flame and not has_blue:
            flame_white.update(comp)
        elif on_body and cy < by0 + bh * 0.62:
            eye_pts.update(comp)
        elif on_body:
            claw_pts.update(comp)
        else:
            tear_pts.update(comp)

    body = flesh_set | belly | eye_pts | claw_pts
    dist = interior_dist(body, fw, fh)
    flame_zone = flame | flame_white

    out = frame.copy()
    op = out.load()

    def bone_at(x, y):
        d = dist.get((x, y), 1)
        base = bone_tier(pix[x, y][:3])
        if d <= 1:
            return BONE_LO
        if base == BONE_HI or d >= 3:
            return BONE_HI
        return base

    for y in range(fh):
        for x in range(fw):
            r, g, b, a = pix[x, y]
            if a < 128:
                continue
            if (x, y) in outline:
                op[x, y] = (0, 0, 0, 255)
            elif (x, y) in flame:
                op[x, y] = flame_tier((r, g, b))
            elif (x, y) in flame_white:
                op[x, y] = FLAME_HOT
            elif (x, y) in tear_pts:
                op[x, y] = tear_tier((r, g, b))
            elif (x, y) in body:
                op[x, y] = bone_at(x, y)

    # Torso grosso, separado da cauda. Nada aqui vira uma faixa de ponta a ponta:
    # os vãos são pixels soltos (órbita, dente, costela, vértebra).
    deep = {p for p in body if dist.get(p, 0) >= 3}
    deep_comps = components(deep)
    main = max(deep_comps, key=len) if deep_comps else set()
    blocked = set(main)
    for p in main:
        for n in neighbors(*p):
            if n in body:
                blocked.add(n)
    tail = flood([p for p in body if touches(p, flame_zone)], body - blocked)

    pupils = {p for p in eye_pts if is_eye_blue(pix[p][:3]) and lum(pix[p][:3]) < 140}
    if not pupils:
        pupils = set(eye_pts)
    sockets = set(pupils)
    for x, y in pupils:
        for n in neighbors(x, y):
            if n in body:
                sockets.add(n)
    for x, y in sockets:
        op[x, y] = SOCKET

    def notch(x, y):
        if (x, y) in body and (x, y) not in sockets and dist.get((x, y), 0) >= 2:
            op[x, y] = CAVITY

    if pupils:
        left = min(p[0] for p in pupils)
        right = max(p[0] for p in pupils)
        ey = max(p[1] for p in pupils)
        cx = (left + right) // 2
        # Nariz, um pixel. Dentes só no meio da cara: osso, vão, osso.
        if right - left >= 3 and (cx, min(p[1] for p in pupils) + 1) in body:
            op[cx, min(p[1] for p in pupils) + 1] = SOCKET
        for dx, kind in ((-1, "gap"), (0, "tooth"), (1, "gap")):
            x, y = cx + dx, ey + 2
            if (x, y) in body and (x, y) not in sockets:
                op[x, y] = CAVITY if kind == "gap" else BONE_HI
        rib_top = ey + 4
    elif main:
        top = min(p[1] for p in main)
        bot = max(p[1] for p in main)
        rib_top = top + max(3, int((bot - top) * 0.38))
        cx = sorted(p[0] for p in main)[len(main) // 2]
    else:
        rib_top = None
        cx = None

    # Costelas: dois pontinhos por altura, com osso entre eles. Nunca uma barra.
    if cx is not None and rib_top is not None:
        torso = {p for p in body if p[1] >= rib_top and p not in tail and p not in sockets}
        if torso:
            bot = max(p[1] for p in torso) - 1
            span = bot - rib_top
            steps = 3 if span >= 6 else 2
            for i in range(steps):
                y = rib_top + int((i + 0.5) * span / steps)
                row = [x for x, yy in torso if yy == y]
                if len(row) < 3:
                    continue
                mid = sorted(row)[len(row) // 2]
                if len(row) <= 5:
                    notch(mid, y)
                else:
                    notch(mid - 1, y)
                    notch(mid + 1, y)

    # Cauda: um ponto escuro no miolo de cada vértebra, não um corte na largura toda.
    if tail:
        depth = {}
        stack = []
        for p in tail:
            if touches(p, blocked):
                depth[p] = 0
                stack.append(p)
        if not stack:
            stack = [next(iter(tail))]
            depth[stack[0]] = 0
        i = 0
        while i < len(stack):
            x, y = stack[i]
            i += 1
            for n in neighbors(x, y):
                if n in tail and n not in depth:
                    depth[n] = depth[(x, y)] + 1
                    stack.append(n)
        by_d = {}
        for p, d in depth.items():
            by_d.setdefault(d, []).append(p)
        for d, pts in by_d.items():
            if d > 1 and d % 3 == 0:
                p = max(pts, key=lambda q: dist.get(q, 0))
                if dist.get(p, 0) >= 1:
                    op[p] = CAVITY

    for x, y in claw_pts:
        if (x, y) not in sockets:
            op[x, y] = BONE_HI

    return out


def to_paletted(im):
    """PNG de paleta com transparência no índice 0, sem borrar o pixel art."""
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


def build_sheet(dex, name):
    fw, fh, n, rows = SHEETS[dex][name]
    src_path = ROOT / "assets" / "pokemon" / str(dex) / f"{name}.png"
    src = Image.open(src_path).convert("RGBA")
    if src.size != (fw * n, fh * rows):
        raise SystemExit(f"{src_path} é {src.size}, esperado {(fw * n, fh * rows)}")
    sheet = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(rows):
        for col in range(n):
            frame = process_frame(src, col * fw, row * fh, fw, fh)
            sheet.paste(frame, (col * fw, row * fh))
    out = to_paletted(sheet)
    dest = src_path.parent / "halloween" / f"{name}.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    out.save(dest, optimize=True)
    return dest, sheet


# Osso marfim -> roxo. A chama verde não entra neste mapa.
SHINY = {
    (255, 252, 242): (244, 214, 255, 255),
    (236, 220, 188): (186, 110, 230, 255),
    (176, 148, 108): (112, 48, 168, 255),
    (48, 22, 28): (54, 16, 72, 255),
    (20, 8, 14): (24, 6, 36, 255),
    (210, 235, 200): (220, 190, 245, 255),
    (140, 196, 150): (150, 100, 200, 255),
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


def build_shiny(dex):
    src_dir = ROOT / "assets" / "pokemon" / str(dex) / "halloween"
    dest_dir = src_dir / "s"
    dest_dir.mkdir(parents=True, exist_ok=True)
    sheets = {}
    for name in SHEETS[dex]:
        src = Image.open(src_dir / f"{name}.png")
        painted = to_shiny(src)
        out = to_paletted(painted)
        dest = dest_dir / f"{name}.png"
        out.save(dest, optimize=True)
        sheets[name] = painted
        print(f"{dex} shiny {name}: {painted.size} -> {dest.relative_to(ROOT)}")
    return sheets


def preview(dex, sheets):
    scale = 4
    gap = 8
    names = {4: "charmander", 5: "charmeleon", 6: "charizard"}
    fw, fh, _n, rows = SHEETS[dex]["Idle"]
    src = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "Idle.png").convert("RGBA")
    hall = sheets["Idle"]
    cell_w = fw * scale
    cell_h = fh * scale
    idle_img = Image.new("RGBA", (cell_w * 2 + gap, cell_h * rows + gap * (rows - 1)), (18, 16, 20, 255))
    for row in range(rows):
        o = src.crop((0, row * fh, fw, (row + 1) * fh)).resize((cell_w, cell_h), Image.NEAREST)
        h = hall.crop((0, row * fh, fw, (row + 1) * fh)).resize((cell_w, cell_h), Image.NEAREST)
        y = row * (cell_h + gap)
        idle_img.paste(o, (0, y))
        idle_img.paste(h, (cell_w + gap, y))
    dest = ROOT / "tools" / "out"
    dest.mkdir(parents=True, exist_ok=True)
    idle_img.save(dest / f"{names[dex]}-halloween-idle-dirs.png")


def preview_shiny(dex, sheets):
    scale = 4
    gap = 8
    names = {4: "charmander", 5: "charmeleon", 6: "charizard"}
    fw, fh, _n, rows = SHEETS[dex]["Idle"]
    normal = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "halloween" / "Idle.png").convert("RGBA")
    shiny = sheets["Idle"]
    cell_w = fw * scale
    cell_h = fh * scale
    img = Image.new("RGBA", (cell_w * 2 + gap, cell_h * rows + gap * (rows - 1)), (18, 12, 24, 255))
    for row in range(rows):
        a = normal.crop((0, row * fh, fw, (row + 1) * fh)).resize((cell_w, cell_h), Image.NEAREST)
        b = shiny.crop((0, row * fh, fw, (row + 1) * fh)).resize((cell_w, cell_h), Image.NEAREST)
        y = row * (cell_h + gap)
        img.paste(a, (0, y))
        img.paste(b, (cell_w + gap, y))
    dest = ROOT / "tools" / "out"
    dest.mkdir(parents=True, exist_ok=True)
    img.save(dest / f"{names[dex]}-halloween-shiny-idle-dirs.png")


def main():
    import sys
    args = sys.argv[1:]
    shiny = False
    if "--shiny" in args:
        shiny = True
        args = [a for a in args if a != "--shiny"]
    dexes = [int(a) for a in args] or ([4, 5, 6] if shiny else [5, 6])
    for dex in dexes:
        if shiny:
            preview_shiny(dex, build_shiny(dex))
            continue
        sheets = {}
        for name in SHEETS[dex]:
            dest, sheet = build_sheet(dex, name)
            sheets[name] = sheet
            print(f"{dex} {name}: {sheet.size} -> {dest.relative_to(ROOT)}")
        preview(dex, sheets)


if __name__ == "__main__":
    main()
