/* ============ xerneas-fx2.js — vida, luz e chifres da entrada do Xerneas ============
 * Complementa xerneas-fx.js (cenário). Aqui ficam os efeitos dinâmicos, todos função de parâmetros que o
 * chamador tira de intro.t (debugSeek funciona): brotos, flores, capim dourado, folhas em voo, geada que brilha,
 * a linha de luz que percorre o anel, o círculo arco-íris, a onda de vida, brilhos que sobem pelas árvores,
 * marcas de casco, névoa do arco, o brilho dos sete chifres (lido dos píxeis do próprio sprite) e a gradação.
 */
G.XerneasFX2 = (() => {
  const F = G.XerneasFX;
  const PX = G.Sprites.PX, TAU = F.TAU, HP = F.HP;
  const { Batch, glow, clamp, lerp, smooth, hash, rng, hexRGB } = F;
  const RAIN = F.RAINBOW.map(hexRGB);
  const rainRGB = (u, q) => {
    u = ((u % 1) + 1) % 1 * 7;
    const i = Math.floor(u) % 7, f = Math.round((u - Math.floor(u)) * (q || 4)) / (q || 4), a = RAIN[i], b = RAIN[(i + 1) % 7];
    return [Math.round(lerp(a[0], b[0], f)), Math.round(lerp(a[1], b[1], f)), Math.round(lerp(a[2], b[2], f))];
  };
  const rgbCache = new Map();
  const rainStr = (u, q) => {
    const c = rainRGB(u, q), k = c[0] * 65536 + c[1] * 256 + c[2];
    let s = rgbCache.get(k);
    if (!s) { s = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; rgbCache.set(k, s); }
    return s;
  };
  const tipStr = (u, add) => { const c = rainRGB(u, 4); return 'rgba(' + Math.min(255, c[0] + add) + ',' + Math.min(255, c[1] + add) + ',' + Math.min(255, c[2] + add) + ',0.95)'; };

  /* ---------------- plano: posições fixas de tudo que cresce ---------------- */
  let PLAN = null;
  function plan() {
    if (PLAN) return PLAN;
    const R = rng(1609);
    const P = { sprouts: [], flowers: [], tufts: [], leaves: [], glints: [], motes: [], rim: [], dots: [] };
    const slabs = F.slabs();
    const ok = (x, y) => {
      if (F.STUMPS.some(([sx, sy]) => x > sx - 0.7 && x < sx + 2.7 && y > sy - 1.2 && y < sy + 2.4)) return false;
      if (slabs.some(s => Math.abs(x - s.x) < s.r * 0.9 && Math.abs(y - s.y) < s.r * 0.6)) return false;
      if (Math.abs(x) < 1.3 && Math.abs(y) < 1.3) return false;                         // fica livre para a folha
      return true;
    };
    const inSeason = (si, rmin, rmax) => {
      for (let g = 0; g < 40; g++) {
        const s = si * HP + 0.1 + R() * (HP - 0.2), r = rmin + Math.sqrt(R()) * (rmax - rmin);
        const x = Math.cos(Math.PI + s) * r, y = Math.sin(Math.PI + s) * r;
        if (ok(x, y)) return { s, r, x, y };
      }
      return { s: si * HP + HP / 2, r: 6, x: 0, y: 0 };
    };
    for (let i = 0; i < 58; i++) { const q = inSeason(0, 1.8, 10.2); P.sprouts.push(Object.assign(q, { ph: R() * TAU, h: 3 + Math.floor(R() * 4), d: R() * 0.3, kind: i % 5 === 0 ? 1 : 0 })); }
    for (let i = 0; i < 78; i++) { const q = inSeason(1, 1.8, 10.2); P.flowers.push(Object.assign(q, { ph: R() * TAU, col: Math.floor(R() * 5), z: R() < 0.45 ? 1 : 0, stem: 2 + Math.floor(R() * 3), d: R() * 0.3 })); }
    for (let i = 0; i < 190; i++) { const q = inSeason(2, 1.4, 10.4); P.tufts.push(Object.assign(q, { ph: R() * TAU, h: 5 + Math.floor(R() * 5), d: R() * 0.3 })); }
    for (let i = 0; i < 52; i++) {
      const q = inSeason(3, 1.8, 10.0);
      P.leaves.push(Object.assign(q, { ph: R() * TAU, col: Math.floor(R() * 5), hh: 18 + R() * 34, orbR: 8 + R() * 22, orbW: (0.35 + R() * 0.5) * (R() < 0.5 ? -1 : 1), fall: 2.2 + R() * 1.2, d: R() * 0.5, fd: R() * 1.6, big: R() < 0.3 }));
    }
    for (let i = 0; i < 70; i++) { const q = inSeason(0, 1, 10.6); P.glints.push(Object.assign(q, { ph: R() * TAU, big: R() < 0.25 })); }
    for (let i = 0; i < 70; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 10.6; P.motes.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, ph: R() * TAU, sp: 0.5 + R() }); }
    for (let i = 0; i < 130; i++) { const a = R() * TAU; P.rim.push({ a, r: 11.9 + R() * 2.2, ph: R(), rise: 36 + R() * 60, big: R() < 0.2, s: F.sweepAng(Math.cos(a), Math.sin(a)) }); }
    for (let i = 0; i < 110; i++) { const a = R() * TAU, r = 2.6 + Math.sqrt(R()) * 8.0; P.dots.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r, ph: R() * TAU, col: Math.floor(R() * 7) }); }
    PLAN = P;
    return P;
  }

  const PET = [['#f27fb0', '#ffc0da'], ['#f4f4ee', '#ffffff'], ['#f6d84a', '#fff08a'], ['#a98cf0', '#d8c8ff'], ['#ff8f6a', '#ffc4a4']];
  const LEAF = ['#b5381a', '#d8601c', '#e8982a', '#f0c040', '#8a2a14'];
  const cam = () => G.Camera;

  /** Brotos, flores e capim: crescem quando a linha de luz passa; abrem de vez com a onda de vida. */
  function drawGrowth(ctx, ax, ay, ts, o) {
    const P = plan(), c = cam(), b = new Batch(), spark = new Batch(), now = o.now;
    const grow = (obj, w) => smooth((o.sweep - obj.s - obj.d) / (w || 0.45));
    const bloom = obj => smooth((o.pulse - obj.r) / 1.5);
    // brotos e campânulas
    for (const sp of P.sprouts) {
      const g = grow(sp);
      if (g < 0.02) continue;
      const x = ax + sp.x * ts, y = ay + sp.y * ts;
      if (!c.sees(x, y, 30)) continue;
      const bl = bloom(sp), size = g * (0.6 + 0.4 * bl), H = Math.max(1, Math.round(sp.h * size)), sw = Math.round(Math.sin(now * 1.4 + sp.ph) * o.wind * 1.2);
      b.add('#1e1a16', 0.7, x - PX, y, 3, 1);
      for (let k = 0; k < H; k++) b.add(k > H - 2 ? '#7fcf62' : '#4a9a45', 1, x + (k > H - 3 ? sw * PX : 0), y - (k + 1) * PX, 1);
      if (sp.kind === 0) {
        if (H >= 3) { b.add('#9be07a', 1, x - 2 * PX, y - (H - 1) * PX, 1); b.add('#9be07a', 1, x + 2 * PX + sw * PX, y - (H - 1) * PX, 1); }
        if (H >= 4 && bl > 0.3) { b.add('#c8f0a0', 1, x - 2 * PX, y - H * PX, 1); b.add('#c8f0a0', 1, x + 2 * PX + sw * PX, y - H * PX, 1); }
        b.add('#c8f0a0', 1, x + sw * PX, y - (H + 1) * PX, 1);
      } else {
        const hx = x + sw * PX + PX, hy = y - H * PX;
        b.add('#e8f4fa', 1, hx, hy, 2, 2); b.add('#b8d4e4', 1, hx, hy + 2 * PX, 2, 1);
        if (bl > 0.4) { b.add('#ffffff', 1, hx - PX, hy + PX, 1); b.add('#ffffff', 1, hx + 2 * PX, hy + PX, 1); }
        spark.add('#ffffff', 0.3 * bl * (0.6 + 0.4 * Math.sin(now * 3 + sp.ph)), hx, hy, 2, 2);
      }
    }
    // flores
    for (const fl of P.flowers) {
      const g = grow(fl, 0.5);
      if (g < 0.02) continue;
      const x = ax + fl.x * ts, y = ay + fl.y * ts;
      if (!c.sees(x, y, 30)) continue;
      const open = clamp(g * 0.62 + bloom(fl) * 0.45, 0, 1), H = Math.max(1, Math.round(fl.stem * smooth(g * 1.4))), sw = Math.round(Math.sin(now * 1.3 + fl.ph) * o.wind);
      const hx = x + sw * PX, hy = y - H * PX, pc = PET[fl.col];
      b.add('#1e2a1a', 0.6, x - PX, y, 3, 1);
      for (let k = 0; k < H; k++) b.add('#3f9a48', 1, x + (k === H - 1 ? sw * PX : 0), y - (k + 1) * PX + PX, 1);
      if (H >= 2) { b.add('#6fcf60', 1, x + PX, y - PX, 1); b.add('#6fcf60', 1, x + 2 * PX, y - 2 * PX, 1); }
      const pr = open < 0.22 ? 0 : open < 0.55 ? 1 : (fl.z && open > 0.85 ? 3 : 2);
      if (pr === 0) { b.add(pc[0], 1, hx, hy - PX, 1, 2); b.add('#6fcf60', 1, hx - PX, hy, 3, 1); continue; }
      for (let k = 1; k <= pr - (pr === 3 ? 1 : 0); k++) {
        const cc = k === pr - (pr === 3 ? 1 : 0) ? pc[0] : pc[1];
        b.add(cc, 1, hx + k * PX, hy, 1); b.add(cc, 1, hx - k * PX, hy, 1); b.add(cc, 1, hx, hy + k * PX, 1); b.add(cc, 1, hx, hy - k * PX, 1);
      }
      if (pr >= 2) { b.add(pc[1], 1, hx + PX, hy + PX, 1); b.add(pc[1], 1, hx - PX, hy + PX, 1); b.add(pc[1], 1, hx + PX, hy - PX, 1); b.add(pc[1], 1, hx - PX, hy - PX, 1); }
      b.add('#f6d84a', 1, hx, hy, 1);
      if (open > 0.8) spark.add(pc[1], 0.25 * (0.5 + 0.5 * Math.sin(now * 2.4 + fl.ph)), hx - PX, hy - PX, 3, 3);
    }
    // capim dourado
    for (const tf of P.tufts) {
      const g = grow(tf, 0.4);
      if (g < 0.02) continue;
      const x = ax + tf.x * ts, y = ay + tf.y * ts;
      if (!c.sees(x, y, 40)) continue;
      const bl = bloom(tf), size = g * (0.8 + 0.5 * bl), H0 = tf.h * size;
      const out = Math.atan2(tf.y, tf.x), dir = Math.cos(out) >= 0 ? 1 : -1;
      const pulseNear = o.pulse > 0 ? Math.exp(-Math.pow((tf.r - o.pulse) / 1.6, 2)) : 0;
      const sway = Math.sin(now * 1.25 + tf.ph + tf.x * 0.6) * (0.5 + 0.8 * o.wind) + pulseNear * 2.8 * dir;
      for (let bI = -1; bI <= 1; bI++) {
        const H = Math.max(1, Math.round(H0 * (bI === 0 ? 1 : 0.72 + 0.1 * bI)));
        for (let k = 0; k < H; k++) {
          const off = Math.round(sway * Math.pow(k / Math.max(1, H), 1.5) * 1.6) + (k > H * 0.55 ? bI : 0);
          const col = k >= H - 1 ? (bI === 0 ? '#fff0a0' : '#ffd860') : k > H * 0.45 ? '#e6bc48' : '#a47820';
          b.add(col, 1, x + (bI * PX) + off * PX, y - k * PX, 1);
        }
      }
      if (bl > 0.5 && (tf.ph * 7) % 1 < 0.25) spark.add('#fff4b0', 0.3 * (0.5 + 0.5 * Math.sin(now * 3 + tf.ph * 5)), x - PX, y - H0 * PX - PX, 3, 2);
    }
    ctx.save();
    b.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    spark.flush(ctx);
    ctx.restore();
  }

  /** Geada que brilha antes da linha de luz passar. k = intensidade (0..1). */
  function drawFrost(ctx, ax, ay, ts, o) {
    if (o.k < 0.02) return;
    const P = plan(), b = new Batch(), c = cam(), now = o.now;
    for (const gl of P.glints) {
      const g = smooth((o.sweep - gl.s - 0.02) / 0.18);
      const tw = Math.pow(0.5 + 0.5 * Math.sin(now * (1.6 + (gl.ph % 1)) + gl.ph * 5), 3);
      const a = o.k * (1 - g) * (0.25 + 0.75 * tw);
      if (a < 0.05) continue;
      const x = ax + gl.x * ts, y = ay + gl.y * ts;
      if (!c.sees(x, y, 20)) continue;
      b.add('#ffffff', a, x, y, 2, 2);
      b.add('#bfe4ff', a * 0.8, x - 2 * PX, y, 2, 2); b.add('#bfe4ff', a * 0.8, x + 2 * PX, y, 2, 2);
      b.add('#bfe4ff', a * 0.8, x, y - 2 * PX, 2, 2); b.add('#bfe4ff', a * 0.8, x, y + 2 * PX, 2, 2);
      if (gl.big && a > 0.6) { b.add('#e8f6ff', a * 0.6, x - 4 * PX, y, 2, 2); b.add('#e8f6ff', a * 0.6, x + 4 * PX, y, 2, 2); b.add('#e8f6ff', a * 0.6, x, y - 4 * PX, 2, 2); b.add('#e8f6ff', a * 0.6, x, y + 4 * PX, 2, 2); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }

  /** Vapor que sobe do degelo, perto da linha de luz no inverno e da onda de vida. */
  function drawSteam(ctx, ax, ay, ts, o) {
    const P = plan(), c = cam(), now = o.now;
    for (let i = 0; i < P.sprouts.length; i += 3) {
      const sp = P.sprouts[i], g = smooth((o.sweep - sp.s) / 0.3), fade = (1 - smooth((o.sweep - sp.s - 0.5) / 0.7)) + o.pulseNear(sp.r) * 0.6;
      const a = g * clamp(fade, 0, 1) * 0.5;
      if (a < 0.03) continue;
      const x = ax + sp.x * ts, y = ay + sp.y * ts - ((now * 14 + sp.ph * 30) % 34);
      if (!c.sees(x, y, 40)) continue;
      glow(ctx, x + Math.sin(now + sp.ph) * 5, y, 26, 14, a * 0.35, 'rgba(225,238,248,0.8)', 'rgba(170,200,230,0.2)');
    }
  }

  /* ---------------- folhas em voo ---------------- */
  const LEAF_SHAPES = [[[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 1]], [[0, 0], [1, 1], [2, 1], [1, 0]], [[1, 0], [0, 1], [1, 1], [1, 2]]];
  function leafPos(lf, t, o, now) {
    const M = o.M, tRel = M.SWEEP0 + lf.s / TAU * (M.SWEEP1 - M.SWEEP0) + lf.d;
    if (t < tRel) return null;
    const rimX = Math.cos(Math.PI + lf.s) * 12.3, rimY = Math.sin(Math.PI + lf.s) * 12.3;
    const u = clamp((t - tRel) / lf.fall, 0, 1), e = smooth(u);
    const tw = M.PULSE0 + lf.r / M.PULSE_SPEED, wu = clamp((t - tw) / 2.0, 0, 1);
    const fu = clamp((t - M.LEAFFALL0 - lf.fd) / 3.4, 0, 1);
    let x = lerp(rimX, lf.x, e) * 1, y = lerp(rimY, lf.y, e) * 1, h = lerp(96, lf.hh, e);
    let ox = Math.sin(u * TAU * 1.6 + lf.ph) * 20 * (1 - e) / 32, oy = 0;
    if (u >= 1) {
      const th = lf.ph + now * lf.orbW + wu * 7 * Math.sign(lf.orbW);
      const R = lf.orbR + 30 * Math.sin(wu * Math.PI);
      ox = Math.cos(th) * R / 32; oy = Math.sin(th) * R * 0.6 / 32;
      h += Math.sin(now * 1.1 + lf.ph) * 4;
    }
    h += 54 * smooth(wu) * (1 - smooth(fu));
    h *= 1 - smooth(fu);
    const a = (1 - smooth((fu - 0.86) / 0.14)) * smooth((t - tRel) / 0.25);
    return { x: x + ox, y: y + oy, h, a, flip: (now * 2.4 + lf.ph * 5) % 4 | 0, ground: !(h > 4) };
  }
  function drawLeaves(ctx, ax, ay, ts, o) {
    const P = plan(), b = new Batch(), sh = new Batch(), c = cam(), t = o.t, now = o.now;
    if (t < o.M.SWEEP0) return;
    for (const lf of P.leaves) {
      const p = leafPos(lf, t, o, now);
      if (!p || p.a < 0.04) continue;
      const gx = ax + p.x * ts, gy = ay + p.y * ts, py = gy - p.h;
      if (!c.sees(gx, gy, 60)) continue;
      sh.add('#05060c', 0.32 * p.a * clamp(1 - p.h / 90, 0.2, 1), gx - PX, gy, 3, 1);
      const shape = LEAF_SHAPES[p.flip], col = LEAF[lf.col], hi = LEAF[(lf.col + 1) % 5];
      for (const [dx, dy] of shape) b.add(col, p.a, gx + (dx - 1) * PX, py + (dy - 1) * PX, 1);
      b.add(hi, p.a, gx, py, 1);
      if (lf.big) b.add(col, p.a, gx + (p.flip & 1 ? 2 : -2) * PX, py, 1);
    }
    ctx.save();
    sh.flush(ctx);
    b.flush(ctx);
    ctx.restore();
  }

  /** A folha seca do começo: cai balançando, pousa no centro, desliza como se tocada por uma corrente. */
  function drawFirstLeaf(ctx, ax, ay, ts, o) {
    const M = o.M, t = o.t, now = o.now;
    if (t < M.LEAF0 || o.lifted >= 1) return;
    const u = clamp((t - M.LEAF0) / (M.LAND - M.LEAF0), 0, 1), e = u * (2 - u) * 0.35 + u * 0.65;
    const sl = smooth((t - M.SLIDE0) / (M.SLIDE1 - M.SLIDE0));
    let x = 0.25 * (1 - e) * 0 + Math.sin(u * TAU * 1.25) * 0.42 * (1 - u) * 1 + 0.55 * sl - 0.2, y = 0.5 + 0.18 * sl;
    let h = 210 * (1 - e) + 2;
    let flip = (u < 1 ? Math.floor(t * 4.6) : (t > M.SLIDE0 && t < M.SLIDE1 ? Math.floor(t * 3) : 0)) % 4;
    if (o.lifted > 0) { h += 90 * smooth(o.lifted); x += Math.sin(t * 6) * 0.3 * o.lifted; }
    const gx = ax + x * ts, gy = ay + y * ts, py = gy - h;
    const b = new Batch();
    b.add('#05060c', 0.3 * clamp(1 - h / 220, 0.1, 1), gx - PX, gy, 4, 1);
    const sh = LEAF_SHAPES[flip];
    for (const [dx, dy] of sh) b.add('#6a4a32', 1, gx + (dx - 1) * PX, py + (dy - 1) * PX, 1);
    b.add('#8a6444', 1, gx, py, 1); b.add('#4a3424', 1, gx + PX, py + PX, 1);
    b.add('#6a4a32', 1, gx + 2 * PX, py, 1); b.add('#4a3424', 1, gx - 2 * PX, py + PX, 1);
    ctx.save();
    b.flush(ctx);
    // poeirinha do deslize
    if (t > M.SLIDE0 && t < M.SLIDE1 + 0.4) {
      const d = new Batch();
      for (let i = 0; i < 4; i++) d.add('#9a8870', 0.4 * (1 - (t - M.SLIDE0) / 1.5), gx - (i + 1) * 3 * PX * sl, gy + (i % 2) * PX, 1);
      d.flush(ctx);
    }
    ctx.restore();
  }

  /** Pontos de pólen e luz que sobem devagar quando a vida volta. */
  function drawMotes(ctx, ax, ay, ts, o) {
    if (o.k < 0.02) return;
    const P = plan(), b = new Batch(), c = cam(), now = o.now;
    for (const m of P.motes) {
      const rise = (now * 7 * m.sp + m.ph * 40) % 56, x = ax + m.x * ts + Math.sin(now * 0.5 + m.ph) * 14, y = ay + m.y * ts - rise - 6;
      if (!c.sees(x, y, 20)) continue;
      const a = o.k * Math.sin(Math.PI * rise / 56) * (0.5 + 0.5 * Math.sin(now * 2 + m.ph * 4)) * 0.8;
      b.add(m.ph < 3.1 ? '#fff4c0' : '#c8f0ff', a, x, y, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- a linha de luz, o círculo e a onda ---------------- */
  /** Linha de luz que gira (ângulo sweep desde o oeste) e a cabeça brilhante que percorre o anel. */
  function drawFront(ctx, ax, ay, ts, o) {
    const sw = o.sweep;
    if (sw <= 0.003 || sw >= TAU + 0.6 || o.k < 0.02) return;
    const a = Math.PI + Math.min(sw, TAU), ca = Math.cos(a), sa = Math.sin(a), now = o.now;
    const si = F.seasonOfAngle(Math.min(sw, TAU - 0.001)), col = F.SEASON_LIGHT[si];
    const b = new Batch(), cb = new Batch();
    const n = Math.floor(11.4 * ts / (PX * 2));
    for (let i = 1; i < n; i++) {
      const r = i * PX * 2, fl = 0.55 + 0.45 * Math.sin(now * 12 + i * 0.9), fade = 1 - Math.pow(i / n, 3) * 0.6;
      const x = ax + ca * r, y = ay + sa * r;
      b.add('#ffffff', 0.55 * fl * fade * o.k, x, y, 1, 1);
      cb.add(col, 0.35 * fade * o.k, x - sa * PX, y + ca * PX, 1, 1);
      cb.add(col, 0.35 * fade * o.k, x + sa * PX, y - ca * PX, 1, 1);
    }
    // cauda atrás da linha: fagulhas
    for (let i = 0; i < 26; i++) {
      const lag = (i / 26) * 0.5, an = a - lag, r = (7.4 + 2.2 * hash(i, 1, 7)) * ts, jit = (hash(i, Math.floor(now * 9), 8) - 0.5) * 22;
      const x = ax + Math.cos(an) * r + jit * Math.sin(an), y = ay + Math.sin(an) * r - jit * Math.cos(an);
      cb.add(i % 3 === 0 ? '#ffffff' : col, (1 - lag * 2) * 0.8 * o.k, x, y, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx); cb.flush(ctx);
    const hx = ax + ca * 8.7 * ts, hy = ay + sa * 8.7 * ts;
    glow(ctx, hx, hy, 46, 46, 0.9 * o.k, 'rgba(255,255,255,0.95)', 'rgba(' + hexRGB(col).join(',') + ',0.3)');
    glow(ctx, ax + ca * 5 * ts, ay + sa * 5 * ts, 120, 34, 0.1 * o.k, 'rgba(255,255,255,0.5)', 'rgba(' + hexRGB(col).join(',') + ',0.2)');
    ctx.restore();
  }

  /** Anel arco-íris no chão em volta do Xerneas, com o brilho de cada estação sobre o seu quarto. */
  function drawRing(ctx, ax, ay, ts, o) {
    if (o.k < 0.02) return;
    const b = new Batch(), now = o.now, cx = o.cx, cy = o.cy, R = o.R * ts, t = o.t || 0;
    const n = Math.floor(TAU * R / (PX * 1.4));
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU, x = cx + Math.cos(th) * R, y = cy + Math.sin(th) * R * (o.sq || 1);
      if (!cam().sees(x, y, 20)) continue;
      const u = th / TAU + now * 0.07, str = rainStr(u, 3);
      const rev = clamp((o.reveal == null ? 1 : o.reveal) * 1.4 - ((th / TAU + 0.25) % 1) * 0.4, 0, 1);
      if (rev <= 0) continue;
      const pulse = 0.65 + 0.35 * Math.sin(now * 3 + th * 6);
      b.add(str, o.k * rev * pulse, x, y, 1, 1);
      if (i % 2 === 0) b.add(str, o.k * rev * pulse * 0.55, x + Math.cos(th) * PX, y + Math.sin(th) * PX * (o.sq || 1), 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    if (o.sec > 0.02) {
      for (let si = 0; si < 4; si++) {
        const a = Math.PI + (si + 0.5) * HP, sx = ax + Math.cos(a) * 6.6 * ts, sy = ay + Math.sin(a) * 6.6 * ts, c = hexRGB(F.SEASON_LIGHT[si]).join(',');
        glow(ctx, sx, sy, 7.2 * ts, 5.2 * ts, o.sec * 0.55, 'rgba(' + c + ',0.85)', 'rgba(' + c + ',0.26)');
      }
    }
    glow(ctx, cx, cy, R * 1.05, R * 0.82, o.k * 0.07, 'rgba(255,240,230,0.5)', 'rgba(210,190,255,0.2)');
    ctx.restore();
  }

  /** Onda de vida: anel colorido que corre rente ao chão (R em tiles). */
  function drawPulse(ctx, ax, ay, ts, o) {
    if (o.k < 0.02 || o.R < 0.1) return;
    const b = new Batch(), now = o.now, R = o.R * ts, cx = o.cx, cy = o.cy;
    const n = Math.min(1400, Math.floor(TAU * R / (PX * 1.15)));
    for (let w = 0; w < 4; w++) {
      const rr = R - w * PX * 1.3, aw = o.k * (w === 0 ? 1 : 0.85 - w * 0.2);
      for (let i = 0; i < n; i++) {
        const th = (i / n) * TAU, x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr;
        if (!cam().sees(x, y, 20)) continue;
        b.add(rainStr(th / TAU * 2 + now * 0.4 - w * 0.05, 3), aw * (0.75 + 0.25 * Math.sin(th * 18 + now * 8)), x, y, 1, 1);
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.lineWidth = 2.4 * ts;
    ctx.strokeStyle = 'rgba(255,236,220,' + (0.09 * o.k).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, R - 1.2 * ts), 0, TAU); ctx.stroke();
    ctx.lineWidth = 0.9 * ts;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.11 * o.k).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  /** Brilhos que sobem pela beira das árvores quando a onda chega à borda. */
  function drawRimSparks(ctx, ax, ay, ts, o) {
    const P = plan(), b = new Batch(), c = cam(), t = o.t, M = o.M;
    const t0 = M.PULSE0 + 11.8 / M.PULSE_SPEED;
    if (t < t0 || t > t0 + 4.2) return;
    for (const s of P.rim) {
      const ts0 = t0 + (s.r - 11.9) / M.PULSE_SPEED + s.ph * 1.1, u = (t - ts0) / 2.0;
      if (u < 0 || u > 1) continue;
      const x = ax + Math.cos(s.a) * s.r * ts, y = ay + Math.sin(s.a) * s.r * ts - u * s.rise * 1.2;
      if (!c.sees(x, y, 20)) continue;
      const al = Math.sin(Math.PI * u) * 0.95, si = F.seasonOfAngle(s.s), col = F.SEASON_LIGHT[si];
      b.add(s.big ? '#ffffff' : col, al, x, y, s.big ? 2 : 1, s.big ? 2 : 1);
      b.add(col, al * 0.5, x, y + 2 * PX, 1);
      if (s.big) { b.add(col, al * 0.7, x - 2 * PX, y, 1); b.add(col, al * 0.7, x + 2 * PX, y, 1); b.add(col, al * 0.7, x, y - 2 * PX, 1); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }

  /** Pontinhos coloridos pelo chão, acesos pela luz dos chifres (r = distância ao Xerneas em tiles). */
  function drawLightDots(ctx, ax, ay, ts, o) {
    if (o.k < 0.02) return;
    const P = plan(), b = new Batch(), c = cam(), now = o.now;
    for (const d of P.dots) {
      const on = smooth((o.reveal * 1.15 - d.r / 11) / 0.25);
      if (on < 0.02) continue;
      const x = ax + d.x * ts, y = ay + d.y * ts, tw = 0.55 + 0.45 * Math.sin(now * 2.6 + d.ph * 3);
      if (!c.sees(x, y, 20)) continue;
      const str = rainStr(d.col / 7 + now * 0.05, 2), a = on * o.k * tw;
      b.add(str, a, x, y, 2, 2);
      b.add(str, a * 0.45, x - 2 * PX, y, 2, 2); b.add(str, a * 0.45, x + 2 * PX, y, 2, 2); b.add(str, a * 0.45, x, y - 2 * PX, 2, 2); b.add(str, a * 0.45, x, y + 2 * PX, 2, 2);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }

  /** Marcas de luz sob os cascos; em algumas, uma flor luminosa abre. list = [{ x, y, age, fl, col }] */
  function drawPrints(ctx, ax, ay, ts, o) {
    const b = new Batch(), c = cam(), now = o.now;
    for (const p of o.list) {
      const x = ax + p.x * ts, y = ay + p.y * ts;
      if (!c.sees(x, y, 40)) continue;
      const age = p.age;
      if (age < 1.4) {
        const r = 2 + age * 6, a = (1 - age / 1.4) * 0.9, n = 14;
        for (let i = 0; i < n; i++) { const th = (i / n) * TAU; b.add(i % 2 ? '#fff6d8' : '#bfe8ff', a, x + Math.cos(th) * r * PX, y + Math.sin(th) * r * PX * 0.75, 1); }
        b.add('#ffffff', a, x - PX, y - PX, 2, 2);
      }
      if (p.fl) {
        const open = smooth((age - 0.2) / 1.0) * (1 - smooth((age - p.life) / 1.2));
        if (open > 0.03) {
          const col = PET[p.col], pr = Math.max(1, Math.round(1 + open * 2));
          const hy = y - 4 * PX * Math.min(1, open * 2);
          b.add('#7fe88a', open, x, hy + 2 * PX, 1, 4);
          for (let k = 1; k <= pr; k++) { const cc = k === pr ? col[0] : col[1]; b.add(cc, open, x + k * PX, hy, 1); b.add(cc, open, x - k * PX, hy, 1); b.add(cc, open, x, hy + k * PX, 1); b.add(cc, open, x, hy - k * PX, 1); }
          if (pr >= 2) { b.add(col[1], open, x + PX, hy + PX, 1); b.add(col[1], open, x - PX, hy + PX, 1); b.add(col[1], open, x + PX, hy - PX, 1); b.add(col[1], open, x - PX, hy - PX, 1); }
          b.add('#fff6a0', open, x, hy, 1);
        }
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    for (const p of o.list) {
      if (!p.fl) continue;
      const open = smooth((p.age - 0.2) / 1.0) * (1 - smooth((p.age - p.life) / 1.2));
      if (open > 0.05) glow(ctx, ax + p.x * ts, ay + p.y * ts - 6, 30, 22, open * 0.4 * (0.8 + 0.2 * Math.sin(now * 3 + p.x)), 'rgba(' + hexRGB(PET[p.col][1]).join(',') + ',0.9)', 'rgba(' + hexRGB(PET[p.col][0]).join(',') + ',0.25)');
    }
    ctx.restore();
  }

  /** Névoa do corredor atrás do arco e o clarão pálido de onde Xerneas vem. */
  function drawMist(ctx, ax, ay, ts, o) {
    if (o.k < 0.02) return;
    const now = o.now;
    for (let i = 0; i < 10; i++) {
      const x = Math.sin(now * 0.07 * (1 + i * 0.11) + i * 2.1) * 3.4, y = -9.4 - (i % 5) * 1.5 - (i > 4 ? 0.6 : 0);
      glow(ctx, ax + x * ts, ay + y * ts, 4.6 * ts, 1.1 * ts, o.k * 0.2, 'rgba(190,208,255,0.8)', 'rgba(120,140,220,0.22)');
    }
    glow(ctx, ax, ay - 12.4 * ts, 4.4 * ts, 3.6 * ts, o.k * o.back * 0.5, 'rgba(255,214,232,0.9)', 'rgba(170,170,255,0.28)');
  }

  /* ---------------- chifres ---------------- */
  const MASKS = new Map();
  function antlerMask(e) {
    const a = e && e.anim;
    if (!a) return null;
    const m = G.Sprites.animMeta(a.dex, a.cur, a.shiny, a.form);
    if (!m) return null;
    const row = Math.min(a.dir, m.r - 1), frame = Math.min(a.frame, m.n - 1);
    const key = a.dex + a.cur + (a.shiny ? 's' : '') + row + '/' + frame;
    let mk = MASKS.get(key);
    if (mk) return mk;
    const sh = G.Sprites.sheet(a.dex, a.cur, a.shiny, a.form);
    if (!sh || !G.Sprites.sheetOk(sh)) return null;
    mk = { n: 0, x: [], y: [], u: [], tip: [], tips: [], m };
    try {
      const c = F.mk(m.w, m.h), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(sh.img, frame * m.w, row * m.h, m.w, m.h, 0, 0, m.w, m.h);
      const d = g.getImageData(0, 0, m.w, m.h).data;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9;
      const pts = [];
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
        const i = (y * m.w + x) * 4;
        if (d[i + 3] < 140 || y - m.ay > -25.5) continue;
        if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 62) continue;      // contorno escuro fica
        pts.push([x, y]);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y);
      }
      const W = Math.max(1, x1 - x0);
      for (const [x, y] of pts) {
        mk.x.push(x - m.ax); mk.y.push(y - m.ay); mk.u.push((x - x0) / W); mk.tip.push(y - y0 < 9 ? 1 : 0);
        mk.n++;
      }
      // pontas das ramificações: o mais alto de cada faixa de 7 colunas
      const cols = new Map();
      for (const [x, y] of pts) { const k = Math.floor(x / 7); const q = cols.get(k); if (!q || y < q[1]) cols.set(k, [x, y]); }
      for (const [x, y] of cols.values()) if (y - y0 < 14) mk.tips.push({ x: x - m.ax, y: y - m.ay, u: (x - x0) / W });
    } catch (err) { /* sem leitura de píxel: os chifres ficam como estão */ }
    MASKS.set(key, mk);
    return mk;
  }
  /** Sete cores correndo pelas ramificações. o = { prog (0..1 acende de ponta a ponta), glint (brilho discreto das pontas), flow, a, now } */
  function antlerGlow(ctx, e, fx, fy, o) {
    const mk = antlerMask(e);
    if (!mk || !mk.n || o.a <= 0.01) return;
    const k = PX * ((e.anim && e.anim.scale) || 1), nc = Math.max(1, Math.round(k / PX)), now = o.now;
    const b1 = new Batch(), b2 = new Batch();
    for (let i = 0; i < mk.n; i++) {
      const u = mk.u[i];
      let lit = smooth((o.prog * 1.35 - 0.12 - u) / 0.16);
      if (o.glint > 0.01 && mk.tip[i]) lit = Math.max(lit, o.glint * (0.45 + 0.4 * Math.sin(now * 3 + u * 9)));
      if (lit < 0.04) continue;
      const str = rainStr(u * 0.92 + o.flow + mk.y[i] * 0.004, 4);
      const fl = 0.78 + 0.22 * Math.sin(now * 5.2 + hash(mk.x[i] | 0, mk.y[i] | 0, 3) * 6.3);
      const x = fx + mk.x[i] * k, y = fy + mk.y[i] * k;
      b1.add(str, lit * 0.62 * o.a * fl, x, y, nc, nc);
      b2.add(str, lit * 0.4 * o.a * fl, x, y, nc, nc);
    }
    ctx.save();
    b1.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    b2.flush(ctx);
    for (const tp of mk.tips) {
      const lit = Math.max(smooth((o.prog * 1.35 - 0.12 - tp.u) / 0.16), o.glint * (0.45 + 0.4 * Math.sin(now * 3 + tp.u * 9)));
      if (lit < 0.05) continue;
      const x = fx + tp.x * k, y = fy + tp.y * k, str = tipStr(tp.u * 0.92 + o.flow, 40);
      glow(ctx, x, y, 22 * (k / PX) * 0.5 + 10, 22 * (k / PX) * 0.5 + 10, lit * 0.5 * o.a, str, str.replace('0.95', '0.22'));
    }
    // fagulhas que escapam das pontas
    if (o.prog > 0.2 || o.glint > 0.3) {
      const sp = new Batch();
      const lv = Math.max(o.prog > 0.2 ? 1 : 0, o.glint);
      for (let j = 0; j < 26 && mk.tips.length; j++) {
        const tp = mk.tips[j % mk.tips.length], age = (now * 0.55 + hash(j, 1, 5)) % 1;
        const x = fx + tp.x * k + (hash(j, 2, 6) - 0.5) * 14 + Math.sin(now * 2 + j) * 5, y = fy + tp.y * k - age * 46;
        sp.add(rainStr(tp.u * 0.92 + o.flow, 2), Math.sin(Math.PI * age) * 0.85 * o.a * lv, x, y, 1);
      }
      sp.flush(ctx);
    }
    ctx.restore();
  }

  /** Cobre o sprite da criatura com uma cor chapada (silhueta escura ao longe, brilho). */
  const tmp = F.mk(400, 380), tctx = tmp.getContext('2d'), TCX = 200, TCY = 280;
  function tint(ctx, e, fx, fy, o) {
    if (!e || !e.anim || o.alpha <= 0.01) return;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, 400, 380);
    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;
    tctx.imageSmoothingEnabled = false;
    e.anim.draw(tctx, TCX, TCY, { alpha: 1 });
    tctx.globalCompositeOperation = 'source-atop';
    if (o.grad) {
      const g = tctx.createLinearGradient(0, TCY - 150, 0, TCY + 10);
      for (const s of o.grad) g.addColorStop(clamp(s[0], 0, 1), s[1]);
      tctx.fillStyle = g;
    } else tctx.fillStyle = o.color || '#05081c';
    tctx.fillRect(0, 0, 400, 380);
    tctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.alpha, 0, 1);
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(tmp, Math.round(fx) - TCX, Math.round(fy) - TCY);
    ctx.restore();
  }

  /** Gradação da tela: vinheta de copas, frio da noite, raios de luz pela abertura, clarões. */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) { ctx.fillStyle = 'rgba(4,6,22,' + clamp(o.dark, 0, 0.92).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    if (o.blue > 0.01) { ctx.fillStyle = 'rgba(34,62,140,' + clamp(o.blue, 0, 0.6).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    if (o.vign > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.34, w / 2, h * 0.52, Math.max(w, h) * 0.78);
      g.addColorStop(0, 'rgba(2,5,16,0)');
      g.addColorStop(1, 'rgba(2,5,16,' + clamp(o.vign, 0, 0.9).toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'lighter';
    if (o.rays > 0.01) {
      for (let i = 0; i < 5; i++) {
        const x0 = w * (0.12 + i * 0.19) + Math.sin(o.now * 0.2 + i) * 12, wd = w * 0.07;
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.9);
        g.addColorStop(0, 'rgba(255,230,200,' + (0.09 * o.rays).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,230,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0, -10); ctx.lineTo(x0 + wd, -10); ctx.lineTo(x0 + wd * 2.6 - w * 0.1, h * 0.9); ctx.lineTo(x0 + wd * 1.0 - w * 0.1, h * 0.9);
        ctx.closePath(); ctx.fill();
      }
    }
    if (o.warm > 0.01) { ctx.fillStyle = 'rgba(255,196,130,' + (0.12 * o.warm).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    if (o.flash > 0.01) { ctx.fillStyle = 'rgba(255,248,240,' + clamp(o.flash * 0.5, 0, 0.7).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  }

  return { plan, drawGrowth, drawFrost, drawSteam, drawLeaves, drawFirstLeaf, drawMotes, drawFront, drawRing, drawPulse, drawRimSparks, drawLightDots, drawPrints, drawMist, antlerGlow, antlerMask, tint, drawGrade, rainStr, leafPos };
})();
