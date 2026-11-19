/* ============ combat-poison.js — código de combate propio de los ataques de Veneno ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js.
 * Fio del tipo (docs/ataques/veneno-fichas.md): aplicar, espalhar, aproveitar o veneno.
 * Qué hay aquí:
 *   isPoisoned/isCorroded   «¿tiene veneno?» leído igual en el host y en el cliente cooperativo (e.poison / e.net.st & 2 · e.corrodeT / e.net.st & 32)
 *   splat / bomb            Residuos: al impactar salpica `splat` gotas hacia atrás del objetivo; evolucionado, explota y deja un charco 2 s
 *   stingAims               Picotazo Veneno: cada aguijón apunta al enemigo más cercano SIN veneno; venomPierce (evo) en combat.js
 *   toxicTick / gasPuff     Tóxico: «Gravemente envenenado» en cada tic del charco; evolucionado, el charco sube en una nube de gas al secarse
 *   spikeThrow/tickCaltrop  Púas Tóxicas: tapete de púas a la vista; no explotan, envenenan al pisarlas; evolucionado, saltan al acabarse
 *   acidPick / acidBurst    Bomba Ácida: salta a envenenados aún sin corroer; evolucionada, el último salto estalla en lluvia ácida
 *   venomTargets/venomPre   Carga Tóxica: caza envenenados y hace ×venom contra ellos; venomBurst (evo) estalla y envenena a los de alrededor
 *   sludgeMoat              Onda Tóxica evolucionada: anillo de charcos de lodo en el borde
 *   crossFly                Veneno X evolucionado: tras el segundo corte, la X sale volando y atraviesa a todos
 *   poisonHit               un único gancho en el acierto de proyectil (combat.js) para todo lo de arriba
 * Helpers del motor: G.Combat.ctx. `ghost` se lee SIEMPRE como C.ghost (cambia en vivo).
 * Cooperativo: bajo ghost sólo se ve (sin daño, sin estados). Los estados «Gravemente envenenado» y «Corroído» van por
 * G.Coop.status (códigos 'z' y 'a') y se leen en el cliente por e.net.st (bits 16 y 32).
 * Los dibujos son de js/entities/vfx-poison.js; aquí sólo se llaman si existen (G.FX.x && G.FX.x(...)).
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, foes, hit, payload, fields, shots, statusK, blast } = C;

  /** Límite de charcos por jugador para los golpes de Veneno (los demás tipos siguen con 18, ver trailPatch). */
  const PATCH_CAP = 30;
  const shapeOr = (want, alt) => (G.VFX && G.VFX.SHAPES && G.VFX.SHAPES[want] ? want : alt);

  const isPoisoned = e => !!e && (e.poison > 0 || !!(e.net && (e.net.st & 2)));
  const isCorroded = e => !!e && (e.corrodeT > 0 || !!(e.net && (e.net.st & 32)));
  const live = e => e && !e.dead && !e.eliminated;

  /** Copia ligera de un golpe con campos cambiados (charcos hijos). `dealt` sigue contando en el golpe original. */
  function derive(m, over) {
    const d = Object.assign(Object.create(m), over);
    Object.defineProperty(d, 'dealt', { get: () => m.dealt, set: v => { m.dealt = v; }, configurable: true });
    return d;
  }

  /** Quita los charcos más viejos por encima del límite. */
  function capPatches(pl) {
    const mine = fields.filter(o => o.kind === 'patch' && o.owner === pl && !o.gone);
    for (const o of mine.slice(0, Math.max(0, mine.length - PATCH_CAP))) o.gone = true;
  }

  /** Un charco de lodo hijo (Bomba Lodo, fosso de Onda Tóxica): campo 'patch' que ya daña cada 0,5 s y envenena. */
  function puddle(pl, m, x, y, col, vis, over, dmg, ghost) {
    const dm = derive(m, Object.assign({ kind: 'trail', poison: 1, knock: 0, badPoison: 0, gasCloud: 0, moat: 0, sludgeBomb: 0, splat: 0 }, over));
    fields.push({ kind: 'patch', owner: pl, ghost: !!ghost, m: dm, col, vis, x, y, t: 0, life: dm.dur, r: rad(pl, dm),
                  vfxScale: null, tick: 0.15, dmg });
    capPatches(pl);
  }

  // ---------------- Residuos ----------------
  /** La gota se esborracha: `splat` gotitas salen en abanico de ~70° hacia detrás del objetivo (35 % del daño, 1 acumulación cada una). */
  function splat(pl, p, e) {
    const m = p.src, n = Math.max(1, m.splat | 0);
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const pv = Object.assign({}, p.vis, { proj: shapeOr('sludge', p.vis && p.vis.proj) });
    if (G.FX.splat) G.FX.splat(p.x, p.y - G.LIFT * 0.5, ang, p.color, p.vis, n);
    for (let i = 0; i < n; i++) {
      const a = ang + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.22) + G.U.rand(-0.05, 0.05);
      G.Projectiles.spawn(Object.assign({
        x: p.x, y: p.y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
        dmg: p.dmg * (m.splatK || 0.35), r: Math.max(3, p.r * 0.55), life: 0.2, pierce: 0, color: p.color, homing: 0,
        hits: new Set(e ? [e.id] : []), vis: pv, ghost: !!p.ghost, owner: pl
      }, payload(m), { noSplat: true, drawScale: 0.5 }));
    }
  }
  /** Bomba Lodo (evolución): explosión (75 % del daño, 2 acumulaciones) y charco de lodo 2 s. */
  function bomb(pl, p, e) {
    const m = p.src, R = rad(pl, m);
    G.FX.ring(p.x, p.y, 4, R, p.color, 0.3, 3);
    G.FX.burst(p.x, p.y - 6, p.color, 9, 130);
    if (G.Camera.sees(p.x, p.y, 40)) G.Audio.sfx('break');
    if (!p.ghost) {
      const sk = statusK(pl), dmg = p.dmg * 0.75;
      if (e && !e.dead && sk && e.applyPoison) e.applyPoison(sk);
      for (const o of foes(pl, p.x, p.y, R)) {
        if (o === e || o.dead) continue;
        hit(pl, o, dmg, p.color, o.x - p.x, o.y - p.y, 0, m);
        if (!o.dead && sk && o.applyPoison) o.applyPoison(sk);
      }
      for (const pr of G.World.propsInCircle(p.x, p.y, R)) G.World.damageProp(pr, dmg, p.color);
    }
    puddle(pl, m, p.x, p.y, p.color, p.vis, { radius: 38, dur: 2 }, p.dmg * 0.4, p.ghost);
  }

  // ---------------- Picotazo Veneno ----------------
  /** Un ángulo por aguijón: primero los enemigos sin veneno (por cercanía), luego los demás. Mira manual: se respeta la del jugador. */
  function stingAims(pl, m, n) {
    if (G.Settings.get('aim') === 'manual') return null;
    const R = Math.min(520, C.reach(m, pl));
    const list = foes(pl, pl.x, pl.y, R).filter(live);
    if (!list.length) return null;
    const key = e => (isPoisoned(e) ? 1e7 : 0) + G.U.dist2(e.x, e.y, pl.x, pl.y);
    list.sort((a, b) => key(a) - key(b));
    const out = [];
    for (let i = 0; i < n; i++) {
      const e = list[i % list.length];
      out.push(Math.atan2(e.y - pl.y, e.x - pl.x));
    }
    return out;
  }

  // ---------------- Tóxico ----------------
  /** Tic del charco: daña como siempre (blast) y suma +1 «Gravemente envenenado» a cada enemigo dentro. */
  function toxicTick(f) {
    if (f.ghost) return;
    const pl = f.owner, m = f.m, sk = statusK(pl);
    for (const e of foes(pl, f.x, f.y, f.r)) {
      hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, m.knock || 0, m);
      if (sk && !e.dead && e.applyBadPoison) e.applyBadPoison(1);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
  }
  /** Gas Venenoso (evolución): al secarse, el charco sube en una nube (radio ×1,4): 80 % del daño y 2 acumulaciones. */
  function gasPuff(f) {
    const pl = f.owner, R = f.r * 1.4;
    if (G.FX.gasCloud) G.FX.gasCloud(f.x, f.y, R, f.col, f.vis);
    else { G.FX.ring(f.x, f.y, 4, R, f.col, 0.4, 2); G.FX.burst(f.x, f.y - 6, f.col, 6, 60); }
    if (f.ghost || !pl) return;
    const sk = statusK(pl);
    for (const e of foes(pl, f.x, f.y, R)) {
      hit(pl, e, f.dmg * 0.8, f.col, e.x - f.x, e.y - f.y, 0, f.m);
      if (sk && !e.dead && e.applyPoison) e.applyPoison(sk);
    }
  }

  // ---------------- Púas Tóxicas ----------------
  /** Lanza `count` púas en abanico a 70-130 px delante (voo 0,25 s). Ficam `dur` s e envenenam a quem pisa. */
  function spikeThrow(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1), R = rad(pl, m);
    const dmg = m.dmg * pl.atkFor(m) * (pl.synMineDmg || 1);
    for (let i = 0; i < n; i++) {
      const a = pl.aim + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.1) + G.U.rand(-0.08, 0.08);
      let d = G.U.rand(70, 130), x, y;
      do { x = pl.x + Math.cos(a) * d; y = pl.y + Math.sin(a) * d * 0.85; d -= 20; }
      while (d > 20 && !G.World.isFree(x, y, 6, true));
      fields.push({ kind: 'caltrop', owner: pl, ghost: C.ghost, m, col, vis, x, y, sx: pl.x, sy: pl.y, t: 0, fly: 0.25,
                    dur: m.dur || 6, r: R, dmg, hitT: new Map(), scan: 0 });
    }
    // Límite propio, separado de las demás minas (no apaga el Cerrojo Feérico ni las Púas de Tierra)
    const mine = fields.filter(f => f.kind === 'caltrop' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - (12 + 2 * n)))) f.gone = true;
    G.FX.ring(pl.x, pl.y, 4, 26, col, 0.25, 2);
  }
  /** Campo 'caltrop': vuela, se queda, daña (1 vez cada 0,8 s por enemigo) y envenena al pisarla; al acabarse puede saltar. */
  function tickCaltrop(f, dt) {
    const pl = f.owner, m = f.m;
    if (!pl) return true;
    if (f.t < f.fly) return false;
    if (f.t - f.fly >= f.dur) { if (m.spikeJump) spikeJump(f); return true; }
    if (f.ghost) return false;
    f.scan -= dt;
    if (f.scan > 0) return false;
    f.scan = 0.1;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (e.dead) continue;
      const last = f.hitT.get(e);
      if (last != null && f.t - last < 0.8) continue;
      f.hitT.set(e, f.t);
      hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
      f.flash = f.t;
    }
    if (f.propT == null || f.t - f.propT >= 0.8) {
      f.propT = f.t;
      for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
    }
    return false;
  }
  /** Púas Tóxicas evolucionadas: la púa que se acaba salta contra el enemigo más cercano (hasta 160 px) con el daño entero. */
  function spikeJump(f) {
    const pl = f.owner, m = f.m;
    let tg = null, bd = 160 * 160;
    for (const e of foes(pl, f.x, f.y, 160)) {
      if (e.dead) continue;
      const d = G.U.dist2(e.x, e.y, f.x, f.y);
      if (d < bd) { bd = d; tg = e; }
    }
    if (!tg) return;
    const a = Math.atan2(tg.y - f.y, tg.x - f.x), sp = 380;
    const pv = Object.assign({}, f.vis, { proj: shapeOr('caltrop', f.vis && f.vis.proj) });
    G.Projectiles.spawn(Object.assign({
      x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      dmg: f.dmg, r: 6, life: 0.45, pierce: 0, color: f.col, homing: 0,
      hits: new Set(), vis: pv, ghost: !!f.ghost, owner: pl
    }, payload(m)));
  }
  /** Dibujo de la púa en el suelo (llamado desde drawGroundFields, ya dentro de ctx.save). */
  function drawCaltrop(ctx, f, now, sk) {
    const k = Math.min(1, f.t / f.fly);
    const left = f.fly + f.dur - f.t;
    const sink = left < 0.4 ? Math.max(0, left / 0.4) : 1;
    const x = f.sx + (f.x - f.sx) * k, y = f.sy + (f.y - f.sy) * k;
    const lift = Math.sin(k * Math.PI) * 26;
    ctx.globalAlpha = 0.22 * sk * sink;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x, y, 7, 3, 0, 0, 6.2832); ctx.fill();
    const hot = f.flash != null && f.t - f.flash < 0.18;
    ctx.globalAlpha = 1;
    G.VFX.draw(ctx, shapeOr('caltrop', 'star'), f.vis.pal, x, y - 4 - lift + (1 - sink) * 4,
               { scale: hot ? 1.3 : 1, alpha: sk * sink, frame: Math.floor(now * 6 + f.x) & 1, angle: k < 1 ? k * 9 : 0 });
  }

  // ---------------- Bomba Ácida ----------------
  /** Siguiente rebote: envenenado y aún sin corroer primero; después el más cercano (radio 220). */
  function acidPick(p, from) {
    let best = null, bs = 1e12;
    for (const e of G.EnemyMgr.queryCircle(from.x, from.y, 220)) {
      if (e.dead || p.hits.has(e.id)) continue;
      const d = G.U.dist2(from.x, from.y, e.x, e.y);
      if (d > 220 * 220) continue;
      const s = (isPoisoned(e) && !isCorroded(e) ? 0 : 1e6) + d;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  /** Bomba Ácida evolucionada: el último salto estalla en lluvia ácida (radio `radius`): 50 % del daño y Corroído a todos. */
  function acidBurst(pl, p, e) {
    const m = p.src, R = rad(pl, m);
    if (G.FX.acidRain) G.FX.acidRain(p.x, p.y, R, p.color, p.vis);
    else { G.FX.ring(p.x, p.y, 4, R, p.color, 0.35, 3); G.FX.burst(p.x, p.y - 6, p.color, 8, 110); }
    if (p.ghost) return;
    const sk = statusK(pl);
    for (const o of foes(pl, p.x, p.y, R)) {
      if (o.dead) continue;
      if (o !== e) hit(pl, o, p.dmg * 0.5, p.color, o.x - p.x, o.y - p.y, 0, m);
      if (!o.dead && sk && o.applyCorrode) o.applyCorrode(m.corrode || 4);
    }
    for (const pr of G.World.propsInCircle(p.x, p.y, R)) G.World.damageProp(pr, p.dmg * 0.5, p.color);
  }

  // ---------------- Carga Tóxica ----------------
  /** Un objetivo por esfera: los envenenados más cercanos primero (si hay menos que esferas, se repiten). */
  function venomTargets(pl, m, n) {
    const list = foes(pl, pl.x, pl.y, 340).filter(e => live(e) && isPoisoned(e));
    if (!list.length) return null;
    list.sort((a, b) => G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y));
    const out = [];
    for (let i = 0; i < n; i++) out.push(list[i % list.length]);
    return out;
  }
  /** Antes de aplicar el veneno de este tiro: ¿ya estaba envenenado? Devuelve el multiplicador de daño y deja la marca en el proyectil. */
  function venomPre(p, e) {
    const w = isPoisoned(e);
    p._wp = w;
    return w && p.src.venom ? p.src.venom : 1;
  }
  /** Carga Tóxica evolucionada: al acertar a un envenenado estalla (radio `radius`): 50 % del daño y 2 acumulaciones a los de alrededor. */
  function venomBurst(pl, p, e) {
    const m = p.src, R = rad(pl, m);
    if (G.FX.venomBurst) G.FX.venomBurst(p.x, p.y - G.LIFT * 0.5, R, p.color, p.vis, true);
    else { G.FX.ring(p.x, p.y, 4, R, p.color, 0.3, 3); G.FX.burst(p.x, p.y - 6, p.color, 8, 120); }
    if (p.ghost) return;
    const sk = statusK(pl);
    for (const o of foes(pl, p.x, p.y, R)) {
      if (o === e || o.dead) continue;
      hit(pl, o, p.dmg * 0.5, p.color, o.x - p.x, o.y - p.y, 0, m);
      if (!o.dead && sk && o.applyPoison) o.applyPoison(sk);
    }
    for (const pr of G.World.propsInCircle(p.x, p.y, R)) G.World.damageProp(pr, p.dmg * 0.5, p.color);
  }

  // ---------------- Onda Tóxica ----------------
  /** Evolución: al acabar la onda, `moat` charcos de lodo en anillo en el borde (2,5 s). */
  function sludgeMoat(f) {
    const pl = f.owner, m = f.m, n = Math.max(1, m.moat | 0);
    const R = f.r * 0.92, a0 = G.U.rand(0, 6.2832);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.2832;
      puddle(pl, m, f.x + Math.cos(a) * R, f.y + Math.sin(a) * R, f.col, f.vis, { radius: 34, dur: 2.5 }, f.dmg * 0.3, f.ghost);
    }
  }

  // ---------------- Veneno X ----------------
  /** Evolución: tras el segundo corte, la X sale volando 170 px hacia delante (60 % del daño) y atraviesa a todos (1 golpe por enemigo). */
  function crossFly(pl, m, aim, col, vis) {
    const R = rad(pl, m), sp = 340;
    const pv = Object.assign({}, vis, { proj: shapeOr('poisonx', vis && vis.proj) });
    G.Projectiles.spawn(Object.assign({
      x: pl.x + Math.cos(aim) * R * 0.6, y: pl.y + Math.sin(aim) * R * 0.6, vx: Math.cos(aim) * sp, vy: Math.sin(aim) * sp,
      dmg: m.dmg * pl.atkFor(m) * 0.6, r: R * 0.45, life: 170 / sp, pierce: 999, color: col, homing: 0,
      hits: new Set(), vis: pv, ghost: C.ghost, owner: pl, drawScale: 1.6
    }, payload(m), { knock: 20 }));
  }

  // ---------------- gancho único del acierto de proyectil ----------------
  /** Llamado por combat.js tras cada acierto de un proyectil de tipo Veneno (también bajo ghost, sólo visual). */
  function poisonHit(pl, p, e, sk) {
    const m = p.src;
    if (!m) return;
    if (m.corrode && sk && e && !e.dead && !p.ghost && e.applyCorrode) e.applyCorrode(m.corrode);
    if (p.noSplat) return;
    if (m.splat) splat(pl, p, e);
    if (m.sludgeBomb) bomb(pl, p, e);
    if (m.venom && G.FX.venomBurst && !m.venomBurst) G.FX.venomBurst(p.x, p.y - G.LIFT * 0.5, 16, p.color, p.vis, !!p._wp);
    if (m.venomBurst && (p._wp || p.ghost)) venomBurst(pl, p, e);
  }

  G.Combat.register({
    PATCH_CAP, isPoisoned, poisonHit, stingAims, toxicTick, gasPuff, spikeThrow, drawCaltrop, acidPick, acidBurst,
    venomTargets, venomPre, sludgeMoat, crossFly,
    fieldTick: { caltrop: tickCaltrop }
  });
})();
