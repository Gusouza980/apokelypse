#!/usr/bin/env python3
"""Ideias de shiny da linha Gible (Dragon/Ground, tubarão de caverna).

  python3 tools/gible_shiny_opcoes.py           # grade: Normal, Atual + 5 temas × 3 estágios
  python3 tools/gible_shiny_opcoes.py valid   # testa recolor em todas as animações
  python3 tools/gible_shiny_opcoes.py --apply-onix  # grava Ônix em assets/.../s/
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
FRAMES = {443: (24, 40), 444: (40, 48), 445: (48, 56)}
LINE = [("Gible", 443), ("Gabite", 444), ("Garchomp", 445)]
ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")

GIBLE_ANIMS = {
    443: {
        "Idle": (24, 40, 4),
        "Walk": (24, 40, 4),
        "Attack": (64, 72, 14),
        "Shoot": (32, 40, 17),
        "Charge": (24, 40, 10),
        "Hurt": (40, 48, 2),
        "Faint": (40, 48, 2),
    },
    444: {
        "Idle": (40, 48, 6),
        "Walk": (32, 48, 4),
        "Attack": (64, 72, 14),
        "Shoot": (40, 56, 17),
        "Charge": (40, 40, 10),
        "Hurt": (48, 64, 2),
        "Faint": (48, 64, 2),
    },
    445: {
        "Idle": (48, 56, 6),
        "Walk": (40, 48, 4),
        "Attack": (72, 80, 14),
        "Shoot": (56, 64, 17),
        "Charge": (48, 48, 10),
        "Hurt": (48, 72, 2),
        "Faint": (48, 72, 2),
    },
}

KEEP = {(0, 0, 0), (255, 255, 255)}

# —— Ônix: obsidiana de caverna; corpo pedra escura, acentos lava ——
ONIX = {
    443: {
        (0, 207, 255): (120, 116, 128),
        (143, 199, 207): (144, 140, 152),
        (0, 151, 239): (88, 84, 96),
        (87, 167, 175): (72, 68, 80),
        (47, 119, 151): (56, 52, 64),
        (7, 71, 95): (32, 28, 40),
        (215, 223, 223): (172, 168, 176),
        (175, 183, 191): (128, 124, 132),
        (151, 31, 0): (196, 64, 20),
        (207, 71, 31): (232, 112, 40),
        (255, 119, 55): (255, 160, 64),
    },
    444: {
        (159, 223, 247): (144, 140, 152),
        (87, 159, 239): (120, 116, 128),
        (63, 119, 199): (88, 84, 96),
        (31, 71, 159): (56, 52, 64),
        (71, 119, 151): (72, 68, 80),
        (103, 167, 199): (104, 100, 112),
        (207, 215, 215): (172, 168, 176),
        (159, 167, 183): (128, 124, 132),
        (151, 31, 0): (196, 64, 20),
        (207, 71, 31): (232, 112, 40),
        (255, 119, 55): (255, 160, 64),
        (255, 223, 0): (228, 176, 72),
    },
    445: {
        (111, 159, 231): (120, 116, 128),
        (79, 111, 183): (88, 84, 96),
        (55, 71, 143): (56, 52, 64),
        (215, 215, 215): (172, 168, 176),
        (167, 175, 167): (128, 124, 132),
        (159, 23, 47): (168, 40, 24),
        (207, 71, 63): (212, 80, 36),
        (175, 127, 23): (200, 136, 48),
        (207, 167, 47): (232, 172, 64),
        (255, 215, 0): (228, 176, 72),
        (255, 111, 87): (255, 136, 64),
    },
}

# —— Ametista: geodo roxo; cristais na toca ——
AMETISTA = {
    443: {
        (0, 207, 255): (224, 200, 255),
        (143, 199, 207): (200, 168, 248),
        (0, 151, 239): (168, 120, 224),
        (87, 167, 175): (144, 88, 200),
        (47, 119, 151): (112, 64, 176),
        (7, 71, 95): (72, 32, 128),
        (215, 223, 223): (248, 240, 255),
        (175, 183, 191): (216, 200, 240),
        (151, 31, 0): (160, 48, 168),
        (207, 71, 31): (192, 72, 200),
        (255, 119, 55): (255, 144, 232),
    },
    444: {
        (159, 223, 247): (200, 168, 248),
        (87, 159, 239): (168, 120, 224),
        (63, 119, 199): (144, 88, 200),
        (31, 71, 159): (112, 64, 176),
        (71, 119, 151): (128, 72, 192),
        (103, 167, 199): (176, 136, 232),
        (207, 215, 215): (248, 240, 255),
        (159, 167, 183): (216, 200, 240),
        (151, 31, 0): (160, 48, 168),
        (207, 71, 31): (192, 72, 200),
        (255, 119, 55): (255, 144, 232),
        (255, 223, 0): (255, 224, 160),
    },
    445: {
        (111, 159, 231): (168, 120, 224),
        (79, 111, 183): (144, 88, 200),
        (55, 71, 143): (112, 64, 176),
        (215, 215, 215): (248, 240, 255),
        (167, 175, 167): (216, 200, 240),
        (159, 23, 47): (128, 32, 160),
        (207, 71, 63): (168, 56, 192),
        (175, 127, 23): (200, 160, 96),
        (207, 167, 47): (232, 200, 128),
        (255, 215, 0): (255, 224, 160),
        (255, 111, 87): (255, 160, 220),
    },
}

# —— Dunas: chão/terráqueo; areia e ferrugem do deserto ——
DUNAS = {
    443: {
        (0, 207, 255): (248, 228, 188),
        (143, 199, 207): (232, 208, 160),
        (0, 151, 239): (216, 184, 128),
        (87, 167, 175): (192, 156, 104),
        (47, 119, 151): (160, 120, 72),
        (7, 71, 95): (120, 80, 48),
        (215, 223, 223): (255, 244, 220),
        (175, 183, 191): (220, 200, 168),
        (151, 31, 0): (168, 72, 40),
        (207, 71, 31): (200, 104, 56),
        (255, 119, 55): (255, 168, 88),
    },
    444: {
        (159, 223, 247): (232, 208, 160),
        (87, 159, 239): (216, 184, 128),
        (63, 119, 199): (192, 156, 104),
        (31, 71, 159): (160, 120, 72),
        (71, 119, 151): (176, 136, 88),
        (103, 167, 199): (208, 172, 120),
        (207, 215, 215): (255, 244, 220),
        (159, 167, 183): (220, 200, 168),
        (151, 31, 0): (168, 72, 40),
        (207, 71, 31): (200, 104, 56),
        (255, 119, 55): (255, 168, 88),
        (255, 223, 0): (240, 200, 64),
    },
    445: {
        (111, 159, 231): (216, 184, 128),
        (79, 111, 183): (192, 156, 104),
        (55, 71, 143): (160, 120, 72),
        (215, 215, 215): (255, 244, 220),
        (167, 175, 167): (220, 200, 168),
        (159, 23, 47): (144, 64, 32),
        (207, 71, 63): (176, 88, 48),
        (175, 127, 23): (200, 152, 40),
        (207, 167, 47): (232, 184, 72),
        (255, 215, 0): (240, 200, 64),
        (255, 111, 87): (232, 144, 72),
    },
}

# —— Esmeralda: jade; dragão guardião de cristal verde ——
ESMERALDA = {
    443: {
        (0, 207, 255): (152, 232, 184),
        (143, 199, 207): (120, 208, 152),
        (0, 151, 239): (80, 176, 120),
        (87, 167, 175): (56, 144, 96),
        (47, 119, 151): (32, 112, 72),
        (7, 71, 95): (16, 80, 48),
        (215, 223, 223): (220, 248, 232),
        (175, 183, 191): (176, 216, 192),
        (151, 31, 0): (48, 144, 96),
        (207, 71, 31): (64, 176, 112),
        (255, 119, 55): (120, 220, 144),
    },
    444: {
        (159, 223, 247): (120, 208, 152),
        (87, 159, 239): (80, 176, 120),
        (63, 119, 199): (56, 144, 96),
        (31, 71, 159): (32, 112, 72),
        (71, 119, 151): (48, 128, 88),
        (103, 167, 199): (96, 192, 136),
        (207, 215, 215): (220, 248, 232),
        (159, 167, 183): (176, 216, 192),
        (151, 31, 0): (48, 144, 96),
        (207, 71, 31): (64, 176, 112),
        (255, 119, 55): (120, 220, 144),
        (255, 223, 0): (200, 232, 96),
    },
    445: {
        (111, 159, 231): (80, 176, 120),
        (79, 111, 183): (56, 144, 96),
        (55, 71, 143): (32, 112, 72),
        (215, 215, 215): (220, 248, 232),
        (167, 175, 167): (176, 216, 192),
        (159, 23, 47): (24, 120, 80),
        (207, 71, 63): (40, 160, 96),
        (175, 127, 23): (168, 200, 72),
        (207, 167, 47): (200, 232, 104),
        (255, 215, 0): (200, 232, 96),
        (255, 111, 87): (96, 208, 128),
    },
}

# —— Safira: joia azul escura; contraste forte com o azul claro normal ——
SAFIRA = {
    443: {
        (0, 207, 255): (120, 168, 255),
        (143, 199, 207): (88, 136, 232),
        (0, 151, 239): (48, 96, 200),
        (87, 167, 175): (32, 72, 168),
        (47, 119, 151): (16, 48, 136),
        (7, 71, 95): (8, 24, 88),
        (215, 223, 223): (200, 216, 248),
        (175, 183, 191): (152, 168, 216),
        (151, 31, 0): (200, 48, 80),
        (207, 71, 31): (232, 88, 112),
        (255, 119, 55): (255, 176, 120),
    },
    444: {
        (159, 223, 247): (88, 136, 232),
        (87, 159, 239): (48, 96, 200),
        (63, 119, 199): (32, 72, 168),
        (31, 71, 159): (16, 48, 136),
        (71, 119, 151): (24, 56, 152),
        (103, 167, 199): (64, 112, 208),
        (207, 215, 215): (200, 216, 248),
        (159, 167, 183): (152, 168, 216),
        (151, 31, 0): (200, 48, 80),
        (207, 71, 31): (232, 88, 112),
        (255, 119, 55): (255, 176, 120),
        (255, 223, 0): (255, 220, 120),
    },
    445: {
        (111, 159, 231): (48, 96, 200),
        (79, 111, 183): (32, 72, 168),
        (55, 71, 143): (16, 48, 136),
        (215, 215, 215): (200, 216, 248),
        (167, 175, 167): (152, 168, 216),
        (159, 23, 47): (160, 32, 64),
        (207, 71, 63): (200, 64, 96),
        (175, 127, 23): (200, 168, 64),
        (207, 167, 47): (240, 200, 88),
        (255, 215, 0): (255, 220, 120),
        (255, 111, 87): (255, 144, 112),
    },
}

THEMES = {
    "Ônix": ONIX,
    "Ametista": AMETISTA,
    "Dunas": DUNAS,
    "Esmeralda": ESMERALDA,
    "Safira": SAFIRA,
}


def front(dex: int, shiny: bool = False) -> Image.Image:
    folder = ROOT / "assets" / "pokemon" / str(dex)
    path = folder / "s" / "Idle.png" if shiny else folder / "Idle.png"
    im = Image.open(path).convert("RGBA")
    w, h = FRAMES[dex]
    return im.crop((0, 0, w, h))


def recolor(im: Image.Image, table: dict) -> Image.Image:
    out = im.copy()
    px = out.load()
    missing = set()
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


def cell(im: Image.Image, scale: int, w: int, h: int) -> Image.Image:
    box = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    tile = 10
    draw = ImageDraw.Draw(box)
    for ty in range(0, h, tile):
        for tx in range(0, w, tile):
            fill = (40, 52, 64, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (24, 32, 40, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox())
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((w - drawn.width) // 2, (h - drawn.height) // 2 + 8))
    return box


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


def apply_sheet(dex: int, table: dict, anims: dict) -> None:
    src_dir = ROOT / "assets" / "pokemon" / str(dex)
    dest_dir = src_dir / "s"
    dest_dir.mkdir(parents=True, exist_ok=True)
    for anim, (w, h, n) in anims.items():
        src = Image.open(src_dir / f"{anim}.png").convert("RGBA")
        expect = (w * n, h * 8)
        if src.size != expect:
            raise SystemExit(f"{dex} {anim} {src.size} != {expect}")
        painted = to_paletted(recolor(src, table))
        dest = dest_dir / f"{anim}.png"
        painted.save(dest, optimize=True)
        got = Image.open(dest)
        if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
            raise SystemExit(f"saiu {dex} {anim} {got.size} {got.mode} {got.info.get('transparency')}")
        print(dex, anim, expect)


def apply_onix() -> None:
    """Grava o tema Ônix em assets/pokemon/443|444|445/s/."""
    for dex, anims in GIBLE_ANIMS.items():
        apply_sheet(dex, ONIX[dex], anims)
    dirs_preview_onix()
    print("ok", ROOT / "assets/pokemon")


def dirs_preview_onix() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    names = ["Baixo", "Baixo-dir", "Direita", "Cima-dir", "Cima", "Cima-esq", "Esquerda", "Baixo-esq"]
    species = LINE
    scale = {443: 6, 444: 4, 445: 4}
    pad = 12
    cell_w, cell_h = 150, 200
    head = 64
    width = pad + 8 * cell_w
    height = head + len(species) * (cell_h + 28) + pad
    canvas = Image.new("RGBA", (width, height), (16, 16, 18, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 12), "Ônix — Idle shiny, oito direções", font=font, fill=(244, 236, 220, 255))
    draw.text((pad, 40), "Gible, Gabite e Garchomp. Quadro 0 de cada linha.", font=small, fill=(176, 164, 148, 255))
    for row, (name, dex) in enumerate(species):
        w, h = FRAMES[dex]
        sheet = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "s" / "Idle.png").convert("RGBA")
        y = head + row * (cell_h + 28)
        draw.text((pad, y), name, font=small, fill=(210, 198, 180, 255))
        for col in range(8):
            frame = sheet.crop((0, col * h, w, (col + 1) * h))
            x = pad + col * cell_w
            draw.text((x, y + 18), names[col], font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(frame, scale[dex], cell_w - 8, cell_h - 36), (x, y + 40))
    out_path = OUT / "gible-linha-onix-idle-dirs.png"
    canvas.save(out_path)
    print("ok", out_path)


def validate_all() -> None:
    for name, tables in THEMES.items():
        for dex, table in tables.items():
            folder = ROOT / "assets" / "pokemon" / str(dex)
            for anim in ANIMS:
                path = folder / f"{anim}.png"
                recolor(Image.open(path).convert("RGBA"), table)
        print(f"ok tema {name}")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    columns: list[tuple[str, dict | None, str, bool]] = [
        ("Normal", None, "azul-turquesa de caverna", False),
        ("Atual", None, "azul/roxo/cinza (oficial)", True),
    ]
    for title, tables in THEMES.items():
        notes = {
            "Ônix": "obsidiana e lava",
            "Ametista": "geodo roxo",
            "Dunas": "areia e ferrugem",
            "Esmeralda": "jade de guardião",
            "Safira": "joia azul escura",
        }
        columns.append((title, tables, notes[title], False))

    pad = 12
    cell_w, cell_h = 200, 280
    label_h = 22
    head = 88
    scale = {443: 8, 444: 6, 445: 5}
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + len(LINE) * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (14, 20, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)

    draw.text((pad, 8), "Linha Gible — ideias de shiny", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 32),
        "Dragon/Ground · tubarão de toca. Idle frente (quadro 0). Contorno e olho ficam.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    draw.text(
        (pad, 50),
        "Atual = pasta s/ hoje. Demais colunas = recolor a partir do normal.",
        font=small,
        fill=(156, 176, 192, 255),
    )

    for col, (title, tables, note, use_shiny) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head - 30), title, font=font, fill=(220, 236, 244, 255))
        draw.text((x, head - 12), note, font=small, fill=(156, 176, 192, 255))
        for row, (name, dex) in enumerate(LINE):
            im = front(dex, shiny=use_shiny)
            if tables is not None:
                im = recolor(im, tables[dex])
            y = head + 8 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(210, 198, 180, 255))
            canvas.alpha_composite(cell(im, scale[dex], cell_w, cell_h), (x, y + label_h))

    out_path = OUT / "gible-linha-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


if __name__ == "__main__":
    if "--apply-onix" in sys.argv:
        apply_onix()
    elif len(sys.argv) > 1 and sys.argv[1] == "valid":
        validate_all()
    else:
        main()
