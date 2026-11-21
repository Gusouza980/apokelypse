/* ============ jirachi-fx.js — cenário em pixel art do Jirachi na fenda ============
 * "O Desejo que Não Dorme". Palco circular de tábuas escuras no centro de um festival itinerante, de noite:
 * grande tapete azul-marinho com bordado dourado (medalhão de estrela, constelações, um cometa), almofada
 * redonda dourada no meio, degraus ao sul, barracas fechadas listradas, árvores escuras e um céu limpo com
 * uma faixa tênue de luz azul. Postes com fios, bandeirolas, lanternas de papel (lua, estrela, cometa) e bilhetes
 * de desejo penduram-se ao redor. O casulo de cristal (cinco camadas de pétalas) e as pilhas de caixas
 * (cobertura da luta) são desenhados à parte.
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, fundo, pétalas, lanternas) são rasterizadas
 * uma vez; o resto é função de parâmetros que o chamador tira de intro.t (debugSeek funciona).
 * Efeitos ligados à criatura (fitas, bilhetes em órbita, estrela, silhueta) ficam em jirachi-fx2.js.
 */
G.JirachiFX = (() => {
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
  const shadeCache = new Map();
  /** Mistura um #hex com o azul da noite: k = 0 é a cor cheia, 1 é só noite. */
  function shadeHex(hex, k) {
    k = Math.round(clamp(k, 0, 1) * 8) / 8;
    const key = hex + k;
    let v = shadeCache.get(key);
    if (v) return v;
    const c = hexRGB(hex), n = [7, 10, 26];
    v = '#' + c.map((x, i) => Math.round(x + (n[i] - x) * k).toString(16).padStart(2, '0')).join('');
    shadeCache.set(key, v);
    return v;
  }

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
    g.addColorStop(0, inner || 'rgba(255,214,140,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,170,90,0.25)');
    g.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- geometria (tiles a partir do centro) ---------------- */
  const CPT = 16;                    // células por tile
  const R_STAGE = 10.0;              // borda do palco
  const R_RUG = 8.7;                 // tapete
  const R_FLOOR = 12.3;              // chão rasterizado ao redor do palco
  const SIDE_H = 6;                  // altura (células) da face do palco, ao sul
  const R_POST = 11.25, POST_H = 2.7;   // postes internos (anel de lanternas junto ao palco)
  const R_OUT = 13.7, OUT_H = 3.1;      // postes externos (anel distante)
  const NPOST = 12;
  const OUT_GAP = 2;                 // vão do anel externo que cruzaria a entrada ao sul (sem fio)
  /** Pilhas de caixas 2×2 (canto noroeste, tiles do centro): cobertura na luta. */
  const CRATES = [[-7, -5], [5, -5], [-7, 4], [5, 4]];

  /* ---------------- paleta ---------------- */
  const WOOD = ['#150e1a', '#231a29', '#2e2234', '#3a2c40', '#493850', '#5c476a'].map(hexPk);
  const RUG = ['#080d28', '#0d1540', '#131d58', '#1a2872', '#253a92', '#3452b4'].map(hexPk);
  const GOLD = ['#6a4a14', '#a8801f', '#d8a93c', '#f2cb62', '#ffe596', '#fff6c8'].map(hexPk);
  const GRASS = ['#0b141c', '#0f1c25', '#14252d', '#1a2f35', '#244240'].map(hexPk);
  const DIRT = ['#1f191f', '#2a2126', '#362b2e', '#443735', '#584a42'].map(hexPk);
  const CAN = ['#060b14', '#0a1420', '#10202f', '#173043', '#1f4258', '#3a6a88'].map(hexPk);
  const NIGHT = hexPk('#04060d');

  /* ---------------- chão compartilhado (palco, fundo) ---------------- */
  function groundPix(x, y, rc) {
    const X = Math.floor(x), Y = Math.floor(y);
    const n = vnoise(x * 0.05, y * 0.05, 3), n2 = vnoise(x * 0.28, y * 0.28, 5);
    const i = clamp(Math.floor(n * 2.2 + n2 * 1.3), 0, 3);
    let c = GRASS[i];
    const h = hash(X, Y, 7);
    if (h > 0.94) c = GRASS[Math.min(4, i + 1 + (h > 0.985 ? 1 : 0))];
    else if (h < 0.025) c = GRASS[Math.max(0, i - 1)];
    // terra batida em volta do palco e caminho de terra ao sul
    let dirt = clamp(1 - (rc - R_STAGE * CPT) / (1.7 * CPT), 0, 1);
    if (y > 0) {
      const pc = Math.sin(y * 0.022) * 10, pw = (2.0 + 0.5 * vnoise(y * 0.05, 2, 6)) * CPT;
      const dd = Math.abs(x - pc);
      dirt = Math.max(dirt, clamp(1 - (dd - pw * 0.55) / (pw * 0.45), 0, 1));
    }
    if (dirt > 0.02 && bay(X & 15, Y & 15) < dirt) {
      c = DIRT[clamp(Math.floor(n2 * 3 + h * 1.2), 0, 3)];
      if (h > 0.972) c = DIRT[4];
    }
    return c;
  }

  /* ---------------- piso do palco ---------------- */
  let FLOOR = null, floorSt = null;

  function stageTop(x, y) {
    // tábuas escuras em fileiras, com emendas, pregos e veios
    const row = Math.floor((y + 4000) / 6), ry = (y + 4000) - row * 6;
    const len = 52 + Math.floor(hash(row, 0, 11) * 28), off = Math.floor(hash(row, 0, 12) * len);
    const bi = Math.floor((x + 4000 + off) / len), bx = (x + 4000 + off) - bi * len;
    const ci = Math.floor(hash(bi, row, 13) * 3);
    let c = WOOD[1 + ci];
    const gr = vnoise(x * 0.05, y * 1.6, 9);
    if (gr > 0.66) c = WOOD[Math.min(5, 2 + ci)];
    else if (gr < 0.22) c = WOOD[Math.max(0, ci)];
    if (ry < 1) c = WOOD[0];
    else if (ry < 2 && gr > 0.4) c = WOOD[Math.min(5, 2 + ci)];
    if (bx < 1) c = WOOD[0];
    if (ry >= 2 && ry < 3 && (bx === 3 || bx === len - 4)) c = WOOD[5];
    return c;
  }

  function stepsPix(x, y, rc) {
    const dd = rc - R_STAGE * CPT;
    const k = Math.floor(dd / 7), f = dd - k * 7;
    if (f < 1.4) return WOOD[0];
    const c = stageTop(Math.floor(x * 0.5) * 2 + k * 17, Math.floor(y / 7) * 6 + k * 5);
    return f < 2.3 ? mixPk(c, 0xffffffff, 0.12) : c;
  }

  function floorPix(x, y, X, Y) {
    const rc = Math.hypot(x, y), r = rc / CPT, Rs = R_STAGE * CPT;
    if (rc >= Rs) {
      if (y > 0 && Math.abs(x) < 2.6 * CPT && rc < Rs + 21) return stepsPix(x, y, rc);
      const ry = Math.hypot(x, y - SIDE_H);
      if (y > 0 && ry < Rs) {
        // face do palco, voltada para o sul: tábuas verticais que escurecem para baixo
        const d = Rs - ry, v = d / SIDE_H;
        let c = WOOD[clamp(3 - Math.floor(v * 3.2), 0, 3)];
        if (Math.floor(x / 7) !== Math.floor((x - 1) / 7)) c = WOOD[0];
        if (d < 1.3) c = WOOD[5];
        else if (d < 2.3) c = mixPk(c, 0xffffffff, 0.1);
        if (d > SIDE_H - 1.4) c = WOOD[0];
        return c;
      }
      if (r > R_FLOOR) return 0;
      if (r > R_FLOOR - 1.4) {
        if (bay(X & 3, Y & 3) < (r - (R_FLOOR - 1.4)) / 1.4) return 0;
      }
      return groundPix(x, y, rc);
    }
    // sombra da borda do palco sobre as tábuas e friso mais claro
    let c;
    const rugR = R_RUG * CPT;
    if (rc < rugR) {
      const n = vnoise(x * 0.035, y * 0.035, 21);
      let idx = n > 0.64 ? 3 : n < 0.3 ? 1 : 2;
      const wv = ((X & 1) ^ (Y & 1));
      if (wv && bay(X & 3, Y & 3) < 0.5) idx -= 1;
      const fold = Math.abs(vnoise(x * 0.018 + y * 0.011, y * 0.016 - x * 0.007, 23) - 0.5);
      if (fold < 0.018) idx -= 1;
      else if (fold < 0.036 && bay(X & 3, Y & 3) < 0.4) idx += 1;
      idx += Math.round(clamp((-x - y) * 0.004, -0.5, 0.5));
      c = RUG[clamp(idx, 0, 5)];
    } else {
      c = stageTop(x, y);
      // o tapete projeta uma sombra curta sobre as tábuas
      if (rc < rugR + 5) c = mixPk(c, 0xff000000, 0.38 * (1 - (rc - rugR) / 5));
      if (rc > Rs - 3) c = mixPk(c, 0xff000000, 0.22);
      if (rc > Rs - 1.5) c = WOOD[4];
    }
    return c;
  }

  /* ----- bordado: tudo vai na base e, se for dourado, também na camada que brilha ----- */
  function stitchPut(st, x, y, ci) {
    const X = Math.floor(x + st.C), Y = Math.floor(y + st.C);
    if (X < 0 || Y < 0 || X >= st.GW || Y >= st.GW) return;
    st.base[Y * st.GW + X] = GOLD[ci];
    st.glowA[Y * st.GW + X] = GOLD[ci];
  }
  function putBase(st, x, y, c) {
    const X = Math.floor(x + st.C), Y = Math.floor(y + st.C);
    if (X < 0 || Y < 0 || X >= st.GW || Y >= st.GW) return;
    st.base[Y * st.GW + X] = c;
  }
  function getBase(st, x, y) {
    const X = Math.floor(x + st.C), Y = Math.floor(y + st.C);
    if (X < 0 || Y < 0 || X >= st.GW || Y >= st.GW) return 0;
    return st.base[Y * st.GW + X];
  }
  function sLine(st, x0, y0, x1, y1, ci, dash) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      if (dash && (Math.floor(i / dash) & 1)) continue;
      stitchPut(st, lerp(x0, x1, i / n), lerp(y0, y1, i / n), ci);
    }
  }
  function sRing(st, r, ci, dash, cx, cy, a0, a1) {
    cx = cx || 0; cy = cy || 0; a0 = a0 || 0; a1 = a1 == null ? TAU : a1;
    const n = Math.ceil(r * (a1 - a0));
    for (let i = 0; i < n; i++) {
      if (dash && (Math.floor(i / dash) & 1)) continue;
      const a = a0 + (a1 - a0) * i / n;
      stitchPut(st, cx + Math.cos(a) * r, cy + Math.sin(a) * r, ci);
    }
  }
  /** Estrelinha bordada: 1 célula, cruz de 3 ou brilho de 5. */
  function sStar(st, x, y, size, ci) {
    x = Math.round(x); y = Math.round(y);
    stitchPut(st, x, y, Math.min(5, ci + 1));
    if (size >= 1) { stitchPut(st, x - 1, y, ci); stitchPut(st, x + 1, y, ci); stitchPut(st, x, y - 1, ci); stitchPut(st, x, y + 1, ci); }
    if (size >= 2) { stitchPut(st, x - 2, y, ci - 1); stitchPut(st, x + 2, y, ci - 1); stitchPut(st, x, y - 2, ci - 1); stitchPut(st, x, y + 2, ci - 1); }
    if (size >= 3) { stitchPut(st, x - 3, y, 1); stitchPut(st, x + 3, y, 1); stitchPut(st, x, y - 3, 1); stitchPut(st, x, y + 3, 1); }
  }
  function inPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function paintRug(st) {
    const R = R_RUG * CPT;
    // franja e bordas
    for (let a = 0; a < 168; a++) {
      const th = a / 168 * TAU;
      for (let k = 0; k < 6; k++) {
        const r = R - 5 + k;
        const lit = a & 1;
        const x = Math.cos(th) * r, y = Math.sin(th) * r;
        if (k < 1) { putBase(st, x, y, RUG[0]); continue; }
        putBase(st, x, y, lit ? mixPk(GOLD[1], GOLD[0], k * 0.1) : mixPk(RUG[1], 0xff000000, 0.4));
      }
    }
    sRing(st, R - 6.5, 2, 0);
    sRing(st, R - 9.5, 3, 3);
    sRing(st, R - 12.5, 2, 0);
    // faixa de losangos entre as linhas
    for (let i = 0; i < 64; i++) {
      const th = i / 64 * TAU, r = R - 11;
      const cx = Math.cos(th) * r, cy = Math.sin(th) * r;
      stitchPut(st, cx, cy, 4);
      stitchPut(st, cx + Math.cos(th), cy + Math.sin(th), 2);
      stitchPut(st, cx - Math.cos(th), cy - Math.sin(th), 2);
    }
    // anel de constelações
    sRing(st, 7.35 * CPT, 2, 4);
    sRing(st, 3.55 * CPT, 2, 0);
    sRing(st, 3.7 * CPT, 3, 3);
    // medalhão: estrela de oito pontas
    const R1 = 2.55 * CPT, R2 = 1.35 * CPT;
    const pts = [];
    for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * TAU / 16, r = i & 1 ? R2 : R1; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let y = -R1; y <= R1; y++) {
      for (let x = -R1; x <= R1; x++) {
        if (!inPoly(x, y, pts)) continue;
        const d = Math.hypot(x, y) / R1;
        putBase(st, x, y, RUG[d < 0.55 ? 4 : 3]);
      }
    }
    for (let i = 0; i < 16; i++) { const p = pts[i], q = pts[(i + 1) % 16]; sLine(st, p[0], p[1], q[0], q[1], 3, 0); }
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * TAU / 8;
      sLine(st, Math.cos(a) * 1.7 * CPT, Math.sin(a) * 1.7 * CPT, Math.cos(a) * 2.35 * CPT, Math.sin(a) * 2.35 * CPT, 2, 2);
      sStar(st, Math.cos(a + TAU / 16) * 3.3 * CPT, Math.sin(a + TAU / 16) * 3.3 * CPT, 1, 3);
    }
    sRing(st, 3.05 * CPT, 2, 0);
    sRing(st, 2.8 * CPT, 1, 2);
    sRing(st, 1.22 * CPT, 3, 0);
    // constelações
    const rr = rng(9137);
    const cons = [];
    for (let c = 0; c < 9; c++) {
      let best = null;
      for (let tries = 0; tries < 14 && !best; tries++) {
        const th = rr() * TAU, r = (4.4 + rr() * 2.0) * CPT;
        const p = [Math.cos(th) * r, Math.sin(th) * r];
        if (cons.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 4.4 * CPT)) best = p;
      }
      if (!best) continue;
      cons.push(best);
      let px = best[0], py = best[1], ang = rr() * TAU;
      const n = 4 + Math.floor(rr() * 3);
      for (let i = 0; i < n; i++) {
        const step = (1.0 + rr() * 0.9) * CPT * 0.62;
        ang += (rr() - 0.5) * 1.7;
        const qx = px + Math.cos(ang) * step, qy = py + Math.sin(ang) * step;
        if (Math.hypot(qx, qy) > 6.9 * CPT || Math.hypot(qx, qy) < 3.95 * CPT) { ang += Math.PI; continue; }
        if (i > 0) sLine(st, px, py, qx, qy, 1, 2);
        sStar(st, px, py, i === 0 ? 3 : (i & 1 ? 2 : 1), 3);
        px = qx; py = qy;
      }
      sStar(st, px, py, 2, 3);
    }
    // cometa bordado: cabeça com estrela e três fios que se abrem
    const a0 = -2.05, hr = 5.55 * CPT;
    const hx = Math.cos(a0) * hr, hy = Math.sin(a0) * hr;
    sRing(st, 0.42 * CPT, 3, 0, hx, hy);
    sRing(st, 0.3 * CPT, 2, 2, hx, hy);
    sStar(st, hx, hy, 3, 4);
    for (let w = -1; w <= 1; w++) {
      const pts2 = [];
      for (let k = 0; k <= 70; k++) {
        const u = k / 70, a = a0 + 0.36 * u * 3.1, r = (5.55 + 0.5 * u) * CPT;
        const off = w * (1 - u * 0.85) * 0.34 * CPT;
        pts2.push([Math.cos(a) * (r + off), Math.sin(a) * (r + off)]);
      }
      for (let k = 0; k < pts2.length - 1; k++) {
        if (w === 0 && (k & 3) === 3) continue;
        if (w !== 0 && (k & 1)) continue;
        stitchPut(st, pts2[k][0], pts2[k][1], w === 0 ? 4 : 2);
      }
    }
    // estrelinhas soltas
    for (let i = 0; i < 110; i++) {
      const th = rr() * TAU, r = (3.85 + rr() * 3.4) * CPT;
      const x = Math.cos(th) * r, y = Math.sin(th) * r;
      if (getBase(st, x, y) === 0) continue;
      const c = getBase(st, x, y);
      if (c === GOLD[1] || c === GOLD[2] || c === GOLD[3] || c === GOLD[4]) continue;
      stitchPut(st, x, y, rr() < 0.7 ? 2 : 4);
    }
  }

  /** Almofada dourada redonda no centro do palco, com botão, pregas, debrum e borlas. */
  function paintCushion(st) {
    const GW = st.GW, C = st.C;
    const rx = 20, ry = 15, top = -3, sideH = 5;
    for (let y = -26; y <= 28; y++) {
      for (let x = -32; x <= 32; x++) {
        const i = Math.floor(y + C) * GW + Math.floor(x + C);
        const ex = x / (rx + 5), ey = (y - top - 4) / (ry + 5), ds = ex * ex + ey * ey;
        if (ds < 1) st.base[i] = mixPk(st.base[i], 0xff000000, 0.6 * (1 - ds));
      }
    }
    for (let y = -26; y <= 28; y++) {
      for (let x = -32; x <= 32; x++) {
        const i = Math.floor(y + C) * GW + Math.floor(x + C);
        const dx = x / rx, dy = (y - top) / ry, d = dx * dx + dy * dy;
        const dy2 = (y - top - sideH) / ry, d2 = dx * dx + dy2 * dy2;
        let c = 0;
        if (d <= 1) {
          let v = 0.55 - dx * 0.3 - dy * 0.42 + 0.35 * (1 - d);
          const ang = Math.atan2(dy * ry, dx * rx);
          const cr = frac(ang * 8 / TAU + 0.5);
          if (d > 0.05 && cr < 0.07) v -= 0.3;
          else if (d > 0.05 && cr > 0.9) v += 0.12;
          if (d > 0.8 && d <= 0.92) v += 0.22;
          let idx = clamp(Math.round(v * 5), 0, 5);
          if (d > 0.94) idx = 0;
          if (d < 0.018) idx = 0;
          else if (d < 0.05) idx = 4;
          c = GOLD[idx];
        } else if (d2 <= 1 && y > top) {
          const pleat = (Math.floor(x / 3) & 1) ? 1 : 2;
          let idx = Math.max(0, pleat - (y - top > ry * 0.9 + sideH - 1.5 ? 1 : 0));
          if (d2 > 0.9) idx = 0;
          c = GOLD[idx];
        }
        if (c) st.base[i] = c;
      }
    }
    // borlas nas pontas
    for (const sx of [-1, 1]) {
      const bx = sx * (rx + 1.5), by = top + 3;
      for (let k = 0; k < 6; k++) putBase(st, bx, by + k, GOLD[k < 1 ? 3 : 2]);
      putBase(st, bx - 1, by + 6, GOLD[1]); putBase(st, bx, by + 6, GOLD[2]); putBase(st, bx + 1, by + 6, GOLD[1]);
      putBase(st, bx, by + 7, GOLD[0]);
    }
    // postes: bases de pedra no chão ao redor do palco
    const bases = [];
    for (let k = 0; k < NPOST; k++) { const a = postAng(k); bases.push([Math.cos(a) * R_POST * CPT, Math.sin(a) * R_POST * CPT]); }
    for (let k = 0; k < NOUTER; k++) { const a = outAng(k); bases.push([Math.cos(a) * R_OUT * CPT, Math.sin(a) * R_OUT * CPT]); }
    for (const [bx, by] of bases) {
      if (Math.hypot(bx, by) > (R_FLOOR - 1.2) * CPT) continue;
      for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) {
        const d = (x * x) / 16 + (y * y) / 9;
        if (d > 1) continue;
        putBase(st, bx + x, by + y, d > 0.7 ? WOOD[0] : (y < 0 ? WOOD[4] : WOOD[3]));
      }
    }
  }

  const postAng = k => k * TAU / NPOST + TAU / 24;
  const NOUTER = 13;
  const outAng = k => {
    // 16 lugares; os três mais ao sul ficam livres (entrada do caminho)
    const j = k < 3 ? k : k + 3;
    return j * TAU / 16;
  };

  function floorSteps() {
    if (FLOOR) return [];
    const GW = Math.ceil(R_FLOOR * CPT) * 2 + 8, C = GW / 2;
    const st = floorSt = { GW, C, base: new Uint32Array(GW * GW), glowA: new Uint32Array(GW * GW) };
    const NS = 5, steps = [];
    for (let s = 0; s < NS; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GW * s / NS), Y1 = Math.floor(GW * (s + 1) / NS);
        for (let Y = Y0; Y < Y1; Y++) for (let X = 0; X < GW; X++) {
          const x = X - C + 0.5, y = Y - C + 0.5;
          st.base[Y * GW + X] = floorPix(x, y, X, Y);
        }
      });
    }
    steps.push(() => paintRug(st));
    steps.push(() => paintCushion(st));
    steps.push(() => {
      FLOOR = { GW, C, base: toCanvas(st.base, GW, GW), stitch: toCanvas(st.glowA, GW, GW) };
      floorSt = null;
    });
    return steps;
  }
  function floorOf() {
    if (!FLOOR) for (const f of floorSteps()) f();
    return FLOOR;
  }
  const blit = (ctx, c, F, ax, ay) => ctx.drawImage(c, Math.round((ax - F.C * PX) / PX) * PX, Math.round((ay - F.C * PX) / PX) * PX, c.width * PX, c.height * PX);
  function drawFloorBase(ctx, ax, ay) {
    const F = floorOf();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blit(ctx, F.base, F, ax, ay);
    ctx.restore();
  }
  /** Bordado dourado que acende. k = intensidade; r0..r1 (tiles) restringe a uma coroa (onda de luz). */
  function drawStitchGlow(ctx, ax, ay, ts, k, r0, r1) {
    if (k <= 0.01) return;
    const F = floorOf();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (r1 != null) {
      ctx.beginPath();
      ctx.arc(ax, ay, r1 * ts, 0, TAU);
      if (r0 > 0.01) ctx.arc(ax, ay, r0 * ts, 0, TAU, true);
      ctx.clip('evenodd');
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(k, 0, 1);
    blit(ctx, F.stitch, F, ax, ay);
    ctx.restore();
  }

  /* ================= fundo: árvores, barracas, chão (o céu é dinâmico) ================= */
  let BG = null;
  const BG_WT = 52, BG_HT = 38, BG_TOP = -18;

  function treeTop(tx) { return -16.3 + 1.7 * vnoise(tx * 0.5, 1, 41) + 0.8 * vnoise(tx * 1.9, 2, 42); }

  function bgPix(x, y, X, Y) {
    const tx = x / CPT, ty = y / CPT, rt = Math.hypot(tx, ty);
    if (rt < R_FLOOR - 1.3) return 0;
    const tt = treeTop(tx);
    if (ty < tt) return 0;
    const ang = Math.atan2(ty, tx);
    const baseY = -12.6 + 0.5 * vnoise(tx * 0.6, 3, 43);
    const edge = 16.4 + 2.2 * vnoise(ang * 3.1 + 4, 5, 44);
    const north = ty < -11.5;
    if (!(rt > edge || (north && ty < baseY))) return groundPix(x, y, rt * CPT);
    const cn = vnoise(tx * 1.15, ty * 1.5, 51) * 0.55 + vnoise(tx * 3.4, ty * 4.2, 52) * 0.45;
    let idx = clamp(Math.floor(cn * 5.2 - 0.5), 0, 4);
    const topLit = clamp(1 - (ty - tt) / 0.9, 0, 1);
    if (topLit > 0 && bay(X & 3, Y & 3) < topLit * 0.55) idx = Math.min(5, idx + 2);
    let c = CAN[idx];
    c = mixPk(c, NIGHT, clamp((rt - 13.5) / 11, 0, 0.7));
    if (hash(X, Y, 53) > 0.9975 && ty > tt + 0.5) c = hexPk('#ffd88a');
    return c;
  }

  /** Barraca fechada: paredes listradas, abas amarradas, telhado de duas águas, valência e bandeirola. */
  function paintTent(st, cx, by, w, hw, hr, pal, seed) {
    const P = pal.map(hexPk);
    const GW = st.GW;
    const put = (x, y, c) => {
      const X = Math.floor(x + st.CX), Y = Math.floor(y + st.CY);
      if (X < 0 || Y < 0 || X >= GW || Y >= st.GH) return;
      st.base[Y * GW + X] = c;
    };
    const get = (x, y) => {
      const X = Math.floor(x + st.CX), Y = Math.floor(y + st.CY);
      if (X < 0 || Y < 0 || X >= GW || Y >= st.GH) return 0;
      return st.base[Y * GW + X];
    };
    const x0 = Math.round(cx - w / 2);
    const shade = (c, k) => mixPk(c, 0xff000000, k);
    // sombra no chão
    for (let y = by - 2; y <= by + 5; y++) for (let x = x0 - 5; x < x0 + w + 8; x++) {
      const ex = (x - cx - 3) / (w / 2 + 7), ey = (y - by - 1.5) / 5;
      if (ex * ex + ey * ey < 1) { const c = get(x, y); if (c) put(x, y, shade(c, 0.5)); }
    }
    // paredes
    for (let y = by - hw; y < by; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const u = (x - x0) / w;
        let c = P[Math.floor((x - x0) / 6) & 1];
        if (hash(x, y, seed) > 0.93) c = shade(c, 0.12);
        c = shade(c, 0.1 + u * 0.28 + (y - (by - hw)) / hw * 0.1);
        if (x === x0 || x === x0 + w - 1) c = shade(P[0], 0.55);
        put(x, y, c);
      }
    }
    // aba da entrada, fechada e amarrada
    const dw = Math.round(w * 0.36), dx0 = Math.round(cx - dw / 2);
    for (let y = by - hw + 4; y < by; y++) {
      for (let x = dx0; x < dx0 + dw; x++) {
        const u = (x - dx0) / dw;
        let c = P[2];
        if (((x - dx0) % 4) === 0) c = shade(c, 0.22);
        c = shade(c, 0.28 + u * 0.1 + (y - (by - hw)) / hw * 0.12);
        if (x === Math.round(cx) || x === Math.round(cx) - 1) c = shade(P[2], 0.6);
        put(x, y, c);
      }
    }
    for (const ry of [by - hw + 7, by - Math.round(hw / 2) + 2, by - 5]) {
      for (let k = -2; k <= 2; k++) put(Math.round(cx) + k, ry, hexPk('#c9a24a'));
      put(Math.round(cx), ry + 1, hexPk('#e8c868')); put(Math.round(cx), ry + 2, hexPk('#8a6a28'));
    }
    // valência (franja recortada)
    for (let x = x0 - 2; x < x0 + w + 2; x++) {
      const k = Math.floor((x - x0 + 2) / 5), f = (x - x0 + 2) - k * 5;
      const sc = f === 0 || f === 4 ? 2 : f === 1 || f === 3 ? 3 : 4;
      for (let y = by - hw - 1; y < by - hw - 1 + sc; y++) put(x, y, shade(P[k & 1], 0.1 + (x - x0) / w * 0.25));
    }
    // telhado
    const hx = w / 2 + 4;
    for (let y = by - hw - hr - 1; y < by - hw - 1; y++) {
      const v = (y - (by - hw - hr - 1)) / hr, half = hx * v;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        const u = (x - cx) / Math.max(1, half);
        let c = P[(Math.floor((x - x0) / 6) & 1)];
        c = shade(c, 0.12 + (u > 0 ? 0.3 * u : 0) + (1 - v) * 0.05);
        if (Math.abs(x - cx) > half - 1.2) c = mixPk(P[0], hexPk('#9ec4f0'), v < 0.95 ? 0.35 : 0.1);     // luar na beirada
        put(x, y, c);
      }
    }
    // mastro e bandeirola
    for (let y = by - hw - hr - 7; y < by - hw - hr; y++) put(Math.round(cx), y, hexPk('#6a5642'));
    for (let k = 0; k < 5; k++) for (let y = 0; y < 4 - (k >> 1); y++) put(Math.round(cx) + 1 + k, by - hw - hr - 7 + y, P[1]);
  }

  function bgSteps() {
    if (BG) return [];
    const GW = BG_WT * CPT, GH = BG_HT * CPT, CX = GW / 2, CY = -BG_TOP * CPT;
    const st = { GW, GH, CX, CY, base: new Uint32Array(GW * GH) };
    const NSTEP = 8, steps = [];
    for (let s = 0; s < NSTEP; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GH * s / NSTEP), Y1 = Math.floor(GH * (s + 1) / NSTEP);
        for (let Y = Y0; Y < Y1; Y++) for (let X = 0; X < GW; X++) st.base[Y * GW + X] = bgPix(X - CX + 0.5, Y - CY + 0.5, X, Y);
      });
    }
    steps.push(() => {
      const defs = [
        // [ângulo (graus, 0 = leste, -90 = norte), raio, largura, parede, telhado, paleta]
        [-152, 14.4, 58, 25, 22, ['#1c3a78', '#e0b44a', '#efe2c0']],
        [-124, 14.6, 62, 27, 24, ['#a0384a', '#efd6b0', '#f2e6cc']],
        [-90, 14.6, 66, 28, 25, ['#2d6a7c', '#e8eadc', '#ede4cc']],
        [-56, 14.6, 62, 27, 24, ['#5a3a92', '#e6c456', '#efe2c0']],
        [-28, 14.4, 58, 25, 22, ['#a0384a', '#efd6b0', '#f2e6cc']],
        [0, 14.6, 56, 24, 20, ['#1c3a78', '#e0b44a', '#efe2c0']],
        [180, 14.6, 56, 24, 20, ['#2d6a7c', '#e8eadc', '#ede4cc']],
        [28, 14.2, 52, 22, 18, ['#5a3a92', '#e6c456', '#efe2c0']],
        [152, 14.2, 52, 22, 18, ['#a0384a', '#efd6b0', '#f2e6cc']]
      ];
      // do fundo para a frente
      defs.map((d, i) => ({ d, i, y: Math.sin(d[0] * Math.PI / 180) * d[1] })).sort((a, b) => a.y - b.y).forEach(o => {
        const d = o.d, a = d[0] * Math.PI / 180;
        paintTent(st, Math.cos(a) * d[1] * CPT, Math.round(Math.sin(a) * d[1] * CPT), d[2], d[3], d[4], d[5], 60 + o.i);
      });
    });
    steps.push(() => {
      BG = { base: toCanvas(st.base, GW, GH), GW, GH, cx: CX * PX, cy: CY * PX, at: performance.now() };
    });
    return steps;
  }
  const bgReady = () => !!BG;

  /* ================= plano (posições fixas das partes animadas) ================= */
  let PLAN = null;
  const PAPER = ['#f4ead0', '#fff3c4', '#cfe6ff', '#ffd6e6', '#e4f2d0'];
  function makePlan() {
    if (PLAN) return PLAN;
    const rr = rng(5531);
    const P = { posts: [[], []], lanterns: [], flags: [], notes: [], stars: [], dust: [], fairy: [] };
    for (let k = 0; k < NOUTER; k++) { const a = outAng(k); P.posts[0].push({ x: Math.cos(a) * R_OUT, y: Math.sin(a) * R_OUT, h: OUT_H, a }); }
    for (let k = 0; k < NPOST; k++) { const a = postAng(k); P.posts[1].push({ x: Math.cos(a) * R_POST, y: Math.sin(a) * R_POST, h: POST_H, a }); }
    // lanternas: 12 no anel externo e 24 no interno (duas por vão)
    let kind = 0;
    for (let s = 0; s < NOUTER - 1; s++) {
      if (s === OUT_GAP) continue;
      const a = (P.posts[0][s].a + P.posts[0][s + 1].a) / 2;
      P.lanterns.push({ grp: 0, span: s, u: 0.5, kind: (kind++ + Math.floor(rr() * 2)) % 4, hang: 9 + rr() * 5, ph: rr() * 6, ang: a, sc: 0.8 });
    }
    for (let s = 0; s < NPOST; s++) {
      const a0 = P.posts[1][s].a, a = a0 + TAU / NPOST / 2;
      for (const u of [0.34, 0.68]) P.lanterns.push({ grp: 1, span: s, u, kind: (kind++ + Math.floor(rr() * 2)) % 4, hang: 11 + rr() * 5, ph: rr() * 6, ang: a, sc: 1 });
    }
    // bandeirolas
    for (let s = 0; s < NOUTER - 1; s++) for (let j = 0; j < 6; j++) if (s !== OUT_GAP) P.flags.push({ grp: 0, span: s, u: (j + 0.5) / 6, col: Math.floor(rr() * 6), ph: rr() * 6, dir: rr() < 0.5 ? -1 : 1 });
    for (let s = 0; s < NPOST; s++) for (let j = 0; j < 9; j++) P.flags.push({ grp: 1, span: s, u: (j + 0.5) / 9, col: Math.floor(rr() * 6), ph: rr() * 6, dir: rr() < 0.5 ? -1 : 1 });
    // bilhetes de desejo: três por vão do anel interno + doze no friso do palco
    let id = 0;
    for (let s = 0; s < NPOST; s++) for (const u of [0.15, 0.5, 0.85]) P.notes.push({ id: id++, src: 's', span: s, u: u + (rr() - 0.5) * 0.04, col: Math.floor(rr() * PAPER.length), ph: rr() * 6, len: 9 + rr() * 6 });
    for (let k = 0; k < 12; k++) P.notes.push({ id: id++, src: 'r', ang: (k + 0.5) / 12 * TAU + (rr() - 0.5) * 0.12, col: Math.floor(rr() * PAPER.length), ph: rr() * 6, len: 0 });
    // órbita e grupo de soltura (grupos espalhados pelo palco)
    const order = P.notes.map((_, i) => i).sort((a, b) => hash(a, 1, 77) - hash(b, 1, 77));
    order.forEach((ni, rank) => {
      const n = P.notes[ni];
      n.grp = rank % 6;
      n.orbR = 2.7 + rr() * 1.9;
      n.th0 = rr() * TAU;
      n.w = 0.62 + rr() * 0.34;
      n.zOff = -6 + rr() * 52;
      n.icon = (rank * 3 + Math.floor(rr() * 5)) % 5;
      n.delay = rr() * 0.28;
    });
    for (let i = 0; i < 150; i++) P.stars.push({ x: (rr() - 0.5) * 56, y: -17.6 - rr() * 17, s: rr() < 0.08 ? 2 : 1, ph: rr() * 6, tw: 0.5 + rr() * 1.6 });
    for (let i = 0; i < 260; i++) P.dust.push({ u: rr(), v: rr() * 2 - 1, ph: rr() * 6 });
    for (let i = 0; i < 46; i++) {
      const tx = (rr() - 0.5) * 44;
      P.fairy.push({ x: tx, y: treeTop(tx) + 0.9 + rr() * 2.6, ph: rr() * 6 });
    }
    PLAN = P;
    return P;
  }

  /* ================= céu (dinâmico) ================= */
  function drawSky(ctx, ax, ay, ts, o) {
    const cam = G.Camera;
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#04060d';
    ctx.fillRect(x0, y0, w, h);
    const gy0 = ay - 34 * ts, gy1 = ay - 13 * ts;
    const g = ctx.createLinearGradient(0, gy0, 0, gy1);
    const hz = o.band || 0;
    g.addColorStop(0, '#03050c');
    g.addColorStop(0.5, '#060d24');
    g.addColorStop(0.82, '#0e1c44');
    g.addColorStop(1, hz > 0.3 ? '#223c72' : '#1a3060');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, Math.max(0, gy1 + 3 * ts - y0));
    const P = makePlan(), now = o.now;
    // estrelas
    const b = new Batch();
    for (const s of P.stars) {
      const px = ax + s.x * ts, py = ay + s.y * ts;
      if (py < y0 - 4 || py > y0 + h) continue;
      const tw = 0.55 + 0.45 * Math.sin(now * s.tw + s.ph);
      b.add(s.s > 1 ? '#fff6dc' : '#c8d8ff', tw * (s.s > 1 ? 0.95 : 0.7), px, py, s.s);
      if (s.s > 1) { b.add('#c8d8ff', tw * 0.4, px - PX, py, 1); b.add('#c8d8ff', tw * 0.4, px + PX * 2, py, 1); b.add('#c8d8ff', tw * 0.4, px, py - PX, 1, 1); b.add('#c8d8ff', tw * 0.4, px, py + PX * 2, 1, 1); }
    }
    b.flush(ctx);
    // lua fina
    {
      const mx = ax - 10.5 * ts, my = ay - 20.6 * ts, R = 8;
      for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) {
        const d = Math.hypot(xx, yy), d2 = Math.hypot(xx - 3.2, yy + 1.4);
        if (d <= R && d2 > R - 0.5) {
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = d > R - 1.4 ? '#fff4cf' : '#f3e2a8';
          ctx.fillRect(mx + xx * PX, my + yy * PX, PX, PX);
        }
      }
      ctx.globalAlpha = 1;
      glow(ctx, mx, my, 70, 70, 0.28, 'rgba(255,240,190,0.7)', 'rgba(200,190,140,0.16)');
    }
    // faixa de luz azulada do cometa: tênue no começo, mais forte depois
    const band = o.band || 0;
    {
      const cx = ax + 1.5 * ts, cy = ay - 18.6 * ts;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      ctx.rotate(-0.2);
      const bw = 70 * ts, bh = 3.8 * ts;
      const gg = ctx.createLinearGradient(0, -bh, 0, bh);
      const a = 0.2 + 0.8 * band;
      gg.addColorStop(0, 'rgba(70,120,255,0)');
      gg.addColorStop(0.32, `rgba(90,150,255,${(a * 0.45).toFixed(3)})`);
      gg.addColorStop(0.5, `rgba(190,225,255,${(a * 0.9).toFixed(3)})`);
      gg.addColorStop(0.68, `rgba(90,150,255,${(a * 0.45).toFixed(3)})`);
      gg.addColorStop(1, 'rgba(70,120,255,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(-bw / 2, -bh, bw, bh * 2);
      ctx.restore();
      // poeira de estrelas dentro da faixa
      const db = new Batch(), ca = Math.cos(-0.2), sa = Math.sin(-0.2);
      for (const d of P.dust) {
        const lx = (d.u - 0.5) * 66 * ts, ly = d.v * 1.9 * ts * (0.5 + 0.5 * Math.abs(d.v));
        const px = cx + lx * ca - ly * sa, py = cy + lx * sa + ly * ca;
        if (py < y0 - 4 || py > y0 + h) continue;
        const tw = 0.5 + 0.5 * Math.sin(now * 1.7 + d.ph);
        db.add(Math.abs(d.v) < 0.35 ? '#f2fbff' : '#a8d0ff', (0.16 + 0.7 * band) * tw * (1 - Math.abs(d.v) * 0.5), px, py, 1);
      }
      ctx.globalCompositeOperation = 'lighter';
      db.flush(ctx);
    }
    ctx.restore();
  }

  /** Céu, árvores, barracas e luzinhas entre as árvores. */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    const cam = G.Camera;
    drawSky(ctx, ax, ay, ts, o);
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    if (BG) {
      const bx = Math.round((ax - BG.cx) / PX) * PX, by = Math.round((ay - BG.cy) / PX) * PX;
      const sx = clamp(Math.floor((x0 - bx) / PX), 0, BG.GW), sy = clamp(Math.floor((y0 - by) / PX), 0, BG.GH);
      const ex = clamp(Math.ceil((x0 + w - bx) / PX), 0, BG.GW), ey = clamp(Math.ceil((y0 + h - by) / PX), 0, BG.GH);
      if (ex > sx && ey > sy) {
        ctx.globalAlpha = clamp((performance.now() - BG.at) / 700, 0, 1);
        ctx.drawImage(BG.base, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        ctx.globalAlpha = 1;
      }
      // luzinhas entre as árvores
      const P = makePlan(), fb = new Batch(), now = o.now;
      for (const f of P.fairy) {
        const px = ax + f.x * ts, py = ay + f.y * ts;
        if (!cam.sees(px, py, 40)) continue;
        const tw = 0.5 + 0.5 * Math.sin(now * (1.3 + (f.ph % 1)) + f.ph * 7);
        fb.add('#ffd88a', (0.25 + 0.6 * tw) * (o.fairy == null ? 1 : o.fairy), px, py, 1);
      }
      ctx.globalCompositeOperation = 'lighter';
      fb.flush(ctx);
    }
    ctx.restore();
  }

  /* ================= lanternas ================= */
  const LPAL = [
    // 0 quente (festival)
    ['#2a1618', '#7a1f1a', '#c2452a', '#f08a3a', '#ffc86a', '#fff2b8'],
    // 1 azul com estrela
    ['#101a3c', '#1f3a82', '#3f78d8', '#8cc4ff', '#d4ecff', '#ffffff'],
    // 2 dourada
    ['#2a1e0a', '#7a5614', '#c8962a', '#f0c85a', '#ffe9a0', '#fffbe0'],
    // 3 branca
    ['#1a2036', '#58648a', '#a8b4d8', '#dde6ff', '#f4f8ff', '#ffffff']
  ].map(p => p.map(hexPk));
  const LGLOW = [
    ['rgba(255,214,140,0.95)', 'rgba(255,150,70,0.3)'],
    ['rgba(190,225,255,0.95)', 'rgba(80,140,255,0.3)'],
    ['rgba(255,236,160,0.95)', 'rgba(255,190,60,0.3)'],
    ['rgba(245,248,255,0.95)', 'rgba(160,180,255,0.3)']
  ];
  const lanternCache = new Map();
  const LW = 13, LH = 17;
  /** kind 0 redonda, 1 lua, 2 estrela, 3 cometa; mode 0..3 = paleta; lit 0/1 */
  function lanternSprite(kind, mode, lit) {
    const key = kind + '|' + mode + '|' + lit;
    let c = lanternCache.get(key);
    if (c) return c;
    const arr = new Uint32Array(LW * LH);
    const pal = LPAL[mode];
    const cx = 6, cy = 8.4;
    const star = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, r = i & 1 ? 2.8 : 6.4; star.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    const unlitPal = ['#0d0e1e', '#171a30', '#222640', '#2e3452', '#3c4468', '#505a82'].map(hexPk);
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        let inside = false, rx = 0, ry = 0;
        if (kind === 2) inside = inPoly(x + 0.5, y + 0.5, star);
        else {
          rx = (x + 0.5 - cx) / 5.4; ry = (y + 0.5 - cy) / 6.4;
          inside = rx * rx + ry * ry <= 1;
        }
        if (!inside) continue;
        const dx = (x + 0.5 - cx) / 6, dy = (y + 0.5 - cy) / 6.5;
        const d = Math.hypot(dx, dy);
        let ci;
        if (lit) ci = clamp(Math.round(5 - d * 3.2 - (kind === 2 ? 0 : 0) + (Math.abs(x - cx) < 0.6 ? 0.4 : 0)), 1, 5);
        else ci = clamp(Math.round(1.9 - d * 1.3 - dx * 0.8 - dy * 0.4 + (x === 6 ? 0.2 : 0)), 0, 3);
        // nervuras verticais
        const rib = (kind !== 2) && (Math.abs(x + 0.5 - cx) > 3.4 || Math.abs(x + 0.5 - cx) < 0.55 || (x + 0.5 - cx) * (x + 0.5 - cx) > 4 && Math.abs(Math.abs(x + 0.5 - cx) - 2.4) < 0.5);
        if (rib && Math.abs(Math.abs(x + 0.5 - cx) - 2.4) < 0.5) ci = Math.max(lit ? 2 : 0, ci - 1);
        let col = lit ? pal[ci] : unlitPal[ci];
        // contorno
        const edge = kind === 2 ? !inPoly(x + 0.5 - 1, y + 0.5, star) || !inPoly(x + 1.5, y + 0.5, star) || !inPoly(x + 0.5, y - 0.5, star) || !inPoly(x + 0.5, y + 1.5, star) : (rx * rx + ry * ry > 0.7);
        if (edge && !lit) col = unlitPal[Math.max(0, ci - 1)];
        arr[y * LW + x] = col;
      }
    }
    // recorte da lua (acesa) ou rabo do cometa
    if (kind === 1) {
      for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
        const d = Math.hypot(x + 0.5 - 8.2, y + 0.5 - 6.6);
        if (arr[y * LW + x] && d < 3.3) arr[y * LW + x] = lit ? pal[1] : hexPk('#0a0b18');
      }
    }
    if (kind === 3) {
      for (let k = 0; k < 4; k++) { arr[(11 + k) * LW + 5 + (k > 1 ? 1 : 0)] = lit ? pal[4 - (k >> 1)] : unlitPal[3]; }
    }
    // estrela no interior (lanternas "do cometa"): só acesas e não-quentes
    if (lit && mode > 0 && kind !== 2) {
      const sp = [[6, 6], [5, 7], [6, 7], [7, 7], [6, 8], [4, 7], [8, 7], [6, 5], [6, 9]];
      for (const [sx, sy] of sp) arr[sy * LW + sx] = pal[5];
    }
    // tampa, argola e borla
    for (let x = 3; x <= 9; x++) { arr[0 * LW + x] = hexPk('#2a1c14'); arr[1 * LW + x] = hexPk(x === 3 || x === 9 ? '#1a100c' : '#4a3424'); }
    arr[0 * LW + 6] = hexPk('#c9a24a');
    for (let x = 3; x <= 9; x++) arr[14 * LW + x] = hexPk('#2a1c14');
    for (const x of [4, 6, 8]) { arr[15 * LW + x] = hexPk('#c9a24a'); arr[16 * LW + x] = hexPk('#8a6a28'); }
    c = toCanvas(arr, LW, LH);
    lanternCache.set(key, c);
    return c;
  }
  /** (x, y) = ponto de pendura (topo). sway em px. */
  function drawLantern(ctx, x, y, L) {
    const sc = L.sc || 1;
    const w = LW * PX * sc, h = LH * PX * sc;
    const px = Math.round((x - w / 2) / PX) * PX, py = Math.round(y / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.drawImage(lanternSprite(L.kind, L.mode, 0), px, py, w, h);
    if (L.lit > 0.01) {
      ctx.globalAlpha = clamp(L.lit, 0, 1);
      ctx.drawImage(lanternSprite(L.kind, L.mode, 1), px, py, w, h);
    }
    ctx.restore();
    if (L.lit > 0.02) {
      const gl = LGLOW[L.mode];
      glow(ctx, x, py + h * 0.5, 34 * sc, 34 * sc, L.lit * 0.85 * (0.92 + 0.08 * Math.sin(L.flick || 0)), gl[0], gl[1]);
    }
  }

  /* ================= postes, fios, bandeirolas ================= */
  const SAG = [14, 19];
  /** Ponto do fio (px de mundo) no vão `span` do anel `grp`, em u (0..1). */
  function stringPt(grp, span, u, ax, ay, ts, now, wind) {
    const P = makePlan().posts[grp];
    const a = P[span], b = P[(span + 1) % P.length];
    const hx0 = ax + a.x * ts, hy0 = ay + a.y * ts - a.h * ts;
    const hx1 = ax + b.x * ts, hy1 = ay + b.y * ts - b.h * ts;
    const sag = SAG[grp] * (1 + 0.04 * Math.sin(now * 0.8 + span));
    return {
      x: lerp(hx0, hx1, u) + Math.sin(now * 0.9 + span * 1.7) * 0.5 * (wind || 0) * Math.sin(u * Math.PI),
      y: lerp(hy0, hy1, u) + sag * 4 * u * (1 - u)
    };
  }
  /** Posição da lanterna `l` do plano: ponto de pendura no fio e projeção no chão. */
  function lanternAt(l, ax, ay, ts, now, wind) {
    const q = stringPt(l.grp, l.span, l.u, ax, ay, ts, now, wind);
    const Pa = makePlan().posts[l.grp], a = Pa[l.span], b = Pa[(l.span + 1) % Pa.length];
    return { x: q.x + Math.sin(now * 1.3 + l.ph) * 1.5 * (wind || 0), y: q.y, gx: ax + lerp(a.x, b.x, l.u) * ts, gy: ay + lerp(a.y, b.y, l.u) * ts };
  }
  /**
   * Postes, fios e bandeirolas. o = { amb (luz do ambiente 0..1), wind (0..1), windMode: 'calm'|'mixed', now }.
   * Em 'mixed' cada bandeirola balança para um lado (o vento volta de várias direções).
   */
  function drawRig(ctx, ax, ay, ts, o) {
    const P = makePlan(), now = o.now, amb = o.amb;
    const dark = 1 - amb;
    const bat = new Batch();
    const cam = G.Camera;
    // postes
    for (let g = 0; g < 2; g++) {
      for (const p of P.posts[g]) {
        const bx = ax + p.x * ts, by = ay + p.y * ts, hh = p.h * ts;
        if (!cam.sees(bx, by - hh * 0.5, 80)) continue;
        for (let yy = 0; yy < hh; yy += PX) {
          bat.add(shadeHex('#4a362e', dark * 0.8), 1, bx - PX, by - yy, 1);
          bat.add(shadeHex('#6a5040', dark * 0.8), 1, bx, by - yy, 1);
          bat.add(shadeHex('#2a1c1a', dark * 0.7), 1, bx + PX, by - yy, 1);
        }
        bat.add(shadeHex('#e8c868', dark * 0.7), 1, bx - PX, by - hh - PX * 2, 3, 2);
        bat.add(shadeHex('#fff0b0', dark * 0.6), 1, bx - PX, by - hh - PX * 2, 1, 1);
      }
    }
    // fios
    const nSpan = [P.posts[0].length - 1, P.posts[1].length];
    for (let g = 0; g < 2; g++) {
      for (let s = 0; s < nSpan[g]; s++) {
        if (g === 0 && s === OUT_GAP) continue;
        const a = stringPt(g, s, 0.5, ax, ay, ts, now, o.wind);
        if (!cam.sees(a.x, a.y, 340)) continue;
        const n = g ? 34 : 24;
        for (let k = 0; k <= n; k++) {
          const q = stringPt(g, s, k / n, ax, ay, ts, now, o.wind);
          bat.add(shadeHex('#d8c8a0', dark * 0.75), 0.9, q.x, q.y, 1);
        }
      }
    }
    // bandeirolas
    const FCOL = ['#d94a5a', '#f2c04a', '#4aa8d8', '#f4f0e0', '#8a6ae0', '#58c490'];
    const mixed = o.windMode === 'mixed';
    for (const f of P.flags) {
      const q = stringPt(f.grp, f.span, f.u, ax, ay, ts, now, o.wind);
      if (!cam.sees(q.x, q.y, 20)) continue;
      const amp = mixed ? 2.6 : 2.0 * (o.wind || 0);
      const sw = amp * Math.sin(now * (mixed ? 1.5 + (f.ph % 1) : 2.2) + f.ph * 3) * (mixed ? f.dir : 1) * (mixed ? 1 : 1);
      const col = shadeHex(FCOL[f.col], dark * 0.82);
      const w = f.grp ? 4 : 3, hgt = f.grp ? 6 : 5;
      for (let r = 0; r < hgt; r++) {
        const ww = Math.max(1, Math.round(w * (1 - r / hgt)));
        const off = sw * (r / hgt) * PX;
        bat.add(r === 0 ? shadeHex('#2a2030', dark * 0.5) : col, 1, q.x - ww * PX / 2 + off, q.y + (r + 1) * PX, ww, 1);
      }
    }
    ctx.save();
    bat.flush(ctx);
    ctx.restore();
  }

  /* ================= casulo de cristal ================= */
  const COC_N = 5;
  const COC_L = [38, 35, 32, 29, 26];       // comprimento das pétalas (células), da camada de fora para dentro
  const COC_W = [22, 20, 18, 16, 14];
  const COC_PX = [8, 6.5, 5, 3.6, 2.4];       // afastamento do pivô ao eixo (as metades se encontram)
  const COC_CLOSED = [0.07, 0.05, 0.04, 0.03, 0.02];
  const COC_OPEN = [1.36, 1.18, 1.0, 0.84, 0.68];
  const CR = ['#0a1230', '#1d3270', '#3a62b8', '#6f9ee6', '#a8cdf8', '#dff0ff', '#ffffff'].map(hexPk);
  const petalCache = new Map();
  const PETAL_STEPS = 14;

  /** Pétala rasterizada: pivô na base (0,0), aponta para cima e gira `phi` rad para a direita. */
  function petalSprite(layer, step) {
    const key = layer + '|' + step;
    let c = petalCache.get(key);
    if (c) return c;
    const L = COC_L[layer], W = COC_W[layer], phi = step / PETAL_STEPS * 1.5;
    const GW = 76, GH = 76, OX = 12, OY = 62;
    const arr = new Uint32Array(GW * GH);
    const ca = Math.cos(phi), sa = Math.sin(phi);
    const half = s => (W / 2) * Math.pow(Math.sin(Math.PI * Math.pow(clamp(s, 0, 1), 0.72)), 0.85);
    const inside = new Uint8Array(GW * GH);
    for (let Y = 0; Y < GH; Y++) {
      for (let X = 0; X < GW; X++) {
        const wx = X + 0.5 - OX, wy = Y + 0.5 - OY;
        // desfaz a rotação: x' = x cos + y sin ; y' = -x sin + y cos
        const lx = wx * ca + wy * sa, ly = -wx * sa + wy * ca;
        const s = -ly / L;
        if (s < 0 || s > 1) continue;
        const hw = half(s);
        if (Math.abs(lx) > hw || hw < 0.35) continue;
        inside[Y * GW + X] = 1;
      }
    }
    const openK = phi / 1.5;
    for (let Y = 0; Y < GH; Y++) {
      for (let X = 0; X < GW; X++) {
        if (!inside[Y * GW + X]) continue;
        const wx = X + 0.5 - OX, wy = Y + 0.5 - OY;
        const lx = wx * ca + wy * sa, ly = -wx * sa + wy * ca;
        const s = -ly / L, hw = half(s), u = lx / Math.max(0.5, hw);
        const edge = !(inside[(Y - 1) * GW + X] && inside[(Y + 1) * GW + X] && inside[Y * GW + X - 1] && inside[Y * GW + X + 1]);
        let v = 3.1 + (s - 0.35) * 2.1 - u * 0.9 + Math.cos(u * 3.1) * 0.5;
        // faceta: nervura central clara e faixa escura ao lado
        if (Math.abs(u) < 0.1) v += 1.0;
        else if (u > 0.42 && u < 0.52) v -= 0.8;
        else if (u < -0.4 && u > -0.5) v += 0.4;
        // o interior (face de dentro) brilha mais quando a pétala se abre
        v += openK * (1.4 - s * 0.4);
        const dith = bay(X & 3, Y & 3) - 0.5;
        let idx = clamp(Math.round(v + dith * 0.9), 1, 6);
        let col = CR[idx];
        if (edge) col = s > 0.04 && u > -0.2 ? hexPk('#e8c860') : CR[0];
        else if (Math.abs(u) > 0.78 && s > 0.1) col = mixPk(col, hexPk('#e8c860'), 0.25);
        arr[Y * GW + X] = col;
      }
    }
    c = { cv: toCanvas(arr, GW, GH), OX, OY };
    petalCache.set(key, c);
    return c;
  }

  /**
   * Casulo de pétalas de cristal. o = { open: [5 progressos 0..1], core (0..1 luz interna), pulse (0..1) }.
   * (x, y) = centro da base. Meio-pétalas esquerda/direita, de dentro para fora.
   */
  function drawCocoon(ctx, x, y, now, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const open = o.open || [0, 0, 0, 0, 0];
    const anyOpen = open[0] > 0.02;
    const k = clamp(o.core || 0, 0, 1);
    // luz interna e feixe subindo
    if (k > 0.01) {
      const pu = 0.85 + 0.15 * Math.sin(now * 6.3) * (o.pulse || 0);
      glow(ctx, x, y - 22, 54 + 26 * k, 54 + 26 * k, k * 0.95 * pu, 'rgba(235,248,255,0.95)', 'rgba(110,170,255,0.32)');
      if (anyOpen) {
        glow(ctx, x, y - 50, 40, 74, k * 0.45 * open[0], 'rgba(225,240,255,0.9)', 'rgba(120,170,255,0.25)');
      }
    }
    // taça interna (fundo escuro com brilho) quando abre
    if (open[2] > 0.05) {
      ctx.globalAlpha = Math.min(1, open[2] * 1.4);
      const gx = Math.round(x / PX) * PX, gy = Math.round(y / PX) * PX;
      const bat = new Batch();
      for (let yy = -6; yy <= 0; yy++) for (let xx = -12; xx <= 12; xx++) {
        const d = (xx * xx) / 144 + ((yy + 3) * (yy + 3)) / 16;
        if (d > 1) continue;
        bat.add(d > 0.5 ? '#2a4c9a' : '#cfe6ff', 0.95, gx + xx * PX, gy + yy * PX - 6, 1);
      }
      bat.flush(ctx);
      ctx.globalAlpha = 1;
    }
    for (let layer = COC_N - 1; layer >= 0; layer--) {
      const u = smooth(open[layer] || 0);
      const phi = lerp(COC_CLOSED[layer], COC_OPEN[layer], u);
      const st = clamp(Math.round(phi / 1.5 * PETAL_STEPS), 0, PETAL_STEPS);
      const sp = petalSprite(layer, st);
      const w = sp.cv.width * PX, h = sp.cv.height * PX;
      const pxo = COC_PX[layer] * PX;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.scale(side, 1);
        ctx.drawImage(sp.cv, Math.round(pxo - sp.OX * PX), Math.round(-sp.OY * PX), w, h);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /* ================= pilhas de caixas (cobertura da luta) ================= */
  let crateSpr = null;
  function crateSprite() {
    if (crateSpr) return crateSpr;
    const W = 38, H = 40;
    const arr = new Uint32Array(W * H);
    const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) arr[y * W + x] = c; };
    const box = (x0, y0, w, h, topH, pal) => {
      // face da frente e tampo (visto de cima, um pouco)
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const u = (x - x0) / w, v = (y - y0) / h;
        let c = pal[1 + (v < 0.5 ? 0 : -1) * 0 + (((x - x0) % 8 < 1) ? -1 : 0)];
        if ((y - y0) % 7 === 0) c = pal[0];
        if (x === x0 || x === x0 + w - 1) c = pal[0];
        if (y === y0 + h - 1) c = pal[0];
        c = mixPk(c, 0xff000000, u * 0.16 + v * 0.1);
        put(x, y, c);
      }
      for (let y = y0 - topH; y < y0; y++) for (let x = x0; x < x0 + w; x++) {
        const v = (y - (y0 - topH)) / topH;
        let c = pal[2];
        if (((x - x0) % 8) === 0) c = pal[1];
        if (y === y0 - topH || x === x0 || x === x0 + w - 1) c = pal[0];
        c = mixPk(c, 0xffffffff, (1 - v) * 0.08);
        put(x, y, c);
      }
    };
    const wood = ['#150e1a', '#3a2c40', '#523f5e'].map(hexPk);
    box(2, 26, 34, 13, 5, wood);
    box(6, 14, 26, 12, 4, wood.map((c, i) => mixPk(c, hexPk('#6a4a2a'), 0.18)));
    // lona azul com estrelas douradas, jogada por cima
    const tarp = ['#0b1238', '#1a2878', '#2c409a', '#3d58b4'].map(hexPk);
    const poly = [[5, 20], [10, 8], [20, 4], [30, 8], [34, 22], [30, 31], [20, 27], [9, 32]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inPoly(x + 0.5, y + 0.5, poly)) continue;
      const d = Math.hypot((x - 19) / 15, (y - 18) / 14);
      let i = clamp(Math.round(2.5 - d * 1.6 - (x - 19) * 0.04 + vnoise(x * 0.3, y * 0.3, 71)), 0, 3);
      const fold = Math.abs(vnoise(x * 0.14 + y * 0.1, y * 0.17, 73) - 0.5);
      if (fold < 0.04) i = Math.max(0, i - 1);
      put(x, y, tarp[i]);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = arr[y * W + x];
      if (!c) continue;
      const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !arr[(y + dy) * W + x + dx] && x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H);
      if (out && tarp.includes(c)) put(x, y, tarp[0]);
    }
    for (const [sx, sy, s] of [[12, 14, 1], [24, 10, 2], [19, 20, 1], [28, 20, 1], [14, 26, 2], [22, 27, 1]]) {
      put(sx, sy, GOLD[4]);
      if (s > 1) { put(sx - 1, sy, GOLD[3]); put(sx + 1, sy, GOLD[3]); put(sx, sy - 1, GOLD[3]); put(sx, sy + 1, GOLD[3]); }
    }
    // corda
    for (let x = 6; x < 33; x++) put(x, 29 + ((x >> 2) & 1), hexPk('#c9a24a'));
    put(19, 30, GOLD[5]); put(19, 31, GOLD[3]);
    crateSpr = toCanvas(arr, W, H);
    return crateSpr;
  }
  /** Pilha de caixas com lona e uma lanterninha em cima. (cx, by) = centro da base. */
  function drawCrate(ctx, cx, by, now, L) {
    const s = crateSprite();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath(); ctx.ellipse(cx, by - 3, 30, 9, 0, 0, TAU); ctx.fill();
    ctx.drawImage(s, Math.round((cx - s.width * PX / 2) / PX) * PX, Math.round((by - s.height * PX + 2) / PX) * PX, s.width * PX, s.height * PX);
    ctx.restore();
    drawLantern(ctx, cx + 3, by - s.height * PX - 6, { kind: L.kind, mode: L.mode, lit: L.lit, sc: 0.8, flick: now * 5 });
  }

  return {
    PX, CPT, TAU, R_STAGE, R_RUG, R_FLOOR, R_POST, POST_H, R_OUT, NPOST, NOUTER, OUT_GAP, CRATES,
    floorSteps, floorOf, bgSteps, bgReady, makePlan, drawFloorBase, drawStitchGlow, drawBackdrop, drawSky,
    drawLantern, drawRig, stringPt, lanternAt, drawCocoon, drawCrate,
    Batch, glow, clamp, lerp, smooth, bump, hash, rng, vnoise, frac, mk, hexRGB, sn, shadeHex, PAPER, inPoly
  };
})();
