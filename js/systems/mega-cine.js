/* ============ mega-cine.js — cinemática de megaevolución ============
 * Timeline T e VFX copiados de tools/mega-evo-preview.html.
 * Não troca o dex: liga pl.form = 'mega' e o sprite em assets/pokemon/{dex}/mega/.
 */
G.MegaCine = (() => {
  const T = {
    DIM: 0.00,
    ENERGY: 0.45,
    CLOSED: 1.60,
    CRACK: 4.20,
    BURST: 6.00,
    TITLE: 6.50,
    END: 8.40
  };
  const COL = {
    fire: '#f08030', core: '#fff4d8', crack: '#ffffff', crackHot: '#ff9a3a',
    dustA: '#c4a574', dustB: '#8a6a3b', rock: '#3a3228', rockHi: '#5a4c3a'
  };
  const CRACK_SEED = [0.12, 0.98, 1.85, 2.70, 3.55, 4.40, 5.50];
  const ZOOM = 1.32;

  let busy = false, ct = 0, pl = null, fromName = '', toName = '';
  let dust = [], rocks = [], streaks = [], shards = [];
  let burstDone = false;

  function circleR() { return 72; }

  function resetFx() {
    dust = []; rocks = []; streaks = []; shards = [];
    for (let i = 0; i < 50; i++) {
      dust.push({
        a: Math.random() * 6.2832, r: 40 + Math.random() * 90,
        s: 0.6 + Math.random() * 1.4, col: i % 2 ? COL.dustA : COL.dustB,
        sz: 1.5 + Math.random() * 2.5
      });
    }
    for (let i = 0; i < 10; i++) {
      const pts = [];
      for (let k = 0; k < 5; k++) pts.push((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
      rocks.push({
        a: i / 10 * 6.2832 + 0.2, r: 55 + (i % 4) * 18,
        rot: Math.random() * 6, spin: (Math.random() - 0.5) * 2.4, pts
      });
    }
    for (let i = 0; i < 16; i++) {
      streaks.push({
        y: -90 + Math.random() * 160, x: -220 + Math.random() * 80,
        w: 40 + Math.random() * 90, spd: 180 + Math.random() * 220,
        a: 0.12 + Math.random() * 0.22
      });
    }
  }

  function spawnShards() {
    shards = [];
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 6.2832 + 0.1;
      shards.push({ a, v: 220 + (i % 5) * 40, life: 0.55 + (i % 3) * 0.08 });
    }
  }

  function zoomAt(t) {
    if (t < T.ENERGY) return 1 + (ZOOM - 1) * G.U.clamp(t / T.ENERGY, 0, 1);
    if (t < T.END - 0.5) return ZOOM;
    return 1 + (ZOOM - 1) * G.U.clamp((T.END - t) / 0.5, 0, 1);
  }

  function applyZoom() {
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(zoomAt(ct));
  }

  function clearZoom() {
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
  }

  function applyMega() {
    if (!pl || burstDone) return;
    burstDone = true;
    pl.form = 'mega';
    const dir = pl.anim ? pl.anim.dir : 0;
    const md = pl.megaStone ? pl.megaStone.dex : pl.dex;
    const vs = G.Sprites.packDrawScale(md, 'mega');
    pl.anim = new G.Sprites.Animator(md, vs, pl.shiny, 'mega');
    pl.anim.dir = dir;
    pl.anim.play('Attack', { speed: 0.9 });
    if (pl.refreshMega) pl.refreshMega();
    if (G.Mega && G.Mega.applyTypes) G.Mega.applyTypes(pl);
    G.Game.flash('#fff8dc', 0.35);
    G.Camera.kick(1.4);
    G.Audio.sfx('legend');
  }

  function start(player) {
    if (busy || !player) return;
    pl = player;
    fromName = player.mon.name;
    toName = G.Mega.formName(player.megaStone ? player.megaStone.dex : player.dex);
    busy = true;
    ct = 0;
    burstDone = false;
    resetFx();
    applyZoom();
    const md = player.megaStone ? player.megaStone.dex : player.dex;
    G.Sprites.preload([md], 5000, player.shiny, G.Sprites.ANIMS, 'mega');
    G.Audio.sfx('evolve');
  }

  function skip() {
    if (!busy || ct < 0.4 || ct >= T.TITLE) return;
    if (ct < T.BURST) applyMega();
    ct = T.TITLE;
    applyZoom();
  }

  function tick(dt) {
    if (!busy) return;
    const prev = ct;
    ct += dt;
    if (pl && pl.anim) pl.anim.update(dt);
    applyZoom();
    if (ct >= T.ENERGY && prev < T.ENERGY) G.Camera.kick(0.25);
    if (ct >= T.CRACK && prev < T.CRACK) G.Camera.kick(0.4);
    if (ct >= T.CRACK && ct < T.BURST) G.Camera.kick(0.035);
    if (ct >= T.BURST && prev < T.BURST) applyMega();
    const speed = 1 + G.U.clamp((ct - T.ENERGY) / 4, 0, 2.2);
    const debris = 1.2 + G.U.clamp((ct - T.ENERGY) / 3.2, 0, 2.8);
    if (ct >= T.ENERGY && ct < T.BURST) {
      for (const st of streaks) {
        st.x += st.spd * speed * dt;
        if (st.x > 260) st.x = -260;
      }
      for (const d of dust) d.a += d.s * debris * dt;
      for (const rk of rocks) {
        rk.a += 0.55 * debris * dt;
        rk.rot += rk.spin * dt;
      }
    }
    if (ct >= T.BURST && prev < T.BURST) spawnShards();
    if (ct >= T.END) finish();
  }

  function finish() {
    if (!busy) return;
    const a = fromName, b = toName;
    busy = false; ct = 0; pl = null; burstDone = false;
    clearZoom();
    G.Spawner.say(G.I18n.f('¡{x} megaevolucionó a {y}!', a, b), 3.4, true);
    G.UI.toast(G.I18n.f('¡{x} megaevolucionó a {y}!', a, b), 3200);
  }

  function origin() {
    return { x: pl.x, y: pl.y - (pl.bodyH || 20) * 0.45 };
  }

  function draw(ctx) {
    if (!busy || !pl) return;
    const { x, y } = origin();
    ctx.save();

    if (ct >= T.ENERGY && ct < T.BURST) {
      ctx.save();
      for (const st of streaks) {
        ctx.globalAlpha = st.a;
        ctx.strokeStyle = 'rgba(220,230,255,0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + st.x, y + st.y);
        ctx.lineTo(x + st.x + st.w, y + st.y - 4);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      for (const d of dust) {
        const dx = x + Math.cos(d.a) * d.r;
        const dy = y + Math.sin(d.a) * d.r * 0.62;
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = d.col;
        ctx.fillRect(dx - d.sz / 2, dy - d.sz / 2, d.sz, d.sz);
      }
      for (const rk of rocks) {
        const dx = x + Math.cos(rk.a) * rk.r;
        const dy = y + Math.sin(rk.a) * rk.r * 0.58;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(rk.rot);
        ctx.fillStyle = COL.rock;
        ctx.beginPath();
        ctx.moveTo(rk.pts[0], rk.pts[1]);
        for (let i = 2; i < rk.pts.length; i += 2) ctx.lineTo(rk.pts[i], rk.pts[i + 1]);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = COL.rockHi;
        ctx.fillRect(-2, -2, 3, 3);
        ctx.restore();
      }
      ctx.restore();

      const u = G.U.clamp((ct - T.ENERGY) / (T.CLOSED - T.ENERGY), 0, 1);
      const r = circleR();
      const spin = ct * 2.4;
      ctx.lineWidth = 5;
      ctx.strokeStyle = COL.fire;
      ctx.beginPath();
      ctx.arc(x, y, r, spin, spin + Math.PI * 1.15 * Math.max(0.15, u));
      ctx.stroke();
      ctx.strokeStyle = COL.core;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r - 6, -spin * 1.3, -spin * 1.3 + Math.PI * 1.1 * Math.max(0.15, u));
      ctx.stroke();
      if (u >= 1) {
        const g = ctx.createRadialGradient(x, y, 8, x, y, r);
        g.addColorStop(0, 'rgba(255,244,216,0.95)');
        g.addColorStop(0.45, 'rgba(240,128,48,0.92)');
        g.addColorStop(1, 'rgba(90,30,8,0.98)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,160,0.85)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    if (ct >= T.CRACK && ct < T.BURST) {
      const p = G.U.clamp((ct - T.CRACK) / (T.BURST - T.CRACK), 0, 1);
      const r = circleR();
      ctx.lineWidth = 2;
      for (let i = 0; i < CRACK_SEED.length; i++) {
        const a = CRACK_SEED[i];
        const len = r * p;
        ctx.strokeStyle = p > 0.55 ? COL.crackHot : COL.crack;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4);
        ctx.lineTo(
          x + Math.cos(a) * len * 0.45 + Math.cos(a + 0.4) * 6,
          y + Math.sin(a) * len * 0.45 + Math.sin(a + 0.4) * 6
        );
        ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        ctx.stroke();
      }
    }

    if (ct >= T.BURST) {
      const age = ct - T.BURST;
      if (age < 0.7) {
        for (const sh of shards) {
          const u = age / sh.life;
          if (u >= 1) continue;
          const dist = sh.v * age;
          ctx.globalAlpha = 1 - u;
          ctx.strokeStyle = COL.core;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(sh.a) * (dist - 14), y + Math.sin(sh.a) * (dist - 14) * 0.7);
          ctx.lineTo(x + Math.cos(sh.a) * dist, y + Math.sin(sh.a) * dist * 0.7);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  function drawOverlay(ctx, w, h) {
    if (!busy) return;
    const fadeIn = G.U.clamp(ct / 0.35, 0, 1);
    const fadeOut = ct > T.END - 0.4 ? G.U.clamp((T.END - ct) / 0.4, 0, 1) : 1;
    const a = fadeIn * fadeOut;
    const box = Math.round(h * 0.08);
    ctx.save();
    ctx.fillStyle = `rgba(4,6,12,${(a * 0.92).toFixed(3)})`;
    ctx.fillRect(0, 0, w, box);
    ctx.fillRect(0, h - box, w, box);
    if (ct >= T.TITLE) {
      const ta = G.U.clamp((ct - T.TITLE) / 0.25, 0, 1);
      ctx.globalAlpha = ta;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe14d';
      ctx.font = G.font(800, 28);
      ctx.fillText(G.T('¡Megaevolución!'), w / 2, h * 0.16);
      ctx.fillStyle = '#eaf2ff';
      ctx.font = G.font(700, 18);
      ctx.fillText(toName, w / 2, h * 0.16 + 32);
    }
    ctx.restore();
  }

  return {
    start, tick, skip, draw, drawOverlay, T,
    get busy() { return busy; },
    get cinematic() { return busy; },
    get hidePlayer() { return busy && ct >= T.CLOSED && ct < T.BURST; }
  };
})();
