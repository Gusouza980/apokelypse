/* ============ aurora-lake-fx.js — Lago da Aurora Congelada (arena do Suicune, evento) ============
 * Evento "Charmander contra Suicune". Um lago congelado à noite: gelo fosco em placas, margem de
 * neve, seis pilares de gelo 2×2 em anel (~11 tiles, a cada 60°) e a aurora no céu.
 *
 * Entrada A, "A trilha do vento" (tempos em M, segundos depois do teletransporte):
 *   neblina baixa → o vento norte varre a neblina → a aurora desce em colunas até o gelo no aro norte →
 *   o gelo racha numa trilha sinuosa até o centro → Suicune corre pela trilha deixando anéis de gelo →
 *   para no centro → as fitas da crina abrem a aurora e os pilares cintilam → título → luta.
 *
 * Desempenho: piso, rachaduras das placas, cicatriz da trilha e pilares são pré-renderizados (bake);
 * a aurora é um único overlay pré-renderizado (desenhado com deslocamento); sem shadowBlur, sem filter,
 * sem gradiente por quadro; partículas próprias ≤ 24 (função do tempo) e só com Settings.fx ≥ 1.
 *
 * Tudo é função do tempo local L (pular a cena = mudar L). O region-boss.js chama:
 * prepare · start · tick · camTarget · bars · drawFloor · drawables · drawLight · final · stop · marks · setLocal
 * e, na luta: pillars · plates · pillarTiles · drawField · pulse · setFury.
 */
