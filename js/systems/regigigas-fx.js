/* ============ regigigas-fx.js — cenário em pixel art do Regigigas na fenda ============
 * "O Despertar das Três Âncoras". Salão das Três Âncoras: um observatório circular suspenso num vazio noturno, feito
 * para medir e conter três forças. No centro, um disco liso e escuro cercado por TRÊS ANÉIS concêntricos:
 *   - rocha: placas ocres com rachaduras que guardam luz âmbar;
 *   - gelo: faixa azul clara de facetas e reflexos;
 *   - aço: segmentos cinzentos com linhas geométricas e pontos de luz.
 * Nas três extremidades do piso há um símbolo apagado (um por elemento). Em volta flutuam três arcos monumentais (um
 * de cada material) e, ao longe, fragmentos de terra presos por fios finos.
 * Aqui vive o que é ESTÁTICO ou pré-rasterizado (em células de G.Sprites.PX píxeis, em passos para não travar):
 *   - a cena (vazio, estrelas, plataforma, grooves, rebordo, espessura);
 *   - as texturas polares dos anéis (compostas a cada quadro com rotação e luz por `drawRings`);
 *   - as texturas dos arcos, os fragmentos de terra, as peças dos glifos e os pilares.
 * O resto (cordas, partículas, corpo) vive em regigigas-fx2.js. Coordenadas em tiles a partir do centro; y para baixo.
 */
