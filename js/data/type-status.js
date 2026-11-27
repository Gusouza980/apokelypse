/* ============ type-status.js — estado de cada tipo de ataque ============
 * Água (soak): +dano elétrico e ataques do inimigo mais lentos.
 * Fogo, veneno e inseto seguem em burn / poison / infest.
 * Os outros tipos (menos Normal, Fantasma e Dragão) aplicam um estado
 * ao acertar. Fantasma e Dragão são regras de dano em combat.js.
 *
 * Códigos de rede (G.Coop.status): 
 *   k soak · l leech · q para · c cold · v vuln · o root
 *   w blind · x conf · h healCut · r break · y weak · g shatter · d wound
 *
 * Terra: «Anclado» (root, cap 6, 4 s) alimenta la regla del tipo: groundMul = 1 + 0,05·k·acumulaciones (dressHit de combat.js).
 *   `root: n` del golpe = acumulaciones por golpe; `seismK: 2` = golpe sísmico (la regla vale el doble).
 * Psíquico (docs/ataques/psiquico-fichas.md, «Mente Quebrada»): «Confusión» (conf, cap 6, 3,5 s) alimenta la regla del tipo:
 *   psychicMul = 1 + 0,04·k·acumulaciones (dressHit de combat.js). `conf: n` del golpe = acumulaciones por golpe (0 = no siembra);
 *   `reap: n` gasta hasta n acumulaciones (+12 % cada una); `mindK` = k (2 en golpes mentales pesados). Al LLEGAR a 6: Desvarío
 *   (G.Combat.desvario, combat-psychic.js). `hitCtx` = { pl, m, dmg } del golpe que está aplicando la Confusión.
 * Dragão: «Herida» (wound, 4 s, não acumula). Só a aplicam os golpes com `wound` (combat-dragon.js); a regra do tipo
 * (dragonMul) lê o alvo como se tivesse perdido +25 % de vida a mais. Não entra em BY_TYPE (não passa pelo onHit).
 */
