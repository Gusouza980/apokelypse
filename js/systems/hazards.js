/* ============ hazards.js — ataques con aviso de los enemigos ============
 * Un peligro se dibuja primero en el suelo como AVISO (se va llenando) y, al
 * cumplirse el tiempo, golpea a quien esté dentro:
 *
 *   zone  círculo (zonas de Tierra/Fuego/Veneno, explosiones, caídas de salto)
 *   beam  rayo recto desde el enemigo (Eléctrico, Psíquico, Dragón, Hielo)
 *   flood marea de luz de Cresselia: daña en TODA la arena salvo en las elipses `safe` [{x,y,rx,ry}] (solo/anfitrión, sin red)
 *
 * Cada ordenador dibuja los peligros y comprueba sólo SU Pokémon. En
 * cooperativo los crea el anfitrión y los manda con 'hz'.
 *
 * Los de Arceus (systems/judgment.js) quitan un % de la vida (pct) sin mirar
 * tipos ni defensa (pure), y la Sentencia cae como un pilar de luz (vis).
 */
G.Hazards = (() => {
  let list = [];

  /** h: { kind, x, y, r | angle, len, w, delay, dmg, type, color, pct?, pure?, vis? } */
  function add(h, fromNet = false) {
    const o = Object.assign({ t: 0, hit: false, end: 0.3 }, h);
    if (!fromNet && G.Tiers && !o.neutral) {
      let z = o.boss && G.Tiers.zoneMul ? G.Tiers.zoneMul() : 1;
      if (G.Tiers.attackAreaMul) z *= G.Tiers.attackAreaMul();
      if (z !== 1) {
        if (o.r) o.r *= z;
        if (o.w) o.w *= z;
      }
    }
    list.push(o);
    if (!fromNet && o.kind !== 'flood' && (G.Coop.isHost || (G.Watch && G.Watch.hosting))) {
      G.Coop.broadcast(['hz', { kind: o.kind, x: Math.round(o.x), y: Math.round(o.y), r: o.r, angle: o.angle, len: o.len, w: o.w,
                                delay: o.delay, end: o.end, dmg: Math.round(o.dmg), type: o.type, color: o.color, pct: o.pct, pure: o.pure, vis: o.vis,
                                neutral: o.neutral ? 1 : undefined }]);
    }
    return o;
  }

  function clear() { list = []; }

  /** Cancela los avisos aún sin detonar de un enemigo (Ciclón de Hojas evolucionado). Los de jefe no. */
  function cancelFrom(src) {
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      if (h.src === src && !h.hit && !h.boss && !h.pure) list.splice(i, 1);
    }
  }

  function inside(h, x, y, r) {
    if (h.kind === 'flood') {
      for (const s of h.safe) if (((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1) return false;
      return true;
    }
    if (h.kind === 'zone') return G.U.dist2(x, y, h.x, h.y) < (h.r + r * 0.6) ** 2;
    const ca = Math.cos(h.angle), sa = Math.sin(h.angle);
    const px = x - h.x, py = y - h.y;
    const along = px * ca + py * sa;
    if (along < -r || along > h.len + r) return false;
    return Math.abs(-px * sa + py * ca) <= h.w / 2 + r * 0.6;
  }

  function update(dt) {
    const pl = G.Game.player;
    for (let i = list.length - 1; i >= 0; i--) {
      const h = list[i];
      h.t += (h.neutral || !G.Tiers || !G.Tiers.paceDt) ? dt : G.Tiers.paceDt(dt);
      if (G.RiftBoss && G.RiftBoss.tickVis && G.RiftBoss.tickVis(h, dt, pl)) {
        if (h.t >= h.delay + h.end) list.splice(i, 1);
        continue;
      }
      if (!h.hit && h.t >= h.delay) {
        h.hit = true;
        detonate(h);
        if (pl && !pl.dead && !(G.Watch && G.Watch.viewing) && inside(h, pl.x, pl.y, pl.r)) {
          pl.invuln = 0;
          pl.hurt(h.pct ? Math.max(h.dmg, pl.maxHp * h.pct) : h.dmg, h.type, !!h.pure);
        }
      }
      if (h.hit && h.t >= h.delay + h.end) list.splice(i, 1);
    }
  }

  function detonate(h) {
    const near = G.Camera.sees(h.x, h.y, 120);
    if (h.kind === 'flood') {
      G.Game.flash('#d8fff4', 0.25);
      G.Camera.kick(0.5);
      G.Audio.sfx('judge');
      for (let i = 0; i < 3; i++) G.FX.ring(h.x, h.y, 10 + i * 10, h.R * (0.5 + i * 0.25), i % 2 ? '#ffd0ea' : '#9ffbe0', 0.7 + i * 0.15, 6 - i);
      for (const s of h.safe) G.FX.ring(s.x, s.y, 6, Math.max(s.rx, s.ry) * 1.1, '#ffffff', 0.5, 3);
      return;
    }
    if (h.vis === 'pillar' || h.vis === 'psy-pillar') {
      const psy = h.vis === 'psy-pillar';
      G.FX.beam(h.x, h.y, -Math.PI / 2, 420, h.r * 1.1, h.color, G.VFX.forType(psy ? 'psychic' : 'electric'));
      G.FX.ring(h.x, h.y, 4, h.r * 1.3, psy ? '#c9a6ff' : '#fff3c8', 0.4, 5);
      G.FX.burst(h.x, h.y - 6, h.color, 10, 180);
      if (near) { G.Audio.sfx('judge'); G.Camera.kick(0.2); }
    } else if (h.kind === 'zone') {
      G.FX.ring(h.x, h.y, 4, h.r, h.color, 0.35, 5);
      G.FX.burst(h.x, h.y - 6, h.color, Math.round(h.r / 3), 160);
      if (near) { G.Audio.sfx('break'); if (h.r > 60) G.Camera.kick(0.35); }
    } else {
      G.FX.beam(h.x, h.y - G.LIFT, h.angle, h.len, h.w, h.color, G.VFX.forType(h.type || (h.pure ? 'electric' : 'normal')));
      if (near) G.Audio.sfx('shot', { kind: 'beam', type: h.type });
    }
  }

  /** Avisos en el suelo (debajo de los Pokémon). */
  function draw(ctx) {
    const blink = Math.sin(performance.now() / 60) > 0;
    for (const h of list) {
      if (G.RiftBoss && G.RiftBoss.drawGround && G.RiftBoss.drawGround(ctx, h)) continue;
      if (h.hit) continue;
      const k = Math.min(1, h.t / h.delay);
      ctx.save();
      if (h.kind === 'flood') {
        // Agua que sube de luz: velo sobre la arena con las islas seguras recortadas (evenodd) + anillo pulsante en cada una.
        const R = h.R * 1.06, pulse = 0.5 + 0.5 * Math.sin(performance.now() / 130);
        ctx.beginPath();
        ctx.rect(h.x - R, h.y - R, R * 2, R * 2);
        for (const s of h.safe) { ctx.moveTo(s.x + s.rx, s.y); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); }
        ctx.fillStyle = h.color;
        ctx.globalAlpha = 0.2 + 0.3 * k * k + (k > 0.7 && blink ? 0.1 : 0);
        ctx.fill('evenodd');
        ctx.lineWidth = 3; ctx.strokeStyle = '#eafff6';
        for (const s of h.safe) {
          ctx.globalAlpha = 0.55 + 0.4 * pulse;
          ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); ctx.stroke();
          ctx.globalAlpha = 0.14 + 0.1 * pulse; ctx.fillStyle = '#eafff6'; ctx.fill();
        }
      } else if (h.kind === 'zone') {
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = h.color;
        ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.75, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.32;
        ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r * k, h.r * 0.75 * k, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = k > 0.75 && blink ? 0.95 : 0.6;
        ctx.strokeStyle = h.color; ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.ellipse(h.x, h.y, h.r, h.r * 0.75, 0, 0, 6.2832); ctx.stroke();
      } else {
        ctx.translate(h.x, h.y);
        ctx.rotate(h.angle);
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = h.color;
        ctx.fillRect(0, -h.w / 2, h.len, h.w);
        ctx.globalAlpha = 0.34;
        ctx.fillRect(0, -h.w / 2 * k, h.len, h.w * k);
        ctx.globalAlpha = k > 0.75 && blink ? 0.95 : 0.55;
        ctx.strokeStyle = h.color; ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(0, -h.w / 2, h.len, h.w);
      }
      ctx.restore();
    }
  }

  function all() { return list; }

  return { add, clear, cancelFrom, update, draw, inside, all, get count() { return list.length; } };
})();
