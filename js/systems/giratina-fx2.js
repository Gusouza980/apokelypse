/* ============ giratina-fx2.js — efeitos dinâmicos da entrada do Giratina ============
 * Linhas gravadas no piso (círculo central em três camadas e seis fios que vão até o hexágono), o espelho (céu e ruínas
 * refletidos no piso, com tiras deslocadas), a onda escura, a costura da fronteira, as ondas quadradas, as lâminas da
 * silhueta, os estilhaços do reflexo, a sombra independente do jogador e o CORPO: o sprite do Giratina é lido pixel a pixel
 * (silhueta, marcas vermelhas em faixas da cabeça às pontas, olhos) e atravessa o espelho em tiras, cada uma num instante.
 * Tudo é função pura dos parâmetros recebidos (rift-boss.js os tira de intro.t), então debugSeek funciona.
 */
G.GiratinaFX2 = (() => {
  const FX = G.GiratinaFX;
  const { PX, TAU, Batch, clamp, lerp, hash, mk, CPT, R_P, R_C, SPOKE, R_V } = FX;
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
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / PX)), ww = w || 1;
    for (let i = 0; i <= n; i++) b.add(col, a, x0 + (x1 - x0) * i / n - ww * PX / 2, y0 + (y1 - y0) * i / n - ww * PX / 2, ww, ww);
  }
  function ringCells(b, col, a, cx, cy, r, w, wob, ph, step) {
    const n = Math.max(8, Math.round(TAU * r / PX / (step || 1)));
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU, rr = r + (wob ? Math.sin(t * 7 + ph) * wob * PX : 0);
      b.add(col, a, cx + Math.cos(t) * rr - w * PX / 2, cy + Math.sin(t) * rr - w * PX / 2, w, w);
    }
  }

  /* ---------------- linhas gravadas no piso ---------------- */
  /**
   * Círculo central (três anéis) e seis fios até os vértices do hexágono e dali até o rebordo.
   * o: { a, open (0..1: os anéis se abrem em camadas, os fios se afastam do centro), pulse (brilho extra), now, flip }
   */
  const LCACHE = new Map();
  function drawLines(ctx, ax, ay, ts, o) {
    const a = clamp(o.a == null ? 1 : o.a, 0, 1);
    if (a <= 0.01) return;
    // as linhas só mudam quando se abrem ou pulsam: o resto do tempo sai de um cache (quantizado)
    const key = Math.round(a * 20) + '|' + Math.round((o.open || 0) * 80) + '|' + Math.round((o.pulse || 0) * 10);
    let C = LCACHE.get(key);
    if (!C) {
      if (LCACHE.size > 7) LCACHE.clear();
      const S = Math.ceil((R_P + 0.6) * 2 * ts);
      C = mk(S, S);
      paintLines(C.getContext('2d'), S / 2, S / 2, ts, { a: Math.round(a * 20) / 20, open: Math.round((o.open || 0) * 80) / 80, pulse: Math.round((o.pulse || 0) * 10) / 10, now: 0 });
      LCACHE.set(key, C);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(C, Math.round(ax - C.width / 2), Math.round(ay - C.height / 2));
    ctx.restore();
  }
  function paintLines(ctx, ax, ay, ts, o) {
    const a = clamp(o.a == null ? 1 : o.a, 0, 1);
    const open = clamp(o.open || 0, 0, 1), pulse = o.pulse || 0, now = o.now || 0;
    const base = new Batch(), hi = new Batch(), tick = new Batch();
    const main = '#5c4ba0', deep = '#2a1f52', bright = '#b8a6ff', crim = '#c4244a';
    const k = 0.7 + 0.5 * Math.min(1.6, pulse);
    // três anéis do círculo central: cada camada se afasta com sua velocidade e some ao chegar ao rebordo
    const RR = [0.72, 1.56, R_C], SP = [3.4, 5.6, 7.6];
    for (let i = 0; i < 3; i++) {
      const e = smooth(open * (1 + 0.0 * i)), r = (RR[i] + SP[i] * e) * ts, fade = 1 - smooth((RR[i] + SP[i] * e - 8.6) / 1.4);
      if (fade <= 0.02) continue;
      ringCells(base, deep, a * 0.55 * fade, ax, ay, r, 3, 0, 0);
      ringCells(base, main, a * 0.95 * fade * (0.8 + 0.2 * k), ax, ay, r, 1, 0, 0);
      if (pulse > 0.05) ringCells(hi, bright, a * Math.min(1, pulse) * 0.7 * fade, ax, ay, r, 1, 0, 0, 2);
      // marcas pequenas ao longo do anel (a cada 30°)
      for (let m = 0; m < 12; m++) {
        const th = m * Math.PI / 6 + i * 0.26, ca = Math.cos(th), sa = Math.sin(th);
        lineCells(tick, i === 1 ? crim : main, a * 0.75 * fade, ax + ca * (r - 2 * PX), ay + sa * (r - 2 * PX), ax + ca * (r + 2 * PX), ay + sa * (r + 2 * PX), 1);
      }
    }
    // fios: do círculo ao vértice e do vértice ao rebordo
    for (let s = 0; s < 6; s++) {
      const th = SPOKE[s], ca = Math.cos(th), sa = Math.sin(th);
      const r0 = (R_C + 0.5 + open * (R_V - R_C - 1.2)) * ts, r1 = (R_P - 1.05) * ts;
      const fade0 = 1;
      lineCells(base, deep, a * 0.5 * fade0, ax + ca * r0, ay + sa * r0, ax + ca * r1, ay + sa * r1, 3);
      lineCells(base, main, a * 0.9, ax + ca * r0, ay + sa * r0, ax + ca * r1, ay + sa * r1, 1);
      if (pulse > 0.05) lineCells(hi, bright, a * Math.min(1, pulse) * 0.55, ax + ca * r0, ay + sa * r0, ax + ca * r1, ay + sa * r1, 1);
      // pontos de marca a cada tile e um pequeno losango no vértice
      for (let q = 0; q < 8; q++) {
        const rr = r0 + (q + 0.5) * ts * 0.9;
        if (rr > r1 - 4) break;
        const px = ax + ca * rr, py = ay + sa * rr;
        tick.add(crim, a * 0.6 * (0.5 + 0.5 * Math.sin(q * 1.9 + s * 2.3)), px - PX, py - PX, 2, 2);
      }
      const vx = ax + ca * R_V * ts, vy = ay + sa * R_V * ts;
      for (let q = 0; q < 4; q++) { const t2 = q * Math.PI / 2 + Math.PI / 4; lineCells(base, main, a * 0.8, vx + Math.cos(t2) * 7 * PX, vy + Math.sin(t2) * 7 * PX, vx + Math.cos(t2 + Math.PI / 2) * 7 * PX, vy + Math.sin(t2 + Math.PI / 2) * 7 * PX, 1); }
    }
    ctx.save();
    if (o.flip) { ctx.translate(0, o.flip); ctx.scale(1, -1); }
    base.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    hi.flush(ctx); tick.flush(ctx);
    ctx.restore();
  }

  /* ---------------- espelho ---------------- */
  let RC = null, RCKEY = '';
  /** Reflexo do céu e das nuvens no piso (de cabeça para baixo, com as nuvens indo no sentido contrário), recortado no disco de raio r px. */
  function drawReflSky(ctx, ax, ay, ts, r, a, o) {
    if (a <= 0.01 || r < 4) return;
    const S = Math.ceil((R_P + 0.6) * 2 * ts);
    if (!RC || RC.width !== S) { RC = mk(S, S); RCKEY = ''; }
    const g = RC.getContext('2d'), c = S / 2;
    // só repinta quando o céu mudou de verdade (com as nuvens paradas, o reflexo fica em cache)
    const key = (o.cloud || [0, 0, 0, 0]).map(v => Math.round(v * ts / PX)).join(',') + '|' + Math.round((o.shear || 0) * 2);
    if (key !== RCKEY) {
      RCKEY = key;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, S, S);
      g.save();
      g.beginPath(); g.arc(c, c, Math.min(R_P * ts, S / 2), 0, TAU); g.clip();
      // reflete em torno da linha y = -2 tiles (o horizonte, a -9, aparece a +5)
      g.translate(0, c + (c - 2 * ts));
      g.scale(1, -1);
      FX.drawSky(g, c, c, ts, { cloud: (o.cloud || [0, 0, 0, 0]).map(v => -v * 1.0 + 3), shear: o.shear || 0, dim: 0.18, cloudA: 0.85 });
      g.restore();
    }
    // tiras: o reflexo não acompanha o cenário (cada faixa fica uns píxeis deslocada)
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    const sw = o.skew == null ? 3 : o.skew, now = o.now || 0, sh = 6 * PX;
    for (let y = 0; y < S; y += sh) {
      const off = Math.round(Math.sin(y * 0.045 + now * 0.5) * sw * PX / PX) * PX * (hash(y / sh | 0, 1, 1300) > 0.4 ? 1 : -1);
      ctx.drawImage(RC, 0, y, S, sh, Math.round(ax - c + off), Math.round(ay - c + y), S, sh);
    }
    ctx.restore();
  }
  /** Recorta no disco de raio r px (a quem chama cabe save/restore). */
  function clipDisc(ctx, ax, ay, r) { ctx.beginPath(); ctx.arc(ax, ay, Math.max(0.1, r), 0, TAU); ctx.clip(); }

  /** Onda escura: anel de células com bordas tremidas. */
  function drawWave(ctx, ax, ay, r, a, now, thick) {
    if (a <= 0.01 || r < 3) return;
    const b = new Batch(), h = new Batch(), c = new Batch(), th = thick || 4;
    ringCells(b, '#05030c', a * 0.9, ax, ay, r, th, 1.4, now * 2);
    ringCells(h, '#6a3aa8', a * 0.8, ax, ay, r + th * PX * 0.55, 1, 1.4, now * 2, 1);
    ringCells(c, '#c4244a', a * 0.7, ax, ay, r - th * PX * 0.6, 1, 1.4, now * 2 + 1, 2);
    ctx.save();
    b.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    h.flush(ctx); c.flush(ctx);
    ctx.restore();
  }
  /** Ondas quadradas de píxels ao redor de um ponto (a imagem se curva em quadrados). */
  function drawSquareRipples(ctx, x, y, o) {
    const a = o.a;
    if (a <= 0.01) return;
    const b = new Batch(), h = new Batch(), n = o.n || 5, now = o.t;
    for (let i = 0; i < n; i++) {
      const u = (now * (o.speed || 0.5) + i / n) % 1, r = (o.r0 + (o.r1 - o.r0) * u), al = a * (u < 0.15 ? u / 0.15 : 1) * (1 - u) * 1.1;
      const R = Math.round(r / PX), sq = Math.floor(R * 0.28);
      const put = (col, bb, px, py) => bb.add(col, al, x + px * PX, y + py * PX * (o.flat || 1), 1, 1);
      for (let k = -R + sq; k <= R - sq; k++) {
        for (const s of [-1, 1]) {
          put('#2a1650', b, k, s * R); put('#2a1650', b, s * R, k);
          if (!((k + i) & 1)) { put('#8a5ae0', h, k, s * (R - 1)); put('#8a5ae0', h, s * (R - 1), k); }
        }
      }
      for (let k = 0; k < sq; k++) for (const sx of [-1, 1]) for (const sy of [-1, 1]) put('#2a1650', b, sx * (R - sq + k), sy * (R - (sq - k)));
    }
    ctx.save();
    b.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    h.flush(ctx);
    ctx.restore();
  }
  /** A costura: linha horizontal em onda quadrada onde a fronteira se abre. */
  function drawSeam(ctx, cx, y, halfW, o) {
    if (o.a <= 0.01 || halfW < 8) return;
    const b = new Batch(), h = new Batch(), w = new Batch(), now = o.t, len = o.len == null ? 1 : o.len;
    const n = Math.round(halfW * 2 * len / PX), x0 = cx - halfW * len;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * PX, ph = Math.floor((x / PX + now * 14) / 5), yy = y + ((ph & 1) ? -PX : 0) + (hash(i >> 3, Math.floor(now * 12), 1400) > 0.9 ? PX : 0);
      const edge = Math.min(i, n - 1 - i) / Math.max(1, n * 0.12), fa = clamp(edge, 0, 1) * o.a;
      b.add('#6a1236', fa * 0.8, x, yy - PX, 1, 3);
      h.add('#ff4a6a', fa, x, yy, 1, 1);
      if (hash(i, Math.floor(now * 20), 1401) > 0.55) w.add('#ffe0e8', fa * 0.9, x, yy, 1, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx); h.flush(ctx); w.flush(ctx);
    ctx.restore();
    glow(ctx, cx, y, halfW * 0.8, [190, 40, 100], 0.12 * o.a * len);
  }

  /* ---------------- pixels soltos do reflexo ---------------- */
  /**
   * Estilhaços da imagem invertida: quadradinhos que se soltam da silhueta ao cruzar a fronteira, caem devagar e somem antes de
   * tocar o chão. pts = [{x, y, t0, life, vx, vy, s, c}] gerados por shardList().
   */
  function shardList(n, seed, t0, t1) {
    const out = [];
    for (let i = 0; i < n; i++) out.push({
      u: hash(i, 1, seed), v: hash(i, 2, seed), t0: lerp(t0, t1, hash(i, 3, seed)), life: 1.3 + hash(i, 4, seed) * 1.2,
      vx: (hash(i, 5, seed) - 0.5) * 36, vy: 10 + hash(i, 6, seed) * 34, s: hash(i, 7, seed) > 0.75 ? 3 : 2, c: hash(i, 8, seed) > 0.62 ? '#c4244a' : hash(i, 9, seed) > 0.4 ? '#8a5ae0' : '#2a1648'
    });
    return out;
  }
  /** pos(t) = { x, y, w, h } caixa do corpo no instante do desprendimento (px do mundo). */
  function drawShards(ctx, list, t, pos) {
    const b = new Batch(), h = new Batch();
    for (const p of list) {
      const e = t - p.t0;
      if (e < 0 || e > p.life) continue;
      const P = pos(p.t0);
      if (!P) continue;
      const f = e / p.life, x = P.x + (p.u - 0.5) * P.w + p.vx * e, y = P.y + p.v * P.h + p.vy * e * (0.6 + 0.4 * f) - 0.0;
      const al = (f < 0.1 ? f / 0.1 : 1) * (1 - f * f);
      (p.c === '#2a1648' ? b : h).add(p.c, al, x, y, p.s, p.s);
    }
    ctx.save();
    b.flush(ctx);
    ctx.globalCompositeOperation = 'lighter';
    h.flush(ctx);
    ctx.restore();
  }

  /* ---------------- rasterização em baixa resolução ---------------- */
  /** Desenha com `fn(g)` num canvas W×H células, limiariza o alfa (bordas sem serrilhado suave) e devolve com cor de borda. */
  function rast(W, H, fn, edgeCol, fillCol) {
    const c = mk(W, H), g = c.getContext('2d', { willReadFrequently: true });
    fn(g);
    const im = g.getImageData(0, 0, W, H), d = im.data;
    const al = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) al[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    const fc = fillCol || [14, 8, 24], ec = edgeCol || [140, 60, 190];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4;
      if (!al[i]) { d[o + 3] = 0; continue; }
      const edge = x === 0 || y === 0 || !al[i - 1] || !al[i - W];
      const col = edge ? ec : fc;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  const BLADE_CACHE = new Map();
  /**
   * As seis formas alongadas (três de cada lado) ao redor do corpo, abrindo-se de paralelas a um leque. open 0..1.
   * Devolve um canvas pequeno (centro no meio) para desenhar ampliado por PX*scale.
   */
  function bladesCanvas(open) {
    const key = Math.round(open * 24);
    if (BLADE_CACHE.has(key)) return BLADE_CACHE.get(key);
    const W = 176, H = 120, cx = W / 2, cy = 74, e = key / 24;
    const c = rast(W, H, g => {
      g.fillStyle = '#000';
      // corpo central
      g.beginPath(); g.ellipse(cx, cy, 15, 17, 0, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(cx, cy - 22, 9, 8, 0, 0, TAU); g.fill();
      const L = [58, 70, 52];
      for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
        // fechadas: quase verticais, para baixo; abertas: leque para cima e para os lados
        const aClosed = Math.PI / 2 + sd * (0.1 + i * 0.07), aOpen = sd < 0 ? Math.PI + 0.38 + i * 0.52 - 0.0 : -0.38 - i * 0.52;
        const ang = lerp(aClosed, aOpen, e), len = L[i] * (0.45 + 0.55 * e);
        const bx = cx + sd * 9, by = cy - 6 + i * 3, tx = bx + Math.cos(ang) * len, ty = by + Math.sin(ang) * len;
        const mx = bx + Math.cos(ang + sd * 0.16) * len * 0.55, my = by + Math.sin(ang + sd * 0.16) * len * 0.55;
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        g.beginPath();
        g.moveTo(bx - nx * 6, by - ny * 6);
        g.lineTo(mx - nx * 4.2, my - ny * 4.2);
        g.lineTo(tx, ty);
        g.lineTo(mx + nx * 3.6, my + ny * 3.6);
        g.lineTo(bx + nx * 6, by + ny * 6);
        g.closePath(); g.fill();
      }
    }, [214, 60, 120], [12, 4, 24]);
    BLADE_CACHE.set(key, { c, W, H, cx, cy });
    return BLADE_CACHE.get(key);
  }
  function drawBlades(ctx, x, y, o) {
    const B = bladesCanvas(o.open || 0), k = PX * o.scale;
    if (o.a <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a;
    ctx.drawImage(B.c, Math.round(x - B.cx * k), Math.round(y - B.cy * k), B.W * k, B.H * k);
    ctx.restore();
  }

  /* ---------------- corpo ---------------- */
  const BF = new Map();
  const REDB = 9;
  /** Lê o quadro do sprite: silhueta, marcas vermelhas em faixas (da cabeça às pontas), olhos e a caixa. */
  function bodyFrame(an, name, frame, dir) {
    const key = name + '|' + frame + '|' + (dir | 0) + '|' + (an.shiny ? 1 : 0);
    if (BF.has(key)) return BF.get(key);
    let out = null;
    try {
      const m = G.Sprites.animMeta(an.dex, name, an.shiny, an.form), sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
      if (m && sh && G.Sprites.sheetOk(sh)) {
        const W = m.w, H = m.h, raw = mk(W, H), rg = raw.getContext('2d', { willReadFrequently: true });
        rg.drawImage(sh.img, frame * m.w, Math.min(dir | 0, m.r - 1) * m.h, m.w, m.h, 0, 0, W, H);
        const d = rg.getImageData(0, 0, W, H).data;
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 120) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const bw = Math.max(1, x1 - x0 + 1), bh = Math.max(1, y1 - y0 + 1);
        const mkc = () => { const c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H); return { c, g, im, d: im.data }; };
        const sil = mkc(), shd = mkc(), red = [];
        for (let i = 0; i < REDB; i++) red.push(mkc());
        const set = (L, i, r, g, b, a) => { L.d[i] = r; L.d[i + 1] = g; L.d[i + 2] = b; L.d[i + 3] = a; };
        // pontos vermelhos: marcas do corpo; os dois do rosto são os olhos
        const reds = [];
        let ex = 0, ey = 0, en = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (d[i + 3] < 120) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const edge = (x === 0 || d[i - 4 + 3] < 120) || (y === 0 || d[i - W * 4 + 3] < 120);
          const v = (y - y0) / bh;
          if (edge) set(sil, i, 150, 70, 200, 255); else set(sil, i, 20 + 14 * (1 - v), 10 + 8 * (1 - v), 38 + 22 * (1 - v), 255);
          set(shd, i, 6, 3, 14, 255);
          if (r > 105 && g < 75 && b < 70) {
            reds.push([x, y]);
            if (y < y0 + bh * 0.3 && Math.abs(x - (x0 + bw / 2)) < bw * 0.2) { ex += x; ey += y; en++; }
          }
        }
        // olhos: a nuvem de vermelho do alto da cabeça; separa em esquerdo e direito
        let eyes = null;
        if (en >= 2) {
          const mx = ex / en, my = ey / en, L = [], R = [];
          for (const [x, y] of reds) if (y < y0 + bh * 0.3 && Math.abs(x - (x0 + bw / 2)) < bw * 0.2) (x < mx ? L : R).push([x, y]);
          const avg = A => A.length ? [A.reduce((s, p) => s + p[0], 0) / A.length + 0.5, A.reduce((s, p) => s + p[1], 0) / A.length + 0.5] : null;
          const l = avg(L), r = avg(R);
          eyes = l && r ? [l, r] : [[mx - 1.4, my + 0.5], [mx + 2.4, my + 0.5]];
        } else eyes = [[x0 + bw / 2 - 1.8, y0 + bh * 0.2], [x0 + bw / 2 + 1.8, y0 + bh * 0.2]];
        const hx = (eyes[0][0] + eyes[1][0]) / 2, hy = (eyes[0][1] + eyes[1][1]) / 2;
        let dmax = 1;
        for (const [x, y] of reds) dmax = Math.max(dmax, Math.hypot(x - hx, (y - hy) * 0.8));
        const cen = [];
        for (let i = 0; i < REDB; i++) cen.push([0, 0, 0]);
        for (const [x, y] of reds) {
          if (y < y0 + bh * 0.3 && Math.abs(x - hx) < 5) continue;                     // os olhos têm luz própria
          const dd = Math.hypot(x - hx, (y - hy) * 0.8) / dmax, bi = Math.min(REDB - 1, Math.floor(dd * REDB)), L = red[bi], i = (y * W + x) * 4;
          set(L, i, 255, 70, 84, 255);
          cen[bi][0] += x + 0.5; cen[bi][1] += y + 0.5; cen[bi][2]++;
        }
        [sil, shd].concat(red).forEach(L => L.g.putImageData(L.im, 0, 0));
        out = { W, H, m, raw, sil: sil.c, shd: shd.c, red: red.map(r => r.c), cen: cen.map(c => (c[2] ? [c[0] / c[2], c[1] / c[2], c[2]] : null)), x0, y0, x1, y1, bw, bh, eyes, head: [hx, hy] };
      }
    } catch (e) { out = null; }
    if (out) BF.set(key, out);
    return out;
  }
  /** Posição de tela (px) do ponto (u,v) em células do quadro, quando o corpo está ancorado em (x,y). */
  function bodyAt(F, x, y, k, u, v) { return [x - F.m.ax * k + u * k, y - F.m.ay * k + v * k]; }
  /**
   * Corpo atravessando a fronteira em tiras. o: { an, name, frame, dir, scale, plane (y do mundo da fronteira), band (px: largura da
   * transição), real (0..1: força o resultado real), sil (opacidade da silhueta acima), flash, now, jit, glowK }.
   * Acima da fronteira: silhueta escura; abaixo: sprite real; em cima da fronteira: tiras deslocadas (ondas quadradas).
   */
  function drawBodyCross(ctx, x, y, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F) return false;
    const k = PX * o.scale, dx = Math.round(x - F.m.ax * k), dy = Math.round(y - F.m.ay * k), rows = 2, band = o.band || 10 * k;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const real = o.real == null ? 0 : o.real, silA = o.sil == null ? 1 : o.sil;
    const hit = new Batch();
    for (let j = 0; j < F.H; j += rows) {
      if (j + rows <= F.y0 - 1 || j > F.y1 + 1) continue;
      const yc = dy + (j + rows / 2) * k;
      let p = clamp((yc - o.plane) / band + 0.5, 0, 1);
      p = Math.max(p, real);
      // atraso por tira: a fronteira não é reta (cada trecho entra num instante)
      if (o.plane < 1e8 && real < 1) p = clamp(p + (hash(j, 7, 1500) - 0.5) * 0.35 * Math.sin(p * Math.PI), 0, 1);
      const near = Math.sin(p * Math.PI);                                         // 0 nas pontas, 1 no meio da transição
      let off = 0;
      if (near > 0.08 && o.jit) off = Math.round((hash(j, Math.floor((o.now || 0) * 16), 1501) - 0.5) * 6 * near) * k;
      if (o.part !== 'real' && p < 0.999 && silA > 0.01) { ctx.globalAlpha = (1 - p) * silA; ctx.drawImage(F.sil, 0, j, F.W, rows, dx + off, dy + j * k, F.W * k, rows * k); }
      if (o.part !== 'sil' && p > 0.001) { ctx.globalAlpha = p; ctx.drawImage(F.raw, 0, j, F.W, rows, dx + off, dy + j * k, F.W * k, rows * k); }
      if (o.part !== 'sil' && near > 0.25) hit.add(hash(j, 3, 1502) > 0.5 ? '#ffd6e6' : '#b070ff', 0.7 * near, dx + F.x0 * k + off, dy + j * k, Math.max(1, Math.round(F.bw * k / PX)), 1);
    }
    ctx.globalAlpha = 1;
    if (o.part !== 'sil' && o.flash > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(o.flash, 0, 1) * 0.5; ctx.drawImage(F.sil, dx, dy, F.W * k, F.H * k); }
    ctx.restore();
    if (o.part !== 'sil' && o.plane < 1e8 && real < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // só uma linha fina de luz por tira em transição (a borda da tira)
      hit.flush(ctx);
      ctx.restore();
    }
    return true;
  }
  /** Silhueta escura inteira (a sombra do lado de lá), com tom e opacidade. */
  function drawSilhouette(ctx, x, y, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F) return false;
    const k = PX * o.scale, dx = Math.round(x - F.m.ax * k), dy = Math.round(y - F.m.ay * k);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a;
    ctx.drawImage(F.sil, dx, dy, F.W * k, F.H * k);
    ctx.restore();
    return true;
  }
  /** Marcas vermelhas acesas em faixas (0 = cabeça … REDB-1 = pontas). lit[i] = brilho 0..1.4. */
  function drawMarks(ctx, x, y, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F) return false;
    const k = PX * o.scale, dx = Math.round(x - F.m.ax * k), dy = Math.round(y - F.m.ay * k);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < REDB; i++) {
      const v = o.lit[i];
      if (v <= 0.02) continue;
      ctx.globalAlpha = clamp(v, 0, 1) * 0.9;
      ctx.drawImage(F.red[i], dx, dy, F.W * k, F.H * k);
      if (F.cen[i]) glow(ctx, dx + F.cen[i][0] * k, dy + F.cen[i][1] * k, 7 * k * (F.cen[i][2] > 6 ? 1.3 : 1), [255, 40, 70], 0.32 * clamp(v, 0, 1.2));
    }
    ctx.restore();
    return true;
  }
  let PT = null;
  /** Pulsação roxa que percorre o corpo (u 0..1 da cabeça às pontas). */
  function drawPulse(ctx, x, y, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F || o.a <= 0.01) return false;
    const k = PX * o.scale, dx = Math.round(x - F.m.ax * k), dy = Math.round(y - F.m.ay * k);
    if (!PT || PT.width !== F.W || PT.height !== F.H) PT = mk(F.W, F.H);
    const T = PT, g = T.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, F.W, F.H);
    g.drawImage(F.raw, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#b070ff'; g.fillRect(0, 0, F.W, F.H);
    // banda que se move de cima para baixo
    g.globalCompositeOperation = 'destination-in';
    const yy = F.y0 + (F.y1 - F.y0) * o.u, gr = g.createLinearGradient(0, yy - 14, 0, yy + 14);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, F.W, F.H);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(o.a, 0, 1) * 0.8;
    ctx.drawImage(T, dx, dy, F.W * k, F.H * k);
    ctx.restore();
    return true;
  }
  /** Olhos: dois pontos vermelhos; flare = clarão. a 0..1. */
  function drawEyes(ctx, x, y, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F || o.a <= 0.01) return false;
    const k = PX * o.scale, dx = x - F.m.ax * k, dy = y - F.m.ay * k, al = clamp(o.a, 0, 1), fl = o.flare || 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of F.eyes) {
      const ex = dx + e[0] * k, ey = dy + e[1] * k;
      glow(ctx, ex, ey, (7 + 22 * fl) * k, [255, 36, 60], 0.55 * al + 0.35 * fl);
      ctx.fillStyle = `rgba(255,${Math.round(60 + 160 * fl)},${Math.round(70 + 150 * fl)},${al})`;
      const s = Math.max(PX, Math.round(1.1 * k / PX) * PX);
      ctx.fillRect(Math.round(ex - s / 2), Math.round(ey - s / 2), s, s);
      if (fl > 0.05) {
        const b = new Batch();
        for (let i = -9; i <= 9; i++) b.add('#ff8090', fl * (1 - Math.abs(i) / 10) * al, ex + i * PX * 1.4, ey, 1, 1);
        b.flush(ctx);
      }
    }
    ctx.restore();
    return true;
  }
  /** Sombra enorme no piso: a silhueta achatada. (x, yFloor) = centro sob o corpo. */
  function drawBodyShadow(ctx, x, yFloor, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F || o.a <= 0.01) return false;
    const k = PX * o.scale, sq = o.sq == null ? 0.34 : o.sq;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a;
    ctx.translate(Math.round(x), Math.round(yFloor));
    ctx.scale(1, sq);
    ctx.drawImage(F.shd, Math.round(-(F.x0 + F.bw / 2) * k), Math.round(-(F.y0 + F.bh * 0.5) * k), F.W * k, F.H * k);
    ctx.restore();
    // penumbra
    ctx.save(); ctx.globalAlpha = o.a * 0.35; ctx.fillStyle = '#04020a';
    ctx.beginPath(); ctx.ellipse(x, yFloor, F.bw * k * 0.36, F.bw * k * 0.36 * sq, 0, 0, TAU); ctx.fill(); ctx.restore();
    return true;
  }
  /** Reflexo do corpo no piso de espelho: a imagem de cabeça para baixo, desvanecendo para baixo. */
  function drawBodyRefl(ctx, x, yMirror, o) {
    const F = bodyFrame(o.an, o.name, o.frame, o.dir);
    if (!F || o.a <= 0.01) return false;
    const k = PX * o.scale;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = o.a;
    ctx.translate(Math.round(x), Math.round(yMirror));
    ctx.scale(1, -1);
    ctx.drawImage(F.raw, Math.round(-F.m.ax * k), Math.round(-F.m.ay * k), F.W * k, F.H * k);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(90,30,130,0.5)';
    ctx.fillRect(-F.W * k, -F.H * k, F.W * k * 2, F.H * k * 2);
    ctx.restore();
    return true;
  }
  function bodyInfo(an, name, frame, dir) {
    const F = bodyFrame(an, name, frame, dir);
    return F ? { ax: F.m.ax, ay: F.m.ay, y0: F.y0, y1: F.y1, x0: F.x0, x1: F.x1, bw: F.bw, bh: F.bh, W: F.W, H: F.H, eyes: F.eyes, head: F.head } : null;
  }

  /* ---------------- sombra independente do jogador ---------------- */
  const PS = new Map();
  /** Silhueta do quadro atual do jogador (para a sombra). */
  function playerSil(pl) {
    const an = pl.anim;
    if (!an) return null;
    const key = pl.dex + '|' + (an.form || '') + '|' + an.cur + '|' + an.frame + '|' + an.dir + '|' + (an.shiny ? 1 : 0);
    if (PS.has(key)) return PS.get(key);
    let out = null;
    try {
      const m = G.Sprites.animMeta(pl.dex, an.cur, an.shiny, an.form), sh = G.Sprites.sheet(pl.dex, an.cur, an.shiny, an.form);
      if (m && sh && G.Sprites.sheetOk(sh)) {
        const W = m.w, H = m.h, c = mk(W, H), g = c.getContext('2d');
        g.drawImage(sh.img, Math.min(an.frame, m.n - 1) * m.w, Math.min(an.dir, m.r - 1) * m.h, m.w, m.h, 0, 0, W, H);
        const c2 = mk(W, H), g2 = c2.getContext('2d');
        g2.drawImage(c, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
        g2.globalCompositeOperation = 'source-in';
        g2.fillStyle = '#6a4aa8'; g2.fillRect(0, 0, W, H);
        out = { c, c2, m };
      }
    } catch (e) { out = null; }
    if (out) { if (PS.size > 40) PS.clear(); PS.set(key, out); }
    return out;
  }
  /**
   * Sombra do jogador como silhueta deitada. (fx, fy) = pés; ang = direção em que se estende (rad, 0 = direita, y para baixo),
   * len = quanto (0 = ellipse normal… 1 = longa), a = opacidade. off = deslocamento do ponto de contato (px).
   */
  function drawPlayerShadow(ctx, pl, fx, fy, o) {
    const S = playerSil(pl);
    const a = o.a == null ? 0.4 : o.a;
    const rx = 8 * PX * (pl.anim ? pl.anim.scale || 1 : 1) * (G.Sprites.metaOf ? 1 : 1);
    if (!S || o.len < 0.02) {
      ctx.save(); ctx.fillStyle = `rgba(0,0,0,${(0.34 * (a / 0.4)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(fx + (o.ox || 0), fy + (o.oy || 0), rx, rx * 0.42, 0, 0, TAU); ctx.fill(); ctx.restore();
      return;
    }
    const k = PX * (pl.anim.scale || 1), m = S.m, ca = Math.cos(o.ang), sa = Math.sin(o.ang), L = o.len * 1.15;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(fx + (o.ox || 0)), Math.round(fy + (o.oy || 0)));
    // a "altura" do sprite vira o comprimento da sombra (direção ang) e a largura fica de lado, achatada pela perspectiva
    ctx.transform(-sa * 0.9, ca * 0.56, -ca * L, -sa * 0.62 * L, 0, 0);
    // borda clara (a sombra sobre o piso escuro precisa ser lida) e corpo preto por cima
    ctx.globalAlpha = a * 0.75;
    ctx.drawImage(S.c2, Math.round(-m.ax * k - PX), Math.round(-m.ay * k - PX), m.w * k, m.h * k);
    ctx.globalAlpha = Math.min(1, a * 2.2);
    ctx.drawImage(S.c, Math.round(-m.ax * k), Math.round(-m.ay * k), m.w * k, m.h * k);
    ctx.restore();
    // ponto de contato
    ctx.save(); ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#04020a';
    ctx.beginPath(); ctx.ellipse(fx + (o.ox || 0), fy + (o.oy || 0), rx * 0.8, rx * 0.34, 0, 0, TAU); ctx.fill(); ctx.restore();
  }

  /* ---------------- partículas e gradação ---------------- */
  /** Poeira escura parada no ar (cintila em violeta e carmesim). */
  function drawMotes(ctx, ax, ay, ts, o) {
    const b = new Batch(), n = Math.round(40 * (o.dens == null ? 1 : o.dens));
    for (let i = 0; i < n; i++) {
      const hx = hash(i, 1, 1601), hy = hash(i, 2, 1601), sp = 0.3 + hash(i, 3, 1601), ph = o.now * 0.05 * sp * (o.mov == null ? 1 : o.mov);
      const x = ax + (hx * 2 - 1) * 22 * ts + Math.sin(o.now * 0.2 * (o.mov == null ? 1 : o.mov) + i) * 6, y = ay + (((hy + ph) % 1) * 2 - 1) * 13 * ts;
      b.add(i % 4 ? '#8a6ad0' : '#d03a66', o.a * (0.2 + 0.5 * hash(i, 4, 1601)), x, y, 1, 1);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
  }
  function drawSparks(ctx, cx, cy, o) {
    const age = o.age;
    if (age < 0 || age > o.life) return;
    const b = new Batch(), f = 1 - age / o.life;
    for (let i = 0; i < o.n; i++) {
      const th = hash(i, o.seed, 1701) * TAU, v = (0.35 + hash(i, o.seed, 1702) * 0.65) * o.v;
      b.add(hash(i, o.seed, 1703) > 0.5 ? (o.col || '#c4244a') : (o.col2 || '#b070ff'), f, cx + Math.cos(th) * v * age, cy + Math.sin(th) * v * age * (o.flat || 1) + 0.5 * (o.g || 0) * age * age, 1, 1);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
  }
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (o.cold > 0.01) { ctx.globalAlpha = o.cold; ctx.fillStyle = '#10061e'; ctx.fillRect(0, 0, w, h); }
    if (o.vign > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      g.addColorStop(0, 'rgba(6,2,12,0)'); g.addColorStop(1, `rgba(6,2,12,${o.vign.toFixed(3)})`);
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(o.flash, 0, 1); ctx.fillStyle = o.flashCol || '#5a2a6a'; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
  }

  return {
    glow, lineCells, ringCells, drawLines, drawReflSky, clipDisc, drawWave, drawSquareRipples, drawSeam, shardList, drawShards,
    drawBlades, bodyFrame, bodyAt, drawBodyCross, drawSilhouette, drawMarks, drawPulse, drawEyes, drawBodyShadow, drawBodyRefl, bodyInfo,
    drawPlayerShadow, drawMotes, drawSparks, drawGrade, smooth, sn, REDB
  };
})();
