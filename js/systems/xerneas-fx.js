/* ============ xerneas-fx.js — cenário em pixel art do Xerneas na fenda ============
 * "O Ciclo da Vida". Anfiteatro das Estações: clareira circular cercada de árvores altas, dividida em quatro
 * quartos (inverno NO, primavera NE, verão SE, outono SO). Cada quarto existe em DOIS estados rasterizados uma
 * vez: "morto" (frio, escuro, sem cor: geada, botões fechados, palha seca, folhas cinzentas) e "vivo" (degelo
 * com brotos, flores, capim dourado, folhas vermelhas). A cinemática revela o vivo por um setor que gira
 * (`drawFloorBase`, `sweep`), e a floresta ao redor troca de estado quando a onda de vida chega à borda.
 * Também aqui: o arco natural de dois troncos (norte), os quatro tocos de cobertura e o céu.
 * Tudo em células de G.Sprites.PX píxeis; as peças pesadas rasterizam em passos (`floorSteps`/`bgSteps`).
 * Efeitos dinâmicos (brotos, flores, folhas, chifres, ondas) ficam em xerneas-fx2.js.
 */
G.XerneasFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2, HP = Math.PI / 2;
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
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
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
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(255,230,170,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,190,120,0.25)');
    g.addColorStop(1, 'rgba(255,160,100,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function inPoly(px, py, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  /* ---------------- geometria (tiles a partir do centro; y para baixo) ---------------- */
  const CPT = 16;                       // células por tile
  const R_ARENA = 11;                   // raio jogável
  const R_FLOOR = 12.6;                 // chão rasterizado
  const ARCH = { x: 0, y: -8.3, half: 3.2 };             // pés dos dois troncos do arco
  const STUMPS = [[-7, -5], [5, -5], [-7, 4], [5, 4]];   // tocos 2×2 de cobertura (canto NO)
  const HORIZON = -18.5;                // linha do horizonte (céu acima)
  const BG_X0 = -27, BG_Y0 = -25, BGW = 54 * CPT, BGH = 42 * CPT;

  /** Cores dos sete chifres, da ponta esquerda à direita. */
  const RAINBOW = ['#ff4a5e', '#ff9a3a', '#ffe24a', '#5ee27c', '#4fd8ff', '#5a7cff', '#c46cff'];
  /** Luz de cada estação: gelo, flor, ouro, brasa. */
  const SEASON_LIGHT = ['#8fd4ff', '#ff9ad2', '#ffd560', '#ff7a3c'];

  /** Ângulo desde o OESTE, no sentido horário (0..2π): 0 = início do inverno, π/2 = norte. */
  function sweepAng(x, y) {
    let a = Math.atan2(x, -y) + HP;
    if (a < 0) a += TAU; else if (a >= TAU) a -= TAU;
    return a;
  }
  /** Estação do ponto: 0 inverno (NO), 1 primavera (NE), 2 verão (SE), 3 outono (SO), com borda orgânica. */
  function seasonAt(x, y, X, Y) {
    const s = sweepAng(x, y) + (vnoise(x * 0.09 + 3, y * 0.09 + 5, 21) - 0.5) * 0.5;
    const f = (((s / HP) % 4) + 4) % 4;
    let idx = Math.floor(f);
    const fr = f - idx;
    if (fr < 0.06 && bay(X, Y) < (0.06 - fr) / 0.12) idx = (idx + 3) % 4;
    else if (fr > 0.94 && bay(X, Y) < (fr - 0.94) / 0.12) idx = (idx + 1) % 4;
    return idx;
  }
  const seasonOfAngle = s => Math.floor((s / HP) % 4 + 4) % 4;

  /* ---------------- paletas ---------------- */
  const SG = [
    [pal(['#161e2c', '#1d2738', '#263248', '#324260']), pal(['#2b2926', '#35312b', '#423c32', '#524a3c'])],
    [pal(['#12212a', '#182b34', '#1f373e', '#294446']), pal(['#23602f', '#2d7a3b', '#3a9646', '#4fb554', '#7ad06a'])],
    [pal(['#25282b', '#2f3331', '#3a3d38', '#494a40']), pal(['#8a6118', '#a47820', '#c0922c', '#d8ae42', '#eccb60'])],
    [pal(['#221c24', '#2c2429', '#382d30', '#463836']), pal(['#5a2217', '#74291a', '#8c3419', '#a64a1c', '#bb6422'])]
  ];
  const FG = [pal(['#0a1410', '#0e1c16', '#13251d', '#193026']), pal(['#10261a', '#17331f', '#1f4226', '#2a5430'])];
  const FROST = pal(['#5a7694', '#86a6c2', '#b6d2e4', '#e2f2fb']);
  const WATER = pal(['#3e6a9a', '#5c8cba', '#86b4dc', '#bcdcf2']);

  /* ---------------- piso ---------------- */
  function forestGround(L, x, y, X, Y) {
    const p = FG[L];
    const v = vnoise(X * 0.05, Y * 0.05, 41) * 0.6 + vnoise(X * 0.31, Y * 0.31, 42) * 0.3 + (hash(X, Y, 43) - 0.5) * 0.12;
    return p[clamp(Math.floor(v * p.length * 1.1), 0, p.length - 1)];
  }
  function seasonGround(si, L, x, y, X, Y) {
    const p = SG[si][L], n = p.length;
    const v = vnoise(X * 0.05, Y * 0.05, 3 + si) * 0.62 + vnoise(X * 0.3, Y * 0.3, 5 + si) * 0.34 + (hash(X, Y, 7 + si) - 0.5) * 0.14;
    let c = p[clamp(Math.floor(v * n * 1.05), 0, n - 1)];
    if (si === 0) {
      if (!L) {
        // geada: manchas com veios de cristal e salpicos
        const m = vnoise(X * 0.035 + 9, Y * 0.035, 6);
        if (m > 0.36) {
          const rv = Math.abs(vnoise(X * 0.085, Y * 0.085, 4) - 0.5);
          if (rv < 0.03) return FROST[3];
          const k = (m - 0.36) / 0.3;
          if (bay(X, Y) < 0.18 + k * 0.7) return FROST[clamp(Math.floor(vnoise(X * 0.3, Y * 0.3, 8) * 3), 0, 2)];
        }
      } else {
        // degelo: poças que refletem o céu
        const pd = vnoise(X * 0.045 + 4, Y * 0.045 + 2, 8);
        if (pd > 0.69) {
          const hi = vnoise(X * 0.22, Y * 0.5, 9);
          return WATER[clamp(Math.floor(hi * 3.2 + (pd - 0.69) * 3), 0, 3)];
        }
        if (pd > 0.65) return p[0];
        if (hash(X, Y, 12) < 0.02) return hexPk('#4d7a3c');
      }
    } else if (si === 2 && !L) {
      if (hash(X, Y, 14) < 0.06 && vnoise(X * 0.07, Y * 0.07, 15) > 0.45) c = hexPk('#6a6648');
    }
    return c;
  }
  function floorPix(L, x, y, X, Y) {
    const r = Math.hypot(x, y);
    if (r > R_FLOOR - 0.04) return 0;
    const rim = 10.9 + vnoise(x * 0.8, y * 0.8, 31) * 0.9 + vnoise(x * 3.1, y * 3.1, 32) * 0.35;
    if (r > rim) {
      if (r > rim + 0.45 && bay(X, Y) < (r - rim - 0.45) / 0.95) return 0;
      return forestGround(L, x, y, X, Y);
    }
    return seasonGround(seasonAt(x, y, X, Y), L, x, y, X, Y);
  }

  const put = (st, arr, X, Y, c) => {
    if (X < 0 || Y < 0 || X >= st.GW || Y >= st.GW) return;
    const i = Y * st.GW + X;
    if (arr[i]) arr[i] = c;
  };

  /** Lâminas de capim, folhas caídas, cristais de geada e samambaias. */
  function stampsPass(st, L) {
    const arr = st.a[L], R = rng(L * 131 + 7), C = st.C, GW = st.GW;
    const at = (x, y) => [Math.floor(x * CPT + C), Math.floor(y * CPT + C)];
    const spec = [
      // [inverno, primavera, verão, outono] → [dens, len0, len1, paleta]
      [null, { d: 0.9, l: [2, 4], p: pal(['#1e3a3c', '#2b4a48', '#365a52']) }, { d: 0.55, l: [2, 4], p: pal(['#5a5845', '#7a7452', '#9a9262']) }, null],
      [null, { d: 1, l: [2, 4], p: pal(['#3b9747', '#7dd16a', '#b8f08c']) }, { d: 1, l: [3, 6], p: pal(['#c0922c', '#eccb60', '#fff0a0']) }, null]
    ][L];
    for (let i = 0; i < 5200; i++) {
      const x = (R() * 2 - 1) * 11.2, y = (R() * 2 - 1) * 11.2;
      if (Math.hypot(x, y) > 11.0) continue;
      const [X, Y] = at(x, y);
      const si = seasonAt(x, y, X, Y), sp = spec[si];
      if (!sp || R() > sp.d) continue;
      const len = sp.l[0] + Math.floor(R() * (sp.l[1] - sp.l[0] + 1)), lean = R() < 0.5 ? -1 : 1;
      for (let k = 0; k < len; k++) {
        const c = k === len - 1 ? sp.p[2] : k === 0 ? sp.p[0] : sp.p[1];
        put(st, arr, X + (k >= len - 2 && R() < 0.6 ? lean : 0), Y - k, c);
      }
    }
    // folhas caídas: mortas e cinzentas por toda parte; vivas e vermelhas só no outono
    const LC = L ? pal(['#b5381a', '#d8601c', '#e8982a', '#f0c040', '#8a2a14', '#c94a1c']) : pal(['#4a3a30', '#5a463a', '#3d3430', '#6a5440', '#52483c']);
    for (let i = 0; i < (L ? 1500 : 1100); i++) {
      const x = (R() * 2 - 1) * 11.2, y = (R() * 2 - 1) * 11.2;
      if (Math.hypot(x, y) > 11.0) continue;
      const [X, Y] = at(x, y);
      const si = seasonAt(x, y, X, Y);
      if (L ? si !== 3 : (si === 3 ? false : R() > 0.45)) continue;
      const c = LC[Math.floor(R() * LC.length)], sh = Math.floor(R() * 4);
      const cells = sh === 0 ? [[0, 0], [1, 0], [2, 0], [1, 1]] : sh === 1 ? [[0, 0], [0, 1], [0, 2], [1, 1]] : sh === 2 ? [[0, 0], [1, 1], [2, 1], [1, 0]] : [[1, 0], [0, 1], [1, 1], [1, 2]];
      for (const [dx, dy] of cells) put(st, arr, X + dx, Y + dy, c);
      if (L) put(st, arr, X + 1, Y, LC[3]);
    }
    // geada: estrelas de cristal (só no morto, inverno)
    if (!L) {
      for (let i = 0; i < 520; i++) {
        const x = (R() * 2 - 1) * 11, y = (R() * 2 - 1) * 11;
        const [X, Y] = at(x, y);
        if (Math.hypot(x, y) > 10.9 || seasonAt(x, y, X, Y) !== 0) continue;
        const ln = 2 + Math.floor(R() * 2), c1 = FROST[3], c2 = FROST[2];
        put(st, arr, X, Y, c1);
        for (let k = 1; k <= ln; k++) {
          const c = k === ln ? c2 : c1;
          put(st, arr, X + k, Y, c); put(st, arr, X - k, Y, c); put(st, arr, X, Y + k, c); put(st, arr, X, Y - k, c);
        }
        if (R() < 0.5) { put(st, arr, X + 1, Y + 1, c2); put(st, arr, X - 1, Y - 1, c2); put(st, arr, X + 1, Y - 1, c2); put(st, arr, X - 1, Y + 1, c2); }
      }
    }
    // samambaias na borda da clareira
    const FERN = L ? pal(['#1f4a2a', '#2f6a3a', '#52a050']) : pal(['#10241c', '#173226', '#20443a']);
    for (let i = 0; i < 180; i++) {
      const a = R() * TAU, r = 10.2 + R() * 2.0;
      const [X, Y] = at(Math.cos(a) * r, Math.sin(a) * r);
      const n = 3 + Math.floor(R() * 3);
      for (let d = -1; d <= 1; d++) {
        for (let k = 0; k < n; k++) {
          const c = k > n - 2 ? FERN[2] : k > 1 ? FERN[1] : FERN[0];
          put(st, arr, X + d * Math.floor(k * 0.7), Y - k - (d ? 0 : 1), c);
        }
      }
    }
    void GW;
  }

  /* ---------------- lajes de pedra natural ---------------- */
  let SLABS = null;
  function slabs() {
    if (SLABS) return SLABS;
    const R = rng(777), out = [];
    let guard = 0;
    while (out.length < 20 && guard++ < 600) {
      const a = R() * TAU, r = Math.sqrt(R()) * 10.0;
      const x = Math.cos(a) * r, y = Math.sin(a) * r, rad = 0.55 + R() * 0.8;
      if (out.some(o => Math.hypot(o.x - x, o.y - y) < o.r + rad + 0.5)) continue;
      if (STUMPS.some(([sx, sy]) => Math.hypot(sx + 1 - x, sy + 1 - y) < rad + 2.0)) continue;
      if (Math.hypot(x, y) < 1.4 + rad) continue;
      if (Math.abs(x) < 3.6 + rad && y < -5.5) continue;                 // caminho do arco
      const n = 6 + Math.floor(R() * 3), pts = [];
      for (let i = 0; i < n; i++) {
        const aa = (i / n) * TAU + R() * 0.3, rr = rad * (0.78 + R() * 0.4);
        pts.push([Math.cos(aa) * rr * CPT, Math.sin(aa) * rr * 0.62 * CPT]);
      }
      out.push({ x, y, r: rad, pts, seed: Math.floor(R() * 1e6) });
    }
    SLABS = out;
    return out;
  }
  const SL_P = [pal(['#141a26', '#1d2433', '#283044', '#374259', '#4a5876']), pal(['#2e2c28', '#423e37', '#5a554b', '#746d60', '#8f8776'])];
  const MOSS = pal(['#2f6a35', '#4f8a45', '#7ab85a']);
  function stonesPass(st) {
    for (let L = 0; L < 2; L++) {
      const arr = st.a[L], p = SL_P[L];
      for (const sl of slabs()) {
        const cx = Math.round(sl.x * CPT + st.C), cy = Math.round(sl.y * CPT + st.C);
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const q of sl.pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
        const W = Math.ceil(x1 - x0) + 6, H = Math.ceil(y1 - y0) + 10, ox = Math.floor(x0) - 2, oy = Math.floor(y0) - 3;
        const top = new Uint8Array(W * H), side = new Uint8Array(W * H);
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const px = i + ox + 0.5, py = j + oy + 0.5;
          if (inPoly(px, py, sl.pts)) top[j * W + i] = 1;
          else if (inPoly(px, py - 3, sl.pts)) side[j * W + i] = 1;
        }
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const k = j * W + i;
          const X = cx + i + ox, Y = cy + j + oy;
          if (side[k]) { put(st, arr, X, Y, p[0]); continue; }
          if (!top[k]) continue;
          const edge = !top[k - 1] || !top[k + 1] || !top[k - W] || !top[k + W];
          const lx = (i + ox) / Math.max(1, x1), ly = (j + oy) / Math.max(1, y1);
          const v = 0.5 - 0.22 * lx - 0.3 * ly + (vnoise(X * 0.35, Y * 0.35, sl.seed) - 0.5) * 0.7 + (hash(X, Y, sl.seed) - 0.5) * 0.18;
          let idx = clamp(Math.floor(v * 5.2), 1, 4);
          if (edge) idx = !top[k - W] || !top[k - 1] ? 4 : 1;
          let c = p[idx];
          if (L && !edge && vnoise(X * 0.2, Y * 0.2, sl.seed + 3) > 0.62 && seasonAt(sl.x, sl.y, X, Y) !== 0) c = MOSS[hash(X, Y, 5) < 0.3 ? 2 : 1];
          put(st, arr, X, Y, c);
        }
      }
    }
  }

  let FLOOR = null, floorSt = null;
  function floorSteps() {
    if (FLOOR || floorSt) return [];
    const GW = Math.ceil(R_FLOOR * CPT) * 2 + 8, C = GW / 2;
    const st = floorSt = { GW, C, a: [new Uint32Array(GW * GW), new Uint32Array(GW * GW)] };
    const steps = [];
    for (let L = 0; L < 2; L++) {
      for (let s = 0; s < 4; s++) {
        steps.push(() => {
          const Y0 = Math.floor(GW * s / 4), Y1 = Math.floor(GW * (s + 1) / 4), arr = st.a[L];
          for (let Y = Y0; Y < Y1; Y++) for (let X = 0; X < GW; X++) arr[Y * GW + X] = floorPix(L, (X - C + 0.5) / CPT, (Y - C + 0.5) / CPT, X, Y);
        });
      }
    }
    steps.push(() => { stampsPass(st, 0); stampsPass(st, 1); });
    steps.push(() => stonesPass(st));
    steps.push(() => { FLOOR = { GW, C, dead: toCanvas(st.a[0], GW, GW), alive: toCanvas(st.a[1], GW, GW) }; floorSt = null; });
    return steps;
  }
  function floorOf() {
    if (!FLOOR) { floorSt = null; for (const f of floorSteps()) f(); }
    return FLOOR;
  }

  /** Desenha só o pedaço visível de um canvas de células (origem do canvas em ox, oy). */
  function blitClip(ctx, c, ox, oy) {
    const cam = G.Camera;
    const x0 = cam.left() - 8, y0 = cam.top() - 8, x1 = cam.left() + cam.w + 8, y1 = cam.top() + cam.h + 8;
    const sx = clamp(Math.floor((x0 - ox) / PX), 0, c.width), sy = clamp(Math.floor((y0 - oy) / PX), 0, c.height);
    const ex = clamp(Math.ceil((x1 - ox) / PX), 0, c.width), ey = clamp(Math.ceil((y1 - oy) / PX), 0, c.height);
    if (ex <= sx || ey <= sy) return;
    ctx.drawImage(c, sx, sy, ex - sx, ey - sy, ox + sx * PX, oy + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
  }

  /** Piso morto; por cima o vivo, recortado num setor que gira (sweep = ângulo revelado, em rad desde o oeste). */
  function drawFloorBase(ctx, ax, ay, sweep, ts) {
    const F = floorOf();
    const ox = Math.round((ax - F.C * PX) / PX) * PX, oy = Math.round((ay - F.C * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blitClip(ctx, F.dead, ox, oy);
    if (sweep > 0.002) {
      ctx.beginPath();
      if (sweep >= TAU - 0.002) ctx.arc(ax, ay, R_FLOOR * ts + 8, 0, TAU);
      else { ctx.moveTo(ax, ay); ctx.arc(ax, ay, R_FLOOR * ts + 8, Math.PI, Math.PI + sweep); ctx.closePath(); }
      ctx.clip();
      blitClip(ctx, F.alive, ox, oy);
    }
    ctx.restore();
  }

  /* ---------------- floresta ao redor ---------------- */
  let TREES = null;
  function trees() {
    if (TREES) return TREES;
    const R = rng(2024), out = [];
    let guard = 0;
    while (out.length < 36 && guard++ < 6000) {
      const bx = (R() * 2 - 1) * 25.5, by = HORIZON + 0.8 + R() * (9.5 - (HORIZON + 0.8));
      const cr = 2.5 + R() * 1.9, trunkH = 1.3 + R() * 1.8;
      const ccy = by - trunkH - cr * 0.7, top = ccy - cr;
      if (top < BG_Y0 + 0.5) continue;
      if (Math.abs(bx) < 5.0 && by < ARCH.y + 0.8) continue;               // corredor do arco
      if (Math.hypot(bx, by) < 12.9) continue;
      if (Math.hypot(bx, ccy) - cr * 1.12 < 11.3) continue;                 // a copa não invade a clareira
      if (out.some(o => Math.hypot(o.bx - bx, (o.by - by) * 1.3) < (o.cr + cr) * 0.62)) continue;
      const lobes = [];
      const nl = 6 + Math.floor(R() * 3);
      for (let i = 0; i < nl; i++) {
        const a = (i / nl) * TAU + R() * 0.5, d = cr * (0.25 + R() * 0.5);
        lobes.push([Math.cos(a) * d, Math.sin(a) * d * 0.8 - cr * 0.1, cr * (0.5 + R() * 0.3)]);
      }
      lobes.push([0, -cr * 0.35, cr * 0.72]);
      out.push({ bx, by, cr, ccy, trunkH, tw: 0.8 + R() * 0.7, lobes, seed: Math.floor(R() * 1e6), season: seasonOfAngle(sweepAng(bx, by)) });
    }
    out.sort((a, b) => a.by - b.by);
    TREES = out;
    return out;
  }
  const CROWN = [
    [null, pal(['#0e1a1e', '#142428', '#1a2f33', '#223b3e', '#2c4a4a']), pal(['#0f1a18', '#16241f', '#1d2f27', '#273c32', '#32493d']), pal(['#1a1518', '#241b1d', '#2f2326', '#3b2c2e', '#4a3836'])],
    [null, pal(['#2a6a38', '#358146', '#429c52', '#5db866', '#8fd68a']), pal(['#14502a', '#1c6a34', '#26883f', '#3aa84c', '#6fcf6a']), pal(['#7a1e12', '#9c2c14', '#c2461a', '#e07a22', '#f2b43a'])]
  ];
  const BARK = [pal(['#0f0c12', '#171219', '#201a22', '#2b232c']), pal(['#241810', '#33221a', '#45301f', '#5a4128'])];

  const wput = (arr, W, H, X, Y, c) => { if (X >= 0 && Y >= 0 && X < W && Y < H) arr[Y * W + X] = c; };
  function paintTrunk(arr, tr, L, ccxC, byC, topC) {
    const bk = BARK[L], wC = tr.tw * CPT;
    for (let Y = topC; Y <= byC; Y++) {
      const t = (byC - Y) / Math.max(1, byC - topC);
      const half = wC * 0.5 * (1 + 0.55 * Math.pow(1 - t, 3)) * (1 - 0.18 * t);
      const cx = ccxC + Math.sin(t * 2.6 + tr.seed) * 3;
      for (let X = Math.floor(cx - half); X <= Math.ceil(cx + half); X++) {
        const u = (X - cx) / half;
        if (Math.abs(u) > 1) continue;
        const n = vnoise(X * 0.55, Y * 0.06, tr.seed);
        let idx = u < -0.45 ? 3 : u < 0.05 ? 2 : u < 0.55 ? 1 : 0;
        if (n > 0.68) idx = Math.min(3, idx + 1); else if (n < 0.28) idx = Math.max(0, idx - 1);
        if (Math.abs(u) > 0.9) idx = 0;
        let c = bk[idx];
        if (L && tr.season !== 0 && t < 0.45 && vnoise(X * 0.2, Y * 0.2, tr.seed + 9) > 0.6 && u < 0.3) c = MOSS[idx > 1 ? 1 : 0];
        wput(arr, BGW, BGH, X, Y, c);
      }
    }
    // raízes
    for (let s = -1; s <= 1; s += 2) {
      for (let k = 0; k < 14; k++) {
        const X = Math.round(ccxC + s * (wC * 0.5 + k * 0.9)), Y = byC - Math.round(Math.pow(1 - k / 14, 2) * 6) + 1;
        wput(arr, BGW, BGH, X, Y, bk[1]); wput(arr, BGW, BGH, X, Y + 1, bk[0]);
      }
    }
  }
  function paintCrown(arr, tr, L) {
    const cp = CROWN[L][tr.season], cx = (tr.bx - BG_X0) * CPT, cy = (tr.ccy - BG_Y0) * CPT, cr = tr.cr * CPT;
    const x0 = Math.floor(cx - cr * 1.3), x1 = Math.ceil(cx + cr * 1.3), y0 = Math.floor(cy - cr * 1.3), y1 = Math.ceil(cy + cr * 1.3);
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
      let best = 9, bdx = 0, bdy = 0, blr = 1;
      for (const lb of tr.lobes) {
        const lx = cx + lb[0] * CPT, ly = cy + lb[1] * CPT, lr = lb[2] * CPT;
        const dx = X - lx, dy = Y - ly, dd = Math.hypot(dx, dy) / lr;
        if (dd < best) { best = dd; bdx = dx; bdy = dy; blr = lr; }
      }
      if (best >= 1) continue;
      const depth = 1 - best, light = (-bdx * 0.55 - bdy * 0.85) / blr;
      const n = vnoise(X * 0.2, Y * 0.2, tr.seed), n2 = vnoise(X * 0.55, Y * 0.55, tr.seed + 1);
      let v = 2 + (light * 0.55 + depth * 0.5) * 2.6 + (n - 0.5) * 2.2 + (n2 - 0.5) * 0.9 + (bay(X, Y) - 0.5) * 0.55;
      let idx = clamp(Math.floor(v), 0, 4);
      if (depth < 0.1) idx = 0;
      else if (depth < 0.2 && bdy > 0) idx = Math.min(idx, 1);
      let c = cp[idx];
      if (L && tr.season === 1 && idx >= 2 && hash(X, Y, tr.seed) < 0.06) c = hexPk(hash(X, Y, 9) < 0.5 ? '#ffc2dc' : '#ffffff');
      if (L && tr.season === 2 && light > 0.55 && idx >= 3 && hash(X, Y, tr.seed + 2) < 0.12) c = hexPk('#d6d060');
      wput(arr, BGW, BGH, X, Y, c);
    }
  }
  function paintBare(arr, tr, L, ccxC, ccyC) {
    const R = rng(tr.seed), bk = BARK[L][1], hi = hexPk(L ? '#9db4c2' : '#b9d3e6');
    const line = (x0, y0, x1, y1, w) => {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
      for (let i = 0; i <= n; i++) {
        const X = Math.round(lerp(x0, x1, i / n)), Y = Math.round(lerp(y0, y1, i / n));
        for (let k = 0; k < w; k++) wput(arr, BGW, BGH, X + k, Y, bk);
        if (hash(X, Y, tr.seed) < (L ? 0.35 : 0.7)) wput(arr, BGW, BGH, X, Y - 1, hi);
      }
    };
    const br = (x, y, ang, len, w, d) => {
      const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
      line(x, y, x1, y1, w);
      if (d <= 0) {
        if (L && R() < 0.5) { wput(arr, BGW, BGH, Math.round(x1), Math.round(y1) - 1, hexPk('#8ed07a')); wput(arr, BGW, BGH, Math.round(x1) + 1, Math.round(y1), hexPk('#b6e49a')); }
        return;
      }
      const k = 2 + (R() < 0.5 ? 1 : 0);
      for (let i = 0; i < k; i++) br(x1, y1, ang + (R() - 0.5) * 1.5, len * (0.6 + R() * 0.15), Math.max(1, w - 1), d - 1);
    };
    const cr = tr.cr * CPT;
    for (let i = 0; i < 5; i++) br(ccxC, ccyC + cr * 0.55, -Math.PI / 2 + (i - 2) * 0.55 + (R() - 0.5) * 0.3, cr * 0.55, 3, 4);
  }
  function paintTree(arr, tr, L) {
    const ccxC = Math.round((tr.bx - BG_X0) * CPT), byC = Math.round((tr.by - BG_Y0) * CPT);
    const ccyC = Math.round((tr.ccy - BG_Y0) * CPT), cr = tr.cr * CPT;
    // sombra no chão
    for (let j = -4; j <= 4; j++) for (let i = -30; i <= 30; i++) {
      if ((i * i) / 900 + (j * j) / 16 > 1) continue;
      const X = ccxC + i, Y = byC + j + 1;
      if (X >= 0 && Y >= 0 && X < BGW && Y < BGH && arr[Y * BGW + X] && bay(X, Y) < 0.85) arr[Y * BGW + X] = mixPk(arr[Y * BGW + X], hexPk('#020504'), 0.55);
    }
    paintTrunk(arr, tr, L, ccxC, byC, tr.season === 0 ? ccyC : Math.round(ccyC + cr * 0.25));
    if (tr.season === 0) paintBare(arr, tr, L, ccxC, ccyC);
    else paintCrown(arr, tr, L);
  }

  function groundBg(arr, L, s, n) {
    const Y0 = Math.floor(BGH * s / n), Y1 = Math.floor(BGH * (s + 1) / n);
    const fog = hexPk(L ? '#3a3a58' : '#1e2442');
    for (let Y = Y0; Y < Y1; Y++) {
      const y = (Y + 0.5) / CPT + BG_Y0;
      if (y < HORIZON) continue;
      for (let X = 0; X < BGW; X++) {
        const x = (X + 0.5) / CPT + BG_X0;
        if (Math.hypot(x, y) < 11.0) continue;
        let c = forestGround(L, x, y, X, Y);
        const si = seasonOfAngle(sweepAng(x, y));
        if (si === 0 && vnoise(X * 0.07, Y * 0.07, 51) > 0.5) c = mixPk(c, hexPk(L ? '#6c7a88' : '#3a4a68'), 0.45);
        else if (si === 3 && hash(X, Y, 53) < 0.05) c = hexPk(L ? '#b8481c' : '#4a3a30');
        const fk = clamp((-12 - y) / 7, 0, 0.85);
        if (fk > 0) c = mixPk(c, fog, Math.round(fk * 6) / 6);
        arr[Y * BGW + X] = c;
      }
    }
  }
  /** Corredor atrás do arco: troncos distantes em silhueta azulada, e a névoa que o dinâmico acende. */
  function corridor(arr, L) {
    const R = rng(909), dark = [hexPk(L ? '#101b2a' : '#0a1020'), hexPk(L ? '#17283a' : '#101834'), hexPk(L ? '#1d3346' : '#162040')];
    for (let i = 0; i < 16; i++) {
      const x = (R() * 2 - 1) * 4.6, base = HORIZON + 0.4 + R() * 8.2, w = (0.25 + R() * 0.55) * CPT, top = HORIZON - 3.2;
      const cx = (x - BG_X0) * CPT, y0 = (top - BG_Y0) * CPT, y1 = (base - BG_Y0) * CPT;
      const sh = clamp((base - HORIZON) / 9, 0, 1);
      for (let Y = Math.floor(y0); Y <= y1; Y++) for (let X = Math.floor(cx - w / 2); X <= Math.ceil(cx + w / 2); X++) {
        const u = (X - cx) / (w / 2);
        if (Math.abs(u) > 1) continue;
        wput(arr, BGW, BGH, X, Y, dark[u > 0.3 ? 0 : sh > 0.5 ? 1 : 2]);
      }
    }
  }
  /** Arbustos e samambaias baixas: fecham o anel ao sul e nas laterais (copas altas invadiriam a arena). */
  function bushes(arr, L) {
    const R = rng(4242), cp = L ? pal(['#14391f', '#1c4d28', '#27672f', '#378a40']) : pal(['#0a1612', '#0f1f19', '#162b22', '#1e3a2e']);
    for (let i = 0; i < 90; i++) {
      const a = R() * TAU, r = 11.7 + R() * 2.4;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (y < -9.2 && Math.abs(x) < 5.2) continue;
      const rad = (0.55 + R() * 0.9) * CPT, cx = (x - BG_X0) * CPT, cy = (y - BG_Y0) * CPT;
      const si = seasonOfAngle(sweepAng(x, y));
      for (let Y = Math.floor(cy - rad); Y <= cy + rad * 0.5; Y++) for (let X = Math.floor(cx - rad * 1.3); X <= cx + rad * 1.3; X++) {
        const dx = (X - cx) / 1.3, dy = (Y - cy) / 0.9, d = Math.hypot(dx, dy) / rad;
        if (d > 1) continue;
        const n = vnoise(X * 0.25, Y * 0.25, 61);
        let idx = clamp(Math.floor(1.6 + (0.5 - d) * 2.4 + (n - 0.5) * 2 - dy / rad * 1.2 + (bay(X, Y) - 0.5) * 0.5), 0, 3);
        let c = cp[idx];
        if (si === 3 && L && idx >= 2) c = hexPk(hash(X, Y, 3) < 0.5 ? '#c2461a' : '#e07a22');
        if (si === 1 && L && idx >= 2 && hash(X, Y, 4) < 0.07) c = hexPk('#ffc2dc');
        wput(arr, BGW, BGH, X, Y, c);
      }
    }
  }

  let BG = null, bgSt = null;
  function bgSteps() {
    if (BG || bgSt) return [];
    const st = bgSt = { a: [new Uint32Array(BGW * BGH), new Uint32Array(BGW * BGH)] };
    const steps = [];
    for (let L = 0; L < 2; L++) for (let s = 0; s < 4; s++) steps.push(() => groundBg(st.a[L], L, s, 4));
    steps.push(() => { corridor(st.a[0], 0); corridor(st.a[1], 1); });
    const T = trees();
    for (let i = 0; i < T.length; i += 4) {
      steps.push(() => { for (let j = i; j < Math.min(i + 4, T.length); j++) { paintTree(st.a[0], T[j], 0); paintTree(st.a[1], T[j], 1); } });
    }
    steps.push(() => { bushes(st.a[0], 0); bushes(st.a[1], 1); });
    steps.push(() => { BG = { dead: toCanvas(st.a[0], BGW, BGH), alive: toCanvas(st.a[1], BGW, BGH), at: performance.now() }; bgSt = null; });
    return steps;
  }
  const bgReady = () => !!BG;
  function bgOf() {
    if (!BG) { bgSt = null; for (const f of bgSteps()) f(); }
    return BG;
  }

  /* ---------------- céu ---------------- */
  const SKY = [[0, '#050823'], [0.45, '#13164a'], [0.72, '#3a2766'], [0.88, '#7a4478'], [1, '#d68a9c']].map(([k, h]) => [k, hexRGB(h)]);
  const skyAt = (k, dawn) => {
    let i = 0;
    while (i < SKY.length - 2 && k > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], u = clamp((k - a[0]) / (b[0] - a[0]), 0, 1);
    const l = 1 + dawn * 0.35 * k;
    return 'rgb(' + [0, 1, 2].map(j => Math.round(clamp((a[1][j] + (b[1][j] - a[1][j]) * u) * l + (j === 0 ? dawn * 20 * k : 0), 0, 255))).join(',') + ')';
  };
  function drawSky(ctx, ax, ay, ts, o) {
    const cam = G.Camera, hy = ay + HORIZON * ts, x0 = Math.floor((cam.left() - 96) / PX) * PX, w = cam.w + 192;
    const yTop = Math.floor((cam.top() - 96) / PX) * PX;
    if (hy <= yTop) return;
    const H = 14 * ts, g0 = hy - H, band = PX * 3;
    ctx.save();
    ctx.globalAlpha = 1;
    if (g0 > yTop) { ctx.fillStyle = skyAt(0, o.dawn || 0); ctx.fillRect(x0, yTop, w, g0 - yTop + 1); }
    for (let y = Math.max(g0, yTop); y < hy; y += band) {
      ctx.fillStyle = skyAt(clamp((y - g0) / H, 0, 1), o.dawn || 0);
      ctx.fillRect(x0, y, w, band + 1);
    }
    // estrelas
    const sb = new Batch(), now = o.now || 0;
    for (let i = 0; i < 90; i++) {
      const sx = ax + (hash(i, 1, 71) * 2 - 1) * 28 * ts, sy = hy - (0.4 + hash(i, 2, 72) * 12.5) * ts;
      if (sx < x0 || sx > x0 + w || sy < yTop) continue;
      const tw = 0.5 + 0.5 * Math.sin(now * (0.8 + hash(i, 3, 73)) + i * 3.1);
      sb.add('#dfe6ff', (0.25 + 0.55 * tw) * (1 - 0.7 * (o.dawn || 0)) * (1 - (hy - sy) / (13 * ts) * 0.3), sx, sy, hash(i, 4, 74) < 0.15 ? 2 : 1);
    }
    sb.flush(ctx);
    // faixa rosada: nuvens alongadas ao rés do horizonte
    const cb = new Batch();
    for (let i = 0; i < 7; i++) {
      const cx = ax + (hash(i, 5, 75) * 2 - 1) * 20 * ts + Math.sin(now * 0.05 + i) * 6, cy = hy - (0.4 + hash(i, 6, 76) * 3.2) * ts, len = 18 + hash(i, 7, 77) * 40;
      for (let k = 0; k < len; k++) if ((k + i) % 3 !== 2) cb.add(hash(i, 8, 78) < 0.5 ? '#f0a8b8' : '#c07aa0', 0.22 + 0.15 * (o.dawn || 0), cx + k * PX, cy + Math.sin(k * 0.2 + i) * PX, 1);
    }
    cb.flush(ctx);
    ctx.restore();
  }

  /** Céu, floresta morta e viva (a viva entra com `bgAlive`; `bgFlash` a soma em luz quando a onda sobe). */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    drawSky(ctx, ax, ay, ts, o);
    if (!BG) return;
    const ox = Math.round((ax + BG_X0 * ts) / PX) * PX, oy = Math.round((ay + BG_Y0 * ts) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp((performance.now() - BG.at) / 700, 0, 1);
    blitClip(ctx, BG.dead, ox, oy);
    if (o.bgAlive > 0.01) { ctx.globalAlpha = clamp(o.bgAlive, 0, 1); blitClip(ctx, BG.alive, ox, oy); }
    if (o.bgFlash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.bgFlash, 0, 1) * 0.55;
      blitClip(ctx, BG.alive, ox, oy);
    }
    ctx.restore();
  }

  /* ---------------- arco natural de dois troncos ---------------- */
  const ARCH_W = 13 * CPT, ARCH_H = 12 * CPT, ARCH_BX = ARCH_W / 2, ARCH_BY = ARCH_H - 8;
  let ARCHC = null;
  function archCanvas() {
    if (ARCHC) return ARCHC;
    ARCHC = [0, 1].map(L => {
      const arr = new Uint32Array(ARCH_W * ARCH_H), bk = BARK[L].concat([hexPk(L ? '#7a5a38' : '#3a3342')]);
      const R = rng(55 + L * 3);
      for (let side = -1; side <= 1; side += 2) {
        const P0 = [side * ARCH.half * CPT, 0], P1 = [side * (ARCH.half + 0.9) * CPT, -6.2 * CPT], P2 = [-side * 0.55 * CPT, -8.6 * CPT];
        const pt = t => [(1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
        for (let s = 0; s <= 1; s += 0.002) {
          const c = pt(s), c2 = pt(Math.min(1, s + 0.01)), dx = c2[0] - c[0], dy = c2[1] - c[1], ln = Math.hypot(dx, dy) || 1;
          const nx = -dy / ln, ny = dx / ln, w = lerp(1.8, 0.62, Math.pow(s, 0.8)) * CPT;
          for (let q = -w / 2; q <= w / 2; q += 0.6) {
            const u = q / (w / 2), X = Math.round(ARCH_BX + c[0] + nx * q), Y = Math.round(ARCH_BY + c[1] + ny * q);
            if (X < 0 || Y < 0 || X >= ARCH_W || Y >= ARCH_H) continue;
            // luz de cima e da esquerda; o lado interno de cada tronco fica mais claro
            const lit = (-nx * 0.55 - ny * 0.8) * u * 0.8 + Math.sqrt(Math.max(0, 1 - u * u)) * 0.5;
            const n = vnoise(X * 0.6, Y * 0.12, 81 + side), n2 = vnoise(X * 0.15, Y * 0.15, 82);
            let idx = clamp(Math.floor(lit * 3.2 + (n - 0.5) * 1.4), 0, 3);
            if (Math.abs(u) > 0.88) idx = 0;
            else if (Math.floor(X * 0.5 + Y * 0.08 + side) % 5 === 0 && n > 0.5) idx = Math.max(0, idx - 1);
            let col = bk[idx];
            if (L) {
              if (n2 > 0.58 && lit > 0.1) col = MOSS[idx > 2 ? 2 : idx > 1 ? 1 : 0];        // musgo
            } else if (ny < -0.2 && lit > 0.45 && n2 > 0.4) col = FROST[2 + (n > 0.6 ? 1 : 0) - (n < 0.3 ? 1 : 0)];   // geada no topo
            arr[Y * ARCH_W + X] = col;
          }
        }
      }
      // raízes que se abrem no chão
      for (let side = -1; side <= 1; side += 2) {
        for (let k = 0; k < 4; k++) {
          const a0 = side * (0.2 + k * 0.28), len = (1.1 + R() * 0.8) * CPT;
          for (let i = 0; i < len; i++) {
            const X = Math.round(ARCH_BX + side * ARCH.half * CPT + Math.sin(a0) * i * 1.1), Y = Math.round(ARCH_BY - 2 + Math.pow(i / len, 1.3) * 7 - (1 - i / len) * 3);
            for (let w = 0; w < 3 - Math.floor(i / (len / 3)); w++) wput(arr, ARCH_W, ARCH_H, X, Y + w, bk[w === 0 ? 2 : 1]);
          }
        }
      }
      // pendurados: gelo no morto, trepadeiras com folhas no vivo
      for (let i = 0; i < 9; i++) {
        const x = (-1.6 + i * 0.4 + (R() - 0.5) * 0.2) * CPT, top = -8.0 * CPT + Math.abs(x) * 0.28, ln = (L ? 20 + R() * 55 : 6 + R() * 16) | 0;
        for (let k = 0; k < ln; k++) {
          const X = Math.round(ARCH_BX + x + (L ? Math.sin(k * 0.18 + i) * 2 : 0)), Y = Math.round(ARCH_BY + top + k);
          const c = L ? (k % 9 === 8 ? hexPk('#7ad06a') : hexPk('#2f6a35')) : FROST[k > ln - 4 ? 3 : 2];
          wput(arr, ARCH_W, ARCH_H, X, Y, c);
          if (L && k % 9 === 8) { wput(arr, ARCH_W, ARCH_H, X + 1, Y, hexPk('#52b756')); wput(arr, ARCH_W, ARCH_H, X - 1, Y + 1, hexPk('#3a9646')); }
          if (!L && k < ln - 3 && R() < 0.4) wput(arr, ARCH_W, ARCH_H, X + 1, Y, FROST[1]);
        }
      }
      // flores do lado da primavera (vivo)
      if (L) for (let i = 0; i < 16; i++) {
        const s = 0.1 + R() * 0.8, c = [(1 - s) * (1 - s) * ARCH.half * CPT + 2 * (1 - s) * s * (ARCH.half + 0.9) * CPT + s * s * -0.55 * CPT, (1 - s) * (1 - s) * 0 + 2 * (1 - s) * s * -6.2 * CPT + s * s * -8.6 * CPT];
        const X = Math.round(ARCH_BX + c[0] + (R() - 0.5) * 5), Y = Math.round(ARCH_BY + c[1] + (R() - 0.5) * 6);
        const pc = hexPk(['#ffb6d4', '#ffffff', '#ffe27a'][i % 3]);
        wput(arr, ARCH_W, ARCH_H, X, Y, pc); wput(arr, ARCH_W, ARCH_H, X + 1, Y, pc); wput(arr, ARCH_W, ARCH_H, X, Y + 1, pc); wput(arr, ARCH_W, ARCH_H, X - 1, Y, pc); wput(arr, ARCH_W, ARCH_H, X, Y - 1, pc);
        wput(arr, ARCH_W, ARCH_H, X, Y, hexPk('#f6d84a'));
      }
      return toCanvas(arr, ARCH_W, ARCH_H);
    });
    return ARCHC;
  }
  /** Arco: pés em (ARCH.x, ARCH.y) tiles. o = { alive } (0 morto … 1 vivo). */
  function drawArch(ctx, ax, ay, ts, o) {
    const c = archCanvas();
    const bx = Math.round((ax + ARCH.x * ts - ARCH_BX * PX) / PX) * PX, by = Math.round((ay + ARCH.y * ts - ARCH_BY * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.drawImage(c[0], bx, by, ARCH_W * PX, ARCH_H * PX);
    if (o.alive > 0.01) { ctx.globalAlpha = clamp(o.alive, 0, 1); ctx.drawImage(c[1], bx, by, ARCH_W * PX, ARCH_H * PX); }
    ctx.restore();
  }

  /* ---------------- tocos de cobertura (2×2) ---------------- */
  const ST_W = 44, ST_H = 50;
  let STUMPC = null;
  function stumpCanvas() {
    if (STUMPC) return STUMPC;
    STUMPC = [0, 1].map(L => [0, 1, 2, 3].map(k => {
      const arr = new Uint32Array(ST_W * ST_H), bk = BARK[L], R = rng(300 + k * 7 + L);
      const rings = pal(L ? ['#7a5a38', '#946c40', '#b08650', '#c9a468'] : ['#2a2430', '#363040', '#443d52', '#554d66']);
      const cx = ST_W / 2, ty = 17, rx = 16.5, ry = 9.5, body = 20;
      for (let Y = 0; Y < ST_H; Y++) for (let X = 0; X < ST_W; X++) {
        const dx = (X - cx) / rx, dy = (Y - ty) / ry, d = Math.hypot(dx, dy);
        const dyB = (Y - (ty + body)) / ry, dB = Math.hypot(dx, dyB);
        if (d <= 1) {
          // topo: anéis de crescimento
          const ring = Math.floor(d * 5.2 + vnoise(X * 0.3, Y * 0.3, 90 + k) * 0.8);
          let idx = ring % 2 ? 1 : 2;
          if (d > 0.86) idx = 0; else if (d < 0.12) idx = 3;
          if (dx < -0.3 && dy < -0.1 && d > 0.7) idx = 3;
          arr[Y * ST_W + X] = rings[idx];
        } else if (Y > ty && Y <= ty + body + 1 && Math.abs(X - cx) <= rx + 0.5 * (Y - ty) / body * 3 && dB <= 1.04) {
          // lateral: casca com sulcos verticais
          const u = (X - cx) / rx, n = vnoise(X * 0.7, Y * 0.06, 91 + k);
          let idx = u < -0.5 ? 3 : u < 0 ? 2 : u < 0.5 ? 1 : 0;
          if (n > 0.66) idx = Math.min(3, idx + 1); else if (n < 0.3) idx = Math.max(0, idx - 1);
          if (Math.abs(u) > 0.94 || (Y > ty + body - 1)) idx = 0;
          arr[Y * ST_W + X] = bk[idx];
        }
      }
      // raízes
      for (let s = -1; s <= 1; s += 2) for (let r = 0; r < 3; r++) {
        for (let i = 0; i < 9; i++) {
          const X = Math.round(cx + s * (rx - 2 + i * (1.1 - r * 0.2))), Y = ty + body - 2 + r * 2 + Math.round(i * 0.35);
          if (X >= 0 && X < ST_W && Y < ST_H) { arr[Y * ST_W + X] = bk[1]; if (Y + 1 < ST_H) arr[(Y + 1) * ST_W + X] = bk[0]; }
        }
      }
      // musgo no vivo; geada no morto
      for (let Y = 0; Y < ST_H; Y++) for (let X = 0; X < ST_W; X++) {
        const i = Y * ST_W + X;
        if (!arr[i]) continue;
        const n = vnoise(X * 0.22, Y * 0.22, 95 + k);
        if (L && n > 0.64 && Y > ty + 4 && k !== 0) arr[i] = MOSS[(X + Y) % 4 === 0 ? 2 : 1];
        if (!L && k === 0 && Y < ty + 8 && n > 0.45) arr[i] = FROST[(X * 3 + Y) % 5 < 3 ? 3 : 2];
      }
      const dec = (x, y, c) => { if (x >= 0 && y >= 0 && x < ST_W && y < ST_H) arr[y * ST_W + x] = c; };
      if (k === 1) {            // primavera: cogumelo e flores
        const mc = L ? ['#e0485a', '#ffd0d0'] : ['#3a3445', '#55506a'];
        for (let i = -3; i <= 3; i++) dec(30 + i, 6 - Math.round(Math.abs(i) * 0.4), hexPk(mc[0]));
        for (let i = -2; i <= 2; i++) dec(30 + i, 5 - Math.round(Math.abs(i) * 0.4), hexPk(mc[0]));
        dec(29, 5, hexPk(mc[1])); dec(32, 6, hexPk(mc[1]));
        for (let y = 7; y < 12; y++) { dec(30, y, hexPk(L ? '#f0e8d0' : '#3d3a48')); dec(31, y, hexPk(L ? '#d8cfb0' : '#2f2c3a')); }
        if (L) for (let i = 0; i < 4; i++) { const fx = 6 + i * 5, fy = 22 + (i % 2) * 5; dec(fx, fy, hexPk('#f6d84a')); dec(fx - 1, fy, hexPk('#ff9ac0')); dec(fx + 1, fy, hexPk('#ff9ac0')); dec(fx, fy - 1, hexPk('#ff9ac0')); dec(fx, fy + 1, hexPk('#ff9ac0')); }
      } else if (k === 2) {     // verão: tufo de capim dourado que escapa do tronco
        const gc = L ? pal(['#c0922c', '#eccb60', '#fff0a0']) : pal(['#4a4a3a', '#6a6648', '#8a8660']);
        for (let b = 0; b < 12; b++) { const bx = 8 + b * 2 + (b % 3), ln = 5 + (b * 5) % 7; for (let y = 0; y < ln; y++) dec(bx + Math.round(Math.sin(y * 0.4 + b) * 1.2), ST_H - 12 - y, gc[y > ln - 3 ? 2 : y > 1 ? 1 : 0]); }
      } else if (k === 3) {     // outono: monte de folhas
        const lc = L ? pal(['#b5381a', '#d8601c', '#e8982a', '#8a2a14']) : pal(['#4a3a30', '#5a463a', '#52483c', '#3d3430']);
        for (let i = 0; i < 70; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 13, x = Math.round(cx - 2 + Math.cos(a) * r), y = Math.round(ty + 1 + Math.sin(a) * r * 0.5), c = lc[Math.floor(R() * 4)]; dec(x, y, c); dec(x + 1, y, c); dec(x, y + 1, lc[3]); }
      }
      return toCanvas(arr, ST_W, ST_H);
    }));
    return STUMPC;
  }
  /** Toco k (0 NO, 1 NE, 2 SE, 3 SO), base no meio em (bx, by) px. alive 0..1. */
  function drawStump(ctx, k, bx, by, alive) {
    const c = stumpCanvas();
    const x = Math.round((bx - ST_W * PX / 2) / PX) * PX, y = Math.round((by - (ST_H - 6) * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#02030a';
    ctx.beginPath(); ctx.ellipse(bx, by - 2, 22 * PX * 0.9, 6 * PX, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(c[0][k], x, y, ST_W * PX, ST_H * PX);
    if (alive > 0.01) { ctx.globalAlpha = clamp(alive, 0, 1); ctx.drawImage(c[1][k], x, y, ST_W * PX, ST_H * PX); }
    ctx.restore();
  }

  return {
    CPT, R_ARENA, R_FLOOR, ARCH, STUMPS, HORIZON, RAINBOW, SEASON_LIGHT, TAU, HP,
    floorSteps, floorOf, bgSteps, bgOf, bgReady, drawFloorBase, drawBackdrop, drawSky, drawArch, drawStump, archCanvas, stumpCanvas, slabs,
    sweepAng, seasonAt, seasonOfAngle, trees,
    Batch, glow, clamp, lerp, smooth, bump, hash, rng, vnoise, frac, mk, hexRGB, hexPk, sn, bay, mixPk
  };
})();
