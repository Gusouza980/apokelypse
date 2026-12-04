/* ============ vfx.js — sprites pixel art de los ataques ============
 * Formas (llama, gota, burbuja, hoja, rayo... y prototipos nuevos) generadas
 * por código a resolución de arte, igual que los tiles, y coloreadas con la paleta del tipo.
 * Así una misma burbuja sale azul de agua o morada de veneno, y todo comparte
 * píxel y contorno oscuro con los sprites de Mundo Misterioso.
 *
 *   G.VFX.draw(ctx, shape, pal, x, y, { angle, scale, frame, alpha })
 *   G.VFX.forMove(m)  -> cómo se ve ese movimiento (proyectil, rayo, golpe...)
 *   G.VFX.forType(t)  -> forma por defecto de un tipo (disparos enemigos)
 *   G.VFX.prototypes() -> formas nuevas aún no mapeadas (tools/vfx-preview.html)
 *   G.VFX.drawPulse(ctx, pal, x, y, t, maxR) -> onda 360° que nasce no centro
 */
G.VFX = (() => {
  const PX = G.Sprites.PX;

  // Paletas por tipo: contorno, oscuro, medio, claro, brillo.
  const PAL = {
    fire:     ['#6b1200', '#b8300a', '#ff6a1f', '#ffb22e', '#fff2a0'],
    water:    ['#0f2f78', '#1f56c4', '#3d8bff', '#8ccaff', '#eaf7ff'],
    grass:    ['#14400f', '#24721e', '#45b23c', '#97e36c', '#eaffd0'],
    electric: ['#6b4300', '#c48a00', '#ffd21a', '#fff36a', '#ffffff'],
    psychic:  ['#5e0a3a', '#b0246e', '#ff4f9a', '#ff9fcf', '#ffe8f3'],
    ice:      ['#134a60', '#2f8aa8', '#62d2ea', '#bff3ff', '#ffffff'],
    fighting: ['#561208', '#9a2a16', '#e04a2e', '#ff9c6c', '#ffe2cc'],
    poison:   ['#2e0a3c', '#5e1f7e', '#a043d0', '#d995f2', '#f7e2ff'],
    ground:   ['#3a250c', '#6e4c1e', '#aa7c3c', '#dcb66c', '#f6e6b8'],
    flying:   ['#283c66', '#5672b0', '#93b2ff', '#d2e2ff', '#ffffff'],
    bug:      ['#2e3a06', '#5b7414', '#90b82a', '#cbe86c', '#f4ffd2'],
    rock:     ['#2e2418', '#5a4a34', '#8e7a5a', '#c6b08a', '#f0e4c6'],
    ghost:    ['#160e2c', '#33256a', '#5c48aa', '#9e8aea', '#e8deff'],
    dragon:   ['#160a50', '#2e1ea0', '#5a3cff', '#a490ff', '#e8e2ff'],
    dark:     ['#0e0a0c', '#2a2026', '#463840', '#7c6a74', '#d4c4cc'],
    steel:    ['#232d38', '#56667a', '#8c9caf', '#cad6e2', '#ffffff'],
    fairy:    ['#6a2050', '#b04a8a', '#ff8acb', '#ffc4e6', '#ffffff'],
    normal:   ['#3e3834', '#7a7068', '#c4bcb0', '#ece6dc', '#ffffff'],
    aura:     ['#0c2460', '#1c4cb0', '#3a7cff', '#90d2ff', '#ffffff']
  };
  const IDX = { o: 0, d: 1, m: 2, l: 3, w: 4 };
  const H = (a, b, c) => G.U.hash(a, b, c);

  // ---------------- lienzo de píxeles ----------------
  // Las formas escriben letras (o d m l w, o L = claro semitransparente);
  // luego se colorean con la paleta.

  function grid(w, h) {
    const g = Array.from({ length: h }, () => Array(w).fill(null));
    return {
      w, h, g,
      set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; },
      get(x, y) { return x >= 0 && y >= 0 && x < w && y < h ? g[y][x] : null; },
      fill(fn) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y); if (c) g[y][x] = c; } },
      // Contorno de 1 px alrededor de lo opaco, como en los sprites de PMD.
      outline() {
        const marks = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (g[y][x]) continue;
          if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const c = this.get(x + a, y + b); return c && c !== 'o'; })) marks.push([x, y]);
        }
        for (const [x, y] of marks) g[y][x] = 'o';
      },
      line(x0, y0, x1, y1, c, thick = 0, side = null) {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
        for (let i = 0; i <= n; i++) {
          const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
          if (thick) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.get(Math.round(x + a), Math.round(y + b))) this.set(x + a, y + b, side || c);
          this.set(x, y, c);
        }
      },
      arc(cx, cy, r, a0, a1, c) {
        const n = Math.ceil(r * Math.abs(a1 - a0) * 2) + 2;
        for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; this.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r, c); }
      }
    };
  }

  // ---------------- formas ----------------
  // Todas miran hacia la DERECHA (se rotan al dibujar si son direccionales).

  const SHAPES = {
    // Bola de fogo: cabeça densa com núcleo branco, 3 línguas de cauda tremulando e brasas soltas.
    fire: { w: 15, h: 11, frames: 3, dir: true, gen(P, f) {
      const cx = 10.2, cy = 5;
      const tongue = (yOff, len, ph) => {
        for (let x = 0; x <= len; x++) {
          const t = x / len;                                          // 0 = ponta, 1 = junto da cabeça
          const th = 0.35 + t * (2.4 - Math.abs(yOff) * 0.35) + (H(x, f, 3 + ph) - 0.5) * 0.6;
          const yc = cy + yOff * t + Math.sin(x * 1.1 + f * 2.1 + ph) * 0.9 * (1 - t);
          for (let y = 0; y < P.h; y++) {
            const d = Math.abs(y - yc);
            if (d > th) continue;
            if (t < 0.3 && H(x + f * 3, y, 5 + ph) < 0.35) continue;
            const r = d / Math.max(th, 0.6);
            P.set(x + 1 + (ph ? 1 : 0), y, r < 0.35 && t > 0.45 ? 'l' : r < 0.72 ? 'm' : 'd');
          }
        }
      };
      tongue(-2.2, 6, 1); tongue(2.2, 6, 2); tongue(0, 9, 0);
      for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {   // cabeça
        const dx = x - cx, dy = (y - cy) * 1.05;
        const d = Math.hypot(dx, dy) + (H(x, y + f * 5, 9) - 0.5) * 0.45;
        if (d > 3.7) continue;
        const lit = Math.hypot(dx + 0.9, dy + 0.5);
        P.set(x, y, lit < 1.2 ? 'w' : lit < 2.2 ? 'l' : d < 2.8 ? 'm' : 'd');
      }
      P.set(Math.round(cx + 3.4), Math.round(cy - 1), 'l');           // lambida na frente
      P.set(1 + f, 1 + (f % 2) * 8, 'l');                           // brasas
      P.set(0, 7 - f * 2, 'm');
      P.outline();
    } },
    drop: { w: 13, h: 9, dir: true, gen(P) {
      for (let x = 2; x <= 7; x++) {
        const th = (x - 2) / 5 * 2.6;
        for (let y = 0; y < P.h; y++) { const d = Math.abs(y - 4); if (d <= th) P.set(x, y, d < th * 0.5 ? 'l' : 'm'); }
      }
      P.fill((x, y) => { const d = Math.hypot(x - 8.5, y - 4); return d < 1.6 ? 'l' : d < 3.3 ? 'm' : null; });
      P.set(9, 2, 'w'); P.set(10, 3, 'w');
      P.outline();
    } },
    bubble: { w: 11, h: 11, frames: 2, gen(P, f) {
      const rx = 4.3 + f * 0.3, ry = 4.3 - f * 0.3;
      P.fill((x, y) => { const e = Math.hypot((x - 5) / rx, (y - 5) / ry); return e <= 1 ? (e > 0.76 ? 'm' : 'L') : null; });
      P.set(3, 3, 'w'); P.set(4, 3, 'w'); P.set(3, 4, 'w'); P.set(7, 7, 'l');
      P.outline();
    } },
    leaf: { w: 12, h: 7, spin: true, gen(P) {
      P.fill((x, y) => { const dx = Math.abs(x - 5.5) / 5.6, dy = (y - 3) / 2.7; return dx + dy * dy <= 1 ? (y < 3 ? 'l' : 'm') : null; });
      for (let x = 2; x <= 9; x++) P.set(x, 3, 'd');
      P.set(4, 2, 'w');
      P.outline();
    } },
    bolt: { w: 15, h: 10, frames: 2, dir: true, gen(P, f) {
      const pts = f ? [[0, 3], [4, 7], [7, 2], [10, 7], [14, 4]] : [[0, 6], [4, 2], [7, 7], [10, 2], [14, 5]];
      for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'w', 1, 'l');
      P.outline();
    } },
    shard: { w: 13, h: 7, dir: true, gen(P) {
      P.fill((x, y) => Math.abs(x - 6) / 6.2 + Math.abs(y - 3) / 3.4 <= 1 ? (y < 3 ? 'l' : 'm') : null);
      for (let x = 6; x <= 11; x++) P.set(x, 3, 'w');
      P.set(4, 2, 'w');
      P.outline();
    } },
    rock: { w: 12, h: 11, frames: 3, spin: true, gen(P, f) {
      const r = [0, 1, 2, 3, 4, 5, 6].map(i => 3.6 + H(i, f, 9) * 1.4);
      P.fill((x, y) => {
        const dx = x - 5.5, dy = y - 5, a = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI) * 6;
        const i = Math.floor(a), t = a - i;
        const R = r[i] * (1 - t) + r[(i + 1) % 6] * t;
        const d = Math.hypot(dx, dy);
        if (d > R) return null;
        const lit = (-dx * 0.6 - dy * 0.8) / R;
        return lit > 0.35 ? 'l' : lit > -0.3 ? 'm' : 'd';
      });
      P.set(6, 5, 'd'); P.set(7, 6, 'd'); P.set(4, 3, 'w');
      P.outline();
    } },
    blob: { w: 12, h: 11, frames: 2, gen(P, f) {
      P.fill((x, y) => {
        const dx = x - 5.5, dy = y - 4.8, a = Math.atan2(dy, dx);
        const R = 3.9 + Math.sin(a * 3 + f * 2) * 0.5;
        const d = Math.hypot(dx, dy);
        if (d > R) return null;
        const lit = (-dx * 0.6 - dy * 0.8) / R;
        return lit > 0.4 ? 'l' : lit > -0.35 ? 'm' : 'd';
      });
      P.set(4, 3, 'w'); P.set(3, 3, 'w');
      P.set(6, 9, 'm'); if (f) P.set(6, 10, 'm');                   // gota que cuelga
      P.outline();
    } },
    needle: { w: 13, h: 5, dir: true, gen(P) {
      for (let x = 1; x <= 9; x++) P.set(x, 2, 'm');
      for (let x = 3; x <= 8; x++) P.set(x, 1, 'l');
      P.set(10, 2, 'w'); P.set(11, 2, 'w');
      P.set(1, 1, 'd'); P.set(1, 3, 'd');
      P.outline();
    } },
    star: { w: 11, h: 11, frames: 2, spin: true, gen(P, f) {
      const L = f ? 3 : 4;
      for (let i = -L; i <= L; i++) { P.set(5 + i, 5, Math.abs(i) === L ? 'm' : 'l'); P.set(5, 5 + i, Math.abs(i) === L ? 'm' : 'l'); }
      const D = f ? 2 : 1;
      for (let i = 1; i <= D; i++) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) P.set(5 + a * i, 5 + b * i, 'l');
      P.set(5, 5, 'w'); P.set(4, 5, 'w'); P.set(6, 5, 'w'); P.set(5, 4, 'w'); P.set(5, 6, 'w');
    } },
    streak: { w: 15, h: 5, dir: true, gen(P) {
      for (let x = 0; x < 15; x++) P.set(x, 2, x < 4 ? 'd' : x < 8 ? 'm' : x < 12 ? 'l' : 'w');
      for (let x = 7; x <= 12; x++) { P.set(x, 1, 'l'); P.set(x, 3, 'm'); }
      P.set(13, 1, 'w'); P.set(13, 3, 'w');
    } },
    wind: { w: 13, h: 11, frames: 2, spin: true, gen(P, f) {
      P.arc(6, 5, 4.6, -0.6 + f * 0.7, 2.9 + f * 0.7, 'l');
      P.arc(6, 5, 3.6, -0.3 + f * 0.7, 2.2 + f * 0.7, 'w');
      P.arc(6, 5, 2.2, 1.8 + f, 4.6 + f, 'l');
    } },
    web: { w: 11, h: 11, spin: true, gen(P) {
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; P.line(5, 5, 5 + Math.cos(a) * 5, 5 + Math.sin(a) * 5, 'l'); }
      for (const r of [2.4, 4.4]) for (let k = 0; k < 8; k++) {
        const a0 = k * Math.PI / 4, a1 = (k + 1) * Math.PI / 4;
        P.line(5 + Math.cos(a0) * r, 5 + Math.sin(a0) * r, 5 + Math.cos(a1) * r, 5 + Math.sin(a1) * r, 'w');
      }
    } },
    ring: { w: 13, h: 13, frames: 2, gen(P, f) {
      P.fill((x, y) => {
        const d = Math.hypot(x - 6, y - 6);
        if (Math.abs(d - (5 + f * 0.6)) < 0.75) return 'm';
        if (Math.abs(d - (3 + f * 0.5)) < 0.7) return 'l';
        return null;
      });
      P.set(6, 6, 'w');
    } },
    crescent: { w: 12, h: 11, dir: true, gen(P) {
      P.fill((x, y) => {
        const a = Math.hypot(x - 6.5, y - 5), b = Math.hypot(x - 3.8, y - 5);
        if (a > 4.8 || b < 4.2) return null;
        return b < 5.1 ? 'l' : 'm';
      });
      P.outline();
    } },
    note: { w: 11, h: 11, dir: true, gen(P) {
      P.arc(1, 5, 2.2, -0.7, 0.7, 'w');
      P.arc(1, 5, 4.6, -0.6, 0.6, 'l');
      P.arc(1, 5, 7.2, -0.5, 0.5, 'm');
    } },
    impact: { w: 15, h: 15, frames: 2, gen(P, f) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + (f ? Math.PI / 8 : 0), L = (k % 2 ? 3.5 : 6) * (f ? 1 : 0.75);
        P.line(7, 7, 7 + Math.cos(a) * L, 7 + Math.sin(a) * L, 'l');
        P.set(7 + Math.cos(a) * L, 7 + Math.sin(a) * L, 'm');
      }
      P.fill((x, y) => Math.hypot(x - 7, y - 7) < 1.8 ? 'w' : null);
    } },
    claw: { w: 13, h: 13, gen(P) {
      for (let i = 0; i < 3; i++) P.line(1 + i * 3.5, 11, 6 + i * 3.5, 1, 'w', 1, 'l');
      P.outline();
    } },
    jaws: { w: 13, h: 11, frames: 2, gen(P, f) {
      const gap = f ? 0 : 2;
      for (let x = 1; x <= 11; x++) { P.set(x, 1, 'm'); P.set(x, 9, 'm'); }
      for (let t = 0; t < 4; t++) {
        const x = 2 + t * 3;
        P.set(x, 2, 'w'); P.set(x + 1, 2, 'w'); P.set(x, 3, 'w'); P.set(x + 1, 3, 'l');
        if (!gap) { P.set(x, 4, 'w'); }
        P.set(x + 1, 8, 'w'); P.set(x + 2, 8, 'w'); P.set(x + 1, 7, 'w'); P.set(x + 2, 7, 'l');
        if (!gap) P.set(x + 1, 6, 'w');
      }
      P.outline();
    } },
    arrow: { w: 7, h: 9, gen(P) {
      for (let y = 0; y < 4; y++) for (let x = 3 - y; x <= 3 + y; x++) P.set(x, y, x === 3 - y ? 'w' : 'l');
      for (let y = 4; y < 9; y++) for (let x = 2; x <= 4; x++) P.set(x, y, x === 2 ? 'w' : 'm');
      P.outline();
    } },
    ball: { w: 11, h: 11, frames: 2, gen(P, f) {
      P.fill((x, y) => { const d = Math.hypot(x - 5, y - 5); return d < 1.5 ? 'w' : d < 2.9 ? 'l' : d < 4.2 + f * 0.3 ? 'm' : null; });
      P.set(3, 3, 'w');
      P.outline();
    } },
    // Esfera sombria: casca escura, redemoinho lilás girando, brilho no canto e 3 fiapos de névoa orbitando.
    shadow: { w: 13, h: 13, frames: 3, gen(P, f) {
      const c = 6;
      const R = 4.4;
      for (let k = 0; k < 3; k++) {                                   // fiapos de sombra soltos
        const a0 = k * 2.094 + f * 0.9;
        for (let i = 0; i < 4; i++) {
          const r = R + 0.4 + i * 0.55, a = a0 + i * 0.5;
          P.set(c + Math.cos(a) * r, c + Math.sin(a) * r, i < 2 ? 'm' : 'd');
        }
      }
      P.fill((x, y) => {
        const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
        if (d > R) return null;
        const sw = Math.sin(Math.atan2(dy, dx) * 2 + d * 1.1 - f * 2.09);   // espiral
        if (d > R - 0.9) return sw > 0.35 ? 'm' : 'd';
        if (sw > 0.8 && d > 1.2) return 'l';
        if (sw > 0.4 && d > 1.2) return 'm';
        return 'd';
      });
      P.set(c - 2, c - 2, 'l'); P.set(c - 1, c - 3, 'l'); P.set(c - 3, c - 1, 'l');   // brilho
      P.set(c - 2, c - 3, 'w');
      P.set(c + 2, c + 2, 'm');
      P.outline();
    } },
    // Sombra rastejante achatada (ícones e fallback; em jogo o desenho vivo é G.VFX.drawCreep).
    creep: { w: 17, h: 9, frames: 2, dir: true, proto: { name: 'Sombra Rasteira', pal: 'ghost', uses: 'Sombra Vil (Shadow Sneak)' }, gen(P, f) {
      for (let x = 0; x < 15; x++) {
        const t = x / 14;
        const hw = 0.8 + t * 2.3 + Math.sin(x * 0.9 + f * 2.1) * 0.4;
        for (let y = 0; y < P.h; y++) {
          const d = Math.abs(y - 4.5 - Math.sin(x * 0.7 - f * 2) * (1 - t));
          if (d <= hw) P.set(x, y, d > hw - 0.9 ? 'm' : 'd');
        }
      }
      P.set(12, 3, 'w'); P.set(14, 3, 'w');
      P.outline();
    } },
    // Língua fantasma: viscosa, ondulada, estica e recolhe em 3 quadros. Base à esquerda.
    tongue: { w: 17, h: 9, frames: 3, dir: true, proto: { name: 'Língua', pal: 'ghost', uses: 'Lengüetazo (Lick)' }, gen(P, f) {
      const L = [8, 15, 11][f];
      for (let x = 0; x <= L; x++) {
        const t = x / L;
        const yc = 4 + Math.sin(x * 0.75 + f * 1.3) * (0.6 + t * 1.3);
        const th = x === L ? 0.4 : (1.9 - t * 0.4) + (t > 0.8 ? 0.7 : 0);        // ponta em bulbo
        for (let y = 0; y < P.h; y++) {
          const d = y - yc;
          if (Math.abs(d) > th) continue;
          P.set(x, y, Math.abs(d) < 0.4 && x > 2 && x < L - 2 && x % 2 ? 'd' : d < -0.6 ? 'l' : 'm');
        }
      }
      P.set(Math.max(2, L - 2), 3, 'w'); P.set(Math.max(1, L - 4), 3, 'w');
      P.set(4, 7 + (f % 2), 'l'); P.set(9, 7 + ((f + 1) % 2), 'm');        // gotas de ectoplasma
      P.outline();
    } },
    heart: { w: 9, h: 8, gen(P) {
      ['.ll...ll.', 'lwll.llll', 'lllllllll', 'lllllllll', '.lllllll.', '..lllll..', '...lll...', '....l....']
        .forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') P.set(x, y, c === 'w' ? 'w' : 'l'); }));
      P.outline();
    } },

    // ---------------- prototipos aprobados (2026-10-25) ----------------
    // Mapeados en MOVE. Lista y status: docs/vfx-prototipos.md
    // Preview: tools/vfx-preview.html. proto = { name, pal, uses }.

    comet: { w: 15, h: 9, frames: 3, dir: true, proto: { name: 'Cometa', pal: 'dragon', uses: 'Hiperrayo, Cometa Draco, Golpe Meteoro' }, gen(P, f) {
      for (let x = 0; x <= 10; x++) {
        const t = x / 10;
        const th = 0.15 + t * 1.15;
        const yc = 4 + Math.sin(x * 0.9 + f * 1.6) * 0.45 * (1 - t);
        for (let y = 0; y < P.h; y++) {
          const d = Math.abs(y - yc);
          if (d > th) continue;
          if (t < 0.4 && H(x, f, 6) < 0.35) continue;
          P.set(x, y, t > 0.7 ? 'l' : t > 0.4 ? 'm' : 'd');
        }
      }
      P.fill((x, y) => {
        const d = Math.hypot(x - 12, (y - 4) * 1.2);
        return d < 1.1 ? 'w' : d < 2 ? 'l' : d < 2.7 ? 'm' : null;
      });
      P.set(f, 2 + (f % 2) * 4, 'l');
      P.set(2 + f, f === 2 ? 1 : 7, 'w');
      P.outline();
    } },

    cube: { w: 13, h: 13, frames: 2, spin: true, proto: { name: 'Cubo', pal: 'ice', uses: 'Granizo, Frío Polar, Alud' }, gen(P, f) {
      const rows = [
        '......d......',
        '....dllld....',
        '..dlllwllld..',
        '.dlwllllllld.',
        'dllllllllllld',
        'dmmmddddddddd',
        'dmmmddddddddd',
        'dmmmddddddddd',
        '.dmmmddddddd.',
        '.dmmmdddddd..',
        '..dmmddddd...',
        '...dddddd....',
        '....dddd.....'
      ];
      rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') P.set(x, y, c === 'w' && f ? 'l' : c); }));
      if (f) P.set(4, 3, 'w');
    } },

    wave: { w: 15, h: 11, frames: 3, dir: true, proto: { name: 'Onda', pal: 'water', uses: 'Surf, Remolino, Hidrobomba' }, gen(P, f) {
      P.fill((x, y) => {
        const crest = 4.2 + Math.sin((x + f * 2) * 0.55) * 1.6;
        if (y < crest - 0.7 || y > crest + 3.6) return null;
        const k = (y - crest) / 3.6;
        if (k < 0.12) return 'w';
        if (k < 0.38) return 'l';
        if (k < 0.72) return 'm';
        return 'd';
      });
      for (let i = 0; i < 5; i++) P.set(1 + i * 3 + (f % 2), 3 + ((i + f) % 2), 'w');
      P.outline();
    } },

    // Hitbox/escala do Rayo Burbuja (só as medidas; o desenho é G.VFX.BEAM_DRAW.bubblejet).
    bubblejet: { w: 17, h: 13, frames: 1, dir: true, gen(P) {
      P.fill((x, y) => { const d = Math.hypot(x - 8, y - 6); return d < 4 ? (d < 2.4 ? 'l' : 'm') : null; });
      P.outline();
    } },

    // Bolha grande e brilhante (Burbuja Saltarina): película fina, reflexo e arco de luz.
    bigbubble: { w: 13, h: 13, frames: 3, gen(P, f) {
      const rx = 5.4 + (f === 1 ? 0.5 : 0), ry = 5.4 - (f === 1 ? 0.5 : 0);
      P.fill((x, y) => {
        const e = Math.hypot((x - 6) / rx, (y - 6) / ry);
        if (e > 1) return null;
        if (e > 0.82) return (x + y) % 2 === 0 || e > 0.92 ? 'l' : 'm';
        return 'L';
      });
      // reflexo da janela e brilho menor
      P.set(3, 3, 'w'); P.set(4, 3, 'w'); P.set(3, 4, 'w'); P.set(2, 5, 'l');
      P.set(8 + (f % 2), 9, 'l'); P.set(9, 8, 'l');
      if (f === 2) { P.set(5, 2, 'w'); P.set(9, 5, 'l'); }
      P.outline();
    } },

    // Shuriken de água: quatro lâminas curvas translúcidas com miolo claro e furo no centro.
    shuriken: { w: 15, h: 15, frames: 3, spin: true, gen(P, f) {
      const c = 7;
      const blade = (ang) => {
        for (let r = 1.4; r <= 6.8; r += 0.5) {
          const t = (r - 1.4) / 5.4;                                  // 0 = centro, 1 = ponta
          const a = ang + t * 0.55;                                    // lâmina curva
          const th = (1 - t) * 1.9 + 0.35;                              // grossa no centro, fina na ponta
          for (let d = -th; d <= th; d += 0.5) {
            const x = c + Math.cos(a) * r - Math.sin(a) * d;
            const y = c + Math.sin(a) * r + Math.cos(a) * d;
            const k = Math.abs(d) / th;
            P.set(x, y, k < 0.35 && t < 0.85 ? 'w' : k < 0.7 ? 'l' : 'm');
          }
        }
      };
      for (let i = 0; i < 4; i++) blade(i * Math.PI / 2 + f * 0.12);
      P.fill((x, y) => { const d = Math.hypot(x - c, y - c); return d < 1.3 ? 'o' : null; });
      P.set(c, c, 'L');
      P.set(2 + f, 2, 'w');
      P.outline();
    } },

    // Lâmina de água (Hidrocorte): meia-lua de água com gume branco. Usada nos ícones e nas pré-visualizações.
    blade: { w: 13, h: 13, frames: 1, dir: true, gen(P) {
      for (let a = -1.2; a <= 1.2; a += 0.04) {
        const t = Math.abs(a) / 1.2;
        const th = (1 - t * t) * 3.2;
        for (let r = 6 - th; r <= 6; r += 0.5) {
          const x = 1 + Math.cos(a) * r, y = 6 + Math.sin(a) * r;
          P.set(x, y, r > 5.4 ? 'w' : r > 4.2 ? 'l' : 'm');
        }
      }
      P.outline();
    } },

    pillar: { w: 9, h: 15, frames: 3, proto: { name: 'Pilar', pal: 'electric', uses: 'Raio Solar, meteoros, atordoar' }, gen(P, f) {
      const pulse = f === 1 ? 0.45 : 0;
      P.fill((x, y) => {
        const dx = Math.abs(x - 4);
        const flare = y < 2 || y > 12 ? 0.55 : 0;
        const half = 1.35 + pulse + flare;
        if (dx > half + 1.15) return null;
        if (dx < 0.55) return 'w';
        if (dx < 1.35 + pulse) return 'l';
        if (dx < 2.15 + pulse) return 'm';
        return 'd';
      });
      P.set(0, 2 + f * 4, 'l');
      P.set(8, 5 + (2 - f) * 3, 'w');
      P.outline();
    } },

    cross: { w: 13, h: 13, frames: 2, proto: { name: 'Cruz', pal: 'bug', uses: 'Garra Dragón, Tajo Umbrío' }, gen(P, f) {
      const s = f ? 0.6 : 0;
      P.line(1 - s, 1 - s, 11 + s, 11 + s, 'w', 1, 'l');
      P.line(11 + s, 1 - s, 1 - s, 11 + s, 'w', 1, 'l');
      P.set(6, 6, 'w');
      if (f) { P.set(5, 5, 'l'); P.set(7, 7, 'l'); P.set(7, 5, 'l'); P.set(5, 7, 'l'); }
      P.outline();
    } },

    eye: { w: 13, h: 9, frames: 3, proto: { name: 'Olho', pal: 'ghost', uses: 'Pesadilla, Pulso Umbrío, Tinieblas' }, gen(P, f) {
      if (f === 2) {
        for (let x = 2; x <= 10; x++) P.set(x, 4, 'm');
        P.set(1, 4, 'd'); P.set(11, 4, 'd');
        P.set(3, 3, 'l'); P.set(9, 5, 'l');
        P.outline();
        return;
      }
      P.fill((x, y) => {
        const dx = (x - 6) / 5.7, dy = (y - 4) / 2.7, e = dx * dx + dy * dy;
        if (e > 1) return null;
        return e > 0.7 ? 'm' : 'l';
      });
      const px = 6 + (f ? 1 : -1);
      P.fill((x, y) => Math.hypot(x - px, y - 4) < 1.7 ? 'd' : null);
      P.set(px, 3, 'w');
      P.outline();
    } },

    moon: { w: 13, h: 13, frames: 2, proto: { name: 'Lua', pal: 'fairy', uses: 'Luz Lunar, Fuerza Lunar, Pulso Umbrío' }, gen(P, f) {
      const ox = f ? 9.4 : 8.7;
      P.fill((x, y) => {
        const d = Math.hypot(x - 6, y - 6);
        const hole = Math.hypot(x - ox, y - 5.6);
        if (d > 5.3 || hole < 4.5) return null;
        if (d < 3.2) return 'w';
        return 'l';
      });
      P.outline();
    } },

    sun: { w: 15, h: 15, frames: 3, proto: { name: 'Sol', pal: 'fire', uses: 'Día Soleado, Rayo Solar, Sol Matinal' }, gen(P, f) {
      // 8 raios longos alternados com 8 curtos, girando devagar; disco com brilho deslocado.
      const rot = f * 0.13;
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8 + rot;
        const long = k % 2 === 0;
        const r0 = 3.9, r1 = long ? (f === 1 ? 7.1 : 6.5) : 4.9 + (f === 2 ? 0.4 : 0);
        P.line(7 + Math.cos(a) * r0, 7 + Math.sin(a) * r0, 7 + Math.cos(a) * r1, 7 + Math.sin(a) * r1, long ? 'l' : 'm');
        if (long) P.set(7 + Math.cos(a) * (r1 - 0.2), 7 + Math.sin(a) * (r1 - 0.2), 'w');
      }
      P.fill((x, y) => {
        const d = Math.hypot(x - 7, y - 7);
        if (d >= 3.7) return null;
        const lit = Math.hypot(x - 6.2, y - 6.2);
        return lit < 1.2 ? 'w' : d < 2.2 ? 'l' : d < 3.2 ? 'm' : 'd';
      });
      P.outline();
    } },

    gem: { w: 11, h: 13, frames: 2, proto: { name: 'Gema', pal: 'rock', uses: 'Joya de Luz, Poder Pasado, Foco Resplandor' }, gen(P, f) {
      P.fill((x, y) => {
        const cx = 5, top = 1, mid = 5, bot = 11;
        if (y < top || y > bot) return null;
        const half = y <= mid ? (y - top) / (mid - top) * 4.5 : (bot - y) / (bot - mid) * 4.5;
        const dx = Math.abs(x - cx);
        if (dx > half) return null;
        if (dx < 0.7 && y < mid - 0.5) return 'w';
        if (y === mid) return 'd';
        if (x < cx) return y < mid ? 'l' : 'm';
        return y < mid ? 'm' : 'd';
      });
      if (f) P.set(3, 3, 'w');
      P.outline();
    } },

    tornado: { w: 13, h: 15, frames: 3, proto: { name: 'Tornado', pal: 'flying', uses: 'Remolino, Torbellino, Tumba Arena' }, gen(P, f) {
      for (let y = 1; y <= 13; y++) {
        const t = (y - 1) / 12;
        const half = 4.6 - t * 3.4;
        const cx = 6 + Math.sin(t * 5.5 + f * 1.4) * 0.7;
        for (let x = 0; x < 13; x++) {
          const d = Math.abs(x - cx);
          if (d > half) continue;
          const rim = d > half - 0.9;
          P.set(x, y, rim ? 'm' : (d < 0.7 ? 'w' : 'l'));
        }
      }
      P.outline();
    } },

    petal: { w: 11, h: 11, spin: true, proto: { name: 'Pétala', pal: 'grass', uses: 'Danza Pétalo, Viento Feérico, Lluevehojas' }, gen(P) {
      P.fill((x, y) => {
        const dx = (x - 5) / 3.6, dy = (y - 6.2) / 5.4;
        if (dy > 0.15) return null;
        const e = dx * dx + dy * dy;
        if (e > 1) return null;
        if (y < 3) return 'w';
        if (Math.abs(x - 5) < 0.6) return 'd';
        return x < 5 ? 'l' : 'm';
      });
      P.set(5, 1, 'w');
      P.outline();
    } },

    bone: { w: 15, h: 7, spin: true, proto: { name: 'Osso', pal: 'ground', uses: 'Huesomerang, Ataque Óseo' }, gen(P) {
      for (let x = 3; x <= 11; x++) { P.set(x, 2, 'l'); P.set(x, 3, 'w'); P.set(x, 4, 'm'); }
      const knob = (cx) => {
        P.fill((x, y) => {
          if (Math.hypot(x - cx, y - 1.4) < 1.65 || Math.hypot(x - cx, y - 4.6) < 1.65) return x < cx ? 'l' : 'm';
          return null;
        });
      };
      knob(2); knob(12);
      P.outline();
    } },

    // Osso fantasma: haste gasta com rachaduras e pontas lascadas, meio translúcido (Hueso Sombra).
    ghostbone: { w: 17, h: 9, frames: 2, spin: true, gen(P, f) {
      for (let x = 3; x <= 13; x++) {
        P.set(x, 3, 'l'); P.set(x, 4, 'w'); P.set(x, 5, 'm');
        if ((x + f) % 5 === 0) P.set(x, 5, 'd');
      }
      const knob = (cx, chip) => {
        P.fill((x, y) => {
          const d1 = Math.hypot(x - cx, y - 2.7), d2 = Math.hypot(x - cx, y - 6.3);
          if (d1 < 1.9 || d2 < 1.9) return (d1 < 1.9 ? y < 3 : y > 5.5) ? 'l' : x < cx ? 'w' : 'm';
          return null;
        });
        if (chip) { P.set(cx + 1, 1, 'L'); P.set(cx, 7, 'L'); }
      };
      knob(2.5, false); knob(14.5, true);
      P.set(6, 3, 'd'); P.set(7, 4, 'd'); P.set(8, 5, 'd');
      P.set(11, 3, 'd'); P.set(11, 4, 'L'); P.set(5, 5, 'L');
      P.set(9, 3 + f, 'L'); P.set(1 + f, 4, 'L');
      P.outline();
    } },

    // ---------------- prototipos novos (2026-10-27) ----------------

    // Arco de chama em cometa: cabeça brilhante, corpo curvo que afina para trás com fagulhas. Vários em órbita fecham o anel.
    firearc: { w: 15, h: 11, frames: 3, dir: true, proto: { name: 'Anel de Fogo', pal: 'fire', uses: 'Giro Fuego (Fire Spin)' }, gen(P, f) {
      const cx = 11, cy = 5;
      for (let x = 0; x <= 12; x++) {
        const t = x / 12;                                             // 0 = ponta, 1 = cabeça
        const th = 0.3 + Math.pow(t, 0.8) * 2.5 + (H(x, f, 3) - 0.5) * 0.55;
        const yc = cy + 1.6 * (1 - t) * (1 - t) + Math.sin(x * 0.95 + f * 2.1) * 0.55 * (1 - t);   // curva leve
        for (let y = 0; y < P.h; y++) {
          const d = Math.abs(y - yc);
          if (d > th) continue;
          if (t < 0.25 && H(x + f * 2, y, 5) < 0.45) continue;
          const r = d / Math.max(th, 0.5);
          P.set(x + 1, y, r < 0.3 && t > 0.5 ? 'w' : r < 0.6 && t > 0.2 ? 'l' : r < 0.82 ? 'm' : 'd');
        }
      }
      P.fill((x, y) => {
        const d = Math.hypot(x - cx, (y - cy) * 1.1);
        return d < 1.1 ? 'w' : d < 2.1 ? 'l' : d < 3.2 && x >= cx - 1 ? 'm' : null;
      });
      P.set(2 + f, 1 + f, 'l'); P.set(4 - f, 9, 'm'); P.set(13, 2 + f, 'l');
      P.outline();
    } },

    // Jato de lança-chamas: bico branco-quente, miolo amarelo, bordas laranjas rasgadas, línguas e faíscas na ponta.
    flamejet: { w: 17, h: 13, frames: 3, dir: true, proto: { name: 'Lança-chamas', pal: 'fire', uses: 'Lanzallamas (Flamethrower)' }, gen(P, f) {
      const cy = 6;
      for (let x = 1; x <= 15; x++) {
        const t = (x - 1) / 14;                                       // 0 = bico, 1 = ponta larga
        const env = t < 0.82 ? (0.9 + t * 3.8) : (4.0 - (t - 0.82) * 11);
        const wave = Math.sin(x * 0.85 - f * 2.1) * (0.35 + t * 0.75);
        for (let y = 0; y < P.h; y++) {
          const dy = y - (cy + wave);
          const d = Math.abs(dy);
          const lick = Math.max(0, Math.sin(y * 2.3 + x * 0.6 - f * 2.4)) * t * 1.1;   // línguas nas bordas
          const edge = env + lick + (H(x, y + f * 3, 7) - 0.5) * (0.6 + t * 1.1);
          if (d > edge) continue;
          if (t > 0.7 && d > edge * 0.62 && H(x + f, y, 13) < 0.5) continue;
          const core = d / Math.max(0.8, edge);
          if (t < 0.5 && core < 0.4) P.set(x, y, 'w');
          else if (core < 0.3 && t < 0.8) P.set(x, y, 'w');
          else if (core < 0.58 && t < 0.9) P.set(x, y, 'l');
          else if (core < 0.84) P.set(x, y, 'm');
          else P.set(x, y, 'd');
        }
      }
      P.set(14 + (f % 2), 2 + f, 'l'); P.set(15 - (f % 2), 10 - f, 'm');
      P.set(16, 4 + f, 'w'); P.set(13 - f, 11, 'l'); P.set(12 + f, 1, 'm');
      P.outline();
    } },

    // Fogo brotando do chão: fissura incandescente, língua central alta e duas laterais, fagulhas subindo.
    groundfire: { w: 13, h: 15, frames: 3, proto: { name: 'Chama do Chão', pal: 'fire', uses: 'Rueda Fuego (Flame Wheel)' }, gen(P, f) {
      for (let y = 11; y <= 13; y++) {                                // fissura
        const hw = y === 12 ? 5.4 : 4.3;
        for (let x = 0; x < P.w; x++) {
          const dx = Math.abs(x - 6);
          if (dx > hw) continue;
          P.set(x, y, y === 12 && dx < 2.8 ? 'w' : y === 12 && dx < hw - 0.8 ? 'l' : dx < hw - 1.1 ? 'm' : 'd');
        }
      }
      const lick = (cx0, top, wid, ph) => {                           // uma língua de fogo
        for (let y = top; y <= 12; y++) {
          const u = (12 - y) / Math.max(1, 12 - top);                 // 0 base, 1 ponta
          const sway = Math.sin(u * 3.6 - f * 2.1 + ph) * (0.3 + u * 1.0);
          const half = Math.max(0.35, (1 - u * u * 0.95) * wid + Math.sin(u * 7 + f * 2 + ph) * 0.3);
          for (let x = 0; x < P.w; x++) {
            const d = Math.abs(x - (cx0 + sway));
            if (d > half) continue;
            if (u > 0.82 && H(x, y + f * 5, 19 + ph) < 0.4) continue;
            const r = d / half;
            P.set(x, y, r < 0.28 && u < 0.6 ? 'w' : r < 0.55 ? 'l' : r < 0.82 ? 'm' : 'd');
          }
        }
      };
      lick(3, 6 + (f % 2), 2.0, 1.7); lick(9.2, 5 + ((f + 1) % 2), 2.1, 3.1); lick(6, 1, 3.4, 0);
      P.set(3 + (f % 2), 1 + f, 'w'); P.set(9 - (f % 2), 2 + ((f + 1) % 2), 'l'); P.set(6 + f - 1, 0, 'm');
      P.outline();
    } },

    // Chama fatua: gota de fogo flutuante com cauda ondulante para cima, olhos escuros e miolo claro.
    wisp: { w: 11, h: 13, frames: 3, proto: { name: 'Chama Fatua', pal: 'fire', uses: 'Fuego Fatuo (Will-O-Wisp)' }, gen(P, f) {
      for (let y = 0; y < P.h; y++) {
        const u = (12 - y) / 12;                                      // 0 base, 1 ponta
        const sway = Math.sin(u * 5 - f * 2.1) * u * 1.5;
        const half = y >= 6 ? Math.sqrt(Math.max(0, 1 - Math.pow((y - 8.2) / 4.6, 2))) * 4.4 : (1 - (6 - y) / 6.4) * 3.6;
        for (let x = 0; x < P.w; x++) {
          const d = Math.abs(x - 5 - sway);
          if (d > half + (H(x, y + f * 4, 7) - 0.5) * 0.5) continue;
          const lit = Math.hypot(x - 4.6 - sway * 0.5, y - 8.4);
          P.set(x, y, lit < 1.5 ? 'w' : lit < 2.8 ? 'l' : d < half * 0.75 ? 'm' : 'd');
        }
      }
      P.set(4, 8, 'o'); P.set(6, 8, 'o'); P.set(5, 10, 'd');         // rostinho
      P.set(1 + f, 3 + f, 'l'); P.set(9 - f, 2, 'm');
      P.outline();
    } },

    // Onda elemental: anel que nasce no centro e abre em 360°.
    // O desenho vivo (expansão + rastro do caminho) é G.VFX.drawPulse.
    pulse: { w: 17, h: 17, frames: 3, expand: true, proto: {
      name: 'Pulso', pal: 'psychic',
      uses: 'Novo tipo: onda 360° a partir do centro, dano em todo o caminho'
    }, gen(P, f) {
      const cx = 8, cy = 8;
      const R = 5.6 + f * 0.45;
      P.fill((x, y) => {
        const dx = x - cx, dy = y - cy;
        const d = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx);
        const wob = Math.sin(a * 5 + f * 1.3) * 0.55;
        const outer = R + wob;
        const inner = outer * 0.58;
        if (d > outer || d < inner) return null;
        const u = (d - inner) / Math.max(0.8, outer - inner);
        if (u > 0.72) return 'w';
        if (u > 0.4) return 'l';
        return 'm';
      });
      for (let k = 0; k < 10; k++) {
        const a = k / 10 * Math.PI * 2 + f * 0.15;
        const lobe = Math.pow(Math.max(0, Math.sin(a * 4.5 + 0.4)), 3);
        if (lobe < 0.25) continue;
        const r0 = R + 0.4;
        P.line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0,
               cx + Math.cos(a) * (r0 + lobe * 2.4), cy + Math.sin(a) * (r0 + lobe * 2.4), 'w');
      }
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2 + 0.3;
        P.set(cx + Math.cos(a) * (2.1 + (f % 2)), cy + Math.sin(a) * (2.1 + (f % 2)), k % 2 ? 'm' : 'd');
      }
      P.outline();
    } }
  };

  // ---------------- caché y dibujo ----------------

  const cache = new Map();

  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }

  /** Nombre de tipo, o un array de 5 hex (skin). */
  function colorsOf(pal) {
    if (Array.isArray(pal) && pal.length >= 5) return pal;
    return PAL[pal] || PAL.normal;
  }

  function sprite(shape, pal, frame = 0) {
    const S = SHAPES[shape] || SHAPES.ball;
    const f = (frame | 0) % (S.frames || 1);
    const key = Array.isArray(pal) ? pal.join('/') : pal;
    const k = shape + '|' + key + '|' + f;
    let cv = cache.get(k);
    if (cv) return cv;
    const P = grid(S.w, S.h);
    S.gen(P, f);
    cv = document.createElement('canvas');
    cv.width = S.w; cv.height = S.h;
    const c = cv.getContext('2d');
    const colors = colorsOf(pal);
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
      const ch = P.g[y][x];
      if (!ch) continue;
      c.fillStyle = ch === 'L' ? rgba(colors[3], 0.5) : colors[IDX[ch]];
      c.fillRect(x, y, 1, 1);
    }
    cache.set(k, cv);
    return cv;
  }

  /** Dibuja centrado en (x, y). opts: angle, scale (1 = píxel de juego), frame, alpha. */
  function draw(ctx, shape, pal, x, y, o = {}) {
    const S = SHAPES[shape] || SHAPES.ball;
    const cv = sprite(shape, pal, o.frame || 0);
    if (!cv || !cv.width || !cv.height) return;
    const k = PX * (o.scale || 1);
    ctx.save();
    try {
      if (o.alpha != null && o.alpha < 1) ctx.globalAlpha *= o.alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(x), Math.round(y));
      let a = o.angle || 0;
      if (a) {
        a = Math.round(a / (Math.PI / 8)) * (Math.PI / 8);          // 16 direcciones: menos parpadeo
        ctx.rotate(a);
      }
      ctx.drawImage(cv, -S.w * k / 2, -S.h * k / 2, S.w * k, S.h * k);
    } catch (e) { /* un VFX no tumba el fotograma */ }
    finally { ctx.restore(); }
  }

  function isDir(shape) { return !!(SHAPES[shape] && SHAPES[shape].dir); }
  function spins(shape) { return !!(SHAPES[shape] && SHAPES[shape].spin); }
  function frames(shape) { return (SHAPES[shape] && SHAPES[shape].frames) || 1; }

  /** Onda elemental em 360°. t em [0,1] é um ciclo: a frente sai do centro
   *  até maxR (px de tela) e o miolo fica marcado — o caminho que deu dano. */
  function drawPulse(ctx, pal, x, y, t, maxR, opt) {
    const colors = colorsOf(pal);
    const px = PX;
    const baseA = ctx.globalAlpha;
    const mulA = v => baseA * v;
    opt = opt || {};
    let grow, fade;
    if (opt.directGrow) {
      grow = G.U.clamp(t, 0, 1);
      fade = opt.fade != null ? opt.fade : 1;
    } else {
      t = ((t % 1) + 1) % 1;
      const GROW = 0.68, FADE = 0.84;
      if (t < GROW) {
        const u = t / GROW;
        grow = 1 - Math.pow(1 - u, 2.35);
        fade = 1;
      } else if (t < FADE) {
        grow = 1;
        fade = 1;
      } else {
        grow = 1;
        fade = 1 - (t - FADE) / (1 - FADE);
      }
    }
    if (fade <= 0.02 || !(maxR > 0)) return;
    const R = grow * maxR;
    const fr = ((opt.animT != null ? opt.animT : t) * 14) | 0;
    const snap = (v) => Math.round(v / px) * px;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (grow > 0.04 && grow < 0.97 && R >= px * 4) {
      ctx.globalAlpha = mulA(fade * 0.22);
      ctx.fillStyle = colors[3];
      const ringR = R;
      const n = Math.max(12, Math.ceil(ringR * 6.2832 / (px * 3)));
      for (let i = 0; i < n; i++) {
        if (i % 2) continue;
        const ang = i / n * Math.PI * 2;
        ctx.fillRect(snap(x + Math.cos(ang) * ringR), snap(y + Math.sin(ang) * ringR), px, px);
      }
    }

    if (R >= px * 2) {
      const reach = R + px * 5;
      const x0 = snap(x - reach), y0 = snap(y - reach);
      const x1 = snap(x + reach), y1 = snap(y + reach);
      for (let py = y0; py <= y1; py += px) {
        for (let qx = x0; qx <= x1; qx += px) {
          const dx = qx + px * 0.5 - x, dy = py + px * 0.5 - y;
          const d = Math.hypot(dx, dy);
          if (d > reach || d < px) continue;
          const ang = Math.atan2(dy, dx);
          const wob = Math.sin(ang * 5 + fr * 0.85) * px * 1.15 + Math.sin(ang * 11 - fr * 0.5) * px * 0.5;
          const outer = R + wob * Math.min(1, R / (px * 8));
          // No jogo a área é a distância da frente. A espessura do anel fica fixa.
          const band = opt.directGrow ? px * 7 : outer * 0.44;
          const inner = Math.max(px * 1.5, outer - band + Math.sin(ang * 7 + fr * 0.6) * px * 0.65);

          if (d <= outer + px * 0.55 && d >= inner) {
            const u = (d - inner) / Math.max(px, outer - inner);
            const cell = H((qx / px) | 0, (py / px) | 0, 5);
            if (u < 0.62 && cell < 0.07) continue;
            let col = colors[1];
            if (d > outer || u < 0.12) col = colors[0];
            else if (u > 0.78 || (u > 0.4 && cell > 0.93)) col = colors[4];
            else if (u > 0.5) col = colors[3];
            else if (u > 0.22) col = colors[2];
            ctx.globalAlpha = mulA(fade);
            ctx.fillStyle = col;
            ctx.fillRect(qx, py, px, px);
            continue;
          }

          const lobe = Math.pow(Math.max(0, Math.sin(ang * 4.5 + 0.4)), 3);
          const spike = lobe * px * 4.2;
          if (spike > px && d > outer && d < outer + spike) {
            const su = (d - outer) / spike;
            ctx.globalAlpha = mulA(fade * (1 - su * 0.65));
            ctx.fillStyle = su < 0.45 ? colors[4] : colors[3];
            ctx.fillRect(qx, py, px, px);
            continue;
          }

          if (!opt.directGrow && d < inner - px * 0.4 && d > px * 2) {
            const nse = H((qx / px) | 0, (py / px) | 0, 11);
            const dens = 0.05 + 0.30 * (d / Math.max(outer, 1));
            const echo = Math.abs((d % (px * 6)) - px * 1.2) < px * 0.75;
            if (nse < dens || (echo && nse > 0.55)) {
              ctx.globalAlpha = mulA(fade * (echo ? 0.5 : 0.26 + 0.42 * (d / outer)));
              ctx.fillStyle = nse < dens * 0.4 ? colors[2] : colors[1];
              ctx.fillRect(qx, py, px, px);
            }
          }
        }
      }
    }

    if (grow < 0.2) {
      const a0 = 1 - grow / 0.2;
      const s = px * (2 + (1 - a0) * 3);
      ctx.globalAlpha = mulA(fade * a0);
      ctx.fillStyle = colors[4];
      ctx.fillRect(snap(x) - s, snap(y) - px, s * 2, px * 2);
      ctx.fillRect(snap(x) - px, snap(y) - s, px * 2, s * 2);
      ctx.globalAlpha = mulA(fade * Math.min(1, a0 + 0.35));
      ctx.fillStyle = colors[3];
      ctx.fillRect(snap(x) - px, snap(y) - px, px * 2, px * 2);
    }

    ctx.restore();
  }

  // ---------------- cómo se ve cada movimiento ----------------
  //   proj: forma del proyectil (también novas y orbes)
  //   beam: forma que viaja por el rayo ('lightning' = zigzag)
  //   melee: extra del golpe (impact, jaws, claw, vine, feather)
  //   aura / buff: partícula que acompaña
  //   pal: paleta si no es la del tipo · trail: partículas de estela

  const MOVE = {
    'quick-attack':  { proj: 'streak' },
    'ember':         { proj: 'fire', trail: 'ember' },
    'heat-wave':     { pulse: true },
    'fire-spin':     { proj: 'firearc', trail: 'ember' },
    'flamethrower':  { proj: 'flamejet', beam: 'flamejet', trail: 'ember' },
    'water-gun':     { proj: 'drop', trail: 'drip' },
    'bubble':        { proj: 'bubble' },
    'hydro-pump':    { beam: 'hydro', proj: 'wave', life: 0.36 },
    'aqua-ring':     { buff: 'bubble' },
    'wish':          { buff: 'heart' },
    'morning-sun':   { buff: 'sun' },
    'roost':         { buff: 'heart' },
    'shore-up':      { buff: 'rock' },
    'moonlight':     { buff: 'moon', pal: 'fairy' },
    'sunny-day':     { buff: 'sun' },
    'rain-dance':    { buff: 'bubble', rain: true },
    'snowscape':     { buff: 'star', pal: 'ice' },
    'sandstorm':     { buff: 'rock' },
    'vine-whip':     { melee: 'vine' },
    'razor-leaf':    { proj: 'leafblade' },
    'leaf-storm':    { aura: 'leafstorm' },
    'leaf-tornado':  { proj: 'tornado' },
    'bullet-seed':   { proj: 'bseed' },
    'trailblaze':    { proj: 'grassdash', melee: 'vine' },
    'giga-drain':    { aura: 'heart', inward: true },
    'thunder-shock': { proj: 'bolt', trail: 'spark' },
    'discharge':     { aura: 'bolt' },
    'thunderbolt':   { beam: 'lightning' },
    'confusion':     { proj: 'ring' },
    'psybeam':       { beam: 'ring' },
    'psychic':       { proj: 'ring' },
    'sludge':        { proj: 'blob', trail: 'bubbles' },
    'poison-sting':  { proj: 'needle' },
    'toxic':         { aura: 'bubble', rise: true },
    'mud-shot':      { proj: 'blob', trail: 'dirt' },
    'bulldoze':      { aura: 'rock', rise: true },
    'gust':          { proj: 'wind' },
    'wing-attack':   { melee: 'feather' },
    'tackle':        { melee: 'impact' },
    'body-slam':     { melee: 'impact' },
    'hyper-voice':   { proj: 'note' },
    'bug-bite':      { melee: 'mandible' },
    'string-shot':   { proj: 'web' },
    'bug-buzz':      { aura: 'buzz' },
    'rock-throw':    { proj: 'rock', trail: 'dirt' },
    'rock-slide':    { proj: 'rock', trail: 'dirt' },
    'ice-beam':      { beam: 'shard' },
    'powder-snow':   { aura: 'star' },
    'karate-chop':   { melee: 'impact' },
    'aura-sphere':   { proj: 'ball', pal: 'aura', trail: 'spark' },
    'lick':          { melee: 'tongue' },
    'shadow-ball':   { proj: 'shadow', trail: 'wisp' },
    'fairy-wind':    { proj: 'petal' },
    'dazzling-gleam': { aura: 'star' },
    'metal-claw':    { melee: 'steelclaw', pal: 'steel' },                 // FX.steelClaw (vfx-steel.js)
    'flash-cannon':  { beam: 'steelbeam', proj: 'steelbeam', pal: 'steel' }, // BEAM_DRAW.steelbeam
    'bite':          { melee: 'jaws' },
    'dark-pulse':    { proj: 'eye' },
    'night-shade':   { aura: 'eye', rise: true },
    'swords-dance':  { buff: 'arrow', pal: 'fighting' },
    'work-up':       { buff: 'arrow', pal: 'normal' },
    'defense-curl':  { buff: 'arrow', pal: 'steel' },
    'belly-drum':    { buff: 'arrow', pal: 'fighting' },
    'nasty-plot':    { buff: 'arrow', pal: 'dark' },
    'tailwind':      { buff: 'arrow', pal: 'flying' },
    'rock-polish':   { buff: 'arrow', pal: 'rock' },
    'shift-gear':    { buff: 'gear', pal: 'steel' },                   // FX.shiftGear, não a seta
    'iron-defense':  { buff: 'plate', pal: 'steel' },                 // FX.ironPlates, não a seta
    'acid-armor':    { buff: 'arrow', pal: 'poison' },
    'bonemerang':    { proj: 'bone' },
    'psycho-cut':    { proj: 'crescent' },
    'spikes':        { proj: 'star' },
    'toxic-spikes':  { proj: 'star' },
    'hail':          { proj: 'cube' },
    'meteor-mash':   { proj: 'knuckle', trail: 'spark', pal: 'steel' }, // punho de aço, não o cometa
    'will-o-wisp':   { proj: 'wisp', shot: 'fire', trail: 'ember' },   // proj = corpo da torreta; shot = o que ela dispara
    'substitute':    { proj: 'star' },
    'aerial-ace':    { proj: 'wind' },
    'flame-wheel':   { proj: 'groundfire', aura: 'groundfire' },
    'bubble-beam':   { proj: 'bubblejet', beam: 'bubblejet', trail: 'drip' },
    'aqua-cutter':   { melee: 'blade' },
    'bouncy-bubble': { proj: 'bigbubble', pop: true },
    'water-shuriken': { proj: 'shuriken', trail: 'drip' },
    'hex':           { beam: 'shadow', proj: 'shadow' },
    'hyper-beam':    { beam: 'comet', proj: 'comet' },
    'rapid-spin':    { melee: 'impact' },
    'flame-charge':  { proj: 'fire', trail: 'ember' },
    'whirlpool':     { proj: 'drop', whirl: true },
    'seed-bomb':     { proj: 'seed', pal: 'ground' },
    'energy-ball':   { proj: 'ball', trail: 'spark' },
    'solar-beam':    { beam: 'sunbeam', proj: 'sun' },
    'thunder-wave':  { proj: 'pillar', trail: 'spark' },
    'electro-ball':  { proj: 'bolt', trail: 'spark' },
    'extrasensory':  { proj: 'ring' },
    'mist-ball':     { proj: 'ring', trail: 'wisp' },
    'acid-spray':    { proj: 'blob', trail: 'bubbles' },
    'sand-tomb':     { proj: 'tornado', trail: 'dirt' },
    'magnitude':     { proj: 'rock', trail: 'dirt' },
    'whirlwind':     { proj: 'tornado' },
    'air-slash':     { proj: 'crescent' },
    'signal-beam':   { beam: 'signal' },
    'pin-missile':   { proj: 'needle' },
    'megahorn':      { melee: 'horn' },
    'twinneedle':    { melee: 'sting' },
    'u-turn':        { proj: 'needle' },
    'rock-tomb':     { proj: 'rock', trail: 'dirt' },
    'ancient-power': { proj: 'gem' },
    'power-gem':     { proj: 'gem', trail: 'spark' },
    'ice-shard':     { proj: 'shard' },
    'freeze-dry':    { proj: 'cube' },
    'rolling-kick':  { melee: 'impact' },
    'vacuum-wave':   { proj: 'ring', pal: 'aura' },
    'dynamic-punch': { proj: 'impact' },
    'shadow-sneak':  { proj: 'creep', rise: true },
    'ominous-wind':  { proj: 'shadow', trail: 'wisp' },
    'last-respects': { proj: 'shadow', melee: 'tongue' },
    'shadow-bone':   { proj: 'ghostbone', trail: 'wisp' },
    'spectral-thief': { proj: 'creep' },
    // Dragão (vfx-dragon.js; sem `pal`: vale a do golpe/skin Éter)
    'dragon-rage':   { beam: 'dragonflame', proj: 'scale' },                 // BEAM_DRAW.dragonflame; FX.dragonFork na evo
    'dragon-breath': { proj: 'dbreath', trail: 'spark' },                    // forma dbreath; FX.dragonEmber na cortina
    'dragon-claw':   { melee: 'dragonclaw' },                                 // FX.dragonClaw (vis.crit = branco + escamas)
    'outrage':       { melee: 'rampage' },                                    // FX.rampage / dizzy / dragonRoar
    'dragon-dance':  { buff: 'dflame' },                                      // espiral de chama + escamas (fx.sp 'dflame')
    'clangorous-soul': { buff: 'sring' },                                     // anel de escamas (fx.sp 'sring')
    'draco-meteor':  { proj: 'dracocomet', trail: 'spark' },                  // forma dracocomet; FX.dracoComet / dracoShard
    'dragon-pulse':  { proj: 'dbreath', trail: 'spark' },                     // PROJ_DRAW['dragon-pulse']
    'dragon-tail':   { melee: 'dragontail' },                                 // FX.dragonTail
    'scale-shot':    { proj: 'scale', trail: 'spark' },                       // forma scale (gira)
    'spacial-rend':  { proj: 'star' },                                        // FX.spaceRift desenha a fenda
    'draining-kiss': { proj: 'heart' },
    'play-rough':    { melee: 'impact' },
    'disarming-voice': { proj: 'note' },
    'mirror-shot':   { proj: 'shard', trail: 'spark', pal: 'steel' },  // PROJ_DRAW: losango; shard segue sem Área
    'gyro-ball':     { melee: 'gyroball', pal: 'steel' },             // FX.gyroBall
    'steel-spikes':  { proj: 'spur', pal: 'steel' },                  // 4 pontas; spur não ganha Área
    'iron-head':     { proj: 'helm', melee: 'ironhead', pal: 'steel' }, // bloco no traço; FX.ironHead
    'magnet-bomb':   { proj: 'magnet', pal: 'steel' },                // PROJ_DRAW: esfera com U + limalha
    'sucker-punch':  { proj: 'crescent' },
    'night-slash':   { melee: 'cross' }
  };

  const TYPE_SHAPE = {
    fire: 'fire', water: 'drop', grass: 'leaf', electric: 'bolt', psychic: 'ring', ice: 'shard',
    fighting: 'ball', poison: 'blob', ground: 'blob', flying: 'wind', bug: 'needle', rock: 'rock',
    ghost: 'shadow', dragon: 'fire', dark: 'crescent', steel: 'shard', fairy: 'star', normal: 'star'
  };

  function forMove(m) {
    const v = MOVE[m.id] || {};
    return Object.assign({ pal: m.type, proj: TYPE_SHAPE[m.type] || 'ball' }, v, { pal: v.pal || m.type });
  }

  /** Proyectiles pequeños: el golpe que se dibuja así no gana Área. */
  const NO_AREA_SHAPES = new Set([
    'bone', 'fire', 'drop', 'bubble', 'leaf', 'shard', 'bolt', 'rock',
    'blob', 'needle', 'star', 'streak', 'shuriken', 'ghostbone', 'leafblade', 'bseed', 'nodraw',
    'spur', 'scale', 'dbreath', 'earthspike', 'stake', 'grain'
  ]);

  /** Forma del ataque en sí. Buffs no cuentan (son mejoras, no el golpe). */
  function attackShape(m) {
    if (!m || m.kind === 'buff' || m.kind === 'sweep') return null;
    const v = MOVE[m.id] || {};
    const fallback = TYPE_SHAPE[m.type] || 'ball';
    if (m.kind === 'pulse' || v.pulse) return 'pulse';
    if (m.kind === 'beam' || m.kind === 'jet' || m.kind === 'charge' || m.kind === 'chain') return v.beam || v.proj || fallback;
    if (m.kind === 'gust') return null;
    if (m.kind === 'sting') return (MOVE[m.id] && MOVE[m.id].melee) || 'sting';
    if (m.kind === 'melee' || m.kind === 'spin') return v.melee || null;
    if (m.kind === 'aura') return v.aura || fallback;
    if (m.kind === 'dash') return v.proj || v.melee || 'streak';
    return v.proj || fallback;
  }

  function skipsArea(m) {
    const shape = attackShape(m);
    return !!(shape && NO_AREA_SHAPES.has(shape));
  }
  function forType(type) { return { proj: TYPE_SHAPE[type] || 'ball', pal: PAL[type] ? type : 'normal' }; }

  /** Formas nuevas (validación en tools/vfx-preview.html / docs/vfx-prototipos.md). */
  function prototypes() {
    return Object.entries(SHAPES)
      .filter(([, S]) => S.proto)
      .map(([id, S]) => ({
        id, name: S.proto.name, pal: S.proto.pal, uses: S.proto.uses,
        w: S.w, h: S.h, frames: S.frames || 1, dir: !!S.dir, spin: !!S.spin,
        expand: !!S.expand
      }));
  }

  // Células de pixel-art: Map de chave NUMÉRICA -> rank (antes: string "gx,gy", que alocava e
  // fazia slice/parse por célula por quadro; com dezenas de inimigos com status era o maior custo
  // do desenho). Mesmo resultado: cada célula é única, então a ordem de pintura não importa.
  const CELL_H = 524288, CELL_M = 1048576;            // desloca para positivo; M = 2^20
  const CELL_ADD = [];                                 // reutilizado pelo cellOutline
  function cellPut(cells, x, y, rank) {
    const k = (Math.round(x / PX) + CELL_H) * CELL_M + (Math.round(y / PX) + CELL_H);
    if ((cells.get(k) || 0) < rank) cells.set(k, rank);
  }
  function cellOutline(cells) {
    const add = CELL_ADD;
    add.length = 0;
    for (const k of cells.keys()) {
      if (!cells.has(k + CELL_M)) add.push(k + CELL_M);
      if (!cells.has(k - CELL_M)) add.push(k - CELL_M);
      if (!cells.has(k + 1)) add.push(k + 1);
      if (!cells.has(k - 1)) add.push(k - 1);
    }
    for (let i = 0; i < add.length; i++) if (!cells.has(add[i])) cells.set(add[i], 1);
    add.length = 0;
  }
  /** Paleta de skin (array de 5 hex) ou undefined → paintCells cai no amarelo elétrico. */
  const skinCols = pal => (Array.isArray(pal) && pal.length >= 5 ? pal : undefined);
  function paintCells(ctx, cells, alpha, pal) {
    const cols = pal || PAL.electric;
    ctx.save();
    if (alpha != null && alpha < 1) ctx.globalAlpha *= alpha;
    // Uma passada por rank: o fillStyle só muda 5 vezes (antes, uma por célula).
    // Cada rank vira um único caminho (rect*N + fill): bem menos chamadas ao canvas que um fillRect por célula.
    for (let rank = 1; rank <= 5; rank++) {
      let set = false;
      for (const [k, r] of cells) {
        if (r !== rank) continue;
        if (!set) { ctx.fillStyle = cols[rank - 1]; ctx.beginPath(); set = true; }
        const gx = Math.floor(k / CELL_M);
        ctx.rect((gx - CELL_H) * PX, (k - gx * CELL_M - CELL_H) * PX, PX, PX);
      }
      if (set) ctx.fill();
    }
    ctx.restore();
  }
  function strokeWorld(cells, pts, thick) {
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      const dx = B[0] - A[0], dy = B[1] - A[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const n = Math.max(1, Math.round(len / PX));
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        const x = A[0] + dx * t, y = A[1] + dy * t;
        if (thick) {
          cellPut(cells, x + nx * PX, y + ny * PX, 3);
          cellPut(cells, x - nx * PX, y - ny * PX, 3);
        }
        cellPut(cells, x, y, s % 3 === 0 ? 5 : 4);
      }
    }
  }
  function jagWorld(x0, y0, x1, y1, seed, amp) {
    const dx = x1 - x0, dy = y1 - y0;
    const ang = Math.atan2(dy, dx);
    const px = -Math.sin(ang), py = Math.cos(ang);
    const pts = [[x0, y0]];
    let sign = G.U.hash(0, seed, 1) < 0.5 ? -1 : 1;
    const n = Math.hypot(dx, dy) > 70 ? 5 : 4;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const off = sign * amp * (0.45 + G.U.hash(i, seed, 2)) * Math.sin(Math.PI * t);
      pts.push([x0 + dx * t + px * off, y0 + dy * t + py * off]);
      sign = -sign;
    }
    pts.push([x1, y1]);
    return pts;
  }

  /** Raio angular entre dois pontos. spread < 1 aperta os galhos (Onda Trueno). */
  function drawArcBolt(ctx, x0, y0, x1, y1, seed, frame, spread, alpha, pal) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    if (len < PX * 2) return;
    const amp = Math.min(14, 4 + len * 0.06) * (spread == null ? 1 : spread);
    const uy = dy / len;
    const cells = new Map();
    const main = jagWorld(x0, y0, x1, y1, seed, amp);
    const pxn = -uy, pyn = dx / len;
    for (let i = 1; i < main.length - 1; i++) {
      const j = (G.U.hash(i, frame, seed) - 0.5) * PX * 2;
      main[i][0] += pxn * j;
      main[i][1] += pyn * j;
    }
    const core = (pts, body) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const A = pts[i], B = pts[i + 1];
        const sx = B[0] - A[0], sy = B[1] - A[1];
        const sl = Math.hypot(sx, sy) || 1;
        const nx = -sy / sl, ny = sx / sl;
        const steps = Math.max(1, Math.round(sl / PX));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const x = A[0] + sx * t, y = A[1] + sy * t;
          cellPut(cells, x, y, s % 2 === 0 ? 5 : 4);
          if (body && i < pts.length - 2) cellPut(cells, x + nx * PX, y + ny * PX, 3);
        }
      }
    };
    core(main, len > 48);
    if (len >= 48) {
      const fork = main[Math.min(2, main.length - 2)];
      const ang = Math.atan2(dy, dx);
      const side = G.U.hash(3, seed, 4) < 0.5 ? 1 : -1;
      const fl = Math.min(16, len * 0.2);
      core(jagWorld(
        fork[0], fork[1],
        fork[0] + Math.cos(ang + side * 0.9) * fl,
        fork[1] + Math.sin(ang + side * 0.9) * fl,
        seed + 9, amp * 0.4
      ), false);
    }
    if (len >= 40) cellOutline(cells);
    paintCells(ctx, cells, alpha, skinCols(pal));
  }

  /** Descarga de céu: canal branco-azul, galhos em ângulo agudo, clarão no chão.
   *  A forma segura dois quadros e depois salta — raio de verdade, não um zigue-zague. */
  const SKY_PAL = ['#06101c', '#1c3c78', '#7eb6ff', '#e4f2ff', '#ffffff'];

  function skyDisplace(x0, y0, x1, y1, seed, amp, depth, out) {
    if (depth <= 0 || Math.hypot(x1 - x0, y1 - y0) < PX * 4) {
      out.push([x1, y1]);
      return;
    }
    const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const h = (G.U.hash(seed, depth, out.length + 3) - 0.5) * 2 * amp;
    const qx = mx + nx * h, qy = my + ny * h;
    skyDisplace(x0, y0, qx, qy, seed + 101, amp * 0.55, depth - 1, out);
    skyDisplace(qx, qy, x1, y1, seed + 307, amp * 0.55, depth - 1, out);
  }

  function skyJag(x0, y0, x1, y1, seed, amp) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const depth = Math.max(4, Math.min(7, Math.round(Math.log2(len / 11))));
    const out = [[x0, y0]];
    skyDisplace(x0, y0, x1, y1, seed | 0, amp, depth, out);
    return out;
  }

  function strokeSky(cells, pts, thick) {
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      const dx = B[0] - A[0], dy = B[1] - A[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const steps = Math.max(1, Math.round(len / PX));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = A[0] + dx * t, y = A[1] + dy * t;
        const hot = ((s + i * 3) % 4) !== 0;
        if (thick) {
          cellPut(cells, x + nx * PX * 3, y + ny * PX * 3, 2);
          cellPut(cells, x - nx * PX * 3, y - ny * PX * 3, 2);
          cellPut(cells, x + nx * PX * 2, y + ny * PX * 2, 2);
          cellPut(cells, x - nx * PX * 2, y - ny * PX * 2, 2);
          cellPut(cells, x + nx * PX, y + ny * PX, 3);
          cellPut(cells, x - nx * PX, y - ny * PX, 3);
        } else {
          cellPut(cells, x + nx * PX, y + ny * PX, 2);
          cellPut(cells, x - nx * PX, y - ny * PX, 2);
        }
        cellPut(cells, x, y, hot ? 5 : 4);
      }
    }
  }

  function skyFork(from, ang, len, seed, amp) {
    const bend = (G.U.hash(seed, 1, 3) - 0.5) * 0.35;
    return skyJag(
      from[0], from[1],
      from[0] + Math.cos(ang + bend) * len,
      from[1] + Math.sin(ang + bend) * len,
      seed, amp
    );
  }

  /** Polilinha de poucas quinas: o raio dobra em ângulos, não vira um tubo. */
  function yellowPath(x0, y0, x1, y1, seed, amp) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const px = -Math.sin(ang), py = Math.cos(ang);
    const n = len < 48 ? 3 : Math.max(5, Math.min(14, Math.round(len / 40)));
    const pts = [[x0, y0]];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const env = Math.sin(Math.PI * t);
      const kick = (G.U.hash(i, seed, 2) - 0.5) * 2 * amp * (0.65 + G.U.hash(i, seed, 4));
      pts.push([x0 + dx * t + px * kick * env, y0 + dy * t + py * kick * env]);
    }
    pts.push([x1, y1]);
    return pts;
  }

  /** Núcleo branco fino e borda amarela quebrada. */
  function strokeBolt(cells, pts) {
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      const dx = B[0] - A[0], dy = B[1] - A[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const steps = Math.max(1, Math.round(len / PX));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = A[0] + dx * t, y = A[1] + dy * t;
        const side = (i + (s >> 1)) % 2 ? 1 : -1;
        if (s % 2 === 0) cellPut(cells, x + nx * PX * side, y + ny * PX * side, 3);
        cellPut(cells, x, y, s % 3 === 0 ? 4 : 5);
      }
    }
  }

  /** Raio amarelo do Thundershock: quinas, galhos curtos, sem corpo de laser. */
  function drawYellowBolt(ctx, x0, y0, x1, y1, shape, len, ang, alpha, ampOverride) {
    const amp = ampOverride != null ? ampOverride : Math.min(64, Math.max(16, len * 0.1));
    const cells = new Map();
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    const tip = amp < 10 ? 8 : (len > 280 ? 42 : 18);
    const glow = ctx.createRadialGradient(x1, y1, 1, x1, y1, tip);
    glow.addColorStop(0, 'rgba(255,255,210,0.9)');
    glow.addColorStop(0.5, 'rgba(255,200,30,0.35)');
    glow.addColorStop(1, 'rgba(255,160,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x1, y1, tip, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    const main = yellowPath(x0, y0, x1, y1, shape, amp);
    strokeBolt(cells, main);
    if (len >= 48) [0.28, 0.55, 0.78].forEach((t, n) => {
      const idx = Math.min(main.length - 2, Math.max(1, Math.round(t * (main.length - 1))));
      const from = main[idx];
      const side = G.U.hash(n, shape, 5) < 0.5 ? 1 : -1;
      const spread = 0.7 + G.U.hash(n, shape, 6) * 0.45;
      const fl = Math.min(36, 14 + len * 0.06);
      const tipA = ang + side * spread;
      strokeBolt(cells, yellowPath(
        from[0], from[1],
        from[0] + Math.cos(tipA) * fl, from[1] + Math.sin(tipA) * fl,
        shape + 40 + n * 11, amp * 0.45
      ));
    });
    paintCells(ctx, cells, alpha, PAL.electric);
  }

  function drawSkyBolt(ctx, x0, y0, x1, y1, seed, frame, alpha, opts) {
    opts = opts || {};
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    if (len < PX * 4) return;
    const shape = (seed | 0) + (((frame >> 1) * 97) | 0);
    if (opts.yellow) {
      drawYellowBolt(ctx, x0, y0, x1, y1, shape, len, Math.atan2(dy, dx), alpha == null ? 1 : alpha, opts.amp);
      return;
    }
    const amp = opts.amp != null ? opts.amp : Math.min(64, Math.max(14, len * 0.085));
    const ang = Math.atan2(dy, dx);
    const a = alpha == null ? 1 : alpha;
    const cells = new Map();
    const tipR = opts.straight ? 34 : 72;
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    const glow = ctx.createRadialGradient(x1, y1, 2, x1, y1, tipR);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.22, 'rgba(190,225,255,0.55)');
    glow.addColorStop(0.55, 'rgba(80,150,255,0.18)');
    glow.addColorStop(1, 'rgba(40,90,180,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(x1, y1 + (opts.straight ? 2 : 6), opts.straight ? 36 : 78, opts.straight ? 16 : 28, 0, 0, 6.2832);
    ctx.fill();
    if (!opts.straight) {
      const head = ctx.createRadialGradient(x0, y0, 2, x0, y0, 36);
      head.addColorStop(0, 'rgba(255,255,255,0.5)');
      head.addColorStop(1, 'rgba(140,190,255,0)');
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(x0, y0, 36, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
    const main = skyJag(x0, y0, x1, y1, shape, amp);
    strokeSky(cells, main, true);
    strokeSky(cells, skyJag(x0, y0, x1, y1, shape + 19, amp * 0.28), false);
    if (!opts.straight) [0.18, 0.34, 0.52, 0.7, 0.84].forEach((t, n) => {
      const idx = Math.min(main.length - 2, Math.max(1, Math.floor(t * (main.length - 1))));
      const from = main[idx];
      const side = G.U.hash(n, shape, 4) < 0.5 ? 1 : -1;
      const spread = 0.28 + G.U.hash(n, shape, 6) * 0.42;
      const fl = len * (0.08 + G.U.hash(n, shape, 8) * 0.16);
      const branch = skyFork(from, ang + side * spread, fl, shape + 40 + n * 17, amp * 0.34);
      strokeSky(cells, branch, fl > len * 0.16);
      if (n % 2 === 0 && branch.length > 5) {
        const bi = Math.max(1, Math.floor(branch.length * 0.42));
        const tw = skyFork(branch[bi], ang + side * (spread + 0.55), fl * 0.42, shape + 120 + n, amp * 0.18);
        strokeSky(cells, tw, false);
      }
    });
    if (opts.straight) {
      for (let n = 0; n < 4; n++) {
        const t = 0.22 + n * 0.18;
        const idx = Math.min(main.length - 2, Math.max(1, Math.floor(t * (main.length - 1))));
        const side = n % 2 ? 1 : -1;
        strokeSky(cells, skyFork(main[idx], ang + side * 1.2, 14 + (n % 2) * 10, shape + 40 + n * 9, 3), false);
      }
    } else for (let i = 0; i < 7; i++) {
      const sa = G.U.hash(i, shape, 11) * 6.2832;
      const sp = 8 + G.U.hash(i, shape, 12) * 26;
      strokeSky(cells, skyJag(
        x1, y1,
        x1 + Math.cos(sa) * sp, y1 + Math.sin(sa) * sp * 0.62,
        shape + 200 + i * 9, 3.5
      ), false);
    }
    paintCells(ctx, cells, a, SKY_PAL);
  }

  /** Esfera elétrica grande (Canhão Zap): núcleo branco, corona e chicotes. */
  function drawZapOrb(ctx, x, y, time, alpha) {
    const frame = Math.floor(time * 14);
    const RC = 15;
    const cells = new Map();
    const a = alpha == null ? 1 : alpha;
    ctx.save();
    ctx.globalAlpha = a * 0.55;
    const halo = ctx.createRadialGradient(x, y, RC, x, y, RC * PX * 2.4);
    halo.addColorStop(0, 'rgba(255,244,180,0.85)');
    halo.addColorStop(0.45, 'rgba(255,210,60,0.28)');
    halo.addColorStop(1, 'rgba(255,180,40,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, RC * PX * 2.4, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    for (let dy = -RC - 5; dy <= RC + 5; dy++) {
      for (let dx = -RC - 5; dx <= RC + 5; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > RC + 0.6) continue;
        const lit = Math.hypot(dx + 3.2, dy + 2.2);
        let rank = 2;
        if (d > RC - 0.2) rank = 1;
        else if (d > RC - 2.4) rank = 3;
        else if (lit < 2.6) rank = 5;
        else if (lit < RC * 0.42) rank = 4;
        if (rank >= 3 && G.U.hash(dx + 8, dy + 8, frame) < 0.16) rank = 5;
        cellPut(cells, x + dx * PX, y + dy * PX, rank);
      }
    }
    for (let i = 0; i < 7; i++) {
      const seed = (frame >> 1) + i * 19;
      const a0 = G.U.hash(i, seed, 4) * 6.2832;
      const reach = (RC + 4 + (i % 3) * 3) * PX;
      strokeSky(cells, skyJag(
        x + Math.cos(a0) * (RC - 4) * PX, y + Math.sin(a0) * (RC - 4) * PX,
        x + Math.cos(a0) * reach, y + Math.sin(a0) * reach,
        seed, 6 + (i % 2) * 4
      ), i % 3 === 0);
    }
    cellOutline(cells);
    paintCells(ctx, cells, a);
  }

  /** Língua de fogo: blocos curtos da paleta, miolo claro na boca, brasas subindo. */
  function drawFireTongue(ctx, x0, y0, x1, y1, seed, frame, alpha) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    if (len < PX * 4) return;
    const ang = Math.atan2(dy, dx);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const a = alpha == null ? 1 : alpha;
    const shape = (seed | 0) + (((frame >> 1) * 53) | 0);
    const cells = new Map();
    const steps = Math.max(4, Math.round(len / 10));
    ctx.save();
    ctx.globalAlpha = a * 0.32;
    const glow = ctx.createRadialGradient(x1, y1, 2, x1, y1, 26);
    glow.addColorStop(0, 'rgba(255,210,120,0.85)');
    glow.addColorStop(1, 'rgba(140,30,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x1, y1, 26, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + dx * t, y = y0 + dy * t;
      const nBlob = 3 + ((G.U.hash(i, shape, 1) * 3) | 0);
      for (let b = 0; b < nBlob; b++) {
        const off = (G.U.hash(i, shape, 2 + b) - 0.5) * 18;
        const s = 3 + ((G.U.hash(i, shape, 8 + b) * 4) | 0);
        const rank = t < 0.33 ? (b === 0 ? 5 : 4) : (t < 0.7 ? 3 : 2);
        const bx = x + nx * off, by = y + ny * off;
        for (let yy = 0; yy < s; yy += PX) for (let xx = 0; xx < s; xx += PX) {
          cellPut(cells, bx + xx, by + yy, rank);
        }
      }
      if (t < 0.33) {
        cellPut(cells, x, y, 5);
        cellPut(cells, x + PX, y, 5);
      }
      const edge = (G.U.hash(i, shape, 9) - 0.5) * 14;
      cellPut(cells, x + nx * (edge + 8), y + ny * (edge + 8), 1);
      for (let e = 0; e < 4; e++) {
        const drift = ((frame + e * 3) % 12) * PX;
        const ex = x + nx * ((G.U.hash(i, e, shape) - 0.5) * 16);
        const ey = y - drift - e * 2;
        cellPut(cells, ex, ey, e % 2 ? 4 : 3);
      }
    }
    paintCells(ctx, cells, a, PAL.fire);
  }

  // ======================== Fantasma: língua, chama do Infortunio, sombra rastejante ========================
  const easeIO = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
  const TONGUE_PAL = ['#3a0b24', '#8c1f4c', '#d94a7e', '#ff93b4', '#ffe6ee'];

  /** Lengüetazo: língua que chicoteia em arco. u 0..1 = vida; reach = alcance; a ponta atrasa (efeito de chicote). */
  function drawLick(ctx, x, y, angle, u, reach, alpha, arcW) {
    const a = alpha == null ? 1 : alpha;
    const arc = arcW || 2.2;
    x += Math.cos(angle) * 15; y += Math.sin(angle) * 15;                 // nasce na boca, na frente do Pokémon
    const L = reach * 1.25;
    const sweep = v => easeIO((v - 0.03) / 0.72);
    const ext = u < 0.2 ? 1 - Math.pow(1 - u / 0.2, 2) : u > 0.8 ? Math.max(0, 1 - (u - 0.8) / 0.2) : 1;
    const len = L * ext;
    if (len < PX * 4) return;
    const spine = (uu, s, ln) => {
      const th = angle - arc / 2 + arc * sweep(uu - s * 0.26) + Math.sin(s * 7 - uu * 22) * 0.07 * s;   // ponta atrasa = chicote
      return { x: x + Math.cos(th) * s * ln, y: y + Math.sin(th) * s * ln, th };
    };
    // Rastro em crescente: por onde a ponta passou, do lilás ao rosa, esmaecendo.
    const ghostCells = new Map();
    const t0 = Math.max(0.03, u - 0.34);
    for (let uu = t0; uu <= u; uu += 0.012) {
      const lk = L * (uu < 0.2 ? 1 - Math.pow(1 - uu / 0.2, 2) : 1);
      const rec = (uu - t0) / Math.max(0.01, u - t0);                    // 0 velho, 1 recente
      for (const sN of [1, 0.9, 0.8]) {
        const q = spine(uu, sN, lk);
        if (rec > 0.15 || sN === 1) cellPut(ghostCells, q.x, q.y, rec > 0.7 ? 4 : rec > 0.4 ? 3 : 2);
        if (sN === 1 && rec > 0.5) cellPut(ghostCells, q.x + Math.cos(q.th) * PX, q.y + Math.sin(q.th) * PX, 3);
      }
    }
    paintCells(ctx, ghostCells, a * 0.7, PAL.ghost);

    const cells = new Map();
    const n = Math.max(16, Math.round(len / (PX * 0.6)));
    for (let i = 0; i <= n; i++) {
      const sN = i / n;
      const c = spine(u, sN, len);
      const nx = -Math.sin(c.th), ny = Math.cos(c.th);
      const bulb = sN > 0.84 ? Math.sin((sN - 0.84) / 0.16 * Math.PI * 0.9) * 1.35 : 0;
      const hw = 1.6 + 2.8 * Math.pow(1 - sN, 0.75) + bulb * 1.3;
      for (let off = -hw; off <= hw + 0.01; off += 0.5) {
        const side = off / hw;
        let rank = 3;
        if (Math.abs(side) > 0.78) rank = 2;
        else if (side < -0.25) rank = 4;
        if (Math.abs(off) < 0.3 && sN > 0.08 && sN < 0.82 && (i & 1)) rank = 2;                    // sulco central
        if (side > 0.2 && side < 0.6 && (i % 4 === 0) && sN > 0.12 && sN < 0.8) rank = 4;          // papilas
        if (side < -0.35 && side > -0.75 && sN < 0.8 && (i % 3 === 0)) rank = 5;                  // brilho molhado
        cellPut(cells, c.x + nx * off * PX, c.y + ny * off * PX, rank);
      }
    }
    // Ponta: brilho e gotas de saliva voando
    const tip = spine(u, 1, len);
    cellPut(cells, tip.x, tip.y, 5);
    cellPut(cells, tip.x - Math.cos(tip.th) * PX, tip.y - Math.sin(tip.th) * PX, 5);
    cellOutline(cells);
    paintCells(ctx, cells, a, TONGUE_PAL);
    const drops = new Map();
    if (u > 0.12 && u < 0.88) {
      for (let k = 0; k < 5; k++) {
        const back = (k + 1) * PX * 2.6 + ((u * 40) % 3) * PX * 0.6;
        const side = (G.U.hash(k, 7, (u * 20) | 0) - 0.5) * PX * 6;
        const dx = tip.x + Math.cos(tip.th + 1.57) * (-back * 0.5 + side * 0.2) + Math.cos(tip.th) * back * 0.3 + Math.cos(tip.th + 1.57) * side;
        const dy = tip.y + Math.sin(tip.th + 1.57) * (-back * 0.5 + side * 0.2) + Math.sin(tip.th) * back * 0.3 + Math.sin(tip.th + 1.57) * side;
        cellPut(drops, dx, dy + k * PX * 0.5, k % 2 ? 4 : 5);
      }
    }
    paintCells(ctx, drops, a * 0.9, TONGUE_PAL);
  }

  /** Chama fantasma do Infortunio, brotando do chão sob o alvo. u 0..1. */
  function drawHexFlame(ctx, x, y, r, u, seed, alpha) {
    const a = alpha == null ? 1 : alpha;
    const fade = u > 0.7 ? Math.max(0, 1 - (u - 0.7) / 0.3) : 1;
    if (fade <= 0.02) return;
    const rise = easeIO(u / 0.3);
    const H = (36 + r * 1.5) * rise * (u > 0.7 ? 0.55 + 0.45 * fade : 1);
    const t = u * 0.9;
    const cells = new Map();
    const R0 = (r * 1.2 + 14) * easeIO(u / 0.18);

    // Brilho no chão e runa hexagonal
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= a * fade * 0.6;
    ctx.translate(x, y);
    ctx.scale(R0 * 1.25, R0 * 0.6);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(190,160,255,0.55)');
    g.addColorStop(0.6, 'rgba(110,70,220,0.22)');
    g.addColorStop(1, 'rgba(30,10,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill();
    ctx.restore();
    const rune = new Map();
    const spin = t * 1.4;
    for (let ring = 0; ring < 2; ring++) {
      const rr = R0 * (ring ? 0.62 : 1);
      const rot = spin * (ring ? -1 : 1);
      for (let k = 0; k < 6; k++) {
        const a0 = rot + k * 1.0472, a1 = a0 + 1.0472;
        const x0 = Math.cos(a0) * rr, y0 = Math.sin(a0) * rr * 0.5, x1 = Math.cos(a1) * rr, y1 = Math.sin(a1) * rr * 0.5;
        const m = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / PX));
        for (let i = 0; i <= m; i++) cellPut(rune, x + x0 + (x1 - x0) * i / m, y + y0 + (y1 - y0) * i / m, ring ? 3 : 4);
        cellPut(rune, x + x0, y + y0, 5);
      }
    }
    paintCells(ctx, rune, a * fade * 0.85, PAL.ghost);

    // Línguas de chama: central alta e quatro laterais menores
    const licks = [
      { dx: 0, h: 1, w: 1 }, { dx: -0.62, h: 0.56, w: 0.55 }, { dx: 0.6, h: 0.5, w: 0.5 },
      { dx: -0.28, h: 0.78, w: 0.7 }, { dx: 0.3, h: 0.72, w: 0.65 }
    ];
    const rowsMax = Math.floor(H / PX);
    for (const L of licks) {
      const rows = Math.floor(rowsMax * L.h);
      for (let k = 0; k <= rows; k++) {
        const v = k / Math.max(1, rows);
        const wob = 0.82 + 0.3 * G.U.hash(k, seed + ((L.dx * 10) | 0), (u * 26) | 0);
        const hw = ((r * 0.46 + 3) * L.w) * Math.pow(1 - v, 0.75) * wob;
        const sway = Math.sin(v * 5.2 + t * 14 + L.dx * 4 + seed) * PX * 2.4 * v;
        if (v > 0.82 && G.U.hash(k, seed, (u * 30) | 0) < 0.4) continue;
        for (let off = -hw; off <= hw; off += PX) {
          const ratio = Math.abs(off) / Math.max(PX, hw);
          const rank = ratio > 0.78 ? 2 : ratio > 0.5 ? 3 : ratio > 0.22 ? 4 : (v < 0.62 ? 5 : 4);
          cellPut(cells, x + L.dx * r * 1.1 + sway + off, y - k * PX, rank);
        }
      }
    }
    // Olhinhos sombrios na chama principal
    if (u > 0.22 && u < 0.78) {
      const ey = y - Math.floor(rowsMax * 0.42) * PX;
      for (const sx of [-2, 2]) { cellPut(cells, x + sx * PX, ey, 1); cellPut(cells, x + sx * PX, ey + PX, 1); }
      cellPut(cells, x, ey + PX * 3, 1);
    }
    // Almas subindo
    for (let i = 0; i < 6; i++) {
      const k = (u * 1.3 + i * 0.17) % 1;
      const ex = x + Math.sin(i * 2.3 + k * 4) * (r * 0.7 + 6);
      const ey = y - 6 - k * (H + 24);
      cellPut(cells, ex, ey, k < 0.5 ? 5 : 4);
      if (i % 2) cellPut(cells, ex, ey - PX, 4);
    }
    cellOutline(cells);
    paintCells(ctx, cells, a * fade, PAL.ghost);
  }

  /** Chama rasteira que corre pelo chão de um alvo ao próximo. */
  function drawHexSpread(ctx, x0, y0, x1, y1, u, alpha) {
    const a = alpha == null ? 1 : alpha;
    const head = easeIO(u / 0.78);
    const fade = u > 0.82 ? Math.max(0, 1 - (u - 0.82) / 0.18) : 1;
    if (fade <= 0.02) return;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(3, Math.round(dist / (PX * 3.2)));
    const cells = new Map();
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      if (s > head) break;
      const age = head - s;
      const px = x0 + (x1 - x0) * s, py = y0 + (y1 - y0) * s + Math.sin(s * 9 + u * 12) * PX * 0.8;
      const h = Math.round((5 + G.U.hash(i, 3, (u * 18) | 0) * 5) * Math.max(0.3, 1 - age * 1.3) + (head - s < 0.06 ? 4 : 0));
      for (let k = 0; k < h; k++) {
        const v = k / h;
        const hw = Math.max(0, (1 - v) * 1.6 - 0.15);
        for (let off = -hw; off <= hw; off += 1) {
          cellPut(cells, px + off * PX, py - k * PX, v > 0.7 ? 5 : v > 0.35 ? 4 : (Math.abs(off) > hw * 0.6 ? 2 : 3));
        }
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, a * fade, PAL.ghost);
  }

  /** Sombra rastejante rente ao chão (Sombra Vil): corpo achatado ondulando, tentáculos atrás e olhos. */
  function drawCreep(ctx, x, y, ang, t, alpha) {
    const a = alpha == null ? 1 : alpha;
    const ux = Math.cos(ang), uy = Math.sin(ang) * 0.55;
    const nx = -Math.sin(ang) * 0.5, ny = Math.cos(ang) * 0.55;
    const cells = new Map();
    const fr = (t * 14) | 0;
    const len = 11;
    for (let i = -len; i <= 3; i++) {
      const s = (i + len) / (len + 3);                                    // 0 cauda, 1 cabeça
      const hw = i > 0 ? Math.max(0, 2.2 - (i - 1) * 0.8) : 0.6 + s * 2.6 + Math.sin(i * 0.9 + t * 12) * 0.35;
      const wob = Math.sin(i * 0.7 - t * 13) * (1 - s) * 1.6;
      for (let off = -hw; off <= hw; off += 0.5) {
        const rank = off < -hw * 0.3 && s > 0.2 ? 4 : Math.abs(off) > hw - 0.6 ? 3 : 2;
        cellPut(cells, x + ux * i * PX + nx * (off + wob) * PX, y + uy * i * PX + ny * (off + wob) * PX, rank);
      }
    }
    // Tentáculos de sombra para trás
    for (let k = 0; k < 4; k++) {
      const side = (k - 1.5) * 1.1;
      for (let i = 0; i < 7; i++) {
        const back = len + 0.5 + i * 0.9;
        const wob = Math.sin(i * 0.9 - t * 11 + k * 1.7) * 1.2;
        if (G.U.hash(i, k, fr) < 0.15 + i * 0.06) continue;
        cellPut(cells, x - ux * back * PX + nx * (side + wob) * PX, y - uy * back * PX + ny * (side + wob) * PX, i < 3 ? 2 : 3);
      }
    }
    // Olhos
    const ex = x + ux * 1.5 * PX, ey = y + uy * 1.5 * PX;
    for (const sd of [-1, 1]) {
      cellPut(cells, ex + nx * sd * 1.3 * PX, ey + ny * sd * 1.3 * PX - PX, 5);
    }
    cellOutline(cells);
    paintCells(ctx, cells, a, PAL.ghost);
  }

  /** A sombra sobe sob o inimigo: poça + garras/tentáculos subindo, olhos e dissolução. u 0..1. */
  function drawShadowRise(ctx, x, y, r, u, alpha) {
    const a = alpha == null ? 1 : alpha;
    const fade = u > 0.62 ? Math.max(0, 1 - (u - 0.62) / 0.38) : 1;
    if (fade <= 0.02) return;
    const pool = easeIO(u / 0.22);
    const rise = easeIO((u - 0.08) / 0.34) * (u > 0.62 ? 0.7 + 0.3 * fade : 1);
    const cells = new Map();
    const R = (r * 1.25 + 6) * pool;
    for (let py = -R * 0.5; py <= R * 0.5; py += PX) for (let qx = -R; qx <= R; qx += PX) {
      const d = Math.hypot(qx / R, py / (R * 0.5));
      if (d > 1) continue;
      const nz = G.U.hash(((x + qx) / PX) | 0, ((y + py) / PX) | 0, 4);
      if (d > 0.78 && nz < 0.35) continue;
      cellPut(cells, x + qx, y + py, d > 0.82 ? 3 : 2);
    }
    const H = (30 + r * 1.1) * rise;
    const claws = 6;
    for (let k = 0; k < claws; k++) {
      const off = (k - (claws - 1) / 2) * (r * 0.42 + 2);
      const hh = H * (0.55 + 0.45 * G.U.hash(k, 5, 1)) * (k % 2 ? 0.8 : 1);
      const lean = (k - (claws - 1) / 2) * 0.12;
      const rows = Math.floor(hh / PX);
      for (let i = 0; i <= rows; i++) {
        const v = i / Math.max(1, rows);
        const sway = Math.sin(v * 6 + u * 18 + k * 1.9) * PX * 1.6 * v + lean * i * PX;
        const hw = Math.max(0, (1 - v) * 2.1 - 0.1);
        for (let o = -hw; o <= hw; o += 1) {
          cellPut(cells, x + off + sway + o * PX, y - i * PX, v > 0.82 ? 4 : Math.abs(o) > hw * 0.6 ? 3 : 2);
        }
      }
    }
    if (u > 0.2 && u < 0.7) {                                            // olhos acesos no meio da sombra
      const ey = y - H * 0.5;
      for (const sx of [-1, 1]) {
        cellPut(cells, x + sx * 3 * PX, ey, 5); cellPut(cells, x + sx * 3 * PX, ey + PX, 4);
      }
    }
    for (let i = 0; i < 7; i++) {                                         // fiapos dissolvendo para cima
      const k = (u * 1.4 + i * 0.15) % 1;
      cellPut(cells, x + Math.sin(i * 2.1 + k * 3) * R * 0.8, y - 4 - k * (H + 16), k < 0.5 ? 4 : 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, a * fade, PAL.ghost);
  }

  // ======================== Fantasma (18-11-2026): fantasminhas, língua curta, ossos, ladrão, maldição ========================
  const GH_INK = '#0b0618';
  const GL_PAL = { o: '#160e2c', d: '#33256a', m: '#5c48aa', l: '#9e8aea', w: '#efe8ff', e: GH_INK, k: '#2a0a1e', f: '#ffffff', p: '#d94a7e', g: 'rgba(92,72,170,0.55)', h: 'rgba(158,138,234,0.45)' };
  /** Fantasminha estilo Gastly sem a fumaça: corpo redondo, olhos grandes, sorriso de presas e fiapos embaixo (15 linhas x 14). */
  function glRows(frame, look) {
    const eye = look < 0 ? 'eww' : look > 0 ? 'wwe' : 'wew';
    const rows = [
      '....oooooo....',
      '..ooollllmmoo.',
      '.ollllmmmmmmdo',
      'ollllmmmmmmmdo',
      'olmmmmmmmmmmdo',
      'olmwwwmmwwwmdo',
      'olm' + eye + 'mm' + eye + 'mdo',
      'omdwwwmmwwwddo',
      'omdddmmmmmmddo',
      'odkffkkkkffkdo',
      'oddkkkkkkkkddo',
      '.oddkkkkkkddo.',
      '...oooooooo...'
    ];
    if (frame) rows.push('..og.o..o.go..', '...h..og...h..');
    else rows.push('.og..o..o..go.', '..h..g..h..g..');
    return rows;
  }
  function glCanvas(frame, look) {
    const key = 'gl|' + frame + '|' + look;
    let cv = cache.get(key);
    if (cv) return cv;
    const rows = glRows(frame, look);
    cv = document.createElement('canvas');
    cv.width = 14; cv.height = rows.length;
    const c = cv.getContext('2d');
    rows.forEach((r, y) => { for (let x = 0; x < 14; x++) { const ch = r[x]; if (ch && ch !== '.') { c.fillStyle = GL_PAL[ch] || '#fff'; c.fillRect(x, y, 1, 1); } } });
    cache.set(key, cv);
    return cv;
  }
  /** Centro do sprite em (x, y). o: { t, look (-1,0,1), alpha, flash, glow }. A boca fica ~3 px de sprite abaixo do centro. */
  function drawGhostling(ctx, x, y, o) {
    o = o || {};
    const a = o.alpha == null ? 1 : o.alpha;
    if (a <= 0.02) return;
    const frame = (((o.t || 0) * 5) | 0) & 1;
    const cv = glCanvas(frame, o.look | 0);
    const sc = o.scale || 1.5;
    const k = PX * sc;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (o.glow !== false) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 1, x, y, 22 * sc);
      g.addColorStop(0, 'rgba(150,110,240,' + 0.32 * a + ')');
      g.addColorStop(1, 'rgba(30,10,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 22 * sc, 0, 6.2832); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha *= a * 0.92;
    ctx.drawImage(cv, Math.round(x - 7 * k), Math.round(y - 7.5 * k), cv.width * k, cv.height * k);
    if (o.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.6, o.flash);
      ctx.drawImage(cv, Math.round(x - 7 * k), Math.round(y - 7.5 * k), cv.width * k, cv.height * k);
    }
    ctx.restore();
  }
  const GL_MOUTH_DY = 4.5 * PX;

  /** Língua curta do fantasminha: chicoteia em arco (como o Lengüetazo), ponta bulbosa e gota. u 0..1; arc em rad. */
  function drawGhostTongue(ctx, x, y, ang, u, reach, alpha, arcW) {
    const a = alpha == null ? 1 : alpha;
    const arc = arcW || 1.5;
    const ext = u < 0.25 ? 1 - Math.pow(1 - u / 0.25, 2) : u > 0.7 ? Math.max(0, 1 - (u - 0.7) / 0.3) : 1;
    const len = reach * ext;
    if (len < PX * 2) return;
    const sweep = v => easeIO((v - 0.02) / 0.74);
    const spine = (uu, s, ln) => {
      const th = ang - arc / 2 + arc * sweep(uu - s * 0.22) + Math.sin(s * 6 - uu * 20) * 0.05 * s;
      return { x: x + Math.cos(th) * s * ln, y: y + Math.sin(th) * s * ln, th };
    };
    const cells = new Map();
    // rastro em crescente por onde a ponta passou
    const t0 = Math.max(0.02, u - 0.3);
    for (let uu = t0; uu <= u; uu += 0.02) {
      const q = spine(uu, 1, reach), rec = (uu - t0) / Math.max(0.01, u - t0);
      if (rec > 0.2) cellPut(cells, q.x, q.y, rec > 0.7 ? 4 : 2);
    }
    const n = Math.max(8, Math.round(len / (PX * 0.7)));
    for (let i = 0; i <= n; i++) {
      const s = i / n, c = spine(u, s, len);
      const nx = -Math.sin(c.th), ny = Math.cos(c.th);
      const bulb = s > 0.8 ? Math.sin((s - 0.8) / 0.2 * Math.PI * 0.85) * 0.9 : 0;
      const hw = 0.9 + 0.7 * (1 - s) + bulb;
      for (let off = -hw; off <= hw + 0.01; off += 0.5) {
        const side = off / Math.max(hw, 0.5);
        let rank = 3;
        if (Math.abs(side) > 0.8) rank = 2; else if (side < -0.2) rank = 4;
        if (side < -0.3 && i % 3 === 0 && s < 0.8) rank = 5;
        cellPut(cells, c.x + nx * off * PX, c.y + ny * off * PX, rank);
      }
    }
    const tip = spine(u, 1, len);
    cellPut(cells, tip.x, tip.y, 5);
    cellOutline(cells);
    paintCells(ctx, cells, a, TONGUE_PAL);
    if (u > 0.2 && u < 0.8) {
      const dr = new Map();
      for (let k = 0; k < 2; k++) cellPut(dr, tip.x - Math.cos(tip.th) * PX * (2 + k * 2) - Math.sin(tip.th) * (k ? 3 : -3) * PX, tip.y - Math.sin(tip.th) * PX * (2 + k * 2) + Math.cos(tip.th) * (k ? 3 : -3) * PX + k * PX, 5);
      paintCells(ctx, dr, a * 0.9, TONGUE_PAL);
    }
  }

  /** Osso que se parte: clarão, lascas em cone (ang = direção do osso), pedaços maiores girando e poeira de alma. u 0..1. */
  function drawBoneShatter(ctx, x, y, ang, u, range, alpha, seed) {
    const a = alpha == null ? 1 : alpha;
    const fade = u > 0.62 ? Math.max(0, 1 - (u - 0.62) / 0.38) : 1;
    if (fade <= 0.02) return;
    seed = seed || 1;
    const big = range > 70;                                   // evoluído: cone de verdade; senão só lascas de impacto
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const cells = new Map();
    // cone de aviso: xadrez de pontinhos que some logo (só no evoluído)
    if (big && u < 0.42) {
      const cc = new Map();
      for (let d = 18; d < range; d += PX * 2) {
        const nL = Math.max(1, Math.round(1.2 * d / (PX * 3)));
        for (let l = 0; l <= nL; l++) {
          if ((l + (d / (PX * 2) | 0)) % 2) continue;
          const th = ang + (l / nL - 0.5) * 1.2;
          cellPut(cc, x + Math.cos(th) * d, y + Math.sin(th) * d * 0.9, 2);
        }
      }
      paintCells(ctx, cc, a * 0.32 * (1 - u / 0.42), PAL.ghost);
    }
    // clarão do impacto: estrela + dois anéis
    if (u < 0.28) {
      const k = u / 0.28, e = 1 - Math.pow(1 - k, 2);
      for (let r = 0; r < 2; r++) {
        const R = (5 + 24 * e) * (r ? 0.62 : 1);
        const n = Math.max(10, Math.round(R * 6.2832 / (PX * 1.4)));
        for (let q = 0; q < n; q++) {
          const t = q / n * 6.2832;
          cellPut(cells, x + Math.cos(t) * R, y + Math.sin(t) * R * 0.85, r ? 4 : 3 + (k < 0.5 ? 2 : 1));
        }
      }
      for (let q = 0; q < 8; q++) {
        const t = q * 0.7854 + 0.39, L = (q % 2 ? 9 : 17) * (1 - k * 0.6) + 3;
        for (let d = 0; d < L; d += PX) cellPut(cells, x + Math.cos(t) * d, y + Math.sin(t) * d * 0.85, d < L * 0.6 ? 5 : 4);
      }
    }
    // lascas: tiras finas e afiadas que voam em leque, tombam e deixam rastro
    const SH = big ? 20 : 9;
    const spreadW = big ? 1.12 : 1.9;
    const reachMax = big ? range : range * 1.25;
    for (let i = 0; i < SH; i++) {
      const h1 = G.U.hash(i, seed, 3), h2 = G.U.hash(i, seed, 8), h3 = G.U.hash(i, seed, 13);
      const th = ang + ((i + 0.5) / SH - 0.5) * spreadW + (h1 - 0.5) * 0.12;
      const reach = reachMax * (0.4 + 0.6 * h2);
      const k = Math.min(1, u / (0.5 + 0.2 * h3));
      const e = 1 - Math.pow(1 - k, 2.4);
      const d = 8 + (reach - 8) * e;
      const lift = Math.sin(k * Math.PI) * (3 + h1 * 9);
      const len = 3 + Math.round(h3 * (big ? 5 : 3));
      const rot = th + 0.5 * (h2 - 0.5) + u * (h1 > 0.5 ? 7 : -7) * (1 - k * 0.5);
      const wide = len >= 6;
      // rastro
      for (let t = 1; t <= 3 && k < 0.95; t++) {
        const dd = Math.max(6, d - t * (reach - 8) * 0.07);
        cellPut(cells, x + Math.cos(th) * dd, y + Math.sin(th) * dd * 0.9 - lift * 0.8, t === 1 ? 3 : 2);
      }
      for (let j = 0; j < len; j++) {
        const f = (j - len / 2) * PX * 0.9;
        const sx = x + Math.cos(th) * d + Math.cos(rot) * f, sy = y + Math.sin(th) * d * 0.9 + Math.sin(rot) * f - lift;
        const rank = j === len - 1 ? 5 : j === 0 ? 3 : 5 - ((j + i) % 2);
        cellPut(cells, sx, sy, rank);
        if (wide && j > 0 && j < len - 1) cellPut(cells, sx - Math.sin(rot) * PX * 0.9, sy + Math.cos(rot) * PX * 0.9, 3);
      }
    }
    // pedaços grandes (nós rachados) que tombam
    const CH = big ? 3 : 1;
    for (let c = 0; c < CH; c++) {
      const th = ang + (c - (CH - 1) / 2) * 0.55 + (G.U.hash(c, seed, 21) - 0.5) * 0.25;
      const k = Math.min(1, u / 0.78);
      const d = 8 + range * 0.5 * (1 - Math.pow(1 - k, 2));
      const arc = Math.sin(k * Math.PI) * (13 + c * 3);
      const cx0 = x + Math.cos(th) * d, cy0 = y + Math.sin(th) * d * 0.9 - arc + k * k * 9;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
        const dd = Math.hypot(ox, oy);
        if (dd > 2.15) continue;
        cellPut(cells, cx0 + ox * PX, cy0 + oy * PX, dd < 1.2 ? (ox + oy < 0 ? 5 : 4) : 3);
      }
      cellPut(cells, cx0, cy0 + PX, 1); cellPut(cells, cx0 + PX, cy0, 1); cellPut(cells, cx0 - PX, cy0 + PX * 2, 1);
      const hv = th + 3.14 + u * (c % 2 ? 5 : -5);
      for (let q = 1; q <= 3; q++) cellPut(cells, cx0 + Math.cos(hv) * PX * (2 + q), cy0 + Math.sin(hv) * PX * (2 + q), q === 3 ? 5 : 4);   // resto da haste
    }
    // poeira de alma subindo
    for (let i = 0; i < 12; i++) {
      const k = (u * 1.2 + i * 0.11) % 1;
      const th = ang + (G.U.hash(i, seed, 30) - 0.5) * 1.5;
      const d = 6 + k * reachMax * 0.75 * (0.4 + G.U.hash(i, seed, 31) * 0.6);
      cellPut(cells, x + Math.cos(th) * d, y + Math.sin(th) * d * 0.9 - 4 - k * 16, k < 0.45 ? 4 : 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, a * fade, PAL.ghost);
  }

  /** Corrida do Ladrão Espectral: a sombra rasa desliza pelo chão com rastro de velocidade e poeira. */
  function drawThiefRun(ctx, x, y, ang, t, alpha, speed) {
    const a = alpha == null ? 1 : alpha;
    const ux = Math.cos(ang), uy = Math.sin(ang) * 0.55;
    const nx = -Math.sin(ang) * 0.5, ny = Math.cos(ang) * 0.55;
    const cells = new Map();
    const fr = (t * 22) | 0;
    // linhas de velocidade
    for (let k = 0; k < 7; k++) {
      const side = (k - 3) * 1.45 + (G.U.hash(k, fr, 2) - 0.5);
      const L = 6 + Math.round(G.U.hash(k, 4, fr % 3) * 9);
      const off = 6 + G.U.hash(k, 6, 1) * 6;
      for (let i = 0; i < L; i++) {
        const back = off + i;
        cellPut(cells, x - ux * back * PX + nx * side * PX, y - uy * back * PX + ny * side * PX, i < 3 ? 3 : i < L * 0.6 ? 2 : 1);
      }
    }
    // poeira que sobe do chão no rastro
    for (let i = 0; i < 6; i++) {
      const kk = (t * 3 + i * 0.17) % 1;
      const back = 6 + i * 3 + kk * 6;
      cellPut(cells, x - ux * back * PX + nx * Math.sin(i * 2.4) * 3 * PX, y - uy * back * PX + ny * Math.sin(i * 2.4) * 3 * PX - kk * 8, kk < 0.5 ? 4 : 3);
    }
    paintCells(ctx, cells, a * 0.85, PAL.ghost);
    drawCreep(ctx, x, y, ang, t * 1.6, a);
  }

  /** O Ladrão salta do chão: onda no solo, poça, garras de sombra ao redor do alvo e cruzeta de corte. u 0..1; stack 0..8 reforça. */
  function drawThiefBurst(ctx, x, y, R, u, alpha, seed, stack) {
    const a = alpha == null ? 1 : alpha;
    const fade = u > 0.6 ? Math.max(0, 1 - (u - 0.6) / 0.4) : 1;
    if (fade <= 0.02) return;
    seed = seed || 1;
    const cells = new Map();
    const grow = 1 - Math.pow(1 - Math.min(1, u / 0.45), 2.4);
    const RR = R * grow;
    // poça escura que se abre e some
    const pool = Math.min(1, u / 0.15) * (u > 0.4 ? Math.max(0, 1 - (u - 0.4) / 0.35) : 1);
    for (let py = -RR * 0.55; py <= RR * 0.55; py += PX) for (let qx = -RR; qx <= RR; qx += PX) {
      const d = Math.hypot(qx / RR, py / (RR * 0.55));
      if (d > 0.94 * pool + 0.0001) continue;
      const nz = G.U.hash(((x + qx) / PX) | 0, ((y + py) / PX) | 0, 9);
      if (d > 0.7 && nz < 0.4) continue;
      cellPut(cells, x + qx, y + py, d > 0.78 ? 3 : 2);
    }
    // anel da onda de choque (duplo se há acúmulos)
    const rings = stack > 2 ? 2 : 1;
    for (let r = 0; r < rings; r++) {
      const rk = Math.max(0, grow - r * 0.18);
      const rad = R * rk;
      if (rad < 6) continue;
      const n = Math.max(14, Math.round(rad * 6.2832 / (PX * 1.4)));
      for (let i = 0; i < n; i++) {
        const t = i / n * 6.2832;
        if (G.U.hash(i, seed, r + 40) < 0.1) continue;
        cellPut(cells, x + Math.cos(t) * rad, y + Math.sin(t) * rad * 0.55, r ? 3 : (i % 5 === 0 ? 5 : 4));
      }
    }
    // garras de sombra saindo do chão ao redor do alvo
    const claws = 8 + Math.min(4, stack | 0);
    const rise = easeIO(Math.min(1, (u - 0.05) / 0.28)) * (u > 0.55 ? Math.max(0, 1 - (u - 0.55) / 0.45) : 1);
    for (let k = 0; k < claws; k++) {
      const th = k / claws * 6.2832 + G.U.hash(k, seed, 5) * 0.25;
      const rad = R * (0.5 + 0.2 * G.U.hash(k, seed, 6)) * grow;
      const bx = x + Math.cos(th) * rad, by = y + Math.sin(th) * rad * 0.55;
      const H = (30 + 20 * G.U.hash(k, seed, 7)) * rise;
      const rows = Math.floor(H / PX);
      const lean = Math.cos(th) * 0.55;
      for (let i = 0; i <= rows; i++) {
        const v = i / Math.max(1, rows);
        const curve = lean * i * PX * (0.3 + v) + Math.sin(v * 5 + u * 16 + k) * PX * 1.1 * v;
        const hw = Math.max(0, (1 - Math.pow(v, 0.8)) * 2.6 - 0.1);
        for (let o = -hw; o <= hw; o += 1) cellPut(cells, bx + curve + o * PX, by - i * PX, v > 0.88 ? 5 : Math.abs(o) > hw * 0.55 ? 3 : v > 0.45 ? 4 : 3);
      }
    }
    // cruzeta de corte no centro (instante do golpe)
    if (u < 0.28) {
      const k = u / 0.28, L = 8 + 22 * (1 - Math.pow(1 - k, 2));
      for (const sg of [1, -1]) for (let d = -L; d <= L; d += PX) {
        cellPut(cells, x + d, y - 14 + d * 0.5 * sg, Math.abs(d) < L * 0.45 ? 5 : 4);
      }
    }
    // almas dissolvendo
    for (let i = 0; i < 8; i++) {
      const k = (u * 1.3 + i * 0.14) % 1;
      const th = i * 0.9 + seed;
      cellPut(cells, x + Math.cos(th) * R * 0.7 * k, y + Math.sin(th) * R * 0.4 * k - 6 - k * 26, k < 0.5 ? 4 : 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, a * fade, PAL.ghost);
  }

  /** Chama de maldição presa ao inimigo (Infortunio evoluído): n chamas pequenas que giram em volta dos pés. t em segundos. */
  function drawCurseFlame(ctx, x, y, r, t, n, alpha) {
    const a = alpha == null ? 1 : alpha;
    const cells = new Map();
    const fr = (t * 14) | 0;
    n = Math.max(1, Math.min(4, n | 0));
    for (let f = 0; f < n; f++) {
      const th = t * 1.7 + f / n * 6.2832;
      const fx = x + Math.cos(th) * (r * 0.9 + 4), fy = y + Math.sin(th) * (r * 0.4 + 2);
      const H = 5 + Math.round(G.U.hash(f, fr, 3) * 2);
      for (let i = 0; i < H; i++) {
        const v = i / H;
        const hw = Math.max(0, (1 - v) * 1.7 - 0.2);
        const sway = Math.sin(v * 5 + t * 15 + f * 2) * 0.9 * v;
        for (let o = -hw; o <= hw; o += 1) cellPut(cells, fx + (sway + o) * PX, fy - i * PX, v > 0.7 ? 5 : Math.abs(o) > hw * 0.6 ? 2 : v > 0.35 ? 4 : 3);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, a, PAL.ghost);
  }

  /** Explosão no fim do Vento Aciago: implosão curta, onda dupla e almas disparadas para fora. u 0..1; n = inimigos pegos. */
  function drawVortexBlast(ctx, x, y, R, u, alpha, n, seed) {
    const a = alpha == null ? 1 : alpha;
    const fade = u > 0.55 ? Math.max(0, 1 - (u - 0.55) / 0.45) : 1;
    if (fade <= 0.02) return;
    seed = seed || 1;
    const cells = new Map();
    // brilho
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha *= a * fade * 0.55;
    ctx.translate(x, y);
    ctx.scale(R * 1.15, R * 0.62);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(230,215,255,0.8)');
    g.addColorStop(0.5, 'rgba(120,80,230,0.35)');
    g.addColorStop(1, 'rgba(30,10,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill();
    ctx.restore();
    const imp = u < 0.16 ? 1 - u / 0.16 : 0;                        // implosão antes do estouro
    const grow = u < 0.16 ? 0 : 1 - Math.pow(1 - (u - 0.16) / 0.5, 2.2);
    for (let r = 0; r < 2; r++) {
      const rk = r ? Math.max(0, grow - 0.2) : grow;
      const rad = R * Math.min(1, rk) + (r ? 0 : imp * R * 0.25);
      if (rad < 5) continue;
      const m = Math.max(16, Math.round(rad * 6.2832 / (PX * 1.3)));
      for (let i = 0; i < m; i++) {
        const t = i / m * 6.2832;
        cellPut(cells, x + Math.cos(t) * rad, y + Math.sin(t) * rad * 0.6, r ? 3 : (i % 4 === 0 ? 5 : 4));
        if (!r && grow > 0.1) cellPut(cells, x + Math.cos(t) * (rad - PX), y + Math.sin(t) * (rad - PX) * 0.6, 3);
      }
    }
    // almas disparadas (mais quanto mais inimigos)
    const spokes = 8 + Math.min(10, (n | 0) * 2);
    for (let i = 0; i < spokes; i++) {
      const th = i / spokes * 6.2832 + seed * 0.3;
      const k = Math.max(0, Math.min(1, (u - 0.12) / 0.6));
      const d = R * (0.15 + 0.95 * (1 - Math.pow(1 - k, 2)));
      const len = 3 + (i % 3);
      for (let j = 0; j < len; j++) cellPut(cells, x + Math.cos(th) * (d - j * PX * 1.2), y + Math.sin(th) * (d - j * PX * 1.2) * 0.6 - 4, j === 0 ? 5 : j < 2 ? 4 : 3);
    }
    // núcleo
    if (u < 0.3) {
      const k = Math.sin(Math.min(1, u / 0.3) * Math.PI);
      for (let oy = -3; oy <= 3; oy++) for (let ox = -4; ox <= 4; ox++) {
        if (Math.hypot(ox / 1.3, oy) < 3 * k) cellPut(cells, x + ox * PX, y - 6 + oy * PX, Math.hypot(ox / 1.3, oy) < 1.6 * k ? 5 : 4);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, a * fade, PAL.ghost);
  }

  /** Meteoro: corpo caindo com cauda e explosão de brasas no chão. */
  function drawMeteor(ctx, x, y, sky, t, life, seed, alpha) {
    const a = alpha == null ? 1 : alpha;
    const u = G.U.clamp(t / Math.max(0.05, life), 0, 1);
    const cells = new Map();
    const frame = (seed + ((t * 16) | 0)) | 0;
    if (u < 0.72) {
      const cy = (y - sky) + (sky * (u / 0.72));
      const tail = Math.min(sky * 0.42, 240);
      ctx.save();
      ctx.globalAlpha = a * 0.35;
      const glow = ctx.createRadialGradient(x, cy, 4, x, cy, 36);
      glow.addColorStop(0, 'rgba(255,220,140,0.9)');
      glow.addColorStop(1, 'rgba(180,40,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, cy, 36, 0, 6.2832);
      ctx.fill();
      ctx.restore();
      for (let i = 0; i < 18; i++) {
        const ty = cy - (i / 17) * tail;
        const wob = (G.U.hash(i, seed, frame) - 0.5) * (8 + i * 1.4);
        const rank = i < 2 ? 5 : i < 6 ? 4 : i < 12 ? 3 : 2;
        const wide = i < 5 ? 5 : 3;
        for (let k = 0; k < wide; k++) {
          cellPut(cells, x + wob + (k - 1) * PX, ty, rank);
          cellPut(cells, x + wob + (k - 1) * PX, ty + PX, Math.max(1, rank - 1));
        }
      }
      const R = 8;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dy * dy > R * R) continue;
        const hot = dx * dx + dy * dy;
        cellPut(cells, x + dx * PX, cy + dy * PX, hot < 8 ? 5 : hot < 28 ? 4 : 3);
      }
      paintCells(ctx, cells, a, PAL.fire);
      return;
    }
    const burst = (u - 0.72) / 0.28;
    ctx.save();
    ctx.globalAlpha = a * (1 - burst) * 0.45;
    ctx.fillStyle = '#ffb22e';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 18 + burst * 28, 8 + burst * 10, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 22; i++) {
      const ang = G.U.hash(i, seed, 1) * 6.2832;
      const d = (10 + G.U.hash(i, seed, 2) * 52) * (0.35 + burst);
      const rank = i % 3 === 0 ? 5 : i % 3 === 1 ? 4 : 2;
      const px = x + Math.cos(ang) * d;
      const py = y + Math.sin(ang) * d * 0.55;
      cellPut(cells, px, py, rank);
      cellPut(cells, px + PX, py, rank);
      cellPut(cells, px, py - PX * 2, Math.max(2, rank - 1));
    }
    paintCells(ctx, cells, a * (1 - burst * 0.65), PAL.fire);
  }

  /** Bola de fogo grande: borda irregular, miolo claro e brasas atrás do movimento. */
  function drawFireball(ctx, x, y, time, alpha, vx, vy) {
    const frame = Math.floor((time || 0) * 12);
    const a = alpha == null ? 1 : alpha;
    const R = 11;
    const cells = new Map();
    ctx.save();
    ctx.globalAlpha = a * 0.4;
    const halo = ctx.createRadialGradient(x, y, 4, x, y, R * PX * 2.2);
    halo.addColorStop(0, 'rgba(255,220,140,0.9)');
    halo.addColorStop(0.5, 'rgba(255,90,20,0.35)');
    halo.addColorStop(1, 'rgba(120,20,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, R * PX * 2.2, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    for (let dy = -R - 3; dy <= R + 3; dy++) {
      for (let dx = -R - 3; dx <= R + 3; dx++) {
        const wob = (G.U.hash(dx + 20, dy + 20, frame) - 0.5) * 1.4;
        const d = Math.hypot(dx, dy) + wob;
        if (d > R + 0.4) continue;
        const lit = Math.hypot(dx + 2.4, dy + 1.6);
        let rank = 3;
        if (d > R - 0.6) rank = 1;
        else if (d > R - 2.2) rank = 2;
        else if (lit < 2.2) rank = 5;
        else if (lit < R * 0.45) rank = 4;
        cellPut(cells, x + dx * PX, y + dy * PX, rank);
      }
    }
    const sp = Math.hypot(vx || 0, vy || 0) || 1;
    const bx = -(vx || 0) / sp, by = -(vy || 1) / sp;
    for (let i = 0; i < 6; i++) {
      const back = (6 + i * 4) * PX;
      const side = (G.U.hash(i, frame, 3) - 0.5) * 10;
      const px = -by, py = bx;
      cellPut(cells, x + bx * back + px * side, y + by * back + py * side, i < 2 ? 4 : 2);
    }
    paintCells(ctx, cells, a, PAL.fire);
  }

  /** Coluna de fogo: corpo denso que afunila para cima, brasas subindo. O círculo de puxão fica no chão. */
  function drawFireTornado(ctx, x, y, time, alpha) {
    const a = alpha == null ? 1 : alpha;
    const t = time || 0;
    const cells = new Map();
    const H = 128;
    ctx.save();
    ctx.globalAlpha = a * 0.45;
    const halo = ctx.createRadialGradient(x, y - 36, 4, x, y - 28, 54);
    halo.addColorStop(0, 'rgba(255,220,140,0.95)');
    halo.addColorStop(0.55, 'rgba(255,90,20,0.35)');
    halo.addColorStop(1, 'rgba(120,20,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(x, y - 40, 34, 70, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    const bands = 16;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      const ang = t * 9 + k * 9.5;
      const rad = (20 - k * 14) * PX;
      const py = y - k * H;
      const rank = k < 0.15 ? 5 : k < 0.45 ? 4 : k < 0.75 ? 3 : 2;
      const n = k < 0.4 ? 7 : 4;
      for (let b = 0; b < n; b++) {
        const a2 = ang + b * (6.2832 / n);
        const px = x + Math.cos(a2) * rad * (0.35 + 0.65 * (b / n));
        const yy = py + Math.sin(a2) * rad * 0.22;
        const s = k < 0.25 ? 4 : 3;
        for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
          cellPut(cells, px + dx * PX, yy + dy * PX, rank);
        }
      }
      cellPut(cells, x, py, k < 0.3 ? 5 : 4);
      cellPut(cells, x + PX, py, 5);
    }
    for (let i = 0; i < 14; i++) {
      const k = (t * 0.62 + i * 0.07) % 1;
      const ang = t * 5 + i * 1.1;
      const rad = (26 * (1 - k) + 4) * PX;
      const s = 2 + (i % 2);
      const ex = x + Math.cos(ang) * rad;
      const ey = y - 8 - k * (H + 28);
      for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
        cellPut(cells, ex + dx * PX, ey + dy * PX, k < 0.3 ? 5 : 3);
      }
    }
    paintCells(ctx, cells, a, PAL.fire);
  }

  /** Pluma de fogo: corpo alongado na direção do voo, não uma bola. */
  function drawFireFeather(ctx, x, y, ang, time, alpha) {
    const a = alpha == null ? 1 : alpha;
    const frame = Math.floor((time || 0) * 12);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const px = -uy, py = ux;
    const cells = new Map();
    for (let i = 0; i < 18; i++) {
      const back = i * PX * 3;
      const half = Math.max(PX, (12 - i * 0.55) * PX);
      const rank = i < 3 ? 5 : i < 9 ? 4 : 2;
      const flutter = (G.U.hash(i, frame, 2) - 0.5) * PX * 3;
      for (let s = 0; s < 2; s++) {
        cellPut(cells, x - ux * (back + s * PX) + px * flutter, y - uy * (back + s * PX) + py * flutter, rank);
      }
      if (i > 1 && i < 15) {
        cellPut(cells, x - ux * back + px * half, y - uy * back + py * half, i < 7 ? 4 : 2);
        cellPut(cells, x - ux * back - px * half, y - uy * back - py * half, i < 7 ? 4 : 2);
        cellPut(cells, x - ux * back + px * half * 0.5, y - uy * back + py * half * 0.5, i < 5 ? 5 : 3);
        cellPut(cells, x - ux * back - px * half * 0.5, y - uy * back - py * half * 0.5, i < 5 ? 5 : 3);
      }
    }
    paintCells(ctx, cells, a, PAL.fire);
  }

  /** Impactrueno: cabeça elétrica e cauda de raio para trás. */
  function drawThunderShock(ctx, x, y, ang, time, alpha, pal) {
    const frame = Math.floor(time * 18);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const px = -uy, py = ux;
    const cells = new Map();
    const tail = 28;
    const pts = jagWorld(x - ux * tail, y - uy * tail, x - ux * 6, y - uy * 6, frame, 5);
    strokeWorld(cells, pts, false);
    const fork = pts[2] || pts[1];
    strokeWorld(cells, jagWorld(
      fork[0], fork[1],
      fork[0] + px * 10 - ux * 6, fork[1] + py * 10 - uy * 6,
      frame + 4, 3
    ), false);
    const RC = 4;
    for (let dy = -RC - 2; dy <= RC + 2; dy++) {
      for (let dx = -RC - 2; dx <= RC + 2; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > RC + 0.4) continue;
        const lit = Math.hypot(dx + 1.2, dy + 1.2);
        let rank = 3;
        if (d > RC - 0.3) rank = 1;
        else if (lit < 1.4) rank = 5;
        else if (lit < RC * 0.6) rank = 4;
        cellPut(cells, x + dx * PX, y + dy * PX, rank);
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = G.U.hash(i, frame, 7) * 6.2832;
      const sp = 1 + (G.U.hash(i, frame, 8) * 2 | 0);
      for (let s = 0; s <= sp; s++) {
        cellPut(cells, x + Math.cos(a) * (RC + s) * PX, y + Math.sin(a) * (RC + s) * PX, s === sp ? 4 : 5);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, alpha, skinCols(pal));
  }

  /** Bola Voltio: esfera de raio com núcleo branco e filamentos. */
  function drawElectroBall(ctx, x, y, time, vx, vy, alpha, pal) {
    const frame = Math.floor(time * 12);
    const RC = 6;
    const cells = new Map();
    const ox = Math.round(x / PX), oy = Math.round(y / PX);
    for (let i = 4; i >= 1; i--) {
      cellPut(cells, x - vx * i * 0.012, y - vy * i * 0.012, i < 3 ? 4 : 3);
    }
    for (let dy = -RC - 3; dy <= RC + 3; dy++) {
      for (let dx = -RC - 3; dx <= RC + 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > RC + 0.4) continue;
        const lit = Math.hypot(dx + 1.8, dy + 1.8);
        let rank = 3;
        if (d > RC - 0.3) rank = 1;
        else if (d > RC - 1.2) rank = 2;
        else if (lit < 2) rank = 5;
        else if (lit < RC * 0.5) rank = 4;
        if (rank >= 4 && G.U.hash(dx + 9, dy + 9, frame) < 0.18) rank = 5;
        cellPut(cells, (ox + dx) * PX, (oy + dy) * PX, rank);
      }
    }
    for (let a = 0; a < 3; a++) {
      const seed = (frame >> 1) + a * 23;
      const a0 = G.U.hash(a, seed, 4) * 6.2832;
      const a1 = a0 + 1.4 + G.U.hash(a, seed, 5) * 2.2;
      strokeWorld(cells, [
        [x + Math.cos(a0) * (RC - 2) * PX, y + Math.sin(a0) * (RC - 2) * PX],
        [x + (G.U.hash(1, seed, 2) - 0.5) * RC * PX, y + (G.U.hash(2, seed, 3) - 0.5) * RC * PX],
        [x + Math.cos(a1) * (RC - 2) * PX, y + Math.sin(a1) * (RC - 2) * PX]
      ], false);
    }
    for (let i = 0; i < 5; i++) {
      const ang = G.U.hash(i, frame, 9) * 6.2832;
      const sp = 2 + (G.U.hash(i, frame, 10) * 2 | 0);
      for (let s = 0; s <= sp; s++) {
        cellPut(cells, x + Math.cos(ang) * (RC + s) * PX, y + Math.sin(ang) * (RC + s) * PX, s === sp ? 4 : 5);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, alpha, skinCols(pal));
  }

  /** Chispazo: pulso de raios em 360°. t em [0,1]. Devolve o raio atual. */
  function drawLightningPulse(ctx, x, y, t, maxR, alpha, pal) {
    t = G.U.clamp(t, 0, 1);
    const GROW = 0.68, FADE = 0.84;
    let grow, fade;
    if (t < GROW) {
      grow = 1 - Math.pow(1 - t / GROW, 2.35);
      fade = 1;
    } else if (t < FADE) {
      grow = 1;
      fade = 1;
    } else {
      grow = 1;
      fade = 1 - (t - FADE) / (1 - FADE);
    }
    if (fade <= 0.02 || !(maxR > 0)) return 0;
    const R = Math.max(PX * 4, grow * maxR);
    const frame = (t * 16) | 0;
    const amp = Math.min(8, Math.max(3, R * 0.07));
    const cells = new Map();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const x0 = x + Math.cos(ang) * 8, y0 = y + Math.sin(ang) * 8;
      const x1 = x + Math.cos(ang) * R, y1 = y + Math.sin(ang) * R;
      strokeWorld(cells, jagWorld(x0, y0, x1, y1, (frame >> 1) + i * 11, amp), false);
      if (i % 2 === 0 && R > 36) {
        const mx = x0 + (x1 - x0) * 0.58, my = y0 + (y1 - y0) * 0.58;
        const side = i % 4 === 0 ? 0.9 : -0.9;
        strokeWorld(cells, jagWorld(
          mx, my,
          mx + Math.cos(ang + side) * R * 0.18,
          my + Math.sin(ang + side) * R * 0.18,
          frame + i * 5, amp * 0.5
        ), false);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 4; s++) {
        const tt = s / 4;
        const ang = a0 + tt * 0.5;
        const wob = (G.U.hash(s, (frame >> 1) + i, 6) - 0.5) * Math.min(10, R * 0.12) * Math.sin(Math.PI * tt);
        pts.push([x + Math.cos(ang) * (R + wob), y + Math.sin(ang) * (R + wob)]);
      }
      strokeWorld(cells, pts, false);
    }
    cellOutline(cells);
    const a = alpha == null ? 1 : alpha;
    paintCells(ctx, cells, a * (fade > 0.66 ? 1 : fade > 0.33 ? 0.66 : 0.33), skinCols(pal));
    return R;
  }

  /** Rayo Señal: núcleo recto, anillos en la boca y óvalos que corren hasta el blanco.
   *  `width` es el grosor en píxeles de pantalla. 18 es el láser fino. */
  function drawSignalBeam(ctx, x0, y0, x1, y1, time, opt) {
    opt = opt || {};
    const grow = opt.grow == null ? 1 : opt.grow;
    const fade = opt.fade == null ? 1 : opt.fade;
    const alpha = opt.alpha == null ? 1 : opt.alpha;
    if (!(fade > 0.02) || !(grow > 0) || !(alpha > 0.02)) return;
    const width = opt.width > 0 ? opt.width : 18;
    const extra = Math.max(0, Math.round((width - 18) / (PX * 3)));
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const reach = Math.max(PX * 4, len * Math.min(1, grow));
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const cells = new Map();
    const cols = PAL[opt.pal] || PAL.bug;

    const steps = Math.max(1, Math.ceil(reach / PX));
    for (let i = 0; i <= steps; i++) {
      const d = (i / steps) * reach;
      const x = x0 + ux * d, y = y0 + uy * d;
      cellPut(cells, x, y, 5);
      cellPut(cells, x + nx * PX, y + ny * PX, 3);
      cellPut(cells, x - nx * PX, y - ny * PX, 3);
      for (let b = 1; b <= extra; b++) {
        const rank = b < extra ? 3 : 2;
        cellPut(cells, x + nx * PX * (1 + b), y + ny * PX * (1 + b), rank);
        cellPut(cells, x - nx * PX * (1 + b), y - ny * PX * (1 + b), rank);
      }
    }

    const gap = 42 + extra * 4;
    const scroll = ((time * 100) % gap + gap) % gap;
    const rx0 = 6 + extra * 1.5;
    for (let d = scroll + 20; d < reach - 10; d += gap) {
      const cx = x0 + ux * d, cy = y0 + uy * d;
      const open = Math.min(1, (d - 14) / 48);
      const rx = rx0;
      const ry = 9 + open * 3 + extra * 2.5;
      const ext = ry + rx + PX;
      for (let oy = -ext; oy <= ext; oy += PX) {
        for (let ox = -ext; ox <= ext; ox += PX) {
          const along = ox * ux + oy * uy;
          const side = ox * nx + oy * ny;
          const e = Math.hypot(along / rx, side / ry);
          if (e < 0.7 || e > 1.08) continue;
          cellPut(cells, cx + ox, cy + oy, e < 0.84 ? 5 : e < 0.96 ? 4 : 3);
        }
      }
    }

    const orb = 7 + extra;
    for (let oy = -orb - PX; oy <= orb + PX; oy += PX) {
      for (let ox = -orb - PX; ox <= orb + PX; ox += PX) {
        const dist = Math.hypot(ox, oy);
        if (dist > orb) continue;
        const rank = dist < orb * 0.32 ? 5 : dist < orb * 0.57 ? 4 : dist < orb * 0.8 ? 3 : 2;
        cellPut(cells, x0 + ox, y0 + oy, rank);
      }
    }
    if (grow > 0.92) {
      const tx = x0 + ux * reach, ty = y0 + uy * reach;
      for (let i = -2; i <= 2; i++) {
        cellPut(cells, tx + nx * i * PX, ty + ny * i * PX, Math.abs(i) === 2 ? 4 : 5);
        cellPut(cells, tx + ux * i * PX, ty + uy * i * PX, Math.abs(i) === 2 ? 4 : 5);
      }
    }
    cellOutline(cells);
    const a = alpha * (fade > 0.66 ? 1 : fade > 0.33 ? 0.66 : 0.33);
    paintCells(ctx, cells, a, cols);

    const rip = new Map();
    for (let i = 0; i < 2; i++) {
      const ph = ((time * 1.25 + i * 0.5) % 1 + 1) % 1;
      const rad = 9 + extra + ph * (18 + extra * 2);
      const n = Math.max(12, Math.round(rad * 1.15));
      const rank = ph < 0.4 ? 4 : 3;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        cellPut(rip, x0 + Math.cos(ang) * rad, y0 + Math.sin(ang) * rad * 0.78, rank);
      }
    }
    cellOutline(rip);
    paintCells(ctx, rip, a * 0.85, cols);
  }

  /** Mosquitos de la Infestación, dando vueltas al cuerpo. */
  function drawSwarm(ctx, x, y, time) {
    const t = time || 0;
    const cells = new Map();
    for (let i = 0; i < 3; i++) {
      const ang = t * (2.1 + i * 0.28) + i * 2.0944;
      const rx = 20 + i * 6;
      const ry = 12 + i * 3;
      const flap = Math.sin(t * 26 + i * 1.7) > 0;
      const mx = x + Math.cos(ang) * rx;
      const my = y + Math.sin(ang) * ry + (flap ? -PX : 0);
      const put = (ox, oy, rank) => cellPut(cells, mx + ox * PX, my + oy * PX, rank);
      const wing = flap ? -2 : -1;
      put(-1, 0, 2);
      put(0, 0, 3);
      put(1, 0, 4);
      put(2, 0, 5);
      put(-1, wing, 5);
      put(1, wing, 5);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 1, PAL.bug);
  }

  // ======================== Inseto: mandíbulas, zumbido, chifre de besouro e vento prateado ========================
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const outCubic = v => 1 - Math.pow(1 - c01(v), 3);
  const inCubic = v => { v = c01(v); return v * v * v; };
  const stepAlpha = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;
  const bez2 = (p0, p1, p2, t) => {
    const m = 1 - t;
    return [m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1]];
  };
  const BEETLE = ['#1e1a08', '#4a4012', '#7d8a1c', '#b9d742', '#f4ffd2'];

  /**
   * Fita grossa ao longo de uma curva (pts já no mundo). hw(t) = meia-espessura em px;
   * rankOf(q, t, i): q vai de -1 a 1 pela normal (tangente girada +90°).
   */
  function ribbon(cells, pts, hw, rankOf) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl; ty /= tl;
      const nx = -ty, ny = tx;
      const t = i / (n - 1);
      const h = Math.max(PX * 0.5, hw(t));
      const slices = Math.max(1, Math.ceil(h / (PX * 0.5)));
      for (let w = -slices; w <= slices; w++) {
        const q = w / slices;
        cellPut(cells, pts[i][0] + nx * q * h, pts[i][1] + ny * q * h, rankOf(q, t, i));
      }
    }
  }
  /** Espinho fino saindo de pts[i] na direção (dx,dy). */
  function spike(cells, p, dx, dy, from, len, rankBase) {
    for (let k = 0; k <= len; k++) {
      const d = from + k * PX * 0.8;
      cellPut(cells, p[0] + dx * d, p[1] + dy * d, k >= len - 0 ? 5 : rankBase);
    }
  }
  function curveTangent(pts, i) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
    return [tx / tl, ty / tl];
  }
  /** Raios em estrela de impacto. */
  function sparkRays(cells, cx, cy, baseAngle, count, from, len) {
    for (let r = 0; r < count; r++) {
      const a = baseAngle + (r / count) * 6.2832;
      for (let s = 0; s <= len; s += PX * 0.7) {
        cellPut(cells, cx + Math.cos(a) * (from + s), cy + Math.sin(a) * (from + s), s < len * 0.55 ? 5 : 4);
      }
    }
  }

  // ---- Picadura: duas presas de formiga se fecham de lado, como uma tesoura ----
  /**
   * u = vida 0..1. reach = raio do golpe (já com Área): mandíbula e abertura crescem junto, os dentes não.
   * O fechamento acelera (estala) e as pontas se cruzam no meio, na frente do Pokémon.
   */
  function drawMandibles(ctx, x, y, angle, reach, u, alpha) {
    const R = Math.max(PX * 12, reach || 44);
    const close = inCubic(u / 0.34);
    const fade = u > 0.6 ? (1 - u) / 0.4 : 1;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const toWorld = (f, l) => [x + ca * f - sa * l, y + sa * f + ca * l];
    const f0 = R * 0.14, F = R * 0.82, W0 = R * 0.4;
    const open = (1 - close) * 0.62 + 0.03;
    const hwBase = Math.max(PX * 2.5, R * 0.17);
    const cells = new Map();

    for (const side of [-1, 1]) {
      const p0 = [f0, side * W0];
      const p1 = [f0 + F * 0.92, side * W0 * 1.06];
      const p2 = [f0 + F, side * W0 * 0.02];
      const rot = side * open, cr = Math.cos(rot), sr = Math.sin(rot);
      const at = t => {
        const b = bez2(p0, p1, p2, t);
        const df = b[0] - p0[0], dl = b[1] - p0[1];
        return toWorld(p0[0] + df * cr - dl * sr, p0[1] + df * sr + dl * cr);
      };
      const n = Math.max(12, Math.ceil(Math.hypot(F, W0) * 1.1 / (PX * 0.6)));
      const pts = [];
      for (let i = 0; i <= n; i++) pts.push(at(i / n));
      const hw = t => hwBase * Math.pow(1 - t, 0.85);
      ribbon(cells, pts, hw, (q, t) => {
        const inn = -side * q;                      // + = gume interna, a que corta
        if (t > 0.9) return inn > -0.2 ? 5 : 4;
        return inn > 0.5 ? 5 : inn > 0 ? 4 : inn > -0.55 ? 3 : 2;
      });
      // base maciça (cabeça da formiga) para as duas presas nascerem de algo
      for (let k = -2; k <= 2; k++) {
        const w = toWorld(f0 - PX * 2, side * W0 + side * k * PX);
        cellPut(cells, w[0], w[1], 2);
      }
      // dentes na gume interna: ficam fixos em tamanho, só o número cabe na presa
      const teeth = R > 70 ? [0.28, 0.44, 0.6, 0.76] : [0.34, 0.54, 0.74];
      teeth.forEach((tt, j) => {
        const i = Math.round(tt * n);
        const tg = curveTangent(pts, i);
        const nx = -tg[1], ny = tg[0];
        const inx = -side * nx, iny = -side * ny;
        const h = hw(tt);
        const dx = inx + tg[0] * 0.5, dy = iny + tg[1] * 0.5;
        spike(cells, pts[i], dx, dy, h * 0.55, j === teeth.length - 1 ? 3 : 4, 4);
        spike(cells, [pts[i][0] + tg[0] * PX, pts[i][1] + tg[1] * PX], dx, dy, h * 0.55, j === teeth.length - 1 ? 2 : 3, 3);
      });
    }

    // estalo na mordida
    if (u > 0.3 && u < 0.66) {
      const v = (u - 0.3) / 0.36;
      const c = toWorld(f0 + F * 0.97, 0);
      sparkRays(cells, c[0], c[1], angle + Math.PI / 4, 4, PX * 2.5, PX * (2 + 6 * (1 - v)));
    }

    cellOutline(cells);
    paintCells(ctx, cells, (alpha == null ? 1 : alpha) * stepAlpha(fade), PAL.bug);
  }

  // ---- Zumbido: ondas de som (forma de onda dobrada em anel) + riscos de vibração ----
  /**
   * u = vida 0..1, R = raio do golpe (com Área). O comprimento de onda é fixo em pixels:
   * mais área = mais lóbulos, não lóbulos gigantes.
   */
  function drawBuzz(ctx, x, y, R, u, time, alpha) {
    R = Math.max(PX * 16, R || 66);
    const t = time || 0;
    const cells = new Map();
    const rOf = p => R * (0.26 + 0.74 * outCubic(p));

    for (let i = 0; i < 3; i++) {
      const p = c01((u - i * 0.1) / 0.66);
      if (p <= 0 || p >= 1) continue;
      const r = rOf(p);
      const amp = PX * (1.4 + 2.2 * (1 - p));
      const lobes = Math.max(8, Math.round(r * 6.2832 / (PX * 11)));
      const ph = t * 38 + i * 2;
      const n = Math.ceil(r * 6.2832 / (PX * 0.7));
      const drop = Math.floor(p * 2.2);
      for (let k = 0; k < n; k++) {
        const a = k / n * 6.2832;
        if (Math.sin(a * 3 + i * 2.1 + t * 3) > 0.62) continue;       // o anel falha em trechos, como arco de som
        const wv = Math.sin(a * lobes + ph);
        const rr = r + amp * wv;
        const rank = Math.max(2, (wv > 0.55 ? 5 : wv > -0.25 ? 4 : 3) - drop);
        const ca = Math.cos(a), sa = Math.sin(a) * 0.82;
        cellPut(cells, x + ca * rr, y + sa * rr, rank);
        cellPut(cells, x + ca * (rr + PX), y + sa * (rr + PX), Math.max(2, rank - 1));
        if (p < 0.5) cellPut(cells, x + ca * (rr - PX), y + sa * (rr - PX), Math.max(2, rank - 1));
      }
    }

    // riscos de tremor na frente da onda
    const pl = c01(u / 0.66);
    if (pl > 0 && pl < 1) {
      const r0 = rOf(pl) + PX * 4;
      const flick = Math.floor(t * 22);
      for (let j = 0; j < 12; j++) {
        if (H(j, flick, 3) < 0.4) continue;
        const a = (j / 12) * 6.2832 + (H(j, flick % 4, 7) - 0.5) * 0.35;
        const len = PX * (2 + Math.floor(H(j, flick, 5) * 4));
        for (let s = 0; s < len; s += PX) {
          cellPut(cells, x + Math.cos(a) * (r0 + s), y + Math.sin(a) * (r0 + s) * 0.82, s + PX >= len ? 5 : 4);
        }
      }
    }

    paintCells(ctx, cells, (alpha == null ? 1 : alpha) * stepAlpha(1 - u * 0.85), PAL.bug);
  }

  // ---- Megacuerno: pinça de besouro-hércules (chifre do tórax por cima, chifre da cabeça por baixo) ----
  const MEGAHORN_SCALE = 0.7;
  /** Parâmetro `hornReach` do desenho / hitbox a partir do raio de área do golpe. */
  function megahornHornReach(areaRadius) {
    const R = areaRadius || 0;
    return Math.max(56, R * 1.5 * MEGAHORN_SCALE);
  }
  /** Alcance visual do Megacuerno (bate com o hitbox em combat.js). */
  function hornMetrics(hornReach) {
    const r = Math.max(56, hornReach || 56);
    return {
      len: r * 1.75,
      baseHalf: PX * Math.min(16, 12 + r / 11)
    };
  }

  /**
   * Origem = boca na frente do Pokémon. prog = vida 0..1 (investida e recuo).
   * O chifre grande fica sempre por cima na tela, mesmo mirando para a esquerda.
   */
  function drawHorn(ctx, x, y, angle, reach, prog) {
    const cells = new Map();
    const u = prog == null ? 0.35 : prog;
    const met = hornMetrics(reach);
    const ext = u < 0.3 ? outCubic(u / 0.3) : 1 - 0.07 * c01((u - 0.5) / 0.5);
    const L = met.len * Math.max(0.14, ext);
    const H0 = met.baseHalf;
    const Hs = Math.min(H0 * 1.3, Math.max(H0, met.len * 0.21)) * 1.05 * (0.6 + 0.4 * ext);
    const ca = Math.cos(angle), sa = Math.sin(angle);
    let ux = -sa, uy = ca;
    if (uy > 0.001 || (Math.abs(uy) <= 0.001 && ux < 0)) { ux = -ux; uy = -uy; }
    const sgnUp = (ux * -sa + uy * ca) > 0 ? 1 : -1;          // a normal da fita aponta para cima?
    const at = (f, l) => [x + ca * f + ux * l, y + sa * f + uy * l];
    const sc = Math.max(0.8, Hs / (PX * 14));                  // dentes crescem devagar com o tamanho

    const sample = (p0, p1, p2) => {
      const len = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * 1.15;
      const n = Math.max(12, Math.ceil(len / (PX * 0.6)));
      const pts = [];
      for (let i = 0; i <= n; i++) { const b = bez2(p0, p1, p2, i / n); pts.push(at(b[0], b[1])); }
      return pts;
    };

    // pescoço: une os dois chifres à frente do Pokémon
    const neckL = Math.max(PX * 6, L * 0.11);
    for (let f = 0; f <= neckL; f += PX * 0.5) {
      const lat = Hs * (0.8 - 0.2 * (f / neckL));
      for (let l = -lat; l <= lat; l += PX * 0.5) {
        const edge = Math.abs(l) > lat - PX * 1.2 || f > neckL - PX;
        const p = at(f, l);
        cellPut(cells, p[0], p[1], edge ? 2 : l > lat * 0.55 ? 5 : l > 0 ? 4 : 3);
      }
    }

    // chifre do tórax: arco grande que desce na ponta
    const up0 = [0, Hs * 0.46], up1 = [L * 0.52, Hs * 1.3], up2 = [L, Hs * 0.1];
    const upPts = sample(up0, up1, up2);
    const hwUp = t => Hs * 0.4 * Math.pow(1 - t, 0.7);
    ribbon(cells, upPts, hwUp, (q, t, i) => {
      const qu = q * sgnUp;
      if (t > 0.9) return qu > -0.3 ? 5 : 4;
      if (qu > 0.55) return (i % 9 < 6) ? 5 : 4;               // brilho do casco, com falhas
      return qu > -0.1 ? 4 : qu > -0.65 ? 3 : 2;
    });
    // dentes na face de baixo do chifre grande
    [0.5, 0.62, 0.74, 0.86].forEach((tt, j) => {
      const i = Math.round(tt * (upPts.length - 1));
      spike(cells, upPts[i], -ux, -uy, hwUp(tt) * 0.7, Math.max(1, Math.round(sc * (j < 2 ? 2.6 : 1.8))), 3);
    });

    // chifre da cabeça: mais curto, sobe na ponta
    const lo0 = [0, -Hs * 0.46], lo1 = [L * 0.34, -Hs * 1.1], lo2 = [L * 0.7, -Hs * 0.02];
    const loPts = sample(lo0, lo1, lo2);
    const hwLo = t => Hs * 0.3 * Math.pow(1 - t, 0.75);
    ribbon(cells, loPts, hwLo, (q, t, i) => {
      const qu = q * sgnUp;
      if (t > 0.9) return qu > -0.3 ? 5 : 4;
      if (qu > 0.55) return (i % 9 < 5) ? 5 : 4;
      return qu > -0.1 ? 4 : qu > -0.65 ? 3 : 2;
    });
    [0.52, 0.72].forEach((tt, j) => {
      const i = Math.round(tt * (loPts.length - 1));
      spike(cells, loPts[i], ux, uy, hwLo(tt) * 0.7, Math.max(1, Math.round(sc * (j === 0 ? 2.8 : 1.8))), 3);
    });

    // riscos de velocidade atrás da investida
    if (u < 0.55) {
      const k = 1 - u / 0.55;
      for (const l of [Hs * 1.2, -Hs * 1.2]) {
        const len = L * 0.5 * k;
        for (let f = L * 0.1; f < L * 0.1 + len; f += PX * 0.8) {
          if (Math.floor(f / PX) % 4 === 3) continue;
          const p = at(f, l + (l > 0 ? 1 : -1) * (f / L) * PX * 2);
          cellPut(cells, p[0], p[1], f > L * 0.1 + len - PX * 3 ? 4 : 3);
        }
      }
    }

    // faísca de impacto na ponta
    if (u > 0.26 && u < 0.62) {
      const v = (u - 0.26) / 0.36;
      const tip = at(L, Hs * 0.1);
      sparkRays(cells, tip[0], tip[1], angle, 8, PX * 2, PX * (2 + 6 * (1 - v)));
    }

    cellOutline(cells);
    paintCells(ctx, cells, 1, BEETLE);
  }

  /** Punta de Doble Aguijón. */
  function drawSting(ctx, x, y, angle) {
    const cells = new Map();
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const L = 22;
    const n = Math.max(4, Math.round(L / PX));
    const px = -sa, py = ca;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bx = x + ca * L * t, by = y + sa * L * t;
      cellPut(cells, bx, by, t > 0.7 ? 5 : 3);
      if (t < 0.4) cellPut(cells, bx + px * PX, by + py * PX, 2);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 1, PAL.bug);
  }

  // ---- Viento Plata: rajadas de vento em crescente, com redemoinho na ponta e brilhos de escama ----
  const SILVER = ['#3a4250', '#8b98a8', '#d5dde6', '#f4f7fb', '#ffffff'];
  /**
   * Faixas de vento correm para a frente; as do meio saem antes das da borda, e as pontas
   * formam um crescente. Cada faixa é uma linha ondulada que afina na cauda e enrola na cabeça.
   * O número de faixas segue a largura do cone (espaçamento fixo em pixels); o redemoinho não cresce.
   * prog = vida 0..1 (se faltar, anima por `time`).
   */
  function drawGust(ctx, x, y, angle, radius, arc, time, prog) {
    const span = Math.min(arc || 2.4, 5.2);
    const reach = Math.max(PX * 14, radius || 80);
    const t = time || 0;
    const u = prog == null ? (t * 2.4) % 1 : prog;
    const lanes = Math.max(5, Math.min(11, Math.round(span * reach / (PX * 12))));
    const air = new Map();
    const body = new Map();

    for (let i = 0; i < lanes; i++) {
      const off = lanes > 1 ? i / (lanes - 1) - 0.5 : 0;
      const edge = Math.abs(off) * 2;
      const jit = H(i, 11, 3);
      const delay = 0.16 * Math.pow(edge, 1.25) + jit * 0.07;
      const p = c01((u - delay) / 0.66);
      if (p <= 0) continue;
      const head = reach * (0.16 + 0.84 * (1 - Math.pow(1 - p, 2)));
      const tail = Math.max(reach * 0.08, head - reach * (0.42 + 0.18 * jit) * (1 - 0.45 * p));
      if (head - tail < PX * 3) continue;
      const a0 = angle + off * span * 0.94;
      const dx = Math.cos(a0), dy = Math.sin(a0), nx = -dy, ny = dx;
      const ph = i * 1.7 + t * 9;
      const amp = PX * (1.6 + 1.2 * jit);
      const n = Math.ceil((head - tail) / (PX * 0.7));
      let hx = x, hy = y;
      for (let k = 0; k <= n; k++) {
        const s = k / n;
        if (s < 0.28 && k % 2) continue;                          // cauda pontilhada
        const r = tail + (head - tail) * s;
        const wob = Math.sin(r * 0.05 + ph) * amp * (0.35 + 0.65 * s);
        hx = x + dx * r + nx * wob;
        hy = y + dy * r + ny * wob;
        const rank = Math.max(3, (s > 0.7 ? 5 : s > 0.35 ? 4 : 3) - (p > 0.85 ? 1 : 0));
        const m = s > 0.3 ? body : air;
        cellPut(m, hx, hy, rank);
        if (s > 0.3) { cellPut(body, hx + nx * PX, hy + ny * PX, rank - 1); cellPut(body, hx - nx * PX, hy - ny * PX, rank - 1); }
        if (s > 0.62) { cellPut(body, hx + nx * PX * 2, hy + ny * PX * 2, 3); cellPut(body, hx - nx * PX * 2, hy - ny * PX * 2, 3); }
      }
      // redemoinho: a cabeça enrola para um lado (alternando) e some em espiral
      if (p < 0.95) {
        const sgn = i % 2 ? 1 : -1;
        const steps = 6 + Math.floor(reach / 80);
        let hd = a0, cx = hx, cy = hy;
        for (let j = 1; j <= steps; j++) {
          hd += sgn * (0.12 + 0.075 * j);
          cx += Math.cos(hd) * PX * 1.05;
          cy += Math.sin(hd) * PX * 1.05;
          cellPut(body, cx, cy, j < steps - 1 ? 5 : 4);
          if (j <= 3) cellPut(body, cx - Math.sin(hd) * PX, cy + Math.cos(hd) * PX, 4);
        }
      }
      // brilho de escama prateada na frente da faixa
      if (jit > 0.55 && p < 0.92 && Math.sin(t * 34 + i * 3) > -0.1) {
        const gx = hx + dx * PX * 5 + nx * PX * 3 * (i % 2 ? 1 : -1);
        const gy = hy + dy * PX * 5 + ny * PX * 3 * (i % 2 ? 1 : -1);
        cellPut(body, gx, gy, 5);
        cellPut(body, gx + PX, gy, 4);
        cellPut(body, gx - PX, gy, 4);
        cellPut(body, gx, gy + PX, 4);
        cellPut(body, gx, gy - PX, 4);
      }
    }

    cellOutline(body);
    for (const [k, v] of body) if ((air.get(k) || 0) < v) air.set(k, v);
    paintCells(ctx, air, 1, SILVER);
  }

  function statusOpts(opt) { return opt || {}; }

  /** Gotas caindo e poça azul nos pés. */
  function drawStatusSoak(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const puddle = 10 + Math.min(6, o.stacks || 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      cellPut(cells, x + Math.cos(a) * puddle, y + Math.sin(a) * puddle * 0.45, i % 2 ? 3 : 4);
    }
    const n = 2 + Math.min(3, (o.stacks || 1) >> 1);
    for (let i = 0; i < n; i++) {
      const fall = (time * 1.4 + i * 0.37) % 1;
      const dx = Math.sin(i * 2.2) * 8;
      cellPut(cells, x + dx, y - 18 + fall * 16, fall > 0.7 ? 5 : 4);
      cellPut(cells, x + dx, y - 16 + fall * 16, 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.95, PAL.water);
  }

  /** Arcos amarelos curtos em volta do corpo. */
  function drawStatusPara(ctx, x, y, time) {
    const cells = new Map();
    cellPut(cells, x, y, 5);
    cellPut(cells, x + PX, y, 4);
    cellPut(cells, x, y - PX, 4);
    const flash = (time % 0.4) < 0.18;
    if (flash) {
      for (let i = 0; i < 3; i++) {
        const a0 = time * 3 + i * 2.1;
        for (let s = 0; s < 5; s++) {
          const a = a0 + s * 0.18;
          const r = 14 + i * 4;
          cellPut(cells, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72, s > 3 ? 5 : 4);
        }
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.95, PAL.electric);
  }

  /** Vinhas que sobem do chão até o torso. */
  function drawStatusLeech(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const n = 2 + ((o.stacks || 1) > 3 ? 1 : 0);
    const h = (o.bodyH || 28) * 0.7;
    for (let i = 0; i < n; i++) {
      const side = i === 1 ? 1 : i === 2 ? 0 : -1;
      const pulse = Math.sin(time * 4 + i) * 2;
      const x0 = x + side * 10;
      const y0 = y + (o.bodyH || 20) * 0.35;
      for (let s = 0; s < 6; s++) {
        const t = s / 5;
        const cx = x0 + Math.sin(t * 3 + time * 2) * 3 + pulse * 0.2;
        const cy = y0 - t * h;
        cellPut(cells, cx, cy, t > 0.7 ? 5 : 3);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.95, PAL.grass);
  }

  /** Cristais na borda; congelado deixa o corpo azulado. */
  function drawStatusCold(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    if (o.freeze) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#9ee7ff';
      ctx.beginPath();
      ctx.ellipse(x, y, (o.r || 14) * 1.15, (o.bodyH || 28) * 0.42, 0, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }
    const cells = new Map();
    const n = o.freeze ? 6 : 3 + Math.min(3, (o.stacks || 1) >> 1);
    const bob = o.freeze ? 0 : Math.sin(time * 3) * 1.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + time * 0.4;
      const r = (o.r || 14) + 6;
      const cx = x + Math.cos(a) * r;
      const cy = y + Math.sin(a) * r * 0.65 + bob;
      cellPut(cells, cx, cy, 5);
      cellPut(cells, cx, cy - PX, 4);
      cellPut(cells, cx, cy - PX * 2, 5);
      cellPut(cells, cx + PX, cy, 3);
      cellPut(cells, cx - PX, cy + PX, 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.95, PAL.ice);
  }

  /** Contorno vermelho tracejado. */
  function drawStatusVuln(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const rx = (o.r || 14) + 6;
    const ry = (o.bodyH || 28) * 0.48;
    const spin = time * 2;
    for (let i = 0; i < 12; i++) {
      if ((i + Math.floor(time * 6)) % 2) continue;
      const a = spin + (i / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * rx;
      const py = y + Math.sin(a) * ry;
      cellPut(cells, px, py, 5);
      cellPut(cells, px + PX, py, 4);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.9, PAL.fighting);
  }

  /** Raízes e poeira nos pés. */
  function drawStatusRoot(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const n = 3 + Math.min(2, (o.stacks || 1) >> 1);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const x0 = x + side * (6 + i * 3);
      for (let s = 0; s < 4; s++) {
        cellPut(cells, x0 + side * s * 2, y - s * 2 + Math.sin(time * 2 + i), s > 2 ? 4 : 2);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.92, PAL.ground);
  }

  /** Penas girando e um aro acima da cabeça. */
  function drawStatusBlind(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const head = y - (o.bodyH || 28) * 0.55;
    for (let i = 0; i < 3; i++) {
      const a = time * 2.2 + i * 2.1;
      const px = x + Math.cos(a) * 14;
      const py = head + Math.sin(a) * 6;
      cellPut(cells, px, py, 5);
      cellPut(cells, px + PX, py, 4);
      cellPut(cells, px - PX, py + PX, 3);
    }
    const wob = Math.sin(time * 5) * 2;
    cellPut(cells, x + wob, head - 10, 5);
    cellPut(cells, x + PX + wob, head - 10, 4);
    cellPut(cells, x + wob, head - 10 - PX, 4);
    cellOutline(cells);
    paintCells(ctx, cells, 0.95, PAL.flying);
  }

  /** Espirais roxas sobre a cabeça. */
  function drawStatusConf(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const head = y - (o.bodyH || 28) * 0.62;
    for (let s = 0; s < 8; s++) {
      const t = s / 7;
      const a = time * 4 + t * 4.2;
      const r = 3 + t * 8;
      cellPut(cells, x + Math.cos(a) * r, head + Math.sin(a) * r * 0.55, t > 0.6 ? 5 : 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.92, PAL.psychic);
  }

  /** Rachaduras no corpo, mais linhas quanto mais stacks. */
  function drawStatusShatter(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const lines = 2 + Math.min(3, (o.stacks || 1) >> 1);
    for (let i = 0; i < lines; i++) {
      const a = -0.8 + i * 0.55 + Math.sin(time + i) * 0.05;
      for (let s = 0; s < 5; s++) {
        cellPut(cells, x - 6 + Math.cos(a) * s * 3, y - 4 + Math.sin(a) * s * 3, s === 4 ? 5 : 3);
      }
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.9, PAL.rock);
  }

  /** X roxo; curandeiros soltam partículas que caem. */
  function drawStatusHealCut(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const s = 5;
    for (let i = -s; i <= s; i++) {
      cellPut(cells, x + i, y - (o.bodyH || 24) * 0.15 + i, 4);
      cellPut(cells, x + i, y - (o.bodyH || 24) * 0.15 - i, 5);
    }
    if (o.healer) {
      const fall = (time * 1.6) % 1;
      cellPut(cells, x + 8, y - 10 + fall * 14, 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.9, PAL.dark);
  }

  /** Lascas de metal se soltando. */
  function drawStatusBreak(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const n = 3 + Math.min(3, o.stacks || 1);
    for (let i = 0; i < n; i++) {
      const a = time * 1.6 + i * 1.3;
      const r = (o.r || 12) + 2 + (i % 3);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.55;
      cellPut(cells, px, py, 5);
      cellPut(cells, px + PX, py, 4);
      cellPut(cells, px, py + PX, 3);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.95, PAL.steel);
  }

  /** Aura rosa suave. */
  function drawStatusWeak(ctx, x, y, time, opt) {
    const o = statusOpts(opt);
    const cells = new Map();
    const pulse = 1 + Math.sin(time * 3) * 0.08;
    const rx = ((o.r || 14) + 8) * pulse;
    const ry = (o.bodyH || 28) * 0.5 * pulse;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + time * 0.6;
      cellPut(cells, x + Math.cos(a) * rx, y + Math.sin(a) * ry, i % 3 ? 4 : 5);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.72, PAL.fairy);
  }

  function frac01(v) { return v - Math.floor(v); }

  /**
   * Nevasca em pixels. view {x,y,w,h} no espaço atual do ctx.
   * layer 'far' fica atrás (miúda); 'near' na frente (flocos grandes e cortinas de vento).
   * unit é o tamanho do pixel nesse espaço. power 0..1. Sai só do tempo.
   */
  function drawBlizzard(ctx, view, time, power, layer, unit) {
    if (!view || power <= 0.02 || view.w < 8 || view.h < 8) return;
    const near = layer === 'near';
    const px = unit || PX;
    const count = near ? Math.round(180 + power * 980) : Math.round(220 + power * 640);
    const gust = 0.82 + 0.18 * Math.sin(time * 0.9);
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    ctx.clip();
    if (near && power > 0.12) {
      for (let s = 0; s < 5; s++) {
        const span = view.w + view.w * 0.45;
        const drift = frac01(s * 0.19 + time * (0.045 + s * 0.012) * (0.7 + power));
        const x0 = view.x - view.w * 0.2 + drift * span;
        const width = (46 + s * 18) * (0.8 + power * 0.35);
        const cols = Math.ceil(width / px);
        for (let c = 0; c < cols; c++) {
          const u = c / cols;
          const bell = Math.sin(u * Math.PI);
          ctx.globalAlpha = bell * power * (0.1 + (s % 2) * 0.04);
          ctx.fillStyle = s % 2 ? '#f4fbff' : '#d7e8f4';
          ctx.fillRect(Math.round((x0 + c * px) / px) * px, view.y, px, view.h);
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const n = i + (near ? 8000 : 0);
      const hx = frac01(n * 0.754877666);
      const hy = frac01(n * 0.569840291);
      const depth = near ? 0.55 + frac01(n * 0.37) * 0.45 : frac01(n * 0.41);
      const fall = (near ? 70 + depth * 190 : 40 + depth * 90) * (0.75 + power * 0.5) * gust;
      const wind = (near ? 140 + depth * 260 : 36 + depth * 70) * (0.7 + power * 0.6) * gust;
      const spanX = view.w + 140;
      const spanY = view.h + 140;
      const wobble = Math.sin(time * (1.2 + depth) + n) * px * (near ? 1.4 : 0.6);
      let x = view.x - 70 + ((hx * spanX + time * wind + wobble) % spanX);
      let y = view.y - 70 + ((hy * spanY + time * fall) % spanY);
      x = Math.round(x / px) * px;
      y = Math.round(y / px) * px;
      const kind = n % 7;
      const a = (near ? 0.72 + depth * 0.26 : 0.4 + depth * 0.35) * (0.55 + power * 0.45);
      ctx.globalAlpha = Math.min(1, a);
      ctx.fillStyle = kind > 4 || depth > 0.8 ? '#ffffff' : (depth > 0.35 ? '#eef8ff' : '#d5e6f2');
      if (!near || kind < 3) {
        const cells = near ? (kind === 0 ? 1 : 2) : 1;
        ctx.fillRect(x, y, px * cells, px * cells);
      } else if (kind < 5) {
        const len = px * (3 + (n % 3));
        ctx.fillRect(x, y, len, Math.max(px, near ? 2 : px));
        ctx.globalAlpha = Math.min(1, a * 0.4);
        ctx.fillRect(x - px, y, px, px);
      } else {
        ctx.fillRect(x, y, px, px * (2 + (n % 2)));
      }
    }
    ctx.restore();
  }

  /** Lascas de gelo saindo de vários pontos (pontas das asas). Janela t0..t1. */
  function drawIceShards(ctx, time, t0, t1, tips, cell) {
    if (!tips || !tips.length || time < t0) return;
    const px = cell || PX;
    const life = 0.78;
    const per = 22;
    ctx.save();
    for (let p = 0; p < tips.length; p++) {
      const tip = tips[p];
      for (let i = 0; i < per; i++) {
        const stagger = frac01(p * 0.37 + i * 0.21) * 0.14;
        const period = 0.2;
        const local = time - t0 - stagger;
        if (local < 0) continue;
        const wave = Math.floor(local / period);
        const birth = t0 + stagger + wave * period;
        if (birth > t1) continue;
        const age = time - birth;
        if (age < 0 || age > life) continue;
        const ang = (i / per) * Math.PI * 2 + p * 0.55 + wave * 0.31;
        const spd = 210 + ((i * 5 + p * 3) % 8) * 28;
        const x = tip.x + Math.cos(ang) * spd * age;
        const y = tip.y + Math.sin(ang) * spd * age * 0.78 + age * age * 80;
        const a = 1 - age / life;
        const sx = Math.round(x / px) * px;
        const sy = Math.round(y / px) * px;
        const dx = Math.cos(ang) >= 0 ? px : -px;
        const dy = Math.sin(ang) >= 0 ? px : -px;
        ctx.globalAlpha = a;
        ctx.fillStyle = '#9fe7ff';
        ctx.fillRect(sx, sy, px, px);
        ctx.fillRect(sx + dx, sy + dy, px, px);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + dx, sy, px, px);
        if ((i + wave) % 3 === 0) ctx.fillRect(sx + dx * 2, sy + dy * 2, px, px);
      }
    }
    ctx.restore();
  }

  /**
   * Estilhaços de gelo, um por vez, em volta inteira. O ângulo de cada tiro
   * anda pelo círculo (razão áurea) para não deixar um setor sempre livre.
   * reach(ang) devolve o alcance já cortado no obstáculo. pass 'behind' só
   * desenha o que vai para o fundo; 'front', o que vem para a câmera.
   */
  function drawIceBarrage(ctx, x, y, time, opt) {
    const o = opt || {};
    const gap = o.gap > 0 ? o.gap : 0.06;
    const speed = o.speed || 400;
    const reach = o.reach;
    const pass = o.pass || 'all';
    const sortY = o.sortY == null ? y : o.sortY;
    const hide = o.hide;
    const max = o.max || 480;
    if (!reach || time < 0) return;
    const gold = Math.PI * (3 - Math.sqrt(5));
    const last = Math.floor(time / gap);
    const first = Math.max(0, last - Math.ceil((max / speed + 0.22) / gap) - 2);
    ctx.save();
    for (let i = first; i <= last; i++) {
      const age = time - i * gap;
      if (age < 0) continue;
      const ang = i * gold;
      const spd = speed * (0.86 + frac01(i * 0.618033988) * 0.28);
      const len = Math.max(36, reach(ang));
      const fly = len / spd;
      const dist = Math.min(spd * age, len);
      const c = Math.cos(ang), s = Math.sin(ang);
      const px = x + c * dist;
      const py = y + s * dist;
      const layer = s < -0.18 ? 'behind' : (s > 0.18 ? 'front' : (py < sortY ? 'behind' : 'front'));
      if (pass !== 'all' && pass !== layer) continue;
      if (hide && hide(px, py, ang)) continue;
      const sx = Math.round(px);
      const sy = Math.round(py);
      if (age >= fly) {
        const boom = age - fly;
        if (boom > 0.16) continue;
        const a = 1 - boom / 0.16;
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 6, 6);
        ctx.fillStyle = '#bff3ff';
        ctx.fillRect(sx - 8, sy - 2, 4, 4);
        ctx.fillRect(sx + 6, sy, 4, 4);
        ctx.fillRect(sx - 2, sy - 8, 4, 4);
        ctx.fillRect(sx, sy + 6, 4, 4);
        continue;
      }
      ctx.globalAlpha = 1;
      const blot = (dist, size, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(sx + Math.round(c * dist) - (size >> 1), sy + Math.round(s * dist) - (size >> 1), size, size);
      };
      blot(-18, 5, '#0c3344');
      blot(-9, 5, '#0c3344');
      blot(0, 4, '#0c3344');
      blot(8, 4, '#0c3344');
      blot(15, 3, '#0c3344');
      blot(-18, 3, '#1a6d8a');
      blot(-9, 3, '#49b6d4');
      blot(0, 3, '#d8f4ff');
      blot(8, 3, '#ffffff');
      blot(15, 2, '#ffffff');
    }
    ctx.restore();
  }

  /**
   * Cone de nevasca. reach(ang) devolve o alcance naquele ângulo (já cortado
   * no obstáculo). spread é o meio-ângulo em radianos. max é o alcance livre.
   */
  function drawBlizzardCone(ctx, x, y, ang, time, opt) {
    const o = opt || {};
    const spread = o.spread == null ? 0.62 : o.spread;
    const reach = o.reach;
    const max = o.max || 480;
    const speed = o.speed || 320;
    const count = o.count || 860;
    const hide = o.hide;
    if (!reach) return;
    ctx.save();
    const c0 = Math.cos(ang), s0 = Math.sin(ang);
    const covered = (px, py) => hide && hide(px, py);
    for (let i = 0; i < count; i++) {
      const n = i + 11;
      const u = frac01(n * 0.618033988);
      const signed = (u - 0.5) * 2;
      const lane = Math.sign(signed) * Math.pow(Math.abs(signed), 1.15);
      const a = ang + lane * spread;
      const len = Math.max(18, reach(a));
      const span = Math.min(len, 360);
      const along = (time * speed + frac01(n * 0.173) * span) % len;
      const side = Math.sin(time * 3.4 + n * 0.55) * (3 + along * 0.02);
      const px = x + Math.cos(a) * along + Math.cos(a + 1.5708) * side;
      const py = y + Math.sin(a) * along + Math.sin(a + 1.5708) * side;
      if (covered(px, py)) continue;
      const edge = Math.abs(lane);
      const core = edge < 0.55;
      const hit = along > len - 18 && len < max * 0.94;
      const sx = Math.round(px);
      const sy = Math.round(py);
      ctx.globalAlpha = hit ? 1 : (core ? 0.96 : 0.78);
      ctx.fillStyle = hit || edge < 0.3 ? '#ffffff' : (edge > 0.75 ? '#d7ecf8' : '#f4fbff');
      const kind = n % 6;
      const s = hit ? 8 : (core ? (kind < 2 ? 8 : 6) : (kind < 3 ? 6 : 4));
      ctx.fillRect(sx, sy, s, s);
      if (kind > 3 && !hit) {
        const bx = Math.cos(a) * 4;
        const by = Math.sin(a) * 4;
        if (!covered(px - bx, py - by)) {
          ctx.globalAlpha = 0.45;
          ctx.fillRect(sx - Math.round(bx), sy - Math.round(by), 4, 4);
        }
      }
    }
    for (let i = 0; i < 64; i++) {
      const lane = (i / 63) * 2 - 1;
      const a = ang + lane * spread * 0.98;
      const len = reach(a);
      if (len > max * 0.94) continue;
      const jx = ((i * 5) % 9) - 4;
      const jy = ((i * 3) % 7) - 3;
      const sx = Math.round(x + Math.cos(a) * (len - 6) + jx);
      const sy = Math.round(y + Math.sin(a) * (len - 6) + jy);
      if (covered(sx, sy)) continue;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, 8, 6);
      ctx.fillRect(sx + 4, sy - 3, 4, 4);
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#f7fdff';
    if (!covered(x, y)) ctx.fillRect(Math.round(x - 3), Math.round(y - 3), 7, 7);
    const mx = x + c0 * 10, my = y + s0 * 10;
    if (!covered(mx, my)) ctx.fillRect(Math.round(mx - 2), Math.round(my - 2), 5, 5);
    ctx.restore();
  }

  /** Neve assentada no chão. cover 0..1 faz os flocos aparecerem e ficarem. */
  function drawSnowcap(ctx, originX, originY, tile, time, cover) {
    if (cover <= 0.04) return;
    const px = PX;
    ctx.save();
    for (let i = 0; i < 160; i++) {
      const appear = (i % 19) / 19;
      if (cover < appear) continue;
      const lx = ((i * 19) % 23) - 11;
      const ly = ((i * 11) % 23) - 11;
      if (lx * lx + ly * ly > 132) continue;
      const x = originX + lx * tile + ((i * 5) % 8) / 8 * tile;
      const y = originY + ly * tile + ((i * 3) % 6) / 6 * tile;
      const glint = 0.82 + 0.18 * Math.sin(time * 1.1 + i * 0.7);
      ctx.globalAlpha = (0.4 + (i % 3) * 0.16) * glint * Math.min(1, cover * 1.25);
      ctx.fillStyle = i % 4 === 0 ? '#ffffff' : '#e7f6ff';
      const s = px * (i % 5 === 0 ? 3 : 2);
      ctx.fillRect(Math.round(x / px) * px, Math.round(y / px) * px, s, px * (i % 2 ? 1 : 2));
    }
    ctx.restore();
  }

  /**
   * Tornado de gelo. Funil oco: ponta estreita no chão, boca larga no topo.
   * x,y é o chão. spin 1 ou -1. power 0..1.
   */
  function drawIceTornado(ctx, x, y, time, opt) {
    const o = opt || {};
    const spin = o.spin || 1;
    const power = o.power == null ? 1 : o.power;
    const scale = o.scale || 1;
    if (power <= 0.04) return;
    const t = time || 0;
    const H = 158 * scale;
    const sway = Math.sin(t * 1.8) * 7 * scale;
    const flat = 0.36;
    ctx.save();
    ctx.globalAlpha = 0.34 * power;
    ctx.fillStyle = '#152028';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 22 * scale * power, 8 * scale * power, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
    const cells = new Map();
    const radAt = (k) => {
      const mouth = Math.pow(k, 1.25);
      return (14 + 58 * mouth) * scale * (0.7 + 0.3 * power);
    };
    const blob = (px, py, a, rank, big) => {
      const s = big ? 3 : 2;
      for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) {
        cellPut(cells, px + dx * PX, py + dy * PX, dx + dy === 0 ? rank : Math.max(2, rank - 1));
      }
      const tx = -Math.sin(a) * spin;
      const ty = Math.cos(a) * spin * flat;
      cellPut(cells, px + tx * PX * 2, py + ty * PX * 2, Math.max(2, rank - 1));
      cellPut(cells, px + tx * PX * 4, py + ty * PX * 4, 2);
    };
    for (let i = 0; i < 32; i++) {
      const a = t * 3.8 * spin + i * 1.67;
      const rad = (12 + (i % 4) * 4) * scale * power;
      blob(x + Math.cos(a) * rad, y + Math.sin(a) * rad * flat, a, i % 4 === 0 ? 5 : 4, i % 5 === 0);
    }
    const bands = 20;
    for (let i = 0; i < bands; i++) {
      const k = i / (bands - 1);
      const rad = radAt(k);
      const py0 = y - 6 - k * H;
      const ax = x + sway * k;
      const n = k > 0.72 ? 12 : (k < 0.22 ? 6 : 8);
      const ang0 = t * (7.2 - k * 2) * spin + k * 2.6;
      for (let b = 0; b < n; b++) {
        const a = ang0 + b * (6.2832 / n) + ((i + b) % 5) * 0.05;
        const wob = 0.88 + 0.12 * Math.sin(t * 2.8 + b * 1.3 + i);
        const px = ax + Math.cos(a) * rad * wob;
        const py = py0 + Math.sin(a) * rad * flat * wob;
        const lit = Math.cos(a - t * 1.4 * spin) > 0.15;
        const rank = lit ? (k > 0.78 ? 5 : 4) : 3;
        blob(px, py, a, rank, k > 0.8);
      }
    }
    for (let i = 0; i < 12; i++) {
      const k = frac01(t * 0.4 + i * 0.19);
      const rad = Math.max(16 * scale, radAt(k) * (0.72 + (i % 3) * 0.1));
      const a = t * 5.4 * spin + i * 2.399;
      const px = x + sway * k + Math.cos(a) * rad;
      const py = y - k * (H + 8) + Math.sin(a) * rad * flat;
      blob(px, py, a, 5, true);
    }
    cellOutline(cells);
    paintCells(ctx, cells, 0.97, PAL.ice);
  }

  /** Estaca de gelo saindo do chão. height em px de mundo. A ponta aponta para cima. */
  function drawIceStake(ctx, x, y, height, alpha) {
    const h = height | 0;
    if (h < 3 || alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#152028';
    ctx.fillRect(x - 4, y - 1, 8, 3);
    ctx.fillStyle = '#0c3344';
    ctx.fillRect(x - 3, y - h, 6, h);
    ctx.fillStyle = '#3aa8c8';
    ctx.fillRect(x - 2, y - h + 3, 4, Math.max(2, h - 6));
    ctx.fillStyle = '#e7f8ff';
    ctx.fillRect(x - 1, y - h, 3, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y - h, 1, 2);
    ctx.restore();
  }

  const BEAM_DRAW = {};      // formas de rayo con desenho propio (vfx-water.js)

  return { PAL, MOVE, colors: colorsOf, SHAPES, BEAM_DRAW, draw, sprite, drawPulse, drawArcBolt, drawSkyBolt, drawZapOrb, drawFireTongue, drawLick, drawHexFlame, drawHexSpread, drawCreep, drawShadowRise, drawGhostling, drawGhostTongue, drawBoneShatter, drawThiefRun, drawThiefBurst, drawCurseFlame, drawVortexBlast, GL_MOUTH_DY, drawMeteor, drawFireball, drawFireTornado, drawFireFeather, drawThunderShock, drawElectroBall, drawLightningPulse, drawSignalBeam, drawSwarm, megahornHornReach, hornMetrics, drawHorn, drawSting, drawGust, drawMandibles, drawBuzz,
           drawBlizzard, drawIceShards, drawSnowcap, drawBlizzardCone, drawIceBarrage, drawIceTornado, drawIceStake,
           drawStatusSoak, drawStatusPara, drawStatusLeech, drawStatusCold, drawStatusVuln, drawStatusRoot, drawStatusBlind, drawStatusConf, drawStatusShatter, drawStatusHealCut, drawStatusBreak, drawStatusWeak,
           forMove, forType, isDir, spins, frames, prototypes, attackShape, skipsArea };
})();
