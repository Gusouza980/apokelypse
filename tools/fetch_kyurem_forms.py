#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Baixa Kyurem Branco e Negro (SpriteCollab, formas canônicas) para
assets/pokemon/646/white|black/ e gera js/data/kyurem-forms.js.

    python tools/fetch_kyurem_forms.py

Branco = pasta 0002, Negro = pasta 0001 (tracker.json do SpriteCollab).
Se faltar Idle+Walk+Attack numa das duas, não grava folha pela metade:
G.KYUREM_FORM fica { white: null, black: null } e a luta usa o sprite base.
"""
import importlib.util
import io
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

def load_mega():
    path = os.path.join(ROOT, 'tools', 'fetch_mega_sprites.py')
    spec = importlib.util.spec_from_file_location('fetch_mega_sprites', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

# SpriteCollab subgroups of dex 646: 0002 White, 0001 Black.
FORMS = [('white', '0002'), ('black', '0001')]
REQUIRED = {'Idle', 'Walk', 'Attack'}


def main():
    mega = load_mega()
    out_meta = os.path.join(ROOT, 'js', 'data', 'kyurem-forms.js')
    base = os.path.join(ROOT, 'assets', 'pokemon', '646')
    metas = {}
    ok = True
    for name, sub in FORMS:
        url = f'{mega.BASE}/0646/{sub}'
        xml = mega.fetch(f'{url}/AnimData.xml')
        out_dir = os.path.join(base, name)
        if not xml:
            print(f'  sem AnimData {name} ({sub})')
            ok = False
            continue
        anims, shadow = mega.parse_animdata(xml.decode('utf-8', 'replace'))
        got = mega.download_set(url, out_dir, anims)
        if not REQUIRED <= set(got):
            print(f'  incompleto {name}: {sorted(got)}')
            ok = False
            continue
        metas[name] = {'s': shadow, 'a': got}
        print(f'  ok {name} ({sub}) anims={sorted(got)}')

    if not ok or set(metas) != {'white', 'black'}:
        for name, _sub in FORMS:
            folder = os.path.join(base, name)
            if os.path.isdir(folder):
                shutil.rmtree(folder)
        metas = {'white': None, 'black': None}
        print('Formas incompletas: a luta usa o Kyurem base com aura.')
    body = [
        '/* ============ kyurem-forms.js — gerado por tools/fetch_kyurem_forms.py ============',
        ' * Kyurem Branco (white) e Negro (black). null = sem folha; a luta usa o dex 646.',
        ' */',
        'G.KYUREM_FORM = ' + json.dumps(metas, separators=(',', ':')) + ';',
        ''
    ]
    with io.open(out_meta, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(body))
    print('escreveu', out_meta)


if __name__ == '__main__':
    main()
