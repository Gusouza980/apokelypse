/* ============ combat-ground.js — código de combate propio de los ataques de Tierra ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js. (Tierra no tenía código propio: nace sin migración.)
 * Hilo del tipo (docs/ataques-terra-ficha.md): Anclado (`root`) y daño ×(1 + 0,05·k·Anclado) (G.TypeStatus.groundMul, dressHit de combat.js).
 *   `root: n` del golpe = acumulaciones por golpe; `seismK: 2` = golpe sísmico (la regla vale el doble).
 * Primitiva `terrain(pl, m, x, y, o)`: campo { kind:'terrain', x, y, r, life, root, slow, dmg } que cada `every` s ancla/frena/daña.
 *   Tope 6 por jugador (grupo 'main'; las estacas de Mil Flechas van en el grupo 'stake', tope 12): el más viejo se marca `gone`.
 * Qué hay aquí:
 *   terrain / tickTerrain / terrainEnd / drawEarthGround   la primitiva (dibujo: G.VFX.drawTerrain de vfx-ground.js)
 *   groundTick / rootAdd / groundBuff / sandstorm          Recogida, Chapoteo Lodo, Tormenta Arena (sandstorm-ground)
 *   mudMiss / mudBomb                                      Disparo Lodo (gota que falla), Bomba Lodo
 *   bulldoze                                               Terratemblor: pulso, pulso, Sacudida
 *   bonePlant / boneTip                                    Huesomerang clavado, Hueso Palo
 *   spikeAhead / minePop                                   Púas delante + terreno + cadena
 *   sandTomb / sandTomb2 / sandCollapse / sandField        Arenas Movedizas, Zona Arena
 *   magnitude (+ campo 'magnitude')                        Magnitud 4–10
 *   dig / digEmerge                                        Excavar
 *   stompZone / stompWave2 / stompFx                       Pataleta
 *   arrowRain / stakeBorn / arrowLand                      Mil Flechas
 *   drillStrike / drillEnd                                 Taladro
 * Cooperativo: bajo ghost todo es sólo visual (sin daño ni estado). `ghost` se lee SIEMPRE como C.ghost.
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, foes, hit, fields, pending, payload, radMul, statusK, spotFor, QSTEP } = C;

  const alive = e => !!e && !e.dead && !e.eliminated;
  const isBoss = e => !!(e.uid || e.boss || e.legend || e.judge || e.invasion || e.finale);
  const rand = (a, b) => G.U.rand(a, b);
  const anchored = e => !!e && (e.root > 0 || (e.net && G.TypeStatus && (e.net.st2 & G.TypeStatus.BIT.root)));
  /** Llama al dibujo del visual si existe (G.FX.nombre). Devuelve true si existía. */
  function fx(name, ...a) {
    const f = G.FX && G.FX[name];
    if (typeof f !== 'function') return false;
    try { f.apply(G.FX, a); } catch (err) { console.error('[Ground] FX.' + name, err); }
    return true;
  }
  const kick = k => { if (!C.ghost && G.Camera && G.Camera.kick) G.Camera.kick(k); };
  /** Cambia campos del golpe (seismK, root) mientras corre fn: hit() los lee de `m`. */
  function withM(m, over, fn) {
    const prev = {};
    for (const k in over) { prev[k] = m[k]; m[k] = over[k]; }
    try { return fn(); } finally { for (const k in over) { if (prev[k] === undefined) delete m[k]; else m[k] = prev[k]; } }
  }
  function stormOn() { const c = G.Weather && G.Weather.current; return !!(c && c.kind === 'sand'); }
  /** Proyectil corto del golpe (esquirlas, lascas, rocas, grumos). */
  function shot(pl, m, x, y, a, sp, dmg, life, r, col, vis, extra) {
    return G.Projectiles.spawn(Object.assign({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg, r, life, pierce: 0, color: col, homing: 0,
      hits: new Set(), vis, ghost: C.ghost, owner: pl
    }, payload(m), extra || {}));
  }
  /** Daño a props + enemigos en círculo con daño `dmg`. Devuelve la lista de enemigos. */
  function area(pl, m, x, y, r, dmg, col, knock) {
    const list = [];
    if (C.ghost) return list;
    for (const e of foes(pl, x, y, r)) { list.push(e); hit(pl, e, dmg, col, e.x - pl.x, e.y - pl.y, knock || 0, m); }
    for (const p of G.World.propsInCircle(x, y, r)) G.World.damageProp(p, dmg, col);
    return list;
  }
  /** Grupo más denso de enemigos a ≤ maxD de (x, y): { x, y, n } o null. */
  function denseSpot(x, y, maxD, cr) {
    const list = G.EnemyMgr.queryCircle(x, y, maxD).filter(e => alive(e) && !e.capturable).slice(0, 40);
    let best = null, bn = 0, bd = 1e12;
    for (const e of list) {
      let n = 0, sx = 0, sy = 0;
      for (const o of list) if (G.U.dist2(e.x, e.y, o.x, o.y) <= cr * cr) { n++; sx += o.x; sy += o.y; }
      const d = G.U.dist2(e.x, e.y, x, y);
      if (n > bn || (n === bn && d < bd)) { bn = n; bd = d; best = { x: sx / n, y: sy / n, n, e }; }
    }
    return best;
  }

  // ---------------- terreno ----------------
  /** o: { r, life, root, slow, dmg, every, first, look ('mud'|'sand'|'rock'), swirl, follow, endFn, collapse, ghost, col, vis, group, nodraw } */
  function terrain(pl, m, x, y, o) {
    o = o || {};
    const f = {
      kind: 'terrain', groundDraw: !o.nodraw, tk: o.look || 'rock', swirl: !!o.swirl, seed: (Math.random() * 1000) | 0,
      owner: pl, ghost: o.ghost != null ? o.ghost : C.ghost, m, col: o.col || '#b8864e', vis: o.vis,
      x, y, r: o.r || 30, t: 0, life: o.life || 2.5, root: o.root != null ? o.root : 1, slow: o.slow || 0, dmg: o.dmg || 0,
      every: o.every || 0.5, tick: o.first != null ? o.first : 0.2, follow: !!o.follow, endFn: o.endFn || null, collapse: o.collapse || 0, group: o.group || 'main'
    };
    fields.push(f);
    const cap = f.group === 'stake' ? 12 : 6;
    let n = 0;
    for (let i = fields.length - 1; i >= 0; i--) {
      const g = fields[i];
      if (g.kind !== 'terrain' || g.owner !== pl || g.gone || g.group !== f.group) continue;
      if (++n > cap) g.gone = true;
    }
    return f;
  }
  function tickTerrain(f, dt) {
    const pl = f.owner;
    if (!pl || pl.dead) return true;
    if (f.follow) { f.x = pl.x; f.y = pl.y; }
    if (f.ghost) return false;
    f.tick -= dt;
    if (f.tick > 0) return false;
    f.tick = f.every;
    const sk = statusK(pl), m = f.m;
    const prev = m.root;
    m.root = f.root;
    try {
      for (const e of foes(pl, f.x, f.y, f.r)) {
        if (!alive(e) || e.uid) continue;
        if (f.dmg > 0) hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
        else if (sk && f.root > 0 && e.applyRoot) e.applyRoot(f.root * sk);
        if (f.slow > 0 && sk && !e.dead && e.applySlow) e.applySlow(Math.min(0.8, f.slow * sk), 0.8);
      }
    } finally { if (prev === undefined) delete m.root; else m.root = prev; }
    if (f.dmg > 0) for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
    return false;
  }
  /** Fin de un terreno con `collapse` (Zona Arena evolucionada): desploma ×collapse el tic. */
  function terrainEnd(f) {
    if (!(f.collapse > 0)) return;
    fx('sandCollapse', f.x, f.y, f.r, null);
    kick(0.08);
    if (f.ghost || !f.owner || f.owner.dead) return;
    area(f.owner, f.m, f.x, f.y, f.r, f.dmg * f.collapse, f.col, 0);
  }
  function drawEarthGround(ctx, f, now, sk) {
    if (f.tk === 'pit') {
      if (G.FX.sandPit) return;                                     // el pozo lo dibuja FX.sandPit
      if (G.VFX.drawSandPit) { G.VFX.drawSandPit(ctx, f.x, f.y, f.r, now, sk, f.t, f.life, !!f.storm); return; }
      const a = Math.min(1, (f.life - f.t) * 2, f.t * 6);
      ctx.globalAlpha = 0.3 * a * sk; ctx.fillStyle = f.col;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.fill();
      return;
    }
    if (f.kind === 'stunzone' || f.kind === 'meteor') return;      // los dibuja FX.stompWarn / FX.stakeRain
    if (f.kind === 'terrain' && G.VFX.drawTerrain) { G.VFX.drawTerrain(ctx, f, now, sk, f.tk); return; }
    const a = Math.min(1, (f.life - f.t) * 3, f.t * 6);
    ctx.globalAlpha = 0.3 * a * sk; ctx.fillStyle = f.col;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.fill();
  }

  // ---------------- tick del jugador ----------------
  function groundTick(dt, pl) {
    if (pl.sandT > 0) { pl.sandT -= dt; if (pl.sandT < 0) pl.sandT = 0; }
    const src = pl.buffSrc;
    if (!src) return;
    const shore = src['shore-up'], mud = src['mud-sport'];
    if (!((shore && shore.n > 0) || (mud && mud.n > 0)) && !pl._grOn) return;
    pl._shoreT = (pl._shoreT || 0) - dt;
    if (pl._shoreT > 0) return;
    pl._shoreT = 1;                                                // Recogida: se lee 1 vez por segundo
    pl._grOn = false;
    if (shore && shore.n > 0) {
      pl._grOn = true;
      const def = G.Moves.BY_ID['shore-up'];
      let n = 0;
      for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, 140)) if (alive(e) && anchored(e)) n++;
      n = Math.min((def && def.anchorCap) || 6, n);
      shore.anchorMul = 1 + ((def && def.anchorRegen) || 0.04) * n;
      pl.shoreN = n;
      fx('shoreUp', pl, shore.anchorMul - 1, 0.4);
    } else if (shore) shore.anchorMul = 1;
    if (mud && mud.n > 0) { pl._grOn = true; fx('mudHalo', pl, mud.n, 0.4); }
  }
  /** Chapoteo Lodo: Anclado extra por golpe de Tierra (0,25 por acumulación, fracciones acumuladas). */
  function rootAdd(pl, sk) {
    const src = pl && pl.buffSrc && pl.buffSrc['mud-sport'];
    if (!src || !(src.n > 0)) return 0;
    const def = G.Moves.BY_ID['mud-sport'];
    pl._rootFrac = (pl._rootFrac || 0) + ((def && def.rootAdd) || 0.25) * src.n * (sk > 0 ? sk : 1);
    const n = Math.floor(pl._rootFrac);
    pl._rootFrac -= n;
    return n;
  }
  function groundBuff(pl, m) {
    const src = pl.buffSrc && pl.buffSrc[m.id];
    if (m.rootAdd) return fx('mudHalo', pl, src ? src.n : 1, 0.4);
    return fx('shoreUp', pl, 0.04 * (pl.shoreN | 0), 0.4);
  }
  /** Tormenta Arena (id sandstorm-ground): pone el clima; +10 % de velocidad a Tierra/Roca/Acero (pl.sandT). */
  function sandstorm(pl, m) {
    const dur = m.dur || 20;
    if (!fx('sandstorm', pl.x, pl.y)) G.FX.ring(pl.x, pl.y, 8, 90, '#e0bf73', 0.5, 3);
    if (C.ghost || !G.Weather) return;
    const fresh = G.Weather.ensure ? G.Weather.ensure('sand', dur) : (G.Weather.force('sand', dur), true);
    if (fresh && G.Coop && (G.Coop.isHost || (G.Watch && G.Watch.hosting))) G.Coop.broadcast(['wx', 'sand', dur]);
    if (pl.mon && pl.mon.types.some(t => t === 'ground' || t === 'rock' || t === 'steel')) pl.sandT = Math.max(pl.sandT || 0, dur);
  }

  // ---------------- Disparo Lodo / Bomba Lodo ----------------
  function mudMiss(pl, m, p, col, vis) {
    fx('mudSplat', p.x, p.y, 1);
    if (!(m.mudPool > 0)) return;
    terrain(pl, m, p.x, p.y, { r: 22, life: m.mudPool, dmg: p.dmg * 0.25, root: 1, look: 'mud', ghost: p.ghost, col, vis });
  }
  function mudBomb(pl, m, p, col, hitE) {
    if (p.lump || p.mudDone) return;
    p.mudDone = true;
    const R = rad(pl, m), pr = R * (m.poolK || 0.85), pool = m.pool || 2.5;
    // FX.mudBomb dibuja también la poza (opt.puddle): el terreno lógico no dibuja (nodraw) si existe
    const drew = fx('mudBomb', p.x, p.y, R, { puddle: pool, pr, evo: m.lumps > 0 });
    if (!drew) G.FX.ring(p.x, p.y, 4, R, col, 0.3, 3);
    if (G.Camera.sees(p.x, p.y, 60)) { G.Audio.sfx('break'); kick(0.05); }
    if (!p.ghost) {
      const dmg = p.dmg * (hitE ? 0.75 : 1);
      for (const e of foes(pl, p.x, p.y, R)) if (e !== hitE) hit(pl, e, dmg, col, e.x - p.x, e.y - p.y, 0, m);
      for (const pr2 of G.World.propsInCircle(p.x, p.y, R)) G.World.damageProp(pr2, dmg, col);
    }
    terrain(pl, m, p.x, p.y, { r: pr, life: pool, dmg: p.dmg * 0.2, root: 1, slow: 0.35, look: 'mud', ghost: p.ghost, col, vis: p.vis, nodraw: drew });
    for (let i = 0; i < (m.lumps | 0); i++) {
      const a = (i / m.lumps) * 6.2832 + rand(-0.2, 0.2);
      shot(pl, m, p.x, p.y, a, 240, p.dmg * 0.35, 0.3, 5, col, p.vis, { ghost: p.ghost, lump: true });
    }
  }

  // ---------------- Terratemblor ----------------
  function bulldoze(pl, m) {
    const { col, vis } = castLook(pl, m);
    const store = pl._beat || (pl._beat = {});
    const n = store[m.id] = (store[m.id] | 0) + 1;
    const big = n % ((m.beat | 0) || 3) === 0;
    const R = rad(pl, m) * (big ? 1.5 : 1);
    if (!fx('dustRing', pl.x, pl.y, R, big ? { big: true } : null)) { G.FX.ring(pl.x, pl.y, R * 0.5, R, col, 0.28, 2); if (big) kick(0.1); }
    if (C.ghost) { if (big && m.shards) fx('rockShards', pl.x, pl.y, 140, m.shards); return; }
    const base = m.dmg * pl.atkFor(m);
    if (!big) { area(pl, m, pl.x, pl.y, R, base, col, 0); return; }
    withM(m, { seismK: 2, root: 2 }, () => area(pl, m, pl.x, pl.y, R, base * 2, col, 90));
    if (m.shards > 0) {
      fx('rockShards', pl.x, pl.y, 140, m.shards);
      const n2 = m.shards, a0 = rand(0, 6.2832), pick = new Set([0, Math.floor(n2 / 2)]);
      for (let i = 0; i < n2; i++) {
        const a = a0 + (i / n2) * 6.2832;
        shot(pl, m, pl.x, pl.y, a, 280, base * 0.4, 0.5, 7, col, vis, pick.has(i)
          ? { onExpire: p => terrain(pl, m, p.x, p.y, { r: 28, life: 2.5, dmg: base * 0.2, root: 1, look: 'rock', col }) } : {});
      }
    }
  }

  // ---------------- Huesomerang / Hueso Palo ----------------
  function bonePlant(pl, m, p, col, vis) {
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    p.plant = m.plant;
    p.onPlant = q => {
      fx('boneStuck', q.x, q.y, m.plant, ang);
      terrain(pl, m, q.x, q.y, { r: 26, life: m.plant, dmg: q.dmg * 0.35, root: 1, look: 'rock', ghost: q.ghost, col, vis, first: 0.15 });
    };
    if (m.lascas > 0) p.onUproot = q => {
      fx('boneChips', q.x, q.y, ang, m.lascas, 0.7);
      if (q.ghost) return;
      for (let i = 0; i < m.lascas; i++) {
        const a = ang + (m.lascas === 1 ? 0 : (i / (m.lascas - 1) - 0.5) * 0.9);
        shot(pl, m, q.x, q.y, a, 320, q.dmg * 0.5, 0.4, 6, col, vis, { ghost: q.ghost });
      }
    };
  }
  function boneTip(pl, m, aim, R, col, vis, step) {
    const x = pl.x + Math.cos(aim) * R * 0.8, y = pl.y + Math.sin(aim) * R * 0.8, r = 36;
    const evo = !!m.stones;
    if (!fx('boneSmash', x, y, aim, r, { evo })) G.FX.ring(x, y, 4, r, col, 0.3, 3);
    if (C.ghost) return;
    withM(m, { seismK: 2 }, () => area(pl, m, x, y, r, m.dmg * pl.atkFor(m) * 0.6, col, (m.knock || 0) * 0.6));
    if (evo && step >= Math.max(0, (m.rapid | 0) - 1)) {
      for (let i = -1; i <= 1; i++) shot(pl, m, x, y, aim + i * 0.35, 300, m.dmg * pl.atkFor(m) * 0.4, 0.35, 6, col, { proj: 'rock', pal: vis && vis.pal, trail: vis && vis.trail });
    }
  }

  // ---------------- Púas ----------------
  function spikeAhead(pl, m, i, n) {
    const a = pl.aim + (n === 1 ? 0 : (i / (n - 1) - 0.5) * Math.min(1.5, 0.35 * n)) + rand(-0.06, 0.06);
    let d = rand(110, 150);
    for (; d > 30; d -= 20) if (G.World.isFree(pl.x + Math.cos(a) * d, pl.y + Math.sin(a) * d, 8, true)) break;
    return { x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d };
  }
  function minePop(f, trig) {
    const pl = f.owner, m = f.m, chained = !!f.viaChain;
    withM(m, { root: chained ? 2 : 1 }, () => C.blast(f, f.r, trig ? 1 : 0.5));
    fx('spikeBurst', f.x, f.y, f.r, { chain: chained });
    terrain(pl, m, f.x, f.y, { r: 40, life: 2, dmg: 0, root: 1, look: 'rock', ghost: f.ghost, col: f.col });
    if (!(m.chain > 0) || f.ghost) return;
    const ch = f.chain || (f.chain = { n: 1 });
    let k = 0;
    for (const g of fields) {
      if (ch.n >= m.chain) break;
      if (g === f || g.kind !== 'mine' || g.owner !== pl || g.m !== m || g.fuse != null || g.gone) continue;
      if (G.U.dist2(f.x, f.y, g.x, g.y) > 160 * 160) continue;
      g.fuse = 0.12 + 0.04 * k++; g.viaChain = true; g.chain = ch; ch.n++;
      fx('crackLink', f.x, f.y, g.x, g.y, g.fuse + 0.15);
    }
  }

  // ---------------- Arenas Movedizas / Zona Arena ----------------
  function addWell(pl, m, x, y, R, life, pull, col, vis, storm, ghost) {
    fields.push({ kind: 'vortex', groundDraw: true, tk: 'pit', storm, owner: pl, ghost, m, col, vis, x, y, t: 0, life, r: R,
                  tick: 0.15, dmg: m.dmg * pl.atkFor(m), pull, endFn: 'sandCollapse' });
    if (!fx('sandPit', x, y, R, life, { storm })) G.FX.ring(x, y, R, 6, col, 0.4, 3);
  }
  function sandTomb(pl, m) {
    const { col, vis } = castLook(pl, m), tg = spotFor(pl, m);
    const storm = stormOn();
    const x = tg ? tg.x : pl.x + Math.cos(pl.aim) * 120, y = tg ? tg.y : pl.y + Math.sin(pl.aim) * 100;
    const R = rad(pl, m) * (storm ? 1.25 : 1), life = (m.dur || 2.6) * (storm ? 1.5 : 1);
    const add = pl.vortexAdd | 0;
    const pull = (m.pull || 100) * (add ? 1 + 0.2 * add : 1);
    const spots = [{ x, y }];
    if (add && tg) {
      const near = G.EnemyMgr.queryCircle(pl.x, pl.y, C.reach(m, pl)).filter(e => e !== tg && !e.dead)
        .sort((a, b) => G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y));
      for (let k = 0; k < add && k < near.length; k++) spots.push({ x: near[k].x, y: near[k].y });
    }
    for (const s of spots) {
      addWell(pl, m, s.x, s.y, R, life, pull, col, vis, storm, C.ghost);
      if (m.twin > 0) pending.push({ t: m.twin, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'sandTomb2', x: s.x, y: s.y, R, life, pull, col, vis, storm });
    }
    const per = m.twin > 0 ? 2 : 1;
    const mine = fields.filter(f => f.kind === 'vortex' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - (2 + add) * per))) f.gone = true;
  }
  function sandTomb2(it) {
    if (!it.owner || it.owner.dead) return;
    addWell(it.owner, it.m, it.x + rand(-14, 14), it.y + rand(-10, 10), it.R, it.life, it.pull, it.col, it.vis, it.storm, C.ghost);
  }
  function sandCollapse(f) {
    const pl = f.owner, m = f.m;
    fx('sandCollapse', f.x, f.y, f.r, null);
    kick(0.1);
    if (f.ghost || !pl || pl.dead) { if (f.ghost) terrainGhost(pl, m, f); return; }
    area(pl, m, f.x, f.y, f.r, f.dmg * (m.collapse || 2.5), f.col, 0);
    if (m.collapseTerrain > 0) terrain(pl, m, f.x, f.y, { r: f.r * 0.8, life: m.collapseTerrain, dmg: f.dmg * 0.3, root: 1, look: 'sand', col: f.col, vis: f.vis });
  }
  function terrainGhost(pl, m, f) {
    if (m.collapseTerrain > 0) terrain(pl, m, f.x, f.y, { r: f.r * 0.8, life: m.collapseTerrain, look: 'sand', ghost: true, col: f.col });
  }
  function sandField(pl, m) {
    const { col, vis } = castLook(pl, m);
    const spot = denseSpot(pl.x, pl.y, 300, 70);
    const x = spot ? spot.x : pl.x + Math.cos(pl.aim) * 120, y = spot ? spot.y : pl.y + Math.sin(pl.aim) * 100;
    const R = rad(pl, m), life = m.dur || 5, dmg = m.dmg * pl.atkFor(m);
    const o = { r: R, life, dmg, every: m.every || 0.4, root: 1, slow: 0.25, look: 'sand', swirl: true, col, vis,
                collapse: m.collapse || 0, endFn: m.collapse ? 'terrainEnd' : null };
    terrain(pl, m, x, y, o);
    if (m.twin) terrain(pl, m, pl.x, pl.y, Object.assign({}, o, { r: R * 0.8, follow: true }));
  }

  // ---------------- Magnitud ----------------
  const MAG_W = [3, 4, 4, 3, 2.5, 1.5, 1];             // pesos de la magnitud 4..10 (media ≈ 6,3)
  function rollMag() {
    let r = Math.random() * 19;
    for (let i = 0; i < MAG_W.length; i++) { r -= MAG_W[i]; if (r <= 0) return 4 + i; }
    return 10;
  }
  function magnitude(pl, m) {
    const { col, vis } = castLook(pl, m);
    const M = rollMag(), u = (M - 4) / 6;
    const n = Math.max(1, Math.round(Math.max(1, m.count | 0) * (0.8 + 0.7 * u)));
    const dmg = m.dmg * pl.atkFor(m) * (0.7 + 1.1 * u);
    const mk = (ang, nn, d, lat) => fields.push({ kind: 'magnitude', owner: pl, ghost: C.ghost, m, col, vis, x: pl.x, y: pl.y, t: 0,
      ca: Math.cos(ang), sa: Math.sin(ang), ang, i: 0, n: nn, next: 0, dmg: d, mag: M, lateral: lat, lascas: 0 });
    mk(pl.aim, n, dmg, false);
    if (m.fan > 0) {
      const ns = Math.min(5, Math.max(1, Math.round(n * 0.6)));
      mk(pl.aim - m.fan, ns, dmg * 0.6, true); mk(pl.aim + m.fan, ns, dmg * 0.6, true);
    }
    kick(M >= 10 ? 0.22 : 0.1);
  }
  function tickMagnitude(f, dt) {
    const pl = f.owner, m = f.m;
    if (!pl) return true;
    f.next -= dt;
    while (f.next <= 0 && f.i < f.n) {
      f.next += 0.07; f.i++;
      const x = f.x + f.ca * f.i * QSTEP, y = f.y + f.sa * f.i * QSTEP, r = rad(pl, m) * (f.lateral ? 0.8 : 1);
      if (G.World.isWall(x, y)) { f.i = f.n; break; }
      if (G.Camera.sees(x, y, 40) && !fx('quakeStep', x, y, r, f.ang, f.mag, { lateral: f.lateral })) {
        G.FX.ring(x, y, 4, r, f.col, 0.3, 3);
        G.FX.burst(x, y - 4, f.col, 6, 120);
      }
      if (f.ghost) continue;
      for (const e of foes(pl, x, y, r)) {
        const was = anchored(e);
        hit(pl, e, f.dmg, f.col, e.x - x, e.y - y, m.knock || 0, m);
        if (m.lasca && was && f.lascas < 6) {
          f.lascas++;
          const a = rand(0, 6.2832);
          fx('quakeShard', e.x, e.y, a);
          shot(pl, m, e.x, e.y, a, 300, f.dmg * 0.35, 0.45, 5, f.col, f.vis);
        }
      }
      for (const p of G.World.propsInCircle(x, y, r)) G.World.damageProp(p, f.dmg, f.col);
    }
    return f.i >= f.n;
  }

  // ---------------- Excavar ----------------
  function dig(pl, m) {
    const { col, vis } = castLook(pl, m);
    const maxD = (m.radius || 200) + 20;
    const hitR = (m.hitR || 60) * radMul(pl);
    const dmg = m.dmg * pl.atkFor(m) * (pl.synDash ? 1.2 : 1);
    if (!C.ghost) pl.invuln = Math.max(pl.invuln || 0, 0.5);
    pl.hideT = Math.max(pl.hideT || 0, 0.32);
    fx('digDive', pl.x, pl.y, { evo: !!m.entry });
    let dest = null;
    if (!C.ghost) {
      const sp = denseSpot(pl.x, pl.y, maxD, 60);
      if (sp) {
        const cands = [{ x: sp.x, y: sp.y }, { x: sp.e.x, y: sp.e.y }];
        for (const c of cands) if (G.World.isFree(c.x, c.y, pl.r * 0.8, true)) { dest = c; break; }
      }
      if (!dest) {                                              // sin grupo libre: por delante hasta donde se pueda
        let d = 0;
        for (let k = 8; k <= Math.min(maxD, 160); k += 8) { if (!G.World.isFree(pl.x + Math.cos(pl.aim) * k, pl.y + Math.sin(pl.aim) * k, pl.r * 0.8, true)) break; d = k; }
        dest = { x: pl.x + Math.cos(pl.aim) * d, y: pl.y + Math.sin(pl.aim) * d };
      }
      fx('digTrail', pl.x, pl.y, dest.x, dest.y, 0.3);
      if (m.entry) withM(m, { seismK: 2 }, () => area(pl, m, pl.x, pl.y, hitR, dmg * 0.6, col, 0));
    }
    pending.push({ t: 0.3, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'digEmerge', col, vis, dest, hitR, dmg });
  }
  function digEmerge(it) {
    const pl = it.owner, m = it.m;
    if (!pl || pl.dead) return;
    if (C.ghost || !it.dest) { fx('digEmerge', pl.x, pl.y, it.hitR, { evo: !!m.entry }); return; }
    pl.x = it.dest.x; pl.y = it.dest.y;
    G.World.collide(pl);
    pl.hideT = 0;
    fx('digEmerge', pl.x, pl.y, it.hitR, { evo: !!m.entry });
    area(pl, m, pl.x, pl.y, it.hitR, it.dmg, it.col, 0);        // m.seismK = 2 y m.root = 2 del propio golpe
    kick(0.14);
    for (let i = 0; i < (m.rocks | 0); i++) {
      const a = (i / m.rocks) * 6.2832 + rand(-0.15, 0.15);
      shot(pl, m, pl.x, pl.y, a, 240, it.dmg * 0.35, 0.4, 6, it.col, { proj: 'rock', pal: it.vis && it.vis.pal, trail: it.vis && it.vis.trail });
    }
  }

  // ---------------- Pataleta ----------------
  function stompZone(pl, m) {
    const { col, vis } = castLook(pl, m), tg = spotFor(pl, m);
    if (!tg) return;
    const store = pl._beat || (pl._beat = {});
    const n = store[m.id] = (store[m.id] | 0) + 1;
    const third = n % 3 === 0;
    const R = rad(pl, m), dmg = m.dmg * pl.atkFor(m) * (third ? 1.6 : 1);
    fields.push({ kind: 'stunzone', stomp: true, groundDraw: !!G.FX.stompWarn, owner: pl, ghost: C.ghost, m, col, vis, x: tg.x, y: tg.y, t: 0, delay: 0.35, r: R, dmg, big: third });
    fx('stompWarn', tg.x, tg.y, R, 0.35, null);
    if (m.twin) pending.push({ t: 0.5, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'stompWave2', x: tg.x, y: tg.y, r: R * 1.4, dmg, col, vis });
  }
  function stompWave2(it) {
    if (!it.owner || it.owner.dead) return;
    fields.push({ kind: 'stunzone', stomp: true, groundDraw: !!G.FX.stompWarn, owner: it.owner, ghost: C.ghost, m: it.m, col: it.col, vis: it.vis, x: it.x, y: it.y, t: 0, delay: 0.3, r: it.r, dmg: it.dmg, big: false });
    fx('stompWarn', it.x, it.y, it.r, 0.3, { wave2: true });
  }
  function stompFx(f) { fx('stomp', f.x, f.y, f.r, { third: !!f.big }); }

  // ---------------- Mil Flechas ----------------
  function arrowRain(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = Math.max(1, C.shots(pl, m, 1)), R = rad(pl, m);
    const fall = (m.fall || 0.6) * (pl.meteorAdd ? 0.8 : 1);
    const ca = Math.cos(pl.aim), sa = Math.sin(pl.aim), rows = Math.max(1, m.rows | 0);
    const useFx = !!G.FX.stakeRain;
    for (let r = 0; r < rows; r++) {
      const off = rows === 1 ? 0 : (r ? 1 : -1) * 26;
      for (let i = 0; i < n; i++) {
        const d = n === 1 ? 160 : 60 + 200 * i / (n - 1);
        const x = pl.x + ca * d - sa * off, y = pl.y + sa * d + ca * off;
        if (G.World.isWall(x, y)) continue;
        const delay = i * 0.07 + r * 0.18;
        const f = { kind: 'meteor', arrow: true, arrowFx: useFx, groundDraw: useFx, owner: pl, ghost: C.ghost, m, col, vis, x, y, t: -delay, fall, r: R, dmg: m.dmg * pl.atkFor(m) };
        fields.push(f);
        if (useFx) {
          if (delay <= 0) fx('stakeRain', x, y, 26, fall, { stay: m.linger || 0.25 });
          else pending.push({ t: delay, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'stakeBorn', x, y, fall, stay: m.linger || 0.25 });
        }
      }
    }
  }
  function stakeBorn(it) { fx('stakeRain', it.x, it.y, 26, it.fall, { stay: it.stay }); }
  function arrowLand(f) {
    const pl = f.owner, m = f.m;
    if (!f.ghost && pl && !pl.dead) {
      for (const e of foes(pl, f.x, f.y, f.r)) if (alive(e) && !e.uid && e.applyStun) e.applyStun((m.stun || 0.4) * (isBoss(e) ? 0.35 : 1));
    }
    if (m.linger > 0) terrain(pl, m, f.x, f.y, { r: f.r * 0.9, life: m.linger, dmg: 0, root: 1, look: 'rock', ghost: f.ghost, col: f.col, group: 'stake', nodraw: !!G.FX.stakeRain });
  }

  // ---------------- Taladro ----------------
  function drillStrike(pl, f, len, mouth, ca, sa, onBeam, mx, my) {
    const m = f.m, list = [];
    for (const e of foes(pl, mx, my, len / 2 + f.w)) if (onBeam(e.x, e.y, e.r)) list.push(e);
    list.sort((a, b) => ((a.x - mouth.x) * ca + (a.y - mouth.y) * sa) - ((b.x - mouth.x) * ca + (b.y - mouth.y) * sa));
    const keep = 1 + (m.pierce | 0);
    for (let i = 0; i < list.length && i < keep; i++) {
      const e = list[i], key = e.uid != null ? 'u' + e.uid : e.id;
      const rec = f.ramp.get(key) || { e, n: 0 };
      f.ramp.set(key, rec);
      const mul = Math.min(2.2, 1 + 0.12 * rec.n);
      rec.n++;
      hit(pl, e, f.dmg * mul, f.col, ca, sa, m.knock || 0, m);
      fx('drillHit', e.x, e.y - (e.bodyH || 16) * 0.4, f.aim, 2);
      if (e.dead) f.ramp.delete(key);
    }
  }
  function drillEnd(f) {
    const pl = f.owner, m = f.m;
    if (f.ghost || !pl || pl.dead || !(m.finale > 0) || !f.ramp) return;
    for (const rec of f.ramp.values()) {
      const e = rec.e;
      if (!alive(e)) continue;
      fx('drillBurst', e.x, e.y, 40);
      withM(m, { root: m.finale }, () => area(pl, m, e.x, e.y, 40, f.dmg * 2.5, f.col, 0));
    }
    f.ramp.clear();
  }

  G.Combat.register({
    groundTick, rootAdd, groundBuff, sandstorm, drawEarthGround, terrainEnd,
    mudMiss, mudBomb, bulldoze, bonePlant, boneTip, spikeAhead, minePop,
    sandTomb, sandTomb2, sandCollapse, sandField, magnitude, dig, digEmerge,
    stompZone, stompWave2, stompFx, arrowRain, stakeBorn, arrowLand, drillStrike, drillEnd,
    fieldTick: { terrain: tickTerrain, magnitude: tickMagnitude }
  });
})();
