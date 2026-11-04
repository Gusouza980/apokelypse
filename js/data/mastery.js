/* ============ mastery.js — maestría por tipo (30 niveles) ============
 * Cada Pokémon jugable (forma inicial) completa UNA medalla al llegar a
 * killsForLevelUp(nivel actual del tipo primario). Eso da +1,0 al tipo
 * primario y +0,3 al secundario.
 * Los buffs de combate usan sólo el tipo primario del compañero.
 * Si un tipo no puede llegar a 30 con medallas nuevas, las runs con
 * Pokémon que ya tienen la medalla llenan una barra extra (mismos umbrales).
 */
G.Mastery = (() => {
  const MAX = 30, CAP = MAX * 10;
  /** Umbral legado: medallas antiguas se concedían a los 5.000. */
  const LEGACY_NEED = 5000;
  /** Intervalo mínimo entre usos de un movimiento (s). */
  const CD_TIME_MIN = 0.1;
  /** Tope de reducción de recarga (−75 % → cd × 0,25 como mucho). */
  const CD_MUL_MIN = 0.25;
  const PERKS = [
    { dmg: 0.02 }, { hp: 2 }, { se: 0.02 }, { pa: 0.3, sa: 0.3 }, { evo: 1 },
    { dmg: 0.02 }, { cdr: 0.03 }, { se: 0.02 }, { pa: 0.3, sa: 0.3 }, { slot: 1 },
    { dmg: 0.02 }, { df: 1 }, { se: 0.02 }, { xp: 0.05 }, { evo: 1 },
    { dmg: 0.03 }, { hp: 2 }, { se: 0.02 }, { spd: 1 }, { slot: 1 },
    { dmg: 0.03 }, { crit: 0.03 }, { se: 0.03 }, { sd: 1 }, { evo: 1 },
    { dmg: 0.03 }, { pa: 0.3, sa: 0.3 }, { se: 0.03 }, { dmg: 0.04 }, { slot: 1 }
  ];

  let runDex = 0, runBase = 0, runSeen = 0;

  function types() { return Object.keys(G.U.TYPE_NAME); }
  function rootOf(dex) { return G.Evo ? G.Evo.rootOf(+dex) : +dex; }
  function save() { return G.DB && G.DB.save; }
  function combatOn() { return !(G.Tiers && G.Tiers.run && G.Tiers.run.pvp); }

  function killsForLevelUp(fromLevel) {
    const next = (fromLevel | 0) + 1;
    if (next <= 10) return 1500;
    if (next <= 20) return 3000;
    return 4500;
  }

  function emptyMods() {
    return { hp: 0, pa: 0, sa: 0, df: 0, sd: 0, spd: 0, dmg: 0, se: 0, evo: 0, cdr: 0, xp: 0, crit: 0, slots: 1 };
  }

  function of(dex) {
    const s = save();
    if (!s) return { kills: 0, done: 0 };
    s.pmastery = s.pmastery || {};
    const d = rootOf(dex);
    const rec = s.pmastery[d];
    if (rec && typeof rec === 'object') {
      rec.kills = Math.max(0, rec.kills | 0);
      rec.done = rec.done ? +rec.done : 0;
      if (rec.medalNeed) rec.medalNeed = rec.medalNeed | 0;
      return rec;
    }
    return (s.pmastery[d] = { kills: 0, done: 0 });
  }

  function xpOf(type) {
    const s = save();
    return Math.max(0, Math.min(CAP, ((s && s.pmasteryXp) || {})[type] | 0));
  }

  function level(type) { return Math.min(MAX, Math.floor(xpOf(type) / 10)); }

  function levelOfSave(s, type) {
    return Math.min(MAX, Math.floor((((s && s.pmasteryXp) || {})[type] | 0) / 10));
  }

  function overOf(type) {
    const s = save();
    return Math.max(0, ((s && s.pmasteryOver) || {})[type] | 0);
  }

  function setOver(type, n) {
    const s = save();
    if (!s || !type) return;
    s.pmasteryOver = s.pmasteryOver || {};
    s.pmasteryOver[type] = Math.max(0, n | 0);
  }

  function consumeOver(kills, startLevel) {
    const start = Math.max(0, Math.min(MAX, startLevel | 0));
    let left = Math.max(0, kills | 0);
    let lv = start;
    while (lv < MAX) {
      const need = killsForLevelUp(lv);
      if (left < need) return { levels: lv - start, remain: left, need, lv };
      left -= need;
      lv++;
    }
    return { levels: MAX - start, remain: 0, need: 0, lv: MAX };
  }

  function medalXpMap(s) {
    const xp = {};
    s.pmastery = s.pmastery || {};
    for (const d of Object.keys(s.pmastery)) {
      const rec = s.pmastery[d];
      if (!rec || !rec.done) continue;
      const p = G.DEX_BY && G.DEX_BY[d];
      if (!p || !p.types) continue;
      xp[p.types[0]] = (xp[p.types[0]] || 0) + 10;
      if (p.types[1]) xp[p.types[1]] = (xp[p.types[1]] || 0) + 3;
    }
    return xp;
  }

  function rebuildXp(s) {
    if (!s) return;
    const xp = medalXpMap(s);
    s.pmasteryOver = s.pmasteryOver || {};
    for (const t of types()) {
      const medalLv = Math.min(MAX, Math.floor((xp[t] || 0) / 10));
      const extra = consumeOver(s.pmasteryOver[t] | 0, medalLv);
      if (extra.levels) xp[t] = (xp[t] || 0) + extra.levels * 10;
      if (xp[t]) xp[t] = Math.min(CAP, xp[t]);
      else delete xp[t];
    }
    s.pmasteryXp = xp;
  }

  function recompute() { rebuildXp(save()); }

  function medalNeedOn(s, dex) {
    const p = G.DEX_BY && G.DEX_BY[rootOf(dex)];
    const t = p && p.types && p.types[0];
    return killsForLevelUp(t ? levelOfSave(s, t) : 0);
  }

  function medalNeed(dex) { return medalNeedOn(save(), dex); }

  function medalCutoff(rec, dex) {
    if (rec && rec.medalNeed > 0) return rec.medalNeed | 0;
    if (rec && rec.done) return LEGACY_NEED;
    return medalNeed(dex);
  }

  function overProgress(type) {
    const s = save();
    if (!type || !s) return { cur: 0, need: killsForLevelUp(0), lv: 0 };
    const medalLv = Math.min(MAX, Math.floor((medalXpMap(s)[type] || 0) / 10));
    if (level(type) >= MAX) return { cur: 0, need: 0, lv: MAX };
    const extra = consumeOver((s.pmasteryOver && s.pmasteryOver[type]) | 0, medalLv);
    return { cur: extra.remain, need: extra.need, lv: extra.lv };
  }

  function modsOf(type) {
    const out = emptyMods();
    if (!type) return out;
    const lv = level(type);
    for (let i = 0; i < lv; i++) {
      const p = PERKS[i];
      if (!p) continue;
      if (p.slot) out.slots += 1;
      for (const k of ['hp', 'pa', 'sa', 'df', 'sd', 'spd', 'dmg', 'se', 'evo', 'cdr', 'xp', 'crit']) {
        if (p[k]) out[k] += p[k];
      }
    }
    return out;
  }

  function perkAt(n) { return PERKS[n - 1] || null; }

  function pct(v) { return Math.round(v * 100); }

  function statPlus(v) {
    const n = +v;
    const s = n % 1 ? n.toFixed(1).replace('.', ',') : String(n | 0);
    return '+' + s;
  }

  function perkLabel(n) {
    const p = perkAt(n);
    if (!p) return '';
    if (p.slot) return 'Nuevo hueco de Trait';
    if (p.dmg) return '+' + pct(p.dmg) + '% de daño de ese tipo';
    if (p.se) return '+' + pct(p.se) + '% de resistencia frente a sus debilidades';
    if (p.hp) return '+' + p.hp + ' de PS al stat base';
    if (p.pa && p.sa) return statPlus(p.pa) + ' de Ataque y Ataque Especial al stat base';
    if (p.pa) return statPlus(p.pa) + ' de Ataque al stat base';
    if (p.sa) return statPlus(p.sa) + ' de Ataque Especial al stat base';
    if (p.df) return '+' + p.df + ' de Defensa al stat base';
    if (p.sd) return '+' + p.sd + ' de Defensa Especial al stat base';
    if (p.spd) return '+' + p.spd + ' de Velocidad al stat base';
    if (p.evo) return '−' + p.evo + ' al nivel de evolución';
    if (p.cdr) return '−' + pct(p.cdr) + '% de recarga de golpes de ese tipo';
    if (p.xp) return '+' + pct(p.xp) + '% de experiencia';
    if (p.crit) return '+' + pct(p.crit) + '% de crítico en golpes de ese tipo';
    return '';
  }

  function slotsOf(dex) {
    const p = G.DEX_BY && G.DEX_BY[dex];
    if (!p) return 1;
    return modsOf(p.types[0]).slots;
  }

  function addBase(st, mon) {
    if (!st || !mon) return st;
    const m = modsOf((mon.types || [])[0]);
    const pa = (st.pa != null ? st.pa : st.atk) + (m.pa || 0);
    const sa = (st.sa != null ? st.sa : st.atk) + (m.sa || 0);
    return {
      hp: st.hp + (m.hp || 0),
      pa, sa,
      atk: Math.round(Math.max(pa, sa) * 100) / 100,
      df: (st.df || 75) + (m.df || 0),
      sd: (st.sd || 75) + (m.sd || 0),
      spd: st.spd + (m.spd || 0)
    };
  }

  function evoNeed(at, mon) {
    if (!at) return 0;
    const drop = mon ? (modsOf((mon.types || [])[0]).evo || 0) : 0;
    return Math.max(8, at - drop);
  }

  function typeName(t) { return (G.U.TYPE_NAME && G.U.TYPE_NAME[t]) || t; }

  function canOverflow(type) {
    if (!type || level(type) >= MAX) return false;
    const s = save();
    if (!s) return false;
    for (const d of Object.keys(s.owned || {})) {
      if (G.Evo && !G.Evo.isRoot(+d)) continue;
      const p = G.DEX_BY && G.DEX_BY[d];
      if (!p || !p.types || p.types.indexOf(type) < 0) continue;
      const rec = (s.pmastery || {})[d];
      if (!rec || !rec.done) return false;
    }
    return true;
  }

  function toast(msg) {
    if (G.UI && G.UI.toast) G.UI.toast(msg, 2800);
    if (G.Audio && G.Audio.sfx) G.Audio.sfx('confirm');
  }

  function addOverKills(type, n, gained) {
    if (!type || n <= 0 || level(type) >= MAX || !canOverflow(type)) return;
    const before = level(type);
    setOver(type, overOf(type) + n);
    recompute();
    const after = level(type);
    if (after > before) gained.push({ type, lv: after });
  }

  function grantMedal(dex, gained, silent) {
    const rec = of(dex);
    rec.done = rec.done || Date.now();
    const p = G.DEX_BY && G.DEX_BY[rootOf(dex)];
    if (!p) return;
    const before = {};
    for (const t of p.types) before[t] = level(t);
    recompute();
    for (const t of p.types) {
      const lv = level(t);
      if (lv > before[t]) gained.push({ type: t, lv });
    }
    if (silent) return;
    const name = p.name || ('#' + dex);
    toast(G.I18n ? G.I18n.f('¡Maestría de {x}!', name) : ('¡Maestría de ' + name + '!'));
  }

  function step(dex, prev, next, typesNow) {
    if (next <= prev) return;
    const rec = of(dex);
    const gained = [];
    const hadMedal = !!rec.done;
    const need = medalCutoff(rec, dex);
    if (!rec.done && next >= need && prev < need) {
      rec.medalNeed = need;
      grantMedal(dex, gained);
    }
    const cutoff = rec.medalNeed || need;
    if (rec.done && next > cutoff) {
      const postA = Math.max(0, Math.max(prev, cutoff) - cutoff);
      const postB = Math.max(0, next - cutoff);
      const types = (typesNow && typesNow.length) ? typesNow : ((G.DEX_BY[rootOf(dex)] || {}).types || []);
      if (types[0]) addOverKills(types[0], postB - postA, gained);
      if (types[1]) {
        const add = Math.ceil(postB * 0.3) - Math.ceil(postA * 0.3);
        if (add) addOverKills(types[1], add, gained);
      }
    }
    for (const g of gained) {
      toast(G.I18n ? G.I18n.f('¡Maestría de {x} Nv. {x}!', typeName(g.type), g.lv)
        : ('¡Maestría de ' + typeName(g.type) + ' Nv. ' + g.lv + '!'));
    }
    if ((!hadMedal && rec.done) || gained.length) {
      if (G.DB && G.DB.commit) G.DB.commit(true);
    }
  }

  function beginRun(pl) {
    if (!pl) return;
    runDex = rootOf(pl.dex);
    runBase = of(runDex).kills;
    runSeen = 0;
  }

  function onKill(pl) {
    if (!pl || pl.remote) return;
    if (G.Watch && G.Watch.viewing) return;
    if (!runDex) beginRun(pl);
    runSeen = pl.kills | 0;
    step(runDex, runBase + runSeen - 1, runBase + runSeen, pl.mon && pl.mon.types);
  }

  function endRun(pl) {
    if (!pl) return;
    const dex = runDex || rootOf(pl.dex);
    const rec = of(dex);
    const gained = pl.kills | 0;
    if (runSeen < gained) step(dex, runBase + runSeen, runBase + gained, pl.mon && pl.mon.types);
    rec.kills = runBase + gained;
    runDex = 0; runBase = 0; runSeen = 0;
  }

  function applyRun(pl) {
    if (!pl || !combatOn()) return;
    const type = (pl.mon.types || [])[0];
    const m = modsOf(type);
    pl.masteryOn = true;
    pl.masteryType = type;
    pl.masteryDmg = m.dmg || 0;
    pl.masterySe = m.se || 0;
    pl.masteryCdr = m.cdr || 0;
    pl.masteryCrit = m.crit || 0;
    if (m.xp) pl.xpMul *= (1 + m.xp);
  }

  function moveCdMul(pl, m) {
    let k = (pl && pl.cdMul) || 1;
    if (pl && m && pl.masteryCdr && pl.masteryOn !== false && m.type === (pl.masteryType || (pl.mon && pl.mon.types[0]))) {
      k *= (1 - pl.masteryCdr);
    }
    return Math.max(CD_MUL_MIN, k);
  }

  function cdMulFor(pl) {
    return Math.max(CD_MUL_MIN, (pl && pl.cdMul) || 1);
  }

  function totalLevels() {
    let n = 0;
    for (const t of types()) n += level(t);
    return n;
  }

  function medalCount() {
    const s = save();
    if (!s || !s.pmastery) return 0;
    let n = 0;
    for (const d of Object.keys(s.pmastery)) if (s.pmastery[d] && s.pmastery[d].done) n++;
    return n;
  }

  function killsOf(dex) {
    const rec = of(dex);
    if (runDex && rootOf(dex) === runDex && G.Game && G.Game.player)
      return rec.kills + (G.Game.player.kills | 0);
    return rec.kills;
  }

  function roster(type) {
    const s = save();
    const prim = [], sec = [];
    if (!s || !type) return { prim, sec };
    for (const p of G.DEX) {
      if (G.Evo && !G.Evo.isRoot(p.dex)) continue;
      if (!s.owned[p.dex]) continue;
      if (p.types[0] === type) prim.push(p);
      else if (p.types[1] === type) sec.push(p);
    }
    return { prim, sec };
  }

  function packRec(rec) {
    const out = { kills: Math.max(0, rec.kills | 0), done: rec.done ? +rec.done : 0 };
    if (rec.medalNeed > 0) out.medalNeed = rec.medalNeed | 0;
    return out;
  }

  function grantPending(s) {
    let guard = 0;
    while (guard++ < 400) {
      rebuildXp(s);
      let granted = false;
      for (const d of Object.keys(s.pmastery || {})) {
        const rec = s.pmastery[d];
        if (!rec || rec.done) continue;
        if (G.DEX_BY && !G.DEX_BY[d]) continue;
        const need = medalNeedOn(s, d);
        if ((rec.kills | 0) >= need) {
          rec.done = rec.done || Date.now();
          rec.medalNeed = need;
          granted = true;
          break;
        }
      }
      if (!granted) break;
    }
    rebuildXp(s);
  }

  function sanitize(s) {
    if (!s) return;
    if (!s.pmastery || typeof s.pmastery !== 'object') s.pmastery = {};
    if (!s.pmasteryXp || typeof s.pmasteryXp !== 'object') s.pmasteryXp = {};
    if (!s.pmasteryOver || typeof s.pmasteryOver !== 'object') s.pmasteryOver = {};
    for (const d of Object.keys(s.pmastery)) {
      if (G.DEX_BY && !G.DEX_BY[d]) { delete s.pmastery[d]; continue; }
      const rec = s.pmastery[d];
      if (!rec || typeof rec !== 'object') { delete s.pmastery[d]; continue; }
      s.pmastery[d] = packRec(rec);
    }
    const ok = Object.create(null);
    for (const t of types()) ok[t] = 1;
    for (const t of Object.keys(s.pmasteryOver)) {
      if (!ok[t]) { delete s.pmasteryOver[t]; continue; }
      s.pmasteryOver[t] = Math.max(0, s.pmasteryOver[t] | 0);
    }
    grantPending(s);
  }

  function mergeInto(r, older) {
    r.pmastery = r.pmastery || {};
    for (const d of Object.keys(older.pmastery || {})) {
      const a = r.pmastery[d] || { kills: 0, done: 0 };
      const b = older.pmastery[d] || { kills: 0, done: 0 };
      const rec = { kills: Math.max(a.kills | 0, b.kills | 0), done: a.done || b.done || 0 };
      const need = (a.medalNeed | 0) || (b.medalNeed | 0);
      if (need) rec.medalNeed = need;
      r.pmastery[d] = rec;
    }
    r.pmasteryOver = r.pmasteryOver || {};
    for (const t of Object.keys(older.pmasteryOver || {})) {
      r.pmasteryOver[t] = Math.max(r.pmasteryOver[t] | 0, older.pmasteryOver[t] | 0);
    }
    grantPending(r);
  }

  return {
    MAX, PERKS,
    NEED: 1500,
    types, combatOn, of, level, xpOf, overOf, modsOf, perkAt, perkLabel, slotsOf,
    addBase, evoNeed, canOverflow, killsOf, roster, totalLevels, medalCount,
    applyRun, beginRun, onKill, endRun, moveCdMul, cdMulFor, CD_TIME_MIN, CD_MUL_MIN,
    recompute, sanitize, mergeInto, rebuildXp,
    killsForLevelUp, medalNeed, overProgress
  };
})();
