/* ============ genesis-fx.js — O Círculo da Origem (arena do Arceus) ============
 * "O Primeiro Traço": a arena ainda não existe quando a cena começa. Uma plataforma pequena e
 * lisa flutua no vazio; a presença do Arceus desenha o resto, em camadas — luz, linhas, cor.
 *
 * Entrada (tempos em M, segundos depois do teletransporte):
 *   silêncio, as estrelas piscam uma vez e se apagam → um ponto dourado vira um oval de luz que
 *   pulsa → uma linha dourada sobe até a borda e fecha o contorno → círculos e marcas de mapa
 *   celeste, constelações incompletas → a cor entra em faixas e em mosaicos (água, mato, pedra,
 *   céu), 18 gemas dos tipos se acendem, surge um horizonte → o oval se abre em quatro segmentos
 *   e o Arceus aparece em silhueta, ganha cor, inclina a cabeça e as linhas se alinham → ele
 *   desce; ao tocar o piso a plataforma se completa (onda, impacto grave, contorno fecha) → a
 *   câmera sobe e mostra o círculo inteiro, as constelações viram um símbolo e se desfazem →
 *   o oval se fecha, título, luta.
 *
 * Tudo é procedural, em células de G.Sprites.PX píxeis, e função do tempo local L (pular a cena
 * = mudar L). O region-boss.js só chama: prepare · start · tick · camTarget · bars · drawFloor ·
 * drawables · drawLight · final · stop. A linha do tempo está em M.
 */
