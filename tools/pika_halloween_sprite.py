#!/usr/bin/env python3
"""Halloween da linha Pichu, Pikachu e Raichu.

A folha normal é o necrotério (corpo cinza-azulado, olho vermelho, uma orelha
pela metade, buraco com osso na bochecha esquerda do Pokémon). A shiny é o
hematoma roxo: o mesmo desenho, pelo roxo, orelha sã e raio em ouro fraco.

Parte da folha base e não muda o tamanho nem a âncora. O Faint shiny do
Raichu tem outra grade (sa no meta) e sai da folha shiny original.

  python3 tools/pika_halloween_sprite.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "tools" / "out"

SHEETS = {
    172: {
        "Idle": (32, 48, 4), "Walk": (32, 48, 8), "Attack": (72, 80, 10),
        "Shoot": (72, 80, 10), "Charge": (24, 40, 10), "Hurt": (40, 48, 2),
        "Faint": (32, 40, 4),
    },
    25: {
        "Idle": (40, 56, 6), "Walk": (32, 40, 4), "Attack": (80, 80, 10),
        "Shoot": (40, 56, 11), "Charge": (40, 40, 10), "Hurt": (48, 64, 2),
        "Faint": (40, 40, 4),
    },
    26: {
        "Idle": (40, 56, 6), "Walk": (40, 48, 4), "Attack": (72, 80, 10),
        "Shoot": (40, 56, 11), "Charge": (40, 48, 10), "Hurt": (56, 64, 2),
        "Faint": (40, 48, 4),
    },
}
# Grade diferente só no desmaio shiny do Raichu.
SA = {26: {"Faint": (56, 64, 2)}}

ANIMS = ("Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint")

# Necrotério.
COLD_HI = (164, 176, 184, 255)
COLD = (104, 118, 128, 255)
COLD_LO = (78, 90, 102, 255)
COLD_DK = (52, 62, 74, 255)
# Orelha, mão e raio do Raichu: um cinza mais quente, para não sumir no corpo.
EXT_HI = (186, 184, 160, 255)
EXT = (140, 136, 112, 255)
EXT_LO = (96, 90, 72, 255)
BELLY_HI = (196, 200, 206, 255)
BELLY = (150, 156, 164, 255)
BELLY_LO = (108, 114, 124, 255)
MOLD = (48, 124, 116, 255)
FLESH = (132, 78, 84, 255)
FLESH_DK = (84, 48, 58, 255)
HOLE = (36, 20, 36, 255)
HOLE_DK = (18, 12, 24, 255)
BONE_HI = (250, 244, 226, 255)
BONE = (214, 192, 156, 255)
CHEEK = (112, 64, 148, 255)
CHEEK_HI = (160, 112, 176, 255)
EYE_HOT = (255, 72, 52, 255)
EYE = (168, 12, 20, 255)
EYE_DK = (88, 0, 12, 255)
SPARK = (190, 220, 214, 255)
INK = (0, 0, 0, 255)

# Hematoma. Osso, olho, carne e buraco não entram: ficam iguais.
SHINY = {
    "body_hi": (206, 156, 204, 255),
    "body": (150, 72, 158, 255),
    "body_lo": (110, 52, 124, 255),
    "body_dk": (72, 28, 88, 255),
    "ext_hi": (214, 184, 86, 255),
    "ext": (168, 132, 52, 255),
    "ext_lo": (112, 84, 36, 255),
    "belly_hi": (220, 204, 228, 255),
    "belly": (176, 146, 190, 255),
    "belly_lo": (124, 92, 140, 255),
    "mold": (154, 176, 64, 255),
    "cheek": (120, 28, 52, 255),
    "cheek_hi": (168, 56, 80, 255),
    "spark": (230, 200, 236, 255),
}

NORMAL = {
    "body_hi": COLD_HI, "body": COLD, "body_lo": COLD_LO, "body_dk": COLD_DK,
    "ext_hi": EXT_HI, "ext": EXT, "ext_lo": EXT_LO,
    "belly_hi": BELLY_HI, "belly": BELLY, "belly_lo": BELLY_LO,
    "mold": MOLD, "flesh": FLESH, "flesh_dk": FLESH_DK,
    "hole": HOLE, "hole_dk": HOLE_DK,
    "bone_hi": BONE_HI, "bone": BONE,
    "cheek": CHEEK, "cheek_hi": CHEEK_HI,
    "eye_hot": EYE_HOT, "eye": EYE, "eye_dk": EYE_DK,
    "spark": SPARK, "mouth": FLESH_DK, "ink": INK,
}

# Pichu e Pikachu não têm raio separado: a orelha sã usa a cor do corpo
# na versão normal e só fica dourada na shiny.
NORMAL_PIKA = dict(NORMAL)
NORMAL_PIKA["ext_hi"] = COLD_HI
NORMAL_PIKA["ext"] = COLD
NORMAL_PIKA["ext_lo"] = COLD_LO

FUR = {
    (255, 247, 0): "hi",
    (255, 255, 143): "hi",
    (223, 183, 0): "mid",
    (223, 183, 71): "mid",
    (223, 175, 103): "mid",
    (191, 119, 39): "lo",
    (167, 111, 0): "dk",
}
BODY_R = {
    (255, 175, 71): "hi",
    (223, 135, 31): "mid",
    (167, 95, 31): "lo",
    (183, 135, 39): "lo",
    (119, 63, 0): "dk",
}
EXT_R = {
    (255, 247, 0): "hi",
    (223, 183, 0): "mid",
    (167, 111, 0): "dk",
}
BELLY_C = {
    (255, 247, 159): "mid",
    (215, 191, 103): "lo",
}
# Faint shiny do Raichu usa a paleta shiny oficial. Volta para a cor normal
# antes de pintar, para o resto do código ver o mesmo desenho.
SHINY_RAICHU = {
    (255, 151, 71): (255, 175, 71),
    (223, 111, 31): (223, 135, 31),
    (135, 79, 23): (119, 63, 0),
    (167, 119, 79): (167, 95, 31),
    (223, 191, 143): (255, 247, 0),
    (183, 151, 103): (223, 183, 0),
    (183, 135, 39): (183, 135, 39),
    (215, 191, 103): (215, 191, 103),
    (255, 247, 159): (255, 247, 159),
    (255, 255, 255): (255, 255, 255),
    (0, 0, 0): (0, 0, 0),
}

RED = (215, 63, 0)
PEACH = (255, 135, 95)
WHITE = (255, 255, 255)
BLUE = (143, 223, 255)
PINK = {(255, 199, 215), (255, 143, 175)}

# (qual orelha cortar quando há duas, o que fazer quando só há uma).
# right/left = lado da imagem. never = perfil do lado são.
# always = orelha visível é a esquerda dele. if_right/if_left = só se estiver desse lado.
SIDE = {
    0: ("right", "if_right"),
    1: ("right", "if_right"),
    2: ("right", "never"),
    3: ("right", "never"),
    4: ("left", "if_left"),
    5: ("left", "always"),
    6: ("left", "always"),
    7: ("left", "if_left"),
}


def neigh4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def components(points):
    pts = set(points)
    seen = set()
    out = []
    for p in pts:
        if p in seen:
            continue
        stack = [p]
        seen.add(p)
        comp = []
        while stack:
            x, y = stack.pop()
            comp.append((x, y))
            for n in neigh4(x, y):
                if n in pts and n not in seen:
                    seen.add(n)
                    stack.append(n)
        out.append(comp)
    return out


def bbox(points):
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    return min(xs), min(ys), max(xs), max(ys)


def mean_x(points):
    return sum(p[0] for p in points) / len(points)


def dist_map(opaque, w, h):
    """Distância até o vazio. Contorno fica em 1."""
    dist = {}
    stack = []
    for y in range(h):
        for x in range(w):
            if (x, y) not in opaque:
                dist[(x, y)] = 0
                stack.append((x, y))
    i = 0
    while i < len(stack):
        x, y = stack[i]
        i += 1
        for n in neigh4(x, y):
            if n in opaque and n not in dist:
                dist[n] = dist[(x, y)] + 1
                stack.append(n)
    return dist


def local_mass(opaque, x, y):
    n = 0
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            if (x + dx, y + dy) in opaque:
                n += 1
    return n


def row_width(opaque, x, y):
    left = x
    while (left - 1, y) in opaque:
        left -= 1
    right = x
    while (right + 1, y) in opaque:
        right += 1
    return right - left + 1


def trace_ear(tip, opaque):
    """Desce da ponta enquanto a orelha continua fina. A cabeça é larga."""
    ear = {tip}
    frontier = [tip]
    while frontier:
        x, y = frontier.pop(0)
        for n in neigh4(x, y):
            if n in ear or n not in opaque:
                continue
            if len(ear) > 8 and row_width(opaque, n[0], n[1]) > 8:
                continue
            ear.add(n)
            frontier.append(n)
            if len(ear) > 48:
                return set()
    if len(ear) < 4 or max(p[1] for p in ear) - tip[1] < 2:
        return set()
    return ear


def cluster_peaks(tops):
    """Pontas da silhueta vizinhas são a mesma orelha."""
    groups = []
    for p in sorted(tops, key=lambda q: (q[1], q[0])):
        placed = False
        for g in groups:
            if any(abs(p[0] - q[0]) <= 4 and abs(p[1] - q[1]) <= 3 for q in g):
                g.append(p)
                placed = True
                break
        if not placed:
            groups.append([p])
    return groups


def find_ears(opaque, eye_pts):
    """As orelhas são os picos da silhueta acima dos olhos. A cauda fica de fora."""
    if not opaque:
        return []
    tops = [(x, y) for x, y in opaque if (x, y - 1) not in opaque]
    peaks = []
    for group in cluster_peaks(tops):
        tip = min(group, key=lambda p: (p[1], -p[0]))
        ear = trace_ear(tip, opaque)
        if len(ear) < 4 or len(ear) > 40:
            continue
        if max(p[1] for p in ear) - tip[1] < 2:
            continue
        peaks.append((tip, ear))
    if not peaks:
        return []
    if eye_pts:
        ex = sum(p[0] for p in eye_pts) / len(eye_pts)
        ey = sum(p[1] for p in eye_pts) / len(eye_pts)
        above = [p for p in peaks if p[0][1] <= ey - 2]
        peaks = above or peaks
        near = [p for p in peaks if abs(p[0][0] - ex) <= 14]
        if near:
            peaks = near
    best = min(p[0][1] for p in peaks)
    peaks = [p for p in peaks if p[0][1] <= best + 4]
    peaks.sort(key=lambda p: (p[0][1], p[0][0]))
    chosen = peaks[:2]
    chosen.sort(key=lambda p: p[0][0])
    return chosen


def choose_ear(ears, row, cx):
    if not ears:
        return None, None
    prefer, single = SIDE[row]
    if len(ears) == 1:
        only = ears[0]
        tip_x = only[0][0]
        if single == "never":
            return None, only
        if single == "if_right" and tip_x < cx:
            return None, only
        if single == "if_left" and tip_x > cx:
            return None, only
        return only, None
    damaged = max(ears, key=lambda item: item[0][0]) if prefer == "right" else min(ears, key=lambda item: item[0][0])
    intact = ears[0] if damaged is ears[-1] else ears[-1]
    return damaged, intact


def cut_ear(ear, tip, opaque):
    """Corta a metade de cima da orelha, numa linha levemente torta."""
    span = max(p[1] for p in ear) - tip[1]
    if span < 2:
        return set()
    depth = max(2, min(5, span // 2))
    cut_y = tip[1] + depth
    gone = {p for p in ear if p[1] < cut_y}
    top = [p for p in ear if p[1] == cut_y]
    if len(top) >= 3:
        # Um degrau: o lado da ponta perde mais um pixel.
        side = max(top, key=lambda p: p[0]) if tip[0] >= sum(p[0] for p in ear) / len(ear) else min(top, key=lambda p: p[0])
        gone.add(side)
    outside = opaque - ear
    remain = opaque - gone
    seen = set()
    stack = [p for p in remain if any(n in outside for n in neigh4(*p))]
    while stack:
        p = stack.pop()
        if p in seen:
            continue
        seen.add(p)
        for n in neigh4(*p):
            if n in remain and n not in seen:
                stack.append(n)
    if seen:
        gone |= ear - gone - seen
    return gone


def classify(dex, rgb):
    if rgb == (0, 0, 0):
        return "ink", None
    if rgb == WHITE:
        return "white", None
    if rgb == RED:
        return "red", None
    if rgb == PEACH:
        return "peach", None
    if rgb == BLUE:
        return "spark", None
    if rgb in PINK:
        return "mouth", None
    if dex == 26:
        if rgb in BODY_R:
            return "body", BODY_R[rgb]
        if rgb in EXT_R:
            return "ext", EXT_R[rgb]
        if rgb in BELLY_C:
            return "belly", BELLY_C[rgb]
    if rgb in FUR:
        return "fur", FUR[rgb]
    return None, None


def tier_role(prefix, tier):
    if prefix == "ext" and tier == "dk":
        tier = "lo"
    return {"hi": prefix + "_hi", "mid": prefix, "lo": prefix + "_lo", "dk": prefix + "_dk"}[tier]


def paint(frame, dex, row):
    w, h = frame.size
    src = frame.load()
    role = {}
    opaque = set()
    ink = set()
    unknown = set()
    for y in range(h):
        for x in range(w):
            r, g, b, a = src[x, y]
            if a < 128:
                continue
            kind, tier = classify(dex, (r, g, b))
            if kind is None:
                unknown.add((r, g, b))
                continue
            opaque.add((x, y))
            if kind == "ink":
                ink.add((x, y))
                role[(x, y)] = "ink"
            elif kind in ("body", "fur"):
                role[(x, y)] = tier_role("body", tier)
            elif kind == "ext":
                role[(x, y)] = tier_role("ext", tier)
            elif kind == "belly":
                role[(x, y)] = tier_role("belly", tier)
            elif kind == "white":
                role[(x, y)] = "white"
            elif kind == "red":
                role[(x, y)] = "red"
            elif kind == "peach":
                role[(x, y)] = "peach"
            elif kind == "spark":
                role[(x, y)] = "spark"
            elif kind == "mouth":
                role[(x, y)] = "mouth"
    if unknown:
        raise SystemExit(f"dex {dex} cor sem mapa {sorted(unknown)}")

    # Olho: branco pequeno. A barriga do Raichu é a mancha grande.
    white_groups = components([p for p, k in role.items() if k == "white"])
    whites = [c for c in white_groups if len(c) <= 4]
    for comp in white_groups:
        if len(comp) > 4:
            for p in comp:
                role[p] = "belly_hi"
    eye_pts = [p for c in whites for p in c]
    face_x = sum(p[0] for p in eye_pts) / len(eye_pts) if eye_pts else 0
    for x, y in eye_pts:
        role[(x, y)] = "eye_hot"
        blacks = []
        furs = []
        for n in neigh4(x, y):
            if n not in opaque:
                continue
            exposed = any(nn not in opaque for nn in neigh4(*n))
            if role.get(n) == "ink" and not exposed:
                blacks.append(n)
            elif role.get(n, "").startswith("body") or role.get(n, "").startswith("ext"):
                furs.append(n)
        if blacks:
            role[blacks[0]] = "eye"
        elif furs:
            role[min(furs, key=lambda p: abs(p[0] - face_x))] = "eye"
        below = (x, y + 1)
        if role.get(below) == "ink" and not any(nn not in opaque for nn in neigh4(*below)):
            role[below] = "eye_dk"

    # Bochechas.
    reds = [p for p, k in role.items() if k == "red"]
    cheeks = components(reds) if dex != 26 else []
    if dex == 26 and eye_pts:
        ey = sum(p[1] for p in eye_pts) / len(eye_pts)
        yellow = [p for p, k in role.items() if k.startswith("ext")]
        for comp in components(yellow):
            if not 3 <= len(comp) <= 24:
                continue
            cy = sum(p[1] for p in comp) / len(comp)
            if abs(cy - ey) <= 5:
                cheeks.append(comp)
    elif dex != 26:
        peach = [p for p, k in role.items() if k == "peach"]
        for p in peach:
            host = None
            for n in neigh4(*p):
                for comp in cheeks:
                    if n in comp:
                        host = comp
                        break
            if host is not None:
                host.append(p)
                role[p] = "red"
            else:
                role[p] = "mouth"

    cx = (min(p[0] for p in opaque) + max(p[0] for p in opaque)) / 2
    prefer, single = SIDE[row]
    if cheeks:
        if single == "never":
            damaged = None
        elif prefer == "right":
            damaged = max(cheeks, key=mean_x)
            if len(cheeks) == 1 and mean_x(damaged) < cx:
                damaged = None
        else:
            damaged = min(cheeks, key=mean_x)
            if len(cheeks) == 1 and mean_x(damaged) > cx and single != "always":
                damaged = None
        for comp in cheeks:
            if comp is damaged:
                paint_hole(comp, role, opaque)
            else:
                for p in comp:
                    if role.get(p) == "ink":
                        continue
                    role[p] = "cheek_hi" if (p[0] + p[1]) % 2 == 0 else "cheek"

    # Orelhas.
    ears = find_ears(opaque, eye_pts)
    damaged, intact = choose_ear(ears, row, cx)
    if intact is not None and dex != 26:
        tip, ear = intact
        for p in ear:
            if role.get(p, "").startswith("body"):
                tier = {"body_hi": "hi", "body": "mid", "body_lo": "lo", "body_dk": "dk"}[role[p]]
                role[p] = tier_role("ext", tier)
    if damaged is not None:
        tip, ear = damaged
        gone = cut_ear(ear, tip, opaque)
        for p in gone:
            opaque.discard(p)
            ink.discard(p)
            role.pop(p, None)
        stump(ear, gone, tip, role, opaque)

    # Ferida no tronco, do lado esquerdo dele. Some se o pixel não for pelo.
    if eye_pts and row not in (4, 5):
        ey = int(sum(p[1] for p in eye_pts) / len(eye_pts))
        shift = 2 if prefer == "right" else -2
        pit = (int(cx + shift), ey + 7)
        place_wound(pit, role, opaque)

    # Uma presa, só de frente, debaixo da boca que já existe.
    if row == 0 and len(cheeks) >= 2:
        xs = [p[0] for c in cheeks for p in c]
        mouth_x = (min(xs) + max(xs)) // 2
        ys = [p[1] for c in cheeks for p in c]
        my = min(ys)
        for y in range(my, my + 4):
            if role.get((mouth_x, y)) == "ink" and role.get((mouth_x, y + 1), "").startswith("body"):
                role[(mouth_x, y + 1)] = "bone_hi"
                break

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    pix = out.load()
    table = NORMAL_PIKA if dex != 26 else NORMAL
    for (x, y), kind in role.items():
        pix[x, y] = table[kind]
    seal(pix, w, h, role)
    return out, role


def paint_hole(comp, role, opaque):
    pts = [p for p in comp if role.get(p) != "ink" and p in opaque]
    if not pts:
        return
    pts.sort(key=lambda p: (p[1], p[0]))
    bone_i = len(pts) // 2
    for i, p in enumerate(pts):
        if i == bone_i:
            role[p] = "bone_hi"
        elif i == bone_i + 1 and len(pts) > 3:
            role[p] = "bone"
        elif i % 2 == 0:
            role[p] = "hole_dk"
        else:
            role[p] = "hole"


def stump(ear, gone, tip, role, opaque):
    if not gone:
        return
    edge = []
    for p in gone:
        for n in neigh4(*p):
            if n in opaque and n in ear and n not in gone:
                edge.append(n)
    if not edge:
        return
    # O pixel do corte mais perto da ponta vira osso, se estiver fechado
    # por vizinhos. O resto que encosta no vazio vira contorno.
    edge = list(dict.fromkeys(edge))
    edge.sort(key=lambda p: abs(p[0] - tip[0]) + abs(p[1] - tip[1]))
    closed = []
    for p in edge:
        if any(n not in opaque for n in neigh4(*p)):
            role[p] = "ink"
        else:
            closed.append(p)
    if closed:
        role[closed[0]] = "bone_hi"
        for p in closed[1:]:
            role[p] = "flesh"
        return
    # Sem miolo no corte: o osso entra um pixel para dentro.
    for p in edge:
        for n in neigh4(*p):
            kind = role.get(n, "")
            if n in opaque and (kind.startswith("body") or kind.startswith("ext")):
                if any(nn not in opaque for nn in neigh4(*n)):
                    continue
                role[n] = "bone_hi"
                return


def place_wound(origin, role, opaque):
    x, y = origin
    spots = [(x, y), (x, y + 1), (x - 3, y + 4)]
    kinds = ["hole_dk", "bone_hi", "mold"]
    for (px, py), kind in zip(spots, kinds):
        if role.get((px, py), "").startswith("body") or role.get((px, py), "").startswith("ext"):
            # Não pinta em cima de contorno nem de um pixel da borda.
            if any(n not in opaque for n in neigh4(px, py)):
                continue
            role[(px, py)] = kind


def seal(pix, w, h, role):
    """Cor encostada no vazio vira contorno. Osso no vazio também."""
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a < 128 or (r, g, b) == (0, 0, 0):
                continue
            if any(not (0 <= nx < w and 0 <= ny < h and pix[nx, ny][3] >= 128) for nx, ny in neigh4(x, y)):
                pix[x, y] = INK
                role[(x, y)] = "ink"


def recolor(im, role, table):
    out = im.copy()
    pix = out.load()
    for (x, y), kind in role.items():
        if kind in table:
            pix[x, y] = table[kind]
        elif kind in NORMAL:
            pix[x, y] = NORMAL[kind]
    return out


def normalize_raichu_shiny(frame):
    pix = frame.load()
    w, h = frame.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a < 128:
                continue
            got = SHINY_RAICHU.get((r, g, b))
            if got is None:
                raise SystemExit(f"Faint shiny do Raichu sem mapa {(r, g, b)} em ({x},{y})")
            pix[x, y] = (*got, 255)


def to_paletted(im):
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


def load_sheet(dex, anim, shiny_geom=False):
    if shiny_geom:
        path = ROOT / "assets" / "pokemon" / str(dex) / "s" / f"{anim}.png"
    else:
        path = ROOT / "assets" / "pokemon" / str(dex) / f"{anim}.png"
    return Image.open(path).convert("RGBA")


def build_sheet(dex, anim, shiny_geom=False):
    if shiny_geom:
        w, h, n = SA[dex][anim]
    else:
        w, h, n = SHEETS[dex][anim]
    src = load_sheet(dex, anim, shiny_geom)
    if src.size != (w * n, h * 8):
        raise SystemExit(f"{dex} {anim} shiny={shiny_geom} {src.size} != {(w * n, h * 8)}")
    normal = Image.new("RGBA", src.size, (0, 0, 0, 0))
    shiny = Image.new("RGBA", src.size, (0, 0, 0, 0))
    for row in range(8):
        for col in range(n):
            fr = src.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
            if shiny_geom:
                normalize_raichu_shiny(fr)
            painted, roles = paint(fr, dex, row)
            normal.paste(painted, (col * w, row * h))
            shiny.paste(recolor(painted, roles, SHINY), (col * w, row * h))
    return normal, shiny


def save_pair(dex, anim):
    normal, shiny = build_sheet(dex, anim, False)
    dest = ROOT / "assets" / "pokemon" / str(dex) / "halloween"
    dest_s = dest / "s"
    dest_s.mkdir(parents=True, exist_ok=True)
    to_paletted(normal).save(dest / f"{anim}.png", optimize=True)
    if dex == 26 and anim == "Faint":
        _, shiny = build_sheet(dex, anim, True)
    to_paletted(shiny).save(dest_s / f"{anim}.png", optimize=True)
    w, h, n = SHEETS[dex][anim]
    got = Image.open(dest / f"{anim}.png")
    if got.size != (w * n, h * 8):
        raise SystemExit(f"gravou {dex} {anim} {got.size}")
    if dex == 26 and anim == "Faint":
        sw, sh, sn = SA[dex][anim]
        sg = Image.open(dest_s / f"{anim}.png")
        if sg.size != (sw * sn, sh * 8):
            raise SystemExit(f"shiny faint {sg.size}")
    print(f"{dex} {anim}")


def preview():
    """Oito direções do Idle, quadro 0, normal e shiny."""
    OUT.mkdir(parents=True, exist_ok=True)
    scale = 4
    for dex, name in ((172, "pichu"), (25, "pikachu"), (26, "raichu")):
        w, h, _n = SHEETS[dex]["Idle"]
        normal, shiny = build_sheet(dex, "Idle", False)
        sheet = Image.new("RGBA", (w * scale * 2 + 12, (h * scale + 6) * 8), (48, 42, 52, 255))
        draw = ImageDraw.Draw(sheet)
        for row in range(8):
            y = row * (h * scale + 6)
            for i, im in enumerate((normal, shiny)):
                fr = im.crop((0, row * h, w, (row + 1) * h))
                z = fr.resize((w * scale, h * scale), Image.NEAREST)
                sheet.paste(z, (i * (w * scale + 8), y), z)
            draw.text((2, y), str(row), fill=(236, 224, 206, 255))
        path = OUT / f"{name}-halloween-idle-dirs.png"
        sheet.save(path)
        print(path)


def main():
    import sys
    if "--preview" in sys.argv:
        preview()
        return
    for dex in (172, 25, 26):
        for anim in ANIMS:
            save_pair(dex, anim)
    preview()


if __name__ == "__main__":
    main()
