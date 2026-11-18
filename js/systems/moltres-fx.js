/* ============ moltres-fx.js — pixel art procedural do Moltres na fenda ============
 * "A Chama da Ilha". Plataforma circular de basalto no alto de uma ilha vulcânica: lajes
 * hexagonais com cinza e rachaduras estreitas que brilham em brasa, quatro fendas diagonais
 * onde a lava corre bem fundo, um fosso de lava em volta com colunas de basalto irregulares
 * (prismas hexagonais com 3 faces), paredão da cratera e, ao longe, a silhueta de um vulcão com
 * fumaça. Coluna de fogo em pixel art, cauda de asa e brasas suspensas, chama que se inclina
 * com a rajada, anel de fogo nas rachaduras, auréola de fumaça iluminada por trás.
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, colunas, vulcão, auréola) são
 * rasterizadas uma vez; o resto sai de funções do tempo, para o debugSeek funcionar.
 */
G.MoltresFX = (() => {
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
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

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
    g.addColorStop(0, inner || 'rgba(255,200,110,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,100,28,0.28)');
    g.addColorStop(1, 'rgba(200,40,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  /* ---------- paletas ---------- */
  // basalto: 0 fresta, 1..7 do mais escuro ao mais claro (cinza quente com cinza vulcânica no topo)
  const BAS = [[18, 13, 12], [28, 21, 19], [39, 30, 27], [53, 42, 38], [70, 55, 47], [90, 74, 64], [116, 98, 84], [146, 130, 114]];
  // lava: da crosta escura ao branco-amarelado
  const LAV = [[34, 10, 7], [74, 18, 9], [128, 34, 12], [196, 62, 18], [244, 108, 30], [255, 168, 56], [255, 226, 128]];
  const HEAT = [170, 66, 26];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  /* ---------- prisma hexagonal (coluna de basalto) ---------- */
  /**
   * Rasteriza uma coluna hexagonal (topo plano, três faces visíveis) em células.
   * L = destino { w, h, base, glow, warm (Uint32Array), ok(X,Y) opcional, cover opcional }.
   * (cx,cy) = centro da base em células; r = raio do hexágono; h = altura; o.seed, o.tone, o.glow (0..1).
   */
  function prism(L, cx, cy, r, h, o) {
    const sd = o.seed | 0, tone = o.tone || 0, gl = o.glow || 0;
    const lim = adx => Math.min(r * 0.866, 1.732 * (r - adx));
    const X0 = Math.floor(cx - r), X1 = Math.ceil(cx + r);
    for (let X = X0; X <= X1; X++) {
      const dx = X + 0.5 - cx, adx = Math.abs(dx);
      if (adx > r) continue;
      const Lm = lim(adx);
      const Y0 = Math.floor(cy - h - Lm), Y1 = Math.ceil(cy + Lm);
      for (let Y = Y0; Y <= Y1; Y++) {
        if (X < 0 || Y < 0 || X >= L.w || Y >= L.h) continue;
        const dyc = Y + 0.5 - cy;
        if (dyc < -Lm - h || dyc > Lm) continue;
        if (L.ok && !L.ok(X, Y)) continue;
        const i = Y * L.w + X;
        const hv = hash(X, Y, sd + 5);
        let t, rgb;
        if (dyc <= Lm - h) {
          // topo
          const u = dyc + h;
          const e = Math.min(Lm - Math.abs(u), (r - adx) * 0.5);
          t = 5 + tone;
          if (e < 0.95) t = (dx < 0 && u < 0) || (u < -Lm * 0.4 && dx < r * 0.2) ? 6 + tone : 3 + tone;
          else {
            const nz = vnoise(X / 5, Y / 5, sd);
            if (nz > 0.64 && hv < 0.6) t += 1;
            else if (nz < 0.34 && hv < 0.55) t -= 1;
            if (hv < 0.03) t -= 2; else if (hv > 0.985) t += 1;
            if (dx < 0 && u < 0) t += (hv < 0.5 ? 1 : 0);
          }
          t = clamp(t, 0, 7);
          rgb = BAS[t];
          // brasa leve no topo das colunas do fosso (lava iluminando por baixo)
          if (gl > 0 && t <= 4 && hv < 0.08) rgb = mix(rgb, HEAT, 0.35 * gl);
          L.base[i] = pack(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 255);
          if (L.warm) {
            const wk = t >= 5 ? 1 : 0.6;
            L.warm[i] = pack(255 * wk | 0, 150 * wk | 0, 72 * wk | 0, 255);
          }
        } else {
          // faces laterais: esquerda média, frente média-escura, direita escura
          const face = dx < -r * 0.5 ? 0 : dx > r * 0.5 ? 2 : 1;
          t = [4, 3, 2][face] + tone;
          const dBase = Lm - dyc;                 // 0 = beira de baixo
          if (adx > r * 0.5 - 0.7 && adx < r * 0.5 + 0.5) t -= 1;    // aresta vertical
          if (dBase < 1.2) t = 0 + (tone > 0 ? 1 : 0);
          else {
            const nz = vnoise(X / 3, Y / 9, sd + 3);
            if (nz > 0.66 && hv < 0.55) t += 1;
            else if (nz < 0.32) t -= 1;
            if (hv < 0.04) t -= 1;
          }
          t = clamp(t, 0, 7);
          rgb = BAS[t];
          if (gl > 0 && dBase < 9) rgb = mix(rgb, HEAT, clamp((1 - dBase / 9) * 0.78 * gl, 0, 0.8));
          L.base[i] = pack(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 255);
          if (L.glow) {
            const seam = (adx > r * 0.5 - 0.7 && adx < r * 0.5 + 0.5);
            if ((dBase < 7 && hv < 0.55 * (1 - dBase / 8)) || (seam && hv < 0.35 && dBase < 22)) {
              const q = hash(X, Y, sd + 9);
              L.glow[i] = q < 0.2 ? pack(255, 232, 150, 235) : q < 0.6 ? pack(255, 160, 56, 230) : pack(238, 84, 28, 220);
            }
          }
          if (L.warm) L.warm[i] = pack(face === 0 ? 150 : face === 1 ? 92 : 58, face === 0 ? 70 : 38, face === 0 ? 34 : 18, 255);
        }
        if (L.cover) L.cover[i] = 1;
      }
    }
  }

  /* ================= PILARES (aglomerado de colunas) ================= */
  /** Pilar 2×2: sete colunas de basalto de alturas diferentes com brasa nas frestas. */
  function makePillar(seed, ts) {
    const W = Math.ceil(ts * 2.5 / PX), H = Math.ceil(ts * 2.9 / PX);
    const L = { w: W, h: H, base: new Uint32Array(W * H), glow: new Uint32Array(W * H), warm: new Uint32Array(W * H) };
    const cx0 = W / 2, by0 = H - ts * 0.78 / PX;      // centro da base do aglomerado (células)
    const rr = ts * 0.37 / PX;
    const cols = [];
    const R1 = rr * 1.72;
    cols.push({ x: 0, y: 0, h: (ts * 1.55 + hash(seed, 1, 3) * ts * 0.35) / PX });
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + Math.PI / 6 + (hash(seed, k, 4) - 0.5) * 0.18;
      cols.push({
        x: Math.cos(a) * R1 * (0.96 + hash(seed, k, 5) * 0.1), y: Math.sin(a) * R1 * 0.86,
        h: (ts * (0.55 + hash(seed, k, 6) * 0.95)) / PX
      });
    }
    // as de trás primeiro (y menor), a do centro por último entre as do meio
    cols.sort((a, b) => a.y - b.y);
    for (const c of cols) prism(L, cx0 + c.x, by0 + c.y, rr * (0.92 + hash(seed, c.h | 0, 7) * 0.12), c.h, { seed: seed * 13 + (c.h | 0), tone: c.y > 0 ? 0 : -0, glow: 0.5 });
    const mkc = arr => {
      const c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H);
      new Uint32Array(im.data.buffer).set(arr);
      g.putImageData(im, 0, 0);
      return c;
    };
    return { W, H, base: mkc(L.base), glow: mkc(L.glow), warm: mkc(L.warm), ax: cx0, ay: by0 };
  }
  /** (cx, baseY) = centro da base no mundo. o.ember 0..1 brasa das frestas; o.warm 0..1 luz laranja vinda de longe. */
  function drawPillar(ctx, P, cx, baseY, o) {
    const x = Math.round(cx - P.ax * PX), y = Math.round(baseY - P.ay * PX);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // sombra
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#0a0605';
    ctx.beginPath(); ctx.ellipse(cx + 2, baseY + 2, P.W * PX * 0.38, P.W * PX * 0.14, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(P.base, x, y, P.W * PX, P.H * PX);
    const em = (o && o.ember) || 0;
    if (em > 0.01 || (o && o.warm > 0.01)) {
      ctx.globalCompositeOperation = 'lighter';
      if (em > 0.01) {
        ctx.globalAlpha = clamp(em * (0.8 + 0.2 * Math.sin((o.now || 0) * 3 + cx)), 0, 1);
        ctx.drawImage(P.glow, x, y, P.W * PX, P.H * PX);
      }
      if (o && o.warm > 0.01) {
        ctx.globalAlpha = clamp(o.warm * 0.24, 0, 1);
        ctx.drawImage(P.warm, x, y, P.W * PX, P.H * PX);
      }
    }
    ctx.restore();
  }

  /* ================= PISO ================= */
  /**
   * Piso da arena, centrado no ponto (arena.x, arena.y). Usa a grade de tiles real (tileKind) para que a
   * arte case com a colisão: chão, fendas de lava (diagonais), fosso de lava e as quatro colunas 2×2.
   * Retorna as camadas pré-pintadas e as listas que alimentam o brilho/chama animados.
   */
  function makeFloor(ts, tileKind, bridgeAt) {
    const half = Math.ceil(ts * 14.6), GW = Math.ceil(half * 2 / PX), HALF = GW * PX / 2;
    const N = GW * GW;
    const cls = new Uint8Array(N);       // 1 chão, 2 chão sob pilar, 3 fenda, 4 fosso, 5 aro, 6 paredão
    const rad = new Float32Array(N);
    const cx = X => (X + 0.5) * PX - HALF;
    const bridge = new Uint8Array(N);
    for (let Y = 0; Y < GW; Y++) {
      const y = cx(Y);
      for (let X = 0; X < GW; X++) {
        const x = cx(X), i = Y * GW + X;
        rad[i] = Math.hypot(x, y);
        const jx = (vnoise(x / 11, y / 11, 21) - 0.5) * 0.36 * ts + (vnoise(x / 4, y / 4, 22) - 0.5) * 0.12 * ts;
        const jy = (vnoise(x / 11, y / 11, 23) - 0.5) * 0.36 * ts + (vnoise(x / 4, y / 4, 24) - 0.5) * 0.12 * ts;
        const lx = Math.round((x + jx) / ts), ly = Math.round((y + jy) / ts);
        const ad = Math.hypot(lx, ly);
        let k;
        if (ad >= 11) k = 6;
        else if (ad >= 10.5) k = 5;
        else {
          const kk = tileKind(lx, ly);
          k = kk === 'wall' ? 2 : kk === 'liquid' ? (Math.hypot(lx + 0.5, ly + 0.5) >= 7.8 ? 4 : 3) : 1;
          if (k === 1 && bridgeAt(lx, ly)) bridge[i] = 1;
        }
        cls[i] = k;
      }
    }
    // distâncias (chanfro 3-4): do chão até a lava, e da lava até o chão
    const chamfer = pred => {
      const D = new Float32Array(N), INF = 999;
      for (let i = 0; i < N; i++) D[i] = pred(cls[i]) ? 0 : INF;
      for (let Y = 0; Y < GW; Y++) for (let X = 0; X < GW; X++) {
        const i = Y * GW + X;
        let d = D[i];
        if (X > 0) d = Math.min(d, D[i - 1] + 1);
        if (Y > 0) {
          d = Math.min(d, D[i - GW] + 1);
          if (X > 0) d = Math.min(d, D[i - GW - 1] + 1.4);
          if (X < GW - 1) d = Math.min(d, D[i - GW + 1] + 1.4);
        }
        D[i] = d;
      }
      for (let Y = GW - 1; Y >= 0; Y--) for (let X = GW - 1; X >= 0; X--) {
        const i = Y * GW + X;
        let d = D[i];
        if (X < GW - 1) d = Math.min(d, D[i + 1] + 1);
        if (Y < GW - 1) {
          d = Math.min(d, D[i + GW] + 1);
          if (X < GW - 1) d = Math.min(d, D[i + GW + 1] + 1.4);
          if (X > 0) d = Math.min(d, D[i + GW - 1] + 1.4);
        }
        D[i] = d;
      }
      return D;
    };
    const dLava = chamfer(k => k === 3 || k === 4);
    const dGround = chamfer(k => k === 1 || k === 2);
    const FACE = Math.round(ts * 0.62 / PX);
    const face = new Uint8Array(N);
    for (let X = 0; X < GW; X++) {
      let lastG = -999;
      for (let Y = 0; Y < GW; Y++) {
        const k = cls[Y * GW + X];
        if (k === 1 || k === 2) lastG = Y;
        else if ((k === 3 || k === 4) && Y - lastG <= FACE) face[Y * GW + X] = Y - lastG;
      }
    }

    /* ---- rachaduras ---- */
    const paths = [];
    const segN = 9;
    // Caminho curvo: nasce na borda oeste e termina no centro, quebrado em nove rachaduras.
    {
      const pts = [];
      const steps = 74;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const r = lerp(ts * 7.1, ts * 0.12, Math.pow(u, 0.92));
        const th = (200 - 48 * Math.pow(u, 0.8) - 9 * Math.sin(u * 9.4) * (1 - u) + 5 * Math.sin(u * 23) * 0.4) * Math.PI / 180;
        const jit = (hash(s, 5, 91) - 0.5) * ts * 0.22 * (1 - u * 0.5);
        pts.push([Math.cos(th) * r - Math.sin(th) * jit, Math.sin(th) * r + Math.cos(th) * jit]);
      }
      pts[steps] = [0, 0];
      const gap = 0.012;
      for (let g = 0; g < segN; g++) {
        const a = Math.floor((g / segN + (g ? gap : 0)) * steps), b = Math.ceil(((g + 1) / segN - (g < segN - 1 ? gap : 0)) * steps);
        paths.push({ pts: pts.slice(a, b + 1), w: 1.55 - 0.5 * (g / segN), id: g, main: true });
        // ramos curtos
        for (let q = 0; q < 2; q++) {
          if (hash(g, q, 92) < 0.4) continue;
          const kk = Math.floor(lerp(1, Math.max(2, b - a - 1), hash(g, q, 93)));
          const p0 = pts[a + kk];
          if (!p0) continue;
          let ba = Math.atan2(p0[1], p0[0]) + (hash(g, q, 94) < 0.5 ? -1 : 1) * (0.7 + hash(g, q, 95) * 0.5);
          const bp = [p0.slice()];
          let bx = p0[0], by = p0[1];
          const Lb = 3 + Math.floor(hash(g, q, 96) * 4);
          for (let s = 0; s < Lb; s++) {
            ba += (hash(g, q * 9 + s, 97) - 0.5) * 0.7;
            bx += Math.cos(ba) * ts * 0.4; by += Math.sin(ba) * ts * 0.4;
            bp.push([bx, by]);
          }
          paths.push({ pts: bp, w: 0.7, id: g, main: false });
        }
      }
    }
    // rachaduras ambientes: radiais pelos quatro setores (fora das fendas), com ramos; arcos quebrados
    const SPOKES = [45, 135, 225, 315].map(a => a * Math.PI / 180);
    const nMain = 9;
    for (let i = 0; i < nMain; i++) {
      let a0 = (i + hash(i, 1, 101) * 0.8) / nMain * TAU;
      // evita a diagonal das fendas
      for (const sp of SPOKES) { const d = Math.atan2(Math.sin(a0 - sp), Math.cos(a0 - sp)); if (Math.abs(d) < 0.2) a0 += Math.sign(d || 1) * 0.28; }
      const pts = [];
      let a = a0, r = ts * (2.2 + hash(i, 2, 101) * 1.2);
      const end = ts * (6.4 + hash(i, 3, 101) * 1.0);
      let drift = 0;
      while (r < end) {
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        drift = drift * 0.7 + (hash(i, Math.round(r), 102) - 0.5) * 0.5;
        a = a0 + drift * 0.8;
        r += ts * (0.4 + hash(i, Math.round(r) + 1, 103) * 0.3);
      }
      paths.push({ pts, w: 1.05, id: 20, main: true });
      for (let b = 0; b < 3; b++) {
        if (hash(i, b, 104) < 0.58 || pts.length < 5) continue;
        const kk = 1 + Math.floor(hash(i, b, 105) * (pts.length - 3));
        const p0 = pts[kk];
        let ba = Math.atan2(p0[1], p0[0]) + (hash(i, b, 106) < 0.5 ? -1 : 1) * (0.6 + hash(i, b, 107) * 0.5);
        const bp = [p0.slice()];
        let bx = p0[0], by = p0[1];
        const Lb = 3 + Math.floor(hash(i, b, 108) * 4);
        for (let s = 0; s < Lb; s++) {
          ba += (hash(i, b * 9 + s, 109) - 0.5) * 0.6;
          bx += Math.cos(ba) * ts * 0.5; by += Math.sin(ba) * ts * 0.5;
          bp.push([bx, by]);
        }
        paths.push({ pts: bp, w: 0.7, id: 20, main: false });
      }
    }
    [[3.6, 0.4], [6.1, 0.32]].forEach(([rr, cover], ri) => {
      for (let a0 = 0; a0 < TAU; a0 += 0.36) {
        if (hash(Math.round(a0 * 10), ri, 110) > cover) continue;
        const pts = [], Lr = 3 + Math.floor(hash(Math.round(a0 * 10), ri, 111) * 3);
        for (let s = 0; s <= Lr; s++) {
          const a = a0 + s * 0.13, rd = ts * (rr + (hash(s, Math.round(a0 * 10), 112) - 0.5) * 0.3);
          pts.push([Math.cos(a) * rd, Math.sin(a) * rd]);
        }
        paths.push({ pts, w: 0.75, id: 20, main: false });
      }
    });
    // núcleo: dois anéis gravados e uma estrela no centro (acendem no pouso)
    [ts * 0.95, ts * 1.95].forEach((rr, ri) => {
      const pts = [], n = 60;
      for (let s = 0; s <= n; s++) {
        const a = s / n * TAU, rd = rr + (hash(s, ri, 113) - 0.5) * ts * 0.05;
        pts.push([Math.cos(a) * rd, Math.sin(a) * rd]);
      }
      paths.push({ pts, w: 0.8, id: 40, main: false });
    });
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * TAU + 0.3, pts = [[0, 0]];
      let r = 0, aa = a;
      while (r < ts * (0.8 + hash(k, 1, 114) * 0.9)) { r += ts * 0.22; aa += (hash(k, Math.round(r), 115) - 0.5) * 0.4; pts.push([Math.cos(aa) * r, Math.sin(aa) * r]); }
      paths.push({ pts, w: 1.1, id: 41, main: false });
    }

    const cd = new Float32Array(N).fill(9);
    const cid = new Int16Array(N).fill(-1);
    const spots = [];            // [x, y, id] ao longo das rachaduras (chama / brasa)
    paths.forEach((P, pi) => {
      let acc = 0;
      for (let s = 0; s < P.pts.length - 1; s++) {
        const [x0, y0] = P.pts[s], [x1, y1] = P.pts[s + 1];
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (PX * 0.5)));
        for (let k = 0; k <= n; k++) {
          const f = k / n, x = lerp(x0, x1, f), y = lerp(y0, y1, f);
          const taper = P.main ? lerp(1, 0.6, clamp(Math.hypot(x, y) / (ts * 7), 0, 1)) : 1;
          const wc = P.w * taper;
          const X0 = Math.round((x + HALF) / PX), Y0 = Math.round((y + HALF) / PX);
          const rd = Math.ceil(wc + 2.4);
          for (let dy = -rd; dy <= rd; dy++) for (let dx = -rd; dx <= rd; dx++) {
            const X = X0 + dx, Y = Y0 + dy;
            if (X < 0 || Y < 0 || X >= GW || Y >= GW) continue;
            const ii = Y * GW + X;
            if (cls[ii] !== 1 && cls[ii] !== 2) continue;
            const dd = Math.hypot(dx, dy) - wc * 0.55;
            if (dd < cd[ii]) { cd[ii] = dd; cid[ii] = P.id; }
          }
        }
        acc += len;
        if (acc > ts * 0.55 && P.id < 40) {
          acc = 0;
          const jx = Math.round((x0 + HALF) / PX), jy = Math.round((y0 + HALF) / PX);
          const ii = jy * GW + jx;
          if (jx >= 0 && jy >= 0 && jx < GW && jy < GW && (cls[ii] === 1) && hash(pi, s, 116) < 0.85) spots.push([x0, y0, P.id]);
        }
      }
    });

    /* ---- pintura ---- */
    const base = mk(GW, GW), baseG = base.getContext('2d');
    const imB = baseG.createImageData(GW, GW), dB = new Uint32Array(imB.data.buffer);
    const mkLayer = () => { const c = mk(GW, GW), g = c.getContext('2d'), im = g.createImageData(GW, GW); return { c, g, im, d: new Uint32Array(im.data.buffer) }; };
    const lAmb = mkLayer(), lCore = mkLayer(), lSeg = mkLayer(), lHotA = mkLayer(), lHotB = mkLayer(), lRim = mkLayer();
    const cover = new Uint8Array(N);

    // lajes (voronoi) do chão
    const SL = ts * 1.02;
    const ns = Math.ceil(half / SL) + 2, off = ns, nn = off * 2 + 1;
    const sx = [], sy = [], sh = [];
    for (let j = -off; j <= off; j++) for (let i = -off; i <= off; i++) {
      sx.push((i + 0.12 + hash(i, j, 11) * 0.76) * SL);
      sy.push((j + 0.12 + hash(i, j, 12) * 0.76) * SL);
      sh.push(hash(i, j, 13));
    }
    const SI = (i, j) => (j + off) * nn + (i + off);
    // placas da lava (crosta + veios quentes)
    const SL2 = ts * 0.62, off2 = Math.ceil(half / SL2) + 2, nn2 = off2 * 2 + 1;
    const lx_ = [], ly_ = [];
    for (let j = -off2; j <= off2; j++) for (let i = -off2; i <= off2; i++) {
      lx_.push((i + 0.1 + hash(i, j, 31) * 0.8) * SL2);
      ly_.push((j + 0.1 + hash(i, j, 32) * 0.8) * SL2);
    }
    const LX = -0.55, LY = -0.83;
    const seamOf = (x, y, SLx, sxa, sya, offx, nnx) => {
      const i0 = Math.floor(x / SLx), j0 = Math.floor(y / SLx);
      let d1 = 1e12, d2 = 1e12, s1 = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const si = (j0 + dj + offx) * nnx + (i0 + di + offx);
        const ddx = x - sxa[si], ddy = y - sya[si], dd = ddx * ddx + ddy * ddy;
        if (dd < d1) { d2 = d1; d1 = dd; s1 = si; } else if (dd < d2) d2 = dd;
      }
      const e1 = Math.sqrt(d1), e2 = Math.sqrt(d2);
      return { seam: (e2 - e1) * 0.5, s1, e1, dx: x - sxa[s1], dy: y - sya[s1] };
    };
    const put = (arr, i, rgb, a) => { arr[i] = pack(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, a); };
    const R_FADE0 = ts * 12.7, R_FADE1 = ts * 14.45;

    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const i = Y * GW + X, k = cls[i];
        const x = cx(X), y = cx(Y), R = rad[i];
        const hv = hash(X, Y, 17);
        if (k === 1 || k === 2) {
          const v = seamOf(x, y, SL, sx, sy, off, nn);
          const shv = sh[v.s1];
          let t = 4 + (shv < 0.25 ? -1 : shv > 0.78 ? 1 : 0);
          const dot = (v.dx * LX + v.dy * LY) / (v.e1 || 1);
          if (v.seam < PX * 0.8) t = 0;
          else if (v.seam < PX * 2.2) t += dot > 0.15 ? 1 : dot < -0.15 ? -1 : 0;
          const n = vnoise(x / (ts * 1.7), y / (ts * 1.7), 5);
          if (n > 0.62 && hv < 0.55) t += 1; else if (n < 0.3 && hv < 0.5) t -= 1;
          if (hv < 0.035) t += 1; else if (hv > 0.975) t -= 1;
          if (hash(X >> 1, Y >> 1, 19) < 0.04) t -= 1;
          // pontes de pedra: lajes transversais mais claras e gastas
          if (bridge[i]) {
            t = 4 + (((Math.floor((x + y) / (ts * 0.42))) & 1) ? 1 : 0);
            if (Math.abs(((x + y) / (ts * 0.42)) % 1) < 0.07) t = 1;
          }
          // medalhão central: anéis gravados
          if (k === 1 && R < ts * 2.3) {
            t += 1;
            if (Math.abs(R - ts * 0.95) < PX * 0.6 || Math.abs(R - ts * 1.95) < PX * 0.6) t = 0;
            else if (R < ts * 0.3) t = 6;
            else if (R < ts * 1.9 && R > ts * 1.05 && hv < 0.12) t -= 1;
          }
          if (k === 2) t -= 1;
          let rgb = BAS[clamp(t, 0, 7)];
          // cinza vulcânica acumulada nas frestas e em manchas
          const dust = fbm(x / (ts * 0.8) + 3, y / (ts * 0.8), 8);
          if (v.seam < PX * 3.4 && dust > 0.56 && hv < 0.75) rgb = mix(rgb, [150, 138, 124], 0.5 + (dust - 0.56) * 1.2);
          else if (dust > 0.68 && hv < 0.4) rgb = mix(rgb, [132, 120, 106], 0.4);
          // borda do chão: lábio claro e brilho da lava de baixo
          const dl = dLava[i];
          if (dl < 2.3 && k === 1) rgb = mix(rgb, BAS[6], 0.55 - dl * 0.12);
          else if (dl < 3.8 && k === 1) rgb = mix(rgb, BAS[5], 0.18);
          const hk = clamp(1 - dl / 11, 0, 1);
          if (hk > 0) rgb = mix(rgb, HEAT, hk * hk * 0.5);
          if (hk > 0.12 && k === 1) put(lRim.d, i, [255, 112, 30], clamp(Math.round(hk * hk * 150), 0, 150));
          // marcas de queimado perto das rachaduras
          const c = cd[i];
          if (c < 1.9 && cid[i] >= 0) {
            const gid = cid[i];
            const tgt = gid < 9 ? lSeg : gid >= 40 ? lCore : lAmb;
            if (c < 0.75) {
              rgb = BAS[0];
              const q = hash(X, Y, 61);
              put(tgt.d, i, q < 0.12 ? [255, 244, 200] : q < 0.5 ? [255, 218, 110] : [255, 176, 58], 255);
            } else if (c < 1.3) {
              rgb = mix(BAS[1], [90, 24, 10], 0.5);
              put(tgt.d, i, [236, 84, 28], 205);
            } else {
              rgb = mix(rgb, [60, 18, 10], 0.22);
              put(tgt.d, i, [140, 28, 10], 90);
            }
          }
          put(dB, i, rgb, 255);
        } else if (k === 3 || k === 4) {
          // lava funda: crosta escura com veios quentes
          const v = seamOf(x, y, SL2, lx_, ly_, off2, nn2);
          const fc = face[i];
          const dg = dGround[i];
          let rgb;
          if (fc > 0) {
            // parede da fenda/borda vista de frente: basalto escuro com a lava refletindo embaixo
            const dn = fc / FACE;
            const stripe = vnoise(x / 3, y / 14, 41);
            let t = 1 + (stripe > 0.62 ? 1 : 0) + (hv < 0.06 ? 1 : 0) - (stripe < 0.3 ? 1 : 0);
            if (fc === 1) t = Math.max(t, 4);       // lábio iluminado
            rgb = BAS[clamp(t, 0, 7)];
            rgb = mix(rgb, HEAT, clamp(dn * dn * 0.85, 0, 0.8));
            if (fc > FACE - 3) rgb = mix(rgb, LAV[3], 0.4 * (fc - (FACE - 3)) / 3);
          } else {
            let t = Math.floor(fbm(x / (ts * 0.55), y / (ts * 0.55), 12) * 2.3);
            if (v.seam < PX * 1.2) t = 3; else if (v.seam < PX * 2.4) t = 2 - (hv < 0.4 ? 1 : 0);
            // sombra da borda
            if (dg < 6 && k === 4) t -= 1;
            if (dg < 3) t -= 1;
            t = clamp(t, 0, 6);
            rgb = LAV[clamp(t, 0, 6)];
            if (dg < 2.2) rgb = mix(rgb, [20, 8, 6], 0.55);
          }
          put(dB, i, rgb, 255);
        } else {
          // aro e paredão da cratera
          const th = Math.atan2(y, x);
          const nv = vnoise(th * 12, R / (ts * 2.4), 51), nw = vnoise(x / 9, y / 26, 52);
          let t = 1 + (nv > 0.6 ? 1 : 0) + (nw > 0.66 ? 1 : 0) - (nv < 0.28 ? 1 : 0);
          if (hv < 0.05) t += 1;
          if (R > ts * 12) t -= 1;
          if (R > ts * 13) t -= 1;
          if (k === 5) t += 1;
          let rgb = BAS[clamp(t, 0, 6)];
          const hk = clamp(1 - (R - ts * 10.4) / (ts * 2.6), 0, 1);
          if (hk > 0) rgb = mix(rgb, HEAT, hk * hk * 0.45);
          // cinza no alto do paredão
          const dust = fbm(x / (ts * 1.4) + 9, y / (ts * 1.4), 55);
          if (dust > 0.6 && hv < 0.7) rgb = mix(rgb, [110, 100, 92], 0.3);
          let a = 255;
          if (R > R_FADE0) {
            const f = clamp((R_FADE1 - R) / (R_FADE1 - R_FADE0), 0, 1);
            if (f < BAYER[((Y & 3) << 2) | (X & 3)]) a = 0;
          }
          put(dB, i, rgb, a);
          if (k === 5 || R < ts * 11.6) put(lRim.d, i, [255, 100, 24], Math.round(clamp(1 - (R - ts * 10.5) / (ts * 1.2), 0, 1) * 90));
        }
      }
    }

    // pedregulhos grandes soltos no chão (luz do noroeste)
    const rockBlob = (rcx, rcy, rw, rh, sd) => {
      for (let dy = -rh - 1; dy <= rh + 2; dy++) for (let dx = -rw - 1; dx <= rw + 1; dx++) {
        const X = rcx + dx, Y = rcy + dy;
        if (X < 0 || Y < 0 || X >= GW || Y >= GW) continue;
        const ii = Y * GW + X;
        if (cls[ii] !== 1) continue;
        const e = (dx * dx) / (rw * rw) + (dy * dy) / (rh * rh);
        const hh = hash(X, Y, sd);
        if (e <= 1 + (hh - 0.5) * 0.35) {
          const lit = (dx * LX + dy * LY) / Math.max(rw, rh);
          let t = 4 + (lit > 0.25 ? 2 : lit > -0.1 ? 1 : lit < -0.45 ? -1 : 0);
          if (hh < 0.08) t -= 1;
          put(dB, ii, BAS[clamp(t, 1, 7)], 255);
          cover[ii] = 1;
        } else if (dy > 0 && e < 1.7 && hh < 0.8 && dy <= rh + 1) put(dB, ii, BAS[0], 255);
      }
    };
    for (let k = 0; k < 70; k++) {
      const a = hash(k, 1, 121) * TAU, r = ts * (2.6 + Math.sqrt(hash(k, 2, 121)) * 4.7);
      const X = Math.round((Math.cos(a) * r + HALF) / PX), Y = Math.round((Math.sin(a) * r + HALF) / PX);
      if (X < 0 || Y < 0 || X >= GW || Y >= GW || cls[Y * GW + X] !== 1 || cd[Y * GW + X] < 4 || dLava[Y * GW + X] < 7) continue;
      const big = hash(k, 3, 121) < 0.28;
      rockBlob(X, Y, big ? 4 + Math.floor(hash(k, 4, 121) * 3) : 2 + Math.floor(hash(k, 4, 121) * 2), big ? 3 : 2, 130 + k);
    }

    // colunas de basalto irregulares: no fosso (lava aparece entre elas) e no paredão (floresta alta)
    const Lg = { w: GW, h: GW, base: dB, glow: null, warm: null, cover, ok: null };
    const rH = ts * 0.62 / PX;
    const hexes = [];
    const stepX = rH * 1.5 * 1.0, stepY = rH * 1.732;
    for (let gx = 0; gx * stepX < GW; gx++) {
      for (let gy = 0; gy * stepY < GW + 4; gy++) {
        const hx = gx * stepX + hash(gx, gy, 141) * rH * 0.35;
        const hy = gy * stepY + (gx & 1 ? stepY / 2 : 0) + hash(gx, gy, 142) * rH * 0.35;
        const X = Math.round(hx), Y = Math.round(hy);
        if (X < 2 || Y < 2 || X >= GW - 2 || Y >= GW - 2) continue;
        const k = cls[Y * GW + X], R = rad[Y * GW + X] / ts;
        let pr = 0, hh = 0;
        if (k === 4) {
          const band = R < 9.1 ? 0.84 : R < 10.0 ? 0.5 : 0.86;
          pr = band * (fbm(hx / (ts * 0.9 / PX), hy / (ts * 0.9 / PX), 143) < 0.7 ? 1 : 0.45);
          hh = 2 + hash(gx, gy, 144) * (R > 9.6 ? 15 : 10);
        } else if (k === 5 || k === 6) {
          pr = 0.9;
          hh = 5 + hash(gx, gy, 145) * 13 + clamp(R - 10.6, 0, 4) * 2.4;
        } else if (k === 3) {
          // fendas: só uma lasca de basalto de vez em quando
          pr = 0.045;
          hh = 2 + hash(gx, gy, 146) * 4;
        }
        if (pr > 0 && hash(gx, gy, 147) < pr) hexes.push({ X: hx, Y: hy, h: hh, k, R, sd: gx * 31 + gy });
      }
    }
    hexes.sort((a, b) => a.Y - b.Y);
    for (const hx of hexes) {
      const rr = rH * (hx.k === 4 || hx.k === 3 ? 0.78 + hash(hx.sd, 1, 148) * 0.3 : 0.95 + hash(hx.sd, 1, 148) * 0.35);
      Lg.ok = (X, Y) => { const c = cls[Y * GW + X]; return c === 4 || c === 5 || c === 6 || (c === 3 && hx.k === 3); };
      // sombra de contato na lava logo abaixo
      if (hx.k === 4 || hx.k === 3) {
        for (let dy = 0; dy < 3; dy++) for (let dx = -Math.floor(rr); dx <= Math.floor(rr); dx++) {
          const X = Math.round(hx.X + dx), Y = Math.round(hx.Y + rr * 0.86 + dy);
          if (X < 0 || Y < 0 || X >= GW || Y >= GW || (cls[Y * GW + X] !== 4 && cls[Y * GW + X] !== 3) || cover[Y * GW + X]) continue;
          put(dB, Y * GW + X, [18, 6, 5], 255);
        }
      }
      prism(Lg, hx.X, hx.Y, rr, hx.h, { seed: hx.sd, tone: hx.k >= 5 ? -1 - Math.floor(clamp((hx.R - 11) / 1.4, 0, 3)) : 0, glow: hx.k === 4 || hx.k === 3 ? 1 : (hx.R < 12 ? 0.5 : 0.15) });
    }

    // brilho de lava (animado) só onde nada cobre
    for (let Y = 0; Y < GW; Y++) for (let X = 0; X < GW; X++) {
      const i = Y * GW + X, k = cls[i];
      if ((k !== 3 && k !== 4) || cover[i] || face[i]) continue;
      const x = cx(X), y = cx(Y), v = seamOf(x, y, SL2, lx_, ly_, off2, nn2);
      const hv = hash(X, Y, 150);
      if (dGround[i] < 2.2) continue;
      if (v.seam < PX * 1.1) put(lHotA.d, i, hv < 0.3 ? LAV[6] : LAV[5], 235);
      else if (v.seam < PX * 2.5 && hv > 0.35) put(lHotB.d, i, hv < 0.7 ? LAV[4] : LAV[5], 215);
      else if (hv < 0.02) put(lHotB.d, i, LAV[6], 255);
    }

    baseG.putImageData(imB, 0, 0);
    for (const l of [lAmb, lCore, lSeg, lHotA, lHotB, lRim]) l.g.putImageData(l.im, 0, 0);

    // corta cada uma das nove rachaduras do caminho em uma tela só dela
    const segs = [];
    for (let g = 0; g < segN; g++) {
      let x0 = GW, y0 = GW, x1 = -1, y1 = -1;
      for (let i = 0; i < N; i++) if (cid[i] === g && cd[i] < 1.9) {
        const X = i % GW, Y = (i / GW) | 0;
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
      }
      if (x1 < 0) { segs.push(null); continue; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, c = mk(w, h), cg = c.getContext('2d'), im = cg.createImageData(w, h), d = new Uint32Array(im.data.buffer);
      for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) {
        const i = (Y + y0) * GW + (X + x0);
        if (cid[i] === g && cd[i] < 1.9) d[Y * w + X] = lSeg.d[i];
      }
      cg.putImageData(im, 0, 0);
      segs.push({ c, x: x0, y: y0, w, h });
    }
    // tudo junto (para o anel de fogo do pouso)
    const all = mk(GW, GW), ag = all.getContext('2d');
    ag.drawImage(lAmb.c, 0, 0); ag.drawImage(lCore.c, 0, 0); ag.drawImage(lSeg.c, 0, 0);
    const tmp = mk(GW, GW);
    // pontos das chamas: separa por quem comanda o brilho (id da rachadura)
    return {
      base, amb: lAmb.c, core: lCore.c, all, segs, hotA: lHotA.c, hotB: lHotB.c, rim: lRim.c,
      tmp, tctx: tmp.getContext('2d'), half: HALF, GW, spots, segN, ts
    };
  }

  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.base, Math.round(ax - F.half), Math.round(ay - F.half), F.GW * PX, F.GW * PX);
  }
  /** Lava viva (veios que pulsam em contrafase) e o brilho que ela joga nas bordas. heat 0..1. */
  function drawLava(ctx, F, ax, ay, now, heat) {
    const ox = Math.round(ax - F.half), oy = Math.round(ay - F.half), S = F.GW * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp((0.22 + 0.16 * Math.sin(now * 2.3)) * heat, 0, 1);
    ctx.drawImage(F.hotA, ox, oy, S, S);
    ctx.globalAlpha = clamp((0.22 + 0.16 * Math.sin(now * 2.3 + Math.PI + 0.8)) * heat, 0, 1);
    ctx.drawImage(F.hotB, ox, oy, S, S);
    ctx.globalAlpha = clamp((0.45 + 0.1 * Math.sin(now * 1.7)) * heat, 0, 1);
    ctx.drawImage(F.rim, ox, oy, S, S);
    ctx.restore();
  }
  /** Nove rachaduras do caminho: a[i] = brilho 0..1 de cada uma. */
  function drawSegs(ctx, F, ax, ay, a, now) {
    const ox = Math.round(ax - F.half), oy = Math.round(ay - F.half);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    for (let g = 0; g < F.segN; g++) {
      const s = F.segs[g], k = a[g];
      if (!s || k < 0.01) continue;
      ctx.globalAlpha = clamp(k * (0.9 + 0.1 * Math.sin(now * 5 + g * 1.7)), 0, 1);
      ctx.drawImage(s.c, ox + s.x * PX, oy + s.y * PX, s.w * PX, s.h * PX);
    }
    ctx.restore();
  }
  /** Máscara radial (disco com borda suave, ou anel) sobre uma camada de brilho. */
  function bandLayer(ctx, F, src, ox, oy, r, w, a, ring) {
    if (a < 0.01 || r <= 1) return;
    const g = F.tctx, GW = F.GW, c = GW / 2;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, GW, GW);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    let gr;
    if (ring) {
      const R0 = (r + w) / PX;
      gr = g.createRadialGradient(c, c, 0, c, c, R0);
      gr.addColorStop(clamp((r - w) / (r + w), 0, 0.998), 'rgba(0,0,0,0)');
      gr.addColorStop(clamp(r / (r + w), 0.001, 0.999), 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      const Rc = r / PX, sc = w / PX;
      gr = g.createRadialGradient(c, c, 0, c, c, Rc);
      gr.addColorStop(clamp(1 - sc / Rc, 0, 0.999), 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, GW, GW);
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.drawImage(F.tmp, ox, oy, GW * PX, GW * PX);
  }
  /**
   * Brilho das rachaduras ambientes e do núcleo.
   * st: ambA (brilho geral), ambR (raio até onde chega, px; <=0 = tudo), coreA/coreR (anéis e estrela),
   *     ring: { r, w, a } anel de fogo que corre pelas rachaduras (some antes da borda).
   */
  function drawCracks(ctx, F, ax, ay, st) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    const ox = Math.round(ax - F.half), oy = Math.round(ay - F.half), S = F.GW * PX;
    if (st.ambA > 0.01) {
      if (st.ambR > 0) bandLayer(ctx, F, F.amb, ox, oy, st.ambR, st.soft || 40, st.ambA, false);
      else { ctx.globalAlpha = clamp(st.ambA, 0, 1); ctx.drawImage(F.amb, ox, oy, S, S); }
    }
    if (st.coreA > 0.01) {
      if (st.coreR > 0) bandLayer(ctx, F, F.core, ox, oy, st.coreR, st.soft || 40, st.coreA, false);
      else { ctx.globalAlpha = clamp(st.coreA, 0, 1); ctx.drawImage(F.core, ox, oy, S, S); }
    }
    if (st.ring) for (const rg of st.ring) bandLayer(ctx, F, F.all, ox, oy, rg.r, rg.w, rg.a, true);
    ctx.restore();
  }

  /** Chamas nas rachaduras. o: { k(spot) -> 0..1, lean (px, para fora), now, scale }. Cada spot = [x, y, id]. */
  function drawFlames(ctx, F, ax, ay, o) {
    const now = o.now, ts = F.ts;
    ctx.save();
    for (let i = 0; i < F.spots.length; i++) {
      const sp = F.spots[i];
      const k = o.k(sp, i);
      if (k < 0.04) continue;
      const hv = hash(i, 1, 160);
      const Hc = Math.round((2.2 + hv * 3.4) * k * (o.scale || 1) * (0.78 + 0.22 * Math.sin(now * 7.3 + i * 1.9)));
      if (Hc < 1) continue;
      const bx = ax + sp[0], by = ay + sp[1];
      const rr = Math.hypot(sp[0], sp[1]) || 1;
      const ux = sp[0] / rr, uy = sp[1] / rr;
      const lean = (o.lean || 0) * (0.5 + 0.5 * hash(i, 2, 160));
      for (let r = 0; r < Hc; r++) {
        const p = r / Hc;
        const hw = Math.max(0.5, 1.5 * (1 - p * 0.8));
        const sway = Math.sin(now * 5.2 + i * 1.3 + p * 3) * p * 1.2;
        const ox = (ux * lean * p * p * 3 + sway) * PX, oy = uy * lean * p * p * 1.6 * PX;
        const x0 = Math.round((bx + ox) / PX - hw), x1 = Math.round((bx + ox) / PX + hw);
        for (let xx = x0; xx <= x1; xx++) {
          const dc = Math.abs(xx - (bx + ox) / PX) / Math.max(0.5, hw);
          let col;
          if (p < 0.3 && dc < 0.5) col = '#fff3b8';
          else if (p < 0.55 && dc < 0.7) col = '#ffd45a';
          else if (p < 0.8 && dc < 0.9) col = '#ff9526';
          else col = p > 0.82 ? '#a82410' : '#e4421a';
          cell(ctx, xx * PX, by + oy - r * PX, col, (p > 0.86 ? (1 - p) / 0.14 : 1) * 0.9 * clamp(k, 0, 1), 1);
        }
      }
    }
    ctx.restore();
  }

  /** Brasas que sobem das rachaduras e do fosso. I 0..1. */
  function drawEmbers(ctx, F, ax, ay, I, now, ts) {
    if (I <= 0.01) return;
    const n = Math.floor(150 * clamp(I, 0, 1));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      let px, py;
      if (i % 3 === 0 || !F.spots.length) {
        const a = hash(i, 1, 170) * TAU, r = ts * (7.9 + hash(i, 2, 170) * 2.4);
        px = Math.cos(a) * r; py = Math.sin(a) * r;
      } else { const sp = F.spots[Math.floor(hash(i, 1, 171) * F.spots.length)]; px = sp[0]; py = sp[1]; }
      const period = 2.6 + hash(i, 3, 170) * 3.2;
      const ph = (now / period + hash(i, 4, 170)) % 1, age = ph * period;
      const x = ax + px + Math.sin(now * 1.1 + i) * (3 + age * 5) + age * 5;
      const y = ay + py - age * (15 + hash(i, 5, 170) * 22) - ph * ph * 10;
      const a = Math.pow(Math.sin(Math.PI * ph), 0.8) * 0.92;
      cell(ctx, x, y, ph < 0.3 ? '#fff0a8' : ph < 0.62 ? '#ffb03a' : '#ff5a1a', a, hash(i, 6, 170) < 0.15 ? 2 : 1);
    }
    ctx.restore();
  }

  /* ================= cinza ao vento ================= */
  /**
   * Flocos de cinza soprados pela cratera. o: { s (distância de vento acumulada, px), I 0..1, t, now,
   * push(x,y) -> [dx,dy] | null (rajadas), glow 0..1 fração de brasas }.
   */
  function drawAsh(ctx, ax, ay, ts, o) {
    const I = o.I;
    if (I <= 0.01) return;
    const W = ts * 30, H = ts * 21, n = Math.floor(190 * clamp(I, 0, 1));
    ctx.save();
    for (let i = 0; i < n; i++) {
      const sp = 0.55 + hash(i, 1, 180) * 0.9;
      let x = ((hash(i, 2, 180) * W + o.s * sp) % W + W) % W - W / 2;
      const fall = 5 + hash(i, 3, 180) * 14;
      let y = ((hash(i, 4, 180) * H + o.t * fall + Math.sin(o.t * 0.7 + i) * 6) % H + H) % H - H / 2;
      x += ax; y += ay - ts;
      if (o.push) { const d = o.push(x, y, i); if (d) { x += d[0]; y += d[1]; } }
      const ember = hash(i, 5, 180) < 0.1 * (o.glow == null ? 1 : o.glow) + 0.04;
      const a = (0.35 + 0.5 * hash(i, 6, 180)) * clamp(I * 1.2, 0, 1);
      const big = hash(i, 7, 180) < 0.22 ? 2 : 1;
      if (ember) {
        ctx.globalCompositeOperation = 'lighter';
        cell(ctx, x, y, hash(i, 8, 180) < 0.4 ? '#ffd56a' : '#ff7a26', a * (0.7 + 0.3 * Math.sin(o.now * 9 + i)), big);
        ctx.globalCompositeOperation = 'source-over';
      } else {
        const g = hash(i, 8, 180);
        cell(ctx, x, y, g < 0.35 ? '#a49a90' : g < 0.7 ? '#7a7068' : '#bdb2a6', a * 0.8, big);
      }
    }
    ctx.restore();
  }

  /* ================= fogo (coluna, rastro, corpo) ================= */
  const FIRE = ['#fff6c2', '#ffd95e', '#ffa22c', '#ec5a1c', '#a82410', '#5a1408'];
  /**
   * Coluna de fogo: base em (x, baseY), sobe `H` px. w = meia-largura da base. k 0..1 altura/intensidade,
   * a = alfa geral, now = relógio. Desenhada em linhas de corridas de células (poucos retângulos).
   */
  function drawColumn(ctx, x, baseY, w, H, k, a, now, seed) {
    if (k < 0.02 || a < 0.02) return;
    const rows = Math.max(2, Math.floor(H * k / PX));
    ctx.save();
    ctx.globalAlpha = clamp(a, 0, 1);
    for (let r = 0; r < rows; r++) {
      const p = r / rows, y = baseY - r * PX;
      const hw = w * (0.92 - 0.46 * p) * (1 + 0.16 * Math.sin(r * 0.21 - now * 7 + seed)) + (r < 5 ? 5 - r : 0) * PX * 1.5;
      const sway = Math.sin(r * 0.11 - now * 3.1 + seed) * w * 0.22 * p + Math.sin(r * 0.37 - now * 8 + seed * 2) * PX * 1.4;
      const c0 = x + sway;
      let runC = -1, runX = 0;
      const flush = xe => {
        if (runC < 0) return;
        ctx.fillStyle = FIRE[runC];
        ctx.fillRect(runX, y, xe - runX, PX);
      };
      const xs = Math.floor((c0 - hw) / PX) * PX, xe2 = Math.ceil((c0 + hw) / PX) * PX;
      for (let X = xs; X < xe2; X += PX) {
        const dn = Math.abs(X + PX / 2 - c0) / hw;
        const nz = vnoise(X * 0.05 + seed, y * 0.045 - now * 4.2, 190);
        const e = dn + (nz - 0.5) * 0.5 + p * 0.28;
        let c;
        if (e < 0.16) c = 0; else if (e < 0.34) c = 1; else if (e < 0.58) c = 2; else if (e < 0.8) c = 3; else if (e < 0.97) c = 4; else c = -1;
        if (p > 0.82 && c >= 0 && hash(X >> 1, r, 191) < (p - 0.82) * 4) c = -1;
        if (c !== runC) { flush(X); runC = c; runX = X; }
      }
      flush(xe2);
    }
    ctx.restore();
  }
  /** Língua de fogo simples (base em x,y). */
  function drawTongue(ctx, x, y, hc, wc, now, seed, a, lean) {
    for (let r = 0; r < hc; r++) {
      const p = r / hc;
      const hw = wc * Math.pow(1 - p, 0.8) + (r === 0 ? 0.5 : 0);
      const sway = Math.sin(now * 5 + seed * 1.3 + p * 3.2) * p * 2 + (lean || 0) * p * 3;
      const x0 = Math.round(x / PX + sway - hw), x1 = Math.round(x / PX + sway + hw);
      for (let xx = x0; xx <= x1; xx++) {
        const dc = Math.abs(xx - (x / PX + sway)) / Math.max(0.5, hw);
        const col = p < 0.28 && dc < 0.45 ? '#fff3b8' : p < 0.55 && dc < 0.62 ? '#ffd45a' : p < 0.78 && dc < 0.85 ? '#ff9526' : (p > 0.82 ? '#b82a10' : '#e4421a');
        cell(ctx, xx * PX, y - r * PX, col, (p > 0.85 ? (1 - p) / 0.15 : 1) * a, 1);
      }
    }
  }

  /**
   * Rastro de fogo nas pontas das asas e brasas que ficam suspensas. posAt(tt) -> { x, y, vx, vy, span, vis }
   * (mundo; span = meia envergadura em px). Cada ponta desenha uma fita que acompanha o caminho recente.
   */
  function drawWingTrail(ctx, posAt, t, dur, k, low) {
    if (k <= 0.01) return;
    const step = 0.022, n = Math.floor(dur / step);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let side = -1; side <= 1; side += 2) {
      for (let j = 0; j < n; j++) {
        const age = j * step, tt = t - age;
        const p = posAt(tt);
        if (!p || p.vis < 0.05) continue;
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const nx = -p.vy / sp, ny = p.vx / sp;
        const lat = side * p.span * (0.5 + 0.05 * Math.sin(tt * 9));
        const x = p.x + nx * lat + Math.sin(tt * 7 + side) * age * 3, y = p.y + ny * lat * 0.55 - age * 6 + Math.cos(tt * 5 + side) * age * 2;
        const f = 1 - age / dur;
        const col = f > 0.82 ? '#ffd66a' : f > 0.55 ? '#ff9426' : f > 0.28 ? '#e8501a' : '#a82410';
        const wd = f > 0.6 ? 3 : 2;
        cell(ctx, x - PX, y - PX, '#d8400e', clamp(f, 0, 1) * 0.22 * k * p.vis, wd + 2);
        cell(ctx, x, y, col, clamp(f * 1.1, 0, 1) * k * p.vis, wd);
        if (!low && j % 3 === 0 && f > 0.2) cell(ctx, x + Math.sin(tt * 40 + j) * 4, y - 2 - (1 - f) * 12, '#ffcf6a', f * 0.8 * k * p.vis, 2);
      }
    }
    ctx.restore();
  }
  /** Brasas que o voo deixa penduradas no ar: nascem ao longo do caminho e ficam, subindo devagar, até apagar. */
  function drawHangEmbers(ctx, posAt, t, t0, t1, now) {
    if (t < t0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dt = 0.045, life = 4.4;
    for (let tt = t0; tt < Math.min(t, t1); tt += dt) {
      const age = t - tt;
      if (age > life) continue;
      const p = posAt(tt);
      if (!p || p.vis < 0.05) continue;
      for (let q = 0; q < 3; q++) {
        const sd = Math.round(tt / dt) * 4 + q;
        const gx = p.x + (hash(sd, 1, 200) - 0.5) * 70 * (p.span / 60 + 0.4), gy = p.y + (hash(sd, 2, 200) - 0.5) * 24;
        const x = gx + Math.sin(now * 0.8 + sd) * 2 + age * (hash(sd, 3, 200) - 0.5) * 5;
        const y = gy - age * (3 + hash(sd, 4, 200) * 5);
        const f = 1 - age / life;
        const tw = 0.7 + 0.3 * Math.sin(now * 6 + sd);
        const col = f > 0.7 ? '#ffd66a' : f > 0.4 ? '#ff8a2a' : '#d8401a';
        cell(ctx, x, y, col, clamp(f * 1.3, 0, 1) * tw * p.vis, hash(sd, 5, 200) < 0.3 ? 3 : 2);
      }
    }
    ctx.restore();
  }

  /** Chama em volta do corpo do Moltres (pés em x,y). k 0..1, boost 0..1 (chamado). */
  function drawBodyFire(ctx, x, y, bh, now, k, boost, span) {
    if (k < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const NT = 18;
    for (let i = 0; i < NT; i++) {
      const f = i / (NT - 1) - 0.5;
      const bx = x + f * (span || bh * 1.7) * 1.8;
      const by = y - bh * (0.52 + 0.14 * Math.cos(f * 3)) + Math.abs(f) * bh * 0.1;
      const flick = 0.72 + 0.28 * Math.sin(now * 8.1 + i * 2.3) * Math.sin(now * 3.3 + i);
      const Hc = Math.round((bh * 0.2 * (1 - Math.abs(f) * 0.6) + 3) * k * (1 + boost * 0.7) * flick / PX);
      drawTongue(ctx, bx, by, Hc, 1.6, now, i + 7, 0.55 * k, f * 1.6);
    }
    ctx.restore();
  }

  /** Ondas de calor curtas acima de um ponto. */
  function drawHeatWaves(ctx, x, y, bh, now, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const ph = (now * 0.8 + hash(i, 1, 210)) % 1;
      const px = x + (hash(i, 2, 210) - 0.5) * bh * 2.4 + Math.sin(now * 2 + i) * 3;
      const py = y - bh * (0.3 + ph * 1.1);
      cell(ctx, px, py, '#ffb050', Math.sin(ph * Math.PI) * 0.3 * a, 1);
    }
    ctx.restore();
  }

  /* ================= céu: fumaça, vulcão, auréola ================= */
  function makeSky() {
    const W = 240, H = 135, c = mk(W, H), g = c.getContext('2d');
    const im = g.createImageData(W, H);
    return { W, H, c, g, im, u32: new Uint32Array(im.data.buffer) };
  }
  /**
   * Fumaça vulcânica na tela (pontilhada). o: { t, cover 0..1, dark 0..1, under 0..1 (luz laranja de baixo),
   * flash 0..1 (clarão vermelho dentro das nuvens), spd, vig }.
   */
  function drawSmoke(ctx, sky, w, h, o) {
    const { W, H, u32 } = sky;
    const cover = o.cover, dark = o.dark;
    if (dark < 0.01 || cover < 0.01) { drawVignette(ctx, w, h, o); return; }
    const t = o.t, spd = o.spd == null ? 1 : o.spd, thr = lerp(0.82, 0.34, cover);
    const asp = w / h, flash = o.flash || 0, under = o.under || 0;
    // El céu se vuelve a sintetizar como mucho ~20 veces por segundo (a 60 fps eran 3 ms/fotograma de ruido
    // por píxel); entre medias se vuelve a pintar la última imagen. Con calidad baja, ~8 veces.
    const nowMs = performance.now(), gap = (G.Settings && G.Settings.fx === 0) ? 120 : (G.Settings && G.Settings.fx === 1) ? 70 : 45;
    if (!sky.at || nowMs - sky.at >= gap || sky.asp !== asp) {
      sky.at = nowMs; sky.asp = asp;
      for (let Y = 0; Y < H; Y++) {
        const ny = Y / H;
        for (let X = 0; X < W; X++) {
          const nx = X / W;
          const u = nx * 3.2 * (asp / 1.78) + t * 0.045 * spd, v = ny * 2.2 - t * 0.02 * spd;
          const n1 = vnoise(u, v, 1);
          const n = 0.6 * n1 + 0.28 * vnoise(u * 2.1 + 7, v * 2.1, 2) + 0.12 * vnoise(u * 4.3, v * 4.3, 3);
          const d = smooth((n - (thr - 0.06)) / 0.22);
          // a fumaça pesa mais embaixo do céu (de onde sobe) e abre acima do centro
          const a = d * 0.9 * dark * (0.14 + 0.86 * clamp(1 - ny * 1.3, 0, 1));
          const bay = BAYER[((Y & 3) << 2) | (X & 3)];
          const aq = Math.floor(a * 12 + bay * 0.7) / 12;
          if (aq <= 0.01) { u32[Y * W + X] = 0; continue; }
          const rim = clamp((n1 * 0.6 - 0.6 * vnoise(u + 0.06, v + 0.05, 1)) * 7 + 0.35, 0, 1);
          let r = 26 + rim * 34, g = 20 + rim * 24, b = 22 + rim * 22;
          if (under > 0.01) {
            const k = under * clamp(0.25 + 0.8 * rim + 0.3 * (1 - ny), 0, 1);
            r = lerp(r, 220, k * 0.75); g = lerp(g, 84, k * 0.7); b = lerp(b, 26, k * 0.6);
          }
          if (flash > 0.01) {
            const k = flash * (0.3 + 0.7 * rim + 0.3 * d);
            r = lerp(r, 255, k); g = lerp(g, 92, k * 0.9); b = lerp(b, 40, k * 0.9);
          }
          u32[Y * W + X] = pack(r | 0, g | 0, b | 0, clamp(Math.round(aq * 255), 0, 255));
        }
      }
      sky.g.putImageData(sky.im, 0, 0);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sky.c, 0, 0, w, h);
    ctx.restore();
    drawVignette(ctx, w, h, o);
  }
  function drawVignette(ctx, w, h, o) {
    const v = o.vig || 0;
    if (v < 0.01) return;
    const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(6,2,2,0)');
    g.addColorStop(1, `rgba(6,2,2,${clamp(v, 0, 0.9).toFixed(3)})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* ================= fundo da ilha ================= */
  let backPat = null, backCtx = null;
  /** Planície de cinza escura em volta da cratera (cobre o mapa de fora). heat 0..1 = luar vermelho do vulcão. */
  function drawBackdrop(ctx, ax, ay, ts, now, heat) {
    const cam = G.Camera;
    const x0 = cam.left() - 90, y0 = cam.top() - 90, w = cam.w + 180, h = cam.h + 180;
    ctx.save();
    const g = ctx.createLinearGradient(0, ay - ts * 36, 0, ay + ts * 20);
    g.addColorStop(0, '#2c1511');
    g.addColorStop(0.5, '#170f0e');
    g.addColorStop(1, '#0d0807');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, w, h);
    if (!backPat || backCtx !== ctx) {
      const S = 128, c = mk(S, S), cg = c.getContext('2d'), im = cg.createImageData(S, S), d = new Uint32Array(im.data.buffer);
      for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
        const hv = hash(X, Y, 250), nz = vnoise(X / 6, Y / 6, 251);
        if (hv < 0.05) d[Y * S + X] = pack(70, 54, 46, 90);
        else if (hv < 0.062) d[Y * S + X] = pack(190, 70, 24, 120);
        else if (nz > 0.7 && hv < 0.5) d[Y * S + X] = pack(10, 6, 5, 70);
      }
      cg.putImageData(im, 0, 0);
      backPat = ctx.createPattern(c, 'repeat');
      backCtx = ctx;
    }
    ctx.save();
    ctx.scale(PX, PX);
    ctx.fillStyle = backPat;
    ctx.fillRect(x0 / PX, y0 / PX, w / PX, h / PX);
    ctx.restore();
    glow(ctx, ax, ay, ts * 22, ts * 17, 0.4 * heat, 'rgba(210,76,26,0.5)', 'rgba(120,34,14,0.2)');
    ctx.restore();
  }

  /* ================= vulcão ao fundo ================= */
  /**
   * Silhueta de um vulcão distante soltando fumaça (uma vez só). Tela de 38×18 tiles; o pico fica ao centro.
   * Retorna { c, W, H, mouth: [x,y] da boca em células }.
   */
  function makeVolcano(ts) {
    const W = Math.ceil(ts * 30 / PX), H = Math.ceil(ts * 14 / PX);
    const c = mk(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    const cxm = W * 0.52, top = H * 0.34, mouthW = W * 0.034;
    const half = Y => {
      const u = (Y - top) / (H - top);
      return mouthW + u * W * 0.42 + Math.pow(u, 2.2) * W * 0.08 + (vnoise(Y / 9, 3, 230) - 0.5) * W * 0.03 * u;
    };
    for (let Y = Math.floor(top - 3); Y < H; Y++) {
      for (let X = 0; X < W; X++) {
        const dx = X + 0.5 - cxm, i = Y * W + X;
        let hw = half(Y);
        // boca: topo cortado, levemente côncavo
        if (Y < top + 3 && Math.abs(dx) < mouthW * 0.7) continue;
        if (Y < top) continue;
        hw += (vnoise(X / 7, Y / 5, 231) - 0.5) * 4 + (hash(X, Y, 232) - 0.5) * 1.2;
        if (Math.abs(dx) > hw) continue;
        const u = (Y - top) / (H - top);
        const edge = hw - Math.abs(dx);
        // crostas e ravinas
        const gul = vnoise(dx * 0.28, Y * 0.04, 233);
        let t = 1 + (gul > 0.62 ? 1 : 0) - (gul < 0.3 ? 1 : 0);
        let r = 14 + t * 5, gg = 9 + t * 3, b = 10 + t * 3;
        // borda iluminada pela boca e pela lava que escorre
        if (edge < 2.2) { const k = 0.5 * (1 - edge / 2.2) * (1 - u * 0.5); r = lerp(r, 140, k); gg = lerp(gg, 52, k); b = lerp(b, 22, k); }
        const flow = Math.abs(dx - W * 0.03 - Math.sin(Y * 0.07) * 3 - u * 18);
        if (u < 0.55 && flow < 1.4 + (1 - u) * 1.4 && hash(X, Y >> 1, 234) < 0.85) { r = 255; gg = lerp(190, 80, u * 1.4); b = 40; }
        // bruma na base
        const mist = smooth((u - 0.7) / 0.3);
        r = lerp(r, 56, mist * 0.7); gg = lerp(gg, 36, mist * 0.7); b = lerp(b, 34, mist * 0.7);
        d[i] = pack(r | 0, gg | 0, b | 0, 255);
      }
    }
    // coluna de fumaça (pontilhada) saindo da boca
    const sx = cxm, sy = top;
    for (let Y = 0; Y < sy + 2; Y++) {
      const u = 1 - Y / sy;              // 0 na boca, 1 no topo
      const wd = (mouthW * 1.3 + u * W * 0.09) * (1 + 0.4 * vnoise(Y / 14, 5, 235));
      const off = Math.sin(u * 3.2) * W * 0.035 + u * u * W * 0.05;
      for (let X = Math.floor(sx + off - wd - 4); X <= Math.ceil(sx + off + wd + 4); X++) {
        if (X < 0 || X >= W) continue;
        const dd = Math.abs(X + 0.5 - sx - off) / wd;
        const nz = fbm(X / 14, Y / 12, 236);
        let a = (1 - dd * dd) * (0.95 - u * 0.5) + (nz - 0.5) * 0.7;
        const bay = BAYER[((Y & 3) << 2) | (X & 3)];
        if (a < bay * 0.9) continue;
        const rim = clamp((nz - 0.45) * 2.4 + (1 - u) * 0.5, 0, 1);
        d[Y * W + X] = pack(lerp(34, 120, rim * (1 - u * 0.6)) | 0, lerp(26, 56, rim * (1 - u * 0.6)) | 0, lerp(26, 38, rim * 0.5) | 0, 255);
      }
    }
    g.putImageData(im, 0, 0);
    return { c, W, H, mouth: [sx, sy] };
  }
  /** (ax, ay) = centro da arena; o volcão fica ao norte. k 0..1 alfa, glow 0..1 brilho da boca. */
  function drawVolcano(ctx, V, ax, ay, ts, k, glowK, now) {
    if (k < 0.01) return;
    const x = Math.round(ax - V.W * PX / 2), y = Math.round(ay - ts * 25.5);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = k;
    ctx.drawImage(V.c, x, y, V.W * PX, V.H * PX);
    const mx = x + V.mouth[0] * PX, my = y + V.mouth[1] * PX;
    ctx.globalAlpha = 1;
    glow(ctx, mx, my + ts * 0.4, ts * 5.2, ts * 2.6, k * glowK * (0.8 + 0.2 * Math.sin(now * 2.4)), 'rgba(255,170,70,0.9)', 'rgba(220,70,20,0.28)');
    glow(ctx, mx, my - ts * 2.6, ts * 6.5, ts * 4.2, k * glowK * 0.45, 'rgba(255,120,40,0.7)', 'rgba(150,40,12,0.2)');
    ctx.restore();
  }

  /* ================= auréola de fogo atrás do Moltres ================= */
  function makeHalo(ts) {
    const R = Math.ceil(ts * 7.4 / PX), S = R * 2;
    const sm = mk(S, S), gs = sm.getContext('2d'), imS = gs.createImageData(S, S), dS = new Uint32Array(imS.data.buffer);
    const fl = mk(S, S), gf = fl.getContext('2d'), imF = gf.createImageData(S, S), dF = new Uint32Array(imF.data.buffer);
    for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) {
      const dx = X + 0.5 - R, dy = Y + 0.5 - R, d = Math.hypot(dx, dy) / R, th = Math.atan2(dy, dx);
      if (d > 1) continue;
      const nz = fbm(Math.cos(th) * 2.6 + 4 + d * 3, Math.sin(th) * 2.6 + 2 - d * 2, 240);
      const bay = BAYER[((Y & 3) << 2) | (X & 3)];
      // fumaça: anel irregular
      const sa = smooth((d - 0.34) / 0.2) * (1 - smooth((d - 0.82 - (nz - 0.5) * 0.3) / 0.16)) * (0.6 + 0.6 * nz);
      if (sa > bay * 0.95) {
        const lit = clamp(1 - Math.abs(d - 0.5) * 2.1 + (nz - 0.5) * 0.8, 0, 1);
        dS[Y * S + X] = pack(lerp(40, 232, lit * lit) | 0, lerp(24, 98, lit * lit) | 0, lerp(22, 30, lit) | 0, 255);
      }
      // fogo: miolo e borda de brasa
      const fa = (1 - smooth((d - 0.1) / 0.62)) * (0.55 + 0.7 * nz);
      if (fa > bay) {
        const tt = fa;
        dF[Y * S + X] = tt > 0.85 ? pack(255, 244, 180, 255) : tt > 0.6 ? pack(255, 198, 90, 255) : tt > 0.35 ? pack(255, 126, 36, 255) : pack(210, 54, 16, 255);
      }
    }
    gs.putImageData(imS, 0, 0); gf.putImageData(imF, 0, 0);
    return { smoke: sm, fire: fl, S, R };
  }
  /** (x, y) = centro; k 0..1, rise 0..1 (cresce), now. */
  function drawHalo(ctx, Hh, x, y, k, now, scale) {
    if (k < 0.01) return;
    const sc = (scale || 1) * (1 + 0.025 * Math.sin(now * 2.1));
    const w = Hh.S * PX * sc;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(now * 0.05);
    ctx.globalAlpha = clamp(k, 0, 1) * 0.72;
    ctx.drawImage(Hh.smoke, -w / 2, -w / 2, w, w);
    ctx.rotate(-now * 0.11);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(k, 0, 1) * (0.5 + 0.12 * Math.sin(now * 3.4));
    ctx.drawImage(Hh.fire, -w * 0.46, -w * 0.46, w * 0.92, w * 0.92);
    ctx.restore();
  }

  /* ================= grade de tela ================= */
  /** o.dark (sombra quente), o.heat (borda vermelha), o.flash + o.fc (clarão, cor 'r,g,b'), o.desat. */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      const d = clamp(o.dark, 0, 1);
      const g = ctx.createRadialGradient(w / 2, h * 0.47, Math.min(w, h) * 0.16, w / 2, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, `rgba(10,3,2,${(d * 0.42).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(8,3,3,${(d * 0.8).toFixed(3)})`);
      g.addColorStop(1, `rgba(3,1,1,${Math.min(1, d * 1.08).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.heat > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(255,90,20,0)');
      g.addColorStop(1, `rgba(130,28,6,${clamp(o.heat * 0.5, 0, 0.55).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.flash > 0.01) {
      ctx.globalAlpha = clamp(o.flash, 0, 0.55);
      ctx.fillStyle = `rgb(${o.fc || '255,190,110'})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  return {
    hash, smooth, cell, glow, mix, vnoise, fbm,
    makeFloor, drawFloorBase, drawLava, drawSegs, drawCracks, drawFlames, drawEmbers, drawAsh,
    makePillar, drawPillar,
    drawColumn, drawTongue, drawWingTrail, drawHangEmbers, drawBodyFire, drawHeatWaves,
    makeSky, drawSmoke, drawVignette, drawBackdrop, makeVolcano, drawVolcano, makeHalo, drawHalo, drawGrade
  };
})();
