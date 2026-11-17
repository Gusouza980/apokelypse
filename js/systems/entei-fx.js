/* ============ entei-fx.js — pixel art procedural do Entei na fenda ============
 * "O Imperador da Torre de Cristal": praça de obsidiana com rachaduras de brasa e um
 * brasão solar gravado; cristais que perdem a cor, acendem por dentro (veios dourados e
 * vermelhos), mostram uma silhueta, tremem com o rugido e se desfazem em brasas; a
 * miragem de um palácio de cristal; chama na juba, ondas de calor e brasas.
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, cristais, palácio) são
 * rasterizadas uma vez; o resto sai de funções do tempo, para o debugSeek funcionar.
 */
G.EnteiFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rng(seed) {
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  /** Retângulo de uma célula (ou n×n), alinhado à grade de píxeis do jogo. */
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    ctx.fillRect(sn(x), sn(y), s, s);
  }
  /** Brilho radial suave (aditivo). */
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(255,214,120,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,110,30,0.28)');
    g.addColorStop(1, 'rgba(200,40,10,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- paletas (índice de tom 1..8) ---------------- */
  const COLD = ['#12121a', '#1d1d2a', '#2b2b3f', '#3c3c55', '#54546f', '#74748f', '#a0a0bb', '#d0d0e0'];
  const WARM = ['#240707', '#4e100d', '#861f0e', '#c2401a', '#ee6420', '#ffa03a', '#ffd06c', '#fff0bc'];
  const OBS = ['#060509', '#0d0a10', '#16101a', '#211820', '#2e2229', '#40303a', '#5a4450', '#7c6068'];
  const GHOST = ['#0e1220', '#182036', '#26304e', '#374572', '#4d5f93', '#7088bb', '#a2bbde', '#dceaf8'];
  const COLD_RGB = COLD.map(hexRGB), WARM_RGB = WARM.map(hexRGB), OBS_RGB = OBS.map(hexRGB), GHOST_RGB = GHOST.map(hexRGB);

  /* ================= rasterizador de cristais =================
   * Cada lasca é um prisma com ponta: três faces (esquerda clara, frente, direita escura),
   * arestas realçadas, crescimento em faixas e inclusões. Devolve a grade de tons e os
   * veios (células que acendem por dentro). */
  function raster(W, H, shards, seed, flip) {
    const g = new Uint8Array(W * H);
    const vein = [];
    const r = rng(seed * 13 + 5);
    shards.forEach((s, si) => {
      const { cx, by, w, h, lean } = s, tip = s.tip || 0.3;
      const phase = r() * 6;
      const xf = x => (flip ? W - 1 - x : x);
      for (let k = 0; k <= h; k++) {
        const y = Math.round(by - k), p = k / h;
        if (y < 0 || y >= H) continue;
        const tm = p > 1 - tip ? Math.max(0, (1 - p) / tip) : 1;
        const hw = w * tm * lerp(1, 0.8, p);
        const xc = cx + lean * p;
        const xl = xc - hw, xr = xc + hw;
        if (hw < 0.45) {
          const x = xf(Math.round(xc));
          if (x >= 0 && x < W) g[y * W + x] = 8;
          continue;
        }
        const x0 = Math.floor(xl), x1 = Math.ceil(xr) - 1;
        const face = x => {
          if (p > 1 - tip) return x + 0.5 < xc ? 0 : 2;
          const u = (x + 0.5 - xl) / (xr - xl);
          return u < 0.32 ? 0 : u < 0.7 ? 1 : 2;
        };
        for (let x = x0; x <= x1; x++) {
          const f = face(x);
          let t = f === 0 ? 5 : f === 1 ? 4 : 2;
          if (p > 1 - tip) t = f === 0 ? 5 : 3;
          if (p < 0.12) t -= 1;
          else if (p > 0.72 && ((x + y) & 1) === 0) t += 1;
          if (x === x0) t = p > 0.5 ? 7 : 6;
          else if (x === x1) t = 1;
          else if (face(x - 1) !== f) t = 7;
          else if (p <= 1 - tip && f === 1 && (k + si * 3) % 11 === 0) t -= 1;
          if (x > x0 && x < x1 && hash(x, y, seed + si) < 0.035) t += 2;
          t = clamp(t, 1, 8);
          const X = xf(x);
          if (X >= 0 && X < W) g[y * W + X] = t;
        }
        if (Math.abs(xc - (xl + xr) / 2) >= 0 && hw >= 2.4 && p > 0.07 && p < 0.88) {
          const mkv = (off, kind) => {
            const vx = xc + off * hw + Math.sin(p * 7.5 + phase + off * 4) * hw * 0.26;
            if (Math.abs(vx - xc) > hw - 1.1) return;
            const X = xf(Math.round(vx));
            if (X >= 0 && X < W) vein.push({ x: X, y, v: p, k: (si * 5 + kind) & 7 });
          };
          mkv(0.12, 0);
          if (hw >= 4.2) mkv(-0.5, 1);
          if (hw >= 6 && p < 0.7) mkv(0.52, 2);
        }
      }
    });
    return { W, H, g, vein };
  }
  function paintGrid(grid, pal) {
    const { W, H, g } = grid;
    const c = mk(W, H), x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
    for (let i = 0; i < W * H; i++) {
      const t = g[i];
      if (!t) continue;
      const c3 = pal[t - 1];
      d[i * 4] = c3[0]; d[i * 4 + 1] = c3[1]; d[i * 4 + 2] = c3[2]; d[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c;
  }

  /* ---------------- cristal (gabarito escalável) ---------------- */
  const crystalCache = {};
  function makeCrystal(seed, S) {
    const key = seed + ':' + S;
    if (crystalCache[key]) return crystalCache[key];
    const r = rng(seed * 31 + 7);
    const W = Math.round(46 * S), H = Math.round(86 * S);
    const q = v => v * S;
    const shards = [
      { cx: q(12), by: H - q(2), w: q(5.5), h: q(44 + r() * 6), lean: q(-6), tip: 0.3 },
      { cx: q(34), by: H - q(2), w: q(6), h: q(38 + r() * 6), lean: q(6), tip: 0.3 },
      { cx: q(23 + (r() - 0.5) * 2), by: H - q(1), w: q(8.5), h: q(70 + r() * 8), lean: q((r() - 0.5) * 4), tip: 0.3 },
      { cx: q(7), by: H - q(1), w: Math.max(2, q(3)), h: q(20 + r() * 5), lean: q(-3), tip: 0.38 },
      { cx: q(39), by: H - q(1), w: Math.max(2, q(3.4)), h: q(25 + r() * 6), lean: q(3), tip: 0.38 },
      { cx: q(17), by: H, w: Math.max(1.8, q(2.6)), h: q(14), lean: q(-2), tip: 0.4 }
    ];
    const grid = raster(W, H, shards, seed, seed & 1);
    const C = { W, H, seed, grid, cold: paintGrid(grid, COLD_RGB), warm: paintGrid(grid, WARM_RGB), vein: grid.vein, tmp: null, dc: null };
    // pedaços para o desfazer: blocos 3×3, de cima para baixo
    C.CW = Math.ceil(W / 3); C.CH = Math.ceil(H / 3);
    C.thr = new Float32Array(C.CW * C.CH);
    for (let j = 0; j < C.CH; j++) for (let i = 0; i < C.CW; i++) {
      C.thr[j * C.CW + i] = clamp(0.62 * (j / C.CH) + 0.38 * hash(i, j, seed + 3), 0, 0.999);
    }
    C.solid = [];
    for (let i = 0; i < W * H; i++) if (grid.g[i]) C.solid.push(i);
    crystalCache[key] = C;
    return C;
  }

  /** Estaca de obsidiana que fica depois que o cristal se vai. */
  const stumpCache = {};
  function makeStump(seed) {
    if (stumpCache[seed]) return stumpCache[seed];
    const W = 38, H = 24, r = rng(seed * 17 + 1);
    const shards = [
      { cx: 11, by: H - 1, w: 8, h: 15 + r() * 3, lean: -2, tip: 0.25 },
      { cx: 26, by: H - 1, w: 9, h: 19 + r() * 3, lean: 2, tip: 0.22 },
      { cx: 18.5, by: H - 1, w: 7.5, h: 12 + r() * 2, lean: 0, tip: 0.3 },
      { cx: 4.5, by: H - 1, w: 3, h: 7, lean: -1, tip: 0.4 },
      { cx: 33.5, by: H - 1, w: 3.2, h: 9, lean: 1, tip: 0.4 }
    ];
    const grid = raster(W, H, shards, seed + 90, seed & 1);
    // lascas pequenas deixam de ter veio: só o resto da brasa
    const S = { W, H, canvas: paintGrid(grid, OBS_RGB), vein: grid.vein.filter((v, i) => i % 2 === 0) };
    stumpCache[seed] = S;
    return S;
  }

  /* ---------------- desenho do cristal ---------------- */
  /** st: lit (0..1.6 corpo quente), fill (0..1 veios até a altura), refl (0..1 silhueta), sil (canvas),
   *  silDx (células), trem (px), dis (0..1 desfazendo), now, vein (0..1 força extra). */
  function drawCrystal(ctx, C, x, baseY, st) {
    const now = st.now;
    let dx = x - C.W * PX / 2;
    const dy = baseY - C.H * PX;
    if (st.trem > 0.01) dx += Math.round(Math.sin(now * 62 + C.seed * 3.1) * st.trem / PX) * PX;
    const lit = st.lit || 0, fill = st.fill || 0;
    const cx = dx + C.W * PX / 2, cy = dy + C.H * PX * 0.52;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // luz sobre o chão
    if (lit > 0.03) {
      const b = Math.min(1, lit);
      glow(ctx, x, baseY - 2, C.W * PX * 0.95, C.W * PX * 0.38, Math.min(0.85, b * 0.55), 'rgba(255,170,70,0.85)', 'rgba(230,70,20,0.26)');
      glow(ctx, cx, cy, C.H * PX * 0.6, C.H * PX * 0.5, Math.min(0.7, b * 0.3), 'rgba(255,190,90,0.7)', 'rgba(240,80,20,0.2)');
    }
    const dis = st.dis || 0;
    if (dis > 0.001) {
      if (dis >= 0.999) { ctx.restore(); return; }
      if (!C.dc) C.dc = mk(C.W, C.H);
      const g = C.dc.getContext('2d');
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, C.W, C.H);
      g.drawImage(C.cold, 0, 0);
      for (let j = 0; j < C.CH; j++) for (let i = 0; i < C.CW; i++) if (C.thr[j * C.CW + i] < dis) g.clearRect(i * 3, j * 3, 3, 3);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#ffb040';
      for (let j = 0; j < C.CH; j++) for (let i = 0; i < C.CW; i++) {
        const th = C.thr[j * C.CW + i];
        if (th >= dis && th < dis + 0.09) { g.globalAlpha = 1 - (th - dis) / 0.09; g.fillRect(i * 3, j * 3, 3, 3); }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(C.dc, dx, dy, C.W * PX, C.H * PX);
      ctx.restore();
      return;
    }
    const refl = st.refl || 0;
    if (refl > 0.02 && st.sil) {
      if (!C.tmp) C.tmp = mk(C.W, C.H);
      const g = C.tmp.getContext('2d');
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, C.W, C.H);
      g.drawImage(C.cold, 0, 0);
      if (lit > 0.02) { g.globalAlpha = Math.min(1, lit); g.drawImage(C.warm, 0, 0); }
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = refl * 0.82;
      const sc = 1.7;
      g.drawImage(st.sil, C.W / 2 + (st.silDx || 0) - 110 / PX * sc, C.H * 0.9 - 160 / PX * sc, 220 / PX * sc, 220 / PX * sc);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(C.tmp, dx, dy, C.W * PX, C.H * PX);
    } else {
      ctx.drawImage(C.cold, dx, dy, C.W * PX, C.H * PX);
      if (lit > 0.02) {
        ctx.globalAlpha = Math.min(1, lit);
        ctx.drawImage(C.warm, dx, dy, C.W * PX, C.H * PX);
        ctx.globalAlpha = 1;
      }
    }
    if (lit > 1.0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp((lit - 1) * 0.7, 0, 0.7);
      ctx.drawImage(C.warm, dx, dy, C.W * PX, C.H * PX);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    // veios: acendem de baixo para cima e uma faixa clara sobe por eles
    if (fill > 0.01) {
      const band = ((now * 0.55 + C.seed * 0.173) % 1.5) - 0.25;
      const boost = Math.max(lit, 0.35 + (st.vein || 0));
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < C.vein.length; i++) {
        const v = C.vein[i];
        if (v.v > fill) continue;
        const edge = clamp((fill - v.v) / 0.08, 0, 1);
        const vb = clamp(boost, 0, 1.4) * (0.42 + 0.58 * Math.max(0, 1 - Math.abs(v.v - band) / 0.2)) * edge;
        if (vb < 0.05) continue;
        const col = vb > 0.9 ? '#fff4c8' : vb > 0.62 ? '#ffd870' : (v.k & 1) ? '#ff8a2a' : '#ff4a1a';
        cell(ctx, dx + v.x * PX, dy + v.y * PX, col, Math.min(1, vb), 1);
        if (vb > 0.7) cell(ctx, dx + (v.x - 1) * PX, dy + (v.y - 1) * PX, '#ff7a20', 0.16, 3);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawStump(ctx, S, x, baseY, ember, now) {
    const dx = x - S.W * PX / 2, dy = baseY - S.H * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(S.canvas, dx, dy, S.W * PX, S.H * PX);
    if (ember > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < S.vein.length; i++) {
        const v = S.vein[i];
        const pu = 0.55 + 0.45 * Math.sin(now * 1.7 + i * 0.9 + v.v * 5);
        cell(ctx, dx + v.x * PX, dy + v.y * PX, pu > 0.8 ? '#ffc65a' : '#ff6a1c', ember * pu, 1);
      }
    }
    ctx.restore();
  }

  /** Luz de brasa sob o chão do pilar quando aceso. */
  function drawStumpGlow(ctx, x, baseY, a) {
    glow(ctx, x, baseY - 2, 52, 20, a, 'rgba(255,150,50,0.8)', 'rgba(210,60,16,0.24)');
  }

  /** Faíscas de luz que sobem de um cristal que se desfaz. t = tempo da intro, t0 = início, dur = duração. */
  function drawCrystalMotes(ctx, C, x, baseY, t, t0, dur) {
    if (t < t0) return;
    const left = x - C.W * PX / 2, top = baseY - C.H * PX;
    const K = Math.round(C.solid.length / 34);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < K; k++) {
      const idx = C.solid[Math.floor(hash(k, C.seed, 5) * C.solid.length)];
      const cx = idx % C.W, cy = (idx / C.W) | 0;
      const th = C.thr[Math.floor(cy / 3) * C.CW + Math.floor(cx / 3)];
      const age = t - (t0 + th * dur);
      const life = 1.7 + hash(k, C.seed, 6) * 2.3;
      if (age < 0 || age > life) continue;
      const u = age / life;
      const px = left + cx * PX + Math.sin(age * 2.1 + k) * (2 + age * 3) + (hash(k, C.seed, 7) - 0.5) * age * 9;
      const py = top + cy * PX - age * (16 + hash(k, C.seed, 8) * 34);
      const a = Math.min(1, age / 0.12) * (u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45);
      cell(ctx, px, py, u < 0.22 ? '#fff4c0' : u < 0.5 ? '#ffc24a' : u < 0.78 ? '#ff7a22' : '#c8381a', a, hash(k, C.seed, 9) < 0.22 ? 2 : 1);
      if (u < 0.5 && hash(k, C.seed, 10) < 0.3) cell(ctx, px - PX, py - PX, '#ff8a2a', a * 0.2, 3);
    }
    ctx.restore();
  }

  /* ================= silhueta (reflexo nos cristais) ================= */
  let silC = null;
  /** Silhueta preta do sprite atual (rodar uma vez por quadro, antes dos cristais). */
  function buildSil(e) {
    if (!silC) silC = mk(220, 220);
    const g = silC.getContext('2d');
    g.clearRect(0, 0, 220, 220);
    g.save();
    g.imageSmoothingEnabled = false;
    g.filter = 'brightness(0)';
    e.anim.draw(g, 110, 160, { alpha: 1 });
    g.restore();
    g.filter = 'none';
    return silC;
  }

  /* ================= praça de obsidiana ================= */
  function makeFloor(ts, avoid) {
    const half = Math.ceil(ts * 10.8), GW = Math.ceil(half * 2 / PX), HALF = GW * PX / 2;
    const base = mk(GW, GW), crackC = mk(GW, GW), sigilC = mk(GW, GW);
    const im = base.getContext('2d').createImageData(GW, GW), d = im.data;
    const imC = crackC.getContext('2d').createImageData(GW, GW), dc = imC.data;
    const imS = sigilC.getContext('2d').createImageData(GW, GW), ds = imS.data;
    const R_EDGE = ts * 10.55, R_RIM = ts * 9.95;
    const ci = (X, Y) => Y * GW + X;
    const put = (arr, X, Y, rgb, a) => {
      if (X < 0 || Y < 0 || X >= GW || Y >= GW) return;
      const o = ci(X, Y) * 4;
      arr[o] = rgb[0]; arr[o + 1] = rgb[1]; arr[o + 2] = rgb[2]; arr[o + 3] = a;
    };
    const r = rng(4417);

    // ---- rachaduras: caminhos (px, relativo ao centro) ----
    const paths = [];
    const nMain = 15;
    for (let i = 0; i < nMain; i++) {
      const base0 = i / nMain * TAU + (hash(i, 1, 41) - 0.5) * 0.2;
      const pts = [];
      let a = base0, rad = ts * 2.45;
      const end = ts * (9.0 + hash(i, 2, 41) * 0.9);
      let drift = 0;
      while (rad < end) {
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
        drift = drift * 0.7 + (hash(i, Math.round(rad), 42) - 0.5) * 0.5;
        a = base0 + drift * 0.9;
        rad += ts * (0.45 + hash(i, Math.round(rad) + 1, 43) * 0.3);
      }
      paths.push({ pts, w: 1.9, main: true });
      // ramos
      for (let b = 0; b < 3; b++) {
        if (hash(i, b, 44) < 0.35) continue;
        const k = 2 + Math.floor(hash(i, b, 45) * (pts.length - 4));
        if (!pts[k]) continue;
        const sgn = hash(i, b, 46) < 0.5 ? -1 : 1;
        let ba = Math.atan2(pts[k][1], pts[k][0]) + sgn * (0.55 + hash(i, b, 47) * 0.5);
        let bx = pts[k][0], by = pts[k][1];
        const bp = [[bx, by]];
        const L = 3 + Math.floor(hash(i, b, 48) * 4);
        for (let s = 0; s < L; s++) {
          ba += (hash(i, b * 9 + s, 49) - 0.5) * 0.6;
          bx += Math.cos(ba) * ts * 0.55; by += Math.sin(ba) * ts * 0.55;
          bp.push([bx, by]);
        }
        paths.push({ pts: bp, w: 1.2, main: false });
      }
    }
    // anéis quebrados ligando as rachaduras principais
    [[5.2, 0.9], [7.9, 0.82]].forEach(([rr, cover], ri) => {
      for (let a0 = 0; a0 < TAU; a0 += 0.34) {
        if (hash(Math.round(a0 * 10), ri, 50) > cover) continue;
        const pts = [];
        const L = 3 + Math.floor(hash(Math.round(a0 * 10), ri, 51) * 3);
        for (let s = 0; s <= L; s++) {
          const a = a0 + s * 0.12, rad = ts * (rr + (hash(s, Math.round(a0 * 10), 52) - 0.5) * 0.35);
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
        }
        paths.push({ pts, w: 1.0, main: false });
      }
    });
    // distância (em células) até a rachadura mais próxima
    const cd = new Float32Array(GW * GW).fill(9);
    const spots = [];
    paths.forEach((P, pi) => {
      for (let s = 0; s < P.pts.length - 1; s++) {
        const [x0, y0] = P.pts[s], [x1, y1] = P.pts[s + 1];
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (PX * 0.5)));
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = lerp(x0, x1, f), y = lerp(y0, y1, f);
          const taper = P.main ? lerp(1, 0.55, clamp(Math.hypot(x, y) / (ts * 9), 0, 1)) : 1;
          const wc = P.w * taper;
          const X0 = Math.round((x + HALF) / PX), Y0 = Math.round((y + HALF) / PX);
          const rad = Math.ceil(wc + 2.2);
          for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
            const X = X0 + dx, Y = Y0 + dy;
            if (X < 0 || Y < 0 || X >= GW || Y >= GW) continue;
            const dd = Math.hypot(dx, dy) - wc * 0.55;
            if (dd < cd[ci(X, Y)]) cd[ci(X, Y)] = dd;
          }
        }
        if (s % 2 === 0 && hash(pi, s, 53) < 0.8) spots.push([x0, y0]);
      }
    });

    // ---- lajes (voronoi) ----
    const SL = ts * 1.35;
    const ns = Math.ceil(half / SL) + 2, off = ns, nn = off * 2 + 1;
    const sx = [], sy = [], sh = [];
    for (let j = -off; j <= off; j++) for (let i = -off; i <= off; i++) {
      sx.push((i + 0.15 + hash(i, j, 11) * 0.7) * SL);
      sy.push((j + 0.15 + hash(i, j, 12) * 0.7) * SL);
      sh.push(hash(i, j, 13));
    }
    const SI = (i, j) => (j + off) * nn + (i + off);
    const LX = -0.55, LY = -0.83;
    const ringAt = [0.52, 1.18, 1.9, 2.45];
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - HALF, y = (Y + 0.5) * PX - HALF;
        const R = Math.hypot(x, y);
        if (R > R_EDGE) continue;
        const th = Math.atan2(y, x);
        const hv = hash(X, Y, 17);
        let t, glowKind = 0;
        if (R < ts * 2.6) {
          // medalhão: pedra polida com brasão solar de oito pontas
          t = 3;
          const rr = R / ts;
          let groove = false;
          for (let k = 0; k < 4; k++) if (Math.abs(rr - ringAt[k]) * ts < PX * 0.55) groove = true;
          const a8 = TAU / 8;
          let da = th - Math.round(th / a8) * a8;
          const along = R * Math.cos(da), perp = R * Math.sin(da);
          const spW = along > 0.55 * ts && along < 2.3 * ts ? 0.34 * ts * (1 - (along - 0.55 * ts) / (1.75 * ts)) + 0.05 * ts : -1;
          const inStar = spW > 0 && Math.abs(perp) < spW;
          const edge = inStar && Math.abs(perp) > spW - PX * 0.95;
          let da2 = th - TAU / 16 - Math.round((th - TAU / 16) / a8) * a8;
          const along2 = R * Math.cos(da2), perp2 = R * Math.sin(da2);
          const sp2 = along2 > 0.58 * ts && along2 < 1.55 * ts ? 0.15 * ts * (1 - (along2 - 0.58 * ts) / (0.97 * ts)) + 0.03 * ts : -1;
          const inStar2 = sp2 > 0 && Math.abs(perp2) < sp2;
          const edge2 = inStar2 && Math.abs(perp2) > sp2 - PX * 0.9;
          if (R < 0.5 * ts) t = 5;
          else if (inStar) t = 5;
          else if (inStar2) t = 4;
          else t = 3 + (hv < 0.06 ? 1 : 0);
          if (inStar && !edge) t -= (((X + Y) & 3) === 0 ? 1 : 0);
          if (groove) { t = 0; glowKind = 1; }
          if (edge) { t = 0; glowKind = 2; }
          if (edge2) { t = 0; glowKind = 1; }
          if (R < 0.2 * ts) { t = 6; glowKind = 3; }
          else if (R < 0.34 * ts && R > 0.2 * ts) { t = 0; glowKind = 1; }
        } else {
          const i0 = Math.floor(x / SL), j0 = Math.floor(y / SL);
          let d1 = 1e12, d2 = 1e12, s1 = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const si = SI(i0 + di, j0 + dj);
            const ddx = x - sx[si], ddy = y - sy[si], dd = ddx * ddx + ddy * ddy;
            if (dd < d1) { d2 = d1; d1 = dd; s1 = si; } else if (dd < d2) d2 = dd;
          }
          const e1 = Math.sqrt(d1), e2 = Math.sqrt(d2), seam = (e2 - e1) * 0.5;
          const shv = sh[s1];
          t = 3 + (shv < 0.28 ? -1 : shv > 0.74 ? 1 : 0);
          if (seam < PX * 0.85) t = 0;
          else if (seam < PX * 2.3) {
            const dot = ((x - sx[s1]) * LX + (y - sy[s1]) * LY) / (e1 || 1);
            t += dot < -0.15 ? 1 : -1;
          }
          const n = vnoise(x / (ts * 2.1), y / (ts * 2.1), 5);
          if (n > 0.62 && hv < 0.5) t += 1;
          else if (n < 0.3 && hv < 0.45) t -= 1;
          if (hv < 0.04) t += 1; else if (hv > 0.965) t -= 1;
          // aro: borda elevada com runas
          if (R > R_RIM) {
            t -= 1;
            if (R < R_RIM + PX * 1.1) { t = 0; }
            else if (R > R_EDGE - PX * 1.3) t = 0;
            else if (Math.abs(R - ts * 10.22) < PX * 0.55) { t = 0; glowKind = 4; }
          } else if (R > ts * 9.0) {
            const k = Math.round(th / (TAU / 24));
            const dth = Math.abs(th - k * TAU / 24) * R;
            if (R > ts * 9.15 && R < ts * 9.8 && dth < PX * 0.6) { t = 0; glowKind = 5; }
            else if (R > ts * 9.3 && R < ts * 9.5 && Math.abs(dth - ts * 0.18) < PX * 0.6 && hash(k, 1, 55) < 0.6) { t = 0; glowKind = 5; }
          }
        }
        // rachaduras sobrepõem tudo, exceto o brasão
        const cdv = cd[ci(X, Y)];
        if (R > ts * 2.4 && cdv < 2.6) {
          if (cdv < 0.9) {
            t = 0;
            const q = hash(X, Y, 61);
            put(dc, X, Y, q < 0.12 ? [255, 244, 200] : q < 0.5 ? [255, 218, 110] : [255, 176, 58], 255);
          } else if (cdv < 1.75) {
            t = Math.max(0, t - 1);
            put(dc, X, Y, [236, 84, 28], 200);
          } else {
            put(dc, X, Y, [140, 28, 10], 120);
          }
        }
        t = clamp(t, 0, 7);
        put(d, X, Y, OBS_RGB[t], 255);
        if (glowKind) {
          const rgb = glowKind === 3 ? [255, 240, 176] : glowKind === 2 ? [255, 190, 78] : glowKind === 4 ? [196, 64, 26] : glowKind === 5 ? [255, 154, 58] : [255, 138, 42];
          put(ds, X, Y, rgb, glowKind === 4 ? 150 : 225);
        }
      }
    }
    // ---- cristais pequenos cravados no chão ----
    const shardsAt = [];
    for (let i = 0; i < spots.length && shardsAt.length < 40; i++) {
      const p = spots[Math.floor(hash(i, 3, 70) * spots.length)];
      const R = Math.hypot(p[0], p[1]);
      if (R < ts * 3.1 || R > ts * 9.2 || (avoid && avoid(p[0], p[1]))) continue;
      if (shardsAt.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < ts * 1.5)) continue;
      shardsAt.push([p[0] + (hash(i, 4, 70) - 0.5) * ts * 0.5, p[1] + (hash(i, 5, 70) - 0.5) * ts * 0.5]);
    }
    shardsAt.forEach(([x, y], k) => {
      const W = 16, H = 22, rr = rng(k * 11 + 3);
      const g = raster(W, H, [
        { cx: 5, by: H - 1, w: 2.6, h: 10 + rr() * 4, lean: -1.5, tip: 0.4 },
        { cx: 10.5, by: H - 1, w: 3.1, h: 14 + rr() * 5, lean: 1.5, tip: 0.38 },
        { cx: 8, by: H, w: 2.2, h: 7, lean: 0, tip: 0.45 }
      ], 600 + k, k & 1);
      const X0 = Math.round((x + HALF) / PX) - W / 2, Y0 = Math.round((y + HALF) / PX) - H + 3;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const t = g.g[j * W + i];
        if (!t) continue;
        put(d, X0 + i, Y0 + j, COLD_RGB[t - 1], 255);
        put(ds, X0 + i, Y0 + j, WARM_RGB[t - 1], 235);
      }
      // sombra
      for (let i = 2; i < W - 1; i++) {
        const X = X0 + i, Y = Y0 + H;
        if (X >= 0 && X < GW && Y >= 0 && Y < GW && hash(i, k, 71) < 0.8) put(d, X, Y, OBS_RGB[0], 255);
      }
    });
    base.getContext('2d').putImageData(im, 0, 0);
    crackC.getContext('2d').putImageData(imC, 0, 0);
    sigilC.getContext('2d').putImageData(imS, 0, 0);
    const tmp = mk(GW, GW);
    return { base, crack: crackC, sigil: sigilC, tmp, tctx: tmp.getContext('2d'), half: HALF, GW, spots, edgeR: R_EDGE };
  }

  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.base, Math.round(ax - F.half), Math.round(ay - F.half), F.GW * PX, F.GW * PX);
  }

  /** Brasa nas rachaduras e no brasão. st: crackR/crackA, sigilR/sigilA (raio px e alfa), pulses [{r,w,a}], soft. */
  function drawFloorGlow(ctx, F, ax, ay, st) {
    const ox = Math.round(ax - F.half), oy = Math.round(ay - F.half), g = F.tctx, GW = F.GW, c = GW / 2;
    const soft = (st.soft || 40);
    const layer = (src, R, a) => {
      if (a < 0.01 || R <= 1) return;
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, GW, GW);
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'destination-in';
      const Rc = R / PX, sc = soft / PX;
      const gr = g.createRadialGradient(c, c, 0, c, c, Rc);
      gr.addColorStop(clamp(1 - sc / Rc, 0, 0.999), 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, GW, GW);
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.drawImage(F.tmp, ox, oy, GW * PX, GW * PX);
    };
    const ring = (src, r, w, a) => {
      if (a < 0.01) return;
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.clearRect(0, 0, GW, GW);
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'destination-in';
      const R0 = (r + w) / PX;
      const gr = g.createRadialGradient(c, c, 0, c, c, R0);
      gr.addColorStop(clamp((r - w) / (r + w), 0, 0.998), 'rgba(0,0,0,0)');
      gr.addColorStop(clamp(r / (r + w), 0.001, 0.999), 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, GW, GW);
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.drawImage(F.tmp, ox, oy, GW * PX, GW * PX);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = false;
    layer(F.crack, st.crackR, st.crackA);
    layer(F.sigil, st.sigilR, st.sigilA);
    if (st.pulses) for (const p of st.pulses) { ring(F.crack, p.r, p.w, p.a); ring(F.sigil, p.r, p.w, p.a * 0.8); }
    ctx.restore();
  }

  /* ================= anéis de calor (chão) ================= */
  function drawHeatRing(ctx, x, y, R, a, thick) {
    if (a < 0.02 || R < 2) return;
    const n = Math.max(24, Math.ceil(TAU * R / PX * 0.85));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU;
      const front = 0.65 + 0.35 * Math.sin(ang);
      const hv = hash(i, Math.round(R / 6), 81);
      const col = hv < 0.14 ? '#fff4c8' : hv < 0.6 ? '#ffb84a' : '#ff6a1e';
      cell(ctx, x + Math.cos(ang) * R, y + Math.sin(ang) * R * 0.78, col, a * front * (0.65 + hv * 0.35), thick || 2);
    }
    ctx.restore();
  }

  /* ================= brasas ao léu ================= */
  function drawEmbers(ctx, ax, ay, F, I, now) {
    if (I <= 0.01 || !F.spots.length) return;
    const N = 120, n = Math.floor(N * clamp(I, 0, 1));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const sp = F.spots[Math.floor(hash(i, 1, 7) * F.spots.length)];
      const period = 2.6 + hash(i, 2, 7) * 2.8;
      const ph = (now / period + hash(i, 3, 7)) % 1;
      const age = ph * period;
      const x = ax + sp[0] + Math.sin(now * 1.1 + i) * (3 + age * 4);
      const y = ay + sp[1] - age * (15 + hash(i, 4, 7) * 19) - ph * ph * 10;
      const a = Math.pow(Math.sin(Math.PI * ph), 0.8) * 0.92;
      cell(ctx, x, y, ph < 0.3 ? '#fff0a8' : ph < 0.62 ? '#ffb03a' : '#ff5a1a', a, hash(i, 5, 7) < 0.16 ? 2 : 1);
    }
    ctx.restore();
  }

  /* ================= chama da juba, placa e ondas de calor ================= */
  /** Coroa de chamas que se ergue em volta da cabeça. (x,y) = pés. k 0..1 = altura, boost = rugido. */
  function drawMane(ctx, x, y, bh, now, k, boost) {
    if (k < 0.02) return;
    const hx = x, hy = y - bh * 0.7;
    const NT = 13;
    ctx.save();
    for (let i = 0; i < NT; i++) {
      const f = i / (NT - 1) - 0.5;                    // -0.5..0.5
      const ang = f * 2.35;                             // arco
      const bx = hx + Math.sin(ang) * bh * 0.4;
      const by = hy - Math.cos(ang) * bh * 0.16 + Math.abs(f) * bh * 0.06;
      const flick = 0.74 + 0.26 * Math.sin(now * 7.3 + i * 1.9) * Math.sin(now * 3.1 + i);
      const Hc = Math.round((bh * 0.34 * (1 - Math.abs(f) * 0.7) + 4) * k * (1 + boost * 0.65) * flick / PX);
      const wc = Math.max(1.4, (bh * 0.05 / PX) * (1 - Math.abs(f) * 0.4) * (1 + boost * 0.3));
      const lean = Math.sin(ang) * 0.7 + Math.sin(now * 2.2 + i) * 0.25;
      for (let r = 0; r < Hc; r++) {
        const p = r / Hc;
        const hw = wc * Math.pow(1 - p, 0.8) + (r === 0 ? 0.5 : 0);
        const sway = Math.sin(now * 5 + i * 1.3 + p * 3.2) * p * 2.2 + lean * r;
        const x0 = Math.round(bx / PX + sway - hw), x1 = Math.round(bx / PX + sway + hw);
        for (let xx = x0; xx <= x1; xx++) {
          const dcen = Math.abs(xx - (bx / PX + sway)) / Math.max(0.5, hw);
          let col;
          if (p < 0.28 && dcen < 0.45) col = '#fff3b8';
          else if (p < 0.55 && dcen < 0.62) col = '#ffd45a';
          else if (p < 0.78 && dcen < 0.85) col = '#ff9526';
          else col = p > 0.82 ? '#b82a10' : '#e4421a';
          const a = (p > 0.85 ? (1 - p) / 0.15 : 1) * 0.92;
          cell(ctx, xx * PX, by - r * PX, col, a, 1);
        }
      }
    }
    // luz da juba sobre o rosto
    glow(ctx, hx, hy, bh * 0.75, bh * 0.58, k * (0.42 + boost * 0.35), 'rgba(255,200,100,0.7)', 'rgba(255,90,24,0.24)');
    ctx.restore();
  }

  /** A placa do rosto reflete a luz vermelha do chão. */
  function drawFaceLight(ctx, x, y, bh, a, now) {
    if (a < 0.02) return;
    const pu = 0.78 + 0.22 * Math.sin(now * 3.4);
    glow(ctx, x, y - bh * 0.62, bh * 0.3, bh * 0.24, a * pu, 'rgba(255,70,40,0.95)', 'rgba(220,30,14,0.3)');
  }

  /** Linhas de ar trêmulo subindo ao redor da cabeça. */
  function drawHeatWaves(ctx, x, y, bh, now, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const bx = x + (i / 8 - 0.5) * bh * 1.1;
      const ph = (now * 0.55 + hash(i, 1, 91)) % 1;
      const hgt = bh * (0.7 + hash(i, 2, 91) * 0.45);
      const nRows = Math.floor(hgt / PX);
      for (let r = 0; r < nRows; r += 1) {
        const p = r / nRows;
        if (((r + Math.floor(ph * 14)) % 6) > 2) continue;
        const xx = bx + Math.sin(p * 9 + now * 3.8 + i * 1.7) * (2 + p * 5);
        cell(ctx, xx, y - bh * 0.5 - r * PX, p < 0.5 ? '#ffe0a0' : '#ffb870', a * (1 - p) * 0.4, 1);
      }
    }
    ctx.restore();
  }

  /** Brasas que saltam do focinho na bufada. u = 0..1 do evento. */
  function drawSnort(ctx, x, y, bh, u, now) {
    if (u <= 0 || u >= 1) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const nx = x, ny = y - bh * 0.34;
    for (let i = 0; i < 22; i++) {
      const ang = (hash(i, 1, 93) - 0.5) * 1.7 + Math.PI / 2;
      const sp = 24 + hash(i, 2, 93) * 70;
      const age = u * 0.9;
      const px = nx + Math.cos(ang) * sp * age * (hash(i, 3, 93) < 0.5 ? -1 : 1) * 0.9;
      const py = ny + Math.sin(ang) * sp * age * 0.6 - age * 16;
      const a = (1 - u) * 0.9;
      cell(ctx, px, py, u < 0.35 ? '#fff0b0' : u < 0.65 ? '#ffb040' : '#ff6a20', a, hash(i, 4, 93) < 0.3 ? 2 : 1);
    }
    glow(ctx, nx, ny, bh * 0.5, bh * 0.32, (1 - u) * 0.5, 'rgba(255,200,120,0.8)', 'rgba(255,100,30,0.2)');
    ctx.restore();
  }

  /* ================= palácio de cristal (miragem) ================= */
  let palaceCache = null;
  function makePalace() {
    if (palaceCache) return palaceCache;
    const W = 150, H = 214;
    const shards = [
      { cx: 60, by: H - 30, w: 4, h: 142, lean: -2, tip: 0.35 },
      { cx: 90, by: H - 30, w: 4, h: 134, lean: 2, tip: 0.35 },
      { cx: 20, by: H - 30, w: 7, h: 80, lean: -9, tip: 0.32 },
      { cx: 130, by: H - 30, w: 7, h: 86, lean: 10, tip: 0.32 },
      { cx: 44, by: H - 30, w: 9.5, h: 122, lean: -5, tip: 0.3 },
      { cx: 106, by: H - 30, w: 9.5, h: 118, lean: 5, tip: 0.3 },
      { cx: 75, by: H - 30, w: 12.5, h: 180, lean: 0, tip: 0.3 }
    ];
    const grid = raster(W, H, shards, 77, 0);
    const g = grid.g;
    const set = (x, y, t) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = t; };
    // pontes entre as torres
    for (const [y, x0, x1] of [[H - 96, 49, 70], [H - 96, 80, 101], [H - 70, 26, 40], [H - 70, 110, 124], [H - 130, 63, 71]]) {
      for (let x = x0; x <= x1; x++) { set(x, y, 5); set(x, y + 1, 3); set(x, y + 2, 2); if ((x & 3) === 0) set(x, y - 1, 4); }
    }
    // base: bloco com ameias, arcos e degraus
    const by0 = H - 32;
    for (let y = by0; y < H; y++) for (let x = 10; x <= 140; x++) {
      let t = 3;
      if (y === by0) t = 7; else if (y < by0 + 3) t = 5; else if (x < 13) t = 6; else if (x > 137) t = 1;
      if (hash(x, y, 5) < 0.04) t += 1;
      set(x, y, clamp(t, 1, 8));
    }
    for (let x = 10; x <= 140; x += 6) { set(x, by0 - 1, 5); set(x + 1, by0 - 1, 5); set(x, by0 - 2, 6); set(x + 1, by0 - 2, 4); }
    const wins = [];
    for (const cx of [26, 50, 75, 100, 124]) {
      const aw = cx === 75 ? 9 : 7, ah = cx === 75 ? 24 : 18;
      for (let y = H - ah; y < H; y++) {
        const wy = H - 1 - y;
        let hw = aw;
        if (wy > ah - aw) hw = Math.sqrt(Math.max(0, aw * aw - (wy - (ah - aw)) * (wy - (ah - aw))));
        for (let x = Math.ceil(cx - hw); x <= Math.floor(cx + hw); x++) set(x, y, 1);
      }
      wins.push([cx - 1, H - ah + 6, 3, 8, cx]);
      for (let s = 0; s < 3; s++) for (let x = cx - aw - 4 - s * 3; x <= cx + aw + 4 + s * 3; x++) if (H - 1 - s >= 0 && cx === 75) set(x, H - 1 - s, 4 - (s & 1));
    }
    for (const [x, y] of [[75, 55], [75, 85], [75, 115], [44, 100], [44, 70], [106, 98], [106, 66], [20, 135], [130, 128], [60, 108], [90, 112], [20, 118], [130, 112]]) wins.push([x - 1, y, 2, 5, x + y]);
    const cold = paintGrid(grid, GHOST_RGB), warm = paintGrid(grid, WARM_RGB);
    palaceCache = { W, H, canvas: cold, warm, wins };
    return palaceCache;
  }

  /** Miragem: tiras horizontais deslocadas e piscando (instável) que se desfaz de cima para baixo. */
  function drawPalace(ctx, P, cx, baseY, k, now, glitch, dis) {
    if (k < 0.01) return;
    const left = cx - P.W * PX / 2, top = baseY - P.H * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    glow(ctx, cx, top + P.H * PX * 0.58, P.H * PX * 0.5, P.H * PX * 0.46, k * 0.22, 'rgba(255,196,110,0.55)', 'rgba(220,90,30,0.14)');
    const sh = 4, fl = Math.floor(now * 6);
    for (let y0 = 0; y0 < P.H; y0 += sh) {
      const row = y0 / sh, yn = y0 / P.H;
      const thr = hash(row, 5, 97) * 0.42 + yn * 0.58;
      if (dis > thr) continue;
      const burst = hash(row, fl, 98) < 0.14 * glitch ? 1 : 0;
      const dx = (Math.sin(now * 2.3 + row * 0.21) * 1.4 + burst * (hash(row, fl, 99) - 0.5) * 18) * glitch;
      let a = k * lerp(1, 0.5, yn * 0.9) * (1 - glitch * 0.18 + glitch * 0.18 * Math.sin(now * 13 + row * 1.7));
      if (dis > thr - 0.1) a *= clamp((thr - dis) / 0.1, 0, 1);
      if (a < 0.01) continue;
      ctx.globalAlpha = Math.min(0.62, a * 0.7);
      ctx.drawImage(P.canvas, 0, y0, P.W, sh, Math.round(left + dx), Math.round(top + y0 * PX), P.W * PX, sh * PX);
      if (glitch > 0.05) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.3, a * 0.34 * glitch * (burst ? 1.6 : 1));
        ctx.drawImage(P.warm, 0, y0, P.W, sh, Math.round(left + dx + 3), Math.round(top + y0 * PX), P.W * PX, sh * PX);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const w of P.wins) {
      const yn = w[1] / P.H;
      if (dis > yn * 0.58 + 0.25) continue;
      const fl2 = 0.45 + 0.55 * hash(Math.floor(now * 3 + w[4] * 0.37), w[4], 100);
      ctx.globalAlpha = k * fl2 * 0.75;
      ctx.fillStyle = '#ffd477';
      ctx.fillRect(Math.round(left + w[0] * PX), Math.round(top + w[1] * PX), w[2] * PX, w[3] * PX);
    }
    ctx.restore();
  }

  /* ================= sobreposição de tela ================= */
  /** o.dark (escuro), o.desat (cores drenadas), o.warm (brasa na borda), o.flash (clarão dourado). */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.desat > 0.01) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = clamp(o.desat, 0, 1);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    if (o.dark > 0.01) {
      const d = clamp(o.dark, 0, 1);
      const g = ctx.createRadialGradient(w / 2, h * 0.47, Math.min(w, h) * 0.18, w / 2, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, `rgba(8,4,10,${(d * 0.5).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(8,4,10,${(d * 0.82).toFixed(3)})`);
      g.addColorStop(1, `rgba(3,1,5,${Math.min(1, d * 1.08).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.warm > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(255,120,30,0)');
      g.addColorStop(1, `rgba(120,28,6,${clamp(o.warm * 0.55, 0, 0.6).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalAlpha = clamp(o.flash, 0, 0.6);
      ctx.fillStyle = '#ffd890';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    hash, smooth, glow, cell,
    makeCrystal, makeStump, drawCrystal, drawStump, drawStumpGlow, drawCrystalMotes, buildSil,
    makeFloor, drawFloorBase, drawFloorGlow, drawHeatRing, drawEmbers,
    drawMane, drawFaceLight, drawHeatWaves, drawSnort,
    makePalace, drawPalace, drawGrade
  };
})();
