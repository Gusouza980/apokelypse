/* ============ kyogre-fx.js — pixel art procedural do Kyogre na fenda ============
 * "O Despertar do Oceano". Plataforma circular de pedra escura (placas em anéis, sulcos gravados que
 * acendem em azul, rachaduras, poças, blocos quebrados com runas), oceano em pixel art com ondas,
 * redemoinho de espuma, rochedos que aparecem e somem, coluna d'água que se abre, arco de onda,
 * película de maré que invade o piso, chuva, névoa, relâmpagos, nuvens girando e o corpo do Kyogre
 * emergindo com a água escorrendo. Tudo em células de G.Sprites.PX píxeis.
 * As peças pesadas são rasterizadas uma vez; o resto sai de funções do tempo, para o debugSeek do
 * rift-boss.js poder pular para qualquer instante.
 */
G.KyogreFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const frac = v => v - Math.floor(v);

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
  /** Ruído de valor periódico (para texturas que se repetem sem emenda). */
  function pn(x, y, px, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const X0 = ((xi % px) + px) % px, X1 = (X0 + 1) % px, Y0 = ((yi % py) + py) % py, Y1 = (Y0 + 1) % py;
    return lerp(lerp(hash(X0, Y0, s), hash(X1, Y0, s), u), lerp(hash(X0, Y1, s), hash(X1, Y1, s), u), v);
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
  const SEA = ['#04101f', '#071c34', '#0b2c4c', '#11456b', '#1a6490', '#2f88b0', '#6cb4cc', '#b6e0ea', '#eef9fb'];
  const ST = ['#080c14', '#101722', '#18212f', '#212d40', '#2d3c54', '#3d5170', '#54698a', '#7b93ab', '#a9bccb'];
  const SEA_RGB = SEA.map(hexRGB);
  const ST_RGB = ST.map(hexRGB);
  const GLOW_C = [hexRGB('#3f9fe0'), hexRGB('#5fc4f4'), hexRGB('#a6ecff'), hexRGB('#8fe0ff')];

  /* ---------------- primitivas ---------------- */
  function blit(ctx, c, x, y) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x / PX) * PX, Math.round(y / PX) * PX, c.width * PX, c.height * PX);
  }
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    ctx.fillRect(sn(x), sn(y), s, s);
  }
  function line(ctx, x0, y0, x1, y1, color, a, n) {
    const dx = x1 - x0, dy = y1 - y0;
    const st = Math.max(1, Math.ceil(Math.hypot(dx, dy) / PX));
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    let lx = NaN, ly = NaN;
    for (let i = 0; i <= st; i++) {
      const x = sn(x0 + dx * i / st), y = sn(y0 + dy * i / st);
      if (x === lx && y === ly) continue;
      lx = x; ly = y;
      ctx.fillRect(x, y, s, s);
    }
  }
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(170,225,255,0.9)');
    g.addColorStop(0.45, outer || 'rgba(60,140,220,0.26)');
    g.addColorStop(1, 'rgba(30,90,190,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /** Agrupa células por cor/opacidade num Path2D: um fill por grupo em vez de um por célula. */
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
    rect(color, a, x, y, w, h) {
      const q = Math.round(clamp(a, 0, 1) * 10) / 10;
      if (q <= 0) return;
      const key = color + '|' + q;
      let p = this.m.get(key);
      if (!p) { p = new Path2D(); this.m.set(key, p); }
      p.rect(sn(x), sn(y), Math.max(PX, sn(w)), Math.max(PX, sn(h)));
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
  const patCache = new Map();
  /** Preenche (x0,y0,w,h) com uma textura que se repete, na escala `sc`, rolando (ox,oy) píxeis de mundo. */
  function fillPat(ctx, tex, x0, y0, w, h, sc, ox, oy) {
    let pat = patCache.get(tex);
    if (!pat) { pat = ctx.createPattern(tex, 'repeat'); patCache.set(tex, pat); }
    const S = tex.width * sc, S2 = tex.height * sc;
    const ax = Math.round((((ox % S) + S) % S) / PX) * PX, ay = Math.round((((oy % S2) + S2) % S2) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(x0 - S + ax, y0 - S2 + ay);
    ctx.scale(sc, sc);
    ctx.fillStyle = pat;
    ctx.fillRect((S - ax) / sc, (S2 - ay) / sc, w / sc, h / sc);
    ctx.restore();
  }

  /* ================= texturas do oceano ================= */
  let TX = null;
  function textures() {
    if (TX) return TX;
    const S = 96;
    const sw = mk(S, S), g = sw.getContext('2d'), im = g.createImageData(S, S), d = new Uint32Array(im.data.buffer);
    const lv = [SEA_RGB[2], SEA_RGB[3], SEA_RGB[4], SEA_RGB[5]];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = 0.5 * pn(x / 16, y / 7, 6, 14, 11) + 0.32 * pn(x / 6, y / 3.2, 16, 30, 12) + 0.18 * pn(x / 2.6, y / 2.6, 37, 37, 13);
      const k = clamp(Math.floor(n * 3.4 + bay(x, y) * 0.9 - 0.55), 0, 3);
      const c = lv[k];
      d[y * S + x] = pack(c[0], c[1], c[2], 255);
    }
    g.putImageData(im, 0, 0);
    const crest = mk(S, S), cs = mk(S, S);
    const cg = crest.getContext('2d'), sg = cs.getContext('2d');
    const r = rng(77);
    for (let i = 0; i < 64; i++) {
      const x = (r() * S) | 0, y = (r() * S) | 0, len = 4 + ((r() * 10) | 0), ph = r() * 6;
      for (let j = 0; j < len; j++) {
        const cx = (x + j) % S, cy = (y + Math.round(Math.sin(j * 0.55 + ph) * 0.8) + S) % S;
        const edge = j < 1 || j > len - 2;
        cg.fillStyle = edge ? SEA[5] : (j > len * 0.35 && j < len * 0.7 ? SEA[8] : SEA[7]);
        cg.globalAlpha = edge ? 0.7 : 0.95;
        cg.fillRect(cx, cy, 1, 1);
        sg.fillStyle = SEA[0];
        sg.globalAlpha = 0.55;
        sg.fillRect(cx, (cy + 2) % S, 1, 1);
      }
    }
    // coluna: faixas verticais de água subindo
    const CW = 64, CH = 96;
    const col = mk(CW, CH), cog = col.getContext('2d'), cim = cog.createImageData(CW, CH), cd = new Uint32Array(cim.data.buffer);
    const cl = [SEA_RGB[2], SEA_RGB[3], SEA_RGB[4], SEA_RGB[5], SEA_RGB[6]];
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const n = 0.55 * pn(x / 4.2, y / 24, 15, 4, 21) + 0.3 * pn(x / 1.8, y / 8, 35, 12, 22) + 0.15 * pn(x / 7, y / 3, 9, 32, 23);
      const k = clamp(Math.floor(n * 4.2 + bay(x, y) * 0.8 - 0.4), 0, 4);
      const c = cl[k];
      cd[y * CW + x] = pack(c[0], c[1], c[2], 255);
    }
    cog.putImageData(cim, 0, 0);
    for (let i = 0; i < 46; i++) {
      const x = (r() * CW) | 0, y = (r() * CH) | 0, len = 8 + ((r() * 22) | 0);
      cog.fillStyle = r() < 0.5 ? SEA[8] : SEA[7];
      cog.globalAlpha = 0.9;
      for (let j = 0; j < len; j++) cog.fillRect(x, (y + j) % CH, 1, 1);
    }
    for (let i = 0; i < 18; i++) { // bolhas
      const x = (r() * (CW - 3)) | 0, y = (r() * CH) | 0;
      cog.globalAlpha = 0.9; cog.fillStyle = SEA[8];
      cog.fillRect(x, y, 2, 1); cog.fillRect(x, (y + 1) % CH, 1, 1); cog.fillRect(x + 1, (y + 2) % CH, 1, 1);
      cog.fillStyle = SEA[3]; cog.fillRect(x + 1, (y + 1) % CH, 1, 1);
    }
    TX = { swell: sw, crest, cshadow: cs, col, S };
    return TX;
  }

  /* ================= plano: fases do tempo, rochas, redemoinho, gotas ================= */
  /** Velocidade das ondas ao longo do tempo (1 = normal). O mar "prende o fôlego" em HUSH. */
  function seaSpeed(M, t) {
    if (t < M.HUSH) return 1;
    if (t < M.HUSH + 0.5) return lerp(1, 0.05, smooth((t - M.HUSH) / 0.5));
    if (t < M.IMPACT) return 0.05;
    if (t < M.IMPACT + 2.2) return lerp(0.05, 1.0, smooth((t - M.IMPACT) / 2.2));
    if (t < M.CALL1) return lerp(1.0, 1.7, smooth((t - M.IMPACT - 2.2) / (M.CALL1 - M.IMPACT - 2.2)));
    return lerp(1.7, 2.4, smooth((t - M.CALL1) / (M.ARCH0 - M.CALL1)));
  }
  /** Velocidade angular (rad/s) do redemoinho de espuma (sentido horário). */
  function swirlSpeed(M, t) {
    if (t < M.SWIRL) return 0;
    if (t < M.SWIRL + 3.4) return 0.34 * smooth((t - M.SWIRL) / 3.4);
    if (t < M.CALL1) return lerp(0.34, 0.46, smooth((t - M.SWIRL - 3.4) / (M.CALL1 - M.SWIRL - 3.4)));
    return lerp(0.46, 0.78, smooth((t - M.CALL1) / (M.ARCH0 - M.CALL1)));
  }

  function makePlan(ts, M) {
    const plan = { ts };
    const DT = 0.05, NT = Math.ceil((M.END + 2) / DT);
    const ph = new Float32Array(NT + 1), sw = new Float32Array(NT + 1);
    for (let i = 1; i <= NT; i++) {
      const t = (i - 0.5) * DT;
      ph[i] = ph[i - 1] + seaSpeed(M, t) * DT;
      sw[i] = sw[i - 1] + swirlSpeed(M, t) * DT;
    }
    const look = (arr, t) => {
      const u = Math.max(0, t) / DT, i = Math.min(NT - 1, Math.floor(u)), f = Math.min(1, u - i);
      let v = lerp(arr[i], arr[i + 1], f);
      if (u > NT) v += (u - NT) * DT * (arr === ph ? seaSpeed(M, M.END) : swirlSpeed(M, M.END));
      return v;
    };
    plan.phase = t => look(ph, t);
    plan.swirl = t => look(sw, t);
    // rochedos longe: posição (tiles), semente, fase da onda
    plan.rocks = [
      [-17, -9, 1], [19, -6, 2], [-21, 7, 3], [16, 12, 4], [-9, 19, 5], [8, -22, 6], [-13, -19, 7], [24, 4, 8], [2, 24, 9], [-26, -2, 10]
    ].map(([x, y, s]) => ({ x, y, s, ph: s * 2.1, big: s % 3 === 0 }));
    // fitas de espuma do redemoinho
    const rr = rng(404);
    plan.streaks = [];
    for (let i = 0; i < 90; i++) {
      plan.streaks.push({ r: 12.4 + Math.pow(rr(), 0.8) * 20, a0: rr() * TAU, len: 0.05 + rr() * 0.12, w: rr() < 0.35 ? 2 : 1, hot: rr() });
    }
    // gotas que se soltam do mar e ficam suspensas
    plan.drops = [];
    for (let i = 0; i < 52; i++) {
      const a = rr() * TAU, r = 12 + rr() * 14;
      plan.drops.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, t0: M.SWIRL + 0.6 + rr() * 5.2, rise: 0.5 + rr() * 0.4, hang: 0.9 + rr() * 1.4, fall: 0.5 + rr() * 0.3, h: 26 + rr() * 52, big: rr() < 0.3 });
    }
    // pedrinhas que se deslocam nas rachaduras e gotas que saltam das poças
    plan.pebbles = [];
    for (let i = 0; i < 20; i++) {
      const a = rr() * TAU, r = 3.4 + rr() * 7.2;
      plan.pebbles.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, dx: (rr() - 0.5) * 9, dy: (rr() - 0.5) * 7, k: rr() });
    }
    plan.hops = [];
    for (let i = 0; i < 30; i++) {
      const a = rr() * TAU, r = 3.4 + rr() * 7.2;
      plan.hops.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, t0: M.SHADOW + rr() * (M.SHADOW_END - M.SHADOW), h: 8 + rr() * 16 });
    }
    // névoa baixa
    plan.mist = [];
    for (let i = 0; i < 40; i++) {
      const a = rr() * TAU, r = 2 + rr() * 22;
      plan.mist.push({ a, r, sp: (rr() - 0.4) * 0.06, v: (rr() * 3) | 0, k: 0.5 + rr() * 0.6, y: (rr() - 0.5) * 0.5 });
    }
    // pontas da película que invade (tiles)
    plan.tongue = new Float32Array(180);
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * TAU;
      plan.tongue[i] = (vnoise(Math.cos(a) * 2.4 + 9, Math.sin(a) * 2.4 + 9, 61) - 0.5) * 2 + (vnoise(Math.cos(a) * 7 + 3, Math.sin(a) * 7 + 3, 62) - 0.5) * 0.9;
    }
    return plan;
  }

  /* ================= rochedos ================= */
  const rockCache = {};
  function makeRock(seed, big) {
    const key = seed + (big ? 'b' : 's');
    if (rockCache[key]) return rockCache[key];
    const W = big ? 38 : 28, H = big ? 46 : 32;
    const c = mk(W, H), g = c.getContext('2d');
    const r = rng(seed * 31 + 7);
    const prof = [];
    for (let y = 0; y < H; y++) {
      const u = y / (H - 1);
      let hw = W * 0.5 * (0.26 + 0.74 * Math.pow(u, 0.7)) * (0.86 + 0.28 * vnoise(y / 4, seed, 5));
      if (y < 3) hw *= 0.5 + y * 0.17;
      prof.push(hw);
    }
    const cx = W / 2 + (r() - 0.5) * 2;
    for (let y = 0; y < H; y++) {
      const hw = prof[y];
      for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
        if (x < 0 || x >= W) continue;
        const edge = Math.min(x - (cx - hw), (cx + hw) - x);
        const side = (x - cx) / Math.max(1, hw);
        let v = 0.5 - side * 0.34 + (vnoise(x / 3, y / 3, seed) - 0.5) * 0.42 + (y % 6 === 0 ? -0.1 : 0);
        if (y < 4) v += 0.18;
        v = clamp(v, 0, 1);
        let k = Math.floor(v * 5 + bay(x, y) * 0.7 - 0.1);
        k = clamp(k, 0, 5);
        let col = ST[1 + k];
        if (edge < 1) col = ST[0];
        if (y > H - 6) col = ST[Math.max(0, 1 + k - 1)];
        if (y < 3 && hash(x, y, seed) > 0.55) col = ST[8];       // sal / gaivotas
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    return (rockCache[key] = c);
  }

  function drawRocks(ctx, plan, ax, ay, ts, o) {
    const cam = G.Camera;
    const order = plan.rocks.slice().sort((a, b) => a.y - b.y);
    for (const rk of order) {
      const x = ax + rk.x * ts, y = ay + rk.y * ts;
      if (!cam.sees(x, y, 160)) continue;
      const c = makeRock(rk.s, rk.big);
      const wv = 0.5 + 0.5 * Math.sin(o.ph * 0.9 + rk.ph);
      // maré baixa em HUSH: as pedras emergem mais
      const vis = clamp(lerp(0.52, 1, wv) + o.low * 0.22, 0.3, 1);
      const hVis = Math.max(4, Math.round(c.height * vis));
      const dy = (c.height - hVis);
      const bx = Math.round((x - c.width * PX / 2) / PX) * PX, by = Math.round((y - c.height * PX) / PX) * PX;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.drawImage(c, 0, 0, c.width, hVis, bx, by + dy * PX, c.width * PX, hVis * PX);
      // linha d'água: espuma que vai e vem na base
      const baseY = by + c.height * PX;
      const sp = Math.sin(o.ph * 1.6 + rk.ph * 2);
      for (let i = -2; i < c.width + 2; i++) {
        const h2 = hash(i, rk.s, 41);
        const yy = baseY - PX * (1 + Math.round(1.4 + sp * 1.2 * h2));
        cell(ctx, bx + i * PX, yy, h2 > 0.55 ? SEA[8] : SEA[7], 0.85, 1);
        if (h2 > 0.7) cell(ctx, bx + i * PX, yy + PX, SEA[6], 0.6, 1);
      }
      // marolas ao redor
      const rw = c.width * PX * (0.62 + 0.18 * Math.sin(o.ph * 0.7 + rk.ph));
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = SEA[7];
      ctx.lineWidth = PX;
      ctx.beginPath();
      ctx.ellipse(x, baseY + PX, rw, rw * 0.28, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ================= oceano ================= */
  function drawSea(ctx, ax, ay, ts, o) {
    const cam = G.Camera, T = textures();
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    const I = o.I == null ? 0.8 : o.I, ph = o.ph;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = SEA[1];
    ctx.fillRect(x0, y0, w, h);
    fillPat(ctx, T.swell, x0, y0, w, h, PX, ph * 7, ph * 3);
    // luz rasa perto da plataforma, escuro longe
    const g = ctx.createRadialGradient(ax, ay + ts, ts * 10, ax, ay + ts, ts * 34);
    g.addColorStop(0, 'rgba(70,160,176,0.30)');
    g.addColorStop(0.3, 'rgba(30,100,140,0.10)');
    g.addColorStop(1, `rgba(2,8,18,${(0.52 + 0.26 * (o.dark || 0)).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
    // cristas de onda: somem quando o mar para
    ctx.globalAlpha = (0.2 + 0.72 * I) * 0.95;
    fillPat(ctx, T.crest, x0, y0, w, h, PX, ph * 18, ph * 5 + 40);
    ctx.globalAlpha = (0.16 + 0.55 * I) * 0.85;
    fillPat(ctx, T.crest, x0, y0, w, h, PX * 2, -ph * 9 + 90, ph * 3);
    ctx.globalAlpha = 0.5;
    fillPat(ctx, T.cshadow, x0, y0, w, h, PX, ph * 18, ph * 5 + 40);
    // mar parado: reflexo liso do céu carregado
    if (o.calm > 0.01) {
      const sg = ctx.createLinearGradient(0, y0, 0, y0 + h);
      sg.addColorStop(0, `rgba(120,170,200,${(0.1 * o.calm).toFixed(3)})`);
      sg.addColorStop(1, `rgba(40,80,110,${(0.2 * o.calm).toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = sg;
      ctx.fillRect(x0, y0, w, h);
    }
    if (o.flash > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.flash * 0.45, 0, 1);
      fillPat(ctx, T.crest, x0, y0, w, h, PX, ph * 18, ph * 5 + 40);
      ctx.globalAlpha = clamp(o.flash * 0.12, 0, 1);
      ctx.fillStyle = 'rgb(80,120,176)';
      ctx.fillRect(x0, y0, w, h);
    }
    ctx.restore();
    // fitas de espuma girando em volta da plataforma
    if (o.swirlK > 0.01) drawSwirl(ctx, o.plan, ax, ay, ts, o.swirlAng, o.swirlK, o.flash || 0);
  }

  function drawSwirl(ctx, plan, ax, ay, ts, ang, k, flash) {
    const B = new Batch();
    for (const s of plan.streaks) {
      const rr = s.r * ts;
      const a = s.a0 + ang * (1.25 - s.r / 42);
      const n = Math.max(3, Math.round(s.len * rr / (PX * 2)));
      const vis = clamp(k * (0.5 + s.hot * 0.5), 0, 1);
      for (let j = 0; j < n; j++) {
        const u = j / n;
        if (hash(j >> 1, (s.a0 * 1000) | 0, 44) > 0.72) continue;     // fita quebrada em trechos
        const th = a - u * s.len;                                       // cauda para trás (sentido horário)
        const x = ax + Math.cos(th) * rr, y = ay + Math.sin(th) * rr;
        const f = Math.pow(1 - u, 1.2);
        const wob = Math.round(Math.sin(th * 14 + s.a0 * 5) * 0.8);
        B.add(f > 0.6 ? SEA[8] : f > 0.3 ? SEA[7] : SEA[6], vis * (0.3 + 0.6 * f), x, y + wob * PX, 2);
        if (s.w > 1) B.add(SEA[5], vis * 0.4 * f, x + Math.cos(th + Math.PI / 2) * PX * 2, y + Math.sin(th + Math.PI / 2) * PX * 2, 1);
      }
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= plataforma ================= */
  const R_RINGS = [0, 1.35, 2.7, 5.2, 7.9, 11.6];
  const SEC_N = [6, 12, 14, 18, 26];
  const GROOVES = [3.55, 6.45, 9.3];
  const R_CEN = 2.7;

  function makeFloor(ts) {
    const Rd = 11.3 * ts;
    const half = Math.ceil((Rd + 1.0 * ts) / PX / 2) * 2 * PX;
    const D = Math.round(1.55 * ts / PX) * PX;
    const GW = half * 2 / PX, GH = (half * 2 + D) / PX, N = GW * GH;
    const CX = half, CY = half;
    const base = new Uint32Array(N), glw = new Uint32Array(N), hal = new Uint32Array(N);
    const film = new Uint32Array(N), shn = new Uint32Array(N), pud = new Uint32Array(N);
    const crk = new Uint8Array(N);
    const gmask = new Uint8Array(N);          // 1 = sulco aberto; 0 = nada
    const inTop = new Uint8Array(N);
    const rimAt = ang => Rd + (vnoise(Math.cos(ang) * 2.1 + 20, Math.sin(ang) * 2.1 + 20, 7) - 0.5) * 0.34 * ts
      + (vnoise(Math.cos(ang) * 7 + 5, Math.sin(ang) * 7 + 5, 8) - 0.5) * 0.14 * ts;
    const idx = (x, y) => {
      const X = Math.floor((x + CX) / PX), Y = Math.floor((y + CY) / PX);
      return X < 0 || Y < 0 || X >= GW || Y >= GH ? -1 : Y * GW + X;
    };
    // rachaduras
    const rr = rng(1717);
    const crack = (x, y, a, len, depth) => {
      let px = x, py = y;
      const st = PX * 0.8;
      for (let i = 0; i < len; i++) {
        a += (rr() - 0.5) * 0.55;
        px += Math.cos(a) * st; py += Math.sin(a) * st;
        const k = idx(px, py);
        if (k >= 0) { crk[k] = 1; if (rr() < 0.3) { const k2 = idx(px + PX, py); if (k2 >= 0) crk[k2] = 1; } }
        if (depth < 2 && rr() < 0.035) crack(px, py, a + (rr() < 0.5 ? 0.9 : -0.9), (len - i) * (0.4 + rr() * 0.3), depth + 1);
      }
    };
    for (let i = 0; i < 17; i++) {
      const a = rr() * TAU, r0 = (10.4 + rr() * 0.8) * ts;
      crack(Math.cos(a) * r0, Math.sin(a) * r0, a + Math.PI + (rr() - 0.5) * 0.7, Math.round((3 + rr() * 5.5) * ts / (PX * 0.8)), 0);
    }
    for (let i = 0; i < 6; i++) {
      const a = rr() * TAU, r0 = (3.2 + rr() * 3) * ts;
      crack(Math.cos(a) * r0, Math.sin(a) * r0, rr() * TAU, Math.round((1.2 + rr() * 2.2) * ts / (PX * 0.8)), 1);
    }
    // sulco (com erosão) e glifos
    const grooveAt = (rad, ang, x, y) => {
      for (let i = 0; i < 3; i++) {
        const gR = GROOVES[i] * ts, d = Math.abs(rad - gR);
        const w = 0.062 * ts;
        if (d < w + PX * 1.1) {
          const er = vnoise(Math.cos(ang) * 3.1 + i * 7, Math.sin(ang) * 3.1 + i * 7, 30 + i);
          return { i, d, w, open: er > 0.3 };
        }
      }
      return null;
    };
    const ramps = [
      [ST_RGB[2], ST_RGB[3], ST_RGB[4], ST_RGB[5], ST_RGB[6]],
      [ST_RGB[1], ST_RGB[3], ST_RGB[4], ST_RGB[4], ST_RGB[5]]
    ];
    const secId = (ring, rad, ang) => {
      const n = SEC_N[ring], off = ring * 0.37;
      const f = (ang + Math.PI) / TAU * n + off;
      const sec = Math.floor(f);
      return { sec: ((sec % n) + n) % n, df: frac(f), n };
    };
    for (let Y = 0; Y < GH; Y++) {
      const y = (Y + 0.5) * PX - CY;
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - CX, i = Y * GW + X;
        const rad = Math.hypot(x, y);
        if (rad > Rd * 1.1 && y < 0) continue;
        const ang = Math.atan2(y, x), rrim = rimAt(ang);
        if (rad < rrim) {
          // ---- superfície ----
          inTop[i] = 1;
          const rt = rad / ts;
          let ring = 0;
          while (ring < 4 && rt >= R_RINGS[ring + 1]) ring++;
          const { sec, df, n } = secId(ring, rad, ang);
          const dAng = Math.min(df, 1 - df) * (TAU / n) * rad;
          const dRad = Math.min(rad - R_RINGS[ring] * ts, R_RINGS[ring + 1] * ts - rad);
          const dm = Math.min(dAng, dRad);
          const id = hash(ring, sec, 91);
          const rp = ramps[id < 0.34 ? 1 : 0];
          let v = 0.42 + (id - 0.5) * 0.22 + (vnoise(x / (PX * 5), y / (PX * 5), 17) - 0.5) * 0.34 + (vnoise(x / (PX * 1.6), y / (PX * 1.6), 18) - 0.5) * 0.2;
          if (rt < R_CEN) v += 0.16;                                   // disco central mais claro e elevado
          if (rt > 9.4) v -= 0.1 * ((rt - 9.4) / 2);                   // borda lavada e escura
          if (dm < PX * 0.95) v = -0.2;                                // argamassa
          else if (dm < PX * 2.1) v -= 0.1;                            // chanfro
          else if (dm < PX * 3.1 && (x + y) * (dAng < dRad ? 1 : -1) < 0) v += 0.06;
          if (hash(X, Y, 19) > 0.985) v += 0.28;                        // sal
          // manchas de maré (verde-azuladas) perto da borda
          const stain = clamp((rt - 8.3) / 2.8, 0, 1) * vnoise(x / (PX * 7), y / (PX * 7), 29);
          let k = clamp(Math.floor(v * 5 + bay(X, Y) * 0.8 - 0.15), 0, 4);
          let c = rp[k];
          if (stain > 0.3) c = [c[0] * 0.8, c[1] * 0.96 + 6, c[2] * 1.02 + 6];
          // disco central: sombra e luz na borda
          if (rt > R_CEN - 0.14 && rt <= R_CEN) c = ST_RGB[7];
          else if (rt > R_CEN && rt < R_CEN + 0.16) c = ST_RGB[0];
          // espiral de ondas no centro
          if (rt < 2.05 && rt > 0.18) {
            const p = 0.58;
            const f = rt / p - ang / TAU;
            const dd = Math.abs(f - Math.round(f)) * p * ts;
            if (dd < PX * 0.95) { c = [6, 10, 18]; gmask[i] = 4; }
            else if (dd < PX * 1.9 && f - Math.round(f) < 0) c = ST_RGB[6];
          }
          // sulcos concêntricos
          const gr = rt > 3 ? grooveAt(rad, ang, x, y) : null;
          if (gr) {
            if (gr.d < gr.w + PX * 0.2) {
              if (gr.open) { c = [6, 10, 18]; gmask[i] = gr.i + 1; }
              else c = ST_RGB[1];
            } else if (gr.d < gr.w + PX * 1.1 && rad > GROOVES[gr.i] * ts) c = ST_RGB[6];
          }
          // marcas radiais (régua de maré) cruzando os sulcos
          for (let gi = 0; gi < 3; gi++) {
            const gR = GROOVES[gi] * ts;
            if (Math.abs(rad - gR) < ts * 0.34) {
              const nn = 12 + gi * 4, ff = frac(ang / TAU * nn + gi * 0.21);
              if (Math.min(ff, 1 - ff) * (TAU / nn) * rad < PX * 0.6) {
                if (Math.abs(rad - gR) > ts * 0.07) { c = [6, 10, 18]; if (hash(Math.floor(ang / TAU * nn), gi, 5) > 0.35) gmask[i] = gi + 1; }
              }
            }
          }
          if (crk[i]) c = [5, 8, 14];
          else if (i > GW && crk[i - GW] && c !== ST_RGB[0]) c = [c[0] * 1.18 + 6, c[1] * 1.18 + 8, c[2] * 1.18 + 12];
          // lábio da borda
          if (rad > rrim - PX * 1.6) c = ST_RGB[7];
          else if (rad > rrim - PX * 4) c = [c[0] * 0.72, c[1] * 0.78 + 3, c[2] * 0.9 + 6];
          base[i] = pack(clamp(c[0], 0, 255) | 0, clamp(c[1], 0, 255) | 0, clamp(c[2], 0, 255) | 0, 255);
        } else {
          // ---- penhasco ----
          const ys = y - D;
          const inShift = Math.hypot(x, ys) < rimAt(Math.atan2(ys, x));
          const inBand = y > 0 && y < D && Math.abs(x) < Rd;
          if (!(inShift || inBand)) continue;
          const yTop = Math.sqrt(Math.max(0, Rd * Rd - x * x));
          const dd = Math.max(0, y - yTop), f = clamp(dd / D, 0, 1);
          let v = 0.62 - f * 0.55 + (pn(X / 2, Y / 14, 80, 12, 33) - 0.5) * 0.4 + (vnoise(X / 5, Y / 4, 34) - 0.5) * 0.2;
          if (Y % 6 === 0) v -= 0.12;
          let k = clamp(Math.floor(v * 5 + bay(X, Y) * 0.7 - 0.1), 0, 4);
          let c = ramps[0][k];
          if (f > 0.78) c = [c[0] * 0.7 + 4, c[1] * 0.85 + 8, c[2] * 0.95 + 16];    // base molhada
          if (hash(X, Y, 36) > 0.975 && f > 0.35) c = ST_RGB[7];                  // cracas
          base[i] = pack(c[0] | 0, c[1] | 0, c[2] | 0, 255);
        }
      }
    }
    // brilho dos sulcos: núcleo + halo
    const sp = 3;
    for (let Y = 0; Y < GH; Y++) for (let X = 0; X < GW; X++) {
      const i = Y * GW + X, m = gmask[i];
      if (!m) continue;
      const c = GLOW_C[m - 1];
      glw[i] = pack(c[0], c[1], c[2], 255);
      for (let dy = -sp; dy <= sp; dy++) for (let dx = -sp; dx <= sp; dx++) {
        const X2 = X + dx, Y2 = Y + dy;
        if (X2 < 0 || Y2 < 0 || X2 >= GW || Y2 >= GH) continue;
        const j = Y2 * GW + X2;
        if (!inTop[j]) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > sp + 0.2) continue;
        const a = Math.round(150 * (1 - dist / (sp + 0.5)));
        if (((hal[j] >>> 24) & 255) < a) hal[j] = pack(c[0], c[1], c[2], a);
      }
    }
    // película de maré + brilho + poças
    const P = new Uint8Array(N);
    for (let Y = 0; Y < GH; Y++) for (let X = 0; X < GW; X++) {
      const i = Y * GW + X;
      if (!inTop[i]) continue;
      const x = (X + 0.5) * PX - CX, y = (Y + 0.5) * PX - CY, rad = Math.hypot(x, y), rt = rad / ts;
      const ang = Math.atan2(y, x), rrim = rimAt(ang);
      if (rad > rrim - PX * 2.2) continue;
      // película
      const n = vnoise(X / 14, Y / 4.2, 51) * 0.7 + vnoise(X / 5, Y / 2, 52) * 0.3;
      const kk = clamp(Math.floor(n * 3 + bay(X, Y) * 0.6 - 0.2), 0, 2);
      const fc = [[38, 114, 162, 76], [32, 104, 152, 86], [50, 132, 176, 66]][kk];
      let a = fc[3], cr = fc[0], cg = fc[1], cb = fc[2];
      if (crk[i]) a = 34;
      if (vnoise(X / 9, Y / 2.4, 53) > 0.8 && bay(X, Y) > 0.5) { cr = 150; cg = 214; cb = 238; a = 120; }
      film[i] = pack(cr, cg, cb, a);
      if (hash(X, Y, 54) > 0.99) {
        shn[i] = pack(230, 251, 255, 215);
        if (X + 1 < GW) shn[i + 1] = pack(190, 240, 255, 150);
      }
      // poças: baixos naturais perto dos sulcos e das rachaduras
      if (rt > 3.0) {
        const f = vnoise(x / (PX * 9), y / (PX * 9), 55) * 0.62 + vnoise(x / (PX * 3.4), y / (PX * 3.4), 56) * 0.38;
        const nearCrack = crk[i] || (i > 1 && crk[i - 1]) || (i > GW && crk[i - GW]);
        if (f > 0.7 || (nearCrack && f > 0.6) || (gmask[i] && f > 0.52)) P[i] = 1;
      }
    }
    for (let i = GW + 1; i < N - GW - 1; i++) {
      if (!P[i]) continue;
      let c = [24, 88, 136, 132];
      if (!P[i - GW]) c = [8, 38, 66, 170];
      else if (!P[i + GW]) c = [118, 200, 228, 140];
      else if (hash(i % GW, (i / GW) | 0, 57) > 0.93) c = [150, 220, 240, 190];
      pud[i] = pack(c[0], c[1], c[2], c[3]);
    }
    const toCanvas = arr => {
      const c = mk(GW, GH), g = c.getContext('2d'), im = g.createImageData(GW, GH);
      new Uint32Array(im.data.buffer).set(arr);
      g.putImageData(im, 0, 0);
      return c;
    };
    return {
      base: toCanvas(base), glow: toCanvas(glw), halo: toCanvas(hal), film: toCanvas(film), shine: toCanvas(shn), pud: toCanvas(pud),
      W: GW * PX, H: GH * PX, cx: CX, cy: CY, ts, Rd, D
    };
  }
  function blitF(ctx, c, F, ax, ay) {
    ctx.drawImage(c, Math.round((ax - F.cx) / PX) * PX, Math.round((ay - F.cy) / PX) * PX, c.width * PX, c.height * PX);
  }
  function drawFloorBase(ctx, F, ax, ay) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blitF(ctx, F.base, F, ax, ay);
    ctx.restore();
  }
  function drawPuddles(ctx, F, ax, ay, now, flow) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blitF(ctx, F.pud, F, ax, ay);
    ctx.restore();
  }
  /** Acende os sulcos em azul. ringA[i] 0..1 (i = 0..2 anéis), cA = espiral central. */
  function drawGlow(ctx, F, ax, ay, ringA, cA) {
    const ts = F.ts;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    const pass = (a, r0, r1) => {
      if (a <= 0.01) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ax, ay, r1, 0, TAU);
      if (r0 > 0) ctx.arc(ax, ay, r0, 0, TAU, true);
      ctx.clip('evenodd');
      ctx.globalAlpha = clamp(a * 0.85, 0, 1);
      blitF(ctx, F.halo, F, ax, ay);
      ctx.globalAlpha = clamp(a, 0, 1);
      blitF(ctx, F.glow, F, ax, ay);
      ctx.restore();
    };
    pass(cA, 0, ts * 3.0);
    const mid = [GROOVES[0], GROOVES[1], GROOVES[2]];
    for (let i = 0; i < 3; i++) pass(ringA[i], (i === 0 ? 3.0 : (mid[i - 1] + mid[i]) / 2) * ts, (i === 2 ? 11.6 : (mid[i] + mid[i + 1]) / 2) * ts);
    ctx.restore();
  }

  /** Espuma batendo no pé do penhasco e na beira; level (px) empurra a linha d'água para dentro. */
  function drawFoam(ctx, F, ax, ay, now, I, flash, level) {
    const R = F.Rd + 3 + (level || 0), D = F.D;
    const B = new Batch();
    const n = 280;
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU, sy = Math.sin(th), sx = Math.cos(th);
      const low = sy > 0, cy0 = low ? ay + D : ay;
      const surge = 0.5 + 0.5 * Math.sin(now * (1.1 + I) + th * 5 + hash(i, 1, 600) * 3);
      const rr = R + surge * (3 + 8 * I) * (0.4 + hash(i, 2, 600));
      const a = clamp((0.15 + 0.7 * surge) * (0.5 + 0.7 * hash(i, 3, 600)) * (low ? 1 : 0.55), 0, 1) * (0.8 + flash * 0.5);
      B.add(hash(i, 4, 600) < 0.4 ? SEA[8] : SEA[6], a, ax + sx * rr, cy0 + sy * rr * 0.995, hash(i, 5, 600) < 0.18 ? 2 : 1);
    }
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1, y = ay + hash(i, 1, 610) * D;
      const surge = 0.5 + 0.5 * Math.sin(now * (1.1 + I) + i * 1.7);
      B.add(SEA[7], 0.25 + 0.5 * surge, ax + side * (R + surge * 6), y, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ---- película de maré que invade a plataforma ---- */
  /** rf = raio (px) da frente; amp = irregularidade (tiles). A água cobre rf..borda. */
  function drawFilm(ctx, F, plan, ax, ay, rf, amp, now, o) {
    const ts = F.ts;
    const NV = 300;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath();
    ctx.arc(ax, ay, F.Rd * 1.25, 0, TAU);
    ctx.moveTo(ax + rf, ay);
    const pts = [];
    for (let i = 0; i < NV; i++) {
      const a = i / NV * TAU;
      const r = Math.max(ts * 2.3, rf + plan.tongue[Math.floor(i / NV * 180) % 180] * amp * ts * 0.5) + (o.wave ? Math.sin(a * 11 + now * 2.4) * ts * 0.05 : 0);
      pts.push([ax + Math.cos(a) * r, ay + Math.sin(a) * r, a, r]);
    }
    ctx.moveTo(sn(pts[0][0]), sn(pts[0][1]));
    for (let i = NV - 1; i >= 0; i--) ctx.lineTo(sn(pts[i][0]), sn(pts[i][1]));
    ctx.closePath();
    ctx.clip('evenodd');
    ctx.globalAlpha = 1;
    blitF(ctx, F.film, F, ax, ay);
    // marolas no filme: brilho que desliza
    ctx.save();
    ctx.translate(Math.round(Math.sin(now * 0.9) * 2) * PX, Math.round(Math.sin(now * 0.7 + 1) * 1) * PX);
    ctx.globalAlpha = 0.8;
    blitF(ctx, F.shine, F, ax, ay);
    ctx.restore();
    ctx.restore();
    // espuma na frente da água (duas linhas)
    const k = o.front == null ? 1 : o.front;
    if (k >= 0.02) {
      const B = new Batch();
      for (let i = 0; i < NV; i++) {
        const [x, y, a, r] = pts[i];
        const h = hash(i, 3, 640);
        B.add(h > 0.45 ? SEA[8] : SEA[7], k * (0.55 + 0.35 * h), x, y, 1 + (h > 0.8 ? 1 : 0));
        if (Math.sin(now * 3.1 + a * 14) > 0.2) B.add(SEA[6], k * 0.5, x + Math.cos(a) * PX * 2, y + Math.sin(a) * PX * 2, 1);
        if (h > 0.62) B.add(SEA[5], k * 0.45, x - Math.cos(a) * PX * 3, y - Math.sin(a) * PX * 3, 1);
      }
      ctx.save();
      B.flush(ctx);
      ctx.restore();
    }
  }

  /** Onda circular (centrada na arena): crista branca, corpo azul e sombra atrás dela. */
  function drawRingWave(ctx, ax, ay, rPx, a, dir) {
    if (a < 0.02 || rPx < 8) return;
    const B = new Batch();
    const n = Math.min(520, Math.ceil(TAU * rPx / (PX * 1.5)));
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const w = Math.sin(th * 7 + rPx * 0.02) * 0.5 + Math.sin(th * 13) * 0.25;
      const r = rPx + w * PX * 2;
      const cx = ax + Math.cos(th) * r, cy = ay + Math.sin(th) * r;
      const ux = Math.cos(th) * dir, uy = Math.sin(th) * dir;       // sentido em que a onda anda
      B.add(SEA[8], a * 0.9, cx, cy, 2);
      B.add(SEA[7], a * 0.85, cx - ux * PX * 2, cy - uy * PX * 2, 2);
      B.add(SEA[5], a * 0.7, cx - ux * PX * 4, cy - uy * PX * 4, 2);
      B.add(SEA[3], a * 0.55, cx - ux * PX * 6, cy - uy * PX * 6, 1);
      B.add(SEA[0], a * 0.4, cx + ux * PX * 2, cy + uy * PX * 2, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Anel de pulso (elipse no mar) com crista luminosa. */
  function drawPulse(ctx, x, y, r, a, ratio) {
    if (a < 0.02 || r < 6) return;
    const q = ratio || 0.7;
    const B = new Batch();
    const n = Math.min(600, Math.ceil(TAU * r / (PX * 1.5)));
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const cx = x + Math.cos(th) * r, cy = y + Math.sin(th) * r * q;
      B.add(SEA[8], a * 0.9, cx, cy, 2);
      B.add(SEA[6], a * 0.7, cx + Math.cos(th) * PX * 2, cy + Math.sin(th) * PX * 2 * q, 1);
      B.add(SEA[7], a * 0.75, cx - Math.cos(th) * PX * 2, cy - Math.sin(th) * PX * 2 * q, 1);
      if (hash(i, 7, 700) > 0.5) B.add(SEA[4], a * 0.5, cx - Math.cos(th) * PX * 4, cy - Math.sin(th) * PX * 4 * q, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
    glow(ctx, x, y, r * 0.9, r * 0.9 * q, a * 0.18, 'rgba(150,215,255,0.2)', 'rgba(60,150,230,0.12)');
  }
  /** Marolas de chuva: anéis pequenos no mar e na película. */
  function drawRainRings(ctx, ax, ay, ts, k, now, inner) {
    if (k < 0.04) return;
    const n = Math.round(40 * clamp(k, 0, 1.2));
    const B = new Batch();
    for (let i = 0; i < n; i++) {
      const per = 0.5 + hash(i, 1, 720) * 0.7;
      const u = now / per + hash(i, 2, 720) * 10, cyc = Math.floor(u), ph = u - cyc;
      const a = hash(i, cyc, 721) * TAU, r = (inner ? 3.2 + hash(i, cyc, 722) * 7.4 : 11.8 + hash(i, cyc, 722) * 16) * ts;
      const x = ax + Math.cos(a) * r, y = ay + Math.sin(a) * r;
      if (!G.Camera.sees(x, y, 20)) continue;
      const rad = (1.5 + ph * 5) * PX;
      const al = (1 - ph) * 0.55;
      B.add(SEA[7], al, x - rad, y, 1); B.add(SEA[7], al, x + rad, y, 1);
      B.add(SEA[8], al * 0.8, x - rad * 0.5, y - rad * 0.42, 1); B.add(SEA[8], al * 0.8, x + rad * 0.5, y - rad * 0.42, 1);
      B.add(SEA[6], al * 0.7, x - rad * 0.5, y + rad * 0.42, 1); B.add(SEA[6], al * 0.7, x + rad * 0.5, y + rad * 0.42, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= sombra sob a plataforma ================= */
  let shadowC = null;
  function shadowCanvas() {
    if (shadowC) return shadowC;
    const W = 150, H = 62, c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x / (W - 1)) * 2 - 1, v = (y / (H - 1)) * 2 - 1;
      // corpo de baleia: elipse + nadadeiras + cauda larga
      let m = 1 - Math.pow(Math.abs(u + 0.12) / 0.78, 2.2) - Math.pow(Math.abs(v) / (0.42 - 0.18 * Math.max(0, u)), 2);
      const fin = 1 - Math.pow(Math.abs(u - 0.05) / 0.2, 2) - Math.pow((Math.abs(v) - 0.72) / 0.26, 2);
      const tail = 1 - Math.pow(Math.abs(u + 0.92) / 0.14, 2) - Math.pow(Math.abs(v) / (0.12 + 0.55 * Math.abs(u + 0.92) * 3), 2);
      m = Math.max(m, fin, tail * 0.9);
      if (m <= 0) continue;
      const a = clamp(m * 2.6, 0, 1);
      if (a > bay(x, y)) d[y * W + x] = pack(2, 8, 20, 255);
    }
    g.putImageData(im, 0, 0);
    return (shadowC = c);
  }
  function drawSeaShadow(ctx, x, y, ang, a, k) {
    if (a < 0.02) return;
    const c = shadowCanvas();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    ctx.translate(Math.round(x / PX) * PX, Math.round(y / PX) * PX);
    ctx.rotate(ang);
    const s = k || 1;
    ctx.drawImage(c, -c.width * PX * s / 2, -c.height * PX * s / 2, c.width * PX * s, c.height * PX * s);
    ctx.restore();
  }
  /** Pedrinhas que se mexem e gotas que saltam das poças quando a sombra passa. */
  function drawTremor(ctx, plan, ax, ay, ts, t, M, amp) {
    if (amp < 0.02) return;
    ctx.save();
    for (const p of plan.pebbles) {
      const ox = Math.sin(t * 31 + p.k * 9) * PX * amp * 0.8 + p.dx * amp * (t > M.SHADOW_END ? 0.2 : smooth((t - M.SHADOW) / 3));
      const oy = Math.cos(t * 27 + p.k * 5) * PX * amp * 0.6 + p.dy * amp * 0.5;
      const x = ax + p.x * ts + ox, y = ay + p.y * ts + oy;
      cell(ctx, x, y + PX, '#05080e', 0.5, 2);
      cell(ctx, x, y, ST[6], 1, 2);
      cell(ctx, x, y, ST[8], 0.9, 1);
    }
    for (const h of plan.hops) {
      const age = t - h.t0;
      if (age < 0 || age > 0.7) continue;
      const u = age / 0.7, up = 4 * u * (1 - u);
      const x = ax + h.x * ts, y = ay + h.y * ts;
      cell(ctx, x, y - up * h.h, SEA[8], 0.9 * (1 - u * 0.5), 1);
      cell(ctx, x + PX, y - up * h.h * 0.7 + PX, SEA[6], 0.7, 1);
      if (u > 0.9) { cell(ctx, x - PX * 2, y, SEA[7], 0.5, 1); cell(ctx, x + PX * 2, y, SEA[7], 0.5, 1); }
    }
    ctx.restore();
  }
  /** Gotas que se soltam do mar, ficam suspensas e caem. */
  function drawDrops(ctx, plan, ax, ay, ts, t, a) {
    if (a < 0.02) return;
    ctx.save();
    for (const d of plan.drops) {
      const age = t - d.t0;
      if (age < 0) continue;
      let h, u;
      if (age < d.rise) { u = age / d.rise; h = d.h * (1 - (1 - u) * (1 - u)); }
      else if (age < d.rise + d.hang) { u = (age - d.rise) / d.hang; h = d.h + Math.sin(u * Math.PI * 2) * 2 + u * 3; }
      else if (age < d.rise + d.hang + d.fall) { u = (age - d.rise - d.hang) / d.fall; h = (d.h + 3) * (1 - u * u); }
      else continue;
      const x = ax + d.x * ts, y = ay + d.y * ts;
      if (!G.Camera.sees(x, y - h, 20)) continue;
      const n = d.big ? 2 : 1;
      cell(ctx, x, y - h, SEA[8], a, n);
      cell(ctx, x + n * PX, y - h + PX, SEA[6], a * 0.8, 1);
      cell(ctx, x, y - h + n * PX, SEA[5], a * 0.55, 1);
      if (age < d.rise) cell(ctx, x, y - h + PX * (n + 1), SEA[7], a * 0.5, 1);
    }
    ctx.restore();
  }

  /* ================= coluna d'água ================= */
  function colW(r, rows, hw, now, flare, casc) {
    const u = r / rows;
    let w = hw * (1 + 0.07 * Math.sin(r * 0.09 + now * 1.4) + 0.05 * Math.sin(r * 0.23 - now * 2.3));
    w *= 1 - 0.1 * u;
    w *= 1 + 0.55 * Math.exp(-r / 7);
    w *= 1 + (flare || 0) * 0.5 * smooth((u - 0.84) / 0.16);
    w *= 1 + (casc || 0) * 0.85 * (0.3 + 0.7 * u);
    if (r > rows - 12) w *= Math.sqrt(Math.max(0.02, 1 - Math.pow((r - (rows - 12)) / 12, 2)));
    return Math.max(PX, Math.round(w / PX) * PX);
  }
  /** Coluna (cx, yb = base no mar). h = altura (px). o: { gapK, yc, hy, flare, casc, a, front } */
  function drawColumn(ctx, cx, yb, h, hw, now, o) {
    if (h < 8 || (o.a != null && o.a < 0.02)) return;
    const T = textures();
    const rows = Math.ceil(h / PX);
    const alpha = o.a == null ? 1 : o.a;
    const cam = G.Camera;
    const top = yb - rows * PX;
    if (top > cam.top() + cam.h + 40 || yb < cam.top() - 40) return;
    const r0 = Math.max(0, Math.floor((cam.top() - 40 - top) / PX) * -1);
    ctx.save();
    ctx.beginPath();
    const edges = [];
    for (let r = 0; r < rows; r++) {
      const y = yb - (r + 1) * PX;
      if (y > cam.top() + cam.h + 20 || y < cam.top() - 40) { edges.push(null); continue; }
      const w = colW(r, rows, hw, now, o.flare, o.casc);
      let g = 0;
      if (o.gapK > 0.01) {
        const dy = (y - o.yc) / o.hy;
        if (Math.abs(dy) < 1) g = Math.round(o.gapK * (hw * 0.9) * Math.sqrt(1 - dy * dy) / PX) * PX;
      }
      edges.push([w, g, y]);
      if (g >= w) continue;
      if (g > PX) {
        ctx.rect(cx - w, y, w - g, PX);
        ctx.rect(cx + g, y, w - g, PX);
      } else ctx.rect(cx - w, y, w * 2, PX);
    }
    ctx.clip();
    ctx.globalAlpha = alpha * (o.front ? 0.82 : 1);
    fillPat(ctx, T.col, cx - hw * 2.6, top - PX, hw * 5.2, h + PX * 3, PX, 0, now * 110 * (1 - (o.casc || 0) * 0.6) - (o.casc || 0) * now * 140);
    // sombreado: bordas claras, centro mais denso
    const gr = ctx.createLinearGradient(cx - hw * 1.8, 0, cx + hw * 1.8, 0);
    gr.addColorStop(0, 'rgba(210,240,250,0.4)');
    gr.addColorStop(0.2, 'rgba(10,60,110,0.22)');
    gr.addColorStop(0.62, 'rgba(4,22,48,0.5)');
    gr.addColorStop(1, 'rgba(4,22,48,0.62)');
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = gr;
    ctx.fillRect(cx - hw * 2.6, top, hw * 5.2, h);
    ctx.restore();
    // espuma nas bordas e na borda do vão
    ctx.save();
    for (let r = 0; r < rows; r++) {
      const e = edges[r];
      if (!e) continue;
      const [w, g, y] = e;
      const hh = hash(r, 1, 800 + (o.front ? 1 : 0));
      const a2 = alpha * (0.5 + 0.45 * hh);
      if (g < w) {
        if (hh > 0.3) { cell(ctx, cx - w, y, SEA[8], a2, 1); cell(ctx, cx + w - PX, y, SEA[8], a2, 1); }
        if (hh > 0.7) { cell(ctx, cx - w - PX, y, SEA[7], a2 * 0.8, 1); cell(ctx, cx + w, y, SEA[7], a2 * 0.8, 1); }
        if (g > PX) {
          cell(ctx, cx - g - PX, y, SEA[8], a2, 1); cell(ctx, cx + g, y, SEA[8], a2, 1);
          if (hh > 0.45) { cell(ctx, cx - g - PX * 2, y, SEA[6], a2 * 0.7, 1); cell(ctx, cx + g + PX, y, SEA[6], a2 * 0.7, 1); }
        }
      }
    }
    ctx.restore();
  }
  /** Cabeça de espuma e respingo no topo da coluna. */
  function drawColumnTop(ctx, cx, yTop, hw, now, k) {
    if (k < 0.03) return;
    const B = new Batch();
    for (let i = 0; i < 60; i++) {
      const a = hash(i, 1, 810) * TAU, rr = Math.sqrt(hash(i, 2, 810)) * hw * 1.25;
      const ph = frac(now * (0.5 + hash(i, 3, 810) * 0.6) + hash(i, 4, 810));
      const x = cx + Math.cos(a) * rr * (0.7 + ph * 0.5);
      const y = yTop - Math.abs(Math.sin(a)) * rr * 0.4 - ph * 26 + ph * ph * 30;
      B.add(hash(i, 5, 810) > 0.4 ? SEA[8] : SEA[7], k * (1 - ph) * 0.9, x, y, hash(i, 6, 810) > 0.7 ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Névoa de respingo na base da coluna / da cascata. */
  function drawSpray(ctx, cx, yb, hw, t, k) {
    if (k < 0.03) return;
    const B = new Batch();
    for (let i = 0; i < 80; i++) {
      if (hash(i, 9, 820) > k) continue;
      const per = 0.9 + hash(i, 1, 820) * 0.9;
      const u = t / per + hash(i, 2, 820) * 7, ph = frac(u), cyc = Math.floor(u);
      const side = hash(i, cyc, 821) - 0.5;
      const vx = side * 190, vy = 150 + hash(i, cyc, 822) * 190;
      const x = cx + side * hw * 1.7 + vx * ph * per * 0.5;
      const y = yb - vy * ph * per + 380 * ph * ph * per * per * 0.5;
      B.add(hash(i, 3, 820) > 0.5 ? SEA[8] : SEA[7], (1 - ph) * 0.85, x, y, hash(i, 4, 820) > 0.78 ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= arco de onda ================= */
  /** Arco (metade de cima de uma coroa). hVis limita a altura revelada (px); a = opacidade. */
  function drawArch(ctx, cx, yb, Ro, Ri, hVis, now, a) {
    if (hVis < 4 || a < 0.02) return;
    const T = textures(), cam = G.Camera;
    ctx.save();
    ctx.beginPath();
    const rows = Math.ceil(Math.min(Ro, hVis) / PX);
    const segs = [];
    for (let r = 0; r < rows; r++) {
      const dy = (r + 0.5) * PX, y = yb - (r + 1) * PX;
      if (y > cam.top() + cam.h + 20 || y < cam.top() - 60) { segs.push(null); continue; }
      const xo = Math.sqrt(Math.max(0, Ro * Ro - dy * dy));
      const xn = Math.sqrt(Math.max(0, Ro * Ro - (dy + PX) * (dy + PX)));
      const xi = dy < Ri ? Math.sqrt(Ri * Ri - dy * dy) : 0;
      const wob = Math.round(Math.sin(r * 0.16 + now * 1.7) * 2) * PX;
      const xoo = Math.round((xo + wob) / PX) * PX, xii = Math.round(xi / PX) * PX;
      segs.push([xoo, xii, Math.round(xn / PX) * PX, y]);
      if (xii > 0) { ctx.rect(cx - xoo, y, xoo - xii, PX); ctx.rect(cx + xii, y, xoo - xii, PX); }
      else ctx.rect(cx - xoo, y, xoo * 2, PX);
    }
    ctx.clip();
    ctx.globalAlpha = a * 0.9;
    fillPat(ctx, T.col, cx - Ro - 20, yb - Math.min(Ro, hVis) - 20, Ro * 2 + 40, Math.min(Ro, hVis) + 40, PX, 0, now * 60);
    const g = ctx.createRadialGradient(cx, yb, Ri * 0.8, cx, yb, Ro * 1.02);
    g.addColorStop(0, 'rgba(4,22,48,0.5)');
    g.addColorStop(0.55, 'rgba(30,100,160,0)');
    g.addColorStop(1, 'rgba(220,244,252,0.45)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(cx - Ro - 20, yb - Ro - 20, Ro * 2 + 40, Ro + 40);
    ctx.restore();
    // crista de espuma ao longo da borda externa, sombra na interna
    ctx.save();
    for (let r = 0; r < rows; r++) {
      const s = segs[r];
      if (!s) continue;
      const [xo, xi, xn, y] = s;
      const hh = hash(r, 2, 830);
      const x0 = Math.max(xn - PX * 2, xi);
      for (let x = x0; x <= xo; x += PX) {
        const h2 = hash((x / PX) | 0, r, 831);
        const col = h2 > 0.5 ? SEA[8] : SEA[7];
        cell(ctx, cx - x - PX, y, col, a * (0.65 + 0.3 * h2), 1);
        cell(ctx, cx + x, y, col, a * (0.65 + 0.3 * h2), 1);
      }
      if (hh > 0.55) { cell(ctx, cx - xo - PX * 2, y, SEA[7], a * 0.55, 1); cell(ctx, cx + xo + PX, y, SEA[7], a * 0.55, 1); }
      if (xi > 0) {
        cell(ctx, cx - xi, y, SEA[1], a * 0.5, 2); cell(ctx, cx + xi - PX, y, SEA[1], a * 0.5, 2);
        if (hh > 0.4) { cell(ctx, cx - xi - PX, y, SEA[8], a * 0.5, 1); cell(ctx, cx + xi, y, SEA[8], a * 0.5, 1); }
      }
    }
    ctx.restore();
  }

  /* ================= névoa baixa ================= */
  let puffs = null;
  function makePuffs() {
    if (puffs) return puffs;
    puffs = [];
    for (let v = 0; v < 3; v++) {
      const W = 64 + v * 12, H = 22 + v * 4, c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = new Uint32Array(im.data.buffer);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = (x / (W - 1)) * 2 - 1, w = (y / (H - 1)) * 2 - 1;
        const dens = Math.exp(-(u * u * 1.6 + w * w * 2.6)) * (0.55 + 0.7 * vnoise(x / 6 + v * 9, y / 4, 90 + v));
        const lv = dens > 0.7 ? 3 : dens > 0.46 ? 2 : dens > 0.22 ? 1 : 0;
        if (lv && lv * 0.28 + 0.02 > bay(x, y) * 0.9) d[y * W + x] = pack(206, 230, 240, [0, 90, 150, 210][lv]);
      }
      g.putImageData(im, 0, 0);
      puffs.push(c);
    }
    return puffs;
  }
  function drawMist(ctx, plan, ax, ay, ts, t, k) {
    if (k < 0.02) return;
    const P = makePuffs(), cam = G.Camera;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const m of plan.mist) {
      const a = m.a + t * m.sp;
      const x = ax + Math.cos(a) * m.r * ts, y = ay + Math.sin(a) * m.r * ts * 0.9 + m.y * ts;
      if (!cam.sees(x, y, 160)) continue;
      const c = P[m.v];
      ctx.globalAlpha = clamp(k * m.k * 0.55, 0, 0.7);
      ctx.drawImage(c, Math.round((x - c.width * PX * 0.9) / PX) * PX, Math.round((y - c.height * PX * 0.5) / PX) * PX, c.width * PX * 1.8, c.height * PX * 1.2);
    }
    ctx.restore();
  }

  /* ================= chuva ================= */
  /** k = quantidade (0..1.3); lean = quanto as gotas se afastam do centro (0..1); wind = inclinação base. */
  function drawRain(ctx, k, lean, now, ax, ay, wind) {
    if (k < 0.02) return;
    const cam = G.Camera, L = cam.left() - 40, Tp = cam.top() - 40, W = cam.w + 80, H = cam.h + 80;
    const n = Math.round(230 * clamp(k, 0, 1.3));
    const base = wind == null ? 0.22 : wind;
    const B = new Batch();
    for (let i = 0; i < n; i++) {
      const sp = 0.8 + 0.55 * hash(i, 3, 901), vy = 780 * sp;
      const px = L + frac(hash(i, 1, 901) + now * vy * base / W) * W;
      const py = Tp + frac(hash(i, 2, 901) + now * vy / H) * H;
      let dx = base, dy = 1;
      if (lean > 0.01) {
        const ox = px - ax, oy = py - ay, d = Math.hypot(ox, oy) || 1;
        dx += ox / d * lean * 1.4;
        dy += oy / d * lean * 0.5;
      }
      const m = Math.hypot(dx, dy);
      dx /= m; dy /= m;
      const hot = hash(i, 5, 901), col = hot > 0.7 ? SEA[8] : hot > 0.3 ? SEA[7] : SEA[6];
      const al = 0.38 + 0.3 * hash(i, 6, 901);
      const seg = (2 + ((hash(i, 4, 901) * 3) | 0)) * PX;
      // duas peças verticais deslocadas: dá a inclinação sem desenhar célula por célula
      if (Math.abs(dx) > Math.abs(dy)) {
        B.rect(col, al, dx > 0 ? px - seg : px, py, seg + PX, PX);
        B.rect(col, al * 0.6, dx > 0 ? px - seg * 2 : px + seg, py - dy * seg, seg, PX);
      } else {
        B.rect(col, al, px, py, PX, seg * Math.abs(dy) + PX);
        B.rect(col, al * 0.6, px - dx * seg, py - seg * Math.abs(dy), PX, seg * Math.abs(dy));
      }
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }

  /* ================= relâmpago ================= */
  function drawBolt(ctx, x0, y0, x1, y1, seed, a, wid) {
    const r = rng(seed * 7 + 3);
    const pts = [[x0, y0]];
    let x = x0, y = y0;
    const steps = Math.max(6, Math.round((y1 - y0) / 22));
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      x = lerp(x0, x1, u) + (r() - 0.5) * 46 * (1 - u * 0.4);
      y = lerp(y0, y1, u);
      pts.push([x, y]);
    }
    const branch = (pt, ang, len, d) => {
      let bx = pt[0], by = pt[1], aa = ang;
      for (let i = 0; i < len; i++) {
        aa += (r() - 0.5) * 0.7;
        const nx = bx + Math.cos(aa) * 14, ny = by + Math.sin(aa) * 14;
        line(ctx, bx, by, nx, ny, SEA[7], a * 0.7 * (1 - i / len), 1);
        bx = nx; by = ny;
        if (d < 1 && r() < 0.12) branch([bx, by], aa + (r() < 0.5 ? 0.8 : -0.8), len - i, d + 1);
      }
    };
    ctx.save();
    for (let i = 1; i < pts.length; i++) {
      line(ctx, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#5a86d8', a * 0.55, 3);
      line(ctx, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#c8e0ff', a, 1 + (wid || 0));
      if (r() < 0.18) branch(pts[i], Math.PI / 2 + (r() - 0.5) * 2.2, 4 + ((r() * 5) | 0), 0);
    }
    ctx.restore();
  }

  /* ================= corpo do Kyogre ================= */
  let tmpA = null, tmpB = null;
  function tmps(w, h) {
    if (!tmpA || tmpA.width < w || tmpA.height < h) { tmpA = mk(w, h); tmpB = mk(w, h); }
    return [tmpA, tmpB];
  }
  /** Desenha o sprite (âncora em x,y) com: linha d'água (wl, y de mundo; abaixo dela some), água escorrendo
   *  (wet 0..1), silhueta (sil 0..1 = sombra azul-escura) e brilho (bright). */
  function drawBody(ctx, e, o) {
    const k = PX * e.anim.scale;
    const w = Math.ceil(96 * k) + 8, h = Math.ceil(100 * k) + 8;
    const [A] = tmps(w, h);
    const g = A.getContext('2d');
    const ox = Math.round(w / 2), oy = Math.round(54 * k);
    g.clearRect(0, 0, A.width, A.height);
    g.save();
    g.imageSmoothingEnabled = false;
    const br = (o.bright == null ? 1 : o.bright) * (1 - 0.1 * (o.wet || 0));
    g.filter = `brightness(${br.toFixed(2)}) saturate(${(o.sat == null ? 1 : o.sat).toFixed(2)})`;
    e.anim.draw(g, ox, oy, { alpha: 1 });
    g.restore();
    g.filter = 'none';
    g.save();
    g.globalCompositeOperation = 'source-atop';
    const top = oy - 62 * k, bot = oy + 44 * k;
    if (o.wet > 0.02) {
      // água escorrendo: fios claros que descem pelo corpo e um brilho de superfície
      const nCol = Math.floor(w / PX);
      for (let c = 0; c < nCol; c++) {
        const hh = hash(c, 1, 850);
        if (hh < 0.4) continue;
        const sp = 40 + hh * 70, len = 10 + hh * 26;
        const cyc = 150 + hh * 70;
        const yy = top + frac((o.t * sp + hh * 300) / cyc) * (bot - top + len) - len;
        g.fillStyle = hh > 0.75 ? '#f2fdff' : '#bfe8f4';
        g.globalAlpha = o.wet * (0.38 + 0.4 * hh);
        g.fillRect(c * PX, Math.round(yy / PX) * PX, PX, Math.round(len / PX) * PX);
        g.globalAlpha = o.wet * 0.25;
        g.fillStyle = '#5fb4d8';
        g.fillRect(c * PX + PX, Math.round(yy / PX) * PX + PX * 2, PX, Math.round(len / PX) * PX);
      }
      g.globalAlpha = o.wet * 0.12;
      g.fillStyle = '#d8f4ff';
      g.fillRect(0, top, w, (bot - top) * 0.4);
    }
    if (o.sil > 0.01) {
      g.globalAlpha = clamp(o.sil, 0, 1);
      g.fillStyle = 'rgb(5,22,48)';
      g.fillRect(0, 0, w, h);
    }
    g.restore();
    if (o.wl != null) {
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, clamp(oy + (o.wl - o.y), 0, h));
      g.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.drawImage(A, 0, 0, w, h, Math.round(o.x - ox), Math.round(o.y - oy), w, h);
    ctx.restore();
  }
  /** Reflexo ondulado na água (para o corpo flutuando sobre o mar). */
  function drawReflection(ctx, e, x, gy, lift, t, a, bh) {
    if (a < 0.03) return;
    const k = PX * e.anim.scale;
    const w = Math.ceil(96 * k) + 8, h = Math.ceil(100 * k) + 8;
    const [, B] = tmps(w, h);
    const g = B.getContext('2d');
    g.clearRect(0, 0, B.width, B.height);
    g.save();
    g.imageSmoothingEnabled = false;
    const ox = Math.round(w / 2), oy = Math.round(46 * k);
    g.translate(ox, oy);
    g.scale(1, -1);
    g.filter = 'brightness(0.8) saturate(0.85)';
    e.anim.draw(g, 0, 0, { alpha: 1 });
    g.restore();
    g.filter = 'none';
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(20,70,130,0.42)';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, oy, 0, oy + (bh || 100) * 0.9);
    gr.addColorStop(0, 'rgba(0,0,0,0.9)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a * 0.55;
    const baseY = gy + lift * 0.62 + 4;
    for (let row = 0; row < h; row += PX) {
      const off = Math.round(Math.sin(row * 0.34 + t * 2.7) * (1 + row * 0.02) / PX) * PX;
      ctx.drawImage(B, 0, row, w, PX, Math.round(x - ox + off), Math.round(baseY + row - oy), w, PX);
    }
    ctx.restore();
  }

  /* ================= céu (tela) ================= */
  let cloudC = null, cloudD = null, cloudT = -9;
  const CW = 256, CH = 144;
  // Tudo o que não depende do tempo é calculado uma vez (raio, ângulo-base, olho, matriz de Bayer).
  // Antes cada reconstrução (14 vezes/s) refazia hypot/cos/sin/atan2 por pixel de uma vez só: picos de
  // 8-10 ms que viravam engasgo durante toda a luta. Agora a imagem é refeita em fatias, com limite de
  // tempo por quadro, usando os parâmetros (cover/spin/flash) fixados no começo de cada ciclo.
  let skyS = null;                                   // { cr, sr, k1, nx, ny, r, eye, bay }
  let skyRow = CH, skyCover = 0, skySpin = 0, skyFlash = 0;
  const SKY_BUDGET_MS = 1.6, SKY_MIN_ROWS = 6;
  function skyStatic() {
    const n = CW * CH, asp = CW / CH;
    const S = { cr: new Float64Array(n), sr: new Float64Array(n), k1: new Float64Array(n), nx: new Float64Array(n),
                ny: new Float64Array(n), r: new Float64Array(n), eye: new Float64Array(n), bay: new Float64Array(n) };
    for (let y = 0; y < CH; y++) {
      const ny = y / CH - 0.46;
      for (let x = 0; x < CW; x++) {
        const i = y * CW + x, nx = (x / CW - 0.5) * asp, r = Math.hypot(nx, ny);
        S.nx[i] = nx; S.ny[i] = ny; S.r[i] = r;
        S.cr[i] = Math.cos(-r * 2.1); S.sr[i] = Math.sin(-r * 2.1);
        S.k1[i] = 3 * Math.atan2(ny, nx) + r * 2.7;       // atan2(ry,rx)=atan2(ny,nx)+th, th=-spin-2.1r
        S.eye[i] = smooth((r - 0.16) / 0.3);
        S.bay[i] = bay(x, y);
      }
    }
    return S;
  }
  function skyRows(d, y0, y1, cover, spin, flash) {
    const S = skyS, cS = Math.cos(-spin), sS = Math.sin(-spin), spin3 = 3 * spin;
    for (let y = y0; y < y1; y++) {
      for (let x = 0; x < CW; x++) {
        const i = y * CW + x;
        const c = cS * S.cr[i] - sS * S.sr[i], sn = sS * S.cr[i] + cS * S.sr[i];
        const nx = S.nx[i], ny = S.ny[i];
        const rx = nx * c - ny * sn, ry = nx * sn + ny * c;
        const f = vnoise(rx * 5.2 + 40, ry * 5.2 + 40, 71) * 0.6 + vnoise(rx * 11 + 7, ry * 11 + 7, 72) * 0.28 + vnoise(rx * 22, ry * 22, 73) * 0.12;
        const arm = 0.5 + 0.5 * Math.sin(S.k1[i] - spin3);
        const m = f * 0.62 + arm * 0.38;
        let cv = cover * S.eye[i] * smooth((m - 0.22) / 0.5);
        cv = clamp(cv, 0, 1);
        const q = Math.floor(cv * 4.2 + S.bay[i] * 0.75 - 0.2);
        if (q <= 0) { d[i] = 0; continue; }
        const lv = clamp(m * 1.1 + flash * 0.5, 0, 1);
        const rr = 18 + 56 * lv * lv + 130 * flash, gg = 30 + 70 * lv * lv + 140 * flash, bb = 46 + 86 * lv * lv + 150 * flash;
        d[i] = pack(Math.min(255, rr), Math.min(255, gg), Math.min(255, bb), [0, 90, 160, 215, 250][clamp(q, 0, 4)]);
      }
    }
  }
  /** Nuvens pesadas girando em torno de um olho. cover 0..1, spin (rad), flash 0..1. */
  function drawSky(ctx, w, h, cover, spin, flash, now, amax) {
    if (cover < 0.01) return;
    if (!cloudC) { cloudC = mk(CW, CH); cloudD = cloudC.getContext('2d').createImageData(CW, CH); skyS = skyStatic(); }
    const d = new Uint32Array(cloudD.data.buffer);
    if (cloudT > now) { cloudT = -9; skyRow = CH; }                  // o relógio voltou atrás
    if (skyRow >= CH && Math.abs(now - cloudT) > 0.07) {            // começa um ciclo novo
      skyCover = cover; skySpin = spin; skyFlash = flash;
      skyRow = 0;
      if (cloudT < -1) {                                            // primeira imagem: faz tudo de uma vez
        skyRows(d, 0, CH, skyCover, skySpin, skyFlash);
        skyRow = CH; cloudT = now;
        cloudC.getContext('2d').putImageData(cloudD, 0, 0);
      }
    }
    if (skyRow < CH) {                                              // continua o ciclo, dentro do orçamento
      const t0 = performance.now();
      do {
        const y1 = Math.min(CH, skyRow + SKY_MIN_ROWS);
        skyRows(d, skyRow, y1, skyCover, skySpin, skyFlash);
        skyRow = y1;
      } while (skyRow < CH && performance.now() - t0 < SKY_BUDGET_MS);
      if (skyRow >= CH) { cloudT = now; cloudC.getContext('2d').putImageData(cloudD, 0, 0); }
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = amax == null ? 0.5 : amax;
    ctx.drawImage(cloudC, 0, 0, w, h);
    ctx.restore();
  }
  /** Vinheta e tom frio do temporal. */
  function drawGrade(ctx, w, h, dark, flash) {
    ctx.save();
    if (dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.22, w / 2, h * 0.5, Math.max(w, h) * 0.74);
      g.addColorStop(0, `rgba(14,34,60,${(dark * 0.25).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(8,22,44,${(dark * 0.6).toFixed(3)})`);
      g.addColorStop(1, `rgba(2,8,20,${Math.min(0.92, dark * 1.1).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (flash > 0.01) {
      ctx.globalAlpha = Math.min(0.62, flash * 0.5);
      ctx.fillStyle = '#d6ecff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ================= blocos quebrados com runas ================= */
  const PW = 40, PH = 66;
  const pilCache = {};
  function pillarBuild(variant) {
    if (pilCache[variant]) return pilCache[variant];
    const base = mk(PW, PH), glowC = mk(PW, PH);
    const g = base.getContext('2d'), gg = glowC.getContext('2d');
    const r = rng(variant * 53 + 9);
    const shaftTop = [20, 12, 26, 16][variant % 4];
    const cx = PW / 2;
    const topAt = x => shaftTop + Math.round((vnoise(x / 3.4, variant * 5, 3) - 0.5) * 9 + (x - cx) * (variant % 2 ? 0.28 : -0.22));
    for (let y = 0; y < PH; y++) {
      for (let x = 0; x < PW; x++) {
        let inside = false, kind = 0;
        if (y >= PH - 10) { inside = Math.abs(x - cx + 0.5) < 17 - (y === PH - 10 ? 1 : 0); kind = 1; }   // plinto
        else if (y >= PH - 12) { inside = Math.abs(x - cx + 0.5) < 15.5; kind = 2; }                      // transição
        else {
          const hw = 13 + (y - shaftTop) * 0.015;
          if (Math.abs(x - cx + 0.5) < hw && y >= topAt(x)) { inside = true; kind = 0; }
        }
        if (!inside) continue;
        const u = (x - (cx - 13)) / 26;
        let v = 0.5 + (0.3 - u) * 0.62 + (vnoise(x / 2.6, y / 5, variant + 5) - 0.5) * 0.3;
        if (kind === 0 && (x - Math.floor(cx - 13)) % 6 === 0) v -= 0.16;                      // caneluras
        if (kind === 1) v -= 0.06 + ((y - (PH - 10)) % 5 === 0 ? 0.14 : 0);
        if (y < topAt(x) + 2) v += 0.28;                                                       // topo iluminado
        if (hash(x, y, variant + 70) > 0.987) v += 0.3;                                         // sal
        // desgaste da base: molhado
        const wet = clamp((y - (PH - 20)) / 14, 0, 1);
        v -= wet * 0.12;
        const k = clamp(Math.floor(v * 6 + bay(x, y) * 0.7 - 0.2), 0, 5);
        let col = ST[1 + k];
        if (wet > 0.4 && hash(x, y, variant + 71) > 0.82) col = SEA[3];
        if (kind >= 1 && wet > 0.7 && hash(x, y, variant + 72) > 0.9) col = ST[8];             // cracas
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
    // contorno escuro
    const im = g.getImageData(0, 0, PW, PH), d = im.data;
    const al = (x, y) => (x < 0 || y < 0 || x >= PW || y >= PH ? 0 : d[(y * PW + x) * 4 + 3]);
    const out = g.createImageData(PW, PH);
    out.data.set(d);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (al(x, y)) continue;
      if (al(x - 1, y) || al(x + 1, y) || al(x, y - 1) || al(x, y + 1)) {
        const i = (y * PW + x) * 4;
        out.data[i] = 6; out.data[i + 1] = 10; out.data[i + 2] = 18; out.data[i + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
    // runas: três ondas gravadas em coluna
    for (let n = 0; n < 3; n++) {
      const y0 = PH - 28 - n * 9 - ((variant * 3) % 5);
      if (y0 < topAt(cx) + 6) continue;
      for (let x = -6; x <= 6; x++) {
        const yy = y0 + Math.round(Math.sin(x * 0.62 + n) * 1.6);
        g.fillStyle = '#060a12';
        g.fillRect(cx + x, yy, 1, 1);
        g.fillStyle = ST[6];
        g.fillRect(cx + x, yy + 1, 1, 1);
        gg.fillStyle = '#7fd8ff';
        gg.fillRect(cx + x, yy, 1, 1);
        gg.globalAlpha = 0.4;
        gg.fillStyle = '#3f9fe0';
        gg.fillRect(cx + x, yy - 1, 1, 1);
        gg.fillRect(cx + x, yy + 1, 1, 1);
        gg.globalAlpha = 1;
      }
    }
    return (pilCache[variant] = { base, glow: glowC });
  }
  /** (cx,cy) = centro do bloco 2×2 no mundo. lit 0..1 brilho das runas, wet 0..1 água na base. */
  function drawPillar(ctx, cx, cy, ts, variant, now, lit, wet, shake) {
    const P = pillarBuild(variant);
    const x = Math.round((cx - PW * PX / 2 + (shake ? Math.round(Math.sin(now * 53 + variant) * shake) * PX : 0)) / PX) * PX;
    const y = Math.round((cy + ts - PH * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#04080e';
    ctx.beginPath();
    ctx.ellipse(cx + 8, cy + ts * 0.95, ts * 1.2, ts * 0.34, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(P.base, x, y, PW * PX, PH * PX);
    if (wet > 0.02) {
      const by = y + (PH - 4) * PX;
      for (let i = 0; i < PW + 4; i++) {
        const hh = hash(i, variant, 860);
        const sp = Math.sin(now * 2 + i * 0.9 + variant);
        cell(ctx, x - PX * 2 + i * PX, by + PX * (hh > 0.6 ? 0 : 1) + Math.round(sp) * PX, hh > 0.5 ? SEA[8] : SEA[7], wet * (0.35 + 0.4 * hh), 1);
        if (hh > 0.75) cell(ctx, x - PX * 2 + i * PX, by - PX * 2, SEA[5], wet * 0.4, 1);
      }
    }
    if (lit > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(lit, 0, 1);
      ctx.drawImage(P.glow, x, y, PW * PX, PH * PX);
      ctx.globalAlpha = clamp(lit * 0.5, 0, 1);
      ctx.drawImage(P.glow, x - PX, y, PW * PX, PH * PX);
      ctx.drawImage(P.glow, x + PX, y, PW * PX, PH * PX);
    }
    ctx.restore();
  }

  return {
    makePlan, makeFloor, seaSpeed, swirlSpeed,
    drawSea, drawRocks, drawFloorBase, drawPuddles, drawGlow, drawFoam, drawFilm, drawRingWave, drawPulse, drawRainRings,
    drawSeaShadow, drawTremor, drawDrops, drawColumn, drawColumnTop, drawSpray, drawArch, drawMist, drawRain, drawBolt,
    drawBody, drawReflection, drawSky, drawGrade, drawPillar,
    glow, cell, line, hash, smooth, fillPat, lerp, clamp, SEA, ST
  };
})();
