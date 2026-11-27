/* ============ vfx-psychic.js — visual dos ataques de Psíquico ============
 * Carregar DEPOIS de vfx.js, fx.js e dos outros vfx-*.js (e antes de projectile.js só importa o PROJ_DRAW, que é lido na hora de desenhar).
 * Ficha: docs/ataques/psiquico-fichas.md (alternativa A). Pixel art em blocos de PX; nada de ctx.filter.
 * Paletas novas: PAL.mind (violeta-rosa com branco quente), PAL.mist (névoa cinza-violeta), PAL.hot (rosa a branco: lâmina de volta, visão).
 *
 * LIGADO SOZINHO (G.VFX.MOVE; o gameplay não precisa chamar nada):
 *   SHAPES mwave (onda mental, 3 quadros, dir) · eye (olho, 2 quadros) · mblade (lâmina fina, dir) · morb (esfera com anel, 3 quadros)
 *   PROJ_DRAW['confusion']      onda sinuosa com cauda de 3 anéis (p.small = filha da divisão: menor)
 *   PROJ_DRAW['mist-ball']      bola de bruma com cauda de névoa (p.big/drawScale maior na evolução)
 *   PROJ_DRAW['psychic']        orbe do anel de Psíquico (p.spiral > 0 ou p.focus: brilha mais)
 *   PROJ_DRAW['psycho-cut']     lâmina girando, rosa na ida e branco-quente na volta (lê p.back, que o boomerang já põe)
 *   PROJ_DRAW['stored-power']   orbe de Poder Reserva (nasce com estalo nos 0,25 s; p.glow 0..1 opcional = brilho pelos acúmulos)
 *   BEAM_DRAW.mindray           Psicorrayo: faixa com anéis de onda correndo; p/ b.focus (acúmulos do alvo-foco, 0..6) >= 4 um olho pisca na ponta.
 *                               FX.beam(..., { beam: 'mindray', focus: n }) — fx.js agora repassa `focus` ao feixe.
 *   VFX.drawStatusConf          SUBSTITUÍDA: 1 estrelinha por acúmulo (opt.stacks 1..6) e, a partir de 6, o halo de Desvarío (vermelho-violeta pulsando)
 *
 * CONTRATO para o gameplay (todas aceitam ghost: dentro de G.FX.pushTeamFx() sai com skillAlpha). x,y = pés/chão, salvo nota.
 *   CONFUSIÓN
 *     FX.waveHit(x, y, ang)                    estalo da onda ao acertar
 *     FX.waveSplit(x, y, ang)                  a onda se parte em duas (evo)
 *     FX.confSpiral(x, y, n, opt)              n estrelas girando sobre a cabeça (1 por acúmulo); opt.h altura do corpo (28), opt.follow = inimigo,
 *                                              opt.reap = desfaz a espiral (estrelas sobem e somem), opt.dur, opt.delay
 *     FX.resonance(x, y, k)                    ondinha rosa quando a Resonancia passa de ×1,15 (k = acúmulos, 0..6)
 *     FX.harvest(x, y, n, opt)                 Cosecha: espiral que se desfaz + estrelas + anel (n = acúmulos gastos). opt.h
 *     FX.desvario(x, y, R, opt)                estalo do Desvarío (R 44): anel serrilhado vermelho-violeta
 *     FX.mindLink(x0, y0, x1, y1, opt)         fio pulsante com anel nas pontas. opt.a / opt.b = inimigos (seguem), opt.dur, opt.delay, opt.dy (altura)
 *     FX.equalize(pts)                         Paranormal: pts = [{x,y}] dos atingidos: flash rosa em cada um + fios curtos entre vizinhos
 *   BOLA NEBLINA
 *     FX.mistField(x, y, r, dur, opt)          névoa no chão (raio 40, 2 s). opt.follow, opt.evo (mais densa), opt.collapse (implode ao fim). Devolve o objeto
 *     FX.mistEnd(o)                            apaga cedo (a implosão sai se o.collapse)
 *     FX.mistCollapse(x, y, r, opt)            implosão sozinha (anéis que fecham, estrias, clarão); opt.soft sem estrias
 *   PARANORMAL
 *     FX.psiWave(x, y, R, opt)                 anel de ondas que cresce (opt.evo: duplo e maior; opt.small: anel simples para o nova)
 *     FX.psiPull(x, y, R)                      o anel volta (evo): chevrons para dentro
 *   PSICORRAYO
 *     FX.rayBounce(x, y)                       ricochete: estalo no ponto onde o raio quica no Desvarío
 *   PSICOCORTE
 *     FX.bladeTurn(x, y, ang)                  clarão branco-quente no ponto de retorno
 *     FX.cutTrail(x0, y0, x1, y1, dur, opt)    corte residual no chão (largura opt.w 24, 1 s)
 *   PSICOCHOQUE
 *     FX.psyChain(pts, opt)                    pts = [{x,y,n}] (n = acúmulos do atingido): fios em sequência de 0,07 s + espiral crescendo em cada.
 *                                              opt.loop fecha o laço no 1.º; opt.forceDesv estala Desvarío no último. (Ou chame FX.mindLink salto a salto.)
 *   PREMONICIÓN
 *     FX.eyeMark(x, y, dur, opt)               marca no chão (x,y = ONDE VAI CAIR): olho abrindo e anel que fecha em dur (1,4); cor sobe de rosa a branco.
 *                                              opt.R 62, opt.target = inimigo marcado (olho sobre a cabeça), opt.strike (padrão true: ao fim chama futureStrike)
 *     FX.eyeMarkEnd(o)
 *     FX.futureStrike(x, y, R, opt)            coluna rosa-branca que cai + anel + estrelas. opt.delay (visão tripla: 0, 0,25, 0,5)
 *   TELETRANSPORTE
 *     FX.rewarp(x, y, opt)                     distorção em anéis: opt.in (chegada) ou saída; opt.r 36; opt.sprite = fn(ctx, x, y, alpha) que desenha o Pokémon (cópias esticadas)
 *     FX.teleEcho(x, y, R, dur, opt)           eco: espiral com olho; ao fim implode sozinho (R 90, dur 0,9). opt.noImplode
 *     FX.teleImplode(x, y, R)                  só a implosão (se o gameplay quiser chamar à mão)
 *   ESPACIO RARO
 *     FX.trickRoom(x, y, r, dur, opt)          zona com bordas pulsando, anéis que fecham e relógio girando ao contrário. opt.follow, opt.evo. Devolve o objeto
 *     FX.trickEnd(o)
 *     FX.trickBeat(x, y, r)                    latido do evo (anel que fecha)
 *   PODER RESERVA
 *     FX.orbBirth(x, y)                        estalo quando nasce um orbe novo
 *     FX.orbBurst(x, y, R)                     o orbe se desprende e estoura (evo, R 50)
 *   BUFFS (renovar enquanto o buff vive, como Recogida)
 *     FX.mindHalo(owner, n, dur)               Paz Mental: n pontinhos violeta orbitando os pés (n = acúmulos 0..5)
 *     FX.gravRing(owner, n, dur)               Masa Cósmica: anel orbital tracejado que gira (mais grosso e com mais satélites a cada acúmulo)
 *   FX.psychicSwap(lista) / FX.psychicKeep = true  (só a página de preview)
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
  const kick = v => { if (!team() && G.Camera && G.Camera.kick) G.Camera.kick(v); };

  VF.PAL.mind = ['#46104e', '#9a2a94', '#f060b8', '#ffa8d8', '#fff4e8'];
  VF.PAL.mist = ['#2a2040', '#50407a', '#8a78b8', '#c0b0e0', '#f0e8ff'];
  VF.PAL.hot = ['#a02a6e', '#ff6ab0', '#ffc0e0', '#fff0f8', '#ffffff'];
  const MP = () => VF.colors('mind');
  const MI = () => VF.colors('mist');
  const HP = () => VF.colors('hot');
  const RED = ['#7a0a3a', '#ff3a6a', '#ff8ab8', '#fff0f8'];                // Desvarío

  // ---------------- utilidades de pixel ----------------
  function blk(ctx, x, y, col, a) {
    if (!(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a;
    ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), PX, PX);
    ctx.globalAlpha = A;
  }
  function star(ctx, x, y, col, a, big) {
    blk(ctx, x, y, col, a);
    if (big) { blk(ctx, x - PX, y, col, a * 0.8); blk(ctx, x + PX, y, col, a * 0.8); blk(ctx, x, y - PX, col, a * 0.8); blk(ctx, x, y + PX, col, a * 0.8); }
  }
  function ell(ctx, cx, cy, rx, ry, col, a) {
    if (rx < PX || !(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a;
    ctx.fillStyle = col;
    const n = Math.max(1, Math.ceil(ry / PX));
    for (let j = -n; j <= n; j++) {
      const v = j / n, w = rx * Math.sqrt(Math.max(0, 1 - v * v));
      if (w < PX * 0.5) continue;
      ctx.fillRect(snap(cx - w), snap(cy + j * PX), Math.max(PX, snap(w * 2)), PX);
    }
    ctx.globalAlpha = A;
  }
  /** Anel de blocos (sq < 1 = achatado no chão). */
  function cring(ctx, x, y, r, col, a, size, sq, ph) {
    if (!(a > 0) || r < 3) return;
    const n = Math.min(72, Math.max(8, Math.ceil(r * TAU / (PX * 2.4))));
    sq = sq || 1; ph = ph || 0;
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU + ph;
      blk(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * sq, col, a);
      if (size > 1) blk(ctx, x + Math.cos(ang) * (r - PX), y + Math.sin(ang) * (r - PX) * sq, col, a * 0.7);
    }
  }
  function emit(o, fn) {
    if (o && o.team) G.FX.pushTeamFx();
    try { fn(); } finally { if (o && o.team) G.FX.popTeamFx(); }
  }
  const px = (x, y, col, o) => G.FX.px(x, y, col, o);

  // ---------------- sprites ----------------
  Object.assign(VF.SHAPES, {
    // onda mental: 2 arcos concêntricos que pulsam, convexos para a direita
    mwave: { w: 13, h: 19, frames: 3, dir: true, proto: { name: 'Onda mental', pal: 'mind', uses: 'Confusión, anéis de Paranormal, Psicorrayo' }, gen(P, f) {
      const cx = 1, cy = 9, r1 = [6.2, 7.2, 6.7][f], r2 = r1 - 3.7;
      P.fill((x, y) => {
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), a = Math.abs(Math.atan2(dy, dx));
        if (a > 1.08) return null;
        if (Math.abs(d - r1) < 0.62) return a < 0.35 ? 'w' : a < 0.8 ? 'l' : 'm';
        if (Math.abs(d - r2) < 0.62 && a < 0.95) return a < 0.4 ? 'w' : 'l';
        return null;
      });
      P.outline();
    } },
    // olho psíquico (Premonición, foco do Psicorrayo, centro do eco)
    eye: { w: 13, h: 9, frames: 2, proto: { name: 'Olho psíquico', pal: 'mind', uses: 'Premonición, eco do Teletransporte' }, gen(P, f) {
      const cx = 6, cy = 4, hh = f === 0 ? 3.5 : 1.1;
      P.fill((x, y) => {
        const dx = (x - cx) / 6.2, dy = y - cy;
        if (Math.abs(dx) > 1) return null;
        const lim = hh * Math.sqrt(1 - dx * dx);
        if (Math.abs(dy) > lim + 0.2) return null;
        const dd = Math.hypot(x - cx, dy);
        if (f === 0 && dd < 1.5) return (x === cx - 1 && y === cy - 1) ? 'w' : 'o';
        if (f === 0 && dd < 2.7) return 'm';
        return Math.abs(dy) > lim - 0.5 ? 'l' : 'w';
      });
      P.outline();
    } },
    // lâmina fina curva: gume branca na frente (convexa), pontas para trás
    mblade: { w: 17, h: 11, dir: true, proto: { name: 'Lâmina psíquica', pal: 'mind', uses: 'Psicocorte' }, gen(P) {
      P.fill((x, y) => {
        const d1 = Math.hypot((x - 8.4) / 8.2, (y - 5) / 5), d2 = Math.hypot((x - 5.2) / 7.8, (y - 5) / 5.4);
        if (d1 > 1 || d2 <= 1) return null;
        return d1 > 0.8 ? 'w' : d1 > 0.55 ? 'l' : 'm';
      });
      P.outline();
    } },
    // esfera com anel (Poder Reserva, Psíquico)
    morb: { w: 11, h: 11, frames: 3, proto: { name: 'Esfera mental', pal: 'mind', uses: 'Psíquico, Poder Reserva, eco' }, gen(P, f) {
      P.fill((x, y) => {
        const dx = x - 5, dy = y - 5, d = Math.hypot(dx, dy);
        if (d < 1.7) return 'w';
        if (d < 3.1) return dx + dy > 1.5 ? 'm' : 'l';
        if (d < 4.2) return dx + dy > 0 ? 'd' : 'm';
        if (d >= 4.6 && d < 5.4) {
          const a = Math.atan2(dy, dx) + f * 2.1;
          return Math.sin(a * 2) > -0.35 ? 'l' : null;
        }
        return null;
      });
      P.outline();
    } }
  });

  // ---------------- cache de névoa (1 px de arte por célula) ----------------
  const mcache = new Map();
  function mistSprite(r, v) {
    const rq = Math.max(18, Math.round(r / 6) * 6);
    const key = rq + '|' + v;
    let cv = mcache.get(key);
    if (cv) return cv;
    const rx = Math.ceil(rq / PX), ry = Math.ceil(rq * 0.62 / PX);
    cv = document.createElement('canvas');
    cv.width = rx * 2 + 2; cv.height = ry * 2 + 2;
    const c = cv.getContext('2d'), P = MI();
    const ox = rx + 1, oy = ry + 1;
    for (let cy = -ry; cy <= ry; cy++) for (let cx = -rx; cx <= rx; cx++) {
      const nx = cx / rx, ny = cy / ry, d = Math.hypot(nx, ny);
      const lump = H(cx >> 1, cy >> 1, v + 3) * 0.2 + H(cx, cy, v + 8) * 0.07;
      if (d > 0.96 - lump) continue;
      const n = H((cx >> 1) + 5, (cy >> 1) - 3, v);
      c.globalAlpha = d > 0.78 ? 0.34 : 0.5 + 0.18 * (1 - d);
      c.fillStyle = n > 0.78 ? P[3] : n > 0.35 ? P[2] : P[1];
      c.fillRect(ox + cx, oy + cy, 1, 1);
    }
    mcache.set(key, cv);
    return cv;
  }
  function paintMist(ctx, x, y, r, a, now, v) {
    const cv = mistSprite(r, v), rq = Math.max(18, Math.round(r / 6) * 6), k = r / rq;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= a;
    const w = cv.width * PX * k, h = cv.height * PX * k;
    ctx.drawImage(cv, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
    ctx.restore();
  }

  // ---------------- lista de efeitos persistentes ----------------
  let list = [];
  function add(o) {
    if (list.length >= 70) list.shift();
    o.t = 0;
    o.team = team();
    o.seed = o.seed != null ? o.seed : ((Math.random() * 997) | 0);
    list.push(o);
    return o;
  }
  function track(k, owner, patch, life) {
    for (const o of list) if (o.k === k && o.owner === owner) {
      o.t = 0; o.life = life;
      if (patch) Object.assign(o, patch);
      return o;
    }
    return add(Object.assign({ k, owner, life, acc: 0 }, patch));
  }

  // ---------------- API ----------------
  function confSpiral(x, y, n, opt) {
    opt = opt || {};
    return add({ k: 'cspiral', x, y, n: Math.max(1, Math.min(6, (n | 0) || 1)), h: opt.h || 28, follow: opt.follow || null,
      reap: !!opt.reap, delay: opt.delay || 0, life: (opt.dur || (opt.reap ? 0.5 : 0.8)) + (opt.delay || 0) });
  }
  function harvest(x, y, n, opt) {
    opt = opt || {};
    const h = opt.h || 28;
    confSpiral(x, y, Math.max(1, n || 1), { reap: true, h, follow: opt.follow });
    const o = { team: team() };
    emit(o, () => {
      const P = MP();
      for (let i = 0; i < Math.min(10, 3 + (n | 0) * 2); i++) {
        const a = Math.random() * TAU;
        px(x, y - h * 0.62, i % 3 === 0 ? P[4] : P[3], { vx: Math.cos(a) * 60, vy: Math.sin(a) * 40 - 55, life: 0.3 + Math.random() * 0.2, drag: 0.92 });
      }
      G.FX.ring(x, y - h * 0.5, 4, 26 + (n | 0) * 2, P[3], 0.28, 2);
    });
  }
  function resonance(x, y, k) {
    add({ k: 'ripple', x, y: y - 14, R: 14 + (k | 0) * 3, life: 0.32 });
  }
  function desvario(x, y, R, opt) {
    add({ k: 'desv', x, y: y - 12, R: R || 44, life: 0.42, delay: (opt && opt.delay) || 0 });
    kick(0.03);
  }
  function mindLink(x0, y0, x1, y1, opt) {
    opt = opt || {};
    return add({ k: 'link', x0, y0, x1, y1, a: opt.a || null, b: opt.b || null, dy: opt.dy != null ? opt.dy : 14,
      delay: opt.delay || 0, life: (opt.dur || 0.4) + (opt.delay || 0), dur: opt.dur || 0.4 });
  }
  function equalize(pts) {
    if (!pts || !pts.length) return;
    const n = Math.min(pts.length, 10);
    for (let i = 0; i < n; i++) {
      add({ k: 'pflash', x: pts[i].x, y: pts[i].y - 14, R: 14, life: 0.32 });
      if (i > 0 && i % 2 === 0) mindLink(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, { dur: 0.28 });
    }
  }

  function mistField(x, y, r, dur, opt) {
    opt = opt || {};
    return add({ k: 'mist', g: 1, x, y, r: r || 40, life: dur || 2, evo: !!opt.evo, collapse: !!opt.collapse, follow: opt.follow || null, acc: 0 });
  }
  function mistEnd(o) { if (o && o.life > o.t + 0.3) o.life = o.t + 0.3; }
  function mistCollapse(x, y, r, opt) {
    opt = opt || {};
    r = r || 40;
    add({ k: 'implode', g: 1, x, y, R: r, life: 0.55 });
    if (!opt.soft) {
      const o = { team: team() };
      emit(o, () => {
        const P = MI();
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * TAU + Math.random() * 0.4, d = r * (0.8 + Math.random() * 0.4);
          px(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, P[Math.random() < 0.5 ? 3 : 2], { vx: -Math.cos(a) * d * 2.2, vy: -Math.sin(a) * d * 1.3, life: 0.4, drag: 0.97, size: Math.random() < 0.3 ? 2 : 1 });
        }
      });
    }
    kick(0.04);
  }

  function psiWave(x, y, R, opt) {
    opt = opt || {};
    add({ k: 'wave', x, y: y - 14, R: R || 92, evo: !!opt.evo, small: !!opt.small, life: opt.evo ? 0.5 : 0.42 });
  }
  function psiPull(x, y, R) { add({ k: 'pull', x, y: y - 14, R: R || 100, life: 0.45 }); }
  function rayBounce(x, y) {
    add({ k: 'pflash', x, y, R: 22, life: 0.3 });
    const o = { team: team() };
    emit(o, () => { const P = HP(); for (let i = 0; i < 6; i++) { const a = Math.random() * TAU; px(x, y, P[3], { vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0.25 }); } });
  }
  function bladeTurn(x, y, ang) {
    add({ k: 'pflash', x, y, R: 16, life: 0.28, hot: true });
    emit({ team: team() }, () => {
      for (let s = -1; s <= 1; s += 2) G.FX.sp('mblade', 'hot', x, y, { vx: Math.cos((ang || 0) + s * 1.3) * 90, vy: Math.sin((ang || 0) + s * 1.3) * 90, life: 0.22, scale: 0.8, angle: (ang || 0) + s * 1.3 });
    });
  }
  function cutTrail(x0, y0, x1, y1, dur, opt) {
    opt = opt || {};
    const len = Math.hypot(x1 - x0, y1 - y0);
    return add({ k: 'cut', g: 1, x0, y0, x1, y1, len, ang: Math.atan2(y1 - y0, x1 - x0), w: opt.w || 24, life: dur || 1, x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
  }
  function psyChain(pts, opt) {
    opt = opt || {};
    if (!pts || !pts.length) return;
    const step = 0.07;
    const n = Math.min(pts.length, 12);
    for (let i = 0; i < n; i++) {
      confSpiral(pts[i].x, pts[i].y, pts[i].n || 1, { delay: i * step, dur: 0.7 });
      if (i > 0) mindLink(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, { delay: (i - 1) * step, dur: 0.32 });
    }
    if (opt.loop && n > 2) mindLink(pts[n - 1].x, pts[n - 1].y, pts[0].x, pts[0].y, { delay: (n - 1) * step, dur: 0.4 });
    if (opt.forceDesv) desvario(pts[n - 1].x, pts[n - 1].y, 44, { delay: (n - 1) * step + (opt.loop ? 0.1 : 0.05) });
  }

  function eyeMark(x, y, dur, opt) {
    opt = opt || {};
    return add({ k: 'eyemark', g: 'ga', x, y, R: opt.R || 62, life: dur || 1.4, target: opt.target || null, strike: opt.strike !== false, evo: !!opt.evo });
  }
  function eyeMarkEnd(o) { if (o) { o.strike = false; o.life = Math.min(o.life, o.t + 0.15); } }
  function futureStrike(x, y, R, opt) {
    opt = opt || {};
    return add({ k: 'strike', g: 'ga', x, y, R: R || 62, delay: opt.delay || 0, life: 0.6 + (opt.delay || 0) });
  }

  function rewarp(x, y, opt) {
    opt = opt || {};
    return add({ k: 'rewarp', x, y, R: opt.r || 36, in: !!opt.in, sprite: opt.sprite || null, life: 0.45 });
  }
  function teleEcho(x, y, R, dur, opt) {
    opt = opt || {};
    return add({ k: 'echo', g: 'ga', x, y, R: R || 90, life: dur || 0.9, noImplode: !!(opt && opt.noImplode) });
  }
  function teleImplode(x, y, R) { add({ k: 'implode', g: 1, x, y, R: R || 90, life: 0.5 }); kick(0.05); }

  function trickRoom(x, y, r, dur, opt) {
    opt = opt || {};
    return add({ k: 'trick', g: 1, x, y, r: r || 105, life: dur || 5, evo: !!opt.evo, follow: opt.follow || null, acc: 0 });
  }
  function trickEnd(o) { if (o && o.life > o.t + 0.4) o.life = o.t + 0.4; }
  function trickBeat(x, y, r) { add({ k: 'implode', g: 1, x, y, R: r || 100, life: 0.4, soft: true }); }

  function orbBirth(x, y) { add({ k: 'pflash', x, y, R: 18, life: 0.3 }); }
  function orbBurst(x, y, R) {
    add({ k: 'pflash', x, y, R: R || 50, life: 0.36 });
    emit({ team: team() }, () => {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + Math.random() * 0.5;
        G.FX.sp('morb', 'mind', x, y, { vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, life: 0.3, scale: 0.55, frameRate: 14 });
      }
    });
    kick(0.04);
  }
  function mindHalo(owner, n, dur) { return track('halo', owner, { n: n | 0 }, dur || 0.4); }
  function gravRing(owner, n, dur) { return track('grav', owner, { n: n | 0 }, dur || 0.4); }
  function waveHit(x, y, ang) {
    G.FX.sp('mwave', 'mind', x, y, { life: 0.2, scale: 1.4, angle: ang || 0, frameRate: 14, fade: false });
    if (!lowFx()) emit({ team: team() }, () => { const P = MP(); for (let i = 0; i < 4; i++) { const a = Math.random() * TAU; px(x, y, P[3], { vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, life: 0.22 }); } });
  }
  function waveSplit(x, y, ang) {
    ang = ang || 0;
    emit({ team: team() }, () => {
      for (let s = -1; s <= 1; s += 2) G.FX.sp('mwave', 'mind', x, y, { vx: Math.cos(ang + s * 0.7) * 160, vy: Math.sin(ang + s * 0.7) * 160, life: 0.26, scale: 0.9, angle: ang + s * 0.7, frameRate: 14 });
    });
    add({ k: 'pflash', x, y, R: 18, life: 0.26 });
  }

  // ---------------- desenho dos objetos ----------------
  function ownerPos(o) { return o.owner || o; }

  function dCspiral(ctx, o) {
    const P = MP();
    const e = o.follow && !o.follow.dead ? o.follow : null;
    const x = e ? e.x : o.x, y = e ? e.y : o.y;
    const t = o.t - o.delay, life = o.life - o.delay, u = c01(t / life);
    const hy = y - o.h * 0.62;
    for (let i = 0; i < o.n; i++) {
      let a = t * 4.2 + i * TAU / o.n, rr = 9, yy = hy, al;
      if (o.reap) {
        const k = easeOut(u);
        rr = 9 + k * 16; yy = hy - k * 28; a += k * 5; al = 1 - u;
      } else {
        const grow = c01((t - i * 0.05) / 0.12);
        al = grow * (u > 0.75 ? (1 - u) / 0.25 : 1);
      }
      if (al <= 0) continue;
      const sx = x + Math.cos(a) * rr, sy = yy + Math.sin(a) * rr * 0.45;
      blk(ctx, sx + PX * 0.5, sy + PX * 0.5, P[0], al * 0.7);
      star(ctx, sx, sy, i & 1 ? P[4] : P[3], al, i % 2 === 0);
    }
  }
  function dRipple(ctx, o) {
    const u = o.t / o.life, P = MP();
    cring(ctx, o.x, o.y, 4 + o.R * easeOut(u), P[3], 1 - u, 1, 0.8);
    cring(ctx, o.x, o.y, 2 + o.R * 0.6 * easeOut(u), P[4], (1 - u) * 0.8, 1, 0.8);
  }
  function dPflash(ctx, o) {
    const u = o.t / o.life, P = o.hot ? HP() : MP();
    if (u < 0.35) ell(ctx, o.x, o.y, o.R * 0.45 * (1 - u), o.R * 0.45 * (1 - u), P[4], 0.9 * (1 - u * 2));
    cring(ctx, o.x, o.y, o.R * easeOut(u), P[3], 1 - u, 1, 1);
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + 0.4, d = o.R * (0.3 + 0.8 * easeOut(u));
      blk(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, P[4], 1 - u);
    }
  }
  function dDesv(ctx, o) {
    const u = o.t / o.life, e = easeOut(u * 1.15);
    if (u < 0.2) ell(ctx, o.x, o.y, o.R * 0.5, o.R * 0.5, RED[3], 0.7 * (1 - u * 5));
    cring(ctx, o.x, o.y, o.R * e, RED[1], 1 - u * u, 2, 1);
    cring(ctx, o.x, o.y, o.R * e * 0.8, RED[2], (1 - u) * 0.7, 1, 1);
    for (let k = 0; k < 12; k++) {                                   // raios serrilhados do centro para a borda
      const a = k / 12 * TAU + H(k, o.seed, 1) * 0.3, len = o.R * e;
      for (let d = o.R * 0.2; d < len; d += PX * 1.6) {
        const j = (H(k, (d / PX) | 0, o.seed) - 0.5) * 7;
        blk(ctx, o.x + Math.cos(a) * d - Math.sin(a) * j, o.y + Math.sin(a) * d + Math.cos(a) * j, d > len * 0.7 ? RED[3] : RED[1], (1 - u) * 0.9);
      }
    }
  }
  function dLink(ctx, o) {
    const P = MP();
    const t = o.t - o.delay, u = c01(t / o.dur);
    const ax = o.a && !o.a.dead ? o.a.x : o.x0, ay = (o.a && !o.a.dead ? o.a.y : o.y0) - o.dy;
    const bx = o.b && !o.b.dead ? o.b.x : o.x1, by = (o.b && !o.b.dead ? o.b.y : o.y1) - o.dy;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const n = Math.min(54, Math.ceil(len / (PX * 1.4)));
    const al = u > 0.7 ? (1 - u) / 0.3 : 1, reach = easeOut(u * 4);
    for (let i = 0; i <= n * reach; i++) {
      const s = i / n, w = Math.sin(s * 11 - t * 22) * 3 * Math.sin(s * Math.PI);
      const pulse = ((s * 5 - t * 9) % 1 + 1) % 1 < 0.2;
      const lx = ax + dx * s + nx * w, ly = ay + dy * s + ny * w;
      blk(ctx, lx, ly, pulse ? P[4] : (i & 1 ? P[3] : P[2]), al);
      blk(ctx, lx + PX, ly, P[2], al * 0.7); blk(ctx, lx, ly + PX, P[1], al * 0.6);
    }
    const rr = 3 + Math.sin(t * 30) * 1 + u * 3;
    cring(ctx, ax, ay, rr, P[3], al * 0.9, 1, 1);
    if (reach > 0.9) cring(ctx, bx, by, rr, P[3], al * 0.9, 1, 1);
  }
  function dMist(ctx, o, P, pass) {
    const a = c01(o.t / 0.25) * (o.life - o.t < 0.35 ? c01((o.life - o.t) / 0.35) : 1);
    if (!(a > 0)) return;
    const MI_ = MI(), r = o.r, now = o.t, v = o.seed & 3;
    const rr = r * (0.92 + 0.08 * Math.sin(now * 2.4));
    paintMist(ctx, o.x, o.y, rr, a * (o.evo ? 1 : 0.85), now, v);
    paintMist(ctx, o.x + Math.sin(now * 1.3) * 4, o.y + Math.cos(now * 1.1) * 2, rr * 0.7, a * 0.7, now, (v + 1) & 3);
    cring(ctx, o.x, o.y, r * 0.98, MI_[3], a * 0.45, 1, 0.62, now * 0.4);
    if (o.evo) cring(ctx, o.x, o.y, r * 0.55, MI_[4], a * 0.25, 1, 0.62, -now * 0.6);
  }
  function dImplode(ctx, o) {
    const u = o.t / o.life, P = MP(), M = MI();
    if (u < 0.72) {
      const k = u / 0.72;
      for (let i = 0; i < 3; i++) {
        const q = c01(k * 1.1 - i * 0.08);
        cring(ctx, o.x, o.y, o.R * (1 - easeOut(q) * 0.92), i === 0 ? P[4] : i === 1 ? P[3] : M[3], 0.35 + 0.6 * q, 1, 0.62, i * 0.7);
      }
      if (!o.soft) for (let j = 0; j < 8; j++) {
        const a = j / 8 * TAU + 0.3, d0 = o.R * (1 - k) + 4;
        for (let s = 0; s < 3; s++) blk(ctx, o.x + Math.cos(a) * (d0 + s * 5), o.y + Math.sin(a) * (d0 + s * 5) * 0.62, s === 0 ? P[4] : P[2], 0.8 * k);
      }
    } else {
      const k = (u - 0.72) / 0.28;
      ell(ctx, o.x, o.y, o.R * 0.4 * (1 - k * 0.4), o.R * 0.25 * (1 - k * 0.4), P[4], 0.8 * (1 - k));
      cring(ctx, o.x, o.y, o.R * 0.7 * easeOut(k), P[3], 1 - k, 2, 0.62);
    }
  }
  function dWave(ctx, o) {
    const u = o.t / o.life, e = easeOut(u), P = MP(), R = o.R;
    const r = R * e, a = 1 - u;
    if (u < 0.2) ell(ctx, o.x, o.y, R * 0.25, R * 0.25, P[4], 0.6 * (1 - u * 5));
    cring(ctx, o.x, o.y, r, P[3], a, 2, 1);
    cring(ctx, o.x, o.y, r * 0.84, P[2], a * 0.7, 1, 1);
    if (o.evo) cring(ctx, o.x, o.y, r * 1.18, P[1], a * 0.6, 1, 1);
    if (!o.small) {
      const n = o.evo ? 10 : 8;
      for (let i = 0; i < n; i++) {
        const ang = i / n * TAU + o.seed;
        VF.draw(ctx, 'mwave', 'mind', o.x + Math.cos(ang) * r, o.y + Math.sin(ang) * r, { angle: ang, alpha: a, scale: 0.9 + (o.evo ? 0.3 : 0), frame: ((o.t * 12) | 0) });
      }
    }
  }
  function dPull(ctx, o) {
    const u = o.t / o.life, P = MP();
    const r = o.R * (1 - easeOut(u) * 0.85), a = u < 0.8 ? 1 : (1 - u) / 0.2;
    cring(ctx, o.x, o.y, r, P[3], a * 0.8, 2, 1);
    for (let i = 0; i < 8; i++) {
      const ang = i / 8 * TAU + 0.2;
      VF.draw(ctx, 'mwave', 'mind', o.x + Math.cos(ang) * r, o.y + Math.sin(ang) * r, { angle: ang + Math.PI, alpha: a, scale: 1.1, frame: ((o.t * 12) | 0) });
    }
    if (u > 0.85) ell(ctx, o.x, o.y, o.R * 0.2, o.R * 0.2, P[4], (u - 0.85) / 0.15 * 0.6);
  }
  function dCut(ctx, o) {
    const u = o.t / o.life, P = MP();
    const a = (u < 0.1 ? u / 0.1 : 1) * (u > 0.7 ? (1 - u) / 0.3 : 1);
    ctx.save();
    ctx.translate(o.x0, o.y0); ctx.rotate(o.ang);
    ctx.globalAlpha *= a;
    ctx.fillStyle = P[1]; ctx.globalAlpha *= 0.2; ctx.fillRect(0, -o.w / 2, o.len, o.w);
    ctx.globalAlpha /= 0.2;
    ctx.fillStyle = P[3];
    ctx.fillRect(0, -o.w / 2 - 1, o.len, PX * 0.5); ctx.fillRect(0, o.w / 2 - PX * 0.5, o.len, PX * 0.5);
    const ph = Math.floor(o.t * 12);
    for (let d = 0; d < o.len; d += PX * 3) {
      if ((d / (PX * 3) + ph) % 3 !== 0) continue;
      ctx.fillStyle = P[2]; ctx.globalAlpha *= 0.5; ctx.fillRect(d, -o.w * 0.4, PX, o.w * 0.8); ctx.globalAlpha *= 2;
    }
    ctx.fillStyle = P[4]; ctx.globalAlpha *= 0.55 + 0.3 * Math.sin(o.t * 28);
    ctx.fillRect(0, -PX * 0.5, o.len, PX);
    ctx.restore();
  }
  function dEye(ctx, x, y, u, sc, blinkAt) {
    const blink = ((u * 7) % 1) > 0.9 || (blinkAt && u < 0.1);
    VF.draw(ctx, 'eye', u < 0.5 ? 'mind' : 'hot', x, y, { scale: sc, frame: blink ? 1 : 0 });
  }
  function dEyemark(ctx, o, P, pass) {
    const u = c01(o.t / o.life), x = o.x, y = o.y, M = MP(), Hh = HP();
    const col = u < 0.4 ? M : Hh;
    if (pass === 0) {
      const rr = o.R * (1 - 0.62 * u);
      ell(ctx, x, y, o.R * 0.95, o.R * 0.95 * 0.6, M[0], 0.14 + 0.2 * u);
      cring(ctx, x, y, o.R, M[2], 0.35, 1, 0.6);
      cring(ctx, x, y, rr, col[3], 0.55 + 0.45 * u, 2, 0.6, u * 3);
      for (let i = 0; i < 4; i++) {                                  // setinhas que fecham em direção ao centro
        const a = i * TAU / 4 + u * 2, d = rr + 7;
        blk(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, col[4], 0.9);
      }
      if (u > 0.82 && Math.floor(o.t * 20) % 2 === 0) ell(ctx, x, y, rr, rr * 0.6, col[4], 0.25);
    } else {
      dEye(ctx, x, y - 8 - 4 * u, u, 0.8 + u * 0.7, true);
      const tg = o.target && !o.target.dead ? o.target : null;
      if (tg) {
        const hy = tg.y - (tg.bodyH || 28) - 12 + Math.sin(o.t * 6) * 1.5;
        dEye(ctx, tg.x, hy, u, 0.9 + u * 0.4, true);
        cring(ctx, tg.x, hy, 10 + (1 - u) * 4, col[3], 0.5, 1, 0.5, o.t * 2);
      }
    }
  }
  function dStrike(ctx, o, P, pass) {
    const t = o.t - o.delay;
    if (t < 0) return;
    const u = c01(t / (o.life - o.delay)), M = MP(), Hh = HP();
    if (pass === 0) {
      const e = easeOut(u * 1.3);
      if (u < 0.3) ell(ctx, o.x, o.y, o.R * (1 - u), o.R * 0.6 * (1 - u), Hh[3], 0.6 * (1 - u / 0.3));
      cring(ctx, o.x, o.y, o.R * e, Hh[3], (1 - u) * 0.9, 2, 0.6);
      cring(ctx, o.x, o.y, o.R * e * 0.6, M[3], (1 - u) * 0.7, 1, 0.6, 1);
    } else {
      const hw = o.R * 0.5 * (u < 0.28 ? easeOut(u / 0.28) : Math.max(0, 1 - (u - 0.28) / 0.55));
      if (hw < 1) return;
      const top = o.y - 260;
      for (let yy = top; yy < o.y; yy += PX) {
        const f = H((yy / PX) | 0, (o.t * 24) | 0, o.seed);
        const w = hw * (0.85 + f * 0.25);
        ctx.fillStyle = M[2]; ctx.globalAlpha *= 0.55; ctx.fillRect(snap(o.x - w), yy, snap(w * 2), PX); ctx.globalAlpha /= 0.55;
        ctx.fillStyle = Hh[2]; ctx.fillRect(snap(o.x - w * 0.7), yy, snap(w * 1.4), PX);
        ctx.fillStyle = Hh[3]; ctx.fillRect(snap(o.x - w * 0.4), yy, snap(w * 0.8), PX);
        ctx.fillStyle = Hh[4]; ctx.fillRect(snap(o.x - w * 0.18), yy, Math.max(PX, snap(w * 0.36)), PX);
      }
    }
  }
  function dRewarp(ctx, o) {
    const u = o.t / o.life, k = o.in ? 1 - easeOut(u) : easeOut(u), P = MP();
    const a = u < 0.7 ? 1 : (1 - u) / 0.3;
    for (let i = 0; i < 3; i++) {
      const rr = 6 + o.R * (k * (1 - i * 0.2)) + i * 2;
      const n = Math.min(40, Math.max(10, Math.ceil(rr * TAU / (PX * 2.2))));
      for (let q = 0; q < n; q++) {
        const ang = q / n * TAU, wob = Math.sin(ang * 5 + o.t * 22 + i) * 2.4;
        blk(ctx, o.x + Math.cos(ang) * (rr + wob), o.y - 18 + Math.sin(ang) * (rr + wob) * 0.8, i === 0 ? P[4] : i === 1 ? P[3] : P[2], a * (0.9 - i * 0.2));
      }
    }
    if (o.sprite) for (let j = -1; j <= 1; j += 2) {                 // pós-imagens que se afastam (saída) ou se juntam (chegada)
      const s = 6 + (o.in ? 1 - u : u) * 16;
      try { o.sprite(ctx, o.x + j * s, o.y, 0.3 * a * (o.in ? u : 1 - u * 0.5)); } catch (e) { /* idem */ }
    }
  }
  function dEcho(ctx, o, P, pass) {
    const u = c01(o.t / o.life), M = MP();
    if (pass === 0) {
      cring(ctx, o.x, o.y, o.R * (1 - 0.5 * easeOut(u)), M[2], 0.25 + 0.5 * u, 1, 0.62, o.t);
      const Rs = 26 + u * 6;
      for (let arm = 0; arm < 3; arm++) for (let s = 0; s < 11; s++) {
        const q = s / 11, ang = o.t * (4 + u * 9) + arm * TAU / 3 + q * 3.2, rad = (0.15 + 0.85 * q) * Rs * (1 - 0.35 * u);
        blk(ctx, o.x + Math.cos(ang) * rad, o.y + Math.sin(ang) * rad * 0.62, q > 0.7 ? M[4] : q > 0.35 ? M[3] : M[2], 0.45 + 0.55 * q);
      }
      ell(ctx, o.x, o.y, 6 + u * 4, 4 + u * 2.5, M[0], 0.8);
    } else {
      VF.draw(ctx, 'morb', 'mind', o.x, o.y - 6, { scale: 1.05 + u * 0.5, frame: (o.t * 12) | 0 });
      dEye(ctx, o.x, o.y - 6, u, 0.7, false);
    }
  }
  function dTrick(ctx, o) {
    const a = c01(o.t / 0.3) * (o.life - o.t < 0.4 ? c01((o.life - o.t) / 0.4) : 1);
    if (!(a > 0)) return;
    const M = MP(), I = MI(), r = o.r, now = o.t;
    ell(ctx, o.x, o.y, r * 0.99, r * 0.6, M[0], 0.2 * a);
    ell(ctx, o.x, o.y, r * 0.72, r * 0.43, M[1], 0.12 * a);
    cring(ctx, o.x, o.y, r * (1 + 0.025 * Math.sin(now * 6)), M[3], 0.85 * a, 2, 0.6, now * 0.2);
    cring(ctx, o.x, o.y, r * 0.93, M[2], 0.5 * a, 1, 0.6, -now * 0.3);
    const ns = o.evo ? 4 : 3;
    for (let i = 0; i < ns; i++) {                                  // o tempo é puxado para dentro
      const q = ((now * (o.evo ? 0.8 : 0.5) + i / ns) % 1), rr = r * (1 - q * 0.85);
      cring(ctx, o.x, o.y, rr, I[3], 0.45 * a * Math.sin(q * Math.PI), 1, 0.6, i);
    }
    const cr = Math.min(26, r * 0.28);                              // relógio ao contrário
    cring(ctx, o.x, o.y, cr, M[4], 0.8 * a, 1, 0.6);
    for (let h = 0; h < 12; h++) {
      const ang = h / 12 * TAU - 1.5708, rr = cr * 0.82;
      blk(ctx, o.x + Math.cos(ang) * rr, o.y + Math.sin(ang) * rr * 0.6, h % 3 === 0 ? M[4] : M[3], a);
    }
    const hand = (ang, len, col) => {
      for (let d = PX; d <= len; d += PX) blk(ctx, o.x + Math.cos(ang) * d, o.y + Math.sin(ang) * d * 0.6, col, a);
    };
    hand(-now * 2.4 - 1.5708, cr * 0.78, M[4]);
    hand(-now * 0.4 - 1.5708, cr * 0.5, M[3]);
    blk(ctx, o.x, o.y, M[4], a);
  }
  function dHalo(ctx, o) {
    const p = ownerPos(o), M = MP(), a = 0.5 + 0.5 * Math.sin(o.t * 5) * 0.3 + 0.2;
    cring(ctx, p.x, p.y, 25, M[1], 0.35, 1, 0.45, o.t * 0.5);
    for (let i = 0; i < o.n; i++) {
      const ang = o.t * 1.8 + i * TAU / Math.max(1, o.n);
      const x = p.x + Math.cos(ang) * 25, y = p.y + Math.sin(ang) * 25 * 0.45;
      blk(ctx, x + 2, y + 2, M[0], 0.7);
      star(ctx, x, y, M[3], 1, true);
      blk(ctx, x, y, M[4], 1);
    }
  }
  function dGrav(ctx, o) {
    const p = ownerPos(o), M = MP(), n = o.n;
    const cy = p.y - 14, R = 30 + n * 1.5;
    const dashes = 14, ph = o.t * 1.6;
    for (let i = 0; i < dashes; i++) {
      if (i & 1) continue;
      for (let s = 0; s < 3; s++) {
        const ang = ph + (i + s * 0.34) / dashes * TAU;
        const gx = p.x + Math.cos(ang) * R, gy = cy + Math.sin(ang) * R * 0.3, ga = Math.min(1, 0.55 + 0.08 * n);
        blk(ctx, gx, gy, s === 1 ? M[4] : M[3], ga); blk(ctx, gx, gy + PX, M[2], ga * 0.8);
        if (n >= 3) blk(ctx, p.x + Math.cos(ang) * (R - PX), cy + Math.sin(ang) * (R - PX) * 0.3, M[1], 0.55);
      }
    }
    for (let i = 0; i < n; i++) {
      const ang = -ph * 1.7 + i * TAU / Math.max(1, n);
      const x = p.x + Math.cos(ang) * R, y = cy + Math.sin(ang) * R * 0.3;
      VF.draw(ctx, 'morb', 'mind', x, y, { scale: 0.45, frame: (o.t * 8 + i) | 0 });
    }
  }

  const DRAW = {
    cspiral: dCspiral, ripple: dRipple, pflash: dPflash, desv: dDesv, link: dLink, mist: dMist, implode: dImplode,
    wave: dWave, pull: dPull, cut: dCut, eyemark: dEyemark, strike: dStrike, rewarp: dRewarp, echo: dEcho, trick: dTrick,
    halo: dHalo, grav: dGrav
  };

  function anchor(o) {
    if (o.owner) return { x: o.owner.x, y: o.owner.y, m: 80 };
    if (o.x0 != null) return { x: o.x, y: o.y, m: (o.len || 160) + 60 };
    return { x: o.x || 0, y: o.y || 0, m: (o.R || o.r || 40) + 80 };
  }

  let groundDone = false;
  function drawPass(ctx, pass) {
    for (const o of list) {
      const isG = o.g === 1, both = o.g === 'ga';
      if (pass === 0 ? !(isG || both) : isG) continue;
      if (pass === 1 && !both && o.g) continue;
      if (o.t < (o.delay || 0)) continue;
      const al = o.team && G.Settings && G.Settings.skillAlpha ? G.Settings.skillAlpha() : 1;
      if (!(al > 0)) continue;
      const a = anchor(o);
      if (!sees(a.x, a.y, a.m)) continue;
      const fn = DRAW[o.k];
      if (!fn) continue;
      ctx.save();
      ctx.globalAlpha *= al;
      try { fn(ctx, o, null, pass); } catch (e) { /* um VFX não derruba o quadro */ }
      ctx.restore();
    }
  }
  function drawGround(ctx) { groundDone = true; drawPass(ctx, 0); }

  // ---------------- atualização ----------------
  function ambient(o, dt) {
    if (o.k === 'mist' && sees(o.x, o.y, 60)) {
      o.acc += dt * (o.evo ? 12 : 8);
      while (o.acc >= 1) {
        o.acc -= 1;
        emit(o, () => {
          const M = MI(), a = Math.random() * TAU, d = Math.sqrt(Math.random()) * o.r * 0.8;
          px(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.6, M[Math.random() < 0.4 ? 4 : 3], { vy: -14 - Math.random() * 12, vx: (Math.random() - 0.5) * 10, life: 0.8, drag: 0.98, size: Math.random() < 0.35 ? 2 : 1 });
        });
      }
    } else if (o.k === 'trick' && sees(o.x, o.y, 60)) {
      o.acc += dt * 6;
      while (o.acc >= 1) {
        o.acc -= 1;
        emit(o, () => {
          const M = MP(), a = Math.random() * TAU, d = o.r * (0.5 + Math.random() * 0.45);
          px(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.6, M[Math.random() < 0.5 ? 3 : 4], { vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 18 - 10, life: 0.6, drag: 0.97 });
        });
      }
    } else if (o.k === 'halo' && o.n > 0 && Math.random() < dt * (1 + o.n * 1.6)) {
      const p = ownerPos(o);
      emit(o, () => px(p.x + (Math.random() - 0.5) * 30, p.y - 4, MP()[3], { vy: -28, life: 0.6 }));
    } else if (o.k === 'eyemark' && !o.did2 && o.t > o.life * 0.5 && sees(o.x, o.y, 60)) {
      o.did2 = true;
      emit(o, () => { const M = MP(); for (let i = 0; i < 6; i++) { const a = Math.random() * TAU; px(o.x + Math.cos(a) * o.R, o.y + Math.sin(a) * o.R * 0.6, M[3], { vx: -Math.cos(a) * 40, vy: -Math.sin(a) * 24, life: 0.5 }); } });
    } else if (o.k === 'strike' && !o.did && o.t >= o.delay + 0.02) {
      o.did = true;
      kick(0.07);
      if (sees(o.x, o.y, 80)) emit(o, () => {
        const H2 = HP();
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * TAU;
          px(o.x, o.y - 4, i % 3 === 0 ? H2[4] : H2[2], { vx: Math.cos(a) * 85, vy: Math.sin(a) * 50 - 70, life: 0.35 + Math.random() * 0.2, grav: 160 });
        }
      });
    }
  }
  function update(dt) {
    groundDone = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.follow && !o.follow.dead && o.k !== 'cspiral') { o.x = o.follow.x; o.y = o.follow.y; }
      try { ambient(o, dt); } catch (e) { /* idem */ }
      if (o.t >= o.life) {
        list.splice(i, 1);
        try {
          if (o.k === 'eyemark' && o.strike) futureStrike(o.x, o.y, o.R, { delay: 0 });
          else if (o.k === 'mist' && o.collapse) mistCollapse(o.x, o.y, o.r);
          else if (o.k === 'echo' && !o.noImplode) teleImplode(o.x, o.y, o.R);
        } catch (e) { /* idem */ }
      }
    }
  }
  function clear() { list = []; }

  // ---------------- confusión no inimigo (substitui a espiral genérica) ----------------
  function drawStatusConf(ctx, x, y, time, opt) {
    const o = opt || {};
    const st = Math.max(1, Math.min(6, (o.stacks | 0) || 3));
    const P = MP();
    const hy = y - (o.bodyH || 28) * 0.62 - 2;
    ctx.save();
    const desv = st >= 6;
    if (desv) {                                                       // Desvarío: halo vermelho-violeta pulsando
      const pul = 0.6 + 0.4 * Math.sin(time * 12);
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * TAU + time * 3;
        const rx = 12 + (o.r || 14) * 0.25 + pul * 2;
        blk(ctx, x + Math.cos(a) * rx, hy + Math.sin(a) * rx * 0.42, i & 1 ? RED[1] : RED[2], 0.55 + 0.4 * pul);
      }
    }
    for (let i = 0; i < st; i++) {
      const a = time * (desv ? 7 : 4.2) + i * TAU / st;
      const rr = 10 + (desv ? 2 : 0);
      const sx = x + Math.cos(a) * rr, sy = hy + Math.sin(a) * rr * 0.5;
      blk(ctx, sx + PX * 0.5, sy + PX * 0.5, desv ? RED[0] : P[0], 0.7);
      star(ctx, sx, sy, desv ? (i & 1 ? RED[3] : RED[2]) : (i & 1 ? P[4] : P[3]), 1, i % 2 === 0);
    }
    ctx.restore();
  }
  VF.drawStatusConf = drawStatusConf;

  // ---------------- projéteis ----------------
  const heading = p => Math.atan2(p.vy || 0, p.vx || 1);
  function drawConfusion(ctx, p, L, alpha) {
    const ang = heading(p), x = p.x, y = p.y - L, ca = Math.cos(ang), sa = Math.sin(ang);
    const sc = (p.small ? 0.7 : 1.15) * (p.r >= 8 ? 1.25 : 1);
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    const fr = (p.t * 12) | 0;
    for (let i = 1; i <= 3; i++) {                                    // cauda: 3 anéis menores, balançando
      const w = Math.sin(p.t * 16 - i * 1.3) * 2.2;
      VF.draw(ctx, 'mwave', 'mind', x - ca * i * 9 * sc - sa * w, y - sa * i * 9 * sc + ca * w, { angle: ang, scale: sc * (0.8 - i * 0.17), alpha: 0.7 - i * 0.17, frame: fr + i });
    }
    VF.draw(ctx, 'mwave', 'mind', x, y, { angle: ang, scale: sc, frame: fr });
    ctx.restore();
  }
  function drawMistBall(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, M = MI(), P = MP();
    const sc = p.drawScale != null ? p.drawScale : (p.big ? 1.3 : 1);
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    const ang = heading(p), ca = Math.cos(ang), sa = Math.sin(ang);
    for (let i = 4; i >= 1; i--) {                                    // cauda de névoa
      const off = (H(i, (p.t * 9) | 0, 4) - 0.5) * 5;
      ell(ctx, x - ca * i * 6 * sc - sa * off, y - sa * i * 6 * sc + ca * off, PX * (3.4 - i * 0.5) * sc, PX * (2.8 - i * 0.4) * sc, i & 1 ? M[2] : M[3], 0.55 - i * 0.08);
    }
    for (let i = 0; i < 5; i++) {                                     // véu ao redor
      const a = p.t * 3.2 + i * 1.26, d = (4.5 + (i & 1) * 2) * sc;
      ell(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, PX * 1.8 * sc, PX * 1.5 * sc, M[3], 0.6);
    }
    ell(ctx, x, y, PX * 3.6 * sc, PX * 3.2 * sc, M[2], 0.9);
    ell(ctx, x, y, PX * 2.2 * sc, PX * 2 * sc, P[3], 0.95);
    blk(ctx, x - PX, y - PX, P[4], 1);
    ctx.restore();
  }
  function drawPsychic(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, hot = p.spiral > 0 || p.focus;
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    const ang = heading(p), ca = Math.cos(ang), sa = Math.sin(ang);
    for (let i = 1; i <= 2; i++) VF.draw(ctx, 'morb', 'mind', x - ca * i * 6, y - sa * i * 6, { scale: 0.7 - i * 0.14, alpha: 0.45 - i * 0.12, frame: (p.t * 10) | 0 });
    VF.draw(ctx, 'morb', hot ? 'hot' : 'mind', x, y, { scale: hot ? 0.7 : 0.8, frame: (p.t * 10) | 0 });
    ctx.restore();
  }
  function drawCut(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, back = !!p.back, pal = back ? 'hot' : 'mind';
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    const spin = p.t * 16 * (back ? -1 : 1), sp = Math.hypot(p.vx || 0, p.vy || 0) || 1, ux = (p.vx || 0) / sp, uy = (p.vy || 0) / sp;
    for (let i = 3; i >= 1; i--) {
      VF.draw(ctx, 'mblade', pal, x - ux * i * 7, y - uy * i * 7, { angle: spin - i * 0.6, scale: 0.95, alpha: 0.4 - i * 0.09 });
    }
    VF.draw(ctx, 'mblade', pal, x, y, { angle: spin, scale: 1.15 });
    if (back) blk(ctx, x - PX * 0.5, y - PX * 0.5, '#ffffff', 0.9);
    ctx.restore();
  }
  function drawStored(ctx, p, L, alpha) {
    let x = p.x, y = p.y - L;
    const born = c01(p.t / 0.25), glow = p.glow != null ? p.glow : 0.4;
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    if (p.orb && p.owner && p.ospeed) {                               // rastro: posições atrás na órbita
      for (let i = 3; i >= 1; i--) {
        const oa = p.oa - Math.sign(p.ospeed) * i * 0.16;
        VF.draw(ctx, 'morb', 'mind', p.owner.x + Math.cos(oa) * p.orad, p.owner.y + Math.sin(oa) * p.orad * 0.7 - L, { scale: 0.85 - i * 0.18, alpha: 0.4 - i * 0.1, frame: (p.t * 8) | 0 });
      }
    }
    const sc = (0.9 + glow * 0.5) * (0.4 + 0.6 * easeOut(born)) * (p.r >= 8 ? 1.15 : 1);
    VF.draw(ctx, 'morb', glow > 0.7 ? 'hot' : 'mind', x, y, { scale: sc, frame: (p.t * 8) | 0 });
    if (p.t < 0.25) cring(ctx, x, y, 5 + 14 * born, MP()[4], 1 - born, 1, 1);
    ctx.restore();
  }

  // ---------------- feixe: Psicorrayo ----------------
  function mindRay(ctx, b, P, now, k) {
    const len = b.len || 0;
    if (len < PX * 2) return;
    const kk = k == null ? 1 : k;
    const hw = Math.max(PX * 2, (b.width || 40) * 0.5) * (0.55 + 0.45 * kk);
    const seg = PX * 2;
    const A = ctx.globalAlpha;
    for (let d = 0; d < len; d += seg) {
      const t = d / len;
      const tap = t < 0.08 ? 0.45 + t / 0.08 * 0.55 : t > 0.9 ? Math.max(0.3, 1 - (t - 0.9) * 5) : 1;
      const wob = 0.9 + 0.1 * Math.sin(d * 0.2 - now * 24);
      const h = hw * tap * wob;
      ctx.globalAlpha = A * 0.5; ctx.fillStyle = P[1]; ctx.fillRect(d, -snap(h), seg, snap(h) * 2);
      ctx.globalAlpha = A * 0.85; ctx.fillStyle = P[2]; ctx.fillRect(d, -snap(h * 0.66), seg, snap(h * 0.66) * 2);
      ctx.globalAlpha = A; ctx.fillStyle = P[3]; ctx.fillRect(d, -snap(h * 0.32), seg, snap(h * 0.32) * 2);
      ctx.fillStyle = P[4]; ctx.fillRect(d, -PX, seg, PX * 2);
    }
    const nr = Math.max(3, Math.min(8, (len / 40) | 0));
    for (let i = 0; i < nr; i++) {                                    // anéis de onda correndo ao longo
      const d = (now * 300 + i * len / nr) % len, t = d / len;
      const h = hw * (t < 0.08 ? 0.5 : 1) * 1.05;
      for (let y = -h; y <= h; y += PX) {
        const off = (y / h) * (y / h) * PX * 3;
        ctx.fillStyle = Math.abs(y) < h * 0.5 ? P[4] : P[3];
        ctx.fillRect(snap(d - off), snap(y), PX, PX);
      }
    }
    const f = b.focus | 0;
    if (f >= 4) {                                                      // alvo quase no teto: olho abre na ponta
      VF.draw(ctx, 'eye', f >= 6 ? 'hot' : 'mind', len - 4, 0, { scale: 1.2 + 0.15 * Math.sin(now * 14), frame: 0 });
    } else {
      cring(ctx, len - 2, 0, 5 + Math.sin(now * 20) * 1.5, P[4], 0.8, 1, 1);
    }
  }

  // ---------------- ligações ----------------
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, {
    'confusion': drawConfusion, 'mist-ball': drawMistBall, 'psychic': drawPsychic, 'psycho-cut': drawCut, 'stored-power': drawStored
  });
  VF.BEAM_DRAW.mindray = mindRay;

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => {
    baseDraw(ctx);
    if (!groundDone) drawPass(ctx, 0);
    drawPass(ctx, 1);
  };
  fx.clear = () => { baseClear(); if (!fx.psychicKeep) clear(); };
  fx.psychicSwap = l => { const old = list; list = l; return old; };
  fx.drawPsychicGround = drawGround;
  Object.assign(fx, {
    waveHit, waveSplit, confSpiral, resonance, harvest, desvario, mindLink, equalize,
    mistField, mistEnd, mistCollapse, psiWave, psiPull, rayBounce, bladeTurn, cutTrail, psyChain,
    eyeMark, eyeMarkEnd, futureStrike, rewarp, teleEcho, teleImplode, trickRoom, trickEnd, trickBeat,
    orbBirth, orbBurst, mindHalo, gravRing
  });

  Object.assign(VF.MOVE, {
    'confusion':    { proj: 'mwave', pal: 'mind' },                                 // PROJ_DRAW['confusion']; FX.waveHit/waveSplit
    'psybeam':      { beam: 'mindray', proj: 'mwave', pal: 'mind' },                // BEAM_DRAW.mindray
    'psychic':      { proj: 'morb', pal: 'mind' },                                  // PROJ_DRAW['psychic']
    'psycho-cut':   { proj: 'mblade', pal: 'mind' },                                // PROJ_DRAW['psycho-cut']
    'extrasensory': { proj: 'mwave', pal: 'mind' },                                 // FX.psiWave / psiPull / equalize
    'mist-ball':    { proj: 'morb', trail: 'wisp', pal: 'mind' },                   // PROJ_DRAW['mist-ball']; FX.mistField
    'calm-mind':    { buff: 'sparkle', pal: 'mind' },                               // FX.mindHalo
    'cosmic-power': { buff: 'sparkle', pal: 'mind' },                               // FX.gravRing
    'psyshock':     { proj: 'mwave', pal: 'mind' },                                 // FX.psyChain / mindLink
    'future-sight': { proj: 'eye', pal: 'mind' },                                   // FX.eyeMark / futureStrike
    'teleport':     { proj: 'morb', pal: 'mind' },                                  // FX.rewarp / teleEcho
    'trick-room':   { proj: 'morb', pal: 'mind' },                                  // FX.trickRoom
    'stored-power': { proj: 'morb', pal: 'mind' }                                   // PROJ_DRAW['stored-power']
  });
})();
