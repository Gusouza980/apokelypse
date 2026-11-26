/* ============ cresselia-fx.js — Lago da Lua Nova (arena da Cresselia) ============
 * "A guardiã dos sonhos": um lago espelhado em plena noite. O reflexo da lua crescente é o
 * centro da cena. Ilhotas de pedra com musgo, lírios que acendem, quatro cristais lunares,
 * névoa baixa e uma aurora lenta no céu (refletida na água e, por cima, na tela).
 *
 * Entrada (tempos em M, segundos depois do teletransporte):
 *   a lua do reflexo se parte ao meio → uma pluma desce do céu e toca a água → ondas, o lago
 *   acende de dentro para fora → as metades da lua se juntam e sobem em coluna de luz →
 *   Cresselia emerge do reflexo → as asas abrem faixas de aurora pelo céu → título → luta.
 *
 * Tudo é procedural, em células de G.Sprites.PX píxeis, e função do tempo local L (pular a
 * cena = mudar L). O region-boss.js só chama: prepare · start · tick · camTarget · bars ·
 * drawFloor · drawables · drawLight · final · stop. A linha do tempo está em M.
 */
G.CresseliaFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const easeOut = u => { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
  const sn = v => Math.round(v / PX) * PX;

  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.62 + vnoise(x * 2.1, y * 2.1, s + 5) * 0.38;
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const u32 = (h, a = 255) => {
    const n = parseInt(h.slice(1), 16);
    return (((a & 255) << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  };
  const rgba = (h, a) => {
    const n = parseInt(h.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  /** Preenche um polígono (even-odd) num ImageData de w px de largura. */
  function rasterPoly(d, w, h, pts, col) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.ceil(x1)); x++) {
        let inside = false;
        const px = x + 0.5, py = y + 0.5;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const a = pts[i], b = pts[j];
          if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
        }
        if (inside) d[y * w + x] = col;
      }
    }
  }

  /* ---------------- paletas ---------------- */
  const ST = ['#0b1226', '#141d3a', '#1e2a50', '#2b3a68', '#3d4f84', '#566ba0', '#7a8fc0'].map(h => u32(h));   // pedra azul-noite
  const MS = ['#0e3a3a', '#16504a', '#1f6a5c', '#2f8a72'].map(h => u32(h));                                        // musgo
  const PAD = ['#0a2c34', '#103f44', '#195a52', '#238068'].map(h => u32(h));                                       // folhas dos lírios
  const REED = ['#030814', '#06121e', '#0a2230'].map(h => u32(h));
  const FLOWER = ['#7dffd8', '#ffa8d8', '#9ee8ff', '#c9b0ff'];
  const sc8 = (arr, i) => arr[clamp(i | 0, 0, arr.length - 1)];

  /* ---------------- geometria ---------------- */
  const RB = 22.5;            // raio caminhável (= ARENA_R - 1.5)
  const HALF = 400;           // meia-largura do piso em células (25 tiles)
  const SKY = 768;            // textura do céu refletido (px; 1 px de textura = PX no mundo)
  const HOV = 58;             // altura da Cresselia sobre a água (px)
  const PILLARS = [[8, 8], [-10, 8], [8, -10], [-10, -10]];   // cristais 2×2 tiles
  const ISLETS = [            // [x, y, rx, ry] em tiles, relativos ao centro
    [-6, -14, 3.0, 2.0], [9, -16, 2.6, 1.8], [-15, -5, 2.4, 1.7], [16, -3, 3.0, 2.0], [-14, 11, 2.8, 1.9],
    [3, 15, 3.2, 2.1], [15, 12, 2.2, 1.5], [0, -9.5, 1.8, 1.2], [-9, 3, 1.5, 1.0], [10.5, -6.5, 1.6, 1.1],
    [-2, 10.5, 1.4, 0.9], [-17, -13, 1.6, 1.0], [18, -13, 1.4, 1.0]
  ];
  const RUNES = 12, RUNE_R = 4.8;

  /* ---------------- linha do tempo (s depois do teletransporte) ---------------- */
  const M = {
    SPLIT0: 0.6, SPLIT1: 2.2,   // a lua do reflexo se parte ao meio
    FEATHER0: 1.0,              // a pluma entra no céu
    TOUCH: 3.8,                 // a pluma toca a água: ondas
    SPREAD1: 6.0,               // o lago terminou de acender
    JOIN: 5.0,                  // as metades da lua se juntam
    RISE0: 5.2,                 // coluna de luz
    EMERGE: 5.6,                // Cresselia sai do reflexo
    WINGS: 7.2,                 // asas abertas: aurora pelo céu
    TITLE0: 7.7, TITLE1: 9.9,   // título
    BACK: 9.8,                  // câmera volta ao jogador
    END: 10.6
  };

  let ts = 32, C = null, Lt = 99, nowT = 0, anim = null, built = null, lastLight = 0;
  let skyCv = null, compCv = null, compCx = null, moonL = null, moonR = null, moonFull = null;
  let curtains = null, glows = null, decor = null, crystalSpr = null, featherSpr = null;
  let titleCache = null, scrCv = null;

  /* ================= texturas ================= */
  function buildSky() {
    if (skyCv) return;
    skyCv = mk(SKY, SKY);
    const c = skyCv.getContext('2d');
    let g = c.createRadialGradient(SKY / 2, SKY / 2, 20, SKY / 2, SKY / 2, SKY * 0.72);
    g.addColorStop(0, '#16276e'); g.addColorStop(0.3, '#0d1650'); g.addColorStop(0.65, '#060a2a'); g.addColorStop(1, '#02030c');
    c.fillStyle = g; c.fillRect(0, 0, SKY, SKY);
    g = c.createRadialGradient(250, 300, 10, 250, 300, 300);
    g.addColorStop(0, 'rgba(130,80,210,0.30)'); g.addColorStop(1, 'rgba(130,80,210,0)');
    c.fillStyle = g; c.fillRect(0, 0, SKY, SKY);
    g = c.createRadialGradient(560, 520, 10, 560, 520, 260);
    g.addColorStop(0, 'rgba(60,200,190,0.18)'); g.addColorStop(1, 'rgba(60,200,190,0)');
    c.fillStyle = g; c.fillRect(0, 0, SKY, SKY);
    for (let i = 0; i < 220; i++) {
      const x = hash(i, 1, 71) * SKY, y = hash(i, 2, 71) * SKY, b = hash(i, 3, 71);
      c.globalAlpha = 0.25 + b * 0.7;
      c.fillStyle = b > 0.85 ? '#ffe8f4' : b > 0.5 ? '#d8e8ff' : '#9fb4e8';
      const s = b > 0.9 ? 2 : 1;
      c.fillRect(Math.floor(x), Math.floor(y), s, s);
      if (b > 0.93) { c.fillRect(Math.floor(x) - 2, Math.floor(y), 5, 1); c.fillRect(Math.floor(x), Math.floor(y) - 2, 1, 5); }
    }
    c.globalAlpha = 1;
    compCv = mk(SKY, SKY); compCx = compCv.getContext('2d');
  }
  function buildMoon() {
    if (moonFull) return;
    const S = 320;
    moonFull = mk(S, S);
    const c = moonFull.getContext('2d');
    // crescente: círculo grande menos círculo deslocado
    c.fillStyle = '#eef3ff';
    c.beginPath(); c.arc(S / 2, S / 2, 112, 0, TAU); c.fill();
    const g = c.createLinearGradient(40, 40, 260, 280);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#d6e2ff'); g.addColorStop(1, '#a9b8f0');
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = g; c.fillRect(0, 0, S, S);
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.arc(S / 2, S / 2 - 52, 100, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    moonL = mk(S, S); moonR = mk(S, S);
    let cl = moonL.getContext('2d');
    cl.save(); cl.beginPath(); cl.rect(0, 0, S / 2, S); cl.clip(); cl.drawImage(moonFull, 0, 0); cl.restore();
    cl = moonR.getContext('2d');
    cl.save(); cl.beginPath(); cl.rect(S / 2, 0, S / 2, S); cl.clip(); cl.drawImage(moonFull, 0, 0); cl.restore();
  }
  function buildCurtains() {
    if (curtains) return;
    curtains = {};
    for (const [k, col] of Object.entries({ mint: '#58ffc4', violet: '#9a7bff', pink: '#ff7fc0', cyan: '#6fe8ff' })) {
      const cv = mk(8, 128), c = cv.getContext('2d');
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.2)); g.addColorStop(0.86, rgba(col, 0.7)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, 8, 128);
      curtains[k] = cv;
    }
  }
  function buildGlows() {
    if (glows) return;
    glows = {};
    for (const [k, col] of Object.entries({ mint: '#7dffd8', pink: '#ffa8d8', cyan: '#9ee8ff', violet: '#c9b0ff', white: '#ffffff' })) {
      const cv = mk(48, 48), c = cv.getContext('2d');
      const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.25, rgba(col, 0.4)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, 48, 48);
      glows[k] = cv;
    }
  }
  function lilyList() {
    const out = [];
    for (let i = 0, n = 0; i < 400 && n < 78; i++) {
      const a = hash(i, 5, 31) * TAU, r = 6.4 + Math.sqrt(hash(i, 6, 31)) * 15.4;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      let bad = false;
      for (const s of ISLETS) if (((x - s[0]) / (s[2] + 0.9)) ** 2 + ((y - s[1]) / (s[3] + 0.9)) ** 2 < 1) { bad = true; break; }
      for (const p of PILLARS) if (x > p[0] - 1.2 && x < p[0] + 3.2 && y > p[1] - 1.2 && y < p[1] + 3.2) { bad = true; break; }
      for (const o of out) if (Math.hypot(o.x - x, o.y - y) < 1.5) { bad = true; break; }
      if (bad) continue;
      out.push({ x, y, d: r, rad: 3 + Math.floor(hash(i, 7, 31) * 3), hue: Math.floor(hash(i, 8, 31) * 4), seed: hash(i, 9, 31) });
      n++;
    }
    return out;
  }
  function buildDecor() {
    if (decor) return;
    const N = HALF * 2, cv = mk(N, N), c = cv.getContext('2d');
    const im = c.createImageData(N, N), d = new Uint32Array(im.data.buffer);
    const cpt = ts / PX;                        // células por tile
    const cell = (tx, ty) => [Math.round(HALF + tx * cpt), Math.round(HALF + ty * cpt)];
    const lilies = lilyList();
    // lírios: folhas (a flor é dinâmica)
    for (const l of lilies) {
      const [cx, cy] = cell(l.x, l.y);
      for (let y = -l.rad; y <= l.rad; y++) for (let x = -l.rad; x <= l.rad; x++) {
        const q = (x / l.rad) ** 2 + (y / (l.rad * 0.7)) ** 2;
        if (q > 1) continue;
        if (x > 0 && Math.abs(y) < 1 && q > 0.2) continue;                      // fenda da folha
        const sh = Math.floor(clamp(3 - q * 2.4 - y * 0.18 + vnoise(x * 0.8, y * 0.8, l.seed * 99) * 0.7, 0, 3));
        d[(cy + y) * N + cx + x] = sc8(PAD, sh);
      }
    }
    // ilhotas
    for (let si = 0; si < ISLETS.length; si++) {
      const [tx, ty, rx, ry] = ISLETS[si];
      const [cx, cy] = cell(tx, ty);
      const RX = rx * cpt, RY = ry * cpt;
      for (let y = -Math.ceil(RY * 1.3); y <= Math.ceil(RY * 1.3); y++) for (let x = -Math.ceil(RX * 1.3); x <= Math.ceil(RX * 1.3); x++) {
        const nz = fbm((cx + x) * 0.09, (cy + y) * 0.09, si + 11);
        const dd = Math.hypot(x / RX, y / RY) + (nz - 0.5) * 0.36;
        const o = (cy + y) * N + cx + x;
        if (dd < 1) {
          let lt = 3.1 - dd * 1.7 - (y / RY) * 0.7 - (x / RX) * 0.35 + (nz - 0.5) * 1.4;
          if (dd > 0.84) lt -= (dd - 0.84) * 9;
          let col = sc8(ST, lt + 1);
          const mo = fbm((cx + x) * 0.22, (cy + y) * 0.22, si + 41);
          if (mo > 0.66 && dd > 0.35) col = sc8(MS, (mo - 0.66) * 11 + (lt > 3 ? 1 : 0));
          if (hash(cx + x, cy + y, si) > 0.985) col = sc8(ST, 6);
          d[o] = col;
        } else if (dd < 1.2) {
          if (!d[o]) d[o] = u32('#7dd8e8', Math.round(110 * (1 - (dd - 1) / 0.2)));   // espuma na beira
        }
      }
    }
    // borda: água funda e juncos
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = Math.hypot(x - HALF, y - HALF) / cpt;
      if (r < 21.4) continue;
      const a = smooth((r - 21.4) / 2.6);
      const o = y * N + x;
      if (!d[o] || (d[o] >>> 24) < 255) d[o] = u32('#02040c', Math.round(250 * a));
    }
    for (let i = 0; i < 360; i++) {
      const a = hash(i, 1, 51) * TAU, r = 21.0 + hash(i, 2, 51) * 2.9;
      const [cx, cy] = cell(Math.cos(a) * r, Math.sin(a) * r);
      const len = 5 + Math.floor(hash(i, 3, 51) * 9), lean = (hash(i, 4, 51) - 0.5) * 0.5;
      const col = sc8(REED, hash(i, 5, 51) * 3);
      for (let k = 0; k < len; k++) {
        const x = Math.round(cx + lean * k), y = cy - k;
        if (x >= 0 && x < N && y >= 0 && y < N) d[y * N + x] = col;
      }
    }
    c.putImageData(im, 0, 0);
    decor = { cv, lilies };
  }
  function buildCrystal() {
    if (crystalSpr) return;
    const W = 40, H = 62, cv = mk(W, H), c = cv.getContext('2d');
    const im = c.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    // pedra da base
    rasterPoly(d, W, H, [[2, 56], [6, 50], [34, 50], [38, 56], [34, 61], [6, 61]], u32('#1e2a50'));
    rasterPoly(d, W, H, [[6, 50], [34, 50], [36, 54], [4, 54]], u32('#3d4f84'));
    const prism = (cx, hw, yb, ys, yt, cl, cr, ce) => {
      rasterPoly(d, W, H, [[cx - hw, yb], [cx - hw, ys], [cx, yt], [cx, yb]], u32(cl));
      rasterPoly(d, W, H, [[cx, yb], [cx, yt], [cx + hw, ys], [cx + hw, yb]], u32(cr));
      rasterPoly(d, W, H, [[cx - hw * 0.45, yb - 4], [cx - hw * 0.45, ys + 3], [cx - hw * 0.12, yt + 7], [cx - hw * 0.12, yb - 4]], u32(ce));
    };
    prism(10, 5, 52, 36, 25, '#6aa8e0', '#3e5fb8', '#c8f0ff');
    prism(30, 5, 52, 32, 20, '#7a9ae8', '#4a46b0', '#e0d4ff');
    prism(20, 8, 54, 22, 3, '#8ee0f4', '#4e7ad8', '#f4ffff');
    c.putImageData(im, 0, 0);
    crystalSpr = cv;
  }
  function buildFeather() {
    if (featherSpr) return;
    const W = 30, H = 70, cv = mk(W, H), c = cv.getContext('2d');
    const im = c.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    const out = [[15, 1], [20, 9], [24, 22], [24, 36], [20, 50], [15, 66], [10, 52], [6, 38], [5, 24], [9, 9]];
    rasterPoly(d, W, H, out, u32('#ffd9ec'));
    rasterPoly(d, W, H, [[15, 1], [20, 9], [24, 22], [24, 36], [20, 50], [15, 66]], u32('#ffb0d4'));
    rasterPoly(d, W, H, [[15, 1], [15, 66], [10, 52], [6, 38], [5, 24], [9, 9]], u32('#fff6dc'));
    for (let y = 8; y < 58; y += 4) {                                          // barbas
      for (let k = 0; k < 8; k++) {
        const o = (y + (k >> 1)) * W + 15 - 1 - k, o2 = (y + (k >> 1)) * W + 15 + 1 + k;
        if (d[o]) d[o] = u32('#e8d2b4');
        if (d[o2]) d[o2] = u32('#e890b8');
      }
    }
    for (let y = 1; y < 68; y++) d[y * W + 15] = u32('#ffffff');                // haste
    for (let y = 2; y < 12; y++) for (let x = 8; x < 23; x++) {                 // ponta ciano-menta
      const o = y * W + x;
      if (d[o] && (d[o] >>> 24) === 255 && x !== 15) d[o] = u32(x < 15 ? '#cffff0' : '#9cf0e4');
    }
    c.putImageData(im, 0, 0);
    featherSpr = cv;
  }

  function prepare(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    buildSky(); buildMoon(); buildCurtains(); buildGlows(); buildDecor(); buildCrystal(); buildFeather();
  }
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    return [() => { buildSky(); buildMoon(); }, () => { buildCurtains(); buildGlows(); buildCrystal(); buildFeather(); }, () => buildDecor()];
  }
  function start(center) {
    ts = G.Tiles.T * PX;
    prepare(ts);
    C = { x: center.x, y: center.y };
    Lt = 0; nowT = performance.now() / 1000; lastLight = 0;
    built = true;
    const im = G.Sprites.animMeta(488, 'Idle');            // mesma escala que o inimigo (enemy.js bossScale)
    anim = new G.Sprites.Animator(488, clamp(Math.round(110 / ((im ? im.ay : 30) * PX) * 2) / 2, 1, 2));
    anim.dir = 0;
    anim.loop('Idle', 1);
    titleCache = null;
  }
  function stop() { C = null; anim = null; built = null; Lt = 99; }
  function setLocal(L) { Lt = L; }
  function final() { nowT = performance.now() / 1000; Lt = 99; }
  function marks(portT) {
    const T = { TITLE: 0.8, FLASH: 3.2, PORT: portT };
    for (const k in M) T[k] = portT + M[k];
    T.DESC = 999; T.LAND = T.BACK;
    return T;
  }
  function pillarTiles() { return PILLARS; }
  /** Ilhotas em px do mundo: { x, y, rx, ry, big } (as 7 primeiras são as maiores). Para santuários e Lua Cheia. */
  function islets() {
    if (!C) return [];
    return ISLETS.map((s, i) => ({ x: C.x + s[0] * ts, y: C.y + s[1] * ts, rx: s[2] * ts, ry: s[3] * ts, big: i < 7 }));
  }

  /* ================= funções do tempo local ================= */
  const featherPos = L => {
    if (L >= 99 || L < M.FEATHER0 || L > M.TOUCH + 1.1) return null;
    const u = clamp((L - M.FEATHER0) / (M.TOUCH - M.FEATHER0), 0, 1);
    const k = Math.pow(1 - u, 1.25);
    const z = 560 * k;
    const after = L > M.TOUCH ? (L - M.TOUCH) / 1.1 : 0;
    return {
      x: C.x + Math.sin(u * 8.5) * 54 * (0.25 + k * 0.75),
      y: C.y - z, z, rot: L > M.TOUCH ? 1.15 : Math.sin(u * 8.5 + 0.9) * 0.6 + 0.2,
      a: 1 - smooth(after), flat: after
    };
  };
  const splitK = L => {
    if (L >= 99) return 0;
    if (L < M.JOIN) return smooth((L - M.SPLIT0) / (M.SPLIT1 - M.SPLIT0));
    return 1 - smooth((L - M.JOIN) / 0.45);
  };
  const moonAlpha = L => {
    if (L >= 99) return 1;
    if (L < M.RISE0) return 1;
    return lerp(1, 0.18, smooth((L - M.RISE0) / 0.7)) + 0.82 * smooth((L - M.TITLE0) / 2.4) * 0.8;
  };
  const spreadFront = L => (L >= 99 ? 99 : L < M.TOUCH ? -1 : easeOut((L - M.TOUCH) / (M.SPREAD1 - M.TOUCH)) * 27);   // em tiles
  const columnK = L => (L >= 99 ? 0 : smooth((L - M.RISE0) / 0.7) * (1 - smooth((L - (M.EMERGE + 1.6)) / 1.6)));
  const auroraK = L => (L >= 99 ? 0.3 : lerp(0.24, 0.34, smooth((L - M.TOUCH) / 2)) + 0.66 * smooth((L - M.WINGS + 0.2) / 0.9) * (1 - 0.35 * smooth((L - M.TITLE1) / 1.5)));
  function pose(L) {
    if (L >= 99 || L < M.EMERGE) return { vis: false };
    const u = smooth((L - M.EMERGE) / 1.9);
    const bob = L > M.EMERGE + 1.9 ? Math.sin(L * 2.1) * 3.5 : 0;
    return { vis: true, lift: HOV * u + bob, dip: 84 * (1 - u), clip: u < 1 };
  }

  /* ================= tick: sons e partículas ================= */
  function tick(prev, L, dt) {
    if (!C || !built) return;
    nowT = performance.now() / 1000;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX;
    if (at(M.SPLIT0)) { A.sfx('moonSwell'); G.Camera.kick(0.25); }
    if (at(M.FEATHER0)) A.sfx('shimmer');
    const fp = featherPos(L);
    if (fp && L < M.TOUCH && Math.random() < dt * 22 && G.Camera.sees(fp.x, fp.y, 60)) {
      FX.px(fp.x + G.U.rand(-10, 10), fp.y + G.U.rand(0, 30), Math.random() < 0.5 ? '#bffff0' : '#ffc8e4', { vx: G.U.rand(-14, 14), vy: G.U.rand(8, 36), life: G.U.rand(0.6, 1.1), size: Math.random() < 0.3 ? 2 : 1 });
    }
    if (at(M.TOUCH)) {
      A.sfx('moonDrop'); G.Camera.kick(0.35);
      G.Game.flash('#d8fff4', 0.2);
      for (let i = 0; i < 3; i++) FX.ring(C.x, C.y, 8 + i * 8, 260 + i * 120, i % 2 ? '#ffd0ea' : '#bfffee', 0.9 + i * 0.25, 4 - i);
      for (let i = 0; i < 26; i++) FX.px(C.x + G.U.rand(-14, 14), C.y + G.U.rand(-6, 6), i % 2 ? '#e8fff8' : '#ffd0ea', { vx: G.U.rand(-90, 90), vy: G.U.rand(-170, -60), grav: 380, drag: 0.99, life: G.U.rand(0.5, 0.9), size: Math.random() < 0.3 ? 2 : 1 });
    }
    if (at(M.TOUCH + 0.35)) A.sfx('moonSwell');
    if (L > M.TOUCH && L < M.TOUCH + 7 && Math.random() < dt * 9) {   // vaga-lumes lunares
      const x = C.x + G.U.rand(-340, 340), y = C.y + G.U.rand(-220, 220);
      if (G.Camera.sees(x, y, 20)) FX.px(x, y, Math.random() < 0.5 ? '#9ffbe0' : '#ffc0e0', { vx: G.U.rand(-8, 8), vy: G.U.rand(-34, -12), life: G.U.rand(1.0, 1.9) });
    }
    if (at(M.JOIN)) { A.sfx('shimmer'); G.Game.flash('#f2f8ff', 0.25); FX.ring(C.x, C.y, 10, 190, '#ffffff', 0.5, 4); }
    if (at(M.RISE0)) { A.sfx('moonRise'); G.Camera.kick(0.3); FX.ring(C.x, C.y, 10, 340, '#c8ecff', 0.8, 5); }
    const ps = pose(L);
    if (at(M.EMERGE)) {
      G.Camera.kick(0.45); FX.ring(C.x, C.y, 20, 300, '#e8fff6', 0.8, 6);
      for (let i = 0; i < 3; i++) FX.ring(C.x, C.y, 14 + i * 10, 200 + i * 90, i % 2 ? '#ffd0ea' : '#9ffbe0', 0.7 + i * 0.2, 4);
    }
    if (ps.vis && L < M.EMERGE + 3.2 && Math.random() < dt * 18) {
      const w = 36 + 24 * smooth((L - M.EMERGE) / 2);
      FX.px(C.x + G.U.rand(-w, w), C.y - ps.lift * 0.6 - G.U.rand(0, 90), Math.random() < 0.4 ? '#ffffff' : '#a6ffe4', { vx: G.U.rand(-18, 18), vy: G.U.rand(20, 70), grav: 360, drag: 0.99, life: G.U.rand(0.5, 0.9), size: Math.random() < 0.25 ? 2 : 1 });
    }
    if (at(M.WINGS)) {
      A.sfx('moonCall'); G.Camera.kick(0.8);
      G.Game.flash('#eafff6', 0.45);
      for (let i = 0; i < 4; i++) FX.ring(C.x, C.y - HOV - 20, 16 + i * 14, 620 + i * 170, i % 2 ? '#ffd0ea' : '#9ffbe0', 1.0 + i * 0.15, 7 - i);
      if (anim) anim.play('Attack', { speed: 0.75 });
    }
    if (at(M.WINGS + 1.4) && anim) anim.loop('Idle', 1);
    if (at(M.BACK)) { A.sfx('shimmer'); FX.ring(C.x, C.y - 30, 14, 520, '#c8fff0', 0.9, 5); }
    if (anim && ps.vis) anim.update(dt);
  }

  /* ================= câmera (em tiles, relativo ao centro) ================= */
  const KF = [
    [0.0, 0.0, -1.5, 0.92],
    [M.FEATHER0, 0.0, -3.6, 0.95],
    [M.TOUCH - 0.6, 0.0, -2.0, 1.12],
    [M.TOUCH + 0.4, 0.0, -0.8, 1.3],
    [M.SPREAD1, 0.0, 0.6, 1.0],
    [M.EMERGE - 0.2, 0.0, -1.0, 1.22],
    [M.EMERGE + 1.8, 0.0, -2.5, 1.4],
    [M.WINGS, 0.0, -2.3, 1.22],
    [M.TITLE0 + 0.5, 0.0, -1.2, 1.1],
    [M.BACK, 0.0, 0.4, 1.0],
    [M.END, 0.0, 6.5, 1.0]
  ];
  function camTarget(L) {
    if (!C) return { x: 0, y: 0, zoom: 1 };
    let i = 0;
    while (i < KF.length - 2 && L >= KF[i + 1][0]) i++;
    const a = KF[i], b = KF[i + 1];
    const k = smooth((L - a[0]) / Math.max(0.001, b[0] - a[0]));
    let x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k), z = lerp(a[3], b[3], k);
    const t = performance.now() / 1000;
    x += Math.sin(t * 0.6) * 0.05; y += Math.cos(t * 0.8) * 0.04;
    return { x: C.x + x * ts, y: C.y + y * ts, zoom: z };
  }
  function bars(L) {
    const inn = smooth((L - 0.2) / 0.9);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.8, 0, 1) : 1;
    return inn * out;
  }

  /* ================= aurora (cortinas de luz) ================= */
  function drawAurora(ctx, x0, y0, w, h, t, k, cw, bands) {
    if (k < 0.01) return;
    const n = Math.ceil(w / cw);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < bands.length; b++) {
      const bd = bands[b], cur = curtains[bd.c];
      const seed = bd.s;
      for (let i = 0; i < n; i++) {
        const ph = i * 0.23 + t * 0.5 + seed;
        const yo = Math.sin(ph) * 0.09 * h + Math.sin(i * 0.071 + t * 0.21 + seed * 2) * 0.16 * h;
        const ht = h * bd.h * (0.62 + 0.38 * Math.sin(i * 0.13 + t * 0.37 + seed * 3));
        const al = k * bd.a * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(i * 0.09 - t * 0.31 + seed * 5), 1.5));
        if (al < 0.02) continue;
        ctx.globalAlpha = Math.min(1, al);
        ctx.drawImage(cur, Math.round(x0 + i * cw), Math.round(y0 + bd.y * h + yo), cw, Math.max(1, Math.round(ht)));
      }
    }
    ctx.restore();
  }
  const SKY_BANDS = [{ c: 'mint', s: 0, y: 0.06, h: 0.42, a: 0.9 }, { c: 'violet', s: 2.1, y: 0.16, h: 0.4, a: 0.8 }, { c: 'pink', s: 4.3, y: 0.62, h: 0.34, a: 0.7 }, { c: 'cyan', s: 6.2, y: 0.52, h: 0.3, a: 0.6 }];

  /* ================= reflexo do céu (textura composta) ================= */
  function composeSky(L) {
    const x = compCx;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.drawImage(skyCv, 0, 0);
    const ak = (L >= 99 ? 0.3 : 0.2 + 0.32 * auroraK(L));
    drawAurora(x, 0, 0, SKY, SKY, nowT, clamp(ak, 0, 1.1), 16, SKY_BANDS);
    // lua
    const mc = SKY / 2, ma = moonAlpha(L), sp = splitK(L);
    x.save();
    x.globalCompositeOperation = 'lighter';
    const hr = 200 + 50 * sp, g = x.createRadialGradient(mc, mc, 6, mc, mc, hr);
    g.addColorStop(0, `rgba(170,200,255,${0.24 * ma + 0.2 * sp})`); g.addColorStop(0.5, `rgba(100,140,230,${0.08 * ma})`); g.addColorStop(1, 'rgba(60,90,200,0)');
    x.fillStyle = g; x.fillRect(0, 0, SKY, SKY);
    x.restore();
    const S = 320, Z = 0.7, SZ = S * Z, TILT = -0.42;
    x.globalAlpha = ma * 0.88;
    x.save(); x.translate(mc, mc + 10); x.rotate(TILT);
    if (sp < 0.01) {
      x.drawImage(moonFull, -SZ / 2, -SZ / 2, SZ, SZ);
    } else {
      const gap = 46 * sp;
      x.save(); x.translate(-gap, 0); x.rotate(-0.12 * sp); x.drawImage(moonL, -SZ / 2, -SZ / 2, SZ, SZ); x.restore();
      x.save(); x.translate(gap, 0); x.rotate(0.12 * sp); x.drawImage(moonR, -SZ / 2, -SZ / 2, SZ, SZ); x.restore();
      // luz que escapa pela fenda
      x.globalCompositeOperation = 'lighter';
      const bw = gap * 0.9 + 4, gr = x.createLinearGradient(-bw, 0, bw, 0);
      gr.addColorStop(0, 'rgba(160,255,230,0)'); gr.addColorStop(0.5, `rgba(235,255,250,${0.55 * sp})`); gr.addColorStop(1, 'rgba(255,190,225,0)');
      x.globalAlpha = 1; x.fillStyle = gr;
      x.fillRect(-bw, -90 - 20 * sp, bw * 2, 170 + 40 * sp);
    }
    x.restore();
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }

  /* ================= desenho do piso ================= */
  function cellView() {
    const cam = G.Camera;
    const l = Math.max(C.x - HALF * PX, Math.floor(cam.left() / PX) * PX - PX);
    const t = Math.max(C.y - HALF * PX, Math.floor(cam.top() / PX) * PX - PX);
    const r = Math.min(C.x + HALF * PX, cam.left() + cam.w + PX * 2);
    const b = Math.min(C.y + HALF * PX, cam.top() + cam.h + PX * 2);
    if (r <= l || b <= t) return null;
    const sx = Math.round((l - (C.x - HALF * PX)) / PX), sy = Math.round((t - (C.y - HALF * PX)) / PX);
    const sw = Math.round((r - l) / PX), sh = Math.round((b - t) / PX);
    return { sx, sy, sw, sh, dx: C.x - HALF * PX + sx * PX, dy: C.y - HALF * PX + sy * PX };
  }

  function drawWater(ctx, L) {
    const cam = G.Camera, l = cam.left() - 4, t = cam.top() - 4, w = cam.w + 8, h = cam.h + 8;
    ctx.fillStyle = '#02040e';
    ctx.fillRect(l, t, w, h);
    composeSky(L);
    ctx.save();
    ctx.beginPath(); ctx.arc(C.x, C.y, 24.6 * ts, 0, TAU); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const oy = C.y - SKY * PX / 2, ox = C.x - SKY * PX / 2;
    const y0 = Math.max(oy, t), y1 = Math.min(oy + SKY * PX, t + h);
    const s0 = Math.max(0, Math.floor((y0 - oy) / (PX * 2)) * 2), s1 = Math.min(SKY, Math.ceil((y1 - oy) / PX));
    const calm = L >= M.TOUCH && L < 99 ? 1.7 : 1;
    for (let sy = s0; sy < s1; sy += 2) {
      const wob = Math.sin(sy * 0.052 + nowT * 1.5) * 2.4 * calm + Math.sin(sy * 0.021 - nowT * 0.8) * 3.2;
      ctx.drawImage(compCv, 0, sy, SKY, 2, ox + wob, oy + sy * PX, SKY * PX, PX * 2);
    }
    // brilho de superfície
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) {
      const gx = C.x + (hash(i, 1, 7) - 0.5) * 2 * 24 * ts, gy = C.y + (hash(i, 2, 7) - 0.5) * 2 * 24 * ts;
      if (gx < l || gx > l + w || gy < t || gy > t + h) continue;
      const a = Math.pow(0.5 + 0.5 * Math.sin(nowT * (0.8 + hash(i, 3, 7)) + i * 3.1), 3) * 0.35;
      if (a < 0.04) continue;
      ctx.globalAlpha = a; ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(sn(gx), sn(gy), 4 + Math.floor(hash(i, 4, 7) * 4) * 2, 2);
    }
    ctx.restore();
  }

  function ripple(ctx, x, y, age, life, v, col, w, sq) {
    if (age < 0 || age > life) return;
    const r = v * age, a = (1 - age / life) * (age < 0.25 ? age / 0.25 : 1);
    ctx.globalAlpha = a * 0.75; ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * sq, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = a * 0.35; ctx.lineWidth = w * 0.6;
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r * 0.82 * sq, 0, 0, TAU); ctx.stroke();
  }
  function drawRipples(ctx, L) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // gotas ao acaso (sem estado: função do relógio)
    const slot0 = Math.floor(nowT / 1.15);
    for (let k = slot0 - 3; k <= slot0; k++) {
      const a = hash(k, 1, 81) * TAU, r = (3 + hash(k, 2, 81) * 18) * ts;
      ripple(ctx, C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * 0.95, nowT - k * 1.15, 3.2, 26 + 14 * hash(k, 3, 81), '#9fd8ff', 2, 0.82);
    }
    if (L < 99 && L >= M.TOUCH) {
      const age = L - M.TOUCH;
      ripple(ctx, C.x, C.y, age, 4.2, 150, '#e8fff8', 3, 0.82);
      ripple(ctx, C.x, C.y, age - 0.35, 4.2, 150, '#ffd0ea', 3, 0.82);
      ripple(ctx, C.x, C.y, age - 0.7, 4.2, 150, '#9ffbe0', 2, 0.82);
      ripple(ctx, C.x, C.y, age - 1.1, 3.6, 120, '#ffffff', 2, 0.82);
    }
    if (L < 99 && L >= M.EMERGE) {
      const e = L - M.EMERGE;
      for (let i = 0; i < 3; i++) ripple(ctx, C.x, C.y + 6, e - i * 0.45, 3.0, 110, i % 2 ? '#ffd0ea' : '#c8ffee', 3, 0.82);
    }
    ctx.restore();
  }

  function drawSpread(ctx, L) {
    const front = spreadFront(L);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const residual = L >= 99 ? 0.16 : front > 0 ? 0.3 : 0;
    const rf = Math.min(front, 30) * ts;
    if (L < 99 && front > 0) {
      const prog = clamp((L - M.TOUCH) / (M.SPREAD1 - M.TOUCH), 0, 1);
      // coroa que avança
      const g = ctx.createRadialGradient(C.x, C.y, Math.max(0, rf - 150), C.x, C.y, rf + 30);
      g.addColorStop(0, 'rgba(120,255,220,0)'); g.addColorStop(0.78, `rgba(150,255,230,${0.34 * (1 - prog * 0.65)})`); g.addColorStop(0.9, `rgba(255,170,220,${0.22 * (1 - prog * 0.7)})`); g.addColorStop(1, 'rgba(255,170,220,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(C.x, C.y, rf + 30, 0, TAU); ctx.fill();
    }
    if (residual > 0) {
      const R = (L >= 99 ? 16 : Math.min(rf, 18 * ts)) + 1;
      const g = ctx.createRadialGradient(C.x, C.y, 0, C.x, C.y, R);
      g.addColorStop(0, `rgba(150,230,255,${residual})`); g.addColorStop(0.6, `rgba(110,150,255,${residual * 0.4})`); g.addColorStop(1, 'rgba(100,120,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawRunes(ctx, L) {
    const front = spreadFront(L);
    const lit = L >= 99 ? 0.28 : clamp((front - RUNE_R) / 4, 0, 1) * 0.9;
    const wing = L < 99 ? smooth((L - M.WINGS) / 0.5) * (1 - smooth((L - (M.WINGS + 2.4)) / 1.4)) : 0;
    const a0 = 0.1 + lit + wing * 0.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const R = RUNE_R * ts;
    const spin = (L >= 99 ? nowT : L) * 0.05;
    ctx.globalAlpha = Math.min(1, a0 * 0.5); ctx.strokeStyle = '#8fe8ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(C.x, C.y, R * 0.98, R * 0.98 * 0.82, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < RUNES; i++) {
      const ang = i * TAU / RUNES + spin;
      const x = C.x + Math.cos(ang) * R, y = C.y + Math.sin(ang) * R * 0.82;
      const tw = 0.7 + 0.3 * Math.sin(nowT * 2 + i * 1.7);
      ctx.globalAlpha = Math.min(1, a0 * tw);
      ctx.strokeStyle = i % 3 === 0 ? '#ffc4e4' : '#aaf8e6'; ctx.lineWidth = 3;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, 9, 0.5, 5.8); ctx.stroke(); }          // crescente
      else if (i % 3 === 1) { ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 0); ctx.lineTo(0, 9); ctx.lineTo(-6, 0); ctx.closePath(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.moveTo(-6, -3); ctx.lineTo(6, -3); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawLilies(ctx, L) {
    const front = spreadFront(L);
    const G0 = glows;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of decor.lilies) {
      const wx = C.x + l.x * ts, wy = C.y + l.y * ts;
      if (!G.Camera.sees(wx, wy, 40)) continue;
      const lit = L >= 99 ? 0.75 : clamp((front - l.d) / 2.2, 0, 1);
      const a = 0.1 + 0.9 * lit;
      const tw = 0.75 + 0.25 * Math.sin(nowT * 1.6 + l.seed * 20);
      const key = ['mint', 'pink', 'cyan', 'violet'][l.hue];
      ctx.globalAlpha = a * tw * 0.8;
      const sz = 20 + 10 * lit;
      ctx.drawImage(G0[key], wx - sz, wy - sz * 0.8, sz * 2, sz * 1.6);
      ctx.globalAlpha = Math.min(1, 0.4 + lit * 0.6);
      ctx.fillStyle = FLOWER[l.hue];
      ctx.fillRect(sn(wx) - 2, sn(wy) - 2, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sn(wx), sn(wy) - 2, 2, 2);
    }
    ctx.restore();
  }

  function drawColumn(ctx, L) {
    const k = columnK(L);
    if (k < 0.01) return;
    const rise = smooth((L - M.RISE0) / 0.9);
    const w = lerp(120, 56, smooth((L - M.EMERGE) / 1.8)) * (0.8 + 0.2 * rise);
    const hgt = 640 * rise;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(C.x - w, 0, C.x + w, 0);
    g.addColorStop(0, 'rgba(160,255,230,0)'); g.addColorStop(0.5, `rgba(245,255,252,${0.8 * k})`); g.addColorStop(1, 'rgba(255,190,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(C.x - w, C.y - hgt, w * 2, hgt);
    const g2 = ctx.createRadialGradient(C.x, C.y, 4, C.x, C.y, w * 1.9);
    g2.addColorStop(0, `rgba(255,255,255,${0.85 * k})`); g2.addColorStop(0.5, `rgba(160,255,225,${0.3 * k})`); g2.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(C.x, C.y, w * 1.9, w * 1.55, 0, 0, TAU); ctx.fill();
    // faíscas subindo
    for (let i = 0; i < 26; i++) {
      const t = ((L * 0.7 + hash(i, 1, 61)) % 1);
      const x = C.x + (hash(i, 2, 61) - 0.5) * w * 1.6, y = C.y - t * hgt;
      ctx.globalAlpha = k * (1 - t) * 0.9;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#a6ffe4';
      ctx.fillRect(sn(x), sn(y), 2 + (i % 3 === 0 ? 2 : 0), 2 + (i % 3 === 0 ? 2 : 0));
    }
    ctx.restore();
  }

  function drawFloor(ctx) {
    if (!C || !built) return;
    const L = Lt;
    nowT = performance.now() / 1000;
    drawWater(ctx, L);
    // ilhotas, folhas e borda (células)
    const view = cellView();
    if (view) {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(decor.cv, view.sx, view.sy, view.sw, view.sh, view.dx, view.dy, view.sw * PX, view.sh * PX);
      ctx.restore();
    }
    drawRipples(ctx, L);
    drawSpread(ctx, L);
    drawRunes(ctx, L);
    drawLilies(ctx, L);
    drawFeatherReflection(ctx, L);
  }

  /* ================= objetos (ordem por Y) ================= */
  function drawFeather(ctx, fp, reflect) {
    const W = featherSpr.width * PX, H = featherSpr.height * PX;
    ctx.save();
    ctx.translate(fp.x, reflect ? C.y + (C.y - fp.y) * 0.5 : fp.y);
    if (reflect) ctx.scale(1, -0.5);
    ctx.rotate(fp.rot);
    ctx.globalAlpha = (reflect ? 0.28 : 1) * fp.a;
    ctx.imageSmoothingEnabled = false;
    const sc = 1 - 0.35 * smooth(fp.flat);
    ctx.scale(sc, sc * (1 - 0.5 * smooth(fp.flat)));
    ctx.drawImage(featherSpr, -W / 2, -H / 2, W, H);
    ctx.restore();
  }
  function drawFeatherReflection(ctx, L) {
    const fp = featherPos(L);
    if (!fp || fp.z < 6) return;
    drawFeather(ctx, fp, true);
  }

  function pillarPos(i) {
    const p = PILLARS[i];
    return { x: C.x + (p[0] + 1) * ts, y: C.y + (p[1] + 1.8) * ts };
  }
  function drawCrystal(ctx, i, L) {
    const p = pillarPos(i), W = crystalSpr.width * PX, H = crystalSpr.height * PX;
    const front = spreadFront(L);
    const lit = L >= 99 ? 0.8 : clamp((front - Math.hypot(PILLARS[i][0], PILLARS[i][1])) / 3, 0, 1);
    const pulse = 0.8 + 0.2 * Math.sin(nowT * 1.7 + i * 1.9);
    // reflexo
    ctx.save();
    ctx.globalAlpha = 0.22; ctx.imageSmoothingEnabled = false;
    ctx.translate(p.x, p.y - 4); ctx.scale(1, -0.5);
    ctx.drawImage(crystalSpr, -W / 2, -H, W, H);
    ctx.restore();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(crystalSpr, p.x - W / 2, p.y - H + 4, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.12 + 0.55 * lit) * pulse;
    const gl = glows[i % 2 ? 'violet' : 'cyan'];
    ctx.drawImage(gl, p.x - 70, p.y - H * 0.7 - 50, 140, 130);
    ctx.restore();
  }

  function waveSprite(ctx, L) {
    const ps = pose(L);
    if (!ps.vis || !anim) return;
    const wy = C.y + 6;
    const feetY = C.y + ps.dip - ps.lift;
    drawColumn(ctx, L);
    // reflexo dela na água
    ctx.save();
    ctx.beginPath(); ctx.rect(C.x - 500, wy, 1000, 700); ctx.clip();
    ctx.globalAlpha = 0.26;
    ctx.translate(C.x, wy); ctx.scale(1, -0.55); ctx.translate(-C.x, -wy);
    anim.draw(ctx, C.x, feetY + (L > M.EMERGE + 1.9 ? 0 : 0));
    ctx.restore();
    ctx.save();
    if (ps.clip) { ctx.beginPath(); ctx.rect(C.x - 600, C.y - 2400, 1200, 2400 + 6); ctx.clip(); }
    anim.draw(ctx, C.x, feetY);
    ctx.restore();
    // água escorrendo
    if (L > M.EMERGE && L < M.EMERGE + 3.6) {
      const k = L < M.EMERGE + 1.9 ? 1 : 1 - (L - M.EMERGE - 1.9) / 1.7;
      ctx.save();
      ctx.globalAlpha = 0.5 * Math.max(0, k); ctx.fillStyle = '#d8fff4';
      for (let i = 0; i < 12; i++) {
        const hx = C.x + (hash(i, 3, 91) - 0.5) * 90, hv = hash(i, 4, 91);
        const t = (L * 1.4 + hv * 3) % 1;
        const y0 = feetY - 20 - hv * 40, y1 = Math.min(wy, y0 + 20 + t * 110);
        ctx.fillRect(sn(hx), sn(y0 + t * 50), 2, Math.max(2, Math.min(12, y1 - y0 - t * 50)));
      }
      ctx.restore();
    }
    // marolas ao redor do corpo
    if (ps.clip || L < M.EMERGE + 2.8) {
      const u = L < M.EMERGE + 1.9 ? 1 : 1 - (L - M.EMERGE - 1.9) / 0.9;
      ctx.save(); ctx.strokeStyle = '#e8fff8'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const rx = 40 + i * 20 + 10 * Math.sin(L * 3 + i), ry = 10 + i * 5;
        ctx.globalAlpha = Math.max(0, (0.8 - i * 0.22) * u);
        ctx.beginPath(); ctx.ellipse(C.x, wy, rx, ry, 0, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawables() {
    if (!C || !built) return [];
    const L = Lt, cam = G.Camera, out = [];
    for (let i = 0; i < 4; i++) {
      const p = pillarPos(i);
      if (!cam.sees(p.x, p.y - 60, 110)) continue;
      out.push({ y: p.y, draw: ctx => drawCrystal(ctx, i, L) });
    }
    if (L < 99) {
      if (pose(L).vis) out.push({ y: C.y + 4, draw: ctx => waveSprite(ctx, L) });
      const fp = featherPos(L);
      if (fp) out.push({ y: C.y + 900, draw: ctx => drawFeather(ctx, fp, false) });
    }
    return out;
  }

  /* ================= luz, aurora e título (espaço de tela) ================= */
  const fogBlobs = [[0.15, 0.72, 0.5, 0.05], [0.5, 0.86, 0.6, 0.07], [0.85, 0.66, 0.5, 0.05], [0.3, 0.38, 0.45, 0.03], [0.74, 0.3, 0.5, 0.03]];
  function titleLines() {
    if (titleCache) return titleCache;
    const tr = s => (G.T ? G.T(s) : s);
    titleCache = { name: 'CRESSELIA', sub: tr('Guardiana de los Sueños') };
    return titleCache;
  }
  function spaced(ctx, txt, cx, y, gap) {
    let tot = 0;
    const ws = [];
    for (const ch of txt) { const w = ctx.measureText(ch).width; ws.push(w); tot += w + gap; }
    tot -= gap;
    let x = cx - tot / 2, i = 0;
    ctx.textAlign = 'left';
    for (const ch of txt) { ctx.fillText(ch, x, y); x += ws[i++] + gap; }
  }
  function drawLight(ctx, w, h) {
    if (!C || !built || !G.Camera) return;
    const L = Lt, cam = G.Camera;
    const now = performance.now() / 1000;
    lastLight = now;
    ctx.save();
    // noite
    ctx.fillStyle = 'rgba(3,5,26,0.2)';
    ctx.fillRect(0, 0, w, h);
    // aurora no céu (sobe pela tela)
    const ak = auroraK(L);
    const wingsK = L >= 99 ? 0 : smooth((L - M.WINGS) / 0.8) * (1 - 0.4 * smooth((L - M.TITLE1) / 1.5));
    const topH = Math.ceil(h * (0.5 + 0.26 * wingsK));
    if (ak > 0.01) {
      if (!scrCv) scrCv = mk(8, 8);
      if (scrCv.width !== Math.ceil(w) || scrCv.height !== topH) { scrCv.width = Math.ceil(w); scrCv.height = topH; }
      const sx = scrCv.getContext('2d');
      sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, scrCv.width, topH);
      drawAurora(sx, 0, 0, w, topH * 0.82, now, ak * 0.9, Math.max(10, Math.round(w / 90)), SKY_BANDS);
      sx.globalCompositeOperation = 'destination-in';
      const mg = sx.createLinearGradient(0, 0, 0, topH);
      mg.addColorStop(0, 'rgba(0,0,0,0.25)'); mg.addColorStop(0.35, 'rgba(0,0,0,1)'); mg.addColorStop(0.75, 'rgba(0,0,0,0.8)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      sx.fillStyle = mg; sx.fillRect(0, 0, scrCv.width, topH);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(scrCv, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
    // névoa baixa
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < fogBlobs.length; i++) {
      const f = fogBlobs[i];
      const x = ((f[0] * w + Math.sin(now * 0.07 + i * 2) * w * 0.08 - cam.x * cam.scale * 0.1) % (w * 1.4) + w * 1.4) % (w * 1.4) - w * 0.2;
      const y = f[1] * h + Math.sin(now * 0.11 + i) * h * 0.02, r = w * f[2];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(150,170,255,${f[3]})`); g.addColorStop(1, 'rgba(150,170,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // brilho em volta da Cresselia
    const ps = pose(L);
    if (ps.vis) {
      const lx = (C.x - cam.left()) * cam.scale, ly = (C.y - ps.lift - 36 - cam.top()) * cam.scale;
      const k = smooth((L - M.EMERGE) / 1.2) * (1 - 0.45 * smooth((L - M.TITLE1) / 1.5));
      const rr = (190 + 90 * wingsK) * cam.scale;
      const g = ctx.createRadialGradient(lx, ly, 6, lx, ly, rr);
      g.addColorStop(0, `rgba(190,255,235,${0.28 * k})`); g.addColorStop(0.5, `rgba(255,170,220,${0.1 * k})`); g.addColorStop(1, 'rgba(120,255,220,0)');
      ctx.fillStyle = g; ctx.fillRect(lx - rr, ly - rr, rr * 2, rr * 2);
    }
    // brilho da pluma
    const fp = featherPos(L);
    if (fp && fp.a > 0.02) {
      const fx = (fp.x - cam.left()) * cam.scale, fy = (fp.y - cam.top()) * cam.scale, rr = 70 * cam.scale;
      const g = ctx.createRadialGradient(fx, fy, 2, fx, fy, rr);
      g.addColorStop(0, `rgba(220,255,245,${0.45 * fp.a})`); g.addColorStop(1, 'rgba(160,255,230,0)');
      ctx.fillStyle = g; ctx.fillRect(fx - rr, fy - rr, rr * 2, rr * 2);
    }
    // clarão das asas: faixas de aurora varrem a tela
    if (L < 99 && L >= M.WINGS && L < M.WINGS + 2.2) {
      const u = (L - M.WINGS) / 2.2, a = Math.sin(u * Math.PI);
      for (let s = -1; s <= 1; s += 2) {
        const cx = w / 2, cy = h * 0.46;
        const xe = cx + s * (w * 0.08 + w * 0.7 * easeOut(u * 1.2));
        const g = ctx.createLinearGradient(cx, cy, xe, cy - h * 0.2);
        g.addColorStop(0, `rgba(255,255,255,${0.4 * a})`); g.addColorStop(0.4, `rgba(150,255,225,${0.3 * a})`); g.addColorStop(0.75, `rgba(255,150,210,${0.2 * a})`); g.addColorStop(1, 'rgba(255,150,210,0)');
        ctx.strokeStyle = g; ctx.lineWidth = h * 0.05 * (1 - u * 0.4); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.bezierCurveTo(cx + s * w * 0.18, cy + h * 0.04, xe - s * w * 0.12, cy - h * 0.2, xe, cy - h * 0.22 * (0.4 + u));
        ctx.stroke();
      }
    }
    ctx.restore();
    // vinheta
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(2,3,16,0)'); vg.addColorStop(1, 'rgba(2,3,16,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    // título
    if (L < 99 && L >= M.TITLE0 && L < M.TITLE1 + 0.8) {
      const a = smooth((L - M.TITLE0) / 0.7) * (1 - smooth((L - M.TITLE1) / 0.7));
      const T = titleLines();
      const cy = h * 0.2, sz = Math.max(26, Math.min(58, w * 0.055));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textBaseline = 'alphabetic';
      ctx.font = G.font(800, sz);
      ctx.shadowColor = '#7dffd8'; ctx.shadowBlur = 22;
      ctx.fillStyle = '#f2fff9';
      spaced(ctx, T.name, w / 2, cy, sz * 0.22);
      ctx.shadowColor = '#ff9ed0'; ctx.shadowBlur = 14;
      ctx.font = G.font(600, Math.max(13, sz * 0.36));
      ctx.fillStyle = '#ffd6ec';
      spaced(ctx, T.sub, w / 2, cy + sz * 0.7, 4);
      ctx.shadowBlur = 0;
      // crescente decorativo
      ctx.strokeStyle = 'rgba(200,255,238,0.8)'; ctx.lineWidth = 2;
      const mw = Math.min(w * 0.18, 150);
      ctx.beginPath(); ctx.moveTo(w / 2 - mw, cy - sz * 1.05); ctx.lineTo(w / 2 - 16, cy - sz * 1.05);
      ctx.moveTo(w / 2 + 16, cy - sz * 1.05); ctx.lineTo(w / 2 + mw, cy - sz * 1.05); ctx.stroke();
      ctx.beginPath(); ctx.arc(w / 2, cy - sz * 1.05, 9, 0.7, 5.6); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars, pillarTiles, islets,
    drawFloor, drawables, drawLight,
    get active() { return !!C; },
    get center() { return C; }
  };
})();
