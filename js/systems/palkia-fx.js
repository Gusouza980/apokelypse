/* ============ palkia-fx.js — cenário em pixel art do Palkia na fenda ============
 * "O Horizonte Dobrado". Praça das Distâncias Quebradas: uma plataforma circular de pedra branca suspensa num vazio
 * violeta. O piso é feito de placas TRIANGULARES (dois anéis, os triângulos apontam para o centro), com um círculo liso
 * no meio e uma faixa azul clara marcando onde o chão acaba. Ao redor flutuam quatro janelas sem moldura, cada uma com
 * uma paisagem simples (oceano visto do alto, montanha, céu estrelado, planície ao sol).
 * Aqui vive o que é ESTÁTICO (rasterizado uma vez, em células de G.Sprites.PX píxeis, em passos para não travar):
 *   - a cena (vazio, estrelas, névoa, plataforma, borda, entulho flutuante) e a máscara de brilho das placas;
 *   - as TEXTURAS das quatro paisagens (amostradas a cada quadro por palkia-fx2.js, com zoom, pinça e dobra).
 * Coordenadas em tiles a partir do centro da arena; y para baixo.
 */
G.PalkiaFX = (() => {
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
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.3, y * 2.3, s + 1) * 0.3 + vnoise(x * 5.1, y * 5.1, s + 2) * 0.15;
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const pack = (r, g, b, a) => (((a == null ? 255 : a) << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const hexPk = h => { const c = hexRGB(h); return pack(c[0], c[1], c[2], 255); };
  const mixPk = (a, b, k) => {
    k = clamp(k, 0, 1);
    return pack(
      Math.round((a & 255) + ((b & 255) - (a & 255)) * k),
      Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k),
      Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k), 255);
  };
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
  const R_ARENA = 11;                   // raio jogável (a plataforma inteira)
  const R_C = 2.6;                      // círculo liso central
  const R_1 = 6.5, R_2 = 10.3;          // limites dos dois anéis de placas
  const B0 = 10.45, B1 = 10.95;         // faixa azul clara
  const R_P = 11.0;                     // borda da plataforma
  const THICK = 0.95;                   // espessura vista de baixo (lado sul)
  const X0 = -33, Y0 = -38, TX = 66, TY = 66;
  const SW = TX * CPT, SH = TY * CPT;
  const GLX = -12, GLW = 24 * CPT;      // máscara de brilho: quadrado de 24 tiles centrado na arena
  const RINGS = [
    { ra: R_C, rb: R_1, n: 12, off: 0, id: 0 },
    { ra: R_1, rb: R_2, n: 24, off: Math.PI / 24, id: 1 }
  ];

  const VOID = pal(['#04020f', '#080419', '#0d0626', '#150a38', '#1e0f4f', '#2c1670', '#42208f', '#5b2fae']);
  const NEBP = pal(['#1a0a30', '#34104a', '#5a1a6a', '#8a2c86', '#b8509f']);
  const BLUV = pal(['#0a1440', '#14246a', '#223c9a', '#3a64c8', '#6a9ae8']);
  const STN = pal(['#2a2745', '#3d3a62', '#57547f', '#7b789d', '#a3a1bf', '#c9c8dc', '#e8e8f2', '#fbfbff']);
  const STP = pal(['#2d2848', '#46405f', '#675c82', '#8f82a8', '#b6a9c8', '#dcd0e4', '#f4ecf6', '#fffafd']);
  const BAND = pal(['#3b78c8', '#6fb2f0', '#a8dcff', '#e6f6ff']);
  const FACE = pal(['#15122c', '#221e44', '#322e5e', '#4a467c', '#6a6696', '#8a86b2']);
  const STAR = pal(['#7f94ff', '#aebaff', '#e4e8ff', '#ffffff', '#ffd8ec']);

  /* ---------------- vazio: névoa grossa em grade e estrelas ---------------- */
  const NG = 4;                                          // células por amostra da névoa
  const NW = Math.ceil(SW / NG) + 2, NH = Math.ceil(SH / NG) + 2;
  let NEB = null, NEB2 = null;
  function nebStep(y0, y1) {
    if (!NEB) { NEB = new Float32Array(NW * NH); NEB2 = new Float32Array(NW * NH); }
    for (let j = y0; j < y1 && j < NH; j++) for (let i = 0; i < NW; i++) {
      const x = X0 + (i * NG) / CPT, y = Y0 + (j * NG) / CPT;
      NEB[j * NW + i] = fbm(x * 0.07 + 3, y * 0.07, 301);
      NEB2[j * NW + i] = fbm(x * 0.045 + 9, y * 0.05 + 4, 311);
    }
  }
  function nebAt(arr, X, Y) {
    const fx = X / NG, fy = Y / NG, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const a = arr[j * NW + i], b = arr[j * NW + i + 1], c = arr[(j + 1) * NW + i], d = arr[(j + 1) * NW + i + 1];
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }

  function voidPix(x, y, X, Y) {
    const r = Math.hypot(x, y * 0.92);
    const n = nebAt(NEB, X, Y), m = nebAt(NEB2, X, Y);
    let lvl = 0.13 + 0.26 * Math.exp(-(r * r) / (2 * 15 * 15)) + 0.62 * (n - 0.42) * (0.35 + 0.65 * Math.exp(-(r * r) / (2 * 26 * 26)));
    // véus mais claros e finos
    const vein = Math.abs(vnoise(x * 0.18 + 7, y * 0.34, 321) - 0.5);
    if (vein < 0.035) lvl += 0.12 * (1 - vein / 0.035);
    const aura = Math.exp(-Math.pow((r - 12.6) / 3.2, 2));
    // perto da borda da área rasterizada tudo vai se apagando para a cor de fundo (sem corte seco)
    const ed = Math.min(X, Y, SW - 1 - X, SH - 1 - Y) / (CPT * 4), ef = clamp(ed, 0, 1);
    lvl = lerp(0.13, lvl, ef);
    let c;
    if (m > 0.64 && r > 6 && ef > 0.9) c = ramp(NEBP, 0.08 + (m - 0.64) * 1.7 + lvl * 0.25, X, Y, 1.1);
    else c = ramp(VOID, lvl, X, Y, 1);
    if (aura > 0.02 && aura * 0.8 > bay(X + 1, Y + 2) * 0.9) c = ramp(BLUV, 0.1 + aura * 0.7, X, Y, 1);
    // estrelas
    const hs = hash(X, Y, 7);
    if (hs > 0.9968 && ef > 0.5) {
      const b = (hs - 0.9968) / 0.0032;
      c = ramp(STAR, b * 0.95, X + 3, Y, 0.4);
      if (b > 0.9 && hash(X, Y, 8) > 0.5) c = hexPk('#ffffff');
    }
    return c;
  }

  /* ---------------- plataforma ---------------- */
  const LDIR = [-0.6, -0.8];                              // de onde vem a luz (cima, esquerda)
  const cell = { c: 0, g: 0, gc: 0 };
  /** Uma célula da plataforma. Preenche cell.c (pedra), cell.g (0..1 brilho possível) e cell.gc (cor do brilho). */
  function platCell(x, y, X, Y) {
    const r = Math.hypot(x, y);
    let th = Math.atan2(y, x);
    if (th < 0) th += TAU;
    cell.g = 0; cell.gc = 0;
    const sheen = 0.04 * clamp(-(x + y) / 14, -1, 1);
    const grain = 0.05 * (vnoise(x * 5.5, y * 5.5, 401) - 0.5);
    // centro: círculo liso e polido
    if (r < R_C) {
      let lvl = 0.78 + 0.06 * (1 - r / R_C) + sheen + grain * 0.4;
      const e = R_C - r;
      if (e < 0.07) lvl = 0.3; else if (e < 0.15) lvl += 0.14;
      else if (r > 1.55 && r < 1.6) lvl -= 0.03;
      cell.c = ramp(STN, lvl, X, Y, 0.8);
      return;
    }
    // anéis externos: borda azul, lábios e faixa de luz
    if (r >= R_2) {
      if (r < B0) {
        let lvl = 0.6 + sheen + grain;
        if (r < R_2 + 0.07) lvl = 0.3; else if (r < R_2 + 0.14) lvl += 0.12;
        if (r > B0 - 0.07) lvl += 0.22;
        cell.c = ramp(STN, lvl, X, Y, 0.9);
      } else if (r <= B1) {
        const mid = (B0 + B1) / 2, k = 1 - Math.abs(r - mid) / ((B1 - B0) / 2 + 0.01);
        const seg = vnoise(th * 26, 3, 402);
        cell.c = ramp(BAND, 0.35 + 0.6 * k * (0.75 + 0.25 * seg), X, Y, 0.9);
        cell.g = 1; cell.gc = 3;
      } else {
        const e = (R_P - r) / (R_P - B1);
        let lvl = 0.42 * (0.4 + 0.6 * e) + grain;
        if (r > R_P - 0.06) lvl = 0.1;
        // lascas na borda
        if (hash(Math.floor(th * 90), Math.floor(r * 8), 403) > 0.93 && r > R_P - 0.3) lvl -= 0.18;
        cell.c = ramp(STN, lvl, X, Y, 0.9);
      }
      return;
    }
    const rg = r < R_1 ? RINGS[0] : RINGS[1];
    const ra = rg.ra, rb = rg.rb, n = rg.n;
    const H = rb - ra, u = (r - ra) / H;
    let a = th - rg.off;
    if (a < 0) a += TAU;
    const f = a / (TAU / n), k = Math.floor(f), ff = f - k;
    const arc = TAU * r / n, hyp = Math.hypot(0.5 * arc, H);
    const d1 = Math.abs(ff - 0.5 * u) * arc * H / hyp;
    const d2 = Math.abs(ff - (1 - 0.5 * u)) * arc * H / hyp;
    const inv = ff > 0.5 * u && ff < 1 - 0.5 * u;       // triângulo com a base para dentro (a ponta aponta para fora)
    const dIn = r - ra, dOut = rb - r;
    let dE = Math.min(d1, d2), edge = d1 < d2 ? 1 : 2;
    if (inv) { if (dIn < dE) { dE = dIn; edge = 3; } }
    else if (dOut < dE) { dE = dOut; edge = 4; }
    const id = ((inv ? k : (ff < 0.5 ? k : k + 1)) % n + n) % n;
    const ph = hash(id, rg.id * 9 + (inv ? 1 : 0), 404);
    const pink = hash(id, rg.id, 405) < 0.2;
    // luz que passa de uma placa a outra: tom por placa + brilho suave
    let lvl = 0.5 + 0.2 * ph + sheen + grain * 1.2 + 0.05 * (vnoise(x * 0.9 + id, y * 0.9, 406) - 0.5);
    // inclinação em cada placa (parece levemente côncava)
    lvl += 0.05 * clamp((dE - 0.3) * 2, -0.4, 0.6);
    // direção do chanfro e se está iluminado
    const er0 = Math.cos(th), er1 = Math.sin(th), et0 = -er1, et1 = er0;
    let nx, ny;
    if (edge === 1) { nx = -0.5 * arc * er0 + H * et0; ny = -0.5 * arc * er1 + H * et1; const s = ff - 0.5 * u > 0 ? -1 : 1; const l = Math.hypot(nx, ny); nx = s * nx / l; ny = s * ny / l; }
    else if (edge === 2) { nx = 0.5 * arc * er0 + H * et0; ny = 0.5 * arc * er1 + H * et1; const s = ff - (1 - 0.5 * u) > 0 ? -1 : 1; const l = Math.hypot(nx, ny); nx = s * nx / l; ny = s * ny / l; }
    else if (edge === 3) { nx = -er0; ny = -er1; }
    else { nx = er0; ny = er1; }
    const lit = nx * LDIR[0] + ny * LDIR[1];
    if (dE < 0.04) { lvl = 0.12; cell.g = 1; cell.gc = 1; }
    else if (dE < 0.11) { lvl += lit > 0 ? 0.2 + 0.1 * lit : -0.12 + 0.1 * lit; }
    else if (Math.abs(dE - 0.3) < 0.022) { lvl -= 0.09; cell.g = 0.55; cell.gc = 1; }
    else if (dE > 0.33) { lvl += 0.025; cell.g = 0.12 + 0.2 * hash(id, rg.id, 407); cell.gc = 2; }
    // rachaduras finas, manchas de desgaste, riscos
    const cr = Math.abs(vnoise(x * 1.3 + 2, y * 1.3, 408) - 0.5);
    if (cr < 0.011 && dE > 0.12) { lvl -= 0.2; cell.g = Math.max(cell.g, 0.4); cell.gc = 1; }
    if (vnoise(x * 3.1, y * 3.1, 409) > 0.86) lvl -= 0.05;
    if (hash(X, Y, 410) > 0.9975) lvl += 0.18;
    cell.c = ramp(pink ? STP : STN, lvl, X, Y, 0.8);
  }

  const glowPk = [0, hexPk('#8fd0ff'), hexPk('#6aa8ff'), hexPk('#e6f6ff')];
  let GLOW = null;

  /** Lado sul: a espessura da plataforma, vista de baixo. */
  function faceCell(x, y, X, Y) {
    const yc = Math.sqrt(Math.max(0, R_P * R_P - x * x));
    const d = (y - yc) / THICK;                              // 0 junto à borda de cima, 1 na base
    if (d < 0 || d > 1 || Math.abs(x) >= R_P) return 0;
    let lvl = 0.62 - 0.5 * d + 0.12 * (vnoise(x * 1.6, y * 5, 421) - 0.5);
    // estratos e rachaduras verticais
    if (vnoise(x * 4.2 + 3, y * 0.9, 422) < 0.12) lvl -= 0.14;
    if (Math.abs(vnoise(x * 2.1, y * 0.7, 423) - 0.5) < 0.012) lvl += 0.22;
    // fio de luz azul junto à borda
    if (d < 0.07) return ramp(BAND, 0.4 + 0.3 * (1 - d / 0.07), X, Y, 0.8);
    return ramp(FACE, lvl, X, Y, 0.9);
  }

  /* ---------------- entulho flutuante: lascas de placa à deriva ---------------- */
  const DEBRIS = [];
  (() => {
    const R = rng(777);
    const place = (n, rMin, rMax, sMin, sMax, offY) => {
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, rr = rMin + R() * (rMax - rMin);
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.86 + (offY || 0);
        if (Math.abs(x) > 25 || y < -29 || y > 20) continue;
        const sz = sMin + R() * (sMax - sMin);
        const nv = 3 + Math.floor(R() * 3), pts = [];
        const a0 = R() * TAU;
        for (let v = 0; v < nv; v++) {
          const aa = a0 + (v / nv) * TAU + (R() - 0.5) * 0.6, rad = sz * (0.6 + 0.5 * R());
          pts.push([Math.cos(aa) * rad, Math.sin(aa) * rad * 0.62]);
        }
        DEBRIS.push({ x, y, pts, sz, seed: 800 + DEBRIS.length * 13, th: 0.12 + R() * 0.22 });
      }
    };
    place(12, 13.2, 17, 0.35, 0.9);
    place(10, 17, 24, 0.5, 1.5);
    place(4, 24, 27, 1.1, 2.0);
  })();
  function inPoly(px, py, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if (((a[1] > py) !== (b[1] > py)) && (px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0])) c = !c;
    }
    return c;
  }
  function debrisPass(arr) {
    for (const d of DEBRIS) {
      const ext = d.sz * 1.4 + d.th + 0.2;
      const xa = Math.floor((d.x - ext - X0) * CPT), xb = Math.ceil((d.x + ext - X0) * CPT);
      const ya = Math.floor((d.y - ext - Y0) * CPT), yb = Math.ceil((d.y + ext + d.th + 0.3 - Y0) * CPT);
      for (let Y = Math.max(0, ya); Y < Math.min(SH, yb); Y++) for (let X = Math.max(0, xa); X < Math.min(SW, xb); X++) {
        const lx = X0 + (X + 0.5) / CPT - d.x, ly = Y0 + (Y + 0.5) / CPT - d.y;
        const top = inPoly(lx, ly, d.pts);
        let side = false;
        if (!top) side = inPoly(lx, ly - d.th, d.pts);       // a mesma forma, mais baixo: a lateral
        if (!top && !side) continue;
        if (top) {
          const lit = 0.58 + 0.3 * clamp((-lx * 0.5 - ly * 0.9) / Math.max(0.1, d.sz), -1, 1) + 0.12 * (vnoise(lx * 4 + d.seed, ly * 4, 431) - 0.5);
          // faixa fina de luz azul numa das arestas
          let c = ramp(STN, lit, X, Y, 0.8);
          if (!inPoly(lx, ly + 0.07, d.pts)) c = ramp(BAND, 0.4, X, Y, 0.7);
          arr[Y * SW + X] = c;
        } else {
          arr[Y * SW + X] = ramp(FACE, 0.3 + 0.35 * (1 - (ly - Math.min(...d.pts.map(p => p[1]))) / (d.sz + d.th)), X, Y, 0.8);
        }
      }
    }
  }

  /* ---------------- cena inteira ---------------- */
  function scenePix(X, Y, st) {
    const x = X0 + (X + 0.5) / CPT, y = Y0 + (Y + 0.5) / CPT;
    const r = Math.hypot(x, y);
    if (r <= R_P) {
      platCell(x, y, X, Y);
      const gx = X - (GLX - X0) * CPT, gy = Y - (GLX - Y0) * CPT;
      if (gx >= 0 && gy >= 0 && gx < GLW && gy < GLW && cell.g > 0.02) {
        const q = Math.round(cell.g * 15) / 15;
        const c = glowPk[cell.gc] || glowPk[1];
        st.g[gy * GLW + gx] = ((Math.round(q * 255) << 24) | (c & 0xffffff)) >>> 0;
      }
      return cell.c;
    }
    if (y > 0 && r < R_P + THICK + 0.1) {
      const f = faceCell(x, y, X, Y);
      if (f) return f;
    }
    return voidPix(x, y, X, Y);
  }

  let SCENE = null, sceneSt = null;
  function sceneSteps() {
    if (SCENE || sceneSt) return [];
    const st = sceneSt = { a: new Uint32Array(SW * SH), g: new Uint32Array(GLW * GLW) };
    const steps = [], N = 36;
    steps.push(() => nebStep(0, NH));
    for (let s = 0; s < N; s++) {
      steps.push(() => {
        const Ya = Math.floor(SH * s / N), Yb = Math.floor(SH * (s + 1) / N), arr = st.a;
        for (let Y = Ya; Y < Yb; Y++) for (let X = 0; X < SW; X++) arr[Y * SW + X] = scenePix(X, Y, st);
      });
    }
    steps.push(() => debrisPass(st.a));
    steps.push(() => {
      GLOW = toCanvas(st.g, GLW, GLW);
      SCENE = { c: toCanvas(st.a, SW, SH), at: performance.now() };
      sceneSt = null;
    });
    return steps;
  }
  const sceneReady = () => !!SCENE;
  function sceneOf() {
    if (!SCENE) { sceneSt = null; for (const f of sceneSteps()) f(); }
    return SCENE;
  }
  const glowOf = () => GLOW;

  /** Desenha só o pedaço visível de um canvas de células (origem do canvas em ox, oy). */
  function blitClip(ctx, c, ox, oy) {
    const cam = G.Camera;
    const x0 = cam.left() - 8, y0 = cam.top() - 8, x1 = cam.left() + cam.w + 8, y1 = cam.top() + cam.h + 8;
    const sx = clamp(Math.floor((x0 - ox) / PX), 0, c.width), sy = clamp(Math.floor((y0 - oy) / PX), 0, c.height);
    const ex = clamp(Math.ceil((x1 - ox) / PX), 0, c.width), ey = clamp(Math.ceil((y1 - oy) / PX), 0, c.height);
    if (ex <= sx || ey <= sy) return;
    ctx.drawImage(c, sx, sy, ex - sx, ey - sy, ox + sx * PX, oy + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
  }
  /** Fundo do vazio e, por cima, a rasterização (com um fade curto quando pronta). */
  function drawScene(ctx, ax, ay, ts) {
    const cam = G.Camera;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#080419';
    ctx.fillRect(cam.left() - 10, cam.top() - 10, cam.w + 20, cam.h + 20);
    if (SCENE) {
      const ox = Math.round((ax + X0 * ts) / PX) * PX, oy = Math.round((ay + Y0 * ts) / PX) * PX;
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = clamp((performance.now() - SCENE.at) / 600, 0, 1);
      blitClip(ctx, SCENE.c, ox, oy);
    }
    ctx.restore();
  }

  /* ====================== PAISAGENS DAS JANELAS ======================
   * Cada janela tem WC×HC células e mostra uma paisagem com o horizonte na MESMA altura (HZ), para que as quatro
   * possam, no fim, formar um horizonte contínuo. As texturas são calculadas uma vez (r texels por célula) numa área
   * maior que a janela (para dar espaço ao zoom para trás) e amostradas a cada quadro por palkia-fx2.js. */
  const WC = 64, HC = 100, HZ = 56;

  const OC = pal(['#04122e', '#082a55', '#0c4478', '#1565a0', '#2088c0', '#3fb0d4', '#8ae0e8', '#e4fbf8']);
  const OSKY = pal(['#1f4f95', '#3f78b8', '#7aa8d0', '#b8cce0', '#f0d8c0', '#ffe9cf']);
  const SAND = pal(['#a88c52', '#cdb070', '#e7d49a', '#f6ebc2']);
  const PALM = pal(['#16402a', '#255c36', '#3c8040', '#5ca44c']);
  function oceanPix(x, y, X, Y) {
    const sx = 40, sy = 44;                                    // o sol, baixo no horizonte
    if (y < HZ) {
      const k = clamp((HZ - y) / 74, 0, 1);
      let lvl = 0.98 - 0.86 * Math.pow(k, 0.72);
      const c = vnoise(x * 0.05 + 3, y * 0.34, 11) * 0.6 + vnoise(x * 0.12, y * 0.8, 12) * 0.4;
      if (c > 0.58) lvl = Math.min(1, lvl + (c - 0.58) * 0.95);
      const sd = Math.hypot((x - sx) * 0.75, (y - sy));
      lvl += 0.4 * Math.exp(-(sd * sd) / 80);
      if (sd < 3.0) return pack(255, 247, 222, 255);
      if (sd < 3.7) return pack(255, 226, 170, 255);
      return ramp(OSKY, lvl, X, Y, 0.9);
    }
    const t = (y - HZ + 0.5) / 44, wz = 1 / (t + 0.04), wx = (x - 32) * wz * 0.05;
    let lvl = 0.3 + 0.1 * Math.min(t, 1);
    lvl += 0.58 * Math.exp(-t * 5.2);                                  // bruma ao longe
    const n = vnoise(wx * 5 + 3, wz * 2.4, 21), n2 = vnoise(wx * 14, wz * 5.5, 22);
    lvl += 0.2 * (n - 0.5) + 0.12 * (n2 - 0.5);
    const s1 = Math.sin(wz * 5.2 + 3.3 * vnoise(wx * 2.5, wz * 0.9, 23));
    if (s1 > 0.86 && t > 0.06) lvl += 0.3;
    else if (s1 < -0.9) lvl -= 0.08;
    // sombras de nuvens
    if (vnoise(x * 0.035 + 9, y * 0.1, 24) > 0.64) lvl -= 0.12;
    // faixa de brilho do sol
    const w = 1.5 + t * 16;
    if (Math.abs(x - sx) < w && hash(X, Y, 25) > 0.84 - 0.2 * (1 - Math.min(t, 1)) - 0.1 * (1 - Math.abs(x - sx) / w)) return pack(255, 244, 210, 255);
    // ilhas: areia clara, vegetação e rasos turquesa
    for (const I of [[20, 78, 8, 3.1], [53, 62, 3.2, 1.2], [-20, 70, 6, 2.2], [92, 86, 9, 3.2]]) {
      const d = Math.hypot((x - I[0]) / I[2], (y - I[1]) / I[3]);
      if (d < 1.9) {
        if (d < 1) {
          const shore = d > 0.78;
          if (shore) return ramp(SAND, 0.4 + 0.5 * vnoise(x * 1.2, y * 1.2, 26), X, Y, 0.8);
          const v = vnoise(x * 0.9, y * 1.1, 27);
          return ramp(PALM, 0.2 + 0.7 * v - 0.1 * (d), X, Y, 1);
        }
        const sh = 1 - (d - 1) / 0.9;
        if (d < 1.07) return ramp(OC, 0.98, X, Y, 0.5);                  // espuma
        if (sh * (0.6 + 0.4 * n) > 0.28) return ramp(OC, 0.62 + 0.28 * sh, X, Y, 0.9);
      }
    }
    return ramp(OC, lvl, X, Y, 0.85);
  }

  const MS = pal(['#1b2c63', '#2f4a8c', '#5d78b0', '#a2a6c6', '#e6b9b0', '#f8d4b0', '#ffe6c4']);
  const ROCKL = pal(['#4a3a5e', '#6e5470', '#a06c78', '#d49484', '#f2bf9c']);
  const ROCKS = pal(['#1a1a40', '#2a2a5a', '#3d3d78', '#57579a', '#7d7cb8']);
  const SNOWL = pal(['#c8b0cc', '#e8cfd4', '#fde7dc', '#ffffff']);
  const SNOWS = pal(['#7a80b8', '#9ea2d2', '#c0c0e2', '#e0e0f4']);
  const FORS = pal(['#081418', '#10303a', '#1a4a4c', '#2a6a54']);
  const LAKE = pal(['#0e1a40', '#18306c', '#2c4f98', '#5a7cc0', '#c8aac8']);
  const PEAK_X = 34, PEAK_Y = 16;
  const mtnTop = x => {
    const dx = Math.abs(x - PEAK_X);
    return PEAK_Y + 0.82 * Math.pow(dx, 1.06) + 4 * (vnoise(x * 0.22, 1, 41) - 0.5) + 1.6 * (vnoise(x * 0.9, 2, 42) - 0.5);
  };
  function mountainBase(x, y, X, Y) {
    // céu da aurora, com brilho atrás do pico
    const k = clamp((HZ + 6 - y) / 78, 0, 1);
    let lvl = 1 - 0.95 * Math.pow(k, 0.85);
    lvl += 0.28 * Math.exp(-(Math.pow((x - PEAK_X) / 22, 2) + Math.pow((y - 40) / 22, 2)));
    const cl = vnoise(x * 0.05 + 5, y * 0.4, 51);
    if (y > 20 && y < 50 && cl > 0.64) lvl += (cl - 0.64) * 0.9;
    let c = ramp(MS, lvl, X, Y, 0.9);
    // serra distante, mais clara e azulada
    const far = 46 + 8 * vnoise(x * 0.09 + 5, 3, 43) + 3 * vnoise(x * 0.4, 4, 44) - 0.04 * Math.abs(x - 10);
    if (y > far && y < HZ + 6) c = ramp(MS, 0.3 + 0.12 * vnoise(x * 0.4, y * 0.5, 45) + 0.14 * clamp((y - far) / 8, 0, 1), X, Y, 0.8);
    // montanha principal
    const top = mtnTop(x);
    if (y >= top && y < HZ + 7) {
      const left = x < PEAK_X + 1.5 * Math.sin(y * 0.2);
      const stri = vnoise(x * 0.35, y * 0.13, 46), rid = vnoise(x * 1.3 + y * 0.35, y * 0.2, 47);
      const snowLine = 33 + 0.32 * Math.abs(x - PEAK_X) + 6 * (vnoise(x * 0.32, y * 0.1, 48) - 0.5) * 2;
      if (y < snowLine) {
        let sl = 0.35 + 0.5 * (left ? 1 : 0.15) + 0.2 * (stri - 0.5);
        if (rid < 0.3) sl -= 0.28;
        return ramp(left ? SNOWL : SNOWS, left ? sl : sl + 0.25, X, Y, 0.9);
      }
      let rl = left ? 0.45 + 0.3 * (1 - clamp((y - 30) / 30, 0, 1)) : 0.35;
      rl += 0.26 * (stri - 0.5) - (rid < 0.28 ? 0.24 : 0) - 0.1 * clamp((y - 52) / 8, 0, 1);
      return ramp(left ? ROCKL : ROCKS, rl, X, Y, 0.9);
    }
    // colinas escuras na frente da base
    const hill = HZ - 2 + 4 * vnoise(x * 0.12 + 2, 7, 49) + 2 * vnoise(x * 0.5, 8, 50);
    if (y >= hill) {
      const t = clamp((y - hill) / 14, 0, 1);
      const f = vnoise(x * 1.1, y * 0.7, 52);
      // pinheiros: triângulos de píxeis alinhados em colunas
      const col = Math.floor(x / 2.6), px = x - (col + 0.5) * 2.6, top2 = hill + 2 + 5 * hash(col, 1, 53);
      const pine = y > top2 && Math.abs(px) < 0.15 + (y - top2) * 0.28 && y < top2 + 7;
      return ramp(FORS, 0.16 + 0.34 * f + 0.3 * t + (pine ? 0.18 : 0) - 0.2 * clamp((y - 70) / 8, 0, 1), X, Y, 1);
    }
    return c;
  }
  const LAKE_Y = 73;
  function mountainPix(x, y, X, Y) {
    if (y < LAKE_Y) return mountainBase(x, y, X, Y);
    // lago-espelho: reflexo da paisagem, mais escuro, com ondulação
    const yr = clamp(2 * LAKE_Y - y, 20, LAKE_Y - 1), xr = x + 1.6 * Math.sin(y * 1.4 + 3 * vnoise(x * 0.3, y * 0.2, 54)) * (0.4 + (y - LAKE_Y) / 28);
    const base = mountainBase(xr, yr, X, Y);
    const kk = clamp((y - LAKE_Y) / 26, 0, 1);
    let c = mixPk(base, hexPk('#162a60'), 0.38 + 0.5 * kk);
    if ((y | 0) % 3 === 0 && vnoise(x * 0.7, y * 0.5, 55) > 0.5) c = mixPk(c, hexPk('#c8d4f0'), 0.22);
    if (y > 92) {                                           // juncos escuros na margem
      const reed = vnoise(x * 1.9, 5, 56);
      if (y > 95 + 4 * reed) return ramp(FORS, 0.1 + 0.2 * reed, X, Y, 0.6);
    }
    if (y < LAKE_Y + 1) return pack(210, 190, 220, 255);
    return c;
  }

  const NS = pal(['#04051a', '#0a0c32', '#141052', '#241a78', '#3c2a92', '#6a3a9e', '#a04aa8', '#d878b8']);
  function skyBase(x, y, X, Y, cx, cy) {
    const k = clamp((HZ - y) / HZ, 0, 1);
    let lvl = 0.05 + 0.62 * Math.pow(1 - k, 2.3);
    // via láctea
    const d = Math.abs(y - (50 - 0.85 * x)) / 1.31;
    const band = Math.exp(-(d * d) / (2 * 8.5 * 8.5)) * (0.35 + 0.65 * fbm(x * 0.12 + 3, y * 0.14, 61));
    lvl += 0.36 * band;
    if (fbm(x * 0.32, y * 0.34, 62) > 0.66 && band > 0.15) lvl -= 0.16;
    // lua em quarto crescente
    const md = Math.hypot(x - 15, y - 16);
    lvl += 0.22 * Math.exp(-(md * md) / 60);
    const inA = md < 6.4, inB = Math.hypot(x - 18.4, y - 14.4) < 5.9;
    if (inA && !inB) return md > 5.4 || x < 11.5 ? hexPk('#fff0c8') : hexPk('#fffbe8');
    let c = ramp(NS, lvl, X, Y, 0.9);
    // estrelas (por célula; alfa 254 marca as que cintilam)
    const gx = Math.floor(x), gy = Math.floor(y), p = hash(gx, gy, 63);
    const thr = 0.972 - 0.03 * band;
    if (p > thr && y < HZ - 1) {
      const b = (p - thr) / (1 - thr);
      c = ramp(STAR, 0.1 + b * 0.8, X, Y, 0.1);
      if (b > 0.55) c = (c & 0x00ffffff) | (254 << 24);
    } else {
      // pontas das estrelas grandes
      const L = hash(gx - 1, gy, 63) > 0.9993, R2 = hash(gx + 1, gy, 63) > 0.9993, U = hash(gx, gy - 1, 63) > 0.9993, D2 = hash(gx, gy + 1, 63) > 0.9993;
      if (L || R2 || U || D2) c = hexPk('#aebaff');
    }
    return c;
  }
  function skyPix(x, y, X, Y) {
    if (y < HZ - 1) return skyBase(x, y, X, Y);
    if (y < HZ + 1) return y < HZ ? hexPk('#d6ecff') : hexPk('#7ab4f0');
    // espelho: o céu refletido, mais escuro, com riscos de ondulação
    const yr = 2 * HZ - y, xr = x + 1.2 * Math.sin(y * 1.2 + 4 * vnoise(x * 0.3, y * 0.25, 64));
    let c = mixPk(skyBase(xr, clamp(yr, 0, HZ - 2), X, Y), hexPk('#060820'), 0.46 + 0.4 * clamp((y - HZ) / 44, 0, 1));
    c = (c & 0x00ffffff) | (255 << 24);
    if (y % 4 === 0 && vnoise(x * 0.5, y * 0.4, 65) > 0.55) c = mixPk(c, hexPk('#6a8ad8'), 0.24);
    return c;
  }

  const PSKY = pal(['#2a7ad0', '#4a9ae4', '#78bcf0', '#a8d8f6', '#d4eefc', '#f6fcff']);
  const GRASS = pal(['#2a5a22', '#3a7a2c', '#58a03a', '#86c050', '#b4d86a', '#dcea8c']);
  const GOLD = pal(['#7a5a1e', '#a88428', '#d0aa3a', '#e8c85a']);
  const HILL = pal(['#3a5a8a', '#4c74a0', '#6a94b8', '#94b8d0']);
  const DIRT = pal(['#8a6a3c', '#b08a52', '#d0aa6c', '#e6c88c']);
  function plainPix(x, y, X, Y) {
    if (y < HZ) {
      const k = clamp((HZ - y) / 70, 0, 1);
      let lvl = 1 - 0.9 * Math.pow(k, 0.8);
      let c = ramp(PSKY, lvl, X, Y, 0.9);
      // colinas distantes
      const h1 = 49 + 5 * vnoise(x * 0.06 + 2, 3, 71) + 2 * vnoise(x * 0.3, 4, 72);
      const h2 = 53 + 3 * vnoise(x * 0.1 + 8, 5, 73);
      if (y > h2) return ramp(GRASS, 0.18 + 0.25 * vnoise(x * 0.8, y * 0.8, 74), X, Y, 1);
      if (y > h1) return ramp(HILL, 0.25 + 0.2 * clamp((y - h1) / 6, 0, 1) + 0.15 * vnoise(x * 0.5, y * 0.6, 75), X, Y, 0.9);
      // cúmulos: topo claro, base com sombra azulada
      const cn = fbm(x * 0.07 + 1, y * 0.17, 76), cb = fbm(x * 0.07 + 1, (y + 2.2) * 0.17, 76);
      if (cn > 0.585 && y < 46) return cb > 0.585 ? ramp(PSKY, 0.98, X, Y, 0.5) : ramp(PSKY, 0.78, X, Y, 0.5);
      return c;
    }
    const t = (y - HZ + 0.5) / 44, wz = 1 / (t + 0.05), wx = (x - 32) * wz * 0.05;
    // faixas de plantação em perspectiva
    const row = Math.floor(wz * 0.55 + 0.5 * vnoise(wx * 0.4, 1, 77));
    const rh = hash(row, 3, 78);
    let lvl = 0.35 + 0.3 * rh + 0.18 * (vnoise(wx * 6, wz * 3.4, 79) - 0.5) + 0.2 * clamp(t, 0, 1);
    let c = rh > 0.7 ? ramp(GOLD, lvl, X, Y, 1) : ramp(GRASS, lvl, X, Y, 1);
    // névoa suave no horizonte
    c = mixPk(c, hexPk('#cfe6ee'), 0.5 * Math.exp(-t * 7));
    // caminho de terra sinuoso
    const px = 32 + 16 * Math.sin(wz * 0.32 + 1.1) * (0.2 + t), pw = 1.2 + t * 9;
    if (Math.abs(x - px) < pw) c = ramp(DIRT, 0.3 + 0.5 * vnoise(x * 1.2, y * 0.8, 80), X, Y, 0.9);
    // árvore solitária, com sombra
    const tx = 12, ty = 80;
    if (Math.abs(x - tx - 5) < 9 && Math.abs(y - ty - 4) < 2.3 && Math.hypot((x - tx - 5) / 9, (y - ty - 4) / 2.3) < 1) c = mixPk(c, hexPk('#17361a'), 0.5);
    if (x > tx - 0.8 && x < tx + 0.8 && y > ty - 4 && y < ty + 3) return hexPk('#4a2e1c');
    const cd = Math.hypot((x - tx) / 7.2, (y - ty + 9) / 6.4);
    if (cd < 1) return ramp(GRASS, 0.12 + 0.5 * (1 - cd) + 0.35 * (vnoise(x * 1.4, y * 1.4, 81) - 0.5) + 0.2 * clamp(-(x - tx + y - ty + 9) / 12, -0.3, 0.5), X, Y, 1);
    // flores
    const fl = hash(Math.floor(x), Math.floor(y), 82);
    if (fl > 0.985 - 0.03 * t) { const q = hash(Math.floor(x), Math.floor(y), 83); return q < 0.34 ? hexPk('#ff5a6a') : q < 0.67 ? hexPk('#fff4f0') : hexPk('#ffe45a'); }
    return c;
  }

  /** Paisagens: área da textura (em células da janela), texels por célula e a função de cor. */
  const LAND = {
    ocean: { x0: -52, x1: 116, y0: -66, y1: 168, r: 2, fn: oceanPix },
    mountain: { x0: 0, x1: WC, y0: 0, y1: HC, r: 4, fn: mountainPix },
    sky: { x0: 0, x1: WC, y0: 0, y1: HC, r: 3, fn: skyPix },
    plain: { x0: 0, x1: WC, y0: 0, y1: HC, r: 4, fn: plainPix }
  };
  const LAND_KEYS = ['ocean', 'mountain', 'sky', 'plain'];
  const TEX = {};
  function landSteps() {
    const steps = [];
    for (const key of LAND_KEYS) {
      const L = LAND[key];
      if (TEX[key]) continue;
      const w = Math.round((L.x1 - L.x0) * L.r), h = Math.round((L.y1 - L.y0) * L.r);
      const t = TEX[key] = { key, w, h, x0: L.x0, y0: L.y0, r: L.r, a: new Uint32Array(w * h), ready: false };
      const N = Math.max(3, Math.ceil(w * h / 36000));
      for (let s = 0; s < N; s++) {
        steps.push(() => {
          const Ya = Math.floor(h * s / N), Yb = Math.floor(h * (s + 1) / N);
          for (let Y = Ya; Y < Yb; Y++) for (let X = 0; X < w; X++) t.a[Y * w + X] = L.fn(L.x0 + (X + 0.5) / L.r, L.y0 + (Y + 0.5) / L.r, X, Y);
          if (s === N - 1) t.ready = true;
        });
      }
    }
    return steps;
  }
  function texOf(key) {
    const t = TEX[key];
    if (t && t.ready) return t;
    if (!t) for (const f of landSteps()) f();
    else { const L = LAND[key]; for (let Y = 0; Y < t.h; Y++) for (let X = 0; X < t.w; X++) t.a[Y * t.w + X] = L.fn(L.x0 + (X + 0.5) / L.r, L.y0 + (Y + 0.5) / L.r, X, Y); t.ready = true; }
    return TEX[key] && TEX[key].ready ? TEX[key] : null;
  }
  const landReady = () => LAND_KEYS.every(k => TEX[k] && TEX[k].ready);

  return {
    CPT, R_ARENA, R_C, R_1, R_2, B0, B1, R_P, THICK, X0, Y0, GLW, GLX, RINGS, WC, HC, HZ, LAND_KEYS, TAU, PX,
    sceneSteps, sceneReady, sceneOf, drawScene, glowOf, landSteps, texOf, landReady, blitClip, platCell,
    Batch, clamp, lerp, smooth, bump, hash, rng, vnoise, fbm, frac, mk, hexRGB, hexPk, pack, sn, bay, mixPk, toCanvas, pal, ramp
  };
})();
