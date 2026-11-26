/* ============ iv-fx-draw.js — desenho dos efeitos do Pokémon perfeito ============
 * Chamado por Animator.draw (sprites.js) quando opts.ivPerfect. Cada efeito tem até três passos:
 *   back(o)   antes do sprite (atrás)
 *   body(o)   desenha o sprite no lugar do normal; devolve true se desenhou
 *   front(o)  depois do sprite (por cima)
 * o = { c, img, sx, sy, fw, fh, dx, dy, dw, dh, k, fx, fy, key, t, alpha }
 *   (dx, dy) canto do quadro na tela; (fx, fy) ponto dos pés; k = pixels de tela por pixel do sprite.
 * Cada passo preserva o estado do contexto (save/restore) e multiplica o alpha que já vem no ctx.
 * Conceito aprovado em tools/iv-100-opcoes-preview.html.
 */
G.IvFxDraw = (() => {
  const hash = i => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;
  const TAU = Math.PI * 2;

  // ---- silhuetas tingidas por quadro (cache pequeno) ----
  const tintCache = new Map();
  const TINT_MAX = 96;
  function tint(o, color) {
    const id = o.key + '|' + color;
    let c = tintCache.get(id);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = o.fw; c.height = o.fh;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    try { x.drawImage(o.img, o.sx, o.sy, o.fw, o.fh, 0, 0, o.fw, o.fh); } catch (e) { return null; }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, o.fw, o.fh);
    if (tintCache.size >= TINT_MAX) tintCache.delete(tintCache.keys().next().value);
    tintCache.set(id, c);
    return c;
  }

  // ---- auxiliares do holo ----
  let rainbow = null, scratch = null, sctx = null, rainbowPat = null;
  function holoTools() {
    if (scratch) return;
    rainbow = document.createElement('canvas');
    rainbow.width = 128; rainbow.height = 1;
    const x = rainbow.getContext('2d');
    for (let i = 0; i < 128; i++) { x.fillStyle = 'hsl(' + (i / 128 * 360) + ',100%,62%)'; x.fillRect(i, 0, 1, 1); }
    scratch = document.createElement('canvas');
    sctx = scratch.getContext('2d');
    rainbowPat = sctx.createPattern(rainbow, 'repeat');
  }

  function star4(c, x, y, r, color, alpha) {
    c.save(); c.globalAlpha *= alpha; c.fillStyle = color; c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -r); c.lineTo(r * 0.22, -r * 0.22); c.lineTo(r, 0); c.lineTo(r * 0.22, r * 0.22);
    c.lineTo(0, r); c.lineTo(-r * 0.22, r * 0.22); c.lineTo(-r, 0); c.lineTo(-r * 0.22, -r * 0.22);
    c.closePath(); c.fill(); c.restore();
  }
  function flatGlow(c, x, y, rx, ry, color, alpha) {
    c.save(); c.translate(x, y); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'lighter'; c.globalAlpha *= alpha;
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    c.restore();
  }

  const FX = {
    /* D — pilar de luz */
    pilar: {
      back(o) {
        const { c, fx, fy, dw, dh, k, t } = o;
        const bw = dw * 0.95, top = fy - dh * 2.3;
        c.save(); c.globalCompositeOperation = 'lighter';
        const base = c.globalAlpha;
        for (let i = 0; i < 5; i++) {
          const w = bw * (1 - i * 0.17);
          const g = c.createLinearGradient(0, fy, 0, top);
          g.addColorStop(0, 'rgba(150,220,255,' + (0.1 + i * 0.03) + ')');
          g.addColorStop(0.55, 'rgba(120,200,255,' + (0.05 + i * 0.015) + ')');
          g.addColorStop(1, 'rgba(120,200,255,0)');
          c.fillStyle = g; c.fillRect(Math.round(fx - w / 2), top, Math.round(w), fy - top);
        }
        c.fillStyle = 'rgba(210,245,255,0.16)';
        const sh = 35 * k;
        for (let i = 0; i < 6; i++) {
          const x = fx + (hash(i + 3) - 0.5) * bw * 0.9;
          const off = (t * (0.25 + hash(i) * 0.2) + hash(i + 40)) % 1;
          c.fillRect(Math.round(x), Math.max(top, fy - off * (fy - top) - sh), Math.max(1, Math.round(k)), sh);
        }
        c.restore();
        c.globalAlpha = base;
        flatGlow(c, fx, fy, dw * 0.9, dw * 0.9 * 0.32, 'rgba(190,235,255,1)', 0.55 + Math.sin(t * 3) * 0.1);
      },
      front(o) {
        const { c, fx, dw, dh, dy, k, t } = o;
        c.save();
        const base = c.globalAlpha;
        const bottom = dy + dh * 0.95;
        for (let i = 0; i < 22; i++) {
          const ph = (t * (0.28 + hash(i + 70) * 0.18) + hash(i)) % 1;
          const x = fx + (hash(i + 5) - 0.5) * dw * 0.95 + Math.sin(t * 2 + i) * k * 2;
          const y = bottom - ph * (dh * 1.15 + 10 * k);
          const sz = Math.round((1 + (i % 3)) * Math.max(2, k * 0.6));
          c.globalAlpha = base * Math.sin(ph * Math.PI) * 0.95;
          c.fillStyle = i % 3 ? '#e6fbff' : '#9fe2ff';
          c.fillRect(Math.round(x), Math.round(y), sz, sz);
        }
        c.restore();
      }
    },

    /* A — holo (carta foil) */
    holo: {
      body(o) {
        const { c, img, sx, sy, fw, fh, dx, dy, dw, dh, k, t } = o;
        holoTools();
        const w = Math.ceil(dw), h = Math.ceil(dh);
        c.drawImage(img, sx, sy, fw, fh, dx, dy, dw, dh);
        if (scratch.width !== w || scratch.height !== h) { scratch.width = w; scratch.height = h; }
        sctx.imageSmoothingEnabled = false;
        // 1) arcoíris em movimento, só onde há pixel
        sctx.globalCompositeOperation = 'source-over';
        sctx.clearRect(0, 0, w, h);
        sctx.drawImage(img, sx, sy, fw, fh, 0, 0, dw, dh);
        sctx.globalCompositeOperation = 'source-atop';
        rainbowPat.setTransform(new DOMMatrix().rotate(28).translate(t * dw * 0.55, 0).scale(dw / 42, 800));
        sctx.fillStyle = rainbowPat; sctx.fillRect(0, 0, w, h);
        c.save();
        const base = c.globalAlpha;
        c.globalCompositeOperation = 'overlay'; c.globalAlpha = base * 0.85; c.drawImage(scratch, dx, dy);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = base * 0.24; c.drawImage(scratch, dx, dy);
        c.restore();
        // 2) brilho que varre o corpo a cada 3 s
        const ph = (t % 3) / 0.7;
        if (ph < 1) {
          sctx.globalCompositeOperation = 'source-over';
          sctx.clearRect(0, 0, w, h);
          sctx.drawImage(img, sx, sy, fw, fh, 0, 0, dw, dh);
          sctx.globalCompositeOperation = 'source-atop';
          const x0 = -dw * 0.4 + ph * dw * 1.8;
          const g = sctx.createLinearGradient(x0, 0, x0 + dw * 0.35, dh * 0.5);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
          sctx.fillStyle = g; sctx.fillRect(0, 0, w, h);
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = base * 0.9; c.drawImage(scratch, dx, dy); c.restore();
        }
        return true;
      },
      front(o) {
        const { c, dx, dy, dw, dh, k, t } = o;
        const ph = (t % 3) / 0.7;
        if (ph >= 1) return;
        const x = dx + dw * (0.1 + ph * 0.85), y = dy + dh * (0.22 + 0.4 * hash(Math.floor(t / 3)));
        const a = Math.sin(ph * Math.PI);
        star4(c, x, y, 3.2 * k, '#fff', a);
        star4(c, x, y, 1.5 * k, '#bff', a);
      }
    },

    /* E — rastro cromático */
    cromo: {
      back(o) {
        const { c, dx, dy, dw, dh, k, t } = o;
        const cy = tint(o, '#00e5ff'), mg = tint(o, '#ff2bd6');
        if (!cy || !mg) return;
        const d = (1 + 0.6 * Math.sin(t * 3.1)) * k;
        c.save(); c.globalCompositeOperation = 'lighter';
        const base = c.globalAlpha;
        for (let n = 3; n >= 1; n--) {
          const sw = Math.sin((t - 0.07 * n) * 2.6) * 2.5 * k;
          c.globalAlpha = base * 0.256 / n;
          c.drawImage(cy, dx + sw + d * (1 + n * 0.5), dy, dw, dh);
          c.drawImage(mg, dx - sw - d * (1 + n * 0.5), dy, dw, dh);
        }
        c.globalAlpha = base * 0.75;
        c.drawImage(cy, dx + d, dy, dw, dh);
        c.drawImage(mg, dx - d, dy, dw, dh);
        c.restore();
      },
      body(o) {
        const { c, img, sx, sy, fw, fh, dx, dy, dw, dh, k, t } = o;
        if (t % 1.9 > 0.16) return false;
        const seed = Math.floor(t * 30), strips = 12, sh = fh / strips, dsh = dh / strips;
        for (let i = 0; i < strips; i++) {
          const off = hash(seed * 7 + i) > 0.55 ? (hash(seed * 3 + i * 5) - 0.5) * 4.5 * k : 0;
          c.drawImage(img, sx, sy + i * sh, fw, sh, dx + off, dy + i * dsh, dw, dsh + 0.5);
        }
        return true;
      }
    }
  };

  /** Prepara os dados do quadro. → o (ou null se o efeito não existe). */
  function begin(ctx, id, p) {
    if (!FX[id]) return null;
    return { def: FX[id], c: ctx, img: p.img, sx: p.sx, sy: p.sy, fw: p.fw, fh: p.fh, dx: p.dx, dy: p.dy,
      dw: p.fw * p.k, dh: p.fh * p.k, k: p.k, fx: p.fx, fy: p.fy, key: p.key, t: performance.now() / 1000 };
  }
  const back = o => { if (o.def.back) o.def.back(o); };
  const body = o => !!(o.def.body && o.def.body(o));
  const front = o => { if (o.def.front) o.def.front(o); };

  return { begin, back, body, front, ids: Object.keys(FX) };
})();
