/* ============ registeel-fx.js — pixel art procedural do Registeel na fenda ============
 * "O Despertar da Tumba". Câmara circular dentro de uma tumba antiga: piso de placas de aço gasto e pedra
 * de chumbo em anéis, canais com marcas geométricas que acendem em verde-azulado, uma plataforma central de
 * oito cunhas (íris) sobre um poço, muro de pedra escura com placas metálicas aparafusadas, uma abertura
 * estreita no teto por onde cai um feixe cinza, poeira, sucata junto ao muro e quatro pedestais baixos.
 * As peças pesadas (piso, muro, íris, plaquetas) são rasterizadas uma vez; o resto é função do tempo
 * (debugSeek funciona). Tudo em células de G.Sprites.PX píxeis.
 */
G.RegisteelFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const frac = v => v - Math.floor(v);
  const bump = (t, t0, w) => { const d = (t - t0) / w; return Math.exp(-d * d); };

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
  // aço velho: do quase preto ao reflexo frio
  const ST = ['#07090c', '#0e1217', '#161c23', '#1f2730', '#2b3540', '#3a4653', '#4d5b69', '#657584', '#8394a3', '#a9b8c4', '#d3dde5'];
  // pedra de chumbo e poeira
  const LD = ['#060504', '#0e0c0a', '#171411', '#221e19', '#302a23', '#413a31', '#564d41', '#6f6454', '#8b7f6c', '#aa9d86'];
  // ferrugem
  const RU = ['#1d130d', '#34200f', '#4c2d14', '#6a3d1a'];
  // luz das marcas: verde-azulado
  const GL = ['#06222b', '#0c4a52', '#13766f', '#22a98f', '#4fd9b4', '#98f5d6', '#e3fff3'];
  // brasa dos pontos do Registeel (a mesma cor do sprite no pico)
  const OR = ['#3a1810', '#7a2a18', '#c4482a', '#ff875f', '#ffb892', '#ffe6cf'];
  const ST_RGB = ST.map(hexRGB), LD_RGB = LD.map(hexRGB), RU_RGB = RU.map(hexRGB);
  const LIGHT = [-0.6, -0.8];
  const litColor = v => GL[clamp(Math.floor(v * 6.99), 0, 6)];

  /* ---------------- geometria (tiles) ---------------- */
  const CPT = 16;                       // células por tile
  const R_PLAT = 11.3;
  const R_C = 2.4;                      // íris central
  const R_LIP = 4.0;                    // colar que cobre as cunhas quando deslizam
  const R_CHB = 5.7, R_CHA = 8.0;       // centros dos canais das marcas
  const NA = 16, NB = 8, NSEAM = 8, NBK = 20;
  const WALL_H = 3.0, WALL_T = 2.5;
  const NPLAQ = 8;
  const RINGS = [
    { r0: R_LIP, r1: 5.3, n: 12 }, { r0: 5.3, r1: 6.1, ch: 'B' }, { r0: 6.1, r1: 7.5, n: 18 },
    { r0: 7.5, r1: 8.5, ch: 'A' }, { r0: 8.5, r1: 10.0, n: 26 }, { r0: 10.0, r1: R_PLAT + 0.3, n: 34 }
  ];
  const angA = i => -Math.PI / 2 + (11.25 + i * 22.5) * Math.PI / 180;
  const angB = i => -Math.PI / 2 + (22.5 + i * 45) * Math.PI / 180;
  const angR = k => -Math.PI / 2 + k * Math.PI / 4;           // costuras da íris e sulcos radiais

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
    g.addColorStop(0, inner || 'rgba(120,255,215,0.9)');
    g.addColorStop(0.45, outer || 'rgba(30,170,150,0.26)');
    g.addColorStop(1, 'rgba(10,80,90,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /** Agrupa células por cor/opacidade num Path2D: um fill por grupo. */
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
  const toCanvas = (arr, w, h) => {
    const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    new Uint32Array(im.data.buffer).set(arr);
    g.putImageData(im, 0, 0);
    return c;
  };

  /* ================= geometria das marcas e sulcos ================= */
  let GEO = null;
  /** Rasteriza uma forma em células (coordenadas relativas ao centro, em células). */
  function shapeCells(kind, cx, cy, ang) {
    const out = [], n = [Math.cos(ang), Math.sin(ang)], t = [-n[1], n[0]];
    const R = 12;
    for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const v = dx * n[0] + dy * n[1], u = dx * t[0] + dy * t[1];
      let on = false;
      if (kind === 0) {
        // losango com ponto central e três pontas curtas
        const d = Math.abs(u) / 5.4 + Math.abs(v) / 7.4;
        on = (d >= 0.8 && d <= 1.0) || (Math.abs(u) <= 1 && Math.abs(v) <= 1) ||
          (Math.abs(u) <= 0.9 && Math.abs(v) > 8 && Math.abs(v) < 10.6 && v > -9) || (Math.abs(u) <= 0.9 && v < -8 && v > -10.6);
      } else {
        // triângulo apontando para fora, base com barra e ponto
        const w = (8.4 - v) / 13.4 * 6.6;
        on = (v >= -5 && v <= 8.4 && Math.abs(u) <= w && Math.abs(u) >= w - 1.5) || (v >= -5.2 && v <= -3.8 && Math.abs(u) <= 6.8) ||
          (Math.abs(u) <= 1 && Math.abs(v - 0.8) <= 1) || (Math.abs(u) <= 0.9 && v > 8.6 && v < 11);
      }
      if (on) out.push(x, y);
    }
    return out;
  }
  const pathOf = (arr, halo) => {
    const p = new Path2D();
    for (let q = 0; q < arr.length; q += 2) {
      if (halo) p.rect((arr[q] - 1) * PX, (arr[q + 1] - 1) * PX, PX * 3, PX * 3);
      else p.rect(arr[q] * PX, arr[q + 1] * PX, PX, PX);
    }
    return p;
  };
  /** Sulco em buckets por progresso (u 0..1). */
  function grooveOf(cells) {
    const core = Array.from({ length: NBK }, () => []);
    for (const c of cells) core[clamp(Math.floor(c[2] * NBK), 0, NBK - 1)].push(c[0], c[1]);
    const all = [];
    core.forEach(a => all.push(...a));
    return { b: core.map(a => ({ core: pathOf(a), halo: pathOf(a, true), n: a.length / 2 })), all: pathOf(all), allHalo: pathOf(all, true), raw: all };
  }
  function ringCells(r, gaps, gapHalf) {
    const R = r * CPT, set = new Map(), da = 0.55 / R;
    for (let a = -Math.PI; a < Math.PI; a += da) {
      let skip = false;
      for (const g of gaps) { let d = Math.abs(a - g); if (d > Math.PI) d = TAU - d; if (d * R < gapHalf) { skip = true; break; } }
      if (skip) continue;
      const x = Math.floor(Math.cos(a) * R), y = Math.floor(Math.sin(a) * R);
      const k = x * 4096 + y;
      if (!set.has(k)) set.set(k, [x, y, frac((a + Math.PI / 2) / TAU)]);
    }
    return [...set.values()];
  }
  function geo() {
    if (GEO) return GEO;
    const marksA = [], marksB = [];
    for (let i = 0; i < NA; i++) {
      const a = angA(i), cx = Math.cos(a) * R_CHA * CPT, cy = Math.sin(a) * R_CHA * CPT, cells = shapeCells(0, cx, cy, a);
      marksA.push({ a, cx, cy, cells, core: pathOf(cells), halo: pathOf(cells, true) });
    }
    for (let i = 0; i < NB; i++) {
      const a = angB(i), cx = Math.cos(a) * R_CHB * CPT, cy = Math.sin(a) * R_CHB * CPT, cells = shapeCells(1, cx, cy, a);
      marksB.push({ a, cx, cy, cells, core: pathOf(cells), halo: pathOf(cells, true) });
    }
    const ringA = grooveOf(ringCells(R_CHA, marksA.map(m => m.a), 11));
    const ringB = grooveOf(ringCells(R_CHB, marksB.map(m => m.a), 10));
    const ringL = grooveOf(ringCells(3.45, [], 0));
    const edge = grooveOf(ringCells(R_C + 0.04, [], 0));
    // sulcos radiais: do canal externo até o colar; a luz corre para dentro (u cresce para o centro)
    const radC = [];
    const r0 = (R_LIP + 0.1) * CPT, r1 = (R_CHA - 0.75) * CPT;
    for (let k = 0; k < NSEAM; k++) {
      const a = angR(k), seen = new Set();
      for (let r = r0; r < r1; r += 0.5) {
        const x = Math.floor(Math.cos(a) * r), y = Math.floor(Math.sin(a) * r), key = x * 4096 + y;
        if (seen.has(key)) continue;
        seen.add(key);
        radC.push([x, y, (r1 - r) / (r1 - r0)]);
      }
    }
    const rad = grooveOf(radC);
    // costuras da íris, do centro para fora; uma lista por costura
    const Rc = Math.round(R_C * CPT), seams = [];
    for (let k = 0; k < NSEAM; k++) {
      const a = angR(k), seen = new Set(), cs = [];
      for (let r = 0; r < Rc; r += 0.5) {
        const x = Math.floor(Math.cos(a) * r), y = Math.floor(Math.sin(a) * r), key = x * 4096 + y;
        if (seen.has(key)) continue;
        seen.add(key);
        cs.push([x, y, r / Rc]);
      }
      seams.push(grooveOf(cs));
    }
    GEO = { marksA, marksB, ringA, ringB, ringL, edge, rad, seams };
    return GEO;
  }

  /* ================= piso ================= */
  let FLOOR = null, floorSt = null;
  function plateInfo(rt, ang) {
    for (let i = 0; i < RINGS.length; i++) if (rt >= RINGS[i].r0 && rt < RINGS[i].r1) return i;
    return -1;
  }
  function floorSteps(ts) {
    if (FLOOR && FLOOR.ts === ts) return [];
    geo();
    const Rc = R_PLAT * CPT;
    const GW = Math.ceil((Rc + 8) * 2 / 2) * 2, C = GW / 2;
    const st = floorSt = { ts, GW, C, base: new Uint32Array(GW * GW) };
    const NS = 4, steps = [];
    for (let s = 0; s < NS; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GW * s / NS), Y1 = Math.floor(GW * (s + 1) / NS);
        for (let Y = Y0; Y < Y1; Y++) {
          const y = Y + 0.5 - C;
          for (let X = 0; X < GW; X++) {
            const x = X + 0.5 - C, i = Y * GW + X;
            const rad = Math.hypot(x, y), rt = rad / CPT, ang = Math.atan2(y, x);
            const rim = Rc + (vnoise(Math.cos(ang) * 2.2 + 20, Math.sin(ang) * 2.2 + 20, 7) - 0.5) * 1.2;
            if (rad > rim) continue;
            if (rt < R_LIP) { st.base[i] = pack(ST_RGB[0][0], ST_RGB[0][1], ST_RGB[0][2], 255); continue; }
            const ri = plateInfo(rt, ang), R = RINGS[ri];
            let c;
            const dr = Math.min(rad - R.r0 * CPT, R.r1 * CPT - rad);
            if (R.ch) {
              // canal: filete de aço escuro com trilho tracejado
              const dc = Math.abs(rad - (R.r0 + R.r1) / 2 * CPT);
              let v = 0.2 + (vnoise(x / 6, y / 6, 311) - 0.5) * 0.14;
              const dash = Math.floor(ang * rad / 5) & 1;
              c = ST_RGB[clamp(Math.floor(v * 8 + bay(X, Y) * 0.7), 1, 3)];
              if (dr < 1) c = ST_RGB[0];
              else if (dr < 2) c = (Math.cos(ang) * LIGHT[0] + Math.sin(ang) * LIGHT[1]) * (rad - (R.r0 + R.r1) / 2 * CPT) > 0 ? ST_RGB[2] : ST_RGB[6];
              else if (dc > 1.2 && dc < 2.6 && dash) c = ST_RGB[4];
              if (hash(X, Y, 312) > 0.985) c = LD_RGB[6];
            } else {
              const N = R.n, off = ri * 0.37;
              const a01 = (ang + Math.PI) / TAU * N + off, pi = Math.floor(a01), fa = a01 - pi;
              const pidx = ((pi % N) + N) % N;
              const da = Math.min(fa, 1 - fa) * TAU * rad / N;
              const e = Math.min(da, dr);
              const h1 = hash(ri, pidx, 301), h2 = hash(ri, pidx, 302);
              const type = h1 < 0.55 ? 0 : h1 < 0.82 ? 1 : 2;
              const ac = (pi + 0.5 - off) / N * TAU - Math.PI, rc = (R.r0 + R.r1) / 2 * CPT;
              const lx = x - Math.cos(ac) * rc, ly = y - Math.sin(ac) * rc;
              let v = 0.4 + (h2 - 0.5) * 0.14 + (lx * LIGHT[0] + ly * LIGHT[1]) / 36 * 0.16 + (vnoise(x / 9, y / 9, 303) - 0.5) * 0.14;
              if (type === 0 || type === 2) {
                // aço escovado: riscos longos na direção tangencial
                const tx = -Math.sin(ang), ty = Math.cos(ang);
                const brush = vnoise((x * tx + y * ty) / 16 + pidx, (x * ty * -1 + y * tx) / 1.4, 304);
                v += (brush - 0.5) * 0.12;
                c = ST_RGB[clamp(Math.floor(v * 8 + bay(X, Y) * 0.8 + 1.1), 2, 7)];
                if (hash(X, Y, 305) > 0.985) c = ST_RGB[8];
                if (type === 2) {
                  const r = vnoise(x / 6, y / 6, 306) + (vnoise(x / 2, y / 2, 307) - 0.5) * 0.22;
                  if (r > 0.6) c = RU_RGB[clamp(Math.floor((r - 0.6) * 9 + bay(X, Y) * 0.8), 0, 3)];
                }
              } else {
                // pedra de chumbo: grão grosso e manchas
                v += (vnoise(x / 3, y / 3, 308) - 0.5) * 0.18;
                c = LD_RGB[clamp(Math.floor(v * 8 + bay(X, Y) * 0.8 + 0.6), 1, 6)];
              }
              // rachaduras
              if ((type === 2 || h2 < 0.2) && Math.abs(vnoise(x / 7, y / 7, 309) - 0.5) < 0.016) c = ST_RGB[0];
              // arranhões claros
              if (Math.abs(vnoise(x / 15, y / 1.7 + pidx * 3, 310) - 0.5) < 0.01 && hash(X, Y, 313) > 0.3) c = type === 1 ? LD_RGB[7] : ST_RGB[8];
              // rebites nos cantos
              if (da > 2.4 && da < 4.6 && dr > 2.4 && dr < 4.6) {
                const q = Math.hypot(da - 3.5, dr - 3.5);
                if (q < 1.45) c = (lx * LIGHT[0] + ly * LIGHT[1]) > 0 || q < 0.7 ? ST_RGB[9] : ST_RGB[1];
              }
              // costuras: sulco escuro e chanfro
              if (e < 1.05) c = ST_RGB[0];
              else if (e < 2.05) {
                let nx, ny;
                if (dr <= da) { const s = rad - R.r0 * CPT < R.r1 * CPT - rad ? -1 : 1; nx = Math.cos(ang) * s; ny = Math.sin(ang) * s; }
                else { const s = fa < 0.5 ? -1 : 1; nx = -Math.sin(ang) * s; ny = Math.cos(ang) * s; }
                const lit = nx * LIGHT[0] + ny * LIGHT[1] > 0;
                c = lit ? (type === 1 ? LD_RGB[7] : ST_RGB[8]) : (type === 1 ? LD_RGB[2] : ST_RGB[2]);
              }
              // poeira: acumula nas costuras e nos cantos
              const corner = clamp((7 - Math.max(da, dr) * 0.9) / 7, 0, 1);
              const dust = clamp((7 - e) / 7, 0, 1) * 0.5 + corner * 0.3 + (vnoise(x / 8, y / 8, 314) - 0.5) * 0.16 + 0.05;
              if (e >= 1.05 && bay(X, Y) < dust * 0.62) c = LD_RGB[6 + (hash(X, Y, 315) > 0.6 ? 1 : 0) + (hash(X, Y, 316) > 0.92 ? 1 : 0)];
            }
            // borda externa: sombra do muro
            if (rad > rim - 1.5) c = ST_RGB[0];
            else if (rad > rim - 5) c = [c[0] * 0.78, c[1] * 0.78, c[2] * 0.78];
            st.base[i] = pack(clamp(c[0], 0, 255) | 0, clamp(c[1], 0, 255) | 0, clamp(c[2], 0, 255) | 0, 255);
          }
        }
      });
    }
    steps.push(() => floorFinish(st));
    return steps;
  }
  function floorFinish(st) {
    if (FLOOR && FLOOR.ts === st.ts) return;
    const { ts, GW, C } = st;
    const bc = toCanvas(st.base, GW, GW), g = bc.getContext('2d');
    const G_ = geo();
    // marcas e sulcos gravados (apagados): entalhe escuro com o chanfro de baixo claro
    const eng = [];
    G_.marksA.forEach(m => eng.push(m.cells));
    G_.marksB.forEach(m => eng.push(m.cells));
    [G_.ringA, G_.ringB, G_.ringL, G_.rad].forEach(r => eng.push(r.raw));
    G_.seams.forEach(s => eng.push(s.raw));
    g.fillStyle = ST[6];
    for (const arr of eng) for (let q = 0; q < arr.length; q += 2) g.fillRect(arr[q] + C + 1, arr[q + 1] + C + 1, 1, 1);
    g.fillStyle = ST[0];
    for (const arr of eng) for (let q = 0; q < arr.length; q += 2) g.fillRect(arr[q] + C, arr[q + 1] + C, 1, 1);
    FLOOR = Object.assign({ ts, GW, C, base: bc, W: GW * PX, H: GW * PX, pitR: R_C * ts }, buildPit(), buildWedges(), buildLip(), { geo: G_ });
    floorSt = null;
  }
  function floorOf(ts) {
    if (!FLOOR || FLOOR.ts !== ts) { for (const f of floorSteps(ts)) f(); }
    return FLOOR;
  }
  /** Poço: anéis de aço descendo, mais escuros a cada degrau. */
  function buildPit() {
    const Rc = Math.round(R_C * CPT), W = Rc * 2, arr = new Uint32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc, rad = Math.hypot(dx, dy);
      if (rad > Rc) continue;
      const u = rad / Rc, n = Math.floor((1 - u) * 6.4), fr = (1 - u) * 6.4 - n;
      const dir = rad > 0.01 ? (dx * 0.6 + dy * 0.8) / rad : 0;
      let v = 0.5 - n * 0.075 + dir * 0.13 * (1 - n / 7) + (vnoise(x / 3, y / 3, 321) - 0.5) * 0.1;
      let ci = clamp(Math.floor(v * 7 + bay(x, y) * 0.7), 0, 6);
      let c = ST_RGB[ci];
      if (fr < 0.1) c = ST_RGB[0];
      else if (fr < 0.2 && dir > 0) c = ST_RGB[clamp(ci + 2, 0, 8)];
      const rib = (Math.atan2(dy, dx) + Math.PI) / TAU * 16;
      if (Math.abs(rib - Math.round(rib)) * TAU * rad / 16 < 0.8 && u > 0.25) c = ST_RGB[clamp(ci - 1, 0, 6)];
      if (u < 0.2) c = ST_RGB[0];
      if (u > 0.2 && u < 0.7 && hash(x, y, 322) > 0.992) c = hexRGB(GL[2]);
      arr[y * W + x] = pack(c[0], c[1], c[2], 255);
    }
    return { pit: toCanvas(arr, W, W), Rc };
  }
  /** Cunhas da íris: aço com sulcos concêntricos, rebites e um chevron gravado. */
  function buildWedges() {
    const Rc = Math.round(R_C * CPT), W = Rc * 2, wedges = [], shadows = [], dirs = [];
    const wa0 = angR(0);
    const wid = new Int8Array(W * W).fill(-1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc;
      if (Math.hypot(dx, dy) > Rc) continue;
      let a = Math.atan2(dy, dx) - wa0;
      a = ((a % TAU) + TAU) % TAU;
      wid[y * W + x] = Math.floor(a / (TAU / NSEAM)) % NSEAM;
    }
    for (let w = 0; w < NSEAM; w++) {
      const arr = new Uint32Array(W * W), shd = new Uint8Array(W * W);
      const ac = wa0 + (w + 0.5) * TAU / NSEAM, ca = Math.cos(ac), sa = Math.sin(ac);
      const riv = [-0.2, 0.2].map(o => [Rc + Math.cos(ac + o) * 0.85 * Rc, Rc + Math.sin(ac + o) * 0.85 * Rc]);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (wid[i] !== w) continue;
        const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc, rad = Math.hypot(dx, dy), u = rad / Rc;
        let edge = false, lit = false;
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const xx = x + ox, yy = y + oy;
          const wn = xx < 0 || yy < 0 || xx >= W || yy >= W ? -1 : wid[yy * W + xx];
          if (wn !== w) { edge = true; if (ox + oy < 0) lit = true; }
        }
        let v = 0.56 + ((dx * LIGHT[0] + dy * LIGHT[1]) / Rc) * 0.2 + (vnoise(x / 6, y / 6, 331) - 0.5) * 0.12;
        const s = dx * ca + dy * sa, t = -dx * sa + dy * ca;
        v += (vnoise(s / 14, t / 1.5, 332) - 0.5) * 0.12;             // aço escovado ao longo do raio
        let c = ST_RGB[clamp(Math.floor(v * 8 + bay(x, y) * 0.7 + 1.3), 3, 8)];
        if (Math.abs(u - 0.72) < 0.022 || Math.abs(u - 0.42) < 0.02) c = ST_RGB[1];
        else if (Math.abs(u - 0.72) < 0.045 && dx * LIGHT[0] + dy * LIGHT[1] < 0) c = ST_RGB[9];
        const ch = Math.abs(Math.abs(t) - (0.64 * Rc - s) * 0.5);
        if (s > 0.2 * Rc && s < 0.64 * Rc && ch < 0.8) c = ST_RGB[2];
        if (u < 0.1) c = u < 0.06 ? ST_RGB[1] : ST_RGB[8];
        if (u > 0.93) c = (lit || dx * LIGHT[0] + dy * LIGHT[1] < 0) ? ST_RGB[9] : ST_RGB[5];
        for (const rv of riv) { const q = Math.hypot(x + 0.5 - rv[0], y + 0.5 - rv[1]); if (q < 1.5) c = (x + 0.5 <= rv[0] && y + 0.5 <= rv[1]) || q < 0.7 ? ST_RGB[10] : ST_RGB[2]; }
        if (edge) c = lit ? ST_RGB[10] : ST_RGB[2];
        if (hash(x, y, 333) > 0.99) c = ST_RGB[9];
        arr[i] = pack(c[0], c[1], c[2], 255);
        shd[i] = 1;
      }
      wedges.push(toCanvas(arr, W, W));
      const sh = new Uint32Array(W * W);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        let hit = false;
        for (let d = 1; d <= 3 && !hit; d++) if (y - d >= 0 && shd[(y - d) * W + x]) hit = true;
        if (hit && !shd[y * W + x]) { const c = ST_RGB[hash(x, y, 334) > 0.8 ? 4 : 1]; sh[y * W + x] = pack(c[0], c[1], c[2], 255); }
      }
      shadows.push(toCanvas(sh, W, W));
      dirs.push([ca, sa]);
    }
    return { wedges, shadows, dirs };
  }
  /** Colar: anel de aço pesado que cobre o trilho das cunhas. */
  function buildLip() {
    const Rl = Math.round(R_LIP * CPT), Ri = Math.round(R_C * CPT), W = Rl * 2, arr = new Uint32Array(W * W), N = 16;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - Rl, dy = y + 0.5 - Rl, rad = Math.hypot(dx, dy);
      if (rad > Rl || rad < Ri) continue;
      const ang = Math.atan2(dy, dx), a01 = (ang + Math.PI) / TAU * N, pi = Math.floor(a01), fa = a01 - pi;
      const da = Math.min(fa, 1 - fa) * TAU * rad / N, dr = Math.min(rad - Ri, Rl - rad), e = Math.min(da, dr);
      const h = hash(pi, 7, 341);
      let v = 0.58 + (h - 0.5) * 0.1 + ((dx * LIGHT[0] + dy * LIGHT[1]) / Rl) * 0.2 + (vnoise(x / 5, y / 5, 342) - 0.5) * 0.12;
      let c = ST_RGB[clamp(Math.floor(v * 8 + bay(x, y) * 0.7 + 1.2), 3, 8)];
      const dg = Math.abs(rad - 3.45 * CPT);
      if (dg < 0.9) c = ST_RGB[0];
      else if (dg < 1.9 && dx * LIGHT[0] + dy * LIGHT[1] < 0) c = ST_RGB[9];
      // parafusos grandes no meio de cada setor
      const bx = Math.abs(fa - 0.5) * TAU * rad / N, br = Math.abs(rad - (Ri + Rl) / 2 - 7);
      if (Math.hypot(bx, br) < 2.2) c = (dx * LIGHT[0] + dy * LIGHT[1]) < 0 || Math.hypot(bx, br) < 1 ? ST_RGB[10] : ST_RGB[1];
      if (e < 1.0) c = ST_RGB[0];
      else if (e < 2.0) {
        let nx, ny;
        if (dr <= da) { const s = rad - Ri < Rl - rad ? -1 : 1; nx = Math.cos(ang) * s; ny = Math.sin(ang) * s; }
        else { const s = fa < 0.5 ? -1 : 1; nx = -Math.sin(ang) * s; ny = Math.cos(ang) * s; }
        c = nx * LIGHT[0] + ny * LIGHT[1] > 0 ? ST_RGB[10] : ST_RGB[2];
      }
      if (hash(x, y, 343) > 0.992) c = ST_RGB[9];
      arr[y * W + x] = pack(c[0], c[1], c[2], 255);
    }
    return { lip: toCanvas(arr, W, W), Rl };
  }
  const org = (v) => Math.round(v / PX) * PX;
  function drawFloorBase(ctx, F, ax, ay) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.drawImage(F.base, org(ax) - F.C * PX, org(ay) - F.C * PX, F.W, F.H);
    ctx.restore();
  }

  /** Marcas e sulcos acesos. o = { a: [16], b: [8], ringA: {p, v}, ringB: {p, v}, ringL: {p, v}, rad: {p, v}, now } */
  function drawMarks(ctx, F, ax, ay, o) {
    const G_ = F.geo;
    ctx.save();
    ctx.translate(org(ax), org(ay));
    const groove = (gr, s) => {
      if (!s || s.v <= 0.02 || s.p <= 0) return;
      const nb = Math.ceil(clamp(s.p, 0, 1) * NBK);
      ctx.globalAlpha = clamp(s.v * 0.42, 0, 1);
      ctx.fillStyle = GL[1];
      if (s.p >= 1) ctx.fill(gr.allHalo);
      else for (let b = 0; b < nb; b++) ctx.fill(gr.b[b].halo);
      ctx.globalAlpha = 1;
      ctx.fillStyle = litColor(s.v);
      if (s.p >= 1) ctx.fill(gr.all);
      else for (let b = 0; b < nb; b++) { ctx.fillStyle = litColor(b === nb - 1 ? Math.min(1, s.v * 1.3) : s.v); ctx.fill(gr.b[b].core); }
    };
    groove(G_.ringA, o.ringA); groove(G_.ringB, o.ringB); groove(G_.ringL, o.ringL); groove(G_.rad, o.rad);
    const mark = (m, v) => {
      if (!(v > 0.02)) return;
      ctx.globalAlpha = clamp(v * 0.45, 0, 1);
      ctx.fillStyle = GL[1];
      ctx.fill(m.halo);
      ctx.globalAlpha = 1;
      ctx.fillStyle = litColor(v);
      ctx.fill(m.core);
    };
    G_.marksA.forEach((m, i) => mark(m, o.a[i]));
    G_.marksB.forEach((m, i) => mark(m, o.b[i]));
    ctx.restore();
    // brilho suave (bloom) nas marcas mais fortes
    for (let i = 0; i < NA; i++) {
      const v = o.a[i];
      if (v > 0.25) glow(ctx, org(ax) + G_.marksA[i].cx * PX, org(ay) + G_.marksA[i].cy * PX, F.ts * 0.95, F.ts * 0.75, v * 0.42, 'rgba(110,255,210,0.5)', 'rgba(20,150,130,0.16)');
    }
    for (let i = 0; i < NB; i++) {
      const v = o.b[i];
      if (v > 0.25) glow(ctx, org(ax) + G_.marksB[i].cx * PX, org(ay) + G_.marksB[i].cy * PX, F.ts * 0.95, F.ts * 0.75, v * 0.42, 'rgba(110,255,210,0.5)', 'rgba(20,150,130,0.16)');
    }
  }

  /** Poço sob a íris. o = { glow 0..1, now } */
  function drawPit(ctx, F, ax, ay, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.pit, org(ax) - F.Rc * PX, org(ay) - F.Rc * PX, F.Rc * 2 * PX, F.Rc * 2 * PX);
    if (o.glow > 0.02) {
      const k = o.glow * (0.9 + 0.1 * Math.sin(o.now * 3.1));
      glow(ctx, ax, ay + F.ts * 0.15, F.ts * 2.3, F.ts * 2.0, k * 0.9, 'rgba(150,255,225,0.85)', 'rgba(30,170,150,0.3)');
      glow(ctx, ax, ay + F.ts * 0.15, F.ts * 1.0, F.ts * 0.85, k * 0.7, 'rgba(230,255,245,0.9)', 'rgba(110,240,200,0.3)');
    }
    ctx.restore();
  }
  /** Íris: oito cunhas que deslizam sob o colar. o = { d 0..1, sink 0..1, shake, now } */
  function drawWedges(ctx, F, ax, ay, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const Rc = F.Rc, travel = o.d * 1.45 * F.ts, sunk = Math.round(o.sink * 2) * PX;
    // fenda escura em volta da plataforma que afunda
    if (o.sink > 0.02) {
      ctx.fillStyle = '#020303';
      ctx.globalAlpha = 0.85 * o.sink;
      ctx.beginPath();
      ctx.arc(ax, ay, Rc * PX + PX * 1.5, 0, TAU);
      ctx.fill();
    }
    for (let w = 0; w < NSEAM; w++) {
      const dx = F.dirs[w][0] * travel, dy = F.dirs[w][1] * travel * 0.9;
      const sx = o.shake ? Math.round(Math.sin(o.now * 53 + w * 2.1) * o.shake) * PX : 0;
      const sy = o.shake ? Math.round(Math.cos(o.now * 47 + w * 1.3) * o.shake) * PX : 0;
      const x0 = org(ax + dx - Rc * PX + sx), y0 = org(ay + dy - Rc * PX + sy + sunk);
      ctx.globalAlpha = 1;
      if (o.d > 0.01) ctx.drawImage(F.shadows[w], x0, y0 + PX * 2, Rc * 2 * PX, Rc * 2 * PX);
      ctx.drawImage(F.wedges[w], x0, y0, Rc * 2 * PX, Rc * 2 * PX);
      if (o.sink > 0.02) {
        ctx.globalAlpha = 0.32 * o.sink;
        ctx.fillStyle = '#04070a';
        ctx.save();
        ctx.beginPath();
        ctx.arc(ax, ay + sunk, Rc * PX, 0, TAU);
        ctx.clip();
        ctx.drawImage(F.wedges[w], x0, y0, Rc * 2 * PX, Rc * 2 * PX);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function drawLip(ctx, F, ax, ay, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.lip, org(ax) - F.Rl * PX, org(ay) - F.Rl * PX, F.Rl * 2 * PX, F.Rl * 2 * PX);
    ctx.restore();
  }
  /** Costuras de luz na íris. o = { p: [8] 0..1, v } */
  function drawSeams(ctx, F, ax, ay, o) {
    const G_ = F.geo;
    ctx.save();
    ctx.translate(org(ax), org(ay));
    for (let k = 0; k < NSEAM; k++) {
      const p = o.p[k];
      if (!(p > 0.01) || o.v <= 0.02) continue;
      const gr = G_.seams[k], nb = Math.ceil(clamp(p, 0, 1) * NBK);
      ctx.globalAlpha = clamp(o.v * 0.5, 0, 1);
      ctx.fillStyle = GL[2];
      for (let b = 0; b < nb; b++) ctx.fill(gr.b[b].halo);
      ctx.globalAlpha = 1;
      for (let b = 0; b < nb; b++) { ctx.fillStyle = b >= nb - 2 ? GL[6] : litColor(0.55 + 0.45 * o.v); ctx.fill(gr.b[b].core); }
    }
    if (o.edge > 0.02) {
      ctx.globalAlpha = clamp(o.edge * 0.5, 0, 1);
      ctx.fillStyle = GL[1];
      ctx.fill(G_.edge.allHalo);
      ctx.globalAlpha = 1;
      ctx.fillStyle = litColor(o.edge);
      ctx.fill(G_.edge.all);
    }
    ctx.restore();
  }

  /* ================= fundo: tumba, muro de pedra e placas ================= */
  const BG_WT = 60, BG_HT = 46;
  let BG = null;
  const plaqX = k => (k - (NPLAQ - 1) / 2) * 2.3;
  function bgSteps(ts) {
    if (BG) return [];
    const GW = BG_WT * 16, GH = BG_HT * 16;
    const st = { GW, GH, base: new Uint32Array(GW * GH) };
    const NSTEP = 5, steps = [];
    const R = R_PLAT;
    for (let s = 0; s < NSTEP; s++) {
      steps.push(() => {
        const r0 = Math.floor(GH * s / NSTEP), r1 = Math.floor(GH * (s + 1) / NSTEP);
        for (let Y = r0; Y < r1; Y++) {
          const y = (Y + 0.5) * PX - GH * PX / 2, ty = y / ts;
          for (let X = 0; X < GW; X++) {
            const x = (X + 0.5) * PX - GW * PX / 2, tx = x / ts, i = Y * GW + X;
            const rt = Math.hypot(tx, ty);
            let c;
            if (rt < R - 0.06) { st.base[i] = pack(ST_RGB[0][0], ST_RGB[0][1], ST_RGB[0][2], 255); continue; }
            const q = Math.hypot(tx, ty + WALL_H);
            if (q < R && ty < 0) {
              const yEdge = -Math.sqrt(Math.max(0, R * R - tx * tx));
              const hv = clamp(yEdge - ty, 0, WALL_H);
              const v = hv / WALL_H;
              // alvenaria de pedra escura
              const nC = 7, cv = v * nC, crs = Math.floor(cv), fy = cv - crs;
              const blk = 1.9, off = hash(crs, 0, 381) * blk, bx = (tx + off) / blk, bi = Math.floor(bx), fx = bx - bi;
              const eh = Math.min(fy, 1 - fy) * (WALL_H * ts / nC), ev = Math.min(fx, 1 - fx) * blk * ts;
              const e = Math.min(eh, ev);
              let vv = 0.3 + 0.16 * v + (hash(bi, crs, 382) - 0.5) * 0.2;
              vv += (vnoise(x / (PX * 5), y / (PX * 5), 383) - 0.5) * 0.22 + (vnoise(x / (PX * 1.6), y / (PX * 1.6), 384) - 0.5) * 0.1;
              // veios de umidade escorrendo
              const wet = vnoise(tx * 9, v * 0.5, 385);
              if (wet > 0.64) vv -= (wet - 0.64) * 0.9;
              const ci = clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.4) + 1, 1, 6);
              c = LD_RGB[Math.min(6, ci)];
              if (e < PX * 1.9) c = eh < ev ? (fy > 0.5 ? LD_RGB[5] : LD_RGB[1]) : (fx < 0.5 ? LD_RGB[4] : LD_RGB[1]);
              if (e < PX * 0.8) c = LD_RGB[0];
              // moldura rebaixada das placas
              for (let k = 0; k < NPLAQ; k++) {
                const dx = Math.abs(tx - plaqX(k)), hh = hv;
                if (dx < 0.93 && hh > 0.5 && hh < 2.72) {
                  const bd = Math.min(0.93 - dx, hh - 0.5, 2.72 - hh) * ts;
                  c = bd < PX * 1.2 ? LD_RGB[0] : bd < PX * 2.4 ? ST_RGB[1] : ST_RGB[2];
                }
              }
              // poeira e entulho no pé do muro
              if (hv < 0.5) { const sd = (0.5 - hv) / 0.5; if (hash(X, Y, 393) < sd * 0.55 + (vnoise(x / (PX * 6), 3, 394) - 0.5) * 0.3) c = LD_RGB[clamp(Math.floor(6 + sd * 2.2 + bay(X, Y)), 5, 9)]; }
            } else if (rt < R + 1.15) {
              // rodapé de aço: placas aparafusadas
              const ang = Math.atan2(ty, tx), bi = Math.floor((ang + Math.PI) / TAU * 60), fa = frac((ang + Math.PI) / TAU * 60);
              const crs = rt < R + 0.55 ? 0 : 1;
              const e = Math.min(fa * (TAU * rt * ts / 60), (1 - fa) * (TAU * rt * ts / 60));
              let vv = 0.42 + (hash(bi, crs, 395) - 0.5) * 0.25 + (vnoise(x / (PX * 4), y / (PX * 4), 396) - 0.5) * 0.2 - (rt - R) * 0.16;
              if (Math.abs(rt - (R + 0.55)) < PX / ts) vv = 0;
              c = ST_RGB[clamp(Math.floor(vv * 9 + bay(X, Y) * 0.8), 1, 7)];
              if (e < PX * 0.9) c = ST_RGB[0];
              else if (e > PX * 2.4 && e < PX * 4 && Math.abs(rt - (R + 0.28 + 0.55 * crs)) < PX * 1.1 / ts) c = ST_RGB[9];
              if (hash(X, Y, 397) > 0.97) c = LD_RGB[7];
            } else if (q < R + WALL_T && ty < R) {
              // topo do muro: laje de pedra com poeira
              const u = (q - R) / WALL_T;
              let vv = 0.26 + (vnoise(x / (PX * 6), y / (PX * 6), 398) - 0.5) * 0.3 - u * 0.2 + (vnoise(x / (PX * 1.8), y / (PX * 1.8), 399) - 0.5) * 0.12;
              c = LD_RGB[clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.3) + 1, 1, 4)];
              if (q < R + 0.07) c = LD_RGB[6];
              else if (q < R + 0.16) c = LD_RGB[4];
            } else {
              const n = vnoise(x / (PX * 9), y / (PX * 9), 400);
              c = ST_RGB[n > 0.58 && bay(X, Y) < (n - 0.54) * 2.5 ? 1 : 0];
            }
            const edge = smooth((Math.max(Math.abs(tx) / (BG_WT / 2), Math.abs(ty) / (BG_HT / 2)) - 0.84) / 0.16);
            if (edge > 0) c = [lerp(c[0], ST_RGB[0][0], edge), lerp(c[1], ST_RGB[0][1], edge), lerp(c[2], ST_RGB[0][2], edge)];
            st.base[i] = pack(c[0] | 0, c[1] | 0, c[2] | 0, 255);
          }
        }
      });
    }
    steps.push(() => { BG = { base: toCanvas(st.base, GW, GH), GW, GH, cx: GW * PX / 2, cy: GH * PX / 2, at: performance.now() }; });
    return steps;
  }
  const bgReady = () => !!BG;
  function drawBackdrop(ctx, ax, ay, ts) {
    const cam = G.Camera;
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = ST[0];
    ctx.fillRect(x0, y0, w, h);
    if (BG) {
      const bx = Math.round((ax - BG.cx) / PX) * PX, by = Math.round((ay - BG.cy) / PX) * PX;
      const sx = clamp(Math.floor((x0 - bx) / PX), 0, BG.GW), sy = clamp(Math.floor((y0 - by) / PX), 0, BG.GH);
      const ex = clamp(Math.ceil((x0 + w - bx) / PX), 0, BG.GW), ey = clamp(Math.ceil((y0 + h - by) / PX), 0, BG.GH);
      if (ex > sx && ey > sy) {
        ctx.globalAlpha = clamp((performance.now() - BG.at) / 900, 0, 1);
        ctx.drawImage(BG.base, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
      }
    }
    ctx.restore();
  }

  /* ---------- placas do muro ---------- */
  const PL_W = 26, PL_H = 30;
  let PLAQ = null;
  function plaqueSprite(k) {
    if (!PLAQ) PLAQ = [];
    if (PLAQ[k]) return PLAQ[k];
    const W = PL_W, H = PL_H, arr = new Uint32Array(W * H), lit = new Uint32Array(W * H);
    const rr = rng(900 + k * 17);
    const stains = [0, 1, 2].map(() => [3 + rr() * (W - 6), 3 + rr() * 6, 6 + rr() * 14]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, bd = Math.min(x, W - 1 - x, y, H - 1 - y);
      let c;
      if (bd < 1) c = ST_RGB[0];
      else if (bd < 3) c = (x < 3 || y < 3) && x < W - 3 && y < H - 3 ? ST_RGB[8] : ST_RGB[2];
      else {
        let v = 0.5 + (0.5 - y / H) * 0.12 + (vnoise(x / 1.4, y / 9, 901 + k) - 0.5) * 0.16 + (vnoise(x / 3, y / 3, 902) - 0.5) * 0.08;
        c = ST_RGB[clamp(Math.floor(v * 7 + bay(x, y) * 0.8 + 0.4), 2, 6)];
        // marca em relevo: losango grande e barra
        const dx = x + 0.5 - W / 2, dy = y + 0.5 - 12.5, d = Math.abs(dx) / 8.2 + Math.abs(dy) / 9.6;
        if (d > 0.74 && d < 1.0) { c = (dx + dy) < 0 ? ST_RGB[9] : ST_RGB[1]; if (d > 0.88 && d < 0.96) { c = ST_RGB[0]; lit[i] = pack(...hexRGB(GL[4]), 255); } }
        else if (d < 0.32) { c = ST_RGB[(dx + dy) < 0 ? 8 : 3]; if (d < 0.2) lit[i] = pack(...hexRGB(GL[3]), 255); }
        if (x > 10 && x < 16 && y > 22 && y < 27) { c = ST_RGB[0]; if (y > 23 && y < 26 && x > 11 && x < 15) lit[i] = pack(...hexRGB(GL[3]), 255); }
        // ferrugem escorrendo dos rebites
        for (const s of stains) {
          const q = Math.abs(x - s[0]);
          if (q < 1.6 && y > s[1] && y < s[1] + s[2] && hash(x, y, 903 + k) > 0.3 + (y - s[1]) / s[2] * 0.5) c = RU_RGB[clamp(Math.floor(hash(x, y, 904) * 3 + (1 - (y - s[1]) / s[2])), 0, 3)];
        }
        if (y > H - 6 && hash(x, y, 905) < (y - (H - 6)) / 6 * 0.55) c = LD_RGB[6 + (hash(x, y, 906) > 0.6 ? 1 : 0)];
      }
      // rebites
      for (const [rx, ry] of [[5, 5], [W - 6, 5], [5, H - 6], [W - 6, H - 6], [W / 2 - 0.5, 4.5], [W / 2 - 0.5, H - 5.5]]) {
        const q = Math.hypot(x + 0.5 - rx - 0.5, y + 0.5 - ry - 0.5);
        if (q < 1.6) c = q < 0.8 || (x < rx && y < ry) ? ST_RGB[9] : ST_RGB[1];
      }
      arr[i] = pack(c[0], c[1], c[2], 255);
    }
    PLAQ[k] = { c: toCanvas(arr, W, H), l: toCanvas(lit, W, H) };
    return PLAQ[k];
  }
  /** o = { lit: [8] 0..1, shake 0..1, glint -1 (off) | 0..1, now } */
  function drawPlaques(ctx, ax, ay, ts, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let k = 0; k < NPLAQ; k++) {
      const tx = plaqX(k), yEdge = -Math.sqrt(R_PLAT * R_PLAT - tx * tx);
      const cx = ax + tx * ts, cy = ay + (yEdge - 1.62) * ts;
      if (!G.Camera.sees(cx, cy, 70)) continue;
      const S = plaqueSprite(k);
      const sh = o.shake || 0;
      const jx = sh > 0.02 ? Math.round(Math.sin(o.now * 47 + k * 1.9) * sh * 1.4) * PX : 0;
      const jy = sh > 0.02 ? Math.round(Math.cos(o.now * 39 + k * 2.7) * sh * 0.8) * PX : 0;
      const x0 = sn(cx - PL_W * PX / 2) + jx, y0 = sn(cy - PL_H * PX / 2) + jy;
      if (sh > 0.45) { ctx.globalAlpha = 0.3; ctx.drawImage(S.c, x0 - PX * 1.5, y0, PL_W * PX, PL_H * PX); }
      ctx.globalAlpha = 1;
      ctx.drawImage(S.c, x0, y0, PL_W * PX, PL_H * PX);
      const lv = o.lit[k] || 0;
      if (lv > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(lv, 0, 1);
        ctx.drawImage(S.l, x0, y0, PL_W * PX, PL_H * PX);
        ctx.restore();
        glow(ctx, cx + jx, cy + jy - 2 * PX, ts * 0.7, ts * 0.9, lv * 0.35, 'rgba(110,255,210,0.5)', 'rgba(20,150,130,0.14)');
      }
      if (o.glint != null && o.glint >= 0) {
        const g = bump(o.glint, (tx + 9) / 18, 0.07);
        if (g > 0.03) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath();
          ctx.rect(x0, y0, PL_W * PX, PL_H * PX);
          ctx.clip();
          const gr = ctx.createLinearGradient(x0, y0, x0 + PL_W * PX, y0 + PL_H * PX);
          gr.addColorStop(0, 'rgba(210,225,235,0)');
          gr.addColorStop(0.5, `rgba(210,225,235,${(0.55 * g).toFixed(3)})`);
          gr.addColorStop(1, 'rgba(210,225,235,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(x0, y0, PL_W * PX, PL_H * PX);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }
  const plaqCenters = (ax, ay, ts) => Array.from({ length: NPLAQ }, (_, k) => { const tx = plaqX(k); return { x: ax + tx * ts, y: ay + (-Math.sqrt(R_PLAT * R_PLAT - tx * tx) - 1.62) * ts }; });

  /* ================= feixe de luz do teto ================= */
  const BEAM_TOP = [-2.6, -13.2], BEAM_END = [0.2, 0.45];
  /** k 0..1 intensidade; focus 0..1 estreita o feixe sobre a plataforma. */
  function drawShaft(ctx, ax, ay, ts, k, now, focus) {
    if (k <= 0.01) return;
    const f = 1 - 0.42 * (focus || 0);
    const tx = ax + BEAM_TOP[0] * ts, ty = ay + BEAM_TOP[1] * ts, ex = ax + BEAM_END[0] * ts, ey = ay + BEAM_END[1] * ts;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const poly = (w0, w1, a) => {
      const g = ctx.createLinearGradient(tx, ty, ex, ey);
      g.addColorStop(0, `rgba(196,206,210,${(0.07 * a).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(196,206,210,${(0.26 * a).toFixed(3)})`);
      g.addColorStop(1, `rgba(206,214,216,${(0.55 * a).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(tx - w0 * ts, ty);
      ctx.lineTo(tx + w0 * ts, ty);
      ctx.lineTo(ex + w1 * ts, ey);
      ctx.lineTo(ex - w1 * ts, ey);
      ctx.closePath();
      ctx.fill();
    };
    const br = k * (0.94 + 0.06 * Math.sin(now * 0.9));
    poly(0.3, 2.3 * f, br * 0.55);
    poly(0.18, 1.25 * f, br * 0.8);
    // mancha de luz no piso
    glow(ctx, ex, ey, ts * 3.6 * f, ts * 1.55 * f, 0.85 * br, 'rgba(214,222,224,0.7)', 'rgba(150,165,172,0.2)');
    glow(ctx, ex, ey, ts * 1.6 * f, ts * 0.7 * f, 0.6 * br * (0.5 + (focus || 0) * 0.7), 'rgba(240,244,244,0.7)', 'rgba(190,200,205,0.2)');
    ctx.restore();
  }
  /** Partículas de poeira suspensas no feixe. */
  function drawMotes(ctx, P, ax, ay, ts, now, k, focus, vib) {
    if (k <= 0.01) return;
    const f = 1 - 0.42 * (focus || 0);
    const tx = ax + BEAM_TOP[0] * ts, ty = ay + BEAM_TOP[1] * ts, ex = ax + BEAM_END[0] * ts, ey = ay + BEAM_END[1] * ts;
    const B = new Batch();
    for (const m of P.motes) {
      const s = frac(m.s0 + now * m.sp);
      const w = (0.3 + 1.7 * s) * f;
      const x = lerp(tx, ex, s) + m.lat * w * ts * 0.9 + Math.sin(now * m.f + m.ph) * 5 * (1 + vib * 2) + (vib > 0.05 ? Math.sin(now * 31 + m.ph) * vib * 2 : 0);
      const y = lerp(ty, ey, s) + Math.sin(now * m.f * 0.7 + m.ph * 2) * 4;
      if (!G.Camera.sees(x, y, 20)) continue;
      const tw = 0.45 + 0.55 * Math.sin(now * m.tw + m.ph);
      const a = k * clamp(tw, 0, 1) * Math.sin(Math.PI * s) * 0.95;
      B.add(m.big ? ST[10] : LD[9], a, x, y, m.big ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Poeira solta no piso que pula com a vibração. k 0..1 */
  function drawSpecks(ctx, P, ax, ay, ts, now, k) {
    if (k <= 0.01) return;
    const B = new Batch();
    for (const s of P.specks) {
      const x = ax + Math.cos(s.a) * s.r * ts, y = ay + Math.sin(s.a) * s.r * ts * 0.96;
      if (!G.Camera.sees(x, y, 12)) continue;
      const ph = now * (24 + s.f * 20) + s.ph;
      const hop = Math.max(0, Math.sin(ph)) * (1 + 3 * s.h) * k;
      B.add(s.h > 0.7 ? LD[9] : LD[8], k * (0.5 + 0.5 * s.h), x + Math.sin(ph * 0.5) * k, y - hop, s.h > 0.85 ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Poeira fina caindo devagar pela cena. */
  function drawFallDust(ctx, P, ax, ay, ts, now, k) {
    if (k <= 0.01) return;
    const B = new Batch(), H = ts * 24;
    for (const p of P.fall) {
      const y = ay - ts * 12 + frac((p.ph + now * p.sp) / H) * H;
      const x = ax + p.x * ts + Math.sin(now * 0.5 + p.w) * 5;
      if (!G.Camera.sees(x, y, 10)) continue;
      B.add(p.big ? LD[9] : LD[8], k * (p.big ? 0.7 : 0.5), x, y, p.big ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= sucata junto ao muro ================= */
  const SCRAP_BM = [
    ['..cbb...', '.cbbbab.', 'cbbaaaa#', '.#aaaa#.', '...##...'],
    ['.cc.', 'cbbc', 'baab', '.##.'],
    ['..ccc..', '.cbbbc.', 'cb.a.bc', 'cb.a.bc', '.cbbbc.', '..###..'],
    ['cccbbbbbba', '#aaaaaaa##', '.#########']
  ];
  const SCRAP_COL = { c: ST[9], b: ST[7], a: ST[5], '#': ST[1], r: RU[3] };
  let SCRAP = null;
  function scrapSprite(v) {
    if (!SCRAP) SCRAP = [];
    if (SCRAP[v]) return SCRAP[v];
    const bm = SCRAP_BM[v], w = bm[0].length, h = bm.length, c = mk(w, h), g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = bm[y][x];
      if (ch === '.') continue;
      g.fillStyle = hash(x, y, 950 + v) > 0.86 ? SCRAP_COL.r : SCRAP_COL[ch];
      g.fillRect(x, y, 1, 1);
    }
    SCRAP[v] = { c, w, h };
    return SCRAP[v];
  }
  /** o = { slide 0..1, shake, events: [t...], t } */
  function drawScrap(ctx, P, ax, ay, ts, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const s of P.scrap) {
      const r = s.r0 - o.slide * s.slide;
      const x0 = ax + Math.cos(s.a) * r * ts, y0 = ay + Math.sin(s.a) * r * ts * 0.96;
      if (!G.Camera.sees(x0, y0, 20)) continue;
      let z = 0, jx = 0;
      if (o.shake > 0.02) { jx = Math.sin(o.now * 37 + s.ph) * o.shake * 1.2; z = Math.max(0, Math.sin(o.now * 29 + s.ph * 3)) * o.shake * 1.4; }
      for (const te of o.events) {
        const age = o.t - te - s.h * 0.06;
        if (age > 0 && age < 0.55) z += Math.sin(age / 0.55 * Math.PI) * s.amp;
      }
      const S = scrapSprite(s.v);
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#000';
      ctx.fillRect(sn(x0 - S.w * PX / 2 + PX), sn(y0 + S.h * PX * 0.3), S.w * PX, PX);
      ctx.globalAlpha = 1;
      ctx.drawImage(S.c, sn(x0 - S.w * PX / 2 + jx), sn(y0 - S.h * PX / 2 - z), S.w * PX, S.h * PX);
    }
    ctx.restore();
  }

  /* ================= ondas e poeira ================= */
  /** Anel de poeira rente ao piso. */
  function drawDustRing(ctx, ax, ay, rPx, a, seed) {
    if (a < 0.02 || rPx < 6) return;
    const B = new Batch();
    const n = Math.min(420, Math.ceil(TAU * rPx / (PX * 1.6)));
    const cols = [LD[7], LD[8], ST[8], LD[9]];
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU, h = hash(i, seed, 140), h2 = hash(i, seed, 141);
      const r = rPx + (h - 0.5) * PX * 7;
      const x = ax + Math.cos(th) * r, y = ay + Math.sin(th) * r * 0.97 - (1 - a) * 6 * h2 - h2 * 5;
      B.add(cols[(h * 4) | 0], a * (0.4 + 0.5 * h2), x, y, h2 > 0.72 ? 3 : h2 > 0.4 ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(150,135,110,0.5)';
    ctx.globalAlpha = a * 0.22;
    ctx.lineWidth = PX * 5;
    ctx.beginPath();
    ctx.ellipse(ax, ay, rPx, rPx * 0.97, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  /** Pulso verde-azulado correndo pelo chão. */
  function drawShock(ctx, ax, ay, rPx, a, col) {
    if (a < 0.02 || rPx < 8) return;
    const B = new Batch();
    const n = Math.min(560, Math.ceil(TAU * rPx / (PX * 1.2)));
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const w = Math.sin(th * 7 + rPx * 0.03) * 0.5 + Math.sin(th * 13) * 0.25;
      const r = rPx + w * PX * 1.4;
      const x = ax + Math.cos(th) * r, y = ay + Math.sin(th) * r * 0.97;
      const h = hash(i, 3, 142);
      B.add(h > 0.5 ? GL[5] : GL[4], a * (0.6 + 0.4 * h), x, y, h > 0.6 ? 3 : 2);
      B.add(GL[2], a * 0.6, x - Math.cos(th) * PX * 3, y - Math.sin(th) * PX * 3, 2);
    }
    ctx.save();
    B.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = col || 'rgba(80,230,190,0.45)';
    ctx.globalAlpha = a * 0.65;
    ctx.lineWidth = PX * 4;
    ctx.beginPath();
    ctx.ellipse(ax, ay, rPx, rPx * 0.97, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  /** Nuvenzinha de poeira num ponto (age 0..1). */
  function drawPuff(ctx, x, y, age, size, seed, a) {
    if (a < 0.02) return;
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const h = hash(i, seed, 120), h2 = hash(i, seed, 121);
      const ang = h * TAU, rr = (6 + h2 * 14) * size * Math.sqrt(age);
      cell(ctx, x + Math.cos(ang) * rr, y - age * 12 * size * (0.4 + h2) + Math.sin(ang) * rr * 0.4, LD[7 + (i % 3)], a * (0.5 + 0.4 * h), 1 + (h2 > 0.55 ? 1 : 0));
    }
    ctx.restore();
  }
  /** Faíscas verde-azuladas subindo da cavidade. */
  function drawSparks(ctx, ax, ay, ts, now, k, seed) {
    if (k <= 0.02) return;
    const B = new Batch();
    for (let i = 0; i < 26; i++) {
      const h = hash(i, seed, 160), h2 = hash(i, seed, 161);
      const age = frac(now * (0.25 + h * 0.3) + h2 * 3);
      const x = ax + (h - 0.5) * ts * 2.4 + Math.sin(now * 2 + i) * 4, y = ay - age * ts * (1.6 + h2 * 2.2) + ts * 0.2;
      const a = k * Math.sin(Math.PI * age) * 0.9;
      B.add(age < 0.5 ? GL[5] : GL[3], a, x, y, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= pedestais ================= */
  let PED = null;
  function pedestal(v) {
    if (!PED) PED = [];
    if (PED[v]) return PED[v];
    const W = 36, H = 44, arr = new Uint32Array(W * H), lit = new Uint32Array(W * H);
    const T0 = 4, T1 = 23, F1 = 41;           // topo, início da frente, base
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x < 1 || x > W - 2 || y < T0 || y > F1) continue;
      let c;
      const top = y < T1, bd = Math.min(x - 1, W - 2 - x);
      if (top) {
        const dy = y - T0, bdy = Math.min(dy, T1 - y);
        let vv = 0.55 + (vnoise(x / 1.6, y / 8, 960 + v) - 0.5) * 0.16 + (vnoise(x / 4, y / 4, 961) - 0.5) * 0.1;
        c = ST_RGB[clamp(Math.floor(vv * 8 + bay(x, y) * 0.8 + 1), 3, 7)];
        const m = Math.min(bd, bdy);
        if (m < 1) c = ST_RGB[0]; else if (m < 3) c = (x < 4 || y < T0 + 3) ? ST_RGB[9] : ST_RGB[2];
        // losango gravado no topo
        const ddx = x + 0.5 - W / 2, ddy = y + 0.5 - (T0 + T1) / 2, d = Math.abs(ddx) / 8.5 + Math.abs(ddy) / 5.4;
        if (d > 0.82 && d < 1.0) { c = ST_RGB[0]; lit[i] = pack(...hexRGB(GL[4]), 255); }
        if (d < 0.2) { c = ST_RGB[0]; lit[i] = pack(...hexRGB(GL[3]), 255); }
      } else {
        let vv = 0.34 + (vnoise(x / 3, y / 3, 962 + v) - 0.5) * 0.2 - (y - T1) / (F1 - T1) * 0.12;
        c = LD_RGB[clamp(Math.floor(vv * 9 + bay(x, y) * 0.8), 1, 6)];
        if (bd < 1) c = LD_RGB[0]; else if (bd < 2.5) c = x < W / 2 ? LD_RGB[5] : LD_RGB[2];
        // cinta de aço aparafusada
        if (y >= T1 + 6 && y < T1 + 12) {
          c = ST_RGB[clamp(4 + (y === T1 + 6 ? 4 : y === T1 + 11 ? -2 : 1) + ((x * 7 + y) % 5 === 0 ? 1 : 0), 1, 9)];
          for (const rx of [6, 17.5, 29]) { const q = Math.hypot(x + 0.5 - rx - 0.5, y + 0.5 - (T1 + 9)); if (q < 1.5) c = q < 0.8 ? ST_RGB[10] : ST_RGB[1]; }
          if (x > 14 && x < 21 && y > T1 + 7 && y < T1 + 11) { lit[i] = pack(...hexRGB(GL[3]), 255); }
        }
        if (y > F1 - 3) c = ST_RGB[0];
        if (hash(x, y, 963) > 0.985) c = LD_RGB[7];
        if (y > F1 - 7 && hash(x, y, 964 + v) < (y - (F1 - 7)) / 7 * 0.5) c = LD_RGB[7];
      }
      arr[i] = pack(c[0], c[1], c[2], 255);
    }
    PED[v] = { c: toCanvas(arr, W, H), l: toCanvas(lit, W, H), W, H, base: F1 + 1 };
    return PED[v];
  }
  /** Pedestal baixo 2×2. (cx, cy) = centro do bloco. o = { dust: [age...], rest } */
  function drawColumn(ctx, cx, cy, ts, variant, now, lit, shake, o) {
    const S = pedestal(variant % 4);
    const jx = shake > 0.02 ? Math.round(Math.sin(now * 51 + variant * 1.7) * shake * 1.2) * PX : 0;
    const jy = shake > 0.02 ? Math.round(Math.cos(now * 43 + variant) * shake * 0.8) * PX : 0;
    const x0 = sn(cx - S.W * PX / 2) + jx, y0 = sn(cy + ts - S.base * PX) + jy;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000';
    ctx.fillRect(x0 + PX * 2, y0 + S.base * PX - PX, S.W * PX, PX * 3);
    ctx.globalAlpha = 1;
    ctx.drawImage(S.c, x0, y0, S.W * PX, S.H * PX);
    const lv = Math.max(lit || 0, o && o.rest || 0);
    if (lv > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(lv, 0, 1);
      ctx.drawImage(S.l, x0, y0, S.W * PX, S.H * PX);
      glow(ctx, cx + jx, cy + ts * 0.1, ts * 1.2, ts * 0.8, lv * 0.34, 'rgba(110,255,210,0.5)', 'rgba(20,150,130,0.14)');
    }
    ctx.restore();
    if (o && o.dust) for (const age of o.dust) if (age >= 0 && age < 1.2) drawPuff(ctx, cx - ts * 0.8, cy + ts * 0.95, age / 1.2, 1.1, 200 + variant, (1 - age / 1.2) * 0.6), drawPuff(ctx, cx + ts * 0.8, cy + ts * 0.95, age / 1.2, 1.1, 210 + variant, (1 - age / 1.2) * 0.6);
  }

  /* ================= plano determinístico ================= */
  function makePlan(ts) {
    const rr = rng(7391);
    const P = { motes: [], specks: [], scrap: [], fall: [] };
    for (let i = 0; i < 54; i++) P.motes.push({ s0: rr(), sp: 0.012 + rr() * 0.02, lat: (rr() - 0.5) * 2, f: 0.4 + rr() * 0.9, ph: rr() * TAU, tw: 0.8 + rr() * 1.8, big: rr() < 0.22 });
    for (let i = 0; i < 90; i++) P.specks.push({ a: rr() * TAU, r: 3.4 + rr() * 7.4, ph: rr() * TAU, f: rr(), h: rr() });
    for (let i = 0; i < 14; i++) P.scrap.push({ a: -Math.PI + (i + rr() * 0.6) / 14 * TAU, r0: 9.1 + rr() * 1.3, slide: 0.5 + rr() * 1.1, v: i % 4, ph: rr() * TAU, h: rr(), amp: 4 + rr() * 6 });
    for (let i = 0; i < 60; i++) P.fall.push({ x: (rr() - 0.5) * 20, ph: rr() * 24 * ts, sp: 7 + rr() * 14, w: rr() * TAU, big: rr() < 0.18 });
    return P;
  }

  /* ================= corpo ================= */
  const SPR = { ax: 19.5, ay: 23.5, rowHead: 13, armL: 11, armR: 28, pivL: [9.5, 12.5], pivR: [29.5, 12.5] };
  const FACE = [[18, 8], [20, 8], [17, 10], [19, 10], [21, 10], [18, 12], [20, 12]];
  const HAND = [[9, 19], [5, 20], [7, 20], [29, 19], [31, 20], [33, 20]];
  const DOTS = FACE.concat(HAND);
  let tmpA = null, tmpB = null;
  const tmpC = (n, w, h) => {
    let c = n ? tmpA : tmpB;
    if (!c) { c = mk(w, h); if (n) tmpA = c; else tmpB = c; }
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    return c;
  };
  /** Transforma um ponto do sprite pela pose (cabeça e braços). Devolve coordenadas de sprite. */
  function posePt(p, o) {
    const hd = o.headDy || 0, hx = o.headDx || 0;
    if (p[1] < SPR.rowHead) return [p[0] + hx, p[1] + hd];
    if (p[0] <= SPR.armL || p[0] >= SPR.armR) {
      const left = p[0] <= SPR.armL, th = (left ? 1 : -1) * (left ? o.armL || 0 : o.armR || 0), pv = left ? SPR.pivL : SPR.pivR;
      const dx = p[0] - pv[0], dy = p[1] - pv[1], c = Math.cos(th), s = Math.sin(th);
      return [pv[0] + dx * c - dy * s, pv[1] + dx * s + dy * c];
    }
    return p;
  }
  /** Corpo do Registeel. o = { x, y (âncora do sprite), wl, sil, bright, sheen (-1 off / 0..1), dots[13] 0..1, sockets bool,
   *  armL, armR (rad, positivo = para fora/para cima), headDx, headDy (px de sprite), a, frost } */
  function drawBody(ctx, e, o) {
    const k = PX * e.anim.scale;
    const w = Math.ceil(46 * k) + 12, up = Math.ceil(28 * k), dn = Math.ceil(20 * k), h = up + dn + 8;
    const S = tmpC(1, w, h), A = tmpC(0, w, h);
    const g = S.getContext('2d'), gA = A.getContext('2d');
    const ox = Math.round(w / 2), oy = up;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S.width, S.height);
    g.imageSmoothingEnabled = false;
    g.filter = `brightness(${(o.bright == null ? 1 : o.bright).toFixed(2)})`;
    e.anim.draw(g, ox, oy, { alpha: 1 });
    g.filter = 'none';
    const px = (sx, sy) => [Math.round(ox + (sx - SPR.ax) * k), Math.round(oy + (sy - SPR.ay) * k)];
    // soquetes escuros no lugar das brasas do sprite: o rosto e as mãos começam apagados
    g.fillStyle = o.sockets === false ? '#c4482a' : '#1b1e24';
    for (const d of DOTS) { const p = px(d[0], d[1]); g.fillRect(p[0], p[1], Math.ceil(k), Math.ceil(k)); }
    g.save();
    g.globalCompositeOperation = 'source-atop';
    if (o.sil > 0.01) { g.globalAlpha = clamp(o.sil, 0, 1); g.fillStyle = 'rgb(7,9,12)'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    if (o.frost > 0.01) {
      g.fillStyle = `rgba(80,230,190,${(0.12 * o.frost).toFixed(3)})`;
      g.fillRect(0, 0, w, h);
    }
    if (o.sheen != null && o.sheen >= 0 && o.sheen <= 1.2) {
      const yy = oy + (0 - SPR.ay) * k + o.sheen * 27 * k;
      const gr = g.createLinearGradient(0, yy - 5 * k, 0, yy + 5 * k);
      gr.addColorStop(0, 'rgba(210,240,236,0)');
      gr.addColorStop(0.5, 'rgba(235,252,250,0.85)');
      gr.addColorStop(1, 'rgba(210,240,236,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
    // composição: cabeça, tronco e braços (que giram em torno dos ombros)
    gA.setTransform(1, 0, 0, 1, 0, 0);
    gA.clearRect(0, 0, A.width, A.height);
    gA.imageSmoothingEnabled = false;
    const rowY = r => Math.round(oy + (r - SPR.ay) * k), colX = c => Math.round(ox + (c - SPR.ax) * k);
    const headY = rowY(SPR.rowHead), xL = colX(SPR.armL + 1), xR = colX(SPR.armR);
    const hdx = Math.round((o.headDx || 0) * k), hdy = Math.round((o.headDy || 0) * k);
    const sl = (sx, sy, sw, sh, dx, dy) => { if (sw > 0 && sh > 0) gA.drawImage(S, sx, sy, sw, sh, dx, dy, sw, sh); };
    sl(xL, headY, xR - xL, h - headY, xL, headY);                      // tronco
    const arm = (sx, sw, pv, th) => {
      gA.save();
      const p = px(pv[0], pv[1]);
      gA.translate(p[0], p[1]);
      gA.rotate(th);
      gA.translate(-p[0], -p[1]);
      gA.drawImage(S, sx, headY, sw, h - headY, sx, headY, sw, h - headY);
      gA.restore();
    };
    arm(0, xL, SPR.pivL, (o.armL || 0));
    arm(xR, w - xR, SPR.pivR, -(o.armR || 0));
    sl(0, 0, w, headY, hdx, hdy);                                       // cabeça e ombros por cima
    if (o.wl != null) {
      gA.globalCompositeOperation = 'destination-in';
      gA.fillStyle = '#000';
      gA.fillRect(0, 0, w, clamp(oy + (o.wl - o.y), 0, h));
      gA.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.drawImage(A, 0, 0, w, h, Math.round(o.x - ox), Math.round(o.y - oy), w, h);
    ctx.restore();
    if (o.dots) drawDots(ctx, k, o.x, o.y, o.dots, o.wl, o);
  }
  /** Brasas acesas: laranja que respira, com halo. (x, y) = âncora do sprite. */
  function drawDots(ctx, k, x, y, dots, wl, pose) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const po = pose || {};
    for (let n = 0; n < DOTS.length; n++) {
      const v = dots[n];
      if (!(v > 0.02)) continue;
      const d = pose ? posePt(DOTS[n], po) : DOTS[n];
      const X = Math.round(x + (d[0] - SPR.ax) * k), Y = Math.round(y + (d[1] - SPR.ay) * k);
      if (wl != null && Y > wl) continue;
      const kc = Math.ceil(k), vv = clamp(v, 0, 1);
      glow(ctx, X + k * 0.5, Y + k * 0.5, k * (n < 7 ? 5.5 : 4.2), k * (n < 7 ? 5.5 : 4.2), vv * 0.55, 'rgba(255,150,90,0.9)', 'rgba(220,80,40,0.26)');
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = vv > 0.92 ? OR[5] : vv > 0.6 ? OR[3] : vv > 0.3 ? OR[2] : OR[1];
      ctx.fillRect(X, Y, kc, kc);
      if (vv > 0.7) { ctx.fillStyle = OR[4]; ctx.fillRect(X, Y, Math.max(1, Math.round(k * 0.5)), Math.max(1, Math.round(k * 0.5))); }
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.restore();
  }
  /** Posição (px de tela) de um ponto aceso, para brilhos externos. */
  function dotPos(e, x, y, n) {
    const k = PX * e.anim.scale, d = DOTS[n];
    return [x + (d[0] + 0.5 - SPR.ax) * k, y + (d[1] + 0.5 - SPR.ay) * k];
  }
  function drawBodyShadow(ctx, x, y, r, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalAlpha = a * 0.55;
    ctx.fillStyle = '#010202';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r, r * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ================= grade de cor ================= */
  /** o = { dark, dim, cool, haze, flash, warm } */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.18, w / 2, h * 0.52, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(6,6,5,${(o.dark * 0.16).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(4,4,4,${(o.dark * 0.5).toFixed(3)})`);
      g.addColorStop(1, `rgba(1,1,2,${Math.min(0.95, o.dark).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.dim > 0.01) {
      ctx.fillStyle = `rgba(10,9,8,${(o.dim * 0.6).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.cool > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(60,170,150,${(o.cool * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.haze > 0.01) {
      ctx.fillStyle = `rgba(150,138,118,${(o.haze * 0.1).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.warm > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.46, 10, w / 2, h * 0.46, Math.max(w, h) * 0.5);
      g.addColorStop(0, `rgba(255,140,80,${(o.warm * 0.12).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,140,80,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.flash > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
      g.addColorStop(0, `rgba(190,255,236,${(o.flash * 0.4).toFixed(3)})`);
      g.addColorStop(1, `rgba(60,200,170,${(o.flash * 0.09).toFixed(3)})`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    PX, CPT, R_PLAT, R_C, R_LIP, NA, NB, NSEAM, NPLAQ, GL, ST, LD, OR, SPR, FACE, HAND, DOTS,
    floorSteps, floorOf, bgSteps, bgReady, makePlan, geo,
    drawBackdrop, drawPlaques, plaqCenters, drawFloorBase, drawMarks, drawPit, drawWedges, drawLip, drawSeams,
    drawShaft, drawMotes, drawSpecks, drawFallDust, drawScrap, drawDustRing, drawShock, drawPuff, drawSparks,
    drawColumn, drawBody, drawDots, dotPos, posePt, drawBodyShadow, drawGrade,
    glow, hash, smooth, lerp, clamp, bump, angA, angB
  };
})();
