/* ============ combat-steel.js — código de combate propio de los ataques de Acero ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js.
 * Hilo del tipo (docs/ataques/aco-fichas.md, alternativa A):
 *   lastro  = min(6, acúmulos vivos de iron-defense)   // buffSrc, no el canal DEF fundido
 *   marcha  = min(6, acúmulos vivos de shift-gear)     // Viento Afín y otros spd NO cuentan
 *   giroMul = clamp( (1 + 0,10 × lastro) × (1 − 0,08 × marcha) , 0,50 , 1,70 )
 *   headMul = clamp( (1 + 0,08 × marcha) × (1 − 0,05 × lastro) , 0,70 , 1,55 )
 *   spikeRad = 1 + 0,06 × lastro
 * El arrasto de andar (−3 % por lastro) vive en el getter spd del jugador, no aquí.
 * Imán (e.magnet / e.magnetT): cap 4, 5 s, se renueva al aplicar. NO es Armadura rota.
 *   Lo aplican el cañón, el espejo y (evolucionada) la bomba. El meteoro y la bomba lo leen.
 *   Potencia Bruta (sk = 0) no marca. Un enemigo de tipo acero SÍ puede imantarse.
 *   El bono, el gasto de 1 acúmulo y el tirón corren donde está la cuenta (el anfitrión).
 *   Una copia remota no se mueve. Bajo ghost: sólo se ve (sin daño, sin marca, sin tirón).
 * Red: código 'n' (js/net/coop.js). El cliente sólo necesita el bit (st & 64) para el brillo.
 * Los dibujos son de js/entities/vfx-steel.js; aquí sólo se llaman si existen.
 */
