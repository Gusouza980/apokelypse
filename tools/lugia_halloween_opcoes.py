#!/usr/bin/env python3
"""Oito ideias de Halloween para o Lugia (dex 249).

Prévia no quadro 0 do Idle: vista de costas (linha Cima) e de frente (linha Baixo).
Não grava folha do jogo.

  python3 tools/lugia_halloween_opcoes.py
"""
from __future__ import annotations

from collections import deque
from pathlib import Path
from statistics import mean

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

W, H = 72, 96
ROW_BACK = 4
ROW_FACE = 0

WHITE = (255, 255, 255)
LIGHT = (183, 191, 199)
BLUE_M = (103, 135, 175)
BLUE_L = (135, 159, 255)
BLUE_D = (87, 103, 183)
BLUE_DD = (55, 63, 143)
BLUE_DM = (79, 95, 151)
INK = (0, 0, 0)

BODY = {WHITE, LIGHT}
SPIKE = {BLUE_M, BLUE_L, BLUE_D, BLUE_DD, BLUE_DM}

VOID = (10, 8, 14, 255)
HOLE = (18, 12, 22, 255)

BONE = (236, 228, 206, 255)
BONE_HI = (250, 244, 230, 255)
BONE_DK = (168, 148, 120, 255)
BONE_SHADOW = (112, 96, 78, 255)

ROT = (104, 132, 72, 255)
ROT_HI = (148, 176, 96, 255)
ROT_DK = (48, 72, 32, 255)
ROT_WET = (72, 96, 56, 255)
BLOOD = (168, 32, 40, 255)
BLOOD_HI = (220, 64, 56, 255)

DEAD = (148, 152, 158, 255)
DEAD_HI = (196, 200, 204, 255)
DEAD_DK = (96, 100, 108, 255)
SCAR = (64, 48, 52, 255)

GHOST = (210, 222, 238, 255)
GHOST_HI = (236, 244, 252, 255)
GHOST_DK = (148, 168, 196, 255)
NEON = (72, 232, 128, 255)
NEON_HI = (186, 255, 148, 255)

WRAP = (212, 196, 156, 255)
WRAP_HI = (236, 224, 188, 255)
WRAP_DK = (148, 128, 88, 255)
WRAP_STAIN = (120, 96, 64, 255)

CORRUPT = (22, 18, 28, 255)
CORRUPT_HI = (48, 40, 56, 255)
CORRUPT_DK = (8, 6, 12, 255)
PURPLE = (128, 56, 168, 255)
PURPLE_HI = (186, 96, 220, 255)

DROWN = (168, 188, 196, 255)
DROWN_HI = (220, 232, 238, 255)
DROWN_DK = (104, 128, 140, 255)
ALGAE = (56, 128, 88, 255)
ALGAE_HI = (96, 168, 112, 255)

PUMP = (220, 112, 28, 255)
PUMP_HI = (255, 168, 64, 255)
PUMP_DK = (132, 56, 12, 255)
CARVE = (28, 12, 8, 255)

EYE_RED = (220, 48, 40, 255)
EYE_RED_HI = (255, 120, 96, 255)
EYE_VOID = (24, 16, 20, 255)
EYE_ASH = (196, 188, 176, 255)
EYE_ORANGE = (255, 132, 48, 255)

# Putrefação: verde na pluma, carne na barriga, ferrugem nas cristas.
PUTR_SKIN = (168, 144, 104, 255)
PUTR_SKIN_HI = (214, 188, 140, 255)
PUTR_MOLD = (104, 132, 72, 255)
PUTR_MOLD_HI = (148, 176, 96, 255)
PUTR_MEAT = (152, 88, 64, 255)
PUTR_MEAT_HI = (196, 112, 80, 255)
PUTR_BONE = (112, 88, 56, 255)
PUTR_SLIME = (88, 112, 48, 255)
PUTR_PUS = (220, 208, 120, 255)
PUTR_SOCKET = (40, 56, 24, 255)
PUTR_TOX = (56, 255, 88, 255)
PUTR_TOX_HI = (186, 255, 120, 255)
PUTR_TOX_DK = (16, 96, 32, 255)

# Zumbi: cinza na pluma, roxo na barriga, azul nas cristas.
ZOMB_PEEL = (228, 208, 200, 255)
ZOMB_PEEL_DK = (188, 168, 160, 255)
ZOMB_GREY = (148, 152, 158, 255)
ZOMB_GREY_HI = (196, 200, 204, 255)
ZOMB_BRUISE = (112, 72, 120, 255)
ZOMB_BRUISE_HI = (152, 96, 160, 255)
ZOMB_VEIN = (88, 108, 136, 255)
ZOMB_VEIN_DK = (56, 72, 96, 255)
ZOMB_STITCH = (48, 40, 44, 255)
ZOMB_FLESH = (184, 96, 88, 255)

