#!/usr/bin/env python3
"""Mega Gengar shiny: recolor da folha normal já aceita.

Corpo branco, espinhos rosa, olho vermelho e gema dourada — a paleta
validada em tools/out/mega-gengar-shiny-front.png. Língua, dente e
contorno ficam. Geometria igual à de assets/pokemon/94/mega/.

  python3 tools/mega_gengar_shiny.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "pokemon" / "94" / "mega"
DEST = SRC / "s"
ANIMS = {
    "Idle": (40, 40, 8),
    "Walk": (40, 40, 4),
    "Attack": (80, 80, 11),
    "Shoot": (64, 64, 12),
    "Charge": (48, 40, 10),
    "Hurt": (48, 48, 2),
    "Faint": (48, 48, 2),
}

# Contorno, dente e língua.
KEEP = {
    (0, 0, 0),
    (255, 255, 255),
    (215, 63, 0),
}

# Corpo (claro → sombra), queixo, espinho, olho, gema.
TABLE = {
    (103, 77, 138): (225, 217, 218),
    (92, 62, 117): (177, 171, 172),
    (83, 42, 99): (156, 156, 156),
    (47, 24, 50): (91, 91, 91),
    (150, 140, 158): (243, 238, 239),
    (143, 11, 121): (207, 127, 174),
    (186, 5, 150): (221, 97, 170),
    (159, 0, 0): (200, 16, 40),
    (230, 62, 62): (213, 83, 98),
    (219, 174, 34): (230, 160, 26),
    (252, 219, 111): (228, 188, 122),
}


def recolor(im: Image.Image) -> Image.Image:
    out = im.convert("RGBA")
    px = out.load()
    missing = set()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a == 0 or (r, g, b) in KEEP:
                continue
            nxt = TABLE.get((r, g, b))
            if nxt is None:
                missing.add((r, g, b))
                continue
            px[x, y] = (*nxt, 255)
    if missing:
        raise SystemExit("sem mapa para " + ", ".join(f"#{r:02x}{g:02x}{b:02x}" for r, g, b in sorted(missing)))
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


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(SRC / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src))
        dest = DEST / f"{anim}.png"
        painted.save(dest, optimize=True)
        got = Image.open(dest)
        if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
            raise SystemExit(f"saiu {anim} {got.size} {got.mode} {got.info.get('transparency')}")
        print(anim, expect)
    print("ok", DEST)


if __name__ == "__main__":
    main()
