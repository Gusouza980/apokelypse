#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Baja las líneas evolutivas de PokeAPI y genera js/data/evo.js.

    python3 tools/fetch_evo.py

Sólo entran Pokémon que ya están en js/data/pokedex.js (tienen sprite).
Los eslabones sin sprite se saltan y se une el siguiente.
"""
import io
import json
import os
import re
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

API = 'https://pokeapi.co/api/v2'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEX_JS = os.path.join(ROOT, 'js', 'data', 'pokedex.js')
OUT = os.path.join(ROOT, 'js', 'data', 'evo.js')
CACHE = os.path.join(ROOT, 'tools', 'cache', 'evo')


def get(url, retries=3):
    last = None
    for _ in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'pokesurvivor/1.0'})
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            last = e
        except Exception as e:
            last = e
    print(f'  ! {url} -> {last}')
    return None


def cached_chain(cid):
    path = os.path.join(CACHE, f'{cid}.json')
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    data = get(f'{API}/evolution-chain/{cid}')
    if data:
        os.makedirs(CACHE, exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(data, f)
    return data


def dex_of(species):
    return int(species['url'].rstrip('/').split('/')[-1])


def prune(node, have):
    kids = []
    for ch in node.get('evolves_to') or []:
        kids.extend(prune(ch, have))
    d = dex_of(node['species'])
    if d in have:
        return [{'dex': d, 'kids': kids}]
    return kids


def longest(n):
    if not n['kids']:
        return 1
    return 1 + max(longest(k) for k in n['kids'])


def walk(n, root, stage, line_len, out):
    nxt = [k['dex'] for k in n['kids']]
    remaining = longest(n)
    rec = {'root': root, 'next': nxt, 'stage': stage, 'len': line_len}
    if remaining > 1:
        if stage == 0:
            rec['at'] = 20 if remaining == 2 else 15
        elif remaining == 2:
            rec['at'] = 40
        else:
            rec['at'] = 20
    out[n['dex']] = rec
    for k in n['kids']:
        walk(k, root, stage + 1, line_len, out)


def load_have():
    txt = open(DEX_JS, encoding='utf-8').read()
    return {int(x) for x in re.findall(r'"dex":(\d+)', txt)}


def main():
    have = load_have()
    print(f'{len(have)} Pokémon en la Pokédex. Leyendo evolution-chain…')
    index = get(f'{API}/evolution-chain?limit=700')
    if not index:
        raise SystemExit('No se pudo leer la lista de cadenas')
    ids = []
    for e in index['results']:
        ids.append(int(e['url'].rstrip('/').split('/')[-1]))
    print(f'{len(ids)} cadenas')

    chains, done = [], 0
    with ThreadPoolExecutor(max_workers=10) as ex:
        for data in ex.map(cached_chain, ids):
            done += 1
            if data:
                chains.append(data)
            if done % 50 == 0 or done == len(ids):
                print(f'  {done}/{len(ids)}', flush=True)

    out = {}
    for ch in chains:
        trees = prune(ch['chain'], have)
        for t in trees:
            walk(t, t['dex'], 0, longest(t), out)

    for d in have:
        if d not in out:
            out[d] = {'root': d, 'next': [], 'stage': 0, 'len': 1}

    lines = [
        '/* ============ evo.js — GENERADO, no editar a mano ============',
        ' * Lo produce tools/fetch_evo.py a partir de las evolution-chain de',
        ' * PokeAPI. Sólo Pokémon con sprite (los eslabones que faltan se saltan).',
        ' *',
        ' * Por dex: root · next formas siguientes · at nivel de evolución',
        ' *          stage 0=inicial · len formas de la línea más larga',
        ' */',
        'G.EVO = {',
    ]
    for d in sorted(out):
        rec = out[d]
        o = {'root': rec['root'], 'next': rec['next'], 'stage': rec['stage'], 'len': rec['len']}
        if rec.get('at'):
            o['at'] = rec['at']
        lines.append(f'  {d}: {json.dumps(o, separators=(",", ":"))},')
    lines += [
        '};',
        '',
        r'''G.Evo = (() => {
  const MUL = { solo: 1.10, e2s: 0.96, e2f: 1.14, e3s: 0.90, e3m: 1.02, e3f: 1.20 };

  function of(dex) { return G.EVO[dex] || { root: dex, next: [], stage: 0, len: 1 }; }
  function rootOf(dex) { return of(dex).root; }
  function isRoot(dex) { return rootOf(dex) === +dex; }
  function nextOf(dex) { return (of(dex).next || []).filter(d => G.DEX_BY[d]); }
  function family(dex) {
    const r = rootOf(dex), out = [], seen = new Set();
    const q = [r];
    while (q.length) {
      const d = q.shift();
      if (seen.has(d) || !G.EVO[d]) continue;
      seen.add(d); out.push(d);
      for (const n of G.EVO[d].next || []) q.push(n);
    }
    return out;
  }
  const rareCache = {};
  let rareBuilt = false;
  function buildGachaRarity() {
    if (rareBuilt) return;
    rareBuilt = true;
    const gens = {};
    for (const p of G.DEX) {
      if (!isRoot(p.dex)) continue;
      if (G.SPRITE_META && !G.SPRITE_META[p.dex]) continue;
      (gens[p.gen] = gens[p.gen] || []).push(p);
    }
    for (const list of Object.values(gens)) {
      const rest = [];
      for (const p of list) {
        if (p.leg) rareCache[p.dex] = 5;
        else rest.push(p);
      }
      rest.sort((a, b) => a.bst - b.bst || a.dex - b.dex);
      const n = rest.length;
      let n1 = Math.round(n * 0.50), n2 = Math.round(n * 0.28), n3 = Math.round(n * 0.14);
      let n4 = n - n1 - n2 - n3;
      if (n >= 8) {
        while (n4 < 1 && n1 > 1) { n4++; n1--; }
        while (n3 < 1 && n1 > 1) { n3++; n1--; }
        while (n2 < 1 && n1 > 1) { n2++; n1--; }
      }
      for (let i = 0; i < n; i++) {
        rareCache[rest[i].dex] = i < n1 ? 1 : i < n1 + n2 ? 2 : i < n1 + n2 + n3 ? 3 : 4;
      }
    }
  }
  function gachaRarity(p) {
    buildGachaRarity();
    const dex = typeof p === 'object' ? p.dex : p;
    const r = rootOf(dex);
    if (rareCache[r] != null) return rareCache[r];
    const mon = G.DEX_BY[r] || G.DEX_BY[dex];
    return (mon && mon.rarity) || 1;
  }
  function playMul(dex) {
    const e = of(dex), L = e.len || 1, s = e.stage || 0;
    if (L <= 1) return MUL.solo;
    if (L === 2) return s === 0 ? MUL.e2s : MUL.e2f;
    if (s === 0) return MUL.e3s;
    if (s >= L - 1) return MUL.e3f;
    return MUL.e3m;
  }
  function pending(pl) {
    if (!pl) return null;
    const e = of(pl.dex);
    if (!e.at || !e.next || !e.next.length) return null;
    if (pl.level < e.at) return null;
    if (pl.evoDone && pl.evoDone[e.at]) return null;
    const next = nextOf(pl.dex);
    if (!next.length) return null;
    return { at: e.at, next };
  }
  function lineLabel(dex) {
    const r = rootOf(dex);
    const e0 = of(r);
    const name = d => (G.DEX_BY[d] && G.DEX_BY[d].name) || ('#' + d);
    const branched = family(r).some(d => (of(d).next || []).length > 1);
    if (e0.len <= 1) return name(r);
    if (branched) {
      const parts = [name(r)];
      let n = r;
      while (of(n).next && of(n).next.length === 1) {
        const nx = of(n).next[0];
        parts.push(name(nx) + (of(n).at ? ' (nv. ' + of(n).at + ')' : ''));
        n = nx;
      }
      if (of(n).next && of(n).next.length > 1) {
        const at = of(n).at ? 'nv. ' + of(n).at + ': ' : '';
        parts.push('(' + at + of(n).next.map(name).join(', ') + ')');
      }
      return parts.join(' → ');
    }
    const parts = [name(r)];
    let n = r;
    while (of(n).next && of(n).next.length) {
      const nx = of(n).next[0];
      parts.push(name(nx) + (of(n).at ? ' (nv. ' + of(n).at + ')' : ''));
      n = nx;
    }
    return parts.join(' → ');
  }
  function nextAt(dex) { return of(dex).at || 0; }
  function playHint(dex) {
    const r = rootOf(dex), e = of(r), name = (G.DEX_BY[r] && G.DEX_BY[r].name) || '';
    if (e.len <= 1) return '';
    if (e.len === 2) return 'Se juega como ' + name + ' · Nv. 20';
    return 'Se juega como ' + name + ' · Nv. 15 y 40';
  }

  return { of, rootOf, isRoot, nextOf, family, gachaRarity, playMul, pending, lineLabel, nextAt, playHint };
})();
''',
        '',
    ]
    with io.open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines))

    n2 = sum(1 for v in out.values() if v.get('len') == 2 and v.get('stage') == 0)
    n3 = sum(1 for v in out.values() if v.get('len') >= 3 and v.get('stage') == 0)
    n1 = sum(1 for v in out.values() if v.get('len') == 1)
    br = sum(1 for v in out.values() if len(v.get('next') or []) > 1)
    print(f'\n{len(out)} entradas · {n1} sin evo · {n2} líneas de 2 · {n3} de 3+ · {br} ramales')
    print(f'escrito {OUT}')


if __name__ == '__main__':
    main()
