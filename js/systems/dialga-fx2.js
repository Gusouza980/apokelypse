/* ============ dialga-fx2.js — efeitos dinâmicos da entrada do Dialga ============
 * Tudo aqui é função de parâmetros que o rift-boss.js calcula a partir de `intro.t` (relógios de tempo por filete,
 * progresso de cada aparição): fluxo do rio, névoa, borrifo e gotas no ar (que PARAM, VOLTAM ou CAEM conforme o
 * relógio), saliência com a gota que chega ao rio, folhas (heroína e as que passam diante da câmera), as três
 * silhuetas temporais (contorno + preenchimento fatiado, nunca um clone sólido), anéis de luz nos círculos de erosão,
 * onda do chamado, brilho que percorre as placas do corpo (clipado pelo próprio sprite), gotas imóveis em volta
 * do corpo e a gradação de cor. O cenário estático está em dialga-fx.js.
 */
G.DialgaFX2 = (() => {
  const FX = G.DialgaFX;
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash, rng, vnoise, fbm, mk, hexPk, bay, toCanvas, pal, Batch, bump, sn } = FX;
  const CPT = FX.CPT;

  /* ---------------- rio: veios de luz que escorrem ---------------- */
  const RIV = [];
  (() => {
    const R = rng(808);
    for (let i = 0; i < 150; i++) RIV.push({ p: R(), r: 11.5 + R() * 2.4, side: R() < 0.5 ? -1 : 1, len: 3 + Math.floor(R() * 7), sp: 0.5 + R() * 0.8, a: 0.25 + R() * 0.45, bright: R() < 0.2 });
    for (let i = 0; i < 70; i++) RIV.push({ pool: true, x: (R() - 0.5) * 24, y: -16 + R() * 5.6, len: 3 + Math.floor(R() * 6), sp: 0.7 + R() * 0.8, p: R(), a: 0.25 + R() * 0.4, bright: R() < 0.25 });
  })();
  /** Marolas e veios claros do rio e da poça; `clock` corre com o tempo (parado = água parada). */
  function drawRiver(ctx, ax, ay, ts, o) {
    const b = new Batch(), cam = G.Camera, clock = o.clock || 0, k = o.a == null ? 1 : o.a;
    for (const s of RIV) {
      let x, y, vertical;
      if (s.pool) {
        const q = (s.p + clock * s.sp * 0.045) % 1;
        x = s.x; y = -16 + (((s.y + 16 + q * 5.6) % 5.6 + 5.6) % 5.6);
        vertical = true;
      } else {
        const ang = -Math.PI / 2 + s.side * (((s.p + clock * s.sp * 0.03) % 1 + 1) % 1) * Math.PI;
        x = Math.cos(ang) * s.r; y = Math.sin(ang) * s.r;
        vertical = Math.abs(Math.sin(ang)) < 0.5 ? true : false;
        if (!FX.inWater(x, y)) continue;
      }
      const px = ax + x * ts, py = ay + y * ts;
      if (px < cam.left() - 30 || px > cam.left() + cam.w + 30 || py < cam.top() - 30 || py > cam.top() + cam.h + 30) continue;
      const tw = 0.6 + 0.4 * Math.sin((o.now || 0) * 2.2 + s.p * 40);
      const a = s.a * tw * k;
      if (vertical) b.add(s.bright ? '#dff2f5' : '#7ab7c4', a, px, py, 1, s.len);
      else b.add(s.bright ? '#dff2f5' : '#7ab7c4', a, px, py, s.len, 1);
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- névoa fina ---------------- */
  const MW = 720, MH = 56;
  let MISTC = null;
  function mistCanvas() {
    if (MISTC) return MISTC;
    const arr = new Uint32Array(MW * MH);
    const c0 = hexPk('#dcecef'), c1 = hexPk('#a9c9d2');
    for (let Y = 0; Y < MH; Y++) {
      const yy = Y / MH, band = Math.exp(-Math.pow((yy - 0.55) / 0.3, 2));
      for (let X = 0; X < MW; X++) {
        const f = xx => fbm(xx * 0.012, Y * 0.09, 17) * 0.75 + vnoise(xx * 0.04, Y * 0.22, 19) * 0.25;
        const d = lerp(f(X), f(X - MW), X / MW);
        const v = clamp((d - 0.4) * 3.0 * band, 0, 1);
        if (v * 1.15 < bay(X, Y) * 0.9 + 0.05) continue;
        arr[Y * MW + X] = v > 0.55 ? c0 : c1;
      }
    }
    MISTC = toCanvas(arr, MW, MH);
    return MISTC;
  }
  let WATERPATH = null;
  function waterClip(ax, ay, ts) {
    const p = new Path2D();
    p.arc(ax, ay, FX.RIV_OUT * ts, 0, TAU);
    p.rect(ax - 14 * ts, ay + (FX.FALL_BASE - 0.4) * ts, 28 * ts, (-12.2 - FX.FALL_BASE + 0.4) * ts);
    p.arc(ax, ay, (FX.RIV_IN - 0.15) * ts, 0, TAU, true);
    return p;
  }
  /** Névoa rente ao rio e à poça. `clock` a faz deslizar (parada quando o tempo para). */
  function drawMist(ctx, ax, ay, ts, o) {
    if (o.k <= 0.01) return;
    const C = mistCanvas(), cw = MW * PX, ch = MH * PX, clock = o.clock || 0, cam = G.Camera;
    ctx.save();
    ctx.clip(waterClip(ax, ay, ts));
    ctx.imageSmoothingEnabled = false;
    const layers = [[-17.2, 0.5, 14, 0.26], [-13.2, -0.35, 9, 0.2], [-5, 0.3, 11, 0.14], [5, -0.4, 8, 0.15], [10, 0.25, 12, 0.12]];
    for (const [y, dir, sp, a] of layers) {
      const oy = Math.round((ay + y * ts - ch / 2) / PX) * PX;
      if (oy > cam.top() + cam.h || oy + ch < cam.top()) continue;
      const sc = ((clock * sp * dir * PX * 2) % cw + cw) % cw;
      ctx.globalAlpha = a * o.k;
      const start = Math.floor((cam.left() - 8 - ax + sc) / cw) * cw - sc + ax;
      for (let x = start; x < cam.left() + cam.w + 8; x += cw) ctx.drawImage(C, Math.round(x / PX) * PX, oy, cw, ch);
    }
    ctx.restore();
  }

  /* ---------------- gotas, folhas ---------------- */
  const LEAFC = [];
  (() => {
    const VAR = [pal(['#1f3f2a', '#356a3c', '#6c9a47', '#a3bb55']), pal(['#5d3f1a', '#92692a', '#c79a3a', '#e6c25a'])];
    for (let v = 0; v < 2; v++) for (let f = 0; f < 3; f++) for (let a = 0; a < 16; a++) {
      const W = 13, c = mk(W, W), g = c.getContext('2d'), im = g.createImageData(W, W), px = new Uint32Array(im.data.buffer);
      const ang = a / 16 * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), wf = [1, 0.62, 0.3][f];
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        const dx = i - 6, dy = j - 6, u = dx * ca + dy * sa, w = -dx * sa + dy * ca;
        const L = 5.2, hw = 2.4 * wf * Math.pow(Math.max(0, 1 - Math.pow(u / L, 2)), 0.75) + 0.15;
        if (Math.abs(u) > L || Math.abs(w) > hw) continue;
        const rib = Math.abs(w) < 0.5 && u > -L + 1.5;
        const shade = clamp(0.55 - w / (hw * 2 + 0.01) * 0.5 + (u / L) * 0.18, 0, 0.999);
        px[j * W + i] = VAR[v][rib ? 3 : Math.floor(shade * 3)];
      }
      g.putImageData(im, 0, 0);
      LEAFC.push(c);
    }
  })();
  /** Folha: `ph` gira a folha no plano, `fl` (0..1) a vira de lado. Centro em (x, y), `sc` em células. */
  function drawLeaf(ctx, x, y, ph, fl, v, sc, alpha) {
    const a = ((Math.round(ph * 16 / Math.PI) % 16) + 16) % 16;
    const f = fl < 0.33 ? 0 : fl < 0.66 ? 1 : 2;
    const c = LEAFC[(v & 1) * 48 + f * 16 + a];
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.drawImage(c, Math.round((x - 6.5 * sc * PX) / PX) * PX, Math.round((y - 6.5 * sc * PX) / PX) * PX, 13 * sc * PX, 13 * sc * PX);
    ctx.restore();
  }
  /** Gota de água pequena: 1×2 células com brilho; `glint` acende uma cruz de cintilação. */
  function dropAt(b, x, y, a, glint, ice) {
    b.add(ice ? '#a8dcee' : '#8fc9d6', a, x, y, 1, 2);
    b.add('#ffffff', a * 0.9, x, y, 1, 1);
    if (glint > 0.05) {
      b.add('#e8f8ff', a * glint, x - PX, y, 1, 1);
      b.add('#e8f8ff', a * glint, x + PX, y, 1, 1);
      b.add('#e8f8ff', a * glint, x, y - PX, 1, 1);
    }
  }

  /** Borrifo e gotas ao longo dos filetes. Cada filete usa o PRÓPRIO relógio: assim o filete parado, o que sobe e o
   *  que corre aparecem juntos e se leem na hora. Parâmetros: clocks, fz (gelo), glint. */
  const SPR = [];
  (() => {
    const R = rng(4242);
    for (const k of FX.STREAM_KEYS) {
      const s = FX.STREAMS[k];
      for (let i = 0; i < 46; i++) SPR.push({ k, x: lerp(s.x0 - 0.5, s.x1 + 0.5, R()), p: R(), sp: 0.5 + R() * 1.1, big: R() < 0.2, sw: (R() - 0.5) * 0.8 });
    }
  })();
  function drawSpray(ctx, ax, ay, ts, o) {
    const b = new Batch(), cam = G.Camera;
    for (const d of SPR) {
      const s = FX.STREAMS[d.k], H = s.y1 - s.y0;
      const clk = o.clocks[d.k];
      const u = (((d.p + clk * d.sp * 0.075) % 1) + 1) % 1;
      const x = d.x + Math.sin(u * 7 + d.p * 20) * 0.12 * (1 - o.fz[d.k]), y = s.y0 + u * H;
      const px = ax + x * ts, py = ay + y * ts;
      if (px < cam.left() - 20 || px > cam.left() + cam.w + 20 || py < cam.top() - 20 || py > cam.top() + cam.h + 20) continue;
      const edge = u > 0.9 ? (1 - u) / 0.1 : u < 0.06 ? u / 0.06 : 1;
      const tw = 0.5 + 0.5 * Math.sin(o.now * 5 + d.p * 31);
      const gl = o.fz[d.k] > 0.6 ? Math.max(0, tw - 0.7) / 0.3 * (o.glint || 0) : 0;
      dropAt(b, px, py, 0.8 * edge * (d.big ? 1 : 0.8), gl, o.fz[d.k] > 0.5);
      if (d.big) b.add('#c8e8ef', 0.4 * edge, px, py + 2 * PX, 1, 2);
    }
    // espuma que sobe ao pé de cada cascata
    const sb = o.base;
    for (const k of ['L', 'C', 'R']) {
      const s = FX.STREAMS[k], w = s.x1 - s.x0;
      for (let i = 0; i < 26; i++) {
        const q = (((hash(i, 1, 91) + o.clocks[k] * (0.9 + hash(i, 2, 92)) * 0.11) % 1) + 1) % 1;
        const x = s.x0 + (0.04 + hash(i, 3, 93) * 0.92) * w + Math.sin(q * 6 + i) * 0.2, y = FX.FALL_BASE + 0.3 - Math.sin(q * Math.PI) * (0.9 + hash(i, 4, 94) * 1.6);
        b.add(i % 3 ? '#dff2f5' : '#ffffff', 0.7 * Math.sin(q * Math.PI) * sb, ax + x * ts, ay + y * ts, 1 + (i & 1));
      }
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /** Gotas suspensas no ar do desfiladeiro, em coordenadas do mundo: caem com o relógio e PARAM com ele.
   *  `pull` empurra as que estão perto do Dialga para trás (norte). */
  const AIR = [];
  (() => {
    const R = rng(7);
    for (let i = 0; i < 96; i++) AIR.push({ x: (R() - 0.5) * 30, y: -17 + R() * 26, p: R(), sp: 0.7 + R() * 0.7, big: R() < 0.15 });
  })();
  function drawAirDrops(ctx, ax, ay, ts, o) {
    const b = new Batch(), cam = G.Camera;
    for (const d of AIR) {
      const span = 7;
      const q = (((d.p + o.clock * d.sp * 0.05) % 1) + 1) % 1;
      let x = d.x + Math.sin(d.p * 30 + o.now * 0 + q * 3) * 0.15, y = d.y + (q - 0.5) * span;
      if (o.pull) {
        const dd = Math.hypot(x - o.pull.x, y - o.pull.y), f = Math.exp(-Math.pow(dd / o.pull.r, 2));
        y -= o.pull.k * f * 1.7;
        x += (x - o.pull.x) * o.pull.k * f * 0.03;
      }
      const px = ax + x * ts, py = ay + y * ts;
      if (px < cam.left() - 20 || px > cam.left() + cam.w + 20 || py < cam.top() - 20 || py > cam.top() + cam.h + 20) continue;
      const tw = 0.5 + 0.5 * Math.sin(o.now * 3 + d.p * 40);
      const edge = q < 0.08 ? q / 0.08 : q > 0.92 ? (1 - q) / 0.08 : 1;
      dropAt(b, px, py, (d.big ? 0.85 : 0.6) * edge * o.a, o.frozen ? Math.max(0, tw - 0.78) / 0.22 * o.glint : 0, o.frozen);
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /** Folhas e gotas que passam diante da câmera (em coordenadas da tela, convertidas para o mundo). */
  const FG = [];
  (() => {
    const R = rng(55);
    for (let i = 0; i < 6; i++) FG.push({ leaf: true, u: R(), v: R(), vx: 0.018 + R() * 0.02, vy: 0.018 + R() * 0.03, ph: R() * 6, sc: 2 + (R() < 0.3 ? 1 : 0), var: i & 1 });
    for (let i = 0; i < 50; i++) FG.push({ u: R(), v: R(), vx: (R() - 0.5) * 0.01, vy: 0.08 + R() * 0.12, big: R() < 0.2 });
  })();
  function drawForeground(ctx, o) {
    const cam = G.Camera, b = new Batch();
    for (const d of FG) {
      const wrap = v => ((v % 1) + 1) % 1;
      const u = wrap(d.u + o.clock * d.vx), v = wrap(d.v + o.clock * d.vy);
      const x = cam.left() + u * cam.w, y = cam.top() + v * cam.h;
      const edge = Math.min(1, Math.min(u, 1 - u) / 0.05, Math.min(v, 1 - v) / 0.05);
      if (d.leaf) {
        const ph = d.ph + o.clock * 1.1 * (d.var ? 1 : -1);
        drawLeaf(ctx, x + Math.sin(o.clock * 0.7 + d.ph) * 14, y, ph, 0.5 + 0.5 * Math.sin(o.clock * 1.3 + d.ph * 3), d.var, d.sc, 0.9 * edge * o.a);
      } else {
        dropAt(b, x, y, (d.big ? 0.8 : 0.55) * edge * o.a, o.frozen ? Math.max(0, Math.sin(o.now * 4 + d.u * 50) - 0.8) * 4 * o.glint : 0, o.frozen);
        if (d.big) b.add('#bfe6ee', 0.35 * edge * o.a, x, y + 2 * PX, 1, 2);
      }
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- saliência, gota e marolas ---------------- */
  function drawLedge(ctx, ax, ay, ts, o) {
    const L = FX.LEDGE, x0 = ax + L.x * ts, y0 = ay + (L.y - 6.2) * ts;
    const b = new Batch();
    // laje que sai da parede: pedra escura com musgo e a ponta pingando
    const rows = [[-14, 4], [-13, 6], [-12, 8], [-11, 9], [-10, 9]];
    for (let j = 0; j < rows.length; j++) {
      const [dx, w] = rows[j];
      for (let i = 0; i < w; i++) {
        const lit = j === 0 ? '#58738a' : j < 2 ? '#3e5668' : '#1f2d3a';
        b.add(i === 0 || (j === 0 && i > 5) ? '#0d141b' : (hash(i, j, 3) > 0.8 ? '#325f3e' : lit), 1, x0 + (dx + i - 4) * PX, y0 + (j - 4) * PX, 1);
      }
    }
    for (let i = 0; i < 9; i++) b.add('#0d141b', 0.9, x0 + (i - 8) * PX, y0 + 1 * PX, 1);
    // a gota se forma, pesa e cai
    const t = o.t, dt = FX.LEDGE;
    if (t >= 0) {
      const swell = clamp(t / 0.9, 0, 1), fall = (t - 0.9) / (o.fall - 0.9);
      const dxp = x0 + 2 * PX;
      if (fall < 0) {
        const hang = swell * 2.2 + Math.max(0, (t - 0.55)) * 0.0;
        b.add('#8fc9d6', 1, dxp, y0 + 2 * PX, 1, 1 + Math.round(hang));
        b.add('#ffffff', 1, dxp, y0 + (2 + Math.round(hang) - 0) * PX, 1, 1);
      } else if (fall <= 1) {
        const yy = lerp(y0 + 3 * PX, ay + dt.wy * ts, fall * fall * 0.85 + fall * 0.15);
        b.add('#8fc9d6', 1, dxp, yy, 1, 3);
        b.add('#ffffff', 1, dxp, yy, 1, 1);
        b.add('#5a9fb2', 0.5, dxp, yy - 3 * PX, 1, 2);
      }
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }
  /** Marolas na água: elipses achatadas que crescem e somem. rings = [{x,y (tiles), age, life, r1 (tiles), a}] */
  function drawRipples(ctx, ax, ay, ts, rings) {
    if (!rings.length) return;
    const b = new Batch();
    for (const r of rings) {
      const u = r.age / r.life, rad = r.r1 * ts * (1 - Math.pow(1 - u, 2)), a = r.a * (1 - u) * Math.min(1, r.age / 0.12);
      if (rad < 2) continue;
      const cx = ax + r.x * ts, cy = ay + r.y * ts, n = Math.max(12, Math.round(rad / PX * 2.6));
      for (let i = 0; i < n; i++) {
        const th = i / n * TAU, c = Math.cos(th), s = Math.sin(th);
        if (((i * 7 + (r.seed | 0)) % 5) === 0 && u > 0.4) continue;
        b.add(s < -0.2 ? '#eaf8fa' : '#9fd0da', a * (s < 0 ? 1 : 0.55), cx + c * rad, cy + s * rad * 0.55, 1);
      }
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- anéis de luz sobre o disco ---------------- */
  const ERO = [1.35, 2.5, 3.65, 4.8, 6.5, 8.3];
  /** Círculos de erosão que acendem de dentro para fora. `k` (0..1) é o avanço; `a` a opacidade; `spin` gira os arcos. */
  function drawErosionRings(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01) return;
    const b = new Batch();
    for (let i = 0; i < ERO.length; i++) {
      const start = i / ERO.length * 0.75, lit = clamp((o.k - start) / 0.25, 0, 1);
      if (lit <= 0) continue;
      const R = ERO[i], n = Math.round(R * CPT * TAU * 0.55);
      for (let j = 0; j < n; j++) {
        const th = j / n * TAU, c = Math.cos(th), s = Math.sin(th);
        const wob = 0.12 * (vnoise(th * 1.5 + i * 7, i, 43) - 0.5) + 0.05 * Math.sin(th * 3 + i);
        const rr = (R + wob) * ts;
        const arc = 0.5 + 0.5 * Math.sin(th * (2 + i % 3) - o.spin * (i & 1 ? 1 : -1) + i);
        const a = o.a * lit * (0.35 + 0.65 * arc);
        b.add(arc > 0.82 ? '#e6f6ff' : '#69b6ff', a, ax + c * rr, ay + s * rr, 1);
        if (arc > 0.55) b.add('#2a6fd0', a * 0.6, ax + c * (rr + PX * 2), ay + s * (rr + PX * 2), 1);
      }
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }
  /** Onda circular de luz azul do chamado: frente clara e rastro de anéis ténues. Cruza o disco e a água. */
  function drawWave(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01 || o.r <= 0.3) return;
    const b = new Batch(), cam = G.Camera;
    const rings = [[0, 1], [-0.55, 0.55], [-1.2, 0.35], [-2.1, 0.2]];
    for (const [dr, w] of rings) {
      const R = o.r + dr;
      if (R <= 0.2) continue;
      const rr = R * ts, n = Math.max(30, Math.round(rr / PX * 1.8));
      for (let j = 0; j < n; j++) {
        const th = j / n * TAU, px = ax + Math.cos(th) * rr, py = ay + Math.sin(th) * rr;
        if (px < cam.left() - 8 || px > cam.left() + cam.w + 8 || py < cam.top() - 8 || py > cam.top() + cam.h + 8) continue;
        const wob = 0.6 + 0.4 * Math.sin(th * 9 + o.now * 6 + R);
        const a = o.a * w * (dr === 0 ? 1 : wob);
        b.add(dr === 0 ? '#eaf8ff' : '#79c4ff', a, px, py, dr === 0 ? 2 : 1);
        if (dr === 0) b.add('#3f8fe8', a * 0.7, ax + Math.cos(th) * (rr - PX * 2), ay + Math.sin(th) * (rr - PX * 2), 1);
      }
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- silhuetas temporais e brilho do corpo ---------------- */
  const GH = new Map();
  /** Desenha uma pose fixa do Animator num canvas auxiliar e devolve {c, ax, ay, k}. */
  function poseCanvas(an, name, frame, scale) {
    const sc = Math.round(scale * 10) / 10;
    const key = name + '|' + frame + '|' + sc + '|' + (an.shiny ? 1 : 0);
    let r = GH.get(key);
    if (r) return r;
    const m = G.Sprites.animMeta(an.dex, name, an.shiny, an.form);
    if (!m) return null;
    const kk = PX * sc, pad = 3 * kk, W = Math.ceil(m.w * kk + pad * 2), H = Math.ceil(m.h * kk + pad * 2);
    const c = mk(W, H), g = c.getContext('2d');
    const keep = { cur: an.cur, frame: an.frame, t: an.t, once: an.once, hold: an.hold, done: an.done, dir: an.dir, scale: an.scale, _sheet: an._sheet, _sheetKey: an._sheetKey };
    setPose(an, name, frame);
    an.scale = sc;
    an.draw(g, m.ax * kk + pad, m.ay * kk + pad, { alpha: 1 });
    Object.assign(an, keep);
    r = { c, ax: m.ax * kk + pad, ay: m.ay * kk + pad, kk, W, H };
    // só guarda se a folha já estava carregada (senão desenharia um círculo de respaldo)
    const sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
    if (sh && G.Sprites.sheetOk(sh)) GH.set(key, r);
    return r;
  }
  function setPose(a, name, frame) {
    if (!a) return;
    if (a._dgName !== name) { a.play(name, { hold: true }); a._dgName = name; }
    a.once = true; a.hold = true; a.frame = frame; a.t = 0; a.done = true; a.dir = 0;
  }
  /** Silhueta e contorno de uma pose, em duas cores. */
  const SIL = new Map();
  function silOf(an, name, frame, scale, fill, edge) {
    const sc = Math.round(scale * 10) / 10, key = name + '|' + frame + '|' + sc + '|' + fill + '|' + edge + '|' + (an.shiny ? 1 : 0);
    let r = SIL.get(key);
    if (r) return r;
    const P = poseCanvas(an, name, frame, scale);
    if (!P) return null;
    const f = mk(P.W, P.H), fg = f.getContext('2d');
    fg.drawImage(P.c, 0, 0);
    fg.globalCompositeOperation = 'source-in';
    fg.fillStyle = fill; fg.fillRect(0, 0, P.W, P.H);
    const e = mk(P.W, P.H), eg = e.getContext('2d'), kk = P.kk;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) eg.drawImage(f, dx * kk, dy * kk);
    eg.globalCompositeOperation = 'source-in';
    eg.fillStyle = edge; eg.fillRect(0, 0, P.W, P.H);
    eg.globalCompositeOperation = 'destination-out';
    eg.drawImage(f, 0, 0);
    r = { f, e, P };
    const sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
    if (sh && G.Sprites.sheetOk(sh)) SIL.set(key, r);
    return r;
  }
  /** Uma imagem do Dialga em outro instante: contorno nítido + preenchimento fraco, fatiado em faixas que escorregam.
   *  o: { an, name, frame, scale, alpha, fillA, edgeA, tear (células), now, seed, fill, edge, up (sobe/cai em px) } */
  function drawGhost(ctx, x, y, o) {
    const S = silOf(o.an, o.name, o.frame, o.scale, o.fill || '#3d7be0', o.edge || '#bfe8ff');
    if (!S || o.alpha <= 0.01) return;
    const P = S.P, kk = P.kk, band = 4 * kk, nb = Math.ceil(P.H / band);
    const dx0 = Math.round((x - P.ax) / PX) * PX, dy0 = Math.round((y - P.ay) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < nb; i++) {
      const sy = i * band, h = Math.min(band, P.H - sy);
      const hv = hash(i, o.seed | 0, 17), tick = Math.floor(o.now * 9 + hv * 5);
      let off = 0;
      if (hash(i, tick, o.seed | 0) > 0.55) off = Math.round((hash(i, tick + 3, o.seed | 0) - 0.5) * 2 * (o.tear || 0)) * kk;
      const flick = 0.75 + 0.25 * Math.sin(o.now * 14 + i * 1.7 + (o.seed | 0));
      if (hash(i, tick, 99 + (o.seed | 0)) > 0.93) continue;
      ctx.globalAlpha = o.alpha * (o.fillA == null ? 0.3 : o.fillA) * flick;
      ctx.drawImage(S.f, 0, sy, P.W, h, dx0 + off, dy0 + sy, P.W, h);
      ctx.globalAlpha = o.alpha * (o.edgeA == null ? 0.95 : o.edgeA) * flick;
      ctx.drawImage(S.e, 0, sy, P.W, h, dx0 + off, dy0 + sy, P.W, h);
    }
    ctx.restore();
  }

  /** Centro do cristal do peito (px do quadro), lido dos píxeis azul-elétrico do sprite; fallback fixo. */
  const GEM = new Map();
  function gemOf(an, name, frame) {
    const key = name + '|' + frame + '|' + (an.shiny ? 1 : 0);
    if (GEM.has(key)) return GEM.get(key);
    let r = null;
    try {
      const m = G.Sprites.animMeta(an.dex, name, an.shiny, an.form), sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
      if (m && sh && G.Sprites.sheetOk(sh)) {
        const c = mk(m.w, m.h), g = c.getContext('2d');
        g.drawImage(sh.img, frame * m.w, 0, m.w, m.h, 0, 0, m.w, m.h);
        const d = g.getImageData(0, 0, m.w, m.h).data;
        let sx = 0, sy = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 200) continue;
          const R = d[i], G2 = d[i + 1], B = d[i + 2];
          if ((R === 31 && G2 === 71 && B === 255) || (R === 79 && G2 === 151 && B === 247)) { const p = i / 4; sx += p % m.w; sy += Math.floor(p / m.w); n++; }
        }
        r = n >= 3 ? { x: sx / n + 0.5, y: sy / n + 0.5, n } : { x: 36, y: 47, n: 0, fb: true };
      }
    } catch (e) { r = { x: 36, y: 47, n: 0, fb: true }; }
    if (r && !r.fb) GEM.set(key, r);
    return r || { x: 36, y: 47, n: 0, fb: true };
  }

  let PCV = null;
  /** Brilho azul que corre pelas placas do corpo: só dentro do contorno do sprite (máscara). o: { an, name, frame, scale,
   *  rings [{r (px do sprite), w, a}], base (0..1 brilho geral), bloom (0..1 ao redor do cristal), alpha } */
  function drawBodyGlow(ctx, x, y, o) {
    const P = poseCanvas(o.an, o.name, o.frame, o.scale);
    if (!P) return;
    if (!PCV) PCV = mk(8, 8);
    if (PCV.width < P.W || PCV.height < P.H) { PCV.width = Math.max(PCV.width, P.W); PCV.height = Math.max(PCV.height, P.H); }
    const g = PCV.getContext('2d'), kk = P.kk, gm = gemOf(o.an, o.name, o.frame);
    const m = G.Sprites.animMeta(o.an.dex, o.name, o.an.shiny, o.an.form);
    const cx = P.ax - (m.ax - gm.x) * kk, cy = P.ay - (m.ay - gm.y) * kk;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, PCV.width, PCV.height);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 1;
    if (o.base > 0.01) { g.fillStyle = `rgba(70,150,255,${(0.34 * o.base).toFixed(3)})`; g.fillRect(0, 0, P.W, P.H); }
    for (const rg of o.rings || []) {
      if (rg.a <= 0.01) continue;
      const rad = rg.r * kk, wd = Math.max(kk * 2, rg.w * kk);
      const gr = g.createRadialGradient(cx, cy, Math.max(0, rad - wd), cx, cy, rad + wd * 0.35);
      gr.addColorStop(0, 'rgba(90,170,255,0)');
      gr.addColorStop(0.72, `rgba(150,215,255,${(0.9 * rg.a).toFixed(3)})`);
      gr.addColorStop(0.9, `rgba(235,250,255,${rg.a.toFixed(3)})`);
      gr.addColorStop(1, 'rgba(90,170,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, P.W, P.H);
    }
    if (o.bloom > 0.01) {
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 9 * kk);
      gr.addColorStop(0, `rgba(240,252,255,${(0.95 * o.bloom).toFixed(3)})`);
      gr.addColorStop(0.35, `rgba(120,200,255,${(0.55 * o.bloom).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(60,130,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, P.W, P.H);
    }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(P.c, 0, 0);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.drawImage(PCV, 0, 0, P.W, P.H, Math.round((x - P.ax) / PX) * PX, Math.round((y - P.ay) / PX) * PX, P.W, P.H);
    ctx.restore();
  }
  /** Brilho solto em torno do cristal (limitado a poucos píxeis: não se espalha pela tela). */
  function drawGemSpark(ctx, x, y, o) {
    const m = G.Sprites.animMeta(o.an.dex, o.name, o.an.shiny, o.an.form), gm = gemOf(o.an, o.name, o.frame);
    if (!m) return;
    const kk = PX * o.scale, gx = x + (gm.x - m.ax) * kk, gy = y + (gm.y - m.ay) * kk;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rad = (6 + 7 * o.k) * kk, gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
    gr.addColorStop(0, `rgba(235,250,255,${(0.9 * o.k).toFixed(3)})`);
    gr.addColorStop(0.4, `rgba(110,190,255,${(0.35 * o.k).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(60,130,255,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(gx, gy, rad, 0, TAU); ctx.fill();
    ctx.restore();
    return { x: gx, y: gy };
  }

  /** Gotas imóveis em volta do corpo: nascem quando o espaço "obedece a outro ritmo". Posição em px relativa aos pés. */
  const BUB = [];
  (() => {
    const R = rng(99);
    for (let i = 0; i < 40; i++) {
      const th = R() * TAU, rx = 1.5 + R() * 3.2, h = 0.4 + R() * 5.6;
      BUB.push({ x: Math.cos(th) * rx, y: -h + Math.sin(th) * rx * 0.32, p: R(), big: R() < 0.2 });
    }
  })();
  function drawBubble(ctx, fx, fy, ts, o) {
    if (o.k <= 0.01) return;
    const b = new Batch();
    for (const d of BUB) {
      const born = clamp((o.k * 1.6 - d.p * 0.6) / 0.4, 0, 1);
      if (born <= 0) continue;
      const tw = 0.5 + 0.5 * Math.sin(o.now * 2.4 + d.p * 40), sy = Math.sin(o.now * 0.9 + d.p * 20) * 0.5;
      dropAt(b, fx + d.x * ts * o.sc, fy + (d.y * ts + sy * PX) * o.sc, 0.85 * born, Math.max(0, tw - 0.7) / 0.3, true);
      if (d.big) b.add('#cfeffa', 0.4 * born, fx + d.x * ts * o.sc, fy + (d.y * ts) * o.sc + 2 * PX, 1, 2);
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- sombra, círculo de luz do chão e gradação ---------------- */
  function drawShadow(ctx, x, y, rx, a) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#04080c';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.34, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /** Gradação de tela: vinheta, frio, dessaturação do "tempo parado", clarões. */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (o.desat > 0.01) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = o.desat;
      ctx.fillStyle = '#7d96a3';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (o.cold > 0.01) {
      ctx.globalAlpha = o.cold;
      ctx.fillStyle = '#12304c';
      ctx.fillRect(0, 0, w, h);
    }
    if (o.vign > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      g.addColorStop(0, 'rgba(3,8,14,0)');
      g.addColorStop(1, `rgba(3,8,14,${o.vign.toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.flash, 0, 1);
      ctx.fillStyle = o.flashCol || '#3a6fb0';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ---------------- pedras baixas de cobertura (2×2 tiles) ---------------- */
  const ST_W = 46, ST_H = 42, ST_BASE = 30;
  let STONEC = null;
  function stoneCanvas() {
    if (STONEC) return STONEC;
    const ROCK = FX.ROCK, MOSS = FX.MOSS, ramp = FX.ramp;
    STONEC = [0, 1, 2, 3].map(k => {
      const arr = new Uint32Array(ST_W * ST_H), R = rng(300 + k * 17);
      const cx = ST_W / 2, cy = ST_BASE - 9, rx = 17 + R() * 3 + (k & 1), ry = 11 + R() * 2;
      for (let Y = 0; Y < ST_H; Y++) for (let X = 0; X < ST_W; X++) {
        const u = (X - cx) / rx, v = (Y - cy) / ry, wob = 0.1 * (vnoise(X * 0.22 + k * 9, Y * 0.22, 61) - 0.5) * 2;
        const d = u * u + v * v + wob;
        if (d <= 1) {
          const nz = Math.sqrt(Math.max(0, 1 - d)), lit = clamp(0.38 + (-u * 0.4 - v * 0.55) * 0.6 + nz * 0.32 + 0.2 * (fbm(X * 0.2 + k * 5, Y * 0.2, 62) - 0.5), 0, 1);
          let c = d > 0.82 ? ROCK[1] : ramp(ROCK, lit * 0.85, X, Y, 1);
          const mo = fbm(X * 0.16 + k * 3, Y * 0.2, 63);
          if (v < 0.1 && mo > 0.5 && d < 0.85) c = ramp(MOSS, 0.2 + (mo - 0.5) * 2.2 + lit * 0.3, X, Y, 1);
          arr[Y * ST_W + X] = c;
        } else if (Y > cy && v < 1.55 && Math.abs(u) < 1.12 && bay(X, Y) < 0.5 * (1.55 - v)) {
          arr[Y * ST_W + X] = hexPk('#040a0e');
        }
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
    drawStone,
    drawRiver, drawMist, drawLeaf, drawSpray, drawAirDrops, drawForeground, drawLedge, drawRipples,
    drawErosionRings, drawWave, drawGhost, drawBodyGlow, drawGemSpark, drawBubble, drawShadow, drawGrade,
    setPose, poseCanvas, silOf, gemOf, dropAt, ERO
  };
})();