# Profanado: cinza nas penas, brasa na barriga, roxo só nas fissuras.
PROF_ASH = (152, 144, 160, 255)
PROF_ASH_HI = (196, 188, 204, 255)
PROF_VOID = (18, 14, 22, 255)
PROF_VOID_HI = (40, 32, 48, 255)
PROF_EMBER = (220, 104, 32, 255)
PROF_EMBER_HI = (255, 168, 72, 255)
PROF_BLOOD = (120, 24, 48, 255)
PROF_SIGIL = (160, 64, 200, 255)
PROF_SIGIL_HI = (220, 128, 255, 255)

# Marcas no torso: pontos isolados, não faixas.
RIBS = {(35, 48), (34, 50), (36, 50), (35, 52), (34, 53), (36, 53)}
SCARS = {(33, 46), (32, 47), (37, 47), (38, 48)}
BITE = {(36, 44), (35, 45), (37, 45)}
WING_VOID_L = {(21, 52), (22, 53), (20, 54), (23, 54), (21, 55)}
WING_VOID_R = {(50, 52), (49, 53), (51, 53), (52, 54), (50, 55)}
DRIP = {(24, 56), (25, 57), (47, 56), (48, 57)}

# Vista de frente (linha Baixo): marcas recalibradas.
F_RIBS = {(34, 39), (35, 40), (36, 41), (37, 40), (35, 42), (36, 43)}
F_SCARS = {(33, 38), (38, 38), (36, 37)}
F_BITE = {(35, 38), (36, 39)}
F_WING_VOID_L = {(22, 48), (23, 49), (21, 50), (24, 51)}
F_WING_VOID_R = {(49, 48), (48, 49), (50, 50), (47, 51)}
F_DRIP = {(22, 52), (49, 52)}
F_TEARS = {(34, 43), (35, 44), (37, 42), (36, 45)}
F_CRACKS = {(34, 39), (35, 40), (36, 41), (37, 40), (35, 42)}
F_CARVE = {(34, 37), (36, 37), (35, 39), (34, 40), (36, 40), (35, 41)}

# Detalhe extra nas três finalistas (pontos, não faixas).
PUTR_EXTRA_BACK = {(32, 47), (38, 48), (24, 54), (46, 55), (35, 49)}
PUTR_EXTRA_FACE = {(32, 41), (38, 40), (24, 50), (47, 49), (36, 38)}
ZOMB_EXTRA_BACK = {(34, 49), (36, 51), (30, 53), (40, 53), (35, 47)}
ZOMB_EXTRA_FACE = {(34, 40), (36, 42), (30, 45), (40, 44), (35, 36)}
PROF_EXTRA_BACK = {(33, 46), (37, 48), (26, 53), (44, 53), (35, 50)}
PROF_EXTRA_FACE = {(34, 39), (36, 41), (27, 47), (43, 47), (35, 37)}


def idle_row(row: int) -> Image.Image:
    sheet = Image.open(ROOT / "assets/pokemon/249/Idle.png").convert("RGBA")
    return sheet.crop((0, row * H, W, (row + 1) * H))


def marks(view: str) -> dict[str, set[tuple[int, int]]]:
    if view == "face":
        return {
            "ribs": F_RIBS,
            "scars": F_SCARS,
            "bite": F_BITE,
            "wing_l": F_WING_VOID_L,
            "wing_r": F_WING_VOID_R,
            "drip": F_DRIP,
            "tears": F_TEARS,
            "cracks": F_CRACKS,
            "carve": F_CARVE,
        }
    return {
        "ribs": RIBS,
        "scars": SCARS,
        "bite": BITE,
        "wing_l": WING_VOID_L,
        "wing_r": WING_VOID_R,
        "drip": DRIP,
        "tears": {(33, 50), (34, 51), (38, 49), (39, 50), (35, 54), (36, 55)},
        "cracks": {(34, 47), (35, 48), (36, 49), (37, 50), (35, 51)},
        "carve": {(33, 48), (37, 48), (35, 50), (34, 51), (36, 51), (35, 52)},
    }


