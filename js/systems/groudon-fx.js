/* ============ groudon-fx.js — pixel art procedural do Groudon na fenda ============
 * "O Despertar da Terra". Arena circular numa cratera: placas largas de basalto (Voronoi) com
 * rachaduras que guardam lava fria, quatro dentes de pedra na borda, anel de rochas irregulares e
 * paisagem árida ao fundo (montanhas, terra rachada, colunas de fumaça). As rachaduras acendem em
 * faixas (espiral rumo ao centro); as quatro placas do centro se afastam e abrem uma fenda de lava
 * por onde o Groudon sobe. Também: destroços, poeira, brasas, onda do pisão, fissura da garra, nuvens
 * que se abrem, feixe de luz quente, distorção de calor e o corpo (silhueta, luz de baixo, brilho).
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas são rasterizadas uma vez; o resto é função
 * do tempo, para o debugSeek do rift-boss.js poder pular para qualquer instante.
 */
G.GroudonFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const frac = v => v - Math.floor(v);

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
  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

  /* ---------------- paleta ---------------- */
  const BS = ['#070506', '#0f0a09', '#1a1210', '#271a15', '#37251d', '#4b332a', '#634539', '#7f5a49', '#a37a63'];
  const DU = ['#2a1d17', '#3d2a20', '#57392b', '#7a5238', '#a07048', '#c89466'];
  const EM = ['#4a0a04', '#8e1a08', '#d4400e', '#ff7a1c', '#ffb04a', '#ffe3a0'];
  const BS_RGB = BS.map(hexRGB), DU_RGB = DU.map(hexRGB), EM_RGB = EM.map(hexRGB);

  /* ---------------- primitivas ---------------- */
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    ctx.fillRect(sn(x), sn(y), s, s);
  }
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(255,170,70,0.9)');
    g.addColorStop(0.45, outer || 'rgba(220,70,20,0.26)');
    g.addColorStop(1, 'rgba(160,30,10,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /** Agrupa células por cor/opacidade num Path2D: um fill por grupo em vez de um por célula. */
  class Batch {
    constructor() { this.m = new Map(); }
    add(color, a, x, y, n) {
      const q = Math.round(clamp(a, 0, 1) * 10) / 10;
      if (q <= 0) return;
      const key = color + '|' + q;
      let p = this.m.get(key);
      if (!p) { p = new Path2D(); this.m.set(key, p); }
      const w = (n || 1) * PX;
      p.rect(sn(x), sn(y), w, w);
    }
    flush(ctx) {
      for (const [k, p] of this.m) {
        const i = k.indexOf('|');
        ctx.fillStyle = k.slice(0, i);
        ctx.globalAlpha = +k.slice(i + 1);
        ctx.fill(p);
      }
      this.m.clear();
    }
  }

  /* ---------------- Voronoi (placas de basalto) ---------------- */
  function seedGrid(cs, x0, y0, nx, ny, salt) {
    const sx = new Float32Array(nx * ny), sy = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      sx[j * nx + i] = x0 + (i + 0.15 + 0.7 * hash(i, j, salt)) * cs;
      sy[j * nx + i] = y0 + (j + 0.15 + 0.7 * hash(i, j, salt + 1)) * cs;
    }
    return { cs, x0, y0, nx, ny, sx, sy };
  }
  const VR = { e: 0, k1: -1, k2: -1, sx: 0, sy: 0, nx: 0, ny: 0, d1: 0 };
  /** Célula mais próxima (k1), a segunda (k2), distância à costura (e, px) e direção até a vizinha (nx,ny). */
  function vor(g, x, y) {
    const ci = Math.floor((x - g.x0) / g.cs), cj = Math.floor((y - g.y0) / g.cs);
    let d1 = 1e12, d2 = 1e12, k1 = -1, k2 = -1;
    for (let j = cj - 1; j <= cj + 1; j++) {
      if (j < 0 || j >= g.ny) continue;
      for (let i = ci - 1; i <= ci + 1; i++) {
        if (i < 0 || i >= g.nx) continue;
        const k = j * g.nx + i, dx = g.sx[k] - x, dy = g.sy[k] - y, d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; k2 = k1; d1 = d; k1 = k; } else if (d < d2) { d2 = d; k2 = k; }
      }
    }
    VR.k1 = k1; VR.k2 = k2; VR.d1 = Math.sqrt(d1);
    if (k1 < 0 || k2 < 0) { VR.e = 99; VR.nx = 0; VR.ny = 0; VR.sx = x; VR.sy = y; return VR; }
    const ux = g.sx[k2] - g.sx[k1], uy = g.sy[k2] - g.sy[k1], L = Math.hypot(ux, uy) || 1;
    VR.e = (d2 - d1) / (2 * L);
    VR.nx = ux / L; VR.ny = uy / L;
    VR.sx = g.sx[k1]; VR.sy = g.sy[k1];
    return VR;
  }
  const LIGHT = [-0.6, -0.8];                       // a luz baixa vem de cima à esquerda

  /* ================= plano: pedrinhas, destroços, poeira, brasas, fissura da garra ================= */
  const CLAW_P0 = [1.0, 0.8];                       // onde a garra bate (tiles)
  const CLAW_RING = 8.55;
  function makePlan(ts, M) {
    const plan = { ts };
    const r = rng(8383);
    const okAng = a => Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) > 0.55;   // longe do jogador (sul)
    const pickAng = () => { let a; do { a = r() * TAU; } while (!okAng(a)); return a; };
    plan.pebble = { a: [-6.4, -5.6], c: [-2.4, -4.4], b: [0.45, 0.55] };
    // pedras que saltam com os tremores
    plan.hops = [];
    for (let i = 0; i < 30; i++) {
      const a = pickAng(), rr = 2.6 + r() * 6.8;
      const ev = [];
      if (r() < 0.55) ev.push({ t: M.Q1 + 0.1 + r() * 0.2, k: 0.55 });
      ev.push({ t: M.Q2 + 0.05 + r() * 0.25, k: 1 });
      if (r() < 0.75) ev.push({ t: M.SPLIT + r() * 0.5, k: 1.2 });
      ev.push({ t: M.STOMP + 0.03 + r() * 0.12, k: 1.7 });
      ev.forEach(e => { e.dx = (r() - 0.5) * 7; e.dy = (r() - 0.5) * 5; });
      plan.hops.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, n: r() < 0.35 ? 2 : 1, s: i, ev });
    }
    // destroços lançados pela abertura
    plan.debris = [];
    for (let i = 0; i < 24; i++) {
      const a0 = r() * TAU, a1 = pickAng(), rl = 3.9 + r() * 3.8;
      plan.debris.push({
        t0: M.DEB0 + (i / 24) * (M.DEB1 - M.DEB0) + r() * 0.25,
        x0: Math.cos(a0) * (1.9 + r() * 1.2), y0: Math.sin(a0) * (1.9 + r() * 1.2),
        x1: Math.cos(a1) * rl, y1: Math.sin(a1) * rl * 0.85,
        vz: 280 + r() * 260, n: 2 + Math.floor(r() * 3.6), s: i, big: r() < 0.25
      });
    }
    // poeira que sobe do chão com o calor
    plan.motes = [];
    for (let i = 0; i < 120; i++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * 10.6;
      plan.motes.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.92, sp: 5 + r() * 12, per: 5 + r() * 5, ph: r(), big: r() < 0.18, w: r() * 6 });
    }
    // brasas que saem da abertura
    plan.embers = [];
    for (let i = 0; i < 80; i++) plan.embers.push({ a: r() * TAU, rr: r() * 2.6, vy: 28 + r() * 70, vx: (r() - 0.5) * 36, per: 1.4 + r() * 2.2, ph: r(), c: r() });
    // fissura da garra: duas ramas que correm pelo anel e param antes do jogador
    plan.claw = [];
    const rr = rng(777);
    const branch = (ring0, ring1, id) => {
      const pts = [];
      const ex = Math.cos(ring0) * CLAW_RING * ts, ey = Math.sin(ring0) * CLAW_RING * ts;
      const sx = CLAW_P0[0] * ts, sy = CLAW_P0[1] * ts;
      const L0 = Math.hypot(ex - sx, ey - sy), n0 = Math.ceil(L0 / PX);
      let s = 0, px = sx, py = sy;
      for (let i = 0; i <= n0; i++) {
        const u = i / n0;
        const wob = (vnoise(u * 6 + id * 9, 3, 41) - 0.5) * ts * 0.9 * Math.sin(u * Math.PI);
        const x = lerp(sx, ex, u) - (ey - sy) / L0 * wob, y = lerp(sy, ey, u) + (ex - sx) / L0 * wob;
        s += Math.hypot(x - px, y - py); px = x; py = y;
        pts.push({ x, y, s, w: 1 + (rr() < 0.2 ? 1 : 0), h: rr() });
      }
      const dir = ring1 > ring0 ? 1 : -1, span = Math.abs(ring1 - ring0);
      const n1 = Math.ceil(span * CLAW_RING * ts / PX);
      for (let i = 1; i <= n1; i++) {
        const a = ring0 + dir * span * i / n1;
        const R = CLAW_RING * ts * (1 + 0.05 * (vnoise(a * 3 + id * 5, 7, 42) - 0.5) * 2) + (vnoise(a * 14, 9, 43) - 0.5) * PX * 3;
        const x = Math.cos(a) * R, y = Math.sin(a) * R;
        s += Math.hypot(x - px, y - py); px = x; py = y;
        pts.push({ x, y, s, w: 1 + (rr() < 0.25 ? 1 : 0), h: rr() });
      }
      plan.claw.push({ pts, len: s });
    };
    const d2r = d => d * Math.PI / 180;
    branch(d2r(-100), d2r(-232), 1);                // anti-horário: noroeste, oeste, para antes de 128°
    branch(d2r(-62), d2r(55), 2);                   // horário: nordeste, leste, para antes de 55°
    // colunas de fumaça distante
    plan.smoke = [{ x: -15.5, y: -9.5, k: 1 }, { x: 17.5, y: -11.5, k: 0.8 }];
    return plan;
  }

  /* ================= plataforma ================= */
  const NB = 6;                        // faixas de brilho das rachaduras (espiral rumo ao centro)
  const R_PLAT = 11.3;
  const R_HOLE = 2.95;                 // raio do disco das quatro placas (tiles)
  const SLAB_D = 1.3;                  // quanto cada placa se afasta (tiles)

  function makeFloor(ts) {
    const Rd = R_PLAT * ts;
    const half = Math.ceil((Rd + ts) / PX / 2) * 2 * PX;
    const D = Math.round(1.5 * ts / PX) * PX;
    const GW = half * 2 / PX, GH = (half * 2 + D) / PX, N = GW * GH;
    const CX = half, CY = half;
    const base = new Uint32Array(N);
    const inTop = new Uint8Array(N), crk = new Uint8Array(N), gk = new Uint8Array(N), gc = new Uint8Array(N);
    const cs = 3.3 * ts;
    const grid = seedGrid(cs, -half - cs, -half - cs, Math.ceil(2 * half / cs) + 3, Math.ceil((2 * half + D) / cs) + 3, 71);
    const rimAt = ang => Rd + (vnoise(Math.cos(ang) * 2.1 + 20, Math.sin(ang) * 2.1 + 20, 7) - 0.5) * 0.34 * ts
      + (vnoise(Math.cos(ang) * 7 + 5, Math.sin(ang) * 7 + 5, 8) - 0.5) * 0.14 * ts;
    const idx = (x, y) => {
      const X = Math.floor((x + CX) / PX), Y = Math.floor((y + CY) / PX);
      return X < 0 || Y < 0 || X >= GW || Y >= GH ? -1 : Y * GW + X;
    };
    // rachaduras finas (algumas guardam lava fria)
    const rr = rng(5151);
    const crack = (x, y, a, len, depth, hot) => {
      let px = x, py = y;
      const st = PX * 0.8;
      for (let i = 0; i < len; i++) {
        a += (rr() - 0.5) * 0.6;
        px += Math.cos(a) * st; py += Math.sin(a) * st;
        const k = idx(px, py);
        if (k >= 0) {
          crk[k] = hot ? 2 : 1;
          if (rr() < 0.3) { const k2 = idx(px + PX, py); if (k2 >= 0 && !crk[k2]) crk[k2] = hot ? 2 : 1; }
        }
        if (depth < 2 && rr() < 0.03) crack(px, py, a + (rr() < 0.5 ? 0.9 : -0.9), (len - i) * (0.4 + rr() * 0.3), depth + 1, hot);
      }
    };
    for (let i = 0; i < 18; i++) {
      const a = rr() * TAU, r0 = (10.3 + rr() * 0.9) * ts;
      crack(Math.cos(a) * r0, Math.sin(a) * r0, a + Math.PI + (rr() - 0.5) * 0.7, Math.round((3 + rr() * 5) * ts / (PX * 0.8)), 0, i % 3 === 0);
    }
    for (let i = 0; i < 8; i++) {
      const a = rr() * TAU, r0 = (3.6 + rr() * 3.4) * ts;
      crack(Math.cos(a) * r0, Math.sin(a) * r0, rr() * TAU, Math.round((1.4 + rr() * 2.4) * ts / (PX * 0.8)), 1, i % 2 === 0);
    }
    const ramp = [BS_RGB[2], BS_RGB[3], BS_RGB[4], BS_RGB[5], BS_RGB[6], BS_RGB[7]];
    for (let Y = 0; Y < GH; Y++) {
      const y = (Y + 0.5) * PX - CY;
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - CX, i = Y * GW + X;
        const rad = Math.hypot(x, y);
        if (rad > Rd * 1.1 && y < 0) continue;
        const ang = Math.atan2(y, x), rrim = rimAt(ang);
        if (rad < rrim) {
          inTop[i] = 1;
          const rt = rad / ts;
          const V = vor(grid, x, y);
          const idh = hash(V.k1 % 131, (V.k1 / 131) | 0, 91);
          let v = 0.42 + (idh - 0.5) * 0.3;
          v += ((x - V.sx) * LIGHT[0] + (y - V.sy) * LIGHT[1]) / cs * 0.34;          // placas levemente inclinadas
          v += (vnoise(x / (PX * 5), y / (PX * 5), 17) - 0.5) * 0.3 + (vnoise(x / (PX * 1.7), y / (PX * 1.7), 18) - 0.5) * 0.2;
          if (rt > 9.2) v -= 0.12 * ((rt - 9.2) / 2);
          if (hash(X, Y, 19) > 0.985) v += 0.24;
          const e = V.e;
          const pairH = hash(Math.min(V.k1, V.k2), Math.max(V.k1, V.k2), 55);
          const lavaSeam = pairH > 0.6 && rt > 0.9 && vnoise(x / (PX * 7), y / (PX * 7), 66) > 0.3;
          let c;
          let hot = 0;
          if (e < PX * (lavaSeam ? 1.25 : 0.8)) {
            if (lavaSeam) { c = [58, 12, 6]; hot = 1; } else c = BS_RGB[0];
          } else {
            if (e < PX * 2.1) v += (V.nx * LIGHT[0] + V.ny * LIGHT[1]) > 0 ? 0.2 : -0.13;   // chanfro
            const k = clamp(Math.floor(v * 7 + bay(X, Y) * 0.8 - 0.4), 0, 5);
            c = ramp[k];
            // poeira marrom nas placas
            const du = vnoise(x / (PX * 9), y / (PX * 9), 29) * 0.7 + vnoise(x / (PX * 3), y / (PX * 3), 30) * 0.3;
            if (du > 0.64 && bay(X, Y) < (du - 0.6) * 3) c = DU_RGB[clamp(Math.floor(v * 4), 0, 3)];
          }
          if (crk[i]) { c = crk[i] === 2 ? [58, 12, 6] : BS_RGB[0]; if (crk[i] === 2) hot = 1; }
          else if (i > GW && crk[i - GW] && c !== BS_RGB[0]) c = [c[0] * 1.2 + 6, c[1] * 1.2 + 4, c[2] * 1.2 + 3];
          if (hot) {
            gc[i] = 2 + (hash(X, Y, 7) > 0.78 ? 1 : 0) + (e < PX * 0.5 ? 1 : 0);
            const key = clamp(0.62 * (1 - rt / R_PLAT) + 0.38 * ((ang + Math.PI) / TAU) + (hash(X >> 2, Y >> 2, 3) - 0.5) * 0.06, 0, 0.999);
            gk[i] = 1 + Math.floor(key * NB);
          }
          if (rad > rrim - PX * 1.6) c = BS_RGB[7];
          else if (rad > rrim - PX * 4) c = [c[0] * 0.7, c[1] * 0.72, c[2] * 0.76];
          base[i] = pack(clamp(c[0], 0, 255) | 0, clamp(c[1], 0, 255) | 0, clamp(c[2], 0, 255) | 0, 255);
        } else {
          // penhasco: colunas de basalto
          const ys = y - D;
          const inShift = Math.hypot(x, ys) < rimAt(Math.atan2(ys, x));
          const inBand = y > 0 && y < D && Math.abs(x) < Rd;
          if (!(inShift || inBand)) continue;
          const yTop = Math.sqrt(Math.max(0, Rd * Rd - x * x));
          const dd = Math.max(0, y - yTop), f = clamp(dd / D, 0, 1);
          const col = Math.floor(X / 3.4);
          let v = 0.5 - f * 0.46 + (hash(col, 5, 33) - 0.5) * 0.34 + (vnoise(X / 5, Y / 4, 34) - 0.5) * 0.16;
          if (X % 3.4 < 1) v -= 0.14;
          if (Y % 7 === 0) v -= 0.1;
          const k = clamp(Math.floor(v * 7 + bay(X, Y) * 0.7 - 0.3), 0, 5);
          let c = ramp[k];
          if (f > 0.8) c = [c[0] * 0.68, c[1] * 0.62, c[2] * 0.6];
          base[i] = pack(c[0] | 0, c[1] | 0, c[2] | 0, 255);
        }
      }
    }
    // brilho por faixa: núcleo + halo
    const sp = 3;
    const bandCore = [], bandHalo = [];
    for (let b = 0; b < NB; b++) { bandCore.push(null); bandHalo.push(null); }
    for (let Y = 0; Y < GH; Y++) for (let X = 0; X < GW; X++) {
      const i = Y * GW + X, m = gk[i];
      if (!m) continue;
      const b = m - 1;
      if (!bandCore[b]) { bandCore[b] = new Uint32Array(N); bandHalo[b] = new Uint32Array(N); }
      const c = EM_RGB[gc[i]];
      bandCore[b][i] = pack(c[0], c[1], c[2], 255);
      const hl = bandHalo[b];
      for (let dy = -sp; dy <= sp; dy++) for (let dx = -sp; dx <= sp; dx++) {
        const X2 = X + dx, Y2 = Y + dy;
        if (X2 < 0 || Y2 < 0 || X2 >= GW || Y2 >= GH) continue;
        const j = Y2 * GW + X2;
        if (!inTop[j]) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > sp + 0.2) continue;
        const a = Math.round(140 * (1 - dist / (sp + 0.5)));
        if (((hl[j] >>> 24) & 255) < a) hl[j] = pack(EM_RGB[2][0], EM_RGB[2][1], EM_RGB[2][2], a);
      }
    }
    const toCanvas = arr => {
      const c = mk(GW, GH), g = c.getContext('2d'), im = g.createImageData(GW, GH);
      new Uint32Array(im.data.buffer).set(arr);
      g.putImageData(im, 0, 0);
      return c;
    };
    // disco central: lava sob as placas (dois quadros que piscam)
    const Rc = Math.round(R_HOLE * ts / PX);
    const holes = [0, 1].map(fr => {
      const c = mk(Rc * 2, Rc * 2), g = c.getContext('2d'), im = g.createImageData(Rc * 2, Rc * 2), d = new Uint32Array(im.data.buffer);
      for (let y = 0; y < Rc * 2; y++) for (let x = 0; x < Rc * 2; x++) {
        const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc, u = Math.hypot(dx, dy) / Rc;
        if (u > 1) continue;
        let h = Math.pow(1 - u, 0.9) * 0.78 + (vnoise(x / 4.2 + fr * 7, y / 4.2 + fr * 3, 81) - 0.5) * 0.5 + (vnoise(x / 1.6, y / 1.6 + fr, 82) - 0.5) * 0.18;
        let k = clamp(Math.floor(h * 6.2 + bay(x, y) * 0.9 - 0.45), 0, 5);
        let col = EM_RGB[k];
        if (vnoise(x / 5 + 40, y / 5 + 40, 83) > 0.72 + 0.1 * (1 - u) && u > 0.25) col = BS_RGB[1 + ((x + y) & 1)];   // crostas escuras
        if (u > 0.93) col = BS_RGB[0];
        d[y * Rc * 2 + x] = pack(col[0], col[1], col[2], 255);
      }
      g.putImageData(im, 0, 0);
      return c;
    });
    // quatro placas irregulares (bordas serrilhadas que casam entre si)
    const Rs = (R_HOLE + 0.05) * ts, ST = 9;
    const rayPts = [];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 - Math.PI / 4, pts = [];
      for (let m = 0; m <= ST; m++) {
        const rad = Rs * m / ST, j = m === 0 || m === ST ? 0 : (hash(m, k, 90) - 0.5) * 0.3 * ts;
        pts.push([Math.cos(a) * rad - Math.sin(a) * j, Math.sin(a) * rad + Math.cos(a) * j]);
      }
      rayPts.push(pts);
    }
    const slabs = [];
    for (let i = 0; i < 4; i++) {
      const p = new Path2D(), r0 = rayPts[i], r1 = rayPts[(i + 1) % 4];
      p.moveTo(0, 0);
      r0.forEach(q => p.lineTo(q[0], q[1]));
      const a0 = i * Math.PI / 2 - Math.PI / 4, a1 = a0 + Math.PI / 2, ns = 10;
      for (let s = 1; s < ns; s++) {
        const a = lerp(a0, a1, s / ns), R = Rs * (1 + (hash(s, i, 91) - 0.5) * 0.05);
        p.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      for (let m = ST; m >= 0; m--) p.lineTo(r1[m][0], r1[m][1]);
      p.closePath();
      slabs.push(p);
    }
    return {
      base: toCanvas(base), core: bandCore.map(a => (a ? toCanvas(a) : null)), halo: bandHalo.map(a => (a ? toCanvas(a) : null)),
      holes, slabs, W: GW * PX, H: GH * PX, cx: CX, cy: CY, ts, Rd, D, Rs
    };
  }
  function blitF(ctx, c, F, ax, ay) {
    ctx.drawImage(c, Math.round((ax - F.cx) / PX) * PX, Math.round((ay - F.cy) / PX) * PX, c.width * PX, c.height * PX);
  }
  function drawFloorBase(ctx, F, ax, ay) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blitF(ctx, F.base, F, ax, ay);
    ctx.restore();
  }
  /** Rachaduras acesas por faixa (a[b] 0..1). */
  function drawCracks(ctx, F, ax, ay, a, now) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < NB; b++) {
      const ab = a[b];
      if (!(ab > 0.012) || !F.core[b]) continue;
      const fl = 0.86 + 0.14 * Math.sin(now * 9.3 + b * 2.1) * Math.sin(now * 5.1 + b);
      ctx.globalAlpha = clamp(ab * 0.9 * fl, 0, 1);
      blitF(ctx, F.halo[b], F, ax, ay);
      ctx.globalAlpha = clamp(ab * fl, 0, 1);
      blitF(ctx, F.core[b], F, ax, ay);
    }
    ctx.restore();
  }
  /** A fenda no centro: lava por baixo e quatro placas que se afastam. d[i] em tiles (0 = fechada), open 0..1. */
  function drawHole(ctx, F, ax, ay, d, open, now, shake, mid) {
    const ts = F.ts;
    const sx = shake ? Math.round(Math.sin(now * 61) * shake) * PX : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (open > 0.005) {
      const tex = F.holes[(now * 5.5 | 0) & 1], R = tex.width * PX / 2;
      ctx.globalAlpha = clamp(open * 1.4, 0, 1);
      ctx.drawImage(tex, Math.round((ax - R) / PX) * PX, Math.round((ay - R) / PX) * PX, tex.width * PX, tex.height * PX);
      // brilho que escapa
      glow(ctx, ax, ay, ts * 6.2, ts * 5.2, open * 0.55, 'rgba(255,140,50,0.8)', 'rgba(210,60,16,0.24)');
      if (mid) mid(ctx);                              // silhueta sob a lava, por baixo das placas
    }
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];       // placa 0 = leste, 1 = sul, 2 = oeste, 3 = norte
    // o que se afasta primeiro desenha por baixo: ordem fixa serve (as placas não se sobrepõem na abertura)
    for (let i = 0; i < 4; i++) {
      const k = d[i];
      const ox = dirs[i][0] * k * ts + sx, oy = dirs[i][1] * k * ts;
      ctx.save();
      ctx.translate(ax + ox, ay + oy);
      const p = F.slabs[i];
      if (k > 0.004) {
        ctx.globalAlpha = clamp(k * 3, 0, 0.5);
        ctx.fillStyle = '#050202';
        ctx.save(); ctx.translate(PX * 2, PX * 3); ctx.fill(p); ctx.restore();
      }
      ctx.save();
      ctx.clip(p);
      ctx.globalAlpha = 1;
      ctx.drawImage(F.base, -F.cx, -F.cy, F.base.width * PX, F.base.height * PX);
      ctx.restore();
      if (k > 0.02) {                                         // lábio quente nas bordas
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(open * 0.9, 0, 1);
        ctx.strokeStyle = 'rgba(255,120,40,0.75)';
        ctx.lineWidth = PX;
        ctx.stroke(p);
        ctx.globalAlpha = clamp(open * 0.4, 0, 1);
        ctx.strokeStyle = 'rgba(255,200,110,0.6)';
        ctx.lineWidth = PX * 0.6;
        ctx.stroke(p);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  /** Luz vermelha que sobe pela fenda e banha o chão. */
  function drawUnder(ctx, ax, ay, ts, a, now) {
    if (a <= 0.01) return;
    const fl = 0.9 + 0.1 * Math.sin(now * 11) * Math.sin(now * 4.3);
    glow(ctx, ax, ay, ts * 9.5, ts * 7.4, a * 0.6 * fl, 'rgba(255,90,28,0.55)', 'rgba(190,40,12,0.22)');
    glow(ctx, ax, ay, ts * 4.8, ts * 3.9, a * 0.55 * fl, 'rgba(255,170,70,0.75)', 'rgba(230,80,20,0.2)');
  }

  /* ---- fissura da garra ---- */
  /** Cabeça avança com desaceleração: devolve a distância (px) percorrida em cada rama. */
  function clawFront(t, M, L) {
    const u = clamp((t - M.CLAW) / M.CLAW_DUR, 0, 1);
    return L * (1 - Math.pow(1 - u, 2.3));
  }
  function drawClaw(ctx, plan, ax, ay, t, M, breath) {
    if (t < M.CLAW) return;
    const dark = new Batch(), hotB = new Batch();
    for (const br of plan.claw) {
      const front = clawFront(t, M, br.len);
      const n = br.pts.length;
      for (let i = 0; i < n; i++) {
        const p = br.pts[i];
        if (p.s > front) break;
        const lag = (front - p.s) / PX;                       // quantas células atrás da cabeça
        const cool = clamp(lag / 300, 0, 1);
        const x = ax + p.x, y = ay + p.y;
        dark.add(BS[0], 0.9, x - PX, y - PX, 3);
        let col, a;
        if (lag < 5) { col = EM[5]; a = 1; }
        else if (lag < 14) { col = EM[4]; a = 0.95; }
        else { col = cool < 0.35 ? EM[3] : cool < 0.75 ? EM[2] : EM[1]; a = 0.95 - cool * 0.4; }
        // depois que esfria, só respira com o Groudon
        if (cool >= 1) { a = 0.3 + 0.45 * breath; col = EM[2]; }
        hotB.add(col, a, x - (p.w > 1 ? PX * 0.5 : 0), y, p.w > 1 ? 2 : 1);
        if (cool < 0.95) hotB.add(EM[2], 0.28 * (1 - cool), x - PX, y - PX, 3);
        if (lag < 22 && p.h > 0.6) hotB.add(EM[4], 0.45 * (1 - lag / 22), x + (p.h - 0.8) * PX * 6, y - PX * 2 - p.h * PX * 4, 1);   // faíscas
      }
    }
    ctx.save();
    dark.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    hotB.flush(ctx);
    // brilho na cabeça
    for (const br of plan.claw) {
      const front = clawFront(t, M, br.len);
      if (front < br.len - PX && t < M.CLAW + M.CLAW_DUR + 0.4) {
        let q = br.pts[0];
        for (let i = br.pts.length - 1; i >= 0; i--) if (br.pts[i].s <= front) { q = br.pts[i]; break; }
        glow(ctx, ax + q.x, ay + q.y, 54, 40, 0.8, 'rgba(255,200,110,0.85)', 'rgba(230,80,20,0.25)');
      }
    }
    ctx.restore();
  }

  /* ---- pedras ---- */
  const STONE_C = [BS[3], BS[4], BS[5], BS[6], BS[7]];
  function stoneCells(ctx, x, y, n, seed, lit) {
    // n = 1..5 células: uma pedra com topo claro e base escura
    const w = Math.max(1, n), h = Math.max(1, Math.ceil(n * 0.7));
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (w > 2 && (i === 0 || i === w - 1) && (j === 0 || j === h - 1) && hash(i, j, seed) > 0.3) continue;
      const v = j === 0 ? 3 + (i === 0 ? 1 : 0) : j === h - 1 ? 0 : 1 + (i < w / 2 ? 1 : 0);
      cell(ctx, x + i * PX, y + j * PX, STONE_C[clamp(v + (lit ? 1 : 0), 0, 4)], 1, 1);
    }
  }
  /** air=false: sombras e pedras no chão; air=true: o que está no ar. */
  function drawStones(ctx, plan, ax, ay, ts, t, M, air) {
    const g = 1400;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (!air) {
      // pedrinha que rola até o centro e para
      if (t >= M.PEBBLE0) {
        const u = clamp((t - M.PEBBLE0) / (M.PEBBLE1 - M.PEBBLE0), 0, 1), s = 1 - Math.pow(1 - u, 2.6);
        const A = plan.pebble.a, C = plan.pebble.c, B = plan.pebble.b;
        const x = (1 - s) * (1 - s) * A[0] + 2 * (1 - s) * s * C[0] + s * s * B[0], y = (1 - s) * (1 - s) * A[1] + 2 * (1 - s) * s * C[1] + s * s * B[1];
        const px = ax + x * ts, py = ay + y * ts;
        let hop = 0;
        for (const te of [M.Q1, M.Q2]) { const k = (t - te) / 0.4; if (k > 0 && k < 1) hop = Math.max(hop, Math.sin(k * Math.PI) * (te === M.Q2 ? 9 : 4)); }
        const roll = Math.floor(s * 26) & 3;
        const lx = sn(px - PX * 2), ly = sn(py - PX * 3 - hop);
        ctx.globalAlpha = 0.45; ctx.fillStyle = '#050202';
        ctx.fillRect(lx + PX, sn(py + PX), PX * 5, PX);
        stoneCells(ctx, lx, ly, 5, 5, roll === 0);
        if (roll === 2) cell(ctx, lx + PX * 2, ly, BS[8], 1, 1);
        if (u < 1) {                                   // fio de poeira que a pedra deixa
          cell(ctx, lx - PX * 3, ly + PX * 3, DU[2], 0.55 * (1 - u), 1);
          cell(ctx, lx - PX * 6, ly + PX * 2, DU[1], 0.35 * (1 - u), 1);
        }
      }
      // pedras que saltam
      for (const h of plan.hops) {
        let ox = 0, oy = 0, z = 0;
        for (const e of h.ev) {
          if (t < e.t) continue;
          const u = (t - e.t) / 0.46;
          const s = smooth(u * 2.2);
          ox += e.dx * s; oy += e.dy * s;
          if (u < 1) z = Math.max(z, Math.sin(u * Math.PI) * 11 * e.k);
        }
        if (z > 0.5) continue;                            // no ar: desenha em air
        const x = ax + h.x * ts + ox, y = ay + h.y * ts + oy;
        if (!G.Camera.sees(x, y, 20)) continue;
        stoneCells(ctx, x, y, h.n, h.s, false);
      }
      // destroços já pousados e sombras dos que estão no ar
      for (const d of plan.debris) {
        const T = 2 * d.vz / g;
        const u = t - d.t0;
        if (u < 0) continue;
        const x1 = ax + d.x1 * ts, y1 = ay + d.y1 * ts;
        if (u >= T) {
          // pousou: dá um quique pequeno e fica
          const ub = (u - T) / 0.3;
          if (ub > 0 && ub < 1) continue;
          if (!G.Camera.sees(x1, y1, 40)) continue;
          ctx.globalAlpha = 0.4; ctx.fillStyle = '#050202';
          ctx.fillRect(sn(x1 - PX), sn(y1 + PX * (d.n > 3 ? 2 : 1)), PX * (d.n + 2), PX);
          stoneCells(ctx, x1, y1, d.n, d.s + 40, true);
          continue;
        }
        const k = u / T, gx = ax + lerp(d.x0, d.x1, k) * ts, gy = ay + lerp(d.y0, d.y1, k) * ts;
        const z = d.vz * u - 0.5 * g * u * u;
        ctx.globalAlpha = clamp(0.35 - z * 0.002, 0.1, 0.35); ctx.fillStyle = '#050202';
        ctx.fillRect(sn(gx), sn(gy + PX), PX * (d.n + 1), PX);
      }
    } else {
      for (const h of plan.hops) {
        let ox = 0, oy = 0, z = 0;
        for (const e of h.ev) {
          if (t < e.t) continue;
          const u = (t - e.t) / 0.46;
          const s = smooth(u * 2.2);
          ox += e.dx * s; oy += e.dy * s;
          if (u < 1) z = Math.max(z, Math.sin(u * Math.PI) * 11 * e.k);
        }
        if (z <= 0.5) continue;
        const x = ax + h.x * ts + ox, y = ay + h.y * ts + oy;
        if (!G.Camera.sees(x, y, 30)) continue;
        ctx.globalAlpha = 0.3; ctx.fillStyle = '#050202';
        ctx.fillRect(sn(x), sn(y + PX), PX * (h.n + 1), PX);
        stoneCells(ctx, x, y - z, h.n, h.s, true);
      }
      for (const d of plan.debris) {
        const T = 2 * d.vz / g, u = t - d.t0;
        if (u < 0 || u > T + 0.85) continue;
        const x1 = ax + d.x1 * ts, y1 = ay + d.y1 * ts;
        if (u < T) {
          const k = u / T, gx = ax + lerp(d.x0, d.x1, k) * ts, gy = ay + lerp(d.y0, d.y1, k) * ts;
          const z = d.vz * u - 0.5 * g * u * u;
          // sai da abertura brilhando e esfria
          const hotA = clamp(1 - u / 0.5, 0, 1);
          stoneCells(ctx, gx, gy - z, d.n + (d.big ? 2 : 0), d.s, true);
          if (hotA > 0) { cell(ctx, gx, gy - z - PX, EM[3], hotA * 0.8, 1); cell(ctx, gx + PX, gy - z, EM[4], hotA * 0.6, 1); }
        } else {
          const ub = (u - T) / 0.3;
          if (ub > 0 && ub < 1) stoneCells(ctx, x1, y1 - Math.sin(ub * Math.PI) * 5, d.n, d.s + 40, true);
          // nuvem de poeira do impacto
          const pa = (u - T) / 0.85;
          if (pa < 1) puff(ctx, x1, y1, pa, 1 + d.n * 0.28, d.s, (1 - pa) * 0.8);
        }
      }
    }
    ctx.restore();
  }
  /** Nuvem de poeira de impacto (células marrons que sobem e se abrem). */
  function puff(ctx, x, y, age, size, seed, a) {
    for (let i = 0; i < 9; i++) {
      const h = hash(i, seed, 120), h2 = hash(i, seed, 121);
      const ang = h * TAU, rr = (6 + h2 * 14) * size * Math.sqrt(age);
      const px = x + Math.cos(ang) * rr, py = y - age * 12 * size * (0.4 + h2) + Math.sin(ang) * rr * 0.4;
      cell(ctx, px, py, DU[1 + (i & 3)], a * (0.55 + 0.4 * h), 1 + (h2 > 0.55 ? 1 : 0));
    }
  }
  function drawPuff(ctx, x, y, age, size, seed, a) {
    ctx.save();
    puff(ctx, x, y, age, size, seed, a);
    ctx.restore();
  }

  /* ---- onda do pisão ---- */
  function drawShock(ctx, ax, ay, rPx, a) {
    if (a < 0.02 || rPx < 8) return;
    const B = new Batch();
    const n = Math.min(620, Math.ceil(TAU * rPx / (PX * 1.2)));
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const w = Math.sin(th * 7 + rPx * 0.03) * 0.5 + Math.sin(th * 13) * 0.25;
      const r = rPx + w * PX * 1.6;
      const x = ax + Math.cos(th) * r, y = ay + Math.sin(th) * r * 0.97;
      const h = hash(i, 3, 140);
      B.add(h > 0.5 ? DU[5] : DU[4], a * (0.6 + 0.4 * h), x, y, h > 0.6 ? 3 : 2);
      B.add(DU[2], a * 0.6, x - Math.cos(th) * PX * 3, y - Math.sin(th) * PX * 3, 2);
      if (h > 0.4) B.add(EM[4], a * 0.7, x + Math.cos(th) * PX * 1.5, y + Math.sin(th) * PX * 1.5, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,150,70,0.5)';
    ctx.globalAlpha = a * 0.7;
    ctx.lineWidth = PX * 5;
    ctx.beginPath();
    ctx.ellipse(ax, ay, rPx, rPx * 0.97, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  /** Ondas do rugido: arcos que sobem e se abrem a partir da cabeça. age = segundos desde o início. */
  function drawRoarWaves(ctx, x, y, age, a) {
    if (a < 0.02) return;
    const B = new Batch();
    for (let j = 0; j < 4; j++) {
      const u = age - j * 0.4;
      if (u < 0 || u > 1.7) continue;
      const k = u / 1.7, r = 30 + k * 250, va = a * (1 - k) * (k < 0.1 ? k * 10 : 1);
      const n = Math.ceil(r * 1.7 / PX);
      for (let i = 0; i <= n; i++) {
        const th = -2.45 + 1.72 * i / n;
        const h = hash(i, j, 190 + (age * 6 | 0));
        if (h > 0.85) continue;
        const px = x + Math.cos(th) * r, py = y + Math.sin(th) * r * 0.62;
        B.add(h > 0.5 ? DU[5] : EM[4], va * (0.55 + 0.4 * h), px, py, 2);
        if (h > 0.6) B.add(EM[3], va * 0.5, px + Math.cos(th) * PX * 2, py + Math.sin(th) * PX * 1.2, 1);
      }
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ---- poeira e brasas ---- */
  /** Poeira que se solta do chão e sobe devagar. k 0..1; beam 0..1 clareia as que passam pela luz. */
  function drawMotes(ctx, plan, ax, ay, ts, t, k, beamK) {
    if (k <= 0.01) return;
    const B = new Batch();
    for (const m of plan.motes) {
      const u = frac(t / m.per + m.ph), age = u * m.per;
      const x = ax + m.x * ts + Math.sin(t * 0.7 + m.w) * 6 + age * 2, y = ay + m.y * ts - age * m.sp;
      if (!G.Camera.sees(x, y, 10)) continue;
      const e = Math.sin(u * Math.PI);
      const inBeam = beamK > 0 && Math.abs(m.x) < 3.4 + (m.y < 0 ? 0 : 1.5);
      const col = inBeam ? DU[5] : (m.big ? DU[3] : DU[2]);
      B.add(col, k * e * (m.big ? 0.7 : 0.5) * (inBeam ? 1 : 0.8), x, y, m.big ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Brasas e faíscas que sobem da fenda aberta. */
  function drawEmbers(ctx, plan, ax, ay, ts, t, k) {
    if (k <= 0.01) return;
    const B = new Batch();
    for (const e of plan.embers) {
      const u = frac(t / e.per + e.ph), age = u * e.per;
      const x = ax + Math.cos(e.a) * e.rr * ts * 0.7 + e.vx * age + Math.sin(t * 3 + e.ph * 9) * 3;
      const y = ay + Math.sin(e.a) * e.rr * ts * 0.35 - e.vy * age + 18 * age * age;
      if (!G.Camera.sees(x, y, 10)) continue;
      const a = k * Math.sin(Math.min(1, u * 1.15) * Math.PI) * (0.55 + 0.45 * Math.sin(t * 17 + e.ph * 30));
      B.add(u < 0.35 ? EM[5] : u < 0.65 ? EM[4] : EM[3], a, x, y, e.c > 0.82 ? 2 : 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    B.flush(ctx);
    ctx.restore();
  }

  /* ---- feixe de luz quente ---- */
  function drawBeam(ctx, ax, ay, ts, k, now) {
    if (k <= 0.01) return;
    const top = ay - ts * 26, bot = ay + ts * 3.2, hwT = ts * 1.5, hwB = ts * 5.4;
    const cam = G.Camera;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // cone suave
    const gr = ctx.createLinearGradient(0, top, 0, bot);
    gr.addColorStop(0, 'rgba(255,170,80,0)');
    gr.addColorStop(0.35, 'rgba(255,150,60,0.16)');
    gr.addColorStop(0.82, 'rgba(255,190,100,0.34)');
    gr.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = gr;
    // três cones empilhados: o núcleo é mais estreito e mais forte, a borda esmaece
    for (let c = 0; c < 3; c++) {
      const f = 1 - c * 0.24;
      ctx.globalAlpha = k * (c === 0 ? 0.45 : 0.55);
      ctx.beginPath();
      ctx.moveTo(ax - hwT * f, top); ctx.lineTo(ax + hwT * f, top); ctx.lineTo(ax + hwB * f, bot); ctx.lineTo(ax - hwB * f, bot);
      ctx.closePath();
      ctx.fill();
    }
    // raios internos: faixas mais finas que cintilam
    for (let i = 0; i < 7; i++) {
      const u0 = -0.85 + i * 0.28, w = 0.1 + 0.07 * hash(i, 1, 150);
      const a = k * (0.5 + 0.5 * Math.sin(now * (0.8 + 0.3 * i) + i * 2)) * 0.42;
      ctx.globalAlpha = a * 0.5;
      ctx.beginPath();
      ctx.moveTo(ax + (u0 - w) * hwT, top); ctx.lineTo(ax + (u0 + w) * hwT, top);
      ctx.lineTo(ax + (u0 + w * 1.4) * hwB, bot); ctx.lineTo(ax + (u0 - w * 1.4) * hwB, bot);
      ctx.closePath();
      ctx.fillStyle = gr;
      ctx.fill();
    }
    // borda em células (aspecto pixel)
    const B = new Batch();
    const y0 = Math.max(top, cam.top() - 40), y1 = Math.min(bot, cam.top() + cam.h + 40);
    for (let y = sn(y0); y < y1; y += PX * 3) {
      const u = (y - top) / (bot - top), hw = lerp(hwT, hwB, u);
      const h = hash(y / PX | 0, 1, 151);
      const wob = Math.round(Math.sin(y * 0.03 + now) * 2) * PX;
      B.add(EM[4], k * (0.1 + 0.35 * u) * (0.5 + h), ax - hw + wob, y, 1);
      B.add(EM[4], k * (0.1 + 0.35 * u) * (0.5 + hash(y / PX | 0, 2, 151)), ax + hw - wob, y, 1);
    }
    ctx.globalAlpha = 1;
    B.flush(ctx);
    // poça de luz no chão
    glow(ctx, ax, ay + ts * 1.2, hwB * 1.15, hwB * 0.62, k * 0.55, 'rgba(255,190,100,0.7)', 'rgba(230,100,30,0.22)');
    ctx.restore();
  }

  /* ================= corpo do Groudon ================= */
  let tmpA = null;
  function tmp(w, h) {
    if (!tmpA || tmpA.width < w || tmpA.height < h) tmpA = mk(w, h);
    return tmpA;
  }
  /** Desenha o sprite com os pés em (x,y). o: wl = y de mundo abaixo da qual some (saindo da fenda),
   *  sil 0..1 = silhueta escura avermelhada, under 0..1 = luz laranja vinda de baixo, bright/sat = brilho
   *  das marcas, squash = achata na vertical (agachar), a = opacidade. */
  function drawBody(ctx, e, o) {
    const k = PX * e.anim.scale;
    const w = Math.ceil(100 * k) + 8, up = Math.ceil(64 * k), dn = Math.ceil(50 * k), h = up + dn + 4;
    const A = tmp(w, h);
    const g = A.getContext('2d');
    const ox = Math.round(w / 2), oy = up;
    g.clearRect(0, 0, A.width, A.height);
    g.save();
    g.imageSmoothingEnabled = false;
    g.filter = `brightness(${(o.bright == null ? 1 : o.bright).toFixed(2)}) saturate(${(o.sat == null ? 1 : o.sat).toFixed(2)})`;
    e.anim.draw(g, ox, oy, { alpha: 1 });
    g.restore();
    g.filter = 'none';
    g.save();
    g.globalCompositeOperation = 'source-atop';
    if (o.under > 0.01) {
      const gr = g.createLinearGradient(0, oy + 6 * k, 0, oy - 52 * k);
      gr.addColorStop(0, `rgba(255,120,40,${(0.62 * o.under).toFixed(3)})`);
      gr.addColorStop(0.55, `rgba(230,60,20,${(0.28 * o.under).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(180,30,10,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    if (o.sil > 0.01) {
      g.globalAlpha = clamp(o.sil, 0, 1);
      g.fillStyle = 'rgb(46,8,5)';
      g.fillRect(0, 0, w, h);
    }
    g.restore();
    if (o.wl != null) {
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, clamp(oy + (o.wl - o.y), 0, h));
      g.globalCompositeOperation = 'source-over';
    }
    const sq = o.squash == null ? 1 : o.squash;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.drawImage(A, 0, 0, w, h, Math.round(o.x - ox), Math.round(o.y - oy * sq), w, Math.round(h * sq));
    ctx.restore();
  }
  /** Sombra suave no chão sob o corpo. */
  function drawBodyShadow(ctx, x, y, r, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = '#050202';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r, r * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ================= dentes de pedra (as quatro rochas maiores) ================= */
  const PW = 48, PH = 78;
  const toothCache = {};
  /** Três presas de basalto que saem do chão. variant 0..3 muda a inclinação e o espelhamento. */
  function toothBuild(variant, chipped) {
    const key = variant + (chipped ? 'c' : 'f');
    if (toothCache[key]) return toothCache[key];
    const base = mk(PW, PH), glw = mk(PW, PH);
    const g = base.getContext('2d'), gg = glw.getContext('2d');
    const flip = variant % 2 ? -1 : 1;
    const spikes = [
      { xc: PW / 2 + flip * 1, top: 4 + (variant % 3) * 2, hw: 11.5, lean: flip * (2.5 + (variant % 2)) },
      { xc: PW / 2 - flip * 13, top: 28 + (variant % 2) * 4, hw: 7.2, lean: -flip * 2.2 },
      { xc: PW / 2 + flip * 14, top: 38 - (variant % 3) * 2, hw: 6.2, lean: flip * 1.5 }
    ];
    const yBase = PH - 6;
    const mask = new Uint8Array(PW * PH);
    const shade = new Float32Array(PW * PH);
    const cm = new Uint8Array(PW * PH);               // pedaço da face direita da presa maior que se solta
    for (let y = 0; y < PH; y++) {
      for (let x = 0; x < PW; x++) {
        let inside = 0;
        for (let s = 0; s < 3; s++) {
          const sp = spikes[s];
          if (y < sp.top || y > yBase) continue;
          const u = (y - sp.top) / (yBase - sp.top);
          const xc = sp.xc + sp.lean * (1 - u) + (vnoise(y / 5, variant * 3 + s, 3) - 0.5) * 2.4;
          const hw = sp.hw * Math.pow(u, 0.82) + (u < 0.04 ? 0 : 0.4);
          const dx = x + 0.5 - xc;
          if (Math.abs(dx) <= hw) {
            const side = dx < 0 ? 1 : -1;             // face esquerda clara, direita escura (luz vinda da esquerda)
            let vv = 0.52 + side * 0.22 * (1 - Math.abs(dx) / Math.max(1, hw) * 0.3);
            vv += (vnoise(x / 2.4, y / 5.5, variant + 5) - 0.5) * 0.3;
            if (Math.abs(dx) < 0.9) vv += 0.2;         // aresta
            if (y % 8 === 3 + s) vv -= 0.16;           // estratos
            if (u < 0.12) vv += 0.15;
            if (!inside || s === 0) shade[y * PW + x] = vv;
            inside = 1;
            if (s === 0 && dx > 0.8 && y >= sp.top + 7 && y <= sp.top + 24 + ((dx * 0.6) | 0)) cm[y * PW + x] = 1;
          }
        }
        // montículo de entulho na base
        if (y > yBase - 4 && y <= yBase + 3) {
          const hw = 22 - Math.abs(y - (yBase - 1)) * 1.8;
          if (Math.abs(x + 0.5 - PW / 2) < hw) { inside = 1; shade[y * PW + x] = 0.34 + (vnoise(x / 2, y / 2, variant + 11) - 0.5) * 0.4; cm[y * PW + x] = 0; }
        }
        if (!inside) continue;
        if (chipped && cm[y * PW + x]) continue;
        mask[y * PW + x] = 1;
      }
    }
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (!mask[y * PW + x]) continue;
      let v = shade[y * PW + x];
      const wetBase = clamp((y - (PH - 18)) / 12, 0, 1);
      v -= wetBase * 0.1;
      let k = clamp(Math.floor(v * 7 + bay(x, y) * 0.8 - 0.4), 0, 7);
      let col = BS[1 + k > 8 ? 8 : 1 + k];
      if (hash(x, y, variant + 70) > 0.985) col = BS[8];
      // uma fresta de dentro do bloco quebrado: pedra clara recém exposta
      if (chipped && variant === 1) {
        const near = [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, 2]].some(d => { const xx = x + d[0], yy = y + d[1]; return xx >= 0 && yy >= 0 && xx < PW && yy < PH && cm[yy * PW + xx]; });
        if (near) col = DU[3 + ((x + y) & 1)];
      }
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
    // contorno escuro
    const im = g.getImageData(0, 0, PW, PH), d = im.data;
    const al = (x, y) => (x < 0 || y < 0 || x >= PW || y >= PH ? 0 : d[(y * PW + x) * 4 + 3]);
    const out = g.createImageData(PW, PH);
    out.data.set(d);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (al(x, y)) continue;
      if (al(x - 1, y) || al(x + 1, y) || al(x, y - 1) || al(x, y + 1)) {
        const i = (y * PW + x) * 4;
        out.data[i] = 7; out.data[i + 1] = 5; out.data[i + 2] = 6; out.data[i + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
    // frestas de lava fria que acendem junto com as rachaduras do chão
    const r = rng(variant * 61 + 5);
    for (let n = 0; n < 2; n++) {
      let x = PW / 2 + (n ? 6 : -5) + (r() - 0.5) * 6, y = yBase - 2 - r() * 4, a = -Math.PI / 2 + (r() - 0.5) * 0.5;
      const len = 18 + r() * 14;
      for (let i = 0; i < len; i++) {
        a = -Math.PI / 2 + Math.sin(i * 0.9 + n * 3) * 0.7 + (r() - 0.5) * 0.4;
        x += Math.cos(a) * 0.8; y += Math.sin(a) * 0.9;
        const xi = Math.round(x), yi = Math.round(y);
        if (xi < 0 || yi < 0 || xi >= PW || yi >= PH || !out.data[(yi * PW + xi) * 4 + 3]) continue;
        g.fillStyle = '#12060a'; g.fillRect(xi, yi, 1, 1);
        gg.fillStyle = i % 5 === 0 ? EM[4] : EM[3]; gg.fillRect(xi, yi, 1, 1);
        gg.globalAlpha = 0.35; gg.fillStyle = EM[2];
        gg.fillRect(xi - 1, yi, 1, 1); gg.fillRect(xi + 1, yi, 1, 1);
        gg.globalAlpha = 1;
      }
    }
    return (toothCache[key] = { base, glow: glw, cm });
  }
  /** O pedaço que se solta da presa maior da variante 1. */
  let chunkC = null;
  function chunkBuild() {
    if (chunkC) return chunkC;
    const T = toothBuild(1, false);
    const c = mk(PW, PH), g = c.getContext('2d');
    g.drawImage(T.base, 0, 0);
    const mk2 = g.getImageData(0, 0, PW, PH), d = mk2.data;
    let x0 = PW, y0 = PH, x1 = 0, y1 = 0;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = (y * PW + x) * 4;
      if (!T.cm[y * PW + x]) { d[i + 3] = 0; continue; }
      if (d[i + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    g.putImageData(mk2, 0, 0);
    const w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1);
    const o = mk(w, h);
    o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, w, h);
    return (chunkC = { c: o, ox: x0, oy: y0 });
  }
  /** (cx,cy) = centro do bloco 2×2 no mundo. lit 0..1 brilho das frestas. dustAge: lista de idades (s) desde cada tremor. */
  function drawTooth(ctx, cx, cy, ts, variant, now, lit, shake, o) {
    const chipped = !!(o && o.chipped);
    const P = toothBuild(variant, chipped);
    const x = Math.round((cx - PW * PX / 2 + (shake ? Math.round(Math.sin(now * 53 + variant) * shake) * PX : 0)) / PX) * PX;
    const y = Math.round((cy + ts * 0.95 - PH * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#050202';
    ctx.beginPath();
    ctx.ellipse(cx + 9, cy + ts * 0.98, ts * 1.3, ts * 0.34, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(P.base, x, y, PW * PX, PH * PX);
    if (lit > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(lit, 0, 1);
      ctx.drawImage(P.glow, x, y, PW * PX, PH * PX);
      ctx.globalAlpha = clamp(lit * 0.5, 0, 1);
      ctx.drawImage(P.glow, x - PX, y, PW * PX, PH * PX);
      ctx.drawImage(P.glow, x + PX, y, PW * PX, PH * PX);
      ctx.globalCompositeOperation = 'source-over';
    }
    // poeira que escorre pelas faces
    if (o && o.dust) {
      const B = new Batch();
      for (const age of o.dust) {
        if (age < 0 || age > 2.4) continue;
        const k = 1 - age / 2.4;
        for (let i = 0; i < 20; i++) {
          const h = hash(i, variant, 160 + (age * 0 | 0)), h2 = hash(i, variant, 161);
          const px = x + (10 + h * 28) * PX + Math.sin(age * 5 + i) * 2;
          const py = y + (6 + h2 * 20) * PX + age * (26 + h * 30);
          if (py > y + (PH - 4) * PX) continue;
          B.add(h2 > 0.5 ? DU[3] : DU[2], k * (0.4 + 0.5 * h), px, py, h > 0.7 ? 2 : 1);
        }
      }
      B.flush(ctx);
    }
    // pedaço que cai e fica no chão
    if (o && o.chunkT != null && o.chunkT >= 0) {
      const C = chunkBuild(), u = o.chunkT, FALL = 0.6;
      const k = Math.min(1, u / FALL);
      const wx = x + C.ox * PX, wy = y + C.oy * PX;
      const restX = x + (PW / 2 + 9) * PX, restY = cy + ts * 0.95 - C.c.height * PX * 0.55;
      const px = lerp(wx, restX, k), py = lerp(wy, restY, k * k);
      ctx.save();
      ctx.translate(Math.round(px + C.c.width * PX / 2), Math.round(py + C.c.height * PX / 2));
      ctx.rotate(k * 0.5);
      ctx.drawImage(C.c, -C.c.width * PX / 2, -C.c.height * PX / 2, C.c.width * PX, C.c.height * PX);
      ctx.restore();
      if (u >= FALL && u < FALL + 1.2) {
        const pa = (u - FALL) / 1.2;
        puff(ctx, restX + C.c.width * PX / 2, restY + C.c.height * PX, pa, 2.3, 77, (1 - pa) * 0.85);
      }
    }
    ctx.restore();
  }

  /* ================= paisagem ao fundo (cratera, anel de rochas, montanhas) ================= */
  const BG_WT = 64, BG_HT = 48;
  let BG = null;
  let bgState = null;
  /** Divide a pintura do fundo em passos (um por faixa de linhas) para não travar o quadro. */
  function bgSteps(ts) {
    if (BG) return [];
    const GW = BG_WT * 16, GH = BG_HT * 16;                     // 16 = G.Tiles.T (células por tile)
    const cs = ts / PX;                                          // células por tile
    const CXp = GW * PX / 2, CYp = GH * PX / 2;
    const st = bgState = {
      ts, GW, GH, base: new Uint32Array(GW * GH), vein: new Uint32Array(GW * GH),
      g1: seedGrid(5.2 * ts, -CXp - 5.2 * ts, -CYp - 5.2 * ts, Math.ceil(2 * CXp / (5.2 * ts)) + 3, Math.ceil(2 * CYp / (5.2 * ts)) + 3, 301),
      g2: seedGrid(1.55 * ts, -CXp - 1.55 * ts, -CYp - 1.55 * ts, Math.ceil(2 * CXp / (1.55 * ts)) + 3, Math.ceil(2 * CYp / (1.55 * ts)) + 3, 401)
    };
    const ramp = [BS_RGB[1], BS_RGB[2], BS_RGB[3], BS_RGB[4], BS_RGB[5], BS_RGB[6], BS_RGB[7]];
    const N_STEPS = 5;
    const steps = [];
    for (let s = 0; s < N_STEPS; s++) {
      steps.push(() => {
        const r0 = Math.floor(GH * s / N_STEPS), r1 = Math.floor(GH * (s + 1) / N_STEPS);
        for (let Y = r0; Y < r1; Y++) {
          const y = (Y + 0.5) * PX - CYp, ty = y / ts;
          for (let X = 0; X < GW; X++) {
            const x = (X + 0.5) * PX - CXp, tx = x / ts, i = Y * GW + X;
            const rt = Math.hypot(tx, ty);
            if (rt < 10.4) { st.base[i] = pack(BS_RGB[1][0], BS_RGB[1][1], BS_RGB[1][2], 255); continue; }   // fica sob a plataforma
            const ang = Math.atan2(ty, tx);
            const ringOut = 13.4 + (vnoise(Math.cos(ang) * 1.9 + 5, Math.sin(ang) * 1.9 + 5, 11) - 0.5) * 4.4
              + (vnoise(Math.cos(ang) * 6 + 3, Math.sin(ang) * 6 + 3, 12) - 0.5) * 1.4 + 1.9 * Math.max(0, Math.sin(ang)) * Math.max(0, Math.sin(ang));
            let c;
            if (rt < ringOut) {
              // anel de pedras irregulares: cúpulas sombreadas
              const V = vor(st.g2, x, y);
              const idh = hash(V.k1 % 977, (V.k1 / 977) | 0, 410);
              const du = V.d1 / (0.9 * ts);
              let v = 0.5 + (idh - 0.5) * 0.3 - du * 0.4 + ((x - V.sx) * LIGHT[0] + (y - V.sy) * LIGHT[1]) / (1.4 * ts) * 0.32;
              v += (vnoise(x / (PX * 3), y / (PX * 3), 14) - 0.5) * 0.3;
              if (V.e < PX * 1.1) v -= 0.3;
              const edgeFade = clamp((ringOut - rt) / 0.9, 0, 1);
              v = lerp(0.18, v, edgeFade);                            // contorno externo mais escuro (sombra)
              // a luz que vem do centro tinge de laranja fraco as faces voltadas para ele
              const k = clamp(Math.floor(v * 8 + bay(X, Y) * 0.8 - 0.4), 0, 6);
              c = ramp[k];
              if (hash(X, Y, 15) > 0.99) c = BS_RGB[8];
            } else {
              const V = vor(st.g1, x, y);
              const idh = hash(V.k1 % 977, (V.k1 / 977) | 0, 310);
              let v = 0.27 + (idh - 0.5) * 0.2 + ((x - V.sx) * LIGHT[0] + (y - V.sy) * LIGHT[1]) / (5.2 * ts) * 0.3;
              v += (vnoise(x / (PX * 7), y / (PX * 7), 16) - 0.5) * 0.3 + (vnoise(x / (PX * 2), y / (PX * 2), 17) - 0.5) * 0.14;
              v -= clamp((rt - 15) / 22, 0, 1) * 0.2;
              const pairH = hash(Math.min(V.k1, V.k2), Math.max(V.k1, V.k2), 355);
              const mountain = rt > 17.5 ? (() => {
                const n = 1 - Math.abs(2 * (vnoise(x / (PX * 38), y / (PX * 38), 520) * 0.65 + vnoise(x / (PX * 15), y / (PX * 15), 521) * 0.35) - 1);
                return smooth((n - 0.5) / 0.22) * smooth((rt - 17.5) / 3);
              })() : 0;
              if (V.e < PX * 0.9 && mountain < 0.4) {
                c = pairH > 0.84 && rt > 15.5 ? [60, 12, 6] : BS_RGB[0];
                if (pairH > 0.84 && rt > 15.5 && vnoise(x / (PX * 9), y / (PX * 9), 66) > 0.35) {
                  const e2 = EM_RGB[2 + (hash(X, Y, 8) > 0.7 ? 1 : 0)];
                  st.vein[i] = pack(e2[0], e2[1], e2[2], 255);
                }
              } else {
                if (V.e < PX * 2) v += (V.nx * LIGHT[0] + V.ny * LIGHT[1]) > 0 ? 0.14 : -0.1;
                if (mountain > 0.02) {
                  // faces das montanhas: gradiente do relevo
                  const h1 = vnoise(x / (PX * 38), y / (PX * 38), 520) * 0.65 + vnoise(x / (PX * 15), y / (PX * 15), 521) * 0.35;
                  const h2 = vnoise((x - PX * 3) / (PX * 38), (y - PX * 3) / (PX * 38), 520) * 0.65 + vnoise((x - PX * 3) / (PX * 15), (y - PX * 3) / (PX * 15), 521) * 0.35;
                  v = lerp(v, 0.18 + (h1 - h2) * 9 + h1 * 0.25, mountain);
                  v += (vnoise(x / (PX * 2.2), y / (PX * 2.2), 522) - 0.5) * 0.22 * mountain;
                }
                const k = clamp(Math.floor(v * 8 + bay(X, Y) * 0.8 - 0.4), 0, 6);
                c = ramp[k];
                const du = vnoise(x / (PX * 11), y / (PX * 11), 19);
                if (du > 0.66 && bay(X, Y) < (du - 0.62) * 3 && mountain < 0.3) c = DU_RGB[clamp(Math.floor(v * 5), 0, 3)];
              }
            }
            // as bordas do quadro se misturam à cor plana de fora
            const edge = smooth((Math.max(Math.abs(tx) / (BG_WT / 2), Math.abs(ty) / (BG_HT / 2)) - 0.84) / 0.16);
            if (edge > 0) c = [lerp(c[0], BS_RGB[1][0], edge), lerp(c[1], BS_RGB[1][1], edge), lerp(c[2], BS_RGB[1][2], edge)];
            st.base[i] = pack(c[0] | 0, c[1] | 0, c[2] | 0, 255);
          }
        }
      });
    }
    steps.push(() => {
      const toC = arr => {
        const c = mk(GW, GH), g = c.getContext('2d'), im = g.createImageData(GW, GH);
        new Uint32Array(im.data.buffer).set(arr);
        g.putImageData(im, 0, 0);
        return c;
      };
      BG = { base: toC(st.base), vein: toC(st.vein), GW, GH, cx: GW * PX / 2, cy: GH * PX / 2 };
      bgState = null;
    });
    return steps;
  }
  function bgReady() { return !!BG; }
  /** Preenche a tela com o fundo. o.vein 0..1: brilho das veias de lava distantes. */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    const cam = G.Camera;
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = BS[1];
    ctx.fillRect(x0, y0, w, h);
    if (BG) {
      const bx = Math.round((ax - BG.cx) / PX) * PX, by = Math.round((ay - BG.cy) / PX) * PX;
      const sx = clamp(Math.floor((x0 - bx) / PX), 0, BG.GW), sy = clamp(Math.floor((y0 - by) / PX), 0, BG.GH);
      const ex = clamp(Math.ceil((x0 + w - bx) / PX), 0, BG.GW), ey = clamp(Math.ceil((y0 + h - by) / PX), 0, BG.GH);
      if (ex > sx && ey > sy) {
        ctx.drawImage(BG.base, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        if (o.vein > 0.01) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(o.vein * (0.8 + 0.2 * Math.sin(o.now * 2.1)), 0, 1);
          ctx.drawImage(BG.vein, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        }
      }
    }
    ctx.restore();
  }
  /** Colunas de fumaça distantes; disperse 0..1 as desfaz num fio que se abre. */
  function drawSmoke(ctx, plan, ax, ay, ts, now, disperse, vis) {
    if (vis < 0.02) return;
    const B = new Batch();
    for (const col of plan.smoke) {
      const bx = ax + col.x * ts, by = ay + col.y * ts;
      if (!G.Camera.sees(bx, by - ts * 8, ts * 8)) continue;
      for (let i = 0; i < 34; i++) {
        const u = frac(now * 0.05 * col.k + i / 34), h = hash(i, col.x | 0, 180);
        const rise = u * ts * 9.5 * (1 + disperse * 0.6);
        const spread = (3 + u * 28) * (1 + disperse * 1.8) + h * 4;
        const wobble = Math.sin(now * 0.4 + i) * 6 * u + disperse * u * ts * 4 * (h - 0.3);
        const x = bx + (h - 0.5) * spread * 2 + wobble, y = by - rise;
        const rr = (4 + u * 9) * (1 + disperse * 0.8);
        const a = vis * (1 - u) * smooth(u * 6) * (0.5 - disperse * 0.3) * (0.6 + 0.4 * hash(i, 1, 181));
        for (let yy = -rr; yy <= rr; yy += PX) {
          const hw = Math.sqrt(Math.max(0, rr * rr - yy * yy));
          for (let xx = -hw; xx <= hw; xx += PX * 2) {
            if (hash(((x + xx) / PX) | 0, ((y + yy) / PX) | 0, 182) > 0.72) continue;
            const lit = (xx * LIGHT[0] + yy * LIGHT[1]) < 0;
            B.add(lit ? DU[1] : BS[2], a, x + xx, y + yy, 2);
          }
        }
      }
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= céu (tela): nuvens, calor, graduação ================= */
  const CWc = 176, CHc = 99;
  let cloudField = null, cloudCv = null, cloudImg = null, cloudU = null;
  function cloudInit() {
    cloudField = new Float32Array(CWc * CHc);
    for (let y = 0; y < CHc; y++) for (let x = 0; x < CWc; x++) {
      const px = x / CWc * 6, py = y / CHc * 3.4;
      const n = 0.55 * pnoise(px, py, 6, 3, 601) + 0.3 * pnoise(px * 2.1, py * 2.1, 12, 7, 602) + 0.15 * pnoise(px * 4.3, py * 4.3, 26, 14, 603);
      cloudField[y * CWc + x] = n;
    }
    cloudCv = mk(CWc, CHc);
    cloudImg = cloudCv.getContext('2d').createImageData(CWc, CHc);
    cloudU = new Uint32Array(cloudImg.data.buffer);
  }
  function pnoise(x, y, px, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const X0 = ((xi % px) + px) % px, X1 = (X0 + 1) % px, Y0 = ((yi % py) + py) % py, Y1 = (Y0 + 1) % py;
    return lerp(lerp(hash(X0, Y0, s), hash(X1, Y0, s), u), lerp(hash(X0, Y1, s), hash(X1, Y1, s), u), v);
  }
  /** Nuvens pesadas. cover 0..1, hole 0..1 (abertura em (hx,hy) da tela), warm 0..1 (cor de cobre), amax = opacidade máxima. */
  function drawClouds(ctx, w, h, o) {
    if (o.cover < 0.01) return;
    if (!cloudField) cloudInit();
    const asp = CWc / CHc, thr = 1 - 0.78 * o.cover;
    const off = Math.floor(o.now * 1.6);
    const hr = 0.1 + 0.34 * o.hole;
    for (let y = 0; y < CHc; y++) {
      const ny = y / CHc;
      for (let x = 0; x < CWc; x++) {
        const i = y * CWc + x;
        const d = cloudField[y * CWc + ((x + off) % CWc)];
        let m = smooth((d - thr) / 0.3);
        let rim = 0;
        if (o.hole > 0.01) {
          const dist = Math.hypot((x / CWc - o.hx) * asp, ny - o.hy);
          const q = dist / hr;
          if (q < 1) {
            m *= smooth((q - 0.45) / 0.55);
            rim = Math.exp(-Math.pow((q - 0.82) / 0.22, 2)) * o.hole;
          } else rim = Math.exp(-Math.pow((q - 0.95) / 0.35, 2)) * 0.5 * o.hole;
        }
        const a = clamp(m * o.cover * 1.1, 0, 1);
        const q = Math.floor(a * 4.2 + bay(x, y) * 0.8 - 0.2);
        if (q <= 0) { cloudU[i] = 0; continue; }
        const lv = clamp(d * 1.1, 0, 1);
        let r = 34 + 40 * lv, g = 26 + 28 * lv, b = 24 + 22 * lv;
        const wm = o.warm * (0.4 + 0.6 * lv);
        r = lerp(r, 120 + 90 * lv, wm); g = lerp(g, 52 + 40 * lv, wm); b = lerp(b, 30 + 16 * lv, wm);
        r += 190 * rim; g += 96 * rim; b += 30 * rim;
        cloudU[i] = pack(Math.min(255, r) | 0, Math.min(255, g) | 0, Math.min(255, b) | 0, [0, 80, 150, 215, 250][clamp(q, 0, 4)]);
      }
    }
    cloudCv.getContext('2d').putImageData(cloudImg, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.amax == null ? 0.7 : o.amax;
    ctx.drawImage(cloudCv, 0, 0, w, h);
    ctx.restore();
  }
  /** Tom da cena: marrom pesado → cobre e vermelho. flash = luz vermelha de baixo. */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.2, w / 2, h * 0.52, Math.max(w, h) * 0.76);
      g.addColorStop(0, `rgba(26,10,6,${(o.dark * 0.12).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(20,6,4,${(o.dark * 0.5).toFixed(3)})`);
      g.addColorStop(1, `rgba(8,2,1,${Math.min(0.9, o.dark * 1.0).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.dim > 0.01) {                              // luz baixa e fumacenta do começo
      ctx.fillStyle = `rgba(56,34,26,${(o.dim * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.warm > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(255,112,40,${(o.warm * 0.26).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(200,70,24,${(o.warm * 0.07).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
      g.addColorStop(0, `rgba(255,150,70,${(o.flash * 0.5).toFixed(3)})`);
      g.addColorStop(1, `rgba(255,60,20,${(o.flash * 0.16).toFixed(3)})`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
  /** Distorção do ar quente: faixas horizontais da própria tela, deslocadas. rect em px de tela (css). */
  function drawHeat(ctx, w, h, rect, amp, now) {
    if (amp < 0.02) return;
    const cv = ctx.canvas;
    if (!cv || !cv.width) return;
    const kx = cv.width / w, ky = cv.height / h;
    const y0 = Math.max(0, Math.floor(rect.y0)), y1 = Math.min(h, Math.ceil(rect.y1));
    const x0 = Math.max(0, Math.floor(rect.x0)), x1 = Math.min(w, Math.ceil(rect.x1));
    if (y1 <= y0 || x1 <= x0) return;
    const SH = 4;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    for (let y = y0; y < y1; y += SH) {
      const fall = smooth((y - y0) / Math.max(1, (y1 - y0) * 0.5)) * (1 - smooth((y - (y1 - (y1 - y0) * 0.3)) / Math.max(1, (y1 - y0) * 0.3)));
      const dx = Math.round(Math.sin(y * 0.052 + now * 3.3) * amp * 2.2 * (0.35 + 0.65 * fall) * kx);
      if (!dx) continue;
      ctx.drawImage(cv, x0 * kx, y * ky, (x1 - x0) * kx, SH * ky, x0 * kx + dx, y * ky, (x1 - x0) * kx, SH * ky);
    }
    ctx.restore();
  }

  return {
    makePlan, makeFloor, bgSteps, bgReady, drawBackdrop, drawSmoke,
    drawFloorBase, drawCracks, drawHole, drawUnder, drawClaw, drawStones, drawPuff, drawShock, drawMotes, drawEmbers, drawBeam,
    drawBody, drawBodyShadow, drawRoarWaves, drawTooth, drawClouds, drawGrade, drawHeat,
    glow, cell, hash, smooth, lerp, clamp, clawFront, NB, R_HOLE, SLAB_D, CLAW_P0, CLAW_RING,
    BS, DU, EM
  };
})();
