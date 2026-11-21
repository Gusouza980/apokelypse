/* ============ evolve.js — evolución del compañero en la run ============
 * Al llegar al nivel (15/40 o 20) se para el juego, a veces se elige el
 * ramal, y corre la cinemática (~5,4 s): la energía converge, la silueta
 * blanca pulsa y cambia de forma, flash con hit-stop y el nuevo Pokémon
 * aparece con rebote y su nombre letra a letra.
 * Todo se dibuja en el overlay (pantalla); el Pokémon real se oculta mientras dura.
 */
G.Evolve = (() => {
  const K = G.CineKit;
  const T_CHARGE = 1.0, T_PULSE = 3.0, T_NAME = 3.5, T_END = 5.4;
  const FOOT_Y = 70;      // pies respecto al centro de la escena (unidades de cine)
  const SPR = 1.5;        // el sprite del juego (PX 2) se pinta a PX 3 en la cinemática
  let busy = false, mode = null, ct = 0, failed = false;
  let pl = null, fromDex = 0, toDex = 0, fromName = '', toName = '';
  let oldAnim = null, newAnim = null, onDone = null, dir = 0;
  let origAnim = null, hiddenAnim = null;
  let parts = null, hitstop = 0, burst = false, shake = 0, lastRing = 0, phase = 0, col = '#ffd23f';

  function start(player, done) {
    if (busy) { if (done) done(); return; }
    const e = G.Evo.pending(player);
    if (!e) { if (done) done(); return; }
    pl = player;
    onDone = done;
    busy = true;
    failed = false;
    fromDex = player.dex;
    fromName = player.mon.name;
    dir = player.anim ? player.anim.dir : 0;
    for (const d of e.next) {
      const form = player.remote ? '' : ((G.Skins && G.Skins.forRun(d, player.skin)) || '');
      G.Sprites.preload([d], 5000, player.shiny, null, form || undefined);
    }
    if (G.Coop.active) G.Coop.holdStart();
    if (e.next.length > 1) {
      mode = 'pick';
      G.RunUI.showEvoPick(fromName, e.next, beginCine);
    } else beginCine(e.next[0]);
  }

  function beginCine(dex) {
    toDex = dex;
    toName = (G.DEX_BY[dex] && G.DEX_BY[dex].name) || '';
    mode = 'cine';
    ct = 0;
    const fromSkin = pl.remote ? '' : ((G.Skins && G.Skins.forRun(fromDex, pl.skin)) || '');
    const toSkin = pl.remote ? '' : ((G.Skins && G.Skins.forRun(dex, pl.skin)) || '');
    oldAnim = new G.Sprites.Animator(fromDex, 1, pl.shiny, fromSkin);
    newAnim = new G.Sprites.Animator(dex, 1, pl.shiny, toSkin);
    oldAnim.dir = newAnim.dir = 0;           // de frente, como en la escena
    oldAnim.loop('Idle');
    oldAnim.play('Charge', { speed: 0.85 });
    newAnim.loop('Idle');
    // El Pokémon del mundo se oculta (su animador no dibuja) hasta que acabe.
    origAnim = pl.anim;
    if (origAnim) {
      hiddenAnim = Object.create(origAnim);
      hiddenAnim.draw = () => {};
      pl.anim = hiddenAnim;
    }
    col = G.U.TYPE_COLOR[(G.DEX_BY[dex] || pl.mon).types[0]] || '#ffd23f';
    parts = K.parts();
    hitstop = 0; burst = false; shake = 0; lastRing = 0; phase = 0;
    G.Audio.sfx('evolve');
  }

  function restoreAnim() {
    if (pl && origAnim && pl.anim === hiddenAnim) pl.anim = origAnim;
    origAnim = hiddenAnim = null;
  }

  function center() { return { x: 0, y: FOOT_Y - K.bodyH(burst ? toDex : fromDex, 1) * SPR }; }

  function tick(dt) {
    if (!busy || mode !== 'cine') return;
    if (hitstop > 0) { hitstop -= dt; return; }
    ct += dt;
    shake = Math.max(0, shake - dt * 2.2);
    oldAnim && oldAnim.update(dt);
    newAnim && newAnim.update(dt);
    const c = center();
    // Carga: partículas del color del tipo convergen al Pokémon.
    if (ct < T_PULSE) {
      const rate = ct < T_CHARGE ? 70 : 110;
      const n = Math.floor(rate * dt + Math.random());
      for (let i = 0; i < n; i++) {
        const an = Math.random() * 6.2832, d = 180 + Math.random() * 160;
        parts.add({ x: c.x + Math.cos(an) * d, y: c.y + Math.sin(an) * d, vx: 0, vy: 0,
          pull: 520 + Math.random() * 300, col: Math.random() < 0.55 ? col : '#ffffff',
          size: 3 + (Math.random() * 3 | 0), life: 1.4, shrink: true, drag: 0.985 });
      }
    }
    // Pulso de la silueta: anillo en cada pico, cada vez más rápido.
    if (ct > T_CHARGE && ct < T_PULSE) {
      const prog = (ct - T_CHARGE) / (T_PULSE - T_CHARGE);
      phase += dt * (6 + prog * 34);
      const peak = Math.floor(phase / 6.2832);
      if (peak > lastRing) {
        lastRing = peak;
        parts.add({ ring: true, x: c.x, y: c.y, life: 0.7, vx: 0, vy: 0, size: 0, col: '#fff' });
      }
    }
    // Explosión: flash, hit-stop, partículas y el nombre nuevo.
    if (!burst && ct >= T_PULSE) {
      burst = true;
      hitstop = 0.09; shake = 1;
      newAnim.play('Attack', { speed: 0.9 });
      G.Camera.kick(0.7);
      G.Audio.sfx('legend');
      const c2 = center();
      for (let i = 0; i < 90; i++) {
        const an = Math.random() * 6.2832, sp = 140 + Math.random() * 420;
        parts.add({ x: c2.x, y: c2.y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, g: 80, drag: 0.965,
          col: Math.random() < 0.5 ? col : (Math.random() < 0.5 ? '#ffffff' : '#ffe9a0'),
          size: 3 + (Math.random() * 4 | 0), life: 0.9 + Math.random() * 0.9, shrink: true, star: Math.random() < 0.18 });
      }
    }
    parts.update(dt, c);
    if (ct >= T_END) finish();
  }

  /** Elección perdida: no evoluciona y no sigue el callback (la run vuelve a playing). */
  function abort() {
    if (G.Coop && G.Coop.active) {
      try { G.Coop.holdEnd(); } catch (e) { /* nada */ }
    }
    restoreAnim();
    busy = false; mode = null; ct = 0; failed = false;
    oldAnim = newAnim = pl = null;
    onDone = null;
  }

  function finish() {
    if (failed || !busy) return;
    const who = pl, dex = toDex, from = fromDex;
    const cb = onDone;
    onDone = null;
    try {
      const at = G.Evo.of(from).at;
      who.evoDone = who.evoDone || {};
      if (at) who.evoDone[at] = 1;
      who.evolveTo(dex);
      origAnim = hiddenAnim = null;    // evolveTo ya puso el animador nuevo
      if (G.DB.save) {
        if (who.shinyWanted) G.DB.grantShiny(dex, 'evo');
        else G.DB.grant(dex, 'evo');
        G.DB.commit(true);
      }
      for (const d of G.Evo.nextOf(dex)) {
        const form = who.remote ? '' : ((G.Skins && G.Skins.forRun(d, who.skin)) || '');
        G.Sprites.preload([d], 4000, who.shiny, null, form || undefined);
      }
      if (who === G.Game.player) {
        if (G.Coop.active) G.Coop.partnerEvo(dex);
        if (G.Social.setPlayDex) G.Social.setPlayDex(dex);
      }
      G.Spawner.say('¡' + fromName + ' evolucionó a ' + toName + '!', 3.4, true);
      G.UI.toast('¡' + fromName + ' evolucionó a ' + toName + '!', 3200);
      if (G.Coop.active) G.Coop.holdEnd();
    } catch (e) {
      console.error('[Evolve] finish', e);
      failed = true;
      restoreAnim();
      if (G.Coop && G.Coop.active) {
        try { G.Coop.holdEnd(); } catch (e2) { /* nada */ }
      }
    } finally {
      busy = false; mode = null; ct = 0;
      oldAnim = newAnim = pl = null;
    }
    if (cb) cb();
  }

  function zoom() {
    if (ct < T_PULSE) return 1 + 0.3 * K.ease(K.clamp(ct / T_PULSE, 0, 1));
    return 1.3 - 0.3 * K.ease(K.clamp((ct - T_PULSE) / 1.6, 0, 1));
  }

  function drawOverlay(ctx, w, h) {
    if (!busy || mode !== 'cine') return;
    const t = ct;
    const k = Math.max(0.55, Math.min(w / 640, h / 400));
    const z = zoom();
    // Fondo: oscurece y se aclara al final.
    const dark = t < T_PULSE ? K.clamp(t * 1.2, 0, 0.9) : 0.9 * K.clamp(1 - (t - 3.6) / 1.4, 0, 1);
    ctx.save();
    ctx.fillStyle = `rgba(6,5,16,${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    const sx = (Math.random() - 0.5) * 6 * shake * k, sy = (Math.random() - 0.5) * 6 * shake * k;
    ctx.translate(w / 2 + sx, h * 0.5 + sy);
    ctx.scale(k * z, k * z);
    ctx.imageSmoothingEnabled = false;
    const c = center();

    const vigA = t < T_PULSE ? K.clamp((t - 0.4) / 1.6, 0, 1) * 0.55 : 0.55 * K.clamp(1 - (t - 3.3) / 1.4, 0, 1);
    K.glow(ctx, c.x, c.y, 330, col, vigA);

    // Sombra en el suelo.
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(0, FOOT_Y + 2, 54, 11, 0, 0, 6.2832); ctx.fill();

    if (t < T_CHARGE) {
      // A: el sprite antiguo tiembla y se va poniendo blanco.
      const u = t / T_CHARGE;
      const jx = Math.sin(t * 60) * 2.5 * u;
      K.sprite(ctx, oldAnim, jx, FOOT_Y, SPR, SPR);
      K.tinted(ctx, oldAnim, jx, FOOT_Y, '#ffffff', u * u * 0.8, SPR, SPR);
    } else if (t < T_PULSE) {
      // B: la silueta pulsa y alterna forma antigua/nueva con squash.
      const prog = (t - T_CHARGE) / (T_PULSE - T_CHARGE);
      const wmix = K.clamp(K.ease(prog) + 0.5 * Math.sin(phase) * (1 - prog), 0, 1);
      const sq = Math.sin(phase * 0.5);
      const grow = 1 + 0.18 * K.ease(prog);
      const kx = grow * (1 + 0.07 * sq * (1 - prog * 0.4)) * SPR;
      const ky = grow * (1 - 0.07 * sq * (1 - prog * 0.4)) * SPR;
      K.glow(ctx, c.x, c.y, 120 + prog * 160, '#ffffff', 0.35 + prog * 0.6);
      K.tinted(ctx, oldAnim, 0, FOOT_Y, '#ffffff', 1 - wmix, kx, ky);
      K.tinted(ctx, newAnim, 0, FOOT_Y, '#ffffff', wmix, kx, ky);
      K.rays(ctx, c.x, c.y, 14, 50, 50 + 150 * prog, t * 0.8, '#ffffff', 0.18 + prog * 0.5, 3);
    } else {
      // C/D: el nuevo sale del blanco con un rebote.
      const u = t - T_PULSE;
      const bounce = 1 + 0.38 * Math.exp(-5.5 * u) * Math.cos(15 * u);
      const bx = 1 / Math.sqrt(bounce) * (u < 0.1 ? 1.1 : 1) * SPR, by = bounce * SPR;
      const whiteA = K.clamp(1 - u / 0.9, 0, 1);
      const jump = Math.max(0, Math.exp(-6 * u) * Math.sin(u * 22)) * 24;
      K.sprite(ctx, newAnim, 0, FOOT_Y - jump, bx, by);
      K.tinted(ctx, newAnim, 0, FOOT_Y - jump, '#ffffff', whiteA, bx, by);
      K.rays(ctx, c.x, c.y, 18, 40 + u * 120, 80 + u * 380, 0.2 + u * 0.1, '#ffffff', 0.7 * K.clamp(1 - u / 0.9, 0, 1), 4);
      K.rays(ctx, c.x, c.y, 10, 30 + u * 90, 60 + u * 280, 0.5 - u * 0.2, col, 0.8 * K.clamp(1 - u / 1.1, 0, 1), 6);
      K.ring(ctx, c.x, c.y, 20 + u * 520, 10 * (1 - u / 1.2), '#ffffff', 1 - u / 1.2);
      K.ring(ctx, c.x, c.y, 10 + u * 360, 14 * (1 - u / 1.0), col, 1 - u / 1.0);
      if (u > 0.15) K.ring(ctx, c.x, c.y, (u - 0.15) * 300, 5, '#ffe9a0', 0.8 - (u - 0.15));
      K.glow(ctx, c.x, c.y, 260, '#ffffff', K.clamp(0.9 - u * 1.1, 0, 0.9));
    }
    parts.drawRings(ctx, 40, 190, 4);
    parts.draw(ctx);
    ctx.restore();

    // Flash de la explosión (pantalla completa).
    if (t >= T_PULSE) {
      const a = K.clamp(1 - (t - T_PULSE) / 0.7, 0, 1);
      if (a > 0) {
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // Textos.
    const tk = Math.max(0.7, Math.min(1.3, k));
    const ty = Math.max(40, h * 0.12);
    if (t > 0.2 && t < T_PULSE) {
      const a = K.clamp((t - 0.2) * 3, 0, 1) * (t > T_PULSE - 0.3 ? (T_PULSE - t) / 0.3 : 1);
      K.text(ctx, '¡Evolución!', w / 2, ty, 26 * tk, '#ffe14d', a);
    }
    if (t > T_NAME) {
      const n = K.clamp(Math.floor((t - T_NAME) / 0.07), 0, toName.length);
      const u = K.clamp((t - T_NAME) / 0.4, 0, 1);
      K.text(ctx, fromName + '  →', w / 2, ty - 6, 15 * tk, '#cfd8f0', u);
      K.text(ctx, toName.slice(0, n), w / 2, ty + 30 * tk, 34 * tk, col, 1);
    }
  }

  return {
    start, tick, drawOverlay, abort,
    get busy() { return busy; },
    get cinematic() { return busy && mode === 'cine'; }
  };
})();
