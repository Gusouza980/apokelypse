/* ============ mega.js — megaevolución (catálogo, pedras, vínculo) ============
 * Formas mega com sprite jogável: SpriteCollab + fan (160 Feraligatr, 249 Lugia, 389 Torterra, 429 Mismagius, 477 Dusknoir, 487 Giratina, 887 Dragapult).
 * Inventário em save.mstones (não em bag: o sanitize apaga ids desconhecidos).
 */
G.Mega = (() => {
  const SPECIES = [
    { dex: 6, suf: 'X' },
    { dex: 65, suf: '' },
    { dex: 80, suf: '' },
    { dex: 94, suf: '' },
    { dex: 115, suf: '' },
    { dex: 142, suf: '' },
    { dex: 150, suf: 'Y' },
    { dex: 160, suf: '' },
    { dex: 208, suf: '' },
    { dex: 229, suf: '' },
    { dex: 248, suf: '' },
    { dex: 249, suf: '' },
    { dex: 282, suf: '' },
    { dex: 302, suf: '' },
    { dex: 303, suf: '' },
    { dex: 308, suf: '' },
    { dex: 310, suf: '' },
    { dex: 319, suf: '' },
    { dex: 323, suf: '' },
    { dex: 334, suf: '' },
    { dex: 354, suf: '' },
    { dex: 359, suf: '' },
    { dex: 362, suf: '' },
    { dex: 380, suf: '' },
    { dex: 381, suf: '' },
    { dex: 384, suf: '' },
    { dex: 389, suf: '' },
    { dex: 429, suf: '' },
    { dex: 428, suf: '' },
    { dex: 448, suf: '' },
    { dex: 475, suf: '' },
    { dex: 477, suf: '' },
    { dex: 487, suf: '' },
    { dex: 719, suf: '' },
    { dex: 887, suf: '' }
  ];
  const BY = {};
  for (const s of SPECIES) BY[s.dex] = s;
  const DEXES = SPECIES.map(s => s.dex);

  const TIERS = ['c', 'u', 'r', 'e', 'l'];
  const TIER_MAX = { c: 0.15, u: 0.20, r: 0.25, e: 0.30, l: 0.35 };
  const TIER_W = { c: 50, u: 25, r: 12, e: 8, l: 5 };
  const TIER_NAME = {
    c: 'Común', u: 'Poco común', r: 'Raro', e: 'Épico', l: 'Legendario'
  };
  const TIER_NEXT = { c: 'u', u: 'r', r: 'e', e: 'l' };
  const BOND_FULL = 250 * 60;
  const DROP = 0.002;
  const DROP_MAX = 0.01;
  const DROP_LEG_BOSS = 0.30;
  const KILLS_NEED = 100;

  /** Tipos da forma mega quando diferem do dex base (ex.: Altaria, Lopunny, Mismagius). Charizard X/Y pela pedra. */
  const MEGA_TYPES = {
    334: ['dragon', 'fairy'],
    428: ['normal', 'fighting'],
    429: ['ghost', 'dark']
  };

  function isMegaSpecies(dex) { return !!BY[+dex]; }

  /** Tipos efetivos em partida (mega usa a forma mega; senão, o mon atual). */
  function typesFor(pl) {
    if (!pl || pl.form !== 'mega') {
      return (pl && pl.mon && pl.mon.types) ? pl.mon.types.slice() : [];
    }
    const md = (pl.megaStone && pl.megaStone.dex) || pl.dex;
    if (+md === 6) {
      const slug = stoneItem(md);
      if (slug === 'charizardite-x') return ['fire', 'dragon'];
      if (slug === 'charizardite-y') return ['fire', 'flying'];
    }
    const o = MEGA_TYPES[+md];
    if (o) return o.slice();
    const mon = G.DEX_BY[pl.dex] || G.DEX_BY[md];
    return (mon && mon.types) ? mon.types.slice() : [];
  }

  function effectiveMon(pl) {
    if (!pl || !pl.mon) return pl && pl.mon;
    if (pl.form !== 'mega') return pl.mon;
    return Object.assign({}, pl.mon, { types: typesFor(pl) });
  }

  /** Sincroniza pl.mon.types com a megaforma (pool de nivel, STAB, etc.). */
  function applyTypes(pl) {
    if (!pl || !pl.mon || pl.form !== 'mega') return;
    if (!pl._megaTypesBase) pl._megaTypesBase = pl.mon.types.slice();
    pl.mon.types = typesFor(pl);
  }

  function stoneItem(dex) {
    return (G.MEGA_STONE_ITEM && G.MEGA_STONE_ITEM[String(+dex)]) || null;
  }

  function finalDexOfLine(root) {
    root = +root;
    if (!G.Evo || !G.Evo.family) return root;
    const fam = G.Evo.family(root);
    return fam.length ? fam[fam.length - 1] : root;
  }

  function stoneFitsPlayer(pl) {
    if (!pl || !pl.megaStone) return false;
    const root = G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex;
    return speciesForRoot(root).includes(pl.megaStone.dex) && pl.dex === finalDexOfLine(root);
  }

  function spriteDex(pl) {
    if (pl && pl.form === 'mega' && pl.megaStone) return pl.megaStone.dex;
    return pl ? pl.dex : 0;
  }

  function formName(dex) {
    dex = +dex;
    const n = (G.DEX_BY[dex] && G.DEX_BY[dex].name) || ('#' + dex);
    const slug = stoneItem(dex);
    if (slug === 'charizardite-x') return G.T('Mega Charizard X');
    if (slug === 'charizardite-y') return G.T('Mega Charizard Y');
    const spec = BY[dex];
    if (spec && spec.suf) return G.T('Mega ' + n + ' ' + spec.suf);
    return G.I18n.f('Mega {x}', n);
  }

  function save() { return (G.DB && G.DB.save) || null; }

  let runLoot = [];
  function beginRun() { runLoot = []; }
  function logStone(dex, tier) {
    const hit = runLoot.find(x => x.dex === dex && x.tier === tier);
    if (hit) hit.n++;
    else runLoot.push({ dex: +dex, tier, n: 1 });
  }
  function runLootOf() { return runLoot.map(x => Object.assign({}, x)); }
  function dropChance() {
    const luck = (G.Trainer && G.Trainer.run && G.Trainer.run.megaDrop) || 0;
    return Math.min(DROP_MAX, DROP + luck);
  }

  /** Jefe cuya especie tiene megaevolución: 30 % de megapedra. El resto de la línea sigue en dropChance. */
  function dropChanceForKill(enemy) {
    if (enemy && enemy.boss && isMegaSpecies(enemy.dex)) return DROP_LEG_BOSS;
    return dropChance();
  }

  function bondOf(root) {
    const s = save();
    if (!s) return 0;
    s.pbond = s.pbond || {};
    return Math.max(0, +s.pbond[root] || 0);
  }

  function bond01(root) {
    return Math.min(1, bondOf(root) / BOND_FULL);
  }

  function addBond(root, seconds) {
    if (!(seconds > 0) || !root) return;
    const s = save();
    if (!s) return;
    s.pbond = s.pbond || {};
    s.pbond[root] = Math.min(BOND_FULL, (+s.pbond[root] || 0) + seconds);
  }

  function bonus(bond, tierId) {
    if (!(bond >= 0.5)) return 0;
    const cap = TIER_MAX[tierId];
    if (!cap) return 0;
    const t = G.U.clamp((bond - 0.5) / 0.5, 0, 1);
    const ratio = (10 / 15) + t * (5 / 15);
    return cap * ratio;
  }

  function rollTier() {
    let r = Math.random() * 100;
    for (const id of TIERS) {
      r -= TIER_W[id];
      if (r < 0) return id;
    }
    return 'c';
  }

  function canReach(from, target, seen) {
    from = +from; target = +target;
    if (from === target) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    const next = (G.EVO[from] && G.EVO[from].next) || [];
    for (const n of next) if (canReach(n, target, seen)) return true;
    return false;
  }

  let dropCache = null;
  function droppers(megaDex) {
    megaDex = +megaDex;
    if (!dropCache) {
      dropCache = {};
      const keys = G.EVO ? Object.keys(G.EVO).map(Number) : [];
      for (const m of DEXES) {
        const list = [];
        for (const d of keys) if (canReach(d, m, new Set())) list.push(d);
        if (!list.includes(m)) list.push(m);
        dropCache[m] = list;
      }
    }
    return dropCache[megaDex] || [];
  }

  function stoneSpeciesForVictim(victimDex) {
    victimDex = +victimDex;
    const out = [];
    for (const m of DEXES) if (canReach(victimDex, m, new Set())) out.push(m);
    return out;
  }

  function speciesForRoot(root) {
    root = +root;
    const fam = G.Evo ? G.Evo.family(root) : [root];
    return fam.filter(d => isMegaSpecies(d));
  }

  function count(dex, tier) {
    const s = save();
    if (!s || !s.mstones || !s.mstones[dex]) return 0;
    return Math.max(0, Math.floor(+s.mstones[dex][tier] || 0));
  }

  function add(dex, tier, n) {
    n = Math.floor(+n || 0);
    if (!isMegaSpecies(dex) || TIERS.indexOf(tier) < 0 || n <= 0) return 0;
    const s = save();
    if (!s) return 0;
    s.mstones = s.mstones || {};
    const bag = s.mstones[dex] = s.mstones[dex] || {};
    bag[tier] = Math.min(999, (Math.floor(+bag[tier] || 0)) + n);
    if (!bag[tier]) delete bag[tier];
    return bag[tier] || 0;
  }

  function take(dex, tier, n) {
    n = Math.floor(+n || 1);
    if (n <= 0 || count(dex, tier) < n) return false;
    const bag = save().mstones[dex];
    bag[tier] = (Math.floor(+bag[tier] || 0)) - n;
    if (!bag[tier]) delete bag[tier];
    if (!Object.keys(bag).length) delete save().mstones[dex];
    return true;
  }

  function equipped(root) {
    const s = save();
    if (!s || !s.mseq) return null;
    const e = s.mseq[root];
    if (!e || !isMegaSpecies(e.dex) || TIERS.indexOf(e.tier) < 0) return null;
    return { dex: +e.dex, tier: e.tier };
  }

  function equip(root, dex, tier) {
    root = +root; dex = +dex;
    if (!isMegaSpecies(dex) || TIERS.indexOf(tier) < 0) return { ok: false };
    const lineRoot = G.Evo ? G.Evo.rootOf(dex) : dex;
    if (+lineRoot !== +root) return { ok: false };
    const s = save();
    if (!s) return { ok: false };
    s.mseq = s.mseq || {};
    if (s.mseq[root]) return { ok: false, error: 'Ya hay una megapiedra equipada.' };
    if (!take(dex, tier, 1)) return { ok: false };
    s.mseq[root] = { dex, tier };
    return { ok: true };
  }

  function unequip(root) {
    root = +root;
    const s = save();
    if (!s || !s.mseq || !s.mseq[root]) return false;
    const e = s.mseq[root];
    delete s.mseq[root];
    add(e.dex, e.tier, 1);
    return true;
  }

  function fuse(dex, tier) {
    dex = +dex;
    if (tier === 'l' || !TIER_NEXT[tier]) return { ok: false };
    if (count(dex, tier) < 10) return { ok: false, error: 'Hacen falta 10.' };
    if (!take(dex, tier, 10)) return { ok: false, error: 'Hacen falta 10.' };
    add(dex, TIER_NEXT[tier], 1);
    return { ok: true };
  }

  function ready(pl) {
    if (!pl || pl.form === 'mega') return false;
    if (G.Coop && G.Coop.active) return false;
    if (G.Watch && G.Watch.viewing) return false;
    if (!(G.Trainer && G.Trainer.run && G.Trainer.run.megaBracelet)) return false;
    if (!stoneFitsPlayer(pl)) return false;
    if ((pl.megaKills || 0) < KILLS_NEED) return false;
    const root = G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex;
    return bond01(root) >= 0.5;
  }

  function tryStart(pl) {
    if (!ready(pl)) return false;
    if (G.MegaCine && G.MegaCine.busy) return false;
    if (G.MegaCine && G.MegaCine.start) { G.MegaCine.start(pl); return true; }
    return false;
  }

  function onKill(pl, enemy) {
    if (!pl) return;
    if (G.Coop && G.Coop.active) return;
    if (G.Watch && G.Watch.viewing) return;
    if (enemy && enemy.dex) {
      const opts = stoneSpeciesForVictim(enemy.dex);
      if (opts.length) {
        if (Math.random() < dropChanceForKill(enemy)) {
          const dex = opts[Math.floor(Math.random() * opts.length)];
          const tier = rollTier();
          add(dex, tier, 1);
          logStone(dex, tier);
          if (G.DB && G.DB.commit) G.DB.commit();
          const label = G.I18n.f('Megapiedra de {x} ({y})', formName(dex), G.T(TIER_NAME[tier]));
          if (G.UI && G.UI.toast) G.UI.toast(label, 3200);
        }
      }
    }
    if (stoneFitsPlayer(pl) && pl.form !== 'mega') {
      pl.megaKills = (pl.megaKills || 0) + 1;
    }
    tryStart(pl);
  }

  function debugArm() {
    if (!/\bdev\b/.test(location.search || '')) return false;
    const pl = G.Game && G.Game.player;
    const s = save();
    if (!pl || !s) return false;
    s.tupg = s.tupg || {};
    s.tupg.megabracelet = 1;
    if (G.Trainer && G.Trainer.run) G.Trainer.run.megaBracelet = 1;
    const root = G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex;
    const megas = speciesForRoot(root);
    if (!megas.length) return false;
    const dex = megas[0];
    s.pbond = s.pbond || {};
    s.pbond[root] = Math.max(+s.pbond[root] || 0, BOND_FULL * 0.5);
    if (equipped(root) && (equipped(root).dex !== dex || equipped(root).tier !== 'c')) unequip(root);
    if (!equipped(root)) {
      add(dex, 'c', 1);
      equip(root, dex, 'c');
    }
    pl.megaStone = { dex, tier: equipped(root).tier };
    const final = finalDexOfLine(root);
    if (pl.dex !== final && pl.evolveTo) pl.evolveTo(final);
    pl.megaKills = KILLS_NEED;
    if (G.DB && G.DB.commit) G.DB.commit(true);
    tryStart(pl);
    return true;
  }

  function sanitizeSave(s) {
    if (!s) return;
    if (!s.pbond || typeof s.pbond !== 'object') s.pbond = {};
    if (!s.mstones || typeof s.mstones !== 'object') s.mstones = {};
    if (!s.mseq || typeof s.mseq !== 'object') s.mseq = {};
    const megaRoots = new Set();
    for (const d of DEXES) megaRoots.add(G.Evo ? G.Evo.rootOf(d) : d);
    for (const k of Object.keys(s.pbond)) {
      const v = Math.floor(+s.pbond[k] || 0);
      if (v <= 0 || !megaRoots.has(+k)) delete s.pbond[k];
      else s.pbond[k] = Math.min(BOND_FULL, v);
    }
    for (const k of Object.keys(s.mstones)) {
      if (!isMegaSpecies(k) || !s.mstones[k] || typeof s.mstones[k] !== 'object') {
        delete s.mstones[k]; continue;
      }
      const bag = s.mstones[k];
      for (const t of Object.keys(bag)) {
        if (TIERS.indexOf(t) < 0) { delete bag[t]; continue; }
        bag[t] = Math.min(999, Math.max(0, Math.floor(+bag[t] || 0)));
        if (!bag[t]) delete bag[t];
      }
      if (!Object.keys(bag).length) delete s.mstones[k];
    }
    for (const k of Object.keys(s.mseq)) {
      const e = s.mseq[k];
      if (!e || !isMegaSpecies(e.dex) || TIERS.indexOf(e.tier) < 0 || (G.Evo && G.Evo.rootOf(e.dex) !== +k)) {
        delete s.mseq[k];
      }
    }
  }

  function mergeInto(r, older) {
    r.pbond = r.pbond || {};
    for (const d in older.pbond || {}) {
      r.pbond[d] = Math.max(+r.pbond[d] || 0, +older.pbond[d] || 0);
    }
    // mstones/mseq: o save mais recente (r) manda. Math.max por tier desfaz fusão e equipar.
    r.mstones = r.mstones || {};
    for (const d in older.mstones || {}) {
      if (!isMegaSpecies(d) || r.mstones[d]) continue;
      const b = older.mstones[d] || {};
      const bag = {};
      for (const t of TIERS) {
        const n = Math.floor(+b[t] || 0);
        if (n > 0) bag[t] = Math.min(999, n);
      }
      if (Object.keys(bag).length) r.mstones[d] = bag;
    }
    r.mseq = r.mseq || {};
  }

  return {
    SPECIES, DEXES, BY, TIERS, TIER_MAX, TIER_NAME, TIER_NEXT, BOND_FULL, KILLS_NEED,
    DROP, DROP_MAX, DROP_LEG_BOSS, dropChanceForKill,
    isMegaSpecies, formName, stoneItem, typesFor, effectiveMon, applyTypes, MEGA_TYPES,
    bondOf, bond01, addBond, bonus, rollTier,
    droppers, stoneSpeciesForVictim, speciesForRoot, stoneFitsPlayer, spriteDex, finalDexOfLine,
    count, add, take, equipped, equip, unequip, fuse,
    ready, tryStart, onKill, debugArm, sanitizeSave, mergeInto,
    beginRun, runLoot: runLootOf, dropChance
  };
})();
