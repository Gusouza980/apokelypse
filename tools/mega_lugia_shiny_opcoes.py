#!/usr/bin/env python3
"""Shiny do Mega Lugia: recolore só a paleta das folhas em outputs/mega-lugia/.

  python3 tools/mega_lugia_shiny_opcoes.py            # prévia das opções em tools/out/
  python3 tools/mega_lugia_shiny_opcoes.py --opt ouro # grava outputs/mega-lugia/s/

O desenho fica igual (mesma grade, mesma âncora); só muda a cor da paleta.
"""
from __future__ import annotations
import argparse, colorsys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "outputs" / "mega-lugia"
OUT = ROOT / "tools" / "out"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]

# grupo -> (matiz alvo em graus, mult. saturação, soma saturação, mult. brilho)
OPTS = {
    "ouro":    dict(fur=(42, 2.4, .04, 1.0), spike=(355, 1.0, .25, 1.0), cyan=(28, 1.0, 0, 1.0), orb=(48, 1.0, 0, 1.05)),
    "noturno": dict(fur=(255, 1.6, .05, .52), spike=(300, 1.0, .1, .78), cyan=(320, 1.0, 0, 1.0), orb=(0, 1.1, 0, 1.0)),
    "rubi":    dict(fur=(345, 2.6, .03, 1.0), spike=(335, 1.0, .1, .85), cyan=(45, 1.0, 0, 1.0), orb=(190, 1.0, 0, 1.0)),
}

def group(h, s, v):
    d = h * 360
    if s > .25 and 150 <= d <= 205: return "cyan"
    if s > .2 and 250 <= d <= 305: return "orb"
    if s > .2 and (d < 35 or d > 330): return None      # boca/língua: não mexe
    if 205 <= d <= 265 and v < .62 and s > .25: return "spike"
    return "fur"

def recolor(rgb, opt):
    r, g, b = [c / 255 for c in rgb]
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    gr = group(h, s, v)
    if gr is None: return rgb
    th, sm, sa, vm = OPTS[opt][gr]
    s2 = min(1, s * sm + sa); v2 = min(1, v * vm)
    r2, g2, b2 = colorsys.hsv_to_rgb(th / 360, s2, v2)
    return tuple(int(round(c * 255)) for c in (r2, g2, b2))

def apply(name, opt, dest):
    im = Image.open(SRC / f"{name}.png"); pal = im.getpalette()
    new = list(pal)
    for i in range(2, 256):
        if i * 3 + 2 >= len(pal): break
        new[i*3:i*3+3] = recolor(tuple(pal[i*3:i*3+3]), opt)
    out = im.copy(); out.putpalette(new)
    out.save(dest, transparency=0)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--opt", choices=list(OPTS))
    a = ap.parse_args()
    if a.opt:
        d = SRC / "s"; d.mkdir(exist_ok=True)
        for n in ANIMS: apply(n, a.opt, d / f"{n}.png")
        print("gravado", d); return
    OUT.mkdir(parents=True, exist_ok=True)
    import json
    meta = json.loads((SRC / "meta.json").read_text())["anims"]["Idle"]
    w, h = meta["w"], meta["h"]
    tmp = OUT / "_lugia_tmp.png"
    cols = [("original", None)] + [(k, k) for k in OPTS]
    sheet = Image.new("RGBA", (len(cols) * w * 2 * 2, h * 2 * 2), (70, 90, 70, 255))
    for ci, (lab, opt) in enumerate(cols):
        if opt: apply("Idle", opt, tmp); im = Image.open(tmp)
        else: im = Image.open(SRC / "Idle.png")
        im = im.convert("RGBA")
        for k, row in enumerate((0, 6)):
            fr = im.crop((0, row * h, w, (row + 1) * h)).resize((w * 2, h * 2), Image.NEAREST)
            sheet.alpha_composite(fr, ((ci * 2 + k) * w * 2, 0))
    tmp.unlink(); sheet.convert("RGB").save(OUT / "mega-lugia-shiny-opcoes.png")
    print("prévia:", OUT / "mega-lugia-shiny-opcoes.png", [c[0] for c in cols])

main()
