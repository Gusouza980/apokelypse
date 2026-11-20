/* ============ vfx-steel.js — visual dos ataques de Aço ============
 * Carregar DEPOIS de vfx.js, fx.js e dos outros vfx-*.js. Pixel art em blocos de PX.
 * Ficha: docs/ataques/aco-fichas.md (alternativa A). Paleta steel já existe em vfx.js.
 *
 * Formas (não reusa `fist` da Fada nem `caltrop` de 3 pontas do Veneno):
 *   knuckle   punho de aço, 2 quadros, aponta para a queda (Puño Meteoro)
 *   spur      púa de 4 pontas, ponta clara (Púas de Acero). Está em NO_AREA (como a estrela das minas)
 *   helm      bloco trapezoidal do traço (Cabeza de Hierro). Não é o punho
 *   magnet    esfera com U; polo esquerdo branco, direito #56667a (Bomba Imán)
 *
 *   BEAM_DRAW.steelbeam     feixe reto: núcleo branco, borda #8c9caf
 *   PROJ_DRAW['mirror-shot']   losango de espelho + rastro branco-azulado
 *   PROJ_DRAW['magnet-bomb']   ímã + rastro de limalha
 *
 * Contrato para o gameplay (chamar; o visual não lê o catálogo):
 *   FX.steelClaw(x, y, ang, R, cor, vis, step, arco)
 *       step 0 = talho largo com fio branco. step > 0 (ou um segundo talho em <0,2 s no mesmo sítio)
 *       = talho espelhado + 3 faíscas. O `slash` com melee 'steelclaw' cai aqui.
 *   FX.magnetSpark(x, y)            duas faíscas em U no alvo que já tinha ímã
 *   FX.magnetGlint(x, y, dur)       pingo de luz parado de quem ficou marcado (~0,9 s; renovar para manter)
 *   FX.mirrorLink(x0, y0, x1, y1)   risco reto entre dois alvos no salto (não é raio)
 *   FX.crush(x, y, R, opt)          anel baixo + lascas. opt.magnet (ou true) puxa as lascas ao centro
 *   FX.steelRail(x0, y0, x1, y1, dur)  trilho no chão. dur padrão 1,2 s (evo do canhão, m.rail)
 *   FX.gyroBall(owner, opt)         bola no sprite. opt.lastro 0..6 escala o DESENHO até ×1,4
 *                                   (não mexe no raio de dano). opt.marcha 0..6 deixa mais rápida e mais fina.
 *                                   opt.slam = última volta pesada. Renovar a cada tique (vida ~0,25 s).
 *                                   O slash com melee 'gyroball' também segura a bola; se vis.steelGyro
 *                                   trouxer { lastro, marcha, slam }, o giro genérico já pinta o tamanho certo.
 *   FX.ironPlates(owner, n, dur)    n chapas por ombro (uma a mais por acúmulo). Renovar enquanto o buff viver.
 *   FX.shiftGear(owner, n, dur)     engrenagens nos pés; n acelera. Renovar enquanto o buff viver.
 *   FX.spikeChips(x, y, R)          estouro em lascas (púas). Não é bola de fogo
 *   FX.steelBed(x, y, R, dur)       canteiro no chão. dur padrão 2 s (m.bed)
 *   FX.ironHead(x0, y0, x1, y1, opt) bloco trapezoidal no traço + impacto no fim.
 *                                   opt.bash = segundo golpe (maior, mais lascas). O slash com melee
 *                                   'ironhead' não corta em arco: se ninguém chamou ironHead neste fim,
 *                                   desenha um bloco curto. O dash genérico ainda espalha a forma `helm`.
 *   FX.magnetPull(cx, cy, pts)      riscos curtos dos marcados (pts[{x,y}]) até o centro
 *   FX.magnetBurst(x, y, R)         anel de limalha
 *   FX.magnetStick(x, y, dur, opt)  gruda e treme. dur padrão 0,35 s. No fim estoura (opt.burst === false desliga;
 *                                   opt.R = raio do estouro). Não chamar magnetBurst de novo se o estouro ficou ligado.
 *
 * Buffs: vis.buff 'plate' e 'gear' não desenham seta (o sp desses nomes é engolido).
 */
