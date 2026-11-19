/* ============ vfx-fairy.js — visual de los ataques de Hada ============
 * Estende G.VFX e G.FX (carregar DEPOIS de vfx.js, fx.js e vfx-flying.js). Pixel art em blocos de PX.
 *
 *   PAL.moon / PAL.kissback   prata e azul-lavanda (Fuerza Lunar, Luz de Luna) / coração que volta
 *   SHAPES sparkle, brawl, moonshard, shroom, fist, none
 *   PROJ_DRAW['fairy-wind']      pétala + rastro de sparkle (curl < 0 = segunda espiral, cor lavanda)
 *   PROJ_DRAW['draining-kiss']   coração com brilho e mini-corações (p.back = volta, mais claro e girando)
 *   PROJ_DRAW['play-rough']      nuvem de briga rolando (evolução)
 *   PROJ_DRAW['moonblast']       lasca lunar (evolução)
 *   FX.petalBurst(x,y,twin)      anel fino + brilhos no lançamento do Viento Feérico
 *   FX.dazzle(x,y,R,big)         clarão do Brillo Mágico
 *   FX.brawl(x,y,ang,R,arc)      nuvem de briga (várias chamadas seguidas viram golpes da mesma nuvem)
 *   FX.echoRing(x,y,R,idx,n,evo) anel de notas do Voz Cautivadora (idx 0 abre a "boca" de som)
 *   FX.charmHearts(e,dur)        corações girando sobre o inimigo debilitado/aturdido
 *   FX.kissHeal(owner)           coraçãozinho subindo do Pokémon
 *   FX.moonImpact(x,y,R,evo)     estouro da lua (anel prata + crescente)
 *   FX.lockBurst(x,y,R,pull)     colunas de luz do anel de fadas
 *   FX.spiritHit(x,y,ang)        punho rosa + estrela
 *   FX.spiritFly(e,dur)          rastro de estrelinhas atrás do inimigo arremessado
 *   FX.spiritDash(x0,y0,x1,y1)   estela rosa da investida
 *   VFX.drawFairyRing / drawMoonFall   campos 'mine' fairy-lock / 'meteor' moonblast (ganchos no combate, ver abaixo)
 */
