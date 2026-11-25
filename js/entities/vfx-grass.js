/* ============ vfx-grass.js — desenhos próprios dos ataques de Planta ============
 * Estende G.VFX e G.FX (carregar DEPOIS de vfx.js, fx.js e vfx-water.js). Pixel art em blocos de PX.
 *
 *   SHAPES leafblade, seed, bseed, grassdash   sprites (Hoja Afilada, Bomba Germen, Recurrente, Abrecaminos)
 *   PROJ_DRAW[id]        desenho próprio do projétil (energy-ball, leaf-tornado, seed-bomb)
 *   BEAM_DRAW.sunbeam    Rayo Solar (feixe de anime)
 *   FX.vine / vineArc    Látigo Cepa (dois cipós retos / cipós em arco)
 *   FX.leafStorm         Tormenta Floral (turbilhão fixo no dono)
 *   FX.pollenBurst       explosão de pólen (Bomba Germen)
 *   FX.energyBurst       impacto da Energibola
 *   FX.sunCharge         carga do Rayo Solar
 *   FX.grassBurst/Trail  Abrecaminos (folhas e grama alta)
 *   FX.flowerPatch       Campo de Hierba (flores no chão)
 *   VFX.drawLeafShield   escudo de folhas do Abrecaminos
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
  const POLLEN = ['#a8b83a', '#dbe85a', '#f7e45c', '#fff6b0'];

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
    for (let j = -rY; j <= rY; j += PX) for (let i = -r; i <= r; i += PX) {
      if ((i * i) / (r * r + 0.01) + (j * j) / (rY * rY + 0.01) <= 1) ctx.fillRect(snap(cx + i), snap(cy + j), PX, PX);
    }
    ctx.globalAlpha = A;
  }
  function glow(ctx, x, y, r, a, c0, c1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(' + (c0 || '234,255,208') + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + (c1 || '69,178,60') + ',' + (a * 0.4) + ')');
    g.addColorStop(1, 'rgba(20,64,15,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  // ---------------- sprites ----------------
  Object.assign(G.VFX.SHAPES, {
    // folha lanceolada: ponta fina à direita, nervura central, brilho
    leafblade: { w: 17, h: 9, dir: true, gen(P) {
      P.fill((x, y) => {
        const t = (x - 2.5) / 13.5;
        if (t < 0 || t > 1) return null;
        const hh = 3.7 * Math.pow(Math.sin(t * Math.PI), 0.75) * (1 - 0.15 * t);
        const dy = y - 4;
        if (Math.abs(dy) > hh) return null;
        return dy < -0.5 ? 'l' : 'm';
      });
      for (let x = 2; x <= 14; x++) P.set(x, 4, 'd');
      P.set(0, 4, 'd'); P.set(1, 4, 'd'); P.set(15, 4, 'l');
      for (const x of [5, 8, 11]) { P.set(x, 3, 'd'); P.set(x + 1, 5, 'd'); }
      P.set(6, 2, 'w'); P.set(7, 2, 'w'); P.set(8, 2, 'w'); P.set(4, 3, 'w');
      P.outline();
    } },
    // semente de bomba: gota fina marrom com listra e brilho (usar pal 'ground')
    seed: { w: 11, h: 7, dir: true, gen(P) {
      P.fill((x, y) => {
        const e = Math.hypot((x - 4.2) / 4.2, (y - 3) / 2.7);
        const tip = x > 7 && Math.abs(y - 3) <= (10.4 - x) * 0.8;
        if (e > 1 && !tip) return null;
        return y < 3 ? 'l' : y > 3 ? 'd' : 'm';
      });
      for (let x = 2; x <= 8; x++) P.set(x, 3, 'm');
      P.set(2, 2, 'w'); P.set(3, 2, 'w'); P.set(1, 4, 'd');
      P.outline();
    } },
    // semente pequena verde (Recurrente)
    bseed: { w: 8, h: 5, dir: true, gen(P) {
      P.fill((x, y) => {
        const e = Math.hypot((x - 3.2) / 3.2, (y - 2) / 1.8);
        const tip = x > 5 && Math.abs(y - 2) <= (7.4 - x) * 0.6;
        if (e > 1 && !tip) return null;
        return y < 2 ? 'l' : 'm';
      });
      P.set(2, 1, 'w'); P.set(3, 1, 'w');
      P.outline();
    } },
    grassdash: { w: 3, h: 3, dir: true, gen(P) { P.fill(() => 'm'); } }
  });

  // =====================================================================
  //  CIPÓS (Látigo Cepa)
  // =====================================================================
  function vinePath(ctx, at, len, thick, P, now, seed) {
    const ds = PX * 0.9, steps = Math.max(3, Math.ceil(len / ds));
    let lx = 0, ly = 0, lang = 0;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const [x, y, ang] = at(s);
      lx = x; ly = y; lang = ang;
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      let th = Math.max(1, Math.round(thick * (1 - 0.6 * s)));
      if (i % 16 > 12) th += 1;                                   // nós do cipó
      for (let j = -th; j <= th; j++) {
        const col = Math.abs(j) === th ? P[0] : j < 0 ? P[3] : j === 0 ? P[2] : P[1];
        ctx.fillStyle = col;
        ctx.fillRect(snap(x + nx * j * PX), snap(y + ny * j * PX), PX, PX);
      }
      if (i % 26 === 13 && s < 0.85) {                                // folhinhas ao longo do cipó
        const side = (i / 26 | 0) % 2 ? 1 : -1;
        G.VFX.draw(ctx, 'leaf', 'grass', x + nx * side * (th * PX + 5), y + ny * side * (th * PX + 5),
          { angle: ang + side * 0.9, scale: 0.42 + 0.08 * H(i, seed, 1), alpha: 1 });
      }
    }
    // ponta: duas folhas
    G.VFX.draw(ctx, 'leaf', 'grass', lx, ly, { angle: lang + 0.5, scale: 0.75 });
    G.VFX.draw(ctx, 'leaf', 'grass', lx, ly, { angle: lang - 0.5, scale: 0.65 });
  }

  function drawVine(ctx, o) {
    const u = o.t / o.life, now = performance.now() / 1000;
    const P = G.VFX.colors('grass');
    const al = o.team ? G.Settings.skillAlpha(1) : 1;
    if (al <= 0) return;
    const ca = Math.cos(o.angle), sa = Math.sin(o.angle);
    const thick = Math.max(1, Math.round(o.width / PX / 3));
    ctx.save();
    ctx.globalAlpha = al * (u > 0.85 ? (1 - u) / 0.15 : 1);
    if (!o.arc) {
      // reto: estica rápido, segura, recolhe
      const ext = u < 0.38 ? easeOut(u / 0.38) : u < 0.62 ? 1 : 1 - Math.pow((u - 0.62) / 0.38, 2);
      const len = o.len * ext;
      if (len > 6) {
        const px = -sa * o.side, py = ca * o.side;
        const ox = o.x + px, oy = o.y + py;
        vinePath(ctx, s => {
          const wave = Math.sin(s * 8 - now * 22 + o.seed) * 3.5 * s * (1 - ext * 0.4);
          const dv = o.spread * s;                                  // abre um pouco (spread já traz o sinal)
          return [ox + ca * s * len - sa * (wave + dv), oy + sa * s * len + ca * (wave + dv), o.angle + Math.cos(s * 8 - now * 22 + o.seed) * 0.08];
        }, len, thick, P, now, o.seed);
      }
    } else {
      // arco: varre de a0 a a1 e fica no centro
      const k = u < 0.62 ? easeOut(u / 0.62) : 1;
      const ac = o.a0 + (o.a1 - o.a0) * k;
      const dir = Math.sign(o.a1 - o.a0) || 1;
      const lag = 0.5 * Math.sin(3.1416 * c01(u / 0.62)) * dir;
      const ext = u < 0.8 ? 1 : 1 - Math.pow((u - 0.8) / 0.2, 2);
      const len = o.len * ext;
      if (len > 6) {
        const n = 24; const pts = [[o.x, o.y, ac]];
        let x = o.x, y = o.y;
        for (let i = 1; i <= n; i++) {
          const s = i / n, ang = ac - lag * s * s * 1.6;
          x += Math.cos(ang) * len / n; y += Math.sin(ang) * len / n;
          pts.push([x, y, ang]);
        }
        vinePath(ctx, s => { const f = s * n, i = Math.min(n - 1, f | 0), q = f - i; const a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2]]; }, len, thick, P, now, o.seed);
      }
    }
    ctx.restore();
  }

  // =====================================================================
  //  TORMENTA FLORAL (turbilhão fixo no dono)
  // =====================================================================
  function drawLeafStorm(ctx, o) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const cx = ow.x, cy = ow.y - 8, R = o.R;
    if (!sees(cx, cy, R + 40)) return;
    const al = (o.team ? G.Settings.skillAlpha(1) : 1) * Math.min(1, o.left * 2.5, o.age * 3);
    if (al <= 0.02) return;
    const now = performance.now() / 1000;
    const P = G.VFX.colors('grass');
    const ry = 0.5, hi = lowFx() ? 0 : 1;
    ctx.save();
    ctx.globalAlpha = al;
    // sombra do ciclone no chão
    ctx.globalAlpha = al * 0.16; ctx.fillStyle = P[0];
    ctx.beginPath(); ctx.ellipse(cx, ow.y + 2, R * 0.95, R * ry * 0.95, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = al;
    // faixas de vento em espiral subindo (cada uma com velocidade e raio próprios)
    const streaks = lowFx() ? 5 : 9;
    for (let i = 0; i < streaks; i++) {
      const lay = i / streaks;
      const r0 = R * (0.38 + 0.62 * H(i, 3, o.seed));
      const spd = 3.4 - r0 / R * 1.5 + (i % 2) * 0.4;
      const a0 = now * spd + i * 2.4;
      const span = 1.5 + H(i, 5, o.seed) * 1.1;
      const hBase = (H(i, 9, o.seed) * 0.55 + (now * 0.35 + lay) % 1 * 0.2) * R * 0.78;
      const n = Math.ceil(span * r0 / (PX * 1.4));
      for (let k = 0; k < n; k++) {
        const f = k / n, a = a0 - f * span;
        const rr = r0 * (0.92 + 0.1 * f);
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * ry - hBase - f * 14;
        const back = Math.sin(a) < 0;
        const fade = f > 0.75 ? 0.35 : f > 0.45 ? 0.6 : 1;
        blk(ctx, x, y, f < 0.3 ? '#ffffff' : P[4], (back ? 0.35 : 0.7) * fade);
        if (f < 0.4) blk(ctx, x, y + PX, P[3], (back ? 0.3 : 0.5) * fade);
      }
    }
    // anel de poeira girando no chão
    const dust = lowFx() ? 14 : 26;
    for (let i = 0; i < dust; i++) {
      const a = now * 2.2 + i / dust * 6.2832, rr = R * (0.9 + 0.06 * Math.sin(now * 4 + i));
      if (i % 3 === 0) blk(ctx, cx + Math.cos(a) * rr, ow.y + Math.sin(a) * rr * ry, P[2], 0.55);
    }
    // folhas e pétalas em órbita, subindo e voltando
    const leaves = lowFx() ? 8 : 16;
    for (let i = 0; i < leaves; i++) {
      const rf = 0.35 + 0.65 * H(i, 1, o.seed);
      const spd = 3.6 - rf * 1.7;
      const a = now * spd + i * 2.399;
      const cyc = (now * (0.28 + 0.2 * H(i, 2, o.seed)) + H(i, 4, o.seed)) % 1;
      const rr = R * rf * (0.8 + 0.2 * Math.sin(cyc * 3.14));
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * ry - cyc * R * 0.62 + 4;
      const fade = Math.min(1, cyc * 5, (1 - cyc) * 4);
      const back = Math.sin(a) < 0;
      G.VFX.draw(ctx, i % 4 === 3 ? 'petal' : 'leaf', 'grass', x, y,
        { angle: a * 1.6 + now * 5 + i, scale: (back ? 0.75 : 1) * (0.85 + 0.3 * H(i, 7, o.seed)), alpha: fade * (back ? 0.7 : 1) });
    }
    if (hi) glow(ctx, cx, cy - 6, R * 0.55, 0.1 * al);
    ctx.restore();
  }

  // =====================================================================
  //  POLEN / ENERGIA / GRAMA / FLORES / CARGA SOLAR
  // =====================================================================
  function drawPollen(ctx, o) {
    const u = o.t / o.life, R = o.R, ry = 0.62;
    const al = o.team ? G.Settings.skillAlpha(1) : 1;
    if (al <= 0) return;
    ctx.save();
    ctx.globalAlpha = al;
    if (u < 0.22) {                                                  // clarão
      const k = 1 - u / 0.22;
      disk(ctx, o.x, o.y - 6, R * (0.25 + 0.5 * (1 - k)), '#fff6b0', 0.85 * k, R * 0.2);
      disk(ctx, o.x, o.y - 6, R * 0.18, '#ffffff', k, R * 0.14);
    }
    // nuvem: bolotas que se abrem e esvaem
    const puffs = lowFx() ? 7 : 13;
    const e = easeOut(u * 1.15);
    for (let i = 0; i < puffs; i++) {
      const a = i / puffs * 6.2832 + H(i, 1, o.seed) * 0.8;
      const rr = R * (0.25 + 0.6 * H(i, 2, o.seed)) * e;
      const sz = PX * (2 + (H(i, 3, o.seed) * 3 | 0)) * (1 - u * 0.4);
      const x = o.x + Math.cos(a) * rr, y = o.y - 6 + Math.sin(a) * rr * ry - u * 14 * H(i, 4, o.seed);
      disk(ctx, x, y, sz, POLLEN[1 + (i % 2)], 0.8 * (1 - u) * (u < 0.1 ? u * 10 : 1), sz * 0.8);
      disk(ctx, x - PX, y - PX, Math.max(PX, sz * 0.5), POLLEN[3], 0.5 * (1 - u), Math.max(PX, sz * 0.4));
    }
    // anel de choque verde
    const rr = R * e, n = Math.ceil(rr * 6.2832 / (PX * 3));
    if (u < 0.7) for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832;
      blk(ctx, o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr * ry, i % 2 ? '#97e36c' : '#eaffd0', 0.8 * (1 - u / 0.7));
    }
    // esporos subindo
    const sp = lowFx() ? 10 : 22;
    for (let i = 0; i < sp; i++) {
      const a = H(i, 5, o.seed) * 6.2832, rr2 = R * 0.9 * H(i, 6, o.seed) * Math.min(1, u * 2.4);
      const x = o.x + Math.cos(a) * rr2, y = o.y + Math.sin(a) * rr2 * ry - 4 - u * (22 + 30 * H(i, 7, o.seed));
      const tw = (Math.floor(u * 14 + i) % 3 === 0) ? 0.4 : 1;
      blk(ctx, x, y, POLLEN[2 + (i % 2)], (1 - u) * tw);
      if (i % 4 === 0) blk(ctx, x + PX, y, POLLEN[3], (1 - u) * 0.6 * tw);
    }
    ctx.restore();
  }

  function drawEnergyBurst(ctx, o) {
    const u = o.t / o.life, R = o.R, al = o.team ? G.Settings.skillAlpha(1) : 1;
    if (al <= 0) return;
    ctx.save(); ctx.globalAlpha = al;
    const P = G.VFX.colors('grass');
    if (u < 0.3) { const k = 1 - u / 0.3; disk(ctx, o.x, o.y - 4, R * 0.5 * (1.1 - k * 0.5), '#eaffd0', 0.9 * k, R * 0.4); disk(ctx, o.x, o.y - 4, R * 0.25, '#ffffff', k, R * 0.2); }
    const rr = R * easeOut(u), n = Math.ceil(rr * 6.2832 / (PX * 2.5));
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832; blk(ctx, o.x + Math.cos(a) * rr, o.y - 4 + Math.sin(a) * rr * 0.7, i % 3 ? P[3] : P[4], 1 - u); }
    for (let i = 0; i < 8; i++) {                                      // raios de faísca
      const a = i / 8 * 6.2832 + o.seed * 0.1, l0 = R * 0.35 * easeOut(u), l1 = R * (0.55 + 0.4 * (i % 2)) * easeOut(u);
      for (let d = l0; d < l1; d += PX) blk(ctx, o.x + Math.cos(a) * d, o.y - 4 + Math.sin(a) * d * 0.7, d > l1 - PX * 2 ? '#ffffff' : P[3], 1 - u);
    }
    ctx.restore();
  }

  function drawSunCharge(ctx, o) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const u = c01(o.t / o.at), al = o.team ? G.Settings.skillAlpha(1) : 1;
    if (al <= 0.02) return;
    const ca = Math.cos(ow.aim), sa = Math.sin(ow.aim);
    const mx = ow.x + ca * (ow.r + 12), my = ow.y - 20 + sa * (ow.r + 12) * 0.5;
    const now = performance.now() / 1000;
    ctx.save(); ctx.globalAlpha = al * Math.min(1, o.left * 6);
    const rad = 5 + 15 * easeOut(u);
    glow(ctx, mx, my, rad * 3.2, 0.5 * (0.4 + u), '255,248,170', '170,230,70');
    // partículas de luz sugadas em espiral
    const n = lowFx() ? 10 : 22;
    for (let i = 0; i < n; i++) {
      const ph = (u * 1.7 + i / n + now * 0.4) % 1;
      const a = i * 2.399 + ph * 5, rr = (1 - ph) * (60 + 14 * H(i, 1, 1));
      const x = mx + Math.cos(a) * rr, y = my + Math.sin(a) * rr * 0.75;
      const col = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fff59a' : '#b6ee5a';
      blk(ctx, x, y, col, Math.min(1, ph * 3));
      blk(ctx, x - Math.cos(a + 1.2) * PX, y - Math.sin(a + 1.2) * PX, col, Math.min(1, ph * 3) * 0.5);
    }
    // esfera solar
    disk(ctx, mx, my, rad + PX, '#7fcc3a', 0.9);
    disk(ctx, mx, my, rad, '#c9f56a', 1);
    disk(ctx, mx, my, rad * 0.72, '#fff59a', 1);
    disk(ctx, mx, my, rad * 0.4, '#ffffff', 1);
    // raios do sol
    const rays = 8, rot = now * 2.2;
    for (let i = 0; i < rays; i++) {
      const a = rot + i / rays * 6.2832, l = rad + PX * (2 + 3 * u * (0.6 + 0.4 * Math.sin(now * 12 + i * 2)));
      for (let d = rad + PX; d < l + rad * 0.5; d += PX) blk(ctx, mx + Math.cos(a) * d, my + Math.sin(a) * d, d > l ? '#fff59a' : '#ffffff', 1 - (d - rad) / (rad * 0.9 + 8));
    }
    ctx.restore();
  }

  function drawTufts(ctx, o) {
    const u = o.t / o.life, al = o.team ? G.Settings.skillAlpha(1) : 1;
    if (al <= 0 || o.t < 0) return;
    const P = G.VFX.colors('grass');
    const grow = easeOut(o.t / 0.22), shrink = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
    ctx.save(); ctx.globalAlpha = al * Math.min(1, shrink * 1.4);
    for (let b = 0; b < o.blades; b++) {
      const bx = o.x + (b - (o.blades - 1) / 2) * PX * 1.7 + (H(b, o.seed, 2) - 0.5) * 4;
      const h = (6 + H(b, o.seed, 3) * 9) * grow * shrink, lean = (H(b, o.seed, 4) - 0.5) * 0.5 + Math.sin(performance.now() / 500 + o.x * 0.1 + b) * 0.06;
      for (let y = 0; y < h; y += PX) {
        const f = y / Math.max(1, h), xo = lean * y * 0.6 * (1 + f);
        blk(ctx, bx + xo, o.y - y, f > 0.7 ? P[3] : f > 0.35 ? P[2] : P[1], 1);
        if (f < 0.5) blk(ctx, bx + xo + PX, o.y - y, P[1], 1);
      }
      blk(ctx, bx, o.y, P[0], 1);
    }
    ctx.restore();
  }

  function drawFlower(ctx, o) {
    const al = o.team ? G.Settings.skillAlpha(1) : 1;
    if (al <= 0 || o.t < o.delay) return;
    const t = o.t - o.delay, life = o.life - o.delay;
    const P = G.VFX.colors('grass');
    const grow = easeOut(t / 0.28), bloom = c01((t - 0.2) / 0.22);
    const wilt = c01((t - (life - 1.0)) / 1.0);
    const h = o.h * grow * (1 - wilt * 0.55);
    const sway = Math.sin(performance.now() / 600 + o.x * 0.2) * 1.2;
    ctx.save(); ctx.globalAlpha = al * (wilt > 0.7 ? 1 - (wilt - 0.7) / 0.3 : 1);
    for (let y = 0; y < h; y += PX) blk(ctx, o.x + sway * y / h, o.y - y, y % 4 ? P[2] : P[1], 1);
    if (h > 6) { G.VFX.draw(ctx, 'leaf', 'grass', o.x + 3, o.y - h * 0.4, { angle: -0.5, scale: 0.5 * grow }); G.VFX.draw(ctx, 'leaf', 'grass', o.x - 3, o.y - h * 0.55, { angle: Math.PI + 0.5, scale: 0.45 * grow }); }
    const hx = o.x + sway, hy = o.y - h;
    const pc = o.col, pr = (3 + o.size) * bloom * (1 - wilt * 0.8);
    if (bloom <= 0.05) { disk(ctx, hx, hy, PX, P[3], 1); }
    else {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832 + o.rot, r = pr;
        disk(ctx, hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.9, PX * 1.5, pc[0], 1);
        blk(ctx, hx + Math.cos(a) * r - PX, hy + Math.sin(a) * r * 0.9 - PX, pc[1], 1);
      }
      disk(ctx, hx, hy, PX * 1.5, '#ffe26a', 1);
      blk(ctx, hx - PX, hy - PX, '#fff6b0', 1);
    }
    ctx.restore();
  }

  function drawLeafShield(ctx, x, y, stacks, T, now) {
    const n = Math.min(6, stacks | 0);
    const flick = T < 1 ? (Math.floor(now * 14) % 2 ? 0.4 : 1) : 1;
    ctx.save(); ctx.globalAlpha = flick;
    for (let i = 0; i < n; i++) {
      const a = now * 2.6 + i / n * 6.2832;
      G.VFX.draw(ctx, 'leaf', 'grass', x + Math.cos(a) * 26, y + Math.sin(a) * 11 + 2,
        { angle: a + 1.57, scale: 1, alpha: Math.sin(a) < 0 ? 0.6 : 1 });
    }
    ctx.restore();
  }

  // =====================================================================
  //  PROJÉTEIS
  // =====================================================================
  // Cache em canvas offscreen: corpo (disco em camadas), brilho e discos do rastro são estáticos
  // por raio; só os arcos/faíscas/folha giram ao vivo. Evita ~500 fillRect + 1 gradiente por bola/frame.
  const EB_CACHE = new Map();
  function ebCanvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function ebBody(r, P) {
    const key = 'b' + r + P[1];
    let e = EB_CACHE.get(key);
    if (e) return e;
    const half = Math.ceil((r + PX * 2) / PX) * PX + PX, cv = ebCanvas(half * 2, half * 2), c = cv.getContext('2d');
    disk(c, half, half, r + PX, P[0], 1);
    disk(c, half, half, r, P[1], 1);
    disk(c, half, half, r * 0.82, P[2], 1);
    disk(c, half - PX, half - PX, r * 0.6, P[3], 1);
    disk(c, half - PX * 1.5, half - PX * 1.5, r * 0.32, '#ffffff', 1);
    e = { cv, half }; EB_CACHE.set(key, e); return e;
  }
  function ebGlow(R) {
    const key = 'g' + R;
    let e = EB_CACHE.get(key);
    if (e) return e;
    const half = R + 1, cv = ebCanvas(half * 2, half * 2), c = cv.getContext('2d');
    const g = c.createRadialGradient(half, half, 1, half, half, R);
    g.addColorStop(0, 'rgba(234,255,208,0.4)');
    g.addColorStop(0.5, 'rgba(69,178,60,0.16)');
    g.addColorStop(1, 'rgba(20,64,15,0)');
    c.fillStyle = g; c.beginPath(); c.arc(half, half, R, 0, 6.2832); c.fill();
    e = { cv, half }; EB_CACHE.set(key, e); return e;
  }
  function ebDot(r, col) {
    const key = 'd' + r + col;
    let e = EB_CACHE.get(key);
    if (e) return e;
    const half = Math.ceil(r / PX) * PX + PX, cv = ebCanvas(half * 2, half * 2), c = cv.getContext('2d');
    disk(c, half, half, r, col, 1);
    e = { cv, half }; EB_CACHE.set(key, e); return e;
  }

  function drawEnergyBall(ctx, p, L, alpha) {
    const now = p.t, x = p.x, y = p.y - L, P = G.VFX.colors('grass');
    const low = lowFx();
    const r = Math.max(11, Math.round(Math.max(11, p.r * 1.5) + Math.sin(now * 16) * 0.9));
    const sx = snap(x), sy = snap(y);
    ctx.save(); ctx.globalAlpha = alpha;
    if (!low) {
      const gl = ebGlow(Math.round(r * 2.4));
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(gl.cv, sx - gl.half, sy - gl.half);
      ctx.globalCompositeOperation = 'source-over';
    }
    const body = ebBody(r, P);
    ctx.drawImage(body.cv, sx - body.half, sy - body.half);
    // arcos de energia girando na casca
    const arcs = low ? 1 : 3;
    for (let k = 0; k < arcs; k++) {
      const a0 = now * 7 + k * 2.09;
      for (let i = 0; i < 6; i++) { const a = a0 + i * 0.16; blk(ctx, x + Math.cos(a) * (r * 0.9), y + Math.sin(a) * (r * 0.9), i < 3 ? '#eaffd0' : P[3], 1 - i * 0.13); }
    }
    // faíscas e folhinhas em órbita
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const a = -now * 5 + i * 1.57, rr = r + PX * (3 + 2 * Math.sin(now * 9 + i));
      blk(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85, i % 2 ? '#fff59a' : '#eaffd0', 1);
    }
    if (!low) G.VFX.draw(ctx, 'leaf', 'grass', x + Math.cos(now * 6) * (r + 7), y + Math.sin(now * 6) * (r + 7) * 0.8, { angle: now * 8, scale: 0.6 });
    // rastro afunilado (discos em cache)
    const sp = Math.hypot(p.vx, p.vy) || 1, bx = -p.vx / sp, by = -p.vy / sp;
    const nt = low ? 3 : 6, A0 = ctx.globalAlpha;
    for (let i = 1; i <= nt; i++) {
      const rr = Math.round(r * (1 - i * 0.14));
      if (rr <= 1) continue;
      const d = ebDot(rr, i < 3 ? P[3] : P[2]);
      ctx.globalAlpha = A0 * (0.5 - i * 0.07);
      ctx.drawImage(d.cv, snap(x + bx * i * 5) - d.half, snap(y + by * i * 5) - d.half);
    }
    ctx.restore();
  }

  function drawTornado(ctx, p, L, alpha) {
    const now = p.t, P = G.VFX.colors('grass');
    const bx = p.x, by = p.y - 2, Rb = Math.max(10, p.r), Ht = Rb * 2.4, layers = lowFx() ? 6 : 9;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = P[0];
    ctx.beginPath(); ctx.ellipse(bx, by + 2, Rb * 0.95, Rb * 0.38, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1), rr = Rb * (0.26 + 0.74 * Math.pow(f, 0.85));
      const y = by - f * Ht, sway = Math.sin(now * 5 + f * 3) * 3 * f, ryy = rr * 0.34;
      disk(ctx, bx + sway, y, rr, P[1], 0.3, ryy);                         // corpo do funil
      const spd = 9 - f * 3.6, n = Math.ceil(rr * 6.2832 / (PX * 1.1));
      for (let k = 0; k < n; k++) {
        const a = k / n * 6.2832 + now * spd + i * 1.1;
        const sy = Math.sin(a), back = sy < 0;
        const streak = Math.sin(a * 2 + i * 1.7) > 0.25;
        const x = bx + sway + Math.cos(a) * rr, yy = y + sy * ryy;
        if (back) { if (k % 2 === 0) blk(ctx, x, yy, P[1], 0.85); continue; }
        blk(ctx, x, yy, streak ? P[4] : P[3], 1);
        blk(ctx, x, yy + PX, streak ? P[3] : P[2], 1);
      }
    }
    // folhas arrastadas pelo vento (poucas, para o funil continuar legível)
    for (let q = 0; q < (lowFx() ? 3 : 5); q++) {
      const f = (q + 0.5) / 5, rr = Rb * (0.3 + 0.8 * f), a = now * (7 - f * 3) + q * 2.4;
      G.VFX.draw(ctx, q % 2 ? 'leaf' : 'petal', 'grass', bx + Math.cos(a) * rr * 1.1, by - f * Ht + Math.sin(a) * rr * 0.36,
        { angle: a * 2 + now * 6, scale: 0.6 + 0.2 * f, alpha: Math.sin(a) < 0 ? 0.6 : 1 });
    }
    // topo em redemoinho e poeira na base
    for (let i = 0; i < 8; i++) { const a = now * 9 + i * 0.785; blk(ctx, bx + Math.cos(a) * Rb * 1.1, by - Ht - 3 + Math.sin(a) * Rb * 0.38, P[4], 0.8); }
    if (!lowFx()) for (let i = 0; i < 6; i++) { const a = now * 6 + i * 1.05; blk(ctx, bx + Math.cos(a) * Rb * 0.95, by + 1 + Math.sin(a) * 4, '#c8b078', 0.6); }
    ctx.restore();
  }

  function drawSeedBomb(ctx, p, L, alpha) {
    const z = p.arc ? Math.sin(3.1416 * c01(p.t / p.life)) * p.arc : 0, ang = Math.atan2(p.vy || 0, p.vx || 1), now = p.t;
    ctx.save(); ctx.globalAlpha = alpha;
    glow(ctx, p.x, p.y - L - z, 14, 0.18, '255,246,176', '150,200,60');
    G.VFX.draw(ctx, 'seed', 'ground', p.x, p.y - L - z, { angle: ang + Math.sin(now * 30) * 0.15, scale: 1.1, alpha: 1 });
    // pavio faiscando atrás
    const bx = p.x - Math.cos(ang) * 9, by = p.y - L - z - Math.sin(ang) * 9;
    const f = Math.floor(now * 24);
    blk(ctx, bx + (H(f, 1, 2) - 0.5) * 4, by + (H(f, 3, 4) - 0.5) * 4, '#fff6b0', 1);
    blk(ctx, bx + (H(f, 5, 6) - 0.5) * 7, by + (H(f, 7, 8) - 0.5) * 7, '#f7e45c', 0.8);
    ctx.restore();
  }

  // =====================================================================
  //  RAYO SOLAR
  // =====================================================================
  function sunBeam(ctx, b, P, now, k) {
    const len = b.len, hw0 = Math.max(PX * 3, b.width / 2), seg = PX * 2;
    const grow = c01((b.t || 0) / 0.08 + 0.35);
    const hw = hw0 * (0.5 + 0.5 * k) * grow;
    for (let d = 0; d < len; d += seg) {
      const wob = 0.9 + 0.1 * Math.sin(d * 0.07 - now * 38 + b.seed);
      const h = hw * wob, near = d < 30 ? 1.25 : 1;
      const edge = Math.max(PX, snap(h * near));
      ctx.globalAlpha *= 1;
      ctx.fillStyle = '#4ea82a'; ctx.fillRect(d, -edge - PX * 2, seg, edge * 2 + PX * 4);
      ctx.fillStyle = '#9fe04a'; ctx.fillRect(d, -edge - PX, seg, edge * 2 + PX * 2);
      ctx.fillStyle = '#e4f98a'; ctx.fillRect(d, -snap(edge * 0.78), seg, snap(edge * 0.78) * 2);
      ctx.fillStyle = '#fff6a8'; ctx.fillRect(d, -snap(edge * 0.55), seg, snap(edge * 0.55) * 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(d, -snap(edge * 0.28), seg, Math.max(PX, snap(edge * 0.28) * 2));
    }
    // pulsos claros correndo pelo feixe
    for (let i = 0; i < 6; i++) {
      const d = ((now * 520 + i * len / 6) % len), w = PX * 8;
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha *= 0.9;
      ctx.fillRect(snap(d), -snap(hw * 0.5), w, snap(hw * 0.5) * 2);
      ctx.globalAlpha /= 0.9;
    }
    // faíscas nas bordas
    const n = lowFx() ? 10 : 24;
    for (let i = 0; i < n; i++) {
      const d = H(i, (now * 14) | 0, 9) * len, s = (H(i, (now * 14) | 0, 4) - 0.5) * 2;
      ctx.fillStyle = i % 2 ? '#fff6a8' : '#c9f56a';
      ctx.fillRect(snap(d), snap(s * (hw + PX * 6)), PX, PX);
    }
    // ponta: dissolve em pontinhos
    for (let i = 0; i < 12; i++) {
      const d = len + (H(i, (now * 20) | 0, 2) - 0.2) * 26, s = (H(i, (now * 20) | 0, 8) - 0.5) * hw * 1.6;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#fff59a';
      ctx.fillRect(snap(d), snap(s), PX, PX);
    }
    // flare do sol na boca
    ctx.fillStyle = '#ffffff';
    const fr = hw * 1.15;
    for (let i = -fr; i <= fr; i += PX) for (let j = -fr; j <= fr; j += PX) {
      if (i * i + j * j <= fr * fr) { ctx.fillStyle = i * i + j * j < fr * fr * 0.4 ? '#ffffff' : '#fff59a'; ctx.fillRect(snap(i + PX * 3), snap(j), PX, PX); }
    }
    const rays = 8, rot = now * 3;
    for (let i = 0; i < rays; i++) {
      const a = rot + i / rays * 6.2832, l = fr * (1.6 + 0.3 * Math.sin(now * 20 + i));
      for (let d = fr; d < l; d += PX) { ctx.fillStyle = '#fff59a'; ctx.fillRect(snap(PX * 3 + Math.cos(a) * d), snap(Math.sin(a) * d), PX, PX); }
    }
  }

  // =====================================================================
  //  FX: lista própria
  // =====================================================================
  let list = [];
  const PETALS = [['#ff8acb', '#ffc4e6'], ['#ffffff', '#eaf7ff'], ['#ffd93d', '#fff3a0'], ['#b78aff', '#e0ccff'], ['#ff6a6a', '#ffb0b0']];
  function add(o) { if (list.length >= 80) list.shift(); o.t = 0; o.team = team(); o.seed = o.seed || ((Math.random() * 999) | 0); list.push(o); return o; }

  function vine(x, y, angle, len, width, side, spread) { add({ k: 'vine', x, y, angle, len, width: width || 16, side: side || 0, spread: spread || 0, life: 0.42 }); }
  function vineArc(x, y, a0, a1, len, width) { add({ k: 'vine', x, y, arc: true, a0, a1, len, width: width || 16, life: 0.7 }); }
  function leafStorm(owner, R) {
    const ex = list.find(o => o.k === 'storm' && o.owner === owner);
    if (ex) { ex.left = 0.85; ex.R = R; return; }
    add({ k: 'storm', owner, R, left: 0.85, age: 0, life: 9999 });
  }
  function pollenBurst(x, y, R) { add({ k: 'pollen', x, y, R, life: 0.8 }); }
  function energyBurst(x, y, R) { add({ k: 'ebust', x, y, R, life: 0.42 }); }
  function sunCharge(owner, at) { add({ k: 'sun', owner, at, left: at + 0.1, life: at + 0.1 }); }
  function tuft(x, y, delay) { const o = add({ k: 'tuft', x, y, blades: 3 + (Math.random() * 3 | 0), life: 1.7 }); o.t = -(delay || 0); }
  function grassBurst(x, y, R) {
    G.FX.ring(x, y, 4, R, '#97e36c', 0.32, 3);
    for (let i = 0; i < (lowFx() ? 6 : 12); i++) {
      const a = Math.random() * 6.2832, v = G.U.rand(70, 150);
      G.FX.sp('leaf', 'grass', x + Math.cos(a) * 6, y - 6 + Math.sin(a) * 4, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 70, grav: 160, life: 0.7, spin: G.U.rand(-9, 9), scale: 1.1 });
    }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 + Math.random(); tuft(x + Math.cos(a) * R * 0.6, y + Math.sin(a) * R * 0.4, i * 0.04); }
    G.FX.burst(x, y - 6, '#b6ee5a', 8, 120);
  }
  function grassTrail(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(d / 24);
    for (let i = 0; i <= n; i++) { const s = i / Math.max(1, n); tuft(x0 + (x1 - x0) * s + G.U.rand(-6, 6), y0 + (y1 - y0) * s + G.U.rand(-6, 6), s * 0.18); }
  }
  function flowerPatch(x, y, R, dur) {
    const n = lowFx() ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + Math.random() * 0.6, r = R * (0.45 + 0.55 * Math.random());
      const o = add({ k: 'flower', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.55, col: PETALS[(Math.random() * PETALS.length) | 0],
                      h: 9 + Math.random() * 7, size: Math.random() * 1.5, rot: Math.random() * 6, delay: i * 0.05 + Math.random() * 0.2, life: (dur || 5) + 0.6 });
    }
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.k === 'storm') { o.age += dt; o.left -= dt; if (o.left <= 0 || !o.owner || o.owner.dead) list.splice(i, 1); continue; }
      if (o.k === 'sun') { o.left -= dt; if (o.left <= 0 || !o.owner || o.owner.dead) list.splice(i, 1); continue; }
      if (o.t >= o.life) list.splice(i, 1);
    }
  }
  function draw(ctx) {
    for (const o of list) {
      if (o.team && G.Settings.skillAlpha() <= 0) continue;
      try {
        if (o.k === 'vine') { if (sees(o.x, o.y, o.len + 60)) drawVine(ctx, o); }
        else if (o.k === 'storm') drawLeafStorm(ctx, o);
        else if (o.k === 'sun') drawSunCharge(ctx, o);
        else if (!sees(o.x, o.y, (o.R || 40) + 60)) continue;
        else if (o.k === 'pollen') drawPollen(ctx, o);
        else if (o.k === 'ebust') drawEnergyBurst(ctx, o);
        else if (o.k === 'tuft') drawTufts(ctx, o);
        else if (o.k === 'flower') drawFlower(ctx, o);
      } catch (e) { /* um VFX não derruba o quadro */ }
    }
  }
  function clear() { list = []; }

  // ---- ligações ----
  G.VFX.PROJ_DRAW = Object.assign(G.VFX.PROJ_DRAW || {}, {
    'energy-ball': drawEnergyBall, 'leaf-tornado': drawTornado, 'seed-bomb': drawSeedBomb
  });
  G.VFX.BEAM_DRAW.sunbeam = sunBeam;
  Object.assign(G.VFX, { drawLeafShield });

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.grassKeep) clear(); };
  // Só para as páginas de preview: cada cartão guarda a sua lista (o loop limpa o FX a cada cartão).
  fx.grassSwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, { vine, vineArc, leafStorm, pollenBurst, energyBurst, sunCharge, grassBurst, grassTrail, flowerPatch });
})();
