/* ============ lati-fx2.js — criaturas, rastros e brilhos da entrada de Latios e Latias ============
 * Complementa lati-fx.js (cenário). Silhuetas tingidas do sprite (reflexo na água, refração das
 * lanternas, imagem rosada), fita contínua do voo, véu de luz de Latias, faixa azul no céu,
 * ondas na água, correnteza de vento pelos sulcos, pétalas e sombra que cruza a praça.
 * Tudo é função de parâmetros que o chamador tira de intro.t (debugSeek funciona).
 */
(() => {
  const L = G.LatiFX;
  const { PX, TAU, Batch, glow, clamp, lerp, hash } = L;
  const tmp = L.mk(400, 400);
  const tctx = tmp.getContext('2d');
  const TCX = 200, TCY = 290;

  /**
   * Silhueta do sprite atual da entidade: sólida, tingida com degradê ou só o contorno do corpo.
   * o = { color, alpha, flipY, rot, grad: [[pos, cor]...] , gx, gy (deslocamento do degradê), add (aditivo), shift (px) }
   * (x,y) = pés do sprite no mundo; flipY espelha para baixo (reflexo).
   */
  function silhouette(ctx, e, x, y, o) {
    if (!e || !e.anim || o.alpha <= 0.01) return;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, 400, 400);
    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;
    tctx.imageSmoothingEnabled = false;
    e.anim.draw(tctx, TCX, TCY, { alpha: 1 });
    tctx.globalCompositeOperation = o.grad ? 'source-atop' : 'source-in';
    if (o.grad) {
      const g = tctx.createLinearGradient(TCX - 70 + (o.gx || 0), TCY - 130, TCX + 70 + (o.gx || 0), TCY);
      for (const s of o.grad) g.addColorStop(clamp(s[0], 0, 1), s[1]);
      tctx.fillStyle = g;
    } else tctx.fillStyle = o.color || '#ffb4dc';
    tctx.fillRect(0, 0, 400, 400);
    tctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.alpha, 0, 1);
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    ctx.translate(Math.round(x), Math.round(y));
    if (o.rot) ctx.rotate(o.rot);
    if (o.flipY) ctx.scale(1, -1);
    if (o.sc && o.sc !== 1) ctx.scale(o.sc, o.sc);
    ctx.drawImage(tmp, -TCX, -TCY);
    ctx.restore();
  }

  /**
   * Fita contínua: pts[0] = cabeça, último = cauda. Células com bordas dithered e núcleo claro.
   * o = { w (células de meia largura na cabeça), cols: [núcleo, meio, borda], a, spark }
   */
  function drawRibbon(ctx, pts, o) {
    if (pts.length < 2 || o.a <= 0.01) return;
    const bat = new Batch(), N = pts.length - 1;
    const cols = o.cols || ['#f4ffff', '#7fd0ff', '#2f7cff'];
    let acc = 0;
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
      if (len < 0.01) continue;
      const nx = -dy / len, ny = dx / len;
      const steps = Math.max(1, Math.round(len / PX));
      for (let s = 0; s < steps; s++) {
        const f = s / steps, u = (i + f) / N;
        const x = lerp(p.x, q.x, f), y = lerp(p.y, q.y, f);
        const w = o.w * Math.pow(1 - u, 0.9) * (0.4 + 0.6 * Math.sin(Math.PI / 2 * Math.min(1, u * 6)));
        const fade = Math.pow(1 - u, 1.25) * o.a;
        const ww = Math.max(0.5, w);
        acc++;
        for (let k = -Math.ceil(ww); k <= Math.ceil(ww); k++) {
          const d = Math.abs(k) / ww;
          if (d > 1) continue;
          const dith = ((acc + k * 3) & 3) / 4;
          if (d > 0.55 && dith > 1 - (1 - d) * 2.2) continue;
          const col = d < 0.28 ? cols[0] : d < 0.62 ? cols[1] : cols[2];
          const al = fade * (d < 0.28 ? 0.95 : d < 0.62 ? 0.75 : 0.5);
          bat.add(col, al, x + nx * k * PX - PX / 2, y + ny * k * PX - PX / 2, 1);
        }
        if (o.spark && (acc % 9) === 0 && hash(acc, i, 3) < 0.6) {
          const off = (hash(acc, i, 4) - 0.5) * ww * 3.4 * PX;
          bat.add('#ffffff', fade * 0.9, x + nx * off - PX / 2, y + ny * off - PX / 2 - ((acc * 7) % 4) * 0.5 * PX, 1);
        }
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }

  /** Véu de luz de Latias: mesma ideia da fita, mas translúcido, largo e com brilhos que caem. */
  function drawVeil(ctx, pts, a, t) {
    if (pts.length < 2 || a <= 0.01) return;
    const bat = new Batch(), N = pts.length - 1;
    for (let i = 0; i < N; i += 1) {
      const p = pts[i], u = i / N;
      const k = Math.pow(1 - u, 1.3) * a;
      const w = 6 + 12 * Math.sin(Math.min(1, u * 3) * Math.PI * 0.5) * (1 - u * 0.5);
      const q = pts[i + 1], dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      for (let j = -w; j <= w; j++) {
        const d = Math.abs(j) / w;
        const drift = Math.sin(t * 2 + i * 0.6 + j * 0.4) * 1.5;
        if (hash(i, j, 77) > 0.72 + (1 - d) * 0.28) continue;
        const col = d < 0.35 ? '#fff0f8' : d < 0.7 ? '#ffc4e4' : '#f08cc8';
        bat.add(col, k * (0.85 - d * 0.35), p.x + nx * (j + drift) * PX - PX / 2, p.y + ny * (j + drift) * PX - PX / 2, 1);
      }
      if (i % 3 === 0) {
        const fall = ((t * 14 + i * 5) % 18);
        bat.add('#ffffff', k * 0.9, p.x + nx * (hash(i, 1, 9) - 0.5) * w * 2 * PX, p.y + fall * 0.5 * PX, 1);
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }

  /** Faixa azul que cruza o céu entre os telhados: cabeça em head (0..1) e cauda atrás. */
  function drawSkyStreak(ctx, x0, y0, x1, y1, head, len, a, t) {
    if (a <= 0.01) return;
    const hx = lerp(x0, x1, head), hy = lerp(y0, y1, head);
    const tail = clamp(head - len, 0, 1);
    const tx = lerp(x0, x1, tail), ty = lerp(y0, y1, tail);
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const f = i / 28;
      pts.push({ x: lerp(hx, tx, f), y: lerp(hy, ty, f) + Math.sin(f * 7 + t * 40) * 0.5 });
    }
    drawRibbon(ctx, pts, { w: 8, a, spark: true, cols: ['#ffffff', '#8fd8ff', '#3a86ff'] });
    glow(ctx, hx, hy, 70, 26, 0.5 * a, 'rgba(190,235,255,0.9)', 'rgba(80,150,255,0.22)');
  }

  /** Anel de onda na água (células). */
  function ripple(ctx, x, y, age, vel, max, a, col) {
    if (age < 0) return;
    const r = age * vel, k = 1 - r / max;
    if (k <= 0) return;
    const bat = new Batch();
    L.ringCells(bat, x, y, r, col || '#d6f0f4', a * k * Math.min(1, age * 6), 1);
    if (r > 6) L.ringCells(bat, x, y, r * 0.78, col || '#d6f0f4', a * k * 0.5 * Math.min(1, age * 5), 1);
    bat.flush(ctx);
  }

  /** Correnteza de vento pelos quatro sulcos: u 0..1 (frente da rajada), a opacidade. */
  function drawGrooveWind(ctx, ax, ay, ts, u, a, col) {
    if (a <= 0.01 || u <= 0) return;
    const bat = new Batch();
    for (let k = 0; k < 4; k++) {
      const ang = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(ang), s = Math.sin(ang);
      for (let j = 0; j < 16; j++) {
        const f = u - j * 0.028;
        if (f < 0 || f > 1) continue;
        const r = (L.CHAN_S0 + f * (L.R_CAN0 - L.CHAN_S0)) * ts;
        const al = a * (1 - j / 16) * Math.sin(Math.min(1, f * 6) * Math.PI * 0.5) * (f > 0.9 ? (1 - f) * 10 : 1);
        for (let q = -2; q <= 2; q++) {
          bat.add(j < 3 ? '#ffffff' : col || '#b8e4ff', al * (q === 0 ? 1 : Math.abs(q) === 1 ? 0.7 : 0.4), ax + c * r - s * q * PX * 1.7 - PX / 2, ay + s * r + c * q * PX * 1.7 - PX / 2, 2);
        }
      }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }

  /** Pétalas e folhas secas levadas pelo vento. wind = direção em rad, k = intensidade 0..1 */
  function drawPetals(ctx, ax, ay, ts, t, k, wind, camL, camT, camW, camH) {
    if (k <= 0.01) return;
    const P = L.makePlan(), bat = new Batch();
    const vx = Math.cos(wind), vy = Math.sin(wind);
    for (const p of P.petals) {
      const sp = (0.4 + p.z * 1.4) * k;
      const x0 = ax + p.x * ts, y0 = ay + p.y * ts;
      const run = t * sp * ts * 0.9;
      let x = x0 + vx * run + Math.sin(t * 2.2 + p.ph) * 5, y = y0 + vy * run + Math.cos(t * 1.7 + p.ph) * 4;
      const wx = 30 * ts, wy = 22 * ts;
      x = ax + ((x - ax + wx * 1.5) % (wx * 2)) - wx;
      y = ay + ((y - ay + wy * 1.5) % (wy * 2)) - wy;
      bat.add(p.c, 0.85 * Math.min(1, k * 2), x, y, 2, 1);
      if (Math.sin(t * 6 + p.ph * 3) > 0.2) bat.add(p.c, 0.6, x + PX, y - PX, 1);
    }
    bat.flush(ctx);
  }

  /** Mancha escura e suave que cruza a praça sem dono. */
  function drawShadowPass(ctx, x, y, a, ang) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(1, 0.38);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 150);
    g.addColorStop(0, `rgba(20,10,50,${(0.55 * a).toFixed(3)})`);
    g.addColorStop(0.6, `rgba(30,16,70,${(0.28 * a).toFixed(3)})`);
    g.addColorStop(1, 'rgba(30,16,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 150, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /** Pontos de luz que tremulam em volta de uma silhueta (as ilusões de Latias). */
  function drawIllusionDots(ctx, x, y, t, a, rx, ry, n) {
    if (a <= 0.01) return;
    const bat = new Batch(), fr = Math.floor(t * 14);
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU + t * 0.7;
      const j = hash(i, fr, 21);
      const k = 0.85 + 0.35 * hash(i, fr, 22);
      if (j < 0.22) continue;
      bat.add(i & 1 ? '#fff0f8' : '#ffa6d4', a * (0.45 + 0.5 * j), x + Math.cos(ang) * rx * k - PX / 2, y + Math.sin(ang) * ry * k - PX / 2, j > 0.8 ? 2 : 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }

  /** Brilho suave de cor em volta do corpo. */
  function aura(ctx, x, y, r, a, kind) {
    if (a <= 0.01) return;
    if (kind === 'blue') glow(ctx, x, y, r, r * 0.85, a, 'rgba(150,215,255,0.8)', 'rgba(60,130,255,0.22)');
    else if (kind === 'pink') glow(ctx, x, y, r, r * 0.85, a, 'rgba(255,190,225,0.8)', 'rgba(255,110,190,0.22)');
    else glow(ctx, x, y, r, r * 0.85, a, 'rgba(240,225,255,0.85)', 'rgba(190,150,255,0.22)');
  }

  /** Estouro de faíscas (azul e rosa) onde as duas luzes se tocam. age em s. */
  function drawContact(ctx, x, y, age, a) {
    if (age < 0 || age > 2.4) return;
    const bat = new Batch();
    for (let i = 0; i < 26; i++) {
      const ang = hash(i, 1, 51) * TAU, sp = 14 + hash(i, 2, 52) * 40, d = age * sp * (1 - age * 0.18);
      const col = i & 1 ? '#8fd8ff' : '#ffb0dc';
      bat.add(col, a * Math.max(0, 1 - age / 2.2) * 0.9, x + Math.cos(ang) * d - PX / 2, y + Math.sin(ang) * d * 0.7 - age * 8 - PX / 2, hash(i, 3, 53) < 0.25 ? 2 : 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
    glow(ctx, x, y, 78, 52, 0.7 * a * Math.exp(-age * 1.6), 'rgba(235,225,255,0.95)', 'rgba(170,150,255,0.3)');
    // anel de luz
    const rb = new Batch();
    L.ringCells(rb, x, y, age * 70, '#e6dcff', 0.7 * a * Math.max(0, 1 - age / 1.4), 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    rb.flush(ctx);
    ctx.restore();
  }

  Object.assign(L, { silhouette, drawRibbon, drawVeil, drawSkyStreak, ripple, drawGrooveWind, drawPetals, drawShadowPass, drawIllusionDots, aura, drawContact });
})();
