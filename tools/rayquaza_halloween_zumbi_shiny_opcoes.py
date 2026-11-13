#!/usr/bin/env python3
"""Cinco shinies da skin Halloween Zumbi do Rayquaza (dex 384).

Só troca paleta em cima da arte Zumbi já definida; não grava em assets.

  python3 tools/rayquaza_halloween_zumbi_shiny_opcoes.py
  python3 tools/rayquaza_halloween_zumbi_shiny_opcoes.py valid
"""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

SPEC = importlib.util.spec_from_file_location(
    "rayquaza_halloween_opcoes", ROOT / "tools/rayquaza_halloween_opcoes.py"
)
RQ = importlib.util.module_from_spec(SPEC)
assert SPEC.loader
SPEC.loader.exec_module(RQ)

W, H = RQ.W, RQ.H
ROW_FACE = RQ.ROW_FACE
ROW_SIDE = RQ.ROW_SIDE

KEEP = {(0, 0, 0)}

# Papéis: contorno, sutura, veia, corpo (3 tons), anéis, sangue (2), olhos (2), resíduo azul.
LUAR = {
    (16, 12, 14): (20, 24, 32),
    (48, 40, 44): (56, 68, 80),
    (88, 108, 136): (120, 148, 176),
    (148, 152, 158): (140, 164, 188),
    (188, 168, 160): (168, 188, 208),
    (196, 200, 204): (192, 212, 228),
    (228, 208, 200): (216, 228, 240),
    (184, 96, 88): (176, 192, 208),
    (168, 32, 40): (112, 72, 80),
    (220, 64, 56): (140, 96, 104),
    (220, 48, 40): (168, 204, 255),
    (255, 120, 96): (208, 232, 255),
    (183, 207, 255): (200, 224, 255),
}

GANGRENA = {
    (16, 12, 14): (12, 20, 8),
    (48, 40, 44): (32, 48, 24),
    (88, 108, 136): (64, 96, 40),
    (148, 152, 158): (88, 120, 56),
    (188, 168, 160): (104, 136, 64),
    (196, 200, 204): (128, 160, 80),
    (228, 208, 200): (160, 184, 96),
    (184, 96, 88): (136, 104, 48),
    (168, 32, 40): (88, 64, 24),
    (220, 64, 56): (120, 88, 32),
    (220, 48, 40): (224, 240, 64),
    (255, 120, 96): (255, 255, 120),
    (183, 207, 255): (200, 232, 120),
}

LACAIO = {
    (16, 12, 14): (28, 20, 12),
    (48, 40, 44): (64, 48, 32),
    (88, 108, 136): (104, 72, 56),
    (148, 152, 158): (148, 112, 88),
    (188, 168, 160): (176, 136, 104),
    (196, 200, 204): (204, 168, 128),
    (228, 208, 200): (228, 196, 152),
    (184, 96, 88): (192, 120, 64),
    (168, 32, 40): (144, 24, 20),
    (220, 64, 56): (200, 48, 32),
    (220, 48, 40): (255, 120, 48),
    (255, 120, 96): (255, 168, 96),
    (183, 207, 255): (255, 200, 140),
}

ETER = {
    (16, 12, 14): (24, 16, 32),
    (48, 40, 44): (72, 48, 96),
    (88, 108, 136): (160, 96, 192),
    (148, 152, 158): (176, 132, 200),
    (188, 168, 160): (200, 160, 220),
    (196, 200, 204): (228, 196, 244),
    (228, 208, 200): (248, 224, 255),
    (184, 96, 88): (236, 168, 228),
    (168, 32, 40): (128, 56, 136),
    (220, 64, 56): (176, 96, 200),
    (220, 48, 40): (96, 232, 255),
    (255, 120, 96): (200, 252, 255),
    (183, 207, 255): (220, 244, 255),
}

ARSENICO = {
    (16, 12, 14): (24, 24, 8),
    (48, 40, 44): (72, 64, 16),
    (88, 108, 136): (56, 120, 24),
    (148, 152, 158): (152, 152, 40),
    (188, 168, 160): (184, 172, 56),
    (196, 200, 204): (216, 204, 72),
    (228, 208, 200): (244, 232, 104),
    (184, 96, 88): (208, 176, 32),
    (168, 32, 40): (144, 16, 64),
    (220, 64, 56): (200, 32, 80),
    (220, 48, 40): (168, 255, 64),
    (255, 120, 96): (232, 255, 96),
    (183, 207, 255): (248, 255, 168),
}

# Detalhes extras (pontos isolados) — só Éter e Arsênico na prévia.
ETER_MIST = (12, 8, 28, 255)
ETER_GLOW = (80, 240, 255, 255)
ETER_GLOW_HI = (200, 255, 255, 255)
ETER_SIGIL = (240, 144, 255, 255)
ETER_SIGIL_DK = (128, 56, 176, 255)
ETER_WISP = (196, 220, 255, 255)

