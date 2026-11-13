#!/usr/bin/env python3
"""Skin de Halloween do Rayquaza (dex 384): Zumbi, shiny Éter.

Recolore a folha base no lugar. Corpo cinza esfolado, anéis em carne,
olhos vermelhos. O shiny troca essa paleta para lavanda e ciano.

  python3 tools/rayquaza_halloween_sprite.py

Saída: assets/pokemon/384/halloween/{Anim}.png
       assets/pokemon/384/halloween/s/{Anim}.png
"""
from __future__ import annotations

import importlib.util
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
DEX = ROOT / "assets" / "pokemon" / "384"

SPEC = importlib.util.spec_from_file_location(
    "rayquaza_halloween_opcoes", ROOT / "tools/rayquaza_halloween_opcoes.py"
)
RQ = importlib.util.module_from_spec(SPEC)
assert SPEC.loader
SPEC.loader.exec_module(RQ)

SHINY = importlib.util.spec_from_file_location(
    "rayquaza_halloween_zumbi_shiny_opcoes",
    ROOT / "tools/rayquaza_halloween_zumbi_shiny_opcoes.py",
)
ZS = importlib.util.module_from_spec(SHINY)
assert SHINY.loader
SHINY.loader.exec_module(ZS)

# (w, h, quadros, âncora) — igual a G.SPRITE_META[384]
SHEETS = {
    "Idle": (80, 120, 4, 39.5, 63.5),
    "Walk": (80, 128, 12, 39.5, 67.5),
    "Attack": (176, 144, 10, 87.5, 74.5),
    "Shoot": (112, 120, 11, 55.5, 61.5),
    "Charge": (80, 120, 10, 40.5, 63.5),
    "Hurt": (80, 136, 2, 39.5, 69.5),
    "Faint": (80, 136, 2, 39.5, 69.5),
}
ROWS = 8
EYE_REF = (39, 21)
SIDE_REF = (40, 23)
YELLOW = {(255, 247, 0), (223, 183, 0)}

KNOWN = (
    {RQ.INK, RQ.WHITE}
    | RQ.GREEN
    | RQ.RING
    | RQ.MARK
)


def recolor_pixel(src: tuple[int, int, int], x: int, y: int):
    painted = RQ.recolor_zumbi(src, x, y)
    if src in KNOWN or src == RQ.INK:
        return painted
    # Clarão do Hurt e restos de projétil: entram na pele morta, não ficam verdes.
    r, g, b = src
    lum = (r + g + b) / 3
    if g > r + 30 and g > b + 20:
        if lum > 180:
            return RQ.ZOMB_PEEL
        if lum > 120:
            return RQ.ZOMB_GREY_HI
        if lum > 70:
            return RQ.ZOMB_GREY
        return RQ.ZOMB_PEEL_DK
    if r > 180 and g > 140:
        return RQ.ZOMB_PEEL if lum > 160 else RQ.ZOMB_FLESH
    if r > g + 40 and r > b:
        return RQ.BLOOD_HI if lum > 140 else RQ.BLOOD
    if lum > 190:
        return RQ.ZOMB_PEEL
    if lum > 140:
        return RQ.ZOMB_GREY_HI
    if lum > 80:
        return RQ.ZOMB_GREY
    return RQ.ZOMB_PEEL_DK


def view_of(row: int) -> str:
    if row in (0, 1, 7):
        return "face"
    if row in (3, 4, 5):
        return "back"
    return "side"


def yellow_hits(fr: Image.Image) -> list[tuple[int, int]]:
    px = fr.load()
    w, h = fr.size
    bb = fr.getbbox()
    if not bb:
        return []
    y_cut = bb[1] + max(18, int((bb[3] - bb[1]) * 0.38))
    hits = []
    for y in range(bb[1], min(h, y_cut)):
        for x in range(w):
            if px[x, y][3] and px[x, y][:3] in YELLOW:
                hits.append((x, y))
    return hits


def face_eyes(fr: Image.Image) -> list[tuple[int, int]]:
    """Dois núcleos do anel amarelo da boca. A crista de cima não entra."""
    hits = yellow_hits(fr)
    if len(hits) < 4:
        return []
    seen: set[tuple[int, int]] = set()
    bag = set(hits)
    comps: list[list[tuple[int, int]]] = []
    for start in hits:
        if start in seen:
            continue
        q = deque([start])
        seen.add(start)
        cells: list[tuple[int, int]] = []
        while q:
            cx, cy = q.popleft()
            cells.append((cx, cy))
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)):
                nxt = (cx + dx, cy + dy)
                if nxt in bag and nxt not in seen:
                    seen.add(nxt)
                    q.append(nxt)
        if len(cells) >= 2:
            comps.append(cells)
    if len(comps) < 2:
        return []
    comps.sort(key=lambda c: sum(p[0] for p in c) / len(c))
    def center(cells: list[tuple[int, int]]) -> tuple[int, int]:
        return (
            round(sum(p[0] for p in cells) / len(cells)),
            round(sum(p[1] for p in cells) / len(cells)),
        )
    return [center(comps[0]), center(comps[-1])]


