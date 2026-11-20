/* ============ vfx-flying.js — desenhos próprios dos ataques de Voador (vento) ============
 * Estende G.VFX e G.FX (carregar DEPOIS de vfx.js, fx.js e, se houver, vfx-grass.js). Pixel art em blocos de PX.
 *
 *   PAL.wind / PAL.brave   vento branco-cinza; azul forte só para Pájaro Osado
 *   SHAPES feather, airblade, wisp, featherfall   pena, lâmina de ar, fiapo, pena que cai (buff do Respiro)
 *   PROJ_DRAW.gust         minitornado com fiapos (orbes do Tornado e remolinos soltos)
 *   FX.windStreaks         três linhas de vento ao longo da investida (Golpe Aéreo)
 *   FX.featherBurst        penas que saltam (golpes, impacto do Pájaro Osado)
 *   FX.crossCut            corte em X (Tajo Aéreo evoluído), em V (Golpe Aéreo) ou vertical (execução)
 *   FX.windWall            anel de vento: rajada curta ou muro que dura e segue o dono (Remolino)
 *   FX.windPuff            sopro de 3 fiapos onde um tiro inimigo é apagado
 *   FX.hurricane           funil grande com nuvem, detritos e sombra (devolve o objeto: dá para mexer em x/y)
 *   FX.braveAura           chamas azuis em volta do dono durante a preparação do Pájaro Osado
 *   FX.braveTrail          estela larga de fogo azul da investida
 *   FX.toss / tossLift     sombra do inimigo arremessado e o deslocamento vertical (parábola)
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

  // Vento: mais branco e cinza que o azul do tipo. Brave: azul forte, só para Pájaro Osado.
  G.VFX.PAL.wind = ['#556272', '#97a3b3', '#cdd6e2', '#eff3f9', '#ffffff'];
  G.VFX.PAL.brave = ['#081a4a', '#1c4cb0', '#3a7cff', '#90d2ff', '#ffffff'];

  // ---------------- utilidades de pixel ----------------
  function blk(ctx, x, y, col, a) {
    if (a <= 0) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a; ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), PX, PX);
    ctx.globalAlpha = A;
  }
  function disk(ctx, cx, cy, r, col, a, ry) {
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a; ctx.fillStyle = col;
    const rY = ry || r;
    // Uma linha = um retângulo só (os passos de PX são contíguos após o snap): mesmo pixel, ~20x menos fillRect.
    const r2 = r * r + 0.01, ry2 = rY * rY + 0.01;
    for (let j = -rY; j <= rY; j += PX) {
      const jj = (j * j) / ry2;
      let first = NaN, last = NaN;
      for (let i = -r; i <= r; i += PX) {
        if ((i * i) / r2 + jj <= 1) { if (first !== first) first = i; last = i; }
      }
      if (first === first) { const x0 = snap(cx + first); ctx.fillRect(x0, snap(cy + j), snap(cx + last) - x0 + PX, PX); }
    }
    ctx.globalAlpha = A;
  }
  function glow(ctx, x, y, r, a, c0, c1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(' + (c0 || '255,255,255') + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + (c1 || '170,190,220') + ',' + (a * 0.4) + ')');
    g.addColorStop(1, 'rgba(60,80,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------------- sprites ----------------
  Object.assign(G.VFX.SHAPES, {
    // pena: haste à esquerda, vexilo que alarga e fecha em ponta à direita (usar pal 'wind')
    feather: { w: 15, h: 7, dir: true, gen(P) {
      P.fill((x, y) => {
        const t = (x - 2) / 12;
        if (t < 0 || t > 1) return null;
        const hh = 2.9 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8) * (1 - 0.1 * t);
        const dy = y - 3;
        if (Math.abs(dy) > hh + 0.01) return null;
        return dy < -0.6 ? 'l' : dy > 0.6 ? 'm' : 'l';
      });
      for (let x = 0; x <= 13; x++) P.set(x, 3, x < 3 ? 'd' : 'm');
      P.set(14, 3, 'w');
      for (const x of [4, 6, 8, 10]) { P.set(x, 2, 'w'); P.set(x + 1, 4, 'd'); }
      P.outline();
    } },
    // lâmina de ar: fina e afiada, com 3 fiapos de vento atrás (semitransparentes)
    airblade: { w: 21, h: 7, dir: true, gen(P) {
      P.fill((x, y) => {
        const t = (x - 6) / 14;
        if (t < 0 || t > 1) return null;
        const hh = 2.9 * Math.pow(1 - t, 0.55) * Math.min(1, t * 5 + 0.35);
        const yc = 3 + 0.9 * Math.sin(t * Math.PI);
        const dy = y - yc;
        if (Math.abs(dy) > hh) return null;
        return Math.abs(dy) < 0.7 ? 'w' : dy < 0 ? 'l' : 'm';
      });
      P.outline();
      for (let x = 0; x <= 5; x++) P.set(x, 3, 'L');
      for (let x = 1; x <= 6; x++) { P.set(x, 1, 'L'); }
      for (let x = 0; x <= 4; x++) P.set(x, 5, 'L');
    } },
    // fiapo de vento horizontal (Viento Afín, estela, sopro)
    wisp: { w: 17, h: 5, dir: true, gen(P) {
      for (let x = 2; x <= 16; x++) P.set(x, 2, x < 7 ? 'L' : x < 12 ? 'l' : 'w');
      for (let x = 6; x <= 12; x++) P.set(x, 1, 'L');
      for (let x = 0; x <= 8; x++) P.set(x, 3, 'L');
    } },
    // marcador do buff do Respiro: a pena cai devagar (ver fx.sp abaixo)
    featherfall: { w: 15, h: 7, dir: true, gen(P) { P.set(7, 3, 'w'); } }
  });

  // =====================================================================
  //  PROJÉTIL: minitornado (Tornado)
  // =====================================================================
  function drawGust(ctx, p, L, alpha) {
    const now = p.t, P = G.VFX.colors('wind');
    const Rb = Math.max(8, p.r * 1.15) * (p.fling ? 1.1 : 1), Ht = Rb * 2.4, layers = lowFx() ? 5 : 8;
    const cx = p.x, cy = p.y - L, bot = cy + Ht * 0.5;
    const dirA = p.orb ? (p.oa || 0) + Math.PI / 2 : Math.atan2(p.vy || 0, p.vx || 1);
    ctx.save(); ctx.globalAlpha = alpha;
    // fiapos que ficam para trás da rotação (3, com ondulação)
    const bx = -Math.cos(dirA), by = -Math.sin(dirA) * 0.6;
    const qx = -by, qy = bx;
    for (let k = 0; k < 3; k++) {
      const len = 16 + k * 8, off = (k - 1) * Rb * 0.55;
      for (let s = PX; s < len; s += PX) {
        const w = Math.sin(now * 10 - s * 0.2 + k * 2) * 2 + off;
        const f = 1 - s / len;
        blk(ctx, cx + bx * (Rb * 0.8 + s) + qx * w, cy + by * (Rb * 0.8 + s) + qy * w - Ht * 0.1, f > 0.55 ? P[4] : P[3], 0.8 * f);
      }
    }
    // funil
    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1), rr = Rb * (0.25 + 0.75 * f);
      const y = bot - f * Ht, ryy = rr * 0.32, sway = Math.sin(now * 6 + f * 3) * 1.5 * f;
      disk(ctx, cx + sway, y, rr, P[2], 0.22, ryy);
      const n = Math.max(5, Math.ceil(rr * TAU / (PX * 1.7))), spd = 11 - f * 4;
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU + now * spd + i * 1.3, sy = Math.sin(a);
        const x = cx + sway + Math.cos(a) * rr, yy = y + sy * ryy;
        if (sy < 0) { if (k % 2 === 0) blk(ctx, x, yy, P[1], 0.8); continue; }
        const streak = Math.sin(a * 2 + i * 1.9) > 0.2;
        blk(ctx, x, yy, streak ? P[4] : P[3], 1);
      }
    }
    for (let i = 0; i < 5; i++) { const a = now * 11 + i * 1.256; blk(ctx, cx + Math.cos(a) * Rb * 1.05, cy - Ht * 0.5 - 2 + Math.sin(a) * Rb * 0.34, P[4], 0.85); }
    ctx.restore();
  }

  // =====================================================================
  //  DESENHOS DOS FX (lista própria)
  // =====================================================================
  // Estela do Golpe Aéreo: 3 linhas brancas paralelas, o rabo some primeiro.
  function drawStreaks(ctx, o) {
    const al = skill(o);
    if (al <= 0) return;
    const u = o.t / o.life, dx = o.x1 - o.x0, dy = o.y1 - o.y0, len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ca = dx / len, sa = dy / len, nx = -sa, ny = ca, P = G.VFX.colors(o.brave ? 'brave' : 'wind');
    ctx.save(); ctx.globalAlpha = al * stepA(1 - u * 0.8);
    for (let l = -1; l <= 1; l++) {
      const off = l * o.w, tail = u * 0.85, seed = l + 7;
      for (let d = 0; d < len; d += PX * 1.5) {
        const s = d / len;
        if (s < tail) continue;
        if (H(d | 0, seed, o.seed) < 0.22) continue;                  // falhas: linha pontilhada de vento
        const x = o.x0 + ca * d + nx * off, y = o.y0 + ca * 0 + sa * d + ny * off;
        const th = s > 0.7 ? 2 : 1;
        blk(ctx, x, y, l === 0 ? P[4] : P[3], 1);
        if (th > 1 || l === 0) blk(ctx, x + nx * PX, y + ny * PX, l === 0 ? P[3] : P[2], 0.8);
      }
    }
    // sopro no ponto de chegada
    const e = easeOut(u * 1.5);
    if (o.brave) glow(ctx, o.x1, o.y1, 34 * (1 - u * 0.5), 0.3 * (1 - u), '170,220,255', '58,124,255');
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + o.seed;
      blk(ctx, o.x1 + Math.cos(a) * (6 + 14 * e), o.y1 + Math.sin(a) * (4 + 9 * e), P[4], 1 - u);
    }
    ctx.restore();
  }

  // Cortes: 'x' (dois traços), 'v' (branco e amarelo), 'vert' (execução: vertical branco).
  function drawCut(ctx, o) {
    const al = skill(o);
    if (al <= 0) return;
    const u = o.t / o.life, g = easeOut(u / 0.35), fade = u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55;
    const P = G.VFX.colors('wind');
    ctx.save(); ctx.globalAlpha = al * stepA(fade);
    const stroke = (x0, y0, a, len, core, edge) => {
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let d = 0; d < len * g; d += PX) {
        const f = d / len, th = f > 0.8 ? 0 : 1;
        for (let j = -th; j <= th; j++) {
          const x = x0 + ca * d - sa * j * PX, y = y0 + sa * d + ca * j * PX;
          blk(ctx, x, y, j === 0 ? core : edge, 1);
        }
      }
    };
    const R = o.R;
    if (o.mode === 'v') {
      stroke(o.x - R * 0.7, o.y - R * 0.75, 0.95, R * 0.95, '#ffffff', '#fff36a');
      stroke(o.x + R * 0.7, o.y - R * 0.75, Math.PI - 0.95, R * 0.95, '#fff36a', '#ffffff');
    } else if (o.mode === 'vert') {
      // fatia vertical: afina nas pontas e engrossa no meio, com brilho e faíscas laterais
      const L2 = R * 2;
      for (let d = 0; d < L2 * g; d += PX) {
        const th = Math.round(2.2 * Math.sin(Math.PI * d / L2));
        for (let j = -th; j <= th; j++) blk(ctx, o.x + j * PX, o.y - R + d, Math.abs(j) === th && th > 0 ? '#bfe0ff' : '#ffffff', 1);
      }
      if (u < 0.5) {
        for (let i = 0; i < 6; i++) { const k = (i % 3 + 1) * PX * 3, sd = i < 3 ? -1 : 1; blk(ctx, o.x + sd * (k + u * 10), o.y - R * 0.5 + (i % 3) * R * 0.5, '#ffffff', 1 - u * 2); }
        glow(ctx, o.x, o.y, R * 1.2, 0.35 * (1 - u * 2), '255,255,255', '144,210,255');
      }
    } else {
      stroke(o.x - R * 0.8, o.y - R * 0.8, Math.PI / 4, R * 2.2, '#ffffff', P[3]);
      stroke(o.x + R * 0.8, o.y - R * 0.8, Math.PI * 0.75, R * 2.2, '#ffffff', P[3]);
    }
    if (u < 0.5) disk(ctx, o.x, o.y, R * 0.3 * (1 - u * 1.6), '#ffffff', 0.9, R * 0.22 * (1 - u * 1.6));
    ctx.restore();
  }

  // Anel de vento: rajada (burst) ou muro persistente que segue o dono.
  function drawWall(ctx, o) {
    const ow = o.owner;
    if (ow && ow.dead) return;
    const cx = ow ? ow.x : o.x, cy = (ow ? ow.y : o.y) - 6;
    if (!sees(cx, cy, o.R + 40)) return;
    const u = o.t / o.life, now = performance.now() / 1000, P = G.VFX.colors('wind'), ry = 0.55;
    let al, rr, segs, a0;
    if (o.burst) { al = skill(o) * (o.mul == null ? 1 : o.mul) * (1 - u); rr = o.R * (0.25 + 0.75 * easeOut(u * 1.3)); segs = 4; a0 = u * 2.4; }
    else { al = skill(o) * (o.mul == null ? 1 : o.mul) * Math.min(1, o.t * 4, (o.life - o.t) * 3); rr = o.R; segs = 3; a0 = now * 3.6; }
    if (al <= 0.02) return;
    ctx.save(); ctx.globalAlpha = al;
    const step = PX / Math.max(40, rr), n = Math.ceil((o.burst ? 1.2 : 1.5) / step);
    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < n; k++) {
        const f = k / n, a = a0 + s / segs * TAU - k * step;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * ry, back = Math.sin(a) < 0;
        const col = f < 0.25 ? P[4] : f < 0.65 ? P[3] : P[2], A = (1 - f * 0.9) * (back ? 0.55 : 1);
        blk(ctx, x, y, col, A);
        if (f < 0.75) blk(ctx, x, y + PX, f < 0.3 ? P[3] : P[2], A * 0.8);
        if (f < 0.35) blk(ctx, x, y - PX, P[3], A * 0.7);
      }
    }
    if (!o.burst) {                                                   // anel tênue + fiapos para fora
      const m = lowFx() ? 14 : 26;
      for (let i = 0; i < m; i += 2) { const a = i / m * TAU + now * 0.8; blk(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * ry, P[2], 0.5); }
      for (let i = 0; i < 4; i++) {
        const a = now * 2.2 + i * 1.57, k = (now * 1.6 + i * 0.25) % 1;
        blk(ctx, cx + Math.cos(a) * (rr + k * 12), cy + Math.sin(a) * (rr + k * 12) * ry, P[4], 1 - k);
      }
    }
    ctx.restore();
  }

  // Huracán: sombra, poeira, funil alto, nuvem no topo, detritos e penas girando.
  function drawHurricane(ctx, o) {
    const R = o.R;
    if (!sees(o.x, o.y, R + 60)) return;
    const al = skill(o) * (o.mul == null ? 1 : o.mul) * Math.min(1, o.t * 3, (o.life - o.t) * 2.5);
    if (al <= 0.02) return;
    const now = performance.now() / 1000, P = G.VFX.colors('wind');
    const Ht = R * 1.25, layers = lowFx() ? 8 : 13, ry = 0.4, X = o.x, Y = o.y;
    ctx.save(); ctx.globalAlpha = al;
    ctx.globalAlpha = al * 0.22; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(X, Y + 2, R * 0.95, R * 0.36, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = al;
    // poeira girando na base
    const dust = lowFx() ? 14 : 28;
    for (let i = 0; i < dust; i++) {
      const a = now * 2.4 + i / dust * TAU, rr = R * (0.55 + 0.4 * H(i, 3, o.seed)) + Math.sin(now * 3 + i) * 3;
      blk(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr * ry, i % 3 ? '#a49a88' : P[2], 0.55);
    }
    // funil: da base (f=0) ao topo (f=1)
    const pos = (f, i) => {
      const rr = R * (0.1 + 0.66 * Math.pow(f, 1.15)), sway = Math.sin(now * 2.4 + f * 2.6) * R * 0.07 * f;
      return { rr, sway, y: Y - 4 - f * Ht };
    };
    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1), q = pos(f, i), ryy = q.rr * 0.34;
      disk(ctx, X + q.sway, q.y, q.rr, P[1], 0.3, ryy);
      const spd = 7 - f * 3, n = Math.max(6, Math.ceil(q.rr * TAU / (PX * 1.3)));
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU + now * spd + i * 1.3, sy = Math.sin(a);
        const x = X + q.sway + Math.cos(a) * q.rr, yy = q.y + sy * ryy;
        if (sy < 0) { if (k % 2 === 0) blk(ctx, x, yy, P[1], 0.8); continue; }
        const streak = Math.sin(a * 2 + i * 1.7) > 0.2;
        blk(ctx, x, yy, streak ? P[4] : P[3], 1);
        blk(ctx, x, yy + PX, streak ? P[3] : P[2], 1);
      }
    }
    // detritos e penas
    const deb = lowFx() ? 5 : 10;
    for (let i = 0; i < deb; i++) {
      const f = (now * 0.35 + H(i, 2, o.seed)) % 1, q = pos(f, i);
      const rr = q.rr * 1.08, a = now * (6 - f * 3) + i * 2.4, sy = Math.sin(a);
      const x = X + q.sway + Math.cos(a) * rr, y = q.y + sy * rr * 0.34;
      const fade = Math.min(1, f * 5, (1 - f) * 4) * (sy < 0 ? 0.6 : 1);
      if (i % 3 === 0) G.VFX.draw(ctx, 'feather', 'wind', x, y, { angle: a * 1.7 + now * 4, scale: 0.8, alpha: fade });
      else { blk(ctx, x, y, '#5d6675', fade); blk(ctx, x + PX, y, '#8f99a8', fade * 0.9); if (i % 2) blk(ctx, x, y + PX, '#454c58', fade); }
    }
    // nuvem no topo: bolotas cinza em órbita lenta (as de trás primeiro)
    const topY = Y - 4 - Ht - 4, puffs = lowFx() ? 6 : 10;
    for (const pass of [0, 1]) for (let j = 0; j < puffs; j++) {
      const a = now * 0.55 + j * (TAU / puffs) + H(j, 1, o.seed) * 0.5, front = Math.sin(a) >= 0;
      if (front !== !!pass) continue;
      const rx = R * (0.5 + 0.42 * H(j, 2, o.seed)), r0 = R * (0.17 + 0.1 * H(j, 3, o.seed));
      const x = X + Math.cos(a) * rx, y = topY + Math.sin(a) * rx * 0.3 - H(j, 4, o.seed) * 6;
      disk(ctx, x, y, r0, front ? '#7b8798' : '#5f6a7a', 0.9, r0 * 0.62);
      disk(ctx, x - PX, y - PX * 1.5, r0 * 0.62, front ? '#b4bdca' : '#8e99a9', 0.9, r0 * 0.4);
      if (front) disk(ctx, x - PX * 2, y - PX * 2.5, r0 * 0.3, '#e6ebf2', 0.85, r0 * 0.2);
    }
    ctx.restore();
  }

  // Aura de chamas azuis do Pájaro Osado (preparação: cresce com o tempo).
  function drawBraveAura(ctx, o) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const al = skill(o) * Math.min(1, o.left * 6);
    if (al <= 0.02) return;
    const u = c01(o.t / o.at), now = performance.now() / 1000, P = G.VFX.colors('brave');
    const bh = ow.bodyH || 28, rx = (ow.r || 12) * 1.25 + 4, F = Math.floor(now * 12);
    ctx.save(); ctx.globalAlpha = al;
    glow(ctx, ow.x, ow.y - bh * 0.5, bh * 1.3 + 12 * u, 0.2 * (0.4 + u), '170,220,255', '58,124,255');
    const n = lowFx() ? 8 : 14;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      const a = i / n * TAU + now * 0.6, back = Math.sin(a) < 0;
      if (back === !!pass) continue;
      const sx = ow.x + Math.cos(a) * rx, by = ow.y - 2 + Math.sin(a) * rx * 0.35;
      const h = (8 + 16 * H(i, F, 3)) * (0.35 + 0.65 * u) + bh * 0.25 * (0.4 + 0.6 * u);
      for (let y = 0; y < h; y += PX) {
        const f = y / h, xo = Math.sin(now * 9 + i + y * 0.2) * 1.5;
        const col = f < 0.2 ? P[1] : f < 0.5 ? P[2] : f < 0.82 ? P[3] : P[4];
        blk(ctx, sx + xo, by - y, col, (back ? 0.6 : 1) * (1 - f * 0.35));
        if (f < 0.5) blk(ctx, sx + xo + PX, by - y, P[2], (back ? 0.5 : 0.9));
      }
    }
    for (let i = 0; i < (lowFx() ? 5 : 9); i++) {                      // energia sugada para dentro
      const ph = (u * 1.5 + i / 9 + now * 0.5) % 1, a = i * 2.399 + ph * 4, rr = (1 - ph) * 52 + 8;
      const x = ow.x + Math.cos(a) * rr, y = ow.y - bh * 0.5 + Math.sin(a) * rr * 0.6;
      blk(ctx, x, y, i % 2 ? P[4] : P[3], Math.min(1, ph * 3));
    }
    ctx.restore();
  }

  // Estela larga de fogo azul da investida: estreita no rabo, larga junto da ave.
  function drawBraveTrail(ctx, o) {
    const al = skill(o);
    if (al <= 0) return;
    const u = o.t / o.life, dx = o.x1 - o.x0, dy = o.y1 - o.y0, len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ca = dx / len, sa = dy / len, nx = -sa, ny = ca, P = G.VFX.colors('brave'), F = Math.floor(o.t * 18);
    ctx.save(); ctx.globalAlpha = al * stepA(1 - u * 0.9);
    for (let d = 0; d < len; d += PX * 1.5) {
      const s = d / len;
      if (s < u * 0.85) continue;
      const w = o.w * 0.5 * (0.25 + 0.75 * s) * (1 - u * 0.4) * (0.7 + 0.5 * H(d | 0, 7, F));
      for (let j = -w; j <= w; j += PX) {
        const q = Math.abs(j) / w;
        if (q > 0.55 && H(d | 0, (j | 0) + 40, F) < 0.3) continue;      // borda esfiapada
        const col = q < 0.2 ? '#ffffff' : q < 0.45 ? P[3] : q < 0.75 ? P[2] : P[1];
        blk(ctx, o.x0 + ca * d + nx * j, o.y0 + sa * d + ny * j, col, 1);
      }
    }
    ctx.restore();
  }

  // Arremesso: sombra no chão que encolhe quando o inimigo sobe, com giros de vento.
  function tossLift(t, dur, h) { const u = c01(t / dur); return 4 * u * (1 - u) * h; }
  function drawToss(ctx, o) {
    const al = skill(o);
    if (al <= 0) return;
    if (o.e) { o.x = o.e.x; o.y = o.e.y; }
    const u = c01(o.t / o.life), lift = tossLift(o.t, o.life, o.h), k = 1 - lift / (o.h * 1.6), P = G.VFX.colors('wind');
    ctx.save(); ctx.globalAlpha = al * 0.35; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 1, 13 * k, 4.5 * k, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = al * (1 - u * 0.5);
    for (let i = 0; i < 4; i++) {
      const a = u * 9 + i * 1.57, y = o.y - 2 - lift * 0.4 * (i % 2);
      blk(ctx, o.x + Math.cos(a) * 14, y + Math.sin(a) * 4, i % 2 ? P[4] : P[3], 0.9);
    }
    ctx.restore();
  }


  // Giro rápido (Acróbata): dois arcos de vento girando em volta do corpo e um clarão curto.
  function drawFlip(ctx, o) {
    const ow = o.owner;
    if (!ow) return;
    const al = skill(o);
    if (al <= 0) return;
    const u = c01(o.t / o.life), P = G.VFX.colors('wind');
    const bh = ow.bodyH || 24, cx = ow.x, cy = ow.y - bh * 0.5, rx = (ow.r || 12) + 8 + 6 * u, ry = bh * 0.55;
    ctx.save(); ctx.globalAlpha = al * (1 - u * 0.6);
    for (let s = 0; s < 2; s++) for (let k = 0; k < 16; k++) {
      const a = u * 14 + s * Math.PI - k * 0.11, f = k / 16;
      blk(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, f < 0.3 ? P[4] : f < 0.65 ? P[3] : P[2], 1 - f * 0.8);
    }
    if (u < 0.35) glow(ctx, cx, cy, bh, 0.25 * (1 - u / 0.35), '255,255,255', '170,190,220');
    ctx.restore();
  }
  // "!" de vento: o inimigo recua e perde o golpe.
  function drawFlinch(ctx, o) {
    const al = skill(o);
    if (al <= 0) return;
    const u = c01(o.t / o.life), P = G.VFX.colors('wind'), y = o.y - 10 - 8 * easeOut(u * 2), x = o.x;
    ctx.save(); ctx.globalAlpha = al * stepA(1 - u);
    for (let j = 0; j < 3; j++) { blk(ctx, x - PX, y + j * PX, P[4], 1); blk(ctx, x, y + j * PX, P[3], 1); }
    blk(ctx, x - PX, y + 4 * PX, P[4], 1); blk(ctx, x, y + 4 * PX, P[3], 1);
    const ca = Math.cos(o.ang), sa = Math.sin(o.ang);
    for (let i = 0; i < 3; i++) {                                           // fiapos do tranco, na direção do tiro
      const d = 8 + 18 * easeOut(u * 1.4) + i * 5;
      blk(ctx, o.x + ca * d - sa * (i - 1) * 4, o.y + 10 + sa * d + ca * (i - 1) * 4, i ? P[3] : P[4], 1 - u);
    }
    ctx.restore();
  }
  // Lâmina que se parte: clarão e duas lâminas de ar que se afastam do ponto.
  function drawBladeSplit(ctx, o) {
    const al = skill(o);
    if (al <= 0) return;
    const u = c01(o.t / o.life), e = easeOut(u * 1.3);
    if (u < 0.5) glow(ctx, o.x, o.y, 22, 0.3 * (1 - u * 2) * al, '255,255,255', '170,190,220');
    for (const sd of [-1, 1]) {
      const a = o.ang + sd * 0.3, d = 10 + 26 * e;
      G.VFX.draw(ctx, 'airblade', 'wind', o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, { angle: a, scale: 0.9, alpha: al * (1 - u) });
    }
  }

  // =====================================================================
  //  FX: lista própria
  // =====================================================================
  let list = [];
  function add(o) { if (list.length >= 60) list.shift(); o.t = 0; o.team = team(); o.seed = o.seed || ((Math.random() * 999) | 0); list.push(o); return o; }

  /** 5.º argumento: número (largura) ou { brave, pal, w } (o combate). brave = paleta azul e estela larga com featherBurst. */
  function windStreaks(x0, y0, x1, y1, w) {
    const op = w && typeof w === 'object' ? w : { w };
    if (op.brave) { braveTrail(x0, y0, x1, y1, op.w || 44); return; }
    add({ k: 'streak', x0, y0, x1, y1, w: op.w || 8, life: 0.38 });
  }
  function crossCut(x, y, R, mode) { add({ k: 'cut', x, y, R: R || 26, mode: mode || 'x', life: 0.4 }); }
  /** dur ausente = rajada curta que se abre; dur = muro que dura e segue `owner` (se houver). */
  function windWall(x, y, R, dur, owner) {
    if (dur) return add({ k: 'wall', x, y, R, owner: owner || null, life: dur });
    return add({ k: 'wall', x, y, R, burst: true, life: 0.5 });
  }
  function hurricane(x, y, R, dur) { return add({ k: 'hur', x, y, R, life: dur || 2.8 }); }
  function braveAura(owner, at) { return add({ k: 'aura', owner, at: at || 0.35, left: (at || 0.35) + 0.1, life: (at || 0.35) + 0.1 }); }
  function braveTrail(x0, y0, x1, y1, w) {
    add({ k: 'btrail', x0, y0, x1, y1, w: w || 44, life: 0.45 });
    const n = lowFx() ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const s = Math.random();
      G.FX.sp('feather', 'brave', x0 + (x1 - x0) * s + G.U.rand(-10, 10), y0 + (y1 - y0) * s + G.U.rand(-12, 6),
        { vx: G.U.rand(-30, 30), vy: G.U.rand(-40, -5), grav: 60, life: 0.6, spin: G.U.rand(-8, 8), scale: 1.1 });
    }
  }
  /** toss(e, dur): inimigo de verdade (sobe e cai com jumpLift + sombra); toss(x, y, h, dur): só o desenho. */
  function toss(x, y, h, dur) {
    if (x && typeof x === 'object') {
      const e = x, d = y || 0.5, o = add({ k: 'toss', e, x: e.x, y: e.y, h: 14, life: d, base: e.jumpLift || 0 });
      return o;
    }
    return add({ k: 'toss', x, y, h: h || 12, life: dur || 0.5 });
  }
  function sureCut(x, y) { crossCut(x, y, 26, 'v'); featherBurst(x, y, 3, 'wind'); }
  function aerialFlip(owner) { return add({ k: 'flip', owner, life: 0.32 }); }
  function execute(x, y) { crossCut(x, y, 24, 'vert'); featherBurst(x, y, 8, 'brave'); }
  function flinch(x, y, ang) { return add({ k: 'flinch', x, y, ang: ang || 0, life: 0.45 }); }
  function bladeSplit(x, y, ang) { return add({ k: 'bsplit', x, y, ang: ang || 0, life: 0.3 }); }
  function hurricaneEnd(x, y, r) {
    windWall(x, y, r || 60);
    featherBurst(x, y - 6, 8, 'wind');
    G.FX.ring(x, y, 6, r || 60, '#e8f4ff', 0.35, 3);
    const n = lowFx() ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, v = G.U.rand(90, 150);
      G.FX.sp('wisp', 'wind', x + Math.cos(a) * 8, y + Math.sin(a) * 5, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 30, life: 0.4, angle: a, scale: 1 });
    }
  }
  /** Funil do Vendaval preso a um campo de combate (segue f.x/f.y, acompanha o drift). */
  function drawHurricaneField(ctx, f, sk) {
    if (!f._hv) f._hv = { x: 0, y: 0, R: f.r, t: 0, life: f.life, seed: (Math.random() * 999) | 0, mul: 1 };
    const o = f._hv;
    o.x = f.x; o.y = f.y; o.R = f.r; o.t = f.t; o.life = f.life; o.mul = sk;
    drawHurricane(ctx, o);
  }
  const wallV = {};
  /** Muro de vento do combate (campo 'windwall': x, y, r, band, t, life). alpha já traz o fade e skillAlpha. */
  function drawWindWall(ctx, f, now, alpha) {
    if (!(alpha > 0.01)) return;
    const o = wallV;
    o.owner = null; o.burst = false; o.team = false; o.seed = 1; o.mul = alpha; o.t = Math.max(0.3, f.t); o.life = Math.max(f.life, o.t + 1);
    o.x = f.x; o.y = f.y;
    o.R = f.r; drawWall(ctx, o);
    o.R = f.r + (f.band || 14) * 0.7; drawWall(ctx, o);
  }
  /** Penas que saltam. pal: 'wind' (padrão) ou 'brave' (Pájaro Osado). */
  function featherBurst(x, y, n, pal) {
    const c = lowFx() ? Math.ceil((n || 6) / 2) : (n || 6);
    for (let i = 0; i < c; i++) {
      const a = Math.random() * TAU, v = G.U.rand(50, 130);
      G.FX.sp('feather', pal || 'wind', x + Math.cos(a) * 4, y + Math.sin(a) * 3,
        { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 60, grav: 150, life: 0.7, spin: G.U.rand(-9, 9), scale: 1.1 });
    }
  }
  /** Sopro de 3 fiapos: onde um tiro inimigo é apagado. */
  function windPuff(x, y) {
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * TAU, v = G.U.rand(60, 110);
      G.FX.sp('wisp', 'wind', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, life: 0.28, angle: a, scale: 0.8 });
    }
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.k === 'toss' && o.e) { o.e.jumpLift = o.t >= o.life ? o.base : o.base + tossLift(o.t, o.life, o.h); }
      if (o.k === 'aura') { o.left -= dt; if (o.left <= 0 || !o.owner || o.owner.dead) list.splice(i, 1); continue; }
      if (o.t >= o.life) list.splice(i, 1);
    }
  }
  function draw(ctx) {
    for (const o of list) {
      if (o.team && G.Settings.skillAlpha() <= 0) continue;
      try {
        if (o.k === 'flip') { drawFlip(ctx, o); continue; }
        if (o.k === 'flinch') { if (sees(o.x, o.y, 60)) drawFlinch(ctx, o); continue; }
        if (o.k === 'bsplit') { if (sees(o.x, o.y, 60)) drawBladeSplit(ctx, o); continue; }
        if (o.k === 'aura') drawBraveAura(ctx, o);
        else if (o.k === 'wall') drawWall(ctx, o);
        else if (o.k === 'hur') drawHurricane(ctx, o);
        else if (o.k === 'streak' || o.k === 'btrail') { if (sees((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, Math.hypot(o.x1 - o.x0, o.y1 - o.y0) + 80)) (o.k === 'streak' ? drawStreaks : drawBraveTrail)(ctx, o); }
        else if (!sees(o.x, o.y, (o.R || 40) + 60)) continue;
        else if (o.k === 'cut') drawCut(ctx, o);
        else if (o.k === 'toss') drawToss(ctx, o);
      } catch (e) { /* um VFX não derruba o quadro */ }
    }
  }
  function clear() {
    for (const o of list) if (o.k === 'toss' && o.e) o.e.jumpLift = o.base;
    list = [];
  }

  // ---- ligações ----
  G.VFX.PROJ_DRAW = Object.assign(G.VFX.PROJ_DRAW || {}, { gust: drawGust });

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSp = fx.sp;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.flyKeep) clear(); };
  // Partículas dos buffs (o combate sempre pede vy:-70, life:0.6): Respiro = a pena cai devagar,
  // Viento Afín = fiapos de vento que correm na horizontal.
  fx.sp = (shape, pal, x, y, o = {}) => {
    if (shape === 'featherfall') {
      return baseSp('feather', pal, x, y - 38 - G.U.rand(0, 10),
        { vx: G.U.rand(-12, 12), vy: 26, life: 1.1, spin: G.U.rand(-3, 3), angle: G.U.rand(0, 6), scale: 1.15 });
    }
    if (shape === 'windwisp') {
      return baseSp('wisp', pal, x - 16, y, { vx: 150, vy: 0, life: 0.5, scale: 1.1 });
    }
    return baseSp(shape, pal, x, y, o);
  };
  // Só para as páginas de preview: cada cartão guarda a sua lista (o loop limpa o FX a cada cartão).
  fx.flySwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, { windStreaks, featherBurst, crossCut, windWall, windPuff, hurricane, braveAura, braveTrail, toss, tossLift,
                      sureCut, aerialFlip, execute, flinch, bladeSplit, hurricaneEnd });
  G.VFX.drawWindWall = drawWindWall;

  // O Vendaval é um campo 'vortex' do combate (sem desenho próprio de funil): pendura-se o funil em drawAirFields.
  // G.Combat carrega depois deste arquivo, então o gancho é instalado no primeiro update.
  let airHooked = false;
  function hookAir() {
    if (airHooked || !G.Combat || !G.Combat.drawAirFields || !G.Combat.ctx) return;
    airHooked = true;
    const base = G.Combat.drawAirFields;
    G.Combat.drawAirFields = function (ctx) {
      base.apply(this, arguments);
      const sk = G.Settings.skillAlpha();
      if (sk <= 0) return;
      for (const f of G.Combat.ctx.fields) {
        if (f.kind !== 'vortex' || f.gone || !f.m || f.m.id !== 'hurricane') continue;
        try { drawHurricaneField(ctx, f, sk); } catch (e) { /* o VFX não derruba o quadro */ }
      }
    };
  }
  const upd2 = fx.update;
  fx.update = dt => { if (!airHooked) hookAir(); upd2(dt); };

  // ---- ligação dos golpes ao visual (G.VFX.MOVE, exportado por vfx.js) ----
  Object.assign(G.VFX.MOVE, {
    'gust':        { proj: 'wind', pal: 'wind' },   // o desenho vem de PROJ_DRAW.gust; 'wind' só dá o tamanho
    'wing-attack': { melee: 'feather', pal: 'wind' },
    'aerial-ace':  { proj: 'wisp', melee: 'vcut', pal: 'wind' },
    'whirlwind':   { proj: 'tornado', pal: 'wind' },
    'air-slash':   { proj: 'airblade', pal: 'wind' },
    'air-cutter':  { proj: 'airblade', pal: 'wind' },
    'hurricane':   { proj: 'tornado', pal: 'wind' },
    'brave-bird':  { proj: 'feather', melee: 'feather', pal: 'brave' },
    'roost':       { buff: 'featherfall', pal: 'wind' },
    'tailwind':    { buff: 'windwisp', pal: 'wind' }
  });
})();
