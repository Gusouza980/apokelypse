/* ============ invasion.js — elenco e kit da Invasão ============
 * O texto visível usa chave em espanhol (G.T). Este ficheiro só tem dados.
 * O primeiro ponto de cada golpe / melhoria é de graça; depois gastam-se
 * `lv` pontos, um a um, num sítio que ainda caiba. O que sobra vira vitamina.
 */
G.InvasionData = (() => {
  /* Região = gen da run (1 Kanto). O cartaz do Onix usa a fila da direita:
     de frente a folha só mostra a cabeça. */
  const POSTER = { 95: 2 };
  const TRAINERS = [
    { id: 'brock', name: 'Brock', region: 1, portrait: 'assets/trainers/brock.png?v=2',
      team: [74, 95, 41, 37] },
    { id: 'misty', name: 'Misty', region: 1, portrait: 'assets/trainers/misty.png',
      team: [120, 121, 54] },
    { id: 'bugcatcher', name: 'Cazabichos', region: 1, portrait: 'assets/trainers/bug-catcher.png',
      team: [10, 11, 12, 13, 14, 15, 46, 47] },
    { id: 'ltsurge', name: 'Teniente Surge', region: 1, portrait: 'assets/trainers/lt-surge.png',
      team: [100, 25, 26] },
    { id: 'erika', name: 'Erika', region: 1, portrait: 'assets/trainers/erika.png',
      team: [71, 114, 45] },
    { id: 'koga', name: 'Koga', region: 1, portrait: 'assets/trainers/koga.png',
      team: [109, 89, 110] },
    { id: 'sabrina', name: 'Sabrina', region: 1, portrait: 'assets/trainers/sabrina.png',
      team: [64, 122, 49, 65] },
    { id: 'blaine', name: 'Blaine', region: 1, portrait: 'assets/trainers/blaine.png',
      team: [58, 77, 78, 59] },
    { id: 'giovanni', name: 'Giovanni', region: 1, portrait: 'assets/trainers/giovanni.png',
      team: [111, 51, 31, 34] }
  ];
  const BY = {};
  for (const t of TRAINERS) BY[t.id] = t;

  function roster(region) {
    return TRAINERS.filter(t => t.region === (region | 0) && t.team && t.team.length);
  }

  function rollEncounter(region, rng) {
    const rnd = typeof rng === 'function' ? rng : Math.random;
    const list = roster(region);
    if (!list.length) return null;
    const trainer = list[Math.floor(rnd() * list.length)];
    const dex = trainer.team[Math.floor(rnd() * trainer.team.length)];
    return { trainer, dex };
  }

  function posterRow(dex) { return POSTER[dex | 0] || 0; }

  function weighted(opts, rnd) {
    const total = opts.reduce((a, o) => a + o.w, 0);
    let r = rnd() * total;
    for (const o of opts) { r -= o.w; if (r <= 0) return o; }
    return opts[opts.length - 1];
  }

  /** Fase de teste: gasta os pontos como cartas de subida, não como vitamina. */
  function buildKit(pl, mon, lv, rnd) {
    const maxDmg = pl.maxDmg || 2;
    const maxBuf = pl.maxBuf || 2;
    const maxStat = pl.maxStat || 3;
    const pool = G.Moves.poolFor(mon) || [];
    const atkPool = pool.filter(id => G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind !== 'buff');
    const bufPool = pool.filter(id => G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff');
    const attacks = [];
    const buffs = [];
    const stats = [];
    const moveSkill = (id, kind) => {
      const def = G.Moves.BY_ID[id];
      return { id, lvl: 1, max: (def && def.maxLvl) || 5, kind, evolved: false };
    };
    const start = G.startMoveOf && G.startMoveOf(mon.dex);
    const startDef = start && G.Moves.BY_ID[start];
    if (startDef && startDef.kind !== 'buff') attacks.push(moveSkill(start, 'atk'));
    else if (atkPool.length) attacks.push(moveSkill(atkPool[Math.floor(rnd() * atkPool.length)], 'atk'));

    const owned = () => new Set(attacks.concat(buffs).map(s => s.id));
    const have = () => attacks.map(a => G.Moves.BY_ID[a.id]);
    const statOk = s => {
      if (!s || s.id === 'heal') return false;
      if (!s.affects) return true;
      return s.affects.some(tag => have().some(m => G.Moves.hasTag(m, tag)));
    };
    const options = () => {
      const out = [];
      const has = owned();
      for (const id of atkPool) {
        if (!has.has(id) && attacks.length < maxDmg) out.push({ w: 10, go() { attacks.push(moveSkill(id, 'atk')); } });
      }
      for (const id of bufPool) {
        if (!has.has(id) && buffs.length < maxBuf) out.push({ w: 10, go() { buffs.push(moveSkill(id, 'buf')); } });
      }
      const taken = {};
      for (const s of stats) taken[s.id] = s.lvl;
      for (const s of attacks.concat(buffs)) {
        if (s.lvl < s.max) out.push({ w: 8, go() { s.lvl++; } });
        else if (!s.evolved && G.Moves.evoInfo) {
          const info = G.Moves.evoInfo(G.Moves.instance(s.id, s.lvl), taken);
          if (info && info.ready) out.push({ w: 40, go() { s.evolved = true; } });
        }
      }
      const full = attacks.length >= maxDmg && buffs.length >= maxBuf;
      for (const s of G.LevelUp.STATS) {
        if (!statOk(s)) continue;
        const cur = stats.find(x => x.id === s.id);
        const w = s.synW || (full ? 7 : 4);
        if (!cur) {
          if (stats.length < maxStat) out.push({ w, go() { stats.push({ id: s.id, lvl: 1, max: s.max || 10, kind: 'stat' }); } });
        } else if (cur.lvl < cur.max) out.push({ w, go() { cur.lvl++; } });
      }
      return out;
    };

    let left = lv;
    let guard = 0;
    while (left > 0 && guard++ < 20000) {
      const opts = options();
      if (!opts.length) break;
      weighted(opts, rnd).go();
      left--;
    }
    const vitamins = [];
    const list = (G.Vitamins && G.Vitamins.LIST) || [];
    while (left > 0 && list.length) {
      vitamins.push(list[Math.floor(rnd() * list.length)].id);
      left--;
    }
    return { lv, attacks, buffs, stats, vitamins, built: true };
  }

  /** Aplica uma carta de subida sem o efeito de evolução (som, anel, progresso). */
  function applyCard(pl, card) {
    if (!card || card.id === 'heal' || card.replace) return false;
    if (card.type === 'evo') {
      const m = (pl.moves || []).find(x => x.id === card.id);
      return !!(m && G.Moves.evolve(m));
    }
    if (!card.apply) return false;
    return card.apply(pl) !== false;
  }

  /**
   * Fase de teste: o jogador já está no nível final e recebe as cartas
   * que teria escolhido no caminho (ataque, melhoria, potencializador).
   * Baya Zidra e substituição não entram: o ponto tem de montar o kit.
   */
  function grantTestBuild(pl) {
    if (!pl || !G.LevelUp || !G.LevelUp.offer) return;
    const budget = Math.max(0, (pl.level || 1) - 1);
    let left = budget;
    let spins = 0;
    const cap = budget * 12 + 20;
    while (left > 0 && spins++ < cap) {
      const hand = G.LevelUp.offer(pl, 3) || [];
      const usable = hand.filter(c => c && c.id !== 'heal' && !c.replace);
      if (!usable.length) continue;
      const total = usable.reduce((a, c) => a + (c.w || 1), 0);
      let r = Math.random() * total;
      let card = usable[usable.length - 1];
      for (const c of usable) {
        r -= c.w || 1;
        if (r <= 0) { card = c; break; }
      }
      if (applyCard(pl, card)) left--;
    }
    pl.hp = pl.maxHp;
  }

  function rollKit(pl, mon, rng, built) {
    const rnd = typeof rng === 'function' ? rng : Math.random;
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const pickN = (arr, n) => {
      const c = arr.slice();
      const out = [];
      while (out.length < n && c.length) out.push(c.splice(Math.floor(rnd() * c.length), 1)[0]);
      return out;
    };
    const lv = G.U.clamp(Math.round((pl.level || 1) * (1.2 + rnd() * 0.3)), 1, 200);
    if (built) return buildKit(pl, mon, lv, rnd);
    const nAtk = (pl.dmgMoves || []).length;
    const nBuf = (pl.bufMoves || []).length;
    const nStat = Object.keys(pl.statLoad || {}).length;
    const pool = G.Moves.poolFor(mon) || [];
    const atkPool = pool.filter(id => G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind !== 'buff');
    const bufPool = pool.filter(id => G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff');
    const attacks = pickN(atkPool, nAtk).map(id => {
      const def = G.Moves.BY_ID[id];
      return { id, lvl: 1, max: def.maxLvl || 5, kind: 'atk' };
    });
    const buffs = pickN(bufPool, nBuf).map(id => {
      const def = G.Moves.BY_ID[id];
      return { id, lvl: 1, max: def.maxLvl || 5, kind: 'buf' };
    });
    const have = attacks.map(a => G.Moves.BY_ID[a.id]);
    const statPool = (G.LevelUp.STATS || []).filter(s => {
      if (!s || s.id === 'heal') return false;
      if (!s.affects) return true;
      return s.affects.some(tag => have.some(m => G.Moves.hasTag(m, tag)));
    });
    const stats = pickN(statPool, nStat).map(s => ({
      id: s.id, lvl: 1, max: s.max || 10, kind: 'stat'
    }));
    const skills = attacks.concat(buffs, stats);
    let left = lv;
    let guard = 0;
    while (left > 0 && guard++ < 20000) {
      const open = skills.filter(s => s.lvl < s.max);
      if (!open.length) break;
      pick(open).lvl++;
      left--;
    }
    const vitamins = [];
    const list = (G.Vitamins && G.Vitamins.LIST) || [];
    while (left > 0 && list.length) {
      vitamins.push(pick(list).id);
      left--;
    }
    return { lv, attacks, buffs, stats, vitamins };
  }

  return { TRAINERS, byId: BY, roster, rollEncounter, posterRow, rollKit, grantTestBuild };
})();
