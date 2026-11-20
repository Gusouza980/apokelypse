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
    if (!e || e.remote || e.golden || e.judge || e.legend || e.champ) return false;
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
  function Tf(s, ...vals) { return G.I18n && G.I18n.f ? G.I18n.f(s, ...vals) : s.replace(/\{x\}/g, () => vals.shift()); }

  function drawCine(ctx, sw, sh) {
    if (!cine || cine.phase === 'done') return;
    const C = cine;
    const e = C.enemy;
    if (!e) return;
    let fade = 0.78;
    if (C.phase === 'throw') fade = Math.min(0.78, (C.t / C.dur) * 0.78);
    ctx.save();
    ctx.fillStyle = `rgba(4,8,18,${fade.toFixed(3)})`;
    ctx.fillRect(0, 0, sw, sh);

    const cx = sw / 2, cy = sh * 0.4;
    const size = Math.max(72, Math.min(120, Math.floor(Math.min(sw, sh) * 0.2)));
    ctx.save();
    ctx.translate(cx, cy);
    if (C.phase === 'throw') {
      const u = Math.min(1, C.t / C.dur);
      const k = 0.4 + u * 0.6;
      ctx.translate(0, (1 - u) * 36);
      ctx.scale(k, k);
    }
    if (C.phase === 'shake') {
      const wobble = Math.sin(C.shakeT * 28) * (12 - C.shakesDone * 2);
      ctx.rotate(wobble * 0.09);
    }
    const allyLeg = !!(C.success && C.meta && C.meta.allyRarity && C.meta.allyRarity.r >= 3);
    const traitLeg = !!(C.success && C.meta && G.AllyTraits && G.AllyTraits.hasLegendaryTrait(C.meta.allyTraits));
    if (C.phase === 'result' && C.success && allyLeg) {
      const rot = performance.now() / 900;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const a = rot + i * 0.6283;
        const len = 34 + (i % 3) * 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (size * 0.55), Math.sin(a) * (size * 0.55));
        ctx.lineTo(Math.cos(a) * (size * 0.55 + len), Math.sin(a) * (size * 0.55 + len));
        ctx.stroke();
      }
      ctx.restore();
    }
    if (C.phase === 'result' && C.success) {
      ctx.shadowColor = allyLeg || traitLeg ? '#ffd76a' : '#7dffb0';
      ctx.shadowBlur = 18 + Math.sin(C.t * 6) * 6;
    }
    if (G.Icons && G.Icons.draw) G.Icons.draw(ctx, 'ball', -size / 2, -size / 2, size);
    else {
      ctx.fillStyle = '#ff4d4d';
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();

    if (C.phase === 'result') {
      const ok = !!C.success;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let msgY = cy + size / 2 + 28;
      ctx.fillStyle = ok ? (allyLeg || traitLeg ? '#ffe7a0' : '#7dffb0') : '#ff8a96';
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
        const seal = Tf('Ayudante {x}', T(G.AllyTraits.rarityName(rr)));
        const cols = ['#9fb1c9', '#5fe08a', '#4fb4ff', '#ffcb3d'];
        ctx.font = G.font(800, 14);
        ctx.fillStyle = cols[Math.min(rr, 3)];
        ctx.fillText(seal, cx, msgY);
        msgY += 18;
      }
      if (ok && traitLeg) {
        ctx.font = G.font(800, 13);
        ctx.fillStyle = '#ffe7a0';
        ctx.fillText(T('¡Vínculo legendario!'), cx, msgY);
        msgY += 18;
      }
      if (ok && C.alreadyOwned) {
        ctx.font = G.font(600, 12);
        ctx.fillStyle = '#8fa3c4';
        ctx.fillText(T('Podrás comparar IVs al acabar'), cx, msgY);
        msgY += 16;
      }

      const label = ok ? T('¡Vamos!') : T('¡Qué pena!');
      ctx.font = G.font(800, 16);
      const btnW = Math.max(168, Math.ceil(ctx.measureText(label).width) + 48);
      const btnH = 42;
      const bx = cx - btnW / 2, by = Math.max(cy + size / 2 + 70, msgY + 10);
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
    cine = {
      enemy,
      phase: 'throw',
      t: 0,
      dur: 0.4,
      success: Math.random() < Math.min(0.95, CAPTURE_CHANCE + ((G.Trainer.run && G.Trainer.run.allyCapture) || 0) + (G.Actives ? G.Actives.captureBonus() : 0)),
      failAt: cineFailShake(),
      shakeN: 0,
      shakeT: 0,
      shakesDone: 0,
      alreadyOwned: false
    };
    enemy.captureHidden = true;
    G.Game.setCapture(true);
    G.Audio.sfx('ball');
    const dex = enemy.dex || (enemy.def && enemy.def.dex);
    if (dex && G.Sprites) G.Sprites.preload(G.Evo ? G.Evo.family(dex) : [dex], 4000, false);
    return true;
  }

  function cineFailShake() {
    return Math.random() < 0.34 ? 1 : Math.random() < 0.5 ? 2 : 3;
  }

  function tickCine(dt) {
    const C = cine;
    if (!C) return;
    C.t += dt;
    const e = C.enemy;
    if (C.phase === 'throw') {
      if (C.t >= C.dur) {
        C.phase = 'shake';
        C.t = 0;
        C.shakeT = 0;
        C.shakesDone = 0;
        G.Audio.sfx('select');
      }
      return;
    }
    if (C.phase === 'shake') {
      C.shakeT += dt;
      if (C.shakeT >= 0.55) {
        C.shakeT = 0;
        C.shakesDone++;
        G.Audio.sfx('ball');
        const failNow = !C.success && C.shakesDone >= C.failAt;
        const winNow = C.success && C.shakesDone >= 3;
        if (failNow || winNow) {
          const dex = e.dex || (e.def && e.def.dex);
          const root = G.Evo ? G.Evo.rootOf(+dex) : +dex;
          C.alreadyOwned = !!(G.DB && G.DB.owns(root));
          C.phase = 'result';
          C.t = 0;
          if (winNow) {
            C.meta = metaFromEnemy(e);
            const allyLeg = C.meta.allyRarity && C.meta.allyRarity.r >= 3;
            const traitLeg = G.AllyTraits && G.AllyTraits.hasLegendaryTrait(C.meta.allyTraits);
            G.Audio.sfx('confirm');
            if (allyLeg || traitLeg) G.Audio.sfx('legend');
          } else G.Audio.sfx('error');
        }
      }
      return;
    }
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
