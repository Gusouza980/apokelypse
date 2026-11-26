/* ============ regigigas-fx2.js — efeitos dinâmicos da entrada do Regigigas ============
 * Glifos acesos e peças que voam, feixes dos arcos, cordas de luz (trançadas, descendo ao piso, amarradas aos braços),
 * cordas finas até os fragmentos, partículas quadradas puxadas ao centro, anéis de luz no chão, a marca combinada e o
 * CORPO: o sprite do Regigigas é lido pixel a pixel e montado em partes (silhueta que sobe por estágios, placas de rocha,
 * facetas de gelo e faixas de aço sobre ela, os três padrões luminosos nos pontos do próprio sprite, olhos).
 * Tudo é função pura dos parâmetros recebidos (rift-boss.js os tira de intro.t), então debugSeek funciona.
 */
G.RegigigasFX2 = (() => {
  const FX = G.RegigigasFX;
  const { PX, TAU, Batch, clamp, lerp, hash, mk, COL } = FX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const sn = v => Math.round(v / PX) * PX;

  /** Brilho radial aditivo. */
  function glow(ctx, x, y, r, rgb, a) {
    if (a <= 0.01 || r < 1) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`);
    g.addColorStop(0.4, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(clamp(a, 0, 1) * 0.35).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  /** Linha de células entre dois pontos (px do mundo). */
  function lineCells(b, col, a, x0, y0, x1, y1, w) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / PX));
    for (let i = 0; i <= n; i++) b.add(col, a, x0 + (x1 - x0) * i / n - (w || 1) * PX / 2, y0 + (y1 - y0) * i / n - (w || 1) * PX / 2, w || 1, w || 1);
  }

  /* ---------------- glifos ---------------- */
  /** Quadro do glifo aceso (contorno + anel do pad). o: { a (quadro), ring (anel do pad), pulse (0..1 clarão) }. */
  function drawGlyphFrame(ctx, cx, cy, kind, ts, o) {
    const c = COL[kind], a = clamp(o.a || 0, 0, 1), pulse = o.pulse || 0, rr = o.ring || 0;
    if (a <= 0.01 && pulse <= 0.01 && rr <= 0.01) return;
    const pts = FX.frameOf(kind, 1).map(p => [cx + p[0] * ts, cy + p[1] * ts]);
    const b = new Batch(), h = new Batch();
    if (a > 0.01) for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      lineCells(h, c.deep, a * 0.55, p[0], p[1], q[0], q[1], 3);
      lineCells(b, c.main, a, p[0], p[1], q[0], q[1], 1);
    }
    if (rr > 0.01) {
      const R = FX.PAD_RAD * ts, n = Math.round(TAU * R / PX);
      for (let i = 0; i < n; i++) { const t = i / n * TAU; b.add(c.hi, rr * 0.9, cx + Math.cos(t) * (R - 4 * PX), cy + Math.sin(t) * (R - 4 * PX), 1, 1); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    h.flush(ctx); b.flush(ctx);
    ctx.restore();
    glow(ctx, cx, cy, FX.PAD_RAD * ts * 1.5, c.rgb, 0.22 * (a + pulse * 1.6));
  }
  /** Peças já encaixadas. slots: [{i,a,glow}] */
  function drawPlaced(ctx, cx, cy, kind, ts, list) {
    const S = FX.SLOTS[kind];
    for (const q of list) {
      const s = S[q.i];
      FX.drawPiece(ctx, kind, s[2], cx + s[0] * ts, cy + s[1] * ts, q.a == null ? 1 : q.a, q.glow || 0, 1);
    }
  }
  /** Marca combinada gravada no centro: três quadros sobrepostos, um por elemento. */
  function drawMark(ctx, ax, ay, ts, a, now) {
    if (a <= 0.01) return;
    const b = new Batch(), rot = now * 0.05;
    for (let k = 0; k < 3; k++) {
      const c = COL[k], pts = FX.frameOf(k, 0.78).map(p => { const cs = Math.cos(rot * (k ? -1 : 1)), sn2 = Math.sin(rot * (k ? -1 : 1)); return [ax + (p[0] * cs - p[1] * sn2) * ts, ay + (p[0] * sn2 + p[1] * cs) * ts]; });
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; lineCells(b, c.main, a * 0.9, p[0], p[1], q[0], q[1], 1); }
    }
    const R = 1.12 * ts, n = Math.round(TAU * R / PX);
    for (let i = 0; i < n; i++) { const t = i / n * TAU; b.add(COL[2].hi, a * 0.7, ax + Math.cos(t) * R, ay + Math.sin(t) * R, 1, 1); }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
    glow(ctx, ax, ay, 1.6 * ts, [220, 210, 255], 0.16 * a);
  }
  /** Anel de células (onda no chão). */
  function drawRingCells(ctx, cx, cy, r, w, a, col, col2) {
    if (a <= 0.01 || r < 2) return;
    const n = Math.max(8, Math.round(TAU * r / PX)), b = new Batch(), b2 = new Batch();
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU, x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r;
      b.add(col, a * 0.6, x - w / 2, y - w / 2, w / PX, w / PX);
      b2.add(col2 || col, a, x - PX / 2, y - PX / 2, 1, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx); b2.flush(ctx);
    ctx.restore();
  }

  /* ---------------- feixes, cordas ---------------- */
  /** Feixe curto dos arcos ao piso. */
  function drawBeam(ctx, x0, y0, x1, y1, o) {
    const a = clamp(o.a, 0, 1);
    if (a <= 0.01) return;
    const c = COL[o.kind], b = new Batch(), h = new Batch(), g = clamp(o.grow == null ? 1 : o.grow, 0, 1);
    const xe = lerp(x0, x1, g), ye = lerp(y0, y1, g), len = Math.hypot(xe - x0, ye - y0), n = Math.max(2, Math.ceil(len / PX));
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = lerp(x0, xe, u), y = lerp(y0, ye, u), fl = 0.65 + 0.35 * Math.sin(o.now * 18 - u * 14);
      h.add(c.deep, a * 0.4 * fl, x - 3 * PX, y - 3 * PX, 6, 6);
      b.add(c.main, a * fl, x - 1.5 * PX, y - 1.5 * PX, 3, 3);
      if (i % 2 === 0) b.add(c.hi, a, x - PX / 2, y - PX / 2, 1, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    h.flush(ctx); b.flush(ctx);
    ctx.restore();
    if (g > 0.95) { glow(ctx, x1, y1, 2.2 * 32, c.rgb, 0.45 * a); }
  }
  /** Reamostra uma polilinha em passos de step px. */
  function resample(pts, step) {
    const out = [pts[0]];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      let d = step - acc;
      while (d <= l) { const u = d / l; out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); d += step; }
      acc = l - (d - step);
    }
    return out;
  }
  /** Corda de luz (pts em px do mundo). o: { kind, a, w (células), now, tw, head (0..1 ponto brilhante) }. */
  function drawStrand(ctx, pts, o) {
    if (!pts || pts.length < 2 || o.a <= 0.01) return;
    const c = COL[o.kind], P = resample(pts, PX), w = o.w || 3, b1 = new Batch(), b2 = new Batch(), b3 = new Batch(), hh = new Batch();
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const p = P[i], q = P[Math.min(n - 1, i + 1)], r = P[Math.max(0, i - 1)];
      let tx = q[0] - r[0], ty = q[1] - r[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const nx = -ty, ny = tx, tw = ((Math.floor(i / 3) + (o.tw || 0)) & 1);
      const x = p[0], y = p[1];
      hh.add(c.deep, o.a * 0.34, x - (w + 5) * PX / 2, y - (w + 5) * PX / 2, w + 5, w + 5);
      b1.add(tw ? c.main : c.deep, o.a, x - w * PX / 2, y - w * PX / 2, w, w);
      b2.add(c.hi, o.a * (tw ? 0.9 : 0.35), x + nx * PX - PX / 2, y + ny * PX - PX / 2, 1, 1);
      if (o.head != null) { const d = Math.abs(i / n - o.head); if (d < 0.025) b3.add('#ffffff', o.a, x - w * PX / 2, y - w * PX / 2, w, w); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    hh.flush(ctx);
    ctx.globalCompositeOperation = 'source-over';
    b1.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    b2.flush(ctx); b3.flush(ctx);
    ctx.restore();
  }
  /** Curva quadrática amostrada. */
  function quad(p0, pc, p1, n, u0, u1) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const u = lerp(u0 == null ? 0 : u0, u1 == null ? 1 : u1, i / n), v = 1 - u;
      out.push([v * v * p0[0] + 2 * v * u * pc[0] + u * u * p1[0], v * v * p0[1] + 2 * v * u * pc[1] + u * u * p1[1]]);
    }
    return out;
  }
  /** Corda entre dois pontos com folga (sag, em px). */
  function cordPts(A, B, sag, n) {
    return quad(A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + sag], B, n || 28);
  }
  /** Fio fino (sem torção), uma célula. */
  function drawThread(ctx, A, B, sag, a, now, seed) {
    if (a <= 0.01) return;
    const P = resample(cordPts(A, B, sag, 36), PX), b = new Batch();
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const sh = 0.5 + 0.5 * Math.sin(now * 1.6 + i * 0.05 + seed * 3);
      if (i % 3 !== 0) b.add('#8ea6d0', a * (0.18 + 0.28 * sh), P[i][0] - PX / 2, P[i][1] - PX / 2, 1, 1);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
  }
  /** Espiral que desce ao centro (as três cordas). Devolve os pontos entre tail e head (0..1). */
  function spiralPts(cx, cy, R0, th0, dir, turns, head, tail, ts) {
    const pts = [], n = 160;
    for (let i = 0; i <= n; i++) {
      const s = lerp(tail, head, i / n), r = R0 * Math.pow(1 - s, 0.82) * ts, th = th0 + dir * TAU * turns * s;
      pts.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r * 0.97]);
    }
    return pts;
  }

  /* ---------------- partículas ---------------- */
  const GP = [];
  function gatherList() {
    if (GP.length) return GP;
    for (let k = 0; k < 3; k++) {
      const pad = FX.PADS[k], S = FX.SLOTS[k];
      for (let q = 0; q < S.length; q++) for (let j = 0; j < 14; j++) {
        const h = hash(q, j, 1300 + k);
        GP.push({ k, x: pad.x + S[q][0] + (hash(q, j, 1301) - 0.5) * 0.4, y: pad.y + S[q][1] + (hash(q, j, 1302) - 0.5) * 0.4, d: h * 1.3 + q * 0.02, sp: 1.8 + hash(q, j, 1303) * 1.4, sz: 2 + (hash(q, j, 1304) > 0.6 ? 1 : 0), sw: (hash(q, j, 1305) - 0.5) * 2 });
      }
      const fr = FX.frameOf(k, 1);
      for (let i = 0; i < fr.length; i++) for (let j = 0; j < 8; j++) {
        const p = fr[i], q = fr[(i + 1) % fr.length], u = j / 8;
        GP.push({ k, x: pad.x + lerp(p[0], q[0], u), y: pad.y + lerp(p[1], q[1], u), d: hash(i, j, 1310 + k) * 1.3, sp: 1.8 + hash(i, j, 1311) * 1.4, sz: 1, sw: (hash(i, j, 1312) - 0.5) * 2 });
      }
    }
    return GP;
  }
  /** Os glifos se desfazem em quadradinhos que a "limalha" puxa para o alvo. e = segundos desde o início. tgt = [x,y] em tiles. */
  function drawGather(ctx, ax, ay, ts, e, tgt, a) {
    if (e < 0 || a <= 0.01) return;
    const L = gatherList(), bs = [new Batch(), new Batch(), new Batch()], hb = new Batch();
    for (const p of L) {
      const u = clamp((e - p.d) / p.sp, 0, 1);
      if (u <= 0) continue;
      const k = Math.pow(u, 2.1), sx = ax + p.x * ts, sy = ay + p.y * ts, tx = ax + tgt[0] * ts + (p.sw * 14), ty = ay + tgt[1] * ts + p.sw * 10;
      const ang = (1 - k) * 2.2 * (p.sw > 0 ? 1 : -1) * (u < 1 ? 1 : 0);
      const dx = sx - tx, dy = sy - ty, ca = Math.cos(ang), sa = Math.sin(ang);
      const x = tx + (dx * ca - dy * sa) * (1 - k), y = ty + (dx * sa + dy * ca) * (1 - k);
      const al = (u < 0.06 ? u / 0.06 : 1) * (u > 0.93 ? (1 - u) / 0.07 : 1) * a;
      bs[p.k].add(COL[p.k].main, al, x, y, p.sz + 1, p.sz + 1);
      if (u > 0.5) hb.add(COL[p.k].hi, al * 0.6, x, y, 1, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bs.forEach(b => b.flush(ctx)); hb.flush(ctx);
    ctx.restore();
  }
  /** Faíscas radiais pequenas. */
  function drawSparks(ctx, cx, cy, o) {
    const age = o.age;
    if (age < 0 || age > o.life) return;
    const b = new Batch(), f = 1 - age / o.life;
    for (let i = 0; i < o.n; i++) {
      const th = hash(i, o.seed, 1401) * TAU, v = (0.35 + hash(i, o.seed, 1402) * 0.65) * o.v;
      const x = cx + Math.cos(th) * v * age, y = cy + Math.sin(th) * v * age * (o.flat || 1) + 0.5 * (o.g || 0) * age * age;
      b.add(hash(i, o.seed, 1403) > 0.5 ? (o.col || '#ffffff') : (o.col2 || '#ffcf80'), f, x, y, 1, 1);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
  }
  /** Motes de poeira parada no vazio. */
  function drawMotes(ctx, ax, ay, ts, o) {
    const b = new Batch(), n = Math.round(46 * (o.dens == null ? 1 : o.dens));
    for (let i = 0; i < n; i++) {
      const hx = hash(i, 1, 1501), hy = hash(i, 2, 1501), sp = 0.4 + hash(i, 3, 1501), ph = o.now * 0.06 * sp;
      const x = ax + (hx * 2 - 1) * 24 * ts + Math.sin(o.now * 0.2 + i) * 8, y = ay + (((hy + ph) % 1) * 2 - 1) * 14 * ts;
      b.add(i % 3 ? '#7c88d8' : '#c8d0ff', o.a * (0.25 + 0.5 * hash(i, 4, 1501)), x, y, 1, 1);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
  }
  function drawShadow(ctx, x, y, rx, a) {
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#04040c';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.34, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (o.cold > 0.01) { ctx.globalAlpha = o.cold; ctx.fillStyle = '#0a0a24'; ctx.fillRect(0, 0, w, h); }
    if (o.vign > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      g.addColorStop(0, 'rgba(2,2,10,0)'); g.addColorStop(1, `rgba(2,2,10,${o.vign.toFixed(3)})`);
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(o.flash, 0, 1); ctx.fillStyle = o.flashCol || '#6a7090'; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  }

  /* ---------------- corpo ---------------- */
  const BF = new Map();
  /** Lê o quadro do sprite e deriva: silhueta, plaquetas de cada elemento, padrões luminosos e a posição dos olhos. */
  function bodyFrame(an, name, frame) {
    const key = name + '|' + frame + '|' + (an.shiny ? 1 : 0);
    if (BF.has(key)) return BF.get(key);
    let out = null;
    try {
      const m = G.Sprites.animMeta(an.dex, name, an.shiny, an.form), sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
      if (m && sh && G.Sprites.sheetOk(sh)) {
        const W = m.w, H = m.h, raw = mk(W, H), rg = raw.getContext('2d');
        rg.drawImage(sh.img, frame * m.w, 0, m.w, m.h, 0, 0, W, H);
        const d = rg.getImageData(0, 0, W, H).data;
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 120) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const bw = Math.max(1, x1 - x0 + 1), bh = Math.max(1, y1 - y0 + 1);
        const mkc = () => { const c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H); return { c, g, im, d: im.data }; };
        const sil = mkc(), rim = mkc(), zr = mkc(), zi = mkc(), zs = mkc(), pr = mkc(), pb = mkc(), ps = mkc();
        const set = (L, i, r, g, b, a) => { L.d[i] = r; L.d[i + 1] = g; L.d[i + 2] = b; L.d[i + 3] = a; };
        const hex = FX.hexRGB;
        const OC = ['#2a1a0c', '#4d3014', '#7a4c1c', '#a8702c', '#d09a48', '#f0c070'].map(hex);
        const IC = ['#10244a', '#183a6e', '#2a6aa8', '#58a4d8', '#a6dcf2', '#e6f8ff'].map(hex);
        const ST = ['#262b36', '#3d4552', '#5d6878', '#8793a7', '#b8c3d6', '#e6edf8'].map(hex);
        const ramp6 = (P, l) => P[clamp(Math.round(l * 5), 0, 5)];
        let hy0 = 1e9, hy1 = -1, hx0 = 1e9, hx1 = -1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4, a = d[i + 3];
          if (a < 120) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2], lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
          const u = (x - x0) / bw, v = (y - y0) / bh;
          // borda = vizinho transparente acima/à esquerda
          const edge = (x === 0 || d[i - 4 + 3] < 120) || (y === 0 || d[i - W * 4 + 3] < 120);
          if (edge) { set(sil, i, 96, 112, 186, 255); set(rim, i, 150, 170, 255, 255); } else set(sil, i, 38 + 20 * (1 - v), 42 + 20 * (1 - v), 92 + 30 * (1 - v), 255);
          const wrist = u < 0.17 || u > 0.83, waist = v > 0.52 && v < 0.64, knee = v > 0.72 && v < 0.86;
          const steel = (wrist && v > 0.22) || waist || knee;
          const ice = !steel && u >= 0.27 && u <= 0.73 && v > 0.16 && v < 0.58;
          const rock = !steel && !ice && (u < 0.3 || u > 0.7) && v < 0.8;
          const l2 = clamp(0.25 + lum * 0.85, 0, 1);
          if (steel) { const c = ramp6(ST, l2); set(zs, i, c[0], c[1], c[2], 255); }
          else if (ice) { const c = ramp6(IC, l2); set(zi, i, c[0], c[1], c[2], 255); }
          else if (rock) { const c = ramp6(OC, l2); set(zr, i, c[0], c[1], c[2], 255); }
          // padrões: vermelho = Regirock, azul = Regice, listras cinza escuras = Registeel
          if (r > 175 && g < 125 && b < 125) set(pr, i, 255, 176, 64, 255);
          else if (b > 195 && r < 150 && g > 130) set(pb, i, 120, 220, 255, 255);
          else if (Math.abs(r - g) < 22 && Math.abs(g - b) < 28 && lum > 0.18 && lum < 0.56) set(ps, i, 235, 244, 255, 255);
          // coroa amarela (cabeça): serve para achar onde ficam os olhos
          if (r > 200 && g > 150 && b < 100 && v < 0.5 && Math.abs(u - 0.5) < 0.22) { hy0 = Math.min(hy0, y); hy1 = Math.max(hy1, y); hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x); }
        }
        [sil, rim, zr, zi, zs, pr, pb, ps].forEach(L => L.g.putImageData(L.im, 0, 0));
        const head = hy1 >= 0 ? { cx: (hx0 + hx1) / 2, y0: hy0, y1: hy1, w: hx1 - hx0 + 1 } : { cx: x0 + bw / 2, y0: y0 + bh * 0.1, y1: y0 + bh * 0.4, w: bw * 0.25 };
        out = { W, H, m, raw, sil: sil.c, rim: rim.c, zr: zr.c, zi: zi.c, zs: zs.c, pr: pr.c, pb: pb.c, ps: ps.c, x0, y0, x1, y1, bw, bh, head };
      }
    } catch (e) { out = null; }
    if (out) BF.set(key, out);
    return out;
  }
  let BT = null;
  /** Desenha o corpo (feet anchor em x,y). o: { an, name, frame, scale, reveal, sil, zr, zi, zs, pr, pb, ps, real, eye:{a,rgb,mix}, flash }. */
  function drawBody(ctx, x, y, o) {
    const F = bodyFrame(o.an, o.name, o.frame);
    if (!F) return false;
    const k = PX * o.scale, dx = Math.round(x - F.m.ax * k), dy = Math.round(y - F.m.ay * k);
    if (!BT || BT.width !== F.W || BT.height !== F.H) BT = mk(F.W, F.H);
    const g = BT.getContext('2d');
    g.clearRect(0, 0, F.W, F.H);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    if ((o.sil == null ? 1 : o.sil) > 0.01) {
      g.globalAlpha = o.sil == null ? 1 : o.sil;
      g.drawImage(F.sil, 0, 0);
      g.globalAlpha = 1;
      if (o.zr > 0.01) { g.globalAlpha = o.zr; g.drawImage(F.zr, 0, 0); }
      if (o.zi > 0.01) { g.globalAlpha = o.zi; g.drawImage(F.zi, 0, 0); }
      if (o.zs > 0.01) { g.globalAlpha = o.zs; g.drawImage(F.zs, 0, 0); }
      g.globalAlpha = 1;
    }
    if (o.real > 0.01) { g.globalAlpha = o.real; g.drawImage(F.raw, 0, 0); g.globalAlpha = 1; }
    g.globalCompositeOperation = 'lighter';
    if ((o.sil == null ? 1 : o.sil) > 0.01) { g.globalAlpha = 0.85 * (o.sil == null ? 1 : o.sil); g.drawImage(F.rim, 0, 0); g.globalAlpha = 1; }
    if (o.pr > 0.01) { g.globalAlpha = clamp(o.pr, 0, 1); g.drawImage(F.pr, 0, 0); }
    if (o.pb > 0.01) { g.globalAlpha = clamp(o.pb, 0, 1); g.drawImage(F.pb, 0, 0); }
    if (o.ps > 0.01) { g.globalAlpha = clamp(o.ps, 0, 1); g.drawImage(F.ps, 0, 0); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (o.aura > 0.01) glow(ctx, dx + (F.x0 + F.bw / 2) * k, dy + (F.y0 + F.bh * 0.5) * k, F.bh * k * 1.25, [96, 110, 220], o.aura * (o.reveal == null ? 1 : Math.min(1, o.reveal * 2)));
    // revelação por estágios: recorte de baixo para cima
    const rv = o.reveal == null ? 1 : o.reveal;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    let topPx = F.y0 - 2;
    if (rv < 0.999) {
      topPx = F.y1 + 1 - rv * (F.y1 - F.y0 + 3);
      ctx.beginPath();
      ctx.rect(dx - 4 * k, dy + topPx * k, (F.W + 8) * k, (F.H - topPx + 2) * k);
      ctx.clip();
    }
    ctx.drawImage(BT, dx, dy, F.W * k, F.H * k);
    if (o.flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.flash, 0, 1) * 0.5;
      ctx.drawImage(F.sil, dx, dy, F.W * k, F.H * k);
    }
    ctx.restore();
    // linha de luz na borda da revelação
    if (rv < 0.999 && rv > 0.001 && o.edge !== false) {
      const ey = dy + topPx * k, ex0 = dx + F.x0 * k, ex1 = dx + (F.x1 + 1) * k, b = new Batch();
      const w = Math.round((ex1 - ex0) / PX);
      for (let i = 0; i < w; i++) { const aa = 0.5 + 0.5 * Math.sin(i * 0.7 + (o.now || 0) * 9); b.add('#c8d2ff', 0.55 * aa, ex0 + i * PX, ey - PX, 1, 1); b.add('#6a78d8', 0.35, ex0 + i * PX, ey - 2 * PX, 1, 2); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
    }
    // olhos: os dois pontos cinza do rosto (a 4,5 px abaixo do topo da coroa) acendem
    if (o.eye && o.eye.a > 0.01) {
      const H = F.head, ey = dy + (H.y0 + 4.5) * k, ex = dx + (H.cx + 0.0) * k, sep = 2.0 * k, c = o.eye.rgb, al = clamp(o.eye.a, 0, 1);
      ctx.save();
      ctx.fillStyle = `rgba(30,18,40,${(0.75 * al).toFixed(3)})`;
      for (const sd of [-1, 1]) ctx.fillRect(Math.round(ex + sd * sep - 1.5 * k), Math.round(ey - 1.5 * k), Math.round(3 * k), Math.round(3 * k));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${al})`;
      for (const sd of [-1, 1]) ctx.fillRect(Math.round(ex + sd * sep - 0.5 * k), Math.round(ey - 0.5 * k), Math.round(1.5 * k), Math.round(1.5 * k));
      ctx.restore();
      glow(ctx, ex - sep, ey, 10 * k, c, 0.7 * al);
      glow(ctx, ex + sep, ey, 10 * k, c, 0.7 * al);
      if (al > 0.5) { const b = new Batch(); for (const sd of [-1, 1]) for (let i = -5; i <= 5; i++) b.add('#ffffff', 0.5 * (1 - Math.abs(i) / 6) * al, ex + sd * sep + i * PX * 1.2, ey, 1, 1); ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore(); }
    }
    return true;
  }
  /** Altura em px do corpo (para posicionar efeitos). */
  function bodyInfo(an, name, frame) {
    const F = bodyFrame(an, name, frame);
    return F ? { ax: F.m.ax, ay: F.m.ay, y0: F.y0, y1: F.y1, x0: F.x0, x1: F.x1, head: F.head, W: F.W, H: F.H } : null;
  }

  return {
    glow, lineCells, drawGlyphFrame, drawPlaced, drawMark, drawRingCells, drawBeam, resample, drawStrand, quad, cordPts, drawThread, spiralPts,
    drawGather, drawSparks, drawMotes, drawShadow, drawGrade, bodyFrame, drawBody, bodyInfo, smooth, sn
  };
})();