(() => {
  const PX = G.Sprites.PX;
  const VF = G.VFX;
  const H = (a, b, c) => G.U.hash(a, b, c);
  const snap = v => Math.round(v / PX) * PX;
  const lowFx = () => G.Settings && G.Settings.fx === 0;
  const sees = (x, y, m) => !G.Camera || !G.Camera.sees || G.Camera.sees(x, y, m);
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const easeOut = u => 1 - Math.pow(1 - c01(u), 3);
  const team = () => !!(G.FX.teamFxActive && G.FX.teamFxActive());
  const TAU = 6.2832;
  const STEEL = () => VF.colors('steel');

  function blk(ctx, x, y, col, a, s) {
    if (!(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a;
    ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), (s || 1) * PX, (s || 1) * PX);
    ctx.globalAlpha = A;
  }

  function lowRing(ctx, x, y, r, col, a) {
    if (!(a > 0) || r < 4) return;
    const n = Math.max(8, Math.ceil(r * TAU / (PX * 2.2)));
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU;
      blk(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.38, col, a);
    }
  }

  // ângulo + fator de velocidade; a posição sai de t (nada por quadro)
  function chipField(n) {
    const a = new Array(n * 2);
    for (let i = 0; i < n; i++) {
      a[i * 2] = (i + 0.35) / n * TAU;
      a[i * 2 + 1] = 0.62 + (i % 3) * 0.2;
    }
    return a;
  }

  function paintChips(ctx, o, P) {
    if (!o.chips || o.t <= 0) return;
    const t = o.t, life = o.life || 0.32;
    const env = o.pull ? Math.sin(c01(t / life) * Math.PI) : Math.min(1, t / 0.1);
    const fade = o.pull ? (t < life * 0.85 ? 1 : (1 - t / life) / 0.15) : 1 - t / life;
    if (fade <= 0) return;
    const n = o.chips.length >> 1;
    const reach = (o.R || 40) * (o.pull ? 0.62 : 0.9);
    for (let i = 0; i < n; i++) {
      const ang = o.chips[i * 2], sp = o.chips[i * 2 + 1];
      const dist = reach * env * sp;
      const grav = o.pull ? 0 : t * t * 110;
      const x = o.x + Math.cos(ang) * dist;
      const y = o.y + Math.sin(ang) * dist * 0.42 + grav;
      blk(ctx, x, y, i % 3 === 0 ? P[4] : i % 3 === 1 ? P[3] : P[2], fade, 2);
      blk(ctx, x - Math.cos(ang) * PX * 3, y - Math.sin(ang) * PX * 2, P[1], fade * 0.9);
    }
  }

  // ---------------- formas ----------------
  Object.assign(VF.SHAPES, {
    knuckle: { w: 16, h: 14, frames: 2, dir: true, proto: {
      name: 'Punho de aço', pal: 'steel', uses: 'Puño Meteoro'
    }, gen(P, f) {
      // corpo escuro, três nós brancos na frente (direita). O quadro 2 fecha o punho.
      const rows = f ? [
        '................',
        '................',
        '.....dddddd.....',
        '...ddmmmmmmdd...',
        '..dmmmmmmmmmmww.',
        '..dmmmmmmmmmmdw.',
        '..dmmmmddmmmmww.',
        '..dmmmmmmmmmmmd.',
        '..ddmmmmmmmmmdd.',
        '....ddddddddd...',
        '......ddddd.....',
        '................',
        '................',
        '................'
      ] : [
        '................',
        '......ddd.......',
        '....ddmmmmdd....',
        '...dmmmmmmmmmdd.',
        '..dmmmmmmmmmmww.',
        '..dmmmmmmmmmmdw.',
        '..dmmmmdmmmmmww.',
        '..dmmmmmmmmmmmd.',
        '...ddmmmmmmmdd..',
        '.....ddddddd....',
        '.......ddd......',
        '................',
        '................',
        '................'
      ];
      rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.') P.set(x, y, row[x]); });
      P.outline();
    } },
    // 4 pontas. O nome não é `caltrop`: esse já é a púa de 3 pontas do Veneno.
    spur: { w: 13, h: 13, frames: 2, proto: {
      name: 'Púa de aço', pal: 'steel', uses: 'Púas de Acero'
    }, gen(P, f) {
      const tips = [[6, 1], [11, 6], [6, 11], [1, 6]];
      tips.forEach(([x1, y1], i) => {
        P.line(6, 6, x1, y1, 'm', 1, 'd');
        P.set(x1, y1, 'w');
        const dx = Math.sign(x1 - 6), dy = Math.sign(y1 - 6);
        P.set(x1 - dx, y1 - dy, f && (i & 1) === 0 ? 'w' : 'l');
      });
      P.fill((x, y) => Math.hypot(x - 6, y - 6) < 1.7 ? 'l' : null);
      P.set(5, 5, 'w');
      P.outline();
    } },
    helm: { w: 16, h: 10, dir: true, proto: {
      name: 'Elmo de aço', pal: 'steel', uses: 'Cabeza de Hierro'
    }, gen(P) {
      for (let x = 1; x <= 13; x++) {
        const t = (x - 1) / 12, hw = 1.15 + t * 3.15;
        for (let y = 0; y < 10; y++) {
          const dy = Math.abs(y - 4.5);
          if (dy > hw) continue;
          const edge = dy > hw - 1.05, band = x >= 7 && x <= 9;
          P.set(x, y, edge ? 'd' : band ? 'w' : dy < 1.15 ? 'l' : 'm');
        }
      }
      P.outline();
    } },
    magnet: { w: 13, h: 13, frames: 2, proto: {
      name: 'Ímã', pal: 'steel', uses: 'Bomba Imán'
    }, gen(P, f) {
      // ferradura: abertura em cima, barriga redonda, polos branco e #56667a
      for (let y = 1; y <= 8; y++) {
        P.set(2, y, y < 3 ? 'w' : 'l'); P.set(3, y, y < 3 ? 'w' : 'm');
        P.set(9, y, 'd'); P.set(8, y, y < 3 ? 'd' : 'm');
      }
      for (let x = 2; x <= 9; x++) { P.set(x, 8, 'm'); P.set(x, 9, 'd'); P.set(x, 7, x > 3 && x < 8 ? 'l' : 'm'); }
      P.set(4, 9, 'm'); P.set(5, 10, 'd'); P.set(6, 10, 'd'); P.set(7, 9, 'm');
      P.set(4, 6, 'l'); P.set(5, 8, 'l');
      if (f) { P.set(2, 0, 'w'); P.set(3, 0, 'w'); } else { P.set(9, 0, 'd'); }
      P.outline();
    } }
  });

  // ---------------- feixe polido ----------------
  function steelBeam(ctx, b, P, now, k) {
    const len = b.len || 0;
    if (len < PX) return;
    const hw = Math.max(PX * 2.2, (b.width || 28) * 0.5) * (0.72 + 0.28 * (k == null ? 1 : k));
    const seg = PX * 2, seed = b.seed | 0;
    for (let d = 0; d < len; d += seg) {
      const t = d / len;
      const tip = t > 0.9 ? 1 - (t - 0.9) / 0.1 * 0.65 : (t < 0.04 ? t / 0.04 : 1);
      const edge = (H((d / PX) | 0, 2, seed) - 0.5) * PX;
      const h = Math.max(PX, hw * tip);
      for (let y = -h; y <= h; y += PX) {
        const r = Math.abs(y) / h;
        ctx.fillStyle = r > 0.84 ? P[2] : r > 0.5 ? P[3] : P[4];
        ctx.fillRect(d, snap(y + (r > 0.7 ? edge : 0)), seg, PX);
      }
      if (t > 0.02 && t < 0.98 && H((d / PX) | 0, 5, seed) > 0.72) {
        ctx.fillStyle = P[1];
        ctx.fillRect(d, snap(-h - PX), seg, PX);
        ctx.fillRect(d, snap(h), seg, PX);
      }
    }
    const sd = (now * 320) % Math.max(PX * 4, len);
    ctx.fillStyle = P[4];
    ctx.fillRect(snap(sd), -PX, PX * 5, PX * 2);
    ctx.fillStyle = P[3];
    ctx.fillRect(snap((sd + len * 0.37) % len), -PX * 2, PX * 3, PX);
  }

  // ---------------- projéteis ----------------
  function drawMirror(ctx, p, L, alpha) {
    const P = VF.colors((p.vis && p.vis.pal) || 'steel');
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const x = p.x, y = p.y - (L || 0);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    for (let i = 5; i >= 1; i--) blk(ctx, x - ca * i * 5, y - sa * i * 5, i < 3 ? P[4] : P[3], 0.92 - i * 0.13);
    const s = 9;
    for (let i = -s; i <= s; i += PX) {
      const w = s - Math.abs(i);
      for (let j = -w; j <= w; j += PX) {
        const e = Math.abs(i) / s;
        const col = e > 0.78 ? P[2] : (Math.abs(j) <= PX && i > -PX) ? P[4] : P[3];
        blk(ctx, x + i * ca - j * sa, y + i * sa + j * ca, col, 1);
      }
    }
    ctx.restore();
  }

  function drawMagnetShot(ctx, p, L, alpha) {
    const P = STEEL();
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const x = p.x, y = p.y - (L || 0);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tm = (p.t * 14) | 0;
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    for (let i = 1; i <= 6; i++) {
      const off = (H(i, tm, 4) - 0.5) * 7;
      blk(ctx, x - ca * i * 5 - sa * off, y - sa * i * 5 + ca * off, i & 1 ? P[1] : P[2], 0.9);
    }
    VF.draw(ctx, 'magnet', 'steel', x, y, { scale: (p.r || 7) >= 8 ? 1.85 : 1.55, frame: (p.t * 10) | 0 });
    ctx.restore();
  }

  // ---------------- efeitos persistentes ----------------
  let list = [];

  function add(o) {
    if (list.length >= 72) list.shift();
    o.t = 0;
    o.team = team();
    o.seed = o.seed || ((Math.random() * 997) | 0);
    list.push(o);
    return o;
  }

  function track(k, owner, patch, life) {
    for (const o of list) if (o.k === k && o.owner === owner) {
      o.t = 0; o.life = life;
      if (patch) Object.assign(o, patch);
      return o;
    }
    return add(Object.assign({ k, owner, life }, patch));
  }

  function steelClaw(x, y, ang, radius, color, vis, step, arc) {
    if (step == null) {
      step = 0;
      for (const o of list) if (o.k === 'claw' && o.t < 0.2 && Math.abs(o.x - x) < 42 && Math.abs(o.y - y) < 42) { step = 1; break; }
    }
    return add({
      k: 'claw', x, y, ang: ang || 0, R: radius || 62,
      arc: arc || 1.7, step: step | 0, life: 0.28
    });
  }

  function magnetSpark(x, y) { return add({ k: 'uspark', x, y, life: 0.32 }); }
  function magnetGlint(x, y, dur) {
    for (const o of list) if (o.k === 'glint' && Math.abs(o.x - x) < 10 && Math.abs(o.y - y) < 10) {
      o.t = 0; o.life = dur || 0.9; return o;
    }
    return add({ k: 'glint', x, y, life: dur || 0.9 });
  }
  function mirrorLink(x0, y0, x1, y1) { return add({ k: 'link', x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: 0.22 }); }

  function crush(x, y, R, opt) {
    const magnet = opt === true || !!(opt && opt.magnet);
    R = R || 54;
    const n = lowFx() ? 6 : (magnet ? 12 : 9);
    return add({ k: 'crush', x, y, R, pull: magnet, life: magnet ? 0.5 : 0.36, chips: chipField(n) });
  }

  function steelRail(x0, y0, x1, y1, dur) {
    return add({ k: 'rail', x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: dur || 1.2 });
  }

  function gyroPos(o) {
    if (o.owner && !o.owner.dead) return { x: o.owner.x, y: o.owner.y - ((G.LIFT || 18) * 0.85) };
    return { x: o.x, y: o.y };
  }
  function gyroBall(owner, opt) {
    opt = opt || {};
    if (!owner) return null;
    return track('gyro', owner, {
      lastro: clamp(opt.lastro || 0, 0, 6),
      marcha: clamp(opt.marcha || 0, 0, 6),
      slam: !!opt.slam
    }, opt.life || 0.28);
  }
  function gyroFromSlash(x, y, fx) {
    const g = fx && fx.steelGyro;
    for (const o of list) if (o.k === 'gyro') {
      const p = gyroPos(o);
      if (Math.hypot(p.x - x, p.y - y) < 52) {
        o.t = 0; o.life = Math.max(o.life, 0.22);
        if (g) { o.lastro = clamp(g.lastro || 0, 0, 6); o.marcha = clamp(g.marcha || 0, 0, 6); o.slam = !!g.slam; }
        return o;
      }
    }
    return add({
      k: 'gyro', x, y,
      lastro: g ? clamp(g.lastro || 0, 0, 6) : 0,
      marcha: g ? clamp(g.marcha || 0, 0, 6) : 0,
      slam: !!(g && g.slam), life: 0.22
    });
  }

  function ironPlates(owner, n, dur) {
    if (!owner) return null;
    return track('plates', owner, { n: clamp(n | 0, 0, 6) }, dur || 0.4);
  }
  function shiftGear(owner, n, dur) {
    if (!owner) return null;
    return track('gears', owner, { n: clamp(n | 0, 0, 6) }, dur || 0.4);
  }

  function spikeChips(x, y, R) {
    const n = lowFx() ? 6 : 11;
    return add({ k: 'chips', x, y, R: R || 40, life: 0.38, chips: chipField(n) });
  }
  function steelBed(x, y, R, dur) { return add({ k: 'bed', x, y, R: R || 36, life: dur || 2 }); }

  function ironHead(x0, y0, x1, y1, opt) {
    opt = opt || {};
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const bash = !!opt.bash;
    return add({
      k: 'head', x0, y0, x1, y1, x: x1, y: y1, ang, bash,
      life: 0.34, chips: chipField(lowFx() ? 5 : (bash ? 10 : 7)), R: bash ? 40 : 28
    });
  }
  function headNear(x, y) {
    for (const o of list) if (o.k === 'head' && o.t < 0.4 && Math.hypot(o.x1 - x, o.y1 - y) < 40) return true;
    return false;
  }

  function magnetPull(x, y, pts, y2) {
    // (cx, cy, [{x,y}, ...]) ou (x0, y0, x1, y1): um risco do inimigo até a cratera
    if (typeof pts === 'number') return add({ k: 'pull', x: pts, y: y2, pts: [x, y], n: 1, life: 0.28 });
    const src = Array.isArray(pts) ? pts : [];
    const n = Math.min(8, src.length);
    const flat = new Array(n * 2);
    for (let i = 0; i < n; i++) { flat[i * 2] = src[i].x; flat[i * 2 + 1] = src[i].y; }
    return add({ k: 'pull', x, y, pts: flat, n, life: 0.3 });
  }
  function magnetBurst(x, y, R) { return add({ k: 'mburst', x, y, R: R || 48, life: 0.42 }); }
  function magnetStick(x, y, dur, opt) {
    opt = opt || {};
    return add({ k: 'stick', x, y, life: dur == null ? 0.35 : dur, R: opt.R || 48, burst: opt.burst !== false });
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.k === 'stick' && o.burst && !o.did && o.t >= o.life) {
        o.did = true;
        magnetBurst(o.x, o.y, o.R);
      }
      if (o.t >= o.life) list.splice(i, 1);
    }
  }

  function drawClaw(ctx, o, P) {
    const u = o.t / o.life;
    const appear = u < 0.07 ? u / 0.07 : 1;
    const sweep = easeOut(c01((u - 0.04) / 0.4));
    const fade = u > 0.58 ? (1 - u) / 0.42 : 1;
    const a = appear * (fade > 0.66 ? 1 : fade > 0.33 ? 0.66 : 0.33);
    if (!(a > 0) || sweep <= 0) return;
    const arc = Math.min(o.arc || 1.7, 2.6);
    const dir = o.step > 0 ? -1 : 1;
    const a0 = o.ang - dir * arc * 0.5;
    const span = dir * arc * sweep;
    const radii = [o.R * 0.94, o.R * 0.74, o.R * 0.56];
    for (let t = 0; t < 3; t++) {
      const r = radii[t];
      const n = Math.max(7, Math.ceil(Math.abs(span) * r / (PX * 1.15)));
      for (let i = 0; i <= n; i++) {
        const ang = a0 + span * (i / n);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const edge = o.step > 0 ? -1 : 1;
        blk(ctx, o.x + ca * (r + edge * PX), o.y + sa * (r + edge * PX), P[4], a);
        blk(ctx, o.x + ca * r, o.y + sa * r, P[3], a, 2);
        blk(ctx, o.x + ca * (r - PX * 2.2), o.y + sa * (r - PX * 2.2), P[1], a * 0.95);
      }
    }
    if (u < 0.14) blk(ctx, o.x + Math.cos(o.ang) * 10, o.y + Math.sin(o.ang) * 10, P[4], 1, 2);
    if (o.step > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = o.ang + (i - 1) * 0.42;
        const d = 12 + u * 78;
        blk(ctx, o.x + Math.cos(ang) * d, o.y + Math.sin(ang) * d, i === 1 ? P[4] : P[3], 1 - u, 2);
      }
    }
  }

  function drawUSpark(ctx, o, P) {
    const fade = 1 - o.t / o.life;
    const h = 16, w = 11;
    for (let i = 0; i <= h; i += PX) {
      blk(ctx, o.x - w, o.y - h * 0.35 + i, P[4], fade);
      blk(ctx, o.x + w, o.y - h * 0.35 + i, P[1], fade);
    }
    for (let i = -w; i <= w; i += PX) blk(ctx, o.x + i, o.y + h * 0.65, P[3], fade);
    const s = (o.t / o.life) * 12;
    blk(ctx, o.x - w, o.y - h * 0.35 - s, P[4], fade, 2);
    blk(ctx, o.x + w, o.y - h * 0.35 - s, P[1], fade, 2);
  }

  function drawGlint(ctx, o, P) {
    const a = 1 - o.t / o.life;
    const y = o.y - 22;
    blk(ctx, o.x, y, P[4], a, 2);
    blk(ctx, o.x - PX * 2, y, P[3], a);
    blk(ctx, o.x + PX * 2, y, P[3], a);
    blk(ctx, o.x, y - PX * 2, P[4], a);
    blk(ctx, o.x, y + PX * 2, P[3], a);
  }

  function drawLink(ctx, o, P) {
    const u = o.t / o.life;
    const fade = u < 0.25 ? 1 : 1 - (u - 0.25) / 0.75;
    const n = Math.max(1, Math.ceil(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) / PX));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = o.x0 + (o.x1 - o.x0) * t, y = o.y0 + (o.y1 - o.y0) * t;
      blk(ctx, x, y, P[4], fade);
      if ((i & 1) === 0) blk(ctx, x, y + PX, P[3], fade * 0.85);
    }
  }

  function drawCrush(ctx, o, P) {
    const u = o.t / o.life;
    const R = o.R * easeOut(Math.min(1, u / 0.55));
    lowRing(ctx, o.x, o.y, Math.max(6, R), P[3], 1 - u);
    lowRing(ctx, o.x, o.y, Math.max(4, R * 0.62), P[4], (1 - u) * 0.85);
    paintChips(ctx, o, P);
  }

  function drawRail(ctx, o, P) {
    const u = o.t / o.life;
    const fade = Math.min(1, o.t * 10, u > 0.78 ? (1 - u) / 0.22 : 1);
    const dx = o.x1 - o.x0, dy = o.y1 - o.y0;
    const len = Math.hypot(dx, dy) || 1;
    const ca = dx / len, sa = dy / len, nx = -sa, ny = ca;
    const gap = 5;
    const run = (o.t * 90) | 0;
    for (let d = 0; d <= len; d += PX) {
      const x = o.x0 + ca * d, y = o.y0 + sa * d;
      blk(ctx, x + nx * gap, y + ny * gap, P[2], fade);
      blk(ctx, x - nx * gap, y - ny * gap, P[3], fade);
      const tick = ((d / PX) | 0);
      if ((tick + run) % 8 === 0) blk(ctx, x, y, P[4], fade);
      if (tick % 8 === 0) {
        for (let s = -gap - PX; s <= gap + PX; s += PX) blk(ctx, x + nx * s, y + ny * s, P[1], fade * 0.95);
      }
    }
  }

  function drawGyro(ctx, o, P) {
    const pos = gyroPos(o);
    const lastro = clamp(o.lastro || 0, 0, 6);
    const marcha = clamp(o.marcha || 0, 0, 6);
    const scale = (1 + 0.4 * lastro / 6) * (1 - 0.32 * marcha / 6);
    const R = (o.slam ? 17 : 14) * scale;
    const thin = marcha >= 3;
    const now = performance.now() / 1000;
    const spin = now * (o.slam ? 4.2 : 6.5 + marcha * 2.5) + o.seed;
    const ca = Math.cos(spin), sa = Math.sin(spin);
    const ry = R * (thin ? 0.58 : 0.88);
    const band = (thin ? 0.7 : 1.6) * PX * (o.slam ? 1.35 : 1);
    for (let i = -R; i <= R; i += PX * 2) blk(ctx, pos.x + i, pos.y + ry + PX * 2, '#0c1218', 0.45);
    for (let j = -ry; j <= ry; j += PX) for (let i = -R; i <= R; i += PX) {
      const e = (i * i) / (R * R + 0.01) + (j * j) / (ry * ry + 0.01);
      if (e > 1) continue;
      const across = i * ca + j * sa;
      let col = e > 0.8 ? P[0] : e > 0.5 ? P[1] : P[2];
      if (i < -R * 0.15 && j < 0 && e < 0.72) col = P[3];
      if (Math.abs(across) < band) col = P[4];
      else if (Math.abs(across) < band + PX) col = P[3];
      blk(ctx, pos.x + i, pos.y + j, col, 1);
    }
    if (o.slam) {
      lowRing(ctx, pos.x, pos.y + ry * 0.15, R + 8, P[4], 0.95);
      lowRing(ctx, pos.x, pos.y + ry * 0.15, R + 16, P[1], 0.75);
    }
  }

  function drawPlates(ctx, o, P) {
    const n = o.n | 0;
    if (n <= 0 || !o.owner || o.owner.dead) return;
    const x = o.owner.x, y = o.owner.y - (o.owner.bodyH || 28) * 0.7;
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        const px = x + side * 18, py = y - i * PX * 3.2;
        for (let row = 0; row < 4; row++) {
          const hw = 3 + Math.floor(row * 0.8);
          for (let col = -hw; col <= hw; col++) {
            const edge = Math.abs(col) >= hw - 0 || row === 0;
            blk(ctx, px + col * PX, py + row * PX, row === 0 ? P[4] : edge ? P[3] : row > 2 ? P[1] : P[2], 1);
          }
        }
      }
    }
  }

  function cog(ctx, x, y, r, ang, teeth, P, lit) {
    for (let i = 0; i < teeth; i++) {
      const a = ang + i / teeth * TAU;
      const col = i === lit ? P[4] : (i & 1 ? P[3] : P[2]);
      for (let d = r - PX; d <= r + PX * 2; d += PX) blk(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, col, 1);
    }
    const hub = r - PX * 2;
    for (let j = -hub; j <= hub; j += PX) for (let i = -hub; i <= hub; i += PX) {
      if (i * i + j * j <= hub * hub) blk(ctx, x + i, y + j, P[1], 1);
    }
    blk(ctx, x, y, P[3], 1, 2);
  }
  function drawGears(ctx, o, P) {
    if (!o.owner || o.owner.dead) return;
    const n = Math.max(1, o.n | 0);
    const now = performance.now() / 1000;
    const spd = 2.1 + n * 1.7;
    const x = o.owner.x, y = o.owner.y - 2;
    cog(ctx, x - 14, y, 11, now * spd, 6, P, 0);
    cog(ctx, x + 13, y + 1, 8, -now * spd * 1.35 + 0.6, 5, P, 0);
  }

  function drawBed(ctx, o, P) {
    const fade = Math.min(1, o.t * 8, (o.life - o.t) * 3);
    const R = o.R || 36;
    lowRing(ctx, o.x, o.y, R, P[3], fade);
    lowRing(ctx, o.x, o.y, R * 0.62, P[1], fade * 0.7);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.15) / n * TAU;
      const rr = R * (0.3 + (i % 3) * 0.22);
      const x = o.x + Math.cos(a) * rr, y = o.y + Math.sin(a) * rr * 0.38;
      blk(ctx, x - PX * 3, y, P[1], fade);
      blk(ctx, x - PX, y, P[2], fade);
      blk(ctx, x + PX, y, P[4], fade);
      blk(ctx, x + PX * 3, y, P[3], fade);
    }
  }

  function drawHead(ctx, o, P) {
    const u = easeOut(Math.min(1, o.t / (o.bash ? 0.15 : 0.18)));
    const fade = o.t < 0.22 ? 1 : Math.max(0, 1 - (o.t - 0.22) / 0.12);
    const x = o.x0 + (o.x1 - o.x0) * u;
    const y = o.y0 + (o.y1 - o.y0) * u;
    const ang = o.ang, ca = Math.cos(ang), sa = Math.sin(ang);
    const len = o.bash ? 56 : 44;
    const hwF = o.bash ? 18 : 14, hwB = 6;
    for (let d = 0; d <= len; d += PX) {
      const t = d / len;
      const hw = hwB + (hwF - hwB) * t;
      for (let s = -hw; s <= hw; s += PX) {
        const r = Math.abs(s) / (hw || 1);
        const stripe = Math.abs(t - 0.58) < 0.1;
        const face = t > 0.9;
        const col = r > 0.88 ? P[0] : (stripe || face) ? P[4] : r < 0.4 ? P[3] : P[2];
        blk(ctx, x - ca * (len - d) - sa * s, y - sa * (len - d) + ca * s, col, fade);
      }
    }
    if (u > 0.9) paintChips(ctx, { x: o.x1, y: o.y1, t: (u - 0.9) / 0.1 * 0.16, life: 0.22, R: o.bash ? 34 : 24, chips: o.chips }, P);
  }

  function drawPull(ctx, o, P) {
    const u = easeOut(o.t / o.life);
    const fade = 1 - o.t / o.life;
    for (let i = 0; i < o.n; i++) {
      const px = o.pts[i * 2], py = o.pts[i * 2 + 1];
      const dx = o.x - px, dy = o.y - py;
      const dist = Math.hypot(dx, dy) || 1;
      const len = Math.min(22, dist * 0.4) * u;
      if (len < 4) continue;
      const n = Math.max(1, Math.ceil(len / PX));
      for (let k = 0; k <= n; k++) {
        const d = (k / n) * len;
        blk(ctx, px + dx / dist * d, py + dy / dist * d, k > n - 2 ? P[4] : P[3], fade, k === n ? 2 : 1);
      }
    }
  }

  function drawMBurst(ctx, o, P) {
    const u = o.t / o.life;
    const R = (o.R || 48) * easeOut(Math.min(1, u / 0.7));
    const fade = 1 - u;
    const n = lowFx() ? 10 : 16;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      const x = o.x + Math.cos(a) * R, y = o.y + Math.sin(a) * R * 0.5;
      for (let k = 0; k < 3; k++) blk(ctx, x + Math.cos(a) * k * PX, y + Math.sin(a) * k * PX * 0.5, k === 0 ? P[4] : P[2], fade);
    }
    lowRing(ctx, o.x, o.y, Math.max(4, R * 0.72), P[3], fade);
  }

  function drawStick(ctx, o) {
    const wob = Math.sin(o.t * 42) * 1.6;
    VF.draw(ctx, 'magnet', 'steel', o.x + wob, o.y - (G.LIFT || 18), { scale: 1.45, frame: (o.t * 14) | 0 });
  }

  function anchor(o) {
    if (o.owner) return { x: o.owner.x, y: o.owner.y, m: 80 };
    if (o.x0 != null) return { x: (o.x0 + o.x1) * 0.5, y: (o.y0 + o.y1) * 0.5, m: 160 };
    return { x: o.x || 0, y: o.y || 0, m: (o.R || 40) + 48 };
  }

  function draw(ctx) {
    const P = STEEL();
    for (const o of list) {
      const al = o.team && G.Settings && G.Settings.skillAlpha ? G.Settings.skillAlpha() : 1;
      if (!(al > 0)) continue;
      const a = anchor(o);
      if (!sees(a.x, a.y, a.m)) continue;
      ctx.save();
      ctx.globalAlpha *= al;
      try {
        if (o.k === 'claw') drawClaw(ctx, o, P);
        else if (o.k === 'uspark') drawUSpark(ctx, o, P);
        else if (o.k === 'glint') drawGlint(ctx, o, P);
        else if (o.k === 'link') drawLink(ctx, o, P);
        else if (o.k === 'crush') drawCrush(ctx, o, P);
        else if (o.k === 'rail') drawRail(ctx, o, P);
        else if (o.k === 'gyro') drawGyro(ctx, o, P);
        else if (o.k === 'plates') drawPlates(ctx, o, P);
        else if (o.k === 'gears') drawGears(ctx, o, P);
        else if (o.k === 'chips') paintChips(ctx, o, P);
        else if (o.k === 'bed') drawBed(ctx, o, P);
        else if (o.k === 'head') drawHead(ctx, o, P);
        else if (o.k === 'pull') drawPull(ctx, o, P);
        else if (o.k === 'mburst') drawMBurst(ctx, o, P);
        else if (o.k === 'stick') drawStick(ctx, o);
      } catch (e) { /* um VFX não derruba o quadro */ }
      ctx.restore();
    }
  }

  function clear() { list = []; }

  // ---- ligações ----
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, { 'mirror-shot': drawMirror, 'magnet-bomb': drawMagnetShot });
  VF.BEAM_DRAW.steelbeam = steelBeam;

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSp = fx.sp, baseSlash = fx.slash;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.steelKeep) clear(); };
  fx.sp = (shape, pal, x, y, o) => {
    if (shape === 'plate' || shape === 'gear') return;
    return baseSp(shape, pal, x, y, o);
  };
  fx.slash = (x, y, angle, radius, arc, color, vis) => {
    vis = vis || {};
    if (vis.melee === 'steelclaw') { steelClaw(x, y, angle, radius, color, vis, vis.step, arc); return; }
    if (vis.melee === 'gyroball') { gyroFromSlash(x, y, vis); return; }
    if (vis.melee === 'ironhead') {
      if (!headNear(x, y)) ironHead(x - Math.cos(angle) * 40, y - Math.sin(angle) * 40, x, y);
      return;
    }
    return baseSlash(x, y, angle, radius, arc, color, vis);
  };
  fx.steelSwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, {
    steelClaw, magnetSpark, magnetGlint, mirrorLink, crush, steelRail, gyroBall, ironPlates, shiftGear,
    spikeChips, steelBed, ironHead, magnetPull, magnetBurst, magnetBoom: magnetBurst, magnetStick
  });

  Object.assign(VF.MOVE, {
    'metal-claw': { melee: 'steelclaw', pal: 'steel' },
    'flash-cannon': { beam: 'steelbeam', proj: 'steelbeam', pal: 'steel' },
    'meteor-mash': { proj: 'knuckle', trail: 'spark', pal: 'steel' },
    'mirror-shot': { proj: 'shard', trail: 'spark', pal: 'steel' },
    'gyro-ball': { melee: 'gyroball', pal: 'steel' },
    'iron-defense': { buff: 'plate', pal: 'steel' },
    'shift-gear': { buff: 'gear', pal: 'steel' },
    'steel-spikes': { proj: 'spur', pal: 'steel' },
    'iron-head': { proj: 'helm', melee: 'ironhead', pal: 'steel' },
    'magnet-bomb': { proj: 'magnet', pal: 'steel' }
  });
})();
