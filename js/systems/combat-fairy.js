/* ============ combat-fairy.js — código de combate propio de los ataques de Hada ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js.
 * Qué hay aquí (fichas: docs/ataques/fada-fichas.md):
 *   twinSpiral              Viento Feérico evolucionado: segunda espiral que gira al revés
 *   dazzlingGleam/dazzleHit Brillo Mágico: cada `flash` pulsos un destello (×3, +1 Debilitado); evolucionado aturde con Debilitado máx.
 *   kissHit                 Beso Drenaje: el beso vuelve al dueño y la cura llega con él; evolucionado, con vida llena sale otra vez
 *   rollCloud               Carantoña evolucionada: la nube de pelea sale rodando hacia delante
 *   voiceEcho/voiceRing     Voz Cautivadora: `echo` anillos seguidos; evolucionada, 3 ecos = Debilitado al máximo
 *   moonImpact              Fuerza Lunar: +Debilitado extra y esquirlas en X
 *   fairyLockPull/fairyLock Cerrojo Feérico: atrae (evolucionado) y atrapa a los de dentro al saltar
 *   spiritBreak/spiritBack  Choque Anímico: el último enemigo cruzado sale volando y daña a los que golpea; evolucionado, vuelves al punto de partida
 *   fieldTick.bowl          el enemigo lanzado de Choque Anímico
 * Helpers del motor: G.Combat.ctx. `ghost` se lee SIEMPRE como C.ghost (cambia en vivo).
 * Cooperativo: bajo ghost sólo se ve (sin daño, sin Debilitado, sin aturdir, sin mover enemigos ni al jugador).
 * Los dibujos son de js/entities/vfx-fairy.js; aquí sólo se llaman si existen (G.FX.x && G.FX.x(...)).
 */