G.RegigigasFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const frac = v => v - Math.floor(v);

  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rng(seed) {
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.3, y * 2.3, s + 1) * 0.3 + vnoise(x * 5.1, y * 5.1, s + 2) * 0.15;
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const pack = (r, g, b, a) => (((a == null ? 255 : a) << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hexPk = h => { const c = hexRGB(h); return pack(c[0], c[1], c[2], 255); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
  const toCanvas = (arr, w, h) => {
    const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    new Uint32Array(im.data.buffer).set(arr);
    g.putImageData(im, 0, 0);
    return c;
  };
  const pal = a => a.map(hexPk);
  const ramp = (p, lvl, X, Y, spread) => {
    const i = Math.floor(clamp(lvl, 0, 0.9999) * (p.length - 1) + (bay(X, Y) - 0.5) * (spread == null ? 1 : spread) + 0.5);
    return p[clamp(i, 0, p.length - 1)];
  };
  const rampN = (p, lvl) => p[clamp(Math.round(clamp(lvl, 0, 1) * (p.length - 1)), 0, p.length - 1)];

  /** Agrupa células por cor/opacidade num Path2D: um fill por grupo. */
  class Batch {
    constructor() { this.m = new Map(); }
    add(color, a, x, y, n, m) {
      const q = Math.round(clamp(a, 0, 1) * 10) / 10;
      if (q <= 0) return;
      const key = color + '|' + q;
      let p = this.m.get(key);
      if (!p) { p = new Path2D(); this.m.set(key, p); }
      p.rect(sn(x), sn(y), (n || 1) * PX, (m || n || 1) * PX);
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

  /* ---------------- geometria (tiles; y para baixo) ---------------- */
  const CPT = 16;                       // células por tile
  const R_P = 11.0;                     // borda da plataforma
  const THICK = 0.9;                    // espessura vista de baixo
  const R_C = 2.5;                      // disco central
  const X0 = -32, Y0 = -28, TX = 64, TY = 56;
  const SW = TX * CPT, SH = TY * CPT;
  const RINGS = [
    { id: 0, ra: 2.75, rb: 4.45, nc: 360, emi: '#ffb445', hi: '#fff0c0' },
    { id: 1, ra: 4.75, rb: 6.45, nc: 576, emi: '#8ee4ff', hi: '#f0fcff' },
    { id: 2, ra: 6.75, rb: 8.25, nc: 768, emi: '#e6f2ff', hi: '#ffffff' }
  ];
  const PAD_R = 9.55, PAD_RAD = 1.3;
  const PAD_ANG = [-150, -30, 90].map(d => d * Math.PI / 180);
  const PADS = PAD_ANG.map(a => ({ x: Math.cos(a) * PAD_R, y: Math.sin(a) * PAD_R }));
  const PILLARS = [[0, -8], [-7, 3], [6, 3]];            // topo = rocha, esquerda = aço, direita = gelo
  const PIL_MAT = [0, 2, 1];
  const COL = [
    { main: '#ffb445', deep: '#d4781c', hi: '#fff0c0', rgb: [255, 180, 69] },
    { main: '#7fd8ff', deep: '#2f8fd0', hi: '#f0fcff', rgb: [127, 216, 255] },
    { main: '#e6f2ff', deep: '#8ea4c0', hi: '#ffffff', rgb: [230, 242, 255] }
  ];

  const VOID = pal(['#020208', '#04040f', '#070718', '#0b0b24', '#101032', '#171742', '#202055', '#2c2c6a']);
  const SL = pal(['#0e0f1a', '#161827', '#1f2336', '#2a3048', '#363e5c', '#455070', '#586588', '#7384ab']);
  const SK = pal(['#07080f', '#0c0e19', '#121524', '#1a1e32', '#232844']);
  const OCRE = pal(['#1d1209', '#33200f', '#4d3014', '#6a4219', '#8a5a22', '#aa7530', '#cb9444', '#e8b765']);
  const ICE = pal(['#0a1428', '#10244a', '#183a6e', '#235c96', '#3a86be', '#68b4dc', '#a6dcf2', '#e6f8ff']);
  const STEEL = pal(['#171a22', '#232832', '#323946', '#47505f', '#626d7e', '#8793a7', '#b2bdd0', '#e0e8f4']);

  /* ---------------- vazio ---------------- */
  const NG = 4;
  const NW = Math.ceil(SW / NG) + 2, NH = Math.ceil(SH / NG) + 2;
  let NEB = null, NEB2 = null;
  function nebStep() {
    NEB = new Float32Array(NW * NH); NEB2 = new Float32Array(NW * NH);
    for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
      const x = X0 + (i * NG) / CPT, y = Y0 + (j * NG) / CPT;
      NEB[j * NW + i] = fbm(x * 0.06 + 3, y * 0.07, 501);
      NEB2[j * NW + i] = fbm(x * 0.04 + 9, y * 0.05 + 4, 511);
    }
  }
  function nebAt(arr, X, Y) {
    const fx = X / NG, fy = Y / NG, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const a = arr[j * NW + i], b = arr[j * NW + i + 1], c = arr[(j + 1) * NW + i], d = arr[(j + 1) * NW + i + 1];
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function voidPix(x, y, X, Y) {
    const r = Math.hypot(x, y * 0.95);
    const n = nebAt(NEB, X, Y), m = nebAt(NEB2, X, Y);
    let lvl = 0.09 + 0.2 * Math.exp(-(r * r) / (2 * 15 * 15)) + 0.5 * (n - 0.45) * (0.3 + 0.7 * Math.exp(-(r * r) / (2 * 28 * 28))) + 0.12 * (m - 0.5);
    const vein = Math.abs(vnoise(x * 0.16 + 7, y * 0.3, 521) - 0.5);
    if (vein < 0.03) lvl += 0.08 * (1 - vein / 0.03);
    const edge = clamp(Math.min(X, Y, SW - 1 - X, SH - 1 - Y) / (CPT * 3), 0, 1);
    lvl *= 0.4 + 0.6 * edge;
    let c = ramp(VOID, lvl, X, Y, 0.9);
    // estrelas
    const h = hash(X, Y, 531);
    if (h > 0.9987 && lvl < 0.55) {
      const b = hash(X, Y, 532);
      c = b > 0.92 ? pack(255, 244, 226) : b > 0.6 ? pack(190, 202, 255) : pack(120, 130, 200);
    }
    return c;
  }

  /* ---------------- plataforma ---------------- */
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
  /** Contornos dos quadros dos glifos (tiles, relativos ao centro do pad). */
  function frameOf(kind, s) {
    s = s || 1;
    const pts = [];
    if (kind === 0) for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; pts.push([Math.cos(a) * 1.0 * s, Math.sin(a) * 1.0 * s]); }
    else if (kind === 1) [[0, -1.06], [0.86, 0], [0, 1.06], [-0.86, 0]].forEach(p => pts.push([p[0] * s, p[1] * s]));
    else for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; pts.push([Math.cos(a) * 1.05 * s, Math.sin(a) * 1.05 * s]); }
    return pts;
  }
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }
  function polyDist(px, py, pts) {
    let d = 1e9;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; d = Math.min(d, segDist(px, py, a[0], a[1], b[0], b[1])); }
    return d;
  }
  const FRAMES = [frameOf(0), frameOf(1), frameOf(2)];

  function platPix(x, y, r, X, Y) {
    const a = Math.atan2(y, x);
    const nz = (fbm(x * 1.7, y * 1.7, 541) - 0.5) * 0.16 + (hash(X, Y, 543) - 0.5) * 0.05;
    let lvl;
    if (r > R_P - 0.065) return SL[0];
    if (r > 10.4) {
      // rebordo: pedra clara com juntas, luz vinda do norte
      lvl = 0.72 + nz + (y < 0 ? 0.08 : -0.05) + (r < 10.48 ? 0.12 : 0);
      if (frac(a / TAU * 36) < 0.03 || frac(a / TAU * 36) > 0.985) lvl -= 0.22;
    } else if (r > 8.25) {
      lvl = 0.5 + nz;
      const sa = frac(a / TAU * 24 + 0.5);
      if (sa < 0.018 || sa > 0.985) lvl -= 0.14;
      if (Math.abs(r - 9.3) < 0.03) lvl -= 0.12;
      if (Math.abs(r - 9.3 - 0.07) < 0.03) lvl += 0.06;
    } else if (r > 2.75) {
      // zona dos anéis: fundo escuro (os anéis são desenhados por cima, girando) e sulcos entre eles
      lvl = 0.12 + nz * 0.4;
      for (let i = 0; i < 2; i++) {
        const g0 = RINGS[i].rb, g1 = RINGS[i + 1].ra;
        if (r >= g0 - 0.02 && r <= g1 + 0.02) { lvl = 0.26 + nz * 0.3; if (frac((a / TAU) * 120) < 0.12) lvl += 0.1; }
      }
    } else {
      // disco central liso e escuro, com sulcos finos
      lvl = 0.36 + nz * 0.6 - 0.06 * (1 - r / R_C);
      for (const rc of [0.9, 1.7, 2.33]) {
        const d = r - rc;
        if (Math.abs(d) < 0.028) lvl -= 0.12;
        else if (d > 0.028 && d < 0.075) lvl += 0.05;
      }
      // três entalhes apontando para os símbolos
      for (const pa of PAD_ANG) {
        const da = angDiff(a, pa);
        if (r > 1.95 && r < 2.42 && Math.abs(da) < 0.11 * (2.42 - r) / 0.47 + 0.01) lvl -= 0.13;
      }
    }
    // os três símbolos: recesso circular com o quadro gravado
    for (let k = 0; k < 3; k++) {
      const p = PADS[k], px = x - p.x, py = y - p.y, d = Math.hypot(px, py);
      if (d < PAD_RAD) {
        lvl = 0.3 + nz * 0.5;
        if (d > PAD_RAD - 0.06) lvl = 0.66 + (px + py < 0 ? 0.12 : -0.1);
        else if (d > PAD_RAD - 0.11) lvl = 0.14;
        const fd = polyDist(px, py, FRAMES[k]);
        if (fd < 0.03) lvl = 0.06;
        else if (fd < 0.06 && px + py > 0) lvl += 0.07;
        if (k === 1 && d < 0.1) lvl = 0.1;
        break;
      }
    }
    return ramp(SL, lvl, X, Y, 0.7);
  }
  function skirtPix(x, y, X, Y) {
    // lado visto de baixo: costelas verticais e faixas
    const dy = y - (Math.sqrt(Math.max(0, R_P * R_P - x * x)) + 0); // distância abaixo da borda superior
    const d = clamp((y - (Math.sqrt(Math.max(0, R_P * R_P - x * x)))) / THICK, 0, 1);
    let lvl = 0.78 - 0.55 * d + (hash(X, Y, 551) - 0.5) * 0.06;
    if (frac(x / 1.6 + 0.2) < 0.045) lvl -= 0.25;
    if (d > 0.45 && d < 0.5) lvl += 0.1;
    void dy;
    return ramp(SK, lvl * 0.9, X, Y, 0.6);
  }

  let SCENE = null, SBUF = null;
  function paintRows(y0, y1) {
    if (!SBUF) return;
    for (let Y = y0; Y < y1; Y++) for (let X = 0; X < SW; X++) {
      const x = X0 + (X + 0.5) / CPT, y = Y0 + (Y + 0.5) / CPT, r = Math.hypot(x, y);
      let c;
      if (r <= R_P) c = platPix(x, y, r, X, Y);
      else if (y > 0 && Math.hypot(x, y - THICK) <= R_P) c = skirtPix(x, y, X, Y);
      else c = voidPix(x, y, X, Y);
      SBUF[Y * SW + X] = c;
    }
  }

  /* ---------------- texturas polares dos anéis ---------------- */
  const RT = [null, null, null];
  function ringGen(id) {
    const R = RINGS[id], NR = Math.round((R.rb - R.ra) * CPT), NC = R.nc;
    const base = new Uint32Array(NR * NC), emi = new Uint8Array(NR * NC);
    const rnd = rng(700 + id * 37);
    const put = (c, r, col, e) => { c = ((c % NC) + NC) % NC; if (r < 0 || r >= NR) return; base[r * NC + c] = col; if (e != null) emi[r * NC + c] = e; };
    if (id === 0) {
      // ROCHA: duas camadas de placas ocres desencontradas, rachaduras que guardam luz âmbar
      const layers = [[0, 12], [14, NR - 1]], counts = [9, 11];
      for (let L = 0; L < 2; L++) {
        const n = counts[L], bs = [];
        for (let j = 0; j < n; j++) bs.push(Math.round(((j + (L ? 0.5 : 0) + (rnd() - 0.5) * 0.35) / n) * NC));
        bs.sort((a, b) => a - b);
        for (let j = 0; j < n; j++) {
          const c0 = bs[j], c1 = (j + 1 < n ? bs[j + 1] : bs[0] + NC), w = c1 - c0, [r0, r1] = layers[L];
          const tone = 0.38 + rnd() * 0.34;
          for (let rr = r0; rr <= r1; rr++) for (let cc = 0; cc < w; cc++) {
            let lvl = tone + (fbm((c0 + cc) * 0.09, rr * 0.13, 710 + L) - 0.5) * 0.32 + (hash(c0 + cc, rr, 713) - 0.5) * 0.1;
            if (rr === r0) lvl += 0.2; else if (rr === r1) lvl -= 0.22; else if (rr === r0 + 1) lvl += 0.08;
            if (cc === 0) lvl += 0.14; else if (cc === w - 1) lvl = 0.03; else if (cc === w - 2) lvl -= 0.16;
            put(c0 + cc, rr, ramp(OCRE, lvl, c0 + cc, rr, 0.8), 0);
          }
          // lascas nos cantos
          for (let k = 0; k < 3; k++) { const cx = rnd() < 0.5 ? 1 : w - 3, cy = rnd() < 0.5 ? r0 + 1 : r1 - 1; put(c0 + cx, cy, OCRE[0], 0); put(c0 + cx + 1, cy, OCRE[1], 0); }
          // rachaduras (passeio aleatório): guardam a luz
          const nCr = 1 + (rnd() < 0.7 ? 1 : 0);
          for (let k = 0; k < nCr; k++) {
            let cx = 2 + rnd() * (w - 5), cy = r0 + 1 + rnd() * 4, dx = (rnd() - 0.5) * 0.8, len = 8 + rnd() * (r1 - r0 - 6);
            for (let s = 0; s < len; s++) {
              put(c0 + Math.round(cx), Math.round(cy), OCRE[0], 255);
              if (rnd() < 0.35) put(c0 + Math.round(cx) + 1, Math.round(cy), OCRE[1], 140);
              cy += 1; cx += dx + (rnd() - 0.5) * 1.1; dx = clamp(dx + (rnd() - 0.5) * 0.4, -1, 1);
              if (cy > r1 - 1 || cx < 1 || cx > w - 3) break;
            }
          }
        }
      }
      // sulco entre as camadas
      for (let cc = 0; cc < NC; cc++) { put(cc, 13, OCRE[0], 0); }
    } else if (id === 1) {
      // GELO: facetas alongadas (Voronoi) com arestas claras e reflexos em diagonal
      const ns = 30, sx = [], sy = [], sh = [];
      for (let i = 0; i < ns; i++) { sx.push(rnd() * NC); sy.push(rnd() * NR); sh.push(0.28 + rnd() * 0.55); }
      for (let rr = 0; rr < NR; rr++) for (let cc = 0; cc < NC; cc++) {
        let d1 = 1e9, d2 = 1e9, bi = 0;
        for (let i = 0; i < ns; i++) {
          let dc = Math.abs(cc - sx[i]); if (dc > NC / 2) dc = NC - dc;
          const d = Math.hypot(dc * 0.5, (rr - sy[i]) * 1.15);
          if (d < d1) { d2 = d1; d1 = d; bi = i; } else if (d < d2) d2 = d;
        }
        let lvl = sh[bi] * 0.85 + 0.12 * (1 - rr / NR) + (hash(cc, rr, 721) - 0.5) * 0.06, e = 0;
        if (d2 - d1 < 0.75) { lvl += 0.28; e = 170; }
        if ((cc + rr * 2 + (bi % 5) * 7) % 61 < 2 && d2 - d1 > 1.2) { lvl += 0.2; e = Math.max(e, 140); }
        if (rr === 0 || rr === NR - 1) { lvl = 0.92; e = 190; } else if (rr === 1 || rr === NR - 2) lvl += 0.1;
        let col = ramp(ICE, lvl, cc, rr, 0.7);
        if (lvl < 0.3 && (cc + rr) % 2 === 0) col = (col & 0x00ffffff) | (205 << 24);       // translúcido nas partes fundas
        base[rr * NC + cc] = col; emi[rr * NC + cc] = e;
      }
      for (let k = 0; k < 16; k++) {
        const cx = Math.floor(rnd() * NC), cy = 3 + Math.floor(rnd() * (NR - 6));
        put(cx, cy, ICE[7], 255); put(cx - 1, cy, ICE[6], 200); put(cx + 1, cy, ICE[6], 200); put(cx, cy - 1, ICE[6], 200); put(cx, cy + 1, ICE[6], 200);
      }
    } else {
      // AÇO: 24 segmentos encaixados, linhas gravadas, rebites e um ponto de luz
      const NS = 24, SGW = NC / NS;
      for (let s = 0; s < NS; s++) for (let rr = 0; rr < NR; rr++) for (let cc = 0; cc < SGW; cc++) {
        const gx = s * SGW + cc;
        let lvl = 0.5 + (hash(gx, rr, 731) - 0.5) * 0.05 + (fbm(gx * 0.12, rr * 0.2, 733) - 0.5) * 0.14, e = 0;
        if (cc === 0) lvl += 0.16; else if (cc === SGW - 1) lvl = 0.04; else if (cc === SGW - 2) lvl -= 0.14;
        if (rr === 0) lvl += 0.2; else if (rr === NR - 1) lvl -= 0.22; else if (rr === 1) lvl += 0.06;
        if (rr === 6 || rr === NR - 7) { lvl -= 0.25; e = 80; } else if (rr === 7 || rr === NR - 6) lvl += 0.08;
        const lc = cc - SGW / 2 + 0.5;
        // chevron gravado no meio
        const cy = NR / 2 - 0.5, chev = cy + Math.abs(lc) * 0.55 - 4;
        if (Math.abs(lc) < 11 && Math.abs(rr - chev) < 0.8) { lvl -= 0.3; e = 150; }
        if (s % 3 === 1 && rr > 8 && rr < NR - 9 && Math.abs(lc) > 11 && Math.abs(lc) < 14 && (rr + cc) % 3 === 0) lvl -= 0.14;
        // ponto de luz central
        if (Math.abs(lc) < 1.6 && Math.abs(rr - cy) < 1.6) { lvl = 0.95; e = 255; }
        else if (Math.abs(lc) < 2.6 && Math.abs(rr - cy) < 2.6) { lvl += 0.1; e = Math.max(e, 90); }
        // rebites
        if ((cc === 3 || cc === SGW - 5) && (rr === 3 || rr === NR - 4)) { lvl = 0.88; e = 110; }
        base[rr * NC + gx] = ramp(STEEL, lvl, gx, rr, 0.6); emi[rr * NC + gx] = e;
      }
    }
    return { NR, NC, base, emi };
  }
  // índice por célula (raio, ângulo, anel) — a rotação só muda a coluna da textura
  const RR = Math.ceil(8.3 * CPT), RD = RR * 2;
  let RIDX = null, RCV = null, RIMG = null, RKEY = '';
  function ringIndex() {
    const cells = [], rid = [], row = [], th = [];
    for (let j = 0; j < RD; j++) for (let i = 0; i < RD; i++) {
      const x = (i + 0.5 - RR) / CPT, y = (j + 0.5 - RR) / CPT, r = Math.hypot(x, y);
      for (let k = 0; k < 3; k++) {
        if (r >= RINGS[k].ra && r < RINGS[k].rb) {
          cells.push(j * RD + i); rid.push(k); row.push(Math.min(RT[k].NR - 1, Math.floor((r - RINGS[k].ra) * CPT)));
          let a = Math.atan2(y, x); if (a < 0) a += TAU; th.push(a);
          break;
        }
      }
    }
    RIDX = { n: cells.length, cells: Int32Array.from(cells), rid: Uint8Array.from(rid), row: Uint16Array.from(row), th: Float32Array.from(th) };
    RCV = mk(RD, RD);
    RIMG = RCV.getContext('2d').createImageData(RD, RD);
  }

  /** P: { rot:[3] (rad), lit:[3] 0..1.5, sw:[{f,trail}|null ×3] (f 0..1+ na volta do anel), ox? }. Compõe os três anéis girando e acesos. */
  function drawRings(ctx, ax, ay, P) {
    if (!RIDX) return;
    const key = [0, 1, 2].map(i => Math.round(P.rot[i] * 160) + ':' + Math.round(P.lit[i] * 40) + ':' + (P.sw[i] ? Math.round(P.sw[i].f * 80) + 'x' + Math.round((P.sw[i].trail || 0.3) * 20) : '-')).join('|');
    if (key !== RKEY) {
      RKEY = key;
      const d32 = new Uint32Array(RIMG.data.buffer);
      d32.fill(0);
      const { n, cells, rid, row, th } = RIDX;
      const er = [], eg = [], eb = [];
      for (let k = 0; k < 3; k++) { const c = hexRGB(RINGS[k].emi), h = hexRGB(RINGS[k].hi); er.push(c, h); void eg; void eb; }
      for (let q = 0; q < n; q++) {
        const k = rid[q], T = RT[k], u = frac((th[q] - P.rot[k]) / TAU), col = Math.min(T.NC - 1, Math.floor(u * T.NC)), idx = row[q] * T.NC + col;
        const b = T.base[idx], e = T.emi[idx];
        let gl = P.lit[k];
        const sw = P.sw[k];
        if (sw) { const dd = sw.f - u; if (dd >= 0 && dd < (sw.trail || 0.3)) gl += 1 - dd / (sw.trail || 0.3); }
        let r = b & 255, g = (b >> 8) & 255, bl = (b >> 16) & 255;
        const a = b >>> 24;
        if (gl > 0.005) {
          const amb = 1 + 0.5 * Math.min(gl, 1.2);
          r = Math.min(255, r * amb); g = Math.min(255, g * amb); bl = Math.min(255, bl * amb);
          if (e) {
            const w = Math.min(1.6, gl * 1.5) * (e / 255), ec = er[k * 2], hc = er[k * 2 + 1], hw = Math.max(0, w - 0.9);
            r = Math.min(255, r + ec[0] * w + hc[0] * hw); g = Math.min(255, g + ec[1] * w + hc[1] * hw); bl = Math.min(255, bl + ec[2] * w + hc[2] * hw);
          }
        }
        d32[cells[q]] = ((a << 24) | (bl << 16) | (g << 8) | r) >>> 0;
      }
      RCV.getContext('2d').putImageData(RIMG, 0, 0);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(RCV, Math.round(ax - RR * PX), Math.round(ay - RR * PX), RD * PX, RD * PX);
    ctx.restore();
  }

  /* ---------------- arcos monumentais ---------------- */
  const ARCS = [
    { id: 0, RX: 15.0, RY: 8.6, cy: 2.2, span: 2.0, W: 30, L: 384, dir: 1, phi0: -2.35, spd: 0.115 },
    { id: 1, RX: 17.6, RY: 10.4, cy: -0.8, span: 1.8, W: 26, L: 400, dir: -1, phi0: 0.55, spd: 0.095 },
    { id: 2, RX: 13.0, RY: 7.2, cy: -3.4, span: 2.2, W: 28, L: 368, dir: 1, phi0: 2.75, spd: 0.13 }
  ];
  const AT = [null, null, null];           // { c, e, L, W }
  function arcGen(id) {
    const A = ARCS[id], L = A.L, W = A.W, rnd = rng(900 + id * 11);
    const base = new Uint32Array(L * W), emi = new Uint32Array(L * W);
    const put = (c, r, col) => { if (c < 0 || c >= L || r < 0 || r >= W) return; base[r * L + c] = col; };
    const em = (c, r, col) => { if (c < 0 || c >= L || r < 0 || r >= W) return; emi[r * L + c] = col; };
    if (id === 0) {
      // blocos ocres pesados, bordas irregulares, rachaduras âmbar
      let c0 = 0;
      while (c0 < L) {
        const w = 26 + Math.floor(rnd() * 22), tone = 0.4 + rnd() * 0.3, topJ = Math.floor(rnd() * 4), botJ = Math.floor(rnd() * 4);
        for (let cc = 0; cc < w && c0 + cc < L; cc++) {
          const jt = topJ + Math.floor(hash(c0 + cc, 1, 903) * 3), jb = W - 1 - botJ - Math.floor(hash(c0 + cc, 2, 903) * 3);
          for (let rr = jt; rr <= jb; rr++) {
            let lvl = tone + (fbm((c0 + cc) * 0.08, rr * 0.12, 905) - 0.5) * 0.3 + (hash(c0 + cc, rr, 907) - 0.5) * 0.1;
            if (rr <= jt + 1) lvl += 0.22; else if (rr >= jb - 3) lvl -= 0.28 + 0.06 * (rr - jb + 3); else if (rr > W * 0.58) lvl -= 0.12;
            if (cc === 0) lvl += 0.14; else if (cc >= w - 2) lvl = 0.04;
            put(c0 + cc, rr, ramp(OCRE, lvl, c0 + cc, rr, 0.8));
          }
        }
        for (let k = 0; k < 2; k++) {
          let cx = c0 + 4 + rnd() * (w - 8), cy = 3 + rnd() * 6, dx = (rnd() - 0.5) * 0.9;
          for (let s = 0; s < 14 + rnd() * 10; s++) {
            put(Math.round(cx), Math.round(cy), OCRE[0]); em(Math.round(cx), Math.round(cy), pack(255, 176, 64, 255));
            cy += 1; cx += dx + (rnd() - 0.5) * 1.0;
            if (cy > W - 5) break;
          }
        }
        c0 += w;
      }
    } else if (id === 1) {
      // cristais: dentes de alturas variadas, facetas claras
      const ns = 34, sx = [], sy = [], sh = [];
      for (let i = 0; i < ns; i++) { sx.push(rnd() * L); sy.push(rnd() * W); sh.push(0.3 + rnd() * 0.6); }
      const teeth = [];
      for (let c = 0; c < L; c += 10 + Math.floor(rnd() * 8)) teeth.push([c, 2 + Math.floor(rnd() * 7), 4 + Math.floor(rnd() * 6)]);
      const prof = (c, top) => {
        let h = top ? 5 : W - 6;
        for (const [tc, th, tw] of teeth) { const d = Math.abs(c - tc); if (d < tw) h = top ? Math.min(h, th + d * 1.3) : Math.max(h, W - 1 - th - d * 1.3 + 4); }
        return h;
      };
      for (let cc = 0; cc < L; cc++) {
        const t0 = Math.floor(prof(cc, true)), t1 = Math.floor(prof(cc, false));
        for (let rr = t0; rr <= t1 && rr < W; rr++) {
          let d1 = 1e9, d2 = 1e9, bi = 0;
          for (let i = 0; i < ns; i++) { const d = Math.hypot((cc - sx[i]) * 0.55, (rr - sy[i]) * 1.1); if (d < d1) { d2 = d1; d1 = d; bi = i; } else if (d < d2) d2 = d; }
          let lvl = sh[bi] * 0.8 + 0.12 * (1 - rr / W) + (hash(cc, rr, 911) - 0.5) * 0.06;
          let edgeLit = false;
          if (d2 - d1 < 0.8) { lvl += 0.3; edgeLit = true; }
          if (rr <= t0 + 1 || rr >= t1 - 1) { lvl = Math.max(lvl, 0.8); edgeLit = true; }
          put(cc, rr, ramp(ICE, lvl, cc, rr, 0.7));
          if (edgeLit) em(cc, rr, pack(140, 224, 255, 255));
        }
      }
    } else {
      // segmentos de aço aparafusados, ranhura central com pontos de luz
      const sg = 36;
      for (let cc = 0; cc < L; cc++) {
        const s = Math.floor(cc / sg), lc = cc - s * sg;
        for (let rr = 1; rr < W - 1; rr++) {
          let lvl = 0.52 + (hash(cc, rr, 921) - 0.5) * 0.05 + (fbm(cc * 0.1, rr * 0.2, 923) - 0.5) * 0.12;
          if (lc === 0) lvl += 0.16; else if (lc === sg - 1) lvl = 0.04; else if (lc === sg - 2) lvl -= 0.14;
          if (rr === 1) lvl += 0.24; else if (rr === 2) lvl += 0.08; else if (rr >= W - 5) lvl -= 0.2 + 0.05 * (rr - W + 5);
          const mid = W * 0.45;
          if (Math.abs(rr - mid) < 1) { lvl -= 0.3; em(cc, rr, pack(200, 225, 255, 120)); }
          if (Math.abs(lc - sg / 2) < 1.6 && Math.abs(rr - mid) < 1.6) { lvl = 0.96; em(cc, rr, pack(255, 255, 255, 255)); }
          if ((lc === 4 || lc === sg - 6) && (rr === 5 || rr === W - 8)) { lvl = 0.9; em(cc, rr, pack(220, 235, 255, 130)); }
          put(cc, rr, ramp(STEEL, lvl, cc, rr, 0.6));
        }
      }
    }
    return { c: toCanvas(base, L, W), e: toCanvas(emi, L, W), L, W };
  }

  /** Estado de um arco: ângulo central no instante t (spin = ângulo acumulado normalizado, vindo do chamador). */
  function arcPhi(i, spin) { const A = ARCS[i]; return A.phi0 + A.dir * A.spd * spin; }
  /** Ponto central do arco i na fração u (0..1 ao longo do comprimento), com encolhimento k (0..1 = inclinação para o centro). */
  function arcPoint(i, spin, u, k) {
    const A = ARCS[i], phi = arcPhi(i, spin) + (u - 0.5) * A.span, sh = 1 - 0.1 * (k || 0), sy = 1 - 0.14 * (k || 0);
    return { x: A.RX * sh * Math.cos(phi), y: A.cy * sy + A.RY * sh * Math.sin(phi), phi, sn: Math.sin(phi) };
  }
  const SLICE = 4;
  const AM = new Float32Array(6 * 140);
  /** pass: 'back' (sinφ < 0) ou 'front' (sinφ ≥ 0). o: { spin, k, lit, a }. As matrizes das fatias são compostas à mão (sem save/restore). */
  function drawArc(ctx, ax, ay, ts, i, pass, o) {
    const A = ARCS[i], T = AT[i];
    if (!T) return;
    const al = o.a == null ? 1 : o.a;
    if (al <= 0.01) return;
    const n = Math.min(139, Math.floor(A.L / SLICE)), phiC = arcPhi(i, o.spin), sh = 1 - 0.1 * (o.k || 0), sy = 1 - 0.14 * (o.k || 0);
    const bm = ctx.getTransform(), ba = bm.a, bb = bm.b, bc = bm.c, bd = bm.d, be = bm.e, bf = bm.f;
    let cnt = 0;
    const cols = [];
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n, phi = phiC + (u - 0.5) * A.span, s = Math.sin(phi);
      if ((pass === 'back') !== (s < 0)) continue;
      const c = Math.cos(phi), x = Math.round(ax + A.RX * sh * c * ts), y = Math.round(ay + (A.cy * sy + A.RY * sh * s) * ts);
      const ang = Math.atan2(A.RY * c, -A.RX * s), sc = 1 + 0.13 * s, la = sc * Math.cos(ang), lb = sc * Math.sin(ang), lc = -lb, ld = la;
      const o6 = cnt * 6;
      AM[o6] = ba * la + bc * lb; AM[o6 + 1] = bb * la + bd * lb; AM[o6 + 2] = ba * lc + bc * ld; AM[o6 + 3] = bb * lc + bd * ld;
      AM[o6 + 4] = ba * x + bc * y + be; AM[o6 + 5] = bb * x + bd * y + bf;
      cols.push(Math.min(T.L - SLICE, j * SLICE));
      cnt++;
    }
    if (!cnt) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const dw = SLICE * PX * 1.3, dh = T.W * PX, dx = -SLICE * PX * 0.65, dy = -T.W * PX / 2;
    ctx.globalAlpha = al;
    for (let q = 0; q < cnt; q++) { const o6 = q * 6; ctx.setTransform(AM[o6], AM[o6 + 1], AM[o6 + 2], AM[o6 + 3], AM[o6 + 4], AM[o6 + 5]); ctx.drawImage(T.c, cols[q], 0, SLICE, T.W, dx, dy, dw, dh); }
    if (o.lit > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = al * clamp(o.lit, 0, 1);
      for (let q = 0; q < cnt; q++) { const o6 = q * 6; ctx.setTransform(AM[o6], AM[o6 + 1], AM[o6 + 2], AM[o6 + 3], AM[o6 + 4], AM[o6 + 5]); ctx.drawImage(T.e, cols[q], 0, SLICE, T.W, dx, dy, dw, dh); }
    }
    ctx.restore();
  }

  /* ---------------- fragmentos de terra suspensos ---------------- */
  const FRAGS = [
    { x: -21, y: -4.5, w: 7.5, h: 4.4, seed: 1, main: 0 },
    { x: 21.5, y: -5.5, w: 7, h: 4.2, seed: 2, main: 1 },
    { x: 0, y: -14.6, w: 6, h: 3.6, seed: 3, main: 2 },
    { x: -27, y: 7, w: 5, h: 3, seed: 4 }, { x: 26.5, y: 8, w: 4.6, h: 3, seed: 5 },
    { x: -15.5, y: -12.5, w: 3.4, h: 2.2, seed: 6 }, { x: 15, y: -12.8, w: 3.6, h: 2.3, seed: 7 },
    { x: -26.5, y: -13, w: 3, h: 2, seed: 8 }, { x: 26, y: -12, w: 3.2, h: 2, seed: 9 },
    { x: -9, y: 14.5, w: 3.6, h: 2.2, seed: 10 }, { x: 11, y: 15.5, w: 3.2, h: 2, seed: 11 }
  ];
  const FR = [];
  function fragGen(F) {
    const W = Math.round(F.w * CPT), H = Math.round(F.h * CPT), rnd = rng(1000 + F.seed * 13);
    const c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    const GR = pal(['#0a1618', '#102226', '#17343a', '#21484a', '#2f5e56']);
    const RK = pal(['#0b0a14', '#141122', '#1e1a32', '#2a2442', '#3a3358', '#4d4670']);
    const topH = Math.round(H * 0.2), half = W / 2;
    const trees = [];
    for (let k = 0; k < Math.floor(F.w / 1.6); k++) trees.push([rnd() * 0.8 + 0.1, 5 + Math.floor(rnd() * 6)]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + 0.5 - half) / half;
      const wob = (vnoise(x * 0.11, F.seed, 1003) - 0.5) * 0.14;
      let col = 0;
      if (y < topH) {
        // face superior: elipse achatada
        const e = Math.hypot(u / (1 + wob), (y - topH * 0.5) / (topH * 0.5));
        if (e <= 1) { const lvl = 0.35 + 0.25 * (1 - e) + (vnoise(x * 0.3, y * 0.5, 1005) - 0.5) * 0.3 + (hash(x, y, 1007) - 0.5) * 0.1; col = ramp(GR, lvl, x, y, 0.8); if (e > 0.88) col = RK[2]; }
      }
      // corpo: cone invertido irregular
      const prog = (y - topH * 0.5) / (H - topH * 0.5), wid = Math.pow(1 - clamp(prog, 0, 1), 0.8) * (1 + wob * 2.2);
      if (y >= topH * 0.5 && Math.abs(u) <= wid && !col) {
        let lvl = 0.45 - 0.3 * prog + (u < 0 ? 0.1 : -0.06) + (vnoise(x * 0.2, y * 0.35, 1009) - 0.5) * 0.26 + (hash(x, y, 1011) - 0.5) * 0.06;
        if ((y + Math.round(vnoise(x * 0.05, 3, 1013) * 6)) % 11 === 0) lvl -= 0.14;
        if (Math.abs(u) > wid - 0.07) lvl += (u < 0 ? 0.16 : -0.08);
        col = ramp(RK, lvl, x, y, 0.8);
      }
      d[y * W + x] = col;
    }
    // pinheiros em silhueta na face superior
    for (const [tu, th] of trees) {
      const tx = Math.round(tu * W), ty = Math.round(topH * 0.5);
      for (let k = 0; k < th; k++) { const w2 = Math.max(0, Math.round((k / th) * 3)); for (let q = -w2; q <= w2; q++) { const xx = tx + q, yy = ty - th + k; if (xx >= 0 && xx < W && yy >= 0) d[yy * W + xx] = GR[0]; } }
    }
    g.putImageData(im, 0, 0);
    return { c, W, H, topH };
  }

  /* ---------------- peças dos glifos ---------------- */
  const PC = {};
  function pieceSprite(kind, v) {
    const key = kind + '|' + (v || 0);
    if (PC[key]) return PC[key];
    let W, H, draw;
    if (kind === 0) {           // bloco de rocha 7×7
      W = 7; H = 7;
      draw = (p) => {
        for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
          if ((x === 0 || x === 6) && (y === 0 || y === 6)) continue;
          let lvl = 0.52 + (hash(x, y, 31 + (v || 0)) - 0.5) * 0.12;
          if (y === 0 || x === 0) lvl = 0.14; else if (y === 6 || x === 6) lvl = 0.1; else if (y === 1 || x === 1) lvl += 0.3; else if (y === 5 || x === 5) lvl -= 0.2;
          p(x, y, rampN(OCRE, lvl));
        }
        p(3, 3, OCRE[1]); p(4, 4, OCRE[2]);
      };
    } else if (kind === 1) {    // cristal em losango 9×11
      W = 9; H = 11;
      draw = (p) => {
        for (let y = 0; y < 11; y++) {
          const hw = y <= 5 ? Math.round(y * 0.8) : Math.round((10 - y) * 0.8);
          for (let x = 4 - hw; x <= 4 + hw; x++) {
            let lvl = x < 4 ? 0.7 : x === 4 ? 0.88 : 0.4;
            if (x === 4 - hw || x === 4 + hw) lvl = 0.2;
            if (y === 0 || y === 10) lvl = 0.25;
            p(x, y, rampN(ICE, lvl));
          }
        }
        p(3, 3, ICE[7]); p(3, 4, ICE[7]);
      };
    } else {                    // placa de aço: horizontal 17×5 (v=0) ou vertical 5×17 (v=1)
      const hz = !v; W = hz ? 17 : 5; H = hz ? 5 : 17;
      draw = (p) => {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const a = hz ? x : y, b = hz ? y : x, la = hz ? W : H, lb = hz ? H : W;
          let lvl = 0.55;
          if (b === 0) lvl = 0.84; else if (b === lb - 1) lvl = 0.14; else if (a === 0) lvl = 0.75; else if (a === la - 1) lvl = 0.1; else if (b === 1) lvl = 0.66;
          if (b === 2 && a > 2 && a < la - 3) lvl = 0.34;
          if ((a === 2 || a === la - 3) && b === 2) lvl = 0.95;
          p(x, y, rampN(STEEL, lvl));
        }
      };
    }
    const c = mk(W, H), g = c.getContext('2d');
    draw((x, y, col) => { g.fillStyle = '#' + ((col & 255) << 16 | ((col >> 8) & 255) << 8 | ((col >> 16) & 255)).toString(16).padStart(6, '0'); g.fillRect(x, y, 1, 1); });
    return (PC[key] = { c, W, H });
  }
  /** Desenha uma peça (centro em x,y px do mundo). glow 0..1 acende por cima. */
  function drawPiece(ctx, kind, v, x, y, a, glow, k) {
    const s = pieceSprite(kind, v), kk = PX * (k || 1);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    ctx.drawImage(s.c, Math.round(x - s.W * kk / 2), Math.round(y - s.H * kk / 2), s.W * kk, s.H * kk);
    if (glow > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * clamp(glow, 0, 1) * 0.65;
      ctx.drawImage(s.c, Math.round(x - s.W * kk / 2), Math.round(y - s.H * kk / 2), s.W * kk, s.H * kk);
    }
    ctx.restore();
  }
  /** Posições finais das peças de cada glifo, em tiles relativos ao centro do pad. v = variação do sprite (aço: 0 horizontal, 1 vertical). */
  const SLOTS = (() => {
    const rock = [[0, 0, 0]];
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; rock.push([Math.cos(a) * 0.66, Math.sin(a) * 0.66, k % 2]); }
    const ice = [[0, -0.62, 0], [-0.3, -0.12, 0], [0.3, -0.12, 0], [-0.58, 0.36, 0], [0, 0.34, 0], [0.58, 0.36, 0], [0, 0.82, 0]];
    const steel = [[0, -0.55, 0], [0.55, 0, 1], [0, 0.55, 0], [-0.55, 0, 1]];
    return [rock, ice, steel];
  })();

  /* ---------------- pilares de cobertura ---------------- */
  const PL = [];
  function pillarGen(mat) {
    const W = 34, H = 66, c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = new Uint32Array(im.data.buffer), rnd = rng(1100 + mat);
    const palMat = mat === 0 ? OCRE : mat === 1 ? ICE : STEEL;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + 0.5 - W / 2) / (W / 2);
      let wid;
      if (mat === 0) wid = 0.9 - 0.25 * (1 - y / H) + (vnoise(y * 0.3, 7, 1103) - 0.5) * 0.12;        // obelisco que afina
      else if (mat === 1) wid = Math.max(0, 0.95 - 0.95 * Math.pow(1 - clamp((y - 6) / (H - 6), 0, 1), 1.5)) * (y < 6 ? 0 : 1);
      else wid = y < 4 ? 0 : 0.78;
      if (mat === 1) { wid = y < 8 ? 0.12 + y * 0.01 : 0.9 * Math.min(1, (y - 8) / 14 + 0.3) - 0.04 * Math.abs(Math.sin(y * 0.4)); }
      if (Math.abs(u) > wid) { d[y * W + x] = 0; continue; }
      let lvl = 0.5 + (u < -0.1 ? 0.18 : u > 0.35 ? -0.2 : 0) + (hash(x, y, 1105) - 0.5) * 0.08 + (fbm(x * 0.12, y * 0.12, 1107) - 0.5) * 0.2;
      if (Math.abs(u) > wid - 0.12) lvl += u < 0 ? 0.14 : -0.12;
      if (mat === 0 && y % 13 === 0) lvl -= 0.22;
      if (mat === 1) { if (Math.abs(u) < 0.06 || Math.abs(Math.abs(u) - 0.55) < 0.05) lvl += 0.25; lvl += 0.1; }
      if (mat === 2) { if (y % 12 < 2) lvl -= 0.25; if (y % 12 === 2) lvl += 0.1; if (Math.abs(u) < 0.08 && y > 10 && y < H - 6) lvl = 0.95; }
      if (y > H - 4) lvl -= 0.2;
      d[y * W + x] = ramp(palMat, lvl, x, y, 0.7);
    }
    g.putImageData(im, 0, 0);
    void rnd;
    return { c, W, H };
  }

  /* ---------------- passos de construção ---------------- */
  function sceneSteps() {
    const steps = [];
    const ROWS = 64;
    steps.push(() => { if (SCENE || SBUF) return; SBUF = new Uint32Array(SW * SH); nebStep(); });
    for (let y0 = 0; y0 < SH; y0 += ROWS) steps.push(() => paintRows(y0, Math.min(SH, y0 + ROWS)));
    steps.push(() => { if (!SBUF) return; SCENE = toCanvas(SBUF, SW, SH); SBUF = null; });
    for (let i = 0; i < 3; i++) steps.push(() => { if (!RT[i]) RT[i] = ringGen(i); });
    steps.push(() => { if (!RIDX && RT[2]) ringIndex(); });
    for (let i = 0; i < 3; i++) steps.push(() => { if (!AT[i]) AT[i] = arcGen(i); });
    steps.push(() => { if (FR.length !== FRAGS.length) FRAGS.forEach((F, i) => { FR[i] = fragGen(F); }); });
    steps.push(() => { for (let m = 0; m < 3; m++) if (!PL[m]) PL[m] = pillarGen(m); for (let k = 0; k < 3; k++) { pieceSprite(k, 0); pieceSprite(k, 1); } });
    return steps;
  }
  const sceneReady = () => !!(SCENE && RIDX && AT[2] && FR.length === FRAGS.length && PL[2]);
  /** Constrói tudo de uma vez (para testes). */
  function sceneNow() { for (const s of sceneSteps()) s(); }

  function drawScene(ctx, ax, ay, ts) {
    if (!SCENE) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(SCENE, Math.round(ax + X0 * ts), Math.round(ay + Y0 * ts), SW * PX, SH * PX);
    ctx.restore();
  }
  /** Fragmento i, deslocado por (dx,dy) px do mundo. */
  function drawFrag(ctx, ax, ay, ts, i, dx, dy, a) {
    const F = FRAGS[i], T = FR[i];
    if (!T) return;
    const bob = Math.sin(performance.now() / 1000 * 0.5 + i * 1.9) * 1.6;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(T.c, Math.round(ax + F.x * ts - T.W * PX / 2 + (dx || 0)), Math.round(ay + F.y * ts - T.topH * PX * 0.5 + (dy || 0) + bob), T.W * PX, T.H * PX);
    ctx.restore();
  }
  /** Âncora (centro da face superior) de um fragmento, em px do mundo. */
  function fragAnchor(ax, ay, ts, i, dx, dy) {
    const F = FRAGS[i], bob = Math.sin(performance.now() / 1000 * 0.5 + i * 1.9) * 1.6;
    return [ax + F.x * ts + (dx || 0), ay + F.y * ts + (dy || 0) + bob];
  }
  function drawPillar(ctx, i, x, y, glow, dim) {
    const T = PL[PIL_MAT[i]];
    if (!T) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (dim > 0.02) ctx.filter = `brightness(${(1 - 0.78 * dim).toFixed(2)})`;
    ctx.drawImage(T.c, Math.round(x - T.W * PX / 2), Math.round(y - T.H * PX), T.W * PX, T.H * PX);
    ctx.filter = 'none';
    if (glow > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(glow, 0, 1) * 0.45;
      ctx.drawImage(T.c, Math.round(x - T.W * PX / 2), Math.round(y - T.H * PX), T.W * PX, T.H * PX);
    }
    ctx.restore();
  }

  return {
    PX, CPT, TAU, R_P, R_C, RINGS, PADS, PAD_ANG, PAD_RAD, PILLARS, PIL_MAT, ARCS, FRAGS, SLOTS, COL, FRAMES, X0, Y0, TX, TY,
    Batch, hash, rng, vnoise, fbm, mk, clamp, lerp, frac, frameOf, polyDist, pieceSprite, hexRGB,
    sceneSteps, sceneReady, sceneNow, drawScene, drawRings, drawArc, arcPoint, arcPhi, drawFrag, fragAnchor, drawPiece, drawPillar
  };
})();
