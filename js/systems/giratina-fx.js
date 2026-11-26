/* ============ giratina-fx.js — cenário em pixel art do Giratina na fenda ============
 * "O Avesso do Mundo". Círculo do Avesso: uma plataforma redonda de obsidiana polida (quase um espelho), com um rebordo de
 * pedra violeta e um fio carmesim. Fica no meio de um céu roxo escuro cortado por faixas de nuvens horizontais que correm
 * em sentidos opostos; no horizonte, uma silhueta de ruínas distantes e, espelhada em baixo dela, a mesma silhueta de
 * cabeça para baixo (o mundo dobrado ao meio).
 * Composição das ruínas (tudo pertence ao MESMO templo, nada está solto):
 *   - um santuário hexagonal: seis vértices a 7,6 tiles do centro, ligados ao centro por seis fios de luz gravados no piso;
 *   - quatro colunas quebradas de pé nos vértices de cima e de baixo (as coberturas da luta, `giratinaPillars`);
 *   - nos vértices da esquerda e da direita ficam só os plintos baixos: as duas colunas que ali estavam flutuam acima deles;
 *   - as vigas (arquitraves) que fechavam o teto pairam acima de cada par de colunas, alinhadas com elas;
 *   - fora da plataforma, oito blocos do mesmo templo (escada, tambores de coluna, arco, pórtico) derivam numa órbita
 *     elíptica regular: os do sul estão de pé e os do norte de cabeça para baixo (o mundo dobrado).
 * Aqui vive o ESTÁTICO ou pré-rasterizado (em células de G.Sprites.PX píxeis, em passos para não travar): céu, silhueta,
 * nuvens, plataforma, saia, as peças das ruínas (com o reflexo pronto) e as colunas de cobertura. O dinâmico (linhas,
 * espelho, cópia elevada, corpo, sombras) vive em giratina-fx2.js. Coordenadas em tiles a partir do centro; y para baixo.
 */