def shift_marks(points: set[tuple[int, int]], dx: int, dy: int) -> set[tuple[int, int]]:
    return {(x + dx, y + dy) for x, y in points}


def edge_voids(fr: Image.Image, points: set[tuple[int, int]]) -> set[tuple[int, int]]:
    """Só fura pixel opaco colado na borda do sprite (ponta arrancada)."""
    bb = fr.getbbox()
    if not bb:
        return set()
    px = fr.load()
    out = set()
    for x, y in points:
        if not (0 <= x < fr.width and 0 <= y < fr.height):
            continue
        if not px[x, y][3]:
            continue
        if min(x - bb[0], bb[2] - 1 - x, y - bb[1], bb[3] - 1 - y) <= 6:
            out.add((x, y))
    return out


def zumbi_stamps(fr: Image.Image, row: int) -> dict[tuple[int, int], tuple]:
    view = view_of(row)
    stamps: dict[tuple[int, int], tuple] = {}
    if view == "face":
        eyes = face_eyes(fr)
        if len(eyes) < 2:
            return stamps
        cx = sum(e[0] for e in eyes) / 2
        cy = sum(e[1] for e in eyes) / 2
        dx, dy = round(cx - EYE_REF[0]), round(cy - EYE_REF[1])
        le, re = eyes
        stamps.update(RQ.eye_stamps(le, re, RQ.EYE_RED, RQ.ZOMB_STITCH, RQ.EYE_RED_HI, sclera=RQ.ZOMB_PEEL))
        stamps.update({p: RQ.ZOMB_STITCH for p in shift_marks(RQ.F_SCARS, dx, dy)})
        stamps.update({p: RQ.ZOMB_FLESH for p in shift_marks(RQ.F_BITE, dx, dy)})
        stamps.update({p: RQ.BLOOD for p in shift_marks(RQ.F_RIBS, dx, dy)})
        voids = edge_voids(fr, shift_marks({(20, 52), (21, 53), (58, 51), (57, 52)}, dx, dy))
        stamps.update({p: (0, 0, 0, 0) for p in voids})
        stamps.update({p: RQ.BLOOD_HI for p in shift_marks(RQ.ZOMB_EXTRA, dx, dy)})
        stamps.update({p: RQ.ZOMB_VEIN for p in shift_marks(RQ.F_DRIP, dx, dy)})
        return stamps
    if view == "side":
        hits = yellow_hits(fr)
        if len(hits) < 3:
            return stamps
        cx = sum(p[0] for p in hits) / len(hits)
        cy = sum(p[1] for p in hits) / len(hits)
        dx, dy = round(cx - SIDE_REF[0]), round(cy - SIDE_REF[1])
        stamps.update({p: RQ.EYE_RED for p in shift_marks(ZS.SIDE_RING, dx, dy)})
        stamps.update({p: RQ.ZOMB_STITCH for p in shift_marks(ZS.SIDE_STITCH, dx, dy)})
        stamps.update({p: RQ.ZOMB_VEIN for p in shift_marks(RQ.F_DRIP, dx, dy)})
    return stamps


def paint_zumbi(fr: Image.Image, row: int) -> Image.Image:
    im = fr.copy()
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if not a:
                continue
            px[x, y] = recolor_pixel((r, g, b), x, y)
    RQ.stamp_px(im, zumbi_stamps(fr, row))
    return im


def ether_stamps(fr: Image.Image, row: int) -> dict[tuple[int, int], tuple]:
    """Detalhe do Éter por cima da paleta. As marcas seguem o mesmo deslocamento do Zumbi."""
    view = view_of(row)
    stamps: dict[tuple[int, int], tuple] = {}
    if view == "face":
        eyes = face_eyes(fr)
        if len(eyes) < 2:
            return stamps
        cx = sum(e[0] for e in eyes) / 2
        cy = sum(e[1] for e in eyes) / 2
        dx, dy = round(cx - EYE_REF[0]), round(cy - EYE_REF[1])
        stamps.update({p: ZS.ETER_GLOW for p in shift_marks(RQ.F_RING_CRACK, dx, dy)})
        stamps.update({p: ZS.ETER_SIGIL_DK for p in shift_marks(RQ.F_SCARS, dx, dy)})
        stamps.update({p: ZS.ETER_SIGIL for p in shift_marks(RQ.F_SIGIL, dx, dy)})
        stamps.update({p: ZS.ETER_WISP for p in shift_marks(RQ.F_RIBS, dx, dy)})
        stamps.update({p: ZS.ETER_GLOW_HI for p in shift_marks(RQ.ZOMB_EXTRA, dx, dy)})
        gaps = {p for p in shift_marks(RQ.F_RING_GAP, dx, dy) if (p[0] + p[1]) % 2}
        stamps.update({p: ZS.ETER_MIST for p in gaps})
        fins = {p for p in shift_marks(RQ.F_FIN_L | RQ.F_FIN_R, dx, dy) if p[1] % 2}
        stamps.update({p: ZS.ETER_WISP for p in fins})
        stamps.update(RQ.eye_stamps(eyes[0], eyes[1], ZS.ETER_GLOW_HI, ZS.ETER_SIGIL_DK, ZS.ETER_GLOW, ZS.ETER_WISP))
        return stamps
    if view == "side":
        hits = yellow_hits(fr)
        if len(hits) < 3:
            return stamps
        cx = sum(p[0] for p in hits) / len(hits)
        cy = sum(p[1] for p in hits) / len(hits)
        dx, dy = round(cx - SIDE_REF[0]), round(cy - SIDE_REF[1])
        stamps.update({p: ZS.ETER_GLOW for p in shift_marks(ZS.SIDE_RING, dx, dy)})
        stamps.update({p: ZS.ETER_SIGIL for p in shift_marks(ZS.SIDE_STITCH, dx, dy)})
        stamps.update({p: ZS.ETER_WISP for p in shift_marks(RQ.F_DRIP, dx, dy)})
    return stamps


