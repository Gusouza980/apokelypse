/* ============ combat-dragon.js — código de combate propio de los ataques de Dragón ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js (nace sin migración: antes no había código del tipo).
 * Hilo del tipo (docs/ataques/dragao-fichas.md, alternativa A): abrir la herida y cazar al herido.
 *   La regla del tipo (daño ×(1 + 0,75 × vida perdida)) vive en G.TypeStatus.dragonMul (dressHit de combat.js).
 *   «Herida» (wound): estado del enemigo, 4 s, la regla cuenta +25 % de vida perdida. X.wound(e) la aplica; sólo los golpes con `wound`.
 *   Mira `prey`: X.preyPick = los N enemigos con menos % de vida (la Herida cuenta) dentro de un radio.
 * Qué hay aquí:
 *   wound / weakened / preyPick   Herida, «¿< 50 % de vida?» (Garra: crítico) y la mira por vida
 *   dragonTick                    caducan cansancio (Enfado), Muda (Ráfaga Escamas), Frenesí y la recarga del bote de la Garra
 *   frenzyHit                     Frenesí (syn_frenzy): +6 % de daño de Dragón por acumulación; sube al golpear a un enemigo con < 30 %
 *   dragonFork                    Furia Dragón evolucionada: dos ramas de llama a los más heridos cerca de la línea
 *   dragonEmber                   Dragoaliento evolucionado: la bocanada que llega al final se queda como brasa (campo 'dragonEmber')
 *   meleeFx / tailLook / pounce   Garra Dragón (crítico visible, bote evolucionado) y Cola Dragón (vis.step, riscos de empuje)
 *   tailReturn                    Cola Dragón evolucionada: 0,15 s después la cola vuelve por delante
 *   rampageFx / outrageEnd        Enfado: dibujo del crescendo; al acabar la furia, cansancio o (evolucionado) rugido
 *   dracoMeteor / cometShards / shardLand   Cometa Draco: grupo más denso, fragmentos a los más heridos, explosión de cada uno (evo)
 *   preyPick + dragonLeap         Pulso Dragón: caza al más herido y salta al rematar
 *   shedBurst / shedGain          Ráfaga Escamas: 1 de Muda al acabar cada ráfaga
 *   spaceRift                     Corte Vacío: campo 'rift' (tira hacia una LÍNEA) y, al cerrarse (endFn 'riftClose'), el corte
 * Helpers del motor: G.Combat.ctx. `ghost` se lee SIEMPRE como C.ghost (cambia en vivo).
 * Cooperativo: bajo ghost (golpe de un compañero) todo es sólo visual: sin daño, sin estado, sin mover al jugador.
 *   La Herida de un invitado viaja por G.Coop.status (código 'd') y el cliente la lee por e.net.st2 (bit 8192).
 *   Las copias de enemigos del cliente no se mueven (como el Remolino): el invitado no tira con Corte Vacío.
 * Los dibujos son de js/entities/vfx-dragon.js (contrato en su cabecera); aquí sólo se llaman si existen (G.FX.x && G.FX.x(...)).
 *   Garra/Cola/Enfado dibujan por G.FX.slash con vis.melee ('dragonclaw' | 'dragontail' | 'rampage'): el combate pone vis.step (cola)
 *   y vis.rampN (Enfado, 1..8) antes de llamarlo. El campo `meteor` del Cometa Draco cae con la forma dracocomet; al impactar,
 *   FX.dracoComet(impactOnly) y FX.dracoShard por fragmento. El pulso guarda p.hopAt (PROJ_DRAW lo lee para el anillo).
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, foes, hit, fields, pending, payload, shots, blast, meleeStrike, spotFor, reach, radMul, segDist2, inArc } = C;

  const alive = e => !!e && !e.dead && !e.eliminated;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fxPt = e => e.y - (e.bodyH || 20) * 0.5;
  const isBoss = e => !!(e.uid || e.boss || e.legend || e.judge || e.invasion || e.finale || e.riftBossDex);
  const shapeOr = (want, alt) => (G.VFX && G.VFX.SHAPES && G.VFX.SHAPES[want] ? want : alt);
  /** Llama al dibujo del visual si existe. Devuelve true si lo dibujó (para caer al dibujo genérico si no). */
  function fx(name, ...a) {
    const f = G.FX && G.FX[name];
    if (typeof f !== 'function') return false;
    try { f.apply(G.FX, a); } catch (err) { console.error('[Dragon] FX.' + name, err); }
    return true;
  }
  const lost = e => (G.TypeStatus ? G.TypeStatus.dragonLost(e) : 0);
  const hpFrac = e => (e && e.maxHp > 0 ? Math.max(0, e.hp) / e.maxHp : 1);

  // ---------------- Herida y mira por vida ----------------
  /** Aplica «Herida» (4 s). En el cliente de coop la pide al anfitrión (código 'd'). */
  function wound(e) {
    if (C.ghost || !e || e.dead || e.uid || e.capturable) return;
    if (!e.remote && e.wound > 0 && e.woundT > 3.4) return;          // ya está fresca: no la renueves a cada bocanada
    if (e.applyWound) e.applyWound(1); else if (e.applyType) e.applyType('wound', 1);
  }
  /** Garra Dragón: ¿le queda menos del 50 % de vida? (la Herida cuenta como +25 %) */
  const weakened = e => lost(e) >= 0.5;

  /** Los `n` enemigos con menos % de vida (la Herida cuenta) a menos de `r` de (x, y); el de vida llena sólo si no hay herido. */
  function preyPick(pl, x, y, r, n, exclude) {
    const list = [];
    for (const e of G.EnemyMgr.queryCircle(x, y, r)) {
      if (!alive(e) || e.capturable || (exclude && exclude.has && exclude.has(e.id))) continue;
      list.push(e);
    }
    list.sort((a, b) => (lost(b) - lost(a)) || (G.U.dist2(a.x, a.y, x, y) - G.U.dist2(b.x, b.y, x, y)));
    return list.slice(0, n);
  }

  // ---------------- tick del jugador: cansancio, Muda, Frenesí ----------------
  function dragonTick(dt, pl) {
    if (pl.tireT > 0) pl.tireT = Math.max(0, pl.tireT - dt);
    if (pl.shedT > 0) { pl.shedT -= dt; if (pl.shedT <= 0) { pl.shedT = 0; pl.shedN = 0; } }
    if (pl.frenzyT > 0) {
      pl.frenzyT -= dt;
      if (pl.frenzyT <= 0) { pl.frenzyT = 0; pl.frenzyN = 0; }
      else if ((pl._frenzyFx = (pl._frenzyFx || 0) - dt) <= 0) { pl._frenzyFx = 0.25; if (pl.frenzyN > 0) fx('frenzy', pl, pl.frenzyN, null, 0.5); }
    }
    if (pl.allMoves) for (const m of pl.allMoves()) if (m._pounceT > 0) m._pounceT -= dt;
  }

  // ---------------- Frenesí (syn_frenzy) ----------------
  /** Multiplicador de daño por Frenesí (se lee antes de sumar). Golpear a alguien con < 30 % de vida suma 1 (máx. 5, 3 s). Sólo local. */
  function frenzyHit(pl, e) {
    if (!pl || !pl.frenzyOn || pl.remote) return 1;
    const mul = 1 + 0.06 * (pl.frenzyN | 0);
    if (e && e.maxHp > 0 && hpFrac(e) < 0.3) { pl.frenzyN = Math.min(5, (pl.frenzyN | 0) + 1); pl.frenzyT = 3; }
    return mul;
  }

  // ---------------- Furia Dragón evolucionada: ramas ----------------
  function nearestOnSeg(ax, ay, bx, by, x, y) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0;
    return { x: ax + dx * t, y: ay + dy * t };
  }
  /** Del rayo (x0,y0)→(x1,y1) salen `fork` llamas que se curvan hasta los más heridos a ≤ 80 px de la línea (60 % del daño). */
  function dragonFork(pl, m, x0, y0, x1, y1, col, vis) {
    const n = m.fork | 0;
    if (n <= 0) return;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.hypot(x1 - x0, y1 - y0) / 2 + 90;
    const cand = foes(pl, cx, cy, half).filter(e => alive(e) && !e.capturable && segDist2(x0, y0, x1, y1, e.x, e.y) <= (80 + (e.r || 10)) ** 2);
    cand.sort((a, b) => (lost(b) - lost(a)) || (a.id - b.id));
    const dmg = m.dmg * pl.atkFor(m) * 0.6;
    for (const e of cand.slice(0, n)) {
      const q = nearestOnSeg(x0, y0, x1, y1, e.x, e.y);
      if (!fx('dragonFork', q.x, q.y - G.LIFT, e.x, fxPt(e), vis && vis.pal)) G.FX.spark(q.x, q.y - G.LIFT, col, e.x - q.x, e.y - q.y, 4);
      if (C.ghost) continue;
      hit(pl, e, dmg, col, e.x - q.x, e.y - q.y, 0, m);
    }
  }

  // ---------------- Dragoaliento evolucionado: brasas ----------------
  function dragonEmber(pl, m, p, col, vis) {
    if (!pl || !m || !(m.curtain > 0)) return;
    let mine = 0;
    for (const f of fields) if (f.kind === 'dragonEmber' && f.owner === pl) mine++;
    if (mine >= 24) return;                                                 // cortina con tope: no se acumulan sin fin
    fields.push({ kind: 'dragonEmber', owner: pl, ghost: !!p.ghost, m, col, vis, x: p.x, y: p.y, t: 0, life: m.curtain, r: 24,
                  tick: 0.1, dmg: m.dmg * pl.atkFor(m) * 0.4 });
    if (!fx('dragonEmber', p.x, p.y - G.LIFT * 0.4, m.curtain, vis && vis.pal)) G.FX.burst(p.x, p.y - G.LIFT * 0.5, col, 4, 40);
  }
  function tickEmber(f, dt) {
    f.tick -= dt;
    if (f.tick <= 0) { f.tick = 0.3; blast(f, f.r); }                      // 40 % del daño cada 0,3 s; blast→hit aplica la Herida (m.wound)
    return false;
  }

  // ---------------- Garra y Cola ----------------
  /** Cola Dragón: vis.step para el dibujo (0 = atrás, 1 = la vuelta por delante de la evolución). */
  function tailLook(vis, step) { vis.step = step | 0; }
  /** Por cada golpeado: Garra Dragón (crítico = zarpazos blancos con escamas, una vez por golpe) y Cola Dragón (riscos de empuje). */
  function meleeFx(pl, m, e, hr, aim, R, col, vis) {
    if (m.rear) { fx('dragonPush', e.x, fxPt(e), Math.atan2(e.y - pl.y, e.x - pl.x)); return; }
    if (!(hr && hr.crit)) return;
    const now = performance.now();
    if (pl._clawCritAt && now - pl._clawCritAt < 120) return;
    pl._clawCritAt = now;
    if (!fx('dragonClaw', pl.x, pl.y - G.LIFT * 0.5, aim, R, vis && vis.pal, { crit: true })) G.FX.burst(e.x, fxPt(e), '#ffffff', 5, 90);
  }

  /** Garra evolucionada: si un enemigo del arco queda con < 30 %, salta (≤ 110 px) al más herido a ≤ 150 px y rasga otra vez. Recarga 1,2 s. */
  function pounce(pl, m, aim, R, half, col, vis) {
    if (C.ghost || pl.dead || pl.remote || (m._pounceT || 0) > 0) return;
    let low = false;
    for (const e of foes(pl, pl.x, pl.y, R)) {
      if (alive(e) && !e.uid && e.maxHp > 0 && hpFrac(e) < 0.3 && inArc(pl.x, pl.y, e.x, e.y, aim, half)) { low = true; break; }
    }
    if (!low) return;
    const tg = preyPick(pl, pl.x, pl.y, 150, 1)[0];
    if (!tg) return;
    const sx = pl.x, sy = pl.y;
    const dx = tg.x - sx, dy = tg.y - sy, d = Math.hypot(dx, dy) || 1;
    const go = Math.min(110, Math.max(0, d - ((pl.r || 12) + (tg.r || 10)) * 0.7));
    const ca = dx / d, sa = dy / d;
    let len = 0;
    for (let k = 8; k <= go; k += 8) {
      if (!G.World.isFree(sx + ca * k, sy + sa * k, (pl.r || 12) * 0.8, true)) break;
      len = k;
    }
    pl.x = sx + ca * len; pl.y = sy + sa * len;
    G.World.collide(pl);
    pl.invuln = Math.max(pl.invuln || 0, 0.2);                              // como el `dash`: un instante a salvo
    m._pounceT = 1.2;
    G.FX.ring(sx, sy, 4, 30, col, 0.25, 3);
    for (let k = 1; k <= 3; k++) G.FX.sp((vis && vis.proj) || 'streak', vis && vis.pal, sx + (pl.x - sx) * k / 4, sy + (pl.y - sy) * k / 4 - G.LIFT * 0.5, { life: 0.22, angle: Math.atan2(pl.y - sy, pl.x - sx) });
    const aimSave = pl.aim;
    pl.aim = Math.atan2(tg.y - pl.y, tg.x - pl.x);
    try { meleeStrike(pl, m, col, vis, 1, { noPounce: true }); }
    finally { pl.aim = aimSave; }
  }

  /** Cola Dragón evolucionada: 0,15 s después, segundo golpe por delante (×tailBack del daño, empuje menor). */
  function tailReturn(pl, m, col, vis) {
    pending.push({ t: 0.15, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'tailBackStrike', col, vis });
  }
  function tailBackStrike(item) {
    const pl = item.owner, m = item.m;
    if (!pl || pl.dead || !m) return;
    meleeStrike(pl, m, item.col, item.vis, 1, { dmg: m.tailBack, front: true, knock: 0.6 });
  }

  // ---------------- Enfado ----------------
  /** Cada golpe de la furia: vis.rampN (1..8) para el slash y el contorno rojo-violeta del sprite. Devuelve false: dibuja el slash de siempre. */
  function rampageFx(pl, m, f, R, k) {
    if (f.vis) f.vis.rampN = Math.min(8, k + 1);
    fx('rampage', pl, k + 1, 0.4, f.vis && f.vis.pal);
    return false;
  }
  /** Fin de la furia: cansancio (1 s, −15 % de velocidad) o, evolucionado, rugido 360° que aparta e hiere. */
  function outrageEnd(f) {
    const pl = f.owner, m = f.m;
    if (!pl || !m) return;
    if (m.roar > 0) {
      const R = 90 * radMul(pl);
      if (!fx('dragonRoar', pl.x, pl.y - G.LIFT * 0.5, R, f.vis && f.vis.pal)) G.FX.ring(pl.x, pl.y, 6, R, f.col, 0.4, 4);
      if (f.ghost || pl.dead) return;
      const d = m.dmg * pl.atkFor(m) * m.roar;
      for (const e of foes(pl, pl.x, pl.y, R)) {
        hit(pl, e, d, f.col, e.x - pl.x, e.y - pl.y, 160, m);
        wound(e);
      }
      for (const pr of G.World.propsInCircle(pl.x, pl.y, R)) G.World.damageProp(pr, d, f.col);
      G.Camera.kick(0.14);
    } else if (m.tire > 0 && !f.ghost && !pl.dead && !pl.remote) {
      pl.tireT = m.tire;
      fx('dizzy', pl, m.tire, f.vis && f.vis.pal);
    }
  }

  // ---------------- Cometa Draco ----------------
  /** Cae sobre el grupo más denso (centro = media de los vecinos a ≤ radio); con «Lluvia extra», el 2.º en el siguiente grupo más denso. */
  function dracoMeteor(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1), R = rad(pl, m);
    const fall = (m.fall || 1) * (pl.meteorAdd ? 0.8 : 1);
    const near = foes(pl, pl.x, pl.y, reach(m, pl)).filter(e => alive(e) && !e.capturable);
    const spots = [];
    if (near.length) {
      const R2 = R * R;
      const dens = near.map(e => {
        let c = 0, sx = 0, sy = 0;
        for (const o of near) if (G.U.dist2(e.x, e.y, o.x, o.y) <= R2) { c++; sx += o.x; sy += o.y; }
        return { c, x: sx / c, y: sy / c, d: G.U.dist2(e.x, e.y, pl.x, pl.y) };
      });
      dens.sort((a, b) => (b.c - a.c) || (a.d - b.d));
      for (const g of dens) {
        if (spots.length >= n) break;
        if (spots.every(s => G.U.dist2(s.x, s.y, g.x, g.y) > (R * 1.2) ** 2)) spots.push({ x: g.x, y: g.y });
      }
    } else spots.push({ x: pl.x + Math.cos(pl.aim) * 160, y: pl.y + Math.sin(pl.aim) * 120 });
    spots.forEach((s, i) => {
      fields.push({ kind: 'meteor', owner: pl, ghost: C.ghost, m, col, vis, x: s.x, y: s.y, t: -i * 0.15, fall, r: R,
                    dmg: m.dmg * pl.atkFor(m), draco: true });
    });
  }
  /** Al caer (campo 'meteor' con draco): el impacto se dibuja y `frags` fragmentos (40 % del daño) vuelan a los más heridos a ≤ 160 px. */
  function cometShards(f) {
    const pl = f.owner, m = f.m, n = m.frags | 0;
    if (!pl) return;
    fx('dracoComet', f.x, f.y, f.r, 0, f.vis && f.vis.pal, { impactOnly: true });
    if (!(n > 0)) return;
    const fragR = (m.fragBlast | 0) || 0;
    for (const e of preyPick(pl, f.x, f.y, 160, n)) {
      const d = Math.hypot(e.x - f.x, e.y - f.y);
      const fly = clamp(d / 520, 0.14, 0.34);                                 // el mismo tiempo que dibuja FX.dracoShard
      if (!fx('dracoShard', f.x, f.y - G.LIFT * 0.3, e.x, fxPt(e), f.vis && f.vis.pal, { blast: fragR })) G.FX.burst(e.x, fxPt(e), f.col, 5, 90);
      pending.push({ t: fly, ghost: f.ghost, owner: pl, m, kind: 'x', fn: 'shardLand', target: e, dmg: f.dmg * 0.4, col: f.col });
    }
  }
  /** El fragmento llega: golpea al enemigo y, evolucionado, estalla (radio `fragBlast`, su daño, sin repetir al golpeado). */
  function shardLand(item) {
    const pl = item.owner, m = item.m, e = item.target;
    if (item.ghost || !pl || pl.dead || !m) return;
    if (alive(e)) hit(pl, e, item.dmg, item.col, e.x - pl.x, e.y - pl.y, 0, m);
    const R = m.fragBlast | 0;
    if (!R) return;
    const cx = e ? e.x : 0, cy = e ? e.y : 0;
    for (const o of foes(pl, cx, cy, R)) {
      if (o === e || !alive(o)) continue;
      hit(pl, o, item.dmg, item.col, o.x - cx, o.y - cy, 0, m);
    }
    for (const pr of G.World.propsInCircle(cx, cy, R)) G.World.damageProp(pr, item.dmg, item.col);
  }

  // ---------------- Pulso Dragón ----------------
  /** Al acertar: si lo remató o lo dejó con < 15 %, el mismo pulso salta al siguiente más herido (≤ 140 px). */
  function dragonLeap(pl, p, e) {
    if (p.ghost) return false;
    const m = p.src, owner = p.owner || pl;
    if (p.leapN == null) p.leapN = m.leap | 0;
    if (p.leapN <= 0) return false;
    if (!(e.dead || (e.maxHp > 0 && e.hp / e.maxHp < 0.15))) return false;
    const nx = preyPick(owner, e.x, e.y, 140, 1, p.hits)[0];
    if (!nx) return false;
    p.leapN--;
    const sp = Math.hypot(p.vx, p.vy) || 280, d = Math.hypot(nx.x - e.x, nx.y - e.y) || 1;
    p.vx = (nx.x - e.x) / d * sp; p.vy = (nx.y - e.y) / d * sp;
    p.x = e.x; p.y = e.y;
    p.target = nx;
    p.t = Math.max(0, p.t - 0.6);                                           // el salto le da vida para llegar
    p.hopAt = p.t;                                                          // PROJ_DRAW: anillo y boca abierta
    if (!fx('dragonRoar', e.x, fxPt(e), 40, p.vis && p.vis.pal, { small: true })) G.FX.ring(e.x, fxPt(e), 4, 26, p.color, 0.25, 3);
    return true;
  }

  // ---------------- Ráfaga Escamas: Muda ----------------
  function shedBurst(pl, m, delay, col, vis) {
    pending.push({ t: delay, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'shedGain', col, vis });
  }
  function shedGain(item) {
    const pl = item.owner;
    if (!pl || pl.dead) return;
    if (item.ghost || pl.remote) { fx('shed', pl, 1, item.vis && item.vis.pal); return; }   // compañero: sólo se ven caer las escamas
    pl.shedN = Math.min(3, (pl.shedN | 0) + 1);
    pl.shedT = 2.5;
    fx('shed', pl, pl.shedN, item.vis && item.vis.pal);
  }

  // ---------------- Corte Vacío ----------------
  /** Abre la grieta (perpendicular a la mira) sobre el objetivo. Evolucionado: dos grietas en X. «Remolino extra»: +1 sitio, atrae +20 %. */
  function spaceRift(pl, m) {
    const { col, vis } = castLook(pl, m), tg = spotFor(pl, m);
    const x = tg ? tg.x : pl.x + Math.cos(pl.aim) * 120, y = tg ? tg.y : pl.y + Math.sin(pl.aim) * 100;
    const R = rad(pl, m), base = (m.def && m.def.radius) || 70;
    const L = (m.rift || 150) * R / base;
    const add = pl.vortexAdd | 0;
    const pull = (m.pull || 180) * (add ? 1 + 0.2 * add : 1);
    const spots = [{ x, y }];
    if (add && tg) {
      const near = G.EnemyMgr.queryCircle(pl.x, pl.y, reach(m, pl)).filter(e => e !== tg && alive(e))
        .sort((a, b) => G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y));
      for (let k = 0; k < add && k < near.length; k++) spots.push({ x: near[k].x, y: near[k].y });
    }
    const dmg = m.dmg * pl.atkFor(m), life = m.dur || 1;
    for (const s of spots) {
      const a0 = Math.atan2(s.y - pl.y, s.x - pl.x) + Math.PI / 2;
      for (const a of (m.cross ? [a0 + 0.7, a0 - 0.7] : [a0])) {
        const hx = Math.cos(a) * L / 2, hy = Math.sin(a) * L / 2;
        fields.push({ kind: 'rift', owner: pl, ghost: C.ghost, m, col, vis, x: s.x, y: s.y, t: 0, life, r: R, L, ang: a,
                      ax: s.x - hx, ay: s.y - hy, bx: s.x + hx, by: s.y + hy, tick: 0.35, dmg, pull, endFn: 'riftClose' });
        if (!fx('spaceRift', s.x - hx, s.y - hy - G.LIFT * 0.3, s.x + hx, s.y + hy - G.LIFT * 0.3, life, vis && vis.pal, { cross: !!m.cross })) G.FX.ring(s.x, s.y, R, 6, col, 0.4, 3);
      }
    }
    const per = m.cross ? 2 : 1;
    const mine = fields.filter(f => f.kind === 'rift' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - (2 + add) * per))) f.gone = true;
  }
  function tickRift(f, dt) {
    const pl = f.owner, m = f.m;
    if (!pl) return true;
    if (!f.ghost) {                                                          // tira hacia la línea (las copias del cliente no se mueven)
      for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.L / 2 + f.r * 1.4)) {
        if (!alive(e) || e.remote) continue;
        const q = nearestOnSeg(f.ax, f.ay, f.bx, f.by, e.x, e.y);
        const dx = q.x - e.x, dy = q.y - e.y, d = Math.hypot(dx, dy);
        if (d > f.r || d < 3) continue;
        const k = Math.min(d, f.pull * dt * (isBoss(e) ? 0.25 : 1));
        e.x += dx / d * k; e.y += dy / d * k;
      }
    }
    f.tick -= dt;
    if (f.tick <= 0) {
      f.tick = 0.4;
      if (!f.ghost && !pl.dead) {
        const R = f.r * 0.7;
        for (const e of foes(pl, f.x, f.y, f.L / 2 + R)) {
          if (segDist2(f.ax, f.ay, f.bx, f.by, e.x, e.y) <= (R + (e.r || 10)) ** 2) hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
        }
      }
    }
    return false;
  }
  /** Al cerrarse: el corte golpea todo lo que está sobre la línea (×closeDmg el daño del tique, con el +20 % de crítico del golpe). */
  function riftClose(f) {
    if (f.ghost) return;
    const pl = f.owner, m = f.m;
    if (!pl || pl.dead) return;
    const d = f.dmg * (m.closeDmg || 4);
    for (const e of foes(pl, f.x, f.y, f.L / 2 + 40)) {
      if (segDist2(f.ax, f.ay, f.bx, f.by, e.x, e.y) <= (30 + (e.r || 10)) ** 2) hit(pl, e, d, f.col, e.x - f.x, e.y - f.y, 0, m);
    }
    for (const pr of G.World.propsInCircle(f.x, f.y, f.L / 2 + 20)) {
      if (segDist2(f.ax, f.ay, f.bx, f.by, pr.x, pr.y) <= (30 + (pr.r || 8)) ** 2) G.World.damageProp(pr, d, f.col);
    }
    G.Camera.kick(0.14);
  }

  G.Combat.register({
    wound, weakened, preyPick, dragonTick, frenzyHit, dragonFork, dragonEmber, tailLook, meleeFx, pounce,
    tailReturn, tailBackStrike, rampageFx, outrageEnd, dracoMeteor, cometShards, shardLand, dragonLeap,
    shedBurst, shedGain, spaceRift, riftClose,
    fieldTick: { dragonEmber: tickEmber, rift: tickRift }
  });
})();
