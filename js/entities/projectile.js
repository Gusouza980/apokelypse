/* ============ projectile.js — proyectiles y orbes ============
 * Una sola lista para todo lo que vuela: disparos del jugador, disparos
 * enemigos y los orbes que giran alrededor del Pokémon (los orbes son
 * proyectiles con `orb`, anclados al jugador y que vuelven a golpear cada
 * `rehit` segundos).
 *
 * Viven en el plano del SUELO (como los pies de las entidades) y se dibujan
 * elevados G.LIFT unidades con su sombra debajo. Las paredes y los objetos
 * sólidos los paran (ver combat.js).
 */
G.Projectiles = (() => {
  let list = [];
  let nextId = 1;
  const MAX_FLY = 180;

  function clear() { list = []; }
  function all() { return list; }

  /** Proyectil del jugador. */
  function spawn(o) {
    if (!(o && o.orb) && list.length >= MAX_FLY) {
      const i = list.findIndex(p => !p.orb);
      if (i >= 0) list.splice(i, 1);
    }
    const p = Object.assign({
      id: nextId++, x: 0, y: 0, vx: 0, vy: 0,
      dmg: 10, r: 6, life: 1.4, t: 0,
      pierce: 0, hits: null, friendly: true,
      color: '#fff', homing: 0, slow: 0, burn: 0, poison: 0, knock: 0,
      orb: false, rehit: 0.34, hitLog: null, phits: null
    }, o);
    if (p.friendly && !p.orb && !p.phits) p.phits = new Set();
    list.push(p);
    return p;
  }

  /** Orbe anclado a un jugador (`owner`): vive mientras el movimiento esté activo. */
  function spawnOrb(o) {
    return spawn(Object.assign({
      orb: true, life: Infinity, pierce: Infinity, hitLog: new Map()
    }, o));
  }

  /** Borra los orbes de un jugador (o todos) al cambiar de movimiento activo. */
  function clearOrbs(owner) { list = list.filter(p => !p.orb || (owner && p.owner !== owner)); }

  function update(dt, player, enemies) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.t += dt;

      if (p.orb) {
        // Gira alrededor de su jugador.
        const o = p.owner || player;
        p.oa += p.ospeed * dt;
        p.x = o.x + Math.cos(p.oa) * p.orad;
        p.y = o.y + Math.sin(p.oa) * p.orad * 0.7;
        continue;
      }

      if (p.t >= p.life) {
        if (p.pop && G.FX.bubblePop) G.FX.bubblePop(p.x, p.y - G.LIFT, p.vis ? p.vis.pal : 'water', p.r);
        if (p.onExpire) p.onExpire(p);
        list.splice(i, 1); continue;
      }

      // Bumerán: a los `boom` segundos se da la vuelta (y puede volver a
      // golpear a los mismos) y vuelve a su dueño; al llegar, desaparece.
      if (p.boom) {
        const o = p.owner || player;
        if (!p.back && p.t >= p.boom) {
          // Huesomerang (`plant` s): en el punto más lejano se clava y se queda quieto antes de volver (onPlant / onUproot los pone combat-ground.js).
          if (p.plant > 0 && !p.planted) {
            p.planted = true; p.plantT = p.plant; p.vx = 0; p.vy = 0;
            if (p.onPlant) { try { p.onPlant(p); } catch (err) { console.error('[Projectiles] onPlant', err); } }
          }
          if (p.plantT > 0) p.plantT -= dt;
          if (!(p.plantT > 0)) {
            p.back = true; p.hits = new Set(); if (p.pierce0 != null) p.pierce = p.pierce0;
            if (p.onTurn) { try { p.onTurn(p); } catch (err) { console.error('[Projectiles] onTurn', err); } }
            if (p.planted && p.onUproot) { try { p.onUproot(p); } catch (err) { console.error('[Projectiles] onUproot', err); } }
          }
        }
        if (p.back) {
          if (p.onTrail) { p.trT = (p.trT || 0) - dt; if (p.trT <= 0) { p.trT = 0.09; try { p.onTrail(p); } catch (err) { console.error('[Projectiles] onTrail', err); } } }   // Psicocorte evolucionado
          const [dx, dy] = G.U.norm(o.x - p.x, o.y - p.y);
          p.vx = G.U.damp(p.vx, dx * p.bsp, 7, dt);
          p.vy = G.U.damp(p.vy, dy * p.bsp, 7, dt);
          if (G.U.dist2(p.x, p.y, o.x, o.y) < (o.r + 8) ** 2) {
            if (p.onArrive) { try { p.onArrive(p); } catch (err) { console.error('[Projectiles] onArrive', err); } }   // Beso Drenaje: la cura llega aquí
            list.splice(i, 1); continue;
          }
        }
      }

      // Psíquico evolucionado (`spiral` s): el proyectil gira alrededor de su dueño y luego sale (onRelease fija su velocidad).
      if (p.spiral > 0) {
        const o = p.owner || player;
        p.spiral -= dt; p.life += dt;
        p.spA += 6 * dt;
        const rr = 12 + 26 * (1 - Math.max(0, p.spiral) / p.spTot);
        p.px = p.x; p.py = p.y;
        p.x = o.x + Math.cos(p.spA) * rr; p.y = o.y + Math.sin(p.spA) * rr * 0.8;
        if (p.spiral <= 0 && p.onRelease) { try { p.onRelease(p); } catch (err) { console.error('[Projectiles] onRelease', err); } }
        continue;
      }

      // Confusión: `weave` = zigzag suave (invierte el giro `curl` cada 0,35 s; determinista, el fantasma coop lo repite igual).
      if (p.weave) {
        p.weaveT = (p.weaveT == null ? 0.175 : p.weaveT) - dt;
        if (p.weaveT <= 0) { p.weaveT = 0.35; p.weaveS = -(p.weaveS || -1); p.curl = p.weaveS * 2.6; }
      }

      // Teledirigido: se pega a un objetivo y, si cae, busca otro.
      if (p.homing > 0 && p.friendly) {
        const hunt = huntList(enemies, p.owner || player);
        if (!p.target || p.target.dead || p.target.eliminated) {
          p.seekT = (p.seekT || 0) - dt;                     // sem alvo: busca a cada 0,1 s, não a cada frame
          if (p.seekT <= 0) { p.seekT = 0.1; p.target = nearest(hunt, p.x, p.y, 340); }
          else p.target = null;
        }
        const tg = p.target;
        if (tg) {
          const [dx, dy] = G.U.norm(tg.x - p.x, tg.cy() - p.y);
          const sp = Math.hypot(p.vx, p.vy);
          p.vx = G.U.damp(p.vx, dx * sp, p.homing, dt);
          p.vy = G.U.damp(p.vy, dy * sp, p.homing, dt);
        }
      }

      // Viento Feérico: `curl` rad/s gira la velocidad, así el pétalo dibuja una espiral.
      if (p.curl) {
        const c = Math.cos(p.curl * dt), s = Math.sin(p.curl * dt);
        const vx = p.vx * c - p.vy * s;
        p.vy = p.vx * s + p.vy * c; p.vx = vx;
      }

      p.px = p.x; p.py = p.y;          // para la colisión barrida (ver combat.js)
      if (p.vis && p.vis.trail && G.Camera.sees(p.x, p.y, 20)) {
        p.trailT = (p.trailT || 0) - dt;
        if (p.trailT <= 0) { p.trailT = 0.04; G.FX.trail(p.vis.trail, p.vis.pal, p.x, p.y - G.LIFT, p.vx, p.vy, p.friendly); }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.grow) {                    // Ascuas: crece con la distancia recorrida (320 px): +grow de daño y hasta ×1,6 de tamaño
        if (p.ox == null) { p.ox = p.px; p.oy = p.py; p.dmg0 = p.dmg; p.sc0 = p.drawScale != null ? p.drawScale : (p.r >= 8 ? 1.5 : 1); }
        const u = Math.min(1, Math.hypot(p.x - p.ox, p.y - p.oy) / 320);
        p.growU = u;
        p.dmg = p.dmg0 * (1 + p.grow * u);
        p.drawScale = p.sc0 * (1 + 0.6 * u);
      }

      if (p.falloff) {                 // Vozarrón: el daño cae con la distancia al origen (hasta -falloff en el alcance máximo)
        if (p.ox == null) { p.ox = p.px; p.oy = p.py; p.dmg0 = p.dmg; }
        const u = Math.min(1, Math.hypot(p.x - p.ox, p.y - p.oy) / Math.max(1, p.frange));
        p.fallU = u;
        p.dmg = p.dmg0 * (1 - p.falloff * u);
      }

      // Fuera de la vista con margen generoso -> se descarta.
      if (!p.keep && !G.Camera.sees(p.x, p.y, 260)) { list.splice(i, 1); continue; }   // keep: golpes de Cresselia (el rebote ocurre fuera de pantalla)
    }
  }

  function huntList(enemies, owner) {
    if (!G.Coop || !G.Coop.pvpArena || !G.Coop.players) return enemies;
    const extra = [];
    for (const p of G.Coop.players()) {
      if (p === owner || p.dead || p.eliminated) continue;
      extra.push(p);
    }
    return extra.length ? enemies.concat(extra) : enemies;
  }

  function nearest(enemies, x, y, maxDist) {
    let best = null, bd = maxDist * maxDist;
    const around = G.EnemyMgr.queryCircle(x, y, maxDist);
    for (const e of around) {
      if (e.dead || e.eliminated) continue;
      const cy = e.cy ? e.cy() : e.y;
      const d = G.U.dist2(x, y, e.x, cy);
      if (d < bd) { bd = d; best = e; }
    }
    // Arena PvP: los rivales (uid) no están en la grade de salvajes.
    if (G.Coop && G.Coop.pvpArena) {
      for (const e of enemies) {
        if (!e.uid || e.dead || e.eliminated) continue;
        const cy = e.cy ? e.cy() : e.y;
        const d = G.U.dist2(x, y, e.x, cy);
        if (d < bd) { bd = d; best = e; }
      }
    }
    return best;
  }

  function remove(p) {
    const i = list.indexOf(p);
    if (i >= 0) list.splice(i, 1);
  }

  function draw(ctx) {
    const L = G.LIFT;
    const sk = G.Settings.skillAlpha();
    // Gráfico bajo: sin elipses de suelo. El sprite del disparo sigue.
    if (G.Settings.fx !== 0) {
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      for (const p of list) {
        if (p.friendly && sk <= 0) continue;
        if (p.hidden) continue;                      // orbe del Tornado que salió volando (combat-flying.js)
        if (p.friendly) ctx.globalAlpha = sk;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 0.9, p.r * 0.38, 0, 0, 6.2832); ctx.fill();
        if (p.friendly) ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(255,60,80,.35)';
      for (const p of list) {
        if (p.friendly) continue;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.5, p.r * 0.6, 0, 0, 6.2832); ctx.fill();
      }
    }
    for (const p of list) {
      if (p.friendly && sk <= 0) continue;
      if (p.hidden) continue;
      const v = p.vis || G.VFX.forType('normal');
      const shape = v.proj;
      if (shape === 'creep') {                       // Sombra Vil: rasteja pelo chão, sem elevação
        G.VFX.drawCreep(ctx, p.x, p.y, Math.atan2(p.vy || 0, p.vx || 1), p.t, (p.friendly ? sk : 1) * Math.min(1, (p.life - p.t) * 4));
        continue;
      }
      if (p.moon || p.cloud) { drawCresselia(ctx, p, L); continue; }
      const ghostShot = p.ethereal || p.mtype === 'ghost';
      let a = p.orb ? 1 : Math.min(1, (p.life - p.t) * 4);
      if (ghostShot) a *= 0.85;
      if (ghostShot && !p.orb) {
        const ang = Math.atan2(p.vy || 0, p.vx || 1);
        ctx.save();
        ctx.globalAlpha = (p.friendly ? sk : 1) * 0.4;
        ctx.fillStyle = '#d4c6ff';
        for (let t = 1; t <= 3; t++) {
          ctx.fillRect(p.x - Math.cos(ang) * t * 6 - 1, p.y - L - Math.sin(ang) * t * 6 - 1, 3, 3);
        }
        ctx.restore();
      }
      const mid = p.src && p.src.id;
      if (mid === 'thunder-shock' || mid === 'electro-ball') {
        const alpha = p.friendly ? sk * a : a;
        if (mid === 'thunder-shock') {
          G.VFX.drawThunderShock(ctx, p.x, p.y - L, Math.atan2(p.vy, p.vx), p.t, alpha, v.pal);
        } else {
          G.VFX.drawElectroBall(ctx, p.x, p.y - L, p.t, p.vx, p.vy, alpha, v.pal);
        }
        continue;
      }
      if (mid && G.VFX.PROJ_DRAW && G.VFX.PROJ_DRAW[mid]) {
        G.VFX.PROJ_DRAW[mid](ctx, p, L, p.friendly ? sk * a : a);
        continue;
      }
      let angle = 0;
      if (G.VFX.isDir(shape)) angle = p.orb ? p.oa + Math.PI / 2 : Math.atan2(p.vy, p.vx);
      else if (G.VFX.spins(shape)) angle = p.t * 9;
      const sc = p.drawScale != null ? p.drawScale : (p.r >= 8 ? 1.5 : 1);
      G.VFX.draw(ctx, shape, v.pal, p.x, p.y - L, {
        angle, alpha: p.friendly ? sk * a : a, scale: sc,
        frame: Math.floor(p.t * 12)
      });
    }
  }

  /** Golpes de Cresselia (evento): media luna del Corte Lunar (`moon`) y nube del Sonho Pesado (`cloud`). Solo trazos, sin filtros. */
  function drawCresselia(ctx, p, L) {
    const x = p.x, y = p.y - L;
    ctx.save();
    if (p.moon) {
      const a = Math.atan2(p.vy || 0, p.vx || 1), R = p.r * 1.7, h = 2.0;
      ctx.translate(x, y); ctx.rotate(a);
      ctx.globalAlpha = Math.min(1, (p.life - p.t) * 4) * (p.t < 0.2 ? 0.55 + p.t * 2 : 1);
      ctx.beginPath();
      ctx.arc(0, 0, R, -h, h);
      ctx.quadraticCurveTo(R * 0.15, 0, Math.cos(-h) * R, Math.sin(-h) * R);
      ctx.fillStyle = p.color; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#f4fffb'; ctx.stroke();
      ctx.globalAlpha *= 0.35; ctx.fillStyle = p.color;
      for (let i = 1; i <= 3; i++) ctx.fillRect(-R * 0.5 - i * 7, -1.5 + Math.sin(p.t * 20 + i) * 3, 4, 3);
    } else {
      const r = p.r, k = Math.min(1, p.t / 0.7), bob = Math.sin(p.t * 3) * 2;
      ctx.globalAlpha = Math.min(1, (p.life - p.t) * 2) * (0.5 + 0.5 * k);
      ctx.fillStyle = '#6d4f9a';
      ctx.beginPath(); ctx.arc(x - r * 0.7, y + bob + 2, r * 0.75, 0, 6.2832); ctx.arc(x + r * 0.7, y + bob + 2, r * 0.75, 0, 6.2832); ctx.arc(x, y + bob - r * 0.4, r * 0.95, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#c9a6e8';
      ctx.beginPath(); ctx.arc(x - r * 0.3, y + bob - r * 0.6, r * 0.55, 0, 6.2832); ctx.arc(x + r * 0.6, y + bob - r * 0.1, r * 0.4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffd0ea';                                                   // "z" subindo
      for (let i = 0; i < 2; i++) { const u = ((p.t * 0.9 + i * 0.5) % 1); ctx.globalAlpha *= 1 - u * 0.7; ctx.fillRect(x + r * 0.6 + u * 8, y - r * 1.2 - u * 18, 4, 2); ctx.fillRect(x + r * 0.6 + u * 8 + 2, y - r * 1.2 - u * 18 + 2, 2, 2); ctx.fillRect(x + r * 0.6 + u * 8, y - r * 1.2 - u * 18 + 4, 4, 2); }
    }
    ctx.restore();
  }

  return { clear, all, spawn, spawnOrb, clearOrbs, update, remove, draw, nearest,
           get count() { return list.length; } };
})();
