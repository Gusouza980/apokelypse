#!/usr/bin/env python3
"""Skin de Halloween do Lugia (dex 249): Putrefação.

Recolore a folha base no lugar. Pluma com mofo, barriga em carne, olhos
em verde tóxico. O shiny só troca essa paleta para roxo; o desenho fica.

  python3 tools/lugia_halloween_sprite.py

Saída: assets/pokemon/249/halloween/{Anim}.png
       assets/pokemon/249/halloween/s/{Anim}.png
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
DEX = ROOT / "assets" / "pokemon" / "249"

# (w, h, quadros, âncora) — igual a G.SPRITE_META[249]
SHEETS = {
    "Idle": (72, 96, 2, 35.5, 51.5),
    "Walk": (80, 96, 2, 39.5, 51.5),
    "Attack": (104, 112, 10, 51.5, 58.5),
    "Shoot": (88, 128, 11, 43.5, 56.5),
    "Charge": (72, 96, 10, 36.5, 51.5),
    "Hurt": (88, 112, 2, 43.5, 55.5),
    "Faint": (88, 112, 2, 43.5, 55.5),
}
ROWS = 8
IDLE_AX, IDLE_AY = 35.5, 51.5

WHITE = (255, 255, 255)
LIGHT = (183, 191, 199)
BLUE_M = (103, 135, 175)
BLUE_L = (135, 159, 255)
BLUE_D = (87, 103, 183)
BLUE_DD = (55, 63, 143)
BLUE_DM = (79, 95, 151)
INK = (0, 0, 0)
BODY = {WHITE, LIGHT}
SPIKE = {BLUE_M, BLUE_L, BLUE_D, BLUE_DD, BLUE_DM}

PROJ_HI = (223, 119, 31)
PROJ_LO = (119, 63, 0)
HURT_HI = (255, 151, 71)
HURT_LO = (175, 103, 31)

HOLE = (18, 12, 22, 255)
BLOOD = (168, 32, 40, 255)
BLOOD_HI = (220, 64, 56, 255)

PUTR_SKIN = (168, 144, 104, 255)
PUTR_SKIN_HI = (214, 188, 140, 255)
PUTR_MOLD = (104, 132, 72, 255)
PUTR_MOLD_HI = (148, 176, 96, 255)
PUTR_MEAT = (152, 88, 64, 255)
PUTR_MEAT_HI = (196, 112, 80, 255)
PUTR_BONE = (112, 88, 56, 255)
PUTR_SLIME = (88, 112, 48, 255)
PUTR_PUS = (220, 208, 120, 255)
PUTR_SOCKET = (40, 56, 24, 255)
PUTR_TOX = (56, 255, 88, 255)
PUTR_TOX_HI = (186, 255, 120, 255)
PUTR_INK = (20, 16, 10, 255)

# Shiny: a mesma Putrefação, paleta roxa (mofo, carne, olho neon).
PURPLE = {
    PUTR_SKIN: (168, 140, 168, 255),
    PUTR_SKIN_HI: (214, 180, 210, 255),
    PUTR_MOLD: (112, 64, 148, 255),
    PUTR_MOLD_HI: (168, 96, 204, 255),
    PUTR_MEAT: (148, 72, 108, 255),
    PUTR_MEAT_HI: (196, 104, 148, 255),
    PUTR_BONE: (120, 84, 132, 255),
    PUTR_SLIME: (88, 40, 128, 255),
    PUTR_PUS: (214, 176, 220, 255),
    PUTR_SOCKET: (40, 20, 56, 255),
    PUTR_TOX: (210, 72, 255, 255),
    PUTR_TOX_HI: (236, 176, 255, 255),
    PUTR_INK: (16, 10, 22, 255),
    BLOOD: (140, 32, 88, 255),
    BLOOD_HI: (200, 64, 120, 255),
    HOLE: (22, 10, 28, 255),
}

# Marcas do Idle de frente, relativas ao centro dos olhos (35, 15).
FACE_MARKS = {
    "bite": {(36, 44), (35, 45), (37, 45)},
    "scars": {(33, 38), (38, 38), (36, 37)},
    "drip": {(22, 52), (49, 52)},
    "ribs": {(34, 39), (35, 40), (36, 41), (37, 40), (35, 42), (36, 43)},
    "pus": {(32, 41), (38, 40), (24, 50), (47, 49), (36, 38)},
    "wing": {(49, 48), (48, 49), (50, 50), (47, 51)},
}
EYE_REF = (35, 15)


def anchor_shift(name: str) -> tuple[int, int]:
    ax, ay = SHEETS[name][3], SHEETS[name][4]
    return round(ax - IDLE_AX), round(ay - IDLE_AY)


def belly_torso(view: str, x: int, y: int, dx: int, dy: int, eyes: list[tuple[int, int]]) -> bool:
    """Torso só. Na frente acompanha o olho (o corpo sobe e desce no quadro)."""
    if view == "face" and eyes:
        cx = sum(e[0] for e in eyes) / len(eyes)
        cy = sum(e[1] for e in eyes) / len(eyes)
        return (cy + 18) <= y <= (cy + 25) and (cx - 3) <= x <= (cx + 4)
    if view == "back":
        xx, yy = x - dx, y - dy
        if yy < 44 or yy > 49:
            return False
        if yy <= 46:
            return 32 <= xx <= 40
        return 34 <= xx <= 38
    return False


def recolor_putrefacao(src, x, y, view, dx, dy, eyes, anim: str):
    if src == INK:
        return PUTR_INK
    if anim in ("Hurt", "Faint") and src == HURT_HI:
        return BLOOD_HI
    if anim in ("Hurt", "Faint") and src == HURT_LO:
        return BLOOD
    if anim == "Shoot" and src == PROJ_HI:
        return PUTR_TOX_HI
    if anim == "Shoot" and src == PROJ_LO:
        return PUTR_TOX
    if belly_torso(view, x, y, dx, dy, eyes):
        if src in BODY or src == BLUE_L:
            return PUTR_MEAT_HI if (x + y) % 3 else PUTR_MEAT
        if src in SPIKE:
            return PUTR_BONE
    if src == WHITE:
        return PUTR_SKIN_HI if (x + y * 2) % 4 else PUTR_PUS
    if src == LIGHT:
        return PUTR_MOLD_HI if (x + y) % 5 < 2 else PUTR_MOLD
    if src == BLUE_L:
        return PUTR_MEAT
    if src in (BLUE_DD, BLUE_D):
        return PUTR_SOCKET
    if src in (BLUE_M, BLUE_DM):
        return PUTR_BONE if (x + y) % 3 else PUTR_SLIME
    if src in BODY:
        return PUTR_MOLD_HI
    return (*src, 255)


def face_eyes(fr: Image.Image) -> list[tuple[int, int]]:
    """Branco entre dois pretos, com azul da máscara ao lado. Não pega a crista."""
    px = fr.load()
    w, h = fr.size
    hits = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if px[x, y][:3] != WHITE:
                continue
            if px[x - 1, y][:3] != INK or px[x + 1, y][:3] != INK:
                continue
            near = False
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    if px[x + dx, y + dy][:3] == BLUE_DD:
                        near = True
            if near:
                hits.append((x, y))
    return hits


def side_eyes(fr: Image.Image) -> list[tuple[int, int]]:
    """Crescente azul do olho de perfil. A crista de cima não entra no mesmo bloco."""
    px = fr.load()
    w, h = fr.size
    seen: set[tuple[int, int]] = set()
    comps: list[list[tuple[int, int]]] = []
    limit = int(h * 0.42)
    for y in range(limit):
        for x in range(w):
            if (x, y) in seen or px[x, y][:3] != BLUE_DD:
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
                    if px[nx, ny][:3] == BLUE_DD:
                        seen.add((nx, ny))
                        q.append((nx, ny))
            if len(cells) >= 4:
                comps.append(cells)
    if not comps:
        return []
    comps.sort(key=lambda c: sum(p[1] for p in c) / len(c))
    return comps[-1]


def back_eyes(fr: Image.Image) -> list[tuple[int, int]]:
    """Ponta da máscara no topo da cabeça. Crista do dorso fica de fora."""
    bb = fr.getbbox()
    if not bb:
        return []
    x0, y0, x1, _y1 = bb
    cx = (x0 + x1) / 2
    px = fr.load()
    hits = []
    for y in range(y0, min(fr.height, y0 + 14)):
        for x in range(fr.width):
            if abs(x - cx) > 16:
                continue
            if px[x, y][:3] == BLUE_DD:
                hits.append((x, y))
    return hits


def eye_stamps(eyes: list[tuple[int, int]], hi, mid) -> dict:
    out = {}
    for ex, ey in eyes:
        out[(ex, ey)] = hi
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            out[(ex + dx, ey + dy)] = mid
    return out


def shift_marks(points: set[tuple[int, int]], eyes: list[tuple[int, int]]) -> set[tuple[int, int]]:
    if not eyes:
        return set()
    cx = sum(e[0] for e in eyes) / len(eyes)
    cy = sum(e[1] for e in eyes) / len(eyes)
    ox, oy = cx - EYE_REF[0], cy - EYE_REF[1]
    return {(round(x + ox), round(y + oy)) for x, y in points}


def paint(fr: Image.Image, row: int, anim: str) -> Image.Image:
    im = fr.copy()
    px = im.load()
    dx, dy = anchor_shift(anim)
    view = "face" if row in (0, 1, 7) else "back" if row in (3, 4, 5) else "side"
    eyes = face_eyes(fr) if view == "face" else []
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if not a:
                continue
            px[x, y] = recolor_putrefacao((r, g, b), x, y, view, dx, dy, eyes, anim)
    stamps: dict[tuple[int, int], tuple] = {}
    if view == "face" and eyes:
        stamps.update(eye_stamps(eyes, PUTR_TOX_HI, PUTR_TOX))
        stamps.update({p: BLOOD for p in shift_marks(FACE_MARKS["bite"], eyes)})
        stamps.update({p: BLOOD_HI for p in shift_marks(FACE_MARKS["scars"], eyes)})
        stamps.update({p: PUTR_SLIME for p in shift_marks(FACE_MARKS["drip"], eyes)})
        stamps.update({p: PUTR_MEAT for p in shift_marks(FACE_MARKS["ribs"], eyes)})
        stamps.update({p: PUTR_PUS for p in shift_marks(FACE_MARKS["pus"], eyes)})
        stamps.update({p: HOLE for p in shift_marks(FACE_MARKS["wing"], eyes)})
    elif view == "side":
        eye = side_eyes(fr)
        if eye:
            cy = sum(p[1] for p in eye) / len(eye)
            for p in eye:
                stamps[p] = PUTR_TOX_HI if p[1] >= cy else PUTR_TOX
    elif view == "back":
        for p in back_eyes(fr):
            stamps[p] = PUTR_TOX_HI
    for (x, y), col in stamps.items():
        if 0 <= x < w and 0 <= y < h and px[x, y][3]:
            px[x, y] = col
    return im


def recolor_purple(im: Image.Image) -> Image.Image:
    out = im.copy()
    px = out.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p in PURPLE:
                px[x, y] = PURPLE[p]
    return out


def to_paletted(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    colors = {(0, 0, 0, 0)}
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            colors.add(px[x, y])
    ordered = [(0, 0, 0, 0)] + sorted(c for c in colors if c[3] != 0)
    if len(ordered) > 256:
        raise SystemExit(f"paleta com {len(ordered)} cores")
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


def build(name: str) -> Image.Image:
    fw, fh, n, _ax, _ay = SHEETS[name]
    src = Image.open(DEX / f"{name}.png").convert("RGBA")
    expect = (fw * n, fh * ROWS)
    if src.size != expect:
        raise SystemExit(f"{name} é {src.size}, esperado {expect}")
    sheet = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(ROWS):
        for col in range(n):
            frame = src.crop((col * fw, row * fh, (col + 1) * fw, (row + 1) * fh))
            sheet.paste(paint(frame, row, name), (col * fw, row * fh))
    normal = to_paletted(sheet)
    shiny = to_paletted(recolor_purple(sheet))
    dest = DEX / "halloween" / f"{name}.png"
    dest_s = DEX / "halloween" / "s" / f"{name}.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest_s.parent.mkdir(parents=True, exist_ok=True)
    normal.save(dest, optimize=True)
    shiny.save(dest_s, optimize=True)
    return sheet


def trim(im: Image.Image, pad: int = 2) -> Image.Image:
    bb = im.getbbox()
    if not bb:
        return im
    x0, y0, x1, y1 = bb
    return im.crop((
        max(0, x0 - pad), max(0, y0 - pad),
        min(im.width, x1 + pad), min(im.height, y1 + pad),
    ))


def preview(sheet: Image.Image, path: Path) -> None:
    fw, fh = SHEETS["Idle"][0], SHEETS["Idle"][1]
    scale = 4
    labels = ["frente", "diag.", "lado", "diag. costas", "costas", "diag. costas", "lado", "diag."]
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    font = ImageFont.truetype(font_path, 13) if Path(font_path).exists() else ImageFont.load_default()
    purple = recolor_purple(sheet)
    cells = []
    for row, label in enumerate(labels):
        a = trim(sheet.crop((0, row * fh, fw, (row + 1) * fh)))
        b = trim(purple.crop((0, row * fh, fw, (row + 1) * fh)))
        cells.append((label, a, b))
    gap, label_h = 10, 16
    col_w = max(max(a.width, b.width) for _, a, b in cells) * scale
    row_h = max(max(a.height, b.height) for _, a, b in cells) * scale
    width = gap + 2 * (col_w + gap)
    height = gap + len(cells) * (label_h + row_h + gap)
    canvas = Image.new("RGBA", (width, height), (18, 16, 22, 255))
    draw = ImageDraw.Draw(canvas)
    y = gap
    for label, normal, shiny in cells:
        draw.text((gap, y), f"{label}  ·  normal / shiny", fill=(230, 226, 220, 255), font=font)
        y += label_h
        for i, im in enumerate((normal, shiny)):
            z = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
            x = gap + i * (col_w + gap) + (col_w - z.width) // 2
            yy = y + (row_h - z.height) // 2
            canvas.alpha_composite(z, (x, yy))
        y += row_h + gap
    OUT.mkdir(parents=True, exist_ok=True)
    canvas.save(path)


def main() -> None:
    idle = None
    for name in SHEETS:
        sheet = build(name)
        if name == "Idle":
            idle = sheet
        print(name, "ok")
    assert idle is not None
    preview(idle, OUT / "lugia-putrefacao-idle-dirs.png")
    # A prévia já junta normal e shiny. A segunda folha é só o shiny, 8 direções.
    purple = recolor_purple(idle)
    fw, fh = SHEETS["Idle"][0], SHEETS["Idle"][1]
    scale = 4
    gap = 8
    frames = [trim(purple.crop((0, row * fh, fw, (row + 1) * fh))) for row in range(ROWS)]
    col_w = max(f.width for f in frames) * scale
    row_h = max(f.height for f in frames) * scale
    canvas = Image.new("RGBA", (gap + col_w + gap, gap + ROWS * (row_h + gap)), (18, 16, 22, 255))
    y = gap
    for fr in frames:
        z = fr.resize((fr.width * scale, fr.height * scale), Image.NEAREST)
        canvas.alpha_composite(z, (gap + (col_w - z.width) // 2, y + (row_h - z.height) // 2))
        y += row_h + gap
    canvas.save(OUT / "lugia-putrefacao-shiny-idle-dirs.png")
    print("prévias ok")


if __name__ == "__main__":
    main()
