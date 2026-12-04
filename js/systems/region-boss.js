/* ============ region-boss.js — jefe final de la región ============
 *
 * A los 15:00 de una run regional, el jefe lleva al grupo a su arena.
 * Kanto: Mewtwo. Johto: Lugia. Hoenn: Rayquaza o Deoxys (se sortea al empezar la entrada). Sinnoh: Arceus (Círculo del Origen).
 * Tres fases (100–70 %, 70–35 %, 35–0 %). Victoria al derrotarlo.
 *
 * Cooperativo: lo decide el anfitrión. Mensajes (ver coop.js):
 *   'rb' cfg {tx, ty, v} (empieza; v = jefe de Hoenn: 0 Rayquaza, 1 Deoxys) · 'rk' (salta la animación)
 */
G.RegionBoss = (() => {
  const ARENA_R = 24;
  const SPECS = {
    1: { dex: 150, clone: 63, arena: 'mewtwo', music: 'mewtwo', rage: 'mewtwoRage',
         title: 'MEWTWO', place: 'Laboratorio de Isla Nueva',
         main: '#c9a6ff', shadow: '#2a1848', flash: '#f2e6ff', kit: 'mewtwo' },
    2: { dex: 249, clone: 177, arena: 'lugia', music: 'lugia', rage: 'lugiaRage',
         title: 'LUGIA', place: 'Santuario de las Corrientes',
         main: '#9ec8ff', shadow: '#14243c', flash: '#e8f4ff', kit: 'lugia' },
    3: { dex: 384, clone: 371, arena: 'stratos', music: 'rayquaza', rage: 'rayquazaRage',
         title: 'RAYQUAZA · DEOXYS', place: 'Observatorio de la Estratosfera',
         main: '#7dce4a', shadow: '#142818', flash: '#eaffc8', kit: 'rayquaza' },
    4: { dex: 493, clone: 443, arena: 'arceus', music: 'arceus', rage: 'arceusRage',
         title: 'ARCEUS', place: 'Círculo del Origen',
         main: '#ffd25e', shadow: '#3a2a10', flash: '#fff3c8', kit: 'arceus' },
    5: { dex: 646, clone: 621, arena: 'unova', music: 'unova', rage: 'unovaRage',
         title: 'RESHIRAM · ZEKROM', place: 'Torre Espiral',
         main: '#d0d8e8', shadow: '#140c18', flash: '#f4f7ff', kit: 'unova' }
  };
  /* Hoenn: el vencedor de la disputa se sortea al empezar la entrada (cfg.v). Misma escena, dos finales. */
  const SPEC_DEOXYS = {
    dex: 386, clone: 605, arena: 'stratos', music: 'deoxys', rage: 'deoxysRage',
    title: 'RAYQUAZA · DEOXYS', place: 'Observatorio de la Estratosfera',
    main: '#b48cff', shadow: '#120a2a', flash: '#efe4ff', kit: 'deoxys'
  };
  /* Evento semanal Koffing vs. Cresselia: arena "Lago da Lua Nova". G.RegionBoss.startEvent('cresselia') dispara a entrada;
     numa run do evento (G.Tiers.run.event === G.WeekEvent.ID) ela vem sozinha aos finaleAt(). Kit definitivo: fase D. */
  const SPEC_CRESSELIA = {
    dex: 488, clone: 517, arena: 'cresselia', music: 'lugia', rage: 'lugiaRage',
    title: 'CRESSELIA', place: 'Lago de la Luna Nueva',
    main: '#9ffbe0', shadow: '#0a1236', flash: '#eafff6', kit: 'cresselia'
  };
  /* Evento semanal Charmander vs. Suicune: arena "Lago da Aurora Congelada" (systems/aurora-lake-fx.js).
     Kit e números: docs/ataques/ficha-suicune-evento.md. Clone (fase 3): Swinub. */
  const SPEC_SUICUNE_EVT = {
    dex: 245, clone: 220, arena: 'aurora-lake', music: 'lugia', rage: 'lugiaRage',
    title: 'SUICUNE', place: 'Lago de la Aurora Helada',
    main: '#8fe8ff', shadow: '#0a1230', flash: '#e6f6ff', kit: 'suicune-evt'
  };
  /* Run de Navidad (G.XmasRun, run.xmas): Delibird Gigamax a los 10:00 en la "Plaza de la Nochebuena".
     Kit, fases y números: docs/ataques/ficha-delibird-gmax.md. Clone (fase 3): Snorunt.
     ARENA PROVISIONAL: tema 'xmas-plaza' mínimo en tiles.js (suelo de nieve liso). El dibujo de verdad
     (árbol, farolas, casas, intro, aura Gigamax) lo pondrá systems/xmas-plaza-fx.js (G.XmasPlazaFX);
     todos los ganchos están marcados con `sp.kit === 'delibird-gmax'` / hasDelibird() y miran si existe. */
  const SPEC_DELIBIRD_GMAX = {
    dex: 225, clone: 361, arena: 'xmas-plaza', music: 'natal-jefe', rage: 'natal-jefe-furia',
    title: 'DELIBIRD', place: 'Plaza de la Nochebuena',
    main: '#ff4d6d', shadow: '#1a0a14', flash: '#ffe6ee', kit: 'delibird-gmax'
  };
  const T_DEFAULT = { TITLE: 0.8, FLASH: 3.2, PORT: 3.5, DESC: 4.0, LAND: 6.0, BACK: 7.0, END: 7.8 };
  /* Mewtwo: a linha do tempo mora em systems/lab-fx.js (G.LabFX.M, em segundos após o teletransporte). */
  const T_MEWTWO = G.LabFX.marks(3.5);
  /* Lugia: a linha do tempo mora em systems/sea-fx.js (G.SeaFX.M, em segundos após o teletransporte). */
  const T_LUGIA = G.SeaFX.marks(3.5);
  /* Rayquaza vs. Deoxys: a linha do tempo mora em systems/sky-fx.js (G.SkyFX.M, em segundos após o teletransporte). */
  const T_SKY = G.SkyFX.marks(3.5);
  /* Cresselia (evento): a linha do tempo mora em systems/cresselia-fx.js (G.CresseliaFX.M). */
  const T_MOON = G.CresseliaFX.marks(3.5);
  /* Suicune (evento): a linha do tempo mora em systems/aurora-lake-fx.js (G.AuroraLakeFX.M). */
  const T_SUI = G.AuroraLakeFX.marks(3.5);
  /* Arceus: a linha do tempo mora em systems/genesis-fx.js (G.GenesisFX.M, em segundos após o teletransporte). */
  const T_ARCEUS = G.GenesisFX.marks(3.5);
  /* Relógio do protótipo tools/unova-intro-preview.html + 3,5 s de teleporte. */
  const T_UNOVA = {
    TITLE: 0.8, FLASH: 3.2, PORT: 3.5,
    HIT1: 3.90, HIT2: 4.60, HIT3: 5.30, HIT4: 5.90,
    LOOK: 6.40, ROAR: 6.90, DESC: 99, LAND: 7.70, BACK: 7.70, END: 8.20
  };
  /* Segunda cine: tempos locais do protótipo, sem teleporte.
     Kyurem desce em fuseAt (o sobrevivente), absorve e só então troca de forma. */
  const T_UNOVA_FUSE = {
    TITLE: -10, FLASH: -10, PORT: -10,
    VEIL: 0.40, DESC: 1.10, LAND: 3.30, ABSORB: 3.30, MORPH: 3.90, FORM: 4.90,
    ROAR: 5.20, BACK: 5.70, END: 6.30
  };
  const TAO = {
    reshiram: { dex: 643, name: 'Reshiram', main: '#ffb199', flash: '#ff6a3c' },
    zekrom: { dex: 644, name: 'Zekrom', main: '#9ec4ff', flash: '#6aa0ff' },
    white: { name: 'Kyurem Blanco', main: '#f2f4ff', flash: '#ffb199' },
    black: { name: 'Kyurem Negro', main: '#9ec8ff', flash: '#c8d4e8' }
  };
  const SHORE_TILES = 4.9;
  const STRIP_SOUTH = 210;
  const LIFT0 = 720, PL_TO = 210;
  const GATES = [0.70, 0.35];
  /* Mewtwo: fúrias al perder 1/3 y 2/3 de la vida. Cada fúria agranda el área de los ataques,
   * acorta los avisos/cooldowns (speed) y acelera los proyectiles (shot). Se aplica al CREAR
   * cada ataque, así Hazards y el broadcast de coop no necesitan saber nada de esto. */
  const LAB_GATES = [2 / 3, 1 / 3];
  const FURY = [
    { area: 1,    speed: 1,    shot: 1 },
    { area: 1.18, speed: 1.25, shot: 1.2 },
    { area: 1.35, speed: 1.55, shot: 1.45 }
  ];
  /* Lugia: fúrias mais duras que as do Mewtwo. `plus` soma ao dano (fração da vida) de cada golpe. */
  const LUG_FURY = [
    { area: 1,    speed: 1,    shot: 1,    plus: 0 },
    { area: 1.25, speed: 1.35, shot: 1.35, plus: 0.02 },
    { area: 1.5,  speed: 1.8,  shot: 1.75, plus: 0.04 }
  ];
  /* Hoenn (Rayquaza y Deoxys): fúrias a 1/3 y 2/3 aún más duras que las de Lugia. */
  const HOENN_FURY = [
    { area: 1,    speed: 1,    shot: 1,    plus: 0 },
    { area: 1.25, speed: 1.4,  shot: 1.4,  plus: 0.02 },
    { area: 1.45, speed: 1.7,  shot: 1.7,  plus: 0.03 }
  ];
  /* Arceus: fúrias a 1/3 y 2/3. Cada una agranda la área, acorta avisos/cooldowns y acelera los proyectiles. */
  const ARC_FURY = [
    { area: 1,    speed: 1,   shot: 1,   plus: 0 },
    { area: 1.25, speed: 1.4, shot: 1.4, plus: 0 },
    { area: 1.5,  speed: 1.8, shot: 1.8, plus: 0 }
  ];
  /* Mega Rayquaza (último tercio): recibe menos daño y golpea más fuerte. */
  const MEGA_TAKEN = 0.6, MEGA_DMG = 1.15;
  let FU = FURY[0];
  const DIFF = [
    { hp: 0.75, ttk: 22, dmg: 0.80, size: 0.90, spd: 0.88, cd: 1.20, tp: 0.15, clone: 0 },
    { hp: 1,    ttk: 40, dmg: 1,    size: 1,    spd: 1,    cd: 1,    tp: 0,    clone: 8 },
    { hp: 1.45, ttk: 62, dmg: 1.15, size: 1.12, spd: 1.08, cd: 0.88, tp: -0.10, clone: 6 }
  ];
  const authority = () => !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);
  const TS = () => G.Tiles.T * G.Sprites.PX;
  /** Run do evento semanal (a outra ponta do contrato: G.WeekEvent / run.event). */
  function isEventRun() {
    return !!(G.WeekEvent && G.WeekEvent.running());
  }
  /** Spec do jefe do evento (por kit): entrada forçada (`evt`) ou o kit do evento da run. */
  const EVENT_SPECS = { cresselia: SPEC_CRESSELIA, 'suicune-evt': SPEC_SUICUNE_EVT, 'delibird-gmax': SPEC_DELIBIRD_GMAX };
  /** Run de Navidad (G.Tiers.run.xmas): el jefe es Delibird Gigamax. */
  function isXmasRun() { return !!(G.XmasRun && G.XmasRun.running()); }
  function eventKit() { return evt || (isEventRun() && G.WeekEvent.cfg().bossKit) || (isXmasRun() && 'delibird-gmax') || ''; }
  function spec() {
    const ek = eventKit();
    if (ek && EVENT_SPECS[ek]) return EVENT_SPECS[ek];
    const g = (G.Regions && G.Regions.genOfRun && G.Regions.genOfRun()) || 1;
    if (g === 3 && pick === 1) return SPEC_DEOXYS;
    return SPECS[g] || SPECS[1];
  }
  function bossName() {
    if (hasMoon()) return 'Cresselia';
    if (hasSuicuneEvt()) return 'Suicune';
    if (hasDelibird()) return boss && boss.gmax ? 'Delibird Gigamax' : 'Delibird';
    if (hasTao()) {
      if (fusionForm === 'white' || fusionForm === 'black') return TAO[fusionForm].name;
      return 'Reshiram y Zekrom';
    }
    if (hasSky()) return spec().kit === 'deoxys' ? 'Deoxys' : 'Rayquaza';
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
  let seenPhase = 1, winArmed = false, winT = 0, shinyFinale = false;
  let hits = new Map(), hitT = 0, samples = [];
  let T = T_DEFAULT;
  let evt = false;                    // kit do jefe do evento ('cresselia'…): startEvent() ou cfg.ev
  let pick = 0;                       // Hoenn: 0 Rayquaza vence · 1 Deoxys vence (sorteado en start, viaja en cfg.v)
  let armyPreloaded = false;
  let act = 'entry', fusionForm = '', fuseAt = null, taoPair = null, fuseActor = null;

  function hasLab() { return spec().kit === 'mewtwo'; }
  function hasLake() { return spec().kit === 'lugia'; }
  function hasMoon() { return spec().kit === 'cresselia'; }
  function hasSuicuneEvt() { return spec().kit === 'suicune-evt'; }
  function hasDelibird() { return spec().kit === 'delibird-gmax'; }
  /** Jefes con fúrias a 1/3 y 2/3 de vida (Mewtwo y Lugia). Delibird: e.gates 70/35. */
  function hasFury() { return hasLab() || hasLake() || hasSky() || hasMoon() || hasSuicuneEvt() || hasSummit() || hasDelibird(); }
  const furyTab = () => hasSummit() ? ARC_FURY : (hasLake() || hasMoon() || hasSuicuneEvt() || hasDelibird()) ? LUG_FURY : hasSky() ? HOENN_FURY : FURY;
  function hasRay() { return spec().kit === 'rayquaza'; }
  function hasSky() { return spec().kit === 'rayquaza' || spec().kit === 'deoxys'; }
  function hasDeoxys() { return spec().kit === 'deoxys'; }
  function hasSummit() { return spec().kit === 'arceus'; }
  function hasTao() { return spec().kit === 'unova'; }
  function shoreY() { return SHORE_TILES * TS(); }
  function spawnOffY() {
    if (hasLake()) return shoreY();
    if (hasMoon() || hasSuicuneEvt() || hasDelibird()) return TS() * 6.5;
    if (hasSummit()) return TS() * 5.5;
    if (hasSky()) return STRIP_SOUTH;
    return TS() * 3;
  }
  function smooth(u) {
    u = G.U.clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  }

  function reset() {
    if (phase && hasLake()) G.Weather.clear();
    dbgHold = null;
    pick = 0; evt = false;
    phase = null; ct = 0; cfg = null; ported = landed = canSkip = false;
    center = null; arenaT = 0; musicName = spec().music;
    cineAnim = null; cam = null; boss = null; D = DIFF[1];
    seenPhase = 1; winArmed = false; winT = 0; shinyFinale = false;
    hits = new Map(); hitT = 0; samples = [];
    T = T_DEFAULT;
    armyPreloaded = false;
    if (G.LabFX) G.LabFX.stop();
    if (G.SeaFX) G.SeaFX.stop();
    if (G.SkyFX) G.SkyFX.stop();
    if (G.CresseliaFX) G.CresseliaFX.stop();
    if (G.AuroraLakeFX) G.AuroraLakeFX.stop();
    if (G.XmasPlazaFX && G.XmasPlazaFX.stop) G.XmasPlazaFX.stop();   // delibird-gmax (agente visual)
    if (G.Game && G.Game.player) G.Game.player.dampMul = 1;
    if (G.GenesisFX) G.GenesisFX.stop();
    act = 'entry'; fusionForm = ''; fuseAt = null; taoPair = null; fuseActor = null;
    if (G.Camera) { if (G.Camera.setZoom) G.Camera.setZoom(1); else G.Camera.zoom = 1; }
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

  function start(force) {
    // El vencedor de la disputa de Hoenn se decide aquí, antes de que arranque la animación.
    const c = { tx: -7000 - Math.floor(Math.random() * 2000), ty: -7000 - Math.floor(Math.random() * 2000), v: force != null ? (force | 0) : (Math.random() < 0.5 ? 0 : 1) };
    if (EVENT_SPECS[eventKit()]) c.ev = eventKit();
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['rb', c]);
    begin(c);
  }

  function begin(c) {
    if (phase) return;
    cfg = c;
    pick = (c && c.v) | 0;
    evt = !(c && c.ev) ? false : c.ev === 1 ? 'cresselia' : String(c.ev);
    phase = 'cine'; ct = 0; ported = landed = false;
    musicName = spec().music;
    const s = G.DB.save;
    canSkip = !!(s && s.stats && (s.stats.finale | 0) > 0) && authority();
    const sp = spec();
    act = 'entry'; fusionForm = ''; fuseAt = null; taoPair = null; fuseActor = null;
    T = hasLab() ? T_MEWTWO : hasLake() ? T_LUGIA : hasMoon() ? T_MOON : hasSuicuneEvt() ? T_SUI : hasSky() ? T_SKY : hasSummit() ? T_ARCEUS : hasTao() ? T_UNOVA : hasDelibird() ? delMarks() : T_DEFAULT;
    armyPreloaded = true;
    G.Sprites.preload([sp.dex, sp.clone], 12000);
    if (hasLab()) G.LabFX.prepare();
    if (hasLake()) G.SeaFX.prepare();
    if (hasMoon()) G.CresseliaFX.prepare();
    if (hasSuicuneEvt()) G.AuroraLakeFX.prepare();
    if (hasDelibird()) {
      if (delFx()) delFx().prepare();
      G.Sprites.preload([225], 12000, false, null, 'gmax');           // forma Gigamax (sprites.js: 'gmax'); sin ella, fallback
    }
    if (hasSky()) {
      G.Sprites.preload([384, 386], 12000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']);
      if (hasRay()) G.Sprites.preload([384], 12000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt'], 'mega');
      G.SkyFX.prepare();
    }
    if (hasSummit()) G.GenesisFX.prepare();
    if (hasTao()) {
      G.Sprites.preload([643, 644, 646, 621], 12000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']);
      if (G.KYUREM_FORM && G.KYUREM_FORM.white) G.Sprites.preload([646], 12000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'], 'white');
      if (G.KYUREM_FORM && G.KYUREM_FORM.black) G.Sprites.preload([646], 12000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'], 'black');
      setupEntryCine();
    }
    const bossSkin = halloweenBoss(sp.dex);
    cineAnim = new G.Sprites.Animator(sp.dex, 1, false, bossSkin);
    if (bossSkin) G.Sprites.preload([sp.dex], 12000, false, null, bossSkin);
    G.Touch.reset();
    G.Audio.music(null);
  }

  function skip() {
    if (phase !== 'cine' || !canSkip || ct >= T.BACK) return;
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['rk']);
    doSkip();
  }
  function doSkip() {
    if (phase !== 'cine') return;
    if (!ported) port({ quiet: true });
    if (G.Camera) { if (G.Camera.setZoom) G.Camera.setZoom(1); else G.Camera.zoom = 1; }
    land(true);
    snapPlayers(spawnOffY());
    ct = T.BACK;
  }

  function snapPlayers(offY) {
    if (!center) return;
    const ps = G.Game.everyone();
    ps.forEach((p, i) => {
      p.x = center.x + (i - (ps.length - 1) / 2) * 34;
      p.y = center.y + offY;
    });
    if (G.RunAllies) G.RunAllies.placeWith(G.Game.player);
  }

  function port(opts = {}) {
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
    const fromY = hasLab() ? PL_TO : spawnOffY();
    snapPlayers(fromY);
    if (hasLab() || hasLake() || hasSky() || hasSummit() || hasMoon() || hasSuicuneEvt() || hasDelibird()) {
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
    }
    G.Camera.x = pl.x; G.Camera.y = pl.y;
    if (hasLab()) {
      G.LabFX.start(center, halloweenBoss(spec().dex));
      const c0 = G.LabFX.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (opts.quiet) G.LabFX.setLocal(G.LabFX.M.BACK);
    }
    if (hasLake()) {
      G.SeaFX.start(center, halloweenBoss(spec().dex));
      const c0 = G.SeaFX.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c0.zoom); else G.Camera.zoom = c0.zoom;
      if (opts.quiet) G.SeaFX.setLocal(G.SeaFX.M.BACK);
    }
    if (hasMoon()) {
      G.CresseliaFX.start(center);
      const c0 = G.CresseliaFX.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c0.zoom); else G.Camera.zoom = c0.zoom;
      if (opts.quiet) G.CresseliaFX.setLocal(G.CresseliaFX.M.BACK);
    }
    if (hasSuicuneEvt()) {
      G.AuroraLakeFX.start(center);
      const c0 = G.AuroraLakeFX.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c0.zoom); else G.Camera.zoom = c0.zoom;
      if (opts.quiet) G.AuroraLakeFX.setLocal(G.AuroraLakeFX.M.BACK);
    }
    if (hasDelibird() && delFx()) {                                   // delibird-gmax: intro del agente visual
      const F = delFx();
      F.start(center);
      const c0 = F.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c0.zoom || 1); else G.Camera.zoom = c0.zoom || 1;
      if (opts.quiet && F.setLocal && F.M) F.setLocal(F.M.BACK);
    }
    if (hasSky()) {
      G.SkyFX.start(center, halloweenBoss(384), pick);
      const c0 = G.SkyFX.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c0.zoom); else G.Camera.zoom = c0.zoom;
      if (opts.quiet) G.SkyFX.setLocal(G.SkyFX.M.BACK);
    }
    if (hasSummit()) {
      G.GenesisFX.start(center);
      const c0 = G.GenesisFX.camTarget(0);
      G.Camera.x = c0.x; G.Camera.y = c0.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c0.zoom); else G.Camera.zoom = c0.zoom;
      if (opts.quiet) G.GenesisFX.setLocal(G.GenesisFX.M.BACK);
    }
  }

  function land(quiet = false) {
    if (landed) return;
    landed = true;
    if (quiet || hasSummit()) return;
    const sp = spec();
    G.Camera.kick(1.2);
    G.Game.flash(sp.flash, 0.7);
    G.Audio.sfx('land');
    const x = center.x, y = center.y;
    for (let i = 0; i < 4; i++) G.FX.ring(x, y, 10 + i * 20, 260 + i * 140, i % 2 ? sp.flash : sp.main, 0.5 + i * 0.25, 8 - i);
    G.FX.burst(x, y - 20, sp.main, 60, 360);
    G.FX.burst(x, y - 10, '#ffffff', 30, 240);
  }

  function bossHp() {
    D = diffOf();
    const n = G.Game.everyone().length;
    const t = (G.Tiers && G.Tiers.finaleAt && G.Tiers.finaleAt()) || 900;
    const floor = (35 * t) * (G.Coop.scaleHp ? G.Coop.scaleHp(n) : 1) * D.hp;
    return Math.max(floor, singleDps() * D.ttk);
  }

  function rollFinaleShiny(dex) {
    return !!(G.Sprites && G.Sprites.hasShiny(dex) && Math.random() < 1 / 512);
  }

  function makeFinale(def, x, y, shiny) {
    const e = new G.Enemy(def, x, y, { hp: 1, dmg: 1, spd: 1 }, true);
    e.finale = true;
    e.finalePhase = 1;
    e.finaleLock = 1.2;
    e.finaleCd = 1.4;
    e.finaleTp = 2.2;
    e.finaleCycle = 0;
    e.barrierT = 0;
    e.cloneT = 0;
    e.finaleCast = null;
    e.tp = null;
    if (shiny) {
      e.shiny = true;
      e.maxHp *= 2;
      e.hp = e.maxHp;
    }
    G.EnemyMgr.add(e);
    dressFinale(e);
    if (e.shiny) {
      const form = (e.anim && e.anim.form) || '';
      e.anim = new G.Sprites.Animator(e.dex, e.scale || 1, true, form);
      if (G.Sprites.preload) G.Sprites.preload([e.dex], 8000, true);
    }
    return e;
  }

  /** Skin de Halloween en el jefe de Kanto (Mewtwo), Johto (Lugia) y Hoenn (Rayquaza), solo con el evento activo. */
  function halloweenBoss(dex) {
    const d = dex | 0;
    if ((d === 150 || d === 249 || d === 384) && G.Season && G.Season.is && G.Season.is('halloween')) return 'halloween';
    return '';
  }
  function dressFinale(e) {
    if (e && e.mega) return e;
    const form = e && e.finale ? halloweenBoss(e.dex) : '';
    if (!form || (e.anim && e.anim.form === form)) return e;
    e.anim = new G.Sprites.Animator(e.dex, e.scale || 1, !!e.shiny, form);
    return e;
  }

  function spawnBoss() {
    const sp = spec();
    const e = makeFinale({
      dex: sp.dex, name: bossName(), behavior: 'ranged',
      hp: Math.round(bossHp()), spd: 96, dmg: 18, xp: 0,
      shotDmg: 14, shotCd: 2.2, range: 260
    }, center.x, center.y, rollFinaleShiny(sp.dex));
    boss = e;
    if (hasDelibird()) delSetup(e);
    return e;
  }

  function fight() {
    const fusing = hasTao() && act === 'fuse';
    G.Grace.start();
    phase = 'fight';
    taoPair = null;
    fuseActor = null;
    if (G.Camera) { if (G.Camera.setZoom) G.Camera.setZoom(1); else G.Camera.zoom = 1; }
    if (!fusing) {
      if (!ported) port({ quiet: true });
      if (hasLab()) G.LabFX.final();
      if (hasLake()) G.SeaFX.final();
      if (hasMoon()) G.CresseliaFX.final();
      if (hasSuicuneEvt()) G.AuroraLakeFX.final();
      if (hasDelibird() && delFx() && delFx().final) delFx().final();
      if (hasSummit()) G.GenesisFX.final();
      if (hasSky()) G.SkyFX.final();
      land(true);
      snapPlayers(spawnOffY());
      arenaT = 0; musicName = spec().music; seenPhase = 1; winArmed = false; winT = 0; shinyFinale = false;
      const s = G.DB.save;
      if (s && s.stats) s.stats.finale = (s.stats.finale | 0) + 1;
      if (authority()) {
        if (hasTao()) spawnDuo();
        else spawnBoss();
      }
      if (hasLake()) G.Weather.force('rain', 3600, { quiet: true, full: true });
      const woke = boss && boss.shiny ? ' shiny' : '';
      if (hasDelibird()) G.Spawner.say('¡Jo, jo, jo! ¡Hora de repartir regalos!', 3, true);
      else G.Spawner.say(hasTao() ? 'Reshiram y Zekrom han despertado' : bossName() + woke + ' ha despertado', 3, true);
    } else {
      musicName = spec().music;
      winArmed = false;
      if (authority()) spawnFusion();
      const who = fusionForm === 'white' ? 'Kyurem Blanco' : 'Kyurem Negro';
      G.Spawner.say(who + (boss && boss.shiny ? ' shiny' : '') + ' ha despertado', 3, true);
    }
  }

  let dbgHold = null;
  function cineTick(dt) {
    const prev = ct;
    ct += dt;
    if (dbgHold != null) ct = dbgHold;
    const at = x => prev < x && ct >= x;
    const pl = G.Game.player;
    if (cineAnim) cineAnim.update(dt);
    if (at(0.01)) { G.Audio.sfx('quake'); G.Camera.kick(0.9); }
    if (ct < T.FLASH && Math.random() < dt * 3) G.Camera.kick(0.15);
    if (at(T.TITLE)) G.Audio.sfx('toll');
    if (at(T.FLASH)) G.Game.flash(spec().flash, 0.9);
    if (at(T.PORT) && !ported) port();
    if (at(T.DESC)) G.Audio.sfx('descend');
    if (hasSky() && ported) {
      snapPlayers(ct < T.BACK ? 340 : spawnOffY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      G.SkyFX.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    if (hasSummit() && ported) {
      snapPlayers(spawnOffY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      G.GenesisFX.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    if (hasLab() && ported) {
      snapPlayers(PL_TO);
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      G.LabFX.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    if (hasLake() && ported) {
      snapPlayers(shoreY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      G.SeaFX.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    if (hasMoon() && ported) {
      snapPlayers(spawnOffY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      G.CresseliaFX.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    if (hasSuicuneEvt() && ported) {
      snapPlayers(spawnOffY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      G.AuroraLakeFX.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    const dfx = hasDelibird() && ported ? delFx() : null;             // delibird-gmax: intro del agente visual (si existe)
    if (hasDelibird() && ported) {
      snapPlayers(spawnOffY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      if (dfx) dfx.tick(Math.max(0, prev - T.PORT), ct - T.PORT, dt);
    }
    if (hasTao() && ported && ct < T.BACK) tickTao(dt, at);
    if (ported && !landed) {
      if ((hasLab() || hasLake() || hasSky() || hasMoon() || hasSuicuneEvt() || hasSummit() || dfx) && at(T.LAND)) landed = true;
      else if (!hasSky() && !hasSummit() && !hasTao() && at(T.LAND)) land();
    }
    let tx = pl.x, ty = pl.y;
    if (ported && ct < T.BACK) {
      if (hasTao() && act === 'fuse' && fuseAt) {
        tx = fuseAt.x;
        ty = fuseAt.y - 28;
      } else tx = center.x;
      if (!(hasTao() && act === 'fuse' && fuseAt)) {
        ty = center.y - 40;
      }
    }
    if (hasLab() && ported) {
      const c = G.LabFX.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom); else G.Camera.zoom = c.zoom;
    }
    if (hasLake() && ported) {
      const c = G.SeaFX.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom); else G.Camera.zoom = c.zoom;
    }
    if (hasMoon() && ported) {
      const c = G.CresseliaFX.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom); else G.Camera.zoom = c.zoom;
    }
    if (hasSuicuneEvt() && ported) {
      const c = G.AuroraLakeFX.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom); else G.Camera.zoom = c.zoom;
    }
    if (dfx) {
      const c = dfx.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom || 1); else G.Camera.zoom = c.zoom || 1;
    }
    if (hasSummit() && ported) {
      const c = G.GenesisFX.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom); else G.Camera.zoom = c.zoom;
    }
    if (hasSky() && ported) {
      const c = G.SkyFX.camTarget(ct - T.PORT);
      tx = c.x; ty = c.y;
      if (G.Camera.setZoom) G.Camera.setZoom(c.zoom); else G.Camera.zoom = c.zoom;
    }
    if (!cam || at(T.PORT) || (ported && !cam.ported)) cam = { x: G.Camera.x, y: G.Camera.y, ported };
    const follow = (hasTao() && act === 'fuse') ? 6 : (hasLab() || hasLake() || hasSky() || hasMoon() || hasSuicuneEvt() || hasSummit() || dfx) ? 4.5 : 2.2;
    cam.x = G.U.damp(cam.x, tx, follow, dt); cam.y = G.U.damp(cam.y, ty, follow, dt);
    G.Camera.follow(cam.x, cam.y, dt);
    if (ct >= T.END) { cam = null; fight(); }
  }

  // Calienta texturas procedurales de un efecto: un paso por fotograma en vez de 100–190 ms de golpe
  // en mitad de la partida (en móvil llegaba a ~1 s). Cada paso es idempotente: si la escena arranca
  // antes de acabar, su prepare() completa lo que falte.
  function warm(fx) {
    if (!fx || !fx.prepareSteps) { if (fx && fx.prepare) fx.prepare(); return; }
    let steps;
    try { steps = fx.prepareSteps(); } catch (e) { G.Diag.err('warm', e); return; }
    let i = 0;
    (function next() {
      if (i >= steps.length) return;
      try { steps[i++](); } catch (e) { G.Diag.err('warm.step', e); return; }
      requestAnimationFrame(next);
    })();
  }

  function update(dt, pl, time) {
    if (G.Coop && G.Coop.pvp) return;
    const at = G.Tiers && G.Tiers.finaleAt ? G.Tiers.finaleAt() : 0;
    if (!phase) {
      sampleDps(dt);
      if (!armyPreloaded && at && time >= at - 25) {
        armyPreloaded = true;
        if (hasLab()) { G.Sprites.preload([spec().dex, spec().clone], 20000, false, ['Idle', 'Walk', 'Charge']); warm(G.LabFX); }
        if (hasLake()) { G.Sprites.preload([spec().dex, spec().clone], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']); warm(G.SeaFX); }
        if (hasMoon()) { G.Sprites.preload([spec().dex, spec().clone], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']); warm(G.CresseliaFX); }
        if (hasSuicuneEvt()) { G.Sprites.preload([spec().dex, spec().clone], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']); warm(G.AuroraLakeFX); }
        if (hasDelibird()) {
          G.Sprites.preload([spec().dex, spec().clone], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']);
          G.Sprites.preload([225], 20000, false, null, 'gmax');
          if (delFx()) warm(delFx());
        }
        if (hasSky()) {
          G.Sprites.preload([384, 386, 371, 605], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']);
          if (hasRay()) G.Sprites.preload([384], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt'], 'mega');
          warm(G.SkyFX);
        }
        if (hasSummit()) { G.Sprites.preload([spec().dex, spec().clone], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']); warm(G.GenesisFX); }
        if (hasTao()) G.Sprites.preload([643, 644, 646, 621], 20000, false, ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge']);
      }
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
    if (hasTao()) dressTao();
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

  const megaMul = () => (boss && boss.mega && !boss.dead) ? MEGA_DMG : 1;
  function pct(base) { return G.U.clamp(base * D.dmg * megaMul(), 0.12, megaMul() > 1 ? 0.34 : 0.32); }
  function sz(v) { return v * D.size; }
  function windMin(s) { return Math.max(FU.speed > 1 ? 0.32 : 0.45, s); }
  /** Fúria: área (radio/ancho/largo), tiempo de aviso y velocidad de proyectil. */
  function fa(v) { return sz(v) * FU.area; }
  function fw(s) { return windMin(s / FU.speed); }
  function fs(v) { return v * FU.shot; }
  function furyOf(e) { return hasFury() && e ? G.U.clamp((e.finalePhase | 0) - 1, 0, 2) : 0; }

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

  /** Mega Rayquaza: cambia el sprite (también en los clientes de coop) y agranda un poco el cuerpo. */
  function megaSwap(e) {
    if (e.mega) return;
    e.mega = true;
    e.finaleLock = Math.max(e.finaleLock || 0, 1.6);
    const dir = e.anim ? e.anim.dir : 0;
    const sc = (e.scale || 1) * G.Sprites.packDrawScale(384, 'mega');
    e.anim = new G.Sprites.Animator(384, sc, !!e.shiny, 'mega');
    e.anim.dir = dir;
    e.anim.play('Attack', { speed: 0.9 });
    e.r *= 1.12; e.bodyH *= 1.12;
  }

  /** Mega Evolução do Rayquaza com a mesma cinemática do jogador (G.MegaCine); a troca de sprite ocorre na explosão. */
  function startMegaCine(e) {
    if (e.mega) return;
    e.flash = 0;
    if (e.anim) e.anim.loop('Idle');
    const ok = G.MegaCine && G.MegaCine.startBoss && G.MegaCine.startBoss(e, {
      dex: 384, fromName: bossName(), toName: G.Mega.formName(384), apply: () => megaSwap(e)
    });
    if (!ok) megaSwap(e);
  }

  function enterPhase(e, next) {
    e.finalePhase = next;
    e.finaleLock = next === 3 ? 1.4 : 1.0;
    e.finaleCast = null;
    e.tp = null;
    e.dash = null;
    e.lugBag = null;
    e.q = [];
    e.finaleCd = 0.6;
    const sp = spec();
    const kitType = sp.kit === 'rayquaza' ? 'dragon' : (sp.kit === 'lugia' || sp.kit === 'suicune-evt') ? 'water' : sp.kit === 'arceus' ? 'normal' : sp.kit === 'delibird-gmax' ? DEL_TYPE : 'psychic';
    G.Camera.kick(1.0);
    G.Game.flash(next === 3 ? sp.flash : sp.main, 0.45);
    G.FX.ring(e.x, e.y, 10, 280, sp.main, 0.7, 8);
    G.FX.burst(e.x, e.y - 16, next === 3 ? sp.flash : sp.main, 40, 280);
    const dragon = e.tao === 'reshiram' || e.tao === 'zekrom';
    const who = (e.tao && TAO[e.tao]) ? TAO[e.tao].name : bossName();
    if (sp.kit === 'delibird-gmax') delGateGift(e);                     // 1 regalo dorado (pickup gift) en cada portón
    if (next === 2 && sp.kit === 'delibird-gmax') {
      startGmax(e);                                                     // sin barrierT: el finaleLock de la transformación protege
    } else if (next === 2) {
      if (!dragon) e.barrierT = 4;
      G.Spawner.say(hasLake() ? 'El mar se agita alrededor de Lugia' : hasMoon() ? 'El lago se enciende de luz lunar' : hasSuicuneEvt() ? 'El viento se vuelve hielo' : hasSummit() ? 'Arceus invoca las Placas' : who + ' concentra su poder', 2.6, true);
    } else if (next === 3 && !dragon) {
      musicName = sp.rage;
      if (!hasRay()) G.Spawner.say(hasLake() ? 'Lugia desata la tormenta' : hasSummit() ? 'Arceus rompe el Primer Trazo' : hasDelibird() ? '¡El saco de Delibird se desborda!' : bossName() + ' pierde el control', 2.8, true);
      if (G.Hazards) G.Hazards.clear();
      if (hasDelibird()) delClear(e, true);
      FU = furyTab()[hasFury() ? 2 : 0];
      if (hasRay()) { e.finaleLock = 2.4; startMegaCine(e); return; }
      G.Hazards.add({
        kind: 'zone', x: e.x, y: e.y, r: fa(200), delay: fw(0.9),
        type: kitType, color: sp.flash, pct: pct(0.26), dmg: 1, boss: true
      });
    }
  }

  function gatesOf(e) {
    return (e && e.gates && e.gates.length) ? e.gates : hasFury() ? LAB_GATES : GATES;
  }

  /** Vida mínima de la fase actual: con lock no se baja de aquí ni se salta de fase. */
  function holdFloor(e) {
    const g = gatesOf(e);
    if (!(e.gates && e.gates.length)) {
      if (e.finalePhase <= 2) return Math.floor(e.maxHp * gatesOf(e)[0]) + 1;
      return Math.floor(e.maxHp * gatesOf(e)[1]) + 1;
    }
    if (e.finalePhase > g.length) return 1;
    const idx = Math.max(0, Math.min(e.finalePhase, g.length) - 1);
    return Math.floor(e.maxHp * g[idx]) + 1;
  }

  function clampHit(e, amount) {
    if (!e.finale || e.dead) return amount;
    if (e.finaleLock > 0) amount *= 0.2;
    if (e.barrierT > 0) amount *= 0.4;
    if (e.mega) amount *= MEGA_TAKEN;
    if (e.gmax && e._strike && DEL_RESIST[e._strike.type]) amount *= DEL_RESIST[e._strike.type];   // protección de energía Dynamax
    amount = Math.max(0, amount);
    if (e.finaleLock > 0) {
      const hold = holdFloor(e);
      if (e.hp - amount < hold) return Math.max(0, e.hp - hold);
      return amount;
    }
    const g = gatesOf(e);
    const next = e.finalePhase <= g.length ? g[e.finalePhase - 1] : 0;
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
    FU = furyTab()[furyOf(e)];
    boss = e;
    if (e.finaleLock > 0) e.finaleLock -= dt;
    if (e.barrierT > 0) e.barrierT -= dt;
    const tg = targetOf(e) || pl;
    if (!tg) { e.anim.loop('Idle'); return; }
    if (hasFury()) { trackPath(e, tg, dt); tickQueue(e, dt, tg); }
    if (hasMoon()) tickCresselia(e, dt);
    if (hasSuicuneEvt()) tickSuicuneEvt(e, dt);
    if (hasDelibird()) {
      const st = tickDelibird(e, dt, tg);                               // 'hop' (en el aire) | 'xform' (gigamaxizando) | ''
      if (st === 'hop') return;
      if (st) { touch(e, tg, dt); return; }
    }

    touch(e, tg, dt);
    if (e.dash) { tickDash(e, dt); return; }
    if (e.tp) { tickTeleport(e, dt, tg); return; }
    if (e.finaleCast) { tickCast(e, dt, tg); return; }

    const dist = G.U.dist(e.x, e.y, tg.x, tg.y);
    const [dx, dy] = G.U.norm(tg.x - e.x, tg.y - e.y);
    e.anim.dir = G.Sprites.dirFromAngle(Math.atan2(dy, dx));

    let want = 220, chaseK = 0.85;
    if (e.finalePhase === 1) { want = dist < 180 ? 200 : dist > 260 ? 220 : dist; chaseK = dist < 180 ? -0.7 : dist > 260 ? 0.7 : 0.15; }
    else if (e.finalePhase === 2) { chaseK = 1.0; }
    else { chaseK = 1.12; }

    let spd = Math.max(70, (tg.spd || 100) * chaseK * D.spd) * (G.Tiers && G.Tiers.ultraMoveMul ? G.Tiers.ultraMoveMul() : 1)
      * (hasLake() || hasSky() || hasMoon() || hasSuicuneEvt() || hasSummit() ? 1 + furyOf(e) * 0.12 : 1);
    if (hasDelibird()) spd = e.gmax ? Math.max(DEL.gmaxMinSpd, spd * DEL.gmaxSpd[e.finalePhase >= 3 ? 1 : 0]) : spd * DEL.smallSpd;
    e.x += dx * spd * dt * (chaseK < 0 ? -1 : 1);
    e.y += dy * spd * dt * (chaseK < 0 ? -1 : 1);
    if (e.finalePhase === 1 && dist >= 180 && dist <= 260) {
      e.x += -dy * spd * dt * 0.35;
      e.y += dx * spd * dt * 0.35;
    }
    e.anim.loop('Walk', Math.max(0.8, spd / 90));

    if (e.gmax) e.finaleTp = 1e9;                                        // el Gigamax no se teletransporta
    e.finaleTp -= dt;
    e.finaleCd -= dt * (G.TypeStatus ? G.TypeStatus.atkRate(e) : 1) * (G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1);
    if (e.finalePhase === 3 && D.clone) {
      e.cloneT -= dt;
      if (e.cloneT <= 0) { spawnClones(e, tg); e.cloneT = D.clone / FU.speed; }
    }

    const taoDragon = e.tao === 'reshiram' || e.tao === 'zekrom';
    if (!(taoDragon && e.finalePhase === 1) && e.finaleTp <= 0 && e.finaleLock <= 0) {
      startTeleport(e, tg, e.finalePhase === 3 ? 'behind' : 'flank');
      return;
    }
    if (e.finaleCd <= 0 && e.finaleLock <= 0) {
      startAttack(e, tg);
    }
  }

  function touch(e, tg, dt) {
    e.touchCd = (e.touchCd || 0) - dt * (G.TypeStatus ? G.TypeStatus.atkRate(e) : 1) * (G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1);
    if (e.touchCd > 0 || tg.dead) return;
    if (G.U.dist(e.x, e.y, tg.x, tg.y) > e.r * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1) + tg.r) return;
    e.touchCd = 0.6;
    const reflect = e.barrierT > 0;
    const pctD = reflect ? 0.06 : 0.08 * D.dmg * megaMul();
    const sp = spec();
    tg.hurt(Math.max(1, tg.maxHp * pctD), sp.kit === 'rayquaza' ? 'dragon' : sp.kit === 'lugia' ? 'flying' : sp.kit === 'suicune-evt' ? SUI_TYPE : sp.kit === 'arceus' ? 'normal' : sp.kit === 'delibird-gmax' ? DEL_TYPE : 'psychic', reflect, 'special');
    if (reflect) G.FX.ring(e.x, e.y, e.r, e.r * 3, sp.flash, 0.3, 3);
  }

  function startTeleport(e, tg, kind) {
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    const a = kind === 'behind' ? ang + Math.PI : ang + (Math.random() < 0.5 ? 1.2 : -1.2);
    const d = kind === 'behind' ? 90 : 200;
    const tx = tg.x + Math.cos(a) * d, ty = tg.y + Math.sin(a) * d;
    const wind = windMin(((kind === 'behind' ? 0.4 : 0.6) + D.tp) / FU.speed);
    e.tp = { x: tx, y: ty, t: 0, wind, after: kind === 'behind' };
    e.finaleTp = (kind === 'behind' ? 3.2 : hasLake() ? 5.5 : 7) / FU.speed;
    ringNet(tx, ty, 48, spec().main);
    e.anim.play('Charge', { speed: 1.1 });
  }

  function tickTeleport(e, dt, tg) {
    const sp = spec();
    e.tp.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
    if (e.tp.t < e.tp.wind) return;
    ringNet(e.x, e.y, 36, sp.main);
    for (let i = 0; i < 3; i++) G.FX.px(e.x + G.U.rand(-18, 18), e.y - G.U.rand(0, e.bodyH), sp.main, { vy: -40, life: 0.5 });
    e.x = e.tp.x; e.y = e.tp.y;
    ringNet(e.x, e.y, 42, sp.flash);
    const after = e.tp.after;
    e.tp = null;
    if (after && tg) {
      if (sp.kit === 'rayquaza') dragonCut(e, tg);
      else if (sp.kit === 'lugia' || sp.kit === 'suicune-evt') aeroCut(e, tg);
      else if (sp.kit === 'arceus') goldCut(e, tg);
      else if (sp.kit === 'delibird-gmax') delCanto(e, tg);             // (no ocurre: el Gigamax no se teletransporta)
      else if (sp.kit === 'unova') beamAt(e, tg, e.tao === 'black' || e.tao === 'zekrom' ? 'electric' : e.tao === 'reshiram' ? 'fire' : 'ice', '#e8f4ff', 280, 28, 0.16);
      else psychoCut(e, tg);
    }
  }

  function startAttack(e, tg) {
    e.finaleCycle = (e.finaleCycle || 0) + 1;
    const ph = e.finalePhase;
    const n = e.finaleCycle;
    if (e.tao === 'reshiram' || e.tao === 'zekrom' || e.tao === 'white' || e.tao === 'black') {
      startTao(e, tg);
      return;
    }
    if (spec().kit === 'rayquaza') { startRayquaza(e, tg, ph, n); return; }
    if (spec().kit === 'lugia') { startLugia(e, tg, ph, n); return; }
    if (spec().kit === 'arceus') { startArceus(e, tg, ph, n); return; }
    if (spec().kit === 'deoxys') { startDeoxys(e, tg, ph, n); return; }
    if (hasLab()) { startMewtwo(e, tg, ph, n); return; }
    if (hasMoon()) { startCresselia(e, tg, ph, n); return; }
    if (hasSuicuneEvt()) { startSuicuneEvt(e, tg, ph); return; }
    if (hasDelibird()) { startDelibird(e, tg, ph); return; }
  }

  /* ============ Kit de Cresselia (evento Koffing vs Cresselia; solo, sin coop) ============
   * Fase 1: corte, aurora, danza · fase 2 suma sueno · fase 3 suma luna. Todo con fa/fw/fs como Lugia.
   * Fase 1 en orden fijo; las fúrias barajan una bolsa (bagPick). Ficha: docs/ataques/ficha-cresselia.md. */
  const CRES_CD = [2.6, 1.9, 1.4];
  const CRES_ROT = [['corte', 'aurora', 'corte', 'danza'], ['corte', 'aurora', 'danza', 'sueno'], ['corte', 'aurora', 'danza', 'sueno']];
  const CRES_COL = ['#9ffbe0', '#8fe8ff', '#c9a6ff', '#ffa8d8', '#9ffbe0', '#8fe8ff', '#c9a6ff'];   // fitas da aurora
  const CRES_HEAVY = ['danza', 'luna'];
  const DANZA = { n: [2, 3, 3], rate: [0.008, 0.010, 0.012], need: [0.8, 1.2, 1.2], warn: 1.4, life: 8, heal: 0.05 };
  const LUNA = { pct: 0.28, minWarn: 1.8, warn: 2.6, every: 4, minGap: 14000 };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function cShot(x, y, ang, spd, frac, o) {
    const sh = G.Projectiles.spawn({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(boss) * (frac + FU.plus * 0.5) * D.dmg * megaMul()),
      r: (o.r || 8) * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: o.life || 2.6,
      friendly: false, color: o.color || spec().main, mtype: 'psychic', cat: 'special',
      vis: G.VFX.forType('psychic'), owner: boss, slowPl: o.slow || 0
    });
    if (o.moon) sh.moon = sh.keep = true;
    if (o.cloud) sh.cloud = sh.keep = true;
    return sh;
  }

  /** Media luna: vai reta até a borda do lago (cálculo analítico) e, ao expirar lá, rebate uma vez (onExpire). */
  function cresMoon(x, y, ang, spd, fury) {
    const R = (ARENA_R - 1.5) * TS(), ox = x - center.x, oy = y - center.y, dx = Math.cos(ang), dy = Math.sin(ang);
    const b = ox * dx + oy * dy, c = ox * ox + oy * oy - R * R;
    const dist = c > 0 ? 8 : Math.max(8, -b + Math.sqrt(Math.max(0, b * b - c)));
    const p = cShot(x, y, ang, spd, 0.11, { life: dist / spd, moon: true });
    p.onExpire = () => {
      const px = x + dx * dist, py = y + dy * dist, nx = (px - center.x) / R, ny = (py - center.y) / R;
      const dn = dx * nx + dy * ny;
      let vx = dx - 2 * dn * nx, vy = dy - 2 * dn * ny;
      const t = boss && targetOf(boss);
      if (fury >= 1 && t) {                                           // fase 2+: o retorno se inclina 35% para ti
        const tx = t.x - px, ty = t.y - py, tl = Math.hypot(tx, ty) || 1;
        vx = vx * 0.65 + tx / tl * 0.35; vy = vy * 0.65 + ty / tl * 0.35;
      }
      G.FX.ring(px, py, 4, 30, '#9ffbe0', 0.35, 3);
      G.FX.burst(px, py - 6, '#c8fff0', 7, 120);
      cShot(px, py, Math.atan2(vy, vx), spd * (fury >= 2 ? 1.3 : 1), 0.09, { life: 2.4, moon: true, r: 6.5 });
    };
  }

  /** Corte Lunar: leque de 5/7 meias-luas apontado a ti; rebatem na borda do lago. `short`: combo de 3 luas. */
  function cresCorte(e, tg, short) {
    const fury = furyOf(e), n = short ? 3 : fury ? 7 : 5, spread = short ? 0.6 : fury ? 1.15 : 0.9, spd = fs(200);
    const fan = (b, t, shift) => {
      const a0 = aimOf(b, t) + shift;
      for (let i = 0; i < n; i++) cresMoon(b.x, b.y, a0 + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), spd, fury);
      b.anim.play('Shoot');
    };
    if (short) { fan(e, tg, 0); return; }
    e.anim.play('Charge', { speed: 1.3 });
    holdCast(e, 0.6);
    later(e, 0.45, (b, t) => fan(b, t, 0));
    if (fury >= 2) later(e, 0.45 + 0.7 / FU.speed, (b, t) => fan(b, t, spread * 0.4));   // segundo leque cruza o primeiro
  }

  /** Raio de Aurora: cinco/sete fitas coloridas em arco, varrendo, com um vão (dois na fase 2+). `short`: um feixe só. */
  function cresAurora(e, tg, short) {
    const fury = furyOf(e), wind = fw(0.95), gap = 0.18 / FU.speed;
    if (short) {
      const p = lead(tg, 0.5);
      lugBeam(e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), 520, 64, wind, 0.17, 'psychic', CRES_COL[0]);
      return;
    }
    const OFF = fury ? [-1.4, -1.1, -0.8, -0.1, 0.2, 0.9, 1.2] : [-0.9, -0.6, -0.3, 0.3, 0.6];
    const lit = e.shr && e.shr.length ? 1.2 : 1;                      // santuário aceso: vãos 20% maiores
    const arc = (b, t, side) => {
      const g = aimOf(b, t) + side * (fury ? 0.8 : 0.5);
      OFF.forEach((o, k) => later(b, k * gap, bb => lugBeam(bb.x, bb.y, g + side * o * lit, 520, 64, wind, 0.17, 'psychic', CRES_COL[k % CRES_COL.length])));
      b.anim.play('Charge', { speed: 1.1 });
    };
    const side = Math.random() < 0.5 ? 1 : -1, span = OFF.length * gap + wind;
    lugHold(e, span + 0.2);
    arc(e, tg, side);
    if (fury >= 1) later(e, span * 0.8 + 0.2, (b, t) => arc(b, t, -side));   // volta no sentido oposto, reapontada
  }

  /** Dança Lunar: acende santuários sobre as ilhotas; ficar neles cura Cresselia (≤5% por uso) até o jogador apagá-los. */
  function cresDanza(e, tg) {
    const fury = furyOf(e), isl = G.CresseliaFX.islets().filter(s => s.big);
    if (!isl.length) return;
    isl.sort((a, b) => G.U.dist2(a.x, a.y, tg.x, tg.y) - G.U.dist2(b.x, b.y, tg.x, tg.y));
    const first = isl[Math.floor(Math.random() * 3)];
    const far = shuffle(isl.slice(isl.length - 4).filter(s => s !== first));
    const picks = [first].concat(far.slice(0, DANZA.n[fury] - 1));
    if (fury >= 2) {
      const nb = isl.slice().sort((a, b) => G.U.dist2(a.x, a.y, e.x, e.y) - G.U.dist2(b.x, b.y, e.x, e.y))[0];
      if (!picks.includes(nb)) picks[picks.length - 1] = nb;
    }
    const grp = { left: e.maxHp * DANZA.heal }, m = TS() * 0.5;
    e.shr = picks.map(s => ({ x: s.x, y: s.y, rx: s.rx + m, ry: s.ry + m, t: 0, prog: 0, grp, rate: DANZA.rate[fury], need: DANZA.need[fury] }));
    e.shrPh = e.finalePhase;
    G.Spawner.say('La luna se llena de luz', 2.2, true);
    e.anim.play('Charge', { speed: 0.9 });
    lugHold(e, 0.5);
    for (const s of e.shr) ringNet(s.x, s.y, Math.max(s.rx, s.ry), spec().main);
  }

  /** Techo de cura: nunca sobe de la vida con que empezó la fase actual. */
  function healCeil(e) {
    const g = gatesOf(e), ph = e.finalePhase | 0;
    return ph <= 1 ? e.maxHp : Math.floor(e.maxHp * g[Math.min(ph - 2, g.length - 1)]);
  }

  /** Tick (cada frame, solo anfitrión): santuarios de la Dança Lunar y nubes del Sonho Pesado. */
  function tickCresselia(e, dt) {
    const pl = G.Game.player;
    if (e.clouds && e.clouds.length) {
      const all = G.Projectiles.all(), tgt = targetOf(e) || pl;
      for (let i = e.clouds.length - 1; i >= 0; i--) {
        const p = e.clouds[i];
        if (p.t >= p.life || !all.includes(p)) { e.clouds.splice(i, 1); continue; }
        if (!tgt) continue;
        const [nx, ny] = G.U.norm(tgt.x - p.x, tgt.y - p.y);
        p.vx = G.U.damp(p.vx, nx * p.cspd, 1.6, dt);
        p.vy = G.U.damp(p.vy, ny * p.cspd, 1.6, dt);
      }
    }
    if (e.shrPh !== e.finalePhase) { e.shr = null; e.shrPh = e.finalePhase; }
    if (!e.shr || !e.shr.length || !pl) return;
    const ceil = healCeil(e);
    for (let i = e.shr.length - 1; i >= 0; i--) {
      const s = e.shr[i];
      s.t += dt;
      if (s.t < DANZA.warn) continue;
      if (Math.random() < dt * 14 && G.Camera.sees(s.x, s.y, 80)) {
        G.FX.px(s.x + G.U.rand(-s.rx, s.rx) * 0.7, s.y + G.U.rand(-s.ry, s.ry) * 0.7, Math.random() < 0.5 ? '#c8fff0' : '#ffd0ea', { vx: G.U.rand(-6, 6), vy: G.U.rand(-46, -20), life: G.U.rand(0.6, 1.1) });
      }
      const inn = !pl.dead && ((pl.x - s.x) / s.rx) ** 2 + ((pl.y - s.y) / s.ry) ** 2 < 1;
      if (inn) { pl.slowT = Math.max(pl.slowT || 0, 0.25); s.prog += dt; }
      else s.prog = Math.max(0, s.prog - dt * 0.5);
      if (s.prog >= s.need || s.t >= DANZA.warn + DANZA.life) {
        ringNet(s.x, s.y, Math.max(s.rx, s.ry), s.prog >= s.need ? '#9ffbe0' : '#6d7fb0');
        G.FX.burst(s.x, s.y - 8, '#c8fff0', 12, 140);
        e.shr.splice(i, 1);
        continue;
      }
      if (!(e.barrierT > 0) && !e.dead && s.grp.left > 0 && e.hp < ceil) {
        const h = Math.min(e.maxHp * s.rate * dt, s.grp.left, ceil - e.hp);
        e.hp += h; s.grp.left -= h;
      }
    }
  }

  function drawShrines(ctx) {
    const b = boss;
    if (!b || b.dead || phase !== 'fight' || !b.shr || !b.shr.length) return;
    const now = performance.now() / 1000, pulse = 0.5 + 0.5 * Math.sin(now * 5);
    ctx.save();
    for (const s of b.shr) {
      const warm = s.t < DANZA.warn, k = warm ? s.t / DANZA.warn : 1;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#9ffbe0'; ctx.strokeStyle = '#d8fff4';
      if (warm) {
        ctx.setLineDash([5, 4]);
        ctx.globalAlpha = 0.14; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx * k, s.ry * k, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.globalAlpha = 0.16 + 0.1 * pulse; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 6.2832); ctx.stroke();
        ctx.setLineDash([3, 6]); ctx.globalAlpha = 0.3 + 0.2 * pulse; ctx.strokeStyle = '#ffd0ea';
        ctx.beginPath(); ctx.moveTo(s.x, s.y - 10); ctx.lineTo(b.x, b.y - 50); ctx.stroke();       // fio de luz até Cresselia
        ctx.setLineDash([]);
        if (s.prog > 0) {                                                                         // progresso de apagar
          ctx.globalAlpha = 0.95; ctx.strokeStyle = '#ff9ed0'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx * 0.72, s.ry * 0.72, 0, -1.5708, -1.5708 + 6.2832 * Math.min(1, s.prog / s.need)); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  /** Sonho Pesado: 3/4 nuvens que seguem devagar (7 s) e deixam lento; na fase 3 uma nuvem rápida cruza o mapa. */
  function cresSueno(e) {
    const fury = furyOf(e), n = fury >= 2 ? 4 : 3, spd = fury >= 2 ? 80 : 60, slow = fury >= 2 ? 2.4 : 1.8;
    e.anim.play('Charge', { speed: 0.8 });
    lugHold(e, 0.9);
    ringNet(e.x, e.y, 60, '#c9a6ff');
    later(e, 0.55, (b, t) => {
      const list = b.clouds = (b.clouds || []).filter(p => p.t < p.life);
      const a0 = Math.random() * 6.2832;
      for (let i = 0; i < n; i++) {
        const a = a0 + i * 6.2832 / n;
        const p = cShot(b.x + Math.cos(a) * 30, b.y + Math.sin(a) * 22, a, spd * 0.4, 0.07, { r: 15, life: 7, slow, cloud: true, color: '#c9a6ff' });
        p.cspd = spd; list.push(p);
      }
      if (fury >= 2) {
        const q = lead(t, 0.4), a = Math.atan2(q.y - b.y, q.x - b.x);
        cShot(b.x, b.y, a, 190, 0.07, { r: 15, life: 4, slow, cloud: true, color: '#c9a6ff' });
      }
      b.anim.play('Attack', { speed: 0.9 });
    });
  }

  /** Lua Cheia: o lago inteiro dá dano (28%) salvo nas ilhotas acesas; aviso mínimo 1,8 s. Fase 3: segunda onda. */
  function cresLuna(e, tg) {
    const isl = G.CresseliaFX.islets().filter(s => s.big);
    if (!isl.length) return;
    const wind = Math.max(LUNA.minWarn, fw(LUNA.warn)), m = TS() * 0.5;
    const safeOf = list => list.map(s => ({ x: s.x, y: s.y, rx: s.rx + m, ry: s.ry + m }));
    const wave = (t, delay, avoid) => {
      const pool = isl.slice().sort((a, b) => G.U.dist2(a.x, a.y, t.x, t.y) - G.U.dist2(b.x, b.y, t.x, t.y));
      const near = pool[0];
      const rest = shuffle(pool.filter(s => s !== near && !(avoid && avoid.includes(s))));
      const picks = [near].concat(rest.slice(0, 2));
      G.Hazards.add({
        kind: 'flood', x: center.x, y: center.y, R: ARENA_R * TS(), safe: safeOf(picks), delay,
        type: 'psychic', color: '#5ff0d8', pct: Math.min(LUNA.pct, pct(LUNA.pct)), dmg: 1, boss: true
      });
      return picks;
    };
    G.Spawner.say('La luna se llena', 2.2, true);
    e.anim.play('Charge', { speed: 0.8 });
    if (e.clouds) { e.clouds = null; }
    const first = wave(tg, wind);
    lugHold(e, 1.2);
    ringNet(e.x, e.y, 90, spec().flash);
    later(e, wind + 0.15, (b, t) => {                                   // segunda onda: outras ilhotas
      if (b.dead) return;
      for (const p of G.Projectiles.all()) if (p.cloud) p.life = 0;     // esvazia as nuvens
      wave(t, LUNA.minWarn, first);
      b.anim.play('Attack', { speed: 1 });
    });
  }

  const CRES_ATK = { corte: cresCorte, aurora: cresAurora, danza: cresDanza, sueno: cresSueno, luna: cresLuna };

  function startCresselia(e, tg, ph) {
    const fury = furyOf(e);
    const c = (e.cres && e.cres.ph === ph) ? e.cres : (e.cres = { ph, n: 0, since: 0, last: '', lunaAt: 0 });
    c.n++;
    let key;
    const now = performance.now();
    if (ph >= 3 && (c.n === 1 || (c.since >= LUNA.every && c.last !== 'danza' && now - c.lunaAt > LUNA.minGap))) key = 'luna';
    else if (ph === 2 && c.n === 1) key = 'sueno';
    else {
      let rot = CRES_ROT[fury];
      key = bagPick(e, 'cres', rot, fury, c.n);
    }
    if (key === 'luna') { c.since = 0; c.lunaAt = now; } else c.since++;
    c.last = key;
    CRES_ATK[key](e, tg);
    if (fury >= 1 && !CRES_HEAVY.includes(key) && Math.random() < (fury >= 2 ? 0.7 : 0.35)) {
      const pick = Math.random() < 0.5 ? cresCorte : cresAurora;
      later(e, 0.9 / FU.speed, (b, t) => pick(b, t, true));
    }
    e.finaleCd = CRES_CD[fury] * D.cd / FU.speed;
  }

  /* ============ Kit de Suicune (evento Charmander vs Suicune; solo, sin coop) ============
   * Fase 1: viento, aurora, viento, oleada (orden fijo) · fase 2 suma hielo (abre la fase) ·
   * fase 3 suma purif (abre la fase y vuelve cada ~4 golpes, mín. 14 s). Las fúrias barajan una bolsa (bagPick).
   * Aprieta en espacio y ritmo, no en daño. Estado local en el jefe (como e.shr de Cresselia):
   * e.snow (rastro de nieve), e.holes (placas), e.pure (círculos), e.waves (oleadas), e.gusts (avisos del viento).
   * Ficha: docs/ataques/ficha-suicune-evento.md. Todo con fa/fw/fs y la tabla LUG_FURY. */
  const SUI_TYPE = 'water';
  const SUI_CD = [2.5, 1.8, 1.35];
  const SUI_ROT = [['viento', 'aurora', 'viento', 'oleada'], ['viento', 'aurora', 'oleada', 'hielo'], ['viento', 'aurora', 'oleada', 'hielo']];
  const SUI_NOCOMBO = ['oleada', 'purif'];
  const SUI_COL = ['#8fffc0', '#8fe8ff', '#b79aff'];                      // faixas da aurora (verde, ciano, violeta)
  const VIENTO = { n: [5, 7, 7], spread: [0.9, 1.2, 1.2], frac: 0.09, r: 11, life: 2.4, spd: 150, every: 0.25,
                   snowR: [30, 30, 36], snowLife: [3, 3, 4], warn: 0.6, line: 0.3 };
  const AURORA = { pct: 0.17, warn: 0.95, blink: 0.5, branch: [0.6, 0.75, 0.75], bwarn: 0.45, w: 56, blen: 520 };
  const OLEADA = { n: [40, 40, 56], frac: 0.13, spd: 150, r: 9, warn: 0.8, safe: 0.25, again: 1.0, twist: 4.5 * Math.PI / 180, gap: 0.24, reach: 1500 };
  const HIELO = { n: [14, 14, 18], under: 3, warn: 1.2, step: 0.15, pct: 0.14, hole: [5, 5, 6], wave2: 1.5, n2: 8 };
  const PURE = { n: 3, r: 2.6, warn: 1.4, life: 6, damp: 0.5, residue: 0.6, rate: 0.007, heal: 0.04, every: 4, minGap: 14000 };
  let suiId = 1;

  function suiShot(e, x, y, ang, spd, frac, o) {
    o = o || {};
    return G.Projectiles.spawn({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(e) * (frac + FU.plus * 0.5) * D.dmg * megaMul()),
      r: (o.r || 8) * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: o.life || 2.6,
      friendly: false, color: o.color || spec().main, mtype: SUI_TYPE, cat: 'special',
      vis: G.VFX.forType(o.vis || 'ice'), owner: e, slowPl: o.slow || 0
    });
  }
  /** Rayo con patrón propio (h.sui: 'solid' | 'stripe' | 'dot'); `raw`: largo exacto (no crece con la fúria). */
  function suiBeam(x, y, ang, len, w, delay, pctN, col, pat, raw) {
    const h = G.Hazards.add({
      kind: 'beam', x, y, angle: ang, len: raw ? len : fa(len), w: fa(w),
      delay, type: SUI_TYPE, color: col, pct: pct(pctN + FU.plus), dmg: 1, boss: true
    });
    h.sui = pat;
    return h;
  }

  /** Viento del Norte: leque de rajadas largas e lentas; cada uma solta neve que só lentifica. `short`: combo de 3. */
  function suiViento(e, tg, short) {
    const fury = furyOf(e), n = short ? 3 : VIENTO.n[fury], spread = short ? 0.5 : VIENTO.spread[fury], spd = fs(VIENTO.spd);
    const fan = (b, t, shift) => {
      const a0 = aimOf(b, t) + shift, ox = b.x, oy = b.y, angs = [];
      for (let i = 0; i < n; i++) angs.push(a0 + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0));
      const lines = b.gusts || (b.gusts = []);
      for (const a of angs) lines.push({ x: ox, y: oy, ang: a, len: 260, t: 0, life: VIENTO.line });   // linha tracejada branca
      later(b, VIENTO.line, bb => {
        const list = bb.gustShots || (bb.gustShots = []);
        for (const a of angs) list.push({ p: suiShot(bb, ox, oy, a, spd, VIENTO.frac, { r: VIENTO.r, life: VIENTO.life, color: '#e6f6ff' }), t: 0 });
        bb.anim.play('Shoot');
        G.Audio.sfx('whoosh');
      });
    };
    if (short) { fan(e, tg, 0); return; }
    e.anim.play('Charge', { speed: 1.3 });
    lugHold(e, VIENTO.warn);
    const t0 = VIENTO.warn - VIENTO.line;
    later(e, t0, (b, t) => fan(b, t, 0));
    if (fury === 1) later(e, t0 + 0.7 / FU.speed, (b, t) => fan(b, t, spread / (n - 1) / 2));   // segundo leque, meio passo ao lado
    if (fury >= 2) later(e, t0 + 0.45 / FU.speed, (b, t) => fan(b, t, -spread * 0.4));         // leque cruzado
  }

  /** Um prisma: feixe do Suicune até o pilar; ao detonar, o gelo parte a luz em dois ramos (três na fase 3). */
  function suiPrism(e, pil, delay0, fury) {
    later(e, delay0, b => {
      const wind = fw(AURORA.warn);
      const ang = Math.atan2(pil.y - b.y, pil.x - b.x), d = Math.hypot(pil.x - b.x, pil.y - b.y);
      suiBeam(b.x, b.y, ang, Math.max(40, d - pil.r * 0.9), AURORA.w, wind, AURORA.pct, SUI_COL[1], 'solid', true);
      b.anim.play('Charge', { speed: 1.1 });
      G.Audio.sfx('shimmer');
      later(b, Math.max(0, wind - AURORA.blink), () => {                 // o pilar pisca e marca o chão
        G.AuroraLakeFX.pulse(pil.i, AURORA.blink + 0.1);
        ringNet(pil.x, pil.y + TS() * 0.6, TS() * 1.7, '#ffffff');
      });
      later(b, wind, () => {
        const bw = fw(AURORA.bwarn), sp = AURORA.branch[fury];
        const ox = pil.x + Math.cos(ang) * pil.r * 1.05, oy = pil.y + Math.sin(ang) * pil.r * 1.05;
        suiBeam(ox, oy, ang - sp, AURORA.blen, AURORA.w * 0.85, bw, AURORA.pct, SUI_COL[0], 'stripe');
        suiBeam(ox, oy, ang + sp, AURORA.blen, AURORA.w * 0.85, bw, AURORA.pct, SUI_COL[2], 'dot');
        if (fury >= 2) suiBeam(ox, oy, ang, AURORA.blen, AURORA.w * 0.7, bw, AURORA.pct, SUI_COL[1], 'solid');
        G.FX.burst(pil.x, pil.y - 30, '#e6f6ff', 10, 160);
        if (G.Audio.suicuneChime) G.Audio.suicuneChime(0.8);
      });
    });
  }
  /** Rayo Aurora prismático: mira o pilar mais perto de ti; atrás dele (visto do Suicune) é seguro. */
  function suiAurora(e, tg, short) {
    const fury = furyOf(e), ps = G.AuroraLakeFX.pillars();
    if (!ps.length) return;
    const near = ps.slice().sort((a, b) => G.U.dist2(a.x, a.y, tg.x, tg.y) - G.U.dist2(b.x, b.y, tg.x, tg.y));
    lugHold(e, 0.5);
    if (short || fury === 0) suiPrism(e, near[0], 0, fury);
    else if (fury === 1) { suiPrism(e, near[0], 0, 1); suiPrism(e, near[1], 0.8 / FU.speed, 1); }   // dois em sequência
    else { suiPrism(e, near[0], 0, 2); suiPrism(e, near[1], 0, 2); }                                // dois ao mesmo tempo
  }

  /** Oleada Gélida: anel de projéteis a partir do Suicune; os pilares cortam a onda e deixam sombra segura. */
  function suiOleada(e) {
    const fury = furyOf(e), spd = fs(OLEADA.spd), ox = e.x, oy = e.y;
    e.anim.play('Charge', { speed: 0.9 });
    lugHold(e, OLEADA.warn + 0.3);
    ringNet(ox, oy, 70, '#ffffff');                                       // o gelo do centro brilha
    const waves = e.waves || (e.waves = []);
    const a0 = Math.random() * 6.2832, gap = fury >= 2 ? Math.random() * 6.2832 : null;
    const mk = (k, delay) => waves.push({
      x: ox, y: oy, t: -delay, spd, r0: 26, life: OLEADA.reach / spd, n: OLEADA.n[fury], frac: OLEADA.frac, fired: false,
      a0: a0 + k * OLEADA.twist, gap: gap == null ? null : gap + k * 1.1, gapW: OLEADA.gap
    });
    mk(0, OLEADA.warn);
    if (fury >= 1) mk(1, OLEADA.warn + OLEADA.again / FU.speed);
  }

  /** Placas que racham e afundam: sempre fica um corredor de 3 tiles até o pilar ou a borda mais perto. */
  function suiPlates(e, tg, n, fury) {
    const all = G.AuroraLakeFX.plates(), ps = G.AuroraLakeFX.pillars();
    if (!all.length) return;
    const busy = new Set((e.holes || []).map(q => q.p));
    let S = null, sd = Infinity;
    for (const p of ps) { const d = G.U.dist(p.x, p.y, tg.x, tg.y); if (d < sd) { sd = d; S = { x: p.x, y: p.y }; } }
    const R = (ARENA_R - 2) * TS(), dc = G.U.dist(center.x, center.y, tg.x, tg.y);
    if (R - dc < sd) {
      const k = dc > 1 ? R / dc : 0;
      S = dc > 1 ? { x: center.x + (tg.x - center.x) * k, y: center.y + (tg.y - center.y) * k } : { x: center.x, y: center.y + R };
    }
    const lane = TS() * 1.5, steps = Math.max(1, Math.ceil(G.U.dist(tg.x, tg.y, S.x, S.y) / 16));
    const inLane = q => {
      for (let i = 0; i <= steps; i++) {
        const x = tg.x + (S.x - tg.x) * i / steps, y = tg.y + (S.y - tg.y) * i / steps;
        if (Math.abs(x - q.x) < q.h + lane && Math.abs(y - q.y) < q.h + lane) return true;
      }
      return false;
    };
    const own = all.find(q => Math.abs(tg.x - q.x) <= q.h && Math.abs(tg.y - q.y) <= q.h);
    const free = all.filter(q => q !== own && !busy.has(q) && !inLane(q))
      .sort((a, b) => G.U.dist2(a.x, a.y, tg.x, tg.y) - G.U.dist2(b.x, b.y, tg.x, tg.y));
    const pick = (own && !busy.has(own) ? [own] : []).concat(free.slice(0, n - (own ? 1 : 0)));
    pick.sort((a, b) => G.U.dist2(b.x, b.y, tg.x, tg.y) - G.U.dist2(a.x, a.y, tg.x, tg.y));   // as de baixo de ti afundam por último
    const warn = Math.max(0.8, fw(HIELO.warn)), holes = e.holes || (e.holes = []);
    pick.forEach((p, k) => holes.push({ id: suiId++, p, t: 0, sink: warn + k * HIELO.step, life: HIELO.hole[fury], hit: false }));
  }
  /** Hielo Fino: tira o chão. Apaga o rastro de neve; fase 3: segunda onda perto de onde foste parar. */
  function suiHielo(e, tg) {
    const fury = furyOf(e);
    e.snow = [];
    G.Spawner.say('El hielo se quiebra', 2, true);
    e.anim.play('Charge', { speed: 0.8 });
    lugHold(e, 0.6);
    ringNet(e.x, e.y, 80, '#e6f6ff');
    G.Audio.sfx('break');
    suiPlates(e, tg, HIELO.n[fury], fury);
    if (fury >= 2) later(e, HIELO.wave2, (b, t) => suiPlates(b, t, HIELO.n2, fury));
  }

  /** Purificación (Chama Abafada): círculos de água pura; dentro, tuas recargas correm à metade e o Suicune se cura. */
  function suiPurif(e, tg) {
    const r = sz(PURE.r * TS());
    G.Spawner.say('Voy a apagar tu llama', 2.4, true);
    if (G.Audio.suicunePurify) G.Audio.suicunePurify();
    e.anim.play('Charge', { speed: 0.8 });
    lugHold(e, 0.8);
    const grp = { left: e.maxHp * PURE.heal }, a0 = Math.random() * 6.2832;
    const pts = [{ x: tg.x + G.U.rand(-0.35, 0.35) * r, y: tg.y + G.U.rand(-0.3, 0.3) * r }];
    for (let i = 1; i < PURE.n; i++) {
      const a = a0 + i * 2.1, d = r * 2.3;
      pts.push({ x: tg.x + Math.cos(a) * d, y: tg.y + Math.sin(a) * d * 0.8 });
    }
    e.pure = pts.map(p => { const q = clampArena(p.x, p.y); return { id: suiId++, x: q.x, y: q.y, r, t: 0, warn: PURE.warn, life: PURE.life, grp }; });
    for (const c of e.pure) ringNet(c.x, c.y, r, '#ffffff');
  }

  const SUI_ATK = { viento: suiViento, aurora: suiAurora, oleada: suiOleada, hielo: suiHielo, purif: suiPurif };

  /** Tick (cada frame, solo anfitrión): nieve, placas, oleadas, círculos de Purificación y la recarga abafada. */
  function tickSuicuneEvt(e, dt) {
    const pl = G.Game.player, alive = pl && !pl.dead;
    const FXL = G.AuroraLakeFX, fury = furyOf(e);
    FXL.setFury(fury);
    if (e.gusts && e.gusts.length) {
      for (const g of e.gusts) g.t += dt;
      e.gusts = e.gusts.filter(g => g.t < g.life);
    }
    if (e.gustShots && e.gustShots.length) {                               // cada rajada solta neve a cada 0,25 s
      const all = G.Projectiles.all(), snow = e.snow || (e.snow = []);
      for (let i = e.gustShots.length - 1; i >= 0; i--) {
        const s = e.gustShots[i];
        s.t += dt;
        if (s.t < VIENTO.every) continue;
        s.t -= VIENTO.every;
        if (s.p.t >= s.p.life || !all.includes(s.p)) { e.gustShots.splice(i, 1); continue; }
        snow.push({ id: suiId++, x: s.p.x, y: s.p.y, r: sz(VIENTO.snowR[fury]), t: 0, life: VIENTO.snowLife[fury] });
      }
      if (snow.length > 90) snow.splice(0, snow.length - 90);
    }
    if (e.snow && e.snow.length) {
      for (let i = e.snow.length - 1; i >= 0; i--) {
        const s = e.snow[i];
        s.t += dt;
        if (s.t >= s.life) { e.snow.splice(i, 1); continue; }
        if (alive && ((pl.x - s.x) / s.r) ** 2 + ((pl.y - s.y) / (s.r * 0.72)) ** 2 < 1) pl.slowT = Math.max(pl.slowT || 0, 0.25);
      }
    }
    if (e.waves && e.waves.length) {
      for (let i = e.waves.length - 1; i >= 0; i--) {
        const w = e.waves[i];
        w.t += dt;
        if (!w.fired && w.t >= OLEADA.safe) {                             // inofensiva nos primeiros 0,25 s: só então nascem os projéteis
          w.fired = true;
          const R0 = w.r0 + w.spd * OLEADA.safe;
          for (let k = 0; k < w.n; k++) {
            const a = w.a0 + k * 6.2832 / w.n;
            if (w.gap != null && Math.abs(((a - w.gap + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI) < w.gapW) continue;
            suiShot(e, w.x + Math.cos(a) * R0, w.y + Math.sin(a) * R0, a, w.spd, w.frac, { r: OLEADA.r, life: (OLEADA.reach - R0) / w.spd, color: '#cfe1f7' });
          }
          e.anim.play('Attack', { speed: 1 });
          G.Audio.sfx('burst');
          G.Camera.kick(0.3);
        }
        if (w.t >= w.life) e.waves.splice(i, 1);
      }
    }
    if (e.holes && e.holes.length) {
      for (let i = e.holes.length - 1; i >= 0; i--) {
        const q = e.holes[i], p = q.p;
        q.t += dt;
        const on = alive && Math.abs(pl.x - p.x) <= p.h && Math.abs(pl.y - p.y) <= p.h;
        if (!q.hit && q.t >= q.sink) {
          q.hit = true;
          G.FX.burst(p.x, p.y, '#e6f6ff', 8, 140);
          G.Audio.sfx('break');
          if (on && !(G.Watch && G.Watch.viewing)) { pl.invuln = 0; pl.hurt(Math.max(1, pl.maxHp * pct(HIELO.pct)), SUI_TYPE); }
        }
        if (q.hit && on) pl.slowT = Math.max(pl.slowT || 0, 0.25);      // buraco de água gelada: só lentifica
        if (q.hit && q.t - q.sink >= q.life) e.holes.splice(i, 1);
      }
    }
    let inside = 0;
    if (e.pure && e.pure.length) {
      const ceil = healCeil(e);
      for (let i = e.pure.length - 1; i >= 0; i--) {
        const c = e.pure[i];
        c.t += dt;
        if (c.t >= c.warn + c.life) { e.pure.splice(i, 1); continue; }
        if (c.t < c.warn || !alive) continue;
        if (((pl.x - c.x) / c.r) ** 2 + ((pl.y - c.y) / (c.r * 0.75)) ** 2 >= 1) continue;
        inside++;
        if (!(e.barrierT > 0) && !e.dead && c.grp.left > 0 && e.hp < ceil) {
          const h = Math.min(e.maxHp * PURE.rate * dt, c.grp.left, ceil - e.hp);
          e.hp += h; c.grp.left -= h;
        }
      }
    }
    if (inside) e.dampT = PURE.residue;
    else if (e.dampT > 0) e.dampT -= dt;
    if (pl) pl.dampMul = e.dampT > 0 ? PURE.damp : 1;
  }

  /** Limpia el estado del kit (victoria o reinicio) y devuelve la recarga normal. */
  function suiClear(e) {
    if (e) { e.snow = e.holes = e.pure = e.waves = e.gusts = e.gustShots = null; e.dampT = 0; }
    if (G.Game && G.Game.player) G.Game.player.dampMul = 1;
  }

  function drawSuiField(ctx) {
    const b = boss;
    if (!b || b.dead || phase !== 'fight') return;
    G.AuroraLakeFX.drawField(ctx, { snow: b.snow, holes: b.holes, pure: b.pure, waves: b.waves, gusts: b.gusts, inPure: b.dampT > 0, pl: G.Game.player });
  }

  function startSuicuneEvt(e, tg, ph) {
    const fury = furyOf(e);
    const c = (e.sui && e.sui.ph === ph) ? e.sui : (e.sui = { ph, n: 0, since: 0, purAt: 0 });
    c.n++;
    const now = performance.now();
    let key;
    if (ph >= 3 && (c.n === 1 || (c.since >= PURE.every && now - c.purAt > PURE.minGap))) key = 'purif';
    else if (ph === 2 && c.n === 1) key = 'hielo';
    else key = bagPick(e, 'sui', SUI_ROT[fury], fury, c.n);
    if (key === 'hielo' && e.holes && e.holes.length) key = 'aurora';    // nunca dos Hielo Fino a la vez: el corredor seguro tiene que existir
    if (key === 'purif') { c.since = 0; c.purAt = now; } else c.since++;
    SUI_ATK[key](e, tg);
    if (fury >= 1 && !SUI_NOCOMBO.includes(key) && Math.random() < (fury >= 2 ? 0.7 : 0.35)) {
      const pick = (key === 'hielo' || Math.random() < 0.5) ? suiAurora : suiViento;   // hielo no se encadena con viento
      later(e, 0.9 / FU.speed, (b, t) => pick(b, t, true));
    }
    e.finaleCd = SUI_CD[fury] * D.cd / FU.speed;
  }

  /* ============ Kit de Delibird Gigamax (Run de Navidad; solo, sin coop) ============
   * Ficha aprobada: docs/ataques/ficha-delibird-gmax.md. Todo con fa/fw/fs y la tabla LUG_FURY; e.gates = 70/35.
   * Fase 1 (100–70 %): Delibird pequeño (escala 1) y rápido: presente, pico, canto, presente (orden fijo).
   * 70 %: se gigamaxiza en el mundo, sin pausa (~3,4 s con finaleLock): escala 1 → 3 y forma 'gmax' (sprites.js).
   * Fase 2 (70–35 %): Gigamax lento: bolsa presente/alud/aplaste; gigarregalo (G-Max) abre y vuelve cada ~5 golpes (mín. 18 s).
   * Fase 3 (35–0 %): + campanas (abre la fase); gigarregalo cada ~4 (mín. 15 s); Snorunt ayudantes (spawnClones).
   * Mientras e.gmax: protección de energía (DEL_RESIST). Las cajas de cura NO son pickups 'gift' (sin farm de Bastones).
   * Estado local en el jefe (sólo autoridad): e.gifts (cajas: bomba/cura/dorada), e.balls (bolas de nieve),
   * e.bells (campanas), e.giga (cuadrícula del G-Max), e.flakes (nieve pesada), e.lines (avisos de línea),
   * e.hop (salto del aplaste), e.xform (transformación). Dibujo provisional: drawDelField (gancho del agente visual dentro). */
  const DEL_TYPE = 'ice';
  const DEL_CD = [2.3, 2.1, 1.5];
  const DEL_ROT = [['presente', 'pico', 'canto', 'presente'], ['presente', 'alud', 'aplaste'], ['presente', 'alud', 'aplaste', 'campanas']];
  const DEL_NOCOMBO = ['gigarregalo', 'campanas', 'aplaste'];
  /** Protección de energía Dynamax (sólo con e.gmax). Delibird es Hielo/Volador: Roca ×4, Fuego/Eléctrico/Acero ×2.
   *  Con el factor: Roca ×4 → ×2; Fuego/Eléctrico/Acero ×2 → ×1,2. En la fase 1 (pequeño) vale la tabla normal. */
  const DEL_RESIST = { rock: 0.5, fire: 0.6, electric: 0.6, steel: 0.6 };
  const DEL = { hpMul: 1.1, hpFloorAt: 600, smallSpd: 1.15, gmaxSpd: [0.5, 0.6], gmaxMinSpd: 50, gmaxScale: 3, gmaxR: 46 };
  const DEL_XF = { dur: 3.4, swap: 2.2, grow: 0.6, roar: 2.8, lift: 20 };
  const PRESENTE = { n: [3, 5, 7], heal: [1, 2, 2], maxHeal: 2, fly: 0.8, fuse: 1.4, r: 1.8, pct: 0.14, cure: 0.06, life: 4 };
  const PICO = { w: 46, over: 120, warn: 0.8, rewarn: 0.5, dur: 0.35, pct: 0.16, lead: 0.4 };
  const CANTO = { n: 3, spread: 0.25, spd: 320, r: 7, frac: 0.08, line: 0.35, lead: 0.3, life: 2.2 };
  const ALUD = { n: [3, 3, 5], lane: 84, warn: 1.0, spd: 170, r0: 14, r1: 40, reach: 900, pct: 0.16, wave2: 1.2, back: 450 };
  const APLASTE = { up: 0.3, warn: 1.2, fall: 0.25, r: 3, pct: 0.20, lead: 0.5, lift: 700,
                    radii: [[150], [150], [150, 240]], gap: 0.3, zr: 24, ring: 0.14, base: 0.35, step: 0.4, twist: 70 * Math.PI / 180 };
  const CAMPANAS = { n: 3, dist: 5, warn: 1.0, every: 0.45, radii: [90, 170], gap: 0.25, zr: 20, pct: 0.15, base: 0.45, step: 0.4,
                     twist: 60 * Math.PI / 180, life: 6, block: 24 };
  const GIGA = { warn: 2.0, wave: 0.8, cell: 2, R: 9, gold: [3, 3, 2], goldMin: 3, goldMax: 5.5, pct: [0.18, 0.16, 0.18], cure: 0.10,
                 snow: [6, 6, 8], flakeEvery: 0.9, flakeR: 26, flakeWarn: 0.8, flakePct: 0.12, flakeMax: 2,
                 every: [5, 5, 4], minGap: [18, 18, 15], tree: 0.20 };
  const PD = dt => (G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt);

  /** Módulo visual de la arena (agente visual): G.XmasPlazaFX con el contrato de los *-fx.js. Sin él, arena e intro provisionales. */
  function delFx() {
    const F = G.XmasPlazaFX;
    return F && F.start && F.tick && F.camTarget && F.marks ? F : null;
  }
  function delMarks() { return delFx() ? delFx().marks(3.5) : T_DEFAULT; }

  /** spawnBoss: vida (×1,1 sobre el piso de 10:00), portones 70/35 y Delibird pequeño (escala 1, no la de bossScale). */
  function delSetup(e) {
    const floor = 35 * DEL.hpFloorAt * D.hp;                         // 21 000 en Normal aunque se pruebe con finaleAt corto
    const hp = Math.round(Math.max(bossHp(), floor) * DEL.hpMul) * (e.shiny ? 2 : 1);
    e.maxHp = e.hp = hp;
    e.gates = [0.70, 0.35];
    e.scale = 1;
    e.anim = new G.Sprites.Animator(225, 1, !!e.shiny, '');
    e.r = G.Sprites.bodyRadius(225, 1);
    e.bodyH = G.Sprites.bodyHeight(225, 1);
    e.gmax = false; e.gmaxForm = false;
    e.name = 'Delibird';
    e.gifts = []; e.balls = []; e.bells = []; e.lines = []; e.flakes = []; e.giga = null; e.hop = null; e.xform = null;
    if (e.shiny) G.Sprites.preload([225], 12000, true, null, 'gmax');
  }

  /** ¿La forma 'gmax' existe en sprites.js y su hoja ya cargó? Si no, se usa el 225 normal ampliado (fallback). */
  function delGmaxReady(shiny) {
    const probe = new G.Sprites.Animator(225, 1, false, 'gmax');
    if (probe.form !== 'gmax') return false;
    return G.Sprites.sheetOk(G.Sprites.sheet(225, 'Idle', !!shiny, 'gmax')) && G.Sprites.sheetOk(G.Sprites.sheet(225, 'Walk', !!shiny, 'gmax'));
  }
  /** Cambia el Animator a la forma Gigamax (o al fallback) con escala `sc`; devuelve la forma usada. */
  function delGmaxAnim(e, sc) {
    const dir = e.anim ? e.anim.dir : 0;
    const form = delGmaxReady(e.shiny) ? 'gmax' : '';
    e.anim = new G.Sprites.Animator(225, sc * G.Sprites.packDrawScale(225, form), !!e.shiny, form);
    e.anim.dir = dir;
    e.gmaxForm = e.anim.form === 'gmax';
    return e.anim.form;
  }
  function delGmaxBody(e) {
    const form = e.gmaxForm ? 'gmax' : '';
    e.scale = DEL.gmaxScale;
    e.r = Math.min(DEL.gmaxR, G.Sprites.bodyRadius(225, DEL.gmaxScale, form));
    e.bodyH = G.Sprites.bodyHeight(225, DEL.gmaxScale, form);
  }

  /** 70 %: empieza la gigamaxización (en el mundo, sin pausa). La sigue tickDelibird (DEL_XF). */
  function startGmax(e) {
    delClear(e, true);
    if (G.Hazards) G.Hazards.clear();
    e.q = []; e.dash = null; e.tp = null; e.finaleCast = null;
    e.finaleLock = DEL_XF.dur;
    e.xform = { t: 0, s0: (e.anim && e.anim.scale) || 1, swapped: false, roared: false, beat: 0 };
    if (e.anim) e.anim.play('Charge', { speed: 0.8 });
    G.Spawner.say('¡Delibird se está gigamaxizando!', 2.6, true);
    G.Audio.sfx('descend');
    if (delFx() && delFx().gmaxStart) delFx().gmaxStart(e);           // gancho visual: columna, nubes Dynamax, halo
    // Árbol completo ("Encender el árbol"): suelta un regalo dorado de cura (+20 %) al pie del árbol. No es pickup 'gift'.
    const st = G.XmasRun && G.XmasRun.state ? G.XmasRun.state() : null;
    if (st && st.treeDone) {
      const spot = (delFx() && delFx().treeBase) ? delFx().treeBase() : clampArena(center.x, center.y - TS() * 6.5);
      (e.gifts || (e.gifts = [])).push({ kind: 'gold', x: spot.x, y: spot.y, x0: spot.x, y0: spot.y - 260, t: 0, fly: 1.0,
        cure: GIGA.tree, life: 14, grp: { left: 1 }, tree: true });
    }
  }

  /** 1 regalo dorado (pickup 'gift', valor 1: Bastones + potenciador) a los pies del jefe en cada portón. */
  function delGateGift(e) {
    if (!G.Pickups || !G.Pickups.drop) return;
    G.Pickups.drop('gift', e.x + G.U.rand(-14, 14), e.y + 18, 1);
    G.FX.ring(e.x, e.y + 18, 6, 60, '#ffd23f', 0.5, 3);
  }

  function delShot(e, x, y, ang, spd, frac, o) {
    o = o || {};
    return G.Projectiles.spawn({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(e) * (frac + FU.plus * 0.5) * D.dmg),
      r: (o.r || 8) * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: o.life || 2.4,
      friendly: false, color: o.color || '#cfe9ff', mtype: DEL_TYPE, cat: 'special',
      vis: G.VFX.forType('ice'), owner: e, slowPl: o.slow || 0.6
    });
  }

  /** Presente: cajas en arco; 2/3 bomba (zona de 1,8 tiles tras la mecha), 1/3 cura (6 %, máx. 2 por uso) dentro del radio de una bomba. */
  function delPresente(e, tg, short) {
    const fury = furyOf(e), n = short ? 3 : PRESENTE.n[fury], nh = Math.min(short ? 1 : PRESENTE.heal[fury], n - 1), nb = n - nh;
    const fly = Math.max(0.6, PRESENTE.fly / Math.sqrt(FU.speed)), fuse = fw(PRESENTE.fuse), ts = TS();
    const c = lead(tg, fly), a0 = Math.random() * 6.2832, grp = { left: PRESENTE.maxHeal }, boom = { hit: false };
    const ox = e.x, oy = e.y - (e.bodyH || 30) * 0.6, list = e.gifts || (e.gifts = []), bombs = [];
    for (let k = 0; k < nb; k++) {
      const d = k === 0 ? G.U.rand(0, 0.4) * ts : G.U.rand(1.3, 2.5) * ts * (fury ? 1.15 : 1);
      const a = a0 + (nb > 1 ? k * 6.2832 / (nb - 1) : 0) + G.U.rand(-0.3, 0.3);
      const p = clampArena(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.85);
      bombs.push(p);
      list.push({ kind: 'bomb', x: p.x, y: p.y, x0: ox, y0: oy, t: -k * 0.06, fly, fuse, R: PRESENTE.r * ts, pct: PRESENTE.pct, boom });
    }
    for (let k = 0; k < nh; k++) {
      const b = bombs[(1 + k * 2) % nb], a = Math.random() * 6.2832, d = G.U.rand(0.8, 1.2) * ts;
      const p = clampArena(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.85);
      list.push({ kind: 'cure', x: p.x, y: p.y, x0: ox, y0: oy, t: -(nb + k) * 0.06, fly, cure: PRESENTE.cure, life: PRESENTE.life, grp });
    }
    e.anim.play('Shoot', { speed: 1.2 });
    if (!short) lugHold(e, 0.35);
    G.Audio.sfx('whoosh');
  }

  /** Una pierna del Pico Taladro: franja rayada hasta 120 px detrás de ti y Delibird la recorre de verdad (sin rastro). */
  function delPicoLeg(e, tg, wind, aimLead, then) {
    const p = aimLead ? lead(tg, PICO.lead) : tg;
    const ang = Math.atan2(p.y - e.y, p.x - e.x), len = G.U.dist(e.x, e.y, p.x, p.y) + PICO.over;
    lugBeam(e.x, e.y, ang, len, PICO.w, wind, PICO.pct, 'flying', '#ffffff');
    e.anim.dir = G.Sprites.dirFromAngle(ang);
    e.anim.play('Charge', { speed: 1.4 });
    holdCast(e, wind);
    later(e, wind, b => {
      b.dash = { x0: b.x, y0: b.y, ang, len: fa(len), t: 0, dur: PICO.dur, trail: 0, noTrail: true };
      b.anim.play('Attack', { speed: 1.8 });
      G.Audio.sfx('whoosh');
      if (then) later(b, PICO.dur + 0.02, then);
    });
  }
  /** Pico Taladro (fase 1): investida doble; la segunda se reapunta con lead(t, 0,4). */
  function delPico(e, tg) {
    delPicoLeg(e, tg, fw(PICO.warn), false, (b, t) => delPicoLeg(b, t, fw(PICO.rewarn), true, null));
    return PICO.warn + PICO.rewarn;
  }

  /** Canto Helado (fase 1): línea punteada de 0,35 s y abanico de 3 esquirlas rápidas. */
  function delCanto(e, tg) {
    const p = lead(tg, CANTO.lead), a0 = Math.atan2(p.y - e.y, p.x - e.x), ox = e.x, oy = e.y;
    const lines = e.lines || (e.lines = []);
    for (let i = 0; i < CANTO.n; i++) {
      const a = a0 + (i / (CANTO.n - 1) - 0.5) * CANTO.spread * 2;
      lines.push({ x: ox, y: oy, ang: a, len: 300, w: 4, t: 0, life: CANTO.line, pat: 'dot' });
    }
    e.anim.play('Charge', { speed: 1.6 });
    holdCast(e, CANTO.line + 0.1);
    later(e, CANTO.line, b => {
      for (let i = 0; i < CANTO.n; i++) {
        const a = a0 + (i / (CANTO.n - 1) - 0.5) * CANTO.spread * 2;
        delShot(b, ox, oy, a, fs(CANTO.spd), CANTO.frac, { r: CANTO.r, life: CANTO.life });
      }
      b.anim.play('Shoot', { speed: 1.4 });
      G.Audio.sfx('shimmer');
    });
  }

  /** Una oleada del Alud: carriles paralelos en la dirección `ang`, con un carril vacío al lado del tuyo. */
  function delAludWave(e, tg, ang, back) {
    const fury = furyOf(e), n = ALUD.n[fury], lane = fa(ALUD.lane), slots = n + 1;
    const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
    const me = 1 + Math.floor(Math.random() * (slots - 2));             // tu carril (nunca en el borde)
    const gap = me + (Math.random() < 0.5 ? -1 : 1);
    const ox = tg.x - dx * back, oy = tg.y - dy * back, wind = fw(ALUD.warn), lines = e.lines || (e.lines = []);
    for (let k = 0; k < slots; k++) {
      if (k === gap) continue;
      const off = (k - me) * lane, sx = ox + px * off, sy = oy + py * off;
      lines.push({ x: sx, y: sy, ang, len: ALUD.reach, w: fa(ALUD.r1) * 2, t: 0, life: wind, pat: 'dash' });
      later(e, wind, b => (b.balls || (b.balls = [])).push({ x0: sx, y0: sy, x: sx, y: sy, dx, dy, d: 0, spd: fs(ALUD.spd),
        r: fa(ALUD.r0), pct: pct(ALUD.pct + FU.plus), hit: false }));
    }
  }
  /** Alud de Nieve (Gigamax): bolas que ruedan y crecen por carriles; fase 3: segunda oleada girada 90°. */
  function delAlud(e, tg) {
    e.anim.play('Charge', { speed: 0.8 });
    lugHold(e, 0.6);
    G.Camera.kick(0.5);
    const ang = aimOf(e, tg), back = G.U.dist(e.x, e.y, tg.x, tg.y) + 40;
    delAludWave(e, tg, ang, back);
    if (furyOf(e) >= 2) {
      const side = Math.random() < 0.5 ? 1 : -1;
      later(e, ALUD.wave2 / FU.speed, (b, t) => delAludWave(b, t, ang + side * Math.PI / 2, ALUD.back));
    }
  }

  /** Caída Gigamax: salta fuera de la pantalla, sombra bajo donde vas a estar y cae con un anillo de nieve con hueco. */
  function delAplaste(e, tg) {
    const p0 = lead(tg, APLASTE.lead), p = clampArena(p0.x, p0.y), at = APLASTE.up + fw(APLASTE.warn);
    lugZone(p.x, p.y, APLASTE.r * TS(), at, APLASTE.pct, DEL_TYPE);
    e.hop = { t: 0, at, x: p.x, y: p.y, moved: false };
    e.anim.play('Charge', { speed: 1.2 });
    G.Audio.sfx('whoosh');
    G.FX.ring(e.x, e.y, 10, 90, '#ffffff', 0.4, 4);
    return at;
  }

  /** Campanas Heladas (fase 3): tres campanas caen en triángulo; cada una toca dos ondas con hueco giratorio, en secuencia. */
  function delCampanas(e, tg) {
    const a0 = Math.random() * 6.2832, wind = fw(CAMPANAS.warn), list = e.bells || (e.bells = []);
    for (let k = 0; k < CAMPANAS.n; k++) {
      const a = a0 + k * 6.2832 / CAMPANAS.n;
      const p = clampArena(tg.x + Math.cos(a) * CAMPANAS.dist * TS(), tg.y + Math.sin(a) * CAMPANAS.dist * TS() * 0.85);
      list.push({ x: p.x, y: p.y, t: 0, land: wind, ring: wind + k * CAMPANAS.every / FU.speed, rung: false, landed: false,
        life: wind + CAMPANAS.life, note: k });
    }
    e.anim.play('Shoot', { speed: 0.9 });
    lugHold(e, 0.6);
    G.Audio.sfx('toll');
    return wind + CAMPANAS.n * CAMPANAS.every;
  }

  /** Gigarregalo (G-Max): cuadrícula en ajedrez alrededor de ti; las casillas blancas y luego las negras reciben regalos.
   *  2–3 casillas doradas nunca: en ellas cae un regalo de cura (+10 %). Después, 6 s (8 s en fase 3) de nieve pesada. */
  function delGigarregalo(e, tg) {
    const fury = furyOf(e), ts = TS(), cell = GIGA.cell * ts, R = GIGA.R * ts, k = Math.ceil(R / cell);
    const Rmax = (ARENA_R - 1.5) * ts, cells = [];
    for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
      const x = tg.x + i * cell, y = tg.y + j * cell;
      if (Math.hypot(i * cell, j * cell) > R) continue;
      if (G.U.dist(x, y, center.x, center.y) > Rmax) continue;
      cells.push({ x, y, i, j, par: (i + j) & 1, gold: false });
    }
    // Casillas doradas: a ≥ 3 tiles de ti (hay que moverse) y separadas entre sí.
    const cand = shuffle(cells.filter(c => { const d = Math.hypot(c.i * cell, c.j * cell); return d >= GIGA.goldMin * ts && d <= GIGA.goldMax * ts; }));
    const gold = [];
    for (const c of cand) {
      if (gold.length >= GIGA.gold[fury]) break;
      if (gold.some(g => Math.abs(g.i - c.i) + Math.abs(g.j - c.j) < 3)) continue;
      c.gold = true; gold.push(c);
    }
    const t1 = fw(GIGA.warn), t2 = fw(GIGA.warn + GIGA.wave), t3 = fw(GIGA.warn + GIGA.wave * 2);
    const waves = [{ at: t1, par: 0, shift: 0 }, { at: t2, par: 1, shift: 0 }];
    if (fury >= 2) waves.push({ at: t3, par: 0, shift: ts });              // la tercera repite la primera desplazada 1 tile
    const end = waves[waves.length - 1].at;
    e.giga = { t: 0, cells, cell, waves, end, pct: pct(GIGA.pct[fury] + FU.plus), fury };
    const grp = { left: gold.length };
    for (const c of gold) {
      (e.gifts || (e.gifts = [])).push({ kind: 'gold', x: c.x, y: c.y, x0: c.x, y0: c.y - 320, t: 0, fly: t1, cure: GIGA.cure, life: end - t1 + 2.5, grp });
    }
    G.Spawner.say('¡GIGARREGALO!', 2, true);
    e.anim.play('Charge', { speed: 0.7 });
    lugHold(e, 0.6);
    G.Camera.kick(0.6);
    G.Audio.sfx('toll');
    if (delFx() && delFx().gmaxMove) delFx().gmaxMove(e, end);          // gancho visual: nubes Dynamax rojo vivo, velo
    return end + 0.4;
  }

  const DEL_ATK = { presente: delPresente, pico: delPico, canto: delCanto, alud: delAlud, aplaste: delAplaste, campanas: delCampanas, gigarregalo: delGigarregalo };

  function startDelibird(e, tg, ph) {
    const fury = furyOf(e);
    const c = (e.del && e.del.ph === ph) ? e.del : (e.del = { ph, n: 0, since: 0, gigaAt: -1e9 });
    c.n++;
    let key;
    if (ph === 2 && c.n === 1) key = 'gigarregalo';
    else if (ph >= 3 && c.n === 1) key = 'campanas';
    else if (ph >= 2 && c.since >= GIGA.every[fury] && arenaT - c.gigaAt >= GIGA.minGap[fury]) key = 'gigarregalo';
    else key = bagPick(e, 'del', DEL_ROT[fury], fury, c.n);
    if (key === 'gigarregalo') { c.since = 0; c.gigaAt = arenaT; } else c.since++;
    e.delLast = key;                                                    // (depuración / pruebas)
    const extra = DEL_ATK[key](e, tg) || 0;
    if (fury >= 1 && !DEL_NOCOMBO.includes(key) && Math.random() < (fury >= 2 ? 0.6 : 0.3)) {
      later(e, 0.9 / FU.speed, (b, t) => delPresente(b, t, true));
    }
    // Los golpes largos (G-Max, campanas, caída) suman su duración a la recarga: nunca se pisan con el siguiente.
    e.finaleCd = DEL_CD[fury] * D.cd / FU.speed + (key === 'gigarregalo' || key === 'campanas' || key === 'aplaste' ? extra : 0);
  }

  /** Tick (cada frame, sólo autoridad). Devuelve 'hop' (en el aire: ni toque ni movimiento), 'xform' (gigamaxizando) o ''. */
  function tickDelibird(e, dt, tg) {
    const pl = G.Game.player, alive = !!(pl && !pl.dead && !(G.Watch && G.Watch.viewing)), pd = PD(dt);
    if (e.lines && e.lines.length) {
      for (const l of e.lines) l.t += pd;
      e.lines = e.lines.filter(l => l.t < l.life);
    }
    if (e.gifts && e.gifts.length) {
      for (let i = e.gifts.length - 1; i >= 0; i--) {
        const g = e.gifts[i];
        g.t += pd;
        if (!g.landed && g.t >= g.fly) {
          g.landed = true;
          G.FX.burst(g.x, g.y - 4, g.kind === 'bomb' ? '#ffffff' : '#ffe9a0', 5, 70);
          if (g.kind === 'bomb') { g.Rf = fa(g.R); g.dmg = pct(g.pct + FU.plus); }   // radio y daño con la fúria del aterrizaje
        }
        if (!g.landed) continue;
        if (g.kind === 'bomb') {
          if (g.t >= g.fly + g.fuse) {
            // Explota: como mucho UNA bomba de cada Presente te da (las zonas se solapan; sin esto, quieto = 5–7 golpes).
            if (alive && !g.boom.hit && G.U.dist(pl.x, pl.y, g.x, g.y) < g.Rf + (pl.r || 12) * 0.6) {
              g.boom.hit = true;
              pl.hurt(Math.max(1, pl.maxHp * g.dmg), DEL_TYPE);
            }
            G.FX.ring(g.x, g.y, 6, g.Rf, '#ff6a7a', 0.35, 4);
            G.FX.burst(g.x, g.y - 6, '#e5343c', 8, 180);
            G.FX.burst(g.x, g.y - 6, '#2fb86a', 6, 150);
            G.FX.burst(g.x, g.y - 6, '#ffd23f', 6, 160);
            G.Audio.sfx('burst');
            e.gifts.splice(i, 1);
          }
          continue;
        }
        if (alive && g.grp.left > 0 && G.U.dist(pl.x, pl.y, g.x, g.y) < (pl.r || 12) + 16) {
          g.grp.left--;
          const amt = pl.maxHp * g.cure;
          pl.heal(amt);
          G.FX.dmgText(pl.x, pl.y - (pl.bodyH || 16) - 6, '+' + Math.round(amt), '#7dffa8', true);
          G.FX.ring(g.x, g.y, 6, 50, g.kind === 'gold' ? '#ffd23f' : '#7dffa8', 0.4, 3);
          G.Audio.sfx('present');
          e.gifts.splice(i, 1);
          continue;
        }
        if (g.t >= g.fly + g.life || g.grp.left <= 0) e.gifts.splice(i, 1);
      }
    }
    if (e.balls && e.balls.length) {
      const blk = (delFx() && delFx().blockers) ? delFx().blockers() : [];
      const edge = ARENA_R * TS() - 20;
      for (let i = e.balls.length - 1; i >= 0; i--) {
        const b = e.balls[i];
        b.d += b.spd * dt;
        b.x = b.x0 + b.dx * b.d; b.y = b.y0 + b.dy * b.d;
        b.r = fa(ALUD.r0 + (ALUD.r1 - ALUD.r0) * Math.min(1, b.d / ALUD.reach));
        if (!b.hit && alive && G.U.dist(pl.x, pl.y, b.x, b.y) < b.r + (pl.r || 12)) {
          b.hit = true;
          pl.hurt(Math.max(1, pl.maxHp * b.pct), DEL_TYPE);
        }
        let broke = b.d >= ALUD.reach;
        if (!broke && b.d > 60 && G.U.dist(b.x, b.y, center.x, center.y) > edge - b.r * 0.5) broke = true;
        if (!broke && b.d > 60 && G.World.isFree && !G.World.isFree(b.x, b.y, 6, true)) broke = true;
        if (!broke) for (const o of blk) if (G.U.dist(b.x, b.y, o.x, o.y) < b.r + o.r) { broke = true; break; }
        if (!broke && e.bells) for (const o of e.bells) if (o.landed && G.U.dist(b.x, b.y, o.x, o.y) < b.r + CAMPANAS.block) { broke = true; break; }
        if (broke) {
          G.FX.burst(b.x, b.y - b.r * 0.5, '#eaf2ff', 10, 160);
          G.Audio.sfx('break');
          e.balls.splice(i, 1);
        }
      }
    }
    if (e.bells && e.bells.length) {
      for (let i = e.bells.length - 1; i >= 0; i--) {
        const b = e.bells[i];
        b.t += pd;
        if (!b.landed && b.t >= b.land) {
          b.landed = true;
          G.FX.ring(b.x, b.y, 8, 70, '#ffd23f', 0.4, 4);
          G.FX.burst(b.x, b.y - 10, '#eaf2ff', 8, 140);
          G.Camera.kick(0.35);
        }
        if (!b.rung && b.t >= b.ring) {
          b.rung = true; b.glow = 0.6;
          ringWavesAt(b.x, b.y, { type: DEL_TYPE, radii: CAMPANAS.radii, gap: CAMPANAS.gap, r: CAMPANAS.zr, pctN: CAMPANAS.pct,
            base: CAMPANAS.base, step: CAMPANAS.step, twist: CAMPANAS.twist });
          G.Audio.sfx('toll');
        }
        if (b.glow > 0) b.glow -= dt;
        if (b.t >= b.life) e.bells.splice(i, 1);
      }
    }
    if (e.giga) {
      const g = e.giga;
      g.t += pd;
      for (const w of g.waves) {
        if (w.done || g.t < w.at) continue;
        w.done = true;
        const half = g.cell / 2;
        let hit = false;
        for (const c of g.cells) {
          if (c.gold || c.par !== w.par) continue;
          const x = c.x + w.shift, y = c.y + w.shift;
          if (w.shift && g.cells.some(o => o.gold && Math.abs(o.x - x) < g.cell && Math.abs(o.y - y) < g.cell)) continue;   // nunca encima de una dorada
          if (fxLv() >= 1 || (c.i + c.j) % 4 === 0) G.FX.burst(x, y - 6, (c.i & 1) ? '#e5343c' : '#2fb86a', 3, 110);
          if (!hit && alive && Math.abs(pl.x - x) <= half && Math.abs(pl.y - y) <= half) hit = true;
        }
        if (hit) pl.hurt(Math.max(1, pl.maxHp * g.pct), DEL_TYPE);
        G.Camera.kick(0.45);
        G.Audio.sfx('burst');
      }
      if (g.t >= g.end + 0.3) {
        e.giga = null;
        e.snowT = GIGA.snow[furyOf(e)]; e.flakeT = 0.3;                  // efecto secundario G-Max: nieve pesada
      }
    }
    if (e.snowT > 0) {
      e.snowT -= dt; e.flakeT -= dt;
      const now = arenaT;
      e.flakes = (e.flakes || []).filter(f => f > now);
      if (e.flakeT <= 0 && e.flakes.length < GIGA.flakeMax && alive) {
        e.flakeT = GIGA.flakeEvery;
        const p = lead(pl, 0.6), wind = fw(GIGA.flakeWarn);
        lugZone(p.x + G.U.rand(-50, 50), p.y + G.U.rand(-40, 40), GIGA.flakeR, wind, GIGA.flakePct, DEL_TYPE);
        e.flakes.push(now + wind);
      }
    }
    if (e.gmax && !e.gmaxForm && !e.xform) {                            // la hoja 'gmax' llegó tarde: cambia en cuanto esté
      e.formT = (e.formT || 0) - dt;
      if (e.formT <= 0) { e.formT = 0.5; if (delGmaxReady(e.shiny)) { delGmaxAnim(e, DEL.gmaxScale); delGmaxBody(e); } }
    }
    if (delFx() && delFx().setFury) delFx().setFury(furyOf(e), !!e.gmax);
    if (e.xform) return tickGmax(e, dt) ? 'xform' : '';
    if (e.hop) {
      const h = e.hop;
      h.t += pd;
      const fallAt = h.at - APLASTE.fall;
      if (h.t < APLASTE.up) e.jumpLift = APLASTE.lift * smooth(h.t / APLASTE.up);
      else if (h.t < fallAt) e.jumpLift = APLASTE.lift;
      else {
        if (!h.moved) { h.moved = true; e.x = h.x; e.y = h.y; }
        e.jumpLift = APLASTE.lift * (1 - smooth((h.t - fallAt) / APLASTE.fall));
      }
      if (h.t >= h.at) {
        e.hop = null; e.jumpLift = 0;
        e.x = h.x; e.y = h.y;
        G.Camera.kick(0.8);
        G.Audio.sfx('quake');
        G.FX.burst(e.x, e.y - 10, '#eaf2ff', 18, 240);
        e.anim.play('Attack', { speed: 1.2 });
        const fury = furyOf(e);
        ringWavesAt(e.x, e.y, { type: DEL_TYPE, radii: APLASTE.radii[fury], gap: APLASTE.gap, r: APLASTE.zr, pctN: APLASTE.ring,
          base: APLASTE.base, step: APLASTE.step, twist: APLASTE.twist });
        return '';
      }
      return 'hop';
    }
    return '';
  }

  /** Gigamaxización (DEL_XF): energía, el saco se hincha, estallido + cambio de forma y escala 1 → 3, rugido. */
  function tickGmax(e, dt) {
    const x = e.xform, sp = spec();
    x.t += dt;
    const t = x.t;
    e.jumpLift = t < DEL_XF.swap ? Math.min(DEL_XF.lift, t * 40) : DEL_XF.lift * Math.max(0, 1 - (t - DEL_XF.swap) / DEL_XF.grow);
    if (!x.swapped) {
      e.anim.loop('Charge');
      x.beat -= dt;
      if (x.beat <= 0) {                                                // provisional: anillos que convergen sobre el saco
        x.beat = t < 1 ? 0.3 : 0.18;
        G.FX.ring(e.x, e.y - 12, 120, 10, sp.main, 0.35, 3);
        if (t > 1) G.Camera.kick(0.1 + (t - 1) * 0.15);
      }
      if (t >= DEL_XF.swap) {
        x.swapped = true;
        e.gmax = true;
        e.name = 'Delibird Gigamax';
        delGmaxAnim(e, x.s0);
        G.Game.flash(sp.flash, 0.8);
        G.Camera.kick(1.0);
        for (let i = 0; i < 3; i++) G.FX.ring(e.x, e.y, 12 + i * 20, 240 + i * 120, i % 2 ? '#ffffff' : sp.main, 0.5 + i * 0.2, 7 - i);
        G.FX.burst(e.x, e.y - 30, '#ffffff', 40, 320);
        G.Audio.sfx('land');
      }
    } else if (t < DEL_XF.swap + DEL_XF.grow) {
      const u = smooth((t - DEL_XF.swap) / DEL_XF.grow), vs = G.Sprites.packDrawScale(225, e.gmaxForm ? 'gmax' : '');
      e.anim.scale = (x.s0 + (DEL.gmaxScale - x.s0) * u) * vs;
    } else if (e.scale !== DEL.gmaxScale) {
      e.anim.scale = DEL.gmaxScale * G.Sprites.packDrawScale(225, e.gmaxForm ? 'gmax' : '');
      delGmaxBody(e);
    }
    if (!x.roared && t >= DEL_XF.roar) {
      x.roared = true;
      e.anim.play('Shoot', { speed: 0.8 });
      musicName = 'natal-jefe-gmax';
      G.Spawner.say('¡DELIBIRD GIGAMAX!', 1.6, true);
      G.Audio.sfx('roar');
    }
    if (t >= DEL_XF.dur) {
      e.xform = null; e.jumpLift = 0;
      if (e.scale !== DEL.gmaxScale) { e.anim.scale = DEL.gmaxScale * G.Sprites.packDrawScale(225, e.gmaxForm ? 'gmax' : ''); delGmaxBody(e); }
      e.finaleCd = 0.2;                                                // el Gigarregalo abre la fase 2
      return false;
    }
    return true;
  }

  /** Limpia el estado del kit. `soft`: cambio de fase (deja la forma y la transformación en curso). */
  function delClear(e, soft) {
    if (!e) return;
    e.gifts = []; e.balls = []; e.bells = []; e.lines = []; e.flakes = []; e.giga = null; e.snowT = 0;
    if (e.hop) { e.x = e.hop.x; e.y = e.hop.y; }
    e.hop = null; e.jumpLift = 0;
    if (!soft) e.xform = null;
  }

  const fxLv = () => (G.Settings && G.Settings.fx != null ? G.Settings.fx : 2);

  /** Dibujo PROVISIONAL del campo (mundo). El agente visual lo sustituye con G.XmasPlazaFX.drawField(ctx, estado). */
  function drawDelField(ctx) {
    const b = boss;
    if (!b || b.dead || phase !== 'fight') return;
    const st = { gifts: b.gifts, balls: b.balls, bells: b.bells, lines: b.lines, giga: b.giga, gmax: !!b.gmax, xform: b.xform, hop: b.hop, boss: b, pl: G.Game.player };
    if (delFx() && delFx().drawField) { delFx().drawField(ctx, st); return; }
    const now = performance.now() / 1000;
    ctx.save();
    if (b.lines) for (const l of b.lines) {
      const k = 1 - l.t / l.life;
      ctx.save();
      ctx.translate(l.x, l.y); ctx.rotate(l.ang);
      ctx.globalAlpha = 0.35 + 0.4 * k;
      if (l.pat === 'dash') {
        ctx.fillStyle = 'rgba(234,242,255,0.18)';
        ctx.fillRect(0, -l.w / 2, l.len, l.w);
        ctx.fillStyle = '#ffffff';
        for (let s = 0; s < l.len; s += 36) { ctx.fillRect(s, -l.w / 2, 20, 3); ctx.fillRect(s, l.w / 2 - 3, 20, 3); }
      } else {
        ctx.fillStyle = '#ffffff';
        for (let s = 10; s < l.len; s += 14) ctx.fillRect(s, -2, 4, 4);
      }
      ctx.restore();
    }
    if (b.giga) {
      const g = b.giga, half = g.cell / 2, next = g.waves.find(w => !w.done);
      for (const c of g.cells) {
        const due = next && !c.gold && c.par === next.par;
        ctx.globalAlpha = c.gold ? 0.55 : due ? 0.32 + 0.18 * Math.sin(now * 12) : 0.14;
        ctx.fillStyle = c.gold ? '#ffd23f' : c.par ? '#2a1020' : '#ffffff';
        ctx.fillRect(c.x - half + 2, c.y - half + 2, g.cell - 4, g.cell - 4);
        ctx.globalAlpha = c.gold ? 1 : 0.5;
        ctx.strokeStyle = c.gold ? '#ffd23f' : '#ffffff';
        ctx.lineWidth = c.gold ? 3 : 1.5;
        ctx.strokeRect(c.x - half + 2, c.y - half + 2, g.cell - 4, g.cell - 4);
        if (c.gold) {                                                      // patrón de estrellas
          ctx.fillStyle = '#fff6d2';
          for (let s = 0; s < 4; s++) {
            const sx = c.x - half / 2 + (s & 1) * half, sy = c.y - half / 2 + (s >> 1) * half;
            ctx.fillRect(sx - 1, sy - 4, 2, 8); ctx.fillRect(sx - 4, sy - 1, 8, 2);
          }
        } else if (due) {                                                  // sombra del regalo que cae
          const k = G.U.clamp(1 - (next.at - g.t) / 0.8, 0, 1);
          ctx.globalAlpha = 0.25 + 0.35 * k;
          ctx.fillStyle = '#000000';
          ctx.beginPath(); ctx.ellipse(c.x, c.y, 6 + 12 * k, (6 + 12 * k) * 0.5, 0, 0, 6.2832); ctx.fill();
        }
      }
    }
    if (b.bells) for (const o of b.bells) {
      if (!o.landed) {
        const k = G.U.clamp(o.t / o.land, 0, 1), r = 30;
        ctx.globalAlpha = 0.5;
        for (let s = 0; s < 4; s++) {                                       // sombra en ajedrez
          ctx.fillStyle = (s === 0 || s === 3) ? '#000000' : '#ffffff';
          ctx.fillRect(o.x - r + (s & 1) * r, o.y - r * 0.5 + (s >> 1) * r * 0.5, r, r * 0.5);
        }
        ctx.globalAlpha = 1;
        drawBell(ctx, o.x, o.y - (1 - k) * 320, 0);
      } else drawBell(ctx, o.x, o.y, o.glow > 0 ? o.glow : 0);
    }
    if (b.gifts) for (const g of b.gifts) {                              // área de la bomba: relleno que crece + borde rayado blanco/rojo
      if (g.kind !== 'bomb' || !g.landed || !g.Rf) continue;
      const k = G.U.clamp((g.t - g.fly) / g.fuse, 0, 1);
      ctx.globalAlpha = 0.14 + 0.22 * k;
      ctx.fillStyle = '#e5343c';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf, 0, 6.2832); ctx.stroke();
      ctx.lineDashOffset = 8;
      ctx.strokeStyle = '#c22a34';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf, 0, 6.2832); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      ctx.globalAlpha = 0.5 + 0.5 * k;                                   // anillo interior que se cierra = la mecha
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf * (1 - k), 0, 6.2832); ctx.stroke();
    }
    if (b.gifts) for (const g of b.gifts) {
      const u = G.U.clamp(g.t / g.fly, 0, 1);
      if (!g.landed) {
        ctx.globalAlpha = 0.25 + 0.35 * u;                                // sombra de aterrizaje
        ctx.fillStyle = g.kind === 'bomb' ? '#5a0a14' : '#0a3a1c';
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 6 + 6 * u, 3 + 3 * u, 0, 0, 6.2832); ctx.fill();
        if (g.t < 0) continue;
        const x = g.x0 + (g.x - g.x0) * u, y = g.y0 + (g.y - g.y0) * u - Math.sin(u * Math.PI) * 90;
        ctx.globalAlpha = 1;
        drawGiftBox(ctx, x, y, g.kind, now, 0);
        continue;
      }
      ctx.globalAlpha = 1;
      drawGiftBox(ctx, g.x, g.y, g.kind, now, g.kind === 'bomb' ? (g.t - g.fly) / g.fuse : 0);
    }
    if (b.balls) for (const o of b.balls) {
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#000000';
      ctx.beginPath(); ctx.ellipse(o.x, o.y + o.r * 0.6, o.r, o.r * 0.35, 0, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#eaf2ff';
      ctx.beginPath(); ctx.arc(o.x, o.y - o.r * 0.4, o.r, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#b9cbe6';
      ctx.beginPath(); ctx.arc(o.x + o.r * 0.25, o.y - o.r * 0.2, o.r * 0.7, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y - o.r * 0.4, o.r, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  }
  /** Caja provisional 14×14: bomba (cinta roja, borde rayado, mecha que parpadea) · cura (cinta verde + lazo dorado) · dorada. */
  function drawGiftBox(ctx, x, y, kind, now, fuse) {
    const s = 14, x0 = Math.round(x - s / 2), y0 = Math.round(y - s);
    const body = kind === 'bomb' ? '#c22a34' : kind === 'gold' ? '#ffd23f' : '#2fb86a';
    const rib = kind === 'bomb' ? '#ffffff' : kind === 'gold' ? '#e5343c' : '#ffd23f';
    if (kind !== 'bomb') {
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(now * 6);
      ctx.fillStyle = kind === 'gold' ? '#fff3b0' : '#c8ffd8';
      ctx.beginPath(); ctx.arc(x, y - s / 2, 14, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#1a0a14'; ctx.fillRect(x0 - 1, y0 - 1, s + 2, s + 2);
    ctx.fillStyle = body; ctx.fillRect(x0, y0, s, s);
    ctx.fillStyle = rib; ctx.fillRect(x0 + 6, y0, 2, s); ctx.fillRect(x0, y0 + 6, s, 2);
    ctx.fillRect(x0 + 3, y0 - 3, 3, 3); ctx.fillRect(x0 + 8, y0 - 3, 3, 3);
    if (kind === 'bomb') {
      const blink = Math.sin(now * (10 + 30 * Math.max(0, fuse))) > 0;
      ctx.fillStyle = blink ? '#ffd23f' : '#ff6a3c';
      ctx.fillRect(x0 + 6, y0 - 7, 2, 4);
      if (blink) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x0 + 5, y0 - 9, 4, 2); }
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < s; i += 4) { ctx.fillRect(x0 + i, y0 + s, 2, 1); ctx.fillRect(x0 + i + 2, y0 - 1, 2, 1); }
    }
  }
  function drawBell(ctx, x, y, glow) {
    if (glow > 0) {
      ctx.globalAlpha = Math.min(0.6, glow);
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(x, y - 18, 34, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#7a4a06';
    ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.quadraticCurveTo(x - 16, y - 36, x, y - 38); ctx.quadraticCurveTo(x + 16, y - 36, x + 20, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(x - 17, y - 2); ctx.quadraticCurveTo(x - 13, y - 33, x, y - 35); ctx.quadraticCurveTo(x + 13, y - 33, x + 17, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9800f'; ctx.fillRect(x - 20, y - 4, 40, 4);
    ctx.fillStyle = '#7a4a06'; ctx.fillRect(x - 3, y, 6, 4);
  }

  /* ============ Kit de Mewtwo ============
   * Rotación por fúria (fase 1/2/3). Todo se crea con fa/fw/fs, así cada fúria
   * agranda, acelera y endurece los ataques sin tocar Hazards ni la red. */
  const MEW_ROT = [
    ['fan', 'aura', 'future', 'sweep'],
    ['spiral', 'grid', 'star', 'future', 'shadowRing', 'aura'],
    ['chain', 'gravity', 'grid', 'spiral', 'star', 'future']
  ];
  const MEW_CD = [2.6, 2.3, 2.0];

  /** Posiciones recientes del objetivo (cada 0,1 s, ~1,6 s) para Visión del Futuro y la puntería. */
  function trackPath(e, tg, dt) {
    e.histT = (e.histT || 0) - dt;
    if (e.histT > 0) return;
    e.histT = 0.1;
    const h = e.hist || (e.hist = []);
    h.push({ x: tg.x, y: tg.y });
    if (h.length > 16) h.shift();
  }

  /** Cola de acciones con retardo (espirales, saltos): f(e, tg). Solo el anfitrión. */
  function later(e, t, f) { (e.q || (e.q = [])).push({ t, f }); }
  function tickQueue(e, dt, tg) {
    if (!e.q || !e.q.length) return;
    const pd = G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
    for (let i = e.q.length - 1; i >= 0; i--) {
      const a = e.q[i];
      a.t -= pd;
      if (a.t <= 0) { e.q.splice(i, 1); a.f(e, targetOf(e) || tg); }
    }
  }

  function mewShot(e, ang, spd, frac, slow) {
    spd = fs(spd);
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(e) * frac * D.dmg), r: 8 * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: 2.8,
      friendly: false, color: spec().main, mtype: 'psychic', cat: 'special',
      vis: G.VFX.forType('psychic'), owner: e, slowPl: slow || 1.2
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, 'psychic');
  }

  function mewBeam(e, ang, len, w, delay, pctN, col) {
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: fa(len), w: fa(w),
      delay, type: 'psychic', color: col || spec().flash, pct: pct(pctN), dmg: 1, boss: true
    });
  }

  function mewZone(x, y, r, delay, pctN, vis) {
    G.Hazards.add({
      kind: 'zone', x, y, r: fa(r), delay, type: 'psychic', color: spec().main,
      pct: pct(pctN), dmg: 1, vis, boss: true
    });
  }

  function holdCast(e, secs) { e.finaleCast = { t: 0, wind: secs }; }
  const aimOf = (e, tg) => Math.atan2(tg.y - e.y, tg.x - e.x);

  /** Psicocorte en abanico: 3 / 5 / 7 rayos finos; los de los lados tardan más. */
  function mewFan(e, tg) {
    const fury = furyOf(e), n = 3 + fury * 2, step = 0.43 - fury * 0.06;
    const a0 = aimOf(e, tg);
    for (let k = -(n >> 1); k <= (n >> 1); k++) {
      mewBeam(e, a0 + k * step, 320, 46, fw(0.85) + Math.abs(k) * 0.12 / FU.speed, 0.15, spec().main);
    }
    e.anim.play('Attack');
  }

  /** Barrido: rayos consecutivos, cada uno ~20° más allá del anterior (un reloj que gira). */
  function mewSweep(e, tg) {
    const fury = furyOf(e), n = 6 + fury, step = 0.36, dir = Math.random() < 0.5 ? 1 : -1;
    const a0 = aimOf(e, tg) - dir * step * 2;
    for (let i = 0; i < n; i++) {
      mewBeam(e, a0 + dir * step * i, 400, 44, fw(0.8) + i * 0.2 / FU.speed, 0.17, spec().flash);
    }
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, 0.5);
  }

  /** Visión del Futuro: cae donde estuviste, en orden. Correr en línea recta no sirve. */
  function mewFuture(e, tg) {
    const h = e.hist || [];
    const pts = [];
    for (let i = h.length - 1; i >= 0 && pts.length < 5; i -= 3) pts.push(h[i]);
    if (!pts.length) pts.push({ x: tg.x, y: tg.y });
    pts.reverse();
    pts.forEach((p, i) => mewZone(p.x, p.y, 62, fw(1.3) + i * 0.2 / FU.speed, 0.17, 'psy-pillar'));
    mewZone(tg.x, tg.y, 62, fw(1.3) + pts.length * 0.2 / FU.speed, 0.17, 'psy-pillar');
    e.anim.play('Shoot', { speed: 0.9 });
  }

  /** Aura Esférica: 3 disparos seguidos con predicción de la velocidad del jugador. */
  function mewAura(e, tg) {
    const spd = fs(230);
    for (let i = 0; i < 3; i++) {
      later(e, i * 0.18 / FU.speed, (b, t) => {
        const d = G.U.dist(b.x, b.y, t.x, t.y);
        const tl = G.U.clamp(d / spd, 0, 0.9);
        const px = t.x + (t.svx || 0) * tl, py = t.y + (t.svy || 0) * tl;
        mewShot(b, Math.atan2(py - b.y, px - b.x), 230, 0.13, 1.2);
        b.anim.play('Shoot');
      });
    }
    holdCast(e, 0.5);
  }

  /** Espiral: el jefe se queda quieto y suelta dos brazos de esferas lentas. */
  function mewSpiral(e, tg) {
    const fury = furyOf(e), ticks = 12 + fury * 2, dur = 1.7 / FU.speed;
    const dir = Math.random() < 0.5 ? 1 : -1, a0 = Math.random() * 6.28;
    for (let i = 0; i < ticks; i++) {
      later(e, i * dur / ticks, b => {
        const a = a0 + dir * i * 0.5;
        mewShot(b, a, 125, 0.11, 0.9);
        mewShot(b, a + Math.PI, 125, 0.11, 0.9);
        if (i % 3 === 0) { G.FX.ring(b.x, b.y, 6, 34, spec().main, 0.25, 3); b.anim.play('Charge', { speed: 1.4 }); }
      });
    }
    holdCast(e, dur + 0.2);
  }

  /** Campo Psíquico: tablero de zonas alternas; la segunda ola invierte las casillas seguras. */
  function mewGrid(e, tg) {
    const S = sz(120), half = 2;
    const c0x = Math.round(tg.x / S) * S, c0y = Math.round(tg.y / S) * S;
    const gap = 0.85 / FU.speed;
    for (let j = -half; j <= half; j++) {
      for (let i = -half; i <= half; i++) {
        const wave2 = ((i + j) & 1) !== 0;
        mewZone(c0x + i * S, c0y + j * S, 70, fw(1.15) + (wave2 ? gap : 0), 0.19);
      }
    }
    e.anim.play('Charge', { speed: 1.0 });
  }

  /** Estrella: cruz de 4 rayos y, poco después, otra girada 45° (8 puntas); en fúria II, una tercera. */
  function mewStar(e, tg) {
    const a0 = aimOf(e, tg), fury = furyOf(e);
    const rounds = fury >= 2 ? 3 : 2;
    for (let r = 0; r < rounds; r++) {
      const off = r === 2 ? Math.PI / 8 : r * Math.PI / 4;
      for (let i = 0; i < 4; i++) {
        mewBeam(e, a0 + off + i * Math.PI / 2, 430, 34, fw(0.8) + r * 0.5 / FU.speed, 0.22);
      }
    }
    e.anim.play('Charge', { speed: 0.9 });
  }

  /** Anillo de Bolas Sombrías: salen en círculo y cada una estalla en una zona. */
  function mewShadowRing(e) {
    const n = 8 + furyOf(e) * 2, a0 = Math.random() * 6.28;
    for (let i = 0; i < n; i++) shadowAt(e, a0 + i * 6.2832 / n, 150, 0.12);
    G.FX.ring(e.x, e.y, 10, 90, spec().shadow, 0.4, 4);
  }

  /** Salto en Cadena: 3 teletransportes, dejando una explosión en cada origen; el último corta por detrás. */
  function mewChain(e, tg) {
    const gap = 0.55 / FU.speed;
    holdCast(e, gap * 3 + 0.3);
    for (let k = 0; k < 3; k++) {
      later(e, k * gap, (b, t) => {
        mewZone(b.x, b.y, 90, fw(0.7), 0.18);
        ringNet(b.x, b.y, 44, spec().main);
        const last = k === 2;
        const a = last ? Math.atan2(b.y - t.y, b.x - t.x) : Math.random() * 6.28;
        const d = last ? 90 : 170;
        b.x = t.x + Math.cos(a) * d;
        b.y = t.y + Math.sin(a) * d;
        ringNet(b.x, b.y, 42, spec().flash);
        if (last) { psychoCut(b, t); mewBeam(b, aimOf(b, t) + Math.PI / 2, 300, 36, fw(0.8), 0.18); }
        else b.anim.play('Charge', { speed: 1.4 });
      });
    }
  }

  /** Gravedad: dos ondas seguidas desde el jefe, la segunda más grande. */
  function mewGravity(e) {
    mewZone(e.x, e.y, 150, fw(0.8), 0.2);
    mewZone(e.x, e.y, 235, fw(0.8) + 0.6 / FU.speed, 0.22);
    e.anim.play('Attack', { speed: 1.1 });
  }

  const MEW_ATK = {
    fan: mewFan, sweep: mewSweep, future: mewFuture, aura: mewAura, spiral: mewSpiral,
    grid: mewGrid, star: mewStar, shadowRing: mewShadowRing, chain: mewChain, gravity: mewGravity
  };

  function startMewtwo(e, tg, ph, n) {
    const fury = G.U.clamp(ph - 1, 0, 2);
    const rot = MEW_ROT[fury];
    MEW_ATK[rot[(n - 1) % rot.length]](e, tg);
    e.finaleCd = MEW_CD[fury] * D.cd / FU.speed;
  }

  /* ============ Kit de Lugia ============
   * Rotación por fúria (barajada desde la fúria I) y todo se crea con fa/fw/fs, así cada fúria
   * agranda, acelera y endurece los ataques (tabla LUG_FURY). El jefe NO se queda quieto
   * durante todo el aviso: los ataques se solapan y cada uno obliga a moverse distinto. */
  const LUG_ROT = [
    ['aero', 'tijera', 'hidro', 'chubasco', 'rafaga', 'poder'],
    ['remolino', 'marea', 'giro', 'jaula', 'ciclon', 'tornados', 'investida', 'pilares', 'aero', 'tijera'],
    ['cruzada', 'jaula', 'giro', 'ciclon', 'tornados', 'investida', 'pilares', 'aero', 'remolino', 'tijera', 'final', 'chubasco', 'marea']
  ];
  const LUG_CD = [2.3, 1.6, 1.15];
  /** Ataques cortos que la fúria encadena justo después del principal (35 % en I, 70 % en II). */
  const LUG_COMBO = [['rafaga', 'poder', 'chubasco'], ['rafaga', 'poder', 'chubasco'], ['rafaga', 'poder', 'chubasco', 'aero', 'ciclon']];
  const LUG_HEAVY = ['final', 'investida', 'cruzada'];

  function lugBeam(x, y, ang, len, w, delay, pctN, type, col) {
    G.Hazards.add({
      kind: 'beam', x, y, angle: ang, len: fa(len), w: fa(w),
      delay, type: type || 'flying', color: col || spec().flash, pct: pct(pctN + FU.plus), dmg: 1, boss: true
    });
  }

  function lugZone(x, y, r, delay, pctN, type, vis) {
    const m = ARENA_R * TS() - 20;
    const dx = x - center.x, dy = y - center.y, d = Math.hypot(dx, dy);
    if (d > m) { x = center.x + dx / d * m; y = center.y + dy / d * m; }
    G.Hazards.add({
      kind: 'zone', x, y, r: fa(r), delay, type: type || 'water', color: spec().main,
      pct: pct(pctN + FU.plus), dmg: 1, vis, boss: true
    });
  }

  /** opts: { r, life } (radio base y vida base; la vida baja con la velocidad de la fúria). */
  function lugShot(e, ang, spd, frac, type, slow, opts) {
    spd = fs(spd);
    const o = opts || {};
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(e) * (frac + FU.plus * 0.5) * D.dmg * megaMul()), r: (o.r || 8) * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1),
      life: (o.life || 2.6) / Math.sqrt(FU.shot),
      friendly: false, color: type === 'rock' ? '#c6b08a' : spec().main, mtype: type, cat: 'special',
      vis: G.VFX.forType(type), owner: e, slowPl: slow || 1.0
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, type);
  }

  /** Solo la animación de lanzar bloquea al jefe; en fúria los avisos ya sueltos se solapan con lo siguiente. */
  function lugHold(e, secs) { holdCast(e, furyOf(e) ? Math.min(secs, 0.6) : secs); }

  /** Posición del objetivo dentro de t s, si sigue con la velocidad actual. */
  const lead = (t, s) => ({ x: t.x + (t.svx || 0) * s, y: t.y + (t.svy || 0) * s });

  /** Aerochorro: rayo ancho a por ti; el siguiente se vuelve a apuntar 0,6 s después. */
  function lugAero(e) {
    const rounds = 2 + (furyOf(e) >= 2 ? 1 : 0), gap = 0.6 / FU.speed, wind = fw(0.75);
    lugHold(e, gap * (rounds - 1) + wind + 0.15);
    for (let k = 0; k < rounds; k++) {
      later(e, k * gap, (b, t) => {
        lugBeam(b.x, b.y, aimOf(b, t), 480, 90, wind, 0.24, 'flying');
        b.anim.play(k ? 'Attack' : 'Charge', { speed: 1.1 });
      });
    }
  }

  /** Tijera de Viento: dos rayos opuestos que giran ~22° en cada pulso. */
  function lugTijera(e, tg) {
    const fury = furyOf(e), pulses = 3 + (fury >= 2 ? 1 : 0), gap = 0.55 / FU.speed;
    const dir = Math.random() < 0.5 ? 1 : -1, a0 = aimOf(e, tg);
    holdCast(e, gap * pulses + 0.2);
    for (let k = 0; k < pulses; k++) {
      later(e, k * gap, b => {
        const a = a0 + dir * k * 0.38;
        for (let i = 0; i < 2; i++) lugBeam(b.x, b.y, a + i * Math.PI, 400, 60, fw(0.8), 0.2, 'flying', spec().main);
        b.anim.play('Charge', { speed: 1.2 });
      });
    }
  }

  /** Hidrobomba: fila de zonas que corre del jefe hacia ti (en la fúria, con dos filas laterales). */
  function lugHidro(e, tg) {
    const fury = furyOf(e), n = 7 + fury, a0 = aimOf(e, tg);
    const lanes = fury ? [0, -0.42, 0.42] : [0];
    for (const off of lanes) {
      const cnt = off ? n - 2 : n;
      for (let i = 0; i < cnt; i++) {
        const d = 70 + i * 62;
        lugZone(e.x + Math.cos(a0 + off) * d, e.y + Math.sin(a0 + off) * d, 58,
          fw(0.9) + i * 0.1 / FU.speed + (off ? 0.2 / FU.speed : 0), 0.15, 'water');
      }
    }
    e.anim.play('Shoot', { speed: 0.9 });
  }

  /** Remolino: anillo de zonas alrededor de ti con el centro libre; golpea en espiral. */
  function lugRemolino(e, tg) {
    const n = 8 + furyOf(e) * 2, a0 = Math.random() * 6.28, dir = Math.random() < 0.5 ? 1 : -1;
    const p = lead(tg, 0.25), R = 125;
    for (let i = 0; i < n; i++) {
      const a = a0 + dir * i * 6.2832 / n;
      lugZone(p.x + Math.cos(a) * fa(R), p.y + Math.sin(a) * fa(R), 58,
        fw(1.0) + i * 0.09 / FU.speed, 0.17, 'water');
    }
    e.anim.play('Charge', { speed: 1.0 });
  }

  /** Jaula de Géiseres: cuatro géiseres te rodean; después cae uno en el centro. Hay que salir por las diagonales. */
  function lugJaula(e, tg) {
    const a0 = Math.random() * 6.28, p = lead(tg, 0.4), R = 130;
    for (let i = 0; i < 4; i++) {
      const a = a0 + i * Math.PI / 2;
      lugZone(p.x + Math.cos(a) * fa(R), p.y + Math.sin(a) * fa(R), 62, fw(0.85), 0.2, 'water', 'psy-pillar');
    }
    lugZone(p.x, p.y, 78, fw(0.85) + 0.65 / FU.speed, 0.22, 'water', 'psy-pillar');
    e.anim.play('Shoot', { speed: 0.9 });
  }

  /** Pared de franjas paralelas centrada en `tg`; la franja `safe` queda libre y golpean en orden. */
  function lugWall(tg, ang, lanes, safe, dir, t0, pctN) {
    const half = (lanes - 1) / 2, W = fa(112), back = fa(520);
    const px = Math.cos(ang + Math.PI / 2), py = Math.sin(ang + Math.PI / 2);
    for (let i = 0; i < lanes; i++) {
      if (i === safe) continue;
      const off = (i - half) * W;
      const ox = tg.x + px * off - Math.cos(ang) * back, oy = tg.y + py * off - Math.sin(ang) * back;
      const order = dir > 0 ? i : lanes - 1 - i;
      lugBeam(ox, oy, ang, 1040, 100, t0 + order * 0.3 / FU.speed, pctN, hasRay() ? 'dragon' : 'water', spec().main);
    }
  }

  /** Marea Viva: franjas anchas que golpean una tras otra; solo una (al azar) queda libre. */
  function lugMarea(e, tg) {
    const lanes = 5 + furyOf(e);
    const ang = aimOf(e, tg) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    lugWall(tg, ang, lanes, Math.floor(Math.random() * lanes), Math.random() < 0.5 ? 1 : -1, fw(1.0), 0.2);
    e.anim.play('Attack', { speed: 1.0 });
    holdCast(e, 0.6);
  }

  /** Marea Cruzada: dos paredes perpendiculares seguidas; el hueco de cada una está en otro sitio, hay que cambiar de lado. */
  function lugCruzada(e, tg) {
    const lanes = 5 + furyOf(e), ang = aimOf(e, tg) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    lugWall(tg, ang, lanes, Math.floor(Math.random() * lanes), Math.random() < 0.5 ? 1 : -1, fw(1.0), 0.2);
    later(e, 0.8 / FU.speed, (b, t) => {
      lugWall(t, ang + Math.PI / 2, lanes, Math.floor(Math.random() * lanes), Math.random() < 0.5 ? 1 : -1, fw(0.9), 0.2);
      b.anim.play('Attack', { speed: 1.2 });
    });
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, 0.7);
  }

  /** Chubasco: tres oleadas de gotas; la primera cae sobre ti, las otras donde estés entonces. */
  function lugChubasco(e, tg) {
    const fury = furyOf(e), gap = 0.55 / FU.speed;
    for (let w = 0; w < 3; w++) {
      later(e, w * gap, (b, t) => {
        const p = lead(t, 0.45), cnt = 5 + w * 2 + fury;
        lugZone(p.x, p.y, 52, fw(0.95), 0.17, 'water');
        for (let i = 1; i < cnt; i++) {
          const a = Math.random() * 6.28, d = 40 + Math.random() * 190;
          lugZone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 52, fw(0.95) + Math.random() * 0.2 / FU.speed, 0.17, 'water');
        }
        G.FX.ring(p.x, p.y, 8, 70, spec().main, 0.3, 3);
        b.anim.play('Shoot', { speed: 1.3 });
      });
    }
    lugHold(e, gap * 2 + 0.3);
  }

  /** Poder Pasado: un anillo de rocas lentas y, medio paso girado, un segundo anillo (tablero con huecos). */
  function lugPoder(e) {
    const n = 10 + furyOf(e) * 2, a0 = Math.random() * 6.28, gap = 0.6 / FU.speed;
    for (let r = 0; r < 2; r++) {
      later(e, r * gap, b => {
        const off = a0 + (r ? Math.PI / n : 0);
        for (let i = 0; i < n; i++) lugShot(b, off + i * 6.2832 / n, 130, 0.11, 'rock', 0.9);
        G.FX.ring(b.x, b.y, 10, 80, '#c6b08a', 0.35, 4);
        b.anim.play('Charge', { speed: 1.3 });
      });
    }
    lugHold(e, gap + 0.3);
  }

  /** Ráfaga Cortante: tres abanicos de plumas de viento rápidas con puntería predictiva. */
  function lugRafaga(e) {
    const fury = furyOf(e), gap = 0.38 / FU.speed;
    for (let v = 0; v < 3; v++) {
      later(e, v * gap, (b, t) => {
        const cnt = fury ? 5 : 3, spd = 240;
        const d = G.U.dist(b.x, b.y, t.x, t.y), p = lead(t, G.U.clamp(d / fs(spd), 0, 0.9));
        const a0 = Math.atan2(p.y - b.y, p.x - b.x);
        for (let i = 0; i < cnt; i++) lugShot(b, a0 + (i - (cnt - 1) / 2) * 0.24, spd, 0.1, 'flying', 0.8);
        b.anim.play('Shoot');
      });
    }
    lugHold(e, gap * 2 + 0.3);
  }

  /** Ciclón Perseguidor: una zona tras otra justo donde estás ahora; quedarse quieto es perder. */
  function lugCiclon(e) {
    const fury = furyOf(e), n = 5 + fury, gap = 0.45 / FU.speed;
    for (let k = 0; k < n; k++) {
      later(e, k * gap, (b, t) => {
        const p = lead(t, 0.25);
        lugZone(p.x, p.y, 54, k ? fw(0.6) : fw(0.8), 0.17, 'water');
        if (fury >= 2 && k % 2) {
          const a = Math.random() * 6.28;
          lugZone(p.x + Math.cos(a) * 120, p.y + Math.sin(a) * 120, 54, fw(0.6), 0.17, 'water');
        }
        G.FX.ring(p.x, p.y, 8, 60, spec().main, 0.3, 3);
        b.anim.play('Shoot', { speed: 1.3 });
      });
    }
    lugHold(e, 0.5);
  }

  /** Tornados: oleadas de bolas de viento grandes y lentas con puntería predictiva; se cruzan y hay que tejer entre ellas. */
  function lugTornados(e) {
    const fury = furyOf(e), cnt = 2 + (fury >= 2 ? 1 : 0), gap = 0.7 / FU.speed;
    for (let w = 0; w < 3; w++) {
      later(e, w * gap, (b, t) => {
        const d = G.U.dist(b.x, b.y, t.x, t.y), p = lead(t, G.U.clamp(d / fs(120), 0, 1.2));
        const a0 = Math.atan2(p.y - b.y, p.x - b.x);
        for (let i = 0; i < cnt; i++) lugShot(b, a0 + (i - (cnt - 1) / 2) * 0.5, 120, 0.13, 'flying', 0.75, { r: 20, life: 3.4 });
        G.FX.ring(b.x, b.y, 8, 60, spec().main, 0.3, 3);
        b.anim.play('Shoot', { speed: 1.1 });
      });
    }
    lugHold(e, 0.5);
  }

  /** Aerochorro Giratorio: cruz de cuatro rayos que va girando; la cuña libre está entre los rayos. */
  function lugGiro(e, tg) {
    const fury = furyOf(e), pulses = 3 + (fury >= 2 ? 1 : 0), gap = 0.3 / FU.speed, step = fury >= 2 ? 0.3 : 0.36;
    const dir = Math.random() < 0.5 ? 1 : -1, a0 = aimOf(e, tg);
    holdCast(e, gap * pulses + 0.3);
    for (let k = 0; k < pulses; k++) {
      later(e, k * gap, b => {
        const a = a0 + dir * k * step;
        for (let i = 0; i < 4; i++) lugBeam(b.x, b.y, a + i * Math.PI / 2, 460, 56, fw(0.75), 0.2, 'flying');
        b.anim.play('Charge', { speed: 1.2 });
      });
    }
  }

  /** Pilares del Santuario: anillo de pilares + uno sobre ti; luego el anillo vuelve a golpear, más grande. */
  function lugPilares(e, tg) {
    const n = 6 + furyOf(e), a0 = Math.random() * 6.28, p = lead(tg, 0.3), R = 190, wind = fw(1.0);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + i * 6.2832 / n;
      pts.push({ x: p.x + Math.cos(a) * fa(R), y: p.y + Math.sin(a) * fa(R) });
    }
    for (const q of pts) lugZone(q.x, q.y, 55, wind, 0.17, 'water', 'psy-pillar');
    const c = lead(tg, 0.45);
    lugZone(c.x, c.y, 55, wind, 0.2, 'water', 'psy-pillar');
    for (const q of pts) lugZone(q.x, q.y, 85, wind + 0.55 / FU.speed, 0.15, 'water', 'psy-pillar');
    e.anim.play('Charge', { speed: 1.0 });
    lugHold(e, 0.6);
  }

  /** Investida: línea de aviso hasta ti y Lugia la recorre de verdad, dejando géiseres a su paso. */
  function lugInvestida(e, tg) {
    const ang = aimOf(e, tg), d = G.U.dist(e.x, e.y, tg.x, tg.y);
    const len = G.U.clamp(d + 260, 420, 700), wind = fw(1.1);
    lugBeam(e.x, e.y, ang, len, 110, wind, 0.24, 'water');
    e.anim.play('Charge', { speed: 0.9 });
    e.finaleCast = { t: 0, wind };
    later(e, wind, b => {
      b.dash = { x0: b.x, y0: b.y, ang, len: fa(len), t: 0, dur: 0.5 / FU.speed, trail: 0 };
      b.anim.play('Attack', { speed: 1.3 });
      ringNet(b.x, b.y, 44, spec().main);
    });
  }

  function tickDash(e, dt) {
    const d = e.dash;
    d.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
    const u = Math.min(1, d.t / d.dur);
    e.x = d.x0 + Math.cos(d.ang) * d.len * u;
    e.y = d.y0 + Math.sin(d.ang) * d.len * u;
    d.trail -= dt;
    if (d.trail <= 0 && !d.noTrail) { d.trail = 0.11; lugZone(e.x, e.y, 48, fw(0.75), 0.16, hasSummit() ? 'normal' : hasDeoxys() ? 'psychic' : hasRay() ? 'dragon' : 'water'); }
    if (u >= 1) { e.dash = null; ringNet(e.x, e.y, 50, spec().flash); }
  }

  /** Aeroblast Final (fúria II): un rayo fino marca la dirección y, al acabar, el rayo enorme se vuelve a apuntar donde estés. */
  function lugFinal(e, tg) {
    lugBeam(e.x, e.y, aimOf(e, tg), 900, 34, 0.85, 0.12, 'flying', spec().flash);
    e.anim.play('Charge', { speed: 0.8 });
    holdCast(e, 1.7);
    later(e, 0.85, (b, t) => {
      G.Hazards.add({
        kind: 'beam', x: b.x, y: b.y, angle: aimOf(b, t), len: fa(900), w: sz(170),
        delay: Math.max(0.6, fw(1.2)), type: 'flying', color: spec().flash, pct: pct(0.3 + FU.plus), dmg: 1, boss: true
      });
      b.anim.play('Attack', { speed: 1.1 });
      ringNet(b.x, b.y, 50, spec().flash);
    });
  }

  const LUG_ATK = {
    aero: lugAero, tijera: lugTijera, hidro: lugHidro, remolino: lugRemolino, jaula: lugJaula,
    marea: lugMarea, cruzada: lugCruzada, chubasco: lugChubasco, poder: lugPoder, rafaga: lugRafaga,
    ciclon: lugCiclon, tornados: lugTornados, giro: lugGiro, pilares: lugPilares,
    investida: lugInvestida, final: lugFinal
  };

  /** Fase 1: orden fijo (didáctico). Fúrias: bolsa barajada sin repetir el último ataque. */
  function lugNext(e, fury, n) {
    const rot = LUG_ROT[fury];
    if (!fury) return rot[(n - 1) % rot.length];
    if (e.lugBagF !== fury || !e.lugBag || !e.lugBag.length) {
      const bag = rot.slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[bag.length - 1] === e.lugLast) bag.unshift(bag.pop());
      e.lugBag = bag; e.lugBagF = fury;
    }
    return (e.lugLast = e.lugBag.pop());
  }

  function startLugia(e, tg, ph, n) {
    const fury = G.U.clamp(ph - 1, 0, 2);
    const key = lugNext(e, fury, n);
    LUG_ATK[key](e, tg);
    if (fury >= 1 && !LUG_HEAVY.includes(key) && Math.random() < (fury >= 2 ? 0.7 : 0.35)) {
      const pool = LUG_COMBO[fury], pick = pool[Math.floor(Math.random() * pool.length)];
      later(e, 0.9 / FU.speed, (b, t) => LUG_ATK[pick](b, t));
    }
    e.finaleCd = LUG_CD[fury] * D.cd / FU.speed;
  }

  /* ============ Kit de Rayquaza ============
   * Como Lugia: fase 1 en orden fijo (didáctica); las fúrias (2/3 y 1/3) barajan una bolsa sin repetir,
   * encadenan un golpe corto tras el principal y solapan los avisos. Todo con fa/fw/fs.
   * En el último tercio (fúria II) hace Mega Evolución: menos daño recibido y más daño causado. */
  const RAY_ROT = [
    ['hiper', 'muro', 'cometas', 'corte', 'cruz', 'pilares'],
    ['barrido', 'anillo', 'muro', 'cometas', 'mergulho', 'pilares', 'hiper', 'cruz', 'corte'],
    ['cruzada', 'mergulho', 'anillo', 'barrido', 'cometas', 'meteoro', 'pilares', 'hiper', 'final', 'cruz', 'onda', 'corte', 'muro']
  ];
  const RAY_CD = [2.3, 1.7, 1.3];
  const RAY_COMBO = [[], ['cometas', 'corte', 'hiper'], ['cometas', 'corte', 'hiper', 'cruz']];
  const RAY_HEAVY = ['final', 'mergulho', 'cruzada', 'onda', 'meteoro', 'anillo'];

  /** Fase 1 (fúria 0): orden fijo. Fúrias: bolsa barajada sin repetir el último ataque. */
  function bagPick(e, tag, rot, fury, n) {
    if (!fury) return rot[(n - 1) % rot.length];
    const bags = e.bags || (e.bags = {}), last = e.bagLast || (e.bagLast = {}), k = tag + fury;
    if (!bags[k] || !bags[k].length) {
      const bag = rot.slice();
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[bag.length - 1] === last[tag]) bag.unshift(bag.pop());
      bags[k] = bag;
    }
    return (last[tag] = bags[k].pop());
  }

  function clampArena(x, y) {
    const m = ARENA_R * TS() - 20, dx = x - center.x, dy = y - center.y, d = Math.hypot(dx, dy);
    return d > m ? { x: center.x + dx / d * m, y: center.y + dy / d * m } : { x, y };
  }

  /** Ondas de zonas en anillos alrededor del jefe, con un hueco que gira entre anillos. o: {type, radii, gap, r, pctN, base, step, twist, vis} */
  function ringWaves(e, o) { ringWavesAt(e.x, e.y, o); }
  /** Igual que ringWaves, con origen libre (Delibird: campanas y la caída del Gigamax). */
  function ringWavesAt(x, y, o) {
    let gapA = Math.random() * 6.2832;
    o.radii.forEach((R, w) => {
      const zr = fa(o.r), n = Math.max(8, Math.round(6.2832 * R / (o.r * 1.5)));
      const gapW = o.gap + zr / R * 0.9, d = fw(o.base) + w * o.step / FU.speed;
      for (let i = 0; i < n; i++) {
        const a = i * 6.2832 / n;
        const da = Math.abs(((a - gapA + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI);
        if (da < gapW) continue;
        lugZone(x + Math.cos(a) * R, y + Math.sin(a) * R, o.r, d, o.pctN, o.type, o.vis);
      }
      gapA += o.twist || 0;
    });
    ringNet(x, y, o.radii[0], spec().main);
  }

  /** Hiper-rayo: rayo grueso a por ti (tres en fúria) y, enseguida, otro reapuntado a donde irás. */
  function rzHiper(e, tg) {
    const fury = furyOf(e), n = fury ? 3 : 1, a0 = aimOf(e, tg), step = 0.34 - fury * 0.06, wind = fw(0.9);
    for (let k = -(n >> 1); k <= (n >> 1); k++) lugBeam(e.x, e.y, a0 + k * step, 540, 64, wind + Math.abs(k) * 0.1 / FU.speed, 0.2, 'dragon', spec().flash);
    later(e, 0.55 / FU.speed, (b, t) => {
      const p = lead(t, 0.5);
      lugBeam(b.x, b.y, Math.atan2(p.y - b.y, p.x - b.x), 540, 64, fw(0.7), 0.18, 'dragon', spec().main);
      b.anim.play('Attack', { speed: 1.2 });
    });
    e.anim.play('Charge', { speed: 1.0 });
    lugHold(e, 0.7);
  }

  /** Aerolanzamiento en barrido: un rayo largo gira ~100° (un reloj). Hay que correr contra el giro. */
  function rzBarrido(e, tg) {
    const fury = furyOf(e), n = 7 + fury * 2, step = 0.3, dir = Math.random() < 0.5 ? 1 : -1;
    const a0 = aimOf(e, tg) - dir * step * 2;
    for (let i = 0; i < n; i++) lugBeam(e.x, e.y, a0 + dir * step * i, 560, 54, fw(0.7) + i * 0.15 / FU.speed, 0.17, 'dragon', spec().flash);
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, 0.5);
  }

  /** Tornado: tres anillos de zonas que se expanden, cada uno con un hueco en otro sitio. */
  function rzAnillo(e) {
    ringWaves(e, { type: 'dragon', radii: [120, 210, 300], gap: 0.4, r: 58, pctN: 0.2, base: 0.95, step: 0.35, twist: 1.1 });
    e.anim.play('Charge', { speed: 1.0 });
    lugHold(e, 0.8);
  }

  /** Onda devastadora (mega): cinco anillos de dentro afuera. */
  function rzOnda(e) {
    ringWaves(e, { type: 'dragon', radii: [100, 170, 240, 310, 380], gap: 0.42, r: 56, pctN: 0.18, base: 1.0, step: 0.28, twist: 0.9 });
    e.anim.play('Charge', { speed: 1.1 });
    holdCast(e, 0.9);
  }

  /** Mergulho: marca la línea y la recorre de verdad dejando zonas. Se encadena 2-3 veces en fúria. */
  function rzDive(e, tg) {
    const ang = aimOf(e, tg), d = G.U.dist(e.x, e.y, tg.x, tg.y);
    const len = G.U.clamp(d + 260, 420, 720), wind = fw(1.0);
    lugBeam(e.x, e.y, ang, len, 100, wind, 0.24, 'dragon');
    e.anim.play('Charge', { speed: 0.9 });
    e.finaleCast = { t: 0, wind };
    later(e, wind, b => {
      b.dash = { x0: b.x, y0: b.y, ang, len: fa(len), t: 0, dur: 0.45 / FU.speed, trail: 0 };
      b.anim.play('Attack', { speed: 1.3 });
      ringNet(b.x, b.y, 44, spec().main);
    });
  }
  function rzMergulho(e, tg) {
    const fury = furyOf(e), times = fury >= 2 ? 3 : fury ? 2 : 1, gap = fw(1.0) + 0.45 / FU.speed + 0.3 / FU.speed;
    rzDive(e, tg);
    for (let k = 1; k < times; k++) later(e, k * gap, (b, t) => rzDive(b, t));
    e.cdPlus = (times - 1) * gap;
  }

  /** Pilares predictivos: caen donde estarás, en tres oleadas; la última cierra el desvío obvio. */
  function rzPilares(e) {
    const fury = furyOf(e), gap = 0.5 / FU.speed;
    for (let w = 0; w < 3; w++) {
      later(e, w * gap, (b, t) => {
        const p = lead(t, 0.5);
        lugZone(p.x, p.y, 76, fw(0.85), 0.2, 'dragon', 'psy-pillar');
        if (w === 2 || fury >= 1) {
          const a0 = Math.random() * 6.28;
          for (let k = 0; k < 3; k++) lugZone(p.x + Math.cos(a0 + k * 2.094) * 125, p.y + Math.sin(a0 + k * 2.094) * 125, 62, fw(0.85) + 0.15 / FU.speed, 0.17, 'dragon', 'psy-pillar');
        }
        b.anim.play('Shoot', { speed: 1.1 });
      });
    }
    lugHold(e, gap * 2 + 0.4);
  }

  /** Cometas: abanicos rápidos y una esfera grande y lenta que corta la huida. */
  function rzCometas(e) {
    const fury = furyOf(e), n = 5 + fury * 2, step = 0.2, volleys = fury >= 2 ? 3 : 2;
    for (let v = 0; v < volleys; v++) {
      later(e, v * 0.4 / FU.speed, (b, t) => {
        const a0 = aimOf(b, t) + (v % 2 ? step / 2 : 0);
        for (let i = -(n >> 1); i <= (n >> 1); i++) lugShot(b, a0 + i * step, 250, 0.12, 'dragon', 1.0, { r: 9, life: 2.6 });
        b.anim.play('Shoot', { speed: 1.2 });
      });
    }
    later(e, 0.2 / FU.speed, (b, t) => lugShot(b, aimOf(b, t), 130, 0.2, 'dragon', 1.4, { r: 15, life: 3.4 }));
    lugHold(e, 0.6);
  }

  /** Cruz giratoria: dos rayos en cruz y, medio giro después, otra cruz a 45°. */
  function rzCruz(e, tg) {
    const a0 = aimOf(e, tg);
    const cross = (b, a, w) => {
      for (let i = 0; i < 2; i++) lugBeam(b.x, b.y, a + i * Math.PI / 2, 480, 42, w, 0.22, 'dragon', spec().flash);
    };
    cross(e, a0, fw(0.8));
    later(e, 0.45 / FU.speed, b => { cross(b, a0 + Math.PI / 4, fw(0.7)); b.anim.play('Attack', { speed: 1.2 }); });
    e.anim.play('Charge', { speed: 0.9 });
    lugHold(e, 0.7);
  }

  /** Salto + corte: se teletransporta a tu espalda y corta (ver tickTeleport → dragonCut). */
  function rzCorte(e, tg) { startTeleport(e, tg, 'behind'); }

  /** Draco Meteoro (mega): tres oleadas de impactos alrededor y sobre ti, con un cometa por oleada. */
  function rzMeteoro(e) {
    const gap = 0.55 / FU.speed;
    for (let w = 0; w < 3; w++) {
      later(e, w * gap, (b, t) => {
        const p = lead(t, 0.4);
        lugZone(p.x, p.y, 56, fw(0.95), 0.2, 'dragon', 'psy-pillar');
        const cnt = 6 + w * 2;
        for (let i = 0; i < cnt; i++) {
          const a = Math.random() * 6.28, d = 60 + Math.random() * 250;
          lugZone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 56, fw(0.95) + Math.random() * 0.25 / FU.speed, 0.17, 'dragon');
        }
        lugShot(b, aimOf(b, t), 230, 0.14, 'dragon', 1.0, { r: 10, life: 2.6 });
        G.FX.ring(p.x, p.y, 8, 70, spec().main, 0.3, 3);
        b.anim.play('Shoot', { speed: 1.3 });
      });
    }
    lugHold(e, gap * 2 + 0.4);
  }

  /** Hiper-rayo Mega: rayo fino marca la dirección y luego un rayo enorme se reapunta a donde estés. */
  function rzFinal(e, tg) {
    lugBeam(e.x, e.y, aimOf(e, tg), 900, 34, 0.85, 0.12, 'dragon', spec().flash);
    e.anim.play('Charge', { speed: 0.8 });
    holdCast(e, 1.7);
    later(e, 0.85, (b, t) => {
      G.Hazards.add({
        kind: 'beam', x: b.x, y: b.y, angle: aimOf(b, t), len: fa(900), w: sz(170),
        delay: Math.max(0.6, fw(1.2)), type: 'dragon', color: spec().flash, pct: pct(0.3 + FU.plus), dmg: 1, boss: true
      });
      b.anim.play('Attack', { speed: 1.1 });
      ringNet(b.x, b.y, 50, spec().flash);
    });
  }

  const RAY_ATK = {
    hiper: rzHiper, barrido: rzBarrido, muro: lugMarea, cruzada: lugCruzada, anillo: rzAnillo, onda: rzOnda,
    mergulho: rzMergulho, pilares: rzPilares, cometas: rzCometas, cruz: rzCruz, corte: rzCorte,
    meteoro: rzMeteoro, final: rzFinal
  };

  function startRayquaza(e, tg, ph, n) {
    const fury = G.U.clamp(ph - 1, 0, 2);
    const key = bagPick(e, 'ray', RAY_ROT[fury], fury, n);
    RAY_ATK[key](e, tg);
    if (fury >= 1 && !RAY_HEAVY.includes(key) && Math.random() < (fury >= 2 ? 0.5 : 0.3)) {
      const pool = RAY_COMBO[fury], cmb = pool[Math.floor(Math.random() * pool.length)];
      later(e, 0.9 / FU.speed, (b, t) => RAY_ATK[cmb](b, t));
    }
    e.finaleCd = RAY_CD[fury] * D.cd / FU.speed + (e.cdPlus || 0);
    e.cdPlus = 0;
  }

  /* ============ Kit de Arceus (Círculo del Origen) ============
   * Dez golpes com «Placas» (só a cor muda; o dano é sempre 'normal').
   * Fase 1 ordem fixa; fúrias (1/3 e 2/3 de vida perdida) = bolsa embaralhada + combos curtos.
   * TUDO nasce por fa/fw/fs (área, aviso, projétil) e os atrasos dividem por FU.speed. Ficha: docs/ataques/ficha-arceus.md. */
  const ARC_COL = ['#ffd25e', '#ff8a5c', '#6fb8ff', '#7fe08a', '#c9a6ff', '#9ff0ff', '#ff9ad0', '#fff3c8'];
  const arcCol = i => ARC_COL[((i % ARC_COL.length) + ARC_COL.length) % ARC_COL.length];
  const ARC_ROT = [
    ['veloz', 'esferas', 'hiper', 'juicio'],
    ['veloz', 'roda', 'esferas', 'rasgo', 'juicio', 'chuva', 'hiper'],
    ['roda', 'varredura', 'rasgo', 'espiral', 'chuva', 'veloz', 'tiempo', 'hiper', 'esferas', 'juicio']
  ];
  const ARC_CD = [2.4, 1.7, 1.25];
  const ARC_COMBO = [[], ['esferas', 'chuva', 'juicio'], ['esferas', 'chuva', 'hiper', 'juicio']];
  const ARC_HEAVY = ['tiempo', 'varredura', 'espiral', 'roda'];

  function arcBeam(x, y, ang, len, w, delay, pctN, col) {
    G.Hazards.add({
      kind: 'beam', x, y, angle: ang, len: fa(len), w: fa(w),
      delay, type: 'normal', color: col || spec().flash, pct: pct(pctN), dmg: 1, boss: true
    });
  }
  function arcZone(x, y, r, delay, pctN, col, vis) {
    const m = ARENA_R * TS() - 20;
    const dx = x - center.x, dy = y - center.y, d = Math.hypot(dx, dy);
    if (d > m) { x = center.x + dx / d * m; y = center.y + dy / d * m; }
    G.Hazards.add({
      kind: 'zone', x, y, r: fa(r), delay, type: 'normal', color: col || spec().main,
      pct: pct(pctN), dmg: 1, vis, boss: true
    });
  }
  function arcShot(e, ang, spd, frac, col, o) {
    spd = fs(spd);
    o = o || {};
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(e) * frac * D.dmg), r: (o.r || 8) * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1),
      life: (o.life || 2.6) / Math.sqrt(FU.shot),
      friendly: false, color: col || spec().main, mtype: 'normal', cat: 'special',
      vis: G.VFX.forType('normal'), owner: e, slowPl: o.slow || 0
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, 'normal');
  }

  /** Velocidade Extrema: avisa a linha e a percorre de verdade, deixando zonas no rastro. */
  function arcVeloz(e, tg) {
    const ang = aimOf(e, tg), d = G.U.dist(e.x, e.y, tg.x, tg.y);
    const len = G.U.clamp(d + 200, 360, 620), wind = fw(0.9);
    arcBeam(e.x, e.y, ang, len, 70, wind, 0.18, spec().flash);
    e.anim.play('Charge', { speed: 1.1 });
    e.finaleCast = { t: 0, wind };
    later(e, wind, b => {
      b.dash = { x0: b.x, y0: b.y, ang, len: fa(len), t: 0, dur: 0.34 / FU.speed, trail: 0 };
      b.anim.play('Attack', { speed: 1.4 });
      ringNet(b.x, b.y, 44, spec().main);
    });
  }
  /** Esferas da Origem: leque em duas velocidades (chegam em ondas) e uma rajada para onde você vai. */
  function arcEsferas(e, tg) {
    const fury = furyOf(e), n = 5 + fury * 2, a0 = aimOf(e, tg);
    for (let i = -(n >> 1); i <= (n >> 1); i++) arcShot(e, a0 + i * 0.24, Math.abs(i) % 2 ? 210 : 300, 0.10, arcCol(i + 3));
    later(e, 0.5 / FU.speed, (b, t) => {
      const p = lead(t, 0.5), a = Math.atan2(p.y - b.y, p.x - b.x);
      for (let i = -1; i <= 1; i++) arcShot(b, a + i * 0.08, 320, 0.11, spec().flash);
      b.anim.play('Shoot', { speed: 1.2 });
    });
    e.anim.play('Shoot', { speed: 1.1 });
    holdCast(e, 0.7);
  }
  /** Hiper-Raio: raio grosso (3 na fúria) e outro reapontado para onde você irá. */
  function arcHiper(e, tg) {
    const fury = furyOf(e), n = fury ? 3 : 1, a0 = aimOf(e, tg), step = 0.34 - fury * 0.06, wind = fw(0.9);
    for (let k = -(n >> 1); k <= (n >> 1); k++) arcBeam(e.x, e.y, a0 + k * step, 540, 64, wind + Math.abs(k) * 0.1 / FU.speed, 0.2, spec().flash);
    later(e, 0.55 / FU.speed, (b, t) => {
      const p = lead(t, 0.5);
      arcBeam(b.x, b.y, Math.atan2(p.y - b.y, p.x - b.x), 540, 64, fw(0.7), 0.18, spec().main);
      b.anim.play('Attack', { speed: 1.2 });
    });
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, 0.7);
  }
  /** Julgamento: fileira de pilares de luz que marcha do chefe até você (duas fileiras na fúria). */
  function arcJuicio(e, tg) {
    const fury = furyOf(e), a0 = aimOf(e, tg), lines = fury ? 2 : 1;
    for (let l = 0; l < lines; l++) {
      const a = a0 + (l ? 0.42 * (Math.random() < 0.5 ? 1 : -1) : 0);
      for (let i = 0; i < 5; i++) {
        const d = 90 + i * 115;
        arcZone(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 62, fw(0.8) + i * 0.3 / FU.speed, 0.18, arcCol(i + l * 3), 'pillar');
      }
    }
    e.anim.play('Shoot', { speed: 0.9 });
    holdCast(e, 0.6);
  }
  /** Roda das Placas: anéis de zonas em volta dele, cada um com o buraco em outro lugar. */
  function arcRoda(e) {
    ringWaves(e, { type: 'normal', radii: [130, 220, 310], gap: 0.45, r: 56, pctN: 0.18, base: 0.95, step: 0.32, twist: 1.1 });
    e.anim.play('Charge', { speed: 1.0 });
    lugHold(e, 0.8);
  }
  /** Rasgo Espacial: um X de raios sobre você e, logo depois, outro a 45° — o centro nunca é seguro. */
  function arcX(cx, cy, a0, delay, col) {
    const L = 760;
    for (let k = 0; k < 2; k++) {
      const a = a0 + k * Math.PI / 2, len = fa(L);
      arcBeam(cx - Math.cos(a) * len / 2, cy - Math.sin(a) * len / 2, a, L, 46, delay, 0.17, col);
    }
  }
  function arcRasgo(e, tg) {
    const a0 = aimOf(e, tg) + Math.PI / 4;
    arcX(tg.x, tg.y, a0, fw(0.95), spec().flash);
    later(e, 0.6 / FU.speed, (b, t) => {
      const p = lead(t, 0.4);
      arcX(p.x, p.y, a0 + Math.PI / 4, fw(0.9), spec().main);
      b.anim.play('Attack', { speed: 1.2 });
    });
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, 0.6);
  }
  /** Chuva de Placas: zonas ao redor de você, com atraso escalonado. */
  function arcChuva(e, tg) {
    const n = 8 + furyOf(e) * 2;
    for (let i = 0; i < n; i++) {
      const p = i < 2 ? lead(tg, 0.5 + i * 0.3) : tg;
      const a = Math.random() * 6.2832, d = i < 2 ? 0 : G.U.rand(40, 230);
      arcZone(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 60, fw(0.85) + i * 0.14 / FU.speed, 0.16, arcCol(i));
    }
    e.anim.play('Shoot', { speed: 1.0 });
    holdCast(e, 0.6);
  }
  /** Varredura: um raio longo gira ~110° (relógio). Corra contra o giro. */
  function arcVarredura(e, tg) {
    const fury = furyOf(e), n = 9 + fury * 2, step = 0.28, dir = Math.random() < 0.5 ? 1 : -1;
    const a0 = aimOf(e, tg) - dir * step * 2;
    for (let i = 0; i < n; i++) arcBeam(e.x, e.y, a0 + dir * step * i, 560, 54, fw(0.7) + i * 0.14 / FU.speed, 0.17, arcCol(i));
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, 0.5);
  }
  /** Espiral do Início: três braços de projéteis em espiral por ~1,8 s. */
  function arcEspiral(e) {
    const fury = furyOf(e), steps = 14 + fury * 3, base = Math.random() * 6.2832, dir = Math.random() < 0.5 ? 1 : -1;
    for (let k = 0; k < steps; k++) {
      later(e, k * 0.12 / FU.speed, b => {
        for (let arm = 0; arm < 3; arm++) arcShot(b, base + dir * (k * 0.36 + arm * 2.0944), 230, 0.07, arcCol(arm * 2 + k));
        if (k % 4 === 0) b.anim.play('Shoot', { speed: 1.2 });
      });
    }
    e.anim.play('Charge', { speed: 1.0 });
    holdCast(e, steps * 0.12 / FU.speed);
  }
  /** Rugido do Tempo (pesado): raio fino marca a direção; depois o raio enorme é reapontado, com dois diagonais. Fica exausto. */
  function arcTiempo(e, tg) {
    arcBeam(e.x, e.y, aimOf(e, tg), 900, 34, 0.85, 0.12, spec().flash);
    e.anim.play('Charge', { speed: 0.8 });
    holdCast(e, 1.7);
    later(e, 0.85, (b, t) => {
      const a = aimOf(b, t), wind = Math.max(0.6, fw(1.2));
      arcBeam(b.x, b.y, a, 900, 170, wind, 0.3, spec().flash);
      arcBeam(b.x, b.y, a + 0.55, 900, 80, wind + 0.15 / FU.speed, 0.2, spec().main);
      arcBeam(b.x, b.y, a - 0.55, 900, 80, wind + 0.15 / FU.speed, 0.2, spec().main);
      b.anim.play('Attack', { speed: 1.1 });
      ringNet(b.x, b.y, 50, spec().flash);
    });
    e.cdPlus = 1.0;
  }
  const ARC_ATK = {
    veloz: arcVeloz, esferas: arcEsferas, hiper: arcHiper, juicio: arcJuicio, roda: arcRoda,
    rasgo: arcRasgo, chuva: arcChuva, varredura: arcVarredura, espiral: arcEspiral, tiempo: arcTiempo
  };

  function startArceus(e, tg, ph, n) {
    const fury = G.U.clamp(ph - 1, 0, 2);
    const key = bagPick(e, 'arc', ARC_ROT[fury], fury, n);
    ARC_ATK[key](e, tg);
    if (fury >= 1 && !ARC_HEAVY.includes(key) && Math.random() < (fury >= 2 ? 0.5 : 0.3)) {
      const pool = ARC_COMBO[fury], cmb = pool[Math.floor(Math.random() * pool.length)];
      later(e, 0.9 / FU.speed, (b, t) => ARC_ATK[cmb](b, t));
    }
    e.finaleCd = ARC_CD[fury] * D.cd / FU.speed + (e.cdPlus || 0);
    e.cdPlus = 0;
  }

  /* ============ Kit de Deoxys ============
   * Cambia de forma según el golpe, igual que en la entrada: Ataque (rayos y cristales),
   * Defensa (escudo hexagonal, muros y el tablero del radar) y Velocidad (embestidas y saltos).
   * Rotación por fúria (como Mewtwo: FURY/LAB_GATES) y todo se crea con fa/fw/fs. */
  const DEO_FORM = {
    rayo: 'attack', cristal: 'attack', star: 'attack', spiral: 'attack', impulso: 'attack',
    escudo: 'defense', muro: 'defense', grid: 'defense', cupula: 'defense',
    rastro: 'speed', chain: 'speed', aura: 'speed', future: 'speed', imagenes: 'speed', triple: 'speed'
  };
  const DEO_COL = { attack: '#ff5a66', defense: '#7fb8ff', speed: '#6fe8f7' };
  const DEO_ROT = [
    ['rayo', 'escudo', 'rastro', 'impulso', 'muro', 'aura'],
    ['rastro', 'grid', 'rayo', 'cupula', 'future', 'impulso', 'chain', 'muro', 'imagenes', 'escudo', 'cristal'],
    ['grid', 'chain', 'rayo', 'cupula', 'triple', 'star', 'muro', 'spiral', 'imagenes', 'impulso', 'future', 'escudo', 'cristal']
  ];
  const DEO_CD = [2.2, 1.6, 1.25];
  const DEO_COMBO = [[], ['cristal', 'impulso', 'aura'], ['cristal', 'impulso', 'aura', 'rayo']];
  const DEO_HEAVY = ['rastro', 'triple', 'cupula', 'imagenes', 'grid', 'star', 'spiral', 'chain'];

  function deoShift(e, form) {
    e.deoForm = form;
    ringNet(e.x, e.y, 34, DEO_COL[form] || spec().main);
    G.Audio.sfx('formShift', { f: form });
  }

  /** Ataque · Psico-rayo: un rayo grueso hacia ti (tres en fúria). */
  function deoRayo(e, tg) {
    const n = furyOf(e) ? 3 : 1, a0 = aimOf(e, tg);
    for (let k = -(n >> 1); k <= (n >> 1); k++) mewBeam(e, a0 + k * 0.32, 520, 56, fw(0.8) + Math.abs(k) * 0.1 / FU.speed, 0.2, DEO_COL.attack);
    e.anim.play('Attack');
    holdCast(e, 0.5);
  }
  /** Ataque · Cristal: tres disparos seguidos, abiertos en abanico. */
  function deoCristal(e) {
    for (let i = 0; i < 3; i++) {
      later(e, i * 0.22 / FU.speed, (b, t) => { mewShot(b, aimOf(b, t) + (i - 1) * 0.2, 250, 0.13, 1.2); b.anim.play('Shoot'); });
    }
    holdCast(e, 0.7);
  }
  /** Defensa · Escudo: se cubre (recibe menos daño) y suelta seis placas a su alrededor. */
  function deoEscudo(e) {
    e.barrierT = 2.4;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.3;
      mewZone(e.x + Math.cos(a) * 120, e.y + Math.sin(a) * 120, 62, fw(1.0) + i * 0.08 / FU.speed, 0.16);
    }
    mewZone(e.x, e.y, 96, fw(1.0) + 0.5 / FU.speed, 0.16);
    e.anim.play('Charge', { speed: 0.9 });
    holdCast(e, 0.9);
  }
  /** Defensa · Muro: cinco rayos paralelos que se cierran sobre ti (en fúria, otro muro cruzado después). */
  function muroSet(tg, a0, w0) {
    const c = Math.cos(a0), s = Math.sin(a0);
    for (let i = -2; i <= 2; i++) {
      G.Hazards.add({
        kind: 'beam', x: tg.x - c * 180 - s * i * 74, y: tg.y - s * 180 + c * i * 74, angle: a0, len: fa(360), w: fa(34),
        delay: w0 + Math.abs(i) * 0.08 / FU.speed, type: 'psychic', color: DEO_COL.defense, pct: pct(0.17 + FU.plus), dmg: 1, boss: true
      });
    }
  }
  function deoMuro(e, tg) {
    muroSet(tg, aimOf(e, tg), fw(0.9));
    if (furyOf(e) >= 1) later(e, 0.7 / FU.speed, (b, t) => { muroSet(t, aimOf(b, t) + Math.PI / 2, fw(0.9)); b.anim.play('Attack', { speed: 1.2 }); });
    e.anim.play('Charge', { speed: 0.9 });
    holdCast(e, 0.6);
  }
  /** Velocidad · Rastro: avisa la línea y la recorre de verdad, dejando zonas psíquicas. */
  function deoRastro(e, tg) {
    const ang = aimOf(e, tg), d = G.U.dist(e.x, e.y, tg.x, tg.y);
    const len = G.U.clamp(d + 240, 380, 640), wind = fw(0.9);
    mewBeam(e, ang, len, 70, wind, 0.18, DEO_COL.speed);
    e.anim.play('Charge', { speed: 1.1 });
    e.finaleCast = { t: 0, wind };
    later(e, wind, b => {
      b.dash = { x0: b.x, y0: b.y, ang, len: fa(len), t: 0, dur: 0.38 / FU.speed, trail: 0 };
      b.anim.play('Attack', { speed: 1.4 });
      ringNet(b.x, b.y, 44, DEO_COL.speed);
    });
  }
  /** Ataque · Psico-impulso: abanico rápido y, enseguida, una ráfaga corta hacia donde irás. */
  function deoImpulso(e, tg) {
    const fury = furyOf(e), n = 5 + fury * 2, a0 = aimOf(e, tg);
    for (let i = -(n >> 1); i <= (n >> 1); i++) mewShot(e, a0 + i * 0.17, 270, 0.12, 1.2);
    later(e, 0.45 / FU.speed, (b, t) => {
      const p = lead(t, 0.45), a = Math.atan2(p.y - b.y, p.x - b.x);
      for (let i = -1; i <= 1; i++) mewShot(b, a + i * 0.07, 330, 0.14, 1.4);
      b.anim.play('Shoot', { speed: 1.2 });
    });
    e.anim.play('Shoot', { speed: 1.1 });
    holdCast(e, 0.7);
  }
  /** Defensa · Cúpula: se cubre y cuatro anillos se cierran hacia él, cada uno con el hueco en otro lado. */
  function deoCupula(e) {
    e.barrierT = 2.2;
    ringWaves(e, { type: 'psychic', radii: [310, 235, 160, 90], gap: 0.45, r: 56, pctN: 0.17, base: 0.95, step: 0.3, twist: 0.8 });
    e.anim.play('Charge', { speed: 0.9 });
    holdCast(e, 0.9);
  }
  /** Velocidad · Imágenes: tres reflejos te rodean y disparan rayos cruzados donde estarás. */
  function deoImagenes(e, tg) {
    const base = Math.random() * 6.28, wind = fw(0.8);
    for (let i = 0; i < 3; i++) {
      const a = base + i * 2.094;
      const o = clampArena(tg.x + Math.cos(a) * 270, tg.y + Math.sin(a) * 270);
      later(e, i * 0.35 / FU.speed, (b, t) => {
        const p = lead(t, wind * 0.8);
        G.FX.ring(o.x, o.y, 10, 60, DEO_COL.speed, 0.4, 3);
        lugBeam(o.x, o.y, Math.atan2(p.y - o.y, p.x - o.x), 620, 52, wind, 0.18, 'psychic', DEO_COL.speed);
      });
    }
    e.anim.play('Charge', { speed: 1.1 });
    holdCast(e, 0.6);
  }
  /** Velocidad · Triple: Rastro encadenado dos (fúria I) o tres veces (fúria II). */
  function deoTriple(e, tg) {
    const times = furyOf(e) >= 2 ? 3 : 2, gap = fw(0.9) + 0.38 / FU.speed + 0.3 / FU.speed;
    deoRastro(e, tg);
    for (let k = 1; k < times; k++) later(e, k * gap, (b, t) => deoRastro(b, t));
    e.cdPlus = (times - 1) * gap;
  }
  const DEO_ATK = {
    impulso: deoImpulso, cupula: deoCupula, imagenes: deoImagenes, triple: deoTriple,
    rayo: deoRayo, cristal: deoCristal, escudo: deoEscudo, muro: deoMuro, rastro: deoRastro,
    aura: mewAura, future: mewFuture, chain: mewChain, grid: mewGrid, star: mewStar, spiral: mewSpiral
  };

  function startDeoxys(e, tg, ph, n) {
    const fury = G.U.clamp(ph - 1, 0, 2);
    const key = bagPick(e, 'deo', DEO_ROT[fury], fury, n);
    deoShift(e, DEO_FORM[key]);
    DEO_ATK[key](e, tg);
    if (fury >= 1 && !DEO_HEAVY.includes(key) && Math.random() < (fury >= 2 ? 0.5 : 0.3)) {
      const pool = DEO_COMBO[fury], cmb = pool[Math.floor(Math.random() * pool.length)];
      later(e, 0.9 / FU.speed, (b, t) => DEO_ATK[cmb](b, t));
    }
    e.finaleCd = DEO_CD[fury] * D.cd / FU.speed + (e.cdPlus || 0);
    e.cdPlus = 0;
  }

  function tickCast(e, dt) {
    e.finaleCast.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
    if (e.finaleCast.t >= (e.finaleCast.wind || 0.3)) e.finaleCast = null;
  }

  function psychoCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: fa(240), w: fa(70),
      delay: fw(0.7), type: 'psychic', color: col, pct: pct(0.18), dmg: 1, boss: true
    });
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, fa(90), 1.1, col, { pal: 'psychic', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, fa(180), fa(28), col, G.VFX.forType('psychic'));
  }

  function aeroCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: fa(220), w: fa(70),
      delay: fw(0.7), type: 'flying', color: col, pct: pct(0.18), dmg: 1, boss: true
    });
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, fa(90), 1.1, col, { pal: 'flying', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, fa(180), fa(28), col, G.VFX.forType('flying'));
  }

  function dragonCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang, len: fa(260), w: fa(70),
      delay: fw(0.6), type: 'dragon', color: col, pct: pct(0.18 + FU.plus), dmg: 1, boss: true
    });
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, sz(90), 1.1, col, { pal: 'dragon', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, sz(180), sz(28), col, G.VFX.forType('dragon'));
  }

  function shadowBall(e, tg, spread) {
    shadowAt(e, Math.atan2(tg.y - e.y, tg.x - e.x) + (spread || 0), 160, 0.16);
  }

  function shadowAt(e, ang, spd, frac) {
    spd = fs(spd);
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(boss_tgHp(e) * frac * D.dmg), r: 9 * FU.area * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: 2.0,
      friendly: false, color: spec().shadow, mtype: 'dark', cat: 'special',
      vis: G.VFX.forType('dark'), owner: e, slowPl: 2.2,
      onExpire(p) { explodeShadow(p.x, p.y); },
      onHitPl(p) { explodeShadow(p.x, p.y); }
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, 'dark');
    e.anim.play('Shoot');
  }

  /** Vida máxima del objetivo (el daño de los proyectiles es % de la vida del jugador). */
  function boss_tgHp(e) {
    const t = targetOf(e);
    return (t && t.maxHp) || 100;
  }

  function explodeShadow(x, y) {
    G.Hazards.add({
      kind: 'zone', x, y, r: fa(60), delay: fw(0.25),
      type: 'dark', color: spec().shadow, pct: pct(0.12), dmg: 1, boss: true
    });
  }

  function psyPillars(e, tg) {
    for (let i = 0; i < 3; i++) {
      const ox = i ? G.U.rand(-70, 70) : 0, oy = i ? G.U.rand(-55, 55) : 0;
      G.Hazards.add({
        kind: 'zone', x: tg.x + ox, y: tg.y + oy, r: fa(90),
        delay: fw(0.85) + i * 0.35 / FU.speed, type: 'psychic', color: spec().main,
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
        len: fa(420), w: fa(36), delay: fw(0.75),
        type: 'psychic', color: spec().flash, pct: pct(0.24), dmg: 1, boss: true
      });
    }
    e.anim.play('Charge', { speed: 0.9 });
  }

  function wave(e) {
    G.Hazards.add({
      kind: 'zone', x: e.x, y: e.y, r: fa(160), delay: fw(0.8),
      type: 'psychic', color: spec().main, pct: pct(0.20), dmg: 1, boss: true
    });
    e.anim.play('Attack', { speed: 1.1 });
  }

  function aeroJet(e, tg, spread) {
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x) + (spread || 0);
    const spd = 180;
    const col = spec().main;
    const shot = G.Projectiles.spawn({
      x: e.x, y: e.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      dmg: Math.round(tg.maxHp * 0.16 * D.dmg), r: 9 * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: 2.0,
      friendly: false, color: col, mtype: 'flying', cat: 'special',
      vis: G.VFX.forType('flying'), owner: e
    });
    if (G.Coop.isHost) G.Coop.enemyShot(shot, 'flying');
    e.anim.play('Shoot');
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

  function goldCut(e, tg) {
    const col = spec().main;
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    arcBeam(e.x, e.y, ang, 220, 70, fw(0.7), 0.18, col);
    e.anim.play('Attack');
    if (G.FX.slash) G.FX.slash(e.x, e.y - G.LIFT, ang, fa(90), 1.1, col, { pal: 'normal', melee: 'claw' });
    else G.FX.beam(e.x, e.y - G.LIFT, ang, fa(180), fa(28), col, G.VFX.forType('normal'));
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
      if (sp.kit === 'lugia') {
        const lake = (G.Tiles.ARENA_THEMES.lugia && G.Tiles.ARENA_THEMES.lugia.lake) || 3.6;
        const lakePx = lake * TS();
        const dx = m.x - e.x, dy = m.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < lakePx + 24) {
          const r = lakePx + 36;
          m.x = e.x + dx / d * r;
          m.y = e.y + dy / d * r;
        }
      }
      G.EnemyMgr.add(m);
      G.FX.ring(m.x, m.y, 6, 40, sp.main, 0.35, 3);
    }
  }

  function onDead(e) {
    if (!e || !e.finale || e.taoHandled || winArmed) return;
    const dragon = e.tao === 'reshiram' || e.tao === 'zekrom' ||
      (hasTao() && act !== 'fuse' && (e.dex === 643 || e.dex === 644));
    if (dragon) {
      if (!authority() || act === 'fuse') return;
      e.taoHandled = true;
      if (!e.tao) e.tao = e.dex === 644 ? 'zekrom' : 'reshiram';
      beginFusion(e);
      return;
    }
    if (e.shiny) shinyFinale = true;
    if (hasSuicuneEvt()) suiClear(e);
    if (hasDelibird()) delClear(e);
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
    const list = G.EnemyMgr.all().filter(o => (o.finale || (o.boss && o.dex === sp.dex)) && !o.dead && !o.summon);
    for (const e of list) {
      e.finale = true;
      const g = gatesOf(e);
      let want = 1;
      for (let i = 0; i < g.length; i++) {
        if (e.hp <= Math.floor(e.maxHp * g[i]) + 1) want = i + 2;
      }
      e.finalePhase = want;
      if (e.barrierT > 0) e.barrierT -= dt;
      const seen = e._seenPhase || 1;
      if (want > seen) {
        e._seenPhase = want;
        seenPhase = Math.max(seenPhase, want);
        const dragon = e.tao === 'reshiram' || e.tao === 'zekrom';
        const who = (e.tao && TAO[e.tao]) ? TAO[e.tao].name : bossName();
        G.Camera.kick(0.8);
        G.Game.flash(want === 3 ? sp.flash : sp.main, 0.35);
        if (want === 2) {
          if (!dragon) e.barrierT = 4;
          G.Spawner.say(hasSummit() ? 'Arceus invoca las Placas' : who + ' concentra su poder', 2.4, true);
        }
        if (want === 3 && !dragon) {
          musicName = sp.rage;
          if (hasRay()) startMegaCine(e);
          else G.Spawner.say(hasSummit() ? 'Arceus rompe el Primer Trazo' : who + ' pierde el control', 2.6, true);
        }
      }
    }
  }

  function onEvent(ev) {
    if (ev[0] === 'rb') begin(ev[1]);
    else if (ev[0] === 'rk') doSkip();
    else if (ev[0] === 'ru') beginFusionFromNet(ev[1]);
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
    if (t < T.PORT + 0.1) {
      ctx.fillStyle = rgba(sp.shadow, (G.U.clamp(t / 1.0, 0, 1) * 0.86).toFixed(3));
      ctx.fillRect(0, 0, w, h);
    }
    const a = G.U.clamp((t - T.TITLE + 0.25) / 0.45, 0, 1) * G.U.clamp((T.FLASH + 0.15 - t) / 0.35, 0, 1);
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
    if (hasLab() && ported) {
      const bars = G.LabFX.bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasLake() && ported) {
      const bars = G.SeaFX.bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasMoon() && ported) {
      const bars = G.CresseliaFX.bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasSuicuneEvt() && ported) {
      const bars = G.AuroraLakeFX.bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasDelibird() && ported && delFx() && delFx().bars) {          // delibird-gmax: letterbox del agente visual
      const bars = delFx().bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasSky() && ported) {
      const bars = G.SkyFX.bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasSummit() && ported) {
      const bars = G.GenesisFX.bars(t - T.PORT);
      if (bars > 0) {
        const bh = Math.round(h * 0.11);
        ctx.globalAlpha = bars;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
      }
    }
    if (hasTao() && ported && (taoPair || fuseActor)) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
      ctx.scale(G.Camera.scale, G.Camera.scale);
      G.Camera.apply(ctx);
      drawTaoScene(ctx);
      ctx.restore();
    }
    if (hasTao() && act === 'fuse' && t >= T.VEIL && t < T.ABSORB + 0.55) {
      const inn = G.U.clamp((t - T.VEIL) / 0.6, 0, 1);
      const out = t >= T.ABSORB ? 1 - G.U.clamp((t - T.ABSORB) / 0.55, 0, 1) : 1;
      const veil = Math.min(0.35, inn * 0.35) * out;
      if (veil > 0.01) {
        ctx.globalAlpha = veil;
        ctx.fillStyle = '#c8d4e8';
        ctx.fillRect(0, 0, w, h);
      }
    }
    if (canSkip && t > 1.2 && t < T.BACK) {
      ctx.globalAlpha = 0.55 + Math.sin(t * 4) * 0.2;
      ctx.font = G.font(700, 11);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#d8c8f0';
      const skipTxt = G.Touch.active ? 'Toca la pantalla para saltar' : 'Pulsa Espacio para saltar';
      ctx.fillText(G.T ? G.T(skipTxt) : skipTxt, w - 16, h - 14);
      G.Touch.addButton(0, 0, w, h, skip, 0);
    }
    ctx.restore();
  }

  function drawFight(ctx, w, h) {
    const finales = G.EnemyMgr.all().filter(o => o.finale && !o.dead);
    const e = finales.find(o => o.finalePhase >= 3) || finales[0];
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
    if (sp.kit === 'delibird-gmax' && e.giga && !(delFx() && delFx().drawVeil)) {   // velo rojo del G-Max (decoración; el aviso es la cuadrícula)
      const k = G.U.clamp(e.giga.t / 0.4, 0, 1) * G.U.clamp((e.giga.end + 0.3 - e.giga.t) / 0.4, 0, 1);
      ctx.fillStyle = `rgba(255,42,92,${((fxLv() >= 1 ? 0.3 : 0.15) * k).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    for (const b of finales) {
      if (b.taoAura) {
        const camA = G.Camera;
        const ax = (b.x - camA.left()) * camA.scale;
        const ay = (b.y - b.bodyH * 0.55 - camA.top()) * camA.scale;
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = b.taoAura === 'white' ? '#ffb199' : '#9ec4ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(ax, ay, 46 * camA.scale, 22 * camA.scale, 0, 0, 6.2832);
        ctx.stroke();
        ctx.restore();
      }
      if (b.deoForm && DEO_COL[b.deoForm] && !b.dead) {
        const camD = G.Camera;
        const dx = (b.x - camD.left()) * camD.scale, dy = (b.y - b.bodyH * 0.55 - camD.top()) * camD.scale;
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);
        ctx.save();
        ctx.globalAlpha = 0.28 + 0.14 * pulse;
        ctx.strokeStyle = DEO_COL[b.deoForm];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(dx, dy, (40 + 4 * pulse) * camD.scale, (62 + 5 * pulse) * camD.scale, 0, 0, 6.2832);
        ctx.stroke();
        ctx.globalAlpha = 0.5 + 0.3 * pulse;
        ctx.fillStyle = DEO_COL[b.deoForm];
        ctx.fillRect(dx - 3 * camD.scale, dy - 8 * camD.scale, 6 * camD.scale, 6 * camD.scale);
        ctx.restore();
      }
      if (!(b.barrierT > 0)) continue;
      const cam = G.Camera;
      const sx = (b.x - cam.left()) * cam.scale, sy = (b.y - b.bodyH * 0.4 - cam.top()) * cam.scale;
      const r = 38 + Math.sin(performance.now() / 90) * 3;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(performance.now() / 700);
      ctx.strokeStyle = sp.flash;
      ctx.globalAlpha = 0.55 + (b.barrierT / 4) * 0.3;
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

  /* Laboratório (Mewtwo), Santuário das Correntes (Lugia), Estratosfera, Lago da Lua e Círculo da Origem (Arceus): piso, objetos e luz vêm do G.*FX, na cena e na luta. */
  const fxOf = () => (hasLab() ? G.LabFX : hasLake() ? G.SeaFX : hasMoon() ? G.CresseliaFX : hasSuicuneEvt() ? G.AuroraLakeFX : hasSky() ? G.SkyFX : hasSummit() ? G.GenesisFX : hasDelibird() ? delFx() : null);
  const fxOn = () => { const f = fxOf(); return !!phase && !!f && ported && f.active; };
  function drawables() { return fxOn() ? fxOf().drawables() : []; }
  function drawFloor(ctx) {
    if (hasDelibird() && !fxOn()) { drawDelField(ctx); return; }     // delibird-gmax sin G.XmasPlazaFX: sólo el campo provisional
    if (!fxOn()) return;
    fxOf().drawFloor(ctx);
    if (hasMoon()) drawShrines(ctx);
    if (hasSuicuneEvt()) drawSuiField(ctx);
    if (hasDelibird()) drawDelField(ctx);
  }
  function drawLight(ctx, w, h) { if (fxOn()) fxOf().drawLight(ctx, w, h); }

  function drawAir(/* ctx */) {
    /* A coluna de luz também vai no overlay, com o resto da cine. */
  }

  function formSheet(form) {
    return !!(form && G.KYUREM_FORM && G.KYUREM_FORM[form] && G.KYUREM_FORM[form].a);
  }

  function setupEntryCine() {
    taoPair = [
      { dex: 643, dx: -200, anim: new G.Sprites.Animator(643, 1.15) },
      { dex: 644, dx: 200, anim: new G.Sprites.Animator(644, 1.15) }
    ];
    taoPair[0].anim.dir = 2;
    taoPair[1].anim.dir = 6;
    taoPair[0].anim.loop('Idle');
    taoPair[1].anim.loop('Idle');
    fuseActor = null;
  }

  function setupFuseCine() {
    taoPair = null;
    const dex = (fuseAt && fuseAt.dex) || (fusionForm === 'white' ? 643 : 644);
    const surv = new G.Sprites.Animator(dex, 1.15);
    surv.dir = 0;
    surv.loop('Idle');
    const base = new G.Sprites.Animator(646, 1.35);
    base.dir = 0;
    base.loop('Idle');
    const use = formSheet(fusionForm) ? fusionForm : '';
    const kyu = new G.Sprites.Animator(646, 1.35, false, use);
    kyu.dir = 0;
    kyu.loop('Idle');
    fuseActor = {
      surv, base, kyu, survScale: 1.15, survAlpha: 1, lift: LIFT0,
      aura: !use, morph: 0, drawScale: 1.35
    };
  }

  function taoMorph() {
    if (!T.MORPH) return ct >= T.FORM ? 1 : 0;
    if (ct >= T.FORM) return 1;
    if (ct < T.MORPH) return 0;
    return smooth((ct - T.MORPH) / Math.max(0.001, T.FORM - T.MORPH));
  }

  function quietAbsorb(o) {
    if (!o || o.dead) return;
    o.taoHandled = true;
    o.xp = 0;
    o.killDone = true;
    o.die();
    o.fade = 0.05;
  }

  function absorbDragons() {
    for (const o of G.EnemyMgr.all()) {
      if (o.dead || !o.finale) continue;
      if (o.tao === 'reshiram' || o.tao === 'zekrom' || o.dex === 643 || o.dex === 644) quietAbsorb(o);
    }
  }

  function beginFusion(dead) {
    if (act === 'fuse') return;
    const other = G.EnemyMgr.all().find(o => o !== dead && o.finale && !o.dead &&
      (o.tao === 'reshiram' || o.tao === 'zekrom' || o.dex === 643 || o.dex === 644));
    fusionForm = (other && dead && dead.tao === 'zekrom') ? 'white' : 'black';
    if (other) {
      fuseAt = { x: other.x, y: other.y, dex: other.dex === 644 ? 644 : 643, form: fusionForm };
      quietAbsorb(other);
    } else if (center) {
      fuseAt = { x: center.x, y: center.y, dex: 644, form: 'black' };
      fusionForm = 'black';
    }
    absorbDragons();
    act = 'fuse';
    phase = 'cine';
    ct = 0;
    T = T_UNOVA_FUSE;
    landed = false;
    if (G.Hazards && G.Hazards.clear) G.Hazards.clear();
    setupFuseCine();
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) {
      G.Coop.broadcast(['ru', { form: fusionForm, x: fuseAt.x, y: fuseAt.y, dex: fuseAt.dex }]);
    }
  }

  function beginFusionFromNet(data) {
    if (!data || act === 'fuse' || authority()) return;
    fusionForm = data.form === 'white' ? 'white' : 'black';
    fuseAt = { x: data.x, y: data.y, dex: data.dex || (fusionForm === 'white' ? 643 : 644), form: fusionForm };
    absorbDragons();
    act = 'fuse';
    phase = 'cine';
    ct = 0;
    T = T_UNOVA_FUSE;
    landed = false;
    ported = true;
    if (G.Hazards && G.Hazards.clear) G.Hazards.clear();
    setupFuseCine();
  }

  function spawnDuo() {
    const hp = Math.round(bossHp() * 0.75);
    const common = { behavior: 'ranged', hp, spd: 96, dmg: 18, xp: 0, shotDmg: 14, shotCd: 2.2, range: 260 };
    const a = makeFinale(Object.assign({ dex: 643, name: 'Reshiram' }, common), center.x - 120, center.y);
    const b = makeFinale(Object.assign({ dex: 644, name: 'Zekrom' }, common), center.x + 120, center.y);
    a.tao = 'reshiram'; a.gates = [0.50];
    b.tao = 'zekrom'; b.gates = [0.50];
    boss = a;
  }

  function spawnFusion() {
    const form = fusionForm === 'white' ? 'white' : 'black';
    const info = TAO[form];
    const e = makeFinale({
      dex: 646, name: info.name, behavior: 'ranged',
      hp: Math.round(bossHp()), spd: 96, dmg: 18, xp: 0,
      shotDmg: 14, shotCd: 2.2, range: 260
    }, (fuseAt && fuseAt.x) || center.x, (fuseAt && fuseAt.y) || center.y, rollFinaleShiny(646));
    e.name = info.name;
    e.tao = form;
    const use = formSheet(form) ? form : '';
    e.anim = new G.Sprites.Animator(646, e.anim.scale, !!e.shiny, use);
    if (!use) e.taoAura = form;
    e.finaleLock = 1.2;
    boss = e;
  }

  function dressTao() {
    if (!hasTao()) return;
    for (const e of G.EnemyMgr.all()) {
      if (e.dead || !e.finale) continue;
      if (e.dex === 643) { e.tao = 'reshiram'; e.gates = e.gates || [0.50]; e.name = 'Reshiram'; }
      else if (e.dex === 644) { e.tao = 'zekrom'; e.gates = e.gates || [0.50]; e.name = 'Zekrom'; }
      else if (e.dex === 646 && fusionForm) {
        e.tao = fusionForm;
        e.name = TAO[fusionForm].name;
        const use = formSheet(fusionForm) ? fusionForm : '';
        if (use && e.anim.form !== use) e.anim = new G.Sprites.Animator(646, e.anim.scale, !!e.shiny, use);
        if (!use) e.taoAura = fusionForm;
      }
    }
  }

  function beamAt(e, tg, type, color, len, w, pctN) {
    const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
    G.Hazards.add({
      kind: 'beam', x: e.x, y: e.y, angle: ang,
      len: sz(len), w: sz(w), delay: windMin(0.75),
      type, color, pct: pct(pctN), dmg: 1, boss: true
    });
  }

  function zoneAt(x, y, r, type, color, pctN, delay) {
    G.Hazards.add({
      kind: 'zone', x, y, r: sz(r), delay: windMin(delay),
      type, color, pct: pct(pctN), dmg: 1, boss: true
    });
  }

  function startTao(e, tg) {
    const ph = e.finalePhase;
    const n = e.finaleCycle;
    const role = e.tao;
    if (role === 'reshiram') {
      if (ph === 1) {
        if (n % 2 === 0) { beamAt(e, tg, 'fire', '#ffb199', 420, 34, 0.18); e.anim.play('Shoot', { speed: 1 }); }
        else { zoneAt(tg.x, tg.y, 80, 'fire', '#ff6a3c', 0.18, 0.8); e.anim.play('Attack', { speed: 1 }); }
        e.finaleCd = 2.8 * D.cd;
      } else {
        if (n % 2 === 0) {
          const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
          for (let i = 0; i < 2; i++) {
            G.Hazards.add({
              kind: 'beam', x: e.x, y: e.y, angle: ang + i * Math.PI / 2,
              len: sz(420), w: sz(34), delay: windMin(0.75),
              type: 'dragon', color: '#ffd0c0', pct: pct(0.22), dmg: 1, boss: true
            });
          }
          e.anim.play('Charge', { speed: 1 });
        } else {
          zoneAt(tg.x, tg.y, 120, 'fire', '#ff6a3c', 0.22, 0.8);
          e.anim.play('Attack', { speed: 1 });
        }
        e.finaleCd = 2.2 * D.cd;
      }
      return;
    }
    if (role === 'zekrom') {
      if (ph === 1) {
        if (n % 2 === 0) { zoneAt(tg.x, tg.y, 70, 'electric', '#9ec4ff', 0.18, 0.8); e.anim.play('Attack', { speed: 1 }); }
        else { beamAt(e, tg, 'electric', '#d0e4ff', 420, 34, 0.18); e.anim.play('Shoot', { speed: 1 }); }
        e.finaleCd = 2.8 * D.cd;
      } else {
        for (let i = -1; i <= 1; i++) zoneAt(tg.x + i * 70, tg.y, 70, 'electric', '#9ec4ff', 0.18, 0.7);
        beamAt(e, tg, 'dragon', '#6aa0ff', 420, 36, 0.22);
        e.anim.play('Shoot', { speed: 1 });
        e.finaleCd = 2.2 * D.cd;
      }
      return;
    }
    const accent = role === 'white' ? 'fire' : 'electric';
    const accentCol = role === 'white' ? '#ffb199' : '#9ec4ff';
    if (ph === 1) {
      beamAt(e, tg, 'ice', '#e8f4ff', 420, 36, 0.18);
      e.anim.play('Shoot', { speed: 1 });
      e.finaleCd = 3.2 * D.cd;
    } else if (ph === 2) {
      if (n % 2 === 0) beamAt(e, tg, accent, accentCol, 420, 36, 0.22);
      else zoneAt(tg.x, tg.y, 100, 'ice', '#e8f4ff', 0.22, 0.8);
      e.anim.play('Attack', { speed: 1 });
      e.finaleCd = 2.4 * D.cd;
    } else {
      const ang = Math.atan2(tg.y - e.y, tg.x - e.x);
      G.Hazards.add({
        kind: 'beam', x: e.x, y: e.y, angle: ang, len: sz(440), w: sz(40), delay: windMin(0.7),
        type: 'ice', color: '#e8f4ff', pct: pct(0.24), dmg: 1, boss: true
      });
      G.Hazards.add({
        kind: 'beam', x: e.x, y: e.y, angle: ang + Math.PI / 2, len: sz(440), w: sz(40), delay: windMin(0.7),
        type: accent, color: accentCol, pct: pct(0.24), dmg: 1, boss: true
      });
      if (n % 2 === 0) zoneAt(e.x, e.y, 170, 'ice', '#d8ecff', 0.24, 0.85);
      e.anim.play('Charge', { speed: 1 });
      e.finaleCd = 2.0 * D.cd;
    }
  }

  function tickTao(dt, at) {
    if (act === 'entry' && taoPair) {
      snapPlayers(spawnOffY());
      for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
      const L = taoPair[0], R = taoPair[1];
      const hit = who => who.anim.play('Attack', { speed: 1.1 });
      if (at(T.HIT1)) hit(L);
      if (at(T.HIT2)) hit(R);
      if (at(T.HIT3)) hit(L);
      if (at(T.HIT4)) hit(R);
      if (at(T.LOOK)) {
        L.anim.dir = 0; R.anim.dir = 0;
        L.anim.loop('Idle'); R.anim.loop('Idle');
      }
      if (at(T.ROAR)) {
        L.anim.dir = 0; R.anim.dir = 0;
        L.anim.play('Attack', { speed: 1, hold: true });
        R.anim.play('Attack', { speed: 1, hold: true });
        G.Audio.sfx('roar');
      }
      if (at(T.LAND)) land();
      L.anim.update(dt);
      R.anim.update(dt);
      return;
    }
    if (act !== 'fuse' || !fuseActor) return;
    snapPlayers(spawnOffY());
    for (const p of G.Game.everyone()) if (p.anim) p.anim.dir = 4;
    if (ct < T.DESC) fuseActor.lift = LIFT0;
    else if (ct >= T.LAND) fuseActor.lift = 0;
    else fuseActor.lift = LIFT0 * (1 - smooth((ct - T.DESC) / (T.LAND - T.DESC)));
    if (at(T.LAND)) {
      land();
      G.FX.burst((fuseAt && fuseAt.x) || center.x, (fuseAt && fuseAt.y) || center.y, '#ffffff', 24, 220);
    }
    const spotX = (fuseAt && fuseAt.x) || center.x;
    const spotY = (fuseAt && fuseAt.y) || center.y;
    if (ct >= T.ABSORB) {
      const u = smooth(G.U.clamp((ct - T.ABSORB) / 0.55, 0, 1));
      fuseActor.survScale = 1.15 * (1 - u);
      fuseActor.survAlpha = 1 - u;
      if (at(T.ABSORB)) {
        const col = fusionForm === 'white' ? '#ffb199' : '#9ec4ff';
        G.FX.burst(spotX, spotY - 20, col, 28, 200);
      }
    }
    const morph = taoMorph();
    fuseActor.morph = morph;
    const pulse = morph > 0 && morph < 1 ? Math.sin(morph * Math.PI) : 0;
    fuseActor.drawScale = 1.35 * (1 + 0.34 * pulse);
    if (at(T.MORPH)) {
      const col = fusionForm === 'white' ? '#ffb199' : '#9ec4ff';
      G.FX.ring(spotX, spotY, 12, 170, '#ffffff', 0.7, 5);
      G.FX.burst(spotX, spotY - 24, col, 36, 240);
      G.Camera.kick(0.8);
      G.Game.flash(fusionForm === 'white' ? '#fff4ee' : '#e8f0ff', 0.35);
    }
    if (at(T.ROAR)) {
      const roar = fuseActor.aura ? fuseActor.base : fuseActor.kyu;
      roar.play('Attack', { speed: 1, hold: true });
      G.Audio.sfx('roar');
    }
    fuseActor.surv.update(dt);
    fuseActor.base.update(dt);
    fuseActor.kyu.update(dt);
  }

  function drawTaoScene(ctx) {
    if (!center) return;
    if (act === 'entry' && taoPair) {
      for (const m of taoPair) {
        G.Sprites.drawShadow(ctx, m.dex, center.x + m.dx, center.y, m.anim.scale);
        m.anim.draw(ctx, center.x + m.dx, center.y);
      }
      return;
    }
    if (!fuseActor || !fuseAt) return;
    const sx = fuseAt.x, sy = fuseAt.y;
    if (fuseActor.survAlpha > 0.02 && fuseActor.survScale > 0.05) {
      ctx.save();
      ctx.globalAlpha = fuseActor.survAlpha;
      fuseActor.surv.scale = fuseActor.survScale;
      fuseActor.surv.draw(ctx, sx, sy);
      ctx.restore();
    }
    const ky = sy - fuseActor.lift;
    if (ct >= T.DESC) {
      const morph = fuseActor.morph || 0;
      const sc = fuseActor.drawScale || 1.35;
      const baseA = morph >= 0.45 ? 0 : 1 - smooth(Math.max(0, morph) / 0.45);
      const formA = morph <= 0.55 ? 0 : smooth((morph - 0.55) / 0.45);
      const flash = morph > 0 && morph < 1 ? Math.sin(morph * Math.PI) : 0;
      G.Sprites.drawShadow(ctx, 646, sx, sy, 1.35 * (1 - Math.min(1, fuseActor.lift / LIFT0)));
      const paint = (anim, alpha) => {
        if (!anim || alpha < 0.02) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        anim.scale = sc;
        anim.draw(ctx, sx, ky);
        ctx.restore();
      };
      if (fuseActor.aura) {
        ctx.save();
        ctx.globalAlpha = 0.22 + 0.45 * morph;
        ctx.fillStyle = fusionForm === 'white' ? '#ffb199' : '#9ec4ff';
        ctx.beginPath();
        ctx.ellipse(sx, ky - 32, 52 + 28 * morph, 26 + 14 * morph, 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
        paint(fuseActor.base, 1);
      } else if (morph >= 0.999) paint(fuseActor.kyu, 1);
      else {
        paint(fuseActor.base, baseA);
        if (flash > 0.04) {
          ctx.save();
          ctx.globalAlpha = 0.88 * flash;
          ctx.fillStyle = fusionForm === 'white' ? '#fff6ef' : '#f4f7ff';
          ctx.beginPath();
          ctx.ellipse(sx, ky - 36, 42 + 26 * flash, 56 + 22 * flash, 0, 0, 6.2832);
          ctx.fill();
          ctx.restore();
        }
        paint(fuseActor.kyu, formA);
      }
    }
  }

  /** Segundos que la cine puede durar antes de darse por trabada.
   *  Tiene que ser mayor que T.END: Mewtwo acaba en 21,2 s y Lugia en 32,1 s. */
  function cineLimit() {
    const end = (T && isFinite(T.END)) ? T.END : 8;
    return end + 4;
  }

  return {
    reset, noteDmg, update, cineTick, skip, cineLimit, drive, clampHit, onDead, onEvent, drawOverlay, drawAir, drawables, drawFloor, drawLight,
    get active() { return !!phase; },
    get cinematic() { return phase === 'cine'; },
    get music() {
      if (phase !== 'cine') return musicName;
      if (hasTao()) return ct < (act === 'fuse' ? T.LAND : T.LOOK) ? null : musicName;
      return ct < T.LAND ? null : musicName;
    },
    get arenaT() { return arenaT; },
    get bossName() { return bossName(); },
    summary() { return phase === 'fight' ? { time: arenaT, name: bossName() } : null; },
    wasShiny() { return !!shinyFinale; },
    dressFinale,
    /** Dev: salta a t s da cine (global) e a congela ali; sem argumento solta. */
    debugSeek(t) {
      if (phase !== 'cine') return;
      if (t == null) { dbgHold = null; return; }
      if (!ported && t >= T.PORT) port();
      dbgHold = t; ct = t;
    },
    /** Dev: `v` fuerza el vencedor de Hoenn (0 Rayquaza · 1 Deoxys). */
    debugStart(v) { if (!phase && authority() && G.Game && G.Game.player) start(v); },
    /** Evento semanal: entrada do jefe do evento pelo kit. Só host/autoridade. Ex.: G.RegionBoss.startEvent('cresselia'). */
    startEvent(kind) {
      if (!EVENT_SPECS[kind] || phase || !authority() || !(G.Game && G.Game.player)) return false;
      evt = kind;
      start();
      return true;
    },
    get variant() { return pick; }
  };
})();
