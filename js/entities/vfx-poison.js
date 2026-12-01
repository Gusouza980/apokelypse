/* ============ vfx-poison.js — visual de los ataques de Veneno ============
 * Estende G.VFX e G.FX (carregar DEPOIS de vfx.js, fx.js e vfx-fairy.js). Pixel art em blocos de PX.
 * Ficha: docs/ataques/veneno-fichas.md
 *
 *   PAL.acid / PAL.venom        verde-ácido (Bomba Ácida, Corroído) / roxo escuro (lodo, gás, Bomba Lodo)
 *   SHAPES sludge, caltrop, venomneedle, droplet, skull, poisonx, nodraw
 *   PROJ_DRAW['sludge']          gota de lodo que achata/estica (p.src.sludgeBomb = Bomba Lodo: maior, escura, bolhas)
 *   PROJ_DRAW['poison-sting']    agulha com gota (p.src.venomPierce = Puya Nociva: maior, ponta brilhante)
 *   PROJ_DRAW['venoshock']       orbe com núcleo que pulsa (p.hot ou p.tgt envenenado = pulsa mais rápido; p.src.venomBurst = evolução)
 *   PROJ_DRAW['acid-spray']      gota ácida verde com fumaça (p.src.acidBurst = evolução)
 *   PROJ_DRAW['toxic-spikes']    púa que salta (spikeJump)
 *   PROJ_DRAW['cross-poison']    o X voador (crossFly)
 *   FX.splat(x,y,ang)            respingo de gotas em leque (Residuos)
 *   FX.sludgeBlast(x,y,R)        explosão de lodo (Bomba Lodo)
 *   FX.sludgePuddle(x,y,r,dur)   poça avulsa (os campos 'patch' já desenham a sua pelo gancho)
 *   FX.gasCloud(x,y,R)           nuvem de gás que sobe e se desfaz (Gas Venenoso)
 *   FX.badPoison(e,dur)          bolhas escuras (e caveirinha no máximo) sobre «Gravemente envenenado»; e.badPoison = pontos
 *   FX.acidHiss(e,dur) | (x,y)   fumacinha amarela sobre «Corroído» | chiado pontual no salto da gota
 *   FX.acidRain(x,y,R)           chuva ácida do último salto
 *   FX.venomBurst(x,y,R,col,vis,wasPoisoned)  estouro roxo (R<=24: miniestouro de todo acerto; R>=46: evolução)
 *   FX.poisonX(x,y,aim,R,col,vis,step,rapid)   corte em X: cada chamada é uma lâmina; a segunda (step>0) fecha o X (vis.crit = X claro e grande)
 *   FX.spikeStep(x,y)            brilho quando um inimigo pisa numa púa
 *   VFX.drawStatusBadPoison / drawStatusCorrode(ctx,x,y,time,{stacks,r,bodyH})   mesmo molde dos drawStatus* de type-status.js
 *   VFX.drawSludgePuddle(ctx,x,y,r,now,alpha,t,pal,dark)   chamado pelo drawGroundFields para todo 'patch' de veneno
 *   VFX.drawPulse                ganhou crista de lodo (só para pal 'poison')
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
  const skill = o => o.team ? G.Settings.skillAlpha(1) : 1;
  const stepA = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;
  const TAU = 6.2832;
  const rnd = (a, b) => G.U.rand(a, b);

  VF.PAL.acid = ['#2a3a08', '#5c7a12', '#9ccc2a', '#d8f060', '#f8ffd0'];
  VF.PAL.venom = ['#1a0626', '#3a1052', '#6e2c9a', '#a043d0', '#d995f2'];
  const PO = VF.PAL.poison, AC = VF.PAL.acid, VE = VF.PAL.venom;
  const BAD = ['#16301a', '#2f5a2a', '#6aa43c'];                 // bolhas verde-escuras do «Gravemente envenenado»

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
    g.addColorStop(0, 'rgba(' + (c0 || '230,170,255') + ',' + a + ')');
    g.addColorStop(0.5, 'rgba(' + (c1 || '160,67,208') + ',' + (a * 0.4) + ')');
    g.addColorStop(1, 'rgba(60,16,82,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function ringBlocks(ctx, cx, cy, rx, ry, col, al, a0, span, step) {
    const n = Math.max(8, Math.ceil(rx * (span || TAU) / (PX * (step || 2))));
    for (let i = 0; i < n; i++) {
      const a = (a0 || 0) + i / n * (span || TAU);
      blk(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, col, al);
    }
  }

  // disco pixelado com luz no canto de cima (uma vez por raio e cor)
  const discs = new Map();
  function discCanvas(rc, c0, c1, c2) {
    const key = rc + c0 + c1 + c2;
    let cv = discs.get(key);
    if (cv) return cv;
    const S = rc * 2 + 3;
    cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const c = cv.getContext('2d'), m = S / 2 - 0.5;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - m, dy = y - m, d = Math.hypot(dx, dy);
      if (d > rc) continue;
      const lit = (-dx * 0.6 - dy * 0.8) / rc;
      c.fillStyle = d > rc - 1.1 ? c0 : lit > 0.45 ? c2 : c1;
      c.fillRect(x, y, 1, 1);
    }
    discs.set(key, cv);
    return cv;
  }
  function drawDisc(ctx, x, y, r, alpha, cols) {
    const rc = Math.max(1, Math.round(r / PX)), cv = discCanvas(rc, cols[0], cols[1], cols[2]);
    ctx.save();
    ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, Math.round(x - cv.width * PX / 2), Math.round(y - cv.height * PX / 2), cv.width * PX, cv.height * PX);
    ctx.restore();
  }
  // bolha: película fina, miolo translúcido, reflexo
  const bubs = new Map();
  function bubCanvas(rc, c1, c2) {
    const key = rc + c1 + c2;
    let cv = bubs.get(key);
    if (cv) return cv;
    const S = rc * 2 + 3;
    cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const c = cv.getContext('2d'), m = S / 2 - 0.5;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - m, y - m);
      if (d > rc) continue;
      if (d > rc - 1.1) { c.globalAlpha = 1; c.fillStyle = c1; } else { c.globalAlpha = 0.28; c.fillStyle = c1; }
      c.fillRect(x, y, 1, 1);
    }
    c.globalAlpha = 1; c.fillStyle = c2;
    c.fillRect(Math.max(1, Math.round(m - rc * 0.45)), Math.max(1, Math.round(m - rc * 0.45)), 1, 1);
    bubs.set(key, cv);
    return cv;
  }
  function drawBubble(ctx, x, y, r, alpha, c1, c2) {
    const rc = Math.max(1, Math.round(r / PX)), cv = bubCanvas(rc, c1, c2);
    ctx.save();
    ctx.globalAlpha *= alpha; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, Math.round(x - cv.width * PX / 2), Math.round(y - cv.height * PX / 2), cv.width * PX, cv.height * PX);
    ctx.restore();
  }
  const dropAt = (ctx, x, y, pal, sc, a) => VF.draw(ctx, 'droplet', pal, x, y, { scale: sc, alpha: a });

  // ---------------- sprites ----------------
  Object.assign(VF.SHAPES, {
    nodraw: { w: 1, h: 1, gen() { } },
    // gota de lodo: 2 frames (achatada no ar / esticada ao cair), brilho, furo escuro e gota pendurada
    sludge: { w: 13, h: 14, frames: 2, proto: { name: 'Gota de lodo', pal: 'poison', uses: 'Residuos, Bomba Ácida (pal acid)' }, gen(P, f) {
      const cx = 6, cy = f ? 6 : 7, rx = f ? 3.6 : 5, ry = f ? 5 : 3.7;
      P.fill((x, y) => {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1) return null;
        const lit = -dx * 0.6 - dy * 0.8;
        return lit > 0.5 ? 'l' : lit > -0.3 ? 'm' : 'd';
      });
      P.set(cx - 2, cy - 2, 'w'); P.set(cx - 1, cy - 2, 'w'); P.set(cx - 2, cy - 1, 'w');
      P.set(cx + 1, cy + 1, 'd'); P.set(cx + 2, cy, 'd');
      P.set(cx, cy + Math.round(ry) + 1, 'm'); if (f) P.set(cx, cy + Math.round(ry) + 2, 'm');
      P.outline();
    } },
    // púa de 3 pontas (vista de cima): ponta clara, corpo roxo
    caltrop: { w: 13, h: 13, proto: { name: 'Púa tóxica', pal: 'poison', uses: 'Púas Tóxicas' }, gen(P) {
      const hub = [6, 8];
      const prong = (x1, y1) => {
        P.line(hub[0], hub[1], x1, y1, 'm');
        P.line(hub[0] + 1, hub[1], x1 + 1, y1, 'd');
        P.line(hub[0], hub[1] - 1, x1, y1 + (y1 < hub[1] ? 1 : -1), 'l');
        P.set(x1, y1, 'w');
      };
      prong(6, 1); prong(1, 11); prong(11, 11);
      P.fill((x, y) => Math.hypot(x - 6, y - 8) < 1.8 ? 'l' : null);
      P.set(5, 7, 'w');
      P.outline();
    } },
    // agulha com gota pendurada (aponta para +x)
    venomneedle: { w: 15, h: 8, dir: true, proto: { name: 'Agulha com gota', pal: 'poison', uses: 'Picotazo Veneno' }, gen(P) {
      for (let x = 1; x <= 10; x++) P.set(x, 3, 'm');
      for (let x = 3; x <= 9; x++) P.set(x, 2, 'l');
      for (let x = 2; x <= 6; x++) P.set(x, 4, 'd');
      P.set(11, 3, 'w'); P.set(12, 3, 'w'); P.set(13, 3, 'l');
      P.set(1, 1, 'd'); P.set(1, 5, 'd'); P.set(2, 1, 'd'); P.set(2, 5, 'd');
      P.set(9, 4, 'l'); P.set(9, 5, 'm'); P.set(9, 6, 'm'); P.set(8, 5, 'd');
      P.outline();
    } },
    droplet: { w: 5, h: 7, gen(P) {
      ['..m..', '.mlm.', '.mlm.', 'mmwlm', 'mmmmm', '.mmm.', '..d..']
        .forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') P.set(x, y, c); }));
      P.outline();
    } },
    skull: { w: 7, h: 7, gen(P) {
      ['.lwwwl.', 'lwwwwwl', 'woowoow', 'wwwlwww', '.lwlwl.', '..wlw..']
        .forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') P.set(x, y, c); }));
      P.outline();
    } },
    // X de duas lâminas finas nas pontas e grossas no centro
    poisonx: { w: 17, h: 17, spin: true, proto: { name: 'X venenoso', pal: 'poison', uses: 'Veneno X (X voador)' }, gen(P) {
      const c = 8, s2 = Math.SQRT1_2;
      P.fill((x, y) => {
        const dx = x - c, dy = y - c;
        for (const [al, pp] of [[(dx + dy) * s2, (dx - dy) * s2], [(dx - dy) * s2, (dx + dy) * s2]]) {
          const thr = 1.7 * (1 - Math.abs(al) / 10.5) + 0.35;
          if (Math.abs(pp) < thr && Math.abs(al) < 10.5) { const k = Math.abs(pp) / thr; return k < 0.3 ? 'w' : k < 0.7 ? 'l' : 'm'; }
        }
        return null;
      });
      P.outline();
    } }
  });

  // =====================================================================
  //  PROJÉTEIS
  // =====================================================================
  function backDir(p) {
    const sp = Math.hypot(p.vx || 0, p.vy || 0) || 1;
    return [-(p.vx || 0) / sp, -(p.vy || 0) / sp];
  }

  // Residuos: gota que achata/estica, rastro de 3 gotinhas caindo. Bomba Lodo: maior, escura, brilho e bolhas girando.
  function drawSludgeShot(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, [bx, by] = backDir(p), now = p.t;
    const bomb = !!(p.src && p.src.sludgeBomb);
    const sc = p.drawScale != null ? p.drawScale : Math.max(0.7, Math.min(2.6, (p.r || 8) / 8 * 1.4));
    const fade = c01((p.life - p.t) * 4);
    ctx.save(); ctx.globalAlpha = alpha * fade;
    if (bomb && !lowFx()) glow(ctx, x, y, 22 * sc, 0.32, '216,130,255', '140,50,200');
    if (!lowFx() && sc > 0.8) for (let k = 3; k >= 1; k--) {
      dropAt(ctx, x + bx * k * 8 * sc, y + by * k * 8 * sc + k * k * 1.4, bomb ? 'venom' : 'poison', 0.5 * sc * (1 - k * 0.14), 0.85 - k * 0.2);
    }
    VF.draw(ctx, 'sludge', bomb ? 'venom' : 'poison', x, y, { scale: sc, frame: (now * 9) | 0 });
    if (bomb) for (let i = 0; i < 2; i++) {
      const a = now * 7 + i * Math.PI;
      drawBubble(ctx, x + Math.cos(a) * 11 * sc, y + Math.sin(a) * 8 * sc, 2.5 * sc, 1, PO[4], '#ffffff');
    }
    ctx.restore();
  }

  // Picotazo Veneno: agulha com gota e rastro fino. Puya Nociva: maior, ponta que brilha, segundo rastro de gotas.
  function drawStingShot(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, [bx, by] = backDir(p), a = Math.atan2(p.vy || 0, p.vx || 1);
    const evo = !!(p.src && p.src.venomPierce), sc = evo ? 1.6 : 1.25;
    ctx.save(); ctx.globalAlpha = alpha * c01((p.life - p.t) * 4);
    for (let k = 1; k <= 4; k++) blk(ctx, x + bx * (10 * sc + k * 5), y + by * (10 * sc + k * 5), k < 3 ? PO[3] : PO[2], 0.75 - k * 0.15);
    if (evo && !lowFx()) {
      glow(ctx, x - bx * -6, y - by * -6, 12, 0.3 + 0.1 * Math.sin(p.t * 18));
      for (let k = 1; k <= 2; k++) dropAt(ctx, x + bx * k * 11, y + by * k * 11 + k * 2.5, 'poison', 0.5, 0.9 - k * 0.3);
    }
    VF.draw(ctx, 'venomneedle', 'poison', x, y, { angle: a, scale: sc });
    ctx.restore();
  }

  // Carga Tóxica: orbe com núcleo pulsando (mais rápido contra envenenado) e anel de gotinhas.
  function drawVenoshock(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, [bx, by] = backDir(p), now = p.t;
    const evo = !!(p.src && p.src.venomBurst);
    const tg = p.tgt || p.target, hot = !!(p.hot || (tg && (tg.poison > 0 || (tg.net && (tg.net.st & 2)))));
    const pulse = 0.5 + 0.5 * Math.sin(now * (hot ? 15 : 6));
    const rm = (p.r || 8) * (1.1 + 0.14 * pulse) * (evo ? 1.2 : 1);
    ctx.save(); ctx.globalAlpha = alpha * c01((p.life - p.t) * 4);
    if (!lowFx()) glow(ctx, x, y, rm * 2.6, 0.28 + 0.3 * pulse * (hot ? 1.3 : 1));
    for (let k = 3; k >= 1; k--) drawDisc(ctx, x + bx * k * rm * 0.8, y + by * k * rm * 0.8, rm * (1 - k * 0.2), 0.6 - k * 0.14, [VE[0], VE[2], VE[3]]);
    drawDisc(ctx, x, y, rm, 1, [PO[0], PO[2], PO[3]]);
    drawDisc(ctx, x, y, rm * (0.42 + 0.14 * pulse), 1, [PO[3], PO[4], '#ffffff']);
    const n = evo ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const a = now * (hot ? 7 : 4.5) + i * TAU / n, r2 = rm * 1.75;
      dropAt(ctx, x + Math.cos(a) * r2, y + Math.sin(a) * r2 * 0.8, 'poison', 0.5, 0.95);
    }
    if (evo) ringBlocks(ctx, x, y, rm * 1.3, rm * 1.3, PO[4], 0.7, now * 3, TAU, 3);
    ctx.restore();
  }

  // Bomba Ácida: gota verde com fumacinha amarela subindo atrás.
  function drawAcidShot(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, [bx, by] = backDir(p), now = p.t;
    const evo = !!(p.src && p.src.acidBurst);
    const sc = (p.drawScale != null ? p.drawScale : 1.3) * (evo ? 1.25 : 1);
    ctx.save(); ctx.globalAlpha = alpha * c01((p.life - p.t) * 4);
    if (!lowFx()) {
      for (let k = 3; k >= 1; k--) {
        const w = Math.sin(now * 9 + k * 1.9) * 2;
        drawDisc(ctx, x + bx * k * 8 * sc + w, y + by * k * 8 * sc - k * 3, (3.4 - k * 0.5) * sc, 0.55 - k * 0.12, [AC[1], AC[2], AC[3]]);
      }
      if (evo) glow(ctx, x, y, 20 * sc, 0.3, '200,240,80', '120,170,20');
    }
    VF.draw(ctx, 'sludge', 'acid', x, y, { scale: sc, frame: (now * 9) | 0 });
    if (evo) for (let i = 0; i < 2; i++) {
      const a = now * 6 + i * Math.PI;
      drawBubble(ctx, x + Math.cos(a) * 10 * sc, y + Math.sin(a) * 7 * sc, 2.4, 1, AC[4], '#ffffff');
    }
    ctx.restore();
  }

  // Púa que salta (evolução das Púas Tóxicas)
  function drawSpikeJump(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, [bx, by] = backDir(p);
    ctx.save(); ctx.globalAlpha = alpha * c01((p.life - p.t) * 4);
    for (let k = 1; k <= 3; k++) dropAt(ctx, x + bx * k * 8, y + by * k * 8 + k, 'poison', 0.45, 0.8 - k * 0.2);
    VF.draw(ctx, 'caltrop', 'poison', x, y, { angle: p.t * 14, scale: 1.4 });
    ctx.restore();
  }

  // O X voador (Veneno X evoluído)
  function drawCrossFly(ctx, p, L, alpha) {
    const x = p.x, y = p.y - L, [bx, by] = backDir(p), now = p.t;
    ctx.save(); ctx.globalAlpha = alpha * c01((p.life - p.t) * 4);
    if (!lowFx()) glow(ctx, x, y, 30, 0.3);
    for (let k = 3; k >= 1; k--) VF.draw(ctx, 'poisonx', 'venom', x + bx * k * 11, y + by * k * 11, { scale: (p.drawScale || 1.6) * 1.4 - k * 0.2, alpha: 0.55 - k * 0.14, angle: now * 3 - k * 0.3 });
    VF.draw(ctx, 'poisonx', 'poison', x, y, { scale: (p.drawScale || 1.6) * 1.5, angle: now * 3 });
    if (!lowFx()) dropAt(ctx, x + bx * 20 + Math.sin(now * 30) * 4, y + by * 20 + 3, 'poison', 0.5, 0.8);
    ctx.restore();
  }

  // =====================================================================
  //  ESTADOS NO INIMIGO («Gravemente envenenado» e «Corroído»)
  // =====================================================================
  /** Bolhas verde-escuras subindo (mais rápidas e mais cheias com os pontos) e caveirinha no máximo. */
  function drawStatusBadPoison(ctx, x, y, time, opt) {
    const o = opt || {}, st = Math.max(1, Math.min(8, o.stacks || 1)), bh = o.bodyH || 28, r = o.r || 14;
    const n = 3 + (st >> 1), sp = 0.8 + st * 0.13;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const ph = (time * sp + i * 0.37 + H(i, 7, 1)) % 1;
      const bx = x + Math.sin(i * 2.3 + ph * 3.2) * (r * 0.8 + 2), by = y + bh * 0.35 - ph * bh * 0.95;
      ctx.globalAlpha = Math.min(1, (1 - ph) * 2.2, ph * 8 + 0.3) * 0.95;
      drawBubble(ctx, bx, by, 2 + (i % 3 === 0 ? 2 : 0) + (st > 5 && i % 2 ? 1 : 0), 1, i % 2 ? BAD[2] : PO[3], '#e8ffd0');
    }
    if (st >= 8) {
      ctx.globalAlpha = 1;
      const sy = y - bh * 0.5 - 12 + Math.sin(time * 4) * 2;
      glow(ctx, x, sy, 14, 0.22, '120,200,70', '60,120,40');
      VF.draw(ctx, 'skull', 'venom', x, sy, { scale: 1.05 });
    }
    ctx.restore();
  }
  /** Fumacinha amarela subindo (e furinhos que brilham). */
  function drawStatusCorrode(ctx, x, y, time, opt) {
    const o = opt || {}, bh = o.bodyH || 28, r = o.r || 14;
    // Bomba Ácida corroe a horda inteira: com muitos inimigos corroídos na tela o desenho encolhe (era ~7 chamadas de canvas por inimigo e por quadro).
    const nowMs = performance.now();
    if (nowMs - corFrameT > 4) { corFrameT = nowMs; corFrameN = 0; }
    corFrameN++;
    const crowd = corFrameN > 40, few = crowd ? (corFrameN > 90 ? 1 : 2) : (lowFx() ? 2 : 4);
    const a0 = ctx.globalAlpha;
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < few; i++) {
      const ph = (time * 0.9 + i * (crowd ? 0.5 : 0.27)) % 1;
      const sx = x + Math.sin(i * 2.9 + time * 2) * (r * 0.7), sy = y + bh * 0.2 - ph * bh * 0.9;
      const rc = Math.max(1, Math.round((2.2 + ph * 3.6) / PX)), cv = discCanvas(rc, AC[1], AC[3], AC[4]);
      ctx.globalAlpha = a0 * (1 - ph) * 0.7;
      ctx.drawImage(cv, Math.round(sx - cv.width * PX / 2), Math.round(sy - cv.height * PX / 2), cv.width * PX, cv.height * PX);
    }
    ctx.globalAlpha = a0;
    if (!crowd) for (let i = 0; i < 3; i++) {
      if (((time * 6 + i * 2.1) | 0) % 3) continue;
      blk(ctx, x + (H(i, (time * 6) | 0, 2) - 0.5) * r * 1.6, y + (H(i, (time * 6) | 0, 3) - 0.5) * bh * 0.8, AC[4], 1);
    }
  }
  let corFrameT = 0, corFrameN = 0;
  VF.drawStatusBadPoison = drawStatusBadPoison;
  VF.drawStatusCorrode = drawStatusCorrode;

  // =====================================================================
  //  CAMPOS (desenho chamado pelos ganchos do combate)
  // =====================================================================
  /** Poça de lodo com bolhas que crescem e estouram (campo 'patch'). f: x, y, r, t, life, m. */
  function drawPuddle(ctx, f, sk) {
    const now = performance.now() / 1000, R = f.r || 26;
    const a = Math.min(1, ((f.life || 9) - f.t) * 2, f.t * 6) * sk;
    if (a <= 0.02) return;
    const gas = !!(f.m && f.m.gasCloud), ry = R * 0.6;
    ctx.save();
    ctx.globalAlpha = a * 0.55; ctx.fillStyle = VE[1];
    ctx.beginPath(); ctx.ellipse(f.x, f.y, R, ry, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * (f.m && f.m.dark ? 0.85 : 0.6); ctx.fillStyle = VE[0];
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, R * 0.62, ry * 0.62, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * 0.5;
    ringBlocks(ctx, f.x, f.y, R * 0.96, ry * 0.96, PO[3], 0.9, f.x * 0.1, TAU, 3.2);
    ctx.globalAlpha = a * 0.7;
    ringBlocks(ctx, f.x, f.y, R * 0.8, ry * 0.8, PO[2], 0.7, 1 + f.x * 0.1, TAU, 5);
    ctx.globalAlpha = a;
    const nb = lowFx() ? 2 : 5, per = gas ? 0.8 : 1.1;
    for (let i = 0; i < nb; i++) {
      const sd = H((f.x | 0), (f.y | 0) + i, 9), ph = ((now + sd * per) % per) / per;
      const ang = H(i, (f.x | 0), 3) * TAU, rr = Math.sqrt(H(i, (f.y | 0), 4)) * 0.72;
      const bx = f.x + Math.cos(ang) * R * rr, by = f.y + Math.sin(ang) * ry * rr - ph * 3;
      if (ph < 0.82) drawBubble(ctx, bx, by - 2, 1.5 + ph * 3.2, 1, PO[4], '#ffffff');
      else if (ph < 0.96) {                                                // estourou: 2 pingos
        const k = (ph - 0.82) / 0.14;
        blk(ctx, bx - 4 * k - 2, by - 5 * k - 2, PO[3], 1 - k); blk(ctx, bx + 4 * k, by - 5 * k - 2, PO[3], 1 - k);
      }
    }
    if (gas && !lowFx()) for (let i = 0; i < 2; i++) {                      // fiapo de gás que já sobe da poça
      const ph = (now * 0.8 + i * 0.5 + H(i, (f.x | 0), 5)) % 1;
      drawDisc(ctx, f.x + Math.sin(ph * 6 + i * 3) * R * 0.4, f.y - 4 - ph * 22, 3 + ph * 4, (1 - ph) * 0.45, [VE[1], VE[2], VE[3]]);
    }
    ctx.restore();
  }

  // =====================================================================
  //  FX com lista própria
  // =====================================================================
  let list = [];
  function add(o) { if (list.length >= 70) list.shift(); o.t = 0; o.team = team(); o.seed = o.seed || ((Math.random() * 999) | 0); list.push(o); return o; }

  // gotas em arco saindo de (x,y): n gotas, alcance, altura do arco, escala
  function drawDropsArc(ctx, o, u, n, reach, arc, pal, sc, a0, span) {
    for (let i = 0; i < n; i++) {
      const a = (a0 != null ? a0 + (n > 1 ? (i / (n - 1) - 0.5) * span : 0) : i / n * TAU + o.seed) + (H(i, o.seed, 1) - 0.5) * 0.4;
      const d = reach * (0.55 + 0.45 * H(i, o.seed, 2)) * easeOut(u * 1.2);
      const hop = Math.sin(c01(u * 1.1) * Math.PI) * arc * (0.6 + 0.4 * H(i, o.seed, 3));
      dropAt(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.6 - hop, pal, sc, stepA(1 - u * 0.9));
    }
  }

  function drawSplat(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life;
    ctx.save(); ctx.globalAlpha = al;
    ctx.globalAlpha = al * (1 - u) * 0.5; ctx.fillStyle = PO[1];
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 8, 12 + 8 * easeOut(u * 2), 5 + 3 * easeOut(u * 2), 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = al;
    if (u < 0.35) glow(ctx, o.x, o.y, 18, 0.35 * (1 - u / 0.35));
    drawDropsArc(ctx, o, u, lowFx() ? 3 : Math.min(6, o.n), 30, 12, 'poison', 0.62, o.ang, 1.3);
    ctx.restore();
  }

  function drawBlast(ctx, o) {                                               // explosão de lodo da Bomba Lodo
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, e = easeOut(u * 1.3), R = o.R, cy = o.y;
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.4) glow(ctx, o.x, cy, R * 1.2, 0.55 * (1 - u / 0.4), '230,150,255', '150,60,210');
    ctx.globalAlpha = al * (1 - u) * 0.6; ctx.fillStyle = VE[1];
    ctx.beginPath(); ctx.ellipse(o.x, cy + 6, R * e, R * e * 0.6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = al * (1 - u) * 0.8;
    ringBlocks(ctx, o.x, cy + 6, R * e, R * e * 0.6, PO[3], 1, 0, TAU, 2);
    ringBlocks(ctx, o.x, cy + 6, R * e * 0.78, R * e * 0.47, VE[2], 0.8, 1, TAU, 3);
    ctx.globalAlpha = al;
    const n = lowFx() ? 6 : 10;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + o.seed, d = R * (0.35 + 0.7 * H(i, o.seed, 5)) * e, hop = Math.sin(c01(u * 1.1) * Math.PI) * (18 + 14 * H(i, o.seed, 6));
      drawDisc(ctx, o.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6 - hop, 3 + 2 * H(i, o.seed, 7), stepA(1 - u * 0.9), [VE[0], VE[2], VE[3]]);
    }
    ctx.restore();
  }

  function drawVBurst(ctx, o) {                                              // estouro roxo da Carga Tóxica
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, e = easeOut(u * 1.25), R = o.R, cy = o.y;
    ctx.save(); ctx.globalAlpha = al;
    if (o.mini) {
      glow(ctx, o.x, cy, R * 1.5, (o.hot ? 0.7 : 0.4) * (1 - u), '240,200,255', '170,70,230');
      ringBlocks(ctx, o.x, cy, R * e, R * e * 0.7, o.hot ? PO[4] : PO[3], 1 - u, 0, TAU, 2);
      if (!lowFx()) for (let i = 0; i < (o.hot ? 4 : 2); i++) dropAt(ctx, o.x + (i - 1.5) * 6 * e, cy - 10 * Math.sin(u * Math.PI) * (0.6 + 0.2 * i), 'poison', 0.4, stepA(1 - u));
      ctx.restore(); return;
    }
    if (u < 0.45) glow(ctx, o.x, cy, R * (0.8 + 0.5 * e), 0.8 * (1 - u / 0.45), '240,200,255', '170,70,230');
    ringBlocks(ctx, o.x, cy, R * e, R * e * 0.7, PO[4], 1 - u, 0, TAU, 2);
    ringBlocks(ctx, o.x, cy, R * e * 0.8, R * e * 0.56, PO[2], (1 - u) * 0.85, 0, TAU, 2);
    if (o.evo) ringBlocks(ctx, o.x, cy, R * e * 1.12, R * e * 0.78, PO[3], (1 - u) * 0.7, 1, TAU, 3);
    const n = o.evo ? 10 : 7;                                                 // espinhos radiais finos
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + 0.3;
      for (let d = R * 0.15 * e; d < R * e * 0.9; d += PX * 2) blk(ctx, o.x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, d > R * e * 0.6 ? PO[4] : PO[3], (1 - u) * 0.85);
    }
    drawDropsArc(ctx, o, u, lowFx() ? 3 : 6, R * 0.8, 14, 'poison', 0.55);
    ctx.restore();
  }

  function drawGas(ctx, o) {                                                 // nuvem que sobe e se desfaz
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, R = o.R, n = lowFx() ? 5 : 9;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const a = H(i, o.seed, 1) * TAU, rr = Math.sqrt(H(i, o.seed, 2)) * R * (0.25 + 0.5 * easeOut(u * 1.4));
      const px0 = o.x + Math.cos(a) * rr, py0 = o.y + Math.sin(a) * rr * 0.55 - 6 - u * (22 + 14 * H(i, o.seed, 3));
      const rad = R * (0.2 + 0.14 * H(i, o.seed, 4)) * (0.55 + 0.7 * easeOut(u));
      ctx.globalAlpha = al * stepA((1 - u) * (0.7 + 0.5 * H(i, o.seed, 5))) * 0.6;
      drawDisc(ctx, px0, py0, rad, 1, [VE[0], VE[1], VE[2]]);
    }
    if (!lowFx()) for (let i = 0; i < 4; i++) {
      const ph = (u * 1.2 + H(i, o.seed, 8)) % 1, a = H(i, o.seed, 9) * TAU;
      ctx.globalAlpha = al;
      drawBubble(ctx, o.x + Math.cos(a) * R * 0.5, o.y - 4 - ph * 36, 2 + (i % 2), (1 - ph) * (1 - u), PO[4], '#ffffff');
    }
    ctx.restore();
  }

  function drawStatusFx(ctx, o) {                                            // FX.badPoison / FX.acidHiss(e) presos ao inimigo
    const al = skill(o); if (al <= 0) return;
    const e = o.e;
    if (e) { if (e.dead) { o.life = 0; return; } o.x = e.x; o.y = e.y; }
    const bh = (e && e.bodyH) || 28, fade = Math.min(1, (o.life - o.t) * 4, o.t * 6 + 0.2);
    ctx.save(); ctx.globalAlpha = al * fade;
    const time = performance.now() / 1000 + (e && e.bob || 0), yy = o.y - bh * 0.45 - (e && e.jumpLift || 0);
    const opt = { stacks: o.k === 'bad' ? (e && e.badPoison) || o.stacks || 3 : 1, r: (e && e.r) || 12, bodyH: bh };
    (o.k === 'bad' ? drawStatusBadPoison : drawStatusCorrode)(ctx, o.x, yy, time, opt);
    ctx.restore();
  }

  function drawHiss(ctx, o) {                                                // chiado pontual do salto da gota ácida
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life;
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.3) glow(ctx, o.x, o.y, 16, 0.4 * (1 - u / 0.3), '230,255,140', '140,200,30');
    for (let i = 0; i < 3; i++) {
      const w = Math.sin(u * 9 + i * 2) * 3;
      drawDisc(ctx, o.x + (i - 1) * 6 + w, o.y - 4 - u * (14 + i * 4), 2.6 + u * 3.4, (1 - u) * 0.75, [AC[1], AC[3], AC[4]]);
    }
    for (let i = 0; i < 4; i++) {                                              // faíscas ácidas em zigue-zague
      const a = -1.57 + (i - 1.5) * 0.7, d = 8 + 16 * easeOut(u);
      blk(ctx, o.x + Math.cos(a) * d + Math.sin(u * 30 + i) * 2, o.y + Math.sin(a) * d - 2, i % 2 ? AC[4] : AC[3], stepA(1 - u));
    }
    ctx.restore();
  }

  function drawRain(ctx, o) {                                                // chuva ácida do último salto
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life, R = o.R, n = lowFx() ? 8 : 16;
    ctx.save(); ctx.globalAlpha = al;
    const gro = easeOut(u * 3);
    ctx.globalAlpha = al * (1 - u * 0.7) * 0.28; ctx.fillStyle = AC[2];
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 4, R * gro, R * gro * 0.6, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = al * (1 - u);
    ringBlocks(ctx, o.x, o.y + 4, R * gro, R * gro * 0.6, AC[3], 0.9, 0, TAU, 3);
    for (let i = 0; i < n; i++) {
      const t0 = H(i, o.seed, 1) * 0.5, k = (u - t0) / 0.28;
      const a = H(i, o.seed, 2) * TAU, rr = Math.sqrt(H(i, o.seed, 3)) * R * 0.85;
      const gx = o.x + Math.cos(a) * rr, gy = o.y + 4 + Math.sin(a) * rr * 0.6;
      ctx.globalAlpha = al;
      if (k > 0 && k < 1) {                                                    // gota caindo
        const fy = gy - 70 * (1 - k * k);
        blk(ctx, gx, fy, AC[4], 1); blk(ctx, gx, fy - PX, AC[3], 1); blk(ctx, gx, fy - PX * 2, AC[2], 0.8);
      } else if (k >= 1 && k < 1.6) {                                          // respingo + fumaça
        const s = (k - 1) / 0.6;
        blk(ctx, gx - 3 - 4 * s, gy - 4 * s, AC[3], 1 - s); blk(ctx, gx + 3 + 4 * s, gy - 4 * s, AC[3], 1 - s);
        drawDisc(ctx, gx, gy - 4 - s * 8, 2 + s * 2.5, (1 - s) * 0.6, [AC[1], AC[3], AC[4]]);
      }
    }
    ctx.restore();
  }

  // Corte em X: cada lâmina é uma chamada. A segunda (≤0,3 s, perto) atravessa a primeira no mesmo ponto.
  function bladeDirs(ang) { return [ang + Math.PI / 2 - 0.78, ang + Math.PI / 2 + 0.78]; }
  function drawBlade(ctx, cx, cy, dir, len, u, crit, rev) {
    // u: 0..1 vida da lâmina. A ponta corre nos primeiros 40 %; depois a lâmina some pela cauda.
    const head = c01(u / 0.4), tail = c01((u - 0.45) / 0.55);
    const ca = Math.cos(dir) * (rev ? -1 : 1), sa = Math.sin(dir) * (rev ? -1 : 1), nx = -sa, ny = ca;
    const wmax = (crit ? 4.2 : 3.2) * PX;
    const s0 = tail, s1 = head;
    if (s1 <= s0) return;
    for (let s = s0; s <= s1; s += PX * 0.7 / len) {
      const w = wmax * Math.pow(Math.sin(Math.PI * c01(s)), 0.7) * (0.5 + 0.5 * (1 - tail));
      const px0 = cx + ca * len * (s - 0.5), py0 = cy + sa * len * (s - 0.5);
      for (let j = -w; j <= w; j += PX) {
        const q = Math.abs(j) / (w || 1);
        const col = q < 0.28 ? '#ffffff' : q < 0.62 ? (crit ? '#f7e2ff' : PO[4]) : q < 0.9 ? PO[3] : PO[1];
        blk(ctx, px0 + nx * j, py0 + ny * j, col, 1);
      }
    }
  }
  function drawPX(ctx, o) {
    const al = skill(o); if (al <= 0) return;
    const len = o.R * (o.crit ? 1.5 : 1.2), cx = o.cx, cy = o.cy;
    ctx.save(); ctx.globalAlpha = al;
    const dirs = bladeDirs(o.ang);
    o.blades.forEach((b, i) => {
      const u = (o.t - b.t0) / 0.3;
      if (u < 0 || u > 1) return;
      drawBlade(ctx, cx, cy, dirs[i % 2], len, u, o.crit, i % 2 === 1);
    });
    if (o.blades.length > 1) {                                                // cruzamento: clarão + gotas
      const u = c01((o.t - o.blades[1].t0) / 0.3);
      if (u < 0.4 && !lowFx()) glow(ctx, cx, cy, 20 + (o.crit ? 10 : 0), 0.55 * (1 - u / 0.4), '255,235,255', '190,100,240');
      ringBlocks(ctx, cx, cy, 6 + 20 * easeOut(u * 1.4), (6 + 20 * easeOut(u * 1.4)) * 0.7, PO[4], (1 - u) * 0.8, 0, TAU, 2);
      for (let i = 0; i < (lowFx() ? 3 : 6); i++) {
        const a = o.ang + (i / 6 - 0.5) * 2.4 + (H(i, o.seed, 1) - 0.5) * 0.4, d = (10 + 26 * H(i, o.seed, 2)) * easeOut(u * 1.3), hop = Math.sin(u * Math.PI) * 9;
        dropAt(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d - hop, 'poison', 0.5, stepA(1 - u));
      }
    }
    ctx.restore();
  }

  function drawStep(ctx, o) {                                                // pisada na púa
    const al = skill(o); if (al <= 0) return;
    const u = o.t / o.life;
    ctx.save(); ctx.globalAlpha = al;
    if (u < 0.45) glow(ctx, o.x, o.y - 6, 14, 0.5 * (1 - u / 0.45), '255,230,255', '190,100,240');
    sparkle4(ctx, o.x, o.y - 8, 5 + 3 * (1 - u), PO[4], stepA(1 - u));
    for (let i = 0; i < 3; i++) dropAt(ctx, o.x + (i - 1) * 7 * easeOut(u), o.y - 4 - 14 * Math.sin(u * Math.PI) * (0.7 + 0.2 * i), 'poison', 0.45, stepA(1 - u));
    ctx.restore();
  }
  function sparkle4(ctx, x, y, L, col, a) {
    for (let d = 0; d <= L; d += PX) { blk(ctx, x + d, y, col, a); blk(ctx, x - d, y, col, a); blk(ctx, x, y + d, col, a); blk(ctx, x, y - d, col, a); }
  }
  function drawPudFx(ctx, o) {                                               // poça avulsa (preview e usos fora do 'patch')
    const f = o.f; f.t = o.t; f.life = o.life;
    drawPuddle(ctx, f, skill(o));
  }

  // =====================================================================
  //  API dos FX
  // =====================================================================
  function splat(x, y, ang, col, vis, n) { return add({ k: 'splat', x, y, ang: ang || 0, n: n || 5, life: 0.5 }); }
  function sludgeBlast(x, y, R) { return add({ k: 'blast', x, y, R: R || 44, life: 0.62 }); }
  function venomBurst(x, y, R, col, vis, wasPoisoned) {
    R = R || 50;
    if (R <= 24) return add({ k: 'vburst', x, y, R, mini: true, hot: !!wasPoisoned, life: 0.26 });   // todo acerto da Carga Tóxica
    return add({ k: 'vburst', x, y, R, evo: R >= 46, life: 0.5 });
  }
  function gasCloud(x, y, R) { return add({ k: 'gas', x, y, R: R || 40, life: 1.1 }); }
  function acidRain(x, y, R) { return add({ k: 'arain', x, y, R: R || 56, life: 0.85 }); }
  function spikeStep(x, y) { return add({ k: 'step', x, y, life: 0.32 }); }
  function sludgePuddle(x, y, r, dur) { return add({ k: 'pud', f: { x, y, r: r || 28, t: 0, life: dur || 2, m: {} }, life: dur || 2 }); }
  function badPoison(e, dur, stacks) {
    for (const o of list) if (o.k === 'bad' && o.e === e) { o.t = 0; o.life = dur || 0.8; o.stacks = stacks; return o; }
    return add({ k: 'bad', e, x: e.x, y: e.y, life: dur || 0.8, stacks });
  }
  function acidHiss(a, b, dur) {
    if (typeof a === 'object' && a) {                                         // sobre o inimigo corroído
      const e = a;
      for (const o of list) if (o.k === 'cor' && o.e === e) { o.t = 0; o.life = b || 0.8; return o; }
      return add({ k: 'cor', e, x: e.x, y: e.y, life: b || 0.8 });
    }
    return add({ k: 'hiss', x: a, y: b, life: 0.5 });
  }
  function poisonX(x, y, ang, R, col, vis, step, rapid) {
    ang = ang || 0;
    const crit = !!(vis && vis.crit);
    if (step !== 0) for (const o of list) if (o.k === 'px' && o.t < 0.3 && o.blades.length < 2 && Math.abs(o.x - x) < 36 && Math.abs(o.y - y) < 36) {
      o.blades.push({ t0: o.t }); if (crit) o.crit = true;
      o.life = o.t + 0.32;
      return o;
    }
    const r = R || 46;
    return add({ k: 'px', x, y, ang, R: r, crit, cx: x + Math.cos(ang) * r * 0.62, cy: y + Math.sin(ang) * r * 0.62, blades: [{ t0: 0 }], life: 0.34 });
  }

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
        if (o.k === 'bad' || o.k === 'cor') { drawStatusFx(ctx, o); continue; }
        if (!sees(o.x != null ? o.x : o.f.x, o.y != null ? o.y : o.f.y, (o.R || 40) + 60)) continue;
        if (o.k === 'splat') drawSplat(ctx, o);
        else if (o.k === 'blast') drawBlast(ctx, o);
        else if (o.k === 'vburst') drawVBurst(ctx, o);
        else if (o.k === 'gas') drawGas(ctx, o);
        else if (o.k === 'hiss') drawHiss(ctx, o);
        else if (o.k === 'arain') drawRain(ctx, o);
        else if (o.k === 'px') drawPX(ctx, o);
        else if (o.k === 'step') drawStep(ctx, o);
        else if (o.k === 'pud') drawPudFx(ctx, o);
      } catch (e) { /* um VFX não derruba o quadro */ }
    }
  }
  function clear() { list = []; }

  // ---- crista de lodo na onda (Onda Tóxica): gotas pulando na frente e manchas por onde passou ----
  const basePulse = VF.drawPulse;
  function crest(ctx, x, y, t, maxR, opt) {
    let grow, fade;
    if (opt.directGrow) { grow = c01(t); fade = opt.fade != null ? opt.fade : 1; }
    else {
      t = ((t % 1) + 1) % 1;
      if (t < 0.68) { grow = 1 - Math.pow(1 - t / 0.68, 2.35); fade = 1; } else { grow = 1; fade = t < 0.84 ? 1 : 1 - (t - 0.84) / 0.16; }
    }
    const R = grow * maxR;
    if (fade <= 0.02 || R < PX * 3) return;
    const now = opt.animT != null ? opt.animT : t, seed = (x | 0) + (y | 0);
    const A0 = ctx.globalAlpha;
    ctx.save();
    ctx.globalAlpha = A0 * fade * 0.16; ctx.fillStyle = VE[2];
    ctx.beginPath(); ctx.arc(x, y, R * 0.97, 0, TAU); ctx.fill();
    ctx.globalAlpha = A0 * fade * 0.18; ctx.fillStyle = VE[1];
    for (let i = 0; i < 7; i++) {                                              // manchas por onde a frente passou
      const a = H(i, seed, 3) * TAU, rr = R * (0.2 + 0.65 * H(i, seed, 4));
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 5 + 7 * H(i, seed, 5), 3 + 4 * H(i, seed, 5), a, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = (ctx.globalAlpha || 1) * fade;
    const n = Math.min(26, Math.max(8, (R / 7) | 0));
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + now * 0.4, hop = Math.max(0, Math.sin(now * 22 + i * 1.9));
      dropAt(ctx, x + Math.cos(a) * (R + hop * 5), y + Math.sin(a) * (R + hop * 5) - hop * 6, i % 3 ? 'poison' : 'venom', 0.72 + 0.35 * hop, 1);
    }
    for (let i = 0; i < (n >> 1); i++) {
      const a = (i + 0.5) / (n >> 1) * TAU - now * 0.3, rr = R - 7 - H(i, seed, 8) * 9;
      if (rr > 4) dropAt(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr + (now * 30 + i * 7) % 5, 'poison', 0.45, 0.7);
    }
    ctx.restore();
  }
  VF.drawPulse = function (ctx, pal, x, y, t, maxR, opt) {
    basePulse.apply(this, arguments);
    if (pal !== 'poison' && pal !== 'venom') return;
    try { crest(ctx, x, y, t, maxR, opt || {}); } catch (e) { /* idem */ }
  };

  // ---- ligações ----
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, {
    'sludge': drawSludgeShot, 'poison-sting': drawStingShot, 'venoshock': drawVenoshock,
    'acid-spray': drawAcidShot, 'toxic-spikes': drawSpikeJump, 'cross-poison': drawCrossFly
  });

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSp = fx.sp;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.poisonKeep) clear(); };
  // Partículas dos buffs (o combate pede vy:-70, life:0.6): Armadura Ácida = lodo que escorre para baixo;
  // Enrosque = agulhinhas subindo em espiral.
  fx.sp = (shape, pal, x, y, o = {}) => {
    if (shape === 'sludgedrip') return baseSp('sludge', 'acid', x + rnd(-8, 8), y - 34 - rnd(0, 12), { vx: 0, vy: 30, grav: 120, life: 0.9, scale: 0.55, frameRate: 6 });
    if (shape === 'coilneedle') return baseSp('venomneedle', 'poison', x + rnd(-10, 10), y, { vx: rnd(-14, 14), vy: -62, life: 0.75, scale: 0.7, angle: -1.57 });
    return baseSp(shape, pal, x, y, o);
  };
  fx.poisonSwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, { splat, sludgeBlast, venomBurst, gasCloud, acidRain, spikeStep, sludgePuddle, badPoison, acidHiss, poisonX });
  VF.drawPuddle = drawPuddle;

  /** Contrato do combate (drawGroundFields): poça de lodo em todo patch de veneno. dark = Tóxico (centro mais escuro). */
  VF.drawSludgePuddle = function (ctx, x, y, r, now, alpha, t, pal, dark) {
    drawPuddle(ctx, { x, y, r, t: t || 0, life: 99, m: { dark: !!dark } }, alpha == null ? 1 : alpha);
  };

  // ---- ligação dos golpes ao visual (G.VFX.MOVE, exportado por vfx.js) ----
  // `proj` fica em formas que o vfx.js já trata como "projétil pequeno" (blob, needle): não ganham Área; o desenho real é o PROJ_DRAW.
  Object.assign(VF.MOVE, {
    'sludge':        { proj: 'blob' },                                         // PROJ_DRAW['sludge']
    'poison-sting':  { proj: 'needle' },                                       // PROJ_DRAW['poison-sting']
    'toxic':         { proj: 'nodraw', pal: 'poison' },                        // a poça: drawPuddle (gancho do 'patch')
    'toxic-spikes':  { proj: 'nodraw', pal: 'poison' },                        // as púas: shape caltrop (combat-poison.js X.drawCaltrop)
    'acid-spray':    { proj: 'blob', pal: 'acid' },                            // PROJ_DRAW['acid-spray']
    'venoshock':     { proj: 'blob', pal: 'poison' },                          // PROJ_DRAW['venoshock']
    'sludge-wave':   { pal: 'poison' },                                        // onda: drawPulse com crista de lodo
    'cross-poison':  { melee: 'poisonx', pal: 'poison' },                      // FX.slash → FX.poisonX
    'acid-armor':    { buff: 'sludgedrip', pal: 'acid' },
    'coil':          { buff: 'coilneedle', pal: 'poison' }
  });
})();
