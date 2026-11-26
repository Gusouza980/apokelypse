/* ============ palkia-fx2.js — efeitos dinâmicos da entrada do Palkia ============
 * Tudo aqui é função de parâmetros que o rift-boss.js calcula a partir de `intro.t`:
 *   - as JANELAS: cada quadro uma paisagem é amostrada da textura (palkia-fx.js) píxel a píxel, com zoom, "pinça"
 *     (a imagem se comprime em volta de um ponto), abertura (a janela se fecha em torno dele), dobra de mapa (tiras que
 *     se acordeonam) e inclinação; o contorno é um risco fino de luz azul;
 *   - as LINHAS do espaço: curvas de poucos píxeis que crescem no ar;
 *   - o brilho das placas do piso (máscara radial sobre a máscara de brilho), a faixa azul da borda e o círculo central;
 *   - as silhuetas, as pérolas dos ombros (lidas dos píxeis do sprite), anéis, faíscas e a gradação de cor;
 *   - as quatro pedras de cobertura.
 * O cenário estático está em palkia-fx.js.
 */
G.PalkiaFX2 = (() => {
  const FX = G.PalkiaFX;
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash, rng, vnoise, fbm, mk, hexPk, bay, toCanvas, pal, Batch, bump, sn, CPT, WC, HC, HZ } = FX;

  /* ---------------- janelas ---------------- */
  const WMAX = 128, HMAX = 196;
  let IMG = null, B32 = null;
  const WCV = {};                                         // um canvas por paisagem: se nada mudou, não recalcula
  function ensureBuf() {
    if (IMG) return;
    IMG = new ImageData(WMAX, HMAX);
    B32 = new Uint32Array(IMG.data.buffer);
  }
  function winCv(land) {
    let c = WCV[land];
    if (!c) { c = WCV[land] = { cv: mk(WMAX, HMAX), key: '' }; c.g = c.cv.getContext('2d'); }
    return c;
  }
  /** Calcula a imagem da janela (Wd×Hd células). Devolve o canvas (ou null se a textura ainda não existe). */
  function renderWindow(w, Wd, Hd) {
    const T = FX.texOf(w.land);
    if (!T) return null;
    const C = winCv(w.land);
    const key = [Wd, Hd, w.zoom, w.fu, w.fv, w.panx, w.pany, w.pinch, w.pfu, w.pfv, w.lum, w.tint ? w.tint.join() : '', Math.floor((w.now || 0) * 8)].join('|');
    if (C.key === key) return C.cv;
    C.key = key;
    ensureBuf();
    const a = T.a, tw = T.w, th = T.h, r = T.r, x0 = T.x0, y0 = T.y0;
    const zoom = w.zoom || 1, fu = w.fu == null ? 0.5 : w.fu, fv = w.fv == null ? HZ / HC : w.fv;
    const panx = w.panx || 0, pany = w.pany || 0, pinch = w.pinch || 0;
    const pfu = w.pfu == null ? fu : w.pfu, pfv = w.pfv == null ? fv : w.pfv;
    const lum = w.lum == null ? 1 : w.lum, now = w.now || 0;
    const tr = w.tint ? w.tint[0] : 1, tg = w.tint ? w.tint[1] : 1, tb = w.tint ? w.tint[2] : 1;
    const plain = lum > 0.999 && !w.tint;
    const iz = 1 / zoom;
    for (let j = 0; j < Hd; j++) {
      const v = (j + 0.5) / Hd, row = j * WMAX;
      for (let i = 0; i < Wd; i++) {
        const u = (i + 0.5) / Wd;
        let su = u, sv = v;
        if (pinch > 0.001) {
          const du = u - pfu, dv = v - pfv, q = pinch * Math.exp(-(du * du / 0.09 + dv * dv / 0.12));
          su = pfu + du * (1 + 2.6 * q); sv = pfv + dv * (1 + 1.4 * q);
        }
        const X = ((su - fu) * iz + fu + panx) * WC, Y = ((sv - fv) * iz + fv + pany) * HC;
        let tx = ((X - x0) * r) | 0, ty = ((Y - y0) * r) | 0;
        tx = tx < 0 ? 0 : tx >= tw ? tw - 1 : tx;
        ty = ty < 0 ? 0 : ty >= th ? th - 1 : ty;
        const px = a[ty * tw + tx];
        if (plain && (px >>> 24) === 255) { B32[row + i] = px; continue; }
        let R = px & 255, Gc = (px >> 8) & 255, B = (px >> 16) & 255, L = lum;
        if ((px >>> 24) === 254) L *= 0.62 + 0.38 * Math.sin(now * 3.1 + (tx * 7 + ty * 13) * 0.37);
        R = clamp(R * L * tr, 0, 255) | 0; Gc = clamp(Gc * L * tg, 0, 255) | 0; B = clamp(B * L * tb, 0, 255) | 0;
        B32[row + i] = (255 << 24) | (B << 16) | (Gc << 8) | R;
      }
    }
    C.g.putImageData(IMG, 0, 0, 0, 0, Wd, Hd);
    return C.cv;
  }

  /** Risca de luz numa linha de células (a1→a2, em px) com um Batch. */
  function cellLine(b, col, al, x1, y1, x2, y2) {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / PX));
    for (let i = 0; i <= n; i++) b.add(col, al, x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, 1, 1);
  }

  /** Desenha uma janela. w: { land, x, y (centro, px), s (escala), o (abertura 0..1), fu, fv, zoom, panx, pany, pinch, pfu, pfv,
   *  fold 0..1, skew -0.5..0.5, lum, tint, a, edge 0..1 (brilho do contorno), now, sil { an, name, frame, u, v, sc, a, tear } } */
  function drawWindow(ctx, w) {
    const s = w.s == null ? 1 : w.s;
    const Wd = clamp(Math.round(WC * s), 6, WMAX), Hd = clamp(Math.round(HC * s), 10, HMAX);
    const o = w.o == null ? 1 : w.o, al = w.a == null ? 1 : w.a;
    if (o <= 0.01 || al <= 0.01) return;
    const BCV = renderWindow(w, Wd, Hd);
    if (!BCV) return;
    const dx = sn(w.x - Wd * PX / 2), dy = sn(w.y - Hd * PX / 2), fu = w.fu == null ? 0.5 : w.fu, fv = w.fv == null ? HZ / HC : w.fv;
    const fold = w.fold || 0, skew = w.skew || 0, N = fold > 0.01 || Math.abs(skew) > 0.01 ? Math.max(6, Math.round(Wd / 6)) : 1;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = al;
    // abertura: o retângulo visível encolhe em torno do ponto (fu, fv) da janela
    const cw = Wd * o * PX, ch = Hd * o * PX;
    const cx0 = dx + (fu * Wd) * PX - fu * cw, cy0 = dy + (fv * Hd) * PX - fv * ch;
    if (o < 0.999) { ctx.beginPath(); ctx.rect(cx0, cy0, cw, ch); ctx.clip(); }
    const geo = [];
    if (N === 1) {
      ctx.drawImage(BCV, 0, 0, Wd, Hd, dx, dy, Wd * PX, Hd * PX);
      geo.push({ x: dx, w: Wd * PX, y: dy, h: Hd * PX });
    } else {
      // tiras: a janela vira um mapa dobrado (acordeão) e/ou um plano inclinado
      const strips = [];
      let tot = 0;
      for (let i = 0; i < N; i++) {
        const sx0 = Math.round(i * Wd / N), sx1 = Math.round((i + 1) * Wd / N), odd = i & 1;
        const dw = (sx1 - sx0) * PX * (1 - 0.5 * fold * (odd ? 1 : 0.42));
        strips.push({ sx0, sx1, dw, odd });
        tot += dw;
      }
      let x = dx + Wd * PX / 2 - tot / 2;
      for (let i = 0; i < N; i++) {
        const st = strips[i], mid = (i + 0.5) / N - 0.5;
        let hh = Hd * PX * (1 + skew * mid * 2) * (1 - (st.odd ? 0.17 : 0.03) * fold);
        const yy = dy + Hd * PX / 2 - hh / 2 + (st.odd ? -4 * fold * PX : 0) * 0 + skew * mid * 0;
        ctx.drawImage(BCV, st.sx0, 0, st.sx1 - st.sx0, Hd, x, yy, st.dw, hh);
        if (fold > 0.02) {
          ctx.globalAlpha = al * (st.odd ? 0.34 : 0.1) * fold;
          ctx.fillStyle = st.odd ? '#0a0624' : '#cfe8ff';
          ctx.fillRect(x, yy, st.dw, hh);
          ctx.globalAlpha = al;
        }
        geo.push({ x, w: st.dw, y: yy, h: hh });
        x += st.dw;
      }
    }
    // silhueta de Palkia dentro da janela (cortada pelo retângulo)
    if (w.sil && w.sil.a > 0.01 && w.sil.an) {
      const q = w.sil, S = silOf(q.an, q.name || 'Idle', q.frame || 0, q.sc, '#1c0f40', '#c8a8ff');
      if (S) {
        const P = S.P, bx = dx + q.u * Wd * PX, by = dy + q.v * Hd * PX;
        const x0 = Math.round((bx - P.ax) / PX) * PX, y0 = Math.round((by - P.ay) / PX) * PX;
        const band = 4 * P.kk, nb = Math.ceil(P.H / band), now = w.now || 0;
        ctx.save();
        ctx.beginPath(); ctx.rect(dx, dy, Wd * PX, Hd * PX); ctx.clip();
        for (let i = 0; i < nb; i++) {
          const sy = i * band, hgt = Math.min(band, P.H - sy);
          let off = 0;
          if (q.tear > 0 && hash(i, Math.floor(now * 8), 5) > 0.5) off = Math.round((hash(i, Math.floor(now * 8) + 3, 6) - 0.5) * 2 * q.tear) * P.kk;
          ctx.globalAlpha = al * q.a * (q.fillA == null ? 0.92 : q.fillA);
          ctx.drawImage(S.f, 0, sy, P.W, hgt, x0 + off, y0 + sy, P.W, hgt);
          ctx.globalAlpha = al * q.a * (q.edgeA == null ? 0.7 : q.edgeA);
          ctx.drawImage(S.e, 0, sy, P.W, hgt, x0 + off, y0 + sy, P.W, hgt);
        }
        ctx.restore();
      }
    }
    // contorno de luz (um risco de uma célula) e um halo curto
    const eg = w.edge == null ? 0.7 : w.edge;
    if (eg > 0.01) {
      const b = new Batch(), halo = new Batch();
      const core = '#c6e8ff', glow = '#5a9cff';
      if (N === 1 || o < 0.999) {
        const x1 = cx0, y1 = cy0, x2 = cx0 + cw - PX, y2 = cy0 + ch - PX;
        for (let k = 2; k >= 1; k--) {
          halo.add(glow, eg * 0.28 / k, x1 - k * PX, y1 - k * PX, (cw / PX) + 2 * k, 1);
          halo.add(glow, eg * 0.28 / k, x1 - k * PX, y2 + k * PX, (cw / PX) + 2 * k, 1);
          halo.add(glow, eg * 0.28 / k, x1 - k * PX, y1 - k * PX, 1, (ch / PX) + 2 * k);
          halo.add(glow, eg * 0.28 / k, x2 + k * PX, y1 - k * PX, 1, (ch / PX) + 2 * k);
        }
        b.add(core, eg, x1, y1, cw / PX, 1); b.add(core, eg, x1, y2, cw / PX, 1);
        b.add(core, eg, x1, y1, 1, ch / PX); b.add(core, eg, x2, y1, 1, ch / PX);
      } else {
        for (let i = 0; i < geo.length; i++) {
          const g = geo[i];
          cellLine(b, core, eg, g.x, g.y, g.x + g.w, g.y);
          cellLine(b, core, eg, g.x, g.y + g.h - PX, g.x + g.w, g.y + g.h - PX);
          if (i === 0 || i === geo.length - 1 || fold > 0.2) cellLine(b, i & 1 ? glow : core, eg * (i === 0 || i === geo.length - 1 ? 1 : 0.5), i === geo.length - 1 ? g.x + g.w - PX : g.x, g.y, i === geo.length - 1 ? g.x + g.w - PX : g.x, g.y + g.h);
        }
      }
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      halo.flush(ctx); b.flush(ctx);
      ctx.restore();
      return;
    }
    ctx.restore();
  }

  /* ---------------- silhuetas e poses ---------------- */
  const GH = new Map();
  function poseCanvas(an, name, frame, scale) {
    const sc = Math.round(scale * 20) / 20;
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
    const sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
    if (sh && G.Sprites.sheetOk(sh)) GH.set(key, r);
    return r;
  }
  function setPose(a, name, frame) {
    if (!a) return;
    if (a._pkName !== name) { a.play(name, { hold: true }); a._pkName = name; }
    a.once = true; a.hold = true; a.frame = frame; a.t = 0; a.done = true; a.dir = 0;
  }
  const SIL = new Map();
  function silOf(an, name, frame, scale, fill, edge) {
    const sc = Math.round(scale * 20) / 20, key = name + '|' + frame + '|' + sc + '|' + fill + '|' + edge + '|' + (an.shiny ? 1 : 0);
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

  /** Pérolas dos ombros (px do quadro): grupos de píxeis laranja/vermelhos fora do eixo central. Fallback fixo. */
  const PEARLS = new Map();
  function pearlsOf(an, name, frame) {
    const key = name + '|' + frame + '|' + (an.shiny ? 1 : 0);
    if (PEARLS.has(key)) return PEARLS.get(key);
    let out = null;
    try {
      const m = G.Sprites.animMeta(an.dex, name, an.shiny, an.form), sh = G.Sprites.sheet(an.dex, name, an.shiny, an.form);
      if (m && sh && G.Sprites.sheetOk(sh)) {
        const c = mk(m.w, m.h), g = c.getContext('2d');
        g.drawImage(sh.img, frame * m.w, 0, m.w, m.h, 0, 0, m.w, m.h);
        const d = g.getImageData(0, 0, m.w, m.h).data, W = m.w, H = m.h, seen = new Uint8Array(W * H), comps = [];
        const hit = (x, y) => { const i = (y * W + x) * 4; return d[i + 3] > 200 && d[i] > 190 && d[i + 1] < 150 && d[i + 2] < 110; };
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (seen[y * W + x] || !hit(x, y)) continue;
          const st = [[x, y]]; seen[y * W + x] = 1;
          let sx = 0, sy = 0, n = 0;
          while (st.length) {
            const [px, py] = st.pop(); sx += px; sy += py; n++;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
              const qx = px + dx, qy = py + dy;
              if (qx < 0 || qy < 0 || qx >= W || qy >= H || seen[qy * W + qx] || !hit(qx, qy)) continue;
              seen[qy * W + qx] = 1; st.push([qx, qy]);
            }
          }
          if (n >= 4) comps.push({ x: sx / n + 0.5, y: sy / n + 0.5, n });
        }
        comps.sort((a, b) => b.n - a.n);
        const two = comps.slice(0, 2).sort((a, b) => a.x - b.x);
        if (two.length) out = two;
      }
    } catch (e) { out = null; }
    if (out) { PEARLS.set(key, out); return out; }
    return [{ x: 14.5, y: 24.5, n: 0 }, { x: 55.5, y: 24.5, n: 0 }];
  }
  /** Brilho nas pérolas: `l` (esquerda, azul) e `r` (direita, rosa) de 0 a 1. */
  function drawPearls(ctx, x, y, o) {
    const m = G.Sprites.animMeta(o.an.dex, o.name, o.an.shiny, o.an.form);
    if (!m) return;
    const kk = PX * o.scale, pr = pearlsOf(o.an, o.name, o.frame);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    pr.forEach((p, i) => {
      const k = i === 0 ? o.l : o.r;
      if (!(k > 0.01) || (pr.length === 1 && i === 0 && p.x > m.ax && o.r > o.l)) return;
      const px = x + (p.x - m.ax) * kk, py = y + (p.y - m.ay) * kk;
      const left = pr.length === 1 ? p.x < m.ax : i === 0;
      const c0 = left ? '170,215,255' : '255,170,225', c1 = left ? '70,130,255' : '230,80,190';
      const rad = (5 + 10 * k) * kk, g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, `rgba(255,255,255,${(0.95 * k).toFixed(3)})`);
      g.addColorStop(0.25, `rgba(${c0},${(0.7 * k).toFixed(3)})`);
      g.addColorStop(1, `rgba(${c1},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, TAU); ctx.fill();
      // quatro raios curtos em cruz
      if (k > 0.35) {
        const b = new Batch(), ln = Math.round((5 + 12 * k) * kk / PX);
        for (let q = 1; q <= ln; q++) {
          const a = (1 - q / ln) * k * 0.85;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.add(left ? '#cfe6ff' : '#ffd0f0', a, px + dx * q * PX, py + dy * q * PX, 1, 1);
        }
        b.flush(ctx);
      }
    });
    ctx.restore();
  }

  /* ---------------- linhas de luz no ar ---------------- */
  /** Amostra uma curva e põe células (cada uma de PX) no Batch. fn(t)→[x,y]; só entre tA e tB. dash: 0..1 de lacunas. */
  function plot(b, fn, n, tA, tB, col, al, seed, dash) {
    if (tB <= tA || al <= 0.01) return;
    let last = '';
    for (let i = 0; i <= n; i++) {
      const t = lerp(tA, tB, i / n), p = fn(t), cx = Math.round(p[0] / PX), cy = Math.round(p[1] / PX), key = cx + ',' + cy;
      if (key === last) continue;
      last = key;
      if (dash && hash(cx, cy, seed) < dash) continue;
      b.add(col, al, cx * PX, cy * PX, 1, 1);
    }
  }
  /** Uma curva quadrática com um risco duplo: o núcleo, um fio paralelo e uma cabeça brilhante que corre. */
  function drawCurve(ctx, c, now) {
    const a = c.a == null ? 1 : c.a;
    if (a <= 0.01 || c.t1 <= c.t0) return;
    const fn = c.fn || (t => {
      const u = 1 - t;
      return [u * u * c.p0[0] + 2 * u * t * c.pc[0] + t * t * c.p1[0], u * u * c.p0[1] + 2 * u * t * c.pc[1] + t * t * c.p1[1]];
    });
    const len = c.len || 400, n = Math.max(24, Math.ceil(len / (PX * 0.9)));
    const b = new Batch(), halo = new Batch();
    plot(halo, fn, n, c.t0, c.t1, '#3a70ff', a * 0.5, 11, 0);
    // o halo é 1 célula mais gordo: desloca em ±1 célula
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) plot(halo, u => { const p = fn(u); return [p[0] + sx * PX, p[1] + sy * PX]; }, n, c.t0, c.t1, '#3a70ff', a * 0.2, 14, 0.25);
    plot(b, fn, n, c.t0, c.t1, c.col || '#cfeaff', a, 12, 0);
    if (c.twin) plot(b, t => { const p = fn(t), q = fn(Math.min(1, t + 0.01)); const dx = q[1] - p[1], dy = p[0] - q[0], l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * c.twin * PX, p[1] + dy / l * c.twin * PX]; }, n, c.t0, c.t1, '#6aa8ff', a * 0.45, 13, 0.35);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    halo.flush(ctx); b.flush(ctx);
    // cabeça que corre e fagulhas ao longo
    if (c.head != null) {
      const h = fn(clamp(c.head, 0, 1)), hb = new Batch();
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const d = Math.hypot(i, j); if (d < 3.2) hb.add(d < 1.2 ? '#ffffff' : '#9bd2ff', a * (1 - d / 3.4), h[0] + i * PX, h[1] + j * PX, 1, 1); }
      hb.flush(ctx);
    }
    ctx.restore();
  }

  /* ---------------- anéis e pulsos no chão ---------------- */
  /** Anel de células: r (px), w (px), a (0..1), col. Perfil suave nas bordas. */
  function drawRingCells(ctx, cx, cy, r, w, a, col, col2) {
    if (a <= 0.01 || r <= 0) return;
    const b = new Batch(), n = Math.max(16, Math.ceil(TAU * r / PX)), wc = Math.max(1, Math.round(w / PX));
    const cam = G.Camera, x0 = cam.left() - 12, y0 = cam.top() - 12, x1 = cam.left() + cam.w + 12, y1 = cam.top() + cam.h + 12;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU, ca = Math.cos(th), sa = Math.sin(th);
      for (let k = 0; k < wc; k++) {
        const rr = r + (k - (wc - 1) / 2) * PX, x = cx + ca * rr, y = cy + sa * rr;
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const e = 1 - Math.abs(k - (wc - 1) / 2) / (wc / 2 + 0.01);
        b.add(e > 0.6 ? (col2 || '#f0f8ff') : (col || '#7fbfff'), a * (0.35 + 0.65 * e), x, y, 1, 1);
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }

  /** Brilho das placas do piso: máscara radial sobre o brilho pré-pronto. stops: [[r em tiles, alfa], ...] crescente. */
  let GM = null;
  function drawFloorGlow(ctx, ax, ay, ts, o) {
    const GL = FX.glowOf();
    if (!GL || o.a <= 0.01) return;
    if (!GM) GM = mk(FX.GLW, FX.GLW);
    const g = GM.getContext('2d'), W = FX.GLW, R = FX.R_P * CPT;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, W);
    g.drawImage(GL, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, R + 8);
    for (const [r, al] of o.stops) gr.addColorStop(clamp(r * CPT / (R + 8), 0, 1), `rgba(0,0,0,${clamp(al, 0, 1).toFixed(3)})`);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, W);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = o.a;
    ctx.drawImage(GM, Math.round((ax + FX.GLX * ts) / PX) * PX, Math.round((ay + FX.GLX * ts) / PX) * PX, W * PX, W * PX);
    ctx.restore();
  }
  /** O círculo central: acende por dentro, sem perder a superfície lisa. */
  function drawCenterGlow(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01) return;
    const r = FX.R_C * ts;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(ax, ay, 0, ax, ay, r);
    g.addColorStop(0, `rgba(235,248,255,${(0.55 * o.a).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(130,190,255,${(0.34 * o.a).toFixed(3)})`);
    g.addColorStop(1, `rgba(90,150,255,${(0.1 * o.a).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.fill();
    ctx.restore();
    drawRingCells(ctx, ax, ay, r - PX, PX * 2, o.a * 0.8, '#8fc8ff', '#e8f6ff');
  }

  /* ---------------- motes de luz no vazio ---------------- */
  const MOTES = [];
  (() => {
    const R = rng(5150);
    for (let i = 0; i < 90; i++) {
      const a = R() * TAU, r = 5 + R() * 24;
      MOTES.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.75 - 4, sp: 0.2 + R() * 0.6, ph: R() * TAU, p: R(), big: R() < 0.15, pink: R() < 0.3 });
    }
  })();
  /** Motes que sobem devagar e, com `pull`, convergem para (fx, fy) em tiles. */
  function drawMotes(ctx, ax, ay, ts, o) {
    if (o.a <= 0.01) return;
    const b = new Batch();
    for (const m of MOTES) {
      if (m.p > o.dens) continue;
      const rise = ((o.now * m.sp * 0.5 + m.p * 9) % 9);
      let x = m.x + Math.sin(o.now * 0.6 + m.ph) * 0.6, y = m.y - rise * 1.1 + 4;
      if (o.pull > 0) { const k = o.pull * (0.4 + m.p * 0.6); x = lerp(x, o.fx, k); y = lerp(y, o.fy, k); }
      const tw = 0.5 + 0.5 * Math.sin(o.now * 2.2 + m.ph * 3), al = o.a * (0.3 + 0.7 * tw) * Math.min(1, rise / 1.2) * Math.min(1, (9 - rise) / 1.5);
      const col = m.pink ? '#ffc0ea' : '#bfe0ff';
      b.add(col, al, ax + x * ts, ay + y * ts, 1, 1);
      if (m.big) { b.add(col, al * 0.5, ax + x * ts - PX, ay + y * ts, 3, 1); b.add(col, al * 0.5, ax + x * ts, ay + y * ts - PX, 1, 3); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }
  /** Explosão curta de faíscas (pouso, clarões): age em segundos desde o início. */
  function drawSparks(ctx, cx, cy, o) {
    if (o.age < 0 || o.age > o.life) return;
    const b = new Batch(), R = rng(o.seed || 5), k = o.age / o.life;
    for (let i = 0; i < (o.n || 60); i++) {
      const a = R() * TAU, v = (o.v || 160) * (0.35 + 0.65 * R()), g = (o.g || 80) * (R() - 0.2);
      const x = cx + Math.cos(a) * v * o.age * (1 - 0.4 * k), y = cy + Math.sin(a) * v * o.age * (o.flat || 0.4) * (1 - 0.4 * k) + g * o.age * o.age * 0.5;
      b.add(R() < 0.3 ? '#ffd0f0' : R() < 0.5 ? '#ffffff' : '#9bd2ff', (1 - k) * (0.5 + 0.5 * R()), x, y, 1, 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    b.flush(ctx);
    ctx.restore();
  }

  /* ---------------- sombra e gradação ---------------- */
  function drawShadow(ctx, x, y, rx, a) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#0a0620';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.34, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (o.cold > 0.01) {
      ctx.globalAlpha = o.cold;
      ctx.fillStyle = '#1a1050';
      ctx.fillRect(0, 0, w, h);
    }
    if (o.vign > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      g.addColorStop(0, 'rgba(6,3,20,0)');
      g.addColorStop(1, `rgba(6,3,20,${o.vign.toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.flash, 0, 1);
      ctx.fillStyle = o.flashCol || '#4a6ad0';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ---------------- pedras baixas de cobertura (2×2 tiles): estelas brancas com veio azul ---------------- */
  const ST_W = 48, ST_H = 68, ST_BASE = 52;
  let STONEC = null;
  function stoneCanvas() {
    if (STONEC) return STONEC;
    const STN = pal(['#2a2745', '#3d3a62', '#57547f', '#7b789d', '#a3a1bf', '#c9c8dc', '#e8e8f2', '#fbfbff']);
    const STP = pal(['#2d2848', '#46405f', '#675c82', '#8f82a8', '#b6a9c8', '#dcd0e4', '#f4ecf6', '#fffafd']);
    const BAND = pal(['#3b78c8', '#6fb2f0', '#a8dcff', '#e6f6ff']);
    const ramp = FX.ramp;
    STONEC = [0, 1, 2, 3].map(k => {
      const arr = new Uint32Array(ST_W * ST_H), R = rng(900 + k * 31);
      const cx = ST_W / 2, rx = 15 + (k & 1), ry = 6.4, top = 17 + (k % 3), Hh = 25 + (k & 1) * 3, sh = 0.5 + 0.18 * R();
      const lowY = x => { const ax = Math.abs(x); return ax >= rx ? 0 : ax > rx / 2 ? ry * 0.866 * (rx - ax) / (rx / 2) : ry * 0.866; };
      const pal0 = k & 1 ? STP : STN;
      for (let Y = 0; Y < ST_H; Y++) for (let X = 0; X < ST_W; X++) {
        const dx = X + 0.5 - cx, ay = Y + 0.5 - top, lw = lowY(dx);
        let c = 0;
        if (Math.abs(dx) < rx && ay >= -lw && ay <= lw) {
          // face de cima: hexágono achatado
          const lit = 0.74 + 0.1 * (-dx / rx) + 0.12 * (vnoise(X * 0.3 + k * 4, Y * 0.3, 901) - 0.5);
          c = ramp(pal0, lit, X, Y, 0.7);
          // losango de luz gravado no centro
          if (Math.abs(dx) / 5.5 + Math.abs(ay) / 2.4 < 1.0 && Math.abs(dx) / 5.5 + Math.abs(ay) / 2.4 > 0.78) c = ramp(BAND, 0.55, X, Y, 0.5);
          if (Math.abs(dx) > rx - 1.1 || Math.abs(ay) > lw - 0.9) c = ramp(pal0, 0.3, X, Y, 0.5);
        } else if (Math.abs(dx) < rx && ay > lw && ay <= lw + Hh) {
          // três facetas frontais: esquerda clara, meio, direita escura
          const f = dx < -rx / 2 ? 0 : dx > rx / 2 ? 2 : 1;
          let lit = f === 0 ? 0.6 : f === 1 ? 0.46 : 0.26;
          lit += 0.1 * (vnoise(X * 0.4 + k, Y * 0.18, 902) - 0.5) - 0.28 * clamp((ay - lw) / Hh, 0, 1) * 0.6;
          if (vnoise(X * 1.3, Y * 0.3, 903) < 0.1) lit -= 0.12;
          c = ramp(pal0, lit, X, Y, 0.8);
          // veio azul vertical nas arestas das facetas
          if (Math.abs(Math.abs(dx) - rx / 2) < 0.7 && ay > lw + 1) c = ramp(BAND, 0.4 + 0.4 * (1 - (ay - lw) / Hh), X, Y, 0.6);
          if (ay > lw + Hh - 1.2) c = ramp(pal0, 0.12, X, Y, 0.5);
        } else if (ay > Hh * 0.8 && ay < Hh + 9 && Math.abs(dx) < rx + 5 && Math.abs(dx) < (rx + 5) * (1 - (ay - Hh * 0.8) / (Hh * 0.8 + 11)) && bay(X, Y) < 0.55 * (1 - (ay - Hh * 0.8) / (Hh * 0.8 + 11))) {
          c = hexPk('#07041a');
        }
        arr[Y * ST_W + X] = c;
      }
      return toCanvas(arr, ST_W, ST_H);
    });
    return STONEC;
  }
  function drawStone(ctx, k, bx, by, glow) {
    const c = stoneCanvas()[k & 3];
    const x = Math.round((bx - ST_W * PX / 2) / PX) * PX, y = Math.round((by - ST_BASE * PX) / PX) * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, x, y, ST_W * PX, ST_H * PX);
    if (glow > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = glow * 0.5;
      ctx.drawImage(c, x, y, ST_W * PX, ST_H * PX);
    }
    ctx.restore();
  }

  return {
    drawWindow, drawCurve, drawRingCells, drawFloorGlow, drawCenterGlow, drawMotes, drawSparks, drawShadow, drawGrade, drawPearls, drawStone,
    setPose, poseCanvas, silOf, pearlsOf, cellLine, plot
  };
})();