G.GenesisFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const easeOut = u => { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
  const easeInOut = u => { u = clamp(u, 0, 1); return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
  /** Progresso 0..1 de L entre a e b (a cena acabada = 1). */
  const prog = (L, a, b) => (L >= 99 ? 1 : clamp((L - a) / (b - a), 0, 1));
  /** Pico 0..1 que sobe rápido em p e cai em ~dur s (pulsos). */
  const pulseAt = (L, p, dur) => (L >= 99 || L < p ? 0 : Math.exp(-(L - p) * 3 / dur));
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
  const mix32 = (a, b, t) => {
    const r = lerp(a & 255, b & 255, t), g = lerp((a >> 8) & 255, (b >> 8) & 255, t), bl = lerp((a >> 16) & 255, (b >> 16) & 255, t);
    return (((255 << 24) | (Math.round(bl) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0);
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)] / 16 - 0.47;

  /* ---------------- geometria (em células; 1 tile = 16 células = 32 px) ---------------- */
  const TC = 16;
  const HC = 368, TEX = HC * 2;   // textura do piso: centro e lado
  const R_S = 8 * TC;             // plataforma pequena (o "círculo da origem")
  const R_F = 22.5 * TC;          // arena completa (= ARENA_R - 1.5, onde o mundo põe a parede)
  const PL_Y = 5.5 * TC;          // os jogadores ficam ao sul do centro
  const HOV = 84;                 // altura do Arceus sobre o piso (px)

  /* ---------------- paletas ---------------- */
  const GOLD = ['#6a4812', '#b07a1c', '#e8b23e', '#ffd978', '#fff2c0', '#ffffff'];
  const SLATE = ['#0d0e18', '#13152a', '#191c34', '#20243f', '#292e4c', '#343a5c', '#464d74'].map(h => u32(h));
  const RAMPS = [   // 0 água · 1 mato · 2 pedra lisa · 3 céu estrelado · 4 ametista
    ['#071a44', '#0c2e66', '#124a8e', '#1f6cb8', '#4a9ee0', '#9ad4f4', '#f0fbff'],
    ['#07231a', '#0d3d28', '#155c3a', '#1f7d4a', '#3ea35c', '#86cf74', '#d9f5b8'],
    ['#262838', '#343650', '#464a6c', '#60658e', '#8a90b4', '#bcc2dc', '#eef0fa'],
    ['#04051a', '#0a0c36', '#161456', '#271c78', '#3c2a9c', '#6a46c8', '#c8b4ff'],
    ['#180a30', '#2a1252', '#451c80', '#6830b0', '#9150d8', '#c590f4', '#f2dcff']
  ].map(r => r.map(h => u32(h)));
  const TYPE_COL = ['#d8d8c0', '#f2542d', '#3d7dfa', '#fcd534', '#5ec04a', '#7de6f0', '#c03028', '#b050b8', '#d8b058',
    '#a890f0', '#f85888', '#a8b820', '#c8b038', '#8a68c0', '#7a48fa', '#8a6a58', '#b8b8d8', '#ee99ac'];
  const OVAL = ['#fffdf0', '#fff0b8', '#ffdc78', '#f4b840', '#c88418', '#7a4a0a'].map(h => u32(h));

  /* ---------------- linha do tempo (s depois do teletransporte) ---------------- */
  const M = {
    BLINK0: 0.5, BLINK1: 1.25,         // as estrelas piscam uma vez
    DOT: 1.3, OVAL1: 3.0,              // ponto dourado → oval
    PULSE1: 3.3, PULSE2: 4.4,          // dois pulsos
    LINE0: 4.9, HIT: 5.6, CLOSE: 7.2,  // a linha sobe, parte-se em duas e fecha o contorno
    RING0: 7.5, RING_STEP: 0.42,
    SPOKE0: 9.0, SPOKE1: 10.0,
    STAR0: 9.8, STAR1: 10.9,
    CONST0: 9.4,                       // constelações incompletas
    WASH0: 10.8,                       // faixas de cor (4 × 0,7 s)
    PATCH0: 11.0, PATCH_STEP: 0.38,    // mosaicos
    GEM0: 12.3, GEM_STEP: 0.07,
    HORIZON0: 12.8, HORIZON1: 14.6,
    OPEN: 14.8, OPEN1: 16.6,           // o oval se abre em quatro
    COLOR0: 16.0, COLOR1: 17.2,        // a silhueta ganha cor
    NOD0: 17.4, NOD1: 18.3,            // inclina a cabeça
    ALIGN0: 17.7, ALIGN1: 18.6,        // as linhas se alinham
    DESC0: 18.7, TOUCH: 21.6,          // desce; a sombra toca o piso
    EXPAND0: 21.6, EXPAND1: 23.5,      // a plataforma se completa
    COMPLETE: 23.5,
    ZOOM0: 20.6, ZOOM1: 23.2, ZOOM_HOLD: 25.0,
    SYMBOL0: 23.6, SYMBOL1: 25.2, DISSOLVE1: 26.0,
    OVAL_OFF0: 25.0, OVAL_OFF1: 25.9,
    TITLE0: 25.8, TITLE1: 28.0,
    BACK: 26.6,
    END: 28.2
  };
  const RINGS = [   // r (células), tracejado [traço, vão], alfa
    { r: 30, dash: 0, gap: 0, a: 0.85 },
    { r: 46, dash: 4, gap: 3, a: 0.65 },
    { r: 94, dash: 0, gap: 0, a: 0.75 },
    { r: 115, dash: 2, gap: 5, a: 0.6 }
  ];
  const OUTER = [   // anéis que só existem depois da onda
    { r: 168, dash: 0, gap: 0, a: 0.4 },
    { r: 234, dash: 0, gap: 0, a: 0.45 },
    { r: 272, dash: 4, gap: 4, a: 0.4 },
    { r: 330, dash: 0, gap: 0, a: 0.34 }
  ];

  let ts = 32, C = null, Lt = 99, nowT = 0, anim = null, built = null;
  let baseCv = null, baseDone = 0, finalCv = null, winCv = null, winCx = null, mCv = null, mCx = null;
  let patches = null, titleCache = null, skyLay = null, darkCv = null, sprCv = null, haloCv = null, ovCv = null, ovImg = null;
  let glints = null, tintCv = null, linesCv = null;
  const frontT = rc => M.EXPAND0 + (M.EXPAND1 - M.EXPAND0) * (1 - Math.pow(1 - clamp((rc - R_S) / (R_F - R_S), 0, 1), 1 / 2.2));
  const radiusNow = L => (L >= 99 ? R_F : R_S + (R_F - R_S) * (1 - Math.pow(1 - prog(L, M.EXPAND0, M.EXPAND1), 2.2)));

  /* ================= texturas ================= */
  /** Piso liso: ardósia violeta quase sem cor, com difusão por pontilhado e borda em degraus. */
  function buildBase(y0, y1) {
    if (!baseCv) baseCv = mk(TEX, TEX);
    const cx = baseCv.getContext('2d');
    const img = cx.getImageData(0, y0, TEX, y1 - y0), d = new Uint32Array(img.data.buffer);
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < TEX; x++) {
        const dx = x - HC + 0.5, dy = y - HC + 0.5, r = Math.hypot(dx, dy);
        if (r > R_F) continue;
        let v = 2.3 + (fbm(x / 34, y / 34, 11) - 0.5) * 2.0 - r / R_F * 0.55 + 0.16 * Math.sin(r * 0.11) + 0.9 * Math.max(0, 1 - r / 90);
        const h = hash(x, y, 3);
        if (h > 0.985) v += 1.2;
        let i = clamp(Math.floor(v + bay(x, y) * 0.9), 0, 6);
        let col = SLATE[i];
        if (r > R_F - 1) col = u32('#05060c');
        else if (r > R_F - 3) col = u32('#0b0c18');
        else if (r > R_F - 5) col = SLATE[6];
        else if (r > R_F - 7) col = SLATE[5];
        else if (r > R_F - 9) col = SLATE[1];
        d[(y - y0) * TEX + x] = col;
      }
    }
    cx.putImageData(img, 0, y0);
  }

  /** Índice (0–6) da textura `kind` na célula (x, y). */
  function texIdx(kind, x, y) {
    const b = bay(x, y);
    if (kind === 0) {           // água: ondas largas e brilhos
      const w = fbm(x / 26, y / 8, 5), band = 0.5 + 0.5 * Math.sin(y * 0.42 + w * 6 + x * 0.05);
      let v = 1.2 + band * 3.0 + w * 0.9;
      if (band > 0.93) v = 5;
      if (hash(x, y, 17) > 0.988) v = 6;
      return clamp(Math.floor(v + b * 0.8), 0, 6);
    }
    if (kind === 1) {           // mato: base escura com tufos de lâminas
      let v = 1 + fbm(x / 10, y / 10, 21) * 2.4;
      const gx = Math.floor(x / 7), gy = Math.floor(y / 6);
      const tx = gx * 7 + 1 + Math.floor(hash(gx, gy, 23) * 4), ty = gy * 6 + 3 + Math.floor(hash(gx, gy, 24) * 3);
      if (hash(gx, gy, 25) > 0.25) {
        const dx = x - tx, dy = ty - y;
        if (dx === 0 && dy >= 0 && dy <= 3) v = dy === 3 ? 5 : dy === 2 ? 4 : 3;
        else if (Math.abs(dx) === 1 && dy >= 0 && dy <= 1) v = dy === 1 ? 4 : 3;
        if (dx === 0 && dy === 4 && hash(gx, gy, 26) > 0.86) v = 6;      // florzinha
      }
      return clamp(Math.floor(v + b * 0.6), 0, 6);
    }
    if (kind === 2) {           // pedra lisa: brilho em diagonal e uma ou outra rachadura fina
      let v = 2.7 + 0.9 * fbm(x / 40, y / 40, 31) + 0.5 * Math.sin((x + y) / 55);
      if (Math.abs(fbm(x / 16, y / 16, 7) - 0.5) < 0.012) v = 0.4;
      return clamp(Math.floor(v + b * 0.7), 0, 6);
    }
    if (kind === 3) {           // céu estrelado com nebulosa
      let v = 0.4 + 3 * fbm(x / 48, y / 48, 41);
      if (fbm(x / 22 + 3, y / 22, 43) > 0.62) v += 1.6;
      const h = hash(x, y, 47);
      if (h > 0.986) v = 6; else if (h > 0.972) v = 4.4;
      return clamp(Math.floor(v + b * 0.5), 0, 6);
    }
    // ametista: facetas (voronoi) com arestas claras
    const cs = 11, gx = Math.floor(x / cs), gy = Math.floor(y / cs);
    let f1 = 1e9, f2 = 1e9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cxn = gx + i, cyn = gy + j;
      const px = (cxn + hash(cxn, cyn, 51)) * cs, py = (cyn + hash(cxn, cyn, 52)) * cs;
      const dd = Math.hypot(x - px, y - py);
      if (dd < f1) { f2 = f1; f1 = dd; id = hash(cxn, cyn, 53); } else if (dd < f2) f2 = dd;
    }
    let v = 1.3 + id * 3.4;
    if (f2 - f1 < 1.1) v = 5.2;
    return clamp(Math.floor(v + b * 0.4), 0, 6);
  }

  /** Mosaicos: setores de anel com borda irregular. Cada um tem a textura "de experiência" (kT) e a final (kF). */
  const PA_A = [[0, 2], [1, 3], [3, 4], [2, 0], [4, 1], [0, 3]];
  const PA_B = [2, 0, 2, 1, 2, 3, 2, 4, 2, 0];
  const PA_C = [2, 2, 0, 2, 1, 2, 3, 2, 2, 4, 2, 1, 2, 0];
  function patchDefs() {
    const out = [];
    for (let i = 0; i < 6; i++) out.push({ ring: 0, a: -Math.PI / 2 + Math.PI / 6 + i * TAU / 6, span: 0.72, r0: 54, r1: 88, kT: PA_A[i][0], kF: PA_A[i][1], s: 60 + i });
    for (let i = 0; i < 10; i++) out.push({ ring: 1, a: -Math.PI / 2 + 0.31 + i * TAU / 10, span: 0.4, r0: 144, r1: 224, kT: -1, kF: PA_B[i], s: 80 + i });
    for (let i = 0; i < 14; i++) out.push({ ring: 2, a: -Math.PI / 2 + 0.2 + i * TAU / 14, span: 0.29, r0: 288, r1: 338, kT: -1, kF: PA_C[i], s: 100 + i });
    return out;
  }
  function buildPatch(p) {
    const inside = (x, y) => {
      const r = Math.hypot(x, y);
      let da = Math.atan2(y, x) - p.a;
      da = ((da % TAU) + TAU + Math.PI) % TAU - Math.PI;
      const nr = (fbm(x / 9, y / 9, p.s) - 0.5) * 6, nj = (fbm(x / 7 + 9, y / 7, p.s + 3) - 0.5) * 7;
      return r + nr > p.r0 && r + nr < p.r1 && Math.abs(da) * r + nj < p.span / 2 * r;
    };
    // caixa envolvente por amostragem do contorno
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const r of [p.r0 - 8, p.r1 + 8]) {
      for (let k = 0; k <= 24; k++) {
        const a = p.a + (k / 24 - 0.5) * (p.span + 0.12);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    p.x0 = Math.floor(x0) - 2; p.y0 = Math.floor(y0) - 2; p.w = Math.ceil(x1) - p.x0 + 3; p.h = Math.ceil(y1) - p.y0 + 3;
    const mask = new Uint8Array(p.w * p.h);
    for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) mask[j * p.w + i] = inside(p.x0 + i + 0.5, p.y0 + j + 0.5) ? 1 : 0;
    const at = (i, j) => (i < 0 || j < 0 || i >= p.w || j >= p.h) ? 0 : mask[j * p.w + i];
    const slate = SLATE[3];
    const make = (kind, calm) => {
      const px = new Uint32Array(p.w * p.h);
      for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
        if (!mask[j * p.w + i]) continue;
        let idx = texIdx(kind, p.x0 + i + HC, p.y0 + j + HC);
        // bisel: luz em cima/esquerda, sombra embaixo/direita, contorno escuro por fora
        if (!at(i, j - 1) || !at(i - 1, j)) idx = Math.min(6, idx + 2);
        else if (!at(i, j + 1) || !at(i + 1, j)) idx = Math.max(0, idx - 2);
        let col = RAMPS[kind][idx];
        if (calm) col = mix32(col, slate, kind === 2 ? 0.62 : 0.5);
        px[j * p.w + i] = col;
      }
      return px;
    };
    p.pxF = make(p.kF, true);
    p.pxT = p.kT >= 0 ? make(p.kT, false) : null;
    p.rank = new Float32Array(p.w * p.h);
    for (let n = 0; n < p.rank.length; n++) p.rank[n] = hash(n % p.w, (n / p.w) | 0, p.s);
    const cv = px => {
      const c = mk(p.w, p.h), x = c.getContext('2d'), im = x.createImageData(p.w, p.h);
      new Uint32Array(im.data.buffer).set(px);
      x.putImageData(im, 0, 0);
      return c;
    };
    p.cvF = cv(p.pxF);
    p.cvT = p.pxT ? cv(p.pxT) : null;
    // instante em que aparece
    const i = p.s % 20;
    if (p.ring === 0) { p.tT = M.PATCH0 + (p.s - 60) * M.PATCH_STEP; p.tF = p.tT + 2.3; }
    else { p.tT = 0; p.tF = frontT(p.r0 + (p.r1 - p.r0) * 0.3) + hash(i, 5, 9) * 0.35 - 0.2; }
  }
  function buildPatches() {
    if (patches) return;
    patches = patchDefs();
    for (const p of patches) buildPatch(p);
  }
  /** Desenha `k` (0–1) do mosaico, ponto a ponto (rank = ordem do pontilhado). Os passos intermediários ficam em cache. */
  const DSTEPS = 12;
  function ditherStep(p, which, st) {
    const key = which * 100 + st;
    if (!p.dc) p.dc = {};
    if (p.dc[key]) return p.dc[key];
    const px = which ? p.pxF : p.pxT, c = mk(p.w, p.h);
    const x = c.getContext('2d'), im = x.createImageData(p.w, p.h), d = new Uint32Array(im.data.buffer), kk = st / DSTEPS;
    for (let n = 0; n < px.length; n++) if (p.rank[n] < kk) d[n] = px[n];
    x.putImageData(im, 0, 0);
    return (p.dc[key] = c);
  }
  function drawDither(cx, p, which, k) {
    const px = which ? p.pxF : p.pxT, cv = which ? p.cvF : p.cvT;
    if (!px || k <= 0) return;
    const st = Math.floor(clamp(k, 0, 1) * DSTEPS);
    if (st >= DSTEPS) { cx.drawImage(cv, p.x0, p.y0); return; }
    if (st <= 0) return;
    cx.drawImage(ditherStep(p, which, st), p.x0, p.y0);
  }
  /** Prepara todos os passos do pontilhado de alguns mosaicos (um grupo por fotograma). */
  function warmDither(from, to) {
    if (!patches) return;
    for (let i = from; i < Math.min(to, patches.length); i++) {
      const p = patches[i];
      if (p.dw) continue;
      for (let st = 1; st < DSTEPS; st++) { if (p.pxT) ditherStep(p, 0, st); ditherStep(p, 1, st); }
      p.dw = true;
    }
  }
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    return [
      () => { if (baseDone < 1) { buildBase(0, HC); baseDone = 1; } },
      () => { if (baseDone < 2) { buildBase(HC, TEX); baseDone = 2; } },
      () => buildPatches(),
      () => { buildTint(); buildLines(); },
      () => { if (!winCv) { winCv = mk(8, 8); winCx = winCv.getContext('2d'); mCv = mk(8, 8); mCx = mCv.getContext('2d'); } },
      () => warmDither(0, 6), () => warmDither(6, 14), () => warmDither(14, 22), () => warmDither(22, 30),
      () => buildFinal()
    ];
  }
  function prepare(tsPx) { for (const s of prepareSteps(tsPx)) s(); }

  function start(center) {
    ts = G.Tiles.T * PX;
    prepare(ts);
    C = { x: center.x, y: center.y };
    Lt = 0; nowT = performance.now() / 1000;
    built = true; titleCache = null; bb = null; bbFrames = 0;
    const im = G.Sprites.animMeta(493, 'Idle');           // mesma escala que o inimigo (enemy.js bossScale)
    anim = new G.Sprites.Animator(493, clamp(Math.round(110 / ((im ? im.ay : 30) * PX) * 2) / 2, 1, 2));
    anim.dir = 0;
    anim.loop('Idle', 1);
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

  /* ================= o corpo do Arceus ================= */
  let bb = null, bbFrames = 0;     // caixa real do corpo (o quadro tem muita margem transparente)
  function body() {
    const m = anim && G.Sprites.animMeta(493, anim.cur);
    const k = PX * (anim ? anim.scale : 1);
    if (!m) return { sw: 64, sh: 96, up: 48, k };
    if (bb) return { sw: bb.sw, sh: bb.sh, up: bb.up, k, m };
    return { sw: m.w * k * 0.6, sh: m.h * k * 0.55, up: (m.ay - m.h * 0.32) * k, k, m };
  }
  /** Mede, no quadro desenhado em sprCv, a área ocupada; une os quadros do Idle até ficar estável. */
  function measureBody(sx, w, h, pad, m, k) {
    const s = anim && anim._sheet;
    if (bbFrames > 60 || !(s && s.ready && s.img && s.img.naturalWidth)) return;
    bbFrames++;
    const d = sx.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < x0) return;
    const ay = pad + m.ay * k;
    if (bb) { bb.x0 = Math.min(bb.x0, x0); bb.x1 = Math.max(bb.x1, x1); bb.y0 = Math.min(bb.y0, y0); bb.y1 = Math.max(bb.y1, y1); }
    else bb = { x0, x1, y0, y1 };
    bb.sw = bb.x1 - bb.x0 + 1; bb.sh = bb.y1 - bb.y0 + 1; bb.up = ay - (bb.y0 + bb.y1) / 2;
  }
  const bob = L => (L >= 99 ? 0 : Math.sin(L * 1.7) * 2.6 * (1 - smooth((L - (M.TOUCH - 1.2)) / 1.2)));
  const liftNow = L => (L >= 99 ? 0 : L < M.DESC0 ? HOV + bob(L) : HOV * (1 - easeInOut(prog(L, M.DESC0, M.TOUCH))) + bob(L));
  const nodNow = L => (L >= 99 ? 0 : Math.sin(clamp((L - M.NOD0) / (M.NOD1 - M.NOD0), 0, 1) * Math.PI));
  /** Centro do oval, em células relativas ao centro da arena. */
  const ovalCenterY = L => -(liftNow(L) + body().up) / PX;
  /** Tamanho do oval (fração do pleno). */
  function ovalSize(L) {
    if (L >= 99 || L < M.DOT) return 0;
    const pop = easeOut(prog(L, M.DOT, M.DOT + 0.5)) * 0.03;
    const grow = easeInOut(prog(L, M.DOT + 0.4, M.OVAL1)) * 0.52;
    const slow = prog(L, M.OVAL1, M.OPEN - 0.4) * 0.08;
    const full = easeInOut(prog(L, M.OPEN - 0.5, M.OPEN)) * 0.38;
    const pul = 1 + 0.07 * (pulseAt(L, M.PULSE1, 0.7) + pulseAt(L, M.PULSE2, 0.7));
    const away = easeInOut(prog(L, M.OVAL_OFF0, M.OVAL_OFF1));
    return (pop + grow + slow + full) * pul * (1 - 0.7 * away);
  }

  /* ================= tick: sons e partículas ================= */
  function tick(prev, L, dt) {
    if (!C || !built) return;
    nowT = performance.now() / 1000;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX, K = G.Camera;
    const oy = C.y + ovalCenterY(L) * PX;
    if (at(M.BLINK0)) A.sfx('genBlink');
    if (at(M.DOT)) { A.sfx('genDot'); for (let i = 0; i < 10; i++) FX.px(C.x + G.U.rand(-6, 6), oy + G.U.rand(-6, 6), i % 2 ? '#fff2c0' : '#ffd978', { vx: G.U.rand(-26, 26), vy: G.U.rand(-26, 12), life: G.U.rand(0.5, 1.0), drag: 0.97 }); }
    if (at(M.PULSE1)) { A.sfx('genPulse', { i: 0 }); K.kick(0.12); FX.ring(C.x, C.y, 30, 150, '#ffd978', 0.9, 3); }
    if (at(M.PULSE2)) { A.sfx('genPulse', { i: 1 }); K.kick(0.15); FX.ring(C.x, C.y, 40, 210, '#ffe9a0', 1.0, 3); }
    if (at(M.LINE0)) A.sfx('genLine');
    if (at(M.HIT)) { A.sfx('genNote', { i: 6 }); FX.ring(C.x, C.y - R_S * PX, 6, 70, '#fff2c0', 0.5, 3); }
    if (at(M.CLOSE)) {
      A.sfx('genClose'); G.Game.flash('#fff1c0', 0.18); K.kick(0.2);
      FX.ring(C.x, C.y, 60, R_S * PX + 60, '#ffd978', 1.1, 4);
      for (let i = 0; i < 30; i++) { const a = G.U.rand(0, TAU); FX.px(C.x + Math.cos(a) * R_S * PX, C.y + Math.sin(a) * R_S * PX, '#fff2c0', { vx: Math.cos(a) * 30, vy: Math.sin(a) * 30 - 10, life: G.U.rand(0.6, 1.2), drag: 0.96 }); }
    }
    for (let i = 0; i < RINGS.length; i++) if (at(M.RING0 + i * M.RING_STEP)) A.sfx('genNote', { i: i });
    if (at(M.SPOKE0)) A.sfx('genNote', { i: 4 });
    if (at(M.STAR0)) { A.sfx('genNote', { i: 5 }); A.sfx('genNote', { i: 2 }); }
    for (let i = 0; i < 4; i++) if (at(M.CONST0 + i * 0.55)) A.sfx('genNote', { i: 7 + i % 2 });
    for (let j = 0; j < 4; j++) if (at(M.WASH0 + j * 0.7)) A.sfx('genWash', { i: j });
    if (patches) for (const p of patches) {
      if (p.ring === 0 && at(p.tT)) { A.sfx('genNote', { i: (p.s - 60) + 1 }); }
    }
    for (let i = 0; i < 18; i += 3) if (at(M.GEM0 + i * M.GEM_STEP)) A.sfx('genNote', { i: 3 + i / 3 });
    if (at(M.HORIZON0)) A.sfx('genWash', { i: 3 });
    if (at(M.OPEN)) {
      A.sfx('genOpen'); K.kick(0.45); G.Game.flash('#fff3c8', 0.4);
      FX.ring(C.x, oy, 20, 280, '#ffe9a0', 1.0, 5); FX.ring(C.x, oy, 10, 200, '#ffffff', 0.7, 3);
    }
    if (L >= M.OPEN && L < M.OPEN1 + 0.8 && Math.random() < dt * 40) {      // pó de luz escorrendo dos segmentos
      const a = G.U.rand(0, TAU), r = G.U.rand(20, 70);
      FX.px(C.x + Math.cos(a) * r * 0.8, oy + Math.sin(a) * r, Math.random() < 0.5 ? '#fff2c0' : '#ffd25e', { vx: G.U.rand(-16, 16), vy: G.U.rand(8, 40), life: G.U.rand(0.7, 1.3), drag: 0.98 });
    }
    if (at(M.COLOR0)) A.sfx('genNote', { i: 8 });
    if (at(M.ALIGN0)) {
      A.sfx('genAlign'); K.kick(0.2);
      FX.ring(C.x, C.y, 20, 260, '#ffd978', 0.9, 3);
    }
    if (at(M.DESC0)) A.sfx('genDescend');
    if (L > M.DESC0 && L < M.TOUCH && Math.random() < dt * 14) {        // poeira dourada acompanha a descida
      const lift = liftNow(L);
      FX.px(C.x + G.U.rand(-34, 34), C.y - lift * G.U.rand(0.2, 0.9), Math.random() < 0.4 ? '#ffffff' : '#ffd978', { vx: G.U.rand(-8, 8), vy: G.U.rand(6, 26), life: G.U.rand(0.7, 1.2), drag: 0.98 });
    }
    if (at(M.TOUCH)) {
      A.sfx('genImpact'); K.kick(1.0); G.Game.flash('#fff6d8', 0.5);
      for (let i = 0; i < 3; i++) FX.ring(C.x, C.y, 12 + i * 10, 360 + i * 120, i % 2 ? '#ffffff' : '#ffd978', 0.9 + i * 0.2, 6 - i * 2);
      FX.burst(C.x, C.y - 6, '#ffd978', 44, 280); FX.burst(C.x, C.y - 6, '#ffffff', 24, 200);
    }
    if (L > M.EXPAND0 && L < M.EXPAND1 && Math.random() < dt * 60) {    // faíscas na frente da onda
      const rr = radiusNow(L) * PX, a = G.U.rand(0, TAU);
      const x = C.x + Math.cos(a) * rr, y = C.y + Math.sin(a) * rr;
      if (K.sees(x, y, 20)) FX.px(x, y, Math.random() < 0.5 ? '#fff2c0' : '#ffd978', { vx: G.U.rand(-10, 10), vy: G.U.rand(-34, -8), life: G.U.rand(0.5, 0.9), drag: 0.97 });
    }
    if (at(M.COMPLETE)) {
      A.sfx('genComplete'); G.Game.flash('#fff1c0', 0.3); K.kick(0.3);
      FX.ring(C.x, C.y, 200, R_F * PX + 40, '#ffd978', 1.2, 6);
    }
    if (at(M.SYMBOL0)) A.sfx('genSymbol');
    if (at(M.SYMBOL1 + 0.2)) A.sfx('genNote', { i: 8 });
    if (at(M.OVAL_OFF0)) A.sfx('genClose');
    if (at(M.OVAL_OFF1)) {
      for (let i = 0; i < 28; i++) { const a = G.U.rand(0, TAU), r = G.U.rand(8, 50); FX.px(C.x + Math.cos(a) * r, oy + Math.sin(a) * r, i % 2 ? '#fff2c0' : '#ffd25e', { vx: Math.cos(a) * 36, vy: Math.sin(a) * 36 - 8, life: G.U.rand(0.8, 1.5), drag: 0.96 }); }
    }
    if (at(M.TITLE0)) A.sfx('genTitle');
    if (at(M.BACK)) FX.ring(C.x, C.y - 20, 14, 420, '#fff2c0', 0.9, 4);
    if (anim && L >= M.OPEN - 0.4) anim.update(dt);
  }

  /* ================= câmera (em tiles, relativo ao centro) ================= */
  const KF = [
    [0.0, 0.0, 2.6, 1.30],
    [M.DOT, 0.0, 1.0, 1.36],
    [M.OVAL1, 0.0, -0.8, 1.45],
    [M.PULSE2 + 0.6, 0.0, -0.4, 1.38],
    [M.LINE0, 0.0, -0.2, 1.25],
    [M.CLOSE, 0.0, 0.3, 1.02],
    [M.STAR1, 0.0, 0.5, 0.98],
    [M.WASH0 + 1.6, 0.0, 0.2, 0.96],
    [M.OPEN - 0.3, 0.0, -2.2, 1.3],
    [M.OPEN1, 0.0, -3.5, 2.3],
    [M.NOD1, 0.0, -3.5, 2.4],
    [M.DESC0 + 1.2, 0.0, -2.6, 1.5],
    [M.ZOOM1, 0.0, 0.0, 0.46],
    [M.ZOOM_HOLD, 0.0, 0.0, 0.46],
    [M.BACK + 0.6, 0.0, 0.8, 0.95],
    [M.END, 0.0, 5.5, 1.0]
  ];
  function camTarget(L) {
    if (!C) return { x: 0, y: 0, zoom: 1 };
    let i = 0;
    while (i < KF.length - 2 && L >= KF[i + 1][0]) i++;
    const a = KF[i], b = KF[i + 1];
    const k = smooth((L - a[0]) / Math.max(0.001, b[0] - a[0]));
    let x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k), z = lerp(a[3], b[3], k);
    const t = performance.now() / 1000;
    x += Math.sin(t * 0.5) * 0.04; y += Math.cos(t * 0.7) * 0.03;
    return { x: C.x + x * ts, y: C.y + y * ts, zoom: z };
  }
  function bars(L) {
    const inn = smooth((L - 0.2) / 0.9);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.8, 0, 1) : 1;
    return inn * out;
  }

  /* ================= linhas (pixel a pixel, em células relativas ao centro) ================= */
  let K = null;
  function setCol(h, a) { K.fillStyle = h; K.globalAlpha = a; }
  function arcLine(r, a0, sweep, dash, gap, ph) {
    if (Math.abs(sweep) < 1e-4) return;
    const n = Math.ceil(Math.abs(sweep) * r / 0.55), da = sweep / n, per = dash + gap;
    let px = 1e9, py = 1e9;
    for (let i = 0; i <= n; i++) {
      if (gap && (((i * Math.abs(da) * r + ph) % per) + per) % per >= dash) continue;
      const a = a0 + da * i, x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
      if (x !== px || y !== py) { K.fillRect(x, y, 1, 1); px = x; py = y; }
    }
  }
  function segLine(x0, y0, x1, y1, u, dash, gap, ph) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len * u / 0.7), per = dash + gap;
    let px = 1e9, py = 1e9;
    for (let i = 0; i <= n; i++) {
      const s = i / Math.max(1, Math.ceil(len / 0.7));
      if (s > u) break;
      if (gap && (((s * len + ph) % per) + per) % per >= dash) continue;
      const x = Math.round(lerp(x0, x1, s)), y = Math.round(lerp(y0, y1, s));
      if (x !== px || y !== py) { K.fillRect(x, y, 1, 1); px = x; py = y; }
    }
  }
  function headGlow(x, y, a, s) {
    K.globalCompositeOperation = 'lighter';
    setCol('#ffe9a0', a * 0.5); K.fillRect(Math.round(x) - s, Math.round(y) - s, s * 2 + 1, s * 2 + 1);
    setCol('#ffffff', a); K.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    K.globalCompositeOperation = 'source-over';
  }
  function diamond(x, y, s, col, a) {
    setCol(col, a);
    for (let i = -s; i <= s; i++) { const w = s - Math.abs(i); K.fillRect(x - w, y + i, w * 2 + 1, 1); }
  }

  /** Marcas fixas do piso (anéis, raios, estrela, sol central, gemas), em função de L. */
  function drawLines(cx, L) {
    K = cx;
    const fin = L >= 99;
    cx.globalCompositeOperation = 'source-over';
    let phi = fin ? 0 : (0.42 + 0.05 * Math.sin(L * 0.7)) * (1 - easeInOut(prog(L, M.ALIGN0, M.ALIGN1)));
    const pulse = fin ? 0 : pulseAt(L, M.PULSE1, 0.7) + pulseAt(L, M.PULSE2, 0.7);
    const lock = fin ? 0 : pulseAt(L, M.ALIGN1 - 0.1, 0.9);
    // sol central
    const sunK = prog(L, M.RING0 - 0.2, M.RING0 + 0.6);
    if (sunK > 0) {
      setCol(GOLD[3], 0.9 * sunK);
      arcLine(11, -Math.PI / 2 + phi, TAU * sunK, 0, 0, 0);
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8 + phi, l0 = 14, l1 = k % 2 ? 19 : 25;
        setCol(k % 2 ? GOLD[2] : GOLD[4], 0.85 * sunK);
        segLine(Math.cos(a) * l0, Math.sin(a) * l0, Math.cos(a) * l1, Math.sin(a) * l1, 1, 0, 0, 0);
      }
      setCol(GOLD[5], sunK); cx.fillRect(-1, -1, 3, 3);
      setCol(GOLD[3], 0.9 * sunK); cx.fillRect(0, -3, 1, 7); cx.fillRect(-3, 0, 7, 1);
    }
    // anéis internos
    for (let i = 0; i < RINGS.length; i++) {
      const R = RINGS[i], k = prog(L, M.RING0 + i * M.RING_STEP, M.RING0 + i * M.RING_STEP + 0.75);
      if (k <= 0) continue;
      const a = R.a * (0.82 + 0.18 * (1 - Math.exp(-(L - M.RING0) * 0.5))) + lock * 0.2;
      setCol(GOLD[2], Math.min(1, a));
      arcLine(R.r, -Math.PI / 2, TAU * easeOut(k), R.dash, R.gap, phi * R.r);
      if (k < 1) { const ah = -Math.PI / 2 + TAU * easeOut(k); headGlow(Math.cos(ah) * R.r, Math.sin(ah) * R.r, 0.9, 2); }
    }
    // raios (tracejados; os eixos cardeais são cheios e mais claros)
    for (let k = 0; k < 12; k++) {
      const a = k * TAU / 12 + phi, cs = Math.cos(a), sn_ = Math.sin(a), card = k % 3 === 0;
      const u = easeOut(prog(L, M.SPOKE0 + k * 0.03, M.SPOKE1 + k * 0.03));
      if (u <= 0) continue;
      setCol(card ? GOLD[3] : GOLD[1], (card ? 0.75 : 0.6) * (0.8 + lock * 0.4));
      const r0 = 46, r1 = lerp(46, 122, u);
      segLine(cs * r0, sn_ * r0, cs * r1, sn_ * r1, 1, card ? 99 : 3, card ? 0 : 5, 0);
      if (L >= M.EXPAND0 || fin) { setCol(card ? GOLD[2] : GOLD[1], card ? 0.42 : 0.4); segLine(cs * 136, sn_ * 136, cs * 346, sn_ * 346, 1, card ? 6 : 3, card ? 4 : 6, 2); }
    }
    // dodecagrama {12/5}
    const nStar = 12 * prog(L, M.STAR0, M.STAR1);
    if (nStar > 0) {
      for (let i = 0; i < 12; i++) {
        const u = clamp(nStar - i, 0, 1);
        if (u <= 0) break;
        const a0 = i * TAU / 12 + phi, a1 = ((i + 5) % 12) * TAU / 12 + phi, R = 94;
        setCol(GOLD[3], 0.55 + lock * 0.4);
        segLine(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R, u, 0, 0, 0);
        if (u < 1 && u > 0) headGlow(lerp(Math.cos(a0), Math.cos(a1), u) * R, lerp(Math.sin(a0), Math.sin(a1), u) * R, 0.8, 1);
      }
    }
    // anéis externos e hexagramas (depois da onda; a máscara circular os revela)
    if (fin || L >= M.EXPAND0) {
      for (const R of OUTER) { setCol(GOLD[1], R.a); arcLine(R.r, -Math.PI / 2, TAU, R.dash, R.gap, 0); }
      setCol(GOLD[2], 0.36);
      for (let t = 0; t < 2; t++) {
        for (let i = 0; i < 3; i++) {
          const a0 = i * TAU / 3 + t * Math.PI / 3 - Math.PI / 2, a1 = (i + 1) * TAU / 3 + t * Math.PI / 3 - Math.PI / 2, R = 200;
          segLine(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R, 1, 0, 0, 0);
        }
      }
      for (let i = 0; i < 12; i++) {                 // losangos pequenos no anel de 11,6 tiles
        const a = i * TAU / 12 - Math.PI / 2;
        diamond(Math.round(Math.cos(a) * 186), Math.round(Math.sin(a) * 186), 2, GOLD[2], 0.75);
        diamond(Math.round(Math.cos(a) * 186), Math.round(Math.sin(a) * 186), 0, '#ffffff', 0.9);
      }
    }
    // gemas dos 18 tipos
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI / 2 + i * TAU / 18 + phi, x = Math.round(Math.cos(a) * 104), y = Math.round(Math.sin(a) * 104);
      const lit = fin ? 1 : smooth(prog(L, M.GEM0 + i * M.GEM_STEP, M.GEM0 + i * M.GEM_STEP + 0.4));
      if (lit < 0.98) { setCol('#4a4468', 0.7 * (1 - lit)); cx.fillRect(x - 1, y - 1, 3, 3); }
      if (lit > 0.02) {
        diamond(x, y, 3, '#07060f', lit * 0.9);
        diamond(x, y, 2, TYPE_COL[i], lit);
        setCol('#ffffff', lit * 0.85); cx.fillRect(x - 1, y - 1, 1, 1);
        if (!fin && lit < 0.98) { cx.globalCompositeOperation = 'lighter'; setCol(TYPE_COL[i], (1 - lit) * 0.7); cx.fillRect(x - 5, y - 5, 11, 11); cx.globalCompositeOperation = 'source-over'; }
      }
    }
    cx.globalAlpha = 1;
    return pulse;
  }

  /** Contornos (fora do recorte circular): o pequeno e o final, as linhas que "criam" a plataforma. */
  function drawContours(cx, L, rP) {
    K = cx;
    const fin = L >= 99;
    cx.globalCompositeOperation = 'source-over';
    const pulse = fin ? 0 : Math.min(1, pulseAt(L, M.PULSE1, 0.7) + pulseAt(L, M.PULSE2, 0.7) + pulseAt(L, M.CLOSE, 1.0));
    const done = fin || L >= M.CLOSE;
    // base fraca: a borda está lá desde o começo
    setCol(GOLD[1], 0.3 + 0.4 * pulse);
    arcLine(R_S, 0, TAU, 0, 0, 0);
    if (!fin) {
      const u = easeInOut(prog(L, M.LINE0, M.HIT));
      if (u > 0) {
        const y0 = ovalCenterY(L), y1 = -R_S;
        setCol(GOLD[4], 0.95); segLine(0, y0, 0, lerp(y0, y1, u), 1, 0, 0, 0);
        cx.globalCompositeOperation = 'lighter'; setCol(GOLD[3], 0.35); segLine(1, y0, 1, lerp(y0, y1, u), 1, 0, 0, 0); segLine(-1, y0, -1, lerp(y0, y1, u), 1, 0, 0, 0);
        cx.globalCompositeOperation = 'source-over';
        if (u < 1) headGlow(0, lerp(y0, y1, u), 1, 2);
      }
      const sw = Math.PI * easeInOut(prog(L, M.HIT, M.CLOSE));
      if (sw > 0) {
        for (const s of [1, -1]) {
          setCol(GOLD[4], 1); arcLine(R_S, -Math.PI / 2, s * sw, 0, 0, 0);
          setCol(GOLD[2], 0.8); arcLine(R_S - 1, -Math.PI / 2, s * sw, 0, 0, 0);
          if (sw < Math.PI - 0.01) headGlow(Math.cos(-Math.PI / 2 + s * sw) * R_S, Math.sin(-Math.PI / 2 + s * sw) * R_S, 1, 2);
        }
      }
    }
    if (done) {
      const settle = fin ? 0.6 : lerp(1, L < M.EXPAND0 ? 0.8 : 0.55, smooth((L - M.CLOSE) / 1.2));
      setCol(GOLD[3], settle); arcLine(R_S, 0, TAU, 0, 0, 0);
      setCol(GOLD[1], settle * 0.85); arcLine(R_S - 1, 0, TAU, 0, 0, 0);
      // losangos nos pontos cardeais
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 - Math.PI / 2; diamond(Math.round(Math.cos(a) * R_S), Math.round(Math.sin(a) * R_S), 3, GOLD[4], 0.95); diamond(Math.round(Math.cos(a) * R_S), Math.round(Math.sin(a) * R_S), 1, '#ffffff', 1); }
      for (let k = 0; k < 72; k++) {                   // marcas de régua
        const a = k * TAU / 72, l = k % 6 === 0 ? 5 : 2;
        setCol(GOLD[2], 0.55);
        segLine(Math.cos(a) * (R_S - 2), Math.sin(a) * (R_S - 2), Math.cos(a) * (R_S - 2 - l), Math.sin(a) * (R_S - 2 - l), 1, 0, 0, 0);
      }
    }
    // contorno final
    if (fin || rP >= R_F - 1) {
      const f = fin ? 1 : smooth(prog(L, M.EXPAND1 - 0.15, M.EXPAND1 + 0.1));
      const lg = fin ? 0 : pulseAt(L, M.COMPLETE, 0.9);
      setCol(GOLD[3], 0.9 * f); arcLine(R_F - 11, 0, TAU, 0, 0, 0);
      setCol(GOLD[1], 0.7 * f); arcLine(R_F - 13, 0, TAU, 2, 4, 0);
      for (let k = 0; k < 180; k++) {
        const a = k * TAU / 180, l = k % 5 === 0 ? 6 : 3;
        setCol(GOLD[2], 0.7 * f);
        segLine(Math.cos(a) * (R_F - 11), Math.sin(a) * (R_F - 11), Math.cos(a) * (R_F - 11 - l), Math.sin(a) * (R_F - 11 - l), 1, 0, 0, 0);
      }
      if (lg > 0.01) {
        cx.globalCompositeOperation = 'lighter';
        cx.lineWidth = 6; cx.strokeStyle = rgba(GOLD[3], 0.7 * lg); cx.globalAlpha = 1;
        cx.beginPath(); cx.arc(0, 0, R_F - 10, 0, TAU); cx.stroke();
        cx.globalCompositeOperation = 'source-over';
      }
    }
    cx.globalAlpha = 1;
    return pulse;
  }

  /* ================= composição do piso (células, janela) ================= */
  function spotlight(cx, wx0, wy0, ww, wh, L) {
    if (mCv.width !== ww || mCv.height !== wh) { mCv.width = ww; mCv.height = wh; }
    const m = mCx;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1;
    m.clearRect(0, 0, ww, wh);
    m.fillStyle = '#000'; m.fillRect(0, 0, ww, wh);
    m.globalCompositeOperation = 'destination-out';
    m.setTransform(1, 0, 0, 1, HC - wx0, HC - wy0);
    const light = (x, y, r) => {
      if (r < 1) return;
      const g = m.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g; m.fillRect(x - r, y - r, r * 2, r * 2);
    };
    light(0, PL_Y, 46 + 16 * prog(L, M.DOT, M.OVAL1));
    const p = pulseAt(L, M.PULSE1, 0.7) + pulseAt(L, M.PULSE2, 0.7);
    const rc = 4 + 62 * easeOut(prog(L, M.DOT, M.OVAL1)) + 34 * p + 110 * smooth(prog(L, M.LINE0, M.HIT));
    light(0, ovalCenterY(L), rc);
    const rb = 380 * easeOut(prog(L, M.HIT - 0.3, M.HIT + 1.5));
    light(0, 0, rb);
    cx.save();
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = 'destination-out';
    cx.drawImage(mCv, 0, 0);
    cx.restore();
  }
  function tints(cx, L) {
    cx.globalCompositeOperation = 'lighter';
    const fin = L >= 99;
    const cols = [[255, 236, 170], [40, 96, 230], [40, 200, 130], [160, 80, 240]];
    if (!fin) {
      for (let j = 0; j < 4; j++) {
        const front = (L - (M.WASH0 + j * 0.7)) * 46;
        if (front <= 0 || front > R_S + 110) continue;
        const a = 0.34 * clamp(1 - Math.max(0, front - R_S + 20) / 110, 0, 1) * smooth(front / 20);
        const r0 = Math.max(0, front - 56), g = cx.createRadialGradient(0, 0, r0, 0, 0, front);
        g.addColorStop(0, `rgba(${cols[j]},0)`); g.addColorStop(0.75, `rgba(${cols[j]},${a})`); g.addColorStop(1, `rgba(${cols[j]},0)`);
        cx.fillStyle = g; cx.fillRect(-R_F, -R_F, R_F * 2, R_F * 2);
      }
    }
    // tom permanente: zonas concêntricas bem fracas (já prontas em tintCv)
    const k = fin ? 1 : smooth(prog(L, M.TOUCH, M.COMPLETE));
    if (k > 0.002 && tintCv) { cx.globalAlpha = k; cx.drawImage(tintCv, -HC, -HC); cx.globalAlpha = 1; }
    cx.globalCompositeOperation = 'source-over';
  }
  function buildTint() {
    if (tintCv) return;
    tintCv = mk(TEX, TEX);
    const cx = tintCv.getContext('2d');
    cx.translate(HC, HC);
    cx.globalCompositeOperation = 'lighter';
    const cols = [[255, 236, 170], [40, 96, 230], [40, 200, 130], [160, 80, 240]];
    const zones = [[0, 70, 0, 0.07], [70, 160, 1, 0.05], [160, 250, 2, 0.045], [250, 361, 3, 0.06]];
    for (const [r0, r1, c, a] of zones) {
      const g = cx.createRadialGradient(0, 0, r0, 0, 0, r1);
      g.addColorStop(0, `rgba(${cols[c]},0)`); g.addColorStop(0.5, `rgba(${cols[c]},${a})`); g.addColorStop(1, `rgba(${cols[c]},0)`);
      cx.fillStyle = g; cx.fillRect(-r1, -r1, r1 * 2, r1 * 2);
    }
  }
  /** Camada de linhas já alinhada (estado final); a partir do alinhamento é só copiar. */
  function buildLines() {
    if (linesCv) return;
    linesCv = mk(TEX, TEX);
    const cx = linesCv.getContext('2d');
    cx.translate(HC, HC);
    drawLines(cx, 99);
  }
  function drawPatches(cx, L) {
    if (!patches) return;
    cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
    for (const p of patches) {
      if (L >= 99) { cx.drawImage(p.cvF, p.x0, p.y0); continue; }
      if (p.ring === 0) {
        if (L < p.tT) continue;
        drawDither(cx, p, 0, (L - p.tT) / 0.9);
        if (L >= p.tF) drawDither(cx, p, 1, (L - p.tF) / 0.9);
        // brilho de nascimento
        const f = 1 - clamp((L - p.tT) / 0.5, 0, 1);
        if (f > 0.02) {
          const x = Math.cos(p.a) * (p.r0 + p.r1) / 2, y = Math.sin(p.a) * (p.r0 + p.r1) / 2;
          cx.globalCompositeOperation = 'lighter';
          const g = cx.createRadialGradient(x, y, 0, x, y, 34);
          g.addColorStop(0, `rgba(255,240,190,${0.5 * f})`); g.addColorStop(1, 'rgba(255,240,190,0)');
          cx.fillStyle = g; cx.fillRect(x - 34, y - 34, 68, 68);
          cx.globalCompositeOperation = 'source-over';
        }
      } else if (L >= p.tF) drawDither(cx, p, 1, (L - p.tF) / 0.7);
    }
  }
  function compose(cx, wx0, wy0, ww, wh, L) {
    const fin = L >= 99;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
    cx.clearRect(0, 0, ww, wh);
    const rP = radiusNow(L);
    cx.setTransform(1, 0, 0, 1, HC - wx0, HC - wy0);
    cx.save();
    cx.beginPath(); cx.arc(0, 0, rP, 0, TAU); cx.clip();
    cx.drawImage(baseCv, wx0, wy0, ww, wh, wx0 - HC, wy0 - HC, ww, wh);
    if (!fin && L < M.HIT + 1.6) spotlight(cx, wx0, wy0, ww, wh, L);
    tints(cx, L);
    drawPatches(cx, L);
    if (!fin && L >= M.ALIGN1 + 1.0 && linesCv) cx.drawImage(linesCv, wx0, wy0, ww, wh, wx0 - HC, wy0 - HC, ww, wh);
    else drawLines(cx, L);
    cx.restore();
    cx.globalAlpha = 1;
    drawContours(cx, L, rP);
    // frente da onda de criação
    if (!fin && L > M.EXPAND0 && L < M.EXPAND1 + 0.3) {
      const k = 1 - prog(L, M.EXPAND1 - 0.5, M.EXPAND1 + 0.3);
      cx.globalCompositeOperation = 'lighter';
      cx.lineWidth = 5; cx.strokeStyle = rgba(GOLD[3], 0.55 * k);
      cx.beginPath(); cx.arc(0, 0, rP - 1, 0, TAU); cx.stroke();
      cx.lineWidth = 2; cx.strokeStyle = rgba('#ffffff', 0.9 * k);
      cx.beginPath(); cx.arc(0, 0, rP - 1, 0, TAU); cx.stroke();
      cx.globalCompositeOperation = 'source-over';
    }
    cx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function view() {
    const cam = G.Camera, pad = 40;
    const l = cam.left() - pad, t = cam.top() - pad, r = cam.left() + cam.w + pad, b = cam.top() + cam.h + pad;
    return { l, t, r, b };
  }
  function buildFinal() {
    if (finalCv) return;
    finalCv = mk(TEX, TEX);
    compose(finalCv.getContext('2d'), 0, 0, TEX, TEX, 99);
    glints = [];
    for (let i = 0; i < 46; i++) {      // brilhos nas linhas do piso
      const rr = [30, 46, 94, 115, 168, 234, 272, 330][i % 8], a = hash(i, 1, 77) * TAU;
      glints.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, ph: hash(i, 2, 77) * TAU, sp: 0.5 + hash(i, 3, 77) * 0.9 });
    }
    for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + i * TAU / 18; glints.push({ x: Math.cos(a) * 104, y: Math.sin(a) * 104, ph: i * 0.9, sp: 0.7, gem: i }); }
  }

  /* ================= vazio (mundo): fundo, brilho sob a plataforma, estrelas ================= */
  function drawVoid(ctx, L, V, rP) {
    ctx.fillStyle = '#03040b';
    ctx.fillRect(V.l, V.t, V.r - V.l, V.b - V.t);
    // brilho sob a plataforma
    const ga = L >= 99 ? 0.22 : 0.05 + 0.2 * smooth(prog(L, M.CLOSE, M.WASH0 + 2));
    const gr = (rP + 60) * PX * 1.35;
    const g = ctx.createRadialGradient(C.x, C.y, rP * PX * 0.5, C.x, C.y, gr);
    g.addColorStop(0, `rgba(120,80,200,${ga})`); g.addColorStop(0.6, `rgba(60,50,140,${ga * 0.45})`); g.addColorStop(1, 'rgba(20,20,60,0)');
    ctx.fillStyle = g; ctx.fillRect(C.x - gr, C.y - gr, gr * 2, gr * 2);
    // estrelas do vazio
    const S = 22, x0 = Math.floor(V.l / S), x1 = Math.ceil(V.r / S), y0 = Math.floor(V.t / S), y1 = Math.ceil(V.b / S);
    const blink = L >= 99 ? 0 : Math.sin(Math.PI * prog(L, M.BLINK0, M.BLINK1)) * (L < M.BLINK1 ? 1 : 0);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const h = hash(i, j, 91);
      if (h > 0.1) continue;
      const sx = sn((i + hash(i, j, 92)) * S), sy = sn((j + hash(i, j, 93)) * S);
      const dx = (sx - C.x) / PX, dy = (sy - C.y) / PX, dist = Math.hypot(dx, dy);
      if (dist < rP + 4) continue;
      const big = h < 0.012;
      let a;
      if (L >= 99) a = 0.55;
      else {
        const on = M.CONST0 + 0.4 + dist / 560 * 2.4;
        a = Math.max(blink * 0.9, smooth((L - on) / 0.6) * 0.7);
      }
      if (a < 0.03) continue;
      a *= 0.65 + 0.35 * Math.sin(nowT * (1.2 + h * 20) + h * 90);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = big ? '#ffffff' : (h < 0.05 ? '#d8d0ff' : '#9a9ad0');
      ctx.fillRect(sx, sy, big ? PX * 2 : PX, big ? PX * 2 : PX);
      if (big && a > 0.4) { ctx.globalAlpha = a * 0.5; ctx.fillRect(sx - PX, sy, PX * 4, PX); ctx.fillRect(sx, sy - PX, PX, PX * 4); }
    }
    ctx.globalAlpha = 1;
  }

  function drawFloor(ctx) {
    if (!C || !built || baseDone < 2 || !patches) return;
    const L = Lt;
    nowT = performance.now() / 1000;
    const V = view();
    if (V.r <= V.l || V.b <= V.t) return;
    const rP = radiusNow(L);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    drawVoid(ctx, L, V, rP);
    // janela em células
    const ox = C.x - HC * PX, oy = C.y - HC * PX;
    const wx0 = clamp(Math.floor((V.l - ox) / PX), 0, TEX), wy0 = clamp(Math.floor((V.t - oy) / PX), 0, TEX);
    const wx1 = clamp(Math.ceil((V.r - ox) / PX), 0, TEX), wy1 = clamp(Math.ceil((V.b - oy) / PX), 0, TEX);
    const ww = wx1 - wx0, wh = wy1 - wy0;
    if (ww > 0 && wh > 0) {
      if (L >= 99) {
        buildFinal();
        ctx.drawImage(finalCv, wx0, wy0, ww, wh, ox + wx0 * PX, oy + wy0 * PX, ww * PX, wh * PX);
      } else {
        if (winCv.width !== ww || winCv.height !== wh) { winCv.width = ww; winCv.height = wh; }
        compose(winCx, wx0, wy0, ww, wh, L);
        ctx.drawImage(winCv, 0, 0, ww, wh, ox + wx0 * PX, oy + wy0 * PX, ww * PX, wh * PX);
      }
    }
    // horizonte, estrelas e constelações: ancorados na tela, mas por baixo de quem pisa no piso
    {
      const cam = G.Camera;
      ctx.save();
      ctx.translate(cam.left(), cam.top());
      const hz = L >= 99 ? 0.4 : 0.9 * smooth(prog(L, M.HORIZON0, M.HORIZON1)) * (1 - 0.4 * smooth(prog(L, M.COMPLETE, M.COMPLETE + 1.5)));
      drawHorizon(ctx, cam.w, cam.h, hz, L);
      drawSky(ctx, cam.w, cam.h, L);
      ctx.restore();
    }
    // sombra do Arceus
    if (L < 99 && L >= M.OPEN) {
      const lift = liftNow(L), b = body();
      const near = 1 - clamp(lift / (HOV + 20), 0, 1);
      const rx = Math.max(20, b.sw * 0.55) * (1 + lift / 260), ry = rx * 0.34;
      ctx.globalAlpha = 0.18 + 0.32 * near;
      ctx.fillStyle = '#02030a';
      ctx.beginPath(); ctx.ellipse(C.x, C.y + 4, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // brilhos nas linhas (luta)
    if (L >= 99 && glints) {
      for (const g of glints) {
        const a = Math.pow(Math.max(0, Math.sin(nowT * g.sp + g.ph)), 8);
        if (a < 0.05) continue;
        const x = Math.round(C.x + g.x * PX), y = Math.round(C.y + g.y * PX);
        if (!G.Camera.sees(x, y, 10)) continue;
        ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#fff6d0';
        ctx.fillRect(x - 1, y - 1, PX, PX);
        if (a > 0.5) { ctx.fillRect(x - PX - 1, y - 1, PX, PX); ctx.fillRect(x + PX - 1, y - 1, PX, PX); ctx.fillRect(x - 1, y - PX - 1, PX, PX); ctx.fillRect(x - 1, y + PX - 1, PX, PX); }
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ================= o oval de luz e o Arceus ================= */
  function drawOvalCv(rx, ry, ia, bright, t) {
    const w = Math.ceil(rx * 2 + 6), h = Math.ceil(ry * 2 + 6);
    if (!ovCv) ovCv = mk(8, 8);
    if (ovCv.width !== w || ovCv.height !== h) { ovCv.width = w; ovCv.height = h; ovImg = null; }
    const x = ovCv.getContext('2d');
    if (!ovImg || ovImg.width !== w) ovImg = x.createImageData(w, h);
    const d = new Uint32Array(ovImg.data.buffer);
    d.fill(0);
    const cxm = w / 2, cym = h / 2;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const nx = (i + 0.5 - cxm) / rx, ny = (j + 0.5 - cym) / ry;
        let dd = Math.sqrt(nx * nx + ny * ny);
        if (dd > 1.04) continue;
        dd += 0.035 * Math.sin(Math.atan2(ny, nx) * 5 + t * 1.6) + 0.02 * Math.sin(ny * 9 - t * 2.2);
        if (dd > 1) continue;
        let idx = Math.floor(dd * 4.4 + bay(i, j) * 1.1 - bright);
        if (dd > 0.9) idx = dd > 0.965 ? 5 : 4;
        idx = clamp(idx, 0, 5);
        const edge = dd > 0.86;
        if (!edge && ia < 1) {
          // interior que some: só o pontilhado fica
          if (hash(i, j, 61) > ia) continue;
        }
        d[j * w + i] = OVAL[idx];
      }
    }
    x.putImageData(ovImg, 0, 0);
    return { cv: ovCv, w, h };
  }
  function drawOval(ctx, L) {
    const f = ovalSize(L);
    if (f <= 0.001) return;
    const b = body();
    const rxF = Math.max(22, 0.72 * b.sw / PX), ryF = Math.max(32, 0.8 * b.sh / PX);
    const rx = Math.max(1.5, rxF * f), ry = Math.max(2.2, ryF * f);
    const ia = L < M.OPEN ? 1 : 1 - 0.9 * smooth(prog(L, M.OPEN + 0.4, M.OPEN1));
    const p = pulseAt(L, M.PULSE1, 0.7) + pulseAt(L, M.PULSE2, 0.7);
    const bright = 0.4 * Math.min(1, p) + (L >= M.OVAL_OFF0 ? 0.3 : 0);
    const cy = C.y + ovalCenterY(L) * PX;
    const o = drawOvalCv(rx, ry, ia, bright, nowT);
    // halo suave por trás
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hr = Math.max(rx, ry) * PX * (1.7 + 0.5 * p);
    const g = ctx.createRadialGradient(C.x, cy, 2, C.x, cy, hr);
    const ha = (0.5 + 0.4 * Math.min(1, p)) * clamp(f * 2, 0, 1);
    g.addColorStop(0, `rgba(255,226,140,${0.42 * ha})`); g.addColorStop(0.5, `rgba(255,190,80,${0.14 * ha})`); g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g; ctx.fillRect(C.x - hr, cy - hr, hr * 2, hr * 2);
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
    const x0 = Math.round(C.x - o.w / 2 * PX), y0 = Math.round(cy - o.h / 2 * PX);
    const open = easeOut(prog(L, M.OPEN, M.OPEN1));
    const back = 1 - easeInOut(prog(L, M.OVAL_OFF0, M.OVAL_OFF1));
    if (open <= 0.001) { ctx.drawImage(o.cv, 0, 0, o.w, o.h, x0, y0, o.w * PX, o.h * PX); return; }
    // quatro segmentos que se afastam (e voltam, no fim)
    const off = (10 + 34 * open) * back * PX / 2;
    const hw = o.w / 2, hh = o.h / 2;
    for (let qy = 0; qy < 2; qy++) {
      for (let qx = 0; qx < 2; qx++) {
        const sx = qx * hw, sy = qy * hh;
        const dx = (qx ? 1 : -1) * off, dy = (qy ? 1 : -1) * off * 1.15;
        ctx.drawImage(o.cv, sx, sy, hw, hh, Math.round(x0 + sx * PX + dx), Math.round(y0 + sy * PX + dy), hw * PX, hh * PX);
      }
    }
  }
  function drawArceus(ctx, L) {
    if (!anim) return;
    const b = body(), m = b.m;
    if (!m) return;
    const lift = liftNow(L), nod = nodNow(L);
    const feetY = C.y - lift + nod * 3;
    const pad = 10 * PX;
    const w = Math.ceil(m.w * b.k + pad * 2), h = Math.ceil(m.h * b.k + pad * 2);
    if (!sprCv) { sprCv = mk(8, 8); haloCv = mk(8, 8); }
    if (sprCv.width !== w || sprCv.height !== h) { sprCv.width = w; sprCv.height = h; haloCv.width = w; haloCv.height = h; }
    const sx = sprCv.getContext('2d'), hx = haloCv.getContext('2d');
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalCompositeOperation = 'source-over'; sx.globalAlpha = 1;
    sx.clearRect(0, 0, w, h);
    anim.draw(sx, pad + m.ax * b.k, pad + m.ay * b.k);
    if (L < M.OPEN + 1.6) measureBody(sx, w, h, pad, m, b.k);
    const sil = 1 - smooth(prog(L, M.COLOR0, M.COLOR1));
    if (sil > 0.01) {
      sx.globalCompositeOperation = 'source-atop';
      sx.fillStyle = `rgba(6,5,14,${0.94 * sil})`; sx.fillRect(0, 0, w, h);
    }
    // reflexos coloridos (Multitype): uma faixa que percorre o corpo de tempos em tempos
    const ph = (L - M.COLOR1) % 3.4;
    if (L > M.COLOR1 && ph >= 0 && ph < 1.1 && L < M.OVAL_OFF1) {
      const u = ph / 1.1, bx = lerp(-w * 0.3, w * 1.3, u);
      const g = sx.createLinearGradient(bx - 36, 0, bx + 36, h);
      g.addColorStop(0, 'rgba(255,120,120,0)'); g.addColorStop(0.2, 'rgba(255,220,120,0.35)'); g.addColorStop(0.4, 'rgba(120,255,170,0.4)');
      g.addColorStop(0.6, 'rgba(120,190,255,0.42)'); g.addColorStop(0.8, 'rgba(200,140,255,0.35)'); g.addColorStop(1, 'rgba(255,160,230,0)');
      sx.globalCompositeOperation = 'source-atop';
      sx.fillStyle = g; sx.fillRect(0, 0, w, h);
    }
    sx.globalCompositeOperation = 'source-over';
    // contorno de luz dourada (silhueta iluminada por trás)
    const haloK = clamp(prog(L, M.OPEN, M.OPEN + 0.8) * (1 - 0.65 * smooth(prog(L, M.COLOR0, M.COLOR1 + 0.6))) + 0.35 * smooth(prog(L, M.COLOR1, M.COLOR1 + 1)), 0, 1);
    hx.setTransform(1, 0, 0, 1, 0, 0); hx.globalCompositeOperation = 'source-over'; hx.clearRect(0, 0, w, h);
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) hx.drawImage(sprCv, ox * PX, oy * PX);
    hx.globalCompositeOperation = 'source-in';
    hx.fillStyle = '#ffd978'; hx.fillRect(0, 0, w, h);
    hx.globalCompositeOperation = 'destination-out';
    hx.drawImage(sprCv, 0, 0);
    hx.globalCompositeOperation = 'source-over';
    const x0 = Math.round(C.x - pad - m.ax * b.k), y0 = Math.round(feetY - pad - m.ay * b.k);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const vis = prog(L, M.OPEN - 0.45, M.OPEN - 0.4);
    if (vis > 0) {
      ctx.globalAlpha = haloK; ctx.drawImage(haloCv, x0, y0);
      ctx.globalAlpha = 1; ctx.drawImage(sprCv, x0, y0);
      // anel dourado do corpo
      const ringK = smooth(prog(L, M.COLOR0 + 0.4, M.COLOR1 + 0.8)) * (1 - 0.0 * L);
      if (ringK > 0.01) {
        const bx = C.x, by = feetY - b.up, r = Math.max(b.sw, b.sh) * 0.72;
        ctx.globalCompositeOperation = 'lighter';
        const pul = 0.75 + 0.25 * Math.sin(nowT * 2.4) + 0.5 * pulseAt(L, M.ALIGN0, 0.8);
        const g = ctx.createRadialGradient(bx, by, r * 0.35, bx, by, r);
        g.addColorStop(0, 'rgba(255,214,110,0)'); g.addColorStop(0.62, `rgba(255,214,110,${0.2 * ringK * pul})`); g.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = g; ctx.fillRect(bx - r, by - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }
  function arcObject(ctx) {
    const L = Lt;
    if (L >= 99) return;
    ctx.save();
    ctx.globalAlpha = 1;
    const frontOval = L < M.OPEN1;
    if (!frontOval) drawOval(ctx, L);
    drawArceus(ctx, L);
    if (frontOval) drawOval(ctx, L);
    ctx.restore();
  }
  function drawables() {
    if (!C || !built || Lt >= 99) return [];
    return [{ y: C.y + 6, draw: ctx => arcObject(ctx) }];
  }

  /* ================= céu na tela: horizonte, estrelas, constelações, título ================= */
  const CONS = [   // constelações incompletas: pontos em fração da tela e ligações (algumas faltam de propósito)
    { p: [[.08, .20], [.14, .29], [.21, .24], [.27, .34], [.19, .42]], l: [[0, 1], [1, 2], [2, 3]] },
    { p: [[.76, .18], [.83, .25], [.91, .20], [.87, .34], [.79, .38]], l: [[0, 1], [1, 2], [1, 3]] },
    { p: [[.05, .46], [.11, .52], [.17, .49]], l: [[0, 1], [1, 2]] },
    { p: [[.84, .47], [.9, .5], [.95, .44], [.88, .56]], l: [[0, 1], [1, 2], [1, 3]] }
  ];
  function skyLayout(w, h) {
    if (skyLay && skyLay.w === w && skyLay.h === h) return skyLay;
    const stars = [];
    for (let i = 0; i < 120; i++) {
      const y = Math.pow(hash(i, 2, 5), 1.3) * 0.5 * h + h * 0.1;
      stars.push({ x: sn(hash(i, 1, 5) * w), y: sn(y), b: hash(i, 3, 5), ph: hash(i, 4, 5) * TAU });
    }
    const cx = w / 2, cy = h * 0.335, R = Math.min(h * 0.19, w * 0.19);
    const ring = [];
    for (let k = 0; k < 12; k++) { const a = -Math.PI / 2 + k * TAU / 12; ring.push([sn(cx + Math.cos(a) * R), sn(cy + Math.sin(a) * R)]); }
    const inner = [];
    for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * TAU / 6; inner.push([sn(cx + Math.cos(a) * R * 0.5), sn(cy + Math.sin(a) * R * 0.5)]); }
    const edges = [];
    for (let k = 0; k < 12; k++) edges.push([ring[k], ring[(k + 1) % 12]]);
    for (let k = 0; k < 6; k++) edges.push([inner[k], inner[(k + 2) % 6]]);
    for (let k = 0; k < 6; k++) edges.push([inner[k], ring[k * 2]]);
    skyLay = { w, h, stars, ring, inner, edges, c: [sn(cx), sn(cy)] };
    return skyLay;
  }
  function bline(ctx, x0, y0, x1, y1, u, s) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / s));
    for (let i = 0; i <= n * u; i++) { const t = i / n; ctx.fillRect(sn(lerp(x0, x1, t)), sn(lerp(y0, y1, t)), s, s); }
  }
  function drawHorizon(ctx, w, h, a, L) {
    if (a <= 0.01) return;
    const cam = G.Camera, yH = h * 0.285;
    const planes = [
      { dy: -0.115, c: '#1b1650', par: 0.01, amp: 0.045, fq: 0.011 },
      { dy: -0.06, c: '#33227a', par: 0.02, amp: 0.04, fq: 0.014 },
      { dy: -0.005, c: '#1c5278', par: 0.035, amp: 0.034, fq: 0.019 },
      { dy: 0.045, c: '#7a4e78', par: 0.055, amp: 0.026, fq: 0.026 }
    ];
    ctx.save();
    const SW = 4;
    for (let p = 0; p < planes.length; p++) {
      const P = planes[p], top = yH + P.dy * h, ph = cam.x * P.par;
      ctx.beginPath();
      ctx.moveTo(0, top + h * 0.2);
      for (let x = 0; x <= w + SW; x += SW) {
        const ny = top - vnoise(x * P.fq + ph * 0.05, p * 7, 13) * P.amp * h;
        ctx.lineTo(x, sn(ny)); ctx.lineTo(x + SW, sn(ny));
      }
      ctx.lineTo(w + SW, top + h * 0.2);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, top - P.amp * h, 0, top + h * 0.2);
      g.addColorStop(0, rgba(P.c, 0.5 * a)); g.addColorStop(0.5, rgba(P.c, 0.22 * a)); g.addColorStop(1, rgba(P.c, 0));
      ctx.fillStyle = g; ctx.fill();
    }
    // linha de brilho no horizonte
    const lg = ctx.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, 'rgba(255,217,120,0)'); lg.addColorStop(0.5, `rgba(255,236,170,${0.2 * a})`); lg.addColorStop(1, 'rgba(255,217,120,0)');
    if (L < 99) { ctx.fillStyle = lg; ctx.fillRect(0, sn(yH + h * 0.012), w, 2); }
    // pontos de luz nos planos
    for (let i = 0; i < 26; i++) {
      const x = sn(hash(i, 1, 33) * w), y = sn(yH + (hash(i, 2, 33) - 0.55) * h * 0.13);
      ctx.globalAlpha = a * (0.3 + 0.4 * Math.sin(nowT * (0.8 + hash(i, 3, 33)) + i));
      ctx.fillStyle = i % 3 ? '#cfe0ff' : '#ffe9a0';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }
  function drawSky(ctx, w, h, L) {
    const lay = skyLayout(w, h);
    const fin = L >= 99;
    ctx.save();
    // estrelas do céu: acendem aos poucos, depois ficam suaves
    const base = fin ? 0.32 : smooth(prog(L, M.CONST0 - 0.2, M.CONST0 + 3)) * 0.75;
    const blink = fin ? 0 : (L < M.BLINK1 ? Math.sin(Math.PI * prog(L, M.BLINK0, M.BLINK1)) : 0);
    for (const s of lay.stars) {
      const rel = 1 - clamp((s.y - h * 0.1) / (h * 0.5), 0, 1);
      let a = Math.max(blink * 0.9, base) * rel * (0.45 + 0.55 * s.b);
      a *= 0.7 + 0.3 * Math.sin(nowT * (1 + s.b * 2) + s.ph);
      if (a < 0.03) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = s.b > 0.8 ? '#ffffff' : s.b > 0.45 ? '#d6d0ff' : '#9aa0e0';
      ctx.fillRect(s.x, s.y, s.b > 0.9 ? 4 : 2, s.b > 0.9 ? 4 : 2);
    }
    ctx.fillStyle = '#ffe9a0';
    // constelações incompletas
    if (fin || L >= M.CONST0) {
      CONS.forEach((c, ci) => {
        const t0 = M.CONST0 + ci * 0.55;
        const k = fin ? 1 : prog(L, t0, t0 + 1.8);
        const fade = fin ? 0.3 : 1 - 0.4 * smooth(prog(L, M.SYMBOL1, M.DISSOLVE1));
        const pts = c.p.map(p => [sn(p[0] * w), sn(p[1] * h)]);
        pts.forEach((p, i) => {
          const pk = clamp(k * c.p.length - i, 0, 1);
          if (pk <= 0) return;
          ctx.globalAlpha = pk * fade * (0.75 + 0.25 * Math.sin(nowT * 2 + i + ci));
          ctx.fillStyle = '#fff6d0'; ctx.fillRect(p[0] - 2, p[1] - 2, 4, 4);
          ctx.globalAlpha *= 0.4; ctx.fillRect(p[0] - 4, p[1] - 1, 8, 2); ctx.fillRect(p[0] - 1, p[1] - 4, 2, 8);
        });
        ctx.fillStyle = '#ffd978';
        c.l.forEach((e, i) => {
          const lk = clamp(k * (c.l.length + 1) - i - 0.6, 0, 1);
          if (lk <= 0) return;
          ctx.globalAlpha = 0.5 * fade;
          bline(ctx, pts[e[0]][0], pts[e[0]][1], pts[e[1]][0], pts[e[1]][1], lk, 2);
        });
      });
    }
    // símbolo circular: as linhas se ligam e depois se desfazem em pontos
    const sk = fin ? 0 : prog(L, M.SYMBOL0, M.SYMBOL1);
    const dis = fin ? 1 : prog(L, M.SYMBOL1 + 0.2, M.DISSOLVE1);
    const ringA = fin ? 0.4 : smooth(prog(L, M.CONST0 + 1, M.CONST0 + 3));
    ctx.fillStyle = '#e8f2ff';
    const all = lay.ring.concat(lay.inner, [lay.c]);
    all.forEach((p, i) => {
      ctx.globalAlpha = Math.min(1, ringA + sk) * (fin ? 0.35 : 0.9) * (0.75 + 0.25 * Math.sin(nowT * 1.8 + i));
      ctx.fillRect(p[0] - 2, p[1] - 2, 4, 4);
      if (sk > 0 && !fin) { ctx.globalAlpha *= 0.45; ctx.fillRect(p[0] - 6, p[1] - 1, 12, 2); ctx.fillRect(p[0] - 1, p[1] - 6, 2, 12); }
    });
    if (sk > 0 && dis < 1) {
      const la = (1 - dis);
      lay.edges.forEach((e, i) => {
        const lk = clamp(sk * (lay.edges.length + 4) - i, 0, 1);
        if (lk <= 0) return;
        ctx.fillStyle = '#9ec8ff'; ctx.globalAlpha = 0.28 * la;      // brilho
        bline(ctx, e[0][0] - 2, e[0][1], e[1][0] - 2, e[1][1], lk, 2); bline(ctx, e[0][0] + 2, e[0][1], e[1][0] + 2, e[1][1], lk, 2);
        ctx.fillStyle = '#f2f8ff'; ctx.globalAlpha = 0.95 * la;
        bline(ctx, e[0][0], e[0][1], e[1][0], e[1][1], lk, 2);
      });
      // faíscas ao desfazer
      if (dis > 0) {
        ctx.fillStyle = '#f2f8ff';
        lay.edges.forEach((e, i) => {
          for (let k = 0; k < 3; k++) {
            const t = (i * 0.37 + k * 0.33 + nowT * 0.4) % 1;
            ctx.globalAlpha = dis * (1 - dis) * 2.4 * (1 - t);
            ctx.fillRect(sn(lerp(e[0][0], e[1][0], (k + 0.5) / 3)), sn(lerp(e[0][1], e[1][1], (k + 0.5) / 3) - t * 22 * dis), 2, 2);
          }
        });
      }
    }
    ctx.restore();
  }
  function titleLines() {
    if (titleCache) return titleCache;
    const tr = s => (G.T ? G.T(s) : s);
    titleCache = { name: 'ARCEUS', sub: tr('El Primer Trazo') };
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
    const L = Lt, cam = G.Camera, fin = L >= 99;
    nowT = performance.now() / 1000;
    // escuridão do começo: só a plataforma pequena e o oval iluminam
    const da = fin ? 0 : lerp(0.55, 0.0, smooth(prog(L, M.DOT, M.HIT + 1.5)));
    if (da > 0.01) {
      const dw = Math.ceil(w / 3), dh = Math.ceil(h / 3);
      if (!darkCv) darkCv = mk(8, 8);
      if (darkCv.width !== dw || darkCv.height !== dh) { darkCv.width = dw; darkCv.height = dh; }
      const dx = darkCv.getContext('2d');
      dx.globalCompositeOperation = 'source-over'; dx.clearRect(0, 0, dw, dh);
      dx.fillStyle = `rgba(2,3,10,${da})`; dx.fillRect(0, 0, dw, dh);
      dx.globalCompositeOperation = 'destination-out';
      const hole = (wx, wy, r) => {
        const x = (wx - cam.left()) / 3, y = (wy - cam.top()) / 3, rr = r / 3;
        const g = dx.createRadialGradient(x, y, rr * 0.2, x, y, rr);
        g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        dx.fillStyle = g; dx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      };
      hole(C.x, C.y + PL_Y * PX, 150);
      hole(C.x, C.y + ovalCenterY(L) * PX, 70 + 220 * prog(L, M.DOT, M.HIT));
      ctx.save(); ctx.imageSmoothingEnabled = true;
      ctx.drawImage(darkCv, 0, 0, dw, dh, 0, 0, w, h);
      ctx.restore();
    }
    // véu escuro no alto da tela: o símbolo de constelações precisa de fundo para ser lido
    const vk = fin ? 0 : smooth(prog(L, M.SYMBOL0 - 0.4, M.SYMBOL0 + 0.6)) * (1 - smooth(prog(L, M.SYMBOL1 + 0.2, M.DISSOLVE1 + 0.6)));
    if (vk > 0.01) {
      const vg2 = ctx.createLinearGradient(0, 0, 0, h * 0.7);
      vg2.addColorStop(0, `rgba(2,3,14,${0.62 * vk})`); vg2.addColorStop(0.7, `rgba(2,3,14,${0.4 * vk})`); vg2.addColorStop(1, 'rgba(2,3,14,0)');
      ctx.fillStyle = vg2; ctx.fillRect(0, 0, w, h * 0.7);
    }
    // luz dos pulsos
    const p = fin ? 0 : pulseAt(L, M.OPEN, 0.5) * 0.15;
    if (p > 0.005) { ctx.fillStyle = `rgba(255,240,190,${p})`; ctx.fillRect(0, 0, w, h); }
    // vinheta
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(2,2,12,0)'); vg.addColorStop(1, `rgba(2,2,12,${fin ? 0.32 : 0.5})`);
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
      ctx.shadowColor = '#ffd25e'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#fff6d8';
      spaced(ctx, T.name, w / 2, cy, sz * 0.22);
      ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 12;
      ctx.font = G.font(600, Math.max(13, sz * 0.36));
      ctx.fillStyle = '#ffe9b0';
      spaced(ctx, T.sub, w / 2, cy + sz * 0.7, 4);
      ctx.shadowBlur = 0;
      // oval dourado decorativo
      ctx.strokeStyle = 'rgba(255,226,140,0.85)'; ctx.lineWidth = 2;
      const mw = Math.min(w * 0.18, 150), my = cy - sz * 1.05;
      ctx.beginPath(); ctx.moveTo(w / 2 - mw, my); ctx.lineTo(w / 2 - 18, my); ctx.moveTo(w / 2 + 18, my); ctx.lineTo(w / 2 + mw, my); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(w / 2, my, 8, 12, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars,
    drawFloor, drawables, drawLight,
    get active() { return !!C; },
    get center() { return C; }
  };
})();
