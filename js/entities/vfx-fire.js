/* ============ vfx-fire.js — visual de los ataques de Fuego ============
 * Estende G.VFX e G.FX (carregar DEPOIS de vfx.js, fx.js e vfx-poison.js). Pixel art em blocos de PX.
 * Ficha: docs/ataques/fogo-fichas.md (alternativa A de cada golpe). Sempre `pal` (vis.pal) por causa da skin de Halloween.
 *
 *   PAL.wisp / blueflame / lava / hotfire / holy   azul-violeta (Fuego Fatuo) / chama azul (núcleo do Lanzallamas evo, Nitro cheio)
 *                                                  / rocha de lava / chama quase branca (Rueda Fuego no máximo) / dourado (Fuego Sagrado)
 *   SHAPES lavarock                                rocha escura com rachaduras laranja (Erupción)
 *   PROJ_DRAW['ember']          Ascuas: cresce com a distância (p.ox/p.oy = origem; p.src.grow; p.src.star = evolução)
 *   BEAM_DRAW.overheat          Sofoco: cone curto e grosso, branco-amarelo com borda laranja
 *   FX.beam(..., { heat, blue })    (fx.js) cor do Lanzallamas: heat 0..1 (número ou função) clareia o jato; blue = núcleo azul (evolução)
 *   FX.fireBlastStar(x,y,R,pal)     estrela 大 de cinco braços (impacto da Llamarada)
 *   FX.combust(x,y,dmg,opt)         Combustão: clarão + coluna de chama + número (opt: bodyH, big, pal)
 *   FX.stoke(e | x,y)               labareda ao avivar a queimadura (Onda Ígnea)
 *   FX.scorch(e | x,y)              fumacinha preta (Lanzallamas com o calor no máximo)
 *   FX.emberHop(x0,y0,x1,y1,delay)  brasas em arco do morto até o vizinho («Incendio»)
 *   FX.fireHold(e,dur,orb)          laço de chama no inimigo preso pelo Giro Fuego (+ linha de brasas até o orbe)
 *   FX.fireRing(owner,R,left,pal)   anel contínuo do Fuego Sagrado (chamar a cada tique; vale `left` s depois)
 *   FX.hazeZone(x,y,R,dur)          miragem da Onda Ígnea (ar ardendo); VF.drawHeatHaze(ctx,x,y,R,now,alpha,tick)
 *   FX.wispLure(f,R) | wispTrail(x,y)  aura que atrai (evolução) / faíscas frias da lanterna
 *   FX.flameWheel(owner,heat)       roda de chamas em volta do Pokémon (heat 0..1); chamar a cada tique
 *   FX.loopBlaze(pts | x,y,R)       laço fechado da Rueda Fuego: o interior estoura
 *   FX.nitroFlames(owner,n,max)     chamas nos pés e pontinhos de Nitro; no máximo, chama azul
 *   FX.overheatCharge(owner,at,pal) carga do Sofoco (brilho branco, partículas sugadas, ar tremendo)
 *   FX.flameLine(x0,y0,x1,y1,delay) linha de chama de um inimigo queimando até o Pokémon (combustAll)
 *   FX.firePunch(x,y,ang,reach)     soco de fogo (FX.slash com melee 'firepunch' chama isto)
 *   FX.torch(e,dur,opt)             inimigo-tocha (opt.R = raio de contágio, opt.thrown)
 *   FX.torchSpark(x0,y0,x1,y1)      faísca da tocha para um vizinho
 *   FX.fireBurst(x,y,R,pal)         explosão laranja (queda da tocha arremessada)
 *   FX.lavaImpact(x,y,R,giant)      impacto da rocha de lava (mancha escura 0,5 s + estilhaços)
 *   FX.eruptionVent(x,y)            jorro de fumaça para cima no lançamento
 *   VF.drawLavaRock(ctx,f,now,sk)   rocha no arco do Pokémon até f.x,f.y (campo 'meteor' com f.ox,f.oy)
 *   VF.drawTorch(ctx,x,y,now,alpha,scale) · VF.drawFireRing(ctx,x,y,R,now,alpha,pal)
 */
