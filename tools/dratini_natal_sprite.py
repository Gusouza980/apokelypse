#!/usr/bin/env python3
"""Gera sprite sheet Idle de Natal do Dratini (dex 147) — cone afilado + pompom destacado."""
from __future__ import annotations

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets/pokemon/147/Idle.png"
OUT_DIR = ROOT / "tools/out"

W, H = 32, 40

PAL = {
    "K": (0, 0, 0, 255),
    "W": (255, 255, 255, 255),
    "w": (215, 223, 223, 255),
    "g": (175, 183, 191, 255),
    "G": (127, 143, 151, 255),
    "d": (71, 103, 111, 255),
    "b": (31, 159, 231, 255),
    "B": (0, 103, 183, 255),
    "l": (127, 207, 255, 255),
    "h": (255, 132, 132, 255),
    "r": (228, 36, 44, 255),
    "R": (164, 20, 32, 255),
    "D": (108, 12, 20, 255),
}

OVERLAYS = {
    # Row 0: Sul (Frente) — cone afilado (3px no topo -> 7px na base) + pompom isolado em y=3..4
    0: (2, 9, [
        ".....KKK.......",  # y=2: pico estreito do cone (3px)
        "....KhrhKKK....",  # y=3: cone afilado dobrando à direita
        "...KhhrrrKWwK..",  # y=4: corpo do cone + topo do pompom branco (isolado acima da barbatana!)
        "..KhhrrrRKgwK..",  # y=5: cone alargando + base do pompom
        "..KKwWrrrKKKK..",  # y=6: início do arco da barra + contorno inferior do pompom (separado da barbatana!)
        ".KWKgwWWWWwgKWK",  # y=7: barra felpuda branca curvada entre as barbatanas
        ".KWKBBwWWWwBKWK",  # y=8: centro da barra branca curvada + sombra azul nas têmporas
        "KGwWKbllllbKWwG",  # y=9: testa azul livre acima da joia branca
    ]),

    # Row 1: Sudeste (3/4 Frente-Direita) — cone afilado + pompom isolado à esquerda (y=4..5)
    1: (2, 8, [
        "......KKK......",  # y=2: pico estreito
        "....KKhrhK.....",  # y=3: dobra p/ esquerda
        ".KKKrrhhrrK....",  # y=4: topo do pompom + cone afilado
        "KWwKDrhrRRRK...",  # y=5: pompom branco à esquerda + cone
        "KwgKKwWWrrrRK..",  # y=6: base do pompom + barra curvada 3/4
        ".KK..gwWWWWwgWK",  # y=7: pompom fechado com KK (2px acima da barbatana esq!) + barra
        ".....KBBwWWwBKK",  # y=8: curva inferior da barra na testa
        ".KKK.KbllllbK..",  # y=9: testa azul livre
    ]),

    # Row 2: Leste (Perfil Direito) — cone afilado em perfil + pompom isolado atrás (y=4..5)
    2: (2, 8, [
        ".......KKK.....",  # y=2: pico do cone
        ".....KKhrhK....",  # y=3: dobra p/ trás
        "..KKKrrhhrrK...",  # y=4
        ".KWwKDrhrRRRK..",  # y=5: pompom branco destacado atrás + cone
        ".KwgKKrwWWrrrK.",  # y=6: base do pompom + barra diagonal
        "..KK..ggwWWWWwK",  # y=7: pompom fechado com KK + barra diagonal
        "......KBBgwWWwK",  # y=8: barra envolvendo a testa em perfil
        ".....KBbllllbK.",  # y=9: testa azul acima da joia
    ]),

    # Row 3: Nordeste (3/4 Costas-Direita)
    3: (2, 8, [
        ".......KKK.....",  # y=2: pico estreito
        "......KhrhKK...",  # y=3: dobra p/ trás-direita
        ".....KhhrrrKWwK",  # y=4: cone + pompom branco no alto-direito
        ".KKK.KhrRRRKgwK",  # y=5: barbatana esq + cone + base do pompom
        ".KwWKKrrRRRKKKK",  # y=6: barbatana esq + nuca coberta + contorno do pompom
        "..KwWKrwWWWWwK.",  # y=7: barra curvada na nuca
        "..KGwWKggwWWWwK",  # y=8: barra na nuca
        ".KwwgKBBbllllbK",  # y=9: transição suave na nuca
    ]),

    # Row 4: Norte (Costas — começa em y=3 para não cortar em col 1 onde dy=-3)
    4: (3, 9, [
        ".....KKK.......",  # y=3: pico estreito
        "....KhrhKKK....",  # y=4: cone dobrando p/ trás
        "...KhhrrrKWwK..",  # y=5: cone + pompom branco destacado
        "..KKhrRRRKgwKK.",  # y=6: cone + base do pompom
        ".KWKrrRDRKKKKWK",  # y=7: sombra sob a dobra do gorro
        ".KWKgwWWWWwgKWK",  # y=8: barra branca curvada na nuca
        "KGwWKBblllbBWwG",  # y=9: nuca azul abaixo da barra
    ]),

    # Row 5: Noroeste (3/4 Costas-Esquerda)
    5: (2, 9, [
        ".....KKK.......",  # y=2
        "...KKhrhK......",  # y=3
        "KWwKhhrrrK.....",  # y=4
        "KgwKhrRRRK.KKK.",  # y=5
        "KKKKrrRRRKKWwK.",  # y=6
        ".KwWWWWwrKWwK..",  # y=7
        "KwWWWwggKWwGK..",  # y=8
        "KbllllbBBKgwgK.",  # y=9
    ]),

    # Row 6: Oeste (Perfil Esquerdo)
    6: (2, 9, [
        ".....KKK.......",  # y=2
        "....KhrhKK.....",  # y=3
        "...KhhrrrrKKK..",  # y=4
        "..KhrRRRRKWWwK.",  # y=5
        ".KrrrWWwrKwgK..",  # y=6
        "KwWWWWwgg..KK..",  # y=7
        "KwWWwgBBK......",  # y=8
        ".KbllllbBK.....",  # y=9
    ]),

    # Row 7: Sudoeste (3/4 Frente-Esquerda)
    7: (2, 9, [
        "......KKK......",  # y=2
        ".....KhrhKK....",  # y=3
        "....KhhrrrrKKK.",  # y=4
        "...KhrRRRRKWWwK",  # y=5
        "..KRrrrWWwKwgK.",  # y=6
        "KWgwWWWWwg..KK.",  # y=7
        "KKBwWWwBBK.....",  # y=8
        "..KbllllbK.KKK.",  # y=9
    ]),
}

