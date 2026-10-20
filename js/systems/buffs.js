/* ============ buffs.js — potenciadores con aura de equipo ============
 * Cada unidad guarda fuentes PERSONALES por movimiento (stacks, duración).
 * El valor efectivo es el mejor fuente de esa skill dentro del radio del
 * que la lanza: no se suman stacks de dos Harden. Canales distintos (AT
 * físico y regen) sí conviven; el mismo canal (dos DEFs) también usa max.
 */
G.Buffs = (() => {
  const RADIUS = 200;
  const STATS = ['atk', 'patk', 'satk', 'spd', 'def', 'regen'];

  function emptyBuffs() {
    return {
      atk: { n: 0, t: 0, amount: 0 },
      patk: { n: 0, t: 0, amount: 0 },
      satk: { n: 0, t: 0, amount: 0 },
      spd: { n: 0, t: 0, amount: 0 },
      def: { n: 0, t: 0, amount: 0 },
      regen: { n: 0, t: 0, amount: 0 },
      typeBoost: {},
      defType: {}
    };
  }

  function cloneMap(m) {
    if (!m) return null;
    const o = {};
    for (const k in m) o[k] = m[k];
    return o;
  }

  function sumMap(m) {
    if (!m) return 0;
    let s = 0;
    for (const k in m) s += +m[k] || 0;
    return s;
  }

  function moveStats(m) {
    if (m.stats) return cloneMap(m.stats);
    if (m.stat && m.amount) return { [m.stat]: m.amount };
    return {};
  }

  function radius(unit) {
    return RADIUS * (unit && unit.radiusMul > 0 ? unit.radiusMul : 1);
  }

  function living() {
    const out = [];
    if (G.Game && G.Game.everyone) {
      for (const p of G.Game.everyone()) if (p && !p.dead) out.push(p);
    }
    const allies = G.RunAllies && G.RunAllies.allies;
    if (allies) for (const a of allies) if (a && !a.dead) out.push(a);
    return out;
  }

  function inAura(caster, unit) {
    if (!caster || !unit || caster.dead) return false;
    if (caster === unit) return true;
    const r = radius(caster);
    return G.U.dist2(caster.x, caster.y, unit.x, unit.y) <= r * r;
  }

  function wxMul(src) {
    if (!src.wx) return 1;
    const cur = G.Weather && G.Weather.current;
    if (!cur) return 1;
    const m = src.wx[cur.kind];
    return m != null ? m : 1;
  }

  function tickPersonal(unit, dt) {
    if (!unit || !unit.buffSrc) return;
    for (const id in unit.buffSrc) {
      const s = unit.buffSrc[id];
      if (s.n <= 0) continue;
      s.t -= dt;
      s.age = (s.age || 0) + dt;
      if (s.t <= 0) { s.n = 0; s.age = 0; }
    }
  }

  function bestSources(unit) {
    const best = {};
    for (const caster of living()) {
      const srcs = caster.buffSrc;
      if (!srcs) continue;
      const near = inAura(caster, unit);
      for (const id in srcs) {
        const s = srcs[id];
        if (!s || s.n <= 0) continue;
        if (!near) continue;
        const score = s.n * (s.potency || 0);
        const prev = best[id];
        if (!prev || score > prev.score) best[id] = { src: s, score };
      }
    }
    return best;
  }

  function recompute(unit) {
    if (!unit) return;
    const out = emptyBuffs();
    const best = bestSources(unit);
    for (const id in best) {
      const src = best[id].src;
      const wx = wxMul(src);
      const delayed = src.delay && (src.age || 0) < src.delay;
      if (src.stats) {
        for (const stat in src.stats) {
          if (delayed && stat === 'regen') continue;
          const amount = src.stats[stat] * wx;
          const val = src.n * amount;
          const slot = out[stat];
          if (!slot) continue;
          if (val > slot.n * slot.amount) {
            slot.n = src.n;
            slot.amount = amount;
            slot.t = src.t;
          }
        }
      }
      if (src.typeBoost) {
        for (const t in src.typeBoost) {
          const v = src.n * src.typeBoost[t] * wx;
          if (v > (out.typeBoost[t] || 0)) out.typeBoost[t] = v;
        }
      }
      if (src.defType) {
        for (const t in src.defType) {
          const v = src.n * src.defType[t] * wx;
          if (v > (out.defType[t] || 0)) out.defType[t] = v;
        }
      }
    }
    unit.buffs = out;
  }

  function tick(unit, dt) {
    tickPersonal(unit, dt);
    recompute(unit);
  }

  function cast(unit, m, opt) {
    if (!unit || !m || unit.dead) return;
    if (!unit.buffSrc) unit.buffSrc = {};
    const stats = moveStats(m);
    const typeBoost = cloneMap(m.typeBoost);
    const defType = cloneMap(m.defType);
    const potency = sumMap(stats) + sumMap(typeBoost) + sumMap(defType) + (m.amount && !m.stats && !m.stat ? m.amount : 0);
    let src = unit.buffSrc[m.id];
    if (!src) src = unit.buffSrc[m.id] = { id: m.id, n: 0, t: 0, age: 0 };
    const wasOff = src.n <= 0;
    src.n = Math.min(m.stacks | 0, src.n + 1);
    src.t = m.dur;
    if (wasOff) src.age = 0;
    src.stats = stats;
    src.typeBoost = typeBoost;
    src.defType = defType;
    src.wx = cloneMap(m.wx);
    src.delay = m.delay || 0;
    src.stacks = m.stacks | 0;
    src.type = m.type;
    src.potency = potency || 0.0001;
    if (m.hpCost && !(opt && opt.ghost) && unit.hp != null) {
      const lose = unit.hp * m.hpCost;
      unit.hp = Math.max(1, unit.hp - lose);
      if (G.FX && G.FX.dmgText) {
        G.FX.dmgText(unit.x, unit.y - (unit.bodyH || 20) - 4, '-' + Math.round(lose), '#ff9a3d');
      }
    }
    recompute(unit);
  }

  function drawAura(ctx, unit) {
    if (!unit || unit.dead || !unit.buffSrc) return;
    let col = null;
    for (const id in unit.buffSrc) {
      const s = unit.buffSrc[id];
      if (s.n > 0) { col = G.U.TYPE_COLOR[s.type] || '#ffe14d'; break; }
    }
    if (!col) return;
    const r = radius(unit);
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(unit.x, unit.y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  return { RADIUS, emptyBuffs, radius, living, tick, tickPersonal, recompute, cast, drawAura };
})();
