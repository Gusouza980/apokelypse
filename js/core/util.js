/* ============ util.js — helpers compartidos ============ */
window.G = window.G || {};

/** Altura a la que vuelan proyectiles y efectos sobre el plano del suelo. */
G.LIFT = 18;

/** Multiplicador de vida, ataque y velocidad al jugar con la forma shiny. */
G.SHINY_STAT = 1.15;

/** Fuente UI (prueba: Silkscreen; antes Pixelify Sans local). */
G.FONT_FAMILY = 'Silkscreen';
/** Silkscreen ocupa más que Pixelify: escala global de tamaños (canvas). */
G.FONT_SCALE = 0.875;
G.FONT = `${G.FONT_FAMILY},"Segoe UI",system-ui,sans-serif`;
G.font = (weight, sizePx) => {
  const px = Math.max(6, Math.round(sizePx * G.FONT_SCALE));
  return `${weight} ${px}px ${G.FONT}`;
};

G.U = {
  clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
  lerp(a, b, t) { return a + (b - a) * t; },
  rand(a, b) { return a + Math.random() * (b - a); },
  randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },

  /** Elige n elementos distintos al azar. */
  pickN(arr, n) {
    const c = arr.slice();
    const out = [];
    while (out.length < n && c.length) out.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]);
    return out;
  },

  /** Un elemento al azar con peso `wFn(item)` (≥ 0). Si todos pesan 0, `pick`. */
  pickWeighted(arr, wFn) {
    if (!arr || !arr.length) return undefined;
    let total = 0;
    const ws = new Array(arr.length);
    for (let i = 0; i < arr.length; i++) {
      const w = Math.max(0, +wFn(arr[i]) || 0);
      ws[i] = w;
      total += w;
    }
    if (total <= 0) return this.pick(arr);
    let r = Math.random() * total;
    for (let i = 0; i < arr.length; i++) {
      r -= ws[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  },

  /** n elementos distintos con peso `wFn`. */
  pickWeightedN(arr, n, wFn) {
    const c = arr.slice();
    const out = [];
    while (out.length < n && c.length) {
      const x = this.pickWeighted(c, wFn);
      out.push(x);
      const i = c.indexOf(x);
      if (i >= 0) c.splice(i, 1);
    }
    return out;
  },

  dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); },
  dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },

  /** Normaliza un vector; devuelve [0,0] si es nulo. */
  norm(x, y) { const m = Math.hypot(x, y); return m > 1e-6 ? [x / m, y / m] : [0, 0]; },

  /** Interpolación independiente del framerate. */
  damp(a, b, rate, dt) { return b + (a - b) * Math.exp(-rate * dt); },

  /** Hash determinista 2D -> [0,1). Para generar el mapa siempre igual. */
  hash(x, y, seed = 0) {
    // Todo en enteros de 32 bits con Math.imul: es la función más llamada
    // al hornear el mapa, y así V8 no sale nunca de la ruta rápida.
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  },

  /** Vida, ataque y velocidad de un Pokémon (la forma shiny suma un 15 %). */
  monStats(mon, shiny) {
    const pa = mon.pa != null ? mon.pa : mon.atk;
    const sa = mon.sa != null ? mon.sa : mon.atk;
    if (!shiny) return { hp: mon.hp, atk: mon.atk, spd: mon.spd, pa, sa, df: mon.df, sd: mon.sd };
    const pct = Math.round(G.SHINY_STAT * 100);
    return {
      hp: Math.round(mon.hp * pct / 100),
      atk: Math.round(mon.atk * pct) / 100,
      pa: Math.round(pa * pct) / 100,
      sa: Math.round(sa * pct) / 100,
      spd: Math.round(mon.spd * pct / 100),
      df: mon.df, sd: mon.sd
    };
  },

  /** Stats del compañero en una run: maestría al base + shiny + IVs + papel evolutivo.
   *  `mastery` false (PvP) deja el base sin maestría. */
  playStats(mon, shiny, iv, mastery) {
    let st = this.monStats(mon, false);
    if (mastery !== false && G.Mastery) st = G.Mastery.addBase(st, mon);
    if (shiny) {
      const pct = Math.round(G.SHINY_STAT * 100);
      st = {
        hp: Math.round(st.hp * pct / 100),
        atk: Math.round(st.atk * pct) / 100,
        pa: Math.round(st.pa * pct) / 100,
        sa: Math.round(st.sa * pct) / 100,
        spd: Math.round(st.spd * pct / 100),
        df: st.df, sd: st.sd
      };
    }
    const k = G.Evo && G.Evo.playMul ? G.Evo.playMul(mon.dex) : 1;
    if (k !== 1) {
      st = {
        hp: Math.round(st.hp * k),
        atk: Math.round(st.atk * k * 100) / 100,
        pa: Math.round(st.pa * k * 100) / 100,
        sa: Math.round(st.sa * k * 100) / 100,
        spd: Math.round(st.spd * k),
        df: st.df, sd: st.sd
      };
    }
    if (!G.IVs) return st;
    const v = iv != null ? G.IVs.parse(iv) : G.IVs.of(mon.dex);
    return G.IVs.apply(st, v || G.IVs.neutral());
  },

  /** "3:07" a partir de segundos. */
  mmss(s) {
    const m = Math.floor(s / 60);
    return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  },

  /** Colores de tipo Pokémon (para proyectiles, tags y efectos). */
  TYPE_COLOR: {
    normal: '#b0a99f', fire: '#ff7b3d', water: '#4b9bff', grass: '#5fcb6a',
    electric: '#ffd33d', ice: '#7fe0e0', fighting: '#e0533d', poison: '#b45ec4',
    ground: '#d6b25c', flying: '#9bb8ff', psychic: '#ff5f9e', bug: '#a3c43d',
    rock: '#bfa96b', ghost: '#7a6bc4', dragon: '#6b58ff', dark: '#6b5c52',
    steel: '#a8b8c4', fairy: '#ff9ed8'
  },

  TYPE_NAME: {
    normal: 'Normal', fire: 'Fuego', water: 'Agua', grass: 'Planta',
    electric: 'Eléctrico', ice: 'Hielo', fighting: 'Lucha', poison: 'Veneno',
    ground: 'Tierra', flying: 'Volador', psychic: 'Psíquico', bug: 'Bicho',
    rock: 'Roca', ghost: 'Fantasma', dragon: 'Dragón', dark: 'Siniestro',
    steel: 'Acero', fairy: 'Hada'
  }
};

