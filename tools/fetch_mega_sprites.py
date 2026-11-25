#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Baixa as formas mega oficiais com sprite jogável no SpriteCollab
(Idle + Walk + Attack) para assets/pokemon/{dex}/mega/ e gera
js/data/mega-sprites.js.

    python tools/fetch_mega_sprites.py

Funções de parse/download copiadas de tools/fetch_sprites.py.

Fonte: https://github.com/PMDCollab/SpriteCollab  (CC BY-NC 4.0)
"""
import io
import json
import os
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

RAW = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master'
BASE = RAW + '/sprite'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ASSETS = os.path.join(ROOT, 'assets', 'pokemon')
OUT_META = os.path.join(ROOT, 'js', 'data', 'mega-sprites.js')
CACHE = os.path.join(ROOT, 'tools', 'cache', 'mega')

# out_dex (pasta assets), dex SpriteCollab, subpasta, sufixo de nome (só referência)
MEGA = [
    (6, 6, '0001', 'X'),
    (65, 65, '0001', ''),
    (80, 80, '0002', ''),
    (94, 94, '0001', ''),
    (115, 115, '0001', ''),
    (142, 142, '0001', ''),
    (150, 150, '0002', 'Y'),
    (208, 208, '0001', ''),
    (229, 229, '0001', ''),
    (248, 248, '0001', ''),
    (282, 282, '0001', ''),
    (302, 302, '0001', ''),
    (303, 303, '0001', ''),
    (308, 308, '0001', ''),
    (310, 310, '0001', ''),
    (319, 319, '0001', ''),
    (323, 323, '0001', ''),
    (334, 334, '0001', ''),
    (354, 354, '0001', ''),
    (359, 359, '0001', ''),
    (362, 362, '0001', ''),
    (380, 380, '0001', ''),
    (381, 381, '0001', ''),
    (384, 384, '0001', ''),
    (428, 428, '0001', ''),
    (448, 448, '0001', ''),
    (475, 475, '0001', ''),
    (719, 719, '0001', ''),
]

# Megas fan (não SpriteCollab): pack em tools/mega_fan_packs.json, PNGs em assets/pokemon/{dex}/mega/ (ex. 477 Dusknoir).
FAN_PACKS_PATH = os.path.join(ROOT, 'tools', 'mega_fan_packs.json')

WANT = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint']
FALLBACK = {
    'Idle': ['Walk'],
    'Walk': ['Idle'],
    'Attack': ['Strike', 'Swing', 'Shoot', 'Idle'],
    'Shoot': ['Attack', 'Strike', 'Idle'],
    'Charge': ['DeepBreath', 'Idle'],
    'Hurt': ['Cringe', 'Idle'],
    'Faint': ['Hurt', 'Idle'],
}
REQUIRED = {'Idle', 'Walk', 'Attack'}


def fetch(url, retries=4):
    last = None
    for _ in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'pokesurvivor/1.0'})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            last = e
        except Exception as e:
            last = e
    print(f'    ! {url.split("/sprite/")[-1]} -> {last}')
    return None


def parse_animdata(xml):
    anims = {}
    for blk in re.findall(r'<Anim>(.*?)</Anim>', xml, re.S):
        name = re.search(r'<Name>(\w+)</Name>', blk)
        if not name:
            continue
        name = name.group(1)
        copy = re.search(r'<CopyOf>(\w+)</CopyOf>', blk)
        if copy:
            anims[name] = {'copyOf': copy.group(1)}
            continue
        fw = re.search(r'<FrameWidth>(\d+)</FrameWidth>', blk)
        fh = re.search(r'<FrameHeight>(\d+)</FrameHeight>', blk)
        if not (fw and fh):
            continue
        durs = [int(x) for x in re.findall(r'<Duration>(\d+)</Duration>', blk)]
        anims[name] = {'w': int(fw.group(1)), 'h': int(fh.group(1)), 'n': len(durs), 'd': durs}
    shadow = re.search(r'<ShadowSize>(\d+)</ShadowSize>', xml)
    return anims, int(shadow.group(1)) if shadow else 1


def resolve(anims, name, seen=None):
    seen = seen or set()
    if name not in anims or name in seen:
        return None, None
    seen.add(name)
    a = anims[name]
    if 'copyOf' in a:
        return resolve(anims, a['copyOf'], seen)
    return name, a


def ground_anchor(png, w, h):
    try:
        im = Image.open(io.BytesIO(png)).convert('RGBA')
    except Exception:
        return None
    px = im.crop((0, 0, w, h)).load()
    xs = ys = n = 0
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 40:
                xs += x; ys += y; n += 1
    return (round(xs / n, 1), round(ys / n, 1)) if n else None


def save_optimized(png, path):
    """Guarda como PNG con paleta exacta (sin pérdida). Devuelve (ancho, alto)."""
    im = Image.open(io.BytesIO(png)).convert('RGBA')
    cols = im.getcolors(256)
    if cols is None:
        im.save(path, 'PNG', optimize=True)
        return im.size
    colors = [c for _, c in cols]
    colors.sort(key=lambda c: c[3])
    idx = {c: i for i, c in enumerate(colors)}
    pim = Image.new('P', im.size)
    data = im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()
    pim.putdata([idx[p] for p in data])
    flat = []
    for c in colors:
        flat += c[:3]
    pim.putpalette(flat + [0] * (768 - len(flat)))
    pim.save(path, 'PNG', optimize=True, transparency=bytes(c[3] for c in colors))
    return im.size


def download_set(url_base, out_dir, anims, geometry_from=None):
    os.makedirs(out_dir, exist_ok=True)
    meta = {}
    for want in WANT:
        src, geom = None, None
        for cand in [want] + FALLBACK[want]:
            src, geom = resolve(anims, cand)
            if geom:
                break
        if not geom:
            continue
        png = fetch(f'{url_base}/{src}-Anim.png')
        if not png:
            continue
        path = os.path.join(out_dir, want + '.png')
        w, h = save_optimized(png, path)
        cols, rows = w // geom['w'], h // geom['h']
        if rows < 1 or cols < 1:
            os.remove(path)
            continue

        ref = geometry_from.get(want) if geometry_from else None
        if ref and ref['w'] == geom['w'] and ref['h'] == geom['h']:
            ax, ay = ref['ax'], ref['ay']
        else:
            sh = fetch(f'{url_base}/{src}-Shadow.png')
            anchor = ground_anchor(sh, geom['w'], geom['h']) if sh else None
            ax, ay = (anchor if anchor else (geom['w'] / 2, geom['h'] * 0.78))
        meta[want] = {'w': geom['w'], 'h': geom['h'], 'n': min(geom['n'], cols), 'r': rows,
                      'd': geom['d'][:cols], 'ax': ax, 'ay': ay}
    return meta


def stamp_local_shiny(meta, out_dir):
    """Recolor shiny feito à mão em mega/s/ não vem do SpriteCollab.
    O cache antigo não tinha `sh` e um fetch novo apagava a flag no JS."""
    if not meta or meta.get('sh'):
        return False
    shiny_dir = os.path.join(out_dir, 's')
    if all(os.path.isfile(os.path.join(shiny_dir, a + '.png')) for a in REQUIRED):
        meta['sh'] = 1
        return True
    return False


def do_mega(job):
    out_dex, collab_dex, sub, _suf = job
    cache_file = os.path.join(CACHE, f'{out_dex}.json')
    out_dir = os.path.join(OUT_ASSETS, str(out_dex), 'mega')
    if os.path.exists(cache_file):
        meta = json.load(open(cache_file, encoding='utf-8'))
        if REQUIRED <= set(meta.get('a', {})) and all(
            os.path.exists(os.path.join(out_dir, a + '.png')) for a in REQUIRED
        ):
            if stamp_local_shiny(meta, out_dir):
                with open(cache_file, 'w', encoding='utf-8') as f:
                    json.dump(meta, f, separators=(',', ':'))
            return out_dex, meta

    tag = f'{collab_dex:04d}'
    url_base = f'{BASE}/{tag}/{sub}'
    xml = fetch(f'{url_base}/AnimData.xml')
    if not xml:
        return out_dex, None
    anims, shadow = parse_animdata(xml.decode('utf-8', 'replace'))
    normal = download_set(url_base, out_dir, anims)
    if not REQUIRED <= set(normal):
        return out_dex, None
    meta = {'s': shadow, 'a': normal}

    sxml = fetch(f'{url_base}/0000/0001/AnimData.xml')
    if sxml:
        sanims = parse_animdata(sxml.decode('utf-8', 'replace'))[0]
    else:
        sanims = anims
    shiny = download_set(f'{url_base}/0000/0001', os.path.join(out_dir, 's'), sanims, normal)
    if REQUIRED <= set(shiny) or ('Idle' in shiny and 'Walk' in shiny):
        meta['sh'] = 1
        diff = {k: v for k, v in shiny.items() if normal.get(k) != v}
        if diff:
            meta['sa'] = diff
        missing_s = [k for k in normal if k not in shiny]
        if missing_s:
            meta['sm'] = missing_s
    stamp_local_shiny(meta, out_dir)

    os.makedirs(CACHE, exist_ok=True)
    with open(cache_file, 'w', encoding='utf-8') as f:
        json.dump(meta, f, separators=(',', ':'))
    return out_dex, meta


def main():
    os.makedirs(OUT_ASSETS, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)
    jobs = list(MEGA)
    print(f'{len(jobs)} formas mega oficiais')

    metas, missing, done = {}, [], 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        for dex, meta in ex.map(do_mega, jobs):
            done += 1
            if meta:
                metas[dex] = meta
                print(f'  ok {dex:04d}  ({done}/{len(jobs)})', flush=True)
            else:
                missing.append(dex)
                print(f'  FALHOU {dex:04d}  ({done}/{len(jobs)})', flush=True)

    if missing:
        print(f'Fallaron ({len(missing)}): {missing}')
        sys.exit(1)
    if len(metas) != len(jobs):
        print('Nem todas as formas foram gravadas.')
        sys.exit(1)

    fan_path = FAN_PACKS_PATH
    if os.path.isfile(fan_path):
        with io.open(fan_path, 'r', encoding='utf-8') as f:
            fan = json.load(f)
        for dex_s, pack in fan.items():
            dex = int(dex_s)
            mega_dir = os.path.join(OUT_ASSETS, str(dex), 'mega')
            if not os.path.isdir(mega_dir):
                print(f'  AVISO fan {dex}: falta pasta {mega_dir}')
                continue
            metas[dex] = pack
            print(f'  fan {dex} (tools/mega_fan_packs.json)')

    for dex, meta in metas.items():
        stamp_local_shiny(meta, os.path.join(OUT_ASSETS, str(dex), 'mega'))

    lines = [
        '/* ============ mega-sprites.js — GENERADO, no editar a mano ============',
        ' * Lo produce tools/fetch_mega_sprites.py a partir de los AnimData.xml de',
        ' * SpriteCollab (formas mega oficiales con Idle+Walk+Attack) + fan en mega_fan_packs.json.',
        ' *',
        ' * Por Pokémon:    s ShadowSize · a animaciones · sh=1 si hay shiny · vs escala visual opcional',
        ' *                 sa geometría shiny que difiera de la normal (raro)',
        ' *                 sm animaciones que le faltan al shiny',
        ' * Por animación:  w,h fotograma · n fotogramas · r filas',
        ' *                 d duración de cada fotograma (1/60 s)',
        ' *                 ax,ay ancla al suelo dentro del fotograma',
        ' * Filas: 0 Down · 1 DownRight · 2 Right · 3 UpRight',
        ' *        4 Up   · 5 UpLeft    · 6 Left  · 7 DownLeft',
        ' */',
        'G.MEGA_SPRITE = {',
    ]
    for dex in sorted(metas):
        lines.append(f'  {dex}: {json.dumps(metas[dex], separators=(",", ":"))},')
    lines += ['};', '']
    with io.open(OUT_META, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))

    size = 0
    for dex in metas:
        mega_dir = os.path.join(OUT_ASSETS, str(dex), 'mega')
        for dp, _, fns in os.walk(mega_dir):
            for fn in fns:
                size += os.path.getsize(os.path.join(dp, fn))
    print(f'\n{len(metas)} mega ({sum(1 for m in metas.values() if m.get("sh"))} com shiny), {size / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
