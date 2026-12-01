/* ============ mastery.js — maestría por tipo (30 niveles) ============
 * Cada Pokémon jugable (forma inicial) puede ganar hasta 3 medallas por tipo,
 * con kills acumuladas del Pokémon: 1×, 2× y 4× killsForLevelUp(nivel del
 * tipo). Cada medalla da +1,0 nivel a ese tipo. El tipo secundario pide el
 * doble en cada medalla (2×, 4×, 8×: eficiencia del 50 %).
 * Buffs: de golpe (daño/recarga/crítico/resistencia) 100 % primario y 60 %
 * secundario; globales (stats, XP, evolución) 80 % primario + 40 % secundario.
 * pmasteryOver (barra extra antigua) ya no crece; se conserva lo ganado.
 */
G.Mastery = (() => {
  const MAX = 30, CAP = MAX * 10;
  /** Umbral legado: medallas antiguas se concedían a los 5.000. */
  const LEGACY_NEED = 5000;
  /** Intervalo mínimo entre usos de un movimiento (s). */
  const CD_TIME_MIN = 0.1;
  /** Tope de reducción de recarga (−75 % → cd × 0,25 como mucho). */
  const CD_MUL_MIN = 0.25;
  /** Las kills del tipo secundario valen la mitad: su umbral es el doble. */
  const SEC_NEED_MUL = 2;
  /** Medallas máximas por Pokémon y por tipo (kills acumuladas: 1×, 2×, 4× la base). */
  const MAX_MEDALS = 3;
  /** Peso de los buffs globales (stats, XP, evolución). */
  const W_GLOBAL_PRIM = 0.8, W_GLOBAL_SEC = 0.4;
  /** Peso de los buffs por tipo de golpe (daño, recarga, crítico, resistencia). */
  const W_TYPED_PRIM = 1, W_TYPED_SEC = 0.6;
  const PERKS = [
    { dmg: 0.02 }, { hp: 2 }, { se: 0.02 }, { pa: 0.3, sa: 0.3 }, { evo: 1 },
    { dmg: 0.02 }, { cdr: 0.03 }, { se: 0.02 }, { pa: 0.3, sa: 0.3 }, { slot: 1 },
    { dmg: 0.02 }, { df: 1 }, { se: 0.02 }, { xp: 0.05 }, { evo: 1 },
    { dmg: 0.03 }, { hp: 2 }, { se: 0.02 }, { spd: 1 }, { slot: 1 },
    { dmg: 0.03 }, { crit: 0.03 }, { se: 0.03 }, { sd: 1 }, { evo: 1 },
    { dmg: 0.03 }, { pa: 0.3, sa: 0.3 }, { se: 0.03 }, { dmg: 0.04 }, { slot: 1 }
  ];

  let runDex = 0, runBase = 0, runSeen = 0;

  /** Multiplicador de la medalla nº idx (0..2): 1×, 2×, 4×; el secundario, el doble. */
  function medalMul(sec, idx) { return (sec ? SEC_NEED_MUL : 1) * Math.pow(2, idx); }

  /** Medallas ganadas de un registro (admite el formato antiguo done/medalNeed). */
  function medalArr(rec, sec) {
    if (!rec) return [];
    const a = sec ? rec.sm : rec.pm;
    if (Array.isArray(a)) return a.slice(0, MAX_MEDALS).map(v => Math.max(0, v | 0));
    if (sec) return rec.doneSec ? [(rec.medalNeedSec | 0) || 3000] : [];
    return rec.done ? [(rec.medalNeed | 0) || LEGACY_NEED] : [];
  }

  function countRec(rec, sec) { return medalArr(rec, sec).length; }

  function normRec(rec) {
    rec.kills = Math.max(0, rec.kills | 0);
    rec.pm = medalArr(rec, false);
    rec.sm = medalArr(rec, true);
    rec.done = rec.pm.length ? (+rec.done || Date.now()) : 0;
    rec.doneSec = rec.sm.length ? (+rec.doneSec || Date.now()) : 0;
    delete rec.medalNeed; delete rec.medalNeedSec;
    return rec;
  }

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
    if (!s) return { kills: 0, done: 0, doneSec: 0, pm: [], sm: [] };
    s.pmastery = s.pmastery || {};
    const d = rootOf(dex);
    const rec = s.pmastery[d];
    if (rec && typeof rec === 'object') return normRec(rec);
    return (s.pmastery[d] = { kills: 0, done: 0, doneSec: 0, pm: [], sm: [] });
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
      const p = G.DEX_BY && G.DEX_BY[d];
      if (!rec || !p || !p.types) continue;
      const a = countRec(rec, false), b = countRec(rec, true);
      if (a) xp[p.types[0]] = (xp[p.types[0]] || 0) + 10 * a;
      if (b && p.types[1]) xp[p.types[1]] = (xp[p.types[1]] || 0) + 10 * b;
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



  function secTypeOf(dex) {
    const p = G.DEX_BY && G.DEX_BY[rootOf(dex)];
    return (p && p.types && p.types[1]) || null;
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

  const GLOBAL_KEYS = ['hp', 'pa', 'sa', 'df', 'sd', 'spd', 'xp'];

  /** Buffs globales del compañero: 80 % del primario + 40 % del secundario. */
  function blendedMods(mon) {
    const t = (mon && mon.types) || [];
    const a = modsOf(t[0]);
    if (!t[1]) return a;
    const b = modsOf(t[1]);
    const out = emptyMods();
    for (const k of GLOBAL_KEYS) out[k] = a[k] * W_GLOBAL_PRIM + b[k] * W_GLOBAL_SEC;
    out.evo = Math.round(a.evo * W_GLOBAL_PRIM + b.evo * W_GLOBAL_SEC);
    out.slots = a.slots;
    return out;
  }

  /** Buffs por tipo de golpe de la run: { tipo: {dmg, cdr, crit, se} }. */
  function typedMods(mon) {
    const t = (mon && mon.types) || [];
    const out = {};
    const put = (type, w) => {
      if (!type) return;
      const m = modsOf(type);
      out[type] = { dmg: m.dmg * w, cdr: m.cdr * w, crit: m.crit * w, se: m.se * w };
    };
    put(t[0], W_TYPED_PRIM);
    if (t[1] && t[1] !== t[0]) put(t[1], W_TYPED_SEC);
    return out;
  }

  /** Buff `key` del tipo `type` para el jugador de la run (0 si no aplica). */
  function typed(pl, type, key) {
    if (!pl || !type || pl.masteryOn === false || !pl.masteryBy) return 0;
    const m = pl.masteryBy[type];
    return (m && m[key]) || 0;
  }

  /** Resistencia: mejor valor entre los tipos del compañero cuyas debilidades incluyen `atkType`. */
  function seAgainst(pl, atkType) {
    if (!pl || !atkType || pl.masteryOn === false || !pl.masteryBy || !G.Types.seAgainst) return 0;
    let best = 0;
    for (const t of Object.keys(pl.masteryBy)) {
      const v = pl.masteryBy[t].se || 0;
      if (v > best && G.Types.seAgainst(t).indexOf(atkType) >= 0) best = v;
    }
    return best;
  }


  /** Kills acumuladas que pide la medalla nº idx (0..2) de ese tipo con el nivel actual. */
  function needFor(s, dex, sec, idx) {
    const p = G.DEX_BY && G.DEX_BY[rootOf(dex)];
    const t = p && p.types && (sec ? p.types[1] : p.types[0]);
    return t ? killsForLevelUp(levelOfSave(s, t)) * medalMul(sec, idx) : 0;
  }

  function medalsOf(dex, sec) { return countRec(of(dex), sec); }

  /** Divisorias de la barra: umbral de cada una de las 3 medallas (las ganadas, congeladas). */
  function progressMarks(dex, sec) {
    const root = G.DEX_BY && G.DEX_BY[rootOf(dex)];
    const type = root && root.types && (sec ? root.types[1] : root.types[0]);
    if (!type) return null;
    const rec = of(dex), arr = sec ? rec.sm : rec.pm, s = save();
    const marks = [];
    let top = 0;
    for (let i = 0; i < MAX_MEDALS; i++) {
      top = Math.max(top, i < arr.length ? arr[i] : needFor(s, dex, sec, i));
      marks.push(top);
    }
    return { type, marks, count: arr.length, lv: level(type), done: arr.length > 0 };
  }

  /** Kills que pide la siguiente medalla (0 si ya tiene las 3). */
  function nextNeed(dex, sec) {
    const pm = progressMarks(dex, sec);
    return pm && pm.count < MAX_MEDALS ? pm.marks[pm.count] : 0;
  }
  function medalNeed(dex) { return nextNeed(dex, false); }
  function medalNeedSec(dex) { return nextNeed(dex, true); }

  /** Concede la medalla siguiente de ese tipo y avisa de los niveles que sube. */
  function awardMedal(dex, sec, need, gained) {
    const rec = of(dex), arr = sec ? rec.sm : rec.pm;
    const p = G.DEX_BY && G.DEX_BY[rootOf(dex)];
    const t = p && p.types && (sec ? p.types[1] : p.types[0]);
    if (!t) return;
    const before = level(t);
    arr.push(need);
    if (sec) rec.doneSec = rec.doneSec || Date.now();
    else rec.done = rec.done || Date.now();
    recompute();
    const lv = level(t);
    if (lv > before) gained.push({ type: t, lv });
    if (!sec && arr.length === 1) {
      const name = p.name || ('#' + dex);
      toast(G.I18n ? G.I18n.f('¡Maestría de {x}!', name) : ('¡Maestría de ' + name + '!'));
    }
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

  /** Huecos de Trait según una partida concreta `s` (sanitize corre antes de que G.DB.save exista). */
  function slotsOfSave(s, dex) {
    const p = G.DEX_BY && G.DEX_BY[dex];
    if (!p) return 1;
    const lv = levelOfSave(s, p.types[0]);
    let n = 1;
    for (let i = 0; i < lv; i++) if (PERKS[i] && PERKS[i].slot) n++;
    return n;
  }

  function addBase(st, mon) {
    if (!st || !mon) return st;
    const m = blendedMods(mon);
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
    const drop = mon ? (blendedMods(mon).evo || 0) : 0;
    return Math.max(8, at - drop);
  }

  function typeName(t) { return (G.U.TYPE_NAME && G.U.TYPE_NAME[t]) || t; }


  function toast(msg) {
    if (G.UI && G.UI.toast) G.UI.toast(msg, 2800);
    if (G.Audio && G.Audio.sfx) G.Audio.sfx('confirm');
  }



  function step(dex, prev, next) {
    if (next <= prev) return;
    const gained = [];
    let any = false;
    for (const sec of [false, true]) {
      if (sec && !secTypeOf(dex)) continue;
      // OJO: of() (normRec) REEMPLAZA rec.pm/rec.sm por una copia cada vez que se llama, y awardMedal() lo
      // llama. Antes se guardaba `arr` fuera del bucle: awardMedal empujaba la medalla a OTRO array, `arr.length`
      // no crecía nunca y el bucle no acababa (la pestaña se colgaba al llegar a las 1.500 victorias).
      // Ahora se relee el array en cada vuelta y hay un tope de vueltas.
      for (let guard = 0; guard < MAX_MEDALS; guard++) {
        const cur = of(dex), arr = sec ? cur.sm : cur.pm;
        if (arr.length >= MAX_MEDALS) break;
        const need = needFor(save(), dex, sec, arr.length);
        if (!(need > 0 && next >= need)) break;
        awardMedal(dex, sec, need, gained);
        any = true;
      }
    }
    for (const g of gained) {
      toast(G.I18n ? G.I18n.f('¡Maestría de {x} Nv. {x}!', typeName(g.type), g.lv)
        : ('¡Maestría de ' + typeName(g.type) + ' Nv. ' + g.lv + '!'));
    }
    if (any && G.DB && G.DB.commit) G.DB.commit(true);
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
    // Sólo se anota el contador. Los buffs de maestría de la run son un retrato tomado al empezar (applyRun),
    // así que una medalla a mitad de partida no cambia nada en ella: las medallas se conceden de una vez en endRun.
    // (Antes se evaluaba en CADA muerte: coste en la ruta más caliente y el cuelgue por el bucle de step().)
    runSeen = pl.kills | 0;
  }

  function endRun(pl) {
    if (!pl) return;
    const dex = runDex || rootOf(pl.dex);
    const rec = of(dex);
    const gained = pl.kills | 0;
    step(dex, runBase, runBase + gained);
    rec.kills = runBase + gained;
    runDex = 0; runBase = 0; runSeen = 0;
  }

  /** Run cortada (aba cerrada, fallo) recuperada desde el checkpoint: se suman sus kills y se conceden las medallas. */
  function applyKills(dex, kills) {
    const n = Math.max(0, kills | 0);
    if (!n || !dex) return;
    const rec = of(dex), base = rec.kills | 0;
    step(dex, base, base + n);
    of(dex).kills = base + n;
  }

  function applyRun(pl) {
    if (!pl || !combatOn()) return;
    const type = (pl.mon.types || [])[0];
    const by = typedMods(pl.mon);
    pl.masteryOn = true;
    pl.masteryType = type;
    pl.masteryBy = by;
    const m = by[type] || {};
    pl.masteryDmg = m.dmg || 0;
    pl.masterySe = m.se || 0;
    pl.masteryCdr = m.cdr || 0;
    pl.masteryCrit = m.crit || 0;
    const xp = blendedMods(pl.mon).xp;
    if (xp) pl.xpMul *= (1 + xp);
  }

  function moveCdMul(pl, m) {
    let k = (pl && pl.cdMul) || 1;
    const r = m ? typed(pl, m.type, 'cdr') : 0;
    if (r) k *= (1 - r);
    return Math.max(CD_MUL_MIN, k) * ((pl && pl.fxCd) || 1);     // fxCd: X Velocidad (ítem activo)
  }

  function cdMulFor(pl) {
    return Math.max(CD_MUL_MIN, (pl && pl.cdMul) || 1) * ((pl && pl.fxCd) || 1);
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
    for (const d of Object.keys(s.pmastery)) n += countRec(s.pmastery[d], false) + countRec(s.pmastery[d], true);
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
    normRec(rec);
    const out = { kills: rec.kills, done: rec.done ? +rec.done : 0 };
    if (rec.doneSec) out.doneSec = +rec.doneSec;
    if (rec.pm.length) out.pm = rec.pm;
    if (rec.sm.length) out.sm = rec.sm;
    return out;
  }

  function grantPending(s) {
    let guard = 0;
    while (guard++ < 800) {
      rebuildXp(s);
      let granted = false;
      for (const d of Object.keys(s.pmastery || {})) {
        const rec = s.pmastery[d];
        if (!rec || (G.DEX_BY && !G.DEX_BY[d])) continue;
        normRec(rec);
        for (const sec of [false, true]) {
          const arr = sec ? rec.sm : rec.pm;
          if (arr.length >= MAX_MEDALS) continue;
          const need = needFor(s, d, sec, arr.length);
          if (need > 0 && (rec.kills | 0) >= need) {
            arr.push(need);
            if (sec) rec.doneSec = rec.doneSec || Date.now(); else rec.done = rec.done || Date.now();
            granted = true;
            break;
          }
        }
        if (granted) break;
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

  function mergeRec(a, b) {
    a = a || {}; b = b || {};
    const out = { kills: Math.max(a.kills | 0, b.kills | 0), done: a.done || b.done || 0 };
    const doneSec = a.doneSec || b.doneSec || 0;
    if (doneSec) out.doneSec = doneSec;
    for (const sec of [false, true]) {
      const x = medalArr(a, sec), y = medalArr(b, sec);
      const m = y.length > x.length ? y : x;
      if (m.length) out[sec ? 'sm' : 'pm'] = m;
    }
    return out;
  }

  function mergeInto(r, older) {
    r.pmastery = r.pmastery || {};
    for (const d of Object.keys(older.pmastery || {})) {
      r.pmastery[d] = mergeRec(r.pmastery[d], older.pmastery[d]);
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
    types, combatOn, of, level, xpOf, modsOf, perkAt, perkLabel, slotsOf, slotsOfSave,
    progressMarks, blendedMods, typedMods, typed, seAgainst, medalNeedSec, secTypeOf,
    MAX_MEDALS, medalMul, medalsOf, nextNeed, mergeRec,
    addBase, evoNeed, killsOf, roster, totalLevels, medalCount,
    applyRun, beginRun, onKill, endRun, applyKills, moveCdMul, cdMulFor, CD_TIME_MIN, CD_MUL_MIN,
    recompute, sanitize, mergeInto, rebuildXp,
    killsForLevelUp, medalNeed
  };
})();