def find_eyes(fr: Image.Image, view: str) -> tuple[tuple[int, int], tuple[int, int]]:
    if view == "face":
        return (31, 32), (39, 32)
    w, h = fr.size
    seen: set[tuple[int, int]] = set()
    comps: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if (x, y) in seen:
                continue
            if fr.getpixel((x, y))[:3] != BLUE_DD:
                continue
            q = deque([(x, y)])
            seen.add((x, y))
            cells: list[tuple[int, int]] = []
            while q:
                cx, cy = q.popleft()
                cells.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if (nx, ny) in seen or not (0 <= nx < w and 0 <= ny < h):
                        continue
                    if fr.getpixel((nx, ny))[:3] == BLUE_DD:
                        seen.add((nx, ny))
                        q.append((nx, ny))
            if len(cells) >= 4:
                comps.append(cells)
    # Costas: olhos no topo. Evita confundir com cristas do dorso (y alto).
    face = [c for c in comps if mean(p[1] for p in c) < 36]
    if len(face) < 2:
        return (31, 32), (39, 32)
    face.sort(key=lambda c: mean(p[0] for p in c))
    def ctr(c):
        return round(mean(p[0] for p in c)), round(mean(p[1] for p in c))

    return ctr(face[0]), ctr(face[1])


def stamp_px(im: Image.Image, stamps: dict[tuple[int, int], tuple[int, int, int, int]]) -> None:
    px = im.load()
    for (x, y), col in stamps.items():
        if not (0 <= x < im.width and 0 <= y < im.height):
            continue
        if col[3] == 0:
            px[x, y] = (0, 0, 0, 0)
        elif px[x, y][3]:
            px[x, y] = col


# Frente, quadro 0: o olho é o branco entre dois pretos, no meio da máscara.
# Esquerda (31, 15), direita (39, 15). As pontas azuis acima são a crista, não o olho.
# O peito azul só começa em y ~31.
FACE_EYE = {
    (31, 15): "core", (30, 15): "lid", (32, 15): "lid",
    (31, 14): "lid", (32, 14): "lid", (31, 16): "lid",
    (39, 15): "core", (38, 15): "lid", (40, 15): "lid",
    (39, 14): "lid", (38, 14): "lid", (39, 16): "lid",
}


def toxic_eye_stamps(fr: Image.Image, view: str) -> dict[tuple[int, int], tuple[int, int, int, int]]:
    """Neon só no olho. Crista e peito ficam de fora."""
    out: dict[tuple[int, int], tuple[int, int, int, int]] = {}
    if view == "face":
        for (x, y), role in FACE_EYE.items():
            if fr.getpixel((x, y))[3]:
                out[(x, y)] = PUTR_TOX_HI if role == "core" else PUTR_TOX
        return out
    # Costas: só a ponta da máscara que aparece na lateral da cabeça (y < 12).
    for y in range(12):
        for x in range(W):
            if fr.getpixel((x, y))[:3] == BLUE_DD:
                out[(x, y)] = PUTR_TOX_HI
    return out


def eye_stamps(le: tuple[int, int], re: tuple[int, int], pupil, rim, glint=None, sclera=None) -> dict:
    out = {}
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


def belly_core(view: str, x: int, y: int) -> bool:
    if view == "face":
        return 33 <= y <= 41 and 31 <= x <= 40
    return 44 <= y <= 54 and 30 <= x <= 42


def belly_torso(view: str, x: int, y: int) -> bool:
    """Só o torso nas três finalistas; calda e pernas seguem o resto do corpo."""
    if view == "face":
        return 33 <= y <= 40 and 32 <= x <= 39
    if y < 44 or y > 49:
        return False
    if y <= 46:
        return 32 <= x <= 40
    return 34 <= x <= 38


def stamp_torso_only(points: set[tuple[int, int]], view: str) -> set[tuple[int, int]]:
    if view == "face":
        return points
    return {p for p in points if p[1] <= 49}


