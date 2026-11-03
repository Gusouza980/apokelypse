/* ============ region-boss.js — jefe final de la región ============
 *
 * A los 15:00 de una run regional, el jefe lleva al grupo a su arena.
 * Kanto: Mewtwo. Johto: Lugia. Hoenn: Rayquaza. Tres fases (100–70 %, 70–35 %, 35–0 %).
 * Victoria al derrotarlo.
 *
 * Cooperativo: lo decide el anfitrión. Mensajes (ver coop.js):
 *   'rb' cfg (empieza) · 'rk' (salta la animación)
 */
G.RegionBoss = (() => {
  const ARENA_R = 24;
  const SPECS = {
    1: { dex: 150, clone: 63, arena: 'mewtwo', music: 'mewtwo', rage: 'mewtwoRage',
         title: 'MEWTWO', place: 'Cueva Desconocida',
         main: '#c9a6ff', shadow: '#2a1848', flash: '#f2e6ff', kit: 'mewtwo' },
    2: { dex: 249, clone: 177, arena: 'lugia', music: 'lugia', rage: 'lugiaRage',
         title: 'LUGIA', place: 'Islas Remolino',
         main: '#9ec8ff', shadow: '#14243c', flash: '#e8f4ff', kit: 'lugia' },
    3: { dex: 384, clone: 371, arena: 'rayquaza', music: 'rayquaza', rage: 'rayquazaRage',
         title: 'RAYQUAZA', place: 'Pilar Celeste',
         main: '#7dce4a', shadow: '#142818', flash: '#eaffc8', kit: 'rayquaza' }
  };
  const T_TITLE = 0.8, T_FLASH = 3.2, T_PORT = 3.5, T_DESC = 4.0, T_LAND = 6.0, T_BACK = 7.0, T_END = 7.8;
  const GATES = [0.70, 0.35];
  const DIFF = [
    { hp: 0.75, ttk: 22, dmg: 0.80, size: 0.90, spd: 0.88, cd: 1.20, tp: 0.15, clone: 0 },
    { hp: 1,    ttk: 40, dmg: 1,    size: 1,    spd: 1,    cd: 1,    tp: 0,    clone: 8 },
    { hp: 1.45, ttk: 62, dmg: 1.15, size: 1.12, spd: 1.08, cd: 0.88, tp: -0.10, clone: 6 }
  ];
  const authority = () => !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);
  const TS = () => G.Tiles.T * G.Sprites.PX;
  function spec() {
    const g = (G.Regions && G.Regions.genOfRun && G.Regions.genOfRun()) || 1;
    return SPECS[g] || SPECS[1];
  }
  function bossName() {
    const r = G.Regions && G.Regions.current && G.Regions.current();
    return (r && r.bossName) || spec().title;
  }
  function rgbOf(hex) {
    const n = parseInt((hex || '#ffffff').slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    const [r, g, b] = rgbOf(hex);
    return `rgba(${r},${g},${b},${a})`;
  }

  let phase = null;                   // null | 'cine' | 'fight'
  let ct = 0, cfg = null, ported = false, landed = false, canSkip = false;
  let center = null, arenaT = 0, musicName = 'mewtwo';
  let cineAnim = null, cam = null, boss = null, D = DIFF[1];
  let seenPhase = 1, winArmed = false, winT = 0;
  let hits = new Map(), hitT = 0, samples = [];

  function reset() {
    phase = null; ct = 0; cfg = null; ported = landed = canSkip = false;
    center = null; arenaT = 0; musicName = spec().music;
    cineAnim = null; cam = null; boss = null; D = DIFF[1];
    seenPhase = 1; winArmed = false; winT = 0;
    hits = new Map(); hitT = 0; samples = [];
  }

  function noteDmg(d, e) { if (!phase) hits.set(e.id, (hits.get(e.id) || 0) + d); }
  function sampleDps(dt) {
    hitT += dt;
    if (hitT < 1) return;
    let best = 0;
    for (const v of hits.values()) if (v > best) best = v;
    samples.push(best / hitT);
    if (samples.length > 30) samples.shift();
    hits.clear(); hitT = 0;
  }
  function singleDps() {
    const top = samples.slice().sort((a, b) => b - a).slice(0, 6);
    return top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
  }

  function diffOf() {
    const id = (G.Tiers && G.Tiers.run && G.Tiers.run.id) | 0;
    return DIFF[G.U.clamp(id, 0, 2)];
  }

  function start() {
    const c = { tx: -7000 - Math.floor(Math.random() * 2000), ty: -7000 - Math.floor(Math.random() * 2000) };
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['rb', c]);
    begin(c);
  }

  function begin(c) {
    if (phase) return;
    cfg = c;
    phase = 'cine'; ct = 0; ported = landed = false;
    const s = G.DB.save;
    canSkip = !!(s && s.stats && (s.stats.finale | 0) > 0) && authority();
    const sp = spec();
    G.Sprites.preload([sp.dex, sp.clone], 12000);
    cineAnim = new G.Sprites.Animator(sp.dex, 1);
    G.Touch.reset();
    G.Audio.music(null);
  }

  function skip() {
    if (phase !== 'cine' || !canSkip || ct >= T_BACK) return;
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['rk']);
    doSkip();
  }
  function doSkip() {
    if (phase !== 'cine') return;
    if (!ported) port();
    land(true);
    ct = T_BACK;
  }

  function port() {
    ported = true;
    const pl = G.Game.player, ts = TS();
    G.Rift.reset();
    if (authority()) G.EnemyMgr.stash(); else G.EnemyMgr.clearRemote();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.Hazards.clear();
    G.Pickups.clear();
    G.Events.reset();
    G.Weather.clear();
    const arena = spec().arena;
    G.World.setArena({ tx: cfg.tx, ty: cfg.ty, r: ARENA_R, type: arena });
    G.World.setBiome(G.Tiles.arenaBiome(arena), true);
    center = { x: cfg.tx * ts + ts / 2, y: cfg.ty * ts + ts / 2 };
    const ps = G.Game.everyone();
    ps.forEach((p, i) => { p.x = center.x + (i - (ps.length - 1) / 2) * 34; p.y = center.y + ts * 3; });
    G.Camera.x = pl.x; G.Camera.y = pl.y;
  }

  function land(quiet = false) {
    if (landed) return;
    landed = true;
    if (quiet) return;
    const sp = spec();
    G.Camera.kick(1.2);
    G.Game.flash(sp.flash, 0.7);
    G.Audio.sfx('land');
    const x = center.x, y = center.y;
    for (let i = 0; i < 4; i++) G.FX.ring(x, y, 10 + i * 20, 260 + i * 140, i % 2 ? sp.flash : sp.main, 0.5 + i * 0.25, 8 - i);
    G.FX.burst(x, y - 20, sp.main, 60, 360);
    G.FX.burst(x, y - 10, '#ffffff', 30, 240);
  }

  function spawnBoss() {
    D = diffOf();
    const n = G.Game.everyone().length;
    const t = (G.Tiers && G.Tiers.finaleAt && G.Tiers.finaleAt()) || 900;
    const floor = (35 * t) * (G.Coop.scaleHp ? G.Coop.scaleHp(n) : 1) * D.hp;
    const hp = Math.max(floor, singleDps() * D.ttk);
    const sp = spec();
    const def = {
      dex: sp.dex, name: bossName(), behavior: 'ranged',
      hp: Math.round(hp), spd: 96, dmg: 18, xp: 0,
      shotDmg: 14, shotCd: 2.2, range: 260
    };
    const e = new G.Enemy(def, center.x, center.y, { hp: 1, dmg: 1, spd: 1 }, true);
    e.finale = true;
    e.finalePhase = 1;
    // Un volley (Hyper/Fácil) no puede saltar las 3 fases en el primer fotograma.
    e.finaleLock = 1.2;
    e.finaleCd = 1.4;
    e.finaleTp = 2.2;
    e.finaleCycle = 0;
    e.barrierT = 0;
    e.cloneT = 0;
    e.finaleCast = null;
    e.tp = null;
    G.EnemyMgr.add(e);
    boss = e;
    return e;
  }

  function fight() {
    phase = 'fight';
    if (!ported) port();
    land(true);
    arenaT = 0; musicName = spec().music; seenPhase = 1; winArmed = false; winT = 0;
    const s = G.DB.save;
    if (s && s.stats) s.stats.finale = (s.stats.finale | 0) + 1;
    if (authority()) spawnBoss();
    G.Spawner.say(bossName() + ' ha despertado', 3, true);
  }

  function cineTick(dt) {
    const prev = ct;
    ct += dt;
    const at = x => prev < x && ct >= x;
    const pl = G.Game.player;
    if (cineAnim) cineAnim.update(dt);
    if (at(0.01)) { G.Audio.sfx('quake'); G.Camera.kick(0.9); }
    if (ct < T_FLASH && Math.random() < dt * 3) G.Camera.kick(0.15);
    if (at(T_TITLE)) G.Audio.sfx('toll');
    if (at(T_FLASH)) G.Game.flash(spec().flash, 0.9);
    if (at(T_PORT) && !ported) port();
    if (at(T_DESC)) G.Audio.sfx('descend');
    if (ported && !landed) {
      if (at(T_LAND)) land();
    }
    let tx = pl.x, ty = pl.y;
    if (ported && ct < T_BACK) { tx = center.x; ty = center.y - 40; }
    if (!cam || at(T_PORT) || (ported && !cam.ported)) cam = { x: G.Camera.x, y: G.Camera.y, ported };
    cam.x = G.U.damp(cam.x, tx, 2.2, dt); cam.y = G.U.damp(cam.y, ty, 2.2, dt);
    G.Camera.follow(cam.x, cam.y, dt);
    if (ct >= T_END) { cam = null; fight(); }
  }

  function update(dt, pl, time) {
    if (G.Coop && G.Coop.pvp) return;
    const at = G.Tiers && G.Tiers.finaleAt ? G.Tiers.finaleAt() : 0;
    if (!phase) {
      sampleDps(dt);
      if (at && authority() && time >= at && !(G.Rift && G.Rift.inArena)) start();
      return;
    }
    if (phase !== 'fight') return;
    arenaT += dt;
    if (winArmed) {
      winT -= dt;
      if (winT <= 0 && authority() && G.Game.win) G.Game.win();
      return;
    }
    if (!authority()) watchPhase(dt);
    keepInside();
  }

  function keepInside() {
    if (!center) return;
    const ts = TS(), max = (ARENA_R - 1.4) * ts;
    const clampIn = o => {
      const dx = o.x - center.x, dy = o.y - center.y, d = Math.hypot(dx, dy);
      if (d > max) { o.x = center.x + dx / d * max; o.y = center.y + dy / d * max; }
    };
    for (const e of G.EnemyMgr.all()) if (!e.remote && (e.finale || e.summon)) clampIn(e);
  }

  function pct(base) { return G.U.clamp(base * D.dmg, 0.12, 0.32); }
  function sz(v) { return v * D.size; }
  function windMin(s) { return Math.max(0.45, s); }

  function targetOf(e) {
    let best = null, bd = Infinity;
    for (const p of G.Game.everyone()) {
      if (p.dead) continue;
      const d = G.U.dist2(p.x, p.y, e.x, e.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function ringNet(x, y, r, col) {
    G.FX.ring(x, y, 8, r, col, 0.5, 3);
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['fxr', Math.round(x), Math.round(y), Math.round(r), col]);
  }

  function enterPhase(e, next) {
    e.finalePhase = next;
    e.finaleLock = next === 3 ? 1.4 : 1.0;
    e.finaleCast = null;
    e.tp = null;
    e.finaleCd = 0.6;
    const sp = spec();
    const kitType = sp.kit === 'rayquaza' ? 'dragon' : sp.kit === 'lugia' ? 'water' : 'psychic';
    G.Camera.kick(1.0);
    G.Game.flash(next === 3 ? sp.flash : sp.main, 0.45);
    G.FX.ring(e.x, e.y, 10, 280, sp.main, 0.7, 8);
    G.FX.burst(e.x, e.y - 16, next === 3 ? sp.flash : sp.main, 40, 280);
    if (next === 2) {
      e.barrierT = 4;
      G.Spawner.say(bossName() + ' concentra su poder', 2.6, true);
    } else if (next === 3) {
      musicName = sp.rage;
      G.Spawner.say(bossName() + ' pierde el control', 2.8, true);
      if (G.Hazards) G.Hazards.clear();
      G.Hazards.add({
        kind: 'zone', x: e.x, y: e.y, r: sz(200), delay: windMin(0.9),
        type: kitType, color: sp.flash, pct: pct(0.26), dmg: 1, boss: true
      });
    }
  }

  /** Vida mínima de la fase actual: con lock no se baja de aquí ni se salta de fase. */
  function holdFloor(e) {
    if (e.finalePhase <= 2) return Math.floor(e.maxHp * GATES[0]) + 1;
    return Math.floor(e.maxHp * GATES[1]) + 1;
  }

  function clampHit(e, amount) {
    if (!e.finale || e.dead) return amount;
    if (e.finaleLock > 0) amount *= 0.2;
    if (e.barrierT > 0) amount *= 0.4;
    amount = Math.max(0, amount);
    if (e.finaleLock > 0) {
      const hold = holdFloor(e);
      if (e.hp - amount < hold) return Math.max(0, e.hp - hold);
      return amount;
    }
    const next = e.finalePhase < 3 ? GATES[e.finalePhase - 1] : 0;
    if (!next) return amount;
    const floor = Math.floor(e.maxHp * next) + 1;
    if (e.hp - amount < floor) {
      enterPhase(e, e.finalePhase + 1);
      return Math.max(0, e.hp - floor);
    }
    return amount;
  }

  function drive(e, dt, pl) {
    if (!authority() || e.dead) return;
    D = diffOf();
    boss = e;
    if (e.finaleLock > 0) e.finaleLock -= dt;
    if (e.barrierT > 0) e.barrierT -= dt;
    const tg = targetOf(e) || pl;
    if (!tg) { e.anim.loop('Idle'); return; }

    touch(e, tg, dt);
    if (e.tp) { tickTeleport(e, dt, tg); return; }
    if (e.finaleCast) { tickCast(e, dt, tg); return; }

    const dist = G.U.dist(e.x, e.y, tg.x, tg.y);
    const [dx, dy] = G.U.norm(tg.x - e.x, tg.y - e.y);
    e.anim.dir = G.Sprites.dirFromAngle(Math.atan2(dy, dx));

    let want = 220, chaseK = 0.85;
    if (e.finalePhase === 1) { want = dist < 180 ? 200 : dist > 260 ? 220 : dist; chaseK = dist < 180 ? -0.7 : dist > 260 ? 0.7 : 0.15; }
    else if (e.finalePhase === 2) { chaseK = 1.0; }
    else { chaseK = 1.12; }

    const spd = Math.max(70, (tg.spd || 100) * chaseK * D.spd);
    e.x += dx * spd * dt * (chaseK < 0 ? -1 : 1);
    e.y += dy * spd * dt * (chaseK < 0 ? -1 : 1);
    if (e.finalePhase === 1 && dist >= 180 && dist <= 260) {
      e.x += -dy * spd * dt * 0.35;
      e.y += dx * spd * dt * 0.35;
    }
    e.anim.loop('Walk', Math.max(0.8, spd / 90));

    e.finaleTp -= dt;
    e.finaleCd -= dt;
    if (e.finalePhase === 3 && D.clone) {
      e.cloneT -= dt;
      if (e.cloneT <= 0) { spawnClones(e, tg); e.cloneT = D.clone; }
    }

    const tpEvery = e.finalePhase === 3 ? 3.2 : 7;
    if (e.finaleTp <= 0 && e.finaleLock <= 0) {
      startTeleport(e, tg, e.finalePhase === 3 ? 'behind' : 'flank');
      return;
    }
    if (e.finaleCd <= 0 && e.finaleLock <= 0) {
      startAttack(e, tg);
    }
  }

  function touch(e, tg, dt) {
    e.touchCd = (e.touchCd || 0) - dt;
    if (e.touchCd > 0 || tg.dead) return;
    if (G.U.dist(e.x, e.y, tg.x, tg.y) > e.r + tg.r) return;
    e.touchCd = 0.6;
    const reflect = e.barrierT > 0;
    const pctD = reflect ? 0.06 : 0.08 * D.dmg;
    const sp = spec();
    tg.hurt(Math.max(1, tg.maxHp * pctD), sp.kit === 'rayquaza' ? 'dragon' : sp.kit === 'lugia' ? 'flying' : 'psychic', reflect, 'special');
    if (reflect) G.FX.ring(e.x, e.y, e.r, e.r * 3, sp.flash, 0.3, 3);
  }

  function startTeleport(e, tg, kind) {
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    const a = kind === 'behind' ? ang + Math.PI : ang + (Math.random() < 0.5 ? 1.2 : -1.2);
    const d = kind === 'behind' ? 90 : 200;
    const tx = tg.x + Math.cos(a) * d, ty = tg.y + Math.sin(a) * d;
    const wind = windMin((kind === 'behind' ? 0.4 : 0.6) + D.tp);
    e.tp = { x: tx, y: ty, t: 0, wind, after: kind === 'behind' };
    e.finaleTp = kind === 'behind' ? 3.2 : 7;
    ringNet(tx, ty, 48, spec().main);
    e.anim.play('Charge', { speed: 1.1 });
  }

  function tickTeleport(e, dt, tg) {
    const sp = spec();
    e.tp.t += dt;
    if (e.tp.t < e.tp.wind) return;
    ringNet(e.x, e.y, 36, sp.main);
    for (let i = 0; i < 3; i++) G.FX.px(e.x + G.U.rand(-18, 18), e.y - G.U.rand(0, e.bodyH), sp.main, { vy: -40, life: 0.5 });
    e.x = e.tp.x; e.y = e.tp.y;
    ringNet(e.x, e.y, 42, sp.flash);
    const after = e.tp.after;
    e.tp = null;
    if (after && tg) {
      if (sp.kit === 'rayquaza') dragonCut(e, tg);
      else if (sp.kit === 'lugia') aeroCut(e, tg);
      else psychoCut(e, tg);
    }
  }

  function startAttack(e, tg) {
    e.finaleCycle = (e.finaleCycle || 0) + 1;
    const ph = e.finalePhase;
    const n = e.finaleCycle;
    if (spec().kit === 'rayquaza') { startRayquaza(e, tg, ph, n); return; }
    if (spec().kit === 'lugia') { startLugia(e, tg, ph, n); return; }
    if (ph === 1) {
      if (n % 3 === 0) sphere(e, tg, 0.14, 'psychic', spec().main, 1.5, 90);
      else psychoCut(e, tg);
      e.finaleCd = 3.2 * D.cd;
    } else if (ph === 2) {
      const step = n % 4;
      if (step === 1 || step === 3) psyPillars(e, tg);
      else if (step === 2) { shadowBall(e, tg); shadowBall(e, tg, 0.35); }
      else { startTeleport(e, tg, 'flank'); shadowBall(e, tg); }
      e.finaleCd = 2.4 * D.cd;
    } else {
      const step = n % 3;
      if (step === 1) crossBeams(e);
      else if (step === 2) { /* corte tras teleporte, el teleporte lo lanza */ startTeleport(e, tg, 'behind'); }
      else wave(e);
      e.finaleCd = 2.0 * D.cd;
    }
  }

  function startLugia(e, tg, ph, n) {
    const sp = spec();
    if (ph === 1) {
      if (n % 3 === 0) sphere(e, tg, 0.14, 'water', sp.main, 1.5, 90);
      else aeroCut(e, tg);
      e.finaleCd = 3.2 * D.cd;
    } else if (ph === 2) {
      const step = n % 4;
      if (step === 1 || step === 3) waterPillars(e, tg);
      else if (step === 2) { aeroJet(e, tg); aeroJet(e, tg, 0.35); }
      else { startTeleport(e, tg, 'flank'); sphere(e, tg, 0.14, 'water', sp.main, 1.5, 90); }
      e.finaleCd = 2.4 * D.cd;
    } else {
      const step = n % 3;
      if (step === 1) windCross(e);
      else if (step === 2) startTeleport(e, tg, 'behind');
      else waterWave(e);
      e.finaleCd = 2.0 * D.cd;
    }
  }

  function startRayquaza(e, tg, ph, n) {
    const sp = spec();
    if (ph === 1) {
      if (n % 3 === 0) sphere(e, tg, 0.14, 'dragon', sp.main, 1.5, 90);
      else dragonCut(e, tg);
      e.finaleCd = 3.2 * D.cd;
    } else if (ph === 2) {
      const step = n % 4;
      if (step === 1 || step === 3) dragonPillars(e, tg);
      else if (step === 2) { aeroJet(e, tg); aeroJet(e, tg, 0.35); }
      else { startTeleport(e, tg, 'flank'); sphere(e, tg, 0.14, 'dragon', sp.main, 1.5, 90); }
      e.finaleCd = 2.4 * D.cd;
    } else {
      const step = n % 3;
      if (step === 1) dragonCross(e);
      else if (step === 2) startTeleport(e, tg, 'behind');
      else dragonWave(e);
      e.finaleCd = 2.0 * D.cd;
    }
  }

  function tickCast(e, dt) {
    e.finaleCast.t += dt;
    if (e.finaleCast.t >= (e.finaleCast.wind || 0.3)) e.finaleCast = null;
  }

  function psychoCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: sz(220), w: sz(70),
      delay: windMin(0.7), type: 'psychic', color: col, pct: pct(0.18), dmg: 1, boss: true
    });
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, sz(90), 1.1, col, { pal: 'psychic', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, sz(180), sz(28), col, G.VFX.forType('psychic'));
  }

  function aeroCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: sz(220), w: sz(70),
      delay: windMin(0.7), type: 'flying', color: col, pct: pct(0.18), dmg: 1, boss: true
    });
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, sz(90), 1.1, col, { pal: 'flying', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, sz(180), sz(28), col, G.VFX.forType('flying'));
  }

  function dragonCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: sz(220), w: sz(70),
      delay: windMin(0.7), type: 'dragon', color: col, pct: pct(0.18), dmg: 1, boss: true
    });
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, sz(90), 1.1, col, { pal: 'dragon', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, sz(180), sz(28), col, G.VFX.forType('dragon'));
  }

  function sphere(e, tg, frac, type, col, slow, spd) {
    const [dx, dy] = G.U.norm(tg.x - e.x, tg.y - e.y);
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: dx * spd, vy: dy * spd,
      dmg: Math.round(tg.maxHp * frac * D.dmg), r: 8, life: 2.4,
      friendly: false, color: col, mtype: type, cat: 'special',
      vis: G.VFX.forType(type), owner: e, slowPl: slow
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, type);
    e.anim.play('Shoot');
  }

  function shadowBall(e, tg, spread) {
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x) + (spread || 0);
    const spd = 160;
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(tg.maxHp * 0.16 * D.dmg), r: 9, life: 2.0,
      friendly: false, color: spec().shadow, mtype: 'dark', cat: 'special',
      vis: G.VFX.forType('dark'), owner: e, slowPl: 2.2,
      onExpire(p) { explodeShadow(p.x, p.y); },
      onHitPl(p) { explodeShadow(p.x, p.y); }
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, 'dark');
    e.anim.play('Shoot');
  }

  function explodeShadow(x, y) {
    G.Hazards.add({
      kind: 'zone', x, y, r: sz(60), delay: 0.25,
      type: 'dark', color: spec().shadow, pct: pct(0.12), dmg: 1, boss: true
    });
  }

  function psyPillars(e, tg) {
    for (let i = 0; i < 3; i++) {
      const ox = i ? G.U.rand(-70, 70) : 0, oy = i ? G.U.rand(-55, 55) : 0;
      G.Hazards.add({
        kind: 'zone', x: tg.x + ox, y: tg.y + oy, r: sz(90),
        delay: windMin(0.85) + i * 0.35, type: 'psychic', color: spec().main,
        pct: pct(0.22), dmg: 1, vis: 'psy-pillar', boss: true
      });
    }
    e.anim.play('Shoot', { speed: 0.9 });
  }

  function crossBeams(e) {
    const a0 = e.anim.dir != null ? e.anim.dir * Math.PI / 4 : 0;
    for (let i = 0; i < 2; i++) {
      G.Hazards.add({
        kind: 'beam', x: e.x, y: e.y, angle: a0 + i * Math.PI / 2,
        len: sz(420), w: sz(36), delay: windMin(0.75),
        type: 'psychic', color: spec().flash, pct: pct(0.24), dmg: 1, boss: true
      });
    }
    e.anim.play('Charge', { speed: 0.9 });
  }

  function wave(e) {
    G.Hazards.add({
      kind: 'zone', x: e.x, y: e.y, r: sz(160), delay: windMin(0.8),
      type: 'psychic', color: spec().main, pct: pct(0.20), dmg: 1, boss: true
    });
    e.anim.play('Attack', { speed: 1.1 });
  }

  function waterPillars(e, tg) {
    const col = spec().main;
    for (let i = 0; i < 3; i++) {
      const ox = i ? G.U.rand(-70, 70) : 0, oy = i ? G.U.rand(-55, 55) : 0;
      G.Hazards.add({
        kind: 'zone', x: tg.x + ox, y: tg.y + oy, r: sz(90),
        delay: windMin(0.85) + i * 0.35, type: 'water', color: col,
        pct: pct(0.22), dmg: 1, vis: 'psy-pillar', boss: true
      });
    }
    e.anim.play('Shoot', { speed: 0.9 });
  }

  function aeroJet(e, tg, spread) {
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x) + (spread || 0);
    const spd = 180;
    const col = spec().main;
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(tg.maxHp * 0.16 * D.dmg), r: 9, life: 2.0,
      friendly: false, color: col, mtype: 'flying', cat: 'special',
      vis: G.VFX.forType('flying'), owner: e
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, 'flying');
    e.anim.play('Shoot');
  }

  function windCross(e) {
    const a0 = e.anim.dir != null ? e.anim.dir * Math.PI / 4 : 0;
    const col = spec().flash;
    for (let i = 0; i < 2; i++) {
      G.Hazards.add({
        kind: 'beam', x: e.x, y: e.y, angle: a0 + i * Math.PI / 2,
        len: sz(420), w: sz(36), delay: windMin(0.75),
        type: 'flying', color: col, pct: pct(0.24), dmg: 1, boss: true
      });
    }
    e.anim.play('Charge', { speed: 0.9 });
  }

  function waterWave(e) {
    G.Hazards.add({
      kind: 'zone', x: e.x, y: e.y, r: sz(200), delay: windMin(0.8),
      type: 'water', color: spec().main, pct: pct(0.20), dmg: 1, boss: true
    });
    e.anim.play('Attack', { speed: 1.1 });
  }

  function dragonPillars(e, tg) {
    const col = spec().main;
    for (let i = 0; i < 3; i++) {
      const ox = i ? G.U.rand(-70, 70) : 0, oy = i ? G.U.rand(-55, 55) : 0;
      G.Hazards.add({
        kind: 'zone', x: tg.x + ox, y: tg.y + oy, r: sz(90),
        delay: windMin(0.85) + i * 0.35, type: 'dragon', color: col,
        pct: pct(0.22), dmg: 1, vis: 'psy-pillar', boss: true
      });
    }
    e.anim.play('Shoot', { speed: 0.9 });
  }

  function dragonCross(e) {
    const a0 = e.anim.dir != null ? e.anim.dir * Math.PI / 4 : 0;
    const col = spec().flash;
    for (let i = 0; i < 2; i++) {
      G.Hazards.add({
        kind: 'beam', x: e.x, y: e.y, angle: a0 + i * Math.PI / 2,
        len: sz(420), w: sz(36), delay: windMin(0.75),
        type: 'dragon', color: col, pct: pct(0.24), dmg: 1, boss: true
      });
    }
    e.anim.play('Charge', { speed: 0.9 });
  }

  function dragonWave(e) {
    G.Hazards.add({
      kind: 'zone', x: e.x, y: e.y, r: sz(200), delay: windMin(0.8),
      type: 'dragon', color: spec().main, pct: pct(0.20), dmg: 1, boss: true
    });
    e.anim.play('Attack', { speed: 1.1 });
  }

  function spawnClones(e, tg) {
    if (!D.clone) return;
    const sp = spec();
    const live = G.EnemyMgr.all().filter(o => o.summon && !o.dead).length;
    const need = Math.min(2, 4 - live);
    const cloneName = (G.DEX_BY[sp.clone] && G.DEX_BY[sp.clone].name) || 'Abra';
    for (let i = 0; i < need; i++) {
      const a = Math.random() * 6.2832;
      const def = {
        dex: sp.clone, name: cloneName, behavior: 'ranged',
        hp: Math.max(40, Math.round(e.maxHp * 0.08)), spd: 78, dmg: 8, xp: 6,
        shotDmg: Math.round((tg.maxHp || 80) * 0.08), shotCd: 2.4, range: 200
      };
      const m = new G.Enemy(def, e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70, { hp: 1, dmg: 1, spd: 1 }, false);
      m.summon = true;
      G.EnemyMgr.add(m);
      G.FX.ring(m.x, m.y, 6, 40, sp.main, 0.35, 3);
    }
  }

  function onDead(e) {
    if (!e || !e.finale || winArmed) return;
    winArmed = true; winT = 1.05;
    const sp = spec();
    for (let i = 0; i < 4; i++) G.FX.ring(e.x, e.y, 12 + i * 16, 220 + i * 90, i % 2 ? sp.flash : sp.main, 0.55 + i * 0.12, 7 - i);
    G.Game.flash('#ffffff', 0.55);
    G.Camera.kick(1.0);
    G.Spawner.say('¡Victoria!', 3, true);
    for (const o of G.EnemyMgr.all()) if (o.summon && !o.dead) o.die();
  }

  function watchPhase(dt) {
    const sp = spec();
    const e = G.EnemyMgr.all().find(o => (o.finale || (o.boss && o.dex === sp.dex)) && !o.dead && !o.summon);
    if (!e) return;
    e.finale = true;
    const g2 = Math.floor(e.maxHp * GATES[0]) + 1;
    const g3 = Math.floor(e.maxHp * GATES[1]) + 1;
    let want = 1;
    if (e.hp <= g3) want = 3;
    else if (e.hp <= g2) want = 2;
    e.finalePhase = want;
    if (e.barrierT > 0) e.barrierT -= dt;
    if (want > seenPhase) {
      seenPhase = want;
      G.Camera.kick(0.8);
      G.Game.flash(want === 3 ? sp.flash : sp.main, 0.35);
      if (want === 2) {
        e.barrierT = 4;
        G.Spawner.say(bossName() + ' concentra su poder', 2.4, true);
      }
      if (want === 3) {
        musicName = sp.rage;
        G.Spawner.say(bossName() + ' pierde el control', 2.6, true);
      }
    }
  }

  function onEvent(ev) {
    if (ev[0] === 'rb') begin(ev[1]);
    else if (ev[0] === 'rk') doSkip();
  }

  function drawOverlay(ctx, w, h) {
    if (phase === 'cine') drawCine(ctx, w, h);
    else if (phase === 'fight') drawFight(ctx, w, h);
  }

  function drawCine(ctx, w, h) {
    const t = ct;
    const sp = spec();
    G.Touch.clearButtons();
    ctx.save();
    if (t < T_PORT + 0.1) {
      ctx.fillStyle = rgba(sp.shadow, (G.U.clamp(t / 1.0, 0, 1) * 0.86).toFixed(3));
      ctx.fillRect(0, 0, w, h);
    }
    const a = G.U.clamp((t - T_TITLE + 0.25) / 0.45, 0, 1) * G.U.clamp((T_FLASH + 0.15 - t) / 0.35, 0, 1);
    if (a > 0) {
      const cx = w / 2, cy = h * 0.36, R = Math.min(w, h) * 0.22;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.22);
      ctx.globalAlpha = a * 0.4;
      for (let i = 0; i < 14; i++) {
        ctx.rotate(6.2832 / 14);
        const g = ctx.createLinearGradient(0, 0, Math.max(w, h), 0);
        g.addColorStop(0, rgba(sp.main, 0.9)); g.addColorStop(1, rgba(sp.main, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.max(w, h), -R * 0.14); ctx.lineTo(Math.max(w, h), R * 0.14); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = G.font(800, 36);
      ctx.fillStyle = sp.flash;
      ctx.shadowColor = sp.main; ctx.shadowBlur = 18;
      ctx.fillText(sp.title, cx, cy);
      ctx.shadowBlur = 0;
      ctx.font = G.font(600, 16);
      ctx.fillStyle = sp.main;
      ctx.fillText(G.T ? G.T(sp.place) : sp.place, cx, cy + 28);
    }
    if (canSkip && t > 1.2 && t < T_BACK) {
      ctx.globalAlpha = 0.7;
      ctx.font = G.font(600, 12);
      ctx.fillStyle = '#d8c8f0';
      ctx.textAlign = 'center';
      ctx.fillText('Espacio para saltar', w / 2, h - 28);
    }
    ctx.restore();
  }

  function drawFight(ctx, w, h) {
    const e = G.EnemyMgr.all().find(o => o.finale && !o.dead);
    if (!e) return;
    ctx.save();
    const sp = spec();
    if (e.finalePhase >= 3) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, rgba(sp.shadow, 0));
      g.addColorStop(1, rgba(sp.shadow, 0.28));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (e.barrierT > 0) {
      const cam = G.Camera;
      const sx = (e.x - cam.left()) * cam.scale, sy = (e.y - e.bodyH * 0.4 - cam.top()) * cam.scale;
      const r = 38 + Math.sin(performance.now() / 90) * 3;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(performance.now() / 700);
      ctx.strokeStyle = sp.flash;
      ctx.globalAlpha = 0.55 + (e.barrierT / 4) * 0.3;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawAir() {}

  return {
    reset, noteDmg, update, cineTick, skip, drive, clampHit, onDead, onEvent, drawOverlay, drawAir,
    get active() { return !!phase; },
    get cinematic() { return phase === 'cine'; },
    get music() { return phase === 'cine' && ct < T_LAND ? null : musicName; },
    get arenaT() { return arenaT; },
    get bossName() { return bossName(); },
    summary() { return phase === 'fight' ? { time: arenaT, name: bossName() } : null; }
  };
})();
