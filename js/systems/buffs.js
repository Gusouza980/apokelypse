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

  function scaleMap(m, k) {
    if (!m || k === 1) return m;
    const o = {};
    for (const x in m) o[x] = m[x] * k;
    return o;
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
          const amount = src.stats[stat] * wx * (stat === 'regen' && src.anchorMul > 1 ? src.anchorMul : 1);   // Recogida: +4 % por enemigo Anclado cerca (combat-ground.js)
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
    let stats = moveStats(m);
    let typeBoost = cloneMap(m.typeBoost);
    let defType = cloneMap(m.defType);
    let amountExtra = m.amount && !m.stats && !m.stat ? m.amount : 0;
    if (unit instanceof G.RunAlly) {
      const eff = (G.Trainer.run && G.Trainer.run.allyEff) || 0.50;
      stats = scaleMap(stats, eff);
      typeBoost = scaleMap(typeBoost, eff);
      defType = scaleMap(defType, eff);
      amountExtra *= eff;
    }
    const potency = sumMap(stats) + sumMap(typeBoost) + sumMap(defType) + amountExtra;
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
    const hpFrac = m.hpCostPerLevel != null
      ? Math.max(1, unit.level | 0) * m.hpCostPerLevel
      : m.hpCost;
    if (hpFrac && !(opt && opt.ghost) && unit.hp != null) {
      const lose = unit.hp * hpFrac;
      unit.hp = Math.max(1, unit.hp - lose);
      if (G.FX && G.FX.dmgText) {
        G.FX.dmgText(unit.x, unit.y - (unit.bodyH || 20) - 4, '-' + Math.round(lose), '#ff9a3d');
      }
      if (m.hpCostPerLevel != null && G.Combat && G.Combat.gritAdd) G.Combat.gritAdd(unit, 1);     // Normal: pagar vida con Tambor da Revancha
    }
    recompute(unit);
  }

  const LBL = { atk: 'ATK', patk: 'AT', satk: 'AE', spd: 'VEL', def: 'DEF', regen: 'REG' };
  const WX_SHORT = { sun: 'Sol', rain: 'Lluvia', sand: 'Arena', snow: 'Nieve' };

  function pct1(v) {
    const p = Math.abs(v) * 100;
    const r = Math.round(p * 10) / 10;
    return (r % 1 === 0 ? String(r | 0) : r.toFixed(1)).replace('.', ',');
  }

  function typeName(t) {
    const n = G.U.TYPE_NAME && G.U.TYPE_NAME[t];
    return G.I18n && G.I18n.t && n ? G.I18n.t(n) : (n || t);
  }

  /** Efectos por acumulación para cartas de level-up (ES + plantillas {x}). */
  function cardEffects(m, playerLevel) {
    const effects = [];
    const wx = [];
    if (!m) return { effects, wx };

    const stats = moveStats(m);
    for (const k in stats) {
      const v = stats[k];
      if (v == null || v === 0) continue;
      if (k === 'regen') {
        const n = Math.round(v * 10) / 10;
        effects.push({ dir: 'up', text: LBL.regen + ' +' + String(n).replace('.', ',') + '/s' });
      } else {
        const dir = v > 0 ? 'up' : 'down';
        effects.push({
          dir,
          text: (LBL[k] || k.toUpperCase()) + ' ' + (v > 0 ? '+' : '−') + pct1(v) + '%'
        });
      }
    }
    if (m.typeBoost) {
      for (const t in m.typeBoost) {
        const v = m.typeBoost[t];
        if (!(v > 0)) continue;
        effects.push({ dir: 'up', i18n: 'Daño {x} +{x}%', args: [typeName(t), pct1(v)] });
      }
    }
    if (m.defType) {
      for (const t in m.defType) {
        const v = m.defType[t];
        if (!(v > 0)) continue;
        effects.push({ dir: 'up', i18n: 'Res. {x} +{x}%', args: [typeName(t), pct1(v)] });
      }
    }
    if (m.hpCostPerLevel != null) {
      const lv = Math.max(1, playerLevel | 0);
      effects.push({ dir: 'down', i18n: 'Vida −{x}% (tú)', args: [pct1(lv * m.hpCostPerLevel)] });
    } else if (m.hpCost) {
      effects.push({ dir: 'down', i18n: 'Vida −{x}% (tú)', args: [pct1(m.hpCost)] });
    }
    if (m.delay) {
      const d = String(m.delay).replace('.', ',');
      effects.push({ dir: 'neutral', i18n: 'REG tras {x} s', args: [d] });
    }
    if (m.wx) {
      for (const k in m.wx) {
        const lab = WX_SHORT[k] || k;
        wx.push(lab + ' ×' + String(m.wx[k]).replace('.', ','));
      }
    }
    return { effects, wx };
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
    ctx.globalAlpha = 0.14 * G.Settings.skillAlpha();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(unit.x, unit.y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  return { RADIUS, emptyBuffs, radius, living, tick, tickPersonal, recompute, cast, drawAura, cardEffects };
})();