/** Trégua de 3 s no começo de toda luta de chefe (fenda e chefe final): ninguém leva dano, nem o chefe nem o jogador. */
G.Grace = {
  t: 0,
  SECONDS: 3,
  start(sec) { this.t = sec == null ? this.SECONDS : sec; },
  tick(dt) { if (this.t > 0) this.t = Math.max(0, this.t - dt); },
  on() { return this.t > 0; },
  reset() { this.t = 0; },
  /** Escudo luminoso em volta dos jogadores e dos chefes enquanto dura a trégua (espaço do mundo). */
  draw(ctx) {
    if (this.t <= 0 || !G.Game || !G.EnemyMgr) return;
    const now = performance.now() / 1000;
    const fade = Math.min(1, this.t / 0.5);
    const shield = (x, y, h, col) => {
      const cy = y - h * 0.5, rx = Math.max(20, h * 0.62), ry = Math.max(26, h * 0.78);
      const pulse = 0.75 + 0.25 * Math.sin(now * 9);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, cy, ry * 0.2, x, cy, ry * 1.15);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.7, col.replace('A', (0.16 * pulse * fade).toFixed(3)));
      g.addColorStop(1, col.replace('A', '0'));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, cy, rx * 1.2, ry * 1.2, 0, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 0.85 * pulse * fade;
      ctx.strokeStyle = col.replace('A', '1');
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = 0.5 * fade;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) {
        const a = now * 2.2 + i * 1.0472;
        ctx.fillRect(Math.round(x + Math.cos(a) * rx) - 1, Math.round(cy + Math.sin(a) * ry) - 1, 3, 3);
      }
      ctx.restore();
    };
    for (const p of G.Game.everyone()) if (p && !p.dead) shield(p.x, p.y, p.bodyH || 30, 'rgba(160,220,255,A)');
    for (const e of G.EnemyMgr.all()) if ((e.finale || e.riftBossDex) && !e.dead) shield(e.x, e.y, e.bodyH || 60, 'rgba(255,225,140,A)');
  }
};