G.GiratinaFX = (() => {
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

  /** Agrupa células por cor/opacidade num Path2D: um fill por grupo (chave inteira: sem montar texto por célula). */
  const COLS = new Map();
  class Batch {
    constructor() { this.m = new Map(); }
    add(color, a, x, y, n, m) {
      const q = Math.round(clamp(a, 0, 1) * 10);
      if (q <= 0) return;
      let ci = COLS.get(color);
      if (ci === undefined) { ci = COLS.size; COLS.set(color, ci); }
      const key = ci * 16 + q;
      let e = this.m.get(key);
      if (!e) { e = { c: color, q: q / 10, p: new Path2D() }; this.m.set(key, e); }
      e.p.rect(sn(x), sn(y), (n || 1) * PX, (m || n || 1) * PX);
    }
    flush(ctx) {
      for (const e of this.m.values()) {
        ctx.fillStyle = e.c;
        ctx.globalAlpha = e.q;
        ctx.fill(e.p);
      }
      this.m.clear();
    }
  }

  /* ---------------- geometria (tiles; y para baixo) ---------------- */
  const CPT = 16;                       // células por tile
  const R_P = 11.0;                     // borda da plataforma
  const THICK = 0.95;                   // espessura vista de baixo
  const R_C = 2.4;                      // círculo central
  const R_V = 7.6;                      // raio do hexágono do santuário
  const HZ = -9.0;                      // linha do horizonte (tiles)
  const X0 = -32, Y0 = -28, TX = 64, TY = 56;
  const SW = TX * CPT, SH = TY * CPT;
  const SPOKE = [0, 1, 2, 3, 4, 5].map(k => k * Math.PI / 3);      // fios de luz: E, SE, SO, O, NO, NE
  const VERT = SPOKE.map(a => [Math.cos(a) * R_V, Math.sin(a) * R_V]);   // vértices do hexágono
  /** Colunas de cobertura 2×2 (tile do canto superior esquerdo): os quatro vértices diagonais do hexágono. */
  const PILLARS = [[3, -7], [-4, -7], [3, 6], [-4, 6]];

  const ST = pal(['#07050f', '#0e0a1c', '#17112b', '#221a3d', '#312753', '#443874', '#5d4f98', '#8576c0', '#aca0dc']);
  const CR = pal(['#2a0610', '#5a0e22', '#8f1634', '#c4244a', '#ee4a68', '#ff9aa8']);
  const SKP = pal(['#04020a', '#08050f', '#0e0a1c', '#160f2e', '#201444', '#2c1858', '#40206a', '#5a2672', '#7e2f78', '#a43c7c']);
  const FLP = pal(['#04030a', '#09060f', '#0f0a1b', '#171028', '#211838', '#2e2250', '#403068']);
  const CLP = pal(['#0c0720', '#150c2e', '#201242', '#2e1a5a', '#44247a', '#6a3490', '#9c4690']);
  const SKY_SIL = pack(5, 3, 12, 255);

  /* ---------------- céu e silhueta do horizonte ---------------- */
  /** Máscara das ruínas distantes: altura em células acima do horizonte, por coluna, mais os recortes dos arcos. */
  const SKH = 150;
  let SKM = null;
  function skyMask() {
    if (SKM) return SKM;
    SKM = new Uint8Array(SW * SKH);
    const rnd = rng(77);
    const rect = (x0, x1, h0, h1) => { for (let x = Math.max(0, x0); x < Math.min(SW, x1); x++) for (let y = Math.max(0, h0); y < Math.min(SKH, h1); y++) SKM[y * SW + x] = 1; };
    const hole = (x0, x1, h0, h1) => { for (let x = Math.max(0, x0); x < Math.min(SW, x1); x++) for (let y = Math.max(0, h0); y < Math.min(SKH, h1); y++) SKM[y * SW + x] = 0; };
    let x = 6;
    while (x < SW - 20) {
      const kind = rnd();
      if (kind < 0.3) {                                        // torre quebrada
        const w = 10 + Math.floor(rnd() * 16), h = 60 + Math.floor(rnd() * 80);
        rect(x, x + w, 0, h);
        for (let i = 0; i < w; i++) { const cut = Math.floor(rnd() * 9); hole(x + i, x + i + 1, h - cut, h); }
        if (rnd() < 0.6) hole(x + 3, x + w - 3, Math.floor(h * 0.45), Math.floor(h * 0.45) + 7);   // janela
        x += w + 4 + Math.floor(rnd() * 26);
      } else if (kind < 0.62) {                                // colunata com viga (partes faltando)
        const n = 4 + Math.floor(rnd() * 4), h = 46 + Math.floor(rnd() * 40), gap = 11;
        for (let i = 0; i < n; i++) if (rnd() < 0.85) rect(x + i * gap, x + i * gap + 4, 0, h - Math.floor(rnd() * (i % 3 ? 14 : 0)));
        for (let i = 0; i < n - 1; i++) if (rnd() < 0.75) rect(x + i * gap, x + (i + 1) * gap + 4, h, h + 5);
        x += n * gap + 6 + Math.floor(rnd() * 24);
      } else if (kind < 0.84) {                                // arco
        const r = 16 + Math.floor(rnd() * 10), pw = 7, h = 34 + Math.floor(rnd() * 22);
        rect(x, x + pw, 0, h); rect(x + pw + 2 * r, x + 2 * pw + 2 * r, 0, h);
        for (let ix = 0; ix < 2 * r + 2 * pw; ix++) {
          const dx = ix - (r + pw), d = Math.sqrt(Math.max(0, (r + pw) * (r + pw) - dx * dx)), ho = h + Math.floor(d * 0.78);
          const hi = h + Math.floor(Math.sqrt(Math.max(0, r * r - dx * dx)) * 0.78);
          if (Math.abs(dx) <= r + pw) { rect(x + ix, x + ix + 1, h, ho); if (Math.abs(dx) < r) hole(x + ix, x + ix + 1, h, hi); }
        }
        x += 2 * (r + pw) + 8 + Math.floor(rnd() * 30);
      } else {                                                 // muro baixo com ameias
        const w = 30 + Math.floor(rnd() * 40), h = 22 + Math.floor(rnd() * 14);
        rect(x, x + w, 0, h);
        for (let i = 0; i < w; i += 8) hole(x + i + 3, x + i + 7, h - 5, h);
        x += w + 6 + Math.floor(rnd() * 20);
      }
    }
    return SKM;
  }
  /** Brilho do céu em função da distância ao horizonte (tiles). */
  const skyLvl = d => 0.08 + 0.66 * Math.exp(-(d * d) / (2 * 4.6 * 4.6)) + 0.1 * Math.exp(-(d * d) / (2 * 14 * 14));
  const GRAD = [];
  function skyPix(x, y, X, Y) {
    const d = y - HZ, ad = Math.abs(d);
    let l = skyLvl(ad);
    // bandas quantizadas: cada faixa de 5 células ganha um pequeno desvio, como o céu "listrado" da referência
    const band = Math.floor(Y / 5);
    l += (hash(band, 0, 601) - 0.5) * 0.045 * (0.4 + l);
    // clareamento sutil perto do centro horizontal
    l += 0.06 * Math.exp(-(x * x) / (2 * 18 * 18)) * Math.exp(-(ad * ad) / (2 * 6 * 6));
    // silhueta: acima do horizonte de pé, abaixo espelhada (de cabeça para baixo)
    const hh = Math.floor(ad * CPT);
    if (hh >= 0 && hh < SKH && SKM && SKM[hh * SW + X]) {
      const edge = hh + 1 < SKH && !SKM[(hh + 1) * SW + X] || (X > 0 && !SKM[hh * SW + X - 1]);
      return edge ? ramp(SKP, 0.36 + 0.3 * skyLvl(ad), X, Y, 0.5) : SKY_SIL;
    }
    return ramp(SKP, l, X, Y, 0.85);
  }
  let SKY = null, SKBUF = null;
  function skyRows(y0, y1) {
    if (!SKBUF) return;
    skyMask();
    for (let Y = y0; Y < y1; Y++) for (let X = 0; X < SW; X++) {
      const x = X0 + (X + 0.5) / CPT, y = Y0 + (Y + 0.5) / CPT;
      SKBUF[Y * SW + X] = skyPix(x, y, X, Y);
    }
  }

  /* ---------------- nuvens (faixas horizontais, tileáveis em x) ---------------- */
  const CW = 640, CH = 112;
  const CLOUD = [
    { dy: HZ - 7.2, seed: 811, thr: 0.5, sx: 0.016, a: 0.9 },
    { dy: HZ - 2.4, seed: 823, thr: 0.46, sx: 0.02, a: 1 },
    { dy: HZ + 2.6, seed: 837, thr: 0.46, sx: 0.019, a: 1 },
    { dy: HZ + 7.4, seed: 851, thr: 0.52, sx: 0.015, a: 0.9 }
  ];
  const CT = [null, null, null, null];
  function cloudGen(k) {
    const P = CLOUD[k], buf = new Uint32Array(CW * CH);
    const f = (x, y) => fbm(x * P.sx, y * 0.075, P.seed);
    for (let Y = 0; Y < CH; Y++) for (let X = 0; X < CW; X++) {
      const u = X / CW;
      const n = (1 - u) * f(X, Y) + u * f(X - CW, Y);           // emenda no fim: a textura se repete sem costura
      const v = (Y / CH - 0.5) * 2, env = 1 - Math.pow(Math.abs(v), 1.7);
      const d = (n - P.thr) * 3.2 * env + (env - 0.5) * 0.18;
      if (d <= 0.02 + (bay(X, Y) - 0.5) * 0.05) continue;
      // corpo escuro, borda de cima iluminada pelo horizonte (carmesim)
      const above = Y > 0 && (() => { const n2 = (1 - u) * f(X, Y - 3) + u * f(X - CW, Y - 3); const d2 = (n2 - P.thr) * 3.2 * (1 - Math.pow(Math.abs(((Y - 3) / CH - 0.5) * 2), 1.7)); return d2 <= 0.02; })();
      let l = 0.18 + clamp(d, 0, 1) * 0.16 + (k === 1 || k === 2 ? 0.1 : 0);
      if (above) l += 0.36;
      buf[Y * CW + X] = ramp(CLP, l, X, Y, 0.7);
    }
    return toCanvas(buf, CW, CH);
  }

  /* ---------------- plataforma ---------------- */
  const PXO = -12.5, PYO = -11.7, PW = 25 * CPT, PH = 25 * CPT;       // origem e tamanho (células) do canvas da plataforma
  function skirtPix(x, y, X, Y) {
    const edge = Math.sqrt(Math.max(0, R_P * R_P - x * x));
    const d = clamp((y - edge) / THICK, 0, 1);
    let l = 0.5 - 0.42 * d + (hash(X, Y, 651) - 0.5) * 0.05;
    if (frac(x / 1.7 + 0.2) < 0.045) l -= 0.18;
    if (d > 0.48 && d < 0.56) l += 0.12;
    return ramp(ST, l * 0.62, X, Y, 0.55);
  }
  function platPix(x, y, r, X, Y) {
    const a = Math.atan2(y, x);
    const nl = (-x - y) / (Math.max(0.01, r) * 1.414);                  // luz vinda do canto superior esquerdo
    const nz = (fbm(x * 1.5, y * 1.5, 641) - 0.5) * 0.12 + (hash(X, Y, 643) - 0.5) * 0.04;
    if (r > R_P - 0.07) return nl > 0 ? ST[8] : ST[2];
    if (r > 10.22) {
      // rebordo: blocos de pedra violeta, juntas a cada 10° e biselado de luz
      let l = 0.5 + nz + 0.16 * nl;
      const sa = frac(a / TAU * 36 + 0.5);
      if (sa < 0.03 || sa > 0.985) l -= 0.24;
      if (r > R_P - 0.14) l += 0.14;
      if (r < 10.3) l -= 0.1;
      return ramp(ST, l, X, Y, 0.7);
    }
    if (r > 10.02) {
      // fio carmesim (traços, com vãos)
      const seg = frac(a / TAU * 72);
      return seg < 0.7 ? ramp(CR, 0.34 + 0.18 * hash(Math.floor(a / TAU * 72), 0, 661), X, Y, 0.4) : ramp(ST, 0.12, X, Y, 0.4);
    }
    // plintos baixos nos vértices vazios (esquerda e direita): onde as colunas estavam
    for (const v of [VERT[0], VERT[3]]) {
      const px = x - v[0], py = y - v[1], d = Math.hypot(px, py);
      if (d < 1.12) {
        let l = 0.46 + nz + 0.14 * ((-px - py) / Math.max(0.05, d * 1.414));
        if (d > 1.0) l = 0.2 + 0.1 * (px + py < 0 ? 1 : 0);
        else if (d > 0.94) l += 0.16;
        else if (d < 0.7) { l = 0.2 + nz; if (d > 0.62) l = 0.34; if (d < 0.16) l = 0.5; }
        return ramp(ST, l, X, Y, 0.7);
      }
    }
    // piso de obsidiana polida: quase liso; só reflexos largos e riscos raros
    let l = 0.3 + nz * 0.8 + 0.05 * nl;
    l += 0.075 * Math.max(0, Math.sin((x * 0.7 + y * 1.1) * 0.9)) * Math.exp(-(r * r) / (2 * 9 * 9));
    l += 0.055 * Math.exp(-Math.pow((y + 2.6) / 0.32, 2)) + 0.04 * Math.exp(-Math.pow((y - 3.1) / 0.24, 2));
    if (hash(X, Y, 663) > 0.9992) l += 0.3;
    return ramp(FLP, l, X, Y, 0.75);
  }
  let PLAT = null, PLCOPY = null;
  function platGen() {
    const buf = new Uint32Array(PW * PH);
    for (let Y = 0; Y < PH; Y++) for (let X = 0; X < PW; X++) {
      const x = PXO + (X + 0.5) / CPT, y = PYO + (Y + 0.5) / CPT, r = Math.hypot(x, y);
      if (r <= R_P) buf[Y * PW + X] = platPix(x, y, r, X, Y);
      else if (y > 0 && Math.hypot(x, y - THICK) <= R_P) buf[Y * PW + X] = skirtPix(x, y, X, Y);
    }
    PLAT = toCanvas(buf, PW, PH);
    // cópia invertida (a "arena do avesso"): de cabeça para baixo, tingida de violeta e carmesim, com o rebordo aceso
    const c = mk(PW, PH), g = c.getContext('2d');
    g.save(); g.translate(0, PH); g.scale(1, -1); g.drawImage(PLAT, 0, 0); g.restore();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(58,22,96,0.6)'; g.fillRect(0, 0, PW, PH);
    g.fillStyle = 'rgba(190,40,90,0.1)'; g.fillRect(0, 0, PW, PH);
    PLCOPY = c;
  }

  /* ---------------- pintor de pedra (para as ruínas) ---------------- */
  class Buf {
    constructor(w, h) { this.w = w; this.h = h; this.a = new Uint32Array(w * h); }
    set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = c; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.a[y * this.w + x] : 0; }
    clear(x, y) { this.set(x, y, 0); }
    canvas() { return toCanvas(this.a, this.w, this.h); }
  }
  const S = (l, x, y, sp) => ramp(ST, l, x, y, sp == null ? 0.8 : sp);
  /** Caixa de pedra: tampo claro (d células) e frente com juntas. o: { j: junta, seed, lit }. */
  function box(b, x0, y0, x1, y1, d, o) {
    o = o || {};
    const seed = o.seed || 1, lit = o.lit == null ? 0 : o.lit;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let l;
      if (y < y0 + d) {
        l = 0.66 + lit + (hash(x, y, seed) - 0.5) * 0.07;
        if (y === y0) l += 0.1;
      } else {
        const v = (y - y0 - d) / Math.max(1, y1 - y0 - d + 1);
        l = 0.42 + lit - 0.2 * v + (hash(x, y, seed + 1) - 0.5) * 0.06;
        if (o.j) {
          const row = Math.floor((y - y0 - d) / o.j), off = (row & 1) ? o.j : 0;
          if ((y - y0 - d) % o.j === 0) l -= 0.14;
          if ((x - x0 + off) % (o.j * 2) === 0) l -= 0.12;
        }
      }
      if (x === x0) l += 0.12; else if (x === x1) l -= 0.14;
      if (y === y1) l -= 0.1;
      b.set(x, y, S(l, x, y));
    }
  }
  /** Fuste de coluna canelado (cilindro iluminado à esquerda), com juntas dos tambores. */
  function shaft(b, cx, y0, y1, w, seed, jag) {
    const x0 = cx - (w >> 1);
    for (let x = x0; x < x0 + w; x++) {
      const top = y0 + (jag ? Math.floor(jag * (0.5 + 0.5 * Math.sin(x * 1.9 + seed) * (hash(x, 0, seed) > 0.4 ? 1 : 0.3))) : 0);
      for (let y = top; y <= y1; y++) {
        const u = (x - x0 + 0.5) / w * 2 - 1;
        let l = 0.2 + 0.58 * Math.max(0, Math.cos((u + 0.42) * 1.25));
        if (((x - x0) & 3) === 0 && x > x0 && x < x0 + w - 1) l -= 0.1;
        if (x === x0) l += 0.12; else if (x === x0 + w - 1) l -= 0.1;
        if ((y - y0) % 12 === 0) l -= 0.1;
        l += (hash(x, y, seed) - 0.5) * 0.07;
        b.set(x, y, S(l, x, y));
      }
    }
  }
  /** Meandro grego gravado num friso. */
  const FRET = ['########', '#.......', '#.#####.', '#.#...#.', '#.#.#.#.', '#...#...'];
  function fret(b, x0, y0, x1, y1, rep) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = (x - x0) % 8, py = Math.min(5, Math.floor((y - y0) * 6 / Math.max(1, y1 - y0 + 1)));
      if (FRET[py][px] === '#') { const c = b.get(x, y); if (c) b.set(x, y, S(0.14 + (hash(x, y, 9) - 0.5) * 0.05, x, y, 0.4)); }
      else if (FRET[Math.max(0, py - 1)][px] === '#' && c0(b, x, y)) b.set(x, y, S(0.6, x, y, 0.4));
    }
    void rep;
  }
  const c0 = (b, x, y) => !!b.get(x, y);
  /** Runa carmesim minúscula (3×3). */
  function rune(b, x, y, k) {
    const P = [[1, 1, 1, 0, 1, 0, 1, 1, 1], [0, 1, 0, 1, 1, 1, 0, 1, 0], [1, 0, 1, 0, 1, 0, 1, 0, 1], [1, 1, 0, 0, 1, 1, 0, 1, 0]][k % 4];
    for (let i = 0; i < 9; i++) if (P[i]) b.set(x + (i % 3), y + ((i / 3) | 0), CR[3 + ((i + k) & 1)]);
  }
  /** Fragmento de rocha pendurado sob um bloco (a "ilha"): afunila para baixo e acende carmesim na ponta. */
  function rock(b, cx, y0, w, depth, seed) {
    for (let y = 0; y < depth; y++) {
      const t = y / depth, hw = Math.max(1, Math.floor((w / 2) * Math.pow(1 - t, 0.78) * (0.82 + 0.34 * hash(y >> 1, 0, seed))));
      for (let x = -hw; x <= hw; x++) {
        let l = 0.3 - 0.18 * t + 0.14 * (-x / Math.max(1, hw)) + (hash(cx + x, y0 + y, seed) - 0.5) * 0.08;
        if (Math.abs(x) >= hw - 1) l -= 0.1;
        if (y > depth - 7 && hash(cx + x, y, seed + 3) > 0.55) { b.set(cx + x, y0 + y, CR[1 + (hash(x, y, 5) > 0.7 ? 1 : 0)]); continue; }
        b.set(cx + x, y0 + y, S(l, cx + x, y0 + y, 0.9));
      }
    }
  }
  /** Capitel e base de uma coluna (blocos mais largos). */
  function colAssembly(b, cx, yTop, yBot, w, seed, broken) {
    const base = yBot - 6, cap = yTop;
    shaft(b, cx, cap + (broken ? 0 : 7), base, w, seed, broken ? 8 : 0);
    box(b, cx - (w >> 1) - 3, base, cx + (w >> 1) + 2, yBot, 2, { seed: seed + 5, j: 0 });
    if (!broken) box(b, cx - (w >> 1) - 3, cap, cx + (w >> 1) + 2, cap + 7, 3, { seed: seed + 7 });
  }

  /** Cada sprite: { c, W, H, ax, ay (âncora = base central), refl }. */
  function finish(b, ax, ay) {
    const c = b.canvas(), W = b.w, H = b.h;
    // reflexo: versão de cabeça para baixo, tingida e desvanecida para longe do ponto de contato
    const r = mk(W, H), g = r.getContext('2d');
    g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(c, 0, 0); g.restore();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(118,50,150,0.5)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(210,50,100,0.12)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0.15)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    return { c, W, H, ax, ay, refl: r };
  }

  const SPR = {};
  /** Coluna de cobertura (de pé, quebrada): plinto 2×2 com friso, fuste e fragmentos caídos. v 0 = alta, 1 = baixa. */
  function pillarGen(v) {
    const W = 44, H = v ? 62 : 80, b = new Buf(W, H), cx = 22, seed = 900 + v * 17;
    // plinto (duas camadas) e friso com meandro
    box(b, 3, H - 16, W - 4, H - 1, 6, { seed, j: 7 });
    fret(b, 5, H - 9, W - 6, H - 3);
    box(b, 7, H - 24, W - 8, H - 15, 4, { seed: seed + 1 });
    // fuste quebrado, mais alto no norte
    shaft(b, cx, 8, H - 24, 20, seed + 2, 9);
    // capitel que sobrou: um tambor partido no alto e uma lasca caída ao pé
    box(b, cx - 8, 2, cx + 7, 11, 3, { seed: seed + 3 });
    for (let x = cx - 8; x <= cx + 7; x++) if (hash(x, 3, seed) > 0.55) for (let y = 2; y < 2 + Math.floor(hash(x, 4, seed) * 5); y++) b.clear(x, y);
    box(b, 3, H - 10, 11, H - 5, 2, { seed: seed + 4 });            // tambor caído
    rune(b, cx - 1, H - 20, 0);
    return finish(b, cx, H - 1);
  }
  function columnGen() {
    const W = 36, H = 92, b = new Buf(W, H), cx = 18;
    colAssembly(b, cx, 3, H - 4, 18, 940, false);
    box(b, cx - 12, 0, cx + 11, 3, 1, { seed: 941 });
    rune(b, cx - 1, 26, 1); rune(b, cx - 1, 58, 2);
    return finish(b, cx, (H / 2) | 0);
  }
  function lintelGen(v) {
    const W = v ? 62 : 118, H = 30, b = new Buf(W, H);
    box(b, 2, 4, W - 3, H - 3, 6, { seed: 950 + v, j: 9 });
    fret(b, 4, 15, W - 5, 24);
    box(b, 0, 0, W - 1, 6, 2, { seed: 952 + v });                       // cornija
    // pontas quebradas
    for (let y = 0; y < H; y++) {
      const c1 = Math.floor(hash(y >> 1, 1, 955 + v) * 7), c2 = Math.floor(hash(y >> 1, 2, 955 + v) * 7);
      for (let x = 0; x < c1; x++) b.clear(x, y);
      for (let x = 0; x < c2; x++) b.clear(W - 1 - x, y);
    }
    rune(b, (W >> 1) - 1, 11, 3);
    return finish(b, W >> 1, H >> 1);
  }
  function drumsGen() {
    const W = 66, H = 84, b = new Buf(W, H), cx = 33;
    rock(b, cx, 40, 60, 44, 970);
    box(b, 4, 32, W - 5, 46, 6, { seed: 971, j: 8 });                    // laje
    shaft(b, cx - 8, 6, 33, 20, 972, 7);
    box(b, cx - 20, 24, cx + 5, 33, 3, { seed: 973 });
    box(b, cx + 8, 20, cx + 24, 33, 3, { seed: 974 });                    // tambor tombado ao lado
    rune(b, cx - 9, 27, 1);
    return finish(b, cx, 46);
  }
  function stairsGen() {
    const W = 96, H = 84, b = new Buf(W, H);
    rock(b, 48, 42, 88, 42, 980);
    for (let i = 0; i < 4; i++) box(b, 4 + i * 4, 34 - i * 7, W - 5 - (i ? i * 3 : 0), 45 - i * 3 - (i ? 4 : 0), 5, { seed: 981 + i, j: 8 });
    fret(b, 8, 40, W - 10, 44);
    box(b, W - 30, 6, W - 12, 18, 3, { seed: 990 });
    rune(b, 24, 38, 0);
    return finish(b, 48, 46);
  }
  function archGen() {
    const W = 104, H = 118, b = new Buf(W, H);
    rock(b, 52, 68, 90, 50, 995);
    box(b, 2, 58, W - 3, 70, 5, { seed: 996, j: 8 });                    // base
    box(b, 8, 28, 22, 59, 3, { seed: 997, j: 8 });                       // pilares
    box(b, W - 23, 28, W - 9, 59, 3, { seed: 998, j: 8 });
    // arco de aduelas: anel entre r=22 e r=31 acima da linha dos pilares, com um pedaço faltando à direita
    const cx = 52, cy = 30;
    for (let y = 0; y <= cy; y++) for (let x = 6; x < W - 6; x++) {
      const dx = x - cx, dy = cy - y, r = Math.hypot(dx, dy * 1.05);
      if (r < 24 || r > 33) continue;
      const ang = Math.atan2(dy, dx);
      if (ang < 0.45 && ang > 0.12 && dx > 0) continue;                 // quebrado
      let l = 0.5 + 0.2 * (-dx / 33) - 0.1 * (r - 24) / 9 + (hash(x, y, 999) - 0.5) * 0.06;
      const seg = frac(ang / (Math.PI / 11));
      if (seg < 0.07) l -= 0.18;
      if (r < 25) l += 0.1;
      b.set(x, y, S(l, x, y));
    }
    box(b, cx - 5, 0, cx + 4, 7, 2, { seed: 1000, lit: 0.1 });            // pedra-chave
    rune(b, cx - 1, 11, 2);
    return finish(b, 52, 70);
  }
  function gateGen() {
    const W = 112, H = 96, b = new Buf(W, H);
    rock(b, 56, 52, 100, 44, 1010);
    box(b, 4, 46, W - 5, 58, 5, { seed: 1011, j: 8 });
    colAssembly(b, 24, 14, 47, 14, 1012, false);
    colAssembly(b, W - 25, 22, 47, 14, 1013, true);
    box(b, 8, 4, W - 20, 17, 4, { seed: 1014, j: 9 });
    fret(b, 12, 10, W - 24, 16);
    rune(b, 52, 8, 3);
    return finish(b, 56, 58);
  }

  /* ---------------- as ruínas flutuantes ---------------- */
  /** type → sprite; (x,y) plano em tiles; el = altura em tiles; inv = de cabeça para baixo; sc = tamanho (perspectiva). */
  const FRAGS = [
    // santuário: colunas que saíram dos plintos (E, O) e vigas que fechavam o teto, alinhadas com as colunas de baixo/cima
    { k: 'column', x: R_V, y: 0, el: 3.4, inv: false, sc: 1, grp: 0 },
    { k: 'column', x: -R_V, y: 0, el: 2.6, inv: true, sc: 1, grp: 0 },
    { k: 'lintel0', x: 0, y: -6.55, el: 5.6, inv: false, sc: 1, grp: 0 },
    { k: 'lintel1', x: -3.4, y: 6.55, el: 4.6, inv: true, sc: 1, grp: 0 },
    { k: 'lintel1', x: 3.4, y: 6.55, el: 5.5, inv: true, sc: 1, grp: 0 },
    // órbita elíptica regular (ang em graus): sul de pé, norte de cabeça para baixo
    { k: 'stairs', ang: 12, el: 1.7, inv: false, sc: 1.05, grp: 1 },
    { k: 'drums', ang: 48, el: 2.3, inv: false, sc: 1.1, grp: 1 },
    { k: 'arch', ang: 132, el: 2.1, inv: false, sc: 1.1, grp: 1 },
    { k: 'gate', ang: 168, el: 1.9, inv: false, sc: 1.05, grp: 1 },
    { k: 'drums', ang: 192, el: 2.6, inv: true, sc: 0.95, grp: 1 },
    { k: 'stairs', ang: 228, el: 3.0, inv: false, sc: 0.92, grp: 1, swap: true },   // desaparece no reflexo e volta de cabeça para baixo
    { k: 'gate', ang: 312, el: 3.4, inv: true, sc: 0.92, grp: 1 },
    { k: 'arch', ang: 348, el: 2.4, inv: true, sc: 0.95, grp: 1 }
  ];
  const ORB_RX = 16, ORB_RY = 11.5;
  FRAGS.forEach((f, i) => {
    f.i = i;
    if (f.ang != null) { const a = f.ang * Math.PI / 180; f.x = Math.cos(a) * ORB_RX; f.y = Math.sin(a) * ORB_RY; f.th = a; }
    f.ph = hash(i, 3, 1100) * TAU;
  });
  function sprOf(k) {
    if (SPR[k]) return SPR[k];
    if (k === 'column') SPR[k] = columnGen();
    else if (k === 'lintel0') SPR[k] = lintelGen(0);
    else if (k === 'lintel1') SPR[k] = lintelGen(1);
    else if (k === 'drums') SPR[k] = drumsGen();
    else if (k === 'stairs') SPR[k] = stairsGen();
    else if (k === 'arch') SPR[k] = archGen();
    else if (k === 'gate') SPR[k] = gateGen();
    else if (k === 'pillar0') SPR[k] = pillarGen(0);
    else if (k === 'pillar1') SPR[k] = pillarGen(1);
    return SPR[k];
  }
  const KINDS = ['column', 'lintel0', 'lintel1', 'drums', 'stairs', 'arch', 'gate', 'pillar0', 'pillar1'];

  /** Desenha uma ruína: (cx, cy) = centro do ponto de contato/âncora na tela (px do mundo). */
  function drawSprite(ctx, key, cx, cy, o) {
    o = o || {};
    const T = SPR[key];
    if (!T) return;
    const k = PX * (o.sc || 1), w = T.W * k, h = T.H * k, a = o.a == null ? 1 : o.a;
    if (a <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    const img = o.refl ? T.refl : T.c;
    if (o.refl) {
      // o reflexo já vem invertido: a linha de contato (âncora) cai na linha H-1-ay
      ctx.drawImage(img, Math.round(cx - T.ax * k), Math.round(cy - (T.H - 1 - T.ay) * k), w, h);
    } else if (o.inv) {
      // de cabeça para baixo em torno da âncora
      ctx.translate(Math.round(cx), Math.round(cy));
      ctx.scale(1, -1);
      ctx.drawImage(img, Math.round(-T.ax * k), Math.round(-T.ay * k), w, h);
    } else {
      ctx.drawImage(img, Math.round(cx - T.ax * k), Math.round(cy - T.ay * k), w, h);
    }
    ctx.restore();
  }

  /* ---------------- passos de construção ---------------- */
  function sceneSteps() {
    const steps = [], ROWS = 64;
    steps.push(() => { if (SKY || SKBUF) return; SKBUF = new Uint32Array(SW * SH); skyMask(); });
    for (let y0 = 0; y0 < SH; y0 += ROWS) steps.push(() => skyRows(y0, Math.min(SH, y0 + ROWS)));
    steps.push(() => { if (!SKBUF) return; SKY = toCanvas(SKBUF, SW, SH); SKBUF = null; });
    for (let k = 0; k < 4; k++) steps.push(() => { if (!CT[k]) CT[k] = cloudGen(k); });
    steps.push(() => { if (!PLAT) platGen(); });
    for (let i = 0; i < KINDS.length; i += 3) steps.push(() => { for (let j = i; j < Math.min(KINDS.length, i + 3); j++) sprOf(KINDS[j]); });
    return steps;
  }
  const sceneReady = () => !!(SKY && CT[3] && PLAT && SPR.pillar1 && SPR.gate);
  function sceneNow() { for (const s of sceneSteps()) s(); }

  /**
   * Céu: base + 4 faixas de nuvens. o.cloud = deslocamento (tiles) de cada faixa (sinais opostos); o.shear = inclinação
   * horizontal do horizonte (px); o.dim = escurecimento (0..1); o.glow = brilho do horizonte.
   */
  function drawSky(ctx, ax, ay, ts, o) {
    if (!SKY) return;
    o = o || {};
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const sh = o.shear || 0, stripH = 16 * PX;
    // base, em tiras (a inclinação desloca cada tira um pouco: o "mundo errado" do início do giro da câmera)
    const bx = ax + X0 * ts, by = ay + Y0 * ts;
    if (Math.abs(sh) < 0.2) ctx.drawImage(SKY, Math.round(bx), Math.round(by), SW * PX, SH * PX);
    else for (let Y = 0; Y < SH; Y += 16) {
      const yc = (by + (Y + 8) * PX - (ay + HZ * ts)) / ts;
      ctx.drawImage(SKY, 0, Y, SW, 16, Math.round(bx + sh * yc), Math.round(by + Y * PX), SW * PX, stripH);
    }
    // nuvens
    for (let k = 0; k < 4; k++) {
      const T = CT[k];
      if (!T) continue;
      const P = CLOUD[k], w = CW * PX, off = (((o.cloud ? o.cloud[k] : 0) * ts) % w + w) % w;
      ctx.globalAlpha = (o.cloudA == null ? 1 : o.cloudA) * P.a;
      const y = Math.round(ay + P.dy * ts - CH * PX / 2);
      const xEnd = ax + (X0 + TX) * ts;
      for (let x = ax + X0 * ts + off - w; x < xEnd; x += w) ctx.drawImage(T, Math.round(x), y, w, CH * PX);
    }
    ctx.globalAlpha = 1;
    if (o.dim > 0.01) { ctx.fillStyle = `rgba(4,2,10,${clamp(o.dim, 0, 1).toFixed(3)})`; ctx.fillRect(ax + X0 * ts, ay + Y0 * ts, SW * PX, SH * PX); }
    ctx.restore();
  }
  function drawPlat(ctx, ax, ay, ts) {
    if (!PLAT) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(PLAT, Math.round(ax + PXO * ts), Math.round(ay + PYO * ts), PW * PX, PH * PX);
    ctx.restore();
  }
  /** Arena do avesso: a plataforma invertida, elevada `lift` px (mundo). */
  function drawCopy(ctx, ax, ay, ts, lift, a) {
    if (!PLCOPY || a <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    ctx.drawImage(PLCOPY, Math.round(ax + PXO * ts), Math.round(ay + PYO * ts - lift), PW * PX, PH * PX);
    ctx.restore();
  }

  return {
    PX, CPT, TAU, R_P, R_C, R_V, HZ, SPOKE, VERT, PILLARS, FRAGS, ORB_RX, ORB_RY, THICK, PXO, PYO, PW, PH, CLOUD,
    Batch, hash, rng, vnoise, fbm, mk, clamp, lerp, frac, hexRGB, pal, ramp, pack, toCanvas, ST, CR, SKP,
    sceneSteps, sceneReady, sceneNow, drawSky, drawPlat, drawCopy, drawSprite, sprOf
  };
})();