G.TypeStatus = (() => {
  const BY_TYPE = {
    water: 'soak', electric: 'para', grass: 'leech', ice: 'cold',
    fighting: 'vuln', ground: 'root', flying: 'blind', psychic: 'conf',
    rock: 'shatter', dark: 'healCut', steel: 'break', fairy: 'weak'
  };
  const APPLY = {
    soak: 'applySoak', para: 'applyPara', leech: 'applyLeech', cold: 'applyCold',
    vuln: 'applyVuln', root: 'applyRoot', blind: 'applyBlind', conf: 'applyConf',
    shatter: 'applyShatter', healCut: 'applyHealCut', break: 'applyBreak', weak: 'applyWeak'
  };
  const NET = {
    soak: 'k', leech: 'l', para: 'q', cold: 'c', vuln: 'v', root: 'o',
    blind: 'w', conf: 'x', healCut: 'h', break: 'r', weak: 'y', shatter: 'g', wound: 'd'
  };
  const FIELD = {
    soak:    { cap: 6, dur: 4,    half: ['grass'] },
    para:    { cap: 8, dur: 3.5,  immune: ['electric'] },
    leech:   { cap: 6, dur: 4,    half: ['grass'] },
    cold:    { cap: 8, dur: 3,    half: ['ice'] },
    vuln:    { cap: 8, dur: 3,    half: ['fighting'] },
    root:    { cap: 6, dur: 4,    immune: ['ground'] },
    blind:   { cap: 6, dur: 4,    half: ['flying'] },
    conf:    { cap: 6, dur: 3.5,  immune: ['psychic'] },
    shatter: { cap: 6, dur: 5,    half: [] },
    healCut: { cap: 8, dur: 5,    half: ['dark'] },
    break:   { cap: 6, dur: 4,    immune: ['steel'] },
    weak:    { cap: 6, dur: 4,    half: ['fairy'] },
    wound:   { cap: 1, dur: 4 }
  };
  const KEYS = Object.keys(FIELD);
  const BIT = {
    soak: 1, para: 2, leech: 4, cold: 8, vuln: 16, root: 32, blind: 64,
    conf: 128, shatter: 256, healCut: 512, break: 1024, weak: 2048, freeze: 4096, wound: 8192
  };
  // Ordem de desenho: os três primeiros que estiverem ativos.
  const DRAW = [
    { id: 'freeze', pri: 100, bit: BIT.freeze, field: 'freezeT' },
    { id: 'conf', pri: 90, bit: BIT.conf, field: 'conf' },
    { id: 'para', pri: 80, bit: BIT.para, field: 'para' },
    { id: 'cold', pri: 70, bit: BIT.cold, field: 'cold' },
    { id: 'leech', pri: 60, bit: BIT.leech, field: 'leech' },
    { id: 'shatter', pri: 55, bit: BIT.shatter, field: 'shatter' },
    { id: 'vuln', pri: 50, bit: BIT.vuln, field: 'vuln' },
    { id: 'healCut', pri: 45, bit: BIT.healCut, field: 'healCut' },
    { id: 'blind', pri: 40, bit: BIT.blind, field: 'blind' },
    { id: 'root', pri: 35, bit: BIT.root, field: 'root' },
    { id: 'soak', pri: 30, bit: BIT.soak, field: 'soak' },
    { id: 'break', pri: 25, bit: BIT.break, field: 'break' },
    { id: 'wound', pri: 42, bit: BIT.wound, field: 'wound' },
    { id: 'weak', pri: 20, bit: BIT.weak, field: 'weak' }
  ];
  let burstDepth = 0;
  let hitCtx = null;          // Psíquico: { pl, m, dmg } del golpe que aplica la Confusión ahora (Desvarío lo lee)
  let durAdd = 0;             // Psíquico: segundos extra de Confusión de este golpe (Masa Cósmica, Mente abierta)

  function typesOf(e) {
    return (e && (e.types || (e.mon && e.mon.types))) || [];
  }
  function hasType(e, t) { return typesOf(e).indexOf(t) >= 0; }

  function resistStacks(e, key, stacks) {
    const spec = FIELD[key];
    if (!spec || !(stacks > 0)) return 0;
    const ts = typesOf(e);
    if (spec.immune && spec.immune.some(t => ts.indexOf(t) >= 0)) return 0;
    if (spec.half && spec.half.some(t => ts.indexOf(t) >= 0)) return Math.max(0, Math.ceil(stacks * 0.5));
    return stacks;
  }

  function init(e) {
    if (!e) return;
    for (const k of KEYS) { e[k] = 0; e[k + 'T'] = 0; }
    e.leechTick = 0;
    e.freezeT = 0;
    e.brittle = 0;
    e.shatterPool = 0;
    e._shatterCd = 0;
    e._confStep = 0;
    e._confAng = 0;
    e.desvT = 0; e._desvCd = 0; e._confHold = 0;
  }

  function applyLocal(e, key, stacks) {
    const spec = FIELD[key];
    if (!e || !spec || e.dead) return;
    const n = resistStacks(e, key, stacks || 1);
    if (n <= 0) return;
    const prev = e[key] || 0;
    e[key] = Math.min(spec.cap, prev + n);
    e[key + 'T'] = spec.dur + (key === 'conf' ? durAdd : 0);
    if (key === 'conf' && prev < spec.cap && e.conf >= spec.cap && G.Combat && G.Combat.desvario) G.Combat.desvario(e, hitCtx);
    if (key === 'para' && prev < spec.cap && e.para >= spec.cap && e.applyStun) {
      let dur = 0.28;
      if (e.boss || e.judge || e.finale) dur *= 0.35;
      e.applyStun(dur);
    }
    if (key === 'cold' && prev < spec.cap && e.cold >= spec.cap) {
      let dur = 0.45;
      if (e.boss || e.judge || e.finale) dur *= 0.35;
      e.freezeT = Math.max(e.freezeT || 0, dur);
      e.brittle = 1;
    }
    if (key === 'shatter' && e.shatter >= spec.cap) tryShatter(e);
  }

  function onHit(pl, e, m, stacks, ph) {
    if (!m || !e || e.dead || e.uid || m.kind === 'buff') return;
    const key = BY_TYPE[m.type];
    if (!key || !(stacks > 0)) return;
    const fn = e[APPLY[key]];
    if (!fn) return;
    // Psíquico: `conf: n` = acumulaciones por golpe (por defecto 1; 0 no siembra); la vuelta del Psicocorte (ph.back) no siembra.
    if (key === 'conf') {
      const n = m.conf != null ? m.conf : 1;
      if (!(n > 0) || (ph && ph.back && m.reapBack)) return;
      stacks = stacks * n + (pl && G.Combat && G.Combat.confAdd ? G.Combat.confAdd(pl, stacks) : 0);
      const prevCtx = hitCtx, prevDur = durAdd;
      hitCtx = { pl, m, dmg: e._lastDmg || 0 };
      durAdd = pl && G.Combat && G.Combat.confDurAdd ? G.Combat.confDurAdd(pl) : 0;
      try { fn.call(e, stacks); } finally { hitCtx = prevCtx; durAdd = prevDur; }
      return;
    }
    // Tierra: `root: n` = acumulaciones de Anclado por golpe (por defecto 1); Chapoteo Lodo suma `rootAdd` por acumulación (combat-ground.js).
    if (key === 'root') stacks = stacks * (m.root > 0 ? m.root : 1) + (pl && G.Combat && G.Combat.rootAdd ? G.Combat.rootAdd(pl, stacks) : 0);
    fn.call(e, stacks);
  }

  function netCode(key) { return NET[key] || ''; }
  function keyOfCode(code) {
    for (const k in NET) if (NET[k] === code) return k;
    return '';
  }

  function hasDot(e) {
    return !!(e && ((e.burn > 0) || (e.poison > 0) || (e.leech > 0)));
  }
  function ghostDotMul(e) { return hasDot(e) || (e && e.hexCurse > 0) ? 1.22 : 1; }
  /** ¿Tiene Herida? (en el cliente de coop llega sólo como bit del instantáneo) */
  function isWounded(e) { return !!(e && (e.wound > 0 || (e.net && (e.net.st2 & BIT.wound)))); }
  /** Vida perdida 0..1 para la regla del Dragão; la Herida suma +25 % (tope 1). También es el criterio de la mira `prey`. */
  function dragonLost(e) {
    if (!e || !(e.maxHp > 0)) return 0;
    const lost = 1 - Math.max(0, e.hp) / e.maxHp;
    return Math.max(0, Math.min(1, lost + (isWounded(e) ? 0.25 : 0)));
  }
  /** Dragão: daño × (1 + 0,75 × k × vida perdida). `k` (woundK del golpe) vale 2 en Furia Dragón. */
  function dragonMul(e, k = 1) {
    if (!e || !(e.maxHp > 0)) return 1;
    return 1 + 0.75 * (k > 0 ? k : 1) * dragonLost(e);
  }
  /** Tierra: daño × (1 + 0,05 × k × acumulaciones de Anclado). `k` = seismK del golpe (1 normal, 2 sísmico: máx ×1,60 contra ×1,30). */
  function groundMul(e, k = 1) {
    if (!e || !(e.root > 0)) return 1;
    return 1 + 0.05 * (k > 0 ? k : 1) * e.root;
  }
  /** Psíquico: daño × (1 + 0,04 × k × acumulaciones de Confusión). `k` = mindK del golpe (+ Masa Cósmica): normal ×1,24 máx., mental ×1,48. */
  function psychicMul(e, k = 1) {
    if (!e || !(e.conf > 0)) return 1;
    return 1 + 0.04 * (k > 0 ? k : 1) * e.conf;
  }
  /** Psíquico: siembra `n` de Confusión con contexto de golpe (Desvarío necesita saber quién y con qué daño). */
  function seedConf(e, n, ctx, dur) {
    if (!e || e.dead || !(n > 0)) return;
    const prevCtx = hitCtx, prevDur = durAdd;
    hitCtx = ctx || null; durAdd = dur || 0;
    try { e.applyConf(n); } finally { hitCtx = prevCtx; durAdd = prevDur; }
  }
  function soakElectricMul(e) {
    if (!e || !(e.soak > 0)) return 1;
    return 1 + Math.min(0.48, 0.08 * e.soak);
  }
  /** Ritmo dos ataques do inimigo. 1 = normal; 6 cargas de água = 0,52. */
  function atkRate(e) {
    if (!e || !(e.soak > 0)) return 1;
    return Math.max(0.52, 1 - Math.min(0.48, 0.08 * e.soak));
  }
  function damageTakenMul(e, mtype, cat) {
    if (!e) return 1;
    let k = 1;
    if (e.vuln > 0) k *= 1 + 0.04 * e.vuln;
    if (e.brittle && (mtype === 'rock' || cat === 'physical')) {
      k *= 1.25;
      e.brittle = 0;
    }
    return k;
  }
  function healMul(e) {
    if (!e || !(e.healCut > 0)) return 1;
    return Math.max(0.2, 1 - 0.1 * e.healCut);
  }
  function outgoingMul(e) {
    if (!e || !(e.weak > 0)) return 1;
    return Math.max(0.55, 1 - 0.08 * e.weak);
  }
  function knockMul(e) {
    if (!e || !(e.root > 0)) return 1;
    return 1 + 0.12 * e.root;
  }
  function shieldAbsorbMul(e) {
    if (!e || !(e.break > 0)) return 1;
    return Math.max(0.28, 1 - 0.12 * e.break);
  }
  function shieldDurMul(e) {
    if (!e || !(e.break > 0)) return 1;
    return Math.max(0.1, 1 - 0.15 * e.break);
  }
  function slowAdd(e) {
    if (!e) return 0;
    let s = 0;
    if (e.para > 0) s += 0.04 * e.para;
    if (e.cold > 0) s += 0.05 * e.cold;
    if (e.root > 0) s += 0.06 * e.root;
    return s;
  }
  function confOff(e, dt) {
    if (!e || !(e.conf > 0)) return 0;
    e._confStep = (e._confStep || 0) - dt;
    if (e.desvT > 0) {                          // Desvarío: dirección entera al azar cada 0,3 s
      if (e._confStep <= 0) { e._confStep = 0.3; e._confAng = (Math.random() * 2 - 1) * Math.PI; }
      return e._confAng || 0;
    }
    if (e._confStep <= 0) {
      e._confStep = 0.35;
      const mag = 0.25 + 0.08 * e.conf;
      e._confAng = (Math.random() < 0.5 ? -1 : 1) * mag;
    }
    return e._confAng || 0;
  }

  function tryShatter(e) {
    if (!e || e._shatterBurst || e._shatterCd > 0 || burstDepth >= 2) return;
    if (!(e.shatter > 0) && !(e.shatterPool > 0)) return;
    const capDmg = e.maxHp * 0.15;
    const full = e.shatter >= 6 || e.shatterPool >= e.maxHp * 0.08;
    if (!full || !(e.shatterPool > 0)) return;
    const dmg = Math.min(capDmg, e.shatterPool);
    e.shatterPool = 0;
    e.shatter = 0;
    e.shatterT = 0;
    e._shatterCd = 0.3;
    if (!(dmg > 0) || !G.EnemyMgr) return;
    burstDepth++;
    e._shatterBurst = true;
    const credit = e._credit;
    try {
      if (G.FX) {
        G.FX.ring(e.x, e.y, e.r || 8, 55, '#c8b48a', 0.35, 4);
        G.FX.burst(e.x, e.y - (e.bodyH || 16) * 0.4, '#e6d2a8', 14, 170);
      }
      const near = G.EnemyMgr.queryCircle(e.x, e.y, 55);
      for (const o of near) {
        if (!o || o === e || o.dead || o.capturable) continue;
        o._credit = credit;
        try {
          const dealt = o.hurt(dmg, '#c8b48a', o.x - e.x, o.y - e.y, 30) || 0;
          if (dealt > 0 && G.DmgMeter) G.DmgMeter.note(credit, 'shatter', dealt);
        } finally { o._credit = null; }
      }
    } finally {
      e._shatterBurst = false;
      burstDepth--;
    }
  }

  function noteDamage(e, taken) {
    if (!e || e._shatterBurst || !(e.shatter > 0) || !(taken > 0)) return;
    let share = 0.12;
    if (hasType(e, 'rock')) share *= 0.5;
    e.shatterPool = (e.shatterPool || 0) + taken * share;
    tryShatter(e);
  }

  function tick(e, dt, pl) {
    if (!e || e.dead || e.remote || !(dt > 0)) return;
    if (e._shatterCd > 0) e._shatterCd -= dt;
    if (e._desvCd > 0) e._desvCd -= dt;
    if (e.desvT > 0 && G.Combat && G.Combat.desvTick) G.Combat.desvTick(e, dt);
    // Psíquico: el reloj de la Confusión no corre en Desvarío ni dentro de Espacio Raro (_confHold)
    if (e._confHold > 0) { e._confHold -= dt; if (e.conf > 0) e.confT += dt; }
    else if (e.desvT > 0 && e.conf > 0) e.confT += dt;
    for (const k of KEYS) {
      if (!(e[k] > 0)) continue;
      e[k + 'T'] -= dt;
      if (e[k + 'T'] <= 0) {
        e[k] = 0;
        e[k + 'T'] = 0;
        if (k === 'shatter') e.shatterPool = 0;
      }
    }
    if (e.freezeT > 0) {
      e.freezeT -= dt;
      if (e.freezeT <= 0) {
        e.freezeT = 0;
        if (G.FX && G.Camera && G.Camera.sees(e.x, e.y, 0)) {
          G.FX.spark(e.x, e.y - (e.bodyH || 16) * 0.45, '#e8f7ff', 0, -1, 6);
        }
      }
    }
    if (e.leech > 0) {
      e.leechTick -= dt;
      if (e.leechTick <= 0) {
        e.leechTick = 0.55;
        const lvl = pl && pl.level ? pl.level : 1;
        const dmg = 0.9 * e.leech * (1 + 0.06 * lvl);
        if (G.DmgMeter) G.DmgMeter.note(pl, 'leech', dmg);
        e._credit = pl;
        try { e.hurt(dmg, '#7dffb0'); }
        finally { e._credit = null; }
        if (pl && !pl.dead && pl.heal) pl.heal(dmg * 0.5);
        if (pl && G.FX && G.Camera && G.Camera.sees(e.x, e.y, 40)) {
          G.FX.twinkle(e.x, e.y - (e.bodyH || 16) * 0.5);
          G.FX.spark(e.x, e.y - (e.bodyH || 12) * 0.3, '#97e36c',
            (pl.x - e.x) / 80, (pl.y - e.y) / 80, 3);
        }
      }
    }
  }

  function active(e, field, bit) {
    if (!e) return false;
    if (field === 'freezeT') {
      if (e.freezeT > 0) return true;
    } else if (e[field] > 0) return true;
    return !!(e.net && (e.net.st2 & bit));
  }

  function pack(e) {
    if (!e) return 0;
    let b = 0;
    if (e.soak > 0) b |= BIT.soak;
    if (e.para > 0) b |= BIT.para;
    if (e.leech > 0) b |= BIT.leech;
    if (e.cold > 0) b |= BIT.cold;
    if (e.vuln > 0) b |= BIT.vuln;
    if (e.root > 0) b |= BIT.root;
    if (e.blind > 0) b |= BIT.blind;
    if (e.conf > 0) b |= BIT.conf;
    if (e.shatter > 0) b |= BIT.shatter;
    if (e.healCut > 0) b |= BIT.healCut;
    if (e.break > 0) b |= BIT.break;
    if (e.weak > 0) b |= BIT.weak;
    if (e.wound > 0) b |= BIT.wound;
    if (e.freezeT > 0) b |= BIT.freeze;
    return b;
  }

  function drawOverlays(ctx, e) {
    if (!e || !G.VFX) return;
    const time = performance.now() / 1000 + (e.bob || 0);
    const hits = [];
    for (const d of DRAW) {
      if (!active(e, d.field, d.bit)) continue;
      if (d.id === 'cold' && active(e, 'freezeT', BIT.freeze)) continue;
      hits.push(d);
    }
    hits.sort((a, b) => b.pri - a.pri);
    const y = e.y - (e.bodyH || 20) * 0.45;
    for (let i = 0; i < hits.length && i < 3; i++) {
      const id = hits[i].id === 'freeze' ? 'cold' : hits[i].id;
      const fn = G.VFX['drawStatus' + id.charAt(0).toUpperCase() + id.slice(1)];
      if (!fn) continue;
      fn(ctx, e.x, id === 'root' || id === 'soak' ? e.y : y, time, {
        stacks: e[hits[i].field] || 3,
        freeze: hits[i].id === 'freeze',
        r: e.r || 14,
        bodyH: e.bodyH || 28,
        healer: e.behavior === 'healer' || e.champ === 'heal'
      });
    }
  }

  return {
    BY_TYPE, NET, BIT, FIELD,
    init, clear: init, applyLocal, onHit, netCode, keyOfCode,
    hasDot, ghostDotMul, dragonMul, groundMul, psychicMul, seedConf, dragonLost, isWounded, soakElectricMul, atkRate, damageTakenMul,
    healMul, outgoingMul, knockMul, shieldAbsorbMul, shieldDurMul, slowAdd, confOff,
    noteDamage, tick, pack, drawOverlays
  };
})();
