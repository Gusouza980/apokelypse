/* ============ articuno-fx.js — pixel art procedural do Articuno na fenda ============
 * "A Chegada da Nevasca" no Cume da Montanha Nevada. Plataforma circular de terra batida e rocha
 * exposta no topo de uma montanha: placas de pedra com juntas, terra com pedrinhas, capim seco,
 * rachaduras, poças de lama, penhasco com estratos (e pingentes de gelo que só aparecem no frio).
 * Em volta: vale distante com florestas, rios e neve, picos em três planos, mar de nuvens.
 * O piso nasce quente e marrom; um único passe por célula (`paintFloor`) o transforma conforme
 * quatro parâmetros: frio (tinge de cinza-azul), neve (acumula primeiro nas frestas e atrás das
 * rochas), película de gelo (manchas brilhantes) e a onda de gelo (corre do centro à borda e
 * congela só as rachaduras e as poças). Rochas, cristais, neve em camadas parallax, redemoinhos,
 * folhas secas e estilhaços de gelo: tudo em células de G.Sprites.PX píxeis.
 * As peças pesadas são rasterizadas uma vez; o resto sai de funções do tempo (debugSeek funciona).
 */
G.ArticunoFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const mod = (a, n) => ((a % n) + n) % n;
  /** Vento: sempre na mesma direção (da esquerda para a direita, descendo um pouco). */
  const WA = 0.36, WX = Math.cos(WA), WY = Math.sin(WA);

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
  const packRGB = c => pack(clamp(c[0], 0, 255) | 0, clamp(c[1], 0, 255) | 0, clamp(c[2], 0, 255) | 0, 255);
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function toCanvas(arr, w, h) {
    const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    new Uint32Array(im.data.buffer).set(arr);
    g.putImageData(im, 0, 0);
    return c;
  }
  /** Média de duas cores empacotadas (alfa fica opaco). */
  const avg = (a, b) => (((a >>> 1) & 0x7f7f7f7f) + ((b >>> 1) & 0x7f7f7f7f) + 0x01010101) | 0xff000000;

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
    g.addColorStop(0, inner || 'rgba(200,232,255,0.9)');
    g.addColorStop(0.45, outer || 'rgba(120,180,255,0.26)');
    g.addColorStop(1, 'rgba(60,110,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  /* ---------- paletas ---------- */
  const DIRT = [[32, 22, 16], [52, 36, 26], [78, 55, 37], [104, 76, 50], [130, 97, 65], [156, 120, 83], [182, 146, 105], [206, 174, 130]];
  const ROCKW = [[24, 20, 22], [42, 36, 36], [64, 55, 50], [90, 78, 70], [118, 104, 92], [146, 130, 114], [174, 156, 136], [202, 184, 162]];
  const SNOW = [[112, 136, 172], [150, 174, 206], [184, 204, 228], [212, 228, 244], [234, 244, 252], [250, 253, 255]];
  const ICEP = [[18, 50, 94], [38, 92, 148], [70, 138, 190], [110, 182, 222], [158, 220, 244], [210, 244, 254], [246, 252, 255]];
  const rampAt = (pal, t) => pal[clamp(Math.round(t), 0, pal.length - 1)];
  /** Cor de pedra/terra tingida de frio: cinza-azul. */
  function cool(c) {
    const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    return [(l * 0.62 + c[0] * 0.2) * 0.9 + 8, (l * 0.72 + c[1] * 0.16) + 22, (l * 0.74 + c[2] * 0.1) * 1.1 + 40];
  }

  /* ================= piso ================= */
  const R_PLAT = 11.35;     // raio da plataforma (tiles)
  /**
   * Gera o piso. `pillars` = cantos das rochas 2×2 (tiles do centro), só para empilhar neve atrás delas.
   * Devolve as matrizes por célula; `paintFloor` as combina no canvas.
   */
  function makeFloor(ts, pillars) {
    const Rd = R_PLAT * ts;
    const half = Math.ceil((Rd + 1.0 * ts) / PX / 2) * 2 * PX;
    const D = Math.round(2.2 * ts / PX) * PX;
    const GW = half * 2 / PX, GH = (half * 2 + D) / PX, N = GW * GH;
    const CX = half, CY = half;
    const warm = new Uint32Array(N), kind = new Uint8Array(N), sTf = new Float32Array(N);
    const rimAt = ang => Rd + (vnoise(Math.cos(ang) * 2.3 + 20, Math.sin(ang) * 2.3 + 20, 7) - 0.5) * 0.5 * ts
      + (vnoise(Math.cos(ang) * 8 + 5, Math.sin(ang) * 8 + 5, 8) - 0.5) * 0.22 * ts;
    const Ws = 30;
    const px2 = pillars.map(p => [(p[0] + 0.5) * ts, (p[1] + 0.5) * ts]);
    const setW = (i, rgb) => { warm[i] = packRGB(rgb); };
    const icicle = new Uint8Array(N);
    const rimDist = new Float32Array(N);
    for (let Y = 0; Y < GH; Y++) {
      const y = (Y + 0.5) * PX - CY;
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - CX, i = Y * GW + X;
        const rad = Math.hypot(x, y);
        if (rad > Rd * 1.07 && y < 0) continue;
        const ang = Math.atan2(y, x), rr = rimAt(ang);
        const hv = hash(X, Y, 13);
        if (rad >= rr) {
          // penhasco: o disco deslocado para baixo, mais a faixa entre os dois
          const ys = y - D;
          const inShift = Math.hypot(x, ys) < rimAt(Math.atan2(ys, x));
          const inBand = y > 0 && y < D && Math.abs(x) < Rd;
          if (!(inShift || inBand)) continue;
          const yTop = Math.sqrt(Math.max(0, Rd * Rd - x * x));
          const d = Math.max(0, y - yTop), f = clamp(d / D, 0, 1), dc = d / PX;
          let t = 2.3;
          const col = hash(Math.floor((X + vnoise(Y / 12, 0, 53) * 4) / 4.4), 7, 54);
          t += col < 0.28 ? -1 : col > 0.82 ? 1 : 0;
          const strata = Math.sin(Y * 0.46 + vnoise(X / 14, Y / 6, 55) * 6);
          if (strata > 0.86) t += 1;
          t += (x < 0 ? 0.6 : -0.5) - f * 1.4;
          if (dc < 3) t -= 1.1;
          if (hv < 0.05) t -= 1; else if (hv > 0.97) t += 1;
          let rgb = rampAt(ROCKW, t);
          if (dc < 2.6) rgb = rampAt(DIRT, 2 + (hv < 0.3 ? 1 : 0)); // beira de terra do topo
          if (f > 0.55 && vnoise(X / 5, Y / 4, 59) > 0.72) rgb = mix(rgb, [30, 26, 34], 0.5);
          setW(i, rgb);
          kind[i] = 3;
          // pedras do penhasco: ressaltos recebem neve cedo
          sTf[i] = strata > 0.74 ? 0.14 + vnoise(X / 4, Y / 4, 60) * 0.3 : 0.72 + hv * 0.2;
          if (y > 0 && dc < 17 && Math.abs(x) < Rd * 0.97) {
            const ic = hash(X, 0, 90) < 0.3 ? 4 + hash(X, 1, 91) * 12 : 0;
            if (ic && dc < ic) icicle[i] = 1 + ((dc / ic) * 5 | 0);
          }
          continue;
        }
        // ---------- disco superior ----------
        const lip = rr - rad;
        const nzA = fbm(X / 17, Y / 17, 11), nzB = fbm(X / 6.5, Y / 6.5, 12);
        let bed = nzA > 0.57;
        if (Math.abs(nzA - 0.57) < 0.022) bed = hv < 0.5;
        let rgb, sT;
        if (bed) {
          const xw = X + (vnoise(X / 10, Y / 10, 31) - 0.5) * 7, yw = Y + (vnoise(X / 10 + 40, Y / 10, 32) - 0.5) * 7;
          const gx = Math.floor(xw / Ws), gy = Math.floor(yw / Ws);
          let d1 = 1e9, d2 = 1e9, fx = 0, fy = 0, fid = 0;
          for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
            const cx2 = gx + k, cy2 = gy + j;
            const qx = (cx2 + 0.15 + hash(cx2, cy2, 33) * 0.7) * Ws, qy = (cy2 + 0.15 + hash(cx2, cy2, 34) * 0.7) * Ws;
            const dd = Math.hypot(xw - qx, yw - qy);
            if (dd < d1) { d2 = d1; d1 = dd; fx = qx; fy = qy; fid = hash(cx2, cy2, 35); } else if (dd < d2) d2 = dd;
          }
          const edge = d2 - d1;
          let t = 3 + (fid < 0.25 ? -1 : fid > 0.8 ? 1 : 0);
          const nz = fbm(X / 9, Y / 9, 36);
          if (nz > 0.62) t += 1; else if (nz < 0.36) t -= 1;
          if (hv < 0.04) t -= 1; else if (hv > 0.985) t += 2;
          if (edge < 1.5) t = hv < 0.5 ? 0 : 1;
          else if (edge < 3.8) t += ((xw - fx) + (yw - fy)) < 0 ? 1 : -1;
          rgb = rampAt(ROCKW, t);
          sT = 0.5 + nz * 0.32 + hv * 0.1;           // a pedra nua é varrida pelo vento: cobre tarde
          if (edge < 1.5) sT = 0.2;                  // mas as juntas enchem de neve
          kind[i] = 2;
        } else {
          let t = 3 + (nzB - 0.5) * 4.4;
          if (hv < 0.07) t -= 1; else if (hv > 0.955) t += 1;
          if (vnoise(X / 3, Y / 15, 14) > 0.78 && hv < 0.5) t -= 1;
          if (nzB > 0.66 && hv < 0.35) t += 1;
          rgb = rampAt(DIRT, t);
          sT = 0.08 + nzB * 0.4 + hv * 0.12;
          kind[i] = 1;
        }
        if (lip < 0.55 * ts) {
          const u = 1 - lip / (0.55 * ts);
          let t;
          if (u < 0.14) t = 1;
          else if (u < 0.6) t = 3 + (hv < 0.1 ? -1 : 0) + (nzB > 0.55 ? 1 : 0);
          else t = u > 0.88 ? 5.4 : 4 + (hv < 0.2 ? 1 : 0);
          if (hash(X >> 1, Y >> 1, 39) < 0.08 && u > 0.5) t -= 2;
          rgb = rampAt(ROCKW, t);
          kind[i] = 4; sT = 0.16 + hv * 0.3;
        }
        // neve se junta atrás (a sotavento) das rochas
        for (const q of px2) {
          const dx = x - q[0] - ts * 0.9, dy = y - q[1] + ts * 0.2;
          const d = Math.hypot(dx / 1.5, dy);
          if (d < 2.3 * ts) sT -= 0.34 * (1 - d / (2.3 * ts));
        }
        rimDist[i] = lip;
        sTf[i] = sT;
        setW(i, rgb);
      }
    }
    // ---------- pedrinhas e lajes soltas ----------
    const rnd = mulberry(1440144);
    const stamp = (cx0, cy0, rw, rh, seed, big) => {
      for (let dy = -rh - 2; dy <= rh + 2; dy++) for (let dx = -rw - 2; dx <= rw + 3; dx++) {
        const X = cx0 + dx, Y = cy0 + dy;
        if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue;
        const i = Y * GW + X;
        if (kind[i] !== 1 && kind[i] !== 2 && kind[i] !== 4 && kind[i] !== 11) continue;
        const wob = 1 + (vnoise(X / 3 + seed, Y / 3, 70) - 0.5) * 0.5;
        const e = Math.pow(dx / rw, 2) + Math.pow(dy / rh, 2);
        if (e < wob) {
          const lit = (-dx / rw) * 0.55 + (-dy / rh) * 0.65;
          let t = 3.6 + lit * 2.4 + (hash(X, Y, 71) - 0.5) * 0.9;
          if (e > wob * 0.7) t -= 1.1;
          if (e > wob * 0.7 && dx + dy > 0) t -= 0.8;
          setW(i, rampAt(ROCKW, t));
          kind[i] = 5;
          sTf[i] = 0.24 + Math.max(0, -lit) * 0.1 + (e > 0.5 ? 0.1 : 0) + hash(X, Y, 72) * 0.1;
        } else if (dx > -rw && dy > -rh && dx < rw + 3 && dy < rh + 2 && e < wob * 1.9 && dx + dy * 0.6 > 0) {
          // sombra no chão, para o lado oposto à luz
          if (kind[i] === 1 || kind[i] === 2) { const c = warm[i]; warm[i] = pack(((c & 255) * 0.62) | 0, (((c >> 8) & 255) * 0.62) | 0, (((c >> 16) & 255) * 0.66) | 0, 255); }
        }
      }
    };
    for (let n = 0; n < 62; n++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rd - 0.9 * ts);
      stamp(((Math.cos(a) * r + CX) / PX) | 0, ((Math.sin(a) * r + CY) / PX) | 0, 1 + ((rnd() * 2) | 0), 1 + ((rnd() * 1.5) | 0), n, 0);
    }
    for (let n = 0; n < 20; n++) {       // lajes maiores, perto da borda
      const a = rnd() * TAU, r = Rd - (0.5 + rnd() * 1.6) * ts;
      stamp(((Math.cos(a) * r + CX) / PX) | 0, ((Math.sin(a) * r + CY) / PX) | 0, 4 + ((rnd() * 5) | 0), 3 + ((rnd() * 3) | 0), 100 + n, 1);
    }
    // ---------- capim seco ----------
    for (let n = 0; n < 150; n++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rd - 1.3 * ts);
      const X = ((Math.cos(a) * r + CX) / PX) | 0, Y = ((Math.sin(a) * r + CY) / PX) | 0;
      const i0 = Y * GW + X;
      if (kind[i0] !== 1) continue;
      const blades = 2 + ((rnd() * 3) | 0);
      for (let b = 0; b < blades; b++) {
        const bx = X + b * 1 - 1, h = 2 + ((rnd() * 3) | 0), lean = rnd() < 0.5 ? 0 : 1;
        for (let k = 0; k < h; k++) {
          const xx = bx + (k > 1 ? lean : 0), yy = Y - k;
          if (xx < 0 || yy < 0 || xx >= GW) continue;
          const i = yy * GW + xx;
          if (kind[i] !== 1 && kind[i] !== 8) continue;
          setW(i, k === h - 1 ? [168, 146, 78] : [118, 98, 50]);
          kind[i] = 8; sTf[i] = 0.5 + rnd() * 0.1;
        }
      }
    }
    // ---------- rachaduras (máscara desenhada num canvas) ----------
    const mc = mk(GW, GH), mg = mc.getContext('2d');
    mg.strokeStyle = '#fff'; mg.lineCap = 'round'; mg.lineJoin = 'round';
    const fissure = (x, y, ang, len, w, depth) => {
      let a = ang, d = 0, n = 0;
      while (d < len) {
        a += (rnd() - 0.5) * 0.6;
        const st = 6 + rnd() * 8, nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st;
        if (Math.hypot(nx, ny) > Rd - 0.9 * ts) break;
        mg.lineWidth = Math.max(1, w * (1 - 0.55 * d / len));
        mg.beginPath(); mg.moveTo((x + CX) / PX, (y + CY) / PX); mg.lineTo((nx + CX) / PX, (ny + CY) / PX); mg.stroke();
        x = nx; y = ny; d += st; n++;
        if (depth < 2 && n > 2 && rnd() < 0.1) fissure(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 0.6), len * 0.5, w * 0.7, depth + 1);
      }
    };
    const starts = [[-3.2, 1.2, 0.3, 6], [2.4, -2.6, 2.4, 6.5], [0.5, 5.2, -0.2, 5.5], [-7.2, -1.4, 0.55, 4.5], [6.5, 3.4, 3.0, 5]];
    for (const s of starts) fissure(s[0] * ts, s[1] * ts, s[2], s[3] * ts, 1.6, 0);
    const mimg = mg.getImageData(0, 0, GW, GH).data;
    const crack = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (mimg[i * 4 + 3] > 110 && warm[i] && (kind[i] === 1 || kind[i] === 2 || kind[i] === 5 || kind[i] === 8 || kind[i] === 4)) crack[i] = 1;
    // ---------- poças ----------
    const pud = new Uint8Array(N);
    const puddles = [[-2.6, 1.9, 1.5, 0.75], [3.7, -0.7, 1.05, 0.55], [0.6, 6.3, 1.6, 0.75], [-8.1, 2.1, 0.95, 0.5], [7.6, 3.2, 1.15, 0.6], [-3.3, -7.1, 1.25, 0.6], [2.2, -5.7, 0.8, 0.45]];
    for (const [pcx, pcy, prx, pry] of puddles) {
      const x0 = (pcx - prx - 1) * ts, x1 = (pcx + prx + 1) * ts, y0 = (pcy - pry - 1) * ts, y1 = (pcy + pry + 1) * ts;
      for (let Y = Math.max(0, ((y0 + CY) / PX) | 0); Y < Math.min(GH, ((y1 + CY) / PX) | 0); Y++) {
        for (let X = Math.max(0, ((x0 + CX) / PX) | 0); X < Math.min(GW, ((x1 + CX) / PX) | 0); X++) {
          const x = (X + 0.5) * PX - CX, y = (Y + 0.5) * PX - CY;
          const e = Math.pow((x / ts - pcx) / prx, 2) + Math.pow((y / ts - pcy) / pry, 2);
          const w = 1 + (vnoise(X / 3.2, Y / 3.2, 83) - 0.5) * 0.75;
          const i = Y * GW + X;
          if (e < w && warm[i] && kind[i] !== 3 && kind[i] !== 9) pud[i] = 1;
        }
      }
    }
    // ---------- pós-passe: rachaduras e poças, gelo, neve, película ----------
    const cool32 = new Uint32Array(N), sC = new Uint32Array(N), fC = new Uint32Array(N), iC = new Uint32Array(N);
    const sT = new Uint8Array(N), cT = new Uint8Array(N), fT = new Uint8Array(N).fill(255), iT = new Uint8Array(N), iM = new Uint8Array(N);
    const near = (arr, X, Y, r) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = X + dx, yy = Y + dy;
        if (xx >= 0 && yy >= 0 && xx < GW && yy < GH && arr[yy * GW + xx]) return true;
      }
      return false;
    };
    const unpack = c => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
    for (let Y = 0; Y < GH; Y++) {
      const y = (Y + 0.5) * PX - CY;
      for (let X = 0; X < GW; X++) {
        const i = Y * GW + X;
        if (!warm[i]) continue;
        const x = (X + 0.5) * PX - CX, rad = Math.hypot(x, y);
        const hv = hash(X, Y, 80), iTr = clamp(((rad / Rd) * 232 + (vnoise(X / 5, Y / 5, 84) - 0.5) * 36) | 0, 0, 255);
        let top = kind[i] !== 3 && kind[i] !== 9;
        if (crack[i] && top) {
          // fresta escura com beira clara do lado da luz (baixo-direita)
          const dark = !crack[i - 1] || !crack[i - GW] ? [34, 24, 20] : [16, 11, 10];
          setW(i, dark); kind[i] = 6; sTf[i] = 1.2;
          iM[i] = 1; iT[i] = iTr; iC[i] = packRGB(hv < 0.4 ? ICEP[5] : hv < 0.75 ? ICEP[4] : ICEP[3]);
          if (!crack[i - 1] && !crack[i - GW] && hv < 0.9) iC[i] = packRGB(ICEP[6]);
        } else if (pud[i] && top) {
          const rowBand = ((Y + (X >> 1)) % 9) === 0;
          let rgb = mix([22, 29, 40], [40, 54, 72], vnoise(X / 5, Y / 5, 85));
          if (rowBand && hv < 0.7) rgb = [112, 134, 158];
          else if (hv < 0.04) rgb = [150, 170, 192];
          if (!pud[i - 1] || !pud[i - GW]) rgb = [30, 22, 18];
          setW(i, rgb); kind[i] = 7; sTf[i] = 1.2;
          iM[i] = 1; iT[i] = iTr;
          iC[i] = packRGB(rowBand ? ICEP[6] : hv < 0.5 ? ICEP[4] : ICEP[3]);
          if (!pud[i - 1] || !pud[i - GW]) iC[i] = packRGB(ICEP[2]);
        } else if (top && kind[i] !== 7 && kind[i] !== 6) {
          // beira das frestas: terra úmida mais escura; e geada que a onda de gelo deixa
          if (near(crack, X, Y, 1) || near(pud, X, Y, 1)) { const c = unpack(warm[i]); setW(i, [c[0] * 0.66, c[1] * 0.66, c[2] * 0.7]); }
          else if (hv < 0.36 && (near(crack, X, Y, 3) || near(pud, X, Y, 3))) {
            iM[i] = 2; iT[i] = iTr; iC[i] = packRGB(hv < 0.12 ? ICEP[6] : hv < 0.24 ? ICEP[5] : ICEP[4]);
          }
        }
        // icicles do penhasco
        if (icicle[i]) { iM[i] = 1; iT[i] = clamp(205 + hv * 50, 0, 255) | 0; iC[i] = packRGB(ICEP[Math.min(6, 6 - (icicle[i] - 1))]); }
        // cor fria e neve
        const w = unpack(warm[i]);
        cool32[i] = packRGB(cool(w));
        const nzc = fbm(X / 13, Y / 13, 86);
        cT[i] = clamp((nzc * 150 + hv * 55 + (rad / Rd) * 40) | 0, 0, 255);
        sT[i] = clamp((sTf[i] * 255) | 0, 0, 255);
        // cor da neve: sastrugi (estrias na direção do vento) em três tons
        const wc = X * WX + Y * WY, pc = -X * WY + Y * WX;
        const st = vnoise(pc / 2.6, wc / 20, 87) * 0.62 + vnoise(pc / 1.2, wc / 8, 88) * 0.38;
        let tone = 3 + (st - 0.5) * 3.6 + (hash(X, Y, 89) - 0.5) * 0.7;
        if (kind[i] === 3) tone -= 0.8;                       // o penhasco fica na sombra
        else if (x < 0) tone += 0.25;
        if (hash(X, Y, 92) > 0.992) tone = 5.4;               // brilho
        sC[i] = packRGB(rampAt(SNOW, tone));
        // película de gelo: manchas que refletem o céu
        if (top && kind[i] !== 6 && kind[i] !== 7 && rad < Rd * 0.93 && fbm(X / 11, Y / 11, 81) > 0.6) {
          const diag = ((X + Y * 0.8) % 21);
          let c = mix(cool(w), [140, 190, 226], 0.55);
          if (diag < 3) c = [214, 238, 252];
          else if (diag < 5) c = mix(c, [190, 224, 244], 0.5);
          fC[i] = packRGB(c);
          fT[i] = clamp((vnoise(X / 7, Y / 7, 82) * 150 + hv * 40) | 0, 0, 254);
          sT[i] = clamp(sT[i] + 90, 0, 255);
        }
      }
    }
    // contorno escuro em volta da silhueta da plataforma
    const edgeL = [];
    for (let Y = 1; Y < GH - 1; Y++) for (let X = 1; X < GW - 1; X++) {
      const i = Y * GW + X;
      if (warm[i]) continue;
      if (warm[i - 1] || warm[i + 1] || warm[i - GW] || warm[i + GW]) edgeL.push(i);
    }
    for (const i of edgeL) { warm[i] = pack(8, 10, 16, 255); cool32[i] = warm[i]; sT[i] = 255; cT[i] = 255; kind[i] = 9; }
    // pontos de brilho (neve e gelo brilham)
    const spk = [];
    for (let n = 0; n < 900; n++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * (Rd - 0.4 * ts);
      const X = ((Math.cos(a) * r + CX) / PX) | 0, Y = ((Math.sin(a) * r + CY) / PX) | 0;
      const i = Y * GW + X;
      if (warm[i] && kind[i] !== 9) spk.push(X, Y, i, rnd());
    }
    const cv = mk(GW, GH), im = cv.getContext('2d').createImageData(GW, GH);
    return {
      ts, GW, GH, N, W: GW * PX, H: GH * PX, cx: CX, cy: CY, D, Rd,
      warm, cool: cool32, sC, fC, iC, sT, cT, fT, iT, iM, kind,
      cv, im, out: new Uint32Array(im.data.buffer), key: '', spk
    };
  }

  /** Recompõe o piso. p = { cold, snow, film, ice } (0..1). Barato quando nada mudou. */
  function paintFloor(F, p) {
    const q = v => clamp((v * 48) | 0, 0, 48);
    const key = q(p.cold) + ',' + q(p.snow) + ',' + q(p.film) + ',' + q(p.ice);
    if (key === F.key) return;
    F.key = key;
    const k = q(p.cold) / 48 * 255, s = q(p.snow) / 48 * 262, f = q(p.film) / 48 * 255, ic = q(p.ice) / 48 * 262;
    const { warm, cool: cl, sC, fC, iC, sT, cT, fT, iT, iM, out, N } = F;
    for (let i = 0; i < N; i++) {
      let c = warm[i];
      if (!c) { out[i] = 0; continue; }
      if (cT[i] < k) c = cl[i];
      const sd = s - sT[i];
      if (sd > 0) c = sd < 7 ? avg(sC[i], c) : sC[i];
      if (fT[i] < f) c = fC[i];
      if (iM[i] && iT[i] < ic) c = iC[i];
      out[i] = c;
    }
    F.cv.getContext('2d').putImageData(F.im, 0, 0);
  }

  function drawFloor(ctx, F, ax, ay) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.drawImage(F.cv, ax - F.cx, ay - F.cy, F.W, F.H);
    ctx.restore();
  }

  /** Brilhos que piscam sobre a neve e o gelo. */
  function drawSparkle(ctx, F, ax, ay, now, p) {
    const s = clamp(p.snow, 0, 1) * 262, ic = clamp(p.ice, 0, 1) * 262;
    if (s < 20 && ic < 10) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a = p.a == null ? 1 : p.a;
    const sp = F.spk;
    for (let n = 0; n < sp.length; n += 4) {
      const i = sp[n + 2];
      const onIce = F.iM[i] === 1 && F.iT[i] < ic;
      if (!onIce && !(F.sT[i] < s - 8)) continue;
      const ph = (now * (0.5 + sp[n + 3]) + sp[n + 3] * 17) % 1;
      if (ph > 0.14) continue;
      const k = Math.sin(ph / 0.14 * Math.PI) * a * (onIce ? 1 : 0.8);
      const x = ax - F.cx + sp[n] * PX, y = ay - F.cy + sp[n + 1] * PX;
      ctx.globalAlpha = k;
      ctx.fillStyle = '#e8f6ff';
      ctx.fillRect(x, y, PX, PX);
      if (k > 0.45) {
        ctx.globalAlpha = k * 0.6;
        ctx.fillRect(x - PX, y, PX, PX); ctx.fillRect(x + PX, y, PX, PX); ctx.fillRect(x, y - PX, PX, PX); ctx.fillRect(x, y + PX, PX, PX);
      }
    }
    ctx.restore();
  }

  /** Frente da onda de gelo: faixa brilhante e geada que corre do centro até a borda. */
  function drawFrostFront(ctx, ax, ay, r, wd, a, now) {
    if (a <= 0.01 || r < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const r0 = Math.max(0, r - wd);
    const g = ctx.createRadialGradient(ax, ay, r0, ax, ay, r + wd * 0.35);
    g.addColorStop(0, 'rgba(110,190,255,0)');
    g.addColorStop(0.62, 'rgba(120,200,255,0.28)');
    g.addColorStop(0.9, 'rgba(226,248,255,0.62)');
    g.addColorStop(1, 'rgba(170,220,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ax, ay, r + wd * 0.4, 0, TAU); ctx.fill();
    const n = Math.ceil(TAU * r / (PX * 3.2));
    for (let i = 0; i < n; i++) {
      const an = i / n * TAU + hash(i, 1, 120) * 0.06;
      const jr = r + (hash(i, 2, 120) - 0.55) * wd * 0.55;
      const tw = 0.55 + 0.45 * Math.sin(now * 9 + hash(i, 3, 120) * 20);
      ctx.globalAlpha = clamp(a * tw, 0, 1);
      ctx.fillStyle = hash(i, 4, 120) < 0.3 ? '#ffffff' : '#a8e0ff';
      const big = hash(i, 5, 120) < 0.18 ? 2 : 1;
      ctx.fillRect(sn(ax + Math.cos(an) * jr), sn(ay + Math.sin(an) * jr), PX * big, PX * big);
    }
    ctx.restore();
  }

  /** Anel de neve que se espalha pelo chão (rajada das asas, pouso). */
  function drawSnowRing(ctx, cx, cy, r, wd, a, seed, ry) {
    if (a <= 0.01 || r < 3) return;
    ctx.save();
    const n = Math.ceil(TAU * r / (PX * 2.6));
    for (let i = 0; i < n; i++) {
      const an = i / n * TAU + hash(i, seed, 130) * 0.05;
      const jr = r + (hash(i, 2, 130 + seed) - 0.7) * wd;
      const al = a * (0.35 + 0.65 * hash(i, 3, 130 + seed));
      const hh = hash(i, 4, 130 + seed);
      ctx.globalAlpha = clamp(al, 0, 1);
      ctx.fillStyle = hh < 0.5 ? '#ffffff' : hh < 0.82 ? '#dcecfa' : '#b0cce6';
      const big = hh > 0.86 ? 2 : 1;
      const lift = (hash(i, 5, 130 + seed) * 10) * (1 - a * 0.3);
      ctx.fillRect(sn(cx + Math.cos(an) * jr), sn(cy + Math.sin(an) * jr * (ry || 0.8) - lift), PX * big, PX * big);
    }
    ctx.restore();
  }

  /* ================= rochas ================= */
  /** Rocha 2×2 (seed 1..4): crista de pedra marrom em facetas, com neve que acumula nas faces de cima. */
  function makeRock(seed) {
    const rnd = mulberry(seed * 7919 + 13);
    const W = 54, H = 82, cx = W >> 1, by = H - 9, N = W * H;
    const np = 3 + (rnd() < 0.5 ? 1 : 0);
    const peaks = [];
    for (let i = 0; i < np; i++) {
      const x = -12 + i * (24 / (np - 1)) + (rnd() - 0.5) * 5;
      peaks.push({ x, h: 24 + rnd() * 24 - Math.abs(x) * 0.45 + (i === 1 ? 12 : 0), w: 8 + rnd() * 6 });
    }
    const topAt = x => {
      let m = 11 * Math.max(0, 1 - Math.pow(Math.abs(x) / 20, 2));
      for (const p of peaks) {
        const q = Math.abs(x - p.x) / p.w;
        if (q < 1) { const v = p.h * (1 - Math.pow(q, 1.2)); if (v > m) m = v; }
      }
      return m + (vnoise(x / 3.2, 5, seed) - 0.5) * 3.2;
    };
    const warm = new Uint32Array(N), coolA = new Uint32Array(N), sC = new Uint32Array(N), sT = new Uint8Array(N), cT = new Uint8Array(N), body = new Uint8Array(N);
    const tops = new Float32Array(W);
    for (let X = 0; X < W; X++) tops[X] = topAt(X - cx);
    for (let Y = 0; Y < H; Y++) {
      for (let X = 0; X < W; X++) {
        const x = X - cx, hgt = by - Y, i = Y * W + X;
        const top = tops[X];
        if (hgt < 0 || hgt > top || top < 3) continue;
        const xw = x + (vnoise(x / 6, hgt / 6, seed + 2) - 0.5) * 5, yw = hgt * 0.72 + (vnoise(x / 6 + 9, hgt / 5, seed + 3) - 0.5) * 4;
        const gx = Math.floor(xw / 9), gy = Math.floor(yw / 9);
        let d1 = 1e9, d2 = 1e9, fcx = 0, fid = 0;
        for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
          const ux = gx + k, uy = gy + j;
          const qx = (ux + 0.1 + hash(ux, uy, seed + 4) * 0.8) * 9, qy = (uy + 0.1 + hash(ux, uy, seed + 5) * 0.8) * 9;
          const dd = Math.hypot(xw - qx, yw - qy);
          if (dd < d1) { d2 = d1; d1 = dd; fcx = qx; fid = hash(ux, uy, seed + 6); } else if (dd < d2) d2 = dd;
        }
        let pk = peaks[0];
        for (const p of peaks) if (Math.abs(p.x - x) < Math.abs(pk.x - x)) pk = p;
        const nxf = clamp((fcx - pk.x) / pk.w, -1, 1);
        const L = 0.5 - 0.4 * nxf + (fid - 0.5) * 0.4 - (x - pk.x > 0 ? 0.12 : 0);
        const slope = Math.abs(tops[Math.min(W - 1, X + 1)] - tops[Math.max(0, X - 1)]) / 2;
        const dTop = top - hgt;
        let nup = clamp(1 - dTop / 9, 0, 1) * (1 - clamp(slope / 1.7, 0, 1) * 0.7);
        const hv = hash(X, Y, seed + 7);
        let t = 2.3 + L * 4.4 - clamp(1 - hgt / 16, 0, 1) * 1.5;
        const strata = Math.sin(hgt * 0.55 + vnoise(x / 6, hgt / 3, seed + 8) * 5);
        if (strata > 0.82) t -= 0.9;
        if (hv < 0.06) t -= 0.8; else if (hv > 0.96) t += 0.8;
        if (d2 - d1 < 1.15) { t = Math.min(t, 1.1); nup *= 0.55; }
        if (dTop < 1.4) t = Math.max(t, 4.2) - (L < 0.35 ? 1.6 : 0);
        const w = rampAt(ROCKW, t);
        warm[i] = packRGB(mix(w, [w[0] * 0.95, w[1] * 0.88, w[2] * 0.82], 0.5));
        coolA[i] = packRGB(cool(w));
        body[i] = 1;
        let st = 1 - nup * 0.96 + (hv - 0.5) * 0.2;
        if (strata > 0.7 && slope < 1.2) st -= 0.22;
        sT[i] = clamp((st * 255) | 0, 0, 255);
        cT[i] = clamp(((vnoise(x / 5, hgt / 5, seed + 9) * 0.7 + hv * 0.3) * 230) | 0, 0, 255);
        const tone = 2.4 + (L - 0.4) * 3.4 + nup * 1.3 + (hash(X, Y, seed + 10) - 0.5) * 0.6;
        sC[i] = packRGB(rampAt(SNOW, tone));
      }
    }
    // contorno e monte de neve na base (cresce a barlavento = esquerda)
    const skirt = new Uint8Array(N);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const i = Y * W + X;
      if (body[i]) continue;
      const x = X - cx, hgt = by - Y;
      if (hgt < -2) continue;
      if (hgt >= 0) {
        const nb = (X > 0 && body[i - 1]) || (X < W - 1 && body[i + 1]) || (Y > 0 && body[i - W]) || (Y < H - 1 && body[i + W]);
        if (nb) { warm[i] = pack(12, 10, 14, 255); coolA[i] = warm[i]; sT[i] = 252; cT[i] = 255; continue; }
      }
      const half = x < 0 ? 24 : 20;
      const mh = 8 * (1 - Math.pow(Math.abs(x + 1) / half, 2)) + (vnoise(x / 4, 3, seed + 11) - 0.5) * 2.4;
      if (hgt >= -1 && hgt < mh) {
        skirt[i] = 1;
        sT[i] = clamp((0.12 + 0.55 * (hgt / 8) + (hash(X, Y, seed + 12) - 0.5) * 0.14) * 255, 0, 255) | 0;
        const tone = 3 + (hgt < 2 ? -1 : 0.4) + (hash(X, Y, seed + 13) - 0.5);
        sC[i] = packRGB(rampAt(SNOW, tone));
      }
    }
    const cv = mk(W, H), im = cv.getContext('2d').createImageData(W, H);
    return { W, H, cx, by, N, warm, cool: coolA, sC, sT, cT, body, skirt, cv, im, out: new Uint32Array(im.data.buffer), key: '', rw: 26 * PX };
  }

  function paintRock(R, p) {
    const q = v => clamp((v * 40) | 0, 0, 40);
    const key = q(p.cold) + ',' + q(p.snow);
    if (key === R.key) return;
    R.key = key;
    const k = q(p.cold) / 40 * 255, s = q(p.snow) / 40 * 262;
    for (let i = 0; i < R.N; i++) {
      if (R.skirt[i]) { R.out[i] = s > R.sT[i] ? R.sC[i] : 0; continue; }
      let c = R.warm[i];
      if (!c) { R.out[i] = 0; continue; }
      if (R.cT[i] < k) c = R.cool[i];
      const sd = s - R.sT[i];
      if (sd > 0) c = sd < 6 ? avg(R.sC[i], c) : R.sC[i];
      R.out[i] = c;
    }
    R.cv.getContext('2d').putImageData(R.im, 0, 0);
  }

  /** (cx, baseY) = meio da base da rocha no chão. */
  function drawRock(ctx, R, cx, baseY, o) {
    ctx.save();
    // sombra no chão (a luz vem da esquerda)
    const cold = clamp(o.snow || 0, 0, 1);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = cold > 0.5 ? '#141c30' : '#1a1210';
    ctx.beginPath(); ctx.ellipse(cx + 12, baseY + 2, 27, 8, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(R.cv, Math.round(cx - R.cx * PX), Math.round(baseY - R.by * PX), R.W * PX, R.H * PX);
    ctx.restore();
  }

  /* ================= cristais ================= */
  /** Cristal de gelo: prisma hexagonal com duas faces visíveis e ponta facetada, mais dois menores. */
  function makeCrystal(seed, hC, wC) {
    const rnd = mulberry(seed * 131 + 7);
    const W = Math.ceil(wC * 2.6) + 4, H = Math.ceil(hC * 1.12) + 6, cx = W >> 1, by = H - 3, N = W * H;
    const mainA = (rnd() - 0.5) * 0.16;
    const pr = [
      { bx: -wC * 0.62, a: -0.34 - rnd() * 0.18, L: hC * (0.5 + rnd() * 0.14), w: wC * 0.34 },
      { bx: wC * 0.58, a: 0.3 + rnd() * 0.22, L: hC * (0.42 + rnd() * 0.14), w: wC * 0.3 },
      { bx: 0, a: mainA, L: hC, w: wC * 0.5 }
    ];
    const base = new Uint32Array(N), glw = new Uint32Array(N);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const x = X - cx + 0.5, y = by - Y - 0.5;
      let hit = -1, fU = 0, fV = 0, edgeD = 9, tipD = 9;
      for (let k = 0; k < pr.length; k++) {
        const p = pr[k], sa = Math.sin(p.a), ca = Math.cos(p.a);
        const v = (x - p.bx) * sa + y * ca, u = (x - p.bx) * ca - y * sa;
        const tipH = p.w * 1.6;
        const wv = v > p.L - tipH ? p.w * Math.max(0, (p.L - v) / tipH) : (v < 1.5 ? p.w * 0.92 : p.w);
        if (v >= 0 && v <= p.L && Math.abs(u) <= wv) { hit = k; fU = u / Math.max(0.5, wv); fV = v / p.L; edgeD = wv - Math.abs(u); tipD = v > p.L - tipH ? 1 : 0; }
      }
      if (hit < 0) continue;
      const i = Y * W + X, hv = hash(X, Y, seed + 20);
      let t;
      const fa = Math.abs(fU);
      if (tipD) t = fU < 0 ? 5.2 : 3.2;                                 // ponta: duas facetas
      else if (fU < -0.36) t = 4.6;                                    // face da esquerda, clara
      else if (fU < 0.36) t = 3.7;
      else t = 2.2;                                                     // face da direita, escura
      t += (fV - 0.5) * 1.4 + (hit === 2 ? 0 : -0.5);
      if (fV < 0.12) t = lerp(t, 5, 0.5);                              // base geada
      if (Math.abs(fa - 0.36) < 0.07 && !tipD) t += 1.5;               // aresta com brilho
      if (hv < 0.02) t = 6.4;
      let rgb = rampAt(ICEP, t);
      if (edgeD < 1.1 || (fV < 0.02)) rgb = ICEP[0];
      else if (edgeD < 2 && fU > 0) rgb = mix(rgb, ICEP[0], 0.4);
      base[i] = packRGB(rgb);
      if (edgeD > 1.4 && fU > -0.5 && fU < 0.42 && fV > 0.12 && fV < 0.94 && hit === 2) {
        glw[i] = pack(190, 236, 255, hv < 0.5 ? 255 : 190);
      } else if (edgeD > 1.4 && fV > 0.2 && fV < 0.92 && fU > -0.5 && fU < 0.4) glw[i] = pack(150, 214, 255, 150);
    }
    return { W, H, cx, by, base: toCanvas(base, W, H), glow: toCanvas(glw, W, H), hC, wC };
  }

  /**
   * Desenha um cristal com o pé em (x, y). o: { grow 0..1 (nasce do chão), lift px (levita), glow 0..1, now, shadow 0..1 }
   */
  function drawCrystal(ctx, C, x, y, o) {
    const g = clamp(o.grow == null ? 1 : o.grow, 0, 1);
    if (g <= 0.01) return;
    const lift = o.lift || 0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (o.shadow !== 0) {
      const sh = (o.shadow == null ? 1 : o.shadow) * g;
      ctx.globalAlpha = 0.3 * sh * (1 / (1 + lift / 90));
      ctx.fillStyle = '#10182c';
      ctx.beginPath(); ctx.ellipse(x + 5, y + 1, C.wC * PX * 1.05 * (1 / (1 + lift / 160)), C.wC * PX * 0.34, 0, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const sy = Math.floor(C.H * (1 - g)), sh2 = C.H - sy;
    const dx = Math.round(x - C.cx * PX), dy = Math.round(y - lift - C.by * PX) + sy * PX;
    ctx.drawImage(C.base, 0, sy, C.W, sh2, dx, dy, C.W * PX, sh2 * PX);
    const gl = clamp(o.glow || 0, 0, 1.4);
    if (gl > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(gl * 0.8, 0, 1);
      ctx.drawImage(C.glow, 0, sy, C.W, sh2, dx, dy, C.W * PX, sh2 * PX);
      ctx.restore();
      glow(ctx, x, y - lift - C.hC * PX * 0.5 * g, C.wC * PX * 2.6, C.hC * PX * 0.9, gl * 0.55 * g, 'rgba(170,226,255,0.8)', 'rgba(90,170,255,0.22)');
      return;
    }
    ctx.restore();
  }

  /** Estilhaço pequeno que gira no ar. */
  function drawShardSprite(ctx, C, x, y, spin, tilt, a) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(tilt);
    const sx = Math.max(0.22, Math.abs(Math.cos(spin)));
    ctx.scale(sx, 1);
    ctx.drawImage(C.base, -C.W * PX / 2, -C.H * PX / 2, C.W * PX, C.H * PX);
    ctx.restore();
  }

  /* ================= estilhaços de gelo (cristais pequenos que nascem e voam) ================= */
  const NSHARD = 40;
  let shardPlan = null;
  function shardsOf(ts) {
    if (shardPlan && shardPlan.ts === ts) return shardPlan;
    const rnd = mulberry(9021);
    const list = [];
    for (let i = 0; i < NSHARD; i++) {
      const a = rnd() * TAU, r = 3.6 + Math.sqrt(rnd()) * 7.0;
      const fly = i % 3 === 0;
      const x0 = Math.cos(a) * r * ts, y0 = Math.sin(a) * r * ts;
      let x1 = x0, y1 = y0;
      const flightDx = (200 + rnd() * 160), flightDy = flightDx * 0.38 + (rnd() - 0.5) * 60;
      if (fly) {
        x1 = x0 + flightDx; y1 = y0 + flightDy;
        const rr = Math.hypot(x1, y1), lim = (10.2 + rnd() * 0.7) * ts;
        if (rr > lim) { x1 *= lim / rr; y1 *= lim / rr; }
      }
      list.push({ r, x0, y0, x1, y1, fly, v: i % 3, h: rnd(), sc: 0.8 + rnd() * 0.6, arc: 70 + rnd() * 80, dur: 1.5 + rnd() * 1.0, w: rnd() < 0.5 ? 1 : -1 });
    }
    shardPlan = { ts, list, sprites: [makeCrystal(31, 13, 3.6), makeCrystal(32, 17, 4.2), makeCrystal(33, 10, 3.2)] };
    return shardPlan;
  }
  /** Estado do estilhaço k: 'none' | 'ground' (nasce, espera ou já pousou) | 'fly'. */
  function shardMode(ts, k, o) {
    const P = shardsOf(ts), s = P.list[k];
    const t0 = o.i0 + (s.r / (R_PLAT * 1.13)) * (o.i1 - o.i0);
    const age = o.t - t0;
    if (age <= 0) return 'none';
    return s.fly && age >= 1.1 + s.h * 1.6 && age < 1.1 + s.h * 1.6 + s.dur ? 'fly' : 'ground';
  }
  /** Posição no chão (relativa ao centro) e profundidade para ordenar com os personagens. */
  function shardGroundY(ts, k) {
    const s = shardsOf(ts).list[k];
    return s.fly ? s.y1 : s.y0;
  }
  /**
   * Um estilhaço: nasce quando a onda de gelo passa (i0..i1); alguns se soltam, giram no vento e caem
   * perto da borda; os outros ficam como cristaizinhos no chão. o: { t, i0, i1, now }. air=true desenha só os que voam.
   */
  function drawShard(ctx, ax, ay, ts, k, o, air) {
    const P = shardsOf(ts), s = P.list[k], sp = P.sprites[s.v];
    const t0 = o.i0 + (s.r / (R_PLAT * 1.13)) * (o.i1 - o.i0);
    const age = o.t - t0;
    if (age <= 0) return;
    const grow = smooth(age / 0.7);
    const launch = 1.1 + s.h * 1.6;
    if (!s.fly) { if (!air) drawCrystal(ctx, sp, ax + s.x0, ay + s.y0, { grow, shadow: 1, glow: 0.2 + 0.2 * Math.sin(o.now * 3 + k), now: o.now }); return; }
    if (age < launch) {
      if (!air) drawCrystal(ctx, sp, ax + s.x0, ay + s.y0, { grow, glow: 0.3 + 0.7 * smooth((age - launch + 0.6) / 0.6), now: o.now });
      return;
    }
    const u = clamp((age - launch) / s.dur, 0, 1);
    if (u >= 1) {
      if (!air) drawCrystal(ctx, sp, ax + s.x1, ay + s.y1, { grow: 1, shadow: 1, glow: 0.12 + 0.12 * Math.sin(o.now * 2.4 + k), now: o.now });
      return;
    }
    if (!air) return;
    const x = lerp(s.x0, s.x1, u) + Math.sin(u * 9 + k) * 6;
    const z = Math.sin(Math.PI * Math.pow(u, 0.8)) * s.arc;
    const y = lerp(s.y0, s.y1, u);
    const spin = u * 22 * s.w + k;
    drawShardSprite(ctx, sp, ax + x, ay + y - z - sp.H * PX * 0.4, spin, Math.sin(u * 7 + k) * 0.5, 1);
    glow(ctx, ax + x, ay + y - z - sp.H * PX * 0.4, 26, 18, 0.4, 'rgba(190,232,255,0.8)', 'rgba(100,170,255,0.2)');
    ctx.save();
    ctx.globalAlpha = 0.25 * (1 - z / 170);
    ctx.fillStyle = '#10182c';
    ctx.beginPath(); ctx.ellipse(ax + x, ay + y, 9, 4, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ================= fundo: vale, picos e nuvens ================= */
  let BD = null;
  const patCache = new WeakMap();
  function makeBackdrop(ts) {
    if (BD && BD.ts === ts) return BD;
    // vale: campo de florestas, prados, rochas, neve e rios, tudo afogado em névoa azul
    const VS = 192, vd = new Uint32Array(VS * VS), HZ = [172, 194, 218];
    for (let Y = 0; Y < VS; Y++) for (let X = 0; X < VS; X++) {
      const nA = pfbm(X / 32, Y / 32, 6, 21), nB = pfbm(X / 12, Y / 12, 16, 22), hv = hash(X, Y, 23);
      let c;
      if (nA > 0.56) c = nB > 0.5 ? [46, 74, 68] : [32, 56, 54];
      else if (nA > 0.45) c = nB > 0.5 ? [98, 112, 88] : [120, 124, 100];
      else c = nB > 0.55 ? [214, 226, 240] : [132, 146, 164];
      if (nA > 0.56 && hv < 0.3) c = [60, 92, 80];
      if (hv < 0.04) c = [c[0] * 0.8, c[1] * 0.8, c[2] * 0.85];
      if (Math.abs(pfbm(X / 48, Y / 48, 4, 25) - 0.5) < 0.011) c = [92, 144, 184];
      c = mix(c, HZ, 0.46);
      vd[Y * VS + X] = packRGB(c);
    }
    const valley = toCanvas(vd, VS, VS);
    // picos em três planos (painel com céu): lado iluminado à esquerda, neve acima da linha
    const RWc = Math.round(64 * ts / PX), RHc = Math.round(17 * ts / PX), rd = new Uint32Array(RWc * RHc);
    const SKY0 = [128, 170, 222], SKY1 = [206, 224, 242];
    for (let Y = 0; Y < RHc; Y++) {
      const k = Y / RHc;
      const c = mix(SKY0, SKY1, Math.pow(k, 0.8));
      for (let X = 0; X < RWc; X++) rd[Y * RWc + X] = packRGB(hash(X, Y, 301) < 0.02 * (1 - k) ? [226, 238, 252] : c);
    }
    const ranges = [
      { base: RHc * 0.74, amp: RHc * 0.46, f: 46, s: 311, col: [136, 156, 188], snow: 0.58, haze: 0.42 },
      { base: RHc * 0.88, amp: RHc * 0.5, f: 33, s: 321, col: [100, 122, 158], snow: 0.55, haze: 0.22 },
      { base: RHc * 1.0, amp: RHc * 0.44, f: 24, s: 331, col: [72, 92, 128], snow: 0.6, haze: 0.06 }
    ];
    for (const R of ranges) {
      const hAt = X => {
        const n = vnoise(X / R.f, 4, R.s), r = 1 - Math.abs(2 * vnoise(X / (R.f * 0.5), 8, R.s + 1) - 1);
        return R.amp * (0.22 + 0.78 * (n * 0.55 + Math.pow(r, 1.6) * 0.65)) * (0.55 + 0.45 * Math.sin(X / (R.f * 3.1) + R.s));
      };
      for (let X = 0; X < RWc; X++) {
        const h0 = hAt(X), top = R.base - h0, slope = hAt(X + 3) - hAt(X - 3);
        for (let Y = Math.max(0, Math.floor(top)); Y < RHc; Y++) {
          const depth = (Y - top) / R.amp, hv = hash(X, Y, R.s + 2);
          let c = R.col;
          const lit = slope > 0.5 ? 1 : slope < -0.5 ? -1 : 0;
          c = [c[0] + lit * 18 - depth * 22, c[1] + lit * 20 - depth * 20, c[2] + lit * 22 - depth * 14];
          if (hv < 0.06) c = [c[0] * 0.86, c[1] * 0.86, c[2] * 0.9];
          const snowLine = top + R.amp * (1 - R.snow) * 0.6 + (vnoise(X / 5, Y / 5, R.s + 3) - 0.5) * R.amp * 0.18;
          if (Y < snowLine && h0 > R.amp * 0.3) c = lit < 0 ? [172, 190, 216] : [236, 244, 253];
          c = mix(c, [190, 208, 230], R.haze + Math.max(0, depth - 0.3) * 0.5);
          rd[Y * RWc + X] = packRGB(c);
        }
      }
    }
    // pé dos picos esmaece para a névoa (a base fica em alfa 0)
    for (let Y = RHc - 28; Y < RHc; Y++) {
      const a = Math.pow(1 - (Y - (RHc - 28)) / 28, 1.2);
      for (let X = 0; X < RWc; X++) {
        const i = Y * RWc + X, c = rd[i];
        const al = (a * 255) | 0;
        rd[i] = ((c & 0xffffff) | ((hash(X, Y, 302) < a ? 255 : 0) << 24)) >>> 0;
        void al;
      }
    }
    const ridge = toCanvas(rd, RWc, RHc);
    // nuvens (padrão que emenda), em versão clara e versão de tempestade
    const CS = 192;
    const mkCloud = (bright) => {
      const cd = new Uint32Array(CS * CS);
      for (let Y = 0; Y < CS; Y++) for (let X = 0; X < CS; X++) {
        const d = pfbm(X / 46, Y / 30, 4, 41) * 0.6 + pfbm(X / 22, Y / 14, 8, 42) * 0.4;
        const a = smooth((d - 0.44) / 0.17);
        if (a <= 0 || a < BAYER[(Y & 3) * 4 + (X & 3)] * 0.92) continue;
        const up = pfbm(X / 46, (Y - 4) / 30, 4, 41) * 0.6 + pfbm(X / 22, (Y - 4) / 14, 8, 42) * 0.4;
        const sh = clamp((up - d) * 9 + (0.55 - d) * 2, -1, 1.3);
        let c;
        if (bright) c = sh > 0.75 ? [190, 208, 232] : sh > 0.3 ? [214, 227, 244] : sh > -0.3 ? [236, 243, 251] : [252, 253, 255];
        else c = sh > 0.75 ? [74, 88, 112] : sh > 0.3 ? [96, 110, 134] : sh > -0.3 ? [120, 134, 158] : [150, 164, 186];
        cd[Y * CS + X] = packRGB(c);
      }
      return toCanvas(cd, CS, CS);
    };
    BD = { ts, valley, ridge, RWc, RHc, cloudB: mkCloud(true), cloudD: mkCloud(false), CS };
    return BD;
  }

  function pattern(ctx, c) {
    let m = patCache.get(ctx);
    if (!m) { m = new Map(); patCache.set(ctx, m); }
    let p = m.get(c);
    if (!p) { p = ctx.createPattern(c, 'repeat'); m.set(c, p); }
    return p;
  }
  /** Preenche a vista com um padrão, deslocado (ox, oy) e aumentado `sc` vezes a grade do jogo. */
  function fillPat(ctx, c, x0, y0, w, h, sc, ox, oy, alpha) {
    if (alpha <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const k = PX * sc;
    ctx.translate(ox, oy);
    ctx.scale(k, k);
    ctx.fillStyle = pattern(ctx, c);
    ctx.fillRect((x0 - ox) / k, (y0 - oy) / k, w / k, h / k);
    ctx.restore();
  }

  /**
   * Fora da plataforma: céu e picos ao norte, vale e mar de nuvens em volta.
   * o: { s (vento acumulado px), storm 0..1 (nuvens escuras), cover 0..1 (parede de nuvens sobre os picos), cloud 0..1 (quantidade) }
   */
  function drawBackdrop(ctx, ax, ay, ts, o) {
    const B = makeBackdrop(ts);
    const cam = G.Camera;
    const x0 = cam.left() - 96, y0 = cam.top() - 96, w = cam.w + 192, h = cam.h + 192;
    const cx = cam.x, cy = cam.y;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // vale
    fillPat(ctx, B.valley, x0, y0, w, h, 2, -cx * 0.06, -cy * 0.06, 1);
    // painel dos picos (ao norte)
    const rw = B.RWc * PX, rh = B.RHc * PX;
    const rx = ax - rw / 2 + (cx - ax) * 0.05, ry = ay - 12.4 * ts - rh + (cy - ay) * 0.04;
    ctx.fillStyle = '#80aade';
    ctx.fillRect(x0, y0, w, Math.max(0, ry - y0) + 2);
    ctx.drawImage(B.ridge, rx, ry, rw, rh);
    // mar de nuvens baixo (atrás da plataforma), duas camadas em velocidades diferentes
    const stm = clamp(o.storm, 0, 1), cl = clamp(o.cloud == null ? 0.5 : o.cloud, 0, 1);
    const sA = o.s * 0.16, sB = o.s * 0.3;
    fillPat(ctx, B.cloudB, x0, y0, w, h, 3, sA - cx * 0.12, -cy * 0.1 + 30, (0.5 + 0.5 * cl) * (1 - stm));
    fillPat(ctx, B.cloudD, x0, y0, w, h, 3, sA - cx * 0.12, -cy * 0.1 + 30, (0.5 + 0.5 * cl) * stm);
    // sombra da montanha sobre as nuvens
    ctx.save();
    const sg = ctx.createRadialGradient(ax, ay + 3.2 * ts, ts * 8, ax, ay + 3.2 * ts, ts * 17);
    sg.addColorStop(0, 'rgba(24,34,56,0.5)'); sg.addColorStop(1, 'rgba(24,34,56,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(ax - ts * 18, ay - ts * 10, ts * 36, ts * 30);
    ctx.restore();
    fillPat(ctx, B.cloudB, x0, y0, w, h, 2, sB - cx * 0.22, -cy * 0.2 + 90, (0.2 + 0.7 * cl) * (1 - stm) * 0.7);
    fillPat(ctx, B.cloudD, x0, y0, w, h, 2, sB - cx * 0.22, -cy * 0.2 + 90, (0.2 + 0.7 * cl) * stm * 0.85);
    // parede de nuvens que apaga os picos
    const cover = clamp(o.cover, 0, 1);
    if (cover > 0.01) {
      const g = ctx.createLinearGradient(0, ry, 0, ry + rh);
      g.addColorStop(0, `rgba(196,208,226,${(cover * 0.96).toFixed(3)})`);
      g.addColorStop(1, `rgba(184,198,220,${(cover * 0.75).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(rx - 4, ry - 2, rw + 8, rh + 4);
      ctx.fillRect(x0, y0, w, Math.max(0, ry - y0));
      fillPat(ctx, B.cloudD, x0, y0, w, h, 3, o.s * 0.5 - cx * 0.3, -cy * 0.3 + 200, cover * 0.9);
    }
    ctx.restore();
  }

  /* ================= neve, vento, folhas ================= */
  const LAYERS = {
    far:  { n: 720, v: 0.62, fall: 26, par: 0.86, sw: 1.3, swa: 5, maxLen: 2, col: '#b7cde6', a: 0.55, size: [1, 1, 1, 2] },
    mid:  { n: 440, v: 1.0, fall: 40, par: 0.5, sw: 1.7, swa: 8, maxLen: 6, col: '#e4effa', a: 0.85, size: [1, 1, 2, 2] },
    near: { n: 190, v: 1.55, fall: 66, par: 0.0, sw: 2.1, swa: 14, maxLen: 12, col: '#ffffff', a: 0.95, size: [1, 2, 2, 3] }
  };
  /**
   * Neve em faixas inclinadas. o: { layer, t, s (vento acumulado px), sp (px/s), I (0..1.4), clear:{x,y,r,k}, low }
   * view: { x, y, w, h } em coordenadas do mundo. Posições saem só de t e s: debugSeek funciona.
   */
  function drawSnow(ctx, view, o) {
    const L = LAYERS[o.layer];
    const I = clamp(o.I, 0, 1.5);
    if (I < 0.02) return;
    const n = Math.round(L.n * (o.low ? 0.5 : 1) * (0.55 + 0.45 * Math.min(1, I)));
    const M = 48, W = view.w + 2 * M, H = view.h + 2 * M;
    const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()];
    const used = [0, 0, 0, 0, 0, 0];
    const clr = o.clear;
    const seedL = o.layer === 'far' ? 1 : o.layer === 'mid' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const thr = hash(i, 1, 300 + seedL);
      const vis = clamp((I * 1.3 - thr * 1.2) * 3, 0, 1);
      if (vis <= 0) continue;
      const f = 0.75 + 0.5 * hash(i, 2, 300 + seedL);
      const bx = hash(i, 3, 300 + seedL) * W, by = hash(i, 4, 300 + seedL) * H;
      const ds = o.s * L.v * f;
      const sw = Math.sin(o.t * L.sw * f + hash(i, 5, 300 + seedL) * TAU) * L.swa;
      let sx = mod(bx + WX * ds - view.x * L.par + sw, W), sy = mod(by + WY * ds + o.t * L.fall * f - view.y * L.par, H);
      let x = view.x - M + sx, y = view.y - M + sy;
      let al = vis;
      if (clr && clr.k > 0.01) {
        const dx = x - clr.x, dy = (y - clr.y) * 1.2, d = Math.hypot(dx, dy), R = clr.r * 1.2;
        if (d < R) {
          const kk = clr.k * (1 - smooth(d / R));
          al *= 1 - kk * 0.96;
          const dd = d || 1;
          x += dx / dd * kk * clr.r * 0.4; y += dy / dd * kk * clr.r * 0.3;
        }
      }
      if (al < 0.05) continue;
      const sz = L.size[(hash(i, 6, 300 + seedL) * 4) | 0];
      const len = Math.min(L.maxLen, Math.floor((o.sp || 0) * L.v * f / 170));
      const b = al > 0.66 ? 2 : al > 0.33 ? 1 : 0;
      const path = buckets[b * 2], tail = buckets[b * 2 + 1];
      const sz2 = sz * PX;
      path.rect(sn(x), sn(y), sz2, sz2);
      used[b * 2] = 1;
      for (let j = 1; j <= len; j++) {
        tail.rect(sn(x - j * PX * sz), sn(y - Math.round(j * WY / WX) * PX * sz * 0.6), sz2, sz2);
        used[b * 2 + 1] = 1;
      }
    }
    ctx.save();
    ctx.fillStyle = L.col;
    for (let b = 0; b < 3; b++) {
      const av = [0.4, 0.7, 1][b] * L.a;
      if (used[b * 2]) { ctx.globalAlpha = av; ctx.fill(buckets[b * 2]); }
      if (used[b * 2 + 1]) { ctx.globalAlpha = av * 0.5; ctx.fill(buckets[b * 2 + 1]); }
    }
    ctx.restore();
  }

  /** Redemoinho de neve junto ao chão. o: { k 0..1, h px, r px, t, seed, lean px } */
  function drawWhirl(ctx, x, y, o) {
    if (o.k <= 0.02) return;
    const n = 54;
    ctx.save();
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const u = i / n, hh = u * o.h * (0.7 + 0.5 * hash(i, 1, o.seed + 140) * u);
        const ang = o.t * (5.2 - u * 2.2) + hash(i, 2, o.seed + 140) * TAU + u * 4.5;
        const front = Math.sin(ang) > 0;
        if (front !== (pass === 1)) continue;
        const rad = o.r * (0.22 + 0.78 * Math.pow(u, 0.75)) * (0.8 + 0.4 * hash(i, 3, o.seed + 140));
        const px = x + Math.cos(ang) * rad + (o.lean || 0) * u * u;
        const py = y - hh + Math.sin(ang) * rad * 0.38;
        ctx.globalAlpha = o.k * (1 - u * 0.6) * (0.45 + 0.55 * hash(i, 4, o.seed + 140)) * (front ? 1 : 0.6);
        ctx.fillStyle = hash(i, 5, o.seed + 140) < 0.55 ? '#ffffff' : '#cfe2f4';
        ctx.fillRect(sn(px), sn(py), hash(i, 6, o.seed + 140) < 0.3 ? 2 * PX : PX, PX);
      }
    }
    // poeira de neve na base
    for (let i = 0; i < 18; i++) {
      const a = hash(i, 7, o.seed + 140) * TAU, r = o.r * (0.5 + hash(i, 8, o.seed + 140) * 0.9);
      ctx.globalAlpha = o.k * 0.5 * hash(i, 9, o.seed + 140);
      ctx.fillStyle = '#e4effa';
      ctx.fillRect(sn(x + Math.cos(a + o.t * 3) * r), sn(y + Math.sin(a + o.t * 3) * r * 0.36), PX * 2, PX);
    }
    ctx.restore();
  }

  /** Neve que o vento arranca do topo das rochas, em bandeira. */
  function drawPlume(ctx, x, y, o) {
    if (o.k <= 0.02) return;
    ctx.save();
    const n = 30;
    for (let i = 0; i < n; i++) {
      const age = mod(o.t * (0.55 + hash(i, 1, 150) * 0.5) + hash(i, 2, 150), 1);
      const len = (30 + 90 * o.k) * (0.5 + hash(i, 3, 150));
      const px = x + WX * age * len + (hash(i, 4, 150) - 0.5) * 8;
      const py = y + WY * age * len * 0.8 + age * 10 + (hash(i, 5, 150) - 0.5) * 6 * age;
      ctx.globalAlpha = o.k * (1 - age) * (0.4 + 0.5 * hash(i, 6, 150));
      ctx.fillStyle = hash(i, 7, 150) < 0.6 ? '#ffffff' : '#cfe2f4';
      ctx.fillRect(sn(px), sn(py), age < 0.4 ? 2 * PX : PX, PX);
    }
    ctx.restore();
  }

  /** Poeira, folhas secas e terra levadas pelo vento, rente ao chão. o: { t, s, k, ax, ay, ts } */
  function drawLeaves(ctx, o) {
    if (o.k <= 0.02) return;
    const { ax, ay, ts } = o;
    const span = ts * 40, nL = 16, nD = 90;
    ctx.save();
    // poeira
    ctx.fillStyle = '#b89a6c';
    for (let i = 0; i < nD; i++) {
      const thr = hash(i, 1, 160);
      const vis = clamp((o.k * 1.2 - thr * 0.9) * 3, 0, 1);
      if (vis <= 0) continue;
      const ds = o.s * (0.9 + hash(i, 2, 160) * 0.8);
      const x = ax - span / 2 + mod(hash(i, 3, 160) * span + WX * ds, span);
      const y = ay + (hash(i, 4, 160) - 0.5) * ts * 18 + Math.sin(o.t * 2 + i) * 4;
      ctx.globalAlpha = vis * 0.4 * (0.5 + 0.5 * hash(i, 5, 160));
      ctx.fillRect(sn(x), sn(y), PX * (hash(i, 6, 160) < 0.25 ? 2 : 1), PX);
      if (hash(i, 7, 160) < 0.4) ctx.fillRect(sn(x - 2 * PX), sn(y), PX, PX);
    }
    // folhas que rolam e saltam
    const cols = ['#9a6228', '#7a4c24', '#b4822e', '#5e5424', '#8a3e1c'];
    for (let i = 0; i < nL; i++) {
      const thr = hash(i, 1, 170);
      const vis = clamp((o.k * 1.3 - thr * 1.0) * 3, 0, 1);
      if (vis <= 0) continue;
      const ds = o.s * (0.55 + hash(i, 2, 170) * 0.5);
      const x = ax - span / 2 + mod(hash(i, 3, 170) * span + WX * ds, span);
      const lane = ay + (hash(i, 4, 170) - 0.45) * ts * 14;
      const hopP = o.t * (2.4 + hash(i, 5, 170) * 1.6) + hash(i, 6, 170) * TAU;
      const hop = Math.abs(Math.sin(hopP)) * (7 + 14 * hash(i, 7, 170));
      const y = lane - hop;
      const ph = Math.floor(hopP * 1.5 + i) % 3;
      ctx.globalAlpha = vis * 0.95;
      ctx.fillStyle = cols[i % cols.length];
      if (ph === 0) { ctx.fillRect(sn(x), sn(y), PX * 3, PX * 2); ctx.fillRect(sn(x) + PX, sn(y) - PX, PX, PX); }
      else if (ph === 1) { ctx.fillRect(sn(x), sn(y), PX * 2, PX * 2); ctx.fillRect(sn(x) + 2 * PX, sn(y) + PX, PX, PX); }
      else { ctx.fillRect(sn(x), sn(y), PX * 2, PX); ctx.fillRect(sn(x) + PX, sn(y) + PX, PX * 2, PX); }
      ctx.globalAlpha = vis * 0.25;
      ctx.fillStyle = '#000';
      ctx.fillRect(sn(x), sn(lane + 6), PX * 3, PX);
    }
    ctx.restore();
  }

  /* ================= tela inteira ================= */
  /**
   * Ajuste de cor e luz da cena inteira.
   * o: { dark 0..1, cold 0..1 (tinge de azul), fog 0..1 (névoa branca nas bordas), flash 0..1, vig 0..1, sun 0..1 }
   */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.sun > 0.01) {
      // dia limpo: luz alta e quente do canto superior esquerdo
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(w * 0.12, -h * 0.1, 10, w * 0.12, -h * 0.1, Math.max(w, h) * 0.95);
      g.addColorStop(0, `rgba(255,238,200,${(0.2 * o.sun).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,238,200,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.cold > 0.01) {
      ctx.globalAlpha = clamp(o.cold, 0, 1) * 0.3;
      ctx.fillStyle = 'rgb(58,86,130)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    if (o.dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.44, Math.min(w, h) * 0.2, w / 2, h * 0.46, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(14,22,40,${(o.dark * 0.2).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(10,16,32,${(o.dark * 0.62).toFixed(3)})`);
      g.addColorStop(1, `rgba(4,8,20,${clamp(o.dark * 1.05, 0, 0.92).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (o.fog > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.18, w / 2, h * 0.5, Math.max(w, h) * 0.7);
      g.addColorStop(0, 'rgba(208,224,242,0)');
      g.addColorStop(0.55, `rgba(206,222,242,${(o.fog * 0.22).toFixed(3)})`);
      g.addColorStop(1, `rgba(196,214,238,${clamp(o.fog * 0.7, 0, 0.9).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (o.vig > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(2,6,16,${clamp(o.vig * 0.7, 0, 0.9).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalAlpha = clamp(o.flash, 0, 0.7);
      ctx.fillStyle = 'rgb(176,218,255)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    PX, WX, WY, hash, smooth, cell, glow, mix, vnoise, fbm, R_PLAT,
    makeFloor, paintFloor, drawFloor, drawSparkle, drawFrostFront, drawSnowRing,
    makeRock, paintRock, drawRock,
    makeCrystal, drawCrystal, drawShard, shardMode, shardGroundY, shardsOf, NSHARD,
    makeBackdrop, drawBackdrop,
    drawSnow, drawWhirl, drawPlume, drawLeaves, drawGrade
  };
})();
