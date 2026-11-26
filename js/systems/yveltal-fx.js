/* ============ yveltal-fx.js — cenário em pixel art do Yveltal na fenda ============
 * "O Eclipse Carmesim". Bacia do Eclipse: um círculo natural de água escura e rasa no alto de um planalto.
 * A água lisa é um ESPELHO: reflete o céu vinho/roxo/preto, o sol quase encoberto (disco negro com coroa) e as
 * árvores secas do horizonte. A borda é areia pálida e pedras baixas. Sem ruínas, sem construções.
 * Tudo aqui é estático e rasterizado uma vez, em células de G.Sprites.PX píxeis (`floorSteps` / `bgSteps`):
 * água-espelho, areia, seixos, planalto, mesas distantes, árvores finas e nuvens em tira.
 * O céu, o sol eclipsado e as estrelas são desenhados por frame (`drawSky`, parâmetro `e` de eclipse 0..1).
 * Efeitos dinâmicos (reflexos, luzes, ondas, sombra, sigilo, névoa, corpo da ave) ficam em yveltal-fx2.js.
 */
G.YveltalFX = (() => {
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
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(255,90,70,0.9)');
    g.addColorStop(0.45, outer || 'rgba(160,30,50,0.25)');
    g.addColorStop(1, 'rgba(90,10,40,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- geometria (tiles a partir do centro; y para baixo) ---------------- */
  const CPT = 16;                       // células por tile
  const R_ARENA = 11;                   // raio jogável
  const R_WATER = 10.3;                 // lago espelhado
  const R_SAND = 12.0;                  // borda de areia
  const R_FLOOR = 13;                   // chão rasterizado
  const HORIZON = -16.5;                // linha do horizonte (céu acima)
  const SUN = { x: 3.4, y: -20.2, r: 1.9 };     // sol eclipsado no céu
  const SUNREF = { x: 0, y: -8.2, r: 1.3 };     // o mesmo sol, refletido na água
  const STONES = [[-7, -5], [5, -5], [-7, 4], [5, 4]];   // rochas baixas 2×2 de cobertura
  const BG_X0 = -27, BG_Y0 = -25, BGW = 54 * CPT, BGH = 42 * CPT;

  const WATER = pal(['#05030a', '#0a0614', '#110a20', '#1a0f2c', '#291539', '#3d1c46', '#58284f', '#7a3555']);
  const SAND = pal(['#2e2838', '#3d3548', '#4e465a', '#625869', '#786e80', '#8f8596', '#a79dab']);
  const GROUND = pal(['#0a0710', '#110c18', '#18111f', '#201827', '#2a1f32', '#352740']);
  const ROCK = pal(['#120e19', '#201a2b', '#322a3e', '#493f55', '#665b72', '#857a8d', '#a398a6']);
  const CRIMSON = pal(['#2a0a1e', '#4a1030', '#7a1a34', '#a8283a', '#d4503a', '#ff8a50']);

  const waterR = th => R_WATER + 0.34 * (vnoise(Math.cos(th) * 2.1 + 5, Math.sin(th) * 2.1 + 9, 3) - 0.5) * 2;
  const sandR = th => R_SAND + 0.5 * (vnoise(Math.cos(th) * 1.7 + 1, Math.sin(th) * 1.7 + 4, 5) - 0.5) * 2;
  /** O ponto (tiles) está dentro do lago? */
  const inWater = (x, y) => Math.hypot(x, y) < waterR(Math.atan2(y, x)) - 0.1;

  /* ---------------- chão: lago espelhado e areia ---------------- */
  function waterPix(x, y, r, wr, X, Y) {
    const v = clamp((y + wr) / (2 * wr), 0, 1);
    // o céu refletido: claro rente ao horizonte (norte), preto no zênite (sul); tiras alongadas de nuvem
    const n = vnoise(x * 0.28, y * 1.9, 11) * 0.6 + vnoise(x * 0.7, y * 4.2, 12) * 0.4;
    let lvl = lerp(0.9, 0.04, Math.pow(v, 0.72)) + (n - 0.5) * 0.28 * (1 - v * 0.45);
    // tiras de nuvem refletidas: alongadas na horizontal, mais nítidas perto do horizonte
    const cs = vnoise(x * 0.16 + 3, y * 2.6, 18);
    if (cs > 0.6) lvl += (cs - 0.6) * 1.1 * (1 - v * 0.8);
    // margem úmida
    const edge = wr - r;
    if (edge < 0.5) lvl -= 0.14 * (1 - edge / 0.5);
    // o sol eclipsado refletido: disco negro, coroa carmesim e coluna trêmula rumo ao jogador
    const dx = x - SUNREF.x, dy = y - SUNREF.y, ds = Math.hypot(dx, dy);
    if (ds < SUNREF.r) return WATER[0];
    if (ds < SUNREF.r + 2.6) {
      const g = Math.exp(-(ds - SUNREF.r) / 0.85) * (ds < SUNREF.r + 0.16 ? 1.3 : 1);
      if (g > 0.16 && g > bay(X, Y) * 0.95) return CRIMSON[clamp(Math.floor(g * 4.2), 0, 5)];
    }
    if (dy > SUNREF.r && Math.abs(dx) < 1.15 * (1 - dy / 22)) {
      const row = Math.floor(y * CPT), k = (1 - dy / 17) * 0.8;
      const wob = (vnoise(row * 0.31, 3, 14) - 0.5) * 0.7;
      if (hash(row >> 1, 0, 15) > 0.42 && Math.abs(dx + wob) < 1.0 * (1 - dy / 22) && bay(X, Y) < k * 0.55) return CRIMSON[1 + (bay(X + 1, Y + 2) < k ? 1 : 0)];
    }
    // dashes de marolas muito finas
    if (hash(X >> 3, Y, 16) > 0.985 && vnoise(x, y, 17) > 0.4) lvl += 0.12;
    return ramp(WATER, lvl, X, Y, 0.9);
  }
  function sandPix(x, y, r, wr, sr, X, Y) {
    const n = vnoise(x * 1.3, y * 1.3, 21) * 0.55 + vnoise(x * 4, y * 4, 22) * 0.45;
    let lit = 0.48 - y * 0.011 + (n - 0.5) * 0.5;
    const ring = Math.sin((r - wr) * 6.2 + vnoise(x * 0.8, y * 0.8, 23) * 5);
    if (ring > 0.84) lit -= 0.2; else if (ring < -0.92) lit += 0.1;
    const wet = r - wr;
    if (wet < 0.5) lit -= 0.28 * (1 - wet / 0.5);
    // seixos
    const gx = Math.floor(x * 3.2), gy = Math.floor(y * 3.2);
    if (hash(gx, gy, 30) < 0.09) {
      const cx = (gx + 0.3 + 0.4 * hash(gx, gy, 31)) / 3.2, cy = (gy + 0.3 + 0.4 * hash(gx, gy, 33)) / 3.2, rad = (0.11 + 0.11 * hash(gx, gy, 32));
      const d = Math.hypot(x - cx, y - cy);
      if (d < rad) lit = 0.34 + 0.5 * clamp(((cx - x) + (cy - y)) / (rad * 1.5) + 0.5, 0, 1) * 0.6;
      else if (d < rad * 1.35 && (x - cx) + (y - cy) > 0) lit -= 0.2;
    }
    const idx = Math.floor(clamp(lit, 0, 0.999) * (SAND.length - 1) + (bay(X, Y) - 0.5) * 0.9 + 0.5);
    let c = SAND[clamp(idx, 0, SAND.length - 1)];
    // lado norte: calor do horizonte
    if (y < -4) c = mixPk(c, hexPk('#9a4a58'), clamp((-y - 4) / 9, 0, 0.4) * 0.5);
    return c;
  }
  function floorPix(x, y, X, Y) {
    const r = Math.hypot(x, y), th = Math.atan2(y, x), wr = waterR(th);
    if (r < wr) return waterPix(x, y, r, wr, X, Y);
    const sr = sandR(th);
    if (r < sr) {
      if (r > sr - 0.32 && bay(X, Y) < (r - (sr - 0.32)) / 0.32) return 0;
      return sandPix(x, y, r, wr, sr, X, Y);
    }
    return 0;
  }

  /** Árvores secas refletidas: fios escuros pendurados da margem norte, que somem para dentro do lago. */
  function stampLine(arr, GW, x0, y0, x1, y1, col, fade, seed) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const u = i / n, X = Math.round(lerp(x0, x1, u)), Y = Math.round(lerp(y0, y1, u));
      if (X < 0 || Y < 0 || X >= GW || Y >= GW) continue;
      if (bay(X, Y) < fade(u)) arr[Y * GW + X] = col;
    }
  }
  function treeReflPass(st) {
    const R = rng(77), { GW, C } = st, arr = st.a;
    const dark = hexPk('#030207'), mid = hexPk('#07040d');
    for (let i = 0; i < 22; i++) {
      const th = -Math.PI * (0.1 + 0.8 * (i + R() * 0.8) / 22), wr = waterR(th) - 0.15;
      let X = C + Math.cos(th) * wr * CPT, Y = C + Math.sin(th) * wr * CPT;
      const len = (1.3 + R() * 2.2) * CPT;
      const lean = (R() - 0.5) * 0.5;
      const X1 = X + lean * len, Y1 = Y + len;
      stampLine(arr, GW, X, Y, X1, Y1, dark, u => 0.95 - u * 0.85, i);
      for (let b = 0; b < 3; b++) {
        const u = 0.25 + R() * 0.5, bx = lerp(X, X1, u), by = lerp(Y, Y1, u), dir = R() < 0.5 ? -1 : 1, bl = (0.25 + R() * 0.5) * len * 0.5;
        stampLine(arr, GW, bx, by, bx + dir * bl * 0.8, by + bl * 0.7, mid, v => 0.7 - v * 0.6 - u * 0.4, i);
      }
    }
  }
  /** Pedras baixas ao longo da areia. */
  function rimStonesPass(st) {
    const R = rng(91), { GW, C } = st, arr = st.a;
    for (let i = 0; i < 34; i++) {
      const th = R() * TAU, sr = sandR(th), rr = sr - 0.55 - R() * 0.7;
      const cx = C + Math.cos(th) * rr * CPT, cy = C + Math.sin(th) * rr * CPT;
      const rx = 1.6 + R() * (i < 6 ? 5 : 2.6), ry = rx * (0.55 + R() * 0.2);
      for (let dy = -ry - 2; dy <= ry + 3; dy++) for (let dx = -rx - 2; dx <= rx + 3; dx++) {
        const X = Math.round(cx + dx), Y = Math.round(cy + dy);
        if (X < 0 || Y < 0 || X >= GW || Y >= GW) continue;
        const u = dx / rx, v = dy / ry, d = u * u + v * v;
        if (d <= 1) {
          const nz = Math.sqrt(Math.max(0, 1 - d)), lit = clamp(0.5 + (-u * 0.45 - v * 0.55) * 0.6 + nz * 0.35 - 0.1, 0, 1);
          arr[Y * GW + X] = d > 0.8 ? ROCK[1] : ROCK[clamp(Math.floor(lit * 5.4), 1, 6)];
        } else if (dx > -rx * 0.4 && dy >= 0 && u * u * 0.8 + ((dy - 2) / ry) * ((dy - 2) / ry) < 1.15 && bay(X, Y) < 0.55) {
          arr[Y * GW + X] = mixPk(arr[Y * GW + X] || SAND[1], hexPk('#0c0812'), 0.6);
        }
      }
    }
  }

  let FLOOR = null, floorSt = null;
  function floorSteps() {
    if (FLOOR || floorSt) return [];
    const GW = Math.ceil(R_FLOOR * CPT) * 2 + 8, C = GW / 2;
    const st = floorSt = { GW, C, a: new Uint32Array(GW * GW) };
    const steps = [];
    for (let s = 0; s < 4; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GW * s / 4), Y1 = Math.floor(GW * (s + 1) / 4), arr = st.a;
        for (let Y = Y0; Y < Y1; Y++) for (let X = 0; X < GW; X++) arr[Y * GW + X] = floorPix((X - C + 0.5) / CPT, (Y - C + 0.5) / CPT, X, Y);
      });
    }
    steps.push(() => treeReflPass(st));
    steps.push(() => rimStonesPass(st));
    steps.push(() => { FLOOR = { GW, C, c: toCanvas(st.a, GW, GW) }; floorSt = null; });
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
  function drawFloorBase(ctx, ax, ay) {
    const F = floorOf();
    const ox = Math.round((ax - F.C * PX) / PX) * PX, oy = Math.round((ay - F.C * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blitClip(ctx, F.c, ox, oy);
    ctx.restore();
  }

  /* ---------------- planalto, mesas e árvores secas ---------------- */
  /** Árvore seca: tronco torto que se bifurca; devolve segmentos {x0,y0,x1,y1,w} em células do canvas. */
  function treeSegs(R, x, y, h, lean) {
    const segs = [];
    const grow = (px, py, ang, len, depth, w) => {
      const nx = px + Math.sin(ang) * len, ny = py - Math.cos(ang) * len;
      segs.push({ x0: px, y0: py, x1: nx, y1: ny, w });
      if (depth <= 0 || len < 2.2) return;
      const kids = depth > 2 ? 2 : (R() < 0.55 ? 2 : 1);
      for (let k = 0; k < kids; k++) {
        const s = kids === 1 ? (R() - 0.5) * 0.7 : (k ? 1 : -1) * (0.32 + R() * 0.45);
        grow(nx, ny, ang + s, len * (0.62 + R() * 0.16), depth - 1, w > 1 && depth > 3 ? w : 1);
      }
      if (depth <= 3 && R() < 0.45) grow(px + (nx - px) * 0.55, py + (ny - py) * 0.55, ang + (R() < 0.5 ? -1 : 1) * (0.9 + R() * 0.5), len * 0.45, depth - 2, 1);
    };
    grow(x, y, lean, h * 0.36, 5, 2);
    return segs;
  }
  function paintSegs(arr, segs, col, haze) {
    for (const s of segs) {
      const n = Math.max(1, Math.ceil(Math.hypot(s.x1 - s.x0, s.y1 - s.y0) * 1.2));
      for (let i = 0; i <= n; i++) {
        const u = i / n, X = Math.round(lerp(s.x0, s.x1, u)), Y = Math.round(lerp(s.y0, s.y1, u));
        for (let d = 0; d < s.w; d++) {
          const XX = X + d;
          if (XX < 0 || Y < 0 || XX >= BGW || Y >= BGH) continue;
          arr[Y * BGW + XX] = col;
        }
      }
    }
  }

  function bgPix(X, Y) {
    const x = (X + 0.5) / CPT + BG_X0, y = (Y + 0.5) / CPT + BG_Y0;
    if (y >= HORIZON) {
      // planalto: rocha escura, gretas e manchas de areia; névoa vinho rente ao horizonte
      const n = fbm(x * 0.55, y * 0.55, 41);
      let lvl = 0.3 + (n - 0.5) * 0.75;
      const crack = Math.abs(vnoise(x * 0.9, y * 0.9, 43) - 0.5);
      if (crack < 0.022) lvl -= 0.28;
      if (vnoise(x * 0.16, y * 0.16, 44) > 0.7 && n > 0.45) lvl += 0.2;
      lvl += clamp(1 - (y - HORIZON) / 2.6, 0, 1) * 0.34;
      let c = ramp(GROUND, lvl, X, Y, 0.9);
      const hz = Math.exp(-(y - HORIZON) / 1.5);
      if (hz > 0.06) c = mixPk(c, hexPk('#4b2038'), hz * 0.62);
      return c;
    }
    // mesas distantes, duas camadas (a de trás mais clara, na névoa)
    const k = y - HORIZON;     // negativo = acima
    const mesa = (s, f, hMax, hMin) => {
      const t = vnoise(x * f, 0, s);
      const h = t > 0.56 ? hMax : lerp(hMin, hMax, Math.pow(t / 0.56, 2));
      const step = Math.round(h * 5) / 5;
      return step + (vnoise(x * 0.8, 1, s + 3) - 0.5) * 0.12;
    };
    const hFar = mesa(51, 0.07, 3.4, 0.5), hNear = mesa(61, 0.12, 1.5, 0.15);
    if (-k < hNear) {
      const strata = Math.floor((-k) * CPT * 0.5) % 3 === 0 ? 0.06 : 0;
      return ramp(GROUND, 0.12 + strata + (hash(X, Y, 62) - 0.5) * 0.06 + clamp(-k / 3, 0, 0.1), X, Y, 0.5);
    }
    if (-k < hFar) {
      const base = mixPk(hexPk('#2a1830'), hexPk('#4b2238'), clamp(1 - (-k) / 3.2, 0, 1) * 0.8);
      const strata = Math.floor((-k) * CPT * 0.45) % 4 === 0 ? 0.12 : 0;
      return mixPk(base, hexPk('#5c2a42'), strata + (hash(X, Y, 63) - 0.5) * 0.05);
    }
    return 0;
  }
  function treesPass(arr) {
    const R = rng(311);
    const list = [];
    for (let i = 0; i < 44; i++) {
      const near = i < 12;
      const x = -26 + R() * 52, y = near ? HORIZON + 0.4 + R() * 3.6 : HORIZON - 0.25 + R() * 1.2;
      if (Math.abs(x) < 4.5 && near) continue;
      list.push({ x, y, h: (near ? 4.2 + R() * 4.2 : 2.6 + R() * 3.6) * CPT, lean: (R() - 0.5) * 0.28, near });
    }
    list.sort((a, b) => a.y - b.y);
    for (const t of list) {
      const X = (t.x - BG_X0) * CPT, Y = (t.y - BG_Y0) * CPT;
      const col = t.near ? hexPk('#07040c') : mixPk(hexPk('#190f22'), hexPk('#3a1a34'), clamp((HORIZON + 1.5 - t.y) * 0.2 + 0.4, 0, 1));
      paintSegs(arr, treeSegs(R, X, Y, t.h, t.lean), col, 0);
    }
  }
  /** Arbustos secos e tufos de capim palha no planalto. */
  function tuftsPass(arr) {
    const R = rng(407);
    for (let i = 0; i < 90; i++) {
      const x = -26 + R() * 52, y = HORIZON + 1 + R() * 18;
      if (Math.hypot(x, y) < R_FLOOR + 0.4) continue;
      const X = Math.round((x - BG_X0) * CPT), Y = Math.round((y - BG_Y0) * CPT);
      const n = 3 + Math.floor(R() * 5);
      for (let b = 0; b < n; b++) {
        const lean = (b - n / 2) * 0.35 + (R() - 0.5) * 0.3, len = 3 + R() * 5;
        for (let j = 0; j < len; j++) {
          const XX = Math.round(X + Math.sin(lean) * j), YY = Math.round(Y - j);
          if (XX >= 0 && YY >= 0 && XX < BGW && YY < BGH) arr[YY * BGW + XX] = j > len * 0.6 ? hexPk('#6a5a64') : hexPk('#3a2f3e');
        }
      }
    }
  }

  let BG = null, bgSt = null;
  function bgSteps() {
    if (BG || bgSt) return [];
    const st = bgSt = { a: new Uint32Array(BGW * BGH) };
    const steps = [];
    for (let s = 0; s < 6; s++) {
      steps.push(() => {
        const Y0 = Math.floor(BGH * s / 6), Y1 = Math.floor(BGH * (s + 1) / 6);
        for (let Y = Y0; Y < Y1; Y++) for (let X = 0; X < BGW; X++) st.a[Y * BGW + X] = bgPix(X, Y);
      });
    }
    steps.push(() => tuftsPass(st.a));
    steps.push(() => treesPass(st.a));
    steps.push(() => { BG = { c: toCanvas(st.a, BGW, BGH), at: performance.now() }; bgSt = null; });
    return steps;
  }
  const bgReady = () => !!BG;
  function bgOf() {
    if (!BG) { bgSt = null; for (const f of bgSteps()) f(); }
    return BG;
  }

  /* ---------------- nuvens em tira (ladrilho horizontal) ---------------- */
  const CL_W = 1100, CL_H = 90;
  let CLOUDS = null;
  function cloudCanvas() {
    if (CLOUDS) return CLOUDS;
    const dens = new Float32Array(CL_W * CL_H);
    for (let Y = 0; Y < CL_H; Y++) {
      const yy = Y / CL_H, band = Math.exp(-Math.pow((yy - 0.62) / 0.3, 2));
      for (let X = 0; X < CL_W; X++) {
        const f = (xx) => fbm(xx * 0.011, Y * 0.085, 7) * 0.7 + vnoise(xx * 0.03, Y * 0.2, 9) * 0.3;
        const d = lerp(f(X), f(X - CL_W), X / CL_W);
        dens[Y * CL_W + X] = clamp((d - 0.46) * 3.2 * band + (d - 0.5) * 0.4, 0, 1);
      }
    }
    const arr = new Uint32Array(CL_W * CL_H);
    const body = pal(['#1a0d22', '#26122c', '#361836', '#4d2040']);
    const rim = pal(['#7a2a44', '#a8404a', '#d2604e']);
    for (let Y = 0; Y < CL_H; Y++) for (let X = 0; X < CL_W; X++) {
      const d = dens[Y * CL_W + X];
      if (d * 1.2 < bay(X, Y) * 0.8 + 0.1) continue;
      const below = Y + 2 < CL_H ? dens[(Y + 2) * CL_W + X] : 1, above = Y > 1 ? dens[(Y - 2) * CL_W + X] : 0;
      let c = body[clamp(Math.floor((1 - d) * 3.4 + (bay(X + 2, Y) - 0.5)), 0, 3)];
      if (below < 0.18) c = rim[clamp(Math.floor((0.18 - below) * 14 + bay(X, Y) * 1.2), 0, 2)];
      else if (above < 0.1 && d > 0.6) c = mixPk(c, hexPk('#5a2a46'), 0.5);
      arr[Y * CL_W + X] = c;
    }
    CLOUDS = toCanvas(arr, CL_W, CL_H);
    return CLOUDS;
  }

  /* ---------------- céu, sol eclipsado e estrelas ---------------- */
  const SKY_A = [[0, '#08040f'], [0.4, '#1b0d2a'], [0.7, '#3d1636'], [0.9, '#722a40'], [1, '#a8443f']].map(([k, h]) => [k, hexRGB(h)]);
  const SKY_B = [[0, '#030108'], [0.4, '#0a0512'], [0.7, '#1a0b1e'], [0.9, '#3a1228'], [1, '#5e1d2e']].map(([k, h]) => [k, hexRGB(h)]);
  const skyAt = (k, e) => {
    const m = clamp((e - 0.3) / 0.7, 0, 1);
    let i = 0;
    while (i < SKY_A.length - 2 && k > SKY_A[i + 1][0]) i++;
    const a = SKY_A[i], b = SKY_A[i + 1], c = SKY_B[i], d = SKY_B[i + 1], u = clamp((k - a[0]) / (b[0] - a[0]), 0, 1);
    return 'rgb(' + [0, 1, 2].map(j => Math.round(lerp(lerp(a[1][j], b[1][j], u), lerp(c[1][j], d[1][j], u), m))).join(',') + ')';
  };

  let CORONA = null;
  function coronaCanvases() {
    if (CORONA) return CORONA;
    const R = Math.round(SUN.r * 32 / PX), W = Math.ceil(R * 6.4), C = W / 2;
    CORONA = [0, 1].map(v => {
      const arr = new Uint32Array(W * W);
      for (let Y = 0; Y < W; Y++) for (let X = 0; X < W; X++) {
        const dx = X + 0.5 - C, dy = Y + 0.5 - C, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        if (d < R * 0.98) continue;
        const ray = 0.55 + 0.45 * vnoise(Math.cos(a) * 3.2 + 9 + v * 4, Math.sin(a) * 3.2 + 4, 81);
        const g = Math.exp(-(d - R) / (R * 0.55 * ray)) * (0.55 + 0.6 * vnoise(a * 2 + v * 7, d * 0.05, 82));
        if (g * 1.1 < bay(X, Y) * 0.9 + 0.12) continue;
        arr[Y * W + X] = CRIMSON[clamp(Math.floor(g * 5.2), 0, 5)];
      }
      return toCanvas(arr, W, W);
    });
    CORONA.R = R; CORONA.W = W;
    return CORONA;
  }

  /** Sol: disco da lua (negro) cobrindo a luz; e = 0.3..1 (1 = totalidade, com coroa). */
  function drawSun(ctx, ax, ay, ts, e, now) {
    const cam = G.Camera, cx = ax + SUN.x * ts, cy = ay + SUN.y * ts, R = Math.round(SUN.r * ts / PX);
    const reach = R * PX * 3.4;
    if (cx + reach < cam.left() || cx - reach > cam.left() + cam.w || cy + reach < cam.top() || cy - reach > cam.top() + cam.h) return;
    const cc = coronaCanvases(), ccx = Math.round(cx / PX), ccy = Math.round(cy / PX);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // halo suave antes da totalidade
    glow(ctx, cx, cy, R * PX * 3.2, R * PX * 3.2, (1 - e) * 0.55 + 0.1, 'rgba(255,120,70,0.5)', 'rgba(150,40,60,0.14)');
    const flick = (Math.floor(now * 3.2) & 1);
    ctx.globalAlpha = clamp(0.15 + e * e * 0.9, 0, 1);
    ctx.drawImage(cc[flick], (ccx - cc.W / 2) * PX, (ccy - cc.W / 2) * PX, cc.W * PX, cc.W * PX);
    ctx.globalAlpha = 1;
    // luz do sol que sobra (crescente) e a lua por cima
    const off = (1 - e) * R * 2.1, mx = off * 0.92, my = off * 0.38, MR = R * 1.015;
    const lit = new Batch(), hot = new Batch(), moon = new Batch();
    for (let j = -R; j <= R; j++) {
      const half = Math.sqrt(Math.max(0, R * R - j * j));
      const mh = MR * MR - (j - my) * (j - my);
      const mhalf = mh > 0 ? Math.sqrt(mh) : -1;
      let a0 = -half, a1 = half;
      if (mhalf >= 0) {
        // intervalo coberto pela lua: [mx-mhalf, mx+mhalf]
        const c0 = mx - mhalf, c1 = mx + mhalf;
        const segs = [];
        if (c0 > a0) segs.push([a0, Math.min(a1, c0)]);
        if (c1 < a1) segs.push([Math.max(a0, c1), a1]);
        for (const s of segs) if (s[1] > s[0]) {
          const x0 = ccx + Math.round(s[0]), n = Math.round(s[1] - s[0]);
          const near = Math.abs(j) < R * 0.5 ? 1 : 0;
          lit.add('#ff8a50', 1, x0 * PX, (ccy + j) * PX, n, 1);
          if (n > 1) hot.add('#ffe6b8', 0.9, (s[0] === a0 ? x0 + n - Math.min(n, 2 + near) : x0) * PX, (ccy + j) * PX, Math.min(n, 2 + near), 1);
        }
      } else if (half > 0) lit.add('#ff8a50', 1, (ccx - Math.round(half)) * PX, (ccy + j) * PX, Math.round(half * 2), 1);
    }
    lit.flush(ctx); hot.flush(ctx);
    // a lua: disco quase negro (também fora do sol, onde só escurece o céu)
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#05020a';
    for (let j = -Math.ceil(MR); j <= Math.ceil(MR); j++) {
      const yy = j - my, hw = Math.sqrt(Math.max(0, MR * MR - j * j + 2 * j * my - my * my));
      if (hw <= 0) continue;
      ctx.fillRect((ccx + Math.round(mx - hw)) * PX, (ccy + j) * PX, Math.round(hw * 2) * PX, PX);
    }
    // aro carmesim fino na borda do disco
    const rimA = 0.35 + 0.6 * e;
    ctx.globalAlpha = rimA;
    ctx.fillStyle = '#b8344a';
    for (let a = 0; a < 140; a++) {
      const th = a / 140 * TAU;
      if (bay(a, 3) > 0.65) continue;
      ctx.fillRect((ccx + Math.round(mx + Math.cos(th) * (MR + 0.6))) * PX, (ccy + Math.round(my + Math.sin(th) * (MR + 0.6))) * PX, PX, PX);
    }
    ctx.restore();
  }

  function drawSky(ctx, ax, ay, ts, o) {
    const cam = G.Camera, hy = ay + HORIZON * ts, x0 = Math.floor((cam.left() - 96) / PX) * PX, w = cam.w + 192;
    const yTop = Math.floor((cam.top() - 96) / PX) * PX, e = o.e == null ? 0.3 : o.e, now = o.now || 0;
    if (hy <= yTop) return;
    const H = 18 * ts, g0 = hy - H, band = PX * 3;
    ctx.save();
    ctx.globalAlpha = 1;
    if (g0 > yTop) { ctx.fillStyle = skyAt(0, e); ctx.fillRect(x0, yTop, w, g0 - yTop + 1); }
    for (let y = Math.max(g0, yTop); y < hy; y += band) {
      ctx.fillStyle = skyAt(clamp((y - g0) / H, 0, 1), e);
      ctx.fillRect(x0, y, w, band + 1);
    }
    // estrelas: mais nítidas quanto mais escuro
    const sb = new Batch();
    for (let i = 0; i < 110; i++) {
      const sx = ax + (hash(i, 1, 171) * 2 - 1) * 30 * ts, sy = hy - (0.8 + hash(i, 2, 172) * 17) * ts;
      if (sx < x0 || sx > x0 + w || sy < yTop) continue;
      const tw = 0.5 + 0.5 * Math.sin(now * (0.6 + hash(i, 3, 173)) + i * 3.1);
      sb.add(hash(i, 5, 175) < 0.2 ? '#ffd0d8' : '#e4dcff', (0.12 + 0.6 * tw) * (0.2 + 0.8 * e) * (1 - (hy - sy) / (19 * ts) * 0.2), sx, sy, hash(i, 4, 174) < 0.14 ? 2 : 1);
    }
    sb.flush(ctx);
    ctx.restore();
    drawSun(ctx, ax, ay, ts, e, now);
    // nuvens em tira, deslizando devagar
    const C = cloudCanvas(), cw = CL_W * PX, ch = CL_H * PX;
    const oy = Math.round((hy - 11 * ts) / PX) * PX;
    const sc = ((now * 1.4) % cw + cw) % cw;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.9 - 0.25 * (e - 0.3);
    const start = Math.floor((cam.left() - 96 - ax + sc) / cw) * cw - sc + ax;
    for (let ox = start; ox < cam.left() + cam.w + 96; ox += cw) {
      if (oy + ch < cam.top() - 96) continue;
      ctx.drawImage(C, Math.round(ox / PX) * PX, oy, cw, ch);
    }
    ctx.restore();
  }

  /** Céu e planalto. o = { now, e (eclipse 0.3..1) }. */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    drawSky(ctx, ax, ay, ts, o);
    if (!BG) return;
    const ox = Math.round((ax + BG_X0 * ts) / PX) * PX, oy = Math.round((ay + BG_Y0 * ts) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp((performance.now() - BG.at) / 700, 0, 1);
    blitClip(ctx, BG.c, ox, oy);
    ctx.restore();
  }

  /* ---------------- rochas baixas de cobertura (2×2 tiles) ---------------- */
  const ST_W = 44, ST_H = 40, ST_BASE = 26;     // base do bloco na linha ST_BASE; abaixo, o reflexo
  let STONEC = null;
  function stoneCanvas() {
    if (STONEC) return STONEC;
    STONEC = [0, 1, 2, 3].map(k => {
      const arr = new Uint32Array(ST_W * ST_H), R = rng(500 + k * 17);
      const cx = ST_W / 2, rx = 15 + R() * 2.5, ry = 12 + R() * 2;
      const cyc = ST_BASE - ry + 3;
      const lobes = [R() * TAU, R() * TAU, R() * TAU];
      const rho = th => 1 + 0.13 * Math.sin(th * 3 + lobes[0]) + 0.09 * Math.sin(th * 5 + lobes[1]) + 0.05 * Math.sin(th * 9 + lobes[2]);
      const at = (X, Y) => (X >= 0 && Y >= 0 && X < ST_W && Y < ST_H ? arr[Y * ST_W + X] : 0);
      // anel de areia molhada e marolas sob a rocha
      for (let Y = ST_BASE - 6; Y < ST_BASE + 5; Y++) for (let X = 0; X < ST_W; X++) {
        const u = (X + 0.5 - cx) / (rx + 5), v = (Y + 0.5 - (ST_BASE - 1.5)) / 5.5, d = u * u + v * v;
        if (d < 1 && d > 0.55 && bay(X, Y) < 0.5 * (1 - d) + 0.3) arr[Y * ST_W + X] = Y < ST_BASE - 1 ? SAND[3] : SAND[1];
      }
      // corpo
      for (let Y = 0; Y < ST_BASE + 2; Y++) for (let X = 0; X < ST_W; X++) {
        const dx = X + 0.5 - cx, dy = Y + 0.5 - cyc, th = Math.atan2(dy, dx);
        const e = rho(th);
        const u = dx / (rx * e), v = dy / (ry * e), d = u * u + v * v;
        const base = Y >= ST_BASE - 5 && Math.abs(dx) < rx * e * 0.98 && dy > 0;
        if (d <= 1 || base && d < 1.9) {
          const nz = Math.sqrt(Math.max(0, 1 - Math.min(d, 1)));
          let lit = 0.45 + (-u * 0.5 - v * 0.62) * 0.5 + nz * 0.32;
          const strata = Math.sin(Y * 0.9 + vnoise(X * 0.15, Y * 0.2, 530 + k) * 4);
          if (strata > 0.86) lit -= 0.2;
          if (vnoise(X * 0.22, Y * 0.3, 540 + k) > 0.72) lit -= 0.12;
          if (base && d > 1) lit = 0.12 + (bay(X, Y) < 0.4 ? 0.06 : 0);
          let c = ROCK[clamp(Math.floor(lit * 6.2 + (bay(X, Y) - 0.5) * 0.7), 0, 6)];
          // calor do horizonte no topo
          if (v < -0.2 && lit > 0.5) c = mixPk(c, hexPk('#9a4a58'), 0.18);
          arr[Y * ST_W + X] = c;
        }
      }
      // contorno escuro
      for (let Y = 0; Y < ST_BASE + 2; Y++) for (let X = 0; X < ST_W; X++) {
        if (arr[Y * ST_W + X]) continue;
        if (at(X - 1, Y) || at(X + 1, Y) || at(X, Y - 1) || at(X, Y + 1)) {
          if (Y < ST_BASE - 2 || bay(X, Y) < 0.6) arr[Y * ST_W + X] = ROCK[0];
        }
      }
      // reflexo na água: cópia espelhada escurecida, que some para baixo
      const wd = hexPk('#0a0614');
      for (let j = 1; j < ST_H - ST_BASE; j++) for (let X = 0; X < ST_W; X++) {
        const src = at(X, ST_BASE - j - 1);
        if (!src || arr[(ST_BASE + j) * ST_W + X]) continue;
        if (bay(X, j) < 0.62 * (1 - j / (ST_H - ST_BASE)) && ((j >> 1) + (X >> 3)) % 4 !== 3) arr[(ST_BASE + j) * ST_W + X] = mixPk(src, wd, 0.62);
      }
      return toCanvas(arr, ST_W, ST_H);
    });
    return STONEC;
  }
  function drawStone(ctx, k, bx, by) {
    const c = stoneCanvas()[k & 3];
    const x = Math.round((bx - ST_W * PX / 2) / PX) * PX, y = Math.round((by - ST_BASE * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, x, y, ST_W * PX, ST_H * PX);
    ctx.restore();
  }

  return {
    CPT, R_ARENA, R_WATER, R_SAND, R_FLOOR, HORIZON, SUN, SUNREF, STONES, TAU, WATER, SAND, CRIMSON,
    floorSteps, floorOf, bgSteps, bgOf, bgReady, drawFloorBase, drawBackdrop, drawSky, drawSun, drawStone, stoneCanvas, cloudCanvas,
    inWater, waterR, sandR, blitClip,
    Batch, glow, clamp, lerp, smooth, bump, hash, rng, vnoise, fbm, frac, mk, hexRGB, hexPk, pack, sn, bay, mixPk, toCanvas
  };
})();
