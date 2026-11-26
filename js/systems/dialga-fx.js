/* ============ dialga-fx.js — cenário em pixel art do Dialga na fenda ============
 * "O Segundo Imóvel". Cânion do Segundo Parado: um desfiladeiro estreito de pedra azul-acinzentada e musgo escuro.
 * No centro, um disco de pedra lisa (marcado por círculos de erosão) cercado por um rio; ao norte o rio nasce de uma
 * poça aos pés de uma grande cascata que se divide em três filetes. Só uma faixa de céu aparece lá em cima.
 * Aqui vive o que é ESTÁTICO (rasterizado uma vez, em células de G.Sprites.PX píxeis, em passos para não travar):
 * a cena inteira (paredes, céu, poça, rio, margens, disco) e as duas texturas de cada filete da cascata
 * (água corrente e água "congelada no tempo"). O que se mexe (fluxo, gotas, folhas, silhuetas) fica em dialga-fx2.js.
 * Coordenadas em tiles a partir do centro da arena; y para baixo.
 */
G.DialgaFX = (() => {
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

  /* ---------------- geometria (tiles; y para baixo) ---------------- */
  const CPT = 16;                       // células por tile
  const R_ARENA = 11;                   // raio jogável (o disco inteiro)
  const R_PLAT = 11;                    // disco de pedra
  const FALL_BASE = -15.6;              // pé da cascata (linha d'água da poça)
  const SPLIT_Y = -24.6;                // onde a cascata se divide
  const LIP_Y = -34;                    // beira da cascata, lá em cima
  const SKY_Y = -38.5;                  // a faixa de céu começa acima daqui
  const X0 = -34, Y0 = -47, TX = 68, TY = 71;
  const SW = TX * CPT, SH = TY * CPT;
  /** Os quatro filetes: topo (largo) e esquerdo/central/direito. */
  const STREAMS = {
    top: { x0: -6.4, x1: 6.4, y0: LIP_Y, y1: SPLIT_Y + 0.4 },
    L: { x0: -8.6, x1: -4.5, y0: SPLIT_Y, y1: FALL_BASE },
    C: { x0: -2.5, x1: 2.5, y0: SPLIT_Y, y1: FALL_BASE },
    R: { x0: 4.4, x1: 8.4, y0: SPLIT_Y, y1: FALL_BASE }
  };
  const STREAM_KEYS = ['top', 'L', 'C', 'R'];
  /** Onde cai a gota da saliência e onde ela toca o rio. */
  const LEDGE = { x: -12.9, y: -5.6, wx: -12.9, wy: 0.9 };
  const RIV_IN = R_PLAT, RIV_OUT = 14.0;

  const ROCK = pal(['#070b10', '#0d141b', '#151f29', '#1f2d3a', '#2c3f50', '#3e5668', '#58738a', '#7d98ad']);
  const STONE = pal(['#0b1218', '#121b23', '#1a2630', '#243340', '#31434f', '#42565f', '#5a707a']);
  const MOSS = pal(['#0a1812', '#102419', '#173323', '#214530', '#325f3e', '#4c7e4c']);
  const WATER = pal(['#050f16', '#08202d', '#0d3243', '#144759', '#1e6074', '#2c7d91', '#58a3b2', '#a2d3da']);
  const FOAM = pal(['#6fa8b6', '#a9d5dd', '#dff2f5', '#ffffff']);
  const SKYP = pal(['#35607f', '#5a88a6', '#86b0c3', '#b3d0d8', '#d6e6e6']);

  const wallX = y => 15.4 + 1.5 * (vnoise(y * 0.33 + 4, 1, 5) - 0.5) + 0.5 * (vnoise(y * 1.3, 2, 6) - 0.5);
  const southY = x => 15.6 + 1.2 * (vnoise(x * 0.3 + 2, 3, 7) - 0.5);
  const northY = x => FALL_BASE - 0.9 + 0.5 * (vnoise(x * 0.5 + 9, 4, 8) - 0.5);
  const riverOut = th => RIV_OUT + 0.55 * (vnoise(Math.cos(th) * 1.8 + 5, Math.sin(th) * 1.8 + 9, 9) - 0.5) * 2;
  /** O ponto (tiles) está na água (poça ou rio)? */
  function inWater(x, y) {
    const r = Math.hypot(x, y);
    if (r < RIV_IN) return false;
    if (r < riverOut(Math.atan2(y, x))) return true;
    return y < -9.5 && y > northY(x) && Math.abs(x) < wallX(y) - 1.0;
  }
  const skyHalf = y => 7.5 + (SKY_Y - y) * 0.85 + 1.6 * (vnoise(y * 0.6 + 1, 5, 11) - 0.5);

  /* ---------------- rocha, musgo e pedra do disco ---------------- */
  function rockPix(x, y, h, X, Y, wet, lit) {
    // grandes blocos e terraços: a forma vem de ruído de baixa frequência; o detalhe, de estratos finos
    const big = fbm(x * 0.2, y * 0.55, 31);
    const n1 = fbm(x * 0.45, y * 1.5, 32), n2 = vnoise(x * 1.5, y * 0.8, 33);
    const ter = Math.sin(y * 1.35 + 5 * fbm(x * 0.22, y * 0.3, 35));       // terraços
    let lvl = 0.3 + 0.32 * big + 0.16 * n1 + 0.1 * n2 + 0.05 * ter + 0.09 * Math.min(h, 7) / 7 - 0.18 * wet + (lit || 0);
    // aresta iluminada (topo dos terraços) e sombra sob o ressalto
    const dn = ter - Math.sin((y + 0.16) * 1.35 + 5 * fbm(x * 0.22, (y + 0.16) * 0.3, 35));
    if (dn > 0.1) lvl += 0.22; else if (dn < -0.1) lvl -= 0.16;
    // fraturas verticais
    const cr = vnoise(x * 2.4, y * 0.28, 36);
    if (cr < 0.07) lvl -= 0.2; else if (cr > 0.95) lvl += 0.1;
    let c = ramp(ROCK, lvl, X, Y, 1);
    const m = fbm(x * 0.9, y * 1.3, 34);
    if (m > 0.6 && dn > 0.02 && wet < 0.5) c = ramp(MOSS, 0.3 + (m - 0.6) * 2.2 + lvl * 0.3, X, Y, 1);
    return c;
  }
  function platPix(x, y, r, X, Y) {
    const th = Math.atan2(y, x);
    let lvl = 0.3 + 0.2 * fbm(x * 0.9, y * 0.9, 41) + 0.08 * vnoise(x * 3.5, y * 3.5, 42);
    if (r < 4.9) lvl += 0.07 * (1 - r / 4.9);
    // círculos naturais de erosão: sulco escuro com borda clara
    const rings = [1.35, 2.5, 3.65, 4.8, 6.5, 8.3];
    for (let i = 0; i < rings.length; i++) {
      const w = 0.12 * (vnoise(th * 1.5 + i * 7, i, 43) - 0.5) + 0.05 * Math.sin(th * 3 + i);
      const d = r - (rings[i] + w);
      if (Math.abs(d) < 0.07 && vnoise(th * 4 + i * 11, i, 46) > 0.3) lvl -= 0.13;
      else if (d > 0.07 && d < 0.14 && vnoise(th * 4 + i * 11, i, 46) > 0.3) lvl += 0.07;
    }
    if (vnoise(x * 0.8 + 3, y * 0.8, 44) < 0.06) lvl -= 0.14;      // rachadura fina
    const edge = RIV_IN - r;
    if (edge < 0.8) lvl = lvl * (0.7 + 0.3 * edge / 0.8) + (edge < 0.16 ? -0.1 : edge < 0.34 ? 0.08 : 0);
    if (edge < 1.8 && vnoise(x * 1.3, y * 1.3, 45) > 0.62) lvl -= 0.1;   // umidade
    return ramp(STONE, lvl, X, Y, 0.9);
  }

  /* ---------------- água base (poça e rio) ---------------- */
  function waterPix(x, y, r, X, Y) {
    // profundidade: mais escuro no meio da correnteza; margem clara e espuma
    let d = 9;                                        // distância à margem (tiles)
    if (r < riverOut(Math.atan2(y, x)) + 0.01) d = Math.min(r - RIV_IN, riverOut(Math.atan2(y, x)) - r);
    else d = Math.min(y - northY(x), wallX(y) - 1.0 - Math.abs(x), 3);
    let lvl = 0.28 + 0.12 * Math.min(d, 1.6) + 0.18 * fbm(x * 0.7, y * 0.7, 51);
    lvl += 0.1 * (vnoise(x * 1.8, y * 4.5, 52) - 0.5);
    // luz do céu estreito: um brilho pálido no eixo da cascata
    lvl += 0.16 * Math.exp(-Math.pow(x / 7, 2)) * smooth((y + 24) / 10) * 0.8;
    // espuma na margem e aos pés da cascata
    let foam = 0;
    if (d < 0.28) foam = (0.28 - d) / 0.28;
    const fall = Math.abs(x) < 9 ? clamp(1 - (y - FALL_BASE) / 2.6, 0, 1) : 0;
    if (fall > 0 && vnoise(x * 1.5, y * 2.6, 53) > 0.45 - fall * 0.35) foam = Math.max(foam, fall * 0.9);
    if (foam * (0.3 + 0.7 * vnoise(x * 2.4, y * 2.4, 54)) > bay(X, Y) * 0.9 + 0.12) return ramp(FOAM, 0.05 + foam * 0.55, X, Y, 0.8);
    return ramp(WATER, lvl, X, Y, 1);
  }

  /** Pedra e cascalho das margens. */
  function bankPix(x, y, X, Y) {
    let lvl = 0.26 + 0.28 * fbm(x * 1.3, y * 1.3, 61) + 0.1 * vnoise(x * 5, y * 5, 62);
    const pebble = vnoise(x * 4.2, y * 4.2, 63);
    if (pebble > 0.78) lvl += 0.22; else if (pebble < 0.18) lvl -= 0.12;
    let c = ramp(STONE, lvl, X, Y, 1);
    const m = fbm(x * 0.9, y * 0.9, 64);
    if (m > 0.55) c = ramp(MOSS, 0.2 + (m - 0.55) * 2.4, X, Y, 1);
    return c;
  }

  function skyPix(x, y, X, Y) {
    const k = clamp((y - (SKY_Y - 14)) / 14, 0, 1);
    let lvl = lerp(0.04, 0.95, Math.pow(k, 0.8)) + 0.12 * (fbm(x * 0.16, y * 0.5, 71) - 0.5);
    const cs = vnoise(x * 0.12 + 7, y * 1.8, 72);
    if (cs > 0.62) lvl += (cs - 0.62) * 0.9;
    return ramp(SKYP, lvl, X, Y, 1);
  }

  function scenePix(X, Y) {
    const x = X0 + (X + 0.5) / CPT, y = Y0 + (Y + 0.5) / CPT;
    const r = Math.hypot(x, y);
    // céu e a borda do desfiladeiro
    if (y < SKY_Y) {
      const sh = skyHalf(y), ax = Math.abs(x);
      if (ax < sh - 0.9) return skyPix(x, y, X, Y);
      if (ax < sh) {
        // copas e arbustos recortados na borda
        const tr = vnoise(x * 3.2, y * 3.2, 73);
        if (tr > 0.34) return ramp(MOSS, 0.1 + 0.3 * tr, X, Y, 1);
        return ramp(ROCK, 0.18, X, Y, 1);
      }
    }
    if (r < R_PLAT) return platPix(x, y, r, X, Y);
    const wx = wallX(y), ny = northY(x), sy = southY(x);
    const inCanyon = Math.abs(x) < wx && y > ny && y < sy;
    if (inCanyon) {
      if (inWater(x, y)) return waterPix(x, y, r, X, Y);
      return bankPix(x, y, X, Y);
    }
    // paredes
    let h, wet = 0, lit = 0;
    if (y <= ny) {
      h = ny - y;
      lit = 0.14 * Math.exp(-Math.pow(x / 9, 2)) * smooth(-(y + 22) / 12);   // faixa de luz que desce do céu
      // beira da cascata: pedra molhada ao redor dos filetes
      for (const k of STREAM_KEYS) {
        const s = STREAMS[k];
        if (y > s.y0 - 0.5 && y < s.y1 + 0.5 && x > s.x0 - 0.9 && x < s.x1 + 0.9) wet = Math.max(wet, 0.7);
      }
      // ressalto onde o topo se divide
      if (Math.abs(x) < 10 && y > SPLIT_Y - 0.9 && y < SPLIT_Y + 0.35) {
        const t = (y - (SPLIT_Y - 0.9)) / 1.25;
        if (t < 0.28) return ramp(ROCK, 0.7 + 0.2 * (vnoise(x * 3, 1, 81)), X, Y, 1);
        if (t > 0.78) return ramp(ROCK, 0.08, X, Y, 1);
      }
      // a beira lá em cima
      if (Math.abs(x) < 7 && y < LIP_Y && y > LIP_Y - 1.1) {
        const t = (LIP_Y - y) / 1.1;
        wet = 0.9;
        if (t < 0.25) return ramp(FOAM, 0.2 + 0.3 * vnoise(x * 4, 1, 82), X, Y, 1);
      }
    } else if (Math.abs(x) >= wx) {
      h = Math.abs(x) - wx;
      lit = -0.06 * Math.min(h, 4) / 4;
      if (inWater(x, y)) wet = 0.5;
    } else {
      h = y - sy;
      lit = -0.12;
    }
    // sombra funda junto ao chão do desfiladeiro
    const base = Math.min(h, 1.2);
    let c = rockPix(x, y, h, X, Y, wet, lit - 0.1 * (1 - base / 1.2));
    return c;
  }

  /* ---------------- samambaias e galhos pendurados (carimbos) ---------------- */
  function stampFern(arr, X, Y, len, dir, seed, col, col2) {
    const R = rng(seed);
    const n = len;
    for (let i = 0; i < n; i++) {
      const u = i / n, px = X + Math.round(dir * Math.sin(u * 1.6) * len * 0.45), py = Y - Math.round(u * len * 0.9);
      if (px < 0 || py < 0 || px >= SW || py >= SH) continue;
      arr[py * SW + px] = col;
      const lw = Math.round((1 - u) * 3 + 1);
      for (let k = 1; k <= lw; k++) {
        const ax = px - k, bx = px + k, yy = py + (k > 1 ? 1 : 0);
        if (R() < 0.85 && ax >= 0 && yy < SH) arr[yy * SW + ax] = col2;
        if (R() < 0.85 && bx < SW && yy < SH) arr[yy * SW + bx] = col2;
      }
    }
  }
  function plantsPass(arr) {
    const R = rng(1234);
    const greens = [hexPk('#173323'), hexPk('#214530'), hexPk('#325f3e'), hexPk('#4c7e4c')];
    for (let i = 0; i < 90; i++) {
      // ao longo do pé das paredes e das margens do rio
      let x, y;
      const side = R();
      if (side < 0.4) { x = (R() < 0.5 ? -1 : 1) * (wallX(0) - 0.4 - R() * 0.6); y = lerp(-14, 13, R()); }
      else if (side < 0.7) { x = lerp(-13.5, 13.5, R()); y = northY(x) + 0.15 + R() * 0.3; }
      else { x = lerp(-13, 13, R()); y = southY(x) - 0.2 - R() * 0.8; }
      if (inWater(x, y) || Math.hypot(x, y) < R_PLAT + 0.2) continue;
      const X = Math.round((x - X0) * CPT), Y = Math.round((y - Y0) * CPT);
      stampFern(arr, X, Y, 6 + Math.floor(R() * 9), R() < 0.5 ? -1 : 1, 500 + i, greens[1 + Math.floor(R() * 2)], greens[2 + Math.floor(R() * 2)]);
    }
    // trepadeiras pendentes nas paredes laterais e na do fundo
    for (let i = 0; i < 60; i++) {
      let x, y;
      if (i % 3 === 0) { x = (R() < 0.5 ? -1 : 1) * (wallX(0) + 0.3 + R() * 3); y = lerp(-30, 8, R()); }
      else { x = lerp(-15, 15, R()); y = northY(x) - 0.5 - R() * 12; if (Math.abs(x) < 9 && y > LIP_Y - 1 && y < SPLIT_Y + 6) continue; }
      const X = Math.round((x - X0) * CPT), Y = Math.round((y - Y0) * CPT), len = 12 + Math.floor(R() * 28);
      const sw = (R() - 0.5) * 3;
      for (let k = 0; k < len; k++) {
        const px = X + Math.round(Math.sin(k * 0.3 + i) * 1.4 + sw * k / len), py = Y + k;
        if (px < 1 || py < 0 || px >= SW - 1 || py >= SH) continue;
        arr[py * SW + px] = greens[k % 7 === 0 ? 3 : 1];
        if (k % 4 === 2) arr[py * SW + px + (i & 1 ? 1 : -1)] = greens[2];
      }
    }
  }

  let SCENE = null, sceneSt = null;
  function sceneSteps() {
    if (SCENE || sceneSt) return [];
    const st = sceneSt = { a: new Uint32Array(SW * SH) };
    const steps = [], N = 40;
    for (let s = 0; s < N; s++) {
      steps.push(() => {
        const Ya = Math.floor(SH * s / N), Yb = Math.floor(SH * (s + 1) / N), arr = st.a;
        for (let Y = Ya; Y < Yb; Y++) for (let X = 0; X < SW; X++) arr[Y * SW + X] = scenePix(X, Y);
      });
    }
    steps.push(() => plantsPass(st.a));
    steps.push(() => { SCENE = { c: toCanvas(st.a, SW, SH), at: performance.now() }; sceneSt = null; });
    return steps;
  }
  const sceneReady = () => !!SCENE;
  function sceneOf() {
    if (!SCENE) { sceneSt = null; for (const f of sceneSteps()) f(); }
    return SCENE;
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
  /** Cena inteira: fundo escuro, depois a rasterização (com um fade curto quando pronta). */
  function drawScene(ctx, ax, ay, ts) {
    const cam = G.Camera;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#05090d';
    ctx.fillRect(cam.left() - 10, cam.top() - 10, cam.w + 20, cam.h + 20);
    if (SCENE) {
      const ox = Math.round((ax + X0 * ts) / PX) * PX, oy = Math.round((ay + Y0 * ts) / PX) * PX;
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = clamp((performance.now() - SCENE.at) / 600, 0, 1);
      blitClip(ctx, SCENE.c, ox, oy);
    }
    ctx.restore();
  }

  /* ---------------- texturas dos filetes ---------------- */
  const TH = 128;                                // altura (células) do ladrilho vertical
  const FLOWP = pal(['#0f3a4d', '#175a70', '#238096', '#3aa2b4', '#6ec6d0', '#b5e6ea', '#effafb']);
  const ICEP = pal(['#173c63', '#22608f', '#3a8cbc', '#6cbbdb', '#a8dcee', '#dff5fc', '#ffffff']);
  const TEXC = {};
  /** Valor 0..1 periódico em Y (ladrilho de TH células). */
  function pv(f, Y, X) {
    const a = f(X, Y), b = f(X, Y - TH);
    return lerp(a, b, Y / TH);
  }
  function streamTex(key) {
    if (TEXC[key]) return TEXC[key];
    const s = STREAMS[key], wc = Math.round((s.x1 - s.x0) * CPT), hc = Math.round((s.y1 - s.y0) * CPT);
    const seed = 90 + STREAM_KEYS.indexOf(key) * 7;
    const flow = new Uint32Array(wc * TH), ice = new Uint32Array(wc * TH);
    const fa = (X, Y) => vnoise(X * 0.16 + seed, Y * 0.022, seed) * 0.6 + vnoise(X * 0.45 + seed, Y * 0.05, seed + 1) * 0.4;
    const fb = (X, Y) => vnoise(X * 0.9 + seed * 2, Y * 0.04, seed + 2);
    for (let Y = 0; Y < TH; Y++) for (let X = 0; X < wc; X++) {
      const ed = Math.min(X, wc - 1 - X);
      const rag = 4 + 9 * vnoise(Y * 0.07 + seed, X < wc / 2 ? 1 : 7, seed + 3) + 3 * (vnoise(Y * 0.4, X < wc / 2 ? 2 : 8, seed + 4) - 0.5);
      let al = ed < rag ? (bay(X, Y) < (ed / rag) * 1.1 ? 1 : 0) : 1;
      if (!al) continue;
      const a = pv(fa, Y, X), b = pv(fb, Y, X);
      // água corrente: veios compridos, filetes brancos e gaps escuros
      let lvl = 0.3 + 0.55 * a + 0.2 * (b - 0.5);
      if (b > 0.74) lvl += 0.35;
      if (a < 0.28) lvl -= 0.16;
      lvl += (ed < rag + 2 ? 0.18 : 0);
      flow[Y * wc + X] = ramp(FLOWP, lvl, X, Y, 0.9);
      // água congelada: blocos facetados com cortes horizontais
      const band = Math.floor(Y / 9), cut = hash(band, Math.floor(X / 7), seed + 5);
      let il = 0.2 + 0.62 * a + 0.22 * (b - 0.5);
      if (cut > 0.88 && Y % 9 === 0) il = 0.98;
      else if (cut < 0.1 && Y % 9 < 2) il -= 0.2;
      if (X % 11 === 3) il += 0.2;
      if (b > 0.8) il += 0.3;
      ice[Y * wc + X] = ramp(ICEP, il, X, Y, 0.55);
    }
    const o = { wc, hc, flow: toCanvas(flow, wc, TH), ice: toCanvas(ice, wc, TH), buf: mk(wc, hc) };
    o.g = o.buf.getContext('2d');
    TEXC[key] = o;
    return o;
  }
  function streamSteps() { return STREAM_KEYS.map(k => () => streamTex(k)); }

  /** Desenha o filete `k` com deslocamento `off` (células), mistura de gelo `fz` 0..1, varredura de luz `sw` (0..1 ao longo)
   *  e opacidade `a`. A água só desce quando `off` aumenta. */
  function drawStream(ctx, ax, ay, ts, k, o) {
    const s = STREAMS[k], t = streamTex(k), g = t.g, wc = t.wc, hc = t.hc;
    const ox = Math.round((ax + s.x0 * ts) / PX) * PX, oy = Math.round((ay + s.y0 * ts) / PX) * PX;
    const cam = G.Camera;
    if (ox > cam.left() + cam.w + 16 || ox + wc * PX < cam.left() - 16 || oy > cam.top() + cam.h + 16 || oy + hc * PX < cam.top() - 16) return;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, wc, hc);
    const off = ((Math.round(o.off) % TH) + TH) % TH;
    // linhas de TH em TH, repetindo o ladrilho (a água desce: o ladrilho sobe no desenho)
    for (let y = off - TH; y < hc; y += TH) g.drawImage(t.flow, 0, y);
    g.globalCompositeOperation = 'source-over';
    if (o.fz > 0.01) {
      g.globalAlpha = clamp(o.fz, 0, 1);
      for (let y = off - TH; y < hc; y += TH) g.drawImage(t.ice, 0, y);
      g.globalAlpha = 1;
    }
    // escurece o pé e o alto (a água sai e entra na névoa)
    g.globalCompositeOperation = 'source-atop';
    const fadeTop = 12, fadeBot = 26;
    for (let i = 0; i < fadeBot; i += 2) {
      g.fillStyle = `rgba(8,26,36,${(0.5 * (1 - i / fadeBot)).toFixed(2)})`;
      g.fillRect(0, hc - 1 - i - 1, wc, 2);
    }
    for (let i = 0; i < fadeTop; i += 2) {
      g.fillStyle = `rgba(8,26,36,${(0.34 * (1 - i / fadeTop)).toFixed(2)})`;
      g.fillRect(0, i, wc, 2);
    }
    // varredura de luz azul
    if (o.sw != null && o.sw >= 0 && o.swA > 0.01) {
      const cy = o.sw * (hc + 30) - 15;
      for (let i = -14; i <= 14; i += 2) {
        const a = o.swA * 0.62 * Math.pow(1 - Math.abs(i) / 15, 1.6);
        g.fillStyle = `rgba(150,215,255,${a.toFixed(3)})`;
        g.fillRect(0, Math.round(cy + i), wc, 2);
      }
    }
    if (o.tint > 0.01) {
      g.fillStyle = `rgba(90,170,255,${(o.tint * 0.2).toFixed(3)})`;
      g.fillRect(0, 0, wc, hc);
    }
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.drawImage(t.buf, ox, oy, wc * PX, hc * PX);
    ctx.restore();
  }

  return {
    CPT, R_ARENA, R_PLAT, RIV_IN, RIV_OUT, FALL_BASE, SPLIT_Y, LIP_Y, SKY_Y, X0, Y0, STREAMS, STREAM_KEYS, LEDGE, TH, TAU, PX,
    WATER, FOAM, ROCK, STONE, MOSS,
    sceneSteps, sceneReady, sceneOf, drawScene, streamSteps, streamTex, drawStream, blitClip, inWater, riverOut, wallX, northY, southY,
    Batch, clamp, lerp, smooth, bump, hash, rng, vnoise, fbm, frac, mk, hexRGB, hexPk, pack, sn, bay, mixPk, toCanvas, pal, ramp
  };
})();
