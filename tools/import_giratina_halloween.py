#!/usr/bin/env python3
"""Copia as folhas de Halloween do Giratina (Downloads) para assets/ e valida a grade."""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DST = ROOT / "assets/pokemon/487/halloween"
SRC_NAMES = {
    "Idle": "Idle (2).png",
    "Walk": "Walk (3).png",
    "Attack": "Attack (2).png",
    "Shoot": "Shoot (2).png",
    "Charge": "Charge (2).png",
    "Hurt": "Hurt (2).png",
    "Faint": "Faint (2).png",
}
PACK = {
    "Idle": {"w": 146, "h": 100, "n": 8},
    "Walk": {"w": 146, "h": 96, "n": 8},
    "Attack": {"w": 216, "h": 126, "n": 12},
    "Shoot": {"w": 164, "h": 116, "n": 11},
    "Charge": {"w": 150, "h": 98, "n": 10},
    "Hurt": {"w": 156, "h": 104, "n": 2},
    "Faint": {"w": 174, "h": 108, "n": 6},
}


def main():
    dl = Path.home() / "Downloads"
    DST.mkdir(parents=True, exist_ok=True)
    ok = True
    for anim, geom in PACK.items():
        src = dl / SRC_NAMES[anim]
        if not src.is_file():
            print(f"FALTA {src}")
            ok = False
            continue
        im = Image.open(src)
        ew, eh = geom["w"] * geom["n"], geom["h"] * 8
        if im.size != (ew, eh):
            print(f"{anim}: esperado {ew}x{eh}, veio {im.size[0]}x{im.size[1]}")
            ok = False
        dst = DST / f"{anim}.png"
        if not dst.exists() or dst.read_bytes() != src.read_bytes():
            dst.write_bytes(src.read_bytes())
    if not ok:
        sys.exit(1)
    print(f"ok: 7 folhas em {DST}")


if __name__ == "__main__":
    main()