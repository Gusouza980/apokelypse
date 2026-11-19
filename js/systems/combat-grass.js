/* ============ combat-grass.js — código de combate propio de los ataques de Planta ============
 * Sale de combat.js (que lo llama como X.nombre). Se carga DESPUÉS de combat.js.
 * Qué hay aquí: Bomba Germen/Semilla (seedBlast), Energibola (energyImpact), fin de impacto
 * (impactEnd), Látigo Cepa (vineWhip, tickVine) y Abrecaminos (trailblaze).
 * Helpers del motor: G.Combat.ctx. `ghost` se lee SIEMPRE como C.ghost (cambia en vivo).
 * Los desenhos de Planta están en js/entities/vfx-grass.js.
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, wid, foes, allFoes, hit, segDist2, payload, fields } = C;

  /** Bomba Germen: nube de pólen en área. Evolucionada, la semilla rebota una vez hacia delante y explota otra vez. */
  function seedBlast(pl, m, p, col, hitE) {
    if (!pl || !m) return;
    const R = rad(pl, m);
    G.FX.pollenBurst(p.x, p.y, R);
    if (G.Camera.sees(p.x, p.y, 60)) { G.Audio.sfx('break'); G.Camera.kick(0.07); }
    if (!p.ghost) {
      const dmg = p.dmg * (hitE ? 0.75 : 1);
      for (const e of foes(pl, p.x, p.y, R)) {
        if (e === hitE) continue;
        hit(pl, e, dmg, col, e.x - p.x, e.y - p.y, 0, m);
      }
      for (const pr of G.World.propsInCircle(p.x, p.y, R)) G.World.damageProp(pr, dmg, col);
    }
    if (m.hop && !p.second) {
      const ang = Math.atan2(p.vy || 0, p.vx || 1), sp = 300;
      const o = {
        x: p.x, y: p.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        dmg: p.dmg * 0.9, r: p.r, life: 0.38, pierce: 0, color: col, homing: 0,
        hits: new Set(), vis: p.vis, ghost: p.ghost, owner: pl, second: true,
        onExpire: q => seedBlast(pl, m, q, col, null)
      };
      G.Projectiles.spawn(Object.assign(o, payload(m), { arc: 20 }));
    }
  }

  /** Energibola: destello al impactar; evolucionada, explota y daña a los cercanos al objetivo. */
  function energyImpact(pl, m, p, e) {
    const R = m.splash ? rad(pl, m) : 20;
    G.FX.energyBurst(p.x, p.y - 6, R);
    if (!m.splash || p.ghost || !e) return;
    const dmg = p.dmg * 0.6;
    for (const o of foes(pl, e.x, e.y, R)) {
      if (o === e || o.dead) continue;
      hit(pl, o, dmg, p.color, o.x - e.x, o.y - e.y, 0, m);
    }
    for (const pr of G.World.propsInCircle(e.x, e.y, R)) G.World.damageProp(pr, dmg, p.color);
  }
  function impactEnd(pl, p, e) {
    const m = p.src;
    if (!m) return;
    if (m.blast) seedBlast(pl, m, p, p.color, e);
    else if (m.id === 'energy-ball') energyImpact(pl, m, p, e);
  }

  /** Látigo Cepa: dos cipós rectos hacia delante. Evolucionado, dos arcos que se encuentran en el centro. */
  function vineWhip(pl, m) {
    const { col } = castLook(pl, m);
    const R = rad(pl, m), w = Math.max(10, wid(pl, m) || 16);
    const a = pl.aim, ca = Math.cos(a), sa = Math.sin(a);
    const y0 = pl.y - G.LIFT * 0.5;
    if (m.arcVines) {
      const span = 1.15;
      const cx = pl.x + ca * R * 0.62, cy = pl.y + sa * R * 0.62;
      G.FX.vineArc(pl.x, y0, a - span, a, R, w * 0.6);
      G.FX.vineArc(pl.x, y0, a + span, a, R, w * 0.6);
      fields.push({ kind: 'vine', owner: pl, ghost: C.ghost, m, col, x: pl.x, y: pl.y, a, span, R, w, cx, cy, t: 0, life: 0.7,
                    hit: [new Set(), new Set()], pulled: new Set(), crashed: false, dmg: m.dmg * pl.atkFor(m) });
      return;
    }
    const off = 6 + w * 0.3, spread = 6;
    G.FX.vine(pl.x - sa * -off, y0 + ca * -off, a, R, w * 0.6, 0, -spread);
    G.FX.vine(pl.x - sa * off, y0 + ca * off, a, R, w * 0.6, 0, spread);
    if (G.Camera.sees(pl.x, pl.y, 60)) G.Camera.kick(0.05);
    if (C.ghost) return;
    const dmg = m.dmg * pl.atkFor(m), seen = new Set();
    for (const side of [-1, 1]) {
      const sx = pl.x - sa * side * off, sy = pl.y + ca * side * off;
      const ex = sx + ca * R - sa * side * spread, ey = sy + sa * R + ca * side * spread;
      const lim = (e) => segDist2(sx, sy, ex, ey, e.x, e.y) <= (w / 2 + (e.r || 12)) ** 2;
      for (const e of foes(pl, (sx + ex) / 2, (sy + ey) / 2, R / 2 + w)) {
        if (seen.has(e) || !lim(e)) continue;
        seen.add(e);
        hit(pl, e, dmg, col, ca, sa, m.knock || 0, m);
      }
      for (const p of G.World.propsInCircle((sx + ex) / 2, (sy + ey) / 2, R / 2 + w)) {
        if (segDist2(sx, sy, ex, ey, p.x, p.y) <= (w / 2 + (p.r || 10)) ** 2) G.World.damageProp(p, dmg, col);
      }
    }
  }
  function tickVine(f, dt) {
    const pl = f.owner;
    if (!pl) return true;
    const u = f.t / 0.7, k = 1 - Math.pow(1 - G.U.clamp(u / 0.62, 0, 1), 3);
    if (f.ghost) return false;
    if (u <= 0.62) {
      for (let s = 0; s < 2; s++) {
        const side = s ? 1 : -1, ac = f.a + side * f.span * (1 - k);
        for (const e of foes(pl, f.x + Math.cos(f.a) * f.R * 0.5, f.y + Math.sin(f.a) * f.R * 0.5, f.R * 0.7 + 30)) {
          if (f.hit[s].has(e) || e.dead) continue;
          const dx = e.x - f.x, dy = e.y - f.y, d = Math.hypot(dx, dy);
          if (d > f.R + (e.r || 12)) continue;
          let da = Math.atan2(dy, dx) - ac;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > Math.atan2(f.w / 2 + (e.r || 12), Math.max(d, 24)) + 0.14) continue;
          f.hit[s].add(e);
          f.pulled.add(e);
          hit(pl, e, f.dmg, f.col, dx, dy, 0, f.m);
        }
      }
    }
    // arrastra a los atrapados hacia el punto de encuentro
    if (u <= 0.66) {
      for (const e of f.pulled) {
        if (e.dead || e.remote) continue;
        const dx = f.cx - e.x, dy = f.cy - e.y, d = Math.hypot(dx, dy);
        if (d < 3) continue;
        const step = Math.min(d, 380 * dt * (e.boss || e.judge ? 0.25 : 1));
        e.x += dx / d * step; e.y += dy / d * step;
      }
    }
    // choque en el centro: más daño
    if (!f.crashed && u >= 0.6) {
      f.crashed = true;
      let n = 0;
      for (const e of f.pulled) {
        if (e.dead || G.U.dist2(e.x, e.y, f.cx, f.cy) > (44 + (e.r || 12)) ** 2) continue;
        n++;
        hit(pl, e, f.dmg * 0.9, f.col, e.x - f.cx, e.y - f.cy, 0, f.m);
      }
      if (n) {
        G.FX.grassBurst(f.cx, f.cy, 34);
        if (G.Camera.sees(f.cx, f.cy, 60)) { G.Audio.sfx('break'); G.Camera.kick(0.14); }
      }
      f.pulled.clear();
    }
    return false;
  }

  /** Abrecaminos: embestida con explosión de hojas; evolucionado, cada enemigo golpeado da un stack de escudo. */
  function trailblaze(pl, m) {
    const { col } = castLook(pl, m);
    const maxLen = m.dist || 175;
    const manual = G.Settings.get('aim') === 'manual';
    let tgt = !manual && pl.target && !pl.target.dead ? pl.target : null;
    if (!tgt) tgt = G.Projectiles.nearest(allFoes(pl), pl.x, pl.y, maxLen);
    let ang = pl.aim, dist = maxLen;
    if (tgt) { ang = Math.atan2(tgt.y - pl.y, tgt.x - pl.x); dist = Math.min(maxLen, Math.hypot(tgt.x - pl.x, tgt.y - pl.y) + 10); }
    const ca = Math.cos(ang), sa = Math.sin(ang);
    let len = 0;
    for (let d = 8; d <= dist; d += 8) {
      if (!G.World.isFree(pl.x + ca * d, pl.y + sa * d, pl.r * 0.8, true)) break;
      len = d;
    }
    const sx = pl.x, sy = pl.y, ex = sx + ca * len, ey = sy + sa * len;
    const R = rad(pl, m), w = wid(pl, m) || 34;
    for (let d = 0; d <= len; d += 20) G.FX.sp('leaf', 'grass', sx + ca * d, sy + sa * d - G.LIFT * 0.6, { life: 0.3, angle: ang, vx: -ca * 30, vy: -20, grav: 80, spin: G.U.rand(-6, 6) });
    G.FX.grassTrail(sx, sy, ex, ey);
    G.FX.grassBurst(ex, ey, R);
    if (G.Camera.sees(ex, ey, 60)) { G.Audio.sfx('break'); G.Camera.kick(0.16); }
    if (C.ghost) return;
    pl.x = ex; pl.y = ey;
    G.World.collide(pl);
    pl.invuln = Math.max(pl.invuln || 0, 0.3);
    const dmg = m.dmg * pl.atkFor(m), seen = new Set();
    for (const e of foes(pl, (sx + ex) / 2, (sy + ey) / 2, len / 2 + w)) {
      if (segDist2(sx, sy, ex, ey, e.x, e.y) <= (w / 2 + (e.r || 12)) ** 2) {
        seen.add(e);
        hit(pl, e, dmg * 0.8, col, ca, sa, m.knock || 30, m);
      }
    }
    for (const e of foes(pl, ex, ey, R)) {
      if (seen.has(e)) continue;
      seen.add(e);
      hit(pl, e, dmg, col, e.x - ex, e.y - ey, 40, m);
    }
    for (const p of G.World.propsInCircle(ex, ey, R + len / 2)) G.World.damageProp(p, dmg, col);
    if (m.leafShield && seen.size) {
      pl.leafShield = Math.min(6, (pl.leafShield || 0) + seen.size);
      pl.leafShieldT = 4;
      G.FX.ring(pl.x, pl.y, 8, 46, '#97e36c', 0.35, 3);
    }
  }

  G.Combat.register({ seedBlast, energyImpact, impactEnd, vineWhip, tickVine, trailblaze });
})();
