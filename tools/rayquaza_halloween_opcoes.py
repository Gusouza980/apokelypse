#!/usr/bin/env python3
"""Seis ideias de Halloween para o Rayquaza (dex 384).

Prévia no quadro 0 do Idle, vista de frente (linha Baixo).
Não grava folha do jogo.

  python3 tools/rayquaza_halloween_opcoes.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

W, H = 80, 120
ROW_FACE = 0
ROW_SIDE = 2

INK = (0, 0, 0)

GREEN_D = (39, 135, 0)
GREEN_M = (95, 183, 39)
GREEN_L = (159, 207, 111)
GREEN_HI = (215, 239, 167)
GREEN = {GREEN_D, GREEN_M, GREEN_L, GREEN_HI}

RING_GOLD = (255, 247, 0)
RING_AMBER = (223, 183, 0)
RING_BRONZE = (167, 111, 0)
RING = {RING_GOLD, RING_AMBER, RING_BRONZE}

MARK_RED = (159, 0, 0)
MARK_ORANGE = (215, 63, 0)
MARK_PEACH = (255, 135, 95)
MARK = {MARK_RED, MARK_ORANGE, MARK_PEACH}

WHITE = (255, 255, 255)

VOID = (10, 8, 14, 255)
HOLE = (18, 12, 22, 255)

BONE = (236, 228, 206, 255)
BONE_HI = (250, 244, 230, 255)
BONE_DK = (168, 148, 120, 255)
BONE_SHADOW = (112, 96, 78, 255)

PUTR_MOLD = (104, 132, 72, 255)
PUTR_MOLD_HI = (148, 176, 96, 255)
PUTR_MOLD_DK = (48, 72, 32, 255)
PUTR_SKIN = (168, 144, 104, 255)
PUTR_SKIN_HI = (214, 188, 140, 255)
PUTR_MEAT = (152, 88, 64, 255)
PUTR_MEAT_HI = (196, 112, 80, 255)
PUTR_PUS = (220, 208, 120, 255)
PUTR_SLIME = (88, 112, 48, 255)
PUTR_RUST = (176, 96, 40, 255)
PUTR_RUST_HI = (220, 140, 64, 255)
PUTR_TOX = (56, 255, 88, 255)
PUTR_TOX_HI = (186, 255, 120, 255)
BLOOD = (168, 32, 40, 255)
BLOOD_HI = (220, 64, 56, 255)

ZOMB_PEEL = (228, 208, 200, 255)
ZOMB_PEEL_DK = (188, 168, 160, 255)
ZOMB_GREY = (148, 152, 158, 255)
ZOMB_GREY_HI = (196, 200, 204, 255)
ZOMB_BRUISE = (112, 72, 120, 255)
ZOMB_BRUISE_HI = (152, 96, 160, 255)
ZOMB_STITCH = (48, 40, 44, 255)
ZOMB_FLESH = (184, 96, 88, 255)
ZOMB_VEIN = (88, 108, 136, 255)

PROF_ASH = (152, 144, 160, 255)
PROF_ASH_HI = (196, 188, 204, 255)
PROF_VOID = (18, 14, 22, 255)
PROF_VOID_HI = (40, 32, 48, 255)
PROF_EMBER = (220, 104, 32, 255)
PROF_EMBER_HI = (255, 168, 72, 255)
PROF_BLOOD = (120, 24, 48, 255)
PROF_SIGIL = (160, 64, 200, 255)
PROF_SIGIL_HI = (220, 128, 255, 255)

PUMP = (220, 112, 28, 255)
PUMP_HI = (255, 168, 64, 255)
PUMP_DK = (132, 56, 12, 255)
VINE_DK = (32, 72, 24, 255)
VINE = (56, 104, 40, 255)
CARVE = (28, 12, 8, 255)
CANDLE = (255, 224, 128, 255)

GHOST = (210, 222, 238, 255)
GHOST_HI = (236, 244, 252, 255)
GHOST_DK = (148, 168, 196, 255)
NECRO_PURPLE = (128, 56, 168, 255)
NECRO_PURPLE_HI = (186, 96, 220, 255)
NECRO_MIST = (72, 88, 120, 255)
NEON = (72, 232, 128, 255)
NEON_HI = (186, 255, 148, 255)

EYE_RED = (220, 48, 40, 255)
EYE_RED_HI = (255, 120, 96, 255)
EYE_VOID = (24, 16, 20, 255)
EYE_ORANGE = (255, 132, 48, 255)
EYE_ASH = (196, 188, 176, 255)

# Marcas isoladas (pontos), não faixas.
F_RING_GAP = {(34, 21), (44, 21), (34, 22), (44, 22)}
F_RIBS = {(35, 38), (36, 39), (37, 40), (38, 39), (39, 38), (36, 41)}
F_SCARS = {(33, 44), (46, 45), (32, 50), (48, 51)}
F_BITE = {(35, 43), (43, 44)}
F_FIN_L = {(18, 50), (19, 51), (20, 52), (21, 53)}
F_FIN_R = {(59, 50), (58, 51), (57, 52), (56, 53)}
F_DRIP = {(23, 54), (57, 54), (24, 55), (56, 55)}
F_RING_CRACK = {(37, 20), (38, 21), (40, 21), (41, 20)}
F_CARVE = {(36, 20), (37, 21), (38, 22), (40, 22), (41, 21), (42, 20)}
F_SIGIL = {(36, 45), (38, 46), (40, 45), (42, 46), (37, 48), (41, 48)}

PUTR_EXTRA = {(30, 46), (50, 47), (28, 52), (52, 53), (39, 42)}
ZOMB_EXTRA = {(34, 47), (44, 48), (29, 53), (51, 52), (39, 37)}
PROF_EXTRA = {(32, 45), (48, 46), (27, 51), (53, 50), (39, 43)}
PUMP_EXTRA = {(31, 44), (49, 45), (26, 53), (54, 52)}
NECRO_EXTRA = {(33, 46), (47, 47), (25, 54), (55, 53), (38, 41)}
OSS_EXTRA = {(34, 46), (45, 47), (22, 54), (58, 53), (39, 39)}

FACE_EYES = (37, 21), (41, 21)


def idle_row(row: int) -> Image.Image:
    sheet = Image.open(ROOT / "assets/pokemon/384/Idle.png").convert("RGBA")
    return sheet.crop((0, row * H, W, (row + 1) * H))


def stamp_px(im: Image.Image, stamps: dict[tuple[int, int], tuple[int, int, int, int]]) -> None:
    px = im.load()
    for (x, y), col in stamps.items():
        if not (0 <= x < im.width and 0 <= y < im.height):
            continue
        if col[3] == 0:
            px[x, y] = (0, 0, 0, 0)
        elif px[x, y][3]:
            px[x, y] = col


def eye_stamps(
    le: tuple[int, int],
    re: tuple[int, int],
    pupil,
    rim,
    glint=None,
    sclera=None,
) -> dict[tuple[int, int], tuple[int, int, int, int]]:
    out: dict[tuple[int, int], tuple[int, int, int, int]] = {}
    for ex, ey in (le, re):
        out[(ex, ey)] = pupil
        out[(ex - 1, ey)] = rim
        out[(ex + 1, ey)] = rim
        if glint:
            out[(ex, ey - 1)] = glint
        if sclera:
            out[(ex, ey + 1)] = sclera
            out[(ex - 1, ey + 1)] = sclera
    return out


def belly_torso(x: int, y: int) -> bool:
    return 33 <= y <= 42 and 31 <= x <= 48


def is_ring(src: tuple[int, int, int]) -> bool:
    return src in RING


def shade_green(src: tuple[int, int, int], dark, mid, light, hi):
    if src == GREEN_D:
        return dark
    if src == GREEN_M:
        return mid
    if src == GREEN_L:
        return light
    if src == GREEN_HI:
        return hi
    return None


def shade_ring(src: tuple[int, int, int], gold, amber, bronze):
    if src == RING_GOLD:
        return gold
    if src == RING_AMBER:
        return amber
    if src == RING_BRONZE:
        return bronze
    return None


def recolor_putrefacao(src: tuple[int, int, int], x: int, y: int):
    if src == INK:
        return (20, 16, 10, 255)
    g = shade_green(src, PUTR_MOLD_DK, PUTR_MOLD, PUTR_MOLD_HI, PUTR_SKIN_HI)
    if g:
        if belly_torso(x, y):
            return PUTR_MEAT if (x + y) % 3 else PUTR_MEAT_HI
        return g
    r = shade_ring(src, PUTR_PUS, PUTR_RUST_HI, PUTR_RUST)
    if r:
        return r
    if src in MARK:
        return BLOOD if src == MARK_RED else PUTR_RUST
    if src == WHITE:
        return PUTR_MEAT_HI if (x + y) % 3 else PUTR_MEAT
    return (*src, 255)


def recolor_ossario(src: tuple[int, int, int], x: int, y: int):
    if src == INK:
        return (48, 40, 36, 255)
    g = shade_green(src, BONE_DK, BONE, BONE_HI, BONE_HI)
    if g:
        return g
    r = shade_ring(src, BONE_HI, BONE, BONE_DK)
    if r:
        return BONE_SHADOW if (x + y) % 4 == 0 else r
    if src in MARK:
        return BONE_SHADOW
    if src == WHITE:
        return BONE_HI if (x + y) % 3 else BONE
    return (*src, 255)


def recolor_profanado(src: tuple[int, int, int], x: int, y: int):
    if src == INK:
        return PROF_VOID
    g = shade_green(src, PROF_VOID, PROF_ASH, PROF_ASH_HI, PROF_ASH_HI)
    if g:
        if belly_torso(x, y):
            return PROF_SIGIL if (x + y) % 3 else PROF_SIGIL_HI
        return g
    r = shade_ring(src, PROF_EMBER_HI, PROF_EMBER, PROF_BLOOD)
    if r:
        return PROF_SIGIL if (x + y) % 5 == 0 else r
    if src in MARK:
        return PROF_BLOOD
    if src == WHITE:
        return PROF_ASH_HI if (x + y) % 4 else PROF_ASH
    return (*src, 255)


def recolor_abobora(src: tuple[int, int, int], x: int, y: int):
    if src == INK:
        return CARVE
    g = shade_green(src, VINE_DK, VINE, VINE, (72, 128, 48, 255))
    if g:
        return g
    r = shade_ring(src, CANDLE, PUMP_HI, PUMP)
    if r:
        return CARVE if (x + y) % 6 == 0 else r
    if src in MARK:
        return PUMP_DK if src == MARK_RED else CARVE
    if src == WHITE:
        return PUMP if (x + y) % 3 else PUMP_HI
    return (*src, 255)


def recolor_zumbi(src: tuple[int, int, int], x: int, y: int):
    if src == INK:
        return (16, 12, 14, 255)
    g = shade_green(src, ZOMB_PEEL_DK, ZOMB_GREY, ZOMB_GREY_HI, ZOMB_PEEL)
    if g:
        return g
    r = shade_ring(src, ZOMB_PEEL, ZOMB_GREY, ZOMB_FLESH)
    if r:
        return ZOMB_STITCH if (x + y) % 5 == 0 else r
    if src in MARK:
        return BLOOD if src == MARK_RED else ZOMB_FLESH
    if src == WHITE:
        return ZOMB_PEEL if (x + y) % 4 else ZOMB_PEEL_DK
    return (*src, 255)


def recolor_necroterio(src: tuple[int, int, int], x: int, y: int):
    if src == INK:
        return (32, 24, 48, 255)
    g = shade_green(src, NECRO_MIST, GHOST_DK, GHOST, GHOST_HI)
    if g:
        return g
    r = shade_ring(src, NEON_HI, NECRO_PURPLE_HI, NECRO_PURPLE)
    if r:
        return VOID if (x + y) % 7 == 0 else r
    if src in MARK:
        return NECRO_PURPLE if src == MARK_RED else GHOST_DK
    if src == WHITE:
        return GHOST_HI if (x + y) % 3 else GHOST
    return (*src, 255)


def paint(fr: Image.Image, kind: str) -> Image.Image:
    im = fr.copy()
    px = im.load()
    le, re = FACE_EYES
    stamps: dict[tuple[int, int], tuple[int, int, int, int]] = {}

    recolorers = {
        "putrefacao": recolor_putrefacao,
        "ossario": recolor_ossario,
        "profanado": recolor_profanado,
        "abobora": recolor_abobora,
        "zumbi": recolor_zumbi,
        "necroterio": recolor_necroterio,
    }
    fn = recolorers[kind]

    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a:
                continue
            px[x, y] = fn((r, g, b), x, y)

    if kind == "putrefacao":
        stamps.update(eye_stamps(le, re, PUTR_TOX_HI, PUTR_TOX, PUTR_TOX))
        stamps.update({p: VOID for p in F_RING_GAP})
        stamps.update({p: BLOOD for p in F_BITE})
        stamps.update({p: PUTR_SLIME for p in F_DRIP})
        stamps.update({p: PUTR_MEAT for p in F_RIBS})
        stamps.update({p: BLOOD_HI for p in F_SCARS})
        stamps.update({p: PUTR_PUS for p in PUTR_EXTRA})
        stamps.update({p: HOLE for p in F_FIN_L | F_FIN_R if (p[0] + p[1]) % 2})
    elif kind == "ossario":
        stamps.update(eye_stamps(le, re, EYE_VOID, BONE_DK, BONE_HI))
        stamps.update({p: VOID for p in F_RING_GAP | F_FIN_L | F_FIN_R})
        stamps.update({p: BONE_SHADOW for p in F_RIBS})
        stamps.update({p: BONE_DK for p in F_RING_CRACK})
        stamps.update({p: BONE_HI for p in OSS_EXTRA})
    elif kind == "profanado":
        stamps.update(
            eye_stamps(le, re, EYE_ORANGE, PROF_BLOOD, PROF_EMBER_HI, sclera=EYE_ASH)
        )
        stamps.update({p: PROF_SIGIL_HI for p in F_SIGIL})
        stamps.update({p: PROF_VOID for p in F_RING_GAP if (p[0] + p[1]) % 2})
        stamps.update({p: PROF_BLOOD for p in F_BITE})
        stamps.update({p: PROF_SIGIL for p in PROF_EXTRA})
        stamps.update({p: VOID for p in F_FIN_R if p[1] % 2})
    elif kind == "abobora":
        stamps.update(eye_stamps(le, re, CARVE, PUMP_DK, CANDLE))
        stamps.update({p: CARVE for p in F_CARVE})
        stamps.update({p: CANDLE for p in F_RING_CRACK})
        stamps.update({p: PUMP_DK for p in F_FIN_L})
        stamps.update({p: PUMP_HI for p in PUMP_EXTRA})
    elif kind == "zumbi":
        stamps.update(eye_stamps(le, re, EYE_RED, ZOMB_STITCH, EYE_RED_HI, sclera=ZOMB_PEEL))
        stamps.update({p: ZOMB_STITCH for p in F_SCARS})
        stamps.update({p: ZOMB_FLESH for p in F_BITE})
        stamps.update({p: BLOOD for p in F_RIBS})
        stamps.update({p: (0, 0, 0, 0) for p in {(20, 52), (21, 53), (58, 51), (57, 52)}})
        stamps.update({p: BLOOD_HI for p in ZOMB_EXTRA})
        stamps.update({p: ZOMB_VEIN for p in F_DRIP})
    elif kind == "necroterio":
        stamps.update(eye_stamps(le, re, NEON, NECRO_PURPLE, NEON_HI))
        stamps.update({p: VOID for p in F_RING_GAP})
        stamps.update({p: NECRO_PURPLE for p in F_SCARS})
        stamps.update({p: GHOST_DK for p in F_FIN_L | F_FIN_R if (p[0] + p[1]) % 2})
        stamps.update({p: NEON_HI for p in NECRO_EXTRA})
        stamps.update({p: HOLE for p in F_DRIP})

    stamp_px(im, stamps)
    return im


def zoom(im: Image.Image, scale: int) -> Image.Image:
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def board(
    frames: list[tuple[str, str, Image.Image]],
    heading: str,
    *,
    cols: int = 3,
    rows: int = 2,
) -> Image.Image:
    scale = 4
    pad = 16
    label_h = 52
    cell_w = W * scale
    cell_h = H * scale
    width = cols * cell_w + (cols + 1) * pad
    height = 58 + rows * (label_h + cell_h) + (rows + 1) * pad
    canvas = Image.new("RGBA", (width, height), (18, 22, 32, 255))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
    draw.text((pad, 14), heading, font=font, fill=(236, 228, 210, 255))
    for i, (title, note, im) in enumerate(frames):
        c, r = i % cols, i // cols
        x = pad + c * (cell_w + pad)
        y = 58 + r * (label_h + cell_h + pad)
        draw.text((x, y), title, font=font, fill=(236, 228, 210, 255))
        draw.text((x, y + 26), note, font=small, fill=(168, 176, 192, 255))
        checker = Image.new("RGBA", (cell_w, cell_h), (0, 0, 0, 0))
        cd = ImageDraw.Draw(checker)
        tile = 14
        for ty in range(0, cell_h, tile):
            for tx in range(0, cell_w, tile):
                fill = (42, 48, 58, 255) if ((tx // tile) + (ty // tile)) % 2 == 0 else (28, 32, 42, 255)
                cd.rectangle((tx, ty, tx + tile, ty + tile), fill=fill)
        checker.alpha_composite(zoom(im, scale))
        canvas.alpha_composite(checker, (x, y + label_h))
    return canvas


SPECS = [
    ("putrefacao", "1. Putrefação", "mofo no corpo, anéis enferrujados, barriga em carne, pus"),
    ("ossario", "2. Ossário", "escamas em marfim, anéis como costela, fendas e barbatanas vazias"),
    ("profanado", "3. Profanado", "cinza corrompido, sigilo roxo, anéis em brasa, olhos de fogo"),
    ("abobora", "4. Abóbora", "vinha escura, anéis entalhados, luz de vela, carvão nos olhos"),
    ("zumbi", "5. Zumbi", "pele morta, anéis rachados, veias, ponta da cauda arrancada"),
    ("necroterio", "6. Necrotério", "espectro azul, anéis roxos e néon, rasgos no anel do rosto"),
]


def emit(row: int, tag: str, heading: str) -> Path:
    base = idle_row(row)
    frames: list[tuple[str, str, Image.Image]] = []
    for kind, title, note in SPECS:
        im = paint(base, kind)
        frames.append((title, note, im))
        zoom(im, 6).save(OUT / f"rayquaza-hw-{kind}-{tag}-6x.png")
    out = OUT / ("rayquaza-halloween-opcoes.png" if tag == "frente" else f"rayquaza-halloween-opcoes-{tag}.png")
    board(frames, heading).save(out)
    zoom(base, 6).save(OUT / f"rayquaza-hw-base-{tag}-6x.png")
    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    p1 = emit(ROW_FACE, "frente", "Rayquaza — Halloween (6 ideias, vista de frente)")
    p2 = emit(ROW_SIDE, "lado", "Rayquaza — Halloween (6 ideias, vista lateral)")
    print("ok", p1)
    print("ok", p2)


if __name__ == "__main__":
    main()
