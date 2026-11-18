/* ============ mew-fx.js — pixel art procedural do Mew na fenda ============
 * "A Presença Impossível": Santuário Psíquico, uma câmara circular de pedra antiga.
 * Piso de placas em setores (roxo e cinza), linhas circulares gravadas quase apagadas
 * (medalhão com trevo central, anéis, pinos nas juntas) que acendem quando a onda passa;
 * cristais rosa em aglomerados facetados com reflexos; blocos baixos de pedra com runas;
 * esfera de vidro rosa; partículas que flutuam e param no ar; poeira que sobe; imagens
 * (cópias) do Mew; trajetória do voo; iluminação por mapa de luz (o escuro "abre" onde
 * há luz). Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, cristais,
 * blocos) são feitas uma vez; o resto sai de funções do tempo, para o debugSeek do
 * rift-boss.js poder pular para qualquer instante.
 */
G.MewFX = (() => {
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
  const u32 = h => {
    const n = parseInt(h.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  };

  function blit(ctx, c, x, y) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x / PX) * PX, Math.round(y / PX) * PX, c.width * PX, c.height * PX);
  }
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    ctx.fillRect(sn(x), sn(y), s, s);
  }

  /* ---------------- paletas ---------------- */
  const PU = ['#0b0814', '#150f24', '#201833', '#2d2247', '#3d2f5e', '#51417a', '#6a5896', '#8873b4'];
  const SL = ['#0d0c14', '#17161f', '#22212c', '#2f2e3b', '#403f4f', '#545265', '#6e6c80', '#8c8a9e'];
  const PK = ['#1c0a2c', '#38144c', '#5a2070', '#82308f', '#ad4699', '#da64b3', '#ff90cd', '#ffc4e6', '#fff0fa'];
  const PU32 = PU.map(u32), SL32 = SL.map(u32), PK32 = PK.map(u32);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (X, Y) => (BAYER[(Y & 3) * 4 + (X & 3)] + 0.5) / 16;

  /** Brilho em degraus (pixel art): elipses concentrentas somadas. rgb = 'r,g,b'. */
  function pixGlow(ctx, x, y, rx, ry, a, rgb, steps) {
    if (a <= 0.012 || rx < 2) return;
    const n = steps || 4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgb(${rgb})`;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n;
      ctx.globalAlpha = clamp(a / n * 1.15, 0, 1);
      ctx.beginPath();
      ctx.ellipse(sn(x), sn(y), Math.max(PX, sn(rx * k)), Math.max(PX, sn(ry * k)), 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  /** Brilho macio (gradiente), para luz que passa do pixel art. */
  function softGlow(ctx, x, y, rx, ry, a, c0, c1) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, c0 || 'rgba(255,190,235,0.9)');
    g.addColorStop(0.45, c1 || 'rgba(220,90,190,0.24)');
    g.addColorStop(1, 'rgba(120,40,160,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /** Estrela de quatro pontas em células. */
  function sparkle(ctx, x, y, len, a, color) {
    if (a <= 0.02) return;
    const col = color || '#ffd8f2';
    cell(ctx, x - PX / 2, y - PX / 2, '#ffffff', a, 1);
    for (let i = 1; i <= len; i++) {
      const al = a * (1 - i / (len + 1)) * 0.9;
      cell(ctx, x - PX / 2 + i * PX, y - PX / 2, col, al, 1);
      cell(ctx, x - PX / 2 - i * PX, y - PX / 2, col, al, 1);
      cell(ctx, x - PX / 2, y - PX / 2 + i * PX, col, al, 1);
      cell(ctx, x - PX / 2, y - PX / 2 - i * PX, col, al, 1);
    }
    if (len >= 3) {
      cell(ctx, x - PX / 2 + PX, y - PX / 2 + PX, col, a * 0.5, 1);
      cell(ctx, x - PX / 2 - PX, y - PX / 2 - PX, col, a * 0.5, 1);
    }
    ctx.globalAlpha = 1;
  }

  /* ================= piso do santuário ================= */
  const RB = [0, 1.75, 3.55, 5.75, 8.1, 10.1, 10.78];
  const RN = [0, 8, 12, 16, 22];
  const ROFF = [0, 0.31, 0.12, 0.47, 0.2];
  const GROOVES = [2.65, 4.65, 6.95, 9.1];
  /** Grupos de brilho (anéis de r0 a r1 em tiles): 0 = medalhão com trevo. */
  const GROUPS = [
    { r0: 0, r1: 1.9 }, { r0: 2.2, r1: 3.1 }, { r0: 3.25, r1: 3.85 }, { r0: 4.2, r1: 5.1 },
    { r0: 5.45, r1: 6.05 }, { r0: 6.5, r1: 7.4 }, { r0: 8.65, r1: 9.55 }
  ];
  const LX = -0.55, LY = -0.83;

  function makeFloor(ts) {
    const half = Math.ceil(ts * 10.85), S = half * 2, GW = S / PX;
    const base = mk(GW, GW), glw = mk(GW, GW);
    const bi = base.getContext('2d').createImageData(GW, GW), gi = glw.getContext('2d').createImageData(GW, GW);
    const bp = new Uint32Array(bi.data.buffer), gp = new Uint32Array(gi.data.buffer);
    const N = GW * GW;
    const Lf = new Float32Array(N), ramp = new Uint8Array(N), ins = new Uint8Array(N), dir = new Uint32Array(N), crack = new Uint8Array(N);
    const edgeR = ts * 10.78;
    const cs = PX / ts; // célula em tiles
    const G_CORE = u32('#ffe6f8'), G_MID = u32('#ff7ccd'), G_SOFT = u32('#a02a80');
    const INLAY = ['#3a2760', '#43306b', '#3f2b66'].map(u32), BORDER = u32('#120d1f');
    const setDirect = (X, Y, c, g) => {
      if (X < 0 || Y < 0 || X >= GW || Y >= GW) return;
      const i = Y * GW + X;
      if (!ins[i]) return;
      dir[i] = c;
      if (g) gp[i] = g;
    };
    /** Linha gravada circular: devolve a classe da célula e preenche o brilho. */
    const groove = (i, X, Y, Rt, rg, rx, ry) => {
      const dr = Math.abs(Rt - rg) * ts / PX;
      if (dr >= 1.9) return 0;
      if (dr < 0.6) { dir[i] = INLAY[(X + Y) % 3]; gp[i] = G_CORE; return 1; }
      if (dr < 1.2) { dir[i] = BORDER; gp[i] = G_MID; return 1; }
      gp[i] = G_SOFT;
      const side = Rt > rg ? 1 : -1;
      return side * (rx * 0.55 + ry * 0.83) > 0 ? 2 : 3;
    };
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - half, y = (Y + 0.5) * PX - half;
        const R = Math.hypot(x, y);
        if (R > edgeR) continue;
        const i = Y * GW + X;
        ins[i] = 1;
        const Rt = R / ts;
        let th = Math.atan2(y, x); if (th < 0) th += TAU;
        const rx = x / (R || 1), ry = y / (R || 1);
        const glob = (-x * 0.5 - y * 0.8) / half * 0.55;
        const hv = hash(X, Y, 9);
        let L, rp = 0, bev = 0;
        const b = Rt < RB[1] ? 0 : Rt < RB[2] ? 1 : Rt < RB[3] ? 2 : Rt < RB[4] ? 3 : Rt < RB[5] ? 4 : 5;
        if (b === 0) {
          L = 2.55 + (RB[1] - Rt) * 0.22 + glob + (vnoise(X * 0.09, Y * 0.09, 4) - 0.5) * 0.55 + (hv - 0.5) * 0.35;
          rp = 0;
          for (const rg of [0.95, 1.45]) {
            const g = groove(i, X, Y, Rt, rg, rx, ry);
            if (g === 2) L += 1.1; else if (g === 3) L -= 0.7;
          }
          // trevo central: três círculos que se cruzam
          for (let k = 0; k < 3; k++) {
            const a = -Math.PI / 2 + k * TAU / 3;
            const cx = Math.cos(a) * 0.3 * ts, cy = Math.sin(a) * 0.3 * ts;
            const dd = Math.abs(Math.hypot(x - cx, y - cy) / ts - 0.36) * ts / PX;
            if (dd < 0.6) { dir[i] = INLAY[(X * 3 + Y) % 3]; gp[i] = G_CORE; } else if (dd < 1.2 && !dir[i]) { dir[i] = BORDER; gp[i] = G_MID; }
          }
          if (Rt < 0.08) { dir[i] = u32('#6a4a9a'); gp[i] = G_CORE; }
          // dentes entre os anéis do medalhão
          for (let k = 0; k < 8; k++) {
            const a = k * Math.PI / 4 + Math.PI / 8;
            let df = Math.abs(((th - a + Math.PI * 3) % TAU) - Math.PI);
            if (Rt > 1.5 && Rt < 1.72 && df < 0.05 / Math.max(0.5, Rt)) { dir[i] = INLAY[0]; gp[i] = G_MID; }
          }
        } else if (b === 5) {
          const v = (Rt - RB[5]) / (RB[6] - RB[5]);
          L = 2.5 - v * 1.0 + glob + (vnoise(X * 0.12, Y * 0.12, 6) - 0.5) * 0.6 + (hv - 0.5) * 0.4;
          rp = 1;
          const a2 = th / TAU * 70, us = a2 - Math.floor(a2);
          if (Math.min(us, 1 - us) * (TAU / 70) * R / PX < 0.8) L = 0.5;
          if (Rt < RB[5] + 0.055) L = 3.3 + 2.4 * Math.max(0, rx * 0.55 + ry * 0.83);
          else if (Rt < RB[5] + 0.1) L -= 0.8;
          if (Rt > 10.55) L -= 1.4;
        } else {
          const n = RN[b];
          const a = th / TAU * n + ROFF[b];
          const s = Math.floor(a), u = a - s;
          const sec = ((s % n) + n) % n;
          const span = RB[b + 1] - RB[b];
          const v = (Rt - RB[b]) / span;
          const du = Math.min(u, 1 - u) * (TAU / n) * R / PX, dv = Math.min(v, 1 - v) * span * ts / PX;
          const id = (b * 101 + sec * 7) | 0;
          rp = hash(id, 3, 3) < 0.56 ? 0 : 1;
          L = 3.05 + (hash(id, 4, 4) - 0.5) * 1.1 + glob + (vnoise(X * 0.07, Y * 0.07, 3) - 0.5) * 1.0
            + (vnoise(X * 0.28, Y * 0.28, 5) - 0.5) * 0.55 + (hv - 0.5) * 0.4 + (hash(id, 5, 5) - 0.5) * 0.9 * (u - 0.5);
          if (Rt > 9.4) L -= (Rt - 9.4) * 0.9;
          let ex = 0, ey = 0;
          if (du < dv) { const sg = u < 0.5 ? -1 : 1; ex = -Math.sin(th) * sg; ey = Math.cos(th) * sg; }
          else { const sg = v < 0.5 ? -1 : 1; ex = rx * sg; ey = ry * sg; }
          const edge = Math.min(du, dv);
          if (edge < 1.0) L = 0.35;
          else if (edge < 2.3) {
            const lit = ex * LX * -1 + ey * LY * -1;
            const f = 1 - (edge - 1) / 1.3;
            if (lit > 0.25) L += 1.55 * f; else if (lit < -0.25) L -= 0.95 * f;
          }
          for (const rg of GROOVES) {
            const g = groove(i, X, Y, Rt, rg, rx, ry);
            if (g === 2) L += 1.0; else if (g === 3) L -= 0.7;
          }
        }
        if (hv > 0.985) L += 1.3; else if (hv < 0.02) L -= 1.1;
        Lf[i] = L;
        ramp[i] = rp;
      }
    }
    // pinos nas juntas dos anéis
    const stud = (rt, n, off) => {
      for (let k = 0; k < n; k++) {
        const a = (k - off) / n * TAU;
        const cx = Math.round((Math.cos(a) * rt * ts + half) / PX), cy = Math.round((Math.sin(a) * rt * ts + half) / PX);
        [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy], j) => setDirect(cx + dx, cy + dy, j === 0 ? u32('#7a55b0') : u32('#4d3478'), j === 0 ? G_CORE : G_MID));
      }
    };
    stud(RB[2], RN[2], ROFF[2]);
    stud(RB[3], RN[3], ROFF[3]);
    // rachaduras
    const rr = rng(1109);
    const walk = (X, Y, ang, len, depth) => {
      for (let s = 0; s < len; s++) {
        X += Math.cos(ang) * 1.0; Y += Math.sin(ang) * 1.0;
        ang += (rr() - 0.5) * 0.8;
        const xi = Math.round(X), yi = Math.round(Y);
        if (xi < 0 || yi < 0 || xi >= GW || yi >= GW) return;
        const i = yi * GW + xi;
        if (!ins[i] || dir[i]) continue;
        crack[i] = 1;
        if (depth < 2 && rr() < 0.045) walk(X, Y, ang + (rr() < 0.5 ? 1 : -1) * (0.5 + rr() * 0.6), Math.floor(len * 0.5), depth + 1);
      }
    };
    for (let k = 0; k < 20; k++) {
      const a = rr() * TAU, r = (1.9 + rr() * 7.9) * ts;
      walk(Math.cos(a) * r / PX + GW / 2, Math.sin(a) * r / PX + GW / 2, rr() * TAU, 10 + Math.floor(rr() * 34), 0);
    }
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const i = Y * GW + X;
        if (!ins[i]) continue;
        if (crack[i]) Lf[i] = 0.4;
        else if (X > 0 && Y > 0 && crack[i - GW - 1]) Lf[i] += 0.9;
      }
    }
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const i = Y * GW + X;
        if (!ins[i]) continue;
        if (dir[i]) { bp[i] = dir[i]; continue; }
        const idx = clamp(Math.floor(Lf[i] + bay(X, Y)), 0, 7);
        bp[i] = (ramp[i] ? SL32 : PU32)[idx];
      }
    }
    base.getContext('2d').putImageData(bi, 0, 0);
    glw.getContext('2d').putImageData(gi, 0, 0);
    return { canvas: base, glow: glw, half, GW, ts };
  }

  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.canvas, Math.round(ax - F.half), Math.round(ay - F.half), F.GW * PX, F.GW * PX);
  }
  /** Acende as linhas gravadas do grupo g (anel) com alpha a. */
  function drawFloorGroup(ctx, F, ax, ay, g, a) {
    if (a <= 0.015) return;
    const G0 = GROUPS[g], ts = F.ts;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, G0.r1 * ts, 0, TAU);
    if (G0.r0 > 0) ctx.arc(ax, ay, G0.r0 * ts, 0, TAU, true);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.drawImage(F.glow, Math.round(ax - F.half), Math.round(ay - F.half), F.GW * PX, F.GW * PX);
    ctx.restore();
  }
  /** Faixa de luz da onda: cresce com o raio R (px), de dentro para fora. */
  function drawWaveBand(ctx, ax, ay, ts, R, a, lilac) {
    if (a <= 0.01 || R < 2) return;
    const r0 = Math.max(0, R - ts * 1.7);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(ax, ay, r0, ax, ay, R + ts * 0.25);
    const c = lilac ? ['150,120,255', '205,185,255'] : ['255,110,200', '255,170,230'];
    g.addColorStop(0, `rgba(${c[0]},0)`);
    g.addColorStop(0.7, `rgba(${c[0]},0.22)`);
    g.addColorStop(0.93, `rgba(${c[1]},0.5)`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ax, ay, R + ts * 0.25, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ================= cristais ================= */
  const CW = 36, CH = 52;
  const cryCache = {};
  function crystalBuild(key) {
    const r = rng(key * 977 + 31);
    const N = CW * CH;
    const kind = new Uint8Array(N), Lf = new Float32Array(N), em = new Float32Array(N), face = new Int8Array(N).fill(-1), pid = new Int8Array(N).fill(-1);
    const tips = [];
    const Yb = CH - 9;
    const mcx = 17 + Math.round((r() - 0.5) * 3);
    const mh = 37 + Math.round(r() * 5), mhw = 6 + (r() < 0.5 ? 0 : 1);
    const prisms = [
      { cx: mcx - 10 - Math.round(r() * 2), h: 21 + Math.round(r() * 7), hw: 4, lean: -2 - Math.round(r() * 2), tip: 7 },
      { cx: mcx + 10 + Math.round(r() * 2), h: 17 + Math.round(r() * 8), hw: 4, lean: 2 + Math.round(r() * 2), tip: 6 },
      { cx: mcx, h: mh, hw: mhw, lean: (r() - 0.5) * 4, tip: 10, main: 1 },
      { cx: mcx - 5 - Math.round(r()), h: 11 + Math.round(r() * 3), hw: 3, lean: -1, tip: 5, low: 1 },
      { cx: mcx + 6 + Math.round(r()), h: 8 + Math.round(r() * 3), hw: 2.5, lean: 1, tip: 4, low: 1 }
    ];
    let mainFace = null;
    prisms.forEach((p, pi) => {
      const topY = Yb - p.h;
      for (let y = topY; y <= Yb; y++) {
        const tt = y - topY, yp = tt / p.h;
        const hwy = tt < p.tip ? p.hw * Math.pow(tt / p.tip, 0.8) : p.hw * (1 - 0.06 * (tt - p.tip) / Math.max(1, p.h - p.tip));
        const cxy = p.cx + p.lean * (1 - yp);
        const x0 = Math.floor(cxy - hwy), x1 = Math.ceil(cxy + hwy);
        for (let x = x0; x <= x1; x++) {
          if (x < 0 || x >= CW || y < 0 || y >= CH) continue;
          const u = (x + 0.5 - cxy) / Math.max(0.5, hwy);
          if (Math.abs(u) > 1) continue;
          const f = u < -0.34 ? 0 : u > 0.34 ? 2 : 1;
          const i = y * CW + x;
          let L = [4.5, 3.7, 2.4][f] + 1.25 * (1 - yp) - 1.4 * smooth((yp - 0.62) / 0.38)
            + 1.0 * Math.max(0, 1 - Math.abs(u + 0.15) * 1.8) * (1 - yp * 0.6) + (bay(x, y) - 0.5) * 0.9;
          if (tt === p.tip) L += 1.1;
          if (x === x0 && yp < 0.85) L = 6.3;
          if (x === x1 && Math.abs(u) > 0.7) L = 1.3;
          kind[i] = 1; Lf[i] = L; face[i] = f; pid[i] = pi;
          em[i] = clamp(0.4 + 0.55 * (1 - yp) + (f === 0 ? 0.12 : 0) + (Math.abs(u) < 0.3 ? 0.2 : 0), 0, 1);
        }
      }
      tips.push([p.cx + p.lean, topY]);
      if (p.main) mainFace = { x: p.cx - 2, y: topY + p.tip + 2, w: 5, h: Math.min(17, p.h - p.tip - 9) };
      // fraturas internas claras
      for (let k = 0; k < 2 && !p.low; k++) {
        let fx = p.cx - p.hw * 0.4 + r() * p.hw * 0.8, fy = topY + p.tip + 2 + r() * (p.h - p.tip - 14);
        const len = 3 + Math.floor(r() * 4);
        for (let s = 0; s < len; s++) {
          const xi = Math.round(fx), yi = Math.round(fy), i = yi * CW + xi;
          if (xi >= 0 && xi < CW && yi >= 0 && yi < CH && kind[i] === 1 && pid[i] === pi) { Lf[i] += 1.5; em[i] = 1; }
          fx += 0.8; fy -= 0.6;
        }
      }
      // brilho especular na face clara perto da ponta
      const sx = Math.round(p.cx + p.lean * 0.9 - p.hw * 0.5), sy = topY + Math.round(p.tip * 0.85);
      const si = sy * CW + sx;
      if (sx >= 0 && sx < CW && kind[si] === 1) { Lf[si] = 8.4; em[si] = 1; }
    });
    // cristais minúsculos soltos pela rocha
    [[mcx - 14, 5], [mcx + 14, 6], [mcx - 12, 3]].forEach(([sx, h], k) => {
      for (let t = 0; t < h; t++) {
        const x = sx + (k === 1 ? Math.floor(t * 0.3) : -Math.floor(t * 0.25)), y = CH - 5 - t;
        for (let w = 0; w <= (t < h - 2 ? 1 : 0); w++) {
          const xx = x + w; if (xx < 0 || xx >= CW) continue;
          const i = y * CW + xx;
          kind[i] = 1; Lf[i] = w === 0 ? 5.3 : 3.2; em[i] = 0.7; face[i] = w === 0 ? 0 : 2; pid[i] = 9 + k;
        }
      }
      tips.push([sx, CH - 5 - h]);
    });
    // arestas entre faces do mesmo prisma
    for (let y = 0; y < CH; y++) for (let x = 1; x < CW; x++) {
      const i = y * CW + x;
      if (kind[i] !== 1 || kind[i - 1] !== 1 || pid[i] !== pid[i - 1] || face[i] === face[i - 1]) continue;
      if (face[i - 1] === 0) { Lf[i] += 1.5; em[i] = Math.min(1, em[i] + 0.3); } else Lf[i] -= 1.1;
    }
    // base de rocha cobrindo o pé dos cristais
    for (let x = 2; x < CW - 2; x++) {
      const dxn = (x - CW / 2) / 15;
      if (Math.abs(dxn) > 1) continue;
      const ytop = CH - 8 + Math.round(dxn * dxn * 5 + (hash(x, key, 3) - 0.5) * 2.4);
      for (let y = ytop; y < CH; y++) {
        const i = y * CW + x;
        kind[i] = 2;
        Lf[i] = 3.3 - (y - ytop) * 0.32 - dxn * 0.55 + (hash(x, y, key) - 0.5) * 0.9 + (y === ytop ? 1.3 : 0) + (bay(x, y) - 0.5) * 0.5;
        em[i] = 0;
      }
    }
    for (let k = 0; k < 3; k++) {
      const px0 = 5 + Math.floor(r() * (CW - 12)), py0 = CH - 3 - Math.floor(r() * 2);
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) {
        const i = (py0 + dy) * CW + px0 + dx;
        if (i >= 0 && i < N) { kind[i] = 2; Lf[i] = dy === 0 ? 5.0 : 2.4; em[i] = 0; }
      }
    }
    const base = mk(CW, CH), lit = mk(CW, CH);
    const bg = base.getContext('2d'), lg = lit.getContext('2d');
    const bi = bg.createImageData(CW, CH), li = lg.createImageData(CW, CH);
    const bp = new Uint32Array(bi.data.buffer), lp = new Uint32Array(li.data.buffer);
    const OUT = u32('#180a26');
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x;
      if (!kind[i]) continue;
      const idx = clamp(Math.round(Lf[i]), 0, 8);
      if (kind[i] === 1) {
        bp[i] = PK32[idx];
        if (em[i] > 0.25) {
          const c = PK32[Math.min(8, idx + 3)];
          const a = Math.round(clamp(em[i], 0, 1) * 255);
          lp[i] = ((c & 0x00ffffff) | (a << 24)) >>> 0;
        }
      } else bp[i] = SL32[clamp(idx, 0, 7)];
    }
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y * CW + x;
      if (kind[i]) continue;
      const near = (x > 0 && kind[i - 1]) || (x < CW - 1 && kind[i + 1]) || (y > 0 && kind[i - CW]) || (y < CH - 1 && kind[i + CW]);
      if (near) bp[i] = OUT;
    }
    bg.putImageData(bi, 0, 0);
    lg.putImageData(li, 0, 0);
    return { base, lit, W: CW, H: CH, tips, face: mainFace };
  }
  function crystalGet(variant) {
    const k = ((variant | 0) % 6 + 6) % 6;
    return cryCache[k] || (cryCache[k] = crystalBuild(k));
  }
  /** Sprite base do cristal para o prop do cenário (tiles.js). */
  function crystalProp(variant) { return crystalGet(variant).base; }

  /** Desenha por cima do prop (já pintado pelo mundo) a camada acesa e brilhos nas pontas. */
  function drawCrystalLit(ctx, p, variant, lit, tone, now, tipK) {
    const c = crystalGet(variant);
    const x = Math.round(p.x - c.W * PX / 2), y = Math.round(p.y + 2 - c.H * PX);
    if (lit > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = clamp(lit, 0, 1) * 0.9;
      if (tone > 0.02) {
        ctx.filter = `hue-rotate(${Math.round(tone * 48)}deg) saturate(${(1 - tone * 0.25).toFixed(2)})`;
      }
      ctx.drawImage(c.lit, x, y, c.W * PX, c.H * PX);
      ctx.restore();
    }
    const tk = tipK == null ? 0.35 : tipK;
    c.tips.forEach(([tx, ty], i) => {
      const tw = 0.5 + 0.5 * Math.sin(now * 2.3 + i * 1.7 + variant);
      const a = clamp(tk * (0.35 + 0.65 * tw) + lit * 0.6, 0, 1);
      if (a > 0.1) sparkle(ctx, x + tx * PX + PX / 2, y + ty * PX + PX / 2, i === 2 ? 3 : 2, a, tone > 0.3 ? '#cdb8ff' : '#ffd0ee');
    });
  }

  /** Reflexos nos planos do cristal (lista de áreas em px de mundo). */
  function crystalFace(p, variant) {
    const c = crystalGet(variant);
    const f = c.face;
    if (!f) return null;
    const x = Math.round(p.x - c.W * PX / 2), y = Math.round(p.y + 2 - c.H * PX);
    return { x: x + f.x * PX, y: y + f.y * PX, w: f.w * PX, h: f.h * PX };
  }
  function crystalTop(p, variant) {
    const c = crystalGet(variant);
    const x = Math.round(p.x - c.W * PX / 2), y = Math.round(p.y + 2 - c.H * PX);
    const t = c.tips[2];
    return { x: x + t[0] * PX, y: y + t[1] * PX };
  }

  /* ================= blocos baixos de pedra ================= */
  const BW = 34, BH = 36;
  const blkCache = {};
  function blockBuild(key) {
    const r = rng(key * 613 + 7);
    const N = BW * BH;
    const Lf = new Float32Array(N), rp = new Uint8Array(N), kind = new Uint8Array(N), dir = new Uint32Array(N), litc = new Uint32Array(N);
    const TOPH = 20, FR0 = 20, FRH = 15;
    const INL = [u32('#4b3377'), u32('#563b84')], BORD = u32('#120d1f'), LITC = u32('#ff9ee0'), LITW = u32('#ffe0f6');
    const topRamp = key % 2 === 0 ? 1 : 0, frontRamp = key % 2 === 0 ? 0 : 1;
    const cham = 3;
    const set = (x, y, c, lc) => {
      if (x < 0 || y < 0 || x >= BW || y >= BH) return;
      const i = y * BW + x;
      if (!kind[i]) return;
      dir[i] = c;
      if (lc) litc[i] = lc;
    };
    // face de cima
    for (let y = 0; y < TOPH; y++) {
      for (let x = 1; x < 33; x++) {
        const lx = x - 1;
        if (lx + y < cham || (31 - lx) + y < cham) continue;
        if (key === 1 && (31 - lx) + y < 8 && hash(x, y, 77) < 0.75 + (31 - lx + y) * -0.05) continue; // lasca no canto
        if (key === 2 && lx + y < 8 && hash(x, y, 78) < 0.75 + (lx + y) * -0.05) continue;
        const i = y * BW + x;
        kind[i] = 1; rp[i] = topRamp;
        let L = 4.15 - y * 0.035 + (vnoise(x * 0.3, y * 0.3, key + 2) - 0.5) * 0.9 + (hash(x, y, key) - 0.5) * 0.4 + (bay(x, y) - 0.5) * 0.35;
        if (y < 2) L += 1.5;
        if (lx < 2) L += 1.2;
        if ((31 - lx) < 2) L -= 0.9;
        if (lx + y < cham + 2) L += 1.2;
        if (y >= TOPH - 2) L += 1.7; // beira da frente pega a luz
        Lf[i] = L;
      }
    }
    // runa gravada na face de cima
    const cx = 16.5, cy = 9.1, rx = 9.2, ry = 5.9;
    for (let y = 0; y < TOPH; y++) for (let x = 1; x < 33; x++) {
      const i = y * BW + x;
      if (kind[i] !== 1) continue;
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const ringA = Math.abs(d - 1) * rx;
      const ringB = Math.abs(d - 0.52) * rx;
      if (ringA < 0.55 || ringB < 0.5) { dir[i] = INL[(x + y) & 1]; litc[i] = LITC; }
      else if (ringA < 1.1 || ringB < 1.05) { dir[i] = BORD; litc[i] = LITC; litc[i] = 0; }
      if (d < 0.13) { dir[i] = INL[1]; litc[i] = LITW; }
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + Math.PI / 8;
        let df = Math.abs(((ang - a + Math.PI * 3) % TAU) - Math.PI);
        if (d > 0.6 && d < 0.93 && df < 0.06 / Math.max(0.6, d)) { dir[i] = INL[0]; litc[i] = LITC; }
      }
    }
    // rachaduras na face de cima
    for (let c = 0; c < 2; c++) {
      let fx = 3 + r() * 26, fy = r() * 6, ang = 0.7 + r() * 1.2;
      for (let s = 0; s < 8 + r() * 8; s++) {
        fx += Math.cos(ang); fy += Math.sin(ang); ang += (r() - 0.5) * 0.9;
        const i = Math.round(fy) * BW + Math.round(fx);
        if (i >= 0 && i < N && kind[i] === 1 && !dir[i]) Lf[i] = 0.5;
      }
    }
    // face da frente
    const jx1 = 9 + Math.floor(r() * 4), jx2 = 22 + Math.floor(r() * 3);
    const lj1 = 4 + Math.floor(r() * 3), lj2 = 15 + Math.floor(r() * 4), lj3 = 27 + Math.floor(r() * 3);
    for (let y = FR0; y < FR0 + FRH; y++) {
      const plinth = y >= FR0 + 12;
      for (let x = plinth ? 0 : 1; x < (plinth ? 34 : 33); x++) {
        const i = y * BW + x;
        kind[i] = 1; rp[i] = frontRamp;
        const fy = y - FR0;
        const course = fy < 7 ? 0 : fy < 12 ? 1 : 2;
        const stone = course === 0 ? (x < jx1 ? 0 : x < jx2 ? 1 : 2) : course === 1 ? (x < lj1 ? 3 : x < lj2 ? 4 : x < lj3 ? 5 : 6) : 7;
        let L = 3.0 - fy * 0.05 + (hash(stone, key, 21) - 0.5) * 0.8 + (vnoise(x * 0.35, y * 0.35, key + 9) - 0.5) * 0.7 + (hash(x, y, key + 3) - 0.5) * 0.4 + (bay(x, y) - 0.5) * 0.3;
        if (x === 1 || (plinth && x === 0)) L += 1.3;
        if (x >= 31 && !plinth) L -= 1.0;
        if (plinth) { L -= 0.6; if (fy === 12) L += 1.7; }
        if (fy === 7) L = 0.4;
        if (course === 0 && fy < 7 && (x === jx1 || x === jx2)) L = 0.4;
        else if (course === 0 && fy < 7 && (x === jx1 + 1 || x === jx2 + 1)) L += 0.9;
        if (course === 1 && (x === lj1 || x === lj2 || x === lj3)) L = 0.4;
        else if (course === 1 && (x === lj1 + 1 || x === lj2 + 1 || x === lj3 + 1)) L += 0.9;
        if (fy === 8 && course === 1) L += 0.8;
        if (fy === FRH - 1) L -= 0.9;
        Lf[i] = L;
      }
    }
    // faixa de glifos
    const glyph = (gx, gy, shape) => {
      let pts;
      if (shape === 0) pts = [[0, -2], [-1, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]];
      else if (shape === 1) pts = [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]];
      else if (shape === 2) pts = [[0, -2], [-1, -1], [1, -1], [-1, 0], [1, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]];
      else pts = [[0, -2], [0, -1], [0, 0], [-2, 1], [-1, 1], [1, 1], [2, 1], [0, 2]];
      pts.forEach(([dx, dy]) => set(gx + dx, gy + dy, INL[(dx + dy + 8) & 1], LITC));
    };
    const gy = FR0 + 3;
    [[8, 0], [17, 1], [26, 2]].forEach(([gx, s], k) => glyph(gx, gy, (s + key + k) % 4));
    // rachadura vertical na frente
    {
      let fx = 6 + key * 6 + Math.floor(r() * 4), fy = FR0 + 1;
      for (let s = 0; s < 10; s++) {
        const i = fy * BW + fx;
        if (kind[i] === 1 && !dir[i]) Lf[i] = 0.5;
        fy++; fx += r() < 0.4 ? (r() < 0.5 ? -1 : 1) : 0;
      }
    }
    // pintura
    const base = mk(BW, BH), lit = mk(BW, BH);
    const bg = base.getContext('2d'), lg = lit.getContext('2d');
    const bi = bg.createImageData(BW, BH), li = lg.createImageData(BW, BH);
    const bp = new Uint32Array(bi.data.buffer), lp = new Uint32Array(li.data.buffer);
    const OUT = u32('#0c0914');
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const i = y * BW + x;
      if (!kind[i]) continue;
      if (dir[i]) bp[i] = dir[i];
      else bp[i] = (rp[i] ? SL32 : PU32)[clamp(Math.floor(Lf[i] + 0.35), 0, 7)];
      if (litc[i]) lp[i] = litc[i];
    }
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const i = y * BW + x;
      if (kind[i]) continue;
      const near = (x > 0 && kind[i - 1]) || (x < BW - 1 && kind[i + 1]) || (y > 0 && kind[i - BW]) || (y < BH - 1 && kind[i + BW]);
      if (near) bp[i] = OUT;
    }
    bg.putImageData(bi, 0, 0);
    lg.putImageData(li, 0, 0);
    return { base, lit, W: BW, H: BH };
  }
  function blockGet(variant) {
    const k = ((variant | 0) % 4 + 4) % 4;
    return blkCache[k] || (blkCache[k] = blockBuild(k));
  }
  /** (cx, cy) = centro da base 2×2 tiles. lit 0..1 = brilho das runas. */
  function drawBlock(ctx, cx, cy, ts, variant, lit, now, glowA) {
    const b = blockGet(variant);
    const ox = Math.round(cx - b.W * PX / 2), oy = Math.round(cy + ts + 2 - b.H * PX);
    ctx.save();
    // sombra projetada para baixo e à direita (a luz vem de cima à esquerda)
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = '#05030a';
    ctx.beginPath();
    ctx.moveTo(cx - ts * 0.95, cy + ts - 3);
    ctx.lineTo(cx + ts * 0.98, cy + ts - 3);
    ctx.lineTo(cx + ts * 1.45, cy + ts + 12);
    ctx.lineTo(cx - ts * 0.45, cy + ts + 14);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(cx, cy + ts + 1, ts * 1.12, ts * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b.base, ox, oy, b.W * PX, b.H * PX);
    const fl = 0.78 + 0.22 * Math.sin(now * 2.2 + variant * 1.9);
    const L = clamp(lit * fl, 0, 1);
    if (L > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = L * 0.9;
      ctx.drawImage(b.lit, ox, oy, b.W * PX, b.H * PX);
    }
    ctx.restore();
    if (L > 0.12 && (glowA == null || glowA > 0)) pixGlow(ctx, cx, cy + ts * 0.2, ts * 1.6, ts * 0.9, L * 0.22 * (glowA == null ? 1 : glowA), '255,120,210', 3);
  }

  /* ================= esfera ================= */
  /**
   * Corpo da esfera de vidro rosa (parte de trás, com o interior).
   * r em px; sx, sy achatam (a esfera "se fecha"). Células de PX píxeis.
   */
  function drawOrbBody(ctx, x, y, r, a, sx, sy, t) {
    const rc = r / PX;
    if (rc < 0.6) return;
    ctx.save();
    ctx.translate(sn(x), sn(y));
    ctx.scale(sx, sy);
    const n = Math.ceil(rc);
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const dx = (i + 0.5) / rc, dy = (j + 0.5) / rc, d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        const d = Math.sqrt(d2), nz = Math.sqrt(1 - d2);
        const diff = Math.max(0, -0.42 * dx - 0.58 * dy + 0.7 * nz);
        const sw = vnoise(i * 0.33 + t * 0.7, j * 0.33 - t * 0.5, 21);
        const idx = clamp(Math.floor(2.1 + 3.0 * diff + 1.6 * (1 - d) * (0.55 + 0.6 * sw) + 1.9 * d2 * d2 + (bay(i + 20, j + 20) - 0.5)), 0, 8);
        ctx.globalAlpha = clamp((0.34 + 0.5 * d2) * a, 0, 1);
        ctx.fillStyle = PK[idx];
        ctx.fillRect(i * PX, j * PX, PX, PX);
      }
    }
    ctx.restore();
  }
  /** Reflexos por cima: borda clara, ponto de luz, reflexo lilás. */
  function drawOrbShine(ctx, x, y, r, a, sx, sy) {
    const rc = r / PX;
    if (rc < 1.4) return;
    ctx.save();
    ctx.translate(sn(x), sn(y));
    ctx.scale(sx, sy);
    const n = Math.ceil(rc);
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const dx = (i + 0.5) / rc, dy = (j + 0.5) / rc, d2 = dx * dx + dy * dy;
        if (d2 > 1 || d2 < 0.62) continue;
        const d = Math.sqrt(d2);
        const lit = -dx * 0.55 - dy * 0.83;
        if (d > 0.84 && lit > 0.2) { ctx.globalAlpha = a * clamp((lit - 0.1) * 1.3, 0, 0.85); ctx.fillStyle = '#fff4fb'; ctx.fillRect(i * PX, j * PX, PX, PX); }
        else if (d > 0.84 && lit < -0.55) { ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#c9a6ff'; ctx.fillRect(i * PX, j * PX, PX, PX); }
        else if (d > 0.93) { ctx.globalAlpha = a * 0.4; ctx.fillStyle = '#ffc4e6'; ctx.fillRect(i * PX, j * PX, PX, PX); }
      }
    }
    const spot = (ax, ay, w, h, col, al) => { ctx.globalAlpha = a * al; ctx.fillStyle = col; ctx.fillRect(Math.round(ax * rc) * PX, Math.round(ay * rc) * PX, Math.max(1, w) * PX, Math.max(1, h) * PX); };
    spot(-0.46, -0.5, Math.max(1, Math.round(rc * 0.22)), Math.max(1, Math.round(rc * 0.14)), '#ffffff', 0.95);
    spot(-0.58, -0.38, 1, Math.max(1, Math.round(rc * 0.12)), '#ffffff', 0.7);
    spot(0.36, 0.46, Math.max(1, Math.round(rc * 0.18)), 1, '#d4bcff', 0.6);
    ctx.restore();
  }

  /* ================= partículas ================= */
  function makeMotes(ts) {
    const r = rng(2203), out = [];
    for (let i = 0; i < 58; i++) {
      const a = r() * TAU, rad = Math.sqrt(r()) * 9.4 * ts;
      out.push({
        x: Math.cos(a) * rad, y: Math.sin(a) * rad, h: 3 + r() * 26,
        A: 8 + r() * 20, f1: 0.25 + r() * 0.35, f2: 0.2 + r() * 0.3, f3: 0.6 + r() * 0.9,
        p1: r() * TAU, p2: r() * TAU, p3: r() * TAU, big: r() < 0.28 ? 2 : 1,
        c: r() < 0.5 ? 0 : r() < 0.6 ? 1 : 2
      });
    }
    return out;
  }
  const MOTE_C = ['#ffc4e6', '#d9c8ff', '#fff0fa'];
  /** tau = tempo "próprio" das partículas (para no ar); a = intensidade; wave = (r px) => 0..1 elevação. */
  function drawMotes(ctx, ax, ay, plan, tau, a, bright, lift) {
    if (a <= 0.02) return;
    ctx.save();
    for (const m of plan.motes) {
      const px = ax + m.x + Math.sin(tau * m.f1 + m.p1) * m.A;
      const py = ay + m.y + Math.cos(tau * m.f2 + m.p2) * m.A * 0.55;
      const hh = m.h + Math.sin(tau * m.f3 + m.p3) * 4 + (lift ? lift(Math.hypot(m.x, m.y)) : 0);
      const tw = 0.55 + 0.45 * Math.sin(tau * 2.4 + m.p3);
      const al = clamp(a * (0.35 + 0.65 * tw) * (0.7 + bright * 0.5), 0, 1);
      cell(ctx, px, py, '#120a22', al * 0.35, 1);
      cell(ctx, px, py - hh, MOTE_C[m.c], al, m.big);
      if (m.big > 1 && al > 0.45) {
        cell(ctx, px - PX, py - hh, MOTE_C[m.c], al * 0.4, 1);
        cell(ctx, px + PX * 2, py - hh, MOTE_C[m.c], al * 0.4, 1);
        cell(ctx, px, py - hh - PX, MOTE_C[m.c], al * 0.4, 1);
      }
    }
    ctx.restore();
  }
  function makeDust(ts) {
    const r = rng(5011), out = [];
    for (let i = 0; i < 96; i++) {
      const rad = (0.9 + 8.6 * Math.pow(r(), 0.8)) * ts, a = r() * TAU;
      out.push({ r: rad, x: Math.cos(a) * rad, y: Math.sin(a) * rad * 0.98, d: r() * 0.55, sp: 14 + r() * 26, life: 1.8 + r() * 1.5, sway: 4 + r() * 8, ph: r() * TAU, big: r() < 0.3 ? 2 : 1, c: r() < 0.5 ? 0 : r() < 0.55 ? 1 : 2 });
    }
    return out;
  }
  /** Poeira e partículas que sobem depois que a onda passa. v = px/s da onda; t0 = início da onda. */
  function drawDust(ctx, ax, ay, plan, t, t0, v, a) {
    if (a <= 0.02) return;
    ctx.save();
    for (const d of plan.dust) {
      const born = t0 + d.r / v + d.d;
      const age = t - born;
      if (age < 0 || age > d.life) continue;
      const u = age / d.life;
      const al = Math.sin(Math.min(1, u * 1.15) * Math.PI) * a;
      const rise = d.sp * age * (1 - 0.25 * u);
      const x = ax + d.x + Math.sin(age * 2.1 + d.ph) * d.sway, y = ay + d.y;
      cell(ctx, x, y, '#120a22', al * 0.25, 1);
      cell(ctx, x, y - 2 - rise, MOTE_C[d.c], al, d.big);
      if (d.big > 1) cell(ctx, x, y - 2 - rise + PX * 2, MOTE_C[d.c], al * 0.35, 1);
    }
    ctx.restore();
  }

  /* ================= trajetória e plano ================= */
  function cr(p0, p1, p2, p3, u) {
    const u2 = u * u, u3 = u2 * u;
    const f = k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    return [f(0), f(1), f(2)];
  }
  function makePath(pts) {
    const S = [], n = pts.length;
    const ext = [pts[0]].concat(pts, [pts[n - 1]]);
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) S.push(cr(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], k / 24));
    S.push(pts[n - 1].slice());
    const cum = [0];
    for (let i = 1; i < S.length; i++) cum.push(cum[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
    return { S, cum, L: cum[cum.length - 1] };
  }
  function pathAt(path, d) {
    d = clamp(d, 0, path.L);
    let lo = 0, hi = path.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.cum[m] <= d) lo = m; else hi = m; }
    const span = path.cum[hi] - path.cum[lo] || 1, u = (d - path.cum[lo]) / span;
    const a = path.S[lo], b = path.S[hi];
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  }
  /** Distância percorrida: arranca rápido, segue constante, freia no fim. */
  function distAt(t, Td, L, Ta, Tb) {
    t = clamp(t, 0, Td);
    const V = L / (Td - (Ta + Tb) / 2);
    if (t < Ta) return V * t * t / (2 * Ta);
    if (t < Td - Tb) return V * (Ta / 2 + (t - Ta));
    const s = Td - t;
    return L - V * s * s / (2 * Tb);
  }

  /**
   * Plano da entrada: trajetória do voo (tiles → px, relativa ao centro da arena),
   * encontros do voo com os cristais, partículas e poeira.
   */
  function makePlan(ts, T, crystals, behind) {
    const pts = [
      [behind[0], behind[1], 24],
      [-2.8, 5.6, 8], [-7.4, 3.9, 6], [-9.2, 0.5, 9], [-8.1, -3.4, 12], [-6.0, -6.4, 16]
    ];
    // espiral para o alto em volta do centro
    const cx = 0, cy = -0.6;
    for (let k = 0; k <= 9; k++) {
      const a = -2.42 + k * 1.02, rr = 6.7 - 4.6 * k / 9;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.82, 16 + 56 * k / 9]);
    }
    // zigue-zague contornando os blocos e passando entre os cristais
    [[-2.4, -4.0, 52], [1.5, -2.9, 42], [3.8, -4.7, 36], [6.1, -2.3, 28], [5.4, 0.7, 16], [1.8, 0.8, 11],
     [-2.9, 1.0, 10], [-2.4, 4.9, 8], [3.2, 5.7, 9], [5.6, 4.0, 12], [2.4, 1.8, 16], [-0.3, -0.3, 20]
    ].forEach(p => pts.push(p));
    const path = makePath(pts);
    const dur = T.DASH_END - T.DASH;
    const plan = { ts, path, dur, motes: makeMotes(ts), dust: makeDust(ts), flashes: [], T };
    // encontros com cada cristal
    const rel = (t) => {
      const d = distAt(t - T.DASH, dur, path.L, 0.3, 1.0);
      return pathAt(path, d);
    };
    plan.flashes = crystals.map(([lx, ly]) => {
      const out = [];
      let prev = 99, prev2 = 99;
      const step = 1 / 90;
      for (let t = T.DASH; t <= T.DASH_END; t += step) {
        const p = rel(t);
        const d = Math.hypot(p[0] - lx, p[1] - (ly + 0.1));
        if (prev < prev2 && prev <= d && prev < 3.0) out.push({ t: t - step, k: 1 - prev / 3.0 });
        prev2 = prev; prev = d;
      }
      return out;
    });
    plan.pose = tt => dashPose(plan, tt);
    return plan;
  }
  /** Posição do Mew no voo, em px relativos ao centro da arena: {x, y, z, vx, vy}. */
  function dashPose(plan, t) {
    const T = plan.T, ts = plan.ts;
    const dist = tt => distAt(tt - T.DASH, plan.dur, plan.path.L, 0.3, 1.0);
    const p = pathAt(plan.path, dist(t));
    const q = pathAt(plan.path, dist(t + 0.04));
    return { x: p[0] * ts, y: p[1] * ts, z: p[2], vx: (q[0] - p[0]) * ts / 0.04, vy: (q[1] - p[1]) * ts / 0.04, vz: (q[2] - p[2]) / 0.04 };
  }

  /* ================= iluminação (mapa de luz) ================= */
  let lmC = null, lmG = null;
  /**
   * Escurece a cena e "abre" luz onde há fontes. lights: {x, y, r, a, sq, col}
   * em coordenadas de mundo; col = 'r,g,b' (acrescenta cor por cima).
   */
  function drawLighting(ctx, w, h, dark, lights, cam, tint) {
    if (dark <= 0.01 && !lights.length) return;
    const sw = Math.max(2, Math.ceil(w / 2)), sh = Math.max(2, Math.ceil(h / 2));
    if (!lmC || lmC.width !== sw || lmC.height !== sh) { lmC = mk(sw, sh); lmG = lmC.getContext('2d'); }
    const g = lmG;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, sw, sh);
    g.fillStyle = tint || '#07041a';
    g.globalAlpha = clamp(dark, 0, 0.96);
    g.fillRect(0, 0, sw, sh);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    const k = cam.scale / 2;
    const px = (wx) => (wx - cam.left() + cam._sx) * k;
    const py = (wy) => (wy - cam.top() + cam._sy) * k;
    for (const l of lights) {
      if (l.a <= 0.01) continue;
      const sx = px(l.x), sy = py(l.y), rad = l.r * k, sq = l.sq || 0.78;
      if (sx < -rad || sx > sw + rad || sy < -rad * sq || sy > sh + rad * sq) continue;
      g.save();
      g.translate(sx, sy);
      g.scale(1, sq);
      const gr = g.createRadialGradient(0, 0, rad * 0.04, 0, 0, rad);
      gr.addColorStop(0, `rgba(0,0,0,${clamp(l.a, 0, 1)})`);
      gr.addColorStop(0.4, `rgba(0,0,0,${clamp(l.a * 0.55, 0, 1)})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rad, 0, TAU);
      g.fill();
      g.restore();
    }
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    ctx.drawImage(lmC, 0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (!l.col || l.a <= 0.02) continue;
      const sx = (l.x - cam.left() + cam._sx) * cam.scale, sy = (l.y - cam.top() + cam._sy) * cam.scale;
      const rad = l.r * cam.scale * 0.8, sq = l.sq || 0.78;
      if (sx < -rad || sx > w + rad || sy < -rad * sq || sy > h + rad * sq) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, sq);
      const gr = ctx.createRadialGradient(0, 0, 1, 0, 0, rad);
      gr.addColorStop(0, `rgba(${l.col},${(clamp(l.a, 0, 1) * 0.2).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${l.col},0)`);
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    makeFloor, drawFloorBase, drawFloorGroup, drawWaveBand, GROUPS,
    crystalProp, crystalGet, drawCrystalLit, crystalFace, crystalTop,
    blockGet, drawBlock,
    drawOrbBody, drawOrbShine, drawMotes, drawDust,
    makePlan, dashPose, pathAt, distAt,
    drawLighting, pixGlow, softGlow, sparkle, cell, smooth, hash, rng
  };
})();
