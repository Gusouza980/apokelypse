/* ============ run-allies.js — captura y ayudantes en la run (solo) ============
 * 0,05 % de quedar aturdido al matar; captura con C / toque; hasta 2 ayudantes.
 */
G.RunAllies = (() => {
  const STUN_CHANCE = 0.0005;
  const CAPTURE_CHANCE = 0.2;
  const STUN_TIMEOUT = 55;
  const MAX = 2;
  /** QA: poner a 1 para forzar aturdimiento en cada muerte elegible. */
  let DEBUG_STUN = 0;

  let allies = [];
  let pending = [];       // repetidos: IV a conservar al final
  let runCaught = [];     // resumen fin de run
  let near = null;        // enemigo capturable cerca
  let touchBtn = null;
  let cine = null;        // cinemática pokebola
  let replaceQueue = null; // { meta, enemy } esperando sustitución

  function reset() {
    allies = [];
    pending = [];
    runCaught = [];
    near = null;
    touchBtn = null;
    cine = null;
    replaceQueue = null;
  }

  function eligible(e) {
    if (G.Coop && G.Coop.active) return false;
    if (!e || e.remote || e.golden || e.judge) return false;
    if (e.behavior === 'thief') return false;
    const dex = e.dex || (e.def && e.def.dex);
    if (!dex || !G.DEX_BY[dex] || !G.SPRITE_META[dex]) return false;
    return true;
  }

  function tryStun(e) {
    if (!eligible(e)) return false;
    if (DEBUG_STUN !== 1 && Math.random() >= STUN_CHANCE) return false;
    e.capturable = true;
    e.capturableT = 0;
    e.burn = 0;
    e.poison = 0;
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
    for (const e of G.EnemyMgr.all()) if (e.capturable) tickCapturable(e, dt);
    near = nearestCapturable(pl);
    touchBtn = null;
    if (near && pl && !pl.dead && G.Game.state === 'playing') {
      const sx = near.x;
      const sy = near.y - near.bodyH - 28;
      touchBtn = { worldX: sx, worldY: sy, enemy: near };
    }
    for (const a of allies) {
      a.follow(pl, dt);
      a.target = pl.target;
      a.aim = pl.aim;
    }
  }

  function combatTick(dt, time) {
    for (const a of allies) G.Combat.tick(dt, a, time);
  }

  function registerTouchButtons(w, h) {
    if (!touchBtn || !G.Touch || !G.Camera || !w) return;
    const cam = G.Camera;
    const sx = (touchBtn.worldX - (cam.left() - cam._sx)) * cam.scale;
    const sy = (touchBtn.worldY - (cam.top() - cam._sy)) * cam.scale;
    const pad = 36;
    G.Touch.addButton(sx - pad, sy - pad, pad * 2, pad * 2, () => startCapture(touchBtn.enemy), 10);
  }

  function drawPrompt(ctx, cam) {
    if (!near || cine || !G.Camera) return;
    const x = near.x;
    const y = near.y - near.bodyH - 32;
    if (!cam.sees(x, y, 40)) return;
    ctx.save();
    ctx.translate(x, y);
    const bob = Math.sin(performance.now() / 220) * 3;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(8,12,24,0.75)';
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    const w = 52, h = 28;
    const rx = -w / 2, ry = -h / 2;
    ctx.beginPath();
    ctx.moveTo(rx + 8, ry);
    ctx.arcTo(rx + w, ry, rx + w, ry + h, 8);
    ctx.arcTo(rx + w, ry + h, rx, ry + h, 8);
    ctx.arcTo(rx, ry + h, rx, ry, 8);
    ctx.arcTo(rx, ry, rx + w, ry, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 14px Pixelify, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8fff0';
    ctx.fillText('C', 0, 5);
    ctx.restore();
  }

  function drawCine(ctx) {
    if (!cine || cine.phase === 'done') return;
    const e = cine.enemy;
    if (!e) return;
    const bx = cine.ballX != null ? cine.ballX : e.x;
    const by = cine.ballY != null ? cine.ballY : e.y - e.bodyH * 0.4;
    ctx.save();
    ctx.translate(bx, by);
    if (cine.phase === 'shake') {
      const wobble = Math.sin(cine.shakeT * 28) * (8 - cine.shakeN * 1.5);
      ctx.rotate(wobble * 0.08);
    }
    if (G.Icons && G.Icons.draw) G.Icons.draw(ctx, 'ball', 0, 0, 22);
    else {
      ctx.fillStyle = '#ff4d4d';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, 6.2832);
      ctx.fill();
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
      dur: 0.35,
      fromX: pl.x,
      fromY: pl.y - pl.bodyH * 0.5,
      ballX: pl.x,
      ballY: pl.y - pl.bodyH * 0.5,
      success: Math.random() < CAPTURE_CHANCE,
      failAt: cineFailShake(),
      shakeN: 0,
      shakeT: 0,
      shakesDone: 0
    };
    G.Game.setCapture(true);
    G.Audio.sfx('ball');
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
    const tx = e.x;
    const ty = e.y - e.bodyH * 0.45;
    if (C.phase === 'throw') {
      const u = Math.min(1, C.t / C.dur);
      C.ballX = G.U.lerp(C.fromX, tx, u);
      C.ballY = G.U.lerp(C.fromY, ty, u - u * u * 0.35);
      if (u >= 1) {
        C.phase = 'absorb';
        C.t = 0;
        C.dur = 0.25;
        G.FX.burst(tx, ty, '#ffffff', 12, 120);
        G.Audio.sfx('hit');
      }
      return;
    }
    if (C.phase === 'absorb') {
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
        G.Camera.kick(0.12);
        const failNow = !C.success && C.shakesDone >= C.failAt;
        const winNow = C.success && C.shakesDone >= 3;
        if (failNow || winNow) {
          C.phase = 'result';
          C.t = 0;
          C.dur = 0.9;
          if (winNow) {
            G.FX.burst(tx, ty, '#5fe08a', 24, 200);
            G.FX.ring(tx, ty, 8, 90, '#7dffb0', 0.6, 5);
            G.Audio.sfx('confirm');
          } else {
            G.FX.burst(tx, ty, '#ff5f6d', 20, 180);
            G.Audio.sfx('error');
          }
        }
      }
      return;
    }
    if (C.phase === 'result') {
      if (C.t >= C.dur) finishCapture(C.success);
    }
  }

  function metaFromEnemy(e) {
    const dex = e.dex || (e.def && e.def.dex);
    const root = G.Evo ? G.Evo.rootOf(+dex) : +dex;
    const iv = G.IVs ? G.IVs.roll() : null;
    const trait = G.Traits ? G.Traits.roll() : null;
    let traitDup = false;
    if (trait && G.DB.save) traitDup = !G.Traits.grant(G.DB.save, root, trait.id);
    return { dex, root, iv, traitId: trait ? trait.id : null, traitDup, name: e.name, shiny: !!e.shiny };
  }

  function finishCapture(success) {
    const e = cine.enemy;
    const meta = metaFromEnemy(e);
    cine = null;
    G.Game.setCapture(false);
    e.capturable = false;
    e.dead = true;
    e.fade = 0.4;
    if (!success) {
      if (e.shiny && G.onShinyCaught) G.onShinyCaught(e);
      G.Spawner.say('¡' + meta.name + ' se ha escapado!', 2.6, true);
      return;
    }
    G.Audio.sfx('legend');
    applyMeta(meta);
    if (allies.length >= MAX) {
      replaceQueue = { meta, spawnDex: meta.dex };
      G.RunUI.showAllyReplace(allies, idx => {
        if (idx >= 0 && idx < allies.length) allies.splice(idx, 1);
        spawnAlly(replaceQueue.meta, replaceQueue.spawnDex);
        allies.forEach((a, i) => { a.slotIndex = i; });
        replaceQueue = null;
      });
      return;
    }
    spawnAlly(meta, meta.dex);
  }

  function applyMeta(meta) {
    const root = meta.root;
    const isNew = !G.DB.owns(root);
    if (isNew) {
      G.DB.grant(root, 'ally');
      if (meta.iv && G.IVs) G.IVs.set(root, meta.iv);
      G.DB.commit(true);
      runCaught.push({ dex: root, iv: meta.iv, traitId: meta.traitId, isNewMon: true, isNew: true });
      G.Spawner.say('¡Has capturado a ' + meta.name + '!', 3.2, true);
    } else {
      pending.push({ dex: root, iv: meta.iv, traitId: meta.traitId, traitDup: meta.traitDup, isNewMon: false, name: meta.name });
      runCaught.push({ dex: root, iv: meta.iv, traitId: meta.traitId, isNewMon: false, isNew: false });
      G.Spawner.say('¡' + meta.name + ' se une como ayudante! (repetido: podrás comparar IVs al acabar)', 3.6, true);
    }
  }

  function spawnAlly(meta, spawnDex) {
    const slotIndex = allies.length;
    const a = new G.RunAlly(spawnDex, { iv: meta.iv, traitId: meta.traitId, slotIndex });
    const pl = G.Game.player;
    if (pl) { a.x = pl.x; a.y = pl.y + 20; }
    allies.push(a);
    G.FX.ring(a.x, a.y, 6, 80, '#7dffb0', 0.55, 4);
  }

  function onPlayerXp(amount) {
    if (!amount || !allies.length) return;
    const share = amount * 0.4;
    for (const a of allies) a.gainXp(share);
  }

  function levelRandomSkill(a) {
    const opts = [];
    for (const m of a.moves) {
      const txt = G.Moves.nextUpText(m);
      if (txt) opts.push({ kind: 'move', m });
    }
    for (const s of G.LevelUp.STATS) {
      if (s.id === 'heal') continue;
      const n = a.statLoad[s.id] || 0;
      if (n > 0 && (!s.max || n < s.max)) opts.push({ kind: 'stat', s });
      else if (n === 0 && Object.keys(a.statLoad).length < a.maxStat) opts.push({ kind: 'stat', s });
    }
    if (!opts.length) return;
    const pick = G.U.pick(opts);
    if (pick.kind === 'move') G.Moves.levelUp(pick.m);
    else a.takeStat(pick.s);
    a.rebuildLoad();
    G.FX.dmgText(a.x, a.y - a.bodyH - 8, '↑', '#ffd23f', true);
  }

  function drawables() { return allies.slice(); }

  function pendingCaptures() { return pending.slice(); }
  function caughtSummary() { return runCaught.slice(); }

  function flushPending() { pending = []; }

  return {
    reset, tryStun, release, update, combatTick, registerTouchButtons,
    drawPrompt, drawCine, startCapture, nearestCapturable,
    onPlayerXp, levelRandomSkill, drawables, pendingCaptures, caughtSummary, flushPending,
    get allies() { return allies; },
    get busy() { return !!(cine || replaceQueue); },
    set DEBUG(v) { DEBUG_STUN = v; }
  };
})();