(() => {
  const PX = G.Sprites.PX;
  const VF = G.VFX;
  const H = (a, b, c) => G.U.hash(a, b, c);
  const snap = v => Math.round(v / PX) * PX;
  const lowFx = () => G.Settings && G.Settings.fx === 0;
  const sees = (x, y, m) => !G.Camera || !G.Camera.sees || G.Camera.sees(x, y, m);
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeOut = u => 1 - Math.pow(1 - c01(u), 3);
  const team = () => !!(G.FX.teamFxActive && G.FX.teamFxActive());
  const TAU = 6.2832;
  const rnd = (a, b) => G.U.rand(a, b);
  const LIFT = () => G.LIFT || 18;

  VF.PAL.wisp = ['#14083a', '#3b2a9c', '#6a58e8', '#a9a0ff', '#f3f0ff'];
  VF.PAL.blueflame = ['#06204a', '#1a5ad0', '#3aa0ff', '#9adcff', '#f0fcff'];
  VF.PAL.lava = ['#1a0c08', '#3a2218', '#6a4030', '#ff6a1f', '#ffd060'];
  VF.PAL.hotfire = ['#c8421a', '#ff8a2a', '#ffd060', '#fff4c0', '#ffffff'];
  VF.PAL.holy = ['#7a3a00', '#d98a10', '#ffcc33', '#fff0a0', '#ffffff'];
  const COL = pal => VF.colors(pal || 'fire');
  const SMOKE = ['#241c1a', '#3e332f', '#5e5049'];

  // ---------------- utilidades de pixel ----------------
  function blk(ctx, x, y, col, a, s) {
    if (a <= 0) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a; ctx.fillStyle = col;
    const z = (s || 1) * PX;
    ctx.fillRect(snap(x), snap(y), z, z);
    ctx.globalAlpha = A;
  }
  function disk(ctx, cx, cy, r, col, a, ry) {
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a; ctx.fillStyle = col;
    const rY = ry || r;
    for (let j = -rY; j <= rY; j += PX) for (let i = -r; i <= r; i += PX) {
      if ((i * i) / (r * r + 0.01) + (j * j) / (rY * rY + 0.01) <= 1) ctx.fillRect(snap(cx + i), snap(cy + j), PX, PX);
    }
    ctx.globalAlpha = A;
  }
  function glow(ctx, x, y, r, a, c0, c1) {
    if (a <= 0 || r < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(' + (c0 || '255,226,150') + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + (c1 || '255,90,20') + ',' + (a * 0.4) + ')');
    g.addColorStop(1, 'rgba(120,20,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // língua de chama em tela: base em (x,y) apontando para `ang`; blocos alinhados à grade em qualquer ângulo
  function tongue(ctx, x, y, ang, len, hw, now, seed, P, a) {
    if (len < PX * 2) return;
    const ca = Math.cos(ang), sa = Math.sin(ang), tm = (now * 13) | 0, st = PX * 0.85;
    const A = ctx.globalAlpha;
    if (a != null && a < 1) ctx.globalAlpha = A * a;
    for (let d = 0; d <= len; d += st) {
      const t = d / len, n = H((d / PX) | 0, tm, seed);
      const half = Math.max(PX * 0.55, hw * Math.pow(1 - t, 0.85) * (0.8 + 0.4 * n));
      const wob = Math.sin(d * 0.11 - now * 14 + seed) * PX * 0.9 * t;
      if (t > 0.72 && n < 0.25 + (t - 0.72) * 1.6) continue;
      for (let o = -half; o <= half; o += st) {
        const r = Math.abs(o) / half;
        ctx.fillStyle = r < 0.3 && t < 0.6 ? P[4] : r < 0.62 ? P[3] : r < 0.88 ? P[2] : P[1];
        const oo = o + wob;
        ctx.fillRect(snap(x + ca * d - sa * oo), snap(y + sa * d + ca * oo), PX, PX);
      }
    }
    ctx.globalAlpha = A;
  }
  const flame = (ctx, x, y, h, hw, now, seed, P, a) => tongue(ctx, x, y, -Math.PI / 2, h, hw, now, seed, P, a);
  function ringDots(ctx, cx, cy, rx, ry, col, al, a0, step) {
    const n = Math.max(8, Math.ceil(rx * TAU / (PX * (step || 2))));
    for (let i = 0; i < n; i++) { const a = (a0 || 0) + i / n * TAU; blk(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, col, al); }
  }
  // barra reta de chama (braços da estrela): sólida, sem ondular
  function bar(ctx, x, y, ang, len, hw0, P, now, seed, fade) {
    const ca = Math.cos(ang), sa = Math.sin(ang), st = PX * 0.85;
    for (let d = 0; d <= len; d += st) {
      const t = d / Math.max(1, len);
      const half = Math.max(PX * 0.6, hw0 * (1 - 0.5 * t) * (1 - fade * 0.6));
      const n = H((d / PX) | 0, (now * 16) | 0, seed);
      for (let o = -half; o <= half; o += st) {
        const r = Math.abs(o) / half;
        if (r > 0.8 && n < 0.3 + t * 0.3) continue;
        ctx.fillStyle = r < 0.28 ? P[4] : r < 0.55 ? P[3] : r < 0.85 ? P[2] : P[1];
        ctx.fillRect(snap(x + ca * d - sa * o), snap(y + sa * d + ca * o), PX, PX);
      }
    }
  }

  // ---------------- sprites ----------------
  Object.assign(VF.SHAPES, {
    // rocha de lava: bloco escuro irregular com rachaduras laranja (usar pal 'lava'); o brilho das fendas pisca por quadro
    lavarock: { w: 13, h: 11, frames: 3, gen(P, f) {
      P.fill((x, y) => {
        const dx = (x - 6) / 5.4, dy = (y - 5.2) / 4.5;
        const e = Math.hypot(dx, dy) + (H(x, y, 31) - 0.5) * 0.42;
        if (e > 1) return null;
        return dx + dy < -0.9 ? 'm' : dx + dy > 0.7 ? 'd' : (H(x, y, 7) < 0.35 ? 'm' : 'd');
      });
      const crack = [[3, 3], [4, 4], [5, 4], [5, 5], [6, 6], [7, 6], [8, 7], [8, 8], [7, 5], [8, 4], [9, 4], [4, 7], [3, 8]];
      crack.forEach(([x, y], i) => { if (P.get(x, y)) P.set(x, y, (i + f) % 4 === 0 ? 'w' : 'l'); });
      P.outline();
    } }
  });

  // =====================================================================
  //  ASCUAS: brasa que cresce com a distância
  // =====================================================================
  function drawEmber(ctx, p, L, alpha) {
    const m = p.src || {}, grow = m.grow || 0, P = COL(p.vis && p.vis.pal);
    const dist = p.ox != null ? Math.hypot(p.x - p.ox, p.y - p.oy) : Math.hypot(p.vx || 0, p.vy || 0) * (p.t || 0);
    const k = c01(dist / 320), g = grow ? k : 0, now = p.t || 0;
    const mult = 1 + 1.2 * grow * g, base = (p.r || 7) / 7;
    const sc = (p.drawScale != null ? p.drawScale : base) * mult;
    const ang = Math.atan2(p.vy || 0, p.vx || 1), x = p.x, y = p.y - L;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    ctx.save(); ctx.globalAlpha = alpha;
    glow(ctx, x, y, 22 * sc + 8, 0.34 + 0.2 * g);
    // rastro: mais longo e mais denso conforme cresce
    const n = 3 + Math.round(5 * g);
    for (let i = n; i >= 1; i--) {
      const rr = (5.5 * sc) * (1 - i / (n + 2));
      if (rr >= PX * 0.8) disk(ctx, x - ca * i * 6 * sc, y - sa * i * 6 * sc - i * 0.4, rr, i < 3 ? P[3] : i < 5 ? P[2] : P[1], 0.5 - i * 0.04);
    }
    VF.draw(ctx, 'fire', p.vis && p.vis.pal || 'fire', x, y, { angle: ang, scale: sc, frame: Math.floor(now * 14) });
    if (k > 0.45) {                                                  // núcleo amarelo-branco no fim do voo
      const kk = (k - 0.45) / 0.55;
      disk(ctx, x + ca * 2 * sc, y + sa * 2 * sc, 4.2 * sc * (0.5 + 0.5 * kk), P[3], 0.8);
      disk(ctx, x + ca * 2.5 * sc, y + sa * 2.5 * sc, 2.6 * sc * kk, P[4], 1);
    }
    if (m.star) {                                                    // evolução: cinco faíscas giram em volta (pré-aviso da estrela)
      for (let i = 0; i < 5; i++) {
        const a = now * 7 + i / 5 * TAU, rr = (6 + 4 * sc) * 1.15;
        blk(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9, i % 2 ? P[4] : P[3], 1);
      }
    }
    if (!lowFx() && Math.sin(now * 40 + p.id) > 0.5) blk(ctx, x - ca * 8 * sc + rnd(-4, 4), y - sa * 8 * sc + rnd(-4, 4) - 2, P[4], 0.9);
    ctx.restore();
  }

  // =====================================================================
  //  SOFOCO: cone curto e grosso
  // =====================================================================
  function overheatBeam(ctx, b, P, now, k) {
    const len = b.len, hw0 = Math.max(PX * 6, b.width / 2), seg = PX * 2, seed = b.seed | 0;
    const grow = c01((b.t || 0) / 0.06 + 0.3);
    for (let d = 0; d < len; d += seg) {
      const t = d / len;
      const env = 0.38 + 0.62 * Math.sqrt(t);
      const tip = t > 0.86 ? 1 - ((t - 0.86) / 0.14) * 0.7 : 1;
      const wob = 0.92 + 0.08 * Math.sin(d * 0.09 - now * 36 + seed);
      const h = Math.max(PX * 2, hw0 * env * tip * wob * (0.55 + 0.45 * k) * grow);
      for (let y = -h; y <= h; y += PX) {
        const r = Math.abs(y) / h, n = H((d / PX) | 0, ((y / PX) | 0) + ((now * 24) | 0), seed + 3);
        if (r > 0.82 && t > 0.6 && n < (t - 0.45)) continue;           // borda rasgada na ponta
        const q = r + (n - 0.5) * 0.12 + t * 0.1;
        ctx.fillStyle = q < 0.46 ? P[4] : q < 0.7 ? P[3] : q < 0.92 ? P[2] : P[1];
        ctx.fillRect(d, snap(y), seg, PX);
      }
    }
    // pulsos claros correndo pelo cone
    ctx.globalAlpha *= 0.9; ctx.fillStyle = P[4];
    for (let i = 0; i < 5; i++) {
      const d = (now * 380 + i * len / 5) % len, t = d / len, h = hw0 * (0.38 + 0.62 * Math.sqrt(t)) * 0.45;
      ctx.fillRect(snap(d), -snap(h), PX * 3, snap(h) * 2);
    }
    ctx.globalAlpha /= 0.9;
    // fagulhas e ar quente além da ponta
    const ns = lowFx() ? 8 : 18;
    for (let i = 0; i < ns; i++) {
      const tt = (now * 14) | 0, d = H(i, tt, 9) * len * 1.12, s = (H(i, tt, 4) - 0.5) * 2;
      ctx.fillStyle = i % 2 ? P[4] : P[3];
      ctx.fillRect(snap(d), snap(s * hw0 * (0.5 + d / len * 0.7)), PX, PX);
    }
    for (let j = 0; j < 4; j++) {                                      // linhas de ar tremendo na frente
      const d = len + 6 + j * 9, y = Math.sin(now * 18 + j * 1.7) * hw0 * 0.5;
      ctx.globalAlpha *= 0.45; ctx.fillStyle = P[3]; ctx.fillRect(snap(d), snap(y), PX * 2, PX); ctx.globalAlpha /= 0.45;
    }
    // boca: clarão branco
    const fr = hw0 * 0.55;
    for (let i = -fr; i <= fr; i += PX) for (let j = -fr; j <= fr; j += PX) {
      const dd = i * i + j * j;
      if (dd <= fr * fr) { ctx.fillStyle = dd < fr * fr * 0.4 ? P[4] : P[3]; ctx.fillRect(snap(i + PX * 2), snap(j), PX, PX); }
    }
  }

  // =====================================================================
  //  TOCHA, ANEL, MIRAGEM, ROCHA DE LAVA
  // =====================================================================
  /** Labareda alta sobre a cabeça do inimigo-tocha. (x,y) = topo da cabeça. */
  VF.drawTorch = function (ctx, x, y, now, alpha, scale, pal) {
    const P = COL(pal), s = scale || 1, a = alpha == null ? 1 : alpha;
    ctx.save(); ctx.globalAlpha = a;
    glow(ctx, x, y - 16 * s, 30 * s, 0.4);
    flame(ctx, x - 6 * s, y + 3, 24 * s + Math.sin(now * 11) * 2, 4.2 * s, now, 7, P);
    flame(ctx, x + 6 * s, y + 3, 22 * s + Math.sin(now * 9 + 1) * 2, 4 * s, now + 0.3, 13, P);
    flame(ctx, x, y + 4, 38 * s + Math.sin(now * 8) * 3, 7 * s, now, 3, P);
    for (let i = 0; i < 5; i++) {
      const ph = (now * 1.3 + i * 0.37) % 1;
      blk(ctx, x + Math.sin(ph * 7 + i * 2) * 11 * s, y - 14 * s - ph * 34 * s, ph < 0.5 ? P[4] : P[3], 1 - ph);
    }
    ctx.restore();
  };

  /** Anel contínuo do Fuego Sagrado (rosca dourado-branca sem buracos) em volta de (x,y). R = raio da órbita. */
  VF.drawFireRing = function (ctx, x, y, R, now, alpha, pal) {
    const P = COL(pal || 'holy'), ry = R * 0.7, band = 14;
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    glow(ctx, x, y, R * 1.05, 0.18, '255,230,150', '255,150,40');
    // chamas que lambem para fora (as maiores) e para dentro
    const nT = lowFx() ? 10 : 18;
    for (let i = 0; i < nT; i++) {
      const a = i / nT * TAU + now * 1.4, c = Math.cos(a), s = Math.sin(a);
      const sw = 0.5 + 0.5 * Math.sin(now * 9 + i * 2.1);
      tongue(ctx, x + c * R, y + s * ry, Math.atan2(s * 0.7 - 0.55, c * 0.6), 12 + 9 * sw, 3.6, now, i * 5, P, 0.95);
    }
    // faixa contínua: 3 camadas de blocos
    const N = Math.ceil(R * TAU / (PX * 1.2));
    for (let l = 0; l < 3; l++) {
      const off = (l - 1) * band * 0.36;
      for (let i = 0; i < N; i++) {
        const a = i / N * TAU, wob = Math.sin(a * 6 - now * 11 + l * 1.3) * 1.4;
        const rx = R + off + wob, rr = ry * (rx / R);
        const n = H(i, (now * 12) | 0, l + 4);
        ctx.fillStyle = l === 1 ? (n < 0.55 ? P[4] : P[3]) : (n < 0.3 ? P[3] : l === 0 ? P[2] : P[1]);
        ctx.fillRect(snap(x + Math.cos(a) * rx), snap(y + Math.sin(a) * rr), PX, PX);
      }
    }
    // brilhos correndo na rosca
    for (let i = 0; i < 7; i++) {
      const a = now * 3.2 + i / 7 * TAU;
      blk(ctx, x + Math.cos(a) * R, y + Math.sin(a) * ry, P[4], 1, 2);
    }
    ctx.restore();
  };

  /** Miragem da Onda Ígnea: ar ardendo no círculo. tick 0..1 = clarão do tique de 1 s. */
  VF.drawHeatHaze = function (ctx, x, y, R, now, alpha, tick, pal) {
    const P = COL(pal), ry = R * 0.8, a0 = alpha == null ? 1 : alpha;
    ctx.save();
    ctx.globalAlpha = a0 * (0.07 + 0.1 * (tick || 0)); ctx.fillStyle = P[2];
    ctx.beginPath(); ctx.ellipse(x, y, R, ry, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a0;
    ringDots(ctx, x, y, R, ry, P[3], 0.55, now * 0.15, 3);
    for (let r = 0; r < 3; r++) {                                       // ondulações concêntricas tremendo
      const rr = R * (0.38 + r * 0.26), n = Math.ceil(rr * TAU / (PX * 3.2));
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + now * (0.3 + r * 0.1), w = Math.sin(a * 7 + now * 5 + r * 2) * 3.5;
        blk(ctx, x + Math.cos(a) * (rr + w), y + Math.sin(a) * (rr + w) * 0.8, P[3], 0.2 + 0.3 * (tick || 0));
      }
    }
    const nl = lowFx() ? 8 : 18;
    for (let i = 0; i < nl; i++) {                                      // fiapos de ar quente subindo
      const ph = (now * 0.55 + H(i, 4, 1)) % 1, ang = H(i, 5, 2) * TAU, rr = Math.sqrt(H(i, 6, 3)) * R * 0.92;
      const bx = x + Math.cos(ang) * rr + Math.sin(now * 4 + i) * 2, by = y + Math.sin(ang) * rr * 0.8 - ph * 26;
      const f = ph < 0.2 ? ph / 0.2 : 1 - (ph - 0.2) / 0.8;
      for (let k = 0; k < 3; k++) blk(ctx, bx + Math.sin(now * 8 + k + i) * 1.5, by - k * PX, k === 0 ? P[4] : P[3], f * 0.5);
    }
    ctx.restore();
  };

  /** Rocha de lava em arco do Pokémon (f.ox,f.oy) até o alvo (f.x,f.y). f.t / f.fall = progresso; f.r escala a rocha gigante. */
  VF.drawLavaRock = function (ctx, f, now, sk) {
    const fall = f.fall || 0.7, k = c01(f.t / fall);
    if (f.t < 0) return;
    const ox = f.ox != null ? f.ox : f.x + 40, oy = f.oy != null ? f.oy : f.y - 170;
    const dist = Math.hypot(f.x - ox, f.y - oy), ah = 38 + dist * 0.3;
    const P = COL('fire');
    const pos = kk => ({
      x: ox + (f.x - ox) * kk,
      y: oy + (f.y - oy) * kk - (LIFT() * 1.1) * (1 - kk) - Math.sin(Math.PI * kk) * ah - 4 * kk
    });
    const giant = (f.r || 48) >= 70, sc = (giant ? 2.4 : 1.35) * (f.rockScale || 1);
    ctx.save(); ctx.globalAlpha = sk == null ? 1 : sk;
    // rastro de fumaça + brasas ao longo do arco
    for (let i = 7; i >= 1; i--) {
      const kk = k - i * 0.035;
      if (kk <= 0) continue;
      const q = pos(kk), fa = 1 - i / 8;
      disk(ctx, q.x + Math.sin(now * 9 + i) * 1.5, q.y + i * 0.8, (3.4 + (8 - i) * 0.25) * (giant ? 1.8 : 1), SMOKE[i % 3], 0.5 * fa);
      if (i % 2) blk(ctx, q.x + rnd(-3, 3), q.y + rnd(-3, 3), i < 4 ? P[4] : P[3], fa);
    }
    const c = pos(k);
    glow(ctx, c.x, c.y, 18 * sc, 0.4);
    VF.draw(ctx, 'lavarock', 'lava', c.x, c.y, { angle: now * 5 + (f.x | 0) * 0.1, scale: sc, frame: Math.floor(now * 10) });
    ctx.restore();
  };

  // =====================================================================
  //  FX: lista própria
  // =====================================================================
  let list = [];
  function add(o) {
    if (list.length >= 100) list.shift();
    if (o.t == null) o.t = 0;
    o.team = team(); o.seed = o.seed || ((Math.random() * 999) | 0);
    list.push(o); return o;
  }
  const ex = e => e.x, ey = (e, k) => e.y - (e.bodyH || 30) * k;

  function fireBlastStar(x, y, R, pal) {
    add({ k: 'star', x, y, R: R || 64, pal, life: 0.55 });
    G.FX.burst(x, y, '#ffb22e', 8, 150);
  }
  function combust(x, y, dmg, opt) {
    opt = opt || {};
    add({ k: 'combust', x, y, bodyH: opt.bodyH || 28, big: !!opt.big, pal: opt.pal, R: 50, life: opt.big ? 0.95 : 0.75 });
    G.FX.burst(x, y, '#fff2a0', 8, 150);
    if (dmg != null && dmg > 0) G.FX.dmgText(x, y - (opt.bodyH || 28) - 6, Math.round(dmg), '#ff9a3c', true);
  }
  // Onda Ígnea acerta dezenas de inimigos por vez: um clarão por inimigo (reinicia em vez de empilhar) e teto de 10 na tela.
  const STOKE_MAX = 10;
  function stoke(e, y) {
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.k !== 'stoke') continue;
      if (typeof e === 'object' && o.e === e) { if (o.t > 0.15) o.t = 0.15; return; }
      n++;
    }
    if (n >= STOKE_MAX) return;
    if (typeof e === 'object') add({ k: 'stoke', e, life: 0.55, pal: y });
    else add({ k: 'stoke', x: e, y, bodyH: 30, life: 0.55 });
  }
  function scorch(e, y) {
    if (typeof e === 'object') add({ k: 'scorch', e, life: 1.0 });
    else add({ k: 'scorch', x: e, y, life: 1.0 });
  }
  function emberHop(x0, y0, x1, y1, delay) { add({ k: 'hop', x: x0, y: y0, x1, y1, d: delay || 0, life: 0.5 + (delay || 0) }); }
  function fireHold(e, dur, orb) { add({ k: 'hold', e, orb, life: dur || 0.6 }); }
  function fireRing(owner, R, left, pal) {
    const ex0 = list.find(o => o.k === 'ring' && o.owner === owner && Math.abs(o.R - R) < 1);
    if (ex0) { ex0.left = left || 0.4; return ex0; }
    return add({ k: 'ring', owner, R, pal, left: left || 0.4, life: 9999 });
  }
  // Recastar parado no mesmo lugar prolonga a miragem que já existe em vez de empilhar outra (cada uma custa ~1000 retângulos por quadro).
  function hazeZone(x, y, R, dur) {
    for (const o of list) {
      if (o.k === 'haze' && Math.abs(o.x - x) < 45 && Math.abs(o.y - y) < 45 && o.R <= R * 1.2 && o.R >= R * 0.8) { o.life = Math.max(o.life, o.t + (dur || 2.5)); o.R = R; return o; }
    }
    return add({ k: 'haze', x, y, R, life: dur || 2.5 });
  }
  function wispLure(f, R) {
    const ex0 = list.find(o => o.k === 'lure' && o.f === f);
    if (ex0) { ex0.left = 0.35; return ex0; }
    return add({ k: 'lure', f, R: R || 90, left: 0.35, life: 9999 });
  }
  function wispTrail(x, y) {
    if (Math.random() > 0.5 || (G.Settings && G.Settings.fx === 0 && Math.random() > 0.4)) return;
    G.FX.px(x + rnd(-5, 5), y + rnd(-4, 6), VF.PAL.wisp[Math.random() < 0.5 ? 3 : 4], { vx: rnd(-14, 14), vy: rnd(-26, -6), life: 0.55 });
  }
  function flameWheel(owner, heat) {
    const ex0 = list.find(o => o.k === 'wheel' && o.owner === owner);
    if (ex0) { ex0.left = 0.35; ex0.heat = heat || 0; return ex0; }
    return add({ k: 'wheel', owner, heat: heat || 0, left: 0.35, life: 9999 });
  }
  function loopBlaze(a, b, c) {
    let pts, cx, cy, R;
    if (Array.isArray(a)) {
      pts = a.slice(0, 28).map(p => ({ x: p.x, y: p.y }));
      cx = 0; cy = 0; for (const p of pts) { cx += p.x; cy += p.y; } cx /= pts.length; cy /= pts.length;
      R = 0; for (const p of pts) R = Math.max(R, Math.hypot(p.x - cx, p.y - cy));
    } else {
      cx = a; cy = b; R = c || 70; pts = [];
      for (let i = 0; i < 16; i++) pts.push({ x: cx + Math.cos(i / 16 * TAU) * R, y: cy + Math.sin(i / 16 * TAU) * R * 0.75 });
    }
    add({ k: 'loop', pts, x: cx, y: cy, R, life: 0.95 });
  }
  function nitroFlames(owner, n, max) {
    const ex0 = list.find(o => o.k === 'nitro' && o.owner === owner);
    if (ex0) { ex0.left = 0.35; ex0.n = n; ex0.max = max; return ex0; }
    return add({ k: 'nitro', owner, n, max, left: 0.35, life: 9999 });
  }
  function overheatCharge(owner, at, pal) {
    list = list.filter(o => !(o.k === 'charge' && o.owner === owner));
    add({ k: 'charge', owner, at, pal, left: at + 0.1, life: at + 0.1 });
  }
  function flameLine(x0, y0, x1, y1, delay, pal) { add({ k: 'fline', x: x0, y: y0, x1, y1, d: delay || 0, pal, life: 0.4 + (delay || 0) }); }
  function firePunch(x, y, ang, reach, col, vis) {
    add({ k: 'punch', x, y, ang: ang || 0, reach: reach || 40, pal: vis && vis.pal, life: 0.36 });
  }
  function torch(e, dur, opt) {
    opt = opt || {};
    list = list.filter(o => !(o.k === 'torch' && o.e === e));
    add({ k: 'torch', e, R: opt.R || 44, thrown: !!opt.thrown, pal: opt.pal, life: dur || 3 });
  }
  function torchSpark(x0, y0, x1, y1) { add({ k: 'hop', x: x0, y: y0, x1, y1, d: 0, life: 0.3, small: true }); }
  function fireBurst(x, y, R, pal) {
    add({ k: 'fburst', x, y, R: R || 44, pal, life: 0.55 });
    G.FX.burst(x, y - 6, '#ffb22e', 8, 140);
  }
  function lavaImpact(x, y, R, giant) {
    add({ k: 'lava', x, y, R: R || 48, giant: !!giant, life: giant ? 0.95 : 0.7 });
    G.FX.burst(x, y - 6, '#ff6a1f', giant ? 14 : 9, 150);
  }
  function eruptionVent(x, y) { add({ k: 'vent', x, y, life: 0.85 }); }

  // ---- desenho de cada FX ----
  function dStar(ctx, o) {
    const u = o.t / o.life, P = COL(o.pal), ext = easeOut(u / 0.28), fade = u > 0.5 ? (u - 0.5) / 0.5 : 0;
    const arms = [-Math.PI / 2, 0, Math.PI, 0.32 * Math.PI, 0.68 * Math.PI];
    ctx.save(); ctx.globalAlpha = 1 - fade * 0.9;
    glow(ctx, o.x, o.y, o.R * (0.9 + 0.3 * ext), 0.5 * (1 - u));
    arms.forEach((a, i) => bar(ctx, o.x, o.y, a, o.R * ext, PX * 3.4, P, o.t, o.seed + i, fade));
    const r0 = 11 * (1 - u * 0.5);
    disk(ctx, o.x, o.y, r0, P[3], 1); disk(ctx, o.x, o.y, r0 * 0.62, P[4], 1);
    if (u < 0.35) ringDots(ctx, o.x, o.y, 8 + o.R * 0.7 * easeOut(u / 0.35), 8 + o.R * 0.7 * easeOut(u / 0.35) * 0.9, P[4], 1 - u / 0.35, 0, 2);
    ctx.restore();
  }
  function dCombust(ctx, o) {
    const u = o.t / o.life, P = COL(o.pal), z = o.big ? 1.5 : 1, bx = o.x, by = o.y + o.bodyH * 0.5;
    ctx.save();
    if (u < 0.2) {
      const q = u / 0.2;
      glow(ctx, o.x, o.y, (50 + 40 * q) * z, 0.95 * (1 - q * 0.5), '255,255,235', '255,170,70');
      disk(ctx, o.x, o.y, 16 * z * (0.5 + q), '#ffffff', 1 - q * 0.6);
    }
    const e = easeOut(u / 0.3);
    ctx.globalAlpha = c01(1 - (u - 0.55) / 0.45);
    flame(ctx, bx, by, 78 * z * e * (1 - u * 0.35), 10 * z * (1 - u * 0.5), o.t, o.seed, P);
    flame(ctx, bx - 9 * z, by, 44 * z * e, 5 * z, o.t + 0.2, o.seed + 3, P);
    flame(ctx, bx + 9 * z, by, 40 * z * e, 5 * z, o.t + 0.5, o.seed + 6, P);
    ctx.globalAlpha = 1;
    if (u < 0.5) {
      const rr = (8 + 52 * z * easeOut(u / 0.5));
      ringDots(ctx, o.x, o.y, rr, rr * 0.85, P[4], 1 - u / 0.5, 0, 2);
    }
    const ns = lowFx() ? 5 : 11;
    for (let i = 0; i < ns; i++) {
      const hh = H(i, o.seed, 1), ph = c01(u * 1.1 - hh * 0.1);
      blk(ctx, o.x + (H(i, o.seed, 2) - 0.5) * 36 * z, by - 10 - ph * 90 * (0.5 + hh) * z, i % 3 ? P[3] : P[4], 1 - ph, i % 4 ? 1 : 2);
    }
    ctx.restore();
  }
  function dStoke(ctx, o) {
    const e = o.e, x = e ? ex(e) : o.x, fy = e ? e.y : o.y + (o.bodyH || 30) * 0.5, bh = e ? (e.bodyH || 30) : (o.bodyH || 30);
    const u = o.t / o.life, P = COL(o.pal), a = u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1, g = easeOut(u / 0.3);
    ctx.save(); ctx.globalAlpha = a;
    glow(ctx, x, fy - bh * 0.5, bh * 0.9, 0.45 * a);
    flame(ctx, x, fy, (bh * 1.35 + 14) * g, Math.max(6, (e ? e.r : 12) * 0.62), o.t, o.seed, P);
    flame(ctx, x - 6, fy, bh * 0.8 * g, 4, o.t + 0.2, o.seed + 2, P);
    flame(ctx, x + 6, fy, bh * 0.75 * g, 4, o.t + 0.4, o.seed + 5, P);
    if (u < 0.35) ringDots(ctx, x, fy - 2, (e ? e.r : 12) + 22 * easeOut(u / 0.35), (e ? e.r : 12) * 0.6 + 8 * easeOut(u / 0.35), P[4], 1 - u / 0.35, 0, 2);
    ctx.restore();
  }
  function dScorch(ctx, o) {
    const e = o.e, x = e ? ex(e) : o.x, y = e ? ey(e, 0.9) : o.y, u = o.t / o.life;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const ph = c01(u * 1.2 - i * 0.12);
      if (ph <= 0) continue;
      const px = x + Math.sin(ph * 6 + i * 2) * 6 + (i - 2) * 3, py = y - ph * 34;
      disk(ctx, px, py, 3 + ph * 4, SMOKE[i % 3], 0.65 * (1 - ph));
    }
    ctx.restore();
  }
  function dHop(ctx, o) {
    const u = (o.t - o.d) / (o.life - o.d);
    if (u < 0) return;
    const P = COL('fire'), n = o.small ? 2 : 3;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const s = u - i * 0.08;
      if (s <= 0 || s > 1) continue;
      const x = o.x + (o.x1 - o.x) * s, y = o.y + (o.y1 - o.y) * s - Math.sin(Math.PI * s) * (o.small ? 12 : 24);
      disk(ctx, x, y, o.small ? 2.4 : 3.6 - i * 0.5, i === 0 ? P[4] : P[3], 1 - i * 0.25);
      if (i === 0) glow(ctx, x, y, 12, 0.35);
    }
    if (u > 0.82 && !o.small) flame(ctx, o.x1, o.y1, 18 * (1 - (u - 0.82) / 0.18), 4, o.t, o.seed, P);
    ctx.restore();
  }
  function dHold(ctx, o) {
    const e = o.e, u = o.t / o.life, P = COL('fire');
    if (!e || e.dead) return;
    const x = ex(e), y = ey(e, 0.5), r = (e.r || 12) + 6, a = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
    ctx.save(); ctx.globalAlpha = a;
    for (let i = 0; i < 5; i++) {
      const an = o.t * 9 + i / 5 * TAU, c = Math.cos(an), s = Math.sin(an);
      tongue(ctx, x + c * r, y + s * r * 0.75, an + Math.PI / 2, 15, 3.2, o.t, o.seed + i * 3, P);
    }
    ringDots(ctx, x, y, r, r * 0.75, P[3], 0.7, o.t * 9, 2);
    if (o.orb && o.orb.x != null) {                                // linha curta de brasas até a chama que o leva
      const ox = o.orb.x, oy = o.orb.y - LIFT(), n = 6;
      for (let i = 1; i <= n; i++) blk(ctx, x + (ox - x) * i / (n + 1) + Math.sin(o.t * 20 + i) * 2, y + (oy - y) * i / (n + 1), i % 2 ? P[4] : P[3], 0.9);
    }
    ctx.restore();
  }
  function dRing(ctx, o) {
    const ow = o.owner;
    if (!ow) return;
    VF.drawFireRing(ctx, ow.x, ow.y - LIFT(), o.R, performance.now() / 1000, c01(o.left / 0.12), o.pal || 'holy');
  }
  function dHaze(ctx, o) {
    const u = o.t / o.life, a = c01(Math.min(o.t / 0.2, (o.life - o.t) / 0.4));
    const tick = Math.max(0, 1 - (o.t % 1) / 0.25);
    VF.drawHeatHaze(ctx, o.x, o.y, o.R, performance.now() / 1000, a, tick);
  }
  function dLure(ctx, o) {
    const f = o.f;
    if (!f) return;
    const P = VF.PAL.wisp, now = performance.now() / 1000, a = c01(o.left / 0.15);
    ctx.save(); ctx.globalAlpha = a;
    ringDots(ctx, f.x, f.y - 10, o.R, o.R * 0.65, P[2], 0.3, 0, 3);
    const n = 16;
    for (let i = 0; i < n; i++) {
      const ph = (now * 0.7 + i / n * 1.7) % 1, an = i / n * TAU + now * 0.5, r = o.R * (1 - ph);
      blk(ctx, f.x + Math.cos(an) * r, f.y - 10 + Math.sin(an) * r * 0.65, ph > 0.7 ? P[4] : P[3], 0.35 + 0.5 * ph);
    }
    ctx.restore();
  }
  function dWheel(ctx, o) {
    const ow = o.owner;
    if (!ow) return;
    const h = c01(o.heat), P = COL(h > 0.96 ? 'hotfire' : 'fire'), now = performance.now() / 1000;
    const R = 19 + 13 * h, cx = ow.x, cy = ow.y - LIFT() * 0.95, n = 6 + Math.round(4 * h), spin = now * (5 + 11 * h);
    const a = c01(o.left / 0.12);
    ctx.save(); ctx.globalAlpha = a;
    glow(ctx, cx, cy, R * 1.9, 0.22 + 0.2 * h);
    ringDots(ctx, cx, cy, R, R * 0.78, P[2], 0.4, spin, 2);
    for (let i = 0; i < n; i++) {
      const an = spin + i / n * TAU, c = Math.cos(an), s = Math.sin(an);
      tongue(ctx, cx + c * R, cy + s * R * 0.78, an - Math.PI / 2 - 0.3, 11 + 10 * h, 3 + h, now, i * 7 + o.seed, P);
    }
    if (h > 0.96) for (let i = 0; i < 4; i++) blk(ctx, cx + Math.cos(spin * 1.5 + i * 1.6) * R, cy + Math.sin(spin * 1.5 + i * 1.6) * R * 0.78, '#ffffff', 1, 2);
    ctx.restore();
  }
  function dLoop(ctx, o) {
    const u = o.t / o.life, P = COL(o.pal), pts = o.pts;
    ctx.save();
    ctx.globalAlpha = c01(0.55 * (1 - u * 1.2));
    ctx.fillStyle = u < 0.18 ? '#fff4c0' : P[2];
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    if (u < 0.2) glow(ctx, o.x, o.y, o.R * 1.1, 0.7 * (1 - u / 0.2), '255,255,230', '255,160,60');
    const a = c01(1 - (u - 0.45) / 0.55), g = easeOut(u / 0.25);
    ctx.globalAlpha = a;
    for (let i = 0; i < pts.length; i++) {                           // chamas ao longo do contorno
      const p = pts[i], q = pts[(i + 1) % pts.length], seg = Math.hypot(q.x - p.x, q.y - p.y), m = Math.max(1, Math.round(seg / 18));
      for (let j = 0; j < m; j++) {
        const s = j / m;
        flame(ctx, p.x + (q.x - p.x) * s, p.y + (q.y - p.y) * s, (22 + 12 * H(i, j, o.seed)) * g * (1 - u * 0.5), 4, o.t, o.seed + i * 3 + j, P);
      }
    }
    if (!lowFx()) for (let i = 0; i < 12; i++) {                      // brasas no interior
      const hh = H(i, o.seed, 5), an = H(i, o.seed, 6) * TAU, rr = Math.sqrt(hh) * o.R * 0.8, ph = c01(u * 1.2 - hh * 0.2);
      blk(ctx, o.x + Math.cos(an) * rr, o.y + Math.sin(an) * rr * 0.75 - ph * 40, i % 2 ? P[4] : P[3], 1 - ph, 2);
    }
    ctx.restore();
  }
  function dNitro(ctx, o) {
    const ow = o.owner;
    if (!ow) return;
    const max = o.max || 5, q = c01(o.n / max), full = o.n >= max, now = performance.now() / 1000;
    const P = COL(full ? 'blueflame' : 'fire');
    if (o.n <= 0) return;
    const a = c01(o.left / 0.12);
    ctx.save(); ctx.globalAlpha = a;
    const h = 8 + 20 * q, w = 2.6 + 2.6 * q;
    glow(ctx, ow.x, ow.y - 4, 16 + 16 * q, 0.2 + 0.25 * q, full ? '190,230,255' : '255,200,120', full ? '40,120,255' : '255,90,20');
    flame(ctx, ow.x - 8, ow.y - 2, h, w, now, 5, P);
    flame(ctx, ow.x + 8, ow.y - 2, h * 0.9, w, now + 0.3, 9, P);
    if (full) flame(ctx, ow.x, ow.y - 1, h * 1.2, w + 1, now + 0.6, 12, P);
    for (let i = 0; i < max; i++) {                                    // pontinhos de Nitro sobre a cabeça
      const on = i < o.n;
      blk(ctx, ow.x + (i - (max - 1) / 2) * 5 - 1, ow.y - LIFT() * 2.6, on ? (full ? '#9adcff' : '#ffd060') : '#4a3028', on ? 1 : 0.7);
    }
    ctx.restore();
  }
  function dCharge(ctx, o) {
    const ow = o.owner;
    if (!ow) return;
    const u = c01(o.t / o.at), P = COL(o.pal), now = performance.now() / 1000, cx = ow.x, cy = ow.y - LIFT();
    ctx.save();
    glow(ctx, cx, cy, 24 + 30 * u, 0.25 + 0.6 * u, u > 0.6 ? '255,255,245' : '255,214,140', '255,120,30');
    if (u > 0.5) disk(ctx, cx, cy, 14 * (u - 0.4), '#ffffff', 0.5 * u);
    const nP = lowFx() ? 8 : 16;
    for (let i = 0; i < nP; i++) {                                     // partículas sugadas para o corpo
      const ph = (now * (1.4 + 0.8 * u) + H(i, o.seed, 1)) % 1, an = H(i, o.seed, 2) * TAU + ph * 2.2, r = 8 + 64 * (1 - ph);
      blk(ctx, cx + Math.cos(an) * r, cy + Math.sin(an) * r * 0.8, ph > 0.6 ? P[4] : P[3], ph, i % 3 ? 1 : 2);
    }
    for (let r = 0; r < 3; r++) {                                      // ar tremendo em volta
      const rr = 28 + r * 11 + u * 10, n = Math.ceil(rr * TAU / (PX * 3.4));
      for (let i = 0; i < n; i++) {
        const an = i / n * TAU, w = Math.sin(an * 6 + now * 14 + r * 2) * (2 + 3 * u);
        blk(ctx, cx + Math.cos(an) * (rr + w), cy + Math.sin(an) * (rr + w) * 0.85, P[3], 0.16 + 0.22 * u);
      }
    }
    if (u > 0.9) { const q = (u - 0.9) / 0.1; ringDots(ctx, cx, cy, 20 + 30 * q, (20 + 30 * q) * 0.85, '#ffffff', 1 - q * 0.5, 0, 2); }
    ctx.restore();
  }
  function dFline(ctx, o) {
    const u = (o.t - o.d) / (o.life - o.d);
    if (u < 0) return;
    const P = COL(o.pal), s = easeOut(u * 1.1), x = o.x + (o.x1 - o.x) * s, y = o.y + (o.y1 - o.y) * s;
    const ang = Math.atan2(o.y1 - o.y, o.x1 - o.x);
    ctx.save(); ctx.globalAlpha = c01(1.4 - u);
    tongue(ctx, x, y, ang + Math.PI, 40 * (1 - u * 0.4), 4, o.t, o.seed, P);
    disk(ctx, x, y, 4, P[4], 1);
    ctx.restore();
  }
  function dPunch(ctx, o) {
    const u = o.t / o.life, P = COL(o.pal), ca = Math.cos(o.ang), sa = Math.sin(o.ang);
    const run = easeOut(u / 0.3), d = o.reach * (0.25 + 0.7 * run), x = o.x + ca * d, y = o.y + sa * d;
    ctx.save();
    if (u < 0.6) {
      ctx.globalAlpha = u > 0.45 ? 1 - (u - 0.45) / 0.15 : 1;
      tongue(ctx, x, y, o.ang + Math.PI, 30 + 12 * (1 - run), 6, o.t, o.seed, P);                  // cauda de fogo atrás do punho
      tongue(ctx, x - sa * 7, y + ca * 7, o.ang + Math.PI + 0.25, 20, 3, o.t, o.seed + 1, P);
      tongue(ctx, x + sa * 7, y - ca * 7, o.ang + Math.PI - 0.25, 20, 3, o.t, o.seed + 2, P);
      glow(ctx, x, y, 26, 0.5);
      disk(ctx, x, y, 9, P[1], 1); disk(ctx, x, y, 8, P[2], 1); disk(ctx, x - ca * 1.5, y - sa * 1.5, 5.5, P[3], 1); disk(ctx, x - ca * 2, y - sa * 2, 3, P[4], 1);
      for (let k = -1; k <= 1; k++) disk(ctx, x + ca * 6 - sa * 5.5 * k, y + sa * 6 + ca * 5.5 * k, 3.2, P[2], 1);   // nós dos dedos
      for (let k = -1; k <= 1; k++) blk(ctx, x + ca * 8 - sa * 5.5 * k, y + sa * 8 + ca * 5.5 * k, P[4], 1);
    }
    if (u > 0.28) {                                                  // impacto
      const q = c01((u - 0.28) / 0.72), ix = o.x + ca * o.reach, iy = o.y + sa * o.reach;
      ctx.globalAlpha = 1 - q;
      glow(ctx, ix, iy, 34 * (0.5 + q), 0.7 * (1 - q));
      disk(ctx, ix, iy, 9 * (1 - q * 0.6) + 2, P[4], 1);
      for (let i = 0; i < 8; i++) {
        const an = i / 8 * TAU + 0.4, r0 = 8 + 26 * easeOut(q), r1 = r0 + 10 * (1 - q);
        for (let r = r0; r < r1; r += PX) blk(ctx, ix + Math.cos(an) * r, iy + Math.sin(an) * r, i % 2 ? P[3] : P[4], 1);
      }
      ringDots(ctx, ix, iy, 6 + 24 * easeOut(q), 6 + 24 * easeOut(q), P[3], 1 - q, 0, 2);
    }
    ctx.restore();
  }
  function dTorch(ctx, o) {
    const e = o.e;
    if (!e || e.dead) return;
    const now = o.t + o.seed, x = ex(e), top = e.y - (e.bodyH || 30), left = o.life - o.t;
    const k = c01(Math.min(o.t / 0.25, left / 0.5)), P = COL(o.pal);
    ctx.save();
    VF.drawTorch(ctx, x, top, now, 1, (o.thrown ? 1.25 : 1) * (0.4 + 0.6 * k), o.pal);
    flame(ctx, x - (e.r || 12) * 0.7, e.y - 2, (e.bodyH || 30) * 0.7 * k, 4, now, o.seed + 1, P, 0.9);
    flame(ctx, x + (e.r || 12) * 0.7, e.y - 2, (e.bodyH || 30) * 0.6 * k, 4, now + 0.3, o.seed + 2, P, 0.9);
    // pulso de contágio a cada 0,5 s: o aro mostra o alcance da tocha
    const q = (o.t % 0.5) / 0.5;
    if (k > 0.5) {
      const rr = o.R * easeOut(q);
      ctx.globalAlpha = (1 - q) * 0.55 * k;
      ringDots(ctx, x, e.y - 3, rr, rr * 0.55, P[3], 1, 0, 3);
      if (q < 0.3) for (let i = 0; i < 4; i++) { const an = i * 1.57 + o.seed; blk(ctx, x + Math.cos(an) * rr, e.y - 3 + Math.sin(an) * rr * 0.55 - 4, P[4], 1, 2); }
    }
    ctx.restore();
  }
  function dBurst(ctx, o) {
    const u = o.t / o.life, P = COL(o.pal), e = easeOut(u / 0.4);
    ctx.save();
    glow(ctx, o.x, o.y, o.R * 1.5 * (0.5 + e), 0.8 * (1 - u), '255,240,190', '255,130,40');
    ringDots(ctx, o.x, o.y, o.R * e, o.R * e * 0.8, P[4], 1 - u, 0, 2);
    ringDots(ctx, o.x, o.y, o.R * e * 0.7, o.R * e * 0.56, P[3], 1 - u, 0.3, 2);
    ctx.globalAlpha = c01(1 - (u - 0.3) / 0.7);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + o.seed; flame(ctx, o.x + Math.cos(a) * o.R * 0.55 * e, o.y + Math.sin(a) * o.R * 0.45 * e, 26 * e, 5, o.t, o.seed + i, P); }
    ctx.restore();
  }
  function dLava(ctx, o) {
    const u = o.t / o.life, R = o.R, P = COL(), g = o.giant ? 1.4 : 1, e = easeOut(u / 0.3);
    ctx.save();
    ctx.globalAlpha = c01(1 - u / 0.8) * 0.55;                         // mancha escura no chão
    ctx.fillStyle = '#120806';
    ctx.beginPath(); ctx.ellipse(o.x, o.y, R * 0.95, R * 0.6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = c01(1 - u / 0.6) * 0.5; ctx.fillStyle = P[2];
    ctx.beginPath(); ctx.ellipse(o.x, o.y, R * 0.6, R * 0.38, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    if (u < 0.5) {
      glow(ctx, o.x, o.y - 6, R * 1.3 * g, 0.7 * (1 - u * 2), '255,230,160', '255,110,30');
      ringDots(ctx, o.x, o.y, R * e, R * e * 0.6, P[4], 1 - u * 2, 0, 2);
    }
    ctx.globalAlpha = c01(1 - (u - 0.2) / 0.8);
    const nf = o.giant ? 9 : 6;
    for (let i = 0; i < nf; i++) {                                     // estilhaços de rocha em arco
      const hh = H(i, o.seed, 1), an = i / nf * TAU + hh, vx = Math.cos(an) * R * (1.1 + hh), vy = Math.sin(an) * R * 0.55 * (1.1 + hh) - 120 * (0.7 + hh);
      const t = o.t, px = o.x + vx * t, py = o.y + vy * t + 340 * t * t;
      VF.draw(ctx, 'lavarock', 'lava', px, Math.min(py, o.y + 6), { scale: (o.giant ? 0.7 : 0.45) * (0.7 + hh * 0.5), angle: t * 14 + i, frame: i % 3 });
    }
    flame(ctx, o.x, o.y, 26 * g * e * (1 - u * 0.4), 8 * g, o.t, o.seed, P);
    for (let i = 0; i < 5; i++) {                                      // fumaça subindo
      const ph = c01(u * 1.1 - i * 0.07);
      disk(ctx, o.x + (i - 2) * 7 * g + Math.sin(ph * 5 + i) * 3, o.y - 10 - ph * 40 * g, 4 + ph * 5, SMOKE[i % 3], 0.6 * (1 - ph));
    }
    ctx.restore();
  }
  function dVent(ctx, o) {
    const u = o.t / o.life, P = COL();
    ctx.save();
    if (u < 0.35) { glow(ctx, o.x, o.y, 22 * (1 - u / 0.35) + 8, 0.5 * (1 - u / 0.35)); flame(ctx, o.x, o.y, 22 * (1 - u / 0.35), 5, o.t, o.seed, P); }
    for (let i = 0; i < 7; i++) {
      const ph = c01((u - i * 0.06) * 1.25);
      if (ph <= 0) continue;
      disk(ctx, o.x + Math.sin(ph * 5 + i * 1.7) * (4 + 6 * ph) + (i % 3 - 1) * 4, o.y - ph * 62, 3 + ph * 7, SMOKE[i % 3], 0.75 * (1 - ph));
      if (i % 2 && ph < 0.5) blk(ctx, o.x + Math.sin(ph * 6 + i) * 8, o.y - ph * 62, P[3], 1 - ph * 2);
    }
    ctx.restore();
  }

  const DRAW = { star: dStar, combust: dCombust, stoke: dStoke, scorch: dScorch, hop: dHop, hold: dHold, ring: dRing, haze: dHaze, lure: dLure,
                 wheel: dWheel, loop: dLoop, nitro: dNitro, charge: dCharge, fline: dFline, punch: dPunch, torch: dTorch, fburst: dBurst,
                 lava: dLava, vent: dVent };
  const TRACKED = { ring: 1, lure: 1, wheel: 1, nitro: 1 };

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (TRACKED[o.k] || o.k === 'charge') { o.left -= dt; if (o.left <= 0 || (o.owner && o.owner.dead)) list.splice(i, 1); continue; }
      if (o.e && o.e.dead && (o.k === 'torch' || o.k === 'hold')) { list.splice(i, 1); continue; }
      if (o.t >= o.life) list.splice(i, 1);
    }
  }
  function draw(ctx) {
    for (const o of list) {
      if (o.team && G.Settings.skillAlpha() <= 0) continue;
      const px = o.x != null ? o.x : o.e ? o.e.x : o.owner ? o.owner.x : o.f ? o.f.x : 0, py = o.y != null ? o.y : o.e ? o.e.y : o.owner ? o.owner.y : o.f ? o.f.y : 0;
      if (!sees(px, py, (o.R || 40) + 120)) continue;
      const A = ctx.globalAlpha;
      if (o.team) ctx.globalAlpha = A * G.Settings.skillAlpha(1);
      try { const fn = DRAW[o.k]; if (fn) fn(ctx, o); } catch (e) { /* um VFX não derruba o quadro */ }
      ctx.globalAlpha = A;
    }
  }
  function clear() { list = []; }

  // ---- onda: crista branco-amarela e ar quente tremendo (Onda Ígnea) ----
  const basePulse = VF.drawPulse;
  VF.drawPulse = function (ctx, pal, x, y, t, maxR, opt) {
    if (pal !== 'fire') return basePulse.apply(this, arguments);
    opt = opt || {};
    let grow, fade;
    if (opt.directGrow) { grow = c01(t); fade = opt.fade != null ? opt.fade : 1; }
    else {
      t = ((t % 1) + 1) % 1;
      if (t < 0.68) { grow = 1 - Math.pow(1 - t / 0.68, 2.35); fade = 1; } else { grow = 1; fade = t < 0.84 ? 1 : 1 - (t - 0.84) / 0.16; }
    }
    const R = grow * maxR;
    if (fade <= 0.02 || R < PX * 3) return;
    const P = COL('fire'), now = opt.animT != null ? opt.animT : t, A0 = ctx.globalAlpha, ry = 0.9;
    ctx.save();
    ctx.globalAlpha = A0 * fade * 0.13; ctx.fillStyle = P[2];
    ctx.beginPath(); ctx.ellipse(x, y, R, R * ry, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = A0 * fade;
    for (let l = 1; l <= 3; l++) {                                      // ar quente tremendo atrás da frente
      const rr = R - l * 11;
      if (rr < 8) continue;
      const n = Math.ceil(rr * TAU / (PX * 3));
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, w = Math.sin(a * 9 + now * 26 + l * 2) * 2.6;
        blk(ctx, x + Math.cos(a) * (rr + w), y + Math.sin(a) * (rr + w) * ry, l === 1 ? P[3] : P[2], 0.5 - l * 0.1);
      }
    }
    const n = Math.max(12, Math.ceil(R * TAU / (PX * 1.4)));          // crista: faixa fina branco-amarela
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, w = Math.sin(a * 11 - now * 30) * 1.4, nz = H(i, (now * 20) | 0, 3);
      const cx = x + Math.cos(a) * (R + w), cy = y + Math.sin(a) * (R + w) * ry;
      blk(ctx, cx, cy, nz < 0.6 ? P[4] : P[3], 1);
      blk(ctx, x + Math.cos(a) * (R - PX + w), y + Math.sin(a) * (R - PX + w) * ry, P[3], 0.85);
      if (nz > 0.8) blk(ctx, cx + Math.cos(a) * PX * 2, cy + Math.sin(a) * PX * 2 - PX, P[2], 0.9);
    }
    ctx.restore();
  };

  // ---- ligações ----
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, { 'ember': drawEmber });
  VF.BEAM_DRAW.overheat = overheatBeam;

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.fireKeep) clear(); };
  // Só para as páginas de preview: cada cartão guarda a sua lista (o loop limpa o FX a cada cartão).
  fx.fireSwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, { fireBlastStar, combust, stoke, scorch, emberHop, fireHold, fireRing, hazeZone, wispLure, wispTrail, flameWheel, loopBlaze,
                      nitroFlames, overheatCharge, flameLine, firePunch, torch, torchSpark, fireBurst, torchBlast: fireBurst, lavaImpact, eruptionVent });

  // ---- ligação dos golpes ao visual (G.VFX.MOVE, exportado por vfx.js) ----
  Object.assign(VF.MOVE, {
    'ember':       { proj: 'fire', trail: 'ember' },                                  // PROJ_DRAW['ember']
    'will-o-wisp': { proj: 'wisp', shot: 'fire', trail: 'ember', pal: 'wisp' },      // lanterna e chaminhas azul-violeta
    'fire-punch':  { melee: 'firepunch' },                                            // FX.slash → FX.firePunch
    'eruption':    { proj: 'lavarock', pal: 'lava' },                                // rochas: VF.drawLavaRock (ou o campo 'meteor' genérico)
    'overheat':    { beam: 'overheat', proj: 'flamejet' }                             // BEAM_DRAW.overheat
  });
})();