def paint_ether(zumbi: Image.Image, src: Image.Image, row: int) -> Image.Image:
    painted = ZS.recolor(zumbi, ZS.ETER)
    RQ.stamp_px(painted, ether_stamps(src, row))
    return painted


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


def build(name: str) -> tuple[Image.Image, Image.Image]:
    fw, fh, n, _ax, _ay = SHEETS[name]
    src = Image.open(DEX / f"{name}.png").convert("RGBA")
    expect = (fw * n, fh * ROWS)
    if src.size != expect:
        raise SystemExit(f"{name} é {src.size}, esperado {expect}")
    normal = Image.new("RGBA", src.size, (0, 0, 0, 0))
    shiny = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(ROWS):
        for col in range(n):
            frame = src.crop((col * fw, row * fh, (col + 1) * fw, (row + 1) * fh))
            painted = paint_zumbi(frame, row)
            ether = paint_ether(painted, frame, row)
            normal.paste(painted, (col * fw, row * fh))
            shiny.paste(ether, (col * fw, row * fh))
    dest = DEX / "halloween" / f"{name}.png"
    dest_s = DEX / "halloween" / "s" / f"{name}.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest_s.parent.mkdir(parents=True, exist_ok=True)
    to_paletted(normal).save(dest, optimize=True)
    to_paletted(shiny).save(dest_s, optimize=True)
    return normal, shiny


def trim(im: Image.Image, pad: int = 2) -> Image.Image:
    bb = im.getbbox()
    if not bb:
        return im
    x0, y0, x1, y1 = bb
    return im.crop((
        max(0, x0 - pad), max(0, y0 - pad),
        min(im.width, x1 + pad), min(im.height, y1 + pad),
    ))


def preview(normal: Image.Image, shiny: Image.Image, path: Path) -> None:
    fw, fh = SHEETS["Idle"][0], SHEETS["Idle"][1]
    scale = 3
    labels = ["frente", "diag.", "lado", "diag. costas", "costas", "diag. costas", "lado", "diag."]
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    font = ImageFont.truetype(font_path, 13) if Path(font_path).exists() else ImageFont.load_default()
    cells = []
    for row, label in enumerate(labels):
        a = trim(normal.crop((0, row * fh, fw, (row + 1) * fh)))
        b = trim(shiny.crop((0, row * fh, fw, (row + 1) * fh)))
        cells.append((label, a, b))
    gap, label_h = 10, 16
    col_w = max(max(a.width, b.width) for _, a, b in cells) * scale
    row_h = max(max(a.height, b.height) for _, a, b in cells) * scale
    width = gap + 2 * (col_w + gap)
    height = gap + len(cells) * (label_h + row_h + gap)
    canvas = Image.new("RGBA", (width, height), (18, 16, 22, 255))
    draw = ImageDraw.Draw(canvas)
    y = gap
    for label, base, ether in cells:
        draw.text((gap, y), f"{label}  ·  zumbi / éter", fill=(230, 226, 220, 255), font=font)
        y += label_h
        for i, im in enumerate((base, ether)):
            z = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
            x = gap + i * (col_w + gap) + (col_w - z.width) // 2
            yy = y + (row_h - z.height) // 2
            canvas.alpha_composite(z, (x, yy))
        y += row_h + gap
    OUT.mkdir(parents=True, exist_ok=True)
    canvas.save(path)


def main() -> None:
    idle_n = idle_s = None
    for name in SHEETS:
        normal, shiny = build(name)
        if name == "Idle":
            idle_n, idle_s = normal, shiny
        print(name, "ok")
    assert idle_n is not None and idle_s is not None
    preview(idle_n, idle_s, OUT / "rayquaza-zumbi-idle-dirs.png")
    print("prévia", OUT / "rayquaza-zumbi-idle-dirs.png")


if __name__ == "__main__":
    main()