def zomb_torn_hand(fr: Image.Image) -> tuple[dict[tuple[int, int], tuple], set[tuple[int, int]]]:
    """Dedos da mão esquerda: o bloco que se separa do braço e da perna.

    Some de verdade (alfa 0). A borda que sobra vira coto: sangue, carne e casca.
    """
    void: set[tuple[int, int]] = set()
    for y in range(H):
        xs = [x for x in range(36) if fr.getpixel((x, y))[3]]
        if not xs:
            continue
        runs: list[tuple[int, int]] = []
        start = prev = xs[0]
        for x in xs[1:]:
            if x <= prev + 1:
                prev = x
            else:
                runs.append((start, prev))
                start = prev = x
        runs.append((start, prev))
        if len(runs) < 2 or runs[0][1] > 21 or runs[1][0] - runs[0][1] < 2:
            continue
        for x in range(runs[0][0], runs[0][1] + 1):
            if fr.getpixel((x, y))[3]:
                void.add((x, y))
    stamps: dict[tuple[int, int], tuple[int, int, int, int]] = {p: (0, 0, 0, 0) for p in void}
    border: list[tuple[int, int]] = []
    for x, y in sorted(void):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q in void or q in stamps or not (0 <= q[0] < W and 0 <= q[1] < H):
                continue
            if fr.getpixel(q)[3]:
                border.append(q)
                stamps[q] = BLOOD
    wound = (BLOOD_HI, BLOOD, ZOMB_FLESH, SCAR)
    for i, p in enumerate(border):
        stamps[p] = wound[i % len(wound)]
    return stamps, void


def recolor_putrefacao(src: tuple[int, int, int], x: int, y: int, view: str):
    if src == INK:
        return (20, 16, 10, 255)
    if belly_torso(view, x, y):
        if src in BODY | {BLUE_L}:
            return PUTR_MEAT_HI if (x + y) % 3 else PUTR_MEAT
        if src in SPIKE:
            return PUTR_BONE
    if src == WHITE:
        return PUTR_SKIN_HI if (x + y * 2) % 4 else PUTR_PUS
    if src == LIGHT:
        return PUTR_MOLD_HI if (x + y) % 5 < 2 else PUTR_MOLD
    if src == BLUE_L:
        return PUTR_MEAT
    if src in (BLUE_DD, BLUE_D):
        return PUTR_SOCKET
    if src in (BLUE_M, BLUE_DM):
        return PUTR_BONE if (x + y) % 3 else PUTR_SLIME
    return PUTR_MOLD_HI if src in BODY else (*src, 255)


def recolor_zumbi(src: tuple[int, int, int], x: int, y: int, view: str):
    if src == INK:
        return (16, 12, 14, 255)
    if belly_torso(view, x, y):
        if src in BODY | SPIKE:
            return ZOMB_BRUISE_HI if (x + y) % 4 == 0 else ZOMB_BRUISE
    if src == WHITE:
        return ZOMB_PEEL if (x + y) % 4 else ZOMB_PEEL_DK
    if src == LIGHT:
        return ZOMB_GREY_HI if (x + y) % 5 < 2 else ZOMB_GREY
    if src == BLUE_L:
        return ZOMB_BRUISE
    if src in (BLUE_M, BLUE_DM):
        return ZOMB_VEIN if (x + y) % 3 else ZOMB_VEIN_DK
    if src in (BLUE_DD, BLUE_D):
        return ZOMB_STITCH
    return (*src, 255)


def recolor_profanado(src: tuple[int, int, int], x: int, y: int, view: str):
    if src == INK:
        return PROF_VOID
    if belly_torso(view, x, y):
        if src in BODY | SPIKE | {BLUE_L}:
            return PROF_SIGIL_HI if (x + y) % 3 else PROF_SIGIL
    if src == WHITE:
        return PROF_ASH_HI if (x + y * 2) % 4 else PROF_ASH
    if src == LIGHT:
        return PROF_VOID_HI if (x + y) % 4 else PROF_VOID
    if src == BLUE_L:
        return PROF_SIGIL
    if src in (BLUE_DD, BLUE_D):
        return PROF_BLOOD
    if src in (BLUE_M, BLUE_DM):
        return PROF_SIGIL if (x + y) % 4 else PROF_BLOOD
    return (*src, 255)


def recolor_base(px, x, y, src, body_hi, body_lo, spike_hi, spike_lo, ink):
    if src in BODY:
        t = (x + y * 3) % 5
        return body_hi if t < 2 else body_lo
    if src in SPIKE:
        return spike_hi if (x + y) % 4 else spike_lo
    if src == INK:
        return ink
    return (*src, 255)


def belly_abobora(view: str, x: int, y: int, src: tuple[int, int, int]) -> bool:
    if view == "face":
        return src in SPIKE and 33 <= y <= 41 and 31 <= x <= 40
    return src in BODY and 44 <= y <= 54 and 30 <= x <= 42


def torso_mumia(view: str, x: int, y: int, src: tuple[int, int, int]) -> bool:
    if view == "face":
        return src in (BODY | SPIKE) and 34 <= y <= 52 and 29 <= x <= 43
    return src in BODY and 42 <= y <= 58 and 28 <= x <= 44


