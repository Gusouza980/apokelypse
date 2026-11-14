#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Atualiza js/data/dev-sprite-lab.js a partir de tools/out/custom-sprite-preview/meta.json."""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
META = ROOT / "tools/out/custom-sprite-preview/meta.json"
OUT = ROOT / "js/data/dev-sprite-lab.js"
ASSETS = ROOT / "assets/pokemon/9999"
SRC_DIR = ROOT / "tools/out/custom-sprite-preview"
SHINY_SRC = ROOT / "assets/pokemon/389/mega/s"


def main() -> None:
    meta = json.loads(META.read_text(encoding="utf-8"))
    pack: dict = {"s": 2, "a": {}}
    shadow = (meta.get("shadowSize") or "large").lower()
    pack["s"] = {"small": 0, "medium": 1, "large": 2}.get(shadow, 2)
    if SHINY_SRC.is_dir() and any(SHINY_SRC.glob("*.png")):
        pack["sh"] = 1
    for name, a in meta["animations"].items():
        pack["a"][name] = {
            "w": a["w"],
            "h": a["h"],
            "n": a["n"],
            "r": 8,
            "d": a["d"],
            "ax": a["ax"],
            "ay": a["ay"],
        }
    pack_js = json.dumps(pack, separators=(",", ":"))
    src = OUT.read_text(encoding="utf-8")
    src, n = re.subn(
        r"const PACK = \{.*?\};",
        f"const PACK = {pack_js};",
        src,
        count=1,
        flags=re.S,
    )
    if n != 1:
        raise SystemExit("PACK block not found in dev-sprite-lab.js")
    OUT.write_text(src, encoding="utf-8")
    ASSETS.mkdir(parents=True, exist_ok=True)
    for a in meta["animations"].values():
        fn = a.get("file") or "Idle.png"
        shutil.copy2(SRC_DIR / fn, ASSETS / fn)
    if pack.get("sh") and SHINY_SRC.is_dir():
        dest_s = ASSETS / "s"
        dest_s.mkdir(parents=True, exist_ok=True)
        for png in SHINY_SRC.glob("*.png"):
            shutil.copy2(png, dest_s / png.name)
    print("Updated", OUT, "and copied PNGs to", ASSETS)


if __name__ == "__main__":
    main()