ARS_BLISTER = (255, 248, 128, 255)
ARS_PUS = (232, 255, 96, 255)
ARS_VENOM = (64, 152, 24, 255)
ARS_VENOM_DK = (32, 88, 8, 255)
ARS_SCAB = (168, 128, 24, 255)
ARS_WINE = (160, 24, 72, 255)
ARS_WINE_HI = (224, 48, 104, 255)

SIDE_RING = {(38, 21), (40, 21), (42, 21), (40, 25), (39, 26)}
SIDE_STITCH = {(50, 20), (33, 32), (42, 38), (54, 41), (48, 47)}

THEMES = [
    ("Luar", LUAR, "cadáver gelado; veias prata; olhos gelo; sangue seco"),
    ("Gangrena", GANGRENA, "podre vivo; corpo oliva; olhos tóxicos; ferrugem"),
    ("Lacaio", LACAIO, "múmia quente; anéis cobre; olhos brasa; sangue vivo"),
    ("Éter", ETER, "lavanda; veias roxa; olhos ciano; brilho e fendas espectrais"),
    ("Arsênico", ARSENICO, "pele amarela; anéis cobre; veias verdes; bolhas e pus"),
]

DETAIL_THEMES = frozenset({"Éter", "Arsênico"})

ANIMS = {
    "Idle": (80, 120),
    "Walk": (80, 128),
    "Attack": (176, 144),
    "Shoot": (112, 120),
    "Charge": (80, 120),
    "Hurt": (80, 136),
    "Faint": (80, 136),
}


def zumbi_frame(fr: Image.Image, *, stamp: bool) -> Image.Image:
    if stamp:
        return RQ.paint(fr, "zumbi")
    out = fr.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = RQ.recolor_zumbi((r, g, b), x, y)
    return out


def zumbi_sheet(name: str) -> Image.Image:
    fw, fh = ANIMS[name]
    sheet = Image.open(ROOT / "assets/pokemon/384" / f"{name}.png").convert("RGBA")
    sw, sh = sheet.size
    cols = sw // fw
    rows = sh // fh
    out = sheet.copy()
    for row in range(rows):
        for col in range(cols):
            x0, y0 = col * fw, row * fh
            fr = sheet.crop((x0, y0, x0 + fw, y0 + fh))
            stamp = name == "Idle" and row == ROW_FACE and col == 0
            painted = zumbi_frame(fr, stamp=stamp)
            out.paste(painted, (x0, y0))
    return out


def front_zumbi(row: int = ROW_FACE) -> Image.Image:
    return RQ.paint(RQ.idle_row(row), "zumbi")


def embellish(im: Image.Image, theme: str, row: int) -> Image.Image:
    """Carimbos temáticos por cima do recolor (só frente/lado)."""
    out = im.copy()
    face = row == ROW_FACE
    stamps: dict[tuple[int, int], tuple[int, int, int, int]] = {}
    le, re = RQ.FACE_EYES

    if theme == "Éter":
        if face:
            stamps.update({p: ETER_GLOW for p in RQ.F_RING_CRACK})
            stamps.update({p: ETER_SIGIL_DK for p in RQ.F_SCARS})
            stamps.update({p: ETER_SIGIL for p in RQ.F_SIGIL})
            stamps.update({p: ETER_WISP for p in RQ.F_RIBS})
            stamps.update({p: ETER_GLOW_HI for p in RQ.ZOMB_EXTRA})
            stamps.update({p: ETER_MIST for p in RQ.F_RING_GAP if (p[0] + p[1]) % 2})
            stamps.update({p: ETER_WISP for p in RQ.F_FIN_L | RQ.F_FIN_R if p[1] % 2})
            stamps.update(RQ.eye_stamps(le, re, ETER_GLOW_HI, ETER_SIGIL_DK, ETER_GLOW, ETER_WISP))
        else:
            stamps.update({p: ETER_GLOW for p in SIDE_RING})
            stamps.update({p: ETER_SIGIL for p in SIDE_STITCH})
            stamps.update({p: ETER_WISP for p in RQ.F_DRIP})
            stamps.update({p: ETER_MIST for p in {(59, 56), (57, 58), (17, 53)}})

    elif theme == "Arsênico":
        if face:
            stamps.update({p: ARS_BLISTER for p in RQ.F_RING_CRACK})
            stamps.update({p: ARS_VENOM_DK for p in RQ.F_SCARS})
            stamps.update({p: ARS_VENOM for p in RQ.F_DRIP})
            stamps.update({p: ARS_WINE for p in RQ.F_BITE})
            stamps.update({p: ARS_WINE_HI for p in RQ.F_RIBS})
            stamps.update({p: ARS_PUS for p in RQ.ZOMB_EXTRA})
            stamps.update({p: ARS_SCAB for p in RQ.F_SIGIL})
            stamps.update({p: ARS_VENOM for p in RQ.F_FIN_L if (p[0] + p[1]) % 2})
            stamps.update(RQ.eye_stamps(le, re, ARS_PUS, ARS_VENOM_DK, ARS_BLISTER))
        else:
            stamps.update({p: ARS_BLISTER for p in SIDE_RING})
            stamps.update({p: ARS_VENOM for p in SIDE_STITCH})
            stamps.update({p: ARS_WINE for p in RQ.F_DRIP})
            stamps.update({p: ARS_PUS for p in {(32, 50), (49, 56)}})

    RQ.stamp_px(out, stamps)
    return out


