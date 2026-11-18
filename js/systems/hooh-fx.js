/* ============ hooh-fx.js — pixel art procedural do Ho-Oh na fenda ============
 * "O Guardião do Arco-Íris". Altar de pedra antiga com sete anéis de cores adormecidas, sol
 * gravado e glifos; sete estelas com prismas flutuantes; pena iridescente que gira; nuvens de
 * tempestade em pixels com abertura; feixe de luz; arco-íris (duplo) em arco; rastro de sete
 * fitas; plumas luminosas; névoa varrida pela rajada; vento com folhas e poeira; ondas douradas.
 * Tudo em células de G.Sprites.PX píxeis. As peças pesadas (piso, estelas, arco-íris) são
 * desenhadas uma vez; o resto sai de funções do tempo, para o debugSeek do rift-boss.js poder
 * pular para qualquer instante.
 */
G.HoohFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const fract = v => v - Math.floor(v);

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
  const rgbHex = (r, g, b) => '#' + ((1 << 24) | (clamp(r, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(b, 0, 255)).toString(16).slice(1);
  const mixRGB = (a, b, t) => [lerp(a[0], b[0], t) | 0, lerp(a[1], b[1], t) | 0, lerp(a[2], b[2], t) | 0];
  const mixHex = (a, b, t) => { const m = mixRGB(hexRGB(a), hexRGB(b), t); return rgbHex(m[0], m[1], m[2]); };

  function blit(ctx, c, x, y) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x / PX) * PX, Math.round(y / PX) * PX, c.width * PX, c.height * PX);
  }
  function cell(ctx, x, y, color, a, n) {
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    ctx.fillRect(sn(x), sn(y), s, s);
  }
  function line(ctx, x0, y0, x1, y1, color, a, n) {
    const dx = x1 - x0, dy = y1 - y0;
    const st = Math.max(1, Math.ceil(Math.hypot(dx, dy) / PX));
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    let lx = NaN, ly = NaN;
    for (let i = 0; i <= st; i++) {
      const x = sn(x0 + dx * i / st), y = sn(y0 + dy * i / st);
      if (x === lx && y === ly) continue;
      lx = x; ly = y;
      ctx.fillRect(x, y, s, s);
    }
  }
  function glow(ctx, x, y, rx, ry, a, inner, outer) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, inner || 'rgba(255,236,170,0.9)');
    g.addColorStop(0.45, outer || 'rgba(255,190,90,0.28)');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** As sete cores do arco-íris, de fora (vermelho) para dentro (violeta). */
  const RAINBOW = ['#ff3d3d', '#ff8c2b', '#ffd83a', '#5ad65c', '#3fc8ff', '#4a68ff', '#a460ff'];
  const RAINBOW_RGB = RAINBOW.map(hexRGB);
  /** Cor contínua do arco-íris em u (0..1 = vermelho..violeta), suavizada. */
  function rainbowAt(u) {
    u = clamp(u, 0, 0.9999) * 6;
    const i = Math.floor(u);
    return mixRGB(RAINBOW_RGB[i], RAINBOW_RGB[i + 1], u - i);
  }
  /** Rampa de 5 tons (escuro..quase branco) de uma cor. */
  function ramp(hex) {
    const c = hexRGB(hex);
    const k = (m, w) => rgbHex(...mixRGB(m, w, 0));
    return [
      rgbHex(...mixRGB(c, [10, 8, 18], 0.55)),
      rgbHex(...mixRGB(c, [10, 8, 18], 0.22)),
      hex,
      rgbHex(...mixRGB(c, [255, 255, 255], 0.45)),
      rgbHex(...mixRGB(c, [255, 255, 255], 0.82))
    ].map(x => x || k(c, c));
  }

  /* ================= piso: altar de pedra antiga ================= */
  const STONE = ['#1c191e', '#2d282d', '#433c3d', '#5a504b', '#74675d', '#928475', '#b3a392'].map(hexRGB);
  const BRONZE = ['#2f2616', '#4a3c22', '#6b5632', '#8d7444', '#b09258'].map(hexRGB);
  const GOLD = ['#8a5a12', '#c88a1e', '#f0b83a', '#ffd95e', '#fff6c8'].map(hexRGB);
  const stoneAt = L => STONE[clamp(Math.round(L), 0, 6)];

  const RING_R0 = 3.5, RING_W = 0.22;
  /** Raio (em tiles) em que cada anel de cor começa. O vermelho é o mais interno e o violeta o mais externo — a onda dourada os acende em ordem. */
  const ringR = i => RING_R0 + i * RING_W;

  function makeFloor(ts) {
    const half = Math.ceil(ts * 10.8), S = half * 2, GW = S / PX;
    const mkImg = () => { const im = new ImageData(GW, GW); return { im, u32: new Uint32Array(im.data.buffer) }; };
    const B = mkImg(), SUN = mkImg(), STUD = mkImg();
    const RINGS = [0, 1, 2, 3, 4, 5, 6].map(() => mkImg());
    const LX = -0.55, LY = -0.83;
    const bands = [
      { r0: 2.3, r1: 3.45, n: 10, off: 0.2 },
      { r0: 5.1, r1: 6.75, n: 16, off: 0.5 },
      { r0: 6.75, r1: 8.0, n: 24, off: 0 },
      { r0: 8.0, r1: 9.5, n: 30, off: 0.3 },
      { r0: 9.5, r1: 10.7, n: 36, off: 0.1 }
    ];
    // trilhas de rachaduras (caminhada aleatória)
    const crack = new Uint8Array(GW * GW);
    const rc = rng(4417);
    for (let k = 0; k < 30; k++) {
      const a = rc() * TAU, rr = (2.6 + rc() * 7.4) * ts;
      let cx = (half + Math.cos(a) * rr) / PX, cy = (half + Math.sin(a) * rr) / PX;
      let dir = rc() * TAU;
      const len = 14 + Math.floor(rc() * 40);
      for (let i = 0; i < len; i++) {
        const X = Math.round(cx), Y = Math.round(cy);
        if (X > 1 && Y > 1 && X < GW - 2 && Y < GW - 2) crack[Y * GW + X] = 1;
        dir += (rc() - 0.5) * 0.9;
        cx += Math.cos(dir); cy += Math.sin(dir);
      }
    }
    const rimR = ts * 10.55;
    const sunN = 12;
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - half, y = (Y + 0.5) * PX - half;
        const r = Math.hypot(x, y), th = Math.atan2(y, x);
        const edge = rimR - 4 * vnoise(th * 6 + 3, 1.7, 55) - 2 * hash(X >> 1, Y >> 1, 9) - (vnoise(th * 17, 4, 21) > 0.82 ? 4 : 0);
        if (r > edge) continue;
        const idx = Y * GW + X;
        const rt = r / ts;
        const blotch = (vnoise(x / 22, y / 22, 31) - 0.5) * 1.1 + (vnoise(x / 7, y / 7, 77) - 0.5) * 0.55;
        let L = 3.0, sun = null, ring = -1, stud = null, mort = false;
        if (rt < 2.3) {
          // disco central polido com sol gravado
          L = 2.1 + blotch * 0.5 + (hash(X, Y, 3) - 0.5) * 0.35 + (1 - rt / 2.3) * 0.3;
          const lite = (x * LX + y * LY) / Math.max(1, r);
          let inlay = false, tone = 0;
          if (rt >= 2.12 && rt < 2.22) { inlay = true; tone = (th * 3 % 1 + 1) % 1 < 0.5 ? 2 : 3; }
          else if (rt < 0.5) { inlay = true; tone = rt < 0.18 ? 4 : rt < 0.34 ? 3 : 2; }
          else if (rt >= 0.5 && rt < 0.62) { L -= 0.7; }
          else if (rt >= 0.62 && rt < 2.0) {
            for (let k = 0; k < sunN; k++) {
              const ang = k * TAU / sunN - Math.PI / 2;
              let d = th - ang; d = Math.atan2(Math.sin(d), Math.cos(d));
              const long = k % 2 === 0, len = (long ? 2.0 : 1.3) * ts, wd = (long ? 6.2 : 4.4);
              if (r < len) {
                const w = wd * (1 - (r - 0.62 * ts) / (len - 0.62 * ts) * 0.92);
                if (Math.abs(d) * r < w) { inlay = true; tone = Math.abs(d) * r < w * 0.34 ? 4 : 3 - (d * lite > 0 ? 0 : 1); break; }
              }
            }
          }
          if (inlay) sun = tone;
        } else {
          let bandI = -1;
          for (let b = 0; b < bands.length; b++) if (rt >= bands[b].r0 && rt < bands[b].r1) { bandI = b; break; }
          const inRings = rt >= ringR(0) - 0.05 && rt < ringR(7) + 0.02;
          if (bandI >= 0) {
            const bd = bands[bandI];
            const seg = (th / TAU + 0.5) * bd.n + bd.off;
            const si = Math.floor(seg), fr = seg - si;
            const arc = TAU * r / bd.n;
            const du = Math.min(fr, 1 - fr) * arc, dv = Math.min(r - bd.r0 * ts, bd.r1 * ts - r);
            L = 3.0 + (hash(si, bandI, 11) - 0.5) * 1.5 - 0.45 * (r / rimR) + blotch;
            if (bandI === 4) L -= 0.9;
            L += (hash(X, Y, 5) - 0.5) * 0.7;
            if (du < 1.3 || dv < 1.3) { mort = true; L = 0.6; }
            else if (du < 3.6 || dv < 3.6) {
              // chanfro: iluminado se a face olha para a luz
              let nx = 0, ny = 0;
              const cr = Math.cos(th), sr = Math.sin(th);
              if (dv < 3.6 && dv <= du) { const out = (r - bd.r0 * ts) > (bd.r1 * ts - r); nx = out ? cr : -cr; ny = out ? sr : -sr; }
              else { const left = fr < 0.5; nx = (left ? 1 : -1) * -sr; ny = (left ? 1 : -1) * cr; }
              L += (nx * LX + ny * LY) > 0 ? 1.25 : -0.95;
            }
            // glifos de bronze (losangos) na faixa 3
            if (bandI === 2 && !mort) {
              const gi = Math.round((th / TAU + 0.5) * 24 + 0.0) % 24;
              const ga = (gi / 24 - 0.5) * TAU;
              const gx = Math.cos(ga) * 7.375 * ts, gy = Math.sin(ga) * 7.375 * ts;
              const rx = x - gx, ry = y - gy;
              const tx = -Math.sin(ga), ty = Math.cos(ga);
              const lt = rx * tx + ry * ty, lr = rx * Math.cos(ga) + ry * Math.sin(ga);
              const dm = Math.abs(lt) / 2 + Math.abs(lr) / 2.4;
              if (dm < 2.7) { stud = dm < 1.0 ? 4 : dm < 1.9 ? 3 : 2; }
            }
            if (bandI === 2 && !mort && (Math.abs(rt - 6.82) < 0.04 || Math.abs(rt - 7.94) < 0.04) && ((Math.floor((th / TAU + 0.5) * 96)) % 4) < 3) stud = 2;
          } else if (inRings) {
            // anéis de cor
            const k = (rt - ringR(0)) / RING_W;
            const ri = Math.floor(k), fk = k - ri;
            if (ri >= 0 && ri < 7 && fk > 0.06 && fk < 0.94) {
              const seg = (th / TAU + 0.5) * 16 + (ri % 2) * 0.5;
              const fr = seg - Math.floor(seg);
              const du = Math.min(fr, 1 - fr) * TAU * r / 16;
              if (du > 1.5) ring = ri;
              else { mort = true; L = 0.7; }
            } else { mort = true; L = 0.8; }
          } else {
            L = 2.4; mort = true;
          }
        }
        if (crack[idx] && !mort) L = Math.min(L, 0.9);
        else if (!mort && hash(X, Y, 13) < 0.012) L += 1.4;
        else if (!mort && hash(X, Y, 14) < 0.01) L -= 1.2;
        // borda externa escurecida
        const toEdge = edge - r;
        if (toEdge < 4) L -= 1.5;
        else if (toEdge < 6 && !mort) L -= 0.6;
        let col = stoneAt(L);
        if (sun != null) {
          const lite = (x * LX + y * LY) / Math.max(1, r);
          col = BRONZE[clamp(sun - (lite < 0 ? 0 : 0), 0, 4)];
          SUN.u32[idx] = pack(...GOLD[clamp(sun + (hash(X, Y, 8) < 0.1 ? 1 : 0), 0, 4)], 255);
        }
        if (stud != null) {
          col = BRONZE[stud];
          STUD.u32[idx] = pack(...GOLD[clamp(stud + (hash(X, Y, 8) < 0.1 ? 1 : 0), 0, 4)], 255);
        }
        if (ring >= 0) {
          const c = RAINBOW_RGB[ring];
          const kk = (rt - ringR(ring)) / RING_W;
          const lt = kk < 0.25 ? 1.22 : kk > 0.78 ? 0.7 : 1 + (hash(X, Y, 6) - 0.5) * 0.16;
          const lit = [clamp(c[0] * lt, 0, 255) | 0, clamp(c[1] * lt, 0, 255) | 0, clamp(c[2] * lt, 0, 255) | 0];
          const whiten = kk > 0.38 && kk < 0.55 && hash(X, Y, 19) < 0.22 ? 0.5 : 0;
          RINGS[ring].u32[idx] = pack(...mixRGB(lit, [255, 255, 255], whiten), 255);
          // adormecida: pedra com um sopro da cor
          col = mixRGB(stoneAt(3.0 + (hash(X, Y, 3) - 0.5) * 0.7 + (kk < 0.25 ? 0.9 : kk > 0.78 ? -0.9 : 0)), c, 0.17);
        }
        B.u32[idx] = pack(col[0], col[1], col[2], 255);
      }
    }
    const make = o => { const c = mk(GW, GW); c.getContext('2d').putImageData(o.im, 0, 0); return c; };
    return {
      half, S, GW,
      canvas: make(B), sun: make(SUN), studs: make(STUD), rings: RINGS.map(make)
    };
  }
  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.canvas, Math.round(ax - F.half), Math.round(ay - F.half), F.S, F.S);
  }
  /** Brilho dinâmico das cores escondidas: anéis (ring(i)), sol (sun), glifos (studs). */
  function drawFloorGlow(ctx, F, ax, ay, st) {
    const ox = Math.round(ax - F.half), oy = Math.round(ay - F.half);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const b = st.ring ? st.ring(i) : 0;
      if (b > 0.03) { ctx.globalAlpha = Math.min(1, b); ctx.drawImage(F.rings[i], ox, oy, F.S, F.S); }
    }
    if (st.sun > 0.03) { ctx.globalAlpha = Math.min(1, st.sun); ctx.drawImage(F.sun, ox, oy, F.S, F.S); }
    if (st.studs > 0.03) { ctx.globalAlpha = Math.min(1, st.studs); ctx.drawImage(F.studs, ox, oy, F.S, F.S); }
    ctx.restore();
  }

  /** Anel de luz dourada no chão (a onda da pena): borda brilhante + fitas coloridas atrás. */
  function drawWaveRing(ctx, ax, ay, R, a, rainbow, fxLow) {
    if (R < 2 || a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const draw = (rr, color, al, n) => {
      if (rr < 3) return;
      const step = Math.max(PX / rr, 0.012);
      ctx.globalAlpha = al;
      ctx.fillStyle = color;
      const s = (n || 1) * PX;
      let lx = NaN, ly = NaN;
      for (let th = 0; th < TAU; th += step) {
        const x = sn(ax + Math.cos(th) * rr), y = sn(ay + Math.sin(th) * rr);
        if (x === lx && y === ly) continue;
        lx = x; ly = y;
        ctx.fillRect(x, y, s, s);
      }
    };
    {
      const g = ctx.createRadialGradient(ax, ay, Math.max(1, R - 90), ax, ay, R + 8);
      g.addColorStop(0, 'rgba(255,200,90,0)');
      g.addColorStop(0.8, `rgba(255,214,120,${(0.28 * a).toFixed(3)})`);
      g.addColorStop(0.96, `rgba(255,246,210,${(0.5 * a).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,246,210,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ax, ay, R + 8, 0, TAU); ctx.fill();
    }
    draw(R, '#fff6c8', a, 2);
    draw(R - PX * 2, '#ffd95e', a * 0.8, 2);
    draw(R - PX * 4, '#f0a830', a * 0.45, 2);
    if (rainbow > 0.02 && !fxLow) {
      for (let i = 0; i < 7; i++) draw(R - PX * (6 + i * 2.2), RAINBOW[6 - i], a * rainbow * 0.5, 1);
    }
    ctx.restore();
    glow(ctx, ax, ay, R * 0.92, R * 0.92, a * 0.05, 'rgba(255,230,160,0.5)', 'rgba(255,180,80,0.12)');
  }

  /* ================= estelas com prisma ================= */
  const PW = 40, PH = 58;
  const pillarCache = {};
  function pillarBuild(i) {
    const r = rng(500 + i * 37);
    const body = mk(PW, PH), pr = mk(PW > 0 ? 16 : 16, 24), prLit = mk(16, 24);
    const bg = body.getContext('2d'), pg = pr.getContext('2d'), lg = prLit.getContext('2d');
    const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    const cx = 20;
    const crackSet = new Set();
    for (let k = 0; k < 3; k++) {
      let x = 11 + r() * 18, y = 24 + r() * 12;
      for (let j = 0; j < 8 + r() * 10; j++) { crackSet.add(Math.round(x) + ',' + Math.round(y)); x += (r() - 0.5) * 1.4; y += 0.8 + r() * 0.8; }
    }
    const rgbS = L => rgbHex(...stoneAt(L));
    // plinto (dois degraus) e fuste
    for (let y = 18; y < PH; y++) {
      let hw, plinth = 0;
      if (y >= 54) { hw = 18.5; plinth = 2; }
      else if (y >= 51) { hw = 15; plinth = 1; }
      else if (y >= 22) hw = lerp(8.2, 10.4, (y - 22) / 28);
      else hw = lerp(3.4, 8.2, (y - 18) / 4);
      const xl = Math.round(cx - hw), xr = Math.round(cx + hw);
      const xs = Math.round(xl + (xr - xl) * 0.66);
      for (let x = xl; x < xr; x++) {
        const front = x < xs;
        let L = front ? 3.7 : 2.0;
        if (plinth === 2) L = front ? 3.3 : 1.8;
        L += (hash(x, y, 7 + i) - 0.5) * 0.7 + (vnoise(x / 4, y / 5, 9 + i) - 0.5) * 0.8;
        if (x === xl || x === xl + 1 && front) L += 1.0;
        if (x === xr - 1) L -= 1.0;
        if (x === xs && !plinth) L -= 0.8;
        if (plinth && (y === 54 || y === 51)) L += 1.3;
        if (y === 22 || y === 21) L += 1.0;
        if (!plinth && (y === 30 || y === 41 || y === 48) && front) L += 1.2;
        if (!plinth && (y === 31 || y === 42 || y === 49)) L -= 1.0;
        if (crackSet.has(x + ',' + y)) L = 0.8;
        px(bg, x, y, rgbS(L));
      }
      // contorno
      px(bg, xl - 1, y, rgbS(0));
      px(bg, xr, y, rgbS(0));
    }
    for (let x = cx - 4; x < cx + 5; x++) px(bg, x, 17, rgbS(0));
    for (let x = cx - 9; x < cx + 10; x++) px(bg, x, PH - 1, rgbS(0));
    // veio entalhado (cor adormecida) do prisma ao plinto
    const col = RAINBOW[i];
    const dorm = mixHex(rgbS(2.4), col, 0.2);
    for (let y = 25; y < 50; y++) {
      if (y % 7 === 6) continue;
      px(bg, cx - 3, y, rgbS(0.9));
      px(bg, cx - 2, y, dorm);
      px(bg, cx - 1, y, mixHex(rgbS(3.4), col, 0.2));
    }
    // chevrons gravados
    for (let k = 0; k < 3; k++) {
      const y = 33 + k * 5;
      for (let d = 0; d < 4; d++) { px(bg, cx - 2 + d, y + (d > 1 ? 3 - d : d), rgbS(1.1)); px(bg, cx + 3 - d, y + (d > 1 ? 3 - d : d), rgbS(1.1)); }
    }
    // prisma flutuante (16×24, centro x=8)
    const rp = ramp(col), gray = ['#34323a', '#55525c', '#8d8996', '#c1bdc9', '#ecebf2'];
    for (let y = 1; y < 23; y++) {
      const dy = Math.abs(y - 12) / 11;
      const hw = 5.3 * Math.min(1, (1 - dy) / 0.4);
      for (let x = Math.round(8 - hw); x < Math.round(8 + hw); x++) {
        const u = (x + 0.5 - 8) / Math.max(1, hw);
        let L = u < -0.25 ? 3 : u < 0.4 ? 2 : 1;
        if (u > -0.2 && u < 0.4 && y < 12) L = 4;
        if (Math.abs(u) > 0.84 || y === 1 || y === 22) L = 0;
        if (y > 5 && y < 9 && u < -0.1 && u > -0.5) L = 4;
        px(pg, x, y, gray[clamp(L, 0, 4)]);
        px(lg, x, y, rp[clamp(L, 0, 4)]);
      }
    }
    return { body, pr, prLit };
  }
  function pillarOf(i) { return pillarCache[i] || (pillarCache[i] = pillarBuild(i)); }

  /** Estela i. lit 0..1 acende o prisma/veio; glowK escala o halo. cx,cy = centro 2×2; é desenhada ancorada no pé. */
  function drawPillar(ctx, cx, cy, ts, i, now, lit, glowK) {
    const P = pillarOf(i);
    const bx = cx - PW * PX / 2, by = cy + ts * 0.9 - PH * PX;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#10101a';
    ctx.beginPath(); ctx.ellipse(cx + 5, cy + ts * 0.78, ts * 0.92, ts * 0.3, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    blit(ctx, P.body, bx, by);
    const bob = Math.round(Math.sin(now * 1.4 + i * 1.3) * 1.4) * PX;
    const px0 = cx - 8 * PX, py0 = by - 10 * PX + bob;
    // prisma: luz sob ele (sombra no cume) e corpo
    blit(ctx, P.pr, px0, py0);
    const pcx = cx, pcy = py0 + 12 * PX;
    if (lit > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, lit);
      blit(ctx, P.prLit, px0, py0);
      // veio aceso: coluna de cor sobre o fuste
      const col = RAINBOW[i];
      ctx.fillStyle = col;
      for (let y = 25; y < 50; y++) {
        if (y % 7 === 6) continue;
        const tw = 0.55 + 0.45 * Math.sin(now * 3 + y * 0.7 + i);
        ctx.globalAlpha = Math.min(1, lit) * (0.35 + 0.5 * tw);
        ctx.fillRect(bx + (20 - 2) * PX, by + y * PX, PX * 2, PX);
      }
      ctx.restore();
      ctx.save();
      const k = lit * (glowK == null ? 1 : glowK);
      const c = hexRGB(col);
      glow(ctx, pcx, pcy, 88, 88, k * 0.62, `rgba(${Math.min(255, c[0] + 90)},${Math.min(255, c[1] + 90)},${Math.min(255, c[2] + 90)},0.9)`, `rgba(${c[0]},${c[1]},${c[2]},0.3)`);
      // poça de luz colorida no chão
      glow(ctx, cx, cy + ts * 0.74, ts * 1.5, ts * 0.52, k * 0.38, `rgba(${c[0]},${c[1]},${c[2]},0.7)`, `rgba(${c[0]},${c[1]},${c[2]},0.18)`);
      // cintilar em estrela
      ctx.globalCompositeOperation = 'lighter';
      const sp = 0.5 + 0.5 * Math.sin(now * 5 + i * 2.1);
      const L = (3 + 3 * sp) * PX;
      ctx.globalAlpha = Math.min(1, lit) * (0.5 + 0.5 * sp);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sn(pcx - PX / 2), sn(pcy - L), PX, L * 2);
      ctx.fillRect(sn(pcx - L), sn(pcy - PX / 2), L * 2, PX);
    }
    ctx.restore();
  }
  /** Posição do prisma de cada estela (para raios e brilhos), em px relativos ao centro da estela. */
  function prismOffset(ts) { return { dx: 0, dy: ts * 0.9 - PH * PX - 10 * PX + 12 * PX }; }

  /* ================= pena iridescente ================= */
  /** Pena em pixels. o: { len (células), rot (rad, direção da ponta), spin (rad, giro sobre o próprio eixo), t, alpha, hue, glow }. */
  function drawFeather(ctx, x, y, o) {
    const L = o.len || 24, Wm = L * 0.24, alpha = o.alpha == null ? 1 : o.alpha;
    if (alpha <= 0.01) return;
    const rot = o.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
    const cosT = Math.cos(o.spin || 0), sgn = cosT < 0 ? -1 : 1;
    const turn = Math.max(0.17, Math.abs(cosT));
    const t8 = Math.floor((o.t || 0) * 9);
    const R = Math.ceil(L * 0.62) + 3;
    if (o.glow > 0.02) glow(ctx, x, y, L * PX * 1.35, L * PX * 1.0, o.glow, 'rgba(255,236,170,0.9)', 'rgba(255,170,70,0.25)');
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const a = i * cr + j * sr, b = -i * sr + j * cr;
        const s = (a + L / 2) / L;
        if (s < 0 || s > 1) continue;
        const b2 = b - Wm * 0.26 * Math.sin(Math.PI * s) * (0.55 + 0.45 * sgn);
        const hw = s < 0.1 ? 0.5 : Wm * Math.pow(Math.sin(Math.PI * (s - 0.04) / 0.96), 0.72);
        const ext = hw * turn;
        const ab = Math.abs(b2);
        if (ab > Math.max(0.55, ext)) continue;
        let r, g, bl;
        if (ab < 0.62) {
          // eixo (cálamo): dourado pálido
          const c = s < 0.12 ? [232, 214, 160] : [255, 244, 190];
          r = c[0]; g = c[1]; bl = c[2];
        } else {
          const hue = fract((o.hue || 0) + s * 0.62 + sgn * (b2 / (ext + 1)) * 0.14 + (1 - s) * 0.05);
          const c = rainbowAt(hue);
          let k = 1;
          if (ab > ext - 1.15) k = 0.46;
          else if (b2 * sgn < 0) k = 1.16;
          else k = 0.94;
          if (((a * 1.0 + ab * 1.7) % 3 + 3) % 3 < 1 && ab <= ext - 1.15) k *= 0.88;
          const wh = ab <= ext - 1.15 && hash(i * 7 + t8, j * 13, 41) < 0.012 ? 0.7 : 0;
          r = c[0] * k; g = c[1] * k; bl = c[2] * k;
          if (wh) { r = lerp(r, 255, wh); g = lerp(g, 255, wh); bl = lerp(bl, 255, wh); }
        }
        ctx.fillStyle = rgbHex(r | 0, g | 0, bl | 0);
        ctx.fillRect(sn(x + i * PX), sn(y + j * PX), PX, PX);
      }
    }
    ctx.restore();
  }
  /** Cintilar em cruz (1 célula de espessura). */
  function sparkle(ctx, x, y, size, a, color) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, a);
    ctx.fillStyle = color || '#fff6c8';
    const n = Math.max(1, Math.round(size));
    ctx.fillRect(sn(x - PX / 2), sn(y - n * PX), PX, n * PX * 2 + PX);
    ctx.fillRect(sn(x - n * PX), sn(y - PX / 2), n * PX * 2 + PX, PX);
    ctx.globalAlpha = Math.min(1, a) * 0.55;
    ctx.fillRect(sn(x - PX * (n - 1) / 2 - PX / 2), sn(y - PX * (n - 1) / 2 - PX / 2), PX, PX);
    ctx.restore();
  }

  /* ================= céu: nuvens de tempestade em pixels ================= */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  function makeSky() {
    const W = 240, H = 135, c = mk(W, H), g = c.getContext('2d');
    const im = g.createImageData(W, H);
    return { W, H, c, g, im, u32: new Uint32Array(im.data.buffer) };
  }
  /** Nuvens (tela). o: { t, cover 0..1, dark 0..1, ox, oy (0..1), or (raio da abertura), flash 0..1, warm 0..1, spd }. */
  function drawSky(ctx, sky, w, h, o) {
    const { W, H, u32 } = sky;
    const cover = o.cover, dark = o.dark;
    if (dark < 0.01 || cover < 0.01) { drawVignette(ctx, w, h, o); return; }
    const t = o.t, spd = o.spd == null ? 1 : o.spd, thr = lerp(0.8, 0.36, cover);
    const hole = o.or > 0.001;
    const asp = w / h;
    const flash = o.flash || 0, warm = o.warm || 0;
    // El céu se vuelve a sintetizar como mucho ~20 veces por segundo (a 60 fps eran 3 ms/fotograma de ruido
    // por píxel); entre medias se vuelve a pintar la última imagen. Con calidad baja, ~8 veces.
    const nowMs = performance.now(), gap = (G.Settings && G.Settings.fx === 0) ? 120 : (G.Settings && G.Settings.fx === 1) ? 70 : 45;
    if (!sky.at || nowMs - sky.at >= gap || sky.asp !== asp) {
      sky.at = nowMs; sky.asp = asp;
      for (let Y = 0; Y < H; Y++) {
        const ny = Y / H;
        for (let X = 0; X < W; X++) {
          const nx = X / W;
          const u = nx * 3.6 * (asp / 1.78) + t * 0.05 * spd, v = ny * 2.0 - t * 0.012;
          const n1 = vnoise(u, v, 1);
          const n = 0.6 * n1 + 0.28 * vnoise(u * 2.1 + 7, v * 2.1, 2) + 0.12 * vnoise(u * 4.3, v * 4.3, 3);
          let d = smooth((n - (thr - 0.06)) / 0.24);
          let a = d * 0.8 * dark;
          let hl = 1;
          if (hole) {
            const dd = Math.hypot((nx - o.ox) * asp, ny - o.oy);
            hl = smooth((dd - o.or * 0.85 + (n - 0.5) * 0.32) / (o.or * 0.3 + 0.001));
            a *= hl;
          }
          const bay = BAYER[((Y & 3) << 2) | (X & 3)];
          const aq = Math.floor(a * 12 + bay * 0.7) / 12;
          if (aq <= 0.01) { u32[Y * W + X] = 0; continue; }
          const n2 = 0.6 * vnoise(u + 0.06, v + 0.05, 1);
          const rim = clamp((n1 * 0.6 - n2) * 7 + 0.35, 0, 1);
          let r = 18 + rim * 62, g = 22 + rim * 68, b = 38 + rim * 92;
          if (flash > 0.01) {
            const k = flash * (0.35 + 0.6 * rim + 0.25 * d);
            r = lerp(r, 205, k); g = lerp(g, 214, k); b = lerp(b, 255, k);
          }
          if (warm > 0.01 && hole) {
            const edge = clamp(1 - Math.abs(hl - 0.45) * 2.2, 0, 1) * warm * (0.4 + 0.6 * rim);
            r = lerp(r, 255, edge); g = lerp(g, 212, edge); b = lerp(b, 138, edge);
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
    const k = (o.vig == null ? o.dark * o.cover : o.vig);
    if (k < 0.01) return;
    ctx.save();
    const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.78);
    g.addColorStop(0, 'rgba(8,10,22,0)');
    g.addColorStop(1, `rgba(6,8,18,${Math.min(0.85, k * 0.8).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* ================= arco-íris ================= */
  const rbCache = {};
  function rainbowBuild(Rx, Ry, thick) {
    const W = Math.ceil((2 * Rx * 1.38 + 40) / PX), H = Math.ceil((Ry * 1.38 + 40) / PX);
    const c = mk(W, H), g = c.getContext('2d');
    const im = g.createImageData(W, H), u32 = new Uint32Array(im.data.buffer);
    const bx = W / 2, by = H - 8;
    const mean = (Rx + Ry) / 2;
    const rin = 1 - thick * 7 / mean;
    const rin2 = 1.15, rout2 = 1.15 + thick * 5.2 / mean;
    const base = 0.86;
    for (let Y = 0; Y < H; Y++) {
      for (let X = 0; X < W; X++) {
        const dx = (X + 0.5 - bx) * PX, dy = (Y + 0.5 - by) * PX;
        if (dy > 6) continue;
        const rho = Math.hypot(dx / Rx, dy / Ry);
        const height = -dy;
        const vis = smooth((height + 6) / (0.3 * Ry));
        const bay = BAYER[((Y & 3) << 2) | (X & 3)];
        let col = null, al = 0;
        if (rho <= 1.03 && rho >= rin - 0.04) {
          const k = (1 - rho) / (1 - rin) * 7;
          if (k >= 0 && k < 7) {
            let bi = Math.floor(k);
            const f = k - bi;
            if (f < 0.16 && bi > 0 && bay < (0.16 - f) / 0.16 * 0.55) bi--;
            else if (f > 0.84 && bi < 6 && bay < (f - 0.84) / 0.16 * 0.55) bi++;
            col = RAINBOW_RGB[bi];
            const hi = 1 + (f > 0.2 && f < 0.5 ? 0.08 : 0);
            col = [clamp(col[0] * hi, 0, 255) | 0, clamp(col[1] * hi, 0, 255) | 0, clamp(col[2] * hi, 0, 255) | 0];
            al = base;
          } else if (k < 0 && k > -0.5) { col = RAINBOW_RGB[0]; al = base * 0.4 * (bay < 0.5 ? 1 : 0); }
          else if (k >= 7 && k < 7.5) { col = RAINBOW_RGB[6]; al = base * 0.4 * (bay < 0.5 ? 1 : 0); }
        } else if (rho >= rin2 && rho < rout2) {
          const k = (rho - rin2) / (rout2 - rin2) * 7;
          const bi = clamp(Math.floor(k), 0, 6);
          col = RAINBOW_RGB[6 - bi]; al = 0.3;
        }
        if (!col) continue;
        const aq = Math.floor(al * vis * 4 + bay) / 4;
        if (aq <= 0.01) continue;
        u32[Y * W + X] = pack(col[0], col[1], col[2], Math.round(aq * 255));
      }
    }
    g.putImageData(im, 0, 0);
    const gc = mk(Math.ceil(W / 5), Math.ceil(H / 5)), gg = gc.getContext('2d');
    gg.imageSmoothingEnabled = true;
    gg.drawImage(c, 0, 0, gc.width, gc.height);
    return { c, gc, W, H, bx, by, Rx, Ry, mean };
  }
  /** Arco-íris com pé em (ax, baseY). sweep 0..1 (esquerda→direita), a alfa, gk brilho extra, t tempo. */
  function drawRainbow(ctx, ax, baseY, Rx, Ry, sweep, a, gk, t) {
    if (sweep <= 0.001 || a <= 0.01) return;
    const key = Math.round(Rx) + 'x' + Math.round(Ry);
    const R = rbCache[key] || (rbCache[key] = rainbowBuild(Rx, Ry, 8));
    const x0 = ax - R.bx * PX, y0 = baseY - R.by * PX;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    let tip = null;
    if (sweep < 0.999) {
      const ae = Math.PI + sweep * Math.PI;
      ctx.beginPath();
      ctx.moveTo(ax, baseY + 10);
      ctx.lineTo(ax - Rx * 1.6, baseY + 10);
      for (let k = 0; k <= 36; k++) {
        const an = Math.PI + (ae - Math.PI) * k / 36;
        ctx.lineTo(ax + Math.cos(an) * Rx * 1.7, baseY + Math.sin(an) * Ry * 1.7);
      }
      ctx.lineTo(ax, baseY + 10);
      ctx.closePath();
      ctx.clip();
      tip = { x: ax + Math.cos(ae) * Rx * 0.93, y: baseY + Math.sin(ae) * Ry * 0.93 };
    }
    ctx.globalAlpha = a;
    ctx.drawImage(R.c, x0, y0, R.W * PX, R.H * PX);
    if (gk > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = Math.min(1, gk * 0.9) * a;
      ctx.drawImage(R.gc, x0, y0, R.W * PX, R.H * PX);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.min(1, gk * 0.4) * a;
      ctx.drawImage(R.c, x0, y0, R.W * PX, R.H * PX);
    }
    ctx.restore();
    // cintilar ao longo do arco e na ponta que avança
    const maxA = Math.PI * Math.min(1, sweep);
    for (let k = 0; k < 18; k++) {
      const ph = fract(hash(k, 3, 91) + t * 0.1);
      const an = Math.PI + (hash(k, 5, 92)) * maxA;
      const rr = 0.93 - hash(k, 7, 93) * 0.06 * 7 / (R.mean / 8) * 0.8;
      const tw = Math.pow(Math.max(0, Math.sin(t * 2.6 + k * 1.9)), 3);
      sparkle(ctx, ax + Math.cos(an) * Rx * rr, baseY + Math.sin(an) * Ry * rr, 1 + (k % 3 === 0 ? 1 : 0), tw * a * (0.5 + gk * 0.4) * (ph > 0.02 ? 1 : 0), k % 2 ? '#ffffff' : '#fff1a8');
    }
    if (tip && sweep < 0.995) sparkle(ctx, tip.x, tip.y, 3, a * (0.7 + 0.3 * Math.sin(t * 14)), '#ffffff');
  }

  /* ================= feixe de luz ================= */
  /** Coluna de luz do céu (x0,y0 no alto) até o ponto (x1,y1). k 0..1 intensidade. */
  function drawShaft(ctx, x0, y0, x1, y1, k, t) {
    if (k < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rows = Math.max(2, Math.floor((y1 - y0) / (PX * 2)));
    const layers = [[1.0, 0.09, '#ffe9b0'], [0.62, 0.11, '#fff0c4'], [0.3, 0.16, '#fffbe6']];
    for (const [wm, al, col] of layers) {
      ctx.fillStyle = col;
      for (let r = 0; r < rows; r++) {
        const u = r / rows;
        const y = y0 + (y1 - y0) * u;
        const cx = lerp(x0, x1, u);
        const hw = (lerp(30, 150, Math.pow(u, 0.85)) * wm) * (1 + 0.07 * Math.sin(y * 0.045 + t * 1.3 + wm * 5)) * smooth(k * 1.2);
        ctx.globalAlpha = al * k * (0.55 + 0.45 * Math.min(1, u * 2.2));
        const xl = sn(cx - hw), xr = sn(cx + hw);
        ctx.fillRect(xl, sn(y), xr - xl, PX * 2);
      }
    }
    // raios finos dentro do feixe
    for (let i = 0; i < 7; i++) {
      const off = (hash(i, 2, 61) - 0.5) * 1.5;
      const w = 1;
      ctx.fillStyle = '#fff8dc';
      for (let r = 0; r < rows; r += 1) {
        const u = r / rows;
        const hw = lerp(30, 150, Math.pow(u, 0.85));
        const x = lerp(x0, x1, u) + off * hw * 0.85;
        const tw = 0.4 + 0.6 * Math.sin(t * 1.7 + i * 2.3 + u * 6);
        if (tw < 0.2) continue;
        ctx.globalAlpha = 0.05 * k * tw * u;
        ctx.fillRect(sn(x), sn(y0 + (y1 - y0) * u), PX * w, PX * 2);
      }
    }
    // poeira de luz
    for (let i = 0; i < 46; i++) {
      const u = fract(hash(i, 1, 62) + t * (0.02 + hash(i, 2, 63) * 0.025));
      const hw = lerp(30, 150, Math.pow(u, 0.85));
      const x = lerp(x0, x1, u) + (hash(i, 3, 64) - 0.5) * 1.7 * hw + Math.sin(t * 0.8 + i) * 6;
      const y = y0 + (y1 - y0) * u;
      const tw = 0.45 + 0.55 * Math.sin(t * 2.6 + i * 1.7);
      ctx.globalAlpha = k * tw * 0.8 * Math.min(1, u * 3);
      ctx.fillStyle = i % 5 === 0 ? '#ffffff' : '#ffe9a0';
      ctx.fillRect(sn(x), sn(y), PX, PX);
    }
    ctx.restore();
  }

  /* ================= partículas: vento, névoa, rastro, plumas ================= */
  function ringLine(ctx, ax, ay, rr, color, al, n) {
    if (rr < 3 || al < 0.01) return;
    const step = Math.max(PX / rr, 0.012);
    ctx.globalAlpha = al;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    let lx = NaN, ly = NaN;
    for (let th = 0; th < TAU; th += step) {
      const x = sn(ax + Math.cos(th) * rr), y = sn(ay + Math.sin(th) * rr);
      if (x === lx && y === ly) continue;
      lx = x; ly = y;
      ctx.fillRect(x, y, s, s);
    }
  }
  /** Marola de luz dourada no chão (pouso). */
  function drawRipple(ctx, ax, ay, R, a, tint) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ringLine(ctx, ax, ay, R, tint || '#ffe9a0', a, 2);
    ringLine(ctx, ax, ay, R - PX * 2, '#f0b040', a * 0.5, 1);
    ringLine(ctx, ax, ay, R + PX * 2, '#fff6d0', a * 0.35, 1);
    ctx.restore();
  }

  const LEAF = ['#6f7a3a', '#8a5a2e', '#b0884a', '#5a6a2c', '#a07038'];
  /** Folhas e poeira empurradas pelo vento. s = distância acumulada de vento (0..), I = intensidade, after = segundos desde que o vento parou (<0 = ainda sopra). */
  function drawWind(ctx, ax, ay, ts, s, I, after) {
    const span = ts * 30;
    const stopped = after >= 0;
    const fade = stopped ? 1 - smooth(after / 1.5) : 1;
    if (fade <= 0.01) return;
    ctx.save();
    for (let i = 0; i < 118; i++) {
      const leaf = i < 38;
      const sp = (leaf ? 520 : 760) * (0.6 + 0.8 * hash(i, 1, 70));
      let px = hash(i, 0, 71) * span + s * sp;
      px = ((px % span) + span) % span;
      const x = ax - span / 2 + px;
      let y = ay + (hash(i, 2, 72) - 0.5) * ts * 22 + Math.sin(s * 2.1 + i * 1.7) * (leaf ? 14 : 5) + (x - ax) * 0.12;
      if (stopped) y += Math.min(34, after * 20) * (leaf ? 1 : 0.4);
      const dist = Math.hypot((x - ax), (y - ay) * 1.1);
      if (dist > ts * 12.5) continue;
      const edge = 1 - smooth((dist - ts * 10.5) / (ts * 2));
      if (leaf) {
        ctx.globalAlpha = 0.92 * fade * edge;
        ctx.fillStyle = LEAF[i % 5];
        const fl = !stopped ? Math.sin(s * 9 + i * 2.3) : Math.sin(after * 3 + i);
        if (fl > 0.3) { ctx.fillRect(sn(x), sn(y), PX * 3, PX); ctx.fillRect(sn(x + PX), sn(y - PX), PX, PX); }
        else if (fl > -0.4) { ctx.fillRect(sn(x), sn(y), PX * 2, PX * 2); }
        else { ctx.fillRect(sn(x), sn(y), PX, PX * 3); ctx.fillRect(sn(x - PX), sn(y + PX), PX, PX); }
      } else {
        const len = stopped ? PX : Math.max(PX, sn((10 + 36 * hash(i, 3, 73)) * I));
        ctx.globalAlpha = (0.16 + 0.22 * hash(i, 4, 74)) * Math.min(1, I * 1.4 + (stopped ? 0.4 : 0)) * fade * edge;
        ctx.fillStyle = hash(i, 5, 75) < 0.3 ? '#e2d4b8' : '#b8a888';
        ctx.fillRect(sn(x), sn(y), len, PX);
      }
    }
    ctx.restore();
  }
  function drawWindScreen(ctx, w, h, t, I) {
    if (I < 0.03) return;
    ctx.save();
    for (let i = 0; i < 12; i++) {
      const sp = 620 + i * 110;
      const x = ((t * sp + i * 211) % (w + 600)) - 300;
      const y = (h * (0.05 + 0.08 * i) + Math.sin(t * 0.9 + i * 2) * 20) | 0;
      const len = 150 + (i % 4) * 60;
      const g = ctx.createLinearGradient(x - len, y, x, y);
      g.addColorStop(0, 'rgba(226,214,190,0)');
      g.addColorStop(1, `rgba(226,214,190,${(0.09 * I).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(x - len, y, len, 2);
    }
    ctx.restore();
  }

  const puffCache = {};
  function puffBuild(v, gold) {
    const W = 52, H = 22, c = mk(W, H), g = c.getContext('2d');
    const im = g.createImageData(W, H), u32 = new Uint32Array(im.data.buffer);
    const cols = gold ? [[255, 214, 120], [255, 232, 160], [255, 246, 200]] : [[150, 144, 170], [196, 190, 208], [234, 230, 240]];
    for (let Y = 0; Y < H; Y++) {
      for (let X = 0; X < W; X++) {
        const dx = (X + 0.5 - W / 2) / (W / 2), dy = (Y + 0.5 - H * 0.55) / (H / 2);
        const n = vnoise(X / 5, Y / 4, 300 + v);
        const d = 1 - Math.hypot(dx * (0.95 + 0.1 * v / 4), dy * 1.1) + (n - 0.5) * 0.7;
        if (d <= 0) continue;
        const bay = BAYER[((Y & 3) << 2) | (X & 3)];
        const aq = Math.floor(clamp(d * 2.2, 0, 1) * 4 + 0.5) / 4;
        if (aq <= 0.01) continue;
        const top = clamp(1 - (Y + 0.5) / H * 1.2 + (n - 0.5) * 0.5, 0, 1);
        const c3 = top > 0.62 ? cols[2] : top > 0.3 ? cols[1] : cols[0];
        u32[Y * W + X] = pack(c3[0], c3[1], c3[2], Math.round(aq * 255));
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  const puffOf = (v, gold) => puffCache[v + (gold ? 'g' : 'n')] || (puffCache[v + (gold ? 'g' : 'n')] = puffBuild(v, gold));

  /** Névoa rasteira em puffs de pixel. k densidade; warm 0..1 tinge de ouro; gustR = raio (px) da rajada que a varre (<0 = sem rajada). */
  function drawMist(ctx, ax, ay, ts, t, k, warm, gustR) {
    if (k < 0.02) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < 72; i++) {
      const rr0 = Math.sqrt((i + 0.5) / 72) * ts * 10.4, th = i * 2.39996 + hash(i, 2, 81) * 0.6;
      const sc = hash(i, 3, 82) < 0.5 ? 1 : 2;
      let r = rr0;
      let push = 0;
      if (gustR > 0 && gustR > rr0) push = smooth((gustR - rr0) / (ts * 3.2));
      r += push * ts * 8;
      const x = ax + Math.cos(th) * r + Math.sin(t * 0.13 + i * 1.3) * ts * 0.7 + t * (hash(i, 4, 83) - 0.3) * 3;
      const y = ay + Math.sin(th) * r * 0.9 + Math.cos(t * 0.1 + i) * ts * 0.25;
      const dist = Math.hypot(x - ax, y - ay);
      const edge = 1 - smooth((dist - ts * 9.6) / (ts * 2.2));
      const al = k * (0.2 + 0.28 * hash(i, 5, 84)) * edge * (1 - push * 0.92);
      if (al < 0.01) continue;
      const pc = puffOf(i & 3, false), w = pc.width * PX * sc, h = pc.height * PX * sc;
      ctx.globalAlpha = al;
      ctx.drawImage(pc, sn(x - w / 2), sn(y - h / 2), w, h);
      if (warm > 0.03) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = al * warm * 0.9;
        ctx.drawImage(puffOf(i & 3, true), sn(x - w / 2), sn(y - h / 2), w, h);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }

  /** Rastro de sete fitas atrás do corpo. posAt(tt) → {x, y, sc, vis}. */
  function drawTrail(ctx, posAt, t, life, k, lowFx) {
    if (k < 0.02) return;
    const step = lowFx ? 0.1 : 0.06;
    const pts = [];
    for (let tau = 0.1; tau <= life; tau += step) {
      const p = posAt(t - tau);
      if (!p || p.vis < 0.02) { pts.push(null); continue; }
      pts.push({ x: p.x, y: p.y, sc: p.sc, vis: p.vis, f: tau / life });
    }
    ctx.save();
    for (let b = 0; b < 7; b++) {
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1], p1 = pts[i];
        if (!p0 || !p1) continue;
        const dx = p1.x - p0.x, dy = p1.y - p0.y, d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d, ny = dx / d;
        const n = Math.max(1, Math.round(3 * p1.sc));
        const off = (b - 3) * n * PX;
        const al = k * p1.vis * Math.pow(1 - p1.f, 1.3) * 0.85;
        if (al < 0.02) continue;
        line(ctx, p0.x + nx * off, p0.y + ny * off, p1.x + nx * off, p1.y + ny * off, RAINBOW[b], al, n);
      }
    }
    ctx.restore();
  }

  /** Plumas luminosas que caem a cada batida. flaps: { t0, period }. */
  function drawPlumes(ctx, posAt, t, t0, period, life, k) {
    if (k < 0.02) return;
    const k0 = Math.max(0, Math.floor((t - life - t0) / period));
    const k1 = Math.floor((t - t0) / period);
    ctx.save();
    for (let q = k0; q <= k1; q++) {
      const tk = t0 + q * period;
      const age = t - tk;
      if (age < 0 || age > life) continue;
      const p = posAt(tk);
      if (!p || p.vis < 0.05) continue;
      for (let m = 0; m < 6; m++) {
        const id = q * 7 + m;
        const ox = (hash(id, 1, 90) - 0.5) * 120 * p.sc, oy = (hash(id, 2, 91) - 0.3) * 24 * p.sc;
        const x = p.x + ox + (hash(id, 3, 92) - 0.5) * 36 * age + Math.sin(age * 2.6 + id) * 8;
        const y = p.y + oy + (18 + 26 * hash(id, 4, 93)) * age * (0.7 + 0.3 * Math.min(1, age));
        const f = age / life;
        const al = Math.min(1, age / 0.18) * Math.pow(1 - f, 0.8) * p.vis * k;
        if (al < 0.02) continue;
        const col = RAINBOW[(id * 3) % 7];
        const ang = 0.9 + Math.sin(age * 2.3 + id) * 0.7;
        ctx.globalAlpha = al;
        ctx.globalCompositeOperation = 'source-over';
        line(ctx, x, y, x + Math.cos(ang) * 7, y + Math.sin(ang) * 7, col, al, 1);
        cell(ctx, x, y, '#fff6d8', al, 1);
        ctx.globalCompositeOperation = 'lighter';
        cell(ctx, x - PX, y - PX, col, al * 0.35, 3);
        if (m % 3 === 0) sparkle(ctx, x, y, 1, al * (0.4 + 0.6 * Math.sin(age * 9 + id)), '#fff0b0');
      }
    }
    ctx.restore();
  }

  /** Fagulhas atrás da pena que cai. posAt(tt) → {x, y, vis}. */
  function drawSparkTrail(ctx, posAt, t, life, k) {
    if (k < 0.02) return;
    ctx.save();
    for (let m = 0; m < 30; m++) {
      const tau = m * 0.07 + 0.04;
      const p = posAt(t - tau);
      if (!p || p.vis < 0.02) continue;
      const f = tau / life;
      if (f > 1) continue;
      const x = p.x + (hash(m, 1, 95) - 0.5) * 24 + Math.sin(t * 3 + m) * 3;
      const y = p.y + (hash(m, 2, 96) - 0.3) * 18 + tau * 12;
      const tw = 0.4 + 0.6 * Math.sin(t * 9 + m * 1.9);
      const al = (1 - f) * k * p.vis * Math.max(0, tw);
      ctx.globalCompositeOperation = 'lighter';
      cell(ctx, x, y, m % 3 === 0 ? '#ffffff' : RAINBOW[m % 7], al, 1);
      if (m % 4 === 0) sparkle(ctx, x, y, 1, al * 0.8, '#fff2b8');
    }
    ctx.restore();
  }

  /** Explosão do pouso: poeira, folhas e brasas de luz que saem em círculo; age = segundos desde o pouso. */
  function drawBurst(ctx, ax, ay, ts, age) {
    if (age < 0 || age > 2.4) return;
    ctx.save();
    for (let i = 0; i < 110; i++) {
      const th = hash(i, 1, 100) * TAU;
      const v = 360 + 520 * hash(i, 2, 101);
      const d = v * (1 - Math.exp(-age * 2.2)) / 2.2 + ts * 0.7;
      const x = ax + Math.cos(th) * d, y = ay + Math.sin(th) * d * 0.9;
      const f = age / 2.4;
      const al = (1 - f) * (1 - f) * (0.95 - 0.5 * hash(i, 3, 102));
      if (al < 0.02) continue;
      if (i % 4 === 0) {
        ctx.globalAlpha = al;
        ctx.fillStyle = LEAF[i % 5];
        ctx.fillRect(sn(x), sn(y), PX * 2, PX * 2);
      } else {
        const len = Math.max(PX, sn(14 * (1 - f)));
        ctx.globalAlpha = al * 0.55;
        ctx.fillStyle = i % 3 === 0 ? '#fff0c0' : '#d8c8a8';
        ctx.fillRect(sn(x), sn(y), len, PX);
      }
    }
    ctx.restore();
  }

  /** Partículas que sobem quando a pena se desfaz. age = segundos desde o início; (ax, ay) = onde ela estava. */
  function drawRiseMotes(ctx, ax, ay, age) {
    if (age < 0 || age > 4.2) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 96; i++) {
      const delay = hash(i, 1, 110) * 1.0;
      const a = age - delay;
      if (a < 0) continue;
      const life = 2.4 + hash(i, 2, 111) * 1.4;
      if (a > life) continue;
      const f = a / life;
      const x0 = ax + (hash(i, 3, 112) - 0.5) * 52, y0 = ay + (hash(i, 4, 113) - 0.5) * 12;
      const x = x0 + Math.sin(a * 2.2 + i) * (6 + 10 * f) + (hash(i, 5, 114) - 0.5) * 30 * f;
      const y = y0 - (30 + 120 * hash(i, 6, 115)) * Math.pow(f, 0.8) * (0.7 + 0.5 * f);
      const al = Math.min(1, a / 0.15) * (1 - f);
      const tw = 0.55 + 0.45 * Math.sin(a * 11 + i * 2.1);
      cell(ctx, x, y, i % 3 === 0 ? '#ffffff' : RAINBOW[i % 7], al * tw, i % 5 === 0 ? 2 : 1);
      if (i % 6 === 0) sparkle(ctx, x, y, 2, al * tw * 0.8, '#fff2b8');
    }
    ctx.restore();
  }

  return {
    RAINBOW, rainbowAt, glow, sparkle, cell, line, smooth, hash,
    makeFloor, drawFloorBase, drawFloorGlow, drawWaveRing, drawRipple,
    drawPillar, prismOffset,
    drawFeather, makeSky, drawSky, drawVignette, drawRainbow, drawShaft,
    drawWind, drawWindScreen, drawMist, drawTrail, drawPlumes, drawSparkTrail, drawBurst, drawRiseMotes
  };
})();
