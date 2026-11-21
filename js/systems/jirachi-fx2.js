/* ============ jirachi-fx2.js — Jirachi, fitas, bilhetes e luzes da entrada ============
 * Complementa jirachi-fx.js (cenário). Silhueta tingida do sprite (reflexo azul do tapete, brilho das lanternas),
 * fitas de tecido com bilhetes presos à cabeça, bilhetes de desejo (sprites de papel), desenhos de luz que
 * aparecem neles, fitas de luz, pontinhos que correm pelo friso, olho que se abre, bocejo, brilho nas marcas
 * da testa e véu de cor da cena. Tudo é função de parâmetros que o chamador tira de intro.t (debugSeek funciona).
 */
(() => {
  const L = G.JirachiFX;
  const { PX, TAU, Batch, glow, clamp, lerp, hash, mk, hexRGB } = L;
  const tmp = mk(400, 400);
  const tctx = tmp.getContext('2d');
  const TCX = 200, TCY = 290;

  /**
   * Silhueta do sprite atual: sólida ou com degradê (por cima do corpo, só onde há píxel).
   * o = { color, grad: [[pos, cor]...] (de cima para baixo), alpha, add, sc }
   */
  function silhouette(ctx, e, x, y, o) {
    if (!e || !e.anim || o.alpha <= 0.01) return;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, 400, 400);
    tctx.globalCompositeOperation = 'source-over';
    tctx.globalAlpha = 1;
    tctx.imageSmoothingEnabled = false;
    e.anim.draw(tctx, TCX, TCY, { alpha: 1 });
    tctx.globalCompositeOperation = 'source-atop';
    if (o.grad) {
      const g = tctx.createLinearGradient(0, TCY - 70, 0, TCY + 4);
      for (const s of o.grad) g.addColorStop(clamp(s[0], 0, 1), s[1]);
      tctx.fillStyle = g;
    } else tctx.fillStyle = o.color || '#ffffff';
    tctx.fillRect(0, 0, 400, 400);
    tctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = clamp(o.alpha, 0, 1);
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    const pv = o.pv || 0;
    ctx.translate(Math.round(x), Math.round(y - pv));
    if (o.rot) ctx.rotate(o.rot);
    ctx.drawImage(tmp, -TCX, -TCY + pv);
    ctx.restore();
  }

  /** Fita contínua: pts[0] = ponta presa, último = ponta solta. o = { w, cols: [núcleo, meio, borda], a, add, spark, taper } */
  function drawStrip(ctx, pts, o) {
    if (pts.length < 2 || o.a <= 0.01) return;
    const bat = new Batch(), N = pts.length - 1;
    const cols = o.cols || ['#ffffff', '#bcd8ff', '#5f8fe0'];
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
        const w = o.w * (o.taper == null ? (1 - u * 0.55) : lerp(1, o.taper, u)) * (0.35 + 0.65 * Math.min(1, u * 8 + 0.2));
        const ww = Math.max(0.6, w);
        const fade = o.a * (o.fadeEnd ? Math.pow(1 - u, o.fadeEnd) : 1);
        acc++;
        for (let k = -Math.ceil(ww); k <= Math.ceil(ww); k++) {
          const d = Math.abs(k) / ww;
          if (d > 1) continue;
          const dith = ((acc + k * 3) & 3) / 4;
          if (d > 0.62 && dith > 1 - (1 - d) * 2.4) continue;
          const col = d < 0.3 ? cols[0] : d < 0.7 ? cols[1] : cols[2];
          bat.add(col, fade * (d < 0.3 ? 0.95 : d < 0.7 ? 0.85 : 0.7), x + nx * k * PX - PX / 2, y + ny * k * PX - PX / 2, 1);
        }
        if (o.spark && (acc % 9) === 0 && hash(acc, i, 3) < 0.6) {
          const off = (hash(acc, i, 4) - 0.5) * ww * 3.2 * PX;
          bat.add('#ffffff', fade * 0.9, x + nx * off - PX / 2, y + ny * off - PX / 2 - ((acc * 7) % 4) * 0.5 * PX, 1);
        }
      }
    }
    ctx.save();
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }

  /* ---------------- fitas de tecido da cabeça ---------------- */
  /**
   * Cadeia de pontos de uma fita presa em (ax, ay).
   * ang = direção de saída; unroll 0..1 (enrolada → solta); taut 0..1 (esticada na direção tang); len em px.
   */
  function ribbonPts(ax, ay, ang, len, unroll, taut, tang, now, ph, n) {
    const pts = [{ x: ax, y: ay }];
    const seg = len * unroll / n;
    let a = ang;
    let x = ax, y = ay;
    for (let j = 1; j <= n; j++) {
      const u = j / n;
      const wave = Math.sin(now * 1.7 - j * 0.42 + ph) * 0.46 * u * (1 - taut * 0.97);
      const curl = (1 - unroll) * j * 0.46 + (1 - unroll) * 1.2 * Math.sin(now * 2 + ph) * 0.1;
      const base = lerp(ang, tang, taut * smoothU(u));
      a = base + wave + curl;
      x += Math.cos(a) * seg;
      y += Math.sin(a) * seg + (1 - taut) * 0.22 * u * seg;      // pesinho do tecido
      pts.push({ x, y });
    }
    return pts;
  }
  const smoothU = u => u * u * (3 - 2 * u);

  const tagCache = new Map();
  function tagSprite(col) {
    let c = tagCache.get(col);
    if (c) return c;
    c = mk(5, 7);
    const g = c.getContext('2d');
    const rgb = hexRGB(col);
    g.fillStyle = col; g.fillRect(0, 1, 5, 6);
    g.fillStyle = `rgb(${Math.round(rgb[0] * 0.7)},${Math.round(rgb[1] * 0.7)},${Math.round(rgb[2] * 0.7)})`;
    g.fillRect(0, 6, 5, 1); g.fillRect(4, 1, 1, 6);
    g.fillStyle = '#c04a4a'; g.fillRect(2, 0, 1, 2);
    // rabiscos (nada legível)
    g.fillStyle = 'rgba(70,60,90,0.7)';
    g.fillRect(1, 3, 2, 1); g.fillRect(1, 5, 3, 1);
    tagCache.set(col, c);
    return c;
  }
  function drawTag(ctx, x, y, rot, wsc, col, a) {
    const s = tagSprite(col);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rot);
    ctx.scale(wsc, 1);
    ctx.drawImage(s, -2.5 * PX, 0, 5 * PX, 7 * PX);
    ctx.restore();
  }

  /**
   * Fitas ligadas à cabeça. o = { x, y (centro do corpo), k (px por píxel de arte), unroll, taut, tang, now, a, sway }
   */
  const RIB = [
    { dx: 0.5, dy: -18, ang: -1.75, len: 86, ph: 0.4, col: '#ffffff' },
    { dx: -10, dy: -11, ang: -2.95, len: 78, ph: 2.1, col: '#bcd8ff' },
    { dx: 10.5, dy: -11, ang: -0.2, len: 78, ph: 3.6, col: '#bcd8ff' },
    { dx: 3, dy: -5, ang: 0.75, len: 58, ph: 5.0, col: '#fff0b0' }
  ];
  function drawHeadRibbons(ctx, o) {
    if (o.unroll <= 0.01 || o.a <= 0.01) return;
    RIB.forEach((r, i) => {
      const ax = o.x + r.dx * o.k, ay = o.y + r.dy * o.k;
      const un = clamp((o.unroll - i * 0.08) / (1 - i * 0.08), 0, 1);
      if (un <= 0.01) return;
      const pts = ribbonPts(ax, ay, r.ang, r.len * (1 + 0.35 * o.taut), smoothU(un), o.taut, o.tang + (i - 1.5) * 0.16, o.now, r.ph, 16);
      const cols = i === 3 ? ['#fffbe0', '#f0d890', '#c8a040'] : ['#ffffff', '#bcd8ff', '#6a96e0'];
      drawStrip(ctx, pts, { w: 3.4, cols, a: o.a, taper: 0.6 });
      // detalhe dourado na borda
      drawStrip(ctx, pts.filter((_, j) => j % 2 === 0), { w: 0.7, cols: ['#f2cb62', '#f2cb62', '#a8801f'], a: o.a * 0.8, taper: 0.7 });
      // bilhetes presos no meio e na ponta
      const m = pts[Math.floor(pts.length * 0.55)], e = pts[pts.length - 1];
      const flut = Math.sin(o.now * 3.1 + r.ph * 2) * (1 - o.taut * 0.9);
      if (un > 0.5) {
        drawTag(ctx, m.x, m.y + 1, 0.3 * flut, 0.7 + 0.3 * Math.cos(o.now * 2.2 + r.ph), '#f4ead0', o.a);
        drawTag(ctx, e.x, e.y + 1, -0.4 * flut, 0.8 + 0.2 * Math.cos(o.now * 2.6 + r.ph), i & 1 ? '#fff3c4' : '#cfe6ff', o.a);
      }
    });
  }

  /* ---------------- bilhetes de desejo ---------------- */
  const noteCache = new Map();
  function noteSprite(ci) {
    let c = noteCache.get(ci);
    if (c) return c;
    const col = L.PAPER[ci % L.PAPER.length];
    const rgb = hexRGB(col);
    c = mk(6, 8);
    const g = c.getContext('2d');
    g.fillStyle = `rgb(${Math.round(rgb[0] * 0.62)},${Math.round(rgb[1] * 0.62)},${Math.round(rgb[2] * 0.7)})`;
    g.fillRect(0, 2, 6, 6);
    g.fillStyle = col; g.fillRect(0, 2, 5, 5);
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, 2, 5, 1);
    g.fillStyle = 'rgba(80,70,100,0.55)';
    g.fillRect(1, 4, 3, 1); g.fillRect(1, 6, 2, 1);
    g.fillStyle = '#c04a4a'; g.fillRect(2, 0, 1, 3);
    g.fillStyle = '#e08a8a'; g.fillRect(3, 1, 1, 1);
    noteCache.set(ci, c);
    return c;
  }
  /** Bilhete de papel pendurado/solto. wsc 0..1 vira o papel de lado; light 0..1 acende a borda. */
  function drawNote(ctx, x, y, rot, wsc, ci, a, light, amb) {
    const s = noteSprite(ci);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = a;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(rot);
    ctx.scale(Math.max(0.18, wsc), 1);
    ctx.drawImage(s, -3 * PX, 0, 6 * PX, 8 * PX);
    if (amb != null && amb < 0.99) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = `rgba(8,12,34,${((1 - amb) * 0.6).toFixed(2)})`;
      ctx.fillRect(-3 * PX, 0, 6 * PX, 8 * PX);
    }
    ctx.restore();
    if (light > 0.02) glow(ctx, x, y + 3 * PX, 14, 14, light * 0.7, 'rgba(255,240,190,0.9)', 'rgba(150,190,255,0.25)');
  }

  /* ---------------- desenhos de luz: estrela, flor, casa, silhueta, coração ---------------- */
  const ICONS = [
    ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '##...##'],
    ['..+#+..', '.+###+.', '+##@##+', '.+###+.', '..+#+..', '...+...', '..+++..'],
    ['...#...', '..###..', '.#####.', '#######', '##+#+##', '##+.###', '#######'],
    ['#.....#', '##...##', '#######', '#.#.#.#', '#######', '.#####.', '..#.#..'],
    ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......']
  ];
  const ICOL = [['#fff6c8', '#f2cb62'], ['#ffe0f0', '#ffa6d4'], ['#ffe9b0', '#ffb060'], ['#e6f2ff', '#8cc4ff'], ['#ffe0e6', '#ff8aa8']];
  const iconCells = ICONS.map((rows, k) => {
    const cells = [];
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') cells.push({ x: x - 3, y: y - 3, ch, h: hash(x, y, k + 90) }); }));
    return cells;
  });
  /** Desenho de luz sobre o bilhete. u 0..1 aparece; d 0..1 vira pontos que sobem. */
  function drawIcon(bat, x, y, icon, a, d, ph) {
    const cells = iconCells[icon % ICONS.length], col = ICOL[icon % ICONS.length];
    const S = 2;
    for (const c of cells) {
      const dd = clamp(d * 1.25 - c.h * 0.25, 0, 1);
      const cx = x + c.x * S * PX + Math.sin(ph + c.h * 9) * dd * 10;
      const cy = y + c.y * S * PX - dd * (22 + c.h * 22);
      const k = a * (1 - dd);
      if (k <= 0.01) continue;
      const size = dd > 0.2 ? 1 : S;
      bat.add(c.ch === '#' || c.ch === '@' ? col[0] : col[1], k, cx - (size - 1) * PX * 0.5, cy, size);
    }
  }

  /* ---------------- pontinhos de luz ---------------- */
  /** pts = [{x, y, a, c}] */
  function drawDots(ctx, pts, big) {
    const bat = new Batch();
    for (const p of pts) {
      if (p.a <= 0.01) continue;
      bat.add(p.c || '#ffffff', p.a, p.x - PX / 2, p.y - PX / 2, big ? 2 : 1);
      if (big) { bat.add(p.c || '#ffffff', p.a * 0.5, p.x - PX * 1.5, p.y - PX / 2, 1); bat.add(p.c || '#ffffff', p.a * 0.5, p.x + PX * 1.5, p.y - PX / 2, 1); }
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }
  /** Faíscas subindo de uma região (cabeça de partículas contínuas). */
  function drawRise(ctx, x, y, w, h, now, n, a, cols) {
    const bat = new Batch();
    cols = cols || ['#ffffff', '#bcd8ff', '#ffe9a0'];
    for (let i = 0; i < n; i++) {
      const life = 1.6 + hash(i, 1, 33) * 1.4, t = ((now + hash(i, 2, 34) * life) % life) / life;
      const px = x + (hash(i, 3, 35) - 0.5) * w + Math.sin(now * 1.3 + i) * 3;
      const py = y - t * h;
      bat.add(cols[i % cols.length], a * Math.sin(t * Math.PI) * 0.9, px, py, hash(i, 4, 36) < 0.2 ? 2 : 1);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.restore();
  }

  /* ---------------- rosto: olho que abre, bocejo, marcas da testa ---------------- */
  /**
   * (x, y) = ponto de apoio do sprite, k = px por píxel de arte.
   * o = { eye (0..1 olho esquerdo aberto), mouth (0..1), marks (0..1), lids (bool: pálpebras desenhadas) }
   */
  function drawFace(ctx, x, y, k, o) {
    const at = (ax, ay) => [x + (ax - 19.5) * k, y + (ay - 27.5) * k];
    const cell = (ax, ay, w, h, color, a) => {
      const p = at(ax, ay);
      ctx.globalAlpha = a == null ? 1 : a;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(p[0]), Math.round(p[1]), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
    };
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (o.eye > 0.02) {
      // olho esquerdo aberto: branco com íris azul e um brilho
      const a = clamp(o.eye, 0, 1);
      const p = at(17, 16.5);
      glow(ctx, p[0], p[1], 18 * a + 6, 18 * a + 6, 0.55 * a, 'rgba(210,235,255,0.9)', 'rgba(100,150,255,0.25)');
    }
    if (o.mouth > 0.02) {
      const m = clamp(o.mouth, 0, 1);
      cell(18.5, 19.4, 3, 1 + 2 * m, '#4a2430');
      cell(19, 19.4 + 1.4 * m, 2, 1 * m, '#ff8a9a');
    }
    ctx.restore();
    if (o.marks > 0.02) {
      const a = clamp(o.marks, 0, 1);
      const spots = [[20, 9.5, 1], [9.5, 16.5, 0.8], [30.5, 16.5, 0.8]];
      for (const [sx, sy, sc] of spots) {
        const p = at(sx, sy);
        glow(ctx, p[0], p[1], (12 + 8 * a) * sc, (12 + 8 * a) * sc, a * 0.8 * sc, 'rgba(255,255,230,0.9)', 'rgba(150,235,120,0.35)');
      }
      const bat = new Batch();
      for (const [sx, sy] of spots) { const p = at(sx, sy); bat.add('#ffffff', a, p[0] - PX, p[1] - PX, 2); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; bat.flush(ctx); ctx.restore();
    }
  }

  /* ---------------- véu de cor da cena (a noite, o flash, o azul do cometa) ---------------- */
  function drawGrade(ctx, w, h, o) {
    ctx.save();
    if (o.dark > 0.01) {
      ctx.fillStyle = `rgba(4,7,26,${clamp(o.dark * 0.5, 0, 0.7).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      // vinheta
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
      g.addColorStop(0, 'rgba(2,4,16,0)');
      g.addColorStop(1, `rgba(2,4,16,${(o.dark * 0.55).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (o.warm > 0.01) {
      ctx.globalCompositeOperation = 'overlay';
      ctx.fillStyle = `rgba(255,170,90,${(o.warm * 0.28).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.blue > 0.01 || o.flash > 0.01 || o.gold > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      if (o.blue > 0.01) {
        const g = ctx.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, Math.max(w, h) * 0.6);
        g.addColorStop(0, `rgba(120,170,255,${(o.blue * 0.2).toFixed(3)})`);
        g.addColorStop(1, 'rgba(60,100,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      if (o.gold > 0.01) {
        const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.6);
        g.addColorStop(0, `rgba(255,220,130,${(o.gold * 0.2).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      if (o.flash > 0.01) {
        const g = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, Math.max(w, h) * 0.7);
        g.addColorStop(0, `rgba(235,245,255,${(o.flash * 0.45).toFixed(3)})`);
        g.addColorStop(1, `rgba(170,200,255,${(o.flash * 0.1).toFixed(3)})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  Object.assign(L, { silhouette, drawStrip, ribbonPts, drawHeadRibbons, drawNote, drawIcon, drawDots, drawRise, drawFace, drawGrade, drawTag, noteSprite });
})();
