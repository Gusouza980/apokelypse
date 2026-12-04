/* ============ season.js — evento temporal ============
 * Interruptor único. Para volver a la interfaz de siempre, deja id en null.
 * Temas: 'halloween' (css/season-halloween.css) y 'natal' (css/season-natal.css,
 * llega con la fatia 2). Cada tema pone su clase `season-<id>` en html/body y
 * sus colores de canvas en HUDS. `on()` = hay algún evento; `is(tema)` = ese tema.
 * Quitar el <script> y los <link> también apaga el evento: sin este archivo,
 * la HUD usa los colores de siempre.
 */
G.Season = (() => {
  let id = 'natal';
  const THEMES = ['halloween', 'natal'];

  const HUD_HALLOWEEN = {
    allyFill: 'rgba(16,6,10,.84)',
    allyStroke: 'rgba(255,150,60,.6)',
    allyName: '#fff1e0',
    allyLvl: '#ffb020',
    allyXp: '#ff9a2e',
    allyLbl: '#d7b59a',
    radar: 'rgba(255,154,46,.7)',
    radarSoft: 'rgba(255,154,46,.28)',
    radarDot: '#ff9a2e',
    hint: 'rgba(232,196,160,.6)',
    dockFill: 'rgba(22,8,12,.78)',
    dockStroke: 'rgba(255,140,40,.38)',
    dockTitle: '#f0c49a',
    slotFill: 'rgba(12,6,10,.88)',
    slotEmpty: 'rgba(12,6,10,.45)',
    slotStroke: 'rgba(255,160,70,.32)',
    slotEmptyStroke: 'rgba(255,160,70,.16)',
    itemFill: 'rgba(48,22,8,.92)',
    itemStroke: '#ffb020',
    pauseFill: 'rgba(20,8,12,.82)',
    pauseStroke: '#e87820',
    pauseMark: '#ffe7c4',
    xp0: '#ff6a00',
    xp2: '#a855f7',
    boss: '#ff9a2e',
    bossGrad: 'linear-gradient(90deg,#ff7a18,#ffd56a)'
  };

  // Natal: noche azul fría con rojo navideño, verde pino, dorado y blanco nieve
  // (mismas claves que Halloween; el CSS está en css/season-natal.css).
  const HUD_NATAL = {
    allyFill: 'rgba(8,16,38,.86)',
    allyStroke: 'rgba(229,52,60,.62)',
    allyName: '#f4fbff',
    allyLvl: '#ffd23f',
    allyXp: '#4fe08a',
    allyLbl: '#a8c4e0',
    radar: 'rgba(255,106,106,.72)',
    radarSoft: 'rgba(255,106,106,.26)',
    radarDot: '#ff6a6a',
    hint: 'rgba(244,250,255,.9)',
    dockFill: 'rgba(8,16,38,.8)',
    dockStroke: 'rgba(47,184,106,.5)',
    dockTitle: '#cfe8ff',
    slotFill: 'rgba(6,12,30,.9)',
    slotEmpty: 'rgba(6,12,30,.45)',
    slotStroke: 'rgba(127,224,160,.34)',
    slotEmptyStroke: 'rgba(127,224,160,.15)',
    itemFill: 'rgba(64,14,22,.92)',
    itemStroke: '#ffd23f',
    pauseFill: 'rgba(8,16,38,.84)',
    pauseStroke: '#e5343c',
    pauseMark: '#f4fbff',
    xp0: '#ff4d5a',
    xp2: '#ffd23f',
    boss: '#ff6a6a',
    bossGrad: 'repeating-linear-gradient(-45deg,rgba(255,255,255,.2) 0 6px,transparent 6px 12px),linear-gradient(90deg,#e5343c,#ff7a6a 55%,#ffd23f)'
  };
  const HUDS = { halloween: HUD_HALLOWEEN, natal: HUD_NATAL };
  const THEME_COLOR = { halloween: '#12080e', natal: '#0a1430' };

  function on() { return THEMES.includes(id); }
  function is(theme) { return id === theme; }

  /** Música de la pantalla de inicio: suspense en Halloween, villancico en Natal. */
  function menuTrack() { return is('halloween') ? 'haunt' : is('natal') ? 'natal' : 'village'; }

  /** Música del bioma en partida: el mismo tema de suspense durante Halloween. */
  function runTrack(biome) {
    if (is('halloween')) return 'haunt';
    if (is('natal') && G.XmasRun && G.XmasRun.running()) return 'natal-run';   // Run de Navidad: tema propio
    if (is('natal')) { const n = G.NATAL_BIOME_MUSIC; return n[(((biome | 0) % n.length) + n.length) % n.length]; }
    const b = biome | 0;
    return G.BIOME_MUSIC[((b % G.BIOME_MUSIC.length) + G.BIOME_MUSIC.length) % G.BIOME_MUSIC.length];
  }

  function paint(key, fallback) {
    const hud = HUDS[id];
    return hud && hud[key] != null ? hud[key] : fallback;
  }

  function apply() {
    for (const t of THEMES) {
      document.documentElement.classList.toggle('season-' + t, id === t);
      if (document.body) document.body.classList.toggle('season-' + t, id === t);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[id] || '#0a1430');
  }

  function pumpkins(pl) { return pl && pl.pumpkins ? (pl.pumpkins | 0) : 0; }
  /** Moeda do Natal na run (Bastões de Doce): se ganha com os presentes (fatia 1). */
  function candy(pl) { return pl && pl.candy ? (pl.candy | 0) : 0; }

  /** ~50 calabazas cada 2500 derrotas (2 % por abate). Sólo con el evento activo. */
  const KILL_RATE = 50 / 2500;
  /** Legendario de grieta (e.legend): 20 % de soltar 10 calabazas de golpe. */
  const LEGEND_RATE = 0.2;
  const LEGEND_PUMPKINS = 10;

  /* ---- Natal: presentes ----
   * Un enemigo suelta un regalo (pickup 'gift') con GIFT_RATE; élites, jefes y legendarios
   * siempre sueltan uno dorado. Al cogerlo el anfitrión tira el dado (rollGift) y quien lo
   * coge recibe Bastones de caramelo (candy) y/o un potenciador temporal (G.Buffs). */
  const GIFT_RATE = 1 / 140;
  const GIFT_BUFFS = [
    { id: 'gift_spd', stats: { spd: 0.25 }, dur: 12, label: 'Regalo: velocidad', color: '#7fe0ff' },
    { id: 'gift_atk', stats: { atk: 0.3 }, dur: 12, label: 'Regalo: ataque', color: '#ff7b6d' },
    { id: 'gift_def', stats: { def: 0.3 }, dur: 12, label: 'Regalo: defensa', color: '#9ad0ff' },
    { id: 'gift_regen', stats: { regen: 2 }, dur: 10, label: 'Regalo: regeneración', color: '#5fe08a' },
    { id: 'gift_magnet', magnet: true, label: 'Regalo: imán', color: '#ff9ed8' }
  ];
  const BUFF_BY = {};
  for (const b of GIFT_BUFFS) BUFF_BY[b.id] = b;

  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  /** @returns {{c:number,b:string,gold:boolean}} candy a dar y id de potenciador ('' si no hay). */
  function rollGift(gold) {
    const pickBuff = () => GIFT_BUFFS[Math.floor(Math.random() * GIFT_BUFFS.length)].id;
    if (gold) return { c: randInt(8, 12), b: pickBuff(), gold: true };
    return Math.random() < 0.5 ? { c: randInt(2, 4), b: '', gold: false } : { c: 0, b: pickBuff(), gold: false };
  }

  /* Abrir presente (só visual): confete vermelho/verde/dourado que sobe e cai, alguns flocos
   * de neve descendo devagar e, no dourado, estrelinhas. Poucas partículas, escaladas pela
   * qualidade de efeitos (G.Settings.fx: 0 baixo .. 2 alto). */
  const CONFETTI = ['#e5343c', '#ff8a7e', '#2fb86a', '#7fe0a0', '#ffd23f', '#fff4b0'];
  function giftBurst(x, y, gold) {
    const fx = G.FX;
    if (!fx || !fx.px) return;
    const dens = [0.4, 0.7, 1][(G.Settings && G.Settings.fx) | 0] || 1;
    const nConf = Math.max(4, Math.round((gold ? 22 : 14) * dens));
    for (let i = 0; i < nConf; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = 70 + Math.random() * (gold ? 120 : 90);
      fx.px(x + (Math.random() - 0.5) * 8, y, CONFETTI[i % CONFETTI.length], {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, grav: 260, drag: 0.93,
        life: 0.55 + Math.random() * 0.4, size: Math.random() < 0.45 ? 2 : 1
      });
    }
    const nFlake = Math.max(2, Math.round((gold ? 7 : 4) * dens));
    for (let i = 0; i < nFlake; i++) {
      fx.px(x + (Math.random() - 0.5) * 30, y - 10 - Math.random() * 14, i % 2 ? '#ffffff' : '#cfe8ff', {
        vx: (Math.random() - 0.5) * 24, vy: 8 + Math.random() * 14, drag: 0.98, life: 0.9 + Math.random() * 0.5
      });
    }
    if (gold && fx.twinkle) for (let i = 0; i < 3; i++) fx.twinkle(x + (Math.random() - 0.5) * 34, y - 6 - Math.random() * 20);
  }

  /* ---- Amigo secreto (cooperativo) ----
   * En cooperativo (no PvP) un regalo que recoges va a un compañero vivo al azar, sin decir de
   * quién es. Quien lo da recibe unos Bastones de caramelo de regalo (GIVE_BONUS); quien lo
   * recibe se lleva el premio completo. En solitario el regalo es para ti, como siempre. */
  const GIVE_BONUS = { normal: 2, gold: 4 };

  /** Quien da el regalo cobra su bonus (local; el anfitrión avisa al invitado por la red). */
  function giveBonus(unit, gold) {
    if (!unit) return;
    const n = gold ? GIVE_BONUS.gold : GIVE_BONUS.normal;
    unit.candy = (unit.candy | 0) + n;
    unit.giftsGiven = (unit.giftsGiven | 0) + 1;
    if (G.FX) G.FX.dmgText(unit.x, unit.y - (unit.bodyH || 16) - 10, '+' + n, '#ff6a6a', true);
    if (G.UI && G.UI.toast) G.UI.toast(G.T('Regalo enviado a un amigo secreto'));
  }

  /* Lazo de "amigo secreto" que queda ~1,5 s sobre quien recibe (pixel art 9×7, a G.Sprites.PX). */
  const BOW_ART = [
    '.kk...kk.',
    'kHRk.kRHk',
    'kRRRkRRRk',
    '.krrYrrk.',
    '..kRkRk..',
    '.kRk.kRk.',
    '.kk...kk.'
  ];
  const BOW_PAL = {
    normal: { k: '#1b1528', H: '#ff8a7e', R: '#e5343c', r: '#a0182c', Y: '#ffd23f' },
    gold:   { k: '#1b1528', H: '#fffbd0', R: '#ffe04a', r: '#d0961a', Y: '#e5343c' }
  };
  const bowCv = {};
  function bowSprite(gold) {
    const key = gold ? 'gold' : 'normal';
    if (bowCv[key]) return bowCv[key];
    const cv = document.createElement('canvas');
    cv.width = BOW_ART[0].length; cv.height = BOW_ART.length;
    const c = cv.getContext('2d'), pal = BOW_PAL[key];
    BOW_ART.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) { c.fillStyle = pal[ch]; c.fillRect(x, y, 1, 1); } }));
    return (bowCv[key] = cv);
  }

  const fxDens = () => [0.4, 0.7, 1][(G.Settings && G.Settings.fx) | 0] || 1;
  const fxCalm = () => !!(G.Settings && G.Settings.get && G.Settings.get('calm'));
  const GIFT_LIFT = 14;      // el regalo sale/llega a la altura del cuerpo, no de los pies
  const TRAIL_N = 6, TRAIL_COL = ['#e5343c', '#2fb86a', '#ffd23f'], TRAIL_GOLD = ['#ffd23f', '#fff4b0', '#e5343c'];

  /** Jugador más cercano a (x, y) (para que el lazo siga a quien recibió); null si nadie está cerca. */
  function nearestUnit(x, y) {
    const list = G.Coop && G.Coop.active && G.Coop.players ? G.Coop.players() : [G.Game && G.Game.player];
    let best = null, bd = 90 * 90;
    for (const u of list) {
      if (!u) continue;
      const d = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  /** Lazo sobre quien recibe: cae con un rebote, flota y se apaga a escalones. */
  function giftBow(x, y, gold) {
    const fx = G.FX, PX = G.Sprites.PX;
    const unit = nearestUnit(x, y);
    fx.custom({
      life: 1.5,
      draw(ctx, o, u) {
        const cv = bowSprite(gold), w = cv.width * PX, h = cv.height * PX;
        const bx = unit ? unit.x : x, by = (unit ? unit.y - (unit.bodyH || 16) * 0.8 : y - 30) - 4;   // bodyH sobra un poco: 0,8 queda sobre la cabeza
        // Entra desde arriba con un rebote (0–0,2 s), flota y sale en 0,35 s.
        const t = o.t;
        const drop = t < 0.12 ? -10 * (1 - t / 0.12) : t < 0.22 ? -3 * Math.sin((t - 0.12) / 0.1 * Math.PI) : 0;
        const bob = fxCalm() ? 0 : Math.round(Math.sin(t * 6) * 0.8) * PX;
        ctx.globalAlpha = u > 0.77 ? (u > 0.9 ? 0.33 : 0.66) : 1;
        const prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cv, Math.round((bx - w / 2) / PX) * PX, Math.round((by - h / 2 + drop) / PX) * PX + bob, w, h);
        ctx.imageSmoothingEnabled = prev;
        ctx.globalAlpha = 1;
      }
    });
  }

  /** Llegada: anillo, confeti en abanico y un destello de rayos de píxel. */
  function giftLand(x, y, gold) {
    const fx = G.FX, PX = G.Sprites.PX, dens = fxDens();
    fx.ring(x, y + GIFT_LIFT, 6, gold ? 64 : 44, gold ? '#ffd23f' : '#ff6a6a', 0.38, 3);
    if (gold) fx.ring(x, y + GIFT_LIFT, 4, 40, '#fff4b0', 0.3, 2);
    const n = Math.max(5, Math.round((gold ? 20 : 12) * dens));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + Math.random() * 0.4, sp = 60 + Math.random() * (gold ? 110 : 80);
      fx.px(x, y, CONFETTI[i % CONFETTI.length], {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, grav: 240, drag: 0.92,
        life: 0.45 + Math.random() * 0.35, size: Math.random() < 0.4 ? 2 : 1
      });
    }
    if (gold && fx.twinkle) for (let i = 0; i < 2; i++) fx.twinkle(x + (Math.random() - 0.5) * 26, y - 4 - Math.random() * 14);
    if (fxCalm()) return;
    // Destello: 8 rayos de puntos que se abren y se apagan (0,24 s).
    fx.custom({
      life: 0.24,
      draw(ctx, o, u) {
        ctx.globalAlpha = u < 0.5 ? 1 : 0.5;
        ctx.fillStyle = gold ? '#fff4b0' : '#ffffff';
        const r0 = 4 + u * (gold ? 22 : 16), len = gold ? 3 : 2;
        for (let k = 0; k < 8; k++) {
          const a = k * 0.7854, c = Math.cos(a), s = Math.sin(a);
          for (let j = 0; j < len; j++) {
            const rr = r0 + j * PX * 1.5;
            ctx.fillRect(Math.round((x + c * rr) / PX) * PX, Math.round((y + s * rr) / PX) * PX, PX, PX);
          }
        }
        ctx.globalAlpha = 1;
      }
    });
  }

  /**
   * Vuelo del regalo de quien lo da a quien lo recibe, en coordenadas del mundo (sólo visual).
   * Lo llama el anfitrión y, por la red ('gf'), los invitados. El regalo (el mismo sprite del suelo)
   * hace una parábola de ~0,6–0,8 s balanceándose, deja confeti/nieve detrás y estalla al llegar;
   * luego un lazo flota ~1,5 s sobre quien lo recibió.
   */
  function giftFlight(x1, y1, x2, y2, gold) {
    const fx = G.FX;
    if (!fx || !fx.custom || !G.Pickups || !G.Pickups.giftSprite) {
      if (fx) fx.ring(x2, y2, 6, gold ? 70 : 46, gold ? '#ffd23f' : '#ff6a6a', 0.4, 3);
      return;
    }
    gold = !!gold;
    const PX = G.Sprites.PX;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const arcH = Math.min(110, 34 + dist * 0.22);
    const sy1 = y1 - GIFT_LIFT, sy2 = y2 - GIFT_LIFT;
    const rate = (gold ? 90 : 60) * fxDens() * (fxCalm() ? 0.5 : 1);   // partículas de estela por segundo
    const pos = (o, u) => {
      const e = 0.5 - 0.5 * Math.cos(Math.PI * u);           // sale y llega suave
      o.gx = x1 + (x2 - x1) * e; o.gy = y1 + (y2 - y1) * e;  // en el suelo (para la sombra)
      o.h = arcH * 4 * e * (1 - e);
      o.x = o.gx; o.y = sy1 + (sy2 - sy1) * e - o.h;
    };
    fx.custom({
      life: 0.6 + Math.min(0.2, dist / 1500), acc: 0, tw: 0,
      step(o, dt, u) {
        pos(o, u);
        o.acc += rate * dt;
        while (o.acc >= 1) {
          o.acc -= 1;
          const r = Math.random();
          const col = r < 0.22 ? (Math.random() < 0.5 ? '#ffffff' : '#cfe8ff') : CONFETTI[(Math.random() * CONFETTI.length) | 0];
          fx.px(o.x + (Math.random() - 0.5) * 12, o.y + (Math.random() - 0.5) * 10, col, {
            vx: (Math.random() - 0.5) * 30, vy: -10 + Math.random() * 20, grav: r < 0.22 ? 20 : 120, drag: 0.95,
            life: 0.3 + Math.random() * 0.35, size: Math.random() < 0.3 ? 2 : 1
          });
        }
        if (gold && fx.twinkle) { o.tw -= dt; if (o.tw <= 0) { o.tw = 0.14; fx.twinkle(o.x + (Math.random() - 0.5) * 18, o.y + (Math.random() - 0.5) * 16); } }
      },
      draw(ctx, o, u) {
        if (o.x == null) pos(o, u);
        const cv = G.Pickups.giftSprite(gold), w = cv.width * PX, h = cv.height * PX;
        // Sombra en el suelo: se encoge y aclara con la altura.
        const k = 1 - Math.min(1, o.h / 120);
        const sw = Math.round((8 + 6 * k)) * PX / 2;
        ctx.globalAlpha = 0.14 + 0.14 * k;
        ctx.fillStyle = '#000';
        const sx = Math.round(o.gx / PX) * PX, syy = Math.round(o.gy / PX) * PX;
        ctx.fillRect(sx - sw, syy - PX, sw * 2, PX * 2);
        ctx.fillRect(sx - sw + PX, syy - PX * 2, sw * 2 - PX * 2, PX * 4);
        if (gold) {
          ctx.globalAlpha = 0.24 + Math.sin(o.t * 22) * 0.08;
          ctx.fillStyle = '#ffe14d';
          ctx.beginPath(); ctx.arc(o.x, o.y, 16, 0, 6.2832); ctx.fill();
        }
        // Estela de cinta: puntos de píxel en las posiciones anteriores del arco (rojo/verde/dorado),
        // más pequeños y tenues cuanto más atrás. Se lee siempre, aunque haya pocas partículas.
        const tmp = {};
        for (let j = 1; j <= TRAIL_N; j++) {
          const uj = u - j * 0.045;
          if (uj <= 0) break;
          pos(tmp, uj);
          const s = (j < 3 ? 2 : 1) * PX;
          ctx.globalAlpha = j < 3 ? 1 : j < 5 ? 0.66 : 0.33;
          ctx.fillStyle = gold ? TRAIL_GOLD[j % 3] : TRAIL_COL[j % 3];
          ctx.fillRect(Math.round(tmp.x / PX) * PX - s / 2, Math.round(tmp.y / PX) * PX - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        // Balanceo a escalones (pixel art): -0,2 · 0 · 0,2 rad, más ligero cerca del suelo.
        const ang = fxCalm() ? 0 : Math.round(Math.sin(o.t * 16) * 1.4) * 0.2 * (0.4 + 0.6 * (1 - k));
        const cx = Math.round(o.x / PX) * PX, cy = Math.round(o.y / PX) * PX;
        const prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        if (ang) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.drawImage(cv, -w / 2, -h / 2, w, h); ctx.restore(); }
        else ctx.drawImage(cv, cx - w / 2, cy - h / 2, w, h);
        ctx.imageSmoothingEnabled = prev;
      },
      end() {
        giftLand(x2, sy2, gold);
        giftBow(x2, y2, gold);
      }
    });
  }

  /** Aplica el resultado a un jugador local (anfitrión o invitado). */
  function applyGift(unit, g) {
    if (!unit || !g) return;
    const T = G.T || (x => x);
    const fx = G.FX;
    const top = unit.y - (unit.bodyH || 16) - 10;
    if (g.secret) {
      if (fx) fx.dmgText(unit.x, top - 24, T('¡Amigo secreto!'), '#ffd23f', true);
      if (G.Audio) G.Audio.sfx('present');
    }
    giftBurst(unit.x, unit.y - (unit.bodyH || 16) * 0.5, !!g.gold);
    if (g.c > 0) {
      unit.candy = (unit.candy | 0) + g.c;
      if (fx) { fx.dmgText(unit.x, top, '+' + g.c, '#ff6a6a', true); fx.ring(unit.x, unit.y, 6, g.gold ? 70 : 46, g.gold ? '#ffd23f' : '#ff6a6a', 0.4, 3); }
    }
    const b = BUFF_BY[g.b];
    if (b) {
      if (b.magnet) { if (G.Pickups) G.Pickups.pullAll(); }
      else if (G.Buffs) G.Buffs.cast(unit, { id: b.id, stacks: 1, dur: b.dur, stats: b.stats, type: 'ice' });
      if (fx) { fx.dmgText(unit.x, top - (g.c > 0 ? 12 : 0), T(b.label), b.color, true); fx.ring(unit.x, unit.y, 8, 60, b.color, 0.45, 3); }
    }
  }

  function dropGift(enemy) {
    if (!enemy || !G.Pickups) return;
    const gold = !!(enemy.boss || enemy.elite || enemy.legend);
    if (!gold && Math.random() >= GIFT_RATE) return;
    G.Pickups.drop('gift', enemy.x, enemy.y, gold ? 1 : 0);
  }

  function onKill(pl, enemy) {
    if (!pl) return;
    if (G.Watch && G.Watch.viewing) return;
    if (G.Coop && G.Coop.active && !G.Coop.isHost) return;
    if (is('natal')) {
      dropGift(enemy);
      // Enemigo de hielo: se quiebra al caer (el chasquido de hielo se oye sólo cerca de ti).
      if (enemy && G.Audio && enemy.types && enemy.types.includes('ice') && G.Camera && G.Camera.sees(enemy.x, enemy.y, 0)) G.Audio.sfx('iceBreak');
      return;
    }
    if (!is('halloween')) return;
    let n = 0;
    if (enemy && enemy.legend && Math.random() < LEGEND_RATE) n += LEGEND_PUMPKINS;
    if (Math.random() < KILL_RATE) n += 1;
    if (!n) return;
    pl.pumpkins = (pl.pumpkins | 0) + n;
    if (!enemy || !G.FX) return;
    const cy = enemy.y - (enemy.bodyH || 16) * 0.5;
    const big = n >= LEGEND_PUMPKINS;
    G.FX.dmgText(enemy.x, cy - 10, '+' + n, '#ffb020', true);
    G.FX.ring(enemy.x, enemy.y, big ? 8 : 5, big ? 52 : 30, '#ff9a2e', big ? 0.48 : 0.32, big ? 3 : 2);
  }

  apply();

  return { on, is, paint, apply, pumpkins, candy, rollGift, applyGift, giveBonus, giftFlight, giftRate: GIFT_RATE, menuTrack, runTrack, onKill, killRate: KILL_RATE, legendRate: LEGEND_RATE, legendPumpkins: LEGEND_PUMPKINS };
})();
