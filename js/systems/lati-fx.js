/* ============ lati-fx.js — cenário em pixel art de Latios e Latias na fenda ============
 * "Os Guardiões de Altomare". Praça circular de pedra clara no centro de uma cidade de canais:
 * piso de lajes em anéis, medalhão de losangos azuis e rosas, fonte baixa com uma esfera (Soul Dew)
 * e quatro sulcos rasos que levam a água ao canal que contorna a praça. O canal passa sob duas
 * pontes; do outro lado, fachadas coloridas com janelas acesas (ao norte), telhados (ao sul),
 * um campanário, gôndolas, lanternas penduradas e um céu coral e lilás. Tudo em células de G.Sprites.PX
 * píxeis. As peças pesadas (piso, fundo, reflexos) são rasterizadas uma vez; o resto é função do tempo
 * (debugSeek funciona). Criaturas, rastros e brilhos ficam em lati-fx2.js.
 */
G.LatiFX = (() => {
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
    g.addColorStop(0, inner || 'rgba(255,200,140,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,140,100,0.25)');
    g.addColorStop(1, 'rgba(255,120,90,0)');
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
  const CPT = 16;                   // células por tile
  const R_PLAZA = 9.75;             // fim da praça (início da guia do canal)
  const R_CAN0 = 9.95, R_CAN1 = 11.55;
  const R_PROM = 11.75;             // início da calçada externa
  const R_BLD = 12.85;              // frente dos prédios
  const R_FLOOR = 12.9;
  const R_FOUNT = 3.05, R_WATER = 2.5, R_PED = 0.85;
  const CHAN_W = 3, CHAN_S0 = 3.1;  // meia largura (células) e início dos sulcos
  const BR_HALF = 1.45;             // meia largura da ponte (tiles)
  const NPOST = 12;
  const POST_R = 12.1, POST_H = 2.5; // lanternas: raio e altura (tiles)
  /** Quatro bases de pedra (2×2, canto noroeste em tiles do centro): cobertura na luta. */
  const PLINTHS = [[-6, -5], [5, -5], [-6, 4], [5, 4]];

  /* ---------------- paleta ---------------- */
  const STONE = ['#a79a93', '#bcaea3', '#cdbfb1', '#dccfbf', '#e9ddcc', '#f4eadb'].map(hexPk);
  const GROUT = hexPk('#8a7b78'), GROUT2 = hexPk('#6d6164');
  const WATER = ['#12294a', '#1a3d63', '#235480', '#2f6c9b', '#4287b3', '#65a6c9', '#9fcfe0', '#d6f0f4'].map(hexPk);
  const CORAL = hexPk('#f0907a'), LILAC = hexPk('#b093d4');
  const BLUE = hexPk('#3b78d8'), BLUE2 = hexPk('#7fb6ff'), PINK = hexPk('#e978b4'), PINK2 = hexPk('#ffc2e2');
  const BRONZE = hexPk('#c08a4a'), BRONZE2 = hexPk('#e8b66c');
  const WALLS = [
    ['#a8483a', '#e8826c', '#f4a590', '#fcc8b4'], ['#c2a37a', '#f1d7ae', '#f9e8c8', '#fff6e0'],
    ['#6e5a98', '#a98fc9', '#c4aedd', '#dccdf0'], ['#3f7d84', '#6cb0b4', '#8dccc8', '#b4e4dc'],
    ['#b88430', '#e6b457', '#f2cb80', '#fadfa4'], ['#a44560', '#d8728d', '#ea94a8', '#f6b8c6'],
    ['#4f6fa4', '#86a8d8', '#a9c4ea', '#cddcf4']
  ].map(a => a.map(hexPk));
  const SHUTTERS = ['#2f6a7a', '#7a2f4a', '#2c4a6a', '#5a3a6a', '#8a4a2a'].map(hexPk);
  const ROOFS = [['#8c3e30', '#b5543e', '#d4745a'], ['#9a4a4a', '#c2664a', '#e08a68'], ['#5a4a7a', '#7a5a8a', '#9a7aae'], ['#7a3a3a', '#a85a3a', '#c8785a']].map(a => a.map(hexPk));
  const SKY_STOPS = [[-24, '#4c3f8a'], [-21, '#6f5aa6'], [-18.5, '#a77ab0'], [-16.5, '#e08a9c'], [-15, '#f6a68c'], [-13.5, '#fbc794'], [-12, '#fde3b0']]
    .map(([y, h]) => [y, hexRGB(h)]);
  const skyPk = ty => {
    let i = 0;
    while (i < SKY_STOPS.length - 2 && ty > SKY_STOPS[i + 1][0]) i++;
    const a = SKY_STOPS[i], b = SKY_STOPS[i + 1], u = clamp((ty - a[0]) / (b[0] - a[0]), 0, 1);
    return pack(Math.round(lerp(a[1][0], b[1][0], u)), Math.round(lerp(a[1][1], b[1][1], u)), Math.round(lerp(a[1][2], b[1][2], u)), 255);
  };
  const FAR = hexPk('#5d4b8c'), FAR2 = hexPk('#6e5a9e'), FARLIT = hexPk('#ffd88a');

  /* ---------------- fachadas (blocos por x, em tiles) ---------------- */
  let FB = null;
  function blocks() {
    if (FB) return FB;
    const rr = rng(8801);
    FB = [];
    let x = -34;
    while (x < 34) {
      const w = 3.0 + rr() * 1.7;
      const floors = rr() < 0.42 ? 3 : 2;
      FB.push({
        i: FB.length, x0: x, x1: x + w, wall: Math.floor(rr() * WALLS.length), floors,
        Hc: floors === 3 ? 86 : 58, shut: rr() < 0.55, shutC: Math.floor(rr() * SHUTTERS.length), roof: Math.floor(rr() * ROOFS.length),
        awn: rr() < 0.7, awnC: Math.floor(rr() * WALLS.length), balc: rr() < 0.4, flow: rr() < 0.55
      });
      x += w;
    }
    // nunca dois vizinhos da mesma cor
    for (let i = 1; i < FB.length; i++) if (FB[i].wall === FB[i - 1].wall) FB[i].wall = (FB[i].wall + 2) % WALLS.length;
    return FB;
  }
  function blockAt(tx) {
    const B = blocks();
    let lo = 0, hi = B.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (B[m].x0 <= tx) lo = m; else hi = m - 1; }
    return B[lo];
  }

  /** Janelas acesas que cintilam (tiles a partir do centro; y para cima da base da fachada). */
  let WINLIGHTS = [];

  /** Pixel de uma fachada. u,v em células: u a partir da borda esquerda do bloco, v acima da base. */
  function facadePix(b, u, v, uTile, light) {
    const W = WALLS[b.wall];
    const Wc = Math.round((b.x1 - b.x0) * CPT), Hc = b.Hc;
    const n = hash((u >> 1) + b.i * 53, v >> 1, 5);
    let c = W[1 + (n > 0.72 ? 1 : 0) - (n < 0.2 ? 1 : 0)];
    if (n < 0.04) c = W[0];
    // cornija
    if (v >= Hc - 3) return v === Hc - 1 ? hexPk('#fbf1de') : v === Hc - 2 ? hexPk('#e2d3bb') : hexPk('#a99a86');
    if (v >= Hc - 8 && v < Hc - 3) c = mixPk(c, GROUT2, 0.38 - (v - (Hc - 8)) * 0.05);
    // pilastras de quina
    if (u < 2 || u >= Wc - 2) return (((v >> 2) + b.i) & 1) ? W[2] : W[3];
    if (u === 2 || u === Wc - 3) c = mixPk(c, GROUT2, 0.3);
    // sujeira rente à água
    if (v < 4) c = mixPk(c, hexPk('#3a3a5a'), 0.35 - v * 0.07);
    const fi = v < 26 ? 0 : v < 54 ? 1 : (b.floors === 3 && v < 82) ? 2 : -1;
    if (fi < 0) return c;
    if (fi === 0) {
      // arcada térrea
      const ac = Math.floor((u - 2) / 16), au = (u - 2) - ac * 16 - 3, av = v - 2;
      if (ac >= 0 && au >= -1 && au <= 10) {
        const cx = au - 4.5, cy = av - 15;
        const inside = au >= 0 && au < 10 && (av < 15 ? av >= 0 : cx * cx + cy * cy <= 25.5);
        const ring = au >= -1 && au <= 10 && (av < 15 ? av >= -1 : cx * cx + cy * cy <= 31);
        if (inside) {
          // awning
          if (b.awn && av >= 15 && av <= 21) {
            const stripe = ((au + 20) >> 1) & 1;
            const edge = av === 15 ? (au & 1) : 0;
            return edge ? hexPk('#7a3a3a') : stripe ? WALLS[b.awnC][1] : hexPk('#fff3df');
          }
          const lit = hash(b.i, ac, 91) < 0.55;
          if (lit) {
            const k = av / 20;
            return mixPk(hexPk('#d9964a'), hexPk('#ffe0a0'), k);
          }
          return mixPk(hexPk('#26304a'), hexPk('#3a4a6a'), av / 20);
        }
        if (ring) return hexPk('#f4e8d2');
      }
      return c;
    }
    const fbase = fi === 1 ? 26 : 54;
    // balcão
    if (b.balc && fi === 1) {
      const bv = v - fbase;
      if (bv >= 1 && bv <= 3) { return (u & 1) || bv === 3 ? hexPk('#2c2a3e') : c; }
    }
    // janelas
    const col = Math.floor((u - 3) / 14), wu = (u - 3) - col * 14 - 4, wv = v - fbase - 8;
    if (col >= 0 && col < Math.floor((Wc - 6) / 14)) {
      const inW = (wu >= 0 && wu < 6) && (wv < 11 ? (wv >= 0 && wv < 15) : ((wu - 2.5) ** 2 + (wv - 11) ** 2 <= 9.5));
      const inF = (wu >= -1 && wu <= 6) && (wv < 11 ? (wv >= -1 && wv < 16) : ((wu - 2.5) ** 2 + (wv - 11) ** 2 <= 14.5));
      if (inW) {
        if (wu === 2 || wu === 3 || wv === 6) return hexPk('#6a3e2a');
        const lit = hash(b.i, col, fi * 7) < 0.6;
        if (lit) {
          if (wu === 0 && wv === 0 && hash(b.i, col, 19 + fi) < 0.3) WINLIGHTS.push({ x: uTile, y: v / CPT, h: hash(b.i, col, 23) });
          return mixPk(hexPk('#f5a24a'), hexPk('#ffe9ae'), wv / 14);
        }
        return mixPk(hexPk('#232d52'), hexPk('#5a6a9a'), (wu + wv) / 22);
      }
      if (inF) return hexPk('#f6ecd9');
      if (wv >= -3 && wv < -1 && wu >= -2 && wu <= 7) {
        return (b.flow && fi === 1) ? (hash(u, wv, 3) < 0.28 ? hexPk('#ff8ab0') : hexPk('#4f8a52')) : hexPk('#b8a890');
      }
      if (b.shut && wv >= 0 && wv < 14 && ((wu >= -3 && wu < -1) || (wu >= 6 && wu < 8))) return ((v & 1) ? SHUTTERS[b.shutC] : mixPk(SHUTTERS[b.shutC], 0xff000000, 0.25));
    }
    return c;
  }

  /* ================= piso (praça, fonte, canal, pontes) ================= */
  let FLOOR = null, floorSt = null, REFL = null;
  const chanD = (ax, ay) => Math.abs(ax - ay) * 0.7071;

  function floorPix(x, y) {
    const rc = Math.hypot(x, y), r = rc / CPT;
    if (r > R_FLOOR - 0.05) return 0;
    const a = Math.atan2(y, x), ax = Math.abs(x), ay = Math.abs(y);
    const sp = hash(Math.floor(x), Math.floor(y), 71);
    // --- pontes (eixo leste-oeste)
    if (ay < (BR_HALF + 0.3) * CPT && ax > 9.55 * CPT && ax < 12.0 * CPT) {
      const d = ay / CPT, s = ax / CPT;
      if (d < 1.02) {
        const arch = Math.sin(clamp((s - 9.7) / 2.25, 0, 1) * Math.PI);
        let c = STONE[3 + (hash(Math.floor(ax / 5), Math.floor(y / 5), 33) > 0.6 ? 1 : 0)];
        if (((Math.floor(ax) % 6) === 0)) c = STONE[1];
        if (arch > 0.6 && y < 0) c = STONE[4];
        if (arch < 0.25) c = mixPk(c, GROUT2, 0.25);
        return c;
      }
      if (d < 1.32) return d < 1.12 ? STONE[5] : d < 1.26 ? STONE[4] : STONE[2];
      if (d < 1.5 && s > 9.95 && s < 11.6) return mixPk(WATER[1], 0xff000000, 0.55);   // sombra no canal
    }
    // --- calçada externa
    if (r >= R_PROM) {
      const ring = Math.floor((rc - R_PROM * CPT) / 8);
      const seg = Math.floor((a + Math.PI) / TAU * (96 + ring * 8) + (ring & 1) * 0.5);
      const ru = (rc - R_PROM * CPT) - ring * 8;
      let c = STONE[1 + Math.floor(hash(ring, seg, 7) * 3)];
      if (ru < 1) c = GROUT;
      else if (ru < 2) c = mixPk(c, STONE[5], 0.35);
      if (r > R_BLD - 0.08) c = mixPk(c, GROUT2, 0.55);
      if (sp > 0.94) c = mixPk(c, GROUT, 0.5);
      // pé dos postes
      for (let k = 0; k < NPOST; k++) {
        const pa = -Math.PI + (k + 0.5) * TAU / NPOST, px = Math.cos(pa) * POST_R * CPT, py = Math.sin(pa) * POST_R * CPT;
        const dd = Math.hypot(x - px, y - py);
        if (dd < 2.6) return dd < 1.4 ? hexPk('#2a2638') : hexPk('#5a4a52');
      }
      return c;
    }
    // --- canal
    if (r >= R_PLAZA) {
      if (r < R_CAN0) return r < R_PLAZA + 0.07 ? STONE[2] : r < R_PLAZA + 0.14 ? STONE[5] : GROUT2;    // guia: lábio claro e fresta
      if (r >= R_CAN1) return r < R_CAN1 + 0.07 ? GROUT2 : r < R_CAN1 + 0.15 ? STONE[4] : STONE[2];
      const u = (r - R_CAN0) / (R_CAN1 - R_CAN0);
      const tang = a * r * CPT;
      let k = 3 + Math.round((vnoise(tang * 0.05, rc * 0.18, 11) - 0.5) * 2.2);
      k -= Math.round(Math.pow(Math.abs(u - 0.5) * 2, 3) * 1.6);          // mais claro no meio, mais fundo junto às guias
      k = clamp(k, 0, 6);
      // céu refletido: coral ao norte, lilás nas laterais
      const sky = mixPk(CORAL, LILAC, clamp(0.5 + (ax / (R_CAN1 * CPT)) * 0.5, 0, 1) * 0.55);
      let c = mixPk(WATER[k], sky, clamp(0.3 - y / (R_CAN1 * CPT * 2.2), 0.04, 0.42) * (k > 2 ? 1 : 0.6));
      if (u < 0.13 || u > 0.87) c = mixPk(c, 0xff000000, 0.28);            // sombra das guias
      return c;
    }
    // --- plaza
    // sulcos de água
    const cd = chanD(ax, ay), cs = (ax + ay) * 0.7071;
    if (cs > CHAN_S0 * CPT && cd < CHAN_W + 2.6) {
      if (cd < CHAN_W) return WATER[2 + (hash(Math.floor(cs / 3), 0, 5) > 0.7 ? 1 : 0)];
      return cd < CHAN_W + 1.2 ? (((x < 0) !== (y < 0)) ? GROUT : STONE[5]) : mixPk(GROUT2, STONE[2], 0.45);
    }
    // fonte
    if (r < R_FOUNT + 0.22) {
      if (r < R_WATER) {
        if (r < R_PED) {
          const ring = r > 0.62 && r < 0.72;
          return ring ? (r > 0.66 ? BRONZE2 : BRONZE) : r > 0.76 ? STONE[2] : STONE[4 + (a > -2.3 && a < -0.8 ? 1 : 0)];
        }
        let k = 2 + Math.round((vnoise(x * 0.07, y * 0.07, 3) - 0.5) * 2.4) - Math.round((R_WATER - r) * 0.5);
        k = clamp(k, 0, 5);
        return mixPk(WATER[k], mixPk(CORAL, LILAC, 0.5), 0.1 + 0.08 * (y < 0 ? 1 : 0));
      }
      if (r < R_FOUNT) {
        // borda: topo claro com friso entalhado
        const t = (r - R_WATER) / (R_FOUNT - R_WATER);
        if (t < 0.12) return STONE[2];
        if (t > 0.86) return STONE[3];
        let c = STONE[5 - (t > 0.5 ? 1 : 0)];
        if (Math.floor(a * 18) % 3 === 0 && t > 0.3 && t < 0.62) c = STONE[3];
        // bicas
        for (let k = 0; k < 4; k++) {
          const pa = Math.PI / 4 + k * Math.PI / 2, d2 = Math.abs(-x * Math.sin(pa) + y * Math.cos(pa)), s2 = x * Math.cos(pa) + y * Math.sin(pa);
          if (s2 > R_WATER * CPT - 2 && d2 < 4) return d2 < 2 ? WATER[3] : STONE[2];
        }
        return c;
      }
      return y > 0 && Math.abs(Math.cos(a)) < 0.93 ? GROUT2 : STONE[2];      // parede sul da bacia
    }
    // lajes em anéis
    const R0 = R_FOUNT * CPT + 4;
    const P = 9;
    const ri = Math.floor((rc - R0) / P), ru = (rc - R0) - ri * P;
    const nSeg = Math.max(8, Math.round(TAU * (R0 + ri * P + P / 2) / (ri > 10 ? 17 : 14)));
    const sg = ((a + Math.PI) / TAU + ((ri & 1) ? 0.5 / nSeg : 0)) * nSeg;
    const sgi = Math.floor(sg), su = (sg - sgi) * TAU * (R0 + ri * P + P / 2) / nSeg;
    let c = STONE[2 + Math.floor(hash(ri, sgi, 17) * 3.4) - (hash(ri, sgi, 18) < 0.2 ? 1 : 0)];
    if (ru < 1 || su < 1) c = ru < 1 ? GROUT : GROUT2;
    else if (ru < 2 || su < 2) c = mixPk(c, STONE[5], 0.28);
    else if (ru > P - 1.5) c = mixPk(c, GROUT, 0.15);
    if (hash(Math.floor(x), Math.floor(y), 77) > 0.955) c = mixPk(c, GROUT, 0.25);
    // degrau da fonte
    if (r < R_FOUNT + 0.8) c = mixPk(c, STONE[5], 0.25);
    // medalhão: anel de losangos azuis e rosas
    const MR = 6.0 * CPT;
    if (Math.abs(rc - MR) < 14) {
      const dr = rc - MR;
      if (Math.abs(dr) < 11) {
        const per = TAU / 12, ua = ((a + Math.PI + per / 2) % per) - per / 2;
        const du = ua * MR, dv = dr;
        const idx = Math.floor((a + Math.PI + per / 2) / per) % 12;
        if (Math.abs(dr) >= 10) return GROUT2;
        if (Math.abs(du) + Math.abs(dv) * 1.05 < 8) {
          const col = (idx & 1) ? PINK : BLUE, hi = (idx & 1) ? PINK2 : BLUE2;
          return Math.abs(du) + Math.abs(dv) < 4.4 ? (du + dv < -1 ? hi : col) : mixPk(col, 0xff000000, 0.28);
        }
        return STONE[4 + (Math.abs(dr) < 3 ? 1 : 0)];
      }
      return GROUT2;
    }
    if (Math.abs(rc - MR) < 17) return GROUT;
    return c;
  }

  function floorSteps() {
    if (FLOOR) return [];
    const GW = Math.ceil(R_FLOOR * CPT) * 2 + 8, C = GW / 2;
    const st = floorSt = { GW, C, base: new Uint32Array(GW * GW) };
    const NS = 5, steps = [];
    for (let s = 0; s < NS; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GW * s / NS), Y1 = Math.floor(GW * (s + 1) / NS);
        for (let Y = Y0; Y < Y1; Y++) for (let X = 0; X < GW; X++) st.base[Y * GW + X] = floorPix(X + 0.5 - C, Y + 0.5 - C);
      });
    }
    steps.push(() => {
      FLOOR = { GW, C, base: toCanvas(st.base, GW, GW) };
      floorSt = null;
    });
    steps.push(buildRefl);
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

  /** Reflexo das fachadas no canal (camada com alfa, desenhada por cima da água). */
  function buildRefl() {
    if (REFL) return;
    const GW = Math.ceil(R_CAN1 * CPT) * 2 + 6, C = GW / 2;
    const arr = new Uint32Array(GW * GW);
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const x = X + 0.5 - C, y = Y + 0.5 - C, rc = Math.hypot(x, y), r = rc / CPT;
        if (r < R_CAN0 + 0.05 || r > R_CAN1 - 0.05) continue;
        if (Math.abs(y) < (BR_HALF + 0.3) * CPT && Math.abs(x) > 9.5 * CPT) continue;
        const dist = (R_CAN1 - r) / (R_CAN1 - R_CAN0);     // 0 junto ao prédio, 1 junto à praça
        if (dist > 0.92) continue;
        const b = blockAt(x / CPT * (R_BLD / Math.max(r, 1)) * 0.98);
        const tang = Math.atan2(y, x) * rc;
        const n = vnoise(tang * 0.22, rc * 0.5, 41);
        if (n < 0.34 + dist * 0.3) continue;
        let c = mixPk(WALLS[b.wall][1], 0xff000000, 0.28);
        const win = hash(Math.floor(tang / 5), b.i, 8);
        if (win < 0.28 && ((Math.floor(rc) & 3) < 2)) c = hexPk('#ffc866');
        const al = Math.round(clamp((1 - dist) * 0.85, 0, 0.8) * 255);
        arr[Y * GW + X] = ((al << 24) | (c & 0xffffff)) >>> 0;
      }
    }
    REFL = { c: toCanvas(arr, GW, GW), GW, C };
  }

  /* ================= fundo (fachadas, telhados, céu) ================= */
  let BG = null;
  const BG_WT = 48, BG_HT = 40, BG_TOP = -23;
  function bgSteps() {
    if (BG) return [];
    WINLIGHTS = [];
    blocks();
    const GW = BG_WT * CPT, GH = BG_HT * CPT, CX = GW / 2, CY = -BG_TOP * CPT;
    const st = { GW, GH, base: new Uint32Array(GW * GH) };
    const NSTEP = 6, steps = [];
    const lil = hexPk('#4a3c6a');
    for (let s = 0; s < NSTEP; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GH * s / NSTEP), Y1 = Math.floor(GH * (s + 1) / NSTEP);
        for (let Y = Y0; Y < Y1; Y++) {
          const yc = Y + 0.5 - CY, ty = yc / CPT;
          for (let X = 0; X < GW; X++) {
            const xc = X + 0.5 - CX, tx = xc / CPT, i = Y * GW + X;
            const rt = Math.hypot(tx, ty);
            if (rt < R_BLD) continue;
            if (ty < 0 && Math.abs(tx) < R_BLD) {
              // zona das fachadas (norte)
              const yE = -Math.sqrt(R_BLD * R_BLD - tx * tx);
              const hv = (yE - ty) * CPT;                  // células acima da base
              const b = blockAt(tx);
              if (hv < b.Hc) {
                const u = Math.floor((tx - b.x0) * CPT), v = Math.floor(hv);
                const wl0 = WINLIGHTS.length;
                let c = facadePix(b, u, v, tx, 0);
                // luz do poente: faixa lateral mais clara
                if (WINLIGHTS.length > wl0) { const w = WINLIGHTS[WINLIGHTS.length - 1]; w.y = yE - w.y; }
                st.base[i] = c;
                continue;
              }
              const hr = hv - b.Hc;
              if (hr < 19) {
                // beiral e telhado visto de cima
                const R = ROOFS[b.roof];
                let c;
                if (hr < 2) c = mixPk(R[0], 0xff000000, 0.45);
                else {
                  const row = Math.floor((hr - 2) / 3), off = (row & 1) ? 2 : 0;
                  c = R[1 + (((Math.floor((xc + off) / 5)) + row * 3 + b.i) % 7 === 0 ? 1 : 0)];
                  if (((hr - 2) % 3) < 1) c = R[0];
                  if (hr > 16) c = R[2];
                }
                st.base[i] = c;
                continue;
              }
              // céu e horizonte distante
              const bb = (hr - 19) / CPT;
              let far = 0.8 + 3.4 * vnoise(tx / 2.1, 3, 8);
              const tw = tx - 9.4;
              let col = 0;
              if (Math.abs(tw) < 1.05) {            // campanário
                const body = 15.5;
                if (bb < body) {
                  const side = tw < -0.4 ? 1 : tw > 0.5 ? -1 : 0;
                  col = hexPk(side > 0 ? '#e7c0b2' : side < 0 ? '#a7807e' : '#cfa49c');
                  const bu = (tw + 1.05) * CPT, bv = bb * CPT;
                  if (bv > 8.5 * CPT && bv < 12 * CPT && Math.abs(tw) < 0.45) col = (Math.abs(tw) < 0.3 && bv < 11.4 * CPT) ? hexPk('#2a2142') : hexPk('#f4e8d2');
                  if (bv > 5.3 * CPT && bv < 6.6 * CPT && Math.abs(tw) < 0.62) col = Math.hypot(tw, bv / CPT - 5.95) < 0.55 ? (Math.hypot(tw, bv / CPT - 5.95) < 0.4 ? hexPk('#fff3df') : hexPk('#3a2f52')) : col;
                  if (bu < 2 || bu > 2.1 * CPT - 3) col = mixPk(col, GROUT2, 0.3);
                } else if (bb < body + 3.2 && Math.abs(tw) < 1.05 * (1 - (bb - body) / 3.2)) col = hexPk(Math.abs(tw) > 0.1 ? (tw < 0 ? '#c8605a' : '#8c3e48') : '#e07a68');
              }
              if (col) { st.base[i] = col; continue; }
              if (bb < far) {
                let c = bb < far * 0.55 ? FAR : FAR2;
                if (hash(Math.floor(xc / 3), Math.floor(bb * CPT / 3), 3) > 0.985) c = FARLIT;
                st.base[i] = c;
                continue;
              }
              let c = skyPk(ty);
              const n = vnoise(tx * 0.5, ty * 2.6, 31);
              if (n > 0.6) c = mixPk(c, hexPk(ty > -17 ? '#ffd2a8' : '#c99ac8'), clamp((n - 0.6) * 2.6, 0, 0.7) * (bay(X, Y) < 0.8 ? 1 : 0.4));
              if (ty < -20.5 && hash(X >> 1, Y >> 1, 19) > 0.992) c = hexPk('#fff3df');    // primeiras estrelas
              st.base[i] = c;
              continue;
            }
            // telhados (sul e laterais): lotes pequenos e variados, escuros ao entardecer e com bruma
            const GS = 4.4, OF = 300;
            const gy = Math.floor((ty + OF) / GS), sh = (gy & 1) ? GS * 0.5 : 0;
            const gx = Math.floor((tx + OF + sh) / GS);
            const lx = (tx + OF + sh) - gx * GS, ly = (ty + OF) - gy * GS;
            const al = 0.14 + hash(gx, gy, 9) * 0.22;
            let c;
            if (lx < al || lx > GS - al || ly < al || ly > GS - al) c = mixPk(hexPk('#2a2240'), hexPk('#5a4a7a'), 0.25 + 0.3 * hash(gx, gy, 12));
            else {
              const R = ROOFS[Math.floor(hash(gx, gy, 3) * ROOFS.length)];
              const alongX = hash(gx, gy, 4) < 0.5;
              const mid = GS / 2 + (hash(gx, gy, 14) - 0.5) * 0.6, d = alongX ? ly - mid : lx - mid;
              const along = alongX ? lx : ly;
              const rows = Math.floor(((alongX ? ly : lx) * CPT) / 3);
              c = d < 0 ? R[1 + (rows & 1 ? 1 : 0)] : R[(rows & 1) ? 0 : 1];
              if (Math.abs(d) < 0.1) c = R[2];
              const jx = Math.floor((along * CPT + (rows & 1) * 3) / 6);
              if (((jx + rows) % 5) === 0) c = mixPk(c, 0xff000000, 0.16);
              const dim = 0.5 + 0.28 * hash(gx, gy, 15);
              c = mixPk(c, 0xff000000, 1 - dim);
              if (d > 0) c = mixPk(c, 0xff000000, 0.14);            // vertente sul, na sombra
              // chaminé
              const cxp = 1.1 + hash(gx, gy, 5) * (GS - 2.2), cyp = 1.1 + hash(gx, gy, 6) * (GS - 2.2);
              if (hash(gx, gy, 7) < 0.4 && Math.abs(lx - cxp) < 0.28 && Math.abs(ly - cyp) < 0.28) c = hexPk('#5a4048');
              else if (hash(gx, gy, 7) < 0.4 && lx > cxp + 0.28 && lx < cxp + 0.6 && Math.abs(ly - cyp) < 0.28) c = mixPk(c, 0xff000000, 0.45);
              // mansarda com luz acesa
              if (hash(gx, gy, 8) < 0.22) {
                const dx = (lx - GS * (0.3 + 0.4 * hash(gx, gy, 10))) * CPT, dy = (ly - GS * (0.3 + 0.4 * hash(gx, gy, 11))) * CPT;
                if (dx >= 0 && dx < 4 && dy >= 0 && dy < 3) c = dy < 1 ? hexPk('#fff0c0') : hexPk('#ffc060');
                else if (dx >= -1 && dx < 5 && dy >= -1 && dy < 4) c = hexPk('#2a2030');
              }
            }
            // beiral sobre a calçada
            if (rt < R_BLD + 0.5) c = mixPk(c, 0xff000000, 0.55 - (rt - R_BLD) * 0.7);
            // bruma de distância
            c = mixPk(c, lil, clamp((rt - 12.5) / 12, 0, 0.88));
            st.base[i] = c;
          }
        }
      });
    }
    steps.push(() => {
      BG = { base: toCanvas(st.base, GW, GH), GW, GH, cx: CX * PX, cy: CY * PX, at: performance.now() };
    });
    return steps;
  }
  const bgReady = () => !!BG;

  /** Pinta tudo o que a câmera vê; o fundo grande é copiado por recortes. */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    const cam = G.Camera;
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2a2240';
    ctx.fillRect(x0, y0, w, h);
    const topY = ay + BG_TOP * ts;
    if (y0 < topY) { ctx.fillStyle = '#4c3f8a'; ctx.fillRect(x0, y0, w, topY - y0); }
    if (BG) {
      const bx = Math.round((ax - BG.cx) / PX) * PX, by = Math.round((ay - BG.cy) / PX) * PX;
      const sx = clamp(Math.floor((x0 - bx) / PX), 0, BG.GW), sy = clamp(Math.floor((y0 - by) / PX), 0, BG.GH);
      const ex = clamp(Math.ceil((x0 + w - bx) / PX), 0, BG.GW), ey = clamp(Math.ceil((y0 + h - by) / PX), 0, BG.GH);
      if (ex > sx && ey > sy) {
        ctx.globalAlpha = clamp((performance.now() - BG.at) / 700, 0, 1);
        ctx.drawImage(BG.base, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        ctx.globalAlpha = 1;
      }
      // janelas que cintilam
      const b = new Batch(), now = o.now;
      for (const wd of WINLIGHTS) {
        const f = 0.55 + 0.45 * Math.sin(now * (2.1 + wd.h * 3.4) + wd.h * 40);
        const px = ax + wd.x * ts + 3 * PX, py = ay + wd.y * ts - 7 * PX;
        if (!cam.sees(px, py, 60)) continue;
        b.add('#fff1c0', 0.22 * f * o.lit, px - PX, py - PX, 4, 5);
      }
      ctx.globalCompositeOperation = 'lighter';
      b.flush(ctx);
    }
    ctx.restore();
  }

  /* ================= plano (posições fixas das partes animadas) ================= */
  let PLAN = null;
  function makePlan() {
    if (PLAN) return PLAN;
    const rr = rng(4417);
    const P = { dash: [], spark: [], petals: [], motes: [], post: [], chan: [] };
    for (let i = 0; i < 54; i++) P.dash.push({ a: rr() * TAU, r: R_CAN0 + 0.3 + rr() * (R_CAN1 - R_CAN0 - 0.6), len: 3 + Math.floor(rr() * 5), k: 0.7 + rr() * 0.7, ph: rr() * 6 });
    for (let i = 0; i < 150; i++) {
      let x, y, tries = 0;
      do {
        const where = rr();
        if (where < 0.18) { const a = rr() * TAU, r = rr() * R_WATER * 0.94; x = Math.cos(a) * r; y = Math.sin(a) * r; }
        else { const a = rr() * TAU, r = lerp(R_CAN0 + 0.15, R_CAN1 - 0.15, rr()); x = Math.cos(a) * r; y = Math.sin(a) * r; }
        tries++;
      } while (tries < 8 && Math.abs(y) < BR_HALF + 0.3 && Math.abs(x) > 9.5);
      P.spark.push({ x, y, f: 0.8 + rr() * 2.4, ph: rr() * 6, big: rr() < 0.18 });
    }
    for (let i = 0; i < 26; i++) P.petals.push({ x: (rr() - 0.5) * 26, y: (rr() - 0.5) * 18, z: rr(), ph: rr() * 6, c: rr() < 0.5 ? '#ffc2d8' : '#fff0f4' });
    for (let i = 0; i < 40; i++) P.motes.push({ a: rr() * TAU, r: 2 + rr() * 9, z: rr(), ph: rr() * 6, f: 0.3 + rr() * 0.6 });
    for (let k = 0; k < NPOST; k++) {
      const a = -Math.PI + (k + 0.5) * TAU / NPOST;
      P.post.push({ a, x: Math.cos(a) * POST_R, y: Math.sin(a) * POST_R, ph: rr() * 6 });
    }
    PLAN = P;
    return P;
  }

  /* ================= água animada ================= */
  /** o = { flow (fase), distort 0..1, lit 0..1 (cintilar), blue, pink 0..1, mix (linha azul→rosa), bridge } */
  function drawWater(ctx, ax, ay, ts, t, now, o) {
    const P = makePlan();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // --- reflexos das fachadas (com ondulação quando a água se agita)
    if (REFL && o.refl > 0.01) {
      const x0 = Math.round((ax - REFL.C * PX) / PX) * PX, y0 = Math.round((ay - REFL.C * PX) / PX) * PX;
      ctx.globalAlpha = clamp(o.refl, 0, 1);
      if (o.distort < 0.02) ctx.drawImage(REFL.c, x0, y0, REFL.c.width * PX, REFL.c.height * PX);
      else {
        const SH = 4;
        for (let sy = 0; sy < REFL.GW; sy += SH) {
          const dx = Math.sin(sy * 0.34 + now * 3.1) * o.distort * 5 * PX + Math.sin(sy * 0.11 - now * 1.7) * o.distort * 3 * PX;
          const stretch = 1 + o.distort * 0.6;
          ctx.drawImage(REFL.c, 0, sy, REFL.GW, SH, x0 + Math.round(dx / PX) * PX, y0 + sy * PX, REFL.GW * PX * stretch, SH * PX);
        }
      }
    }
    ctx.globalAlpha = 1;
    // --- tracinhos de correnteza no canal
    const bat = new Batch();
    const flow = o.flow || 0;
    for (const d of P.dash) {
      const ang = d.a + flow * d.k;
      if (Math.abs(Math.sin(ang)) * d.r < BR_HALF + 0.2 && Math.abs(Math.cos(ang)) * d.r > 9.4) continue;
      const rad = d.r * ts, cx = ax + Math.cos(ang) * rad, cy = ay + Math.sin(ang) * rad;
      const tx = -Math.sin(ang), ty = Math.cos(ang);
      const a = 0.28 + 0.3 * (0.5 + 0.5 * Math.sin(now * 1.6 + d.ph));
      for (let k = 0; k < d.len; k++) bat.add(k === 0 || k === d.len - 1 ? '#7fb6d4' : '#bde4ee', a, cx + tx * k * PX - PX / 2, cy + ty * k * PX - PX / 2, 1);
    }
    bat.flush(ctx);
    // --- cintilações
    for (const s of P.spark) {
      const f = 0.5 + 0.5 * Math.sin(now * s.f + s.ph);
      if (f < 0.55) continue;
      const k = (f - 0.55) / 0.45, x = ax + s.x * ts, y = ay + s.y * ts;
      bat.add('#ffffff', 0.35 + 0.5 * k * (0.4 + 0.6 * o.lit), x, y, 1);
      if (s.big && k > 0.6) { bat.add('#cfeaf4', 0.5, x - PX, y, 3, 1); bat.add('#cfeaf4', 0.5, x, y - PX, 1, 3); }
    }
    bat.flush(ctx);
    // --- ondas concêntricas da fonte
    const fr = [0.2, 0.55, 0.88];
    for (let i = 0; i < 3; i++) {
      const u = frac(now * 0.18 + fr[i]), r = (0.95 + u * (R_WATER - 1.05)) * ts, a = (1 - u) * 0.4 * Math.min(1, u * 6);
      ringCells(bat, ax, ay, r, '#cfeaf4', a, 1);
    }
    bat.flush(ctx);
    // --- brilho que sobe pelos sulcos (água corrente), invertido se o.back
    const dirn = o.back ? -1 : 1;
    for (let k = 0; k < 4; k++) {
      const ang = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(ang), s = Math.sin(ang);
      for (let j = 0; j < 7; j++) {
        const u = frac(now * 0.16 * dirn + j / 7 + k * 0.13);
        const r = (CHAN_S0 + u * (R_CAN0 - CHAN_S0 - 0.2)) * ts;
        bat.add('#cfeaf4', 0.5 * Math.sin(u * Math.PI), ax + c * r - PX / 2, ay + s * r - PX / 2, 1);
        bat.add('#9fcfe0', 0.4 * Math.sin(u * Math.PI), ax + c * r + s * PX * 1.2 - PX / 2, ay + s * r - c * PX * 1.2 - PX / 2, 1);
      }
    }
    bat.flush(ctx);
    // --- lavagem de cor sobre a água (azul/rosa) e linha que une a dupla
    if (o.blue > 0.01 || o.pink > 0.01 || o.mix > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ax, ay, R_WATER * ts, 0, TAU);
      ctx.moveTo(ax + R_CAN1 * ts, ay);
      ctx.arc(ax, ay, R_CAN1 * ts, 0, TAU);
      ctx.moveTo(ax + R_CAN0 * ts, ay);
      ctx.arc(ax, ay, R_CAN0 * ts, 0, TAU, true);
      ctx.clip('evenodd');
      ctx.globalCompositeOperation = 'lighter';
      if (o.blue > 0.01 && o.bluePos) {
        const g = ctx.createRadialGradient(o.bluePos[0], o.bluePos[1], 4, o.bluePos[0], o.bluePos[1], ts * 7);
        g.addColorStop(0, `rgba(110,190,255,${(0.5 * o.blue).toFixed(3)})`);
        g.addColorStop(1, 'rgba(60,130,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(ax - ts * 13, ay - ts * 13, ts * 26, ts * 26);
      }
      if (o.pink > 0.01 && o.pinkPos) {
        const g = ctx.createRadialGradient(o.pinkPos[0], o.pinkPos[1], 4, o.pinkPos[0], o.pinkPos[1], ts * 7);
        g.addColorStop(0, `rgba(255,150,205,${(0.5 * o.pink).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,110,190,0)');
        ctx.fillStyle = g;
        ctx.fillRect(ax - ts * 13, ay - ts * 13, ts * 26, ts * 26);
      }
      if (o.mix > 0.01 && o.bluePos && o.pinkPos) {
        const g = ctx.createLinearGradient(o.bluePos[0], o.bluePos[1], o.pinkPos[0], o.pinkPos[1]);
        g.addColorStop(0, `rgba(110,190,255,${(0.42 * o.mix).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(235,170,255,${(0.5 * o.mix).toFixed(3)})`);
        g.addColorStop(1, `rgba(255,150,205,${(0.42 * o.mix).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(ax - ts * 13, ay - ts * 13, ts * 26, ts * 26);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  /** Círculo de células (raio em px). Só faz células visíveis e limita o total. */
  function ringCells(bat, cx, cy, r, color, a, n) {
    if (a <= 0.02 || r < 2) return;
    const N = Math.min(420, Math.max(12, Math.round(TAU * r / (PX * 1.4))));
    for (let i = 0; i < N; i++) {
      const ang = i / N * TAU;
      bat.add(color, a, cx + Math.cos(ang) * r - PX / 2, cy + Math.sin(ang) * r - PX / 2, n || 1);
    }
  }

  /* ================= lanternas (postes, cordas e reflexos) ================= */
  /** Posição da lanterna k em px: { bx, by, hx, hy } (base do poste e cabeça). sw = balanço em px. */
  function lantern(k, ax, ay, ts, sw) {
    const p = makePlan().post[k];
    const bx = ax + p.x * ts, by = ay + p.y * ts;
    return { bx, by, hx: bx + (sw || 0), hy: by - POST_H * ts };
  }
  /** Reflexos das lanternas na água, no chão. o = { lit, sway[] } */
  function drawLanternReflections(ctx, ax, ay, ts, now, o) {
    const bat = new Batch();
    for (let k = 0; k < NPOST; k++) {
      const p = makePlan().post[k];
      const f = 0.7 + 0.3 * Math.sin(now * 5 + p.ph * 3);
      const sw = (o.sway && o.sway[k] || 0) * 0.5;
      for (let j = 0; j < 9; j++) {
        const rad = (R_CAN1 - 0.12 - j * 0.17) * ts;
        if (rad < R_CAN0 * ts) break;
        const x = ax + Math.cos(p.a) * rad + sw * (j + 1) * 0.35 + Math.sin(now * 2 + j * 1.3 + p.ph) * PX * 0.6;
        const y = ay + Math.sin(p.a) * rad;
        const al = o.lit * f * (0.62 - j * 0.065);
        bat.add('#ffd88a', al, x - PX, y - PX / 2, 3, 1);
        if (j < 4) bat.add('#fff3c8', al * 0.9, x, y - PX / 2, 1, 1);
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
    // pocinhas de luz na calçada
    for (let k = 0; k < NPOST; k++) {
      const p = makePlan().post[k];
      glow(ctx, ax + p.x * ts, ay + p.y * ts, ts * 1.7, ts * 0.9, 0.35 * o.lit, 'rgba(255,205,140,0.8)', 'rgba(255,140,100,0.2)');
    }
  }
  /** Postes, cordas e lanternas: vão por cima de tudo. o = { lit, sway[] (px) } */
  function drawLanternsAir(ctx, ax, ay, ts, now, o) {
    const cam = G.Camera;
    const heads = [];
    for (let k = 0; k < NPOST; k++) heads.push(lantern(k, ax, ay, ts, (o.sway && o.sway[k] || 0) + Math.sin(now * 0.9 + makePlan().post[k].ph) * 1.2));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const bat = new Batch();
    // cordas com a curva do peso
    for (let k = 0; k < NPOST; k++) {
      const a = heads[k], b = heads[(k + 1) % NPOST];
      if (!cam.sees((a.hx + b.hx) / 2, (a.hy + b.hy) / 2, 340)) continue;
      const n = 22, sag = 0.34 * ts;
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = lerp(a.hx, b.hx, u), y = lerp(a.hy, b.hy, u) + Math.sin(u * Math.PI) * sag;
        bat.add('#2a2236', 0.85, x, y, 1);
      }
      // bandeirolas
      for (let i = 1; i < 6; i++) {
        const u = i / 6, x = lerp(a.hx, b.hx, u), y = lerp(a.hy, b.hy, u) + Math.sin(u * Math.PI) * sag + PX;
        const col = (i + k) & 1 ? '#f08a9c' : '#8fb6ee';
        bat.add(col, 0.95, x - PX, y, 2, 3);
        bat.add(col, 0.95, x - PX / 2, y + 3 * PX, 1, 1);
      }
    }
    for (let k = 0; k < NPOST; k++) {
      const h = heads[k];
      if (!cam.sees(h.hx, h.hy, 80)) continue;
      // poste
      for (let y = h.by; y > h.hy + PX * 3; y -= PX) bat.add('#241e30', 1, lerp(h.bx, h.hx, (h.by - y) / (h.by - h.hy)) - PX / 2, y, 1);
    }
    bat.flush(ctx);
    // lanternas
    for (let k = 0; k < NPOST; k++) {
      const h = heads[k];
      if (!cam.sees(h.hx, h.hy, 80)) continue;
      const f = 0.82 + 0.18 * Math.sin(now * 7 + k * 2.3);
      const L = clamp(o.lit * f, 0, 1.4);
      const x = Math.round(h.hx / PX) * PX, y = Math.round(h.hy / PX) * PX;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#2a2236'; ctx.fillRect(x - 3 * PX, y - 2 * PX, 6 * PX, 2 * PX);
      ctx.fillStyle = '#c08a4a'; ctx.fillRect(x - 2 * PX, y - 3 * PX, 4 * PX, PX);
      ctx.fillStyle = '#a2602a'; ctx.fillRect(x - 3 * PX, y + 5 * PX, 6 * PX, PX);
      ctx.fillStyle = mixLantern(L); ctx.fillRect(x - 2 * PX, y, 4 * PX, 5 * PX);
      ctx.fillStyle = '#fff6d6'; ctx.globalAlpha = clamp(0.4 + L * 0.5, 0, 1); ctx.fillRect(x - PX, y + PX, 2 * PX, 3 * PX);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#6a3a2a'; ctx.fillRect(x - PX / 2 - PX, y, PX, 5 * PX);
      glow(ctx, x, y + 2 * PX, ts * 1.55, ts * 1.55, 0.5 * L, 'rgba(255,214,150,0.85)', 'rgba(255,150,100,0.22)');
    }
    ctx.restore();
  }
  function mixLantern(L) {
    const k = clamp(L, 0, 1);
    return `rgb(${Math.round(150 + 105 * k)},${Math.round(90 + 126 * k)},${Math.round(50 + 70 * k)})`;
  }

  /* ================= fonte: esfera Soul Dew e pedestal ================= */
  let ORB = null;
  function orbSprite() {
    if (ORB) return ORB;
    const N = 17, c = mk(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = new Uint32Array(im.data.buffer);
    const R = 7.3, cx = 8, cy = 8;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - cx - 0.5, dy = y + 0.5 - cy - 0.5, r = Math.hypot(dx, dy);
        if (r > R) continue;
        const nz = Math.sqrt(Math.max(0, 1 - (r / R) ** 2));
        const lt = clamp(0.5 + (-dx * 0.5 - dy * 0.65) / R * 0.55 + nz * 0.25, 0, 1);
        const ramp = ['#12306a', '#1f4a9a', '#2f6ed0', '#4f95ec', '#86c0ff', '#c4e6ff', '#f2fbff'];
        let k = Math.round(lt * (ramp.length - 1));
        // fita interna que cruza a esfera
        const band = Math.abs(dx * 0.7 + dy * 0.7 - Math.sin(dx * 0.5) * 1.4);
        if (band < 0.9 && nz > 0.2) k = Math.min(ramp.length - 1, k + 1);
        if (r > R - 1.1) k = Math.max(0, k - 1);
        d[y * N + x] = hexPk(ramp[k]);
      }
    }
    // brilho
    d[4 * N + 5] = hexPk('#ffffff'); d[4 * N + 6] = hexPk('#ffffff'); d[5 * N + 5] = hexPk('#ffffff');
    g.putImageData(im, 0, 0);
    ORB = c;
    return c;
  }
  /** A esfera, flutuando acima do pedestal. o = { pulse 0..1, bright 0..1 } (x,y = centro da fonte, em px) */
  function drawOrb(ctx, x, y, now, o) {
    const spr = orbSprite();
    const bob = Math.sin(now * 1.6) * PX, hy = y - 15 * PX + bob;
    // sombra sobre o pedestal
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#0a1a3a';
    ctx.beginPath(); ctx.ellipse(x, y - 2 * PX, 7 * PX, 2.6 * PX, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    const b = clamp((o.bright || 0) + (o.pulse || 0) * 0.8, 0, 1.4);
    glow(ctx, x, hy, 7 * PX * (3 + b * 3), 7 * PX * (3 + b * 3), 0.35 + 0.4 * b, 'rgba(150,215,255,0.9)', 'rgba(70,130,255,0.25)');
    ctx.drawImage(spr, Math.round((x - 8.5 * PX) / PX) * PX, Math.round((hy - 8.5 * PX) / PX) * PX, spr.width * PX, spr.height * PX);
    if (b > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(b * 0.55, 0, 0.85);
      ctx.drawImage(spr, Math.round((x - 8.5 * PX) / PX) * PX, Math.round((hy - 8.5 * PX) / PX) * PX, spr.width * PX, spr.height * PX);
    }
    // faíscas em órbita
    ctx.globalCompositeOperation = 'lighter';
    const bat = new Batch();
    for (let i = 0; i < 6; i++) {
      const ang = now * 0.9 + i * TAU / 6, rr = (11 + 2.2 * Math.sin(now * 2 + i)) * PX;
      bat.add('#d8f0ff', 0.35 + 0.4 * b, x + Math.cos(ang) * rr - PX / 2, hy + Math.sin(ang) * rr * 0.55 - PX / 2, 1);
    }
    bat.flush(ctx);
    ctx.restore();
  }

  /* ================= bases de pedra com lanterna (cobertura) ================= */
  let PLINTH = null;
  function plinthSprite() {
    if (PLINTH) return PLINTH;
    const W = 36, H = 40, c = mk(W, H), g = c.getContext('2d');
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    // corpo de pedra (32 largura × 18 altura) com chanfro
    rect(2, 20, 32, 18, '#bcaea3');
    rect(2, 20, 32, 2, '#f4eadb');
    rect(2, 22, 2, 16, '#dccfbf');
    rect(32, 22, 2, 16, '#8a7b78');
    rect(2, 34, 32, 4, '#8a7b78');
    for (let i = 0; i < 4; i++) rect(5 + i * 8, 25, 6, 7, i & 1 ? '#cdbfb1' : '#d6c9ba');
    rect(2, 38, 32, 2, '#4a3e48');
    // friso de bronze
    rect(4, 23, 28, 1, '#c08a4a');
    // pedestal da lanterna
    rect(12, 14, 12, 6, '#a79a93'); rect(12, 14, 12, 1, '#f4eadb'); rect(10, 12, 16, 3, '#cdbfb1');
    // gaiola da lanterna
    rect(13, 2, 10, 10, '#2a2236'); rect(14, 3, 8, 8, '#241e30');
    rect(12, 0, 12, 2, '#c08a4a'); rect(16, 0, 4, 1, '#e8b66c');
    // detalhes
    rect(17, 3, 2, 8, '#3a3050');
    PLINTH = c;
    return c;
  }
  /** (cx,cy) = centro da base de 2×2 tiles em px. lit 0..1.4 */
  function drawPlinth(ctx, cx, cy, ts, now, lit, seed) {
    const spr = plinthSprite();
    const x = Math.round((cx - 18 * PX) / PX) * PX, y = Math.round((cy + ts * 0.9 - 40 * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#1a1226';
    ctx.beginPath(); ctx.ellipse(cx + PX * 2, cy + ts * 0.9, ts * 1.05, ts * 0.34, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(spr, x, y, spr.width * PX, spr.height * PX);
    const f = clamp(lit * (0.84 + 0.16 * Math.sin(now * 6 + seed * 2)), 0, 1.4);
    const lx = x + 18 * PX, ly = y + 7 * PX;
    ctx.fillStyle = mixLantern(f);
    ctx.fillRect(lx - 4 * PX, ly - 4 * PX, 8 * PX, 8 * PX);
    ctx.globalAlpha = clamp(0.35 + f * 0.5, 0, 1);
    ctx.fillStyle = '#fff6d6';
    ctx.fillRect(lx - 2 * PX, ly - 3 * PX, 4 * PX, 6 * PX);
    ctx.globalAlpha = 1;
    glow(ctx, lx, ly, ts * 2.0, ts * 1.6, 0.5 * f, 'rgba(255,214,150,0.85)', 'rgba(255,150,100,0.22)');
    ctx.restore();
  }

  /* ================= gôndola ================= */
  let GOND = null;
  function gondolaSprite() {
    if (GOND) return GOND;
    const W = 46, H = 14, c = mk(W, H), g = c.getContext('2d');
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    // casco preto em forma de foice
    rect(4, 7, 38, 4, '#1c1826');
    rect(2, 5, 4, 3, '#1c1826'); rect(0, 3, 3, 3, '#1c1826'); rect(0, 1, 2, 2, '#c8c0d4');     // proa curva
    rect(40, 6, 4, 3, '#1c1826'); rect(43, 4, 2, 3, '#1c1826');
    rect(6, 7, 34, 1, '#4a4258');
    rect(8, 10, 30, 1, '#7a2a3a');
    // ferro da proa
    rect(1, 6, 1, 3, '#c8c0d4'); rect(2, 4, 1, 1, '#c8c0d4');
    // cabine/almofada
    rect(14, 4, 10, 4, '#a83a4a'); rect(14, 4, 10, 1, '#d8627a'); rect(16, 3, 6, 1, '#7a2a3a');
    // gondoleiro
    rect(34, 0, 2, 6, '#2a3a6a'); rect(34, -1, 2, 1, '#2a3a6a'); rect(33, 0, 4, 1, '#f4e8d2');
    rect(36, 2, 1, 9, '#6a4a2a');     // remo
    GOND = c;
    return c;
  }
  /** Desenha a gôndola com o centro em (x,y), orientada por ang (rad). */
  function drawGondola(ctx, x, y, ang, now, alpha) {
    const spr = gondolaSprite();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.translate(Math.round(x), Math.round(y + Math.sin(now * 1.3 + x * 0.01) * PX));
    ctx.rotate(ang);
    ctx.fillStyle = '#0a0a22';
    ctx.globalAlpha *= 0.3;
    ctx.fillRect(-20 * PX, 3 * PX, 40 * PX, 3 * PX);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.drawImage(spr, -23 * PX, -7 * PX, spr.width * PX, spr.height * PX);
    ctx.restore();
  }

  /* ================= clima de cena ================= */
  /** o = { dark 0..1 (anoitecer), warm 0..1, flash, blue, pink, vig } */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      ctx.fillStyle = `rgba(52,28,88,${(o.dark * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.warm > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(255,140,110,${(o.warm * 0.3).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.flash > 0.01 || o.blue > 0.01 || o.pink > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      if (o.blue > 0.01) {
        const g = ctx.createRadialGradient(w * 0.2, h * 0.5, 10, w * 0.2, h * 0.5, Math.max(w, h) * 0.55);
        g.addColorStop(0, `rgba(110,170,255,${(o.blue * 0.2).toFixed(3)})`);
        g.addColorStop(1, 'rgba(60,110,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      if (o.pink > 0.01) {
        const g = ctx.createRadialGradient(w * 0.8, h * 0.5, 10, w * 0.8, h * 0.5, Math.max(w, h) * 0.55);
        g.addColorStop(0, `rgba(255,140,200,${(o.pink * 0.2).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,100,180,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      if (o.flash > 0.01) {
        const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
        g.addColorStop(0, `rgba(225,235,255,${(o.flash * 0.4).toFixed(3)})`);
        g.addColorStop(1, `rgba(190,170,255,${(o.flash * 0.08).toFixed(3)})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  return {
    PX, CPT, TAU, R_PLAZA, R_CAN0, R_CAN1, R_PROM, R_BLD, R_FOUNT, R_WATER, NPOST, PLINTHS, CHAN_S0, BR_HALF, POST_R, POST_H,
    floorSteps, floorOf, bgSteps, bgReady, makePlan, drawFloorBase, drawBackdrop, drawWater, drawLanternsAir, drawLanternReflections,
    drawOrb, drawPlinth, drawGondola, drawGrade, lantern, ringCells,
    Batch, glow, clamp, lerp, smooth, bump, hash, rng, vnoise, frac, mk, hexRGB, sn
  };
})();
