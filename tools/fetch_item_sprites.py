#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Baixa sprites de itens do repositório PokeAPI/sprites para assets/items/
e gera js/data/mega-stone-items.js (dex mega -> slug).

Uso:
    python tools/fetch_item_sprites.py
    python tools/fetch_item_sprites.py --extra choice-band leftovers

Fonte: https://github.com/PokeAPI/sprites (sprites/items)
"""
import argparse
import json
import os
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'assets', 'items')
OUT_META = os.path.join(ROOT, 'js', 'data', 'mega-stone-items.js')
REMOTE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/{slug}.png'

# Mesmo catálogo que js/data/mega.js (dex forma mega, sufixo X/Y quando há duas pedras)
MEGA_ITEMS = [
    (6, 'charizardite-x'),
    (65, 'alakazite'),
    (80, 'slowbronite'),
    (94, 'gengarite'),
    (115, 'kangaskhanite'),
    (142, 'aerodactylite'),
    (150, 'mewtwonite-y'),
    (160, 'feraligite'),  # fan: PNG local em assets/items/feraligite.png
    (208, 'steelixite'),
    (229, 'houndoominite'),
    (248, 'tyranitarite'),
    (282, 'gardevoirite'),
    (302, 'sablenite'),
    (303, 'mawilite'),
    (308, 'medichamite'),
    (310, 'manectite'),
    (319, 'sharpedonite'),
    (323, 'cameruptite'),
    (334, 'altarianite'),
    (354, 'banettite'),
    (359, 'absolite'),
    (362, 'glalitite'),
    (380, 'latiasite'),
    (381, 'latiosite'),
    (249, 'lugianite'),  # fan: PNG local
    (384, 'meteorite'),  # Rayquaza não usa megapedra; ícone temático oficial
    (389, 'torterrite'),  # fan: PNG local
    (429, 'mismagiusite'),  # fan: PNG local
    (477, 'dusknoirite'),  # fan: PNG local
    (487, 'giratinaite'),  # fan: PNG local
    (887, 'dragapultite'),  # fan: PNG local
    (428, 'lopunnite'),
    (448, 'lucarionite'),
    (475, 'galladite'),
    (719, 'diancite'),
]

# Slugs sem espelho na PokeAPI — não tentar download remoto
FAN_ITEM_SLUGS = {'feraligite', 'torterrite', 'mismagiusite', 'dusknoirite', 'dragapultite', 'giratinaite', 'lugianite'}


def fetch(url, retries=4):
    last = None
    for _ in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'pokesurvivor-fetch/1.0'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            last = e
    raise last


def save_png(slug, data):
    path = os.path.join(OUT_DIR, slug + '.png')
    with open(path, 'wb') as f:
        f.write(data)
    return path


def write_mega_meta(mapping):
    lines = [
        '/* ============ mega-stone-items.js — GENERADO, no editar a mano ============',
        ' * tools/fetch_item_sprites.py — slugs PokeAPI/sprites/items',
        ' */',
        'G.MEGA_STONE_ITEM = ' + json.dumps(mapping, indent=2, sort_keys=True) + ';',
        '',
    ]
    with open(OUT_META, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--extra', nargs='*', default=[], help='Outros slugs PokeAPI para baixar')
    args = ap.parse_args()

    os.makedirs(OUT_DIR, exist_ok=True)
    slugs = {slug for _, slug in MEGA_ITEMS}
    slugs.update(args.extra)

    mapping = {str(dex): slug for dex, slug in MEGA_ITEMS}
    write_mega_meta(mapping)

    ok, fail = [], []
    for slug in sorted(slugs):
        if slug in FAN_ITEM_SLUGS:
            local = os.path.join(OUT_DIR, slug + '.png')
            if os.path.isfile(local):
                ok.append(slug)
                print('ok (local)', slug)
            else:
                fail.append((slug, 'missing local fan PNG'))
                print('FAIL (local)', slug)
            continue
        url = REMOTE.format(slug=slug)
        try:
            data = fetch(url)
            if len(data) < 50:
                fail.append((slug, 'too small'))
                continue
            save_png(slug, data)
            ok.append(slug)
            print('ok', slug)
        except Exception as e:
            fail.append((slug, str(e)))
            print('FAIL', slug, e)

    print(f'\n{len(ok)} ok, {len(fail)} fail -> {OUT_DIR}')
    if fail:
        for slug, err in fail:
            print('  ', slug, err)
        raise SystemExit(1)


if __name__ == '__main__':
    main()
