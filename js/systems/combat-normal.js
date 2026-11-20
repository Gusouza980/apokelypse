/* ============ combat-normal.js — código de combate propio de los ataques de Normal ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js.
 * Hilo del tipo (docs/ataques/normal-fichas.md, alternativa A): «Revancha» en el jugador.
 *   pl.grit   0..5 acumulaciones (7 con la mejora «Aguante», pl.gritPlus)
 *   +1 por cada golpe que recibes de verdad (player.hurt → G.Combat.onHurt), +1 al lanzar Tambor, +2 al estallar Explosión
 *   pl.gritT  desaparecen todas 4 s después de la última ganancia (6 s con «Aguante»)
 *   Sólo se acumula si llevas un golpe que la usa (grit / gritGain) o Tambor. Es local de cada jugador: no va por la red.
 *   Golpe Cuerpo (+8 %) y Desquite (+12 %) leen; el Golpe Cuerpo evolucionado la gasta (Gigaimpacto).
 * Sustituto: boneco-señuelo (campo 'decoy'). enemy.js pregunta a G.Combat.decoyFor(e, objetivo) y el enemigo
 *   (que no sea jefe) a menos de `lure` px del boneco va hacia él. Cooperativo: los enemigos los mueve el anfitrión, así
 *   que el boneco de un invitado viaja como evento 'dc' (net/coop.js) y vive allí como campo 'decoyNet' (sin dibujo).
 * Bajo ghost (golpe de un compañero) todo es sólo visual: sin daño, sin estados, sin señuelo, sin Revancha.
 * Los dibujos son de js/entities/vfx-normal.js; aquí sólo se llaman si existen (G.FX.x && G.FX.x(...)).
 */