(() => {
  const C = G.Combat.ctx;
  const { rad, foes, hit, fields, segDist2, statusK, reach } = C;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const live = e => !!e && !e.dead && !e.eliminated;
  const isBoss = e => !!(e.boss || e.judge || e.legend || e.finale || e.invasion);
  /** Acúmulos vivos de ESE buff (tope de lectura 6). No lee buffs.def / buffs.spd. */
  function stacks(pl, id) {
    const s = pl && pl.buffSrc && pl.buffSrc[id];
    if (!s || !(s.n > 0)) return 0;
    return Math.min(6, s.n | 0);
  }
  function giroFormula(pl) {
    const L = stacks(pl, 'iron-defense'), M = stacks(pl, 'shift-gear');
    return clamp((1 + 0.10 * L) * (1 - 0.08 * M), 0.50, 1.70);
  }
  function headMul(pl, m) {
    const L = stacks(pl, 'iron-defense'), M = stacks(pl, 'shift-gear');
    const up = (m && m.marcha) || 0.08, pen = (m && m.lastroPen) || 0.05;
    return clamp((1 + up * M) * (1 - pen * L), 0.70, 1.55);
  }
  /** +magnetDmg por acúmulo que el enemigo YA tiene (antes de marcar con este golpe). */
  function magnetMul(e, m) {
    const n = Math.min(4, (e && e.magnet) || 0);
    const per = (m && m.magnetDmg) || 0;
    const cap = m && m.magnetDmgCap != null ? m.magnetDmgCap : per * 4;
    return 1 + Math.min(cap, per * n);
  }
  /** Marca `sk` de imán. Bajo ghost o con Potencia Bruta, nada. La copia remota se lo pide al anfitrión. */
  function steelMark(pl, m, list) {
    if (C.ghost || !pl || !m || !list) return;
    const sk = statusK(pl);
    if (!sk) return;
    for (const e of list) {
      if (!live(e) || e.uid || !e.applyMagnet) continue;
      const prev = e.magnet || 0;
      e.applyMagnet((m.magnet || 1) * sk);
      const gy = e.y - (e.bodyH || 20) * 0.45;
      if (G.FX.magnetGlint) G.FX.magnetGlint(e.x, gy, 0.9);
      if (prev > 0 && G.FX.magnetSpark) G.FX.magnetSpark(e.x, gy);
    }
  }

  // ---------------- Garra Metal (sólo el dibujo; el rapid/side ya está en el melee) ----------------
  function steelClaw(pl, m, aim, R, col, vis, step) {
    if (!m || m.type !== 'steel' || !G.FX || !G.FX.steelClaw) return false;
    G.FX.steelClaw(pl.x, pl.y - G.LIFT * 0.5, aim, R, col, vis, step, m.arc);
    return true;
  }

  // ---------------- Foco Resplandor ----------------
  /** El haz queda en el suelo `rail` s. Quien lo cruza gana 1 imán, una vez por enemigo. Sin daño. */
  function steelRail(pl, m, x0, y0, x1, y1, w, col, vis, isGhost, marked) {
    const seen = new Set();
    if (marked) for (const e of marked) if (e && e.id != null) seen.add(e.id);
    if (G.FX.steelRail) G.FX.steelRail(x0, y0, x1, y1, m.rail || 1.2);
    fields.push({
      kind: 'steelRail', steelGround: true, owner: pl, ghost: !!isGhost, m, col, vis,
      x: (x0 + x1) / 2, y: (y0 + y1) / 2, x0, y0, x1, y1, hw: Math.max(4, (w || 30) / 2),
      t: 0, life: m.rail || 1.2, seen
    });
  }
  function tickRail(f) {
    if (f.ghost || C.ghost || !f.owner || f.owner.dead) return false;
    const sk = statusK(f.owner);
    if (!sk || !f.m) return false;
    const reachR = Math.hypot(f.x1 - f.x0, f.y1 - f.y0) * 0.5 + f.hw + 28;
    for (const e of foes(f.owner, f.x, f.y, reachR)) {
      if (!live(e) || e.uid || !e.applyMagnet || f.seen.has(e.id)) continue;
      if (segDist2(f.x0, f.y0, f.x1, f.y1, e.x, e.y) > (f.hw + (e.r || 10)) ** 2) continue;
      f.seen.add(e.id);
      const prev = e.magnet || 0;
      e.applyMagnet((f.m.magnet || 1) * sk);
      const gy = e.y - (e.bodyH || 20) * 0.45;
      if (G.FX.magnetGlint) G.FX.magnetGlint(e.x, gy, 0.9);
      if (prev > 0 && G.FX.magnetSpark) G.FX.magnetSpark(e.x, gy);
    }
    return false;
  }
  /** Tras el rayo: marca a los atravesados (el bono ya se aplicó en el golpe, leyendo el acúmulo de antes). */
  function steelBeam(pl, m, hits) { steelMark(pl, m, hits); }

  // ---------------- Puño Meteoro ----------------
  /** Más imán primero; empate, el más cerca. Ordena `near` en el sitio. */
  function magnetOrder(pl, near) {
    near.sort((a, b) => {
      const dm = (b.magnet || 0) - (a.magnet || 0);
      if (dm) return dm;
      return G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y);
    });
  }
  /** Estallido del meteoro: +8 % por acúmulo ya presente (tope +32 % en 4). */
  function magnetBlast(f) {
    if (!f || f.ghost || C.ghost) return;
    const pl = f.owner, m = f.m;
    if (!pl || !m) return;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!live(e)) continue;
      hit(pl, e, f.dmg * magnetMul(e, m), f.col, e.x - f.x, e.y - f.y, m.knock || 0, m);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
  }
  /** Evolucionado: si cae sobre alguien imantado, atrae a los marcados (80 px; jefes 25 %) y gasta 1 en una onda al 50 %. */
  function crush(f) {
    if (!f || f.ghost || C.ghost || !f.owner || !f.m || !f.m.crush) return;
    const pl = f.owner, m = f.m;
    let primary = null, bd = Infinity;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!live(e) || !((e.magnet || 0) >= 1)) continue;
      const d = G.U.dist2(e.x, e.y, f.x, f.y);
      if (d < bd) { bd = d; primary = e; }
    }
    if (!primary) return;
    const pulledFrom = [];
    for (const e of G.EnemyMgr.queryCircle(f.x, f.y, 80)) {
      if (!live(e) || e.remote || e.uid || e.capturable || !((e.magnet || 0) >= 1)) continue;
      const dx = f.x - e.x, dy = f.y - e.y, dist = Math.hypot(dx, dy);
      if (dist < 4) continue;
      const step = (dist - 3) * (isBoss(e) ? 0.25 : 1);
      pulledFrom.push({ x: e.x, y: e.y });
      e.x += dx / dist * step; e.y += dy / dist * step;
    }
    if (pulledFrom.length && G.FX.magnetPull) G.FX.magnetPull(f.x, f.y, pulledFrom);
    if (primary.applyMagnet) primary.applyMagnet(-1);
    if (G.FX.crush) G.FX.crush(f.x, f.y, f.r, { magnet: true });
    else G.FX.ring(f.x, f.y, 6, f.r, f.col, 0.25, 2);
    const dmg = f.dmg * 0.5;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!live(e)) continue;
      hit(pl, e, dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, dmg, f.col);
  }

  // ---------------- Disparo Espejo ----------------
  /** Siguiente rebote: quien tiene menos imán (empate: el más cerca). Radio 220, sin repetir golpeados. */
  function mirrorPick(p, from) {
    let best = null, bestMag = Infinity, bd = Infinity;
    for (const e of G.EnemyMgr.queryCircle(from.x, from.y, 220)) {
      if (e.dead || p.hits.has(e.id)) continue;
      const d = G.U.dist2(from.x, from.y, e.x, e.y);
      if (d > 220 * 220) continue;
      const mag = e.magnet || 0;
      if (mag < bestMag || (mag === bestMag && d < bd)) { bestMag = mag; bd = d; best = e; }
    }
    return best;
  }
  /** Risco reto entre o alvo que acabou de levar o caco e o próximo. */
  function mirrorHop(from, best) {
    if (!from || !best || !G.FX.mirrorLink) return;
    G.FX.mirrorLink(from.x, from.y - (from.bodyH || 0) * 0.35, best.x, best.y - (best.bodyH || 0) * 0.35);
  }
  /** Último salto: anel de `shard` px al 50 % y 1 imán a los de alrededor (el golpeado ya recibió el suyo). */
  function mirrorShard(pl, p, e) {
    const m = p && p.src;
    if (!m || !(m.shard > 0)) return;
    const R = m.shard, x = p.x, y = p.y;
    if (G.FX.crush) G.FX.crush(x, y, R, { magnet: false });
    else { G.FX.ring(x, y, 4, R, p.color, 0.28, 2); G.FX.burst(x, y - 6, p.color, 8, 110); }
    if (p.ghost || C.ghost || !pl) return;
    const dmg = (p.dmg || 0) * 0.5, around = [];
    for (const o of foes(pl, x, y, R)) {
      if (!live(o) || o === e) continue;
      hit(pl, o, dmg, p.color, o.x - x, o.y - y, 0, m);
      around.push(o);
    }
    for (const pr of G.World.propsInCircle(x, y, R)) G.World.damageProp(pr, dmg, p.color);
    steelMark(pl, m, around);
  }

  // ---------------- Giro Bola ----------------
  /** Devuelve { mul, knock, rad } de esta vuelta. Sin slam y sin buffs es ×1, knock 40, radio ×1. */
  function gyroMul(pl, m, last) {
    const mul = giroFormula(pl);
    if (m && m.slam && last) return { mul: mul * 1.45, knock: 160, rad: 1.2 };
    return { mul, knock: 40, rad: 1 };
  }
  function gyroDraw(pl, m, f) {
    if (!G.FX || !G.FX.gyroBall) return false;
    G.FX.gyroBall(pl, {
      lastro: stacks(pl, 'iron-defense'),
      marcha: stacks(pl, 'shift-gear'),
      slam: !!(m && m.slam && f && f.n <= 1)
    });
    return true;
  }

  // ---------------- Púas de Acero ----------------
  function spikeRadius(pl, m) {
    return 1 + ((m && m.lastroR) || 0.06) * stacks(pl, 'iron-defense');
  }
  function spikeBurst(f) {
    if (f && G.FX.spikeChips) G.FX.spikeChips(f.x, f.y, f.r);
  }
  /** El estallido deja un canteiro: 70 % del radio, 25 % del daño cada 0,5 s, el mismo lento. */
  function steelBed(f) {
    if (!f || !f.m) return;
    const m = f.m;
    const R = (f.r || 0) * 0.7;
    if (G.FX.steelBed) G.FX.steelBed(f.x, f.y, R, m.bed || 2);
    fields.push({
      kind: 'steelBed', steelGround: true, owner: f.owner, ghost: !!f.ghost, m,
      col: f.col, vis: f.vis, x: f.x, y: f.y, t: 0, life: m.bed || 2,
      r: (f.r || 0) * 0.7, dmg: (f.dmg || 0) * 0.25, acc: 0
    });
  }
  function tickBed(f, dt) {
    f.acc = (f.acc || 0) + dt;
    if (f.acc < 0.5) return false;
    f.acc -= 0.5;
    if (f.ghost || C.ghost || !f.owner || f.owner.dead || !f.m) return false;
    const pl = f.owner, m = f.m;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!live(e)) continue;
      hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
    return false;
  }

  // ---------------- Cabeza de Hierro ----------------
  /** Segundo cabezazo, 0,16 s después, por el mismo trazo. No teletransporta. Bajo ghost, sólo se ve. */
  function ironHeadFx(x0, y0, x1, y1, bash) {
    if (!G.FX || !G.FX.ironHead) return false;
    G.FX.ironHead(x0, y0, x1, y1, { bash: !!bash });
    return true;
  }
  function ironBash(item) {
    const pl = item.owner, m = item.m;
    if (!pl || pl.dead || !m) return;
    const sx = item.sx, sy = item.sy, ca = item.ca, sa = item.sa, len = item.len || 0;
    const w = item.w || 34, col = item.col, vis = item.vis;
    const ex = sx + ca * len, ey = sy + sa * len;
    const aim = Math.atan2(sa, ca);
    if (!ironHeadFx(sx, sy, ex, ey, true)) G.FX.slash(ex, ey - G.LIFT * 0.5, aim, 34, 2.2, col, vis);
    if (item.ghost || C.ghost) return;
    const dmg = m.dmg * pl.atkFor(m) * (pl.synDash ? 1.2 : 1) * headMul(pl, m) * (m.bashK == null ? 0.7 : m.bashK);
    const mx = (sx + ex) / 2, my = (sy + ey) / 2, half = len / 2 + w;
    for (const e of foes(pl, mx, my, half)) {
      if (!live(e)) continue;
      if (segDist2(sx, sy, ex, ey, e.x, e.y) <= (w / 2 + (e.r || 10)) ** 2)
        hit(pl, e, dmg, col, ca, sa, m.knock || 0, m);
    }
    for (const p of G.World.propsInCircle(mx, my, half)) {
      if (segDist2(sx, sy, ex, ey, p.x, p.y) <= (w / 2 + (p.r || 8)) ** 2)
        G.World.damageProp(p, dmg, col);
    }
  }

  // ---------------- Bomba Imán ----------------
  /**
   * Tirón de como mucho `cap` px por bomba (jefes, 25 %). `pulled` acumula para que
   * el segundo tirón no sume distancia infinita. `dt` null = un solo impulso (nv1).
   * Las copias remotas no se mueven.
   */
  function pullMagnets(x, y, radius, cap, pulled, dt, draw) {
    const frame = dt == null ? 1e9 : Math.max(0, 160 * dt);
    const pts = [];
    for (const e of G.EnemyMgr.queryCircle(x, y, radius)) {
      if (!live(e) || e.remote || e.uid || e.capturable || !((e.magnet || 0) >= 1)) continue;
      const dx = x - e.x, dy = y - e.y, dist = Math.hypot(dx, dy);
      if (dist < 4) continue;
      const max = (isBoss(e) ? 0.25 : 1) * cap;
      const already = pulled ? (pulled.get(e.id) || 0) : 0;
      if (already >= max - 0.4) continue;
      const step = Math.min(dist - 3, max - already, frame);
      if (!(step > 0)) continue;
      if (draw) pts.push({ x: e.x, y: e.y });
      e.x += dx / dist * step; e.y += dy / dist * step;
      if (pulled) pulled.set(e.id, already + step);
    }
    if (draw && pts.length && G.FX.magnetPull) G.FX.magnetPull(x, y, pts);
  }
  /** Mayor imán en el alcance; si nadie tiene, el más cerca. Devuelve { ang, target } o null. */
  function magnetAim(pl, m) {
    const R = reach(m, pl);
    let best = null, score = -1, bd = Infinity;
    for (const e of foes(pl, pl.x, pl.y, R)) {
      if (!live(e)) continue;
      const mag = e.magnet || 0, d = G.U.dist2(e.x, e.y, pl.x, pl.y);
      if (mag > score || (mag === score && d < bd)) { score = mag; bd = d; best = e; }
    }
    if (!best) return null;
    return { ang: Math.atan2(best.y - pl.y, best.x - pl.x), target: best };
  }
  function boomNow(pl, m, x, y, col, vis, isGhost, r, dmg, doPull) {
    const R = r || (pl && m ? rad(pl, m) : 48);
    const d = dmg != null ? dmg : (pl && m ? m.dmg * pl.atkFor(m) : 0);
    if (G.FX.magnetBurst) G.FX.magnetBurst(x, y, R);
    else { G.FX.ring(x, y, 4, R, col || '#cad6e2', 0.32, 3); G.FX.burst(x, y - 6, col || '#cad6e2', 10, 140); }
    if (isGhost || C.ghost || !pl || !m) return;
    if (doPull) pullMagnets(x, y, m.pull || 64, 40, null, null, true);
    const clean = [];
    for (const e of foes(pl, x, y, R)) {
      if (!live(e)) continue;
      const was = e.magnet || 0;
      hit(pl, e, d, col, e.x - x, e.y - y, 0, m);
      if (m.magnet && was <= 0) clean.push(e);
    }
    for (const p of G.World.propsInCircle(x, y, R)) G.World.damageProp(p, d, col);
    if (clean.length) steelMark(pl, m, clean);
  }
  /** Impacto: el daño es el estallido, no el viaje. Evolucionada, se pega `stick` s tirando y luego estalla. */
  function magnetBoom(pl, p) {
    if (!p || p._blew) return;
    const m = p.src;
    if (!pl || !m) return;
    p._blew = true;
    if (m.stick > 0) {
      const R = rad(pl, m);
      if (G.FX.magnetStick) G.FX.magnetStick(p.x, p.y, m.stick, { R, burst: false });
      fields.push({
        kind: 'magnetStick', steelGround: true, owner: pl, ghost: !!p.ghost, m,
        col: p.color, vis: p.vis, x: p.x, y: p.y, t: 0, dur: m.stick,
        pullR: m.pull || 64, r: R, dmg: m.dmg * pl.atkFor(m), pulled: new Map()
      });
      return;
    }
    boomNow(pl, m, p.x, p.y, p.color, p.vis, !!p.ghost, rad(pl, m), m.dmg * pl.atkFor(m), true);
  }
  function tickStick(f, dt) {
    if (f.t < (f.dur || 0)) {
      if (!f.ghost && !C.ghost) pullMagnets(f.x, f.y, f.pullR || 64, 40, f.pulled, dt, !f.drew);
      f.drew = true;
      return false;
    }
    boomNow(f.owner, f.m, f.x, f.y, f.col, f.vis, !!f.ghost, f.r, f.dmg, false);
    return true;
  }

  // ---------------- buffs (el dibujo sustituye a la flecha si el FX propio existe) ----------------
  function steelBuff(pl, m, col, vis) {
    if (m && m.drag && G.FX && G.FX.ironPlates) { G.FX.ironPlates(pl, stacks(pl, 'iron-defense'), m.dur || 7); return; }
    if (m && m.id === 'shift-gear' && G.FX && G.FX.shiftGear) { G.FX.shiftGear(pl, stacks(pl, 'shift-gear'), m.dur || 7); return; }
    for (let i = 0; i < 3; i++) {
      G.FX.sp(vis.buff || 'arrow', vis.pal, pl.x + G.U.rand(-pl.r * 1.4, pl.r * 1.4),
              pl.y - G.U.rand(0, pl.bodyH * 0.8), { vy: -70, life: 0.6 });
    }
  }

  function drawSteelGround(ctx, f, now, sk) {
    if (f.kind === 'steelRail' && G.FX.steelRail) return;
    if (f.kind === 'steelBed' && G.FX.steelBed) return;
    if (f.kind === 'magnetStick' && G.FX.magnetStick) return;
    const a = f.life ? Math.min(1, (f.life - f.t) * 3, f.t * 6) : 1;
    ctx.globalAlpha = 0.45 * a * sk;
    ctx.strokeStyle = f.col || '#cad6e2';
    ctx.lineWidth = 2;
    if (f.kind === 'steelRail') {
      ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke();
    } else {
      const r = f.r || 16;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.62, 0, 0, 6.2832); ctx.stroke();
    }
  }

  G.Combat.register({
    steelClaw, steelBeam, steelRail, steelMark, magnetMul, magnetOrder, magnetBlast, crush,
    mirrorPick, mirrorHop, mirrorShard, gyroMul, gyroDraw, spikeRadius, spikeBurst, steelBed, headMul, ironBash, ironHeadFx,
    magnetAim, magnetBoom, steelBuff, drawSteelGround,
    fieldTick: { steelRail: tickRail, steelBed: tickBed, magnetStick: tickStick }
  });
})();