(() => {
  const C = G.Combat.ctx;
  const { rad, foes, hit, payload, fields, pending, shotSpd, shotHome } = C;

  const isBossy = e => !!(e.uid || e.boss || e.legend || e.judge || e.invasion || e.finale || e.riftBossDex);
  const shapeOr = (want, alt) => (G.VFX && G.VFX.SHAPES && G.VFX.SHAPES[want] ? want : alt);
  const nowS = () => performance.now() / 1000;

  // ---------------- Viento Feérico ----------------
  /** Segunda espiral, a medio paso de la primera y girando al revés: las dos se cruzan como una flor. */
  function twinSpiral(pl, m, n, col, vis) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * 6.2832 + G.U.rand(-0.06, 0.06);
      const sp = shotSpd(pl, m.speed);
      G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 3, y: pl.y + Math.sin(a) * 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: m.dmg * pl.atkFor(m), r: C.sz(pl, m), life: m.life, pierce: m.pierce | 0, color: col, homing: shotHome(pl, m),
        hits: new Set(), vis, ghost: C.ghost, owner: pl, curl: -(m.curl || 0)
      }, payload(m)));
    }
  }

  // ---------------- Brillo Mágico ----------------
  /** Cuenta los pulsos. Devuelve 1 si éste es el destello (el motor multiplica el daño ×3). */
  function dazzlingGleam(pl, m, R, col, vis) {
    let fl = 0;
    if (C.ghost) fl = Math.random() < 1 / Math.max(1, m.flash) ? 1 : 0;     // la copia fantasma no guarda contador: sólo se ve
    else { m._fl = (m._fl | 0) + 1; if (m._fl >= m.flash) { m._fl = 0; fl = 1; } }
    if (fl) {
      if (G.FX.dazzle) G.FX.dazzle(pl.x, pl.y - G.LIFT * 0.5, R, col, vis);
      else G.FX.ring(pl.x, pl.y, R * 0.3, R * 1.05, '#ffe6f6', 0.22, 5);
      if (G.Camera.sees(pl.x, pl.y, R)) G.Camera.kick(0.05);
    }
    return fl;
  }
  /** Por cada enemigo alcanzado por el destello: +1 Debilitado; evolucionado, aturde 0,5 s si ya está al máximo (1 vez por 3 s, jefes no). */
  function dazzleHit(pl, m, e) {
    if (!e || e.dead || e.applyWeak == null) return;
    e.applyWeak(1);
    if (!m.dazzle || e.remote || isBossy(e) || !e.applyStun || (e.weak | 0) < 6) return;
    const t = nowS();
    if (e._dazzleT && t - e._dazzleT < 3) return;
    e._dazzleT = t;
    e.applyStun(0.5);
    if (G.FX.charmHearts) G.FX.charmHearts(e);
  }

  // ---------------- Beso Drenaje ----------------
  /**
   * El beso acaba de acertar a `e`: da la vuelta hacia el dueño (atraviesa a 50 % del daño) y la cura llega con él.
   * La cura es 1 × (1 + 0,1 por acumulación de Debilitado del primer objetivo), hasta ×1,6.
   */
  function kissHit(pl, p, e) {
    p.kissW = p.ghost ? 1 : Math.min(1.6, 1 + 0.1 * (e.weak | 0));
    p.lastE = e;
    p.back = true;
    p.boom = 1e9;                                   // reusa el vuelo de vuelta del bumerán (projectile.js)
    p.bsp = (Math.hypot(p.vx, p.vy) || 280) * 1.15;
    p.pierce0 = 999; p.pierce = 999;
    p.hits = new Set([e.id]);
    p.homing = 0; p.target = null;
    p.dmg0 = p.dmg; p.dmg *= 0.5;
    p.life = p.t + 3;
    p.onArrive = q => kissHome(pl, q);
    G.FX.burst(p.x, p.y - G.LIFT, p.color, 4, 70);
  }
  function kissHome(pl, p) {
    const m = p.src;
    if (!m || !pl || pl.dead || p.ghost) return;
    const heal = (m.drain || 1) * (p.kissW || 1);
    const full = pl.hp >= pl.maxHp - 0.01;
    if (m.relaunch && full && (p.rl | 0) < m.relaunch) {
      // vida llena: el beso no se gasta; sale otra vez hacia otro enemigo y la cura que sobraría pasa a ser daño
      let tg = null, bd = 340 * 340;
      for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, 340)) {
        if (e.dead || e.eliminated || e === p.lastE) continue;
        const d = G.U.dist2(e.x, e.y, pl.x, pl.y);
        if (d < bd) { bd = d; tg = e; }
      }
      if (!tg && p.lastE && !p.lastE.dead) tg = p.lastE;
      if (tg) {
        const a = Math.atan2(tg.y - pl.y, tg.x - pl.x), sp = shotSpd(pl, m.speed);
        G.Projectiles.spawn(Object.assign({
          x: pl.x, y: pl.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          dmg: (p.dmg0 || p.dmg) + heal * pl.atkFor(m), r: p.r, life: m.life, pierce: 0, color: p.color, homing: shotHome(pl, m),
          hits: new Set(), vis: p.vis, ghost: false, owner: pl, rl: (p.rl | 0) + 1, target: tg
        }, payload(m)));
        return;
      }
    }
    pl.heal(heal);
    if (G.FX.kissHeal) G.FX.kissHeal(pl.x, pl.y - G.LIFT * 0.6);
  }

  // ---------------- Carantoña ----------------
  /** Evolucionada: tras el último golpe, la nube sale rodando 150 px hacia delante y golpea (por ticks) a todo lo que cruza. */
  function rollCloud(pl, m, aim, col, vis) {
    const R = rad(pl, m), sp = 320;
    const pv = Object.assign({}, vis, { proj: shapeOr('brawl', vis.proj) });
    G.Projectiles.spawn(Object.assign({
      x: pl.x + Math.cos(aim) * R * 0.6, y: pl.y + Math.sin(aim) * R * 0.6, vx: Math.cos(aim) * sp, vy: Math.sin(aim) * sp,
      dmg: m.dmg * pl.atkFor(m) * 0.8, r: R * 0.55, life: 150 / sp, pierce: 999, color: col, homing: 0,
      hits: new Set(), vis: pv, ghost: C.ghost, owner: pl, drawScale: 1.6
    }, payload(m), { tick: 0.2, tickLog: new Map(), knock: 20 }));
  }

  // ---------------- Voz Cautivadora ----------------
  let echoSeq = 0;
  /** `echo` anillos: el 1.º ya, los demás cada 0,18 s, de 50 % a 100 % del radio. */
  function voiceEcho(pl, m, R, col, vis) {
    const n = Math.max(1, m.echo | 0), id = ++echoSeq;
    const frac = i => (n <= 1 ? 1 : 0.5 + 0.5 * i / (n - 1));
    voiceRing({ owner: pl, m, R, fr: frac(0), i: 0, n, id, col, vis });
    for (let i = 1; i < n; i++) {
      pending.push({ t: i * 0.18, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'voiceRing', R, fr: frac(i), i, n, id, col, vis });
    }
  }
  /** Un anillo: daña y empuja a todos los del radio. Evolucionada: quien recibe 3 ecos queda con Debilitado al máximo (jefes +2). */
  function voiceRing(it) {
    const pl = it.owner, m = it.m;
    if (!pl || pl.dead) return;
    const r = it.R * it.fr;
    if (G.FX.echoRing) G.FX.echoRing(pl.x, pl.y, r, it.col, it.vis, it.i, it.n);
    else G.FX.ring(pl.x, pl.y, pl.r, r, it.col, 0.3, 3);
    if (C.ghost) return;
    const dmg = m.dmg * pl.atkFor(m);
    for (const e of foes(pl, pl.x, pl.y, r)) {
      hit(pl, e, dmg, it.col, e.x - pl.x, e.y - pl.y, m.knock || 140, m);
      if (!m.charmMax || e.dead || e.remote || !e.applyWeak) continue;
      if (e._echoId !== it.id) { e._echoId = it.id; e._echoN = 0; }
      if (++e._echoN === 3) {
        e.applyWeak(isBossy(e) ? 2 : 6);
        if (G.FX.charmHearts) G.FX.charmHearts(e);
      }
    }
    for (const pr of G.World.propsInCircle(pl.x, pl.y, r)) G.World.damageProp(pr, dmg, it.col);
  }

  // ---------------- Fuerza Lunar ----------------
  /** Tras el estallido de la luna: +`weakAdd` Debilitado a todos los de dentro y, evolucionada, `shards` esquirlas en X. */
  function moonImpact(f) {
    const m = f.m, pl = f.owner;
    if (!pl) return;
    if (!f.ghost && m.weakAdd) {
      for (const e of foes(pl, f.x, f.y, f.r)) if (!e.dead && e.applyWeak) e.applyWeak(m.weakAdd);
    }
    const n = m.shards | 0;
    if (n <= 0) return;
    const pv = Object.assign({}, f.vis, { proj: shapeOr('sparkle', f.vis.proj) });
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 4 + (i / n) * 6.2832;
      if (G.FX.moonShard) G.FX.moonShard(f.x, f.y, a);
      G.Projectiles.spawn(Object.assign({
        x: f.x + Math.cos(a) * 6, y: f.y + Math.sin(a) * 6, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340,
        dmg: f.dmg * 0.4, r: 6, life: 0.38, pierce: 1, color: f.col, homing: 0,
        hits: new Set(), vis: pv, ghost: !!f.ghost, owner: pl
      }, payload(m), { knock: 0 }));
    }
  }

  // ---------------- Cerrojo Feérico ----------------
  /** Evolucionado: antes de estallar, atrae hacia el anillo a los enemigos de un radio 1,6× mayor (los jefes, poco). */
  function fairyLockPull(f) {
    if (f.ghost) return;
    for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.r * 1.6)) {
      if (e.dead || e.remote) continue;
      const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy);
      if (d < 4) continue;
      const k = d * 0.65 * (e.boss || e.judge || e.finale ? 0.25 : 1);
      e.x += dx / d * k; e.y += dy / d * k;
    }
  }
  /** Al pisarlo: todos los de dentro del anillo quedan aturdidos `stun` s (jefes ×0,35). */
  function fairyLock(f) {
    if (G.FX.fairyLockBurst) G.FX.fairyLockBurst(f.x, f.y, f.r, f.col, f.vis);
    if (f.ghost || !f.owner) return;
    const m = f.m;
    for (const e of foes(f.owner, f.x, f.y, f.r)) {
      if (e.dead || !e.applyStun) continue;
      e.applyStun((m.stun || 1) * (e.boss || e.judge ? 0.35 : 1));
      if (G.FX.charmHearts) G.FX.charmHearts(e);
    }
  }

  // ---------------- Choque Anímico ----------------
  /**
   * Tras la embestida: el último enemigo cruzado recibe un puñetazo (40 % del daño) y sale volando en la dirección
   * de la carrera; mientras vuela daña a los que golpea (`bowl` × daño). Jefes, rivales y los que casi no se mueven no vuelan.
   * Evolucionado (`hitRun`): 0,15 s después saltas de vuelta al punto de partida.
   */
  function spiritBreak(pl, m, sx, sy, ca, sa, struck, col, vis) {
    if (!struck.length) return;
    let last = null, best = -1e9;
    for (const e of struck) {
      const t = (e.x - sx) * ca + (e.y - sy) * sa;
      if (t > best) { best = t; last = e; }
    }
    const atk = pl.atkFor(m);
    if (m.bowl && last && !last.dead) {
      hit(pl, last, m.dmg * atk * 0.4, col, ca, sa, m.knock || 260, m);
      if (G.FX.spiritHit) G.FX.spiritHit(last.x, last.y - (last.bodyH || 20) * 0.5, Math.atan2(sa, ca), col, vis);
      if (!last.dead && !last.remote && !isBossy(last) && Math.hypot(last.kx || 0, last.ky || 0) >= 150) {
        const v = Math.max(m.knock || 260, 260) * 2.6;               // ≈ 100 px de vuelo (el knock decae ×0,0015/s)
        last.kx = ca * v; last.ky = sa * v;
        fields.push({ kind: 'bowl', owner: pl, ghost: false, m, col, vis, e: last, x: last.x, y: last.y, t: 0, life: 0.45,
                      hits: new Set([last]), dmg: m.dmg * atk * m.bowl });
      }
    }
    if (m.hitRun) {
      pending.push({ t: 0.15, ghost: false, owner: pl, m, kind: 'x', fn: 'spiritBack', sx, sy, col, vis });
    }
  }
  function spiritBack(it) {
    const pl = it.owner;
    if (!pl || pl.dead || it.ghost) return;
    if (!G.World.isFree(it.sx, it.sy, pl.r * 0.8, true)) return;
    const a = Math.atan2(it.sy - pl.y, it.sx - pl.x);
    for (let d = 0; d <= Math.hypot(it.sx - pl.x, it.sy - pl.y); d += 22) {
      G.FX.sp(it.vis.proj || 'streak', it.vis.pal, pl.x + Math.cos(a) * d, pl.y + Math.sin(a) * d - G.LIFT * 0.6, { life: 0.22, angle: a });
    }
    pl.x = it.sx; pl.y = it.sy;
    G.World.collide(pl);
    pl.invuln = Math.max(pl.invuln || 0, 0.3);
  }
  /** Campo 'bowl': sigue al enemigo lanzado y daña (una vez cada uno) a los que toca. */
  function tickBowl(f, dt) {
    const pl = f.owner, e = f.e;
    if (!pl || pl.dead) return true;
    if (e && !e.dead) { f.x = e.x; f.y = e.y; }
    if (G.Camera.sees(f.x, f.y, 30) && Math.random() < dt * 30) {
      G.FX.sp(shapeOr('sparkle', 'star'), f.vis.pal, f.x + G.U.rand(-6, 6), f.y - 10, { life: 0.3, vy: -20 });
    }
    if (!f.ghost) {
      for (const o of foes(pl, f.x, f.y, ((e && e.r) || 12) + 16)) {
        if (o === e || o.dead || f.hits.has(o)) continue;
        f.hits.add(o);
        hit(pl, o, f.dmg, f.col, o.x - f.x, o.y - f.y, 80, f.m);
        if (G.FX.spiritHit) G.FX.spiritHit(o.x, o.y - (o.bodyH || 20) * 0.5, Math.atan2(o.y - f.y, o.x - f.x), f.col, f.vis);
      }
    }
    return f.t >= f.life || !e || e.dead || Math.hypot(e.kx || 0, e.ky || 0) < 60;
  }

  G.Combat.register({
    twinSpiral, dazzlingGleam, dazzleHit, kissHit, rollCloud, voiceEcho, voiceRing, moonImpact,
    fairyLockPull, fairyLock, spiritBreak, spiritBack,
    fieldTick: { bowl: tickBowl }
  });
})();