def finish_shiny(im: Image.Image, theme: str, table: dict, row: int) -> Image.Image:
    painted = recolor(im, table)
    if theme in DETAIL_THEMES:
        painted = embellish(painted, theme, row)
    return painted


def recolor(im: Image.Image, table: dict[tuple[int, int, int], tuple[int, int, int]]) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing: set[tuple[int, int, int]] = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0 or (r, g, b) in KEEP:
                continue
            nxt = table.get((r, g, b))
            if nxt is None:
                missing.add((r, g, b))
                continue
            px[x, y] = (*nxt, 255)
    if missing:
        raise SystemExit(f"sem mapa para {sorted(missing)}")
    return out


def cell(im: Image.Image, scale: int, cw: int, ch: int) -> Image.Image:
    box = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    tile = 12
    draw = ImageDraw.Draw(box)
    for ty in range(0, ch, tile):
        for tx in range(0, cw, tile):
            fill = (46, 40, 54, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 26, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    bb = im.getbbox()
    crop = im.crop(bb) if bb else im
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((cw - drawn.width) // 2, (ch - drawn.height) // 2 + 4))
    return box


def validate() -> None:
    for name in ANIMS:
        base = zumbi_sheet(name)
        palette = {
            p[:3]
            for y in range(base.height)
            for x in range(base.width)
            if (p := base.getpixel((x, y)))[3] and p[:3] not in KEEP
        }
        for _, table, _ in THEMES:
            recolor(base, table)
        extra = palette - set().union(*(t.keys() for _, t, _ in THEMES))
        if extra:
            raise SystemExit(f"{name}: cores fora dos mapas: {sorted(extra)}")
    print("ok validação — 7 animações × 5 temas")


def board() -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    views = [
        ("Frente", ROW_FACE),
        ("Lado", ROW_SIDE),
    ]
    columns = [("Zumbi", None)] + [(t, tbl) for t, tbl, _ in THEMES]
    pad = 14
    cell_w, cell_h = 200, 300
    label_h = 34
    head = 72
    rows = len(views)
    width = pad + len(columns) * (cell_w + pad)
    height = head + rows * (label_h + cell_h + pad) + pad
    canvas = Image.new("RGBA", (width, height), (22, 16, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)

    draw.text((pad, 12), "Rayquaza Halloween Zumbi — 5 shinies", font=font, fill=(244, 236, 220, 255))
    draw.text(
        (pad, 38),
        "Paletas + detalhes em Éter e Arsênico. Contorno preto permanece.",
        font=small,
        fill=(176, 164, 148, 255),
    )

    for ci, (col_title, table) in enumerate(columns):
        x = pad + ci * (cell_w + pad)
        note = "referência da skin" if table is None else next(n for t, tbl, n in THEMES if t == col_title)
        draw.text((x, head), col_title, font=font, fill=(244, 236, 220, 255))
        draw.text((x, head + 22), note, font=small, fill=(176, 164, 148, 255))

        for ri, (view_name, row) in enumerate(views):
            base = front_zumbi(row)
            if table is None:
                painted = base
            else:
                painted = finish_shiny(base, col_title, table, row)
            y = head + 48 + ri * (label_h + cell_h + pad)
            draw.text((x, y), view_name, font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(painted, 5, cell_w, cell_h), (x, y + 18))
            if ri == 0 and table is not None:
                zoom = painted.resize((painted.width * 8, painted.height * 8), Image.NEAREST)
                slug = col_title.lower()
                zoom.save(OUT / f"rayquaza-hw-zumbi-shiny-{slug}-frente-8x.png")

    out = OUT / "rayquaza-halloween-zumbi-shiny-opcoes.png"
    canvas.save(out)
    front_zumbi().resize((W * 8, H * 8), Image.NEAREST).save(
        OUT / "rayquaza-hw-zumbi-base-frente-8x.png"
    )
    return out


def main() -> None:
    if "valid" in sys.argv:
        validate()
        return
    validate()
    path = board()
    print("ok", path)


if __name__ == "__main__":
    main()
