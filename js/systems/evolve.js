/* ============ evolve.js — evolución del compañero en la run ============
 * Al llegar al nivel (15/40 o 20) se para el juego, a veces se elige el
 * ramal, y corre una animación corta (~2,8 s) al estilo de los juegos de
 * Mundo Misterioso: destello, strobe y el sprite nuevo.
 */
G.Evolve = (() => {
  const T_STROBE = 0.38, T_LOCK = 1.55, T_END = 2.85;
  let busy = false, mode = null, ct = 0;
  let pl = null, fromDex = 0, toDex = 0, fromName = '', toName = '';
  let oldAnim = null, newAnim = null, onDone = null, dir = 0;

  function start(player, done) {
    if (busy) { if (done) done(); return; }
    const e = G.Evo.pending(player);
    if (!e) { if (done) done(); return; }
    pl = player;
    onDone = done;
    busy = true;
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
    oldAnim.dir = newAnim.dir = dir;
    oldAnim.loop('Idle');
    oldAnim.play('Charge', { speed: 0.85 });
    G.Audio.sfx('evolve');
  }

  function showingNew() {
    if (ct >= T_LOCK) return true;
    if (ct < T_STROBE) return false;
    return Math.floor((ct - T_STROBE) / 0.075) % 2 === 1;
  }

  function tick(dt) {
    if (!busy || mode !== 'cine') return;
    const prev = ct;
    ct += dt;
    oldAnim && oldAnim.update(dt);
    newAnim && newAnim.update(dt);
    if (pl && pl.anim) {
      pl.anim.dir = dir;
      pl.anim = showingNew() ? newAnim : oldAnim;
    }
    if (prev < T_LOCK && ct >= T_LOCK) {
      newAnim.play('Attack', { speed: 0.9 });
      G.Game.flash('#fff8dc', 0.45);
      G.Camera.kick(0.7);
      const col = G.U.TYPE_COLOR[(G.DEX_BY[toDex] || pl.mon).types[0]] || '#ffd23f';
      G.FX.ring(pl.x, pl.y, 10, 160, col, 0.7, 7);
      G.FX.ring(pl.x, pl.y, 18, 240, '#fff8dc', 0.5, 5);
      G.FX.burst(pl.x, pl.y - pl.bodyH * 0.5, col, 48, 280);
      G.FX.burst(pl.x, pl.y - pl.bodyH * 0.4, '#ffffff', 22, 200);
      G.Audio.sfx('legend');
    }
    if (ct >= T_END) finish();
  }

  function finish() {
    const at = G.Evo.of(fromDex).at;
    pl.evoDone = pl.evoDone || {};
    if (at) pl.evoDone[at] = 1;
    pl.evolveTo(toDex);
    if (G.DB.save) {
      if (pl.shinyWanted) G.DB.grantShiny(toDex, 'evo');
      else G.DB.grant(toDex, 'evo');
      G.DB.commit(true);
    }
    for (const d of G.Evo.nextOf(toDex)) {
      const form = pl.remote ? '' : ((G.Skins && G.Skins.forRun(d, pl.skin)) || '');
      G.Sprites.preload([d], 4000, pl.shiny, null, form || undefined);
    }
    if (pl === G.Game.player) {
      if (G.Coop.active) G.Coop.partnerEvo(toDex);
      if (G.Social.setPlayDex) G.Social.setPlayDex(toDex);
    }
    G.Spawner.say('¡' + fromName + ' evolucionó a ' + toName + '!', 3.4, true);
    G.UI.toast('¡' + fromName + ' evolucionó a ' + toName + '!', 3200);
    if (G.Coop.active) G.Coop.holdEnd();
    busy = false; mode = null; ct = 0;
    oldAnim = newAnim = pl = null;
    const cb = onDone; onDone = null;
    if (cb) cb();
  }

  function drawOverlay(ctx, w, h) {
    if (!busy || mode !== 'cine') return;
    ctx.save();
    const a = Math.min(0.72, ct * 1.4) * (ct > T_END - 0.35 ? (T_END - ct) / 0.35 : 1);
    ctx.fillStyle = `rgba(8,6,18,${a.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    if (ct > 0.15) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe14d';
      ctx.font = G.font(800, 28);
      ctx.globalAlpha = Math.min(1, (ct - 0.15) * 3);
      ctx.fillText('¡Evolución!', w / 2, h * 0.18);
      if (ct > T_LOCK) {
        ctx.fillStyle = '#eaf2ff';
        ctx.font = G.font(700, 18);
        ctx.globalAlpha = Math.min(1, (ct - T_LOCK) * 3);
        ctx.fillText(fromName + ' → ' + toName, w / 2, h * 0.18 + 32);
      }
    }
    ctx.restore();
  }

  return {
    start, tick, drawOverlay,
    get busy() { return busy; },
    get cinematic() { return busy && mode === 'cine'; }
  };
})();
