/* ============ cine-kit.js — utilidades para las cinemáticas 2D (evolución, captura) ============
 * Partículas, anillos, rayos, brillos y silueta de color de un Animator.
 * Todo se dibuja en el contexto que se pasa (espacio de pantalla del overlay).
 */
G.CineKit = (() => {
  const R = Math.random;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - (1 - t) * (1 - t) * (1 - t);

  function hexA(hex, a) {
    const n = parseInt(String(hex).slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function star(ctx, x, y, r, col) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function ring(ctx, x, y, r, w, col, a) {
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.5, w);
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, 6.2832); ctx.stroke(); ctx.restore();
  }

  function glow(ctx, x, y, r, col, a) {
    if (a <= 0 || r <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }

  function rays(ctx, x, y, n, r0, r1, rot, col, a, w) {
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.strokeStyle = col; ctx.lineWidth = w;
    for (let i = 0; i < n; i++) {
      const an = rot + i * 6.2832 / n;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0);
      ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Texto con contorno oscuro, centrado. */
  function text(ctx, str, x, y, size, col, a) {
    ctx.save(); ctx.globalAlpha = clamp(a == null ? 1 : a, 0, 1);
    ctx.font = G.font(800, Math.round(size));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.2); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,6,14,.9)'; ctx.strokeText(str, x, y);
    ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.restore();
  }

  /** Sistema de partículas. Los anillos (ring:true) se dibujan aparte. */
  function parts() {
    const list = [];
    return {
      list,
      add(p) { p.life = p.max = p.life || 1; list.push(p); },
      clear() { list.length = 0; },
      update(dt, target) {
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.life -= dt;
          if (p.life <= 0) { list.splice(i, 1); continue; }
          if (p.pull && target) {
            const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy) || 1;
            const a = p.pull * (1 + (1 - p.life / p.max) * 3);
            p.vx += dx / d * a * dt; p.vy += dy / d * a * dt;
            if (d < 14) p.life = Math.min(p.life, 0.05);
          }
          if (p.g) p.vy += p.g * dt;
          if (p.drag != null) {
            const f = Math.pow(p.drag, dt * 60);
            p.vx *= f; p.vy *= f;
          }
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
      },
      draw(ctx) {
        for (const p of list) {
          if (p.ring) continue;
          const u = p.life / p.max;
          ctx.globalAlpha = clamp(u * 1.6, 0, 1);
          ctx.fillStyle = p.col;
          if (p.star) { star(ctx, p.x, p.y, p.size * (0.5 + u * 0.7), p.col); continue; }
          const s = Math.max(1, Math.round(p.size * (p.shrink ? u : 1)));
          ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
        }
        ctx.globalAlpha = 1;
      },
      /** Anillos expansivos: r0 + u * grow. */
      drawRings(ctx, r0, grow, w) {
        for (const p of list) {
          if (!p.ring) continue;
          const u = 1 - p.life / p.max;
          ring(ctx, p.x, p.y, r0 + u * grow, w * (1 - u), p.col, 1 - u);
        }
      }
    };
  }

  /** Silueta de color de un Animator con los pies en (x,y); sx/sy escalan (squash). */
  let silC = null, silX = null;
  const SIL = 720, AX = 360, AY = 560;
  function tinted(ctx, anim, x, y, color, alpha, sx, sy) {
    if (!anim || alpha <= 0) return;
    if (!silC) {
      silC = document.createElement('canvas');
      silC.width = silC.height = SIL;
      silX = silC.getContext('2d');
    }
    silX.setTransform(1, 0, 0, 1, 0, 0);
    silX.globalCompositeOperation = 'source-over';
    silX.globalAlpha = 1;
    silX.clearRect(0, 0, SIL, SIL);
    silX.imageSmoothingEnabled = false;
    anim.draw(silX, AX, AY, {});
    silX.globalCompositeOperation = 'source-in';
    silX.fillStyle = color;
    silX.fillRect(0, 0, SIL, SIL);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx == null ? 1 : sx, sy == null ? 1 : sy);
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(silC, -AX, -AY);
    ctx.restore();
  }

  /** Sprite normal con escala/squash y pies en (x,y). */
  function sprite(ctx, anim, x, y, sx, sy, alpha) {
    if (!anim) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx == null ? 1 : sx, sy == null ? 1 : sy);
    ctx.imageSmoothingEnabled = false;
    anim.draw(ctx, 0, 0, { alpha: alpha == null ? 1 : alpha });
    ctx.restore();
  }

  /** Alto del cuerpo (px de pantalla a escala 1) para centrar los efectos. */
  function bodyH(dex, entScale) {
    const m = G.Sprites && G.Sprites.animMeta ? G.Sprites.animMeta(dex, 'Idle', false, '') : null;
    return m ? m.ay * 2 * (entScale || 1) * 0.6 : 28;
  }

  /** Factor de ajuste para que un sprite grande/pequeño quepa en escena. */
  function fitScale(dex, entScale) {
    const m = G.Sprites && G.Sprites.animMeta ? G.Sprites.animMeta(dex, 'Idle', false, '') : null;
    if (!m) return 1.5;
    return Math.min(1.5, 150 / Math.max(20, m.h * 2 * (entScale || 1)));
  }

  return { R, clamp, lerp, ease, easeOut, hexA, star, ring, glow, rays, text, parts, tinted, sprite, bodyH, fitScale };
})();
