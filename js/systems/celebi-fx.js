/* ============ celebi-fx.js — pixel art procedural do Celebi na fenda ============
 * "A Voz da Floresta": clareira circular de pedra antiga e seca (lajes, medalhão de
 * quatro folhas, anel de relógio, glifos de folha), folha que cai e sobe ao contrário,
 * vaga-lumes, portal oval com uma floresta antiga em camadas com parallax, folhas em
 * órbita contrária, semente que racha a pedra, rachaduras com musgo, flores, capim,
 * samambaias e trepadeiras que nascem em círculo, a pedra coberta de musgo por um
 * instante (outra época), onda de luz, anel de folhas e pilares com musgo e flores.
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, musgo, floresta,
 * pilares, sprites) são feitas uma vez; o resto sai de funções do tempo, para o
 * debugSeek do rift-boss.js poder pular para qualquer instante.
 */
G.CelebiFX = (() => {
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
  const SIN = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) SIN[i] = Math.sin(i / 1024 * TAU);
  const sinT = v => SIN[((v * 162.9746617) | 0) & 1023];

  /** Desenha um canvas de células (1 célula = PX píxeis) alinhado à grade. */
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
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(230,255,170,0.9)');
    g.addColorStop(0.45, outer || 'rgba(120,210,90,0.26)');
    g.addColorStop(1, 'rgba(60,160,60,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- paletas ---------------- */
  const GR = ['#08241a', '#0f3d27', '#17562f', '#26773a', '#3d9a46', '#66bc55', '#9ad968', '#d2f09a'];
  const SN = ['#17130d', '#241e15', '#352d21', '#4a4030', '#625640', '#7d6f55', '#9d8e6c', '#c2b48c'];
  const GO = ['#6b3d0c', '#a8701a', '#e0a82c', '#ffd75a', '#fff1a8', '#fffbe0'];
  const LEAF_G = ['#0f3d27', '#1f6a33', '#3d9a46', '#74c95a', '#c4ec86'];
  const LEAF_Y = ['#6b4a10', '#b8841c', '#e8b838', '#ffe070', '#fff6b8'];
  const LEAF_P = ['#2a6a4a', '#4a9a64', '#86c88a', '#c0eab0', '#f2ffd8'];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

  /* ================= folhas (sprites girados) ================= */
  const leafCache = {};
  /** Folha em forma de lente com nervura. len/wid em células; ang em rad; hue 0 verde, 1 dourada, 2 pálida. */
  function leafSprite(len, wid, ang, hue) {
    const q = Math.round(((ang % TAU) + TAU) % TAU / TAU * 16) & 15;
    const key = len + '|' + wid + '|' + q + '|' + hue;
    if (leafCache[key]) return leafCache[key];
    const a = q / 16 * TAU, ca = Math.cos(a), sa = Math.sin(a);
    const R = Math.ceil(len / 2 + 2), S = R * 2 + 1;
    const c = mk(S, S), g = c.getContext('2d');
    const pal = hue === 1 ? LEAF_Y : hue === 2 ? LEAF_P : LEAF_G;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x - R + 0.5, dy = y - R + 0.5;
        const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
        const uu = (u + len / 2) / len;
        if (uu < 0 || uu > 1) continue;
        const w = (wid / 2) * Math.pow(Math.sin(Math.PI * clamp(uu, 0.001, 0.999)), 0.72) * (1 - 0.15 * uu);
        const av = Math.abs(v);
        if (av > w) continue;
        let L = 2.3 + (-v / Math.max(w, 0.6)) * 1.15;
        if (av < 0.5) L = 1.2;
        else if (av < 1.1 && uu > 0.12) L += 0.5;
        if (av > 0.9 && ((Math.round(uu * len) + (v > 0 ? 1 : 0)) % 3 === 0)) L -= 0.7;
        if (av > w - 0.85) L = v < 0 ? 3.7 : 0.4;
        g.fillStyle = pal[clamp(Math.round(L), 0, 4)];
        g.fillRect(x, y, 1, 1);
      }
    }
    return (leafCache[key] = c);
  }
  function drawLeaf(ctx, x, y, len, wid, ang, hue, a) {
    const c = leafSprite(len, wid, ang, hue);
    ctx.globalAlpha = a == null ? 1 : a;
    blit(ctx, c, x - c.width * PX / 2, y - c.height * PX / 2);
  }

  /* ================= brotos: flores, capim, trevo, samambaia ================= */
  const FL = [
    { p: ['#f6f6ea', '#cdd8c0', '#9fb09a'], c: ['#f7c93a', '#c98a14'] },
    { p: ['#ffd84a', '#e9a81c', '#b07410'], c: ['#b86a14', '#6b3a0a'] },
    { p: ['#ffa6cc', '#e66ea2', '#b04078'], c: ['#fff0a0', '#e8c04a'] },
    { p: ['#9cc4ff', '#6288e8', '#3a58b0'], c: ['#fff6b8', '#e8c04a'] }
  ];
  const sprCache = {};
  function ctx2(c) { return c.getContext('2d'); }
  function put(g, x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }

  /** Flor em 4 estágios: 0 broto, 1 botão, 2 entreaberta, 3 aberta. Âncora: (6, 15). */
  function flowerSprite(kind, stage) {
    const key = 'f' + kind + stage;
    if (sprCache[key]) return sprCache[key];
    const c = mk(13, 16), g = ctx2(c), f = FL[kind & 3];
    const sx = 6;
    const sh = [3, 6, 8, 9][stage];
    for (let i = 0; i < sh; i++) put(g, sx, 15 - i, i % 3 === 0 ? GR[3] : GR[4]);
    put(g, sx - 1, 15, GR[2]); put(g, sx + 1, 15, GR[2]);
    if (stage >= 0) { put(g, sx - 1, 14 - (sh > 4 ? 1 : 0), GR[5]); put(g, sx + 1, 12 - (sh > 4 ? 2 : 0), GR[5]); if (sh > 4) { put(g, sx - 2, 12, GR[4]); put(g, sx + 2, 10, GR[4]); } }
    const hy = 15 - sh;
    if (stage === 0) { put(g, sx, hy, GR[6]); put(g, sx - 1, hy + 1, GR[5]); }
    else if (stage === 1) {
      put(g, sx, hy, f.p[0]); put(g, sx, hy - 1, f.p[1]); put(g, sx - 1, hy, f.p[2]); put(g, sx + 1, hy, f.p[2]);
      put(g, sx - 1, hy + 1, GR[4]); put(g, sx + 1, hy + 1, GR[3]); put(g, sx, hy + 1, GR[4]);
    } else if (stage === 2) {
      for (let dx = -1; dx <= 1; dx++) put(g, sx + dx, hy - 1, dx < 0 ? f.p[0] : f.p[1]);
      put(g, sx - 2, hy, f.p[1]); put(g, sx + 2, hy, f.p[2]); put(g, sx - 1, hy, f.p[0]); put(g, sx + 1, hy, f.p[1]);
      put(g, sx, hy, f.c[0]); put(g, sx, hy + 1, GR[4]);
    } else {
      // pétalas em estrela de cinco células de raio
      const pet = [[-1, -2], [0, -2], [1, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [1, 2]];
      for (const [dx, dy] of pet) {
        const lit = dy <= -1 && dx <= 0 ? 0 : dy >= 1 || dx >= 2 ? 2 : 1;
        put(g, sx + dx, hy + dy - 1, f.p[lit]);
      }
      put(g, sx, hy - 1, f.c[0]); put(g, sx - 1, hy - 1, f.c[1]); put(g, sx + 1, hy - 1, f.c[1]);
      put(g, sx, hy, f.c[1]);
      put(g, sx - 2, hy - 2, '#ffffff'); // brilho
    }
    return (sprCache[key] = c);
  }
  function grassSprite(v, stage) {
    const key = 'g' + (v % 6) + stage;
    if (sprCache[key]) return sprCache[key];
    const c = mk(11, 12), g = ctx2(c), r = rng(900 + (v % 6) * 31 + stage);
    const n = 3 + stage * 2, H = [3, 6, 9][stage];
    for (let b = 0; b < n; b++) {
      const bx = 5 + Math.round((b - (n - 1) / 2) * (1.6 - stage * 0.2) + (r() - 0.5));
      const h = Math.max(2, Math.round(H * (0.55 + r() * 0.5)));
      const lean = (r() - 0.5) * 2.4;
      for (let i = 0; i < h; i++) {
        const x = Math.round(bx + lean * Math.pow(i / h, 1.5)), y = 11 - i;
        const col = i < h * 0.3 ? GR[2] : i < h * 0.7 ? (b % 2 ? GR[4] : GR[3]) : (i === h - 1 ? GR[7] : GR[6]);
        if (x >= 0 && x < 11) put(g, x, y, col);
      }
    }
    put(g, 3, 11, GR[1]); put(g, 7, 11, GR[1]); put(g, 5, 11, GR[1]);
    if (stage === 2) put(g, 4 + (v & 3), 8 - (v & 1), '#e8fff0');
    return (sprCache[key] = c);
  }
  function cloverSprite(v, stage) {
    const key = 'c' + (v % 4) + stage;
    if (sprCache[key]) return sprCache[key];
    const c = mk(13, 7), g = ctx2(c), r = rng(500 + (v % 4) * 17 + stage);
    const n = 1 + stage * 2;
    for (let i = 0; i < n; i++) {
      const cx = 2 + Math.floor(r() * 9), cy = 2 + Math.floor(r() * 3);
      for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1]]) put(g, cx + dx, cy + dy, dy < 0 ? GR[5] : dx < 0 ? GR[4] : GR[3]);
      put(g, cx, cy - 1, GR[6]); put(g, cx, cy + 1, GR[2]);
      if (stage === 2 && i === 0) { put(g, cx + 1, cy - 2, '#ffffff'); put(g, cx + 1, cy - 3, GR[4]); }
    }
    return (sprCache[key] = c);
  }
  function fernSprite(v, stage) {
    const key = 'n' + (v % 3) + stage;
    if (sprCache[key]) return sprCache[key];
    const c = mk(19, 14), g = ctx2(c);
    const sc = [0.4, 0.72, 1][stage];
    const fronds = [[-0.95, 8], [0, 10], [0.95, 8]];
    for (const [ang0, len0] of fronds) {
      const len = Math.max(2, Math.round(len0 * sc));
      let x = 9, y = 13;
      for (let i = 0; i < len; i++) {
        const a = ang0 * (0.35 + i / len * 0.65);
        x += Math.sin(a) * 1.05; y -= Math.cos(a) * 0.95 - (i > len * 0.6 ? 0.12 * (i - len * 0.6) : 0);
        const xi = Math.round(x), yi = Math.round(y);
        put(g, xi, yi, GR[3]);
        if (i > 0) {
          const ll = Math.max(1, Math.round((len - i) * 0.5 + (i < 2 ? 0 : 0.4)));
          for (let k = 1; k <= ll; k++) {
            put(g, xi - k, yi + (k > 1 ? 1 : 0), k === ll ? GR[6] : GR[4]);
            put(g, xi + k, yi + (k > 1 ? 1 : 0), k === ll ? GR[5] : GR[3]);
          }
        }
      }
    }
    return (sprCache[key] = c);
  }
  /** Broto central: 0 rebento, 1 caule, 2 botão, 3 abrindo, 4 flor dourada aberta. Âncora (11, 27). */
  function sproutSprite(stage) {
    const key = 'sp' + stage;
    if (sprCache[key]) return sprCache[key];
    const W = 25, H = 28, cx = 12, by = H - 1;
    const c = mk(W, H), g = ctx2(c);
    const stemH = [3, 9, 15, 18, 19][stage];
    for (let i = 0; i < stemH; i++) {
      const x = cx + Math.round(Math.sin(i * 0.33) * 0.9), y = by - i;
      put(g, x, y, GR[4]); put(g, x + 1, y, GR[3]);
      if (stage >= 2) { put(g, x - 1, y, GR[5]); put(g, x + 2, y, GR[2]); }
      if (i % 5 === 3 && stage >= 2) put(g, x, y, GR[6]);
    }
    for (let dx = -3; dx <= 4; dx++) put(g, cx + dx, by, dx < 0 ? GR[3] : GR[2]);
    put(g, cx - 2, by - 1, GR[4]); put(g, cx + 3, by - 1, GR[3]);
    const pairs = [[0.3, 7, 3], [0.5, 9, 4], [0.72, 7, 3]];
    pairs.forEach(([f, len, wid], i) => {
      if (stage < 1 + (i > 0 ? 1 : 0) && !(stage === 0 && i === 0)) return;
      const y = by - Math.round(stemH * f), sz = stage === 0 ? 4 : stage === 1 ? Math.max(4, len - 3) : len;
      const w2 = Math.max(2, wid - (stage < 2 ? 1 : 0));
      for (const side of [-1, 1]) {
        const ang = side < 0 ? Math.PI + 0.5 + i * 0.12 : -0.5 - i * 0.12;
        const lc = leafSprite(sz, w2, ang, i === 1 && stage >= 3 ? 1 : 0), R = (lc.width - 1) / 2;
        g.drawImage(lc, cx + (side < 0 ? -2 : 3) + Math.round(Math.cos(ang) * sz * 0.5) - R, y + Math.round(Math.sin(ang) * sz * 0.5) - R);
      }
    });
    const hy = by - stemH;
    if (stage === 2) {
      for (const [dx, dy, ci] of [[0, 0, 3], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [0, -1, 4], [0, 2, 1], [0, 3, 2]]) put(g, cx + 1 + dx, hy + dy - 2, GO[ci]);
      put(g, cx, hy, GR[5]); put(g, cx + 2, hy, GR[4]);
    } else if (stage >= 3) {
      const open = stage === 4 ? 1 : 0.55, n = 8;
      for (let k = 0; k < n; k++) {
        const an = k / n * TAU - Math.PI / 2, len = Math.round((stage === 4 ? 9 : 6) * (k % 2 ? 0.8 : 1));
        const lc = leafSprite(len, stage === 4 ? 5 : 4, an, k % 2 ? 2 : 1), R = (lc.width - 1) / 2;
        const rr = len * 0.5 * (0.5 + open * 0.5);
        g.drawImage(lc, Math.round(cx + 1 + Math.cos(an) * rr * 0.95 - R), Math.round(hy - 2 + Math.sin(an) * rr * 0.8 - R));
      }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) put(g, cx + 1 + dx, hy - 2 + dy, Math.abs(dx) + Math.abs(dy) > 1 ? GO[2] : dx === 0 && dy === 0 ? GO[5] : GO[4]);
    }
    return (sprCache[key] = c);
  }
  function drawSprout(ctx, x, y, g, now) {
    if (g <= 0) return;
    const stage = g < 0.14 ? 0 : g < 0.38 ? 1 : g < 0.62 ? 2 : g < 0.84 ? 3 : 4;
    const spr = sproutSprite(stage);
    ctx.save();
    if (stage >= 3) glow(ctx, x + PX, y - 22 - (stage === 4 ? 10 : 0), 30, 26, (stage === 4 ? 0.34 : 0.2) * (0.85 + 0.15 * sinT(now * 2)), 'rgba(255,240,160,0.9)', 'rgba(170,220,90,0.22)');
    ctx.globalAlpha = 1;
    const sway = stage >= 2 && sinT(now * 0.9) > 0.8 ? 1 : 0;
    blitSway(ctx, spr, x - 12 * PX, y - 27 * PX, sway);
    ctx.restore();
  }
  function seedSprite() {
    if (sprCache.seed) return sprCache.seed;
    const c = mk(5, 7), g = ctx2(c);
    const rows = ['..a..', '.bcb.', '.cdc.', 'bcdeb', 'bcdcb', '.bcb.', '..b..'];
    const pal = { a: GO[1], b: GO[2], c: GO[3], d: GO[4], e: GO[5] };
    rows.forEach((row, y) => { for (let x = 0; x < 5; x++) if (row[x] !== '.') put(g, x, y, pal[row[x]]); });
    return (sprCache.seed = c);
  }
  /** Mini-flor de trepadeira (3×3). */
  function tinyFlower(ctx, x, y, kind, a) {
    const f = FL[kind & 3];
    cell(ctx, x, y - PX, f.p[0], a); cell(ctx, x - PX, y, f.p[1], a); cell(ctx, x + PX, y, f.p[1], a);
    cell(ctx, x, y + PX, f.p[2], a); cell(ctx, x, y, f.c[0], a);
  }

  /** Blit com balanço em fatias: o topo anda `sway` células, o meio metade. */
  function blitSway(ctx, c, x, y, sway) {
    if (!sway) { blit(ctx, c, x, y); return; }
    ctx.imageSmoothingEnabled = false;
    const w = c.width, h = c.height, x0 = Math.round(x / PX) * PX, y0 = Math.round(y / PX) * PX;
    const b1 = Math.max(1, Math.floor(h * 0.4)), b2 = Math.max(b1 + 1, Math.floor(h * 0.7));
    const o2 = Math.round(sway * 0.45) * PX, o3 = sway * PX;
    ctx.drawImage(c, 0, 0, w, b1, x0 + o3, y0, w * PX, b1 * PX);
    ctx.drawImage(c, 0, b1, w, b2 - b1, x0 + o2, y0 + b1 * PX, w * PX, (b2 - b1) * PX);
    ctx.drawImage(c, 0, b2, w, h - b2, x0, y0 + b2 * PX, w * PX, (h - b2) * PX);
  }

  /* ================= plano ================= */
  function growR(plan, t) {
    const M = plan.M;
    return plan.Rmax * (1 - Math.pow(1 - clamp((t - M.HIT) / (M.GROW_END - M.HIT), 0, 1), 2.2));
  }
  function startOf(plan, d) {
    const M = plan.M, u = clamp(d / plan.Rmax, 0, 0.999);
    return M.HIT + (M.GROW_END - M.HIT) * (1 - Math.pow(1 - u, 1 / 2.2));
  }
  function inPillar(plan, x, y, m) {
    for (const p of plan.pil) if (Math.abs(x - p.x) < p.h + m && Math.abs(y - p.y) < p.h + m) return true;
    return false;
  }

  function makePlan(ts, M, pillars) {
    const r = rng(7741);
    const plan = { ts, M, Rmax: ts * 9.9, C: { x: 0, y: ts * 2.2 } };
    plan.pil = pillars.map(p => ({ x: (p[0] + 0.5) * ts, y: (p[1] + 0.5) * ts, h: ts }));
    const C = plan.C;
    // rachaduras que saem da semente
    const cracks = [];
    const branch = (x, y, ang, len, w, d0, depth) => {
      let dir = ang, d = d0;
      for (let i = 0; i < len; i++) {
        dir += (r() - 0.5) * 0.7;
        x += Math.cos(dir) * PX; y += Math.sin(dir) * PX * 0.9; d += PX;
        if (Math.hypot(x, y) > ts * 10.2 || inPillar(plan, x, y, ts * 0.3)) break;
        cracks.push({ x: sn(x), y: sn(y), d: Math.hypot(x - C.x, y - C.y), w });
        if (depth < 2 && i > 6 && r() < 0.045) branch(x, y, dir + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), Math.floor(len * (0.35 + r() * 0.25)), 1, d, depth + 1);
      }
    };
    const NC = 9;
    for (let i = 0; i < NC; i++) branch(C.x, C.y, (i + r() * 0.5) / NC * TAU, Math.round(ts * (4.4 + r() * 4.8) / PX), 2, 0, 0);
    plan.cracks = cracks;
    // plantas
    const plants = [];
    const add = (x, y, kind, ph) => {
      const d = Math.hypot(x - C.x, y - C.y);
      if (d > plan.Rmax || d < ts * 1.35 || Math.hypot(x, y) > ts * 10.1 || inPillar(plan, x, y, ts * 0.22)) return;
      const t0 = startOf(plan, d) + r() * 0.35;
      const p = { x: sn(x), y: sn(y), kind, v: Math.floor(r() * 12), fk: Math.floor(r() * 4), t0, dur: 0.85 + r() * 0.5, ph: ph == null ? r() * TAU : ph, blink: r() < 0.3, keep: r() < 0.42, d };
      plants.push(p);
    };
    const pickKind = () => { const u = r(); return u < 0.36 ? 0 : u < 0.56 ? 1 : u < 0.78 ? 2 : u < 0.9 ? 3 : 0; };
    for (let i = 0; i < 380; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * ts * 9.9;
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      // mais denso ao longo das rachaduras: aceita menos longe delas
      if (d < ts * 3.0 && r() < 0.85) continue; // o centro não vira tapete: Celebi precisa aparecer
      add(x, y, pickKind());
    }
    for (let k = 0; k < cracks.length; k += 9) {
      const cr = cracks[k];
      if (cr.d > ts * 1.6 && r() < 0.5) add(cr.x + (r() - 0.5) * PX * 5, cr.y + (r() - 0.5) * PX * 4, r() < 0.55 ? 0 : 1);
    }
    // mato ao pé dos pilares
    for (const p of plan.pil) {
      for (let i = 0; i < 20; i++) {
        const a = r() * TAU, d = ts * (1.15 + r() * 0.65);
        add(p.x + Math.cos(a) * d * 1.05, p.y + ts * 0.25 + Math.sin(a) * d * 0.7, i % 3 === 0 ? 1 : i % 3 === 1 ? 0 : 3);
      }
    }
    plants.sort((a, b) => a.y - b.y);
    plan.plants = plants;
    // trepadeiras: raios entre os pilares
    const vines = [];
    const NV = 8;
    for (let i = 0; i < NV; i++) {
      const ang = (i + 0.35 + r() * 0.3) / NV * TAU;
      const dx = Math.cos(ang), dy = Math.sin(ang) * 0.9;
      // encurta antes de bater num pilar
      let maxS = ts * (4.6 + r() * 4.4);
      for (let s = ts; s < maxS; s += PX) if (inPillar(plan, C.x + dx * s, C.y + dy * s, ts * 0.45)) { maxS = s - ts * 0.2; break; }
      if (maxS < ts * 2.2) continue;
      const amp = ts * (0.25 + r() * 0.3), fr = 0.018 + r() * 0.012, ph = r() * TAU;
      const pts = [];
      for (let s = ts * 0.9; s < maxS; s += PX) {
        const w = Math.sin(s * fr + ph) * amp * Math.min(1, s / (ts * 2));
        pts.push({ x: sn(C.x + dx * s - dy * w), y: sn(C.y + dy * s + dx * w * 0.9), s });
      }
      // ponta enrolada
      const last = pts[pts.length - 1], ca = Math.atan2(dy, dx);
      for (let q = 0; q < 26; q++) {
        const u = q / 26, a = ca + u * 7.2 * (i % 2 ? 1 : -1), rad = (1 - u) * PX * 4.2;
        pts.push({ x: sn(last.x + Math.cos(a) * rad - Math.cos(ca) * 0 + Math.cos(ca) * PX * 3 * u), y: sn(last.y + Math.sin(a) * rad * 0.9), s: maxS + q * PX });
      }
      const nodes = [];
      for (let k = 6; k < pts.length - 6; k += 7) nodes.push({ i: k, side: (k / 7) % 2 < 1 ? 1 : -1, flower: (k / 7) % 3 < 1 && r() < 0.8, fk: Math.floor(r() * 4), big: 0.7 + r() * 0.6 });
      vines.push({ pts, nodes, t0: M.HIT + 0.45 + i * 0.16, dur: 2.6 + r() * 0.8, keep: i % 2 === 0, len: pts.length });
    }
    plan.vines = vines;
    // vaga-lumes (ciclos repetidos, em função do tempo)
    const motes = [];
    for (let i = 0; i < 70; i++) {
      const blink = r() < 0.42;
      motes.push({
        i, blink, gold: r() < 0.28,
        life: blink ? 0.1 + r() * 0.1 : 1.3 + r() * 1.4,
        gap: blink ? 0.5 + r() * 1.6 : 0.2 + r() * 1.2,
        ph: r() * 20, vx: (r() - 0.5) * 22, vy: -4 - r() * 12, amp: 3 + r() * 6, w: 1.2 + r() * 2
      });
    }
    plan.motes = motes;
    // folhas que sobem na onda
    const bits = [];
    for (let i = 0; i < 110; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * ts * 9.4;
      bits.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.95, d, hue: r() < 0.3 ? 1 : 0, len: 4 + Math.floor(r() * 3), life: 1.5 + r() * 1.2, w: 2 + r() * 2, ph: r() * TAU, sp: 24 + r() * 26 });
    }
    plan.bits = bits;
    return plan;
  }

  /* ================= piso: clareira de pedra antiga ================= */
  function makeFloor(ts) {
    const half = Math.ceil(ts * 10.85), S = half * 2, GW = S / PX;
    const edgeR = ts * 10.78;
    const tone = new Float32Array(GW * GW), cv = new Uint8Array(GW * GW), ins = new Uint8Array(GW * GW), ed = new Float32Array(GW * GW);
    const ci = (X, Y) => Y * GW + X;
    const CS = 19;
    const crest = [], ticks = [], glyphs = [], dots = [];
    const LX = -0.55, LY = -0.83;
    const rr = rng(1109);
    const sp = (gx, gy) => [(gx + 0.12 + 0.76 * hash(gx, gy, 1)) * CS, (gy + 0.12 + 0.76 * hash(gx, gy, 2)) * CS];
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - half, y = (Y + 0.5) * PX - half;
        const R = Math.hypot(x, y);
        if (R > edgeR) continue;
        const i = ci(X, Y);
        ins[i] = 1;
        let th = Math.atan2(y, x); if (th < 0) th += TAU;
        const rx = x / (R || 1), ry = y / (R || 1);
        // lajes: vizinho mais próximo e o segundo
        const gx0 = Math.floor(X / CS), gy0 = Math.floor(Y / CS);
        let d1 = 1e9, d2 = 1e9, s1 = null, id = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const s = sp(gx0 + ox, gy0 + oy), dd = Math.hypot(X + 0.5 - s[0], Y + 0.5 - s[1]);
          if (dd < d1) { d2 = d1; d1 = dd; s1 = s; id = (gx0 + ox) * 131 + (gy0 + oy); } else if (dd < d2) d2 = dd;
        }
        const sep = Math.max(2, d2 - d1 * 0.0 + 0.0);
        const edgeD = (d2 * d2 - d1 * d1) / (2 * Math.max(4, d1 + d2));
        ed[i] = edgeD;
        const hv = hash(X, Y, 17);
        let L = 3.35 + (hash(id, 0, 3) - 0.5) * 1.5 + (vnoise(X * 0.26, Y * 0.26, 5) - 0.5) * 0.9 + (hv - 0.5) * 0.5 + (1 - R / edgeR) * 0.3;
        if (vnoise(X * 0.05, Y * 0.05, 11) > 0.66) L -= 0.55;
        if (hv > 0.972) L += 1.2; else if (hv < 0.03) L -= 1.0;
        let c = 0;
        const Rt = R / ts;
        if (Rt < 1.85) {
          // medalhão polido
          L = 3.9 + (1 - Rt / 1.85) * 0.8 + (hv - 0.5) * 0.4;
          if (Math.abs(Rt - 1.85) < 0.5 / ts * PX * 1.6) c = 1;
          // quatro folhas
          for (let k = 0; k < 4; k++) {
            const la = Math.PI / 4 + k * Math.PI / 2, lx = Math.cos(la) * 0.72 * ts, ly = Math.sin(la) * 0.72 * ts;
            const dd = Math.hypot(x - lx, y - ly) / ts;
            if (dd < 0.5) {
              L += 0.5;
              if (Math.abs(dd - 0.5) < 0.026 || Math.abs(dd - 0.5) < 0.05 && dd > 0.5) { c = 2; crest.push([X, Y, k]); }
              const lp = ((x - lx) * Math.cos(la) + (y - ly) * Math.sin(la)) / ts, lq = (-(x - lx) * Math.sin(la) + (y - ly) * Math.cos(la)) / ts;
              if (Math.abs(lq) < 0.018 && lp > -0.4 && lp < 0.4) { c = 2; crest.push([X, Y, k]); }
            }
          }
          if (Rt < 0.2) { c = 2; crest.push([X, Y, 4]); }
          else if (Rt < 0.3 && c === 0) c = 1;
        } else {
          if (edgeD < 0.95) c = 3;
          else if (edgeD < 2.3) {
            // chanfro iluminado de noroeste
            const nrm = (x - (s1[0] * PX - half)) , nry = (y - (s1[1] * PX - half));
            const nl = Math.hypot(nrm, nry) || 1;
            const dot = (nrm / nl) * LX + (nry / nl) * LY;
            L += dot > 0.25 ? 1.15 : dot < -0.25 ? -0.9 : 0;
          }
          // anel do relógio: duas ranhuras e doze marcas
          if (Rt > 7.0 && Rt < 8.15) {
            const mid = 7.55 * ts;
            if (Math.abs(R - 7.02 * ts) < PX * 0.55 || Math.abs(R - 8.1 * ts) < PX * 0.55) c = 1;
            const seg = TAU / 12, ia = Math.round(th / seg), du = (th - ia * seg) * mid;
            const card = (ia % 3) === 0;
            const lo = card ? 6.85 : 7.2, hi = card ? 8.25 : 7.9;
            if (Math.abs(du) < (card ? PX * 1.2 : PX * 0.85) && R > lo * ts && R < hi * ts) { c = 2; ticks.push([X, Y, th]); }
          }
          // anel de pontos
          if (Math.abs(R - 3.1 * ts) < PX * 0.6) { c = 1; }
          { const seg = TAU / 24, ia = Math.round(th / seg), dd = Math.hypot((th - ia * seg) * 3.1 * ts, R - 3.1 * ts); if (dd < PX * 1.5) { c = 2; dots.push([X, Y, th]); } }
          // anel de glifos de folha
          if (Rt > 8.78 && Rt < 9.95) {
            if (Math.abs(R - 8.78 * ts) < PX * 0.55 || Math.abs(R - 9.95 * ts) < PX * 0.55) c = 1;
            const seg = TAU / 12, ia = Math.round((th - seg / 2) / seg), ca = ia * seg + seg / 2;
            const dth = th - ca, mid = 9.36 * ts;
            const lu = (R - mid), lv = dth * mid;
            const hl = ts * 0.5, wmax = ts * 0.2;
            if (Math.abs(lu) < hl) {
              const w = wmax * Math.pow(Math.sin(Math.PI * (lu + hl) / (2 * hl)), 0.8);
              if (Math.abs(Math.abs(lv) - w) < PX * 0.62 || (Math.abs(lv) < PX * 0.45 && Math.abs(lu) < hl * 0.82)) { c = 2; glyphs.push([X, Y, ca]); }
            }
          }
          if (Rt > 10.35) L -= 0.9;
          if (c === 3 && Rt > 10.2) L -= 0.4;
        }
        tone[i] = L; cv[i] = c;
      }
    }
    // rachaduras antigas
    for (let n = 0; n < 34; n++) {
      let a = rr() * TAU, d = ts * (2.1 + rr() * 8.2);
      let x = Math.cos(a) * d, y = Math.sin(a) * d, dir = rr() * TAU;
      const len = 5 + Math.floor(rr() * 11);
      for (let q = 0; q < len; q++) {
        const X = Math.round((x + half) / PX), Y = Math.round((y + half) / PX);
        if (X > 0 && Y > 0 && X < GW && Y < GW && ins[ci(X, Y)] && cv[ci(X, Y)] === 0) cv[ci(X, Y)] = 4;
        dir += (rr() - 0.5) * 1.1; x += Math.cos(dir) * PX; y += Math.sin(dir) * PX;
      }
    }
    // pintura da pedra
    const c = mk(S, S), g = c.getContext('2d');
    const col = l => SN[clamp(Math.round(l), 0, 7)];
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const i = ci(X, Y);
        if (!ins[i]) continue;
        const k = cv[i];
        let color;
        if (k === 3) color = hash(X, Y, 8) < 0.5 ? SN[0] : SN[1];
        else if (k === 4) color = SN[0];
        else if (k === 1) color = SN[1];
        else if (k === 2) color = '#0d0b07';
        else {
          let L = tone[i];
          const nw = (X > 0 && (cv[i - 1] === 1 || cv[i - 1] === 2)) || (Y > 0 && (cv[i - GW] === 1 || cv[i - GW] === 2));
          const se = (X < GW - 1 && (cv[i + 1] === 1 || cv[i + 1] === 2)) || (Y < GW - 1 && (cv[i + GW] === 1 || cv[i + GW] === 2));
          if (nw) L += 1.5; else if (se) L -= 0.9;
          color = col(L);
        }
        g.fillStyle = color;
        g.fillRect(X * PX, Y * PX, PX, PX);
      }
    }
    // manchas de pó, seixos e lascas
    for (let n = 0; n < 700; n++) {
      const a = rr() * TAU, d = Math.sqrt(rr()) * ts * 10.4;
      const X = Math.round((Math.cos(a) * d + half) / PX), Y = Math.round((Math.sin(a) * d + half) / PX);
      if (X < 0 || Y < 0 || X >= GW || Y >= GW || !ins[ci(X, Y)] || cv[ci(X, Y)]) continue;
      g.globalAlpha = 0.2 + rr() * 0.16;
      g.fillStyle = rr() < 0.55 ? '#1a150e' : '#d8c898';
      g.fillRect(X * PX, Y * PX, PX, PX);
    }
    g.globalAlpha = 1;
    // entulho no aro
    for (let n = 0; n < 10; n++) {
      const a = (n + rr() * 0.6) / 10 * TAU, d = ts * (10.0 + rr() * 0.35);
      const X = Math.round((Math.cos(a) * d + half) / PX), Y = Math.round((Math.sin(a) * d + half) / PX), w = 2 + Math.floor(rr() * 3);
      for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w + 1; dx++) {
        if (X + dx >= GW || Y + dy >= GW) continue;
        g.fillStyle = dy === 0 ? SN[6] : dx === w ? SN[2] : SN[4 - ((dx + dy) & 1)];
        g.fillRect((X + dx) * PX, (Y + dy) * PX, PX, PX);
      }
      g.fillStyle = SN[0];
      g.fillRect(X * PX, (Y + w) * PX, (w + 1) * PX, PX);
    }

    // ---- outra época: a mesma clareira coberta de musgo, capim e florzinhas, em 3 camadas ----
    const layers = [mk(S, S), mk(S, S), mk(S, S)], mg = layers.map(l => l.getContext('2d'));
    const moss = new Uint8Array(GW * GW);
    for (let Y = 0; Y < GW; Y++) for (let X = 0; X < GW; X++) {
      const i = ci(X, Y);
      if (!ins[i] || cv[i] === 2) continue;
      const n = vnoise(X * 0.05, Y * 0.05, 21) * 0.55 + vnoise(X * 0.17, Y * 0.17, 23) * 0.3 + hash(X, Y, 5) * 0.15;
      let m = n + (ed[i] < 2.7 ? 0.2 * (1 - ed[i] / 2.7) : 0) + (cv[i] === 3 ? 0.14 : 0) + (cv[i] === 4 ? 0.25 : 0);
      const R = Math.hypot((X + 0.5) * PX - half, (Y + 0.5) * PX - half);
      m += 0.14 * (R / edgeR);
      if (m > 0.76) moss[i] = 1;
    }
    for (let Y = 0; Y < GW; Y++) for (let X = 0; X < GW; X++) {
      const i = ci(X, Y);
      if (!ins[i]) continue;
      const rk = Math.min(2, Math.floor(hash(X, Y, 9) * 3));
      const G2 = mg[rk];
      if (moss[i]) {
        let gi = clamp(Math.round(tone[i] * 0.8 - 0.8 + (hash(X, Y, 6) - 0.5) * 1.3), 1, 4);
        if (cv[i] === 3) gi = clamp(gi - 1, 1, 3);
        const open = (X > 0 && !moss[i - 1]) || (Y > 0 && !moss[i - GW]);
        if (open) gi = Math.min(7, gi + 2);
        G2.fillStyle = GR[gi];
        G2.fillRect(X * PX, Y * PX, PX, PX);
      } else if (cv[i] === 3 && hash(X, Y, 14) < 0.5) {
        G2.fillStyle = GR[1];
        G2.fillRect(X * PX, Y * PX, PX, PX);
      }
      // capim nas juntas e na beira do musgo
      if ((cv[i] === 3 || (moss[i] && ed[i] < 2)) && hash(X, Y, 31) > 0.9) {
        const hgt = 2 + Math.floor(hash(X, Y, 32) * 3), lean = hash(X, Y, 33) < 0.5 ? -1 : 1;
        for (let q = 1; q <= hgt; q++) {
          G2.fillStyle = q === hgt ? GR[7] : q > hgt * 0.5 ? GR[6] : GR[4];
          G2.fillRect((X + (q > 2 ? lean : 0)) * PX, (Y - q) * PX, PX, PX);
        }
      }
      if (moss[i] && hash(X, Y, 41) > 0.9972) {
        const f = FL[Math.floor(hash(X, Y, 42) * 4)];
        G2.fillStyle = f.p[0]; G2.fillRect((X - 1) * PX, (Y - 1) * PX, PX, PX); G2.fillRect((X + 1) * PX, (Y - 1) * PX, PX, PX);
        G2.fillRect(X * PX, (Y - 2) * PX, PX, PX); G2.fillRect(X * PX, Y * PX, PX, PX);
        G2.fillStyle = f.c[0]; G2.fillRect(X * PX, (Y - 1) * PX, PX, PX);
      }
    }
    const NB = 90;
    const bucket = list => {
      const norm = e => { let a = e[2] % TAU; if (a < 0) a += TAU; return Math.min(NB - 1, Math.floor(a / TAU * NB)); };
      list.sort((p, q) => norm(p) - norm(q));
      const starts = new Int32Array(NB + 1);
      for (const e of list) starts[norm(e) + 1]++;
      for (let i = 0; i < NB; i++) starts[i + 1] += starts[i];
      return { list, starts };
    };
    return { canvas: c, layers, half, crest, ticks: bucket(ticks), glyphs: bucket(glyphs), dots: bucket(dots), NB };
  }

  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.canvas, Math.round(ax - F.half), Math.round(ay - F.half));
  }
  /** Musgo: k 0..1 dissolve célula a célula em três camadas. */
  function drawMoss(ctx, F, ax, ay, k) {
    if (k <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = clamp(k * 3.2 - i * 0.9, 0, 1);
      if (ctx.globalAlpha > 0.02) ctx.drawImage(F.layers[i], Math.round(ax - F.half), Math.round(ay - F.half));
    }
    ctx.restore();
  }
  /** Brilho dinâmico: medalhão, marcas do relógio, glifos e pontos. O brilho vem por balde de ângulo. */
  function drawFloorGlow(ctx, F, ax, ay, st) {
    const ox = ax - F.half, oy = ay - F.half;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (st.crestB > 0.04) {
      ctx.globalAlpha = Math.min(1, st.crestB);
      ctx.fillStyle = st.crestB > 0.72 ? '#fffbd0' : '#b8f070';
      for (let i = 0; i < F.crest.length; i++) ctx.fillRect(ox + F.crest[i][0] * PX, oy + F.crest[i][1] * PX, PX, PX);
    }
    const paint = (B, fn, hue) => {
      if (!fn) return;
      const NB = F.NB, list = B.list, starts = B.starts;
      for (let k = 0; k < NB; k++) {
        const i0 = starts[k], i1 = starts[k + 1];
        if (i0 === i1) continue;
        const b = fn((k + 0.5) / NB * TAU);
        if (b < 0.04) continue;
        ctx.globalAlpha = Math.min(1, b);
        ctx.fillStyle = b > 0.72 ? '#fffbd0' : hue ? '#b8f070' : '#ffd75a';
        for (let i = i0; i < i1; i++) ctx.fillRect(ox + list[i][0] * PX, oy + list[i][1] * PX, PX, PX);
      }
    };
    paint(F.ticks, st.tickB, false);
    paint(F.glyphs, st.glyphB, true);
    paint(F.dots, st.dotB, false);
    ctx.restore();
  }

  /* ================= folha que cai e sobe ================= */
  /** Posição da folha em px (relativa ao centro) e giro. u em 0..1 ao longo da queda. */
  function leafAt(plan, u) {
    const ts = plan.ts;
    const S = { x: -9.8 * ts, y: -8.2 * ts }, E = { x: 0.9 * ts, y: 0.45 * ts };
    const e = u;
    const sway = Math.sin(u * 5.6 + 0.4) * ts * 1.15 * (1 - u * 0.75);
    const x = lerp(S.x, E.x, Math.pow(e, 0.92)) + sway * 0.55;
    const y = lerp(S.y, E.y, e) + Math.cos(u * 5.6 + 0.4) * ts * 0.35 * (1 - u * 0.8);
    const dx = Math.cos(u * 5.6 + 0.4) * 5.6 * ts * 1.15 * (1 - u * 0.75) * 0.55 + (E.x - S.x) * 0.92;
    const rot = 0.7 * Math.sin(u * 5.6 + 1.1) + (u > 0.93 ? (u - 0.93) / 0.07 * 1.1 : 0) + Math.atan2(1, dx / ts * 0.2) * 0.3;
    return { x, y, rot, E };
  }
  function drawFallingLeaf(ctx, ax, ay, plan, t) {
    const M = plan.M;
    if (t < M.LEAF || t > M.RISE_END) return;
    let u, a = 1;
    if (t < M.TOUCH) u = (t - M.LEAF) / (M.TOUCH - M.LEAF);
    else { const k = (t - M.TOUCH) / (M.RISE_END - M.TOUCH); u = 1 - (k * k * (3 - 2 * k) * 0.55 + k * 0.45); if (k > 0.82) a = 1 - (k - 0.82) / 0.18; }
    const p = leafAt(plan, clamp(u, 0, 1));
    const wob = t >= M.TOUCH ? Math.sin((t - M.TOUCH) * 3.1) * 0.35 : 0;
    ctx.save();
    // sombra no chão, quando está perto
    if (u > 0.5) {
      const near = smooth((u - 0.5) / 0.5);
      ctx.globalAlpha = 0.28 * near * a;
      ctx.fillStyle = '#0a0806';
      ctx.beginPath(); ctx.ellipse(ax + p.E.x + (p.x - p.E.x) * 0.3, ay + p.E.y + 5, 8 + near * 2, 3, 0, 0, TAU); ctx.fill();
    }
    // brilho fraco na subida (o tempo ao contrário)
    if (t >= M.TOUCH) glow(ctx, ax + p.x, ay + p.y, 26, 20, 0.35 * a * Math.min(1, (t - M.TOUCH) * 1.2), 'rgba(220,255,150,0.8)', 'rgba(100,200,80,0.2)');
    drawLeaf(ctx, ax + p.x, ay + p.y, 24, 11, p.rot + wob, 0, a);
    // rastro de grãos quando sobe
    if (t >= M.TOUCH + 0.1) {
      for (let k = 1; k <= 8; k++) {
        const k2 = Math.max(0, (t - M.TOUCH - 0.1 - k * 0.07) / (M.RISE_END - M.TOUCH));
        if (k2 <= 0 || k2 > 1) continue;
        const uu = 1 - (k2 * k2 * (3 - 2 * k2) * 0.55 + k2 * 0.45);
        const q = leafAt(plan, clamp(uu, 0, 1));
        cell(ctx, ax + q.x + Math.sin(k * 2.3) * 3, ay + q.y + 4 + k, k % 2 ? '#d2f09a' : '#ffe9a0', (1 - k / 9) * 0.6 * a);
      }
    }
    // toque no chão: grãos de pó
    if (t >= M.TOUCH && t < M.TOUCH + 0.55) {
      const k = (t - M.TOUCH) / 0.55;
      for (let n = 0; n < 9; n++) {
        const an = n / 9 * TAU + 0.4, d = 4 + k * 22;
        cell(ctx, ax + p.E.x + Math.cos(an) * d, ay + p.E.y + 4 + Math.sin(an) * d * 0.35, n % 2 ? '#c2b48c' : '#9d8e6c', (1 - k) * 0.8);
      }
    }
    ctx.restore();
  }

  /* ================= vaga-lumes ================= */
  /** Intensidade global 0..1 dos vaga-lumes no tempo. */
  function moteK(M, t) {
    return smooth((t - M.MOTES) / (M.PORTAL - M.MOTES + 0.8)) * (1 - smooth((t - M.BREAK) / 1.2));
  }
  function drawMotes(ctx, ax, ay, plan, t, extra) {
    const M = plan.M, k = moteK(M, t) * (extra == null ? 1 : extra);
    if (k <= 0.02) return;
    const ts = plan.ts;
    ctx.save();
    for (const m of plan.motes) {
      if (m.i > plan.motes.length * k) continue;
      const per = m.life + m.gap;
      const tt = t + m.ph * 3.17;
      const cyc = Math.floor(tt / per), age = tt - cyc * per;
      if (age > m.life) continue;
      const u = age / m.life;
      const hx = hash(m.i, cyc, 3), hy = hash(m.i, cyc, 4);
      const ang = hx * TAU, d = Math.sqrt(hy) * ts * 9.6;
      let x = Math.cos(ang) * d + m.vx * age + Math.sin(age * m.w + m.ph) * m.amp;
      let y = Math.sin(ang) * d * 0.92 + m.vy * age + Math.cos(age * m.w * 0.8 + m.ph) * m.amp * 0.6;
      const a = m.blink ? (u < 0.5 ? 1 : 0.55) : Math.sin(u * Math.PI) * 0.95;
      const core = m.gold ? '#fff0a0' : '#e8ffb0', halo = m.gold ? '#ffd75a' : '#7fe070';
      if (!m.blink) {
        for (let q = 1; q <= 4; q++) {
          const ag = Math.max(0, age - q * 0.045);
          const tx = Math.cos(ang) * d + m.vx * ag + Math.sin(ag * m.w + m.ph) * m.amp;
          const ty = Math.sin(ang) * d * 0.92 + m.vy * ag + Math.cos(ag * m.w * 0.8 + m.ph) * m.amp * 0.6;
          cell(ctx, ax + tx, ay + ty, halo, a * (1 - q / 5) * 0.55);
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      cell(ctx, ax + x - PX, ay + y, halo, a * 0.35); cell(ctx, ax + x + PX, ay + y, halo, a * 0.35);
      cell(ctx, ax + x, ay + y - PX, halo, a * 0.35); cell(ctx, ax + x, ay + y + PX, halo, a * 0.35);
      ctx.globalCompositeOperation = 'source-over';
      cell(ctx, ax + x, ay + y, core, a);
    }
    ctx.restore();
  }

  /* ================= portal ================= */
  const PW = 40, PH = 58;
  const VWID = 96;
  let vis = null;

  function put2(g, x, y, col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }

  /** Carvalho de floresta antiga numa camada de células. */
  function drawOak(g, cx, baseY, h, tw, cr, pal, seed, light) {
    const n = pal.length - 1;
    const topY = baseY - h;
    for (let y = topY; y <= baseY; y++) {
      const fl = y > baseY - 7 ? (y - (baseY - 7)) * 0.5 : 0;
      const w = tw + fl + Math.sin(y * 0.31 + seed) * 0.5;
      const x0 = Math.round(cx - w / 2), x1 = Math.round(cx + w / 2);
      for (let x = x0; x <= x1; x++) {
        const u = (x - cx) / (w / 2 || 1);
        let L = n * 0.5 + light - u * 1.7 + (hash(x, 0, seed) - 0.5) * 1.3;
        if (hash(x, y, seed) < 0.06) L -= 1.1;
        if (x === x0) L += 1.3; else if (x === x1) L -= 1.5;
        if (u < -0.2 && y > baseY - 16 && hash(x, y, seed + 5) < 0.45) L = n - 0.8; // musgo no lado claro
        put2(g, x, y, pal[clamp(Math.round(L), 0, n)]);
      }
    }
    const r = rng(seed * 7 + 3);
    const blobs = [];
    const nb = 9;
    for (let i = 0; i < nb; i++) blobs.push({ x: cx + (r() - 0.5) * cr * 1.6, y: topY + (r() - 0.35) * cr * 0.9, rad: cr * (0.42 + r() * 0.5) });
    for (let y = Math.floor(topY - cr * 1.2); y <= topY + cr * 1.1; y++) {
      for (let x = Math.floor(cx - cr * 1.5); x <= cx + cr * 1.5; x++) {
        let best = -1, bl = null;
        for (const b of blobs) {
          const dx = x - b.x, dy = (y - b.y) * 1.1, d = Math.hypot(dx, dy) / b.rad;
          if (d < 1 && 1 - d > best) { best = 1 - d; bl = b; }
        }
        if (!bl) continue;
        const dx = (x - bl.x) / bl.rad, dy = (y - bl.y) / bl.rad;
        let L = n * 0.5 + light + (-dx * 0.55 - dy * 0.9) * 2.1 + (hash(x, y, seed + 9) - 0.5) * 1.6;
        if (best < 0.14) L -= 1.5;
        else if (hash(x, y, seed + 2) < 0.12) L += 1.3;
        put2(g, x, y, pal[clamp(Math.round(L), 0, n)]);
      }
    }
    // franja de folhas e cipós pendurados
    for (let i = 0; i < 6; i++) {
      const x = Math.round(cx + (r() - 0.5) * cr * 2), len = 3 + Math.floor(r() * 7);
      const y0 = Math.round(topY + cr * (0.35 + r() * 0.4));
      for (let q = 0; q < len; q++) put2(g, x + (q > 3 ? 1 : 0), y0 + q, pal[clamp(n - 1 - (q > len - 2 ? 2 : 0), 0, n)]);
    }
  }

  function buildVision() {
    const SKY = ['#143538', '#1f5650', '#357a58', '#5c9e66', '#94c47a', '#c8de8c', '#f1eba0', '#fff6cc'];
    const bg = mk(PW, PH), bgc = bg.getContext('2d');
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const f0 = y / PH;
      let f = lerp(0.4, 6.0, smooth(f0 * 1.08));
      const dx = x - PW * 0.7, dy = y - PH * 0.2, d = Math.hypot(dx, dy * 0.8);
      f += 2.6 * Math.exp(-d * d / 150);
      f += (bay(x, y) - 0.5) * 1.15;
      bgc.fillStyle = SKY[clamp(Math.round(f), 0, 7)];
      bgc.fillRect(x, y, 1, 1);
    }
    // camada distante: troncos finos e copas em neblina azulada
    const FAR = ['#2f6a60', '#3a7a68', '#4b9074', '#68ac84', '#92c89a'];
    const far = mk(VWID, PH), fg = far.getContext('2d');
    const rf = rng(41);
    for (let i = 0; i < 24; i++) {
      const cx = Math.round(i * VWID / 24 + (rf() - 0.5) * 3), h = 16 + Math.floor(rf() * 14);
      for (const off of [0, -VWID, VWID]) drawOak(fg, cx + off, PH - 13, h, 1 + (rf() < 0.4 ? 1 : 0), 4 + rf() * 3, FAR, 50 + i, 0.2);
    }
    for (let y = PH - 17; y < PH; y++) for (let x = 0; x < VWID; x++) {
      const k = (y - (PH - 17)) / 17;
      if (bay(x, y) < k * 0.95) { fg.fillStyle = k > 0.55 ? '#dcefb4' : '#b4d8a2'; fg.fillRect(x, y, 1, 1); }
    }
    // camada média: troncos altos com copas redondas e vãos de céu
    const MID = ['#07241a', '#0f3d27', '#17562f', '#26773a', '#3d9a46', '#66bc55', '#9ad968', '#d2f09a'];
    const mid = mk(VWID, PH), mgc = mid.getContext('2d');
    const rm = rng(77);
    const xs = [6, 25, 44, 63, 80];
    xs.forEach((x0, i) => {
      const h = 27 + Math.floor(rm() * 9), tw = 4 + Math.floor(rm() * 3), cr = 8 + rm() * 3.5;
      for (const off of [0, -VWID, VWID]) drawOak(mgc, x0 + off, PH - 8, h, tw, cr, MID, 200 + i * 13, 0.3);
    });
    // camada próxima: chão, samambaias, flores e folhagem que emoldura o alto
    const near = mk(VWID, PH), ng = near.getContext('2d');
    const rn = rng(133);
    for (let y = PH - 9; y < PH; y++) for (let x = 0; x < VWID; x++) {
      const k = (y - (PH - 9)) / 9;
      let L = 1.6 + k * 0.5 + (hash(x, y, 4) - 0.5) * 1.6 - (hash(x >> 1, y, 8) > 0.8 ? 1 : 0);
      if (y === PH - 9 + Math.floor(vnoise(x * 0.3, 0, 3) * 2)) L += 2.7;
      put2(ng, x, y, MID[clamp(Math.round(L), 0, 5)]);
    }
    // folhagem pendurada no alto (dossel)
    for (let x = 0; x < VWID; x++) {
      const hgt = 3 + vnoise(x * 0.18, 4, 9) * 9 + (hash(x, 1, 5) < 0.25 ? 2 : 0);
      for (let y = 0; y < hgt; y++) {
        const k = y / hgt;
        put2(ng, x, y, MID[clamp(Math.round(1 + (1 - k) * 0.5 + (hash(x, y, 6) - 0.5) * 1.8 + (k > 0.8 ? 2.4 : 0)), 0, 6)]);
      }
    }
    for (let i = 0; i < 14; i++) {
      const fx = Math.round(i * VWID / 14 + rn() * 5), fy = PH - 8;
      const nf = 5 + Math.floor(rn() * 3);
      for (let k = 0; k < nf; k++) {
        const ang = -Math.PI / 2 + (k - (nf - 1) / 2) * 0.46, len = 6 + rn() * 7;
        for (let q = 0; q < len; q++) {
          const a2 = ang + (q / len) * (ang < -Math.PI / 2 ? -0.4 : 0.4);
          const px = fx + Math.cos(a2) * q * 0.9, py = fy + Math.sin(a2) * q * 0.9 + q * q * 0.025;
          for (const off of [0, -VWID, VWID]) {
            put2(ng, Math.round(px) + off, Math.round(py), MID[q < len * 0.5 ? 3 : 5]);
            if (q > 1 && q < len - 1) { put2(ng, Math.round(px) + off - 1, Math.round(py) + 1, MID[2]); put2(ng, Math.round(px) + off + 1, Math.round(py) + 1, MID[4]); }
          }
        }
      }
      if (i % 2 === 1) {
        const f = FL[i % 4];
        for (const off of [0, -VWID, VWID]) {
          put2(ng, fx + off, fy - 4, f.p[0]); put2(ng, fx + off - 1, fy - 3, f.p[1]); put2(ng, fx + off + 1, fy - 3, f.p[1]); put2(ng, fx + off, fy - 2, f.p[2]); put2(ng, fx + off, fy - 3, f.c[0]);
          put2(ng, fx + off, fy - 1, MID[4]);
        }
      }
    }
    // vinheta suave (borda escura em dither)
    const vig = mk(PW, PH), vg = vig.getContext('2d');
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const dx = (x + 0.5 - PW / 2) / (PW / 2), dy = (y + 0.5 - PH / 2) / (PH / 2), e = Math.hypot(dx, dy);
      const k = clamp((e - 0.8) / 0.3, 0, 1);
      if (k > 0 && bay(x, y) < k * 0.8) { vg.fillStyle = k > 0.6 ? '#0a2c20' : '#1a4a34'; vg.fillRect(x, y, 1, 1); }
    }
    return { bg, far, mid, near, vig, buf: mk(PW, PH) };
  }

  /** Floresta antiga (vista pelo portal) no instante t, num canvas de PW×PH células. */
  function renderVision(t) {
    if (!vis) vis = buildVision();
    const g = vis.buf.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, PW, PH);
    g.drawImage(vis.bg, 0, 0);
    const lay = (c, sp) => {
      const o = Math.floor((t * sp) % VWID);
      g.drawImage(c, -o, 0); g.drawImage(c, VWID - o, 0);
    };
    lay(vis.far, 0.8);
    // raios de sol em bandas
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const x0 = 6 + k * 11 + Math.sin(t * 0.35 + k * 1.7) * 3, wd = 3 + (k % 2) * 2;
      for (let y = 0; y < PH - 6; y++) {
        const xx = Math.round(x0 + y * 0.5);
        g.globalAlpha = (y & 1 ? 0.05 : 0.1) * (0.6 + 0.4 * Math.sin(t * 0.9 + k * 2.1)) * (1 - y / PH * 0.6);
        g.fillStyle = '#fff0a0';
        g.fillRect(xx, y, wd, 1);
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    lay(vis.mid, 2.1);
    // poeira e esporos flutuando
    for (let i = 0; i < 16; i++) {
      const x = Math.floor((hash(i, 1, 2) * PW + t * (1 + hash(i, 2, 2)) * 1.4) % PW);
      const y = Math.floor(((hash(i, 3, 2) * PH - t * (2 + hash(i, 4, 2) * 3)) % PH + PH) % PH);
      g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i);
      g.fillStyle = i % 3 ? '#fff6b8' : '#bff08a';
      g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
    lay(vis.near, 4.4);
    g.drawImage(vis.vig, 0, 0);
    return vis.buf;
  }

  /** Corpo do portal: floresta recortada em elipse (aberta s 0..1) e aro. */
  function drawPortalBody(ctx, px, py, t, s, visionA, glitch) {
    if (s <= 0.02) return;
    const buf = renderVision(t);
    const g = buf.getContext('2d');
    if (!vis.mask) vis.mask = mk(PW, PH);
    const mg = vis.mask.getContext('2d');
    mg.clearRect(0, 0, PW, PH);
    mg.fillStyle = '#000';
    const RX = PW / 2 * s, RY = PH / 2 * s;
    for (let y = 0; y < PH; y++) {
      const dy = (y + 0.5 - PH / 2) / (RY || 1);
      if (Math.abs(dy) >= 1) continue;
      const hw = RX * Math.sqrt(1 - dy * dy);
      mg.fillRect(Math.round(PW / 2 - hw), y, Math.max(0, Math.round(hw * 2)), 1);
    }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(vis.mask, 0, 0);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const ox = Math.round((px - PW * PX / 2) / PX) * PX, oy = Math.round((py - PH * PX / 2) / PX) * PX;
    // fundo luminoso antes da visão aparecer
    if (visionA < 1) {
      ctx.globalAlpha = (1 - visionA) * 0.9;
      const rx = PW / 2 * s * PX, ry = PH / 2 * s * PX;
      const gr = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      gr.addColorStop(0, '#fff6c0'); gr.addColorStop(0.6, '#9fd870'); gr.addColorStop(1, '#2f6f3c');
      ctx.fillStyle = gr;
      ctx.save();
      ctx.beginPath(); ctx.ellipse(px, py, rx, ry, 0, 0, TAU); ctx.clip();
      ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);
      ctx.restore();
    }
    ctx.globalAlpha = visionA;
    if (glitch > 0) {
      // fatias deslocadas: a lembrança treme
      for (let y = 0; y < PH; y += 2) {
        const off = hash(y, Math.floor(t * 30), 5) < glitch ? (hash(y, Math.floor(t * 30), 6) < 0.5 ? -1 : 1) : 0;
        ctx.drawImage(buf, 0, y, PW, 2, ox + off * PX, oy + y * PX, PW * PX, 2 * PX);
      }
    } else ctx.drawImage(buf, ox, oy, PW * PX, PH * PX);
    ctx.restore();
  }

  /** Aro do portal: faixas ouro/verde, brilhos giratórios e marcas de relógio. */
  function drawPortalRim(ctx, px, py, t, s, a) {
    if (s <= 0.02 || a <= 0.01) return;
    ctx.save();
    const RX = PW / 2, RY = PH / 2;
    for (let k = 0; k < 4; k++) {
      const rx = (RX + 0.6 + k) * s * PX, ry = (RY + 0.6 + k) * s * PX;
      const n = Math.ceil(TAU * Math.max(rx, ry) / PX * 1.3);
      for (let i = 0; i < n; i++) {
        const an = i / n * TAU;
        const x = Math.cos(an) * rx, y = Math.sin(an) * ry;
        const h1 = Math.pow(Math.max(0, Math.cos(an - t * 1.1)), 9), h2 = Math.pow(Math.max(0, Math.cos(an + t * 0.8 - 2)), 7);
        const hot = Math.max(h1, h2);
        const bead = hash(i, k, 7) < 0.3;
        let col;
        if (hot > 0.55) col = GO[5];
        else if (k === 0) col = hot > 0.2 ? GO[4] : bead ? GR[7] : GR[6];
        else if (k === 1) col = hot > 0.2 ? GO[4] : bead ? GO[4] : GO[3];
        else if (k === 2) col = hot > 0.2 ? GO[3] : bead ? GO[3] : GO[2];
        else col = hash(i, 9, 7) < 0.5 ? GO[1] : GR[3];
        cell(ctx, px + x, py + y, col, a * (k === 3 ? 0.75 : 1));
      }
    }
    // marcas do relógio fora do aro; um ponteiro de luz anda por elas
    const hand = (t * 1.9) % TAU;
    for (let m = 0; m < 12; m++) {
      const an = m / 12 * TAU - Math.PI / 2;
      const card = m % 3 === 0;
      const r0 = 5.4 + (card ? 0 : 0.8), r1 = card ? 9.4 : 7.4;
      const diff = (((hand - (an + Math.PI / 2)) % TAU) + TAU) % TAU;
      const lit = diff < 1.1 ? 1 - diff / 1.1 : 0;
      for (let q = r0; q <= r1; q += 0.75) {
        const x = Math.cos(an) * (RX + q) * s * PX, y = Math.sin(an) * (RY + q * 0.95) * s * PX;
        cell(ctx, px + x, py + y, lit > 0.5 ? GO[5] : lit > 0.1 ? GO[3] : card ? GO[1] : GR[3], a * (0.55 + 0.45 * lit));
      }
    }
    ctx.restore();
  }

  /** Folhas girando em sentidos opostos ao redor do portal. */
  function drawPortalLeaves(ctx, px, py, t, s, a) {
    if (s <= 0.05 || a <= 0.01) return;
    ctx.save();
    const RX = PW / 2 * PX, RY = PH / 2 * PX;
    for (let grp = 0; grp < 2; grp++) {
      const n = grp ? 13 : 10, dir = grp ? -1 : 1;
      const rx = RX * s * (grp ? 1.62 : 1.3) + 8, ry = RY * s * (grp ? 1.34 : 1.18) + 8;
      for (let i = 0; i < n; i++) {
        const an = dir * t * (grp ? 0.62 : 0.95) + i / n * TAU + grp * 0.4;
        const wob = Math.sin(t * 2.2 + i * 1.9) * 4;
        const x = px + Math.cos(an) * (rx + wob), y = py + Math.sin(an) * (ry + wob * 0.8);
        const tang = Math.atan2(Math.cos(an) * ry * dir, -Math.sin(an) * rx * dir);
        const gold = (i + grp) % 3 === 0;
        const sz = grp ? 7 : 9;
        glow(ctx, x, y, 12, 10, 0.18 * a, gold ? 'rgba(255,230,120,0.8)' : 'rgba(170,240,120,0.8)', 'rgba(90,190,70,0.12)');
        drawLeaf(ctx, x, y, sz, 4, tang + Math.sin(t * 3 + i) * 0.4, gold ? 1 : 0, a);
      }
    }
    ctx.restore();
  }

  /** Distorção do ar antes de o portal abrir: anéis oscilantes, filetes e centelhas convergindo. */
  function drawShimmer(ctx, px, py, t, k) {
    if (k <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 5; q++) {
      const rx = (6 + q * 5.5 + Math.sin(t * 3.1 + q) * 2.2) * PX * (0.5 + 0.5 * k), ry = rx * 1.45;
      const n = Math.ceil(TAU * rx * 0.7);
      for (let i = 0; i < n; i++) {
        const an = i / n * TAU + t * (q % 2 ? 0.9 : -0.9);
        if (hash(i, q, 3) < 0.45) continue;
        const x = Math.cos(an) * rx * (1 + Math.sin(an * 3 + t * 5) * 0.06), y = Math.sin(an) * ry;
        cell(ctx, px + x, py + y, q % 2 ? '#ffe9a0' : '#b8f090', 0.34 * k * (1 - q / 6));
      }
    }
    // filetes verticais ondulantes (calor)
    for (let i = 0; i < 18; i++) {
      const bx = px + (i - 8.5) * PX * 2.6;
      const hh = 30 + hash(i, 1, 4) * 38;
      for (let y = 0; y < hh; y += PX) {
        const w = Math.sin(y * 0.22 + t * 6 + i * 1.3) * 3.5;
        const al = (1 - Math.abs(y / hh - 0.5) * 2) * 0.26 * k;
        if (al < 0.03) continue;
        cell(ctx, bx + w, py - hh / 2 + y, '#e8ffc0', al);
      }
    }
    // centelhas que convergem
    for (let i = 0; i < 26; i++) {
      const ph = ((t * (0.6 + hash(i, 5, 4) * 0.5) + hash(i, 6, 4)) % 1);
      const an = hash(i, 7, 4) * TAU, d = (1 - ph) * (60 + hash(i, 8, 4) * 40);
      cell(ctx, px + Math.cos(an) * d, py + Math.sin(an) * d * 1.3, i % 3 ? '#fff6b8' : '#bff08a', ph * 0.9 * k);
    }
    ctx.restore();
  }

  /** Luz do portal no chão e no ar. */
  function drawPortalLight(ctx, px, py, ground, s, a) {
    if (s <= 0.05 || a <= 0.01) return;
    glow(ctx, px, ground, 70 * s, 22 * s, a * 0.55, 'rgba(240,255,170,0.8)', 'rgba(130,220,90,0.22)');
    glow(ctx, px, py, 60 * s, 80 * s, a * 0.28, 'rgba(255,240,170,0.7)', 'rgba(150,220,100,0.16)');
  }

  /* ================= semente, rachaduras, brotos, trepadeiras ================= */
  function drawSeed(ctx, x, y, t, a) {
    ctx.save();
    glow(ctx, x, y, 14, 14, 0.8 * a, 'rgba(255,240,150,0.9)', 'rgba(200,220,80,0.25)');
    ctx.globalAlpha = a;
    blit(ctx, seedSprite(), x - 2.5 * PX, y - 3.5 * PX);
    cell(ctx, x - PX, y - 2 * PX, '#ffffff', a);
    ctx.restore();
  }

  /** Camadas das rachaduras (escuras, franja de musgo e brilho de ouro), feitas uma vez. */
  function crackLayers(plan) {
    if (plan.crk) return plan.crk;
    const half = Math.ceil(plan.ts * 10.6 / PX) * PX, n = half * 2 / PX;
    const dark = mk(n, n), fr = mk(n, n), gl = mk(n, n);
    const dg = dark.getContext('2d'), fg = fr.getContext('2d'), gg = gl.getContext('2d');
    for (const c of plan.cracks) {
      const X = Math.round((c.x + half) / PX), Y = Math.round((c.y + half) / PX);
      put(dg, X, Y, '#0b0805');
      if (c.w > 1) put(dg, X, Y + 1, '#16100a');
      put(fg, X, Y - 1, hash(c.x | 0, c.y | 0, 5) < 0.6 ? GR[4] : GR[3]);
      if (hash(c.x | 0, c.y | 0, 6) < 0.5) put(fg, X + 1, Y, GR[2]);
      put(gg, X, Y - 1, '#ffd75a');
    }
    return (plan.crk = { half, dark, fr, gl });
  }
  function drawCracks(ctx, ax, ay, plan, t) {
    const M = plan.M;
    if (t < M.HIT) return;
    const K = crackLayers(plan), cx = ax + plan.C.x, cy = ay + plan.C.y;
    const x0 = Math.round(ax - K.half), y0 = Math.round(ay - K.half), w = K.dark.width * PX;
    const R = growR(plan, t), R2 = growR(plan, t - 0.5), R3 = growR(plan, t - 0.8);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, TAU); ctx.clip();
    ctx.drawImage(K.dark, x0, y0, w, w);
    ctx.restore();
    if (R2 > 4) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R2, 0, TAU); ctx.clip();
      ctx.globalAlpha = 0.9;
      ctx.drawImage(K.fr, x0, y0, w, w);
      ctx.restore();
    }
    // brilho de ouro logo atrás da frente de crescimento
    if (R > R3 + 1 && t < M.GROW_END + 3) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, TAU); ctx.moveTo(cx + Math.max(0, R3), cy); ctx.arc(cx, cy, Math.max(0, R3), 0, TAU, true);
      ctx.clip('evenodd');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.7;
      ctx.drawImage(K.gl, x0, y0, w, w);
      ctx.restore();
    }
    // ponto de impacto da semente
    const age = t - M.HIT;
    if (age < 1.0) {
      const k = age / 1.0;
      glow(ctx, cx, cy, 38 * (0.5 + k), 22 * (0.5 + k), (1 - k) * 0.9, 'rgba(255,245,170,0.95)', 'rgba(160,230,90,0.3)');
    }
    ctx.restore();
  }

  /**
   * Brotos. o = { live, lean(x,y,t) -> células, now, flowerStage(p, t) -> estágio|null }.
   * Fora da cena (live false) só ficam as plantas marcadas `keep`.
   */
  function drawPlants(ctx, ax, ay, plan, t, o) {
    const M = plan.M;
    if (o.live && t < M.HIT + 0.2) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const p of plan.plants) {
      if (!o.live && !p.keep) continue;
      let g = o.live ? (t - p.t0) / p.dur : 1;
      if (g <= 0) continue;
      g = Math.min(1, g);
      let spr, ox = 6, oy = 15;
      const stage3 = g < 0.34 ? 0 : g < 0.7 ? 1 : 2;
      if (p.kind === 1) {
        let st = g < 0.28 ? 0 : g < 0.5 ? 1 : g < 0.72 ? 2 : 3;
        if (o.flowerStage) { const s2 = o.flowerStage(p, t); if (s2 != null) st = s2; }
        spr = flowerSprite(p.fk, st);
      } else if (p.kind === 0) { spr = grassSprite(p.v, stage3); ox = 5; oy = 11; }
      else if (p.kind === 2) { spr = cloverSprite(p.v, stage3); ox = 6; oy = 6; }
      else { spr = fernSprite(p.v, stage3); ox = 9; oy = 13; }
      let sway = o.lean ? Math.round(o.lean(p.x, p.y, t)) : 0;
      if (!sway && (p.kind === 1 || p.kind === 3) && g >= 1) sway = sinT(o.now * 0.55 + p.ph) > 0.82 ? 1 : 0;
      ctx.globalAlpha = 1;
      blitSway(ctx, spr, ax + p.x - ox * PX, ay + p.y - (oy + 1) * PX, sway);
    }
    ctx.restore();
  }
  /** Broto central: nasce logo depois da semente e fica aberto. */
  function drawCenterSprout(ctx, ax, ay, plan, t, live, now) {
    const M = plan.M, g = live ? clamp((t - M.HIT - 0.25) / 3.0, 0, 1) : 1;
    drawSprout(ctx, ax + plan.C.x, ay + plan.C.y, g, now);
  }

  function drawVines(ctx, ax, ay, plan, t, o) {
    ctx.save();
    for (const v of plan.vines) {
      if (!o.live && !v.keep) continue;
      const prog = o.live ? smooth((t - v.t0) / v.dur) : 1;
      if (prog <= 0.001) continue;
      const n = Math.floor(v.len * prog);
      for (let i = 0; i < n; i++) {
        const p = v.pts[i];
        const px = ax + p.x, py = ay + p.y;
        const tipFade = i > n - 4 ? 0.65 : 1;
        cell(ctx, px, py, GR[2], tipFade);
        cell(ctx, px, py - PX, i % 5 === 2 ? GR[6] : GR[4], tipFade);
      }
      for (const nd of v.nodes) {
        if (nd.i >= n) continue;
        const ng = o.live ? clamp((n - nd.i) / 14, 0, 1) : 1;
        const p = v.pts[nd.i], q = v.pts[Math.min(v.pts.length - 1, nd.i + 2)];
        const ang = Math.atan2(q.y - p.y, q.x - p.x) + nd.side * 1.15;
        const sz = Math.max(3, Math.round((6 + nd.big * 3) * ng));
        drawLeaf(ctx, ax + p.x + Math.cos(ang) * sz * 0.5 * PX, ay + p.y - PX + Math.sin(ang) * sz * 0.5 * PX, sz, Math.max(2, Math.round(sz * 0.5)), ang, 0, 1);
        if (nd.flower && ng > 0.8) tinyFlower(ctx, ax + p.x - nd.side * PX * 2, ay + p.y - PX * 3, nd.fk, 1);
      }
    }
    ctx.restore();
  }

  /* ================= folhas que sobem com a onda, onda e anel ================= */
  function drawWaveRing(ctx, ax, ay, ts, R, a) {
    if (a <= 0.01 || R < 4) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.ceil(TAU * R / PX * 0.8);
    for (let k = 0; k < 3; k++) {
      const rr = R - k * PX;
      for (let i = 0; i < n; i++) {
        const an = i / n * TAU;
        if (k > 0 && hash(i, k, 6) < 0.35 * k) continue;
        const col = k === 0 ? '#fffbd0' : k === 1 ? '#c8f080' : '#7fd060';
        cell(ctx, ax + Math.cos(an) * rr, ay + Math.sin(an) * rr, col, a * (1 - k * 0.28));
      }
    }
    ctx.restore();
  }
  function drawLeafBits(ctx, ax, ay, plan, t, speed, tw) {
    ctx.save();
    for (const b of plan.bits) {
      const tp = tw + b.d / speed;
      const age = t - tp;
      if (age < 0 || age > b.life) continue;
      const u = age / b.life;
      const x = b.x + Math.cos(b.ph + age * 2.2) * b.w * 4 * Math.min(1, age * 2);
      const y = b.y - age * b.sp - Math.sin(age * 3 + b.ph) * 3;
      const a = Math.sin(clamp(u, 0, 1) * Math.PI) * 0.95;
      drawLeaf(ctx, ax + x, ay + y, b.len, Math.max(2, b.len - 3), b.ph + age * 3.6, b.hue, a);
      if (u < 0.5) cell(ctx, ax + x + 3, ay + y + 3, '#fff6b8', a * 0.6);
    }
    ctx.restore();
  }

  /** Anel de folhas ao redor de (cx, cy). u 0..1 formação, br 0..1 dispersão. half: 0 fundo, 1 frente. */
  function drawLeafRing(ctx, cx, cy, t, u, br, half, R) {
    if (u <= 0.01) return;
    R = R || 46;
    const k = R / 46;
    const N = 20, ang0 = t * (1.6 + u * 2.2);
    const rad = lerp(R * 0.18, R, smooth(u));
    ctx.save();
    for (let i = 0; i < N; i++) {
      const an = ang0 + i / N * TAU;
      const front = Math.sin(an) > 0;
      if ((half === 1) !== front) continue;
      let x = cx + Math.cos(an) * rad, y = cy + Math.sin(an) * rad * 0.36;
      let a = smooth(u * 1.4);
      let sz = Math.round(9 * Math.min(1.9, k));
      if (br > 0) {
        const hh = hash(i, 3, 9), spd = (14 + hh * 34) * k, dy = br * (18 + hh * 22) * k;
        x += Math.cos(an) * br * spd * 0.7; y += -dy + Math.sin(an) * br * 6;
        a *= clamp(1 - br * 1.45, 0, 1);
        sz = Math.max(3, Math.round(sz * (1 - br * 0.6)));
        if (a > 0.05 && i % 2) { ctx.globalCompositeOperation = 'lighter'; cell(ctx, x + 2, y + 4, '#fff6b8', a); ctx.globalCompositeOperation = 'source-over'; }
      }
      if (a < 0.03) continue;
      const tang = an + Math.PI / 2;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y, 12 * k, 10 * k, 0.34 * a, 'rgba(240,255,170,0.9)', 'rgba(120,210,80,0.2)');
      ctx.globalCompositeOperation = 'source-over';
      drawLeaf(ctx, x, y, sz, Math.max(2, Math.round(sz * 0.45)), tang * 0.5 + Math.sin(i) * 0.4 + (Math.cos(an) > 0 ? 0 : Math.PI), i % 3 ? 0 : 1, a);
    }
    // aro de luz
    if (br < 0.5) {
      ctx.globalCompositeOperation = 'lighter';
      const n = Math.ceil(TAU * rad * 0.6);
      for (let i = 0; i < n; i++) {
        const an = i / n * TAU;
        if ((half === 1) !== (Math.sin(an) > 0)) continue;
        if (hash(i, 1, 2) < 0.35) continue;
        cell(ctx, cx + Math.cos(an) * rad, cy + Math.sin(an) * rad * 0.36, '#f4ffc8', 0.65 * smooth(u) * (1 - br * 2));
      }
    }
    ctx.restore();
  }

  /** Rastro de arcos delicados atrás de Celebi: posAt(t) -> {x, y} em mundo. */
  function drawArcs(ctx, posAt, t, k) {
    if (k <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const N = 26;
    for (let s = 0; s < 2; s++) {
      for (let i = 1; i <= N; i++) {
        const tt = t - i * 0.045;
        const p = posAt(tt);
        if (!p) break;
        const w = Math.sin(tt * 7 + s * 3.2) * (3 + i * 0.35) * (s ? -1 : 1);
        const f = (1 - i / N) * k;
        if (hash(i, s, 11) < 0.25) continue;
        cell(ctx, p.x + w, p.y + Math.cos(tt * 5 + s) * 2 + i * 0.3, s ? '#ffe9a0' : '#b8f090', f * 0.8);
      }
    }
    for (let i = 3; i <= N; i += 4) {
      const tt = t - i * 0.07, p = posAt(tt);
      if (!p) break;
      cell(ctx, p.x + Math.sin(tt * 9 + i) * 8, p.y + Math.cos(tt * 7) * 5 - (i * 0.8), '#ffffff', (1 - i / N) * k * 0.9);
    }
    ctx.restore();
  }

  /* ================= pilares antigos ================= */
  const MW = 34, MH = 72;
  const pilCache = {};
  function pillarBuild(variant) {
    const r = rng(variant * 911 + 13);
    const broken = variant % 2 === 1;
    const x0 = MW / 2;
    const base = MH - 3, plinth = 8;
    const shaftBot = base - plinth;
    const topY = broken ? 24 + Math.floor(r() * 7) : 10;
    const hwAt = y => 8.4 + 0.9 * clamp((y - topY) / (shaftBot - topY), 0, 1);
    const jag = [];
    for (let x = 0; x < MW; x++) jag.push(Math.round((r() - 0.5) * 5 + Math.sin(x * 0.55) * 1.8));
    const grid = [];
    const glyph = [];
    for (let y = 0; y < MH; y++) {
      const row = [];
      for (let x = 0; x < MW; x++) {
        let v = null;
        if (y > shaftBot && y <= base) {
          const st = y - shaftBot, hw = 15 - (st < 3 ? 2 : st < 6 ? 0.6 : 0), u = (x + 0.5 - x0) / hw;
          if (Math.abs(u) <= 1) {
            let L = 4.1 - 2.0 * (u + 1) / 2 + (hash(x, y, variant) - 0.5) * 0.5;
            if (st === 1 || st === 4) L += 1.2;
            if (st === 3 || st === 6) L -= 1.1;
            v = clamp(Math.round(L), 0, 7);
          }
        } else if (y <= shaftBot) {
          let hw = hwAt(y);
          const capH = 7;
          let cap = false;
          if (!broken && y < topY + capH) { cap = true; hw = 11.5 - Math.abs(y - (topY + 3.5)) * 0.35; if (y < topY + 2) hw = 12.2; }
          const u = (x + 0.5 - x0) / hw;
          const top = topY + (broken ? jag[x] : 0);
          if (Math.abs(u) <= 1 && y >= top) {
            let L = 4.9 - 2.8 * (u + 1) / 2 + (hash(x, 0, variant + 3) - 0.5) * 0.4 - (y / base) * 0.5;
            L += (hash(x, y, variant) - 0.5) * 0.45;
            if (u < -0.6) L += 1.2;
            if (!cap && (x % 5 === 0)) L -= 0.9;           // caneluras
            if (!cap && (x % 5 === 1)) L += 0.5;
            if (cap && (y - topY) % 3 === 2) L -= 1.4;     // folhas de acanto
            if (cap && ((x + variant) % 4 === 0)) L += 0.9;
            if (!broken && y < topY + 2) L += 1.1;
            if (broken && y - top < 2) L += 1.5;
            if (hash(x, y, 8) < 0.03) L -= 1.4;
            v = clamp(Math.round(L), 0, 7);
          }
        }
        row.push(v);
      }
      grid.push(row);
    }
    // glifo de folha gravado no fuste (brilha quando a pedra desperta)
    const gy = Math.floor((shaftBot + topY) / 2) + (broken ? 2 : 3);
    const leaf = [[0, -6], [-1, -5], [0, -5], [1, -5], [-2, -4], [-1, -4], [1, -4], [2, -4], [-2, -3], [2, -3], [-2, -2], [2, -2], [-1, -1], [1, -1], [0, 0], [0, -4], [0, -3], [0, -2], [0, -1], [0, 1], [0, 2]];
    for (const [dx, dy] of leaf) {
      const x = x0 - 1 + dx, y = gy + dy;
      if (grid[y] && grid[y][x] != null && y > topY + 2 && y < shaftBot - 2) { grid[y][x] = -1; glyph.push({ x, y }); }
    }
    // contorno
    const out = grid.map(row => row.slice());
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = grid[y][x];
      if (v == null || v === -1) continue;
      const up = y > 0 ? grid[y - 1][x] : null, dn = y < MH - 1 ? grid[y + 1][x] : null;
      const lf = x > 0 ? grid[y][x - 1] : null, rt = x < MW - 1 ? grid[y][x + 1] : null;
      if (lf == null || rt == null || dn == null) out[y][x] = 0;
      else if (up == null) out[y][x] = hash(x, y, 9) < 0.6 ? 7 : 6;
    }
    const dry = mk(MW, MH), dg = dry.getContext('2d');
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = out[y][x];
      if (v == null) continue;
      dg.fillStyle = v === -1 ? '#0a0805' : SN[v];
      dg.fillRect(x, y, 1, 1);
    }
    // pedaços caídos
    const chunk = (cx, cy, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        dg.fillStyle = y === 0 ? SN[6] : x === w - 1 || y === h - 1 ? SN[1] : SN[3 + ((x + y) & 1)];
        dg.fillRect(cx + x, cy + y, 1, 1);
      }
    };
    if (broken) { chunk(1, base - 3, 5, 3); chunk(MW - 7, base - 2, 4, 2); chunk(MW - 10, base - 4, 3, 2); }
    // versão coberta de musgo e hera
    const mos = mk(MW, MH), mg = mos.getContext('2d');
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = out[y][x];
      if (v == null || v === -1) continue;
      const low = clamp((y - (base - 26)) / 26, 0, 1);
      const hi = y < topY + 6 ? 0.5 : 0;
      const m = vnoise(x * 0.22, y * 0.2, variant + 40) * 0.7 + hash(x, y, 12) * 0.3 + low * 0.45 + hi + (x < x0 ? 0.08 : 0);
      if (m > 0.78) {
        const gi = clamp(Math.round(v * 0.8 + (hash(x, y, 13) - 0.5) * 1.2), 1, 6);
        mg.fillStyle = GR[v === 0 ? 0 : gi];
        mg.fillRect(x, y, 1, 1);
      } else {
        mg.fillStyle = v === 0 ? SN[0] : SN[v];
        mg.fillRect(x, y, 1, 1);
      }
    }
    // cipós pendurados e hera em diagonal
    for (let i = 0; i < 11; i++) {
      const x = Math.round(x0 - 9 + r() * 18), len = 5 + Math.floor(r() * 14);
      let y = topY + (broken ? 3 : 7);
      for (let q = 0; q < len; q++) {
        const xx = x + (q > 4 && q % 6 < 2 ? 1 : 0);
        if (grid[y + q] && grid[y + q][xx] != null) { mg.fillStyle = q === len - 1 ? GR[6] : q % 4 === 0 ? GR[5] : GR[3]; mg.fillRect(xx, y + q, 1, 1); }
      }
    }
    for (let q = 0; q < 34; q++) {
      const x = Math.round(x0 - 8 + q * 0.5), y = Math.round(shaftBot - 3 - q * 1.05);
      if (grid[y] && grid[y][x] != null && y > topY + 4) {
        mg.fillStyle = GR[3]; mg.fillRect(x, y, 1, 1); mg.fillStyle = GR[5]; mg.fillRect(x, y - 1, 1, 1);
        if (q % 5 === 0) { mg.fillStyle = GR[6]; mg.fillRect(x + 1, y, 2, 1); mg.fillRect(x - 2, y + 1, 2, 1); }
      }
    }
    return { dry, mos, glyph, x0, topY, broken, base };
  }

  /**
   * (cx, cy) = centro da base 2×2 tiles. mossK 0..1 sobe da base; era 0..1 coberto; lit brilho do glifo;
   * bloom flores no pé.
   */
  function drawPillar(ctx, cx, cy, ts, variant, now, mossK, era, lit, bloom) {
    const key = variant % 4;
    const m = pilCache[key] || (pilCache[key] = pillarBuild(key));
    const ox = cx - MW * PX / 2, oy = (cy + ts - 2) - (MH - 3) * PX;
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#080604';
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy + ts - 2, ts * 1.12, ts * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    blit(ctx, m.dry, ox, oy);
    const k = Math.max(mossK, era);
    if (k > 0.02) {
      // musgo sobe da base; na outra época cobre tudo
      const part = Math.max(mossK * 0.42, era);
      const hh = Math.max(1, Math.round(MH * clamp(part, 0, 1)));
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = clamp(k * 1.6, 0, 1);
      ctx.drawImage(m.mos, 0, MH - hh, MW, hh, Math.round(ox / PX) * PX, Math.round((oy + (MH - hh) * PX) / PX) * PX, MW * PX, hh * PX);
      ctx.globalAlpha = 1;
    }
    const flick = 0.85 + 0.15 * Math.sin(now * 3.1 + variant * 2.3);
    for (const g of m.glyph) {
      const on = clamp(lit * 1.3, 0, 1) * flick;
      if (on < 0.05) continue;
      cell(ctx, ox + g.x * PX, oy + g.y * PX, on > 0.75 ? '#fffbd0' : on > 0.4 ? '#c8f080' : '#7fd060', 0.45 + 0.55 * on);
    }
    if (lit > 0.08) {
      ctx.save();
      glow(ctx, ox + m.x0 * PX, oy + (m.topY + 28) * PX * 0.9, 28, 24, lit * 0.34, 'rgba(230,255,150,0.8)', 'rgba(110,200,80,0.2)');
      ctx.restore();
    }
    if (bloom > 0.02) {
      // flores e capim no pé da coluna
      const fs = [[-26, 0, 0], [-14, 3, 1], [14, 2, 2], [27, -1, 3], [-4, 5, 0], [6, 6, 1]];
      fs.forEach(([dx, dy, kd], i) => {
        const st = bloom > 0.35 + i * 0.08 ? 3 : bloom > 0.15 ? 1 : 0;
        const sp = i % 2 ? flowerSprite(kd, st) : grassSprite(i + variant, st >= 3 ? 2 : st >= 1 ? 1 : 0);
        const w = sp.width, h = sp.height;
        blit(ctx, sp, cx + dx - w * PX / 2, cy + ts + dy - h * PX + 2);
      });
    }
    ctx.restore();
  }

  /* ================= véu da tela ================= */
  /**
   * dry: 0..1 (cores gastas, poeira); dim: escurecimento; glowK: luz verde-dourada; vig: vinheta.
   */
  function drawVeil(ctx, w, h, dry, dim, glowK, t) {
    ctx.save();
    if (dry > 0.01) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = clamp(dry * 0.72, 0, 1);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = dry * 0.14;
      ctx.fillStyle = '#6a5a3a';
      ctx.fillRect(0, 0, w, h);
    }
    const dk = dim + dry * 0.1;
    if (dk > 0.01) {
      ctx.globalCompositeOperation = 'source-over';
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.22, w / 2, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, `rgba(6,12,6,${(dk * 0.22).toFixed(3)})`);
      g.addColorStop(1, `rgba(3,8,4,${(dk * 0.85).toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (glowK > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      const g2 = ctx.createRadialGradient(w / 2, h * 0.42, 4, w / 2, h * 0.42, Math.max(w, h) * 0.6);
      g2.addColorStop(0, `rgba(210,255,150,${(glowK * 0.2).toFixed(3)})`);
      g2.addColorStop(1, 'rgba(60,160,60,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    makePlan, makeFloor, drawFloorBase, drawMoss, drawFloorGlow,
    drawFallingLeaf, drawMotes, moteK, drawPortalBody, drawPortalRim, drawPortalLeaves, drawShimmer, drawPortalLight,
    drawSeed, drawCracks, drawPlants, drawCenterSprout, drawVines, drawWaveRing, drawLeafBits, drawLeafRing, drawArcs,
    drawPillar, drawVeil, glow, cell, growR, startOf, leafAt, renderVision, PW, PH,
    sprites: { sproutSprite, flowerSprite, grassSprite, cloverSprite, fernSprite, leafSprite, seedSprite }
  };
})();
