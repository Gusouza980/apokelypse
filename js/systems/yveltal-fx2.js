/* ============ yveltal-fx2.js — reflexos, luzes, ondas e o corpo do Yveltal na entrada ============
 * Complementa yveltal-fx.js (cenário). Tudo aqui é função de parâmetros que o chamador tira de intro.t
 * (debugSeek funciona): faixa de sombra e forma gigante que cruzam o reflexo, pontos de luz que deslizam para a
 * silhueta (deixando a água mais escura), ondas em anéis e em linhas retas, silhueta refletida, o corpo da ave
 * (escuro -> vermelho das pontas para o centro, `drawBird`), sombra, sigilo vermelho e preto, névoa empurrada
 * para a borda, folhas/poeira que param no ar, brasas e a gradação da tela.
 */
(() => {
  const F = G.YveltalFX;
  const { PX, TAU, Batch, glow, clamp, lerp, smooth, hash, rng, vnoise, fbm, bump, hexPk, bay, mixPk, toCanvas, mk, CPT } = Object.assign({ PX: G.Sprites.PX, CPT: F.CPT }, F);
  const sm = smooth;

  /* ---------------- recorte: só dentro do lago ---------------- */
  let wpC = null;
  function waterPath(ts) {
    if (wpC && wpC.ts === ts) return wpC.p;
    const p = new Path2D();
    for (let i = 0; i <= 120; i++) {
      const th = i / 120 * TAU, r = (F.waterR(th) - 0.06) * ts;
      if (i) p.lineTo(Math.cos(th) * r, Math.sin(th) * r); else p.moveTo(Math.cos(th) * r, Math.sin(th) * r);
    }
    p.closePath();
    wpC = { ts, p };
    return p;
  }
  function clipWater(ctx, ax, ay, ts) {
    ctx.translate(ax, ay);
    ctx.clip(waterPath(ts));
    ctx.translate(-ax, -ay);
  }

  /* ---------------- faixa de sombra que passa pelo reflexo ---------------- */
  const BAND_W = 300, BAND_H = 56;
  let BANDC = null;
  function bandCanvas() {
    if (BANDC) return BANDC;
    const arr = new Uint32Array(BAND_W * BAND_H);
    const cols = [hexPk('#04020a'), hexPk('#0a0512'), hexPk('#150a20')];
    for (let Y = 0; Y < BAND_H; Y++) for (let X = 0; X < BAND_W; X++) {
      const y = (Y + 0.5 - BAND_H / 2) / (BAND_H / 2), x = ((X + 0.5 - BAND_W / 2) - y * 38) / (BAND_W / 2);
      let d = 1 - (x * x * 0.9 + y * y * 1.1);
      d += (fbm(X * 0.05, Y * 0.18, 201) - 0.5) * 0.5;
      if (d < 0.02) continue;
      const th = d * 1.25;
      if (th < bay(X, Y)) continue;
      arr[Y * BAND_W + X] = cols[d > 0.5 ? 0 : d > 0.25 ? 1 : 2];
    }
    BANDC = toCanvas(arr, BAND_W, BAND_H);
    return BANDC;
  }
  /** Nuvem passando no reflexo (o céu de verdade fica parado). o = { k: 0..1, a } */
  function drawBand(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01 || o.k <= 0 || o.k >= 1) return;
    const c = bandCanvas();
    ctx.save();
    clipWater(ctx, ax, ay, ts);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.a, 0, 1) * sm(o.k / 0.1) * sm((1 - o.k) / 0.1);
    const cx = ax + lerp(-15, 15, o.k) * ts, cy = ay + (o.y == null ? -2.4 : o.y) * ts;
    ctx.drawImage(c, Math.round((cx - BAND_W * PX / 2) / PX) * PX, Math.round((cy - BAND_H * PX / 2) / PX) * PX, BAND_W * PX, BAND_H * PX);
    ctx.restore();
  }

  /* ---------------- forma gigante: asas largas e cauda de penas, só no reflexo ---------------- */
  const BIG_W = 300, BIG_H = 190, BIG_CX = 150, BIG_CY = 70;
  const BIGC = [];
  const WING_R = [[0.55, -1.3], [1.8, -2.4], [3.6, -2.9], [5.6, -2.7], [7.4, -1.8], [8.6, -0.7], [7.9, 0.9], [7.3, 0.2], [7.0, 1.6], [6.3, 0.9], [5.9, 2.3], [5.1, 1.6], [4.7, 2.9], [3.9, 2.1], [3.4, 3.3], [2.5, 2.5], [2.0, 3.5], [1.2, 2.6], [0.6, 2.0]];
  const NOTCH = [7, 9, 11, 13, 15, 17];
  function bigBird(ph) {
    const idx = ((ph % 8) + 8) % 8 | 0;
    if (BIGC[idx]) return BIGC[idx];
    const flap = Math.sin(idx / 8 * TAU), c = mk(BIG_W, BIG_H), g = c.getContext('2d');
    const S = CPT, P = (x, y) => [BIG_CX + x * S, BIG_CY + y * S];
    g.fillStyle = '#000';
    for (const s of [-1, 1]) {
      g.beginPath();
      WING_R.forEach(([x, y], i) => {
        const w = Math.pow(x / 8.6, 1.5), px = x * (1 - 0.12 * Math.abs(flap)), py = y - flap * w * 2.2;
        const [X, Y] = P(px * s, py);
        if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
      });
      g.closePath(); g.fill();
    }
    // corpo, cabeça com crista, cauda de penas
    g.beginPath(); g.ellipse(...P(0, 0.2), 0.95 * S, 2.5 * S, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(...P(0, -2.35), 0.55 * S, 0.75 * S, 0, 0, TAU); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(...P(0.25 * s, -2.8)); g.lineTo(...P(1.1 * s, -4.1)); g.lineTo(...P(0.1 * s, -3.0)); g.fill(); }
    g.beginPath();
    [[0.5, 1.8], [0.95, 4.2], [1.9, 6.4], [0.95, 5.4], [0.5, 7.2], [0, 8.4], [-0.5, 7.2], [-0.95, 5.4], [-1.9, 6.4], [-0.95, 4.2], [-0.5, 1.8]].forEach(([x, y], i) => { const [X, Y] = P(x, y); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
    g.closePath(); g.fill();
    // frestas entre as penas
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = '#000'; g.lineWidth = 1.1;
    for (const s of [-1, 1]) for (const i of NOTCH) {
      const [x, y] = WING_R[i], w = Math.pow(x / 8.6, 1.5);
      const px = x * (1 - 0.12 * Math.abs(flap)), py = y - flap * w * 2.2;
      g.beginPath(); g.moveTo(...P(px * s, py)); g.lineTo(...P((px - 0.95) * s, py - 1.5 + flap * 0.2)); g.stroke();
    }
    const im = g.getImageData(0, 0, BIG_W, BIG_H), d = im.data, solid = new Uint8Array(BIG_W * BIG_H);
    for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    const out = new Uint32Array(BIG_W * BIG_H), ink = hexPk('#040208'), rim = hexPk('#2a0c20'), rim2 = hexPk('#4d1530');
    for (let Y = 0; Y < BIG_H; Y++) for (let X = 0; X < BIG_W; X++) {
      if (!solid[Y * BIG_W + X]) continue;
      const up = Y > 0 ? solid[(Y - 1) * BIG_W + X] : 0, lf = X > 0 ? solid[Y * BIG_W + X - 1] : 0, rt = X < BIG_W - 1 ? solid[Y * BIG_W + X + 1] : 0;
      out[Y * BIG_W + X] = !up ? rim2 : (!lf || !rt) ? rim : ink;
    }
    BIGC[idx] = toCanvas(out, BIG_W, BIG_H);
    return BIGC[idx];
  }
  /** Forma enorme que cruza o reflexo rumo ao norte, por cima do sol negro. o = { k: 0..1, a, now } */
  function drawBigShape(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01 || o.k <= 0 || o.k >= 1) return;
    const k = o.k, c = bigBird(Math.floor(o.now * 2.2));
    const sc = lerp(1.05, 0.62, k), W = BIG_W * PX * sc, H = BIG_H * PX * sc;
    const x = ax + (Math.sin(k * 2.6) * 2.4 + (o.x || 0)) * ts, y = ay + lerp(9.6, -13.5, sm(k) * 0.35 + k * 0.65) * ts;
    ctx.save();
    clipWater(ctx, ax, ay, ts);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.a, 0, 1) * sm(k / 0.1) * sm((1 - k) / 0.08) * 0.94;
    ctx.drawImage(c, Math.round((x - BIG_CX * PX * sc) / PX) * PX, Math.round((y - BIG_CY * PX * sc) / PX) * PX, Math.round(W / PX) * PX, Math.round(H / PX) * PX);
    ctx.restore();
  }

  /* ---------------- silhueta refletida do sprite ---------------- */
  const STW = 640, STH = 560, STX = 320, STY = 300;
  const stc = mk(STW, STH), sctx = stc.getContext('2d');
  /** Reflexo/sombra do sprite atual do animador. o = { color, alpha, flipY, sx, sy, fade (0..1 desvanece p/ longe do pé), add } */
  function silhouette(ctx, a, x, y, o) {
    if (!a || o.alpha <= 0.01) return;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, STW, STH);
    sctx.globalCompositeOperation = 'source-over';
    sctx.globalAlpha = 1;
    sctx.imageSmoothingEnabled = false;
    a.draw(sctx, STX, STY, { alpha: 1 });
    sctx.globalCompositeOperation = 'source-atop';
    sctx.fillStyle = o.color || '#07030d';
    sctx.fillRect(0, 0, STW, STH);
    if (o.fade) {
      sctx.globalCompositeOperation = 'destination-in';
      const gr = sctx.createLinearGradient(0, STY - 230, 0, STY + 10);
      gr.addColorStop(0, 'rgba(0,0,0,' + (1 - o.fade) + ')');
      gr.addColorStop(1, 'rgba(0,0,0,1)');
      sctx.fillStyle = gr;
      sctx.fillRect(0, 0, STW, STH);
    }
    sctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.alpha, 0, 1);
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(o.sx || 1, (o.sy == null ? 1 : o.sy) * (o.flipY ? -1 : 1));
    ctx.drawImage(stc, -STX, -STY);
    ctx.restore();
  }

  /* ---------------- o corpo: escuro, depois vermelho das pontas para o centro ---------------- */
  const BTW = 640, BTH = 560, BCX = 320, BCY = 300;
  const btc = mk(BTW, BTH), bctx = btc.getContext('2d');
  const redCache = new Map();
  /** Só os píxeis vermelhos do quadro atual (penas), cacheados por quadro. */
  function redMask(a) {
    const m = G.Sprites.animMeta(a.dex, a.cur, a.shiny, a.form);
    if (!m || !a._sheet || !G.Sprites.sheetOk(a._sheet)) return null;
    const key = a.cur + '|' + Math.min(a.frame, m.n - 1) + '|' + a.dir + '|' + a.scale + '|' + (a.shiny ? 1 : 0);
    let r = redCache.get(key);
    if (r !== undefined) return r;
    const k = PX * a.scale, w = Math.ceil(m.w * k) + 2, h = Math.ceil(m.h * k) + 2, ox = Math.round(m.ax * k) + 1, oy = Math.round(m.ay * k) + 1;
    const c = mk(w, h), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    a.draw(g, ox, oy, { alpha: 1 });
    try {
      const im = g.getImageData(0, 0, w, h), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i], G2 = d[i + 1], B = d[i + 2];
        if (d[i + 3] < 40 || !(R > 130 && R > G2 * 1.7 && R > B * 1.7)) d[i + 3] = 0;
      }
      g.putImageData(im, 0, 0);
      r = { c, ox, oy };
    } catch (e) { r = null; }
    if (redCache.size > 80) redCache.clear();
    redCache.set(key, r);
    return r;
  }
  /**
   * Desenha o animador com os pés em (x, y).
   * o = { alpha, sx, sy (achata sobre a água), rot, dark (0..1 tinta escura), reveal (0..1: cor volta das pontas ao centro),
   *       glow (0..1 brilho das penas), tint (cor da escuridão), clipY (não desenha abaixo desta linha) }
   */
  function drawBird(ctx, a, x, y, o) {
    if (!a || o.alpha <= 0.01) return;
    const m = G.Sprites.animMeta(a.dex, a.cur, a.shiny, a.form);
    const k = PX * a.scale, half = m ? m.w * 0.46 * k : 120;
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, BTW, BTH);
    bctx.globalCompositeOperation = 'source-over';
    bctx.globalAlpha = 1;
    bctx.imageSmoothingEnabled = false;
    a.draw(bctx, BCX, BCY, { alpha: 1 });
    const dark = o.dark == null ? 0 : o.dark, rev = o.reveal == null ? 1 : o.reveal;
    if (dark > 0.01 && rev < 0.999) {
      bctx.globalCompositeOperation = 'source-atop';
      const rr = (1 - rev) * (half * 1.3 + 14), g = bctx.createRadialGradient(BCX, BCY, rr, BCX, BCY, rr + 10);
      const col = o.tint || '8,4,14';
      g.addColorStop(0, 'rgba(' + col + ',' + dark + ')');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, BTW, BTH);
      bctx.globalCompositeOperation = 'source-over';
    }
    if (o.shade > 0.01) {
      bctx.globalCompositeOperation = 'source-atop';
      bctx.fillStyle = 'rgba(' + (o.tint || '8,4,14') + ',' + o.shade + ')';
      bctx.fillRect(0, 0, BTW, BTH);
      bctx.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.alpha, 0, 1);
    ctx.translate(Math.round(x), Math.round(y));
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(o.sx || 1, o.sy == null ? 1 : o.sy);
    if (o.clipY != null) { ctx.beginPath(); ctx.rect(-400, -600, 800, 600 + o.clipY); ctx.clip(); }
    ctx.drawImage(btc, -BCX, -BCY);
    if (o.glow > 0.02) {
      const rm = redMask(a);
      if (rm) {
        ctx.globalCompositeOperation = 'lighter';
        const ga = clamp(o.glow, 0, 1) * rev;
        ctx.globalAlpha = clamp(o.alpha, 0, 1) * ga * 0.5;
        ctx.drawImage(rm.c, -rm.ox, -rm.oy);
        ctx.globalAlpha = clamp(o.alpha, 0, 1) * ga * 0.16;
        for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-4, 0], [4, 0]]) ctx.drawImage(rm.c, -rm.ox + dx * PX * 0.5, -rm.oy + dy * PX * 0.5);
      }
    }
    ctx.restore();
  }

  /* ---------------- pontos de luz que deslizam para a silhueta ---------------- */
  const LIGHTS = (() => {
    const R = rng(2026), out = [];
    for (let i = 0; i < 56; i++) {
      const gi = Math.floor(i / 4), th = R() * TAU, r = 2.6 + 7.2 * Math.sqrt(R());
      out.push({
        gi, B: i >= 40, hx: Math.cos(th) * r, hy: Math.sin(th) * r * 0.94,
        du: R(), dur: 3.0 + R() * 1.6, jx: (R() - 0.5) * 0.9, jy: (R() - 0.5) * 0.9, tx: (R() - 0.5), ty: (R() - 0.5),
        bend: (R() - 0.5) * 5, ph: R() * TAU, big: R() < 0.16, pink: R() < 0.28
      });
    }
    return out;
  })();
  const lightDepart = (L, M) => (L.B ? M.LIGHTB0 + (L.gi - 10) * 0.34 : M.LIGHT0 + L.gi * 0.5) + L.du * 0.25;
  const bez = (p0, p1, p2, u) => { const v = 1 - u; return v * v * p0 + 2 * v * u * p1 + u * u * p2; };
  /**
   * Cada luz: cintila onde está, depois desliza (curva suave) para a silhueta refletida (grupo A) ou para as asas
   * já no ar (grupo B) e some ao tocá-las. A água por onde passam fica mais escura.
   * o = { t, M, now, refl: {x,y,span} (tiles), bird: {x,y,span,lift} (px), a }
   */
  function drawLights(ctx, ax, ay, ts, o) {
    const { t, M, now } = o, glowB = new Batch(), trail = new Batch(), spark = new Batch();
    const R = o.refl, bd = o.bird;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    clipWater(ctx, ax, ay, ts);
    const tgt = L => {
      if (!L.B || !bd) return [ax + (R.x + L.tx * R.span) * ts, ay + (R.y + L.ty * 1.0) * ts, 0];
      const side = L.tx < 0 ? -1 : 1;
      return [bd.x + side * (0.2 + Math.abs(L.tx) * 1.6 * 0.5 + 0.1) * bd.span * 0.5, bd.y - bd.lift + L.ty * 14 - 10, 0];
    };
    for (const L of LIGHTS) {
      const td = lightDepart(L, M), dur = L.dur * (L.B ? 0.8 : 1);
      const hx = ax + (L.hx + L.jx * Math.sin(now * 0.4 + L.ph)) * ts, hy = ay + (L.hy + L.jy * Math.cos(now * 0.33 + L.ph)) * ts;
      const u = (t - td) / dur;
      const ptsOn = o.mode === 1 ? L.B : !L.B, trailOn = o.mode !== 1;
      if (o.mode === 1 && !L.B) continue;
      if (u >= 1) {
        if (!ptsOn) continue;
        // absorvida: clarão carmesim curto
        const age = t - (td + dur);
        if (age < 0.8) {
          const [gx, gy, gl] = tgt(L), f = 1 - age / 0.8, rr = 1 + Math.floor(age * 5);
          const col = L.B ? '#ff8a50' : '#d4503a';
          spark.add(col, f, gx, gy - gl * 0, 1); spark.add(col, f * 0.7, gx - rr * PX, gy, 1); spark.add(col, f * 0.7, gx + rr * PX, gy, 1);
          spark.add(col, f * 0.7, gx, gy - rr * PX, 1); spark.add(col, f * 0.7, gx, gy + rr * PX, 1);
        }
        continue;
      }
      if (u <= 0) {
        if (t < 0.5 || o.mode === 1) continue;
        const tw = 0.5 + 0.5 * Math.sin(now * (1.1 + L.du) + L.ph * 3);
        glowB.add(L.pink ? '#ffc0d0' : '#e8e0ff', (0.14 + 0.5 * tw) * clamp(t / 2.5, 0, 1) * (L.big ? 1 : 0.8) * (o.a == null ? 1 : o.a), hx, hy, L.big ? 2 : 1);
        continue;
      }
      const e = sm(u), [gx, gy, gl] = tgt(L);
      const cx = lerp(hx, gx, 0.5) + L.bend * ts * 0.5, cy = lerp(hy, gy, 0.5) - Math.abs(L.bend) * ts * 0.25;
      const pos = uu => [bez(hx, cx, gx, uu), bez(hy, cy, gy, uu) - gl * uu * uu * uu];
      // rastro escuro (a água perde a luz)
      const n = Math.floor(e * Math.hypot(gx - hx, gy - hy) / (PX * 3));
      const fade = clamp(1 - (t - td) / 14, 0.25, 1);
      for (let s = 0; s < n && trailOn; s += 1) {
        const uu = (s / Math.max(1, n)) * e, p = pos(uu);
        if (L.B && uu > 0.7) continue;
        trail.add('#02010a', 0.3 * fade, p[0], p[1], 2);
      }
      const p = pos(e);
      if (!ptsOn) continue;
      glowB.add(L.pink ? '#ffd0dc' : '#ffffff', 1, p[0], p[1], L.big ? 2 : 1);
      glowB.add(L.pink ? '#ff9ab0' : '#c8b8ff', 0.6, p[0] - PX, p[1], 1); glowB.add(L.pink ? '#ff9ab0' : '#c8b8ff', 0.6, p[0] + PX, p[1], 1);
      glowB.add(L.pink ? '#ff9ab0' : '#c8b8ff', 0.6, p[0], p[1] - PX, 1); glowB.add(L.pink ? '#ff9ab0' : '#c8b8ff', 0.6, p[0], p[1] + PX, 1);
      for (let q = 1; q <= 3; q++) {
        const pq = pos(Math.max(0, e - q * 0.012));
        glowB.add('#a898e8', 0.5 - q * 0.12, pq[0], pq[1], 1);
      }
    }
    // o rastro vai por baixo
    trail.flush(ctx);
    ctx.globalAlpha = 1;
    glowB.flush(ctx);
    spark.flush(ctx);
    ctx.restore();
  }

  /* ---------------- ondas: anéis e linhas retas ---------------- */
  /** it = { type:'ring'|'lines', x, y (tiles), age, ... }. Tudo recortado ao lago. */
  function drawRipples(ctx, ax, ay, ts, list, now) {
    if (!list.length) return;
    const crest = new Batch(), trough = new Batch();
    for (const it of list) {
      if (it.age < 0 || it.age > it.life) continue;
      const fade = sm(it.age / 0.4) * (1 - sm((it.age - it.life * 0.55) / (it.life * 0.45))) * it.a;
      if (fade <= 0.02) continue;
      if (it.type === 'ring') {
        const r = (it.r0 || 0) + it.v * it.age, sq = it.sq || 0.62, rc = r * ts / PX;
        const n = Math.max(12, Math.min(900, Math.round(rc * TAU * 0.78)));
        for (let i = 0; i < n; i++) {
          const th = i / n * TAU + (it.rot || 0);
          if (bay(i, 5) > 0.92 - fade * 0.4 && (i & 3) === 0) continue;
          const px = ax + it.x * ts + Math.cos(th) * r * ts, py = ay + it.y * ts + Math.sin(th) * r * ts * sq;
          crest.add(it.col || '#7a6a9a', fade * 0.85, px, py, 1);
          trough.add('#03010a', fade * 0.7, px, py + PX * (Math.sin(th) > 0 ? 1 : -1), 1);
          if (it.wide) { crest.add(it.col || '#7a6a9a', fade * 0.4, px, py - PX, 1); }
        }
      } else {
        // linhas retas paralelas que se afastam de y (para os dois lados), com pontas que somem
        const hw = it.hw * ts, dirs = it.both ? [-1, 1] : [it.dir || 1];
        for (const dr of dirs) for (let j = 0; j < it.n; j++) {
          const dist = it.v * it.age - j * it.gap;
          if (dist < 0) continue;
          const py = ay + it.y * ts + dr * dist * ts, f2 = fade * (1 - clamp(dist / it.reach, 0, 1)) * (1 - j / (it.n + 1));
          if (f2 <= 0.03) continue;
          const w = Math.round(hw * (0.5 + 0.5 * (1 - dist / it.reach)) / PX);
          for (let s = -w; s <= w; s++) {
            const e2 = 1 - Math.abs(s) / (w + 1);
            if (bay(s + 50, j) > e2 * 1.1) continue;
            const px = ax + it.x * ts + s * PX;
            crest.add(it.col || '#8a7aa8', f2 * 0.8 * e2, px, py, 1);
            if ((s & 1) === 0) trough.add('#03010a', f2 * 0.7, px, py + PX * dr, 1);
          }
        }
      }
    }
    ctx.save();
    clipWater(ctx, ax, ay, ts);
    trough.flush(ctx);
    crest.flush(ctx);
    ctx.restore();
  }

  /* ---------------- sombra, sigilo e névoa ---------------- */
  const SH_W = 180, SH_H = 120;
  let SHC = null;
  function shadeCanvas() {
    if (SHC) return SHC;
    const arr = new Uint32Array(SH_W * SH_H), cols = [hexPk('#030108'), hexPk('#08040f')];
    for (let Y = 0; Y < SH_H; Y++) for (let X = 0; X < SH_W; X++) {
      const x = (X + 0.5 - SH_W / 2) / (SH_W / 2), y = (Y + 0.5 - SH_H / 2) / (SH_H / 2), d = 1 - Math.hypot(x, y);
      const dd = d + (fbm(X * 0.08, Y * 0.1, 231) - 0.5) * 0.35;
      if (dd < 0.02 || dd * 1.5 < bay(X, Y)) continue;
      arr[Y * SH_W + X] = cols[dd > 0.4 ? 0 : 1];
    }
    SHC = toCanvas(arr, SH_W, SH_H);
    return SHC;
  }
  /** Sombra sobre o lago: elipse pontilhada que cresce a partir do centro, rumo ao jogador. o = { k, x, y (px), rx, ry (tiles) } */
  function drawShade(ctx, ax, ay, ts, o) {
    if (o.k <= 0.01) return;
    const c = shadeCanvas();
    ctx.save();
    clipWater(ctx, ax, ay, ts);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.k, 0, 1) * 0.92;
    const w = o.rx * 2 * ts * clamp(o.grow == null ? 1 : o.grow, 0.05, 1), h = o.ry * 2 * ts * clamp(o.grow == null ? 1 : o.grow, 0.05, 1);
    ctx.drawImage(c, Math.round((o.x - w / 2) / PX) * PX, Math.round((o.y - h / 2) / PX) * PX, Math.round(w / PX) * PX, Math.round(h / PX) * PX);
    ctx.restore();
  }

  const SIG_W = 224, SIG_H = 176, SIG_CX = 112, SIG_CY = 78;
  let SIGC = null;
  function sigilCanvas() {
    if (SIGC) return SIGC;
    const S = CPT, c = mk(SIG_W, SIG_H), g = c.getContext('2d');
    const P = (x, y) => [SIG_CX + x * S, SIG_CY + y * S];
    g.fillStyle = '#000';
    const wing = s => {
      g.beginPath();
      g.moveTo(...P(0.4 * s, -1.0));
      g.quadraticCurveTo(...P(2.8 * s, -4.6), ...P(6.6 * s, -4.2));
      g.quadraticCurveTo(...P(5.0 * s, -2.8), ...P(4.2 * s, -1.6));
      g.quadraticCurveTo(...P(5.6 * s, -1.8), ...P(6.0 * s, -0.4));
      g.quadraticCurveTo(...P(4.0 * s, -0.6), ...P(3.0 * s, 0.2));
      g.quadraticCurveTo(...P(4.6 * s, 0.6), ...P(4.6 * s, 1.8));
      g.quadraticCurveTo(...P(2.6 * s, 1.2), ...P(0.5 * s, 1.2));
      g.closePath(); g.fill();
    };
    wing(1); wing(-1);
    g.beginPath(); [[-0.4, 1.0], [0.4, 1.0], [0.95, 4.2], [0, 5.5], [-0.95, 4.2]].forEach(([x, y], i) => { const [X, Y] = P(x, y); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(...P(0.5 * s, 2.0)); g.lineTo(...P(1.7 * s, 3.8)); g.lineTo(...P(0.8 * s, 3.4)); g.closePath(); g.fill(); }
    g.beginPath(); [[0, -3.9], [0.7, -2.4], [0, -1.1], [-0.7, -2.4]].forEach(([x, y], i) => { const [X, Y] = P(x, y); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(...P(0, -1.1)); g.lineTo(...P(0.3, 1.0)); g.lineTo(...P(-0.3, 1.0)); g.closePath(); g.fill();
    const im = g.getImageData(0, 0, SIG_W, SIG_H), d = im.data, solid = new Uint8Array(SIG_W * SIG_H);
    for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    const body = new Uint32Array(SIG_W * SIG_H), rim = new Uint32Array(SIG_W * SIG_H);
    const ink = hexPk('#030106'), ink2 = hexPk('#0b0410'), red = hexPk('#c0283c'), red2 = hexPk('#ff6a48');
    const at = (X, Y) => (X >= 0 && Y >= 0 && X < SIG_W && Y < SIG_H ? solid[Y * SIG_W + X] : 0);
    for (let Y = 0; Y < SIG_H; Y++) for (let X = 0; X < SIG_W; X++) {
      if (!solid[Y * SIG_W + X]) continue;
      const edge = !at(X - 1, Y) || !at(X + 1, Y) || !at(X, Y - 1) || !at(X, Y + 1);
      body[Y * SIG_W + X] = edge ? ink2 : (bay(X, Y) < 0.08 ? ink2 : ink);
      if (edge) rim[Y * SIG_W + X] = (bay(X * 3, Y) < 0.18 || !at(X, Y - 1)) ? red2 : red;
      else if (!at(X - 2, Y) || !at(X + 2, Y) || !at(X, Y - 2) || !at(X, Y + 2)) { if (bay(X, Y) < 0.5) rim[Y * SIG_W + X] = red; }
    }
    SIGC = { body: toCanvas(body, SIG_W, SIG_H), rim: toCanvas(rim, SIG_W, SIG_H) };
    return SIGC;
  }
  /** Sigilo vermelho e preto na água. o = { k (revela), pulse (0..1), x, y (px) } */
  function drawSigil(ctx, ax, ay, ts, o) {
    if (o.k <= 0.01) return;
    const C = sigilCanvas();
    ctx.save();
    clipWater(ctx, ax, ay, ts);
    ctx.imageSmoothingEnabled = false;
    // a tinta se espalha do centro
    ctx.beginPath(); ctx.arc(o.x, o.y, o.k * 9.5 * ts, 0, TAU); ctx.clip();
    const sc = o.scale || 1, W = SIG_W * PX * sc, H = SIG_H * PX * sc;
    const dx = Math.round((o.x - SIG_CX * PX * sc) / PX) * PX, dy = Math.round((o.y - SIG_CY * PX * sc) / PX) * PX;
    ctx.globalAlpha = clamp(o.k * 1.3, 0, 1) * 0.95;
    ctx.drawImage(C.body, dx, dy, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(o.k, 0, 1) * (0.55 + 0.45 * o.pulse);
    ctx.drawImage(C.rim, dx, dy, W, H);
    ctx.restore();
  }

  const FG = 128;
  let FOGC = null;
  function fogCanvas() {
    if (FOGC) return FOGC;
    const arr = new Uint32Array(FG * FG), cols = [hexPk('#9a8aaa'), hexPk('#7a6a8c'), hexPk('#b8a8c4')];
    for (let Y = 0; Y < FG; Y++) for (let X = 0; X < FG; X++) {
      const f = (xx, yy) => fbm(xx * 0.045, yy * 0.07, 251);
      const n = lerp(lerp(f(X, Y), f(X - FG, Y), X / FG), lerp(f(X, Y - FG), f(X - FG, Y - FG), X / FG), Y / FG);
      const d = (n - 0.42) * 2.4;
      if (d < bay(X, Y) * 0.9) continue;
      arr[Y * FG + X] = cols[d > 0.9 ? 2 : d > 0.4 ? 0 : 1];
    }
    FOGC = toCanvas(arr, FG, FG);
    return FOGC;
  }
  const FWK = 440, fwc = mk(FWK, FWK), fwx = fwc.getContext('2d');
  /** Névoa baixa. o = { k, push (0..1: some do centro e se junta na borda), now } */
  function drawMist(ctx, ax, ay, ts, o) {
    if (o.k <= 0.01) return;
    const c = fogCanvas(), C = FWK / 2, Rc = F.R_FLOOR * CPT;
    fwx.setTransform(1, 0, 0, 1, 0, 0);
    fwx.globalCompositeOperation = 'source-over';
    fwx.globalAlpha = 1;
    fwx.clearRect(0, 0, FWK, FWK);
    fwx.imageSmoothingEnabled = false;
    const sx = Math.floor(o.now * 2.2) % FG, sy = Math.floor(o.now * 0.9) % FG;
    for (let y = -FG + sy; y < FWK; y += FG) for (let x = -FG + sx; x < FWK; x += FG) fwx.drawImage(c, x, y);
    // máscara radial: o miolo é varrido, o anel junto à borda engrossa
    fwx.globalCompositeOperation = 'destination-in';
    const p = clamp(o.push, 0, 1), r0 = p * Rc * 0.86, g = fwx.createRadialGradient(C, C, Math.max(0, r0 - 4), C, C, Rc);
    const lo = lerp(1, 0, p) * 0.7;
    g.addColorStop(0, 'rgba(0,0,0,' + lo + ')');
    g.addColorStop(clamp((r0 + 18) / Rc, 0.01, 0.98), 'rgba(0,0,0,' + (lo + (1 - lo) * clamp(p * 1.4, 0, 1)) + ')');
    g.addColorStop(0.9, 'rgba(0,0,0,' + clamp(0.7 + 0.3 * p, 0, 1) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    fwx.fillStyle = g;
    fwx.fillRect(0, 0, FWK, FWK);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.k, 0, 1) * 0.3;
    ctx.drawImage(fwc, Math.round((ax - C * PX) / PX) * PX, Math.round((ay - C * PX) / PX) * PX, FWK * PX, FWK * PX);
    ctx.restore();
  }

  /* ---------------- folhas secas e poeira (param no ar quando o vento morre) ---------------- */
  /** o = { pos (integral do vento, em células), a (opacidade), now } */
  function drawDust(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01) return;
    const b = new Batch(), cam = G.Camera, W = 70 * ts, x0 = cam.left() - 40;
    for (let i = 0; i < 46; i++) {
      const leaf = i < 18, sp = 0.7 + hash(i, 1, 301) * 0.8;
      const bx = hash(i, 2, 302) * W - W / 2, wob = Math.sin(o.now * (0.6 + hash(i, 3, 303)) + i) * (leaf ? 5 : 2);
      let x = ax + ((((bx + o.pos * PX * sp) % W) + W) % W) - W / 2, y = ay + (hash(i, 4, 304) * 30 - 19) * ts + wob + Math.sin(o.pos * 0.02 * sp + i * 2) * 6;
      if (x < x0 || x > x0 + cam.w + 80 || y < cam.top() - 20 || y > cam.top() + cam.h + 20) continue;
      if (leaf) {
        const c = i % 3 === 0 ? '#6a4a52' : i % 3 === 1 ? '#4a3340' : '#7a5a50';
        b.add(c, o.a * 0.9, x, y, 2, 1); b.add('#2a1a24', o.a * 0.7, x + PX, y + PX, 1);
        if (i % 2) b.add(c, o.a * 0.7, x - PX, y + PX, 1);
      } else b.add('#b0a0b8', o.a * (0.25 + 0.3 * hash(i, 5, 305)), x, y, 1);
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- brasas e partículas de energia ---------------- */
  /** Brasas que soltam das penas vermelhas e sobem devagar. o = { x, y (px, centro do corpo), span (px), k, now } */
  function drawEmbers(ctx, o) {
    if (o.k <= 0.02) return;
    const b = new Batch();
    for (let i = 0; i < 36; i++) {
      const life = 2.4 + hash(i, 1, 331) * 2.2, ph = ((o.now / life + hash(i, 2, 332)) % 1 + 1) % 1;
      const side = hash(i, 3, 333) < 0.5 ? -1 : 1, off = (0.15 + hash(i, 4, 334) * 0.85) * o.span * 0.5;
      const x = o.x + side * off + Math.sin(o.now * 0.7 + i) * 6 * ph, y = o.y + hash(i, 5, 335) * 14 - ph * (34 + 30 * hash(i, 6, 336));
      const f = Math.sin(ph * Math.PI) * o.k;
      b.add(ph < 0.4 ? '#ff8a50' : ph < 0.75 ? '#d4503a' : '#7a1a34', f * 0.9, x, y, hash(i, 7, 337) < 0.2 ? 2 : 1);
    }
    ctx.save();
    b.flush(ctx);
    ctx.restore();
  }

  /** Luz vermelha sobre a água sob as asas: raias carmesim curtas no escuro. o = { x, y (px), span (px), k, now } */
  function drawWingGlints(ctx, ax, ay, ts, o) {
    if (o.k <= 0.02) return;
    const b = new Batch();
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1, u = (0.12 + 0.88 * hash(i, 1, 341)), x = o.x + side * u * o.span * 0.5 + Math.sin(o.now * 0.9 + i) * 3;
      const y = o.y + 6 + Math.floor(hash(i, 2, 342) * 5) * PX * 2 + (Math.sin(o.now * 1.6 + i * 2.1) > 0.4 ? PX : 0);
      const f = o.k * (0.35 + 0.5 * Math.sin(o.now * 2 + i)) * (1 - u * 0.4);
      const len = 1 + Math.floor(hash(i, 3, 343) * 3);
      b.add('#ff5a3c', f, x, y, len, 1);
      b.add('#7a1a34', f * 0.8, x, y + PX, Math.max(1, len - 1), 1);
    }
    ctx.save();
    clipWater(ctx, ax, ay, ts);
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- gradação da tela ---------------- */
  /** o = { dark, vign, red (0..1 vermelho pulsando), flash, cold, now } */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) { ctx.fillStyle = 'rgba(8,3,16,' + clamp(o.dark, 0, 0.9).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    if (o.cold > 0.01) { ctx.fillStyle = 'rgba(40,24,70,' + clamp(o.cold, 0, 0.5).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); }
    if (o.vign > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.78);
      g.addColorStop(0, 'rgba(4,1,10,0)');
      g.addColorStop(1, 'rgba(4,1,10,' + clamp(o.vign, 0, 0.92).toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.red > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, Math.max(w, h) * 0.6);
      g.addColorStop(0, 'rgba(150,20,36,' + (0.16 * clamp(o.red, 0, 1)).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(60,4,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,120,110,' + clamp(o.flash * 0.28, 0, 0.5).toFixed(3) + ')';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /** Reflexo do jogador: cópia espelhada, escurecida, sob os pés. */
  function drawPlayerRefl(ctx, pl, a) {
    if (!pl || !pl.anim || a <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(a, 0, 1) * 0.34;
    ctx.translate(Math.round(pl.x), Math.round(pl.y) + 2);
    ctx.scale(1, -1);
    try { pl.anim.draw(ctx, 0, 0, { alpha: 1 }); } catch (e) { /* sprite ainda carregando */ }
    ctx.restore();
  }

  G.YveltalFX2 = {
    drawBand, drawBigShape, silhouette, drawBird, drawLights, drawRipples, drawShade, drawSigil, drawMist, drawDust,
    drawEmbers, drawWingGlints, drawGrade, drawPlayerRefl, clipWater, redMask, lightDepart, LIGHTS
  };
})();
