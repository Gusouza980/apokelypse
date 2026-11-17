/* ============ entei-fx.js — pixel art procedural do Entei na fenda ============
 * Pedras de basalto com veios de lava, rachaduras incandescentes, poças de lava
 * e chamas. Tudo é desenhado em células de G.Sprites.PX píxeis e guardado em cache
 * (canvas pequeno por quadro), para o jogo não gastar nada a cada frame.
 */
G.EnteiFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;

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
  function blit(ctx, c, x, y, scale) {
    const s = (scale || 1) * PX;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x / PX) * PX, Math.round(y / PX) * PX, Math.round(c.width * s / PX) * PX, Math.round(c.height * s / PX) * PX);
  }

  /* ---------- pedra de basalto ---------- */
  const ROCK_TONES = ['#150e0f', '#241a19', '#352823', '#4b3a32', '#625044', '#7d695a', '#9a8471'];
  const EMBER = ['#ff5a14', '#ff8c24', '#ffc24a', '#ff7018'];
  const ROCK_W = 36, ROCK_H = 34, ROCK_BASE = ROCK_H - 3;
  const rockCache = {};

  function rockGrid(variant) {
    const W = ROCK_W, H = ROCK_H, base = ROCK_BASE;
    const r = rng(variant * 977 + 13);
    const bump = [];
    for (let i = 0; i < 10; i++) bump.push(r() * 2 - 1);
    const top = u => {
      const k = (u + 1) * 4.5, i = Math.min(8, Math.floor(k)), f = k - i;
      const n = bump[i] * (1 - f) + bump[i + 1] * f;
      return 3.5 + 17 * Math.pow(Math.abs(u), 2.2) + n * 2.4;
    };
    const bot = u => base - 3.2 * u * u;
    const seeds = [];
    for (let i = 0; i < 11; i++) {
      const sx = 2 + r() * (W - 4), sy = 4 + r() * (H - 9);
      const L = 0.5 + 0.34 * ((W / 2 - sx) / (W / 2)) + 0.5 * ((H * 0.5 - sy) / H) + (r() - 0.5) * 0.16;
      seeds.push({ x: sx, y: sy, L });
    }
    const veinPair = new Set();
    for (let k = 0; k < 3; k++) {
      const a = Math.floor(r() * seeds.length);
      let b = -1, bd = 1e9;
      for (let j = 0; j < seeds.length; j++) {
        if (j === a) continue;
        const d = Math.hypot(seeds[a].x - seeds[j].x, seeds[a].y - seeds[j].y);
        if (d < bd) { bd = d; b = j; }
      }
      veinPair.add(Math.min(a, b) * 100 + Math.max(a, b));
    }
    const grid = [];
    for (let y = 0; y < H; y++) {
      const row = [];
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5 - W / 2) / (W / 2);
        if (Math.abs(u) > 0.98 || y < top(u) || y > bot(u)) { row.push(null); continue; }
        let d1 = 1e9, d2 = 1e9, i1 = 0, i2 = 0;
        for (let i = 0; i < seeds.length; i++) {
          const d = Math.hypot(x - seeds[i].x, (y - seeds[i].y) * 1.15);
          if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; }
          else if (d < d2) { d2 = d; i2 = i; }
        }
        let L = seeds[i1].L;
        if (y < top(u) + 6) L += 0.14;
        L -= Math.max(0, (y - (bot(u) - 6)) / 6) * 0.2;
        L += (hash(x, y, variant) - 0.5) * 0.12;
        let tone = Math.max(0, Math.min(6, Math.round(L * 6)));
        const edge = d2 - d1 < 0.95;
        if (edge) {
          const key = Math.min(i1, i2) * 100 + Math.max(i1, i2);
          if (veinPair.has(key)) { row.push({ vein: hash(x, y, 5) }); continue; }
          tone = Math.max(0, tone - 2);
        }
        row.push(ROCK_TONES[tone]);
      }
      grid.push(row);
    }
    // contorno escuro e luz de rebordo
    const out = grid.map(row => row.slice());
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!grid[y][x]) continue;
        const up = y > 0 ? grid[y - 1][x] : null;
        const dn = y < H - 1 ? grid[y + 1][x] : null;
        const lf = x > 0 ? grid[y][x - 1] : null;
        const rt = x < W - 1 ? grid[y][x + 1] : null;
        if (!dn || !lf || !rt) out[y][x] = ROCK_TONES[0];
        else if (!up) out[y][x] = ROCK_TONES[0];
        else if (!(y > 1 ? grid[y - 2][x] : null) && typeof grid[y][x] === 'string') out[y][x] = hash(x, y, 9) < 0.7 ? ROCK_TONES[6] : ROCK_TONES[5];
      }
    }
    return out;
  }

  function rockFrames(variant) {
    if (rockCache[variant]) return rockCache[variant];
    const grid = rockGrid(variant);
    const frames = [];
    for (let f = 0; f < 3; f++) {
      const c = mk(ROCK_W, ROCK_H), g = c.getContext('2d');
      for (let y = 0; y < ROCK_H; y++) {
        for (let x = 0; x < ROCK_W; x++) {
          const v = grid[y][x];
          if (!v) continue;
          g.fillStyle = typeof v === 'string' ? v : EMBER[Math.floor(v.vein * 4 + f) % 4];
          g.fillRect(x, y, 1, 1);
        }
      }
      frames.push(c);
    }
    rockCache[variant] = frames;
    return frames;
  }

  /** Desenha uma pedra: (cx, cy) = centro da base 2×2 tiles no mundo. */
  function drawRock(ctx, cx, cy, ts, variant, now) {
    const frames = rockFrames(variant % 4);
    const f = Math.floor(now * 3.2 + variant) % 3;
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#0b0605';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ts - 3, ts * 1.05, ts * 0.46, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    const x = cx - ROCK_W * PX / 2;
    const y = (cy + ts - 2) - ROCK_BASE * PX;
    blit(ctx, frames[f], x, y, 1);
    // brilho quente dos veios
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.07 + 0.03 * Math.sin(now * 5 + variant);
    ctx.fillStyle = '#ff6a18';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 4, ts * 0.8, ts * 0.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------- poça de lava ---------- */
  const LAVA = ['#6e1405', '#a8200a', '#d63a0d', '#fb6618', '#ff9a2a', '#ffd05a', '#fff0a8'];
  const CRUST = ['#120a09', '#211412', '#33201a', '#4a2c20'];

  function makePool(radiusPx, seed) {
    const rc = Math.max(8, Math.round(radiusPx / PX));
    const W = rc * 2 + 6, H = rc * 2 + 6;
    const cx = W / 2, cy = H / 2;
    const s1 = seed * 1.7, s2 = seed * 2.9 + 1, s3 = seed * 4.3 + 2;
    const edge = a => 1 + 0.075 * Math.sin(2 * a + s1) + 0.06 * Math.sin(3 * a + s2) + 0.04 * Math.sin(5 * a + s3);
    const r = rng(seed * 131 + 7);
    const ns = Math.max(7, Math.round(rc * 0.85));
    const seeds = [];
    for (let k = 0; k < ns; k++) {
      const a = r() * TAU, d = Math.sqrt(r()) * rc * 0.95;
      seeds.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, ph: r() * TAU, thr: 0.25 + r() * 0.5 });
    }
    // mapa fixo de placas/fissuras; só o brilho muda por frame
    const info = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const nx = (x + 0.5 - cx) / rc, ny = (y + 0.5 - cy) / rc;
        const d = Math.hypot(nx, ny);
        const e = edge(Math.atan2(ny, nx));
        if (d > e) continue;
        let d1 = 1e9, d2 = 1e9, k1 = 0;
        for (let k = 0; k < ns; k++) {
          const dd = Math.hypot(x + 0.5 - seeds[k].x, y + 0.5 - seeds[k].y);
          if (dd < d1) { d2 = d1; d1 = dd; k1 = k; } else if (dd < d2) d2 = dd;
        }
        info.push({ x, y, d, e, seam: d2 - d1, k: k1 });
      }
    }
    const frames = [];
    for (let f = 0; f < 4; f++) {
      const c = mk(W, H), g = c.getContext('2d');
      const ph = f * TAU / 4;
      for (const q of info) {
        const { x, y, d, e, seam, k } = q;
        let col;
        const rim = e - d;
        if (rim < 0.07) {
          col = '#120a09';
        } else if (rim < 0.2) {
          const h = hash(x, y, seed);
          col = h < 0.16 ? '#9a3412' : h < 0.4 ? '#4a2418' : '#2a1510';
          if (Math.sin(ph + x * 0.9 + y * 0.6 + seed) > 0.8) col = '#c8400f';
        } else {
          const sh = seeds[k].thr + 0.5 * Math.sin(ph + seeds[k].ph);
          const n = (Math.sin(x * 0.7 + ph + seed) + Math.sin(y * 0.8 - ph) + Math.sin((x + y) * 0.45 + ph * 2)) / 6 + 0.5;
          if (seam < 1.25) {
            const hh = n + (1.25 - seam) * 0.3;
            col = hh > 0.72 ? '#ffd860' : hh > 0.5 ? '#ffa02c' : '#ff6a18';
          } else if (sh > 0.62) {
            const heat = n * 0.7 + (1 - d / e) * 0.4;
            col = LAVA[Math.max(1, Math.min(5, Math.floor(heat * 6)))];
          } else {
            const edgeGlow = seam < 2.6;
            const h = hash(x, y, seed + 5);
            col = edgeGlow ? (h < 0.5 ? '#8a2a10' : '#a43512') : (h < 0.12 ? '#52281a' : h < 0.3 ? '#2d1711' : '#3b1d14');
          }
        }
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
      frames.push(c);
    }
    return { frames, w: W, h: H, rc, seed };
  }

  function drawGlow(ctx, x, y, r, a, color) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, color || 'rgba(255,110,30,1)');
    g.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  function drawPool(ctx, pool, x, y, scale, now) {
    if (scale <= 0.02) return;
    const f = Math.floor(now * 4.5 + pool.seed) & 3;
    drawGlow(ctx, x, y, pool.rc * PX * 2.1 * scale, 0.2 + 0.05 * Math.sin(now * 6 + pool.seed), null);
    const c = pool.frames[f];
    const s = scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round((x - c.width * PX * s / 2) / PX) * PX, Math.round((y - c.height * PX * s / 2) / PX) * PX,
      Math.round(c.width * PX * s / PX) * PX, Math.round(c.height * PX * s / PX) * PX);
  }

  /* ---------- chamas ---------- */
  const FLAME_SIZES = [[9, 14], [13, 24], [17, 34]];
  const flameCache = {};
  function flameFrames(size) {
    if (flameCache[size]) return flameCache[size];
    const [W, H] = FLAME_SIZES[size];
    const frames = [];
    for (let f = 0; f < 6; f++) {
      const c = mk(W, H), g = c.getContext('2d');
      const ph = f * TAU / 6;
      for (let y = 0; y < H; y++) {
        const v = (H - 1 - y) / (H - 1);
        const hw = (W / 2 - 0.4) * Math.pow(1 - v, 0.72) * (0.88 + 0.22 * Math.sin(v * 7 + ph));
        const sway = Math.sin(v * 4.2 + ph) * v * W * 0.2;
        for (let x = 0; x < W; x++) {
          const ad = Math.abs(x + 0.5 - W / 2 - sway);
          if (ad > hw) continue;
          const n = hash(x, y + f * 5, size + 3);
          if (v > 0.5 && n < (v - 0.42) * 0.95) continue;
          const heat = 1 - (ad / Math.max(0.6, hw)) * 0.95 - v * 0.62 + (n - 0.5) * 0.2;
          let col;
          if (heat > 0.6) col = '#fff4c0';
          else if (heat > 0.4) col = '#ffd24e';
          else if (heat > 0.2) col = '#ff962a';
          else if (heat > 0.02) col = '#e8480f';
          else if (heat > -0.12) col = '#9a1d08';
          else continue;
          g.fillStyle = col;
          g.fillRect(x, y, 1, 1);
        }
      }
      frames.push(c);
    }
    flameCache[size] = frames;
    return frames;
  }

  /** (x, y) = base da chama. k = tempo (s) para animar. */
  function drawFlame(ctx, x, y, size, k, alpha, scale, seed) {
    if (alpha <= 0.02) return;
    const fr = flameFrames(size);
    const c = fr[Math.floor(k * 11 + (seed || 0)) % 6];
    const s = scale || 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    blit(ctx, c, x - c.width * PX * s / 2, y - c.height * PX * s, s);
    ctx.restore();
  }

  /* ---------- rachadura incandescente ---------- */
  function lerp(a, b, t) { return a + (b - a) * t; }
  const NB8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const ckey = (x, y) => (x + 600) * 1300 + (y + 600);

  /** Calcula uma vez as células da rachadura (miolo, borda de crosta, sombra), ordenadas pelo avanço p. */
  function buildCrack(pts, seed) {
    let total = 0;
    const lens = [];
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) || 1;
      lens.push(l);
      total += l;
    }
    const core = new Map();
    const step = PX * 0.5;
    const n = Math.ceil(total / step);
    let seg = 0, segStart = 0;
    for (let s = 0; s <= n; s++) {
      const d = Math.min(total, s * step);
      while (seg < lens.length - 1 && d > segStart + lens[seg]) { segStart += lens[seg]; seg++; }
      const u = Math.min(1, (d - segStart) / lens[seg]);
      const dx = pts[seg + 1][0] - pts[seg][0], dy = pts[seg + 1][1] - pts[seg][1];
      const dl = Math.hypot(dx, dy) || 1;
      const off = Math.sin(d * 0.09 + seed) * PX * 1.3 + Math.sin(d * 0.23 + seed * 2) * PX * 0.6;
      const x = lerp(pts[seg][0], pts[seg + 1][0], u) - dy / dl * off;
      const y = lerp(pts[seg][1], pts[seg + 1][1], u) + dx / dl * off;
      const p = d / total;
      const wr = lerp(1.75, 0.6, Math.min(1, p * 1.25));
      const cx = Math.round(x / PX), cy = Math.round(y / PX);
      for (let oy = -2; oy <= 2; oy++) {
        for (let ox = -2; ox <= 2; ox++) {
          if (Math.hypot(ox, oy) > wr) continue;
          const k = ckey(cx + ox, cy + oy), old = core.get(k);
          if (!old || old.p > p) core.set(k, { x: cx + ox, y: cy + oy, p });
        }
      }
    }
    const edge = new Map(), shadow = new Map();
    for (const c of core.values()) {
      for (const [ax, ay] of NB8) {
        const k = ckey(c.x + ax, c.y + ay);
        if (!core.has(k) && !edge.has(k)) edge.set(k, { x: c.x + ax, y: c.y + ay, p: c.p });
      }
    }
    for (const c of edge.values()) {
      for (const [ax, ay] of NB8) {
        const k = ckey(c.x + ax, c.y + ay);
        if (!core.has(k) && !edge.has(k) && !shadow.has(k)) shadow.set(k, { x: c.x + ax, y: c.y + ay, p: c.p });
      }
    }
    const cells = [];
    for (const c of shadow.values()) cells.push({ x: c.x, y: c.y, p: c.p, k: 2 });
    for (const c of edge.values()) cells.push({ x: c.x, y: c.y, p: c.p, k: 1 });
    for (const c of core.values()) cells.push({ x: c.x, y: c.y, p: c.p, k: 0 });
    cells.sort((a, b) => a.p - b.p || b.k - a.k);
    return { cells, total };
  }

  /** crack = buildCrack(). grow 0..1 = quanto já abriu. hot 0..1 = incandescência. */
  function drawCrack(ctx, crack, ox, oy, grow, hot, alpha) {
    const cells = crack.cells;
    ctx.save();
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (c.p > grow) break;
      const X = ox + c.x * PX, Y = oy + c.y * PX;
      if (c.k === 2) {
        ctx.globalAlpha = alpha * 0.5;
        ctx.fillStyle = '#120807';
      } else if (c.k === 1) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = hash(c.x, c.y, 3) < 0.35 ? '#2a0f09' : '#3d150b';
      } else {
        ctx.globalAlpha = alpha;
        const fresh = Math.max(0, 1 - (grow - c.p) * crack.total / 60);
        const heat = Math.min(1, hot * 0.7 + fresh * 0.9 + hash(c.x, c.y, 2) * 0.25);
        ctx.fillStyle = heat > 0.86 ? '#ffe88a' : heat > 0.62 ? '#ffb02e' : heat > 0.4 ? '#ff6a18' : heat > 0.2 ? '#d63a0d' : '#8a2209';
      }
      ctx.fillRect(X, Y, PX, PX);
    }
    ctx.restore();
  }

  return { drawRock, makePool, drawPool, drawFlame, buildCrack, drawCrack, drawGlow, hash, ROCK_W, ROCK_H };
})();