(() => {
  const C = G.Combat.ctx;
  const { rad, foes, hit, fields, pending, castLook, statusK, shots, radMul, segDist2, launch, run, meleeStrike, inArc, wid, payload } = C;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const isBoss = e => !!(e.boss || e.judge || e.legend || e.finale || e.invasion);
  const alive = e => !!e && !e.dead && !e.eliminated;
  const dist2 = (a, b) => G.U.dist2(a.x, a.y, b.x, b.y);
  const fxPt = (e) => e.y - (e.bodyH || 20) * 0.5;

  // ---------------- Revancha ----------------
  const usesGrit = pl => !!(pl && pl.allMoves && pl.allMoves().some(m => m.grit > 0 || m.gritGain > 0 || m.id === 'belly-drum'));
  const gritMax = pl => (pl.gritPlus ? 7 : 5);
  const gritDur = pl => (pl.gritPlus ? 6 : 4);
  function gritSet(pl, n) {
    n = clamp(n | 0, 0, gritMax(pl));
    pl.grit = n;
    pl.gritT = n > 0 ? gritDur(pl) : 0;
    pl._gritFx = 0;                                          // dibuja ya (después se renueva cada 0,25 s en normalTick)
  }
  function gritAdd(pl, n) {
    if (!pl || pl.remote || C.ghost || !(n > 0) || !usesGrit(pl)) return;
    gritSet(pl, (pl.grit | 0) + n);
  }
  /** Multiplicador de daño: 1 + grit × Revancha. */
  function gritMul(pl, m) { return 1 + (m.grit || 0) * ((pl && pl.grit) | 0); }

  /** Lanza el golpe ya, sin tocar la recarga (prioridad, contragolpe, Emboscada). */
  function freeFire(pl, m, stamp) {
    pl.cast(m);
    if (G.Coop.active) G.Coop.cast(pl, m);
    if (stamp) m.castAt = performance.now();
    run(pl, m);
  }

  function normalTick(dt, pl) {
    if (pl.gritT > 0) {
      pl.gritT -= dt;
      if (pl.gritT <= 0) gritSet(pl, 0);
      else if ((pl._gritFx -= dt) <= 0) { pl._gritFx = 0.25; if (G.FX.grit && pl.grit > 0) G.FX.grit(pl, pl.grit, 0.3); }   // la vena sobre la cabeza
    }
    if (pl.extremeT > 0) pl.extremeT -= dt;
    if (pl.spinT > 0) pl.spinT -= dt;
    if (C.ghost || !pl.allMoves) return;
    for (const m of pl.allMoves()) if (m.ambush) ambush(pl, m, dt);
  }

  // ---------------- golpe recibido: Revancha, prioridad, contragolpe ----------------
  function noteFoe(pl, e) {
    if (!e || e.uid || e === pl || !e.hurt) return;
    pl.lastFoe = e; pl.lastFoeAt = performance.now();
  }
  function hurtHook(pl, d) {
    if (C.ghost || !pl || pl.dead || !pl.allMoves) return;
    gritAdd(pl, 1);
    for (const m of pl.allMoves()) {
      if (m.priority && m.kind === 'dash') priorityFire(pl, m);
      else if (m.counter) counterFire(pl, m);
    }
  }
  /** Ataque Rápido: al recibir un golpe sale al instante contra el más cercano (con la recarga pasada del 40 %; evolucionado, siempre). */
  function priorityFire(pl, m) {
    if (pl._prio || pl.dashLock) return;
    let mul = G.Mastery ? G.Mastery.moveCdMul(pl, m) : Math.max(0.25, pl.cdMul || 1);
    if (pl.synDash) mul *= 0.85;
    const total = m.cd * mul;
    if (!m.extreme && m.t > total * (1 - (m.priority || 0.4))) return;
    const tg = G.Projectiles.nearest(G.EnemyMgr.all(), pl.x, pl.y, 320);
    if (!tg) return;
    pl._prio = true;
    const aim0 = pl.aim;
    try {
      pl.aim = Math.atan2(tg.y - pl.y, tg.x - pl.x);
      if (G.FX && G.FX.priority) G.FX.priority(pl);
      launch(pl, m);
    } finally { pl.aim = aim0; pl._prio = false; }
  }
  /** Desquite evolucionado: durante 1,5 s tras lanzarlo, cada golpe recibido devuelve un puño (hasta `counter`). */
  function counterFire(pl, m) {
    if (!m.castAt || performance.now() - m.castAt > 1500) return;
    if (m.cnAt !== m.castAt) { m.cnAt = m.castAt; m.cn = 0; }
    if (m.cn >= (m.counter | 0)) return;
    m.cn++;
    pl._ctr = true;
    try { freeFire(pl, m, false); } finally { pl._ctr = false; }
  }
  function retaliateTarget(pl) {
    const f = pl.lastFoe;
    if (alive(f) && performance.now() - (pl.lastFoeAt || 0) < 3000) return f;
    return G.Projectiles.nearest(G.EnemyMgr.all(), pl.x, pl.y, 520);
  }

  /** Emboscada (Sorpresa evolucionada): 3 o más enemigos sin heridas a 90 px → palmada sin recarga (máx. una por segundo). */
  function ambush(pl, m, dt) {
    m.ambT = (m.ambT || 0) - dt;
    if (m.ambT > 0) return;
    m.ambT = 0.25;
    let n = 0, cx = 0, cy = 0;
    for (const e of foes(pl, pl.x, pl.y, 90)) {
      if (!alive(e) || e.uid || !(e.maxHp > 0) || e.hp < e.maxHp - 0.5) continue;
      n++; cx += e.x; cy += e.y;
    }
    if (n < 3) return;
    m.ambT = 1;
    const aim0 = pl.aim;
    try {
      pl.aim = Math.atan2(cy / n - pl.y, cx / n - pl.x);
      freeFire(pl, m, true);
    } finally { pl.aim = aim0; }
  }

  // ---------------- Placaje: toque, toque, Derribo ----------------
  function tackle(pl, m) {
    const { col, vis } = castLook(pl, m);
    const st = pl._cmb || (pl._cmb = {});                     // el contador vive en el jugador: también lo ven los fantasmas
    const n = (st[m.id] | 0) + 1;
    const big = n >= (m.combo | 0);
    st[m.id] = big ? 0 : n;
    if (!big) { meleeStrike(pl, m, col, vis, 0); return; }                 // el toque: FX.slash con vis.melee 'tackle' (polvo)
    const draw = (aim, R, arc) => {
      if (!G.FX.takeDown) return false;
      G.FX.takeDown(pl.x, pl.y - G.LIFT * 0.5, aim, R, arc, { shock: !!m.shock });
      return true;
    };
    meleeStrike(pl, m, col, vis, 0, { dmg: 1.8, knock: 2, arc: 1.2, draw });
    if (!C.ghost) G.Camera.kick(0.14);
    if (m.shock) {                                           // evolucionado: onda de choque 60 px delante
      const x = pl.x + Math.cos(pl.aim) * 60, y = pl.y + Math.sin(pl.aim) * 60;
      pending.push({ t: 0.08, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'tackleShock', x, y, r: 40 * radMul(pl), dmg: m.dmg * pl.atkFor(m) * 0.6, col });
    }
  }
  function tackleShock(item) {
    const { x, y, r, col, owner: pl, m } = item;
    if (!G.FX.takeDown) { G.FX.ring(x, y, 3, r, col, 0.26, 3); G.FX.burst(x, y - 4, col, 6, 110); }      // con FX.takeDown la onda ya sale en opt.shock
    if (item.ghost || !pl || pl.dead) return;
    for (const e of foes(pl, x, y, r)) hit(pl, e, item.dmg, col, e.x - x, e.y - y, 0, m);
    for (const p of G.World.propsInCircle(x, y, r)) G.World.damageProp(p, item.dmg, col);
  }

  // ---------------- Golpe Cuerpo: Gigaimpacto ----------------
  function stunFoe(e, t) {
    if (!alive(e) || e.uid || isBoss(e) || !e.applyStun) return;
    e.applyStun(t);
  }
  /** Con la Revancha en 5 o más: la gasta toda en un golpe 360° ×2, +50 % de radio, que aturde. Devuelve true si salió. */
  function gigaImpact(pl, m) {
    if (C.ghost || (pl.grit | 0) < 5) return false;
    const { col, vis } = castLook(pl, m);
    meleeStrike(pl, m, col, vis, 0, {
      dmg: 2, radius: 1.5, arcSet: 9, knock: 1.3, stun: 0.3,
      draw: (aim, R, arc, c, v) => {
        if (!G.FX.gigaImpact) return false;
        G.FX.gigaImpact(pl.x, pl.y - G.LIFT * 0.5, R, {});
        return true;
      }
    });
    gritSet(pl, 0);                                          // la lee el golpe (gritMul) y después se gasta
    G.Camera.kick(0.3);
    return true;
  }

  // ---------------- Ataque Rápido evolucionado / Giro Rápido ----------------
  function extreme(pl, m, sx, sy) {
    if (C.ghost) return;
    pl.extremeT = 1.5;
    if (G.FX.afterimage) G.FX.afterimage(pl, sx, sy, pl.x, pl.y);
  }
  function rapidSpin(pl, m, isGhost) {
    if (isGhost) return;
    pl.slowT = 0;                                            // se suelta de la trampa
    pl.spinT = 1.5; pl.spinBoost = m.spinSpd || 0.15;
  }
  /** Pión: cada `roll` px andados añaden una vuelta (hasta 4 por lanzamiento). */
  function spinRoll(f, pl, m) {
    if (f.lx == null) { f.lx = pl.x; f.ly = pl.y; f.rd = 0; f.rolled = 0; return; }
    f.rd += Math.hypot(pl.x - f.lx, pl.y - f.ly);
    f.lx = pl.x; f.ly = pl.y;
    while (f.rd >= m.roll && f.rolled < 4) { f.rd -= m.roll; f.rolled++; f.n++; }
  }

  // ---------------- Vozarrón evolucionado ----------------
  function uproarCd(pl, m) {
    let n = 0;
    for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, 140)) if (alive(e)) n++;
    return Math.max(0.5, 1 - 0.06 * n);
  }

  // ---------------- Sustituto: boneco señuelo ----------------
  const decoys = [];                                         // campos vivos que atraen (decoy de este ordenador y decoyNet del anfitrión)
  function substitute(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m), dur = m.dur || 3.5, lure = m.lure || 150, dmg = m.dmg * pl.atkFor(m);
    const spots = m.pair ? [pl.aim + Math.PI / 2, pl.aim - Math.PI / 2] : [pl.aim + Math.PI];
    const away = m.pair ? 34 : 28;
    for (const a of spots) {
      let x = pl.x + Math.cos(a) * away, y = pl.y + Math.sin(a) * away * 0.8;
      if (!G.World.isFree(x, y, 8, true)) { x = pl.x; y = pl.y; }
      const h = G.FX.doll ? G.FX.doll(x, y, { dur, R, lure }) : null;       // el dibujo (con estallido propio) lo lleva FX.doll; sin él, el respaldo de abajo
      fields.push({ kind: 'decoy', nDraw: h ? 0 : 1, h, owner: pl, ghost: C.ghost, m, col, vis, x, y, t: 0, dur, r: R, dmg, lure,
                    stun: m.boomStun || 0, hurtT: 0, seed: Math.random() * 6.28, alive: performance.now() });
      if (!C.ghost && G.Coop && G.Coop.active && !G.Coop.isHost) G.Coop.toHost(['dc', Math.round(x), Math.round(y), +dur.toFixed(2), Math.round(lure)]);
    }
    // sólo viven `count` (+Torreta extra) a la vez: el más viejo estalla antes
    const cap = shots(pl, m, 1) * (m.pair ? 2 : 1);
    const mine = fields.filter(f => f.kind === 'decoy' && f.owner === pl && f.m && f.m.id === m.id && !f.pop);
    for (const f of mine.slice(0, Math.max(0, mine.length - cap))) f.pop = true;
    G.FX.ring(pl.x, pl.y, 4, 30, col, 0.3, 2);
  }
  function popDecoy(f) {
    const pl = f.owner, m = f.m;
    if (f.h) { if (f.h.alive) f.h.kill(); }                  // acaba el dibujo (y estalla) ahora
    else { G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.3, 4); G.FX.burst(f.x, f.y - 6, f.col, 12, 150); }
    if (f.ghost || !pl || pl.dead) return;
    if (G.Camera.sees(f.x, f.y, 40)) { G.Audio.sfx('break'); G.Camera.kick(0.1); }
    for (const e of foes(pl, f.x, f.y, f.r)) {
      hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, m.knock || 0, m);
      if (f.stun) stunFoe(e, f.stun);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
  }
  function listDecoy(f) { if (!f.ghost && decoys.indexOf(f) < 0) decoys.push(f); f.alive = performance.now(); }
  function unlistDecoy(f) { const i = decoys.indexOf(f); if (i >= 0) decoys.splice(i, 1); }
  function tickDecoy(f, dt) {
    const pl = f.owner;
    if (!pl || (pl.dead && !f.ghost)) { unlistDecoy(f); return true; }
    if (f.hurtT > 0) f.hurtT -= dt;
    if (!f.ghost) {
      listDecoy(f);
      f.look = (f.look || 0) - dt;
      if (f.look <= 0) {                                     // «lo atacan»: el boneco se sacude
        f.look = 0.15;
        for (const e of G.EnemyMgr.queryCircle(f.x, f.y, 26)) if (alive(e)) { f.hurtT = 0.22; if (f.h && f.h.alive) f.h.hit(); break; }
      }
    }
    if (f.t >= f.dur || f.pop) { unlistDecoy(f); popDecoy(f); return true; }
    return false;
  }
  function tickDecoyNet(f, dt) {
    if (!f.owner || f.t >= f.dur) { unlistDecoy(f); return true; }
    listDecoy(f);
    return false;
  }
  /** Anfitrión: el señuelo que un invitado dejó en su pantalla. Sólo atrae (el estallido lo calcula el invitado). */
  function decoyFrom(pl, x, y, life, lure) {
    if (!pl || !(G.Coop && G.Coop.isHost)) return;
    if (!isFinite(x) || !isFinite(y) || !(life > 0)) return;
    fields.push({ kind: 'decoyNet', owner: pl, ghost: false, x, y, t: 0, dur: Math.min(life, 12), lure: clamp(+lure || 150, 40, 400), alive: performance.now() });
  }
  /** enemy.js: a quién persigue `e`. Un jefe no cambia de objetivo; tampoco la arena exclusiva de la Fenda. */
  function decoyFor(e, tgt) {
    if (!decoys.length || isBoss(e) || e.remote) return tgt;
    if (G.Rift && G.Rift.arena && G.Rift.arena.exclusive) return tgt;
    const now = performance.now();
    let best = null, bd = Infinity;
    for (let i = decoys.length - 1; i >= 0; i--) {
      const d = decoys[i];
      if (now - d.alive > 2000) { decoys.splice(i, 1); continue; }     // el campo ya no existe (clearFields)
      const dd = dist2(e, d);
      if (dd <= d.lure * d.lure && dd < bd) { bd = dd; best = d; }
    }
    if (!best) return tgt;
    if (!best.proxy) {                                       // un «jugador» falso: misma ficha que el dueño, otro sitio, y no se le puede herir
      const o = best.owner;
      const px = Object.create(o);
      px.x = best.x; px.y = best.y; px.r = 14; px._vx = 0; px._vy = 0; px.dead = false; px.hurt = () => {};
      best.proxy = px;
    }
    if (!(e._lureMk > now)) { e._lureMk = now + 700; if (G.FX.lureMark) G.FX.lureMark(e, 0.3); }
    return best.proxy;
  }
  function drawNormalGround(ctx, f, now, sk) {
    if (f.kind !== 'decoy') return;
    const fade = Math.min(1, (f.dur - f.t) * 3, f.t * 6);
    ctx.globalAlpha = 0.3 * fade * sk;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 11, 4.5, 0, 0, 6.2832); ctx.fill();
  }
  function drawNormalAir(ctx, f, now, sk) {
    if (f.kind !== 'decoy') return;                          // la Explosión usa el campo 'pulse' con su propio FX
    const fade = Math.min(1, (f.dur - f.t) * 3, f.t * 6);
    const shake = f.hurtT > 0 ? Math.sin(now * 55) * 2 : 0;
    if (G.VFX && G.VFX.drawDoll) {
      G.VFX.drawDoll(ctx, f.x + shake, f.y, { t: f.t, left: f.dur - f.t, hurt: f.hurtT > 0 ? 1 : 0, alpha: fade * sk, pal: f.vis && f.vis.pal, seed: f.seed });
      return;
    }
    ctx.save();                                              // respaldo sencillo mientras no exista el dibujo
    ctx.globalAlpha = fade * sk;
    const x = f.x + shake, y = f.y - 12 + Math.sin(now * 4 + f.seed) * 1.5;
    ctx.fillStyle = '#d8c7a0'; ctx.strokeStyle = '#7a6a4a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y, 9, 11, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2f22';
    ctx.fillRect(x - 4, y - 4, 2, 2); ctx.fillRect(x + 2, y - 4, 2, 2);
    ctx.restore();
  }

  // ---------------- Hiperrayo ----------------
  /** 16 direcciones (más una hacia cada enemigo cercano): la que más enemigos tiene en la franja; empate, la del más cercano. */
  function bestLine(pl, m) {
    const R = rad(pl, m), w = wid(pl, m);
    const list = foes(pl, pl.x, pl.y, R + w).filter(alive);
    if (!list.length) return pl.aim;
    const cands = [];
    for (let k = 0; k < 16; k++) cands.push(k * 6.2832 / 16);
    list.slice().sort((a, b) => dist2(a, pl) - dist2(b, pl)).slice(0, 10).forEach(e => cands.push(Math.atan2(e.y - pl.y, e.x - pl.x)));
    let best = pl.aim, bs = 0, bd = Infinity;
    for (const a of cands) {
      const ca = Math.cos(a), sa = Math.sin(a);
      let n = 0, md = Infinity;
      for (const e of list) {
        const px = e.x - pl.x, py = e.y - pl.y, along = px * ca + py * sa;
        if (along < -e.r || along > R + e.r) continue;
        if (Math.abs(-px * sa + py * ca) > w / 2 + e.r) continue;
        n++; md = Math.min(md, Math.hypot(px, py));
      }
      if (n > bs || (n === bs && n > 0 && md < bd)) { bs = n; bd = md; best = a; }
    }
    return best;
  }
  const PRISM_COL = ['#ff4a4a', '#4aff7a', '#4a9aff'];
  /** Rayo Prisma: al final de la línea se abre en tres rayos cortos de 120 px (−25°, 0°, +25°), 50 % del daño cada uno. */
  function prism(pl, m, x1, y1, aim, dmg, col, vis, open, w) {
    if (!open) return;
    const ww = Math.max(14, w * 0.55), off = [-0.436, 0, 0.436];
    if (G.FX.prismSplit) G.FX.prismSplit(x1, y1 - G.LIFT, aim, 120, ww * 2);
    for (let i = 0; i < 3; i++) {
      const a = aim + off[i], ca = Math.cos(a), sa = Math.sin(a), x2 = x1 + ca * 120, y2 = y1 + sa * 120;
      if (!G.FX.prismSplit) G.FX.beam(x1, y1 - G.LIFT, a, 120, ww, PRISM_COL[i], vis);
      if (C.ghost || !(dmg > 0)) continue;
      for (const e of foes(pl, (x1 + x2) / 2, (y1 + y2) / 2, 60 + ww)) {
        if (segDist2(x1, y1, x2, y2, e.x, e.y) <= (ww / 2 + e.r) ** 2) hit(pl, e, dmg * 0.5, PRISM_COL[i], ca, sa, 0, m);
      }
      for (const p of G.World.propsInCircle((x1 + x2) / 2, (y1 + y2) / 2, 60 + ww)) {
        if (segDist2(x1, y1, x2, y2, p.x, p.y) <= (ww / 2 + p.r) ** 2) G.World.damageProp(p, dmg * 0.5, PRISM_COL[i]);
      }
    }
  }

  // ---------------- Superdiente ----------------
  /** Daño de una mordida: el del golpe + el pedazo de la vida actual (con tope; jefes, la mitad del tope). */
  function bite(pl, m, e, col) {
    const base = m.dmg * pl.atkFor(m);
    let pct = 0;
    if (!e.uid && e.hp > 0) pct = Math.min((m.fang || 0) * e.hp, base * (m.fangCap || 3) * (isBoss(e) ? 0.5 : 1));
    hit(pl, e, base + pct, col, e.x - pl.x, e.y - pl.y, m.knock || 0, m);
    return pct > 0;
  }
  function fangFx(pl, aim, R, arc, col, vis, pct, second) {
    if (G.FX.fangBite) G.FX.fangBite(pl.x, pl.y - G.LIFT * 0.5, aim, R, { pct: !!pct, second: !!second });
    else G.FX.slash(pl.x, pl.y - G.LIFT * 0.5, aim, R, arc, col, vis);
  }
  function superFang(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m), aim = pl.aim, arc = Math.min(m.arc, 6.2832), half = arc / 2;
    let best = null, bh = -1, bd = Infinity;
    if (!C.ghost) {
      for (const e of foes(pl, pl.x, pl.y, R)) {
        if (!alive(e) || !inArc(pl.x, pl.y, e.x, e.y, aim, half)) continue;
        const hp = e.hp > 0 ? e.hp : 0, d = dist2(e, pl);
        if (hp > bh + 1e-6 || (Math.abs(hp - bh) <= 1e-6 && d < bd)) { best = e; bh = hp; bd = d; }
      }
    }
    fangFx(pl, aim, R, arc, col, vis, best && !best.uid && best.hp > 0, false);
    if (m.bite2) pending.push({ t: 0.2, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'fangBite', e: best, col, vis, aim, R, arc });
    if (C.ghost) return;
    for (const p of G.World.propsInCircle(pl.x, pl.y, R)) {
      if (inArc(pl.x, pl.y, p.x, p.y, aim, half)) G.World.damageProp(p, m.dmg * pl.atkFor(m), col);
    }
    if (best) bite(pl, m, best, col);
  }
  function fangBite(item) {
    const { owner: pl, m, col, vis } = item;
    if (!pl || pl.dead) return;
    const e = item.e;
    if (item.ghost) { fangFx(pl, item.aim, item.R, item.arc, col, vis, true, true); return; }
    if (!alive(e)) return;
    fangFx(pl, item.aim, item.R, item.arc, col, vis, e.hp > 0, true);
    bite(pl, m, e, col);
  }

  // ---------------- Rapidez ----------------
  /** Los `n` enemigos más lejanos (dentro de 320 px), distintos. `.taken` = ids ya elegidos (para el «sigue»). */
  function swiftTargets(pl, m, n) {
    const list = G.EnemyMgr.queryCircle(pl.x, pl.y, 320).filter(e => alive(e) && !e.uid);
    list.sort((a, b) => dist2(b, pl) - dist2(a, pl));
    const out = list.slice(0, n);
    out.taken = new Set(out.map(e => e.id));
    return out;
  }
  /** Rapidez evolucionada: si la estrella derrota a su enemigo, sigue hacia el siguiente más lejano que ninguna estrella tenga. Una vez. */
  function swiftCarry(pl, p, e) {
    if (p.carried || !(e.dead || e.hp <= 0)) return;
    let best = null, bd = -1;
    for (const o of G.EnemyMgr.queryCircle(e.x, e.y, 320)) {
      if (!alive(o) || o.uid || p.swiftSet.has(o.id)) continue;
      const d = dist2(o, pl);
      if (d > bd) { bd = d; best = o; }
    }
    if (!best) return;
    p.swiftSet.add(best.id);
    p.carried = true;
    p.target = best;
    p.pierce = Math.max(p.pierce | 0, 1);
    p.life = Math.max(p.life, p.t + 0.9);
    const sp = Math.hypot(p.vx, p.vy) || 380, [nx, ny] = G.U.norm(best.x - p.x, best.y - p.y);
    p.vx = nx * sp; p.vy = ny * sp;
  }

  // ---------------- Triataque ----------------
  const TRI_COL = ['#ff7a3d', '#ffd23f', '#7fe6ff'];          // fuego, rayo, hielo
  function triTag(pl, m, o, i, n) {
    const st = (((pl._triI | 0) + i) % 3);
    o.tri = st; o.triState = st; o.color = TRI_COL[st];
    if (i === n - 1) pl._triI = ((pl._triI | 0) + n) % 3;
  }
  function triHit(pl, p, e, sk) {
    if (sk && !e.dead && !e.uid) {
      if (p.tri === 0 && e.applyBurn) e.applyBurn(sk);
      else if (p.tri === 1 && e.applyPara) e.applyPara(sk);
      else if (p.tri === 2 && e.applyCold) e.applyCold(sk);
    }
    if (G.FX.triSpark) G.FX.triSpark(e.x, fxPt(e), p.tri);
    if (p.src && p.src.triSplit && !p.child) triSplit(pl, p, e);
  }
  /** Rayo del evolucionado: al impactar se parte en 3 triángulos pequeños en abanico de 120°, uno por estado, 50 % del daño. */
  function triSplit(pl, p, e) {
    const base = Math.atan2(p.vy || 0, p.vx || 1);
    for (let i = 0; i < 3; i++) {
      const a = base + (i - 1) * 1.047;
      G.Projectiles.spawn(Object.assign({
        x: e.x, y: e.y, vx: Math.cos(a) * 280, vy: Math.sin(a) * 280,
        dmg: p.dmg * 0.5, r: Math.max(4, p.r * 0.6), life: 0.5, pierce: 0, color: TRI_COL[i], homing: 0,
        hits: new Set([e.id]), vis: p.vis, ghost: !!p.ghost, owner: pl, tri: i, triState: i, child: 1, small: 1, drawScale: 0.75
      }, payload(p.src)));
    }
  }

  // ---------------- Explosión ----------------
  function explosion(pl, m) {
    const { col, vis } = castLook(pl, m), t = m.windup || 0.35;
    if (G.FX.selfDestructWindup) G.FX.selfDestructWindup(pl, t, col, vis);
    pending.push({ t, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'boom', col, vis });
  }
  function boom(item) {
    const { owner: pl, m, col, vis } = item;
    if (!pl || pl.dead) return;
    const R = rad(pl, m);
    if (!item.ghost) {
      if (m.hpCost && pl.hp != null) {                       // paga vida (nunca te mata ni cuenta como golpe recibido)
        const lose = Math.max(1, pl.hp * m.hpCost);
        pl.hp = Math.max(1, pl.hp - lose);
        if (G.FX.dmgText) G.FX.dmgText(pl.x, pl.y - (pl.bodyH || 20) - 4, '-' + Math.round(lose), '#ff9a3d');
      }
      gritAdd(pl, m.gritGain | 0);
      G.Camera.kick(0.3);
    }
    const own = !!G.FX.explosion;
    if (own) G.FX.explosion(pl.x, pl.y, R, {});
    fields.push({ kind: 'pulse', owner: pl, ghost: !!item.ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, life: 0.62, r: R,
                  dmg: m.dmg * pl.atkFor(m), hit: new Set(), nDraw: own ? 1 : 0 });
  }
  /** Reacción en cadena (evolucionado): el que muere en el estallido estalla pequeño (radio 40, 30 %). Una generación. */
  function chainBoom(pl, f, e) {
    if (f.ghost || C.ghost) return;
    const R = 40 * radMul(pl);
    if (G.FX.explosion) G.FX.explosion(e.x, e.y, R, { mini: true });
    else { G.FX.ring(e.x, e.y, 3, R, f.col, 0.22, 3); G.FX.burst(e.x, e.y - 6, f.col, 6, 100); }
    for (const o of foes(pl, e.x, e.y, R)) {
      if (o === e || !alive(o)) continue;
      hit(pl, o, f.dmg * 0.3, f.col, o.x - e.x, o.y - e.y, 0, f.m);
    }
    for (const p of G.World.propsInCircle(e.x, e.y, R)) G.World.damageProp(p, f.dmg * 0.3, f.col);
  }

  // ---------------- Sorpresa ----------------
  /** ×fresh contra quien tiene la vida llena (jefes ×1,5). */
  function fakeOutMul(e, m) {
    if (!e || e.uid || !(e.maxHp > 0) || e.hp < e.maxHp - 0.5) return 1;
    return isBoss(e) ? 1.5 : (m.fresh || 1);
  }
  function fakeOutStun(e, m) {
    if (!alive(e) || isBoss(e)) return;
    stunFoe(e, m.stun);
    if (G.FX.stunMark) G.FX.stunMark(e, 0.4);
  }

  G.Combat.register({
    normalTick, gritAdd, gritMul, hurtHook, noteFoe, retaliateTarget,
    tackle, tackleShock, gigaImpact, stunFoe, extreme, rapidSpin, spinRoll, uproarCd,
    substitute, decoyFor, decoyFrom, drawNormalAir, drawNormalGround,
    bestLine, prism, superFang, fangBite, swiftTargets, swiftCarry, triTag, triHit, triSplit,
    explosion, boom, chainBoom, fakeOutMul, fakeOutStun,
    fieldTick: { decoy: tickDecoy, decoyNet: tickDecoyNet }
  });
})();
