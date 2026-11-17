/* ============ raikou-fx.js — pixel art procedural do Raikou na fenda ============
 * Monólitos com condutores rúnicos, piso com trilha e selo gravados, arcos
 * elétricos, vento, ondas de choque, cicatriz do raio, rastro da corrida e a aura
 * do Raikou. Tudo em células de G.Sprites.PX píxeis. As peças pesadas (pedra, piso,
 * cicatriz) são desenhadas uma vez num canvas; o resto sai de funções do tempo,
 * para o debugSeek do rift-boss.js poder pular para qualquer instante.
 */
G.RaikouFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sn = v => Math.round(v / PX) * PX;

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
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function blit(ctx, c, x, y) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x / PX) * PX, Math.round(y / PX) * PX, c.width * PX, c.height * PX);
  }

  /** Uma célula de PX×PX (n células de lado), alinhada à grade. */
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
    g.addColorStop(0, inner || 'rgba(200,230,255,0.9)');
    g.addColorStop(0.45, outer || 'rgba(90,110,255,0.28)');
    g.addColorStop(1, 'rgba(60,70,200,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- monólito ---------- */
  const ST = ['#080a14', '#121626', '#1c2238', '#283050', '#37426a', '#4d5b8a', '#7686b4'];
  const MW = 32, MH = 56, MBASE = MH - 3, MPLINTH = 9;
  const monoCache = {};

  function monoBuild(variant) {
    const r = rng(variant * 911 + 7);
    const x0 = MW / 2;
    const tilt = (r() - 0.5) * 1.4;
    const topL = 15 + Math.floor(r() * 3), topR = 9 + Math.floor(r() * 3);
    const shaftBot = MBASE - MPLINTH;
    const cxAt = y => x0 + tilt * (shaftBot - y) / 28;
    const hwAt = y => 8.4 + 3.2 * clamp((y - 12) / (shaftBot - 12), 0, 1);
    const topAt = x => topL + (topR - topL) * clamp((x - (x0 - 9)) / 18, 0, 1);
    const cracks = [];
    for (let k = 0; k < 3; k++) {
      let cx = 8 + r() * 16, cy = 18 + r() * 22;
      const len = 6 + Math.floor(r() * 9);
      for (let i = 0; i < len; i++) {
        cracks.push(Math.round(cx) + ',' + Math.round(cy));
        cx += (r() - 0.5) * 1.6 + 0.15;
        cy += 0.9 + r() * 0.8;
      }
    }
    const runes = [];
    const grid = [];
    for (let y = 0; y < MH; y++) {
      const row = [];
      for (let x = 0; x < MW; x++) {
        let v = null;
        if (y > shaftBot && y <= MBASE) {
          const st = y - shaftBot;
          const hw = 13.6 - (st < 3 ? 2.4 : st < 6 ? 1.1 : 0);
          const u = (x + 0.5 - x0) / hw;
          if (Math.abs(u) <= 1) {
            let L = (u < 0.1 ? 3.1 : 2.0) + (1 - y / MBASE) * 0.4 + (hash(x, y, variant) - 0.5) * 0.5;
            if (st === 1 || st === 4) L += 1.3;
            if (st === 3 || st === 6) L -= 1.2;
            v = ST[clamp(Math.round(L), 0, 6)];
          }
        } else if (y <= shaftBot) {
          const cx = cxAt(y), hw = hwAt(y);
          const u = (x + 0.5 - cx) / hw;
          const top = topAt(x);
          if (Math.abs(u) <= 1 && y >= top) {
            let L = (u < 0.16 ? 3.6 : 2.3) + (1 - y / MBASE) * 0.9 + (hash(x, 0, variant + 3) - 0.5) * 0.55;
            L += (hash(x, y, variant) - 0.5) * 0.5;
            if (u > 0.1 && u < 0.24) L += 1.5;
            if (y - top < 2.5) L += 1.7;
            if ((y + variant * 3) % 12 === 0 && hash(x, y, 4) < 0.78) L -= 1.4;
            if (cracks.indexOf(x + ',' + y) >= 0) L = 0;
            v = ST[clamp(Math.round(L), 0, 6)];
            const left = u < 0.16;
            if (y === 22 || y === 23) v = y === 22 ? (left ? '#ffd95e' : '#c9962a') : (left ? '#c9962a' : '#7a5818');
            if (y === shaftBot - 2) v = left ? '#b8861e' : '#6a4a14';
          }
        }
        row.push(v);
      }
      grid.push(row);
    }
    // vara de para-raios no topo (dourada) com bolinha
    const topC = Math.round(topAt(x0));
    for (let y = 1; y < topC; y++) {
      grid[y][x0 - 1] = y % 4 === 1 ? '#ffe27a' : '#d9a82a';
      grid[y][x0] = y % 4 === 1 ? '#c9962a' : '#8a6a1e';
    }
    grid[0][x0 - 1] = '#fff2a8'; grid[0][x0] = '#ffd95e';
    // condutor e nós rúnicos (rasgo escuro no chão; a luz vem em runtime)
    const cxMid = Math.round(cxAt(36)) - 4;
    const nodeY = [30, 38, 46];
    for (let y = 26; y <= shaftBot - 3; y++) {
      const xx = Math.round(cxAt(y)) - 4;
      if (grid[y][xx]) { grid[y][xx] = '#070914'; runes.push({ x: xx, y, n: Math.max(0, Math.min(3, Math.floor((y - 26) / 7))), k: 0 }); }
    }
    nodeY.forEach((ny, n) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1) continue;
        const xx = Math.round(cxAt(ny)) - 4 + dx, yy = ny + dy;
        if (grid[yy] && grid[yy][xx]) { grid[yy][xx] = '#070914'; runes.push({ x: xx, y: yy, n, k: 1 }); }
      }
      const gx = Math.round(cxAt(ny)) - 4 + 2;
      [[0, 0], [1, 0], [2, 0], [2, 1], [0, -1]].forEach(([dx, dy], i) => {
        const xx = gx + dx + (n % 2), yy = ny + dy;
        if (grid[yy] && grid[yy][xx]) { grid[yy][xx] = '#0a0d1c'; runes.push({ x: xx, y: yy, n, k: 2 + (i > 2 ? 1 : 0) }); }
      });
    });
    // glifos na face direita (fracos)
    for (let g = 0; g < 2; g++) {
      const gy = 32 + g * 9, gx = Math.round(cxAt(gy)) + 4;
      [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]].forEach(([dx, dy]) => {
        const xx = gx + dx, yy = gy + dy;
        if (grid[yy] && grid[yy][xx]) { grid[yy][xx] = '#0a0d1c'; runes.push({ x: xx, y: yy, n: 3, k: 3 }); }
      });
    }
    void cxMid;
    // contorno escuro + luz de rebordo no topo
    const out = grid.map(row => row.slice());
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = grid[y][x];
      if (!v) continue;
      const up = y > 0 ? grid[y - 1][x] : null;
      const dn = y < MH - 1 ? grid[y + 1][x] : null;
      const lf = x > 0 ? grid[y][x - 1] : null;
      const rt = x < MW - 1 ? grid[y][x + 1] : null;
      if (y > 3 && (!lf || !rt || !dn)) out[y][x] = ST[0];
      else if (y > 3 && !up) out[y][x] = hash(x, y, 9) < 0.65 ? ST[6] : ST[5];
    }
    const c = mk(MW, MH), g = c.getContext('2d');
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = out[y][x];
      if (!v) continue;
      g.fillStyle = v;
      g.fillRect(x, y, 1, 1);
    }
    return { canvas: c, runes, x0, topY: 0 };
  }

  /** (cx, cy) = centro da base 2×2 tiles. charge: 0..1 (nós acesos em sequência). */
  function drawMonolith(ctx, cx, cy, ts, variant, now, charge) {
    const key = variant % 4;
    const m = monoCache[key] || (monoCache[key] = monoBuild(key + 1));
    const ox = cx - MW * PX / 2;
    const oy = (cy + ts - 2) - MBASE * PX;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#04050b';
    ctx.beginPath();
    ctx.ellipse(cx + 8, cy + ts - 3, ts * 1.08, ts * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    blit(ctx, m.canvas, ox, oy);
    const lit = charge || 0;
    const flick = 0.82 + 0.18 * Math.sin(now * 9 + variant * 2.3);
    for (const r of m.runes) {
      const on = clamp(lit * 4.2 - r.n, 0, 1) * flick;
      const x = ox + r.x * PX, y = oy + r.y * PX;
      if (on < 0.04) {
        cell(ctx, x, y, '#1a2c52', 0.55);
        continue;
      }
      const col = on > 0.78 ? '#e6fbff' : on > 0.42 ? '#8fe4ff' : '#3fa4ff';
      cell(ctx, x, y, col, 0.45 + 0.55 * on);
    }
    if (lit > 0.04) {
      for (let n = 0; n < 3; n++) {
        const on = clamp(lit * 4.2 - n, 0, 1) * flick;
        if (on > 0.15) glow(ctx, ox + (m.x0 - 4) * PX, oy + (30 + n * 8) * PX, 26, 20, on * 0.5, 'rgba(160,230,255,0.8)', 'rgba(70,120,255,0.25)');
      }
    }
    // ponta do para-raios: faísca quando carregado
    if (lit > 0.3) {
      const tx = ox + m.x0 * PX, ty = oy + 0.5 * PX;
      const f = Math.floor(now * 16 + variant * 5);
      const a = (0.5 + 0.5 * hash(f, variant, 3)) * clamp(lit * 1.6, 0, 1);
      cell(ctx, tx - PX * 2, ty, '#fff6b0', a);
      cell(ctx, tx + PX, ty, '#fff6b0', a);
      cell(ctx, tx - PX, ty - PX * 2, '#ffffff', a);
      cell(ctx, tx - PX, ty + PX, '#ffe45a', a * 0.8);
      glow(ctx, tx, ty, 22, 22, a * 0.45, 'rgba(255,250,200,0.9)', 'rgba(255,200,60,0.25)');
      if (hash(f, variant, 6) > 0.55) {
        const ang = hash(f, variant, 7) * TAU;
        const L = 8 + hash(f, variant, 8) * 16;
        line(ctx, tx, ty, tx + Math.cos(ang) * L, ty + Math.sin(ang) * L * 0.7, '#fff6b0', a * 0.9, 1);
      }
    }
    ctx.restore();
  }

  /* ---------- piso: trilha rúnica, selo e rachaduras ---------- */
  function makeFloor(ts, stones, seed) {
    const half = Math.ceil(ts * 11.4);
    const S = half * 2;
    const c = mk(S, S), g = c.getContext('2d');
    const Rin = ts * 6.55, Rout = ts * 7.9, Rs = ts * 3.5;
    const seg = TAU / 48;
    const ring = [], seal = [], cond = [];
    const put = (X, Y, col, a) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(X, Y, PX, PX); };
    for (let py = -half; py < half; py += PX) {
      for (let px = -half; px < half; px += PX) {
        const x = px + PX / 2, y = py + PX / 2;
        const r = Math.hypot(x, y);
        if (r > ts * 10.6) continue;
        let th = Math.atan2(y, x);
        if (th < 0) th += TAU;
        const X = px + half, Y = py + half;
        const hv = hash(px / PX, py / PX, seed);
        if (r >= Rin && r <= Rout) {
          const ia = Math.floor(th / seg);
          const f = th / seg - ia;
          const arc = f * seg * r, segLen = seg * r;
          const dIn = r - Rin, dOut = Rout - r;
          if (dIn < PX || dOut < PX) { put(X, Y, '#090b16', 0.92); continue; }
          let col = hash(ia, 1, seed) > 0.5 ? '#1c2136' : '#232943';
          let a = 0.8;
          if (hv > 0.9) { col = '#2e3758'; a = 0.55; } else if (hv < 0.07) { col = '#0f1222'; a = 0.55; }
          if (arc < PX || segLen - arc < PX) { col = '#0c0e1a'; a = 0.9; }
          put(X, Y, col, a);
          if (dIn < PX * 2 || dOut < PX * 2) {
            put(X, Y, '#3a456e', 0.5);
            ring.push({ x: X, y: Y, th, k: 0 });
          }
          if (ia % 4 === 0) {
            const ao = (f - 0.5) * seg * r, ro = r - (Rin + Rout) / 2;
            const d = Math.abs(ao) / (PX * 5.5) + Math.abs(ro) / (PX * 5.5);
            if (d <= 1 && d > 0.62) { put(X, Y, '#18356a', 0.95); ring.push({ x: X, y: Y, th, k: 1 }); }
            else if (d <= 0.2) { put(X, Y, '#18356a', 0.95); ring.push({ x: X, y: Y, th, k: 1 }); }
          }
          continue;
        }
        if (r <= Rs + PX * 2) {
          put(X, Y, '#0d1020', 0.2);
          let on = null;
          for (const [rr, dash] of [[Rs, 0], [Rs * 0.78, 1], [Rs * 0.44, 0]]) {
            if (Math.abs(r - rr) < PX * 0.8) {
              if (dash && Math.floor(th / (TAU / 40)) % 2) continue;
              on = rr;
            }
          }
          if (on != null) {
            put(X, Y, '#090b16', 0.85);
            seal.push({ x: X, y: Y });
          } else {
            for (const rr of [Rs, Rs * 0.44]) {
              if (r > rr + PX * 0.8 && r < rr + PX * 1.8) put(X, Y, '#46528a', 0.3);
            }
          }
          for (let k = 0; k < 24; k++) {
            const ang = k * TAU / 24;
            let dth = Math.abs(th - ang);
            if (dth > Math.PI) dth = TAU - dth;
            if (dth * r < PX * 0.8 && r > Rs * 0.78 + PX && r < Rs * 0.97) { put(X, Y, '#090b16', 0.8); seal.push({ x: X, y: Y }); }
          }
        }
      }
    }
    // condutores: do selo à trilha (8) e da trilha às pedras
    const stroke = (x0, y0, x1, y1, list) => {
      const dx = x1 - x0, dy = y1 - y0;
      const st = Math.max(1, Math.ceil(Math.hypot(dx, dy) / PX));
      for (let i = 0; i <= st; i++) {
        const x = sn(x0 + dx * i / st) + half, y = sn(y0 + dy * i / st) + half;
        g.globalAlpha = 0.9; g.fillStyle = '#0a0c18';
        g.fillRect(x - PX, y - PX, PX * 3, PX * 3);
      }
      for (let i = 0; i <= st; i++) {
        const x = sn(x0 + dx * i / st) + half, y = sn(y0 + dy * i / st) + half;
        g.globalAlpha = 0.95; g.fillStyle = '#17305c';
        g.fillRect(x, y, PX, PX);
        if (list) list.push({ x, y });
      }
    };
    const conds = [];
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.5) * TAU / 8;
      const list = [];
      stroke(Math.cos(a) * (Rs + PX * 2), Math.sin(a) * (Rs + PX * 2), Math.cos(a) * (Rin - PX), Math.sin(a) * (Rin - PX), list);
      conds.push(list);
    }
    stones.forEach(s => {
      const a = Math.atan2(s.y, s.x), d = Math.hypot(s.x, s.y);
      const list = [];
      stroke(Math.cos(a) * (Rout + PX), Math.sin(a) * (Rout + PX), Math.cos(a) * (d - ts * 1.1), Math.sin(a) * (d - ts * 1.1), list);
      conds.push(list);
    });
    // raio gravado no centro do selo
    const bolt = [[0.55, -2.7], [-0.75, 0.1], [0.12, 0.1], [-0.55, 2.7]].map(p => [p[0] * ts * 0.62, p[1] * ts * 0.62]);
    for (let i = 0; i < bolt.length - 1; i++) {
      const A = bolt[i], B = bolt[i + 1];
      const st = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / PX));
      for (let k = 0; k <= st; k++) {
        const x = sn(lerp(A[0], B[0], k / st)) + half, y = sn(lerp(A[1], B[1], k / st)) + half;
        g.globalAlpha = 0.9; g.fillStyle = '#090b16';
        g.fillRect(x - PX, y - PX, PX * 3, PX * 3);
      }
    }
    for (let i = 0; i < bolt.length - 1; i++) {
      const A = bolt[i], B = bolt[i + 1];
      const st = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / PX));
      for (let k = 0; k <= st; k++) {
        const x = sn(lerp(A[0], B[0], k / st)) + half, y = sn(lerp(A[1], B[1], k / st)) + half;
        g.globalAlpha = 0.95; g.fillStyle = '#16305a';
        g.fillRect(x, y, PX, PX);
        seal.push({ x, y });
      }
    }
    // rachaduras do piso e granulado
    const r = rng(seed * 31 + 5);
    for (let i = 0; i < 38; i++) {
      let a = r() * TAU, d = ts * (1.2 + r() * 9);
      if (d > Rin - ts * 0.4 && d < Rout + ts * 0.4) d += ts * 1.6;
      let x = Math.cos(a) * d, y = Math.sin(a) * d;
      let dir = r() * TAU;
      const len = 5 + Math.floor(r() * 9);
      for (let k = 0; k < len; k++) {
        if (Math.hypot(x, y) > ts * 10.2) break;
        const X = sn(x) + half, Y = sn(y) + half;
        g.globalAlpha = 0.55; g.fillStyle = '#0a0c18';
        g.fillRect(X, Y, PX, PX);
        g.globalAlpha = 0.22; g.fillStyle = '#4a5686';
        g.fillRect(X + PX, Y + PX, PX, PX);
        dir += (r() - 0.5) * 1.1;
        x += Math.cos(dir) * PX * 2.2;
        y += Math.sin(dir) * PX * 2.2;
        if (r() < 0.12) {
          a = dir + (r() < 0.5 ? 0.9 : -0.9);
          for (let q = 0; q < 3; q++) {
            const X2 = sn(x + Math.cos(a) * PX * 2 * q) + half, Y2 = sn(y + Math.sin(a) * PX * 2 * q) + half;
            g.globalAlpha = 0.5; g.fillStyle = '#0a0c18';
            g.fillRect(X2, Y2, PX, PX);
          }
        }
      }
    }
    for (let i = 0; i < 520; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * ts * 10.3;
      const X = sn(Math.cos(a) * d) + half, Y = sn(Math.sin(a) * d) + half;
      g.globalAlpha = 0.18 + r() * 0.16;
      g.fillStyle = r() < 0.5 ? '#050711' : '#3b466f';
      g.fillRect(X, Y, PX, PX);
    }
    g.globalAlpha = 1;
    return { canvas: c, half, ring, seal, conds, Rin, Rout, Rs };
  }

  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.canvas, Math.round(ax - F.half), Math.round(ay - F.half));
  }

  /** Brilho dinâmico da trilha, do selo e dos condutores.
   *  ringB(th) → 0..1; sealB, condB: 0..1 (condB também pode ser array por condutor). */
  function drawFloorGlow(ctx, F, ax, ay, ringB, sealB, condB) {
    const ox = ax - F.half, oy = ay - F.half;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let any = false;
    for (let i = 0; i < F.ring.length; i++) {
      const c = F.ring[i];
      const b = ringB(c.th);
      if (b < 0.04) continue;
      any = true;
      ctx.globalAlpha = Math.min(1, b) * (c.k ? 1 : 0.8);
      ctx.fillStyle = b > 0.72 ? '#d6f6ff' : '#4cc2ff';
      ctx.fillRect(ox + c.x, oy + c.y, PX, PX);
    }
    if (sealB > 0.04) {
      any = true;
      ctx.globalAlpha = Math.min(1, sealB);
      ctx.fillStyle = sealB > 0.7 ? '#d6f6ff' : '#4cc2ff';
      for (let i = 0; i < F.seal.length; i++) ctx.fillRect(ox + F.seal[i].x, oy + F.seal[i].y, PX, PX);
    }
    if (condB) {
      for (let k = 0; k < F.conds.length; k++) {
        const b = Array.isArray(condB) ? condB[k] : condB;
        if (!(b > 0.04)) continue;
        any = true;
        ctx.globalAlpha = Math.min(1, b);
        ctx.fillStyle = b > 0.7 ? '#d6f6ff' : '#4cc2ff';
        const l = F.conds[k];
        for (let i = 0; i < l.length; i++) ctx.fillRect(ox + l[i].x, oy + l[i].y, PX, PX);
      }
    }
    ctx.restore();
    return any;
  }

  /* ---------- cicatriz do raio ---------- */
  function makeScorch(ts, seed) {
    const half = Math.ceil(ts * 4.6), S = half * 2;
    const base = mk(S, S), glw = mk(S, S);
    const g = base.getContext('2d'), h = glw.getContext('2d');
    const r = rng(seed * 17 + 3);
    const lobes = [];
    for (let i = 0; i < 9; i++) lobes.push(0.78 + r() * 0.42);
    const radius = th => {
      const k = th / TAU * 9, i = Math.floor(k) % 9, f = k - Math.floor(k);
      return ts * 3.2 * lerp(lobes[i], lobes[(i + 1) % 9], f);
    };
    for (let py = -half; py < half; py += PX) {
      for (let px = -half; px < half; px += PX) {
        const x = px + PX / 2, y = py + PX / 2;
        let th = Math.atan2(y, x);
        if (th < 0) th += TAU;
        const d = Math.hypot(x, y) / radius(th);
        if (d > 1) continue;
        const X = px + half, Y = py + half;
        const hv = hash(px / PX, py / PX, seed);
        let col, a = 0.9;
        if (d < 0.22) { col = hv < 0.12 ? '#27446e' : '#06070d'; a = 0.96; }
        else if (d < 0.55) { col = hv < 0.08 ? '#1f2c4c' : '#0b0d18'; a = 0.88; }
        else if (d < 0.82) { col = '#151827'; a = 0.7; if (hv < 0.3) a = 0.45; }
        else {
          // borda picotada: o pó queimado some aos poucos
          if (hv < (1 - d) * 4.2) { col = '#1c2034'; a = 0.5; } else continue;
        }
        g.globalAlpha = a; g.fillStyle = col;
        g.fillRect(X, Y, PX, PX);
      }
    }
    // fulguritos: veios ramificados que saem do centro
    const veins = [];
    const branch = (x, y, dir, len, depth) => {
      for (let i = 0; i < len; i++) {
        veins.push([x, y, depth]);
        dir += (r() - 0.5) * 0.9;
        x += Math.cos(dir) * PX * 1.6;
        y += Math.sin(dir) * PX * 1.6;
        if (depth < 2 && r() < 0.13) branch(x, y, dir + (r() < 0.5 ? 0.8 : -0.8), Math.floor(len * 0.5), depth + 1);
      }
    };
    for (let i = 0; i < 9; i++) branch(0, 0, i * TAU / 9 + (r() - 0.5) * 0.5, 14 + Math.floor(r() * 18), 0);
    for (const [x, y, d] of veins) {
      if (Math.hypot(x, y) > ts * 3.7) continue;
      const X = sn(x) + half, Y = sn(y) + half;
      g.globalAlpha = 0.9; g.fillStyle = '#05060b';
      g.fillRect(X - (d ? 0 : PX), Y - (d ? 0 : PX), d ? PX : PX * 3, d ? PX : PX * 3);
      h.globalAlpha = 1; h.fillStyle = d ? '#3a86ff' : '#7fd0ff';
      h.fillRect(X, Y, PX, PX);
    }
    return { base, glow: glw, half };
  }

  function drawScorch(ctx, sc, ax, ay, grow, hot, now) {
    if (!sc || grow <= 0.01) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (grow < 1) {
      ctx.beginPath();
      ctx.arc(ax, ay, sc.half * grow, 0, TAU);
      ctx.clip();
    }
    ctx.drawImage(sc.base, Math.round(ax - sc.half), Math.round(ay - sc.half));
    if (hot > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(hot, 0, 1) * (0.8 + 0.2 * Math.sin(now * 7));
      ctx.drawImage(sc.glow, Math.round(ax - sc.half), Math.round(ay - sc.half));
    }
    ctx.restore();
  }

  /* ---------- arcos elétricos ---------- */
  const PAL_BLUE = { halo: '#5a4cff', mid: '#9fe4ff', core: '#ffffff' };
  const PAL_YELLOW = { halo: '#ff9a1c', mid: '#ffe45a', core: '#fffbe0' };
  const PAL_VIOLET = { halo: '#7a3cff', mid: '#c9a8ff', core: '#ffffff' };

  function bolt(ctx, pts, a, pal, thick) {
    for (let i = 0; i < pts.length - 1; i++) {
      line(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pal.halo, a * 0.55, thick ? 3 : 2);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      line(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pal.mid, a * 0.95, thick ? 2 : 1);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      line(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pal.core, a, 1);
    }
  }

  /** Polilinha em zigue-zague entre dois pontos. */
  function jag(x0, y0, x1, y1, seg, amp, seed) {
    const dx = x1 - x0, dy = y1 - y0;
    const L = Math.hypot(dx, dy) || 1;
    const n = Math.max(2, Math.round(L / seg));
    const nx = -dy / L, ny = dx / L;
    const pts = [[x0, y0]];
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const k = (hash(i, seed, 1) - 0.5) * 2 * amp * Math.min(1, u * 5, (1 - u) * 5);
      pts.push([x0 + dx * u + nx * k, y0 + dy * u + ny * k]);
    }
    pts.push([x1, y1]);
    return pts;
  }

  /** Arco que corre pelo chão da pedra ao centro: forma fixa (pts finos) com forquilhas. */
  function makeArc(ox, oy, seed, ts) {
    const D = Math.hypot(ox, oy);
    const n = Math.max(8, Math.round(D / 9));
    const nx = -oy / D, ny = ox / D;
    const pts = [], cum = [0];
    const phase = hash(seed, 3, 9) * TAU;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const env = Math.sin(Math.PI * u);
      const k = (hash(i, seed, 1) - 0.5) * 2 * ts * 0.22 * env + Math.sin(u * Math.PI * 2.2 + phase) * ts * 0.5 * env;
      pts.push([ox * (1 - u) + nx * k, oy * (1 - u) + ny * k]);
      if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const forks = [];
    [0.22, 0.42, 0.6, 0.78].forEach((f, q) => {
      const i = Math.max(1, Math.min(n - 1, Math.round(f * n)));
      const side = hash(q, seed, 5) < 0.5 ? 1 : -1;
      const ang = Math.atan2(pts[i + 1][1] - pts[i - 1][1], pts[i + 1][0] - pts[i - 1][0]) + side * (0.7 + hash(q, seed, 6) * 0.6);
      const fl = ts * (0.45 + hash(q, seed, 7) * 0.7);
      forks.push({ at: f, pts: jag(pts[i][0], pts[i][1], pts[i][0] + Math.cos(ang) * fl, pts[i][1] + Math.sin(ang) * fl * 0.8, 8, 7, seed * 7 + q) });
    });
    return { pts, cum, len: cum[n], forks, seed, ox, oy };
  }

  /** Ponto do arco na fração u (0..1 do comprimento). */
  function arcAt(arc, u) {
    const L = clamp(u, 0, 1) * arc.len;
    let i = 1;
    while (i < arc.cum.length - 1 && arc.cum[i] < L) i++;
    const a = arc.pts[i - 1], b = arc.pts[i];
    const f = (L - arc.cum[i - 1]) / Math.max(0.001, arc.cum[i] - arc.cum[i - 1]);
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  }

  /** head/tail em frações do comprimento. frame faz o brilho tremer. */
  function drawArc(ctx, ax, ay, arc, head, tail, frame, a, pal) {
    if (head <= tail || a <= 0.02) return;
    const hpt = arcAt(arc, head);
    const seg = [];
    const t0 = clamp(tail, 0, 1) * arc.len, t1 = clamp(head, 0, 1) * arc.len;
    seg.push(arcAt(arc, tail));
    for (let i = 1; i < arc.cum.length - 1; i++) {
      if (arc.cum[i] > t0 && arc.cum[i] < t1) {
        const j = (hash(i, frame, arc.seed) - 0.5) * PX * 2.5;
        seg.push([arc.pts[i][0] + j, arc.pts[i][1] + j * 0.6]);
      }
    }
    seg.push(hpt);
    const pts = seg.map(p => [ax + p[0], ay + p[1]]);
    ctx.save();
    // luz no chão ao longo do arco
    for (let i = 0; i < pts.length; i += 3) {
      glow(ctx, pts[i][0], pts[i][1] + 2, 18, 8, a * 0.2 * (i / pts.length + 0.25), 'rgba(150,200,255,0.8)', 'rgba(80,90,255,0.22)');
    }
    bolt(ctx, pts, a, pal || PAL_BLUE, false);
    for (const f of arc.forks) {
      if (head < f.at) continue;
      const age = (head - f.at) * arc.len;
      if (age > 120 && head < 1) continue;
      const fa = a * clamp(1 - age / 160, 0, 1) * (hash(Math.floor(frame * 0.5), f.at * 10, arc.seed) > 0.25 ? 1 : 0.3);
      if (fa < 0.05) continue;
      bolt(ctx, f.pts.map(p => [ax + p[0], ay + p[1]]), fa * 0.9, pal || PAL_BLUE, false);
    }
    const hx = ax + hpt[0], hy = ay + hpt[1];
    glow(ctx, hx, hy, 34, 20, a * 0.75, 'rgba(255,255,255,0.95)', 'rgba(140,170,255,0.4)');
    cell(ctx, hx - PX, hy - PX, '#ffffff', a, 2);
    ctx.restore();
  }

  /* ---------- faíscas, ondas, poeira, pedrinhas ---------- */
  function sparks(ctx, x, y, age, n, seed, power, life, grav) {
    if (age < 0 || age > life) return;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const lf = life * (0.5 + 0.5 * hash(i, seed, 3));
      if (age > lf) continue;
      const u = age / lf;
      const a = hash(i, seed, 1) * TAU;
      const sp = power * (0.3 + 0.7 * hash(i, seed, 2));
      const px = x + Math.cos(a) * sp * age;
      const py = y + Math.sin(a) * sp * age * 0.65 + (grav == null ? 240 : grav) * age * age * 0.5 - hash(i, seed, 4) * 70 * age;
      const col = u < 0.3 ? '#ffffff' : u < 0.65 ? '#ffe86a' : '#6fb8ff';
      cell(ctx, px, py, col, 1 - u * u, hash(i, seed, 5) > 0.72 ? 2 : 1);
      if (u < 0.5) cell(ctx, px - Math.cos(a) * PX * 2, py - Math.sin(a) * PX * 1.4, '#ffe86a', (1 - u) * 0.6, 1);
    }
    ctx.restore();
  }

  /** Anel de chão em perspectiva (elipse 0,6) feito de células. */
  function isoRing(ctx, x, y, rad, color, a, n) {
    if (rad < PX * 2) return;
    const st = Math.max(24, Math.ceil(TAU * rad / PX));
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    const s = (n || 1) * PX;
    let lx = NaN, ly = NaN;
    for (let i = 0; i < st; i++) {
      const th = i / st * TAU;
      const px = sn(x + Math.cos(th) * rad), py = sn(y + Math.sin(th) * rad * 0.6);
      if (px === lx && py === ly) continue;
      lx = px; ly = py;
      ctx.fillRect(px, py, s, s);
    }
  }

  /** ev: { t0, v (px/s), maxR, seed, dust, tint }. */
  function shock(ctx, x, y, t, ev) {
    const age = t - ev.t0;
    if (age < 0) return;
    const rad = ev.v * age;
    if (rad > ev.maxR + 20) {
      if (age > ev.maxR / ev.v + 1.6) return;
    }
    ctx.save();
    if (rad < ev.maxR) {
      const fade = 1 - rad / ev.maxR;
      isoRing(ctx, x, y, rad, '#2a3354', 0.5 * fade + 0.1, 3);
      isoRing(ctx, x, y, rad, '#8e9cc8', 0.7 * fade + 0.1, 2);
      isoRing(ctx, x, y, rad - PX * 2, '#dff4ff', 0.9 * fade, 1);
      if (ev.tint) isoRing(ctx, x, y, rad + PX * 2, ev.tint, 0.55 * fade, 1);
    }
    const n = ev.dust || 36;
    for (let i = 0; i < n; i++) {
      const ang = hash(i, ev.seed, 11) * TAU;
      const R = (0.12 + 0.88 * hash(i, ev.seed, 12)) * ev.maxR;
      const t1 = ev.t0 + R / ev.v;
      const p = (t - t1) / 0.95;
      if (p < 0 || p > 1) continue;
      const sz = 2 + Math.floor(hash(i, ev.seed, 13) * 3);
      const px = x + Math.cos(ang) * R, py = y + Math.sin(ang) * R * 0.6 - p * (12 + hash(i, ev.seed, 14) * 16);
      const sc = 1 + p * 1.4;
      const al = (1 - p) * 0.8;
      const cc = p < 0.4 ? '#9aa6cc' : '#5c6690';
      ctx.globalAlpha = al;
      ctx.fillStyle = cc;
      const s = sz * PX * sc / 2;
      ctx.fillRect(sn(px - s / 2), sn(py - s / 2), sn(s) || PX, sn(s) || PX);
      ctx.globalAlpha = al * 0.7;
      ctx.fillStyle = '#d4defa';
      ctx.fillRect(sn(px - s / 2), sn(py - s / 2), sn(s * 0.5) || PX, sn(s * 0.4) || PX);
    }
    ctx.restore();
  }

  function makePebbles(ts, seed, avoid) {
    const out = [];
    for (let i = 0; out.length < 44 && i < 400; i++) {
      const a = hash(i, seed, 1) * TAU, d = (1.4 + hash(i, seed, 2) * 8.4) * ts;
      const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.9;
      if (avoid(x, y)) continue;
      out.push({ x, y, s: hash(i, seed, 3) > 0.65 ? 2 : 1, k: hash(i, seed, 4), h: hash(i, seed, 5) });
    }
    return out;
  }

  /** evs: lista de { t0, v, amp } — cada onda faz as pedrinhas saltarem quando a frente passa. */
  function drawPebbles(ctx, ax, ay, t, pebbles, evs) {
    ctx.save();
    for (const p of pebbles) {
      const r = Math.hypot(p.x, p.y);
      let h = 0;
      for (const ev of evs) {
        const dt = t - (ev.t0 + r / ev.v);
        if (dt > 0 && dt < 0.5) h = Math.max(h, Math.sin(dt / 0.5 * Math.PI) * ev.amp * (0.5 + p.h));
      }
      const x = ax + p.x, y = ay + p.y;
      cell(ctx, x + PX, y + PX, '#04050b', 0.4 * (1 - h / 40), p.s);
      cell(ctx, x, y - h, p.k > 0.5 ? '#4b5680' : '#2d3558', 1, p.s);
      cell(ctx, x, y - h, '#7c8bb8', 0.9, 1);
    }
    ctx.restore();
  }

  /* ---------- vento ---------- */
  /** D: deslocamento acumulado (px, negativo = para dentro). vel: -1 | 1. */
  function drawWind(ctx, ax, ay, D, inten, ts) {
    if (inten < 0.02) return;
    const Rm = ts * 11.2;
    const N = 130;
    ctx.save();
    for (let i = 0; i < N; i++) {
      const ang0 = hash(i, 1, 77) * TAU;
      const r0 = (0.06 + 0.94 * hash(i, 2, 77)) * Rm;
      const sp = 0.55 + hash(i, 3, 77) * 1.0;
      let r = (r0 + D * sp) % Rm;
      if (r < 0) r += Rm;
      const ang = ang0 + D * sp * 0.0009 * (hash(i, 4, 77) > 0.5 ? 1 : -1);
      const kind = hash(i, 5, 77);
      const edge = Math.pow(Math.sin(Math.PI * r / Rm), 0.55);
      const lift = hash(i, 6, 77) * 16;
      const x = ax + Math.cos(ang) * r, y = ay + Math.sin(ang) * r * 0.66 - lift;
      const a = edge * inten;
      if (kind < 0.5) {
        cell(ctx, x, y, '#a1abcc', a * 0.62, 1);
        if (kind < 0.2) {
          // nuvem de poeira: um punhado de células soltas
          for (let q = 0; q < 6; q++) {
            cell(ctx, x + (hash(i, q, 81) - 0.5) * 14, y + (hash(i, q, 82) - 0.5) * 8, q % 2 ? '#7580a6' : '#98a3c8', a * 0.4, 1);
          }
        }
      } else if (kind < 0.78) {
        const L = (5 + hash(i, 7, 77) * 10) * (0.5 + inten * 0.6);
        const dx = Math.cos(ang) * (D >= 0 ? -1 : 1), dy = Math.sin(ang) * 0.66 * (D >= 0 ? -1 : 1);
        line(ctx, x, y, x + dx * L, y + dy * L, '#cfd8f4', a * 0.5, 1);
      } else if (kind < 0.9) {
        cell(ctx, x, y, '#2e3558', a * 0.9, 1);
        cell(ctx, x, y - PX, '#6f7cab', a * 0.8, 1);
      } else {
        cell(ctx, x, y, '#7a6e46', a * 0.9, 1);
        cell(ctx, x + PX, y - PX, '#a39464', a * 0.8, 1);
        cell(ctx, x + PX * 2, y - PX * 2, '#7a6e46', a * 0.7, 1);
      }
    }
    ctx.restore();
  }

  /** Riscos de vento na tela (espaço de tela), saindo do centro. */
  function drawWindScreen(ctx, w, h, t, inten, dir) {
    if (inten < 0.03) return;
    ctx.save();
    const cx = w / 2, cy = h * 0.52;
    const R = Math.hypot(w, h) * 0.55;
    for (let i = 0; i < 26; i++) {
      const ang = hash(i, 1, 55) * TAU;
      const sp = 700 + hash(i, 2, 55) * 900;
      const len = 18 + hash(i, 3, 55) * 52;
      const off = hash(i, 4, 55) * R;
      let r = ((t * sp * dir + off) % R + R) % R;
      r = 0.12 * R + r * 0.88;
      const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.7;
      const ex = x - Math.cos(ang) * len * dir, ey = y - Math.sin(ang) * len * 0.7 * dir;
      const edge = Math.sin(Math.PI * clamp((r - 0.12 * R) / (0.88 * R), 0, 1));
      ctx.globalAlpha = 0.17 * inten * edge;
      ctx.strokeStyle = '#cdd6f2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.round(x), Math.round(y));
      ctx.lineTo(Math.round(ex), Math.round(ey));
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- aura do Raikou, rastro e silhueta ---------- */
  /** x,y = pés do Raikou. bodyH em px. inten 0..1. pulse 0..1 (ritmo do rugido). */
  function drawAura(ctx, x, y, bodyH, inten, pulse, t, seed) {
    if (inten < 0.03) return;
    const cy = y - bodyH * 0.45;
    ctx.save();
    glow(ctx, x, cy, bodyH * (0.95 + 0.25 * pulse), bodyH * (0.8 + 0.2 * pulse), inten * (0.42 + 0.4 * pulse),
      'rgba(255,244,170,0.55)', 'rgba(120,110,255,0.28)');
    const frame = Math.floor(t * 15);
    const n = Math.round(3 + 8 * inten);
    for (let i = 0; i < n; i++) {
      const hs = hash(i, frame, seed);
      if (hs < 0.28) continue;
      const a0 = hash(i, frame, seed + 1) * TAU;
      const sx = x + Math.cos(a0) * bodyH * 0.42, sy = cy + Math.sin(a0) * bodyH * 0.5;
      const L = (10 + hash(i, frame, seed + 2) * 22) * (0.7 + pulse * 0.6);
      const a1 = a0 + (hash(i, frame, seed + 3) - 0.5) * 1.4;
      const pts = jag(sx, sy, sx + Math.cos(a1) * L, sy + Math.sin(a1) * L, 6, 4, i * 13 + frame);
      bolt(ctx, pts, inten * (0.55 + 0.45 * hs), hs > 0.62 ? PAL_YELLOW : PAL_BLUE, false);
    }
    // juba: arcos que sobem da cabeça
    const m = Math.round(1 + 4 * inten);
    for (let i = 0; i < m; i++) {
      const hs = hash(i, frame, seed + 9);
      if (hs < 0.3) continue;
      const sx = x + (hash(i, frame, seed + 10) - 0.5) * bodyH * 0.55;
      const sy = y - bodyH * (0.7 + hash(i, frame, seed + 11) * 0.2);
      const L = (16 + hash(i, frame, seed + 12) * 26) * (0.8 + pulse * 0.5);
      const ang = -Math.PI / 2 + (hash(i, frame, seed + 13) - 0.5) * 1.3;
      bolt(ctx, jag(sx, sy, sx + Math.cos(ang) * L, sy + Math.sin(ang) * L, 6, 5, i * 7 + frame), inten * 0.9, PAL_YELLOW, false);
    }
    // energia correndo pelo contorno do corpo (juba e cauda)
    const rx = bodyH * 0.5, ry = bodyH * 0.62;
    for (let k = 0; k < 10; k++) {
      const ph = (t * 1.5 * (k % 2 ? 1 : -1) + k / 10) % 1;
      for (let q = 0; q < 4; q++) {
        const th = (ph - q * 0.012) * TAU;
        cell(ctx, x + Math.cos(th) * rx, cy + Math.sin(th) * ry, q < 2 ? '#fff6b0' : '#8fd8ff', inten * (1 - q * 0.22), 1);
      }
    }
    // faíscas que sobem
    for (let i = 0; i < 9; i++) {
      const ph = (t * 0.9 + hash(i, 1, seed + 20)) % 1;
      const sx = x + (hash(i, 2, seed + 20) - 0.5) * bodyH * 0.9;
      const sy = y - bodyH * 0.2 - ph * bodyH * 1.1;
      cell(ctx, sx, sy, ph < 0.5 ? '#fff6b0' : '#ffe45a', inten * (1 - ph), 1);
    }
    ctx.restore();
  }

  /** Rastro da corrida. pos(tt) → {x,y} em coordenadas relativas ao centro. */
  function drawDashTrail(ctx, ax, ay, pos, t, tStart, speedK) {
    ctx.save();
    const N = 20, step = 0.024;
    const pts = [];
    for (let k = 0; k < N; k++) {
      const tt = t - k * step;
      if (tt < tStart) break;
      const p = pos(tt);
      pts.push([ax + p.x, ay + p.y - 14]);
    }
    if (pts.length > 1) {
      for (let k = 0; k < pts.length - 1; k++) {
        const f = 1 - k / N;
        const a = f * (0.4 + 0.6 * f) * clamp(speedK, 0, 1);
        const A = pts[k], B = pts[k + 1];
        const j = k * 7 + Math.floor(t * 30);
        const mid = [(A[0] + B[0]) / 2 + (hash(j, 1, 5) - 0.5) * 9, (A[1] + B[1]) / 2 + (hash(j, 2, 5) - 0.5) * 9];
        const col = k < 3 ? '#fff6b0' : k < 8 ? '#8fe4ff' : '#6a4cff';
        line(ctx, A[0], A[1], mid[0], mid[1], '#5a4cff', a * 0.4, 3);
        line(ctx, mid[0], mid[1], B[0], B[1], '#5a4cff', a * 0.4, 3);
        line(ctx, A[0], A[1], mid[0], mid[1], col, a, k < 5 ? 2 : 1);
        line(ctx, mid[0], mid[1], B[0], B[1], col, a, k < 5 ? 2 : 1);
        if (k % 3 === 1 && hash(j, 3, 5) > 0.35) {
          const ang = hash(j, 4, 5) * TAU, L = 8 + hash(j, 5, 5) * 12;
          bolt(ctx, jag(A[0], A[1], A[0] + Math.cos(ang) * L, A[1] + Math.sin(ang) * L, 5, 3, j), a * 0.8, PAL_BLUE, false);
        }
      }
    }
    ctx.restore();
  }

  /** Brasa no chão deixada pelo rastro: some quase na hora. */
  function drawDashEmbers(ctx, ax, ay, pos, t, tStart, tEnd) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 26; k++) {
      const tt = t - 0.05 - k * 0.018;
      if (tt < tStart || tt > tEnd) continue;
      const age = t - tt;
      const a = clamp(1 - age / 0.5, 0, 1);
      if (a <= 0) continue;
      const p = pos(tt);
      glow(ctx, ax + p.x, ay + p.y + 2, 20, 8, a * 0.34, 'rgba(160,215,255,0.85)', 'rgba(90,100,255,0.25)');
    }
    ctx.restore();
  }

  function puffs(ctx, ax, ay, pos, t, tStart, tEnd, rate, seed) {
    ctx.save();
    const first = Math.max(0, Math.floor((t - 0.7 - tStart) / rate));
    const last = Math.floor((Math.min(t, tEnd) - tStart) / rate);
    for (let k = first; k <= last; k++) {
      const t0 = tStart + k * rate;
      const p = (t - t0) / 0.7;
      if (p < 0 || p > 1) continue;
      const q = pos(t0);
      const sx = ax + q.x + (hash(k, seed, 1) - 0.5) * 16;
      const sy = ay + q.y + (hash(k, seed, 2) - 0.5) * 8 - p * (6 + hash(k, seed, 3) * 12);
      const s = (2 + p * 3) * PX;
      ctx.globalAlpha = (1 - p) * 0.62;
      ctx.fillStyle = '#7d89b4';
      ctx.fillRect(sn(sx), sn(sy), s, sn(s * 0.8) || PX);
      ctx.globalAlpha = (1 - p) * 0.5;
      ctx.fillStyle = '#c3cef0';
      ctx.fillRect(sn(sx), sn(sy), sn(s * 0.5) || PX, PX);
      if (hash(k, seed, 4) > 0.55 && p < 0.5) cell(ctx, sx + 8, sy - 4 - p * 20, '#ffe86a', (1 - p * 2), 1);
    }
    ctx.restore();
  }

  return {
    hash, rng, clamp, lerp, cell, line, glow, jag, bolt, PAL_BLUE, PAL_YELLOW, PAL_VIOLET,
    drawMonolith, makeFloor, drawFloorBase, drawFloorGlow, makeScorch, drawScorch,
    makeArc, arcAt, drawArc, sparks, isoRing, shock, makePebbles, drawPebbles,
    drawWind, drawWindScreen, drawAura, drawDashTrail, drawDashEmbers, puffs
  };
})();
