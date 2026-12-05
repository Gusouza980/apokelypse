#!/usr/bin/env python3
"""Skin natalina "Floco de Neve" do Celebi (dex 251).

Gera as 7 animações (Idle, Walk, Attack, Shoot, Charge, Hurt, Faint), normal e
shiny, com a mesma geometria das folhas originais (G.SPRITE_META[251]; "hv": 1
só diz ao jogo que o Celebi flutua, não muda a folha). O quadro 0 do Idle de
frente é o aprovado em tools/natal_ideias_sprite.py (build_celebi, ideia
"floco-de-neve"); aqui a mesma receita vale para todos os quadros.

  python3 tools/natal_celebi_floco_sprite.py            # gera em tools/out/natal-celebi-floco/ (+ s/)
  python3 tools/natal_celebi_floco_sprite.py --apply    # + grava em assets/pokemon/251/floco-de-neve/ (+ s/)
  python3 tools/natal_celebi_floco_sprite.py --check    # + conferências e folhas ampliadas em .../_check/

Shiny: como no Pão de Mel, a shiny da skin sai com a MESMA arte da normal (as
faíscas de shiny do jogo vão por cima). A shiny original do Celebi não é troca
1:1 (o azul claro e o azul escuro viram duas cores cada), mas a skin recolore
todos esses papéis, então não faz diferença.

Receita (por papel de cor, sem âncora à mão)
--------------------------------------------
* Verdes do corpo -> azul-cristal (#2c5cb0 / #5c9ce4 / #a8d4f8 / #e8f6ff).
* Azul claro/médio fora do olho (pontas das antenas, sombra das asas) ->
  geada (#d8f0ff / #a0d0f8); branco das asas fica branco.
* Olho = cela pequena (até 20 px) fechada pelo contorno e com o azul-escuro
  (87,103,183) dentro: os azuis dela -> violeta (#2c1c64 / #8c6ce0 / #3c2c8c);
  o brilho branco fica. O mesmo azul-escuro nas asas (de costas e de perfil)
  fica numa cela grande e vira geada como o resto da asa.
* Boca aberta do Hurt (vermelho) -> violeta escuro, como o olho.
* Floco da testa (5x5, azul-escuro com centro branco), só de frente e nas
  diagonais de frente (linhas 0, 1, 7) e só com os dois olhos à vista: centro
  entre os centros dos dois olhos, 4 px acima do topo do olho maior. Tem de cair inteiro em pixel
  verde do corpo (nunca no contorno, no olho nem fora): procura o lugar mais
  perto do centro, primeiro o 5x5 (até 1 px de folga), depois o floco pequeno
  (cruz 3x3, até 2 px); se nem esse cabe, o quadro fica sem floco.
* Efeitos soltos (riscos do Hurt etc.) ficam com a cor original.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEX = 251
SKIN_ID = "floco-de-neve"
OUT = ROOT / "tools" / "out" / "natal-celebi-floco"
CHECK = OUT / "_check"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]
# G.SPRITE_META[251].a: w, h, n
META = {"Idle": (24, 56, 6), "Walk": (24, 48, 8), "Attack": (72, 80, 16), "Shoot": (40, 64, 13),
        "Charge": (24, 48, 10), "Hurt": (48, 72, 2), "Faint": (32, 48, 4)}
FRONT = {0, 1, 7}

K = (0, 0, 0)
WHITE = (255, 255, 255)


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# Papéis do Celebi
C_B, C_C, C_E, C_G = (39, 135, 0), (95, 183, 39), (159, 207, 111), (215, 239, 167)
C_D, C_F, C_H = (135, 159, 255), (183, 207, 255), (87, 103, 183)
MOUTH = {(159, 0, 0): rgb("#2c1c64"), (215, 63, 0): rgb("#3c2c8c")}
GREENS = {C_B: rgb("#2c5cb0"), C_C: rgb("#5c9ce4"), C_E: rgb("#a8d4f8"), C_G: rgb("#e8f6ff")}
FROST = {C_F: rgb("#d8f0ff"), C_D: rgb("#a0d0f8"), C_H: rgb("#5c9ce4")}
EYE = {C_D: rgb("#3c2c8c"), C_F: rgb("#8c6ce0"), C_H: rgb("#2c1c64")}
FLAKE = rgb("#2c5cb0")
EYE_MAX = 20

# Floco 5x5 do aprovado (centro branco) e o pequeno (cruz 3x3, centro branco).
BIG = [(-2, -2), (0, -2), (2, -2), (-1, -1), (0, -1), (1, -1),
       (-2, 0), (-1, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (-2, 2), (0, 2), (2, 2)]
SMALL = [(0, -1), (-1, 0), (1, 0), (0, 1)]


def N4(x, y):
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def N8(x, y):
    return [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]


def components(pts, nb=N8):
    pts = set(pts)
    seen, comps = set(), []
    for p in pts:
        if p in seen:
            continue
        comp, st = {p}, [p]
        seen.add(p)
        while st:
            q0 = st.pop()
            for q in nb(*q0):
                if q in pts and q not in seen:
                    seen.add(q)
                    comp.add(q)
                    st.append(q)
        comps.append(comp)
    comps.sort(key=len, reverse=True)
    return comps


def paint(pm, body, r, stats):
    out = dict(pm)
    # olho = "cela" pequena (até EYE_MAX px) fechada pelo contorno preto e com o
    # azul-escuro dentro; o mesmo azul-escuro nas asas fica numa cela grande
    eye = set()
    for cell in components([p for p in body if pm[p] != K], nb=lambda x, y: N4(x, y)):
        if len(cell) <= EYE_MAX and any(pm[p] == C_H for p in cell):
            eye |= {p for p in cell if pm[p] in EYE}
    for p in body:
        c = pm[p]
        if p in eye:
            out[p] = EYE[c]
        elif c in GREENS:
            out[p] = GREENS[c]
        elif c in FROST:
            out[p] = FROST[c]
        elif c in MOUTH:
            out[p] = MOUTH[c]
    # floco da testa
    if r in FRONT:
        eyes = components(eye)
        if len(eyes) >= 2:
            # centro: entre os centros dos dois olhos; altura: 4 px acima do
            # topo do olho maior (de frente os dois são iguais; na diagonal o
            # de longe aparece pela metade)
            ctr = [sum(x for x, _ in e) / len(e) for e in eyes[:2]]
            cx = int((ctr[0] + ctr[1]) / 2 + 0.5)
            cy = min(y for _, y in eyes[0]) - 4
            # procura o lugar mais perto do centro onde o floco cabe inteiro no
            # verde da testa: primeiro o grande (até 1 px acima/abaixo, como no
            # sobe-e-desce do Idle), depois o pequeno (até 2 px para os lados,
            # nas diagonais a testa fica de um lado do olho)
            tries = [(BIG, "grande", dx, dy) for dy in (0, 1, -1) for dx in (0, -1, 1)]
            tries += [(SMALL, "pequeno", dx, dy) for dy in (0, 1, -1, 2)
                      for dx in (0, -1, 1, -2, 2)]
            for shape, name, dx0, dy0 in tries:
                x0, y0 = cx + dx0, cy + dy0
                cells = [(x0 + dx, y0 + dy) for dx, dy in shape] + [(x0, y0)]
                if all(q in body and pm[q] in GREENS for q in cells):
                    for q in cells:
                        out[q] = FLAKE
                    out[(x0, y0)] = WHITE
                    stats[name] = stats.get(name, 0) + 1
                    break
            else:
                stats["sem lugar"] = stats.get("sem lugar", 0) + 1
        else:
            stats["sem os 2 olhos"] = stats.get("sem os 2 olhos", 0) + 1
    return out


def frame_pm(sheet, w, h, r, c):
    fr = sheet.crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
    px = fr.load()
    return {(x, y): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3] >= 128}


def build():
    sheets, stats = {}, {}
    for anim in ANIMS:
        w, h, n = META[anim]
        src = Image.open(ROOT / "assets" / "pokemon" / str(DEX) / f"{anim}.png").convert("RGBA")
        assert src.size == (w * n, h * 8), (anim, src.size)
        sheet = Image.new("RGBA", src.size, (0, 0, 0, 0))
        px = sheet.load()
        st = stats.setdefault(anim, {})
        for r in range(8):
            for c in range(n):
                pm = frame_pm(src, w, h, r, c)
                if not pm:
                    continue
                body = components(pm)[0]
                out = paint(pm, body, r, st)
                for (x, y), col in out.items():
                    px[c * w + x, r * h + y] = (*col, 255)
        sheets[anim] = sheet
    return sheets, stats


def save_png(im, path):
    cols = []
    for p in im.getdata():
        if p[3] >= 128 and p[:3] not in cols:
            cols.append(p[:3])
    assert len(cols) < 255
    out = Image.new("P", im.size, 0)
    flat = [0, 0, 0]
    for c in cols:
        flat += list(c)
    out.putpalette(flat + [0] * (768 - len(flat)))
    idx = {c: i + 1 for i, c in enumerate(cols)}
    out.putdata([idx[p[:3]] if p[3] >= 128 else 0 for p in im.getdata()])
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path, optimize=True, transparency=0)


def check(sheets, stats):
    sys.path.insert(0, str(ROOT / "tools"))
    import natal_ideias_sprite as ideias
    appr = {i[0]: i[4] for i in ideias.build_celebi()}["floco-de-neve"]
    w, h, _ = META["Idle"]
    same = list(appr.convert("RGBA").getdata()) == list(sheets["Idle"].crop((0, 0, w, h)).getdata())
    print(f"quadro 0 igual ao aprovado: {same}")
    CHECK.mkdir(parents=True, exist_ok=True)
    for anim in ANIMS:
        orig = Image.open(ROOT / "assets" / "pokemon" / str(DEX) / f"{anim}.png").convert("RGBA")
        sk = sheets[anim]
        po, ps = orig.load(), sk.load()
        W, H = sk.size

        def gaps(p):
            g = set()
            for y in range(H):
                for x in range(W):
                    if p[x, y][3] and p[x, y][:3] != K:
                        for nx, ny in N4(x, y):
                            if not (0 <= nx < W and 0 <= ny < H) or p[nx, ny][3] == 0:
                                g.add((x, y))
                                break
            return g
        new_gaps = gaps(ps) - gaps(po)
        left = {}
        for y in range(H):
            for x in range(W):
                if ps[x, y][3] and ps[x, y][:3] == po[x, y][:3] and ps[x, y][:3] not in (K, WHITE):
                    left[ps[x, y][:3]] = left.get(ps[x, y][:3], 0) + 1
        print(f"  {anim}: bordas novas sem contorno {len(new_gaps)}; cores originais que ficaram {left}; "
              f"floco (linhas 0,1,7): {stats[anim]}")
        Z = 4
        bg = Image.new("RGBA", ((W * 2 + 8) * Z, H * Z), (70, 90, 120, 255))
        bg.alpha_composite(orig.resize((W * Z, H * Z), Image.NEAREST), (0, 0))
        bg.alpha_composite(sk.resize((W * Z, H * Z), Image.NEAREST), ((W + 8) * Z, 0))
        bg.save(CHECK / f"{anim}.png")


def main():
    args = sys.argv[1:]
    sheets, stats = build()
    for anim, im in sheets.items():
        save_png(im, OUT / f"{anim}.png")
        save_png(im, OUT / "s" / f"{anim}.png")
    if "--check" in args:
        check(sheets, stats)
    if "--apply" in args:
        dst = ROOT / "assets" / "pokemon" / str(DEX) / SKIN_ID
        for anim, im in sheets.items():
            save_png(im, dst / f"{anim}.png")
            save_png(im, dst / "s" / f"{anim}.png")
        print("gravado em", dst.relative_to(ROOT))
    print("ok ->", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
