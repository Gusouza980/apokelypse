/* ============ suicune-fx.js — pixel art procedural do Suicune na fenda ============
 * Praça lunar de pedra com trilha e brasão gravados, película de água que se espalha
 * célula a célula (com mancha corrompida que é purificada), colunas rúnicas, névoa em
 * sprites de pixel, vento, pontos de luz, respingos e gotas suspensas, fitas de
 * aurora na crina, reflexo na água. Tudo em células de G.Sprites.PX píxeis.
 * As peças pesadas (piso, colunas, nuvens) são desenhadas uma vez; o resto sai de
 * funções do tempo, para o debugSeek do rift-boss.js poder pular para qualquer instante.
 */
G.SuicuneFX = (() => {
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
  const SIN = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) SIN[i] = Math.sin(i / 1024 * TAU);
  const sinT = v => SIN[((v * 162.9746617) | 0) & 1023];
  const pack = (r, g, b, a) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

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
    g.addColorStop(0, inner || 'rgba(190,240,255,0.9)');
    g.addColorStop(0.45, outer || 'rgba(70,150,230,0.26)');
    g.addColorStop(1, 'rgba(40,100,200,0)');
    ctx.fillStyle = g;
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- paleta ---------------- */
  const ST = ['#0a1322', '#15233b', '#213655', '#33507a', '#4a6f98', '#6a93b8', '#9cc0d8', '#d4ecf6'];
  const ST_RGB = ST.map(hexRGB);

  /* ================= plano: trilha, luzes, mancha, caminhada, partículas ================= */
  function makePlan(ts, M) {
    const P0 = [0.7 * ts, -10.1 * ts], P1 = [-6.5 * ts, -7.6 * ts], P2 = [6.8 * ts, -3.6 * ts], P3 = [0, 0];
    const bez = u => {
      const v = 1 - u;
      return [v * v * v * P0[0] + 3 * v * v * u * P1[0] + 3 * v * u * u * P2[0] + u * u * u * P3[0],
        v * v * v * P0[1] + 3 * v * v * u * P1[1] + 3 * v * u * u * P2[1] + u * u * u * P3[1]];
    };
    const N = 320, pts = [], cum = [0];
    for (let i = 0; i <= N; i++) pts.push(bez(i / N));
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[N];
    const at = s => {
      s = clamp(s, 0, L);
      let lo = 0, hi = N;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid; else hi = mid; }
      const a = pts[lo], b = pts[hi], k = (s - cum[lo]) / Math.max(0.001, cum[hi] - cum[lo]);
      return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    };
    const sx = [], sy = [];
    for (let i = 0; i < 80; i++) { const p = pts[Math.round(i / 79 * N)]; sx.push(p[0]); sy.push(p[1]); }
    const pathNear = (x, y) => {
      let best = 1e12, bi = 0;
      for (let i = 0; i < 80; i++) {
        const d = (x - sx[i]) * (x - sx[i]) + (y - sy[i]) * (y - sy[i]);
        if (d < best) { best = d; bi = i; }
      }
      return { d: Math.sqrt(best), u: bi / 79 };
    };
    // pontos de luz
    const NL = 22, lights = [];
    for (let i = 0; i < NL; i++) {
      const s = L * (0.025 + 0.935 * i / (NL - 1)), p = at(s);
      lights.push({ x: p.x, y: p.y, s, i, t0: M.LIGHTS + i * M.LIGHT_STEP });
    }
    // mancha
    const stS = L * 0.5, sp = at(stS);
    const stain = { x: sp.x - ts * 0.35, y: sp.y + ts * 0.18, R: ts * 1.95, s: stS };
    // caminhada: do início da trilha até 90 %, com ease suave; depois salto ao centro
    const walkS = L * 0.9;
    const ease = u => lerp(u, (1 - Math.cos(Math.PI * u)) / 2, 0.5);
    const sAt = t => walkS * ease(clamp((t - M.WALK) / (M.HOP - M.WALK), 0, 1));
    const hopFrom = at(walkS);
    const walk = t => {
      if (t < M.WALK) { const p = at(0); return { x: p.x, y: p.y, ang: p.ang, lift: 0, spd: 0, mode: 0, u: 0 }; }
      if (t < M.HOP) {
        const s = sAt(t), p = at(s), s2 = sAt(t + 0.05);
        return { x: p.x, y: p.y, ang: p.ang, lift: 0, spd: (s2 - s) / 0.05, mode: 1, u: s / L };
      }
      if (t < M.LAND) {
        const u = (t - M.HOP) / (M.LAND - M.HOP), e = smooth(u);
        return {
          x: lerp(hopFrom.x, 0, e), y: lerp(hopFrom.y, 0, e), ang: Math.atan2(-hopFrom.y, -hopFrom.x),
          lift: 30 * 4 * u * (1 - u), spd: 40, mode: 2, u: 1
        };
      }
      return { x: 0, y: 0, ang: Math.PI / 2, lift: 0, spd: 0, mode: 3, u: 1 };
    };
    // passos e instante da purificação
    const steps = [];
    let tPurge = M.WALK + 3, dist = 0, k = 0, prevS = 0;
    const stride = ts * 0.64;
    for (let t = M.WALK; t <= M.HOP; t += 0.02) {
      const s = sAt(t);
      dist += s - prevS; prevS = s;
      if (s >= stS - ts * 1.9 && tPurge < M.WALK + 0.01) tPurge = t;
      if (dist >= stride * (k + 1)) {
        k++;
        const p = at(s);
        steps.push({ t0: t, x: p.x, y: p.y, side: k % 2 ? 1 : -1, big: 0.55 + 0.45 * hash(k, 3, 9) });
      }
    }
    if (tPurge < M.WALK + 0.01) { for (let t = M.WALK; t <= M.HOP; t += 0.02) { if (sAt(t) >= stS - ts * 1.9) { tPurge = t; break; } } }
    // névoa rasteira: sprites em órbita
    const r = rng(77);
    const mist = [];
    for (let i = 0; i < 58; i++) {
      const band = r();
      const rho = ts * (band < 0.55 ? 7.4 + r() * 3.2 : band < 0.85 ? 5.0 + r() * 2.4 : 3.7 + r() * 1.4);
      mist.push({ a: r() * TAU, rho, w: (r() < 0.5 ? -1 : 1) * (0.012 + r() * 0.03), sz: 0.9 + r() * 0.9, spr: i % 6, ph: r() * TAU, z: r() * 8 });
    }
    // fitas de vento
    const rib = [];
    for (let i = 0; i < 28; i++) rib.push({
      y0: (r() - 0.5) * ts * 21, x0: r() * ts * 30, sp: 0.6 + r() * 0.9, len: 26 + Math.floor(r() * 34), amp: 3 + r() * 7,
      k: 0.28 + r() * 0.16, ph: r() * TAU, tone: r()
    });
    // curva do vento: deslocamento acumulado
    const wind = [0], wstep = 0.05;
    for (let i = 0; i < Math.ceil((M.END + 1) / wstep); i++) wind.push(wind[i] + windI(M, i * wstep) * 380 * wstep);
    // gotas suspensas e jatos da coroa
    const drops = [];
    for (let i = 0; i < 40; i++) {
      drops.push({
        a: r() * TAU, rad: ts * (0.9 + r() * 1.7), H: 26 + r() * 52, tr: 0.5 + r() * 0.3, th: 0.5 + r() * 1.1, tf: 0.5 + r() * 0.3,
        ph: r() * TAU, big: r() < 0.45, t0: M.LAND + 0.02 + r() * 0.1, drift: (r() - 0.5) * 6
      });
    }
    const jets = [];
    for (let i = 0; i < 28; i++) jets.push({ a: i / 28 * TAU + (r() - 0.5) * 0.2, reach: ts * (1.1 + r() * 1.7), h: 26 + r() * 40, dl: r() * 0.08 });
    // vapor da evaporação
    const steam = [];
    for (let i = 0; i < 300; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * ts * 10.2;
      steam.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, t0: M.CALL + 0.2 + Math.max(0, d - ts * 3.25) / (ts * 5.2) + 0.2 + r() * 0.6,
        v: 14 + r() * 18, life: 1.3 + r() * 1.3, big: r() < 0.2, dx: (r() - 0.5) * 14, ph: r() * TAU });
    }
    // brilhos de purificação subindo da mancha
    const motes = [];
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * ts * 2.3;
      motes.push({ x: stain.x + Math.cos(a) * d, y: stain.y + Math.sin(a) * d * 0.8, dt: r() * 1.1, v: 16 + r() * 26, life: 1.4 + r() * 1.4, ph: r() * TAU });
    }
    const puffs = makePuffs();
    return { ts, M, pts, cum, L, at, sx, sy, pathNear, lights, stain, walk, steps, tPurge, mist, rib, wind, wstep, drops, jets, steam, motes, puffs };
  }

  function windI(M, t) {
    const sm = smooth;
    let I = 0;
    if (t < M.WIND) I = 0;
    else if (t < M.LIGHTS) I = sm((t - M.WIND) / 1.6) * 0.8;
    else if (t < M.SIL) I = lerp(0.8, 0.28, sm((t - M.LIGHTS) / 2.4));
    else if (t < M.LAND) I = 0.28 + 0.1 * Math.sin(t * 0.7);
    else if (t < M.RING) I = 0.2;
    else if (t < M.CALL) I = lerp(0.2, 1, sm((t - M.RING) / (M.CALL - M.RING)));
    else if (t < M.CALL + 2.4) I = 1;
    else I = Math.max(0.05, 1 - (t - M.CALL - 2.4) / 1.8);
    return I;
  }
  function windD(plan, t) {
    const k = t / plan.wstep, i = Math.min(plan.wind.length - 2, Math.max(0, Math.floor(k)));
    return lerp(plan.wind[i], plan.wind[i + 1], k - i);
  }

  /* ================= piso: praça de pedra lunar ================= */
  function makeFloor(ts, plan) {
    const half = Math.ceil(ts * 10.8), S = half * 2, GW = S / PX;
    const edges = [0, 1.8, 3.4, 5.2, 7.0, 8.15, 9.3, 10.55].map(v => v * ts);
    const counts = [0, 12, 18, 24, 32, 0, 44];
    const tone = new Float32Array(GW * GW), carve = new Uint8Array(GW * GW), inside = new Uint8Array(GW * GW);
    const crest = [], runes = [], sockets = plan.lights.map(() => []), band = [];
    const ci = (X, Y) => Y * GW + X;
    const LX = -0.55, LY = -0.83;
    const seg5 = TAU / 24, seg6 = TAU / 22;
    const r = rng(931);
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const x = (X + 0.5) * PX - half, y = (Y + 0.5) * PX - half;
        const R = Math.hypot(x, y);
        if (R > edges[7]) continue;
        inside[ci(X, Y)] = 1;
        let th = Math.atan2(y, x);
        if (th < 0) th += TAU;
        let k = 0;
        while (k < 6 && R >= edges[k + 1]) k++;
        const e0 = edges[k], e1 = edges[k + 1];
        const hv = hash(X, Y, 17);
        let L = 3.3, cv = 0;
        const rx = x / (R || 1), ry = y / (R || 1);
        if (k === 0) {
          // medalhão central
          L = 3.9 + (1 - R / e1) * 0.7 + (hv - 0.5) * 0.5;
          for (const gr of [0.3, 0.74, 1.26, 1.66]) if (Math.abs(R - gr * ts) < PX * 0.75) cv = 1;
          for (let q = 0; q < 3; q++) {
            const arm = q * TAU / 3 + (R / ts) * 1.55 + 0.35 * Math.sin(R / ts * 5);
            let dth = th - arm;
            dth -= Math.round(dth / TAU) * TAU;
            if (R > 0.34 * ts && R < 1.56 * ts && Math.abs(dth) * R < PX * (1.2 + 1.1 * (1 - R / (1.56 * ts)))) { cv = 2; crest.push([X, Y, q]); }
          }
          if (R < 0.26 * ts) { cv = R < 0.16 * ts ? 2 : 1; if (cv === 2) crest.push([X, Y, 3]); }
        } else {
          const n = counts[k];
          if (n) {
            const seg = TAU / n, off = k * 0.37;
            let q = (th + off) / seg;
            const ia = Math.floor(q), f = q - ia;
            const segLen = seg * R;
            const dLo = f * segLen, dHi = (1 - f) * segLen, dIn = R - e0, dOut = e1 - R;
            const pv = hash(ia, k, 5);
            L = 3.2 + (pv - 0.5) * 1.5 + (hash(X, Y, 3) - 0.5) * 0.55 + (1 - R / edges[7]) * 0.2;
            if (hv > 0.955) L += 1.7; else if (hv < 0.05) L -= 1.2;
            if (dIn < PX * 0.9 || dOut < PX * 0.9 || dLo < PX * 0.9 || dHi < PX * 0.9) cv = 3;
            else {
              const bev = (d, nx, ny) => { if (d < PX * 2.1) L += (nx * LX + ny * LY > 0) ? 1.25 : -0.85; };
              bev(dIn, -rx, -ry); bev(dOut, rx, ry);
              bev(dLo, ry, -rx); bev(dHi, -ry, rx);
            }
          } else if (k === 5) {
            // faixa de runas: glifos de onda e losangos
            L = 2.6 + (hv - 0.5) * 0.5;
            const mid = (e0 + e1) / 2, hwid = (e1 - e0) / 2;
            const ia = Math.round(th / seg5), du = (th - ia * seg5) * mid, dv = R - mid;
            if (Math.abs(Math.abs(dv) - (hwid - PX * 1.2)) < PX * 0.55) cv = 3;
            for (let j = -1; j <= 1; j++) {
              const v0 = j * 9 + 3.2 * Math.sin(du * 0.45 + j);
              if (Math.abs(du) < 17 && Math.abs(dv - v0) < PX * 0.6) { cv = 2; band.push([X, Y, th]); }
            }
            const dd = th - (ia + 0.5) * seg5, pu = dd * mid;
            if (Math.abs(Math.abs(pu) + Math.abs(dv)) < 7 && Math.abs(pu) + Math.abs(dv) > 2.6) { cv = 1; }
            if (Math.abs(pu) + Math.abs(dv) <= 2.6) { cv = 2; band.push([X, Y, th]); }
          } else {
            // aro externo: lua crescente a cada 16,4°
            L = 3.0 + (hash(X, Y, 3) - 0.5) * 0.6 + (hv > 0.95 ? 1.5 : 0);
            const mid = (e0 + e1) / 2;
            const ia = Math.round(th / seg6), du = (th - ia * seg6) * mid, dv = R - mid;
            const d1 = Math.hypot(du, dv), d2 = Math.hypot(du, dv + 5.5);
            if (d1 < 12 && d2 > 10) { cv = 2; runes.push([X, Y, th]); }
          }
        }
        // canal da trilha
        if (k >= 1 && R < e1 && k < 6 && R > 1.5 * ts) {
          const pn = plan.pathNear(x, y);
          if (pn.d < ts * 0.48) {
            if (cv === 0 || cv === 3) { cv = 0; L = Math.max(L, 3.3) + 0.9; }
            const s = pn.u * plan.L;
            if ((s % (ts * 0.9)) < PX) cv = 3;
          } else if (pn.d < ts * 0.48 + PX * 1.2 && cv === 0) { cv = 1; }
        }
        tone[ci(X, Y)] = L; carve[ci(X, Y)] = cv;
      }
    }
    // soquetes das luzes
    plan.lights.forEach((l, i) => {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.hypot(dx, dy);
        const X = Math.round((l.x + half) / PX) + dx, Y = Math.round((l.y + half) / PX) + dy;
        if (X < 0 || Y < 0 || X >= GW || Y >= GW || !inside[ci(X, Y)]) continue;
        if (d <= 2.6) { carve[ci(X, Y)] = d <= 1.5 ? 2 : 1; if (d <= 1.5) sockets[i].push([X, Y]); }
        else if (d <= 3.6 && carve[ci(X, Y)] === 0) tone[ci(X, Y)] += 0.9;
      }
    });
    // rachaduras
    for (let i = 0; i < 30; i++) {
      let a = r() * TAU, d = ts * (2.2 + r() * 8);
      let x = Math.cos(a) * d, y = Math.sin(a) * d, dir = r() * TAU;
      const len = 6 + Math.floor(r() * 10);
      for (let q = 0; q < len; q++) {
        const X = Math.round((x + half) / PX), Y = Math.round((y + half) / PX);
        if (X > 0 && Y > 0 && X < GW && Y < GW && inside[ci(X, Y)] && carve[ci(X, Y)] === 0) carve[ci(X, Y)] = 4;
        dir += (r() - 0.5) * 1.1;
        x += Math.cos(dir) * PX; y += Math.sin(dir) * PX;
      }
    }
    // pintura final
    const c = mk(S, S), g = c.getContext('2d');
    const col = l => ST[clamp(Math.round(l), 0, 7)];
    for (let Y = 0; Y < GW; Y++) {
      for (let X = 0; X < GW; X++) {
        const i = ci(X, Y);
        if (!inside[i]) continue;
        const cv = carve[i];
        let color;
        if (cv === 3) color = hash(X, Y, 8) < 0.5 ? ST[0] : ST[1];
        else if (cv === 4) color = ST[0];
        else if (cv === 1 || cv === 2) color = cv === 2 ? '#060d1a' : ST[0];
        else {
          let L = tone[i];
          const nw = (X > 0 && (carve[i - 1] === 1 || carve[i - 1] === 2)) || (Y > 0 && (carve[i - GW] === 1 || carve[i - GW] === 2));
          const se = (X < GW - 1 && (carve[i + 1] === 1 || carve[i + 1] === 2)) || (Y < GW - 1 && (carve[i + GW] === 1 || carve[i + GW] === 2));
          if (nw) L += 1.7; else if (se) L -= 0.9;
          color = col(L);
        }
        g.fillStyle = color;
        g.fillRect(X * PX, Y * PX, PX, PX);
      }
    }
    // marcas de maré e lascas
    for (let i = 0; i < 560; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * ts * 10.4;
      const X = Math.round((Math.cos(a) * d + half) / PX), Y = Math.round((Math.sin(a) * d + half) / PX);
      if (X < 0 || Y < 0 || X >= GW || Y >= GW || !inside[ci(X, Y)] || carve[ci(X, Y)]) continue;
      g.globalAlpha = 0.2 + r() * 0.16;
      g.fillStyle = r() < 0.5 ? '#07101e' : '#7fa8c8';
      g.fillRect(X * PX, Y * PX, PX, PX);
    }
    g.globalAlpha = 1;
    // entulho no aro: pedaços caídos
    const rub = [];
    for (let i = 0; i < 9; i++) {
      const a = (i + r() * 0.6) / 9 * TAU, d = ts * (9.9 + r() * 0.35);
      rub.push([Math.cos(a) * d, Math.sin(a) * d, 2 + Math.floor(r() * 3)]);
    }
    for (const [x, y, n] of rub) {
      const X = Math.round((x + half) / PX), Y = Math.round((y + half) / PX);
      for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n + 1; dx++) {
        if (X + dx >= GW || Y + dy >= GW) continue;
        g.fillStyle = dy === 0 ? ST[5] : dx === n ? ST[2] : ST[3];
        g.fillRect((X + dx) * PX, (Y + dy) * PX, PX, PX);
      }
      g.fillStyle = ST[0];
      g.fillRect((X) * PX, (Y + n) * PX, (n + 1) * PX, PX);
    }
    return { canvas: c, half, crest, runes, band, sockets };
  }

  function drawFloorBase(ctx, F, ax, ay) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.canvas, Math.round(ax - F.half), Math.round(ay - F.half));
  }

  /** Brilho dinâmico: brasão (crestB), glifos da faixa (bandB(th)), aro (runeB(th)), soquetes (sockB(i)). */
  function drawFloorGlow(ctx, F, ax, ay, st) {
    const ox = ax - F.half, oy = ay - F.half;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const paint = (list, b, bright) => {
      if (!(b > 0.04)) return;
      ctx.globalAlpha = Math.min(1, b);
      ctx.fillStyle = b > 0.7 ? '#e8fcff' : bright ? '#7ae8ff' : '#4cc0f0';
      for (let i = 0; i < list.length; i++) ctx.fillRect(ox + list[i][0] * PX, oy + list[i][1] * PX, PX, PX);
    };
    paint(F.crest, st.crestB, true);
    if (st.bandB) {
      for (let i = 0; i < F.band.length; i++) {
        const b = st.bandB(F.band[i][2]);
        if (b < 0.04) continue;
        ctx.globalAlpha = Math.min(1, b);
        ctx.fillStyle = b > 0.7 ? '#e8fcff' : '#4cc0f0';
        ctx.fillRect(ox + F.band[i][0] * PX, oy + F.band[i][1] * PX, PX, PX);
      }
    }
    if (st.runeB) {
      for (let i = 0; i < F.runes.length; i++) {
        const b = st.runeB(F.runes[i][2]);
        if (b < 0.04) continue;
        ctx.globalAlpha = Math.min(1, b);
        ctx.fillStyle = b > 0.7 ? '#e8fcff' : '#4cc0f0';
        ctx.fillRect(ox + F.runes[i][0] * PX, oy + F.runes[i][1] * PX, PX, PX);
      }
    }
    if (st.sockB) {
      F.sockets.forEach((l, i) => {
        const b = st.sockB(i);
        if (b < 0.04) return;
        ctx.globalAlpha = Math.min(1, b);
        ctx.fillStyle = b > 0.7 ? '#ffffff' : '#7ae8ff';
        for (let q = 0; q < l.length; q++) ctx.fillRect(ox + l[q][0] * PX, oy + l[q][1] * PX, PX, PX);
      });
    }
    ctx.restore();
  }

  /** Lagoa de luz da lua sobre a arena (aditiva). */
  function drawMoonPool(ctx, ax, ay, ts, a) {
    if (a < 0.01) return;
    glow(ctx, ax - ts * 0.7, ay - ts * 1.6, ts * 9.2, ts * 8, a, 'rgba(170,215,255,0.55)', 'rgba(90,150,230,0.18)');
  }

  /* ================= película de água, mancha e ondas ================= */
  function makeWater(ts, plan, M) {
    const half = Math.ceil(ts * 10.6 / PX), S = half * 2;
    const rr = rng(404);
    const st = plan.stain;
    const lobes = [];
    for (let i = 0; i < 7; i++) lobes.push({ a: rr() * TAU, L: ts * (0.5 + rr() * 0.8) });
    const sats = [];
    for (let i = 0; i < 6; i++) { const a = rr() * TAU, d = ts * (2.3 + rr() * 1.1); sats.push([st.x + Math.cos(a) * d, st.y + Math.sin(a) * d, ts * (0.22 + rr() * 0.3)]); }
    const X = [], Y = [], wetT = [], dryT = [], R = [], dS = [], sv = [], h = [], px = [], py = [], A = [], B = [], mn = [];
    const vW = ts * 5.2;
    for (let cy = -half; cy < half; cy++) {
      for (let cx = -half; cx < half; cx++) {
        const x = (cx + 0.5) * PX, y = (cy + 0.5) * PX, rad = Math.hypot(x, y);
        if (rad > ts * 10.5) continue;
        const hv = hash(cx, cy, 61);
        const pn = plan.pathNear(x, y);
        const nz = vnoise(x / (ts * 0.95), y / (ts * 0.95), 7);
        const wt = M.FILM + pn.u * M.FILM_PATH + (pn.d / ts) * M.FILM_SPREAD + (nz - 0.5) * 1.3 + (hv - 0.5) * 0.12;
        const dt = M.CALL + 0.2 + Math.max(0, rad - ts * 3.25) / vW + 0.5 + (nz - 0.5) * 0.7 + (hv - 0.5) * 0.25;
        const dx = x - st.x, dy = y - st.y, d = Math.hypot(dx, dy);
        let th = Math.atan2(dy, dx);
        if (th < 0) th += TAU;
        let Rth = st.R * (0.72 + 0.38 * vnoise(th * 2.1 + 3, 5, 11));
        for (const lb of lobes) {
          let da = th - lb.a; da -= Math.round(da / TAU) * TAU;
          Rth += lb.L * Math.exp(-(da / 0.16) * (da / 0.16)) * 0.9;
        }
        let v = 1 - d / Rth;
        for (const s of sats) { const q = 1 - Math.hypot(x - s[0], y - s[1]) / s[2]; if (q > v) v = q; }
        X.push(cx + half); Y.push(cy + half);
        wetT.push(wt); dryT.push(dt); R.push(rad); dS.push(d); sv.push(v > 0 ? v : 0); h.push(hv);
        px.push(x); py.push(y);
        A.push(x * 0.105 + Math.sin(y * 0.081) * 1.7);
        B.push(y * 0.093 + Math.sin(x * 0.067) * 1.5);
        mn.push(Math.exp(-Math.pow((x + ts * 1.1) / (ts * 1.9), 2)) * (0.55 + 0.45 * clamp(1 - (y + ts * 8) / (ts * 16), 0, 1)));
      }
    }
    const n = X.length;
    const c = mk(S, S), g = c.getContext('2d');
    const img = g.createImageData(S, S);
    const u32 = new Uint32Array(img.data.buffer);
    const off = new Int32Array(n);
    for (let i = 0; i < n; i++) off[i] = Y[i] * S + X[i];
    const stainIdx = [];
    for (let i = 0; i < n; i++) if (sv[i] > 0) stainIdx.push(i);
    return {
      n, S, half, c, g, img, u32, off, stainIdx,
      wetT: Float32Array.from(wetT), dryT: Float32Array.from(dryT), R: Float32Array.from(R), dS: Float32Array.from(dS),
      sv: Float32Array.from(sv), h: Float32Array.from(h), A: Float32Array.from(A), B: Float32Array.from(B), mn: Float32Array.from(mn),
      px: Float32Array.from(px), py: Float32Array.from(py), vW
    };
  }

  /** Há água sobre o ponto (x,y) agora? (reflexo, brilho dos pilares) */
  function wetAt(plan, x, y, t) {
    const M = plan.M, ts = plan.ts, pn = plan.pathNear(x, y), rad = Math.hypot(x, y);
    const wt = M.FILM + pn.u * M.FILM_PATH + (pn.d / ts) * M.FILM_SPREAD;
    const dt = M.CALL + 0.2 + Math.max(0, rad - ts * 3.25) / (ts * 5.2) + 0.5;
    return t >= wt + 0.2 && t < dt - 0.2;
  }
  function wetFrac(plan, t) {
    const M = plan.M;
    return smooth((t - M.FILM) / (M.LAND - M.FILM)) * (1 - smooth((t - M.CALL - 0.3) / 2.2));
  }

  const FILM_COL = [
    [37, 90, 152, 0.34], [51, 116, 180, 0.3], [74, 154, 208, 0.28], [111, 194, 230, 0.34], [168, 230, 246, 0.42], [230, 251, 255, 0.55]
  ];
  const OOZE = [[42, 32, 64, 0.72], [26, 18, 48, 0.86], [12, 8, 22, 0.94]];
  let L_A = 0, L_R = 0, L_G = 0, L_B = 0;
  function lay(r, g, b, a) {
    if (a <= 0) return;
    const na = a + L_A * (1 - a);
    L_R = (r * a + L_R * L_A * (1 - a)) / na;
    L_G = (g * a + L_G * L_A * (1 - a)) / na;
    L_B = (b * a + L_B * L_A * (1 - a)) / na;
    L_A = na;
  }

  function drawWater(ctx, W, plan, ax, ay, t) {
    const M = plan.M, ts = plan.ts, stain = plan.stain;
    const purgeR = t > plan.tPurge ? (t - plan.tPurge) * ts * 4.8 : 0;
    const purgeEnd = plan.tPurge + ts * 11 / (ts * 4.8);
    const dryEnd = M.CALL + 7.5;
    if (t > dryEnd + 8) return;
    const onlyStain = t < M.FILM - 0.3 && purgeR <= 0;
    const u32 = W.u32;
    u32.fill(0);
    const ringR = ts * 3.25;
    const ringP = smooth((t - M.RING) / 1.4);
    const tw = t - (M.CALL + 0.15);
    const w1 = tw > 0 ? ringR + tw * W.vW : -1;
    const w2 = tw > 0.55 ? ringR + (tw - 0.55) * W.vW * 0.95 : -1;
    const ringOn = t >= M.RING && w1 < ts * 10.6;
    const ringBreathe = 1 + 0.015 * Math.sin(t * 2.4);
    const n = onlyStain ? W.stainIdx.length : W.n;
    const wetOn = t >= M.FILM - 0.3;
    for (let q = 0; q < n; q++) {
      const i = onlyStain ? W.stainIdx[q] : q;
      L_A = 0; L_R = 0; L_G = 0; L_B = 0;
      const R = W.R[i], dS = W.dS[i], hv = W.h[i], wt = W.wetT[i], dt = W.dryT[i];
      const purged = purgeR > dS;
      const wet = wetOn && t >= wt && t < dt;
      // ----- mancha corrompida
      const sv = W.sv[i];
      if (sv > 0 && !purged) {
        const edge = sv + 0.07 * Math.sin(t * 1.6 + dS * 0.04) + (hv - 0.5) * 0.14;
        if (edge > 0.02) {
          const o = OOZE[edge < 0.22 ? 0 : edge < 0.55 ? 1 : 2];
          lay(o[0], o[1], o[2], o[3]);
          const fl = hash((W.off[i] * 7) | 0, Math.floor(t * 2.4), 5);
          if (edge > 0.3 && fl > 0.986) lay(120, 90, 190, 0.95);
          else if (edge > 0.3 && fl < 0.007) lay(60, 170, 150, 0.9);
          else if (edge < 0.3 && hv < 0.3) lay(70, 60, 110, 0.3);
        }
      }
      // ----- película de água
      if (wet) {
        const age = t - wt;
        const dry = dt - t;
        const sf = purged ? 0 : clamp(1 - dS / (5.4 * ts), 0, 1);
        const clear = purged ? 1 : 0;
        const lv = sinT(W.A[i] + t * 1.15) + sinT(W.B[i] - t * 0.93 + 1.7) + W.mn[i] * 1.0 + clear * 0.35 + (hv - 0.5) * 0.12;
        const bi = lv > 1.95 ? 5 : lv > 1.35 ? 4 : lv > 0.55 ? 3 : lv > -0.35 ? 2 : lv > -1.1 ? 1 : 0;
        const fc = FILM_COL[bi];
        let r = fc[0], g = fc[1], b = fc[2], a = fc[3] * (clear ? 0.82 : 1);
        if (sf > 0.02) { r = lerp(r, 30, sf * 0.7); g = lerp(g, 24, sf * 0.7); b = lerp(b, 54, sf * 0.7); a += 0.1 * sf; }
        if (age < 0.5) { const k = 1 - age / 0.5; r = lerp(r, 176, k * 0.8); g = lerp(g, 228, k * 0.8); b = lerp(b, 252, k * 0.8); a = Math.min(0.85, a + k * 0.32); }
        if (dry < 0.6) { const k = 1 - dry / 0.6; r = lerp(r, 242, k * 0.8); g = lerp(g, 252, k * 0.8); b = lerp(b, 255, k * 0.8); a = Math.min(0.9, a + k * 0.25); }
        lay(r, g, b, a);
        const sp = hash((W.off[i] * 3) | 0, Math.floor(t * 6) + ((hv * 9) | 0), 13);
        if (sp > 0.9987 - W.mn[i] * 0.012) lay(255, 255, 255, 0.95);
      } else if (wetOn && t >= dt && t < dt + 3.4) {
        const age = t - dt;
        if (hv < 0.62 * (1 - age / 3.4)) lay(27, 42, 68, 0.2);
      }
      // ----- onda de purificação
      if (purgeR > 0) {
        const dd = purgeR - dS;
        const fade = clamp(1 - purgeR / (ts * 11), 0, 1);
        if (dd > -PX * 2.2 && dd < PX * 2.6) lay(240, 255, 255, (0.55 + 0.4 * fade) * (dd < PX * 0.7 ? 1 : 0.7));
        else if (dd >= PX * 2.6 && dd < PX * 2.6 + 52) {
          const k = 1 - (dd - PX * 2.6) / 52;
          if (hv < k * 0.75) lay(143, 240, 255, 0.3 * k * (0.4 + 0.6 * fade));
        }
      }
      // ----- círculo de água e ondas do chamado
      if (ringOn && t >= M.RING) {
        const rr = ringR * ringBreathe;
        const dr = Math.abs(R - rr);
        if (t < M.CALL + 0.15 && dr < PX * 3.4) {
          let th = Math.atan2(W.py[i], W.px[i]) / TAU + 0.25;
          th -= Math.floor(th);
          if (th < ringP) {
            const sw = 0.5 + 0.5 * sinT(th * TAU * 2 - t * 3.4);
            const core = dr < PX * 1.1;
            if (core) lay(sw > 0.78 ? 255 : 190, 250, 255, 0.9);
            else if (dr < PX * 2.3) lay(120, 212, 244, 0.7);
            else lay(90, 190, 236, 0.28);
          }
        } else if (t < M.RING + 0.1 && false) { /* reservado */ }
        if (dr < PX * 6 && R < rr && t < M.CALL + 0.15 && ringP > 0.2 && hv < 0.22 * ringP) lay(186, 244, 255, 0.28);
      }
      if (w1 > 0) {
        const fadeW = clamp(1 - (w1 - ringR) / (ts * 8), 0.25, 1);
        const d1 = R - w1;
        if (d1 > -PX * 3 && d1 < PX * 1.6) lay(228, 252, 255, 0.92 * fadeW * (d1 > -PX * 1.2 ? 1 : 0.55));
        else if (d1 <= -PX * 3 && d1 > -PX * 12 && hv < 0.35 * (1 + d1 / (PX * 12))) lay(150, 232, 255, 0.36 * fadeW);
        if (w2 > 0) {
          const d2 = R - w2;
          if (d2 > -PX * 1.6 && d2 < PX * 1.2) lay(200, 244, 255, 0.6 * fadeW);
        }
      }
      if (L_A > 0.01) u32[W.off[i]] = pack(L_R | 0, L_G | 0, L_B | 0, Math.min(255, (L_A * 255) | 0));
    }
    W.g.putImageData(W.img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(W.c, ax - W.half * PX, ay - W.half * PX, W.S * PX, W.S * PX);
    void purgeEnd;
  }

  /* ================= ondulações, respingos, gotas ================= */
  function ripple(ctx, x, y, age, maxR, a, big) {
    if (age < 0 || age > 1.6) return;
    const u = age / 1.6, rad = maxR * (1 - Math.pow(1 - u, 2.2));
    if (rad < PX * 2) return;
    const fade = (1 - u) * a;
    const st = Math.max(20, Math.ceil(TAU * rad / PX));
    ctx.save();
    for (let ring = 0; ring < (big ? 3 : 2); ring++) {
      const rr = rad - ring * PX * (big ? 5 : 3.2);
      if (rr < PX * 2) continue;
      ctx.fillStyle = ring === 0 ? '#e8fcff' : ring === 1 ? '#9ee4f8' : '#5aa8dc';
      ctx.globalAlpha = fade * (ring === 0 ? 0.95 : 0.65 - ring * 0.15);
      let lx = NaN, ly = NaN;
      for (let i = 0; i < st; i++) {
        const th = i / st * TAU;
        const x2 = sn(x + Math.cos(th) * rr), y2 = sn(y + Math.sin(th) * rr * 0.68);
        if (x2 === lx && y2 === ly) continue;
        lx = x2; ly = y2;
        // trecho da frente do círculo mais claro (luz da lua)
        ctx.fillRect(x2, y2, PX, PX);
      }
    }
    ctx.restore();
  }

  function drawStepRipples(ctx, ax, ay, plan, t) {
    for (const s of plan.steps) {
      const age = t - s.t0;
      if (age < 0 || age > 1.6) continue;
      const fx = ax + s.x + s.side * 5, fy = ay + s.y + 1;
      ripple(ctx, fx, fy, age, plan.ts * (0.8 + 0.5 * s.big), 0.9, false);
      if (age > 0.18) ripple(ctx, fx, fy, age - 0.18, plan.ts * 0.55, 0.6, false);
      if (age < 0.4) {
        for (let q = 0; q < 6; q++) {
          const a = hash(q, Math.round(s.t0 * 10), 3) * TAU, v = 14 + 22 * hash(q, 4, 3);
          const p = age;
          cell(ctx, fx + Math.cos(a) * v * p * 1.3, fy - Math.abs(Math.sin(a)) * v * p + 70 * p * p * 0.5 - 4, '#e8fcff', 1 - p / 0.4, 1);
        }
      }
    }
  }

  function drawLandRipples(ctx, ax, ay, plan, t) {
    const age = t - plan.M.LAND;
    if (age < 0) return;
    const x = ax, y = ay + 4;
    ripple(ctx, x, y, age, plan.ts * 3.4, 1, true);
    ripple(ctx, x, y, age - 0.22, plan.ts * 2.6, 0.8, true);
    ripple(ctx, x, y, age - 0.5, plan.ts * 1.8, 0.6, false);
  }

  /** Coroa de água no pouso + gotas que ficam suspensas. */
  function drawSplash(ctx, ax, ay, plan, t) {
    const M = plan.M, age = t - M.LAND;
    if (age < 0) return;
    ctx.save();
    if (age < 0.95) {
      for (const j of plan.jets) {
        const a = age - j.dl;
        if (a < 0) continue;
        const u = a / 0.75;
        if (u > 1) continue;
        for (let k = 0; k < 7; k++) {
          const uu = Math.max(0, u - k * 0.035);
          const d = 14 + j.reach * (1 - Math.pow(1 - uu, 1.6));
          const x = ax + Math.cos(j.a) * d, y = ay + 4 + Math.sin(j.a) * d * 0.62 - j.h * 4 * uu * (1 - uu);
          cell(ctx, x, y, k === 0 ? '#ffffff' : k < 3 ? '#cdf3ff' : '#7cc8ee', (1 - u * 0.6) * (1 - k * 0.1), k < 3 ? 2 : 1);
        }
      }
    }
    for (const d of plan.drops) {
      const a = t - d.t0;
      if (a < 0) continue;
      const total = d.tr + d.th + d.tf;
      if (a > total + 0.4) continue;
      let z, show = 1;
      if (a < d.tr) { const u = a / d.tr; z = d.H * (1 - Math.pow(1 - u, 2.6)); }
      else if (a < d.tr + d.th) z = d.H + 2.2 * Math.sin((a - d.tr) * 5 + d.ph);
      else if (a < total) { const u = (a - d.tr - d.th) / d.tf; z = d.H * (1 - Math.pow(u, 2.1)); }
      else { z = 0; show = 0; }
      const spread = 0.55 + 0.45 * Math.min(1, a / d.tr);
      const x = ax + Math.cos(d.a) * d.rad * spread + d.drift * Math.max(0, a - d.tr) * 0.4;
      const gy = ay + 4 + Math.sin(d.a) * d.rad * spread * 0.62;
      if (show) {
        // sombra e gota
        cell(ctx, x, gy, '#0a1830', 0.22, 1);
        const y = gy - z;
        const tw = a > d.tr && a < d.tr + d.th ? (hash(Math.floor(t * 8), (d.ph * 9) | 0, 3) > 0.7 ? 1 : 0) : 0;
        glow(ctx, x, y, d.big ? 26 : 18, d.big ? 26 : 18, d.big ? 0.55 : 0.4, 'rgba(210,248,255,0.85)', 'rgba(80,170,240,0.25)');
        const K = 2;
        if (d.big) {
          // gota em lágrima (cada célula = 2×2): contorno azul, corpo claro, brilho branco
          const T = [[0, -2], [-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];
          for (const [dx, dy] of T) {
            const rim = (Math.abs(dx) === 1 && Math.abs(dy) === 1) || Math.abs(dy) === 2;
            cell(ctx, x + dx * PX * K, y + dy * PX * K, rim ? '#3a86c8' : dx < 0 ? '#e4faff' : '#8ad4f6', 0.98, K);
          }
          cell(ctx, x - PX * K, y - PX * K, '#ffffff', 1, K);
        } else {
          const T = [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]];
          for (const [dx, dy] of T) cell(ctx, x + dx * PX * K, y + dy * PX * K, dy === 1 ? '#4a9ad4' : dx < 0 || dy < 0 ? '#e4faff' : '#9ae0f8', 0.98, K);
          cell(ctx, x - PX * K, y - PX, '#ffffff', 1, 1);
        }
        if (tw) glow(ctx, x, y, 11, 11, 0.5, 'rgba(255,255,255,0.9)', 'rgba(150,220,255,0.3)');
      } else if (a < total + 0.4) {
        ripple(ctx, x, gy, a - total + 0.9, PX * 7, 0.7, false);
      }
    }
    ctx.restore();
  }

  /* ================= pontos de luz ================= */
  function drawLights(ctx, ax, ay, plan, t, passedAt, fadeAll) {
    const M = plan.M;
    ctx.save();
    for (const l of plan.lights) {
      const age = t - l.t0;
      if (age < 0) continue;
      const grow = smooth(age / 0.9);
      let a = grow;
      const tp = passedAt(l);
      if (tp != null && t > tp) a *= 0.28 + 0.72 * Math.exp(-(t - tp) * 1.4);
      a *= 1 - fadeAll;
      if (a < 0.02) continue;
      const fl = 0.78 + 0.22 * Math.sin(t * 5.2 + l.i * 1.9);
      const x = ax + l.x, y = ay + l.y - 4 - 3 * Math.sin(t * 1.7 + l.i * 0.9) * grow;
      glow(ctx, x, ay + l.y + 1, 26, 14, a * 0.55 * fl, 'rgba(190,245,255,0.9)', 'rgba(60,150,230,0.25)');
      glow(ctx, x, y, 12, 12, a * 0.8 * fl, 'rgba(255,255,255,0.95)', 'rgba(150,230,255,0.3)');
      if (tp != null && t > tp && t < tp + 0.45) glow(ctx, x, y, 34, 22, (1 - (t - tp) / 0.45) * 0.8, 'rgba(255,255,255,0.95)', 'rgba(120,220,255,0.4)');
      const big = grow > 0.9 ? 1 : 0;
      cell(ctx, x - PX / 2, y - PX / 2, '#ffffff', a, 1);
      cell(ctx, x - PX * 1.5, y - PX / 2, '#9eeaff', a * 0.9 * fl, 1);
      cell(ctx, x + PX / 2, y - PX / 2, '#9eeaff', a * 0.9 * fl, 1);
      cell(ctx, x - PX / 2, y - PX * 1.5, '#9eeaff', a * 0.9 * fl, 1);
      cell(ctx, x - PX / 2, y + PX / 2, '#9eeaff', a * 0.9 * fl, 1);
      if (big && fl > 0.9) {
        cell(ctx, x - PX * 2.5, y - PX / 2, '#d8f8ff', a * 0.5, 1);
        cell(ctx, x + PX * 1.5, y - PX / 2, '#d8f8ff', a * 0.5, 1);
        cell(ctx, x - PX / 2, y - PX * 2.5, '#d8f8ff', a * 0.5, 1);
        cell(ctx, x - PX / 2, y + PX * 1.5, '#d8f8ff', a * 0.5, 1);
      }
    }
    ctx.restore();
    void M;
  }

  /* ================= névoa: sprites de pixel ================= */
  function makePuffs() {
    const out = [];
    for (let v = 0; v < 6; v++) {
      const W = 34, H = 16;
      const c = mk(W, H), g = c.getContext('2d');
      const r = rng(5000 + v * 37);
      const lobes = [];
      for (let i = 0; i < 6; i++) lobes.push([W * (0.2 + 0.6 * r()), H * (0.38 + 0.2 * r()), 5 + r() * 5, 3 + r() * 3]);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          let d = 9;
          for (const [lx, ly, rx, ry] of lobes) d = Math.min(d, Math.hypot((x - lx) / rx, (y - ly) / ry));
          const Lv = 1 - d + (hash(x, y, v) - 0.5) * 0.22;
          if (Lv <= 0.02) continue;
          if (Lv < 0.2 && (x + y) % 2) continue;
          if (Lv < 0.09 && x % 2) continue;
          const top = 1 - y / H;
          const tn = Lv + top * 0.35;
          g.fillStyle = tn > 1.15 ? '#f4fcff' : tn > 0.85 ? '#d6eefa' : tn > 0.55 ? '#aed4ee' : tn > 0.3 ? '#8abbe0' : '#6a9ccc';
          g.globalAlpha = Lv > 0.35 ? 0.95 : 0.7;
          g.fillRect(x, y, 1, 1);
        }
      }
      out.push(c);
    }
    return out;
  }

  /** open(x,y) → 0..1 quanto a névoa se abre naquele ponto (relativo ao centro). */
  function drawMist(ctx, plan, ax, ay, t, inten, openFn) {
    if (inten < 0.02) return;
    const ts = plan.ts;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const m of plan.mist) {
      const ang = m.a + t * m.w;
      // empurrada para fora pelas ondas do chamado
      let rho = m.rho;
      const tw = t - (plan.M.CALL + 0.15);
      if (tw > 0) rho += Math.min(ts * 2.5, tw * ts * 1.6);
      const x = Math.cos(ang) * rho, y = Math.sin(ang) * rho * 0.86 - 6 - m.z;
      const hole = clamp((Math.hypot(x, y / 0.86) - ts * 2.6) / (ts * 1.8), 0, 1);
      let a = inten * (0.18 + 0.2 * m.sz / 1.8) * (0.8 + 0.2 * Math.sin(t * 0.7 + m.ph)) * smooth(hole);
      if (openFn) a *= 1 - openFn(x, y);
      if (a < 0.015) continue;
      const spr = plan.puffs[m.spr];
      const w = spr.width * PX * m.sz, h = spr.height * PX * m.sz * (0.85 + 0.1 * Math.sin(t * 0.5 + m.ph));
      ctx.globalAlpha = Math.min(0.8, a);
      ctx.drawImage(spr, Math.round((ax + x - w / 2) / PX) * PX, Math.round((ay + y - h / 2) / PX) * PX, w, h);
    }
    ctx.restore();
  }

  /** Névoa subindo e contornando o corpo (back: atrás do sprite; senão: à frente). */
  function drawBodyMist(ctx, plan, ex, ey, bh, t, k, front) {
    if (k < 0.02) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const N = 16;
    for (let i = 0; i < N; i++) {
      const ph = i / N * TAU + t * 0.55;
      const isFront = Math.sin(ph) > 0;
      if (isFront !== front) continue;
      const lvl = (i * 0.137 + t * 0.045) % 1;
      const z = bh * (0.05 + lvl * 1.05) * k;
      const rad = 20 + 12 * Math.sin(lvl * Math.PI) + 5 * Math.sin(t + i);
      const x = ex + Math.cos(ph) * rad, y = ey - z + Math.sin(ph) * rad * 0.32;
      const spr = plan.puffs[i % 6], sz = 0.42 + 0.14 * Math.sin(i * 1.7);
      ctx.globalAlpha = Math.min(0.7, k * 0.6 * Math.sin(Math.PI * clamp(lvl, 0.05, 0.95)));
      ctx.drawImage(spr, Math.round((x - spr.width * PX * sz / 2) / PX) * PX, Math.round((y - spr.height * PX * sz / 2) / PX) * PX, spr.width * PX * sz, spr.height * PX * sz);
    }
    ctx.restore();
  }

  /** Vapor fino da evaporação. */
  function drawSteam(ctx, plan, ax, ay, t) {
    const M = plan.M;
    if (t < M.CALL || t > M.CALL + 7) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const s of plan.steam) {
      const age = t - s.t0;
      if (age < 0 || age > s.life) continue;
      const u = age / s.life;
      const x = ax + s.x + s.dx * u + Math.sin(age * 1.8 + s.ph) * 4, y = ay + s.y * 0.92 - s.v * age - 2;
      const a = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.65;
      if (s.big) {
        const spr = plan.puffs[(s.ph * 5 | 0) % 6], sz = 0.5 + u * 0.5;
        ctx.globalAlpha = a * 0.5;
        ctx.drawImage(spr, Math.round((x - spr.width * PX * sz / 2) / PX) * PX, Math.round((y - spr.height * PX * sz / 2) / PX) * PX, spr.width * PX * sz, spr.height * PX * sz);
      } else {
        cell(ctx, x, y, u < 0.5 ? '#f2fcff' : '#bfe4f6', a, hash((s.ph * 99) | 0, 1, 1) > 0.7 ? 2 : 1);
      }
    }
    ctx.restore();
  }

  /** Brilhos subindo da mancha purificada. */
  function drawMotes(ctx, ax, ay, plan, t) {
    const t0 = plan.tPurge;
    if (t < t0 || t > t0 + 4) return;
    ctx.save();
    for (const m of plan.motes) {
      const age = t - t0 - m.dt;
      if (age < 0 || age > m.life) continue;
      const u = age / m.life;
      const x = ax + m.x + Math.sin(age * 2.1 + m.ph) * 5, y = ay + m.y - m.v * age;
      const a = Math.sin(Math.PI * u);
      cell(ctx, x, y, u < 0.5 ? '#ffffff' : '#9eeaff', a, 1);
      if (hash((m.ph * 77) | 0, Math.floor(t * 9), 2) > 0.8) cell(ctx, x - PX, y, '#d8f8ff', a * 0.6, 1);
    }
    ctx.restore();
  }

  /* ================= vento ================= */
  function drawWind(ctx, ax, ay, plan, D, I, ts) {
    if (I < 0.03) return;
    const span = ts * 30;
    ctx.save();
    for (const r of plan.rib) {
      const xh = ((r.x0 + D * r.sp) % span + span) % span - span / 2;
      const n = r.len;
      const al = clamp(I * (0.5 + 0.5 * r.tone), 0, 1);
      for (let j = 0; j < n; j++) {
        const x = xh - j * PX * 1.5;
        if (Math.abs(x) > ts * 12) continue;
        let y = r.y0 + r.amp * Math.sin(j * r.k + r.ph + D * 0.012);
        if (j > n - 7) y -= (j - (n - 7)) * (j - (n - 7)) * 0.35;
        const k = 1 - j / n;
        const a = al * Math.pow(k, 1.15) * (j < 2 ? 1 : 0.8);
        if (a < 0.04) continue;
        cell(ctx, ax + x, ay + y, j < 3 ? '#ffffff' : k > 0.5 ? '#d8f4ff' : '#9fd6f2', a * 0.8, 1);
      }
    }
    ctx.restore();
  }

  function drawWindScreen(ctx, w, h, t, I) {
    if (I < 0.03) return;
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const sp = 380 + i * 90;
      const x = ((t * sp + i * 197) % (w + 500)) - 250;
      const y = (h * (0.08 + 0.09 * i) + Math.sin(t * 0.8 + i * 2) * 22) | 0;
      const len = 120 + (i % 4) * 50;
      const g = ctx.createLinearGradient(x - len, y, x, y);
      g.addColorStop(0, 'rgba(220,244,255,0)');
      g.addColorStop(1, `rgba(220,244,255,${(0.07 * I).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(x - len, y, len, 2);
    }
    ctx.restore();
  }

  /* ================= fitas de aurora na crina ================= */
  function drawRibbons(ctx, hx, hy, t, I, spread, alpha) {
    if (alpha < 0.02) return;
    const cols = ['#d8fbff', '#9ee8f8', '#6fc8f0', '#7aa0f4', '#a98cf0'];
    const n = 5;
    ctx.save();
    for (let r = 0; r < n; r++) {
      const base = lerp(-0.16 + r * 0.1, -1.25 + (r - 2) * 0.32, spread);
      const Lr = (78 + r * 20) * (0.75 + 0.5 * I) * (1 + spread * 0.8);
      const seg = 30;
      let lx = NaN, ly = NaN;
      for (let j = 0; j <= seg; j++) {
        const s = j / seg;
        const wav = Math.sin(s * 7.2 - t * 4.1 + r * 1.7) * (3 + 15 * s) * (0.35 + 0.65 * I);
        const ax0 = Math.cos(base), ay0 = Math.sin(base);
        const x = hx + ax0 * s * Lr - ay0 * wav, y = hy + ay0 * s * Lr * 0.8 + ax0 * wav - s * s * 12 + (r - 2) * 3;
        const k = Math.pow(1 - s, 0.8);
        const col = cols[Math.min(4, Math.floor(s * 4.6))];
        const wd = s < 0.4 ? 2 : 1;
        if (sn(x) === lx && sn(y) === ly) continue;
        lx = sn(x); ly = sn(y);
        cell(ctx, x, y, col, alpha * k * 0.9, wd);
        if (s < 0.7 && (j % 3 === 0)) glow(ctx, x, y, 12, 9, alpha * k * 0.16, 'rgba(160,236,255,0.8)', 'rgba(90,150,240,0.2)');
      }
    }
    ctx.restore();
  }

  /** Cortinas de aurora subindo do círculo de água durante o chamado. */
  function drawAurora(ctx, ax, ay, ts, t, a) {
    if (a < 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cols = [[110, 230, 255], [90, 200, 240], [120, 150, 255], [170, 130, 250]];
    const NC = 46;
    for (let i = 0; i < NC; i++) {
      const th = i / NC * TAU + Math.sin(t * 0.4) * 0.1;
      const R = ts * 3.25 * (1 + 0.02 * Math.sin(t * 2.4));
      const bx = ax + Math.cos(th) * R, by = ay + Math.sin(th) * R * 0.8;
      const hh = (60 + 110 * vnoise(i * 0.7 + t * 1.3, t * 0.4, 21)) * a;
      const front = Math.sin(th) > 0 ? 1 : 0.6;
      const n = Math.ceil(hh / PX);
      for (let q = 0; q < n; q++) {
        const u = q / n;
        const wob = Math.sin(u * 5 + t * 2.2 + i * 0.5) * 3 * u;
        const c = cols[Math.min(3, Math.floor(u * 3.2 + vnoise(i, t * 0.3, 3) * 0.8))];
        ctx.globalAlpha = (1 - u) * (1 - u * 0.4) * 1.0 * a * front;
        ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        ctx.fillRect(sn(bx + wob), sn(by - q * PX), PX * 2, PX);
      }
    }
    ctx.restore();
  }

  /* ================= coluna lunar ================= */
  const MW = 32, MH = 64;
  const pilCache = {};
  function pillarBuild(variant) {
    const r = rng(variant * 733 + 11);
    const broken = variant % 2 === 1;
    const x0 = MW / 2;
    const base = MH - 3;
    const plinth = 8;
    const shaftBot = base - plinth;
    const topY = broken ? 20 + Math.floor(r() * 7) : 12;
    const hwAt = y => 8.2 + 1.2 * clamp((y - topY) / (shaftBot - topY), 0, 1);
    const jag = [];
    for (let x = 0; x < MW; x++) jag.push(Math.round((r() - 0.5) * 4 + Math.sin(x * 0.5) * 1.5));
    const grid = [];
    const runes = [];
    const drum = 11;
    for (let y = 0; y < MH; y++) {
      const row = [];
      for (let x = 0; x < MW; x++) {
        let v = null;
        if (y > shaftBot && y <= base) {
          const st = y - shaftBot, hw = 13.4 - (st < 3 ? 2.2 : st < 6 ? 1 : 0), u = (x + 0.5 - x0) / hw;
          if (Math.abs(u) <= 1) {
            let L = 3.9 - 1.9 * (u + 1) / 2 + (hash(x, y, variant) - 0.5) * 0.5;
            if (st === 1 || st === 4) L += 1.2;
            if (st === 3 || st === 6) L -= 1.1;
            v = clamp(Math.round(L), 0, 7);
          }
        } else if (y <= shaftBot) {
          const hw = hwAt(y), u = (x + 0.5 - x0) / hw;
          const top = topY + (broken ? jag[x] : 0);
          if (Math.abs(u) <= 1 && y >= top) {
            let L = 4.7 - 2.7 * (u + 1) / 2 + (hash(x, 0, variant + 3) - 0.5) * 0.5 - (y / base) * 0.6;
            L += (hash(x, y, variant) - 0.5) * 0.45;
            if (u < -0.62) L += 1.2;
            if (!broken && y < topY + 3) L += 1.1;
            if ((y - topY + variant * 3) % drum === 0 && y > topY + 2) L -= 2.1;
            else if ((y - topY + variant * 3) % drum === 1 && y > topY + 2) L += 0.9;
            if (broken && y - top < 2) L += 1.5;
            if (hash(x, y, 8) < 0.025) L -= 1.3;
            v = clamp(Math.round(L), 0, 7);
            // umidade na base
            if (y > shaftBot - 9) { const w = (y - (shaftBot - 9)) / 9; if (hash(x, y, 4) < w * 0.7) v = clamp(v + 1, 0, 7); }
          }
        }
        row.push(v);
      }
      grid.push(row);
    }
    // faixa de ondas gravada (brilha)
    const by0 = Math.floor((shaftBot + topY) / 2) - 1;
    for (let j = -1; j <= 1; j++) {
      for (let x = 7; x <= MW - 9; x++) {
        const y = by0 + j * 4 + Math.round(1.4 * Math.sin(x * 0.7 + j));
        if (y < topY + 4 || y > shaftBot - 4) continue;
        if (grid[y] && grid[y][x] != null) { grid[y][x] = -1; runes.push({ x, y, n: j + 1 }); }
      }
    }
    // gotas gravadas acima e abaixo
    [[x0 - 1, by0 - 9], [x0 - 1, by0 + 9]].forEach(([cx, cy], q) => {
      [[0, 0], [-1, 1], [0, 1], [1, 1], [0, 2]].forEach(([dx, dy]) => {
        const x = cx + dx, y = cy + dy;
        if (grid[y] && grid[y][x] != null && y > topY + 2 && y < shaftBot - 2) { grid[y][x] = -1; runes.push({ x, y, n: q ? 2 : 0 }); }
      });
    });
    // contorno
    const out = grid.map(row => row.slice());
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = grid[y][x];
      if (v == null) continue;
      const up = y > 0 ? grid[y - 1][x] : null, dn = y < MH - 1 ? grid[y + 1][x] : null;
      const lf = x > 0 ? grid[y][x - 1] : null, rt = x < MW - 1 ? grid[y][x + 1] : null;
      if (!lf || !rt || !dn) out[y][x] = 0;
      else if (!up) out[y][x] = hash(x, y, 9) < 0.6 ? 7 : 6;
    }
    const c = mk(MW, MH), g = c.getContext('2d');
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const v = out[y][x];
      if (v == null) continue;
      g.fillStyle = v === -1 ? '#050b17' : ST[v];
      g.fillRect(x, y, 1, 1);
    }
    // pedaços caídos
    const chunk = (cx, cy, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        g.fillStyle = y === 0 ? ST[6] : x === w - 1 || y === h - 1 ? ST[1] : ST[3 + ((x + y) & 1)];
        g.fillRect(cx + x, cy + y, 1, 1);
      }
    };
    if (broken) { chunk(2, base - 3, 5, 3); chunk(MW - 7, base - 2, 4, 2); chunk(MW - 9, base - 4, 3, 2); }
    return { canvas: c, runes, x0, topY, broken };
  }

  /** (cx, cy) = centro da base 2×2 tiles. lit: 0..1 (glifos acesos de baixo para cima). */
  function drawPillar(ctx, cx, cy, ts, variant, now, lit, wet) {
    const key = variant % 6;
    const m = pilCache[key] || (pilCache[key] = pillarBuild(key));
    const ox = cx - MW * PX / 2, oy = (cy + ts - 2) - (MH - 3) * PX;
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#050b16';
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy + ts - 2, ts * 1.12, ts * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    blit(ctx, m.canvas, ox, oy);
    const flick = 0.85 + 0.15 * Math.sin(now * 3.1 + variant * 2.3);
    for (const r of m.runes) {
      const on = clamp(lit * 3.2 - (2 - r.n) * 0.6, 0, 1) * flick;
      const x = ox + r.x * PX, y = oy + r.y * PX;
      if (on < 0.05) { cell(ctx, x, y, '#14305a', 0.55); continue; }
      cell(ctx, x, y, on > 0.78 ? '#e8fcff' : on > 0.4 ? '#8eeaff' : '#3fb4f0', 0.5 + 0.5 * on);
    }
    if (lit > 0.06) {
      for (let n = 0; n < 3; n++) {
        const on = clamp(lit * 3.2 - (2 - n) * 0.6, 0, 1) * flick;
        if (on > 0.15) glow(ctx, ox + m.x0 * PX, oy + (m.topY + 14 + n * 8) * PX, 24, 18, on * 0.4, 'rgba(160,236,255,0.8)', 'rgba(70,150,255,0.22)');
      }
    }
    // cristal flutuante (colunas inteiras): gota de água suspensa
    if (!m.broken) {
      const bob = Math.sin(now * 1.5 + variant * 1.3) * 3;
      const tx = ox + m.x0 * PX, ty = oy + (m.topY - 11) * PX + bob;
      const a = 0.45 + 0.55 * Math.min(1, lit * 1.4 + 0.2);
      glow(ctx, tx, ty, 26, 26, a * 0.55, 'rgba(190,246,255,0.9)', 'rgba(70,160,240,0.3)');
      const shape = [[0, -4], [-1, -3], [0, -3], [1, -3], [-1, -2], [0, -2], [1, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1]];
      for (const [dx, dy] of shape) {
        const edge = Math.abs(dx) === 2 || dy === 1 || dy === -4;
        const col = dx <= -1 && dy <= 0 ? '#e8fcff' : edge ? '#3f9ad8' : dx > 0 ? '#6cc4f0' : '#a8e6f8';
        cell(ctx, tx + dx * PX, ty + dy * PX, col, a, 1);
      }
      cell(ctx, tx - PX, ty - PX * 2, '#ffffff', a, 1);
      // pinga de vez em quando
      const dp = (now * 0.5 + variant * 0.37) % 1;
      if (lit > 0.3) cell(ctx, tx, ty + PX * 2 + dp * 36, '#a8e6f8', (1 - dp) * 0.8 * a, 1);
    } else if (lit > 0.3) {
      const dp = (now * 0.6 + variant * 0.41) % 1;
      const tx = ox + (m.x0 + 2) * PX, ty = oy + (m.topY + 2) * PX;
      cell(ctx, tx, ty + dp * 44, '#a8e6f8', (1 - dp) * 0.8, 1);
    }
    if (wet > 0.05) {
      // pé da coluna refletindo a luz da água
      glow(ctx, cx, cy + ts - 4, ts * 1.2, ts * 0.4, wet * 0.28, 'rgba(160,220,255,0.8)', 'rgba(70,140,220,0.2)');
    }
    ctx.restore();
  }

  /* ================= criatura: silhueta na névoa e reflexo ================= */
  let tmpA = null, tmpB = null;
  function creatureTmp() {
    if (!tmpA) { tmpA = mk(220, 220); tmpB = mk(220, 220); }
    return [tmpA, tmpB];
  }

  /** Desenha o sprite revelando-se de cima para baixo dentro da névoa (rv 0..1). */
  function drawCreature(ctx, e, rv, bh, tint) {
    const [A] = creatureTmp();
    const g = A.getContext('2d');
    g.clearRect(0, 0, 220, 220);
    g.save();
    g.imageSmoothingEnabled = false;
    const b = 0.22 + 0.78 * rv * rv;
    g.filter = `brightness(${b.toFixed(2)}) saturate(${(0.55 + 0.45 * rv).toFixed(2)}) hue-rotate(${(-12 * (1 - rv)).toFixed(0)}deg)`;
    e.anim.draw(g, 110, 160, { alpha: 1 });
    g.restore();
    g.filter = 'none';
    g.globalCompositeOperation = 'destination-in';
    const top = 160 - bh * 1.12, cut = top + rv * bh * 1.3 + 4, soft = bh * 0.32;
    const gr = g.createLinearGradient(0, 0, 0, 220);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(clamp((cut - soft) / 220, 0, 1), 'rgba(0,0,0,1)');
    gr.addColorStop(clamp(cut / 220, 0, 1), 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 220, 220);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = tint == null ? 1 : tint;
    ctx.drawImage(A, Math.round(e.x - 110), Math.round(e.y - (e.jumpLift || 0) - 160));
    ctx.restore();
  }

  /** Reflexo ondulado na água rasa. */
  function drawReflection(ctx, e, bh, t, a) {
    if (a < 0.03) return;
    const [, B] = creatureTmp();
    const g = B.getContext('2d');
    g.clearRect(0, 0, 220, 220);
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(110, 20);
    g.scale(1, -1);
    g.filter = 'brightness(0.85) saturate(0.8)';
    e.anim.draw(g, 0, 0, { alpha: 1 });
    g.restore();
    g.filter = 'none';
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(70,150,230,0.4)';
    g.fillRect(0, 0, 220, 220);
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 20, 0, 20 + bh * 0.95);
    gr.addColorStop(0, 'rgba(0,0,0,0.9)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 220, 220);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a * 0.6;
    const lift = e.jumpLift || 0;
    const baseY = e.y + 2 + lift * 0.4;
    for (let row = 0; row < 120; row += PX) {
      const off = Math.round(Math.sin(row * 0.42 + t * 3.1) * (1 + row * 0.028) / PX) * PX;
      ctx.drawImage(B, 0, 20 + row, 220, PX, Math.round(e.x - 110 + off), Math.round(baseY + row), 220, PX);
    }
    ctx.restore();
  }

  /* ================= céu ================= */
  /** Escuridão fria e vinheta. dark 0..1. */
  function drawNight(ctx, w, h, dark, t) {
    if (dark < 0.01) return;
    ctx.save();
    const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.2, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, `rgba(10,24,52,${(dark * 0.42).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(6,16,40,${(dark * 0.74).toFixed(3)})`);
    g.addColorStop(1, `rgba(2,6,20,${Math.min(0.94, dark * 1.2).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // faixas de névoa distante passando
    for (let i = 0; i < 4; i++) {
      const sp = 9 + i * 5;
      const x = ((t * sp + i * 270) % (w + 700)) - 350;
      const y = h * (0.18 + 0.22 * i) + Math.sin(t * 0.15 + i) * 24;
      const rg = ctx.createRadialGradient(x, y, 10, x, y, 300 + i * 40);
      rg.addColorStop(0, `rgba(120,170,220,${(dark * 0.09).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(120,170,220,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - 360, y - 360, 720, 720);
    }
    ctx.restore();
  }

  return {
    makePlan, windI, windD, makeFloor, drawFloorBase, drawFloorGlow, drawMoonPool, makeWater, drawWater, wetAt, wetFrac,
    drawStepRipples, drawLandRipples, drawSplash, drawLights, drawMist, drawBodyMist, drawSteam, drawMotes, drawWind, drawWindScreen,
    drawRibbons, drawAurora, drawPillar, drawCreature, drawReflection, drawNight, ripple, glow, cell, hash, smooth
  };
})();