def paint(fr: Image.Image, kind: str, view: str = "back") -> Image.Image:
    im = fr.copy()
    px = im.load()
    le, re = find_eyes(fr, view)
    m = marks(view)
    stamps: dict[tuple[int, int], tuple[int, int, int, int]] = {}

    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a:
                continue
            src = (r, g, b)

            if kind == "ossario":
                px[x, y] = recolor_base(px, x, y, src, BONE_HI, BONE, BONE_DK, BONE_SHADOW, INK + (255,))
            elif kind == "putrefacao":
                px[x, y] = recolor_putrefacao(src, x, y, view)
            elif kind == "zumbi":
                px[x, y] = recolor_zumbi(src, x, y, view)
            elif kind == "espectro":
                px[x, y] = recolor_base(px, x, y, src, GHOST_HI, GHOST, GHOST_DK, BLUE_DM + (255,), (32, 40, 56, 255))
            elif kind == "mumia":
                if torso_mumia(view, x, y, src):
                    px[x, y] = WRAP if (x + y) % 3 else WRAP_HI
                else:
                    px[x, y] = recolor_base(px, x, y, src, WRAP_HI, WRAP, WRAP_DK, WRAP_STAIN, INK + (255,))
            elif kind == "profanado":
                px[x, y] = recolor_profanado(src, x, y, view)
            elif kind == "afogado":
                px[x, y] = recolor_base(px, x, y, src, DROWN_HI, DROWN, ALGAE, ALGAE_HI, (40, 56, 64, 255))
            elif kind == "abobora":
                if belly_abobora(view, x, y, src):
                    px[x, y] = PUMP if (x + y) % 4 else PUMP_HI
                else:
                    px[x, y] = recolor_base(px, x, y, src, BONE_HI, BONE, PUMP_DK, CARVE, INK + (255,))
            else:
                raise ValueError(kind)

    if kind == "ossario":
        stamps.update(eye_stamps(le, re, EYE_VOID, BONE_DK, EYE_RED))
        stamps.update({p: BONE_SHADOW for p in m["ribs"]})
        stamps.update({p: VOID for p in m["wing_l"] | m["wing_r"]})
    elif kind == "putrefacao":
        stamps.update(toxic_eye_stamps(fr, view))
        stamps.update({p: BLOOD for p in m["bite"]})
        stamps.update({p: BLOOD_HI for p in m["scars"]})
        stamps.update({p: PUTR_SLIME for p in m["drip"]})
        stamps.update({p: HOLE for p in m["wing_r"]})
        extra = PUTR_EXTRA_FACE if view == "face" else PUTR_EXTRA_BACK
        stamps.update({p: PUTR_PUS for p in extra})
        stamps.update({p: PUTR_MEAT for p in stamp_torso_only(m["ribs"], view)})
    elif kind == "zumbi":
        stamps.update(
            eye_stamps(le, re, EYE_RED, ZOMB_STITCH, EYE_RED_HI, sclera=ZOMB_PEEL)
        )
        stamps.update({p: ZOMB_STITCH for p in m["scars"]})
        stamps.update({p: ZOMB_FLESH for p in m["bite"]})
        stamps.update({p: BLOOD for p in stamp_torso_only(m["ribs"], view)})
        hand_stamps, hand_void = zomb_torn_hand(fr)
        stamps.update(hand_stamps)
        extra = ZOMB_EXTRA_FACE if view == "face" else ZOMB_EXTRA_BACK
        stamps.update(
            {p: ZOMB_BRUISE for p in extra if p not in m["ribs"] and p not in hand_void}
        )
    elif kind == "espectro":
        stamps.update(eye_stamps(le, re, NEON, GHOST_DK, NEON_HI))
        stamps.update({p: VOID for p in m["tears"]})
        for p in m["wing_l"] | m["wing_r"]:
            if (p[0] + p[1]) % 2:
                stamps[p] = VOID
    elif kind == "mumia":
        stamps.update(eye_stamps(le, re, EYE_VOID, WRAP_DK, EYE_RED_HI))
        stain = (35, 40) if view == "back" else (35, 38)
        stamps[stain] = WRAP_STAIN
        stamps[(stain[0] + 1, stain[1] + 1)] = WRAP_STAIN
        stamps.update({p: WRAP_DK for p in m["wing_r"]})
    elif kind == "profanado":
        stamps.update(
            eye_stamps(le, re, EYE_ORANGE, PROF_BLOOD, PROF_SIGIL_HI, sclera=EYE_ASH)
        )
        stamps.update({p: PROF_SIGIL_HI for p in m["cracks"]})
        stamps.update({p: PROF_VOID for p in m["wing_l"] | m["wing_r"] if (p[0] + p[1]) % 2})
        stamps.update({p: PROF_BLOOD for p in m["bite"]})
        extra = PROF_EXTRA_FACE if view == "face" else PROF_EXTRA_BACK
        stamps.update({p: PROF_SIGIL for p in extra})
    elif kind == "afogado":
        stamps.update(eye_stamps(le, re, DROWN_DK, ALGAE, DROWN_HI))
        stamps.update({p: ALGAE for p in m["scars"]})
        stamps.update({p: ROT_DK for p in m["bite"]})
        stamps.update({p: ALGAE_HI for p in m["drip"]})
        void_pt = (22, 54) if view == "back" else (21, 50)
        stamps[void_pt] = VOID
    elif kind == "abobora":
        stamps.update(eye_stamps(le, re, CARVE, PUMP_DK, PUMP_HI))
        stamps.update({p: CARVE for p in m["carve"]})
        stamps.update({p: BONE_DK for p in m["wing_l"]})

    stamp_px(im, stamps)
    return im


