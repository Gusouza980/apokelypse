/* ============ rift-boss.js — IA, intro y ataques de lendarios de fenda únicos ============
 * Cooperativo: solo el host ejecuta drive(). Los peligros (Hazards) se replican
 * y cada ordenador hiere solo a su Pokémon. El reloj de 150 s no corre durante
 * la cinemática (rift.js arenaTick sale antes de sumar arena.t).
 */
G.RiftBoss = (() => {
  const ZAPDOS = 145;
  const MOLTRES = 146;
  /** Pilares 2×2 en tiles respecto al centro de la arena (cobertura). */
  const ZAPDOS_PILLARS = [[-6, -3], [6, -3], [-5, 5], [5, 5]];
  /** Parches secos (centro, radio en tiles). */
  const ZAPDOS_DRY = [[0, 4, 2.4], [-7, 0, 2.0], [7, 0, 2.0], [0, -6, 2.2]];
  const SHOCK_N = 15;
  const SHOCK_WIND = 1.8;
  const INTRO_MARKS = [
    [2.15, 0.2, 2.2], [2.55, 2.4, 4.6], [2.95, 4.1, 1.4], [3.4, 5.5, 6.2],
    [3.85, 1.1, 3.4], [4.3, 3.3, 5.1], [4.85, 0.6, 1.8], [5.4, 4.8, 4.2],
    [6.15, 2.0, 6.8], [6.7, 5.9, 2.6]
  ];
  const SKY_SPOTS = [
    [-4.2, -1.6], [3.6, -2.4], [-1.2, 2.8], [5.1, 1.4],
    [-5.4, 2.2], [1.8, -5.2], [0.4, 5.4], [-2.6, -4.1]
  ];
  /** Pilares 2×2 da cratera (canto noroeste do bloco, tiles locais). */
  const MOLTRES_PILLARS = [[-6, -2], [5, -2], [-2, -6], [-2, 5]];
  const MOLTRES_INTRO_MARKS = [
    [2.25, 0.4, 3.2], [2.7, 1.8, 5.4], [3.15, 3.2, 2.1], [3.6, 4.6, 6.0],
    [4.1, 5.5, 3.6], [4.7, 0.9, 4.8], [5.3, 2.6, 1.6], [5.9, 4.0, 5.8]
  ];

  let intro = null; // { dex, t, dur, done, fired }
  let strikes = [];
  let veil = 0;
  let introFlash = 0;
  let rayKick = 0;

  const authority = () => !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);
  const tile = () => G.Tiles.T * G.Sprites.PX;
  const arenaOf = () => (G.Rift && G.Rift.arena) || null;
  const lerp = (a, b, t) => a + (b - a) * t;
  const boltFrame = () => (performance.now() / 1000 * 16) | 0;

  function spec(dex) { return G.RiftBosses ? G.RiftBosses.byDex(dex) : null; }
  function pillarTiles() { return ZAPDOS_PILLARS; }
  function dryPatches() { return ZAPDOS_DRY; }
  function moltresPillars() { return MOLTRES_PILLARS; }

  function spokeDist(x, y) {
    let best = 99;
    for (let n = 0; n < 4; n++) {
      const th = Math.PI / 4 + n * Math.PI / 2;
      const d = Math.abs(x * Math.sin(th) - y * Math.cos(th));
      if (d < best) best = d;
    }
    return best;
  }

  /**
   * Célula da cratera (lx/ly = tile relativo ao centro).
   * A ponte é só o tile da diagonal cujo centro cai em 4,6–5,4 (o 3,3).
   * A faixa 4,5–5,6 do plano não pega tile nenhum; 4,4–6,5 engolia o rio inteiro.
   */
  function moltresCell(lx, ly) {
    for (const [px, py] of MOLTRES_PILLARS) {
      if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return 'wall';
    }
    const cx = lx + 0.5, cy = ly + 0.5;
    const rad = Math.hypot(cx, cy);
    if (rad < 2.3) return 'floor';
    if (rad >= 7.8) return 'liquid';
    if (!(rad >= 4.6 && rad <= 5.4) && spokeDist(cx, cy) <= 0.55) return 'liquid';
    return 'floor';
  }

  function moltresBridge(lx, ly) {
    const cx = lx + 0.5, cy = ly + 0.5;
    const rad = Math.hypot(cx, cy);
    return rad >= 4.6 && rad <= 5.4 && spokeDist(cx, cy) <= 0.55;
  }

  function moltresSector(lx, ly) {
    let ang = Math.atan2(ly + 0.5, lx + 0.5) + Math.PI / 4;
    if (ang < 0) ang += Math.PI * 2;
    return Math.floor(ang / (Math.PI / 2)) % 4;
  }

  function tileLocal(wx, wy) {
    const a = arenaOf();
    if (!a) return null;
    const ts = tile();
    return { a, ts, lx: Math.floor(wx / ts) - a.tx, ly: Math.floor(wy / ts) - a.ty };
  }

  /** ¿Pie del jugador en suelo seco de la arena Zapdos? (píxeles mundo) */
  function isZapdosDry(wx, wy) {
    const a = G.World && G.World.arena;
    if (!a || !a.th || a.th.layout !== 'zapdos') return true;
    const ts = tile();
    const lx = (wx - (a.tx * ts + ts / 2)) / ts;
    const ly = (wy - (a.ty * ts + ts / 2)) / ts;
    for (const [cx, cy, r] of ZAPDOS_DRY) {
      if (Math.hypot(lx - cx, ly - cy) <= r) return true;
    }
    return false;
  }

  function bossEnt() {
    const a = arenaOf();
    if (!a || !G.EnemyMgr) return null;
    if (a.bossId) {
      const e = G.EnemyMgr.get(a.bossId);
      if (e && !e.dead) return e;
    }
    const want = (a && a.dex) || ZAPDOS;
    for (const e of G.EnemyMgr.all()) {
      if (!e.dead && e.dex === want) return e;
    }
    return null;
  }

  function resetIntro() {
    intro = null;
    strikes = [];
    veil = 0;
    introFlash = 0;
  }

  /** Cinemática de entrada antes del combate (Zapdos). En todos los clientes. */
  function startIntro(arena) {
    if (!arena || (arena.dex !== ZAPDOS && arena.dex !== MOLTRES)) return;
    const sp = spec(arena.dex);
    const dark = (sp && sp.intro && sp.intro.darkSec) || (arena.dex === MOLTRES ? 2.2 : 2.4);
    const descend = (sp && sp.intro && sp.intro.descendSec) || (arena.dex === MOLTRES ? 5.2 : 5.5);
    intro = { dex: arena.dex, t: 0, dur: dark + descend + 1.2, done: false, fired: {} };
    strikes = [];
    introFlash = 0;
    if (arena.dex === ZAPDOS && G.Weather) G.Weather.force('rain', 180);
    arena.cineT = 0;
    arena.cine = arena.dex === ZAPDOS ? 'zapdos' : 'moltres';
  }

  function introActive() { return !!(intro && !intro.done); }

  function updateIntro(dt, arena) {
    if (!intro || intro.done || !arena) return;
    intro.t += dt;
    arena.cineT = intro.t;
    for (let i = strikes.length - 1; i >= 0; i--) {
      strikes[i].t += dt;
      if (strikes[i].t >= strikes[i].life) strikes.splice(i, 1);
    }
    const ts = tile();
    if (intro.dex === MOLTRES) {
      for (const [m, ang, dist] of MOLTRES_INTRO_MARKS) {
        if (intro.t < m || intro.t >= m + 0.78 || intro.fired[m]) continue;
        intro.fired[m] = 1;
        strikes.push({
          kind: 'meteor',
          x: arena.x + Math.cos(ang) * ts * dist,
          y: arena.y + Math.sin(ang) * ts * dist * 0.72,
          sky: 680, t: intro.t - m, life: 0.78, seed: (m * 1000) | 0
        });
        introFlash = 0.85;
        if (G.Camera) G.Camera.kick(0.5);
        if (G.Audio) G.Audio.sfx('thunder');
      }
    } else {
      for (const [m, ang, dist] of INTRO_MARKS) {
        if (intro.t < m || intro.t >= m + 0.62 || intro.fired[m]) continue;
        intro.fired[m] = 1;
        strikes.push({
          x: arena.x + Math.cos(ang) * ts * dist,
          y: arena.y + Math.sin(ang) * ts * dist * 0.72,
          sky: 760, t: intro.t - m, life: 0.62, seed: (m * 1000) | 0
        });
        introFlash = 0.9;
        if (G.Camera) G.Camera.kick(0.55);
        if (G.Audio) G.Audio.sfx('thunder');
      }
    }
    if (intro.t >= intro.dur) {
      intro.done = true;
      arena.cine = null;
      const e = bossEnt();
      if (e) {
        e.riftCine = false;
        if (authority()) {
          if (intro.dex === MOLTRES) e.moltCd = 1.35;
          else e.zapCd = 1.35;
        }
      }
      G.Spawner.say(intro.dex === MOLTRES ? '¡Moltres ha descendido!' : '¡Zapdos ha descendido!', 2.4, true);
      return;
    }
    if (authority()) {
      if (intro.dex === MOLTRES) placeMoltresIntro(arena);
      else placeIntroBoss(arena);
    }
  }

  function placeIntroBoss(arena) {
    const e = bossEnt();
    if (!e) return;
    const ts = tile();
    const landY = arena.y - ts * 3.5;
    e.riftCine = true;
    e.x = arena.x;
    if (intro.t < 4.2) e.y = landY - 720;
    else if (intro.t < 5.8) e.y = landY - 560;
    else {
      const u = G.U.clamp((intro.t - 5.8) / 3.1, 0, 1);
      const ease = u * u * (3 - 2 * u);
      e.y = lerp(landY - 560, landY, ease);
    }
    e.anim.dir = G.Sprites.dirFromAngle(Math.PI / 2);
    e.anim.loop(intro.t > 5.6 && intro.t < 8.6 ? 'Charge' : 'Idle');
  }

  function placeMoltresIntro(arena) {
    const e = bossEnt();
    if (!e) return;
    const ts = tile();
    const landY = arena.y - ts * 3.5;
    e.riftCine = true;
    e.x = arena.x;
    if (intro.t < 4.2) e.y = landY - 720;
    else if (intro.t < 5.6) e.y = landY - 560;
    else {
      const u = G.U.clamp((intro.t - 5.6) / 3.1, 0, 1);
      const ease = u * u * (3 - 2 * u);
      e.y = lerp(landY - 560, landY, ease);
    }
    e.anim.dir = G.Sprites.dirFromAngle(Math.PI / 2);
    e.anim.loop(intro.t > 5.6 && intro.t < 8.7 ? 'Charge' : 'Idle');
  }

  /** Oscurece la arena. Lo llama rift.js cada frame, también fuera de la cine. */
  function tickAtmosphere(dt) {
    const a = arenaOf();
    let target = 0;
    if (a && a.dex === ZAPDOS && !a.pvp) {
      target = (intro && !intro.done) ? Math.min(0.88, 0.25 + intro.t / 2.4) : 0.26;
    } else if (a && a.dex === MOLTRES && !a.pvp) {
      target = (intro && !intro.done) ? Math.min(0.72, 0.2 + intro.t / 2.2) : 0.22;
    }
    const k = 1 - Math.exp(-Math.max(0, dt) * 2.2);
    veil += (target - veil) * k;
    if (veil < 0.012) veil = 0;
    introFlash = Math.max(0, introFlash - dt * 4.5);
  }

  function power(e, base) {
    const ph = Math.max(1, (e && e.legendPhase) || 1);
    return base * (1 + (ph - 1) * 0.12);
  }

  function victim() {
    if (G.Watch && G.Watch.viewing) return null;
    const pl = G.Game && G.Game.player;
    if (!pl || pl.dead) return null;
    return pl;
  }

  /** Un golpe por ráfaga: los 15 rayos del Thundershock no se apilan. */
  function zapHurt(pl, pct) {
    if (!pl || pl.dead) return;
    const now = performance.now();
    if (pl._zapAt && now - pl._zapAt < 200) return;
    pl._zapAt = now;
    pl.invuln = 0;
    pl.hurt(Math.max(1, pl.maxHp * (pct || 0.12)), null, true);
  }

  function clipRay(x, y, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const max = tile() * 12;
    let prev = tile() * 0.45;
    for (let d = prev + 6; d <= max; d += 6) {
      if (G.World.isWall(x + c * d, y + s * d)) return Math.max(24, prev);
      prev = d;
    }
    return max;
  }

  function holdFace(e, pl, anim) {
    const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
    e.anim.dir = G.Sprites.dirFromAngle(ang);
    e.anim.loop(anim);
    e.touchCd = 0.5;
  }

  function beginCast(e, pl) {
    const pool = G.RiftBosses.attacksForPhase(ZAPDOS, e.legendPhase || 1);
    if (!pool.length || !G.Hazards) return;
    let id = pool[(Math.random() * pool.length) | 0].id;
    if (pool.length > 1 && id === e.zapLast && Math.random() < 0.7) {
      id = pool[(Math.random() * pool.length) | 0].id;
    }
    e.zapLast = id;
    e.zapSide = -(e.zapSide || 1);
    const a = arenaOf();
    if (id === 'thundershock') {
      for (let i = 0; i < SHOCK_N; i++) {
        const ang = -Math.PI / 2 + (i / SHOCK_N) * Math.PI * 2;
        G.Hazards.add({
          kind: 'beam', vis: 'zap-ray', x: e.x, y: e.y, angle: ang, len: clipRay(e.x, e.y, ang), w: 14,
          delay: SHOCK_WIND, end: 1.15, dmg: 1, pct: power(e, 0.16),
          type: 'electric', color: '#ffd33d'
        });
      }
      e.zap = { id, t: 0, dur: 3.05 };
    } else if (id === 'drill-peck') {
      const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
      let dist = Math.max(48, G.U.dist(e.x, e.y, pl.x, pl.y));
      let x1 = e.x + Math.cos(ang) * dist, y1 = e.y + Math.sin(ang) * dist;
      if (a) {
        const max = (a.r - 1.6) * tile();
        const dx = x1 - a.x, dy = y1 - a.y, d = Math.hypot(dx, dy);
        if (d > max) { x1 = a.x + dx / d * max; y1 = a.y + dy / d * max; }
      }
      dist = Math.max(32, Math.hypot(x1 - e.x, y1 - e.y));
      const aim = Math.atan2(y1 - e.y, x1 - e.x);
      G.Hazards.add({
        kind: 'beam', vis: 'zap-peck', x: e.x, y: e.y, angle: aim, len: dist, w: 36,
        delay: 0.55, end: 1.05, dmg: 1, pct: power(e, 0.2),
        type: 'flying', color: '#ffd33d'
      });
      e.zap = { id, t: 0, dur: 2.2, x0: e.x, y0: e.y, x1, y1, ang: aim };
    } else if (id === 'thunderbolt') {
      const ts = tile();
      SKY_SPOTS.forEach((p, i) => {
        const x = (a ? a.x : e.x) + p[0] * ts, y = (a ? a.y : e.y) + p[1] * ts;
        if (G.World.isWall(x, y)) return;
        G.Hazards.add({
          kind: 'zone', vis: 'zap-sky', x, y, r: 30,
          delay: 0.78 + i * 0.28, end: 0.7, dmg: 1, pct: power(e, 0.14),
          type: 'electric', color: '#ffd33d'
        });
      });
      e.zap = { id, t: 0, dur: 3.7 };
    } else if (id === 'zap-cannon') {
      G.Hazards.add({
        kind: 'zone', vis: 'zap-cannon', x: e.x, y: e.y - 28, r: 18,
        delay: 4.8, end: 0.15, dmg: 1, pct: power(e, 0.13),
        type: 'electric', color: '#ffd21a'
      });
      e.zap = { id, t: 0, dur: 4.9 };
    } else if (id === 'high-voltage') {
      const c = a || { x: e.x, y: e.y };
      G.Hazards.add({
        kind: 'zone', vis: 'zap-water', x: c.x, y: c.y, r: tile() * 10, w: 2.15,
        delay: 3.5, end: 0.1, dmg: 1, pct: power(e, 0.26),
        type: 'electric', color: '#9fd4ff'
      });
      e.zap = { id, t: 0, dur: 3.6 };
    }
  }

  function tickCast(e, dt, pl) {
    const z = e.zap;
    z.t += dt;
    if (z.id === 'drill-peck') {
      const wind = G.U.clamp(z.t / 0.55, 0, 1);
      const dash = G.U.clamp((z.t - 0.55) / 0.28, 0, 1);
      const back = G.U.clamp((z.t - 1.35) / 0.7, 0, 1);
      const ease = dash * dash * (3 - 2 * dash);
      e.anim.dir = G.Sprites.dirFromAngle(z.ang);
      e.touchCd = 0.5;
      if (z.t < 0.55) {
        e.x = z.x0 - Math.cos(z.ang) * 18 * wind;
        e.y = z.y0 - Math.sin(z.ang) * 18 * wind;
        e.anim.loop('Charge');
      } else if (back <= 0) {
        e.x = lerp(z.x0, z.x1, ease);
        e.y = lerp(z.y0, z.y1, ease);
        e.anim.loop('Attack');
      } else {
        e.x = lerp(z.x1, z.x0, back);
        e.y = lerp(z.y1, z.y0, back);
        e.anim.loop('Walk');
      }
    } else if (z.id === 'thundershock') holdFace(e, pl, z.t < SHOCK_WIND ? 'Charge' : 'Attack');
    else if (z.id === 'thunderbolt') holdFace(e, pl, 'Charge');
    else if (z.id === 'zap-cannon') holdFace(e, pl, z.t < 0.45 ? 'Charge' : 'Shoot');
    else if (z.id === 'high-voltage') holdFace(e, pl, z.t < 2.4 ? 'Charge' : 'Attack');
    if (z.t >= z.dur) {
      e.zap = null;
      const ph = e.legendPhase || 1;
      e.zapCd = ph >= 3 ? 1.05 : ph === 2 ? 1.45 : 1.9;
    }
  }

  function hover(e, dt, pl, k) {
    const dist = G.U.dist(e.x, e.y, pl.x, pl.y);
    const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
    const spd = e.spd * k;
    let vx, vy;
    if (dist > 300) { vx = Math.cos(ang); vy = Math.sin(ang); }
    else if (dist < 160) { vx = -Math.cos(ang); vy = -Math.sin(ang); }
    else {
      const s = e.zapSide || 1;
      vx = -Math.sin(ang) * s;
      vy = Math.cos(ang) * s;
    }
    e.x += vx * spd * dt;
    e.y += vy * spd * dt;
    e.anim.dir = G.Sprites.dirFromAngle(ang);
    e.anim.loop('Walk', Math.max(0.7, spd / 80));
  }

  function drive(e, dt, pl) {
    if (!e || e.dead || !authority()) return;
    if (e.riftBossDex === MOLTRES) { driveMoltres(e, dt, pl); return; }
    if (e.riftBossDex !== ZAPDOS) return;
    if (!pl) { e.anim.loop('Idle'); return; }
    if (introActive()) {
      e.riftCine = true;
      e.touchCd = 0.6;
      e.anim.loop(intro.t > 5.6 && intro.t < 8.6 ? 'Charge' : 'Idle');
      return;
    }
    e.riftCine = false;
    if (e.zap) { tickCast(e, dt, pl); return; }
    if (e.legendLock > 0) {
      hover(e, dt, pl, 0.4);
      if ((e.zapCd || 0) < 0.7) e.zapCd = 0.7;
      return;
    }
    if (e.zapCd == null) e.zapCd = 1.35;
    e.zapCd -= dt * (1 + ((e.legendPhase || 1) - 1) * 0.15);
    hover(e, dt, pl, e.legendPhase >= 3 ? 1.12 : 1);
    if (e.zapCd <= 0) beginCast(e, pl);
  }

  function onZap(h) {
    const now = performance.now();
    if (h.vis === 'zap-ray') {
      if (now - rayKick > 220) {
        rayKick = now;
        if (G.Camera) G.Camera.kick(0.4);
        if (G.Audio) G.Audio.sfx('thunder');
      }
      return;
    }
    if (h.vis === 'zap-sky') {
      if (G.Camera) G.Camera.kick(0.35);
      if (G.Audio) G.Audio.sfx('thunder');
    }
  }

  function strikeLine(h) {
    if (h.hit || h.t < h.delay) return;
    h.hit = true;
    onZap(h);
    const pl = victim();
    if (pl && G.Hazards.inside(h, pl.x, pl.y, pl.r || 10)) zapHurt(pl, h.pct);
  }

  function tickPeck(h) {
    if (h.t < h.delay || h.t >= h.delay + 0.32) return;
    if (!h._boom && h.t >= h.delay + 0.2) {
      h._boom = 1;
      if (G.Camera) G.Camera.kick(0.45);
    }
    if (h.hit) return;
    const ang = h.angle, len = h.len;
    const x1 = h.x + Math.cos(ang) * len, y1 = h.y + Math.sin(ang) * len;
    const dash = G.U.clamp((h.t - h.delay) / 0.28, 0, 1);
    const ease = dash * dash * (3 - 2 * dash);
    const prev = Math.max(0, ease - 0.18);
    const pl = victim();
    if (!pl || !nearSeg(pl.x, pl.y, lerp(h.x, x1, prev), lerp(h.y, y1, prev), lerp(h.x, x1, ease), lerp(h.y, y1, ease), 34)) return;
    h.hit = true;
    if (G.Camera) G.Camera.kick(0.7);
    if (G.Audio) G.Audio.sfx('boss');
    zapHurt(pl, h.pct);
  }

  function nearSeg(x, y, x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    let t = ((x - x0) * dx + (y - y0) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = x0 + dx * t - x, qy = y0 + dy * t - y;
    return qx * qx + qy * qy <= r * r;
  }

  function hitsRock(x, y) {
    if (G.World.isWall(x, y)) return true;
    const a = arenaOf();
    if (!a) return false;
    const ts = tile();
    for (const [px, py] of ZAPDOS_PILLARS) {
      const cx = a.x + (px + 0.5) * ts, cy = a.y + (py + 0.5) * ts;
      if (Math.hypot(x - cx, y - cy) < ts * 1.35) return true;
    }
    return false;
  }

  function tickCannon(h, dt) {
    if (h.t < 0.35) return;
    if (!h._orbs) {
      h._orbs = [];
      for (let i = 0; i < 3; i++) {
        h._orbs.push({
          x: h.x + (i - 1) * 18, y: h.y, vx: (i - 1) * 40, vy: -30,
          stopped: false, did: false, born: h.t, hist: []
        });
      }
    }
    const pl = (G.Game && G.Game.player) || null;
    const a = arenaOf();
    const max = a ? (a.r - 1.3) * tile() : 0;
    for (const o of h._orbs) {
      if (!o.stopped) {
        if (pl) {
          const dx = pl.x - o.x, dy = pl.y - o.y;
          const d = Math.hypot(dx, dy) || 1;
          o.vx += (dx / d) * 420 * dt;
          o.vy += (dy / d) * 420 * dt;
          const sp = Math.hypot(o.vx, o.vy);
          if (sp > 280) { o.vx *= 280 / sp; o.vy *= 280 / sp; }
        }
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.hist.push([o.x, o.y]);
        if (o.hist.length > 8) o.hist.shift();
        if (hitsRock(o.x, o.y)) {
          o.stopped = true;
          const sp = Math.hypot(o.vx, o.vy) || 1;
          for (let s = 0; s < 8 && G.World.isWall(o.x, o.y); s++) {
            o.x -= (o.vx / sp) * 6;
            o.y -= (o.vy / sp) * 6;
          }
          o.vx = o.vy = 0;
          if (!h._rk) { h._rk = 1; if (G.Camera) G.Camera.kick(0.4); }
        } else if (a && max) {
          const dx = o.x - a.x, dy = o.y - a.y, d = Math.hypot(dx, dy);
          if (d > max) {
            o.stopped = true;
            o.x = a.x + dx / d * max;
            o.y = a.y + dy / d * max;
            o.vx = o.vy = 0;
          }
        }
        if (!o.did && pl && !pl.dead && !(G.Watch && G.Watch.viewing)) {
          const rr = 20 + (pl.r || 10);
          if (G.U.dist2(o.x, o.y, pl.x, pl.y) < rr * rr) {
            o.did = true;
            zapHurt(pl, h.pct);
          }
        }
      }
    }
  }

  function tickWater(h) {
    const strike = h.w || 2.15;
    if (h.hit || h.t < strike) return;
    h.hit = true;
    if (G.Camera) G.Camera.kick(0.55);
    if (G.Audio) G.Audio.sfx('thunder');
    if (G.Game && G.Game.flash) G.Game.flash('#e8f4ff', 0.22);
    const pl = victim();
    if (pl && G.World.isLiquid(pl.x, pl.y) && !isZapdosDry(pl.x, pl.y)) zapHurt(pl, h.pct);
  }

  /** true = este peligro no usa el golpe genérico. */
  function tickVis(h, dt) {
    if (!h || !h.vis) return false;
    if (h.vis.indexOf('molt-') === 0) return tickMolt(h, dt);
    if (h.vis.indexOf('zap-') !== 0) return false;
    if (h.vis === 'zap-ray' || h.vis === 'zap-sky') { strikeLine(h); return true; }
    if (h.vis === 'zap-peck') { tickPeck(h); return true; }
    if (h.vis === 'zap-cannon') { tickCannon(h, dt || 0); return true; }
    if (h.vis === 'zap-water') { tickWater(h); return true; }
    return false;
  }

  function drawRayLane(ctx, h, fillA, strokeA) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    ctx.fillStyle = '#ffd33d';
    ctx.globalAlpha = fillA;
    ctx.fillRect(0, -h.w / 2, h.len, h.w);
    ctx.globalAlpha = strokeA;
    ctx.strokeStyle = '#ffd33d';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(0, -h.w / 2, h.len, h.w);
    ctx.restore();
  }

  /** true = ya se dibujó (no usar el aviso genérico). */
  function drawGround(ctx, h) {
    if (!h || !h.vis) return false;
    if (h.vis.indexOf('molt-') === 0) return drawMoltGround(ctx, h);
    if (h.vis.indexOf('zap-') !== 0) return false;
    if (h.vis === 'zap-ray') {
      if (!h.hit) return false;
      drawRayLane(ctx, h, 0.08, 0.35);
      return true;
    }
    if (h.vis === 'zap-sky') { drawSkyShadow(ctx, h); return true; }
    if (h.vis === 'zap-water') { drawWaterGlow(ctx, h); return true; }
    return true;
  }

  function drawSkyShadow(ctx, h) {
    const left = h.delay - h.t;
    if (!h.hit && left > 0.7) return;
    const grow = h.hit ? 1 : G.U.clamp(1 - left / 0.7, 0, 1);
    const fade = h.hit ? Math.max(0, 0.45 - (h.t - h.delay)) : 0.22 + grow * 0.45;
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#05070e';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + 4, 18 + grow * 16, 7 + grow * 5, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  function drawWaterGlow(ctx, h) {
    const strike = h.w || 2.15;
    const charge = G.U.clamp((h.t - 0.2) / Math.max(0.4, strike - 0.2), 0, 1);
    if (charge <= 0) return;
    const fade = h.t > strike ? Math.max(0.35, 1 - (h.t - strike) / 1.2) : 1;
    const ts = tile();
    const cx = h.x, cy = h.y;
    ctx.save();
    for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
      if (i * i + j * j > 100) continue;
      const x = cx + i * ts, y = cy + j * ts;
      if (!G.World.isLiquid(x, y)) continue;
      const flick = 0.72 + 0.28 * Math.sin(performance.now() / 1000 * 11 + i * 0.7 + j * 1.3);
      ctx.globalAlpha = charge * 0.22 * flick * fade;
      ctx.fillStyle = '#9fd4ff';
      ctx.beginPath();
      ctx.ellipse(x, y, ts * 0.55, ts * 0.36, 0, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawAir(ctx) {
    if (!G.VFX) return;
    const frame = boltFrame();
    for (const s of strikes) {
      const k = 1 - s.t / s.life;
      if (k <= 0) continue;
      if (s.kind === 'meteor') {
        G.VFX.drawMeteor(ctx, s.x, s.y, s.sky, s.t, s.life, s.seed, k > 0.4 ? 1 : 0.55);
        continue;
      }
      const alpha = k > 0.55 ? 1 : k > 0.28 ? 0.62 : 0.28;
      const lean = (G.U.hash(s.seed, 2, 5) - 0.5) * 110;
      G.VFX.drawSkyBolt(ctx, s.x + lean, s.y - s.sky, s.x, s.y, s.seed, frame, alpha);
    }
    const list = G.Hazards ? G.Hazards.all : null;
    if (!list) return;
    for (const h of list) {
      if (!h.vis) continue;
      if (h.vis === 'zap-ray' && h.hit) {
        const age = h.t - h.delay;
        if (age < 0 || age > h.end) continue;
        const u = G.U.clamp(age / 0.28, 0, 1);
        const alpha = age < 0.7 ? 1 : 0.45;
        const d = Math.max(16, h.len * u);
        G.VFX.drawSkyBolt(ctx, h.x, h.y, h.x + Math.cos(h.angle) * d, h.y + Math.sin(h.angle) * d,
          (h.angle * 1000) | 0, frame, alpha, { yellow: true });
      } else if (h.vis === 'zap-sky' && h.hit) {
        const age = h.t - h.delay;
        if (age < 0 || age > h.end) continue;
        const lean = (G.U.hash(h.x | 0, h.y | 0, 2) - 0.5) * 90;
        const alpha = age < 0.24 ? 1 : 0.4;
        G.VFX.drawSkyBolt(ctx, h.x + lean, h.y - 740, h.x, h.y, (h.x + h.y * 3) | 0, frame, alpha, { yellow: true });
      } else if (h.vis === 'zap-peck') drawPeck(ctx, h, frame);
      else if (h.vis === 'zap-cannon' && h._orbs) drawOrbs(ctx, h, frame);
      else if (h.vis === 'zap-water') drawWaterSparks(ctx, h, frame);
      else if (h.vis === 'molt-ray' && h.hit) drawMoltRay(ctx, h, frame);
      else if (h.vis === 'molt-tornado' && h.t >= h.delay) G.VFX.drawFireTornado(ctx, h.x, h.y, h.t, 1);
      else if (h.vis === 'molt-fissure' && h.t >= h.delay) drawFissureFire(ctx, h, frame);
      else if (h.vis === 'molt-feather' && h.t >= h.delay && h._px != null) {
        G.VFX.drawFireFeather(ctx, h._px, h._py, h._ang || h.angle, h.t, 1);
      }
      else if (h.vis === 'molt-burn') drawMoltFlames(ctx, h, frame);
    }
  }

  function drawPeck(ctx, h, frame) {
    const ang = h.angle, len = h.len;
    const x1 = h.x + Math.cos(ang) * len, y1 = h.y + Math.sin(ang) * len;
    if (h.t < h.delay) {
      const wind = h.t / Math.max(0.01, h.delay);
      G.VFX.drawSkyBolt(ctx, h.x, h.y - 30, x1, y1, 77, frame, 0.35 + wind * 0.4, { yellow: true });
      return;
    }
    const dash = G.U.clamp((h.t - h.delay) / 0.28, 0, 1);
    const ease = dash * dash * (3 - 2 * dash);
    const x = lerp(h.x, x1, ease), y = lerp(h.y, y1, ease);
    if (h.t < h.delay + 0.28) {
      G.VFX.drawSkyBolt(ctx, h.x, h.y - 24, x, y - 16, 91, frame, 0.9, { yellow: true });
    }
    if (h.t > h.delay + 0.22 && h.t < h.delay + 0.7) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.2832;
        G.VFX.drawSkyBolt(ctx, x1, y1 - 10, x1 + Math.cos(a) * 70, y1 - 10 + Math.sin(a) * 36, 400 + i * 9, frame, 0.85, { yellow: true });
      }
    }
  }

  function drawOrbs(ctx, h, frame) {
    const time = performance.now() / 1000;
    for (const o of h._orbs) {
      if (o.hist.length > 2) {
        const p = o.hist[0];
        G.VFX.drawSkyBolt(ctx, p[0], p[1], o.x, o.y, (o.born * 10) | 0, frame, 0.7, { yellow: true });
      }
      G.VFX.drawZapOrb(ctx, o.x, o.y, time + o.born, o.stopped ? 0.75 : 1);
      if (o.stopped) {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * 6.2832 + o.born;
          G.VFX.drawSkyBolt(ctx, o.x, o.y, o.x + Math.cos(a) * 54, o.y + Math.sin(a) * 28, 800 + i * 5, frame, 0.55, { yellow: true, amp: 6 });
        }
      }
    }
  }

  function drawWaterSparks(ctx, h, frame) {
    const strike = h.w || 2.15;
    let count = 0, alpha = 0, reach = 18, salt = frame >> 2;
    if (h.t > 0.55 && h.t < strike) { count = 8; alpha = 0.65; reach = 18; }
    else if (h.t >= strike && h.t < h.delay) { count = 26; alpha = 0.9; reach = 28; salt = (frame >> 1) + 40; }
    if (!count) return;
    const ts = tile();
    const limit = ts * 9.2;
    for (let n = 0; n < count; n++) {
      let spark = null;
      for (let t = 0; t < 5 && !spark; t++) {
        const a = G.U.hash(n, salt + t, 1) * 6.2832;
        const d = G.U.hash(n, salt + t, 2) * limit;
        const x = h.x + Math.cos(a) * d;
        const y = h.y + Math.sin(a) * d;
        if (!G.World.isLiquid(x, y)) continue;
        const ang = G.U.hash(n, salt, 3) * 6.2832;
        const len = 12 + G.U.hash(n, salt, 4) * reach;
        const x2 = x + Math.cos(ang) * len;
        const y2 = y + Math.sin(ang) * len * 0.85;
        if (!G.World.isLiquid(x2, y2)) continue;
        spark = { x, y, x2, y2 };
      }
      if (!spark) continue;
      G.VFX.drawSkyBolt(ctx, spark.x, spark.y, spark.x2, spark.y2, 900 + n * 13 + salt, salt, alpha, { yellow: true, amp: 4 });
    }
  }

  function drawOverlay(ctx, w, h) {
    const a = arenaOf();
    if (a && a.dex === MOLTRES && !a.pvp) { drawMoltOverlay(ctx, w, h); return; }
    if (!a || a.dex !== ZAPDOS || a.pvp) return;
    if (veil <= 0.012 && introFlash <= 0) return;
    ctx.save();
    if (veil > 0.012) {
      const g = ctx.createRadialGradient(w / 2, h * 0.38, 40, w / 2, h * 0.45, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(10,16,32,${(veil * 0.08).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(6,10,22,${(veil * 0.55).toFixed(3)})`);
      g.addColorStop(1, `rgba(2,4,12,${Math.min(0.92, veil).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const cloud = ctx.createLinearGradient(0, 0, 0, h * 0.42);
      cloud.addColorStop(0, `rgba(18,28,52,${(veil * 0.85).toFixed(3)})`);
      cloud.addColorStop(1, 'rgba(18,28,52,0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(0, 0, w, h * 0.42);
    }
    if (introFlash > 0) {
      ctx.fillStyle = `rgba(214,232,255,${Math.min(0.34, introFlash * 0.28).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  function driveMoltres(e, dt, pl) {
    if (!pl) { e.anim.loop('Idle'); return; }
    e.touchCd = 0.5;
    if (introActive()) {
      e.riftCine = true;
      e.touchCd = 0.6;
      e.anim.loop(intro.t > 5.6 && intro.t < 8.7 ? 'Charge' : 'Idle');
      return;
    }
    e.riftCine = false;
    if (e.molt) { tickMoltCast(e, dt, pl); return; }
    if (e.legendLock > 0) {
      hover(e, dt, pl, 0.4);
      if ((e.moltCd || 0) < 0.7) e.moltCd = 0.7;
      return;
    }
    if (e.moltCd == null) e.moltCd = 1.35;
    e.moltCd -= dt * (1 + ((e.legendPhase || 1) - 1) * 0.15);
    hover(e, dt, pl, e.legendPhase >= 3 ? 1.12 : 1);
    if (e.moltCd <= 0) beginMoltCast(e, pl);
  }

  function beginMoltCast(e, pl) {
    const pool = G.RiftBosses.attacksForPhase(MOLTRES, e.legendPhase || 1);
    if (!pool.length || !G.Hazards) return;
    let id = pool[(Math.random() * pool.length) | 0].id;
    if (pool.length > 1 && id === e.moltLast && Math.random() < 0.7) {
      id = pool[(Math.random() * pool.length) | 0].id;
    }
    e.moltLast = id;
    e.zapSide = -(e.zapSide || 1);
    const a = arenaOf();
    if (id === 'llamarada') {
      const base = Math.atan2(pl.y - e.y, pl.x - e.x);
      for (const off of [-0.42, 0, 0.42]) {
        const ang = base + off;
        G.Hazards.add({
          kind: 'beam', vis: 'molt-ray', x: e.x, y: e.y, angle: ang, len: clipRay(e.x, e.y, ang), w: 16,
          delay: 1.15, end: 1.05, dmg: 1, pct: power(e, 0.15), type: null, color: '#ff7a2a'
        });
      }
      e.molt = { id, t: 0, dur: 3.4 };
    } else if (id === 'tornado') {
      const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
      let x = e.x + Math.cos(ang) * 78;
      let y = e.y + Math.sin(ang) * 78;
      if (a) {
        const max = (a.r - 2.2) * tile();
        const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy) || 1;
        if (d > max) { x = a.x + dx / d * max; y = a.y + dy / d * max; }
      }
      G.Hazards.add({
        kind: 'zone', vis: 'molt-tornado', x, y, angle: ang, len: 64, r: 96, w: 22,
        delay: 1.05, end: 3.4, dmg: 1, pct: power(e, 0.10), type: null, color: '#ff7a2a'
      });
      e.molt = { id, t: 0, dur: 4.6 };
    } else if (id === 'fisura') {
      const c = a || { x: e.x, y: e.y };
      G.Hazards.add({
        kind: 'zone', vis: 'molt-fissure', x: c.x, y: c.y, r: tile() * 10,
        delay: 1.05, end: 2.15, dmg: 1, pct: power(e, 0.16), type: null, color: '#ff7a2a'
      });
      e.molt = { id, t: 0, dur: 3.4 };
    } else if (id === 'pluma') {
      const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
      let dist = Math.max(180, G.U.dist(e.x, e.y, pl.x, pl.y) + 48);
      if (a) {
        const max = (a.r - 1.8) * tile();
        const ex = e.x + Math.cos(ang) * dist, ey = e.y + Math.sin(ang) * dist;
        const dx = ex - a.x, dy = ey - a.y, d = Math.hypot(dx, dy) || 1;
        if (d > max) dist *= max / d;
      }
      for (const side of [-1, 1]) {
        G.Hazards.add({
          kind: 'zone', vis: 'molt-feather', x: e.x, y: e.y, angle: ang, len: dist, w: side, r: 22,
          delay: 0.35, end: 2.7, dmg: 1, pct: power(e, 0.11), type: null, color: '#ff6a1f'
        });
      }
      e.molt = { id, t: 0, dur: 3.5 };
    } else if (id === 'incendio') {
      const c = a || { x: e.x, y: e.y, tx: 0, ty: 0 };
      const loc = tileLocal(pl.x, pl.y);
      let sector = (Math.random() * 4) | 0;
      if (loc) {
        const rad = Math.hypot(loc.lx + 0.5, loc.ly + 0.5);
        if (moltresCell(loc.lx, loc.ly) === 'floor' && rad >= 2.3 && !moltresBridge(loc.lx, loc.ly)) {
          sector = moltresSector(loc.lx, loc.ly);
        }
      }
      G.Hazards.add({
        kind: 'zone', vis: 'molt-burn', x: c.x, y: c.y, r: tile() * 10, angle: sector, w: 2.1,
        delay: 1.2, end: 3.4, dmg: 1, pct: power(e, 0.22), type: null, color: '#ffb22e'
      });
      e.molt = { id, t: 0, dur: 4.6 };
    }
  }

  function tickMoltCast(e, dt, pl) {
    const z = e.molt;
    z.t += dt;
    if (z.id === 'llamarada') holdFace(e, pl, z.t < 1.15 ? 'Charge' : 'Attack');
    else if (z.id === 'tornado') holdFace(e, pl, z.t < 1.05 ? 'Charge' : 'Attack');
    else if (z.id === 'fisura') holdFace(e, pl, z.t < 1.05 ? 'Charge' : 'Attack');
    else if (z.id === 'pluma') holdFace(e, pl, z.t < 0.35 ? 'Charge' : 'Shoot');
    else if (z.id === 'incendio') holdFace(e, pl, z.t < 1.2 ? 'Charge' : 'Attack');
    if (z.t >= z.dur) {
      e.molt = null;
      const ph = e.legendPhase || 1;
      e.moltCd = ph >= 3 ? 1.05 : ph === 2 ? 1.45 : 1.9;
    }
  }

  function inMoltSector(pl, sector) {
    const loc = tileLocal(pl.x, pl.y);
    if (!loc || moltresCell(loc.lx, loc.ly) !== 'floor') return false;
    if (Math.hypot(loc.lx + 0.5, loc.ly + 0.5) < 2.3) return false;
    if (moltresBridge(loc.lx, loc.ly)) return false;
    return moltresSector(loc.lx, loc.ly) === (sector | 0);
  }

  function inMoltCenter(pl) {
    const loc = tileLocal(pl.x, pl.y);
    if (!loc || moltresCell(loc.lx, loc.ly) === 'wall') return false;
    return Math.hypot(loc.lx + 0.5, loc.ly + 0.5) < 2.3;
  }

  function tickMolt(h, dt) {
    if (h.vis === 'molt-ray') { strikeLine(h); return true; }
    if (h.vis === 'molt-tornado') { tickTornado(h, dt || 0); return true; }
    if (h.vis === 'molt-fissure') { tickFissure(h); return true; }
    if (h.vis === 'molt-feather') { tickFeather(h); return true; }
    if (h.vis === 'molt-burn') { tickMoltBurn(h); return true; }
    return true;
  }

  function hitsMoltRock(x, y) {
    if (G.World.isWall(x, y)) return true;
    const a = arenaOf();
    if (!a) return false;
    const ts = tile();
    for (const [px, py] of MOLTRES_PILLARS) {
      const cx = a.x + (px + 0.5) * ts, cy = a.y + (py + 0.5) * ts;
      if (Math.hypot(x - cx, y - cy) < ts * 1.35) return true;
    }
    return false;
  }

  /** Posição do tornado a partir do tempo, igual em todos os clientes. Para na rocha ou na borda. */
  function placeTornado(h) {
    if (h._x0 == null) { h._x0 = h.x; h._y0 = h.y; }
    const age = Math.max(0, h.t - h.delay);
    const c = Math.cos(h.angle), s = Math.sin(h.angle);
    const dist = age * (h.len || 64);
    const a = arenaOf();
    const max = a ? (a.r - 1.5) * tile() : 1e9;
    let travel = 0;
    for (let d = 8; d <= dist; d += 8) {
      const x = h._x0 + c * d, y = h._y0 + s * d;
      if (hitsMoltRock(x, y)) break;
      if (a && Math.hypot(x - a.x, y - a.y) > max) break;
      travel = d;
    }
    h.x = h._x0 + c * travel;
    h.y = h._y0 + s * travel;
  }

  function tickTornado(h, dt) {
    placeTornado(h);
    if (h.t < h.delay) return;
    if (!h._boom) {
      h._boom = 1;
      if (G.Camera) G.Camera.kick(0.35);
      if (G.Audio) G.Audio.sfx('boss');
    }
    const pl = victim();
    if (!pl) return;
    const pullR = h.r || 96;
    const dx = h.x - pl.x, dy = h.y - pl.y;
    const d = Math.hypot(dx, dy);
    if (d >= pullR || d < 0.5) { pl._riftPull = 0; return; }
    const step = Math.min(Math.max(0, d - 6), 210 * dt);
    if (step > 0) {
      pl.x += dx / d * step;
      pl.y += dy / d * step;
      G.World.collide(pl);
    }
    pl._riftPull = 0.25;
    const core = (h.w || 22) + (pl.r || 8);
    if (G.U.dist2(pl.x, pl.y, h.x, h.y) > core * core) return;
    if (h._next == null || h.t >= h._next) {
      zapHurt(pl, h.pct || 0.1);
      h._next = h.t + 0.5;
    }
  }

  function onSpoke(lx, ly) {
    if (moltresCell(lx, ly) === 'wall') return false;
    const cx = lx + 0.5, cy = ly + 0.5;
    const rad = Math.hypot(cx, cy);
    if (rad < 2.45 || rad > 7.65) return false;
    return spokeDist(cx, cy) <= 1.05;
  }

  function fissureFront(h) {
    const age = h.t - h.delay;
    if (age < 0) return 99;
    if (age < 0.75) return 7.6 + (2.5 - 7.6) * (age / 0.75);
    return 2.5;
  }

  function tickFissure(h) {
    if (h.t < h.delay) return;
    if (!h._boom) {
      h._boom = 1;
      if (G.Camera) G.Camera.kick(0.4);
      if (G.Audio) G.Audio.sfx('thunder');
    }
    const pl = victim();
    if (!pl) return;
    const loc = tileLocal(pl.x, pl.y);
    const rad = loc && onSpoke(loc.lx, loc.ly) ? Math.hypot(loc.lx + 0.5, loc.ly + 0.5) : null;
    if (rad == null || rad + 0.2 < fissureFront(h)) { h._in = 0; return; }
    if (!h._in) {
      h._in = 1;
      zapHurt(pl, h.pct);
      h._next = h.t + 0.5;
      return;
    }
    if (h.t >= h._next) {
      zapHurt(pl, h.pct * (0.06 / 0.16));
      h._next = h.t + 0.5;
    }
  }

  function featherAt(h, u) {
    if (h._x0 == null) { h._x0 = h.x; h._y0 = h.y; }
    const ang = h.angle || 0;
    const dist = h.len || 180;
    const x0 = h._x0, y0 = h._y0;
    const x2 = x0 + Math.cos(ang) * dist, y2 = y0 + Math.sin(ang) * dist;
    const px = -Math.sin(ang), py = Math.cos(ang);
    const bend = (h.w || 1) * 168;
    const cx = (x0 + x2) / 2 + px * bend, cy = (y0 + y2) / 2 + py * bend;
    const a = 1 - u;
    const dx = 2 * a * (cx - x0) + 2 * u * (x2 - cx);
    const dy = 2 * a * (cy - y0) + 2 * u * (y2 - cy);
    return {
      x: a * a * x0 + 2 * a * u * cx + u * u * x2,
      y: a * a * y0 + 2 * a * u * cy + u * u * y2,
      ang: Math.atan2(dy, dx)
    };
  }

  function tickFeather(h) {
    if (h.t < h.delay) return;
    const u = G.U.clamp((h.t - h.delay) / 2.15, 0, 1);
    const p = featherAt(h, u);
    h._px = p.x; h._py = p.y; h._ang = p.ang;
    const pl = victim();
    if (!pl) return;
    const body = 18 + (pl.r || 8);
    if (!h._body && G.U.dist2(p.x, p.y, pl.x, pl.y) < body * body) {
      h._body = 1;
      zapHurt(pl, h.pct);
    }
    const span = 2.15, life = 1.25;
    const nowU = u;
    const oldU = Math.max(0, (h.t - h.delay - life) / span);
    let near = false;
    for (let s = oldU; s <= nowU; s += 0.08) {
      const q = featherAt(h, s);
      if (G.U.dist2(q.x, q.y, pl.x, pl.y) < 26 * 26) { near = true; break; }
    }
    if (!near) return;
    if (h._next == null) h._next = h.delay;
    if (h.t >= h._next) {
      zapHurt(pl, h.pct * (0.07 / 0.11));
      h._next = h.t + 0.5;
    }
  }

  function tickMoltBurn(h) {
    const pl = victim();
    if (!pl) return;
    const sectorOn = h.t >= h.delay && h.t < h.delay + 2.4;
    const centerAt = h.w || 2.1;
    const centerOn = h.t >= centerAt && h.t < centerAt + 1.6;
    const inS = sectorOn && inMoltSector(pl, h.angle);
    const inC = centerOn && inMoltCenter(pl);
    if (!h._igS && h.t >= h.delay && h.t < h.delay + 0.25 && inS) { h._igS = 1; zapHurt(pl, h.pct); }
    if (!h._igS && h.t >= h.delay + 0.25) h._igS = 1;
    if (!h._igC && h.t >= centerAt && h.t < centerAt + 0.25 && inC) { h._igC = 1; zapHurt(pl, h.pct); }
    if (!h._igC && h.t >= centerAt + 0.25) h._igC = 1;
    if (inS || inC) {
      const since = inC && !inS ? centerAt : h.delay;
      if (h._next == null) h._next = since + 0.5;
      if (h.t >= h._next) {
        zapHurt(pl, h.pct * (0.06 / 0.22));
        h._next = h.t + 0.5;
      }
    }
    if ((sectorOn || centerOn) && !h._boom) {
      h._boom = 1;
      if (G.Camera) G.Camera.kick(0.45);
      if (G.Audio) G.Audio.sfx('thunder');
    }
  }

  function drawMoltGround(ctx, h) {
    if (h.vis === 'molt-ray') {
      if (!h.hit) return false;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);
      ctx.fillStyle = '#ff7a2a';
      ctx.globalAlpha = 0.1;
      ctx.fillRect(0, -h.w / 2, h.len, h.w);
      ctx.restore();
      return true;
    }
    if (h.vis === 'molt-tornado') { drawTornadoGround(ctx, h); return true; }
    if (h.vis === 'molt-fissure') { drawFissureGround(ctx, h); return true; }
    if (h.vis === 'molt-feather') { drawFeatherGround(ctx, h); return true; }
    if (h.vis === 'molt-burn') { drawMoltGlow(ctx, h); return true; }
    return true;
  }

  function drawTornadoGround(ctx, h) {
    const live = h.t >= h.delay;
    const R = h.r || 96;
    const k = live ? 1 : G.U.clamp(h.t / Math.max(0.01, h.delay), 0, 1);
    ctx.save();
    ctx.globalAlpha = live ? 0.34 : 0.16 + k * 0.16;
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.arc(h.x, h.y, R, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = live ? 0.72 : 0.35;
    ctx.fillStyle = '#ffb22e';
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.w || 22, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  function drawFissureGround(ctx, h) {
    const a = arenaOf();
    if (!a) return;
    const ts = tile();
    const live = h.t >= h.delay;
    const front = fissureFront(h);
    ctx.save();
    for (let ly = -10; ly <= 10; ly++) for (let lx = -10; lx <= 10; lx++) {
      if (!onSpoke(lx, ly)) continue;
      const rad = Math.hypot(lx + 0.5, ly + 0.5);
      if (live && rad + 0.15 < front) continue;
      ctx.globalAlpha = live ? 0.62 : 0.28;
      ctx.fillStyle = '#ff7a2a';
      const x = a.x + lx * ts, y = a.y + ly * ts;
      ctx.fillRect(x - ts / 2, y - ts / 2, ts, ts);
    }
    ctx.restore();
  }

  function drawFeatherGround(ctx, h) {
    if (h.t < h.delay) return;
    const span = 2.15, life = 1.25;
    const nowU = G.U.clamp((h.t - h.delay) / span, 0, 1);
    const oldU = Math.max(0, (h.t - h.delay - life) / span);
    ctx.save();
    ctx.fillStyle = '#e45a1f';
    for (let u = oldU; u <= nowU; u += 0.07) {
      const p = featherAt(h, u);
      const age = (nowU - u) * span;
      ctx.globalAlpha = Math.max(0.12, 0.5 - age * 0.28);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 4, 16, 7, p.ang, 0, 6.2832);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMoltGlow(ctx, h) {
    const a = arenaOf();
    if (!a) return;
    const ts = tile();
    const sector = h.angle | 0;
    const warnS = h.t < h.delay;
    const burnS = h.t >= h.delay && h.t < h.delay + 2.4;
    const centerAt = h.w || 2.1;
    const warnC = h.t >= h.delay && h.t < centerAt;
    const burnC = h.t >= centerAt && h.t < centerAt + 1.6;
    ctx.save();
    for (let ly = -10; ly <= 10; ly++) for (let lx = -10; lx <= 10; lx++) {
      const kind = moltresCell(lx, ly);
      if (kind === 'wall') continue;
      const rad = Math.hypot(lx + 0.5, ly + 0.5);
      const center = rad < 2.3;
      const bridge = moltresBridge(lx, ly);
      const sec = !center && !bridge && kind === 'floor' && moltresSector(lx, ly) === sector;
      let glow = 0;
      if (sec && warnS) glow = 0.55;
      else if (sec && burnS) glow = 0.72;
      if (center && kind !== 'liquid' && warnC) glow = 0.58;
      else if (center && kind !== 'liquid' && burnC) glow = 0.78;
      if (!glow) continue;
      ctx.globalAlpha = glow;
      ctx.fillStyle = '#ff7a2a';
      const cx = a.x + lx * ts, cy = a.y + ly * ts;
      ctx.fillRect(cx - ts / 2, cy - ts / 2, ts, ts);
    }
    ctx.restore();
  }

  function drawMoltRay(ctx, h, frame) {
    const age = h.t - h.delay;
    if (age < 0 || age > h.end) return;
    const u = G.U.clamp(age / 0.28, 0, 1);
    const d = Math.max(16, h.len * u);
    G.VFX.drawFireTongue(ctx, h.x, h.y, h.x + Math.cos(h.angle) * d, h.y + Math.sin(h.angle) * d,
      (h.angle * 1000) | 0, frame, age < 0.7 ? 1 : 0.55);
  }

  function drawFissureFire(ctx, h, frame) {
    const a = arenaOf();
    if (!a || !G.VFX) return;
    const ts = tile();
    const front = fissureFront(h);
    for (let n = 0; n < 4; n++) {
      const th = Math.PI / 4 + n * Math.PI / 2;
      const x0 = a.x + Math.cos(th) * 7.4 * ts, y0 = a.y + Math.sin(th) * 7.4 * ts;
      const x1 = a.x + Math.cos(th) * front * ts, y1 = a.y + Math.sin(th) * front * ts;
      G.VFX.drawFireTongue(ctx, x0, y0, x1, y1, 30 + n * 17, frame, 0.9);
    }
  }

  function drawMoltFlames(ctx, h, frame) {
    const a = arenaOf();
    if (!a || !G.VFX) return;
    const ts = tile();
    const sector = h.angle | 0;
    const burnS = h.t >= h.delay && h.t < h.delay + 2.4;
    const centerAt = h.w || 2.1;
    const burnC = h.t >= centerAt && h.t < centerAt + 1.6;
    if (!burnS && !burnC) return;
    const salt = frame >> 2;
    for (let ly = -10; ly <= 10; ly++) for (let lx = -10; lx <= 10; lx++) {
      const kind = moltresCell(lx, ly);
      if (kind !== 'floor') continue;
      const rad = Math.hypot(lx + 0.5, ly + 0.5);
      const center = rad < 2.3;
      const sec = !center && !moltresBridge(lx, ly) && moltresSector(lx, ly) === sector;
      if (burnS && sec && G.U.hash(lx + 20, ly + 20, salt) > 0.84) {
        const x = a.x + lx * ts, y = a.y + ly * ts;
        G.VFX.drawFireTongue(ctx, x, y + 6, x + (G.U.hash(lx, salt, 2) - 0.5) * 16, y - 16, lx * 13 + ly, frame, 0.85);
      }
      if (burnC && center && G.U.hash(lx, ly, salt) > 0.55) {
        const x = a.x + lx * ts, y = a.y + ly * ts;
        G.VFX.drawFireTongue(ctx, x, y + 4, x, y - 20, 400 + lx, frame, 0.9);
      }
    }
  }

  function drawMoltOverlay(ctx, w, h) {
    if (veil <= 0.012 && introFlash <= 0) return;
    ctx.save();
    if (veil > 0.012) {
      const g = ctx.createRadialGradient(w / 2, h * 0.38, 40, w / 2, h * 0.45, Math.max(w, h) * 0.78);
      g.addColorStop(0, `rgba(90,32,8,${(veil * 0.1).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(42,12,4,${(veil * 0.5).toFixed(3)})`);
      g.addColorStop(1, `rgba(12,4,2,${Math.min(0.9, veil).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (introFlash > 0) {
      ctx.fillStyle = `rgba(255,170,70,${Math.min(0.3, introFlash * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    const now = performance.now() / 1000;
    ctx.fillStyle = '#ff6a1f';
    for (let i = 0; i < 26; i++) {
      const x = (i * 97 + now * 36) % w;
      const y = h - ((i * 53 + now * 64) % (h + 30));
      ctx.globalAlpha = 0.28 + (i % 3) * 0.08;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  }

  return {
    spec, pillarTiles, dryPatches, isZapdosDry, moltresPillars, moltresCell, moltresSector,
    resetIntro, startIntro, introActive, updateIntro, tickAtmosphere, drive,
    tickVis, drawGround, drawAir, drawOverlay,
    ZAPDOS_PILLARS, ZAPDOS_DRY
  };
})();