(() => {
  const PX = G.Sprites.PX;
  const H = (a, b, c) => G.U.hash(a, b, c);
  const snap = v => Math.round(v / PX) * PX;
  const lowFx = () => G.Settings && G.Settings.fx === 0;
  const sees = (x, y, m) => !G.Camera || !G.Camera.sees || G.Camera.sees(x, y, m);
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeOut = u => 1 - Math.pow(1 - c01(u), 3);
  const team = () => !!(G.FX.teamFxActive && G.FX.teamFxActive());
  const skill = o => o.team ? G.Settings.skillAlpha(1) : 1;
  const stepA = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;
  const TAU = 6.2832;
  const rnd = (a, b) => G.U.rand(a, b);

  G.VFX.PAL.moon = ['#33346a', '#7a80c0', '#b4bcf0', '#e6eaff', '#ffffff'];
  G.VFX.PAL.brawl = ['#6a3a58', '#b08aa0', '#e8d4e0', '#fff2f8', '#ffffff'];
  G.VFX.PAL.kissback = ['#b04a8a', '#ff8acb', '#ffc4e6', '#ffffff', '#ffffff'];

  // ---------------- utilidades de pixel ----------------
  function blk(ctx, x, y, col, a) {
    if (a <= 0) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a; ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), PX, PX);
    ctx.globalAlpha = A;
  }
  function glow(ctx, x, y, r, a, c0, c1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(' + (c0 || '255,255,255') + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + (c1 || '255,138,203') + ',' + (a * 0.4) + ')');
    g.addColorStop(1, 'rgba(106,32,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const MOONGLOW = ['230,236,255', '150,160,255'];
  function sparkleAt(ctx, x, y, pal, scale, alpha, seed) {
    G.VFX.draw(ctx, 'sparkle', pal, x, y, { scale, alpha, frame: ((performance.now() / 90 + (seed || 0)) | 0) });
  }
  // anel iso de blocos (a = ângulo inicial, span = arco em radianos)
  function ringBlocks(ctx, cx, cy, rx, ry, col, al, a0, span, step) {
    const n = Math.max(8, Math.ceil(rx * (span || TAU) / (PX * (step || 2))));
    for (let i = 0; i < n; i++) {
      const a = (a0 || 0) + i / n * (span || TAU);
      blk(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, col, al);
    }
  }

  // ---------------- sprites ----------------
  Object.assign(G.VFX.SHAPES, {
    none: { w: 1, h: 1, gen() { } },
    // brilho de 4 pontas: 2 frames (cruz grande / cruz pequena com diagonais)
    sparkle: { w: 9, h: 9, frames: 2, proto: { name: 'Brilho', pal: 'fairy', uses: 'Viento Feérico, Brillo Mágico, Cerrojo Feérico, Geocontrol' }, gen(P, f) {
      const c = 4, arm = f ? 3 : 4;
      for (let k = 1; k <= arm; k++) {
        const ch = k <= 2 ? 'w' : k <= 3 ? 'l' : 'm';
        P.set(c - k, c, ch); P.set(c + k, c, ch); P.set(c, c - k, ch); P.set(c, c + k, ch);
      }
      if (f) { P.set(c - 1, c - 1, 'l'); P.set(c + 1, c - 1, 'l'); P.set(c - 1, c + 1, 'l'); P.set(c + 1, c + 1, 'l'); P.set(c - 2, c - 2, 'm'); P.set(c + 2, c + 2, 'm'); }
      P.set(c, c, 'w');
      if (!f) { P.set(c - 1, c, 'w'); P.set(c + 1, c, 'w'); P.set(c, c - 1, 'w'); P.set(c, c + 1, 'w'); }
    } },
    // nuvem de briga de desenho animado: bola de poeira, mão, pé e estrelinhas (3 frames)
    brawl: { w: 17, h: 15, frames: 3, proto: { name: 'Nuvem de briga', pal: 'brawl', uses: 'Carantoña' }, gen(P, f) {
      const puffs = [[8.5, 7.5, 4.8], [5, 8.8, 3.3], [12, 8.6, 3.4], [6.6, 4.4, 3.1], [10.8, 4.8, 3]];
      P.fill((x, y) => {
        let best = 9, bi = 0;
        puffs.forEach((p, i) => {
          const d = Math.hypot(x - p[0] - Math.sin(f * 2.1 + i) * 0.4, y - p[1] - Math.cos(f * 1.7 + i) * 0.4) - p[2];
          if (d < best) { best = d; bi = i; }
        });
        if (best > 0) return null;
        const lit = (x + y) - (puffs[bi][0] + puffs[bi][1]);
        return lit < -2.2 ? 'w' : lit < 0.8 ? 'l' : 'm';
      });
      P.outline();
      const hand = (x, y) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) P.set(x + i, y + j, i + j === 0 ? 'w' : 'l'); P.set(x + 1, y + 1, 'w'); };
      if (f === 0) { hand(13, 0); } else if (f === 1) { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) P.set(1 + i, 11 + j, i === 0 ? 'o' : 'm'); } else { hand(0, 1); }
      const s = f === 0 ? [14, 11] : f === 1 ? [15, 6] : [1, 12];
      P.set(s[0], s[1], 'w'); P.set(s[0] - 1, s[1], 'l'); P.set(s[0] + 1, s[1], 'l'); P.set(s[0], s[1] - 1, 'l'); P.set(s[0], s[1] + 1, 'l');
      P.set(9 - f * 2, 7, 'o'); P.set(5 + f, 8, 'o');
    } },
    // lasca lunar: crescente fino apontando para +x
    moonshard: { w: 13, h: 7, dir: true, proto: { name: 'Lasca lunar', pal: 'moon', uses: 'Fuerza Lunar evoluído' }, gen(P) {
      P.fill((x, y) => {
        const t = (x - 1) / 10;
        if (t < 0 || t > 1) return null;
        const hh = 2.8 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7);
        const yc = 3 - 0.9 * Math.sin(t * Math.PI);
        const dy = y - yc;
        if (Math.abs(dy) > hh) return null;
        return dy < -0.5 ? 'w' : dy < 0.9 ? 'l' : 'm';
      });
      P.outline();
      P.set(11, 3, 'w');
    } },
    // cogumelinho do anel de fadas
    shroom: { w: 7, h: 7, gen(P) {
      ['..ooo..', '.omwmo.', 'omwmmmo', 'ommmwmo', '.ooooo.', '..olo..', '..ooo..']
        .forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') P.set(x, y, c); }));
    } },
    // punho rosa
    fist: { w: 9, h: 8, gen(P) {
      ['..ooooo..', '.olwwllo.', 'olwllllmo', 'ollolollo', 'ollllllmo', '.ollllmo.', '..ommmo..', '...ooo...']
        .forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') P.set(x, y, c); }));
    } }
  });

  // ---------------- cache da lua cheia (pixel por pixel, uma vez por tamanho) ----------------
  const moonCache = new Map();
  function moonCanvas(rc) {
    let cv = moonCache.get(rc);
    if (cv) return cv;
    const S = rc * 2 + 3;
    cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const c = cv.getContext('2d'), P = G.VFX.PAL.moon, cx = S / 2 - 0.5, cy = S / 2 - 0.5;
    const craters = [[-0.35, -0.3, 0.2], [0.3, -0.05, 0.16], [-0.1, 0.38, 0.22], [0.42, 0.42, 0.1], [-0.5, 0.15, 0.1]];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
      if (d > rc) continue;
      const s = (dx * 0.6 + dy * 0.8) / rc;
      let col = s > 0.55 ? P[2] : s > 0.1 ? P[3] : P[4];
      if (d > rc - 1.2) col = s > 0.2 ? P[1] : P[2];
      for (const q of craters) {
        const e = Math.hypot(dx / rc - q[0], dy / rc - q[1]);
        if (e < q[2]) col = (dx / rc - q[0]) + (dy / rc - q[1]) < -0.03 ? P[1] : (s > 0.3 ? P[2] : P[3]);
      }
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    }
    moonCache.set(rc, cv);
    return cv;
  }
  function drawMoonDisk(ctx, x, y, r, alpha) {
    const rc = Math.max(3, Math.round(r / PX)), cv = moonCanvas(rc);
    ctx.save();
    ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, Math.round(x - cv.width * PX / 2), Math.round(y - cv.height * PX / 2), cv.width * PX, cv.height * PX);
    ctx.restore();
  }

  // =====================================================================
  //  PROJÉTEIS
  // =====================================================================
  const VF = G.VFX;
  // Viento Feérico: pétala girando com 2 brilhos atrás. curl < 0 = segunda espiral (evolução): cor lavanda.
  function drawPetalShot(ctx, p, L, alpha) {
    const now = p.t, twin = p.curl < 0, pal = twin ? 'moon' : 'fairy';
    const x = p.x, y = p.y - L, sp = Math.hypot(p.vx || 0, p.vy || 0) || 1, bx = -(p.vx || 0) / sp, by = -(p.vy || 0) / sp;
    const fade = c01((p.life - p.t) * 3);
    ctx.save(); ctx.globalAlpha = alpha * fade;
    if (!lowFx()) {
      for (let k = 2; k >= 1; k--) {
        const d = k * 9;
        sparkleAt(ctx, x + bx * d, y + by * d, pal, 1.1 - k * 0.2, 1 - k * 0.3, k + (p.i | 0) * 3);
      }
    }
    VF.draw(ctx, 'petal', pal, x, y, { angle: now * 8 * (twin ? -1 : 1) + (p.x + p.y) * 0.02, scale: p.r >= 8 ? 1.3 : 1.1 });
    ctx.restore();
  }

  // Beso Drenaje: coração com brilho e rastro de mini-corações. p.back = voltando (mais claro, gira).
  function drawKiss(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, sp = Math.hypot(p.vx || 0, p.vy || 0) || 1, bx = -(p.vx || 0) / sp, by = -(p.vy || 0) / sp;
    const sc = 1.25 * Math.max(0.8, (p.r || 7) / 7), back = !!p.back, now = performance.now() / 1000;
    ctx.save(); ctx.globalAlpha = alpha;
    glow(ctx, x, y, 16 * sc, back ? 0.4 : 0.3);
    for (let k = 3; k >= 1; k--) {
      const wob = Math.sin(now * 14 + k * 1.7) * 2.5;
      VF.draw(ctx, 'heart', back ? 'kissback' : 'fairy', x + bx * k * 9 - by * wob, y + by * k * 9 + bx * wob,
              { scale: 0.62 - k * 0.1, alpha: 0.75 - k * 0.2 });
    }
    VF.draw(ctx, 'heart', back ? 'kissback' : 'fairy', x, y, { scale: sc, angle: back ? now * 9 : 0 });
    ctx.restore();
  }

  // Carantoña evoluída: a nuvem de briga sai rolando para a frente
  function drawBrawlRoll(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, now = p.t, sc = Math.max(1.6, (p.r || 22) / 22 * 2.2);
    ctx.save(); ctx.globalAlpha = alpha * c01((p.life - p.t) * 4);
    const sp = Math.hypot(p.vx || 0, p.vy || 0) || 1, bx = -(p.vx || 0) / sp, by = -(p.vy || 0) / sp;
    for (let k = 1; k <= 3; k++) blk(ctx, x + bx * (14 + k * 8) + (H(k, (now * 14) | 0, 3) - 0.5) * 14, y + by * (14 + k * 8) + 8 + (H(k, (now * 14) | 0, 4) - 0.5) * 6, k % 2 ? '#d8c8d0' : '#f0e4ea', 0.8 - k * 0.2);
    VF.draw(ctx, 'brawl', 'brawl', x + (H((now * 20) | 0, 1, 2) - 0.5) * 2, y, { scale: sc, frame: (now * 14) | 0, angle: now * 5 });
    if (!lowFx()) sparkleAt(ctx, x + Math.cos(now * 9) * 22, y + Math.sin(now * 9) * 12, 'fairy', 0.9, 0.9, 1);
    ctx.restore();
  }

  function drawMoonShard(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, a = Math.atan2(p.vy || 0, p.vx || 1), fade = c01((p.life - p.t) * 4);
    ctx.save(); ctx.globalAlpha = alpha * fade;
    sparkleAt(ctx, x - Math.cos(a) * 12, y - Math.sin(a) * 12, 'moon', 0.7, 0.7, 2);
    VF.draw(ctx, 'moonshard', 'moon', x, y, { angle: a, scale: 1.3 });
    ctx.restore();
  }

  // =====================================================================
  //  CAMPOS (desenho chamado pelos ganchos do combate)
  // =====================================================================
  function ringPts(n, R, spin) { const o = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + (spin || 0); o.push([Math.cos(a), Math.sin(a), a]); } return o; }

  /** Anel de fadas no chão (campo 'mine' do Cerrojo Feérico): cogumelinhos + brilhos. f: x, y, r, t, arm, life, m. */
  function drawFairyRing(ctx, f, sk) {
    const now = performance.now() / 1000, R = f.r * 0.72, evo = !!(f.m && f.m.lockPull);
    const n = evo ? 10 : 7, grow = easeOut(f.t / 0.35), armed = f.t >= f.arm;
    const fade = f.life ? c01((f.life - f.t) * 2) : 1, A = sk * fade;
    if (A <= 0.02 || grow <= 0) return;
    ctx.save();
    ctx.globalAlpha = A * (armed ? 0.2 : 0.12); ctx.fillStyle = '#ff8acb';
    ctx.beginPath(); ctx.ellipse(f.x, f.y, R * grow, R * grow * 0.58, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = A * 0.55;
    ringBlocks(ctx, f.x, f.y, R * grow, R * grow * 0.58, '#ffc4e6', 0.8, now * 0.3, TAU, 3);
    const pts = ringPts(n, R * grow, 0.4);
    for (const pass of [0, 1]) for (let i = 0; i < n; i++) {
      const q = pts[i], front = q[1] >= 0;
      if (front !== !!pass) continue;
      const hop = armed ? Math.max(0, Math.sin(now * 5 + i * 1.3)) * 2 : 0;
      VF.draw(ctx, 'shroom', 'fairy', f.x + q[0], f.y + q[1] * 0.58 - 3 - hop, { scale: 1 + 0.2 * (evo ? 1 : 0), alpha: A });
    }
    if (!lowFx()) for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * TAU + 0.4, ph = (now * (armed ? 1.6 : 0.8) + i * 0.37) % 1;
      sparkleAt(ctx, f.x + Math.cos(a) * R * grow, f.y + Math.sin(a) * R * grow * 0.58 - 4 - ph * 10, 'fairy', 0.7, Math.sin(ph * Math.PI) * A, i);
    }
    ctx.restore();
  }

  /** Lua do Fuerza Lunar caindo (campo 'meteor'). f: x, y, r, t, fall, m. */
  function drawMoonFall(ctx, f, sk) {
    const k = c01(f.t / f.fall);
    if (f.t <= 0 || sk <= 0) return;
    const evo = !!(f.m && f.m.shards), R = f.r, rm = R * (evo ? 0.62 : 0.52) * (0.55 + 0.45 * k);
    const hgt = 230 * Math.pow(1 - k, 1.5), x = f.x, y = f.y - 8 - hgt - rm * 0.3;
    ctx.save(); ctx.globalAlpha = sk;
    glow(ctx, x, y, rm * 2.5, 0.42 * (0.6 + 0.4 * k), MOONGLOW[0], MOONGLOW[1]);
    if (!lowFx()) for (let i = 0; i < 3; i++) {                           // rastro de luz subindo atrás da lua
      const off = (i - 1) * rm * 0.55;
      for (let d = rm; d < rm + 50; d += PX * 2) blk(ctx, x + off + Math.sin(d * 0.15 + f.t * 8 + i) * 1.5, y - d, (d / PX) % 4 < 2 ? '#e6eaff' : '#b4bcf0', (1 - (d - rm) / 50) * 0.7 * (1 - k * 0.6));
    }
    drawMoonDisk(ctx, x, y, rm, 1);
    if (!lowFx()) for (let i = 0; i < (evo ? 6 : 4); i++) {
      const a = f.t * 2.2 + i / (evo ? 6 : 4) * TAU;
      sparkleAt(ctx, x + Math.cos(a) * rm * 1.5, y + Math.sin(a) * rm * 1.1, 'moon', 0.8, 0.9, i);
    }
    ctx.restore();
  }
  // sombra azulada que cresce no chão (por cima da sombra preta do combate)
  function drawMoonShadow(ctx, f, sk) {
    if (f.t <= 0 || sk <= 0) return;
    const k = c01(f.t / f.fall);
    ctx.save(); ctx.globalAlpha = (0.15 + 0.3 * k) * sk; ctx.fillStyle = '#6a70d8';
    ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.3 + 0.7 * k), f.r * 0.6 * (0.3 + 0.7 * k), 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // =====================================================================
  //  FX com lista própria
  // =====================================================================
  let list = [];
  function add(o) { if (list.length >= 60) list.shift(); o.t = 0; o.team = team(); o.seed = o.seed || ((Math.random() * 999) | 0); list.push(o); return o; }

  function drawDazzle(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, e = easeOut(u * 1.3), R = o.R, big = o.big, cy = o.y - 8;
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.6) glow(ctx, o.x, cy, R * (0.55 + 0.5 * e), 0.9 * (1 - u / 0.6), '255,255,255', '255,200,230');
    if (u < 0.3) {                                                       // cruz de luz
      const L = R * 0.95 * easeOut(u / 0.3), A = 1 - u / 0.3;
      for (let d = 0; d < L; d += PX) { const c = d < L * 0.5 ? '#ffffff' : '#ffc4e6'; blk(ctx, o.x + d, cy, c, A); blk(ctx, o.x - d, cy, c, A); blk(ctx, o.x, cy + d * 0.7, c, A); blk(ctx, o.x, cy - d * 0.7, c, A); }
    }
    ringBlocks(ctx, o.x, cy, R * e, R * e * 0.62, '#ffffff', (1 - u) * 0.9, 0, TAU, 2);
    const n = big ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + o.seed, rr = R * (0.25 + 0.8 * e);
      sparkleAt(ctx, o.x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.62, big && i % 2 ? 'moon' : 'fairy', big ? 1.2 : 1, stepA(1 - u), i);
    }
    ctx.restore();
  }

  function drawEcho(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, e = easeOut(u * 1.15), rr = o.R * (0.45 + 0.55 * e), cy = o.y - 6, n = 8 + o.idx * 2;
    ctx.save(); ctx.globalAlpha = al * stepA(1 - u * 0.8);
    ringBlocks(ctx, o.x, cy, rr, rr * 0.56, o.evo ? '#e6eaff' : '#ffc4e6', 0.9, o.idx, TAU, 2);
    ringBlocks(ctx, o.x, cy, rr * 0.92, rr * 0.52, '#ff8acb', 0.5, o.idx, TAU, 3);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + o.idx * 0.5;
      G.VFX.draw(ctx, 'note', o.evo && i % 2 ? 'moon' : 'fairy', o.x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.56, { angle: a, scale: 1.1 });
    }
    if (o.idx === 0) {                                                   // "boca" de som: 3 arcos acima do Pokémon
      const by = o.y - 34;
      for (let k = 0; k < 3; k++) {
        const r0 = 6 + k * 7 + u * 10, A = (1 - u) * (1 - k * 0.2);
        ringBlocks(ctx, o.x, by, r0, r0 * 0.8, k ? '#ff8acb' : '#ffffff', A, -2.3, 1.5, 2);
      }
    }
    ctx.restore();
  }

  function drawMoonBurst(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, e = easeOut(u * 1.2), R = o.R, P = VF.colors('moon');
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.5) glow(ctx, o.x, o.y - 6, R * (0.7 + 0.5 * e), 0.8 * (1 - u * 2), MOONGLOW[0], MOONGLOW[1]);
    ringBlocks(ctx, o.x, o.y, R * e, R * e * 0.6, P[4], (1 - u), 0, TAU, 2);
    ringBlocks(ctx, o.x, o.y, R * e * 0.8, R * e * 0.48, P[2], (1 - u) * 0.8, 0, TAU, 2);
    const s = (R * 1.5 / (13 * PX)) * (0.4 + 0.6 * e);                  // crescente de luz que se abre
    VF.draw(ctx, 'moon', 'moon', o.x, o.y - R * 0.45, { scale: s, frame: 1, alpha: stepA(1 - u * 1.1), angle: -0.5 + e * 0.9 });
    const n = o.evo ? 10 : 7;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + 0.3, rr = R * (0.2 + 0.95 * e);
      sparkleAt(ctx, o.x + Math.cos(a) * rr, o.y - 6 + Math.sin(a) * rr * 0.6, i % 2 ? 'moon' : 'fairy', 1, stepA(1 - u), i);
    }
    ctx.restore();
  }

  function drawLockBurst(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, R = o.R * 0.72, n = o.n || 7, P = VF.colors('fairy');
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.4) glow(ctx, o.x, o.y - 6, o.R, 0.55 * (1 - u / 0.4));
    const pts = ringPts(n, R, 0.4), hgt = (46 + (o.pull ? 14 : 0)) * easeOut(u * 3) * (1 - u);
    for (const q of pts) {
      const x = o.x + q[0], y = o.y + q[1] * 0.58;
      for (let h = 0; h < hgt; h += PX) { const c = h > hgt * 0.8 ? P[4] : h > hgt * 0.35 ? P[3] : P[2]; blk(ctx, x - PX / 2, y - h, c, (1 - u) * 0.9); blk(ctx, x - PX * 1.5, y - h, P[2], (1 - u) * 0.35); blk(ctx, x + PX / 2, y - h, P[2], (1 - u) * 0.35); }
      sparkleAt(ctx, x, y - hgt - 4, 'fairy', 0.9, stepA(1 - u), (q[2] * 5) | 0);
    }
    if (o.pull && u < 0.5) for (let i = 0; i < 8; i++) {                 // brilhos sugados para dentro
      const a = i / 8 * TAU + 0.2, rr = o.R * 1.6 * (1 - easeOut(u * 2.2)) + 6;
      sparkleAt(ctx, o.x + Math.cos(a) * rr, o.y - 6 + Math.sin(a) * rr * 0.58, 'moon', 0.9, 1 - u * 1.6, i);
    }
    ctx.restore();
  }

  function drawCharm(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const e = o.e;
    if (e) { if (e.dead) { o.life = 0; return; } o.x = e.x; o.y = e.y; }
    const bh = (e && e.bodyH) || 28, now = performance.now() / 1000, fade = Math.min(1, (o.life - o.t) * 4, o.t * 6 + 0.2);
    ctx.save(); ctx.globalAlpha = al * fade;
    for (let i = 0; i < 3; i++) {
      const a = now * 3 + i * 2.094, sn = Math.sin(a), hx = o.x + Math.cos(a) * 14, hy = o.y - bh - 8 + sn * 4;
      VF.draw(ctx, 'heart', 'fairy', hx, hy, { scale: sn > 0 ? 0.85 : 0.6, alpha: sn > 0 ? 1 : 0.65 });
    }
    ctx.restore();
  }

  function drawSpiritHit(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, e = easeOut(u * 1.4), ca = Math.cos(o.ang), sa = Math.sin(o.ang);
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.5) glow(ctx, o.x, o.y, 26, 0.5 * (1 - u * 2));
    ringBlocks(ctx, o.x, o.y, 10 + 22 * e, (10 + 22 * e) * 0.7, '#ff8acb', 1 - u, 0, TAU, 2);
    const k = u < 0.35 ? 1 : 1 - (u - 0.35) / 0.65;
    VF.draw(ctx, 'star', 'fairy', o.x + ca * 6, o.y + sa * 6, { scale: 1.9 * (0.6 + 0.4 * e), frame: (o.t * 14) | 0, alpha: stepA(k) });
    VF.draw(ctx, 'fist', 'fairy', o.x - ca * (14 - 14 * Math.min(1, u * 5)), o.y - sa * (14 - 14 * Math.min(1, u * 5)), { scale: 1.8, alpha: stepA(k) });
    for (let i = 0; i < 5; i++) { const a = o.ang + (i - 2) * 0.7, rr = 10 + 26 * e; sparkleAt(ctx, o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr, 'fairy', 0.9, stepA(1 - u), i); }
    ctx.restore();
  }

  function drawSpiritFly(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const e = o.e;
    if (e && !e.dead && o.t < o.life) {
      const n = o.n | 0;
      if (o.t - o.last >= 0.035 || n === 0) { const i = n % 8; o.px[i] = e.x; o.py[i] = e.y - (e.bodyH || 28) * 0.5 - (e.jumpLift || 0); o.pt[i] = o.t; o.n = n + 1; o.last = o.t; }
    }
    ctx.save(); ctx.globalAlpha = al;
    for (let i = 0; i < 8; i++) {
      if (o.pt[i] < 0) continue;
      const age = o.t - o.pt[i], k = 1 - age / 0.3;
      if (k <= 0) continue;
      sparkleAt(ctx, o.px[i], o.py[i], 'fairy', 0.6 + 0.5 * k, stepA(k), i);
    }
    ctx.restore();
  }

  function drawSpiritDash(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, dx = o.x1 - o.x0, dy = o.y1 - o.y0, len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ca = dx / len, sa = dy / len, nx = -sa, ny = ca, P = VF.colors('fairy');
    ctx.save(); ctx.globalAlpha = al * stepA(1 - u * 0.85);
    for (let d = 0; d < len; d += PX * 1.5) {
      const s = d / len;
      if (s < u * 0.8) continue;
      const w = 7 * (0.2 + 0.8 * s) * (1 - u * 0.4);
      for (let j = -w; j <= w; j += PX) {
        const q = Math.abs(j) / w;
        if (q > 0.6 && H(d | 0, (j | 0) + 30, o.seed) < 0.25) continue;
        blk(ctx, o.x0 + ca * d + nx * j, o.y0 + sa * d + ny * j, q < 0.25 ? '#ffffff' : q < 0.55 ? P[3] : P[2], 1);
      }
    }
    if (!lowFx()) for (let d = 14; d < len; d += 26) sparkleAt(ctx, o.x0 + ca * d + nx * Math.sin(d) * 6, o.y0 + sa * d + ny * Math.sin(d) * 6, 'fairy', 0.9, stepA(1 - u), d | 0);
    ctx.restore();
  }

  function drawKissHeal(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, bh = 0;
    ctx.save(); ctx.globalAlpha = al;
    VF.draw(ctx, 'heart', 'kissback', o.x + Math.sin(u * 7) * 4, o.y - 40 * easeOut(u), { scale: 1.1, alpha: stepA(1 - u * 0.9) });
    sparkleAt(ctx, o.x - 10, o.y - 22 * u, 'fairy', 0.7, stepA(1 - u), 1);
    sparkleAt(ctx, o.x + 11, o.y - 30 * u, 'fairy', 0.6, stepA(1 - u), 2);
    ctx.restore();
  }

  // Nuvem de briga parada na frente do Pokémon; cada golpe solta estrelinhas.
  function drawBrawl(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, cx = o.x + Math.cos(o.ang) * o.R * 0.6, cy = o.y + Math.sin(o.ang) * o.R * 0.6;
    const pop = easeOut(o.t / 0.1), out = u > 0.8 ? (u - 0.8) / 0.2 : 0;
    const base = o.R * 0.95 / (17 * PX), sc = base * (0.6 + 0.4 * pop) * (1 + out * 0.3);
    const F = (o.t * 16) | 0, jx = (H(F, 1, o.seed) - 0.5) * 3, jy = (H(F, 2, o.seed) - 0.5) * 3;
    ctx.save(); ctx.globalAlpha = al * (1 - out);
    VF.draw(ctx, 'brawl', 'brawl', cx + jx, cy + jy, { scale: sc, frame: F % 3 });
    for (const p of o.pops) {
      const a = o.t - p.t0; if (a < 0 || a > 0.22) continue;
      const k = a / 0.22, rr = o.R * 0.15 + o.R * 0.5 * easeOut(k);
      sparkleAt(ctx, cx + Math.cos(p.a) * rr, cy + Math.sin(p.a) * rr, 'fairy', 1.1, stepA(1 - k), p.s);
      VF.draw(ctx, 'star', 'fairy', cx + Math.cos(p.a + 0.9) * rr * 0.8, cy + Math.sin(p.a + 0.9) * rr * 0.8, { scale: 0.9, alpha: stepA(1 - k), frame: p.s });
    }
    ctx.restore();
  }

  // =====================================================================
  //  API dos FX
  // =====================================================================
  function petalBurst(x, y, twin) {
    G.FX.ring(x, y - 6, 8, twin ? 70 : 56, twin ? '#b4bcf0' : '#ffc4e6', 0.3, 2);
    const n = lowFx() ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + Math.random(), v = rnd(60, 100);
      G.FX.sp('sparkle', twin ? 'moon' : 'fairy', x, y - 8, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, life: 0.35, scale: 0.9 });
    }
  }
  function dazzle(x, y, R) { return add({ k: 'dazzle', x, y, R: R || 72, big: R > 80, life: 0.45 }); }
  function echoRing(x, y, R, col, vis, idx, n) {
    if (typeof col === 'number') { n = idx; idx = col; }              // forma curta (x,y,R,idx,n,evo) usada no preview
    return add({ k: 'echo', x, y, R: R || 90, idx: idx | 0, n: n || 3, evo: (n | 0) >= 4, life: 0.4 });
  }
  function charmHearts(e, dur) {
    for (const o of list) if (o.k === 'charm' && o.e === e) { o.t = 0; o.life = dur || 1.2; return o; }
    return add({ k: 'charm', e, x: e.x, y: e.y, life: dur || 1.2 });
  }
  function kissHeal(x, y) { return add({ k: 'kheal', x, y, life: 0.75 }); }
  function moonImpact(x, y, R, evo) { return add({ k: 'mburst', x, y, R: R || 66, evo: !!evo, life: 0.65 }); }
  function lockBurst(x, y, R, pull) { return add({ k: 'lburst', x, y, R: R || 62, pull: !!pull, n: pull ? 10 : 7, life: 0.6 }); }
  function spiritHit(x, y, ang) { return add({ k: 'shit', x, y, ang: ang || 0, life: 0.34 }); }
  function spiritFly(e, dur) {
    return add({ k: 'sfly', e, life: dur || 0.45, n: 0, last: 0, px: new Array(8).fill(0), py: new Array(8).fill(0), pt: new Array(8).fill(-9) });
  }
  function spiritDash(x0, y0, x1, y1) { return add({ k: 'sdash', x0, y0, x1, y1, life: 0.4 }); }
  /** Cada chamada é um golpe (step 0..total-1): golpes seguidos (≤0,5 s, perto) entram na mesma nuvem. */
  function brawl(x, y, ang, R, col, vis, step, total) {
    const pop = { t0: 0, a: ang, s: (Math.random() * 9) | 0 };
    if (step) for (const o of list) if (o.k === 'brawl' && o.t < 0.6 && Math.abs(o.x - x) < 40 && Math.abs(o.y - y) < 40) {
      pop.t0 = o.t; o.pops.push(pop);
      if (o.pops.length > 5) o.pops.shift();
      o.life = o.t + 0.32;
      return o;
    }
    return add({ k: 'brawl', x, y, ang: ang || 0, R: R || 50, life: 0.42 + 0.12 * Math.max(0, (total | 0) - 1), pops: [pop] });
  }
  function moonShard(x, y, ang) {
    const n = lowFx() ? 1 : 2;
    for (let i = 0; i < n; i++) G.FX.sp('sparkle', 'moon', x + Math.cos(ang) * 8, y + Math.sin(ang) * 8, { vx: Math.cos(ang) * 90 + rnd(-20, 20), vy: Math.sin(ang) * 90 + rnd(-20, 20), life: 0.3, scale: 0.9 });
  }
  /** Contrato do combate: (x, y, r, col, vis). `pull` (evolução) vem dos campos vistos no chão. */
  function fairyLockBurst(x, y, r) {
    let pull = false;
    for (const q of lockPos) if (Math.abs(q.x - x) < 8 && Math.abs(q.y - y) < 8) pull = true;
    return lockBurst(x, y, r, pull);
  }
  const lockPos = [];

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.t >= o.life) list.splice(i, 1);
    }
  }
  function draw(ctx) {
    for (const o of list) {
      if (o.team && G.Settings.skillAlpha() <= 0) continue;
      try {
        if (o.k === 'charm' || o.k === 'sfly' || o.k === 'kheal') {
          (o.k === 'charm' ? drawCharm : o.k === 'sfly' ? drawSpiritFly : drawKissHeal)(ctx, o); continue;
        }
        if (o.k === 'sdash') { if (sees((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, Math.hypot(o.x1 - o.x0, o.y1 - o.y0) + 80)) drawSpiritDash(ctx, o); continue; }
        if (!sees(o.x, o.y, (o.R || 40) + 60)) continue;
        if (o.k === 'dazzle') drawDazzle(ctx, o);
        else if (o.k === 'echo') drawEcho(ctx, o);
        else if (o.k === 'mburst') drawMoonBurst(ctx, o);
        else if (o.k === 'lburst') drawLockBurst(ctx, o);
        else if (o.k === 'shit') drawSpiritHit(ctx, o);
        else if (o.k === 'brawl') drawBrawl(ctx, o);
      } catch (e) { /* um VFX não derruba o quadro */ }
    }
  }
  function clear() { list = []; }

  // ---- ligações ----
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, {
    'fairy-wind': drawPetalShot, 'draining-kiss': drawKiss, 'play-rough': drawBrawlRoll, 'moonblast': drawMoonShard
  });

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSp = fx.sp;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.fairyKeep) clear(); };
  // Partículas dos buffs (o combate sempre pede vy:-70, life:0.6): Geocontrol = brilhos subindo em coluna,
  // Luz de Luna = brilhos de luar que caem devagar.
  fx.sp = (shape, pal, x, y, o = {}) => {
    if (shape === 'sparkleup') return baseSp('sparkle', pal, x, y, { vx: rnd(-6, 6), vy: -56, life: 0.8, scale: 1.1 });
    if (shape === 'moonglow') return baseSp('sparkle', pal, x, y - 36 - rnd(0, 14), { vx: rnd(-8, 8), vy: 22, life: 1.2, scale: 1.1 });
    return baseSp(shape, pal, x, y, o);
  };
  fx.fairySwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, { petalBurst, dazzle, echoRing, charmHearts, kissHeal, moonImpact, moonShard, lockBurst, fairyLockBurst, spiritHit, spiritFly, spiritDash, brawl });
  VF.drawFairyRing = drawFairyRing; VF.drawMoonFall = drawMoonFall; VF.drawMoonShadow = drawMoonShadow;

  // Os campos 'mine' (Cerrojo Feérico) e 'meteor' (Fuerza Lunar) do combate: pendura-se o desenho depois do padrão.
  // G.Combat carrega depois deste arquivo, então o gancho é instalado no primeiro update.
  let hooked = false;
  function hook() {
    if (hooked || !G.Combat || !G.Combat.drawGroundFields || !G.Combat.drawAirFields || !G.Combat.ctx) return;
    hooked = true;
    const baseG = G.Combat.drawGroundFields, baseA = G.Combat.drawAirFields;
    G.Combat.drawGroundFields = function (ctx) {
      baseG.apply(this, arguments);
      const sk = G.Settings.skillAlpha();
      if (sk <= 0) return;
      lockPos.length = 0;
      for (const f of G.Combat.ctx.fields) {
        if (f.gone || !f.m || !sees(f.x, f.y, 90)) continue;
        if (f.kind === 'mine' && f.m.lockPull) lockPos.push(f);
        try {
          if (f.kind === 'mine' && f.m.id === 'fairy-lock') drawFairyRing(ctx, f, sk);
          else if (f.kind === 'meteor' && f.m.id === 'moonblast') drawMoonShadow(ctx, f, sk);
        } catch (e) { /* o VFX não derruba o quadro */ }
      }
    };
    G.Combat.drawAirFields = function (ctx) {
      baseA.apply(this, arguments);
      const sk = G.Settings.skillAlpha();
      if (sk <= 0) return;
      for (const f of G.Combat.ctx.fields) {
        if (f.kind !== 'meteor' || f.gone || !f.m || f.m.id !== 'moonblast' || !sees(f.x, f.y, 260)) continue;
        moons.add(f);
        try { drawMoonFall(ctx, f, sk); } catch (e) { /* idem */ }
      }
    };
  }
  // O combate remove o campo da lua no estouro e não chama FX: o desenho do estouro nasce quando o campo some já caindo.
  const moons = new Set();
  const upd2 = fx.update;
  fx.update = dt => {
    if (!hooked) hook();
    if (moons.size && G.Combat && G.Combat.ctx) {
      const fl = G.Combat.ctx.fields;
      for (const f of moons) {
        if (fl.includes(f) && !f.gone) continue;
        moons.delete(f);
        if (f.t >= f.fall * 0.75 && sees(f.x, f.y, 100)) moonImpact(f.x, f.y, f.r, !!(f.m && f.m.shards));
      }
    }
    upd2(dt);
  };

  // ---- ligação dos golpes ao visual (G.VFX.MOVE, exportado por vfx.js) ----
  Object.assign(VF.MOVE, {
    'fairy-wind':      { proj: 'petal' },                                   // desenho: PROJ_DRAW['fairy-wind']
    'dazzling-gleam':  { aura: 'star' },
    'draining-kiss':   { proj: 'heart' },                                   // desenho: PROJ_DRAW['draining-kiss']
    'play-rough':      { melee: 'brawl', proj: 'brawl' },                   // arco: FX.slash → FX.brawl · nuvem rolando: PROJ_DRAW['play-rough']
    'disarming-voice': { proj: 'note' },
    'moonblast':       { proj: 'none', pal: 'moon' },                      // queda: drawMoonFall (campo); lascas: PROJ_DRAW['moonblast']
    'fairy-lock':      { proj: 'sparkle' },                                // o anel: drawFairyRing (campo)
    'spirit-break':    { proj: 'sparkle', melee: 'spirit' },               // estela de brilhos na investida · soco: FX.slash → FX.spiritHit
    'geomancy':        { buff: 'sparkleup', pal: 'fairy' },
    'moonlight':       { buff: 'moonglow', pal: 'moon' }
  });
})();
