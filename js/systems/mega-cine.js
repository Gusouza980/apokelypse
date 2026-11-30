/* ============ mega-cine.js — cinemática de megaevolución ============
 * Inspirada na animação dos jogos (X/Y, ORAS): escuridão, faíscas
 * convergindo, rajada de raios com o símbolo Mega, esfera com anéis, rachaduras
 * com luz, explosão, raios de luz e o símbolo subindo.
 *
 * Todo o VFX é função pura do tempo `t` (G.MegaCine.fx): serve ao jogo e a
 * tools/mega-evo-preview.html sem duplicar código. Não troca o dex: liga
 * pl.form = 'mega' e o sprite em assets/pokemon/{dex}/mega/.
 */
G.MegaCine = (() => {
  const T = {
    DIM: 0.00,
    ENERGY: 0.50,   // faíscas no chão
    AURA: 2.00,     // rajada de raios + símbolo grande
    CLOSED: 3.80,   // esfera fechada, jogador escondido
    CRACK: 5.20,    // rachaduras
    BURST: 7.20,    // explosão
    TITLE: 7.80,
    END: 9.80
  };
  const ZOOM = 1.32;
  const R = 72;               // raio da esfera
  const TAU = Math.PI * 2;
  const SPARK_COL = ['#ffffff', '#ffd6f5', '#ff8ae8', '#a8e8ff', '#fff3a0'];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const eOut = u => 1 - (1 - u) * (1 - u);
  const eIn = u => u * u;

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- VFX puro (função do tempo) ---------- */
  const fx = (() => {
    let sparks = [], rays = [], cracks = [], shards = [], embers = [];
    let symImg = null, symSrc = 'assets/ui/mega-symbol.png';

    function loadSymbol() {
      if (symImg) return;
      symImg = new Image();
      symImg.src = symSrc;
    }
    function setSymbolSrc(src) { symSrc = src; symImg = null; loadSymbol(); }

    function reset(seed) {
      const rnd = rng(seed || 1337);
      loadSymbol();
      sparks = []; rays = []; cracks = []; shards = []; embers = [];
      for (let i = 0; i < 64; i++) {
        sparks.push({
          a: rnd() * TAU, r0: 150 + rnd() * 170, delay: rnd() * 1.6, dur: 1.0 + rnd() * 0.9,
          sz: 1.5 + rnd() * 2.2, col: SPARK_COL[i % SPARK_COL.length], tw: 1.6 + rnd() * 1.6
        });
      }
      for (let i = 0; i < 18; i++) {
        rays.push({ a: i / 18 * TAU + rnd() * 0.1, hw: 0.04 + rnd() * 0.05, len: 0.7 + rnd() * 0.3 });
      }
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU + (rnd() - 0.5) * 0.5;
        const seg = [];
        let f = 0;
        for (let k = 0; k < 7; k++) {
          f += 0.1 + rnd() * 0.08;
          seg.push({ f: Math.min(1.02, f), o: (rnd() - 0.5) * 12 });
        }
        cracks.push({ a, seg, brAt: 2 + Math.floor(rnd() * 3), brA: (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), brL: 0.25 + rnd() * 0.2 });
      }
      const SECT = 8;
      for (let ring = 0; ring < 2; ring++) {
        const r0 = ring === 0 ? 0 : R * 0.5, r1 = ring === 0 ? R * 0.5 : R * 1.02;
        for (let s = 0; s < SECT; s++) {
          const a0 = s / SECT * TAU + (ring ? 0.2 : 0), a1 = a0 + TAU / SECT;
          const pts = [
            [Math.cos(a0) * r0, Math.sin(a0) * r0], [Math.cos(a0) * r1, Math.sin(a0) * r1],
            [Math.cos(a1) * r1, Math.sin(a1) * r1], [Math.cos(a1) * r0, Math.sin(a1) * r0]
          ];
          const cx = (pts[0][0] + pts[1][0] + pts[2][0] + pts[3][0]) / 4;
          const cy = (pts[0][1] + pts[1][1] + pts[2][1] + pts[3][1]) / 4;
          const am = (a0 + a1) / 2;
          const sp = (ring ? 190 : 110) + rnd() * 140;
          shards.push({
            cx, cy, pts: pts.map(p => [p[0] - cx, p[1] - cy]),
            vx: Math.cos(am) * sp, vy: Math.sin(am) * sp * 0.8 - 40,
            spin: (rnd() - 0.5) * 9, col: ['#8a2fa8', '#c85ad6', '#5b1a78'][(s + ring) % 3]
          });
        }
      }
      for (let i = 0; i < 56; i++) {
        embers.push({
          a: rnd() * TAU, sp: 50 + rnd() * 190, life: 1.3 + rnd() * 1.2, sz: 1.6 + rnd() * 2.6,
          col: SPARK_COL[i % SPARK_COL.length], rise: 14 + rnd() * 40
        });
      }
    }

    function glow(ctx, x, y, r, c0, c1) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c0);
      g.addColorStop(1, c1);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }

    function symbol(ctx, x, y, h, alpha, spin) {
      if (!symImg || !symImg.complete || !symImg.naturalWidth || alpha <= 0.01) return;
      const w = h * symImg.naturalWidth / symImg.naturalHeight;
      const sx = Math.max(0.18, Math.abs(Math.cos(spin)));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, 1);
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.shadowColor = '#ff7af0';
      ctx.shadowBlur = 20;
      ctx.drawImage(symImg, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    /** x,y = centro do corpo. */
    function world(ctx, x, y, t) {
            if (t < T.ENERGY) return;
      ctx.save();
      ctx.translate(x, y);
      const preB = t < T.BURST;
      const age = t - T.BURST;

      /* aura + raios */
      ctx.globalCompositeOperation = 'lighter';
      const ramp = eOut(clamp((t - T.ENERGY) / 1.4, 0, 1));
      if (preB) {
        const boost = 1 + clamp((t - T.AURA) / 2, 0, 1) * 0.6 + clamp((t - T.CRACK) / 2, 0, 1) * 0.8;
        glow(ctx, 0, 0, (90 + 60 * ramp) * boost, `rgba(255,90,220,${(0.42 * ramp).toFixed(3)})`, 'rgba(255,90,220,0)');
      }
      let rayA = 0;
      if (preB) {
        rayA = 0.26 * eOut(clamp((t - T.AURA) / 0.8, 0, 1)) + 0.34 * clamp((t - T.CRACK) / 2, 0, 1);
      } else {
        rayA = 0.8 * Math.pow(1 - clamp(age / 2.0, 0, 1), 1.5);
      }
      if (rayA > 0.01) {
        const L = 420;
        const g = ctx.createRadialGradient(0, 0, 10, 0, 0, L);
        g.addColorStop(0, `rgba(255,200,250,${rayA.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(235,110,235,${(rayA * 0.5).toFixed(3)})`);
        g.addColorStop(1, 'rgba(200,60,220,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        const rot = t * 0.32;
        for (const rr of rays) {
          const a = rr.a + rot * (rr.len > 0.85 ? 1 : -0.6);
          const l = L * rr.len;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - rr.hw) * l, Math.sin(a - rr.hw) * l);
          ctx.lineTo(Math.cos(a + rr.hw) * l, Math.sin(a + rr.hw) * l);
          ctx.closePath();
        }
        ctx.fill();
      }

      ctx.globalCompositeOperation = 'source-over';

      /* símbolo grande (antes da esfera fechar) */
      if (preB && t >= T.AURA - 0.2 && t < T.CLOSED) {
        const u = eOut(clamp((t - (T.AURA - 0.2)) / 0.9, 0, 1));
        const fade = 1 - clamp((t - (T.CLOSED - 0.5)) / 0.5, 0, 1);
        symbol(ctx, 0, -6, 40 + 120 * u, 0.9 * u * fade, t * 2.6);
      }

      /* faíscas convergindo */
      if (preB) {
        ctx.globalCompositeOperation = 'lighter';
        const sr = clamp((t - T.ENERGY) / 1.0, 0, 1);
        for (const s of sparks) {
          const tt = t - T.ENERGY - s.delay;
          if (tt < 0) continue;
          const p = (tt / s.dur) % 1;
          const r = 8 + s.r0 * Math.pow(1 - p, 1.7);
          const a = s.a + p * 2.2;
          const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.78;
          const al = Math.sin(p * Math.PI) * sr * (0.6 + 0.4 * Math.sin(t * s.tw * 4 + s.a));
          ctx.fillStyle = s.col;
          ctx.globalAlpha = al * 0.3;
          ctx.beginPath(); ctx.arc(px, py, s.sz * 2.6, 0, TAU); ctx.fill();
          ctx.globalAlpha = al;
          ctx.beginPath(); ctx.arc(px, py, s.sz, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      /* esfera: anéis, corpo, luz, rachaduras */
      if (preB && t >= T.AURA - 0.3) {
        const ru = clamp((t - (T.AURA - 0.3)) / (T.CLOSED - T.AURA + 0.3), 0, 1);
        const bodyA = clamp((t - (T.CLOSED - 0.5)) / 0.5, 0, 1);
        const crackP = clamp((t - T.CRACK) / (T.BURST - T.CRACK), 0, 1);
        const jx = crackP > 0 ? Math.sin(t * 90) * crackP * 2.2 : 0;
        const jy = crackP > 0 ? Math.cos(t * 77) * crackP * 2.2 : 0;
        const rad = R * (0.35 + 0.65 * eOut(ru)) * (1 + 0.025 * Math.sin(t * 6)) * (1 + 0.04 * crackP);
        ctx.save();
        ctx.translate(jx, jy);

        if (bodyA > 0) {
          ctx.globalAlpha = bodyA;
          const g = ctx.createRadialGradient(-rad * 0.3, -rad * 0.35, rad * 0.05, 0, 0, rad);
          g.addColorStop(0, 'rgba(255,236,252,0.99)');
          g.addColorStop(0.35, 'rgba(226,110,226,0.97)');
          g.addColorStop(0.75, 'rgba(120,40,150,0.98)');
          g.addColorStop(1, 'rgba(52,12,82,0.99)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,205,250,0.9)';
          ctx.lineWidth = 3;
          ctx.stroke();

          /* luz vazando por dentro */
          if (crackP > 0) {
            ctx.save();
            ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.clip();
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, 0, 0, rad, `rgba(255,255,255,${(Math.pow(crackP, 1.4) * 0.85).toFixed(3)})`, 'rgba(255,200,250,0)');
            ctx.restore();
          }

          /* rachaduras */
          if (crackP > 0) {
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const path = (c, from, a, len) => {
              ctx.beginPath();
              ctx.moveTo(from[0], from[1]);
              for (const sg of c.seg) {
                if (sg.f > len) break;
                const d = sg.f * rad;
                ctx.lineTo(from[0] + Math.cos(a) * d - Math.sin(a) * sg.o, from[1] + Math.sin(a) * d + Math.cos(a) * sg.o);
              }
              ctx.lineTo(from[0] + Math.cos(a) * len * rad, from[1] + Math.sin(a) * len * rad);
            };
            for (const c of cracks) {
              const len = Math.min(1.02, crackP * 1.15);
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = 'rgba(255,180,240,0.5)';
              ctx.lineWidth = 6; path(c, [0, 0], c.a, len); ctx.stroke();
              ctx.globalCompositeOperation = 'source-over';
              ctx.strokeStyle = crackP > 0.6 ? '#fff' : '#ffe9fb';
              ctx.lineWidth = 2; path(c, [0, 0], c.a, len); ctx.stroke();
              /* ramo */
              const sg = c.seg[c.brAt];
              if (len > sg.f) {
                const d = sg.f * rad;
                const o = [Math.cos(c.a) * d - Math.sin(c.a) * sg.o, Math.sin(c.a) * d + Math.cos(c.a) * sg.o];
                ctx.lineWidth = 1.5;
                path(c, o, c.a + c.brA, Math.min(c.brL, (len - sg.f) * 1.4));
                ctx.stroke();
              }
            }
          }
          ctx.globalAlpha = 1;
        }

        /* anéis orbitais */
        ctx.globalCompositeOperation = 'lighter';
        const tilts = [0.35, -0.6, 1.2];
        const cols = ['rgba(255,255,255,0.9)', 'rgba(255,130,235,0.85)', 'rgba(160,190,255,0.85)'];
        for (let i = 0; i < 3; i++) {
          const sweep = Math.PI * (0.5 + 1.5 * eOut(ru));
          const rot = t * (2.4 + i * 0.7) * (i === 1 ? -1 : 1);
          ctx.save();
          ctx.rotate(tilts[i] + t * 0.25 * (i - 1));
          ctx.strokeStyle = cols[i];
          ctx.lineWidth = 3 - i * 0.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, rad * (1.18 + i * 0.06), rad * (0.3 + i * 0.07), 0, rot, rot + sweep);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
      }

      /* símbolo flutuando sobre a esfera */
      if (preB && t >= T.CLOSED) {
        const u = clamp((t - T.CLOSED) / 0.5, 0, 1);
        symbol(ctx, 0, -R - 40 + Math.sin(t * 3) * 3, 40 + 24 * eOut(u), 0.95 * u, t * 2.2);
      }

      /* explosão */
      if (!preB) {
        /* caquinhos da esfera */
        if (age < 0.7) {
          for (const s of shards) {
            const a = 1 - clamp((age - 0.08) / 0.5, 0, 1);
            if (a <= 0) continue;
            ctx.save();
            ctx.globalAlpha = a;
            ctx.translate(s.cx + s.vx * age, s.cy + s.vy * age + 320 * age * age);
            ctx.rotate(s.spin * age);
            ctx.fillStyle = s.col;
            ctx.strokeStyle = '#ffe9fb';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(s.pts[0][0], s.pts[0][1]);
            for (let i = 1; i < 4; i++) ctx.lineTo(s.pts[i][0], s.pts[i][1]);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
        }
        /* onda de choque */
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 2; k++) {
          const ag = age - k * 0.12;
          if (ag < 0 || ag > 0.7) continue;
          const u = ag / 0.7;
          ctx.globalAlpha = (1 - u) * 0.9;
          ctx.strokeStyle = k ? '#ff9af0' : '#ffffff';
          ctx.lineWidth = 7 * (1 - u) + 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 30 + eOut(u) * 330, (30 + eOut(u) * 330) * 0.8, 0, 0, TAU);
          ctx.stroke();
        }
        /* brasas / confete de luz */
        for (const e of embers) {
          if (age > e.life) continue;
          const u = age / e.life;
          const d = e.sp * (1 - Math.pow(1 - u, 2));
          const px = Math.cos(e.a) * d;
          const py = Math.sin(e.a) * d * 0.75 - e.rise * u + 40 * u * u;
          ctx.fillStyle = e.col;
          ctx.globalAlpha = (1 - u) * 0.35;
          ctx.beginPath(); ctx.arc(px, py, e.sz * 2.4, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1 - u;
          ctx.beginPath(); ctx.arc(px, py, e.sz, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        /* símbolo sobe e some */
        if (age < 2.2) {
          const u = clamp(age / 2.2, 0, 1);
          symbol(ctx, 0, -R - 40 - eOut(u) * 70, 64 - 14 * u, 1 - eIn(u), t * 2.2);
        }
      }
      ctx.restore();
    }

    /** Camada de tela: vinheta, clarão, letterbox e título. */
    function screen(ctx, w, h, t, name, titleText) {
      const fin = clamp(t / 0.6, 0, 1);
      const fout = t > T.END - 0.4 ? clamp((T.END - t) / 0.4, 0, 1) : 1;
      const dark = t < T.BURST ? fin : 1 - clamp((t - T.BURST) / 1.1, 0, 1);
      ctx.save();

      /* vinheta escura que deixa o centro livre */
      if (dark > 0.01) {
        const r0 = Math.min(w, h) * 0.22, r1 = Math.hypot(w, h) * 0.55;
        const g = ctx.createRadialGradient(w / 2, h / 2, r0, w / 2, h / 2, r1);
        g.addColorStop(0, 'rgba(6,2,18,0)');
        g.addColorStop(1, `rgba(6,2,18,${(0.82 * dark * fout).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        const tint = clamp((t - T.AURA) / 1.2, 0, 1) * dark * fout;
        if (tint > 0.01) {
          const g2 = ctx.createRadialGradient(w / 2, h / 2, r0 * 0.6, w / 2, h / 2, r1);
          g2.addColorStop(0, 'rgba(200,40,190,0)');
          g2.addColorStop(1, `rgba(200,40,190,${(0.32 * tint).toFixed(3)})`);
          ctx.fillStyle = g2;
          ctx.fillRect(0, 0, w, h);
        }
      }

      /* clarão: acumula antes da explosão e estoura em BURST */
      let fl = 0;
      if (t < T.BURST) fl = 0.75 * Math.pow(clamp((t - (T.BURST - 0.4)) / 0.4, 0, 1), 2);
      else fl = Math.pow(1 - clamp((t - T.BURST) / 0.7, 0, 1), 1.5);
      if (fl > 0.01) {
        ctx.fillStyle = `rgba(255,246,252,${fl.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      /* letterbox */
      const a = fin * fout;
      const box = Math.round(h * 0.08);
      ctx.fillStyle = `rgba(4,6,12,${(a * 0.92).toFixed(3)})`;
      ctx.fillRect(0, 0, w, box);
      ctx.fillRect(0, h - box, w, box);

      /* título */
      if (t >= T.TITLE) {
        const ta = clamp((t - T.TITLE) / 0.3, 0, 1) * fout;
        ctx.globalAlpha = ta;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#ff5fd8';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffe14d';
        ctx.font = G.font ? G.font(800, 28) : '800 28px sans-serif';
        ctx.fillText(titleText, w / 2, h * 0.16);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#eaf2ff';
        ctx.font = G.font ? G.font(700, 18) : '700 18px sans-serif';
        ctx.fillText(name, w / 2, h * 0.16 + 32);
      }
      ctx.restore();
    }

    return { reset, world, screen, setSymbolSrc, loadSymbol };
  })();

  /* ---------- Cinemática no jogo ---------- */
  let busy = false, ct = 0, pl = null, fromName = '', toName = '';
  let burstDone = false;
  let bossOpts = null;        // cinemática do chefe (Rayquaza): `pl` é o inimigo e opts.apply() faz a troca

  function zoomAt(t) {
    if (t < T.ENERGY) return 1 + (ZOOM - 1) * clamp(t / T.ENERGY, 0, 1);
    if (t < T.END - 0.5) return ZOOM;
    return 1 + (ZOOM - 1) * clamp((T.END - t) / 0.5, 0, 1);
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
    if (bossOpts) {
      bossOpts.apply();
      G.Game.flash('#fff8dc', 0.35);
      G.Camera.kick(1.4);
      G.Audio.sfx('legend');
      return;
    }
    pl.form = 'mega';
    const dir = pl.anim ? pl.anim.dir : 0;
    const md = pl.megaStone ? pl.megaStone.dex : pl.dex;
    const vs = G.Sprites.packDrawScale(md, 'mega');
    pl.anim = new G.Sprites.Animator(md, vs, pl.shiny, 'mega', pl.skin);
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
    fx.reset();
    applyZoom();
    const md = player.megaStone ? player.megaStone.dex : player.dex;
    G.Sprites.preload([md], 5000, player.shiny, G.Sprites.ANIMS, 'mega',
      G.Skins && G.Skins.hasMega && G.Skins.hasMega(player.skin, md) ? player.skin : undefined);
    G.Audio.sfx('evolve');
  }

  /** Mesma cinemática, mas sobre um chefe. o: { dex, fromName, toName, apply() }. Devolve false se não deu para iniciar. */
  function startBoss(e, o) {
    if (busy || !e || !o) return false;
    pl = e; bossOpts = o;
    fromName = o.fromName; toName = o.toName;
    busy = true; ct = 0; burstDone = false;
    fx.reset();
    applyZoom();
    G.Sprites.preload([o.dex], 5000, !!e.shiny, G.Sprites.ANIMS, 'mega');
    G.Audio.sfx('evolve');
    return true;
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
    const cross = x => ct >= x && prev < x;
    if (cross(T.ENERGY)) G.Camera.kick(0.25);
    if (cross(T.AURA)) { G.Camera.kick(0.45); G.Audio.sfx('evolve'); }
    if (cross(T.CLOSED)) G.Camera.kick(0.5);
    if (cross(T.CRACK)) G.Camera.kick(0.45);
    if (ct >= T.CRACK && ct < T.BURST) G.Camera.kick(0.02 + 0.05 * (ct - T.CRACK) / (T.BURST - T.CRACK));
    if (cross(T.BURST)) applyMega();
    if (ct >= T.END) finish();
  }

  function finish() {
    if (!busy) return;
    const a = fromName, b = toName;
    busy = false; ct = 0; pl = null; burstDone = false; bossOpts = null;
    clearZoom();
    G.Spawner.say(G.I18n.f('¡{x} megaevolucionó a {y}!', a, b), 3.4, true);
    G.UI.toast(G.I18n.f('¡{x} megaevolucionó a {y}!', a, b), 3200);
  }

  function draw(ctx) {
    if (!busy || !pl) return;
    const bh = pl.bodyH || 20;
    if (bossOpts) {
      // O chefe é bem maior que um jogador: a esfera e os raios crescem com ele.
      const k = clamp(bh / 56, 1, 2.2);
      ctx.save();
      ctx.translate(pl.x, pl.y - bh * 0.45);
      ctx.scale(k, k);
      fx.world(ctx, 0, 0, ct);
      ctx.restore();
      return;
    }
    fx.world(ctx, pl.x, pl.y - bh * 0.45, ct);
  }

  function drawOverlay(ctx, w, h) {
    if (!busy) return;
    fx.screen(ctx, w, h, ct, toName, G.T('¡Megaevolución!'));
  }

  return {
    start, startBoss, tick, skip, draw, drawOverlay, T, fx,
    get busy() { return busy; },
    get cinematic() { return busy; },
    get hidePlayer() { return busy && !bossOpts && ct >= T.CLOSED && ct < T.BURST; },
    /** ¿Este inimigo está dentro da esfera (cinemática de chefe)? */
    hides(e) { return busy && !!bossOpts && e === pl && ct >= T.CLOSED && ct < T.BURST; },
    /** Entidade que a câmera deve seguir durante a cinemática de chefe. */
    get focus() { return busy && bossOpts ? pl : null; }
  };
})();
