#!/usr/bin/env python3
"""Ideias de shiny da linha Dratini (mar → céu; guardião benevolente).

  python3 tools/dragonite_shiny_opcoes.py
  python3 tools/dragonite_shiny_opcoes.py valid
  python3 tools/dragonite_shiny_opcoes.py --apply-aurora
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
FRAMES = {147: (32, 40), 148: (48, 56), 149: (40, 64)}
LINE = [("Dratini", 147), ("Dragonair", 148), ("Dragonite", 149)]
ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")

DRATINI_ANIMS = {
    147: {
        "Idle": (32, 40, 4),
        "Walk": (32, 40, 5),
        "Attack": (64, 80, 10),
        "Shoot": (48, 48, 13),
        "Charge": (32, 40, 10),
        "Hurt": (48, 64, 2),
        "Faint": (48, 64, 2),
    },
    148: {
        "Idle": (48, 56, 7),
        "Walk": (48, 56, 7),
        "Attack": (80, 80, 10),
        "Shoot": (64, 80, 13),
        "Charge": (40, 56, 10),
        "Hurt": (48, 72, 2),
        "Faint": (48, 72, 2),
    },
    149: {
        "Idle": (40, 64, 7),
        "Walk": (40, 56, 4),
        "Attack": (72, 80, 13),
        "Shoot": (48, 64, 12),
        "Charge": (40, 48, 10),
        "Hurt": (48, 72, 2),
        "Faint": (48, 72, 2),
    },
}

KEEP = {(0, 0, 0), (255, 255, 255)}

C147 = [
    (31, 159, 231),
    (127, 207, 255),
    (0, 103, 183),
    (215, 223, 223),
    (175, 183, 191),
    (127, 143, 151),
    (71, 103, 111),
]

C148 = [
    (87, 103, 183),
    (135, 159, 255),
    (55, 63, 143),
    (183, 191, 199),
    (103, 135, 175),
    (79, 95, 151),
    (119, 63, 0),
    (183, 207, 255),
    (223, 119, 31),
]

C149 = [
    (223, 119, 31),
    (191, 119, 39),
    (167, 95, 31),
    (119, 63, 0),
    (223, 175, 103),
    (255, 231, 159),
    (95, 183, 39),
    (39, 135, 0),
    (127, 223, 87),
    (215, 63, 0),
    (159, 0, 0),
    (255, 135, 95),
]


def zip_map(keys: list[tuple[int, int, int]], vals: list[tuple[int, int, int]]) -> dict:
    if len(keys) != len(vals):
        raise SystemExit(f"zip_map {len(keys)} != {len(vals)}")
    return dict(zip(keys, vals))


def line_map(d147, d148, d149) -> dict:
    return {147: zip_map(C147, d147), 148: zip_map(C148, d148), 149: zip_map(C149, d149)}


# —— 1. Dourado lenda: tesouro do mar; corpo âmbar-ouro, asas esmeralda ——
DOURADO = line_map(
    [(248, 216, 120), (255, 236, 160), (216, 176, 72), (255, 248, 224), (232, 208, 168), (192, 160, 120), (144, 112, 80)],
    [(232, 192, 88), (255, 224, 136), (192, 144, 48), (255, 244, 220), (216, 192, 152), (176, 144, 104), (120, 88, 56), (255, 236, 192), (200, 120, 40)],
    [
        (232, 176, 48),
        (216, 152, 40),
        (192, 128, 32),
        (144, 88, 16),
        (255, 236, 192),
        (255, 248, 224),
        (72, 160, 96),
        (40, 120, 64),
        (120, 200, 136),
        (200, 96, 32),
        (160, 48, 24),
        (255, 192, 128),
    ],
)

# —— 2. Ryūjin: deus-dragão japonês; corpo jade-marinho, barriga pérola, asas carmim ——
RYUJIN = line_map(
    [(64, 184, 168), (120, 220, 200), (32, 136, 128), (220, 232, 228), (176, 200, 192), (160, 176, 168), (96, 120, 112)],
    [
        (48, 128, 120),
        (96, 176, 160),
        (24, 96, 88),
        (220, 232, 228),
        (80, 144, 136),
        (56, 112, 104),
        (120, 32, 48),
        (176, 220, 208),
        (160, 48, 56),
    ],
    [
        (48, 144, 128),
        (40, 120, 108),
        (32, 96, 88),
        (24, 72, 64),
        (232, 220, 200),
        (248, 240, 224),
        (160, 48, 64),
        (120, 24, 40),
        (200, 64, 80),
        (180, 40, 56),
        (140, 32, 48),
        (220, 120, 128),
    ],
)

# —— 3. Crepúsculo: pôr do sol no oceano; corpo coral, asas violeta ——
CREPUSCULO = line_map(
    [(232, 136, 112), (255, 176, 152), (192, 96, 72), (255, 232, 216), (224, 184, 168), (176, 136, 120), (128, 96, 80)],
    [
        (208, 112, 96),
        (240, 152, 128),
        (168, 72, 64),
        (255, 232, 216),
        (192, 128, 120),
        (144, 96, 88),
        (96, 48, 56),
        (255, 208, 192),
        (224, 96, 72),
    ],
    [
        (224, 112, 96),
        (200, 96, 80),
        (176, 80, 64),
        (128, 56, 48),
        (255, 220, 176),
        (255, 236, 200),
        (128, 96, 200),
        (88, 64, 160),
        (168, 136, 232),
        (200, 80, 96),
        (160, 48, 72),
        (255, 168, 160),
    ],
)

# —— 4. Tempestade: céu de trovão; corpo plúmbea, asas relâmpago ——
TEMPESTADE = line_map(
    [(136, 152, 176), (176, 192, 216), (88, 104, 136), (232, 236, 244), (192, 196, 208), (152, 160, 176), (104, 112, 128)],
    [
        (112, 128, 160),
        (152, 168, 200),
        (72, 80, 120),
        (232, 236, 244),
        (128, 144, 176),
        (96, 104, 144),
        (80, 64, 48),
        (208, 216, 232),
        (160, 144, 112),
    ],
    [
        (112, 128, 152),
        (96, 112, 136),
        (80, 96, 120),
        (56, 72, 96),
        (232, 236, 244),
        (248, 248, 252),
        (240, 208, 64),
        (200, 168, 32),
        (255, 232, 96),
        (176, 96, 48),
        (144, 64, 32),
        (255, 200, 128),
    ],
)

# —— 5. Aurora: voa na ionosfera; corpo índigo, asas ciano-menta ——
AURORA = line_map(
    [(104, 88, 200), (144, 128, 232), (72, 56, 160), (232, 228, 248), (192, 184, 216), (152, 144, 184), (104, 96, 144)],
    [
        (88, 72, 176),
        (128, 112, 216),
        (56, 40, 136),
        (232, 228, 248),
        (112, 104, 168),
        (80, 72, 128),
        (64, 48, 40),
        (208, 200, 240),
        (160, 96, 144),
    ],
    [
        (96, 80, 184),
        (80, 64, 160),
        (64, 48, 136),
        (48, 32, 104),
        (224, 220, 240),
        (240, 236, 252),
        (96, 220, 200),
        (64, 184, 168),
        (160, 248, 224),
        (176, 96, 160),
        (128, 48, 128),
        (255, 176, 208),
    ],
)

# —— 6. Coral: guardião de recife; corpo salmão, asas turquesa ——
CORAL = line_map(
    [(232, 144, 128), (255, 184, 168), (192, 104, 88), (255, 236, 224), (224, 192, 176), (176, 144, 128), (128, 104, 88)],
    [
        (208, 120, 112),
        (240, 160, 144),
        (168, 80, 72),
        (255, 236, 224),
        (192, 144, 136),
        (144, 96, 88),
        (96, 64, 40),
        (255, 216, 200),
        (224, 120, 96),
    ],
    [
        (224, 128, 112),
        (200, 112, 96),
        (176, 96, 80),
        (128, 72, 56),
        (255, 224, 192),
        (255, 240, 208),
        (64, 176, 168),
        (32, 136, 128),
        (120, 208, 192),
        (192, 96, 72),
        (160, 64, 48),
        (255, 176, 144),
    ],
)

# —— 7. Abissal: profundezas; corpo azul-noite, asas bioluminescentes ——
ABISSAL = line_map(
    [(32, 64, 128), (64, 96, 168), (16, 40, 96), (200, 216, 232), (152, 168, 192), (112, 128, 152), (72, 88, 112)],
    [
        (24, 48, 112),
        (48, 80, 152),
        (16, 32, 80),
        (200, 216, 232),
        (80, 104, 144),
        (56, 72, 112),
        (48, 40, 24),
        (176, 200, 224),
        (128, 96, 64),
    ],
    [
        (32, 56, 112),
        (24, 48, 96),
        (16, 40, 80),
        (8, 24, 56),
        (216, 224, 240),
        (232, 236, 248),
        (48, 192, 200),
        (24, 152, 168),
        (96, 232, 224),
        (160, 80, 128),
        (120, 48, 96),
        (255, 160, 192),
    ],
)

# —— 8. Brasa celeste: fogo de dragão no céu; corpo rubi, asas azul-celeste ——
BRASA = line_map(
    [(200, 80, 80), (232, 120, 120), (160, 48, 48), (255, 232, 216), (224, 184, 168), (176, 136, 120), (128, 96, 80)],
    [
        (176, 64, 72),
        (216, 96, 104),
        (136, 40, 56),
        (255, 232, 216),
        (192, 128, 120),
        (144, 96, 88),
        (80, 48, 32),
        (255, 208, 192),
        (200, 80, 64),
    ],
    [
        (200, 48, 48),
        (176, 40, 40),
        (152, 32, 32),
        (112, 24, 24),
        (255, 220, 160),
        (255, 236, 184),
        (80, 144, 224),
        (48, 104, 192),
        (144, 192, 248),
        (200, 64, 32),
        (160, 32, 24),
        (255, 160, 128),
    ],
)

# —— 9. Estratosfera: ar gelado das altitudes; corpo pervinca, barriga geada ——
ESTRATOSFERA = line_map(
    [(168, 184, 224), (200, 216, 248), (128, 144, 192), (240, 244, 252), (208, 216, 232), (168, 176, 200), (120, 128, 160)],
    [
        (144, 160, 208),
        (176, 192, 240),
        (104, 120, 168),
        (240, 244, 252),
        (136, 152, 192),
        (104, 112, 152),
        (64, 56, 48),
        (224, 232, 248),
        (176, 144, 128),
    ],
    [
        (152, 168, 216),
        (136, 152, 200),
        (120, 136, 184),
        (96, 112, 160),
        (232, 240, 252),
        (248, 252, 255),
        (192, 160, 200),
        (160, 128, 176),
        (224, 192, 232),
        (176, 112, 144),
        (144, 80, 112),
        (255, 200, 216),
    ],
)

# —— 10. Ametista: dragão místico; corpo roxo profundo, asas magenta ——
AMETISTA = line_map(
    [(144, 96, 200), (184, 136, 232), (104, 56, 160), (240, 232, 248), (200, 184, 216), (160, 144, 184), (112, 96, 144)],
    [
        (120, 72, 176),
        (160, 112, 216),
        (80, 40, 136),
        (240, 232, 248),
        (128, 88, 168),
        (96, 64, 128),
        (64, 40, 32),
        (216, 200, 240),
        (176, 96, 144),
    ],
    [
        (144, 80, 176),
        (128, 64, 160),
        (112, 48, 144),
        (88, 32, 112),
        (232, 216, 240),
        (248, 240, 252),
        (200, 64, 160),
        (160, 40, 128),
        (232, 120, 200),
        (176, 64, 128),
        (128, 32, 96),
        (255, 160, 200),
    ],
)

THEMES: dict[str, dict] = {
    "Dourado": DOURADO,
    "Ryūjin": RYUJIN,
    "Crepúsculo": CREPUSCULO,
    "Tempestade": TEMPESTADE,
    "Aurora": AURORA,
    "Coral": CORAL,
    "Abissal": ABISSAL,
    "Brasa celeste": BRASA,
    "Estratosfera": ESTRATOSFERA,
    "Ametista": AMETISTA,
}

THEME_NOTES = {
    "Dourado": "tesouro benevolente do mar",
    "Ryūjin": "deus-dragão; jade e carmim",
    "Crepúsculo": "pôr do sol sobre o oceano",
    "Tempestade": "trovão e relâmpago",
    "Aurora": "ionosfera e aurora boreal",
    "Coral": "guardião de recife",
    "Abissal": "noite profunda; bioluminescência",
    "Brasa celeste": "rubro e azul do céu",
    "Estratosfera": "frio das grandes altitudes",
    "Ametista": "dragão místico roxo",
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


def apply_aurora() -> None:
    """Grava o tema Aurora em assets/pokemon/147|148|149/s/."""
    for dex, anims in DRATINI_ANIMS.items():
        apply_sheet(dex, AURORA[dex], anims)
    dirs_preview_aurora()
    print("ok", ROOT / "assets/pokemon")


def dirs_preview_aurora() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    names = ["Baixo", "Baixo-dir", "Direita", "Cima-dir", "Cima", "Cima-esq", "Esquerda", "Baixo-esq"]
    scale = {147: 6, 148: 4, 149: 4}
    pad = 12
    cell_w, cell_h = 150, 200
    head = 64
    width = pad + 8 * cell_w
    height = head + len(LINE) * (cell_h + 28) + pad
    canvas = Image.new("RGBA", (width, height), (16, 16, 18, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 12), "Aurora — Idle shiny, oito direções", font=font, fill=(244, 236, 220, 255))
    draw.text((pad, 40), "Dratini, Dragonair e Dragonite. Quadro 0 de cada linha.", font=small, fill=(176, 164, 148, 255))
    for row, (name, dex) in enumerate(LINE):
        w, h = FRAMES[dex]
        sheet = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "s" / "Idle.png").convert("RGBA")
        y = head + row * (cell_h + 28)
        draw.text((pad, y), name, font=small, fill=(210, 198, 180, 255))
        for col in range(8):
            frame = sheet.crop((0, col * h, w, (col + 1) * h))
            x = pad + col * cell_w
            draw.text((x, y + 18), names[col], font=small, fill=(176, 164, 148, 255))
            canvas.alpha_composite(cell(frame, scale[dex], cell_w - 8, cell_h - 36), (x, y + 40))
    out_path = OUT / "dratini-linha-aurora-idle-dirs.png"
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
        ("Normal", None, "azul serpente / laranja dragão", False),
        ("Atual", None, "verde (shiny de hoje)", True),
    ]
    for title, tables in THEMES.items():
        columns.append((title, tables, THEME_NOTES[title], False))

    pad = 8
    cell_w, cell_h = 118, 200
    label_h = 18
    head = 76
    scale = {147: 6, 148: 4, 149: 3}
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + len(LINE) * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (14, 20, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 10)

    draw.text((pad, 6), "Linha Dratini — 10 ideias de shiny (foco Dragonite)", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 26),
        "Dragon/Voador · guardião dos mares que voa. Idle frente (quadro 0).",
        font=small,
        fill=(156, 176, 192, 255),
    )
    draw.text(
        (pad, 42),
        "Atual = pasta s/ hoje. Demais = recolor a partir do normal.",
        font=small,
        fill=(156, 176, 192, 255),
    )

    for col, (title, tables, note, use_shiny) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head - 28), title, font=font, fill=(220, 236, 244, 255))
        draw.text((x, head - 14), note, font=small, fill=(140, 160, 176, 255))
        for row, (name, dex) in enumerate(LINE):
            im = front(dex, shiny=use_shiny)
            if tables is not None:
                im = recolor(im, tables[dex])
            y = head + 4 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(210, 198, 180, 255))
            canvas.alpha_composite(cell(im, scale[dex], cell_w, cell_h), (x, y + label_h))

    out_path = OUT / "dragonite-linha-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)

    # Grade só Dragonite (maior) para escolha rápida
    cols_dr = columns
    pad2 = 12
    cw, ch = 160, 280
    sc149 = 5
    w2 = pad2 + len(cols_dr) * cw + (len(cols_dr) - 1) * pad2
    h2 = 100 + ch + pad2
    solo = Image.new("RGBA", (w2, h2), (14, 20, 28, 255))
    draw2 = ImageDraw.Draw(solo)
    draw2.text((pad2, 8), "Dragonite — comparação ampliada", font=font, fill=(220, 236, 244, 255))
    draw2.text((pad2, 30), "Mesmas paletas da grade acima.", font=small, fill=(156, 176, 192, 255))
    y0 = 56
    for col, (title, tables, note, use_shiny) in enumerate(cols_dr):
        x = pad2 + col * (cw + pad2)
        draw2.text((x, y0), title, font=small, fill=(220, 236, 244, 255))
        im = front(149, shiny=use_shiny)
        if tables is not None:
            im = recolor(im, tables[149])
        solo.alpha_composite(cell(im, sc149, cw, ch), (x, y0 + 22))
    solo_path = OUT / "dragonite-shiny-opcoes.png"
    solo.save(solo_path)
    print("ok", solo_path)


if __name__ == "__main__":
    if "--apply-aurora" in sys.argv:
        apply_aurora()
    elif len(sys.argv) > 1 and sys.argv[1] == "valid":
        validate_all()
    else:
        main()