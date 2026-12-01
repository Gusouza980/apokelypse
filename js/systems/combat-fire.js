/* ============ combat-fire.js — código de combate propio de los ataques de Fuego ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js.
 * Fio del tipo (docs/ataques/fogo-fichas.md): acender, avivar, alastrar, detonar la quemadura.
 * Qué hay aquí:
 *   isBurning / ignite   «¿está quemándose?» (e.burn / e.net.st & 1) y quemadura con Virulencia + marca de Incendio
 *   combust / combustNow Combustión: consume TODAS las quemaduras y hace de golpe 1,6 × acumulaciones × (1 + 0,06 × nivel) × 6 × k × dotDmgMul
 *                        (jefe: tope del 4 % de la vida máx.). En el cliente cooperativo va por G.Coop.status 'u' y la calcula el anfitrión
 *   blazeMark / blazeDeath  «Incendio» (syn_blaze): quien quema marca al enemigo (e.blaze, cliente: código 'e'); si muere quemado,
 *                        pasa la mitad de sus quemaduras a los (1 + mejoras) enemigos más cercanos (sólo anfitrión)
 *   fireStar             Ascuas evolucionada: al impactar estalla en una estrella de 5 brazos (el crecimiento por distancia está en projectile.js)
 *   jetHeat              Lanzallamas: «Calor», +heat de daño por tic seguido en el mismo enemigo (hasta ×heatMax)
 *   spinHold / fireRing  Giro Fuego: las llamas prenden a quien tocan (campo 'fireHold'); evolucionado, anillo continuo (campo 'fireRing')
 *   stoke / hazeStart    Onda Ígnea: aviva a los que ya se queman; evolucionada, deja el aire ardiendo (campo 'haze')
 *   wispRoam             Fuego Fatuo: la linterna flota hacia el grupo más cercano; evolucionada, atrae a los de alrededor
 *   rollHeat/rollPatch/rollLoop  Rueda Fuego: embalo de carrera (+daño/+radio del charco); evolucionada, el círculo cerrado estalla
 *   nitro / nitroMul     Nitrocarga: +1 Nitro por enemigo atravesado (+5 % de velocidad, +8 % de daño por acumulación)
 *   torchHit             Puño Fuego: el enemigo golpeado se vuelve antorcha (campo 'torch'); evolucionado, sale lanzado al grupo más denso
 *   eruption             Erupción: rocas y daño según tu vida; evolucionada, roca gigante (campos 'meteor' con fireDraw y origen ox/oy)
 *   combustAll           Sofoco evolucionado: Combustión en todos los quemados a su alrededor antes del rayo
 *   drawFireAir/drawFireGround  dibujo de los campos de arriba (combat.js los llama por f.fireDraw / f.fireGround)
 * Helpers del motor: G.Combat.ctx. `ghost` se lee SIEMPRE como C.ghost (cambia en vivo).
 * Cooperativo: bajo ghost sólo se ve (ningún daño ni estado). Combustión e Incendio en el cliente van por G.Coop.status ('u', 'e').
 * Límites en el cliente (como el Vendaval): Giro Fuego no arrastra copias remotas, la linterna no atrae a las copias remotas
 * y el arrojo del Puño Fuego no mueve copias remotas (la tocha y la quemadura sí funcionan).
 * Los dibujos son de js/entities/vfx*.js; aquí sólo se llaman si existen (G.FX.x && G.FX.x(...)) y hay un dibujo simple de reserva.
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, foes, hit, fields, shots, statusK, blast, segDist2 } = C;

  const clock = () => performance.now() / 1000;
  const live = e => !!e && !e.dead && !e.eliminated;
  const isBoss = e => !!(e.boss || e.judge || e.legend || e.finale || e.invasion);
  /** Copias remotas y rivales de la arena PvP no se mueven a mano. */
  const movable = e => live(e) && !e.remote && !e.uid && !isBoss(e);
  const shapeOr = (want, alt) => (G.VFX && G.VFX.SHAPES && G.VFX.SHAPES[want] ? want : alt);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------- quemadura ----------------
  /** ¿Se está quemando? Igual en el anfitrión (e.burn) y en la copia del cliente (bit 1 del estado de red). */
  const isBurning = e => !!e && (e.burn > 0 || !!(e.net && (e.net.st & 1)));

  /** «Incendio»: marca al enemigo para que, si muere quemado, el fuego salte (en el cliente: código 'e' al anfitrión). */
  function blazeMark(pl, e) {
    if (C.ghost || !pl || !(pl.blazeAdd > 0) || !e || e.dead || !e.applyBlaze) return;
    e.applyBlaze(pl.blazeAdd);
  }
  /** Quemadura por un efecto propio (tocha, estrella, calor): con Virulencia y la marca de Incendio. */
  function ignite(pl, e, n) {
    if (C.ghost || !e || e.dead || e.uid || !e.applyBurn) return;
    const sk = statusK(pl);
    if (!sk) return;
    e.applyBurn(n * sk + (pl.toxAdd | 0));
    blazeMark(pl, e);
  }
  /** Muere quemado con la marca: la mitad de sus quemaduras (8 → 4 → 2 → 1 → 0) a los (1 + mejoras) enemigos más cercanos. */
  function blazeDeath(e) {
    const n = Math.floor((e.burn || 0) / 2);
    if (!(n > 0)) return;
    const want = 1 + (e.blaze | 0);
    const list = G.EnemyMgr.queryCircle(e.x, e.y, 190).filter(o => o !== e && live(o) && !o.remote)
      .sort((a, b) => G.U.dist2(a.x, a.y, e.x, e.y) - G.U.dist2(b.x, b.y, e.x, e.y));
    for (const o of list.slice(0, want)) {
      o.applyBurn(n);
      o.applyBlaze(e.blaze);
      if (G.FX.emberHop) G.FX.emberHop(e.x, e.y - (e.bodyH || 20) * 0.4, o.x, o.y - (o.bodyH || 20) * 0.4);
      else G.FX.burst(o.x, o.y - (o.bodyH || 20) * 0.5, '#ff9a4d', 4, 70);
    }
  }

  // ---------------- Combustión ----------------
  /** Anfitrión: consume las quemaduras de `e` y le hace su daño de golpe. `credit` = quién se lleva el mérito. */
  function combustNow(pl, e, k, credit) {
    if (!live(e) || e.uid || !(e.burn > 0)) return 0;
    const n = e.burn;
    let dmg = n * 1.6 * (1 + (pl.level || 1) * 0.06) * 6 * (k || 1) * (pl.dotDmgMul || 1);
    if (e.boss || e.judge || e.legend) dmg = Math.min(dmg, (e.maxHp || 0) * 0.04);     // tope en jefes: 4 % de la vida máx. por Combustión
    e.burn = 0; e.burnT = 0;
    if (G.DmgMeter) G.DmgMeter.note(pl, 'burn', dmg);
    if (G.FX.combust) G.FX.combust(e.x, e.y, dmg, { bodyH: e.bodyH });
    else { G.FX.ring(e.x, e.y, 4, (e.r || 12) * 2.4, '#ffb347', 0.3, 3); G.FX.burst(e.x, e.y - (e.bodyH || 20) * 0.5, '#fff1c2', 10, 150); }
    e._credit = credit || pl;
    try { e.hurt(dmg, '#ff9a4d', 0, -1, 0); } finally { e._credit = null; }
    return dmg;
  }
  /** Combustión desde un golpe (`k` = multiplicador). En una copia remota la calcula el anfitrión (código 'u'). */
  function combust(pl, e, k) {
    if (C.ghost || !live(e) || e.uid) return 0;
    if (e.remote) {
      if (!isBurning(e)) return 0;
      G.Coop.status(e, 'u', k);
      if (G.FX.combust) G.FX.combust(e.x, e.y, 0, { bodyH: e.bodyH });
      return 0;
    }
    return combustNow(pl, e, k);
  }
  /** Sofoco evolucionado: Combustión en todos los quemados a `combustAll` px antes de soltar el rayo. */
  function combustAll(pl, m) {
    if (C.ghost) return;
    const R = m.combustAll || 0, vis = castLook(pl, m).vis;
    if (!(R > 0)) return;
    for (const e of foes(pl, pl.x, pl.y, R)) {
      if (!live(e) || !isBurning(e)) continue;
      if (G.FX.flameLine) G.FX.flameLine(e.x, e.y - (e.bodyH || 20) * 0.5, pl.x, pl.y - G.LIFT * 0.5, 0, vis && vis.pal);
      combust(pl, e, m.combust || 1);
    }
  }

  // ---------------- Ascuas ----------------
  /** Brazo de la estrella: ángulos del kanji 大 en pantalla (arriba, izquierda, derecha, abajo-izquierda, abajo-derecha). */
  const STAR_ARMS = [-Math.PI / 2, Math.PI, 0, Math.PI * 0.75, Math.PI * 0.25];
  /** Ascuas evolucionada: al impactar estalla en una estrella de `star` brazos de `radius` px (50 % del daño y 1 quemadura, una vez por enemigo). */
  function fireStar(pl, p, e) {
    const m = p.src;
    if (!m || !m.star || p.noStar) return;
    const L = rad(pl, m) || 64, W = 22, n = Math.min(STAR_ARMS.length, m.star | 0), x = p.x, y = p.y;
    const arms = STAR_ARMS.slice(0, n);
    if (G.FX.fireBlastStar) G.FX.fireBlastStar(x, y, L, p.vis && p.vis.pal);
    else { G.FX.ring(x, y, 4, L * 0.8, p.color, 0.3, 3); G.FX.burst(x, y - 6, p.color, 10, 140); }
    if (p.ghost) return;
    const dmg = p.dmg * 0.5;
    const near = (px, py, r) => arms.some(a => segDist2(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, px, py) <= (W / 2 + r) ** 2);
    for (const o of foes(pl, x, y, L + 24)) {
      if (o === e || o.dead || !near(o.x, o.y, o.r || 10)) continue;
      hit(pl, o, dmg, p.color, o.x - x, o.y - y, 0, m);
    }
    for (const pr of G.World.propsInCircle(x, y, L + 16)) if (near(pr.x, pr.y, pr.r || 8)) G.World.damageProp(pr, dmg, p.color);
  }

  // ---------------- Lanzallamas ----------------
  /** «Calor»: cada tic seguido en el mismo enemigo suma +`heat` de daño (hasta ×`heatMax`); 0,25 s sin tocarlo y se enfría. Devuelve el daño. */
  function jetHeat(f, e, dmg) {
    const m = f.m, now = clock();
    const map = f.heatMap || (f.heatMap = new Map());
    let h = map.get(e);
    if (!h || now - h.last > 0.25) h = { n: 0, last: now, smoke: 0 };
    const cap = m.heatMax || 2;
    const mul = Math.min(cap, 1 + (m.heat || 0.12) * h.n);
    h.n++; h.last = now;
    map.set(e, h);
    if (map.size > 40) for (const [k, v] of map) if (now - v.last > 0.5) map.delete(k);
    // para el dibujo: calor del mejor objetivo (0..1) en el último tic
    if (now - (f.heatT || 0) > 0.1) f.heatPeak = 0;
    f.heatT = now;
    f.heatPeak = Math.max(f.heatPeak || 0, cap > 1 ? (mul - 1) / (cap - 1) : 1);
    if (mul >= cap - 1e-6 && now - h.smoke > 0.3) {
      h.smoke = now;
      if (G.FX.scorch) G.FX.scorch(e);
    }
    return dmg * mul;
  }

  // ---------------- Giro Fuego ----------------
  /** Campo 'fireHold': el enemigo sigue al ancla (la llama o el punto del anillo) `life` s y sale despedido hacia fuera. */
  function holdTick(f, dt) {
    const e = f.e, pl = f.owner;
    if (!movable(e) || !pl) return true;
    const a = f.anchor();
    if (!a) return true;
    const k = Math.min(1, dt * 14);
    e.x += (a.x - e.x) * k; e.y += (a.y - e.y) * k;
    e.kx = 0; e.ky = 0;
    if (f.t >= f.life - dt) {
      const dx = e.x - pl.x, dy = e.y - pl.y, d = Math.hypot(dx, dy) || 1;
      e.kx += dx / d * 150; e.ky += dy / d * 150;            // suelta con un leve empujón hacia fuera
      return true;
    }
    return false;
  }
  /** ¿Puede prenderse ahora? (no jefes, no copias, 1,5 s entre agarres del mismo enemigo.) Marca el agarre. */
  function canHold(e) {
    if (!movable(e)) return false;
    const now = clock();
    if (e._holdCd && now < e._holdCd) return false;
    e._holdCd = now + 1.5;
    return true;
  }
  function startHold(pl, m, e, secs, anchor, orb) {
    fields.push({ kind: 'fireHold', owner: pl, ghost: false, m, e, x: e.x, y: e.y, t: 0, life: secs, anchor });
    if (G.FX.fireHold) G.FX.fireHold(e, secs, orb || null);
  }
  /** Una llama toca a un enemigo: lo arrastra con ella `hold` s. */
  function spinHold(pl, p, e) {
    const m = p.src;
    if (!m || !m.hold || p.ghost || C.ghost || !canHold(e)) return;
    startHold(pl, m, e, m.hold, () => (live(e) && G.Projectiles.all().includes(p) ? { x: p.x, y: p.y } : null), p);
  }

  /** Giro Fuego evolucionado: anillo continuo (varios con «Órbita extra») que daña la franja ±14 px cada `cd` y prende 0,4 s. */
  function fireRing(pl, m, dt, now, isGhost) {
    let f = fields.find(o => o.kind === 'fireRing' && o.owner === pl && o.mid === m.id);
    if (!f) {
      for (const p of G.Projectiles.all().filter(p => p.orb && p.owner === pl && p.mid === m.id)) G.Projectiles.remove(p);   // adiós a los orbes sueltos
      const { col, vis } = castLook(pl, m);
      f = { kind: 'fireRing', fireDraw: true, owner: pl, ghost: !!isGhost, m, mid: m.id, col, vis, x: pl.x, y: pl.y, t: 0,
            a: 0, hitT: new Map(), propT: 0, rings: 1 };
      fields.push(f);
    }
    f.m = m; f.ghost = !!isGhost; f.stamp = clock();
    f.rings = 1 + (pl.orbitAdd | 0);
  }
  const RING_SQ = 0.7;      // el anillo se ve achatado como las órbitas (y × 0,7)
  function ringRadii(f) {
    const R0 = f.m.radius || 62, out = [];
    for (let i = 0; i < f.rings; i++) out.push(R0 * (1 + i * 0.58));
    return out;
  }
  function ringTick(f, dt) {
    const pl = f.owner, m = f.m;
    if (!pl || pl.dead || clock() - f.stamp > 0.4) return true;
    f.x = pl.x; f.y = pl.y;
    f.a += (m.speed || 3) * dt;
    if (G.FX.fireRing) for (const R of ringRadii(f)) G.FX.fireRing(pl, R, 0.4, f.vis && f.vis.pal);
    if (f.ghost) return false;
    const radii = ringRadii(f), band = 14, rehit = Math.max(0.12, m.cd || 0.3), rMax = radii[radii.length - 1] + band + 24;
    const dmg = m.dmg * pl.atkFor(m);
    for (const e of foes(pl, pl.x, pl.y, rMax)) {
      if (!live(e)) continue;
      const dx = e.x - pl.x, dy = (e.y - pl.y) / RING_SQ, d = Math.hypot(dx, dy);
      const ri = radii.findIndex(R => Math.abs(d - R) <= band + (e.r || 10) * 0.4);
      if (ri < 0) continue;
      const last = f.hitT.get(e);
      if (last != null && f.t - last < rehit) continue;
      f.hitT.set(e, f.t);
      hit(pl, e, dmg, f.col, dx, dy, m.knock || 0, m);
      if (!e.dead && canHold(e)) {
        const R = radii[ri], a0 = Math.atan2(dy, dx), fa0 = f.a;
        startHold(pl, m, e, m.ringHold || 0.4, () => {
          const a = a0 + (f.a - fa0);                                    // gira con el anillo
          return pl.dead ? null : { x: pl.x + Math.cos(a) * R, y: pl.y + Math.sin(a) * R * RING_SQ };
        });
      }
    }
    if (f.hitT.size > 120) for (const [k, t] of f.hitT) if (f.t - t > rehit * 2 || k.dead) f.hitT.delete(k);
    f.propT -= dt;
    if (f.propT <= 0) {
      f.propT = rehit;
      for (const pr of G.World.propsInCircle(pl.x, pl.y, rMax)) {
        const d = Math.hypot(pr.x - pl.x, (pr.y - pl.y) / RING_SQ);
        if (radii.some(R => Math.abs(d - R) <= band + 8)) G.World.damageProp(pr, dmg, f.col);
      }
    }
    return false;
  }
  function drawRing(ctx, f, now, sk) {
    const pl = f.owner;
    if (!pl || pl.dead || G.FX.fireRing) return;
    const fade = Math.min(1, f.t * 4);
    for (const R of ringRadii(f)) {
      if (G.VFX.drawFireRing) { G.VFX.drawFireRing(ctx, pl.x, pl.y - G.LIFT * 0.6, R, now, { alpha: sk * fade, pal: f.vis && f.vis.pal, squash: RING_SQ, angle: f.a }); continue; }
      ctx.save();
      ctx.globalAlpha = 0.85 * sk * fade;
      ctx.strokeStyle = f.col; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(pl.x, pl.y - G.LIFT * 0.6, R, R * RING_SQ, 0, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = 0.9 * sk * fade; ctx.strokeStyle = '#fff1c2'; ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---------------- Onda Ígnea ----------------
  /** Aviva: a quien ya se quemaba antes del golpe le suma hasta `stoke` quemaduras en total (el golpe ya puso `burn`). */
  function stoke(pl, e, m) {
    if (C.ghost || !live(e) || e.uid || !e.applyBurn) return;
    const sk = statusK(pl), extra = Math.max(0, (m.stoke || 0) - (m.burn || 0));
    if (!sk || !(extra > 0)) return;
    e.applyBurn(extra * sk);
    blazeMark(pl, e);
    if (G.FX.stoke) G.FX.stoke(e);
    else G.FX.burst(e.x, e.y - (e.bodyH || 20) * 0.5, '#ffb347', 5, 90);
  }
  /** Onda Ígnea evolucionada: el aire arde `haze` s en el círculo de la onda; cada 1 s los que ya se queman ganan +1 quemadura. */
  function hazeStart(pl, m, col, vis, ghost) {
    const R = rad(pl, m);
    if (G.FX.hazeZone) G.FX.hazeZone(pl.x, pl.y, R, 0.62 + (m.haze || 2.5));
    // Recastar parado: prolonga o campo existente (1 tique/s) em vez de empilhar outro que soma queimaduras e custo.
    for (const f of fields) {
      if (f.kind === 'haze' && f.owner === pl && f.m.id === m.id && !f.ghost === !ghost && Math.abs(f.x - pl.x) < 45 && Math.abs(f.y - pl.y) < 45) {
        f.life = Math.max(f.life, f.t + 0.62 + (m.haze || 2.5)); f.r = R;
        return;
      }
    }
    fields.push({ kind: 'haze', fireGround: true, owner: pl, ghost: !!ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, delay: 0.62,
                  life: 0.62 + (m.haze || 2.5), r: R, next: 0.62 + 0.5 });
  }
  function hazeTick(f, dt) {
    if (f.ghost || f.t < f.next) return false;
    f.next += 1;
    const pl = f.owner;
    for (const e of foes(pl, f.x, f.y, f.r)) if (live(e) && isBurning(e)) ignite(pl, e, 1);
    return false;
  }
  function drawHaze(ctx, f, now, sk) {
    const u = Math.max(0, f.t - f.delay), life = f.life - f.delay;
    if (u <= 0 || G.FX.hazeZone) return;
    const a = Math.min(1, u * 3, (life - u) * 2);
    if (G.VFX.drawHeatHaze) { G.VFX.drawHeatHaze(ctx, f.x, f.y, f.r, now, { alpha: a * sk, pal: f.vis && f.vis.pal, t: u }); return; }
    ctx.globalAlpha = 0.16 * a * sk;
    ctx.fillStyle = f.col;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.62, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 0.5 * a * sk;
    ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.95 - 0.05 * Math.sin(now * 5)), f.r * 0.58, 0, 0, 6.2832); ctx.stroke();
  }

  // ---------------- Fuego Fatuo ----------------
  /** La linterna flota (`roam` px/s) hacia el centro del grupo más cercano (hasta 260 px) y se queda ahí; con `lure` atrae a los de 90 px. */
  function wispRoam(f, dt) {
    const m = f.m, pl = f.owner;
    f.rt = (f.rt || 0) - dt;
    if (f.rt <= 0) {
      f.rt = 0.25; f.tgt = null;
      const near = G.EnemyMgr.queryCircle(f.x, f.y, 260).filter(live);
      if (near.length) {
        let e0 = near[0], bd = Infinity;
        for (const e of near) { const d = G.U.dist2(e.x, e.y, f.x, f.y); if (d < bd) { bd = d; e0 = e; } }
        let sx = 0, sy = 0, c = 0;
        for (const e of near) if (G.U.dist2(e.x, e.y, e0.x, e0.y) <= 90 * 90) { sx += e.x; sy += e.y; c++; }
        f.tgt = { x: sx / c, y: sy / c };
      }
    }
    if (f.tgt) {
      const dx = f.tgt.x - f.x, dy = f.tgt.y - f.y, d = Math.hypot(dx, dy);
      if (d > 8) {
        const step = Math.min(d, (m.roam || 45) * dt), nx = f.x + dx / d * step, ny = f.y + dy / d * step;
        if (G.World.isFree(nx, ny, 6, true)) { f.x = nx; f.y = ny; }
      }
    }
    if (G.FX.wispTrail && Math.random() < dt * 8) G.FX.wispTrail(f.x, f.y - 16);
    if (m.lure && G.FX.wispLure) G.FX.wispLure(f, 90);
    if (m.lure && !f.ghost && pl && !pl.dead) {
      for (const e of G.EnemyMgr.queryCircle(f.x, f.y, 90)) {
        if (!movable(e)) continue;
        const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy);
        if (d < 6) continue;
        const k = Math.min(d, m.lure * dt);
        e.x += dx / d * k; e.y += dy / d * k;
      }
    }
  }

  // ---------------- Rueda Fuego ----------------
  /**
   * Embalo (0..1): sube en 1,2 s mientras corres (> 70 % de tu velocidad) sin girar más de ~35° entre charcos; parar o girar fuerte lo enfría.
   * Se lee en cada charco (cada 0,28 s). Bajo ghost no hay embalo (el dibujo usa el de la copia).
   */
  function rollHeat(pl, m) {
    if (C.ghost) return 0;
    const now = clock();
    const s = pl._roll || (pl._roll = { x: pl.x, y: pl.y, t: now, heat: 0, ang: null });
    const dt = clamp(now - s.t, 0.001, 0.6);
    const dx = pl.x - s.x, dy = pl.y - s.y, v = Math.hypot(dx, dy) / dt;
    const running = v > 0.7 * (pl.spd || 1);
    let turned = false;
    if (running) {
      const ang = Math.atan2(dy, dx);
      if (s.ang != null) { const d = Math.abs(((ang - s.ang + Math.PI * 3) % 6.2832) - Math.PI); turned = d > 0.61; }
      s.ang = ang;
    } else s.ang = null;
    s.heat = clamp(s.heat + (running && !turned ? dt / 1.2 : -dt / 0.5), 0, 1);
    s.x = pl.x; s.y = pl.y; s.t = now;
    pl.rollHeat = s.heat;
    if (G.FX.flameWheel) G.FX.flameWheel(pl, s.heat);
    return s.heat;
  }
  /** Aplica el embalo al charco recién puesto: daño × (1 + 0,6 × embalo), radio × (1 + 0,3 × embalo). */
  function rollPatch(pl, m, f, heat) {
    f.heat = heat;
    if (!(heat > 0)) return;
    if (heat >= 0.95 && f.vis && f.vis.pal === 'fire') f.vis.pal = 'hotfire';       // embalo máximo: chama casi blanca
    f.dmg *= 1 + 0.6 * heat;
    f.rk = 1 + 0.3 * heat;
    f.r *= f.rk;
    if (f.vfxScale != null) f.vfxScale *= f.rk;
  }
  /** Evolución: pasar a < 30 px de un charco de hace > 1 s, con un lazo de >= 6000 px², hace estallar lo de dentro (3× el daño del charco, 3 quemaduras; 1,5 s entre estallidos). */
  function rollLoop(pl, m, f) {
    if (C.ghost || !m.loopBurst) return;
    const now = clock();
    const path = pl._rollPath || (pl._rollPath = []);
    path.push({ x: f.x, y: f.y, t: now });
    while (path.length && now - path[0].t > 6) path.shift();
    if (path.length < 4 || (pl._loopCd && now < pl._loopCd)) return;
    let j = -1;
    for (let i = 0; i < path.length - 3; i++) {
      if (now - path[i].t > 1 && G.U.dist2(path[i].x, path[i].y, f.x, f.y) < 30 * 30) { j = i; break; }
    }
    if (j < 0) return;
    const poly = path.slice(j);
    let area = 0, cx = 0, cy = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      area += a.x * b.y - b.x * a.y;
      cx += a.x; cy += a.y;
    }
    area = Math.abs(area) / 2; cx /= poly.length; cy /= poly.length;
    if (area < 6000) return;
    pl._loopCd = now + 1.5;
    pl._rollPath = [{ x: f.x, y: f.y, t: now }];
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
        const a = poly[i], b = poly[k];
        if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
      }
      return c;
    };
    let rr = 0;
    for (const p of poly) rr = Math.max(rr, Math.hypot(p.x - cx, p.y - cy));
    if (G.FX.loopBlaze) G.FX.loopBlaze(poly, f.col, f.vis);
    else { G.FX.ring(cx, cy, 6, rr, f.col, 0.4, 4); G.FX.burst(cx, cy - 6, f.col, 12, 150); }
    const dmg = f.dmg * m.loopBurst, sk = statusK(pl);
    for (const e of foes(pl, cx, cy, rr + 20)) {
      if (!live(e) || !inside(e.x, e.y)) continue;
      hit(pl, e, dmg, f.col, e.x - cx, e.y - cy, 0, m);
      if (!e.dead && sk && e.applyBurn) { e.applyBurn(2 * sk); blazeMark(pl, e); }      // el golpe ya puso 1: son 3
    }
    for (const pr of G.World.propsInCircle(cx, cy, rr + 16)) if (inside(pr.x, pr.y)) G.World.damageProp(pr, dmg, f.col);
  }

  // ---------------- Nitrocarga ----------------
  /** +1 Nitro por enemigo atravesado (máx. `nitro`, dura 4 s y se renueva). */
  function nitro(pl, m, n) {
    if (C.ghost || !(n > 0)) return;
    pl.nitroN = Math.min(m.nitro || 5, (pl.nitroN | 0) + n);
    pl.nitroT = 4;
    if (G.FX.nitroFlames) G.FX.nitroFlames(pl, pl.nitroN, m.nitro || 5);
  }
  const nitroMul = (pl, m) => 1 + 0.08 * (pl.nitroN | 0);

  // ---------------- Puño Fuego ----------------
  /** El enemigo golpeado se vuelve antorcha `torch` s (máx. 2 por jugador): cada 0,5 s quema a los que tiene a `torchR` px. */
  function torchHit(pl, m, e) {
    if (C.ghost || !live(e) || e.uid) return;
    const { col, vis } = castLook(pl, m);
    let f = fields.find(o => o.kind === 'torch' && o.owner === pl && o.e === e && !o.gone);
    if (f) { f.t = 0; f.life = m.torch; f.m = m; }
    else {
      f = { kind: 'torch', fireDraw: true, owner: pl, ghost: false, m, col, vis, e, x: e.x, y: e.y, t: 0, life: m.torch, tick: 0.25 };
      fields.push(f);
      const mine = fields.filter(o => o.kind === 'torch' && o.owner === pl && !o.gone);
      for (const o of mine.slice(0, Math.max(0, mine.length - 2))) o.gone = true;           // la más vieja se apaga
    }
    f.dmg = m.dmg * pl.atkFor(m);
    if (G.FX.torch) G.FX.torch(e, m.torch, { R: m.torchR || 44, thrown: !!(m.torchThrow && movable(e)), pal: vis && vis.pal });
    if (m.torchThrow && movable(e)) throwTorch(pl, m, e, f);
  }
  /** Lanza al enemigo en llamas al centro del grupo más denso a < 160 px (0,35 s de vuelo); al caer, explosión (radio 44, 50 % del daño). */
  function throwTorch(pl, m, e, f) {
    const list = G.EnemyMgr.queryCircle(e.x, e.y, 160).filter(o => o !== e && live(o));
    if (!list.length) return;
    let best = null, bc = 0;
    for (const o of list) {
      let c = 0;
      for (const q of list) if (G.U.dist2(o.x, o.y, q.x, q.y) <= 60 * 60) c++;
      if (c > bc) { bc = c; best = o; }
    }
    let sx = 0, sy = 0, c = 0;
    for (const q of list) if (G.U.dist2(best.x, best.y, q.x, q.y) <= 60 * 60) { sx += q.x; sy += q.y; c++; }
    f.fly = { sx: e.x, sy: e.y, tx: sx / c, ty: sy / c, u: 0, dur: 0.35 };
  }
  function torchTick(f, dt) {
    const e = f.e, pl = f.owner, m = f.m;
    if (!pl || !live(e)) return true;
    if (f.fly) {
      const fl = f.fly;
      fl.u = Math.min(1, fl.u + dt / fl.dur);
      const nx = fl.sx + (fl.tx - fl.sx) * fl.u, ny = fl.sy + (fl.ty - fl.sy) * fl.u;
      if (G.World.isFree(nx, ny, 6, true)) { e.x = nx; e.y = ny; }
      e.kx = 0; e.ky = 0;
      f.lift = Math.sin(fl.u * Math.PI) * 46;
      if (fl.u >= 1) {
        f.fly = null; f.lift = 0;
        if (G.FX.fireBurst) G.FX.fireBurst(e.x, e.y, 44, f.vis && f.vis.pal);
        else { G.FX.ring(e.x, e.y, 4, 44, f.col, 0.3, 3); G.FX.burst(e.x, e.y - 6, f.col, 10, 150); }
        blast({ ghost: false, owner: pl, m, col: f.col, dmg: f.dmg * 0.5, x: e.x, y: e.y }, 44);
        if (!live(e)) return true;
        f.tick = 0.1;
      }
    }
    f.x = e.x; f.y = e.y;
    f.tick -= dt;
    if (f.tick <= 0 && !f.fly) {
      f.tick = 0.5;
      for (const o of G.EnemyMgr.queryCircle(e.x, e.y, m.torchR || 44)) {
        if (o === e || !live(o)) continue;
        ignite(pl, o, 1);
        if (G.FX.torchSpark) G.FX.torchSpark(e.x, e.y - (e.bodyH || 20) * 0.7, o.x, o.y - (o.bodyH || 20) * 0.4);
        else G.FX.burst(o.x, o.y - (o.bodyH || 20) * 0.4, f.col, 3, 60);
      }
    }
    return false;
  }
  function drawTorch(ctx, f, now, sk) {
    const e = f.e;
    if (!live(e) || G.FX.torch) return;
    const a = Math.min(1, (f.life - f.t) * 2, f.t * 6) * sk;
    const lift = f.lift || 0;
    if (G.VFX.drawTorch) { G.VFX.drawTorch(ctx, e.x, e.y - lift, e.bodyH || 24, now, { alpha: a, pal: f.vis && f.vis.pal }); return; }
    const top = e.y - lift - (e.bodyH || 24);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const w = (7 - i * 2) * (1 + 0.15 * Math.sin(now * 14 + i * 2 + e.x));
      ctx.globalAlpha = (0.55 - i * 0.12) * a;
      ctx.fillStyle = i === 0 ? '#ff6a1f' : i === 1 ? '#ffb347' : '#fff1c2';
      ctx.beginPath(); ctx.ellipse(e.x, top - 4 - i * 3, w, w * 1.9, 0, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------- Erupción ----------------
  /** Rocas de lava que salen de ti: cantidad × vida/vidaMáx y daño × (0,6 + 0,4 × vida/vidaMáx); evolución: con vida >= 90 % cae una roca gigante. */
  function eruption(pl, m) {
    const { col, vis } = castLook(pl, m);
    const hpK = clamp(pl.maxHp > 0 && pl.hp != null ? pl.hp / pl.maxHp : 1, 0, 1);
    const n = Math.max(1, Math.round(shots(pl, m, 1) * hpK)), R = rad(pl, m);
    const fall = (m.fall || 0.7) * (pl.meteorAdd ? 0.8 : 1);
    const dmg = m.dmg * pl.atkFor(m) * (0.6 + 0.4 * hpK);
    const base = { kind: 'meteor', fireDraw: true, owner: pl, ghost: C.ghost, m, col, vis, ox: pl.x, oy: pl.y, fall, r: R };
    const manual = G.Settings.get('aim') === 'manual';
    const near = manual ? [] : foes(pl, pl.x, pl.y, C.reach(m, pl)).filter(live)
      .sort((a, b) => G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y)).slice(0, 6);
    for (let i = 0; i < n; i++) {
      let x, y;
      if (manual) {
        const a = pl.aim + G.U.rand(-0.18, 0.18), d = 160 + G.U.rand(-24, 36);
        x = pl.x + Math.cos(a) * d; y = pl.y + Math.sin(a) * d;
      } else if (near.length) {
        const e = near[Math.floor(Math.random() * near.length)];
        x = e.x + G.U.rand(-8, 8); y = e.y + G.U.rand(-6, 6);
      } else { x = pl.x + G.U.rand(-140, 140); y = pl.y + G.U.rand(-110, 110); }
      fields.push(Object.assign({ x, y, t: -i * 0.09, dmg }, base));
    }
    if (m.giant && hpK >= 0.9) {
      const all = manual ? [] : foes(pl, pl.x, pl.y, 300).filter(live);
      let best = null, bc = 0;
      for (const o of all) {
        let c = 0;
        for (const q of all) if (G.U.dist2(o.x, o.y, q.x, q.y) <= (R * 2) ** 2) c++;
        if (c > bc) { bc = c; best = o; }
      }
      let x = pl.x + Math.cos(pl.aim) * 150, y = pl.y + Math.sin(pl.aim) * 120;
      if (best) {
        let sx = 0, sy = 0, c = 0;
        for (const q of all) if (G.U.dist2(best.x, best.y, q.x, q.y) <= (R * 2) ** 2) { sx += q.x; sy += q.y; c++; }
        x = sx / c; y = sy / c;
      }
      fields.push(Object.assign({}, base, { x, y, t: -n * 0.09 - 0.1, r: R * 2, dmg: dmg * 2, giant: true }));
    }
    if (G.FX.eruptionVent) G.FX.eruptionVent(pl.x, pl.y);
    else { G.FX.burst(pl.x, pl.y - G.LIFT, '#6b6b6b', 8, 90); G.FX.ring(pl.x, pl.y, 4, 34, col, 0.3, 3); }
  }
  function drawRock(ctx, f, now, sk) {
    if (!(f.t > 0)) return;
    if (G.VFX.drawLavaRock) { G.VFX.drawLavaRock(ctx, f, now, sk); return; }
    const k = clamp(f.t / f.fall, 0, 1), dist = Math.hypot(f.x - f.ox, f.y - f.oy);
    const x = f.ox + (f.x - f.ox) * k, y = f.oy + (f.y - f.oy) * k;
    const h = Math.sin(k * Math.PI) * (70 + dist * 0.4) + 18 * (1 - k);              // parábola: sale de ti y cae sobre el enemigo
    const ang = Math.atan2((f.y - f.oy) * (1 - 2 * k) - 2 * h * 0.02, (f.x - f.ox) || 1);
    const sh = shapeOr('lavarock', f.vis.proj);
    G.VFX.draw(ctx, sh, f.vis.pal, x, y - h - 8, { scale: f.giant ? 2.6 : 1.5, angle: ang, frame: Math.floor(now * 12), alpha: sk });
  }

  /** Impacto de una roca de Erupción (llamado por combat.js al caer): mancha oscura y estilhaços. */
  function lavaImpact(f) {
    if (G.FX.lavaImpact) G.FX.lavaImpact(f.x, f.y, f.r, !!f.giant);
  }

  // ---------------- dibujo de los campos del Fuego ----------------
  function drawFireAir(ctx, f, now, sk) {
    if (f.kind === 'fireRing') drawRing(ctx, f, now, sk);
    else if (f.kind === 'torch') drawTorch(ctx, f, now, sk);
    else if (f.kind === 'meteor') drawRock(ctx, f, now, sk);
  }
  function drawFireGround(ctx, f, now, sk) {
    if (f.kind === 'haze') drawHaze(ctx, f, now, sk);
  }

  G.Combat.register({
    isBurning, ignite, blazeMark, blazeDeath, combust, combustAll, combustNow, fireStar, jetHeat, spinHold, fireRing, stoke, hazeStart,
    wispRoam, rollHeat, rollPatch, rollLoop, nitro, nitroMul, torchHit, eruption, lavaImpact, drawFireAir, drawFireGround,
    fieldTick: { fireHold: holdTick, fireRing: ringTick, haze: hazeTick, torch: torchTick }
  });
})();