def zoom(im: Image.Image, scale: int) -> Image.Image:
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)


def board(
    frames: list[tuple[str, str, Image.Image]],
    heading: str,
    *,
    cols: int = 4,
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


FINALISTAS = [
    ("putrefacao", "Putrefação", "mofo na pluma, barriga em carne, olho vermelho, pus nas asas"),
    ("zumbi", "Zumbi", "pele esfolada, hematoma na barriga, veias azuis, olhos vivos"),
    ("profanado", "Profanado", "penas cinza, sigilo roxo no torso, olhos em brasa"),
]


def board_finalistas() -> Path:
    frames: list[tuple[str, str, Image.Image]] = []
    for view, row, tag in (("face", ROW_FACE, "frente"), ("back", ROW_BACK, "costas")):
        for kind, title, note in FINALISTAS:
            base = idle_row(row)
            im = paint(base, kind, view)
            frames.append((f"{title} — {tag}", note, im))
            zoom(im, 6).save(OUT / f"lugia-hw-{kind}-{tag}-v2-6x.png")
    out = OUT / "lugia-halloween-finalistas.png"
    board(frames, "Lugia Halloween — finalistas (frente / costas)", cols=3, rows=2).save(out)
    return out


SPECS = [
    ("ossario", "1. Ossário", "marfim exposto, olhos vazios, costelas e asa mordida"),
    ("putrefacao", "2. Putrefação", "carne esverdeada, mordida e gotejos nos dedos"),
    ("zumbi", "3. Zumbi", "pele morta, cicatrizes, olho vermelho, ponta da asa faltando"),
    ("espectro", "4. Espectro rasgado", "pluma pálida, rasgos no corpo, olho fantasma"),
    ("mumia", "5. Múmia", "faixas envelhecidas, só os olhos vivos, asa enrolada"),
    ("profanado", "6. Profanado", "corpo corrompido, rachaduras roxas, buracos"),
    ("afogado", "7. Afogado", "cadáver encharcado, algas, olho turvo, dedo podre"),
    ("abobora", "8. Abóbora", "barriga entalhada, crânio de asa, olhos esculpidos"),
]


def emit(view: str, row: int, suffix: str, heading: str) -> Path:
    base = idle_row(row)
    frames = []
    for kind, title, note in SPECS:
        im = paint(base, kind, view)
        frames.append((title, note, im))
        zoom(im, 6).save(OUT / f"lugia-hw-{kind}{suffix}-6x.png")
    out = OUT / f"lugia-halloween-opcoes{suffix}.png"
    board(frames, heading).save(out)
    zoom(base, 6).save(OUT / f"lugia-hw-base{suffix}-6x.png")
    return out


def main() -> None:
    import sys

    OUT.mkdir(parents=True, exist_ok=True)
    if "finalistas" in sys.argv:
        p = board_finalistas()
        print("ok", p)
        return
    p_back = emit("back", ROW_BACK, "", "Lugia — Halloween (vista de costas)")
    p_face = emit("face", ROW_FACE, "-frente", "Lugia — Halloween (vista de frente)")
    p_fin = board_finalistas()
    print("ok", p_back)
    print("ok", p_face)
    print("ok", p_fin)


if __name__ == "__main__":
    main()
