#!/usr/bin/env python3
"""Gengar shiny branco: recolor da folha shiny já no jogo.

O corpo cinza-azulado vira branco, com sombra cinza. Olho, língua, dente,
boca e contorno ficam. Geometria igual à de assets/pokemon/94/s/.

  python3 tools/gengar_shiny_branco.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets" / "pokemon" / "94" / "s"
ANIMS = {
    "Idle": (32, 40, 8),
    "Walk": (32, 40, 4),
    "Attack": (72, 80, 11),
    "Shoot": (56, 64, 12),
    "Charge": (32, 40, 10),
    "Hurt": (48, 56, 2),
    "Faint": (32, 40, 4),
}

KEEP = {
    (0, 0, 0),
    (159, 0, 0),
    (215, 63, 0),
    (255, 255, 255),
    (255, 135, 95),
    (103, 135, 175),
    (191, 207, 247),
    (55, 63, 143),
}

TABLE = {
    (144, 144, 168): (246, 243, 244),
    (104, 104, 128): (225, 217, 218),
    (56, 64, 96): (177, 171, 172),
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
    for anim, (w, h, n) in ANIMS.items():
        src = Image.open(DEST / f"{anim}.png").convert("RGBA")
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
