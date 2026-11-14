#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Atualiza js/data/dev-sprite-lab.js e assets/pokemon/9999/ a partir de um mega fan.

    python tools/sync_dev_sprite_lab.py
    python tools/sync_dev_sprite_lab.py --dex 887

Lê tools/mega_fan_packs.json, copia PNGs de assets/pokemon/{dex}/mega/ (+ s/) e
grava o PACK em js/data/dev-sprite-lab.js (CLONE = mesmo dex).
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FAN_PACKS = ROOT / "tools/mega_fan_packs.json"
OUT = ROOT / "js/data/dev-sprite-lab.js"
ASSETS = ROOT / "assets/pokemon/9999"
ANIMS = ["Idle", "Walk", "Attack", "Shoot", "Charge", "Hurt", "Faint"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dex", type=int, default=887, help="Dex da forma mega fan (default: 887 Dragapult)")
    args = ap.parse_args()
    dex = args.dex

    fan = json.loads(FAN_PACKS.read_text(encoding="utf-8"))
    key = str(dex)
    if key not in fan:
        raise SystemExit(f"dex {dex} not in {FAN_PACKS}")
    pack = fan[key]

    src_dir = ROOT / f"assets/pokemon/{dex}/mega"
    shiny_src = src_dir / "s"
    if not src_dir.is_dir():
        raise SystemExit(f"missing {src_dir}")

    pack_js = json.dumps(pack, separators=(",", ":"))
    src = OUT.read_text(encoding="utf-8")
    src, n1 = re.subn(
        r"const CLONE = \d+;",
        f"const CLONE = {dex};",
        src,
        count=1,
    )
    src, n2 = re.subn(
        r"const PACK = \{.*?\};",
        f"const PACK = {pack_js};",
        src,
        count=1,
        flags=re.S,
    )
    if n1 != 1 or n2 != 1:
        raise SystemExit("CLONE or PACK block not found in dev-sprite-lab.js")
    OUT.write_text(src, encoding="utf-8")

    ASSETS.mkdir(parents=True, exist_ok=True)
    for name in ANIMS:
        fn = f"{name}.png"
        if not (src_dir / fn).is_file():
            raise SystemExit(f"missing {src_dir / fn}")
        shutil.copy2(src_dir / fn, ASSETS / fn)
    if pack.get("sh") and shiny_src.is_dir():
        dest_s = ASSETS / "s"
        dest_s.mkdir(parents=True, exist_ok=True)
        for name in ANIMS:
            fn = f"{name}.png"
            p = shiny_src / fn
            if p.is_file():
                shutil.copy2(p, dest_s / fn)

    print(f"Lab dex 9999 <= mega fan {dex} ({src_dir})")
    print("Updated", OUT)


if __name__ == "__main__":
    main()