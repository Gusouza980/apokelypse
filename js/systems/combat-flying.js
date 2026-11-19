/* ============ combat-flying.js — código de combate propio de los ataques de Voador ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js.
 * Qué hay aquí:
 *   gustFling      Tornado evolucionado: cada 1,5 s un remolino sale teledirigido y se rehace en la órbita
 *   wingFeathers   Ataque Ala evolucionado: cada aletazo suelta plumas que atraviesan a 1
 *   flyDash        Golpe Aéreo (crítico garantizado al 1.º, «Acróbata»: segunda embestida) y Pájaro Osado
 *                  (preparación, recuo, remate de comunes con poca vida, «sin frenos»)
 *   whirlwind      Remolino: deshace disparos enemigos comunes; evolucionado, muro de viento (campo 'windwall')
 *   flyHit         al acertar un proyectil: Tajo Aéreo (retroceso, tajo en X), Aire Afilado (la cuchilla se parte)
 *   vortexToss / vortexDrift   Vendaval: lanza por los aires al acabar; evolucionado, el ojo persigue
 * Helpers del motor: G.Combat.ctx. `ghost` se lee SIEMPRE como C.ghost (cambia en vivo).
 * Cooperativo: bajo ghost sólo se ve (sin daño, sin mover al jugador, sin borrar disparos, sin aturdir).
 * Los dibujos son de js/entities/vfx-flying.js; aquí sólo se llaman si existen (G.FX.x && G.FX.x(...)).
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, wid, foes, allFoes, hit, segDist2, payload, fields, pending, cancelFoe, shotSpd } = C;

  const isBossy = e => !!(e.uid || e.boss || e.legend || e.judge || e.invasion || e.finale || e.riftBossDex);
  const nearestFoe = (pl, x, y, r) => G.Projectiles.nearest(allFoes(pl), x, y, r);
  const shapeOr = (want, alt) => (G.VFX && G.VFX.SHAPES && G.VFX.SHAPES[want] ? want : alt);

  // ---------------- Tornado ----------------
  /** Cada 1,5 s un remolino de la órbita sale volando hacia el enemigo más cercano; el hueco se rehace 1,5 s después. */
  function gustFling(pl, m, live, now, isGhost) {
    for (const p of live) if (p.hidden && now >= p.hideUntil) p.hidden = false;
    if (m._flingAt == null || m._flingAt - now > 1.5) m._flingAt = now + 1.5;   // primera vez / reloj reiniciado
    if (now < m._flingAt) return;
    const tg = nearestFoe(pl, pl.x, pl.y, 300);
    if (!tg) { m._flingAt = now + 0.2; return; }
    const p = live.find(q => !q.hidden);
    if (!p) return;
    m._flingAt = now + 1.5;
    p.hidden = true; p.hideUntil = now + 1.5;
    const a = Math.atan2(tg.y - p.y, tg.x - p.x), sp = shotSpd(pl, 320);
    G.Projectiles.spawn(Object.assign({
      x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      dmg: p.dmg, r: p.r, life: 1.0, pierce: 0, color: p.color, homing: 6,
      hits: new Set(), vis: p.vis, ghost: isGhost, owner: pl, fling: true, drawScale: p.drawScale
    }, payload(m)));
  }

  // ---------------- Ataque Ala ----------------
  /** Evolucionado: cada aletazo suelta `feathers` plumas hacia delante que atraviesan a un enemigo. */
  function wingFeathers(pl, m, aim, col, vis) {
    const n = m.feathers | 0;
    if (n <= 0) return;
    const pv = Object.assign({}, vis, { proj: shapeOr('feather', 'leaf') });
    const sp = shotSpd(pl, 300);
    for (let i = 0; i < n; i++) {
      const a = aim + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 0.5);
      G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 10, y: pl.y + Math.sin(a) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: m.dmg * pl.atkFor(m) * 0.4, r: 5, life: 0.45, pierce: 1, color: col, homing: 0,
        hits: new Set(), vis: pv, ghost: C.ghost, owner: pl, feather: true
      }, payload(m), { knock: 20 }));
    }
  }

  // ---------------- embestidas (Golpe Aéreo, Pájaro Osado) ----------------
  /**
   * Embestida en línea recta (como el `dash` del motor) hacia `ang`, hasta `maxLen` o la pared.
   * Golpea en el orden en que los cruza. o.sureCrit: el 1.º recibe crítico. Devuelve los golpeados.
   */
  function dashLine(pl, m, ang, maxLen, col, vis, o = {}) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const sx = pl.x, sy = pl.y;
    let len = 0;
    for (let d = 8; d <= maxLen; d += 8) {
      if (!G.World.isFree(sx + ca * d, sy + sa * d, pl.r * 0.8, true)) break;
      len = d;
    }
    const ex = sx + ca * len, ey = sy + sa * len;
    if (G.FX.windStreaks) G.FX.windStreaks(sx, sy, ex, ey, { brave: !!o.brave, pal: vis.pal });
    else for (let d = 0; d <= len; d += 22) G.FX.sp(vis.proj || 'streak', vis.pal, sx + ca * d, sy + sa * d - G.LIFT * 0.6, { life: 0.22, angle: ang });
    G.FX.slash(ex, ey - G.LIFT * 0.5, ang, 34, 2.2, col, vis);
    if (C.ghost) return [];
    pl.x = ex; pl.y = ey;
    G.World.collide(pl);
    pl.invuln = Math.max(pl.invuln || 0, 0.3);
    const w = wid(pl, m) || 34;
    const mx = (sx + pl.x) / 2, my = (sy + pl.y) / 2;
    const dmg = m.dmg * pl.atkFor(m) * (pl.synDash ? 1.2 : 1);
    const crossed = [];
    for (const e of foes(pl, mx, my, len / 2 + w)) {
      if (segDist2(sx, sy, pl.x, pl.y, e.x, e.y) <= (w / 2 + e.r) ** 2) crossed.push(e);
    }
    crossed.sort((a, b) => ((a.x - sx) * ca + (a.y - sy) * sa) - ((b.x - sx) * ca + (b.y - sy) * sa));
    crossed.forEach((e, i) => {
      const sure = !!(o.sureCrit && i === 0);
      hit(pl, e, dmg, col, ca, sa, m.knock || 0, m, sure);
      if (sure && G.FX.sureCut) G.FX.sureCut(e.x, e.y - (e.bodyH || 20) * 0.5, ang);
    });
    for (const p of G.World.propsInCircle(mx, my, len / 2 + w)) {
      if (segDist2(sx, sy, pl.x, pl.y, p.x, p.y) <= (w / 2 + p.r) ** 2) G.World.damageProp(p, m.dmg * pl.atkFor(m), col);
    }
    G.Camera.kick(o.brave ? 0.22 : 0.12);
    return crossed;
  }

  function flyDash(pl, m) {
    if (m.windup) { braveBird(pl, m); return; }
    const { col, vis } = castLook(pl, m);
    dashLine(pl, m, pl.aim, rad(pl, m), col, vis, { sureCrit: m.sureCrit });
    // «Acróbata»: giras en el aire y te lanzas otra vez contra el más cercano.
    if (m.redash) pending.push({ t: 0.12, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'aerialRedash', col, vis });
  }
  function aerialRedash(item) {
    const pl = item.owner, m = item.m;
    if (!pl || pl.dead || !m) return;
    const R = rad(pl, m);
    const tg = nearestFoe(pl, pl.x, pl.y, R);       // sólo si hay alguien al alcance
    if (!tg) return;
    const ang = Math.atan2(tg.y - pl.y, tg.x - pl.x);
    if (G.FX.aerialFlip) G.FX.aerialFlip(pl);
    dashLine(pl, m, ang, Math.min(R, Math.hypot(tg.x - pl.x, tg.y - pl.y) + 10), item.col, item.vis, { sureCrit: m.sureCrit });
  }

  /** Pájaro Osado: se prepara `windup` s (quieto, aura azul) y luego se lanza. */
  function braveBird(pl, m) {
    const { col, vis } = castLook(pl, m);
    if (G.FX.braveAura) G.FX.braveAura(pl, m.windup);
    if (!C.ghost) pl.braceT = Math.max(pl.braceT || 0, m.windup);
    pending.push({ t: m.windup, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'braveGo', col, vis });
  }
  /** Remate: los enemigos comunes (no jefes, legendarios, jueces, invasores, élites ni campeones). */
  const canExecute = e => !isBossy(e) && !e.elite && !e.champ && !e.capturable && !e.dead;
  function execute(pl, e, ang) {
    if (G.FX.execute) G.FX.execute(e.x, e.y - (e.bodyH || 20) * 0.5);
    e._credit = pl;
    const share = e._sharing;
    e._sharing = true;                                // el remate no se reparte por la Infestación
    try { e.hurt((e.hp || 1) + (e.shield || 0) + 1, '#ffffff', Math.cos(ang), Math.sin(ang), 0, 'crit'); }
    finally { e._credit = null; e._sharing = share; }
  }
  function braveGo(item) {
    const pl = item.owner, m = item.m;
    if (!pl || pl.dead || !m) return;
    const ang = pl.aim;
    const crossed = dashLine(pl, m, ang, rad(pl, m), item.col, item.vis, { brave: true });
    if (C.ghost) return;
    // Recuo: `recoil` de la vida máxima, nunca por debajo de 1.
    if (m.recoil) {
      const loss = Math.min((pl.hp || 0) - 1, Math.max(1, pl.maxHp * m.recoil));
      if (loss > 0) {
        pl.hp -= loss;
        G.FX.dmgText(pl.x, pl.y - (pl.bodyH || 24) - 4, Math.round(loss), '#8fb8ff');
      }
    }
    let kills = 0;
    for (const e of crossed) {
      if (e.dead) { kills++; continue; }
      if (m.execute && canExecute(e) && e.maxHp > 0 && e.hp <= e.maxHp * m.execute) {
        execute(pl, e, ang);
        if (e.dead) kills++;
      }
    }
    // «sin frenos»: si remata a alguno, la recarga baja a la mitad.
    if (kills && m.killReset) m.t *= m.killReset;
  }

  // ---------------- Remolino ----------------
  /**
   * Disparo enemigo COMÚN (lista blanca): de un enemigo (G.Enemy) que no es jefe, legendario, juez,
   * invasor ni jefe final. Fuera: tiros de jugadores y de aliados (friendly), avisos de área (G.Hazards,
   * otra lista) y copias de la red sin dueño (cooperativo: el tiro lo simula el anfitrión).
   */
  function commonShot(p) {
    if (!p || p.friendly || p.orb) return false;
    const o = p.owner;
    if (!o || !G.Enemy || !(o instanceof G.Enemy)) return false;
    return !isBossy(o);
  }
  /** Deshace los disparos enemigos comunes en el círculo. Devuelve cuántos. */
  function deflectIn(x, y, r) {
    const list = G.Projectiles.all();
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (!commonShot(p)) continue;
      if (G.U.dist2(p.x, p.y, x, y) > (r + (p.r || 6)) ** 2) continue;
      if (G.FX.windPuff) G.FX.windPuff(p.x, p.y - G.LIFT);
      else G.FX.burst(p.x, p.y - G.LIFT, '#e8f4ff', 4, 70);
      list.splice(i, 1);
      n++;
    }
    return n;
  }
  function whirlwind(pl, m, R, col, vis) {
    if (G.FX.windWall) G.FX.windWall(pl.x, pl.y, R);
    if (m.deflect && !C.ghost) deflectIn(pl.x, pl.y, R);
    if (m.windWall) {
      for (const f of fields) if (f.kind === 'windwall' && f.owner === pl) f.gone = true;   // uno por jugador
      fields.push({ kind: 'windwall', owner: pl, ghost: C.ghost, m, col, vis, x: pl.x, y: pl.y, t: 0,
                    life: m.windWall, r: Math.max(48, R * 0.55), band: 14 });
    }
  }
  /** Muro de viento: sigue al jugador, deshace los disparos comunes que lo cruzan y aparta a quien lo toca. */
  function tickWindWall(f, dt) {
    const pl = f.owner;
    if (!pl || pl.dead) return true;
    f.x = pl.x; f.y = pl.y;
    if (f.ghost) return false;
    deflectIn(f.x, f.y, f.r + f.band);
    for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.r + f.band + 30)) {
      if (e.dead || e.remote) continue;
      const dx = e.x - f.x, dy = e.y - f.y, d = Math.hypot(dx, dy) || 0.01;
      const want = f.r + f.band + (e.r || 12);
      if (d >= want) continue;
      const step = Math.min(want - d, 300 * dt * (e.boss || e.judge || e.legend ? 0.25 : 1));
      e.x += dx / d * step; e.y += dy / d * step;
    }
    return false;
  }

  // ---------------- al acertar un proyectil ----------------
  function flyHit(pl, p, e, crit, now) {
    const m = p.src;
    // Tajo Aéreo: a veces el enemigo retrocede y cancela su golpe (los jefes no).
    if (m.flinch && !e.dead && Math.random() < m.flinch) {
      cancelFoe(e);
      if (!isBossy(e) && G.FX.flinch) G.FX.flinch(e.x, e.y - (e.bodyH || 20), Math.atan2(p.vy || 0, p.vx || 1));
    }
    // Tajo Aéreo evolucionado: dos cuchillas en el mismo enemigo en menos de 0,3 s → tajo en X en área.
    if (m.crossCut) {
      if (e._xcutT != null && now - e._xcutT < 0.3 && e._xcutP !== p.id) {
        e._xcutT = null;
        const R = 44 * C.radMul(pl), dmg = p.dmg * 0.6;
        if (G.FX.crossCut) G.FX.crossCut(e.x, e.y - (e.bodyH || 20) * 0.5, R);
        else G.FX.ring(e.x, e.y, 4, R, p.color, 0.25, 3);
        for (const o of foes(pl, e.x, e.y, R)) {
          if (o === e || o.dead) continue;
          hit(pl, o, dmg, p.color, o.x - e.x, o.y - e.y, 0, m);
        }
        for (const pr of G.World.propsInCircle(e.x, e.y, R)) G.World.damageProp(pr, dmg, p.color);
      } else { e._xcutT = now; e._xcutP = p.id; }
    }
    // Aire Afilado evolucionado: cada crítico parte la cuchilla en dos (una sola generación).
    if (m.critSplit && crit && !p.split) {
      pending.push({ t: 0, ghost: false, owner: pl, m, kind: 'x', fn: 'splitBlade',
                     x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0, dmg: p.dmg, r: p.r, life: Math.max(0.15, (p.life || 0.45) - (p.t || 0)),
                     col: p.color, vis: p.vis, hits: new Set(p.hits || []) });
    }
  }
  /** Las dos mitades de la cuchilla (se crean fuera del bucle de colisiones, en el siguiente `pending`). */
  function splitBlade(item) {
    const pl = item.owner, m = item.m;
    if (!pl || !m) return;
    const a0 = Math.atan2(item.vy, item.vx), sp = Math.hypot(item.vx, item.vy) || shotSpd(pl, m.speed || 380);
    if (G.FX.bladeSplit) G.FX.bladeSplit(item.x, item.y - G.LIFT, a0);
    for (const s of [-0.3, 0.3]) {
      const a = a0 + s;
      G.Projectiles.spawn(Object.assign({
        x: item.x, y: item.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: item.dmg, r: item.r, life: item.life, pierce: 0, color: item.col, homing: 0,
        hits: new Set(item.hits), vis: item.vis, ghost: false, owner: pl, split: true
      }, payload(m)));
    }
  }

  // ---------------- Vendaval ----------------
  /** Al acabar, lanza por los aires a los que están en el ojo: aturdidos `toss` s (los jefes no). */
  function vortexToss(f) {
    const m = f.m;
    if (G.FX.hurricaneEnd) G.FX.hurricaneEnd(f.x, f.y, f.r);
    else G.FX.ring(f.x, f.y, 6, f.r, f.col, 0.35, 3);
    for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.r)) {
      if (e.dead || isBossy(e)) continue;
      if (G.FX.toss) G.FX.toss(e, m.toss);
      if (!f.ghost && e.applyStun) e.applyStun(m.toss);
    }
  }
  /** Evolucionado («ojo errante»): el huracán avanza hacia el enemigo más cercano a `drift` px/s. */
  function vortexDrift(f, dt) {
    const tg = G.Projectiles.nearest(G.EnemyMgr.all(), f.x, f.y, 260);
    if (!tg) return;
    const dx = tg.x - f.x, dy = tg.y - f.y, d = Math.hypot(dx, dy);
    if (d < 6) return;
    const step = Math.min(d, f.m.drift * dt);
    const nx = f.x + dx / d * step, ny = f.y + dy / d * step;
    if (!G.World.isFree(nx, ny, 6, true)) return;
    f.x = nx; f.y = ny;
  }

  G.Combat.register({ gustFling, wingFeathers, flyDash, aerialRedash, braveGo, whirlwind, flyHit, splitBlade,
                      vortexToss, vortexDrift, fieldTick: { windwall: tickWindWall } });
})();
