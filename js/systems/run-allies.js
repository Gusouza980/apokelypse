/* ============ run-allies.js — captura y ayudantes en la run (solo) ============
 * 1 % de quedar aturdido al matar; captura con C / toque (40 %); hasta 2 ayudantes.
 */
G.RunAllies = (() => {
  const STUN_CHANCE = 0.01;
  const CAPTURE_CHANCE = 0.4;
  const STUN_TIMEOUT = 55;
  const MAX = 2;
  /** QA: poner a 1 para forzar aturdimiento en cada muerte elegible. */
  let DEBUG_STUN = 0;
  let forceStun = 0;

  let allies = [];
  let pending = [];       // repetidos: IV a conservar al final
  let runCaught = [];     // resumen fin de run
  let near = null;        // enemigo capturable cerca
  let touchBtn = null;
  let cine = null;        // cinemática pokebola
  let replaceQueue = null; // { meta, enemy } esperando sustitución
  let lastPX = null, lastPY = null;  // posición del jugador el frame anterior (detecta teletransportes)

  function reset() {
    allies = [];
    pending = [];
    runCaught = [];
    near = null;
    touchBtn = null;
    cine = null;
    replaceQueue = null;
    forceStun = 0;
    lastPX = lastPY = null;
  }

  function eligible(e) {
    if (G.Coop && G.Coop.active) return false;
    if (!e || e.remote || e.golden || e.judge || e.legend || e.champ || e.elite) return false;
    if (e.behavior === 'thief') return false;
    const dex = e.dex || (e.def && e.def.dex);
    if (!dex || !G.DEX_BY[dex] || !G.SPRITE_META[dex]) return false;
    return true;
  }

  function tryStun(e) {
    if (!eligible(e)) return false;
    if (forceStun > 0) forceStun--;
    else if (DEBUG_STUN !== 1 && Math.random() >= STUN_CHANCE * (G.Actives ? G.Actives.stunMul() : 1)) return false;
    e.capturable = true;
    e.capturableT = 0;
    e.burn = 0;
    e.poison = 0;
    if (G.TypeStatus) G.TypeStatus.clear(e);
    if (e.endInfest) e.endInfest();
    e.kx = e.ky = 0;
    G.Spawner.say('¡Un ' + e.name + ' está aturdido! Puedes intentar capturarlo', 3.2, '#7dffb0');
    G.Audio.sfx('surge');
    return true;
  }

  function release(e, reason) {
    if (!e || !e.capturable) return;
    e.capturable = false;
    if (e.shiny && G.onShinyCaught) G.onShinyCaught(e);
    if (reason) G.Spawner.say(reason, 2.8);
    e.dead = true;
    e.fade = 0.5;
  }

  function tickCapturable(e, dt) {
    if (!e.capturable) return;
    e.capturableT += dt;
    if (e.capturableT >= STUN_TIMEOUT) release(e, e.name + ' se ha recuperado…');
  }

  function nearestCapturable(pl) {
    if (!pl || cine || replaceQueue) return null;
    let best = null, bd = Infinity;
    for (const e of G.EnemyMgr.all()) {
      if (!e.capturable || e.remote) continue;
      const d2 = G.U.dist2(pl.x, pl.y, e.x, e.y);
      const lim = (pl.r + e.r + 18) ** 2;
      if (d2 < lim && d2 < bd) { bd = d2; best = e; }
    }
    return best;
  }

  function update(dt, pl) {
    if (G.Coop && G.Coop.active) return;
    if (cine) { tickCine(dt); return; }
    if (replaceQueue) return;
    for (const e of G.EnemyMgr.all()) if (e.capturable) tickCapturable(e, dt);
    near = nearestCapturable(pl);
    touchBtn = null;
    if (near && pl && !pl.dead && G.Game.state === 'playing') {
        const sx = near.x;
        const sy = near.y - near.bodyH - 56;
      touchBtn = { worldX: sx, worldY: sy, enemy: near };
    }
    // Salto del jugador (grieta, jefe, invasión, dash largo…): los ayudantes van con él.
    if (pl && lastPX != null && G.U.dist(pl.x, pl.y, lastPX, lastPY) > 200) placeWith(pl);
    if (pl) { lastPX = pl.x; lastPY = pl.y; }
    for (const a of allies) a.think(pl, dt);
  }

  function combatTick(dt, time) {
    for (const a of allies) G.Combat.tick(dt, a, time);
  }

  function registerTouchButtons(w, h) {
    if (!touchBtn || !G.Touch || !G.Camera || !w) return;
    const cam = G.Camera;
    const sx = (touchBtn.worldX - (cam.left() - cam._sx)) * cam.scale;
    const sy = (touchBtn.worldY - (cam.top() - cam._sy)) * cam.scale;
    const padX = 72, padY = 28;
    G.Touch.addButton(sx - padX, sy - padY, padX * 2, padY * 2, () => startCapture(touchBtn.enemy), 10);
    // También el propio Pokémon caído: tocarlo lo captura (antes salía el joystick).
    const e = touchBtn.enemy;
    const bx = (e.x - (cam.left() - cam._sx)) * cam.scale;
    const by = (e.y - e.bodyH * 0.5 - (cam.top() - cam._sy)) * cam.scale;
    const rr = Math.max(34, e.bodyH * 0.6 * cam.scale + 12);
    G.Touch.addButton(bx - rr, by - rr, rr * 2, rr * 2, () => startCapture(e), 10);
  }

  function drawWorldArrow(ctx, e) {
    if (!e || !e.capturable || e.captureHidden) return;
    const bob = Math.sin(performance.now() / 220) * 3;
    const x = e.x;
    const y = e.y - e.bodyH - 36 + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-8, -5);
    ctx.lineTo(8, -5);
    ctx.closePath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#7dffb0';
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function drawPrompt(ctx, cam) {
    if (cine || !G.Camera) return;
    for (const e of G.EnemyMgr.all()) {
      if (!e.capturable || e.remote || e.captureHidden) continue;
      drawWorldArrow(ctx, e);
    }
    if (!near) return;
    const x = near.x;
    const y = near.y - near.bodyH - 56;
    if (!cam.sees(x, y, 80)) return;
    const label = G.T ? G.T('Lanza la Pokébola (C)') : 'Lanza la Pokébola (C)';
    ctx.save();
    ctx.translate(x, y);
    const bob = Math.sin(performance.now() / 220) * 3;
    ctx.translate(0, bob);
    ctx.font = G.font(700, 9);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = Math.ceil(ctx.measureText(label).width) + 16, h = 20;
    const rx = -w / 2, ry = -h / 2;
    ctx.fillStyle = 'rgba(8,12,24,0.75)';
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx + 7, ry);
    ctx.arcTo(rx + w, ry, rx + w, ry + h, 7);
    ctx.arcTo(rx + w, ry + h, rx, ry + h, 7);
    ctx.arcTo(rx, ry + h, rx, ry, 7);
    ctx.arcTo(rx, ry, rx + w, ry, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8fff0';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }

  function T(s) { return G.T ? G.T(s) : s; }
  function T_(s) { return T(s); }
  function Tf(s, ...vals) { return G.I18n && G.I18n.f ? G.I18n.f(s, ...vals) : s.replace(/\{x\}/g, () => vals.shift()); }

  // ---- cinemática de la Pokébola (línea de tiempo en segundos) ----
  const CT = { THROW: 0.7, SUCK: 1.55, DROP: 2.45, SH0: 2.75, SHAKE: 1.05, GROUND: 70, BALL_R: 20, SPR: 1.5 };
  const RAR_COL = ['#9fb1c9', '#5fe08a', '#4fb4ff', '#ffcb3d'];

  function cineK(sw, sh) { return Math.max(0.55, Math.min(sw / 640, sh / 400)); }
  function cineShakes(C) { return C.success ? 3 : C.failAt; }
  function cineResultAt(C) { return CT.SH0 + cineShakes(C) * CT.SHAKE + 0.15; }
  function cineLeg(C) {
    const allyLeg = !!(C.success && C.meta && C.meta.allyRarity && C.meta.allyRarity.r >= 3);
    const traitLeg = !!(C.success && C.meta && G.AllyTraits && G.AllyTraits.hasLegendaryTrait(C.meta.allyTraits));
    return { allyLeg, traitLeg };
  }
  function cineAccent(C) {
    if (!C.success) return '#ff6a7a';
    if (!C.meta) return '#7dffb0';
    const L = cineLeg(C);
    if (L.allyLeg || L.traitLeg) return '#ffd76a';
    const r = C.meta.allyRarity ? (C.meta.allyRarity.r | 0) : 0;
    return RAR_COL[Math.min(r, 3)];
  }
  function cineZoom(C) {
    if (C.T < CT.THROW) return 1;
    if (C.T < CT.SUCK) return 1 + 0.2 * G.CineKit.ease((C.T - CT.THROW) / (CT.SUCK - CT.THROW));
    const tr = cineResultAt(C);
    if (C.T < tr) return 1.2 + 0.1 * G.CineKit.ease(G.CineKit.clamp((C.T - CT.SH0) / 2, 0, 1));
    return 1.3 - 0.25 * G.CineKit.ease(G.CineKit.clamp((C.T - tr) / 1.2, 0, 1));
  }
  function cineBall(C) {
    const K = G.CineKit, gy = CT.GROUND - CT.BALL_R;
    if (C.T < CT.THROW) {
      const u = C.T / CT.THROW;
      return { x: K.lerp(-280, 0, u), y: K.lerp(150, 6, u) - Math.sin(u * Math.PI) * 130, rot: u * 12.5 };
    }
    if (C.T < CT.SUCK) return { x: 0, y: 6, rot: 0 };
    if (C.T < CT.DROP) {
      const u = (C.T - CT.SUCK) / (CT.DROP - CT.SUCK);
      let y;
      if (u < 0.5) { const v = u / 0.5; y = K.lerp(6, gy, v * v); }
      else if (u < 0.78) { const v = (u - 0.5) / 0.28; y = gy - Math.sin(v * Math.PI) * 38; }
      else { const v = (u - 0.78) / 0.22; y = gy - Math.sin(v * Math.PI) * 12; }
      return { x: 0, y, rot: 0 };
    }
    return { x: 0, y: gy, rot: 0 };
  }
  function cineDust(C) {
    for (let i = 0; i < 14; i++) {
      const dir = i < 7 ? -1 : 1;
      C.parts.add({ x: dir * 6, y: CT.GROUND - 2, vx: dir * (30 + Math.random() * 80), vy: -Math.random() * 40, drag: 0.93, col: '#b8c0d8', size: 4 + (Math.random() * 3 | 0), life: 0.5, shrink: true });
    }
  }

  function drawBall(ctx, x, y, rot, openAmt, blinkRed, glowCol, scale, crack) {
    const r = CT.BALL_R;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
    if (glowCol) { ctx.shadowColor = glowCol; ctx.shadowBlur = 24; }
    ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#1c1c26'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.save(); ctx.translate(-r, 0); ctx.rotate(-openAmt * 1.2); ctx.translate(r, 0);
    ctx.fillStyle = '#e4403d'; ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fill();
    ctx.shadowBlur = 0; ctx.closePath(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-7, -9, 6, 3, -0.6, 0, 6.2832); ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1c1c26';
    { const by = -2.2 * (1 - Math.min(1, openAmt * 2)); ctx.fillRect(-r, by, r * 2, 2.2 - by); }
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = blinkRed ? '#ff4040' : '#f2f2f2';
    ctx.shadowColor = '#ff2020'; ctx.shadowBlur = blinkRed ? 14 : 0;
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 6.2832); ctx.fill();
    ctx.shadowBlur = 0;
    if (crack) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -r); ctx.lineTo(2, -8); ctx.lineTo(-3, -1); ctx.lineTo(4, 8); ctx.lineTo(0, r); ctx.stroke();
    }
    ctx.restore();
  }

  function drawCine(ctx, sw, sh) {
    if (!cine || cine.phase === 'done') return;
    const C = cine;
    const e = C.enemy;
    if (!e) return;
    const K = G.CineKit;
    const k = cineK(sw, sh);
    const z = cineZoom(C);
    const tr = cineResultAt(C);
    const T = C.T;
    const acc = cineAccent(C);
    const L = cineLeg(C);
    const cy0 = sh * 0.38;

    ctx.save();
    ctx.fillStyle = `rgba(4,8,18,${(T < 0.4 ? T / 0.4 * 0.78 : 0.78).toFixed(3)})`;
    ctx.fillRect(0, 0, sw, sh);

    const sx = (Math.random() - 0.5) * C.shakeAmt * 7, sy = (Math.random() - 0.5) * C.shakeAmt * 7;
    ctx.translate(sw / 2 + sx, cy0 + sy);
    ctx.scale(k * z, k * z);
    ctx.imageSmoothingEnabled = false;

    K.glow(ctx, 0, CT.GROUND - 40, 300, K.hexA(acc, 1), T > tr ? 0.5 : 0.1);
    ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(-sw / k, CT.GROUND, sw / k * 2, sh / k);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, CT.GROUND + 3, 50, 9, 0, 0, 6.2832); ctx.fill();

    const bp = cineBall(C);
    const S = C.S;
    // Pokémon
    if (T < CT.THROW) {
      K.sprite(ctx, e.anim, 0, CT.GROUND, S, S);
    } else if (T < CT.SUCK) {
      const u = (T - CT.THROW) / (CT.SUCK - CT.THROW);
      const col = u < 0.35 ? '#ffffff' : '#ff6a6a';
      const f = 1 - K.easeOut(u);
      const py = K.lerp(CT.GROUND, 14, K.easeOut(u));
      K.tinted(ctx, e.anim, Math.sin(u * 30) * 3 * (1 - u), py, col, K.clamp(1.1 - u * 0.2, 0, 1), Math.max(0.01, f * 0.6) * S, Math.max(0.01, f * 1.15) * S);
    } else if (!C.success && T >= tr) {
      const u = T - tr;
      const s = Math.max(0.01, K.clamp(K.easeOut(u / 0.4), 0, 1));
      const hop = Math.max(0, Math.sin(K.clamp(u / 0.6, 0, 1) * Math.PI)) * 36;
      K.sprite(ctx, e.anim, 0, CT.GROUND - hop, s * S, s * S);
      K.tinted(ctx, e.anim, 0, CT.GROUND - hop, '#ff8080', K.clamp(1 - u / 0.5, 0, 1), s * S, s * S);
    }

    // Pokébola
    if (!(!C.success && T >= tr + 0.05)) {
      let rot = bp.rot || 0, x = bp.x, y = bp.y, blink = false, open = 0, g = null, scale = 1;
      if (T >= CT.THROW && T < CT.SUCK) {
        const u = (T - CT.THROW) / (CT.SUCK - CT.THROW);
        open = u < 0.2 ? K.easeOut(u / 0.2) : (u > 0.85 ? 1 - K.easeOut((u - 0.85) / 0.15) : 1);
        g = '#ff8080';
        K.glow(ctx, 0, 6, 90 + 30 * Math.sin(u * 20), '#ffffff', open * 0.9);
      }
      if (T >= CT.SH0) {
        const kk = (T - CT.SH0) / CT.SHAKE;
        const i = Math.floor(kk), f = kk - i;
        if (i < cineShakes(C)) {
          const wv = f < 0.7 ? Math.sin(f / 0.7 * Math.PI * 2) * (0.5 - i * 0.08) * (1 - f / 0.7 * 0.3) : 0;
          rot = wv; x += wv * 8;
          blink = f > 0.05 && f < 0.7;
        }
      }
      if (T >= tr && C.success) {
        const u = T - tr;
        g = acc;
        y -= Math.sin(K.clamp(u / 0.35, 0, 1) * Math.PI) * 14;
        scale = 1 + 0.25 * Math.exp(-6 * u) * Math.cos(18 * u);
        if (L.allyLeg || L.traitLeg) K.rays(ctx, x, y, 12, 28, 80 + Math.sin(u * 4) * 10, u * 1.2, '#ffd76a', 0.5, 3);
        K.glow(ctx, x, y, 80 + Math.sin(u * 6) * 8, acc, 0.8);
      }
      if (!C.success && T >= tr) g = '#ff6a7a';
      drawBall(ctx, x, y, rot, open, blink, g, scale, !C.success && T >= tr);
    }

    C.parts.drawRings(ctx, 10, 60, 3);
    C.parts.draw(ctx);
    ctx.restore();

    // Flash (golpe / clic / fallo)
    if (T >= tr) {
      const a = K.clamp(0.6 - (T - tr) * 1.2, 0, 0.6);
      if (a > 0) { ctx.fillStyle = K.hexA(C.success ? '#ffffff' : '#ff8a96', a); ctx.fillRect(0, 0, sw, sh); }
    } else if (T >= CT.THROW && T < CT.THROW + 0.2) {
      ctx.fillStyle = `rgba(255,255,255,${K.clamp(0.8 - (T - CT.THROW) * 4, 0, 0.8)})`;
      ctx.fillRect(0, 0, sw, sh);
    }

    if (C.phase === 'result') {
      const ok = !!C.success;
      const cx = sw / 2;
      const u = C.t;
      const a = K.clamp(u * 4, 0, 1);
      const drop = (1 - K.easeOut(K.clamp(u / 0.35, 0, 1))) * -30;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let msgY = cy0 + (CT.GROUND + 40) * k * 1.1 + drop;
      ctx.fillStyle = ok ? (L.allyLeg || L.traitLeg ? '#ffe7a0' : '#7dffb0') : '#ff8a96';
      const msg = ok
        ? (C.alreadyOwned ? Tf('¡{x} se une como ayudante!', e.name) : Tf('¡Has capturado a {x}!', e.name))
        : Tf('¡{x} se ha escapado!', e.name);
      let fs = 22;
      ctx.font = G.font(800, fs);
      while (fs > 14 && ctx.measureText(msg).width > sw - 36) {
        fs--;
        ctx.font = G.font(800, fs);
      }
      ctx.fillText(msg, cx, msgY);
      msgY += 22;
      if (ok && C.meta && G.AllyTraits && C.meta.allyRarity) {
        const rr = C.meta.allyRarity.r | 0;
        ctx.font = G.font(800, 14);
        ctx.fillStyle = RAR_COL[Math.min(rr, 3)];
        ctx.fillText(Tf('Ayudante {x}', T_(G.AllyTraits.rarityName(rr))), cx, msgY);
        msgY += 18;
      }
      if (ok && L.traitLeg) {
        ctx.font = G.font(800, 13);
        ctx.fillStyle = '#ffe7a0';
        ctx.fillText(T_('¡Vínculo legendario!'), cx, msgY);
        msgY += 18;
      }
      if (ok && C.alreadyOwned) {
        ctx.font = G.font(600, 12);
        ctx.fillStyle = '#8fa3c4';
        ctx.fillText(T_('Podrás comparar IVs al acabar'), cx, msgY);
        msgY += 16;
      }
      ctx.globalAlpha = 1;

      const label = ok ? T_('¡Vamos!') : T_('¡Qué pena!');
      ctx.font = G.font(800, 16);
      const btnW = Math.max(168, Math.ceil(ctx.measureText(label).width) + 48);
      const btnH = 42;
      const bx = cx - btnW / 2, by = msgY + 12;
      if (G.HUD && G.HUD.roundRect) G.HUD.roundRect(ctx, bx, by, btnW, btnH, 12);
      else { ctx.beginPath(); ctx.rect(bx, by, btnW, btnH); }
      ctx.fillStyle = ok ? '#1e6b45' : '#6b2430';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ok ? '#7dffb0' : '#ff8a96';
      ctx.stroke();
      ctx.fillStyle = '#e8fff0';
      ctx.fillText(label, cx, by + btnH / 2 + 1);
      if (C.t >= 0.22 && G.Touch) G.Touch.addButton(bx, by, btnW, btnH, confirmCapture, 10);
    }
    ctx.restore();
  }

  function startCapture(enemy) {
    if (!enemy || !enemy.capturable || cine || replaceQueue) return false;
    if (G.Game.state !== 'playing') return false;
    const pl = G.Game.player;
    if (!pl || pl.dead) return false;
    if (G.U.dist2(pl.x, pl.y, enemy.x, enemy.y) > (pl.r + enemy.r + 22) ** 2) return false;
    const dex0 = enemy.dex || (enemy.def && enemy.def.dex);
    const es = enemy.scale || 1;
    cine = {
      enemy,
      phase: 'throw',
      t: 0,          // tiempo de la fase actual (en 'result' sirve para el botón)
      T: 0,          // tiempo total de la cinemática
      dur: CT.THROW,
      success: Math.random() < Math.min(0.95, CAPTURE_CHANCE + ((G.Trainer.run && G.Trainer.run.allyCapture) || 0) + (G.Actives ? G.Actives.captureBonus() : 0)),
      failAt: cineFailShake(),
      shakesDone: 0,
      alreadyOwned: false,
      parts: G.CineKit.parts(),
      flags: {},
      slow: 0,
      shakeAmt: 0,
      S: CT.SPR * G.CineKit.fitScale(dex0, es) * es,
      bodyH: G.CineKit.bodyH(dex0, es) * CT.SPR * G.CineKit.fitScale(dex0, es)
    };
    if (enemy.anim) enemy.anim.dir = 0;
    enemy.captureHidden = true;
    G.Game.setCapture(true);
    G.Audio.sfx('ball');
    if (dex0 && G.Sprites) G.Sprites.preload(G.Evo ? G.Evo.family(dex0) : [dex0], 4000, false);
    return true;
  }

  function cineFailShake() {
    return Math.random() < 0.34 ? 1 : Math.random() < 0.5 ? 2 : 3;
  }

  function tickCine(dtRaw) {
    const C = cine;
    if (!C) return;
    const R = Math.random;
    // La espera del botón de resultado no se acelera: sólo la Pokébola.
    const spd = C.phase === 'result' ? 1 : (G.Trainer && G.Trainer.catchAnimMul ? G.Trainer.catchAnimMul() : 1);
    C.slow = Math.max(0, C.slow - dtRaw * spd);
    const dt = dtRaw * (C.slow > 0 ? 0.25 : 1) * spd;
    C.T += dt; C.t += dt;
    C.shakeAmt = Math.max(0, C.shakeAmt - dtRaw * 2 * spd);
    const e = C.enemy;
    if (e.anim) e.anim.update(dt);
    const F = C.flags;
    const T = C.T;

    if (C.phase === 'throw' && T >= CT.THROW) {
      C.phase = 'suck';
      C.t = 0;
      C.shakeAmt = 0.6;
      G.Audio.sfx('select');
      for (let i = 0; i < 30; i++) {
        const an = R() * 6.2832, sp = 100 + R() * 260;
        C.parts.add({ x: 0, y: 6, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, drag: 0.94, col: R() < 0.5 ? '#ffffff' : '#ffb0b0', size: 3 + (R() * 3 | 0), life: 0.6, shrink: true });
      }
    }
    if (C.phase === 'suck') {
      const u = G.CineKit.clamp((T - CT.THROW) / (CT.SUCK - CT.THROW), 0, 1);
      const n = Math.floor(120 * dt + R());
      const by = CT.GROUND - C.bodyH * (1 - u * 0.8);
      for (let i = 0; i < n; i++) {
        C.parts.add({ x: (R() - 0.5) * 70 * (1 - u), y: by + (R() - 0.5) * 70 * (1 - u), vx: 0, vy: 0, pull: 700, col: R() < 0.6 ? '#ff6a6a' : '#ffffff', size: 3 + (R() * 3 | 0), life: 0.7, shrink: true, drag: 0.97 });
      }
      if (T >= CT.SUCK) {
        C.phase = 'drop';
        C.t = 0;
        C.shakeAmt = 0.4;
        C.parts.add({ ring: true, x: 0, y: 6, life: 0.5, vx: 0, vy: 0, size: 0, col: '#ff6a6a' });
      }
    }
    if (C.phase === 'drop') {
      if (T >= CT.SUCK + (CT.DROP - CT.SUCK) * 0.5 && !F.d1) { F.d1 = 1; cineDust(C); C.shakeAmt = 0.35; G.Audio.sfx('ball'); }
      if (T >= CT.SUCK + (CT.DROP - CT.SUCK) * 0.78 && !F.d2) { F.d2 = 1; cineDust(C); }
      if (T >= CT.DROP) { C.phase = 'shake'; C.t = 0; }
    }
    if (C.phase === 'shake') {
      for (let i = 0; i < cineShakes(C); i++) {
        if (T >= CT.SH0 + i * CT.SHAKE + 0.35 && !F['s' + i]) {
          F['s' + i] = 1;
          C.shakesDone = i + 1;
          C.shakeAmt = 0.25;
          G.Audio.sfx('ball');
          C.parts.add({ ring: true, x: 0, y: CT.GROUND - CT.BALL_R, life: 0.35, vx: 0, vy: 0, size: 0, col: '#ffd0d0' });
        }
      }
      if (T >= cineResultAt(C)) {
        const dex = e.dex || (e.def && e.def.dex);
        const root = G.Evo ? G.Evo.rootOf(+dex) : +dex;
        C.alreadyOwned = !!(G.DB && G.DB.owns(root));
        C.phase = 'result';
        C.t = 0;
        C.slow = 0.55;
        C.shakeAmt = 1;
        const y = CT.GROUND - CT.BALL_R;
        if (C.success) {
          C.meta = metaFromEnemy(e);
          const allyLeg = C.meta.allyRarity && C.meta.allyRarity.r >= 3;
          const traitLeg = G.AllyTraits && G.AllyTraits.hasLegendaryTrait(C.meta.allyTraits);
          G.Audio.sfx('confirm');
          if (allyLeg || traitLeg) G.Audio.sfx('legend');
          const acc = cineAccent(C);
          for (let i = 0; i < 44; i++) {
            const an = R() * 6.2832, sp = 90 + R() * 260;
            C.parts.add({ x: 0, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 80, g: 160, drag: 0.96, col: R() < 0.5 ? acc : '#ffffff', size: 4 + (R() * 4 | 0), life: 1.2, star: true });
          }
        } else {
          G.Audio.sfx('error');
          for (let i = 0; i < 40; i++) {
            const an = R() * 6.2832, sp = 120 + R() * 320;
            C.parts.add({ x: 0, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, drag: 0.95, col: R() < 0.5 ? '#ff6a7a' : '#fff0f0', size: 3 + (R() * 4 | 0), life: 0.9, shrink: true });
          }
        }
      }
    }
    // Tras el éxito: partículas que suben (más cuanto más rara).
    if (C.phase === 'result' && C.success && C.t > 0.3 && C.t < 2.4) {
      const rr = C.meta && C.meta.allyRarity ? (C.meta.allyRarity.r | 0) : 0;
      if (R() < 0.4 + rr * 0.15) {
        const acc = cineAccent(C);
        C.parts.add({ x: (R() - 0.5) * 50, y: CT.GROUND - CT.BALL_R, vx: (R() - 0.5) * 20, vy: -60 - R() * 80, col: R() < 0.5 ? acc : '#ffffff', size: 3, life: 1.2, shrink: true, star: rr >= 2 });
      }
    }
    C.parts.update(dt, { x: 0, y: 6 });
  }

  function confirmCapture() {
    if (!cine || cine.phase !== 'result' || cine.t < 0.22) return;
    finishCapture(cine.success);
  }

  function metaFromEnemy(e) {
    const dex = e.dex || (e.def && e.def.dex);
    const root = G.Evo ? G.Evo.rootOf(+dex) : +dex;
    const iv = G.IVs ? G.IVs.roll() : null;
    const trait = G.Traits ? G.Traits.roll() : null;
    let traitDup = false;
    if (trait && G.DB.save) traitDup = !G.Traits.grant(G.DB.save, root, trait.id);
    const pl = G.Game && G.Game.player;
    const allyRarity = G.AllyTraits ? G.AllyTraits.rollAllyRarity() : { r: 0, nTraits: 1 };
    const allyTraits = G.AllyTraits
      ? G.AllyTraits.rollLoad(G.DEX_BY[dex], pl && pl.mon, allyRarity)
      : [];
    return {
      dex, root, iv, traitId: trait ? trait.id : null, traitDup,
      name: e.name, shiny: !!e.shiny, allyRarity, allyTraits
    };
  }

  function finishCapture(success) {
    const e = cine.enemy;
    const meta = success ? (cine.meta || metaFromEnemy(e)) : null;
    cine = null;
    e.capturable = false;
    e.dead = true;
    e.fade = 0.4;
    if (!success) {
      if (e.shiny && G.onShinyCaught) G.onShinyCaught(e);
      G.Game.setCapture(false);
      return;
    }
    applyMeta(meta);
    const preview = new G.RunAlly(meta.dex, {
      iv: meta.iv, traitId: meta.traitId, slotIndex: allies.length,
      allyRarity: meta.allyRarity, allyTraits: meta.allyTraits
    });
    replaceQueue = { meta, ally: preview };
    G.RunUI.showAllyPreview({
      ally: preview,
      meta,
      current: allies.slice(),
      onAccept: idx => resolvePreview(idx),
      onDecline: () => resolvePreview(-1)
    });
  }

  function markKept(meta) {
    if (!meta) return;
    for (let i = runCaught.length - 1; i >= 0; i--) {
      const c = runCaught[i];
      if (c.dex === meta.root && !c.kept) { c.kept = true; break; }
    }
  }

  function resolvePreview(idx) {
    const q = replaceQueue;
    replaceQueue = null;
    if (G.UI) G.UI.hide('scr-ally-preview');
    if (!q) { G.Game.setCapture(false); return; }
    if (idx < 0) { G.Game.setCapture(false); return; }
    const pl = G.Game && G.Game.player;
    if (allies.length >= MAX) {
      if (idx >= allies.length) { G.Game.setCapture(false); return; }
      const old = allies[idx];
      if (old && pl && G.AllyTraits) G.AllyTraits.apply(pl, old.allyTraits, -1);
      allies.splice(idx, 1);
    }
    markKept(q.meta);
    spawnReady(q.ally);
    if (pl && G.AllyTraits) G.AllyTraits.refreshLearn(pl);
    allies.forEach((a, i) => { a.slotIndex = i; });
    G.Game.setCapture(false);
  }

  function resolveReplace(idx) { resolvePreview(idx); }

  function applyMeta(meta) {
    const root = meta.root;
    const extra = {
      allyRarity: meta.allyRarity || null,
      allyTraits: meta.allyTraits || [],
      kept: false
    };
    if (meta.shiny && G.onShinyCaught) {
      G.onShinyCaught({ dex: meta.dex, name: meta.name || (G.DEX_BY[meta.dex] || {}).name || '' });
    }
    const isNew = !G.DB.owns(root);
    if (isNew) {
      G.DB.grant(root, 'ally');
      if (meta.iv && G.IVs) G.IVs.set(root, meta.iv);
      G.DB.commit(true);
      runCaught.push(Object.assign({ dex: root, iv: meta.iv, traitId: meta.traitId, isNewMon: true, isNew: true }, extra));
    } else {
      pending.push({ dex: root, iv: meta.iv, traitId: meta.traitId, traitDup: meta.traitDup, isNewMon: false, name: meta.name });
      runCaught.push(Object.assign({ dex: root, iv: meta.iv, traitId: meta.traitId, isNewMon: false, isNew: false }, extra));
    }
  }

  function spawnReady(a) {
    const pl = G.Game.player;
    a.slotIndex = allies.length;
    if (pl) { a.x = pl.x; a.y = pl.y + 20; lastPX = pl.x; lastPY = pl.y; }
    allies.push(a);
    if (pl && G.AllyTraits) {
      G.AllyTraits.apply(pl, a.allyTraits, +1);
      G.AllyTraits.refreshLearn(pl);
    }
    G.FX.ring(a.x, a.y, 6, 80, '#7dffb0', 0.55, 4);
  }

  function spawnAlly(meta, spawnDex) {
    const dex = +(spawnDex != null ? spawnDex : meta.dex);
    spawnReady(new G.RunAlly(dex, {
      iv: meta.iv, traitId: meta.traitId, slotIndex: allies.length,
      allyRarity: meta.allyRarity, allyTraits: meta.allyTraits
    }));
  }

  function placeWith(pl) {
    if (!pl) return;
    for (const a of allies) a.teleportTo(pl);
    lastPX = pl.x; lastPY = pl.y;
  }

  function onPlayerXp(amount) {
    if (!amount || !allies.length) return;
    const pl = G.Game && G.Game.player;
    for (const a of allies) {
      const share = pl && a.level < pl.level ? amount * 3 : amount;
      a.gainXp(share);
    }
  }

  function levelRandomSkill(a) {
    const opts = [];
    for (const m of a.moves) {
      const txt = G.Moves.nextUpText(m);
      if (txt) opts.push(m);
    }
    if (!opts.length) return;
    G.Moves.levelUp(G.U.pick(opts));
    a.rebuildLoad();
    G.FX.dmgText(a.x, a.y - a.bodyH - 8, '↑', '#ffd23f', true);
  }

  function drawables() { return allies.slice(); }

  function pendingCaptures() { return pending.slice(); }
  function caughtSummary() { return runCaught.slice(); }

  function stunnedList() {
    const out = [];
    for (const e of G.EnemyMgr.all()) {
      if (!e.capturable || e.remote) continue;
      out.push({ name: e.name, left: Math.max(0, STUN_TIMEOUT - (e.capturableT || 0)) });
    }
    out.sort((a, b) => a.left - b.left || a.name.localeCompare(b.name));
    return out;
  }

  function flushPending() { pending = []; }

  /** Captura de legendario en grieta (misma cola de IVs que ayudantes). */
  function registerCapture(meta) { applyMeta(meta); }

  return {
    reset, tryStun, release, update, combatTick, registerTouchButtons,
    drawPrompt, drawCine, startCapture, confirmCapture, nearestCapturable,
    onPlayerXp, levelRandomSkill, placeWith, drawables, pendingCaptures, caughtSummary,
    stunnedList, STUN_TIMEOUT, flushPending, registerCapture,
    get allies() { return allies; },
    get busy() { return !!(cine || replaceQueue); },
    get inCine() { return !!cine; },
    get inPreview() { return !!replaceQueue; },
    set DEBUG(v) { DEBUG_STUN = v; },
    debugStunNext(n = 1) { forceStun = n; }
  };
})();