SHIFTS = {
    0: [(0, 0), (0, 5), (0, 0), (0, -2)],
    1: [(0, 0), (4, 4), (0, 0), (-3, -1)],
    2: [(0, 0), (5, 1), (0, 0), (-3, 0)],
    3: [(0, 0), (4, -2), (0, 0), (-3, 2)],
    4: [(0, 0), (0, -3), (0, 0), (0, 3)],
    5: [(0, 0), (-4, 0), (0, 0), (3, 1)],
    6: [(0, 0), (-6, 1), (0, 0), (3, -1)],
    7: [(0, 0), (-5, 4), (0, 0), (3, -2)],
}


def build_sheet() -> Image.Image:
    im = Image.open(SRC).convert("RGBA")
    out = im.copy()
    for row in range(8):
        y0, x0, lines = OVERLAYS[row]
        for col in range(4):
            dx, dy = SHIFTS[row][col]
            ox, oy = col * W, row * H
            frame = out.crop((ox, oy, ox + W, oy + H))
            for j, line in enumerate(lines):
                for i, ch in enumerate(line):
                    if ch == ".":
                        continue
                    x = x0 + i + dx
                    y = y0 + j + dy
                    if 0 <= x < W and 0 <= y < H:
                        frame.putpixel((x, y), PAL[ch])
            out.paste(frame, (ox, oy))
    return out


def render_card(frame: Image.Image, scale: int = 8, pad: int = 20) -> Image.Image:
    big = Image.new("RGBA", (frame.width * scale + pad * 2, frame.height * scale + pad * 2), (28, 28, 36, 255))
    big.alpha_composite(frame.resize((frame.width * scale, frame.height * scale), Image.NEAREST), (pad, pad))
    return big


def save_previews(sheet: Image.Image) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_DIR / "dratini-natal-idle.png")

    scale = 4
    scaled = sheet.resize((sheet.width * scale, sheet.height * scale), Image.NEAREST)
    bg = Image.new("RGBA", scaled.size, (36, 36, 44, 255))
    for y in range(0, scaled.height, 16):
        for x in range(0, scaled.width, 16):
            if (x // 16 + y // 16) % 2:
                for yy in range(y, min(y + 16, scaled.height)):
                    for xx in range(x, min(x + 16, scaled.width)):
                        bg.putpixel((xx, yy), (48, 48, 56, 255))
    bg.alpha_composite(scaled)
    bg.save(OUT_DIR / "dratini-natal-preview.png")

    samples = [
        ("frame0", 0, 0),
        ("frame5-side", 2, 0),
        ("frame20-back", 4, 0),
        ("frame28-left", 6, 0),
    ]
    for label, r, c in samples:
        fr = sheet.crop((c * W, r * H, (c + 1) * W, (r + 1) * H))
        render_card(fr, 8, 20).save(OUT_DIR / f"dratini-natal-{label}-8x.png")

    comp = Image.new("RGBA", (W * 4 * 6, H * 2 * 6), (28, 28, 36, 255))
    for r in range(8):
        gx = (r % 4) * W
        gy = (r // 4) * H
        fr = sheet.crop((0, r * H, W, (r + 1) * H))
        comp.alpha_composite(fr.resize((W * 6, H * 6), Image.NEAREST), (gx * 6, gy * 6))
    comp.save(OUT_DIR / "dratini-natal-8dirs-6x.png")


if __name__ == "__main__":
    save_previews(build_sheet())
    print("OK -> tools/out/dratini-natal-idle.png")
