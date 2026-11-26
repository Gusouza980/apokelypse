#!/usr/bin/env python3
"""Corrige a Idle do Mega Charizard Y com base na grade de referência (3 chifres).

A folha 0005 do Collab diverge do silhueta GBA (chifre central). Para prévia,
as linhas cardeais da Idle recompõem a arte do dono; diagonais ficam da folha
original até haver referência equivalente.

  python3 tools/mega_charizard_y_ref_fix_preview.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"
REF = Path(
    "/home/gustavo/.cursor/projects/home-gustavo-work-personal-pokesurvivor"
    "/assets/image-beb705b0-02da-443a-9b01-769fe64f0eca.png"
)
SRC = ROOT / "assets" / "pokemon" / "10006" / "mega" / "Idle.png"
W, H, N = 56, 72, 5

# Grade de referência: 8 colunas (4 normal + 4 shiny), 4 fileiras, célula 64×64.
# Linhas: frente, perfil direita, perfil esquerda, costas.
REF_ROW = {0: 0, 2: 1, 6: 2, 4: 3}


def ref_cell(ref: Image.Image, row: int, col: int, cell: int = 64) -> Image.Image:
    x0, y0 = col * cell, row * cell
    return ref.crop((x0, y0, x0 + cell, y0 + cell))


def fit_frame(cell: Image.Image, w: int, h: int) -> Image.Image:
    """Centraliza a célula 64×64 num quadro w×h (pés no chão como o PMD)."""
    scaled = cell.resize((w, h), Image.NEAREST)
    # Ancora: mover 2px para cima se sobrar transparência em baixo (colidência visual).
    bbox = scaled.getbbox()
    if not bbox:
        return scaled
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ox = (w - scaled.width) // 2
    oy = max(0, h - (bbox[3] - bbox[1]) - 4)
    out.alpha_composite(scaled, (ox, oy))
    return out


def build_fixed_idle(ref: Image.Image) -> Image.Image:
    base = Image.open(SRC).convert("RGBA")
    out = base.copy()
    cell_sz = ref.width // 8
    for pmd_row, ref_row in REF_ROW.items():
        for col in range(N):
            src_col = min(col, 3)
            cell = ref_cell(ref, ref_row, src_col, cell_sz)
            frame = fit_frame(cell, W, H)
            x0, y0 = col * W, pmd_row * H
            out.paste(frame, (x0, y0))
    return out


def cell(im: Image.Image, scale: int, cw: int, ch: int) -> Image.Image:
    box = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    tile = 10
    draw = ImageDraw.Draw(box)
    for ty in range(0, ch, tile):
        for tx in range(0, cw, tile):
            fill = (54, 48, 44, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (32, 28, 26, 255)
            draw.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
    crop = im.crop(im.getbbox() or (0, 0, im.width, im.height))
    drawn = crop.resize((crop.width * scale, crop.height * scale), Image.NEAREST)
    box.alpha_composite(drawn, ((cw - drawn.width) // 2, (ch - drawn.height) // 2 + 4))
    return box


def frame_at(im: Image.Image, row: int, col: int = 0) -> Image.Image:
    return im.crop((col * W, row * H, (col + 1) * W, (row + 1) * H))


def main() -> None:
    ref = Image.open(REF).convert("RGBA")
    fixed = build_fixed_idle(ref)
    original = Image.open(SRC).convert("RGBA")
    OUT.mkdir(parents=True, exist_ok=True)
    fixed.save(OUT / "mega-charizard-y-idle-ref-fixed.png")

    try:
        font_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 11)
    except OSError:
        font_sm = ImageFont.load_default()

    scale = 6
    pad = 14
    lh = 22
    cw, ch = W * scale + pad * 2, H * scale + pad * 2 + lh
    titles = [
        ("Collab 0005 (atual)", frame_at(original, 0)),
        ("Corrigido (sua ref.)", frame_at(fixed, 0)),
        ("Referência frente", ref_cell(ref, 0, 0, ref.width // 8).resize((W, H), Image.NEAREST)),
    ]
    cmp_w = len(titles) * cw + pad
    cmp = Image.new("RGBA", (cmp_w, ch + pad), (18, 16, 20, 255))
    draw = ImageDraw.Draw(cmp)
    for i, (title, fr) in enumerate(titles):
        x0 = pad + i * cw
        draw.rectangle((x0, pad, x0 + cw - pad, pad + ch), fill=(28, 24, 28, 255))
        draw.text((x0 + 8, pad + 4), title, fill=(240, 232, 220))
        tile = cell(fr, scale, cw - pad, ch - lh - 8)
        cmp.alpha_composite(tile, (x0, pad + lh))
    cmp_path = OUT / "mega-charizard-y-ref-fix-frente.png"
    cmp.save(cmp_path)

    dir_names = ["Frente", "Direita", "Costas", "Esquerda"]
    rows = [0, 2, 4, 6]
    grid = Image.new("RGBA", (2 * cw + pad, 2 * ch + pad + 20), (18, 16, 20, 255))
    draw_g = ImageDraw.Draw(grid)
    draw_g.text((pad, 4), "4 cardeais: Collab vs referência", fill=(240, 232, 220))
    y0 = 24
    for i, row in enumerate(rows):
        col, ry = i % 2, i // 2
        x0 = pad + col * cw
        yy = y0 + ry * ch
        pair = Image.new("RGBA", (W * 2 + 4, H), (0, 0, 0, 0))
        pair.alpha_composite(frame_at(original, row), (0, 0))
        pair.alpha_composite(frame_at(fixed, row), (W + 4, 0))
        draw_g.text((x0 + 8, yy + 4), dir_names[i], fill=(200, 196, 188))
        tile = cell(pair, scale, cw - pad, ch - lh - 8)
        grid.alpha_composite(tile, (x0, yy + lh))
    grid_path = OUT / "mega-charizard-y-ref-fix-dirs.png"
    grid.save(grid_path)

    # Shiny noturno na folha corrigida (só Idle, prévia)
    import importlib.util

    spec = importlib.util.spec_from_file_location(
        "y_shiny", ROOT / "tools" / "mega_charizard_y_shiny_opcoes.py"
    )
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    ref_map = dict(mod.NOTURNO_AZUL)
    ref_map.update({
        (96, 48, 0): (30, 30, 32),
        (144, 64, 32): (44, 44, 46),
        (200, 88, 40): (58, 58, 60),
        (248, 120, 56): (70, 70, 72),
        (216, 168, 48): (150, 170, 182),
        (240, 208, 112): (176, 196, 208),
        (248, 184, 16): (118, 188, 232),
        (96, 64, 0): (38, 38, 40),
        (40, 72, 88): (44, 68, 126),
        (64, 128, 128): (68, 114, 180),
        (192, 16, 32): (204, 20, 32),
        (216, 216, 248): (192, 210, 222),
        (160, 160, 160): (96, 112, 128),
    })
    shiny_idle = mod.recolor(fixed, ref_map)
    shiny_path = OUT / "mega-charizard-y-ref-fix-noturno-frente.png"
    cell(frame_at(shiny_idle, 0), 10, W * 10 + 40, H * 10 + 40).save(shiny_path)

    print("ok", fixed)
    print("ok", cmp_path)
    print("ok", grid_path)
    print("ok", shiny_path)


if __name__ == "__main__":
    main()