G.AuroraLakeFX = (() => {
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
  const fxLvl = () => (G.Settings && G.Settings.fx != null ? G.Settings.fx : 1);

  /* ---------------- paleta (ficha) ---------------- */
  const SKY0 = '#0a1230';
  const SNOW = ['#9db8da', '#b6cce6', '#cfe1f7', '#e6f0fb'].map(h => u32(h));
  const ICE = ['#5c7fb2', '#6f93c4', '#7fa4d6', '#8fb6e6', '#a6c6ec'].map(h => u32(h));
  const SEAM_D = u32('#4a6a9c'), SEAM_L = u32('#b4cff0'), SPECK = u32('#e6f0fb'), RIM_D = u32('#16244c');
  const AUR = ['#8fffc0', '#8fe8ff', '#b79aff'];
  const sc8 = (arr, i) => arr[clamp(i | 0, 0, arr.length - 1)];

  /* ---------------- geometria ---------------- */
  const RB = 22.5;            // raio caminhável (= ARENA_R - 1.5)
  const HALF = 400;           // meia-largura do piso em células (25 tiles)
  const PR = 11;              // raio do anel de pilares (tiles)
  const PLATE = 5;            // placa do Gelo Fino: 5×5 tiles
  const PILLARS = [0, 1, 2, 3, 4, 5].map(k => {
    const a = k * Math.PI / 3;
    return [Math.round(PR * Math.cos(a) - 0.5), Math.round(PR * Math.sin(a) - 0.5)];
  });
  const TRAIL0 = -23.5;       // a trilha começa fora do aro norte
  /** Trilha sinuosa do aro norte ao centro (tiles, relativo ao centro). */
  function trailAt(s) {
    return [Math.sin(s * Math.PI * 2.4) * 2.6 * (1 - s * s), lerp(TRAIL0, 0, s)];
  }

  /* ---------------- linha do tempo (s depois do teletransporte) ---------------- */
  const M = {
    SWEEP0: 0.5, SWEEP1: 2.2,   // o vento norte varre a neblina
    AUR0: 1.8,                  // a aurora começa a descer
    TOUCH: 4.2,                 // a coluna toca o gelo (aro norte)
    CRACK1: 5.8,                // a rachadura chega ao centro
    RUN0: 5.0, STOP: 7.2,       // Suicune corre pela trilha e para no centro
    OPEN0: 7.4, OPEN1: 8.6,     // as fitas da crina abrem a aurora; pilares cintilam
    TITLE0: 8.0, TITLE1: 10.2,  // título
    BACK: 9.8,                  // câmera volta ao jogador
    END: 10.6
  };
  const CRACK_S0 = 0.1;       // a rachadura nasce já dentro do aro

  let ts = 32, C = null, Lt = 99, nowT = 0, anim = null, built = false, fury = 0;
  let floor = null, trail = null, trailCv = null, pillarSpr = null, pillarGlint = null;
  let auroraCv = null, colCv = null, fogCv = null, vigCv = null, glowW = null, glowC = null, titleCache = null;
  const pulses = [0, 0, 0, 0, 0, 0];

  /* ================= texturas ================= */
  const cpt = () => ts / PX;                   // células por tile
  function floorColor(x, y) {
    const c = cpt();
    const dx = (x - HALF) / c, dy = (y - HALF) / c, r = Math.hypot(dx, dy);
    if (r > 24.8) return 0;
    const h = hash(x, y, 3);
    const n = vnoise(x * 0.035, y * 0.035, 7);
    if (r > 21.2) {                                                   // margem de neve
      if (r > 23.6 && h < (r - 23.6) / 1.2) return RIM_D;
      if (r < 21.5) return SNOW[3];                                    // lábio claro da margem
      const drift = vnoise(x * 0.07, y * 0.05, 11);
      return sc8(SNOW, 0.8 + n * 1.6 + drift * 1.4 + (dy > 0 ? 0.3 : -0.2) - (r > 23 ? (r - 23) * 1.2 : 0));
    }
    // gelo fosco: manchas largas + estrias norte–sul (o vento)
    const streak = vnoise(x * 0.11, y * 0.018, 9);
    let col = sc8(ICE, 1 + n * 2.4 + streak * 1.6 - 0.6);
    const frost = vnoise(x * 0.06, y * 0.06, 13);
    if (frost > 0.74) col = SNOW[frost > 0.82 ? 2 : 1];
    if (h > 0.994) col = SPECK; else if (h < 0.004) col = ICE[0];
    // neve ao pé dos pilares
    for (const p of PILLARS) {
      const d = Math.hypot(dx - (p[0] + 0.5), dy - (p[1] + 0.5));
      if (d < 1.9 + n * 0.7) { col = sc8(SNOW, 1 + (1.9 - d) * 1.2 + h * 0.6); break; }
    }
    // anel gravado no centro
    if (Math.abs(r - 3.2) * c < 0.8) col = SNOW[2];
    // juntas das placas (5×5 tiles, centradas no centro), com um tremor leve
    if (r < 20.9) {
      const P = PLATE * c, o = P / 2;
      const jx = Math.round((vnoise(y * 0.12, 1, 21) - 0.5) * 4), jy = Math.round((vnoise(x * 0.12, 2, 23) - 0.5) * 4);
      const mx = ((Math.round(x - HALF + o - jx) % P) + P) % P, my = ((Math.round(y - HALF + o - jy) % P) + P) % P;
      if (mx === 0 || my === 0) col = SEAM_D;
      else if (mx === 1 || my === 1) col = SEAM_L;
    }
    return col;
  }
  function floorRows(y0, y1) {
    const N = HALF * 2;
    if (!floor) {
      const cv = mk(N, N), c = cv.getContext('2d');
      const im = c.createImageData(N, N);
      floor = { cv, c, im, d: new Uint32Array(im.data.buffer), done: 0, put: false };
    }
    if (floor.put) return;
    for (let y = Math.max(y0, floor.done); y < y1; y++) for (let x = 0; x < N; x++) floor.d[y * N + x] = floorColor(x, y);
    floor.done = Math.max(floor.done, y1);
    if (floor.done >= N) { floor.c.putImageData(floor.im, 0, 0); floor.put = true; floor.im = null; floor.d = null; }
  }
  function buildFloor() { floorRows(0, HALF * 2); }

  /** Células da rachadura da trilha (com hora de aparecer) e a cicatriz pré-renderizada. */
  function buildTrail() {
    if (trail) return;
    const c = cpt(), seen = new Set(), cells = [];
    const add = (cx, cy, s, w) => {
      const k = cx * 4096 + cy;
      if (seen.has(k)) return;
      seen.add(k);
      cells.push({ x: cx, y: cy, t: M.TOUCH + clamp((s - CRACK_S0) / (1 - CRACK_S0), 0, 1) * (M.CRACK1 - M.TOUCH), w });
    };
    for (let i = 0; i <= 1600; i++) {
      const s = CRACK_S0 + (1 - CRACK_S0) * i / 1600;
      const [tx, ty] = trailAt(s);
      const cx = Math.round(tx * c), cy = Math.round(ty * c);
      add(cx, cy, s, 1); add(cx + 1, cy, s, 0);
      if (i % 70 === 35) {                                            // ramos curtos da rachadura
        const a = (hash(i, 1, 41) < 0.5 ? 0 : Math.PI) + (hash(i, 2, 41) - 0.5) * 1.4, len = 5 + Math.floor(hash(i, 3, 41) * 8);
        for (let k = 1; k <= len; k++) add(Math.round(cx + Math.cos(a) * k), Math.round(cy + Math.sin(a) * k + k * 0.3), s + k * 0.002, 0);
      }
    }
    cells.sort((a, b) => a.t - b.t);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of cells) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    trail = { cells, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    trailCv = mk(trail.w, trail.h);
    const tc = trailCv.getContext('2d');
    for (const q of cells) {
      tc.fillStyle = q.w ? '#3d5c8e' : '#557aae';
      tc.fillRect(q.x - x0, q.y - y0, 1, 1);
      if (q.w) { tc.fillStyle = 'rgba(207,225,247,0.6)'; tc.fillRect(q.x - x0 + 2, q.y - y0, 1, 1); }
    }
  }

  function buildPillar() {
    if (pillarSpr) return;
    const W = 40, H = 80;
    const make = white => {
      const cv = mk(W, H), c = cv.getContext('2d');
      const im = c.createImageData(W, H), d = new Uint32Array(im.data.buffer);
      const k = h => u32(white ? '#ffffff' : h);
      rasterPoly(d, W, H, [[1, 74], [6, 68], [34, 68], [39, 74], [34, 79], [6, 79]], k('#cfe1f7'));   // monte de neve
      rasterPoly(d, W, H, [[6, 68], [34, 68], [36, 72], [4, 72]], k('#e6f0fb'));
      const prism = (cx, hw, yb, ys, yt, cl, cr, ce) => {
        rasterPoly(d, W, H, [[cx - hw, yb], [cx - hw, ys], [cx, yt], [cx, yb]], k(cl));
        rasterPoly(d, W, H, [[cx, yb], [cx, yt], [cx + hw, ys], [cx + hw, yb]], k(cr));
        rasterPoly(d, W, H, [[cx - hw * 0.5, yb - 5], [cx - hw * 0.5, ys + 4], [cx - hw * 0.15, yt + 8], [cx - hw * 0.15, yb - 5]], k(ce));
        rasterPoly(d, W, H, [[cx - hw, ys], [cx, yt], [cx + hw * 0.2, yt + 3], [cx - hw * 0.6, ys + 3]], k('#f4f9ff'));   // neve no topo
      };
      prism(11, 7, 72, 42, 30, '#a6c6ec', '#6f93c4', '#e6f0fb');
      prism(29, 7, 72, 36, 24, '#8fb6e6', '#5c7fb2', '#cfe1f7');
      prism(20, 10, 75, 18, 2, '#b8d4f2', '#7fa4d6', '#f4f9ff');
      if (!white) {                                                   // contorno escuro (legível sobre o gelo)
        const out = new Uint32Array(d.length), edge = u32('#2c4270');
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const o = y * W + x;
          if (d[o]) continue;
          if ((x > 0 && d[o - 1]) || (x < W - 1 && d[o + 1]) || (y > 0 && d[o - W]) || (y < H - 1 && d[o + W])) out[o] = edge;
        }
        for (let i = 0; i < d.length; i++) if (out[i]) d[i] = out[i];
      }
      c.putImageData(im, 0, 0);
      return cv;
    };
    pillarSpr = make(false); pillarGlint = make(true);
  }

  function buildSkyBits() {
    if (auroraCv) return;
    // aurora: um overlay só, contínuo nas bordas (rola na horizontal)
    const AW = 512, AH = 128;
    auroraCv = mk(AW, AH);
    const a = auroraCv.getContext('2d');
    for (let b = 0; b < 3; b++) {
      for (let i = 0; i < AW; i += 2) {
        const u = i / AW;
        const yo = AH * (0.18 + b * 0.1) + Math.sin(u * TAU * 2 + b * 2.1) * 0.12 * AH + Math.sin(u * TAU * 5 + b) * 0.05 * AH;
        const ht = AH * (0.32 + 0.22 * (0.5 + 0.5 * Math.sin(u * TAU * 3 + b * 1.3)));
        const al = 0.18 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(u * TAU * 4 - b * 2.1), 1.5);
        const g = a.createLinearGradient(0, yo, 0, yo + ht);
        g.addColorStop(0, rgba(AUR[b], 0)); g.addColorStop(0.55, rgba(AUR[b], al * 0.45)); g.addColorStop(0.88, rgba(AUR[b], al)); g.addColorStop(1, rgba(AUR[b], 0));
        a.fillStyle = g; a.fillRect(i, yo, 2, ht);
      }
    }
    // coluna de aurora: três faixas (verde, ciano, violeta), apagando no alto
    colCv = mk(48, 256);
    const k = colCv.getContext('2d');
    for (let b = 0; b < 3; b++) {
      const g = k.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, rgba(AUR[b], 0)); g.addColorStop(0.6, rgba(AUR[b], 0.5)); g.addColorStop(1, rgba(AUR[b], 0.95));
      k.fillStyle = g; k.fillRect(b * 16, 0, 16, 256);
    }
    k.globalCompositeOperation = 'destination-in';
    const hg = k.createLinearGradient(0, 0, 48, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.2, 'rgba(0,0,0,1)'); hg.addColorStop(0.8, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = hg; k.fillRect(0, 0, 48, 256);
    // neblina baixa
    fogCv = mk(192, 108);
    const f = fogCv.getContext('2d');
    for (let i = 0; i < 30; i++) {
      const x = hash(i, 1, 61) * 192, y = 20 + hash(i, 2, 61) * 100, r = 18 + hash(i, 3, 61) * 34;
      const g = f.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(207,225,247,0.34)'); g.addColorStop(1, 'rgba(207,225,247,0)');
      f.fillStyle = g; f.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // vinheta e brilhos
    vigCv = mk(128, 128);
    const v = vigCv.getContext('2d'), vg = v.createRadialGradient(64, 64, 34, 64, 64, 92);
    vg.addColorStop(0, 'rgba(5,10,28,0)'); vg.addColorStop(1, 'rgba(5,10,28,0.42)');
    v.fillStyle = vg; v.fillRect(0, 0, 128, 128);
    const glow = col => {
      const cv = mk(64, 64), c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba(col, 0.95)); g.addColorStop(0.3, rgba(col, 0.4)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      return cv;
    };
    glowW = glow('#ffffff'); glowC = glow('#8fe8ff');
  }

  function prepare(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    buildSkyBits(); buildPillar(); buildTrail(); buildFloor();
  }
  /** Passos para o warm() do region-boss: um por quadro (o piso em quatro faixas). */
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    const N = HALF * 2;
    return [() => { buildSkyBits(); buildPillar(); buildTrail(); },
      () => floorRows(0, N / 4), () => floorRows(N / 4, N / 2), () => floorRows(N / 2, N * 3 / 4), () => floorRows(N * 3 / 4, N)];
  }
  function start(center) {
    ts = G.Tiles.T * PX;
    prepare(ts);
    C = { x: center.x, y: center.y };
    Lt = 0; nowT = performance.now() / 1000; fury = 0;
    for (let i = 0; i < pulses.length; i++) pulses[i] = 0;
    built = true;
    const im = G.Sprites.animMeta(245, 'Idle');            // mesma escala que o inimigo (enemy.js bossScale)
    anim = new G.Sprites.Animator(245, clamp(Math.round(110 / ((im ? im.ay : 30) * PX) * 2) / 2, 1, 2));
    anim.dir = 0;
    anim.loop('Idle', 1);
    titleCache = null;
  }
  function quietBed() { if (G.Audio && G.Audio.suicuneAir) G.Audio.suicuneAir(-1, -1, 0); }
  function stop() { C = null; anim = null; built = false; Lt = 99; fury = 0; quietBed(); }
  function setLocal(L) { Lt = L; }
  function final() { nowT = performance.now() / 1000; Lt = 99; quietBed(); }
  function marks(portT) {
    const T = { TITLE: 0.8, FLASH: 3.2, PORT: portT };
    for (const k in M) T[k] = portT + M[k];
    T.DESC = 999; T.LAND = T.BACK;
    return T;
  }
  function pillarTiles() { return PILLARS; }
  /** Pilares em px do mundo: { x, y (centro do bloco 2×2), r (meia-largura), i }. Abrigo e espelho da luta. */
  function pillars() {
    if (!C) return [];
    return PILLARS.map((p, i) => ({ x: C.x + (p[0] + 0.5) * ts, y: C.y + (p[1] + 0.5) * ts, r: ts, i }));
  }
  /** Placas do Gelo Fino (5×5 tiles) em px do mundo: { x, y (centro), h (meia-largura), i, j }. */
  let plateCache = null;
  function plates() {
    if (!C) return [];
    if (plateCache && plateCache.cx === C.x && plateCache.cy === C.y) return plateCache.list;
    const out = [];
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      if (Math.hypot(i * PLATE, j * PLATE) > 20.6) continue;
      out.push({ x: C.x + i * PLATE * ts, y: C.y + j * PLATE * ts, h: PLATE * ts / 2, i, j });
    }
    plateCache = { cx: C.x, cy: C.y, list: out };
    return out;
  }
  /** Pilar pisca (aviso do Raio Aurora). */
  function pulse(i, secs) { if (i >= 0 && i < pulses.length) pulses[i] = performance.now() / 1000 + (secs || 0.5); }
  function setFury(k) { fury = k | 0; }

  /* ================= funções do tempo local ================= */
  const runS = L => smooth((L - M.RUN0) / (M.STOP - M.RUN0));
  function runner(L) {
    if (L >= 99 || L < M.RUN0) return null;
    const s = runS(L), [tx, ty] = trailAt(s), [ux, uy] = trailAt(Math.min(1, s + 0.01));
    const ang = s >= 1 ? Math.PI / 2 : Math.atan2(uy - ty, ux - tx);
    return { x: C.x + tx * ts, y: C.y + ty * ts, ang, moving: L < M.STOP, a: smooth((L - M.RUN0) / 0.25) };
  }
  const auroraK = L => {
    if (L >= 99) return 0.42 + 0.12 * fury;
    const desc = smooth((L - M.AUR0) / (M.TOUCH - M.AUR0));
    const open = smooth((L - M.OPEN0) / (M.OPEN1 - M.OPEN0));
    return 0.06 + 0.4 * desc + 0.55 * open - 0.35 * smooth((L - M.TITLE1 + 1) / 1.4);
  };
  const fogK = L => (L >= 99 ? 0.1 : L < M.SWEEP0 ? 0.9 : lerp(0.9, 0.1, smooth((L - M.SWEEP0) / (M.SWEEP1 - M.SWEEP0))));
  const sweepI = L => (L >= 99 ? 0 : smooth((L - M.SWEEP0 + 0.2) / 0.5) * (1 - smooth((L - M.SWEEP1 + 0.3) / 0.8)));
  const columnK = L => (L >= 99 ? 0 : smooth((L - M.AUR0) / 0.4) * (1 - smooth((L - M.TOUCH - 0.2) / 1.2)));
  const NORTH = () => { const [x, y] = trailAt(CRACK_S0); return { x: C.x + x * ts, y: C.y + y * ts }; };
  const RING_DT = 0.2;

  /* ================= tick: sons ================= */
  function tick(prev, L, dt) {
    if (!C || !built) return;
    nowT = performance.now() / 1000;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX;
    if (A.suicuneAir) {
      if (L >= M.END) A.suicuneAir(-1, -1, 0);
      else {
        const I = sweepI(L), late = 0.25 * smooth((L - M.TOUCH) / 1) * (1 - smooth((L - M.BACK) / 0.8));
        A.suicuneAir(0.004 + 0.04 * I + 0.01 * late, 0.002 + 0.01 * late, 380 + 900 * I);
      }
    }
    if (at(M.SWEEP0)) A.sfx('whoosh');
    if (at(M.AUR0)) A.sfx('shimmer');
    if (at(M.TOUCH)) {
      const n = NORTH();
      A.sfx('break'); if (A.suicuneChime) A.suicuneChime(0.95);
      G.Camera.kick(0.3);
      G.Game.flash('#e6f6ff', 0.25);
      for (let i = 0; i < 2; i++) FX.ring(n.x, n.y, 8 + i * 8, 140 + i * 90, i ? '#8fe8ff' : '#ffffff', 0.7 + i * 0.2, 4 - i);
    }
    for (let k = 1; k <= 4; k++) if (at(M.TOUCH + k * 0.35) && A.suicuneChime) A.suicuneChime(0.2 + k * 0.15);   // a rachadura corre
    if (L >= M.RUN0 && L < M.STOP) {
      const k0 = Math.floor((prev - M.RUN0) / RING_DT), k1 = Math.floor((L - M.RUN0) / RING_DT);
      if (k1 > k0 && A.suicuneStep) A.suicuneStep(0.5 + 0.4 * Math.sin(k1));
    }
    if (at(M.RUN0) && anim) anim.loop('Walk', 2.6);
    if (at(M.STOP)) {
      if (A.suicuneLand) A.suicuneLand();
      G.Camera.kick(0.5);
      for (let i = 0; i < 3; i++) FX.ring(C.x, C.y, 12 + i * 10, 260 + i * 120, i % 2 ? '#8fe8ff' : '#e6f6ff', 0.8 + i * 0.2, 5 - i);
      if (anim) anim.loop('Idle', 1);
    }
    if (at(M.OPEN0)) {
      if (A.suicuneCall) A.suicuneCall(); else A.sfx('roar');
      G.Camera.kick(0.6);
      G.Game.flash('#eafff4', 0.3);
      if (anim) anim.play('Attack', { speed: 0.7 });
    }
    for (let i = 0; i < 6; i++) if (at(M.OPEN0 + 0.2 + i * 0.14) && A.suicuneChime) A.suicuneChime(i / 6);
    if (at(M.OPEN0 + 1.5) && anim) anim.loop('Idle', 1);
    if (at(M.BACK)) { A.sfx('shimmer'); FX.ring(C.x, C.y - 30, 14, 480, '#cfe1f7', 0.9, 5); }
    if (anim && L >= M.RUN0) {
      const r = runner(L);
      if (r && r.moving) anim.dir = G.Sprites.dirFromAngle(r.ang);
      else if (L >= M.STOP) anim.dir = 0;
      anim.update(dt);
    }
  }

  /* ================= câmera (em tiles, relativo ao centro) ================= */
  const KF = [
    [0.0, 0.0, -2.0, 0.95],
    [M.SWEEP0, 0.0, -2.5, 0.95],
    [M.SWEEP1, 0.0, -7.0, 0.92],
    [3.4, 0.0, -17.0, 0.86],
    [M.TOUCH, 0.0, -18.5, 0.95],
    [M.RUN0, 0.0, -18.0, 1.0],
    [M.STOP, 0.0, -1.5, 1.12],
    [M.OPEN0 + 0.6, 0.0, -2.2, 1.2],
    [M.TITLE0 + 0.8, 0.0, -1.4, 1.1],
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
    // corrida: a câmera acompanha de lado
    const w = smooth((L - M.RUN0 + 0.3) / 0.5) * (1 - smooth((L - M.STOP) / 0.6));
    if (w > 0 && L < 99) {
      const s = runS(L), [tx, ty] = trailAt(s);
      x = lerp(x, tx + 2.6, w); y = lerp(y, ty + 0.4, w); z = lerp(z, 1.06, w);
    }
    const t = performance.now() / 1000;
    x += Math.sin(t * 0.6) * 0.05; y += Math.cos(t * 0.8) * 0.04;
    return { x: C.x + x * ts, y: C.y + y * ts, zoom: z };
  }
  function bars(L) {
    const inn = smooth((L - 0.2) / 0.9);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.8, 0, 1) : 1;
    return inn * out;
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

  function drawTrail(ctx, L) {
    const ox = C.x, oy = C.y;
    if (L >= 99 || L >= M.CRACK1 + 0.6) {
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = L >= 99 ? 0.55 : 0.85;
      ctx.drawImage(trailCv, ox + trail.x0 * PX, oy + trail.y0 * PX, trail.w * PX, trail.h * PX);
      ctx.restore();
      if (L >= 99) return;
    }
    if (L < M.TOUCH) return;
    ctx.save();
    for (const q of trail.cells) {
      if (q.t > L) break;
      const age = L - q.t;
      if (L >= M.CRACK1 + 0.6 && age > 0.6) continue;               // já está na cicatriz
      const hot = 1 - clamp(age / 0.6, 0, 1);
      ctx.globalAlpha = 0.55 + 0.45 * hot;
      ctx.fillStyle = hot > 0.3 ? '#f4fbff' : q.w ? '#3d5c8e' : '#557aae';
      ctx.fillRect(ox + q.x * PX, oy + q.y * PX, PX, PX);
    }
    ctx.restore();
  }

  function iceRing(ctx, x, y, age, life, v, col, w) {
    if (age < 0 || age > life) return;
    const r = 6 + v * Math.min(age, 0.5) + v * 0.15 * Math.max(0, age - 0.5);   // abre rápido e "congela"
    ctx.globalAlpha = (1 - age / life) * 0.8; ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, 0, 0, TAU); ctx.stroke();
  }
  function drawRunRings(ctx, L) {
    if (L >= 99 || L < M.RUN0) return;
    ctx.save();
    const n = Math.floor((Math.min(L, M.STOP) - M.RUN0) / RING_DT);
    for (let k = Math.max(0, n - 10); k <= n; k++) {
      const tk = M.RUN0 + k * RING_DT, age = L - tk;
      const [tx, ty] = trailAt(runS(tk));
      iceRing(ctx, C.x + tx * ts, C.y + ty * ts + 4, age, 2.0, 70, k % 2 ? '#8fe8ff' : '#e6f6ff', 2);
    }
    if (L >= M.STOP) {
      const age = L - M.STOP;
      iceRing(ctx, C.x, C.y + 4, age, 3.0, 260, '#ffffff', 3);
      iceRing(ctx, C.x, C.y + 4, age - 0.2, 3.0, 220, '#8fe8ff', 2);
    }
    ctx.restore();
  }

  function drawReflections(ctx, L) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.16;
    const W = pillarSpr.width * PX, H = pillarSpr.height * PX;
    for (const p of pillars()) {
      if (!G.Camera.sees(p.x, p.y + H * 0.3, 120)) continue;
      const by = p.y + ts * 0.9;
      ctx.save(); ctx.translate(p.x, by); ctx.scale(1, -0.45);
      ctx.drawImage(pillarSpr, -W / 2, -H, W, H);
      ctx.restore();
    }
    const r = runner(L);
    if (anim && (r || (L < 99 && L >= M.STOP))) {
      const x = r ? r.x : C.x, y = r ? r.y : C.y;
      ctx.globalAlpha = 0.22 * (r ? r.a : 1);
      ctx.translate(x, y + 2); ctx.scale(1, -0.5); ctx.translate(-x, -(y + 2));
      anim.draw(ctx, x, y);
    }
    ctx.restore();
  }

  /** Céu refletido no gelo (o mesmo overlay da aurora, invertido e bem fraco). */
  function drawSkyMirror(ctx, L) {
    const k = auroraK(L) * 0.2;
    if (k < 0.01) return;
    const cam = G.Camera;
    ctx.save();
    ctx.beginPath(); ctx.arc(C.x, C.y, 21 * ts, 0, TAU); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.3, k);
    const w = cam.w * 1.3, h = cam.h * 0.7, x0 = cam.left() - cam.w * 0.15, y0 = cam.top() + cam.h * 0.35;
    ctx.translate(0, y0 + h); ctx.scale(1, -1);
    ctx.drawImage(auroraCv, x0, 0, w, h);
    ctx.restore();
  }

  function drawFloor(ctx) {
    if (!C || !built) return;
    const L = Lt, cam = G.Camera;
    nowT = performance.now() / 1000;
    ctx.fillStyle = SKY0;
    ctx.fillRect(cam.left() - 4, cam.top() - 4, cam.w + 8, cam.h + 8);
    const view = cellView();
    if (view && floor && floor.put) {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(floor.cv, view.sx, view.sy, view.sw, view.sh, view.dx, view.dy, view.sw * PX, view.sh * PX);
      ctx.restore();
    }
    drawSkyMirror(ctx, L);
    drawTrail(ctx, L);
    // brilhos do gelo (sem estado: função do relógio)
    ctx.save();
    ctx.fillStyle = '#f4fbff';
    for (let i = 0; i < 48; i++) {
      const gx = C.x + (hash(i, 1, 7) - 0.5) * 40 * ts, gy = C.y + (hash(i, 2, 7) - 0.5) * 40 * ts;
      if (!cam.sees(gx, gy, 10)) continue;
      const a = Math.pow(0.5 + 0.5 * Math.sin(nowT * (0.9 + hash(i, 3, 7)) + i * 3.1), 6) * 0.8;
      if (a < 0.05) continue;
      ctx.globalAlpha = a;
      ctx.fillRect(sn(gx), sn(gy), PX, PX); ctx.fillRect(sn(gx) - PX, sn(gy), PX * 3, PX * 0.5);
    }
    ctx.restore();
    drawRunRings(ctx, L);
    drawReflections(ctx, L);
  }

  /* ================= estado da luta (vem do region-boss) ================= */
  /**
   * st: { snow:[{x,y,r,t,life}], holes:[{p,t,warn,sink,life}], pure:[{x,y,r,t,warn,life}],
   *       waves:[{x,y,t,spd,life}], gusts:[{x,y,ang,len,t,life}], inPure:bool, pl }
   */
  function drawField(ctx, st) {
    if (!C || !st) return;
    const now = performance.now() / 1000, cam = G.Camera;
    ctx.save();
    // rastro de neve (só lentifica)
    if (st.snow && st.snow.length) {
      for (const s of st.snow) {
        if (!cam.sees(s.x, s.y, s.r)) continue;
        const a = Math.min(1, (s.life - s.t) / 0.6) * Math.min(1, s.t / 0.15);
        ctx.globalAlpha = 0.5 * a; ctx.fillStyle = '#e6f0fb';
        ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.72, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.8 * a; ctx.fillStyle = '#ffffff';
        for (let k = 0; k < 4; k++) ctx.fillRect(sn(s.x + (hash(k, s.id, 3) - 0.5) * s.r * 1.4), sn(s.y + (hash(k, s.id, 4) - 0.5) * s.r), PX, PX);
      }
    }
    // placas do Gelo Fino: aviso (contorno branco + xadrez fino), buraco de água gelada, recongelar
    if (st.holes && st.holes.length) {
      for (const q of st.holes) {
        const p = q.p, h = p.h;
        if (!cam.sees(p.x, p.y, h)) continue;
        if (q.t < q.sink) {
          const k = clamp(q.t / q.sink, 0, 1), blink = k > 0.7 && Math.sin(now * 22) > 0;
          ctx.globalAlpha = 0.16 + 0.18 * k; ctx.fillStyle = '#0a1230';
          const S = 8, n = Math.round(h * 2 / S);
          for (let j = 0; j < n; j++) for (let i = (j & 1); i < n; i += 2) ctx.fillRect(p.x - h + i * S, p.y - h + j * S, S, S);
          ctx.globalAlpha = blink ? 1 : 0.75; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
          ctx.strokeRect(p.x - h + 2, p.y - h + 2, h * 2 - 4, h * 2 - 4);
          ctx.globalAlpha = 0.9; ctx.strokeStyle = '#2c4270'; ctx.lineWidth = 2;      // rachaduras crescendo
          ctx.beginPath();
          for (let c = 0; c < 4; c++) {
            const a = c * 1.57 + hash(p.i, p.j, c) * 1.2, len = h * (0.35 + 0.6 * k);
            ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a) * len * 0.5 + 6, p.y + Math.sin(a) * len * 0.5); ctx.lineTo(p.x + Math.cos(a + 0.3) * len, p.y + Math.sin(a + 0.3) * len);
          }
          ctx.stroke();
        } else {
          const age = q.t - q.sink, out = clamp((q.life - age) / 0.8, 0, 1);
          ctx.globalAlpha = 0.92 * out; ctx.fillStyle = '#1b2a5c';
          ctx.fillRect(p.x - h + 4, p.y - h + 4, h * 2 - 8, h * 2 - 8);
          ctx.globalAlpha = 0.55 * out; ctx.fillStyle = '#2f4a86';
          for (let r = 0; r < 4; r++) {
            const yy = p.y - h + 14 + ((r * 37 + now * 12) % (h * 2 - 28));
            ctx.fillRect(p.x - h * 0.6 + Math.sin(now * 1.3 + r) * 10, sn(yy), h * 1.0, PX);
          }
          ctx.globalAlpha = out; ctx.strokeStyle = '#e6f0fb'; ctx.lineWidth = 3;     // borda de gelo quebrado
          ctx.strokeRect(p.x - h + 4, p.y - h + 4, h * 2 - 8, h * 2 - 8);
          if (age < 0.4) { ctx.globalAlpha = (1 - age / 0.4) * 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - h, p.y - h, h * 2, h * 2); }
        }
      }
    }
    // Purificação: círculos de água pura (disco tracejado branco + gotas que sobem)
    if (st.pure && st.pure.length) {
      for (const c of st.pure) {
        if (!cam.sees(c.x, c.y, c.r)) continue;
        const warm = c.t < c.warn, k = warm ? c.t / c.warn : 1, out = clamp((c.warn + c.life - c.t) / 0.6, 0, 1);
        ctx.globalAlpha = (warm ? 0.08 + 0.12 * k : 0.2) * out; ctx.fillStyle = '#8fe8ff';
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.75, 0, 0, TAU); ctx.fill();
        if (warm) { ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * k, c.r * 0.75 * k, 0, 0, TAU); ctx.fill(); }
        ctx.globalAlpha = (warm ? 0.7 : 0.95) * out; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.setLineDash(warm ? [6, 6] : [10, 5]); ctx.lineDashOffset = -now * 18;
        ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.75, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        if (!warm && fxLvl() >= 1) {
          ctx.fillStyle = '#e6f6ff';
          for (let i = 0; i < 8; i++) {
            const u = (now * 0.6 + hash(i, c.id, 9)) % 1, a = hash(i, c.id, 8) * TAU, rr = Math.sqrt(hash(i, c.id, 7)) * c.r * 0.85;
            ctx.globalAlpha = (1 - u) * 0.85 * out;
            ctx.fillRect(sn(c.x + Math.cos(a) * rr), sn(c.y + Math.sin(a) * rr * 0.75 - u * 40), PX, PX * 2);
          }
        }
      }
    }
    // chama abafada: gota azul sobre o jogador enquanto as recargas correm à metade
    if (st.inPure && st.pl && !st.pl.dead) {
      const p = st.pl, bob = Math.sin(now * 6) * 2;
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#8fe8ff';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 62 + bob); ctx.quadraticCurveTo(p.x + 7, p.y - 50 + bob, p.x, p.y - 46 + bob); ctx.quadraticCurveTo(p.x - 7, p.y - 50 + bob, p.x, p.y - 62 + bob); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // Oleada: arco branco da frente da onda, cortado onde os pilares fazem sombra
    if (st.waves && st.waves.length) {
      const ps = pillars();
      for (const w of st.waves) {
        const R = w.r0 + w.spd * Math.max(0, w.t);
        if (w.t > w.life) continue;
        ctx.globalAlpha = w.t < 0 ? 0.5 : 0.9 * (1 - w.t / w.life); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w.t < 0 ? 2 : 4;
        const N = 120, cut = [];
        for (const p of ps) {
          const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy);
          if (d < R) cut.push({ a: Math.atan2(dy, dx), half: Math.asin(Math.min(1, p.r * 1.15 / Math.max(d, 1))) });
        }
        ctx.beginPath();
        let open = false;
        for (let i = 0; i <= N; i++) {
          const a = w.a0 + i / N * TAU;
          let shade = false;
          for (const c of cut) { const da = Math.abs(((a - c.a + Math.PI) % TAU + TAU) % TAU - Math.PI); if (da < c.half) { shade = true; break; } }
          if (!shade && w.gap != null) { const dg = Math.abs(((a - w.gap + Math.PI) % TAU + TAU) % TAU - Math.PI); if (dg < w.gapW) shade = true; }
          const x = w.x + Math.cos(a) * R, y = w.y + Math.sin(a) * R;
          if (shade) { open = false; continue; }
          if (!open) { ctx.moveTo(x, y); open = true; } else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    // Viento del Norte: linha tracejada branca antes de cada rajada
    if (st.gusts && st.gusts.length) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      for (const g of st.gusts) {
        if (g.t < 0 || g.t > g.life) continue;
        ctx.globalAlpha = 0.35 + 0.5 * (g.t / g.life);
        ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + Math.cos(g.ang) * g.len, g.y + Math.sin(g.ang) * g.len); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    // Rayo Aurora: contorno branco igual e padrão próprio por ramo (sólido · listrado · pontilhado)
    for (const h of G.Hazards.all()) {
      if (!h.sui || h.hit || h.kind !== 'beam') continue;
      const k = Math.min(1, h.t / h.delay);
      ctx.save();
      ctx.translate(h.x, h.y); ctx.rotate(h.angle);
      const w = h.w, L = h.len;
      ctx.globalAlpha = 0.32 + 0.4 * k; ctx.fillStyle = h.color;
      if (h.sui === 'stripe') {
        for (let x = 0; x < L; x += 18) ctx.fillRect(x, -w / 2, 8, w);
      } else if (h.sui === 'dot') {
        for (let x = 6; x < L; x += 16) for (let y = -w / 2 + 6; y < w / 2 - 2; y += 14) ctx.fillRect(x, y, 5, 5);
      } else {
        ctx.fillRect(0, -w * 0.18, L, w * 0.36);
      }
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.strokeRect(0, -w / 2, L, w);
      ctx.restore();
    }
    // pilar marcado: anel no chão
    for (const p of pillars()) {
      const left = pulses[p.i] - now;
      if (left <= 0) continue;
      ctx.globalAlpha = Math.min(1, left * 3) * (0.55 + 0.45 * Math.sin(now * 20)); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + ts * 0.6, ts * 1.7, ts * 1.2, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  /* ================= objetos (ordem por Y) ================= */
  function drawPillar(ctx, p, L) {
    const W = pillarSpr.width * PX, H = pillarSpr.height * PX, by = p.y + ts * 0.9;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pillarSpr, p.x - W / 2, by - H, W, H);
    let g = 0;
    if (L < 99) g = Math.max(smooth((L - (M.OPEN0 + 0.2 + p.i * 0.14)) / 0.12) * (1 - smooth((L - (M.OPEN0 + 0.5 + p.i * 0.14)) / 0.5)), 0);
    const left = pulses[p.i] - nowT;
    if (left > 0) g = Math.max(g, 0.35 + 0.35 * Math.sin(nowT * 24));
    if (g > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = g * 0.75;
      ctx.drawImage(pillarGlint, p.x - W / 2, by - H, W, H);
      ctx.globalAlpha = g * 0.6;
      ctx.drawImage(glowC, p.x - 70, by - H * 0.65 - 60, 140, 140);
    }
    ctx.restore();
  }

  /** Fitas da crina (células, sem brilho por gradiente). */
  function drawRibbons(ctx, hx, hy, t, spread, a) {
    if (a < 0.02) return;
    ctx.save();
    const cols = ['#ffffff', AUR[1], AUR[0], AUR[2], AUR[1]];
    for (let r = 0; r < 5; r++) {
      const base = -Math.PI / 2 + (r - 2) * (0.16 + 0.34 * spread);
      const len = (46 + r * 8) * (0.7 + 0.9 * spread);
      ctx.fillStyle = cols[r];
      for (let j = 1; j <= 22; j++) {
        const s = j / 22, wav = Math.sin(s * 7 - t * 5 + r * 1.7) * (2 + 12 * s);
        const x = hx + Math.cos(base) * s * len - Math.sin(base) * wav, y = hy + Math.sin(base) * s * len + Math.cos(base) * wav;
        ctx.globalAlpha = a * (1 - s * 0.8);
        const z = s < 0.4 ? PX * 2 : PX;
        ctx.fillRect(sn(x), sn(y), z, z);
      }
    }
    ctx.restore();
  }

  function drawRunner(ctx, L) {
    const r = runner(L);
    const x = r ? r.x : C.x, y = r ? r.y : C.y;
    ctx.save();
    if (r) ctx.globalAlpha = r.a;
    anim.draw(ctx, x, y);
    ctx.restore();
    if (L >= M.OPEN0 - 0.2) {
      const sp = smooth((L - M.OPEN0) / 0.8), a = smooth((L - M.OPEN0 + 0.2) / 0.3) * (1 - 0.5 * smooth((L - M.TITLE1 + 0.6) / 1));
      drawRibbons(ctx, x - 4, y - 92, nowT, sp, a);
    } else if (r && r.moving) {
      drawRibbons(ctx, x - Math.cos(r.ang) * 10, y - 88, nowT, 0.1, 0.8);
    }
  }

  function drawables() {
    if (!C || !built) return [];
    const L = Lt, cam = G.Camera, out = [];
    for (const p of pillars()) {
      if (!cam.sees(p.x, p.y - 60, 120)) continue;
      out.push({ y: p.y + ts * 0.5, draw: ctx => drawPillar(ctx, p, L) });
    }
    if (L < 99 && L >= M.RUN0 && anim) {
      const r = runner(L);
      out.push({ y: (r ? r.y : C.y) + 2, draw: ctx => drawRunner(ctx, L) });
    }
    return out;
  }

  /* ================= luz, aurora e título (espaço de tela) ================= */
  function titleLines() {
    if (titleCache) return titleCache;
    const tr = s => (G.T ? G.T(s) : s);
    titleCache = { name: 'SUICUNE', sub: tr('Encarnación del Viento del Norte') };
    return titleCache;
  }
  function spaced(ctx, txt, cx, y, gap, outline) {
    let tot = 0;
    const ws = [];
    for (const ch of txt) { const w = ctx.measureText(ch).width; ws.push(w); tot += w + gap; }
    tot -= gap;
    let x = cx - tot / 2, i = 0;
    ctx.textAlign = 'left';
    const fill = ctx.fillStyle;
    for (const ch of txt) {
      if (outline) {                                                  // contorno sem shadowBlur
        ctx.fillStyle = outline;
        ctx.fillText(ch, x - 2, y); ctx.fillText(ch, x + 2, y); ctx.fillText(ch, x, y - 2); ctx.fillText(ch, x, y + 2);
        ctx.fillStyle = fill;
      }
      ctx.fillText(ch, x, y); x += ws[i++] + gap;
    }
  }
  function drawLight(ctx, w, h) {
    if (!C || !built || !G.Camera) return;
    const L = Lt, cam = G.Camera, now = performance.now() / 1000, lvl = fxLvl();
    ctx.save();
    ctx.fillStyle = 'rgba(10,18,48,0.16)';                            // noite
    ctx.fillRect(0, 0, w, h);
    // aurora no céu: um overlay só, rolando devagar (parado com fx = 0)
    const ak = clamp(auroraK(L), 0, 1);
    if (ak > 0.01 && auroraCv) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ak * (lvl >= 1 ? 1 : 0.7);
      const aw = Math.max(w * 1.25, 640), ah = h * 0.42, off = lvl >= 1 ? (now * 9) % aw : 0;
      ctx.drawImage(auroraCv, -off, 0, aw, ah);
      if (aw - off < w) ctx.drawImage(auroraCv, aw - off, 0, aw, ah);
      ctx.globalCompositeOperation = 'source-over';
    }
    // colunas de aurora que descem até o gelo (aro norte)
    const ck = columnK(L);
    if (ck > 0.01) {
      const n = NORTH(), sx = (n.x - cam.left()) * cam.scale, sy = (n.y - cam.top()) * cam.scale;
      const grow = easeOut((L - M.AUR0) / (M.TOUCH - M.AUR0));
      const bottom = lerp(-h * 0.1, sy, grow);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const cw = (120 - i * 24) * cam.scale, dx = Math.sin(now * 0.9 + i * 2.1) * 18 * cam.scale + (i - 1) * 36 * cam.scale;
        ctx.globalAlpha = ck * (0.9 - i * 0.2);
        ctx.drawImage(colCv, sx + dx - cw / 2, -h * 0.1, cw, Math.max(1, bottom + h * 0.1));
      }
      if (L >= M.TOUCH - 0.1) {
        const fk = 1 - smooth((L - M.TOUCH) / 1.0), r = (120 + 160 * smooth((L - M.TOUCH) / 0.6)) * cam.scale;
        ctx.globalAlpha = fk * 0.9;
        ctx.drawImage(glowW, sx - r, sy - r * 0.7, r * 2, r * 1.4);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // neblina baixa: o vento norte a empurra para o sul (para baixo na tela)
    const fk = fogK(L);
    if (fk > 0.01 && fogCv) {
      const push = L >= 99 ? 0 : smooth((L - M.SWEEP0) / (M.SWEEP1 - M.SWEEP0)) * h * 0.9;
      const drift = (now * 6) % (w * 0.2);
      ctx.globalAlpha = fk;
      ctx.drawImage(fogCv, -w * 0.1 - drift, h * 0.15 + push, w * 1.4, h * 1.0);
    }
    // vento: estrias norte → sul durante a varredura
    const I = sweepI(L);
    if (I > 0.02 && lvl >= 1) {
      ctx.fillStyle = '#e6f6ff';
      for (let i = 0; i < 12; i++) {
        const x = hash(i, 1, 91) * w, sp = 700 + hash(i, 2, 91) * 600, len = 60 + hash(i, 3, 91) * 90;
        const y = ((now * sp + hash(i, 4, 91) * h * 2) % (h + len * 2)) - len;
        ctx.globalAlpha = 0.18 * I;
        ctx.fillRect(Math.round(x), Math.round(y), 2, len);
      }
    }
    // flocos: 24 partículas no máximo, função do tempo, só com fx ≥ 1
    if (lvl >= 1) {
      const wind = 1 + 5 * I;
      ctx.fillStyle = '#f4f9ff';
      for (let i = 0; i < 24; i++) {
        const vx = (hash(i, 1, 33) - 0.5) * 30 - 10, vy = (24 + hash(i, 2, 33) * 30) * wind;
        const x = ((hash(i, 3, 33) * w + now * vx + Math.sin(now * 1.3 + i) * 10) % w + w) % w;
        const y = ((hash(i, 4, 33) * h + now * vy) % h + h) % h;
        const s = hash(i, 5, 33) < 0.3 ? 3 : 2;
        ctx.globalAlpha = 0.35 + 0.45 * hash(i, 6, 33);
        ctx.fillRect(Math.round(x), Math.round(y), s, I > 0.2 ? s * 3 : s);
      }
    }
    ctx.globalAlpha = 1;
    if (vigCv) ctx.drawImage(vigCv, 0, 0, w, h);
    // título
    if (L < 99 && L >= M.TITLE0 && L < M.TITLE1) {
      const a = smooth((L - M.TITLE0) / 0.6) * (1 - smooth((L - (M.TITLE1 - 0.6)) / 0.6));
      const T = titleLines();
      const cy = h * 0.2, sz = Math.max(26, Math.min(58, w * 0.055));
      ctx.globalAlpha = a;
      ctx.textBaseline = 'alphabetic';
      ctx.font = G.font(800, sz);
      ctx.fillStyle = '#f2f9ff';
      spaced(ctx, T.name, w / 2, cy, sz * 0.22, '#0a1230');
      ctx.font = G.font(600, Math.max(13, sz * 0.36));
      ctx.fillStyle = '#8fe8ff';
      spaced(ctx, T.sub, w / 2, cy + sz * 0.7, 4, '#0a1230');
      // floco decorativo e linhas
      const mw = Math.min(w * 0.18, 150), fy = cy - sz * 1.05;
      ctx.strokeStyle = 'rgba(207,225,247,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w / 2 - mw, fy); ctx.lineTo(w / 2 - 16, fy); ctx.moveTo(w / 2 + 16, fy); ctx.lineTo(w / 2 + mw, fy);
      for (let k = 0; k < 3; k++) { const an = k * Math.PI / 3; ctx.moveTo(w / 2 - Math.cos(an) * 9, fy - Math.sin(an) * 9); ctx.lineTo(w / 2 + Math.cos(an) * 9, fy + Math.sin(an) * 9); }
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars, pillarTiles, pillars, plates,
    pulse, setFury, drawFloor, drawField, drawables, drawLight,
    get active() { return !!C; },
    get center() { return C; }
  };
})();
