/* ============ regirock-fx.js — pixel art procedural do Regirock na fenda ============
 * "O Guardião das Ruínas". Câmara circular de arenito sob o deserto: piso de placas largas e gastas em
 * três anéis, disco central com o emblema de sete pontos (o rosto do Regirock) e inscrições em braille
 * que acendem em laranja; parede curva ao norte com nichos vazios, brechas por onde entram areia e luz
 * dourada. Tudo em células de G.Sprites.PX píxeis.
 * O corpo é montado em blocos: o sprite Idle é cortado em 12 pedras (espinhos, molas, punhos, pés,
 * barriga, rosto, coroa) que sobem da fenda, pairam e se encaixam; a mesma divisão permite inclinar a
 * cabeça, trocar um fragmento do braço, levantar os braços e dar o passo final.
 * As peças pesadas são rasterizadas uma vez; o resto é função do tempo (debugSeek funciona).
 */
G.RegirockFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const frac = v => v - Math.floor(v);
  const bump = (t, t0, w) => { const d = (t - t0) / w; return Math.exp(-d * d); };
  const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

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
  const SS = ['#0a0706', '#150f0b', '#211812', '#31241a', '#44331f', '#5a452b', '#735a38', '#8f7347', '#ad8f5a', '#c9ab74', '#e2c892'];
  const SD = ['#4d3a26', '#6e5535', '#917449', '#b69a64', '#d6bc84', '#ecd9a4'];
  const GL = ['#3a1004', '#7a2408', '#c24a12', '#f2791e', '#ffa83c', '#ffd27a', '#fff2c4'];
  const SS_RGB = SS.map(hexRGB), SD_RGB = SD.map(hexRGB);
  const LIGHT = [-0.6, -0.8];

  /* ---------------- geometria (tiles) ---------------- */
  const R_PLAT = 11.3;
  const R_DISC = 2.55;
  const R_HOLE = 2.5;
  const RG = [2.55, 5.45, 8.25, 10.75];             // sulcos: borda do disco e três anéis
  const NPL = [8, 12, 16];                           // placas por anel
  const ROT = [0, 0.5, 0.25];
  const GLY_R = [4.0, 6.85, 9.5];
  const NSEC = 48;
  const WALL_H = 3.0, WALL_T = 2.5;
  const SLAB_D = 1.25;
  const COLLAPSE = [-128, -52, 160].map(d => d * Math.PI / 180);
  const SHAFTS = [{ x: -4.6, y: -3.9, w: 1.5 }, { x: 4.4, y: -4.6, w: 1.2 }, { x: -8.1, y: 1.3, w: 1.0 }];
  const ALCOVES = [-9, -6, -3, 0, 3, 6, 9];
  const SP_LIT = [2, 6];
  const DOTS = [[14, 14], [18, 14], [14, 16], [16, 16], [18, 16], [14, 18], [18, 18]];
  const DOT_ORDER = [0, 2, 5, 3, 1, 4, 6];           // esquerda → direita
  const PIECE_IDS = ['spikeL', 'spikeR', 'coilL', 'coilR', 'fistL', 'fistR', 'footL', 'footR', 'bellyL', 'bellyR', 'face', 'crown', 'frag'];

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
    g.addColorStop(0, inner || 'rgba(255,170,70,0.9)');
    g.addColorStop(0.45, outer || 'rgba(220,100,30,0.26)');
    g.addColorStop(1, 'rgba(160,60,10,0)');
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

  /* ================= leiaute: placas, glifos, espigões ================= */
  let LAY = null;
  function pat(s, k, w) {
    let bits = 0, n = 0;
    for (let b = 0; b < 6; b++) if (hash(s * 7 + b, k * 3 + w, 60) > 0.52) { bits |= 1 << b; n++; }
    if (n < 2) { bits |= 1 << (((s + k + w) * 5) % 6); bits |= 1 << (((s * 3 + k + w * 2) % 5 + 1) % 6); }
    return bits;
  }
  function layout(ts) {
    if (LAY && LAY.ts === ts) return LAY;
    const L = { ts, bnd: [], rot: [], glyphs: [] };
    for (let k = 0; k < 3; k++) {
      const N = NPL[k], sz = TAU / N, rot = ROT[k] * sz;
      L.rot.push(rot);
      const b = [];
      for (let s = 0; s < N; s++) b.push(s * sz + (hash(s, k, 40) - 0.5) * 0.16 * sz);
      b.push(b[0] + TAU);
      L.bnd.push(b);
      const gl = [];
      for (let s = 0; s < N; s++) {
        const ang = (b[s] + b[s + 1]) / 2 + rot - Math.PI;
        const r = GLY_R[k] * ts;
        gl.push({ k, s, ang, r, x: Math.cos(ang) * r, y: Math.sin(ang) * r, A: pat(s, k, 1), B: pat(s, k, 2) });
      }
      L.glyphs.push(gl);
    }
    LAY = L;
    return L;
  }

  /* ================= plano: pedras, poeira, pulsos ================= */
  function makePlan(ts, M) {
    const L = layout(ts);
    const plan = { ts, L };
    const r = rng(3771);
    // grão de areia: cai do alto, quica uma vez no disco e rola até o primeiro glifo
    const g1 = L.glyphs[0][SP_LIT[0]];
    plan.grain = {
      land: [-0.45, 0.55],
      c1: [1.9, 1.7], c2: [2.9, -1.3], end: [g1.x / ts, g1.y / ts],
      x0: -0.2, y0: -15
    };
    // pedras soltas das bordas (saltam com os tremores, deslizam no pisão)
    plan.edge = [];
    for (let i = 0; i < 34; i++) {
      const a = r() * TAU, rr = 6.2 + r() * 4.3;
      const ev = [];
      [[M.RUMBLE, 0.5], [M.RUMBLE + 1.1, 0.4], [M.SHIFT, 0.8], [M.SPLIT, 1.2], [M.STOMP, 1.6], [M.ROAR + 0.3, 0.6]].forEach(([t0, k]) => {
        if (r() < 0.65) ev.push({ t: t0 + r() * 0.25, k, dx: (r() - 0.5) * 6, dy: (r() - 0.5) * 4 });
      });
      plan.edge.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.96, n: r() < 0.3 ? 4 : r() < 0.55 ? 3 : 6, s: i, ev, sd: (r() - 0.5) * 12, sy: (r() - 0.5) * 9 });
    }
    // pedras que rolam até a fenda do disco e se encaixam
    plan.loose = [];
    const NL = 14;
    for (let i = 0; i < NL; i++) {
      const a = -Math.PI + (i + 0.5) * TAU / NL + (r() - 0.5) * 0.18;
      const r0 = 6.6 + r() * 3.4, sw = (i % 2 ? 1 : -1) * (0.35 + r() * 0.3);
      const dur = 2.0 + r() * 0.9;
      const t1 = M.LOOSE0 + dur + (i / (NL - 1)) * (M.LOOSE1 - M.LOOSE0 - dur);
      plan.loose.push({ a, r0, sw, t0: t1 - dur, t1, n: r() < 0.5 ? 7 : 6, s: 200 + i });
    }
    // nichos: pedrinhas na prateleira (algumas caem)
    plan.niche = [];
    const nf = M.NICHE;
    ALCOVES.forEach((xc, j) => {
      const peb = [];
      const np = 2 + (j % 2);
      for (let m = 0; m < np; m++) {
        peb.push({ dx: (m - (np - 1) / 2) * 0.34 + (r() - 0.5) * 0.12, n: m === 1 ? 3 : 2, s: 300 + j * 5 + m, fall: null });
      }
      plan.niche.push({ xc, peb });
    });
    [[1, 0], [4, 1], [5, 0]].forEach(([j, m], q) => { if (plan.niche[j] && plan.niche[j].peb[m]) plan.niche[j].peb[m].fall = nf[q]; });
    // poeira dos feixes, areia caindo, poeira fina da fenda, poeira de teto
    plan.motes = [];
    for (let i = 0; i < 110; i++) plan.motes.push({ s: i % 3, u: r(), x: (r() - 0.5) * 1.8, sp: 0.02 + r() * 0.05, ph: r() * 9, big: r() < 0.2 });
    plan.sand = [];
    for (let i = 0; i < 90; i++) plan.sand.push({ s: i % 2, u: r(), x: (r() - 0.5) * 0.9, sp: 0.35 + r() * 0.5, c: r() });
    plan.seam = [];
    for (let i = 0; i < 110; i++) plan.seam.push({ a: r() * TAU, sp: 18 + r() * 34, per: 1.2 + r() * 1.8, ph: r(), dr: (r() - 0.5) * 6, big: r() < 0.25 });
    plan.fall = [];
    for (let i = 0; i < 180; i++) plan.fall.push({ x: (r() - 0.5) * 24, sp: 22 + r() * 46, ph: r(), big: r() < 0.2, w: r() * 6 });
    // cronograma de montagem das peças
    const T0 = M.RISE0;
    const hov = (a, b, c, d, e, f) => ({ t0: T0 + a, th: T0 + b, s0: c, s1: c + d, h: [e, f], ph: hash(Math.round(a * 10), Math.round(c), 5) * TAU });
    plan.asm = {
      fistL: hov(0.0, 1.3, M.ARMS_IN, 0.55, -15, 5),
      fistR: hov(0.4, 1.7, M.ARMS_IN + 0.05, 0.55, 15, 5),
      coilL: hov(0.9, 2.1, M.ARMS_IN - 0.1, 0.55, -10, 3),
      coilR: hov(1.2, 2.4, M.ARMS_IN - 0.05, 0.55, 10, 3),
      spikeL: hov(1.7, 2.9, M.ARMS_IN + 0.2, 0.55, -6, -6),
      spikeR: hov(1.9, 3.1, M.LAST, 0.55, 7, -8),
      footL: hov(2.6, 3.6, M.BODY, 0.35, -4, -10),
      footR: hov(2.8, 3.8, M.BODY + 0.15, 0.35, 5, -12),
      bellyL: hov(3.3, 4.3, M.BODY + 0.55, 0.35, -7, -14),
      bellyR: hov(3.5, 4.5, M.BODY + 0.7, 0.35, 6, -16),
      face: hov(4.1, 5.1, M.BODY + 1.1, 0.35, 0, -20),
      crown: hov(4.7, 5.7, M.BODY + 1.6, 0.35, 1, -27)
    };
    plan.asm.frag = plan.asm.fistL;
    // pulsos das inscrições (encaixes, deslocamento, abertura, pisão)
    plan.pulses = [{ t: M.SHIFT, k: 0.5 }, { t: M.SPLIT, k: 0.8 }, { t: M.STOMP, k: 1.2 }, { t: M.ROAR + 0.2, k: 0.7 }, { t: M.FIT, k: 0.3 }];
    plan.loose.forEach(s => plan.pulses.push({ t: s.t1, k: 0.28 }));
    PIECE_IDS.forEach(id => { if (id !== 'frag') plan.pulses.push({ t: plan.asm[id].s1, k: id === 'spikeR' ? 0.7 : 0.22 }); });
    return plan;
  }

  /* ================= estado das inscrições (função do tempo) ================= */
  function newLight() {
    return {
      groove: new Float32Array(4 * NSEC), glyph: [new Float32Array(8), new Float32Array(12), new Float32Array(16)],
      spokeA: new Float32Array(8), spokeF: new Float32Array(8), emb: new Float32Array(7), embRing: 0, embDash: 0, p: 0
    };
  }
  function lightState(t, M, plan, S) {
    const L = plan.L, sm = smooth;
    let p = 0;
    for (const q of plan.pulses) if (t >= q.t) p += q.k * Math.exp(-(t - q.t) / 0.5);
    S.p = Math.min(1.3, p);
    const a1 = L.glyphs[0][SP_LIT[0]].ang, a2 = L.glyphs[0][SP_LIT[1]].ang;
    const tg = [0, M.SWEEP0 + 0.38, M.SWEEP0 + 1.04, M.SWEEP0 + 1.8];
    const w = (Math.PI / 2 + 0.45) / Math.max(0.5, M.SWEEP1 - tg[3]);
    const en = [0.35 + 0.55 * sm((t - M.R1) / 2.5), 0.3 + 0.5 * sm((t - M.R1) / 2.5), 0.3 + 0.5 * sm((t - M.R2) / 2.5), 0.8 + 0.2 * sm((t - M.R2) / 3)];
    const seq = Math.max(0.5, M.OUT1 - M.OUT0 - 0.6);
    const outAt = order => 1 - sm((t - (M.OUT0 + order / 36 * seq)) / 0.6);
    const front = (g, ang) => (t < tg[g] ? -9 : (t - tg[g]) * w - Math.min(angD(ang, a1), angD(ang, a2)));
    for (let g = 0; g < 4; g++) {
      const out = outAt(g === 3 ? 16 : g === 2 ? 28 : 36);
      for (let s = 0; s < NSEC; s++) {
        let a;
        if (g === 0) a = sm((t - M.R1 - 0.3) / 1.2) * en[0] * out;
        else {
          const th = -Math.PI + (s + 0.5) * TAU / NSEC, x = front(g, th);
          const fv = x < 0 ? 0 : sm(x / 0.3);
          const head = t < tg[g] + 4 ? Math.exp(-Math.pow(x / 0.11, 2)) * 0.5 : 0;
          a = (fv * en[g] + head) * out;
          a += S.p * 0.3 * fv * out;
        }
        S.groove[g * NSEC + s] = Math.min(1.25, a);
      }
    }
    for (let k = 0; k < 3; k++) {
      const gl = L.glyphs[k], base = k === 2 ? 0 : k === 1 ? 16 : 28;
      for (let j = 0; j < gl.length; j++) {
        const x = front(k + 1, gl[j].ang) - 0.12;
        let a = x < 0 ? 0 : sm(x / 0.4) * (0.55 + 0.45 * en[k + 1]);
        if (k === 0 && j === SP_LIT[0]) a = Math.max(a, sm((t - M.LIT1) / 0.35) * (0.8 + 0.2 * en[1]) + 0.5 * bump(t, M.LIT1 + 0.12, 0.25));
        if (k === 0 && j === SP_LIT[1]) a = Math.max(a, sm((t - M.LIT2) / 0.35) * (0.8 + 0.2 * en[1]) + 0.5 * bump(t, M.LIT2 + 0.12, 0.25));
        a *= outAt(base + j * (k === 2 ? 1 : 0.75));
        S.glyph[k][j] = Math.min(1.25, a + (a > 0.05 ? S.p * 0.25 : 0));
      }
    }
    const outS = outAt(30);
    for (let j = 0; j < 8; j++) {
      if (j === SP_LIT[0] || j === SP_LIT[1]) {
        const pr = sm((t - M.SWEEP0) / 1.8);
        S.spokeF[j] = pr; S.spokeA[j] = (pr > 0 ? 0.9 : 0) * outS;
      } else {
        S.spokeF[j] = sm((t - M.R1) / 1.6); S.spokeA[j] = 0.5 * sm((t - M.R1) / 1.0) * outS;
      }
    }
    const outE = 1 - sm((t - (M.OUT1 - 0.8)) / 0.6), eOpen = 1 - sm((t - M.SPLIT) / 0.5);
    S.embRing = sm((t - M.R1 - 0.2) / 2.0) * 0.55 * outE * eOpen + 0.3 * S.p * eOpen;
    S.embDash = sm((t - M.R1 - 0.6) / 2.0) * 0.5 * outE * eOpen;
    for (let i = 0; i < 7; i++) S.emb[i] = sm((t - (M.SPLIT - 1.8 + i * 0.12)) / 0.5) * (0.65 + 0.35 * Math.sin(t * 3 + i)) * outE * eOpen;
    return S;
  }

  /* ================= piso ================= */
  let FLOOR = null, floorSt = null;
  function sandCol(x, y, X, Y, v) {
    const rip = Math.sin((x * 0.85 + y * 0.32) / (PX * 2.3) + vnoise(x / (PX * 7), y / (PX * 7), 33) * 4);
    const k = clamp(Math.floor(1.7 + v * 2.4 + rip * 0.8 + bay(X, Y) * 0.7), 0, 5);
    return SD_RGB[k];
  }
  function floorSteps(ts) {
    if (FLOOR && FLOOR.ts === ts) return [];
    const L = layout(ts);
    const Rd = R_PLAT * ts;
    const half = Math.ceil((Rd + ts) / PX / 2) * 2 * PX;
    const GW = half * 2 / PX, N = GW * GW, CX = half, CY = half;
    const st = floorSt = {
      ts, L, Rd, half, GW, N, CX, CY, base: new Uint32Array(N), crk: new Uint8Array(N),
      gcell: [0, 1, 2, 3].map(() => Array.from({ length: NSEC }, () => [])),
      spoke: Array.from({ length: 8 }, () => []), embRing: [], embDash: []
    };
    const idx = (x, y) => {
      const X = Math.floor((x + CX) / PX), Y = Math.floor((y + CY) / PX);
      return X < 0 || Y < 0 || X >= GW || Y >= GW ? -1 : Y * GW + X;
    };
    const rr = rng(3779);
    const crack = (x, y, a, len, depth) => {
      let px = x, py = y;
      const stp = PX * 0.8, sandy = rr() < 0.3;
      for (let i = 0; i < len; i++) {
        a += (rr() - 0.5) * 0.7;
        px += Math.cos(a) * stp; py += Math.sin(a) * stp;
        const k = idx(px, py);
        if (k >= 0) {
          st.crk[k] = sandy ? 2 : 1;
          if (rr() < 0.3) { const k2 = idx(px + PX, py); if (k2 >= 0 && !st.crk[k2]) st.crk[k2] = sandy ? 2 : 1; }
        }
        if (depth < 2 && rr() < 0.035) crack(px, py, a + (rr() < 0.5 ? 0.9 : -0.9), (len - i) * (0.4 + rr() * 0.3), depth + 1);
      }
    };
    for (let i = 0; i < 26; i++) {
      const a = rr() * TAU, r0 = (3.2 + rr() * 7.2) * ts;
      crack(Math.cos(a) * r0, Math.sin(a) * r0, rr() * TAU, Math.round((1.6 + rr() * 5.2) * ts / (PX * 0.8)), 0);
    }
    const colW = ang => {
      let m = 0;
      for (const c of COLLAPSE) m = Math.max(m, Math.exp(-Math.pow(angD(ang, c) / 0.3, 2)));
      return m;
    };
    const glyCells = [];
    L.glyphs.forEach(arr => arr.forEach(g => glyCells.push([g.x / PX, g.y / PX])));
    const NS = 4, steps = [];
    for (let s = 0; s < NS; s++) {
      steps.push(() => {
        const Y0 = Math.floor(GW * s / NS), Y1 = Math.floor(GW * (s + 1) / NS);
        for (let Y = Y0; Y < Y1; Y++) {
          const y = (Y + 0.5) * PX - CY;
          for (let X = 0; X < GW; X++) {
            const x = (X + 0.5) * PX - CX, i = Y * GW + X;
            const rad = Math.hypot(x, y), ang = Math.atan2(y, x);
            const rim = Rd + (vnoise(Math.cos(ang) * 2.4 + 20, Math.sin(ang) * 2.4 + 20, 7) - 0.5) * 0.1 * ts;
            if (rad > rim) continue;
            const rt = rad / ts;
            const cw = colW(ang);
            let c;
            // sulcos (borda do disco e anéis)
            let gi = -1, gd = 99;
            for (let g = 0; g < 4; g++) { const d = Math.abs(rad - RG[g] * ts); if (d < gd) { gd = d; gi = g; } }
            const ring = rt < RG[0] ? -1 : rt < RG[1] ? 0 : rt < RG[2] ? 1 : rt < RG[3] ? 2 : 3;
            let v = 0.5, e = 99, lit = false;
            if (ring >= 0 && ring <= 2) {
              const k = ring, sz = TAU / NPL[k], bn = L.bnd[k];
              let a = ang + Math.PI - L.rot[k]; a = ((a % TAU) + TAU) % TAU;
              if (a < bn[0]) a += TAU;
              let sI = 0; while (sI < NPL[k] - 1 && a >= bn[sI + 1]) sI++;
              const dA = rad * Math.min(a - bn[sI], bn[sI + 1] - a);
              const dR = Math.min(rad - RG[k] * ts, RG[k + 1] * ts - rad);
              e = Math.min(dA, dR);
              const ctr = ((bn[sI] + bn[sI + 1]) / 2 + L.rot[k]) - Math.PI, rc = (RG[k] + RG[k + 1]) / 2 * ts;
              v = 0.5 + (hash(sI, k, 52) - 0.5) * 0.28;
              v += ((x - Math.cos(ctr) * rc) * LIGHT[0] + (y - Math.sin(ctr) * rc) * LIGHT[1]) / (3 * ts) * 0.3;
              if (e < PX * 2.4) {
                let nx, ny;
                if (dA <= dR) {
                  const th = [-Math.sin(ang), Math.cos(ang)], nearStart = (a - bn[sI]) < (bn[sI + 1] - a);
                  nx = (nearStart ? 1 : -1) * th[0]; ny = (nearStart ? 1 : -1) * th[1];
                } else {
                  const near0 = (rad - RG[k] * ts) < (RG[k + 1] * ts - rad);
                  nx = (near0 ? 1 : -1) * Math.cos(ang); ny = (near0 ? 1 : -1) * Math.sin(ang);
                }
                lit = (-nx * LIGHT[0] - ny * LIGHT[1]) > 0;
                v += lit ? 0.22 : -0.14;
              }
            } else if (ring === -1) {
              v = 0.6 + (vnoise(x / (PX * 8), y / (PX * 8), 21) - 0.5) * 0.14;
              v += (x * LIGHT[0] + y * LIGHT[1]) / (R_DISC * ts) * 0.07;
            } else {
              // meio-fio: blocos curtos
              const bi = Math.floor((ang + Math.PI) / TAU * 54), fa = frac((ang + Math.PI) / TAU * 54);
              e = Math.min(fa * (TAU * rad / 54), (1 - fa) * (TAU * rad / 54));
              v = 0.38 + (hash(bi, 3, 53) - 0.5) * 0.24 - (rt - 10.75) * 0.5;
              if (e < PX * 1.8) v += (fa < 0.5) === (Math.sin(ang) < 0) ? 0.18 : -0.12;
            }
            v += (vnoise(x / (PX * 6), y / (PX * 6), 17) - 0.5) * 0.28 + (vnoise(x / (PX * 1.8), y / (PX * 1.8), 18) - 0.5) * 0.14;
            if (rt > 9.4 && ring !== -1) v -= 0.1 * Math.min(1, (rt - 9.4) / 1.4);
            if (hash(X, Y, 19) > 0.985) v += 0.2;
            const ci = clamp(Math.floor(v * 8 + bay(X, Y) * 0.8 - 0.4) + 2, 2, 9);
            c = SS_RGB[ci];
            // costuras entre placas
            if (e < PX * (ring === 3 ? 0.9 : 0.95)) c = e < PX * 0.45 ? SS_RGB[0] : SS_RGB[1];
            // sulcos
            if (gd < PX * 1.0) {
              c = gd < PX * 0.5 ? SS_RGB[0] : SS_RGB[1];
              if (gd < PX * 0.5) {
                const sec = clamp(Math.floor((ang + Math.PI) / TAU * NSEC), 0, NSEC - 1);
                st.gcell[gi][sec].push(X * PX - CX, Y * PX - CY);
                if (gi === 0 && Math.sin(ang * 12) > -0.15) { /* anel do disco: também entra no tracejado interno */ }
              }
            } else if (gd < PX * 1.7) {
              const nin = (rad - RG[gi] * ts) > 0;
              const facing = (nin ? 1 : -1) * (Math.cos(ang) * LIGHT[0] + Math.sin(ang) * LIGHT[1]) < 0;
              if (facing) c = SS_RGB[8];
            }
            // emblema do disco
            if (ring === -1) {
              const d1 = Math.abs(rad - 2.08 * ts);
              if (d1 < PX * 0.9) {
                c = d1 < PX * 0.5 ? SS_RGB[0] : SS_RGB[1];
                if (d1 < PX * 0.5) st.embRing.push(X * PX - CX, Y * PX - CY);
              }
              const d2 = Math.abs(rad - 1.62 * ts);
              if (d2 < PX * 0.9 && Math.sin(ang * 12 + 0.4) > -0.25) {
                c = d2 < PX * 0.5 ? SS_RGB[0] : SS_RGB[1];
                if (d2 < PX * 0.5) st.embDash.push(X * PX - CX, Y * PX - CY);
              }
              if (rad > 1.62 * ts && rad < 2.08 * ts && Math.abs(Math.sin(ang * 4 + Math.PI / 4)) < 0.05 && rad > 1.8 * ts) c = SS_RGB[1];
            }
            // espigões radiais: 8 linhas finas que partem dos glifos do primeiro anel
            if (ring >= 1 && rt > 4.75 && rt < 10.6) {
              for (let j = 0; j < 8; j++) {
                const sa = L.glyphs[0][j].ang, d = angD(ang, sa) * rad;
                if (d < PX * 0.5) {
                  let near = false;
                  for (let q = 8; q < glyCells.length; q++) {
                    if (Math.hypot(X - CX / PX - glyCells[q][0], Y - CY / PX - glyCells[q][1]) < 13) { near = true; break; }
                  }
                  if (!near) {
                    c = SS_RGB[0];
                    if (((X + Y) & 3) !== 3) st.spoke[j].push(X * PX - CX, Y * PX - CY, rad);
                  }
                  break;
                } else if (d < PX * 1.3 && c !== SS_RGB[0]) {
                  const side = (Math.cos(sa) * LIGHT[0] + Math.sin(sa) * LIGHT[1]);
                  if (side > 0 && hash(X, Y, 61) > 0.3) c = SS_RGB[ci > 6 ? ci : 8];
                }
              }
            }
            // rachaduras
            if (st.crk[i]) c = st.crk[i] === 2 ? sandCol(x, y, X, Y, 0.3) : SS_RGB[1];
            else if (i > GW && st.crk[i - GW] && c !== SS_RGB[0] && c !== SS_RGB[1]) c = [c[0] * 1.14 + 6, c[1] * 1.14 + 5, c[2] * 1.14 + 3];
            // areia: nas bordas, nos cantos das placas e sob as brechas
            let sandA = vnoise(x / (PX * 9), y / (PX * 9), 29) * 0.62 + vnoise(x / (PX * 3), y / (PX * 3), 30) * 0.38;
            sandA += Math.max(0, rt - 9.8) * 0.16 + cw * 0.85 * smooth((rt - 6.5) / 3) + (e < PX * 2.4 ? 0.12 : 0) - (ring === -1 ? 0.5 : 0);
            if (sandA > 0.72 && bay(X, Y) < (sandA - 0.68) * 3.2) c = sandCol(x, y, X, Y, sandA - 0.6);
            if (rad > rim - PX * 1.5) c = SS_RGB[1];
            st.base[i] = pack(clamp(c[0], 0, 255) | 0, clamp(c[1], 0, 255) | 0, clamp(c[2], 0, 255) | 0, 255);
          }
        }
      });
    }
    steps.push(() => floorFinish(st));
    return steps;
  }
  function floorFinish(st) {
    if (FLOOR && FLOOR.ts === st.ts) return;
    const { ts, L, GW, CX, CY, base } = st;
    const toCanvas = arr => {
      const c = mk(GW, GW), g = c.getContext('2d'), im = g.createImageData(GW, GW);
      new Uint32Array(im.data.buffer).set(arr);
      g.putImageData(im, 0, 0);
      return c;
    };
    // pit/glifos entalhados e rubble: pintados direto na base
    const bc = toCanvas(base), g = bc.getContext('2d');
    const cxC = CX / PX, cyC = CX / PX;
    const put = (dx, dy, col) => { g.fillStyle = col; g.fillRect(Math.round(cxC + dx), Math.round(cyC + dy), 1, 1); };
    const glyphPaths = L.glyphs.map(arr => arr.map(gl => {
      const core = [];
      const gx = Math.round(gl.x / PX), gy = Math.round(gl.y / PX);
      const bit = (cellBits, ox) => {
        for (let b = 0; b < 6; b++) {
          if (!(cellBits & (1 << b))) continue;
          const col = b % 2, row = (b / 2) | 0;
          const x0 = gx + ox + col * 5, y0 = gy - 6 + row * 5;
          for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 3; xx++) {
            put(x0 + xx, y0 + yy, (xx === 0 && yy < 2) || (yy === 0 && xx < 2) ? SS[0] : SS[1]);
            core.push((x0 + xx) * PX - 0, (y0 + yy) * PX - 0);
          }
          for (let q = 0; q < 4; q++) { put(x0 + q, y0 + 3, SS[8]); if (q < 3) put(x0 + 3, y0 + q, SS[8]); }
        }
      };
      bit(gl.A, -10); bit(gl.B, 2);
      for (let q = -10; q < 10; q++) put(gx + q, gy + 9, q === -10 || q === 9 ? SS[1] : SS[2]);
      put(gx - 10, gy + 8, SS[1]); put(gx + 9, gy + 8, SS[1]);
      return core;
    }));
    // sete pontos do emblema
    const embDotsCells = DOTS.map(d => {
      const core = [];
      const ox = Math.round((d[0] - 16) * 0.33 * ts / PX), oy = Math.round((d[1] - 16) * 0.33 * ts / PX);
      for (let yy = -2; yy < 2; yy++) for (let xx = -2; xx < 2; xx++) {
        const edge = xx === -2 || yy === -2;
        put(ox + xx, oy + yy, edge ? SS[0] : SS[1]);
        core.push((ox + xx) * PX, (oy + yy) * PX);
      }
      for (let q = -2; q < 3; q++) { put(ox + q, oy + 2, SS[9]); if (q < 2) put(ox + 2, oy + q, SS[9]); }
      return core;
    });
    // rubble das brechas, pedras na borda e montes de areia
    const rr = rng(4412);
    const blob = (bx, by, n, shade) => {
      const c = (n - 1) / 2;
      for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
        const d = Math.hypot(xx - c, yy - c);
        if (d > c + 0.35 + (hash(xx, yy, bx + by) - 0.5) * 0.8) continue;
        const sh = clamp(Math.floor(2 + shade * 3 + (-(xx - c) * LIGHT[0] - (yy - c) * LIGHT[1]) * -0.6 + (rr() - 0.5)), 0, 6);
        put(bx + xx - cxC, by + yy - cyC, SS[clamp(sh + 2, 1, 10)]);
      }
      for (let xx = 1; xx <= n; xx++) put(bx + xx - cxC, by + n - cyC, SS[1]);
    };
    COLLAPSE.forEach((ca, ci) => {
      for (let i = 0; i < 46; i++) {
        const a = ca + (rr() - 0.5) * 0.62 * (0.5 + rr()), r0 = 9.4 + rr() * 2.1 - Math.abs(a - ca) * 2;
        const px = Math.cos(a) * r0 * ts / PX, py = Math.sin(a) * r0 * ts / PX;
        if (Math.hypot(px, py) > R_PLAT * ts / PX - 3) continue;
        blob(Math.round(cxC + px), Math.round(cyC + py), 2 + Math.floor(rr() * 4), rr());
      }
      // cone de areia
      for (let i = 0; i < 260; i++) {
        const a = ca + (rr() - 0.5) * 0.5, r0 = 8.6 + rr() * 2.4;
        const px = Math.cos(a) * r0 * ts / PX, py = Math.sin(a) * r0 * ts / PX;
        const rip = Math.sin((px + py * 0.4) * 0.5 + rr() * 2);
        put(px, py, SD[clamp(Math.floor(2 + rip * 1.2 + rr() * 1.4), 0, 5)]);
      }
    });
    const mkPath = (arr, k) => {
      const core = new Path2D(), halo = new Path2D();
      for (let q = 0; q < arr.length; q += 2) { core.rect(arr[q], arr[q + 1], PX, PX); halo.rect(arr[q] - PX, arr[q + 1] - PX, PX * 3, PX * 3); }
      return { core, halo, n: arr.length / 2 };
    };
    const groove = st.gcell.map(row => row.map(a => mkPath(a)));
    const spokes = st.spoke.map(a => {
      const cs = [];
      for (let q = 0; q < a.length; q += 3) cs.push({ x: a[q], y: a[q + 1], r: a[q + 2] });
      cs.sort((p1, p2) => p1.r - p2.r);
      return cs;
    });
    // disco: seis cunhas irregulares + textura da fenda
    const Rs = (R_HOLE + 0.05) * ts, ST = 9, NW = 6;
    const rayPts = [], wa = [];
    for (let k = 0; k < NW; k++) {
      const a = k * TAU / NW - Math.PI / 2, pts = [];
      wa.push(a);
      for (let m = 0; m <= ST; m++) {
        const rad = Rs * m / ST, j = m === 0 || m === ST ? 0 : (hash(m, k, 90) - 0.5) * 0.34 * ts;
        pts.push([Math.cos(a) * rad - Math.sin(a) * j, Math.sin(a) * rad + Math.cos(a) * j]);
      }
      rayPts.push(pts);
    }
    const slabs = [], slabDir = [];
    for (let i = 0; i < NW; i++) {
      const p = new Path2D(), r0 = rayPts[i], r1 = rayPts[(i + 1) % NW];
      p.moveTo(0, 0);
      r0.forEach(q => p.lineTo(q[0], q[1]));
      const a0 = wa[i], a1 = a0 + TAU / NW, ns = 9;
      for (let s = 1; s < ns; s++) {
        const a = lerp(a0, a1, s / ns), R = Rs * (1 + (hash(s, i, 91) - 0.5) * 0.04);
        p.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      for (let m = ST; m >= 0; m--) p.lineTo(r1[m][0], r1[m][1]);
      p.closePath();
      slabs.push(p);
      slabDir.push([Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)]);
    }
    const Rc = Math.round(Rs / PX);
    const PIT = [SS_RGB[0], SS_RGB[0], hexRGB('#140c07'), hexRGB('#2c170b'), hexRGB(GL[1]), hexRGB(GL[2])];
    const holes = [0, 1].map(fr => {
      const c = mk(Rc * 2, Rc * 2), gg = c.getContext('2d'), im = gg.createImageData(Rc * 2, Rc * 2), d = new Uint32Array(im.data.buffer);
      for (let y = 0; y < Rc * 2; y++) for (let x = 0; x < Rc * 2; x++) {
        const dx = x + 0.5 - Rc, dy = y + 0.5 - Rc, u = Math.hypot(dx, dy) / Rc;
        if (u > 1) continue;
        let col;
        if (u > 0.9) col = SS_RGB[clamp(Math.floor(2 + (1 - u) * 20 + (dy < 0 ? 0 : 1)), 1, 5)];       // parede interna da abertura
        else {
          let h = Math.pow(1 - u, 1.4) * 0.55 + (vnoise(x / 3.6 + fr * 7, y / 3.6 + fr * 3, 81) - 0.5) * 0.42 + (vnoise(x / 1.5, y / 1.5 + fr, 82) - 0.5) * 0.16;
          if (u < 0.25) h += 0.15;
          const k = clamp(Math.floor(h * 6 + bay(x, y) * 0.9 - 0.35), 0, 5);
          col = PIT[k];
          if (vnoise(x / 4.4 + 40, y / 4.4 + 40, 83) > 0.74 && u > 0.2) col = SS_RGB[1 + ((x + y) & 1)];
        }
        d[y * Rc * 2 + x] = pack(col[0], col[1], col[2], 255);
      }
      gg.putImageData(im, 0, 0);
      return c;
    });
    FLOOR = {
      ts, L, base: bc, W: GW * PX, H: GW * PX, cx: CX, cy: CY, groove, spokes, slabs, slabDir, holes, Rs, NW,
      glyph: glyphPaths.map(arr => arr.map(cells => mkPath(cells))),
      embDots: embDotsCells.map(a => mkPath(a)), embRing: mkPath(st.embRing), embDash: mkPath(st.embDash)
    };
    floorSt = null;
  }
  function floorOf(ts) {
    if (!FLOOR || FLOOR.ts !== ts) { for (const f of floorSteps(ts)) f(); }
    return FLOOR;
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

  /** Inscrições acesas: sulcos, glifos de braille, espigões e emblema. */
  function drawInscriptions(ctx, F, ax, ay, S, now, off, part) {
    const fl = 0.9 + 0.1 * Math.sin(now * 7.3);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.globalCompositeOperation = 'lighter';
    const paint = (P, a, scale) => {
      if (!P || a < 0.02) return;
      ctx.fillStyle = GL[2];
      ctx.globalAlpha = clamp(a * 0.42 * fl, 0, 1);
      ctx.fill(P.halo);
      ctx.fillStyle = GL[4];
      ctx.globalAlpha = clamp(a * (scale || 1), 0, 1);
      ctx.fill(P.core);
      if (a > 0.75) {
        ctx.fillStyle = GL[6];
        ctx.globalAlpha = clamp((a - 0.75) * 2.2, 0, 1);
        ctx.fill(P.core);
      }
    };
    const B = new Batch();
    if (part !== 'emb') {
    for (let g = 0; g < 4; g++) for (let s = 0; s < NSEC; s++) paint(F.groove[g][s], S.groove[g * NSEC + s]);
    for (let k = 0; k < 3; k++) for (let j = 0; j < F.glyph[k].length; j++) paint(F.glyph[k][j], S.glyph[k][j] * fl);
    // espigões: linhas finas que avançam até a frente
    for (let j = 0; j < 8; j++) {
      const a = S.spokeA[j];
      if (a < 0.02) continue;
      const cs = F.spokes[j], lim = lerp(4.7 * F.ts, RG[3] * F.ts, S.spokeF[j]);
      for (const c of cs) {
        if (c.r > lim) break;
        const head = Math.exp(-Math.pow((lim - c.r) / (F.ts * 0.6), 2));
        B.add(GL[4], a * (0.55 + 0.5 * head), c.x, c.y, 1);
        if (head > 0.3) B.add(GL[2], a * 0.35, c.x - PX, c.y - PX, 3);
      }
    }
    B.flush(ctx);
    }
    if (part !== 'main') {
      if (off) ctx.translate(off[0], off[1]);
      paint(F.embRing, S.embRing);
      paint(F.embDash, S.embDash);
      for (let i = 0; i < 7; i++) paint(F.embDots[i], S.emb[i], 1);
    }
    ctx.restore();
  }

  /** A fenda no centro: poço escuro, e o disco deslocado ou aberto em seis cunhas. d[i] em tiles. */
  function drawHole(ctx, F, ax, ay, o) {
    const ts = F.ts, now = o.now;
    const sx = o.shake ? Math.round(Math.sin(now * 61) * o.shake) * PX : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const open = Math.max(o.open, o.seam);
    if (open > 0.005) {
      const tex = F.holes[(now * 4.5 | 0) & 1], R = tex.width * PX / 2;
      ctx.globalAlpha = clamp(open * 1.6, 0, 1);
      ctx.drawImage(tex, Math.round((ax - R) / PX) * PX, Math.round((ay - R) / PX) * PX, tex.width * PX, tex.height * PX);
      glow(ctx, ax, ay, ts * 5.6, ts * 4.8, o.open * 0.55, 'rgba(255,150,60,0.75)', 'rgba(200,80,20,0.22)');
      if (o.mid) o.mid(ctx);
    }
    for (let i = 0; i < F.NW; i++) {
      const k = o.d[i];
      const ox = F.slabDir[i][0] * k * ts + sx + o.sx, oy = F.slabDir[i][1] * k * ts + o.sy;
      ctx.save();
      ctx.translate(ax + ox, ay + oy);
      const p = F.slabs[i];
      if (k > 0.004 || o.seam > 0.01) {
        ctx.globalAlpha = clamp(Math.max(k * 3, o.seam * 0.8), 0, 0.55);
        ctx.fillStyle = '#050302';
        ctx.save(); ctx.translate(PX * 2, PX * 3); ctx.fill(p); ctx.restore();
      }
      ctx.save();
      ctx.clip(p);
      ctx.globalAlpha = 1;
      ctx.drawImage(F.base, -F.cx, -F.cy, F.base.width * PX, F.base.height * PX);
      ctx.restore();
      if (k > 0.02) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(o.open * 0.7, 0, 1);
        ctx.strokeStyle = 'rgba(255,150,60,0.7)';
        ctx.lineWidth = PX;
        ctx.stroke(p);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* ================= pedras (bordas, rolando, nichos) ================= */
  function stoneCells(ctx, x, y, n, seed, rot, dark) {
    const c = (n - 1) / 2, lx = Math.cos(rot - 2.2), ly = Math.sin(rot - 2.2);
    for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const d = Math.hypot(xx - c, yy - c);
      if (d > c + 0.35 + (hash(xx, yy, seed) - 0.5) * 0.8) continue;
      const k = clamp(Math.floor(5 + ((xx - c) * lx + (yy - c) * ly) / Math.max(1, c) * -2.2 + (hash(xx, yy, seed + 1) - 0.5) * 1.4 - (dark || 0) * 3), 2, 10);
      cell(ctx, x + xx * PX, y + yy * PX, SS[k], 1, 1);
    }
    for (let xx = 1; xx <= n; xx++) cell(ctx, x + xx * PX, y + n * PX, SS[1], 0.7, 1);
  }
  function loosePos(s, ts, t) {
    const u = clamp((t - s.t0) / (s.t1 - s.t0), 0, 1), e = u * u * (3 - 2 * u * 0.8);
    const rr = lerp(s.r0, R_DISC + 0.05, e), a = s.a + s.sw * e;
    return { x: Math.cos(a) * rr * ts, y: Math.sin(a) * rr * ts * 0.97, u, a };
  }
  function drawStones(ctx, plan, ax, ay, ts, t, M) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const s of plan.edge) {
      let x = ax + s.x * ts, y = ay + s.y * ts, z = 0;
      for (const e of s.ev) {
        const u = (t - e.t) / 0.42;
        if (u > 0 && u < 1) { z += Math.sin(u * Math.PI) * 5 * e.k; x += e.dx * u * 0.4; y += e.dy * u * 0.3; }
        else if (u >= 1) { x += e.dx * 0.4; y += e.dy * 0.3; }
      }
      const sl = smooth((t - M.STOMP) / 0.5);
      x += s.sd * sl; y += s.sy * sl * 0.5;
      if (!G.Camera.sees(x, y, 12)) continue;
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#0a0604';
      ctx.fillRect(sn(x) + PX, sn(y + s.n * PX - 1), s.n * PX, PX);
      stoneCells(ctx, x, y - z, s.n, s.s, 0, 0);
    }
    for (const s of plan.loose) {
      const P = loosePos(s, ts, t);
      if (P.u >= 1 && t > s.t1 + 0.25) continue;
      let x = ax + P.x, y = ay + P.y;
      let alpha = 1, sink = 0;
      if (t > s.t1 - 0.28) { const k = smooth((t - (s.t1 - 0.28)) / 0.28); sink = k * 6; alpha = 1 - k; }
      if (!G.Camera.sees(x, y, 12)) continue;
      const moving = t > s.t0 && t < s.t1;
      const roll = moving ? (t - s.t0) * 6.5 : 0;
      ctx.globalAlpha = 0.4 * alpha;
      ctx.fillStyle = '#0a0604';
      ctx.fillRect(sn(x) + PX, sn(y + s.n * PX - 1), s.n * PX, PX);
      ctx.save();
      ctx.globalAlpha = alpha;
      stoneCells(ctx, x, y + sink, s.n, s.s, roll, 0);
      ctx.restore();
      if (moving && P.u > 0.04 && P.u < 0.97 && hash(Math.floor(t * 18), s.s, 7) > 0.55) cell(ctx, x - PX * 2 + (hash(Math.floor(t * 18), s.s, 8) - 0.5) * 10, y + s.n * PX, SD[3], 0.5, 1);
    }
    // nichos: pedrinhas na prateleira
    plan.niche.forEach(nc => {
      const yEdge = -Math.sqrt(Math.max(0, R_PLAT * R_PLAT - nc.xc * nc.xc));
      const shelfY = ay + (yEdge - 0.95) * ts, floorY = ay + yEdge * ts + ts * 0.18;
      for (const p of nc.peb) {
        let x = ax + (nc.xc + p.dx) * ts, y = shelfY - p.n * PX;
        const trem = t >= M.RUMBLE && t < M.RUMBLE + 2.4 ? (1 - smooth((t - M.RUMBLE - 1.6) / 0.8)) : 0;
        if (p.fall != null && t >= p.fall) {
          const u = t - p.fall, drop = floorY - y - p.n * PX;
          const g = 260, tH = Math.sqrt(2 * drop / g);
          if (u < tH) y += 0.5 * g * u * u;
          else {
            const ub = u - tH, h = Math.max(0, 7 * Math.sin(Math.min(1, ub / 0.28) * Math.PI)) * (1 - smooth(ub / 0.5));
            y = y + drop - h + (ub < 0.5 ? 0 : 0);
          }
          x += (p.dx > 0 ? 1 : -1) * Math.min(u, 0.6) * 4;
        } else if (trem > 0.02 && hash(Math.floor(t * 16), p.s, 3) > 0.35) {
          x += (hash(Math.floor(t * 16), p.s, 4) - 0.5) * 3 * trem;
        }
        if (!G.Camera.sees(x, y, 12)) continue;
        ctx.globalAlpha = 1;
        stoneCells(ctx, x, y, p.n, p.s, 0, 0.1);
      }
    });
    ctx.restore();
  }

  /* ================= poeira, ondas, feixes ================= */
  function puff(ctx, x, y, age, size, seed, a) {
    for (let i = 0; i < 9; i++) {
      const h = hash(i, seed, 120), h2 = hash(i, seed, 121);
      const ang = h * TAU, rr = (6 + h2 * 14) * size * Math.sqrt(age);
      const px = x + Math.cos(ang) * rr, py = y - age * 12 * size * (0.4 + h2) + Math.sin(ang) * rr * 0.4;
      cell(ctx, px, py, SD[1 + (i & 3)], a * (0.55 + 0.4 * h), 1 + (h2 > 0.55 ? 1 : 0));
    }
  }
  function drawPuff(ctx, x, y, age, size, seed, a) {
    if (a < 0.02) return;
    ctx.save();
    puff(ctx, x, y, age, size, seed, a);
    ctx.restore();
  }
  /** Onda do pisão: anel de poeira de arenito e brilho âmbar. */
  function drawShock(ctx, ax, ay, rPx, a) {
    if (a < 0.02 || rPx < 8) return;
    const B = new Batch();
    const n = Math.min(620, Math.ceil(TAU * rPx / (PX * 1.2)));
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const w = Math.sin(th * 7 + rPx * 0.03) * 0.5 + Math.sin(th * 13) * 0.25;
      const r = rPx + w * PX * 1.6;
      const x = ax + Math.cos(th) * r, y = ay + Math.sin(th) * r * 0.97;
      const h = hash(i, 3, 140);
      B.add(h > 0.5 ? SD[5] : SD[4], a * (0.6 + 0.4 * h), x, y, h > 0.6 ? 3 : 2);
      B.add(SD[1], a * 0.6, x - Math.cos(th) * PX * 3, y - Math.sin(th) * PX * 3, 2);
      if (h > 0.45) B.add(GL[4], a * 0.6, x + Math.cos(th) * PX * 1.5, y + Math.sin(th) * PX * 1.5, 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,160,70,0.5)';
    ctx.globalAlpha = a * 0.7;
    ctx.lineWidth = PX * 4;
    ctx.beginPath();
    ctx.ellipse(ax, ay, rPx, rPx * 0.97, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  /** Poeira fina que sobe das frestas do disco. */
  function drawSeamDust(ctx, plan, ax, ay, ts, now, k, rad) {
    if (k <= 0.01) return;
    const B = new Batch();
    for (const p of plan.seam) {
      const u = frac(now / p.per + p.ph), age = u * p.per;
      const r = (rad || R_DISC) * ts + p.dr + 4;
      const x = ax + Math.cos(p.a) * r + Math.sin(now * 0.8 + p.ph * 7) * 3, y = ay + Math.sin(p.a) * r * 0.97 - age * p.sp;
      if (!G.Camera.sees(x, y, 10)) continue;
      B.add(u < 0.5 ? SD[4] : SD[3], k * Math.sin(u * Math.PI) * 0.7, x, y, p.big ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Poeira que cai do teto, atravessando a luz. k 0..1. */
  function drawFalling(ctx, plan, ax, ay, ts, now, k) {
    if (k <= 0.01) return;
    const B = new Batch();
    const H = ts * 26;
    for (const p of plan.fall) {
      const y = ay - ts * 14 + frac(p.ph + now * p.sp / H) * H;
      const x = ax + p.x * ts + Math.sin(now * 0.7 + p.w) * 5;
      if (!G.Camera.sees(x, y, 10)) continue;
      B.add(p.big ? SD[4] : SD[3], k * (p.big ? 0.75 : 0.55), x, y, p.big ? 2 : 1);
    }
    ctx.save();
    B.flush(ctx);
    ctx.restore();
  }
  /** Feixes de luz dourada das brechas, areia caindo e poças de luz. k 0..1; pools = só as poças. */
  function drawShafts(ctx, plan, ax, ay, ts, k, now, pass) {
    if (k <= 0.01) return;
    const H = ts * 20, lean = 0.38;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    SHAFTS.forEach((s, si) => {
      const px = ax + s.x * ts, py = ay + s.y * ts;
      const topX = px - lean * H, topY = py - H;
      const wT = s.w * ts * 1.5, wB = s.w * ts * 1.0;
      const fl = 0.88 + 0.12 * Math.sin(now * 0.9 + si * 2.1) + 0.05 * Math.sin(now * 3.1 + si);
      if (pass === 'pool') {
        glow(ctx, px, py, s.w * ts * 1.9, s.w * ts * 1.0, k * 0.8 * fl, 'rgba(255,205,120,0.8)', 'rgba(230,140,50,0.24)');
        const B = new Batch();
        const nn = 26;
        for (let i = 0; i < nn; i++) {
          const a = i / nn * TAU, h = hash(i, si, 210);
          const rr = s.w * ts * (0.85 + 0.25 * h);
          B.add(SD[5], k * 0.5 * (0.5 + 0.5 * Math.sin(now * 1.3 + i)), px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.5, 1);
        }
        B.flush(ctx);
        return;
      }
      if (!G.Camera.sees(px, py - H * 0.5, H * 0.7)) return;
      const gr = ctx.createLinearGradient(topX, topY, px, py);
      gr.addColorStop(0, 'rgba(255,200,110,0)');
      gr.addColorStop(0.4, 'rgba(255,190,100,0.12)');
      gr.addColorStop(0.9, 'rgba(255,205,125,0.3)');
      gr.addColorStop(1, 'rgba(255,205,125,0.12)');
      ctx.fillStyle = gr;
      for (let c = 0; c < 3; c++) {
        const f = 1 - c * 0.27;
        ctx.globalAlpha = k * fl * (c === 0 ? 0.55 : 0.5);
        ctx.beginPath();
        ctx.moveTo(topX - wT * f, topY); ctx.lineTo(topX + wT * f, topY); ctx.lineTo(px + wB * f, py); ctx.lineTo(px - wB * f, py);
        ctx.closePath();
        ctx.fill();
      }
      // bordas em células e fios de luz internos
      const B = new Batch();
      const cam = G.Camera;
      const y0 = Math.max(topY, cam.top() - 40), y1 = Math.min(py, cam.top() + cam.h + 40);
      for (let y = sn(y0); y < y1; y += PX * 3) {
        const u = (y - topY) / (py - topY), cx = lerp(topX, px, u), hw = lerp(wT, wB, u);
        const h = hash(y / PX | 0, si, 211), wob = Math.round(Math.sin(y * 0.03 + now * 0.6 + si) * 2) * PX;
        B.add(SD[5], k * fl * (0.1 + 0.32 * u) * (0.5 + h), cx - hw + wob, y, 1);
        B.add(SD[5], k * fl * (0.1 + 0.32 * u) * (0.5 + hash(y / PX | 0, si, 212)), cx + hw - wob, y, 1);
      }
      B.flush(ctx);
      // areia caindo e poeira em suspensão
      const B2 = new Batch();
      for (const g of plan.sand) {
        if (g.s !== si % 2 || si > 1) continue;
        const u = frac(g.u + now * g.sp * 0.35), x = lerp(topX, px, u) + g.x * wT * (1 - 0.3 * u), y = lerp(topY, py, u);
        B2.add(g.c > 0.5 ? SD[5] : SD[4], k * (0.45 + 0.4 * g.c) * smooth(u * 6), x, y, 1);
      }
      for (const m of plan.motes) {
        if (m.s !== si) continue;
        const u = frac(m.u + now * m.sp * 0.25), x = lerp(topX, px, u) + (m.x + Math.sin(now * 0.5 + m.ph) * 0.2) * wB * (1.1 - 0.3 * u), y = lerp(topY, py, u) + Math.sin(now * 0.7 + m.ph) * 4;
        B2.add(m.big ? SD[5] : SD[4], k * (0.4 + 0.4 * Math.sin(now * 2 + m.ph)) * smooth(u * 5) * (1 - 0.4 * u), x, y, m.big ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      B2.flush(ctx);
    });
    ctx.restore();
  }

  /* ================= parede, nichos e fundo ================= */
  const BG_WT = 60, BG_HT = 46;
  let BG = null, bgState = null;
  function bgSteps(ts) {
    if (BG) return [];
    const GW = BG_WT * 16, GH = BG_HT * 16;
    const CXp = GW * PX / 2, CYp = GH * PX / 2;
    const st = bgState = { ts, GW, GH, base: new Uint32Array(GW * GH), vein: new Uint32Array(GW * GH) };
    const NSTEP = 5, steps = [];
    const R = R_PLAT, VEIN = hexRGB(GL[3]);
    for (let s = 0; s < NSTEP; s++) {
      steps.push(() => {
        const r0 = Math.floor(GH * s / NSTEP), r1 = Math.floor(GH * (s + 1) / NSTEP);
        for (let Y = r0; Y < r1; Y++) {
          const y = (Y + 0.5) * PX - CYp, ty = y / ts;
          for (let X = 0; X < GW; X++) {
            const x = (X + 0.5) * PX - CXp, tx = x / ts, i = Y * GW + X;
            const rt = Math.hypot(tx, ty);
            let c;
            if (rt < R - 0.06) { st.base[i] = pack(SS_RGB[1][0], SS_RGB[1][1], SS_RGB[1][2], 255); continue; }
            const q = Math.hypot(tx, ty + WALL_H);
            if (q < R && ty < 0) {
              // face interna da parede (norte): alvenaria, nichos, faixa de inscrições, brechas
              const yEdge = -Math.sqrt(Math.max(0, R * R - tx * tx));
              const hv = clamp((yEdge - ty), 0, WALL_H);          // altura acima do piso, em tiles
              const v = hv / WALL_H;
              const bang = Math.atan2(yEdge, tx);
              let brc = 0;
              for (let ci = 0; ci < 2; ci++) {
                const d = angD(bang, COLLAPSE[ci]);
                const w = 0.17 + 0.2 * v + (vnoise(tx * 1.7 + v * 5, v * 3 + ci * 9, 71) - 0.5) * 0.12;
                if (hv > 0.28 && d < w) brc = Math.max(brc, 1 - d / w);
              }
              if (brc > 0.04) {
                const edge = brc < 0.16;
                if (edge) c = SS_RGB[hash(X, Y, 72) > 0.5 ? 8 : 6];
                else {
                  const dep = clamp(brc * 1.1 + (vnoise(x / (PX * 4), y / (PX * 4), 73) - 0.5) * 0.4, 0, 1);
                  c = dep < 0.45 ? SS_RGB[3 + (bay(X, Y) < 0.5 ? 0 : 1)] : dep < 0.75 ? SS_RGB[2] : SS_RGB[0];
                  if (hv < 0.95 && hash(X, Y, 74) > 0.6) c = SD_RGB[clamp(Math.floor(1 + (0.95 - hv) * 3), 0, 3)];
                }
              } else {
                const nC = 7, cv = v * nC, crs = Math.floor(cv), fy = cv - crs;
                const blk = 1.7, off = hash(crs, 0, 81) * blk, bx = (tx + off) / blk, bi = Math.floor(bx), fx = bx - bi;
                const eh = Math.min(fy, 1 - fy) * (WALL_H * ts / nC), ev = Math.min(fx, 1 - fx) * blk * ts;
                const e = Math.min(eh, ev);
                let vv = 0.3 + 0.22 * v + (hash(bi, crs, 82) - 0.5) * 0.2;
                vv += (vnoise(x / (PX * 5), y / (PX * 5), 75) - 0.5) * 0.22 + (vnoise(x / (PX * 1.6), y / (PX * 1.6), 76) - 0.5) * 0.1;
                if (e < PX * 1.9) vv += (eh < ev ? (fy > 0.5 ? 0.2 : -0.12) : (fx < 0.5 ? 0.12 : -0.1));
                c = SS_RGB[clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.4) + 1, 1, 8)];
                if (e < PX * 0.8) c = SS_RGB[0];
                // nichos
                for (const xc of ALCOVES) {
                  const dx = tx - xc, adx = Math.abs(dx);
                  if (adx > 0.9) continue;
                  const top = 2.45 - 0.7 * (1 - Math.sqrt(Math.max(0, 1 - (adx / 0.7) * (adx / 0.7))));
                  const inFrame = adx < 0.82 && hv > 0.88 && hv < top + 0.14 + (adx > 0.7 ? -0.5 : 0);
                  if (adx < 0.7 && hv > 0.95 && hv < top) {
                    const d = clamp((hv - 0.95) / 1.5, 0, 1);
                    c = SS_RGB[clamp(Math.floor(2 - d * 1.4 + (dx > 0.45 ? -1 : 0) + (bay(X, Y) < 0.3 ? 1 : 0)), 0, 3)];
                    if (hv < 1.05) c = SS_RGB[8];                         // prateleira
                    break;
                  } else if (inFrame) { c = SS_RGB[hash(X, Y, 77) > 0.3 ? 7 : 6]; if (hv < 0.95) c = SS_RGB[3]; break; }
                }
                // faixa de inscrições (braille) em alto-relevo
                if (hv > 2.55 && hv < 2.88) {
                  const gx = Math.floor(tx / 0.55), lc = Math.floor((tx - gx * 0.55) * ts / PX), lr = Math.floor((hv - 2.55) * ts / PX);
                  if (lc >= 1 && lc <= 8) {
                    const col = lc <= 3 ? 0 : lc >= 6 ? 1 : -1, row = lr < 3 ? 0 : lr < 6 ? 1 : 2;
                    if (col >= 0 && ((lc - 1) % 5) < 2 && (lr % 3) < 2 && hash(gx, col + row * 2, 83) > 0.45) {
                      c = SS_RGB[0];
                      st.vein[i] = pack(VEIN[0], VEIN[1], VEIN[2], 255);
                    }
                  }
                  if (lr === 0 || lr >= 10) c = SS_RGB[1];
                }
                // rachaduras e manchas de areia escorrida
                const crk = vnoise(tx * 3.1 + hv * 0.7, hv * 2.2, 78);
                if (Math.abs(crk - 0.5) < 0.012) c = SS_RGB[0];
                if (hv < 0.55) { const sd = (0.55 - hv) / 0.55; if (hash(X, Y, 79) < sd * 0.55 + (vnoise(x / (PX * 6), 3, 80) - 0.5) * 0.3) c = SD_RGB[clamp(Math.floor(1 + sd * 2.5 + bay(X, Y)), 0, 4)]; }
              }
            } else if (rt < R + 1.15) {
              // pé da parede: blocos radiais
              const ang = Math.atan2(ty, tx), bi = Math.floor((ang + Math.PI) / TAU * 60), fa = frac((ang + Math.PI) / TAU * 60);
              const crs = rt < R + 0.55 ? 0 : 1;
              const e = Math.min(fa * (TAU * rt * ts / 60), (1 - fa) * (TAU * rt * ts / 60));
              let vv = 0.26 + (hash(bi, crs, 84) - 0.5) * 0.2 + (vnoise(x / (PX * 4), y / (PX * 4), 85) - 0.5) * 0.18 - (rt - R) * 0.08;
              if (Math.abs(rt - (R + 0.55)) < PX / ts) vv = 0;
              c = SS_RGB[clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.3), 0, 6)];
              if (e < PX * 0.9) c = SS_RGB[0];
              if (hash(X, Y, 86) > 0.986) c = SS_RGB[7];
            } else if (q < R + WALL_T && ty < R) {
              // topo da parede: laje coberta de areia
              const u = (q - R) / WALL_T;
              let vv = 0.4 + (vnoise(x / (PX * 6), y / (PX * 6), 87) - 0.5) * 0.3 - u * 0.2 + (vnoise(x / (PX * 1.8), y / (PX * 1.8), 88) - 0.5) * 0.12;
              c = SS_RGB[clamp(Math.floor(vv * 8 + bay(X, Y) * 0.8 - 0.3) + 1, 1, 8)];
              if (q < R + 0.07) c = SS_RGB[10];
              else if (q < R + 0.16) c = SS_RGB[8];
              const sa = vnoise(x / (PX * 8), y / (PX * 8), 89);
              if (sa > 0.62 && bay(X, Y) < (sa - 0.58) * 3) c = sandCol(x, y, X, Y, sa - 0.5);
              if (hash(X, Y, 90) > 0.99) c = SS_RGB[8];
            } else {
              const n = vnoise(x / (PX * 9), y / (PX * 9), 91);
              c = SS_RGB[n > 0.58 && bay(X, Y) < (n - 0.54) * 2.5 ? 2 : (hash(X, Y, 92) > 0.97 ? 2 : 0)];
            }
            // as bordas do quadro se misturam à cor de fora
            const edge = smooth((Math.max(Math.abs(tx) / (BG_WT / 2), Math.abs(ty) / (BG_HT / 2)) - 0.84) / 0.16);
            if (edge > 0) c = [lerp(c[0], SS_RGB[0][0], edge), lerp(c[1], SS_RGB[0][1], edge), lerp(c[2], SS_RGB[0][2], edge)];
            st.base[i] = pack(c[0] | 0, c[1] | 0, c[2] | 0, 255);
          }
        }
      });
    }
    steps.push(() => {
      const toC = arr => {
        const c = mk(GW, GH), g = c.getContext('2d'), im = g.createImageData(GW, GH);
        new Uint32Array(im.data.buffer).set(arr);
        g.putImageData(im, 0, 0);
        return c;
      };
      BG = { base: toC(st.base), vein: toC(st.vein), GW, GH, cx: GW * PX / 2, cy: GH * PX / 2 };
      bgState = null;
    });
    return steps;
  }
  function bgReady() { return !!BG; }
  function drawBackdrop(ctx, ax, ay, ts, o) {
    const cam = G.Camera;
    const x0 = Math.floor((cam.left() - 96) / PX) * PX, y0 = Math.floor((cam.top() - 96) / PX) * PX;
    const w = cam.w + 192, h = cam.h + 192;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = SS[0];
    ctx.fillRect(x0, y0, w, h);
    if (BG) {
      const bx = Math.round((ax - BG.cx) / PX) * PX, by = Math.round((ay - BG.cy) / PX) * PX;
      const sx = clamp(Math.floor((x0 - bx) / PX), 0, BG.GW), sy = clamp(Math.floor((y0 - by) / PX), 0, BG.GH);
      const ex = clamp(Math.ceil((x0 + w - bx) / PX), 0, BG.GW), ey = clamp(Math.ceil((y0 + h - by) / PX), 0, BG.GH);
      if (ex > sx && ey > sy) {
        ctx.drawImage(BG.base, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        if (o.vein > 0.01) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(o.vein * (0.8 + 0.2 * Math.sin(o.now * 2.1)), 0, 1);
          ctx.drawImage(BG.vein, sx, sy, ex - sx, ey - sy, bx + sx * PX, by + sy * PX, (ex - sx) * PX, (ey - sy) * PX);
        }
      }
    }
    ctx.restore();
  }

  /* ================= colunas quebradas (cobertura) ================= */
  const CW_ = 44, CH_ = 62;
  const colCache = {};
  function colBuild(variant) {
    if (colCache[variant]) return colCache[variant];
    const base = mk(CW_, CH_), glw = mk(CW_, CH_);
    const g = base.getContext('2d'), gg = glw.getContext('2d');
    const flip = variant % 2 ? -1 : 1, topY = [14, 22, 10, 18][variant & 3], cx = CW_ / 2;
    const put = (x, y, col, ctx) => { (ctx || g).fillStyle = col; (ctx || g).fillRect(x, y, 1, 1); };
    // sombra e monte de areia
    for (let x = 4; x < 40; x++) for (let y = 54; y < 61; y++) {
      const d = Math.abs(x - cx) / 19, h = 61 - 7 * (1 - d * d) * (0.8 + 0.4 * hash(x, 1, variant + 40));
      if (y > h) put(x, y, SD[clamp(Math.floor(1 + (61 - y) * 0.4 + hash(x, y, 41) * 1.4), 0, 4)]);
    }
    // plinto
    for (let y = 47; y < 56; y++) for (let x = 7; x < 37; x++) {
      const e = Math.min(x - 7, 36 - x), top = y < 49;
      let k = 4 + (x < cx ? 1 : 0) - (y > 52 ? 1 : 0) + (hash(x, y, 42) > 0.9 ? 1 : 0);
      if (top) k = 8; if (e === 0) k = 1;
      put(x, y, SS[clamp(k, 1, 9)]);
    }
    // toro
    for (let y = 43; y < 47; y++) for (let x = 10; x < 34; x++) {
      const k = y === 43 ? 8 : 5 + (x < cx ? 1 : 0) - (y === 46 ? 2 : 0);
      put(x, y, SS[clamp(k, 1, 9)]);
    }
    // fuste com caneluras e topo quebrado
    for (let x = 11; x < 33; x++) {
      const u = (x - 11) / 21, jag = Math.floor((vnoise(x * 0.5, variant * 3.3, 43) - 0.5) * 9 + (flip > 0 ? (u - 0.5) : (0.5 - u)) * 7);
      const yT = topY + jag;
      for (let y = yT; y < 43; y++) {
        const fl = (x % 4 === 0) ? -1 : (x % 4 === 1 ? 1 : 0);
        let k = Math.round(7 - u * 4 + fl * 0.8 + (hash(x, y, 44) - 0.5) * 1.3);
        if (y < yT + 2) k += 2;                                           // quina clara da quebra
        if (Math.abs(vnoise(x * 0.4 + variant, y * 0.17, 45) - 0.5) < 0.016) k = 1;
        if (y > 38) k -= 1;
        put(x, y, SS[clamp(k, 1, 10)]);
      }
      // face superior da quebra (irregular)
      for (let y = yT - 3; y < yT; y++) {
        const t = (y - (yT - 3)) / 3;
        if (hash(x, y, 46) < 0.85 - (1 - t) * 0.35) put(x, y, SS[clamp(Math.floor(7 + t * 2 + hash(x, y, 47) * 1.5), 5, 10)]);
      }
    }
    for (let y = topY - 4; y < 44; y++) { put(10, y, SS[1]); put(33, y, SS[1]); }
    // faixa entalhada com braille (os pontos acendem)
    for (let y = 29; y < 37; y++) for (let x = 11; x < 33; x++) {
      put(x, y, SS[y === 29 || y === 36 ? 1 : 3 + (x < cx ? 0 : -1)]);
    }
    const pts = [];
    for (let c = 0; c < 2; c++) for (let b = 0; b < 6; b++) {
      if (hash(variant * 5 + c * 3 + b, 7, 48) < 0.45) continue;
      const x0 = 15 + c * 9 + (b % 2) * 4, y0 = 30 + ((b / 2) | 0) * 2;
      pts.push([x0, y0]);
    }
    pts.forEach(([x, y]) => {
      put(x, y, SS[0]); put(x + 1, y, SS[0]); put(x, y + 1, SS[1]); put(x + 1, y + 1, SS[1]);
      [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].forEach(p => put(p[0], p[1], GL[4], gg));
    });
    // lascas no chão ao redor
    for (let i = 0; i < 6; i++) {
      const x = 5 + Math.floor(hash(i, variant, 49) * 34), y = 55 + Math.floor(hash(i, variant, 50) * 5);
      put(x, y, SS[7]); put(x + 1, y, SS[5]); put(x, y + 1, SS[2]);
    }
    colCache[variant] = { base, glw };
    return colCache[variant];
  }
  function drawColumn(ctx, cx, cy, ts, variant, now, lit, shake, o) {
    const C = colBuild(variant & 3);
    const sx = shake ? Math.round(Math.sin(now * 61 + variant) * shake) * PX : 0;
    const x0 = Math.round((cx - CW_ / 2 * PX) / PX) * PX + sx, y0 = Math.round((cy + ts * 0.85 - (CH_ - 1) * PX) / PX) * PX;
    if (!G.Camera.sees(cx, cy - ts, ts * 3)) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#080503';
    ctx.beginPath();
    ctx.ellipse(cx + sx, cy + ts * 0.95, ts * 1.15, ts * 0.32, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(C.base, x0, y0, CW_ * PX, CH_ * PX);
    if (lit > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(lit, 0, 1);
      ctx.drawImage(C.glw, x0, y0, CW_ * PX, CH_ * PX);
      glow(ctx, x0 + 22 * PX, y0 + 33 * PX, ts * 0.9, ts * 0.8, lit * 0.35, 'rgba(255,150,60,0.7)', 'rgba(220,90,20,0.2)');
    }
    ctx.restore();
    if (o && o.dust) for (const age of o.dust) if (age >= 0 && age < 1.6) drawPuff(ctx, cx + sx, cy + ts * 0.9, age / 1.5, 1.6, 31 + variant, (1 - age / 1.6) * 0.7);
  }

  /* ================= grade de cor ================= */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.18, w / 2, h * 0.52, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(14,8,3,${(o.dark * 0.2).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(10,5,2,${(o.dark * 0.48).toFixed(3)})`);
      g.addColorStop(1, `rgba(3,1,0,${Math.min(0.92, o.dark).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.dim > 0.01) {
      ctx.fillStyle = `rgba(10,6,3,${(o.dim * 0.7).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.warm > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(255,150,60,${(o.warm * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.haze > 0.01) {
      ctx.fillStyle = `rgba(214,170,104,${(o.haze * 0.1).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
      g.addColorStop(0, `rgba(255,190,100,${(o.flash * 0.4).toFixed(3)})`);
      g.addColorStop(1, `rgba(255,110,30,${(o.flash * 0.1).toFixed(3)})`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ================= grão de areia ================= */
  function drawGrain(ctx, plan, ax, ay, ts, t, M, now) {
    const G0 = plan.grain;
    if (t < M.GRAIN0 || t > M.ROLL1 + 0.6) return;
    let x, y, show = 1;
    const lx = ax + G0.land[0] * ts, ly = ay + G0.land[1] * ts;
    if (t < M.LAND) {
      const u = (t - M.GRAIN0) / (M.LAND - M.GRAIN0);
      const e = u * u;
      x = lerp(ax + G0.x0 * ts, lx, e); y = lerp(ay + G0.y0 * ts, ly, e);
      if (u < 0.55) show = 0.35 + 0.65 * u;
    } else {
      const u = clamp((t - M.LAND) / (M.ROLL1 - M.LAND), 0, 1);
      const e = 1 - Math.pow(1 - u, 1.9);
      const p0 = [G0.land[0], G0.land[1]], p3 = G0.end, c1 = G0.c1, c2 = G0.c2, m = 1 - e;
      const bx = m * m * m * p0[0] + 3 * m * m * e * c1[0] + 3 * m * e * e * c2[0] + e * e * e * p3[0];
      const by = m * m * m * p0[1] + 3 * m * m * e * c1[1] + 3 * m * e * e * c2[1] + e * e * e * p3[1];
      x = ax + bx * ts; y = ay + by * ts * 0.97;
      if (t < M.LAND + 0.22) y -= Math.sin((t - M.LAND) / 0.22 * Math.PI) * 5;
      if (u >= 1) show = 1 - smooth((t - M.ROLL1) / 0.5);
    }
    ctx.save();
    ctx.globalAlpha = 0.45 * show;
    ctx.fillStyle = '#050302';
    ctx.fillRect(sn(x), sn(y + PX * 2), PX * 2, PX);
    cell(ctx, x, y, SD[5], show, 2);
    if (t < M.LAND) {
      for (let i = 1; i < 5; i++) cell(ctx, x - i * 0.4, y - i * PX * 2.2, SD[4], show * (0.5 - i * 0.1), 1);
    } else cell(ctx, x - PX, y, SD[3], show * 0.7, 1);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 14, 12, 0.35 * show, 'rgba(255,210,130,0.9)', 'rgba(230,150,60,0.2)');
    ctx.restore();
  }

  /* ================= corpo montado em blocos ================= */
  function pieceOf(x, y) {
    if (y >= 25) { if (x <= (y >= 31 ? 8 : 9)) return (y >= 26 && x <= 3) ? 'frag' : 'fistL'; if (x >= 24) return 'fistR'; }
    if (y >= 31) return x <= 15 ? 'footL' : 'footR';
    if (y >= 20 && y <= 24) { if (x <= 8) return 'coilL'; if (x >= 24) return 'coilR'; }
    if (y <= 19) {
      if (x <= (y >= 18 ? 9 : 10)) return 'spikeL';
      if (x >= (y >= 18 ? 23 : 22)) return 'spikeR';
    }
    if (y <= 11) return 'crown';
    if (y <= 19) return 'face';
    return x <= 15 ? 'bellyL' : 'bellyR';
  }
  /** Corta o quadro 0 do Idle (de frente) em peças. Devolve null se o pixel não puder ser lido. */
  function makeBody(sh, meta) {
    try {
      const W = meta.w, H = meta.h;
      const c = mk(W, H), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(sh.img, 0, 0, W, H, 0, 0, W, H);
      const im = g.getImageData(0, 0, W, H), d = im.data;
      const own = new Int8Array(W * H).fill(-1);
      const bb = PIECE_IDS.map(() => [999, 999, -1, -1, 0, 0, 0]);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] < 30) continue;
        const id = PIECE_IDS.indexOf(pieceOf(x, y));
        own[y * W + x] = id;
        const b = bb[id];
        b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
        b[4] += x; b[5] += y; b[6]++;
      }
      DOTS.forEach(([x, y]) => {
        const i = (y * W + x) * 4;
        if (own[y * W + x] < 0) return;
        d[i] = 95; d[i + 1] = 113; d[i + 2] = 121; d[i + 3] = 255;
      });
      const B = { ax: meta.ax, ay: meta.ay, W, H, pieces: [], byId: {} };
      PIECE_IDS.forEach((id, n) => {
        const b = bb[n];
        if (b[6] < 1) { B.pieces.push(null); return; }
        const pw = b[2] - b[0] + 3, ph = b[3] - b[1] + 3;
        const cv = mk(pw, ph), cg = cv.getContext('2d'), pim = cg.createImageData(pw, ph);
        for (let y = b[1]; y <= b[3]; y++) for (let x = b[0]; x <= b[2]; x++) {
          if (own[y * W + x] !== n) continue;
          const si = (y * W + x) * 4, di = ((y - b[1] + 1) * pw + (x - b[0] + 1)) * 4;
          pim.data[di] = d[si]; pim.data[di + 1] = d[si + 1]; pim.data[di + 2] = d[si + 2]; pim.data[di + 3] = d[si + 3];
        }
        cg.putImageData(pim, 0, 0);
        const halo = mk(pw, ph), hg = halo.getContext('2d');
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(o => hg.drawImage(cv, o[0], o[1]));
        hg.globalCompositeOperation = 'source-in';
        hg.fillStyle = '#000';
        hg.fillRect(0, 0, pw, ph);
        const P = { id, i: n, x0: b[0] - 1, y0: b[1] - 1, w: pw, h: ph, cv, halo, cx: b[4] / b[6], cy: b[5] / b[6] };
        B.pieces.push(P);
        B.byId[id] = P;
      });
      return B;
    } catch (e) {
      if (G.Diag) G.Diag.err('regirock.body', e);
      return null;
    }
  }

  const Z_ORDER = ['spikeL', 'spikeR', 'coilL', 'coilR', 'fistL', 'fistR', 'frag', 'footL', 'footR', 'bellyL', 'bellyR', 'face', 'crown'];
  let tmpP = null;
  function tmpCv(w, h) {
    if (!tmpP || tmpP.width < w || tmpP.height < h) tmpP = mk(Math.max(w, 48), Math.max(h, 64));
    return tmpP;
  }

  /** Pose de cada peça em função do tempo. Unidades: píxeis do sprite (1 = k px de tela). */
  function pose(t, M, plan, B, P) {
    const n = PIECE_IDS.length, sm = smooth;
    if (!P.parts) {
      P.parts = [];
      for (let i = 0; i < n; i++) P.parts.push({ dx: 0, dy: 0, a: 0, sil: 0, under: 0, halo: 0, flash: 0, bright: 0 });
      P.dots = new Float32Array(7);
      P.fragOld = { dx: 0, dy: 0, a: 0 };
      P.fragNew = { dx: 0, dy: 0, a: 0, bright: 0 };
    }
    const wlRel = 4.5, ayS = B ? B.ay : 31.5;
    // tilt, roar, hop, crouch, step
    const tilt = sm((t - M.TILT0) / 0.5) * (1 - sm((t - M.TILT1) / 0.6)) * (t < M.STOMP ? 1 : 0);
    const L = sm((t - (M.ROAR - 0.2)) / 0.7) * (1 - sm((t - (M.ROAR_END - 0.9)) / 0.9));
    let hop = 0;
    if (t > M.STOMP - 0.35 && t < M.STOMP) hop = 7 * Math.sin((t - (M.STOMP - 0.35)) / 0.35 * Math.PI);
    const crouch = Math.round(1.2 * (bump(t, M.STOMP - 0.55, 0.16) + bump(t, M.STOMP + 0.08, 0.1) + 0.8 * bump(t, M.STEP + 0.5, 0.12)));
    const stepK = sm((t - M.STEP) / 0.55);
    const stepLift = bump(t, M.STEP + 0.12, 0.13);
    P.z = hop + 1.6 * L; P.shake = L > 0.2 ? L : 0;
    P.stepY = 12 * stepK;
    P.crouch = crouch;
    for (let i = 0; i < n; i++) {
      const id = PIECE_IDS[i], pr = P.parts[i], pc = B ? B.byId[id] : null, S = plan.asm[id];
      pr.sil = 0; pr.under = 0; pr.halo = 0; pr.flash = 0; pr.bright = 0;
      if (!pc) { pr.a = 0; continue; }
      if (t < S.t0) { pr.a = 0; continue; }
      pr.a = 1;
      const hx = S.h[0], hy = S.h[1];
      let dx = 0, dy = 0;
      if (t < S.th) {
        const u = (t - S.t0) / (S.th - S.t0), e = 1 - Math.pow(1 - u, 3);
        const dy0 = ayS + wlRel + 1.5 - pc.y0;
        dx = lerp(hx * 0.35, hx, e); dy = lerp(dy0, hy, e);
        pr.sil = 0.85 * (1 - sm(u * 1.15)); pr.under = 0.75 * (1 - sm(u * 1.05));
      } else if (t < S.s0) {
        dx = hx + Math.sin((t - S.th) * 2.6 + S.ph) * 0.7;
        dy = hy + Math.sin((t - S.th) * 3.1 + S.ph * 1.7) * 1.1;
      } else if (t < S.s1) {
        const u = (t - S.s0) / (S.s1 - S.s0), e = u * u;
        dx = hx * (1 - e); dy = hy * (1 - e);
      } else {
        pr.flash = 0.9 * Math.exp(-(t - S.s1) / 0.22) * (t - S.s1 < 0.6 ? 1 : 0);
      }
      pr.halo = Math.min(1, Math.hypot(dx, dy) / 2.5);
      // depois de montado: cabeça, pisão, rugido, passo
      if (t >= S.s1 - 0.01) {
        if (id === 'face') { dx -= tilt * 1; }
        if (id === 'crown') { dx -= tilt * 2; dy += tilt * 0.6 - L * 1.5; }
        if (id === 'face') dy -= L * 1.0;
        if (id === 'fistL') { dx -= 3 * L; dy -= 9 * L; }
        if (id === 'fistR') { dx += 3 * L; dy -= 9 * L; }
        if (id === 'coilL') { dx -= 2 * L; dy -= 6 * L; }
        if (id === 'coilR') { dx += 2 * L; dy -= 6 * L; }
        if (id === 'spikeL') { dx -= 3 * L; dy -= 5 * L; }
        if (id === 'spikeR') { dx += 3 * L; dy -= 5 * L; }
        if (id === 'frag') { dx -= 3 * L; dy -= 9 * L; }
        if (id === 'footL') { dx -= L; dy -= stepLift * 3; }
        if (id === 'footR') { dx += L; }
        const isFoot = id === 'footL' || id === 'footR';
        dy += crouch * (isFoot ? 0 : 1);
        // no salto os braços ficam um pouco para trás (peso)
        if (id === 'fistL' || id === 'fistR' || id === 'coilL' || id === 'coilR' || id === 'frag') dy += (crouch ? 0.8 : 0) + 0.25 * hop;
      }
      pr.dx = dx; pr.dy = dy;
    }
    // fragmento do braço: solta, cai; uma pedra do chão desliza e ocupa o lugar antes de ele tocar o piso
    const fi = PIECE_IDS.indexOf('frag'), fp = B ? B.byId.frag : null;
    P.fragOld.a = 0; P.fragNew.a = 0;
    if (fp) {
      const fr = P.parts[fi];
      const restX = -22 - (fp.cx - 15.5), restY = 33 - fp.cy;
      if (t >= M.LAST + 0.8) {
        // pedra solta ao lado do corpo
        const sl = clamp((t - (M.FRAG + 0.25)) / (M.FIT - M.FRAG - 0.25), 0, 1), e = sl * sl * (3 - 2 * sl);
        if (t < M.FIT) {
          P.fragNew.a = smooth((t - M.LAST - 0.8) / 0.4);
          P.fragNew.dx = lerp(restX, 0, e); P.fragNew.dy = lerp(restY, 0, e) - 5 * Math.sin(sl * Math.PI);
          P.fragNew.bright = 0.18;
        }
      }
      if (t >= M.FRAG && t < M.FIT) {
        fr.a = 0;
        const u = Math.max(0, t - (M.FRAG + 0.2)), g = 22, drop = 33 - fp.cy;
        const dyF = Math.min(0.5 * g * u * u, drop);
        const hit = M.FRAG + 0.2 + Math.sqrt(2 * drop / g);
        P.fragOld.a = 1; P.fragOld.dx = -Math.min(u, 0.9) * 1.3 + (hash(Math.floor(t * 20), 1, 2) - 0.5) * (t < M.FRAG + 0.2 ? 0.8 : 0);
        P.fragOld.dy = dyF; P.fragOld.hit = hit;
      } else if (t >= M.FIT) {
        const old = t - (M.FRAG + 0.2 + Math.sqrt(2 * (33 - fp.cy) / 22));
        if (old > 0 && old < 0.7) { P.fragOld.a = 1 - smooth(old / 0.5); P.fragOld.dx = -1.2; P.fragOld.dy = 33 - fp.cy; }
        fr.flash = Math.max(fr.flash, 0.8 * Math.exp(-(t - M.FIT) / 0.25));
        fr.bright = 0.14 * (1 - sm((t - M.FIT) / 1.6));
      }
    }
    // pontos do rosto: piscam da esquerda para a direita, depois todos juntos
    for (let i = 0; i < 7; i++) {
      const sq = DOT_ORDER.indexOf(i);
      let a = 0;
      if (t >= M.DOTS_ALL) a = sm((t - M.DOTS_ALL) / 0.12);
      else if (t >= M.DOTS0) {
        const t0 = M.DOTS0 + sq * 0.28;
        a = sm((t - t0) / 0.06) * (1 - sm((t - t0 - 0.2) / 0.08));
      }
      P.dots[i] = a;
    }
    P.flare = bump(t, M.DOTS_ALL + 0.1, 0.35) + 0.5 * bump(t, M.ROAR + 0.4, 0.5) + 0.35 * bump(t, M.STOMP, 0.15);
    P.lift = L;
    return P;
  }

  /** Desenha as peças. x,y = pés (mundo); k = px por píxel de sprite; o: {wl, a, shadowK}. */
  function drawBody(ctx, B, P, x, y, k, o) {
    const baseX = Math.round(x - B.ax * k), baseY = Math.round(y - B.ay * k);
    const snap = v => Math.round(v / PX) * PX;
    const jx = P.shake ? Math.round((hash(Math.floor(performance.now() / 22), 9, 1) - 0.5) * 2.4 * P.shake) : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (o.wl != null) {
      ctx.beginPath();
      ctx.rect(x - 600, y - 1400, 1200, o.wl - (y - 1400));
      ctx.clip();
    }
    const place = (pc, pr) => ({ wx: baseX + pc.x0 * k + snap((pr.dx + jx) * k), wy: baseY + pc.y0 * k + snap((pr.dy - P.z) * k) });
    const drawPc = (pc, pr, alpha) => {
      const pos = place(pc, pr);
      if (pr.halo > 0.02) {
        ctx.globalAlpha = alpha * pr.halo;
        ctx.drawImage(pc.halo, pos.wx, pos.wy, pc.w * k, pc.h * k);
      }
      ctx.globalAlpha = alpha;
      if (pr.sil > 0.02 || pr.under > 0.02 || pr.flash > 0.02 || pr.bright > 0.02) {
        const T = tmpCv(pc.w, pc.h), tg = T.getContext('2d');
        tg.clearRect(0, 0, T.width, T.height);
        tg.imageSmoothingEnabled = false;
        tg.drawImage(pc.cv, 0, 0);
        tg.globalCompositeOperation = 'source-atop';
        if (pr.under > 0.02) {
          const gr = tg.createLinearGradient(0, pc.h, 0, 0);
          gr.addColorStop(0, `rgba(255,140,50,${(0.6 * pr.under).toFixed(3)})`);
          gr.addColorStop(1, 'rgba(200,80,20,0)');
          tg.fillStyle = gr; tg.fillRect(0, 0, pc.w, pc.h);
        }
        if (pr.sil > 0.02) { tg.globalAlpha = clamp(pr.sil, 0, 1); tg.fillStyle = 'rgb(38,26,20)'; tg.fillRect(0, 0, pc.w, pc.h); tg.globalAlpha = 1; }
        const wv = Math.max(pr.flash, pr.bright);
        if (wv > 0.02) { tg.fillStyle = `rgba(255,224,170,${clamp(wv, 0, 1).toFixed(3)})`; tg.fillRect(0, 0, pc.w, pc.h); }
        tg.globalCompositeOperation = 'source-over';
        ctx.drawImage(T, 0, 0, pc.w, pc.h, pos.wx, pos.wy, pc.w * k, pc.h * k);
      } else ctx.drawImage(pc.cv, pos.wx, pos.wy, pc.w * k, pc.h * k);
    };
    const a0 = o.a == null ? 1 : o.a;
    for (const id of Z_ORDER) {
      const pc = B.byId[id];
      if (!pc) continue;
      const pr = P.parts[pc.i];
      if (pr.a > 0.01) drawPc(pc, pr, a0 * pr.a);
    }
    // fragmento antigo (cai) e pedra nova (desliza)
    const fp = B.byId.frag;
    if (fp) {
      if (P.fragOld.a > 0.01) drawPc(fp, { dx: P.fragOld.dx, dy: P.fragOld.dy, halo: 1, sil: 0.25, under: 0, flash: 0, bright: 0 }, a0 * P.fragOld.a);
      if (P.fragNew.a > 0.01) drawPc(fp, { dx: P.fragNew.dx, dy: P.fragNew.dy, halo: 0.7, sil: 0, under: 0, flash: 0, bright: P.fragNew.bright }, a0 * P.fragNew.a);
    }
    ctx.restore();
    // pontos luminosos do rosto
    const face = B.byId.face;
    if (face && !(o.wl != null && P.parts[face.i].a < 0.5)) {
      const pr = P.parts[face.i];
      if (pr.a > 0.5) {
        const fx = baseX + snap((pr.dx + jx) * k), fy = baseY + snap((pr.dy - P.z) * k);
        ctx.save();
        for (let i = 0; i < 7; i++) {
          const a = P.dots[i];
          if (a < 0.02) continue;
          const dx = fx + DOTS[i][0] * k, dy = fy + DOTS[i][1] * k;
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, dx + k / 2, dy + k / 2, k * 4.2, k * 4.2, a * (0.5 + 0.3 * P.flare), 'rgba(255,170,90,0.9)', 'rgba(230,90,30,0.2)');
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = clamp(a, 0, 1);
          ctx.fillStyle = a > 0.8 && P.flare > 0.2 ? '#ffe0b0' : '#ff875f';
          ctx.fillRect(dx, dy, k, k);
        }
        ctx.restore();
      }
    }
  }
  function drawBodyShadow(ctx, x, y, r, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = '#050302';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r, r * 0.32, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  return {
    PX, NSEC, R_HOLE, SLAB_D, DOTS, PIECE_IDS, SHAFTS, COLLAPSE, GL, SS, SD, ALCOVES,
    makePlan, newLight, lightState, floorSteps, floorOf, bgSteps, bgReady, layout,
    drawBackdrop, drawFloorBase, drawInscriptions, drawHole, drawStones, drawGrain, drawShafts, drawSeamDust, drawFalling,
    drawPuff, drawShock, drawColumn, drawGrade, makeBody, pose, drawBody, drawBodyShadow,
    glow, hash, smooth, lerp, clamp, bump
  };
})();
