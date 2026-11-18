/* ============ zapdos-fx.js — pixel art procedural do Zapdos na fenda ============
 * "A Fúria da Tempestade" na Ilha do Trovão. Plataforma circular de pedra escura no alto de uma
 * ilha rochosa: lajes irregulares molhadas, sulcos naturais que se ramificam do centro até a borda
 * (marcas de relâmpagos antigos, com vidro fundido no fundo), medalhão fundido no centro, anel
 * gravado perto da borda, penhasco com estratos e espuma, colunas quebradas ao redor. Em volta,
 * mar agitado com cristas e espuma, rochedos distantes e sombras de nuvem. Nuvens de tempestade em
 * pixel art com raios por dentro, raios que descem ao mar, arcos elétricos em volta da ave.
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, colunas, rochedos, texturas)
 * são rasterizadas uma vez; o resto sai de funções do tempo, para o debugSeek funcionar.
 */
G.ZapdosFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.6 + vnoise(x * 2.1 + 5, y * 2.1 - 3, s + 1) * 0.28 + vnoise(x * 4.3, y * 4.3 + 9, s + 2) * 0.12;
  /** Ruído periódico (textura que emenda): `per` pontos de grade por lado. */
  function pn(x, y, per, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const m = a => ((a % per) + per) % per;
    const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
    return lerp(lerp(hash(x0, y0, s), hash(x1, y0, s), u), lerp(hash(x0, y1, s), hash(x1, y1, s), u), v);
  }
  const pfbm = (x, y, per, s) => pn(x, y, per, s) * 0.55 + pn(x * 2, y * 2, per * 2, s + 1) * 0.3 + pn(x * 4, y * 4, per * 4, s + 2) * 0.15;
  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function toCanvas(arr, w, h) {
    const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    new Uint32Array(im.data.buffer).set(arr);
    g.putImageData(im, 0, 0);
    return c;
  }

  /** Retângulo de uma célula (ou n×n), alinhado à grade de píxeis do jogo. */
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    ctx.fillRect(sn(x), sn(y), s, s);
  }
  /** Brilho radial suave (aditivo). */
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
    g.addColorStop(0, inner || 'rgba(255,240,160,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,200,40,0.26)');
    g.addColorStop(1, 'rgba(90,130,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  /* ---------- paletas ---------- */
  // pedra escura de tempestade: 0 fresta … 7 brilho molhado (cinza-azulado frio)
  const STN = [[8, 10, 16], [15, 19, 28], [24, 29, 41], [35, 42, 57], [49, 58, 76], [66, 77, 98], [90, 102, 124], [122, 134, 155]];
  // eletricidade: da brasa ao branco
  const ELE = [[58, 40, 0], [130, 92, 4], [226, 184, 20], [255, 224, 64], [255, 243, 150], [255, 253, 228]];
  const rgbT = (pal, t) => pal[clamp(Math.round(t), 0, pal.length - 1)];

  /* ================= geometria dos sulcos (tiles a partir do centro) ================= */
  const R_MED = 1.7;       // raio do medalhão
  const R_RING = 10.15;    // anel gravado perto da borda
  const ARMS = 7;
  const DANGER = 0.62;     // distância da borda do sulco que ainda eletrocuta (tiles)
  let GEO = null;
  function geo() {
    if (GEO) return GEO;
    const rnd = mulberry(1450145);
    const segs = [];
    const add = (a, b, w0, w1, kind) => {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      segs.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], w0, w1, kind, r: Math.hypot(mx, my), an: Math.atan2(my, mx) });
    };
    const branch = (p0, ang0, len, w0, depth) => {
      let p = p0, ang = ang0, done = 0, mid = null;
      while (done < len) {
        ang += (rnd() - 0.5) * 0.42;
        const step = 0.34;
        const q = [p[0] + Math.cos(ang) * step, p[1] + Math.sin(ang) * step];
        if (Math.hypot(q[0], q[1]) > R_RING - 0.35) break;
        const k0 = 1 - 0.65 * (done / len), k1 = 1 - 0.65 * ((done + step) / len);
        add(p, q, w0 * k0, w0 * k1, 'branch');
        if (done > len * 0.4 && !mid) mid = { p: q, ang };
        p = q; done += step;
      }
      if (mid && depth < 1 && rnd() < 0.6) branch(mid.p, mid.ang + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.3), len * 0.45, w0 * 0.55, depth + 1);
    };
    for (let n = 0; n < ARMS; n++) {
      const th = 0.28 + n * TAU / ARMS + (rnd() - 0.5) * 0.36;
      const p1 = rnd() * TAU, p2 = rnd() * TAU, a1 = 0.13 + rnd() * 0.1;
      const dirAt = r => th + a1 * Math.sin(r * 0.6 + p1) + 0.09 * Math.sin(r * 1.5 + p2);
      const pos = r => { const an = dirAt(r); return [Math.cos(an) * r, Math.sin(an) * r]; };
      const wf = r => 0.2 - 0.085 * (r / R_RING);
      let prev = null;
      for (let r = R_MED - 0.15; r <= R_RING + 0.02; r += 0.4) {
        const cur = { r, p: pos(r) };
        if (prev) add(prev.p, cur.p, wf(prev.r), wf(cur.r), 'arm');
        prev = cur;
      }
      const nb = 2 + (rnd() < 0.6 ? 1 : 0);
      for (let b = 0; b < nb; b++) {
        const r0 = 3.2 + (b + rnd() * 0.8) * (4.6 / nb);
        const side = (b + n) % 2 ? 1 : -1;
        branch(pos(r0), dirAt(r0) + side * (0.5 + rnd() * 0.45), 2.4 + rnd() * 3.0, 0.1, 0);
      }
    }
    GEO = { segs };
    return GEO;
  }
  function segDist(s, x, y) {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, L2 = dx * dx + dy * dy || 1;
    const u = clamp(((x - s.x0) * dx + (y - s.y0) * dy) / L2, 0, 1);
    return Math.hypot(s.x0 + dx * u - x, s.y0 + dy * u - y) - lerp(s.w0, s.w1, u);
  }
  /** ¿(lx,ly) em tiles do centro está sobre um sulco (ou no medalhão) que eletrocuta? */
  function dangerAt(lx, ly) {
    if (Math.hypot(lx, ly) < R_MED + 0.7) return true;
    for (const s of geo().segs) {
      if (segDist(s, lx, ly) <= DANGER) return true;
    }
    return false;
  }

  /* ================= piso ================= */
  /**
   * Rasteriza a plataforma inteira: lajes, sulcos, medalhão, anel, lábio, penhasco.
   * Devolve { base, glow, halo, zone } (canvases em células) e as medidas.
   */
  function makeFloor(ts) {
    const g = geo();
    const Rd = 11.35 * ts;
    const half = Math.ceil((Rd + 1.0 * ts) / PX / 2) * 2 * PX;
    const D = Math.round(2.1 * ts / PX) * PX;
    const GW = half * 2 / PX, GH = (half * 2 + D) / PX, N = GW * GH;
    const CX = half, CY = half;
    const ed = new Float32Array(N).fill(999), gw = new Float32Array(N), dz = new Float32Array(N);
    const marg = 0.95 * ts;
    for (const s of g.segs) {
      const w0 = s.w0 * ts, w1 = s.w1 * ts;
      const ax = s.x0 * ts, ay = s.y0 * ts, bx = s.x1 * ts, by = s.y1 * ts;
      const X0 = Math.max(0, Math.floor((Math.min(ax, bx) - marg + CX) / PX)), X1 = Math.min(GW - 1, Math.ceil((Math.max(ax, bx) + marg + CX) / PX));
      const Y0 = Math.max(0, Math.floor((Math.min(ay, by) - marg + CY) / PX)), Y1 = Math.min(GH - 1, Math.ceil((Math.max(ay, by) + marg + CY) / PX));
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      for (let Y = Y0; Y <= Y1; Y++) {
        const y = (Y + 0.5) * PX - CY;
        for (let X = X0; X <= X1; X++) {
          const x = (X + 0.5) * PX - CX;
          const u = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
          const w = lerp(w0, w1, u);
          const e = Math.hypot(ax + dx * u - x, ay + dy * u - y) - w;
          const i = Y * GW + X;
          if (e < ed[i]) { ed[i] = e; gw[i] = w; }
        }
      }
    }
    dz.set(ed);
    // anéis gravados: o do medalhão e o da borda (o impacto do pouso desenha o círculo da arena)
    const wR1 = 0.085 * ts, wR2 = 0.06 * ts;
    for (let Y = 0; Y < GH; Y++) {
      const y = (Y + 0.5) * PX - CY;
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - CX, i = Y * GW + X;
        const rad = Math.hypot(x, y);
        const e1 = Math.abs(rad - R_MED * ts) - wR1;
        if (e1 < ed[i]) { ed[i] = e1; gw[i] = wR1; }
        const e2 = Math.abs(rad - R_RING * ts) - wR2;
        if (e2 < ed[i]) { ed[i] = e2; gw[i] = wR2; }
      }
    }
    const base = new Uint32Array(N), glw = new Uint32Array(N), halo = new Uint32Array(N), zone = new Uint32Array(N);
    const rimAt = ang => Rd + (vnoise(Math.cos(ang) * 2.3 + 20, Math.sin(ang) * 2.3 + 20, 7) - 0.5) * 0.5 * ts
      + (vnoise(Math.cos(ang) * 8 + 5, Math.sin(ang) * 8 + 5, 8) - 0.5) * 0.22 * ts;
    const Ws = 36;
    const setRGB = (i, rgb, tint) => {
      base[i] = pack(clamp(rgb[0] + tint, 0, 255) | 0, clamp(rgb[1] + tint * 0.5, 0, 255) | 0, clamp(rgb[2] - tint * 0.6, 0, 255) | 0, 255);
    };
    for (let Y = 0; Y < GH; Y++) {
      const y = (Y + 0.5) * PX - CY;
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - CX, i = Y * GW + X;
        const rad = Math.hypot(x, y);
        if (rad > Rd * 1.07 && y < 0) continue;
        const ang = Math.atan2(y, x), rr = rimAt(ang);
        if (rad >= rr) {
          // penhasco: o disco deslocado para baixo, mais a faixa entre os dois
          const ys = y - D;
          const inShift = Math.hypot(x, ys) < rimAt(Math.atan2(ys, x));
          const inBand = y > 0 && y < D && Math.abs(x) < Rd;
          if (!(inShift || inBand)) continue;
          const yTop = Math.sqrt(Math.max(0, Rd * Rd - x * x));
          const d = Math.max(0, y - yTop), f = clamp(d / D, 0, 1);
          let t = 2.1;
          const col = hash(Math.floor((X + vnoise(Y / 12, 0, 53) * 4) / 4.4), 7, 54);
          t += col < 0.28 ? -1 : col > 0.82 ? 1 : 0;
          if (Math.sin(Y * 0.46 + vnoise(X / 14, Y / 6, 55) * 6) > 0.86) t += 1;
          t += (x < 0 ? 0.5 : -0.4) - f * 1.3;
          if (d < 3.5) t -= 1.2;
          const hv = hash(X, Y, 56);
          if (hv < 0.05) t -= 1; else if (hv > 0.97) t += 1;
          let rgb = rgbT(STN, t);
          if (f > 0.74 && hash(X, Y, 57) < (f - 0.74) * 2.6) rgb = hash(X, Y, 58) < 0.5 ? [150, 186, 206] : [96, 130, 152];
          else if (f > 0.5 && vnoise(X / 5, Y / 4, 59) > 0.7) rgb = mix(rgb, [20, 42, 58], 0.5);
          setRGB(i, rgb, 0);
          continue;
        }
        // ---------- disco superior ----------
        const e = ed[i], wd = gw[i];
        const lip = rr - rad;                 // distância até a borda
        let t, tint = 0;
        const xw = X + (vnoise(X / 10, Y / 10, 31) - 0.5) * 7, yw = Y + (vnoise(X / 10 + 40, Y / 10, 32) - 0.5) * 7;
        const gx = Math.floor(xw / Ws), gy = Math.floor(yw / Ws);
        let d1 = 1e9, d2 = 1e9, fx = 0, fy = 0, fid = 0;
        for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
          const cx2 = gx + k, cy2 = gy + j;
          const px = (cx2 + 0.15 + hash(cx2, cy2, 33) * 0.7) * Ws, py = (cy2 + 0.15 + hash(cx2, cy2, 34) * 0.7) * Ws;
          const dd = Math.hypot(xw - px, yw - py);
          if (dd < d1) { d2 = d1; d1 = dd; fx = px; fy = py; fid = hash(cx2, cy2, 35); } else if (dd < d2) d2 = dd;
        }
        const edge = d2 - d1;
        const hv = hash(X, Y, 37);
        t = 3 + (fid < 0.25 ? -1 : fid > 0.8 ? 1 : 0);
        const nz = fbm(X / 9, Y / 9, 36);
        if (nz > 0.62) t += 1; else if (nz < 0.36) t -= 1;
        if (hv < 0.04) t -= 1; else if (hv > 0.985) t += 2;
        if (edge < 1.7) t = hv < 0.5 ? 0 : 1;
        else if (edge < 4.2) {
          t += ((xw - fx) + (yw - fy)) < 0 ? 1 : -1;
          if (hv < 0.12 && edge < 3.2) t -= 1;
        }
        if (fid > 0.55 && Math.abs(vnoise(X / 7 + fid * 20, Y / 7, 38) - 0.5) < 0.012) t = 0;
        tint = (fid - 0.5) * 7;
        // lábio da borda
        if (lip < 0.55 * ts) {
          const u = 1 - lip / (0.55 * ts);          // 0 dentro … 1 na beirada
          if (u < 0.14) t = 1;
          else if (u < 0.6) t = 3 + (nz > 0.5 ? 1 : 0) + (hv < 0.1 ? -1 : 0);
          else t = u > 0.88 ? 5.2 : 4 + (hv < 0.2 ? 1 : 0);
          if (hash(X >> 1, Y >> 1, 39) < 0.08 && u > 0.5) t -= 2;
        }
        // medalhão: vidro fundido
        const med = rad < (R_MED + 0.28) * ts;
        if (med) {
          t = 1.4 + nz * 1.6 + (hv < 0.05 ? 1 : 0);
          if (fbm(X / 4.5, Y / 4.5, 42) > 0.66) t += 2;
        }
        // fuligem em volta dos sulcos
        if (e > 0 && e < 1.3 * ts) {
          const P = 1 - e / (1.3 * ts);
          if (hash(X, Y, 41) < P * 0.6) t -= 1;
          if (e < 0.3 * ts && hash(X, Y, 43) < 0.5) t -= 1;
        }
        let rgb = rgbT(STN, t);
        // poças de chuva (sobem o céu no escuro)
        const pw = fbm(x / 26 + 11, y / 26, 44);
        if (!med && lip > 0.8 * ts && e > 0.7 * ts && pw > 0.72 && rad > 2.6 * ts) {
          if (pw < 0.745) rgb = rgbT(STN, 5);
          else rgb = hv < 0.05 ? [96, 128, 158] : mix([10, 19, 32], [18, 32, 50], hv);
          tint = 0;
        }
        // vidro fundido nos sulcos e raro pelo chão
        if (e < 0) {
          const left = ed[i - 1 - GW], up = ed[i - GW], right = ed[i + 1 + GW], down = ed[i + GW];
          const upLeftOut = left > 0 || up > 0;
          const dnRightOut = right > 0 || down > 0;
          const n = (e + wd) / wd;
          let tc = n > 0.55 ? 1 : 0;
          if (upLeftOut) tc = 0;
          else if (dnRightOut) tc = 4 + (hv < 0.4 ? 1 : 0);
          rgb = rgbT(STN, tc);
          if (!upLeftOut && !dnRightOut && n < 0.7 && hash(X, Y, 45) < 0.045) rgb = hash(X, Y, 46) < 0.5 ? [120, 168, 200] : [70, 108, 138];
          tint = 0;
        } else if (e < 2.4) {
          // beirada lascada
          if (hash(X, Y, 47) < 0.5) rgb = rgbT(STN, Math.max(0, t - 1));
        }
        setRGB(i, rgb, tint);
        // brilho elétrico
        if (e < 0) {
          const n = (e + wd) / wd;
          const c = n < 0.3 ? ELE[5] : n < 0.62 ? ELE[4] : ELE[3];
          glw[i] = pack(c[0], c[1], c[2], 255);
        } else if (e < 2.6 && hash(X, Y, 48) < 0.62) {
          glw[i] = pack(ELE[2][0], ELE[2][1], ELE[2][2], 200);
        } else if (e < 0.7 * ts) {
          const u = e / (0.7 * ts);
          if (hash(X, Y, 49) < (1 - u) * (1 - u) * 0.95) halo[i] = pack(ELE[1][0], ELE[1][1] + 24, ELE[1][2] + 30, hash(X, Y, 50) < 0.5 ? 150 : 100);
        }
        // zona perigosa (alta tensão): sulcos da luta e o medalhão
        {
          const dd = dz[i];
          const inZone = rad < (R_MED + DANGER) * ts || dd < DANGER * ts;
          if (inZone && rad < (R_RING + 0.4) * ts) {
            const u = rad < (R_MED + DANGER) * ts ? clamp((rad - R_MED * ts) / (DANGER * ts), 0, 1) : clamp(dd / (DANGER * ts), 0, 1);
            const uu = Math.max(0, u);
            if (hash(X, Y, 51) < 1 - uu * 0.85) zone[i] = pack(255, 222, 80, uu < 0.2 ? 170 : 105);
          }
        }
      }
    }
    // contorno escuro em volta da silhueta da plataforma
    const edgeOut = new Uint32Array(base);
    for (let Y = 1; Y < GH - 1; Y++) for (let X = 1; X < GW - 1; X++) {
      const i = Y * GW + X;
      if (base[i] !== 0) continue;
      if (base[i - 1] || base[i + 1] || base[i - GW] || base[i + GW]) edgeOut[i] = pack(5, 7, 12, 255);
    }
    return {
      ts, GW, GH, W: GW * PX, H: GH * PX, cx: CX, cy: CY, D, Rd,
      base: toCanvas(edgeOut, GW, GH), glow: toCanvas(glw, GW, GH), halo: toCanvas(halo, GW, GH), zone: toCanvas(zone, GW, GH)
    };
  }

  function blit(ctx, c, F, ax, ay) {
    ctx.drawImage(c, ax - F.cx, ay - F.cy, F.W, F.H);
  }
  function drawFloorBase(ctx, F, ax, ay) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    blit(ctx, F.base, F, ax, ay);
    ctx.restore();
  }
  /** Recortes: anel (r0..r1 em px) e cunha (ângulo central ± meia abertura). */
  function ringPath(ctx, ax, ay, r0, r1) {
    ctx.beginPath();
    ctx.arc(ax, ay, Math.max(1, r1), 0, TAU);
    if (r0 > 0.5) ctx.arc(ax, ay, r0, 0, TAU, true);
  }
  function wedgePath(ctx, ax, ay, ang, half, rMax) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.arc(ax, ay, rMax, ang - half, ang + half);
    ctx.closePath();
  }
  /** Acende os sulcos (aditivo), opcionalmente só num anel e/ou numa cunha. */
  function glowPass(ctx, F, ax, ay, a, o) {
    if (a <= 0.01) return;
    o = o || {};
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    if (o.r1 != null) { ringPath(ctx, ax, ay, o.r0 || 0, o.r1); ctx.clip('evenodd'); }
    if (o.ang != null) { wedgePath(ctx, ax, ay, o.ang, o.half || 0.4, F.Rd * 1.1); ctx.clip(); }
    ctx.globalAlpha = clamp(a * (o.haloK == null ? 0.9 : o.haloK), 0, 1);
    blit(ctx, F.halo, F, ax, ay);
    ctx.globalAlpha = clamp(a, 0, 1);
    blit(ctx, F.glow, F, ax, ay);
    ctx.restore();
  }
  /** Zona de perigo da alta tensão: o que realmente eletrocuta, em amarelo vivo. */
  function drawZone(ctx, F, ax, ay, a) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    blit(ctx, F.zone, F, ax, ay);
    ctx.restore();
  }

  /** Centelhas que saltam dos sulcos. k = 0..1 (quantidade/brilho). */
  function drawSparks(ctx, ax, ay, ts, now, k) {
    if (k <= 0.02) return;
    const S = geo().segs, n = Math.round(30 * k);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const rate = 6 + hash(i, 1, 300) * 8;
      const ph = now * rate + hash(i, 2, 300) * 50, slot = Math.floor(ph), f = ph - slot;
      if (hash(i, slot, 301) > 0.5) continue;
      const sg = S[Math.floor(hash(i, slot, 302) * S.length) % S.length], u = hash(i, slot, 303);
      const px = ax + lerp(sg.x0, sg.x1, u) * ts + (hash(i, slot, 304) - 0.5) * 6;
      const py = ay + lerp(sg.y0, sg.y1, u) * ts + (hash(i, slot, 305) - 0.5) * 6;
      const rise = f * (1 - f) * 4 * (5 + hash(i, slot, 306) * 11);
      const dx = (hash(i, slot, 307) - 0.5) * 12 * f;
      cell(ctx, px + dx, py - rise, f < 0.3 ? '#fffbe0' : '#ffd84a', clamp((1 - f) * 1.2, 0, 1) * k, hash(i, slot, 308) < 0.25 ? 2 : 1);
      if (f < 0.5) cell(ctx, px + dx * 0.5, py - rise * 0.5, '#ffd84a', (1 - f * 2) * 0.6 * k, 1);
    }
    ctx.restore();
  }

  /* ================= raios em pixel art ================= */
  function boltPath(x0, y0, x1, y1, seed, jag, depth) {
    let pts = [[x0, y0], [x1, y1]];
    let amp = jag;
    for (let d = 0; d < depth; d++) {
      const np = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        const o = (hash(i * 7 + d * 131, seed, 5) - 0.5) * 2 * amp;
        np.push([(a[0] + b[0]) / 2 - dy / L * o, (a[1] + b[1]) / 2 + dx / L * o], b);
      }
      pts = np;
      amp *= 0.55;
    }
    return pts;
  }
  function plot(ctx, pts, n) {
    const off = (n - 1) * PX / 2, s = n * PX;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / PX));
      for (let k = 0; k <= steps; k++) ctx.fillRect(sn(a[0] + dx * k / steps - off), sn(a[1] + dy * k / steps - off), s, s);
    }
  }
  /** Raio em células: halo azulado, miolo amarelo, centro branco. o: seed, a, wid, fork, jag, depth, halo. */
  function drawBolt(ctx, x0, y0, x1, y1, o) {
    o = o || {};
    const L = Math.hypot(x1 - x0, y1 - y0);
    const seed = o.seed | 0, a = o.a == null ? 1 : o.a, wd = o.wid || 1;
    if (a <= 0.01 || L < 2) return;
    const pts = boltPath(x0, y0, x1, y1, seed, o.jag == null ? L * 0.1 : o.jag, o.depth || 5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.28 * (o.halo == null ? 1 : o.halo);
    ctx.fillStyle = '#ffb21e';
    plot(ctx, pts, wd + 5);
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = '#ffd23a';
    plot(ctx, pts, wd + 2);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff3a0';
    plot(ctx, pts, wd);
    ctx.restore();
    if (o.fork) {
      const dx = (x1 - x0) / L, dy = (y1 - y0) / L, step = Math.max(2, (pts.length / 9) | 0);
      for (let i = 3; i < pts.length - 3; i += step) {
        if (hash(i, seed, 9) > o.fork) continue;
        const side = hash(i, seed, 10) < 0.5 ? -1 : 1, ang = Math.atan2(dy, dx) + side * (0.5 + hash(i, seed, 11) * 0.5);
        const len = L * (0.12 + hash(i, seed, 12) * 0.16);
        drawBolt(ctx, pts[i][0], pts[i][1], pts[i][0] + Math.cos(ang) * len, pts[i][1] + Math.sin(ang) * len,
          { seed: seed * 7 + i, a: a * 0.75, wid: 1, fork: 0, jag: len * 0.14, depth: 3, halo: 0.5 });
      }
    }
  }
  /** Arcos curtos em volta de um corpo: penas eriçadas, asas recortadas por relâmpagos. */
  function drawArcs(ctx, x, y, bh, now, k, seed, wide) {
    const n = Math.round(k * 9);
    if (n <= 0) return;
    const fr = Math.floor(now * 14);
    const hw = bh * (wide || 0.55);
    for (let i = 0; i < n; i++) {
      const s = i * 17 + seed + fr * 131;
      if (hash(s, 1, 400) > 0.7) continue;
      const a0 = hash(s, 2, 400) * TAU, rx = hw * (0.55 + 0.5 * hash(s, 3, 400)), ry = bh * 0.5 * (0.5 + 0.5 * hash(s, 4, 400));
      const px = x + Math.cos(a0) * rx, py = y - bh * 0.5 + Math.sin(a0) * ry;
      const ang = a0 + (hash(s, 5, 400) - 0.5) * 1.2, len = bh * (0.12 + hash(s, 6, 400) * 0.3);
      drawBolt(ctx, px, py, px + Math.cos(ang) * len, py + Math.sin(ang) * len, { seed: s, a: 0.9 * Math.min(1, k + 0.2), wid: 1, jag: len * 0.22, depth: 3, halo: 0.6 });
    }
  }

  /* ================= texturas periódicas (mar, nuvens, névoa) ================= */
  const SEA = [[9, 22, 34], [13, 32, 48], [19, 44, 64], [30, 62, 84]];
  let TEX = null;
  function textures(ctx) {
    if (TEX && TEX.ctx === ctx) return TEX;
    const S = 128;
    const swell = new Uint32Array(S * S), crest = new Uint32Array(S * S), cshadow = new Uint32Array(S * S), fog = new Uint32Array(S * S), cloud = new Uint32Array(S * S);
    for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
      const i = Y * S + X;
      const warp = pn(X / 16, Y / 16, 8, 61);
      const ph = (X * 5 + Y * 2) / S * TAU + warp * 3.4 + pn(X / 8, Y / 8, 16, 62) * 1.5;
      const v = Math.sin(ph);
      const k = 0.5 + 0.26 * v + (pn(X / 32, Y / 32, 4, 63) - 0.5) * 0.34;
      const b = BAYER[(X & 3) + (Y & 3) * 4];
      const idx = k + (b - 0.5) * 0.16 < 0.3 ? 0 : k + (b - 0.5) * 0.16 < 0.5 ? 1 : k + (b - 0.5) * 0.16 < 0.68 ? 2 : 3;
      const c = SEA[idx];
      swell[i] = pack(c[0], c[1], c[2], 255);
      const hv = hash(X, Y, 64);
      if (v > 0.9 && pn(X / 4, Y / 4, 32, 65) > 0.42) {
        if (v > 0.975 && hv < 0.65) crest[i] = pack(226, 240, 247, 255);
        else if (hv < 0.8) crest[i] = pack(112, 164, 190, 200);
      } else if (v > 0.8 && hv < 0.1) crest[i] = pack(70, 118, 146, 120);
      // sombra de nuvem sobre o mar
      const cd = pfbm(X / 20, Y / 20, 6, 66);
      const cb = BAYER[(X & 3) + (Y & 3) * 4];
      if (cd + (cb - 0.5) * 0.08 > 0.52) cshadow[i] = pack(2, 4, 10, cd > 0.62 ? 120 : 70);
      // névoa
      const fd = pfbm(X / 18 + 3, Y / 26, 7, 67);
      const fa = fd + (cb - 0.5) * 0.2;
      if (fa > 0.62) fog[i] = pack(176, 190, 210, 105);
      else if (fa > 0.5) fog[i] = pack(150, 166, 190, 52);
      // nuvens de tempestade
      const d0 = pfbm(X / 22, Y / 16, 6, 68);
      const d1 = pfbm((X + 3) / 22, (Y + 3) / 16, 6, 68);
      const al = d0 + (cb - 0.5) * 0.08;
      if (al > 0.4) {
        const lit = clamp(0.5 + (d0 - d1) * 9, 0, 1) * 0.6 + (1 - d0) * 0.5 + (cb - 0.5) * 0.1;
        const tone = lit < 0.28 ? 0 : lit < 0.44 ? 1 : lit < 0.6 ? 2 : lit < 0.76 ? 3 : 4;
        const C = [[8, 11, 22], [16, 21, 36], [30, 38, 58], [54, 64, 90], [92, 104, 134]][tone];
        cloud[i] = pack(C[0], C[1], C[2], al > 0.5 ? 255 : 190);
      }
    }
    const T = { ctx, S };
    T.swell = ctx.createPattern(toCanvas(swell, S, S), 'repeat');
    T.crest = ctx.createPattern(toCanvas(crest, S, S), 'repeat');
    T.cshadow = ctx.createPattern(toCanvas(cshadow, S, S), 'repeat');
    T.fog = ctx.createPattern(toCanvas(fog, S, S), 'repeat');
    T.cloud = ctx.createPattern(toCanvas(cloud, S, S), 'repeat');
    TEX = T;
    return T;
  }
  /** Preenche um retângulo (mundo) com uma textura que rola. sc = px por célula. */
  function fillPat(ctx, pat, x0, y0, w, h, sc, ox, oy, S) {
    const per = S * sc;
    const sx = ((ox % per) + per) % per, sy = ((oy % per) + per) % per;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(sc, sc);
    ctx.fillStyle = pat;
    ctx.fillRect((x0 - sx) / sc, (y0 - sy) / sc, w / sc, h / sc);
    ctx.restore();
  }

  /* ================= mar, rochedos e espuma ================= */
  /**
   * Mar agitado em volta da ilha. o: I (agitação 0..1), flash (0..1), dark (0..1).
   */
  function drawSea(ctx, ax, ay, ts, now, o) {
    const cam = G.Camera, T = textures(ctx);
    const x0 = cam.left() - 90, y0 = cam.top() - 90, w = cam.w + 180, h = cam.h + 180;
    const I = o.I == null ? 0.8 : o.I;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    fillPat(ctx, T.swell, x0, y0, w, h, PX, now * (6 + 14 * I), now * (2 + 5 * I), T.S);
    // escurece longe da ilha e clareia perto (águas rasas em volta do penhasco)
    const g = ctx.createRadialGradient(ax, ay + ts, ts * 11, ax, ay + ts, ts * 26);
    g.addColorStop(0, 'rgba(34,92,112,0.28)');
    g.addColorStop(0.35, 'rgba(14,44,62,0.08)');
    g.addColorStop(1, `rgba(2,6,14,${(0.5 + 0.2 * (o.dark || 0)).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
    ctx.globalAlpha = 0.85;
    fillPat(ctx, T.crest, x0, y0, w, h, PX, now * (10 + 26 * I), now * (4 + 8 * I) + 40, T.S);
    ctx.globalAlpha = 0.6;
    fillPat(ctx, T.crest, x0, y0, w, h, PX * 2, -now * (7 + 14 * I) + 90, now * (3 + 6 * I), T.S);
    ctx.globalAlpha = 0.5 + 0.2 * (o.dark || 0);
    fillPat(ctx, T.cshadow, x0, y0, w, h, PX * 3, now * 9, now * 3.5, T.S);
    if (o.flash > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.flash * 0.85, 0, 1);
      fillPat(ctx, T.crest, x0, y0, w, h, PX, now * (10 + 26 * I), now * (4 + 8 * I) + 40, T.S);
      ctx.globalAlpha = clamp(o.flash * 0.22, 0, 1);
      ctx.fillStyle = 'rgb(86,120,176)';
      ctx.fillRect(x0, y0, w, h);
    }
    ctx.restore();
    // sombra da ilha no mar
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#02060c';
    ctx.beginPath();
    ctx.ellipse(ax, ay + ts * 1.9, ts * 12.9, ts * 12.1, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(ax, ay + ts * 2.1, ts * 14.1, ts * 13.2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** Espuma batendo na base do penhasco. */
  function drawFoam(ctx, F, ax, ay, now, I, flash) {
    const ts = F.ts, R = F.Rd + 3, D = F.D;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = 330;
    for (let i = 0; i < n; i++) {
      const u = i / n, th = u * TAU;
      const sx = Math.cos(th), sy = Math.sin(th);
      // contorno: metade de baixo no pé do penhasco (deslocada em D), metade de cima na beira
      const low = sy > 0;
      const cy0 = low ? ay + D : ay;
      const surge = 0.5 + 0.5 * Math.sin(now * (1.3 + I) + th * 5 + hash(i, 1, 500) * 3);
      const rr = R + surge * (4 + 8 * I) * (0.4 + hash(i, 2, 500));
      const px = ax + sx * rr, py = cy0 + sy * rr * 0.995;
      const a = clamp((0.18 + 0.7 * surge) * (0.5 + 0.7 * hash(i, 3, 500)) * (low ? 1 : 0.55), 0, 1);
      cell(ctx, px, py, hash(i, 4, 500) < 0.4 ? '#eaf6ff' : '#9cc4d8', a * (0.8 + flash * 0.5), hash(i, 5, 500) < 0.18 ? 2 : 1);
    }
    // faixa entre as duas metades (laterais)
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1, y = ay + hash(i, 1, 510) * D;
      const surge = 0.5 + 0.5 * Math.sin(now * (1.2 + I) + i * 1.7);
      cell(ctx, ax + side * (R + surge * 6), y, '#cfe6f2', (0.25 + 0.5 * surge), 1);
    }
    ctx.restore();
  }

  /** Rochedos agulha ao longe, com a base na espuma. */
  function makeStack(seed, ts) {
    const W = 50, H = 84, cx = 25, by = 76;
    const sd = seed * 17 + 3;
    const base = new Uint32Array(W * H), lit = new Uint32Array(W * H);
    const tall = 46 + hash(sd, 1, 80) * 26;
    for (let Y = 0; Y < by + 6; Y++) {
      const f = clamp((Y - (by - tall)) / tall, 0, 1);
      if (Y < by - tall) continue;
      const hw = lerp(2.4, 15.5, Math.pow(f, 0.78)) + (vnoise(Y / 5, sd, 81) - 0.5) * 5.5;
      const c = cx + Math.sin(Y * 0.06 + sd) * 3.2 * (1 - f * 0.5);
      for (let X = Math.floor(c - hw); X <= Math.ceil(c + hw); X++) {
        if (X < 0 || X >= W) continue;
        const dx = X + 0.5 - c;
        if (Math.abs(dx) > hw) continue;
        const nx = dx / hw;
        const i = Y * W + X;
        let t = 2.6 - nx * 1.5 + (vnoise(X / 3, Y / 9, sd + 2) - 0.5) * 1.6;
        if (Math.sin(Y * 0.5 + vnoise(X / 9, Y / 5, sd + 4) * 5) > 0.84) t += 1;
        if (hash(X, Y, sd + 5) < 0.04) t -= 1;
        if (Math.abs(nx) > 0.9) t -= 1.4;
        const bot = (by - Y) / 12;
        if (bot < 1 && bot > -1) t -= (1 - Math.max(0, bot)) * 0.8;
        const rgb = rgbT(STN, t);
        base[i] = pack(rgb[0], rgb[1], rgb[2], 255);
        if (t >= 4.4 && nx < 0.1) lit[i] = pack(190, 210, 236, 255);
        // faixa molhada escura na base
        if (Y > by - 6) base[i] = pack(rgb[0] * 0.55 | 0, rgb[1] * 0.6 | 0, rgb[2] * 0.7 | 0, 255);
      }
    }
    const out = new Uint32Array(base);
    for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
      const i = Y * W + X;
      if (base[i]) continue;
      if (base[i - 1] || base[i + 1] || base[i - W] || base[i + W]) out[i] = pack(4, 6, 11, 255);
    }
    return { W, H, cx, by, base: toCanvas(out, W, H), lit: toCanvas(lit, W, H) };
  }
  function drawStack(ctx, S, x, y, flash, now, I) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(S.base, sn(x - S.cx * PX), sn(y - S.by * PX), S.W * PX, S.H * PX);
    if (flash > 0.03) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(flash * 0.9, 0, 1);
      ctx.drawImage(S.lit, sn(x - S.cx * PX), sn(y - S.by * PX), S.W * PX, S.H * PX);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const th = i / 34 * TAU, surge = 0.5 + 0.5 * Math.sin(now * (1.4 + I) + th * 4 + i);
      cell(ctx, x + Math.cos(th) * (16 + surge * 5) * PX, y + Math.sin(th) * (6 + surge * 2) * PX, '#dcefff', 0.25 + 0.6 * surge, hash(i, 1, 520) < 0.2 ? 2 : 1);
    }
    ctx.restore();
  }

  /* ================= colunas quebradas ================= */
  /** Coluna quebrada: fuste canelado com juntas de tambor, topo fraturado em degraus, plinto e entulho. */
  function makePillar(seed, ts) {
    const W = 58, H = 92, cx = 29, by = 80, rc = 12.5;
    const hs = [56, 36, 46, 27][seed % 4] + (seed >= 4 ? 4 : 0);
    const sd = seed * 13 + 7;
    const base = new Uint32Array(W * H), lit = new Uint32Array(W * H), warm = new Uint32Array(W * H), Tn = new Uint8Array(W * H);
    const put = (X, Y, rgb, t) => {
      if (X < 0 || Y < 0 || X >= W || Y >= H) return;
      base[Y * W + X] = pack(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 255);
      Tn[Y * W + X] = t == null ? 0 : clamp(Math.round(t), 0, 7);
    };
    const ryB = rc * 0.44;
    const slope = (hash(sd, 1, 70) - 0.5) * 0.9;
    const brk = x => Math.floor((vnoise(x / 4.5, sd, 71) * 8 + vnoise(x / 1.7, sd, 72) * 3) / 2.4) * 2.4;
    // sombra de contato
    for (let Y = by - 8; Y < by + 14; Y++) for (let X = 0; X < W; X++) {
      const ex = (X + 0.5 - cx) / (rc * 1.75), ey = (Y + 0.5 - (by + 3)) / (rc * 0.72);
      if (ex * ex + ey * ey < 1 && !base[Y * W + X]) base[Y * W + X] = pack(2, 3, 8, 110);
    }
    const lump = (px, py, sz, sd2) => {
      const ry = sz * 0.74;
      for (let Y = Math.floor(py - ry - 1); Y <= Math.ceil(py + ry + 1); Y++) for (let X = Math.floor(px - sz - 1); X <= Math.ceil(px + sz + 1); X++) {
        const dx = (X + 0.5 - px) / sz, dy = (Y + 0.5 - py) / ry;
        const q = dx * dx + dy * dy;
        if (q > 1) continue;
        let t = 3.4 - (dx + dy) * 1.5 + (hash(X, Y, sd2) - 0.5) * 1.3;
        if (q > 0.72) t -= 1.3;
        put(X, Y, rgbT(STN, t), t);
      }
    };
    const rub = [];
    for (let n = 0; n < 9; n++) {
      const a = hash(sd, n, 76) * TAU, dist = rc * 1.12 + hash(sd, n, 77) * 9;
      rub.push([cx + Math.cos(a) * dist, by + 2 + Math.sin(a) * dist * 0.42, 1.5 + hash(sd, n, 78) * 2.8, Math.sin(a) < 0]);
    }
    for (const r of rub) if (r[3]) lump(r[0], r[1], r[2], sd + 79);
    // fuste
    for (let X = 0; X < W; X++) {
      const dx = X + 0.5 - cx, nx = dx / rc;
      const yc = by - hs + slope * dx + brk(X);
      if (Math.abs(nx) <= 1) {
        const sq = Math.sqrt(1 - nx * nx), rT = ryB * sq;
        const yb = by - 8 + ryB * sq;
        const phi = Math.asin(clamp(nx, -1, 1));
        for (let Y = Math.floor(yc - rT); Y <= Math.ceil(yb); Y++) {
          if (Y < 0) continue;
          const hv = hash(X, Y, sd + 80);
          if (Y < yc + rT) {
            // face cortada (topo)
            let t = 5.1 + (vnoise(X / 2.4, Y / 2.4, sd + 81) - 0.5) * 1.8;
            if (Y < yc - rT + 1.5 || Math.abs(nx) > 0.93) t -= 1.4;
            if (hv < 0.06) t += 1;
            put(X, Y, rgbT(STN, t), t);
            continue;
          }
          const lum = 0.52 - 0.5 * nx;
          let t = 1.2 + lum * 5.0 + (vnoise(X / 2.2, Y / 5, sd + 3) - 0.5) * 1.4;
          const fl = phi / (Math.PI / 10), ff = fl - Math.floor(fl);
          if (ff < 0.14) t -= 1.3; else if (ff > 0.86) t += 0.4;
          const dJ = (by - 9) - Y, jp = (dJ + hash(Math.floor(X / 9), sd, 73) * 2) % 17;
          if (jp >= 0 && jp < 1.2) t = 0.5; else if (jp >= 1.2 && jp < 2.4) t += 0.5;
          if (Math.abs(vnoise(X / 1.6 + sd, Y / 14, sd + 74) - 0.5) < 0.022 && hash(sd, 3, 75) > 0.3) t = 0.4;
          if (vnoise(X * 0.9, Y / 26, sd + 9) > 0.72) t -= 0.9;
          if (hv < 0.02) t += 2;
          if (Y < yc + rT + 1.2) t -= 1.6;       // lábio escuro sob a quebra
          if (hv > 0.93 && Y < yc + rT + 5) continue; // lascas faltando
          put(X, Y, rgbT(STN, t), t);
        }
      }
      // plinto
      const nP = dx / (rc * 1.17);
      if (Math.abs(nP) <= 1) {
        const sqP = Math.sqrt(1 - nP * nP);
        const yTop = by - 8, yBot = by + ryB * 1.17 * sqP;
        for (let Y = yTop; Y <= Math.ceil(yBot); Y++) {
          const lum = 0.55 - 0.5 * nP;
          let t = 1.4 + lum * 4.6 + (vnoise(X / 2.4, Y / 3, sd + 6) - 0.5) * 1.3;
          if (Y < yTop + 1.6) t = 5.3 - Math.abs(nP) * 1.2;
          else if (Y < yTop + 3) t -= 1.2;
          if (hash(X, Y, sd + 7) < 0.05) t -= 1;
          put(X, Y, rgbT(STN, t), t);
        }
      }
    }
    // tambor caído ao lado
    if (seed % 2) {
      const dxc = cx + rc + 4, dyc = by + 6;
      for (let Y = Math.floor(dyc - 5); Y <= Math.ceil(dyc + 5); Y++) for (let X = Math.floor(dxc - 8); X <= Math.ceil(dxc + 8); X++) {
        const ny = (Y + 0.5 - dyc) / 4.7;
        if (Math.abs(ny) > 1 || Math.abs(X + 0.5 - dxc) > 7.6) continue;
        let t = 1.4 + (0.55 - ny * 0.5) * 4.8 + (hash(X, Y, sd + 12) - 0.5) * 1.1;
        if (Math.abs(X + 0.5 - dxc) > 6.6) t += 0.9;
        put(X, Y, rgbT(STN, t), t);
      }
    }
    for (const r of rub) if (!r[3]) lump(r[0], r[1], r[2], sd + 79);
    for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
      const i = Y * W + X;
      if (!(base[i] >>> 24 === 255)) continue;
      const nx = X + 0.5 - cx;
      if (Tn[i] >= 6 && nx < 2) lit[i] = pack(196, 214, 240, 255);
      else if (Tn[i] >= 4 && nx < -rc * 0.55) lit[i] = pack(150, 176, 214, 190);
      if (Y > by - 22) warm[i] = pack(255, 214, 80, clamp((Y - (by - 22)) / 22 * 230, 0, 230) | 0);
    }
    // contorno
    const out = new Uint32Array(base);
    for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
      const i = Y * W + X;
      if (base[i]) continue;
      if ((base[i - 1] >>> 24) === 255 || (base[i + 1] >>> 24) === 255 || (base[i - W] >>> 24) === 255 || (base[i + W] >>> 24) === 255) out[i] = pack(4, 6, 11, 255);
    }
    return { W, H, cx, by, hs, base: toCanvas(out, W, H), lit: toCanvas(lit, W, H), warm: toCanvas(warm, W, H) };
  }
  /** o: flash 0..1 (raio ilumina o lado esquerdo), warm 0..1 (luz dos sulcos), shake 0..1 (o grito), now. */
  function drawPillar(ctx, P, cx, baseY, o) {
    o = o || {};
    const x0 = sn(cx - P.cx * PX), y0 = sn(baseY - P.by * PX);
    const sk = o.shake > 0.02 ? Math.round((hash(Math.floor((o.now || 0) * 40), 1, 600) - 0.5) * 2 * o.shake * 1.4) * PX : 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.drawImage(P.base, x0 + sk, y0, P.W * PX, P.H * PX);
    if (o.flash > 0.03) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.flash, 0, 1) * 0.55;
      ctx.drawImage(P.lit, x0 + sk, y0, P.W * PX, P.H * PX);
    }
    if (o.warm > 0.03) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(o.warm, 0, 1) * 0.5;
      ctx.drawImage(P.warm, x0 + sk, y0, P.W * PX, P.H * PX);
    }
    // poeira que cai do topo quando a coluna vibra
    if (o.shake > 0.1) {
      ctx.globalCompositeOperation = 'source-over';
      const top = y0 + (P.by - P.hs - 3) * PX;
      for (let i = 0; i < 6; i++) {
        const ph = ((o.now || 0) * (0.9 + hash(i, 1, 601) * 0.7) + hash(i, 2, 601)) % 1;
        cell(ctx, cx + (hash(i, 3, 601) - 0.5) * P.cx * PX * 0.6, top + ph * ph * 52, hash(i, 4, 601) < 0.5 ? '#7d8aa0' : '#3b4558', (1 - ph) * o.shake, 1);
      }
    }
    ctx.restore();
  }

  /* ================= céu ================= */
  let skyL = null, skyG = null;
  /**
   * Nuvens de tempestade em pixel art no alto da tela. o: now, cover (0..1), drift, bolts, sparks, lit, flash, shadow.
   * bolts: { x0,y0,x1,y1 (frações da tela), seed, a, wid, fork }; lit: { x,y (frações), r (frações da largura), a };
   * shadow(g, w, h): desenha a silhueta (só aparece sobre a nuvem iluminada).
   */
  function drawSky(ctx, w, h, o) {
    const cover = clamp(o.cover, 0, 1);
    if (cover <= 0.01) return;
    const T = textures(ctx);
    w = Math.round(w); h = Math.round(h);
    if (!skyL || skyL.width !== w || skyL.height !== h) { skyL = mk(w, h); skyG = skyL.getContext('2d'); }
    const g = skyG, now = o.now || 0, dr = o.drift == null ? 1 : o.drift;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    if (o.bolts) for (const b of o.bolts) drawBolt(g, b.x0 * w, b.y0 * h, b.x1 * w, b.y1 * h, { seed: b.seed, a: b.a, wid: b.wid || 1, fork: b.fork || 0, depth: 5 });
    if (o.sparks) for (const s of o.sparks) { cell(g, s.x * w, s.y * h, '#fff5b0', s.a, 1); cell(g, s.x * w + PX, s.y * h, '#ffd23a', s.a * 0.6, 1); }
    g.globalAlpha = 0.95 * Math.min(1, cover * 1.5);
    fillPat(g, T.cloud, 0, 0, w, h, PX * 2, now * 9 * dr, now * 1.6 * dr, T.S);
    g.globalAlpha = 0.8 * Math.min(1, cover * 1.5);
    fillPat(g, T.cloud, 0, 0, w, h, PX * 3, now * 19 * dr + 70, now * 3.2 * dr + 30, T.S);
    g.globalAlpha = 1;
    // a nuvem some para baixo: quanto mais cobertura, mais desce
    const reach = lerp(0.14, 0.4, cover);
    g.globalCompositeOperation = 'destination-out';
    const mg = g.createLinearGradient(0, 0, 0, h * reach);
    mg.addColorStop(0, 'rgba(0,0,0,0)');
    mg.addColorStop(0.4, 'rgba(0,0,0,0.1)');
    mg.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = mg;
    g.fillRect(0, 0, w, h);
    // luz de raios por dentro das nuvens (só onde existe nuvem)
    g.globalCompositeOperation = 'source-atop';
    if (o.lit) {
      for (const L of o.lit) {
        const r = Math.max(8, L.r * w);
        const rg = g.createRadialGradient(L.x * w, L.y * h, 2, L.x * w, L.y * h, r);
        rg.addColorStop(0, `rgba(255,246,190,${clamp(L.a, 0, 1).toFixed(3)})`);
        rg.addColorStop(0.4, `rgba(200,214,255,${(clamp(L.a, 0, 1) * 0.5).toFixed(3)})`);
        rg.addColorStop(1, 'rgba(120,150,255,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, w, h);
      }
    }
    if (o.flash > 0.02) {
      g.globalAlpha = clamp(o.flash * 0.6, 0, 0.75);
      g.fillStyle = 'rgb(168,190,236)';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
    if (o.shadow) o.shadow(g, w, h);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(skyL, 0, 0);
    ctx.restore();
  }

  /** Riscos de vento (tela): traços claros e rápidos na diagonal. */
  function drawWind(ctx, w, h, now, I) {
    if (I <= 0.04) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.round(46 * I);
    for (let i = 0; i < n; i++) {
      const sp = 520 + hash(i, 1, 700) * 700, ln = 5 + Math.floor(hash(i, 2, 700) * 9);
      const ph = (now * sp / (w + 300) + hash(i, 3, 700)) % 1;
      const x = ph * (w + 300) - 150, y = (hash(i, 4, 700) * h + ph * 40 + Math.sin(now * 3 + i) * 6) % h;
      ctx.globalAlpha = (0.06 + 0.12 * hash(i, 5, 700)) * I;
      ctx.fillStyle = '#c6d6ee';
      for (let k = 0; k < ln; k++) ctx.fillRect(sn(x - k * PX * 2), sn(y + k * 0.35 * PX), PX, PX);
    }
    ctx.restore();
  }

  /** Névoa do mar passando pela plataforma (recortada no círculo da arena). */
  function drawFog(ctx, ax, ay, ts, now, a, wind) {
    if (a <= 0.01) return;
    const T = textures(ctx), R = ts * 12.2;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath();
    ctx.arc(ax, ay, R, 0, TAU);
    ctx.clip();
    ctx.globalAlpha = clamp(a, 0, 1);
    fillPat(ctx, T.fog, ax - R, ay - R, R * 2, R * 2, PX * 2, now * (22 + 44 * wind), now * (7 + 10 * wind), T.S);
    ctx.globalAlpha = clamp(a * 0.7, 0, 1);
    fillPat(ctx, T.fog, ax - R, ay - R, R * 2, R * 2, PX * 3, now * (36 + 60 * wind) + 50, now * (11 + 14 * wind) + 20, T.S);
    ctx.restore();
  }

  /** Correção de cor da tela: escuridão azulada, clarão de raio. */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.22, w / 2, h * 0.52, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(4,9,22,${(o.dark * 0.32).toFixed(3)})`);
      g.addColorStop(1, `rgba(1,3,10,${clamp(o.dark, 0, 0.92).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalAlpha = clamp(o.flash, 0, 0.6);
      ctx.fillStyle = 'rgb(208,226,255)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    hash, smooth, cell, glow, mix, vnoise, fbm, geo, dangerAt, R_MED, R_RING, DANGER,
    makeFloor, drawFloorBase, glowPass, drawZone, drawSparks,
    drawBolt, drawArcs,
    drawSea, drawFoam, makeStack, drawStack, makePillar, drawPillar,
    drawSky, drawWind, drawFog, drawGrade
  };
})();
