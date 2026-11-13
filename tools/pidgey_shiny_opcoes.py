#!/usr/bin/env python3
"""Cinco ideias de shiny da linha Pidgey. Só troca paleta (Idle frente, quadro 0).

Contorno preto e olho branco ficam. Bochecha e bico mudam com o tema, salvo se
sumirem no corpo novo (pés ganham tom que ainda leia no chão).

  python3 tools/pidgey_shiny_opcoes.py
  python3 tools/pidgey_shiny_opcoes.py --apply-aurora
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

KEEP = {(0, 0, 0), (255, 255, 255)}

FRAMES = {16: (24, 40), 17: (32, 48), 18: (32, 48)}

# Rampa típica: sombra marrom, meio, claro; barriga; bochecha; bico/laranja extra.
# Pidgeotto/Pidgeot trazem (255,151,71), (167,111,0), crista (223,183,0)/(255,247,0).


def _evo_block(
    foot,
    wing_d,
    wing_m,
    back,
    belly_hi,
    belly,
    cheek,
    cheek_hi,
    cheek_lt,
    beak,
    beak_d,
    crest=None,
    crest_hi=None,
) -> dict:
    m = {
        (119, 63, 0): foot,
        (167, 95, 31): wing_d,
        (183, 135, 39): wing_m,
        (223, 119, 31): back,
        (215, 191, 103): belly_hi,
        (255, 247, 159): belly,
        (231, 63, 103): cheek,
        (255, 143, 175): cheek_hi,
        (255, 199, 215): cheek_lt,
        (255, 151, 71): beak,
        (167, 111, 0): beak_d,
    }
    if crest is not None:
        m[(223, 183, 0)] = crest
        m[(255, 247, 0)] = crest_hi if crest_hi is not None else crest
    return m


# Garça-azul: asas ardósia, barriga branca, bico âmbar, pés grafite; crista escura nas evos.
GARCA = {
    16: {
        (119, 63, 0): (36, 40, 48),
        (167, 95, 31): (24, 48, 72),
        (183, 135, 39): (56, 88, 120),
        (223, 119, 31): (96, 128, 160),
        (215, 191, 103): (208, 220, 232),
        (255, 247, 159): (252, 252, 248),
        (231, 63, 103): (168, 112, 120),
        (255, 143, 175): (200, 152, 160),
        (255, 199, 215): (232, 212, 216),
    },
    17: {
        (119, 63, 0): (32, 36, 44),
        (167, 95, 31): (20, 44, 68),
        (183, 135, 39): (48, 80, 112),
        (223, 119, 31): (88, 120, 152),
        (215, 191, 103): (200, 216, 228),
        (255, 247, 159): (252, 252, 248),
        (231, 63, 103): (160, 104, 112),
        (255, 143, 175): (192, 144, 152),
        (255, 199, 215): (228, 208, 212),
        (255, 151, 71): (240, 204, 96),
        (167, 111, 0): (200, 168, 72),
    },
    18: {
        (119, 63, 0): (28, 32, 40),
        (167, 95, 31): (16, 40, 64),
        (183, 135, 39): (40, 72, 104),
        (223, 119, 31): (72, 104, 136),
        (215, 191, 103): (192, 208, 224),
        (255, 247, 159): (252, 252, 248),
        (231, 63, 103): (152, 96, 104),
        (255, 143, 175): (184, 136, 144),
        (255, 199, 215): (220, 200, 204),
        (255, 151, 71): (248, 212, 88),
        (167, 111, 0): (208, 176, 64),
        (223, 183, 0): (24, 32, 48),
        (255, 247, 0): (48, 64, 88),
    },
}

# Falcão: asas carvão, peito areia, máscara ferrugem, bico amarelo.
FALCAO = {
    16: _evo_block(
        (48, 32, 24),
        (24, 20, 16),
        (56, 40, 32),
        (152, 96, 64),
        (220, 188, 148),
        (248, 232, 204),
        (192, 72, 48),
        (224, 104, 72),
        (248, 176, 140),
        (248, 200, 72),
        (200, 160, 48),
    ),
    17: _evo_block(
        (40, 28, 20),
        (16, 12, 8),
        (48, 32, 24),
        (136, 88, 56),
        (212, 176, 136),
        (244, 228, 200),
        (176, 64, 40),
        (208, 96, 64),
        (236, 168, 132),
        (255, 208, 80),
        (208, 168, 56),
    ),
    18: _evo_block(
        (32, 24, 16),
        (8, 8, 4),
        (40, 28, 20),
        (120, 80, 52),
        (200, 168, 128),
        (240, 224, 196),
        (168, 56, 32),
        (200, 88, 56),
        (232, 160, 124),
        (255, 216, 88),
        (200, 176, 52),
        crest=(32, 24, 16),
        crest_hi=(192, 64, 32),
    ),
}

# Canário: asas oliva, corpo limão, barriga quase branca, bochecha laranja.
CANARIO = {
    16: _evo_block(
        (120, 72, 24),
        (144, 112, 8),
        (184, 152, 24),
        (232, 200, 48),
        (248, 232, 120),
        (255, 252, 216),
        (255, 128, 32),
        (255, 168, 72),
        (255, 208, 136),
        (255, 200, 48),
        (216, 168, 32),
    ),
    17: _evo_block(
        (112, 64, 16),
        (136, 104, 0),
        (176, 144, 16),
        (224, 192, 40),
        (248, 228, 112),
        (255, 252, 212),
        (255, 120, 24),
        (255, 160, 64),
        (255, 200, 128),
        (255, 192, 40),
        (208, 160, 24),
    ),
    18: _evo_block(
        (104, 56, 8),
        (128, 96, 0),
        (168, 136, 8),
        (216, 184, 32),
        (244, 224, 104),
        (255, 252, 208),
        (255, 112, 16),
        (255, 152, 56),
        (255, 192, 120),
        (255, 184, 32),
        (200, 152, 16),
        crest=(224, 72, 16),
        crest_hi=(255, 200, 48),
    ),
}

# Coruja: asas tabaco, disco de rosto creme, bochecha bege, penacho escuro.
CORUJA = {
    16: _evo_block(
        (64, 44, 28),
        (40, 28, 20),
        (88, 64, 44),
        (136, 104, 72),
        (216, 196, 164),
        (252, 244, 220),
        (184, 144, 112),
        (216, 176, 144),
        (236, 208, 180),
        (216, 176, 96),
        (176, 136, 72),
    ),
    17: _evo_block(
        (56, 40, 24),
        (32, 24, 16),
        (80, 56, 40),
        (128, 96, 68),
        (208, 188, 156),
        (248, 240, 216),
        (176, 136, 104),
        (208, 168, 136),
        (228, 200, 172),
        (208, 168, 88),
        (168, 128, 64),
    ),
    18: _evo_block(
        (48, 32, 20),
        (24, 16, 12),
        (72, 52, 36),
        (120, 88, 60),
        (200, 180, 148),
        (244, 236, 212),
        (168, 128, 96),
        (200, 160, 128),
        (220, 192, 164),
        (200, 160, 80),
        (160, 120, 56),
        crest=(32, 24, 16),
        crest_hi=(136, 104, 72),
    ),
}

# Aurora: asa violeta, peito rosa-claro, bochecha magenta, crista pôr do sol.
AURORA = {
    16: _evo_block(
        (88, 48, 112),
        (48, 24, 80),
        (104, 56, 144),
        (168, 96, 192),
        (232, 192, 220),
        (252, 236, 248),
        (255, 88, 152),
        (255, 136, 184),
        (255, 192, 216),
        (255, 192, 96),
        (216, 152, 72),
    ),
    17: _evo_block(
        (80, 40, 104),
        (40, 16, 72),
        (96, 48, 136),
        (152, 88, 184),
        (224, 184, 212),
        (252, 232, 244),
        (248, 80, 144),
        (255, 128, 176),
        (255, 184, 208),
        (255, 184, 88),
        (208, 144, 64),
    ),
    18: _evo_block(
        (72, 32, 96),
        (32, 8, 64),
        (88, 40, 128),
        (136, 80, 176),
        (216, 176, 204),
        (252, 228, 240),
        (240, 72, 136),
        (255, 120, 168),
        (255, 176, 200),
        (255, 176, 80),
        (200, 136, 56),
        crest=(56, 32, 96),
        crest_hi=(255, 168, 64),
    ),
}

THEMES = {
    "Garça": GARCA,
    "Falcão": FALCAO,
    "Canário": CANARIO,
    "Coruja": CORUJA,
    "Aurora": AURORA,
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


def validate_maps() -> None:
    anims = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")
    for name, line in THEMES.items():
        for dex, table in line.items():
            for anim in anims:
                path = ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png"
                recolor(Image.open(path).convert("RGBA"), table)
    print("mapas ok para todos os temas")


LINE_ANIMS = {
    16: {
        "Idle": (24, 40, 5),
        "Walk": (32, 32, 5),
        "Attack": (64, 72, 14),
        "Shoot": (24, 48, 11),
        "Charge": (24, 32, 10),
        "Hurt": (48, 48, 2),
    },
    17: {
        "Idle": (32, 48, 4),
        "Walk": (32, 40, 4),
        "Attack": (64, 80, 14),
        "Shoot": (32, 56, 11),
        "Charge": (32, 48, 10),
        "Hurt": (48, 64, 2),
        "Faint": (48, 64, 2),
    },
    18: {
        "Idle": (32, 48, 4),
        "Walk": (32, 40, 4),
        "Attack": (72, 72, 14),
        "Shoot": (32, 64, 11),
        "Charge": (32, 48, 10),
        "Hurt": (56, 64, 2),
        "Faint": (56, 64, 2),
    },
}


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
    """Grava o tema Aurora em assets/pokemon/{16,17,18}/s/."""
    validate_maps()
    for dex, anims in LINE_ANIMS.items():
        apply_sheet(dex, AURORA[dex], anims)
    # O Faint shiny do Pidgey reusa a grade do Hurt (sa em sprites-meta).
    dex = 16
    src = Image.open(ROOT / "assets" / "pokemon" / "16" / "Hurt.png").convert("RGBA")
    expect = (48 * 2, 48 * 8)
    if src.size != expect:
        raise SystemExit(f"16 Hurt {src.size} != {expect}")
    painted = to_paletted(recolor(src, AURORA[dex]))
    dest = ROOT / "assets" / "pokemon" / "16" / "s" / "Faint.png"
    painted.save(dest, optimize=True)
    got = Image.open(dest)
    if got.size != expect or got.mode != "P" or got.info.get("transparency") != 0:
        raise SystemExit(f"saiu 16 Faint {got.size} {got.mode} {got.info.get('transparency')}")
    print(16, "Faint", expect)
    dirs_preview()
    print("ok", ROOT / "assets" / "pokemon")


def dirs_preview() -> None:
    """Oito direções do Idle shiny Aurora."""
    OUT.mkdir(parents=True, exist_ok=True)
    names = ["Baixo", "Baixo-dir", "Direita", "Cima-dir", "Cima", "Cima-esq", "Esquerda", "Baixo-esq"]
    species = [("Pidgey", 16), ("Pidgeotto", 17), ("Pidgeot", 18)]
    scale = {16: 8, 17: 6, 18: 5}
    pad = 12
    cell_w, cell_h = 180, 240
    head = 64
    width = pad + 8 * cell_w
    height = head + 3 * (cell_h + 28) + pad
    canvas = Image.new("RGBA", (width, height), (14, 20, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 12), "Aurora — Idle shiny, oito direções", font=font, fill=(220, 236, 244, 255))
    draw.text((pad, 40), "Linha Pidgey. Quadro 0 de cada linha.", font=small, fill=(156, 176, 192, 255))
    for row, (name, dex) in enumerate(species):
        w, h = FRAMES[dex]
        sheet = Image.open(ROOT / "assets" / "pokemon" / str(dex) / "s" / "Idle.png").convert("RGBA")
        y = head + row * (cell_h + 28)
        draw.text((pad, y), name, font=small, fill=(210, 198, 180, 255))
        for col in range(8):
            frame = sheet.crop((0, col * h, w, (col + 1) * h))
            x = pad + col * cell_w
            draw.text((x, y + 18), names[col], font=small, fill=(156, 176, 192, 255))
            canvas.alpha_composite(cell(frame, scale[dex], cell_w - 8, cell_h - 36), (x, y + 40))
    canvas.save(OUT / "pidgey-linha-aurora-idle-dirs.png")
    print("ok", OUT / "pidgey-linha-aurora-idle-dirs.png")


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


def main() -> None:
    validate_maps()
    OUT.mkdir(parents=True, exist_ok=True)
    species = [("Pidgey", 16), ("Pidgeotto", 17), ("Pidgeot", 18)]
    columns = [
        ("Normal", None, False, "marrom e creme, bochecha rosa"),
        ("Atual", None, True, "dourado esverdeado; pouco contraste"),
        ("Garça", GARCA, False, "asa ardósia, barriga branca, bico âmbar"),
        ("Falcão", FALCAO, False, "asa carvão, barriga areia, máscara ferrugem"),
        ("Canário", CANARIO, False, "asa oliva, corpo limão, bochecha laranja"),
        ("Coruja", CORUJA, False, "asa tabaco, disco creme, penacho escuro"),
        ("Aurora", AURORA, False, "asa violeta, peito rosa, crista pôr do sol"),
    ]
    pad = 14
    cell_w, cell_h = 200, 260
    label_h = 24
    head = 96
    scale = {16: 8, 17: 6, 18: 6}
    width = pad + len(columns) * cell_w + (len(columns) - 1) * pad
    height = head + len(species) * (label_h + cell_h) + pad
    canvas = Image.new("RGBA", (width, height), (14, 20, 28, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 13)
    draw.text((pad, 10), "Linha Pidgey — cinco ideias de shiny", font=font, fill=(220, 236, 244, 255))
    draw.text(
        (pad, 36),
        "Normal / F Voador. Contorno e olho ficam. Idle de frente (quadro 0).",
        font=small,
        fill=(156, 176, 192, 255),
    )
    draw.text(
        (pad, 54),
        "Cada tema separa asa, barriga, bochecha, bico e crista.",
        font=small,
        fill=(156, 176, 192, 255),
    )
    for col, (title, tables, shiny, note) in enumerate(columns):
        x = pad + col * (cell_w + pad)
        draw.text((x, head - 40), title, font=font, fill=(220, 236, 244, 255))
        words = note.split()
        mid = max(1, len(words) // 2)
        draw.text((x, head - 20), " ".join(words[:mid]), font=small, fill=(156, 176, 192, 255))
        if len(words) > mid:
            draw.text((x, head - 4), " ".join(words[mid:]), font=small, fill=(156, 176, 192, 255))
        for row, (name, dex) in enumerate(species):
            im = front(dex, shiny=shiny)
            if tables is not None:
                im = recolor(im, tables[dex])
            y = head + 16 + row * (label_h + cell_h)
            draw.text((x, y), name, font=small, fill=(210, 198, 180, 255))
            canvas.alpha_composite(cell(im, scale[dex], cell_w, cell_h), (x, y + label_h))
    out_path = OUT / "pidgey-linha-shiny-opcoes.png"
    canvas.save(out_path)
    print("ok", out_path)


if __name__ == "__main__":
    import sys

    if "--apply-aurora" in sys.argv:
        apply_aurora()
    else:
        main()
