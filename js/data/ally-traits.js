/* ============ ally-traits.js — vínculos del ayudante (buffean al jugador) ============
 * Distinto de G.Traits (Emblemas de especie). No se guarda: sólo mientras el
 * ayudante está en el equipo de la run.
 */
G.AllyTraits = (() => {
  const ALLY_RARITY = ['Común', 'Inusual', 'Raro', 'Legendario'];
  const ALLY_RARITY_W = [70, 22, 7, 1];
  const TRAIT_RARITY = ['Común', 'Inusual', 'Raro', 'Épico', 'Legendario'];
  const TRAIT_RARITY_W = [60, 25, 11, 3, 1];
  const TYPES = () => Object.keys(G.U.TYPE_NAME);
  const LAYER_A = { hp: 1, atk: 1, spd: 1, cdr: 1, area: 1, xp: 1, coins: 1, dr: 1, shots: 1, orbit: 1 };

  const FAM = [
    { id: 'hp',      min: 0, vals: [30, 45, 60, 80, 100],               name: 'Vínculo Vital {x}',              desc: '+{x} de vida.' },
    { id: 'atk',     min: 0, vals: [0.08, 0.14, 0.21, 0.28, 0.35],      name: 'Vínculo del Puño {x}',           desc: '+{x}% de daño.' },
    { id: 'spd',     min: 0, vals: [0.03, 0.04, 0.06, 0.09, 0.14],      name: 'Vínculo del Corredor {x}',       desc: '+{x}% de velocidad.' },
    { id: 'typeAtk', min: 0, type: 1, vals: [0.09, 0.14, 0.20, 0.28, 0.38], name: 'Vínculo del {x} {x}',       desc: '+{x}% de daño de tipo {x}.' },
    { id: 'typeDef', min: 0, type: 1, vals: [0.09, 0.14, 0.20, 0.28, 0.38], name: 'Vínculo frente al {x} {x}', desc: '-{x}% de daño recibido de tipo {x}.' },
    { id: 'cdr',     min: 1, vals: [null, 0.05, 0.09, 0.14, 0.20],      name: 'Vínculo de los Reflejos {x}',    desc: '-{x}% de recarga.' },
    { id: 'area',    min: 1, vals: [null, 0.05, 0.08, 0.13, 0.20],      name: 'Vínculo de la Onda {x}',         desc: '+{x}% de área de ataque.' },
    { id: 'xp',      min: 2, vals: [null, null, 0.08, 0.12, 0.18],      name: 'Vínculo del Aprendiz {x}',       desc: '+{x}% de experiencia.' },
    { id: 'coins',   min: 2, vals: [null, null, 0.08, 0.12, 0.18],      name: 'Vínculo de la Fortuna {x}',      desc: '+{x}% de Pokémonedas.' },
    { id: 'dr',      min: 2, vals: [null, null, 0.05, 0.09, 0.14],      name: 'Vínculo de la Coraza {x}',       desc: '+{x}% de reducción de daño.' },
    { id: 'learn',   min: 2, move: 1, w: 2, vals: [null, null, 1, 1, 1], name: 'Tutor: {x}',                   desc: 'Puedes aprender {x} al subir de nivel.' },
    { id: 'crit',    min: 3, vals: [null, null, null, 0.04, 0.07],      name: 'Vínculo Crítico {x}',            desc: '+{x}% de críticos.' },
    { id: 'double',  min: 3, vals: [null, null, null, 0.04, 0.08],      name: 'Vínculo Doble {x}',              desc: '+{x}% de elegir dos cartas.' },
    { id: 'slotDmg', min: 4, vals: [null, null, null, null, 1],          name: 'Vínculo del Arsenal',            desc: '+1 hueco de ataque.' },
    { id: 'slotBuf', min: 4, vals: [null, null, null, null, 1],          name: 'Vínculo del Aura',               desc: '+1 hueco de potenciador.' },
    { id: 'slotStat',min: 4, vals: [null, null, null, null, 1],          name: 'Vínculo del Saco',               desc: '+1 hueco de mejora.' },
    { id: 'shots',   min: 4, vals: [null, null, null, null, 1],          name: 'Vínculo de la Andanada',         desc: '+1 proyectil.' },
    { id: 'orbit',   min: 4, vals: [null, null, null, null, 1],          name: 'Vínculo Orbital',                desc: '+1 orbe en ataques que giran.' },
    { id: 'shiny',   min: 4, vals: [null, null, null, null, 0.2 / 4096], name: 'Vínculo Brillante',             desc: '+0,2/4096 de shiny salvaje.' }
  ];
  const BY = {};
  for (const f of FAM) BY[f.id] = f;

  let force = null;

  function pickWeighted(weights) {
    let t = 0;
    for (const w of weights) t += w;
    let x = Math.random() * t;
    for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x <= 0) return i; }
    return 0;
  }
  function shiftLv(key) {
    return (G.Trainer && G.Trainer.run && G.Trainer.run[key]) | 0;
  }
  function shiftWeights(base, levels, step) {
    const w = base.slice();
    const n = Math.max(0, Math.min(5, levels | 0));
    if (!n || w.length < 2) return w;
    const pool = n * (step == null ? 0.03 : step) * 100;
    const take = Math.min(pool, Math.max(0, w[0] - 5));
    if (!take) return w;
    w[0] -= take;
    const share = take / (w.length - 1);
    for (let i = 1; i < w.length; i++) w[i] += share;
    return w;
  }
  function allyRarityWeights() { return shiftWeights(ALLY_RARITY_W, shiftLv('allyTierShift')); }
  function traitRarityWeights() { return shiftWeights(TRAIT_RARITY_W, shiftLv('allyTraitShift')); }
  function pickFam(pool) {
    let t = 0;
    for (const f of pool) t += f.w || 1;
    let x = Math.random() * t;
    for (const f of pool) { x -= (f.w || 1); if (x <= 0) return f; }
    return pool[0];
  }
  function rarityName(r) { return ALLY_RARITY[r] || ALLY_RARITY[0]; }
  function traitRarityName(r) { return TRAIT_RARITY[r] || TRAIT_RARITY[0]; }
  function allyCssR(r) { return r >= 3 ? 5 : (r | 0) + 1; }
  function pct(v) { return Math.round(v * 100); }

  function makeId(fam, type, move, r) {
    if (move) return fam + ':' + move + ':' + r;
    if (type) return fam + ':' + type + ':' + r;
    return fam + ':' + r;
  }

  function parse(id) {
    if (!id || typeof id !== 'string') return null;
    const p = id.split(':');
    let fam, extra = null, r;
    if (p.length === 3) { fam = p[0]; extra = p[1]; r = +p[2]; }
    else if (p.length === 2) { fam = p[0]; r = +p[1]; }
    else return null;
    const f = BY[fam];
    if (!f || r < f.min || r > 4 || f.vals[r] == null) return null;
    let type = null, move = null;
    if (f.type) {
      if (!extra || !G.U.TYPE_NAME[extra]) return null;
      type = extra;
    } else if (f.move) {
      if (!extra || !G.Moves || !G.Moves.BY_ID[extra]) return null;
      move = extra;
    } else if (extra) return null;
    return { id, fam: f, type, move, r, v: f.vals[r] };
  }

  function dupKey(t) {
    if (t.fam.id === 'learn') return 'learn:' + t.move;
    if (t.type) return t.fam.id + ':' + t.type;
    return t.fam.id;
  }

  function tutorPool(allyMon, playerMon, usedMoves) {
    if (!G.Moves || !allyMon) return [];
    const mine = G.Moves.poolFor(allyMon).filter(id => {
      const d = G.Moves.BY_ID[id];
      return d && d.kind !== 'buff';
    });
    const playerSet = new Set(playerMon && G.Moves.poolFor(playerMon) || []);
    return mine.filter(id => !playerSet.has(id) && !usedMoves.has(id));
  }

  function moveName(id) {
    const d = G.Moves && G.Moves.BY_ID[id];
    return d ? (G.I18n ? G.I18n.t(d.name) : d.name) : id;
  }

  function name(id) {
    const t = typeof id === 'string' ? parse(id) : id;
    if (!t) return '';
    const f = t.fam;
    if (f.id === 'learn') return G.I18n.f(f.name, moveName(t.move));
    if (f.name.indexOf('{x}') < 0) return G.I18n.t(f.name);
    const rare = G.I18n.t(traitRarityName(t.r));
    if (t.type) return G.I18n.f(f.name, G.I18n.t(G.U.TYPE_NAME[t.type]), rare);
    return G.I18n.f(f.name, rare);
  }

  function desc(id) {
    const t = typeof id === 'string' ? parse(id) : id;
    if (!t) return '';
    const f = t.fam;
    if (f.id === 'hp') return G.I18n.f(f.desc, t.v);
    if (f.id === 'learn') return G.I18n.f(f.desc, moveName(t.move));
    if (f.id === 'shiny' || f.id === 'orbit' || f.id.indexOf('slot') === 0 || f.id === 'shots') return G.I18n.t(f.desc);
    if (f.type) return G.I18n.f(f.desc, pct(t.v), G.I18n.t(G.U.TYPE_NAME[t.type]));
    return G.I18n.f(f.desc, pct(t.v));
  }

  function rollAllyRarity() {
    if (force && force.allyR != null) {
      const r = Math.max(0, Math.min(3, force.allyR | 0));
      return { r, nTraits: r + 1 };
    }
    const r = pickWeighted(allyRarityWeights());
    return { r, nTraits: r + 1 };
  }

  function rollTrait(r, ctx) {
    const used = ctx && ctx.usedIds ? ctx.usedIds : new Set();
    const tw = traitRarityWeights();
    const startR = r == null ? pickWeighted(tw) : r;
    for (let n = 0; n < 16; n++) {
      const rr = n === 0 ? startR : pickWeighted(tw);
      const pool = FAM.filter(f => f.min <= rr && f.vals[rr] != null);
      if (!pool.length) continue;
      const f = pickFam(pool);
      let type = null, move = null;
      if (f.type) type = G.U.pick(TYPES());
      if (f.move) {
        const usedMoves = new Set();
        used.forEach(k => { if (k.indexOf('learn:') === 0) usedMoves.add(k.slice(6)); });
        const extra = tutorPool(ctx && ctx.allyMon, ctx && ctx.playerMon, usedMoves);
        if (!extra.length) continue;
        move = G.U.pick(extra);
      }
      const t = parse(makeId(f.id, type, move, rr));
      if (!t) continue;
      if (used.has(dupKey(t))) continue;
      return t;
    }
    return null;
  }

  function rollLoad(allyMon, playerMon, allyR) {
    const forced = force;
    force = null;
    if (forced && forced.ids && forced.ids.length) return forced.ids.slice();
    const n = allyR && typeof allyR === 'object'
      ? (allyR.nTraits || ((allyR.r | 0) + 1))
      : ((allyR | 0) + 1);
    const used = new Set();
    const ids = [];
    const ctx = { allyMon, playerMon, usedIds: used };
    for (let i = 0; i < n; i++) {
      const t = rollTrait(null, ctx);
      if (!t) continue;
      ids.push(t.id);
      used.add(dupKey(t));
    }
    return ids;
  }

  function mul(pl, key, factor, sign) {
    if (!pl || !factor) return;
    if (sign > 0) pl[key] *= factor;
    else pl[key] /= factor;
  }

  function applyOne(pl, t, sign, fromRebuild) {
    if (!pl || !t) return;
    const k = t.fam.id;
    if (fromRebuild && !LAYER_A[k]) return;
    const v = t.v;
    if (k === 'hp') {
      pl.maxHp += sign * v;
      if (sign > 0 && !fromRebuild) pl.hp += v;
      pl.hp = Math.min(pl.maxHp, Math.max(1, pl.hp));
      return;
    }
    if (k === 'atk') { mul(pl, 'atkMul', 1 + v, sign); return; }
    if (k === 'spd') { mul(pl, 'spdMul', 1 + v, sign); return; }
    if (k === 'cdr') { mul(pl, 'cdMul', 1 - v, sign); return; }
    if (k === 'area') { mul(pl, 'radiusMul', 1 + v, sign); return; }
    if (k === 'xp') { mul(pl, 'xpMul', 1 + v, sign); return; }
    if (k === 'coins') { mul(pl, 'coinMul', 1 + v, sign); return; }
    if (k === 'dr') {
      if (sign > 0) pl.dmgReduce = Math.min(0.7, (pl.dmgReduce || 0) + v);
      else pl.dmgReduce = Math.max(0, (pl.dmgReduce || 0) - v);
      return;
    }
    if (k === 'crit') {
      pl.critChance = (pl.critChance || 0) + sign * v;
      return;
    }
    if (k === 'shots') {
      pl.countAdd = (pl.countAdd || 0) + sign * v;
      return;
    }
    if (k === 'orbit') {
      pl.orbitAdd = (pl.orbitAdd || 0) + sign * v;
      return;
    }
    if (k === 'slotDmg') { pl.maxDmg += sign * v; return; }
    if (k === 'slotBuf') { pl.maxBuf += sign * v; return; }
    if (k === 'slotStat') { pl.maxStat += sign * v; return; }
    if (k === 'typeAtk') {
      pl.traitAtkType = pl.traitAtkType || {};
      pl.traitAtkType[t.type] = (pl.traitAtkType[t.type] || 0) + sign * v;
      return;
    }
    if (k === 'typeDef') {
      pl.traitDefType = pl.traitDefType || {};
      pl.traitDefType[t.type] = (pl.traitDefType[t.type] || 0) + sign * v;
      return;
    }
    if (k === 'learn') {
      pl.allyLearnMoves = pl.allyLearnMoves instanceof Set ? pl.allyLearnMoves : new Set();
      if (sign > 0) pl.allyLearnMoves.add(t.move);
      else pl.allyLearnMoves.delete(t.move);
      return;
    }
    if (G.Trainer && G.Trainer.run) {
      if (k === 'shiny') G.Trainer.run.shinyBonus = (G.Trainer.run.shinyBonus || 0) + sign * v;
      if (k === 'double') G.Trainer.run.double = (G.Trainer.run.double || 0) + sign * v;
    }
  }

  function apply(pl, ids, sign, opts) {
    if (!pl || !ids || !ids.length || !sign) return;
    const fromRebuild = !!(opts && opts.fromRebuild);
    for (const id of ids) {
      const t = parse(id);
      if (t) applyOne(pl, t, sign, fromRebuild);
    }
  }

  function collectAllyIds() {
    const ids = [];
    if (!G.RunAllies) return ids;
    for (const a of G.RunAllies.allies) {
      for (const id of a.allyTraits || []) ids.push(id);
    }
    return ids;
  }

  function refreshLearn(pl) {
    if (!pl) return;
    const s = new Set();
    if (G.RunAllies) {
      for (const a of G.RunAllies.allies) {
        for (const id of a.allyTraits || []) {
          const t = parse(id);
          if (t && t.fam.id === 'learn' && t.move) s.add(t.move);
        }
      }
    }
    pl.allyLearnMoves = s;
  }

  function afterRebuild(pl) {
    const ids = collectAllyIds();
    if (!ids.length) return;
    apply(pl, ids, +1, { fromRebuild: true });
  }

  function chipHtml(id) {
    const t = parse(id);
    if (!t) return '';
    return `<div class="trait-chip r${t.r + 1}" tabindex="0">`
      + `<b>${name(t)}</b>`
      + `<span class="trait-tip">${desc(t)}</span></div>`;
  }

  function bindChip(root) {
    if (G.Traits && G.Traits.bindChip) G.Traits.bindChip(root);
    else if (root) {
      root.querySelectorAll('.trait-chip').forEach(el => {
        el.onclick = e => { e.stopPropagation(); el.classList.toggle('open'); };
      });
    }
  }

  function hasLegendaryTrait(ids) {
    for (const id of ids || []) {
      const t = parse(id);
      if (t && t.r >= 4) return true;
    }
    return false;
  }

  return {
    ALLY_RARITY, FAM, parse, name, desc, apply, afterRebuild, refreshLearn,
    rollAllyRarity, rollLoad, rollTrait, chipHtml, bindChip, rarityName,
    traitRarityName, allyCssR, hasLegendaryTrait, collectAllyIds,
    shiftWeights, allyRarityWeights, traitRarityWeights,
    debugForce(spec) { force = spec || null; }
  };
})();
