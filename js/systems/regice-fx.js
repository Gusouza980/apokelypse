/* ============ regice-fx.js — pixel art procedural do Regice na fenda ============
 * "O Silêncio Congelado". Câmara circular dentro de uma caverna congelada: piso de placas de gelo fosco
 * (algumas transparentes, com pedra escura embaixo), um disco central liso feito de sete cunhas, cristais
 * baixos junto à parede, lajes de pedra com inscrições em braille cobertas de neve, uma fresta estreita no
 * muro por onde se vê o mar cinzento. Tudo em células de G.Sprites.PX píxeis.
 * As peças pesadas (piso, muro, cristais, cunhas) são rasterizadas uma vez; o resto é função do tempo
 * (debugSeek funciona).
 */
G.RegiceFX = (() => {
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
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const bay = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

  /* ---------------- paleta ---------------- */
  // gelo: do azul-noite ao branco
  const IC = ['#070d1a', '#0d1830', '#16284a', '#223e6a', '#33598c', '#4d7cb2', '#709fcb', '#9ac0e0', '#c2dcef', '#e3f1fa', '#fafdff'];
  // pedra escura sob o gelo
  const ST = ['#05070d', '#0a0e17', '#10151f', '#171e2b', '#212b3b', '#2d394d'];
  // luz do gelo: ciano
  const GL = ['#103a5c', '#1d6a96', '#3aa6cf', '#6fd6ef', '#a8f0fb', '#dcfbff', '#ffffff'];
  const IC_RGB = IC.map(hexRGB), ST_RGB = ST.map(hexRGB);
  const LIGHT = [-0.6, -0.8];

  /* ---------------- geometria (tiles) ---------------- */
  const CPT = 16;                       // células por tile
  const R_PLAT = 11.3;
  const R_C = 2.6;                      // disco central
  const R_HEP = 5.2;                    // heptágono
  const R_ARC = 8.3;                    // arcos externos
  const R_SPOKE1 = 9.6;
  const R_SLAB = 6.9;                   // lajes de inscrição
  const R_CRY = 10.25;                  // cristais baixos da parede
  const NSPOKE = 7;
  const SPOKE_A = k => -Math.PI / 2 + k * TAU / NSPOKE;
  const WALL_H = 3.0, WALL_T = 2.5;
  const SLIT_X = 3.2;                   // posição da fresta (tiles, a partir do centro)
  const SLIT_W = 0.56, SLIT_H0 = 0.6, SLIT_H1 = 2.7;
  const SLIT_YEDGE = -Math.sqrt(R_PLAT * R_PLAT - SLIT_X * SLIT_X);
  const NWALLCRY = 12;
  const NNICHE = 7;

  /* ---------------- primitivas ---------------- */
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a;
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
    g.addColorStop(0, inner || 'rgba(150,225,255,0.9)');
    g.addColorStop(0.45, outer || 'rgba(70,150,230,0.26)');
    g.addColorStop(1, 'rgba(30,80,170,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /** Agrupa células por cor/opacidade num Path2D: um fill por grupo. */
  class Batch {
    constructor() { this.m = new Map(); }
    add(color, a, x, y, n) {
      const q = Math.round(clamp(a, 0, 1) * 10) / 10;
      if (q <= 0) return;
      const key = color + '|' + q;
      let p = this.m.get(key);
      if (!p) { p = new Path2D(); this.m.set(key, p); }
      const w = (n || 1) * PX;
      p.rect(sn(x), sn(y), w, w);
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
  const toCanvas = (arr, w, h) => {
    const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    new Uint32Array(im.data.buffer).set(arr);
    g.putImageData(im, 0, 0);
    return c;
  };

  /* ================= linhas de rachadura (geometria do chão) ================= */
  let LINES = null;
  /** Polilinha de células com tremor lateral, do ponto A ao B (tiles). Cada célula guarda o raio (tiles). */
  function walk(ax, ay, bx, by, seed, jit) {
    const len = Math.hypot(bx - ax, by - ay) * CPT, n = Math.max(2, Math.ceil(len));
    const nx = -(by - ay) / (len / CPT), ny = (bx - ax) / (len / CPT);
    const out = [];
    let lx = 1e9, ly = 1e9;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const off = ((vnoise(i / 5.5, seed, 211) - 0.5) * 2.0 + (vnoise(i / 2.1, seed, 212) - 0.5) * 0.7) * jit * Math.sin(u * Math.PI) ** 0.5;
      const x = Math.round((lerp(ax, bx, u) + nx * off / CPT) * CPT), y = Math.round((lerp(ay, by, u) + ny * off / CPT) * CPT);
      if (x === lx && y === ly) continue;
      // liga diagonais com um passo extra: linha contínua sem escada de dois píxeis
      if (lx !== 1e9 && Math.abs(x - lx) + Math.abs(y - ly) === 2 && hash(x, y, seed) > 0.5) out.push([x, ly, Math.hypot(x, ly) / CPT]);
      out.push([x, y, Math.hypot(x, y) / CPT]);
      lx = x; ly = y;
    }
    return out;
  }
  function arc(r, a0, a1, seed) {
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r * CPT));
    const out = [];
    let lx = 1e9, ly = 1e9;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = lerp(a0, a1, u);
      const rr = r + ((vnoise(i / 6, seed, 213) - 0.5) * 1.6 / CPT) * Math.sin(u * Math.PI) ** 0.5;
      const x = Math.round(Math.cos(a) * rr * CPT), y = Math.round(Math.sin(a) * rr * CPT);
      if (x === lx && y === ly) continue;
      out.push([x, y, Math.hypot(x, y) / CPT]);
      lx = x; ly = y;
    }
    return out;
  }
  function buildLines(M) {
    if (LINES && LINES.M === M) return LINES;
    const L = [];
    const order = [0, 3, 5, 1, 6, 2, 4];
    for (let k = 0; k < NSPOKE; k++) {
      const a = SPOKE_A(k);
      const t0 = k === 0 ? M.LINE0 : M.LINE1 + (order[k] - 1) * 0.17;
      const t1 = k === 0 ? M.LINE1 - 0.1 : t0 + 1.45;
      L.push({ kind: 'spoke', k, cells: walk(Math.cos(a) * (R_C + 0.1), Math.sin(a) * (R_C + 0.1), Math.cos(a) * R_SPOKE1, Math.sin(a) * R_SPOKE1, 20 + k, 2.4), t0, t1 });
    }
    for (let k = 0; k < NSPOKE; k++) {
      const a0 = SPOKE_A(k), a1 = SPOKE_A(k + 1);
      L.push({ kind: 'hep', k, cells: walk(Math.cos(a0) * R_HEP, Math.sin(a0) * R_HEP, Math.cos(a1) * R_HEP, Math.sin(a1) * R_HEP, 40 + k, 1.4), t0: M.LINE1 + 0.55 + k * 0.11, t1: M.LINE1 + 1.5 + k * 0.11 });
    }
    for (let k = 0; k < NSPOKE; k++) {
      const a0 = SPOKE_A(k) + 0.1, a1 = SPOKE_A(k + 1) - 0.1;
      L.push({ kind: 'arc', k, cells: arc(R_ARC, a0, a1, 60 + k), t0: M.LINE1 + 1.1 + k * 0.1, t1: M.LINE1 + 2.2 + k * 0.1 });
    }
    // ramificações curtas: rachaduras que nascem das linhas principais
    const rr = rng(2211);
    for (let i = 0; i < 16; i++) {
      const base = L[(rr() * NSPOKE) | 0];
      const c = base.cells[(base.cells.length * (0.15 + rr() * 0.7)) | 0];
      if (!c) continue;
      const a = Math.atan2(c[1], c[0]) + (rr() < 0.5 ? 1 : -1) * (0.9 + rr() * 0.5), len = (0.5 + rr() * 0.8);
      L.push({ kind: 'twig', k: i, cells: walk(c[0] / CPT, c[1] / CPT, c[0] / CPT + Math.cos(a) * len, c[1] / CPT + Math.sin(a) * len, 80 + i, 0.8), t0: base.t0 + (base.t1 - base.t0) * 0.5 + rr() * 0.5, t1: base.t1 + 0.6 + rr() * 0.4 });
    }
    LINES = { M, list: L };
    return LINES;
  }

  /* ================= cristais (prismas facetados) ================= */
  /** spec: { w, h, prisms: [{ x, top, bot, hw, lean, tip }] } em células. Devolve { base, glow, w, h }. */
  function crystalBuild(spec, seed) {
    const { w, h } = spec;
    const base = new Uint32Array(w * h), glw = new Uint32Array(w * h);
    const mask = new Uint8Array(w * h), shade = new Float32Array(w * h), depth = new Float32Array(w * h);
    for (let pi = 0; pi < spec.prisms.length; pi++) {
      const p = spec.prisms[pi];
      for (let y = Math.max(0, p.top); y <= Math.min(h - 1, p.bot); y++) {
        const u = (y - p.top) / Math.max(1, p.bot - p.top);
        const xc = p.x + p.lean * (1 - u);
        const tipH = p.tip;
        let hw = p.hw * (y - p.top < tipH ? (y - p.top + 0.6) / tipH : 1 - 0.1 * u);
        // ponta chanfrada: o topo é uma faceta assimétrica, não um triângulo perfeito
        if (y - p.top < tipH) hw *= 0.92 + 0.12 * ((y * 7 + pi * 3) % 3) / 2;
        for (let x = 0; x < w; x++) {
          const dx = x + 0.5 - xc;
          if (Math.abs(dx) > hw) continue;
          const side = dx < 0 ? 1 : -1;
          let v = 0.55 + side * 0.2 * (1 - Math.abs(dx) / Math.max(1, hw) * 0.25);
          const tipZone = y - p.top < tipH;
          if (tipZone) v += (dx < -hw * 0.15 ? 0.12 : -0.06) + (1 - (y - p.top) / tipH) * 0.1;
          if (Math.abs(dx) < 0.8) v += 0.2;                                   // aresta central
          v += (vnoise(x / 3.2, y / 6.5, seed + pi) - 0.5) * 0.22;
          v += (1 - u) * 0.16 - u * 0.08;                                     // luz sobe pela ponta
          // faixa diagonal de refração
          const band = ((x * 0.9 + y * 0.55) + pi * 7) % 17;
          if (band < 2.2 && !tipZone) v += 0.16;
          if (y - p.top === 0 || (y - p.top < tipH && Math.abs(dx) > hw - 1)) v += 0.08;
          shade[y * w + x] = v;
          depth[y * w + x] = u;
          mask[y * w + x] = 1;
        }
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const edge = (x === 0 || !mask[i - 1] || x === w - 1 || !mask[i + 1] || y === 0 || !mask[i - w] || y === h - 1 || !mask[i + w]);
      if (edge) {
        // contorno: escuro, mas a borda esquerda/superior capta luz
        const lit = (x > 0 && !mask[i - 1]) || (y > 0 && !mask[i - w]);
        const c = lit ? IC_RGB[7] : IC_RGB[2];
        base[i] = pack(c[0], c[1], c[2], 255);
        const gc = hexRGB(GL[lit ? 4 : 2]);
        glw[i] = pack(gc[0], gc[1], gc[2], 255);
        continue;
      }
      const v = shade[i];
      const ci = clamp(Math.floor(v * 8.2 + bay(x, y) * 0.9 - 0.2) + 2, 2, 10);
      const c = IC_RGB[ci];
      base[i] = pack(c[0], c[1], c[2], 255);
      const k = clamp(Math.floor((0.35 + (1 - depth[i]) * 0.55 + (v - 0.5) * 0.4) * 5 + bay(x, y) * 0.8), 0, 6);
      const gc = hexRGB(GL[k]);
      glw[i] = pack(gc[0], gc[1], gc[2], 255);
    }
    return { base: toCanvas(base, w, h), glow: toCanvas(glw, w, h), w, h, mask };
  }

  /* ================= leiaute das lajes de inscrição ================= */
  const SL_W = 40, SL_H = 15;
  const BRAILLE = [0b011010, 0b110001, 0b101011, 0b010110, 0b111000, 0b100110, 0b011101];
  function slabList() {
    const out = [];
    for (let k = 0; k < NNICHE; k++) {
      const a = SPOKE_A(k) + Math.PI / NSPOKE;
      out.push({ k, a, cx: Math.cos(a) * R_SLAB * CPT, cy: Math.sin(a) * R_SLAB * CPT, tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) });
    }
    return out;
  }

  /* ================= piso ================= */
  let FLOOR = null, floorSt = null;
  function floorSteps(ts) {
    if (FLOOR && FLOOR.ts === ts) return [];
    const Rc = R_PLAT * CPT;
    const GW = Math.ceil((Rc + 8) * 2 / 2) * 2, C = GW / 2;
    const st = floorSt = { ts, GW, C, base: new Uint32Array(GW * GW), frost: [], slabDots: [] };
    const SP = 36;
    const site = (gx, gy) => {
      const jx = (hash(gx, gy, 201) - 0.5) * 0.72, jy = (hash(gx, gy, 202) - 0.5) * 0.72;
      return [(gx + 0.5 + jx) * SP, (gy + 0.5 + jy) * SP];
    };
    const slabs = slabList();
    const rr = rng(3781);
    // pedrinhas escuras sob o gelo transparente
    const stones = [];
    for (let i = 0; i < 90; i++) { const a = rr() * TAU, r = (3 + rr() * 8) * CPT; stones.push([Math.cos(a) * r, Math.sin(a) * r, 2 + rr() * 5, 1 + rr() * 2.4, rr() * 3]); }
    const NS = 4, steps = [];
    for (let s = 0; s < NS; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GW * s / NS), Y1 = Math.floor(GW * (s + 1) / NS);
        for (let Y = Y0; Y < Y1; Y++) {
          const y = Y + 0.5 - C;
          for (let X = 0; X < GW; X++) {
            const x = X + 0.5 - C, i = Y * GW + X;
            const rad = Math.hypot(x, y), rt = rad / CPT, ang = Math.atan2(y, x);
            const rim = Rc + (vnoise(Math.cos(ang) * 2.4 + 20, Math.sin(ang) * 2.4 + 20, 7) - 0.5) * 1.6;
            if (rad > rim) continue;
            // --- voronoi: placa mais próxima e segunda mais próxima
            const gx0 = Math.floor((x + 4000) / SP) - 4000 / SP, gy0 = Math.floor((y + 4000) / SP) - 4000 / SP;
            let d1 = 1e9, d2 = 1e9, s1 = null, s2 = null, g1x = 0, g1y = 0;
            for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
              const gx = gx0 + ox, gy = gy0 + oy, p = site(gx, gy);
              const d = Math.hypot(x - p[0], y - p[1]);
              if (d < d1) { d2 = d1; s2 = s1; d1 = d; s1 = p; g1x = gx; g1y = gy; }
              else if (d < d2) { d2 = d; s2 = p; }
            }
            const sl = Math.hypot(s2[0] - s1[0], s2[1] - s1[1]) || 1;
            const e = (d2 * d2 - d1 * d1) / (2 * sl);                      // distância à costura, em células
            const nx = (s2[0] - s1[0]) / sl, ny = (s2[1] - s1[1]) / sl;
            const tr = hash(g1x, g1y, 203) < 0.3;
            const tone = hash(g1x, g1y, 204) - 0.5;
            let c;
            if (rt < R_C - 0.02) {
              // poço sob o disco: escuro e fundo
              const u = rad / (R_C * CPT);
              const dep = Math.pow(1 - u, 1.15) * 0.66 + 0.3 + (vnoise(x / 4, y / 4, 231) - 0.5) * 0.24;
              const k = clamp(Math.floor(dep * 6.6 + bay(X, Y) * 0.8), 0, 6);
              const pc = [IC_RGB[3], IC_RGB[4], IC_RGB[5], IC_RGB[6], IC_RGB[7], IC_RGB[8], IC_RGB[9]][k];
              c = pc;
              if (u > 0.9) c = IC_RGB[clamp(Math.floor(1 + (1 - u) * 26), 1, 4)];
            } else {
              let v;
              if (!tr) {
                v = 0.6 + tone * 0.2 + ((x - s1[0]) * LIGHT[0] + (y - s1[1]) * LIGHT[1]) / SP * 0.34;
                v += (vnoise(x / 5.5, y / 5.5, 205) - 0.5) * 0.26 + (vnoise(x / 1.7, y / 1.7, 206) - 0.5) * 0.12;
                if (hash(X, Y, 207) > 0.972) v += 0.28;                      // cristais de geada
                const ci = clamp(Math.floor(v * 7.4 + bay(X, Y) * 0.9) + 2, 3, 9);
                c = IC_RGB[ci];
              } else {
                // gelo transparente: pedra escura vista por baixo
                v = 0.18 + tone * 0.1 + ((x - s1[0]) * LIGHT[0] + (y - s1[1]) * LIGHT[1]) / SP * 0.2;
                v += (vnoise(x / 6, y / 6, 208) - 0.5) * 0.3 + (vnoise(x / 2, y / 2, 209) - 0.5) * 0.12;
                let under = 0;
                for (const q of stones) { const dx = (x - q[0]) / q[2], dy = (y - q[1]) / q[3]; if (dx * dx + dy * dy < 1) { under = 1; break; } }
                if (under) v -= 0.22;
                let ci = clamp(Math.floor(v * 7.2 + bay(X, Y) * 0.7 + 0.5), 0, 6);
                c = ci < 2 ? ST_RGB[2 + ci] : IC_RGB[ci - 1];
                // reflexos em faixas diagonais
                const band = ((x * 0.8 - y * 1.0) / 9 + hash(g1x, g1y, 210) * 10) % 1;
                if (band < 0.07 || (band > 0.2 && band < 0.235)) c = IC_RGB[clamp(ci + 2, 4, 8)];
              }
              // costuras entre placas: sulco escuro com chanfro
              if (e < 1.05) c = e < 0.5 ? IC_RGB[1] : IC_RGB[2];
              else if (e < 2.0) {
                const lit = (nx * LIGHT[0] + ny * LIGHT[1]) > 0;
                c = lit ? IC_RGB[clamp((tr ? 6 : 9), 0, 10)] : IC_RGB[tr ? 2 : 4];
                if (!lit && !tr && e < 1.5) c = IC_RGB[3];
                if (e > 1.5 && hash(X, Y, 214) > 0.5) c = IC_RGB[tr ? 3 : 8];
                if (e < 1.5 && rt > R_C + 0.3 && rt < R_PLAT - 0.4 && hash(X, Y, 215) > 0.35) st.frost.push(X, Y, clamp(0.15 + hash(X, Y, 216) * 0.8 + (rt / R_PLAT) * 0.1, 0, 1));
              }
              // sulco do disco central
              const dg = Math.abs(rad - R_C * CPT);
              if (dg < 1.2) c = dg < 0.6 ? ST_RGB[0] : IC_RGB[1];
              else if (dg < 2.1 && rt > R_C) c = (hash(X, Y, 217) > 0.3) ? IC_RGB[8] : c;
              // neve acumulada junto à borda e rajadas esparsas
              let sn_ = vnoise(x / 9, y / 9, 218) * 0.6 + vnoise(x / 3, y / 3, 219) * 0.4;
              sn_ += Math.max(0, rt - 9.7) * 0.2 - (rt < R_C + 1 ? 0.3 : 0);
              if (sn_ > 0.74 && bay(X, Y) < (sn_ - 0.7) * 3.4) c = IC_RGB[hash(X, Y, 220) > 0.55 ? 10 : 9];
              // borda: parede de gelo escuro
              if (rad > rim - 1.5) c = IC_RGB[1];
              // brilho azulado perto do centro (luz do poço)
              if (rt < R_C + 1.2 && rt >= R_C) c = [c[0] * 0.9, c[1] * 1.0, c[2] * 1.1];
            }
            // lajes de inscrição: pedra escura embutida no gelo
            for (const sb of slabs) {
              const dx = x - sb.cx, dy = y - sb.cy;
              if (dx * dx + dy * dy > 34 * 34) continue;
              const u = dx * sb.tx + dy * sb.ty, v = dx * sb.nx + dy * sb.ny;
              const hu = SL_W / 2, hv = SL_H / 2;
              const cu = Math.max(0, Math.abs(u) - (hu - 3)), cv = Math.max(0, Math.abs(v) - (hv - 3));
              if (Math.hypot(cu, cv) > 3) continue;
              const ed = 3 - Math.hypot(cu, cv);
              if (ed < 1) c = hash(X, Y, 232) > 0.45 ? IC_RGB[8] : IC_RGB[5];
              else if (ed < 2) c = (u * LIGHT[0] * sb.tx + v * LIGHT[1]) > 0 ? IC_RGB[6] : IC_RGB[3];
              else {
                const q = vnoise(x / 3, y / 3, 230) * 0.5 + 0.4 + (v < 0 ? 0.06 : 0);
                c = IC_RGB[clamp(Math.floor(q * 4.2 + bay(X, Y) * 0.8), 1, 4)];
              }
            }
            st.base[i] = pack(clamp(c[0], 0, 255) | 0, clamp(c[1], 0, 255) | 0, clamp(c[2], 0, 255) | 0, 255);
          }
        }
      });
    }
    steps.push(() => floorFinish(st, slabs));
    return steps;
  }
  function floorFinish(st, slabs) {
    if (FLOOR && FLOOR.ts === st.ts) return;
    const { ts, GW, C } = st;
    const bc = toCanvas(st.base, GW, GW), g = bc.getContext('2d');
    // braille entalhado nas lajes
    const slabGlyphs = slabs.map(sb => {
      const core = [], halo = [];
      for (let cI = 0; cI < 2; cI++) {
        const bits = BRAILLE[(sb.k + cI * 3) % 7];
        for (let b = 0; b < 6; b++) {
          const col = b % 2, row = (b / 2) | 0;
          const lu = (cI === 0 ? -13 : 6) + col * 5.5, lv = -4.6 + row * 4.4;
          const wx = Math.round(C + sb.cx + sb.tx * lu + sb.nx * lv), wy = Math.round(C + sb.cy + sb.ty * lu + sb.ny * lv);
          const on = (bits >> b) & 1;
          g.fillStyle = IC[on ? 0 : 3];
          g.fillRect(wx, wy, 2, 2);
          g.fillStyle = on ? IC[0] : IC[4];
          g.fillRect(wx, wy, 1, 1);
          g.fillStyle = IC[8];
          g.fillRect(wx + 1, wy + 2, 2, 1);
          if (on) { core.push((wx - C) * PX, (wy - C) * PX); }
        }
      }
      return core;
    });
    const mkPath = arr => {
      const core = new Path2D(), halo = new Path2D();
      for (let q = 0; q < arr.length; q += 2) { core.rect(arr[q], arr[q + 1], PX * 2, PX * 2); halo.rect(arr[q] - PX, arr[q + 1] - PX, PX * 4, PX * 4); }
      return { core, halo, n: arr.length / 2 };
    };
    // costuras congeladas, em 8 faixas de ordem
    const NB = 8, fb = Array.from({ length: NB }, () => [new Path2D(), new Path2D()]);
    for (let q = 0; q < st.frost.length; q += 3) {
      const b = clamp(Math.floor(st.frost[q + 2] * NB), 0, NB - 1), alt = hash(st.frost[q], st.frost[q + 1], 240) > 0.55 ? 1 : 0;
      fb[b][alt].rect((st.frost[q] - C) * PX, (st.frost[q + 1] - C) * PX, PX, PX);
    }
    // cunhas do disco central
    const Rc = Math.round(R_C * CPT);
    const WN = 7, wedges = [], shadows = [], dirs = [];
    const wa0 = SPOKE_A(0);
    const imgs = Array.from({ length: WN }, () => new Uint32Array(Rc * 2 * Rc * 2));
    const shd = Array.from({ length: WN }, () => new Uint8Array(Rc * 2 * Rc * 2));
    const wid = new Int8Array(Rc * 2 * Rc * 2).fill(-1);
    for (let y = 0; y < Rc * 2; y++) for (let x = 0; x < Rc * 2; x++) {
      const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc, rad = Math.hypot(dx, dy);
      if (rad > Rc) continue;
      let a = Math.atan2(dy, dx) - wa0;
      a += (vnoise(rad / 7, 3, 250) - 0.5) * 0.18 * Math.min(1, rad / 10);
      a = ((a % TAU) + TAU) % TAU;
      wid[y * Rc * 2 + x] = Math.floor(a / (TAU / WN)) % WN;
    }
    for (let y = 0; y < Rc * 2; y++) for (let x = 0; x < Rc * 2; x++) {
      const i = y * Rc * 2 + x, w = wid[i];
      if (w < 0) continue;
      const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc, rad = Math.hypot(dx, dy);
      // borda da cunha: vizinhos de outra cunha
      let edge = false, lit = false;
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const xx = x + ox, yy = y + oy;
        const wn = xx < 0 || yy < 0 || xx >= Rc * 2 || yy >= Rc * 2 ? -1 : wid[yy * Rc * 2 + xx];
        if (wn !== w) { edge = true; if (ox + oy < 0) lit = true; }
      }
      let v = 0.66 + ((dx * LIGHT[0] + dy * LIGHT[1]) / Rc) * 0.16 + (vnoise(x / 7, y / 7, 251) - 0.5) * 0.14 + (vnoise(x / 2.4, y / 2.4, 252) - 0.5) * 0.06;
      // faixas de reflexo longas (gelo polido)
      const band = ((x * 0.7 - y * 0.9) / 13 + 0.3) % 1;
      if (band < 0.06 || (band > 0.14 && band < 0.165)) v += 0.2;
      const ci = clamp(Math.floor(v * 7 + bay(x, y) * 0.6) + 3, 4, 10);
      let c = IC_RGB[ci];
      if (edge) c = lit ? IC_RGB[10] : IC_RGB[3];
      if (Math.abs(rad - Rc * 0.74) < 0.55) c = IC_RGB[clamp(ci - 2, 3, 8)];      // anel fino interno
      if (rad > Rc - 1.6) c = IC_RGB[lit || (dx * LIGHT[0] + dy * LIGHT[1]) < 0 ? 9 : 5];
      imgs[w][i] = pack(c[0], c[1], c[2], 255);
      shd[w][i] = 1;
    }
    for (let w = 0; w < WN; w++) {
      wedges.push(toCanvas(imgs[w], Rc * 2, Rc * 2));
      // espessura da placa: o mesmo contorno, escuro, deslocado para baixo
      const sh = new Uint32Array(Rc * 2 * Rc * 2);
      for (let y = 0; y < Rc * 2; y++) for (let x = 0; x < Rc * 2; x++) {
        let hit = false;
        for (let d = 1; d <= 3 && !hit; d++) if (y - d >= 0 && shd[w][(y - d) * Rc * 2 + x]) hit = true;
        if (hit && !shd[w][y * Rc * 2 + x]) { const c = IC_RGB[hash(x, y, 253) > 0.8 ? 5 : 2]; sh[y * Rc * 2 + x] = pack(c[0], c[1], c[2], 255); }
      }
      shadows.push(toCanvas(sh, Rc * 2, Rc * 2));
      const a = wa0 + (w + 0.5) * TAU / WN;
      dirs.push([Math.cos(a), Math.sin(a)]);
    }
    // sete pontos sob o gelo: a cruz do rosto do Regice (surgem com a luz do centro)
    const faceDots = [[0, -2], [-4, 0], [-2, 0], [0, 0], [2, 0], [4, 0], [0, 2]].map(p => [p[0] * 4 * PX, p[1] * 4 * PX]);
    FLOOR = {
      ts, GW, C, base: bc, W: GW * PX, H: GW * PX, wedges, shadows, dirs, Rc, WN, faceDots,
      frost: fb, glyphs: slabGlyphs.map(mkPath), pitR: R_C * ts
    };
    floorSt = null;
  }
  function floorOf(ts) {
    if (!FLOOR || FLOOR.ts !== ts) { for (const f of floorSteps(ts)) f(); }
    return FLOOR;
  }
  const blit = (ctx, c, F, ax, ay) => ctx.drawImage(c, Math.round((ax - F.C * PX) / PX) * PX, Math.round((ay - F.C * PX) / PX) * PX, c.width * PX, c.height * PX);
  function drawFloorBase(ctx, F, ax, ay) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blit(ctx, F.base, F, ax, ay);
    ctx.restore();
  }

  /** Disco central: o poço está no piso; as cunhas cobrem e deslizam. o = { d: 0..1 abertura, shake, now, glow, dotsGlow } */
  function drawPlates(ctx, F, ax, ay, o) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const Rc = F.Rc, travel = o.d * 1.75 * F.ts;
    for (let w = 0; w < F.WN; w++) {
      const dx = F.dirs[w][0] * travel, dy = F.dirs[w][1] * travel * 0.9;
      const sx = o.shake ? Math.round(Math.sin(o.now * 53 + w * 2.1) * o.shake) * PX : 0;
      const sy = o.shake ? Math.round(Math.cos(o.now * 47 + w * 1.3) * o.shake) * PX : 0;
      const x0 = Math.round((ax + dx - Rc * PX + sx) / PX) * PX, y0 = Math.round((ay + dy - Rc * PX + sy) / PX) * PX;
      const pa = o.alpha == null ? 1 : o.alpha;
      if (o.d > 0.01) {
        ctx.globalAlpha = pa;
        ctx.drawImage(F.shadows[w], x0, y0 + PX * 2, Rc * 2 * PX, Rc * 2 * PX);
      }
      ctx.globalAlpha = pa;
      ctx.drawImage(F.wedges[w], x0, y0, Rc * 2 * PX, Rc * 2 * PX);
    }
    if (o.glow > 0.02) {
      glow(ctx, ax, ay, F.ts * 3.2, F.ts * 2.9, o.glow * 0.7, 'rgba(150,225,255,0.55)', 'rgba(60,130,230,0.2)');
      // os sete pontos do rosto brilham por baixo do gelo
      if (o.dotsGlow > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        for (const p of F.faceDots) {
          ctx.globalAlpha = o.dotsGlow * 0.55;
          ctx.fillStyle = GL[3];
          ctx.fillRect(sn(ax + p[0] - PX), sn(ay + p[1] - PX), PX * 3, PX * 3);
          ctx.globalAlpha = o.dotsGlow * 0.25;
          ctx.fillStyle = GL[1];
          ctx.fillRect(sn(ax + p[0] - PX * 2), sn(ay + p[1] - PX * 2), PX * 5, PX * 5);
        }
      }
    }
    ctx.restore();
  }

  /** Linhas de rachadura: cresce com o tempo; luz que corre. L = { t, pulses: [{ t0, speed, w, k }], base, now } */
  function drawLines(ctx, ax, ay, M, o) {
    const LN = buildLines(M);
    const t = o.t;
    ctx.save();
    const dark = new Path2D(), edge = new Path2D();
    const lvl = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const halo = [new Path2D(), new Path2D(), new Path2D()];
    const tips = [];
    let any = false;
    for (const ln of LN.list) {
      if (t < ln.t0) continue;
      const u = clamp((t - ln.t0) / (ln.t1 - ln.t0), 0, 1), e = smooth(u);
      const n = Math.max(1, Math.floor(ln.cells.length * e));
      for (let i = 0; i < n; i++) {
        const c = ln.cells[i];
        const x = ax + c[0] * PX, y = ay + c[1] * PX;
        if (!G.Camera.sees(x, y, 40)) continue;
        any = true;
        dark.rect(x, y, PX, PX);
        if ((c[0] + c[1]) & 1) edge.rect(x - PX, y + PX, PX, PX);
        // luz: base + pulsos
        let b = o.base || 0;
        for (const p of o.pulses) {
          const d = (c[2] - (t - p.t0) * p.speed) / p.w;
          if (d > -3 && d < 3) b += p.k * Math.exp(-d * d);
        }
        // a ponta que cresce sempre brilha
        if (u < 1 && i > n - 7) b += (1 - (n - i) / 7) * 0.9;
        b *= 0.8 + 0.2 * Math.sin(o.now * 9 + i * 0.3);
        if (b > 0.06) {
          const q = clamp(Math.floor(b * 3.4), 0, 3);
          lvl[q].rect(x, y, PX, PX);
          if (b > 0.35) halo[Math.min(2, Math.floor((b - 0.35) * 2.4))].rect(x - PX, y - PX, PX * 3, PX * 3);
        }
      }
      if (u > 0 && u < 1) {
        const c = ln.cells[n - 1];
        tips.push(ax + c[0] * PX, ay + c[1] * PX);
      }
    }
    if (!any) { ctx.restore(); return; }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = IC[0];
    ctx.fill(dark);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = IC[7];
    ctx.fill(edge);
    ctx.globalCompositeOperation = 'lighter';
    [0.07, 0.11, 0.16].forEach((a, i) => { ctx.globalAlpha = a * (o.glow == null ? 1 : o.glow); ctx.fillStyle = GL[1 + i]; ctx.fill(halo[i]); });
    [GL[2], GL[3], GL[4], GL[6]].forEach((col, i) => { ctx.globalAlpha = 0.9 * (o.glow == null ? 1 : Math.max(0.5, o.glow)); ctx.fillStyle = col; ctx.fill(lvl[i]); });
    for (let q = 0; q < tips.length; q += 2) glow(ctx, tips[q], tips[q + 1], PX * 9, PX * 7, 0.45, 'rgba(190,245,255,0.9)', 'rgba(80,170,240,0.22)');
    ctx.restore();
  }

  /** Inscrições das lajes acesas. k 0..1 */
  function drawInscriptions(ctx, F, ax, ay, k, now, per) {
    if (k <= 0.02) return;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.globalCompositeOperation = 'lighter';
    F.glyphs.forEach((p, i) => {
      const kk = per ? per[i] : k;
      if (kk <= 0.02) return;
      const fl = 0.85 + 0.15 * Math.sin(now * 6 + i * 1.7);
      ctx.globalAlpha = clamp(kk * 0.28 * fl, 0, 1);
      ctx.fillStyle = GL[1];
      ctx.fill(p.halo);
      ctx.globalAlpha = clamp(kk * fl, 0, 1);
      ctx.fillStyle = GL[4];
      ctx.fill(p.core);
    });
    ctx.restore();
  }

  /** Geada nas bordas das placas. p 0..1 */
  function drawFrost(ctx, F, ax, ay, p) {
    if (p <= 0.01) return;
    ctx.save();
    ctx.translate(ax, ay);
    const NB = F.frost.length;
    for (let b = 0; b < NB; b++) {
      const kb = clamp(p * (NB + 1.5) - b, 0, 1);
      if (kb <= 0) continue;
      ctx.globalAlpha = 0.8 * kb;
      ctx.fillStyle = IC[9];
      ctx.fill(F.frost[b][0]);
      ctx.fillStyle = IC[10];
      ctx.fill(F.frost[b][1]);
    }
    ctx.restore();
  }

  /* ================= montes de neve sobre as lajes ================= */
  let PILE = null;
  function pileBuild(v) {
    if (PILE && PILE[v]) return PILE[v];
    if (!PILE) PILE = [];
    const w = 46, h = 30, arr = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wob = (vnoise(x / 4, y / 4, 260 + v) - 0.5) * 0.3;
      const dx = (x + 0.5 - w / 2) / (w / 2), dy0 = (y + 0.5 - h * 0.66) / (h * 0.62);
      const dy = dy0 < 0 ? dy0 * 0.92 : dy0 * 1.7;
      const d = Math.hypot(dx, dy) + wob * 0.4;
      if (d > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - d * d));
      const lit = -(dx * LIGHT[0] + (dy0 * 0.8) * LIGHT[1]) * 0.55 + nz * 0.62;
      let sh = 0.42 + 0.58 * lit + (vnoise(x / 2.2, y / 2.2, 261 + v) - 0.5) * 0.16;
      if (d > 0.9 && dy0 > 0) sh -= 0.2;
      const ci = clamp(Math.floor(sh * 7 + bay(x, y) * 0.9) + 3, 4, 10);
      const c = IC_RGB[ci];
      arr[y * w + x] = pack(c[0], c[1], c[2], 255);
    }
    PILE[v] = { c: toCanvas(arr, w, h), w, h };
    return PILE[v];
  }
  /** Montes que deslizam para fora da laje. s 0..1 progresso */
  function drawPiles(ctx, ax, ay, ts, s, now) {
    const slabs = slabList();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const sb of slabs) {
      const d = smooth((s - sb.k * 0.045) / 0.78);
      const P = pileBuild(sb.k % 3);
      const dist = d * 2.4 * ts;
      const cx = ax + sb.cx * PX + sb.nx * dist, cy = ay + sb.cy * PX + sb.ny * dist * 0.95;
      if (!G.Camera.sees(cx, cy, 60)) continue;
      // rastro: grãos soltos pelo caminho
      if (d > 0.02 && d < 0.99) {
        for (let q = 0; q < 6; q++) {
          const u = (q + 1) / 7, h = hash(sb.k, q, 262);
          cell(ctx, ax + sb.cx * PX + sb.nx * dist * u + (h - 0.5) * 14, ay + sb.cy * PX + sb.ny * dist * u * 0.95 + (hash(q, sb.k, 263) - 0.5) * 8 + PX * 3, IC[hash(q, 7, 264) > 0.5 ? 9 : 8], 0.7 * (1 - u * 0.4), 1);
        }
      }
      const x0 = Math.round((cx - P.w * PX / 2) / PX) * PX, y0 = Math.round((cy - P.h * PX * 0.7) / PX) * PX;
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = IC[1];
      ctx.fillRect(x0 + PX * 4, y0 + P.h * PX * 0.86, (P.w - 8) * PX, PX * 3);
      ctx.globalAlpha = 1;
      ctx.drawImage(P.c, x0, y0, P.w * PX, P.h * PX);
    }
    ctx.restore();
  }
  /** Montes que ficam depois do deslize (usado quando o piso base já mostra a laje). */

  /* ================= fundo: caverna, muro de gelo, fresta e mar ================= */
  const BG_WT = 60, BG_HT = 46;
  let BG = null;
  function bgSteps(ts) {
    if (BG) return [];
    const GW = BG_WT * 16, GH = BG_HT * 16;
    const st = { GW, GH, base: new Uint32Array(GW * GH), vein: new Uint32Array(GW * GH) };
    const NSTEP = 5, steps = [];
    const R = R_PLAT, VEIN = hexRGB(GL[3]);
    const SEA = ['#44566a', '#3a4b5f', '#31404f', '#283644', '#202b37'];
    const SKY = ['#a3b4c4', '#94a6b8', '#8497aa', '#76889b', '#687a8d'];
    for (let s = 0; s < NSTEP; s++) {
      steps.push(() => {
        const r0 = Math.floor(GH * s / NSTEP), r1 = Math.floor(GH * (s + 1) / NSTEP);
        for (let Y = r0; Y < r1; Y++) {
          const y = (Y + 0.5) * PX - GH * PX / 2, ty = y / ts;
          for (let X = 0; X < GW; X++) {
            const x = (X + 0.5) * PX - GW * PX / 2, tx = x / ts, i = Y * GW + X;
            const rt = Math.hypot(tx, ty);
            let c;
            if (rt < R - 0.06) { st.base[i] = pack(IC_RGB[0][0], IC_RGB[0][1], IC_RGB[0][2], 255); continue; }
            const q = Math.hypot(tx, ty + WALL_H);
            if (q < R && ty < 0) {
              const yEdge = -Math.sqrt(Math.max(0, R * R - tx * tx));
              const hv = clamp(yEdge - ty, 0, WALL_H);
              const v = hv / WALL_H;
              // alvenaria escura coberta por uma película de gelo
              const nC = 7, cv = v * nC, crs = Math.floor(cv), fy = cv - crs;
              const blk = 1.7, off = hash(crs, 0, 281) * blk, bx = (tx + off) / blk, bi = Math.floor(bx), fx = bx - bi;
              const eh = Math.min(fy, 1 - fy) * (WALL_H * ts / nC), ev = Math.min(fx, 1 - fx) * blk * ts;
              const e = Math.min(eh, ev);
              let vv = 0.26 + 0.2 * v + (hash(bi, crs, 282) - 0.5) * 0.18;
              vv += (vnoise(x / (PX * 5), y / (PX * 5), 283) - 0.5) * 0.22 + (vnoise(x / (PX * 1.6), y / (PX * 1.6), 284) - 0.5) * 0.1;
              // lâminas de gelo verticais, translúcidas
              const sheet = vnoise(tx * 2.4, v * 1.3, 285) + (vnoise(tx * 9, v * 2, 286) - 0.5) * 0.25;
              const iced = sheet > 0.5;
              let ci;
              if (iced) {
                const iv = 0.55 + (vnoise(x / (PX * 4), y / (PX * 9), 287) - 0.5) * 0.4 + v * 0.18 - (sheet - 0.5) * 0.3;
                ci = clamp(Math.floor(iv * 7 + bay(X, Y) * 0.9) + 1, 3, 9);
                c = IC_RGB[ci];
                if (sheet > 0.5 && sheet < 0.53) c = IC_RGB[9];
                st.vein[i] = pack(VEIN[0], VEIN[1], VEIN[2], iced && ci >= 7 ? 255 : 0);
              } else {
                ci = clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.4) + 1, 1, 6);
                c = ST_RGB[Math.min(5, ci)];
                if (e < PX * 1.9) c = (eh < ev ? (fy > 0.5 ? ST_RGB[5] : ST_RGB[1]) : (fx < 0.5 ? ST_RGB[4] : ST_RGB[1]));
                if (e < PX * 0.8) c = ST_RGB[0];
                // geada no topo dos blocos
                if (eh < ev && fy > 0.5 && e < PX * 3.2 && hash(X, Y, 288) > 0.3) c = IC_RGB[7 + (hash(X, Y, 289) > 0.6 ? 1 : 0)];
              }
              // pingentes de gelo pendurados na borda superior
              const hang = (WALL_H - hv) / WALL_H;
              const icl = vnoise(tx * 5.5, 3, 290), len = Math.pow(icl, 2.2) * 0.34;
              if (hang < len && Math.abs(frac(tx * 5.5) - 0.5) < 0.5 * (1 - hang / Math.max(0.01, len)) * 0.95) {
                c = hang < len * 0.4 ? IC_RGB[8 + (bay(X, Y) < 0.4 ? 1 : 0)] : IC_RGB[6 + (X & 1)];
                st.vein[i] = pack(VEIN[0], VEIN[1], VEIN[2], 255);
              }
              // fresta estreita para o mar cinzento
              const adx = Math.abs(tx - SLIT_X);
              const top = SLIT_H1 - 0.55 * Math.pow(adx / SLIT_W, 2);
              if (adx < SLIT_W + 0.16 && hv > SLIT_H0 - 0.1 && hv < top + 0.14) {
                const inside = adx < SLIT_W && hv > SLIT_H0 && hv < top;
                if (inside) {
                  const u = (hv - SLIT_H0) / (top - SLIT_H0);
                  const horizon = 0.4;
                  if (u < horizon) {
                    // mar: faixas de ondas e cristas
                    const wv = (u / horizon);
                    const wave = Math.sin(tx * 40 + wv * 30 + vnoise(tx * 6, wv * 4, 291) * 6);
                    let k = clamp(Math.floor((1 - wv) * 2.4 + 1.1 + wave * 0.8 + bay(X, Y) * 0.8), 0, 4);
                    c = hexRGB(SEA[4 - k > 4 ? 4 : 4 - k < 0 ? 0 : 4 - k]);
                    if (wave > 0.82 && hash(X, Y, 292) > 0.4) c = hexRGB('#c9d4de');
                  } else {
                    const su = (u - horizon) / (1 - horizon);
                    c = hexRGB(SKY[clamp(Math.floor(su * 4.4 + bay(X, Y) * 0.9), 0, 4)]);
                    // uma ilha distante na linha do horizonte
                    const ix = (tx - SLIT_X + 0.14) / 0.22, iy = (u - horizon) / 0.08;
                    if (ix > -1 && ix < 1 && iy >= 0 && iy < 1 - ix * ix * 0.9) c = hexRGB('#323f4d');
                  }
                  // profundidade: o lado esquerdo da fresta fica na sombra
                  if (tx - SLIT_X < -SLIT_W + 0.07) c = [c[0] * 0.65, c[1] * 0.68, c[2] * 0.72];
                } else c = (tx - SLIT_X) < 0 ? IC_RGB[9] : IC_RGB[6];                   // lábio gelado
              }
              // geada acumulada no pé do muro
              if (hv < 0.5) { const sd = (0.5 - hv) / 0.5; if (hash(X, Y, 293) < sd * 0.6 + (vnoise(x / (PX * 6), 3, 294) - 0.5) * 0.3) c = IC_RGB[clamp(Math.floor(8 + sd * 2.2 - bay(X, Y)), 7, 10)]; }
            } else if (rt < R + 1.15) {
              // pé do muro: blocos de gelo
              const ang = Math.atan2(ty, tx), bi = Math.floor((ang + Math.PI) / TAU * 60), fa = frac((ang + Math.PI) / TAU * 60);
              const crs = rt < R + 0.55 ? 0 : 1;
              const e = Math.min(fa * (TAU * rt * ts / 60), (1 - fa) * (TAU * rt * ts / 60));
              let vv = 0.4 + (hash(bi, crs, 295) - 0.5) * 0.25 + (vnoise(x / (PX * 4), y / (PX * 4), 296) - 0.5) * 0.2 - (rt - R) * 0.18;
              if (Math.abs(rt - (R + 0.55)) < PX / ts) vv = 0;
              c = IC_RGB[clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8), 1, 7)];
              if (e < PX * 0.9) c = IC_RGB[0];
              if (hash(X, Y, 297) > 0.97) c = IC_RGB[9];
            } else if (q < R + WALL_T && ty < R) {
              // topo do muro: laje coberta de neve
              const u = (q - R) / WALL_T;
              let vv = 0.55 + (vnoise(x / (PX * 6), y / (PX * 6), 298) - 0.5) * 0.3 - u * 0.25 + (vnoise(x / (PX * 1.8), y / (PX * 1.8), 299) - 0.5) * 0.12;
              c = IC_RGB[clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.3) + 1, 2, 9)];
              if (q < R + 0.07) c = IC_RGB[10];
              else if (q < R + 0.16) c = IC_RGB[8];
            } else {
              const n = vnoise(x / (PX * 9), y / (PX * 9), 300);
              c = IC_RGB[n > 0.58 && bay(X, Y) < (n - 0.54) * 2.5 ? 1 : 0];
            }
            const edge = smooth((Math.max(Math.abs(tx) / (BG_WT / 2), Math.abs(ty) / (BG_HT / 2)) - 0.84) / 0.16);
            if (edge > 0) c = [lerp(c[0], IC_RGB[0][0], edge), lerp(c[1], IC_RGB[0][1], edge), lerp(c[2], IC_RGB[0][2], edge)];
            st.base[i] = pack(c[0] | 0, c[1] | 0, c[2] | 0, 255);
          }
        }
      });
    }
    steps.push(() => {
      BG = { base: toCanvas(st.base, GW, GH), vein: toCanvas(st.vein, GW, GH), GW, GH, cx: GW * PX / 2, cy: GH * PX / 2, at: performance.now() };
    });
    return steps;
  }
  const bgReady = () => !!BG;
  /** o = { vein 0..1 (gelo do muro brilha), now } */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    const cam = G.Camera;
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = IC[0];
    ctx.fillRect(x0, y0, w, h);
    if (BG) {
      const bx = Math.round((ax - BG.cx) / PX) * PX, by = Math.round((ay - BG.cy) / PX) * PX;
      const sx = clamp(Math.floor((x0 - bx) / PX), 0, BG.GW), sy = clamp(Math.floor((y0 - by) / PX), 0, BG.GH);
      const ex = clamp(Math.ceil((x0 + w - bx) / PX), 0, BG.GW), ey = clamp(Math.ceil((y0 + h - by) / PX), 0, BG.GH);
      if (ex > sx && ey > sy) {
        ctx.globalAlpha = clamp((performance.now() - BG.at) / 900, 0, 1);      // o muro surge sem estalo
        ctx.drawImage(BG.base, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        ctx.globalAlpha = 1;
        if (o.vein > 0.01) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(o.vein * (0.55 + 0.1 * Math.sin(o.now * 2.3)), 0, 1);
          ctx.drawImage(BG.vein, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        }
      }
    }
    ctx.restore();
  }
  /** Mundo (px) do centro da fresta e do ponto onde a neve entra. */
  function slitPos(ax, ay, ts) { return { x: ax + SLIT_X * ts, y: ay + (SLIT_YEDGE - 1.45) * ts, yIn: ay + (SLIT_YEDGE - 0.75) * ts }; }
  /** Facho de luz azulada que entra pela fresta e a mancha que deixa no piso. k 0..1 */
  function drawShaft(ctx, ax, ay, ts, k, now) {
    if (k <= 0.01) return;
    const S = slitPos(ax, ay, ts);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fx = ax + 1.7 * ts, fy = ay + (SLIT_YEDGE + 1.9) * ts;
    const g = ctx.createLinearGradient(S.x, S.y, fx, fy);
    g.addColorStop(0, `rgba(150,200,240,${(0.2 * k).toFixed(3)})`);
    g.addColorStop(1, 'rgba(110,170,230,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(S.x - ts * 0.5, S.y + ts * 0.3);
    ctx.lineTo(S.x + ts * 0.5, S.y + ts * 0.3);
    ctx.lineTo(fx + ts * 1.5, fy + ts * 0.6);
    ctx.lineTo(fx - ts * 0.9, fy + ts * 0.9);
    ctx.closePath();
    ctx.fill();
    glow(ctx, fx + ts * 0.3, fy + ts * 0.55, ts * 1.9, ts * 0.8, 0.26 * k * (0.9 + 0.1 * Math.sin(now * 1.3)), 'rgba(170,215,250,0.7)', 'rgba(90,150,220,0.2)');
    ctx.restore();
  }

  /* ================= cristais ================= */
  let CRY = null;
  function crySmall(v) {
    if (!CRY) CRY = {};
    const key = 's' + v;
    if (CRY[key]) return CRY[key];
    const flip = v % 2 ? 1 : -1;
    const spec = {
      w: 26, h: 30, prisms: [
        { x: 13 + flip * 1, top: 4 + (v % 3) * 2, bot: 27, hw: 5.5 + (v % 2), lean: flip * 2, tip: 7 },
        { x: 13 - flip * 6, top: 14 + (v % 2) * 2, bot: 27, hw: 3.6, lean: -flip * 1.5, tip: 5 },
        { x: 13 + flip * 7, top: 17 - (v % 3), bot: 27, hw: 3.2, lean: flip * 1, tip: 4 }
      ]
    };
    CRY[key] = crystalBuild(spec, 300 + v);
    return CRY[key];
  }
  function cryBig(v) {
    if (!CRY) CRY = {};
    const key = 'b' + v;
    if (CRY[key]) return CRY[key];
    const flip = v % 2 ? 1 : -1;
    const spec = {
      w: 52, h: 72, prisms: [
        { x: 26 - flip * 12, top: 30 + (v % 2) * 4, bot: 66, hw: 7, lean: -flip * 2, tip: 8 },
        { x: 26 + flip * 13, top: 36 - (v % 3) * 2, bot: 67, hw: 6.4, lean: flip * 2, tip: 7 },
        { x: 26 + flip * 1, top: 3 + (v % 3), bot: 68, hw: 11.5, lean: flip * 2.5, tip: 18 },
        { x: 26 - flip * 4, top: 46, bot: 69, hw: 4.4, lean: -flip, tip: 5 }
      ]
    };
    CRY[key] = crystalBuild(spec, 340 + v);
    return CRY[key];
  }
  /** Cristais baixos junto ao muro. lit[i] 0..1. Retorna as posições (para os fragmentos). */
  function wallCrystals() {
    const out = [];
    for (let i = 0; i < NWALLCRY; i++) {
      // percorre o anel a partir da fresta, no sentido horário
      const a0 = Math.atan2(SLIT_YEDGE, SLIT_X);
      const a = a0 + i * TAU / NWALLCRY + (hash(i, 1, 310) - 0.5) * 0.1;
      out.push({ i, a, r: R_CRY + (hash(i, 2, 311) - 0.5) * 0.5, v: i % 4 });
    }
    return out;
  }
  function drawWallCrystals(ctx, ax, ay, ts, lit, now, gone) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const c of wallCrystals()) {
      const x = ax + Math.cos(c.a) * c.r * ts, y = ay + Math.sin(c.a) * c.r * ts * 0.97;
      if (!G.Camera.sees(x, y, 60)) continue;
      const C = crySmall(c.v), k = lit[c.i] || 0;
      const x0 = Math.round((x - C.w * PX / 2) / PX) * PX, y0 = Math.round((y - (C.h - 2) * PX) / PX) * PX;
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = IC[0];
      ctx.beginPath();
      ctx.ellipse(x, y + PX, PX * 9, PX * 3, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      const loss = gone && gone[c.i] ? gone[c.i] : 0;
      if (loss >= 1) continue;
      ctx.drawImage(C.base, x0, y0, C.w * PX, C.h * PX);
      if (k > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(k, 0, 1);
        ctx.drawImage(C.glow, x0, y0, C.w * PX, C.h * PX);
        ctx.globalCompositeOperation = 'source-over';
        glow(ctx, x, y - PX * 12, PX * 22, PX * 17, k * 0.5, 'rgba(150,230,255,0.7)', 'rgba(60,150,230,0.2)');
        // brilho refletido no gelo do piso
        glow(ctx, x - Math.cos(c.a) * ts * 0.4, y - Math.sin(c.a) * ts * 0.4 + PX * 3, ts * 1.2, ts * 0.45, k * 0.3, 'rgba(120,200,250,0.5)', 'rgba(50,120,220,0.15)');
      }
    }
    ctx.restore();
  }
  /** Fragmentos que se soltam do muro, ficam suspensos e caem. Estado por fragmento (id 0..n). */
  function drawShards(ctx, ax, ay, ts, t, M, now) {
    const cry = wallCrystals();
    const ids = [1, 3, 4, 6, 8, 9, 11];
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ids.forEach((ci, n) => {
      const c = cry[ci];
      const up0 = M.SHARD_UP + n * 0.18, fall0 = M.SHARD_FALL + n * 0.1;
      if (t < up0) return;
      const bx = ax + Math.cos(c.a) * c.r * ts, by = ay + Math.sin(c.a) * c.r * ts * 0.97;
      const tx = ax + Math.cos(c.a) * (c.r - 1.4) * ts, ty = ay + Math.sin(c.a) * (c.r - 1.4) * ts * 0.97;
      const rise = smooth((t - up0) / 1.1);
      const hover = Math.sin(now * 2.2 + n * 1.3) * 2.4;
      let x = lerp(bx, tx, rise), y = by - PX * 8 - rise * ts * 1.15 + hover - PX * 8;
      let land = 0;
      if (t >= fall0) {
        const fu = (t - fall0) / 0.62;
        if (fu >= 1) {
          // pousou: ainda pisca um instante e some
          land = (t - fall0 - 0.62);
          if (land > 1.4) return;
          y = ty + PX * 2;
          const k = 1 - land / 1.4;
          cell(ctx, x - PX, y, IC[10], 0.9 * k, 2);
          for (let q = 0; q < 6; q++) {
            const h = hash(n, q, 320), a = h * TAU, d = Math.min(1, land * 3) * (5 + h * 9);
            cell(ctx, x + Math.cos(a) * d, y - Math.abs(Math.sin(a)) * d * 0.8 + PX * 2, q % 2 ? IC[9] : GL[4], k * 0.9, 1);
          }
          glow(ctx, x, y, PX * 10, PX * 6, 0.4 * k, 'rgba(200,245,255,0.8)', 'rgba(90,170,240,0.2)');
          return;
        }
        y = lerp(y, ty, fu * fu);
      }
      const C = crySmall(2 + (n % 2));
      const sw = 0.55, sh = 0.58;
      const w = Math.round(C.w * sw), h = Math.round(C.h * sh);
      const sx = Math.round(x - w * PX / 2), sy = Math.round(y - h * PX / 2);
      ctx.globalAlpha = 1;
      ctx.drawImage(C.base, sx, sy, w * PX, h * PX);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(now * 5 + n);
      ctx.drawImage(C.glow, sx, sy, w * PX, h * PX);
      ctx.globalCompositeOperation = 'source-over';
      glow(ctx, x, y, PX * 14, PX * 12, 0.5, 'rgba(170,235,255,0.8)', 'rgba(70,150,230,0.22)');
      // sombra no chão enquanto flutua
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = IC[0];
      ctx.beginPath();
      ctx.ellipse(lerp(bx, tx, rise), ty + PX * 3, PX * 4, PX * 1.5, 0, 0, TAU);
      ctx.fill();
    });
    ctx.restore();
  }
  /** Cristal grande (cobertura). lit 0..1, shake px. */
  function drawColumn(ctx, cx, cy, ts, variant, now, lit, shake, o) {
    const C = cryBig(variant & 3);
    const sx = shake ? Math.round(Math.sin(now * 61 + variant) * shake) * PX : 0;
    const x0 = Math.round((cx - C.w / 2 * PX) / PX) * PX + sx, y0 = Math.round((cy + ts * 0.85 - (C.h - 2) * PX) / PX) * PX;
    if (!G.Camera.sees(cx, cy - ts, ts * 3)) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = IC[0];
    ctx.beginPath();
    ctx.ellipse(cx + sx, cy + ts * 0.95, ts * 1.05, ts * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(C.base, x0, y0, C.w * PX, C.h * PX);
    const breath = 0.1 + 0.05 * Math.sin(now * 1.6 + variant);
    const kk = clamp(Math.max(lit, (o && o.rest) || 0) + (lit > 0.02 ? 0 : 0), 0, 1) + breath * (o && o.rest ? 1 : 0);
    if (kk > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(kk, 0, 1);
      ctx.drawImage(C.glow, x0, y0, C.w * PX, C.h * PX);
      glow(ctx, x0 + C.w * PX * 0.5, y0 + C.h * PX * 0.5, ts * 1.1, ts * 1.4, kk * 0.4, 'rgba(150,230,255,0.7)', 'rgba(60,150,230,0.2)');
    }
    ctx.restore();
    if (o && o.dust) for (const age of o.dust) if (age >= 0 && age < 1.6) drawFlakeBurst(ctx, cx + sx, cy - ts * 0.9, age, 1.2, 330 + variant, (1 - age / 1.6) * 0.8);
  }

  /* ================= flocos, sopro, rajadas ================= */
  /** Pequeno grupo de flocos que se solta e cai (poeira de gelo). */
  function drawFlakeBurst(ctx, x, y, age, size, seed, a) {
    if (a < 0.02) return;
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const h = hash(i, seed, 120), h2 = hash(i, seed, 121);
      const ang = h * TAU, rr = (5 + h2 * 13) * size * Math.sqrt(age);
      cell(ctx, x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.4 + age * 10 * size * (0.4 + h2), IC[8 + (i & 1)], a * (0.55 + 0.4 * h), 1 + (h2 > 0.65 ? 1 : 0));
    }
    ctx.restore();
  }
  /** Nuvem de poeira de gelo no chão (impacto). */
  function drawPuff(ctx, x, y, age, size, seed, a) {
    if (a < 0.02) return;
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const h = hash(i, seed, 120), h2 = hash(i, seed, 121);
      const ang = h * TAU, rr = (6 + h2 * 14) * size * Math.sqrt(age);
      cell(ctx, x + Math.cos(ang) * rr, y - age * 12 * size * (0.4 + h2) + Math.sin(ang) * rr * 0.4, IC[7 + (i & 3) % 3], a * (0.55 + 0.4 * h), 1 + (h2 > 0.55 ? 1 : 0));
    }
    ctx.restore();
  }
  /** Onda circular no chão: faixa de cristais e brilho ciano. */
  function drawShock(ctx, ax, ay, rPx, a, col) {
    if (a < 0.02 || rPx < 8) return;
    const B = new Batch();
    const n = Math.min(620, Math.ceil(TAU * rPx / (PX * 1.2)));
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const w = Math.sin(th * 7 + rPx * 0.03) * 0.5 + Math.sin(th * 13) * 0.25;
      const r = rPx + w * PX * 1.6;
      const x = ax + Math.cos(th) * r, y = ay + Math.sin(th) * r * 0.97;
      const h = hash(i, 3, 140);
      B.add(h > 0.5 ? IC[10] : IC[9], a * (0.6 + 0.4 * h), x, y, h > 0.6 ? 3 : 2);
      B.add(IC[5], a * 0.6, x - Math.cos(th) * PX * 3, y - Math.sin(th) * PX * 3, 2);
      if (h > 0.45) B.add(GL[4], a * 0.6, x + Math.cos(th) * PX * 1.5, y + Math.sin(th) * PX * 1.5, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = col || 'rgba(120,205,255,0.5)';
    ctx.globalAlpha = a * 0.7;
    ctx.lineWidth = PX * 4;
    ctx.beginPath();
    ctx.ellipse(ax, ay, rPx, rPx * 0.97, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  /** Respiração: nuvem branca pequena que sobe e se desfaz. age 0..1 */
  function drawBreath(ctx, x, y, age, a, wind) {
    if (age < 0 || age > 1 || a <= 0.02) return;
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const h = hash(i, 5, 350), h2 = hash(i, 6, 351);
      const e = age * (0.5 + h * 0.7);
      const px = x + (h - 0.5) * 6 * (0.3 + age) + wind * age * 22 + e * 6 * (h2 - 0.3);
      const py = y - age * (14 + h2 * 10) - e * 4;
      const sz = age < 0.35 ? 1 : 2;
      cell(ctx, px, py, IC[9 + (i % 2)], a * (1 - age) * (0.55 + 0.35 * h), sz);
    }
    ctx.restore();
  }

  /** Plano determinístico: flocos que deslizam, flocos de vento, rodopio, névoa, neve do teto. */
  function makePlan(ts, M) {
    const rr = rng(6041);
    const S = slitPos(0, 0, ts);
    const P = { slide: [], gust: [], swirl: [], mist: [], fall: [], shardIds: [1, 3, 4, 6, 8, 9, 11], icefall: [] };
    // flocos que entram pela fresta, deslizam pelo gelo e param no centro
    for (let i = 0; i < 50; i++) {
      const a = rr() * TAU, r = (0.7 + rr() * 2.2) * ts;
      P.slide.push({
        s: 0.7 + i * 0.085 + rr() * 0.2, dur: 3.4 + rr() * 2.2,
        x0: S.x + (rr() - 0.5) * ts * 0.9, y0: S.yIn + rr() * ts * 0.5,
        x1: Math.cos(a) * r, y1: Math.sin(a) * r * 0.9,
        amp: (0.4 + rr() * 1.1) * ts, ph: rr() * TAU, f: 1 + rr() * 2, big: rr() < 0.28, seed: i
      });
    }
    // rajadas de vento: riscos rápidos entrando pela fresta no começo
    for (let i = 0; i < 40; i++) {
      P.gust.push({ s: 0.2 + rr() * 4.8, dur: 1.4 + rr() * 1.6, y: (rr() - 0.5) * 20 * ts, x: S.x + (rr() - 0.2) * 3 * ts - (rr() * 9) * ts, sp: 120 + rr() * 150, big: rr() < 0.3, seed: i });
    }
    // rodopio ao redor do Regice
    for (let i = 0; i < 90; i++) {
      P.swirl.push({ ph: rr() * TAU, r: (1.9 + rr() * 2.3) * ts, w: (0.35 + rr() * 0.9) * (rr() < 0.18 ? -1 : 1), z: rr() * ts * 1.6, big: rr() < 0.3, a0: 0.5 + rr() * 0.5, seed: i, s: rr() });
    }
    // névoa baixa: nuvens que giram em volta do centro
    for (let i = 0; i < 30; i++) {
      P.mist.push({ ph: rr() * TAU, r: (0.7 + rr() * 2.4), w: 0.16 + rr() * 0.22, v: i % 3, z: (rr() - 0.2) * 7, sc: 0.8 + rr() * 0.9, seed: i, out: 2.2 + rr() * 2.6 });
    }
    // neve fina que cai do teto da caverna
    for (let i = 0; i < 70; i++) P.fall.push({ x: (rr() - 0.5) * 22, ph: rr() * 26 * ts, sp: 12 + rr() * 26, w: rr() * TAU, big: rr() < 0.2 });
    // lascas de gelo que escorrem do corpo
    for (let i = 0; i < 46; i++) P.icefall.push({ t: i * 0.1 + rr() * 0.4, x: (rr() - 0.5) * 1.8, h: rr(), g: 0.55 + rr() * 0.5, sz: rr() < 0.3 ? 2 : 1, c: rr() < 0.4 ? 10 : 8 });
    return P;
  }

  /** Flocos que entram pela fresta e deslizam. fade 0..1 (some no tremor). */
  function drawSlideFlakes(ctx, P, ax, ay, ts, t, fade, now) {
    if (fade <= 0.01) return;
    ctx.save();
    const B = new Batch();
    for (const f of P.slide) {
      if (t < f.s) continue;
      const u = clamp((t - f.s) / f.dur, 0, 1), e = 1 - Math.pow(1 - u, 2.4);
      const lx = lerp(ax + f.x0, ax + f.x1, e), ly = lerp(ay + f.y0, ay + f.y1, e);
      const wob = Math.sin(u * Math.PI * f.f + f.ph) * f.amp * (1 - e) * 0.55;
      const x = lx + wob * 0.4, y = ly + wob * 0.15;
      if (!G.Camera.sees(x, y, 30)) continue;
      const rest = u >= 1;
      const a = fade * (rest ? 0.9 : 0.4 + 0.6 * Math.min(1, u * 5));
      if (a < 0.05) continue;
      B.add(IC[10], Math.min(1, a * 1.15), x, y, f.big ? 4 : 3);
      if (!rest) { B.add(IC[9], a * 0.6, x - PX * 4, y - PX, 2); B.add(IC[8], a * 0.4, x - PX * 5, y - PX * 1.5, 1); B.add(IC[7], a * 0.25, x - PX * 7, y - PX * 2, 1); }
      else B.add(IC[2], a * 0.4, x + PX, y + PX * (f.big ? 3 : 2), 2);
    }
    B.flush(ctx);
    ctx.restore();
  }
  /** Rajadas rápidas entrando pela fresta. k 0..1 */
  function drawGusts(ctx, P, ax, ay, ts, t, k, now) {
    if (k <= 0.01) return;
    ctx.save();
    const B = new Batch();
    for (const g of P.gust) {
      const u = (t - g.s) / g.dur;
      if (u < 0 || u > 1) continue;
      const x = ax + g.x + u * g.sp * g.dur * 0.8, y = ay + g.y * 0.4 - ts * 4 + u * ts * 7 + Math.sin(now * 3 + g.seed) * 3;
      if (!G.Camera.sees(x, y, 30)) continue;
      const a = k * Math.sin(u * Math.PI) * 0.8;
      B.add(IC[10], a, x, y, g.big ? 3 : 2);
      B.add(IC[9], a * 0.7, x - PX * 4, y - PX, 2);
      B.add(IC[8], a * 0.45, x - PX * 8, y - PX * 2, 2);
      B.add(IC[7], a * 0.25, x - PX * 12, y - PX * 3, 1);
    }
    B.flush(ctx);
    ctx.restore();
  }
  /** Rodopio de flocos em torno do Regice (nunca tocam nele). k 0..1, t0 = início da orbitação */
  function drawSwirl(ctx, P, ax, ay, ts, t, t0, k, now, back) {
    if (k <= 0.01) return;
    const B = new Batch();
    for (const s of P.swirl) {
      const ang = s.ph + (t - t0) * s.w * 1.25;
      const sy = Math.sin(ang);
      if ((sy < 0) !== !!back) continue;
      const rad = s.r * (1 + 0.08 * Math.sin(now * 0.9 + s.seed));
      const x = ax + Math.cos(ang) * rad, y = ay + sy * rad * 0.46 - s.z - Math.sin(now * 1.7 + s.seed) * 3 - ts * 0.15;
      if (!G.Camera.sees(x, y, 20)) continue;
      const a = k * s.a0 * clamp((t - t0 - s.s * 1.4) / 1.2, 0, 1);
      B.add(s.big ? IC[10] : IC[9], a, x, y, s.big ? 3 : 2);
      B.add(IC[8], a * 0.5, x - Math.sign(s.w) * Math.sin(ang) * PX * 3, y + PX, 2);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Neve fina que cai do teto atravessando a cena. k 0..1 */
  function drawSnowfall(ctx, P, ax, ay, ts, now, k) {
    if (k <= 0.01) return;
    const B = new Batch();
    const H = ts * 26;
    for (const p of P.fall) {
      const y = ay - ts * 14 + frac((p.ph + now * p.sp) / H) * H;
      const x = ax + p.x * ts + Math.sin(now * 0.7 + p.w) * 6;
      if (!G.Camera.sees(x, y, 10)) continue;
      B.add(p.big ? IC[10] : IC[9], k * (p.big ? 0.8 : 0.55), x, y, p.big ? 3 : 2);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= névoa baixa ================= */
  let MIST = null;
  function mistTex(v) {
    if (!MIST) MIST = [];
    if (MIST[v]) return MIST[v];
    const w = 56, h = 20, arr = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h * 0.58) / (h * 0.5);
      const d = Math.hypot(dx, dy * 1.3);
      let m = 1 - d + (vnoise(x / 5, y / 4, 360 + v) - 0.5) * 0.7 + (vnoise(x / 2, y / 2, 361 + v) - 0.5) * 0.2;
      if (m <= 0.12 || bay(x, y) > m * 1.5) continue;
      const c = IC_RGB[m > 0.5 ? 9 : m > 0.3 ? 8 : 7];
      arr[y * w + x] = pack(c[0], c[1], c[2], 255);
    }
    MIST[v] = { c: toCanvas(arr, w, h), w, h };
    return MIST[v];
  }
  /** Névoa fria em volta do centro. o = { amt 0..1, spread, hole, t, back: bool, ang: velocidade } */
  function drawMist(ctx, P, ax, ay, ts, o) {
    if (o.amt <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const m of P.mist) {
      const ang = m.ph + o.t * m.w * (o.spin || 1);
      const sy = Math.sin(ang);
      if ((sy < 0) !== !!o.back) continue;
      const rad = (m.r * 0.6 + o.spread * m.out * 0.5) * ts;
      const x = ax + Math.cos(ang) * rad, y = ay + sy * rad * 0.42 + m.z - o.lift;
      if (!G.Camera.sees(x, y, 60)) continue;
      const T = mistTex(m.v);
      const sc = m.sc * (0.9 + 0.5 * o.spread * 0.3);
      const w = Math.round(T.w * sc), h = Math.round(T.h * sc);
      // vazio em torno do corpo: a névoa se afasta
      const near = Math.hypot(Math.cos(ang) * rad, sy * rad * 0.42) / ts;
      const clear = o.hole > 0 ? clamp((near - 0.2) / (o.hole), 0, 1) : 1;
      ctx.globalAlpha = o.amt * 0.46 * clear * (0.8 + 0.2 * Math.sin(o.t * 0.8 + m.seed));
      if (ctx.globalAlpha < 0.03) continue;
      ctx.drawImage(T.c, Math.round((x - w * PX / 2) / PX) * PX, Math.round((y - h * PX / 2) / PX) * PX, w * PX, h * PX);
    }
    ctx.restore();
  }

  /* ================= corpo ================= */
  const SPR = { top: 3, rowHead: 12, rowArm: 12, armL: 9, armR: 22, ax: 15.5, ay: 27.5 };
  const FACE = [[15, 13], [11, 15], [13, 15], [15, 15], [17, 15], [19, 15], [15, 17]];
  const FACE_ORDER = [0, 1, 2, 3, 4, 5, 6];
  let tmpA = null, tmpB = null;
  const tmpC = (n, w, h) => {
    let c = n ? tmpA : tmpB;
    if (!c) { c = mk(w, h); if (n) tmpA = c; else tmpB = c; }
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    return c;
  };
  /** Corpo do Regice. o = { x, y (pés), depth px, wl, sil, bright, sheen (-1 off / 0..1), dots[7] 0..1 acesos, sockets bool,
   *  armsUp 0..1, headDy (px de sprite), a, frost 0..1 } */
  function drawBody(ctx, e, o) {
    const k = PX * e.anim.scale;
    const w = Math.ceil(44 * k) + 12, up = Math.ceil(34 * k), dn = Math.ceil(22 * k), h = up + dn + 8;
    const S = tmpC(1, w, h), A = tmpC(0, w, h);
    const g = S.getContext('2d'), gA = A.getContext('2d');
    const ox = Math.round(w / 2), oy = up;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S.width, S.height);
    g.imageSmoothingEnabled = false;
    g.filter = `brightness(${(o.bright == null ? 1 : o.bright).toFixed(2)})`;
    e.anim.draw(g, ox, oy, { alpha: 1 });
    g.filter = 'none';
    const px = (sx, sy) => [Math.round(ox + (sx - SPR.ax) * k), Math.round(oy + (sy - SPR.ay) * k)];
    // soquetes escuros no lugar dos pontos (o sprite tem pontos dourados: aqui o rosto é gelo)
    g.fillStyle = o.sockets === false ? '#9ab6ee' : '#4a66b6';
    for (const d of FACE) { const p = px(d[0], d[1]); g.fillRect(p[0], p[1], Math.ceil(k), Math.ceil(k)); }
    // luz e cor: silhueta escura, brilho que desce, geada
    g.save();
    g.globalCompositeOperation = 'source-atop';
    if (o.sil > 0.01) { g.globalAlpha = clamp(o.sil, 0, 1); g.fillStyle = 'rgb(8,20,52)'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    if (o.frost > 0.01) {
      const gr = g.createLinearGradient(0, oy - 28 * k, 0, oy + 2 * k);
      gr.addColorStop(0, `rgba(220,245,255,${(0.34 * o.frost).toFixed(3)})`);
      gr.addColorStop(1, `rgba(120,180,240,${(0.1 * o.frost).toFixed(3)})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    if (o.sheen != null && o.sheen >= 0 && o.sheen <= 1.2) {
      const yy = oy + (SPR.top - SPR.ay) * k + o.sheen * 28 * k;
      const gr = g.createLinearGradient(0, yy - 6 * k, 0, yy + 6 * k);
      gr.addColorStop(0, 'rgba(150,230,255,0)');
      gr.addColorStop(0.5, 'rgba(210,250,255,0.9)');
      gr.addColorStop(1, 'rgba(150,230,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
    // composição: cabeça, tronco e braços em fatias de píxel inteiro
    gA.setTransform(1, 0, 0, 1, 0, 0);
    gA.clearRect(0, 0, A.width, A.height);
    gA.imageSmoothingEnabled = false;
    const kk = Math.round(k);
    const rowY = r => Math.round(oy + (r - SPR.ay) * k);
    const colX = c => Math.round(ox + (c - SPR.ax) * k);
    const headY = rowY(SPR.rowHead), armY = rowY(SPR.rowArm), xL = colX(SPR.armL), xR = colX(SPR.armR);
    const lift = Math.round((o.armsUp || 0) * 5 * k), out = Math.round((o.armsUp || 0) * 2 * k);
    const hd = Math.round((o.headDy || 0) * k);
    const sl = (sx, sy, sw, sh, dx, dy) => { if (sw > 0 && sh > 0) gA.drawImage(S, sx, sy, sw, sh, dx, dy, sw, sh); };
    sl(0, 0, w, headY, 0, hd);                                          // cabeça
    sl(xL, headY, xR - xL, h - headY, xL, headY);                       // tronco
    sl(0, armY, xL, h - armY, -out, armY - lift);                       // braço esquerdo
    sl(xR, armY, w - xR, h - armY, xR + out, armY - lift);              // braço direito
    if (lift > 0) {
      // ombro: preenche o vazio entre o braço erguido e o tronco
      gA.fillStyle = '#7d9fe0';
      gA.fillRect(xL - Math.round(k * 0.5), armY - lift + Math.round(k * 4), Math.round(k * 1.6), lift);
      gA.fillRect(xR - Math.round(k * 0.5), armY - lift + Math.round(k * 4), Math.round(k * 1.6), lift);
    }
    if (o.wl != null) {
      gA.globalCompositeOperation = 'destination-in';
      gA.fillStyle = '#000';
      gA.fillRect(0, 0, w, clamp(oy + (o.wl - o.y), 0, h));
      gA.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    const sq = o.squash == null ? 1 : o.squash;
    ctx.drawImage(A, 0, 0, w, h, Math.round(o.x - ox), Math.round(o.y - oy * sq), w, Math.round(h * sq));
    ctx.restore();
    if (o.dots && sq === 1) drawDots(ctx, k, o.x, o.y, o.dots, o.wl);
  }
  /** Pontos do rosto acesos: ciano que respira, com halo. (x, y) = pés do sprite. */
  function drawDots(ctx, k, x, y, dots, wl) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let n = 0; n < 7; n++) {
      const v = dots[n];
      if (!(v > 0.02)) continue;
      const d = FACE[FACE_ORDER[n]];
      const X = Math.round(x + (d[0] - SPR.ax) * k), Y = Math.round(y + (d[1] - SPR.ay) * k);
      if (wl != null && Y > wl) continue;
      const kc = Math.ceil(k), vv = clamp(v, 0, 1);
      glow(ctx, X + k * 0.5, Y + k * 0.5, k * 5.5, k * 5.5, vv * 0.55, 'rgba(110,225,255,0.9)', 'rgba(50,150,255,0.28)');
      // núcleo ciano opaco (visível sobre o painel claro) com centro branco no pico
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = vv > 0.92 ? '#d8fbff' : vv > 0.55 ? '#3fd6ff' : '#2f86c8';
      ctx.fillRect(X, Y, kc, kc);
      ctx.fillStyle = '#0c3f7a';
      ctx.fillRect(X, Y + kc, kc, Math.max(1, Math.round(k * 0.35)));
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(vv * 0.6, 0, 1);
      ctx.fillStyle = GL[3];
      ctx.fillRect(X - Math.ceil(k * 0.6), Y, Math.ceil(k * 0.6), kc);
      ctx.fillRect(X + kc, Y, Math.ceil(k * 0.6), kc);
    }
    ctx.restore();
  }
  /** Posição (px de tela) de um ponto do rosto, para brilhos externos. */
  function faceDot(e, x, y, n) {
    const k = PX * e.anim.scale, d = FACE[n];
    return [x + (d[0] + 0.5 - SPR.ax) * k, y + (d[1] + 0.5 - SPR.ay) * k];
  }
  function drawBodyShadow(ctx, x, y, r, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = '#02050c';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r, r * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /** Lascas que escorrem do corpo e se desfazem no chão. rise = quanto do corpo já apareceu (0..1). */
  function drawIceFall(ctx, P, e, x, gy, t, t0, t1, bodyH, k) {
    ctx.save();
    const B = new Batch();
    for (const f of P.icefall) {
      const s = t0 + f.t;
      if (t < s || s > t1) continue;
      const u = (t - s) / f.g;
      const hx = x + f.x * 20 * k * 0.5 * (e.anim.scale), top = gy - bodyH * (0.15 + 0.8 * f.h);
      if (u >= 1.25) continue;
      const fy = lerp(top, gy - PX, Math.min(1, u * u));
      const a = u < 1 ? 0.9 : 0.9 * (1 - (u - 1) / 0.25);
      B.add(IC[f.c], a, hx, fy, f.sz);
      if (u < 1) B.add(IC[7], a * 0.5, hx, fy - PX * 2, 1);
      else { B.add(IC[10], a, hx - PX * 2, gy - PX * 2, 1); B.add(IC[9], a, hx + PX * 2, gy - PX * 3, 1); B.add(GL[4], a * 0.8, hx, gy - PX * 4, 1); }
    }
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= grade de cor ================= */
  /** o = { dark, dim, cool, haze, flash, rime } */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.18, w / 2, h * 0.52, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(4,10,24,${(o.dark * 0.2).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(3,8,20,${(o.dark * 0.5).toFixed(3)})`);
      g.addColorStop(1, `rgba(1,3,10,${Math.min(0.94, o.dark).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.dim > 0.01) {
      ctx.fillStyle = `rgba(6,12,30,${(o.dim * 0.62).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.cool > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(90,160,255,${(o.cool * 0.3).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.haze > 0.01) {
      ctx.fillStyle = `rgba(190,220,245,${(o.haze * 0.1).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.rime > 0.01) {
      // geada nas bordas da tela
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(210,235,255,0)');
      g.addColorStop(1, `rgba(210,235,255,${(o.rime * 0.38).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
      g.addColorStop(0, `rgba(190,238,255,${(o.flash * 0.42).toFixed(3)})`);
      g.addColorStop(1, `rgba(90,170,255,${(o.flash * 0.1).toFixed(3)})`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    PX, CPT, R_PLAT, R_C, R_HEP, R_ARC, NSPOKE, NWALLCRY, GL, IC, SPR, FACE,
    SPOKE_A, floorSteps, floorOf, bgSteps, bgReady, buildLines, wallCrystals, slitPos, slabList, makePlan,
    drawBackdrop, drawShaft, drawFloorBase, drawPlates, drawLines, drawInscriptions, drawFrost, drawPiles,
    drawWallCrystals, drawShards, drawColumn, drawSlideFlakes, drawGusts, drawSwirl, drawSnowfall, drawMist,
    drawBreath, drawPuff, drawShock, drawFlakeBurst, drawBody, drawDots, drawBodyShadow, drawIceFall, drawGrade, faceDot,
    glow, hash, smooth, lerp, clamp, bump
  };
})();
