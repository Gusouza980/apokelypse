/* ============ rift-boss.js — IA, intro y ataques de lendarios de fenda únicos ============
 * Cooperativo: solo el host ejecuta drive(). Los peligros (Hazards) se replican
 * y cada ordenador hiere solo a su Pokémon. El reloj de 150 s no corre durante
 * la cinemática (rift.js arenaTick sale antes de sumar arena.t).
 */
G.RiftBoss = (() => {
  const ARTICUNO = 144;
  const ZAPDOS = 145;
  const MOLTRES = 146;
  const MEW = 151;
  const CELEBI = 251;
  const ENTEI = 244;
  const RAIKOU = 243;
  const SUICUNE = 245;
  const HOOH = 250;
  const KYOGRE = 382;
  const GROUDON = 383;
  const REGIROCK = 377;
  const REGICE = 378;
  const REGISTEEL = 379;
  /** Relógio da entrada do Mew (ver o bloco MEW mais abaixo). */
  const MEW_T = {
    NOTE: 2.2, FREEZE: 3.0, FREEZE_END: 4.5, SPARK: 4.1, ORB: 5.5, SIL: 6.3, SHUT: 7.1, GONE: 7.8,
    BEHIND: 8.5, LOOK: 9.3, MIRROR: 10.4, MIRROR_END: 11.6,
    DASH: 12.1, DASH_END: 17.9,
    COPIES: 18.5, GESTURE: 19.1, SIDE_OFF: 22.2, MERGE: 22.5,
    EYES: 23.4, WAVE: 24.0, WAVE_END: 27.4, OPEN: 28.0, TAIL: 28.3, GLOW: 28.6, GLOW_END: 29.8,
    FRAME: 30.1, END: 31.6
  };
  /** Abanico: círculo, líneas que se abren siguiendo al jugador, pausa y ráfaga.
   *  La mira se congela antes de que las líneas terminen de abrirse: esa pausa
   *  es la ventana para salir por el lado. */
  const MEW_FAN_CIRCLE = 0.32;
  const MEW_FAN_TRACK = 0.5;
  const MEW_FAN_SPREAD = 0.72;
  const MEW_FAN_TURN = 2.6;
  const MEW_FAN_GAP = 0.045;
  const MEW_FAN_LIFE = 0.18;
  const MEW_FAN_HIT_W = 12;
  const MEW_FAN_PAD = 16;
  /** Pilares 2×2 e cristais fixos. Cada cristal tem linha aberta e linha coberta. */
  const MEW_PILLARS = [[-5, -2], [3, -2], [-5, 2], [3, 2]];
  const MEW_CRYSTALS = [[-8, -1], [8, -1], [-7, -6], [7, -6], [-7, 6], [7, 6]];
  const MEW_SHARD_RAISE = 0.3;
  const MEW_SHARD_TRACK = 0.64;
  const MEW_SHARD_HOLD = 0.52;
  const MEW_SHARD_FLY = 0.3;
  const MEW_SHARD_W = 14;
  const MEW_FEINT_SPLIT = 0.42;
  const MEW_FEINT_LUNGES = 3;
  const MEW_FEINT_WARN = 0.14;
  const MEW_FEINT_LUNGE = 0.11;
  const MEW_FEINT_CHAIN = 0.3;
  const MEW_FEINT_R = 30;
  const MEW_RING_TEL = 0.88;
  const MEW_RING_EXP = 1.18;
  const MEW_RING_PAUSE = 0.3;
  const MEW_RING_HALF = 0.42;
  const MEW_RING_THICK = 36;
  const MEW_RING_R0 = 20;
  /** Ruptura: Mew va al centro, la luz cae y una onda radial se corta
   *  en pilares y cristales grandes. La cobertura que protegió al jugador
   *  se rompe solo después, para la pasada siguiente. */
  const MEW_RIFT_CHARGE = 3.15;
  const MEW_RIFT_WAVE = 1.02;
  const MEW_RIFT_GAP = 2.05;
  const MEW_RIFT_THICK = 44;
  const MEW_RIFT_WAVES = 2;
  const MEW_RIFT_CR = 28;
  const MEW_RIFT_PAD = 6;
  /** Pilares 2×2 en tiles respecto al centro de la arena (cobertura). */
  const ZAPDOS_PILLARS = [[-6, -3], [6, -3], [-5, 5], [5, 5]];
  const SHOCK_N = 15;
  const SHOCK_WIND = 1.8;
  const SKY_SPOTS = [
    [-4.2, -1.6], [3.6, -2.4], [-1.2, 2.8], [5.1, 1.4],
    [-5.4, 2.2], [1.8, -5.2], [0.4, 5.4], [-2.6, -4.1]
  ];
  /** Pilares 2×2 da cratera (canto noroeste do bloco, tiles locais). */
  const MOLTRES_PILLARS = [[-6, -2], [5, -2], [-2, -6], [-2, 5]];
  const ARTICUNO_PILLARS = [[-6, -3], [6, -3], [-5, 5], [5, 5]];
  /** Pilares 2×2 da clareira do Celebi (canto noroeste, tiles locais). */
  const CELEBI_PILLARS = [[-6, -3], [6, -3], [-5, 5], [5, 5]];
  const ARTIC_GUST_SPREAD = 0.68;
  const ARTIC_GUST_TURN = 1.05;
  const ARTIC_TORNADO_HOME = [
    { x: -200, y: -20, rx: 52, ry: 36, w: 0.72 },
    { x: -48, y: -162, rx: 44, ry: 36, w: -0.58 },
    { x: 188, y: 96, rx: 54, ry: 34, w: 0.64 }
  ];
  const ARTIC_STAKE_WARN = 1.9;
  const ARTIC_STAKE_DOT = 0.42;
  const ARTIC_STAKE_BIG = 0.22;
  const ARTIC_STAKE_TICK = 0.06;

  let intro = null; // { dex, t, dur, done, fired }
  let celebiKept = null;
  let strikes = [];
  let veil = 0;
  let freezeVeil = 0;
  let introFlash = 0;
  let rayKick = 0;
  let riftHum = false;

  const authority = () => !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);
  const tile = () => G.Tiles.T * G.Sprites.PX;
  const arenaOf = () => (G.Rift && G.Rift.arena) || null;
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const boltFrame = () => (performance.now() / 1000 * 16) | 0;

  function spec(dex) { return G.RiftBosses ? G.RiftBosses.byDex(dex) : null; }
  function pillarTiles() { return ZAPDOS_PILLARS; }
  function moltresPillars() { return MOLTRES_PILLARS; }
  function articunoPillars() { return ARTICUNO_PILLARS; }
  function mewPillars() { return MEW_PILLARS; }
  function mewCrystals() { return MEW_CRYSTALS; }
  function celebiPillars() { return CELEBI_PILLARS; }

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

  /** ¿Pie del jugador fuera de los surcos de alta tensión de la arena Zapdos? (píxeles mundo) */
  function isZapdosDry(wx, wy) {
    const a = G.World && G.World.arena;
    if (!a || !a.th || a.th.layout !== 'zapdos' || !G.ZapdosFX) return true;
    const ts = tile();
    const lx = (wx - (a.tx * ts + ts / 2)) / ts;
    const ly = (wy - (a.ty * ts + ts / 2)) / ts;
    return !G.ZapdosFX.dangerAt(lx, ly);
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
    const pl = G.Game && G.Game.player;
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    const e = bossEnt();
    if (e) { e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; }
    if (intro && intro.dex === KYOGRE && intro.baseScale != null) { const e1 = bossEnt(); if (e1 && e1.anim) e1.anim.scale = intro.baseScale; }
    if (intro && intro.dex === LATIOS) {
      const e2 = entByDex(LATIAS);
      if (e2) { e2.cineHide = false; e2.cineXform = null; e2.cineOwnAnim = false; e2.riftCine = false; e2.jumpLift = 0; }
      if (e) e.jumpLift = 0;
    }
    intro = null;
    strikes = [];
    veil = 0;
    freezeVeil = 0;
    introFlash = 0;
    if (G.Camera && G.Camera.zoom !== 1 && G.Camera.setZoom) G.Camera.setZoom(1);
    riftHum = false;
    if (G.Audio && G.Audio.mewAir) G.Audio.mewAir(-1, -1, 0);
    if (G.Audio && G.Audio.celebiAir) G.Audio.celebiAir(-1, -1, 0);
    if (G.Audio && G.Audio.enteiAir) G.Audio.enteiAir(-1, -1, 0);
    if (G.Audio && G.Audio.raikouAir) G.Audio.raikouAir(-1, -1, 0);
    if (G.Audio && G.Audio.suicuneAir) G.Audio.suicuneAir(-1, -1, 0);
    if (G.Audio && G.Audio.hoohAir) G.Audio.hoohAir(-1, -1, 0);
    if (G.Audio && G.Audio.kyogreAir) G.Audio.kyogreAir(-1, -1, -1, 0);
    if (G.Audio && G.Audio.groudonAir) G.Audio.groudonAir(-1, -1, -1, 0);
    if (G.Audio && G.Audio.regirockAir) G.Audio.regirockAir(-1, -1, -1, 0);
    if (G.Audio && G.Audio.regiceAir) G.Audio.regiceAir(-1, -1, -1);
    if (G.Audio && G.Audio.registeelAir) G.Audio.registeelAir(-1, -1, -1);
    if (G.Audio && G.Audio.latiAir) G.Audio.latiAir(-1, -1, -1);
    if (G.Audio && G.Audio.moltresAir) G.Audio.moltresAir(-1, -1, 0);
    if (G.Audio && G.Audio.zapdosAir) G.Audio.zapdosAir(-1, -1, 0);
    if (G.Audio && G.Audio.articunoAir) G.Audio.articunoAir(-1, -1, 0);
    if (intro && intro.dex === HOOH && intro.baseScale != null) { const e0 = bossEnt(); if (e0 && e0.anim) e0.anim.scale = intro.baseScale; }
    celebiKept = null;
    jrCache = null;
    if (G.Audio && G.Audio.jirachiAir) G.Audio.jirachiAir(-1, -1, -1, -1);
    xrCache = null;
    if (G.Audio && G.Audio.xerneasAir) G.Audio.xerneasAir(-1, -1, -1, -1);
    yvCache = null; yvA = null; yvR = null;
    if (G.Audio && G.Audio.yveltalAir) G.Audio.yveltalAir(-1, -1, -1, -1, -1, -1);
    dgCache = null; dgClk = null; dgA = null; dgR = null;
    if (G.Audio && G.Audio.dialgaAir) G.Audio.dialgaAir(-1, -1, -1, -1, -1);
    pkCache = null; pkA = null; pkR = null;
    if (G.Audio && G.Audio.palkiaAir) G.Audio.palkiaAir(-1, -1, -1);
    rxCache = null; rxAn = null; rxBase = 1;
    if (G.Audio && G.Audio.regigigasAir) G.Audio.regigigasAir(-1, -1, -1, 0);
    gtCache = null; gtAn = null; gtBase = 1; gtDim = null; gtShards = null;
    if (G.Audio && G.Audio.giratinaAir) G.Audio.giratinaAir(-1, -1, -1, 0);
    { const pl0 = G.Game && G.Game.player; if (pl0) pl0.cineNoShadow = false; }
  }

  /** Cinemática de entrada antes del combate (Zapdos). En todos los clientes. */
  function startIntro(arena) {
    if (!arena || (arena.dex !== ARTICUNO && arena.dex !== ZAPDOS && arena.dex !== MOLTRES && arena.dex !== MEW && arena.dex !== CELEBI && arena.dex !== ENTEI && arena.dex !== RAIKOU && arena.dex !== SUICUNE && arena.dex !== HOOH && arena.dex !== KYOGRE && arena.dex !== GROUDON && arena.dex !== REGIROCK && arena.dex !== REGICE && arena.dex !== REGISTEEL && arena.dex !== LATIOS && arena.dex !== JIRACHI && arena.dex !== XERNEAS && arena.dex !== YVELTAL && arena.dex !== DIALGA && arena.dex !== PALKIA && arena.dex !== REGIGIGAS && arena.dex !== GIRATINA)) return;
    const sp = spec(arena.dex);
    let dur;
    if (arena.dex === ZAPDOS) dur = ZAPDOS_T.END;
    else if (arena.dex === HOOH) dur = HOOH_T.END;
    else if (arena.dex === MOLTRES) dur = MOLTRES_T.END;
    else if (arena.dex === SUICUNE) dur = SUICUNE_T.END;
    else if (arena.dex === KYOGRE) dur = KYOGRE_T.END;
    else if (arena.dex === GROUDON) dur = GROUDON_T.END;
    else if (arena.dex === REGIROCK) dur = REGIROCK_T.END;
    else if (arena.dex === REGICE) dur = REGICE_T.END;
    else if (arena.dex === REGISTEEL) dur = REGISTEEL_T.END;
    else if (arena.dex === LATIOS) dur = LATI_T.END;
    else if (arena.dex === JIRACHI) dur = JR_T.END;
    else if (arena.dex === XERNEAS) dur = XR_T.END;
    else if (arena.dex === YVELTAL) dur = YV_T.END;
    else if (arena.dex === DIALGA) dur = DG_T.END;
    else if (arena.dex === PALKIA) dur = PK_T.END;
    else if (arena.dex === REGIGIGAS) dur = RX_T.END;
    else if (arena.dex === GIRATINA) dur = GT_T.END;
    else if (arena.dex === RAIKOU) dur = RAIKOU_T.END;
    else if (arena.dex === ENTEI) dur = ENTEI_T.END;
    else if (arena.dex === CELEBI) dur = CELEBI_T.END;
    else if (arena.dex === MEW) dur = MEW_T.END;
    else if (arena.dex === ARTICUNO) {
      dur = ARTIC_T.END;
    } else {
      const dark = (sp && sp.intro && sp.intro.darkSec) || 2.4;
      const descend = (sp && sp.intro && sp.intro.descendSec) || 5.5;
      dur = dark + descend + 1.2;
    }
    intro = { dex: arena.dex, t: 0, dur, done: false, fired: {} };
    strikes = [];
    introFlash = 0;
    freezeVeil = 0;
    arena.cineT = 0;
    if (arena.dex === ZAPDOS) {
      arena.cine = 'zapdos';
      arena._zapDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([ZAPDOS], 8000, !!arena.shiny, ['Idle', 'Charge', 'Attack']);
      if (G.ZapdosFX) zapdosFloorOf();
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === MOLTRES) {
      arena.cine = 'moltres';
      arena._moltDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([MOLTRES], 8000, !!arena.shiny, ['Idle', 'Charge', 'Attack']);
      if (G.MoltresFX) moltresFloorOf();
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === HOOH) {
      arena.cine = 'hooh';
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([HOOH], 8000, !!arena.shiny, ['Idle', 'Charge', 'Attack']);
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === KYOGRE) {
      arena.cine = 'kyogre';
      arena._kyogreDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([KYOGRE], 8000, !!arena.shiny, ['Idle', 'Attack', 'Charge']);
      if (G.KyogreFX) warmSteps([kyPlanOf, kyFloorOf]);
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === GROUDON) {
      arena.cine = 'groudon';
      arena._groudonDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([GROUDON], 8000, !!arena.shiny, ['Idle', 'Attack', 'Charge']);
      if (G.GroudonFX) warmSteps([gdPlanOf, gdFloorOf].concat(G.GroudonFX.bgSteps(tile())));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === REGIROCK) {
      arena.cine = 'regirock';
      arena._regirockDraw = null;
      rgLSt = -1;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([REGIROCK], 8000, !!arena.shiny, ['Idle', 'Attack', 'Charge']);
      if (G.RegirockFX) warmSteps([rgPlanOf].concat(G.RegirockFX.floorSteps(tile()), G.RegirockFX.bgSteps(tile())));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === REGICE) {
      arena.cine = 'regice';
      arena._regiceDraw = null;
      rcCryT = -1;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([REGICE], 8000, !!arena.shiny, ['Idle', 'Attack', 'Charge']);
      if (G.RegiceFX) warmSteps([].concat(G.RegiceFX.floorSteps(tile()), G.RegiceFX.bgSteps(tile())));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === REGISTEEL) {
      arena.cine = 'registeel';
      arena._registeelDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([REGISTEEL], 8000, !!arena.shiny, ['Idle', 'Attack', 'Charge']);
      if (G.RegisteelFX) warmSteps([].concat(G.RegisteelFX.floorSteps(tile()), G.RegisteelFX.bgSteps(tile())));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === YVELTAL) {
      arena.cine = 'yveltal';
      arena._yvDraw = null;
      yvCache = null; yvA = null; yvR = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([YVELTAL], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      if (G.YveltalFX) warmSteps([].concat(G.YveltalFX.floorSteps(), G.YveltalFX.bgSteps()));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === DIALGA) {
      arena.cine = 'dialga';
      arena._dgDraw = null;
      dgCache = null; dgClk = null; dgA = null; dgR = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([DIALGA], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      if (G.DialgaFX) warmSteps([].concat(G.DialgaFX.sceneSteps(), G.DialgaFX.streamSteps()));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === PALKIA) {
      arena.cine = 'palkia';
      arena._pkDraw = null;
      pkCache = null; pkA = null; pkR = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([PALKIA], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      if (G.PalkiaFX) warmSteps([].concat(G.PalkiaFX.sceneSteps(), G.PalkiaFX.landSteps()));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === REGIGIGAS) {
      arena.cine = 'regigigas';
      arena._rxDraw = null;
      rxCache = null; rxAn = null; rxBase = 1; rxSpinTab = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([REGIGIGAS], 8000, !!arena.shiny, ['Idle', 'Walk', 'Attack']);
      if (G.RegigigasFX) warmSteps(G.RegigigasFX.sceneSteps());
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === GIRATINA) {
      arena.cine = 'giratina';
      arena._gtDraw = null;
      gtCache = null; gtAn = null; gtBase = 1; gtDim = null; gtShards = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([GIRATINA], 8000, !!arena.shiny, ['Idle', 'Walk', 'Attack']);
      if (G.GiratinaFX) warmSteps(G.GiratinaFX.sceneSteps());
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === XERNEAS) {
      arena.cine = 'xerneas';
      arena._xrDraw = null;
      xrCache = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([XERNEAS], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      if (G.XerneasFX) warmSteps([].concat(G.XerneasFX.floorSteps(), G.XerneasFX.bgSteps()));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === JIRACHI) {
      arena.cine = 'jirachi';
      arena._jrDraw = null;
      jrCache = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([JIRACHI], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      if (G.JirachiFX) warmSteps([].concat(G.JirachiFX.floorSteps(), G.JirachiFX.bgSteps()));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === LATIOS) {
      arena.cine = 'lati';
      arena._latiDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([LATIOS, LATIAS], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      if (G.LatiFX) warmSteps([].concat(G.LatiFX.floorSteps(), G.LatiFX.bgSteps()));
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === SUICUNE) {
      arena.cine = 'suicune';
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([SUICUNE], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === RAIKOU) {
      arena.cine = 'raikou';
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([RAIKOU], 8000, !!arena.shiny, ['Idle', 'Charge', 'Attack']);
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === ENTEI) {
      arena.cine = 'entei';
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([ENTEI], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Attack']);
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === CELEBI) {
      celebiKept = null;
      celebiFloorCache = null;
      arena.cine = 'celebi';
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([CELEBI], 8000, !!arena.shiny, ['Idle', 'Charge']);
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === MEW) {
      arena.cine = 'mew';
      arena._mewT0 = 0;
      arena._mewDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([MEW], 8000, !!arena.shiny, ['Idle', 'Walk', 'Charge', 'Shoot']);
      if (G.MewFX) { mewFloor(); mewPlan(); }
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
      return;
    }
    if (arena.dex === ARTICUNO) {
      arena.cine = 'articuno';
      arena._articDraw = null;
      if (G.Sprites && G.Sprites.preload) G.Sprites.preload([ARTICUNO], 8000, !!arena.shiny, ['Idle', 'Charge', 'Attack']);
      warmSteps(articSteps());
      const pl = G.Game && G.Game.player;
      if (pl) { pl.cineDir = 4; pl.cineAnim = 'Idle'; }
    }
  }

  function introActive() { return !!(intro && !intro.done); }

  function updateIntro(dt, arena) {
    if (!intro || intro.done || !arena) return;
    intro.t += dt;
    arena.cineT = intro.t;
    if (intro.dex === CELEBI) { updateCelebiIntro(dt, arena); return; }
    if (intro.dex === MEW) { updateMewIntro(dt, arena); return; }
    if (intro.dex === ENTEI) { updateEnteiIntro(dt, arena); return; }
    if (intro.dex === RAIKOU) { updateRaikouIntro(dt, arena); return; }
    if (intro.dex === SUICUNE) { updateSuicuneIntro(dt, arena); return; }
    if (intro.dex === KYOGRE) { updateKyogreIntro(dt, arena); return; }
    if (intro.dex === GROUDON) { updateGroudonIntro(dt, arena); return; }
    if (intro.dex === REGIROCK) { updateRegirockIntro(dt, arena); return; }
    if (intro.dex === REGICE) { updateRegiceIntro(dt, arena); return; }
    if (intro.dex === REGISTEEL) { updateRegisteelIntro(dt, arena); return; }
    if (intro.dex === LATIOS) { updateLatiIntro(dt, arena); return; }
    if (intro.dex === JIRACHI) { updateJirachiIntro(dt, arena); return; }
    if (intro.dex === XERNEAS) { updateXerneasIntro(dt, arena); return; }
    if (intro.dex === YVELTAL) { updateYveltalIntro(dt, arena); return; }
    if (intro.dex === DIALGA) { updateDialgaIntro(dt, arena); return; }
    if (intro.dex === PALKIA) { updatePalkiaIntro(dt, arena); return; }
    if (intro.dex === REGIGIGAS) { updateRegigigasIntro(dt, arena); return; }
    if (intro.dex === GIRATINA) { updateGiratinaIntro(dt, arena); return; }
    if (intro.dex === HOOH) { updateHoohIntro(dt, arena); return; }
    if (intro.dex === MOLTRES) { updateMoltresIntro(dt, arena); return; }
    if (intro.dex === ZAPDOS) { updateZapdosIntro(dt, arena); return; }
    if (intro.dex === ARTICUNO) { updateArticunoIntro(dt, arena); return; }
  }

  /** Oscurece la arena. Lo llama rift.js cada frame, también fuera de la cine. */
  function tickAtmosphere(dt) {
    const a = arenaOf();
    let target = 0;
    let freezeTarget = 0;
    if (a && a.dex === ZAPDOS && !a.pvp) {
      target = 0; // o céu e a escuridão são desenhados por drawZapdosOverlay
    } else if (a && a.dex === MOLTRES && !a.pvp) {
      target = 0.22;
    } else if (a && a.dex === MEW && !a.pvp && !(intro && !intro.done)) {
      const h = mewRiftHazard();
      if (h) {
        const tail = h.delay + h.end - h.t;
        if (h.t < MEW_RIFT_CHARGE) target = 0.72;
        else if (tail < 0.45) target = 0.16;
        else target = 0.5;
      }
    }
    const rush = target > veil + 0.05 ? 4.4 : 2.2;
    const k = 1 - Math.exp(-Math.max(0, dt) * rush);
    veil += (target - veil) * k;
    freezeVeil += (freezeTarget - freezeVeil) * k;
    if (veil < 0.012) veil = 0;
    if (freezeVeil < 0.012) freezeVeil = 0;
    introFlash = Math.max(0, introFlash - dt * 4.5);
    mewRiftAtmosphere();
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

  function holdFace(e, pl, anim, spd) {
    const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
    e.anim.dir = G.Sprites.dirFromAngle(ang);
    e.anim.loop(anim, spd || 1);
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
    z.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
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
    if (e.riftBossDex === ENTEI || e.riftBossDex === RAIKOU || e.riftBossDex === SUICUNE || e.riftBossDex === HOOH || e.riftBossDex === KYOGRE || e.riftBossDex === GROUDON || e.riftBossDex === REGIROCK || e.riftBossDex === REGICE || e.riftBossDex === REGISTEEL || e.riftBossDex === LATIOS || e.riftBossDex === LATIAS || e.riftBossDex === JIRACHI || e.riftBossDex === XERNEAS || e.riftBossDex === YVELTAL || e.riftBossDex === DIALGA || e.riftBossDex === PALKIA || e.riftBossDex === REGIGIGAS || e.riftBossDex === GIRATINA) {
      if (introActive() && (intro.dex === XERNEAS || intro.dex === YVELTAL || intro.dex === DIALGA || intro.dex === PALKIA || intro.dex === REGIGIGAS || intro.dex === GIRATINA || intro.dex === JIRACHI || intro.dex === LATIOS || intro.dex === ENTEI || intro.dex === RAIKOU || intro.dex === SUICUNE || intro.dex === HOOH || intro.dex === KYOGRE || intro.dex === GROUDON || intro.dex === REGIROCK || intro.dex === REGICE || intro.dex === REGISTEEL)) {
        e.riftCine = true;
        e.touchCd = 0.6;
        e.cineOwnAnim = true;
        e.flying = false;
        return;
      }
      e.flying = false;
      e.riftCine = false;
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      return false;
    }
    if (e.riftBossDex === CELEBI) {
      if (introActive() && intro.dex === CELEBI) {
        e.riftCine = true;
        e.touchCd = 0.6;
        e.cineOwnAnim = true;
        return;
      }
      e.flying = false;
      e.riftCine = false;
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      return false;
    }
    if (e.riftBossDex === MEW) {
      if (introActive() && intro.dex === MEW) {
        e.riftCine = true;
        e.touchCd = 0.6;
        return;
      }
      e.riftCine = false;
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      driveMew(e, dt, pl);
      return;
    }
    if (e.riftBossDex === MOLTRES) {
      if (introActive() && intro.dex === MOLTRES) {
        e.riftCine = true;
        e.touchCd = 0.6;
        e.cineOwnAnim = true;
        return;
      }
      if (e.cineOwnAnim || e.cineHide || e.cineXform) { e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; }
      driveMoltres(e, dt, pl);
      return;
    }
    if (e.riftBossDex === ARTICUNO) { driveArticuno(e, dt, pl); return; }
    if (e.riftBossDex !== ZAPDOS) return;
    if (introActive() && intro.dex === ZAPDOS) {
      e.riftCine = true;
      e.touchCd = 0.6;
      e.cineOwnAnim = true;
      return;
    }
    if (e.cineOwnAnim || e.cineHide || e.cineXform) { e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; }
    if (!pl) { e.anim.loop('Idle'); return; }
    e.riftCine = false;
    if (e.zap) { tickCast(e, dt, pl); return; }
    if (e.legendLock > 0) {
      hover(e, dt, pl, 0.4);
      if ((e.zapCd || 0) < 0.7) e.zapCd = 0.7;
      return;
    }
    if (e.zapCd == null) e.zapCd = 1.35;
    e.zapCd -= dt * (1 + ((e.legendPhase || 1) - 1) * 0.15) * (G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1);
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
    if (pl && !isZapdosDry(pl.x, pl.y)) zapHurt(pl, h.pct);
  }

  /** true = este peligro no usa el golpe genérico. */
  function tickVis(h, dt) {
    if (!h || !h.vis) return false;
    if (h.vis.indexOf('mew-') === 0) return tickMewVis(h, dt);
    if (h.vis.indexOf('ice-') === 0) return tickArtic(h, dt);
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
    if (h.vis.indexOf('mew-') === 0) return drawMewGround(ctx, h);
    if (h.vis.indexOf('ice-') === 0) return drawArticGround(ctx, h);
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

  /** Alta tensão: os sulcos da plataforma se carregam; a zona amarela é a que eletrocuta. */
  function drawWaterGlow(ctx, h) {
    const strike = h.w || 2.15;
    const charge = G.U.clamp((h.t - 0.2) / Math.max(0.4, strike - 0.2), 0, 1);
    if (charge <= 0) return;
    const fade = h.t > strike ? Math.max(0.35, 1 - (h.t - strike) / 1.2) : 1;
    const a = arenaOf();
    if (!a || !G.ZapdosFX) return;
    const F = zapdosFloorOf(), now = performance.now() / 1000;
    const flick = 0.75 + 0.25 * Math.sin(now * 22);
    G.ZapdosFX.drawZone(ctx, F, a.x, a.y, charge * 0.5 * flick * fade);
    G.ZapdosFX.glowPass(ctx, F, a.x, a.y, charge * fade * (0.6 + 0.4 * flick));
  }

  function drawAir(ctx) {
    if (intro && !intro.done && intro.dex === ENTEI) drawEnteiAir(ctx);
    if (intro && !intro.done && intro.dex === RAIKOU) drawRaikouAir(ctx);
    if (intro && !intro.done && intro.dex === SUICUNE) drawSuicuneAir(ctx);
    drawKyogreAir(ctx);
    drawGroudonAir(ctx);
    drawRegirockAir(ctx);
    drawRegiceAir(ctx);
    drawRegisteelAir(ctx);
    drawLatiAir(ctx);
    drawJirachiAir(ctx);
    drawXerneasAir(ctx);
    drawYveltalAir(ctx);
    drawDialgaAir(ctx);
    drawPalkiaAir(ctx);
    drawRegigigasAir(ctx);
    drawGiratinaAir(ctx);
    if (intro && !intro.done && intro.dex === HOOH) drawHoohAir(ctx);
    if (intro && !intro.done && intro.dex === MOLTRES) drawMoltresAir(ctx);
    if (intro && !intro.done && intro.dex === ZAPDOS) drawZapdosAir(ctx);
    drawArticunoAir(ctx);
    if (intro && !intro.done && intro.dex === CELEBI) drawCelebiAir(ctx);
    drawMewAir(ctx);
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
    const list = G.Hazards ? G.Hazards.all() : null;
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
      else if (h.vis === 'zap-water') drawWaterSparks(ctx, h);
      else if (h.vis === 'molt-ray' && h.hit) drawMoltRay(ctx, h, frame);
      else if (h.vis === 'molt-tornado' && h.t >= h.delay) G.VFX.drawFireTornado(ctx, h.x, h.y, h.t, 1);
      else if (h.vis === 'molt-fissure' && h.t >= h.delay) drawFissureFire(ctx, h, frame);
      else if (h.vis === 'molt-feather' && h.t >= h.delay && h._px != null) {
        G.VFX.drawFireFeather(ctx, h._px, h._py, h._ang || h.angle, h.t, 1);
      }
      else if (h.vis === 'molt-burn') drawMoltFlames(ctx, h, frame);
      else if (h.vis === 'ice-gust' && h.t >= h.delay) drawIceGustAir(ctx, h);
      else if (h.vis === 'ice-barrage' && h.t >= h.delay) drawIceBarrageAir(ctx, h);
      else if (h.vis === 'ice-tornado') drawIceTornadoAir(ctx, h);
      else if (h.vis === 'ice-stake') drawIceStakeAir(ctx, h);
      else if (h.vis === 'mew-fan') drawMewFanAir(ctx, h);
      else if (h.vis === 'mew-shard') drawMewShardAir(ctx, h);
      else if (h.vis === 'mew-feint') drawMewFeintAir(ctx, h);
      else if (h.vis === 'mew-rift') drawMewRiftAir(ctx, h);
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

  function drawWaterSparks(ctx, h) {
    const strike = h.w || 2.15;
    let k = 0;
    if (h.t > 0.55 && h.t < strike) k = 0.35 + 0.4 * G.U.clamp((h.t - 0.55) / (strike - 0.55), 0, 1);
    else if (h.t >= strike && h.t < h.delay) k = 1;
    const a = arenaOf();
    if (!k || !a || !G.ZapdosFX) return;
    G.ZapdosFX.drawSparks(ctx, a.x, a.y, tile(), performance.now() / 1000, k);
  }

  /** ¿Se puede saltar la cinemática de entrada? Solo quien manda (solo/anfitrión); en red avisa al resto. */
  function canSkipIntro() {
    return !!(intro && !intro.done && !intro.skipped && authority() && intro.t > 1.2 && intro.t < intro.dur - 0.5);
  }

  /** Salta a la cinemática final: el último fotograma corre con intro.seeked (sin sonidos repetidos) y la luta empieza. */
  function skipIntro(fromNet) {
    if (!intro || intro.done || intro.skipped) return;
    if (!fromNet) {
      if (!canSkipIntro()) return;
      if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['rs']);
    }
    intro.skipped = true;
    debugSeek(intro.dur);
  }

  function drawSkipHint(ctx, w, h) {
    if (!canSkipIntro()) return;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(performance.now() / 250) * 0.2;
    ctx.font = G.font(700, 11);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8eef8';
    const txt = G.Touch.active ? 'Toca la pantalla para saltar' : 'Pulsa Espacio para saltar';
    ctx.fillText(G.T ? G.T(txt) : txt, w - 16, h - 14);
    ctx.restore();
    G.Touch.addButton(0, 0, w, h, () => skipIntro(false), 0);
  }

  function drawOverlay(ctx, w, h) {
    drawOverlayBase(ctx, w, h);
    drawSkipHint(ctx, w, h);
  }

  function drawOverlayBase(ctx, w, h) {
    if (intro && !intro.done && intro.dex === ENTEI) { drawEnteiOverlay(ctx, w, h); return; }
    if (intro && !intro.done && intro.dex === RAIKOU) { drawRaikouOverlay(ctx, w, h); return; }
    if (intro && !intro.done && intro.dex === SUICUNE) { drawSuicuneOverlay(ctx, w, h); return; }
    if (intro && intro.dex === KYOGRE && arenaOf() && arenaOf().dex === KYOGRE) { drawKyogreOverlay(ctx, w, h); return; }
    if (intro && intro.dex === GROUDON && arenaOf() && arenaOf().dex === GROUDON) { drawGroudonOverlay(ctx, w, h); return; }
    if (intro && intro.dex === REGIROCK && arenaOf() && arenaOf().dex === REGIROCK) { drawRegirockOverlay(ctx, w, h); return; }
    if (intro && intro.dex === REGICE && arenaOf() && arenaOf().dex === REGICE) { drawRegiceOverlay(ctx, w, h); return; }
    if (intro && intro.dex === REGISTEEL && arenaOf() && arenaOf().dex === REGISTEEL) { drawRegisteelOverlay(ctx, w, h); return; }
    if (intro && intro.dex === LATIOS && arenaOf() && arenaOf().dex === LATIOS) { drawLatiOverlay(ctx, w, h); return; }
    if (intro && intro.dex === JIRACHI && arenaOf() && arenaOf().dex === JIRACHI) { drawJirachiOverlay(ctx, w, h); return; }
    if (intro && intro.dex === XERNEAS && arenaOf() && arenaOf().dex === XERNEAS) { drawXerneasOverlay(ctx, w, h); return; }
    if (intro && intro.dex === YVELTAL && arenaOf() && arenaOf().dex === YVELTAL) { drawYveltalOverlay(ctx, w, h); return; }
    if (intro && intro.dex === DIALGA && arenaOf() && arenaOf().dex === DIALGA) { drawDialgaOverlay(ctx, w, h); return; }
    if (intro && intro.dex === PALKIA && arenaOf() && arenaOf().dex === PALKIA) { drawPalkiaOverlay(ctx, w, h); return; }
    if (intro && intro.dex === REGIGIGAS && arenaOf() && arenaOf().dex === REGIGIGAS) { drawRegigigasOverlay(ctx, w, h); return; }
    if (intro && intro.dex === GIRATINA && arenaOf() && arenaOf().dex === GIRATINA) { drawGiratinaOverlay(ctx, w, h); return; }
    if (intro && !intro.done && intro.dex === HOOH) { drawHoohOverlay(ctx, w, h); return; }
    if (intro && !intro.done && intro.dex === MOLTRES) { drawMoltresOverlay(ctx, w, h); return; }
    if (intro && intro.dex === ARTICUNO && G.ArticunoFX && arenaOf() && arenaOf().dex === ARTICUNO) { drawArticunoOverlay(ctx, w, h); return; }
    if (intro && intro.dex === ZAPDOS && G.ZapdosFX && arenaOf() && arenaOf().dex === ZAPDOS) { drawZapdosOverlay(ctx, w, h); return; }
    if (intro && !intro.done && intro.dex === CELEBI) { drawCelebiOverlay(ctx, w, h); return; }
    const a = arenaOf();
    if (a && a.dex === MEW && !a.pvp) { drawMewOverlay(ctx, w, h); return; }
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
    e.moltCd -= dt * (1 + ((e.legendPhase || 1) - 1) * 0.15) * (G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1);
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
    z.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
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

  function iceHurt(pl, pct) { zapHurt(pl, pct); }

  function angDelta(a, b) {
    const T = Math.PI * 2;
    const d = (b - a) % T;                         // O(1): con Infinity el while no acababa
    return d > Math.PI ? d - T : d < -Math.PI ? d + T : d;
  }
  function angStep(a, b, dt, rate) {
    const d = angDelta(a, b);
    const step = Math.max(-rate * dt, Math.min(rate * dt, d));
    return a + step;
  }

  function hitsArticRock(x, y) {
    if (G.World.isWall(x, y)) return true;
    const a = arenaOf();
    if (!a) return false;
    const ts = tile();
    for (const [px, py] of ARTICUNO_PILLARS) {
      const cx = a.x + (px + 0.5) * ts, cy = a.y + (py + 0.5) * ts;
      if (Math.hypot(x - cx, y - cy) < ts * 1.35) return true;
    }
    const max = (a.r - 0.8) * ts;
    if (Math.hypot(x - a.x, y - a.y) > max) return true;
    return false;
  }

  function articClip(ox, oy, ang) {
    const max = tile() * 11.2;
    const c = Math.cos(ang), s = Math.sin(ang);
    let prev = 18;
    for (let d = 28; d <= max; d += 8) {
      if (hitsArticRock(ox + c * d, oy + s * d)) return prev;
      prev = d;
    }
    return max;
  }

  function articReachCone(ox, oy, baseAng) {
    const n = 36;
    const lens = new Array(n);
    for (let i = 0; i < n; i++) {
      const lane = (i / (n - 1)) * 2 - 1;
      lens[i] = articClip(ox, oy, baseAng + lane * ARTIC_GUST_SPREAD);
    }
    return (a) => {
      let u = (a - baseAng) / (ARTIC_GUST_SPREAD * 2) + 0.5;
      u = Math.max(0, Math.min(1, u));
      const f = u * (n - 1);
      const i = Math.min(n - 2, f | 0);
      return lens[i] + (lens[i + 1] - lens[i]) * (f - i);
    };
  }

  function articRingReach(ox, oy) {
    const n = 48;
    const lens = new Array(n);
    for (let i = 0; i < n; i++) lens[i] = articClip(ox, oy, (i / n) * Math.PI * 2 - Math.PI);
    return (a) => {
      let u = (a + Math.PI) / (Math.PI * 2);
      u = u - Math.floor(u);
      const f = u * n;
      const i = Math.min(n - 1, f | 0);
      const j = (i + 1) % n;
      return lens[i] + (lens[j] - lens[i]) * (f - i);
    };
  }

  function articSectorOf(wx, wy) {
    const a = arenaOf();
    if (!a) return 0;
    const dx = wx - a.x, dy = wy - a.y;
    if (dx >= 0 && dy < 0) return 0;
    if (dx >= 0) return 1;
    if (dy < 0) return 2;
    return 3;
  }

  function stakeState(h, now) {
    const seed0 = (h._seed | 0) || 14411;
    let seed = seed0;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const warnFast = h._fast ? 1.45 : 1;
    const warnDur = ARTIC_STAKE_WARN / warnFast;
    let staked = [];
    let warn = -1;
    const erupts = [];
    const clears = [];
    let sink = null;
    function mark(t, fresh) {
      const has = (id) => staked.includes(id);
      if (staked.length >= 3) {
        const fourth = [0, 1, 2, 3].find(id => !has(id));
        const pool = staked.filter(id => id !== fresh);
        const kill = pick(pool.length ? pool : staked.slice());
        staked = staked.filter(id => id !== kill);
        sink = { id: kill, t0: t };
        clears.push({ id: kill, t });
        warn = fourth;
      } else {
        const choices = [0, 1, 2, 3].filter(id => !has(id));
        warn = pick(choices);
      }
    }
    mark(0, -1);
    let t = 0;
    while (t + warnDur <= now + 1e-4) {
      t += warnDur;
      const fresh = warn;
      erupts.push({ id: fresh, t });
      if (!staked.includes(fresh)) staked.push(fresh);
      warn = -1;
      mark(t, fresh);
    }
    return {
      staked: staked.slice(),
      warn,
      warnU: warn < 0 ? 0 : Math.max(0, Math.min(1, (now - t) / warnDur)),
      sink: sink && now - sink.t0 < 0.42 ? sink : null,
      erupts,
      clears,
      phaseT: t
    };
  }

  function syncArticHazards(e) {
    if (!e.artic || !G.Hazards) return;
    for (const h of G.Hazards.all()) {
      if (!h.vis || h.vis.indexOf('ice-') !== 0 || h._boss !== e.id) continue;
      if (h.vis === 'ice-gust' || h.vis === 'ice-barrage') {
        h.x = e.x;
        h.y = e.y - (h.vis === 'ice-gust' ? 58 : 70);
        if (h.vis === 'ice-gust' && h._ang != null) h.angle = h._ang;
      }
    }
  }

  function driveArticuno(e, dt, pl) {
    if (!pl) { e.anim.loop('Idle'); return; }
    e.touchCd = 0.5;
    if (introActive()) {
      e.riftCine = true;
      e.touchCd = 0.6;
      e.cineOwnAnim = true;
      return;
    }
    if (e.cineOwnAnim || e.cineHide || e.cineXform) { e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; }
    e.riftCine = false;
    if (e.artic) { tickArticCast(e, dt, pl); return; }
    if (e.legendLock > 0) {
      hover(e, dt, pl, 0.4);
      if ((e.articCd || 0) < 0.7) e.articCd = 0.7;
      return;
    }
    if (e.articCd == null) e.articCd = 1.35;
    e.articCd -= dt * (1 + ((e.legendPhase || 1) - 1) * 0.15) * (G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1);
    hover(e, dt, pl, e.legendPhase >= 3 ? 1.12 : 1);
    if (e.articCd <= 0) beginArticCast(e, pl);
  }

  function beginArticCast(e, pl) {
    const pool = G.RiftBosses.attacksForPhase(ARTICUNO, e.legendPhase || 1);
    if (!pool.length || !G.Hazards) return;
    let id = pool[(Math.random() * pool.length) | 0].id;
    if (pool.length > 1 && id === e.articLast && Math.random() < 0.7) {
      id = pool[(Math.random() * pool.length) | 0].id;
    }
    e.articLast = id;
    const a = arenaOf();
    if (id === 'cierre-helado') id = 'estacas';
    if (id === 'rajada') {
      const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
      G.Hazards.add({
        kind: 'beam', vis: 'ice-gust', x: e.x, y: e.y - 58, angle: ang, w: ARTIC_GUST_SPREAD,
        delay: 0.45, end: 3.6, dmg: 1, pct: power(e, 0.14), type: 'ice', color: '#d5e8f4',
        _boss: e.id, _ang: ang, len: tile() * 11.2
      });
      e.artic = { id, t: 0, dur: 4.1 };
    } else if (id === 'estilhacos') {
      G.Hazards.add({
        kind: 'zone', vis: 'ice-barrage', x: e.x, y: e.y - 70, r: tile() * 11.2,
        delay: 0.2, end: 3.4, dmg: 1, pct: power(e, 0.12), type: 'ice', color: '#bff3ff',
        _boss: e.id
      });
      e.artic = { id, t: 0, dur: 3.7 };
    } else if (id === 'tornados') {
      const c = a || { x: e.x, y: e.y };
      G.Hazards.add({
        kind: 'zone', vis: 'ice-tornado', x: c.x, y: c.y, r: tile() * 10,
        delay: 0.35, end: 4.2, dmg: 1, pct: power(e, 0.1), type: 'ice', color: '#9fe7ff',
        _boss: e.id
      });
      e.artic = { id, t: 0, dur: 4.6 };
    } else if (id === 'estacas') {
      const c = a || { x: e.x, y: e.y, tx: 0, ty: 0 };
      const fast = (e.legendPhase || 1) >= 3;
      G.Hazards.add({
        kind: 'zone', vis: 'ice-stake', x: c.x, y: c.y, r: tile() * 10,
        delay: 1.2, end: 5.5, dmg: 1, pct: power(e, fast ? 0.24 : 0.2), type: 'ice', color: '#3aa8c8',
        _boss: e.id, _seed: (c.tx * 31 + c.ty * 17 + 144) | 0, _fast: fast ? 1 : 0
      });
      e.artic = { id, t: 0, dur: fast ? 6.8 : 5.6 };
    }
  }

  function tickArticCast(e, dt, pl) {
    const z = e.artic;
    z.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
    syncArticHazards(e);
    if (z.id === 'rajada') {
      const grow = Math.min(1, z.t / 0.45);
      const want = Math.atan2(pl.y - (e.y - 58), pl.x - e.x);
      for (const h of G.Hazards.all()) {
        if (h.vis === 'ice-gust' && h._boss === e.id) {
          h._ang = h._ang == null ? want : angStep(h._ang, want, dt, ARTIC_GUST_TURN);
          h.angle = h._ang;
        }
      }
      holdFace(e, pl, z.t < 0.45 ? 'Charge' : 'Attack', 0.42);
    } else if (z.id === 'estilhacos') holdFace(e, pl, z.t < 0.2 ? 'Charge' : 'Attack', 0.48);
    else if (z.id === 'tornados') holdFace(e, pl, 'Charge', 0.4);
    else if (z.id === 'estacas') holdFace(e, pl, z.t < 1.2 ? 'Charge' : 'Attack', 0.36);
    if (z.t >= z.dur) {
      e.artic = null;
      const ph = e.legendPhase || 1;
      e.articCd = ph >= 3 ? 1.05 : ph === 2 ? 1.45 : 1.9;
    }
  }

  function articTornadoAt(h, i, t) {
    const ts = tile();
    const home = ARTIC_TORNADO_HOME[i];
    const spin = i === 1 ? -1 : 1;
    const delay = i * 0.28;
    const launch = Math.max(0, Math.min(1, (t - delay) / 0.95));
    const ease = launch * launch * (3 - 2 * launch);
    const ang = t * home.w + i * 1.7;
    const tx = h.x + home.x * (ts / 32), ty = h.y + home.y * (ts / 32);
    const fx = h.x + Math.cos(ang) * home.rx * (ts / 32);
    const fy = h.y - 16 * (ts / 32) + Math.sin(ang) * home.ry * (ts / 32);
    return {
      x: tx + (fx - tx) * ease,
      y: ty + (fy - ty) * ease,
      range: 118,
      spin,
      power: Math.max(0, Math.min(1, (t - delay) / 0.35)),
      scale: 0.94 + i * 0.07
    };
  }

  function tickArtic(h, dt) {
    if (h.vis === 'ice-gust') { tickIceGust(h, dt || 0); return true; }
    if (h.vis === 'ice-barrage') { tickIceBarrage(h, dt || 0); return true; }
    if (h.vis === 'ice-tornado') { tickIceTornadoTriple(h, dt || 0); return true; }
    if (h.vis === 'ice-stake') { tickIceStake(h, dt || 0); return true; }
    return true;
  }

  function tickIceGust(h, dt) {
    if (h.t < h.delay) return;
    const pl = victim();
    if (!pl) return;
    const ang = h._ang != null ? h._ang : h.angle;
    const grow = Math.min(1, (h.t - h.delay) / 0.45);
    const reach = articReachCone(h.x, h.y, ang);
    const max = h.len || tile() * 11.2;
    const dx = pl.x - h.x, dy = pl.y - h.y;
    const dist = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const lane = (a - ang) / (ARTIC_GUST_SPREAD * 2) + 0.5;
    if (lane < 0 || lane > 1) return;
    const len = Math.min(max * grow, reach(ang));
    if (dist > len + (pl.r || 10)) return;
    if (h._next == null) h._next = h.delay;
    if (h.t >= h._next) {
      iceHurt(pl, h.pct * (0.09 / 0.35));
      h._next = h.t + 0.35;
    }
  }

  function tickIceBarrage(h, dt) {
    if (h.t < h.delay) return;
    const pl = victim();
    if (!pl) return;
    const gap = 0.048;
    const speed = 340;
    const reach = articRingReach(h.x, h.y);
    const gold = Math.PI * (3 - Math.sqrt(5));
    const i = Math.floor(h.t / gap);
    const age = h.t - i * gap;
    const ang = i * gold;
    const frac = (i * 0.618033988) % 1;
    const spd = speed * (0.86 + frac * 0.28);
    const len = Math.max(36, reach(ang));
    const dist = Math.min(spd * age, len);
    const sx = h.x + Math.cos(ang) * dist;
    const sy = h.y + Math.sin(ang) * dist;
    const body = 22 + (pl.r || 8);
    if (G.U.dist2(sx, sy, pl.x, pl.y) > body * body) return;
    if (h._last === i) return;
    h._last = i;
    iceHurt(pl, h.pct);
    if (dist >= len - 4 && G.Camera) G.Camera.kick(0.25);
  }

  function tickIceTornadoTriple(h, dt) {
    if (h.t < h.delay) return;
    const pl = victim();
    if (!pl) return;
    const ts = dt || 0;
    const storms = [0, 1, 2].map(i => articTornadoAt(h, i, h.t - h.delay));
    for (const n of storms) {
      if (n.power < 0.35) continue;
      const dx = n.x - pl.x, dy = n.y - pl.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > n.range) continue;
      const u = 1 - d / n.range;
      const pull = (160 + u * 460) * ts;
      pl.x += (dx / d) * pull;
      pl.y += (dy / d) * pull;
      G.World.collide(pl);
      if (d < 52) {
        pl.x += (-dy / d) * n.spin * 110 * ts;
        pl.y += (dx / d) * n.spin * 110 * ts;
        G.World.collide(pl);
      }
      if (d < 40) {
        if (h._next == null) h._next = h.delay;
        if (h.t >= h._next) {
          iceHurt(pl, h.pct * (0.08 / 0.5));
          h._next = h.t + 0.5;
        }
      }
    }
    pl._riftPull = 0.22;
  }

  function tickIceStake(h, dt) {
    const pl = victim();
    if (!pl) return;
    const now = h.t;
    const state = stakeState(h, now);
    const here = articSectorOf(pl.x, pl.y);
    for (const e of state.erupts) {
      if (e.t > (h._phase || 0) && e.t <= now && here === e.id) {
        h._phase = e.t;
        iceHurt(pl, h.pct);
        if (G.Camera) G.Camera.kick(0.5);
      }
    }
    if (state.staked.includes(here)) {
      h._dot = (h._dot || 0) - (dt || 0);
      if (h._dot <= 0) {
        iceHurt(pl, h.pct * (0.06 / 0.2));
        h._dot = ARTIC_STAKE_DOT / (h._fast ? 1.35 : 1);
      }
    } else h._dot = Math.min(h._dot || 0.2, 0.2);
    if (now >= h.delay && !h._boom) {
      h._boom = 1;
      if (G.Audio) G.Audio.sfx('boss');
    }
  }

  function drawIceGustAir(ctx, h) {
    if (!G.VFX) return;
    const grow = Math.min(1, (h.t - h.delay) / 0.45);
    const ang = h._ang != null ? h._ang : h.angle;
    const reach = articReachCone(h.x, h.y, ang);
    const max = h.len || tile() * 11.2;
    G.VFX.drawBlizzardCone(ctx, h.x, h.y, ang, h.t, {
      spread: ARTIC_GUST_SPREAD * (0.35 + grow * 0.65),
      reach(a) { return Math.max(20, reach(a) * grow); },
      max,
      count: 700,
      speed: 340
    });
  }

  function drawIceBarrageAir(ctx, h) {
    if (!G.VFX) return;
    const reach = articRingReach(h.x, h.y);
    const max = h.r || tile() * 11.2;
    G.VFX.drawIceBarrage(ctx, h.x, h.y, h.t, {
      gap: 0.048,
      speed: 340,
      max,
      reach,
      sortY: h.y
    });
  }

  function drawIceTornadoAir(ctx, h) {
    if (!G.VFX || h.t < h.delay) return;
    const t = h.t - h.delay;
    for (let i = 0; i < 3; i++) {
      const n = articTornadoAt(h, i, t);
      G.VFX.drawIceTornado(ctx, n.x, n.y, h.t + n.spin, {
        spin: n.spin, power: n.power, scale: n.scale
      });
    }
  }

  function drawIceStakeAir(ctx, h) {
    if (!G.VFX) return;
    const a = arenaOf();
    if (!a) return;
    const ts = tile();
    const state = stakeState(h, h.t);
    const now = h.t;
    for (let ly = -10; ly <= 10; ly++) for (let lx = -10; lx <= 10; lx++) {
      const cx = a.x + lx * ts, cy = a.y + ly * ts;
      const id = articSectorOf(cx, cy);
      let grow = 0;
      if (state.staked.includes(id)) {
        let born = 0;
        for (const e of state.erupts) if (e.id === id && e.t <= now) born = e.t;
        grow = Math.min(1, (now - born) / 0.26);
      } else if (state.sink && state.sink.id === id) {
        grow = Math.max(0, 1 - (now - state.sink.t0) / 0.42);
      }
      if (grow <= 0.02) continue;
      for (let n = 0; n < 2; n++) {
        const ox = n === 0 ? -8 : 7, oy = n === 0 ? -5 : 6;
        const hash = Math.sin(lx * 12.9898 + ly * 78.233 + n * 3.1) * 43758.5453;
        const height = (14 + (hash - Math.floor(hash)) * 14) * grow;
        G.VFX.drawIceStake(ctx, cx + ox, cy + oy, height, 1);
      }
    }
  }

  function drawArticGround(ctx, h) {
    if (h.vis !== 'ice-stake') return true;
    const a = arenaOf();
    if (!a) return true;
    const ts = tile();
    const state = stakeState(h, h.t);
    ctx.save();
    for (let ly = -10; ly <= 10; ly++) for (let lx = -10; lx <= 10; lx++) {
      const cx = a.x + lx * ts, cy = a.y + ly * ts;
      const id = articSectorOf(cx, cy);
      const warned = id === state.warn;
      const live = state.staked.includes(id);
      let eruptAge = 99;
      if (live) {
        for (const e of state.erupts) if (e.id === id) eruptAge = Math.min(eruptAge, h.t - e.t);
      }
      if (!warned && !live) continue;
      if (warned) {
        const pulse = 0.5 + 0.5 * Math.sin(h.t * 9);
        ctx.globalAlpha = 0.42 + pulse * 0.2;
        ctx.fillStyle = '#1f7ea3';
      } else if (eruptAge < 0.16) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#2f8aa8';
      }
      ctx.fillRect(cx - ts / 2, cy - ts / 2, ts, ts);
    }
    const R = a.r * ts * 0.96;
    ctx.strokeStyle = 'rgba(232, 248, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(a.x - R, a.y);
    ctx.lineTo(a.x + R, a.y);
    ctx.moveTo(a.x, a.y - R);
    ctx.lineTo(a.x, a.y + R);
    ctx.stroke();
    ctx.restore();
    return true;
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

  function mewFanAimEnd() { return MEW_FAN_CIRCLE + MEW_FAN_TRACK; }

  function mewFanHold(h) { return h.len > 0 ? h.len : 0.78; }

  /** Carriles de -1 a 1. El del centro queda en 0: quedarse quieto o huir de frente pega. */
  function mewFanLanes(n, mirror) {
    const m = mirror < 0 ? -1 : 1;
    if (n <= 1) return [0];
    const lanes = [];
    for (let i = 0; i < n; i++) lanes.push(((i / (n - 1)) * 2 - 1) * m);
    let bi = 0;
    for (let i = 1; i < n; i++) if (Math.abs(lanes[i]) < Math.abs(lanes[bi])) bi = i;
    lanes[bi] = 0;
    return lanes;
  }

  function mewFanSpread(h) {
    if (h.t <= MEW_FAN_CIRCLE) return 0;
    if (h.t >= h.delay) return 1;
    return mewSmooth((h.t - MEW_FAN_CIRCLE) / Math.max(0.05, h.delay - MEW_FAN_CIRCLE));
  }

  function mewFanFireAt(h, i) {
    return h.delay + mewFanHold(h) + i * MEW_FAN_GAP;
  }

  function mewHurt(pl, pct) {
    if (!pl || pl.dead) return;
    const now = performance.now();
    if (pl._mewAt && now - pl._mewAt < 320) return;
    pl._mewAt = now;
    pl.invuln = 0;
    pl.hurt(Math.max(1, pl.maxHp * (pct || 0.14)), null, true);
  }

  function aimMewFan(h, dt) {
    const e = bossEnt();
    const pl = victim();
    if (e && h.t < h.delay) { h.x = e.x; h.y = e.y; }
    if (h.t >= mewFanAimEnd()) return;
    if (authority() && e && e.mewAim != null) {
      h.angle = e.mewAim;
      return;
    }
    if (!pl || !e) return;
    const want = Math.atan2(pl.y - e.y, pl.x - e.x);
    h.angle = angStep(h.angle == null ? want : h.angle, want, dt, MEW_FAN_TURN);
  }

  function lockMewFan(h) {
    h._locked = 1;
    const n = Math.max(1, h.r | 0);
    const span = Math.abs(h.w) || 0.7;
    const lanes = mewFanLanes(n, h.w < 0 ? -1 : 1);
    const order = lanes.map((lane, i) => i);
    order.sort((a, b) => Math.abs(lanes[a]) - Math.abs(lanes[b]) || a - b);
    h._beams = order.map(i => {
      const ang = h.angle + lanes[i] * (span / 2);
      return { ang, len: clipRay(h.x, h.y, ang), sfx: false };
    });
    if (G.FX) G.FX.ring(h.x, h.y, 6, 42, '#ffc4e6', 0.34, 2);
    if (G.Audio) G.Audio.sfx('pulse');
  }

  function tickMewVis(h, dt) {
    if (!h || !h.vis || h.vis.indexOf('mew-') !== 0) return false;
    if (h.vis === 'mew-rift') return tickMewRiftVis(h, dt);
    if (h.vis === 'mew-shard') return tickMewShardVis(h, dt);
    if (h.vis === 'mew-feint') return tickMewFeintVis(h);
    if (h.vis === 'mew-ring') return tickMewRingVis(h);
    if (h.vis !== 'mew-fan') return false;
    if (!h._locked) {
      if (h.t >= h.delay) {
        aimMewFan(h, dt);
        lockMewFan(h);
      } else {
        aimMewFan(h, dt);
        if (G.FX && h.t > 0.08) {
          h._pxT = (h._pxT || 0) + dt;
          if (h._pxT > 0.1) {
            h._pxT = 0;
            const a = Math.random() * 6.2832;
            const rad = 20 + mewFanSpread(h) * 10;
            G.FX.px(h.x + Math.cos(a) * rad, h.y + Math.sin(a) * rad * 0.62, '#ffb0e0', {
              vx: Math.cos(a) * 10, vy: -18 - Math.random() * 14,
              life: 0.38, size: 1, grav: 12, drag: 0.4
            });
          }
        }
        return true;
      }
    }
    const pl = victim();
    const beams = h._beams || [];
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      const at = mewFanFireAt(h, i);
      if (h.t < at) continue;
      if (!b.sfx) {
        b.sfx = true;
        if (G.Audio) G.Audio.sfx('shot', { kind: 'beam', type: 'psychic' });
        if (G.FX) {
          const x1 = h.x + Math.cos(b.ang) * b.len;
          const y1 = h.y + Math.sin(b.ang) * b.len;
          G.FX.burst(x1, y1 - 4, '#ffd0ee', 5, 70);
        }
        if (i === 0 && G.Camera) G.Camera.kick(0.22);
      }
      if (!h._hurt && pl && h.t < at + 0.12 && G.Hazards.inside(
        { kind: 'beam', x: h.x, y: h.y, angle: b.ang, len: b.len, w: MEW_FAN_HIT_W },
        pl.x, pl.y, pl.r || 10)) {
        h._hurt = true;
        mewHurt(pl, h.pct);
      }
    }
    return true;
  }

  function mewFanSpecs(h) {
    if (h._beams) return h._beams.map(b => ({ ang: b.ang, len: b.len }));
    const n = Math.max(1, h.r | 0);
    const span = Math.abs(h.w) || 0.7;
    const spread = mewFanSpread(h);
    if (spread <= 0.02) return [];
    const lanes = mewFanLanes(n, h.w < 0 ? -1 : 1);
    return lanes.map(lane => {
      const ang = h.angle + lane * (span / 2) * spread;
      const full = clipRay(h.x, h.y, ang);
      return { ang, len: full * (0.18 + 0.82 * spread) };
    });
  }

  function drawMewLane(ctx, x, y, ang, len, fillA, strokeA, hot) {
    const drawLen = len - MEW_FAN_PAD;
    if (drawLen < 8 || fillA <= 0.02) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = hot ? '#ffd6ee' : '#ff7eb8';
    ctx.globalAlpha = fillA;
    ctx.fillRect(MEW_FAN_PAD, -MEW_FAN_HIT_W / 2, drawLen, MEW_FAN_HIT_W);
    ctx.globalAlpha = Math.min(1, fillA + 0.35);
    ctx.fillStyle = hot ? '#fff' : '#ffd0ea';
    ctx.fillRect(MEW_FAN_PAD, -1.5, drawLen, 3);
    if (strokeA > 0) {
      ctx.globalAlpha = strokeA;
      ctx.strokeStyle = '#fff4fb';
      ctx.lineWidth = 1.25;
      ctx.setLineDash(hot ? [] : [5, 4]);
      ctx.strokeRect(MEW_FAN_PAD + 0.5, -MEW_FAN_HIT_W / 2, drawLen, MEW_FAN_HIT_W);
    }
    ctx.restore();
  }

  function drawMewGround(ctx, h) {
    if (!h || !h.vis || h.vis.indexOf('mew-') !== 0) return false;
    if (h.vis === 'mew-rift') return drawMewRiftGround(ctx, h);
    if (h.vis === 'mew-shard') return drawMewShardGround(ctx, h);
    if (h.vis === 'mew-feint') return drawMewFeintGround(ctx, h);
    if (h.vis === 'mew-ring') return drawMewRingGround(ctx, h);
    if (h.vis !== 'mew-fan') return false;
    const fire0 = h.delay + mewFanHold(h);
    const circleK = h.t < fire0 ? 1 : Math.max(0, 1 - (h.t - fire0) / 0.22);
    if (circleK > 0.03) {
      const grow = mewSmooth(Math.min(1, h.t / MEW_FAN_CIRCLE));
      const pulse = 0.86 + 0.14 * Math.sin(h.t * (h._locked ? 11 : 5.5));
      const rx = (16 + grow * 20) * pulse;
      const ry = rx * 0.62;
      ctx.save();
      ctx.globalAlpha = (0.22 + grow * 0.16) * circleK;
      ctx.fillStyle = '#ff8ec8';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 3, rx, ry, 0, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = (0.75 + grow * 0.2) * circleK;
      ctx.strokeStyle = '#ffe6f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 3, rx, ry, 0, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
    }
    const specs = mewFanSpecs(h);
    if (!specs.length) return true;
    const untilShot = fire0 - h.t;
    let blink = 1;
    if (h.t >= mewFanAimEnd() && untilShot > 0) {
      const urgent = G.U.clamp(1 - untilShot / 0.38, 0, 1);
      const wob = 0.5 + 0.5 * Math.sin(h.t * (10 + urgent * 22));
      blink = 0.62 + 0.38 * (urgent > 0 ? wob : 0.85);
    }
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const at = h._beams ? mewFanFireAt(h, i) : 1e9;
      const age = h.t - at;
      const hot = age >= 0 && age < MEW_FAN_LIFE;
      const settled = h.t >= mewFanAimEnd();
      let fill = settled ? 0.28 : 0.12 + mewFanSpread(h) * 0.12;
      let stroke = settled ? 0.9 : 0.45 + mewFanSpread(h) * 0.35;
      if (!hot && settled && h.t < fire0) { fill *= blink; stroke *= blink; }
      if (hot) {
        const k = age < 0.06 ? 1 : 1 - (age - 0.06) / (MEW_FAN_LIFE - 0.06);
        fill = 0.35 + 0.4 * Math.max(0, k);
        stroke = 0.95 * Math.max(0, k);
      } else if (age >= MEW_FAN_LIFE) {
        fill *= 0.35;
        stroke *= 0.4;
      }
      drawMewLane(ctx, h.x, h.y, s.ang, s.len, fill, stroke, hot);
    }
    return true;
  }

  function drawMewFanAir(ctx, h) {
    if (!h._beams || !G.VFX) return;
    const P = G.VFX.colors('psychic');
    for (let i = 0; i < h._beams.length; i++) {
      const b = h._beams[i];
      const age = h.t - mewFanFireAt(h, i);
      if (age < 0 || age > MEW_FAN_LIFE) continue;
      const grow = Math.min(1, age / 0.045);
      const fade = age < MEW_FAN_LIFE * 0.55 ? 1 : 1 - (age - MEW_FAN_LIFE * 0.55) / (MEW_FAN_LIFE * 0.45);
      const reach = Math.max(0, b.len * grow - MEW_FAN_PAD);
      if (reach < 6 || fade <= 0.02) continue;
      const a = fade > 0.66 ? 1 : fade > 0.33 ? 0.66 : 0.33;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(b.ang);
      ctx.globalAlpha = a;
      ctx.fillStyle = P[1];
      ctx.fillRect(MEW_FAN_PAD, -6, reach, 12);
      ctx.fillStyle = P[2];
      ctx.fillRect(MEW_FAN_PAD, -4, reach, 8);
      ctx.fillStyle = P[3];
      ctx.fillRect(MEW_FAN_PAD, -2, reach, 4);
      ctx.fillStyle = P[4];
      ctx.fillRect(MEW_FAN_PAD, -1, reach, 2);
      ctx.restore();
    }
  }

  function angNorm(a) {
    const T = Math.PI * 2;
    a %= T;
    return a > Math.PI ? a - T : a < -Math.PI ? a + T : a;
  }

  function clipCover(x, y, ang, self) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const max = tile() * 22;
    let prev = 28;
    for (let d = 28; d <= max; d += 5) {
      const px = x + c * d, py = y + s * d;
      if (G.World.isWall(px, py)) return Math.max(24, prev);
      const block = G.World.projectileBlock(px, py, 4);
      if (block && block !== self) return Math.max(24, prev);
      prev = d;
    }
    return max;
  }

  function mewCrystalList() {
    const a = arenaOf();
    if (!a || !G.World || !G.World.projectileBlock) return MEW_CRYSTALS.map(() => null);
    const ts = tile();
    return MEW_CRYSTALS.map(([lx, ly]) => {
      const p = G.World.projectileBlock(a.x + lx * ts, a.y + ly * ts, 10);
      return p && p !== 'wall' ? p : null;
    });
  }

  function clearMewCrystals() {
    for (const p of mewCrystalList()) {
      if (!p) continue;
      p.lean = 0;
      p.glow = 0;
      p.shake = 0;
      p.riftBreak = 0;
    }
  }

  function mewShardFireAt() {
    return MEW_SHARD_RAISE + MEW_SHARD_TRACK + MEW_SHARD_HOLD;
  }

  function mewShardShots(h, dt, pl) {
    if (!h._shots) {
      const props = mewCrystalList();
      h._shots = [];
      for (let i = 0; i < props.length; i++) {
        if (!(h.r & (1 << i)) || !props[i]) continue;
        const p = props[i];
        const want = pl ? Math.atan2(pl.y - p.y, pl.x - p.x) : 0;
        h._shots.push({ i, x: p.x, y: p.y, prop: p, ang: want, len: 48, did: false, broke: false });
      }
    }
    const lock = MEW_SHARD_RAISE + MEW_SHARD_TRACK;
    if (!h._locked) {
      for (const s of h._shots) {
        if (pl && h.t >= MEW_SHARD_RAISE) {
          const want = Math.atan2(pl.y - s.y, pl.x - s.x);
          s.ang = angStep(s.ang, want, dt, 2.8);
        }
        s.len = clipCover(s.x, s.y, s.ang, s.prop);
      }
      if (h.t >= lock) h._locked = 1;
    }
    for (const s of h._shots) {
      const p = s.prop;
      if (!p) continue;
      if (h.t < MEW_SHARD_RAISE) { p.glow = 0; p.lean = 0; p.shake = 0; continue; }
      const lean = G.U.clamp(angNorm(s.ang + Math.PI / 2), -1.1, 1.1) * 0.42;
      const vib = Math.sin(h.t * (h._locked ? 16 : 28) + s.i) * (h._locked ? 0.03 : 0.08);
      p.lean = lean + vib;
      p.shake = Math.sin(h.t * 34 + s.i * 2) * (h._locked ? 0.3 : 1.4);
      p.glow = 0.55 + 0.45 * Math.sin(h.t * 9 + s.i);
    }
    return h._shots;
  }

  function mewShardHits(s, dist, pl) {
    const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
    const dx = pl.x - s.x, dy = pl.y - s.y;
    const along = dx * ca + dy * sa;
    const side = Math.abs(-dx * sa + dy * ca);
    const pr = pl.r || 10;
    if (along < dist - 14 || along > dist + pr * 0.35) return false;
    return side <= MEW_SHARD_W / 2 + pr * 0.35;
  }

  function tickMewShardVis(h, dt) {
    const pl = victim();
    const shots = mewShardShots(h, dt || 0, pl);
    const fire = mewShardFireAt();
    if (h.t < fire) return true;
    for (const s of shots) {
      const age = h.t - fire;
      const u = G.U.clamp(age / MEW_SHARD_FLY, 0, 1);
      const dist = 20 + Math.max(0, s.len - 20) * u;
      if (pl && !s.did && age < MEW_SHARD_FLY + 0.02 && mewShardHits(s, dist, pl)) {
        s.did = true;
        mewHurt(pl, h.pct);
      }
      if (u >= 1 && !s.broke) {
        s.broke = true;
        const x = s.x + Math.cos(s.ang) * s.len;
        const y = s.y + Math.sin(s.ang) * s.len;
        if (G.FX) G.FX.burst(x, y - 4, '#ffd0ee', 8, 90);
      }
    }
    return true;
  }

  function drawMewShardGround(ctx, h) {
    const shots = h._shots;
    if (!shots || h.t < MEW_SHARD_RAISE) return true;
    const fire = mewShardFireAt();
    let blink = 1;
    if (h._locked && h.t < fire) {
      const urgent = G.U.clamp(1 - (fire - h.t) / 0.42, 0, 1);
      blink = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(h.t * (11 + urgent * 22)));
    }
    for (const s of shots) {
      const age = h.t - fire;
      const hot = age >= 0 && age < MEW_SHARD_FLY;
      let fill = h._locked ? 0.3 * blink : 0.16;
      let stroke = h._locked ? 0.95 * blink : 0.55;
      if (hot) { fill = 0.5; stroke = 0.25; }
      else if (age >= MEW_SHARD_FLY) { fill = 0.08; stroke = 0.22; }
      drawMewLane(ctx, s.x, s.y, s.ang, Math.max(s.len, MEW_FAN_PAD + 10), fill, stroke, hot);
    }
    return true;
  }

  function drawMewShardAir(ctx, h) {
    const e = bossEnt();
    if (e && h.t < MEW_SHARD_RAISE + 0.4) {
      const k = h.t < 0.1 ? h.t / 0.1 : (h.t > MEW_SHARD_RAISE ? 1 - (h.t - MEW_SHARD_RAISE) / 0.4 : 1);
      if (k > 0.02) {
        ctx.save();
        ctx.globalAlpha = 0.9 * k;
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.x + 12, e.y - 34, 5, 5);
        ctx.fillStyle = '#ff8ec8';
        ctx.fillRect(e.x + 10, e.y - 32, 3, 6);
        ctx.restore();
      }
    }
    if (!h._shots || h.t < mewShardFireAt()) return;
    const u = G.U.clamp((h.t - mewShardFireAt()) / MEW_SHARD_FLY, 0, 1);
    if (u >= 1) return;
    for (const s of h._shots) {
      const dist = 20 + Math.max(0, s.len - 20) * u;
      ctx.save();
      ctx.translate(s.x + Math.cos(s.ang) * dist, s.y + Math.sin(s.ang) * dist);
      ctx.rotate(s.ang);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-8, -1.5, 16, 3);
      ctx.fillStyle = '#ff7eb8';
      ctx.fillRect(-5, -3.5, 8, 7);
      ctx.restore();
    }
  }

  function tickMewShardBoss(e, pl, h) {
    e.touchCd = 0.5;
    const aim = pl ? Math.atan2(pl.y - e.y, pl.x - e.x) : 0;
    e.anim.dir = G.Sprites.dirFromAngle(aim);
    const fire = mewShardFireAt();
    if (h.t < MEW_SHARD_RAISE) {
      e.cineXform = { rot: -0.42, alpha: 1, keepHud: true, aura: 0.7 };
      e.anim.loop('Charge', 0.7);
    } else {
      e.cineXform = null;
      e.anim.loop(h.t >= fire ? 'Shoot' : 'Charge', h.t >= fire ? 1.3 : 0.9);
    }
    if (h.t >= fire && !h._sfx) {
      h._sfx = 1;
      if (G.Audio) G.Audio.sfx('shot', { kind: 'beam', type: 'psychic' });
      if (G.Camera) G.Camera.kick(0.2);
    }
  }

  function beginMewShards(e, pl) {
    const props = mewCrystalList();
    const scored = [];
    for (let i = 0; i < props.length; i++) {
      if (!props[i]) continue;
      const ang = Math.atan2(pl.y - props[i].y, pl.x - props[i].x);
      scored.push({ i, len: clipCover(props[i].x, props[i].y, ang, props[i]) });
    }
    const usable = scored.filter(s => s.len > 70);
    const pool = (usable.length >= 2 ? usable : scored).slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const n = pool.length >= 3 && Math.random() < 0.6 ? 3 : Math.min(2, pool.length);
    let mask = 0;
    for (let k = 0; k < n; k++) mask |= 1 << pool[k].i;
    if (!mask && scored.length) mask = 1 << scored[0].i;
    const fire = mewShardFireAt();
    e.mewFan = G.Hazards.add({
      kind: 'zone', vis: 'mew-shard',
      x: e.x, y: e.y, r: mask, angle: 0, w: MEW_SHARD_W, len: 0,
      delay: fire, end: MEW_SHARD_FLY + 0.16,
      dmg: 1, pct: power(e, 0.15),
      type: 'psychic', color: '#ff7ec8'
    });
    e.anim.loop('Charge', 0.7);
    e.touchCd = 0.5;
    if (G.Audio) G.Audio.sfx('shimmer');
  }

  function mewFeintOffset(h, i, t) {
    const n = Math.max(2, h.r | 0);
    const ang = (h.angle || 0) + i * (Math.PI * 2 / n);
    const split = mewSmooth(Math.min(1, t / MEW_FEINT_SPLIT));
    const cruise = Math.max(0, t - MEW_FEINT_SPLIT);
    const dist = (i === 0 ? 26 : 48 + i * 14) * split + cruise * (i === 0 ? 12 : 46 + i * 10);
    const zig = i === 0 ? 0 : Math.sin(t * 6.5 + i * 1.7) * 18;
    const side = ang + Math.PI / 2;
    return {
      real: i === 0,
      x: h.x + Math.cos(ang) * dist + Math.cos(side) * zig,
      y: h.y + Math.sin(ang) * dist * 0.8 + Math.sin(side) * zig * 0.8
    };
  }

  function mewFeintEnd() {
    const last = MEW_FEINT_SPLIT + (MEW_FEINT_LUNGES - 1) * MEW_FEINT_CHAIN;
    return last + MEW_FEINT_WARN + MEW_FEINT_LUNGE + 0.18;
  }

  function mewFeintSchedule(h) {
    if (h._lunges) return h._lunges;
    const out = [];
    let markAt = MEW_FEINT_SPLIT;
    for (let i = 0; i < MEW_FEINT_LUNGES; i++) {
      out.push({
        markAt,
        dashAt: markAt + MEW_FEINT_WARN,
        hitAt: markAt + MEW_FEINT_WARN + MEW_FEINT_LUNGE,
        x: 0, y: 0, snap: 0, done: 0, from: null
      });
      markAt += MEW_FEINT_CHAIN;
    }
    h._lunges = out;
    return out;
  }

  function mewFeintPose(h, pl) {
    const n = Math.max(2, h.r | 0);
    const t = h.t;
    const lunges = mewFeintSchedule(h);
    const offCap = lunges[lunges.length - 1].dashAt;
    const bodies = [];
    for (let i = 0; i < n; i++) bodies.push(mewFeintOffset(h, i, Math.min(t, offCap)));
    for (const L of lunges) {
      if (t >= L.markAt && !L.snap && pl) { L.x = pl.x; L.y = pl.y; L.snap = 1; }
    }
    let dash = -1;
    for (let i = 0; i < lunges.length; i++) {
      const L = lunges[i];
      if (t >= L.dashAt && t < L.dashAt + MEW_FEINT_LUNGE + 0.1) dash = i;
    }
    if (dash >= 0) {
      const L = lunges[dash];
      if (!L.from) L.from = mewFeintOffset(h, 0, L.dashAt);
      const u = mewSmooth(Math.min(1, (t - L.dashAt) / MEW_FEINT_LUNGE));
      bodies[0].x = L.from.x + (L.x - L.from.x) * u;
      bodies[0].y = L.from.y + (L.y - L.from.y) * u;
      for (let i = 1; i < n; i++) {
        const keep = mewFeintOffset(h, i, t);
        bodies[i].x = keep.x;
        bodies[i].y = keep.y;
      }
    }
    h._bodies = bodies;
    h._dash = dash;
    return bodies;
  }

  function tickMewFeintVis(h) {
    const pl = victim();
    mewFeintPose(h, pl);
    const reach = MEW_FEINT_R + (pl ? (pl.r || 10) * 0.35 : 0);
    for (const L of h._lunges || []) {
      if (L.done || !L.snap || !pl) continue;
      if (h.t >= L.hitAt && h.t < L.hitAt + 0.08) {
        L.done = 1;
        if (G.U.dist2(pl.x, pl.y, L.x, L.y) <= reach * reach) mewHurt(pl, h.pct);
        if (G.FX) G.FX.burst(L.x, L.y - 6, '#ffd0ee', 10, 120);
        if (G.Camera) G.Camera.kick(0.28);
        if (G.Audio) G.Audio.sfx('pulse');
      }
    }
    return true;
  }

  function tickMewFeintBoss(e, pl, h) {
    e.touchCd = 0.5;
    e.cineXform = { alpha: 0 };
    const bodies = mewFeintPose(h, pl);
    const real = bodies[0];
    e.x = real.x;
    e.y = real.y;
    const lunges = h._lunges || [];
    const active = h._dash >= 0 ? lunges[h._dash] : null;
    const face = active
      ? Math.atan2(active.y - real.y, active.x - real.x)
      : (pl ? Math.atan2(pl.y - e.y, pl.x - e.x) : 0);
    e.anim.dir = G.Sprites.dirFromAngle(face);
    const atk = h._dash >= 0;
    e.anim.loop(atk ? 'Attack' : 'Idle', atk ? 1.55 : 0.8);
  }

  function drawMewFeintGround(ctx, h) {
    const real = h._bodies && h._bodies[0];
    if (real) {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 4, 16, .9)';
      ctx.beginPath();
      ctx.ellipse(real.x, real.y + 1, 16, 6.5, 0, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 244, 250, .55)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }
    const lunges = h._lunges;
    if (!lunges) return true;
    for (const L of lunges) {
      if (!L.snap) continue;
      const left = L.dashAt - h.t;
      let blink = 1;
      if (left < 0.32 && left > 0) blink = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(h.t * 26));
      const gone = h.t > L.dashAt + MEW_FEINT_LUNGE + 0.1;
      const hot = h._dash >= 0 && lunges[h._dash] === L;
      const alpha = (gone ? 0.22 : hot ? 1 : 0.72) * blink;
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = hot ? 2.25 : 1.75;
      ctx.beginPath();
      ctx.arc(L.x, L.y, MEW_FEINT_R, 0, 6.2832);
      ctx.stroke();
      ctx.globalAlpha = alpha * (gone ? 0.05 : 0.16);
      ctx.fillStyle = '#ff7eb8';
      ctx.beginPath();
      ctx.arc(L.x, L.y, MEW_FEINT_R, 0, 6.2832);
      ctx.fill();
      ctx.restore();
    }
    return true;
  }

  function drawMewFeintAir(ctx, h) {
    const e = bossEnt();
    const bodies = h._bodies;
    if (!e || !bodies || !bodies.length) return;
    const lunges = h._lunges;
    const dash0 = lunges && lunges.length ? lunges[0].dashAt : MEW_FEINT_SPLIT;
    const fade = h.t > dash0 ? G.U.clamp(1 - (h.t - dash0) / 0.55, 0, 1) : 1;
    const host = authority();
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (!host && b.real) continue;
      ctx.save();
      ctx.globalAlpha = b.real ? 1 : 0.4 * Math.max(0.2, fade);
      e.anim.draw(ctx, b.x, b.y, { alpha: 1 });
      ctx.restore();
    }
    let x = 0, y = 0;
    for (const b of bodies) { x += b.x; y += b.y; }
    x /= bodies.length;
    y /= bodies.length;
    const w = 90;
    const yb = y - (e.bodyH || 40) - 14;
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(x - w / 2, yb, w, 3.4);
    ctx.fillStyle = '#ffcb3d';
    ctx.fillRect(x - w / 2, yb, w * Math.max(0, e.hp / (e.maxHp || 1)), 3.4);
  }

  function beginMewFeint(e) {
    const n = 2 + ((Math.random() * 2) | 0);
    e.mewFan = G.Hazards.add({
      kind: 'zone', vis: 'mew-feint',
      x: e.x, y: e.y, r: n, angle: Math.random() * Math.PI * 2, w: MEW_FEINT_R, len: 0,
      delay: 0, end: mewFeintEnd(),
      dmg: 1, pct: power(e, 0.18),
      type: 'psychic', color: '#ff7ec8'
    });
    e.cineXform = { alpha: 0 };
    e.touchCd = 0.5;
    e.anim.loop('Idle', 0.8);
    if (G.Audio) G.Audio.sfx('shimmer');
  }

  function mewRingMax(x, y) {
    const a = arenaOf();
    const ts = tile();
    if (!a) return ts * 8;
    return Math.hypot(x - a.x, y - a.y) + (a.r - 1.05) * ts;
  }

  function mewPickGap(base, lo, hi) {
    const sign = Math.random() < 0.5 ? -1 : 1;
    return angNorm(base + sign * (lo + Math.random() * (hi - lo)));
  }

  function mewRingPlan(h) {
    const t0 = 0.1;
    const w1 = { tel0: t0, exp0: t0 + MEW_RING_TEL, exp1: t0 + MEW_RING_TEL + MEW_RING_EXP, gap: h.angle };
    const t2 = w1.exp1 + MEW_RING_PAUSE;
    const w2 = {
      tel0: t2, exp0: t2 + MEW_RING_TEL,
      exp1: t2 + MEW_RING_TEL + MEW_RING_EXP, gap: h.len
    };
    return [w1, w2];
  }

  function mewInRing(px, py, ox, oy, rad, gap) {
    const dx = px - ox, dy = py - oy;
    const d = Math.hypot(dx, dy);
    if (Math.abs(d - rad) > MEW_RING_THICK / 2 + 8) return false;
    if (d < 10) return true;
    return Math.abs(angNorm(Math.atan2(dy, dx) - gap)) > MEW_RING_HALF;
  }

  function mewSectorPath(ctx, x, y, r0, r1, a0, a1) {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 18)));
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps);
      const px = x + Math.cos(a) * r1, py = y + Math.sin(a) * r1;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const a = a0 + (a1 - a0) * (i / steps);
      ctx.lineTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    }
    ctx.closePath();
  }

  function mewOpenArc(ctx, x, y, r, gap, half) {
    const span = Math.PI * 2 - half * 2;
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const a = gap + half + span * (i / steps);
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }

  function tickMewRingVis(h) {
    const pl = victim();
    if (!h._max) h._max = mewRingMax(h.x, h.y);
    if (!pl) return true;
    const waves = mewRingPlan(h);
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      if (h.t < w.exp0 || h.t > w.exp1) continue;
      if (h._hit & (1 << i)) continue;
      const u = (h.t - w.exp0) / Math.max(0.05, w.exp1 - w.exp0);
      const rad = MEW_RING_R0 + (h._max - MEW_RING_R0) * u;
      if (!mewInRing(pl.x, pl.y, h.x, h.y, rad, w.gap)) continue;
      h._hit = (h._hit || 0) | (1 << i);
      mewHurt(pl, h.pct);
      if (G.Camera) G.Camera.kick(0.22);
      if (G.Audio) G.Audio.sfx('pulse');
    }
    return true;
  }

  function drawMewRingGround(ctx, h) {
    const waves = mewRingPlan(h);
    const max = h._max || mewRingMax(h.x, h.y);
    for (const w of waves) {
      if (h.t < w.tel0 || h.t > w.exp1 + 0.08) continue;
      const tel = h.t < w.exp0;
      const grow = mewSmooth(G.U.clamp((h.t - w.tel0) / 0.24, 0, 1));
      const danger0 = w.gap + MEW_RING_HALF;
      const danger1 = w.gap + Math.PI * 2 - MEW_RING_HALF;
      ctx.save();
      const arena = arenaOf();
      if (arena) {
        ctx.beginPath();
        ctx.arc(arena.x, arena.y, (arena.r - 0.55) * tile(), 0, 6.2832);
        ctx.clip();
      }
      if (tel) {
        ctx.globalAlpha = 0.14 * grow;
        ctx.fillStyle = '#ff7eb8';
        mewSectorPath(ctx, h.x, h.y, 16, max, danger0, danger1);
        ctx.fill();
        ctx.globalAlpha = 0.2 * grow;
        ctx.fillStyle = '#fff';
        mewSectorPath(ctx, h.x, h.y, 16, max, w.gap - MEW_RING_HALF, w.gap + MEW_RING_HALF);
        ctx.fill();
        ctx.globalAlpha = 0.95 * grow;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (const s of [-1, 1]) {
          const a = w.gap + s * MEW_RING_HALF;
          ctx.moveTo(h.x + Math.cos(a) * 16, h.y + Math.sin(a) * 16);
          ctx.lineTo(h.x + Math.cos(a) * max, h.y + Math.sin(a) * max);
        }
        ctx.stroke();
      } else {
        const u = G.U.clamp((h.t - w.exp0) / Math.max(0.05, w.exp1 - w.exp0), 0, 1);
        const rad = MEW_RING_R0 + (max - MEW_RING_R0) * u;
        const fade = u > 0.9 ? Math.max(0, 1 - (u - 0.9) / 0.1) : 1;
        const inner = Math.max(4, rad - MEW_RING_THICK / 2);
        const outer = rad + MEW_RING_THICK / 2;
        ctx.globalAlpha = 0.34 * fade;
        ctx.fillStyle = '#ff7eb8';
        mewSectorPath(ctx, h.x, h.y, inner, outer, danger0, danger1);
        ctx.fill();
        ctx.globalAlpha = 0.16 * fade;
        ctx.fillStyle = '#fff';
        mewSectorPath(ctx, h.x, h.y, inner, outer, w.gap - MEW_RING_HALF, w.gap + MEW_RING_HALF);
        ctx.fill();
        ctx.globalAlpha = 0.95 * fade;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (const s of [-1, 1]) {
          const a = w.gap + s * MEW_RING_HALF;
          ctx.moveTo(h.x + Math.cos(a) * inner, h.y + Math.sin(a) * inner);
          ctx.lineTo(h.x + Math.cos(a) * outer, h.y + Math.sin(a) * outer);
        }
        ctx.stroke();
        ctx.globalAlpha = 0.85 * fade;
        ctx.strokeStyle = '#ffe6f6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        mewOpenArc(ctx, h.x, h.y, rad, w.gap, MEW_RING_HALF);
        ctx.stroke();
      }
      ctx.restore();
    }
    return true;
  }

  function tickMewRingBoss(e, pl, h) {
    e.touchCd = 0.5;
    let charging = true;
    for (const w of mewRingPlan(h)) {
      if (h.t >= w.exp0 && h.t <= w.exp1) charging = false;
    }
    if (pl) e.anim.dir = G.Sprites.dirFromAngle(Math.atan2(pl.y - e.y, pl.x - e.x));
    e.anim.loop(charging ? 'Charge' : 'Attack', charging ? 0.75 : 1.15);
    e.cineXform = null;
  }

  function beginMewRings(e, pl) {
    const face = Math.atan2(pl.y - e.y, pl.x - e.x);
    const g1 = Math.random() < 0.4 ? mewPickGap(face, 0.18, 0.42) : mewPickGap(face, 0.55, 0.82);
    let g2 = mewPickGap(g1, 0.62, 0.88);
    if (Math.abs(angNorm(g2 - g1)) < 0.55) g2 = angNorm(g1 + 0.75);
    const plan = mewRingPlan({ angle: g1, len: g2 });
    e.mewFan = G.Hazards.add({
      kind: 'zone', vis: 'mew-ring',
      x: e.x, y: e.y, r: mewRingMax(e.x, e.y), angle: g1, len: g2, w: MEW_RING_HALF,
      delay: 0, end: plan[1].exp1 + 0.16,
      dmg: 1, pct: power(e, 0.14),
      type: 'psychic', color: '#ff7ec8'
    });
    e.mewFan._max = e.mewFan.r;
    e.anim.loop('Charge', 0.75);
    e.touchCd = 0.5;
    if (G.Audio) G.Audio.sfx('shimmer');
  }

  function rollMewFan(e) {
    let n = 3 + ((Math.random() * 4) | 0);
    if (n === e.mewFanN && Math.random() < 0.7) n = 3 + ((Math.random() * 4) | 0);
    let span = 0.4 + Math.random() * 0.42;
    if (e.mewFanSpan && Math.abs(span - e.mewFanSpan) < 0.1) span = 0.4 + Math.random() * 0.42;
    e.mewFanN = n;
    e.mewFanSpan = span;
    const hold = 0.52 + ((span - 0.4) / 0.42) * 0.2;
    const mirror = Math.random() < 0.5 ? -1 : 1;
    return { n, span, hold, mirror };
  }

  function beginMewFan(e, pl) {
    const roll = rollMewFan(e);
    const aim = Math.atan2(pl.y - e.y, pl.x - e.x);
    const fireSpan = (roll.n - 1) * MEW_FAN_GAP + MEW_FAN_LIFE;
    e.mewAim = aim;
    e.mewFan = G.Hazards.add({
      kind: 'zone', vis: 'mew-fan',
      x: e.x, y: e.y, angle: aim,
      r: roll.n, w: roll.span * roll.mirror, len: roll.hold,
      delay: MEW_FAN_CIRCLE + MEW_FAN_SPREAD,
      end: roll.hold + fireSpan + 0.08,
      dmg: 1, pct: power(e, 0.14),
      type: 'psychic', color: '#ff7ec8'
    });
    e.anim.dir = G.Sprites.dirFromAngle(aim);
    e.anim.loop('Charge', 0.9);
    e.touchCd = 0.5;
    if (G.FX) G.FX.ring(e.x, e.y, 4, 28, '#ffb0e0', 0.3, 2);
    if (G.Audio) G.Audio.sfx('shimmer');
  }

  function mewRiftDuration() {
    return MEW_RIFT_CHARGE + MEW_RIFT_WAVES * MEW_RIFT_WAVE + (MEW_RIFT_WAVES - 1) * MEW_RIFT_GAP + 0.48;
  }

  function mewRiftWaveT0(i) {
    return MEW_RIFT_CHARGE + i * (MEW_RIFT_WAVE + MEW_RIFT_GAP);
  }

  function mewRiftWaveAt(t) {
    for (let i = 0; i < MEW_RIFT_WAVES; i++) {
      const t0 = mewRiftWaveT0(i);
      if (t >= t0 && t <= t0 + MEW_RIFT_WAVE) return i;
    }
    return -1;
  }

  function mewRiftHazard() {
    const list = G.Hazards && G.Hazards.all && G.Hazards.all();
    if (!list) return null;
    for (let i = 0; i < list.length; i++) if (list[i].vis === 'mew-rift') return list[i];
    return null;
  }

  function mewRiftReach() {
    const a = arenaOf();
    return a ? (a.r - 1.05) * tile() : 320;
  }

  function mewRiftHum(on, wind, chime, freq) {
    if (!G.Audio || !G.Audio.mewAir) return;
    if (!on) {
      if (riftHum) { riftHum = false; G.Audio.mewAir(-1, -1, 0); }
      return;
    }
    riftHum = true;
    G.Audio.mewAir(wind, chime, freq);
  }

  function mewCoverCenter(c) {
    if (c.kind === 'pillar') return { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 };
    return { x: c.x, y: c.y };
  }

  function mewRayBox(ox, oy, ux, uy, x0, y0, x1, y1) {
    let t0 = 0, t1 = 1e9;
    if (Math.abs(ux) < 1e-8) { if (ox < x0 || ox > x1) return null; }
    else {
      let a = (x0 - ox) / ux, b = (x1 - ox) / ux;
      if (a > b) { const s = a; a = b; b = s; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    if (Math.abs(uy) < 1e-8) { if (oy < y0 || oy > y1) return null; }
    else {
      let a = (y0 - oy) / uy, b = (y1 - oy) / uy;
      if (a > b) { const s = a; a = b; b = s; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    }
    if (t0 > t1 || t1 < 0) return null;
    return { near: t0 >= 0 ? t0 : 0, far: t1 };
  }

  function mewRayCircle(ox, oy, ux, uy, cx, cy, r) {
    const fx = ox - cx, fy = oy - cy;
    const b = fx * ux + fy * uy;
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const near = -b - s, far = -b + s;
    if (far < 0) return null;
    return { near: near >= 0 ? near : 0, far };
  }

  function mewCoverRay(ox, oy, c, ux, uy) {
    if (c.kind === 'pillar') {
      return mewRayBox(ox, oy, ux, uy, c.x0 - MEW_RIFT_PAD, c.y0 - MEW_RIFT_PAD, c.x1 + MEW_RIFT_PAD, c.y1 + MEW_RIFT_PAD);
    }
    return mewRayCircle(ox, oy, ux, uy, c.x, c.y, c.r);
  }

  /** La onda se corta en el obstáculo. Solo cuenta si el jugador está detrás. */
  function mewRiftBlock(ox, oy, px, py, covers, spent) {
    const dx = px - ox, dy = py - oy;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) return null;
    const ux = dx / dist, uy = dy / dist;
    let best = null;
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      if (spent && spent[c.id]) continue;
      const hit = mewCoverRay(ox, oy, c, ux, uy);
      if (!hit || hit.near >= dist - 4) continue;
      const ctr = mewCoverCenter(c);
      if (dist + 2 < Math.hypot(ctr.x - ox, ctr.y - oy)) continue;
      if (!best || hit.near < best.near) best = { cover: c, near: hit.near, far: hit.far, dist };
    }
    return best;
  }

  function mewPointSolid(x, y, covers) {
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      if (c.kind === 'pillar' && x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1) return true;
      if (c.kind === 'crystal') {
        const rr = (c.prop && c.prop.r) || 13;
        if (G.U.dist2(x, y, c.x, c.y) < (rr + 8) * (rr + 8)) return true;
      }
    }
    return false;
  }

  function mewCoverPlayable(c, ox, oy, all) {
    const a = arenaOf();
    const max = a ? (a.r - 1.5) * tile() : 290;
    const ctr = mewCoverCenter(c);
    const base = Math.atan2(ctr.y - oy, ctr.x - ox);
    const d0 = Math.hypot(ctr.x - ox, ctr.y - oy) || 1;
    for (let extra = 20; extra <= 70; extra += 10) {
      for (let s = 0; s < 3; s++) {
        const ang = base + (s - 1) * 0.12;
        const d = d0 + extra;
        if (d > max) continue;
        const px = ox + Math.cos(ang) * d, py = oy + Math.sin(ang) * d;
        if (mewPointSolid(px, py, all)) continue;
        if (mewRiftBlock(ox, oy, px, py, [c], null)) return true;
      }
    }
    return false;
  }

  function mewRiftCovers() {
    const a = arenaOf();
    if (!a) return [];
    const ts = tile();
    const out = [];
    for (const [lx, ly] of MEW_PILLARS) {
      const x0 = (a.tx + lx) * ts, y0 = (a.ty + ly) * ts;
      out.push({ id: 'p' + lx + '_' + ly, kind: 'pillar', x0, y0, x1: x0 + ts * 2, y1: y0 + ts * 2 });
    }
    const props = mewCrystalList();
    for (let i = 0; i < MEW_CRYSTALS.length; i++) {
      const [lx, ly] = MEW_CRYSTALS[i];
      const tx = a.tx + lx, ty = a.ty + ly;
      const prop = props[i];
      out.push({
        id: 'c' + i, kind: 'crystal', prop,
        x: prop ? prop.x : tx * ts + ts / 2,
        y: prop ? prop.y : ty * ts + ts - 4,
        r: MEW_RIFT_CR
      });
    }
    return out;
  }

  function mewRiftEnsure(h) {
    if (!h._spent) h._spent = {};
    if (!h._next) h._next = {};
    if (!h._sparked) h._sparked = {};
    if (!h._reach) h._reach = mewRiftReach();
    if (h._closed == null) h._closed = -1;
    if (!h._play) {
      h._play = {};
      const covers = mewRiftCovers();
      for (let i = 0; i < covers.length; i++) {
        if (mewCoverPlayable(covers[i], h.x, h.y, covers)) h._play[covers[i].id] = 1;
      }
    }
    for (let i = 0; i < MEW_RIFT_WAVES; i++) {
      if (i <= h._closed) continue;
      if (h.t <= mewRiftWaveT0(i) + MEW_RIFT_WAVE) break;
      for (const id in h._next) h._spent[id] = h._next[id];
      h._next = {};
      h._closed = i;
    }
  }

  function mewRiftRadius(h) {
    const wi = mewRiftWaveAt(h.t);
    if (wi < 0) return 0;
    const u = G.U.clamp((h.t - mewRiftWaveT0(wi)) / MEW_RIFT_WAVE, 0, 1);
    return u * (h._reach || mewRiftReach());
  }

  function mewRiftInBand(dist, radius, pr) {
    if (radius <= 0) return false;
    const inner = radius - MEW_RIFT_THICK;
    return dist + pr * 0.45 >= inner && dist - pr * 0.25 <= radius;
  }

  function mewRiftFloat(t) {
    if (t < 1.35) return mewSmooth(t / 1.35);
    const end = mewRiftWaveT0(MEW_RIFT_WAVES - 1) + MEW_RIFT_WAVE;
    if (t > end) return 1 - mewSmooth(G.U.clamp((t - end) / 0.4, 0, 1));
    return 1;
  }

  function mewRiftHint(h) {
    const t = h.t;
    const slots = [
      [0.22, 1.05],
      [MEW_RIFT_CHARGE - 0.7, MEW_RIFT_CHARGE - 0.08]
    ];
    const after = mewRiftWaveT0(0) + MEW_RIFT_WAVE;
    slots.push([after + 0.12, after + 0.95]);
    for (let i = 0; i < slots.length; i++) {
      const a = slots[i][0], b = slots[i][1];
      if (t < a || t > b) continue;
      return G.U.clamp(Math.min(t - a, b - t) / 0.16, 0, 1);
    }
    return 0;
  }

  function mewRiftBits(h) {
    if (h._bits) return h._bits;
    const a = arenaOf();
    const reach = a ? (a.r - 2.2) * tile() : 260;
    const bits = [];
    for (let i = 0; i < 28; i++) {
      const ang = G.U.hash(i, 3, 151) * Math.PI * 2;
      const dist = (0.22 + G.U.hash(i, 4, 151) * 0.72) * reach;
      const x = h.x + Math.cos(ang) * dist;
      const y = h.y + Math.sin(ang) * dist;
      if (G.World && G.World.isWall(x, y)) continue;
      bits.push({
        sx: x, sy: y, ang,
        stone: G.U.hash(i, 5, 151) > 0.42,
        lift: 6 + G.U.hash(i, 7, 151) * 16
      });
    }
    h._bits = bits;
    return bits;
  }

  function mewRiftSound(h) {
    const end = h.delay + h.end;
    if (h.t > end - 0.35) { mewRiftHum(false); return; }
    let wind = 0.008, chime = 0.006, freq = 240;
    if (h.t < MEW_RIFT_CHARGE) {
      const e = (h.t / MEW_RIFT_CHARGE) ** 2;
      wind = 0.004 + e * 0.028;
      chime = 0.003 + e * 0.034;
      freq = 180 + e * 740;
    } else {
      const wi = mewRiftWaveAt(h.t);
      if (wi >= 0) {
        const u = (h.t - mewRiftWaveT0(wi)) / MEW_RIFT_WAVE;
        wind = 0.02 * (1 - u * 0.45);
        chime = 0.012;
        freq = 140 + (1 - u) * 80;
      } else {
        const g0 = mewRiftWaveT0(0) + MEW_RIFT_WAVE;
        const u = G.U.clamp((h.t - g0) / MEW_RIFT_GAP, 0, 1);
        const e = u * u;
        wind = 0.006 + e * 0.02;
        chime = 0.004 + e * 0.022;
        freq = 220 + e * 480;
      }
    }
    mewRiftHum(true, wind, chime, freq);
  }

  function tickMewRiftVis(h, dt) {
    mewRiftEnsure(h);
    mewRiftSound(h);
    const covers = mewRiftCovers();
    const wi = mewRiftWaveAt(h.t);
    const rad = mewRiftRadius(h);
    if (wi >= 0 && h._sparkWave !== wi) {
      h._sparkWave = wi;
      h._sparked = {};
    }
    if (wi >= 0 && h._roar !== wi) {
      h._roar = wi;
      if (G.Audio) G.Audio.sfx('whoosh');
      if (G.Camera) G.Camera.kick(0.32);
      if (G.Game && G.Game.flash) G.Game.flash('#ff8ec8', 0.14);
    }
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      if (h._spent[c.id] || h._sparked[c.id]) continue;
      const ctr = mewCoverCenter(c);
      const dx = ctr.x - h.x, dy = ctr.y - h.y;
      const dist = Math.hypot(dx, dy) || 1;
      const hit = mewCoverRay(h.x, h.y, c, dx / dist, dy / dist);
      if (!hit || rad < hit.near) continue;
      h._sparked[c.id] = h.t;
      const x = h.x + dx / dist * hit.near, y = h.y + dy / dist * hit.near;
      if (G.FX) {
        G.FX.burst(x, y - 6, '#ff8ec8', 8, 110);
        G.FX.spark(x, y - 4, '#ffd0ee', dx / dist, dy / dist, 4);
      }
    }
    const pl = victim();
    if (pl && wi >= 0) {
      const distP = G.U.dist(pl.x, pl.y, h.x, h.y);
      const inBand = mewRiftInBand(distP, rad, pl.r || 10);
      const b = mewRiftBlock(h.x, h.y, pl.x, pl.y, covers, h._spent);
      // Marca la cobertura que frena la onda: mientras el frente cruza el obstáculo, o si el jugador entra en la sombra con la franja ya encima.
      if (!h._protect && b && (inBand || (rad >= b.near && rad <= b.near + MEW_RIFT_THICK + 10))) {
        h._protect = b.cover.id;
        h._protectFar = b.far;
      }
      if (h._protect && !h._spent[h._protect] && !h._next[h._protect] && h._protectFar != null && rad >= h._protectFar) {
        h._next[h._protect] = h.t;
        if (G.Audio) G.Audio.sfx('break');
        if (G.Camera) G.Camera.kick(0.22);
      }
      if (h._hurtWave !== wi && inBand && !b) {
        h._hurtWave = wi;
        mewHurt(pl, h.pct);
      }
    }
    return true;
  }

  function mewRiftAtmosphere() {
    if (intro && !intro.done && intro.dex === MEW) return;
    const e = bossEnt();
    if (!e || e.dex !== MEW) return;
    const h = mewRiftHazard();
    if (!h) {
      if (e._riftPose) {
        e._riftPose = 0;
        e.jumpLift = 0;
        e.cineXform = null;
        clearMewCrystals();
        mewRiftHum(false);
      }
      return;
    }
    mewRiftEnsure(h);
    e._riftPose = 1;
    const end = h.delay + h.end;
    const up = mewSmooth(Math.min(1, h.t / 0.85));
    const down = h.t > end - 0.4 ? mewSmooth((h.t - (end - 0.4)) / 0.4) : 0;
    const k = up * (1 - down);
    e.jumpLift = 28 * k;
    const open = h.t >= MEW_RIFT_CHARGE - 0.18 && down < 0.85;
    e.cineXform = { aura: open ? 0.9 : 0.35 + k * 0.5, keepHud: true, alpha: 1, glow: open ? 0.28 : 0 };
    const covers = mewRiftCovers();
    const lastEnd = mewRiftWaveT0(MEW_RIFT_WAVES - 1) + MEW_RIFT_WAVE;
    const heal = h.t > lastEnd ? mewSmooth(G.U.clamp((h.t - lastEnd) / 0.42, 0, 1)) : 0;
    const pulseOn = h.t < lastEnd;
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      if (!c.prop) continue;
      const tBreak = (h._next && h._next[c.id]) || (h._spent && h._spent[c.id]) || 0;
      if (tBreak) {
        c.prop.riftBreak = (1 - heal) * G.U.clamp((h.t - tBreak) / 0.35, 0, 1);
        c.prop.glow = 0.15 * (1 - c.prop.riftBreak);
      } else if (pulseOn) {
        c.prop.riftBreak = 0;
        const wob = 0.5 + 0.5 * Math.sin(h.t * 6.5 + i * 0.8);
        c.prop.glow = h.t < MEW_RIFT_CHARGE ? 0.35 + wob * 0.65 : 0.22 + wob * 0.28;
      } else {
        c.prop.riftBreak = 0;
        c.prop.glow = 0;
      }
    }
  }

  function drawMewRiftGround(ctx, h) {
    mewRiftEnsure(h);
    const covers = mewRiftCovers();
    const hint = mewRiftHint(h);
    if (hint > 0.02) {
      ctx.save();
      for (let i = 0; i < covers.length; i++) {
        const c = covers[i];
        if (!h._play[c.id] || h._spent[c.id]) continue;
        const ctr = mewCoverCenter(c);
        const dx = ctr.x - h.x, dy = ctr.y - h.y;
        const d = Math.hypot(dx, dy) || 1;
        // La elipse queda en el suelo donde cabe el jugador, detrás de la cara, no encima del obstáculo.
        const extra = c.kind === 'pillar' ? 64 : 32;
        const sx = ctr.x + dx / d * extra, sy = ctr.y + dy / d * extra;
        ctx.globalAlpha = 0.16 * hint;
        ctx.fillStyle = '#ffd0ee';
        ctx.beginPath();
        ctx.ellipse(sx, sy, c.kind === 'pillar' ? 16 : 14, 9, Math.atan2(dy, dx), 0, 6.2832);
        ctx.fill();
      }
      ctx.restore();
    }
    if (h.t < MEW_RIFT_CHARGE) {
      const u = mewSmooth(h.t / MEW_RIFT_CHARGE);
      const wob = 0.65 + 0.35 * Math.sin(h.t * 8);
      ctx.save();
      ctx.globalAlpha = (0.18 + u * 0.28) * wob;
      ctx.strokeStyle = '#ffd0ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 16 + u * 18, 0, 6.2832);
      ctx.stroke();
      ctx.restore();
    }
    const rad = mewRiftRadius(h);
    if (rad > 6) {
      const n = 56;
      ctx.save();
      ctx.fillStyle = '#ff7ec8';
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const mid = (a0 + a1) / 2;
        const clip = mewRiftClip(h.x, h.y, mid, covers, h._spent);
        if (clip < rad - MEW_RIFT_THICK) continue;
        const outer = Math.min(rad, clip);
        const inner = Math.max(0, outer - MEW_RIFT_THICK);
        if (outer - inner < 3) continue;
        ctx.moveTo(h.x + Math.cos(a0) * inner, h.y + Math.sin(a0) * inner);
        ctx.arc(h.x, h.y, outer, a0, a1);
        ctx.arc(h.x, h.y, Math.max(inner, 0.5), a1, a0, true);
        ctx.closePath();
      }
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const mid = (a0 + a1) / 2;
        const clip = mewRiftClip(h.x, h.y, mid, covers, h._spent);
        if (clip < rad - 2) continue;
        const outer = Math.min(rad, clip);
        ctx.moveTo(h.x + Math.cos(a0) * outer, h.y + Math.sin(a0) * outer);
        ctx.lineTo(h.x + Math.cos(a1) * outer, h.y + Math.sin(a1) * outer);
      }
      ctx.stroke();
      ctx.restore();
    }
    return true;
  }

  function mewRiftClip(ox, oy, ang, covers, spent) {
    const ux = Math.cos(ang), uy = Math.sin(ang);
    let best = Infinity;
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      if (spent && spent[c.id]) continue;
      const hit = mewCoverRay(ox, oy, c, ux, uy);
      if (hit && hit.near < best) best = hit.near;
    }
    return best;
  }

  function drawMewRiftAir(ctx, h) {
    mewRiftEnsure(h);
    const covers = mewRiftCovers();
    const hint = mewRiftHint(h);
    const lastEnd = mewRiftWaveT0(MEW_RIFT_WAVES - 1) + MEW_RIFT_WAVE;
    const heal = h.t > lastEnd ? mewSmooth(G.U.clamp((h.t - lastEnd) / 0.42, 0, 1)) : 0;
    ctx.save();
    if (hint > 0.02) {
      ctx.lineWidth = 2;
      for (let i = 0; i < covers.length; i++) {
        const c = covers[i];
        if (!h._play[c.id] || h._spent[c.id]) continue;
        const flick = 0.65 + 0.35 * Math.sin(h.t * 10 + i);
        ctx.globalAlpha = hint * flick;
        ctx.strokeStyle = '#fff';
        if (c.kind === 'pillar') {
          ctx.strokeRect(c.x0 - 3, c.y0 - 3, c.x1 - c.x0 + 6, c.y1 - c.y0 + 6);
          ctx.globalAlpha = hint * 0.7;
          ctx.strokeStyle = '#ff8ec8';
          ctx.strokeRect(c.x0 - 6, c.y0 - 6, c.x1 - c.x0 + 12, c.y1 - c.y0 + 12);
        } else {
          ctx.beginPath();
          ctx.arc(c.x, c.y - 10, c.r, 0, 6.2832);
          ctx.stroke();
          ctx.globalAlpha = hint * 0.65;
          ctx.strokeStyle = '#ff8ec8';
          ctx.beginPath();
          ctx.arc(c.x, c.y - 10, c.r + 4, 0, 6.2832);
          ctx.stroke();
        }
      }
    }
    for (let i = 0; i < covers.length; i++) {
      const c = covers[i];
      const tBreak = (h._next && h._next[c.id]) || (h._spent && h._spent[c.id]) || 0;
      const sparked = h._sparked && h._sparked[c.id];
      let crack = 0;
      if (tBreak) crack = (1 - heal) * G.U.clamp((h.t - tBreak) / 0.28, 0, 1);
      else if (sparked) crack = Math.max(0, 1 - (h.t - sparked) / 0.32) * 0.55;
      if (crack < 0.04 || c.kind !== 'pillar') continue;
      const ctr = mewCoverCenter(c);
      ctx.globalAlpha = crack;
      ctx.strokeStyle = '#ff7eb8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x0 + 4, c.y0 + 8);
      ctx.lineTo(ctr.x, ctr.y);
      ctx.lineTo(c.x1 - 6, c.y1 - 4);
      ctx.moveTo(c.x0 + 8, c.y1 - 6);
      ctx.lineTo(c.x1 - 4, c.y0 + 10);
      ctx.stroke();
    }
    const bits = mewRiftBits(h);
    const u = mewRiftFloat(h.t);
    if (u > 0.02) {
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        const pull = u * 18;
        const x = b.sx - Math.cos(b.ang) * pull;
        const y = b.sy - Math.sin(b.ang) * pull;
        const lift = b.lift * u;
        ctx.globalAlpha = 0.28 * u;
        ctx.fillStyle = '#140c18';
        ctx.fillRect(x - 2, y - 1, b.stone ? 5 : 3, 2);
        ctx.globalAlpha = 0.4 + 0.6 * u;
        ctx.fillStyle = b.stone ? '#8d7c9a' : '#ffd6f0';
        ctx.fillRect(x - 1, y - lift - 1, b.stone ? 4 : 2, b.stone ? 3 : 2);
        ctx.globalAlpha = 0.5 * u;
        ctx.fillStyle = '#ff8ec8';
        ctx.fillRect(x - Math.cos(b.ang) * 7, y - lift - Math.sin(b.ang) * 7, 2, 2);
      }
    }
    ctx.restore();
  }

  function drawMewRiftOverlay(ctx, w, h) {
    if (veil <= 0.012) return;
    ctx.save();
    const g = ctx.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.08, w / 2, h * 0.5, Math.max(w, h) * 0.74);
    g.addColorStop(0, `rgba(42,12,32,${(veil * 0.16).toFixed(3)})`);
    g.addColorStop(0.5, `rgba(18,6,20,${(veil * 0.48).toFixed(3)})`);
    g.addColorStop(1, `rgba(6,2,10,${Math.min(0.8, veil).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function tickMewRiftBoss(e, dt, pl, h) {
    e.touchCd = 0.5;
    const a = arenaOf();
    if (a) {
      const dx = a.x - e.x, dy = a.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        const spd = h.t < 1.05 ? 380 : 520;
        const step = Math.min(d, spd * dt);
        e.x += dx / d * step;
        e.y += dy / d * step;
      }
    }
    const open = h.t >= MEW_RIFT_CHARGE - 0.2 && h.t < h.delay + h.end - 0.28;
    const aim = pl ? Math.atan2(pl.y - e.y, pl.x - e.x) : -Math.PI / 2;
    e.anim.dir = G.Sprites.dirFromAngle(aim);
    e.anim.loop(open ? 'Attack' : 'Charge', open ? 0.72 : 0.62);
  }

  function beginMewRift(e) {
    const a = arenaOf();
    e.mewFan = G.Hazards.add({
      kind: 'zone', vis: 'mew-rift',
      x: a ? a.x : e.x, y: a ? a.y : e.y,
      r: 1, angle: 0, w: MEW_RIFT_THICK, len: 0,
      delay: 0, end: mewRiftDuration(),
      dmg: 1, pct: power(e, 0.17),
      type: 'psychic', color: '#ff7ec8'
    });
    e.anim.loop('Charge', 0.62);
    e.touchCd = 0.5;
    if (G.Audio) G.Audio.sfx('shimmer');
  }

  function beginMewCast(e, pl) {
    const pool = G.RiftBosses.attacksForPhase(MEW, e.legendPhase || 1);
    if (!pool.length || !G.Hazards || !pl) { e.mewCd = 1; return; }
    const ids = pool.map(a => a.id);
    let id = ids[(Math.random() * ids.length) | 0];
    if ((e.legendPhase || 1) >= 3 && !e.mewRiftIntro && ids.indexOf('ruptura') >= 0) {
      e.mewRiftIntro = 1;
      id = 'ruptura';
    } else if (ids.length > 1 && id === e.mewLast && Math.random() < 0.7) {
      const alt = ids[(Math.random() * ids.length) | 0];
      if (alt !== id) id = alt;
    }
    e.mewLast = id;
    if (id === 'abanico') beginMewFan(e, pl);
    else if (id === 'astillas') beginMewShards(e, pl);
    else if (id === 'fintas') beginMewFeint(e);
    else if (id === 'anillos') beginMewRings(e, pl);
    else if (id === 'ruptura') beginMewRift(e);
    else e.mewCd = 0.8;
  }

  function driftMewRange(e, dt, pl) {
    const dist = G.U.dist(e.x, e.y, pl.x, pl.y);
    const ang = Math.atan2(pl.y - e.y, pl.x - e.x);
    let v = 0;
    const move = G.Tiers && G.Tiers.ultraMoveMul ? G.Tiers.ultraMoveMul() : 1;
    if (dist > 190) v = 46 * move;
    else if (dist < 120) v = -40 * move;
    if (!v) return;
    e.x += Math.cos(ang) * v * dt;
    e.y += Math.sin(ang) * v * dt;
  }

  function tickMewCast(e, dt, pl, h) {
    e.touchCd = 0.5;
    const want = Math.atan2(pl.y - e.y, pl.x - e.x);
    if (h.t < mewFanAimEnd()) {
      driftMewRange(e, dt, pl);
      e.mewAim = angStep(e.mewAim == null ? want : e.mewAim, want, dt, MEW_FAN_TURN);
      h.angle = e.mewAim;
    }
    const aim = h.t < mewFanAimEnd() ? e.mewAim : h.angle;
    e.anim.dir = G.Sprites.dirFromAngle(aim);
    const firing = h.t >= h.delay + mewFanHold(h);
    e.anim.loop(firing ? 'Shoot' : 'Charge', firing ? 1.4 : 0.95);
  }

  function tickMewBoss(e, dt, pl, h) {
    if (h.vis === 'mew-rift') { tickMewRiftBoss(e, dt, pl, h); return; }
    if (h.vis === 'mew-shard') { tickMewShardBoss(e, pl, h); return; }
    if (h.vis === 'mew-feint') { tickMewFeintBoss(e, pl, h); return; }
    if (h.vis === 'mew-ring') { tickMewRingBoss(e, pl, h); return; }
    tickMewCast(e, dt, pl, h);
  }

  function driveMew(e, dt, pl) {
    if (e.mewFan) {
      const h = e.mewFan;
      const list = G.Hazards && G.Hazards.all();
      const alive = !!(list && list.indexOf(h) >= 0 && h.t < h.delay + h.end);
      if (alive) {
        if (pl) tickMewBoss(e, dt, pl, h);
        else e.anim.loop('Idle');
        return;
      }
      const wasRift = h.vis === 'mew-rift';
      clearMewCrystals();
      e.jumpLift = 0;
      e.cineXform = null;
      e._riftPose = 0;
      e.mewFan = null;
      e.mewAim = null;
      const ph = e.legendPhase || 1;
      e.mewCd = (wasRift ? 1.75 : (ph >= 3 ? 0.95 : ph === 2 ? 1.2 : 1.45)) + Math.random() * 0.35;
    }
    if (!pl) { e.anim.loop('Idle'); return; }
    if (e.legendLock > 0) {
      hover(e, dt, pl, 0.35);
      if ((e.mewCd || 0) < 0.65) e.mewCd = 0.65;
      return;
    }
    if (e.mewCd == null) e.mewCd = 0.9;
    e.mewCd -= dt * (1 + ((e.legendPhase || 1) - 1) * 0.12) * (G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1);
    hover(e, dt, pl, e.legendPhase >= 3 ? 1.02 : 0.78);
    if (e.mewCd <= 0) beginMewCast(e, pl);
  }

  function holdsPlayer() {
    return !!(intro && !intro.done && (intro.dex === MEW || intro.dex === CELEBI || intro.dex === ENTEI || intro.dex === RAIKOU || intro.dex === SUICUNE || intro.dex === HOOH || intro.dex === KYOGRE || intro.dex === GROUDON || intro.dex === REGIROCK || intro.dex === REGICE || intro.dex === REGISTEEL || intro.dex === LATIOS || intro.dex === JIRACHI || intro.dex === XERNEAS || intro.dex === YVELTAL || intro.dex === DIALGA || intro.dex === PALKIA || intro.dex === REGIGIGAS || intro.dex === GIRATINA || intro.dex === MOLTRES || intro.dex === ZAPDOS || intro.dex === ARTICUNO));
  }

  function quietEnter() {
    return !!(intro && !intro.done && (intro.dex === MEW || intro.dex === CELEBI || intro.dex === ENTEI || intro.dex === RAIKOU || intro.dex === SUICUNE || intro.dex === HOOH || intro.dex === KYOGRE || intro.dex === GROUDON || intro.dex === REGIROCK || intro.dex === REGICE || intro.dex === REGISTEEL || intro.dex === LATIOS || intro.dex === JIRACHI || intro.dex === XERNEAS || intro.dex === YVELTAL || intro.dex === DIALGA || intro.dex === PALKIA || intro.dex === REGIGIGAS || intro.dex === GIRATINA || intro.dex === MOLTRES || intro.dex === ZAPDOS || intro.dex === ARTICUNO));
  }

  function musicOverride() {
    if (intro && !intro.done && intro.dex === MEW && intro.t < MEW_T.FRAME + 0.3) return null;
    if (intro && !intro.done && intro.dex === CELEBI && intro.t < CELEBI_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === ENTEI && intro.t < ((intro.mark && intro.mark.FRAME) || 99)) return null;
    if (intro && !intro.done && intro.dex === RAIKOU && intro.t < RAIKOU_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === SUICUNE && intro.t < SUICUNE_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === KYOGRE && intro.t < KYOGRE_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === GROUDON && intro.t < GROUDON_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === REGIROCK && intro.t < REGIROCK_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === REGICE && intro.t < REGICE_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === REGISTEEL && intro.t < REGISTEEL_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === LATIOS && intro.t < LATI_T.FRAME - 0.4) return null;
    if (intro && !intro.done && intro.dex === JIRACHI && intro.t < JR_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === XERNEAS && intro.t < XR_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === YVELTAL && intro.t < YV_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === DIALGA && intro.t < DG_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === PALKIA && intro.t < PK_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === REGIGIGAS && intro.t < RX_T.FRAME + 1.4) return null;
    if (intro && !intro.done && intro.dex === GIRATINA && intro.t < GT_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === HOOH && intro.t < HOOH_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === MOLTRES && intro.t < MOLTRES_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === ZAPDOS && intro.t < ZAPDOS_T.FRAME) return null;
    if (intro && !intro.done && intro.dex === ARTICUNO && intro.t < ARTIC_T.FRAME) return null;
  }

  function mewSmooth(u) {
    u = G.U.clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  }

  /** Olhos fechados, sorriso e pontos de luz: a folha do Mew não tem esses quadros. */
  function drawMewMarks(ctx, x, y, scale, xf, frame) {
    if (!xf || (!xf.eyes && !xf.smile && !(xf.glow > 0.03))) return;
    const k = G.Sprites.PX * (scale || 1);
    const base = ctx.globalAlpha;
    const bob = [0, 1, 2, 1][(frame | 0) % 4];
    const dot = (ax, ay, w, h, color, a) => {
      ctx.globalAlpha = base * a;
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.round(x + (ax - 15.5) * k),
        Math.round(y + (ay - bob - 31.5) * k),
        Math.max(1, Math.round(w * k)),
        Math.max(1, Math.round(h * k))
      );
    };
    if (xf.glow > 0.03) {
      const spots = [[11, 23], [22, 23], [12, 28], [21, 28], [9, 4]];
      for (const [ax, ay] of spots) {
        dot(ax - 1.1, ay - 1.1, 3.4, 3.4, '#ffd0ee', xf.glow * 0.55);
        dot(ax - 0.3, ay - 0.3, 1.8, 1.8, '#fff', xf.glow);
      }
    }
    if (xf.eyes) {
      dot(12.7, 15, 2.6, 3.05, '#ffc7d7', 1);
      dot(17.3, 15, 2.6, 3.05, '#ffc7d7', 1);
      dot(12.7, 17.15, 2.6, 0.7, '#e878a4', 1);
      dot(17.3, 17.15, 2.6, 0.7, '#e878a4', 1);
    }
    if (xf.smile) dot(14, 18.3, 3.3, 0.85, '#e07098', 1);
    ctx.globalAlpha = base;
  }

  function drawFloor(ctx) {
    drawEnteiFloor(ctx);
    drawRaikouFloor(ctx);
    drawSuicuneFloor(ctx);
    drawKyogreFloor(ctx);
    drawGroudonFloor(ctx);
    drawRegirockFloor(ctx);
    drawRegiceFloor(ctx);
    drawRegisteelFloor(ctx);
    drawLatiFloor(ctx);
    drawJirachiFloor(ctx);
    drawXerneasFloor(ctx);
    drawYveltalFloor(ctx);
    drawDialgaFloor(ctx);
    drawPalkiaFloor(ctx);
    drawRegigigasFloor(ctx);
    drawGiratinaFloor(ctx);
    drawHoohFloor(ctx);
    drawMoltresFloor(ctx);
    drawArticunoFloor(ctx);
    drawZapdosFloor(ctx);
    drawCelebiFloor(ctx);
    drawMewFloor(ctx);
  }

  function debugSeek(t) {
    if (!intro || intro.done) return;
    if (intro.dex === ZAPDOS) {
      intro.t = G.U.clamp(+t || 0, 0, ZAPDOS_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === MEW) {
      intro.t = G.U.clamp(+t || 0, 0, MEW_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === ARTICUNO) {
      intro.t = G.U.clamp(+t || 0, 0, ARTIC_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === MOLTRES) {
      intro.t = G.U.clamp(+t || 0, 0, MOLTRES_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === HOOH) {
      intro.t = G.U.clamp(+t || 0, 0, HOOH_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === KYOGRE) {
      intro.t = G.U.clamp(+t || 0, 0, KYOGRE_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === GIRATINA) {
      intro.t = G.U.clamp(+t || 0, 0, GT_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === REGIGIGAS) {
      intro.t = G.U.clamp(+t || 0, 0, RX_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === PALKIA) {
      intro.t = G.U.clamp(+t || 0, 0, PK_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === DIALGA) {
      intro.t = G.U.clamp(+t || 0, 0, DG_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === YVELTAL) {
      intro.t = G.U.clamp(+t || 0, 0, YV_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === XERNEAS) {
      intro.t = G.U.clamp(+t || 0, 0, XR_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === JIRACHI) {
      intro.t = G.U.clamp(+t || 0, 0, JR_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === LATIOS) {
      intro.t = G.U.clamp(+t || 0, 0, LATI_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === REGISTEEL) {
      intro.t = G.U.clamp(+t || 0, 0, REGISTEEL_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === REGICE) {
      intro.t = G.U.clamp(+t || 0, 0, REGICE_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === REGIROCK) {
      intro.t = G.U.clamp(+t || 0, 0, REGIROCK_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === GROUDON) {
      intro.t = G.U.clamp(+t || 0, 0, GROUDON_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === SUICUNE) {
      intro.t = G.U.clamp(+t || 0, 0, SUICUNE_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex === RAIKOU) {
      intro.t = G.U.clamp(+t || 0, 0, RAIKOU_T.END);
      intro.fired = {};
      intro.zapN = 0;
      intro.seeked = true;
      return;
    }
    if (intro.dex === ENTEI) {
      intro.t = G.U.clamp(+t || 0, 0, ENTEI_T.END);
      intro.fired = {};
      intro.seeked = true;
      return;
    }
    if (intro.dex !== CELEBI) return;
    intro.t = G.U.clamp(+t || 0, 0, CELEBI_T.END);
    intro.fired = {};
    intro.seeked = true;
  }

  /* ====================== ENTEI ======================
   * "O Imperador da Torre de Cristal". A arena escurece e as cores se drenam; um som grave e
   * brasas pulsam nas rachaduras; os cristais acendem por dentro, mostram uma silhueta e a
   * miragem de um palácio que se desfaz; Entei dá dois passos (calor, rachaduras acesas),
   * encara o jogador, ruge duas vezes (os cristais respondem, se apagam e se desfazem em
   * brasas), a arena reaparece sob a luz das rachaduras e ele se agacha e bufa.
   * Tudo sai de intro.t (debugSeek funciona). */
  const ENTEI_T = {
    BEAT1: 1.5, BEAT2: 2.9, BEAT3: 4.1, DARK: 3.6,
    LIGHT: 4.6, LIGHT_STEP: 0.4, RISE: 1.7, OUTER: 6.4,
    REFL: 7.4, PALACE: 7.6, SIL: 8.2, PAL_DIS: 9.6, PAL_END: 11.2,
    STEP1: 10.6, STEP2: 12.4, SETTLE: 13.7,
    ROAR: 15.6, ROAR_END: 17.8, FINAL: 18.3, OUT: 19.3,
    SHATTER: 19.9, SHATTER_END: 22.4, STANCE: 22.8,
    FRAME: 24.8, SNORT: 25.3, END: 27.0
  };
  /** Pedras 2×2 (canto compartilhado, em tiles a partir do centro). Livres o corredor sul do jogador e o centro. */
  const ENTEI_STONES = [[-9, 0], [9, 0], [-6, -6], [6, -6], [-3, -8], [3, -8], [-7, 5], [7, 5]];
  const ENTEI_PILLARS = ENTEI_STONES.map(([x, y]) => [x - 1, y - 1]);
  /** Cristais soltos do centro (somem no fim): posição em tiles, escala e semente. */
  const ENTEI_CRYSTALS = [
    { x: -4.3, y: -0.7, S: 0.95, seed: 3 }, { x: 4.5, y: -1.0, S: 1.0, seed: 8 },
    { x: -2.5, y: -3.9, S: 1.12, seed: 5 }, { x: 2.9, y: -3.8, S: 1.05, seed: 12 },
    { x: -3.9, y: 2.6, S: 0.72, seed: 14 }, { x: 4.1, y: 2.5, S: 0.76, seed: 21 }
  ].map(c => ({ ...c, d: Math.hypot(c.x, c.y) }));
  ENTEI_CRYSTALS.slice().sort((a, b) => a.d - b.d).forEach((c, k) => { c.k = k; });
  function enteiPillars() { return ENTEI_PILLARS; }

  function enteiPlan() { return { sil: null, floor: null, pal: null }; }

  /** Envelope 0..1: sobe rápido em t0 e desce depois de t1. */
  function enteiEnv(t, t0, t1, up, down) {
    return mewSmooth((t - t0) / (up || 0.3)) * (1 - mewSmooth((t - t1) / (down || 0.8)));
  }
  /** Quanto o cristal (que começa a acender em `start`) está aceso. { fill, lit } */
  function enteiLit(t, start, id) {
    const M = ENTEI_T;
    let fill = mewSmooth((t - start) / M.RISE);
    let lit = mewSmooth((t - start - 0.8) / 1.8) * 0.85;
    const f1 = enteiEnv(t, M.ROAR, M.ROAR + 1.6, 0.4, 0.9);
    const f2 = mewSmooth((t - M.FINAL) / 0.35);
    lit += Math.max(f1 * 0.55, f2 * 0.8);
    if (t > M.OUT - 0.55) {
      let ext = 0;
      if (t < M.OUT + 0.3) ext = (G.EnteiFX.hash(Math.floor(t * 16), id, 3) > 0.4 ? 1 : 0.2) * (1 - mewSmooth((t - M.OUT) / 0.3));
      lit *= ext;
      fill *= ext;
    }
    return { fill, lit };
  }
  /** Tremor (px) das estruturas: batidas, rugidos. */
  function enteiTrem(t) {
    const M = ENTEI_T;
    let a = 0;
    for (const b of [M.BEAT1, M.BEAT2, M.BEAT3]) if (t >= b && t < b + 0.45) a = Math.max(a, 0.5 * (1 - (t - b) / 0.45));
    a = Math.max(a, 1.4 * enteiEnv(t, M.ROAR, M.ROAR_END - 0.6, 0.3, 0.6));
    a = Math.max(a, 2.0 * enteiEnv(t, M.FINAL, M.OUT + 0.2, 0.3, 0.4));
    return a;
  }
  function enteiDark(t) {
    const M = ENTEI_T;
    let d = 0.62 * mewSmooth(t / M.DARK);
    d *= 1 - 0.3 * mewSmooth((t - M.LIGHT - 1) / 3);
    if (t > M.SHATTER) d *= 1 - 0.8 * mewSmooth((t - M.SHATTER) / (M.STANCE - M.SHATTER));
    if (t > M.FRAME) d *= 1 - mewSmooth((t - M.FRAME) / (M.END - 0.4 - M.FRAME));
    return d;
  }
  function enteiDesat(t) {
    const M = ENTEI_T;
    let d = 0.88 * mewSmooth(t / 3.4);
    d *= 1 - 0.85 * mewSmooth((t - M.LIGHT) / 3.4);
    if (t > M.STEP1) d *= 1 - mewSmooth((t - M.STEP1) / 1.5);
    return d;
  }
  /** Eventos de onda de calor/choque: [t0, alfa, velocidade (tiles/s), largura (tiles)]. */
  function enteiWaves() {
    const M = ENTEI_T;
    return [
      [M.BEAT1, 0.45, 5.5, 1.1], [M.BEAT2, 0.6, 6, 1.2], [M.BEAT3, 0.85, 6.5, 1.3],
      [M.STEP1 + 0.5, 1, 10, 1.4], [M.STEP2 + 0.55, 1.1, 10, 1.4],
      [M.ROAR, 1.1, 8, 1.3], [M.ROAR + 0.6, 0.8, 8, 1.2],
      [M.FINAL, 1.3, 9, 1.4], [M.FINAL + 0.5, 0.9, 9, 1.3],
      [M.SNORT, 0.4, 6, 1.0]
    ];
  }
  function enteiFloorState(t, now) {
    const M = ENTEI_T, ts = tile(), Rmax = ts * 11.4;
    const bump = (t0, amp, tau) => (t >= t0 ? amp * Math.exp(-(t - t0) / tau) : 0);
    let crackR = ts * lerp(0, 6.5, mewSmooth((t - M.BEAT1) / (M.STEP1 + 0.4 - M.BEAT1)));
    if (t > M.STEP1 + 0.5) crackR = Math.max(crackR, ts * (6.5 + 5.5 * mewSmooth((t - M.STEP1 - 0.5) / 0.9)));
    let level;
    if (t < M.BEAT1) level = 0;
    else if (t < M.STEP1 + 0.5) level = 0.12 + 0.18 * mewSmooth((t - M.BEAT1) / (M.STEP1 - M.BEAT1));
    else if (t < M.SHATTER) level = 0.36;
    else level = lerp(0.36, 0.74, mewSmooth((t - M.SHATTER) / (M.STANCE - M.SHATTER + 0.5)));
    let a = level + bump(M.BEAT1, 0.18, 0.5) + bump(M.BEAT2, 0.28, 0.6) + bump(M.BEAT3, 0.4, 0.7) +
      bump(M.STEP1 + 0.5, 0.75, 1.3) + bump(M.STEP2 + 0.55, 0.8, 1.5) + bump(M.ROAR, 0.9, 1.1) + bump(M.FINAL, 1.0, 1.0);
    if (t > M.STEP1) a += 0.04 * Math.sin(now * 2.1) + (t > M.STANCE ? 0.05 * Math.sin(now * 1.3 + 1) : 0);
    let sigilR = Rmax * mewSmooth((t - M.LIGHT) / (M.OUTER + 3 - M.LIGHT));
    let sA = 0.5 * mewSmooth((t - M.LIGHT) / 2.0) + 0.5 * Math.max(enteiEnv(t, M.ROAR, M.ROAR + 1.6, 0.4, 0.9) * 0.9, mewSmooth((t - M.FINAL) / 0.35));
    if (t > M.OUT) sA *= 1 - 0.65 * mewSmooth((t - M.OUT) / 0.4);
    if (t > M.SHATTER) sA = Math.max(sA, 0.52 * mewSmooth((t - M.SHATTER) / 1.8));
    const pulses = [];
    for (const [t0, amp, sp, w] of enteiWaves()) {
      if (t < t0) continue;
      const r = (t - t0) * sp * ts;
      if (r > Rmax) continue;
      pulses.push({ r, w: w * ts, a: amp * Math.pow(1 - r / Rmax, 0.6) });
    }
    return { crackR, crackA: Math.max(0, a), sigilR, sigilA: sA, pulses, soft: ts * 1.3 };
  }

  /** Posição do Entei: parado ao fundo (silhueta), dois passos, centro. */
  function enteiPose(t) {
    const M = ENTEI_T, ts = tile();
    const y0 = -2.6 * ts, y1 = -1.35 * ts;
    if (t < M.STEP1) return { y: y0, mode: 0 };
    if (t < M.STEP1 + 1.1) return { y: lerp(y0, y1, mewSmooth((t - M.STEP1) / 1.1)), mode: 1 };
    if (t < M.STEP2) return { y: y1, mode: 0 };
    if (t < M.STEP2 + 1.2) return { y: lerp(y1, 0, mewSmooth((t - M.STEP2) / 1.2)), mode: 1 };
    return { y: 0, mode: 0 };
  }

  function enteiSound(t) {
    const A = G.Audio, M = ENTEI_T;
    if (!A || !A.enteiAir) return;
    if (t >= M.FRAME) { A.enteiAir(-1, -1, 0); return; }
    const k = mewSmooth(t / M.DARK);
    let rum = 0.003 + 0.014 * k, sub = 0.002 + 0.016 * k, f = 38 + 14 * k;
    if (t >= M.SETTLE && t < M.ROAR) { rum = 0.0018; sub = 0.003; f = 44; }
    else if ((t >= M.ROAR && t < M.ROAR_END) || (t >= M.FINAL && t < M.OUT)) { rum = 0.022; sub = 0.026; f = 42; }
    else if (t >= M.OUT) { rum = 0.006; sub = 0.004; f = 46; }
    A.enteiAir(rum, sub, f);
  }

  function enteiCam(t, arena, pl, pos) {
    const ts = tile(), M = ENTEI_T;
    const px = pl ? pl.x : arena.x, py = pl ? pl.y : arena.y + ts * 6;
    if (t < M.LIGHT) return { x: arena.x, y: arena.y - ts * 0.9, z: lerp(0.84, 0.88, mewSmooth(t / M.LIGHT)), k: 1.4 };
    if (t < M.STEP1) {
      const u = mewSmooth((t - M.REFL) / (M.STEP1 - M.REFL));
      return { x: arena.x, y: arena.y - ts * lerp(1.0, 2.4, mewSmooth((t - M.LIGHT) / (M.PAL_DIS - M.LIGHT)) * (1 - u * 0.6)), z: lerp(0.88, 0.94, u), k: 1.3 };
    }
    if (t < M.SETTLE) {
      const u = mewSmooth((t - M.STEP1) / (M.SETTLE - M.STEP1));
      return { x: arena.x, y: arena.y - ts * 0.9 + pos.y * 0.55, z: lerp(0.95, 1.04, u), k: 1.6 };
    }
    if (t < M.FINAL) {
      const u = mewSmooth((t - M.SETTLE) / (M.ROAR - M.SETTLE));
      return { x: arena.x, y: arena.y - ts * 0.75, z: lerp(1.04, 1.24, u), k: 1.3 };
    }
    if (t < M.SHATTER) return { x: arena.x, y: arena.y - ts * 0.8, z: 1.26, k: 1.8 };
    if (t < M.FRAME) {
      const u = mewSmooth((t - M.SHATTER) / 2.6);
      return { x: arena.x, y: arena.y - ts * lerp(0.8, 1.1, u), z: lerp(1.26, 0.92, u), k: 1.4 };
    }
    const u = mewSmooth((t - M.FRAME) / Math.max(0.2, M.END - M.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y - ts * 1.1, (arena.y + py) / 2, u), z: lerp(0.92, 1, u), k: 2.0 };
  }

  function enteiOnce(key, fn) {
    if (intro.fired[key]) return;
    intro.fired[key] = 1;
    fn();
  }

  function updateEnteiIntro(dt, arena) {
    const M = ENTEI_T;
    if (!intro.plan) intro.plan = enteiPlan();
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    enteiSound(t);
    const A = G.Audio;
    const e = bossEnt();
    const pose = enteiPose(t);
    const ex = arena.x, ey = arena.y + pose.y;
    const live = !intro.seeked;
    if (A && live) {
      [M.BEAT1, M.BEAT2, M.BEAT3].forEach((b, i) => {
        if (t >= b) enteiOnce('beat' + i, () => { A.enteiBeat(0.55 + i * 0.3); if (G.Camera) G.Camera.kick(0.12 + i * 0.1); });
      });
      for (const c of ENTEI_CRYSTALS) if (t >= M.LIGHT + c.k * M.LIGHT_STEP) enteiOnce('ch' + c.k, () => A.enteiChime(c.k / 5));
      ENTEI_PILLARS.forEach((p, i) => { if (t >= M.OUTER + i * 0.3) enteiOnce('pc' + i, () => A.enteiChime((i % 7) / 6)); });
      const shock = (key, t0, big) => {
        if (t < t0) return;
        enteiOnce(key, () => {
          A.enteiStep();
          if (G.Camera) G.Camera.kick(big ? 0.8 : 0.5);
          if (G.FX) {
            G.FX.burst(ex, ey - 3, '#ffb347', big ? 16 : 10, big ? 130 : 90);
            G.FX.burst(ex, ey - 2, '#ff6a20', 8, 70);
            G.FX.ring(ex, ey, 0, big ? 70 : 46, '#ffc060', 0.4, 3);
          }
        });
      };
      shock('st1', M.STEP1 + 0.5, false);
      shock('st2', M.STEP2 + 0.55, true);
      if (t >= M.ROAR) enteiOnce('roar', () => { A.enteiRoar(0); if (G.Camera) G.Camera.kick(1.1); });
      if (t >= M.FINAL) enteiOnce('final', () => { A.enteiRoar(1); if (G.Camera) G.Camera.kick(1.4); });
      if (t >= M.SHATTER - 0.3) enteiOnce('shatter', () => A.enteiShatter());
      if (t >= M.SNORT) enteiOnce('snort', () => A.enteiSnort());
    }
    if (G.Camera) {
      if (t >= M.ROAR && t < M.ROAR_END - 0.4) G.Camera.kick(dt * 1.6);
      if (t >= M.FINAL && t < M.OUT + 0.3) G.Camera.kick(dt * 2.4);
    }
    if (t >= M.FRAME) enteiOnce('say', () => { if (G.Spawner) G.Spawner.say('¡Entei, el Emperador de la Torre de Cristal, te desafía!', 2.6, true); });

    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = ex;
      e.y = ey;
      e.jumpLift = 0;
      e.anim.dir = 0;
      if (t >= M.ROAR && t < M.ROAR_END) enteiOnce('roarAnim', () => { e.anim.loop('Idle', 0.2); e.anim.play('Attack', { speed: 0.45 }); });
      else if (t >= M.FINAL && t < M.SHATTER_END) enteiOnce('finalAnim', () => { e.anim.loop('Idle', 0.2); e.anim.play('Attack', { speed: 0.38 }); });
      else if (pose.mode === 1) { e.anim.once = false; e.anim.loop('Walk', 0.55); }
      else if (t >= M.STANCE) { e.anim.once = false; e.anim.loop('Charge', 0.3); }
      else if (!e.anim.busy()) { e.anim.once = false; e.anim.loop('Idle', 0.22); }
      e.anim.update(dt);
      // silhueta que se revela: escura com borda de brasa, depois cor cheia
      const sa = mewSmooth((t - M.SIL) / 1.8) * 0.92;
      const core = mewSmooth((t - M.STEP1 - 0.2) / (M.STEP2 + 0.8 - M.STEP1));
      e.cineHide = t < M.SIL;
      e.cineXform = {
        rot: 0,
        alpha: core >= 0.995 ? 1 : lerp(sa, 1, core),
        ground: e.y, shade: core >= 0.995 ? 0 : 1, core,
        rim: sa * (1 - core * 0.85) * (0.4 + 0.12 * Math.sin(t * 3))
      };
    }
    if (G.Camera) {
      const goal = enteiCam(t, arena, pl, { y: pose.y });
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.x = arena.x;
      e.y = arena.y;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.enteiAir) A.enteiAir(-1, -1, 0);
  }

  /** Tempo da cena: o da intro; depois dela segue correndo (rachaduras vivas, pilares apagados). */
  function enteiT() {
    if (!intro || intro.dex !== ENTEI) return 999;
    if (!intro.done) return intro.t;
    return ENTEI_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }

  function enteiFloorOf(plan) {
    if (plan.floor) return plan.floor;
    const ts = tile();
    const pc = ENTEI_STONES.map(([x, y]) => [(x - 0.5) * ts, (y - 0.5) * ts]);
    const cc = ENTEI_CRYSTALS.map(c => [c.x * ts, c.y * ts]);
    plan.floor = G.EnteiFX.makeFloor(ts, (px, py) =>
      pc.some(q => Math.hypot(px - q[0], py - q[1]) < ts * 2.3) ||
      cc.some(q => Math.hypot(px - q[0], py - q[1]) < ts * 1.7) ||
      (Math.abs(px) < ts * 2.4 && py > ts * 3.2));
    return plan.floor;
  }

  function drawEnteiFloor(ctx) {
    if (!intro || intro.dex !== ENTEI || !intro.plan) return;
    const arena = arenaOf();
    if (!arena) return;
    const plan = intro.plan, FX = G.EnteiFX, M = ENTEI_T;
    const t = enteiT(), now = performance.now() / 1000, ts = tile();
    const ax = arena.x, ay = arena.y;
    const F = enteiFloorOf(plan);
    ctx.save();
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawFloorGlow(ctx, F, ax, ay, enteiFloorState(t, now));
    // miragem do palácio de cristal, atrás de tudo
    if (!intro.done && t > M.PALACE - 0.1 && t < M.PAL_END + 0.5) {
      if (!plan.pal) plan.pal = FX.makePalace();
      const k = mewSmooth((t - M.PALACE) / 1.6);
      const glitch = 0.35 + 0.65 * mewSmooth((t - M.PAL_DIS + 0.4) / 1.5);
      FX.drawPalace(ctx, plan.pal, ax, ay - ts * 3.0, k, now, glitch, mewSmooth((t - M.PAL_DIS) / (M.PAL_END - M.PAL_DIS)));
    }
    // anéis de calor
    for (const [t0, amp, sp] of enteiWaves()) {
      if (t < t0 || t > t0 + 1.4) continue;
      const age = t - t0;
      const src = t0 >= M.SNORT ? { x: ax, y: ay - ts * 0.3 } : { x: ax, y: ay + (t0 < M.STEP2 ? -1.35 * ts : 0) };
      if (t0 < M.STEP1) continue;
      FX.drawHeatRing(ctx, src.x, src.y, age * sp * ts * 0.8, amp * (1 - age / 1.4) * 0.75, 2);
    }
    // luz das rachaduras sob as patas
    const e = bossEnt();
    if (e && !intro.done && t > M.SHATTER) FX.glow(ctx, e.x, e.y, ts * 2.4, ts * 1.0, 0.55 * mewSmooth((t - M.SHATTER) / 2.2), 'rgba(255,170,70,0.85)', 'rgba(235,70,20,0.26)');
    else if (e && !intro.done && t > M.STEP2 && t <= M.SHATTER) FX.glow(ctx, e.x, e.y, ts * 1.8, ts * 0.75, 0.3, 'rgba(255,150,60,0.8)', 'rgba(230,60,16,0.22)');
    // silhueta preta do sprite atual (para o reflexo nos cristais)
    if (e && !intro.done && t >= M.REFL - 0.2 && t < M.STEP2 + 1.5) plan.sil = FX.buildSil(e); else plan.sil = null;
    // brasas
    const emb = t < M.BEAT3 ? 0 : t < M.STEP1 ? 0.25 : t < M.SHATTER ? 0.55 : 0.8;
    FX.drawEmbers(ctx, ax, ay, F, emb, now);
    ctx.restore();
  }

  function drawEnteiAir(ctx) {
    if (!intro || intro.done || intro.dex !== ENTEI || !intro.plan) return;
    const arena = arenaOf();
    if (!arena) return;
    const FX = G.EnteiFX, M = ENTEI_T, t = intro.t, ts = tile(), now = performance.now() / 1000;
    const ax = arena.x, ay = arena.y;
    ctx.save();
    // luzes que se soltam dos cristais que se desfazem
    if (t >= M.SHATTER) {
      const dur = M.SHATTER_END - M.SHATTER - 1.0;
      for (const c of ENTEI_CRYSTALS) {
        FX.drawCrystalMotes(ctx, FX.makeCrystal(c.seed, c.S), ax + c.x * ts, ay + c.y * ts, t, M.SHATTER + c.k * 0.07, dur);
      }
      ENTEI_STONES.forEach(([x, y], i) => {
        FX.drawCrystalMotes(ctx, FX.makeCrystal(100 + i, 1.0), ax + (x - 0.5) * ts, ay + (y - 0.5) * ts + ts * 0.4, t, M.SHATTER + i * 0.07, dur);
      });
    }
    const e = bossEnt();
    if (e && t >= M.STEP1) {
      const bh = e.bodyH || 52;
      const boost = Math.max(enteiEnv(t, M.ROAR, M.ROAR_END - 0.5, 0.3, 0.7), enteiEnv(t, M.FINAL, M.OUT + 0.4, 0.3, 0.8) * 1.2);
      const mane = mewSmooth((t - M.STEP2 - 0.3) / 1.6) * (1 - mewSmooth((t - (M.END - 0.5)) / 0.5));
      FX.drawMane(ctx, e.x, e.y, bh, now, mane, boost);
      FX.drawFaceLight(ctx, e.x, e.y, bh, mewSmooth((t - M.STEP2) / 1.2) * (0.5 + boost * 0.5), now);
      FX.drawHeatWaves(ctx, e.x, e.y, bh, now, mewSmooth((t - M.SETTLE) / 1.5) * 0.75);
      if (t >= M.SNORT) FX.drawSnort(ctx, e.x, e.y, bh, (t - M.SNORT) / 0.9, now);
    }
    ctx.restore();
  }

  /** Pilares (pedra de obsidiana com coroa de cristal) e cristais soltos: ordenados por y com os personagens. */
  function enteiDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'entei' || !G.EnteiFX) return [];
    if (a._enteiDraw) return a._enteiDraw;
    const ts = tile(), FX = G.EnteiFX, M = ENTEI_T;
    const list = [];
    ENTEI_PILLARS.forEach((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      const stump = FX.makeStump(i + 1), crown = FX.makeCrystal(100 + i, 1.0);
      list.push({
        y: cy + ts * 0.95,
        draw(ctx) {
          const t = enteiT(), now = performance.now() / 1000;
          const L = enteiLit(t, M.OUTER + i * 0.3, 50 + i);
          const dis = mewSmooth((t - M.SHATTER - i * 0.07) / (M.SHATTER_END - M.SHATTER - 1.0));
          const ember = 0.3 + 0.7 * Math.min(1, L.lit * 1.2) + (t > M.SHATTER_END ? 0.15 : 0);
          FX.drawStump(ctx, stump, cx, cy + ts * 0.95, ember, now);
          if (L.lit > 0.05) FX.drawStumpGlow(ctx, cx, cy + ts * 0.95, Math.min(0.7, L.lit * 0.45));
          if (dis < 0.999) FX.drawCrystal(ctx, crown, cx, cy + ts * 0.4, { now, lit: L.lit, fill: L.fill, trem: enteiTrem(t), dis, vein: 0 });
        }
      });
    });
    ENTEI_CRYSTALS.forEach(c => {
      const cx = a.x + c.x * ts, cy = a.y + c.y * ts;
      const C = FX.makeCrystal(c.seed, c.S);
      list.push({
        y: cy,
        draw(ctx) {
          const t = enteiT(), now = performance.now() / 1000;
          if (t < M.BEAT1 - 0.5 || t > M.SHATTER_END) { if (t > M.SHATTER_END) return; }
          const L = enteiLit(t, M.LIGHT + c.k * M.LIGHT_STEP, c.k);
          const dis = mewSmooth((t - M.SHATTER - c.k * 0.07) / (M.SHATTER_END - M.SHATTER - 1.0));
          const plan = intro && intro.plan;
          const refl = mewSmooth((t - M.REFL) / 1.2) * (1 - mewSmooth((t - M.STEP1) / 1.6));
          const e = bossEnt();
          FX.drawCrystal(ctx, C, cx, cy, {
            now, lit: L.lit, fill: L.fill, trem: enteiTrem(t), dis, vein: 0,
            refl: plan && plan.sil ? refl : 0, sil: plan && plan.sil, silDx: e ? (e.x - cx) / 2 * 0.5 : 0
          });
        }
      });
    });
    a._enteiDraw = list;
    return list;
  }

  function drawEnteiOverlay(ctx, w, h) {
    if (!intro || intro.dex !== ENTEI || !intro.plan) return;
    const t = intro.t, M = ENTEI_T;
    let flash = 0;
    const f = (t0, a, tau) => { if (t >= t0) flash += a * Math.exp(-(t - t0) / tau); };
    f(M.STEP1 + 0.5, 0.09, 0.3); f(M.STEP2 + 0.55, 0.12, 0.35); f(M.ROAR, 0.2, 0.45); f(M.FINAL, 0.28, 0.5); f(M.OUT + 0.3, 0.16, 0.4);
    G.EnteiFX.drawGrade(ctx, w, h, {
      dark: enteiDark(t), desat: enteiDesat(t),
      warm: t > M.SHATTER ? 0.8 * mewSmooth((t - M.SHATTER) / 2.5) * (1 - mewSmooth((t - M.FRAME) / 1.8)) : 0,
      flash
    });
  }

  /* ====================== RAIKOU ======================
   * Entrada: escurece, vento, trovão longe, batida no chão, arcos que correm
   * pelas pedras até o centro, raio, encara o jogador, ruge com onda de choque,
   * corre uma volta parcial e freia. Tudo sai de intro.t (debugSeek funciona). */
  const RAIKOU_T = {
    DARK: 2.1,
    FAR: 2.7,
    HUSH: 3.5,
    THUMP: 4.3,
    ARC0: 5.0,
    ARC_STEP: 0.41,
    ARC_TRAVEL: 0.95,
    CHARGE: 8.2,
    STRIKE: 9.0,
    LOOK: 10.5,
    ROAR: 11.4,
    ROAR_END: 13.2,
    DASH: 13.2,
    DASH_END: 15.1,
    FINAL: 15.9,
    LIGHT: 16.2,
    FRAME: 16.7,
    END: 17.8
  };
  const RAIKOU_ARCS = 8;
  /** Monólitos 2×2 (centro = canto compartilhado, em tiles a partir do centro). Livres o corredor do jogador (sul) e a pista da corrida. */
  const RAIKOU_STONES = [[-9, -1], [-6, -7], [0, -9], [6, -7], [9, -1], [-7, 6], [7, 6]];
  const RAIKOU_PILLARS = RAIKOU_STONES.map(([x, y]) => [x - 1, y - 1]);
  const RAIKOU_ARC_ORDER = [2, 5, 0, 3, 6, 1, 4, 5];
  /** Chegadas de arco em que a silhueta aparece no clarão: [índice do arco, duração]. */
  const RAIKOU_SIL = [[2, 0.1], [3, 0.12], [4, 0.12], [5, 0.18], [6, 0.22], [7, 0.34]];
  const RAIKOU_DASH_K = 2.1;
  function raikouPillars() { return RAIKOU_PILLARS; }

  function raikouPlan(arena) {
    const ts = tile(), FX = G.RaikouFX, M = RAIKOU_T;
    const stones = RAIKOU_STONES.map(([x, y]) => ({ x: (x - 0.5) * ts, y: (y - 0.5) * ts }));
    const arcs = [];
    for (let i = 0; i < RAIKOU_ARCS; i++) {
      const k = RAIKOU_ARC_ORDER[i];
      const s = stones[k];
      const d = Math.hypot(s.x, s.y);
      const rot = i === 7 ? 0.5 : 0;
      const ox0 = s.x - (s.x / d) * ts * 1.5, oy0 = s.y - (s.y / d) * ts * 1.5 + ts * 0.5;
      const ox = ox0 * Math.cos(rot) - oy0 * Math.sin(rot), oy = ox0 * Math.sin(rot) + oy0 * Math.cos(rot);
      const arc = FX.makeArc(ox, oy, 40 + i * 13, ts);
      arc.stone = k;
      arc.t0 = M.ARC0 + i * M.ARC_STEP;
      arcs.push(arc);
    }
    // percurso da corrida: sai do centro, abre para o oeste, sobe a trilha e volta ao centro
    const R = ts * 7.2, th0 = 200 * Math.PI / 180, th1 = 380 * Math.PI / 180;
    const bez = (p0, c, p1, u) => [
      (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p1[0],
      (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p1[1]
    ];
    const E0 = [Math.cos(th0) * R, Math.sin(th0) * R], T0 = [-Math.sin(th0), Math.cos(th0)];
    const C0 = [E0[0] - T0[0] * ts * 4.2, E0[1] - T0[1] * ts * 4.2];
    const E1 = [Math.cos(th1) * R, Math.sin(th1) * R], T1 = [-Math.sin(th1), Math.cos(th1)];
    const C1 = [E1[0] + T1[0] * ts * 3.4, E1[1] + T1[1] * ts * 3.4];
    const path = [];
    for (let i = 0; i <= 40; i++) path.push(bez([0, 0], C0, E0, i / 40));
    const ringStart = path.length - 1;
    for (let i = 1; i <= 120; i++) { const th = lerp(th0, th1, i / 120); path.push([Math.cos(th) * R, Math.sin(th) * R]); }
    for (let i = 1; i <= 40; i++) path.push(bez(E1, C1, [0, 0], i / 40));
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const dash = { path, cum, L: cum[cum.length - 1], s0: cum[ringStart], R, th0, th1 };
    // eventos de clarão: { t0, a, tau, c:[r,g,b] }
    const blue = [120, 160, 255], violet = [170, 110, 255], white = [255, 255, 255], pale = [190, 190, 255];
    const flashes = [
      { t0: M.FAR, a: 0.1, tau: 0.5, c: pale }, { t0: M.FAR + 0.3, a: 0.07, tau: 0.4, c: pale }
    ];
    arcs.forEach((a, i) => {
      flashes.push({ t0: a.t0, a: 0.05, tau: 0.12, c: i % 2 ? violet : blue });
      flashes.push({ t0: a.t0 + M.ARC_TRAVEL, a: 0.2 + 0.03 * i, tau: 0.15, c: i % 2 ? blue : violet });
    });
    flashes.push(
      { t0: M.STRIKE, a: 1, tau: 0.17, c: white }, { t0: M.STRIKE + 0.09, a: 0.5, tau: 0.1, c: white },
      { t0: M.STRIKE + 0.27, a: 0.28, tau: 0.1, c: blue },
      { t0: M.FINAL, a: 0.6, tau: 0.13, c: white }, { t0: M.FINAL + 0.09, a: 0.34, tau: 0.09, c: blue },
      { t0: M.FINAL + 0.18, a: 0.5, tau: 0.1, c: white }, { t0: M.FINAL + 0.31, a: 0.34, tau: 0.12, c: violet }
    );
    for (let k = 0; k < 4; k++) flashes.push({ t0: M.ROAR + 0.12 + k * 0.46, a: 0.1, tau: 0.16, c: violet });
    // ondas de choque no chão
    const shocks = [
      { t0: M.THUMP, v: 520, maxR: ts * 5.2, seed: 1, dust: 20 },
      { t0: M.STRIKE, v: 900, maxR: ts * 9.6, seed: 2, dust: 56, tint: '#8fd8ff' },
      { t0: M.DASH_END - 0.4, v: 320, maxR: ts * 2.4, seed: 8, dust: 12 },
      { t0: M.FINAL + 0.05, v: 720, maxR: ts * 10, seed: 9, dust: 30, tint: '#8fd8ff' }
    ];
    for (let k = 0; k < 4; k++) shocks.push({ t0: M.ROAR + 0.12 + k * 0.46, v: 330, maxR: ts * 9.4, seed: 3 + k, dust: 34, tint: '#c9a8ff' });
    const hops = shocks.map(s => ({ t0: s.t0, v: s.v, amp: s.seed === 2 ? 26 : s.seed === 1 ? 3 : s.seed === 9 ? 18 : s.seed === 8 ? 5 : 15 }));
    const pebbles = FX.makePebbles(ts, 23, (x, y) => {
      if (Math.hypot(x, y - ts * 6) < ts * 1.8) return true;
      for (const s of stones) if (Math.hypot(x - s.x, y - s.y) < ts * 1.7) return true;
      return false;
    });
    // vento: deslocamento acumulado (px), integrando a velocidade do vento
    const wind = [0];
    const step = 0.05;
    for (let i = 0; i < Math.ceil((M.END + 1) / step); i++) {
      const w = raikouWind(i * step);
      wind.push(wind[i] + w.I * w.s * 400 * step);
    }
    const final = [[-5, -3], [5.5, -2.2], [-3, -6.2], [3.2, 3.2], [-6, 2.4], [0.6, -4.2]].map(([x, y]) => [x * ts, y * ts]);
    return { stones, arcs, dash, flashes, shocks, hops, pebbles, wind, final, step };
  }

  function raikouWind(t) {
    const M = RAIKOU_T;
    const sm = u => mewSmooth(G.U.clamp(u, 0, 1));
    let I = 0, s = 1;
    if (t < M.FAR) I = sm(t / 1.7);
    else if (t < M.HUSH) I = lerp(1, 0.06, sm((t - M.FAR - 0.1) / (M.HUSH - M.FAR)));
    else if (t < M.CHARGE) I = 0.05;
    else if (t < M.STRIKE) { I = sm((t - M.CHARGE) / 0.8) * 0.75; s = -1; }
    else if (t < M.LOOK) I = Math.max(0, 1 - (t - M.STRIKE) / 0.9) * 0.9;
    else if (t < M.ROAR) I = 0.03;
    else if (t < M.ROAR_END) I = Math.max(0, 1 - Math.abs((t - M.ROAR - 0.5) / 1.2)) * 0.85;
    else if (t < M.DASH_END) I = sm((t - M.DASH) / 0.3) * 0.7 * (1 - sm((t - M.DASH - 0.8) / 1.1));
    else if (t >= M.FINAL) I = Math.max(0, 1 - (t - M.FINAL) / 1.0) * 0.8;
    return { I, s };
  }
  function raikouWindD(plan, t) {
    const k = t / plan.step, i = Math.min(plan.wind.length - 2, Math.max(0, Math.floor(k)));
    return lerp(plan.wind[i], plan.wind[i + 1], k - i);
  }

  function raikouDark(t) {
    const M = RAIKOU_T;
    if (t < M.DARK) return mewSmooth(t / M.DARK) * 0.5;
    if (t < M.LIGHT) return 0.5;
    return 0.5 * (1 - mewSmooth((t - M.LIGHT) / (M.END - 0.4 - M.LIGHT)));
  }

  function raikouFlash(plan, t) {
    let a = 0, r = 0, g = 0, b = 0;
    for (const f of plan.flashes) {
      const dt = t - f.t0;
      if (dt < 0 || dt > f.tau * 6) continue;
      const v = f.a * Math.exp(-dt / f.tau);
      a += v; r += f.c[0] * v; g += f.c[1] * v; b += f.c[2] * v;
    }
    if (a <= 0.002) return null;
    return { a: Math.min(1, a), rgb: `${Math.round(r / a)},${Math.round(g / a)},${Math.round(b / a)}` };
  }

  /** Posição do Raikou na corrida (relativa ao centro). */
  function raikouDashAt(dash, t) {
    const M = RAIKOU_T;
    const u = G.U.clamp((t - M.DASH) / (M.DASH_END - M.DASH), 0, 1);
    const f = 1 - Math.pow(1 - u, RAIKOU_DASH_K);
    const s = f * dash.L;
    const cum = dash.cum;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid; else hi = mid; }
    const a = dash.path[lo], b = dash.path[hi];
    const k = (s - cum[lo]) / Math.max(0.001, cum[hi] - cum[lo]);
    const speed = RAIKOU_DASH_K * Math.pow(1 - u, RAIKOU_DASH_K - 1) * dash.L / (M.DASH_END - M.DASH);
    return {
      x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k),
      ang: Math.atan2(b[1] - a[1], b[0] - a[0]), u, speed, peak: RAIKOU_DASH_K * dash.L / (M.DASH_END - M.DASH)
    };
  }
  /** Instante em que o Raikou passa pelo ângulo th da trilha. */
  function raikouPass(dash, th) {
    const M = RAIKOU_T;
    let a = th;
    if (a < dash.th0) a += Math.PI * 2 * Math.ceil((dash.th0 - a) / (Math.PI * 2));
    if (a > dash.th1) return null;
    const s = dash.s0 + dash.R * (a - dash.th0);
    const f = G.U.clamp(s / dash.L, 0, 1);
    return M.DASH + (1 - Math.pow(1 - f, 1 / RAIKOU_DASH_K)) * (M.DASH_END - M.DASH);
  }

  function raikouRoarPulse(t) {
    const M = RAIKOU_T;
    if (t < M.ROAR + 0.12 || t > M.ROAR_END) return 0;
    const q = ((t - M.ROAR - 0.12) / 0.46) % 1;
    return Math.pow(1 - q, 2.2);
  }

  function raikouAura(t) {
    const M = RAIKOU_T;
    if (t < M.STRIKE) return 0;
    if (t < M.LOOK) return lerp(1, 0.8, (t - M.STRIKE) / (M.LOOK - M.STRIKE));
    if (t < M.ROAR) return 0.85;
    if (t < M.ROAR_END) return 0.95;
    if (t < M.DASH_END) return 0.7;
    if (t < M.FINAL) return 0.8;
    return lerp(1, 0.5, G.U.clamp((t - M.FINAL) / 1.6, 0, 1));
  }

  function raikouCharge(plan, k, t) {
    const M = RAIKOU_T;
    if (t < M.STRIKE) {
      let n = 0;
      for (const a of plan.arcs) if (a.stone === k && t >= a.t0) n++;
      return Math.min(1, n * 0.36 + (t > M.CHARGE ? (t - M.CHARGE) / 0.8 * 0.5 : 0));
    }
    const base = t < M.FINAL ? 0.55 : 0.4;
    const hit = Math.max(0, 1 - (t - M.STRIKE) / 1.2) + (t >= M.FINAL ? Math.max(0, 1 - (t - M.FINAL) / 0.9) : 0);
    return Math.min(1, base + hit * 0.6 + raikouRoarPulse(t) * 0.4);
  }

  function raikouSealLevel(plan, t) {
    const M = RAIKOU_T;
    let v = 0;
    for (const a of plan.arcs) if (t >= a.t0 + M.ARC_TRAVEL) v += 0.1;
    if (t >= M.CHARGE) v += mewSmooth((t - M.CHARGE) / 0.8) * 0.3;
    if (t >= M.STRIKE) v = 1 - mewSmooth((t - M.STRIKE) / 1.4) * 0.55;
    v += raikouRoarPulse(t) * 0.5;
    if (t >= M.FINAL) v = Math.max(v, 1 - mewSmooth((t - M.FINAL) / 1.2) * 0.65);
    return Math.min(1, v);
  }

  function raikouOnce(key, fn) {
    if (intro.fired[key]) return;
    intro.fired[key] = 1;
    fn();
  }

  function raikouCam(t, arena, pl, pos) {
    const ts = tile(), M = RAIKOU_T;
    const px = pl ? pl.x : arena.x;
    const py = pl ? pl.y : arena.y + ts * 6;
    if (t < M.THUMP) return { x: arena.x, y: arena.y + ts * 1.2, z: 0.9, k: 1.4 };
    if (t < M.CHARGE) return { x: arena.x, y: arena.y + ts * 0.9, z: 0.92, k: 1.4 };
    if (t < M.STRIKE) return { x: arena.x, y: arena.y + ts * 0.6, z: 1.0, k: 1.8 };
    if (t < M.LOOK) return { x: arena.x, y: arena.y + ts * 0.3, z: 1.12, k: 2.4 };
    if (t < M.ROAR) return { x: arena.x, y: arena.y + ts * 0.5, z: 1.22, k: 1.2 };
    if (t < M.ROAR_END) return { x: arena.x, y: arena.y + ts * 0.7, z: lerp(1.22, 0.94, mewSmooth((t - M.ROAR) / 1.3)), k: 2.2 };
    if (t < M.DASH_END) return { x: arena.x + pos.x * 0.14, y: arena.y + ts * 0.7 + pos.y * 0.14, z: 0.8, k: 2.4 };
    if (t < M.FRAME) return { x: arena.x, y: arena.y + ts * 1.1, z: 0.86, k: 1.8 };
    const u = mewSmooth((t - M.FRAME) / Math.max(0.2, M.END - M.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y + ts * 1.1, (arena.y + py) / 2, u), z: lerp(0.86, 1, u), k: 2.1 };
  }

  function updateRaikouIntro(dt, arena) {
    const M = RAIKOU_T;
    if (!intro.plan) intro.plan = raikouPlan(arena);
    const plan = intro.plan;
    intro.mark = M;
    const t = intro.t;
    const ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    // som de fundo
    if (G.Audio && G.Audio.raikouAir) {
      if (t >= M.FRAME) G.Audio.raikouAir(-1, -1, 0);
      else {
        const w = raikouWind(t);
        const sub = t < M.CHARGE ? (t >= M.THUMP ? 0.006 : 0.004) : t < M.STRIKE ? lerp(0.008, 0.034, (t - M.CHARGE) / (M.STRIKE - M.CHARGE)) : 0.012 + raikouRoarPulse(t) * 0.012;
        G.Audio.raikouAir(0.004 + 0.05 * w.I, sub, 380 + 1100 * w.I);
      }
    }
    // marcos sonoros e de câmera
    const A = G.Audio;
    if (A && !intro.seeked) {
      if (t >= M.FAR) raikouOnce('far', () => A.raikouThunder('far'));
      if (t >= M.THUMP) raikouOnce('thump', () => { A.raikouThump(); if (G.Camera) G.Camera.kick(0.8); });
      plan.arcs.forEach((a, i) => {
        if (t >= a.t0) raikouOnce('az' + i, () => A.raikouZap(0.3 + 0.05 * i));
        if (t >= a.t0 + M.ARC_TRAVEL) raikouOnce('ar' + i, () => { A.raikouZap(0.75); if (G.Camera) G.Camera.kick(0.1 + 0.03 * i); });
      });
      if (t >= M.STRIKE) raikouOnce('strike', () => { A.raikouThunder('crack'); if (G.Camera) G.Camera.kick(1.7); });
      if (t >= M.STRIKE + 0.5 && t < M.LOOK) {
        const n = Math.floor((t - M.STRIKE) / 0.37);
        if (n !== intro.zapN) { intro.zapN = n; A.raikouZap(0.35 + 0.3 * G.U.hash(n, 5, 5)); }
      }
      if (t >= M.ROAR + 0.12) raikouOnce('roar', () => A.raikouRoar());
      for (let k = 0; k < 4; k++) {
        if (t >= M.ROAR + 0.12 + k * 0.46) raikouOnce('rp' + k, () => { if (G.Camera) G.Camera.kick(0.55); A.raikouZap(0.9); });
      }
      if (t >= M.DASH) raikouOnce('dash', () => { A.raikouDash(); if (G.Camera) G.Camera.kick(0.55); });
      if (t >= M.DASH_END - 0.55) raikouOnce('skid', () => { A.raikouSkid(); if (G.Camera) G.Camera.kick(0.4); });
      if (t >= M.FINAL) raikouOnce('final', () => { A.raikouThunder('final'); if (G.Camera) G.Camera.kick(1.4); });
    }
    if (t >= M.ROAR + 0.12 && t < M.ROAR_END && G.Camera) G.Camera.kick(dt * 1.4);
    if (t >= M.FRAME) raikouOnce('say', () => { if (G.Spawner) G.Spawner.say('¡Raikou ruge!', 2.2, true); });

    // o Raikou
    const e = bossEnt();
    let pos = { x: 0, y: 0, ang: Math.PI / 2, u: 0, speed: 0, peak: 1 };
    const dashing = t >= M.DASH && t < M.DASH_END;
    if (t >= M.DASH) pos = raikouDashAt(plan.dash, t);
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + pos.x;
      e.y = arena.y + pos.y;
      e.cineHide = t < M.STRIKE;
      if (t >= M.STRIKE && t < M.STRIKE + 0.14) e.flash = 0.1;
      if (t < M.LOOK) { e.anim.dir = 0; e.anim.loop('Idle', 0.35); }
      else if (t < M.ROAR) { e.anim.dir = 0; e.anim.loop('Charge', 0.3); }
      else if (t < M.DASH - 0.0) {
        e.anim.dir = 0;
        if (t >= M.ROAR + 0.05) raikouOnce('roarAnim', () => { e.anim.loop('Idle', 0.3); e.anim.play('Attack', { speed: 0.5 }); });
        if (t >= M.ROAR + 0.95) raikouOnce('roarAnim2', () => e.anim.play('Attack', { speed: 0.6 }));
        if (t < M.ROAR + 0.05) e.anim.loop('Charge', 0.3);
      } else if (dashing) {
        e.anim.once = false;
        e.anim.loop('Charge', 1.5);
        e.anim.dir = pos.u > 0.84 ? 0 : G.Sprites.dirFromAngle(pos.ang);
      } else {
        e.anim.once = false;
        e.anim.loop('Idle', 0.3);
        e.anim.dir = 0;
      }
      e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (G.Camera) {
      const goal = raikouCam(t, arena, pl, pos);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.x = arena.x;
      e.y = arena.y;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (G.Audio && G.Audio.raikouAir) G.Audio.raikouAir(-1, -1, 0);
  }

  function raikouFloorOf(arena, plan) {
    if (plan.floor) return plan.floor;
    plan.floor = G.RaikouFX.makeFloor(tile(), plan.stones, 11);
    return plan.floor;
  }

  function drawRaikouFloor(ctx) {
    if (!intro || intro.dex !== RAIKOU || !intro.plan) return;
    const arena = arenaOf();
    if (!arena) return;
    const plan = intro.plan, FX = G.RaikouFX, M = RAIKOU_T;
    const done = intro.done;
    const t = done ? M.END + 5 : intro.t;
    const now = performance.now() / 1000;
    const ts = tile();
    const F = raikouFloorOf(arena, plan);
    const ax = arena.x, ay = arena.y;
    ctx.save();
    FX.drawFloorBase(ctx, F, ax, ay);
    // cicatriz do raio
    if (!plan.scorch) plan.scorch = FX.makeScorch(ts, 5);
    if (t >= M.STRIKE) {
      const grow = mewSmooth((t - M.STRIKE) / 0.45);
      const hot = t < M.LIGHT ? Math.max(0.35, 1 - (t - M.STRIKE) / 4) : done ? 0.2 : lerp(0.35, 0.2, G.U.clamp((t - M.LIGHT) / 1.5, 0, 1));
      FX.drawScorch(ctx, plan.scorch, ax, ay, grow, hot, now);
    }
    // brilho da trilha, do selo e dos condutores
    const dash = plan.dash;
    const ringB = th => {
      let b = 0;
      if (t >= M.DASH && !done) {
        const tp = raikouPass(dash, th);
        if (tp != null && t >= tp) b = Math.exp(-(t - tp) * 2.6);
      }
      if (t >= M.STRIKE && t < M.LIGHT) b = Math.max(b, Math.max(0, 1 - (t - M.STRIKE) / 1.1) * 0.9);
      if (t >= M.FINAL && t < M.LIGHT + 1) b = Math.max(b, Math.max(0, 1 - (t - M.FINAL) / 0.9) * 0.9);
      b = Math.max(b, raikouRoarPulse(t) * 0.55);
      if (done) b = Math.max(b, 0.09 + 0.05 * Math.sin(now * 1.3 + th * 3));
      return b;
    };
    const sealB = done ? 0.16 + 0.08 * Math.sin(now * 1.7) : raikouSealLevel(plan, t) * (0.85 + 0.15 * Math.sin(now * 13));
    const condB = F.conds.map((_, k) => {
      if (k < 8) return sealB * 0.85;
      let b = 0;
      plan.arcs.forEach(a => {
        if (a.stone !== k - 8 || done) return;
        const d = t - a.t0;
        if (d >= 0 && d < 1.4) b = Math.max(b, 1 - d / 1.4);
      });
      return Math.max(b, raikouCharge(plan, k - 8, done ? 999 : t) * 0.5 * (t >= M.STRIKE ? 1 : 0.25));
    });
    FX.drawFloorGlow(ctx, F, ax, ay, ringB, sealB, condB);
    // arcos pelo chão
    if (!done && t >= M.ARC0 && t < M.CHARGE + 0.6) {
      const frame = Math.floor(now * 22);
      plan.arcs.forEach((a, i) => {
        const u = (t - a.t0) / M.ARC_TRAVEL;
        if (u < 0 || u > 1.5) return;
        const head = Math.pow(G.U.clamp(u, 0, 1), 1.5);
        const tail = Math.pow(G.U.clamp(u - 0.38, 0, 1), 1.5);
        const al = 0.85 + 0.15 * G.U.hash(frame, i, 3);
        FX.drawArc(ctx, ax, ay, a, head, tail, frame, al, i % 2 ? FX.PAL_VIOLET : FX.PAL_BLUE);
        if (u > -0.05 && u < 0.5) {
          FX.glow(ctx, ax + a.ox, ay + a.oy, 40, 18, (0.5 - u) * 1.2, 'rgba(200,225,255,0.9)', 'rgba(100,120,255,0.3)');
          FX.sparks(ctx, ax + a.ox, ay + a.oy, t - a.t0, 9, a.seed, 90, 0.5);
        }
        const tA = a.t0 + M.ARC_TRAVEL;
        if (t >= tA && t < tA + 0.5) {
          FX.sparks(ctx, ax, ay, t - tA, 10, a.seed + 3, 110, 0.5);
          FX.glow(ctx, ax, ay, 52, 26, (1 - (t - tA) / 0.5) * 0.6, 'rgba(210,230,255,0.9)', 'rgba(110,100,255,0.3)');
        }
      });
    }
    // ondas de choque e pedrinhas
    if (!done) {
      for (const s of plan.shocks) FX.shock(ctx, ax, ay, t, s);
    }
    FX.drawPebbles(ctx, ax, ay, done ? 99 : t, plan.pebbles, plan.hops);
    // brasas do rastro
    if (!done && t >= M.DASH) {
      FX.drawDashEmbers(ctx, ax, ay, tt => raikouDashAt(dash, tt), t, M.DASH, M.DASH_END);
    }
    ctx.restore();
  }

  function drawRaikouAir(ctx) {
    if (!intro || intro.done || intro.dex !== RAIKOU || !intro.plan) return;
    const arena = arenaOf();
    if (!arena) return;
    const plan = intro.plan, FX = G.RaikouFX, M = RAIKOU_T, t = intro.t;
    const ax = arena.x, ay = arena.y, ts = tile();
    const e = bossEnt();
    const frame = Math.floor(performance.now() / 1000 * 20);
    ctx.save();
    // vento
    const w = raikouWind(t);
    FX.drawWind(ctx, ax, ay, raikouWindD(plan, t), w.I, ts);
    // eletricidade estática subindo do chão enquanto o centro se carrega
    if (t >= M.CHARGE - 0.2 && t < M.STRIKE) {
      const cu = G.U.clamp((t - M.CHARGE) / (M.STRIKE - M.CHARGE), 0, 1);
      FX.glow(ctx, ax, ay - 6, lerp(24, 110, cu), lerp(14, 60, cu), 0.15 + cu * 0.85, 'rgba(230,240,255,0.95)', 'rgba(110,110,255,0.34)');
      for (let i = 0; i < 18; i++) {
        const hs = G.U.hash(i, frame, 31);
        if (hs < 0.35) continue;
        const a = G.U.hash(i, 3, 31) * Math.PI * 2, d = (0.5 + G.U.hash(i, 4, 31) * 3.2) * ts;
        const x = ax + Math.cos(a) * d, y = ay + Math.sin(a) * d * 0.62;
        const h = (8 + 30 * G.U.hash(i, frame, 32)) * (0.3 + cu);
        FX.line(ctx, x, y, x + (hs - 0.65) * 8, y - h, hs > 0.7 ? '#fff6b0' : '#8fd8ff', 0.5 + 0.4 * cu, 1);
      }
      if (t >= M.STRIKE - 0.3) {
        // líder escalonado: um fio fraco desce do céu um instante antes do raio
        const lu = G.U.clamp((t - (M.STRIKE - 0.3)) / 0.3, 0, 1);
        const pts = FX.jag(ax, ay - 780, ax + (G.U.hash(frame, 1, 41) - 0.5) * 24, ay - 780 + 780 * lu, 22, 14, 41 + frame);
        FX.bolt(ctx, pts, 0.55, FX.PAL_VIOLET, false);
      }
    }
    // o raio
    if (t >= M.STRIKE && t < M.STRIKE + 0.5 && G.VFX) {
      const k = (t - M.STRIKE) / 0.5;
      const al = k < 0.3 ? 1 : k < 0.6 ? 0.7 : 0.3;
      G.VFX.drawSkyBolt(ctx, ax + 40, ay - 780, ax, ay - 4, 777, Math.floor(t * 24), al);
      if (k < 0.5) G.VFX.drawSkyBolt(ctx, ax - 60, ay - 700, ax - 4, ay - 4, 913, Math.floor(t * 24) + 3, al * 0.75, { amp: 22 });
      FX.glow(ctx, ax, ay - 10, 150 * (1 - k * 0.4), 80 * (1 - k * 0.4), (1 - k) * 0.9, 'rgba(255,255,255,0.95)', 'rgba(120,140,255,0.4)');
      FX.sparks(ctx, ax, ay - 6, t - M.STRIKE, 64, 17, 330, 0.9);
      FX.sparks(ctx, ax, ay - 6, t - M.STRIKE, 20, 19, 150, 1.1, 120);
    }
    // descarga final sobre a arena
    if (t >= M.FINAL && t < M.FINAL + 0.9 && G.VFX) {
      plan.final.forEach((p, i) => {
        const t0 = M.FINAL + [0, 0.07, 0.14, 0.22, 0.3, 0.37][i];
        const age = t - t0;
        if (age < 0 || age > 0.8) return;
        const x = ax + p[0], y = ay + p[1];
        if (age < 0.26) {
          const k = age / 0.26;
          G.VFX.drawSkyBolt(ctx, x + (i % 2 ? 36 : -36), y - 720, x, y, 200 + i * 31, Math.floor(t * 24) + i, k < 0.5 ? 1 : 0.55);
          FX.glow(ctx, x, y - 6, 80, 36, (1 - k) * 0.8, 'rgba(255,255,255,0.95)', 'rgba(120,140,255,0.35)');
        }
        FX.sparks(ctx, x, y - 4, age, 24, 60 + i, 210, 0.7);
        if (age < 0.5) FX.isoRing(ctx, x, y, age * 220, '#bfeaff', (1 - age / 0.5) * 0.8, 1);
      });
    }
    if (e) {
      const ex = e.x, ey = e.y;
      const bh = e.bodyH || 50;
      // silhueta nos clarões das chegadas dos arcos
      if (t < M.STRIKE) {
        for (const [i, dur] of RAIKOU_SIL) {
          const tA = M.ARC0 + i * M.ARC_STEP + M.ARC_TRAVEL;
          if (t < tA || t > tA + dur) continue;
          const k = (t - tA) / dur;
          const on = G.U.hash(Math.floor((t - tA) * 40), i, 3) > 0.18 ? 1 : 0.35;
          const al = (1 - k * 0.6) * on;
          ctx.save();
          for (const [ox, oy] of [[PXo(), 0], [-PXo(), 0], [0, PXo()], [0, -PXo()]]) {
            ctx.globalAlpha = al * 0.55;
            e.anim.draw(ctx, ex + ox, ey + oy, { flash: true, alpha: 1 });
          }
          ctx.globalAlpha = al * 0.96;
          ctx.filter = 'brightness(0.04) saturate(0)';
          e.anim.draw(ctx, ex, ey, { alpha: 1 });
          ctx.restore();
        }
      }
      // surge branco no raio
      if (t >= M.STRIKE && t < M.STRIKE + 0.34) {
        ctx.save();
        ctx.globalAlpha = (1 - (t - M.STRIKE) / 0.34) * 0.95;
        e.anim.draw(ctx, ex, ey, { flash: true, alpha: 1 });
        ctx.restore();
      }
      if (t >= M.STRIKE) {
        FX.drawAura(ctx, ex, ey, bh, raikouAura(t), raikouRoarPulse(t), t, 71);
        if (t >= M.ROAR + 0.12 && t < M.ROAR_END) {
          const rp = raikouRoarPulse(t);
          FX.glow(ctx, ex, ey - bh * 0.5, bh * (1.2 + rp), bh * (0.9 + rp * 0.6), rp * 0.5, 'rgba(210,190,255,0.8)', 'rgba(130,90,255,0.3)');
        }
      }
      if (t >= M.DASH && t < M.DASH_END + 0.5) {
        const dsh = plan.dash;
        const posf = tt => raikouDashAt(dsh, tt);
        FX.drawDashTrail(ctx, ax, ay, posf, Math.min(t, M.DASH_END), M.DASH, 1);
        FX.puffs(ctx, ax, ay, posf, t, M.DASH, M.DASH_END, 0.045, 5);
        const cur = posf(Math.min(t, M.DASH_END));
        if (cur.speed > 20) FX.sparks(ctx, ex, ey - 6, (t * 7) % 0.4, 7, Math.floor(t * 7), 90, 0.4);
      }
    }
    ctx.restore();
  }
  const PXo = () => G.Sprites.PX;

  /** Monólitos: ordenados por y junto com os personagens. */
  function raikouDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'raikou' || !G.RaikouFX) return [];
    if (a._raikouDraw) return a._raikouDraw;
    const ts = tile();
    a._raikouDraw = RAIKOU_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts;
      const cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = performance.now() / 1000;
          let charge;
          if (intro && intro.dex === RAIKOU && intro.plan && !intro.done) charge = raikouCharge(intro.plan, i, intro.t);
          else charge = 0.3 + 0.1 * Math.sin(now * 1.4 + i * 1.7);
          G.RaikouFX.drawMonolith(ctx, cx, cy, ts, i, now, charge);
        }
      };
    });
    return a._raikouDraw;
  }

  function drawRaikouOverlay(ctx, w, h) {
    if (!intro || intro.dex !== RAIKOU || !intro.plan) return;
    const plan = intro.plan, t = intro.t, FX = G.RaikouFX;
    const dark = raikouDark(t);
    ctx.save();
    if (dark > 0.01) {
      const g = ctx.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.16, w / 2, h * 0.5, Math.max(w, h) * 0.72);
      g.addColorStop(0, `rgba(10,14,40,${(dark * 0.6).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(6,9,28,${(dark * 0.86).toFixed(3)})`);
      g.addColorStop(1, `rgba(2,3,12,${Math.min(0.96, dark * 1.25).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // sombras de nuvem passando
      for (let i = 0; i < 5; i++) {
        const sp = 18 + i * 7;
        const x = ((t * sp + i * 311) % (w + 800)) - 400;
        const y = h * (0.12 + 0.19 * i) + Math.sin(t * 0.2 + i) * 30;
        const rg = ctx.createRadialGradient(x, y, 20, x, y, 340 + i * 40);
        rg.addColorStop(0, `rgba(2,4,16,${(dark * 0.34).toFixed(3)})`);
        rg.addColorStop(1, 'rgba(2,4,16,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(x - 420, y - 420, 840, 840);
      }
    }
    const wi = raikouWind(t);
    FX.drawWindScreen(ctx, w, h, t, wi.I, wi.s);
    const f = raikouFlash(plan, t);
    if (f) {
      ctx.globalAlpha = f.a;
      ctx.fillStyle = `rgb(${f.rgb})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ====================== SUICUNE ======================
   * Entrada: silêncio, vento frio e névoa; pontos de luz desenham uma trilha curva até o
   * centro e a água rasa a segue; Suicune surge na névoa, atravessa a arena purificando uma
   * mancha escura, salta ao centro, ergue a cabeça, forma um círculo de água, chama, e a
   * película evapora. Tudo sai de intro.t (debugSeek funciona). */
  const SUICUNE_T = {
    WIND: 0.8, MIST: 1.2, DARK: 2.6, WATER: 2.4,
    LIGHTS: 4.4, LIGHT_STEP: 0.2,
    FILM: 6.2, FILM_PATH: 4.4, FILM_SPREAD: 0.55,
    SIL: 9.0, WALK: 10.2, HOP: 17.0, LAND: 17.9,
    LOOK: 19.7, RING: 20.8, CALL: 22.3, FRAME: 25.0, END: 27.0
  };
  /** Colunas 2×2 (canto compartilhado, em tiles a partir do centro). Livres a trilha (norte) e o corredor do jogador (sul). */
  const SUICUNE_STONES = [[-7, -4], [7, -5], [8, 2], [5, 7], [-5, 7], [-8, 2]];
  const SUICUNE_PILLARS = SUICUNE_STONES.map(([x, y]) => [x - 1, y - 1]);
  function suicunePillars() { return SUICUNE_PILLARS; }

  function suicunePlan(arena) {
    const ts = tile(), FX = G.SuicuneFX, M = SUICUNE_T;
    const plan = FX.makePlan(ts, M);
    // instante em que Suicune passa por cada ponto de luz
    for (const l of plan.lights) {
      l.tp = null;
      for (let t = M.WALK; t <= M.HOP + 0.01; t += 0.02) {
        if (plan.walk(t).u * plan.L >= l.s) { l.tp = t; break; }
      }
      if (l.tp == null) l.tp = M.HOP;
    }
    // quando a água chega a cada coluna
    plan.pil = SUICUNE_STONES.map(([x, y]) => {
      const px = (x - 0.5) * ts, py = (y - 0.5) * ts, pn = plan.pathNear(px, py);
      return M.FILM + pn.u * M.FILM_PATH + (pn.d / ts) * M.FILM_SPREAD;
    });
    return plan;
  }

  function suicuneMist(t) {
    const M = SUICUNE_T;
    let k = mewSmooth((t - M.MIST) / 3.2);
    if (t > M.CALL + 0.5) k *= lerp(1, 0.22, mewSmooth((t - M.CALL - 0.5) / 2.8));
    return k;
  }
  function suicuneDark(plan, t) {
    const M = SUICUNE_T;
    let d = t < M.DARK ? mewSmooth(t / M.DARK) * 0.55 : 0.55;
    d *= 1 - 0.22 * G.SuicuneFX.wetFrac(plan, t);
    if (t > M.CALL) d *= 1 - 0.55 * mewSmooth((t - M.CALL) / 2.4);
    if (t > M.FRAME) d *= 1 - mewSmooth((t - M.FRAME) / (M.END - 0.4 - M.FRAME));
    return d;
  }
  function suicuneReveal(t) { return mewSmooth((t - SUICUNE_T.SIL) / 5.0); }
  function suicuneOpen(plan, t) {
    const M = SUICUNE_T;
    if (t < M.WALK) return 0;
    let pulse = 0;
    for (const s of plan.steps) {
      const a = t - s.t0;
      if (a >= 0 && a < 2) pulse = Math.max(pulse, Math.exp(-a / 0.55));
    }
    return t >= M.HOP ? 0.9 : 0.3 + 0.7 * pulse;
  }
  /** 0..1 — quanto uma coroa de brilho (onda) já passou num raio R (px) lançada em t0 com velocidade v. */
  function suicuneWaveGlow(t, t0, R, v, decay) {
    const tp = t0 + R / v;
    if (t < tp) return 0;
    return Math.exp(-(t - tp) * decay);
  }

  function updateSuicuneIntro(dt, arena) {
    const M = SUICUNE_T;
    if (!intro.plan) intro.plan = suicunePlan(arena);
    const plan = intro.plan, FX = G.SuicuneFX;
    intro.mark = M;
    const t = intro.t;
    const ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio;
    // som de fundo: vento frio + água ao longe
    if (A && A.suicuneAir) {
      if (t >= M.FRAME) A.suicuneAir(-1, -1, 0);
      else {
        const I = FX.windI(M, t);
        const water = t < M.WATER ? 0 : 0.012 * mewSmooth((t - M.WATER) / 2.5) * (t > M.CALL + 1 ? Math.max(0.2, 1 - (t - M.CALL - 1) / 3) : 1);
        A.suicuneAir(0.003 + 0.042 * I, water, 360 + 900 * I);
      }
    }
    // marcos sonoros e de câmera
    if (A && !intro.seeked) {
      for (const l of plan.lights) if (t >= l.t0) suicuneOnce('li' + l.i, () => A.suicuneChime(l.i / 21));
      if (t >= M.FILM) suicuneOnce('spread', () => A.suicuneSpread());
      plan.steps.forEach((s, k) => {
        if (t >= s.t0) suicuneOnce('st' + k, () => A.suicuneStep(s.big));
      });
      if (t >= plan.tPurge) suicuneOnce('purify', () => { A.suicunePurify(); if (G.Camera) G.Camera.kick(0.35); });
      if (t >= M.HOP) suicuneOnce('hop', () => A.suicuneStep(0.3));
      if (t >= M.LAND) suicuneOnce('land', () => { A.suicuneLand(); if (G.Camera) G.Camera.kick(0.5); });
      plan.drops.forEach((d, i) => { if (i % 5 === 0 && t >= d.t0 + d.tr + d.th) suicuneOnce('dp' + i, () => A.suicuneDrip(G.U.hash(i, 3, 3))); });
      if (t >= M.RING) suicuneOnce('ring', () => A.suicuneSpread());
      if (t >= M.CALL) suicuneOnce('call', () => { A.suicuneCall(); if (G.Camera) G.Camera.kick(0.8); });
      if (t >= M.CALL + 0.3) suicuneOnce('spread2', () => A.suicuneSpread());
    }
    if (t >= M.CALL && t < M.CALL + 2.4 && G.Camera) G.Camera.kick(dt * 0.7);
    if (t >= M.FRAME) suicuneOnce('say', () => { if (G.Spawner) G.Spawner.say('¡Suicune ha purificado la arena!', 2.4, true); });

    // Suicune
    const e = bossEnt();
    const pos = plan.walk(t);
    const rv = suicuneReveal(t);
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + pos.x;
      e.y = arena.y + pos.y;
      e.jumpLift = pos.lift;
      e.cineHide = t < M.SIL || rv < 0.999;
      const dirW = G.Sprites.dirFromAngle(pos.ang);
      if (pos.mode === 0) { e.anim.once = false; e.anim.loop('Idle', 0.3); e.anim.dir = dirW; }
      else if (pos.mode === 1) {
        e.anim.once = false;
        e.anim.loop('Walk', G.U.clamp(pos.spd / 58, 0.35, 1.3));
        e.anim.dir = dirW;
      } else if (pos.mode === 2) {
        e.anim.once = false;
        e.anim.loop('Charge', 0.5);
        e.anim.dir = dirW;
      } else if (t < M.LOOK) { e.anim.once = false; e.anim.loop('Idle', 0.3); e.anim.dir = 0; }
      else if (t < M.CALL) { e.anim.once = false; e.anim.loop('Charge', 0.25); e.anim.dir = 0; }
      else if (t < M.FRAME) {
        e.anim.dir = 0;
        if (t >= M.CALL) suicuneOnce('callAnim', () => { e.anim.loop('Idle', 0.3); e.anim.play('Attack', { speed: 0.42 }); });
      } else { e.anim.once = false; e.anim.loop('Charge', 0.3); e.anim.dir = 0; }
      e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (G.Camera) {
      const goal = suicuneCam(plan, t, arena, pl, pos);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.suicuneAir) A.suicuneAir(-1, -1, 0);
  }

  function suicuneOnce(key, fn) {
    if (intro.fired[key]) return;
    intro.fired[key] = 1;
    fn();
  }

  function suicuneCam(plan, t, arena, pl, pos) {
    const ts = tile(), M = SUICUNE_T;
    const px = pl ? pl.x : arena.x;
    const py = pl ? pl.y : arena.y + ts * 6;
    if (t < M.WALK) return { x: arena.x, y: arena.y - ts * 1.6, z: 0.8, k: 1.2 };
    if (t < M.HOP) {
      const u = mewSmooth((t - M.WALK) / (M.HOP - M.WALK));
      return { x: arena.x + pos.x * 0.45, y: arena.y + lerp(-ts * 1.6, -ts * 0.4, u) + pos.y * 0.5, z: lerp(0.8, 0.95, u), k: 1.5 };
    }
    if (t < M.LAND) return { x: arena.x, y: arena.y - ts * 0.9, z: 1.05, k: 2.2 };
    if (t < M.LOOK) return { x: arena.x, y: arena.y - ts * 0.9, z: 1.14, k: 1.4 };
    if (t < M.CALL) return { x: arena.x, y: arena.y - ts * 1.0, z: lerp(1.14, 1.2, mewSmooth((t - M.LOOK) / (M.CALL - M.LOOK))), k: 1.2 };
    if (t < M.FRAME) return { x: arena.x, y: arena.y - ts * 0.5, z: lerp(1.2, 0.84, mewSmooth((t - M.CALL) / 2.2)), k: 1.6 };
    const u = mewSmooth((t - M.FRAME) / Math.max(0.2, M.END - M.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y - ts * 0.5, (arena.y + py) / 2, u), z: lerp(0.84, 1, u), k: 2.0 };
  }

  function suicuneFloorOf(plan) {
    if (!plan.floor) plan.floor = G.SuicuneFX.makeFloor(tile(), plan);
    if (!plan.water) plan.water = G.SuicuneFX.makeWater(tile(), plan, SUICUNE_T);
    return plan.floor;
  }

  function suicuneT() {
    const M = SUICUNE_T;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }

  function drawSuicuneFloor(ctx) {
    if (!intro || intro.dex !== SUICUNE || !intro.plan) return;
    const arena = arenaOf();
    if (!arena) return;
    const plan = intro.plan, FX = G.SuicuneFX, M = SUICUNE_T;
    const done = intro.done;
    const t = suicuneT();
    const now = performance.now() / 1000;
    const ts = tile();
    const F = suicuneFloorOf(plan);
    const ax = arena.x, ay = arena.y;
    ctx.save();
    FX.drawFloorBase(ctx, F, ax, ay);
    // brilho dinâmico do brasão, dos glifos e dos soquetes
    const crest = t < M.LAND ? 0 : t < M.RING ? 0.3 * mewSmooth((t - M.LAND) / 1.2)
      : t < M.CALL ? lerp(0.3, 0.8, mewSmooth((t - M.RING) / (M.CALL - M.RING)))
      : Math.max(0.2 + 0.06 * Math.sin(now * 1.6), 1 - mewSmooth((t - M.CALL) / 3.2) * 0.78);
    const vB = ts * 5.2, vP = ts * 4.8;
    const bandAt = (th, R, tt0, v, dec) => suicuneWaveGlow(t, tt0, R, v, dec);
    FX.drawFloorGlow(ctx, F, ax, ay, {
      crestB: crest,
      bandB: th => {
        const b = Math.max(bandAt(th, ts * 5.45, M.CALL + 0.15, vB, 0.9), bandAt(th, ts * 8.7, plan.tPurge, vP, 1.1) * 0.8);
        return Math.min(1, b + (t > M.LAND ? 0.14 + 0.06 * Math.sin(now * 1.3 + th * 6) : 0));
      },
      runeB: th => {
        const b = Math.max(bandAt(th, ts * 6.65, M.CALL + 0.15, vB, 0.9), bandAt(th, ts * 9.9, plan.tPurge, vP, 1.1) * 0.7);
        return Math.min(1, b + (t > M.LAND ? 0.12 + 0.05 * Math.sin(now * 1.1 + th * 4) : 0));
      },
      sockB: i => {
        const l = plan.lights[i], age = t - l.t0;
        if (age < 0) return 0;
        let b = mewSmooth(age / 0.7);
        if (t > l.tp) b *= 0.3 + 0.7 * Math.exp(-(t - l.tp) * 1.2);
        return b * (1 - mewSmooth((t - M.RING) / 2.5)) + (t > M.LAND ? 0.08 : 0);
      }
    });
    // luz da lua sobre a água
    const wf = FX.wetFrac(plan, t);
    FX.drawMoonPool(ctx, ax, ay, ts, wf * 0.2);
    // mancha, película, ondas
    if (!done || t < M.CALL + 15) FX.drawWater(ctx, plan.water, plan, ax, ay, t);
    // reflexo e névoa atrás do corpo
    const e = bossEnt();
    if (e && !done) {
      const rv = suicuneReveal(t);
      const bh = e.bodyH || 52;
      const pos = plan.walk(t);
      if (rv > 0.12 && t >= M.WALK - 0.5 && FX.wetAt(plan, pos.x, pos.y, t)) FX.drawReflection(ctx, e, bh, t, rv);
      const k = mewSmooth((t - M.LAND - 0.4) / 2.4) * (1 - mewSmooth((t - M.CALL - 0.6) / 1.8));
      FX.drawBodyMist(ctx, plan, e.x, e.y, bh, t, k, false);
    }
    // ondulações dos passos e do pouso
    if (!done) {
      FX.drawStepRipples(ctx, ax, ay, plan, t);
      FX.drawLandRipples(ctx, ax, ay, plan, t);
    } else {
      FX.drawMist(ctx, plan, ax, ay, now, 0.2, null);
    }
    ctx.restore();
  }

  function drawSuicuneAir(ctx) {
    if (!intro || intro.done || intro.dex !== SUICUNE || !intro.plan) return;
    const arena = arenaOf();
    if (!arena) return;
    const plan = intro.plan, FX = G.SuicuneFX, M = SUICUNE_T, t = intro.t;
    const ax = arena.x, ay = arena.y, ts = tile();
    const e = bossEnt();
    ctx.save();
    // névoa rasteira com abertura onde Suicune pisa
    const pos = plan.walk(t);
    const open = suicuneOpen(plan, t);
    const openFn = open > 0.01 ? (x, y) => open * Math.exp(-Math.pow(Math.hypot(x - pos.x, (y - pos.y) / 0.86) / (ts * 2.7), 2)) : null;
    FX.drawMist(ctx, plan, ax, ay, t, suicuneMist(t), openFn);
    // vento
    FX.drawWind(ctx, ax, ay, plan, FX.windD(plan, t), FX.windI(M, t), ts);
    // pontos de luz
    FX.drawLights(ctx, ax, ay, plan, t, l => l.tp, mewSmooth((t - M.RING) / 2.5));
    // brilhos da purificação
    FX.drawMotes(ctx, ax, ay, plan, t);
    if (t >= plan.tPurge && t < plan.tPurge + 1.2) {
      const st = plan.stain;
      FX.glow(ctx, ax + st.x, ay + st.y, ts * 3.2, ts * 2.2, Math.exp(-(t - plan.tPurge) * 2.2) * 0.8, 'rgba(230,255,255,0.9)', 'rgba(90,190,240,0.3)');
    }
    if (e) {
      const bh = e.bodyH || 52;
      const rv = suicuneReveal(t);
      const lift = e.jumpLift || 0;
      // criatura emergindo da névoa
      if (t >= M.SIL && rv < 0.999) {
        G.Sprites.drawShadow(ctx, e.dex, e.x, e.y, e.scale);
        FX.drawCreature(ctx, e, rv, bh, 1);
      }
      // fitas de aurora na crina
      if (t >= M.SIL) {
        const al = mewSmooth((t - M.SIL) / 1.8) * 0.75;
        const spread = mewSmooth((t - M.CALL) / 0.7) * (1 - mewSmooth((t - M.CALL - 2.6) / 1.2));
        FX.drawRibbons(ctx, e.x + 3, e.y - lift - bh * 0.78, t, FX.windI(M, t), spread, al * (1 - mewSmooth((t - M.FRAME) / 1.2)));
      }
      // halo sereno
      if (t >= M.LOOK) {
        const k = mewSmooth((t - M.LOOK) / 1.6) * (1 - mewSmooth((t - M.CALL - 2.5) / 1.5));
        FX.glow(ctx, e.x, e.y - bh * 0.55, bh * 1.2, bh * 0.95, k * 0.32, 'rgba(190,240,255,0.8)', 'rgba(80,170,240,0.22)');
      }
      if (t >= M.LAND && t < M.LAND + 0.6) FX.glow(ctx, e.x, e.y, ts * 2.2, ts * 1.2, (1 - (t - M.LAND) / 0.6) * 0.7, 'rgba(230,255,255,0.9)', 'rgba(90,190,240,0.3)');
      // névoa à frente do corpo, coroa de água e gotas
      const mk = mewSmooth((t - M.LAND - 0.4) / 2.4) * (1 - mewSmooth((t - M.CALL - 0.6) / 1.8));
      FX.drawBodyMist(ctx, plan, e.x, e.y, bh, t, mk, true);
      FX.drawSplash(ctx, ax, ay, plan, t);
      if (t >= M.RING) {
        const a = mewSmooth((t - M.CALL) / 0.8) * (1 - mewSmooth((t - M.CALL - 3.0) / 1.6));
        FX.drawAurora(ctx, ax, ay, ts, t, a);
      }
    }
    FX.drawSteam(ctx, plan, ax, ay, t);
    ctx.restore();
  }

  /** Colunas: ordenadas por y junto com os personagens. */
  function suicuneDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'suicune' || !G.SuicuneFX) return [];
    if (a._suicuneDraw) return a._suicuneDraw;
    const ts = tile();
    a._suicuneDraw = SUICUNE_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts;
      const cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = performance.now() / 1000;
          const M = SUICUNE_T;
          let lit, wet = 0;
          if (intro && intro.dex === SUICUNE && intro.plan && !intro.done) {
            const t = intro.t, plan = intro.plan;
            const tw = plan.pil[i];
            wet = G.SuicuneFX.wetFrac(plan, t) * (t >= tw ? 1 : 0);
            lit = mewSmooth((t - tw) / 1.8) * 0.5;
            if (t > M.RING) lit += 0.5 * mewSmooth((t - M.RING) / (M.CALL - M.RING));
            if (t > M.CALL + 2) lit = lerp(lit, 0.3, mewSmooth((t - M.CALL - 2) / 2));
            lit = Math.min(1, lit);
          } else lit = 0.3 + 0.08 * Math.sin(now * 1.3 + i * 1.7);
          G.SuicuneFX.drawPillar(ctx, cx, cy, ts, i, now, lit, wet);
        }
      };
    });
    return a._suicuneDraw;
  }

  function drawSuicuneOverlay(ctx, w, h) {
    if (!intro || intro.dex !== SUICUNE || !intro.plan) return;
    const plan = intro.plan, t = intro.t, FX = G.SuicuneFX, M = SUICUNE_T;
    FX.drawNight(ctx, w, h, suicuneDark(plan, t), t);
    FX.drawWindScreen(ctx, w, h, t, FX.windI(M, t));
    // clarões suaves: purificação, pouso e chamado
    let a = 0;
    if (t >= plan.tPurge) a += 0.2 * Math.exp(-(t - plan.tPurge) / 0.35);
    if (t >= M.LAND) a += 0.12 * Math.exp(-(t - M.LAND) / 0.25);
    if (t >= M.CALL) a += 0.32 * Math.exp(-(t - M.CALL) / 0.45);
    if (a > 0.004) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, a);
      ctx.fillStyle = '#d6f4ff';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  /* ====================== KYOGRE ======================
   * "O Despertar do Oceano". O mar para de respirar, as nuvens giram e o chão tremule; uma coluna
   * d'água sobe além da borda enquanto o oceano gira em volta da plataforma e uma sombra enorme passa
   * por baixo; a coluna se abre e Kyogre emerge (a água escorre por ele) e a coluna desaba em cascata;
   * ele encara o jogador sob relâmpagos distantes; abre as nadadeiras e um pulso faz uma onda circular
   * chegar pelos quatro lados e a maré invadir o piso (sem cobrir o centro); as águas sobem e descem
   * em sincronia com os sulcos azuis; o chamado faz os blocos vibrarem e a chuva inclinar para fora;
   * um arco de onda se ergue atrás dele e desaba em névoa; ele avança sobre a água rasa até o centro,
   * um último pulso azul, o chamado, e a luta começa. Tudo sai de intro.t (debugSeek funciona). */
  const KYOGRE_T = {
    HUSH: 2.6, CLOUDS: 3.0, TREMOR: 4.8, SWIRL: 6.0, COL0: 6.2, COL_FULL: 10.4,
    SHADOW: 7.6, SHADOW_END: 11.2, SPLIT: 11.0, RISE0: 11.2, RISE1: 15.2,
    CASC: 14.4, CASC_END: 16.8, IMPACT: 15.9, STARE: 16.2, RAIN0: 17.2,
    PULSE: 18.9, WAVE: 20.3, RIM: 21.8, FILM_END: 25.0, SYNC0: 24.5,
    CALL1: 27.0, ARCH0: 29.0, ARCH_TOP: 31.2, ARCH_FALL: 32.2, ARCH_END: 33.8,
    ADV0: 33.6, ADV1: 36.4, PULSE2: 36.4, FRAME: 36.8, CALL2: 37.0, END: 40.0
  };
  /** Blocos 2×2 (canto noroeste, em tiles a partir do centro): um por ponto cardeal, longe do corredor do jogador. */
  const KYOGRE_PILLARS = [[-1, -10], [-1, 8], [-10, -1], [8, -1]];
  function kyogrePillars() { return KYOGRE_PILLARS; }
  const KY_K0 = [0, -15];          // tiles: onde ele emerge
  const KY_COL_H = 17, KY_COL_HW = 5.6;
  const KY_SC = 2.0;               // escala do sprite na entrada (na luta volta ao normal)
  const KY_LIFT_LO = -175, KY_LIFT_HI = 138;
  const KY_TIDE_P = 2.6;           // período da maré sincronizada (s)
  /** Relâmpagos distantes: [instante, força, x (tiles), y (tiles, no mar)]. */
  const KY_STRIKES = [[10.0, 0.5, -15, -17], [18.0, 0.45, 14, -19], [20.6, 0.8, -12, -20], [24.0, 1.0, 16, -14],
    [27.2, 0.8, -17, -12], [30.4, 0.9, 13, -21], [34.0, 1.0, -11, -18]];
  let kyFloorCache = null;

  function kyT() {
    const M = KYOGRE_T;
    if (!intro || intro.dex !== KYOGRE) return M.END + 6;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  function kyBump(t, t0, w) { const d = (t - t0) / w; return Math.exp(-d * d); }
  function kyFlash(t) {
    let f = 0;
    for (const [t0, k] of KY_STRIKES) {
      const a = t - t0;
      if (a >= 0 && a < 1) f = Math.max(f, k * Math.exp(-a * 6.5) * (0.65 + 0.35 * Math.sin(a * 52)));
    }
    return f;
  }
  /** Maré sincronizada 0..1 (lag = atraso por anel). */
  function kyTide(t, lag) {
    const M = KYOGRE_T;
    const p = (t - M.SYNC0 - lag) / KY_TIDE_P;
    if (p < 0) return 0;
    const f = 0.5 - 0.5 * Math.cos(p * TAU);
    const amp = t > M.FRAME ? lerp(1, 0.5, mewSmooth((t - M.FRAME) / 3)) : 1;
    return f * mewSmooth(p * 1.4) * amp;
  }
  /** Brilho dos sulcos: anel 0 (dentro) a 2 (fora). */
  function kyRing(t, i) {
    const M = KYOGRE_T;
    let g = 0.1 + 0.9 * Math.pow(kyTide(t, i * 0.2), 1.3);
    if (t < M.SYNC0) g = 0.04;
    g += 0.45 * kyBump(t, M.TREMOR + 0.2 + i * 0.05, 0.22);
    g += 0.3 * kyBump(t, M.SHADOW + 1.6 + i * 0.35, 0.5) * (t < M.SHADOW_END ? 1 : 0);
    g += 0.5 * kyBump(t, M.PULSE2 + 0.1 + i * 0.28, 0.3);
    g += 0.55 * kyBump(t, M.CALL1 + 0.5, 0.5) + 0.7 * kyBump(t, M.CALL2 + 0.4, 0.55);
    if (t > M.FRAME + 1) g = Math.max(g, 0.2 + 0.1 * Math.sin(performance.now() / 1000 * 1.2 - i * 0.8));
    return Math.min(1, g);
  }
  function kyCenter(t) {
    const M = KYOGRE_T;
    let g = t < M.SYNC0 ? 0.04 : 0.15 + 0.85 * kyTide(t, 0);
    g += 0.7 * kyBump(t, M.PULSE2, 0.3) + 0.6 * kyBump(t, M.CALL1 + 0.5, 0.5) + 0.7 * kyBump(t, M.CALL2 + 0.4, 0.55);
    g += 0.4 * kyBump(t, M.TREMOR + 0.2, 0.22);
    return Math.min(1, g);
  }
  /** Brilho vermelho do corpo: abertura das nadadeiras e chamados. */
  function kyCallGlow(t) {
    const M = KYOGRE_T;
    return Math.min(1, 0.7 * kyBump(t, M.PULSE + 0.6, 0.5) + kyBump(t, M.CALL1 + 0.9, 0.8) + 1.1 * kyBump(t, M.CALL2 + 0.9, 0.8) + 0.5 * kyBump(t, M.PULSE2, 0.3));
  }

  function kyState(t) {
    const M = KYOGRE_T, sm = mewSmooth, S = {};
    let I;
    if (t < M.HUSH) I = 0.8;
    else if (t < M.HUSH + 0.5) I = lerp(0.8, 0.05, sm((t - M.HUSH) / 0.5));
    else if (t < M.IMPACT) I = 0.05;
    else if (t < M.CALL1) I = lerp(0.05, 1.15, sm((t - M.IMPACT) / 2.6));
    else I = lerp(1.15, 1.5, sm((t - M.CALL1) / (M.ARCH0 - M.CALL1)));
    S.I = I;
    S.calm = G.U.clamp(1 - I / 0.8, 0, 1);
    S.low = sm((t - M.HUSH) / 0.8) * (1 - sm((t - M.IMPACT) / 3));
    S.flash = kyFlash(t);
    S.swirlK = sm((t - M.SWIRL) / 3) * 0.85;
    let post = t >= M.FRAME ? sm((t - M.FRAME) / 2.5) : 0;
    S.dark = (0.2 + 0.2 * sm((t - M.CLOUDS) / 6) + 0.2 * sm((t - M.RIM) / 4)) * (1 - 0.4 * post);
    S.cover = (0.72 * sm((t - M.CLOUDS) / 5) + 0.28 * sm((t - M.RIM) / 4) + 0.12 * sm((t - M.ARCH0) / 3)) * (1 - 0.5 * post);
    let r = 0;
    if (t >= M.RAIN0) r = 0.1 + 0.22 * sm((t - M.RAIN0) / (M.PULSE - M.RAIN0));
    if (t >= M.RIM - 0.5) r = lerp(r, 1.0, sm((t - (M.RIM - 0.5)) / 3));
    if (t >= M.ARCH0) r = lerp(r, 1.15, sm((t - M.ARCH0) / 3));
    S.rain = r;
    let lean = 0;
    for (const c of [M.CALL1 + 0.4, M.CALL2 + 0.4]) {
      const u = (t - c) / 2.3;
      if (u > 0 && u < 1) lean = Math.max(lean, Math.sin(u * Math.PI));
    }
    S.lean = lean;
    S.fog = (0.2 + 0.3 * sm((t - M.IMPACT) / 4) + 0.35 * sm((t - M.ARCH_FALL) / 2.2)) * (1 - 0.3 * post);
    S.spin = 0.11 * Math.max(0, t - M.CLOUDS) + 0.012 * Math.pow(Math.max(0, t - M.CALL1), 2);
    S.rim = -5 * S.low + 5 * kyTide(t, 0) + 4 * kyBump(t, M.RIM, 0.4);
    return S;
  }

  /** Posição do Kyogre em px relativos ao centro da arena: gx,gy (pé na água), lift (altura da âncora),
   *  mode 0 = fora/imerso, 1 = subindo, 2 = pairando, 3 = avançando. */
  function kyPose(t) {
    const M = KYOGRE_T, ts = tile(), sm = mewSmooth;
    const out = { gx: KY_K0[0] * ts, gy: KY_K0[1] * ts, lift: KY_LIFT_LO, mode: 0 };
    if (t < M.RISE0) return out;
    if (t < M.RISE1) {
      const u = (t - M.RISE0) / (M.RISE1 - M.RISE0);
      out.lift = lerp(KY_LIFT_LO, KY_LIFT_HI, sm(u) * (0.6 + 0.4 * sm(u)));
      out.mode = 1;
      return out;
    }
    if (t < M.ADV0) {
      out.lift = KY_LIFT_HI + 4 * Math.sin((t - M.RISE1) * 1.25);
      out.gx += Math.sin((t - M.RISE1) * 0.7) * 3;
      out.mode = 2;
      return out;
    }
    const u = sm((t - M.ADV0) / (M.ADV1 - M.ADV0));
    const P0 = KY_K0, P1 = [7, -8], P2 = [0, 0];
    const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
    out.gx = (a * P0[0] + b * P1[0] + c * P2[0]) * ts;
    out.gy = (a * P0[1] + b * P1[1] + c * P2[1]) * ts;
    out.mode = 3;
    if (t < M.ADV1) out.lift = lerp(KY_LIFT_HI, 18, u);
    else out.lift = lerp(18, 0, sm((t - M.ADV1) / (M.END - 0.2 - M.ADV1))) + 2.2 * Math.sin((t - M.ADV1) * 2.2) * (1 - sm((t - M.ADV1) / (M.END - M.ADV1)));
    return out;
  }
  function kyColH(t) {
    const M = KYOGRE_T;
    if (t < M.COL0) return 0;
    const H = KY_COL_H * tile();
    let h = H * Math.pow(mewSmooth((t - M.COL0) / (M.COL_FULL - M.COL0)), 0.85);
    if (t >= M.CASC) h *= 1 - Math.pow(G.U.clamp((t - M.CASC) / (M.CASC_END - M.CASC), 0, 1), 2.2);
    return h;
  }

  function kyPlanOf() {
    if (!intro) return null;
    if (!intro.plan) intro.plan = G.KyogreFX.makePlan(tile(), KYOGRE_T);
    return intro.plan;
  }
  function kyFloorOf() {
    if (!kyFloorCache || kyFloorCache.ts !== tile()) kyFloorCache = G.KyogreFX.makeFloor(tile());
    return kyFloorCache;
  }

  function kyOnce(key, mark, fn) {
    if (intro.t < mark || intro.fired[key]) return;
    intro.fired[key] = 1;
    if (!intro.seeked) fn();
  }

  function updateKyogreIntro(dt, arena) {
    const M = KYOGRE_T, sm = mewSmooth;
    const plan = kyPlanOf();
    intro.mark = M;
    const t = intro.t;
    const ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const S = kyState(t);
    const A = G.Audio;
    // cama de som: ondas que param, chuva que cresce, ronco grave
    if (A && A.kyogreAir) {
      if (t >= M.FRAME + 0.4) A.kyogreAir(-1, -1, -1, 0);
      else {
        let surf, swing;
        if (t < M.HUSH) { surf = 0.05; swing = 0.6; }
        else if (t < M.HUSH + 0.5) { surf = lerp(0.05, 0.004, (t - M.HUSH) / 0.5); swing = 0; }
        else if (t < M.IMPACT) { surf = 0.004; swing = 0; }
        else { surf = lerp(0.004, 0.1, sm((t - M.IMPACT) / 3)); swing = 0.7 * sm((t - M.IMPACT) / 3); }
        const rumble = 0.004 + 0.02 * sm((t - M.TREMOR) / 3) + 0.035 * sm((t - M.RISE0) / 3) + 0.03 * kyBump(t, M.CALL1 + 1, 1.2) + 0.03 * kyBump(t, M.CALL2 + 1, 1.2);
        A.kyogreAir(surf, S.rain * 0.05, rumble, swing);
      }
    }
    // marcos sonoros e de câmera
    if (A) {
      const cam = G.Camera;
      kyOnce('hush', M.HUSH, () => A.kyogreHush());
      kyOnce('tremor', M.TREMOR, () => { A.kyogreTremor(0.9); A.kyogreGlint(0.1); if (cam) cam.kick(0.3); });
      kyOnce('col', M.COL0, () => A.kyogreColumn());
      kyOnce('shadow', M.SHADOW, () => A.kyogreShadow());
      kyOnce('shadow2', M.SHADOW + 1.7, () => { A.kyogreTremor(1.2); if (cam) cam.kick(0.4); });
      kyOnce('split', M.SPLIT, () => A.kyogreSplash(0.6));
      kyOnce('emerge', M.RISE0 + 0.2, () => A.kyogreEmerge());
      kyOnce('casc', M.CASC, () => A.kyogreSplash(0.8));
      kyOnce('impact', M.IMPACT, () => { A.kyogreSplash(1.1); if (cam) cam.kick(0.7); });
      KY_STRIKES.forEach(([t0, k], i) => kyOnce('th' + i, t0 + 0.45 + (1 - k) * 0.5, () => A.kyogreThunder(k)));
      kyOnce('pulse', M.PULSE + 0.5, () => { A.kyogrePulse(); if (cam) cam.kick(0.35); });
      kyOnce('wave', M.WAVE, () => A.kyogreSurge());
      kyOnce('rim', M.RIM, () => { A.kyogreSplash(0.55); if (cam) cam.kick(0.3); });
      for (let n = 0; n < 4; n++) kyOnce('tide' + n, M.SYNC0 + KY_TIDE_P * (n + 0.5), () => A.kyogreGlint(0.2 + n * 0.25));
      kyOnce('call1', M.CALL1, () => { A.kyogreCall(1); });
      kyOnce('call1k', M.CALL1 + 0.9, () => { if (cam) cam.kick(0.55); });
      kyOnce('arch', M.ARCH0, () => A.kyogreArch(false));
      kyOnce('fall', M.ARCH_FALL, () => { A.kyogreArch(true); if (cam) cam.kick(0.8); });
      kyOnce('adv', M.ADV0, () => A.kyogreSurge());
      kyOnce('pulse2', M.PULSE2, () => { A.kyogrePulse(); A.kyogreGlint(0.9); if (cam) cam.kick(0.4); });
      kyOnce('call2', M.CALL2, () => A.kyogreCall(1.15));
      kyOnce('call2k', M.CALL2 + 0.9, () => { if (cam) cam.kick(0.7); });
    }
    if (t >= M.FRAME) kyOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Kyogre ha despertado el océano!', 2.4, true); });
    // sacudidas contínuas durante os chamados
    if (G.Camera) {
      for (const c of [M.CALL1 + 0.9, M.CALL2 + 0.9]) if (t >= c && t < c + 2.2) G.Camera.kick(dt * 0.6);
      if (t >= M.SHADOW + 1.2 && t < M.SHADOW + 3.2) G.Camera.kick(dt * 0.35);
    }

    // Kyogre
    const e = bossEnt();
    const pose = kyPose(t);
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + pose.gx;
      e.y = arena.y + pose.gy;
      e.jumpLift = Math.max(0, pose.lift);
      e.cineHide = t < M.ADV0;
      if (intro.baseScale == null) intro.baseScale = e.anim.scale;
      const kS = Math.max(intro.baseScale, KY_SC);
      e.anim.scale = t < M.ADV0 ? kS : lerp(kS, intro.baseScale, sm((t - M.ADV0) / (M.ADV1 - M.ADV0)));
      e.anim.dir = 0;
      e.anim.once = false;
      if (!e.anim.cur || e.anim.cur === 'Idle' || intro.seeked) e.anim.loop('Idle', 0.5);
      if (t >= M.PULSE) kyOnce('a1', M.PULSE + 0.15, () => { e.anim.loop('Idle', 0.5); e.anim.play('Attack', { speed: 0.5 }); });
      if (t >= M.CALL1) kyOnce('a2', M.CALL1, () => { e.anim.loop('Idle', 0.5); e.anim.play('Attack', { speed: 0.4 }); });
      if (t >= M.PULSE2) kyOnce('a3', M.PULSE2 - 0.1, () => { e.anim.loop('Idle', 0.5); e.anim.play('Attack', { speed: 0.55 }); });
      if (t >= M.CALL2) kyOnce('a4', M.CALL2, () => { e.anim.loop('Idle', 0.5); e.anim.play('Attack', { speed: 0.38 }); });
      e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (G.Camera) {
      const goal = kyCam(t, arena, pl, pose);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y;
      if (intro.baseScale != null) e.anim.scale = intro.baseScale;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.kyogreAir) A.kyogreAir(-1, -1, -1, 0);
    if (G.Weather) G.Weather.force('rain', 170);
  }

  const KY_CAM = (() => {
    const M = KYOGRE_T;
    return [
      [0, 0, -1.5, 0.86], [M.TREMOR, 0, -1.5, 0.86], [M.COL0 + 1, 0, -3, 0.82], [M.COL_FULL, 0, -8.5, 0.72],
      [M.RISE1, 0, -10.8, 0.7], [M.PULSE - 0.5, 0, -10.4, 0.72], [M.WAVE, 0, -9.2, 0.68], [M.CALL1 - 0.5, 0, -9.6, 0.68],
      [M.ARCH0 + 1, 0, -12, 0.62], [M.ARCH_TOP, 0, -13, 0.58], [M.ARCH_END, 0, -11, 0.62],
      [M.ADV1 - 0.4, 0, -3, 0.84], [M.FRAME, 0, -1, 0.92], [M.END, 0, 1.8, 1.0]
    ];
  })();
  function kyCam(t, arena, pl, pose) {
    const ts = tile();
    let i = 0;
    while (i < KY_CAM.length - 2 && t >= KY_CAM[i + 1][0]) i++;
    const a = KY_CAM[i], b = KY_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.6 };
  }

  function drawKyogreFloor(ctx) {
    if (!intro || intro.dex !== KYOGRE || !G.KyogreFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== KYOGRE) return;
    const FX = G.KyogreFX, M = KYOGRE_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = kyPlanOf(), F = kyFloorOf();
    const t = kyT(), now = performance.now() / 1000;
    const S = kyState(t), ph = plan.phase(t);
    const K0x = ax + KY_K0[0] * ts, K0y = ay + KY_K0[1] * ts;
    ctx.save();
    FX.drawSea(ctx, ax, ay, ts, { plan, ph, I: S.I, calm: S.calm, dark: S.dark, flash: S.flash, swirlAng: plan.swirl(t), swirlK: S.swirlK });
    FX.drawRocks(ctx, plan, ax, ay, ts, { ph, low: S.low });
    // sombra enorme sob o mar e sob a plataforma
    let shadowOver = 0;
    if (t >= M.SHADOW && t < M.SHADOW_END + 0.3) {
      const u = G.U.clamp((t - M.SHADOW) / (M.SHADOW_END - M.SHADOW), 0, 1);
      const P = [[-28, 6], [-8, 4], [6, -1], [0, -15]];
      const pt = v => {
        const a = (1 - v) ** 3, b = 3 * (1 - v) ** 2 * v, c = 3 * (1 - v) * v * v, d = v ** 3;
        return [a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1]];
      };
      const p0 = pt(u), p1 = pt(Math.min(1, u + 0.02));
      const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const a = 0.62 * sm(u / 0.14) * (1 - sm((u - 0.9) / 0.1));
      FX.drawSeaShadow(ctx, ax + p0[0] * ts, ay + p0[1] * ts, ang * 0.7, a, 1.45);
      shadowOver = 0.14 * Math.sin(Math.PI * G.U.clamp((u - 0.12) / 0.6, 0, 1));
      intro.shPos = { x: ax + p0[0] * ts, y: ay + p0[1] * ts, ang: ang * 0.7, a: shadowOver };
    }
    // anéis de pulso no mar
    if (t >= M.IMPACT && t < M.IMPACT + 2.6) {
      const age = t - M.IMPACT;
      FX.drawPulse(ctx, K0x, K0y, age * 300, (1 - age / 2.6) * 0.8, 0.7);
      FX.drawPulse(ctx, K0x, K0y, Math.max(0, age - 0.35) * 260, (1 - age / 2.6) * 0.55, 0.7);
    }
    if (t >= M.PULSE && t < M.PULSE + 2.8) {
      const age = t - M.PULSE;
      FX.drawPulse(ctx, K0x + (kyPose(t).gx || 0), K0y, age * 330, Math.min(1, age * 3) * (1 - age / 2.8) * 0.9, 0.7);
    }
    // marolas sob o Kyogre pairando
    if (t >= M.RISE1 && t < M.ADV0 + 0.8) {
      const pe = kyPose(Math.min(t, M.ADV0 - 0.01));
      for (let j = 0; j < 3; j++) {
        const p = ((t - M.RISE1) / 2.4 + j / 3) % 1;
        FX.drawPulse(ctx, ax + pe.gx, ay + pe.gy, p * 150, (1 - p) * 0.4 * sm((t - M.RISE1) / 1.2), 0.5);
      }
    }
    // onda circular que chega pelos quatro lados
    if (t >= M.WAVE && t < M.RIM + 0.5) {
      const u = G.U.clamp((t - M.WAVE) / (M.RIM - M.WAVE), 0, 1);
      const r = lerp(21, 11.7, u) * ts;
      FX.drawRingWave(ctx, ax, ay, r, sm((t - M.WAVE) / 0.5) * (1 - sm((t - M.RIM) / 0.5)), -1);
    }
    // reflexo do Kyogre no mar
    const eb = bossEnt();
    if (eb && !intro.done && t >= M.RISE1 - 0.5 && t < M.ADV0 + 1.5) {
      const pe = kyPose(t);
      if (t < M.ADV0) FX.drawReflection(ctx, eb, ax + pe.gx, ay + pe.gy, pe.lift, now, 0.5 * sm((t - M.RISE1 + 0.5) / 1.5), eb.bodyH || 118);
    }
    // plataforma
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawFoam(ctx, F, ax, ay, now, S.I, S.flash, S.rim);
    FX.drawPuddles(ctx, F, ax, ay, now, S.I);
    // maré invadindo o piso, deixando o centro seco
    if (t >= M.RIM) {
      const u = G.U.clamp((t - M.RIM) / (M.FILM_END - M.RIM), 0, 1);
      let rf = lerp(11.9, 3.55, 1 - Math.pow(1 - u, 1.7));
      let amp = 1.3 * Math.sin(Math.PI * u) + 0.22;
      if (t > M.FILM_END) rf = 3.7 - 0.55 * kyTide(t, 0) - 0.12 * kyBump(t, M.PULSE2 + 0.3, 0.4);
      FX.drawFilm(ctx, F, plan, ax, ay, rf * ts, amp, now, { front: 1 - 0.35 * sm((t - M.FILM_END) / 2), wave: true });
    }
    // sulcos que acendem com a maré
    FX.drawGlow(ctx, F, ax, ay, [kyRing(t, 0), kyRing(t, 1), kyRing(t, 2)], kyCenter(t));
    // pulso final: círculos na água do piso
    if (t >= M.PULSE2 && t < M.PULSE2 + 2.6) {
      for (let j = 0; j < 3; j++) {
        const age = t - M.PULSE2 - j * 0.38;
        if (age < 0) continue;
        FX.drawRingWave(ctx, ax, ay, (1.6 + age * 4.2) * ts * 0.9, (1 - G.U.clamp(age / 2.0, 0, 1)) * 0.55, 1);
      }
    }
    // tremor: pedrinhas e gotas
    if (t >= M.SHADOW - 0.4 && t < M.SHADOW_END + 2) {
      const u = G.U.clamp((t - M.SHADOW) / (M.SHADOW_END - M.SHADOW), 0, 1);
      FX.drawTremor(ctx, plan, ax, ay, ts, t, M, Math.sin(Math.PI * u) * (t < M.SHADOW_END ? 1 : Math.max(0, 1 - (t - M.SHADOW_END) / 2)));
    }
    if (t >= M.TREMOR && t < M.TREMOR + 1) FX.drawTremor(ctx, plan, ax, ay, ts, t, M, 0.5 * (1 - (t - M.TREMOR)));
    // sombra tênue passando sobre a pedra
    if (shadowOver > 0.01 && intro.shPos) {
      const s = intro.shPos;
      FX.drawSeaShadow(ctx, s.x, s.y, s.ang, shadowOver, 1.45);
    }
    // chuva batendo na água
    if (!intro.done || t < M.END + 2) {
      FX.drawRainRings(ctx, ax, ay, ts, S.rain, now, false);
      FX.drawRainRings(ctx, ax, ay, ts, t >= M.RIM ? S.rain : 0, now + 3, true);
    }
    ctx.restore();
  }

  function drawKyogreAir(ctx) {
    if (!intro || intro.dex !== KYOGRE || !G.KyogreFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== KYOGRE) return;
    const FX = G.KyogreFX, M = KYOGRE_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = kyPlanOf();
    const t = kyT(), now = performance.now() / 1000, done = intro.done;
    const S = kyState(t);
    const K0y = ay + KY_K0[1] * ts;
    ctx.save();
    FX.drawMist(ctx, plan, ax, ay, ts, now, S.fog);
    if (done) { ctx.restore(); return; }
    // relâmpagos distantes
    for (let k = 0; k < KY_STRIKES.length; k++) {
      const [t0, str, sx, sy] = KY_STRIKES[k];
      const age = t - t0;
      if (age < 0 || age > 0.5) continue;
      const fr = Math.floor(age * 16);
      if (fr % 4 === 3) continue;
      const x = ax + sx * ts, y = ay + sy * ts;
      const a = (age < 0.22 ? 1 : Math.max(0, 1 - (age - 0.22) / 0.28)) * (0.5 + 0.5 * str);
      FX.drawBolt(ctx, x + (FX.hash(k, fr, 910) - 0.5) * ts * 3, y - ts * 22, x, y, k * 53 + fr, a, str > 0.8 ? 1 : 0);
      FX.glow(ctx, x, y, ts * 5, ts * 2.4, a * 0.8, 'rgba(235,245,255,0.95)', 'rgba(120,170,255,0.3)');
    }
    // arco de onda atrás dele
    if (t >= M.ARCH0 && t < M.ARCH_END + 0.2) {
      const Ro = 10.5 * ts, Ri = 7.5 * ts;
      let h;
      if (t < M.ARCH_FALL) h = Ro * (1 - Math.pow(1 - G.U.clamp((t - M.ARCH0) / (M.ARCH_TOP - M.ARCH0), 0, 1), 2.2));
      else h = Ro * (1 - Math.pow(G.U.clamp((t - M.ARCH_FALL) / (M.ARCH_END - M.ARCH_FALL), 0, 1), 2));
      const a = 1 - sm((t - (M.ARCH_END - 0.5)) / 0.7);
      FX.drawArch(ctx, ax, K0y + 6, Ro, Ri, h, now, a);
      if (t >= M.ARCH_FALL) {
        const k = sm((t - M.ARCH_FALL) / 0.6) * (1 - sm((t - M.ARCH_FALL - 1.4) / 2.2));
        FX.drawSpray(ctx, ax - (Ro + Ri) / 2, K0y + 6, ts * 1.8, t, k);
        FX.drawSpray(ctx, ax + (Ro + Ri) / 2, K0y + 6, ts * 1.8, t, k);
      }
    }
    // coluna d'água (camada de trás), corpo, camada da frente
    const hCol = kyColH(t);
    const pose = kyPose(t);
    const e = bossEnt();
    const gy = ay + pose.gy, bx = ax + pose.gx, by = gy - pose.lift;
    if (hCol > 4) {
      const hw = KY_COL_HW * ts;
      const casc = sm((t - M.CASC) / (M.CASC_END - M.CASC));
      const gapK = sm((t - M.SPLIT) / 2.2) * 0.8;
      const aCol = 1 - sm((t - (M.CASC_END - 0.8)) / 0.8);
      const o = { gapK, yc: by - 60, hy: 240, flare: sm((t - M.COL0) / 3), casc, a: aCol * 0.85, front: false };
      FX.drawColumn(ctx, ax, K0y, hCol, hw, now, o);
      if (e && t < M.ADV0 && pose.lift > KY_LIFT_LO + 3) {
        const silBase = t < M.SPLIT + 1 ? 0.92 : lerp(0.92, 0.5, sm((t - M.SPLIT - 1) / 3));
        FX.drawBody(ctx, e, { x: bx, y: by, wl: pose.lift < KY_LIFT_HI - 8 ? gy + 3 : null, wet: G.U.clamp(1 - (t - M.RISE0) / 9, 0.12, 1), sil: Math.max(0, silBase - S.flash * 1.1), a: t < M.SPLIT ? 0.6 : 1, t: now, bright: 1 + 0.18 * kyCallGlow(t), sat: 1 + 0.25 * kyCallGlow(t) });
      }
      FX.drawColumn(ctx, ax + 2 * PX_KY, K0y, hCol, hw * 0.98, now + 1.7, Object.assign({}, o, { front: true, a: aCol * 0.55 }));
      FX.drawColumnTop(ctx, ax, K0y - hCol, hw, now, hCol > ts * 4 ? 1 - casc * 0.6 : 0);
      const sprayK = t < M.COL0 ? 0 : t < M.CASC ? 0.25 + 0.3 * sm((t - M.COL0) / 4) : t < M.CASC_END ? 1 : Math.max(0, 1 - (t - M.CASC_END) / 2.5);
      FX.drawSpray(ctx, ax, K0y, hw, t, sprayK);
    } else if (e && t < M.ADV0 && pose.lift > KY_LIFT_LO + 3) {
      const silBase = lerp(0.5, 0, sm((t - M.IMPACT) / 8));
      FX.drawBody(ctx, e, { x: bx, y: by, wl: pose.lift < KY_LIFT_HI - 8 ? gy + 3 : null, wet: G.U.clamp(1 - (t - M.RISE0) / 9, 0.12, 1), sil: Math.max(0, silBase - S.flash * 1.1), a: 1, t: now, bright: 1 + 0.18 * kyCallGlow(t), sat: 1 + 0.25 * kyCallGlow(t) });
      if (t >= M.CASC_END) FX.drawSpray(ctx, ax, K0y, KY_COL_HW * ts, t, Math.max(0, 1 - (t - M.CASC_END) / 2.5));
    }
    // brilho vermelho das marcas
    const cg = kyCallGlow(t);
    if (e && cg > 0.02 && pose.lift > -140) FX.glow(ctx, bx, by - 48, 230, 175, cg * 0.5, 'rgba(255,120,90,0.75)', 'rgba(220,60,50,0.2)');
    // água escorrendo do corpo
    if (e && t >= M.RISE1 - 1 && t < M.ADV1 && pose.lift > 40) {
      const wet = G.U.clamp(1 - (t - M.RISE0) / 12, 0.15, 1);
      for (let i = 0; i < 12; i++) {
        const per = 0.7 + FX.hash(i, 1, 930) * 0.6, u = t / per + FX.hash(i, 2, 930) * 5, p = u - Math.floor(u), cyc = Math.floor(u);
        const dx = (FX.hash(i, cyc, 931) - 0.5) * 170, y0 = by + 96 + FX.hash(i, cyc, 932) * 24;
        const y = y0 + (gy - y0) * p * p;
        if (y > gy) continue;
        FX.cell(ctx, bx + dx, y, FX.SEA[7], wet * (1 - p * 0.5) * 0.85, 1);
        FX.cell(ctx, bx + dx, y - 2 * PX_KY, FX.SEA[5], wet * 0.5, 1);
      }
    }
    FX.drawDrops(ctx, plan, ax, ay, ts, t, 1);
    FX.drawRain(ctx, S.rain, S.lean, now, ax, ay, 0.22);
    ctx.restore();
  }
  const PX_KY = G.Sprites.PX;

  function drawKyogreOverlay(ctx, w, h) {
    if (!intro || intro.dex !== KYOGRE || !G.KyogreFX) return;
    const FX = G.KyogreFX, t = kyT(), S = kyState(t), now = performance.now() / 1000;
    const spin = S.spin + (intro.done ? (now - (intro.doneAt || now)) * 0.12 : 0);
    FX.drawSky(ctx, w, h, S.cover, spin, S.flash, now, intro.done ? 0.3 : 0.62);
    // o instante em que o mar para: um aperto escuro rápido
    const hush = kyBump(t, KYOGRE_T.HUSH + 0.1, 0.35) * 0.22;
    FX.drawGrade(ctx, w, h, S.dark + hush, S.flash);
  }

  /** Blocos: ordenados por y junto com os personagens. */
  function kyogreDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'kyogre' || !G.KyogreFX) return [];
    if (a._kyogreDraw) return a._kyogreDraw;
    const ts = tile();
    a._kyogreDraw = KYOGRE_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          if (!intro || intro.dex !== KYOGRE) return;
          const M = KYOGRE_T, t = kyT(), now = performance.now() / 1000;
          const lit = Math.min(1, kyRing(t, 2) * 0.85 + 0.05);
          const wet = mewSmooth((t - (M.RIM + 0.4 + i * 0.15)) / 1.6);
          let shake = 0;
          for (const c of [M.CALL1 + 0.9, M.CALL2 + 0.9]) if (t >= c && t < c + 2.2) shake = 1;
          if (t >= M.SHADOW + 1.3 && t < M.SHADOW + 3 && !intro.done) shake = 1;
          G.KyogreFX.drawPillar(ctx, cx, cy, ts, i, now, lit, wet, shake);
        }
      };
    });
    return a._kyogreDraw;
  }

  /* ====================== GROUDON ======================
   * "O Despertar da Terra". Silêncio; uma pedrinha rola até o centro; o chão treme duas vezes (a segunda
   * mais forte) e as rachaduras acendem fraco e apagam; o ar quente sobe, as rachaduras acendem em
   * sequência numa espiral rumo ao centro e a poeira se solta do chão; uma placa se desloca e a luz
   * vermelha aparece por baixo; as quatro placas se afastam, um clarão ilumina a arena de baixo para cima
   * e a silhueta do Groudon aparece na lava; ele sobe devagar entre pedras que caem, pisa o chão (onda
   * circular, as rachaduras se apagam, a fenda se fecha) e ruge: a fumaça distante se desfaz, as nuvens
   * se abrem num feixe de luz quente e a cena vira cobre e vermelho; a garra bate o chão e uma fissura
   * corre pelo anel, passa pelos quatro dentes de pedra e para antes do jogador; um bloco se solta de
   * um dente; ele encara e abre os braços (o brilho respira), se agacha, última onda de calor, a música
   * entra e a luta começa. Tudo sai de intro.t (debugSeek funciona). */
  const GROUDON_T = {
    PEBBLE0: 0.9, PEBBLE1: 3.6, Q1: 3.9, Q2: 6.5,
    HEAT: 7.4, CRACK0: 7.7, CRACK1: 12.6, SLAB0: 11.6, SPLIT: 13.2, OPEN_FULL: 16.4,
    FLASH: 14.4, DEB0: 14.8, DEB1: 18.8, RISE0: 15.0, RISE1: 19.5, STOMP: 20.5, CLOSE_END: 22.4,
    ROAR1: 22.7, SMOKE: 23.2, CLOUDS: 23.4, GRADE0: 22.9, GRADE1: 28.0, BEAM: 24.8,
    CLAW: 28.3, CLAW_DUR: 2.4, CHUNK: 29.7, ARMS: 30.9, CROUCH: 33.4, WAVE: 33.7,
    FRAME: 34.8, ROAR2: 35.0, END: 37.4
  };
  /** Dentes de pedra 2×2 (canto noroeste, em tiles a partir do centro): um por diagonal, longe do corredor sul do jogador. */
  const GROUDON_PILLARS = [[-8, -5], [7, -5], [-8, 3], [7, 3]];
  function groudonPillars() { return GROUDON_PILLARS; }
  const PX_GD = G.Sprites.PX;
  const GD_FOOT = 0.3;             // tiles abaixo do centro onde ele pisa
  let gdFloorCache = null;

  function gdT() {
    const M = GROUDON_T;
    if (!intro || intro.dex !== GROUDON) return M.END + 6;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  function gdBreath(t) {
    const M = GROUDON_T;
    if (t < M.ARMS - 0.5) return 0;
    return mewSmooth((t - (M.ARMS - 0.5)) / 1.2) * (0.5 - 0.5 * Math.cos((t - M.ARMS) / 2.6 * TAU));
  }
  function gdPlanOf() {
    if (!intro) return null;
    if (!intro.plan) intro.plan = G.GroudonFX.makePlan(tile(), GROUDON_T);
    return intro.plan;
  }
  function gdFloorOf() {
    if (!gdFloorCache || gdFloorCache.ts !== tile()) gdFloorCache = G.GroudonFX.makeFloor(tile());
    return gdFloorCache;
  }
  /** Brilho de cada faixa de rachaduras (0..1). */
  function gdBands(t) {
    const M = GROUDON_T, sm = mewSmooth, NB = G.GroudonFX.NB, out = [];
    const pre = 0.22 * kyBump(t, M.Q1 + 0.55, 0.3) + 0.4 * kyBump(t, M.Q2 + 0.5, 0.35);
    const f = G.U.clamp((t - M.CRACK0) / (M.CRACK1 - M.CRACK0), 0, 1) * (NB + 0.9);
    const absorb = t >= M.STOMP ? 1 - sm((t - M.STOMP - 0.15) / 1.3) : 1;
    const flash = 0.95 * kyBump(t, M.STOMP + 0.08, 0.14);
    const br = 0.1 + 0.3 * gdBreath(t);
    const breath = t >= M.ARMS - 0.5 ? sm((t - (M.ARMS - 0.5)) / 1.2) * br : 0;
    for (let b = 0; b < NB; b++) {
      const seq = t < M.CRACK0 ? 0 : sm((f - b) / 0.9);
      out.push(Math.min(1, Math.max(pre, seq) * absorb + flash + breath + 0.35 * kyBump(t, M.CLAW + 0.1, 0.3)));
    }
    return out;
  }
  /** Placas centrais: afastamento de cada uma (tiles), abertura 0..1 e tremor. */
  function gdSlab(t) {
    const M = GROUDON_T, sm = mewSmooth, D = G.GroudonFX.SLAB_D;
    const close = t < M.STOMP + 0.1 ? 1 : 1 - Math.pow(G.U.clamp((t - M.STOMP - 0.1) / (M.CLOSE_END - M.STOMP - 0.1), 0, 1), 1.7);
    const d = [0, 0, 0, 0];
    const first = 0.3 * sm((t - M.SLAB0) / 1.8);
    for (let i = 0; i < 4; i++) {
      const k = sm((t - M.SPLIT - ((i + 1) % 4) * 0.28) / (M.OPEN_FULL - M.SPLIT));
      d[i] = (i === 3 ? first * (1 - k) + D * k : D * k) * close;
    }
    const open = G.U.clamp(sm((t - M.SLAB0) / 1.6) * 0.3 + sm((t - M.SPLIT) / (M.OPEN_FULL - M.SPLIT)) * 0.7, 0, 1) * close;
    const shake = ((t >= M.SLAB0 && t < M.OPEN_FULL) || (t >= M.STOMP && t < M.CLOSE_END - 0.4)) ? 1 : 0;
    return { d, open, shake };
  }
  function gdState(t) {
    const M = GROUDON_T, sm = mewSmooth, S = {};
    const post = t >= M.FRAME ? sm((t - M.FRAME) / 2.5) : 0;
    S.dim = 1 - 0.82 * sm((t - M.GRADE0) / 3.5);
    S.dark = 0.52 - 0.1 * sm((t - M.BEAM) / 3);
    S.warm = (0.88 * sm((t - M.GRADE0) / (M.GRADE1 - M.GRADE0)) + 0.18 * kyBump(t, M.FLASH + 0.3, 0.5) * (1 - sm((t - M.GRADE0) / 2)) + 0.12 * kyBump(t, M.STOMP, 0.3)) * (1 - 0.28 * post);
    S.cover = (0.66 + 0.12 * sm((t - 5) / 10)) * (1 - 0.4 * post);
    S.hole = sm((t - M.CLOUDS) / 4.2);
    S.beam = sm((t - M.BEAM) / 2.4);
    S.smoke = sm((t - M.SMOKE) / 3.6);
    S.flash = 0.75 * kyBump(t, M.FLASH + 0.25, 0.4) + 0.55 * kyBump(t, M.STOMP + 0.05, 0.16) + 0.25 * kyBump(t, M.SPLIT + 0.6, 0.5);
    let heat = 0.6 * sm((t - M.HEAT) / 3.5) + 0.4 * sm((t - M.SPLIT) / 3);
    heat *= 1 - 0.55 * sm((t - M.CLOUDS) / 3);
    heat += 0.7 * kyBump(t, M.WAVE + 0.5, 0.7) + 0.5 * kyBump(t, M.STOMP + 0.2, 0.5);
    S.heat = Math.min(1.2, heat) * (1 - sm((t - M.END - 0.4) / 1.6));
    S.vein = 0.12 + 0.7 * sm((t - M.SPLIT) / 5);
    S.glowK = Math.min(1, 0.9 * gdBreath(t) + 0.8 * kyBump(t, M.ROAR1 + 0.9, 0.7) + 0.7 * kyBump(t, M.CLAW + 0.3, 0.5) + 0.8 * kyBump(t, M.ROAR2 + 0.8, 0.7) + 0.5 * kyBump(t, M.STOMP + 0.1, 0.2));
    S.post = post;
    return S;
  }
  /** 0..1: o corpo se estica e treme enquanto ruge (dois rugidos). */
  function gdRoar(t) {
    const M = GROUDON_T, sm = mewSmooth;
    return Math.max(sm((t - M.ROAR1) / 0.35) * (1 - sm((t - (M.ROAR1 + 2.6)) / 0.6)), 0.8 * sm((t - M.ROAR2) / 0.3) * (1 - sm((t - (M.ROAR2 + 1.5)) / 0.6)));
  }
  /** Altura abaixo do chão (depth, px), salto antes do pisão (z) e achatamento. */
  function gdPose(t, bodyH) {
    const M = GROUDON_T, sm = mewSmooth;
    const H = bodyH + 34;
    let depth = 0, z = 0, squash = 1;
    if (t < M.RISE0) depth = H;
    else if (t < M.RISE1) {
      const u = (t - M.RISE0) / (M.RISE1 - M.RISE0);
      depth = H * (1 - sm(u) * (0.35 + 0.65 * sm(u))) + Math.sin(t * 8.5) * 1.4 * (1 - u);
    } else if (t < M.STOMP) {
      const u = (t - M.RISE1) / (M.STOMP - M.RISE1);
      z = 13 * Math.sin(Math.PI * Math.pow(u, 1.8));
    }
    if (t >= M.STOMP) squash = 1 - 0.06 * kyBump(t, M.STOMP + 0.1, 0.13);
    const ro = gdRoar(t);
    squash += 0.055 * ro;
    z += 5 * ro;
    if (t >= M.CROUCH) squash = Math.min(squash, 1 - 0.07 * sm((t - M.CROUCH) / 0.9) + 0.07 * sm((t - M.FRAME - 0.6) / 1.2));
    return { depth: Math.max(0, depth), z, squash };
  }
  const GD_CAM = (() => {
    const M = GROUDON_T;
    return [
      [0, 0, 1.6, 0.92], [M.Q1, 0, 0.8, 0.9], [M.CRACK0, 0, 0.2, 0.9], [M.SPLIT, 0, -0.2, 1.05], [M.RISE0, 0, -0.8, 1.2],
      [M.RISE1, 0, -1.8, 1.25], [M.STOMP + 0.6, 0, -1.4, 1.15], [M.ROAR1 + 1.2, 0, -3.8, 0.95], [M.BEAM + 1.5, 0, -4.4, 0.85],
      [M.CLAW - 0.4, 0, -1.4, 0.95], [M.CLAW + 1.6, 0, 0.6, 0.78], [M.ARMS, 0, -0.8, 0.95], [M.CROUCH, 0, -0.4, 1.0],
      [M.FRAME, 0, 0.9, 0.95], [M.END, 0, 1.8, 1.0]
    ];
  })();
  function gdCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < GD_CAM.length - 2 && t >= GD_CAM[i + 1][0]) i++;
    const a = GD_CAM[i], b = GD_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.6 };
  }
  function gdOnce(key, mark, fn) {
    if (intro.t < mark || intro.fired[key]) return;
    intro.fired[key] = 1;
    if (!intro.seeked) fn();
  }

  function updateGroudonIntro(dt, arena) {
    const M = GROUDON_T, sm = mewSmooth;
    gdPlanOf();
    intro.mark = M;
    const t = intro.t;
    const ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const S = gdState(t);
    const A = G.Audio, cam = G.Camera;
    // cama de som: ronco de rocha que cresce, chiado de calor, estalos
    if (A && A.groudonAir) {
      if (t >= M.FRAME + 0.5) A.groudonAir(-1, -1, -1, 0);
      else {
        const rumble = 0.006 + 0.012 * sm((t - M.Q1) / 2) + 0.02 * sm((t - M.HEAT) / 4) + 0.04 * sm((t - M.SLAB0) / 3) * (1 - 0.45 * sm((t - M.STOMP) / 2));
        const heat = 0.001 + 0.03 * sm((t - M.HEAT) / 4) + 0.025 * sm((t - M.SPLIT) / 3) + 0.02 * S.beam;
        const grit = (t >= M.CRACK0 && t < M.STOMP + 1) ? 0.012 * sm((t - M.CRACK0) / 4) : 0.002;
        A.groudonAir(rumble, heat, grit, t >= M.ARMS ? 0.9 : 0.15);
      }
    }
    if (A) {
      gdOnce('pebble', M.PEBBLE0, () => A.groudonPebble());
      gdOnce('q1', M.Q1, () => { A.groudonTremor(0.5); if (cam) cam.kick(0.12); });
      gdOnce('q1c', M.Q1 + 0.9, () => A.groudonCrack(0.4));
      gdOnce('q2', M.Q2, () => { A.groudonTremor(1.0); if (cam) cam.kick(0.3); });
      gdOnce('q2c', M.Q2 + 0.8, () => { A.groudonCrack(0.6, 0); A.groudonCrack(0.5, 0.35); });
      for (let n = 0; n < 8; n++) gdOnce('ck' + n, M.CRACK0 + n * (M.CRACK1 - M.CRACK0) / 8 + 0.1, () => A.groudonCrack(0.45 + n * 0.07));
      gdOnce('slab0', M.SLAB0, () => { A.groudonShift(); if (cam) cam.kick(0.15); });
      gdOnce('split', M.SPLIT, () => { A.groudonShift(); A.groudonTremor(1.1); if (cam) cam.kick(0.5); });
      gdOnce('flash', M.FLASH, () => { A.groudonFlash(); if (cam) cam.kick(0.55); });
      gdOnce('rise', M.RISE0, () => A.groudonRise());
      for (let n = 0; n < 9; n++) gdOnce('deb' + n, M.DEB0 + 0.55 + n * (M.DEB1 - M.DEB0) / 9, () => A.groudonDebris(0.5 + 0.07 * (n % 4)));
      gdOnce('stomp', M.STOMP, () => { A.groudonStomp(); if (cam) cam.kick(1.0); });
      gdOnce('roar1', M.ROAR1, () => A.groudonRoar(1));
      gdOnce('roar1k', M.ROAR1 + 0.6, () => { if (cam) cam.kick(0.6); });
      gdOnce('beam', M.BEAM, () => A.groudonBeam());
      gdOnce('claw', M.CLAW, () => { A.groudonClaw(); if (cam) cam.kick(0.55); });
      gdOnce('chunk', M.CHUNK, () => A.groudonChunk());
      gdOnce('b1', M.ARMS, () => A.groudonBreath());
      gdOnce('b2', M.ARMS + 2.6, () => A.groudonBreath());
      gdOnce('wave', M.WAVE, () => { A.groudonWave(); if (cam) cam.kick(0.3); });
      gdOnce('drums', M.FRAME, () => A.groudonDrums());
      gdOnce('roar2', M.ROAR2, () => { A.groudonRoar(0.65); if (cam) cam.kick(0.6); });
    }
    if (t >= M.FRAME) gdOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Groudon ha despertado la tierra!', 2.4, true); });
    // tremores contínuos
    if (cam) {
      if (t >= M.SPLIT && t < M.OPEN_FULL) cam.kick(dt * 0.35);
      if (t >= M.RISE0 && t < M.RISE1) cam.kick(dt * 0.22);
      if (t >= M.ROAR1 + 0.5 && t < M.ROAR1 + 2.6) cam.kick(dt * 0.5);
      if (t >= M.ROAR2 + 0.4 && t < M.ROAR2 + 1.4) cam.kick(dt * 0.4);
      if (t >= M.CLAW && t < M.CLAW + 1.8) cam.kick(dt * 0.25);
    }

    // Groudon
    const e = bossEnt();
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.cineHide = true;
      e.x = arena.x;
      e.y = arena.y + GD_FOOT * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.anim.once = false;
      if (!e.anim.cur || intro.seeked) e.anim.loop('Idle', 0.5);
      // o rugido e os braços abertos usam a pose de carga (peito para fora); a garra usa o golpe de Attack
      gdOnce('a1', M.ROAR1 - 0.1, () => e.anim.loop('Charge', 0.5));
      gdOnce('a1e', M.ROAR1 + 3.0, () => e.anim.loop('Idle', 0.5));
      gdOnce('a2', M.CLAW - 0.15, () => { e.anim.loop('Idle', 0.5); e.anim.play('Attack', { speed: 0.55 }); });
      gdOnce('a3', M.ARMS - 0.1, () => e.anim.loop('Charge', 0.35));
      gdOnce('a3e', M.CROUCH - 0.1, () => e.anim.loop('Idle', 0.5));
      gdOnce('a4', M.ROAR2 - 0.05, () => e.anim.loop('Charge', 0.6));
      e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (cam) {
      const goal = gdCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y + GD_FOOT * ts;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.groudonAir) A.groudonAir(-1, -1, -1, 0);
  }

  function drawGroudonFloor(ctx) {
    if (!intro || intro.dex !== GROUDON || !G.GroudonFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== GROUDON) return;
    const FX = G.GroudonFX, M = GROUDON_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = gdPlanOf(), F = gdFloorOf();
    const t = gdT(), now = performance.now() / 1000;
    const S = gdState(t), Sl = gdSlab(t);
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { vein: S.vein, now });
    FX.drawSmoke(ctx, plan, ax, ay, ts, now, S.smoke, 0.8 - 0.2 * S.warm);
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawCracks(ctx, F, ax, ay, gdBands(t), now);
    FX.drawClaw(ctx, plan, ax, ay, t, M, gdBreath(t));
    FX.drawUnder(ctx, ax, ay, ts, Sl.open * (0.7 + 0.5 * S.flash), now);
    const e = bossEnt();
    const mid = (e && !intro.done && t >= M.FLASH - 0.3 && t < M.RISE0 + 4.4) ? c => {
      const a = 0.9 * sm((t - (M.FLASH - 0.3)) / 0.8) * (1 - sm((t - (M.RISE0 + 1.2)) / 3));
      c.save();
      c.beginPath();
      c.arc(ax, ay, FX.R_HOLE * ts * 0.92, 0, TAU);
      c.clip();
      FX.drawBody(c, e, { x: ax, y: ay + ts * 1.3, sil: 1, a });
      c.restore();
    } : null;
    if (Sl.open > 0.004 || Sl.d[0] > 0.004) FX.drawHole(ctx, F, ax, ay, Sl.d, Sl.open, now, Sl.shake, mid);
    FX.drawStones(ctx, plan, ax, ay, ts, t, M, false);
    // onda do pisão e poeira dos pés
    if (t >= M.STOMP && t < M.STOMP + 1.6) {
      const age = t - M.STOMP;
      FX.drawShock(ctx, ax, ay + GD_FOOT * ts, age * 360, Math.min(1, age * 5) * (1 - age / 1.6));
      if (age > 0.22) FX.drawShock(ctx, ax, ay + GD_FOOT * ts, (age - 0.22) * 300, Math.min(1, (age - 0.22) * 5) * (1 - (age - 0.22) / 1.38) * 0.6);
      for (let k = 0; k < 4; k++) FX.drawPuff(ctx, ax + (k - 1.5) * ts * 1.1, ay + GD_FOOT * ts + ts * 0.3, age / 1.5, 2.6, 30 + k, (1 - age / 1.5) * 0.8);
    }
    // a garra bate
    if (t >= M.CLAW && t < M.CLAW + 1.6) {
      const age = t - M.CLAW;
      const cx = ax + FX.CLAW_P0[0] * ts, cy = ay + FX.CLAW_P0[1] * ts;
      FX.drawShock(ctx, cx, cy, age * 220, Math.min(1, age * 6) * (1 - age / 1.6) * 0.8);
      FX.drawPuff(ctx, cx, cy, age / 1.4, 2.2, 61, (1 - age / 1.4) * 0.8);
    }
    // última onda de calor
    if (t >= M.WAVE && t < M.WAVE + 2.4) {
      const age = t - M.WAVE;
      FX.drawShock(ctx, ax, ay, age * 330, Math.min(1, age * 3) * (1 - age / 2.4) * 0.5);
    }
    ctx.restore();
  }

  function drawGroudonAir(ctx) {
    if (!intro || intro.dex !== GROUDON || !G.GroudonFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== GROUDON) return;
    const FX = G.GroudonFX, M = GROUDON_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = gdPlanOf();
    const t = gdT(), now = performance.now() / 1000, done = intro.done;
    const S = gdState(t), Sl = gdSlab(t);
    ctx.save();
    FX.drawStones(ctx, plan, ax, ay, ts, t, M, true);
    const e = bossEnt();
    if (e && !done && t >= M.RISE0) {
      const P = gdPose(t, e.bodyH || 90);
      const gy = ay + GD_FOOT * ts, by = gy + P.depth - P.z;
      const rising = P.depth > 0.5;
      const sil = G.U.clamp(0.92 * (1 - sm((t - M.RISE0 - 1.2) / 3.6)), 0, 1);
      const underRise = 0.95 * (1 - sm((t - M.RISE1 - 0.4) / 2.2));
      const under = Math.max(underRise, t > M.STOMP ? 0.1 + 0.16 * gdBreath(t) : 0) + 0.3 * S.flash;
      FX.drawBodyShadow(ctx, ax, gy, 54 * e.anim.scale * (1 - P.depth / ((e.bodyH || 90) + 34)) + 4, 1 - P.depth / ((e.bodyH || 90) + 34));
      // brilho das marcas por trás do corpo
      if (S.glowK > 0.03) FX.glow(ctx, ax, by - (e.bodyH || 90) * 0.5, 150, 120, S.glowK * 0.3, 'rgba(255,110,50,0.75)', 'rgba(220,50,20,0.2)');
      const ro = gdRoar(t);
      const jx = ro > 0.05 ? Math.round(Math.sin(now * 61) * 1.3 * ro) * PX_GD : 0;
      if (ro > 0.05) {
        const age = t < M.ROAR2 - 1 ? t - M.ROAR1 : t - M.ROAR2;
        FX.drawRoarWaves(ctx, ax, by - (e.bodyH || 90) * 0.78, age, ro);
      }
      FX.drawBody(ctx, e, {
        x: ax + jx, y: by, wl: rising ? gy + ts * 0.45 : null, sil, under: Math.min(1, under),
        bright: 1 + 0.18 * S.glowK, sat: 1 + 0.34 * S.glowK, squash: P.squash, a: 1
      });
    }
    FX.drawEmbers(ctx, plan, ax, ay, ts, t, G.U.clamp(Sl.open * 1.1 + (t > M.STOMP ? 0.22 * (1 - sm((t - M.STOMP - 1) / 2)) : 0), 0, 1));
    FX.drawMotes(ctx, plan, ax, ay, ts, t, 0.9 * sm((t - M.HEAT) / 3), S.beam);
    FX.drawBeam(ctx, ax, ay, ts, S.beam, now);
    ctx.restore();
  }

  function drawGroudonOverlay(ctx, w, h) {
    if (!intro || intro.dex !== GROUDON || !G.GroudonFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const FX = G.GroudonFX, M = GROUDON_T, ts = tile(), cam = G.Camera;
    const t = gdT(), S = gdState(t), now = performance.now() / 1000;
    const sx = (arena.x - cam.left()) * cam.scale, sy = (arena.y - cam.top()) * cam.scale;
    FX.drawClouds(ctx, w, h, { cover: S.cover, hole: S.hole, hx: G.U.clamp(sx / w, 0.2, 0.8), hy: 0.1, warm: S.warm, now, amax: 0.52 - 0.12 * S.post });
    FX.drawGrade(ctx, w, h, { dark: S.dark, dim: S.dim, warm: S.warm, flash: S.flash });
    const R = ts * 11.5 * cam.scale;
    FX.drawHeat(ctx, w, h, { x0: sx - R, x1: sx + R, y0: sy - R * 0.85, y1: sy + R * 0.95 }, S.heat, now);
  }

  /** Dentes de pedra: ordenados por y junto com os personagens. */
  function groudonDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'groudon' || !G.GroudonFX) return [];
    if (a._groudonDraw) return a._groudonDraw;
    const ts = tile();
    a._groudonDraw = GROUDON_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          if (!intro || intro.dex !== GROUDON) return;
          const M = GROUDON_T, t = gdT(), now = performance.now() / 1000;
          const bands = gdBands(t);
          const lit = Math.min(1, Math.max(bands[2], bands[3], bands[4]) * 0.9 + 0.05);
          const evs = [M.Q1, M.Q2, M.SPLIT, M.STOMP, M.CLAW + 0.4];
          const dust = evs.filter(v => t >= v).map(v => t - v - i * 0.07);
          let shake = 0;
          for (const [a0, a1] of [[M.Q1, M.Q1 + 0.7], [M.Q2, M.Q2 + 1.1], [M.SLAB0, M.OPEN_FULL], [M.STOMP, M.STOMP + 1.2], [M.CLAW, M.CLAW + 1.3], [M.ROAR1 + 0.5, M.ROAR1 + 2.6], [M.ROAR2 + 0.4, M.ROAR2 + 1.5]]) {
            if (t >= a0 && t < a1 && !intro.done) shake = a0 === M.ROAR1 + 0.5 || a0 === M.ROAR2 + 0.4 ? 0.5 : 1;
          }
          G.GroudonFX.drawTooth(ctx, cx, cy, ts, i, now, lit, shake, {
            chipped: i === 1 && t >= M.CHUNK, chunkT: i === 1 ? t - M.CHUNK : null, dust
          });
        }
      };
    });
    return a._groudonDraw;
  }

  /* ====================== REGIROCK ======================
   * "O Guardião das Ruínas". Câmara circular de arenito, escura e em silêncio: um grão de areia cai no
   * disco central e rola até um glifo, que acende; o do lado oposto responde e a luz percorre o anel
   * externo; um rumor atrás das paredes faz as pedrinhas dos nichos tremer e cair; o disco se desloca,
   * uma linha escura aparece entre as placas e as pedras soltas rolam para a fenda (cada encaixe faz as
   * inscrições pulsarem); o disco se abre em cunhas e as peças do Regirock sobem, pairam e se encaixam
   * (braços apoiados na borda, corpo, cabeça, e por fim a pedra do ombro); a fenda se fecha quase toda;
   * os pontos do rosto piscam da esquerda para a direita e acendem juntos; ele inclina a cabeça, um
   * fragmento do braço se solta e uma pedra do chão ocupa o lugar antes de ele tocar o piso; pisão
   * (os anéis brilham em sequência, poeira cai do teto), braços erguidos e rugido de rochas; as
   * inscrições se apagam uma a uma, sobram só os pontos do rosto, a música entra e ele dá um passo.
   * Tudo sai de intro.t (debugSeek funciona). */
  const REGIROCK_T = {
    GRAIN0: 0.8, LAND: 1.5, ROLL1: 3.1, LIT1: 3.2, LIT2: 4.2,
    SWEEP0: 4.5, SWEEP1: 8.2, RUMBLE: 5.6, NICHE: [6.2, 7.0, 7.8],
    SHIFT: 8.4, LOOSE0: 8.9, LOOSE1: 12.6, R2: 9.9, R1: 11.0,
    SPLIT: 12.8, OPEN_FULL: 14.6,
    RISE0: 13.6, BODY: 17.9, ARMS_IN: 19.9, LAST: 20.8,
    CLOSE0: 21.6, CLOSE1: 23.2,
    DOTS0: 23.8, DOTS_ALL: 26.2,
    TILT0: 26.8, TILT1: 28.1, FRAG: 28.5, FIT: 29.3,
    STOMP: 30.4, ROAR: 31.7, ROAR_END: 34.2,
    OUT0: 34.4, OUT1: 36.6, FRAME: 36.4, STEP: 36.9, END: 38.4
  };
  /** Colunas quebradas 2×2 (canto noroeste, em tiles a partir do centro): cobertura na luta. */
  const RG_PILLARS = [[-7, -4], [6, -4], [-7, 3], [6, 3]];
  function regirockPillars() { return RG_PILLARS; }
  const PX_RG = G.Sprites.PX;
  const RG_FOOT = 0.45;            // tiles abaixo do centro onde ele pisa
  const RG_STEP = 12;              // px do passo final
  const PIECE_IDS_RG = ['spikeL', 'spikeR', 'coilL', 'coilR', 'fistL', 'fistR', 'footL', 'footR', 'bellyL', 'bellyR', 'face', 'crown'];
  let rgLS = null, rgLSt = -1;

  function rgT() {
    const M = REGIROCK_T;
    if (!intro || intro.dex !== REGIROCK) return M.END + 6;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  function rgPlanOf() {
    if (!intro) return null;
    if (!intro.plan) intro.plan = G.RegirockFX.makePlan(tile(), REGIROCK_T);
    return intro.plan;
  }
  function rgFloorOf() { return G.RegirockFX.floorOf(tile()); }
  function rgLight(t) {
    const FX = G.RegirockFX;
    if (!rgLS) rgLS = FX.newLight();
    if (rgLSt !== t) { FX.lightState(t, REGIROCK_T, rgPlanOf(), rgLS); rgLSt = t; }
    return rgLS;
  }
  function rgBodyOf(e) {
    if (!intro) return null;
    if (intro.body !== undefined && intro.body !== null) return intro.body || null;
    const sh = G.Sprites.sheet(e.dex, 'Idle', !!(e.anim && e.anim.shiny));
    const meta = G.Sprites.animMeta(e.dex, 'Idle', !!(e.anim && e.anim.shiny));
    if (!sh || !meta || !G.Sprites.sheetOk(sh)) return null;
    intro.body = G.RegirockFX.makeBody(sh, meta) || false;
    return intro.body || null;
  }
  /** Estado de cena: escuridão, luz dourada, poeira, brilho dos sulcos da parede. */
  function rgState(t) {
    const M = REGIROCK_T, sm = mewSmooth, S = {};
    const post = t >= M.FRAME ? sm((t - M.FRAME) / 2.5) : 0;
    S.dark = 0.9 - 0.2 * sm((t - M.LIT1) / 2) - 0.14 * sm((t - M.R1) / 3) - 0.1 * sm((t - M.DOTS_ALL) / 2) - 0.1 * post;
    S.dim = 1 - 0.55 * sm((t - M.LIT1) / 3) - 0.25 * sm((t - M.SPLIT) / 3) - 0.1 * post;
    S.warm = 0.1 * sm((t - M.SPLIT) / 4) + 0.25 * bump_(t, M.STOMP, 0.3) + 0.2 * bump_(t, M.ROAR + 0.4, 0.8) + 0.12 * post;
    S.haze = 0.9 * bump_(t, M.STOMP + 0.7, 1.1) + 0.7 * bump_(t, M.ROAR + 1.0, 1.3) + 0.5 * bump_(t, M.SPLIT + 1.0, 1.0);
    S.flash = 0.35 * bump_(t, M.SPLIT + 0.1, 0.25) + 0.55 * bump_(t, M.STOMP + 0.05, 0.14) + 0.3 * bump_(t, M.ROAR + 0.25, 0.3) + 0.4 * bump_(t, M.DOTS_ALL + 0.1, 0.25) + 0.45 * bump_(t, M.LAST + 0.55, 0.15);
    S.shaft = 0.34 + 0.3 * sm((t - M.SWEEP0) / 4) + 0.2 * bump_(t, M.STOMP + 0.5, 1.2) + 0.12 * sm((t - M.RISE0) / 5);
    S.vein = 0.12 + 0.75 * sm((t - M.SWEEP0 - 1.5) / 5) * (1 - sm((t - M.OUT0) / (M.OUT1 - M.OUT0)));
    S.fall = 0.18 * sm((t - M.RUMBLE) / 2) + 0.35 * bump_(t, M.RUMBLE + 1.0, 1.2) + 0.5 * bump_(t, M.SPLIT + 0.8, 1.2) + 0.95 * bump_(t, M.STOMP + 0.8, 1.5) + 0.7 * bump_(t, M.ROAR + 0.8, 1.6) + 0.12;
    S.seam = sm((t - M.SHIFT) / 0.8) * (1 - sm((t - M.CLOSE1 + 0.5) / 1.2));
    S.post = post;
    return S;
  }
  function bump_(t, t0, w) { const d = (t - t0) / w; return Math.exp(-d * d); }
  /** Fenda do disco: seis cunhas que se afastam, deslocamento prévio e fechamento quase total. */
  function rgSlab(t) {
    const M = REGIROCK_T, sm = mewSmooth, D = G.RegirockFX.SLAB_D;
    const close = t < M.CLOSE0 ? 1 : 1 - 0.93 * sm((t - M.CLOSE0) / (M.CLOSE1 - M.CLOSE0));
    const d = [];
    for (let i = 0; i < 6; i++) d.push(D * sm((t - M.SPLIT - (i % 3) * 0.12) / (M.OPEN_FULL - M.SPLIT)) * close);
    const open = sm((t - M.SPLIT) / 1.4) * (t < M.CLOSE0 ? 1 : 1 - 0.88 * sm((t - M.CLOSE0) / (M.CLOSE1 - M.CLOSE0)));
    const pre = sm((t - M.SHIFT) / 0.9) * (1 - sm((t - M.SPLIT) / 0.6));
    const shake = ((t >= M.SHIFT && t < M.SHIFT + 1.2) || (t >= M.SPLIT && t < M.CLOSE1 - 0.6)) ? 1 : 0;
    return { d, open, seam: sm((t - M.SHIFT) / 0.8), sx: 3 * PX_RG * pre, sy: -2 * PX_RG * pre, shake };
  }
  const RG_CAM = (() => {
    const M = REGIROCK_T;
    return [
      [0, 0, 0.6, 1.35], [M.GRAIN0, 0, -0.8, 1.3], [M.LIT1, 0.3, -1.6, 1.15], [M.SWEEP0, 0, 0, 1.0],
      [M.SWEEP1, 0, -0.4, 0.92], [M.RUMBLE, 0, -2.6, 0.95], [M.NICHE[1] + 1.2, 0, -3.0, 0.95],
      [M.SHIFT, 0, 0, 1.2], [M.LOOSE1 - 1.5, 0, 0, 1.1], [M.SPLIT, 0, 0, 1.25], [M.RISE0 + 2, 0, -0.4, 1.3],
      [M.BODY, 0, -0.8, 1.35], [M.LAST + 0.6, 0, -0.8, 1.25], [M.DOTS0, 0, -1.0, 1.55], [M.DOTS_ALL, 0, -1.0, 1.6],
      [M.TILT1, 0, -0.8, 1.45], [M.FRAG, -0.7, -0.2, 1.7], [M.FIT + 0.8, -0.3, -0.6, 1.45], [M.STOMP - 0.3, 0, 0, 1.2],
      [M.STOMP + 0.7, 0, 0.2, 1.2], [M.ROAR, 0, -0.8, 1.35], [M.ROAR_END, 0, -0.2, 1.15], [M.FRAME, 0, 0.8, 1.0], [M.END, 0, 1.8, 1.0]
    ];
  })();
  function rgCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < RG_CAM.length - 2 && t >= RG_CAM[i + 1][0]) i++;
    const a = RG_CAM[i], b = RG_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.6 };
  }
  function rgOnce(key, mark, fn) {
    if (intro.t < mark || intro.fired[key]) return;
    intro.fired[key] = 1;
    if (!intro.seeked) fn();
  }

  function updateRegirockIntro(dt, arena) {
    const M = REGIROCK_T, sm = mewSmooth;
    rgPlanOf();
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera, plan = intro.plan;
    // cama de som: ronco de rocha, zumbido de pedra, areia fina
    if (A && A.regirockAir) {
      if (t >= M.FRAME + 0.5) A.regirockAir(-1, -1, -1, 0);
      else {
        const out = 1 - sm((t - M.OUT0) / (M.OUT1 - M.OUT0));
        const rumble = 0.005 + 0.012 * sm((t - M.RUMBLE) / 3) + 0.03 * sm((t - M.SPLIT) / 3) * (1 - 0.5 * sm((t - M.CLOSE1) / 2)) + 0.012 * sm((t - M.ROAR) / 1);
        const hum = (0.003 + 0.018 * sm((t - M.LIT1) / 2) + 0.02 * sm((t - M.SWEEP0) / 4) + 0.012 * sm((t - M.SPLIT) / 3)) * out;
        const grit = 0.003 + 0.012 * sm((t - M.RUMBLE) / 3) + 0.014 * bump_(t, M.STOMP + 0.8, 1.4);
        A.regirockAir(rumble, hum, grit, t >= M.RISE0 ? 0.9 : 0.15);
      }
    }
    if (A && A.regirockSand) {
      rgOnce('sand', M.GRAIN0, () => A.regirockSand());
      rgOnce('roll', M.LAND, () => A.regirockRoll());
      rgOnce('g1', M.LIT1, () => { A.regirockGlyph(0); if (cam) cam.kick(0.05); });
      rgOnce('g2', M.LIT2, () => A.regirockGlyph(2));
      rgOnce('sweep', M.SWEEP0, () => A.regirockSweep());
      for (let n = 0; n < 9; n++) rgOnce('gs' + n, M.SWEEP0 + 0.7 + n * 0.38, () => A.regirockGlyph(n % 6, 0));
      rgOnce('rumble', M.RUMBLE, () => { A.regirockRumble(1); if (cam) cam.kick(0.18); });
      M.NICHE.forEach((tt, i) => rgOnce('peb' + i, tt, () => A.regirockPebble(0.8 + i * 0.15)));
      rgOnce('shift', M.SHIFT, () => { A.regirockGrind(2.2, 0.9); if (cam) cam.kick(0.12); });
      plan.loose.forEach((s, i) => rgOnce('l' + i, s.t1 - 0.04, () => A.regirockFit(0.5 + (i % 3) * 0.22)));
      rgOnce('r2', M.R2, () => A.regirockGlyph(3));
      rgOnce('r1', M.R1, () => A.regirockGlyph(4));
      rgOnce('split', M.SPLIT, () => { A.regirockOpen(); if (cam) cam.kick(0.5); });
      rgOnce('rise', M.RISE0, () => A.regirockRise());
      PIECE_IDS_RG.forEach((id, i) => {
        const s = plan.asm[id];
        rgOnce('f' + id, s.s1, () => { if (id === 'spikeR') { A.regirockLock(); if (cam) cam.kick(0.3); } else A.regirockFit(0.7 + (i % 4) * 0.15); });
      });
      rgOnce('close', M.CLOSE0, () => A.regirockGrind(1.8, 0.7));
      rgOnce('dust1', M.CLOSE0 + 0.4, () => A.regirockDust());
      for (let n = 0; n < 7; n++) rgOnce('d' + n, M.DOTS0 + n * 0.28, () => A.regirockDot(n));
      rgOnce('eyes', M.DOTS_ALL, () => { A.regirockEyes(); if (cam) cam.kick(0.2); });
      rgOnce('swap', M.FRAG, () => A.regirockSwap());
      rgOnce('stomp', M.STOMP, () => { A.regirockStomp(); if (cam) cam.kick(1.0); });
      rgOnce('dust2', M.STOMP + 0.4, () => A.regirockDust());
      rgOnce('roar', M.ROAR, () => { A.regirockRoar(1); if (cam) cam.kick(0.5); });
      rgOnce('out', M.OUT0, () => A.regirockOut());
      rgOnce('drums', M.FRAME, () => A.regirockDrums());
      rgOnce('step', M.STEP + 0.45, () => { A.regirockStep(); if (cam) cam.kick(0.6); });
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Regirock ha despertado en las ruinas!', 2.4, true); });
    // tremores contínuos
    if (cam) {
      if (t >= M.RUMBLE && t < M.RUMBLE + 2.2) cam.kick(dt * 0.18);
      if (t >= M.SHIFT && t < M.SHIFT + 1.4) cam.kick(dt * 0.15);
      if (t >= M.SPLIT && t < M.OPEN_FULL) cam.kick(dt * 0.3);
      if (t >= M.RISE0 + 1 && t < M.LAST + 0.6) cam.kick(dt * 0.1);
      if (t >= M.ROAR + 0.2 && t < M.ROAR + 2.6) cam.kick(dt * 0.45);
    }

    const e = bossEnt();
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.cineHide = true;
      e.x = arena.x;
      e.y = arena.y + RG_FOOT * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.anim.once = false;
      if (!e.anim.cur || intro.seeked) e.anim.loop('Idle', 0.5);
      e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (cam) {
      const goal = rgCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y + RG_FOOT * ts + RG_STEP;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.regirockAir) A.regirockAir(-1, -1, -1, 0);
  }

  /** Poeira de impacto: pedras que caem, pedras que se encaixam, peças que travam. */
  function rgPuffs(arena, ts) {
    if (intro.puffs) return intro.puffs;
    const M = REGIROCK_T, plan = intro.plan, L = [];
    plan.loose.forEach(s => {
      const a = s.a + s.sw;
      L.push({ t: s.t1 - 0.1, x: arena.x + Math.cos(a) * 2.7 * ts, y: arena.y + Math.sin(a) * 2.7 * ts * 0.97, size: 0.8, seed: s.s, dur: 0.9 });
    });
    plan.niche.forEach(nc => {
      for (const p of nc.peb) {
        if (p.fall == null) continue;
        const yEdge = -Math.sqrt(Math.max(0, 11.3 * 11.3 - nc.xc * nc.xc));
        L.push({ t: p.fall + 0.52, x: arena.x + (nc.xc + p.dx) * ts + (p.dx > 0 ? 3 : -3), y: arena.y + yEdge * ts + ts * 0.18, size: 0.8, seed: p.s, dur: 1.0 });
      }
    });
    L.push({ t: M.LAND, x: arena.x + plan.grain.land[0] * ts, y: arena.y + plan.grain.land[1] * ts, size: 0.35, seed: 1, dur: 0.6 });
    intro.puffs = L;
    return L;
  }

  function drawRegirockFloor(ctx) {
    if (!intro || intro.dex !== REGIROCK || !G.RegirockFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== REGIROCK) return;
    const FX = G.RegirockFX, M = REGIROCK_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = rgPlanOf(), F = rgFloorOf();
    const t = rgT(), now = performance.now() / 1000;
    const S = rgState(t), Sl = rgSlab(t), LS = rgLight(t);
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { vein: S.vein, now });
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawShafts(ctx, plan, ax, ay, ts, S.shaft, now, 'pool');
    FX.drawInscriptions(ctx, F, ax, ay, LS, now, null, 'main');
    FX.drawHole(ctx, F, ax, ay, { d: Sl.d, open: Sl.open, seam: Sl.seam, sx: Sl.sx, sy: Sl.sy, shake: Sl.shake, now });
    FX.drawInscriptions(ctx, F, ax, ay, LS, now, [Sl.sx, Sl.sy], 'emb');
    FX.drawStones(ctx, plan, ax, ay, ts, t, M);
    FX.drawGrain(ctx, plan, ax, ay, ts, t, M, now);
    for (const p of rgPuffs(arena, ts)) {
      const age = t - p.t;
      if (age >= 0 && age < p.dur) FX.drawPuff(ctx, p.x, p.y, age / (p.dur * 0.9), p.size, p.seed, (1 - age / p.dur) * 0.8);
    }
    // a fenda solta poeira
    if (t >= M.SPLIT && t < M.SPLIT + 1.8) {
      const age = t - M.SPLIT;
      FX.drawShock(ctx, ax, ay, age * 240, Math.min(1, age * 4) * (1 - age / 1.8) * 0.7);
      for (let k = 0; k < 4; k++) FX.drawPuff(ctx, ax + (k - 1.5) * ts * 1.1, ay + ts * 0.4, age / 1.6, 2.2, 40 + k, (1 - age / 1.8) * 0.8);
    }
    ctx.restore();
  }

  function drawRegirockAir(ctx) {
    if (!intro || intro.dex !== REGIROCK || !G.RegirockFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== REGIROCK) return;
    const FX = G.RegirockFX, M = REGIROCK_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = rgPlanOf();
    const t = rgT(), now = performance.now() / 1000, done = intro.done;
    const S = rgState(t);
    ctx.save();
    const e = bossEnt();
    if (e && !done && t >= M.RISE0) {
      const B = rgBodyOf(e);
      if (B) {
        if (!intro.pose) intro.pose = {};
        const P = FX.pose(t, M, plan, B, intro.pose);
        const k = PX_RG * e.anim.scale;
        const gy = ay + RG_FOOT * ts + P.stepY;
        const wlOn = t < M.LAST + 0.7;
        const pitK = 1 - sm((t - M.CLOSE0) / (M.CLOSE1 - M.CLOSE0)) * 0.6;
        // brilho âmbar subindo do poço enquanto as peças emergem
        if (t < M.BODY + 2.5) FX.glow(ctx, ax, ay - ts * 0.5, ts * 3.4, ts * 2.8, 0.45 * sm((t - M.RISE0) / 1.5) * pitK * (1 - sm((t - M.BODY - 1) / 1.5)), 'rgba(255,140,50,0.7)', 'rgba(210,80,20,0.2)');
        const stand = sm((t - (M.BODY + 0.2)) / 0.6);
        FX.drawBodyShadow(ctx, ax, gy + PX_RG * 2, 52 * e.anim.scale * (0.4 + 0.6 * stand), 0.4 + 0.6 * stand);
        FX.drawBody(ctx, B, P, ax, gy, k, { wl: wlOn ? ay + RG_FOOT * ts + 4.5 * k : null, a: 1 });
        // poeira dos encaixes
        for (const id of FX.PIECE_IDS) {
          if (id === 'frag') continue;
          const s = plan.asm[id], pc = B.byId[id], age = t - s.s1;
          if (!pc || age < 0 || age > 1.0) continue;
          const wx = ax + (pc.cx - B.ax) * k, wy = gy + (pc.cy - B.ay) * k;
          FX.drawPuff(ctx, wx, wy + 4, age / 0.9, id === 'spikeR' ? 1.2 : 0.8, 70 + pc.i, (1 - age) * (id === 'spikeR' ? 0.9 : 0.6));
          if (id === 'spikeR' && age < 0.5) FX.glow(ctx, wx, wy, 56, 56, 0.7 * (1 - age / 0.5), 'rgba(255,200,120,0.9)', 'rgba(230,120,40,0.25)');
        }
        // pedra antiga bate no chão
        const hit = M.FRAG + 0.2 + Math.sqrt(2 * (33 - (B.byId.frag ? B.byId.frag.cy : 28)) / 22);
        if (t >= hit && t < hit + 1.1 && B.byId.frag) {
          const age = t - hit, wx = ax + (B.byId.frag.cx - B.ax) * k - 3, wy = gy + 2.5 * k;
          FX.drawPuff(ctx, wx, wy, age / 1.0, 0.9, 99, (1 - age / 1.1) * 0.8);
          if (age < 0.7) for (let q = 0; q < 4; q++) FX.drawPuff(ctx, wx - 6 + q * 5, wy + 2, 0.15 + age * 0.4, 0.3, 100 + q, 0.7 * (1 - age / 0.7));
        }
        // pisão e rugido: ondas pelo chão
        if (t >= M.STOMP && t < M.STOMP + 1.8) {
          const age = t - M.STOMP;
          FX.drawShock(ctx, ax, gy, age * 360, Math.min(1, age * 5) * (1 - age / 1.8));
          if (age > 0.25) FX.drawShock(ctx, ax, gy, (age - 0.25) * 300, Math.min(1, (age - 0.25) * 5) * (1 - (age - 0.25) / 1.55) * 0.6);
          for (let q = 0; q < 4; q++) FX.drawPuff(ctx, ax + (q - 1.5) * ts * 1.0, gy + ts * 0.25, age / 1.6, 2.4, 30 + q, (1 - age / 1.6) * 0.8);
        }
        for (let n = 0; n < 3; n++) {
          const age = t - (M.ROAR + 0.35 + n * 0.6);
          if (age >= 0 && age < 1.7) FX.drawShock(ctx, ax, gy, age * 250, Math.min(1, age * 4) * (1 - age / 1.7) * 0.5);
        }
        if (t >= M.STEP + 0.4 && t < M.STEP + 1.4) {
          const age = t - (M.STEP + 0.4);
          FX.drawShock(ctx, ax, gy, age * 220, Math.min(1, age * 6) * (1 - age / 1.0) * 0.5);
          FX.drawPuff(ctx, ax - 14, gy + 4, age / 0.9, 1.1, 120, (1 - age) * 0.7);
          FX.drawPuff(ctx, ax + 14, gy + 4, age / 0.9, 1.1, 121, (1 - age) * 0.7);
        }
      }
    }
    const Sl = rgSlab(t);
    FX.drawSeamDust(ctx, plan, ax, ay, ts, now, S.seam * 0.9 + 0.7 * sm((t - M.SPLIT) / 1.5) * (1 - sm((t - M.CLOSE1) / 1.2)), 2.55);
    FX.drawFalling(ctx, plan, ax, ay, ts, now, S.fall);
    FX.drawShafts(ctx, plan, ax, ay, ts, S.shaft, now, 'beam');
    ctx.restore();
  }

  function drawRegirockOverlay(ctx, w, h) {
    if (!intro || intro.dex !== REGIROCK || !G.RegirockFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const t = rgT(), S = rgState(t);
    G.RegirockFX.drawGrade(ctx, w, h, { dark: S.dark * (1 - 0.0), dim: S.dim, warm: S.warm, haze: S.haze, flash: S.flash });
  }

  /** Colunas quebradas: ordenadas por y junto com os personagens. */
  function regirockDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'regirock' || !G.RegirockFX) return [];
    if (a._regirockDraw) return a._regirockDraw;
    const ts = tile();
    a._regirockDraw = RG_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          if (!intro || intro.dex !== REGIROCK) return;
          const M = REGIROCK_T, t = rgT(), now = performance.now() / 1000;
          const LS = rgLight(t);
          const ang = Math.atan2(cy - a.y, cx - a.x), sec = G.U.clamp(Math.floor((ang + Math.PI) / TAU * G.RegirockFX.NSEC), 0, G.RegirockFX.NSEC - 1);
          const lit = Math.min(1, LS.groove[2 * G.RegirockFX.NSEC + sec] * 0.6 + LS.groove[3 * G.RegirockFX.NSEC + sec] * 0.55);
          const evs = [M.RUMBLE, M.SHIFT, M.SPLIT, M.STOMP, M.ROAR + 0.4];
          const dust = evs.filter(v => t >= v).map(v => t - v - i * 0.07);
          let shake = 0;
          for (const [a0, a1, k] of [[M.RUMBLE, M.RUMBLE + 1.6, 0.5], [M.SHIFT, M.SHIFT + 1.2, 0.5], [M.SPLIT, M.CLOSE0, 1], [M.STOMP, M.STOMP + 1.2, 1], [M.ROAR + 0.4, M.ROAR + 2.4, 0.6]]) {
            if (t >= a0 && t < a1 && !intro.done) shake = Math.max(shake, k);
          }
          G.RegirockFX.drawColumn(ctx, cx, cy, ts, i, now, lit, shake, { dust });
        }
      };
    });
    return a._regirockDraw;
  }

  /* ====================== REGICE ======================
   * "O Silêncio Congelado". Câmara circular de gelo numa ilha remota: o vento atravessa a fresta do muro,
   * a respiração do jogador vira nuvem, flocos deslizam até o centro e os cristais baixos acendem um a um,
   * fracos e breves; o vento morre e a câmara fica em silêncio. Uma linha fina cresce do disco até o muro,
   * outras formam um desenho de sete pontas, a luz azul corre pelas rachaduras, cristais se soltam do muro,
   * o piso vibra uma vez e a neve das bordas escorre revelando as inscrições. O disco clareia, uma
   * silhueta angular aparece sob o gelo, um brilho a percorre e as sete cunhas deslizam; névoa baixa sobe
   * do poço. Regice se ergue: cabeça, pontos do rosto em sequência, corpo e braços, lascas escorrendo;
   * paira imóvel, a névoa se afasta em círculos, inclina a cabeça e os pontos piscam juntos. Um pulso
   * atravessa o desenho e chega aos cristais, a geada cobre as bordas das placas, o vento volta com
   * flocos que giram em volta dele, ergue os braços e os cristais soam como taças. Baixa os braços, a
   * névoa se recolhe, a música entra e ele dá um leve impulso para a frente.
   * Tudo sai de intro.t (debugSeek funciona). */
  const REGICE_T = {
    FLAKE0: 0.7, BREATH0: 1.1, CRY0: 2.0, CRY_STEP: 0.4, WIND_OUT0: 5.4, SILENT: 7.3,
    LINE0: 7.9, LINE1: 10.2, SHARD_UP: 11.6, PULSE_A: 12.6, SHARD_FALL: 13.9, QUAKE: 14.2,
    PILES: 14.4, PILES_END: 16.4, GLOW0: 16.2, SIL0: 17.0, SIL1: 18.4, SWEEP0: 18.4, SWEEP1: 19.6,
    PLATES0: 19.8, PLATES1: 21.6, MIST0: 20.0, RISE0: 21.4, FACE_UP: 23.6,
    DOTS0: 23.9, DOT_STEP: 0.3, BODY0: 26.3, BODY1: 29.0, AWAY0: 29.0, AWAY1: 32.0,
    NOD0: 31.0, NOD1: 32.2, BLINK: 32.4, PULSE_B: 33.0, CRYS: 34.3, FROST0: 33.9, FROST1: 36.4,
    WIND2: 33.9, ARMS0: 34.8, ARMS1: 36.4, CHIME: 35.2, LOWER: 38.0, FRAME: 38.9, STEP: 39.4, END: 40.8
  };
  /** Cristais grandes 2×2 (canto noroeste, tiles a partir do centro): cobertura na luta. */
  const RC_PILLARS = [[-7, -3], [6, -3], [-6, 4], [5, 4]];
  function regicePillars() { return RC_PILLARS; }
  const PX_RC = G.Sprites.PX;
  const RC_FOOT = 0.35;
  const RC_STEP = 10;
  const RC_SPD = 7.5;              // tiles/s do pulso de luz
  let rcCryT = -1, rcCryV = null;

  function rcT() {
    const M = REGICE_T;
    if (!intro || intro.dex !== REGICE) return M.END + 6;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  function rcPlanOf() {
    if (!intro) return null;
    if (!intro.plan) intro.plan = G.RegiceFX.makePlan(tile(), REGICE_T);
    return intro.plan;
  }
  /** Brilho (0..1) de cada cristal baixo do muro. */
  function rcCry(t) {
    const M = REGICE_T, N = G.RegiceFX.NWALLCRY;
    if (rcCryT === t && rcCryV) return rcCryV;
    const out = rcCryV || (rcCryV = new Array(N).fill(0));
    for (let i = 0; i < N; i++) {
      const u = t - (M.CRY0 + i * M.CRY_STEP);
      let v = 0;
      if (u >= 0 && u < 2.2) v = u < 0.09 ? u / 0.09 * 0.85 : 0.85 * Math.exp(-(u - 0.09) / 0.2);
      const r = t - M.CRYS;
      if (r >= 0) {
        const hold = t < M.LOWER ? 0.34 + 0.08 * Math.sin(t * 2.1 + i) : 0.2 * (1 - 0.4 * mewSmooth((t - M.LOWER) / 2));
        const peak = r < 0.18 ? r / 0.18 : 0.65 * Math.exp(-(r - 0.18) / 0.6) + 0.35 * Math.exp(-(r - 0.18) / 2.5);
        v = Math.max(peak, hold);
      }
      out[i] = Math.min(1, v);
    }
    rcCryT = t;
    return out;
  }
  function rcState(t) {
    const M = REGICE_T, sm = mewSmooth, S = {};
    const post = t >= M.FRAME ? sm((t - M.FRAME) / 2.5) : 0;
    const wave = u => 1 - sm((t - u) / 1.2);
    S.dark = 0.7 - 0.12 * sm((t - M.GLOW0) / 3) - 0.2 * sm((t - M.RISE0) / 3) - 0.1 * sm((t - M.PULSE_B) / 2) - 0.08 * post;
    S.dim = 0.5 - 0.14 * sm((t - M.LINE0) / 4) - 0.14 * sm((t - M.GLOW0) / 3) - 0.12 * sm((t - M.RISE0) / 3) - 0.08 * sm((t - M.PULSE_B) / 2);
    S.cool = 0.55 + 0.45 * sm((t - M.PULSE_B) / 3);
    S.haze = 0.55 * bump_(t, M.PLATES0 + 0.9, 1.2) + 0.35 * bump_(t, M.CRYS + 0.4, 1.0) + 0.25 * bump_(t, M.QUAKE + 0.6, 0.9);
    S.flash = 0.38 * bump_(t, M.QUAKE + 0.03, 0.16) + 0.3 * bump_(t, M.PLATES0 + 0.4, 0.3) + 0.4 * bump_(t, M.BLINK + 0.1, 0.18) + 0.55 * bump_(t, M.CRYS + 0.15, 0.22) + 0.3 * bump_(t, M.STEP + 0.45, 0.14);
    S.rime = sm((t - M.FROST0) / (M.FROST1 - M.FROST0)) * 0.95;
    S.shaft = 0.85 - 0.3 * sm((t - M.SILENT) / 2) + 0.25 * sm((t - M.PULSE_B) / 3) + 0.2 * bump_(t, M.CRYS + 0.3, 1.0);
    S.vein = 0.1 + 0.8 * bump_(t, M.PULSE_A + 1.2, 0.5) + 0.95 * bump_(t, M.CRYS + 0.5, 0.9) + 0.25 * sm((t - M.CRYS) / 3);
    S.fall = 0.25 + 0.55 * bump_(t, M.QUAKE + 0.7, 1.3) + 0.5 * bump_(t, M.PLATES0 + 0.5, 1.4) + 0.4 * bump_(t, M.CRYS + 0.8, 1.6);
    S.lineBase = (t >= M.LINE0 ? 0.12 : 0) + 0.2 * sm((t - M.PULSE_A) / 2) + 0.28 * sm((t - M.PULSE_B) / 2) - 0.3 * sm((t - M.LOWER) / 3);
    S.insc = 0.4 * sm((t - M.PILES - 1) / 2.5) + 0.6 * sm((t - M.PULSE_B - 0.8) / 1.5) - 0.65 * sm((t - M.LOWER) / 3);
    S.cglow = sm((t - M.GLOW0) / 1.6) * (1 - 0.55 * sm((t - M.PLATES1) / 1.2)) * (1 - sm((t - M.BODY1) / 2.5));
    S.dotsGlow = sm((t - M.SIL0 + 0.3) / 1.4) * (1 - sm((t - M.SWEEP1) / 1.0));
    S.frost = sm((t - M.FROST0) / (M.FROST1 - M.FROST0));
    S.wind = 0.034 * sm((t - 0.1) / 1.2) * (1 - sm((t - M.WIND_OUT0) / (M.SILENT - M.WIND_OUT0))) + 0.03 * sm((t - M.WIND2) / 1.5) * (1 - sm((t - M.LOWER) / 2.5));
    S.drone = 0.0015 + 0.012 * sm((t - M.PLATES0) / 3) + 0.006 * sm((t - M.PULSE_B) / 3);
    S.shim = 0.003 * sm((t - M.RISE0) / 4) + 0.009 * bump_(t, M.CHIME + 1.5, 1.8);
    S.gust = sm((t - 0.15) / 1.0) * (1 - sm((t - M.WIND_OUT0) / 1.6)) + 0.25 * sm((t - M.WIND2) / 1.5);
    S.swirl = sm((t - M.WIND2) / 1.8) * (1 - 0.45 * sm((t - M.LOWER) / 2.5));
    S.post = post;
    return S;
  }
  /** Abertura das cunhas do disco: 0 fechado → 1 aberto. */
  function rcPlates(t) {
    const M = REGICE_T, sm = mewSmooth;
    const d = sm((t - M.PLATES0) / (M.PLATES1 - M.PLATES0));
    const shake = (t >= M.QUAKE && t < M.QUAKE + 0.5) ? 1 : (t >= M.PLATES0 && t < M.PLATES1 - 0.4) ? 0.6 : 0;
    // as placas ficam um pouco translúcidas quando a silhueta aparece por baixo
    const alpha = 1 - 0.5 * sm((t - M.SIL0) / 1.2) * (1 - sm((t - M.PLATES0) / 0.8));
    return { d, shake, alpha };
  }
  function rcDots(t) {
    const M = REGICE_T, sm = mewSmooth, o = new Array(7);
    for (let n = 0; n < 7; n++) {
      let v = sm((t - (M.DOTS0 + n * M.DOT_STEP)) / 0.28) * (0.7 + 0.08 * Math.sin(t * 2.4 + n));
      v *= 1 - 0.95 * bump_(t, M.BLINK - 0.13, 0.09);
      v += 0.5 * bump_(t, M.BLINK + 0.1, 0.12);
      v += 0.3 * sm((t - M.LOWER) / 0.8);
      o[n] = clampN(v, 0, 1.2);
    }
    return o;
  }
  function clampN(v, a, b) { return v < a ? a : v > b ? b : v; }
  const RC_CAM = (() => {
    const M = REGICE_T;
    return [
      [0, 0.6, 2.4, 1.4], [2.0, 1.2, -1.2, 1.2], [4.2, 1.6, -6.0, 1.15], [6.2, 0.6, -3.0, 1.1], [M.SILENT, 0, -0.4, 1.2],
      [M.LINE0, 0, 0.2, 1.45], [M.LINE1, 0, 0, 1.2], [M.SHARD_UP, 0, -1.4, 1.0], [M.QUAKE - 0.4, 0, 0, 1.15],
      [M.PILES + 0.6, 0, 0.5, 1.0], [M.GLOW0 + 0.4, 0, 0, 1.25], [M.SIL0 + 0.5, 0, 0, 1.55],
      [M.PLATES0, 0, 0, 1.6], [M.RISE0, 0, -0.4, 1.6], [M.FACE_UP, 0, -0.9, 1.75], [M.DOTS0 + 1.6, 0, -1.0, 1.85],
      [M.BODY1, 0, -0.9, 1.55], [M.NOD0, 0, -0.7, 1.8], [M.BLINK, 0, -0.8, 1.85], [M.PULSE_B + 0.2, 0, 0.2, 1.2],
      [M.CRYS, 0, -0.6, 1.0], [M.ARMS0 + 1.0, 0, -0.7, 1.3], [M.LOWER, 0, -0.5, 1.35], [M.FRAME, 0, 0.8, 1.0], [M.END, 0, 1.8, 1.0]
    ];
  })();
  function rcCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < RC_CAM.length - 2 && t >= RC_CAM[i + 1][0]) i++;
    const a = RC_CAM[i], b = RC_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.5 };
  }

  function updateRegiceIntro(dt, arena) {
    const M = REGICE_T, sm = mewSmooth;
    rcPlanOf();
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera;
    const S = rcState(t);
    if (A && A.regiceAir) {
      if (t >= M.FRAME + 0.5) A.regiceAir(-1, -1, -1);
      else A.regiceAir(S.wind, S.drone, S.shim);
    }
    if (A && A.regiceCrack) {
      for (let n = 0; n < 16; n++) rgOnce('br' + n, M.BREATH0 + n * 2.6, () => A.regiceBreath());
      for (let i = 0; i < G.RegiceFX.NWALLCRY; i++) rgOnce('cr' + i, M.CRY0 + i * M.CRY_STEP, () => A.regiceCrystal(i));
      rgOnce('line0', M.LINE0, () => A.regiceCrack(M.LINE1 - M.LINE0 - 0.2, 0.55));
      rgOnce('line1', M.LINE1, () => A.regiceCrack(2.9, 1));
      rgOnce('pulseA', M.PULSE_A, () => A.regicePulse(0.8));
      for (let n = 0; n < 7; n++) {
        rgOnce('su' + n, M.SHARD_UP + n * 0.18, () => A.regiceShard(0, n));
        rgOnce('sf' + n, M.SHARD_FALL + n * 0.1 + 0.62, () => A.regiceShard(1, n));
      }
      rgOnce('quake', M.QUAKE, () => { A.regiceQuake(); if (cam) cam.kick(0.7); });
      rgOnce('slide', M.PILES, () => A.regiceSlide(2.0));
      rgOnce('glow', M.GLOW0, () => A.regiceGlow());
      rgOnce('sheen', M.SWEEP0, () => A.regiceSheen());
      rgOnce('plates', M.PLATES0, () => { A.regicePlates(M.PLATES1 - M.PLATES0 + 0.5); if (cam) cam.kick(0.25); });
      rgOnce('rise', M.RISE0, () => A.regiceRise(M.BODY1 - M.RISE0));
      for (let n = 0; n < 7; n++) rgOnce('d' + n, M.DOTS0 + n * M.DOT_STEP, () => A.regiceDot(n));
      for (let n = 0; n < 14; n++) rgOnce('tk' + n, M.RISE0 + 1.4 + n * 0.62 + (n % 3) * 0.11, () => A.regiceTinkle(0.5 + (n % 4) * 0.18));
      rgOnce('blink', M.BLINK, () => { A.regiceBlink(); if (cam) cam.kick(0.15); });
      rgOnce('pulseB', M.PULSE_B, () => { A.regicePulse(1.3); if (cam) cam.kick(0.2); });
      rgOnce('crys', M.CRYS, () => { A.regiceCrystals(); if (cam) cam.kick(0.2); });
      rgOnce('frost', M.FROST0, () => A.regiceFrost(M.FROST1 - M.FROST0));
      rgOnce('chime', M.CHIME, () => A.regiceChime());
      rgOnce('lower', M.LOWER, () => A.regiceLower());
      rgOnce('start', M.FRAME, () => A.regiceStart());
      rgOnce('step', M.STEP + 0.4, () => { A.regiceStep(); if (cam) cam.kick(0.35); });
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Regice ha despertado bajo el hielo!', 2.4, true); });
    if (cam) {
      if (t >= M.QUAKE && t < M.QUAKE + 0.9) cam.kick(dt * 0.5);
      if (t >= M.PLATES0 && t < M.PLATES1) cam.kick(dt * 0.12);
      if (t >= M.CHIME && t < M.CHIME + 2.4) cam.kick(dt * 0.06);
    }

    const e = bossEnt();
    const stepY = sm((t - M.STEP) / (M.END - M.STEP)) * RC_STEP;
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.cineHide = true;
      e.x = arena.x;
      e.y = arena.y + RC_FOOT * ts + stepY;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.anim.once = false;
      if (!e.anim.cur || intro.seeked) e.anim.loop('Idle', 0.5);
      // imóvel: o quadro congela enquanto paira
      if (t >= M.BODY0 && t < M.BLINK + 0.4) { e.anim.frame = 0; e.anim.t = 0; } else e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (cam) {
      const goal = rcCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y + RC_FOOT * ts + RC_STEP;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.regiceAir) A.regiceAir(-1, -1, -1);
  }

  function drawRegiceFloor(ctx) {
    if (!intro || intro.dex !== REGICE || !G.RegiceFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== REGICE) return;
    const FX = G.RegiceFX, M = REGICE_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = rcPlanOf(), F = FX.floorOf(ts);
    const t = rcT(), now = performance.now() / 1000;
    const S = rcState(t), Pl = rcPlates(t);
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { vein: S.vein, now });
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawShaft(ctx, ax, ay, ts, S.shaft, now);
    FX.drawWallCrystals(ctx, ax, ay, ts, rcCry(t), now);
    FX.drawInscriptions(ctx, F, ax, ay, S.insc, now);
    // silhueta sob o gelo (antes das cunhas, que ficam translúcidas)
    const e = bossEnt();
    if (e && !intro.done && t >= M.SIL0 - 0.2 && t < M.RISE0 + 0.5) {
      const a = sm((t - M.SIL0) / 1.4) * (1 - sm((t - M.RISE0 - 0.1) / 0.4));
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ax, ay, M_R(F, ts), M_R(F, ts) * 0.99, 0, 0, Math.PI * 2);
      ctx.clip();
      const R0 = M_R(F, ts), lk = sm((t - M.SIL0 + 0.2) / 1.4) * (1 - sm((t - M.RISE0) / 0.5));
      const gp = ctx.createRadialGradient(ax, ay, 2, ax, ay, R0);
      gp.addColorStop(0, `rgba(150,205,255,${(0.95 * lk).toFixed(3)})`);
      gp.addColorStop(0.7, `rgba(80,135,215,${(0.85 * lk).toFixed(3)})`);
      gp.addColorStop(1, `rgba(40,75,150,${(0.8 * lk).toFixed(3)})`);
      ctx.fillStyle = gp;
      ctx.fillRect(ax - R0, ay - R0, R0 * 2, R0 * 2);
      FX.drawBody(ctx, e, { x: ax, y: ay + ts * 0.9, sil: 1, bright: 1, sheen: t >= M.SWEEP0 ? (t - M.SWEEP0) / (M.SWEEP1 - M.SWEEP0) : -1, squash: 0.62, a: a * 0.85, sockets: true });
      ctx.restore();
    }
    FX.drawPlates(ctx, F, ax, ay, { d: Pl.d, shake: Pl.shake, now, glow: S.cglow, dotsGlow: S.dotsGlow, alpha: Pl.alpha });
    FX.drawLines(ctx, ax, ay, M, {
      t, now, base: Math.max(0, S.lineBase),
      pulses: [{ t0: M.PULSE_A, speed: RC_SPD * 0.8, w: 0.7, k: 1.1 }, { t0: M.PULSE_B, speed: RC_SPD, w: 0.9, k: 1.3 }, { t0: M.STEP + 0.3, speed: 4, w: 0.7, k: 0.5 }]
    });
    FX.drawFrost(ctx, F, ax, ay, S.frost);
    FX.drawPiles(ctx, ax, ay, ts, sm((t - M.PILES) / (M.PILES_END - M.PILES)), now);
    FX.drawSlideFlakes(ctx, plan, ax, ay, ts, t, 1 - sm((t - M.QUAKE) / 0.45), now);
    // neblina fria que sobe do poço, atrás do corpo
    FX.drawMist(ctx, plan, ax, ay, ts, rcMist(t, true));
    // ondas: tremor, pulso da câmara
    if (t >= M.QUAKE && t < M.QUAKE + 1.6) { const age = t - M.QUAKE; FX.drawShock(ctx, ax, ay, age * 330, Math.min(1, age * 5) * (1 - age / 1.6) * 0.7); }
    if (t >= M.PULSE_B && t < M.PULSE_B + 1.6) {
      const r = (t - M.PULSE_B) * RC_SPD * ts, a = (1 - (t - M.PULSE_B) / 1.6) * 0.8;
      if (r < ts * 10.6) FX.drawShock(ctx, ax, ay, r, a, 'rgba(150,230,255,0.6)');
    }
    if (t >= M.ARMS0 + 0.7 && t < M.ARMS0 + 2.6) { const age = t - M.ARMS0 - 0.7; FX.drawShock(ctx, ax, ay + ts * RC_FOOT, age * 200, Math.min(1, age * 4) * (1 - age / 1.9) * 0.4); }
    if (t >= M.STEP + 0.4 && t < M.STEP + 1.4) { const age = t - M.STEP - 0.4; FX.drawShock(ctx, ax, ay + ts * RC_FOOT + RC_STEP, age * 220, Math.min(1, age * 6) * (1 - age / 1.0) * 0.5); }
    ctx.restore();
  }
  function M_R(F, ts) { return F.pitR - 2; }
  function rcMist(t, back) {
    const M = REGICE_T, sm = mewSmooth;
    const rise = sm((t - M.MIST0) / 2.6);
    const away = sm((t - M.AWAY0) / (M.AWAY1 - M.AWAY0));
    const back2 = sm((t - M.LOWER) / 1.6);
    return {
      amt: rise * (1 - 0.6 * away + 0.1 * back2), spread: 0.15 + 0.85 * away + 0.6 * back2, hole: (t < M.AWAY0 ? 0 : 1.9) * away + 0.4 * back2,
      t, back, lift: tile() * 0.05, spin: 1 + 1.4 * bump_(t, M.AWAY0 + 1.6, 1.4)
    };
  }

  function drawRegiceAir(ctx) {
    if (!intro || intro.dex !== REGICE || !G.RegiceFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== REGICE) return;
    const FX = G.RegiceFX, M = REGICE_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = rcPlanOf();
    const t = rcT(), now = performance.now() / 1000, done = intro.done;
    const S = rcState(t);
    ctx.save();
    // rajadas e neve fina
    FX.drawGusts(ctx, plan, ax, ay, ts, t, S.gust, now);
    // respiração do jogador
    const pl = G.Game && G.Game.player;
    if (pl && !done && t < M.FRAME) {
      for (let n = 0; n < 16; n++) {
        const age = (t - (M.BREATH0 + n * 2.6)) / 1.6;
        if (age >= 0 && age <= 1) FX.drawBreath(ctx, pl.x + 3, pl.y - 30, age, 0.8, 0.35 + 0.3 * S.wind * 12);
      }
    }
    FX.drawShards(ctx, ax, ay, ts, t, M, now);
    FX.drawSwirl(ctx, plan, ax, ay, ts, t, M.WIND2, S.swirl, now, true);
    const e = bossEnt();
    if (e && t >= M.RISE0) {
      const k = PX_RC * e.anim.scale, H = 30 * k;
      const gy = ay + RC_FOOT * ts;
      if (!done) {
        const D0 = H + 8, D1 = H * 0.4;
        let depth;
        if (t < M.BODY0) depth = lerp(D0, D1, sm((t - M.RISE0) / (M.FACE_UP - M.RISE0)));
        else depth = D1 * (1 - sm((t - M.BODY0) / (M.BODY1 - M.BODY0)));
        depth = Math.max(0, depth) + (depth > 0 ? Math.sin(now * 38) * 0.8 * sm((t - M.RISE0) / 0.5) : 0);
        const lift = 8 * sm((t - M.BODY1) / 1.0) * (1 - sm((t - M.LOWER) / 1.0));
        const stepY = sm((t - M.STEP) / (M.END - M.STEP)) * RC_STEP;
        const stand = sm((t - (M.BODY0 + 0.4)) / 1.6);
        const feetY = gy + stepY - lift + depth;
        // luz azul subindo do poço enquanto ele emerge
        if (t < M.BODY1 + 1) FX.glow(ctx, ax, ay - ts * 0.3, ts * 2.8, ts * 1.9, 0.5 * sm((t - M.RISE0) / 1.5) * (1 - sm((t - M.BODY1) / 1.2)), 'rgba(150,225,255,0.55)', 'rgba(60,130,230,0.2)');
        FX.glow(ctx, ax, gy + stepY - lift - H * 0.42, ts * 1.9, ts * 1.6, 0.34 * sm((t - M.FACE_UP) / 1.5), 'rgba(160,215,255,0.5)', 'rgba(70,130,230,0.16)');
        FX.drawBodyShadow(ctx, ax, gy + stepY + PX_RC * 2, 46 * e.anim.scale * (0.35 + 0.65 * stand), 0.25 + 0.75 * stand);
        const armsUp = sm((t - M.ARMS0) / (M.ARMS1 - M.ARMS0)) * (1 - sm((t - M.LOWER) / 1.0));
        const nu = clampN((t - M.NOD0) / (M.NOD1 - M.NOD0), 0, 1);
        const headDy = 1.5 * Math.sin(nu * Math.PI);
        const bri = 1.22 + 0.18 * bump_(t, M.CRYS + 0.5, 0.9) + 0.1 * bump_(t, M.BLINK + 0.1, 0.2);
        FX.drawBody(ctx, e, {
          x: ax, y: feetY, wl: depth > 0.6 ? gy : null, sil: 0, bright: bri, sheen: -1, dots: rcDots(t), sockets: true,
          armsUp, headDy, a: 1, frost: 0.5 * (1 - sm((t - M.BODY1) / 3)) + 0.3 * S.frost
        });
        // lascas de gelo que escorrem do corpo
        FX.drawIceFall(ctx, plan, e, ax, gy + stepY - lift, t, M.BODY0 - 0.3, M.BODY1 + 2.6, Math.max(0, H - depth), k);
        // pó de gelo quando as pontas tocam o chão e a descida final
        if (t >= M.LOWER && t < M.LOWER + 1.6) {
          const age = t - M.LOWER - 0.8;
          if (age >= 0) FX.drawPuff(ctx, ax - 14, gy + 4, age / 0.9, 1.0, 140, (1 - age / 0.9) * 0.6), FX.drawPuff(ctx, ax + 14, gy + 4, age / 0.9, 1.0, 141, (1 - age / 0.9) * 0.6);
        }
      } else if (e && !e.dead) {
        // a luta: os pontos do rosto seguem acesos por cima do sprite
        FX.drawDots(ctx, k, e.x, e.y, rcDots(t));
      }
    }
    FX.drawMist(ctx, plan, ax, ay, ts, rcMist(t, false));
    FX.drawSwirl(ctx, plan, ax, ay, ts, t, M.WIND2, S.swirl, now, false);
    FX.drawSnowfall(ctx, plan, ax, ay, ts, now, S.fall);
    ctx.restore();
  }

  function drawRegiceOverlay(ctx, w, h) {
    if (!intro || intro.dex !== REGICE || !G.RegiceFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const t = rcT(), S = rcState(t);
    G.RegiceFX.drawGrade(ctx, w, h, { dark: S.dark, dim: S.dim, cool: S.cool, haze: S.haze, flash: S.flash, rime: S.rime });
  }

  /** Cristais grandes: ordenados por y junto com os personagens. */
  function regiceDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'regice' || !G.RegiceFX) return [];
    if (a._regiceDraw) return a._regiceDraw;
    const ts = tile();
    a._regiceDraw = RC_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          if (!intro || intro.dex !== REGICE) return;
          const M = REGICE_T, t = rcT(), now = performance.now() / 1000;
          const S = rcState(t);
          const lit = clampN(0.75 * bump_(t, M.PULSE_A + (Math.hypot(p[0], p[1]) - 2.6) / (RC_SPD * 0.8) + 0.1, 0.4) + 1.0 * bump_(t, M.PULSE_B + Math.hypot(p[0], p[1]) / RC_SPD, 0.35) + 0.5 * bump_(t, M.CRYS + 0.2, 0.6), 0, 1);
          const evs = [M.QUAKE, M.PLATES0, M.PULSE_B + 1.0, M.STEP + 0.4];
          const dust = evs.filter(v => t >= v).map(v => t - v - i * 0.07);
          let shake = 0;
          if (!intro.done) {
            if (t >= M.QUAKE && t < M.QUAKE + 0.9) shake = 1;
            else if (t >= M.CHIME && t < M.CHIME + 2.4) shake = 0.5;
          }
          G.RegiceFX.drawColumn(ctx, cx, cy, ts, i, now, lit, shake, { dust, rest: 0.12 + 0.18 * S.frost });
        }
      };
    });
    return a._regiceDraw;
  }

  /* ====================== REGISTEEL ======================
   * "O Despertar da Tumba". Câmara circular de aço e pedra, escura e parada: um feixe cinza do teto, poeira
   * suspensa. Um som grave sob o chão faz a poeira vibrar e a sucata junto ao muro deslizar para o centro.
   * As marcas dos dois anéis acendem em sequência, verde-azuladas, e a luz escorre pelos sulcos até a
   * plataforma. A plataforma afunda, estalos secos, uma linha de luz racha o selo e se ramifica em oito;
   * a íris de oito cunhas se abre sobre o poço, o chão treme uma vez e a poeira corre rente ao piso.
   * Registeel sobe devagar (cabeça, ombros, braços; pontos apagados), um reflexo desliza pelo metal, paira,
   * a íris se fecha sob ele e ele pousa: pulso pelos anéis e anel de poeira. Os pontos do rosto acendem um
   * a um e as marcas respondem; inclina a cabeça, estica um braço e o recolhe; ergue os braços e as placas
   * do muro soam num gongo; fecha os punhos e bate: tremor, peças que saltam, pontos mais fortes. As marcas
   * se apagam das bordas até os pés dele, a música entra e ele dá um passo à frente.
   * Tudo sai de intro.t (debugSeek funciona). */
  const REGISTEEL_T = {
    HUM0: 2.2, SLIDE0: 3.0, SLIDE1: 11.0,
    MARK0: 3.6, MARK_STEP: 0.2, MARKB0: 6.6, MARKB_STEP: 0.26,
    RAD0: 8.4, RAD1: 9.8, EDGE0: 9.4,
    SINK0: 10.2, SINK1: 11.1, CRACK: 11.1,
    SEAM0: 12.0, SEAM_STEP: 0.2, SEAM_LEN: 0.9,
    OPEN0: 14.0, OPEN1: 16.6, QUAKE: 15.4,
    RISE0: 16.6, BODY1: 21.2,
    SHEEN0: 21.6, SHEEN1: 23.2,
    CLOSE0: 23.5, CLOSE1: 24.15, LAND: 24.3, IMPACT: 24.65,
    DOTS0: 25.6, DOT_STEP: 0.3, HANDS0: 27.7, WAVE_A: 28.3,
    TILT0: 28.8, TILT1: 30.4, FLEX0: 30.4, FLEX1: 32.0,
    ARMS0: 32.3, ARMS1: 33.6, GONG: 33.6,
    SLAM0: 35.0, SLAM: 35.4,
    OUT0: 36.7, OUT1: 38.3, FRAME: 38.3, STEP: 38.9, END: 40.2
  };
  /** Pedestais baixos 2×2 (canto noroeste, tiles a partir do centro): cobertura na luta. */
  const RS_PILLARS = [[-7, -3], [6, -3], [-6, 4], [5, 4]];
  function registeelPillars() { return RS_PILLARS; }
  const PX_RS = G.Sprites.PX;
  const RS_FOOT = 0.35;
  const RS_STEP = 10;
  const RS_SPD = 6.5;                 // tiles/s dos pulsos de luz
  const RS_ORDER = [0, 4, 2, 6, 1, 5, 3, 7];
  const RS_LIFT = 11;                 // px que ele paira acima da plataforma
  let rsMk = null;

  function rsT() {
    const M = REGISTEEL_T;
    if (!intro || intro.dex !== REGISTEEL) return M.END + 6;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  function rsPlanOf() {
    if (!intro) return null;
    if (!intro.plan) intro.plan = G.RegisteelFX.makePlan(tile());
    return intro.plan;
  }
  /** Brilho de uma marca/sulco a r tiles do centro, ligada em tOn. */
  function rsLevel(t, tOn, r, i) {
    const M = REGISTEEL_T, sm = mewSmooth, u = t - tOn;
    if (u < 0) return 0;
    let v = u < 0.08 ? u / 0.08 : 0.5 + 0.5 * Math.exp(-(u - 0.08) / 0.45);
    // depois do primeiro brilho a luz assenta; respostas aos pulsos da câmara
    const base = 1 - 0.3 * sm((t - (M.WAVE_A + r / RS_SPD)) / 0.8) + 0.32 * sm((t - (M.SLAM + r / RS_SPD * 0.8)) / 0.6);
    v = u < 0.5 ? v : (0.5 * base) * (0.92 + 0.08 * Math.sin(t * 2.3 + i * 0.9)) + Math.max(0, v - 0.5);
    v += 0.62 * bump_(t, M.IMPACT + r / RS_SPD, 0.22) + 0.4 * bump_(t, M.WAVE_A + r / RS_SPD, 0.25) + 0.75 * bump_(t, M.SLAM + r / RS_SPD * 0.8, 0.22);
    // apagam das bordas para o centro
    const tOff = M.OUT0 + clampN((8 - r) / 8, 0, 1) * (M.OUT1 - M.OUT0) * 0.7;
    v *= 1 - sm((t - tOff) / 0.5);
    return clampN(v, 0, 1);
  }
  function rsMarks(t) {
    const M = REGISTEEL_T, FX = G.RegisteelFX, sm = mewSmooth;
    if (!rsMk) rsMk = { a: new Array(FX.NA).fill(0), b: new Array(FX.NB).fill(0), plaq: new Array(FX.NPLAQ).fill(0), seam: new Array(8).fill(0), ringA: {}, ringB: {}, ringL: {}, rad: {} };
    const o = rsMk;
    for (let i = 0; i < FX.NA; i++) o.a[i] = rsLevel(t, M.MARK0 + i * M.MARK_STEP, 8, i);
    for (let i = 0; i < FX.NB; i++) o.b[i] = rsLevel(t, M.MARKB0 + i * M.MARKB_STEP, 5.7, i);
    o.ringA.p = sm((t - M.MARK0) / (FX.NA * M.MARK_STEP + 0.4)); o.ringA.v = rsLevel(t, M.MARK0, 8, 3) * 0.8;
    o.ringB.p = sm((t - M.MARKB0) / (FX.NB * M.MARKB_STEP + 0.4)); o.ringB.v = rsLevel(t, M.MARKB0, 5.7, 5) * 0.8;
    o.rad.p = sm((t - M.RAD0) / (M.RAD1 - M.RAD0)); o.rad.v = rsLevel(t, M.RAD0, 6.2, 1) * 0.85;
    o.ringL.p = sm((t - M.EDGE0) / 1.0); o.ringL.v = rsLevel(t, M.EDGE0, 3.45, 2) * 0.85;
    for (let k = 0; k < 8; k++) o.seam[k] = clampN((t - (M.SEAM0 + RS_ORDER.indexOf(k) * M.SEAM_STEP)) / M.SEAM_LEN, 0, 1);
    return o;
  }
  function rsState(t) {
    const M = REGISTEEL_T, sm = mewSmooth, S = {};
    const post = t >= M.FRAME ? sm((t - M.FRAME) / 2.2) : 0;
    S.dark = 0.74 - 0.1 * sm((t - M.MARK0) / 4) - 0.1 * sm((t - M.OPEN0) / 3) - 0.1 * sm((t - M.DOTS0) / 3) + 0.06 * sm((t - M.OUT0) / 1.5) - 0.04 * post;
    S.dim = 0.48 - 0.1 * sm((t - M.MARK0) / 4) - 0.1 * sm((t - M.OPEN0) / 3) - 0.08 * sm((t - M.RISE0) / 3);
    S.cool = 0.15 + 0.5 * sm((t - M.MARK0) / 5) + 0.2 * sm((t - M.OPEN0) / 3) - 0.4 * sm((t - M.OUT0) / 2);
    S.haze = 0.4 * bump_(t, M.QUAKE + 0.6, 1.0) + 0.35 * bump_(t, M.IMPACT + 0.6, 1.0) + 0.3 * bump_(t, M.SLAM + 0.6, 1.0) + 0.25 * bump_(t, M.SINK0 + 0.8, 0.8);
    S.flash = 0.3 * bump_(t, M.IMPACT + 0.03, 0.14) + 0.34 * bump_(t, M.SLAM + 0.02, 0.16) + 0.2 * bump_(t, M.QUAKE + 0.03, 0.14) + 0.2 * bump_(t, M.OPEN0 + 0.9, 0.5);
    S.warm = sm((t - M.DOTS0) / 2.5) * (0.7 + 0.3 * bump_(t, M.SLAM + 0.3, 0.8));
    S.shaft = 0.62 + 0.22 * sm((t - 0.2) / 1.6) + 0.14 * sm((t - M.RISE0) / 3) + 0.2 * bump_(t, M.SHEEN0 + 0.6, 1.2) - 0.14 * sm((t - M.OUT0) / 1.5);
    S.focus = sm((t - M.ARMS0) / 1.4) * (1 - sm((t - M.SLAM - 0.8) / 1.6));
    S.vib = 0.12 * sm((t - M.HUM0) / 2) + 0.4 * sm((t - M.MARK0) / 4) + 0.2 * sm((t - M.SINK0) / 1.5) + 0.6 * bump_(t, M.QUAKE + 0.3, 0.7) + 0.7 * bump_(t, M.SINK0 + 0.1, 0.5) +
      0.5 * bump_(t, M.IMPACT + 0.2, 0.6) + 0.7 * bump_(t, M.SLAM + 0.2, 0.6) + 0.35 * bump_(t, M.OPEN0 + 1.2, 1.6);
    S.vib *= 1 - 0.85 * sm((t - M.WAVE_A) / 1.0) * (1 - sm((t - M.SLAM + 0.1) / 0.2)) - 0.6 * sm((t - M.SLAM - 1.0) / 1.0);
    S.vib = clampN(S.vib, 0, 1);
    S.shake = (t >= M.QUAKE && t < M.QUAKE + 0.9 ? 1 : 0) + (t >= M.GONG && t < M.GONG + 2.4 ? 0.8 : 0) + (t >= M.SLAM && t < M.SLAM + 0.7 ? 1 : 0) + (t >= M.SINK0 && t < M.SINK0 + 0.5 ? 0.6 : 0);
    S.fall = 0.2 + 0.2 * sm((t - M.TILT0 + 1) / 2) + 0.5 * bump_(t, M.QUAKE + 0.8, 1.4) + 0.5 * bump_(t, M.IMPACT + 0.8, 1.6) + 0.6 * bump_(t, M.SLAM + 0.8, 1.6);
    S.rumble = 0.0006 + 0.012 * sm((t - M.HUM0) / 3) + 0.012 * sm((t - M.SINK0) / 2) + 0.01 * sm((t - M.OPEN0) / 2) - 0.026 * sm((t - M.TILT0 + 0.6) / 0.8) * (1 - sm((t - M.ARMS0) / 1.2)) + 0.012 * sm((t - M.ARMS0) / 1.2) - 0.03 * sm((t - M.SLAM + 0.3) / 1.4);
    S.metal = 0.002 + 0.007 * sm((t - M.MARK0) / 3) + 0.006 * sm((t - M.OPEN0) / 3) - 0.013 * sm((t - M.TILT0 + 0.6) / 0.8) * (1 - sm((t - M.ARMS0) / 1.2)) + 0.007 * sm((t - M.ARMS0) / 1.2) - 0.012 * sm((t - M.SLAM + 0.3) / 1.4);
    S.dust = 0.002 + 0.006 * sm((t - M.HUM0) / 2) * (1 - sm((t - M.WAVE_A) / 2));
    S.pulse = sm((t - M.HUM0) / 3) * (1 - sm((t - M.TILT0) / 1));
    S.shaft -= 0.3 * post;
    S.post = post;
    S.rumble = Math.max(0, S.rumble); S.metal = Math.max(0, S.metal);
    return S;
  }
  /** Abertura da íris: 0 fechada → 1 aberta; sink: quanto a plataforma afunda. */
  function rsIris(t) {
    const M = REGISTEEL_T, sm = mewSmooth;
    const open = sm((t - M.OPEN0) / (M.OPEN1 - M.OPEN0));
    const close = sm((t - M.CLOSE0) / (M.CLOSE1 - M.CLOSE0));
    const sink = sm((t - M.SINK0) / (M.SINK1 - M.SINK0)) * (1 - sm((t - M.OPEN0 - 0.2) / 0.9));
    const shake = (t >= M.QUAKE && t < M.QUAKE + 0.5) ? 1 : (t >= M.SINK0 && t < M.SINK0 + 0.35) ? 0.7 : (t >= M.OPEN0 && t < M.OPEN1 - 0.5) ? 0.35 : 0;
    return { d: open * (1 - close), sink, shake };
  }
  function rsDots(t) {
    const M = REGISTEEL_T, sm = mewSmooth, o = new Array(13);
    const out = 0.12 * sm((t - M.OUT0) / 1.5);
    for (let n = 0; n < 13; n++) {
      const s = n < 7 ? M.DOTS0 + n * M.DOT_STEP : M.HANDS0 + (n - 7) * 0.1;
      let v = sm((t - s) / 0.28) * (0.72 + 0.08 * Math.sin(t * 2.4 + n));
      v += 0.45 * bump_(t, M.SLAM + 0.1, 0.45) + 0.12 * bump_(t, M.IMPACT + 0.6, 0.5) + 0.18 * bump_(t, M.WAVE_A + 0.15, 0.3);
      v += 0.2 * sm((t - M.TILT1) / 1.0);
      o[n] = clampN(v - out, 0, 1.2);
    }
    return o;
  }
  const RS_CAM = (() => {
    const M = REGISTEEL_T;
    return [
      [0, 0, 1.4, 1.5], [2.4, 0, 0.8, 1.35], [4.2, 0, 0.4, 1.15], [M.MARK0 + 2.2, 0, 0, 1.05], [M.MARKB0 + 2.2, 0, 0, 1.0],
      [M.SINK0 - 0.3, 0, 0.2, 1.3], [M.SEAM0, 0, 0.2, 1.5], [M.OPEN0, 0, 0, 1.6], [M.RISE0 + 0.5, 0, -0.3, 1.6],
      [M.BODY1 - 1.2, 0, -0.9, 1.75], [M.SHEEN0, 0, -0.8, 1.7], [M.CLOSE0, 0, -0.3, 1.5], [M.IMPACT + 0.3, 0, 0, 1.3],
      [M.DOTS0 + 0.6, 0, -0.9, 1.85], [M.WAVE_A, 0, 0, 1.25], [M.TILT0, 0, -0.8, 1.85], [M.FLEX0 + 0.6, 0, -0.7, 1.7],
      [M.ARMS0, 0, -0.6, 1.5], [M.ARMS1, 0, -0.7, 1.35], [M.SLAM - 0.2, 0, -0.5, 1.45], [M.SLAM + 0.7, 0, 0, 1.2],
      [M.OUT0, 0, -0.3, 1.15], [M.FRAME, 0, 0.8, 1.0], [M.END, 0, 1.8, 1.0]
    ];
  })();
  function rsCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < RS_CAM.length - 2 && t >= RS_CAM[i + 1][0]) i++;
    const a = RS_CAM[i], b = RS_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.5 };
  }
  /** Pose do corpo no instante t (px de tela e ângulos). */
  function rsPose(t, e) {
    const M = REGISTEEL_T, sm = mewSmooth, ts = tile();
    const k = PX_RS * e.anim.scale, H = 26 * k;
    const wlOff = ts * 1.35;                         // linha da borda sul do poço, em relação ao chão da plataforma
    const D0 = wlOff + H + 10;
    let depth = D0 * (1 - sm((t - M.RISE0) / (M.BODY1 - M.RISE0)));
    if (t < M.RISE0) depth = D0;
    depth = Math.max(0, depth);
    const hover = sm((t - M.BODY1) / 1.4);
    let lift = RS_LIFT * hover + 1.4 * Math.sin(t * 2.0) * hover;
    if (t >= M.LAND) lift = RS_LIFT * (1 - Math.pow(clampN((t - M.LAND) / (M.IMPACT - M.LAND), 0, 1), 2));
    if (t >= M.IMPACT) lift = 0;
    const nu = clampN((t - M.TILT0) / (M.TILT1 - M.TILT0), 0, 1), tl = Math.sin(nu * Math.PI);
    const fu = clampN((t - M.FLEX0) / (M.FLEX1 - M.FLEX0), 0, 1), fl = Math.sin(fu * Math.PI);
    const up = sm((t - M.ARMS0) / (M.ARMS1 - M.ARMS0)) * (1 - Math.pow(clampN((t - M.SLAM0) / (M.SLAM - M.SLAM0), 0, 1), 2));
    // rebote curto dos braços ao bater
    const kick = bump_(t, M.SLAM + 0.12, 0.1) * -0.12;
    return {
      depth, lift, wlOff, H, k,
      headDy: 1.4 * tl + 0.5 * bump_(t, M.SLAM + 0.05, 0.12), headDx: -0.7 * tl,
      armL: -0.06 * fl + 1.7 * up + kick, armR: 0.42 * fl + 1.7 * up + kick,
      stand: sm((t - M.BODY1) / 1.4)
    };
  }

  function updateRegisteelIntro(dt, arena) {
    const M = REGISTEEL_T, sm = mewSmooth;
    rsPlanOf();
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera;
    const S = rsState(t);
    if (A && A.registeelAir) {
      if (t >= M.FRAME + 0.5) A.registeelAir(-1, -1, -1);
      else A.registeelAir(S.rumble, S.metal, S.dust, S.pulse);
    }
    if (A && A.registeelMark) {
      for (let i = 0; i < 16; i++) rgOnce('ma' + i, M.MARK0 + i * M.MARK_STEP, () => A.registeelMark(i));
      for (let i = 0; i < 8; i++) rgOnce('mb' + i, M.MARKB0 + i * M.MARKB_STEP, () => A.registeelMark(i + 3));
      rgOnce('slide', M.SLIDE0, () => A.registeelSlide(M.SLIDE1 - M.SLIDE0 - 1));
      rgOnce('flow', M.RAD0, () => A.registeelFlow(M.RAD1 - M.RAD0 + 0.6));
      rgOnce('flowL', M.EDGE0, () => A.registeelFlow(1.0));
      rgOnce('sink', M.SINK0, () => { A.registeelSink(); if (cam) cam.kick(0.4); });
      rgOnce('crack', M.CRACK, () => A.registeelCrack());
      rgOnce('seam', M.SEAM0, () => A.registeelSeam());
      rgOnce('open', M.OPEN0, () => A.registeelOpen(M.OPEN1 - M.OPEN0 + 0.4));
      rgOnce('quake', M.QUAKE, () => { A.registeelQuake(); A.registeelRattle(1.0); if (cam) cam.kick(0.8); });
      rgOnce('rise', M.RISE0, () => A.registeelRise(M.BODY1 - M.RISE0));
      rgOnce('gl1', M.SHEEN0, () => A.registeelGlint());
      rgOnce('gl2', M.SHEEN0 + 1.0, () => A.registeelGlint());
      rgOnce('clack', M.CLOSE0, () => { A.registeelClack(); if (cam) cam.kick(0.2); });
      rgOnce('land', M.IMPACT, () => { A.registeelLand(); A.registeelRattle(0.8); if (cam) cam.kick(0.9); });
      for (let n = 0; n < 7; n++) rgOnce('d' + n, M.DOTS0 + n * M.DOT_STEP, () => A.registeelDot(n));
      rgOnce('hands', M.HANDS0, () => A.registeelDot(2));
      rgOnce('waveA', M.WAVE_A, () => A.registeelPulse(0.9));
      rgOnce('tilt', M.TILT0, () => A.registeelFlex());
      rgOnce('flex', M.FLEX0, () => A.registeelFlex());
      rgOnce('arms', M.ARMS0, () => A.registeelFlex());
      rgOnce('gong', M.GONG, () => { A.registeelGong(); if (cam) cam.kick(0.3); });
      rgOnce('slam', M.SLAM, () => { A.registeelSlam(); A.registeelEyes(); if (cam) cam.kick(0.85); });
      rgOnce('out', M.OUT0, () => A.registeelOut());
      rgOnce('start', M.FRAME, () => A.registeelStart());
      rgOnce('step', M.STEP + 0.4, () => { A.registeelStep(); if (cam) cam.kick(0.35); });
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Registeel ha despertado en su tumba!', 2.4, true); });
    if (cam) {
      if (t >= M.QUAKE && t < M.QUAKE + 0.9) cam.kick(dt * 0.5);
      if (t >= M.SINK0 && t < M.SINK0 + 0.5) cam.kick(dt * 0.25);
      if (t >= M.OPEN0 && t < M.OPEN1) cam.kick(dt * 0.1);
      if (t >= M.GONG && t < M.GONG + 2.4) cam.kick(dt * 0.07);
      if (t >= M.SLAM && t < M.SLAM + 0.7) cam.kick(dt * 0.4);
    }

    const e = bossEnt();
    const stepY = sm((t - M.STEP) / (M.END - M.STEP)) * RS_STEP;
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.cineHide = true;
      e.x = arena.x;
      e.y = arena.y + RS_FOOT * ts + stepY;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.anim.once = false;
      if (!e.anim.cur || intro.seeked) e.anim.loop('Idle', 0.5);
      // imóvel: o quadro congela durante a cena
      if (t >= M.RISE0 && t < M.OUT1) { e.anim.frame = 0; e.anim.t = 0; } else e.anim.update(dt);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (cam) {
      const goal = rsCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y + RS_FOOT * ts + RS_STEP;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.registeelAir) A.registeelAir(-1, -1, -1);
  }

  function rsPlaq(t, S) {
    const M = REGISTEEL_T, FX = G.RegisteelFX, sm = mewSmooth;
    const lit = new Array(FX.NPLAQ);
    for (let k = 0; k < FX.NPLAQ; k++) {
      const x = (k - (FX.NPLAQ - 1) / 2) * 2.3;
      lit[k] = clampN(0.7 * bump_(t, M.GONG + 0.1, 0.5) + 0.35 * bump_(t, M.GONG + 1.6, 1.1) + 0.3 * bump_(t, M.WAVE_A + Math.abs(x) / RS_SPD + 0.8, 0.3) +
        0.6 * bump_(t, M.SLAM + 0.15, 0.3) + 0.3 * bump_(t, M.IMPACT + 1.4, 0.25), 0, 1);
    }
    return lit;
  }
  function drawRegisteelFloor(ctx) {
    if (!intro || intro.dex !== REGISTEEL || !G.RegisteelFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== REGISTEEL) return;
    const FX = G.RegisteelFX, M = REGISTEEL_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = rsPlanOf(), F = FX.floorOf(ts);
    const t = rsT(), now = performance.now() / 1000;
    const S = rsState(t), Mk = rsMarks(t), Ir = rsIris(t);
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts);
    FX.drawPlaques(ctx, ax, ay, ts, { lit: rsPlaq(t, S), shake: clampN(S.shake, 0, 1), glint: t >= M.SHEEN0 && t < M.SHEEN1 ? (t - M.SHEEN0) / (M.SHEEN1 - M.SHEEN0) : -1, now });
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawMarks(ctx, F, ax, ay, { a: Mk.a, b: Mk.b, ringA: Mk.ringA, ringB: Mk.ringB, ringL: Mk.ringL, rad: Mk.rad, now });
    FX.drawScrap(ctx, plan, ax, ay, ts, { slide: sm((t - M.SLIDE0) / (M.SLIDE1 - M.SLIDE0)), shake: clampN(S.vib * 0.8, 0, 1), events: [M.QUAKE, M.IMPACT, M.SLAM, M.SINK0], t, now });
    const glowK = sm((t - M.OPEN0 - 0.4) / 1.6) * (1 - sm((t - M.CLOSE0) / 0.7));
    FX.drawPit(ctx, F, ax, ay, { glow: glowK, now });
    FX.drawWedges(ctx, F, ax, ay, { d: Ir.d, sink: Ir.sink, shake: Ir.shake, now });
    FX.drawLip(ctx, F, ax, ay, {});
    const sv = (1 - sm((t - M.OPEN0) / (M.OPEN1 - M.OPEN0))) * 0.95;
    FX.drawSeams(ctx, F, ax, ay, { p: Mk.seam, v: sv, edge: rsLevel(t, M.SEAM0, 2.4, 7) * (1 - sm((t - M.CLOSE0) / 0.8)) });
    FX.drawSpecks(ctx, plan, ax, ay, ts, now, S.vib);
    // poeira: onda do tremor, afundar da plataforma, pouso e batida
    if (t >= M.SINK0 + 0.5 && t < M.SINK0 + 2.4) { const age = t - M.SINK0 - 0.5; FX.drawDustRing(ctx, ax, ay, ts * R_RS_C + age * 110, (1 - age / 1.9) * Math.min(1, age * 4) * 0.7, 11); }
    if (t >= M.QUAKE && t < M.QUAKE + 2.8) { const age = t - M.QUAKE; FX.drawDustRing(ctx, ax, ay, ts * 1.2 + age * 190, (1 - age / 2.8) * Math.min(1, age * 5) * 0.85, 12); }
    if (t >= M.IMPACT && t < M.IMPACT + 2.8) { const age = t - M.IMPACT; FX.drawDustRing(ctx, ax, ay + ts * RS_FOOT, ts * 0.8 + age * 210, (1 - age / 2.8) * Math.min(1, age * 6) * 0.95, 13); }
    if (t >= M.SLAM && t < M.SLAM + 2.4) { const age = t - M.SLAM; FX.drawDustRing(ctx, ax, ay + ts * RS_FOOT, ts * 0.9 + age * 180, (1 - age / 2.4) * Math.min(1, age * 6) * 0.8, 14); }
    if (t >= M.IMPACT && t < M.IMPACT + 1.9) { const age = t - M.IMPACT, r = age * RS_SPD * ts, a = (1 - age / 1.9) * 0.75; if (r < ts * 11) FX.drawShock(ctx, ax, ay + ts * RS_FOOT, r, a); }
    if (t >= M.WAVE_A && t < M.WAVE_A + 1.9) { const age = t - M.WAVE_A, r = age * RS_SPD * ts, a = (1 - age / 1.9) * 0.55; if (r < ts * 9.6) FX.drawShock(ctx, ax, ay + ts * RS_FOOT, r, a * (1 - sm((r / ts - 8.2) / 1.4))); }
    if (t >= M.SLAM && t < M.SLAM + 1.7) { const age = t - M.SLAM, r = age * RS_SPD * 1.25 * ts, a = (1 - age / 1.7) * 0.8; if (r < ts * 10.6) FX.drawShock(ctx, ax, ay + ts * RS_FOOT, r, a); }
    ctx.restore();
  }
  const R_RS_C = 2.4;

  function drawRegisteelAir(ctx) {
    if (!intro || intro.dex !== REGISTEEL || !G.RegisteelFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== REGISTEEL) return;
    const FX = G.RegisteelFX, M = REGISTEEL_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const plan = rsPlanOf();
    const t = rsT(), now = performance.now() / 1000, done = intro.done;
    const S = rsState(t);
    ctx.save();
    FX.drawFallDust(ctx, plan, ax, ay, ts, now, S.fall);
    const e = bossEnt();
    if (e && t >= M.RISE0 && !done) {
      const P = rsPose(t, e), k = P.k;
      const gy = ay + RS_FOOT * ts;
      const stepY = sm((t - M.STEP) / (M.END - M.STEP)) * RS_STEP;
      const wlLine = gy + P.wlOff;
      const anchorY = gy + stepY - P.lift + P.depth;
      const feetY = anchorY + 1.5 * k;
      const hidden = feetY > wlLine;
      // luz verde-azulada que sobe do poço enquanto ele emerge
      const rl = sm((t - M.RISE0) / 1.5) * (1 - sm((t - M.BODY1 - 0.4) / 1.4)) * (1 - sm((t - M.CLOSE0) / 0.7));
      if (rl > 0.01) FX.glow(ctx, ax, ay - ts * 0.3, ts * 2.8, ts * 1.9, 0.5 * rl, 'rgba(140,255,220,0.5)', 'rgba(30,170,150,0.2)');
      if (t < M.CLOSE0 + 0.4) FX.drawSparks(ctx, ax, ay + ts * 0.3, ts, now, rl, 3);
      // sombra no piso: cresce quando ele desce
      const shadowA = (0.25 + 0.75 * P.stand) * (1 - 0.55 * clampN(P.lift / RS_LIFT, 0, 1)) * sm((t - M.RISE0 - 2.5) / 2);
      FX.drawBodyShadow(ctx, ax, gy + stepY + PX_RS * 2, 44 * e.anim.scale * (0.5 + 0.5 * P.stand) * (1 + 0.15 * P.lift / RS_LIFT), shadowA);
      const bri = 0.78 + 0.22 * sm((t - M.DOTS0) / 2.5) + 0.12 * bump_(t, M.SHEEN0 + 0.7, 1.0) + 0.1 * bump_(t, M.SLAM + 0.1, 0.4);
      const sheen = t >= M.SHEEN0 && t < M.SHEEN1 ? (t - M.SHEEN0) / (M.SHEEN1 - M.SHEEN0) * 1.1 : -1;
      FX.drawBody(ctx, e, {
        x: ax, y: anchorY, wl: hidden ? wlLine : null, sil: 0.55 * (1 - sm((t - M.RISE0 - 1.4) / 2.2)), bright: bri, sheen, dots: rsDots(t), sockets: true,
        armL: P.armL, armR: P.armR, headDy: P.headDy, headDx: P.headDx, a: 1, frost: 0.4 * (1 - sm((t - M.BODY1) / 3))
      });
      // brasas dos pontos iluminam o piso e o próprio corpo
      const dv = rsDots(t);
      let warm = 0;
      for (let n = 0; n < 7; n++) warm += dv[n];
      FX.glow(ctx, ax, anchorY - 13 * k, ts * 1.2, ts * 1.0, clampN(warm / 7, 0, 1) * 0.3, 'rgba(255,150,90,0.55)', 'rgba(210,80,40,0.16)');
      FX.glow(ctx, ax, gy + stepY + ts * 0.15, ts * 2.0, ts * 0.8, clampN(warm / 7, 0, 1) * 0.2, 'rgba(255,150,90,0.4)', 'rgba(210,80,40,0.12)');
      // pó que cai do corpo quando o pé toca a plataforma
      if (t >= M.IMPACT && t < M.IMPACT + 1.2) {
        const age = (t - M.IMPACT) / 1.0;
        FX.drawPuff(ctx, ax - 18, gy + 4, age, 1.0, 140, (1 - age) * 0.6);
        FX.drawPuff(ctx, ax + 18, gy + 4, age, 1.0, 141, (1 - age) * 0.6);
      }
    }
    // feixe de luz do teto sobre o centro
    FX.drawShaft(ctx, ax, ay, ts, S.shaft, now, S.focus);
    FX.drawMotes(ctx, plan, ax, ay, ts, now, S.shaft * 0.9, S.focus, S.vib);
    ctx.restore();
  }

  function drawRegisteelOverlay(ctx, w, h) {
    if (!intro || intro.dex !== REGISTEEL || !G.RegisteelFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const t = rsT(), S = rsState(t);
    G.RegisteelFX.drawGrade(ctx, w, h, { dark: S.dark, dim: S.dim, cool: S.cool, haze: S.haze, flash: S.flash, warm: S.warm });
  }

  /** Pedestais baixos: ordenados por y junto com os personagens. */
  function registeelDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'registeel' || !G.RegisteelFX) return [];
    if (a._registeelDraw) return a._registeelDraw;
    const ts = tile();
    a._registeelDraw = RS_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          if (!intro || intro.dex !== REGISTEEL) return;
          const M = REGISTEEL_T, t = rsT(), now = performance.now() / 1000;
          const dist = Math.hypot(p[0], p[1]);
          const lit = clampN(0.7 * bump_(t, M.IMPACT + dist / RS_SPD, 0.3) + 0.45 * bump_(t, M.WAVE_A + dist / RS_SPD, 0.3) + 0.8 * bump_(t, M.SLAM + dist / RS_SPD * 0.8, 0.3) + 0.45 * bump_(t, M.GONG + 0.2, 0.6), 0, 1);
          const evs = [M.QUAKE, M.IMPACT, M.SLAM];
          const dust = evs.filter(v => t >= v).map(v => t - v - i * 0.07);
          let shake = 0;
          if (!intro.done) {
            if (t >= M.QUAKE && t < M.QUAKE + 0.9) shake = 1;
            else if (t >= M.SINK0 && t < M.SINK0 + 0.5) shake = 0.5;
            else if (t >= M.GONG && t < M.GONG + 2.4) shake = 0.5;
            else if (t >= M.SLAM && t < M.SLAM + 0.7) shake = 0.9;
          }
          G.RegisteelFX.drawColumn(ctx, cx, cy, ts, i, now, lit, shake, { dust, rest: t >= M.OUT0 ? 0 : 0.14 });
        }
      };
    });
    return a._registeelDraw;
  }

  /* ====================== HO-OH ======================
   * "O Guardião do Arco-Íris". Céu fechado e vento forte com poeira e folhas, trovão distante;
   * o vento para de repente; uma pena iridescente desce girando, toca o chão e uma onda dourada
   * revela as cores escondidas (anéis do altar, prismas das estelas, jogador); as nuvens se abrem,
   * um feixe de luz ilumina a pena e nasce um arco-íris; uma sombra enorme cruza o arco e Ho-Oh
   * aparece ao longe entre as nuvens, dá uma volta ampla (plumas e rastro de sete cores) e desce;
   * a rajada das asas varre a névoa, pousa sobre a pena (marolas douradas), ergue a cabeça e
   * chama; o arco-íris se intensifica, as nuvens se afastam, a pena sobe em partículas e a câmera
   * abre para a luta. Tudo sai de intro.t (debugSeek funciona). */
  const HOOH_T = {
    TH0: 0.7, TH1: 1.8, TH2: 3.5, CALM: 4.6, MIST: 4.8,
    FEATHER: 5.2, TOUCH: 10.6, WAVE_END: 13.2,
    OPEN: 12.0, SHAFT: 12.8, RAIN: 14.0, RAIN_END: 16.4,
    PASS: 16.0, PASS_END: 18.4, LAP_END: 22.6,
    GUST: 23.7, LAND: 24.6, LOOK: 25.6, CALL: 26.4, CALL_END: 29.0,
    DISS: 28.4, CLEAR: 28.6, FRAME: 29.2, END: 31.0
  };
  const HOOH_FLAP = 0.62;
  /** Estelas 2×2 (canto compartilhado, em tiles a partir do centro). Livres o centro, a trilha de voo e o corredor sul do jogador. */
  const HOOH_STONES = [[0, -8], [8, -4], [9, 2], [5, 7], [-5, 7], [-9, 2], [-8, -4]];
  const HOOH_PILLARS = HOOH_STONES.map(([x, y]) => [x - 1, y - 1]);
  function hoohPillars() { return HOOH_PILLARS; }
  const HOOH_WAVE_V = 4.4;           // tiles/s da onda dourada
  let hoohFloorCache = null, hoohSky = null;

  const hoohCl = (v, a, b) => (v < a ? a : v > b ? b : v);
  function hoohT() {
    const M = HOOH_T;
    if (!intro || intro.dex !== HOOH) return M.END + 5;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }

  /** Intensidade do vento e distância acumulada (para as partículas poderem pular no tempo). */
  function hoohWindI(t) {
    const M = HOOH_T;
    if (t >= M.CALM) return 0;
    return mewSmooth(t / 1.3) * (0.86 + 0.1 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 5.1));
  }
  function hoohWindS(t) {
    const M = HOOH_T;
    t = Math.min(t, M.CALM);
    return t < 1.3 ? t * t / 2.6 : 0.65 + (t - 1.3) * 0.88;
  }
  function hoohFlash(t) {
    const M = HOOH_T;
    let f = 0;
    for (const [th, k] of [[M.TH0, 0.4], [M.TH1, 0.9], [M.TH2, 1]]) {
      const a = t - th;
      if (a >= 0 && a < 0.9) f = Math.max(f, k * Math.exp(-a * 5.5) * (0.62 + 0.38 * Math.sin(a * 46)));
    }
    return f;
  }
  function hoohCallGlow(t) {
    const M = HOOH_T;
    if (t < M.CALL) return 0;
    return mewSmooth((t - M.CALL) / 0.6) * (1 - mewSmooth((t - M.CALL_END) / 1.4));
  }
  /** Brilho residual das cores (anéis, prismas): cresce com o arco-íris, pulsa no chamado, acalma no fim. */
  function hoohRes(t) {
    const M = HOOH_T;
    let r = t < M.RAIN ? 0 : 0.5 * mewSmooth((t - M.RAIN) / 2.2);
    r += 0.42 * hoohCallGlow(t);
    if (t > M.CLEAR) r = lerp(Math.min(1, r), 0.3, mewSmooth((t - M.CLEAR) / (M.END - M.CLEAR)));
    return hoohCl(r, 0, 1);
  }
  function hoohLandFlash(t) {
    const M = HOOH_T;
    return t < M.LAND ? 0 : Math.exp(-(t - M.LAND) * 2.4);
  }

  /** Posição do Ho-Oh no voo (coordenadas relativas ao centro da arena): sx,sy na tela, z altitude, sc escala, vis 0..1. */
  function hoohPose(t) {
    const M = HOOH_T, ts = tile();
    const out = { sx: 0, sy: 0, z: 0, sc: 1, vis: 0, flying: false };
    if (t < M.PASS - 0.3) return out;
    if (t >= M.LAND) { out.vis = 0; return out; }
    out.vis = mewSmooth((t - (M.PASS - 0.3)) / 1.0) * (t > M.LAND - 0.35 ? 1 - mewSmooth((t - (M.LAND - 0.35)) / 0.35) * 0 : 1);
    out.flying = true;
    const Rx = ts * 10.2 * 0.93, Ry = ts * 9.0 * 0.93, baseY = ts * 0.6;
    if (t < M.PASS_END) {
      const u = (t - M.PASS) / (M.PASS_END - M.PASS);
      const ph = lerp(TAU - 0.2, Math.PI + 0.14, hoohCl(u, -0.15, 1));
      out.sx = Rx * Math.cos(ph);
      out.sy = baseY + Ry * Math.sin(ph);
      out.z = lerp(300, 262, hoohCl(u, 0, 1));
      out.sc = lerp(0.46, 0.72, hoohCl(u, 0, 1));
    } else if (t < M.LAP_END) {
      const u = (t - M.PASS_END) / (M.LAP_END - M.PASS_END);
      const e = u * u * (3 - 2 * u) * 0.3 + u * 0.7;
      const b = Math.PI - 1.5 * Math.PI * e;
      out.sx = ts * 10.2 * Math.cos(b);
      out.sy = -ts * 0.3 + ts * 5.8 * Math.sin(b);
      out.z = lerp(262, 205, u) + 14 * Math.sin(u * 9);
      out.sc = 0.72 + 0.3 * Math.sin(b);
    } else {
      const u = (t - M.LAP_END) / (M.LAND - M.LAP_END);
      const e = mewSmooth(u);
      const z = 205 * Math.pow(1 - e, 1.25);
      const gy = lerp(10, 0, u);
      out.sx = 14 * Math.sin(u * 6) * (1 - u);
      out.z = z;
      out.sy = gy - z;
      out.sc = lerp(0.42, 1, e);
    }
    return out;
  }
  function hoohPoseWorld(tt) {
    const a = arenaOf();
    if (!a) return null;
    const p = hoohPose(tt);
    // o rastro só nasce enquanto ele voa
    const vis = tt > HOOH_T.LAND - 0.25 ? 0 : p.vis;
    return { x: a.x + p.sx, y: a.y + p.sy, sc: p.sc, vis, z: p.z };
  }
  /** Pena: posição relativa ao centro, rotação, giro, escala. */
  function hoohFeatherState(t) {
    const M = HOOH_T;
    const u = hoohCl((t - M.FEATHER) / (M.TOUCH - M.FEATHER), 0, 1);
    const z = 470 * Math.pow(1 - u, 1.15);
    const sx = 66 * Math.sin(u * 10) * Math.pow(1 - u, 0.7);
    const rot = Math.PI / 2 + 0.55 * Math.cos(u * 10);
    const spin = 8 * Math.PI * u;
    return { sx, z, rot, spin, u, ground: t >= M.TOUCH };
  }

  function hoohOnce(key, mark, fn) {
    if (intro.t < mark || intro.fired[key]) return;
    intro.fired[key] = 1;
    if (!intro.seeked) fn();
  }

  function updateHoohIntro(dt, arena) {
    const M = HOOH_T;
    const t = intro.t;
    const ts = tile();
    intro.mark = M;
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio;
    if (A && A.hoohAir) {
      if (t >= M.CLEAR + 0.5) A.hoohAir(-1, -1, 0);
      else if (t < M.CALM) {
        const I = hoohWindI(t);
        A.hoohAir(0.004 + 0.05 * I, 0.004 + 0.02 * I, 380 + 700 * I);
      } else if (t < M.CALM + 0.2) A.hoohAir(0.0001, 0.0001, 300);
      else A.hoohAir(-1, -1, 0);
    }
    if (A) {
      hoohOnce('th0', M.TH0 + 0.2, () => A.hoohThunder(0.45));
      hoohOnce('th1', M.TH1 + 0.25, () => A.hoohThunder(0.8));
      hoohOnce('th2', M.TH2 + 0.3, () => A.hoohThunder(1));
      hoohOnce('calm', M.CALM, () => A.hoohCalm());
      hoohOnce('feather', M.FEATHER, () => A.hoohFeather());
      [6.6, 7.9, 9.0, 10.0].forEach((tm, i) => hoohOnce('fc' + i, tm, () => A.hoohChime(0.2 + i * 0.22)));
      hoohOnce('gold', M.TOUCH, () => { A.hoohGold(); if (G.Camera) G.Camera.kick(0.3); });
      hoohOnce('shaft', M.OPEN + 0.2, () => A.hoohShaft());
      hoohOnce('rain', M.RAIN, () => A.hoohRainbow());
      for (let k = 0; M.PASS + 0.2 + k * HOOH_FLAP < M.GUST; k++) {
        const tm = M.PASS + 0.2 + k * HOOH_FLAP;
        hoohOnce('fl' + k, tm, () => A.hoohFlap(hoohCl(0.3 + (tm - M.PASS) / 8, 0.3, 1)));
      }
      hoohOnce('gust', M.GUST, () => { A.hoohGust(); if (G.Camera) G.Camera.kick(0.25); });
      hoohOnce('land', M.LAND, () => { A.hoohLand(); if (G.Camera) G.Camera.kick(0.6); });
      hoohOnce('call', M.CALL, () => { A.hoohCall(); if (G.Camera) G.Camera.kick(0.7); });
      hoohOnce('diss', M.DISS, () => A.hoohDissolve());
    }
    if (t >= M.CALL && t < M.CALL + 2.2 && G.Camera) G.Camera.kick(dt * 0.6);
    hoohOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Ho-Oh, el Guardián del Arcoíris, te desafía!', 2.4, true); });

    // Ho-Oh
    const e = bossEnt();
    const fp = hoohPose(t);
    if (e) {
      if (intro.baseScale == null && e.anim) intro.baseScale = e.anim.scale;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      const airborne = t < M.LAND;
      e.cineHide = airborne || t >= M.END;
      e.x = arena.x + (airborne ? fp.sx : 0);
      e.y = arena.y + (airborne ? fp.sy + fp.z : 0);
      e.jumpLift = 0;
      if (airborne) {
        // direção pelo deslocamento na tela
        const p1 = hoohPose(Math.min(t + 0.06, M.LAND - 0.001)), p0 = hoohPose(Math.max(t - 0.06, 0));
        let ang = Math.atan2(p1.sy - p0.sy, p1.sx - p0.sx);
        if (t >= M.LAP_END) ang = Math.PI / 2;
        intro.ang = ang;
        e.anim.once = false;
        const sp = t < M.PASS_END ? 0.9 : t < M.LAP_END ? 1.0 : lerp(1.1, 1.9, hoohCl((t - M.LAP_END) / (M.LAND - M.LAP_END), 0, 1));
        e.anim.loop('Idle', sp);
        e.anim.dir = G.Sprites.dirFromAngle(ang);
      } else if (t < M.LOOK) { e.anim.once = false; e.anim.loop('Idle', 1.1); e.anim.dir = 0; }
      else if (t < M.CALL) { e.anim.once = false; e.anim.loop('Charge', 0.28); e.anim.dir = 0; }
      else if (t < M.FRAME) {
        e.anim.dir = 0;
        hoohOnce('callAnim', M.CALL, () => { e.anim.loop('Idle', 0.5); e.anim.play('Attack', { speed: 0.3 }); });
      } else { e.anim.once = false; e.anim.loop('Charge', 0.25); e.anim.dir = 0; }
      e.anim.update(dt);
      const cg = hoohCallGlow(t);
      e.cineXform = { rot: 0, alpha: 1, ground: e.y, shade: 0, core: 1, rim: t >= M.CALL ? 0.45 * cg : 0 };
    }
    if (G.Camera) {
      const goal = hoohCam(t, arena, pl, fp);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.hoohAir) A.hoohAir(-1, -1, 0);
  }

  function hoohCam(t, arena, pl, fp) {
    const ts = tile(), M = HOOH_T;
    const px = pl ? pl.x : arena.x;
    const py = pl ? pl.y : arena.y + ts * 6;
    if (t < M.RAIN) return { x: arena.x, y: arena.y - ts * 1.8, z: lerp(0.8, 0.84, mewSmooth((t - M.TOUCH) / 4)), k: 1.2 };
    if (t < M.PASS) return { x: arena.x, y: arena.y - ts * 1.9, z: 0.82, k: 1.2 };
    if (t < M.LAP_END) return { x: arena.x + fp.sx * 0.14, y: arena.y - ts * 1.9 + fp.sy * 0.1, z: 0.78, k: 1.4 };
    if (t < M.LAND) {
      const u = mewSmooth((t - M.LAP_END) / (M.LAND - M.LAP_END));
      return { x: arena.x, y: arena.y + lerp(-ts * 1.9, -ts * 0.8, u), z: lerp(0.78, 1.0, u), k: 1.7 };
    }
    if (t < M.LOOK) return { x: arena.x, y: arena.y - ts * 0.9, z: 1.05, k: 2.2 };
    if (t < M.CALL) return { x: arena.x, y: arena.y - ts * 1.5, z: lerp(1.08, 1.18, mewSmooth((t - M.LOOK) / (M.CALL - M.LOOK))), k: 1.3 };
    if (t < M.FRAME) return { x: arena.x, y: arena.y - ts * 0.9, z: lerp(1.18, 0.84, mewSmooth((t - M.CALL_END + 1.2) / 2.2)), k: 1.6 };
    const u = mewSmooth((t - M.FRAME) / Math.max(0.2, M.END - M.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y - ts * 0.9, (arena.y + py) / 2, u), z: lerp(0.84, 1, u), k: 2.0 };
  }

  function hoohFloorOf() {
    if (!hoohFloorCache) hoohFloorCache = G.HoohFX.makeFloor(tile());
    return hoohFloorCache;
  }

  function drawHoohFloor(ctx) {
    if (!intro || intro.dex !== HOOH) return;
    const arena = arenaOf();
    if (!arena || !G.HoohFX) return;
    const FX = G.HoohFX, M = HOOH_T, ts = tile();
    const t = hoohT(), now = performance.now() / 1000;
    const F = hoohFloorOf();
    const ax = arena.x, ay = arena.y;
    const vW = ts * HOOH_WAVE_V;
    const res = hoohRes(t) + (t > M.END ? 0.03 * Math.sin(now * 1.4) : 0);
    const lf = hoohLandFlash(t);
    const wv = (R, d) => (t < M.TOUCH ? 0 : mewSmooth((t - M.TOUCH - R / vW) / 0.25) * Math.exp(-Math.max(0, t - M.TOUCH - R / vW) * d));
    ctx.save();
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawFloorGlow(ctx, F, ax, ay, {
      ring: i => Math.min(1, Math.max(wv((FX_RING0 + i * 0.22 + 0.11) * ts, 0.75), res * 0.9) + lf * 0.45),
      sun: Math.min(1, Math.max(wv(0, 0.4) * 0.95, res * 0.7 + (t >= M.TOUCH && t < M.LAND ? 0.28 * mewSmooth((t - M.TOUCH) / 1.2) : 0)) + lf * 0.6),
      studs: Math.min(1, Math.max(wv(ts * 7.4, 0.8), res * 0.8) + lf * 0.35)
    });
    // sombra enorme do voo, no chão
    if (!intro.done) {
      const p = hoohPose(t);
      if (p.vis > 0.02) {
        const gx = ax + p.sx, gy = ay + p.sy + p.z;
        const rs = 62 * p.sc * (1 + p.z / 520);
        ctx.globalAlpha = 0.3 * p.vis * (t < M.LAND - 0.3 ? 1 : 1);
        ctx.fillStyle = '#0c0a14';
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 1.4, rs * 0.52, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.22 * p.vis;
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 2.2, rs * 0.85, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // pena no chão (sob o Ho-Oh)
    if (t >= M.TOUCH && t < M.DISS + 1.4) {
      const fs = hoohFeatherState(t);
      const age = t - M.TOUCH;
      const k = 1 - mewSmooth((t - M.DISS) / 1.2);
      const len = lerp(14, 19, mewSmooth(age / 0.6));
      const gl = (0.35 + 0.15 * Math.sin(now * 2.2)) * mewSmooth(age / 0.4)
        + 0.6 * Math.exp(-age * 1.6) + 0.55 * lf + 0.5 * hoohCallGlow(t);
      FX.drawFeather(ctx, ax + 4, ay + 2, { len, rot: fs.rot, spin: 0, t: now, alpha: k, hue: 0.02 + 0.08 * Math.sin(now * 0.6), glow: Math.min(0.9, gl) * k });
    }
    // onda dourada do toque e marolas do pouso
    if (t >= M.TOUCH && t < M.WAVE_END + 1) {
      const R = (t - M.TOUCH) * vW;
      const a = (1 - mewSmooth((R - ts * 8.4) / (ts * 2.4))) * mewSmooth((t - M.TOUCH) / 0.12);
      FX.drawWaveRing(ctx, ax, ay, R, a * 0.95, 1, G.Settings && G.Settings.fx === 0);
    }
    if (t >= M.LAND && t < M.LAND + 3.2) {
      for (let k = 0; k < 3; k++) {
        const a = t - M.LAND - k * 0.32;
        if (a < 0) continue;
        FX.drawRipple(ctx, ax, ay, ts * 1.2 + a * ts * 3.6, Math.max(0, 0.85 - a * 0.3), k === 1 ? '#fff0b8' : '#ffd868');
      }
    }
    ctx.restore();
  }
  const FX_RING0 = 3.5;

  function drawHoohAir(ctx) {
    if (!intro || intro.done || intro.dex !== HOOH) return;
    const arena = arenaOf();
    if (!arena || !G.HoohFX) return;
    const FX = G.HoohFX, M = HOOH_T, t = intro.t, ts = tile();
    const ax = arena.x, ay = arena.y;
    const e = bossEnt();
    const lowFx = !!(G.Settings && G.Settings.fx === 0);
    const cam = G.Camera;
    const topY = cam ? cam.top() - 30 : ay - 460;
    ctx.save();
    // névoa rasteira (gruda no chão; a rajada a empurra para fora)
    let mk = mewSmooth((t - M.MIST) / 4.0) * 0.95;
    mk *= 1 - mewSmooth((t - M.CALL_END) / 2) * 0.5;
    const warm = Math.max(mewSmooth((t - M.TOUCH) / 0.8) * (1 - mewSmooth((t - M.TOUCH - 3.4) / 2.6)), 0.3 * mewSmooth((t - M.SHAFT) / 1.5)) * (1 - mewSmooth((t - M.CLEAR) / 1.5));
    const gustR = t >= M.GUST ? (t - M.GUST) * ts * 7 : -1;
    FX.drawMist(ctx, ax, ay, ts, t, mk, warm, gustR);
    // clarão no chão sob o feixe
    const shK = mewSmooth((t - M.SHAFT) / 1.4) * (1 - mewSmooth((t - M.CLEAR) / 1.6));
    if (shK > 0.02) FX.glow(ctx, ax, ay + 4, ts * 3.4, ts * 2.1, shK * 0.4, 'rgba(255,244,200,0.9)', 'rgba(255,200,100,0.26)');
    // arco-íris
    const rbA = 0.88 * (1 - mewSmooth((t - M.CLEAR) / 1.9));
    FX.drawRainbow(ctx, ax, ay + ts * 0.6, ts * 10.2, ts * 9.0, mewSmooth((t - M.RAIN) / (M.RAIN_END - M.RAIN)), rbA, hoohCallGlow(t) * 0.9 + 0.12 * mewSmooth((t - M.RAIN_END) / 2), t);
    // feixe de luz
    FX.drawShaft(ctx, ax - 96, topY, ax + 3, ay - 6, shK, t);
    // rastro e plumas
    const posAt = tt => hoohPoseWorld(tt);
    if (t > M.PASS) {
      FX.drawTrail(ctx, posAt, t, 3.4, 1, lowFx);
      FX.drawPlumes(ctx, posAt, t, M.PASS + 0.2, HOOH_FLAP, 2.6, lowFx ? 0.6 : 1);
    }
    // Ho-Oh em voo (desenhado aqui para ficar na frente do arco-íris)
    if (e && t >= M.PASS - 0.3 && t < M.LAND) {
      const p = hoohPose(t);
      if (p.vis > 0.02 && e.anim) {
        const rv = mewSmooth((t - 17.4) / 2.6);
        const sc0 = intro.baseScale == null ? e.anim.scale : intro.baseScale;
        const x = ax + p.sx, y = ay + p.sy;
        e.anim.scale = sc0 * p.sc;
        ctx.save();
        ctx.globalAlpha = p.vis;
        ctx.filter = 'brightness(0.16) saturate(0.35)';
        e.anim.draw(ctx, x, y, { alpha: 1 });
        ctx.filter = 'none';
        if (rv > 0.02) {
          ctx.globalAlpha = p.vis * rv;
          e.anim.draw(ctx, x, y, { alpha: 1 });
        }
        ctx.restore();
        e.anim.scale = sc0;
        // brilho dourado sobre o corpo quando revela
        FX.glow(ctx, x, y - 28 * p.sc * 2, 90 * p.sc, 70 * p.sc, rv * 0.18 * p.vis, 'rgba(255,230,150,0.8)', 'rgba(255,170,70,0.2)');
      }
    }
    // pena caindo
    if (t >= M.FEATHER && t < M.TOUCH) {
      const fs = hoohFeatherState(t);
      const x = ax + fs.sx, y = ay - fs.z;
      const fpos = tt => {
        const s = hoohFeatherState(tt);
        return { x: ax + s.sx, y: ay - s.z, vis: tt >= M.FEATHER ? 1 : 0 };
      };
      FX.drawSparkTrail(ctx, fpos, t, 2.0, mewSmooth((t - M.FEATHER) / 0.6));
      const ap = mewSmooth((t - M.FEATHER) / 0.5);
      FX.drawFeather(ctx, x, y, { len: 14, rot: fs.rot, spin: fs.spin, t, alpha: ap, hue: 0.0, glow: 0.4 * ap });
      // luz do feixe sobre a pena
      if (shK > 0) FX.glow(ctx, x, y, 16, 16, shK * 0.3);
    }
    // vento: folhas e poeira
    const after = t >= M.CALM ? t - M.CALM : -1;
    FX.drawWind(ctx, ax, ay, ts, hoohWindS(t), hoohWindI(t), after);
    // luz dourada sobre o jogador quando a onda passa
    const pl = G.Game && G.Game.player;
    if (pl && t >= M.TOUCH) {
      const tp = M.TOUCH + Math.hypot(pl.x - ax, pl.y - ay) / (ts * HOOH_WAVE_V);
      if (t >= tp) FX.glow(ctx, pl.x, pl.y - 18, 62, 74, Math.exp(-(t - tp) * 1.4) * mewSmooth((t - tp) / 0.2) * 0.7, 'rgba(255,240,190,0.85)', 'rgba(255,190,90,0.25)');
    }
    // pouso: rajada de poeira
    if (t >= M.LAND) FX.drawBurst(ctx, ax, ay + 6, ts, t - M.LAND);
    if (t >= M.LAND && t < M.LAND + 0.7) FX.glow(ctx, ax, ay, ts * 2.8, ts * 1.4, (1 - (t - M.LAND) / 0.7) * 0.75, 'rgba(255,244,200,0.9)', 'rgba(255,190,80,0.3)');
    // halo do chamado
    if (e && t >= M.LOOK) {
      const bh = e.bodyH || 52;
      const k = mewSmooth((t - M.LOOK) / 1.4) * (1 - mewSmooth((t - M.CALL_END) / 1.8));
      FX.glow(ctx, e.x, e.y - bh * 0.6, bh * 1.5, bh * 1.1, k * 0.32 + hoohCallGlow(t) * 0.18, 'rgba(255,236,170,0.8)', 'rgba(255,150,60,0.2)');
    }
    // pena se desfaz e sobe
    if (t >= M.DISS) FX.drawRiseMotes(ctx, ax + 4, ay + 2, t - M.DISS);
    ctx.restore();
  }

  /** Estelas: ordenadas por y junto com os personagens. */
  function hoohDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'hooh' || !G.HoohFX) return [];
    if (a._hoohDraw) return a._hoohDraw;
    const ts = tile();
    a._hoohDraw = HOOH_STONES.map(([sx, sy], i) => {
      const cx = a.x + (sx - 0.5) * ts, cy = a.y + (sy - 0.5) * ts;
      const d = Math.hypot(cx - a.x, cy - a.y);
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = performance.now() / 1000, M = HOOH_T;
          let lit;
          if (intro && intro.dex === HOOH && !intro.done) {
            const t = intro.t;
            const tp = M.TOUCH + d / (ts * HOOH_WAVE_V);
            const fl = t < tp ? 0 : mewSmooth((t - tp) / 0.35) * Math.exp(-(t - tp) * 0.55);
            lit = Math.min(1, Math.max(fl, hoohRes(t)));
          } else lit = 0.3 + 0.07 * Math.sin(now * 1.3 + i * 1.7);
          G.HoohFX.drawPillar(ctx, cx, cy, ts, i, now, lit, 1);
        }
      };
    });
    return a._hoohDraw;
  }

  function drawHoohOverlay(ctx, w, h) {
    if (!intro || intro.dex !== HOOH || !G.HoohFX) return;
    const FX = G.HoohFX, M = HOOH_T, t = intro.t;
    if (!hoohSky) hoohSky = FX.makeSky();
    // abertura das nuvens: nasce acima do centro e cresce
    const open = mewSmooth((t - M.OPEN) / 3.4);
    let cover = t < M.RAIN ? 0.92 : lerp(0.92, 0.6, mewSmooth((t - M.RAIN) / 2.6));
    if (t > M.PASS_END) cover = lerp(0.6, 0.42, mewSmooth((t - M.PASS_END) / 4));
    if (t > M.CALL) cover = lerp(cover, 0.3, mewSmooth((t - M.CALL) / 2.4));
    if (t > M.CLEAR) cover = lerp(0.3, 0, mewSmooth((t - M.CLEAR) / (M.END - 0.5 - M.CLEAR)));
    let dark = 1 - 0.25 * mewSmooth((t - M.PASS_END) / 4);
    if (t > M.CLEAR) dark *= 1 - mewSmooth((t - M.CLEAR) / (M.END - 0.5 - M.CLEAR));
    const orad = t < M.OPEN ? 0 : lerp(0.05, 0.6, open) + (t > M.CALL ? 0.5 * mewSmooth((t - M.CALL) / 2.8) : 0);
    FX.drawSky(ctx, hoohSky, w, h, {
      t, cover, dark, ox: 0.5, oy: 0.42, or: orad, flash: hoohFlash(t),
      warm: mewSmooth((t - M.OPEN) / 2.5) * (1 - mewSmooth((t - M.CLEAR) / 1.5)),
      spd: t < M.CALM ? 1.4 : 0.55,
      vig: 0.55 * dark * (1 - 0.6 * open)
    });
    FX.drawWindScreen(ctx, w, h, t, hoohWindI(t));
    // clarões: trovão (azulado), toque da pena, pouso, chamado (dourados)
    const fl = hoohFlash(t);
    let ga = 0;
    if (t >= M.TOUCH) ga += 0.2 * Math.exp(-(t - M.TOUCH) / 0.4);
    if (t >= M.LAND) ga += 0.16 * Math.exp(-(t - M.LAND) / 0.3);
    if (t >= M.CALL) ga += 0.26 * Math.exp(-(t - M.CALL) / 0.5);
    if (t >= M.CLEAR) ga += 0.07 * Math.sin(Math.PI * hoohCl((t - M.CLEAR) / (M.END - M.CLEAR), 0, 1));
    ctx.save();
    if (fl > 0.01) {
      ctx.globalAlpha = Math.min(0.3, fl * 0.2);
      ctx.fillStyle = '#cfdcff';
      ctx.fillRect(0, 0, w, h);
    }
    if (ga > 0.004) {
      ctx.globalAlpha = Math.min(0.5, ga);
      ctx.fillStyle = '#fff1c4';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ====================== MOLTRES ======================
   * "A Chama da Ilha". Vento carrega cinza pela cratera e um ronco sobe do chão; as rachaduras do piso
   * acendem uma a uma, formando um caminho curvo até o centro. Uma coluna de fogo irrompe atrás da
   * arena e mostra a silhueta de Moltres, que sobe e some na fumaça. O céu escurece, um clarão vermelho
   * acende as nuvens e Moltres mergulha, cruza o campo rente ao chão (cinza espalhada, brasas
   * suspensas, fogo só nas pontas das asas), dá uma volta e sobe ao centro; bate as asas com força
   * (as chamas das rachaduras se inclinam para fora), pousa (anel de fogo corre pelas rachaduras e
   * se apaga), abre as asas e chama (a fumaça do vulcão se acende por trás: auréola), recolhe as asas
   * e encara o jogador. A música começa, as rachaduras esmaecem e ele bate as asas uma vez.
   * Tudo sai de intro.t (debugSeek funciona). */
  const MOLTRES_T = {
    BEAT0: 1.0, BEAT1: 2.0, CRK0: 2.6, CRK_STEP: 0.52, CENTER: 7.2,
    COL: 8.4, COL_END: 12.4, SIL: 8.9, RISE: 10.0, GONE: 11.9, SMOKE: 10.4,
    FLASH: 14.0, DIVE0: 14.6, PASS: 15.7, PASS_END: 18.4, LAP_END: 21.8,
    FLAP: 22.4, GUST: 23.2, DESC: 24.0, LAND: 25.4,
    CALL: 26.8, CALL_END: 29.4, HALO: 27.0, FOLD: 29.6, LOOK: 30.8,
    FRAME: 31.4, FLAP2: 32.0, END: 33.4
  };
  const MOLT_COL = [0.4, -9.2];          // base da coluna de fogo (tiles a partir do centro)
  let moltresFloorCache = null, moltresSky = null, moltresVolC = null, moltresHaloC = null;
  const moltresPilC = [];

  const moltBump = (t, t0, amp, tau) => (t >= t0 ? amp * Math.exp(-(t - t0) / tau) : 0);
  function moltresT() {
    if (!intro || intro.dex !== MOLTRES) return MOLTRES_T.END + 5;
    if (!intro.done) return intro.t;
    return MOLTRES_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  function moltCall(t) {
    const M = MOLTRES_T;
    if (t < M.CALL) return 0;
    return mewSmooth((t - M.CALL) / 0.5) * (1 - mewSmooth((t - M.CALL_END) / 1.6));
  }
  /** Vento: 0..1 (cresce, sopra o tempo todo, perde força depois do pouso). */
  function moltWindI(t) {
    const M = MOLTRES_T;
    let I = mewSmooth(t / 3.2) * (0.86 + 0.1 * Math.sin(t * 1.9) + 0.05 * Math.sin(t * 4.7));
    if (t > M.LAND) I *= lerp(1, 0.5, mewSmooth((t - M.LAND) / 2));
    if (t > M.FRAME) I *= lerp(1, 0.55, mewSmooth((t - M.FRAME) / 1.5));
    return I;
  }
  function moltresFlashV(t) {
    const M = MOLTRES_T;
    let f = 0;
    if (t >= M.FLASH) f = Math.max(f, Math.exp(-(t - M.FLASH) * 2.3) * (0.7 + 0.3 * Math.sin((t - M.FLASH) * 22)));
    f = Math.max(f, moltBump(t, M.COL, 0.85, 0.55), moltBump(t, M.LAND, 0.6, 0.35), moltBump(t, M.CALL, 0.55, 0.5));
    return f;
  }
  function moltSegA(t, g) {
    const M = MOLTRES_T, t0 = M.CRK0 + g * M.CRK_STEP;
    if (t < t0) return 0;
    let v = mewSmooth((t - t0) / 0.32) * (0.8 + 0.2 * Math.sin(t * 3.1 + g)) + moltBump(t, t0, 0.55, 0.45);
    v += moltBump(t, M.COL, 0.2, 1.5) + moltBump(t, M.LAND, 0.35, 1.2) + 0.45 * moltCall(t);
    if (t > M.FRAME) v *= lerp(1, 0.4, mewSmooth((t - M.FRAME) / (M.END - M.FRAME)));
    if (t > M.END) v = lerp(v, v * 0.4 / 0.4, 1);
    return hoohCl(v, 0, 1.25);
  }
  function moltAmb(t) {
    const M = MOLTRES_T;
    let a = 0.1 * mewSmooth(t / 2) + 0.2 * mewSmooth((t - M.CRK0) / 5);
    a += moltBump(t, M.BEAT0, 0.25, 0.5) + moltBump(t, M.BEAT1, 0.32, 0.5) + moltBump(t, M.COL, 0.3, 1.4) +
      moltBump(t, M.FLASH, 0.35, 0.9) + moltBump(t, M.GUST, 0.6, 1.2) + moltBump(t, M.LAND, 0.8, 1.4) + 0.4 * moltCall(t);
    if (t > M.FRAME) a *= lerp(1, 0.42, mewSmooth((t - M.FRAME) / (M.END - M.FRAME)));
    return hoohCl(a, 0, 1.2);
  }
  function moltCore(t) {
    const M = MOLTRES_T;
    let a = 0.8 * mewSmooth((t - M.CENTER) / 0.9) + moltBump(t, M.LAND, 0.9, 1.5) + 0.35 * moltCall(t);
    if (t > M.FRAME) a *= lerp(1, 0.4, mewSmooth((t - M.FRAME) / (M.END - M.FRAME)));
    return hoohCl(a, 0, 1.2);
  }
  /** Quanto as chamas das rachaduras estão deitadas para fora (a rajada das asas). */
  function moltLean(t) {
    const M = MOLTRES_T;
    if (t < M.GUST) return 0;
    return mewSmooth((t - M.GUST) / 0.25) * (1 - mewSmooth((t - M.GUST - 0.9) / 1.5));
  }
  /** Luz laranja que bate nos pilares e no jogador (coluna, clarão, pouso, chamado). */
  function moltWarm(t) {
    const M = MOLTRES_T;
    let w = 0;
    if (t >= M.COL && t < M.COL_END + 1.5) w = Math.max(w, 0.95 * mewSmooth((t - M.COL) / 0.4) * (1 - mewSmooth((t - (M.COL_END - 1.2)) / 2.4)));
    w = Math.max(w, moltBump(t, M.FLASH, 0.6, 0.7), moltBump(t, M.LAND, 0.7, 0.8), 0.6 * moltCall(t));
    return w;
  }

  /** Posição do Moltres (tiles do centro): sx,sy na tela, gx,gy no chão, z altitude, sc escala, vis 0..1, dir, anim, spd. */
  function moltresPose(t) {
    const M = MOLTRES_T, ts = tile();
    const o = { sx: 0, sy: 0, gx: 0, gy: 0, z: 0, sc: 1, vis: 0, dir: 0, anim: 'Idle', spd: 1, col: false, flying: false };
    const e3 = u => u * u * (3 - 2 * u);
    if (t < M.SIL) return o;
    if (t < M.GONE) {
      // silhueta dentro da coluna: de frente, asas abertas; depois de costas, subindo
      const bx = MOLT_COL[0] * ts, by = MOLT_COL[1] * ts;
      o.col = true; o.flying = true; o.anim = 'Charge'; o.spd = 0.7;
      if (t < M.RISE) {
        const u = hoohCl((t - M.SIL) / (M.RISE - M.SIL), 0, 1);
        o.sx = bx; o.sy = by - ts * (2.2 + 1.2 * e3(u)); o.sc = 2.3; o.vis = mewSmooth((t - M.SIL) / 0.45); o.dir = 0;
      } else {
        const u = hoohCl((t - M.RISE) / (M.GONE - M.RISE), 0, 1);
        o.sx = bx + Math.sin(u * 5) * ts * 0.4; o.sy = lerp(by - ts * 3.4, by - ts * 27, Math.pow(u, 1.6));
        o.sc = lerp(2.3, 1.0, u); o.vis = 1 - mewSmooth((u - 0.78) / 0.22); o.dir = 4; o.spd = 1.1;
      }
      return o;
    }
    if (t < M.DIVE0 || t >= M.LAND) return o;
    o.flying = true; o.vis = 1;
    let gx, gy, z, sc;
    if (t < M.PASS) {
      const u = (t - M.DIVE0) / (M.PASS - M.DIVE0), e = Math.pow(u, 1.5);
      gx = lerp(-5 * ts, -12.2 * ts, e); gy = lerp(-6 * ts, -0.9 * ts, e); z = lerp(520, 46, e); sc = lerp(1.25, 0.95, e) * 1.5;
      o.anim = 'Charge'; o.spd = 1.3; o.vis = mewSmooth((t - M.DIVE0) / 0.2);
    } else if (t < M.PASS_END) {
      const u = (t - M.PASS) / (M.PASS_END - M.PASS);
      gx = lerp(-12.2 * ts, 12.6 * ts, u); gy = -0.9 * ts + 0.4 * ts * Math.sin(u * Math.PI); z = 46 + 16 * Math.sin(u * Math.PI); sc = (0.95 + 0.2 * Math.sin(u * Math.PI)) * 1.5;
      o.anim = 'Charge'; o.spd = 0.9;
    } else if (t < M.LAP_END) {
      const u = (t - M.PASS_END) / (M.LAP_END - M.PASS_END), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65, th = -TAU * 1.15 * e;
      const k = Math.pow(1 - e, 1.1);
      gx = 12.6 * ts * k * Math.cos(th);
      gy = lerp(-0.9 * ts, 0, e) + 5.8 * ts * k * Math.sin(th);
      z = lerp(46, 200, Math.pow(e, 0.8)) + 8 * Math.sin(u * 9);
      sc = lerp(1.0, 1.15, e) * 1.5;
      o.anim = 'Idle'; o.spd = 1.15;
    } else {
      const d = hoohCl((t - M.DESC) / (M.LAND - M.DESC), 0, 1), e = e3(d);
      gx = 3 * Math.sin(t * 1.7) * (1 - e); gy = 0;
      z = lerp(200, 0, e) + (1 - e) * 8 * Math.sin(t * 2.2);
      sc = lerp(1.15 * 1.5, 1.35, e);
      o.anim = 'Idle'; o.spd = lerp(0.8, 1.6, e);
      if (t >= M.FLAP && t < M.DESC) o.anim = 'Charge';
    }
    o.gx = gx; o.gy = gy; o.z = z; o.sc = sc; o.sx = gx; o.sy = gy - z;
    if (t >= M.LAP_END) o.dir = 0;
    return o;
  }
  /** Direção do sprite pelo deslocamento na tela. */
  function moltresDirAng(t) {
    const M = MOLTRES_T;
    const a = moltresPose(Math.max(t - 0.06, M.SIL)), b = moltresPose(t + 0.06);
    return Math.atan2(b.sy - a.sy, b.sx - a.sx);
  }
  function moltresPoseWorld(tt) {
    const a = arenaOf();
    if (!a) return null;
    const p = moltresPose(tt), q = moltresPose(tt + 0.05);
    const f = tt > MOLTRES_T.LAND - 0.2 ? 0 : p.vis;
    return { x: a.x + p.sx, y: a.y + p.sy, vx: (q.sx - p.sx) / 0.05, vy: (q.sy - p.sy) / 0.05, span: ((bossEnt() || {}).bodyH || 52) * 0.95 * p.sc, vis: p.flying && !p.col ? f : 0, z: p.z };
  }

  function moltresOnce(key, mark, fn) {
    if (intro.t < mark || intro.fired[key]) return;
    intro.fired[key] = 1;
    if (!intro.seeked) fn();
  }

  function moltresSound(t) {
    const A = G.Audio, M = MOLTRES_T;
    if (!A || !A.moltresAir) return;
    if (t >= M.FRAME + 0.6) { A.moltresAir(-1, -1, 0); return; }
    const I = moltWindI(t);
    let rum = 0.002 + 0.017 * mewSmooth(t / 7.5), wind = 0.003 + 0.03 * I;
    if (t >= M.COL && t < M.COL_END) rum = 0.03;
    else if (t >= M.DIVE0 && t < M.LAP_END) rum = 0.011;
    else if (t >= M.LAND && t < M.CALL_END) rum = 0.022;
    else if (t >= M.CALL_END) rum = 0.008;
    A.moltresAir(wind, rum, 340 + 520 * I);
  }

  function updateMoltresIntro(dt, arena) {
    const M = MOLTRES_T, t = intro.t, ts = tile(), A = G.Audio;
    intro.mark = M;
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4; pl.cineAnim = 'Idle';
      pl.x = arena.x; pl.y = arena.y + ts * 6; pl.svx = 0; pl.svy = 0;
    }
    moltresSound(t);
    if (A) {
      moltresOnce('b0', M.BEAT0, () => { A.moltresBeat(0.55); if (G.Camera) G.Camera.kick(0.12); });
      moltresOnce('b1', M.BEAT1, () => { A.moltresBeat(0.85); if (G.Camera) G.Camera.kick(0.2); });
      for (let g = 0; g < 9; g++) moltresOnce('c' + g, M.CRK0 + g * M.CRK_STEP, () => { A.moltresCrack(g / 8); if (G.Camera) G.Camera.kick(0.05 + g * 0.012); });
      moltresOnce('center', M.CENTER, () => { A.moltresBeat(1.1); if (G.Camera) G.Camera.kick(0.35); });
      moltresOnce('erupt', M.COL, () => { A.moltresErupt(); if (G.Camera) G.Camera.kick(0.9); });
      moltresOnce('cry1', M.RISE + 0.3, () => A.moltresScreech(0.55));
      moltresOnce('roll', M.FLASH, () => { A.moltresRoll(); if (G.Camera) G.Camera.kick(0.5); });
      moltresOnce('cry2', M.DIVE0 - 0.25, () => A.moltresScreech(0.1));
      moltresOnce('pass', M.PASS - 0.35, () => { A.moltresPass(); if (G.Camera) G.Camera.kick(0.35); });
      for (let k = 0; M.PASS_END + k * 0.64 < M.DESC; k++) {
        const tm = M.PASS_END + k * 0.64;
        moltresOnce('fl' + k, tm, () => A.moltresFlap(hoohCl(0.3 + (tm - M.PASS_END) / 6, 0.3, 0.8)));
      }
      moltresOnce('big0', M.FLAP, () => { A.moltresFlap(1); if (G.Camera) G.Camera.kick(0.3); });
      moltresOnce('gust', M.GUST, () => { A.moltresGust(); A.moltresFlap(1); if (G.Camera) G.Camera.kick(0.7); });
      moltresOnce('d0', M.DESC + 0.1, () => A.moltresFlap(0.8));
      moltresOnce('d1', M.DESC + 0.7, () => A.moltresFlap(0.7));
      moltresOnce('land', M.LAND, () => {
        A.moltresLand();
        if (G.Camera) G.Camera.kick(0.85);
        const e1 = bossEnt();
        if (G.FX && e1) {
          G.FX.burst(arena.x, arena.y - 3, '#ffb347', 18, 140);
          G.FX.burst(arena.x, arena.y - 2, '#ff6a20', 10, 80);
          G.FX.ring(arena.x, arena.y, 0, 78, '#ffc060', 0.45, 3);
        }
      });
      moltresOnce('call', M.CALL, () => { A.moltresCall(); if (G.Camera) G.Camera.kick(0.8); });
      moltresOnce('halo', M.HALO, () => A.moltresHalo());
      moltresOnce('f2', M.FLAP2, () => { A.moltresFlap(0.9); if (G.Camera) G.Camera.kick(0.3); });
    }
    if (G.Camera && t >= M.CALL && t < M.CALL + 2.4) G.Camera.kick(dt * 0.8);
    moltresOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Moltres, la Llama de la Isla, te desafía!', 2.4, true); });
    if (!G.Spawner) intro.fired.say = 1;

    // Moltres: voa invisível (é desenhado em drawAir) até pousar; depois é o sprite normal
    const e = bossEnt();
    const pose = moltresPose(t);
    if (e) {
      if (intro.baseScale == null && e.anim) intro.baseScale = e.anim.scale;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.touchCd = 0.6;
      e.jumpLift = 0;
      const landed = t >= M.LAND;
      e.cineHide = !landed;
      e.x = arena.x + (landed ? 0 : pose.gx);
      e.y = arena.y + (landed ? 0 : pose.gy);
      const ang = pose.flying ? moltresDirAng(t) : Math.PI / 2;
      if (!landed) {
        e.anim.once = false;
        e.anim.loop(pose.anim, pose.spd);
        e.anim.dir = pose.col ? pose.dir : (t >= M.LAP_END ? 0 : G.Sprites.dirFromAngle(ang));
      } else if (t < M.CALL) { e.anim.once = false; e.anim.loop('Idle', 0.35); e.anim.dir = 0; }
      else if (t < M.FOLD) {
        e.anim.dir = 0;
        moltresOnce('callAnim', M.CALL, () => { e.anim.loop('Idle', 0.3); e.anim.play('Attack', { speed: 0.3 }); });
      } else if (t < M.FLAP2) { e.anim.once = false; e.anim.loop('Idle', 0.25); e.anim.dir = 0; }
      else { e.anim.once = false; e.anim.loop('Charge', 0.35); e.anim.dir = 0; }
      if (intro.baseScale != null) e.anim.scale = intro.baseScale * (landed ? lerp(1.35, 1, mewSmooth((t - M.FRAME) / (M.END - M.FRAME))) : 1);
      e.anim.update(dt);
      const ig = mewSmooth((t - M.LAND) / 0.7);
      const cg = moltCall(t);
      // inclina o corpo para a frente quando recolhe as asas e fixa o olhar
      const lean = mewSmooth((t - M.FOLD) / 1.4) * (1 - mewSmooth((t - M.FLAP2) / 0.3)) * 0.07;
      e.cineXform = { rot: lean, alpha: 1, ground: e.y, shade: 0, core: 1, rim: landed ? (0.35 + 0.35 * cg) * ig : 0 };
    }
    if (G.Camera) {
      const goal = moltresCam(t, arena, pl, pose);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
      if (intro.baseScale != null) e.anim.scale = intro.baseScale;
      if (authority()) e.moltCd = 1.35;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.moltresAir) A.moltresAir(-1, -1, 0);
  }

  function moltresCam(t, arena, pl, p) {
    const ts = tile(), M = MOLTRES_T;
    const px = pl ? pl.x : arena.x, py = pl ? pl.y : arena.y + ts * 6;
    if (t < M.CRK0) return { x: arena.x, y: arena.y - ts * 0.9, z: 0.82, k: 1.2 };
    if (t < M.COL - 0.6) return { x: arena.x, y: arena.y - ts * 0.7, z: lerp(0.82, 0.9, mewSmooth((t - M.CRK0) / (M.COL - M.CRK0))), k: 1.2 };
    if (t < M.DIVE0 - 1.4) return { x: arena.x, y: arena.y - ts * 7.0, z: 0.72, k: 1.6 };
    if (t < M.PASS) return { x: arena.x - ts * 1.5, y: arena.y - ts * 4.0, z: 0.76, k: 1.8 };
    if (t < M.PASS_END) return { x: arena.x + p.gx * 0.3, y: arena.y - ts * 3.0, z: 0.78, k: 1.6 };
    if (t < M.LAP_END) return { x: arena.x, y: arena.y - ts * 3.0, z: 0.8, k: 1.3 };
    if (t < M.DESC) return { x: arena.x, y: arena.y - ts * 3.6, z: 0.82, k: 1.3 };
    if (t < M.LAND) { const u = mewSmooth((t - M.DESC) / (M.LAND - M.DESC)); return { x: arena.x, y: arena.y - ts * lerp(3.6, 1.6, u), z: lerp(0.82, 0.98, u), k: 1.7 }; }
    if (t < M.CALL) return { x: arena.x, y: arena.y - ts * 1.6, z: 1.02, k: 2.0 };
    if (t < M.CALL_END) { const u = mewSmooth((t - M.CALL) / 1.2); return { x: arena.x, y: arena.y - ts * lerp(1.6, 2.4, u), z: lerp(1.02, 1.12, u), k: 1.3 }; }
    if (t < M.FRAME) return { x: arena.x, y: arena.y - ts * 1.8, z: lerp(1.12, 1.05, mewSmooth((t - M.CALL_END) / 2)), k: 1.4 };
    const u = mewSmooth((t - M.FRAME) / Math.max(0.2, M.END - M.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y - ts * 1.8, (arena.y + py) / 2, u), z: lerp(1.05, 1, u), k: 2.0 };
  }

  function moltresFloorOf() {
    if (!moltresFloorCache || moltresFloorCache.ts !== tile()) moltresFloorCache = G.MoltresFX.makeFloor(tile(), moltresCell, moltresBridge);
    return moltresFloorCache;
  }

  function drawMoltresFloor(ctx) {
    if (!intro || intro.dex !== MOLTRES || !G.MoltresFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const FX = G.MoltresFX, M = MOLTRES_T, ts = tile();
    const t = moltresT(), now = performance.now() / 1000;
    const F = moltresFloorOf();
    const ax = arena.x, ay = arena.y;
    if (!moltresVolC) moltresVolC = FX.makeVolcano(ts);
    const call = moltCall(t);
    ctx.save();
    // fundo: planície de cinza escura em volta da ilha (esconde o mapa de fora e dá céu ao vulcão)
    FX.drawBackdrop(ctx, ax, ay, ts, now, 0.7 + 0.5 * call);
    // vulcão ao fundo (some atrás do paredão)
    FX.drawVolcano(ctx, moltresVolC, ax, ay, ts, 1, 0.45 + 0.4 * mewSmooth((t - M.COL) / 1.5) * (1 - 0.4 * mewSmooth((t - M.COL_END) / 2)) + 0.6 * call, now);
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawLava(ctx, F, ax, ay, now, hoohCl(0.65 + 0.25 * mewSmooth(t / 6) + 0.3 * call, 0, 1));
    // sombra do voo
    if (!intro.done && t >= M.DIVE0 && t < M.LAND) {
      const p = moltresPose(t);
      if (p.vis > 0.02 && p.flying && !p.col) {
        const gx = ax + p.gx, gy = ay + p.gy;
        const k = 1 / (1 + p.z / 160), rs = 34 * p.sc * (1 + p.z / 700);
        ctx.globalAlpha = 0.34 * p.vis * k;
        ctx.fillStyle = '#080404';
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 1.7, rs * 0.6, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.18 * p.vis * k;
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 2.5, rs * 0.9, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // rachaduras
    const sa = [];
    for (let g = 0; g < 9; g++) sa.push(moltSegA(t, g));
    FX.drawSegs(ctx, F, ax, ay, sa, now);
    const ring = [];
    if (t >= M.LAND) {
      const rr = (t - M.LAND) * ts * 8.5, maxR = ts * 6.0;
      if (rr < maxR + ts) ring.push({ r: rr, w: ts * 0.95, a: Math.max(0, 1.25 * (1 - Math.pow(rr / maxR, 2))) * mewSmooth((t - M.LAND) / 0.05) });
      const r2 = (t - M.LAND - 0.32) * ts * 8.5;
      if (r2 > 4 && r2 < maxR) ring.push({ r: r2, w: ts * 0.8, a: 0.5 * Math.max(0, 1 - Math.pow(r2 / maxR, 2)) });
    }
    FX.drawCracks(ctx, F, ax, ay, { ambA: moltAmb(t), ambR: 0, coreA: moltCore(t), coreR: 0, ring });
    // chamas nas rachaduras
    const ambA = moltAmb(t), lean = moltLean(t);
    const frac = hoohCl(0.1 + 0.5 * mewSmooth((t - M.COL) / 3) + 0.45 * lean + (t >= M.LAND ? 0.25 : 0), 0, 1);
    const fall = t > M.FRAME ? lerp(1, 0.35, mewSmooth((t - M.FRAME) / (M.END - M.FRAME))) : 1;
    FX.drawFlames(ctx, F, ax, ay, {
      now, scale: (1 + 0.9 * lean + 0.5 * call) * fall, lean: lean * 6,
      k(sp, i) {
        const id = sp[2];
        let k = 0;
        if (id < 9) k = hoohCl(sa[id] - 0.3, 0, 1) * 0.9;
        else if (FX.hash(i, 3, 161) < frac) k = hoohCl(ambA * 1.1 - 0.12, 0, 1) * 0.75;
        if (ring.length) {
          const rr = Math.hypot(sp[0], sp[1]);
          for (const rg of ring) k = Math.max(k, rg.a * Math.max(0, 1 - Math.abs(rr - rg.r) / (ts * 1.1)));
        }
        return k * fall;
      }
    });
    FX.drawEmbers(ctx, F, ax, ay, hoohCl(0.16 + 0.55 * mewSmooth((t - M.COL) / 2.5) + 0.25 * mewSmooth((t - M.LAND) / 1), 0, 1) * fall, now, ts);
    // luz da lava iluminando em volta de Moltres
    const e = bossEnt();
    if (e && !intro.done && t >= M.LAND) FX.glow(ctx, e.x, e.y, ts * 2.8, ts * 1.2, 0.5 * mewSmooth((t - M.LAND) / 1) * (1 - 0.45 * mewSmooth((t - M.FRAME) / 1.5)), 'rgba(255,170,70,0.85)', 'rgba(235,70,20,0.26)');
    // auréola de fumaça iluminada por trás (atrás do Moltres)
    if (t >= M.HALO - 0.4 && t < M.FRAME + 2.5) {
      if (!moltresHaloC) moltresHaloC = FX.makeHalo(ts);
      const k = mewSmooth((t - M.HALO) / 1.6) * (1 - mewSmooth((t - (M.CALL_END + 0.4)) / (M.FRAME + 2.2 - M.CALL_END)));
      FX.drawHalo(ctx, moltresHaloC, ax, ay - ts * 3.1, k, now, 1 + 0.12 * mewSmooth((t - M.CALL) / 2));
    }
    ctx.restore();
  }

  function drawMoltresAir(ctx) {
    if (!intro || intro.done || intro.dex !== MOLTRES) return;
    const arena = arenaOf();
    if (!arena || !G.MoltresFX) return;
    const FX = G.MoltresFX, M = MOLTRES_T, t = intro.t, ts = tile(), now = performance.now() / 1000;
    const ax = arena.x, ay = arena.y;
    const e = bossEnt();
    const lowFx = !!(G.Settings && G.Settings.fx === 0);
    const I = moltWindI(t);
    ctx.save();
    // coluna de fogo atrás da arena
    const colK = t >= M.COL && t < M.COL_END + 0.5 ? mewSmooth((t - M.COL) / 0.45) : 0;
    const colFade = 1 - mewSmooth((t - (M.COL_END - 1.7)) / 1.9);
    const cx = ax + MOLT_COL[0] * ts, cby = ay + MOLT_COL[1] * ts;
    if (colK > 0.02 && colFade > 0.02) {
      const wid = ts * 2.1 * (1 - 0.45 * mewSmooth((t - (M.COL + 1.6)) / 2.2));
      // clarão da base e luz sobre as pedras do norte
      FX.glow(ctx, cx, cby, ts * 7.5, ts * 3.4, 0.8 * colK * colFade, 'rgba(255,214,130,0.95)', 'rgba(255,100,28,0.3)');
      FX.glow(ctx, ax, ay - ts * 4.8, ts * 10, ts * 5, 0.38 * colK * colFade * (0.85 + 0.15 * Math.sin(now * 9)), 'rgba(255,170,80,0.7)', 'rgba(220,70,20,0.22)');
      FX.drawColumn(ctx, cx, cby, wid, ts * 30, colK, colFade, now, 3);
      // faíscas que sobem
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nsp = lowFx ? 40 : 90;
      for (let i = 0; i < nsp; i++) {
        const ph = ((t - M.COL) * (0.5 + FX.hash(i, 1, 220) * 0.7) + FX.hash(i, 2, 220)) % 1;
        const sx0 = cx + (FX.hash(i, 3, 220) - 0.5) * wid * 2.4 + Math.sin(now * 2 + i) * 6;
        const sy0 = cby - ph * ts * (6 + FX.hash(i, 4, 220) * 18);
        FX.cell(ctx, sx0, sy0, ph < 0.4 ? '#ffe08a' : '#ff8a2a', (1 - ph) * colFade * colK, FX.hash(i, 5, 220) < 0.18 ? 2 : 1);
      }
      ctx.restore();
    }
    // silhueta na coluna (escura, com borda de brasa); o fogo da frente por cima, translúcido
    if (e && e.anim && t >= M.SIL && t < M.GONE) {
      const p = moltresPose(t);
      if (p.vis > 0.02) {
        const sc0 = intro.baseScale == null ? e.anim.scale : intro.baseScale;
        const x = ax + p.sx, y = ay + p.sy;
        e.anim.scale = sc0 * p.sc;
        e.anim.dir = p.dir;
        ctx.save();
        ctx.globalAlpha = p.vis;
        ctx.filter = 'brightness(0.04) drop-shadow(0 0 2px rgba(255,150,60,0.95))';
        e.anim.draw(ctx, x, y, { alpha: 1 });
        ctx.filter = 'none';
        ctx.restore();
        e.anim.scale = sc0;
        if (colK > 0.02 && colFade > 0.02) FX.drawColumn(ctx, cx, cby, ts * 2.1 * 0.9, ts * 30, colK, colFade * 0.2, now + 0.3, 9);
      }
    }
    // cinza ao vento
    const arenaR = ts * 11;
    const pt = intro.t;
    const gustAge = pt - M.GUST;
    FX.drawAsh(ctx, ax, ay, ts, {
      s: ts * 6.5 * pt, I: I * (t >= M.DIVE0 ? 1 : 0.85), t: pt, now, glow: 0.4 + 0.8 * mewSmooth((t - M.COL) / 2),
      push(x, y, i) {
        let dx = 0, dy = 0;
        const rx = x - ax, ry = y - ay;
        // voo rasante: a corrente de ar empurra a cinza para longe da trilha
        if (pt > M.PASS - 0.5 && pt < M.PASS_END + 4) {
          const u = (rx / ts + 12.2) / 24.8;
          if (u > -0.05 && u < 1.05) {
            const tp = M.PASS + hoohCl(u, 0, 1) * (M.PASS_END - M.PASS), age = pt - tp;
            if (age > -0.3 && age < 3.2) {
              const lane = ry - (-0.9 * ts - 40);
              const fall = Math.exp(-(lane / (3.2 * ts)) * (lane / (3.2 * ts)));
              const amp = mewSmooth((age + 0.3) / 0.4) * Math.exp(-Math.max(0, age) * 0.9) * fall;
              dy += Math.sign(lane || 1) * 90 * amp; dx += 60 * amp;
            }
          }
        }
        // rajada das asas: sopra tudo para fora do centro
        if (gustAge > 0) {
          const d = Math.hypot(rx, ry) || 1;
          const k = (1 - Math.exp(-gustAge * 1.7)) * Math.exp(-gustAge * 0.45) * (1 - Math.min(1, d / (ts * 16)) * 0.6);
          dx += rx / d * 190 * k; dy += ry / d * 120 * k;
        }
        return dx || dy ? [dx, dy] : null;
      }
    });
    // rastro nas pontas das asas e brasas penduradas
    const posAt = tt => moltresPoseWorld(tt);
    if (t >= M.DIVE0) {
      FX.drawWingTrail(ctx, posAt, t, 2.0, 1 - mewSmooth((t - (M.LAP_END - 0.5)) / 1.2), lowFx);
      FX.drawHangEmbers(ctx, posAt, t, M.DIVE0, M.LAP_END, now);
    }
    // Moltres em voo (por cima de tudo)
    if (e && e.anim && t >= M.DIVE0 && t < M.LAND) {
      const p = moltresPose(t);
      if (p.vis > 0.02) {
        const sc0 = intro.baseScale == null ? e.anim.scale : intro.baseScale;
        const x = ax + p.sx, y = ay + p.sy;
        e.anim.scale = sc0 * p.sc;
        const bh = (e.bodyH || 52) * p.sc;
        ctx.save();
        ctx.globalAlpha = p.vis;
        e.anim.draw(ctx, x, y, { alpha: 1 });
        // brasa nas pontas das asas e calor em volta
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = p.vis * 0.22;
        e.anim.draw(ctx, x, y, { alpha: 1 });
        ctx.restore();
        e.anim.scale = sc0;
        FX.glow(ctx, x, y - bh * 0.5, bh * 1.6, bh * 0.9, 0.4 * p.vis, 'rgba(255,196,100,0.8)', 'rgba(255,90,20,0.22)');
      }
    }
    // pouso e chamado: o plumagem se acende por inteiro e brasas saltam em volta
    if (e && t >= M.LAND) {
      const bh = e.bodyH || 52;
      const ig = mewSmooth((t - M.LAND) / 0.7), cg = moltCall(t);
      const fade = 1 - mewSmooth((t - M.FRAME) / 1.6);
      if (e.anim && ig > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = ig * (0.2 + 0.2 * cg) * fade;
        e.anim.draw(ctx, e.x, e.y, { alpha: 1 });
        ctx.restore();
      }
      FX.drawHeatWaves(ctx, e.x, e.y, bh, now, ig * 0.8 * fade);
      FX.glow(ctx, e.x, e.y - bh * 0.55, bh * 1.8, bh * 1.2, (0.12 + 0.2 * cg + moltBump(t, M.LAND, 0.3, 0.6)) * fade, 'rgba(255,214,130,0.8)', 'rgba(255,100,28,0.22)');
      // brasas que saltam na batida das patas e ao redor
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nb = lowFx ? 18 : 44;
      for (let i = 0; i < nb; i++) {
        const age = t - M.LAND - FX.hash(i, 1, 230) * 0.5;
        if (age < 0 || age > 2.4) continue;
        const a0 = FX.hash(i, 2, 230) * TAU, sp = 22 + FX.hash(i, 3, 230) * 55;
        const px = e.x + Math.cos(a0) * sp * age * (1 - age * 0.2), py = e.y - 4 + Math.sin(a0) * sp * age * 0.35 - (age * 48 - age * age * 40);
        FX.cell(ctx, px, py, age < 0.5 ? '#fff0a8' : age < 1.3 ? '#ffb03a' : '#ff5a1a', Math.max(0, 1 - age / 2.4) * 0.95 * fade, FX.hash(i, 4, 230) < 0.2 ? 2 : 1);
      }
      ctx.restore();
    }
    // sopro das asas na rajada: onda de calor no chão em volta do centro
    if (gustAge > 0 && gustAge < 1.4) {
      const r = gustAge * ts * 9;
      const a = (1 - gustAge / 1.4) * 0.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const n = Math.ceil(TAU * r / (FX_PX * 3));
      for (let i = 0; i < n; i++) {
        const an = i / n * TAU;
        FX.cell(ctx, ax + Math.cos(an) * r, ay + Math.sin(an) * r * 0.78, FX.hash(i, 1, 240) < 0.3 ? '#fff0b0' : '#ff9a3a', a * (0.5 + 0.5 * FX.hash(i, 2, 240)), 2);
      }
      ctx.restore();
    }
    void arenaR;
    ctx.restore();
  }
  const FX_PX = 2;

  /** Pilares de basalto: ordenados por y junto com os personagens. */
  function moltresDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'moltres' || !G.MoltresFX) return [];
    if (a._moltDraw) return a._moltDraw;
    const ts = tile();
    a._moltDraw = MOLTRES_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      if (!moltresPilC[i]) moltresPilC[i] = G.MoltresFX.makePillar(i + 3, ts);
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = performance.now() / 1000, t = moltresT();
          const am = hoohCl(0.38 + 0.4 * moltAmb(t), 0, 1);
          G.MoltresFX.drawPillar(ctx, moltresPilC[i], cx, cy + ts * 0.05, { ember: am, warm: moltWarm(t), now });
        }
      };
    });
    return a._moltDraw;
  }

  function drawMoltresOverlay(ctx, w, h) {
    if (!intro || intro.dex !== MOLTRES || !G.MoltresFX) return;
    const FX = G.MoltresFX, M = MOLTRES_T, t = intro.t;
    if (!moltresSky) moltresSky = FX.makeSky();
    // fumaça: pesa no alto da tela (o céu); no centro a arena segue legível
    let cover = 0.2 * mewSmooth(t / 3);
    if (t > M.SMOKE) cover = lerp(cover, 0.96, mewSmooth((t - M.SMOKE) / 2.6));
    if (t > M.DIVE0) cover = lerp(cover, 0.8, mewSmooth((t - M.DIVE0) / 2));
    if (t > M.LAP_END) cover = lerp(cover, 0.56, mewSmooth((t - M.LAP_END) / 3));
    if (t > M.CALL) cover = lerp(cover, 0.68, mewSmooth((t - M.CALL) / 1.0));
    if (t > M.CALL_END) cover = lerp(cover, 0.34, mewSmooth((t - M.CALL_END) / 2));
    if (t > M.FRAME) cover = lerp(cover, 0.08, mewSmooth((t - M.FRAME) / (M.END - M.FRAME)));
    let sd = 0.7;
    if (t > M.FRAME) sd *= 1 - mewSmooth((t - M.FRAME) / (M.END - 0.2 - M.FRAME));
    const call = moltCall(t), fl = moltresFlashV(t);
    let under = 0.15 + 0.5 * mewSmooth((t - M.COL) / 1.5) * (1 - 0.4 * mewSmooth((t - M.COL_END) / 2));
    under = Math.max(under, 0.4 * mewSmooth((t - M.LAND) / 1.5), 0.95 * call);
    FX.drawSmoke(ctx, moltresSky, w, h, { t, cover, dark: sd, under, flash: Math.min(1, fl * 0.9), spd: t < M.COL ? 1.3 : 0.8, vig: 0.5 * (1 - mewSmooth((t - M.FRAME) / 1.5)) });
    // sombra geral: noite de cratera
    let dark = 0.34 + 0.16 * mewSmooth(t / 6);
    dark = lerp(dark, 0.42, mewSmooth((t - M.COL) / 0.8) * (1 - mewSmooth((t - M.COL_END) / 1.5)));
    if (t > M.SMOKE) dark = lerp(dark, 0.6, mewSmooth((t - M.SMOKE) / 2));
    if (t > M.DIVE0) dark = lerp(dark, 0.48, mewSmooth((t - M.DIVE0 - 1) / 2));
    if (t > M.LAND) dark = lerp(dark, 0.34, mewSmooth((t - M.LAND) / 1.4));
    if (t > M.CALL) dark = lerp(dark, 0.28, call);
    if (t > M.FRAME) dark = lerp(dark, 0.22, mewSmooth((t - M.FRAME) / (M.END - M.FRAME)));
    FX.drawGrade(ctx, w, h, { dark, heat: 0.4 * (1 - mewSmooth((t - M.FRAME) / 1.4)), flash: Math.min(0.5, fl * 0.34), fc: t >= M.FLASH && t < M.FLASH + 1.2 ? '255,64,30' : '255,176,96' });
  }

  /* ====================== ARTICUNO ======================
   * "A Chegada da Nevasca". Dia claro no cume: vento leve, nuvens atrás dos picos. O vento cresce e leva
   * poeira e folhas secas sempre na mesma direção; o céu escurece e os picos somem. Primeiros flocos,
   * depois a nevasca em faixas inclinadas (três profundidades) e redemoinhos rente ao chão. A neve se
   * acumula pelas frestas e atrás das rochas, o marrom vira cinza-azul e surgem películas de gelo. Um
   * clarão azul nas nuvens e uma silhueta distante, de asas abertas; Articuno desce em círculos, cada
   * batida de asa varre o campo de neve. Abre as asas: a onda de frio corre do centro à borda e congela
   * as rachaduras e as poças; cristais nascem, alguns voam girando. A nevasca chega ao auge e esconde
   * a ave; ela grita, o vento afasta a neve do centro e os cristais ficam suspensos e brilhando.
   * Última batida, pouso suave: rajada circular de neve, os cristais caem e se fincam no gelo em volta.
   * Ele inclina a cabeça, recolhe as asas e encara o jogador; começa a música. Tudo sai de intro.t
   * (debugSeek funciona). */
  const ARTIC_T = {
    WIND: 0.5, LEAF: 1.0, DARK: 5.0, COLD0: 6.0, FLAKE: 6.4, SNOW0: 7.4, WHIRL0: 10.0, STORM: 10.6, FILM0: 11.5,
    FLASH: 15.6, SIL: 16.0, CIRC: 18.2, BEAT0: 21.9, HOVER: 24.0, OPEN: 26.4,
    ICE0: 26.7, ICE1: 30.0, PEAK: 29.2, CRYS: 30.6, CALL: 32.0, CALL_END: 34.4,
    DESC: 34.6, LAND: 36.0, LOOK: 37.2, FRAME: 38.0, FLAP2: 38.6, END: 40.0
  };
  const ARTIC_BEATS = [21.9, 23.0, 24.1, 25.2, 34.8];
  /** Redemoinhos [tile x, tile y, t0, duração]. */
  const ARTIC_WHIRLS = [
    [-4.5, 3.5, 10.0, 3.4], [3.8, 1.2, 11.4, 3.6], [-1.5, -4.2, 12.8, 3.2], [6.0, 6.5, 13.4, 3.6], [-8.0, -1.0, 15.0, 3.4],
    [2.0, 5.0, 17.2, 3.6], [-3.0, 0.5, 19.5, 3.6], [5.2, -4.5, 21.2, 3.4], [-6.5, 6.0, 23.5, 3.4], [0.8, -2.2, 25.5, 3.2],
    [-9.0, 3.0, 28.0, 3.6], [7.5, 1.0, 29.8, 3.4], [-2.5, 6.8, 31.0, 3.4], [4.0, -6.5, 33.0, 3.4]
  ];
  const ARTIC_BIG = 12;
  let articFloorCache = null, articSTab = null, articBackReady = false;
  const articRockC = [], articBigC = [];
  const aS = u => mewSmooth(u);

  function articT() {
    if (!intro || intro.dex !== ARTICUNO) return ARTIC_T.END + 5;
    if (!intro.done) return intro.t;
    return ARTIC_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  /** Força do vento 0..~1,35 (brisa, sobe, tempestade, auge, alivia). */
  function articWindI(t) {
    const A = ARTIC_T;
    let I = 0.14 + 0.2 * aS((t - 0.5) / 4.5);
    I = lerp(I, 0.62, aS((t - A.DARK) / 2.4));
    I = lerp(I, 1.0, aS((t - A.STORM) / 2.5));
    I = lerp(I, 1.35, aS((t - A.PEAK) / 1.4));
    I = lerp(I, 0.8, aS((t - A.CALL) / 1.0));
    I = lerp(I, 0.55, aS((t - A.LAND) / 2));
    I = lerp(I, 0.42, aS((t - A.FRAME) / 1.6));
    return I * (0.95 + 0.05 * Math.sin(t * 1.7));
  }
  const articSpeed = t => (90 + 420 * articWindI(t)) * (1 + 0.22 * Math.sin(t * 0.83) + 0.12 * Math.sin(t * 2.1 + 1.3));
  /** Vento acumulado (px): posições de flocos, poeira e folhas saem daqui, para o debugSeek funcionar. */
  function articS(t) {
    if (!articSTab) {
      articSTab = new Float32Array(1201);
      for (let i = 1; i <= 1200; i++) articSTab[i] = articSTab[i - 1] + articSpeed((i - 0.5) * 0.05) * 0.05;
    }
    if (t >= 60) return articSTab[1200] + articSpeed(60) * (t - 60);
    const f = Math.max(0, t) / 0.05, i = f | 0;
    return lerp(articSTab[i], articSTab[Math.min(1200, i + 1)], f - i);
  }
  /** Densidade da neve que cai. */
  function articFlakeI(t) {
    const A = ARTIC_T;
    let f = 0.22 * aS((t - A.FLAKE) / 1.2);
    f = lerp(f, 0.7, aS((t - A.FLAKE - 1.6) / 3.0));
    f = lerp(f, 1.05, aS((t - A.STORM) / 2.6));
    f = lerp(f, 1.5, aS((t - A.PEAK) / 1.2));
    f = lerp(f, 1.0, aS((t - A.CALL) / 1.2));
    f = lerp(f, 0.78, aS((t - A.LAND) / 2));
    f = lerp(f, 0.52, aS((t - A.FRAME) / 1.6));
    if (t < A.FLAKE) f = 0;
    return f;
  }
  function articSnow(t) {
    const A = ARTIC_T;
    let s = 0.5 * aS((t - A.SNOW0) / (21 - A.SNOW0));
    for (const tb of ARTIC_BEATS) s += 0.034 * aS((t - tb) / 0.7);
    s += 0.06 * aS((t - A.OPEN) / 3) + 0.08 * aS((t - A.LAND) / 1.6);
    return hoohCl(s, 0, 0.93);
  }
  const articCold = t => aS((t - ARTIC_T.COLD0) / 9.5);
  const articFilm = t => 0.72 * aS((t - ARTIC_T.FILM0) / 6);
  const articIce = t => hoohCl((t - ARTIC_T.ICE0) / (ARTIC_T.ICE1 - ARTIC_T.ICE0), 0, 1);
  function articParams(t) { return { cold: articCold(t), snow: articSnow(t), film: articFilm(t), ice: articIce(t) }; }
  function articCover(t) {
    const A = ARTIC_T;
    let c = 0.97 * aS((t - 5.2) / 5);
    c = lerp(c, 0.8, aS((t - A.CALL) / 2));
    return lerp(c, 0.7, aS((t - A.FRAME) / 2));
  }
  const artBump = (t, t0, amp, tau) => (t >= t0 ? amp * Math.exp(-(t - t0) / tau) : 0);
  function articFlashV(t) {
    const A = ARTIC_T;
    let f = artBump(t, A.FLASH, 0.9, 0.5) * (0.75 + 0.25 * Math.sin((t - A.FLASH) * 20));
    f = Math.max(f, artBump(t, A.FLASH + 0.9, 0.35, 0.3), artBump(t, A.OPEN, 0.4, 0.35), artBump(t, A.CALL, 0.5, 0.45), artBump(t, A.LAND, 0.35, 0.3));
    return f;
  }
  /** Quanto o vento do grito afasta a neve do centro. */
  function articClearK(t) {
    const A = ARTIC_T;
    return aS((t - A.CALL) / 0.45) * (1 - aS((t - (A.CALL_END + 0.8)) / 1.6));
  }
  function articLeafK(t) {
    const snow = articSnow(t);
    return aS((t - ARTIC_T.LEAF) / 2.5) * (1 - aS(snow / 0.3)) * hoohCl(articWindI(t) * 1.6, 0, 1);
  }
  function articBeatBump(t) {
    let b = 0;
    for (const tb of ARTIC_BEATS) if (tb <= t && t < tb + 1.2) b += 9 * Math.exp(-(t - tb) * 4.5);
    return b;
  }

  /** Pose do Articuno (px a partir do centro): sx/sy na tela, gx/gy no chão, z altitude, sc escala, vis 0..1. */
  function articPose(t) {
    const A = ARTIC_T, ts = tile();
    const o = { sx: 0, sy: 0, gx: 0, gy: 0, z: 0, sc: 1, vis: 0, anim: 'Idle', spd: 1, flying: false, sil: false, face: false };
    if (t < A.SIL || t >= A.LAND) return o;
    o.flying = true;
    if (t < A.CIRC) {
      // silhueta distante, de asas abertas, cruzando o teto de nuvens
      const u = hoohCl((t - A.SIL) / (A.CIRC - A.SIL), 0, 1);
      o.sil = true; o.face = true; o.anim = 'Charge'; o.spd = 0.5;
      o.gx = lerp(-16 * ts, 3 * ts, u); o.gy = -9.4 * ts + Math.sin(u * 2.2) * ts * 0.4;
      o.z = 130 + 20 * Math.sin(u * 3);
      o.sc = (0.5 + 0.1 * u) * 1.3;
      o.vis = aS(u / 0.22) * (1 - aS((u - 0.8) / 0.2)) * 0.85;
    } else if (t < A.HOVER) {
      // círculos lentos, cada vez mais perto do centro e mais baixos
      const u = (t - A.CIRC) / (A.HOVER - A.CIRC), e = Math.pow(u, 0.95);
      const th = -2.7 + TAU * 1.6 * e, rho = lerp(14.5, 0, Math.pow(e, 1.1)) * ts;
      o.gx = Math.cos(th) * rho; o.gy = Math.sin(th) * rho * 0.5 - 0.3 * ts * e;
      o.z = lerp(260, 170, e);
      o.sc = lerp(0.6, 1.3, aS(u)) * (1 + 0.1 * Math.sin(th)) * 1.4;
      o.vis = aS((t - A.CIRC) / 0.9);
      o.anim = 'Idle'; o.spd = 0.5;
    } else if (t < A.DESC) {
      o.gx = 0; o.gy = -0.3 * ts;
      o.z = 170 + 5 * Math.sin(t * 1.6) + articBeatBump(t);
      o.sc = 1.3 * 1.4; o.vis = 1; o.face = true;
      if (t < A.OPEN) { o.anim = 'Idle'; o.spd = 0.55; }
      else if (t < A.CALL_END) { o.anim = 'Charge'; o.spd = 0.3; }
      else { o.anim = 'Idle'; o.spd = 0.55; }
    } else {
      const d = hoohCl((t - A.DESC) / (A.LAND - A.DESC), 0, 1), e = aS(d);
      o.gx = 0; o.gy = -0.3 * ts * (1 - e);
      o.z = lerp(170, 0, e) + (1 - e) * 5 * Math.sin(t * 2) + articBeatBump(t);
      o.sc = lerp(1.3 * 1.4, 1.35, e); o.vis = 1; o.face = true;
      o.anim = 'Idle'; o.spd = lerp(0.9, 1.5, e);
    }
    o.sx = o.gx; o.sy = o.gy - o.z;
    return o;
  }
  function articDirAng(t) {
    const A = ARTIC_T;
    const a = articPose(Math.max(t - 0.06, A.CIRC)), b = articPose(t + 0.06);
    return Math.atan2(b.sy - a.sy, b.sx - a.sx);
  }
  function articPoseWorld(tt) {
    const a = arenaOf();
    if (!a) return null;
    const p = articPose(tt);
    return { x: a.x + p.sx, y: a.y + p.sy, span: ((bossEnt() || {}).bodyH || 52) * 0.95 * p.sc, vis: p.flying ? p.vis : 0, z: p.z, gx: a.x + p.gx, gy: a.y + p.gy };
  }

  function articOnce(key, mark, fn) {
    if (intro.t < mark || intro.fired[key]) return;
    intro.fired[key] = 1;
    if (!intro.seeked) fn();
  }

  function articSound(t) {
    const A = G.Audio, T = ARTIC_T;
    if (!A || !A.articunoAir) return;
    if (t >= T.FRAME + 0.6) { A.articunoAir(-1, -1, 0); return; }
    const I = articWindI(t);
    const howl = 0.0004 + 0.0022 * aS((t - T.DARK) / 4) * (1 - 0.6 * aS((t - T.CALL) / 1));
    A.articunoAir(0.003 + 0.034 * I, howl, 300 + 620 * I);
  }

  /** Posição e base de cada rocha 2×2 (centro do bloco, linha de base no chão). */
  function articRockPos(i) {
    const a = arenaOf(), ts = tile(), p = ARTICUNO_PILLARS[i];
    const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
    return { cx, cy, baseY: cy + ts * 0.85 };
  }
  function articBigPos(i) {
    const a = arenaOf(), ts = tile();
    const an = i / ARTIC_BIG * TAU + 0.26 + (G.ArticunoFX.hash(i, 1, 400) - 0.5) * 0.18;
    const r = (10.45 + (G.ArticunoFX.hash(i, 2, 400) - 0.5) * 0.4) * ts;
    return { x: a.x + Math.cos(an) * r, y: a.y + Math.sin(an) * r, lift: 62 + 26 * G.ArticunoFX.hash(i, 3, 400), tf: ARTIC_T.LAND + 0.03 + (i % 6) * 0.07 };
  }
  /** Cristal grande i: sobe e fica suspenso (grito), cai e se finca no gelo (pouso). */
  function articBigState(i, t) {
    const A = ARTIC_T, P = articBigPos(i);
    const t0 = A.CRYS + i * 0.07;
    const u = aS((t - t0) / 1.4);
    let lift = u * P.lift + Math.sin(t * 1.6 + i) * 4 * u;
    let fall = -1;
    if (t > P.tf) {
      const d = hoohCl((t - P.tf) / 0.42, 0, 1);
      lift = P.lift * (1 - d * d) * (u > 0 ? 1 : 0);
      if (d >= 1) fall = t - P.tf - 0.42;
    }
    const pulse = 0.55 + 0.25 * Math.sin(t * 2.2 + i * 1.7);
    let glowv = u * (pulse + 0.5 * aS((t - A.CALL) / 0.5) * (1 - aS((t - A.CALL - 1.6) / 1.2)));
    if (fall >= 0) glowv = lerp(0.9, 0.22, aS(fall / 1.4)) + 0.08 * Math.sin(t * 2.4 + i);
    return { grow: u, lift: Math.max(0, lift), glow: glowv, fall };
  }

  function updateArticunoIntro(dt, arena) {
    const T = ARTIC_T, t = intro.t, ts = tile(), A = G.Audio;
    intro.mark = T;
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4; pl.cineAnim = 'Idle';
      pl.x = arena.x; pl.y = arena.y + ts * 6; pl.svx = 0; pl.svy = 0;
    }
    articSound(t);
    if (A) {
      ARTIC_BEATS.forEach((tb, k) => articOnce('b' + k, tb, () => {
        const big = k === ARTIC_BEATS.length - 1;
        A.articunoFlap(big ? 1 : 0.7 + 0.06 * k);
        if (big || k > 1) A.articunoGust(big ? 1 : 0.5);
        if (G.Camera) G.Camera.kick(big ? 0.4 : 0.1);
      }));
      articOnce('flash', T.FLASH, () => { A.articunoFlash(); if (G.Camera) G.Camera.kick(0.35); });
      articOnce('cry0', T.SIL + 0.5, () => A.articunoScreech(0.85));
      articOnce('cry1', T.CIRC + 1.4, () => A.articunoScreech(0.55));
      articOnce('open', T.OPEN, () => { A.articunoFlap(1); A.articunoGust(0.8); if (G.Camera) G.Camera.kick(0.35); });
      articOnce('freeze', T.ICE0, () => { A.articunoFreeze(); if (G.Camera) G.Camera.kick(0.3); });
      articOnce('peak', T.PEAK, () => A.articunoGust(1.2));
      for (let i = 0; i < ARTIC_BIG; i++) articOnce('chime' + i, T.CRYS + i * 0.07 + 0.5, () => A.articunoChime(i));
      articOnce('call', T.CALL, () => { A.articunoCall(); if (G.Camera) G.Camera.kick(0.8); });
      articOnce('land', T.LAND, () => {
        A.articunoLand();
        if (G.Camera) G.Camera.kick(0.7);
        if (G.FX) {
          G.FX.burst(arena.x, arena.y - 3, '#ffffff', 18, 140);
          G.FX.burst(arena.x, arena.y - 2, '#bfe6ff', 12, 90);
          G.FX.ring(arena.x, arena.y, 0, 78, '#cfeaff', 0.45, 3);
        }
      });
      for (let i = 0; i < ARTIC_BIG; i += 2) articOnce('drop' + i, articBigPos(i).tf + 0.38, () => { A.articunoDrop(i); if (G.Camera) G.Camera.kick(0.06); });
    }
    if (G.Camera && t >= T.CALL && t < T.CALL + 2.4) G.Camera.kick(dt * 0.7);
    articOnce('say', T.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Articuno, la Nevasca Eterna, te desafía!', 2.4, true); });
    if (!G.Spawner) intro.fired.say = 1;

    // Articuno: voa invisível (é desenhado em drawAir) até pousar; depois é o sprite normal
    const e = bossEnt();
    const pose = articPose(t);
    if (e) {
      if (intro.baseScale == null && e.anim) intro.baseScale = e.anim.scale;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.touchCd = 0.6;
      e.jumpLift = 0;
      const landed = t >= T.LAND;
      e.cineHide = !landed;
      e.x = arena.x + (landed ? 0 : pose.gx);
      e.y = arena.y + (landed ? 0 : pose.gy);
      if (!landed) {
        e.anim.once = false;
        e.anim.loop(pose.anim, pose.spd);
        e.anim.dir = pose.face ? 0 : G.Sprites.dirFromAngle(articDirAng(t));
        articOnce('callAnim', T.CALL, () => { e.anim.play('Attack', { speed: 0.3 }); });
      } else if (t < T.LOOK) { e.anim.once = false; e.anim.loop('Idle', 0.35); e.anim.dir = 0; }
      else if (t < T.FLAP2) { e.anim.once = false; e.anim.loop('Idle', 0.25); e.anim.dir = 0; }
      else { e.anim.once = false; e.anim.loop('Charge', 0.35); e.anim.dir = 0; }
      if (intro.baseScale != null) e.anim.scale = intro.baseScale * (landed ? lerp(1.35, 1, aS((t - T.FRAME) / (T.END - T.FRAME))) : 1);
      e.anim.update(dt);
      // inclina a cabeça e olha o jogador
      const lean = aS((t - T.LOOK) / 0.9) * (1 - aS((t - T.FLAP2) / 0.3)) * 0.06;
      e.cineXform = { rot: lean, alpha: 1, ground: e.y, shade: 0, core: 1, rim: 0 };
    }
    if (G.Camera) {
      const goal = articCam(t, arena, pl, pose);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < T.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
      if (intro.baseScale != null) e.anim.scale = intro.baseScale;
      if (authority()) e.articCd = 1.35;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.articunoAir) A.articunoAir(-1, -1, 0);
  }

  function articCam(t, arena, pl, p) {
    const ts = tile(), T = ARTIC_T;
    const px = pl ? pl.x : arena.x, py = pl ? pl.y : arena.y + ts * 6;
    if (t < T.DARK) return { x: arena.x, y: arena.y - ts * 2.4, z: 0.86, k: 1.2 };
    if (t < T.SIL - 0.4) return { x: arena.x, y: arena.y - ts * lerp(2.4, 2.8, aS((t - T.DARK) / (T.SIL - T.DARK))), z: lerp(0.86, 0.8, aS((t - T.DARK) / (T.SIL - T.DARK))), k: 1.3 };
    if (t < T.CIRC) return { x: arena.x, y: arena.y - ts * 4.2, z: 0.74, k: 1.5 };
    if (t < T.HOVER) { const u = aS((t - T.CIRC) / (T.HOVER - T.CIRC)); return { x: arena.x, y: arena.y - ts * lerp(3.4, 2.6, u), z: lerp(0.78, 0.82, u), k: 1.3 }; }
    if (t < T.PEAK) return { x: arena.x, y: arena.y - ts * 2.6, z: lerp(0.82, 0.88, aS((t - T.OPEN) / 2.5)), k: 1.3 };
    if (t < T.CALL) return { x: arena.x, y: arena.y - ts * 2.7, z: 0.88, k: 1.4 };
    if (t < T.CALL_END) { const u = aS((t - T.CALL) / 1.2); return { x: arena.x, y: arena.y - ts * lerp(2.7, 3.0, u), z: lerp(0.88, 0.96, u), k: 1.3 }; }
    if (t < T.LAND) { const u = aS((t - T.DESC) / (T.LAND - T.DESC)); return { x: arena.x, y: arena.y - ts * lerp(3.0, 1.7, u), z: lerp(0.96, 1.02, u), k: 1.7 }; }
    if (t < T.FRAME) return { x: arena.x, y: arena.y - ts * 1.7, z: 1.04, k: 1.8 };
    const u = aS((t - T.FRAME) / Math.max(0.2, T.END - T.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y - ts * 1.7, (arena.y + py) / 2, u), z: lerp(1.04, 1, u), k: 2.0 };
  }

  function articFloorOf() {
    if (!articFloorCache || articFloorCache.ts !== tile()) articFloorCache = G.ArticunoFX.makeFloor(tile(), ARTICUNO_PILLARS);
    return articFloorCache;
  }
  function articRockOf(i) {
    if (!articRockC[i]) articRockC[i] = G.ArticunoFX.makeRock(i + 1);
    return articRockC[i];
  }
  const ARTIC_BIG_DIMS = [[46, 11], [54, 12.5], [40, 10], [60, 13.5]];
  function articBigOf(i) {
    if (!articBigC[i]) { const d = ARTIC_BIG_DIMS[i % 4]; articBigC[i] = G.ArticunoFX.makeCrystal(61 + (i % 4), d[0], d[1]); }
    return articBigC[i];
  }
  function articSteps() {
    if (!G.ArticunoFX) return [];
    return [
      articFloorOf,
      ...[0, 1, 2, 3].map(i => () => articRockOf(i)),
      ...[0, 1, 2, 3].map(i => () => articBigOf(i)),
      () => G.ArticunoFX.makeBackdrop(tile()),
      () => G.ArticunoFX.shardsOf(tile())
    ];
  }
  function articPrepare() { for (const f of articSteps()) f(); }
  /** Pasos de preparo de texturas, uno por fotograma: cada uno cuesta 20–150 ms y juntos congelaban la entrada del jefe. Los draw los piden de forma perezosa si aún faltan. */
  function warmSteps(steps) {
    let i = 0;
    (function next() {
      if (i >= steps.length) return;
      try { steps[i++](); } catch (e) { if (G.Diag) G.Diag.err('rift.warm', e); return; }
      requestAnimationFrame(next);
    })();
  }

  function drawArticunoFloor(ctx) {
    if (!intro || intro.dex !== ARTICUNO || !G.ArticunoFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== ARTICUNO) return;
    const FX = G.ArticunoFX, T = ARTIC_T, ts = tile();
    const t = articT(), now = performance.now() / 1000;
    const F = articFloorOf();
    const ax = arena.x, ay = arena.y;
    const P = articParams(t);
    FX.paintFloor(F, P);
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { s: articS(t), storm: aS((t - 4.5) / 6.5), cover: articCover(t), cloud: 0.2 + 0.8 * aS(t / 9) });
    FX.drawFloor(ctx, F, ax, ay);
    FX.drawSparkle(ctx, F, ax, ay, now, { snow: P.snow, ice: P.ice, a: 0.9 });
    // poeira e folhas secas cruzando a arena
    FX.drawLeaves(ctx, { t, s: articS(t), k: articLeafK(t), ax, ay, ts });
    // onda de gelo: faixa brilhante que corre do centro à borda
    if (P.ice > 0.004 && P.ice < 0.985) FX.drawFrostFront(ctx, ax, ay, P.ice * 1.13 * F.Rd, ts * 1.7, 0.9 * (1 - aS((P.ice - 0.82) / 0.17)), now);
    // sombra da ave
    if (!intro.done && t >= T.SIL && t < T.LAND) {
      const p = articPose(t);
      if (p.vis > 0.02 && p.flying && !p.sil) {
        const gx = ax + p.gx, gy = ay + p.gy;
        const k = 1 / (1 + p.z / 160), rs = 32 * p.sc * (1 + p.z / 700);
        ctx.globalAlpha = 0.3 * p.vis * k;
        ctx.fillStyle = '#0a1226';
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 1.7, rs * 0.6, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.16 * p.vis * k;
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 2.5, rs * 0.9, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // rajadas das batidas de asa e do pouso: anéis de neve que varrem o chão
    ARTIC_BEATS.forEach((tb, k) => {
      const age = t - tb;
      if (age < 0 || age > 2.0) return;
      const big = k === ARTIC_BEATS.length - 1;
      const q = articPoseWorld(Math.min(tb, T.LAND - 0.01));
      if (!q) return;
      const r = age * ts * (big ? 8 : 6.6), a = Math.pow(1 - age / 2.0, 1.3) * (big ? 0.95 : 0.75) * aS(age / 0.08);
      FX.drawSnowRing(ctx, q.gx, q.gy, r, ts * 1.3, a, k + 1, 0.82);
      FX.drawSnowRing(ctx, q.gx, q.gy, Math.max(0, r - ts * 1.4), ts * 0.9, a * 0.55, k + 11, 0.82);
    });
    if (t >= T.LAND && t < T.LAND + 2.6) {
      const age = t - T.LAND;
      FX.drawSnowRing(ctx, ax, ay, age * ts * 9.5, ts * 1.6, Math.pow(1 - age / 2.6, 1.2) * aS(age / 0.05), 41, 0.85);
      FX.drawSnowRing(ctx, ax, ay, Math.max(0, age - 0.25) * ts * 9.5, ts * 1.1, 0.6 * Math.pow(1 - age / 2.6, 1.2), 42, 0.85);
      FX.glow(ctx, ax, ay, ts * 3.6, ts * 1.5, 0.45 * (1 - age / 2.6), 'rgba(210,236,255,0.9)', 'rgba(120,180,255,0.22)');
    }
    // luz fria em volta do Articuno pousado e das mãos do grito
    const e = bossEnt();
    if (e && !intro.done && t >= T.LAND) FX.glow(ctx, e.x, e.y, ts * 2.8, ts * 1.2, 0.34 * aS((t - T.LAND) / 1) * (1 - 0.5 * aS((t - T.FRAME) / 1.5)), 'rgba(190,230,255,0.85)', 'rgba(110,170,255,0.22)');
    ctx.restore();
  }

  function drawArticunoAir(ctx) {
    if (!intro || intro.dex !== ARTICUNO || !G.ArticunoFX || !G.Camera) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== ARTICUNO) return;
    const FX = G.ArticunoFX, T = ARTIC_T, ts = tile(), cam = G.Camera;
    const t = articT(), now = performance.now() / 1000;
    const ax = arena.x, ay = arena.y;
    const e = bossEnt();
    const lowFx = !!(G.Settings && G.Settings.fx === 0);
    const view = { x: cam.left(), y: cam.top(), w: cam.w, h: cam.h };
    const S = articS(t), sp = articSpeed(t), I = articFlakeI(t), wI = articWindI(t);
    const ck = articClearK(t);
    const clr = ck > 0.01 ? { x: ax, y: ay - ts * 1.6, r: ts * 9, k: ck } : null;
    const snow = articSnow(t);
    ctx.save();
    // neve distante
    FX.drawSnow(ctx, view, { layer: 'far', t, s: S, sp, I: I * 0.95, clear: clr, low: lowFx });
    // bandeiras de neve no topo das rochas
    const pk = hoohCl((wI - 0.5) * 1.7, 0, 1) * aS(snow / 0.18);
    if (pk > 0.02) for (let i = 0; i < 4; i++) { const q = articRockPos(i); FX.drawPlume(ctx, q.cx - 4, q.baseY - 88, { t: t + i * 0.37, k: pk }); }
    // redemoinhos junto ao chão
    const tw = t > T.END ? 10 + ((t - T.END) % 26) : t;
    const wk = t > T.END ? 0.6 : 1;
    ARTIC_WHIRLS.forEach((w, i) => {
      const age = tw - w[2];
      if (age < 0 || age > w[3]) return;
      const k = Math.pow(Math.sin(Math.PI * age / w[3]), 0.8) * wk * hoohCl(wI * 1.3, 0, 1);
      FX.drawWhirl(ctx, ax + w[0] * ts + FX.WX * age * 38, ay + w[1] * ts + FX.WY * age * 38, { k, h: 70 + 24 * (i % 3), r: 22 + 5 * (i % 4), t: now * 1.0 + i, seed: i, lean: 14 });
    });
    // estilhaços de gelo voando
    for (let k = 0; k < FX.NSHARD; k++) FX.drawShard(ctx, ax, ay, ts, k, { t, i0: T.ICE0, i1: T.ICE1, now }, true);
    // Articuno em voo (por cima de tudo)
    if (!intro.done && e && e.anim && t >= T.SIL && t < T.LAND) {
      const p = articPose(t);
      if (p.vis > 0.02) {
        const sc0 = intro.baseScale == null ? e.anim.scale : intro.baseScale;
        const x = ax + p.sx, y = ay + p.sy;
        e.anim.scale = sc0 * p.sc;
        const bh = (e.bodyH || 52) * p.sc;
        // rastro gelado nas pontas das asas
        if (t >= T.CIRC && t < T.HOVER + 0.4) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let j = 1; j < 16; j++) {
            const q = articPoseWorld(t - j * 0.09);
            if (!q || q.vis < 0.05) continue;
            const a = (1 - j / 16) * 0.5 * q.vis;
            for (const sgn of [-1, 1]) FX.cell(ctx, q.x + sgn * q.span * 0.42, q.y - q.span * 0.38, hash8(j) ? '#d6f0ff' : '#8cc8ff', a, j < 6 ? 2 : 1);
          }
          ctx.restore();
        }
        ctx.save();
        ctx.globalAlpha = p.vis;
        if (p.sil) ctx.filter = 'brightness(0.2) saturate(0.6)';
        e.anim.draw(ctx, x, y, { alpha: 1 });
        ctx.filter = 'none';
        if (!p.sil) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = p.vis * (0.14 + 0.16 * aS((t - T.OPEN) / 1));
          e.anim.draw(ctx, x, y, { alpha: 1 });
        }
        ctx.restore();
        e.anim.scale = sc0;
        FX.glow(ctx, x, y - bh * 0.5, bh * 1.7, bh * 0.9, (p.sil ? 0.45 * articFlashV(t) + 0.12 : 0.3 + 0.35 * aS((t - T.OPEN) / 1)) * p.vis, 'rgba(190,230,255,0.85)', 'rgba(100,170,255,0.22)');
        // cortina de neve que quase esconde a ave no auge da nevasca
        const cur = aS((t - T.PEAK) / 1.2) * (1 - aS((t - T.CALL + 0.15) / 0.5));
        if (cur > 0.02) {
          const g = ctx.createRadialGradient(x, y - bh * 0.5, 8, x, y - bh * 0.5, bh * 2.3);
          g.addColorStop(0, 'rgba(226,238,252,0.95)');
          g.addColorStop(0.55, 'rgba(214,230,248,0.55)');
          g.addColorStop(1, 'rgba(206,224,246,0)');
          ctx.save();
          ctx.globalAlpha = cur * 0.78;
          ctx.fillStyle = g;
          ctx.fillRect(x - bh * 2.4, y - bh * 3, bh * 4.8, bh * 5);
          ctx.restore();
        }
        // grito: ondas de choque a partir da cabeça
        for (let k = 0; k < 3; k++) {
          const age = t - T.CALL - k * 0.3;
          if (age < 0 || age > 1.6) continue;
          FX.drawSnowRing(ctx, x, y - bh * 0.78, age * ts * 8.5, 10, Math.pow(1 - age / 1.6, 1.2) * 0.8, 60 + k, 0.95);
        }
      }
    }
    // neve média, por cima da ave
    FX.drawSnow(ctx, view, { layer: 'mid', t, s: S, sp, I, clear: clr, low: lowFx });
    ctx.restore();
  }
  const hash8 = j => (j & 3) !== 0;

  /** Rochas, cristais da moldura e cristais no chão: ordenados por y junto com os personagens. */
  function articunoDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'articuno' || !G.ArticunoFX) return [];
    if (a._articDraw) return a._articDraw;
    const FX = G.ArticunoFX, ts = tile();
    const out = [];
    for (let i = 0; i < 4; i++) {
      const q = articRockPos(i);
      out.push({
        y: q.cy + ts * 0.9,
        draw(ctx) {
          const t = articT(), now = performance.now() / 1000;
          const R = articRockOf(i), sn0 = articSnow(t);
          const rs = hoohCl(sn0 * 1.15 + 0.05, 0, 0.97);
          FX.paintRock(R, { cold: articCold(t), snow: rs });
          FX.drawRock(ctx, R, q.cx, q.baseY, { snow: rs });
          void now;
        }
      });
    }
    for (let i = 0; i < ARTIC_BIG; i++) {
      const P = articBigPos(i);
      out.push({
        y: P.y,
        draw(ctx) {
          const t = articT(), now = performance.now() / 1000;
          const st = articBigState(i, t);
          if (st.grow <= 0.01) return;
          FX.drawCrystal(ctx, articBigOf(i), P.x, P.y, { grow: st.grow, lift: st.lift, glow: st.glow, now, shadow: 1 });
          // impacto: neve levantada em volta da base
          if (st.fall >= 0 && st.fall < 1.0) FX.drawSnowRing(ctx, P.x, P.y, st.fall * ts * 2.3, ts * 0.5, 0.8 * (1 - st.fall), 70 + i, 0.5);
        }
      });
    }
    for (let k = 0; k < FX.NSHARD; k++) {
      out.push({
        y: arenaOf().y + FX.shardGroundY(ts, k),
        draw(ctx) {
          const t = articT();
          FX.drawShard(ctx, a.x, a.y, ts, k, { t, i0: ARTIC_T.ICE0, i1: ARTIC_T.ICE1, now: performance.now() / 1000 }, false);
        }
      });
    }
    a._articDraw = out;
    return out;
  }

  function drawArticunoOverlay(ctx, w, h) {
    if (!intro || intro.dex !== ARTICUNO || !G.ArticunoFX || !G.Camera) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== ARTICUNO) return;
    const FX = G.ArticunoFX, T = ARTIC_T, cam = G.Camera, ts = tile();
    const t = articT();
    let dark = 0.3 * aS((t - 4.0) / 6.5);
    dark = lerp(dark, 0.42, aS((t - T.PEAK) / 1.5));
    dark = lerp(dark, 0.4, aS((t - T.CALL) / 1.5));
    dark = lerp(dark, 0.3, aS((t - T.FRAME) / (T.END - T.FRAME)));
    let fog = 0.2 * aS((t - 3) / 5) + 0.55 * aS((t - T.STORM) / 3) + 0.2 * aS((t - T.PEAK) / 1.2);
    fog = lerp(fog, 0.45, aS((t - T.CALL) / 1.5));
    fog = lerp(fog, 0.35, aS((t - T.FRAME) / 2));
    FX.drawGrade(ctx, w, h, { dark, cold: 0.9 * aS((t - 4.5) / 9), fog, flash: Math.min(0.5, articFlashV(t) * 0.4), vig: 0.45, sun: 1 - aS((t - 2) / 6) });
    // neve de perto, por cima de tudo (faixas grandes e rápidas)
    const ck = articClearK(t);
    ctx.save();
    ctx.scale(cam.scale, cam.scale);
    FX.drawSnow(ctx, { x: 0, y: 0, w: cam.w, h: cam.h }, {
      layer: 'near', t, s: articS(t), sp: articSpeed(t), I: articFlakeI(t) * 0.9,
      clear: ck > 0.01 ? { x: arena.x - cam.left(), y: arena.y - cam.top() - ts * 1.6, r: ts * 9, k: ck } : null,
      low: !!(G.Settings && G.Settings.fx === 0)
    });
    ctx.restore();
  }

  /* ====================== ZAPDOS ======================
   * "A Fúria da Tempestade". Vento sobe e a névoa do mar passa pela plataforma e se desfaz entre as
   * pedras; um trovão longe, outro mais perto; o vento some e fica só um zumbido elétrico crescente.
   * Faíscas nas nuvens abrem rachaduras de luz; um raio cai no mar atrás da arena e, por um instante,
   * a sombra de uma ave enorme cruza as nuvens. Zapdos surge de trás da borda distante, cruza o céu
   * (cada batida de asa corre pelos sulcos do chão) e dá uma volta pelo perímetro deixando rastro;
   * sobe ao centro, recolhe as asas, um clarão, mergulha e pousa: a onda elétrica desenha o círculo
   * da arena nos sulcos e se apaga. Ergue a cabeça, as penas se eriçam, abre as asas e grita: as
   * colunas vibram e raios caem nas nuvens e no mar. Fecha as asas e encara o jogador; começa a
   * música. Tudo sai de intro.t (debugSeek funciona). */
  const ZAPDOS_T = {
    FOG0: 0.5, FOG1: 8.0, TH1: 2.7, TH2: 5.0, HUSH: 6.1, SP0: 7.2, SP_END: 10.7,
    SEA: 10.9, SHADOW: 11.3, SHADOW_END: 12.9,
    ENTER: 12.7, LAP0: 14.9, LAP_END: 21.3, TOP: 23.4, DIVE: 23.7, LAND: 24.75,
    WAVE_END: 27.2, HEAD: 26.6, CALL: 28.6, CALL_END: 31.6, FOLD: 31.8, LOOK: 32.8,
    FRAME: 33.6, FLAP2: 34.1, END: 35.8
  };
  const ZAP_RX = 9.2, ZAP_RY = 7.0;        // órbita da volta (tiles)
  const ZAP_LAND_Y = -0.5;                  // onde pousa (tiles do centro)
  const ZAP_FLAPS = (() => { const a = []; for (let tf = ZAPDOS_T.ENTER + 0.5; tf < ZAPDOS_T.LAP_END + 0.4; tf += 0.62) a.push(tf); return a; })();
  /** [t, intensidade]: clarões do céu (além dos raios que aparecem desenhados). */
  const ZAP_FLASHES = [
    [ZAPDOS_T.TH1, 0.3], [ZAPDOS_T.TH2, 0.55], [8.6, 0.2], [9.4, 0.28], [10.1, 0.26],
    [ZAPDOS_T.SEA, 1.0], [ZAPDOS_T.SEA + 0.2, 0.7], [ZAPDOS_T.SHADOW + 0.3, 0.75], [ZAPDOS_T.SHADOW + 0.95, 0.6],
    [15.7, 0.3], [17.2, 0.36], [18.6, 0.3], [19.8, 0.34], [20.7, 0.3],
    [ZAPDOS_T.TOP, 1.0], [ZAPDOS_T.TOP + 0.16, 0.75], [ZAPDOS_T.LAND, 0.85],
    [28.7, 0.85], [29.2, 0.6], [29.75, 0.95], [30.3, 0.55], [30.85, 0.75]
  ];
  /** Raios que caem no mar: [t, x, y (tiles), grande]. */
  const ZAP_STRIKES = [
    [ZAPDOS_T.SEA, 3.4, -15.2, 1], [ZAPDOS_T.SEA + 0.17, 5.4, -14.4, 0],
    [28.75, -14, -7, 1], [29.3, 15, -2, 1], [29.8, -13, 5, 1], [30.35, 14, 6, 0], [30.9, 6.5, -10, 1]
  ];
  const ZAP_STACKS = [[-17.5, -7.5], [18.5, -9.5], [-21, 5.5], [22, 6.5], [-8, -18.5], [11.5, -20], [-14, 15], [16, 14.5], [0.5, 19]];
  let zapdosFloorCache = null;
  const zapdosStackC = [], zapdosPilC = [];

  const zapBump = (t, t0, amp, tau) => (t >= t0 ? amp * Math.exp(-(t - t0) / tau) * (0.72 + 0.28 * Math.sin((t - t0) * 38)) : 0);
  function zapdosT() {
    if (!intro || intro.dex !== ZAPDOS) return ZAPDOS_T.END + 5;
    if (!intro.done) return intro.t;
    return ZAPDOS_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  /** Clarão geral 0..1 (soma dos clarões da lista, mais relâmpagos de fundo ao longo da luta). */
  function zapFlash(t) {
    let f = 0;
    for (const [t0, a] of ZAP_FLASHES) if (t >= t0 && t < t0 + 2.2) f = Math.max(f, zapBump(t, t0, a, 0.26));
    if (t > ZAPDOS_T.LAP0 + 3) {
      const slot = Math.floor(t / 3.9);
      if (G.ZapdosFX.hash(slot, 1, 900) < 0.6) f = Math.max(f, zapBump(t, slot * 3.9 + 0.4 + G.ZapdosFX.hash(slot, 2, 900) * 2, 0.26, 0.24));
    }
    return f;
  }
  /** Vento 0..1: sobe, some no silêncio antes do raio, volta forte e baixa um pouco no fim. */
  function zapWindI(t) {
    const Z = ZAPDOS_T;
    let I = mewSmooth(t / 4.8) * (0.84 + 0.1 * Math.sin(t * 1.8) + 0.05 * Math.sin(t * 4.3));
    const hush = mewSmooth((t - Z.HUSH) / 0.7) * (1 - mewSmooth((t - Z.SEA - 0.3) / 1.4));
    I *= 1 - 0.94 * hush;
    if (t > Z.LAND) I *= lerp(1, 0.82, mewSmooth((t - Z.LAND) / 2));
    if (t > Z.FRAME) I *= lerp(1, 0.78, mewSmooth((t - Z.FRAME) / 1.5));
    return I;
  }
  function zapMist(t) {
    const Z = ZAPDOS_T;
    return 0.5 * mewSmooth((t - Z.FOG0) / 1.8) * (1 - mewSmooth((t - 4.8) / (Z.FOG1 - 4.8)));
  }
  function zapCall(t) {
    const Z = ZAPDOS_T;
    if (t < Z.CALL) return 0;
    return mewSmooth((t - Z.CALL) / 0.35) * (1 - mewSmooth((t - Z.CALL_END) / 1.4));
  }
  /** Eriçar das penas: sobe depois de levantar a cabeça e some ao fechar as asas. */
  function zapBristle(t) {
    const Z = ZAPDOS_T;
    if (t < Z.HEAD) return 0;
    return mewSmooth((t - Z.HEAD) / 1.8) * (1 - 0.55 * mewSmooth((t - Z.FOLD) / 1.5)) * (t > Z.FRAME ? lerp(1, 0.5, mewSmooth((t - Z.FRAME) / 1.6)) : 1);
  }
  /** Brilho dos sulcos (0..1.2). */
  function zapGroove(t) {
    const Z = ZAPDOS_T;
    let a = 0.22 * mewSmooth((t - 8.8) / 3.4) + 0.2 * mewSmooth((t - Z.ENTER) / 2.2);
    a *= 0.82 + 0.18 * Math.sin(t * 7.3 + Math.sin(t * 2.1) * 2);
    a += zapBump(t, Z.LAND, 0.7, 1.5) + 0.42 * zapCall(t) + 0.2 * zapBristle(t);
    if (t > Z.FRAME) a *= lerp(1, 0.28, mewSmooth((t - Z.FRAME) / (Z.END - Z.FRAME + 1)));
    if (t >= Z.END) a = 0.05;
    return hoohCl(a, 0, 1.25);
  }

  /** Pose do Zapdos (px a partir do centro): gx,gy no chão, z altitude, sc escala, vis 0..1. */
  function zapdosPose(t) {
    const Z = ZAPDOS_T, ts = tile();
    const o = { sx: 0, sy: 0, gx: 0, gy: 0, z: 0, sc: 1, vis: 0, anim: 'Idle', spd: 1, flying: false, mode: '', dir: 0 };
    if (t < Z.ENTER || t >= Z.LAND) return o;
    const e3 = u => u * u * (3 - 2 * u);
    o.flying = true; o.vis = 1;
    let gx, gy, z, sc;
    if (t < Z.LAP0) {
      const u = (t - Z.ENTER) / (Z.LAP0 - Z.ENTER), e = u * 0.7 + 0.3 * e3(u);
      const P0 = [5 * ts, -13.6 * ts], C = [1.5 * ts, -2.5 * ts], P1 = [-ZAP_RX * ts, 0];
      const a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
      gx = a * P0[0] + b * C[0] + c * P1[0];
      gy = a * P0[1] + b * C[1] + c * P1[1];
      z = lerp(40, 150, Math.pow(e, 0.7)) + 30 * Math.sin(e * Math.PI);
      sc = lerp(1.05, 1.95 + 0.5 * (gy / (ZAP_RY * ts)), e);
      o.vis = mewSmooth((t - Z.ENTER) / 0.5);
      o.mode = 'enter'; o.spd = 1.6;
    } else if (t < Z.LAP_END) {
      const u = (t - Z.LAP0) / (Z.LAP_END - Z.LAP0), ph = Math.PI + TAU * u;
      gx = Math.cos(ph) * ZAP_RX * ts; gy = Math.sin(ph) * ZAP_RY * ts;
      z = 150 + 26 * Math.sin(u * TAU * 2) + 14 * Math.sin(u * 9);
      sc = 1.95 + 0.5 * (gy / (ZAP_RY * ts));
      o.mode = 'lap'; o.spd = 1.5;
    } else if (t < Z.TOP) {
      const u = e3((t - Z.LAP_END) / (Z.TOP - Z.LAP_END));
      gx = lerp(-ZAP_RX * ts, 0, u); gy = lerp(0, -0.4 * ts, u); z = lerp(150, 300, u); sc = lerp(1.95, 1.75, u);
      o.mode = 'rise'; o.spd = 1.2;
      if (t > Z.TOP - 1.1) { o.anim = 'Charge'; o.spd = 0.35; }
    } else if (t < Z.DIVE) {
      gx = 0; gy = -0.4 * ts; z = 300 + 4 * Math.sin(t * 9); sc = 1.75;
      o.mode = 'top'; o.anim = 'Charge'; o.spd = 0.3;
    } else {
      const u = (t - Z.DIVE) / (Z.LAND - Z.DIVE);
      gx = 0; gy = lerp(-0.4, ZAP_LAND_Y, u) * ts; z = 300 * (1 - Math.pow(u, 2.3)); sc = lerp(1.75, 1.3, u);
      o.mode = 'dive'; o.anim = 'Charge'; o.spd = 1.5;
    }
    o.gx = gx; o.gy = gy; o.z = z; o.sc = sc; o.sx = gx; o.sy = gy - z;
    return o;
  }
  function zapdosDirAng(t) {
    const Z = ZAPDOS_T;
    const a = zapdosPose(Math.max(t - 0.06, Z.ENTER)), b = zapdosPose(t + 0.06);
    return Math.atan2(b.sy - a.sy, b.sx - a.sx);
  }
  function zapdosPoseWorld(tt) {
    const a = arenaOf();
    if (!a) return null;
    const p = zapdosPose(tt);
    return { x: a.x + p.sx, y: a.y + p.sy, gx: a.x + p.gx, gy: a.y + p.gy, vis: p.flying ? p.vis : 0, z: p.z, sc: p.sc };
  }

  function zapdosSound(t) {
    const A = G.Audio, Z = ZAPDOS_T;
    if (!A || !A.zapdosAir) return;
    if (t >= Z.FRAME + 0.6) { A.zapdosAir(-1, -1, 0); return; }
    const I = zapWindI(t);
    let hum = 0.002 + 0.018 * mewSmooth((t - 5.6) / 4.6);
    if (t >= Z.ENTER) hum = 0.024;
    if (t >= Z.LAND && t < Z.CALL_END) hum = 0.03;
    if (t >= Z.CALL_END) hum = 0.018;
    A.zapdosAir(0.003 + 0.03 * I, hum, 380 + 560 * I);
  }

  function zapdosCam(t, arena, pl, p) {
    const ts = tile(), Z = ZAPDOS_T;
    const px = pl ? pl.x : arena.x, py = pl ? pl.y : arena.y + ts * 6;
    if (t < Z.SP0) return { x: arena.x, y: arena.y - ts * 0.4, z: lerp(0.9, 0.84, mewSmooth(t / Z.SP0)), k: 1.2 };
    if (t < Z.SEA - 0.9) { const u = mewSmooth((t - Z.SP0) / (Z.SEA - 0.9 - Z.SP0)); return { x: arena.x, y: arena.y - ts * lerp(0.4, 3.2, u), z: lerp(0.84, 0.8, u), k: 1.2 }; }
    if (t < Z.ENTER) return { x: arena.x + ts * 1.5, y: arena.y - ts * 8.5, z: 0.72, k: 1.5 };
    if (t < Z.LAP0) return { x: arena.x + p.gx * 0.25, y: arena.y - ts * 4.6, z: 0.76, k: 1.6 };
    if (t < Z.LAP_END) return { x: arena.x, y: arena.y - ts * 3.2, z: 0.78, k: 1.3 };
    if (t < Z.TOP) { const u = mewSmooth((t - Z.LAP_END) / (Z.TOP - Z.LAP_END)); return { x: arena.x, y: arena.y - ts * lerp(3.2, 5.4, u), z: lerp(0.78, 0.8, u), k: 1.3 }; }
    if (t < Z.LAND) { const u = mewSmooth((t - Z.TOP) / (Z.LAND - Z.TOP)); return { x: arena.x, y: arena.y - ts * lerp(5.4, 2.4, u), z: lerp(0.8, 0.95, u), k: 1.9 }; }
    if (t < Z.CALL) return { x: arena.x, y: arena.y - ts * 1.6, z: 1.02, k: 2.0 };
    if (t < Z.CALL_END) { const u = mewSmooth((t - Z.CALL) / 1.2); return { x: arena.x, y: arena.y - ts * lerp(1.6, 2.4, u), z: lerp(1.02, 1.12, u), k: 1.3 }; }
    if (t < Z.FRAME) return { x: arena.x, y: arena.y - ts * 1.8, z: lerp(1.12, 1.05, mewSmooth((t - Z.CALL_END) / 2)), k: 1.4 };
    const u = mewSmooth((t - Z.FRAME) / Math.max(0.2, Z.END - Z.FRAME));
    return { x: lerp(arena.x, (arena.x + px) / 2, u), y: lerp(arena.y - ts * 1.8, (arena.y + py) / 2, u), z: lerp(1.05, 1, u), k: 2.0 };
  }

  function updateZapdosIntro(dt, arena) {
    const Z = ZAPDOS_T, t = intro.t, ts = tile(), A = G.Audio;
    intro.mark = Z;
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4; pl.cineAnim = 'Idle';
      pl.x = arena.x; pl.y = arena.y + ts * 6; pl.svx = 0; pl.svy = 0;
    }
    zapdosSound(t);
    if (A) {
      moltresOnce('th1', Z.TH1, () => A.zapdosThunder(0.9));
      moltresOnce('th2', Z.TH2, () => { A.zapdosThunder(0.55); if (G.Camera) G.Camera.kick(0.1); });
      for (let i = 0; i < 10; i++) moltresOnce('sp' + i, Z.SP0 + i * 0.34, () => A.zapdosCrackle(0.3 + i * 0.06));
      moltresOnce('sea', Z.SEA, () => { A.zapdosStrike(); if (G.Camera) G.Camera.kick(0.8); });
      moltresOnce('shadow', Z.SHADOW + 0.1, () => A.zapdosScreech(0.9));
      moltresOnce('enter', Z.ENTER + 0.5, () => { A.zapdosScreech(0.35); A.zapdosPass(); });
      ZAP_FLAPS.forEach((tf, k) => moltresOnce('fl' + k, tf, () => { A.zapdosFlap(0.5 + 0.3 * (k % 3) / 2); if (G.Camera) G.Camera.kick(0.07); }));
      moltresOnce('pass2', Z.LAP0 + 2.2, () => A.zapdosPass());
      moltresOnce('flash', Z.TOP, () => { A.zapdosDive(); if (G.Camera) G.Camera.kick(0.6); });
      moltresOnce('land', Z.LAND, () => {
        A.zapdosLand();
        if (G.Camera) G.Camera.kick(0.9);
        if (G.FX) {
          G.FX.burst(arena.x, arena.y - 3, '#fff4a0', 18, 150);
          G.FX.burst(arena.x, arena.y - 2, '#ffd23a', 10, 90);
          G.FX.ring(arena.x, arena.y, 0, 80, '#ffe58a', 0.4, 3);
        }
      });
      moltresOnce('hd0', Z.HEAD, () => A.zapdosCrackle(0.7));
      moltresOnce('hd1', Z.HEAD + 0.7, () => A.zapdosCrackle(0.85));
      moltresOnce('hd2', Z.HEAD + 1.4, () => A.zapdosCrackle(1));
      moltresOnce('call', Z.CALL, () => { A.zapdosCall(); if (G.Camera) G.Camera.kick(0.8); });
      [28.7, 29.2, 29.75, 30.3, 30.85].forEach((tm, k) => moltresOnce('cth' + k, tm, () => { A.zapdosThunder(0.05 + 0.1 * (k % 2)); if (G.Camera) G.Camera.kick(0.35); }));
      moltresOnce('f2', Z.FLAP2, () => { A.zapdosFlap(0.8); if (G.Camera) G.Camera.kick(0.25); });
    }
    if (G.Camera && t >= Z.CALL && t < Z.CALL + 2.6) G.Camera.kick(dt * 0.8);
    moltresOnce('say', Z.FRAME, () => {
      if (G.Spawner) G.Spawner.say('¡Zapdos, la Furia de la Tormenta, te desafía!', 2.4, true);
      if (G.Weather) G.Weather.force('rain', 170);
    });
    if (!G.Spawner) intro.fired.say = 1;

    // Zapdos: voa invisível (é desenhado em drawAir) até pousar; depois é o sprite normal
    const e = bossEnt();
    const pose = zapdosPose(t);
    if (e) {
      if (intro.baseScale == null && e.anim) intro.baseScale = e.anim.scale;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.touchCd = 0.6;
      e.jumpLift = 0;
      const landed = t >= Z.LAND;
      e.cineHide = !landed;
      e.x = arena.x + (landed ? 0 : pose.gx);
      e.y = arena.y + (landed ? ZAP_LAND_Y * ts : pose.gy);
      if (!landed) {
        e.anim.once = false;
        e.anim.loop(pose.anim, pose.spd);
        e.anim.dir = pose.mode === 'enter' || pose.mode === 'lap' ? G.Sprites.dirFromAngle(zapdosDirAng(t)) : (pose.mode === 'rise' && t < Z.TOP - 1.1 ? 4 : 0);
      } else if (t < Z.HEAD) { e.anim.once = false; e.anim.loop('Idle', 0.4); e.anim.dir = 0; }
      else if (t < Z.CALL) { e.anim.once = false; e.anim.loop('Idle', 0.9); e.anim.dir = 0; }
      else if (t < Z.FOLD) {
        e.anim.dir = 0;
        moltresOnce('callAnim', Z.CALL, () => { e.anim.loop('Idle', 0.3); e.anim.play('Attack', { speed: 0.32 }); });
      } else if (t < Z.FLAP2) { e.anim.once = false; e.anim.loop('Idle', 0.3); e.anim.dir = 0; }
      else { e.anim.once = false; e.anim.loop('Charge', 0.35); e.anim.dir = 0; }
      if (intro.baseScale != null) e.anim.scale = intro.baseScale * (landed ? lerp(1.3, 1, mewSmooth((t - Z.FRAME) / (Z.END - Z.FRAME))) : 1);
      e.anim.update(dt);
      const br = zapBristle(t), cg = zapCall(t);
      const lean = mewSmooth((t - Z.FOLD) / 1.4) * (1 - mewSmooth((t - Z.FLAP2) / 0.3)) * 0.06;
      e.cineXform = { rot: lean, alpha: 1, ground: e.y, shade: 0, core: 1, rim: landed ? (0.18 + 0.3 * br + 0.2 * cg) * mewSmooth((t - Z.LAND) / 0.5) : 0 };
    }
    if (G.Camera) {
      const goal = zapdosCam(t, arena, pl, pose);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < Z.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.jumpLift = 0;
      e.x = arena.x;
      e.y = arena.y + ZAP_LAND_Y * ts;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
      if (intro.baseScale != null) e.anim.scale = intro.baseScale;
      if (authority()) e.zapCd = 1.35;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.zapdosAir) A.zapdosAir(-1, -1, 0);
  }

  function zapdosFloorOf() {
    if (!zapdosFloorCache || zapdosFloorCache.ts !== tile()) zapdosFloorCache = G.ZapdosFX.makeFloor(tile());
    return zapdosFloorCache;
  }

  function drawZapdosFloor(ctx) {
    if (!intro || intro.dex !== ZAPDOS || !G.ZapdosFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== ZAPDOS) return;
    const FX = G.ZapdosFX, Z = ZAPDOS_T, ts = tile();
    const t = zapdosT(), now = performance.now() / 1000;
    const F = zapdosFloorOf();
    const ax = arena.x, ay = arena.y;
    const fl = zapFlash(t), I = zapWindI(t), ga = zapGroove(t);
    ctx.save();
    // mar, rochedos e a plataforma
    FX.drawSea(ctx, ax, ay, ts, now, { I: 0.55 + 0.45 * I, flash: fl, dark: 0.5 });
    const order = ZAP_STACKS.map((s, i) => i).sort((a, b) => ZAP_STACKS[a][1] - ZAP_STACKS[b][1]);
    for (const i of order) {
      if (!zapdosStackC[i]) zapdosStackC[i] = FX.makeStack(i + 1, ts);
      FX.drawStack(ctx, zapdosStackC[i], ax + ZAP_STACKS[i][0] * ts, ay + ZAP_STACKS[i][1] * ts, fl, now, I);
    }
    // a sombra de uma ave enorme cruzando as nuvens: só aparece quando o raio a ilumina
    if (t >= Z.SEA && t < Z.SHADOW_END + 0.3) {
      const eb = bossEnt();
      const vis = hoohCl(fl * 1.6, 0, 0.92);
      if (eb && eb.anim && vis > 0.04) {
        const u = hoohCl((t - (Z.SEA + 0.15)) / (Z.SHADOW_END - Z.SEA - 0.15), 0, 1);
        const sx = ax + lerp(-13, 13, u) * ts, sy = ay + (-14.5 + 1.2 * Math.sin(u * 3.2)) * ts;
        FX.glow(ctx, sx, sy - ts * 3, ts * 11, ts * 5, vis * 0.8, 'rgba(215,226,255,0.9)', 'rgba(130,160,235,0.32)');
        const sc0 = intro && intro.baseScale != null ? intro.baseScale : eb.anim.scale;
        const keep = [eb.anim.scale, eb.anim.dir];
        eb.anim.scale = sc0 * 4.6;
        eb.anim.dir = 4;
        ctx.save();
        ctx.globalAlpha = vis;
        ctx.filter = 'brightness(0)';
        eb.anim.draw(ctx, sx, sy, { alpha: 1 });
        ctx.restore();
        eb.anim.scale = keep[0]; eb.anim.dir = keep[1];
      }
    }
    FX.drawFloorBase(ctx, F, ax, ay);
    FX.drawFoam(ctx, F, ax, ay, now, I, fl);
    // o clarão do raio acende a pedra
    if (fl > 0.03) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, fl * 0.34);
      ctx.drawImage(F.base, ax - F.cx, ay - F.cy, F.W, F.H);
      ctx.restore();
    }
    // sombra da ave
    if (!intro.done && t >= Z.ENTER && t < Z.LAND) {
      const p = zapdosPose(t);
      if (p.vis > 0.02 && p.flying) {
        const gx = ax + p.gx, gy = ay + p.gy;
        const k = 1 / (1 + p.z / 150), rs = 30 * p.sc * (1 + p.z / 800);
        ctx.globalAlpha = 0.36 * p.vis * k;
        ctx.fillStyle = '#04070d';
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 1.7, rs * 0.6, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.18 * p.vis * k;
        ctx.beginPath(); ctx.ellipse(gx, gy, rs * 2.6, rs * 0.95, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // névoa do mar
    FX.drawFog(ctx, ax, ay, ts, now, zapMist(t), I);
    // sulcos: brilho de fundo (cada braço pisca à sua maneira)
    if (ga > 0.02) {
      const N = 7;
      for (let n = 0; n < N; n++) {
        const fk = 0.72 + 0.28 * Math.sin(now * (9 + n * 1.7) + n * 2.3) * Math.sin(now * (4 + n * 0.9));
        FX.glowPass(ctx, F, ax, ay, ga * fk, { ang: 0.28 + (n + 0.5) * TAU / N - TAU / (2 * N) + 0.0, half: TAU / (2 * N) + 0.02 });
      }
    }
    // descargas das batidas de asa: correm pelos sulcos para dentro e para fora
    if (t >= Z.ENTER && t < Z.LAP_END + 2.2) {
      for (let k = 0; k < ZAP_FLAPS.length; k++) {
        const age = t - ZAP_FLAPS[k];
        if (age < 0 || age > 1.3) continue;
        const q = zapdosPose(ZAP_FLAPS[k]);
        const rb = Math.hypot(q.gx, q.gy), an = Math.atan2(q.gy, q.gx);
        const a = Math.pow(1 - age / 1.3, 1.4);
        const v = ts * 11, wb = ts * 2.0;
        const rOut = rb + age * v, rIn = Math.max(0, rb - age * v);
        FX.glowPass(ctx, F, ax, ay, a, { ang: an, half: 0.42, r0: Math.max(0, rOut - wb), r1: rOut + wb });
        if (rIn > 4) FX.glowPass(ctx, F, ax, ay, a * 0.85, { ang: an, half: 0.42, r0: Math.max(0, rIn - wb), r1: rIn + wb });
        FX.glow(ctx, ax + q.gx, ay + q.gy, ts * 2.4, ts * 1.5, a * 0.5, 'rgba(255,244,170,0.9)', 'rgba(255,200,40,0.24)');
      }
    }
    // pouso: a onda corre pelos sulcos e desenha o círculo da arena
    if (t >= Z.LAND && t < Z.LAND + 3.6) {
      const age = t - Z.LAND, v = ts * 9.4, r = age * v;
      const wb = ts * 1.8;
      const a = Math.max(0, 1.2 - age * 0.35);
      if (r < F.Rd) FX.glowPass(ctx, F, ax, ay, a, { r0: Math.max(0, r - wb), r1: r + wb });
      const rimAge = age - FX.R_RING / 9.4;
      if (rimAge > 0) FX.glowPass(ctx, F, ax, ay, 1.1 * Math.exp(-rimAge * 1.9), { r0: ts * (FX.R_RING - 0.55), r1: ts * (FX.R_RING + 0.55) });
      // segundo anel, mais fraco
      const r2 = (age - 0.3) * v;
      if (r2 > 4 && r2 < F.Rd) FX.glowPass(ctx, F, ax, ay, a * 0.5, { r0: Math.max(0, r2 - wb * 0.7), r1: r2 + wb * 0.7 });
    }
    FX.drawSparks(ctx, ax, ay, ts, now, hoohCl(ga * 1.1, 0, 1));
    // luz sobre a pedra em volta da ave pousada
    const e = bossEnt();
    if (e && !intro.done && t >= Z.LAND) FX.glow(ctx, e.x, e.y, ts * 3.0, ts * 1.3, (0.35 + 0.4 * zapBristle(t)) * mewSmooth((t - Z.LAND) / 0.8), 'rgba(255,240,160,0.85)', 'rgba(255,200,40,0.24)');
    ctx.restore();
  }

  function drawZapdosAir(ctx) {
    if (!intro || intro.done || intro.dex !== ZAPDOS) return;
    const arena = arenaOf();
    if (!arena || !G.ZapdosFX) return;
    const FX = G.ZapdosFX, Z = ZAPDOS_T, t = intro.t, ts = tile(), now = performance.now() / 1000;
    const ax = arena.x, ay = arena.y;
    const e = bossEnt();
    const lowFx = !!(G.Settings && G.Settings.fx === 0);
    ctx.save();
    // raios no mar
    for (let k = 0; k < ZAP_STRIKES.length; k++) {
      const [t0, sx, sy, big] = ZAP_STRIKES[k];
      const age = t - t0;
      if (age < 0 || age > 0.62) continue;
      const x = ax + sx * ts, y = ay + sy * ts;
      const fr = Math.floor(age * 16);
      const a = age < 0.3 ? 1 : Math.max(0, 1 - (age - 0.3) / 0.32);
      if (fr % 4 !== 3) {
        const top = y - ts * 26;
        FX.drawBolt(ctx, x + (hoohCl(G.ZapdosFX.hash(k, fr, 910), 0, 1) - 0.5) * ts * 2, top, x, y, { seed: k * 53 + fr, a: a, wid: big ? 2 : 1, fork: big ? 0.5 : 0.3, jag: ts * 1.5, depth: 6 });
      }
      FX.glow(ctx, x, y, ts * (big ? 6 : 3.5), ts * (big ? 3 : 1.8), a * 0.9, 'rgba(255,250,210,0.95)', 'rgba(150,190,255,0.3)');
      // respingo: anel de células e jatos de água
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rr = age * ts * (big ? 9 : 5);
      const nn = Math.ceil(TAU * rr / (PX_Z * 3));
      for (let i = 0; i < nn; i++) {
        const an = i / nn * TAU;
        FX.cell(ctx, x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.4, i % 3 ? '#cfe8ff' : '#ffffff', a * 0.7, 2);
      }
      const ns = lowFx ? 8 : 22;
      for (let i = 0; i < ns; i++) {
        const an = FX.hash(i, k, 911) * TAU, sp = (30 + FX.hash(i, k, 912) * 80) * (big ? 1.3 : 0.8);
        const px = x + Math.cos(an) * sp * age, py = y + Math.sin(an) * sp * age * 0.3 - (age * 90 - age * age * 150) * (0.4 + FX.hash(i, k, 913));
        FX.cell(ctx, px, py, '#e6f4ff', a * 0.9, FX.hash(i, k, 914) < 0.3 ? 2 : 1);
      }
      ctx.restore();
    }
    // rastro luminoso da volta
    if (t >= Z.ENTER && t < Z.TOP) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fadeT = 1 - mewSmooth((t - Z.LAP_END) / 1.4);
      let prev = null;
      const NT = lowFx ? 30 : 64;
      for (let i = 0; i < NT; i++) {
        const tt = t - i * 0.012;
        if (tt < Z.ENTER) break;
        const q = zapdosPoseWorld(tt);
        if (!q || q.vis < 0.05) continue;
        const bh = ((e && e.bodyH) || 52) * q.sc, f = (1 - i / NT) * fadeT;
        const qy = q.y - bh * 0.5;
        FX.cell(ctx, q.x, qy, i < 16 ? '#fff7c0' : '#ffc928', f * 0.85 * q.vis, i < 24 ? 3 : 2);
        FX.cell(ctx, q.x + (FX.hash(i, 1, 920) - 0.5) * 12, qy + (FX.hash(i, 2, 920) - 0.5) * 12, '#ffd84a', f * 0.5 * q.vis, 1);
        if (prev && i % 9 === 0 && !lowFx) FX.drawBolt(ctx, prev[0], prev[1], q.x, qy, { seed: i * 31 + Math.floor(now * 14), a: f * 0.8 * q.vis, wid: 1, jag: 8, depth: 3, halo: 0.4 });
        if (i % 9 === 0) prev = [q.x, qy];
      }
      ctx.restore();
    }
    // Zapdos em voo (por cima de tudo)
    if (e && e.anim && t >= Z.ENTER && t < Z.LAND) {
      const p = zapdosPose(t);
      if (p.vis > 0.02) {
        const sc0 = intro.baseScale == null ? e.anim.scale : intro.baseScale;
        const x = ax + p.sx, y = ay + p.sy;
        e.anim.scale = sc0 * p.sc;
        const bh = (e.bodyH || 52) * p.sc;
        // batida de asa: descarga que desce até o chão
        let flapK = 0;
        for (let k = 0; k < ZAP_FLAPS.length; k++) {
          const age = t - ZAP_FLAPS[k];
          if (age >= 0 && age < 0.3) {
            flapK = Math.max(flapK, 1 - age / 0.3);
            if (p.mode === 'lap' || p.mode === 'enter') {
              FX.drawBolt(ctx, x, y - bh * 0.15, ax + p.gx, ay + p.gy, { seed: k * 37 + Math.floor(age * 22), a: (1 - age / 0.3) * p.vis, wid: 2, fork: 0.4, jag: bh * 0.4, depth: 5 });
            }
          }
        }
        ctx.save();
        ctx.globalAlpha = p.vis;
        e.anim.draw(ctx, x, y, { alpha: 1 });
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = p.vis * (0.2 + 0.3 * flapK + (t >= Z.TOP - 0.1 ? 0.25 : 0));
        e.anim.draw(ctx, x, y, { alpha: 1 });
        ctx.restore();
        e.anim.scale = sc0;
        FX.glow(ctx, x, y - bh * 0.5, bh * 1.7, bh * 1.0, (0.28 + 0.35 * flapK) * p.vis, 'rgba(255,244,170,0.85)', 'rgba(255,200,40,0.22)');
        FX.drawArcs(ctx, x, y, bh, now, (lowFx ? 0.25 : 0.55) + 0.4 * flapK + (t >= Z.TOP - 1 ? 0.3 : 0), 11, 0.7);
      }
    }
    // pousado: penas eriçadas, arcos, centelhas
    if (e && t >= Z.LAND) {
      const bh = e.bodyH || 52;
      const br = zapBristle(t), cg = zapCall(t);
      const fade = 1 - mewSmooth((t - Z.FRAME) / 1.8) * 0.5;
      const ig = mewSmooth((t - Z.LAND) / 0.5);
      if (e.anim && ig > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = ig * (0.12 + 0.28 * br + 0.18 * cg) * fade;
        e.anim.draw(ctx, e.x, e.y, { alpha: 1 });
        ctx.restore();
      }
      FX.glow(ctx, e.x, e.y - bh * 0.55, bh * 1.9, bh * 1.2, (0.12 + 0.3 * br + 0.3 * cg + zapBump(t, Z.LAND, 0.4, 0.5)) * fade, 'rgba(255,244,170,0.85)', 'rgba(255,200,40,0.22)');
      FX.drawArcs(ctx, e.x, e.y, bh, now, (0.2 + 0.8 * br + 0.4 * cg) * fade * (lowFx ? 0.5 : 1), 23, 0.62);
      // centelhas que saltam das patas no pouso e das penas
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const nb = lowFx ? 18 : 48;
      for (let i = 0; i < nb; i++) {
        const age = t - Z.LAND - FX.hash(i, 1, 930) * 0.5;
        if (age < 0 || age > 1.8) continue;
        const a0 = FX.hash(i, 2, 930) * TAU, sp = 30 + FX.hash(i, 3, 930) * 90;
        const px = e.x + Math.cos(a0) * sp * age, py = e.y - 4 + Math.sin(a0) * sp * age * 0.35 - (age * 40 - age * age * 40);
        FX.cell(ctx, px, py, age < 0.4 ? '#ffffff' : age < 1 ? '#ffe24a' : '#ffd84a', Math.max(0, 1 - age / 1.8) * 0.95, FX.hash(i, 4, 930) < 0.2 ? 2 : 1);
      }
      ctx.restore();
      // grito: onda de choque, e raios que ligam a ave às colunas
      if (t >= Z.CALL && t < Z.CALL + 1.6) {
        const age = t - Z.CALL, rr = age * ts * 9, a = (1 - age / 1.6) * 0.7;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const n = Math.ceil(TAU * rr / (PX_Z * 3));
        for (let i = 0; i < n; i++) {
          const an = i / n * TAU;
          FX.cell(ctx, e.x + Math.cos(an) * rr, e.y - bh * 0.4 + Math.sin(an) * rr * 0.62, FX.hash(i, 1, 940) < 0.3 ? '#ffffff' : '#ffe24a', a * (0.5 + 0.5 * FX.hash(i, 2, 940)), 2);
        }
        ctx.restore();
      }
      [28.7, 29.2, 29.75, 30.3].forEach((tm, k) => {
        const age = t - tm;
        if (age < 0 || age > 0.28) return;
        const pp = ZAPDOS_PILLARS[k % 4];
        FX.drawBolt(ctx, e.x, e.y - bh * 0.8, ax + (pp[0] + 0.5) * ts, ay + (pp[1] + 0.5) * ts - ts * 1.4, { seed: k * 17 + Math.floor(age * 30), a: 1 - age / 0.28, wid: 2, fork: 0.35, jag: ts * 0.9, depth: 5 });
      });
    }
    ctx.restore();
  }
  const PX_Z = 2;

  /** Colunas quebradas: ordenadas por y junto com os personagens. */
  function zapdosDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'zapdos' || !G.ZapdosFX) return [];
    if (a._zapDraw) return a._zapDraw;
    const ts = tile();
    a._zapDraw = ZAPDOS_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      if (!zapdosPilC[i]) zapdosPilC[i] = G.ZapdosFX.makePillar(i + 1, ts);
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = performance.now() / 1000, t = zapdosT();
          G.ZapdosFX.drawPillar(ctx, zapdosPilC[i], cx, cy + ts * 0.7, { flash: zapFlash(t), warm: hoohCl(zapGroove(t) * 0.7, 0, 1), shake: zapCall(t), now });
        }
      };
    });
    return a._zapDraw;
  }

  /** Rachaduras de luz, faíscas, clarões por dentro das nuvens e a sombra da ave. */
  function zapSkyFx(t) {
    const Z = ZAPDOS_T, FX = G.ZapdosFX;
    const bolts = [], sparks = [], lit = [];
    // faíscas amarelas e rachaduras de luz
    if (t > Z.SP0 - 0.5 && t < Z.SEA + 2) {
      for (let i = 0; i < 24; i++) {
        const t0 = Z.SP0 - 0.4 + FX.hash(i, 1, 950) * (Z.SP_END - Z.SP0 + 0.4);
        const age = t - t0;
        if (age < 0 || age > 0.5) continue;
        const bl = (Math.floor(age * 22) + i) % 3;
        if (bl === 2) continue;
        sparks.push({ x: 0.06 + 0.88 * FX.hash(i, 2, 950), y: 0.03 + 0.32 * FX.hash(i, 3, 950), a: 1 - age / 0.5 });
      }
      for (let i = 0; i < 10; i++) {
        const t0 = Z.SP0 + i * 0.34 + FX.hash(i, 4, 950) * 0.1, age = t - t0;
        if (age < 0 || age > 1.0) continue;
        const grow = Math.min(1, age / 0.2), a = age < 0.4 ? 1 : Math.max(0, 1 - (age - 0.4) / 0.6);
        const x0 = 0.08 + 0.84 * FX.hash(i, 5, 950), y0 = 0.04 + 0.2 * FX.hash(i, 6, 950);
        const an = Math.PI / 2 + (FX.hash(i, 7, 950) - 0.5) * 1.9, len = 0.16 + 0.2 * FX.hash(i, 8, 950);
        bolts.push({ x0, y0, x1: x0 + Math.cos(an) * len * 0.6 * grow, y1: y0 + Math.sin(an) * len * grow, seed: i * 19 + 3, a, wid: 1, fork: 0.35 });
        lit.push({ x: x0, y: y0 + len * 0.4, r: 0.16, a: a * 0.5 });
      }
    }
    // clarões da lista: iluminam a nuvem num ponto
    ZAP_FLASHES.forEach(([t0, amp], idx) => {
      const b = zapBump(t, t0, amp, 0.3);
      if (b > 0.02) lit.push({ x: 0.12 + 0.76 * FX.hash(idx, 1, 951), y: 0.06 + 0.2 * FX.hash(idx, 2, 951), r: 0.45, a: Math.min(1, b * 1.1) });
    });
    // gritos: raios de cima a baixo dentro das nuvens
    [28.7, 29.2, 29.75, 30.3, 30.85].forEach((tm, k) => {
      const age = t - tm;
      if (age < 0 || age > 0.3) return;
      const fr = Math.floor(age * 18);
      if (fr % 3 === 2) return;
      const x = 0.12 + 0.76 * FX.hash(k, 1, 952);
      bolts.push({ x0: x, y0: 0, x1: x + (FX.hash(k, 2, 952) - 0.5) * 0.12, y1: 0.4 + 0.2 * FX.hash(k, 3, 952), seed: k * 29 + fr, a: 1 - age / 0.3, wid: 2, fork: 0.5 });
    });
    return { bolts, sparks, lit };
  }

  function drawZapdosOverlay(ctx, w, h) {
    const FX = G.ZapdosFX, Z = ZAPDOS_T, t = zapdosT(), now = performance.now() / 1000;
    const fl = zapFlash(t), I = zapWindI(t);
    let cover = 0.3 + 0.55 * mewSmooth(t / 6);
    if (t > Z.LAP0) cover = lerp(cover, 0.82, mewSmooth((t - Z.LAP0) / 2));
    if (t > Z.CALL) cover = lerp(cover, 0.9, mewSmooth((t - Z.CALL) / 0.8));
    if (t > Z.CALL_END) cover = lerp(cover, 0.52, mewSmooth((t - Z.CALL_END) / 2.4));
    if (t > Z.FRAME) cover = lerp(cover, 0.42, mewSmooth((t - Z.FRAME) / 2));
    const sky = zapSkyFx(t);
    const shadow = null;
    FX.drawSky(ctx, w, h, { now, cover, drift: 0.5 + 1.8 * I, bolts: sky.bolts, sparks: sky.sparks, lit: sky.lit, flash: fl * 0.9, shadow });
    FX.drawWind(ctx, w, h, now, I * (t < Z.LAND ? 0.9 : 0.55));
    let dark = 0.4 + 0.16 * mewSmooth((t - 4) / 4);
    if (t > Z.SEA) dark = lerp(dark, 0.48, mewSmooth((t - Z.SEA) / 1.5));
    if (t > Z.LAND) dark = lerp(dark, 0.36, mewSmooth((t - Z.LAND) / 1.8));
    if (t > Z.FRAME) dark = lerp(dark, 0.27, mewSmooth((t - Z.FRAME) / 2));
    FX.drawGrade(ctx, w, h, { dark: dark * (1 - fl * 0.35), flash: Math.min(0.5, fl * 0.3) });
  }

  /* ====================== CELEBI ======================
   * "A Voz da Floresta". Clareira de pedra antiga e seca; uma folha cai, toca o chão e sobe
   * ao contrário; vaga-lumes e sons de floresta; o ar se distorce e abre um portal oval com
   * uma floresta antiga; Celebi sai da luz, flutua ao centro e dá uma volta; solta uma
   * semente que racha a pedra e dela nasce a vegetação em círculo; por um instante a pedra
   * aparece coberta de musgo (outra época); Celebi encara, uma onda de luz passa, as folhas
   * formam um anel e se desfazem; a câmera abre para a luta. Tudo sai de intro.t. */
  const CELEBI_T = {
    LEAF: 0.3, TOUCH: 2.4, RISE_END: 5.0,
    MOTES: 2.6, BIRDS: 3.3, SHIMMER: 4.3, PORTAL: 5.0, VISION: 5.7,
    OUT: 6.4, CENTER: 8.0, CLOSE: 7.9, LAP_END: 9.4,
    SEED: 9.4, HIT: 10.2, GROW_END: 13.3,
    ERAS: 13.4, ERAS_END: 14.6, STARE: 14.6,
    WAVE: 15.4, WAVE_END: 17.3, RING: 16.8, BREAK: 18.0, FRAME: 18.6, END: 20.0
  };
  const CELEBI_BIRDS = [3.3, 4.0, 4.6, 5.4, 6.3, 7.2, 8.2, 9.3, 10.6, 11.6, 12.5, 13.9];
  const CELEBI_HAND = { x: 11, y: 8 };

  function celebiHoverY(t) { return Math.sin(t * 2.3) * 2.2; }

  /** Pose do Celebi: pé no chão (gx, gy) relativo ao centro, altura `lift`, giro, direção e alpha. */
  function celebiPose(t, bh) {
    const T = CELEBI_T, ts = tile();
    const o = { show: false, gx: 0, gy: 0, lift: 0, rot: 0, dir: 0, spd: 1.8, alpha: 0, cx: 0, cy: 0 };
    const k = 0.42 * bh;
    let cx = 0, cy = -2.1 * ts, lift = 40;
    if (t < T.OUT) return o;
    o.show = true;
    o.alpha = mewSmooth((t - T.OUT) / 0.55);
    if (t < T.CENTER) {
      const u = mewSmooth((t - T.OUT) / (T.CENTER - T.OUT));
      cx = Math.sin(u * Math.PI) * 0.55 * ts;
      cy = lerp(-2.1 * ts, -0.35 * ts, u) + celebiHoverY(t);
      lift = lerp(40, 26, u);
      o.dir = 0;
      o.rot = Math.sin(u * Math.PI) * 0.1;
      o.spd = 2.2;
    } else if (t < T.LAP_END) {
      const u = mewSmooth((t - T.CENTER) / (T.LAP_END - T.CENTER));
      const an = Math.PI / 2 + u * TAU;
      cx = Math.cos(an) * 1.7 * ts;
      cy = -1.1 * ts + Math.sin(an) * 0.75 * ts + celebiHoverY(t) * 0.7;
      lift = 26 + Math.sin(u * Math.PI) * 4;
      const vx = -Math.sin(an) * 1.7, vy = Math.cos(an) * 0.75;
      o.dir = G.Sprites.dirFromAngle(Math.atan2(vy, vx));
      o.rot = -vx * 0.04 * Math.sin(u * Math.PI);
      o.spd = 1.9;
    } else {
      cx = 0;
      cy = -0.35 * ts + celebiHoverY(t);
      lift = 26;
      o.dir = 0;
      o.spd = 1.7;
      if (t >= T.STARE) { o.spd = 1.5; lift = 26 + 2 * mewSmooth((t - T.STARE) / 1.2); }
      if (t >= T.WAVE) lift = 28 + 2.5 * mewSmooth((t - T.WAVE) / 1.2);
      if (t >= T.RING) { lift = lerp(30.5, 36, mewSmooth((t - T.RING) / 1.0)); o.spd = 1.2; }
      if (t >= T.BREAK) lift = lerp(36, 30, mewSmooth((t - T.BREAK) / 0.8));
    }
    o.cx = cx; o.cy = cy; o.lift = lift;
    o.gx = cx;
    o.gy = cy + k + lift;
    if (t >= T.FRAME) {
      // fixa o pé no chão e baixa o corpo até o nível da luta
      const hold = celebiPose(T.FRAME - 0.001, bh);
      const u = mewSmooth((t - T.FRAME) / Math.max(0.2, T.END - 0.25 - T.FRAME));
      o.gx = hold.gx; o.gy = hold.gy;
      o.lift = hold.lift * (1 - u);
      o.cx = o.gx; o.cy = o.gy - k - o.lift;
      o.rot = 0.16 * mewSmooth((t - T.FRAME) / 0.9);
      o.spd = 1.5;
      o.dir = 0;
    }
    return o;
  }

  function celebiEra(t) {
    const T = CELEBI_T, u = t - T.ERAS, len = T.ERAS_END - T.ERAS;
    if (u < 0 || u > len) return 0;
    return u < len * 0.32 ? mewSmooth(u / (len * 0.32)) : u < len * 0.62 ? 1 : 1 - mewSmooth((u - len * 0.62) / (len * 0.38));
  }
  const CELEBI_WAVE_V = () => tile() * 6.4;
  /** Brilho de uma coroa de onda de raio R (px) lançada em WAVE. */
  function celebiWaveGlow(t, R, decay) {
    const tp = CELEBI_T.WAVE + R / CELEBI_WAVE_V();
    return t < tp ? 0 : Math.exp(-(t - tp) * decay);
  }
  function celebiPortalS(t) {
    const T = CELEBI_T;
    if (t < T.PORTAL) return 0;
    const open = t < T.PORTAL + 1.5 ? Math.min(1.0, 1 - Math.pow(1 - (t - T.PORTAL) / 1.5, 3)) : 1;
    const cl = t < T.CLOSE ? 0 : mewSmooth((t - T.CLOSE) / 1.4);
    return open * (1 - cl);
  }

  function celebiOnce(key, fn) {
    if (intro.fired[key]) return;
    intro.fired[key] = 1;
    fn();
  }

  function celebiSound(t, plan) {
    const A = G.Audio, T = CELEBI_T;
    if (!A || !A.celebiAir) return;
    if (t >= T.RING + 0.1) { A.celebiAir(-1, -1, 0); return; }
    let rust = t < T.MOTES ? 0.0015 : lerp(0.004, 0.011, mewSmooth((t - T.MOTES) / 3));
    let pulse = t < T.BIRDS ? 0 : 0.0035 * mewSmooth((t - T.BIRDS) / 2) + 0.005 * mewSmooth((t - T.PORTAL) / 2);
    if (t >= T.WAVE) {
      const u = mewSmooth((t - T.WAVE) / 1.0);
      rust = lerp(rust, 0.034, u);
      pulse = lerp(pulse, 0.018, u);
    }
    const freq = 494 + (Math.sin(t * 0.35) * 0.5 + 0.5) * (587 - 494);
    A.celebiAir(rust, pulse, freq);
  }

  function updateCelebiIntro(dt, arena) {
    const T = CELEBI_T, FX = G.CelebiFX;
    if (!intro.plan) intro.plan = FX.makePlan(tile(), T, CELEBI_PILLARS);
    const plan = intro.plan;
    intro.mark = T;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio;
    celebiSound(t, plan);
    if (A && !intro.seeked) {
      CELEBI_BIRDS.forEach((bt, i) => { if (t >= bt) celebiOnce('bird' + i, () => A.celebiBird && A.celebiBird(i % 3)); });
      if (t >= T.TOUCH) celebiOnce('touch', () => A.celebiTick && A.celebiTick());
      if (t >= T.TOUCH + 0.25) celebiOnce('rewind', () => A.celebiRewind && A.celebiRewind());
      if (t >= T.SHIMMER) celebiOnce('shimmer', () => A.celebiShimmer && A.celebiShimmer());
      if (t >= T.PORTAL) celebiOnce('portal', () => { A.celebiPortal && A.celebiPortal(); if (G.Camera) G.Camera.kick(0.25); });
      if (t >= T.OUT) celebiOnce('out', () => A.celebiOut && A.celebiOut());
      if (t >= T.CLOSE) celebiOnce('close', () => A.celebiRewind && A.celebiRewind());
      if (t >= T.SEED) celebiOnce('seed', () => A.celebiTick && A.celebiTick());
      if (t >= T.HIT) celebiOnce('hit', () => { A.celebiBloom && A.celebiBloom(); if (G.Camera) G.Camera.kick(0.3); });
      if (t >= T.ERAS) celebiOnce('era', () => A.celebiEra && A.celebiEra());
      if (t >= T.WAVE) celebiOnce('wave', () => { A.celebiWave && A.celebiWave(); if (G.Camera) G.Camera.kick(0.3); });
      if (t >= T.RING) celebiOnce('ring', () => A.celebiRing && A.celebiRing());
      if (t >= T.BREAK) celebiOnce('dust', () => A.celebiDust && A.celebiDust());
    }
    const e = bossEnt();
    const bh = (e && e.bodyH) || 40;
    const pose = celebiPose(t, bh);
    intro.pose = pose;
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + pose.gx;
      e.y = arena.y + pose.gy;
      e.jumpLift = pose.lift;
      e.anim.once = false;
      e.anim.loop('Idle', pose.spd);
      e.anim.dir = pose.dir;
      e.anim.update(dt);
      e.cineHide = !pose.show;
      const wrap = 1 - mewSmooth((t - T.OUT) / 1.4);
      e.cineXform = pose.show ? { rot: pose.rot, flip: false, alpha: pose.alpha, ground: e.y, rim: wrap * 0.9 } : null;
    }
    if (G.Camera) {
      const goal = celebiCam(t, arena, pl, pose);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < T.END) return;
    intro.done = true;
    G.Grace.start();
    celebiKept = { plan, t0: performance.now() / 1000 };
    arena.cine = null;
    if (e) {
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.celebiAir) A.celebiAir(-1, -1, 0);
    if (!intro.fired.announce) {
      intro.fired.announce = 1;
      if (A) A.sfx('boss');
      const nm = e && e.name ? e.name : 'Celebi';
      const shiny = e && e.shiny ? ' shiny' : '';
      if (G.Spawner) G.Spawner.say('¡' + nm + shiny + ' te esperaba en la grieta!', 3.2);
    }
  }

  function celebiCam(t, arena, pl, pose) {
    const T = CELEBI_T, ts = tile();
    const px = pl ? pl.x : arena.x, py = pl ? pl.y : arena.y + ts * 6;
    if (t < T.MOTES) return { x: arena.x, y: arena.y - ts * 0.9, z: 0.86, k: 1.2 };
    if (t < T.SHIMMER) return { x: arena.x, y: arena.y - ts * 1.1, z: lerp(0.86, 1.0, mewSmooth((t - T.MOTES) / (T.SHIMMER - T.MOTES))), k: 1.3 };
    if (t < T.OUT) return { x: arena.x, y: arena.y - ts * 1.7, z: lerp(1.0, 1.42, mewSmooth((t - T.SHIMMER) / (T.OUT - T.SHIMMER))), k: 1.5 };
    if (t < T.LAP_END) return { x: arena.x + pose.cx * 0.3, y: arena.y - ts * 1.05 + pose.cy * 0.2, z: lerp(1.42, 1.3, mewSmooth((t - T.OUT) / 3)), k: 1.7 };
    if (t < T.HIT) return { x: arena.x, y: arena.y - ts * 0.3, z: lerp(1.3, 1.1, mewSmooth((t - T.SEED) / (T.HIT - T.SEED))), k: 1.8 };
    if (t < T.ERAS) return { x: arena.x, y: arena.y + ts * 0.5, z: lerp(1.0, 0.86, mewSmooth((t - T.HIT) / (T.ERAS - T.HIT))), k: 1.3 };
    if (t < T.STARE) return { x: arena.x, y: arena.y, z: 0.84, k: 1.5 };
    if (t < T.WAVE) return { x: arena.x, y: arena.y - ts * 0.55, z: lerp(0.84, 1.55, mewSmooth((t - T.STARE) / (T.WAVE - T.STARE))), k: 1.6 };
    if (t < T.RING) return { x: arena.x, y: arena.y - ts * 0.55, z: lerp(1.55, 1.3, mewSmooth((t - T.WAVE) / (T.RING - T.WAVE))), k: 1.5 };
    if (t < T.FRAME) return { x: arena.x, y: arena.y - ts * 0.75, z: lerp(1.3, 1.45, mewSmooth((t - T.RING) / (T.FRAME - T.RING))), k: 1.7 };
    const u = mewSmooth((t - T.FRAME) / Math.max(0.2, T.END - T.FRAME));
    return { x: lerp(arena.x, arena.x, u), y: lerp(arena.y - ts * 0.75, arena.y + ts * 2.6, u), z: lerp(1.45, 0.86, Math.min(1, u * 1.4)) + 0.14 * mewSmooth((t - (T.END - 0.8)) / 0.8), k: 1.9 };
  }

  /** Sobe o tempo (relógio) do desenho: ao vivo, intro.t; depois, o tempo corrido. */
  function celebiNow() {
    const a = arenaOf();
    if (!a || a.dex !== CELEBI || a.pvp || !G.CelebiFX) return null;
    const live = intro && !intro.done && intro.dex === CELEBI && intro.plan;
    if (live) return { a, plan: intro.plan, t: intro.t, live: true };
    if (celebiKept) return { a, plan: celebiKept.plan, t: CELEBI_T.END + (performance.now() / 1000 - celebiKept.t0), live: false };
    return null;
  }
  let celebiFloorCache = null;
  function celebiFloor() {
    if (!celebiFloorCache) celebiFloorCache = G.CelebiFX.makeFloor(tile());
    return celebiFloorCache;
  }

  function celebiLean(plan, t) {
    const T = CELEBI_T, ts = plan.ts;
    if (t < T.WAVE || t > T.WAVE_END + 2.5) return null;
    const v = CELEBI_WAVE_V();
    return (x, y) => {
      const d = Math.hypot(x, y), Rw = (t - T.WAVE) * v;
      const dd = Rw - d;
      const k = Math.exp(-Math.pow(dd / (ts * 0.9), 2)) + (dd > 0 ? 0.7 * Math.exp(-dd / (ts * 3)) * Math.exp(-(t - T.WAVE_END) * 0.4) : 0);
      return k * 3.4 * (x >= 0 ? 1 : -1);
    };
  }

  function drawCelebiFloor(ctx) {
    const now = celebiNow();
    if (!now) return;
    const { a, plan, live } = now;
    const t = now.t, FX = G.CelebiFX, T = CELEBI_T, ts = tile();
    const ax = a.x, ay = a.y, wall = performance.now() / 1000;
    const F = celebiFloor();
    ctx.save();
    FX.drawFloorBase(ctx, F, ax, ay);
    // outra época: musgo e capim sobre a pedra, num instante
    const era = live ? celebiEra(t) : 0;
    if (era > 0.01) {
      FX.drawMoss(ctx, F, ax, ay, era);
      FX.glow(ctx, ax, ay, ts * 10, ts * 9, era * 0.2, 'rgba(255,225,130,0.8)', 'rgba(200,190,80,0.2)');
    }
    // brilho dos entalhes: medalhão, relógio, glifos e pontos
    const pst = live ? (t >= T.HIT ? Math.max(0.9 * Math.exp(-(t - T.HIT) / 1.3), 0.3 * Math.min(1, (t - T.HIT) / 1.2)) : 0) : 0.2 + 0.06 * Math.sin(wall * 1.6);
    const hand = (live ? t : wall) * 1.9;
    const portalOn = live && t >= T.PORTAL && t < T.CLOSE + 1.4;
    FX.drawFloorGlow(ctx, F, ax, ay, {
      crestB: live ? Math.min(1, pst + (t >= T.WAVE ? 0.55 * celebiWaveGlow(t, 0, 0.7) : 0) + (t >= T.RING && t < T.BREAK + 1.5 ? 0.45 * mewSmooth((t - T.RING) / 0.8) : 0) + (era > 0 ? 0.2 * era : 0)) : pst,
      tickB: th => {
        let b = live ? celebiWaveGlow(t, ts * 7.55, 0.9) : 0;
        if (portalOn) {
          const diff = (((hand - th) % TAU) + TAU) % TAU;
          b = Math.max(b, diff < 1.0 ? (1 - diff) * 0.9 : 0.08);
        } else if (!live) b = Math.max(b, 0.1 + 0.04 * Math.sin(wall + th * 3));
        return b;
      },
      glyphB: th => (live ? celebiWaveGlow(t, ts * 9.36, 0.8) * 0.95 + (t >= T.RING ? 0.4 * mewSmooth((t - T.RING) / 1.2) * (1 - mewSmooth((t - T.BREAK - 0.8) / 1.5)) : 0) : 0.1 + 0.05 * Math.sin(wall * 0.9 + th * 5)),
      dotB: th => (live ? Math.max(celebiWaveGlow(t, ts * 3.1, 1.0), t >= T.HIT ? 0.5 * Math.exp(-(t - T.HIT - (ts * 3.1) / (ts * 7)) * 1.2) * (t >= T.HIT + (ts * 3.1) / (ts * 7) ? 1 : 0) : 0) : 0.08)
    });
    FX.drawCracks(ctx, ax, ay, plan, t);
    const o = { live, now: wall, lean: live ? celebiLean(plan, t) : null };
    if (live) {
      o.flowerStage = (p, tt) => {
        if (!p.blink || tt < T.ERAS + 0.1 || tt > T.ERAS_END + 0.2) return null;
        const u = (tt - T.ERAS - 0.1) / 1.1;
        return u < 0.25 ? 3 : u < 0.45 ? 1 : u < 0.7 ? 2 : 3;
      };
    }
    FX.drawVines(ctx, ax, ay, plan, t, o);
    FX.drawPlants(ctx, ax, ay, plan, t, o);
    FX.drawCenterSprout(ctx, ax, ay, plan, t, live, wall);
    if (live) {
      // portal: a floresta antiga fica atrás do Celebi
      const s = celebiPortalS(t);
      if (s > 0.02) {
        const px = ax, py = ay - 2.1 * ts;
        const vis = mewSmooth((t - T.VISION) / 0.9);
        const glitch = (t > T.VISION && t < T.VISION + 0.5) || (t > T.OUT - 0.4 && t < T.OUT + 0.1) ? 0.35 : 0;
        FX.drawPortalLight(ctx, px, ay - 0.3 * ts, py, s, 0.6 + 0.4 * vis);
        FX.drawPortalBody(ctx, px, py, t, s, vis, glitch);
        FX.drawPortalRim(ctx, px, py, t, s, 1);
        FX.drawPortalLeaves(ctx, px, py, t, s, 1);
      }
      // onda de luz no chão
      if (t >= T.WAVE && t < T.WAVE_END + 0.2) {
        const R = (t - T.WAVE) * CELEBI_WAVE_V();
        FX.drawWaveRing(ctx, ax, ay, ts, R, (1 - mewSmooth((R - ts * 6) / (ts * 5))) * 0.85);
      }
      // anel de folhas: metade de trás
      const e = bossEnt();
      if (e && t >= T.RING) {
        const cx = e.x, cy = e.y - (e.jumpLift || 0) - (e.bodyH || 40) * 0.42 + 6;
        FX.drawLeafRing(ctx, cx, cy, t, mewSmooth((t - T.RING) / 1.1), mewSmooth((t - T.BREAK) / 1.0), 0, (e.bodyH || 40) * 0.9);
      }
    }
    ctx.restore();
  }

  function drawCelebiAir(ctx) {
    const now = celebiNow();
    if (!now || !now.live) return;
    const { a, plan } = now;
    const t = now.t, FX = G.CelebiFX, T = CELEBI_T, ts = tile();
    const ax = a.x, ay = a.y;
    const e = bossEnt();
    ctx.save();
    FX.drawFallingLeaf(ctx, ax, ay, plan, t);
    FX.drawMotes(ctx, ax, ay, plan, t);
    if (t >= T.SHIMMER && t < T.PORTAL + 0.8) FX.drawShimmer(ctx, ax, ay - 2.1 * ts, t, mewSmooth((t - T.SHIMMER) / 0.7) * (1 - mewSmooth((t - T.PORTAL - 0.2) / 0.6)));
    if (e && t >= T.OUT) {
      const bh = e.bodyH || 40;
      const cx = e.x, cy = e.y - (e.jumpLift || 0) - bh * 0.42;
      // luz que envolve Celebi ao sair do portal
      const wrap = 1 - mewSmooth((t - T.OUT) / 1.5);
      FX.glow(ctx, cx, cy, bh * 1.1, bh * 0.95, 0.18 + wrap * 0.5, 'rgba(240,255,170,0.9)', 'rgba(120,210,90,0.24)');
      const posAt = tt => { const p = celebiPose(tt, bh); return p.show ? { x: ax + p.cx, y: ay + p.cy } : null; };
      FX.drawArcs(ctx, posAt, t, (t < T.LAP_END + 0.6 ? 1 : 0.25) * mewSmooth((t - T.OUT) / 0.6) * (t > T.RING ? 0 : 1));
      // semente
      if (t >= T.SEED && t < T.HIT) {
        const u = (t - T.SEED) / (T.HIT - T.SEED);
        const x0 = cx + CELEBI_HAND.x, y0 = cy + CELEBI_HAND.y;
        const gx = ax + plan.C.x, gy = ay + plan.C.y;
        FX.drawSeed(ctx, lerp(x0, gx, u * 0.9 + 0.1 * u * u) + Math.sin(u * 5) * 2, lerp(y0, gy - 2, u * u), t, 1);
      }
      // olhar atento
      if (t >= T.STARE && t < T.RING) {
        const k = mewSmooth((t - T.STARE) / 0.8) * (1 - mewSmooth((t - T.RING) / 0.4));
        FX.glow(ctx, cx, cy, bh * 1.3, bh * 1.1, k * 0.2, 'rgba(230,255,150,0.8)', 'rgba(110,200,80,0.18)');
      }
      if (t >= T.RING && t < T.BREAK + 1.5) {
        const k = mewSmooth((t - T.RING) / 0.9) * (1 - mewSmooth((t - T.BREAK) / 1.2));
        FX.glow(ctx, cx, cy, bh * 1.5, bh * 1.2, k * 0.42, 'rgba(250,255,190,0.9)', 'rgba(140,220,90,0.26)');
      }
      FX.drawLeafRing(ctx, cx, cy + 6, t, mewSmooth((t - T.RING) / 1.1), mewSmooth((t - T.BREAK) / 1.0), 1, bh * 0.9);
    }
    // folhas subindo em espiral depois da onda
    if (t >= T.WAVE) FX.drawLeafBits(ctx, ax, ay, plan, t, CELEBI_WAVE_V(), T.WAVE);
    // chuvisco de luz do portal
    if (t >= T.PORTAL && t < T.CLOSE + 1.4) {
      const s = celebiPortalS(t);
      FX.drawPortalLight(ctx, ax, ay - 2.1 * ts, ay - 0.1 * ts, s * 0.8, 0.22);
    }
    ctx.restore();
  }

  function drawCelebiOverlay(ctx, w, h) {
    if (!intro || intro.dex !== CELEBI) return;
    const t = intro.t, T = CELEBI_T, FX = G.CelebiFX;
    const dry = 0.92 * (1 - mewSmooth((t - T.MOTES) / (T.OUT + 0.6 - T.MOTES)));
    let dim = t < T.PORTAL ? 0.42 : lerp(0.42, 0.2, mewSmooth((t - T.PORTAL) / 1.5));
    if (t >= T.STARE) dim = lerp(dim, 0.4, mewSmooth((t - T.STARE) / 0.9));
    if (t >= T.WAVE) dim = lerp(dim, 0.18, mewSmooth((t - T.WAVE) / 1.0));
    if (t >= T.BREAK) dim = lerp(dim, 0, mewSmooth((t - T.BREAK) / (T.FRAME + 0.8 - T.BREAK)));
    const gl = Math.max(celebiPortalS(t) * 0.7, t >= T.WAVE ? 0.5 * (1 - mewSmooth((t - T.WAVE) / 2.4)) : 0);
    FX.drawVeil(ctx, w, h, dry, dim, gl, t);
    let a = 0;
    if (t >= T.HIT) a += 0.22 * Math.exp(-(t - T.HIT) / 0.4);
    if (t >= T.WAVE) a += 0.1 * Math.exp(-(t - T.WAVE) / 0.5);
    if (t >= T.BREAK) a += 0.16 * Math.exp(-(t - T.BREAK) / 0.4);
    if (a > 0.004) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, a);
      ctx.fillStyle = '#eaffc0';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  /** Pilares antigos: ordenados por y junto aos personagens. Musgo e flores nascem neles. */
  function celebiDrawables() {
    const a = arenaOf();
    if (!a || a.dex !== CELEBI || a.pvp || !G.CelebiFX) return [];
    if (a._celebiDraw) return a._celebiDraw;
    const ts = tile();
    a._celebiDraw = CELEBI_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts;
      const cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = performance.now() / 1000;
          const T = CELEBI_T;
          let moss = 0, era = 0, lit = 0.12 + 0.05 * Math.sin(now * 1.3 + i), bloom = 0;
          if (intro && intro.dex === CELEBI && !intro.done && intro.plan) {
            const t = intro.t;
            moss = mewSmooth((t - T.HIT - 0.4) / (T.GROW_END - T.HIT));
            bloom = mewSmooth((t - T.HIT - 1.4) / 2.6);
            era = celebiEra(t);
            const pdist = Math.hypot(cx - a.x, cy - a.y - ts * 0.55);
            lit = Math.max(t >= T.HIT ? 0.55 * Math.exp(-(t - T.HIT - pdist / (ts * 7)) * 0.9) * (t >= T.HIT + pdist / (ts * 7) ? 1 : 0) : 0,
              celebiWaveGlow(t, pdist, 0.7) * 0.9, t >= T.RING ? 0.5 * mewSmooth((t - T.RING) / 1) * (1 - mewSmooth((t - T.BREAK) / 1.8)) : 0, lit * 0.4);
            if (t < T.MOTES) { moss = 0; bloom = 0; }
          } else if (celebiKept) { moss = 1; bloom = 1; }
          G.CelebiFX.drawPillar(ctx, cx, cy, ts, i, now, moss, era, lit, bloom);
        }
      };
    });
    return a._celebiDraw;
  }


  /* ====================== MEW ======================
   * "A Presença Impossível". Santuário Psíquico, escuro e quieto: o som some, os cristais
   * perdem o brilho e as partículas param no ar; um ponto de luz vira esfera de vidro rosa
   * com uma silhueta dentro e se fecha; Mew surge atrás do jogador, de cabeça para baixo,
   * inclina a cabeça e é refletido nos cristais; dispara rente ao chão, em espiral e em
   * zigue-zague entre blocos e cristais; para no centro e três imagens repetem seus gestos
   * com atraso (duas somem, uma volta para ele); de olhos fechados, uma onda de luz corre
   * pelas linhas gravadas do piso e a poeira sobe; abre os olhos, a cauda faz um arco, a luz
   * se concentra e se dissipa; a câmera abre, ele dá um passo e a música começa. Tudo sai de
   * intro.t (debugSeek funciona). */
  const MEW_BEHIND = [0, 6.2];
  const MEW_COPY_HOME = [[-6.3, -3.7], [5.5, -1.7], [0, 1.9]];
  const MEW_COPY_DELAY = [0.56, 0.84, 0.28];
  const MEW_COPY_AT = [0, 0.25, 0.5];
  let mewPlanCache = null;
  let mewFloorCache = null;

  function mewPlan() {
    if (!mewPlanCache || mewPlanCache.ts !== tile()) mewPlanCache = G.MewFX.makePlan(tile(), MEW_T, MEW_CRYSTALS, MEW_BEHIND);
    return mewPlanCache;
  }
  function mewFloor() {
    if (!mewFloorCache || mewFloorCache.ts !== tile()) mewFloorCache = G.MewFX.makeFloor(tile());
    return mewFloorCache;
  }
  const mewWaveV = () => tile() * 3.3;

  function mewNow() {
    const a = arenaOf();
    if (!a || a.dex !== MEW || a.pvp || !G.MewFX) return null;
    if (intro && !intro.done && intro.dex === MEW) return { a, t: intro.t, live: true };
    const wall = performance.now() / 1000;
    if (!a._mewT0) a._mewT0 = wall;
    return { a, t: MEW_T.END + (wall - a._mewT0), live: false };
  }
  /** Tempo próprio das partículas: pára no ar entre FREEZE e FREEZE_END. */
  function mewTau(t) {
    const F0 = MEW_T.FREEZE, F1 = MEW_T.FREEZE_END;
    return t - G.U.clamp(t - F0, 0, F1 - F0);
  }

  /** Gesto do Mew (s = segundos desde o início): inclina, pula, dá uma cambalhota e balança. */
  function mewGesture(s) {
    const o = { dy: 0, rot: 0 };
    if (s < 0) return o;
    o.rot -= Math.sin(G.U.clamp(s / 1.0, 0, 1) * Math.PI) * 0.38;
    if (s > 1.0 && s < 1.7) o.dy += Math.sin((s - 1.0) / 0.7 * Math.PI) * 15;
    if (s > 1.5) {
      o.rot += mewSmooth((s - 1.5) / 0.8) * TAU;
      if (s < 2.3) o.dy += Math.sin((s - 1.5) / 0.8 * Math.PI) * 10;
    }
    if (s > 2.4 && s < 3.0) o.rot += Math.sin((s - 2.4) * 14) * 0.14 * (1 - (s - 2.4) / 0.6);
    return o;
  }

  /** Esfera de vidro: posição relativa ao centro, raio, achatamento e brilho. */
  function mewOrbState(t) {
    const T = MEW_T, ts = tile();
    if (t < T.SPARK || t > T.GONE + 1.0) return null;
    const bob = Math.sin(t * 2.4) * 2.2;
    const o = { x: 0, y: -(30 + 6 * mewSmooth((t - T.SPARK) / 2.5)) + bob, r: 0, sx: 1, sy: 1, L: 0, sil: 0, vanish: 0 };
    if (t < T.ORB) {
      const u = (t - T.SPARK) / (T.ORB - T.SPARK);
      o.r = 1.2 + 12.8 * Math.pow(u, 1.6);
      o.L = mewSmooth(u * 1.2);
    } else o.r = 14, o.L = 1;
    if (t >= T.SIL) o.sil = mewSmooth((t - T.SIL) / 0.45) * (1 - mewSmooth((t - (T.SHUT - 0.1)) / 0.4)) * (0.78 + 0.22 * Math.sin(t * 7));
    if (t >= T.SHUT) {
      const v = mewSmooth((t - T.SHUT) / (T.GONE - T.SHUT));
      o.sx = 1 - 0.95 * v;
      o.sy = 1 + 0.18 * v;
      o.L = 1 - 0.25 * v;
    }
    if (t >= T.GONE) { o.r = 0; o.L = 0; o.vanish = (t - T.GONE) / 0.9; }
    return o;
  }

  /** Pose do Mew: pé no chão (gx, gy) relativo ao centro, altura `lift`, giro, direção. */
  function mewPose(t) {
    const T = MEW_T, ts = tile(), plan = mewPlan();
    const o = { show: false, gx: 0, gy: 0, lift: 0, rot: 0, alpha: 1, dir: 0, spd: 0.9, anim: 'Idle', eyes: false, smile: false, glow: 0, aura: 0 };
    if (t < T.BEHIND) return o;
    o.show = true;
    const bob = Math.sin(t * 2.1);
    if (t < T.DASH) {
      // atrás do jogador, de cabeça para baixo
      const look = t >= T.LOOK ? Math.sin(mewSmooth((t - T.LOOK) / 1.5) * Math.PI) * 0.46 : 0;
      o.gx = MEW_BEHIND[0] * ts + Math.sin(t * 1.1) * 5;
      o.gy = MEW_BEHIND[1] * ts;
      o.lift = 24 + bob * 3 * (1 - mewSmooth((t - (T.DASH - 0.4)) / 0.4));
      o.rot = Math.PI + Math.sin(t * 1.25) * 0.2 + look;
      o.alpha = mewSmooth((t - T.BEHIND) / 0.45);
      o.spd = 0.7;
      o.dir = 0;
    } else if (t < T.DASH_END) {
      const p = plan.pose(t);
      o.gx = p.x; o.gy = p.y; o.lift = p.z;
      o.anim = 'Walk';
      o.spd = 1.4;
      const sp = Math.hypot(p.vx, p.vy);
      o.dir = sp > 24 ? G.Sprites.dirFromAngle(Math.atan2(p.vy, p.vx)) : 0;
      o.rot = G.U.clamp(p.vx * 0.0011, -0.34, 0.34) + Math.PI * (1 - mewSmooth((t - T.DASH) / 0.38));
    } else {
      const pe = plan.pose(T.DASH_END);
      const k = mewSmooth((t - T.DASH_END) / 0.7);
      o.gx = lerp(pe.x, 0, k);
      o.gy = lerp(pe.y, -0.32 * ts, k);
      o.lift = lerp(pe.z, 20, k) + bob * 2.5;
      o.spd = 0.9;
      const g = mewGesture(t - T.GESTURE);
      o.lift += g.dy;
      o.rot = g.rot;
      if (t >= T.EYES && t < T.OPEN) {
        o.eyes = true;
        o.lift += 12 * mewSmooth((t - T.EYES) / 1.6);
        o.aura = 0.9 * mewSmooth((t - T.WAVE) / 0.5);
        o.spd = 0.35;
      }
      if (t >= T.OPEN) {
        o.lift += 12 * (1 - mewSmooth((t - T.OPEN) / 1.4));
        o.spd = 0.85;
        o.aura = 0.5 * (1 - mewSmooth((t - T.OPEN) / 1.0));
      }
      if (t >= T.GLOW && t < T.GLOW_END) o.glow = Math.sin((t - T.GLOW) / (T.GLOW_END - T.GLOW) * Math.PI);
      if (t >= T.FRAME) {
        const u = mewSmooth((t - T.FRAME) / (T.END - T.FRAME));
        o.gy += 14 * u;
        o.lift -= 4 * u;
        o.smile = true;
      }
    }
    return o;
  }

  /** Imagens do Mew (cópias): posição, gesto atrasado, aparecer, piscar e voltar. */
  function mewCopies(t) {
    const T = MEW_T, ts = tile(), out = [];
    if (t < T.COPIES || t > T.MERGE + 1.0) return out;
    const real = mewPose(t);
    for (let i = 0; i < 3; i++) {
      const born = T.COPIES + MEW_COPY_AT[i];
      if (t < born) continue;
      const g = mewGesture(t - T.GESTURE - MEW_COPY_DELAY[i]);
      let x = MEW_COPY_HOME[i][0] * ts, y = MEW_COPY_HOME[i][1] * ts;
      let al = 0.62 * mewSmooth((t - born) / 0.35);
      if (i < 2 && t >= T.SIDE_OFF) {
        const v = (t - T.SIDE_OFF - i * 0.12) / 0.8;
        al = v >= 1 ? 0 : al * (Math.sin(Math.max(0, v) * Math.PI * 6) > 0 ? 1 : 0.08) * (1 - v * 0.35);
      }
      let merge = 0;
      if (i === 2 && t >= T.MERGE) {
        merge = mewSmooth((t - T.MERGE) / 0.7);
        x = lerp(x, real.gx, merge);
        y = lerp(y, real.gy, merge);
        al *= 1 - mewSmooth((merge - 0.72) / 0.28);
      }
      if (al <= 0.015) continue;
      out.push({ i, gx: x, gy: y, lift: 20 + g.dy + Math.sin(t * 2.1 + i) * 2, rot: g.rot, alpha: al, born, merge });
    }
    return out;
  }

  /** Brilho de cada cristal: base fraca, passagens do voo, reflexo da esfera, onda e luz final. */
  function mewCrystalState(t, i, live) {
    const T = MEW_T, ts = tile(), wall = performance.now() / 1000;
    if (!live) return { lit: 0.34 + 0.07 * Math.sin(wall * 1.3 + i * 1.7), tone: 0, tip: 0.5, refl: 0 };
    const plan = mewPlan();
    let lit = t < 3.0 ? lerp(0.46, 0.05, mewSmooth(t / 3.0)) : 0.05;
    let tone = 0, refl = 0;
    const orb = mewOrbState(t);
    if (orb) lit = Math.max(lit, orb.L * (0.34 + 0.16 * Math.sin(i * 2.1 + t * 3)));
    for (const f of plan.flashes[i]) {
      const dt = t - f.t;
      if (dt > -0.04 && dt < 1.4) lit = Math.max(lit, Math.min(1, f.k * 1.25) * Math.exp(-Math.max(0, dt) / 0.42));
    }
    const mt = T.MIRROR + i * 0.16, mu = (t - mt) / 0.9;
    if (mu > 0 && mu < 1) { refl = Math.sin(mu * Math.PI); lit = Math.max(lit, 0.5 * refl); }
    if (orb && t > T.SIL) refl = Math.max(refl, 0.55 * orb.sil);
    if (t >= T.COPIES) {
      const cu = (t - T.COPIES - i * 0.07) / 0.7;
      if (cu > 0 && cu < 1) lit = Math.max(lit, 0.38 * Math.sin(cu * Math.PI));
    }
    const rc = Math.hypot(MEW_CRYSTALS[i][0], MEW_CRYSTALS[i][1] + 0.1) * ts;
    const tw = T.WAVE + rc / mewWaveV(), dt = t - tw;
    if (dt > -0.08) {
      const rise = mewSmooth((dt + 0.08) / 0.18);
      lit = Math.max(lit, rise * Math.exp(-Math.max(0, dt) / 1.5));
      tone = mewSmooth(dt / 0.7) * (1 - mewSmooth((dt - 1.5) / 1.4));
    }
    if (t >= T.GLOW) {
      const gu = (t - T.GLOW) / (T.GLOW_END + 0.2 - T.GLOW);
      if (gu < 1) lit = Math.max(lit, 0.5 * Math.sin(Math.min(1, gu * 1.4) * Math.PI * 0.5) * (1 - mewSmooth((gu - 0.55) / 0.45)));
    }
    if (t >= T.GLOW_END + 0.4) lit = Math.max(lit * 0.5, 0.13 + 0.03 * Math.sin(wall + i));
    return { lit: G.U.clamp(lit, 0, 1), tone: G.U.clamp(tone, 0, 1), tip: 0.3 + 0.5 * Math.min(1, lit * 1.4), refl };
  }

  function mewVariant(p) { return Math.floor(G.U.hash(p.tx, p.ty, 51) * 6); }

  function mewDark(t, live) {
    const T = MEW_T;
    if (!live) return 0.2 * Math.max(0, 1 - (t - T.END) / 2.4);
    if (t < 3.0) return lerp(0.62, 0.8, mewSmooth(t / 3.0));
    if (t < T.WAVE) return t < T.DASH ? 0.8 : lerp(0.8, 0.74, mewSmooth((t - T.DASH) / 3));
    if (t < T.WAVE_END) return lerp(0.74, 0.4, mewSmooth((t - T.WAVE) / (T.WAVE_END - T.WAVE)));
    if (t < T.OPEN) return 0.4;
    if (t < T.FRAME) return lerp(0.4, 0.68, mewSmooth((t - T.OPEN) / 0.8));
    return lerp(0.68, 0.2, mewSmooth((t - T.FRAME) / (T.END - T.FRAME)));
  }

  function mewSound(t) {
    const A = G.Audio, T = MEW_T;
    if (!A || !A.mewAir) return;
    if (t >= T.END) { A.mewAir(-1, -1, 0); return; }
    let wind, chime, freq = 1568;
    if (t < T.SPARK) {
      const u = mewSmooth(t / 3.2);
      wind = lerp(0.012, 0.0006, u);
      chime = lerp(0.007, 0.0004, u);
    } else if (t < T.GONE) {
      wind = 0.0007;
      chime = 0.0035 * (mewOrbState(t) || { L: 0 }).L + 0.0004;
      freq = 2093;
    } else if (t < T.DASH) { wind = 0.002; chime = 0.003; freq = 1760; }
    else if (t < T.DASH_END) { wind = 0.008; chime = 0.003; freq = 1760; }
    else if (t < T.EYES) { wind = 0.003; chime = 0.004; }
    else if (t < T.OPEN) {
      const u = mewSmooth((t - T.EYES) / (T.OPEN - T.EYES));
      wind = lerp(0.004, 0.016, u);
      chime = lerp(0.005, 0.02, u);
      freq = lerp(1568, 392, u);
    } else {
      const u = mewSmooth((t - T.OPEN) / 1.6);
      wind = lerp(0.016, 0.004, u);
      chime = lerp(0.02, 0.006, u);
      freq = lerp(392, 523.25, u);
    }
    A.mewAir(wind, chime, freq);
  }

  function mewCam(t, arena, pose, pl) {
    const T = MEW_T, ts = tile();
    const ax = arena.x, ay = arena.y;
    const mx = ax + pose.gx, my = ay + pose.gy - pose.lift * 0.6;
    const px = pl ? pl.x : ax, py = pl ? pl.y : ay + ts * 3;
    if (t < T.SPARK) return { x: ax, y: ay + ts * 0.4, z: lerp(0.9, 1.0, mewSmooth(t / T.SPARK)), k: 1.2 };
    if (t < T.GONE) return { x: ax, y: ay - 18, z: lerp(1.0, 1.62, mewSmooth((t - T.SPARK) / (T.ORB - T.SPARK + 1.2))), k: 1.7 };
    if (t < T.BEHIND) return { x: ax, y: ay + ts * 1.5, z: lerp(1.62, 1.3, mewSmooth((t - T.GONE) / (T.BEHIND - T.GONE))), k: 2.2 };
    if (t < T.DASH) return { x: ax, y: ay + ts * 3.7, z: 1.2 + 0.04 * mewSmooth((t - T.LOOK) / 1.5), k: 1.6 };
    if (t < T.DASH_END) {
      const w = mewSmooth((t - T.DASH) / 0.7);
      return { x: lerp(ax, mx, 0.55 * w), y: lerp(ay + ts * 3.2, lerp(ay - ts * 0.2, my, 0.55), w), z: lerp(1.22, 1.0, w), k: 3.3 };
    }
    if (t < T.EYES) return { x: ax, y: ay + ts * 0.4, z: lerp(1.0, 1.12, mewSmooth((t - T.DASH_END) / 1.4)), k: 1.6 };
    if (t < T.WAVE_END) return { x: ax, y: ay + ts * 0.45, z: lerp(1.12, 0.9, mewSmooth((t - T.EYES) / 1.4)), k: 1.4 };
    if (t < T.OPEN) return { x: ax, y: ay + ts * 0.2, z: lerp(0.9, 1.3, mewSmooth((t - T.WAVE_END) / (T.OPEN - T.WAVE_END))), k: 1.5 };
    if (t < T.FRAME) return { x: mx, y: my - 4, z: lerp(1.3, 1.55, mewSmooth((t - T.OPEN) / 1.4)), k: 1.9 };
    const u = mewSmooth((t - T.FRAME) / 1.1);
    const u2 = mewSmooth((t - T.FRAME - 1.1) / (T.END - T.FRAME - 1.1));
    return { x: lerp(mx, lerp(mx, px, 0.45), u), y: lerp(my - 4, lerp(my, py, 0.45), u), z: lerp(1.55, 0.92, u) + 0.08 * u2, k: 2.0 };
  }

  function updateMewIntro(dt, arena) {
    const T = MEW_T, A = G.Audio;
    const t = intro.t, ts = tile(), plan = mewPlan();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      if (!intro.anchor) intro.anchor = { x: pl.x, y: pl.y };
      pl.x = intro.anchor.x;
      pl.y = intro.anchor.y;
      pl.svx = 0;
      pl.svy = 0;
    }
    mewSound(t);
    if (A && !intro.seeked) {
      if (t >= T.NOTE) celebiOnce('note', () => A.mewNote && A.mewNote(0));
      if (t >= T.SPARK) celebiOnce('spark', () => A.mewSpark && A.mewSpark());
      if (t >= T.ORB) celebiOnce('orb', () => A.mewOrb && A.mewOrb());
      if (t >= T.SHUT) celebiOnce('close', () => A.mewClose && A.mewClose());
      if (t >= T.BEHIND) celebiOnce('appear', () => A.mewAppear && A.mewAppear());
      if (t >= T.MIRROR) celebiOnce('mirror', () => A.mewNote && A.mewNote(2));
      [T.DASH, 13.2, 14.4, 15.5, 16.6].forEach((wt, k) => { if (t >= wt) celebiOnce('wh' + k, () => A.mewWhoosh && A.mewWhoosh(k)); });
      plan.flashes.forEach((list, i) => list.forEach((f, j) => {
        if (f.k > 0.5 && t >= f.t) celebiOnce('fl' + i + '_' + j, () => A.mewNote && A.mewNote(i + j));
      }));
      if (t >= T.COPIES) celebiOnce('echo', () => A.mewEcho && A.mewEcho());
      if (t >= T.SIDE_OFF) celebiOnce('blink1', () => A.mewBlink && A.mewBlink());
      if (t >= T.SIDE_OFF + 0.12) celebiOnce('blink2', () => A.mewBlink && A.mewBlink());
      if (t >= T.MERGE + 0.5) celebiOnce('merge', () => A.mewNote && A.mewNote(3));
      if (t >= T.WAVE) celebiOnce('pulse', () => { A.mewPulse && A.mewPulse(); if (G.Camera) G.Camera.kick(0.22); });
      if (t >= T.OPEN) celebiOnce('open', () => A.mewOpen && A.mewOpen());
      if (t >= T.GLOW) celebiOnce('glow', () => A.mewGlow && A.mewGlow());
      if (t >= T.FRAME) celebiOnce('step', () => A.mewStep && A.mewStep());
    }
    // os cristais vibram de leve quando a onda passa; nada quebra nem se desloca
    const props = mewCrystalList();
    props.forEach((p, i) => {
      if (!p) return;
      const rc = Math.hypot(MEW_CRYSTALS[i][0], MEW_CRYSTALS[i][1] + 0.1) * ts;
      const d = t - (T.WAVE + rc / mewWaveV());
      p.lean = d > 0 && d < 1.7 ? Math.sin(d * 34) * 0.012 * Math.exp(-d * 2.2) : 0;
      p.glow = 0;
    });

    const e = bossEnt();
    const pose = mewPose(t);
    intro.pose = pose;
    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + pose.gx;
      e.y = arena.y + pose.gy;
      e.jumpLift = pose.lift;
      e.anim.once = false;
      e.anim.loop(pose.anim, pose.spd);
      e.anim.dir = pose.dir;
      e.anim.update(dt);
      e.cineHide = !pose.show;
      e.cineXform = pose.show ? { rot: pose.rot, flip: false, alpha: pose.alpha, ground: e.y, eyes: pose.eyes, smile: pose.smile, glow: pose.glow, aura: pose.aura } : null;
    }
    if (G.Camera) {
      const goal = mewCam(t, arena, pose, pl);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      G.Camera.x = intro.cx;
      G.Camera.y = intro.cy;
      if (G.Camera.setZoom) G.Camera.setZoom(intro.cz);
    }
    if (t < T.END) return;
    intro.done = true;
    G.Grace.start();
    arena._mewT0 = performance.now() / 1000;
    arena.cine = null;
    clearMewCrystals();
    if (e) {
      e.y -= pose.lift;
      e.cineHide = false;
      e.cineXform = null;
      e.cineOwnAnim = false;
      e.riftCine = false;
      e.flying = false;
      e.jumpLift = 0;
      e.anim.once = false;
      e.anim.loop('Idle', 1);
      e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (G.Camera && G.Camera.setZoom) G.Camera.setZoom(1);
    if (A && A.mewAir) A.mewAir(-1, -1, 0);
    if (G.Spawner) G.Spawner.say('Mew quiere jugar.', 2.2, true);
  }

  /** Brilho de um ponto a `r` px do centro para a onda e o clarão final (blocos e piso). */
  function mewRadialLit(t, r) {
    const T = MEW_T;
    let lit = 0;
    const dt = t - (T.WAVE + r / mewWaveV());
    if (dt > -0.08) lit = mewSmooth((dt + 0.08) / 0.18) * Math.exp(-Math.max(0, dt) / 1.5);
    return lit;
  }

  function drawMewFloor(ctx) {
    const now = mewNow();
    if (!now) return;
    const { a, t, live } = now;
    const FX = G.MewFX, T = MEW_T, ts = tile(), wall = performance.now() / 1000;
    const F = mewFloor();
    const orb = live ? mewOrbState(t) : null;
    ctx.save();
    FX.drawFloorBase(ctx, F, a.x, a.y);
    // linhas gravadas: quase apagadas; acendem com a esfera e com a onda
    for (let g = 0; g < FX.GROUPS.length; g++) {
      const G0 = FX.GROUPS[g];
      const rm = G0.r0 === 0 ? 0 : (G0.r0 + G0.r1) / 2;
      let al = live ? 0.04 + 0.035 * Math.sin(wall * 0.8 + g) : 0.1 + 0.05 * Math.sin(wall * 1.1 + g * 0.9);
      if (live) {
        if (g === 0 && orb) al = Math.max(al, 0.55 * orb.L);
        if (t >= T.WAVE) al = Math.max(al, 0.95 * mewRadialLit(t, rm * ts));
        if (t >= T.GLOW && t < T.GLOW_END + 0.4) al = Math.max(al, 0.4 * Math.sin(G.U.clamp((t - T.GLOW) / (T.GLOW_END + 0.4 - T.GLOW), 0, 1) * Math.PI));
      }
      FX.drawFloorGroup(ctx, F, a.x, a.y, g, al);
    }
    if (live && t >= T.WAVE && t < T.WAVE_END + 1.0) {
      const v = mewWaveV(), R = (t - T.WAVE) * v;
      const k = 1 - mewSmooth((R - ts * 8.6) / (ts * 2.4));
      FX.drawWaveBand(ctx, a.x, a.y, ts, R, 0.75 * k, false);
      FX.drawWaveBand(ctx, a.x, a.y, ts, (t - T.WAVE - 0.4) * v, 0.45 * k, true);
    }
    // luz dos cristais, da esfera e do Mew sobre o piso
    const props = mewCrystalList();
    props.forEach((p, i) => {
      if (!p) return;
      const st = mewCrystalState(t, i, live);
      const col = st.tone > 0.3 ? '170,140,255' : '255,110,200';
      FX.pixGlow(ctx, p.x, p.y - 2, 40 + st.lit * 46, 20 + st.lit * 22, 0.04 + st.lit * 0.36, col, 4);
    });
    if (orb && orb.L > 0.02) {
      FX.pixGlow(ctx, a.x, a.y + 2, 30 + orb.L * 70, 15 + orb.L * 34, orb.L * 0.46, '255,130,215', 5);
      // sombra suave da esfera no chão
      ctx.globalAlpha = 0.3 * orb.L;
      ctx.fillStyle = '#05030a';
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 4, 9 * orb.sx + 3, 4.2, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const e = bossEnt();
    if (e && !e.cineHide && live && intro.pose && intro.pose.show) {
      const po = intro.pose;
      FX.pixGlow(ctx, a.x + po.gx, a.y + po.gy + 2, 34 + po.glow * 40, 16 + po.glow * 20, (0.14 + po.glow * 0.4 + po.aura * 0.2) * po.alpha, '255,150,220', 4);
    }
    ctx.restore();
  }

  function paintMewGhost(ctx, e, a, o) {
    const x = a.x + o.gx, groundY = a.y + o.gy, feetY = groundY - o.lift;
    const bh = e.bodyH || 36;
    ctx.save();
    ctx.globalAlpha = o.alpha;
    G.Sprites.drawShadow(ctx, e.dex, x, groundY, e.scale);
    const py = feetY - bh * 0.42;
    ctx.translate(x, py);
    if (o.rot) ctx.rotate(o.rot);
    ctx.translate(-x, -py);
    const prev = e.anim.dir;
    e.anim.dir = 0;
    const lowFx = G.Settings && G.Settings.fx === 0;
    if (!lowFx) {
      ctx.save();
      ctx.globalAlpha = o.alpha * 0.9;
      ctx.filter = 'sepia(1) saturate(5) hue-rotate(302deg) brightness(1.7)';
      e.anim.draw(ctx, x - G.Sprites.PX, feetY - G.Sprites.PX, { alpha: 1 });
      ctx.restore();
    }
    e.anim.draw(ctx, x, feetY, { alpha: 1 });
    if (!lowFx) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = o.alpha * 0.3;
      e.anim.draw(ctx, x, feetY, { alpha: 1 });
    }
    e.anim.dir = prev;
    ctx.restore();
  }

  function drawMewAir(ctx) {
    const now = mewNow();
    if (!now) return;
    const { a, t, live } = now;
    const FX = G.MewFX, T = MEW_T, ts = tile(), wall = performance.now() / 1000;
    const plan = mewPlan();
    const e = bossEnt();
    const v = mewWaveV();
    ctx.save();
    // cristais: camada acesa, brilhos nas pontas e reflexos
    const props = mewCrystalList();
    props.forEach((p, i) => {
      if (!p) return;
      const st = mewCrystalState(t, i, live);
      const vr = mewVariant(p);
      FX.drawCrystalLit(ctx, p, vr, st.lit, st.tone, wall, st.tip);
      if (live && st.refl > 0.04 && e) {
        const f = FX.crystalFace(p, vr);
        if (f) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(f.x, f.y, f.w, f.h);
          ctx.clip();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.28 * st.refl;
          ctx.fillStyle = '#ffd0ee';
          ctx.fillRect(f.x, f.y, f.w, f.h);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.85 * st.refl;
          ctx.filter = 'sepia(1) saturate(5) hue-rotate(302deg) brightness(1.6)';
          ctx.translate(f.x + f.w * 0.5 + Math.sin(wall * 2 + i) * 1.5, f.y + f.h * 0.98);
          ctx.scale(i % 2 ? -0.36 : 0.36, 0.36);
          const prev = e.anim.dir;
          e.anim.dir = 0;
          e.anim.draw(ctx, 0, 0, { alpha: 1 });
          e.anim.dir = prev;
          ctx.restore();
        }
      }
    });
    // partículas luminosas
    const lift = live && t >= T.WAVE ? r => 14 * mewSmooth((t - T.WAVE - r / v) / 1.2) * (1 - mewSmooth((t - T.WAVE - r / v - 1.8) / 1.8)) : null;
    const tau = live ? mewTau(t) : wall;
    FX.drawMotes(ctx, a.x, a.y, plan, tau, live ? mewSmooth(t / 1.0) : 0.8, live && t >= T.WAVE ? 0.8 : 0.2, lift);
    if (!live) { ctx.restore(); return; }
    // ponto de luz e esfera
    const orb = mewOrbState(t);
    if (orb) {
      const ox = a.x + orb.x, oy = a.y + orb.y;
      if (orb.r > 0.5) {
        FX.softGlow(ctx, ox, oy, 26 + orb.r * 5, 26 + orb.r * 5, orb.L * 0.8, 'rgba(255,190,235,0.9)', 'rgba(230,90,200,0.26)');
        FX.pixGlow(ctx, ox, oy, orb.r * 2.4, orb.r * 2.4, orb.L * 0.5, '255,160,230', 4);
        if (orb.r < 4.5) {
          FX.sparkle(ctx, ox, oy, Math.round(2 + orb.r * 1.4), 1, '#ffd0ee');
        }
        FX.drawOrbBody(ctx, ox, oy, orb.r, 1, orb.sx, orb.sy, wall);
        if (orb.sil > 0.03 && e) {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.scale(orb.sx, orb.sy);
          ctx.beginPath();
          ctx.arc(0, 0, orb.r * 0.84, 0, TAU);
          ctx.clip();
          ctx.globalAlpha = 0.85 * orb.sil;
          ctx.filter = 'sepia(1) saturate(5) hue-rotate(302deg) brightness(1.3)';
          const s = 0.27;
          ctx.scale(s, s);
          const prev = e.anim.dir;
          e.anim.dir = 0;
          e.anim.draw(ctx, 0, (e.bodyH || 40) * 0.55 + Math.sin(wall * 3) * 3, { alpha: 1 });
          e.anim.dir = prev;
          ctx.restore();
        }
        FX.drawOrbShine(ctx, ox, oy, orb.r, 1, orb.sx, orb.sy);
        for (let k = 0; k < 4; k++) {
          const ang = wall * 0.9 + k * TAU / 4, rr = orb.r + 7 + Math.sin(wall * 2 + k) * 2;
          FX.cell(ctx, ox + Math.cos(ang) * rr * orb.sx, oy + Math.sin(ang) * rr * 0.7, '#ffd8f2', 0.5 * orb.L, 1);
        }
      }
      if (orb.vanish > 0 && orb.vanish < 1) {
        const u = orb.vanish;
        ctx.globalAlpha = (1 - u) * 0.9;
        ctx.strokeStyle = '#ffe6f6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ox, oy, 6 + u * 44, 6 + u * 30, 0, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        FX.sparkle(ctx, ox, oy, Math.round(6 * (1 - u)), 1 - u, '#ffe0f4');
        for (let k = 0; k < 8; k++) {
          const ang = k * TAU / 8 + 0.4;
          FX.cell(ctx, ox + Math.cos(ang) * u * 44, oy + Math.sin(ang) * u * 34, '#ffd0ee', (1 - u) * 0.9, 1);
        }
      }
    }
    // voo: rastro curto de luz rosada e brilho do corpo
    const po = intro.pose;
    const bh = (e && e.bodyH) || 36;
    if (po && po.show && t >= T.DASH && t < T.DASH_END + 0.5) {
      for (let k = 1; k <= 11; k++) {
        const tt = t - k * 0.03;
        if (tt < T.DASH || tt > T.DASH_END) continue;
        const p = plan.pose(tt);
        const al = (1 - k / 12) * 0.85 * mewSmooth((t - T.DASH) / 0.2);
        const x = a.x + p.x, y = a.y + p.y - p.z - bh * 0.4;
        FX.cell(ctx, x, y, k < 4 ? '#fff0fa' : k < 8 ? '#ffb0e0' : '#d870c0', al, k < 5 ? 2 : 1);
        if (k % 3 === 0) FX.cell(ctx, x + Math.sin(k * 7) * 6, y + Math.cos(k * 5) * 6, '#ffd0ee', al * 0.7, 1);
      }
    }
    if (po && po.show) {
      const cx = a.x + po.gx, cy = a.y + po.gy - po.lift - bh * 0.42;
      FX.softGlow(ctx, cx, cy, bh * (1.1 + po.glow * 0.8), bh * (1.1 + po.glow * 0.8), (0.12 + po.glow * 0.5 + po.aura * 0.25) * po.alpha, 'rgba(255,180,230,0.9)', 'rgba(230,90,190,0.22)');
      // olhos fechados: pontinhos de luz sobem
      if (t >= T.EYES && t < T.OPEN) {
        for (let k = 0; k < 6; k++) {
          const ph = (wall * 0.7 + k * 0.37) % 1;
          FX.cell(ctx, cx + Math.sin(k * 5 + wall) * bh * 0.45, cy + bh * 0.3 - ph * bh * 1.1, '#ffd0ee', Math.sin(ph * Math.PI) * 0.8, 1);
        }
      }
      // cauda em arco e luz que se concentra e se dissipa
      if (t >= T.TAIL && t < T.GLOW_END + 0.8) {
        const u = mewSmooth((t - T.TAIL) / 0.9) * (1 - mewSmooth((t - T.GLOW - 0.5) / 1.1));
        const n = 18, acx = cx - bh * 0.5, acy = cy + bh * 0.22, R = bh * 0.7;
        for (let k = 0; k < n; k++) {
          const f = k / (n - 1);
          if (f > mewSmooth((t - T.TAIL) / 0.9)) break;
          const ang = lerp(0.9, -1.35, f) + Math.PI * 0.0;
          const x = acx + Math.cos(ang + Math.PI) * R * 0.9 * (1 + 0.1 * Math.sin(f * 9)), y = acy + Math.sin(ang + Math.PI) * R * 1.05;
          FX.cell(ctx, x, y, f > 0.8 ? '#ffffff' : f > 0.45 ? '#ffd0ee' : '#ff9ed4', u * (0.55 + 0.45 * f), f > 0.7 ? 2 : 1);
        }
      }
      if (t >= T.GLOW && t < T.GLOW_END) {
        const gu = (t - T.GLOW) / (T.GLOW_END - T.GLOW);
        const conc = mewSmooth(gu / 0.55);
        const rel = mewSmooth((gu - 0.55) / 0.45);
        FX.pixGlow(ctx, cx, cy, bh * lerp(2.4, 0.95, conc) + rel * bh * 1.6, bh * lerp(2.2, 0.9, conc) + rel * bh * 1.4, 0.55 * conc * (1 - rel), '255,170,230', 5);
        if (rel > 0.02 && rel < 1) {
          for (let k = 0; k < 16; k++) {
            const ang = k * TAU / 16 + 0.3, rr = bh * (0.8 + rel * 2.4);
            FX.cell(ctx, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.75, k % 3 ? '#ffd0ee' : '#fff', (1 - rel) * 0.9, 1);
          }
        }
      }
    }
    // imagens do Mew
    if (e) {
      const list = mewCopies(t);
      for (const o of list) {
        const born = t - o.born;
        if (born < 0.7) {
          const cx = a.x + o.gx, cy = a.y + o.gy - o.lift - bh * 0.4;
          FX.sparkle(ctx, cx, cy, Math.round(5 * (1 - born / 0.7)), 1 - born / 0.7, '#ffe0f4');
          ctx.globalAlpha = (1 - born / 0.7) * 0.8;
          ctx.strokeStyle = '#ffd0ee';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 8 + born * 60, 6 + born * 40, 0, 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        paintMewGhost(ctx, e, a, o);
        if (o.merge > 0.7 && o.merge < 1) FX.sparkle(ctx, a.x + o.gx, a.y + o.gy - o.lift - bh * 0.4, 6, 1 - (o.merge - 0.7) / 0.3, '#ffffff');
      }
    }
    // poeira subindo
    FX.drawDust(ctx, a.x, a.y, plan, t, T.WAVE, v, 0.95);
    ctx.restore();
  }

  function drawMewOverlay(ctx, w, h) {
    const now = mewNow();
    if (!now) return;
    const { a, t, live } = now;
    const FX = G.MewFX, T = MEW_T, ts = tile(), cam = G.Camera;
    const dark = mewDark(t, live);
    if (dark > 0.012) {
      const lights = [];
      const props = mewCrystalList();
      props.forEach((p, i) => {
        if (!p) return;
        const st = mewCrystalState(t, i, live);
        lights.push({ x: p.x, y: p.y - 34, r: 70 + st.lit * 70, a: 0.1 + 0.9 * st.lit, sq: 0.9, col: st.tone > 0.3 ? '170,140,255' : '255,120,210' });
      });
      if (live) {
        const orb = mewOrbState(t);
        if (orb && orb.L > 0.02) {
          lights.push({ x: a.x + orb.x, y: a.y + orb.y, r: 70 + orb.r * 9, a: orb.L, sq: 0.95, col: '255,150,225' });
          lights.push({ x: a.x, y: a.y, r: 120, a: orb.L * 0.6, sq: 0.5 });
        }
        const po = intro.pose;
        const e = bossEnt();
        const bh = (e && e.bodyH) || 36;
        if (po && po.show) {
          const bright = t >= T.OPEN ? 0.95 : t >= T.DASH ? 0.55 : 0.4;
          const conc = t >= T.GLOW && t < T.GLOW_END ? 1 - 0.4 * Math.sin((t - T.GLOW) / (T.GLOW_END - T.GLOW) * Math.PI) : 1;
          lights.push({ x: a.x + po.gx, y: a.y + po.gy - po.lift - bh * 0.4, r: (110 + po.glow * 80) * conc, a: bright * po.alpha, sq: 0.9, col: '255,160,225' });
        }
        for (const o of mewCopies(t)) lights.push({ x: a.x + o.gx, y: a.y + o.gy - o.lift - bh * 0.4, r: 70, a: o.alpha * 0.8, sq: 0.9, col: '255,160,225' });
        if (t >= T.WAVE && t < T.WAVE_END + 1) {
          const R = (t - T.WAVE) * mewWaveV();
          const k = 1 - mewSmooth((R - ts * 8.6) / (ts * 2.4));
          for (let i = 0; i < 12; i++) {
            const an = i * TAU / 12;
            lights.push({ x: a.x + Math.cos(an) * R, y: a.y + Math.sin(an) * R, r: 130, a: 0.7 * k, sq: 0.8, col: i % 2 ? '255,130,215' : '190,150,255' });
          }
        }
        const pl = G.Game && G.Game.player;
        if (pl) lights.push({ x: pl.x, y: pl.y - 16, r: 80, a: 0.3, sq: 0.9 });
        if (t >= T.GONE && t < T.GONE + 0.5) lights.push({ x: a.x + 0, y: a.y - 34, r: 260, a: 0.7 * (1 - (t - T.GONE) / 0.5), sq: 0.8, col: '255,190,235' });
      }
      FX.drawLighting(ctx, w, h, dark, lights, cam);
    }
    drawMewRiftOverlay(ctx, w, h);
  }

  /** Blocos baixos de pedra: ordenados por y junto aos personagens. */
  function mewDrawables() {
    const a = arenaOf();
    if (!a || a.dex !== MEW || a.pvp || !G.MewFX) return [];
    if (a._mewDraw) return a._mewDraw;
    const ts = tile();
    a._mewDraw = MEW_PILLARS.map((p, i) => {
      const cx = a.x + (p[0] + 0.5) * ts, cy = a.y + (p[1] + 0.5) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          const now = mewNow();
          if (!now) return;
          const { t, live } = now, T = MEW_T;
          const wall = performance.now() / 1000;
          let lit = live ? 0.1 : 0.2 + 0.05 * Math.sin(wall * 1.2 + i);
          if (live) {
            lit = Math.max(lit, mewRadialLit(t, Math.hypot(cx - a.x, cy - a.y)));
            const orb = mewOrbState(t);
            if (orb) lit = Math.max(lit, 0.22 * orb.L);
            if (t >= T.GLOW && t < T.GLOW_END + 0.4) lit = Math.max(lit, 0.45 * Math.sin(G.U.clamp((t - T.GLOW) / (T.GLOW_END + 0.4 - T.GLOW), 0, 1) * Math.PI));
          }
          G.MewFX.drawBlock(ctx, cx, cy, ts, i, lit, wall, 1);
        }
      };
    });
    return a._mewDraw;
  }

  /* ====================== LATIOS E LATIAS ======================
   * "Os Guardiões de Altomare". Praça circular de pedra clara no meio de uma cidade de canais, no fim da
   * tarde (céu coral e lilás). A câmera percorre a praça e o canal; uma gôndola diminui a velocidade ao
   * passar e a esfera da fonte pulsa uma vez. A água do canal passa a correr contra a corrente, os
   * reflexos das fachadas se alongam e uma sombra cruza a praça sem dono. Latias surge primeiro como
   * reflexo na água da fonte, inclina a cabeça e depois aparece de verdade no ar, no mesmo ponto;
   * a luz das lanternas escorre pelo corpo dela. Vento: uma faixa azul cruza o céu e Latios corta a
   * cidade, dá uma curva fechada em torno da arena e freia diante dela deixando um único rastro azul.
   * Latias toca a asa dele, a esfera responde com uma luz suave, os dois fazem uma única órbita em volta
   * da fonte e se separam: o reflexo dela fica na água e se divide em dois pontos rosados; Latios cruza
   * o lado oposto e deixa uma corrente de vento nos sulcos. Param em lados opostos, a água entre eles
   * fica azul e rosa. Ela inclina o corpo e as ilusões tremulam; ele recolhe as patas. Último pulso da
   * fonte, as lanternas acendem juntas, entra a música e Latios avança um pouco.
   * Tudo sai de intro.t (debugSeek funciona). Dois chefes: Latios (381) lidera, Latias (380) é a parceira.
   * Ao fim cada um pode ser capturado (rift.js). */
  const LATIOS = 381, LATIAS = 380;
  const LATI_T = {
    GOND_SLOW0: 3.2, GOND_SLOW1: 5.4, GOND_GO: 7.2,
    BELL0: 1.2, BELL1: 3.0, ORB0: 5.0, REV0: 5.8, REV1: 9.2, SHAD0: 7.3, SHAD1: 9.0,
    REFL0: 8.8, TILT0: 10.4, TILT1: 11.6, EMERGE0: 11.0, EMERGE1: 12.6,
    LOOK0: 12.6, SCAN0: 14.0, SCAN1: 16.0,
    WIND0: 15.4, STREAK0: 16.2, STREAK1: 17.2, FLY0: 17.0, BRAKE0: 19.8, STOP: 21.2,
    APPROACH0: 21.6, TOUCH: 23.0, GLOW0: 23.4, GLOW1: 25.0,
    ORBIT0: 25.4, ORBIT1: 30.4,
    CROSS0: 30.4, CROSS1: 31.8, RSPLIT0: 31.0, RSPLIT1: 36.4,
    WINDG0: 31.4, WINDG1: 33.4, LINK0: 33.4, LINK1: 35.0,
    LEAN0: 35.2, TUCK0: 36.4, LAST: 38.2, FRAME: 38.8, ADV0: 39.2, ADV1: 40.8, END: 41.4
  };
  /** Bases de pedra 2×2 (canto noroeste, tiles a partir do centro): cobertura na luta. */
  const LT_PLINTHS = [[-6, -5], [5, -5], [-6, 4], [5, 4]];
  function latiPillars() { return LT_PLINTHS; }
  const LT_SW = 2.3 + TAU;
  const LT_TS = -0.30 - LT_SW;                              // ângulo de partida da espiral
  const LT_E = [5.4, -1.0];                                 // Latias, posição final
  const LT_W0 = [-5.4, -1.0];                               // Latios, depois de cruzar
  const LT_WF = [-4.4, -0.2];                               // Latios, posição de luta
  const LT_STOP = [Math.cos(-0.30) * 5.4, Math.sin(-0.30) * 5.4];
  const LT_TOUCH = [2.3, -0.55];
  const LT_TH_L = Math.atan2(LT_TOUCH[1], LT_TOUCH[0]), LT_R_L = Math.hypot(LT_TOUCH[0], LT_TOUCH[1]);
  const LT_FOOT = 9;                                        // px do ponto de apoio ao centro do corpo (para fitas e brilhos)

  function ltT() {
    const M = LATI_T;
    if (!intro || intro.dex !== LATIOS) return M.END + 6;
    if (!intro.done) return intro.t;
    return M.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  const ltEase5 = u => { u = G.U.clamp(u, 0, 1); return u * u * u * (u * (6 * u - 15) + 10); };
  const ltPolar = (th, r) => [Math.cos(th) * r, Math.sin(th) * r];
  function entByDex(dex) {
    const a = arenaOf();
    if (!a || !G.EnemyMgr) return null;
    const id = dex === LATIAS ? a.bossId2 : a.bossId;
    if (id) { const e = G.EnemyMgr.get(id); if (e && !e.dead) return e; }
    for (const e of G.EnemyMgr.all()) if (!e.dead && e.dex === dex) return e;
    return null;
  }
  const ltDirOf = ang => G.Sprites.dirFromAngle(ang);

  /** Latios (tiles; z em px acima do chão). */
  function ltLatiosAt(t) {
    const M = LATI_T;
    const base = { x: 0, y: 0, z: 0, dir: 1, ang: 0, anim: 'Walk', spd: 1.8, alpha: 1, rot: 0, hide: false, v: 0 };
    if (t < M.FLY0) return Object.assign(base, { x: -18.9, y: -11.3, z: 120, hide: true, ang: -0.4, dir: 2 });
    if (t < M.STOP) {
      const f = tt => {
        const u = G.U.clamp((tt - M.FLY0) / (M.STOP - M.FLY0), 0, 1), e = 1 - Math.pow(1 - u, 1.6);
        const th = LT_TS + LT_SW * e, rho = 5.4 + 16.6 * Math.pow(1 - e, 1.15);
        return [Math.cos(th) * rho, Math.sin(th) * rho, 26 + 94 * Math.pow(1 - e, 1.5), th, e];
      };
      const p = f(t), q = f(t + 0.03);
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const v = Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.03;
      const turn = G.U.clamp(v / 24, 0, 1);
      // freia: levanta o focinho e fica de frente para ela
      const br = ltEase5((t - M.BRAKE0) / (M.STOP - M.BRAKE0));
      return Object.assign(base, { x: p[0], y: p[1], z: p[2], ang, dir: ltDirOf(br > 0.6 ? Math.PI : ang), rot: 0.28 * turn * (1 - br), v, spd: 1.3 + 1.2 * turn, alpha: 1 });
    }
    if (t < M.ORBIT0) {
      const bob = Math.sin(t * 2.4) * 2;
      return Object.assign(base, { x: LT_STOP[0], y: LT_STOP[1], z: 26 + bob, ang: Math.PI, dir: 6, anim: 'Idle', spd: 1 });
    }
    if (t < M.ORBIT1) {
      const u = (t - M.ORBIT0) / (M.ORBIT1 - M.ORBIT0), e = ltEase5(u);
      const lag = 0.0653 + 0.5 * ltEase5((t - M.ORBIT0) / 1.2);
      const th = LT_TH_L + TAU * e - lag, rho = 5.4 + 1.5 * ltEase5((t - M.ORBIT0) / 1.2);
      const du = 0.02, e2 = ltEase5((u + du / (M.ORBIT1 - M.ORBIT0)));
      const w = (e2 - e) * TAU / du;                   // rad/s
      const p = ltPolar(th, rho);
      const ang = th + Math.PI / 2;
      return Object.assign(base, { x: p[0], y: p[1], z: 26, ang, dir: ltDirOf(ang), v: Math.abs(w) * rho, rot: 0.2 * G.U.clamp(Math.abs(w) / 2.2, 0, 1), spd: 1.2 + Math.abs(w) });
    }
    if (t < M.CROSS1) {
      const th0 = LT_TH_L + TAU - (0.0653 + 0.5), r0 = 6.9;
      const P0 = ltPolar(th0, r0);
      const u = G.U.clamp((t - M.CROSS0) / (M.CROSS1 - M.CROSS0), 0, 1), e = ltEase5(u);
      const ang = Math.atan2(LT_W0[1] - P0[1], LT_W0[0] - P0[0]);
      return Object.assign(base, { x: lerp(P0[0], LT_W0[0], e), y: lerp(P0[1], LT_W0[1], e), z: 26 + 5 * Math.sin(u * Math.PI), ang, dir: ltDirOf(ang), v: 8 * Math.sin(u * Math.PI), spd: 1.9, rot: -0.2 * Math.sin(u * Math.PI) });
    }
    // parado em seu lado: pronto para avançar
    const out = Object.assign(base, { x: LT_W0[0], y: LT_W0[1], z: 26 + Math.sin(t * 2.6) * 2, anim: 'Idle', spd: 1, dir: 1, ang: 0.9 });
    const tuck = mewSmooth((t - M.TUCK0) / 0.9);
    if (t >= M.TUCK0) { out.anim = 'Charge'; out.rot = 0.12 * tuck; out.z -= 4 * tuck; out.spd = 1; }
    if (t >= M.ADV0) {
      const k = mewSmooth((t - M.ADV0) / (M.ADV1 - M.ADV0));
      out.x = lerp(LT_W0[0], LT_WF[0], k); out.y = lerp(LT_W0[1], LT_WF[1], k);
    }
    out.z *= 1 - mewSmooth((t - (M.LAST + 0.4)) / 2.4);
    return out;
  }

  /** Latias. */
  function ltLatiasAt(t) {
    const M = LATI_T, sm = mewSmooth;
    const out = { x: 0, y: 0, z: 0, dir: 0, ang: Math.PI / 2, anim: 'Idle', spd: 1, alpha: 1, rot: 0, hide: false, v: 0 };
    const hov = 22 + Math.sin(t * 2.2) * 3;
    if (t < M.EMERGE0) { out.hide = true; out.alpha = 0; return out; }
    out.alpha = sm((t - M.EMERGE0) / 0.9);
    out.z = hov * sm((t - M.EMERGE0) / 1.5);
    if (t < M.LOOK0) return out;
    if (t < M.APPROACH0) {
      let dir = 0;
      if (t >= M.SCAN0 && t < M.SCAN1 - 0.6) {
        const seq = [0, 7, 6, 6, 7, 0, 1, 2, 2, 1, 0];
        dir = seq[Math.min(seq.length - 1, Math.floor((t - M.SCAN0) / (M.SCAN1 - 0.6 - M.SCAN0) * seq.length))];
      } else if (t >= M.SCAN1 - 0.6) {
        // olha para onde vem o vento e depois para Latios
        const L = ltLatiosAt(t);
        dir = (t < M.FLY0 + 0.6) ? 4 : ltDirOf(Math.atan2(L.y * 0.6 - out.y, L.x * 0.6 - out.x));
      }
      out.dir = dir;
      return out;
    }
    if (t < M.TOUCH + 0.2) {
      const u = ltEase5((t - M.APPROACH0) / (M.TOUCH - M.APPROACH0));
      out.x = lerp(0, LT_TOUCH[0], u); out.y = lerp(0, LT_TOUCH[1], u);
      out.z = hov;
      out.ang = Math.atan2(LT_STOP[1] - out.y, LT_STOP[0] - out.x);
      out.dir = ltDirOf(out.ang);
      out.anim = u > 0.05 && u < 0.95 ? 'Walk' : 'Idle';
      out.v = 3 * Math.sin(u * Math.PI);
      return out;
    }
    if (t < M.ORBIT0) { out.x = LT_TOUCH[0]; out.y = LT_TOUCH[1]; out.z = hov; out.dir = 6; out.ang = Math.PI; return out; }
    if (t < M.ORBIT1) {
      const u = (t - M.ORBIT0) / (M.ORBIT1 - M.ORBIT0), e = ltEase5(u);
      const th = LT_TH_L + TAU * e, rho = lerp(LT_R_L, 5.0, ltEase5((t - M.ORBIT0) / 1.2));
      const e2 = ltEase5(u + 0.02 / (M.ORBIT1 - M.ORBIT0)), w = (e2 - e) * TAU / 0.02;
      const p = ltPolar(th, rho);
      out.x = p[0]; out.y = p[1]; out.z = hov;
      out.ang = th + Math.PI / 2; out.dir = ltDirOf(out.ang);
      out.anim = 'Walk'; out.spd = 0.9 + Math.abs(w) * 0.6; out.v = Math.abs(w) * rho;
      return out;
    }
    // separa-se para o leste e fica de olho em você
    const p0 = ltPolar(LT_TH_L + TAU, 5.0);
    const k = sm((t - M.ORBIT1) / 1.5);
    out.x = lerp(p0[0], LT_E[0], k); out.y = lerp(p0[1], LT_E[1], k);
    out.z = hov * (1 - sm((t - (M.LAST + 0.4)) / 2.4));
    out.dir = 7; out.ang = 2.2;
    if (t >= M.LEAN0) {
      const a = sm((t - M.LEAN0) / 1.0);
      out.anim = 'Charge';
      out.rot = 0.14 * a * (1 + 0.15 * Math.sin(t * 9));
    }
    return out;
  }

  /** Pontos rosados em que o reflexo se divide (i = 0, 1). */
  function ltDot(i, t) {
    const M = LATI_T, sm = mewSmooth, s = t - M.RSPLIT0;
    const ca = Math.PI / 4 + i * Math.PI;
    let r, ang = ca;
    const R1 = G.LatiFX ? G.LatiFX.R_CAN0 : 9.95;
    if (s < 2.3) r = 0.9 + (R1 + 0.7 - 0.9) * sm(s / 2.3);
    else { r = 10.75; ang = ca + 0.42 * (s - 2.3); }
    const a = sm(s / 0.5) * (1 - sm((t - M.RSPLIT1) / 1.2));
    return { x: Math.cos(ang) * r, y: Math.sin(ang) * r, a };
  }

  function ltPlanOf() {
    if (!intro) return null;
    if (intro.plan) return intro.plan;
    const M = LATI_T, P = { flow: [], gond: [], sway: [], rip: [] };
    // fase do fluxo do canal: devagar, depois contra a corrente
    let f = 0, g = -2.9;
    const DT = 0.05, N = 2400;
    for (let i = 0; i <= N; i++) {
      const t = i * DT;
      P.flow.push(f); P.gond.push(g);
      const sm = mewSmooth;
      const w = 0.05 * (1 - sm((t - M.REV0) / 1.2)) - 0.5 * sm((t - M.REV0) / 1.2) * (1 - sm((t - M.REV1) / 1.6)) - 0.12 * sm((t - M.REV1) / 1.6);
      f += w * DT;
      const slow = sm((t - M.GOND_SLOW0) / (M.GOND_SLOW1 - M.GOND_SLOW0)) * (1 - sm((t - M.GOND_GO) / 2.2));
      g += 0.28 * (1 - 0.93 * slow) * DT;
    }
    // balanço das lanternas e ondas na água: onde Latios passa
    const FX = G.LatiFX, np = FX.NPOST, pl = FX.makePlan().post;
    for (let k = 0; k < np; k++) P.sway.push([]);
    const prevD = new Array(np).fill(99), prev2 = new Array(np).fill(99);
    let lastRip = -9;
    for (let t = M.FLY0; t < M.STOP + 0.5; t += 0.03) {
      const L = ltLatiosAt(t);
      for (let k = 0; k < np; k++) {
        const d = Math.hypot(L.x - pl[k].x, L.y - pl[k].y);
        if (prevD[k] < prev2[k] && prevD[k] < d && prevD[k] < 7) P.sway[k].push({ t0: t - 0.03, amp: 10 * G.U.clamp(1 - prevD[k] / 7, 0, 1) * (k & 1 ? -1 : 1) });
        prev2[k] = prevD[k]; prevD[k] = d;
      }
      const r = Math.hypot(L.x, L.y);
      if (r > FX.R_CAN0 && r < FX.R_CAN1 + 0.6 && t - lastRip > 0.13) { lastRip = t; P.rip.push({ t0: t, x: L.x, y: L.y }); }
    }
    intro.plan = P;
    return P;
  }
  const ltTab = (tab, t, dt, ext) => {
    const i = t / dt, a = Math.floor(i);
    if (a >= tab.length - 1) return tab[tab.length - 1] + ext * (t - (tab.length - 1) * dt);
    if (a < 0) return tab[0];
    return lerp(tab[a], tab[a + 1], i - a);
  };
  function ltSway(k, t) {
    const P = ltPlanOf(), M = LATI_T;
    let s = 0;
    for (const im of P.sway[k]) {
      const d = t - im.t0;
      if (d > 0 && d < 9) s += im.amp * Math.exp(-d * 0.8) * Math.sin(d * 5.2 + k);
    }
    s += 3.2 * bump_(t, M.WIND0 + 1.2, 1.0) + 2.4 * bump_(t, M.SHAD0 + 0.9, 0.55) * (k & 1 ? 1 : -1) + 3.0 * bump_(t, M.CROSS0 + 0.9, 0.8) * (k < 6 ? 1 : -1);
    return s;
  }

  function ltState(t) {
    const M = LATI_T, sm = mewSmooth, S = {};
    const post = t >= M.FRAME ? sm((t - M.FRAME) / 2.5) : 0;
    S.dark = 0.08 + 0.2 * sm(t / 36) + 0.12 * bump_(t, M.SHAD0 + 0.9, 0.7) + 0.06 * bump_(t, M.WIND0 + 1.4, 1.0);
    S.warm = 0.95 - 0.3 * sm(t / 38);
    S.lit = 0.78 + 0.1 * sm(t / 20) + 0.22 * sm((t - M.GLOW0) / 1.4) * (1 - 0.45 * sm((t - M.ORBIT1) / 3)) + 0.55 * bump_(t, M.LAST + 0.35, 0.8) + 0.18 * sm((t - M.LAST) / 3);
    S.winLit = 0.7 + 0.3 * sm(t / 20);
    S.orbB = 0.08 + 0.95 * bump_(t, M.ORB0 + 0.3, 0.4) + 0.7 * sm((t - M.GLOW0) / 1.2) * (1 - 0.5 * sm((t - M.ORBIT0) / 2.5)) + 1.0 * bump_(t, M.LAST + 0.2, 0.5);
    S.flow = ltTab(ltPlanOf().flow, t, 0.05, -0.12);
    S.distort = 0.9 * sm((t - M.REV0) / 2.5) * (1 - 0.65 * sm((t - M.EMERGE1) / 3)) + 0.3 * bump_(t, M.GLOW0 + 0.6, 0.9) + 0.4 * bump_(t, M.LAST + 0.3, 0.8);
    S.refl = 0.5 + 0.35 * sm((t - M.GLOW0) / 2);
    S.back = t >= M.REV0 && t < M.EMERGE1;
    S.flash = 0.45 * bump_(t, M.TOUCH + 0.12, 0.2) + 0.28 * bump_(t, M.GLOW0 + 0.5, 0.6) + 0.5 * bump_(t, M.LAST + 0.3, 0.35) + 0.2 * bump_(t, M.EMERGE0 + 0.1, 0.25);
    S.wind = 0.9 * bump_(t, M.SHAD0 + 0.9, 0.8) + 0.9 * bump_(t, M.WIND0 + 1.5, 1.3) + 0.8 * bump_(t, M.CROSS0 + 1.2, 1.0);
    S.windDir = t < M.FLY0 ? 0.35 : t < M.CROSS0 ? 0.2 : Math.PI - 0.2;
    S.air = { water: 0.02 * (1 - 0.7 * sm((t - M.BELL1) / 1.5)) + 0.011 * sm((t - M.REV0) / 2), wind: 0.006 + 0.03 * S.wind + 0.012 * sm((t - M.GLOW0) / 3), shim: 0.002 + 0.01 * sm((t - M.REFL0) / 3) + 0.014 * bump_(t, M.GLOW0 + 0.6, 1.4) + 0.012 * bump_(t, M.LAST + 0.3, 1.6) };
    S.post = post;
    return S;
  }

  const LT_CAM = (() => {
    const M = LATI_T;
    return [
      [0, -7, -3.0, 0.8], [3.4, -1.5, -2.6, 0.8], [6.0, 2.0, -1.8, 0.84], [8.2, 0.4, -0.8, 0.95], [10.4, 0, 0.1, 1.18],
      [12.8, 0, -0.4, 1.28], [14.4, 0, -0.6, 1.1], [M.STREAK0 - 0.5, 0, -5.4, 0.8], [M.STREAK1, 0, -5.0, 0.8], [M.FLY0 + 0.5, 0, -2.4, 0.78], [M.FLY0 + 1.5, 0, -1.2, 0.78], [M.BRAKE0, 1.2, -1.0, 0.82],
      [M.STOP + 0.2, 2.8, -1.2, 1.22], [M.TOUCH + 0.4, 2.8, -1.0, 1.3], [M.GLOW0 + 1.4, 0.8, -0.8, 1.0], [M.ORBIT0 + 0.6, 0, -0.6, 0.84],
      [M.ORBIT1, 0, -0.4, 0.84], [M.CROSS1, 0, -0.6, 0.88], [M.LINK0, 0, -0.4, 0.92], [M.LEAN0, 0, 0.3, 1.0],
      [M.TUCK0 + 0.8, 0, 0.8, 1.06], [M.LAST, 0, 0.9, 1.08], [M.FRAME, 0, 1.4, 1.0], [M.END, 0, 1.8, 1.0]
    ];
  })();
  function ltCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < LT_CAM.length - 2 && t >= LT_CAM[i + 1][0]) i++;
    const a = LT_CAM[i], b = LT_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.7 };
  }

  function ltApply(e, P, arena, ts, dt) {
    if (!e) return;
    e.cineOwnAnim = true;
    e.riftCine = true;
    e.flying = false;
    e.touchCd = 0.6;
    e.cineHide = !!P.hide;
    e.x = arena.x + P.x * ts;
    e.y = arena.y + P.y * ts;
    e.jumpLift = P.z;
    e.anim.once = false;
    e.anim.dir = P.dir;
    if (e.anim.base !== P.anim || intro.seeked) e.anim.loop(P.anim, P.spd);
    else e.anim.speed = P.spd;
    e.anim.update(dt);
    e.cineXform = { rot: P.rot || 0, alpha: P.alpha, ground: e.y, shade: 0, core: 1, rim: 0 };
  }

  function updateLatiIntro(dt, arena) {
    const M = LATI_T, sm = mewSmooth;
    ltPlanOf();
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera;
    const S = ltState(t);
    if (A && A.latiAir) {
      if (t >= M.FRAME + 0.5) A.latiAir(-1, -1, -1);
      else A.latiAir(S.air.water, S.air.wind, S.air.shim);
    }
    if (A && A.latiBell) {
      rgOnce('bell0', M.BELL0, () => A.latiBell(0));
      rgOnce('bell1', M.BELL0 + 1.1, () => A.latiBell(1));
      rgOnce('bell2', M.BELL1, () => A.latiBell(2));
      rgOnce('gond0', 0.6, () => A.latiGondola());
      rgOnce('gond1', 2.4, () => A.latiGondola());
      rgOnce('gond2', M.GOND_GO + 0.4, () => A.latiGondola());
      rgOnce('orb0', M.ORB0, () => A.latiOrb(0.7));
      rgOnce('rev', M.REV0, () => A.latiReverse(3.4));
      rgOnce('shadow', M.SHAD0, () => A.latiShadow());
      rgOnce('refl', M.REFL0, () => A.latiReflect());
      rgOnce('tilt', M.TILT0, () => A.latiTilt());
      rgOnce('emerge', M.EMERGE0, () => { A.latiEmerge(); if (cam) cam.kick(0.12); });
      rgOnce('cryL', M.EMERGE1 - 0.2, () => A.latiCry(1, 0.8));
      rgOnce('look', M.LOOK0 + 0.3, () => A.latiLook());
      rgOnce('wind0', M.WIND0, () => A.latiGust(1.9));
      rgOnce('streak', M.STREAK0, () => A.latiStreak());
      rgOnce('fly', M.FLY0, () => { A.latiFly(M.STOP - M.FLY0); if (cam) cam.kick(0.3); });
      rgOnce('brake', M.BRAKE0, () => A.latiBrake());
      rgOnce('cryS', M.STOP - 0.4, () => A.latiCry(0, 0.8));
      rgOnce('approach', M.APPROACH0, () => A.latiApproach());
      rgOnce('touch', M.TOUCH, () => { A.latiTouch(); if (cam) cam.kick(0.18); });
      rgOnce('glow', M.GLOW0, () => { A.latiGlow(); A.latiOrb(1.1); });
      rgOnce('orbit', M.ORBIT0, () => A.latiOrbit(M.ORBIT1 - M.ORBIT0));
      rgOnce('split', M.RSPLIT0 - 0.2, () => A.latiSplit());
      rgOnce('cross', M.CROSS0, () => { A.latiCross(); if (cam) cam.kick(0.22); });
      rgOnce('grooves', M.WINDG0, () => A.latiGrooves(M.WINDG1 - M.WINDG0));
      rgOnce('link', M.LINK0, () => A.latiLink());
      rgOnce('lean', M.LEAN0, () => A.latiLean());
      rgOnce('tuck', M.TUCK0, () => A.latiTuck());
      rgOnce('last', M.LAST, () => { A.latiPulse(1.3); A.latiOrb(1.4); if (cam) cam.kick(0.28); });
      rgOnce('start', M.FRAME - 0.4, () => A.latiStart());
      rgOnce('cryB0', M.FRAME + 0.2, () => A.latiCry(0, 1));
      rgOnce('cryB1', M.FRAME + 0.7, () => A.latiCry(1, 1));
      for (let i = 0; i < 4; i++) rgOnce('drop' + i, M.REFL0 + 0.6 + i * 0.5, () => A.latiRipple(i));
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Latios y Latias protegen Altomare!', 2.4, true); });

    const eS = bossEnt(), eA = entByDex(LATIAS);
    ltApply(eS, ltLatiosAt(t), arena, ts, dt);
    ltApply(eA, ltLatiasAt(t), arena, ts, dt);

    if (cam) {
      const goal = ltCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    const fin = (e, x, y) => {
      if (!e) return;
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + x * ts; e.y = arena.y + y * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = x < 0 ? 1 : 7;
    };
    fin(eS, LT_WF[0], LT_WF[1]);
    fin(eA, LT_E[0], LT_E[1]);
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.latiAir) A.latiAir(-1, -1, -1);
  }

  /* ---- desenho ---- */
  const ltPx = (arena, ts, P) => [arena.x + P.x * ts, arena.y + P.y * ts - P.z];
  function ltGradFor(t, gx) {
    const k = 0.5 + 0.5 * Math.sin(t * 1.3);
    return [[0, `rgba(255,170,150,${0.55 + 0.2 * k})`], [0.35, `rgba(255,255,255,0.35)`], [0.65, `rgba(170,150,255,${0.5 + 0.2 * (1 - k)})`], [1, 'rgba(255,200,120,0.5)']];
  }

  function drawLatiFloor(ctx) {
    if (!intro || intro.dex !== LATIOS || !G.LatiFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== LATIOS) return;
    const FX = G.LatiFX, M = LATI_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const t = ltT(), now = performance.now() / 1000, done = intro.done;
    const S = ltState(t), P = ltPlanOf();
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { now, lit: S.winLit });
    FX.drawFloorBase(ctx, ax, ay);
    // água: correnteza, reflexos, brilhos e lavagem azul/rosa
    const Ls = ltLatiosAt(t), La = ltLatiasAt(t);
    const lPx = [ax + Ls.x * ts, ay + Ls.y * ts], aPx = [ax + La.x * ts, ay + La.y * ts];
    const blue = done ? 0.35 : (sm((t - M.FLY0) / 0.6) * (1 - sm((t - M.STOP) / 1.6)) * 0.9 + 0.5 * bump_(t, M.TOUCH + 0.4, 0.9) + 0.3 * sm((t - M.CROSS1) / 1.5));
    const pink = done ? 0.35 : (sm((t - M.EMERGE0) / 1.5) * 0.5 + 0.5 * bump_(t, M.TOUCH + 0.4, 0.9) + 0.25 * sm((t - M.CROSS1) / 1.5));
    FX.drawWater(ctx, ax, ay, ts, t, now, {
      flow: S.flow, distort: S.distort, refl: S.refl, lit: S.lit, back: S.back,
      blue, pink, mix: done ? 0.7 : sm((t - M.LINK0) / (M.LINK1 - M.LINK0)),
      bluePos: lPx, pinkPos: aPx
    });
    FX.drawLanternReflections(ctx, ax, ay, ts, now, { lit: S.lit, sway: P.sway.map((_, k) => ltSway(k, t)) });
    // luz da esfera que se espalha pela praça e pelo canal
    const pulses = [[M.ORB0, 0.6, '#cfe8ff'], [M.GLOW0, 1.0, '#e6dcff'], [M.LAST, 1.3, '#d8ecff']];
    const bat = new FX.Batch();
    for (const [p0, k, col] of pulses) {
      const age = t - p0;
      if (age < 0 || age > 2.6) continue;
      const r = age * 7.2 * ts, a = (1 - age / 2.6) * 0.7 * k;
      if (r > (FX.R_CAN1 + 0.2) * ts) continue;
      for (let j = 0; j < 3; j++) FX.ringCells(bat, ax, ay, r - j * 2, col, a * (1 - j * 0.3), 1);
    }
    ctx.globalCompositeOperation = 'lighter';
    bat.flush(ctx);
    ctx.globalCompositeOperation = 'source-over';
    // gôndolas
    const gw = ltTab(P.gond, t, 0.05, 0.28);
    const RG = 10.75 * ts;
    for (const [ga, gr] of [[0.9, 11.12], [2.45, 11.1], [1.7, 11.14]]) FX.drawGondola(ctx, ax + Math.cos(ga) * gr * ts, ay + Math.sin(ga) * gr * ts, ga + Math.PI / 2, now);
    FX.drawGondola(ctx, ax + Math.cos(gw) * RG, ay + Math.sin(gw) * RG, gw + Math.PI / 2, now);
    // ondas deixadas por Latios sobre o canal
    for (const r of P.rip) FX.ripple(ctx, ax + r.x * ts, ay + r.y * ts, t - r.t0, 42, 56, 0.7, '#cfe8ff');
    if (!done) {
      // reflexos de Latias na fonte: acompanha o corpo e depois fica como lembrança
      const eA = entByDex(LATIAS), eS = bossEnt();
      if (eA && t >= M.REFL0) {
        const inA = sm((t - M.REFL0) / 1.4), tilt = Math.sin(sm((t - M.TILT0) / (M.TILT1 - M.TILT0)) * Math.PI) * 0.16;
        const memory = sm((t - (M.APPROACH0 + 0.3)) / 0.6);
        const follow = 1 - memory;
        const away = 1 - sm((Math.hypot(La.x, La.y) - 1.0) / 1.6);
        const splitFade = 1 - sm((t - M.RSPLIT0) / 0.6);
        const surfY = ay, hz = La.hide ? 0 : La.z;
        const wob = Math.sin(now * 3.1) * 0.02;
        const alpha = 0.78 * inA * (follow * away + memory * 0.72) * splitFade * (0.92 + 0.08 * Math.sin(now * 5));
        if (alpha > 0.01) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(ax, ay, FX.R_WATER * ts - 3, 0, TAU);
          ctx.arc(ax, ay, FX.R_FOUNT * 0 + 0.85 * ts, 0, TAU, true);
          ctx.clip('evenodd');
          const dir0 = eA.anim.dir;
          eA.anim.dir = 0;
          const fx = La.hide || memory > 0.5 ? ax : ax + La.x * ts;
          const fz = memory > 0.5 ? 18 : (La.hide ? 14 : hz);
          FX.silhouette(ctx, eA, fx, surfY + fz + 2, { flipY: true, rot: tilt + wob, grad: [[0, 'rgba(255,196,228,0.95)'], [0.5, 'rgba(255,150,205,0.85)'], [1, 'rgba(190,140,240,0.8)']], alpha });
          eA.anim.dir = dir0;
          ctx.restore();
        }
      }
      // pontos rosados que deslizam pela água
      if (t >= M.RSPLIT0 && t < M.RSPLIT1 + 1.4) {
        for (let i = 0; i < 2; i++) {
          const d = ltDot(i, t);
          if (d.a <= 0.01) continue;
          const pts = [];
          for (let k = 0; k < 18; k++) { const q = ltDot(i, t - k * 0.06); pts.push({ x: ax + q.x * ts, y: ay + q.y * ts }); }
          FX.drawRibbon(ctx, pts, { w: 1.8, a: d.a * 0.8, cols: ['#fff5fb', '#ffb4dc', '#e56aa6'] });
          const dx = ax + d.x * ts, dy = ay + d.y * ts;
          FX.glow(ctx, dx, dy, 26, 14, 0.6 * d.a, 'rgba(255,200,230,0.9)', 'rgba(255,110,190,0.25)');
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = d.a;
          ctx.fillRect(Math.round(dx / 2) * 2 - 2, Math.round(dy / 2) * 2 - 2, 4, 4);
          ctx.globalAlpha = 1;
          if (((t * 4) | 0) !== (((t - 0.06) * 4) | 0)) { /* a cada 0,25 s nasce uma onda */ }
          FX.ripple(ctx, dx, dy, (t * 2.4) % 1.2 / 2.4 * 1.0, 40, 30, 0.5 * d.a, '#ffd0ea');
        }
      }
      // reflexo azul de Latios sobre o canal (quando voa perto da água)
      if (eS && t >= M.FLY0 && t < M.CROSS1 + 0.6 && !Ls.hide) {
        const rr = Math.hypot(Ls.x, Ls.y);
        if (rr > FX.R_CAN0 - 0.8 && rr < FX.R_CAN1 + 0.8) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(ax, ay, FX.R_CAN1 * ts, 0, TAU);
          ctx.arc(ax, ay, FX.R_CAN0 * ts, 0, TAU, true);
          ctx.clip('evenodd');
          FX.silhouette(ctx, eS, ax + Ls.x * ts, ay + Ls.y * ts + Ls.z + 2, { flipY: true, color: '#6fb6ff', alpha: 0.5 * G.U.clamp(1 - Math.abs(rr - 10.75) / 1.6, 0, 1) });
          ctx.restore();
        }
      }
      // sombra que cruza a praça sem dono
      if (t >= M.SHAD0 && t < M.SHAD1 + 0.3) {
        const u = G.U.clamp((t - M.SHAD0) / (M.SHAD1 - M.SHAD0), 0, 1);
        FX.drawShadowPass(ctx, ax + lerp(8.5, -8.5, u) * ts, ay + lerp(-3.5, 4.5, u) * ts, Math.sin(u * Math.PI), 0.38);
      }
    }
    // correnteza de vento nos sulcos do piso
    if (t >= M.WINDG0 && t < M.WINDG1 + 1.2) {
      const u = (t - M.WINDG0) / 1.9;
      FX.drawGrooveWind(ctx, ax, ay, ts, u, 0.9 * (1 - sm((t - M.WINDG1) / 1.2)), '#b8e4ff');
      if (u > 0.25) FX.drawGrooveWind(ctx, ax, ay, ts, u - 0.25, 0.6 * (1 - sm((t - M.WINDG1) / 1.2)), '#ffd6ec');
    }
    ctx.restore();
  }

  function ltTrailPts(fn, t, dur, n, ax, ay, ts) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const P = fn(t - i * dur / n);
      pts.push({ x: ax + P.x * ts, y: ay + P.y * ts - P.z - LT_FOOT });
    }
    return pts;
  }

  function drawLatiAir(ctx) {
    if (!intro || intro.dex !== LATIOS || !G.LatiFX) return;
    const arena = arenaOf();
    if (!arena || arena.dex !== LATIOS) return;
    const FX = G.LatiFX, M = LATI_T, ts = tile(), sm = mewSmooth;
    const ax = arena.x, ay = arena.y;
    const t = ltT(), now = performance.now() / 1000, done = intro.done;
    const S = ltState(t), P = ltPlanOf();
    const cam = G.Camera;
    ctx.save();
    const Ls = ltLatiosAt(t), La = ltLatiasAt(t);
    if (!done) {
      // pétalas e folhas levadas pelo vento
      FX.drawPetals(ctx, ax, ay, ts, now, S.wind, S.windDir);
      // faixa azul no céu entre os telhados
      if (t >= M.STREAK0 - 0.1 && t < M.STREAK1 + 0.8) {
        const u = (t - M.STREAK0) / (M.STREAK1 - M.STREAK0);
        FX.drawSkyStreak(ctx, ax - 24 * ts, ay - 14.6 * ts, ax + 24 * ts, ay - 15.6 * ts, G.U.clamp(u, 0, 1.25), 0.34, 1 - sm((t - M.STREAK1) / 0.8), now);
      }
      // rastro azul de Latios (uma única fita contínua)
      const eS = bossEnt(), eA = entByDex(LATIAS);
      if (eS && t >= M.FLY0) {
        const spd = G.U.clamp(Ls.v / 5, 0, 1);
        const a = t < M.STOP ? 1 : (t < M.ORBIT0 ? 1 - sm((t - M.STOP) / 1.1) : spd);
        const dur = t < M.STOP ? 1.1 : 0.85;
        if (a > 0.02) {
          const pts = ltTrailPts(ltLatiosAt, t, dur, 44, ax, ay, ts);
          FX.drawRibbon(ctx, pts, { w: t < M.STOP ? 9 : 6.5, a: a * (t < M.STOP ? 1 : 0.9), spark: true, cols: ['#f4ffff', '#74d4ff', '#2f7cff'] });
          FX.drawRibbon(ctx, pts.slice(0, 30), { w: 3.2, a: a, cols: ['#ffffff', '#f4ffff', '#bfeaff'] });
          for (let i = 0; i < pts.length; i += 7) FX.glow(ctx, pts[i].x, pts[i].y, 30 - i * 0.4, 16, a * 0.28 * (1 - i / pts.length), 'rgba(170,225,255,0.8)', 'rgba(70,140,255,0.2)');
        }
        FX.aura(ctx, ax + Ls.x * ts, ay + Ls.y * ts - Ls.z - LT_FOOT, 50 + 26 * (t >= M.TUCK0 ? sm((t - M.TUCK0) / 1.4) : 0) + 14 * bump_(t, M.LAST + 0.3, 0.8), 0.38 + 0.4 * (t >= M.TUCK0 ? sm((t - M.TUCK0) / 1.4) : 0) + 0.3 * bump_(t, M.LAST + 0.3, 0.8), 'blue');
      }
      // véu rosado de Latias na órbita e ao se separar
      if (eA && t >= M.APPROACH0 && t < M.ORBIT1 + 2.4) {
        const a = sm((t - M.ORBIT0 + 0.4) / 0.8) * (1 - sm((t - M.ORBIT1 - 0.4) / 1.8));
        if (a > 0.02) FX.drawVeil(ctx, ltTrailPts(ltLatiasAt, t, 1.7, 46, ax, ay, ts), a, now);
      }
      if (eA && t >= M.EMERGE0) {
        const [px, py] = ltPx(arena, ts, La);
        // brilho de entrada e luz que desliza pelo corpo (a silhueta refrata o ambiente)
        const emerge = bump_(t, M.EMERGE0 + 0.5, 0.5);
        if (emerge > 0.03) {
          FX.silhouette(ctx, eA, px, py, { color: '#ffe6f4', alpha: emerge * 0.85, add: true, rot: La.rot });
          FX.ripple(ctx, ax, ay, t - M.EMERGE0, 56, 70, 0.8, '#ffd8ee');
          FX.ripple(ctx, ax, ay, t - M.EMERGE0 - 0.35, 56, 70, 0.6, '#cfe8ff');
        }
        FX.silhouette(ctx, eA, px, py, { grad: ltGradFor(t), alpha: 0.4 * La.alpha, rot: La.rot, gx: Math.sin(now * 1.1) * 60 });
        const lean = t >= M.LEAN0 ? sm((t - M.LEAN0) / 1.0) : 0;
        FX.aura(ctx, px, py - LT_FOOT, 46 + 14 * lean, (0.22 + 0.3 * lean + 0.35 * bump_(t, M.TOUCH + 0.3, 0.7)) * La.alpha, 'pink');
        if (t >= M.LEAN0) FX.drawIllusionDots(ctx, px, py - LT_FOOT, now, lean * (1 - sm((t - M.FRAME - 0.8) / 1.6)), 34, 40, 14);
        else if (t >= M.REFL0 && t < M.LOOK0 + 1) FX.drawIllusionDots(ctx, px, py - LT_FOOT, now, 0.5 * La.alpha, 30, 34, 8);
      }
      // luz azul + rosa onde elas se tocam
      if (t >= M.TOUCH) {
        const cx = ax + lerp(LT_TOUCH[0], LT_STOP[0], 0.55) * ts, cy = ay + lerp(LT_TOUCH[1], LT_STOP[1], 0.55) * ts - 26 - LT_FOOT * 0.8;
        FX.drawContact(ctx, cx, cy, t - M.TOUCH, 1);
      }
    }
    // lanternas penduradas
    FX.drawLanternsAir(ctx, ax, ay, ts, now, { lit: S.lit, sway: P.sway.map((_, k) => ltSway(k, t)) });
    ctx.restore();
  }

  function drawLatiOverlay(ctx, w, h) {
    if (!intro || intro.dex !== LATIOS || !G.LatiFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const t = ltT(), S = ltState(t);
    const M = LATI_T;
    const dim = intro.done ? 0 : 0.5 * bump_(t, M.FLY0 + 0.6, 0.5) * (t < M.STOP ? 1 : 0);
    G.LatiFX.drawGrade(ctx, w, h, { dark: S.dark + dim * 0.1, warm: S.warm, flash: S.flash, blue: t >= M.FLY0 ? 0.35 * mewSmooth((t - M.FLY0) / 2) : 0, pink: t >= M.EMERGE0 ? 0.3 * mewSmooth((t - M.EMERGE0) / 2) : 0 });
  }

  /** Bases de pedra com lanterna e a esfera da fonte: ordenadas por y com os personagens. */
  function latiDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'lati' || !G.LatiFX) return [];
    if (a._latiDraw) return a._latiDraw;
    const ts = tile();
    const out = LT_PLINTHS.map((p, i) => {
      const cx = a.x + (p[0] + 1) * ts, cy = a.y + (p[1] + 1) * ts;
      return {
        y: cy + ts * 0.9,
        draw(ctx) {
          if (!intro || intro.dex !== LATIOS) return;
          const S = ltState(ltT());
          G.LatiFX.drawPlinth(ctx, cx, cy, ts, performance.now() / 1000, S.lit, i);
        }
      };
    });
    out.push({
      y: a.y + ts * 0.7,
      draw(ctx) {
        if (!intro || intro.dex !== LATIOS) return;
        const S = ltState(ltT());
        G.LatiFX.drawOrb(ctx, a.x, a.y, performance.now() / 1000, { bright: S.orbB * 0.6, pulse: S.orbB * 0.4 });
      }
    });
    a._latiDraw = out;
    return out;
  }


  /* ====================== JIRACHI ======================
   * "O Desejo que Não Dorme". Palco de festival, de noite: flauta e sinos ao longe, lanternas balançam e os bilhetes
   * de desejo tremulam. A música para no meio de uma nota, o vento morre e as lanternas se apagam uma a uma (as
   * distantes primeiro); uma faixa azul do cometa cresce no céu e os bilhetes seguem mexendo sozinhos. No centro,
   * sobre a almofada dourada, o casulo de cristal pulsa e abre as cinco camadas (cada uma acende uma lanterna com
   * uma estrela). Jirachi sobe de olhos fechados, as fitas se desenrolam, ele boceja e gira uma vez; o azul do
   * tapete e o dourado das lanternas se refletem nele. Os bilhetes se soltam dos fios em grupos, orbitam e mostram
   * desenhos de luz (estrela, flor, casa, silhueta) que viram pontinhos. Ele abre um olho e fecha. Quando o
   * jogador dá um passo, os bilhetes param, as fitas apontam para ele, as lanternas se apagam de uma vez, as
   * marcas da testa acendem e os papéis formam uma estrela de cinco pontas. Jirachi inclina a cabeça, a estrela
   * vira cinco fitas de luz, a música volta grave e espaçada, o vento volta de lados diferentes. As fitas viram
   * pontos que correm pela borda do palco, as lanternas acendem em azul, branco e dourado; Jirachi flutua para o
   * lado oposto, um sino toca uma vez e a música de luta entra. Tudo sai de intro.t (debugSeek funciona). */
  const JIRACHI = 385;
  const JR_T = {
    FEST_STOP: 3.2, OUT0: 3.6, OUT1: 7.4, BAND0: 3.8, BAND1: 7.2, PULSE0: 7.6,
    OPEN: [9.0, 10.2, 11.4, 12.6, 13.8], OPEN_DUR: 1.7,
    RISE0: 13.8, RISE1: 17.6, RIB0: 14.6,
    YAWN0: 17.9, YAWN1: 19.1, SPIN0: 19.4, SPIN1: 21.0, SETTLE1: 22.6,
    WISH0: 22.6, WISH_STEP: 0.5, ICON_LAG: 1.5,
    EYE0: 27.8, EYE1: 29.4, STEP0: 29.9, STEP1: 30.9,
    ALERT: 30.9, STAR0: 31.1, STAR1: 32.7, DEF0: 34.5, DEF1: 36.1,
    RING0: 37.4, RING1: 40.2, RELIGHT0: 38.0, RELIGHT1: 40.6, MOVE0: 38.0, MOVE1: 40.8,
    BELL: 41.2, FRAME: 41.6, ADV0: 41.6, END: 43.2
  };
  const JR_PILLARS = [[-7, -5], [5, -5], [-7, 4], [5, 4]];
  const JR_FIGHT = [0, -4.4];
  const JR_STAR_LIGHT = [1, 15, 6, 20, 10];       // lanternas internas que acendem com as pétalas
  function jirachiPillars() { return JR_PILLARS; }

  function jrT() {
    if (!intro || intro.dex !== JIRACHI) return JR_T.END + 6;
    if (!intro.done) return intro.t;
    return JR_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }

  let jrOrd = null;
  function jrOrder() {
    if (jrOrd) return jrOrd;
    const FX = G.JirachiFX, P = FX.makePlan(), M = JR_T, n = P.lanterns.length;
    const out = new Array(n), relight = new Array(n), outer = [], inner = [];
    P.lanterns.forEach((l, i) => (l.grp ? inner : outer).push(i));
    const byHash = (arr, s) => arr.slice().sort((a, b) => FX.hash(a, 3, s) - FX.hash(b, 3, s));
    byHash(outer, 11).forEach((i, r) => { out[i] = M.OUT0 + r * (2.7 / outer.length); });
    byHash(inner, 12).forEach((i, r) => { out[i] = M.OUT0 + 2.7 + r * ((M.OUT1 - M.OUT0 - 2.7) / inner.length); });
    const ang = i => { const a = P.lanterns[i].ang + Math.PI / 2; return ((a % TAU) + TAU) % TAU; };
    P.lanterns.map((_, i) => i).sort((a, b) => ang(a) - ang(b)).forEach((i, r) => { relight[i] = M.RELIGHT0 + r * ((M.RELIGHT1 - M.RELIGHT0 - 0.4) / n); });
    const star = {};
    JR_STAR_LIGHT.forEach((k, layer) => { star[inner[k % inner.length]] = layer; });
    jrOrd = { out, relight, star, inner, outer };
    return jrOrd;
  }

  /** Pose do Jirachi (tiles; lift em px acima do chão). Função pura de t. */
  function jrPose(t) {
    const M = JR_T, sm = mewSmooth;
    const o = { show: false, gx: 0, gy: 0, lift: 0, dir: 0, rot: 0, alpha: 0, spd: 1.2 };
    o.alpha = sm((t - (M.OPEN[4] + 0.4)) / 1.0);
    o.show = o.alpha > 0.01;
    const bob = Math.sin(t * 2.0) * 1.8;
    let lift = lerp(8, 56, sm((t - M.RISE0) / (M.RISE1 - M.RISE0)));
    let rot = 0;
    if (t >= M.YAWN0 && t < M.YAWN1) {
      const u = (t - M.YAWN0) / (M.YAWN1 - M.YAWN0);
      rot = -0.17 * Math.sin(Math.PI * u);
      lift += 4 * Math.sin(Math.PI * u);
    }
    if (t >= M.SPIN0 && t < M.SPIN1) {
      const u = (t - M.SPIN0) / (M.SPIN1 - M.SPIN0);
      o.dir = Math.floor(sm(u) * 8) % 8;
      lift += 10 * Math.sin(Math.PI * u);
    }
    lift = lerp(lift, 34, sm((t - M.SPIN1) / (M.SETTLE1 - M.SPIN1)));
    lift += bob;
    if (t >= M.ALERT) lift += 3 * sm((t - M.ALERT) / 0.4);
    rot += 0.15 * sm((t - M.DEF0) / 0.8);
    const mv = sm((t - M.MOVE0) / (M.MOVE1 - M.MOVE0));
    rot *= 1 - 0.7 * mv;
    o.gy = lerp(0, JR_FIGHT[1], mv);
    lift = lerp(lift, 30 + bob, mv);
    if (t >= M.ADV0) {
      lift = lerp(30 + bob, 0, sm((t - M.ADV0) / (M.END - 0.25 - M.ADV0)));
      rot += 0.14 * Math.sin(Math.PI * G.U.clamp((t - M.ADV0) / (M.END - M.ADV0), 0, 1));
    }
    o.lift = Math.max(0, lift);
    o.rot = rot;
    o.spd = t < M.RISE0 + 1 ? 0.8 : 1.1;
    return o;
  }

  function jrCenter(t, ax, ay, ts) {
    const p = jrPose(t);
    return { x: ax + p.gx * ts, y: ay + p.gy * ts - p.lift - 24 };
  }

  const JR_STAR_R = 2.35;
  /** Centro da estrela de bilhetes: em volta do corpo, voltada para o jogador. */
  function jrStarC(t, ax, ay, ts) { const c = jrCenter(t, ax, ay, ts); return { x: c.x, y: c.y + 8 }; }
  /** Bilhetes: soltura, órbita, congelamento e estrela. */
  function jrNotes(t, S, ax, ay, ts, now) {
    const FX = G.JirachiFX, P = FX.makePlan(), M = JR_T, sm = mewSmooth;
    const out = [];
    if (t > M.DEF0 + 0.9) return out;
    const N = P.notes.length;
    const tf = Math.min(t, M.ALERT);
    const calm = 1 - sm((t - M.ALERT) / 0.25);        // depois do alerta: nada mais balança
    const cj = jrCenter(tf, ax, ay, ts);
    const starC = jrStarC(t, ax, ay, ts);
    const alpha = 1 - sm((t - M.DEF0) / 0.4);
    const Rs = JR_STAR_R * ts, alpha0 = -(Math.PI / 2) + (t - M.STAR0) * 0.32;
    const V = m => { const a = -Math.PI / 2 + m * TAU / 5; return [Math.cos(a), Math.sin(a)]; };
    for (let j = 0; j < N; j++) {
      const n = P.notes[j];
      const tr = M.WISH0 + n.grp * M.WISH_STEP + n.delay;
      const rec = { n, ci: n.col, a: alpha, front: true, light: 0, rot: 0, wsc: 1, thread: null, icon: null, x: 0, y: 0 };
      const flut = Math.sin(now * 2.1 + n.ph) * 0.22 * calm;
      const wsc = 0.72 + 0.28 * Math.cos(now * 1.4 + n.ph * 2);
      const tied = tt => {
        if (n.src === 's') {
          const q = FX.stringPt(1, n.span, n.u, ax, ay, ts, tt, S.wind);
          return { x: q.x + Math.sin(tt * 1.6 + n.ph) * 1.1 * calm, y: q.y + n.len, ax: q.x, ay: q.y };
        }
        const r = (FX.R_STAGE - 0.14) * ts;
        return { x: ax + Math.cos(n.ang) * r, y: ay + Math.sin(n.ang) * r - 12, ax: null, ay: null };
      };
      if (t < tr) {
        const p = tied(now);
        rec.x = p.x; rec.y = p.y; rec.rot = flut; rec.wsc = wsc;
        if (p.ax != null) rec.thread = [p.ax, p.ay];
        rec.front = n.src === 's' || Math.sin(n.ang) > -0.2;
        out.push(rec);
        continue;
      }
      // órbita (ângulo em função do tempo congelado em ALERT)
      const th = n.th0 + n.w * (tf - tr);
      const flyU = G.U.clamp((tf - tr) / 1.7, 0, 1), fe = sm(flyU);
      const R = n.orbR * ts;
      const ox = Math.cos(th) * R, oy = Math.sin(th) * R * 0.5;
      const orb = { x: cj.x + ox, y: cj.y + oy - (n.zOff - 16) };
      const s0 = tied(tr + (n.src === 's' ? 0 : 0));
      const p0 = { x: s0.x, y: s0.y };
      let x = lerp(p0.x, orb.x, fe), y = lerp(p0.y, orb.y, fe) - 26 * Math.sin(Math.PI * flyU);
      rec.front = Math.sin(th) > 0 || flyU < 0.5;
      rec.rot = Math.sin(now * 2.3 + n.ph) * 0.35 * calm + Math.cos(th) * 0.15;
      rec.wsc = calm > 0.01 ? wsc * calm + (1 - calm) : 1;
      rec.light = 0.16 * fe * calm;
      // desenho de luz sobre o bilhete
      const ti0 = tr + M.ICON_LAG;
      const ia = sm((t - ti0) / 0.4) * (t < M.ALERT ? 1 : 0.0);
      const d = sm((t - (ti0 + 1.3)) / 1.1);
      if (t >= ti0 && d < 0.999 && t < M.ALERT) rec.icon = { id: n.icon, a: ia, d, ph: n.ph };
      // estrela de cinco pontas
      if (t >= M.STAR0) {
        const rank = j, st = rank / N * 0.5;
        const e = sm((t - M.STAR0 - st) / (M.STAR1 - M.STAR0 - 0.5));
        const sIdx = (rank + 0.5) / N * 5, seg = Math.floor(sIdx), f = sIdx - seg;
        const va = V((seg * 2) % 5), vb = V(((seg + 1) * 2) % 5);
        let lx = lerp(va[0], vb[0], f) * Rs, ly = lerp(va[1], vb[1], f) * Rs;
        const ca = Math.cos(alpha0 + Math.PI / 2), sa = Math.sin(alpha0 + Math.PI / 2);
        const tx = starC.x + lx * ca - ly * sa, ty = starC.y + lx * sa + ly * ca;
        x = lerp(x, tx, e); y = lerp(y, ty, e);
        rec.front = true;
        rec.rot = lerp(rec.rot, Math.atan2(vb[1] - va[1], vb[0] - va[0]) + alpha0 + Math.PI / 2 - Math.PI / 2, e);
        rec.light = lerp(rec.light, 0.2, e);
        rec.icon = null;
      }
      rec.x = x; rec.y = y;
      out.push(rec);
    }
    return out;
  }

  /** Pontinhos que correm pelo friso do palco (no chão). */
  function jrDots(t, ax, ay, ts) {
    const M = JR_T, sm = mewSmooth, out = [];
    if (t < M.RING0 || t > M.RING1 + 1.6) return out;
    const c0 = jrCenter(M.RING0, ax, ay, ts);
    const NR = 5, ND = 12;
    for (let r = 0; r < NR; r++) {
      for (let d = 0; d < ND; d++) {
        const id = r * ND + d, ang0 = (id / (NR * ND)) * TAU + 0.3, t0 = M.RING0 + d * 0.05 + r * 0.04;
        const R = 9.55 * ts;
        const fl = sm((t - t0) / 1.25);
        const c = jrCenter(Math.max(M.RING0, Math.min(t, M.MOVE1)), ax, ay, ts);
        const run = Math.max(0, t - t0 - 1.0) * 1.35;
        const th = ang0 + run;
        const px = lerp(c.x, ax + Math.cos(th) * R, fl) + Math.sin(fl * Math.PI) * Math.cos(ang0) * 22;
        const py = lerp(c.y, ay + Math.sin(th) * R, fl) - Math.sin(fl * Math.PI) * 30;
        const fade = (1 - sm((t - M.RING1) / 1.5)) * sm((t - t0) / 0.2);
        const col = r % 3 === 0 ? '#ffffff' : r % 3 === 1 ? '#9fd0ff' : '#ffe08a';
        out.push({ x: px, y: py, a: fade, c: col });
        for (let k = 1; k <= 3; k++) {
          const thk = th - k * 0.045;
          if (fl > 0.99) out.push({ x: ax + Math.cos(thk) * R, y: ay + Math.sin(thk) * R, a: fade * (1 - k * 0.28), c: col });
        }
      }
    }
    return out;
  }

  let jrCache = null;
  function jrS(t) {
    const done = !!(intro && intro.done);
    if (jrCache && jrCache.t === t && jrCache.done === done) return jrCache;
    const FX = G.JirachiFX, P = FX.makePlan(), M = JR_T, sm = mewSmooth, ORD = jrOrder();
    const a = arenaOf();
    const S = { t, done };
    const n = P.lanterns.length;
    S.lit = new Array(n); S.mode = new Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      let lit = 1, mode = 0;
      const sl = ORD.star[i];
      if (t >= ORD.relight[i]) { lit = sm((t - ORD.relight[i]) / 0.35); mode = [1, 3, 2][i % 3]; }
      else if (t >= M.ALERT) lit = sl != null && t < M.ALERT + 0.12 ? 1 - sm((t - M.ALERT) / 0.12) : 0;
      else if (sl != null && t >= M.OPEN[sl] + 0.5) { lit = sm((t - M.OPEN[sl] - 0.5) / 0.5); mode = 1; }
      else if (t >= ORD.out[i]) lit = 1 - sm((t - ORD.out[i]) / 0.3);
      S.lit[i] = lit; S.mode[i] = mode;
      sum += lit;
    }
    S.crate = [0, 1, 2, 3].map(k => {
      const off = M.OUT0 + 3.6 + k * 0.3, rl = M.RELIGHT0 + 1.0 + k * 0.35;
      if (t >= rl) return { lit: sm((t - rl) / 0.35), mode: [1, 2, 3, 1][k] };
      if (t >= off) return { lit: 0, mode: 0 };
      return { lit: 1 - sm((t - off) / 0.3), mode: 0 };
    });
    S.amb = 0.2 + 0.8 * (sum / n);
    S.wind = t < M.FEST_STOP ? 1 : t >= M.DEF0 + 0.3 ? sm((t - M.DEF0 - 0.3) / 0.8) : 1 - sm((t - M.FEST_STOP) / 0.5);
    S.windMode = t >= M.DEF0 + 0.3 ? 'mixed' : 'calm';
    S.band = t < M.BAND0 ? 0.05 : t >= M.RELIGHT1 ? lerp(1, 0.55, sm((t - M.RELIGHT1) / 3)) : sm((t - M.BAND0) / (M.BAND1 - M.BAND0));
    S.open = M.OPEN.map(o => G.U.clamp((t - o) / M.OPEN_DUR, 0, 1));
    const mo = (S.open[0] + S.open[1] + S.open[2] + S.open[3] + S.open[4]) / 5;
    S.core = 0.22 * sm((t - M.PULSE0) / 1.2) + 0.62 * mo + 0.1 * (t >= M.RISE0 ? 1 : 0);
    if (t >= M.ALERT) S.core = Math.max(S.core, 0.7);
    if (t >= M.FRAME) S.core = lerp(S.core, 0.6, sm((t - M.FRAME) / 1.5));
    S.pulse = t >= M.PULSE0 && t < M.OPEN[0] + 0.5 ? 1 : 0.25;
    S.waves = [];
    M.OPEN.forEach(o => {
      const u = (t - o - 0.3) / 1.7;
      if (u > 0 && u < 1.2) S.waves.push({ r0: Math.max(0, u * 9.5 - 2.6), r1: u * 9.5 + 0.2, k: 0.8 * (1 - u / 1.2) });
    });
    const wu = (t - M.ALERT - 0.05) / 1.0;
    if (wu > 0 && wu < 1.4) S.waves.push({ r0: Math.max(0, wu * 10.5 - 3.5), r1: wu * 10.5 + 0.2, k: 0.95 * (1 - wu / 1.4) });
    S.stitch = 0.06 + 0.16 * S.core + (t >= M.DEF0 ? 0.3 * sm((t - M.DEF0) / 1.0) * (1 - sm((t - M.RELIGHT1) / 2.5)) * (0.8 + 0.2 * Math.sin(t * 2.4)) : 0);
    S.flash = 0;
    for (const [m, k, w] of [[M.ALERT + 0.03, 0.8, 0.14], [M.DEF0, 0.35, 0.2], [M.BELL, 0.5, 0.25], [M.EYE0 + 0.6, 0.12, 0.4], [M.RISE0 + 0.5, 0.22, 0.4], [M.SPIN0 + 0.4, 0.1, 0.4]]) S.flash += k * FX.bump(t, m, w);
    for (const o of M.OPEN) S.flash += 0.1 * FX.bump(t, o + 0.25, 0.2);
    S.flash = Math.min(1, S.flash);
    S.dark = 0.42 * (1 - S.amb) + (t >= M.ALERT && t < M.DEF1 ? 0.12 : 0);
    S.blueG = 0.35 * sm((t - M.BAND0) / 4) * (1 - sm((t - M.RELIGHT0) / 2.5));
    S.goldG = t >= M.RELIGHT0 ? 0.5 * sm((t - M.RELIGHT0) / 1.5) * (1 - sm((t - M.FRAME) / 2)) : 0;
    S.pose = jrPose(t);
    S.eye = sm((t - M.EYE0) / 0.5) * (1 - sm((t - M.EYE1 + 0.5) / 0.5));
    const yu = (t - M.YAWN0) / (M.YAWN1 - M.YAWN0);
    S.mouth = yu > 0 && yu < 1 ? Math.sin(Math.PI * yu) : 0;
    S.marks = sm((t - M.ALERT) / 0.3) * (1 - sm((t - M.DEF1) / 1.4));
    S.unroll = sm((t - M.RIB0) / 1.8);
    S.taut = sm((t - M.ALERT) / 0.35) * (1 - sm((t - M.DEF0) / 0.8));
    S.ribA = 1 - sm((t - (M.FRAME + 0.2)) / 1.2);
    S.lrib = sm((t - M.DEF0) / (M.DEF1 - M.DEF0)) * (1 - sm((t - M.RING0) / 0.5));
    S.refl = sm((t - (M.SPIN1 - 0.4)) / 1.2) * (1 - sm((t - M.ALERT) / 0.3));
    if (a) {
      const ts = tile();
      S.notes = jrNotes(t, S, a.x, a.y, ts, performance.now() / 1000);
    } else S.notes = [];
    S.air = {
      night: t < M.OUT0 ? 0.0034 : t < M.OUT1 ? lerp(0.0034, 0.0006, sm((t - M.OUT0) / (M.OUT1 - M.OUT0))) : t >= M.ALERT ? 0.0003 : 0.0006,
      wind: 0.0042 * (t < M.FEST_STOP ? 1 : 0) + 0.011 * S.wind * (t >= M.DEF0 ? 1 : 0),
      shim: 0.0015 + 0.011 * S.core * sm((t - M.PULSE0) / 2) + 0.008 * S.band * (t < M.RELIGHT1 ? 1 : 0.4),
      pad: t >= M.DEF0 ? 0.013 * sm((t - M.DEF0) / 1.5) * (1 - sm((t - M.RING1) / 1.5)) : 0
    };
    jrCache = S;
    return S;
  }

  const JR_CAM = [
    [0, 0, -1.5, 0.84], [3.2, 0, -2.4, 0.86], [4.8, 0, -9.6, 0.78], [8.0, 0, -9.0, 0.8],
    [9.0, 0, -1.2, 0.95], [9.6, 0, -0.9, 1.2], [13.8, 0, -1.2, 1.42], [17.6, 0, -1.7, 1.3],
    [19.4, 0, -1.5, 1.42], [22.0, 0, -0.9, 1.2], [22.8, 0, -0.5, 1.0], [27.2, 0, -0.5, 0.96],
    [28.0, 0, -1.7, 1.85], [29.4, 0, -1.7, 1.85], [30.4, 0, 1.6, 1.0], [31.6, 0, 1.2, 1.12], [34.2, 0, 0.8, 1.2],
    [35.0, 0, -0.7, 1.5], [37.0, 0, -0.6, 1.3], [38.6, 0, 0.1, 0.86], [41.0, 0, -0.8, 0.9],
    [41.6, 0, 0.7, 1.0], [43.2, 0, 2.2, 1.0]
  ];
  function jrCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < JR_CAM.length - 2 && t >= JR_CAM[i + 1][0]) i++;
    const a = JR_CAM[i], b = JR_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.7 };
  }

  function updateJirachiIntro(dt, arena) {
    const M = JR_T, sm = mewSmooth;
    jrOrder();
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = (t >= M.STEP0 && t < M.STEP1) ? 'Walk' : 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * (6 - 0.9 * sm((t - M.STEP0) / (M.STEP1 - M.STEP0)));
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera;
    const S = jrS(t);
    if (A && A.jirachiAir) {
      if (t >= M.FRAME + 0.5) A.jirachiAir(-1, -1, -1, -1);
      else A.jirachiAir(S.air.night, S.air.wind, S.air.shim, S.air.pad);
    }
    if (A && A.jirachiFestival) {
      rgOnce('fest', 0.05, () => A.jirachiFestival());
      rgOnce('windstop', M.FEST_STOP, () => A.jirachiHush());
      const ORD = jrOrder();
      // lanternas que se apagam: um sopro por grupo de três
      const outs = ORD.out.map((o, i) => [o, i]).sort((x, y) => x[0] - y[0]);
      outs.forEach(([o, i], r) => { if (r % 2 === 0) rgOnce('puff' + i, o, () => A.jirachiPuff(r)); });
      rgOnce('band', M.BAND0, () => A.jirachiBand());
      rgOnce('pulse0', M.PULSE0, () => A.jirachiPulse(0));
      rgOnce('pulse1', M.PULSE0 + 0.95, () => A.jirachiPulse(1));
      rgOnce('pulse2', M.PULSE0 + 1.7, () => A.jirachiPulse(2));
      M.OPEN.forEach((o, i) => {
        rgOnce('open' + i, o, () => { A.jirachiPetal(i); if (cam) cam.kick(0.1); });
        rgOnce('star' + i, o + 0.5, () => A.jirachiLight(i));
      });
      rgOnce('rise', M.RISE0, () => A.jirachiRise());
      rgOnce('ribbon', M.RIB0, () => A.jirachiRibbon());
      rgOnce('yawn', M.YAWN0, () => A.jirachiYawn());
      rgOnce('spin', M.SPIN0, () => A.jirachiSpin());
      for (let g = 0; g < 6; g++) rgOnce('rel' + g, M.WISH0 + g * M.WISH_STEP, () => A.jirachiRelease(g));
      for (let g = 0; g < 6; g++) rgOnce('icon' + g, M.WISH0 + g * M.WISH_STEP + M.ICON_LAG + 0.1, () => A.jirachiIcon(g));
      rgOnce('motes', M.WISH0 + 2.9 + M.ICON_LAG, () => A.jirachiMotes());
      rgOnce('eye', M.EYE0, () => A.jirachiEye());
      rgOnce('step', M.STEP0 + 0.1, () => A.jirachiStep());
      rgOnce('step2', M.STEP0 + 0.55, () => A.jirachiStep());
      rgOnce('alert', M.ALERT, () => { A.jirachiAlert(); if (cam) cam.kick(0.22); });
      rgOnce('starform', M.STAR0, () => A.jirachiStar());
      rgOnce('defend', M.DEF0, () => { A.jirachiDefend(); if (cam) cam.kick(0.15); });
      rgOnce('music', M.DEF0 + 0.3, () => A.jirachiMusicBack());
      rgOnce('ring', M.RING0, () => A.jirachiRing());
      for (let i = 0; i < 6; i++) rgOnce('relight' + i, M.RELIGHT0 + i * 0.4, () => A.jirachiLight(i + 1));
      rgOnce('bell', M.BELL, () => A.jirachiBell());
      rgOnce('start', M.FRAME - 0.05, () => A.jirachiStart());
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Jirachi lucha sin despertar!', 2.6, true); });

    const e = bossEnt();
    if (e) {
      const P = S.pose;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + P.gx * ts;
      e.y = arena.y + P.gy * ts;
      e.jumpLift = P.lift;
      e.anim.once = false;
      e.anim.dir = P.dir;
      if (e.anim.base !== 'Idle' || intro.seeked) e.anim.loop('Idle', P.spd);
      else e.anim.speed = P.spd;
      e.anim.update(dt);
      e.cineHide = !P.show;
      e.cineXform = P.show ? { rot: P.rot, flip: false, alpha: P.alpha, ground: e.y, shade: 0, core: 1, rim: 0 } : null;
    }
    if (cam) {
      const goal = jrCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + JR_FIGHT[0] * ts; e.y = arena.y + JR_FIGHT[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.jirachiAir) A.jirachiAir(-1, -1, -1, -1);
  }

  /* ---- desenho ---- */
  function jrArena() {
    if (!intro || intro.dex !== JIRACHI || !G.JirachiFX) return null;
    const a = arenaOf();
    return a && a.dex === JIRACHI ? a : null;
  }
  const jrDrawNow = () => performance.now() / 1000;

  function drawJirachiFloor(ctx) {
    const arena = jrArena();
    if (!arena) return;
    const FX = G.JirachiFX, M = JR_T, ts = tile(), sm = mewSmooth, cam = G.Camera;
    const ax = arena.x, ay = arena.y, t = jrT(), now = jrDrawNow(), done = intro.done;
    const S = jrS(t), P = FX.makePlan();
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { now, band: S.band, fairy: 0.35 + 0.65 * S.amb });
    FX.drawFloorBase(ctx, ax, ay);
    // escuridão sobre o chão e o fundo (o céu fica de fora): some quando as lanternas acendem
    {
      const x0 = Math.floor((cam.left() - 96) / 2) * 2, w = cam.w + 192, y0 = ay - 17 * ts, y1 = cam.top() + cam.h + 96;
      const g = ctx.createLinearGradient(0, y0, 0, ay - 11.5 * ts);
      const dk = 0.62 * (1 - S.amb);
      g.addColorStop(0, 'rgba(3,6,24,0)');
      g.addColorStop(1, `rgba(3,6,24,${dk.toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, w, ay - 11.5 * ts - y0);
      ctx.fillStyle = `rgba(3,6,24,${dk.toFixed(3)})`;
      ctx.fillRect(x0, ay - 11.5 * ts, w, y1 - (ay - 11.5 * ts));
    }
    // poças de luz das lanternas no chão
    P.lanterns.forEach((l, i) => {
      const lit = S.lit[i];
      if (lit < 0.03) return;
      const q = FX.lanternAt(l, ax, ay, ts, now, S.wind);
      if (!cam.sees(q.gx, q.gy, 120)) return;
      const gl = S.mode[i] === 0 ? ['rgba(255,208,130,0.9)', 'rgba(255,140,60,0.25)'] : S.mode[i] === 1 ? ['rgba(170,215,255,0.9)', 'rgba(70,130,255,0.25)'] : S.mode[i] === 2 ? ['rgba(255,230,150,0.9)', 'rgba(255,180,50,0.25)'] : ['rgba(235,240,255,0.9)', 'rgba(150,170,255,0.25)'];
      FX.glow(ctx, q.gx, q.gy + 6, 96 * l.sc, 58 * l.sc, lit * (l.grp ? 0.3 : 0.2) * (0.94 + 0.06 * Math.sin(now * 5 + l.ph)), gl[0], gl[1]);
    });
    // onda de luz pelo bordado (cada camada que abre; o alerta)
    for (const w of S.waves) FX.drawStitchGlow(ctx, ax, ay, ts, w.k, w.r0, w.r1);
    FX.drawStitchGlow(ctx, ax, ay, ts, S.stitch * (0.85 + 0.15 * Math.sin(now * 2.2)));
    // brilho do casulo no tapete
    if (S.core > 0.02) FX.glow(ctx, ax, ay, 190, 130, S.core * 0.55 * (0.9 + 0.1 * Math.sin(now * 3)), 'rgba(205,230,255,0.9)', 'rgba(90,140,255,0.28)');
    if (!done) {
      // bilhetes atrás de Jirachi
      for (const r of S.notes) {
        if (r.front || r.a <= 0.02) continue;
        FX.drawNote(ctx, r.x, r.y, r.rot, r.wsc, r.ci, r.a * 0.92, r.light, 0.5 + 0.5 * S.amb);
      }
      // pontos que correm pelo friso e cometem luz
      const dots = jrDots(t, ax, ay, ts);
      if (dots.length) FX.drawDots(ctx, dots, true);
      if (t >= M.RING0 && t < M.RING1 + 1.5) FX.glow(ctx, ax, ay, 9.6 * ts, 9.6 * ts * 0.98, 0.07 * sm((t - M.RING0) / 1) * (1 - sm((t - M.RING1) / 1.5)), 'rgba(0,0,0,0)', 'rgba(140,190,255,0.5)');
    }
    ctx.restore();
  }

  function drawJirachiAir(ctx) {
    const arena = jrArena();
    if (!arena) return;
    const FX = G.JirachiFX, M = JR_T, ts = tile(), sm = mewSmooth, cam = G.Camera;
    const ax = arena.x, ay = arena.y, t = jrT(), now = jrDrawNow(), done = intro.done;
    const S = jrS(t), P = FX.makePlan();
    ctx.save();
    // postes, fios e bandeirolas
    FX.drawRig(ctx, ax, ay, ts, { now, amb: S.amb, wind: S.wind, windMode: S.windMode });
    // lanternas penduradas no fio
    const tb = new FX.Batch();
    P.lanterns.forEach((l, i) => {
      const q = FX.lanternAt(l, ax, ay, ts, now, S.wind);
      if (!cam.sees(q.x, q.y, 50)) return;
      for (let k = 0; k < l.hang; k += 2) tb.add('#d8c8a0', 0.8, q.x, q.y + k, 1);
      FX.drawLantern(ctx, q.x, q.y + l.hang, { kind: l.kind, mode: S.mode[i], lit: S.lit[i], sc: l.sc, flick: now * 5 + l.ph });
    });
    tb.flush(ctx);
    if (!done) {
      const e = bossEnt();
      // bilhetes à frente (presos nos fios, no friso e em órbita)
      const th = new FX.Batch(), ib = new FX.Batch();
      for (const r of S.notes) {
        if (!r.front || r.a <= 0.02) continue;
        if (r.thread) for (let k = 0; k < r.n.len; k += 2) th.add('#d8c8a0', 0.8, r.thread[0], r.thread[1] + k, 1);
        FX.drawNote(ctx, r.x, r.y, r.rot, r.wsc, r.ci, r.a, r.light, 0.5 + 0.5 * S.amb);
        if (r.icon) FX.drawIcon(ib, r.x, r.y - 6, r.icon.id, r.icon.a, r.icon.d, r.icon.ph);
      }
      th.flush(ctx);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ib.flush(ctx); ctx.restore();
      // iluminação dos desenhos: brilho suave por trás de cada um
      for (const r of S.notes) if (r.icon && r.icon.a > 0.05 && r.icon.d < 0.6) FX.glow(ctx, r.x, r.y - 6, 22, 22, r.icon.a * (1 - r.icon.d) * 0.22, 'rgba(255,240,190,0.9)', 'rgba(140,190,255,0.25)');
      // linhas de luz da estrela
      if (t >= M.STAR0 && t < M.DEF0 + 0.9) {
        const k = sm((t - M.STAR0 - 0.6) / 1.4) * (1 - sm((t - M.DEF0) / 0.4));
        if (k > 0.02) {
          const Rs = JR_STAR_R * ts, c0 = jrStarC(t, ax, ay, ts);
          const al = -(Math.PI / 2) + (t - M.STAR0) * 0.32 + Math.PI / 2;
          const lb = new FX.Batch();
          const V = m => { const a = -Math.PI / 2 + m * TAU / 5; const x = Math.cos(a) * Rs, y = Math.sin(a) * Rs; return [c0.x + x * Math.cos(al) - y * Math.sin(al), c0.y + x * Math.sin(al) + y * Math.cos(al)]; };
          for (let s = 0; s < 5; s++) {
            const va = V((s * 2) % 5), vb = V(((s + 1) * 2) % 5), n = Math.ceil(Math.hypot(vb[0] - va[0], vb[1] - va[1]) / 2);
            for (let i = 0; i <= n; i++) lb.add(i % 5 === 0 ? '#ffffff' : '#a8d0ff', k * 0.55, lerp(va[0], vb[0], i / n), lerp(va[1], vb[1], i / n), 1);
          }
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; lb.flush(ctx); ctx.restore();
          FX.glow(ctx, c0.x, c0.y, Rs * 1.3, Rs * 1.3, k * 0.12, 'rgba(235,245,255,0.9)', 'rgba(110,160,255,0.25)');
        }
      }
      if (e && S.pose.show) {
        const k = G.Sprites.PX * ((e.anim && e.anim.scale) || 1);
        const fx = e.x, fy = e.y - (e.jumpLift || 0);
        const cy = fy - (e.bodyH || 40) * 0.42;
        // luz do cometa e das lanternas sobre o corpo
        if (S.refl > 0.02 && S.pose.alpha > 0.5) {
          FX.silhouette(ctx, e, fx, fy, { color: '#ffffff', alpha: 0.12 * S.refl, add: true, rot: S.pose.rot, pv: (e.bodyH || 40) * 0.42 });
          FX.silhouette(ctx, e, fx, fy, { grad: [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(120,160,255,0)'], [1, 'rgba(60,100,240,1)']], alpha: 0.5 * S.refl, rot: S.pose.rot, pv: (e.bodyH || 40) * 0.42 });
        }
        // aura suave
        FX.glow(ctx, fx, cy, 54, 54, (0.12 + 0.22 * S.core) * S.pose.alpha, 'rgba(235,245,255,0.8)', 'rgba(130,170,255,0.2)');
        if (t < M.RISE1 + 1.4) FX.drawRise(ctx, fx, fy + 6, 40, 60, now, 26, 0.9 * sm((t - M.OPEN[4]) / 0.6) * (1 - sm((t - M.RISE1) / 1.4)));
        // rosto: pálpebras, olho, bocejo, marcas
        if (S.pose.dir === 0 || S.pose.dir === 4) FX.drawFace(ctx, fx, fy, k, { lids: false, eye: S.eye, mouth: S.mouth, marks: S.marks });
        else if (S.marks > 0.02) FX.drawFace(ctx, fx, fy, k, { lids: false, eye: 0, mouth: 0, marks: S.marks });
        // fitas de tecido
        FX.drawHeadRibbons(ctx, { x: fx, y: fy, k, unroll: S.unroll, taut: S.taut, tang: Math.PI / 2, now, a: S.ribA * S.pose.alpha });
        // cinco fitas de luz em volta
        if (S.lrib > 0.02) {
          const cc = { x: fx, y: cy };
          for (let r = 0; r < 5; r++) {
            const pts = [];
            const len = 40 * S.lrib;
            for (let i = 0; i < len; i++) {
              const a = now * 0.62 * (r & 1 ? -1 : 1) + r * TAU / 5 - i * 0.075;
              const R = (1.75 + 0.35 * Math.sin(r * 2.1 + now * 0.4)) * ts;
              const tilt = r * 0.63;
              const ex = Math.cos(a) * R, ey = Math.sin(a) * R * 0.62;
              pts.push({ x: cc.x + ex * Math.cos(tilt) - ey * Math.sin(tilt) * 0.6, y: cc.y + ex * Math.sin(tilt) * 0.45 + ey * Math.cos(tilt) });
            }
            FX.drawStrip(ctx, pts, { w: 3.4, cols: ['#ffffff', r & 1 ? '#a8d0ff' : '#ffe9a0', r & 1 ? '#4f86e8' : '#e0a83a'], a: S.lrib, add: true, spark: true, taper: 0.5, fadeEnd: 0.55 });
          }
          FX.glow(ctx, cc.x, cc.y, 70, 70, S.lrib * 0.3, 'rgba(240,248,255,0.9)', 'rgba(130,170,255,0.25)');
        }
      }
    }
    ctx.restore();
  }

  function drawJirachiOverlay(ctx, w, h) {
    if (!intro || intro.dex !== JIRACHI || !G.JirachiFX) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = jrS(jrT());
    G.JirachiFX.drawGrade(ctx, w, h, { dark: S.dark, blue: S.blueG, gold: S.goldG, flash: S.flash, warm: 0 });
  }

  /** Casulo e pilhas de caixas: ordenados por y junto aos personagens. */
  function jirachiDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'jirachi' || !G.JirachiFX) return [];
    if (a._jrDraw) return a._jrDraw;
    const ts = tile();
    const out = JR_PILLARS.map((p, i) => ({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) {
        if (!intro || intro.dex !== JIRACHI) return;
        const S = jrS(jrT());
        G.JirachiFX.drawCrate(ctx, a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2, performance.now() / 1000, { kind: i % 4, mode: S.crate[i].mode, lit: S.crate[i].lit });
      }
    }));
    out.push({
      y: a.y - 6,
      draw(ctx) {
        if (!intro || intro.dex !== JIRACHI) return;
        const S = jrS(jrT());
        G.JirachiFX.drawCocoon(ctx, a.x, a.y - 4, performance.now() / 1000, { open: S.open, core: S.core, pulse: S.pulse });
      }
    });
    a._jrDraw = out;
    return out;
  }


  /* ====================== XERNEAS ======================
   * "O Ciclo da Vida" no Anfiteatro das Estações: clareira circular de quatro quartos (inverno NO, primavera NE,
   * verão SE, outono SO), no escuro e no frio, cercada de árvores. Uma folha seca cai no centro e desliza sozinha;
   * a geada brilha e um sino toca uma vez. Uma linha de luz percorre o anel e deixa a vida atrás: o gelo derrete e
   * brotam folhas, flores abrem, o capim fica dourado e folhas vermelhas se soltam das árvores. Uma silhueta
   * atravessa o arco natural do norte, a cada casco acende uma marca de luz (em três delas abre uma flor). No
   * centro, os sete chifres se acendem da ponta esquerda à direita e as cores iluminam os quatro quartos, ligados
   * por um círculo. Xerneas ergue a cabeça e uma onda de vida corre rente ao chão: derrete, abre, inclina o capim
   * e levanta as folhas num redemoinho; chega à borda e sobe pelas árvores em brilhos. O sino volta com um acorde;
   * ele encara o jogador, o círculo se apaga, as folhas caem devagar e a música entra com um passo à frente.
   * Tudo sai de intro.t (debugSeek funciona). */
  const XERNEAS = 716;
  const XR_T = {
    LEAF0: 1.0, LAND: 5.0, SLIDE0: 5.5, SLIDE1: 6.7, FROST0: 3.0, BELL1: 6.0,
    SWEEP0: 8.0, SWEEP1: 17.0,
    MIST0: 14.6, SIL0: 16.8, WALK0: 17.4, WALK1: 27.2, GLINT0: 24.8,
    HORN0: 28.4, HORN1: 32.4, RING0: 29.6,
    RAISE0: 33.2, PULSE0: 34.2, PULSE_SPEED: 6.4,
    GAZE0: 39.4, LEAFFALL0: 39.0, RINGOFF0: 39.6, RINGOFF1: 41.6,
    FRAME: 42.8, STEP0: 42.0, STEP1: 43.3, END: 45.2
  };
  const XR_PILLARS = [[-7, -5], [5, -5], [-7, 4], [5, 4]];
  const XR_REST = [0, -1.4];
  const XR_FIGHT = [0, -0.7];
  const XR_PATH0 = -13.8;
  function xerneasPillars() { return XR_PILLARS; }

  function xrT() {
    if (!intro || intro.dex !== XERNEAS) return XR_T.END + 6;
    if (!intro.done) return intro.t;
    return XR_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  const xrArchY = () => (G.XerneasFX ? G.XerneasFX.ARCH.y : -8.3);
  function xrWalkY(t) {
    const M = XR_T, u = G.U.clamp((t - M.WALK0) / (M.WALK1 - M.WALK0), 0, 1);
    return lerp(XR_PATH0, XR_REST[1], lerp(u, mewSmooth(u), 0.55));
  }
  /** Passos: instante, ponto no chão e quais deixam uma flor luminosa. Função pura das constantes. */
  let xrStepList = null;
  function xrSteps() {
    if (xrStepList) return xrStepList;
    const M = XR_T, out = [];
    for (let k = 0; ; k++) {
      const tk = M.WALK0 + 0.55 + k * 0.7;
      if (tk > M.WALK1 - 0.5) break;
      out.push({ k, t: tk, x: (k % 2 ? 1 : -1) * 0.34, y: xrWalkY(tk) + 0.12, fl: false, col: 0, life: 0 });
    }
    const n = out.length, pick = [Math.floor(n * 0.5), Math.floor(n * 0.7), Math.floor(n * 0.9)];
    pick.forEach((i, c) => { const st = out[i]; if (st) { st.fl = true; st.col = c; st.life = Math.max(1.5, M.PULSE0 + 0.5 - st.t); } });
    xrStepList = out;
    return out;
  }

  /** Pose do Xerneas (tiles). Função pura de t. */
  function xrPose(t) {
    const M = XR_T, sm = mewSmooth;
    const o = { show: false, gx: 0, gy: xrWalkY(t), anim: 'Idle', spd: 0.85, alpha: 0, dark: 0 };
    o.alpha = sm((t - M.SIL0) / 1.4);
    o.show = o.alpha > 0.01;
    if (t >= M.WALK0 && t < M.WALK1 - 0.5) { o.anim = 'Walk'; o.spd = 0.6; }
    if (t >= M.STEP0) {
      o.gy = lerp(XR_REST[1], XR_FIGHT[1], sm((t - M.STEP0) / (M.STEP1 - M.STEP0)));
      if (t < M.STEP1) { o.anim = 'Walk'; o.spd = 0.5; }
    }
    // escuro ao longe e atrás do arco; depois "escuro e elegante"; a luz dos chifres e da onda o revela aos poucos
    const ay = xrArchY();
    let dk = o.gy < ay - 0.5 ? 0.95 : lerp(0.95, 0.5, sm((o.gy - (ay - 0.5)) / 3.2));
    dk = lerp(dk, 0.36, sm((t - M.GLINT0) / 3));
    dk = lerp(dk, 0.12, sm((t - (M.PULSE0 + 0.4)) / 2.0));
    dk = lerp(dk, 0, sm((t - M.GAZE0) / 2.5));
    o.dark = dk;
    return o;
  }

  let xrCache = null;
  function xrS(t) {
    const done = !!(intro && intro.done);
    if (xrCache && xrCache.t === t && xrCache.done === done) return xrCache;
    const M = XR_T, sm = mewSmooth, FX = G.XerneasFX;
    const S = { t, done };
    const sf = G.U.clamp((t - M.SWEEP0) / (M.SWEEP1 - M.SWEEP0), 0, 1);
    S.sweep = sf * TAU;
    S.frontK = t < M.SWEEP0 ? 0 : 1 - sm((t - (M.SWEEP1 + 0.1)) / 0.9);
    S.frost = sm((t - M.FROST0) / 3.5);
    S.pulseR = t >= M.PULSE0 ? (t - M.PULSE0) * M.PULSE_SPEED : -1;
    S.pulseK = t >= M.PULSE0 ? 1 - sm((S.pulseR - 12.6) / 3.2) : 0;
    S.pulseNear = r => (S.pulseR > 0 ? Math.exp(-Math.pow((r - S.pulseR) / 1.7, 2)) : 0);
    const tRim = M.PULSE0 + 11.3 / M.PULSE_SPEED;
    S.tRim = tRim;
    S.bgAlive = 0.62 * sm((t - tRim) / 1.3);
    S.bgFlash = FX ? FX.bump(t, tRim + 0.7, 0.6) : 0;
    S.dawn = 0.55 * sm((t - tRim) / 2.4);
    S.wind = 0.12 + 0.2 * sm((t - M.SWEEP0) / 3) + 0.7 * (FX ? FX.bump(t, M.PULSE0 + 0.9, 1.3) : 0);
    S.life = sm((t - M.SWEEP1) / 3.0);
    const tArch = M.SWEEP0 + ((Math.PI / 2 + 0.1) / TAU) * (M.SWEEP1 - M.SWEEP0);
    S.archAlive = sm((t - tArch) / 0.9);
    S.stumps = [0, 1, 2, 3].map(k => sm((S.sweep - (k + 0.5) * Math.PI / 2) / 0.35));
    S.pose = xrPose(t);
    S.prints = [];
    for (const st of xrSteps()) {
      const age = t - st.t;
      if (age < 0 || age > (st.fl ? st.life + 1.6 : 1.6)) continue;
      S.prints.push({ x: st.x, y: st.y, age, fl: st.fl, col: st.col, life: st.life });
    }
    // chifres
    S.horn = {
      prog: sm((t - M.HORN0) / (M.HORN1 - M.HORN0)),
      glint: sm((t - M.GLINT0) / (M.HORN0 - M.GLINT0)) * (1 - sm((t - M.HORN0) / 1.5)),
      flow: t * 0.045,
      a: Math.min(1, 0.18 + 0.82 * sm((t - M.HORN0) / 1.2)) * (1 + 0.35 * (FX ? FX.bump(t, M.PULSE0 + 0.2, 0.5) : 0)) * (done ? 0.55 : 1) * (t > M.GAZE0 ? lerp(1, 0.6, sm((t - M.GAZE0) / 2)) : 1)
    };
    // anel arco-íris e luz dos quartos
    S.ring = { k: sm((t - M.RING0) / 1.4) * (1 - sm((t - M.RINGOFF0) / (M.RINGOFF1 - M.RINGOFF0))), reveal: sm((t - M.RING0) / 1.8), sec: sm((t - (M.HORN0 + 1.2)) / 1.2) * (1 - sm((t - (M.PULSE0 - 0.5)) / 0.7)) };
    S.dots = { k: sm((t - (M.HORN0 + 0.8)) / 1.2) * (1 - sm((t - M.RINGOFF0) / (M.RINGOFF1 - M.RINGOFF0))), reveal: sm((t - (M.HORN0 + 0.6)) / 2.8) };
    S.mist = sm((t - M.MIST0) / 1.6) * (1 - 0.7 * sm((t - (M.WALK1 - 1.5)) / 2.0));
    S.mistBack = sm((t - M.MIST0) / 1.6) * (1 - sm((t - (M.WALK0 + 3.6)) / 2.0));
    S.lifted = sm((t - (M.PULSE0 + 0.3)) / 1.2);
    // gradação
    const amb = 0.18 + 0.4 * sf + 0.2 * sm((t - M.HORN0) / 3) + 0.22 * sm((t - M.PULSE0) / 2.5);
    S.dark = 0.42 * (1 - amb);
    S.blue = 0.26 * (1 - amb);
    S.vign = 0.64 - 0.34 * amb;
    S.rays = 0.9 * sm((t - M.HORN0) / 2.0) * (1 - sm((t - M.FRAME) / 2.5));
    S.warm = sm((t - M.PULSE0) / 2.0) * (1 - sm((t - M.FRAME) / 2.5));
    S.flash = FX ? Math.min(1, 0.85 * FX.bump(t, M.PULSE0 + 0.05, 0.14) + 0.16 * FX.bump(t, M.BELL1, 0.1) + 0.12 * FX.bump(t, M.HORN0 + 0.3, 0.25) + 0.12 * FX.bump(t, M.FRAME, 0.2)) : 0;
    S.air = {
      hush: 0.0036 * (1 - 0.6 * sm((t - M.SWEEP0) / 4)),
      life: 0.0012 + 0.0075 * sf + 0.004 * sm((t - M.PULSE0) / 3),
      pad: 0.009 * sm((t - M.GLINT0) / 3) * (1 - sm((t - M.GAZE0) / 3)) + 0.012 * (FX ? FX.bump(t, M.PULSE0 + 0.8, 1.2) : 0),
      shim: 0.0012 + 0.007 * sm((t - M.HORN0) / 2) * (1 - sm((t - M.GAZE0) / 3)) + 0.006 * (FX ? FX.bump(t, M.PULSE0 + 1.5, 1.5) : 0)
    };
    xrCache = S;
    return S;
  }

  const XR_CAM = [
    [0, 0, -3.8, 0.76], [2.0, 0, -3.2, 0.78], [4.2, 0, -0.6, 1.1], [5.0, 0, 0.1, 1.5], [6.8, 0, 0.0, 1.5],
    [8.2, 0, -0.5, 1.0], [9.8, 0, -1.8, 0.8], [15.0, 0, -2.4, 0.78], [16.8, 0, -6.4, 0.92], [19.5, 0, -8.0, 1.0],
    [23.0, 0, -5.4, 1.08], [27.0, 0, -2.8, 1.15], [28.6, 0, -3.7, 1.5], [32.2, 0, -3.9, 1.55], [33.5, 0, -2.5, 1.0],
    [34.8, 0, -1.2, 0.74], [37.8, 0, -1.0, 0.72], [39.2, 0, -2.7, 1.22], [41.6, 0, -1.4, 1.0],
    [43.0, 0, 0.8, 0.95], [45.2, 0, 2.0, 1.0]
  ];
  function xrCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < XR_CAM.length - 2 && t >= XR_CAM[i + 1][0]) i++;
    const a = XR_CAM[i], b = XR_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.5 };
  }

  function updateXerneasIntro(dt, arena) {
    const M = XR_T, sm = mewSmooth;
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6.2;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera;
    const S = xrS(t);
    if (A && A.xerneasAir) {
      if (t >= M.FRAME + 1.2) A.xerneasAir(-1, -1, -1, -1);
      else A.xerneasAir(S.air.hush, S.air.life, S.air.pad, S.air.shim);
    }
    if (A && A.xerneasBell) {
      rgOnce('leaf', M.LEAF0, () => A.xerneasLeaf());
      rgOnce('land', M.LAND, () => A.xerneasLand());
      rgOnce('slide', M.SLIDE0, () => A.xerneasSlide());
      for (let i = 0; i < 7; i++) rgOnce('frost' + i, M.FROST0 + 0.3 + i * 0.62, () => A.xerneasFrost(i));
      rgOnce('bell1', M.BELL1, () => A.xerneasBell(0));
      for (let i = 0; i < 4; i++) rgOnce('sec' + i, M.SWEEP0 + i * (M.SWEEP1 - M.SWEEP0) / 4 + 0.15, () => A.xerneasSector(i));
      rgOnce('arch', M.SIL0 - 0.9, () => A.xerneasArch());
      xrSteps().forEach(st => {
        rgOnce('st' + st.k, st.t, () => A.xerneasStep(st.k));
        if (st.fl) rgOnce('bl' + st.k, st.t + 0.28, () => A.xerneasBloom());
      });
      rgOnce('glint', M.GLINT0, () => A.xerneasGlint());
      for (let i = 0; i < 7; i++) rgOnce('horn' + i, M.HORN0 + ((i + 0.5) / 7 + 0.12) / 1.35 * (M.HORN1 - M.HORN0), () => A.xerneasHorn(i));
      rgOnce('hflow', M.HORN0 + (M.HORN1 - M.HORN0) * 0.92, () => A.xerneasHornFlow());
      rgOnce('ringon', M.RING0, () => A.xerneasRingOn());
      rgOnce('raise', M.RAISE0 - 0.2, () => A.xerneasRaise());
      rgOnce('pulse', M.PULSE0, () => { A.xerneasPulse(); if (cam) cam.kick(0.9); });
      rgOnce('bell2', M.PULSE0 + 0.05, () => A.xerneasBell(1));
      rgOnce('rim', S.tRim - 0.15, () => { A.xerneasRim(); if (cam) cam.kick(0.25); });
      rgOnce('gaze', M.GAZE0, () => A.xerneasGaze());
      rgOnce('start', M.FRAME - 0.05, () => A.xerneasStart());
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Xerneas, el Árbol de la Vida, te desafía!', 2.6, true); });

    const e = bossEnt();
    if (e) {
      const P = S.pose;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + P.gx * ts;
      e.y = arena.y + P.gy * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      const win = (t >= M.RAISE0 && t < M.RAISE0 + 1.8) ? 'Attack' : (t >= M.GAZE0 && t < M.GAZE0 + 1.4) ? 'Charge' : null;
      if (win && !intro.fired['an' + win]) {
        intro.fired['an' + win] = 1;
        e.anim.play(win, { speed: win === 'Attack' ? 0.3 : 0.45 });
      } else if (!e.anim.busy()) {
        e.anim.once = false;
        if (e.anim.base !== P.anim || intro.seeked) e.anim.loop(P.anim, P.spd); else e.anim.speed = P.spd;
      }
      e.anim.update(dt);
      e.cineHide = !P.show;
      e.cineXform = P.show ? { rot: 0, flip: false, alpha: P.alpha, ground: e.y, shade: 0, core: 1, rim: 0 } : null;
    }
    if (cam) {
      const goal = xrCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + XR_FIGHT[0] * ts; e.y = arena.y + XR_FIGHT[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.xerneasAir) A.xerneasAir(-1, -1, -1, -1);
  }

  /* ---- desenho ---- */
  function xrArena() {
    if (!intro || intro.dex !== XERNEAS || !G.XerneasFX || !G.XerneasFX2) return null;
    const a = arenaOf();
    return a && a.dex === XERNEAS ? a : null;
  }

  function drawXerneasFloor(ctx) {
    const arena = xrArena();
    if (!arena) return;
    const FX = G.XerneasFX, X2 = G.XerneasFX2, M = XR_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = xrT(), now = performance.now() / 1000, done = intro.done;
    const S = xrS(t);
    const cx = ax + XR_REST[0] * ts, cy = ay + XR_REST[1] * ts;
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { now, dawn: S.dawn, bgAlive: S.bgAlive, bgFlash: S.bgFlash });
    FX.drawFloorBase(ctx, ax, ay, S.sweep, ts);
    X2.drawFrost(ctx, ax, ay, ts, { sweep: S.sweep, k: S.frost, now });
    X2.drawMist(ctx, ax, ay, ts, { k: S.mist, back: S.mistBack, now });
    X2.drawGrowth(ctx, ax, ay, ts, { sweep: S.sweep, pulse: S.pulseR, wind: S.wind, now });
    X2.drawSteam(ctx, ax, ay, ts, { sweep: S.sweep, pulseNear: S.pulseNear, now });
    if (!done) {
      X2.drawFirstLeaf(ctx, ax, ay, ts, { M, t, now, lifted: S.lifted });
      X2.drawPrints(ctx, ax, ay, ts, { list: S.prints, now });
      if (S.ring.k > 0.02) X2.drawRing(ctx, ax, ay, ts, { cx, cy, R: 5.4, k: S.ring.k, reveal: S.ring.reveal, sec: S.ring.sec, now, t });
      X2.drawLightDots(ctx, ax, ay, ts, { k: S.dots.k, reveal: S.dots.reveal, now });
      X2.drawPulse(ctx, ax, ay, ts, { cx, cy, R: S.pulseR, k: S.pulseK, now });
      X2.drawFront(ctx, ax, ay, ts, { sweep: S.sweep, k: S.frontK, now });
    }
    ctx.restore();
  }

  function drawXerneasAir(ctx) {
    const arena = xrArena();
    if (!arena) return;
    const X2 = G.XerneasFX2, M = XR_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = xrT(), now = performance.now() / 1000;
    const S = xrS(t);
    ctx.save();
    X2.drawMotes(ctx, ax, ay, ts, { k: S.life * (intro.done ? 0.8 : 1), now });
    if (!intro.done) {
      X2.drawLeaves(ctx, ax, ay, ts, { M, t, now });
      X2.drawRimSparks(ctx, ax, ay, ts, { M, t, now });
    }
    ctx.restore();
  }

  function drawXerneasOverlay(ctx, w, h) {
    if (!intro || intro.dex !== XERNEAS || !G.XerneasFX2) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = xrS(xrT());
    G.XerneasFX2.drawGrade(ctx, w, h, { dark: S.dark, blue: S.blue, vign: S.vign, rays: S.rays, warm: S.warm, flash: S.flash, now: performance.now() / 1000 });
  }

  /** Arco, tocos e o que acompanha o corpo do Xerneas (silhueta escura e chifres), ordenados por y. */
  function xerneasDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'xerneas' || !G.XerneasFX || !G.XerneasFX2) return [];
    if (a._xrDraw) return a._xrDraw;
    const ts = tile(), FX = G.XerneasFX, X2 = G.XerneasFX2;
    const live = () => !!(intro && intro.dex === XERNEAS);
    const out = [{
      y: a.y + FX.ARCH.y * ts,
      draw(ctx) { if (!live()) return; FX.drawArch(ctx, a.x, a.y, ts, { alive: xrS(xrT()).archAlive }); }
    }];
    XR_PILLARS.forEach((p, i) => out.push({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) {
        if (!live()) return;
        FX.drawStump(ctx, i, a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2, xrS(xrT()).stumps[i]);
      }
    }));
    out.push({
      get y() { const e = bossEnt(); return e ? e.y + 0.6 : -1e9; },
      draw(ctx) {
        if (!live()) return;
        const e = bossEnt();
        if (!e || e.dead || e.cineHide || !e.anim) return;
        const S = xrS(xrT()), now = performance.now() / 1000;
        const fx = e.x, fy = e.y - (e.jumpLift || 0);
        if (!G.Camera.sees(fx, fy, 200)) return;
        if (!intro.done && S.pose.dark > 0.01) X2.tint(ctx, e, fx, fy, { color: '#050a22', alpha: S.pose.dark * S.pose.alpha });
        X2.antlerGlow(ctx, e, fx, fy, { prog: intro.done ? 1 : S.horn.prog, glint: intro.done ? 0 : S.horn.glint, flow: intro.done ? now * 0.05 : S.horn.flow, a: S.horn.a * S.pose.alpha, now });
      }
    });
    a._xrDraw = out;
    return out;
  }


  /* ====================== YVELTAL ======================
   * "O Eclipse Carmesim" na Bacia do Eclipse: água escura e rasa no alto de um planalto, lisa como espelho, sob um
   * céu vinho/roxo/preto com o sol quase encoberto. O jogador se vê no reflexo e vê as árvores secas ao longe. Uma
   * faixa escura passa pelo REFLEXO do céu (o céu de verdade fica parado) e uma forma enorme, de asas largas e cauda
   * de penas, cruza o reflexo por cima do sol negro. O vento cessa, depois as folhas, o eco e o marulho: silêncio.
   * Pontos de luz deslizam para a silhueta de Yveltal sob a água, deixando rastros escuros. A silhueta abre as asas
   * (ondas em linhas retas) e ele se desprende do espelho: primeiro as asas, achatadas sobre a superfície, depois o
   * corpo; o reflexo fica atrasado, com as asas fechadas. Sobe, as asas acendem em vermelho das pontas para o centro,
   * as luzes restantes são sugadas por elas e o céu escurece. Uma batida de asas empurra a névoa para a borda, a
   * sombra cobre o centro e o sigilo vermelho e preto aparece na água; o som volta de repente num chamado grave com
   * eco longo. Ele desce, paira diante do jogador com anéis de ondas escuras, a música entra e as asas se abrem.
   * Tudo sai de intro.t (debugSeek funciona). */
  const YVELTAL = 717;
  const YV_T = {
    BAND0: 4.2, BAND1: 10.6, SHAPE0: 6.0, SHAPE1: 11.4,
    WIND0: 6.6, WIND1: 8.4, LEAF0: 8.0, LEAF1: 9.6, ECHO0: 9.4, ECHO1: 11.0, WATER0: 10.8, WATER1: 12.2,
    LIGHT0: 11.0, LIGHTB0: 18.6, REFL0: 12.4,
    OPEN0: 16.0, EMERGE0: 17.0, EMERGE1: 20.0, REFL2: 19.6,
    RISE0: 19.4, RISE1: 24.0, RED0: 20.6, RED1: 25.0,
    FLAP0: 25.6, SIGIL0: 27.0, CRY0: 28.4,
    DESC0: 30.4, DESC1: 33.0, FRAME: 33.4, OPENALL0: 35.0, END: 36.6
  };
  const YV_PILLARS = [[-7, -5], [5, -5], [-7, 4], [5, 4]];
  const YV_G0 = [0, -1.8];
  const YV_FIGHT = [0, -0.7];
  function yveltalPillars() { return YV_PILLARS; }

  function yvT() {
    if (!intro || intro.dex !== YVELTAL) return YV_T.END + 6;
    if (!intro.done) return intro.t;
    return YV_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  let yvA = null, yvR = null, yvScale = 1, yvBase = 1, yvCache = null, yvWind = null;
  const YV_K = 2;
  function yvAnims(e) {
    if (yvA && !(e && e.anim && e.anim.scale && e.anim.scale !== yvBase)) return;
    yvBase = (e && e.anim && e.anim.scale) || yvBase;
    const sh = !!(e && e.anim && e.anim.shiny), fm = e && e.anim ? e.anim.form : '';
    yvA = new G.Sprites.Animator(YVELTAL, yvBase * YV_K, sh, fm);
    yvR = new G.Sprites.Animator(YVELTAL, yvBase * YV_K, sh, fm);
    yvScale = yvBase * YV_K;
  }
  /** O sprite é maior na entrada (escala x2) e volta ao normal ao pousar, para o corpo da fenda continuar igual. */
  function yvApplyK(t) {
    if (!yvA) return;
    const M = YV_T, k = Math.round(lerp(YV_K, 1, mewSmooth((t - (M.OPENALL0 + 0.2)) / (M.END - M.OPENALL0 - 0.2))) * 10) / 10;
    yvScale = yvBase * k;
    yvA.scale = yvScale; yvR.scale = yvScale;
  }
  /** Pose fixa de um animador: quadro escolhido por tique (1/60 s), em laço ou parado no último. Função pura. */
  function yvSetPose(a, name, ticks, loop) {
    if (!a) return;
    if (a._yvName !== name) { a.play(name, { hold: true }); a._yvName = name; }
    const m = G.Sprites.animMeta(a.dex, a.cur, a.shiny, a.form);
    if (!m || !m.d) return;
    let tot = 0;
    for (const d of m.d) tot += d;
    let tk = loop ? ((ticks % tot) + tot) % tot : Math.min(Math.max(0, ticks), tot - 0.01), f = 0;
    while (f < m.n - 1 && tk >= m.d[f]) { tk -= m.d[f]; f++; }
    a.once = true; a.hold = true; a.frame = f; a.t = tk; a.done = true; a.dir = 0;
  }
  function yvAnimAt(t) {
    const M = YV_T;
    if (t >= M.OPENALL0) return { name: 'Attack', ticks: (t - M.OPENALL0) * 60 * 0.5, loop: false };
    if (t >= M.DESC0 + 1.3) return { name: 'Attack', ticks: 0, loop: false };
    return { name: 'Idle', ticks: Math.max(0, t - M.EMERGE0) * 60 * 0.5, loop: true };
  }
  function yvSpan(sc) {
    const m = G.Sprites.animMeta(YVELTAL, 'Idle', false, '');
    return (m ? m.w * 0.82 : 70) * G.Sprites.PX * sc;
  }
  /** Integral do vento (em células): as folhas param no ar quando ele morre. */
  function yvWindPos(t) {
    if (!yvWind) {
      const M = YV_T;
      yvWind = [0];
      for (let i = 1; i <= 300; i++) yvWind.push(yvWind[i - 1] + (1 - mewSmooth((i * 0.05 - M.WIND0) / (M.WIND1 - M.WIND0))) * 0.05 * 46);
    }
    const f = G.U.clamp(t / 0.05, 0, 300), i = Math.floor(f);
    return lerp(yvWind[i], yvWind[Math.min(300, i + 1)], f - i);
  }
  function yvLift(t) {
    const M = YV_T, sm = mewSmooth, bump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));
    let L = 0.05 + 1.05 * sm((t - M.EMERGE0) / (M.EMERGE1 - M.EMERGE0)) + 2.3 * sm((t - M.RISE0 - 0.8) / (M.RISE1 - M.RISE0 - 0.8));
    L += 0.12 * Math.sin(t * 0.9) * sm((t - M.EMERGE1) / 2) * (1 - sm((t - M.DESC1) / 0.8));
    L -= 0.5 * bump(t, M.FLAP0 + 0.5, 0.45);
    L -= 2.55 * sm((t - M.DESC0) / (M.DESC1 - M.DESC0));
    L -= 0.9 * sm((t - (M.OPENALL0 + 0.1)) / (M.END - M.OPENALL0 - 0.1));
    return Math.max(0, L);
  }

  function yvS(t) {
    const done = !!(intro && intro.done);
    if (yvCache && yvCache.t === t && yvCache.done === done) return yvCache;
    const M = YV_T, sm = mewSmooth, bump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2)), cl = G.U.clamp;
    const S = { t, done };
    S.e = 0.35 + 0.08 * sm((t - 6) / 5) + 0.14 * sm((t - 20) / 5) + 0.2 * sm((t - 25.4) / 3.4) + 0.18 * sm((t - 30) / 4);
    S.band = { k: (t - M.BAND0) / (M.BAND1 - M.BAND0), a: 0.92 };
    S.big = { k: (t - M.SHAPE0) / (M.SHAPE1 - M.SHAPE0), a: 1 };
    // corpo
    const P = { gx: YV_G0[0], gy: lerp(YV_G0[1], YV_FIGHT[1], sm((t - M.DESC0) / (M.END - M.DESC0))) };
    P.lift = yvLift(t);
    P.alpha = sm((t - M.EMERGE0) / 0.9);
    P.show = t >= M.EMERGE0 && P.alpha > 0.01 && !done;
    P.sy = (0.08 + 0.92 * sm((t - M.EMERGE0 - 0.3) / (M.EMERGE1 - M.EMERGE0 - 0.3))) * (1 - 0.12 * bump(t, M.FLAP0 + 0.45, 0.5));
    P.rot = 0.05 * bump(t, M.FLAP0 + 0.45, 0.55);
    P.reveal = sm((t - M.RED0) / (M.RED1 - M.RED0));
    P.glow = P.reveal * (0.66 + 0.34 * Math.sin(t * 2.1));
    P.anim = yvAnimAt(t);
    S.pose = P;
    // reflexos (silhueta dobrada -> asas abertas -> reflexo atrasado de asas fechadas -> reflexo alinhado)
    S.refA = 0.8 * sm((t - M.REFL0) / 2.0) * (1 - sm((t - (M.OPEN0 + 0.4)) / 0.8));
    S.refB = 0.8 * sm((t - M.OPEN0) / 0.8) * (1 - sm((t - (M.EMERGE0 + 1.2)) / 1.4));
    S.refC = 0.62 * sm((t - M.REFL2) / 1.6) * (1 - sm((t - (M.DESC0 + 0.8)) / 1.2));
    S.refD = done ? 0 : 0.55 * sm((t - (M.DESC0 + 0.8)) / 1.2);
    // ondas
    const R = [], line = (t0, o) => { const age = t - t0; if (age >= 0 && age <= o.life) R.push(Object.assign({ type: 'lines', age }, o)); };
    const ring = (t0, o) => { const age = t - t0; if (age >= 0 && age <= o.life) R.push(Object.assign({ type: 'ring', age }, o)); };
    const gy0 = YV_G0[1];
    line(M.OPEN0, { x: 0, y: gy0 + 0.6, v: 2.0, gap: 0.9, n: 4, hw: 4.4, reach: 6.5, both: true, life: 3.8, a: 0.8, col: '#8a7aa8' });
    line(M.OPEN0 + 0.9, { x: 0, y: gy0 + 0.6, v: 2.0, gap: 0.9, n: 3, hw: 4.0, reach: 6.0, both: true, life: 3.4, a: 0.6, col: '#7a6a98' });
    ring(M.EMERGE0 + 1.6, { x: 0, y: gy0 + 0.4, v: 1.8, life: 3.0, a: 0.55, sq: 0.6, col: '#6a5a8a' });
    ring(M.EMERGE0 + 2.7, { x: 0, y: gy0 + 0.4, v: 1.8, life: 3.0, a: 0.45, sq: 0.6, col: '#6a5a8a' });
    line(M.FLAP0, { x: 0, y: gy0 + 1.0, v: 5.6, gap: 1.3, n: 5, hw: 7.6, reach: 10, both: true, life: 3.2, a: 0.9, col: '#9a8ab8' });
    line(M.FLAP0 + 0.62, { x: 0, y: gy0 + 1.0, v: 5.0, gap: 1.3, n: 4, hw: 8.4, reach: 10, both: true, life: 3.0, a: 0.6, col: '#8a7aa8' });
    for (let k = 0; k < 4; k++) ring(M.CRY0 + k * 0.38, { x: 0, y: gy0 + 0.5, v: 5.4, life: 3.4, a: 0.8 - k * 0.1, sq: 0.6, col: k ? '#7a6a9a' : '#c04050', wide: true });
    for (let k = 0; k < 9; k++) ring(M.DESC1 - 0.4 + k * 0.95, { x: 0, y: YV_FIGHT[1] + 0.3, r0: 1.3, v: 1.5, life: 2.6, a: 0.75, sq: 0.6, col: '#3e2c5c' });
    ring(M.OPENALL0, { x: 0, y: YV_FIGHT[1] + 0.3, r0: 1.0, v: 7.0, life: 2.8, a: 0.95, sq: 0.6, col: '#e04a4a', wide: true });
    ring(M.END - 0.3, { x: 0, y: YV_FIGHT[1] + 0.3, r0: 1.0, v: 5.0, life: 2.4, a: 0.8, sq: 0.6, col: '#9a5a8a' });
    S.ripples = R;
    // sombra, sigilo, névoa, poeira, brilhos
    const fadeOut = 1 - sm((t - M.OPENALL0 - 0.5) / 2.4);
    S.shade = { k: sm((t - (M.FLAP0 + 0.6)) / 2.6) * fadeOut, grow: lerp(0.3, 1, sm((t - M.FLAP0) / 3)) };
    S.sigil = { k: sm((t - M.SIGIL0) / 2.4) * (1 - sm((t - M.OPENALL0 - 0.4) / 2.2)), pulse: 0.5 + 0.5 * Math.sin(t * 2.0) };
    S.mist = { k: 0.5 * sm((t - 19) / 4), push: sm((t - (M.FLAP0 + 0.4)) / 2.0) };
    S.dust = { pos: yvWindPos(t), a: 0.95 * (1 - sm((t - M.LEAF0) / (M.LEAF1 - M.LEAF0))) };
    S.glints = P.reveal * 0.85 * (P.alpha > 0.5 ? 1 : 0) * (1 - sm((t - (M.OPENALL0 + 0.3)) / 1.6));
    S.embers = P.reveal * 0.9 * (1 - sm((t - M.DESC1) / 2.5)) * 0.6;
    // gradação
    const ec = cl((S.e - 0.35) / 0.6, 0, 1);
    S.dark = (0.08 + 0.3 * ec) * (1 - 0.3 * sm((t - M.END) / 3));
    S.vign = 0.42 + 0.28 * ec;
    S.cold = 0.1 * (1 - ec);
    S.red = P.reveal * (0.5 + 0.5 * Math.sin(t * 2.1)) * (1 - sm((t - M.OPENALL0) / 2));
    S.flash = Math.min(1, 0.9 * bump(t, M.CRY0 + 0.08, 0.2) + 0.3 * bump(t, M.FLAP0 + 0.15, 0.15) + 0.5 * bump(t, M.OPENALL0 + 0.1, 0.2));
    // som
    const w0 = 1 - sm((t - M.WIND0) / (M.WIND1 - M.WIND0)), back = sm((t - M.CRY0) / 1.5) * (1 - sm((t - M.FRAME) / 3));
    S.air = {
      wind: 0.0042 * w0 + 0.0026 * back,
      leaves: 0.0028 * (1 - sm((t - M.LEAF0) / (M.LEAF1 - M.LEAF0))),
      echo: 0.0046 * (1 - sm((t - M.ECHO0) / (M.ECHO1 - M.ECHO0))) + 0.004 * back,
      water: 0.0026 * (1 - sm((t - M.WATER0) / (M.WATER1 - M.WATER0))) + 0.0022 * back,
      vac: 0.0011 * sm((t - M.WIND1) / 3) * (1 - sm((t - (M.CRY0 - 0.05)) / 0.15)),
      drone: 0.0085 * sm((t - M.LIGHT0 - 1) / 9) * (1 - sm((t - (M.CRY0 - 0.25)) / 0.3)) + 0.0075 * sm((t - M.CRY0) / 2.2) * (1 - sm((t - M.FRAME - 0.4) / 1.2))
    };
    yvCache = S;
    return S;
  }

  const YV_CAM = [
    [0, 0, -2.4, 0.8], [3.5, 0, -3.4, 0.82], [5.5, 0, -2.2, 0.92], [7.2, 0, -3.6, 0.95], [8.0, 0, -11.2, 0.78],
    [9.6, 0, -11.6, 0.78], [10.8, 0, -2.6, 0.96], [14.0, 0, -1.6, 1.06], [16.4, 0, -1.4, 1.22], [18.6, 0, -1.8, 1.24],
    [21.6, 0, -3.4, 1.0], [24.0, 0, -4.4, 0.86], [26.4, 0, -3.2, 0.9], [28.0, 0, -2.8, 0.95], [28.6, 0, -2.6, 1.14],
    [30.4, 0, -2.2, 0.96], [33.0, 0, -0.9, 0.95], [35.0, 0, 0.2, 1.0], [36.6, 0, 1.6, 1.0]
  ];
  function yvCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < YV_CAM.length - 2 && t >= YV_CAM[i + 1][0]) i++;
    const a = YV_CAM[i], b = YV_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.5 };
  }

  function updateYveltalIntro(dt, arena) {
    const M = YV_T, sm = mewSmooth;
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 6.2;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera, e = bossEnt();
    yvAnims(e);
    yvApplyK(t);
    const S = yvS(t);
    if (A && A.yveltalAir) {
      if (t >= M.FRAME + 1.6) A.yveltalAir(-1, -1, -1, -1, -1, -1);
      else A.yveltalAir(S.air.wind, S.air.leaves, S.air.echo, S.air.water, S.air.vac, S.air.drone);
    }
    if (A && A.yveltalCry) {
      const X2 = G.YveltalFX2;
      rgOnce('band', M.BAND0, () => A.yveltalBand());
      rgOnce('shape', M.SHAPE0 + 0.2, () => A.yveltalShape());
      if (X2) for (let gi = 0; gi < 14; gi++) {
        const L = X2.LIGHTS[gi * 4], td = X2.lightDepart(L, M), dur = L.dur * (L.B ? 0.8 : 1);
        rgOnce('lt' + gi, td, () => A.yveltalLight(gi));
        rgOnce('ab' + gi, td + dur, () => A.yveltalAbsorb());
        rgOnce('ab2' + gi, td + dur + 0.3, () => A.yveltalAbsorb());
      }
      rgOnce('refl', M.REFL0, () => A.yveltalReflect());
      rgOnce('open', M.OPEN0, () => A.yveltalOpen());
      rgOnce('emerge', M.EMERGE0, () => A.yveltalEmerge());
      rgOnce('ignite', M.RED0, () => A.yveltalIgnite());
      rgOnce('flap', M.FLAP0, () => { A.yveltalFlap(); if (cam) cam.kick(0.5); });
      rgOnce('cry', M.CRY0, () => { A.yveltalCry(); if (cam) cam.kick(1.2); });
      rgOnce('settle', M.DESC1 - 0.6, () => A.yveltalSettle());
      rgOnce('ring1', M.DESC1 - 0.4, () => A.yveltalRing());
      rgOnce('ring2', M.DESC1 + 0.55, () => A.yveltalRing());
      rgOnce('start', M.FRAME - 0.05, () => A.yveltalStart());
      rgOnce('burst', M.OPENALL0, () => { A.yveltalBurst(); if (cam) cam.kick(1.0); });
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Yveltal, el Eclipse Carmesí, te desafía!', 2.6, true); });

    if (e) {
      const P = S.pose;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + P.gx * ts;
      e.y = arena.y + P.gy * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.cineHide = true;
      e.cineXform = null;
    }
    if (cam) {
      const goal = yvCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + YV_FIGHT[0] * ts; e.y = arena.y + YV_FIGHT[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.yveltalAir) A.yveltalAir(-1, -1, -1, -1, -1, -1);
  }

  /* ---- desenho ---- */
  function yvArena() {
    if (!intro || intro.dex !== YVELTAL || !G.YveltalFX || !G.YveltalFX2) return null;
    const a = arenaOf();
    return a && a.dex === YVELTAL ? a : null;
  }

  /** Reflexos sob o corpo: silhueta dobrada, asas abertas, reflexo atrasado e reflexo alinhado. */
  function yvReflections(ctx, S, ax, ay, ts) {
    const X2 = G.YveltalFX2, P = S.pose, gx = ax + P.gx * ts, gyp = ay + P.gy * ts, Lp = P.lift * ts;
    ctx.save();
    X2.clipWater(ctx, ax, ay, ts);
    const sil = { color: '#06030f', flipY: true, fade: 0.5 };
    if (S.refA > 0.01) { yvSetPose(yvR, 'Charge', 0, false); X2.silhouette(ctx, yvR, gx, gyp, Object.assign({ alpha: S.refA }, sil)); }
    if (S.refB > 0.01) { yvSetPose(yvR, 'Idle', 0, false); X2.silhouette(ctx, yvR, gx, gyp, Object.assign({ alpha: S.refB }, sil)); }
    if (S.refC > 0.01) { yvSetPose(yvR, 'Charge', 0, false); X2.silhouette(ctx, yvR, gx, gyp + Lp, Object.assign({ alpha: S.refC }, sil)); }
    if (S.refD > 0.01) {
      const an = P.anim;
      yvSetPose(yvR, an.name, an.ticks, an.loop);
      X2.drawBird(ctx, yvR, gx, gyp + Lp, { alpha: S.refD, sy: -1, dark: 0.7, reveal: P.reveal, glow: P.glow * 0.7, shade: 0.55, tint: '8,3,16' });
    }
    ctx.restore();
  }

  function drawYveltalFloor(ctx) {
    const arena = yvArena();
    if (!arena) return;
    const FX = G.YveltalFX, X2 = G.YveltalFX2, M = YV_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = yvT(), now = performance.now() / 1000, done = intro.done;
    const S = yvS(t), P = S.pose, pl = G.Game && G.Game.player;
    yvAnims(bossEnt());
    yvApplyK(t);
    const span = yvSpan(yvScale), gyp = ay + P.gy * ts;
    ctx.save();
    FX.drawBackdrop(ctx, ax, ay, ts, { now, e: S.e });
    FX.drawFloorBase(ctx, ax, ay);
    X2.drawBand(ctx, ax, ay, ts, { k: S.band.k, a: S.band.a });
    X2.drawBigShape(ctx, ax, ay, ts, { k: S.big.k, a: S.big.a, now });
    yvReflections(ctx, S, ax, ay, ts);
    // sombra e sigilo
    if (S.shade.k > 0.01 && !done) {
      X2.drawShade(ctx, ax, ay, ts, { k: S.shade.k, grow: S.shade.grow, x: ax, y: gyp + 2.0 * ts, rx: 7.6, ry: 4.9 });
      ctx.save();
      X2.clipWater(ctx, ax, ay, ts);
      yvSetPose(yvR, P.anim.name, P.anim.ticks, P.anim.loop);
      X2.silhouette(ctx, yvR, ax + P.gx * ts, gyp + 0.6 * ts + P.lift * ts * 0.25, { color: '#020106', alpha: S.shade.k * 0.6, sx: 1.35, sy: 0.5 });
      ctx.restore();
    }
    X2.drawSigil(ctx, ax, ay, ts, { k: S.sigil.k, pulse: S.sigil.pulse, x: ax, y: gyp + 0.4 * ts, scale: 0.85 });
    if (done) {
      const e = bossEnt();
      if (e && e.anim && !e.dead) {
        ctx.save();
        X2.clipWater(ctx, ax, ay, ts);
        X2.drawBird(ctx, e.anim, e.x, e.y + 2, { alpha: 0.5, sy: -1, dark: 0, reveal: 1, glow: 0.55, shade: 0.55, tint: '8,3,16' });
        ctx.restore();
      }
    }
    X2.drawRipples(ctx, ax, ay, ts, S.ripples, now);
    if (P.show) X2.drawWingGlints(ctx, ax, ay, ts, { x: ax + P.gx * ts, y: gyp, span, k: S.glints, now });
    X2.drawLights(ctx, ax, ay, ts, { t, M, now, mode: 0, refl: { x: 0, y: YV_G0[1] + 0.3, span: Math.min(9, span / ts * 0.85) }, bird: P.show ? { x: ax + P.gx * ts, y: gyp, span, lift: P.lift * ts } : null, a: done ? 0 : 1 });
    X2.drawMist(ctx, ax, ay, ts, { k: S.mist.k, push: S.mist.push, now });
    if (!done) X2.drawPlayerRefl(ctx, pl, 1);
    ctx.restore();
  }

  function drawYveltalAir(ctx) {
    const arena = yvArena();
    if (!arena) return;
    const X2 = G.YveltalFX2, M = YV_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = yvT(), now = performance.now() / 1000;
    yvApplyK(t);
    const S = yvS(t), P = S.pose, span = yvSpan(yvScale), gyp = ay + P.gy * ts;
    ctx.save();
    if (!intro.done) {
      X2.drawDust(ctx, ax, ay, ts, { pos: S.dust.pos, a: S.dust.a, now });
      if (P.show) X2.drawLights(ctx, ax, ay, ts, { t, M, now, mode: 1, refl: { x: 0, y: YV_G0[1], span: 7 }, bird: { x: ax + P.gx * ts, y: gyp, span, lift: P.lift * ts } });
      if (P.show) X2.drawEmbers(ctx, { x: ax + P.gx * ts, y: gyp - P.lift * ts, span, k: S.embers, now });
    }
    ctx.restore();
  }

  function drawYveltalOverlay(ctx, w, h) {
    if (!intro || intro.dex !== YVELTAL || !G.YveltalFX2) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = yvS(yvT());
    G.YveltalFX2.drawGrade(ctx, w, h, { dark: S.dark, vign: S.vign, red: S.red, flash: S.flash, cold: S.cold, now: performance.now() / 1000 });
  }

  /** Rochas baixas de cobertura e o corpo da ave durante a entrada, ordenados por y. */
  function yveltalDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'yveltal' || !G.YveltalFX || !G.YveltalFX2) return [];
    if (a._yvDraw) return a._yvDraw;
    const ts = tile(), FX = G.YveltalFX, X2 = G.YveltalFX2;
    const live = () => !!(intro && intro.dex === YVELTAL);
    const out = [];
    YV_PILLARS.forEach((p, i) => out.push({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) { if (!live()) return; FX.drawStone(ctx, i, a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2); }
    }));
    out.push({
      get y() { return live() ? a.y + yvS(yvT()).pose.gy * ts + 10 : -1e9; },
      draw(ctx) {
        if (!live() || intro.done) return;
        const S = yvS(yvT()), P = S.pose;
        if (!P.show || !yvA) return;
        yvApplyK(yvT());
        const fx = a.x + P.gx * ts, fy = a.y + P.gy * ts - P.lift * ts;
        if (!G.Camera.sees(fx, fy, 260)) return;
        yvSetPose(yvA, P.anim.name, P.anim.ticks, P.anim.loop);
        X2.drawBird(ctx, yvA, fx, fy, { alpha: P.alpha, sy: P.sy, rot: P.rot, dark: 0.9, reveal: P.reveal, glow: P.glow, tint: '8,4,14' });
      }
    });
    a._yvDraw = out;
    return out;
  }


  /* ====================== DIALGA ======================
   * "O Segundo Imóvel" no Cânion do Segundo Parado: disco de pedra lisa entre um rio e uma cascata que se divide em
   * três filetes, sob uma faixa estreita de céu. O som da gota chega atrasado; uma folha para no ar e volta. De repente
   * toda a água PARA (cascata em faixas de gelo, gotas suspensas, névoa imóvel, silêncio). Uma luz azul percorre os
   * filetes: o esquerdo fica parado, o central sobe pela parede, o direito corre por um instante e congela. Três
   * imagens azuladas do Dialga aparecem em instantes diferentes (longe, mais perto, voltada para a arena), se
   * sobrepõem, são puxadas para um círculo de luz sobre o disco e viram um só corpo. O cristal do peito pulsa (brilho
   * só nas placas), a cabeça sobe, as gotas perto dele recuam. O chamado solta uma onda azul que chega ao rio: o tempo
   * volta (a cascata sobe um instante e despenca, a folha termina a queda). Um passo, as patas firmam, gotas ficam
   * paradas em volta do corpo e a luta começa. Tudo sai de intro.t (debugSeek funciona). */
  const DIALGA = 483;
  const DG_T = {
    FALL: 2.35, SPLASH_SND: 3.05, LEAF0: 0.5, PAUSE0: 3.7, PAUSE1: 4.4, BACK0: 5.3, BACK1: 6.0, ECHO0: 4.7,
    FREEZE: 7.6, SWEEP0: 9.4, SPLIT0: 11.0, RUN0: 11.8, RUN1: 13.6,
    GA0: 14.6, GB0: 16.2, GC0: 17.7, OVER0: 19.0, RING0: 19.6, PULL0: 20.9, ALIGN: 22.7,
    P1: 23.9, P2: 25.3, P3: 26.7, RAISE0: 27.3, RAISE1: 28.7,
    CALL: 29.9, RELEASE: 31.6, LAND: 33.3,
    STEP0: 34.2, STEP1: 35.3, FRAME: 35.4, LEAN0: 35.5, LEAN1: 36.9, GEM3: 36.6, END: 38.4
  };
  const DG_PILLARS = [[-8, -4], [6, -4], [-8, 3], [6, 3]];
  const DG_G0 = [0, -2.6];
  const DG_FIGHT = [0, -0.6];
  const DG_K = 2;
  const DG_FLOW = 46;                        // células por segundo de um filete a 1×
  const DG_WAVE_V = 5.2;
  const DG_PINGS = [[0.35, -6, -12.6], [0.7, 7, -12.2], [1.0, -12.5, -3], [1.35, 12.3, -1], [1.75, -2, -14], [2.15, 10, -9]];
  function dialgaPillars() { return DG_PILLARS; }

  function dgT() {
    if (!intro || intro.dex !== DIALGA) return DG_T.END + 6;
    if (!intro.done) return intro.t;
    return DG_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  let dgClk = null, dgCache = null, dgA = null, dgR = null, dgBase = 1, dgScale = 1, dgLeafTot = 6;
  function dgAnims(e) {
    if (dgA && !(e && e.anim && e.anim.scale && e.anim.scale !== dgBase && !dgA._dgOwn)) return;
    dgBase = (e && e.anim && e.anim.scale) || dgBase;
    const sh = !!(e && e.anim && e.anim.shiny), fm = e && e.anim ? e.anim.form : '';
    dgA = new G.Sprites.Animator(DIALGA, dgBase, sh, fm);
    dgR = new G.Sprites.Animator(DIALGA, dgBase, sh, fm);
    dgA._dgOwn = true;
    dgScale = dgBase * DG_K;
  }
  /** Escala do corpo na entrada: grande, e se acomoda até o tamanho da luta enquanto ele se inclina. */
  function dgScAt(t) {
    const M = DG_T, k = mewSmooth((t - M.LEAN0) / (M.END - M.LEAN0));
    return k <= 0 ? dgBase * DG_K : Math.round(lerp(DG_K, 1, k) * 10) / 10 * dgBase;
  }
  /** Velocidade suave por chaves [[t, v], ...]. */
  function dgSpeed(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (t < b[0]) return lerp(a[1], b[1], mewSmooth((t - a[0]) / Math.max(1e-4, b[0] - a[0])));
    }
    return keys[keys.length - 1][1];
  }
  /** Relógios do tempo: um por filete, um geral (gotas, névoa, rio) e o da folha. Parado = 0, voltando < 0. */
  function dgClocks() {
    if (dgClk) return dgClk;
    const M = DG_T, F = M.FREEZE, R = M.RELEASE, head = [[0, 1], [F - 0.03, 1], [F + 0.1, 0]];
    const rew = [[R + 0.05, -2.2], [R + 0.75, -2.2], [R + 1.05, 2.0], [R + 1.7, 2.0], [R + 2.1, 1], [R + 400, 1]];
    const K = {
      main: head.concat([[R, 0], [R + 0.05, 1.8], [R + 0.7, 1.8], [R + 1.1, 1], [R + 400, 1]]),
      top: head.concat([[R, 0]], rew),
      L: head.concat([[R, 0]], rew),
      C: head.concat([[M.SPLIT0 - 0.3, 0], [M.SPLIT0 + 0.8, -0.8], [R, -0.8]], rew),
      R: head.concat([[M.RUN0 - 0.2, 0], [M.RUN0 + 0.2, 1], [M.RUN1, 1], [M.RUN1 + 0.15, 0], [R, 0]], rew),
      leaf: [[0, 0], [M.LEAF0, 0], [M.LEAF0 + 0.25, 1], [M.PAUSE0, 1], [M.PAUSE0 + 0.2, 0], [M.PAUSE1, 0], [M.PAUSE1 + 0.2, 1], [M.BACK0, 1], [M.BACK0 + 0.2, -1.2],
        [M.BACK1, -1.2], [M.BACK1 + 0.25, 1], [F - 0.03, 1], [F + 0.1, 0], [R, 0], [R + 0.05, 1], [R + 400, 1]]
    };
    const dtc = 0.02, N = Math.ceil((M.END + 14) / dtc), out = {};
    for (const k in K) {
      const a = new Float32Array(N + 1);
      for (let i = 1; i <= N; i++) a[i] = a[i - 1] + dgSpeed(K[k], (i - 0.5) * dtc) * dtc;
      out[k] = a;
    }
    out.at = (k, t) => { const a = out[k], f = G.U.clamp(t / dtc, 0, N - 1), i = Math.floor(f); return lerp(a[i], a[i + 1], f - i); };
    dgLeafTot = out.at('leaf', F + 0.3) + 1.6;
    dgClk = out;
    return out;
  }
  /** Folha heroína: posição em tiles (chão + altura) como função do progresso u (0..1). */
  function dgLeafPos(u) {
    const x = lerp(-9.5, 3.6, u) + 1.0 * Math.sin(u * 8.5) * (1 - 0.3 * u);
    const gy = lerp(1.8, 5.4, u), z = 4.6 * Math.pow(1 - u, 1.2) + 0.3 * Math.sin(u * 14) * (1 - u);
    return { x, gy, z, y: gy - z };
  }

  function dgS(t) {
    const done = !!(intro && intro.done);
    if (dgCache && dgCache.t === t && dgCache.done === done) return dgCache;
    const M = DG_T, sm = mewSmooth, bump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2)), cl = G.U.clamp;
    const trap = (a, b, c, d) => sm((t - a) / (b - a)) * (1 - sm((t - c) / (d - c)));
    const CK = dgClocks(), S = { t, done };
    S.clk = {}; S.off = {};
    for (const k of ['main', 'top', 'L', 'C', 'R', 'leaf']) S.clk[k] = CK.at(k, t);
    for (const k of ['top', 'L', 'C', 'R']) S.off[k] = S.clk[k] * DG_FLOW;
    // gelo dos filetes, luz azul, brilho de cintilação
    const win = sm((t - M.FREEZE) / 0.12) * (1 - sm((t - M.RELEASE) / 0.3));
    S.fz = {
      top: win, L: win,
      C: win * (1 - 0.85 * sm((t - (M.SPLIT0 + 0.2)) / 0.6)),
      R: cl(win * (1 - sm((t - (M.RUN0 - 0.2)) / 0.3) + sm((t - M.RUN1) / 0.25)), 0, 1)
    };
    const sw0 = { top: M.SWEEP0, L: M.SWEEP0 + 0.5, C: M.SWEEP0 + 0.95, R: M.SWEEP0 + 1.45 };
    S.sw = {}; S.swA = {}; S.tint = {};
    for (const k in sw0) {
      const u = (t - sw0[k]) / 1.35;
      S.sw[k] = u < 0 || u > 1 ? -1 : u;
      S.swA[k] = u < 0 || u > 1 ? 0 : Math.sin(u * Math.PI);
      S.tint[k] = win * 0.5;
    }
    S.glint = win * sm((t - (M.SWEEP0 + 1)) / 1.5);
    S.frozen = win > 0.5;
    // marolas
    const R = [], rip = (t0, o) => { const age = t0; if (age >= 0 && age <= o.life) R.push(Object.assign({ age }, o)); };
    const L = G.DialgaFX ? G.DialgaFX.LEDGE : { x: -12.9, wy: 0.9 };
    for (let j = 0; j < 2; j++) {
      const land = M.FALL + 6.2 * j;
      rip(S.clk.main - land, { x: L.x, y: L.wy, r1: 2.6, life: 2.4, a: 0.85, seed: 1 });
      rip(S.clk.main - land - 0.28, { x: L.x, y: L.wy, r1: 2.0, life: 2.2, a: 0.6, seed: 2 });
      rip(S.clk.main - land - 0.56, { x: L.x, y: L.wy, r1: 1.4, life: 2.0, a: 0.4, seed: 3 });
    }
    rip(t - M.ECHO0, { x: 0, y: -14.4, r1: 3.6, life: 2.0, a: 0.32, seed: 4 });
    rip(t - M.ECHO0 - 0.4, { x: 0, y: -14.4, r1: 3.0, life: 1.8, a: 0.22, seed: 5 });
    DG_PINGS.forEach((p, i) => rip(t - (M.RELEASE + p[0]), { x: p[1], y: p[2], r1: 2.0, life: 1.5, a: 0.8, seed: 6 + i }));
    S.ripples = R;
    S.ledgeT = S.clk.main - (M.FALL - 1.9) - 0;
    // folha heroína
    const lu = cl(S.clk.leaf / dgLeafTot, 0, 1);
    S.leaf = { u: lu, show: S.clk.leaf > 0.02, pos: dgLeafPos(lu), ph: S.clk.leaf * 1.7, fl: 0.5 + 0.5 * Math.sin(S.clk.leaf * 2.3), landed: lu >= 0.999 };
    // imagens temporais
    const pu = sm((t - M.PULL0) / (M.ALIGN - M.PULL0));
    const aA = Math.max(trap(M.GA0, M.GA0 + 0.8, M.GA0 + 1.4, M.GA0 + 2.1), 0.8 * trap(M.OVER0, M.OVER0 + 0.5, M.ALIGN - 0.9, M.ALIGN + 0.1));
    const aB = Math.max(trap(M.GB0, M.GB0 + 0.6, M.GB0 + 1.2, M.GB0 + 1.8), 0.8 * trap(M.OVER0 + 0.1, M.OVER0 + 0.6, M.ALIGN - 0.9, M.ALIGN + 0.1));
    const aC = trap(M.GC0, M.GC0 + 0.7, M.ALIGN - 0.1, M.ALIGN + 0.45);
    const tear = (base, a) => base * (1 - pu) * (0.6 + 0.4 * a);
    S.gh = {
      A: { a: aA, x: lerp(-1.6, 0, pu), y: lerp(-18.8, DG_G0[1], pu), f: lerp(0.5, 1, pu), tear: tear(3, aA), pose: pu > 0.7 ? ['Idle', 0] : ['Charge', 0] },
      B: { a: aB, x: lerp(1.3, 0, pu), y: lerp(-10.8, DG_G0[1], pu), f: lerp(0.75, 1, pu), tear: tear(2.4, aB), pose: pu > 0.7 ? ['Idle', 0] : ['Attack', 2] },
      C: { a: aC, x: 0, y: DG_G0[1], f: 1, tear: tear(1.6, aC), pose: ['Idle', 0] }
    };
    S.ring = { k: sm((t - M.RING0) / (M.ALIGN - M.RING0 - 0.2)), a: 0, spin: t * 0.9 };
    // corpo
    const P = { gx: DG_G0[0], gy: DG_G0[1] };
    const mv = sm((t - M.STEP0) / (M.STEP1 - M.STEP0));
    P.gx = lerp(DG_G0[0], DG_FIGHT[0], mv); P.gy = lerp(DG_G0[1], DG_FIGHT[1], mv);
    P.moving = t >= M.STEP0 && t < M.STEP1;
    P.alpha = sm((t - M.ALIGN) / 0.7);
    P.show = t >= M.ALIGN - 0.05 && P.alpha > 0.01 && !done;
    const pul = [M.P1, M.P2, M.P3, M.CALL + 0.02, M.GEM3];
    const rings = []; let base = 0, bloom = 0;
    pul.forEach((tp, i) => {
      const age = t - tp;
      if (age >= 0 && age < 1.1) {
        const k = 1 - age / 1.1;
        rings.push({ r: age * 62, w: 5, a: Math.pow(k, 1.3) * (i === 3 ? 1.1 : 0.9) });
        base = Math.max(base, Math.pow(Math.max(0, 1 - age / 0.8), 1.5) * (i === 3 ? 1 : 0.8));
        bloom = Math.max(bloom, Math.max(0, 1 - age / 0.55));
      }
      if (i > 0 && t > tp - 0.5 && t < tp) bloom = Math.max(bloom, 0.25 * (1 - (tp - t) / 0.5));   // o eco que chega antes
    });
    bloom = Math.max(bloom, 0.18 * sm((t - M.ALIGN) / 1.0) * (1 - sm((t - M.RELEASE) / 1)) * (0.6 + 0.4 * Math.sin(t * 2.2)));
    P.glow = { rings, base, bloom };
    S.pose = P;
    // anel de luz do chão: acende, pulsa com o peito
    const ringA = sm((t - M.RING0) / 0.9) * (1 - 0.5 * sm((t - M.ALIGN - 0.5) / 1.2)) * (1 - sm((t - M.CALL - 0.2) / 0.6));
    S.ring.a = ringA * (0.55 + 0.45 * Math.max(base, 0.25));
    // gotas do ar perto dele recuam; bolha final
    S.pull = { x: DG_G0[0], y: DG_G0[1] - 2.2, r: 6.5, k: sm((t - 27.4) / 2.0) * (1 - sm((t - M.RELEASE) / 0.15)) };
    S.bubble = sm((t - M.STEP1) / 1.2);
    // onda do chamado
    const wr = (t - (M.CALL + 0.1)) * DG_WAVE_V;
    S.wave = { r: wr, a: wr > 0 ? cl((14.6 - wr) / 2.2, 0, 1) * cl(wr / 0.8, 0, 1) : 0 };
    // gradação
    S.desat = 0.62 * win;
    S.cold = 0.1 * win + 0.05 * sm((t - M.GA0) / 3) * (1 - sm((t - M.RELEASE) / 0.5));
    S.vign = 0.36 + 0.22 * win + 0.12 * sm((t - M.GA0) / 4) * (1 - sm((t - M.RELEASE) / 1.5));
    S.flash = Math.min(1, 0.55 * bump(t, M.FREEZE + 0.02, 0.07) + 0.4 * bump(t, M.ALIGN + 0.05, 0.18) + 0.3 * bump(t, M.CALL + 0.05, 0.16) + 0.5 * bump(t, M.RELEASE + 0.02, 0.18) +
      0.12 * (bump(t, M.P1, 0.1) + bump(t, M.P2, 0.1) + bump(t, M.P3, 0.1)) + 0.2 * bump(t, M.STEP1 + 0.03, 0.1) + 0.2 * bump(t, M.GEM3, 0.12));
    S.flashCol = t > M.RELEASE - 0.2 && t < M.RELEASE + 1 ? '#6a8aa8' : '#3a6fb0';
    // som
    const stop = sm((t - M.FREEZE) / 0.06), back = sm((t - M.RELEASE) / 0.25), fade = 1 - sm((t - M.FRAME) / 0.8);
    const winS = sm((t - M.FREEZE - 0.4) / 0.5) * (1 - sm((t - M.RELEASE) / 0.05));
    S.air = {
      fall: (0.0125 * (1 - stop) + 0.0165 * back) * fade,
      river: (0.006 * (1 - stop) + 0.0055 * back) * fade,
      echo: (0.0056 * sm((t - M.ECHO0) / 1.4) * (1 - stop) + 0.0052 * back * (1 - sm((t - M.RELEASE - 3) / 2))) * fade,
      tone: 0.0038 * winS,
      drone: 0.0085 * sm((t - M.ALIGN) / 2) * (1 - sm((t - M.RELEASE) / 0.5)) + 0.004 * sm((t - M.RELEASE - 0.6) / 1.5) * fade
    };
    dgCache = S;
    return S;
  }

  const DG_CAM = [
    [0, -5, -5.2, 0.8], [2.4, -4, -4, 0.82], [4.0, -1.5, -2.4, 0.86], [7.4, -0.5, -2.6, 0.88],
    [8.6, 0, -16.5, 0.6], [13.8, 0, -16, 0.64], [14.6, 0, -13.5, 0.78], [17.0, 0, -11, 0.8],
    [19.0, 0, -9.8, 0.76], [21.2, 0, -6.4, 0.9], [23.0, 0, -6.2, 0.82], [27.0, 0, -6.4, 0.82], [28.6, 0, -7.4, 0.8],
    [29.9, 0, -5.0, 0.74], [31.8, 0, -4.6, 0.74], [33.4, 0, -4.2, 0.8], [35.3, 0, -3.2, 0.86], [36.9, 0, -1.6, 0.96], [38.4, 0, 1.4, 1.0]
  ];
  function dgCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < DG_CAM.length - 2 && t >= DG_CAM[i + 1][0]) i++;
    const a = DG_CAM[i], b = DG_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.7 };
  }

  function updateDialgaIntro(dt, arena) {
    const M = DG_T;
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 5.0;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera, e = bossEnt();
    dgAnims(e);
    const S = dgS(t);
    if (A && A.dialgaAir) {
      if (t >= M.FRAME + 1.8) A.dialgaAir(-1, -1, -1, -1, -1);
      else A.dialgaAir(S.air.fall, S.air.river, S.air.echo, S.air.tone, S.air.drone);
    }
    if (A && A.dialgaSplash) {
      rgOnce('leaf', M.LEAF0, () => A.dialgaLeaf());
      rgOnce('splash', M.SPLASH_SND, () => A.dialgaSplash());
      rgOnce('stop', M.FREEZE, () => { A.dialgaStop(); if (cam) cam.kick(0.35); });
      rgOnce('sw0', M.SWEEP0 + 0.5, () => A.dialgaSweep(0));
      rgOnce('sw1', M.SWEEP0 + 0.95, () => A.dialgaSweep(1));
      rgOnce('sw2', M.SWEEP0 + 1.45, () => A.dialgaSweep(2));
      rgOnce('rew', M.SPLIT0, () => A.dialgaRewind());
      rgOnce('rush', M.RUN0, () => A.dialgaRush());
      rgOnce('g0', M.GA0, () => A.dialgaGhost(0));
      rgOnce('g1', M.GB0, () => A.dialgaGhost(1));
      rgOnce('g2', M.GC0, () => A.dialgaGhost(2));
      rgOnce('ovl', M.OVER0, () => A.dialgaOverlap());
      rgOnce('circle', M.RING0, () => A.dialgaCircle());
      rgOnce('gather', M.PULL0, () => A.dialgaGather());
      [M.P1, M.P2, M.P3].forEach((tp, i) => {
        rgOnce('pre' + i, tp - 0.5, () => A.dialgaPre());
        rgOnce('pulse' + i, tp, () => { A.dialgaPulse(i); if (cam) cam.kick(0.25); });
      });
      rgOnce('raise', M.RAISE0, () => A.dialgaRaise());
      rgOnce('pre3', M.CALL - 0.5, () => A.dialgaPre());
      rgOnce('call', M.CALL, () => { A.dialgaCall(); if (cam) cam.kick(1.1); });
      rgOnce('wave', M.CALL + 0.1, () => A.dialgaWave());
      rgOnce('rel', M.RELEASE, () => { A.dialgaRelease(); if (cam) cam.kick(0.8); });
      DG_PINGS.forEach((p, i) => rgOnce('ping' + i, M.RELEASE + p[0], () => A.dialgaPing(i)));
      rgOnce('land', M.LAND, () => A.dialgaLand());
      rgOnce('st1', M.STEP0 + 0.35, () => A.dialgaStep(false));
      rgOnce('st2', M.STEP0 + 0.95, () => A.dialgaStep(false));
      rgOnce('stomp', M.STEP1, () => { A.dialgaStep(true); if (cam) cam.kick(0.7); });
      rgOnce('gem', M.GEM3, () => A.dialgaGem());
      rgOnce('start', M.FRAME - 0.05, () => A.dialgaStart());
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Dialga, el Pokémon Temporal, te desafía!', 2.6, true); });

    if (e) {
      const P = S.pose;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + P.gx * ts;
      e.y = arena.y + P.gy * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.cineHide = true;
      e.cineXform = null;
    }
    if (cam) {
      const goal = dgCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + DG_FIGHT[0] * ts; e.y = arena.y + DG_FIGHT[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.dialgaAir) A.dialgaAir(-1, -1, -1, -1, -1);
  }

  /* ---- desenho ---- */
  function dgArena() {
    if (!intro || intro.dex !== DIALGA || !G.DialgaFX || !G.DialgaFX2) return null;
    const a = arenaOf();
    return a && a.dex === DIALGA ? a : null;
  }

  function drawDialgaFloor(ctx) {
    const arena = dgArena();
    if (!arena) return;
    const FX = G.DialgaFX, X2 = G.DialgaFX2, M = DG_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = dgT(), now = performance.now() / 1000;
    const S = dgS(t), P = S.pose;
    dgAnims(bossEnt());
    dgScale = dgScAt(t);
    ctx.save();
    FX.drawScene(ctx, ax, ay, ts);
    if (FX.sceneReady()) {
      for (const k of FX.STREAM_KEYS) FX.drawStream(ctx, ax, ay, ts, k, { off: S.off[k], fz: S.fz[k], sw: S.sw[k], swA: S.swA[k], tint: S.tint[k], a: 1 });
      X2.drawSpray(ctx, ax, ay, ts, { clocks: S.clk, fz: S.fz, glint: S.glint, now, base: 1 });
      X2.drawRiver(ctx, ax, ay, ts, { clock: S.clk.main, now, a: 1 - 0.5 * (S.fz.top) });
      X2.drawLedge(ctx, ax, ay, ts, { t: ((S.ledgeT % 6.2) + 6.2) % 6.2 < 0 ? 0 : ((S.ledgeT % 6.2) + 6.2) % 6.2, fall: 1.9 });
      X2.drawRipples(ctx, ax, ay, ts, S.ripples);
      X2.drawErosionRings(ctx, ax, ay, ts, { k: S.ring.k, a: S.ring.a, spin: S.ring.spin });
      X2.drawWave(ctx, ax + DG_G0[0] * ts, ay + DG_G0[1] * ts, ts, { r: S.wave.r, a: S.wave.a, now });
      // sombra do corpo
      if (P.show) X2.drawShadow(ctx, ax + P.gx * ts, ay + P.gy * ts + 3, 2.9 * ts * (dgScale / dgBase) * 0.5 + 6, 0.38 * P.alpha);
      // as três imagens temporais
      if (!intro.done) {
        const G3 = S.gh;
        for (const key of ['A', 'B', 'C']) {
          const g = G3[key];
          if (g.a <= 0.01) continue;
          dgR.scale = dgBase;
          X2.drawGhost(ctx, ax + g.x * ts, ay + g.y * ts, { an: dgR, name: g.pose[0], frame: g.pose[1], scale: dgBase * DG_K * g.f, alpha: g.a, tear: g.tear, now, seed: key.charCodeAt(0),
            fillA: key === 'A' ? 0.5 : 0.42, edgeA: 0.95, fill: '#10388f', edge: '#a8e4ff' });
        }
      }
      X2.drawMist(ctx, ax, ay, ts, { k: 0.85, clock: S.clk.main });
    }
    ctx.restore();
  }

  function drawDialgaAir(ctx) {
    const arena = dgArena();
    if (!arena || !G.DialgaFX.sceneReady()) return;
    const X2 = G.DialgaFX2, M = DG_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = dgT(), now = performance.now() / 1000;
    const S = dgS(t);
    ctx.save();
    if (!intro.done) {
      X2.drawAirDrops(ctx, ax, ay, ts, { clock: S.clk.main, now, a: 1, frozen: S.frozen, glint: S.glint, pull: S.pull });
      // folha heroína: sombra no chão e a folha
      if (S.leaf.show) {
        const p = S.leaf.pos, lx = ax + p.x * ts, gy = ay + p.gy * ts;
        const k = G.U.clamp(1 - p.z / 5, 0, 1);
        X2.drawShadow(ctx, lx, gy, 7 + 6 * k, 0.28 * k);
        X2.drawLeaf(ctx, lx, ay + p.y * ts, S.leaf.ph, S.leaf.fl, 0, 3, G.U.clamp((S.clk.leaf - 0.02) / 0.15, 0, 1));
      }
      X2.drawForeground(ctx, { clock: S.clk.main, now, a: 0.9, frozen: S.frozen, glint: S.glint });
    } else {
      const e = bossEnt();
      if (e && !e.dead) X2.drawBubble(ctx, e.x, e.y, ts, { k: 1, now, sc: 1 });
    }
    ctx.restore();
  }

  function drawDialgaOverlay(ctx, w, h) {
    if (!intro || intro.dex !== DIALGA || !G.DialgaFX2) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = dgS(dgT());
    G.DialgaFX2.drawGrade(ctx, w, h, { desat: S.desat, cold: S.cold, vign: S.vign, flash: intro.done ? 0 : S.flash, flashCol: S.flashCol });
  }

  /** Corpo do Dialga (desenhado à mão: transparência, brilho pelas placas, pose por tique). */
  function dgDrawBody(ctx, S, x, y) {
    const M = DG_T, t = S.t, P = S.pose, X2 = G.DialgaFX2, ticks = Math.max(0, t - M.ALIGN) * 60;
    dgScale = dgScAt(t);
    dgA.scale = dgScale;
    const draw = (name, tk, loop, a, frame) => {
      if (a <= 0.01) return;
      if (frame != null) X2.setPose(dgA, name, frame); else yvSetPose(dgA, name, tk, loop);
      dgA.draw(ctx, x, y, { alpha: a * P.alpha });
    };
    let name, frame = null, tk = ticks * 0.4, loop = true;
    if (t >= M.LEAN0) { name = 'Attack'; frame = 4 + Math.min(7, Math.floor(mewSmooth((t - M.LEAN0) / (M.LEAN1 - M.LEAN0)) * 7.99)); }
    else if (t >= M.STEP1) { name = 'Idle'; }
    else if (t >= M.STEP0) { name = 'Walk'; tk = (t - M.STEP0) * 60; }
    else if (t >= M.CALL && t < M.CALL + 1.0) { name = 'Attack'; frame = 2; }
    else if (t >= M.RAISE1) { name = 'Charge'; tk = ticks * 0.6; }
    else if (t >= M.RAISE0) {
      const c = mewSmooth((t - M.RAISE0) / (M.RAISE1 - M.RAISE0));
      draw('Idle', tk, true, 1 - c);
      draw('Charge', ticks * 0.6, true, c);
      return;
    } else { name = 'Idle'; }
    draw(name, tk, loop, 1, frame);
  }

  /** Rochas baixas de cobertura e o corpo do Dialga durante a entrada, ordenados por y. */
  function dialgaDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'dialga' || !G.DialgaFX || !G.DialgaFX2) return [];
    if (a._dgDraw) return a._dgDraw;
    const ts = tile(), X2 = G.DialgaFX2, FX = G.DialgaFX;
    const live = () => !!(intro && intro.dex === DIALGA) && FX.sceneReady();
    const out = [];
    DG_PILLARS.forEach((p, i) => out.push({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) { if (!live()) return; X2.drawStone(ctx, i, a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2); }
    }));
    out.push({
      get y() { return live() ? a.y + dgS(dgT()).pose.gy * ts + 10 : -1e9; },
      draw(ctx) {
        if (!live() || intro.done) return;
        const S = dgS(dgT()), P = S.pose;
        if (!P.show || !dgA) return;
        const fx = a.x + P.gx * ts, fy = a.y + P.gy * ts;
        if (!G.Camera.sees(fx, fy, 260)) return;
        dgDrawBody(ctx, S, fx, fy);
        const an = dgA, name = an.cur, frame = an.frame;
        const gl = P.glow, now = performance.now() / 1000;
        if (gl.base > 0.01 || gl.rings.length) X2.drawBodyGlow(ctx, fx, fy, { an, name, frame, scale: dgScale, rings: gl.rings, base: gl.base, bloom: gl.bloom * 0.6, alpha: P.alpha });
        if (gl.bloom > 0.02) X2.drawGemSpark(ctx, fx, fy, { an, name, frame, scale: dgScale, k: Math.min(1, gl.bloom) * P.alpha });
      }
    });
    a._dgDraw = out;
    return out;
  }

  /* ====================== PALKIA ======================
   * "O Horizonte Dobrado" na Praça das Distâncias Quebradas: plataforma de pedra branca (placas triangulares) suspensa num
   * vazio violeta, com quatro janelas sem moldura (oceano, montanha, céu estrelado, planície). A distância muda: o oceano
   * desliza para longe e a montanha enche a janela. Riscos de luz ligam as janelas ao círculo central e elas giram em volta
   * da arena. Uma silhueta surge na janela da montanha, dá um passo (a imagem se comprime), aparece em outra janela, maior;
   * essa janela se fecha em torno dela e Palkia surge pairando acima do círculo. O espaço se curva em volta do corpo, as
   * pérolas acendem (azul, rosa), as janelas se dobram como um mapa e param ao redor dele. Ele abre os braços, elas giram
   * uma última vez e se encaixam num só horizonte; pulso azul, placas acendem de fora para dentro, ele inclina a cabeça, o
   * vazio cala. Os pés tocam o chão: o horizonte se divide outra vez em quatro paisagens e a luta começa.
   * Tudo sai de intro.t (debugSeek funciona). */
  const PALKIA = 484;
  const PX_W = G.Sprites.PX;
  const PK_T = {
    OC0: 3.2, OC1: 5.4, MT0: 5.0, MT1: 7.0, SET0: 7.3, SET1: 8.7,
    LINE0: 8.9, ORB0: 11.0, ORB1: 16.8,
    SIL0: 16.0, ST1: 17.9, ST2: 20.1, CL0: 22.0, CL1: 22.9, OP0: 23.3, APPEAR: 23.4,
    ARC0: 24.4, PL: 25.0, PR: 25.8, ARR0: 24.6, ARR1: 27.4,
    RAISE: 28.2, FOLD0: 28.7, FOLD1: 30.7, ARMS: 31.4, SPIN0: 31.6, SNAP0: 33.0, SNAP: 34.4,
    PULSE0: 34.5, TILT: 35.7, DROP0: 35.9, LAND: 37.1, FRAME: 37.2, SPLIT1: 38.4, END: 40.6
  };
  const PK_PILLARS = [[-8, -5], [7, -5], [-8, 3], [7, 3]];
  const PK_G = [0, -0.8];                                 // ponto do chão sob o corpo
  const PK_FIGHT = [0, -0.6];
  const PK_LAND = ['ocean', 'mountain', 'sky', 'plain'];
  const PK_WS = 1.45;                                     // tamanho da janela em relação à base (64×100 células)
  const PK_RX = 17.5, PK_RY = 10.5, PK_RHO = [1.0, 0.9, 1.0, 0.95];
  const PK_DEG = Math.PI / 180;
  const PK_ROT = -135 * PK_DEG;                           // quanto o anel gira (anti-horário)
  const PK_PHI0 = [115 * PK_DEG, 45 * PK_DEG, 165 * PK_DEG, 335 * PK_DEG];   // oceano, montanha, céu, planície
  const PK_CORNER = [[-13.8, -8.2], [13.8, -8.2], [-13.8, 8.2], [13.8, 8.2]];
  const PK_ARC = [[-9.6, -8.6], [-3.2, -11.4], [3.2, -11.4], [9.6, -8.6]];
  const PK_LINE_X = [-8.7, -2.9, 2.9, 8.7], PK_LINE_Y = -14.2;
  const PK_C = [0, -3.4];                                 // centro do corpo (altura do peito) quando paira
  const PK_PSI0 = [200, 250, 290, 340].map(d => d * Math.PI / 180);
  const PK_RING = [7.6, 4.8];
  const PK_NOTES = [];
  (() => { for (let k = 0; k < 11; k++) PK_NOTES.push(8.9 + k * 2.3 + (k % 3) * 0.15); })();
  function palkiaPillars() { return PK_PILLARS; }

  function pkT() {
    if (!intro || intro.dex !== PALKIA) return PK_T.END + 6;
    if (!intro.done) return intro.t;
    return PK_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  let pkCache = null, pkA = null, pkR = null, pkBase = 1, pkScale = 1;
  function pkAnims(e) {
    if (pkA && !(e && e.anim && e.anim.scale && e.anim.scale !== pkBase && !pkA._pkOwn)) return;
    pkBase = (e && e.anim && e.anim.scale) || pkBase;
    const sh = !!(e && e.anim && e.anim.shiny), fm = e && e.anim ? e.anim.form : '';
    pkA = new G.Sprites.Animator(PALKIA, pkBase, sh, fm);
    pkR = new G.Sprites.Animator(PALKIA, pkBase, sh, fm);
    pkA._pkOwn = true;
  }
  const pkSmoother = u => { u = G.U.clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };

  /** Posição, escala e inclinação da janela i no instante t (em tiles a partir do centro da arena). */
  function pkWinPos(i, t) {
    const M = PK_T, sm = mewSmooth, cl = G.U.clamp;
    const orb = phi => ({ x: PK_RHO[i] * PK_RX * Math.cos(phi), y: PK_RHO[i] * PK_RY * Math.sin(phi), sn: Math.sin(phi) });
    const arc = { x: PK_ARC[i][0], y: PK_ARC[i][1] }, ARC_SK = [0.22, 0.12, -0.12, -0.22][i];
    let p;
    if (t < M.FOLD0) {
      const rot = PK_ROT * pkSmoother((t - M.ORB0) / (M.ORB1 - M.ORB0));
      const o = orb(PK_PHI0[i] + rot), end = orb(PK_PHI0[i] + PK_ROT);
      if (i === 3 && t >= M.CL1) p = { x: arc.x, y: arc.y, s: 1, sn: -1, skew: ARC_SK };
      else if (t < M.ARR0) p = { x: o.x, y: o.y, s: 1 + 0.16 * o.sn, sn: o.sn, skew: 0 };
      else {
        const k = pkSmoother((t - M.ARR0) / (M.ARR1 - M.ARR0));
        p = { x: lerp(end.x, arc.x, k), y: lerp(end.y, arc.y, k), s: lerp(1 + 0.16 * end.sn, 1, k), sn: lerp(end.sn, -1, k), skew: ARC_SK * k };
      }
    } else {
      const R = PK_RING, C = PK_C;
      const ring = psi => ({ x: C[0] + R[0] * Math.cos(psi), y: C[1] + R[1] * Math.sin(psi), sn: Math.sin(psi) });
      if (t < M.SPIN0) {
        const k = pkSmoother((t - M.FOLD0) / (M.FOLD1 - M.FOLD0)), r0 = ring(PK_PSI0[i]);
        p = { x: lerp(arc.x, r0.x, k), y: lerp(arc.y, r0.y, k), s: lerp(1, 0.82 + 0.16 * r0.sn, k), sn: lerp(-1, r0.sn, k), skew: lerp(ARC_SK, -0.28 * (r0.x - C[0]) / R[0], k) };
      } else {
        const u = cl((t - M.SPIN0) / (M.SNAP - M.SPIN0), 0, 1), psi = PK_PSI0[i] + Math.PI * 2 * pkSmoother(u);
        const g = 1 + 0.32 * Math.sin(Math.PI * u), r = { x: C[0] + R[0] * g * Math.cos(psi), y: C[1] + R[1] * g * Math.sin(psi), sn: Math.sin(psi) };
        p = { x: r.x, y: r.y, s: 0.82 + 0.2 * r.sn, sn: r.sn, skew: -0.28 * (r.x - C[0]) / R[0] };
        const b = sm((t - M.SNAP0) / (M.SNAP - M.SNAP0));
        p = { x: lerp(p.x, PK_LINE_X[i], b), y: lerp(p.y, PK_LINE_Y, b), s: lerp(p.s, 1.15, b), sn: lerp(p.sn, -1, b), skew: p.skew * (1 - b) };
        if (t >= M.LAND) {
          const k = pkSmoother((t - M.LAND) / (M.SPLIT1 - M.LAND)), c = PK_CORNER[i];
          p = { x: lerp(PK_LINE_X[i], c[0], k), y: lerp(PK_LINE_Y, c[1], k), s: lerp(1.15, 1, k), sn: -1, skew: 0 };
        }
      }
    }
    return p;
  }

  /** Estado puro de t. */
  function pkS(t) {
    const done = !!(intro && intro.done);
    if (pkCache && pkCache.t === t && pkCache.done === done) return pkCache;
    const M = PK_T, sm = mewSmooth, bump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2)), cl = G.U.clamp;
    const S = { t, done };
    // ---- janelas
    const wins = [];
    for (let i = 0; i < 4; i++) {
      const p = pkWinPos(i, t);
      const w = { land: PK_LAND[i], i, x: p.x, y: p.y, s: p.s, skew: p.skew, o: 1, a: sm((t - 0.2 - 0.18 * i) / 1.0), fold: 0, edge: 0.72, lum: 1, zoom: 1, front: p.sn > 0.15 && t < M.LAND, sn: p.sn };
      if (t >= M.FOLD0 && t < M.FOLD1) w.fold = 0.9 * Math.pow(Math.sin(Math.PI * pkSmoother((t - M.FOLD0) / (M.FOLD1 - M.FOLD0))), 0.8);
      if (t >= M.SNAP0) { const b = sm((t - M.SNAP0) / (M.SNAP - M.SNAP0)) * (1 - sm((t - M.LAND) / 0.5)); w.edge = 0.72 * (1 - 0.8 * b); }
      w.lum = t < M.ARC0 || t >= M.FOLD0 && t < M.SNAP ? 0.8 + 0.2 * (p.sn + 1) / 2 : 1;
      wins.push(w);
    }
    // oceano: o conteúdo desliza para longe, depois volta
    const back = sm((t - M.SET0) / (M.SET1 - M.SET0));
    wins[0].zoom = lerp(1, 0.42, sm((t - M.OC0) / (M.OC1 - M.OC0)) * (1 - back));
    // montanha: enche a janela, depois volta; a imagem se comprime em volta da silhueta
    const mz = sm((t - M.MT0) / (M.MT1 - M.MT0)) * (1 - back);
    wins[1].zoom = lerp(1, 3.3, mz); wins[1].fu = 0.52; wins[1].fv = 0.3;
    const sv = lerp(0.52, 0.64, sm((t - M.ST1) / 1.2));
    const mpin = 0.9 * bump(t, M.ST1 + 0.3, 0.4) + 0.34 * sm((t - M.ST1 - 0.4) / 0.8) * (1 - sm((t - M.ST2) / 0.25));
    wins[1].pinch = mpin; wins[1].pfu = 0.5; wins[1].pfv = sv;
    const sa = sm((t - M.SIL0) / 1.4) * (1 - sm((t - M.ST2 - 0.1) / 0.3));
    wins[1].sil = { u: 0.5, v: sv, sc: lerp(0.28, 0.4, sm((t - M.ST1) / 1.3)), a: sa, tear: 2.5 * bump(t, M.ST1 + 0.1, 0.5) + 1.2 * bump(t, M.SIL0 + 0.6, 0.6), name: 'Idle', frame: 0 };
    // planície: a silhueta chega maior e a janela se fecha em volta dela
    const ps = sm((t - M.ST2) / 0.4);
    wins[3].sil = { u: 0.56, v: 0.7, sc: lerp(0.62, 0.9, sm((t - M.ST2) / (M.CL0 - M.ST2))), a: ps, tear: 2.5 * bump(t, M.ST2 + 0.1, 0.5) + 2 * sm((t - M.CL0 + 0.3) / 0.6), name: 'Idle', frame: 0 };
    wins[3].pinch = 0.9 * bump(t, M.ST2 + 0.3, 0.4) + 0.4 * sm((t - M.ST2 - 0.4) / 0.8) + 0.5 * sm((t - M.CL0 + 0.4) / 0.4);
    wins[3].pfu = 0.56; wins[3].pfv = 0.68;
    if (t >= M.CL0 && t < M.OP0) { wins[3].o = 1 - sm((t - M.CL0) / (M.CL1 - M.CL0)); wins[3].fu = 0.56; wins[3].fv = 0.66; wins[3].sil.a *= wins[3].o; wins[3].edge = 1; }
    if (t >= M.OP0) { wins[3].o = sm((t - M.OP0) / 1.1); wins[3].sil.a = 0; wins[3].pinch = 0; wins[3].edge = 0.72 + 0.28 * (1 - wins[3].o); }
    else if (t >= M.CL1) wins[3].o = 0;
    S.wins = wins;
    // ---- corpo
    const B = {};
    B.reveal = sm((t - M.APPEAR) / 1.1);
    B.show = t >= M.APPEAR && !done;
    let lift = 4.4;
    if (t >= M.APPEAR) lift = lerp(4.4, 3.1, sm((t - M.APPEAR) / (M.RAISE - M.APPEAR)));
    if (t >= M.RAISE) lift = lerp(3.1, 2.8, sm((t - M.RAISE) / (M.DROP0 - M.RAISE)));
    if (t >= M.DROP0) { const u = cl((t - M.DROP0) / (M.LAND - M.DROP0), 0, 1); lift = 2.8 * (1 - u * u); }
    B.lift = Math.max(0, lift + (t < M.DROP0 ? 0.09 * Math.sin(t * 1.7) : 0));
    B.k = t < M.DROP0 ? lerp(1.9, 1.6, sm((t - M.APPEAR) / (M.FOLD1 - M.APPEAR))) : lerp(1.6, 1.0, sm((t - M.DROP0) / (M.LAND - M.DROP0)));
    B.gx = PK_G[0]; B.gy = t >= M.LAND ? lerp(PK_G[1], PK_FIGHT[1], sm((t - M.LAND) / 1.2)) : PK_G[1];
    // pose
    if (t >= M.LAND) B.pose = ['Idle', 0, true];
    else if (t >= M.TILT) B.pose = ['Charge', 0, true];
    else if (t >= M.ARMS) B.pose = ['Attack', 8, false];
    else if (t >= M.RAISE) B.pose = ['Attack', Math.min(4, Math.floor(sm((t - M.RAISE) / 1.0) * 4.99)), false];
    else B.pose = ['Idle', 0, true];
    // pérolas
    const base = x => 0.3 * sm((t - x) / 0.6);
    B.pl = cl(base(M.PL) + 0.7 * bump(t, M.PL + 0.2, 0.4) + 0.3 * bump(t, M.ARMS + 0.2, 0.45) + 0.35 * bump(t, M.TILT + 0.2, 0.5) + 0.7 * bump(t, M.LAND + 0.15, 0.55) + 0.3 * bump(t, M.FRAME + 1.2, 0.3), 0, 1);
    B.pr = cl(base(M.PR) + 0.7 * bump(t, M.PR + 0.2, 0.4) + 0.3 * bump(t, M.ARMS + 0.2, 0.45) + 0.35 * bump(t, M.TILT + 0.2, 0.5) + 0.7 * bump(t, M.LAND + 0.15, 0.55) + 0.3 * bump(t, M.FRAME + 1.2, 0.3), 0, 1);
    if (t >= M.LAND) { B.pl = Math.max(B.pl, 0.45 * (1 - sm((t - M.LAND - 0.6) / 2.4))); B.pr = Math.max(B.pr, 0.45 * (1 - sm((t - M.LAND - 0.6) / 2.4))); }
    S.body = B;
    // ---- chão: brilho das placas (de fora para dentro), faixa azul, centro, ondas
    const F = { rings: [] };
    const pk = cl((t - M.PULSE0) / 1.6, 0, 1);
    F.front = lerp(11.6, -0.4, sm(pk));
    F.inA = sm((t - M.PULSE0) / 0.2) * (1 - sm((t - M.LAND + 0.3) / 0.35));
    F.band = 0.1 + 0.08 * Math.sin(t * 1.3) + 0.5 * bump(t, M.SNAP + 0.1, 0.4) + 0.4 * bump(t, M.PULSE0 + 0.3, 0.5) + 0.7 * bump(t, M.LAND + 0.1, 0.5);
    F.center = 0.1 + 0.6 * sm((t - M.PULSE0 - 0.9) / 0.8) * (1 - sm((t - M.LAND - 0.3) / 1.0)) + 0.5 * sm((t - M.LINE0) / 3) * (1 - sm((t - M.SPIN0) / 1.0)) * 0.3 + 0.7 * bump(t, M.LAND + 0.1, 0.35);
    // onda do pouso: do centro até a borda e além
    const wr = (t - M.LAND) * 7.4;
    F.wave = { r: wr, a: wr > 0 ? cl((13.6 - wr) / 2.4, 0, 1) * cl(wr / 0.6, 0, 1) : 0 };
    // pulso azul: anel que converge
    F.conv = { r: F.front, a: t >= M.PULSE0 && t < M.LAND ? sm((t - M.PULSE0) / 0.15) * (1 - sm((F.front < 1 ? 1 : 0))) * (1 - sm((t - M.TILT) / 0.8)) : 0 };
    // pulsos pequenos em volta dos pés depois do começo
    const PP = [M.FRAME + 1.2, M.FRAME + 2.4];
    PP.forEach((tp, n) => { const age = t - tp; if (age >= 0 && age < 1.5) F.rings.push({ r: age * 3.2, a: (1 - age / 1.5) * 0.7 }); });
    F.pulses = PP;
    S.floor = F;
    // ---- linhas, arcos, motes
    S.lineA = sm((t - M.LINE0) / 0.3) * (1 - sm((t - M.TILT - 0.3) / 0.8));
    S.arcA = sm((t - M.ARC0) / 1.0) * (1 - sm((t - M.TILT) / 0.7));
    S.arcOpen = 1 + 0.5 * sm((t - M.ARMS) / 2.5);
    S.motes = { a: 0.7 * sm((t - M.OC0) / 3) * (1 - sm((t - M.TILT - 0.2) / 0.6)), dens: lerp(0.25, 1, sm((t - M.ORB0) / 6)), pull: 0.55 * sm((t - M.FOLD0) / 1.6) * (1 - sm((t - M.SNAP) / 0.8)) };
    // ---- gradação
    S.vign = 0.32 + 0.18 * sm((t - M.ORB0) / 6) * (1 - sm((t - M.LAND) / 2));
    S.cold = 0.04 * sm(t / 6);
    S.flash = Math.min(1, 0.4 * bump(t, M.APPEAR + 0.08, 0.2) + 0.28 * bump(t, M.CL1 - 0.1, 0.18) + 0.1 * bump(t, M.ST1 + 0.1, 0.12) + 0.1 * bump(t, M.ST2 + 0.1, 0.12) +
      0.5 * bump(t, M.SNAP + 0.05, 0.16) + 0.2 * bump(t, M.PULSE0 + 0.05, 0.15) + 0.6 * bump(t, M.LAND + 0.04, 0.2) + 0.12 * bump(t, M.ARMS, 0.2));
    S.flashCol = t > M.LAND - 0.3 && t < M.LAND + 1 ? '#7aa0e8' : '#3a58b0';
    // ---- som
    const hush = 1 - sm((t - (M.TILT - 0.2)) / 0.6) * (1 - sm((t - M.LAND) / 0.05)), fade = 1 - sm((t - M.FRAME - 0.4) / 2.4);
    S.air = {
      vd: 0.0082 * sm(t / 4) * hush * fade,
      hm: 0.0042 * sm((t - 2) / 3) * (1 - 0.85 * sm((t - M.ARMS) / 2)) * hush * fade,
      sh: 0.0034 * sm((t - 7) / 3) * hush * fade
    };
    pkCache = S;
    return S;
  }

  const PK_CAM = [
    [0, 0, 0.3, 0.70], [8.5, 0, 0.2, 0.70], [11, 0, -0.5, 0.71], [15.4, 0, -3.5, 0.74], [17.4, 0, -7.0, 0.95], [19.2, -1, -5.5, 0.92],
    [20.4, -9, -3.0, 0.85], [22.4, -9.5, -3.0, 0.9], [23.7, 0, -4.5, 0.78], [24.8, 0, -5.5, 0.74], [30.6, 0, -5.4, 0.74],
    [31.6, 0, -7.0, 0.66], [34.2, 0, -7.2, 0.66], [35.5, 0, -5.5, 0.8], [36.9, 0, -3.5, 0.92], [38.0, 0, -1.5, 0.98], [40.6, 0, 1.4, 1.0]
  ];
  function pkCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < PK_CAM.length - 2 && t >= PK_CAM[i + 1][0]) i++;
    const a = PK_CAM[i], b = PK_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.7 };
  }

  function updatePalkiaIntro(dt, arena) {
    const M = PK_T;
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 5.0;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera, e = bossEnt();
    pkAnims(e);
    const S = pkS(t);
    if (A && A.palkiaAir) {
      if (t >= M.FRAME + 3.2) A.palkiaAir(-1, -1, -1);
      else A.palkiaAir(S.air.vd, S.air.hm, S.air.sh);
    }
    if (A && A.palkiaPulse) {
      rgOnce('oc', M.OC0, () => A.palkiaScale(true, -0.8));
      rgOnce('mt', M.MT0, () => A.palkiaScale(false, 0.3));
      rgOnce('set', M.SET0, () => A.palkiaSettle());
      for (let i = 0; i < 4; i++) rgOnce('ln' + i, M.LINE0 + 0.45 * i, () => A.palkiaLine(i));
      [0.7, 1.9, 3.1, 4.3].forEach((d, i) => rgOnce('pass' + i, M.ORB0 + d, () => A.palkiaPass(i % 2 ? -1 : 1)));
      PK_NOTES.forEach((tn, k) => {
        if (tn > M.SNAP - 0.4) return;
        const pan = (k % 2 ? 1 : -1) * 0.95 * (1 - mewSmooth((tn - M.LINE0) / (M.SNAP - M.LINE0)));
        rgOnce('nt' + k, tn, () => A.palkiaNote(k, pan));
      });
      rgOnce('shape', M.SIL0, () => A.palkiaShape());
      rgOnce('st1', M.ST1, () => A.palkiaStep(0));
      rgOnce('st2', M.ST2, () => A.palkiaStep(1));
      rgOnce('close', M.CL0 - 0.1, () => A.palkiaClose());
      rgOnce('open', M.OP0, () => { A.palkiaOpen(); if (cam) cam.kick(0.5); });
      rgOnce('arcs', M.ARC0, () => A.palkiaArcs());
      rgOnce('pl', M.PL, () => A.palkiaPearl(0));
      rgOnce('pr', M.PR, () => A.palkiaPearl(1));
      rgOnce('raise', M.RAISE, () => A.palkiaRaise());
      rgOnce('fold', M.FOLD0, () => A.palkiaFold());
      rgOnce('arms', M.ARMS, () => { A.palkiaArms(); if (cam) cam.kick(0.3); });
      rgOnce('spin', M.SPIN0, () => A.palkiaSpin(1));
      rgOnce('snap', M.SNAP, () => { A.palkiaSnap(); if (cam) cam.kick(0.6); });
      [0, 0.7, 1.4].forEach((d, i) => rgOnce('pul' + i, M.PULSE0 + d, () => { A.palkiaPulse(i); if (cam) cam.kick(0.2); }));
      rgOnce('tilt', M.TILT, () => A.palkiaTilt());
      rgOnce('land', M.LAND, () => { A.palkiaLand(); if (cam) cam.kick(1.1); });
      rgOnce('wave', M.LAND + 0.15, () => A.palkiaWave());
      rgOnce('start', M.FRAME - 0.05, () => A.palkiaStart());
      S.floor.pulses.forEach((tp, i) => rgOnce('fp' + i, tp, () => A.palkiaPulse(i + 1)));
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Palkia, el Pokémon Espacial, te desafía!', 2.6, true); });

    if (e) {
      const P = S.body;
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + P.gx * ts;
      e.y = arena.y + P.gy * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.cineHide = true;
      e.cineXform = null;
    }
    if (cam) {
      const goal = pkCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + PK_FIGHT[0] * ts; e.y = arena.y + PK_FIGHT[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (A && A.palkiaAir) A.palkiaAir(-1, -1, -1);
  }

  /* ---- desenho ---- */
  function pkArena() {
    if (!intro || intro.dex !== PALKIA || !G.PalkiaFX || !G.PalkiaFX2) return null;
    const a = arenaOf();
    return a && a.dex === PALKIA ? a : null;
  }
  /** Parâmetros de uma janela para o desenhador (px mundo). */
  function pkWinDraw(w, S, arena, ts, now) {
    const ws = w.s * PK_WS;
    const o = { land: w.land, x: arena.x + w.x * ts, y: arena.y + w.y * ts - 0.9 * ts * ws, s: ws, skew: w.skew, o: w.o, a: w.a, fold: w.fold, edge: w.edge, lum: w.lum,
      zoom: w.zoom, fu: w.fu, fv: w.fv, pinch: w.pinch, pfu: w.pfu, pfv: w.pfv, now };
    if (w.sil && w.sil.a > 0.01) { pkAnims(bossEnt()); o.sil = Object.assign({ an: pkR }, w.sil); if (pkR) pkR.scale = pkBase; }
    return o;
  }

  function drawPalkiaFloor(ctx) {
    const arena = pkArena();
    if (!arena) return;
    const FX = G.PalkiaFX, X2 = G.PalkiaFX2, M = PK_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = pkT(), now = performance.now() / 1000;
    const S = pkS(t), F = S.floor, B = S.body;
    pkAnims(bossEnt());
    ctx.save();
    FX.drawScene(ctx, ax, ay, ts);
    if (FX.sceneReady()) {
      // janelas de trás (as da frente vão no ar)
      const wins = S.wins.filter(w => !w.front).sort((a, b) => a.y - b.y);
      for (const w of wins) X2.drawWindow(ctx, pkWinDraw(w, S, arena, ts, now));
      // brilho do piso
      X2.drawFloorGlow(ctx, ax, ay, ts, { a: 0.9 * F.inA, stops: [[F.front - 1.8, 0], [F.front, 1], [13, 1]] });
      X2.drawFloorGlow(ctx, ax, ay, ts, { a: 0.7 * Math.min(1, F.band), stops: [[FX.B0 - 0.06, 0], [FX.B0, 1], [FX.B1, 1], [FX.B1 + 0.06, 0]] });
      X2.drawCenterGlow(ctx, ax, ay, ts, { a: F.center });
      if (F.conv.a > 0.01 && F.conv.r > 0.2) X2.drawRingCells(ctx, ax, ay, F.conv.r * ts, PX_W * 3, F.conv.a, '#7fbfff', '#f0f8ff');
      if (F.wave.a > 0.01) {
        X2.drawRingCells(ctx, ax, ay, F.wave.r * ts, PX_W * 4, F.wave.a, '#7fbfff', '#f4fbff');
        X2.drawRingCells(ctx, ax, ay, Math.max(0, F.wave.r - 1.0) * ts, PX_W * 2, F.wave.a * 0.5, '#5a9cff', '#bfe0ff');
        X2.drawFloorGlow(ctx, ax, ay, ts, { a: 0.8 * F.wave.a, stops: [[F.wave.r - 3.2, 0], [F.wave.r - 0.5, 1], [F.wave.r, 1], [F.wave.r + 0.5, 0]] });
      }
      for (const rg of F.rings) X2.drawRingCells(ctx, ax + PK_G[0] * ts, ay + PK_FIGHT[1] * ts, rg.r * ts, PX_W * 2, rg.a, '#7fbfff', '#f4fbff');
      // sombra do corpo
      if (B.show || intro.done) {
        const near = 1 - G.U.clamp(B.lift / 4.4, 0, 1);
        X2.drawShadow(ctx, ax + B.gx * ts, ay + B.gy * ts + 3, ts * (1.2 + 1.0 * near) * (0.7 + 0.3 * (B.k || 1)), (intro.done ? 0.3 : 0.08 + 0.2 * near) * (intro.done ? 1 : B.reveal));
      }
    }
    ctx.restore();
  }

  function drawPalkiaAir(ctx) {
    const arena = pkArena();
    if (!arena || !G.PalkiaFX.sceneReady()) return;
    const FX = G.PalkiaFX, X2 = G.PalkiaFX2, M = PK_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = pkT(), now = performance.now() / 1000;
    const S = pkS(t), B = S.body;
    ctx.save();
    if (!intro.done) {
      // motes de luz no vazio
      X2.drawMotes(ctx, ax, ay, ts, { a: S.motes.a, dens: S.motes.dens, pull: S.motes.pull, fx: PK_C[0], fy: PK_C[1], now });
      // janelas da frente
      const wins = S.wins.filter(w => w.front).sort((a, b) => a.y - b.y);
      for (const w of wins) X2.drawWindow(ctx, pkWinDraw(w, S, arena, ts, now));
      // horizonte contínuo: um fio de luz atravessa as quatro janelas alinhadas
      if (t >= M.SNAP0 && t < M.LAND + 1.2) {
        const b = mewSmooth((t - M.SNAP0 - 0.5) / 1.0) * (1 - mewSmooth((t - M.LAND) / 0.5));
        if (b > 0.01) {
          const w0 = S.wins[0], w3 = S.wins[3], ws0 = w0.s * PK_WS, ws3 = w3.s * PK_WS, y = ay + w0.y * ts - 0.9 * ts * ws0 + (FX.HZ - 50) * (PX_W * ws0);
          const x1 = ax + w0.x * ts - 32 * PX_W * ws0, x2 = ax + w3.x * ts + 32 * PX_W * ws3, bt = new FX.Batch(), hb = new FX.Batch();
          const n = Math.round((x2 - x1) / PX_W);
          for (let i = 0; i < n; i++) {
            const k = i / n, lum = 0.6 + 0.4 * Math.sin(now * 2 + k * 14);
            bt.add('#e8f6ff', b * lum, x1 + i * PX_W, y, 1, 1);
            hb.add('#5a9cff', b * 0.35, x1 + i * PX_W, y - PX_W, 1, 3);
          }
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; hb.flush(ctx); bt.flush(ctx); ctx.restore();
        }
      }
      pkDrawLines(ctx, S, arena, ts, now);
      X2.drawSparks(ctx, ax, ay + PK_G[1] * ts, { age: t - M.LAND, life: 1.6, n: 90, v: 230, g: 160, flat: 0.34, seed: 21 });
      X2.drawSparks(ctx, ax + (S.wins[3].x) * ts, ay + S.wins[3].y * ts, { age: t - M.CL1, life: 1.0, n: 40, v: 140, g: 40, flat: 1, seed: 22 });
    }
    ctx.restore();
  }

  /** Riscos de luz: das janelas ao centro e, depois, ao corpo; arcos curvos em volta de Palkia. */
  function pkDrawLines(ctx, S, arena, ts, now) {
    const X2 = G.PalkiaFX2, M = PK_T, t = S.t, ax = arena.x, ay = arena.y;
    if (S.lineA > 0.01) {
      const tx = t >= M.ARC0 ? lerp(0, PK_C[0], mewSmooth((t - M.ARC0) / 1.5)) : 0, ty = t >= M.ARC0 ? lerp(0, PK_C[1] + 0.4, mewSmooth((t - M.ARC0) / 1.5)) : 0;
      S.wins.forEach((w, i) => {
        if (w.o < 0.05) return;
        const g = mewSmooth((t - (M.LINE0 + 0.45 * i)) / 2.0);
        if (g <= 0.01) return;
        const ws = w.s * PK_WS, p0 = [ax + w.x * ts, ay + (w.y + 1.3 * ws) * ts], p1 = [ax + tx * ts, ay + ty * ts];
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy), sg = i % 2 ? 1 : -1;
        const pc = [(p0[0] + p1[0]) / 2 - dy / len * len * 0.28 * sg, (p0[1] + p1[1]) / 2 + dx / len * len * 0.28 * sg];
        X2.drawCurve(ctx, { p0, pc, p1, t0: 0, t1: g, a: S.lineA * w.a * 0.95, len, twin: 2, head: g >= 0.999 ? ((now * 0.25 + i * 0.27) % 1) : null }, now);
      });
    }
    // arcos em volta do corpo
    if (S.arcA > 0.01 && S.body.reveal > 0.2) {
      const B = S.body, cx = ax + PK_C[0] * ts, cy = ay + (PK_G[1] - B.lift + PK_C[1] - PK_G[1] + 0.8) * ts;
      const RX = [3.2, 4.4, 5.6, 3.8, 6.8], RY = [1.4, 2.0, 2.6, 3.0, 3.4], TL = [0.3, -0.4, 0.15, -0.9, 0.7];
      for (let k = 0; k < 5; k++) {
        const g = mewSmooth((t - (M.ARC0 + 0.3 * k)) / 1.8);
        if (g <= 0.01) continue;
        const ph = t * (0.28 + 0.07 * k) * (k % 2 ? -1 : 1) + k * 1.7, op = S.arcOpen, rx = RX[k] * ts * op, ry = RY[k] * ts * op, tl = TL[k];
        const span = Math.PI * (0.8 + 0.5 * (k % 3)) * g, ct = Math.cos(tl), st = Math.sin(tl);
        const fn = u => { const a = ph + u * span, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; return [cx + ex * ct - ey * st, cy + ex * st + ey * ct]; };
        X2.drawCurve(ctx, { fn, t0: 0, t1: 1, a: S.arcA * (0.55 + 0.3 * Math.sin(now * 1.4 + k)), len: span * Math.max(rx, ry), col: k % 2 ? '#c8b0ff' : '#9bd2ff', twin: 3 * (k % 2 ? 1 : -1) }, now);
      }
    }
  }

  function drawPalkiaOverlay(ctx, w, h) {
    if (!intro || intro.dex !== PALKIA || !G.PalkiaFX2) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = pkS(pkT());
    G.PalkiaFX2.drawGrade(ctx, w, h, { cold: S.cold, vign: S.vign, flash: intro.done ? 0 : S.flash, flashCol: S.flashCol });
  }

  /** Quadro de um laço por tique (1/60 s). Função pura. */
  function pkFrameAt(name, ticks) {
    const m = G.Sprites.animMeta(PALKIA, name, pkA && pkA.shiny, pkA && pkA.form);
    if (!m || !m.d) return 0;
    let tot = 0;
    for (const d of m.d) tot += d;
    let tk = ((ticks % tot) + tot) % tot, f = 0;
    while (f < m.n - 1 && tk >= m.d[f]) { tk -= m.d[f]; f++; }
    return f;
  }

  /** Corpo do Palkia (desenhado à mão): ao surgir se "desdobra" de uma linha de luz; paira com a escala ligada à altura. */
  function pkDrawBody(ctx, S, x, y) {
    const M = PK_T, B = S.body, X2 = G.PalkiaFX2, t = S.t;
    pkScale = Math.round(pkBase * B.k * 20) / 20;
    pkA.scale = pkScale;
    const [name, frame, loop] = B.pose;
    const kk = G.Sprites.PX * pkScale, hw = 46 * kk, hh = 110 * kk;
    ctx.save();
    if (B.reveal < 0.999) {
      const r = B.reveal, cw = Math.max(PX_W, hw * 2 * r);
      ctx.beginPath(); ctx.rect(x - cw / 2, y - hh, cw, hh + 12 * kk); ctx.clip();
    }
    X2.setPose(pkA, name, loop ? pkFrameAt(name, (t - M.APPEAR) * 60 * 0.5) : frame);
    pkA.draw(ctx, x, y, { alpha: 1 });
    ctx.restore();
    // bordas de luz da dobra que se abre
    if (B.reveal < 0.999) {
      const r = B.reveal, cw = hw * 2 * r, b = new G.PalkiaFX.Batch(), a = 1 - r;
      for (let yy = -hh; yy < 10 * kk; yy += PX_W) { b.add('#d8eeff', a, x - cw / 2, y + yy, 1, 1); b.add('#d8eeff', a, x + cw / 2 - PX_W, y + yy, 1, 1); b.add('#5a9cff', a * 0.4, x - cw / 2 - PX_W, y + yy, 1, 1); b.add('#5a9cff', a * 0.4, x + cw / 2, y + yy, 1, 1); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
    }
  }

  /** Pedras de cobertura e o corpo do Palkia durante a entrada, ordenados por y. */
  function palkiaDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'palkia' || !G.PalkiaFX || !G.PalkiaFX2) return [];
    if (a._pkDraw) return a._pkDraw;
    const ts = tile(), X2 = G.PalkiaFX2, FX = G.PalkiaFX;
    const live = () => !!(intro && intro.dex === PALKIA) && FX.sceneReady();
    const out = [];
    PK_PILLARS.forEach((p, i) => out.push({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) {
        if (!live()) return;
        const S = pkS(pkT());
        X2.drawStone(ctx, i, a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2, 0.25 * S.floor.band * (intro.done ? 0.5 : 1));
      }
    }));
    out.push({
      get y() { return live() ? a.y + pkS(pkT()).body.gy * ts + 10 : -1e9; },
      draw(ctx) {
        if (!live() || intro.done) return;
        const S = pkS(pkT()), B = S.body;
        if (!B.show || !pkA) return;
        const fx = a.x + B.gx * ts, fy = a.y + B.gy * ts - B.lift * ts;
        if (!G.Camera.sees(fx, fy, 320)) return;
        pkDrawBody(ctx, S, fx, fy);
        const name = pkA.cur, frame = pkA.frame;
        if (B.pl > 0.01 || B.pr > 0.01) X2.drawPearls(ctx, fx, fy, { an: pkA, name, frame, scale: pkScale, l: B.pl * B.reveal, r: B.pr * B.reveal });
      }
    });
    a._pkDraw = out;
    return out;
  }

  /* ====================== REGIGIGAS ======================
   * "O Despertar das Três Âncoras" no Salão das Três Âncoras: um observatório circular suspenso num vazio noturno, feito
   * para conter rocha, gelo e aço. Três batidas (pedra, gelo, aço) acendem os três anéis do piso e o som para; três arcos
   * monumentais começam a girar. Cada essência corre pelo seu anel e peças do arco correspondente voam até um símbolo no
   * chão e se encaixam num glifo. Os glifos pulsam cada um no seu ritmo até que uma quarta batida, sob a arena, os
   * acerta. Os anéis giram em sentidos opostos, os arcos se inclinam e jogam três feixes: três cordas de luz (ocre, azul,
   * prata) se trançam em volta do centro e descem ao piso. Escuridão; os glifos viram quadradinhos puxados ao centro e o
   * corpo se monta em partes (pés, pernas, tronco, cabeça), as essências se incorporam (placas de rocha, facetas de gelo,
   * faixas de aço) e os três padrões luminosos acendem. Cordas ligam seus braços aos fragmentos de terra do horizonte:
   * ele puxa, os fragmentos cedem, os anéis param alinhados, ele ergue a cabeça, os olhos acendem (âmbar, azul, branco)
   * e ele solta as cordas, que deixam uma marca no chão. Um passo, a onda de luz e a luta.
   * Tudo sai de intro.t (debugSeek funciona). */
  const REGIGIGAS = 486;
  const RX_T = {
    B1: 2.0, B2: 3.2, B3: 4.4, HUSH: 5.2, ARC0: 5.4,
    SW0: [5.8, 9.9, 13.8], P0: [6.4, 10.6, 14.4], ST: [0.28, 0.24, 0.45], FL: [1.3, 1.25, 1.2], LOCK: [9.6, 13.5, 17.1],
    PUL0: 17.8, SYNC: 21.0, ROT0: 21.4, TILT0: 22.6, BEAM0: 23.8, ROPE0: 24.6, ROPE1: 26.4, DARK0: 28.0,
    GATH0: 29.0, FEET: 30.6, LEGS: 31.8, TORSO: 33.0, HEAD: 34.2,
    ESS: [35.6, 36.4, 37.2], PAT: [38.0, 38.8, 39.6], REAL0: 40.6, REAL1: 42.0,
    TIE0: 41.0, PULL0: 42.6, ALIGN: 44.6, HEADUP: 45.0, EYE: [46.3, 46.8, 47.3], EYESON: 47.9, REL: 48.5, MARK: 49.1,
    STEP: 50.2, FRAME: 50.6, GOFF: 50.9, END: 53.0
  };
  const RX_PILLARS = [[0, -8], [-7, 3], [6, 3]];
  const RX_G = [0, -0.2];                              // pés durante a montagem
  const RX_FIGHT = [0, 0.9];                           // onde começa a luta
  const RX_ROT = [-1, 2, -1.125];                      // voltas dos anéis (aço tem 24 simetrias: 3/24 de volta a mais não aparece)
  const RX_RMID = [3.6, 5.6, 7.5];
  const RX_PERIOD = [1.06, 0.78, 1.37];
  function regigigasPillars() { return RX_PILLARS; }

  const RX_EV = [[], [], []];                          // instantes de pulso de cada glifo
  const RX_RES = [[], [], []];                         // só os da ressonância (têm som)
  (() => {
    const M = RX_T;
    for (let k = 0; k < 3; k++) {
      RX_EV[k].push([[M.B1, M.B2, M.B3][k], 1.3], [M.LOCK[k], 1.0]);
      let n = 0, te = M.PUL0 + 0.31 * k;
      while (te < M.SYNC - 0.25) { RX_EV[k].push([te, 0.8]); RX_RES[k].push(te); n++; te = M.PUL0 + 0.31 * k + n * RX_PERIOD[k] + 0.12 * Math.sin(n * 2.3 + k); }
      for (let s = 0; M.SYNC + 0.95 * s < M.DARK0 - 0.1; s++) RX_EV[k].push([M.SYNC + 0.95 * s, s ? 0.7 : 1.4]);
    }
  })();
  const rxPulse = (k, t) => {
    let v = 0;
    for (const [te, a] of RX_EV[k]) { const d = t - te; if (d >= 0 && d < 1.6) v += a * Math.exp(-d / 0.32); }
    return Math.min(1.6, v);
  };

  function rxT() {
    if (!intro || intro.dex !== REGIGIGAS) return RX_T.END + 6;
    if (!intro.done) return intro.t;
    return RX_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  let rxCache = null, rxAn = null, rxBase = 1, rxSpinTab = null;
  function rxAnim(e) {
    const sh = !!(e && e.anim && e.anim.shiny), fm = e && e.anim ? e.anim.form : '';
    if (e && e.anim && e.anim.scale && !intro.rxBaseSet) { rxBase = e.anim.scale; intro.rxBaseSet = true; }
    if (!rxAn || rxAn.shiny !== sh) rxAn = { dex: REGIGIGAS, shiny: sh, form: fm };
    return rxAn;
  }
  const rxSm = u => mewSmooth(u);
  const rxSm5 = u => { u = G.U.clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
  const rxBump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));

  /** Ângulo acumulado dos arcos (integral da velocidade, em tabela de 1/30 s). */
  function rxArcV(t) {
    const M = RX_T;
    return rxSm((t - M.ARC0) / 3.0) * (1 - rxSm((t - (M.FRAME - 0.2)) / 1.2)) * (1 - 0.7 * rxSm((t - M.DARK0) / 1.0) * (1 - rxSm((t - M.HEAD) / 2.5)));
  }
  function rxSpin(t) {
    if (!rxSpinTab) {
      rxSpinTab = [0];
      for (let i = 1; i <= (RX_T.END + 12) * 30; i++) rxSpinTab.push(rxSpinTab[i - 1] + rxArcV(i / 30) / 30);
    }
    const x = Math.max(0, t) * 30, i = Math.min(rxSpinTab.length - 2, Math.floor(x));
    return lerp(rxSpinTab[i], rxSpinTab[i + 1], x - i);
  }
  const rxTilt = t => rxSm((t - RX_T.TILT0) / 1.2) * (1 - rxSm((t - RX_T.DARK0) / 1.5));

  /** Peça j do glifo k no instante t: posição em tiles (a partir do centro da arena), opacidade, variante. */
  function rxPiece(k, i, t) {
    const M = RX_T, FXs = G.RegigigasFX, n = FXs.SLOTS[k].length;
    const t0 = M.P0[k] + M.ST[k] * i, u = (t - t0) / M.FL[k];
    if (u <= 0) return null;
    const pad = FXs.PADS[k], sl = FXs.SLOTS[k][i], end = [pad.x + sl[0], pad.y + sl[1]];
    if (u >= 1) return { x: end[0], y: end[1], a: 1, v: sl[2], placed: true, glow: rxBump(t, t0 + M.FL[k] + 0.05, 0.22) };
    const sp = rxSpin(t0), tl = rxTilt(t0), s0 = FXs.arcPoint(k, sp, 0.18 + 0.64 * (i / Math.max(1, n - 1)), tl);
    const e = rxSm(u);
    let x, y, v = sl[2];
    if (k === 0) {                                  // rocha: lança em arco, pesada
      const mx = (s0.x + end[0]) / 2, my = Math.min(s0.y, end[1]) - 3.2;
      x = (1 - e) * (1 - e) * s0.x + 2 * (1 - e) * e * mx + e * e * end[0];
      y = (1 - e) * (1 - e) * s0.y + 2 * (1 - e) * e * my + e * e * end[1];
    } else if (k === 1) {                           // gelo: desliza em curva suave
      const dx = end[0] - s0.x, dy = end[1] - s0.y, l = Math.hypot(dx, dy) || 1, w = Math.sin(e * Math.PI * 2) * 1.3 * (1 - e);
      x = s0.x + dx * e - dy / l * w; y = s0.y + dy * e + dx / l * w;
    } else {                                        // aço: linhas retas, curva em ângulo reto
      const f = u < 0.58 ? u / 0.58 : 1, g = u < 0.58 ? 0 : (u - 0.58) / 0.42;
      const ef = rxSm(f), eg = rxSm(g);
      x = lerp(s0.x, end[0], ef); y = lerp(s0.y, end[1], eg);
      v = u < 0.58 ? 0 : 1;
    }
    return { x, y, a: rxSm(u / 0.1), v, placed: false, glow: 0.25 };
  }

  /** Estado puro de t. */
  function rxS(t) {
    const done = !!(intro && intro.done);
    if (rxCache && rxCache.t === t && rxCache.done === done) return rxCache;
    const M = RX_T, sm = rxSm, bump = rxBump, cl = G.U.clamp;
    const S = { t, done };
    S.spin = rxSpin(t);
    S.tilt = rxTilt(t);
    // ---- anéis
    const q = rxSm5((t - M.ROT0) / (M.ALIGN - M.ROT0));
    S.rot = RX_ROT.map(v => v * TAU * q);
    S.lit = [0, 0, 0]; S.sw = [null, null, null];
    const B = [M.B1, M.B2, M.B3];
    for (let k = 0; k < 3; k++) {
      let lit = 0.3 * sm((t - M.SW0[k] - 1.0) / 1.0) * (1 - 0.82 * sm((t - M.DARK0) / 0.8));
      lit += 1.1 * bump(t, B[k] + 0.12, 0.28) * (t < M.SW0[k] ? 1 : 0.3);
      lit += 0.55 * Math.min(1.4, rxPulse(k, t)) * (t > M.LOCK[k] && t < M.DARK0 ? 1 : 0);
      const f = (t - M.SW0[k]) / 1.7;
      if (f > 0 && f < 1.7) S.sw[k] = { f: f * 1.3, trail: 0.34 };
      lit += 0.55 * rxBump(t, M.BEAM0 + 1.0 + 0.2 * k, 0.9) + 0.3 * sm((t - M.BEAM0) / 1.2) * (1 - sm((t - M.DARK0 + 0.2) / 0.6));
      // onda final: do centro para a borda, um anel de cada vez
      lit += 1.2 * bump(t, M.STEP + 0.25 + 0.38 * k, 0.32);
      lit += 0.18 * sm((t - M.REL) / 1.2) * (1 - sm((t - M.STEP) / 0.6)) + 0.25 * sm((t - M.STEP - 0.4) / 0.6) * (1 - sm((t - M.GOFF - 1.5) / 1.5));
      S.lit[k] = lit;
    }
    S.lit[2] += 0.9 * bump(t, M.SW0[2] - 0.05, 0.18);
    // ---- arcos
    S.arcA = 1 - 0.45 * sm((t - M.FRAME - 0.3) / 1.6);
    S.arcAf = 1 - sm((t - M.FRAME - 0.3) / 1.6);
    S.arcLit = [0, 1, 2].map(k => cl(0.3 * sm((t - M.SW0[k]) / 1.2) * (1 - sm((t - M.DARK0) / 0.6)) + 0.9 * sm((t - M.BEAM0 - 0.25 * k) / 0.6) * (1 - sm((t - M.ROPE1 - 0.6) / 0.8)) + 0.9 * bump(t, M.STEP + 0.7 + 0.3 * k, 0.4) + 0.25 * sm((t - M.BEAM0) / 3) * (1 - sm((t - M.DARK0) / 0.6)), 0, 1.4));
    // ---- feixes e cordas
    S.beams = [0, 1, 2].map(k => ({ a: sm((t - (M.BEAM0 + 0.25 * k)) / 0.3) * (1 - sm((t - M.ROPE0 - 0.7 - 0.25 * k) / 0.7)), grow: sm((t - (M.BEAM0 + 0.25 * k)) / 0.8) }));
    S.ropes = [0, 1, 2].map(k => ({ head: sm((t - (M.ROPE0 + 0.15 * k)) / 2.0), tail: sm((t - (M.ROPE1 + 0.12 * k)) / 1.6), a: 1 }));
    S.ropeGlow = sm((t - M.ROPE0 - 1.2) / 1.0) * (1 - sm((t - M.DARK0 - 0.2) / 0.5));
    // ---- glifos
    S.glyph = [0, 1, 2].map(k => {
      const fa = sm((t - M.LOCK[k]) / 0.5) * (1 - sm((t - M.GATH0) / 1.0)) * (1 - sm((t - M.GOFF) / 0.4));
      const pu = rxPulse(k, t);
      return { fa, ring: (0.3 * fa + 0.5 * Math.min(1, pu)) * (t < M.GOFF ? 1 : 1 - sm((t - M.GOFF) / 0.4)), pulse: Math.min(1, pu) * (t < M.GATH0 + 0.4 ? 1 : 0), pieceA: 1 - sm((t - M.GATH0) / 0.9) };
    });
    // ---- escuridão e partículas
    S.dim = 0.84 * sm((t - M.DARK0) / 0.6) * (1 - 0.58 * sm((t - M.ESS[0]) / 2.8)) * (1 - sm((t - M.REAL0) / 1.6));
    S.gatherE = t - M.GATH0;
    // ---- corpo
    const Bd = {};
    Bd.reveal = 0.17 * sm((t - M.FEET) / 0.9) + 0.28 * sm((t - M.LEGS) / 0.9) + 0.33 * sm((t - M.TORSO) / 0.9) + 0.22 * sm((t - M.HEAD) / 0.9);
    Bd.show = t >= M.FEET - 0.05;
    Bd.sil = sm((t - M.FEET) / 0.3) * (1 - sm((t - M.REAL0) / (M.REAL1 - M.REAL0)));
    Bd.real = sm((t - M.REAL0) / (M.REAL1 - M.REAL0));
    Bd.zr = sm((t - M.ESS[0]) / 0.9) * (1 - 0.0 * Bd.real); Bd.zi = sm((t - M.ESS[1]) / 0.9); Bd.zs = sm((t - M.ESS[2]) / 0.9);
    const patOff = 1 - sm((t - M.PAT[2] - 1.2) / 1.2);
    const pat = k => (bump(t, M.PAT[k] + 0.35, 0.45) * 1.0 + 0.22 * sm((t - M.PAT[k]) / 0.5)) * patOff;
    Bd.pr = pat(0); Bd.pb = pat(1); Bd.ps = pat(2);
    Bd.flash = 0.5 * (bump(t, M.FEET + 0.2, 0.18) + bump(t, M.LEGS + 0.2, 0.18) + bump(t, M.TORSO + 0.2, 0.18) + bump(t, M.HEAD + 0.2, 0.22));
    Bd.k = Math.round(lerp(2.0, 1.0, rxSm((t - M.FEET) / (M.END - M.FEET))) * 20) / 20;
    Bd.gx = RX_G[0];
    Bd.gy = lerp(RX_G[1], RX_FIGHT[1], sm((t - M.STEP) / 0.9));
    // pose: agachado até o puxão; braços abertos; de pé; passo
    if (t >= M.STEP + 0.9) Bd.pose = ['Idle', 0, true];
    else if (t >= M.STEP) Bd.pose = ['Walk', Math.min(3, Math.floor((t - M.STEP) / 0.3)), false];
    else if (t >= M.HEADUP) Bd.pose = ['Idle', 1, true];
    else if (t >= M.PULL0 + 0.5) Bd.pose = ['Attack', 4, false];
    else if (t >= M.PULL0) Bd.pose = ['Attack', 6, false];
    else Bd.pose = ['Attack', 7, false];
    Bd.eye = { a: 0, rgb: [255, 255, 255] };
    const EY = [[255, 176, 64], [127, 216, 255], [240, 248, 255]];
    for (let k = 0; k < 3; k++) { const a = bump(t, M.EYE[k] + 0.18, 0.2); if (a > Bd.eye.a && t < M.EYESON) { Bd.eye.a = a; Bd.eye.rgb = EY[k]; } }
    if (t >= M.EYESON - 0.1) { Bd.eye.a = Math.max(Bd.eye.a * 0, sm((t - M.EYESON + 0.1) / 0.5)); Bd.eye.rgb = [255, 255, 255]; }
    S.body = Bd;
    // ---- fragmentos e cordas até eles
    const pull = rxSm5((t - M.PULL0) / 1.8) * (1 - sm((t - M.REL) / 1.2)), rel = sm((t - M.REL) / 1.0);
    S.pull = pull;
    S.tie = { g: sm((t - M.TIE0) / 1.3), pull, rel: sm((t - M.REL) / 0.9), floor: sm((t - M.REL - 0.6) / 0.5) * (1 - sm((t - M.MARK - 0.6) / 0.6)) };
    void rel;
    // ---- chão: marca e ondas
    S.mark = sm((t - M.MARK) / 1.0) * (0.5 + 0.5 * (1 - sm((t - M.GOFF) / 2.0)));
    S.waveR = (t - M.STEP) * 9.5;
    S.waveA = t >= M.STEP ? cl((12.5 - S.waveR) / 2.4, 0, 1) * cl(S.waveR / 0.5, 0, 1) : 0;
    // ---- gradação
    S.vign = 0.2 + 0.2 * sm((t - M.BEAM0) / 4) * (1 - sm((t - M.REAL1) / 3)) + 0.2 * sm((t - M.DARK0) / 0.8) * (1 - sm((t - M.REAL0) / 2));
    S.cold = 0.05 * sm(t / 4) + 0.1 * S.dim;
    S.flash = Math.min(1, 0.28 * (bump(t, B[0] + 0.03, 0.1) + bump(t, B[1] + 0.03, 0.1) + bump(t, B[2] + 0.03, 0.1)) + 0.5 * bump(t, M.SYNC + 0.03, 0.14) + 0.55 * bump(t, M.DARK0 - 0.1, 0.16) +
      0.2 * bump(t, M.ALIGN, 0.14) + 0.14 * bump(t, M.EYESON, 0.2) + 0.5 * bump(t, M.STEP + 0.1, 0.16) + 0.18 * bump(t, M.TIE0, 0.2));
    S.flashCol = t > M.DARK0 - 0.5 && t < M.DARK0 + 0.5 ? '#e8e0ff' : t > M.STEP - 0.5 ? '#9aa8d8' : '#605a78';
    // ---- som
    const hush = 1 - 0.93 * (sm((t - M.HUSH) / 0.15) - sm((t - M.ARC0 - 0.4) / 1.4)), end = 1 - sm((t - M.FRAME - 0.2) / 0.5);
    const dk = 1 - 0.6 * sm((t - M.DARK0) / 0.6) * (1 - sm((t - M.FEET) / 1.5));
    S.air = {
      vd: 0.0072 * sm(t / 3) * hush * end * dk * (1 + 0.3 * sm((t - M.HEAD) / 2)),
      mc: 0.0042 * rxArcV(t) * (0.5 + 0.9 * rxSm((t - M.ROT0) / 2) * (1 - sm((t - M.ALIGN) / 0.5))) * hush * end * (1 - 0.7 * sm((t - M.DARK0) / 0.6) * (1 - sm((t - M.FEET) / 1.5))),
      sh: 0.0032 * sm((t - M.SW0[0]) / 2) * hush * end * (1 - 0.8 * sm((t - M.DARK0) / 0.6)) * (1 - sm((t - M.ALIGN) / 1.2)),
      pitch: Math.min(1, Math.abs(rxSm5((t - M.ROT0 - 0.1) / (M.ALIGN - M.ROT0))) * 2) * (t < M.ALIGN ? 1 : 0)
    };
    rxCache = S;
    return S;
  }

  const RX_CAM = [
    [0, 0, -0.8, 0.70], [4.6, 0, -0.8, 0.72], [6.2, -3.2, -2.4, 0.8], [9.6, -3.2, -2.4, 0.8], [10.8, 3.2, -2.4, 0.8], [13.4, 3.2, -2.4, 0.8],
    [14.4, 0, 1.6, 0.8], [17.2, 0, 1.6, 0.8], [18.8, 0, 0, 0.72], [22.4, 0, 0, 0.7], [26.0, 0, -0.5, 0.8], [28.6, 0, -1.2, 0.92],
    [30.0, 0, -1.6, 1.0], [31.0, 0, -2.2, 1.1], [35.0, 0, -2.6, 1.1], [40.0, 0, -2.6, 1.05], [42.0, 0, -2.2, 0.8], [44.4, 0, -2.4, 0.74],
    [45.6, 0, -3.2, 1.35], [48.0, 0, -3.2, 1.4], [49.8, 0, -2.4, 1.15], [51.6, 0, -0.5, 0.98], [53.0, 0, 1.4, 1.0]
  ];
  function rxCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < RX_CAM.length - 2 && t >= RX_CAM[i + 1][0]) i++;
    const a = RX_CAM[i], b = RX_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    return { x: arena.x + lerp(a[1], b[1], u) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.7 };
  }

  function updateRegigigasIntro(dt, arena) {
    const M = RX_T;
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.x = arena.x;
      pl.y = arena.y + ts * 5.0;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera, e = bossEnt();
    rxAnim(e);
    const S = rxS(t);
    if (A && A.regigigasAir) {
      if (t >= M.FRAME + 1.6) A.regigigasAir(-1, -1, -1, 0);
      else A.regigigasAir(S.air.vd, S.air.mc, S.air.sh, S.air.pitch);
    }
    if (A && A.regigigasBeat) {
      [M.B1, M.B2, M.B3].forEach((tb, k) => rgOnce('b' + k, tb, () => { A.regigigasBeat(k, 1); if (cam) cam.kick(0.3 + 0.1 * k); }));
      rgOnce('hush', M.HUSH, () => A.regigigasHush());
      for (let k = 0; k < 3; k++) {
        rgOnce('sw' + k, M.SW0[k], () => A.regigigasSweep(k));
        const n = G.RegigigasFX.SLOTS[k].length;
        for (let i = 0; i < n; i++) rgOnce('pc' + k + '_' + i, M.P0[k] + M.ST[k] * i + M.FL[k], () => A.regigigasPiece(k, i));
        rgOnce('lk' + k, M.LOCK[k], () => { A.regigigasLock(k); if (cam) cam.kick(0.25); });
        RX_RES[k].forEach((tp, n2) => rgOnce('rs' + k + '_' + n2, tp, () => A.regigigasPulse(k, 1)));
      }
      rgOnce('sync', M.SYNC, () => { A.regigigasSync(); if (cam) cam.kick(0.9); });
      for (let s = 1; M.SYNC + 1.9 * s < M.DARK0 - 0.3; s++) rgOnce('sy' + s, M.SYNC + 1.9 * s, () => A.regigigasBeat(3, 0.55));
      rgOnce('turn', M.ROT0, () => A.regigigasTurn());
      rgOnce('beam', M.BEAM0, () => A.regigigasBeam());
      rgOnce('rope', M.ROPE0, () => A.regigigasRope());
      rgOnce('dark', M.DARK0, () => { A.regigigasDark(); if (cam) cam.kick(0.5); });
      rgOnce('gath', M.GATH0, () => A.regigigasGather());
      [M.FEET, M.LEGS, M.TORSO, M.HEAD].forEach((tp, i) => rgOnce('part' + i, tp, () => { A.regigigasPart(i); if (cam) cam.kick(0.3 + 0.12 * i); }));
      M.ESS.forEach((tp, k) => rgOnce('es' + k, tp, () => A.regigigasEssence(k)));
      M.PAT.forEach((tp, k) => rgOnce('pt' + k, tp, () => A.regigigasPattern(k)));
      rgOnce('tie', M.TIE0, () => A.regigigasTie());
      rgOnce('pull', M.PULL0, () => A.regigigasPull());
      rgOnce('align', M.ALIGN, () => { A.regigigasAlign(); if (cam) cam.kick(0.5); });
      rgOnce('hup', M.HEADUP, () => A.regigigasHeadUp());
      M.EYE.forEach((tp, k) => rgOnce('ey' + k, tp, () => A.regigigasEye(k)));
      rgOnce('eon', M.EYESON, () => A.regigigasEyesOn());
      rgOnce('rel', M.REL, () => A.regigigasRelease());
      rgOnce('mark', M.MARK, () => A.regigigasMark());
      rgOnce('step', M.STEP, () => { A.regigigasStep(); A.regigigasWave(); if (cam) cam.kick(1.0); });
      rgOnce('start', M.FRAME - 0.05, () => A.regigigasStart());
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Regigigas, el Pokémon Colosal, te desafía!', 2.6, true); });

    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + S.body.gx * ts;
      e.y = arena.y + S.body.gy * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.cineHide = true;
      e.cineXform = null;
    }
    if (cam) {
      const goal = rxCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + RX_FIGHT[0] * ts; e.y = arena.y + RX_FIGHT[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (G.Audio && G.Audio.regigigasAir) G.Audio.regigigasAir(-1, -1, -1, 0);
  }

  /* ---- desenho ---- */
  function rxArena() {
    if (!intro || intro.dex !== REGIGIGAS || !G.RegigigasFX || !G.RegigigasFX2) return null;
    const a = arenaOf();
    return a && a.dex === REGIGIGAS ? a : null;
  }
  /** Deslocamento dos fragmentos (px do mundo): os três principais cedem ao puxão, os outros derivam um pouco. */
  function rxFragOff(i, S) {
    const p = S.pull;
    if (i === 0) return [-17 * p, 2 * p];
    if (i === 1) return [17 * p, 2 * p];
    if (i === 2) return [0, -12 * p];
    const sg = G.RegigigasFX.FRAGS[i].x < 0 ? -1 : 1;
    return [sg * 7 * p, -3 * p];
  }
  /** Pontos de amarração nas mãos/cintura (px do mundo), segundo o quadro atual do corpo. */
  function rxHands(S, arena, ts) {
    const Bd = S.body, X2 = G.RegigigasFX2, an = rxAn, info = an ? X2.bodyInfo(an, Bd.pose[0], Bd.pose[2] ? 1 : Bd.pose[1]) : null;
    const fx = arena.x + Bd.gx * ts, fy = arena.y + Bd.gy * ts, k = G.Sprites.PX * rxBase * Bd.k;
    if (!info) return [[fx - 40, fy - 90], [fx + 40, fy - 90], [fx, fy - 70]];
    const ox = fx - info.ax * k, oy = fy - info.ay * k, bw = info.x1 - info.x0 + 1, bh = info.y1 - info.y0 + 1;
    const pt = (u, v) => [ox + (info.x0 + u * bw) * k, oy + (info.y0 + v * bh) * k];
    const raised = S.t >= RX_T.PULL0 + 0.5;
    return [pt(raised ? 0.04 : 0.05, raised ? 0.16 : 0.6), pt(raised ? 0.96 : 0.95, raised ? 0.16 : 0.6), pt(0.5, 0.56)];
  }
  function drawRegigigasFloor(ctx) {
    const arena = rxArena();
    if (!arena) return;
    const FXs = G.RegigigasFX, X2 = G.RegigigasFX2, M = RX_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = rxT(), now = performance.now() / 1000;
    const S = rxS(t);
    ctx.save();
    FXs.drawScene(ctx, ax, ay, ts);
    if (FXs.sceneReady()) {
      // fragmentos distantes e fios que os prendem à plataforma
      FXs.FRAGS.forEach((F, i) => {
        const off = rxFragOff(i, S);
        FXs.drawFrag(ctx, ax, ay, ts, i, off[0], off[1], 1);
        const an = FXs.fragAnchor(ax, ay, ts, i, off[0], off[1]), ang = Math.atan2(F.y, F.x), rim = [ax + Math.cos(ang) * 10.7 * ts, ay + Math.sin(ang) * 10.7 * ts];
        X2.drawThread(ctx, rim, [an[0], an[1] + 2], 26 * (1 - 0.8 * (i < 3 ? S.pull : 0)), 0.9 * (1 - 0.6 * S.dim), now, i);
      });
      // arcos (parte de trás)
      for (let k = 0; k < 3; k++) FXs.drawArc(ctx, ax, ay, ts, k, 'back', { spin: S.spin, k: S.tilt, lit: S.arcLit[k], a: S.arcA });
      // anéis
      FXs.drawRings(ctx, ax, ay, { rot: S.rot, lit: S.lit, sw: S.sw });
      // luz do centro enquanto as cordas descem
      if (S.ropeGlow > 0.01) X2.glow(ctx, ax, ay, 2.6 * ts, [255, 240, 220], 0.6 * S.ropeGlow);
      // escuridão (os glifos, as peças e as partículas ficam acima dela)
      if (S.dim > 0.01) { ctx.fillStyle = `rgba(2,2,9,${S.dim.toFixed(3)})`; ctx.fillRect(ax - 40 * ts, ay - 36 * ts, 80 * ts, 72 * ts); }
      // glifos
      for (let k = 0; k < 3; k++) {
        const pad = FXs.PADS[k], cx = ax + pad.x * ts, cy = ay + pad.y * ts, G0 = S.glyph[k];
        const list = [];
        const n = FXs.SLOTS[k].length;
        for (let i = 0; i < n; i++) {
          const p = rxPiece(k, i, t);
          if (p && p.placed) list.push({ i, a: G0.pieceA, glow: Math.max(p.glow, G0.fa * 0.35 + 0.55 * G0.pulse) });
        }
        if (list.length && G0.pieceA > 0.01) X2.drawPlaced(ctx, cx, cy, k, ts, list);
        X2.drawGlyphFrame(ctx, cx, cy, k, ts, { a: G0.fa, ring: G0.ring, pulse: G0.pulse * G0.fa });
      }
      // marca combinada e onda final
      X2.drawMark(ctx, ax, ay, ts, S.mark, now);
      if (S.waveA > 0.01) {
        X2.drawRingCells(ctx, ax, ay, S.waveR * ts, G.Sprites.PX * 4, S.waveA, '#c8b8ff', '#ffffff');
        X2.drawRingCells(ctx, ax, ay, Math.max(0, S.waveR - 1.2) * ts, G.Sprites.PX * 2, S.waveA * 0.5, '#7fd8ff', '#e0f4ff');
      }
      // a corda de prata passa por trás do corpo (do fragmento do alto à cintura)
      if (S.tie.g > 0.01 && t < M.MARK + 1.2) rxDrawTies(ctx, S, arena, ts, now, [2]);
      // sombra do corpo
      const Bd = S.body;
      if (Bd.show) X2.drawShadow(ctx, ax + Bd.gx * ts, ay + Bd.gy * ts + 3, ts * 2.1, 0.3 * Math.min(1, Bd.reveal * 3));
    }
    ctx.restore();
  }

  function drawRegigigasAir(ctx) {
    const arena = rxArena();
    if (!arena || !G.RegigigasFX.sceneReady()) return;
    const FXs = G.RegigigasFX, X2 = G.RegigigasFX2, M = RX_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = rxT(), now = performance.now() / 1000;
    const S = rxS(t), PXs = G.Sprites.PX;
    ctx.save();
    // arcos (parte da frente)
    for (let k = 0; k < 3; k++) FXs.drawArc(ctx, ax, ay, ts, k, 'front', { spin: S.spin, k: S.tilt, lit: S.arcLit[k], a: S.arcAf });
    X2.drawMotes(ctx, ax, ay, ts, { a: 0.7 * (1 - S.dim * 0.8), dens: 1, now });
    if (!intro.done || t < M.END + 3) {
      // peças em voo
      for (let k = 0; k < 3; k++) {
        const n = FXs.SLOTS[k].length;
        for (let i = 0; i < n; i++) {
          const p = rxPiece(k, i, t);
          if (!p || p.placed) continue;
          const x = ax + p.x * ts, y = ay + p.y * ts;
          // rastro curto
          for (let q = 1; q <= 3; q++) { const pq = rxPiece(k, i, t - 0.04 * q); if (pq && !pq.placed) FXs.drawPiece(ctx, k, pq.v, ax + pq.x * ts, ay + pq.y * ts, p.a * 0.22 / q, 0.8, 1); }
          X2.glow(ctx, x, y, 0.8 * ts, FXs.COL[k].rgb, 0.3 * p.a);
          FXs.drawPiece(ctx, k, p.v, x, y, p.a, 0.4, 1);
        }
      }
      // feixes dos arcos ao piso
      for (let k = 0; k < 3; k++) {
        const bm = S.beams[k];
        if (bm.a <= 0.01) continue;
        const ap = FXs.arcPoint(k, S.spin, 0.5, S.tilt), ang = Math.atan2(ap.y, ap.x), rr = RX_RMID[k];
        const x0 = ax + ap.x * ts * 0.94, y0 = ay + ap.y * ts * 0.94, x1 = ax + Math.cos(ang) * rr * ts, y1 = ay + Math.sin(ang) * rr * ts;
        X2.drawBeam(ctx, x0, y0, x1, y1, { kind: k, a: bm.a, grow: bm.grow, now });
      }
      // as três cordas trançadas em volta do centro, descendo ao piso
      for (let k = 0; k < 3; k++) {
        const rp = S.ropes[k];
        if (rp.head <= 0.002 || rp.tail >= 0.999) continue;
        const ap = FXs.arcPoint(k, rxSpin(M.BEAM0 + 0.25 * k), 0.5, rxTilt(M.BEAM0 + 0.25 * k)), th0 = Math.atan2(ap.y, ap.x);
        const pts = X2.spiralPts(ax, ay, RX_RMID[k], th0, k === 1 ? -1 : 1, 1.3, rp.head, Math.min(rp.head - 0.002, rp.tail), ts);
        X2.drawStrand(ctx, pts, { kind: k, a: 1, w: 5, tw: Math.floor(now * 6), head: rp.head < 0.999 ? 0.98 : null });
      }
      // glifos viram quadradinhos puxados ao centro
      if (S.gatherE > 0 && t < M.TORSO + 2) {
        const info = rxAn ? X2.bodyInfo(rxAn, 'Attack', 7) : null, hTiles = info ? (info.y1 - info.y0) * PXs * rxBase * S.body.k / ts : 4;
        const tgt = [0, S.body.gy - 0.15 * hTiles - S.body.reveal * hTiles * 0.8];
        X2.drawGather(ctx, ax, ay, ts, S.gatherE, tgt, 1 - rxSm((t - M.HEAD - 1.0) / 1.2));
      }
      // cordas amarradas aos braços e aos fragmentos
      if (S.tie.g > 0.01 && t < M.MARK + 1.2) rxDrawTies(ctx, S, arena, ts, now, [0, 1]);
      // faíscas
      X2.drawSparks(ctx, ax, ay, { age: t - M.SYNC, life: 1.4, n: 70, v: 150, g: 0, flat: 0.5, seed: 31, col: '#c8b8ff', col2: '#ffffff' });
      X2.drawSparks(ctx, ax, ay + S.body.gy * ts, { age: t - M.STEP, life: 1.4, n: 80, v: 200, g: 120, flat: 0.34, seed: 32, col: '#ffffff', col2: '#ffcf80' });
      if (t > M.DARK0 - 0.3 && t < M.DARK0 + 0.6) X2.glow(ctx, ax, ay, 8 * ts, [255, 250, 235], 0.8 * rxBump(t, M.DARK0, 0.18));
    }
    ctx.restore();
  }

  /** As três cordas ligam as mãos/cintura aos fragmentos (ocre, azul, prata). */
  function rxDrawTies(ctx, S, arena, ts, now, ks) {
    const FXs = G.RegigigasFX, X2 = G.RegigigasFX2, T = S.tie, hands = rxHands(S, arena, ts);
    // ordem: ocre (esquerda), azul (direita), prata (topo → cintura)
    for (const k of ks) {
      const off = rxFragOff(k, S), A = FXs.fragAnchor(arena.x, arena.y, ts, k, off[0], off[1]), H = hands[k];
      const dist = Math.hypot(A[0] - H[0], A[1] - H[1]), sag = dist * (0.22 * (1 - T.pull) + 0.015) * (k === 2 ? 0.6 : 1);
      let pts = X2.cordPts([A[0], A[1] + 4], H, sag, 40);
      // cresce da mão até o fragmento e, ao soltar, se recolhe para a mão
      const head = T.g, tail = T.rel;
      const n = pts.length;
      pts = pts.slice(Math.floor(tail * (n - 1)), Math.max(Math.floor(tail * (n - 1)) + 2, Math.ceil(head * (n - 1)) + 1));
      pts = pts.slice().reverse();
      if (pts.length < 2) continue;
      const tens = 0.3 + 0.7 * T.pull;
      X2.drawStrand(ctx, pts, { kind: k, a: 1, w: 5, tw: Math.floor(now * 5), head: T.g < 0.999 ? 0.97 : null });
      // espiral enrolada no braço
      if (T.g > 0.5 && T.rel < 0.7) {
        const coil = [];
        for (let i = 0; i <= 30; i++) { const s = i / 30, a = s * TAU * 3; coil.push([H[0] + Math.cos(a) * 7 * G.Sprites.PX, H[1] + Math.sin(a) * 2.4 * G.Sprites.PX + (s - 0.5) * 14 * G.Sprites.PX * (k === 2 ? 0.2 : 1)]); }
        X2.drawStrand(ctx, coil, { kind: k, a: (1 - T.rel) * Math.min(1, (T.g - 0.5) * 3), w: 2, tw: 1 });
        X2.glow(ctx, H[0], H[1], 2.6 * ts * tens, FXs.COL[k].rgb, 0.4 * (1 - T.rel));
      }
      // da mão ao piso quando soltas (marca que fica)
      if (T.floor > 0.01) {
        const fx = arena.x + S.body.gx * ts, fy = arena.y + S.body.gy * ts;
        const down = X2.cordPts(H, [fx, fy], -20, 20);
        X2.drawStrand(ctx, down.slice(0, Math.max(2, Math.round(down.length * T.floor))), { kind: k, a: 1 - T.floor * 0.6, w: 2, tw: 0 });
      }
    }
  }

  function drawRegigigasOverlay(ctx, w, h) {
    if (!intro || intro.dex !== REGIGIGAS || !G.RegigigasFX2) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = rxS(rxT());
    G.RegigigasFX2.drawGrade(ctx, w, h, { cold: S.cold, vign: S.vign, flash: intro.done ? 0 : S.flash, flashCol: S.flashCol });
  }

  /** Pilares de cobertura e o corpo do Regigigas durante a entrada, ordenados por y. */
  function regigigasDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'regigigas' || !G.RegigigasFX || !G.RegigigasFX2) return [];
    if (a._rxDraw) return a._rxDraw;
    const ts = tile(), X2 = G.RegigigasFX2, FXs = G.RegigigasFX;
    const live = () => !!(intro && intro.dex === REGIGIGAS) && FXs.sceneReady();
    const out = [];
    RX_PILLARS.forEach((p, i) => out.push({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) {
        if (!live()) return;
        const S = rxS(rxT()), mat = FXs.PIL_MAT[i];
        FXs.drawPillar(ctx, i, a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2, 0.35 * Math.min(1.4, S.lit[mat]) * (1 - S.dim), S.dim / 0.84);
      }
    }));
    out.push({
      get y() { return live() ? a.y + rxS(rxT()).body.gy * ts + 10 : -1e9; },
      draw(ctx) {
        if (!live() || intro.done) return;
        const S = rxS(rxT()), B = S.body;
        if (!B.show || !rxAn) return;
        const fx = a.x + B.gx * ts, fy = a.y + B.gy * ts;
        if (!G.Camera.sees(fx, fy, 360)) return;
        const [name, frame, loop] = B.pose;
        const fr = loop ? Math.floor(((S.t - RX_T.HEADUP) * 60 * 0.18) % 6) + 1 : frame;
        X2.drawBody(ctx, fx, fy, { an: rxAn, name, frame: name === 'Idle' && loop ? (S.t >= RX_T.STEP + 0.9 ? 0 : fr) : frame, scale: rxBase * B.k, reveal: B.reveal, sil: B.sil, zr: B.zr * (1 - B.real), zi: B.zi * (1 - B.real), zs: B.zs * (1 - B.real),
          pr: B.pr, pb: B.pb, ps: B.ps, real: B.real, eye: B.eye, flash: B.flash, aura: 0.45 * B.sil, now: performance.now() / 1000 });
      }
    });
    a._rxDraw = out;
    return out;
  }

  /* ====================== GIRATINA ======================
   * "O Avesso do Mundo" no Círculo do Avesso: a arena não é destruída, é virada do avesso. A sombra do jogador se move sozinha, as
   * nuvens param, uma onda escura passa pelo piso e ele vira um espelho negro que reflete o céu e as ruínas fora do lugar.
   * As linhas do piso se abrem em camadas e uma cópia invertida da arena sobe, deixando duas arenas sobrepostas (a câmera
   * pende um pouco). Na cópia surge uma silhueta (seis formas alongadas, dois pontos vermelhos) que cresce como se viesse por
   * trás do vidro, uma costura se abre e ela atravessa a fronteira de cima para baixo, tira a tira, soltando estilhaços.
   * Giratina paira imóvel sobre o centro, uma pulsação roxa e as marcas vermelhas acendem da cabeça às pontas, os olhos
   * clareiam e as ruínas giram. Inclina a cabeça (a sombra no chão, um instante antes), abre as asas, uma onda escura apaga o
   * espelho de uma vez, as nuvens voltam e ele desce até perto do chão. A sombra do jogador anda sozinha por um instante e se
   * encaixa. Tudo sai de intro.t (debugSeek funciona). */
  const GIRATINA = 487;
  const GT_T = {
    SH0: 3.2, SH1: 6.0, CL0: 4.4, CL1: 7.2, W0: 8.0, W1: 12.0, OP0: 12.8, OP1: 19.0, LF0: 14.0, LF1: 19.4, SW0: 16.8, SW1: 18.6,
    TL0: 14.0, TL1: 21.0, BL0: 20.6, BL1: 24.0, AP0: 21.5, AP1: 28.4, EY0: 24.0, RP0: 24.5, SM0: 27.8, CR0: 28.4, CR1: 32.4,
    CF0: 32.0, CF1: 35.0, PR0: 32.6, PU0: 33.6, MK0: 35.0, MK1: 37.6, EF: 37.8, SP0: 37.8, TH: 39.6, WG: 41.4, W20: 41.6, W21: 42.8,
    DS0: 41.8, FRAME: 43.8, SNAP: 45.2, END: 46.2
  };
  const GT_PILLARS = [[3, -7], [-4, -7], [3, 6], [-4, 6]];
  const GT_B = [0, -0.9];             // pés na luta
  const GT_P = [0, 3.4];              // jogador
  const GT_H0 = 2.4;                  // altura do pairar (tiles)
  const GT_L = 8.6;                   // quanto a cópia sobe (tiles)
  const GT_BIG = 1.38;                // o corpo é maior na entrada e volta ao tamanho normal ao descer
  const GT_SPIN_K = 0.24;             // velocidade máxima de giro das ruínas (rad/s)
  function giratinaPillars() { return GT_PILLARS; }

  function gtT() {
    if (!intro || intro.dex !== GIRATINA) return GT_T.END + 6;
    if (!intro.done) return intro.t;
    return GT_T.END + (performance.now() / 1000 - (intro.doneAt || 0));
  }
  let gtCache = null, gtAn = null, gtBase = 1, gtDim = null, gtTab = null, gtShards = null;
  function gtAnim(e) {
    const sh = !!(e && e.anim && e.anim.shiny), fm = e && e.anim ? e.anim.form : '';
    if (e && e.anim && e.anim.scale && !intro.gtBaseSet) { gtBase = e.anim.scale; intro.gtBaseSet = true; gtDim = null; }
    if (!gtAn || gtAn.shiny !== sh) gtAn = { dex: GIRATINA, shiny: sh, form: fm };
    return gtAn;
  }
  const gtSm = u => mewSmooth(u);
  const gtSm5 = u => { u = G.U.clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
  const gtBump = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));

  /** Velocidade das nuvens (1 = normal): param, ficam imóveis e voltam depois da onda final. */
  const gtCloudV = t => 1 - gtSm((t - GT_T.CL0) / (GT_T.CL1 - GT_T.CL0)) + gtSm((t - GT_T.W20 - 0.9) / 2.2);
  const gtSpinV = t => (t < GT_T.W20 ? 0.012 : 0) + GT_SPIN_K * gtSm((t - GT_T.SP0) / 1.6) * (1 - gtSm((t - GT_T.W20) / 0.5));
  /** Integrais em tabela de 1/30 s (para o giro e as nuvens serem função pura de t). */
  function gtIntegrals() {
    if (gtTab) return gtTab;
    const n = Math.ceil((GT_T.END + 14) * 30), cl = new Float32Array(n + 1), sp = new Float32Array(n + 1);
    for (let i = 1; i <= n; i++) { cl[i] = cl[i - 1] + gtCloudV(i / 30) / 30; sp[i] = sp[i - 1] + gtSpinV(i / 30) / 30; }
    gtTab = { cl, sp };
    return gtTab;
  }
  function gtInt(arr, t) {
    const x = Math.max(0, t) * 30, i = Math.min(arr.length - 2, Math.floor(x));
    return lerp(arr[i], arr[i + 1], x - i);
  }
  const GT_CLOUD_DIR = [1, -1, 1, -1], GT_CLOUD_SPD = [0.5, 0.9, 0.7, 0.45];

  /** Quadro do corpo: Idle até a cabeça inclinar; asas abertas depois. */
  function gtPose(t) {
    const M = GT_T;
    if (t >= M.WG + 0.22) return ['Attack', 2];
    if (t >= M.WG) return ['Attack', 1];
    if (t >= M.TH + 0.5) return ['Attack', 5];
    if (t >= M.TH + 0.25) return ['Attack', 4];
    if (t >= M.TH) return ['Attack', 3];
    return ['Idle', Math.floor(t / 1.3) & 1];
  }

  /** Estado puro de t. */
  function gtS(t) {
    const done = !!(intro && intro.done);
    if (gtCache && gtCache.t === t && gtCache.done === done) return gtCache;
    const M = GT_T, sm = gtSm, bump = gtBump, cl = G.U.clamp;
    const S = { t, done };
    const I = gtIntegrals();
    S.cloud = [0, 1, 2, 3].map(k => GT_CLOUD_DIR[k] * GT_CLOUD_SPD[k] * gtInt(I.cl, t));
    S.cloudSpeed = gtCloudV(t);
    S.spin = gtInt(I.sp, t);
    // ---- ondas e espelho
    const w1 = sm((t - M.W0) / (M.W1 - M.W0));
    S.wave1 = { r: w1 * 12.8, a: t >= M.W0 && t < M.W1 + 0.5 ? 1 - sm((t - M.W1 + 0.3) / 0.8) : 0 };
    const w2 = sm((t - M.W20) / (M.W21 - M.W20));
    S.wave2 = { r: w2 * 14, a: t >= M.W20 && t < M.W21 + 0.4 ? 1 : 0 };
    if (t < M.W0) S.mir = { r0: 0, r1: 0, a: 0 };
    else if (t < M.W20) S.mir = { r0: 0, r1: Math.min(11.2, S.wave1.r), a: 1 };
    else S.mir = { r0: S.wave2.r, r1: 11.2, a: S.wave2.r < 11.2 ? 1 : 0 };
    S.mirA = 0.6 * (t < M.W20 ? 1 : 1);
    // ---- linhas do piso
    S.open = sm((t - M.OP0) / (M.OP1 - M.OP0)) * (1 - sm((t - M.W20 - 0.4) / 0.9));
    S.pulse = 0.9 * bump(t, M.W0 + 0.35, 0.3) + 0.5 * bump(t, M.W0 + 1.5, 0.3) + 0.9 * bump(t, M.CR0 + 1.7, 0.3) + 0.8 * bump(t, M.PU0 + 1.1, 0.5) +
      0.8 * bump(t, M.EF, 0.25) + 0.9 * bump(t, M.W20 + 0.1, 0.3);
    // ---- cópia elevada
    S.copy = { lift: GT_L * sm((t - M.LF0) / (M.LF1 - M.LF0)), a: 0.66 * sm((t - M.LF0) / 1.8) * (1 - sm((t - M.CF0) / (M.CF1 - M.CF0))) };
    S.tilt = sm((t - M.TL0) / 3.0) * (1 - sm((t - M.TL1) / 2.5));
    // ---- céu
    S.skyDim = 0.1 * sm((t - M.W0) / 3) * (1 - sm((t - M.W20) / 1.5)) + 0.05 * bump(t, M.CR0 + 1.5, 0.8);
    // ---- silhueta, travessia e corpo
    S.blades = { a: sm((t - M.BL0) / 1.0) * (1 - sm((t - M.AP0 - 3.2) / 1.4)), open: sm((t - M.BL0) / (M.BL1 - M.BL0)) };
    S.silA = sm((t - M.AP0 - 1.2) / 1.8);
    S.scale = t < M.AP1 ? lerp(0.24, 1.0, gtSm5((t - M.AP0) / (M.AP1 - M.AP0))) : 1;
    if (t < M.AP0) S.scale = 0.24;
    S.cross = gtSm5((t - M.CR0) / (M.CR1 - M.CR0));
    S.real = t >= M.CR1 ? 1 : 0;
    S.show = t >= M.BL0 - 0.2;
    S.lift = t < M.CR1 ? GT_H0 : GT_H0 * (1 - Math.pow(1 - cl((t - M.DS0) / (M.END - M.DS0), 0, 1), 2.2) * (t >= M.DS0 ? 1 : 0));
    if (t < M.DS0) S.lift = GT_H0;
    S.big = 1 + (GT_BIG - 1) * (1 - gtSm((t - M.DS0) / (M.END - M.DS0)) * (t >= M.DS0 ? 1 : 0));
    S.pose = gtPose(t);
    S.poseLead = gtPose(t + 0.32);
    S.seam = { a: sm((t - M.SM0) / 0.5) * (1 - sm((t - M.CR1 + 0.2) / 0.9)), len: sm((t - M.SM0) / 0.9) };
    S.ripple = sm((t - M.RP0) / 1.5) * (1 - sm((t - M.CR1 + 0.4) / 0.8));
    // ---- marcas, olhos, pulsação
    S.lit = [];
    for (let i = 0; i < G.GiratinaFX2.REDB; i++) {
      const t0 = M.MK0 + i * 0.28;
      S.lit.push(t < t0 ? 0 : sm((t - t0) / 0.35) * (0.5 + 0.7 * bump(t, t0 + 0.3, 0.3)) * (1 - sm((t - M.FRAME - 0.4) / 1.0)));
    }
    S.eye = { a: sm((t - M.EY0) / 0.35) * (1 - 0.35 * Math.max(0, Math.sin(t * 5.1)) * (t < M.CR0 ? 1 : 0)) * (1 - sm((t - M.FRAME - 0.4) / 1.0)),
      flare: 0.95 * bump(t, M.EF + 0.05, 0.2) + 0.4 * bump(t, M.WG + 0.1, 0.3) + 0.3 * bump(t, M.CR0 + 1.7, 0.25) };
    S.pulseBody = { a: bump(t, M.PU0 + 0.9, 0.7), u: sm((t - M.PU0) / 1.8) };
    // ---- sombra do jogador (independente, fora do lugar) e a de Giratina
    const sh = sm((t - M.SH0) / (M.SH1 - M.SH0)), lead = sm((t - (M.SH0 + 1.4)) / 0.35), snap = sm((t - M.SNAP) / 0.35);
    let ang = 2.8 + 0.06 * Math.sin(t * 0.9), len = 0.95 * sh * (1 - 0.35 * sm((t - M.SH1) / 1.2));
    let ox = -(14 * lead + 4 * sh), oy = -(5 * lead + 2 * sh);
    // a onda passa pelo jogador e a sombra gira para o centro
    const turn = sm((t - (M.W0 + 1.2)) / 0.5) * (1 - sm((t - (M.W0 + 3.4)) / 1.2));
    ang -= turn * 1.3;
    // sempre um pouco fora do lugar; ao fim ela "volta a andar" e encaixa
    const wander = sm((t - M.FRAME) / 0.5) * (1 - snap);
    ang += wander * (3.4 + 0.6 * Math.sin((t - M.FRAME) * 5));
    ox += wander * 18 * Math.sin((t - M.FRAME) * 4.2); oy += wander * -4;
    S.pshadow = { ang, len: len * (1 - snap), ox: ox * (1 - snap), oy: oy * (1 - snap), a: 0.42 };
    S.bshadow = { a: 0.72 * sm((t - M.CR1 + 0.4) / 1.2) };
    // ---- gradação e clarões
    S.vign = 0.18 + 0.14 * sm((t - M.W0) / 4) * (1 - sm((t - M.W20) / 1.4)) + 0.1 * sm((t - M.AP0) / 4) * (1 - sm((t - M.PU0) / 3));
    S.cold = 0.05 * sm(t / 4) + 0.06 * sm((t - M.W0) / 3) * (1 - sm((t - M.W20) / 1.5));
    S.flash = Math.min(1, 0.22 * bump(t, M.W0 + 0.1, 0.2) + 0.6 * bump(t, M.CR0 + 1.7, 0.16) + 0.4 * bump(t, M.EF, 0.14) + 0.3 * bump(t, M.W20 + 0.1, 0.16) + 0.18 * bump(t, M.SW1, 0.12));
    S.flashCol = t > M.EF - 0.3 && t < M.EF + 0.5 ? '#7a1626' : t > M.CR0 + 1 && t < M.CR0 + 2.4 ? '#8a6ac0' : '#4a2a6a';
    // ---- som
    const quiet = 1 - 0.9 * sm((t - M.CL0) / 1.5) * (1 - sm((t - M.W0 - 0.3) / 0.6));
    const fin = 1 - sm((t - M.FRAME - 0.3) / 0.5);
    S.air = {
      mu: 0.0072 * sm(t / 3) * quiet * fin * (1 - 0.7 * sm((t - M.W20) / 1.5)),
      sw: 0.0036 * sm((t - M.W0) / 3) * (1 - sm((t - M.W20) / 1.2)) * fin * (0.6 + 0.9 * sm((t - M.AP0) / 5)),
      dr: 0.0052 * sm((t - M.LF0) / 4) * fin * (0.6 + 0.8 * sm((t - M.PR0) / 2)),
      pitch: sm((t - M.AP0) / (M.CR0 - M.AP0)) * (t < M.CR0 + 0.5 ? 1 : 0)
    };
    gtCache = S;
    return S;
  }

  const GT_CAM = [
    [0, 0, -1.2, 0.92], [3.0, 0, -1.0, 0.95], [7.5, 0, 0.3, 1.02], [10.0, 0, 0.6, 0.98], [13.5, 0, -1.5, 0.9], [16.0, 0, -4.0, 0.76],
    [20.0, 0, -5.4, 0.7], [24.0, 0, -5.8, 0.72], [28.0, 0, -5.6, 0.78], [30.5, 0, -5.4, 0.84], [33.0, 0, -4.0, 0.95], [35.5, 0, -3.6, 1.05],
    [38.5, 0, -3.4, 1.15], [40.5, 0, -2.8, 1.1], [42.5, 0, -2.0, 1.0], [44.5, 0, -0.8, 0.96], [46.2, 0, 0.8, 1.0]
  ];
  function gtCam(t, arena) {
    const ts = tile();
    let i = 0;
    while (i < GT_CAM.length - 2 && t >= GT_CAM[i + 1][0]) i++;
    const a = GT_CAM[i], b = GT_CAM[i + 1];
    const u = mewSmooth((t - a[0]) / Math.max(0.01, b[0] - a[0]));
    const S = gtS(t);
    return { x: arena.x + (lerp(a[1], b[1], u) + 0.9 * Math.sin(S.tilt * Math.PI) * 0.0) * ts, y: arena.y + lerp(a[2], b[2], u) * ts, z: lerp(a[3], b[3], u), k: 1.7 };
  }

  function updateGiratinaIntro(dt, arena) {
    const M = GT_T;
    intro.mark = M;
    const t = intro.t, ts = tile();
    const pl = G.Game && G.Game.player;
    if (pl) {
      pl.cineDir = 4;
      pl.cineAnim = 'Idle';
      pl.cineNoShadow = true;
      pl.x = arena.x + GT_P[0] * ts;
      pl.y = arena.y + GT_P[1] * ts;
      pl.svx = 0;
      pl.svy = 0;
    }
    const A = G.Audio, cam = G.Camera, e = bossEnt();
    gtAnim(e);
    const S = gtS(t);
    if (A && A.giratinaAir) {
      if (t >= M.FRAME + 1.6) A.giratinaAir(-1, -1, -1, 0);
      else A.giratinaAir(S.air.mu, S.air.sw, S.air.dr, S.air.pitch);
    }
    if (A && A.giratinaShadow) {
      const o = rgOnce, K = (v, f) => { if (cam) cam.kick(v); if (f) f(); };
      o('sh0', M.SH0, () => A.giratinaShadow(0));
      o('sh1', M.SH0 + 1.4, () => A.giratinaShadow(1));
      o('cl', M.CL0 + 0.6, () => A.giratinaClouds());
      o('w0', M.W0, () => { A.giratinaWave(); K(0.25); });
      o('mir', M.W0 + 1.0, () => A.giratinaMirror(0));
      o('mir2', M.W0 + 2.6, () => A.giratinaMirror(1));
      o('mir3', M.W0 + 3.9, () => A.giratinaMirror(2));
      for (let i = 0; i < 3; i++) o('op' + i, M.OP0 + 0.4 + i * 1.5, () => A.giratinaOpen(i));
      o('lf', M.LF0, () => A.giratinaLift());
      o('lf2', M.LF1 - 1.6, () => A.giratinaLift2());
      o('sw0', M.SW0, () => A.giratinaSwap(0));
      o('sw1', M.SW1, () => A.giratinaSwap(1));
      o('bl', M.BL0, () => A.giratinaBlades());
      o('ey', M.EY0, () => A.giratinaEyeOn());
      for (let i = 0; i < 4; i++) o('rp' + i, M.RP0 + i * 0.9, () => A.giratinaRipple(i));
      o('sm', M.SM0, () => A.giratinaSeam());
      o('rise', M.CR0 - 0.9, () => A.giratinaRise());
      o('cr', M.CR0 + 1.7, () => { A.giratinaCross(); K(1.0); });
      for (let i = 0; i < 9; i++) o('fr' + i, M.CR0 + 1.0 + i * 0.35, () => A.giratinaFrag(i));
      o('pr', M.PR0, () => A.giratinaSettle());
      o('pu', M.PU0, () => A.giratinaPulse());
      for (let i = 0; i < 9; i++) o('mk' + i, M.MK0 + i * 0.28, () => A.giratinaMark(i));
      o('ef', M.EF, () => { A.giratinaEyeFlash(); K(0.5); });
      o('sp', M.SP0, () => A.giratinaSpin());
      o('th0', M.TH - 0.32, () => A.giratinaShadow(2));
      o('th', M.TH, () => A.giratinaHead());
      o('wg', M.WG, () => { A.giratinaWings(); K(0.7); });
      o('w2', M.W20, () => { A.giratinaWave2(); K(0.6); });
      o('ds', M.DS0 + 0.4, () => A.giratinaDescend());
      o('sh2', M.FRAME, () => A.giratinaShadow(3));
      o('snap', M.SNAP, () => A.giratinaSnap());
      o('start', M.FRAME - 0.05, () => A.giratinaStart());
    }
    if (t >= M.FRAME) rgOnce('say', M.FRAME, () => { if (G.Spawner) G.Spawner.say('¡Giratina, el Pokémon Rebelde, te desafía!', 2.6, true); });

    if (e) {
      e.cineOwnAnim = true;
      e.riftCine = true;
      e.flying = false;
      e.touchCd = 0.6;
      e.x = arena.x + GT_B[0] * ts;
      e.y = arena.y + GT_B[1] * ts;
      e.jumpLift = 0;
      e.anim.dir = 0;
      e.cineHide = true;
      e.cineXform = null;
    }
    if (cam) {
      const goal = gtCam(t, arena);
      if (intro.cx == null || intro.seeked) {
        intro.cx = goal.x; intro.cy = goal.y; intro.cz = goal.z;
        intro.seeked = false;
      } else {
        intro.cx = G.U.damp(intro.cx, goal.x, goal.k, dt);
        intro.cy = G.U.damp(intro.cy, goal.y, goal.k, dt);
        intro.cz = G.U.damp(intro.cz, goal.z, goal.k, dt);
      }
      cam.x = intro.cx;
      cam.y = intro.cy;
      if (cam.setZoom) cam.setZoom(intro.cz);
    }
    if (t < M.END) return;
    intro.done = true;
    G.Grace.start();
    intro.doneAt = performance.now() / 1000;
    arena.cine = null;
    if (e) {
      e.cineHide = false; e.cineXform = null; e.cineOwnAnim = false; e.riftCine = false; e.flying = false; e.jumpLift = 0;
      e.x = arena.x + GT_B[0] * ts; e.y = arena.y + GT_B[1] * ts;
      e.anim.once = false; e.anim.loop('Idle', 1); e.anim.dir = 0;
    }
    if (pl) { pl.cineAnim = null; pl.cineDir = null; pl.cineNoShadow = false; }
    if (cam && cam.setZoom) cam.setZoom(1);
    if (G.Audio && G.Audio.giratinaAir) G.Audio.giratinaAir(-1, -1, -1, 0);
  }

  /* ---- desenho ---- */
  function gtArena() {
    if (!intro || intro.dex !== GIRATINA || !G.GiratinaFX || !G.GiratinaFX2) return null;
    const a = arenaOf();
    return a && a.dex === GIRATINA ? a : null;
  }
  /** Medidas do corpo (px) no quadro Idle: quanto sobe e desce da âncora. */
  function gtDims() {
    if (gtDim) return gtDim;
    const k = G.Sprites.PX * gtBase, info = gtAn ? G.GiratinaFX2.bodyInfo(gtAn, 'Idle', 0, 0) : null;
    if (!info) return { top: 36 * k, bot: 7 * k, bw: 55 * k, ok: false };
    gtDim = { top: (info.ay - info.y0) * k, bot: (info.y1 - info.ay) * k, bw: info.bw * k, ok: true };
    return gtDim;
  }
  /** Onde está o corpo (px do mundo) e as medidas de escala/fronteira. */
  function gtBody(S, arena, ts) {
    const D0 = gtDims(), ax = arena.x, ay = arena.y;
    const D = { top: D0.top * GT_BIG, bot: D0.bot * GT_BIG, bw: D0.bw * GT_BIG, ok: D0.ok };
    const yHover = ay + GT_B[1] * ts - GT_H0 * ts;
    const plane = yHover - D.top - 0.55 * ts;
    const yStart = plane - 0.35 * ts - D.bot;
    let y;
    if (S.t < GT_T.CR1) y = lerp(yStart, yHover, S.cross);
    else y = ay + GT_B[1] * ts - S.lift * ts + (S.t < GT_T.DS0 ? Math.sin(performance.now() / 1000 * 1.3) * 0.06 * ts : 0);
    return { x: ax + GT_B[0] * ts, y, plane, yStart, yHover, D, k: gtBase * S.scale * S.big };
  }
  /** Cada ruína no instante t: plano (tiles), elevação (tiles), de cabeça para baixo?, opacidade. */
  function gtRuin(f, S, now) {
    const M = GT_T, FXs = G.GiratinaFX, t = S.t;
    let x = f.x, y = f.y, el = f.el, inv = f.inv, a = 1;
    if (f.grp === 1) { const th = f.th + S.spin; x = Math.cos(th) * FXs.ORB_RX; y = Math.sin(th) * FXs.ORB_RY; }
    else { const sw = 0.35 * gtBump(t, (M.SP0 + M.W20) / 2, 1.6); x += Math.cos(now * 0.6 + f.ph) * (0.1 + sw); y += Math.sin(now * 0.6 + f.ph) * (0.06 + sw * 0.6); }
    const amp = 1.2 + 1.6 * FXs.hash(f.i, 5, 1200);
    el += amp * gtSm((t - M.LF0) / (M.LF1 - M.LF0)) * (1 - gtSm((t - M.CF0 - 0.5) / 2.2));
    el += 0.12 * Math.sin(now * 0.8 + f.ph);
    if (f.swap) {
      if (t >= M.SW1) inv = true;
      if (t >= M.SW0 && t < M.SW1) a = 0;
      else if (t >= M.SW1 && t < M.SW1 + 0.5) a = (Math.floor(t * 30) & 1) ? 0.4 : 1;
      else if (t >= M.SW0 - 0.4 && t < M.SW0) a = (Math.floor(t * 30) & 1) ? 0.3 : 1;
    }
    return { x, y, el, inv, a };
  }
  function drawGiratinaFloor(ctx) {
    const arena = gtArena();
    if (!arena) return;
    const FXs = G.GiratinaFX, X2 = G.GiratinaFX2, M = GT_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = gtT(), now = performance.now() / 1000;
    const S = gtS(t), PXs = G.Sprites.PX;
    if (!FXs.sceneReady()) { ctx.fillStyle = '#07040e'; ctx.fillRect(ax - 34 * ts, ay - 30 * ts, 68 * ts, 60 * ts); return; }
    ctx.save();
    FXs.drawSky(ctx, ax, ay, ts, { cloud: S.cloud, shear: S.tilt * 8, dim: S.skyDim });
    FXs.drawPlat(ctx, ax, ay, ts);
    // sombras das vigas e colunas que pairam sobre a plataforma
    for (const f of FXs.FRAGS) {
      if (f.grp !== 0) continue;
      const R = gtRuin(f, S, now), T = FXs.sprOf(f.k);
      if (!T || R.a < 0.05) continue;
      ctx.save(); ctx.globalAlpha = 0.2 * R.a * (1 - Math.min(0.6, R.el * 0.07)); ctx.fillStyle = '#02010a';
      ctx.beginPath(); ctx.ellipse(ax + R.x * ts, ay + R.y * ts + 3, T.W * PXs * f.sc * 0.36, T.W * PXs * f.sc * 0.1, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    X2.drawLines(ctx, ax, ay, ts, { a: 1, open: S.open, pulse: S.pulse, now });
    // ---- espelho: reflexo do céu, das ruínas e das colunas, fora do lugar
    if (S.mir.a > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ax, ay, S.mir.r1 * ts, 0, TAU);
      if (S.mir.r0 > 0.05) { ctx.moveTo(ax + S.mir.r0 * ts, ay); ctx.arc(ax, ay, S.mir.r0 * ts, 0, TAU, true); }
      ctx.clip('evenodd');
      X2.drawReflSky(ctx, ax, ay, ts, 10.8 * ts, S.mirA * S.mir.a, { cloud: S.cloud, now, shear: -S.tilt * 5 });
      ctx.globalAlpha = 1;
      // colunas de cobertura (mesmas posições invertidas e deslocadas 1,1 tile)
      GT_PILLARS.forEach((p, i) => {
        const fx = ax + (-(p[0] + 0.5) + 1.1) * ts, fy = ay + ((p[1] + 1.5) * 0.92 + 0.5) * ts;
        FXs.drawSprite(ctx, i < 2 ? 'pillar0' : 'pillar1', fx, fy, { refl: true, a: 0.55 * S.mir.a });
      });
      // ruínas: a de cima aparece embaixo, a da esquerda surge à direita
      for (const f of FXs.FRAGS) {
        const R = gtRuin(f, S, now);
        if (R.a < 0.05) continue;
        const rx = ax + (-0.64 * R.x + 0.9) * ts, ry = ay + (0.62 * R.y + 0.3 + 0.8 * R.el) * ts;
        FXs.drawSprite(ctx, f.k, rx, ry, { refl: true, a: 0.5 * S.mir.a * R.a, sc: f.sc * 0.8 });
      }
      // reflexo do corpo que paira
      if (S.show && gtAn && t >= M.CR1 - 0.4 && t < M.W20 + 0.9) {
        const B = gtBody(S, arena, ts), fy = ay + GT_B[1] * ts, dyl = fy - B.y;
        X2.drawBodyRefl(ctx, B.x, fy + dyl * 0.95, { an: gtAn, name: S.pose[0], frame: S.pose[1], dir: 0, scale: gtBase * S.big, a: 0.28 * S.mir.a * gtSm((t - M.CR1 + 0.4) / 1.0) });
      }
      ctx.restore();
    }
    if (S.wave1.a > 0.01) X2.drawWave(ctx, ax, ay, S.wave1.r * ts, S.wave1.a, now, 5);
    if (S.wave2.a > 0.01) X2.drawWave(ctx, ax, ay, S.wave2.r * ts, S.wave2.a, now, 6);
    // ---- sombras no chão: a do jogador (independente) e a de Giratina (alinhada com ele)
    const pl = G.Game && G.Game.player;
    if (pl && pl.anim && !intro.done) {
      const P = S.pshadow;
      X2.drawPlayerShadow(ctx, pl, pl.x, pl.y, { a: P.a, ang: P.ang, len: P.len, ox: P.ox, oy: P.oy });
    }
    if (S.bshadow.a > 0.01 && S.show && gtAn && !intro.done) {
      const B = gtBody(S, arena, ts), P2 = S.poseLead;
      X2.drawBodyShadow(ctx, B.x, ay + GT_B[1] * ts + 6, { an: gtAn, name: P2[0], frame: P2[1], dir: 0, scale: gtBase * S.big, a: S.bshadow.a, sq: 0.3 });
    }
    // ---- cópia elevada (a arena do avesso) e a silhueta atrás do vidro
    if (S.copy.a > 0.01) {
      const lift = S.copy.lift * ts;
      FXs.drawCopy(ctx, ax, ay, ts, lift, S.copy.a);
      ctx.save();
      ctx.translate(0, 2 * ay - lift);
      ctx.scale(1, -1);
      X2.drawLines(ctx, ax, ay, ts, { a: S.copy.a * 0.9, open: S.open * 0.7, pulse: S.pulse * 0.6, now });
      ctx.restore();
      // aro aceso na borda da cópia
      const b = new G.GiratinaFX.Batch();
      X2.ringCells(b, '#c4244a', S.copy.a * 0.55, ax, ay - lift, (FXs.R_P - 0.4) * ts, 1, 0.6, now, 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; b.flush(ctx); ctx.restore();
      // a silhueta do outro lado do vidro: escura, com a borda acesa (vista através da cópia)
      if (S.show && gtAn && !intro.done) {
        const B = gtBody(S, arena, ts);
        const cy0 = B.y - B.D.top * S.scale * 0.5;
        const hr = Math.max(60, B.D.bw * S.scale * 1.3);
        if (S.blades.a > 0.01 || S.silA > 0.01) { const g = ctx.createRadialGradient(B.x, cy0, 0, B.x, cy0, hr); g.addColorStop(0, 'rgba(6,1,14,0.55)'); g.addColorStop(1, 'rgba(6,1,14,0)'); ctx.save(); ctx.globalAlpha = Math.max(S.blades.a, S.silA); ctx.fillStyle = g; ctx.fillRect(B.x - hr, cy0 - hr, hr * 2, hr * 2); ctx.restore(); }
        if (S.blades.a > 0.01) X2.drawBlades(ctx, B.x, B.y - (B.D.top * S.scale) * 0.55, { open: S.blades.open, scale: B.k * 0.62, a: S.blades.a * 0.95 });
        if (S.silA > 0.01 || S.t >= M.CR0) X2.drawBodyCross(ctx, B.x, B.y, { an: gtAn, name: 'Idle', frame: 0, dir: 0, scale: B.k, plane: t < M.CR0 ? 1e9 : B.plane, band: 0.8 * ts, real: S.real, sil: S.silA, jit: 1, now, part: 'sil' });
      }
      // ondas quadradas ao redor da silhueta e a costura
      if (S.show && gtAn && !intro.done) {
        const B = gtBody(S, arena, ts);
        if (S.ripple > 0.01) X2.drawSquareRipples(ctx, B.x, B.y - B.D.top * S.scale * 0.5, { a: S.ripple * 0.8, t: now, r0: 20, r1: 150 * Math.max(0.5, S.scale), n: 5, speed: 0.4, flat: 0.8 });
        if (S.seam.a > 0.01) {
          const cc = ay - lift, dy = (B.plane - cc) / ts, half = Math.sqrt(Math.max(0, (FXs.R_P - 0.4) * (FXs.R_P - 0.4) - dy * dy)) * ts;
          X2.drawSeam(ctx, ax, B.plane, half, { a: S.seam.a, t: now, len: S.seam.len });
        }
      }
    }
    // ---- ruínas do norte (de cabeça para baixo), atrás de tudo o que se move
    for (const f of FXs.FRAGS) {
      const R = gtRuin(f, S, now);
      if (R.a < 0.05 || R.y >= -0.5) continue;
      FXs.drawSprite(ctx, f.k, ax + R.x * ts, ay + R.y * ts - R.el * ts, { inv: R.inv, sc: f.sc, a: R.a });
    }
    ctx.restore();
  }

  function drawGiratinaAir(ctx) {
    const arena = gtArena();
    if (!arena || !G.GiratinaFX.sceneReady()) return;
    const FXs = G.GiratinaFX, X2 = G.GiratinaFX2, M = GT_T, ts = tile();
    const ax = arena.x, ay = arena.y, t = gtT(), now = performance.now() / 1000;
    const S = gtS(t);
    ctx.save();
    // ruínas do sul
    for (const f of FXs.FRAGS) {
      const R = gtRuin(f, S, now);
      if (R.a < 0.05 || R.y < -0.5) continue;
      FXs.drawSprite(ctx, f.k, ax + R.x * ts, ay + R.y * ts - R.el * ts, { inv: R.inv, sc: f.sc, a: R.a });
    }
    X2.drawMotes(ctx, ax, ay, ts, { a: 0.55, dens: 1, now, mov: S.cloudSpeed });
    if (S.show && gtAn && !intro.done) {
      const B = gtBody(S, arena, ts);
      // a parte real do corpo (abaixo da fronteira), depois marcas, pulsação e olhos
      X2.drawBodyCross(ctx, B.x, B.y, { an: gtAn, name: S.pose[0], frame: S.pose[1], dir: 0, scale: B.k, plane: t < M.CR0 ? 1e9 : B.plane, band: 0.8 * ts, real: S.real, sil: 0, jit: 1, now, part: 'real' });
      if (t >= M.CR1 - 0.05) {
        const o = { an: gtAn, name: S.pose[0], frame: S.pose[1], dir: 0, scale: B.k };
        X2.drawPulse(ctx, B.x, B.y, Object.assign({ a: S.pulseBody.a, u: S.pulseBody.u }, o));
        X2.drawMarks(ctx, B.x, B.y, Object.assign({ lit: S.lit }, o));
      }
      if (S.eye.a > 0.01 || S.eye.flare > 0.02) {
        const isIdle = t < M.TH;
        X2.drawEyes(ctx, B.x, B.y, { an: gtAn, name: isIdle ? 'Idle' : S.pose[0], frame: isIdle ? 0 : S.pose[1], dir: 0, scale: B.k, a: Math.min(1, S.eye.a + S.eye.flare * 0.5), flare: S.eye.flare });
      }
      // estilhaços do reflexo
      if (t >= M.CR0 && t < M.CR1 + 3) {
        if (!gtShards) gtShards = X2.shardList(70, 5, M.CR0 + 0.8, M.CR1 - 0.4);
        X2.drawShards(ctx, gtShards, t, () => ({ x: B.x, y: B.plane, w: B.D.bw * 0.9, h: 0.9 * ts }));
      }
      X2.drawSparks(ctx, B.x, B.plane, { age: t - (M.CR0 + 1.7), life: 1.4, n: 60, v: 200, g: 60, flat: 0.5, seed: 41 });
      X2.drawSparks(ctx, B.x, B.y - B.D.top * 0.4, { age: t - M.EF, life: 1.2, n: 50, v: 170, g: 0, flat: 0.5, seed: 42, col: '#ff4a6a', col2: '#ffd0d8' });
    }
    ctx.restore();
  }

  function drawGiratinaOverlay(ctx, w, h) {
    if (!intro || intro.dex !== GIRATINA || !G.GiratinaFX2) return;
    const arena = arenaOf();
    if (!arena) return;
    const S = gtS(gtT());
    G.GiratinaFX2.drawGrade(ctx, w, h, { cold: S.cold, vign: S.vign, flash: intro.done ? 0 : S.flash, flashCol: S.flashCol });
  }

  /** Colunas de cobertura (com sombra e reflexo próprios) ordenadas por y. */
  function giratinaDrawables() {
    const a = arenaOf();
    if (!a || (a.arenaKey || a.type) !== 'giratina' || !G.GiratinaFX || !G.GiratinaFX2) return [];
    if (a._gtDraw) return a._gtDraw;
    const ts = tile(), FXs = G.GiratinaFX;
    const live = () => !!(intro && intro.dex === GIRATINA) && FXs.sceneReady();
    const out = [];
    GT_PILLARS.forEach((p, i) => out.push({
      y: a.y + (p[1] + 1.5) * ts,
      draw(ctx) {
        if (!live()) return;
        FXs.drawSprite(ctx, i < 2 ? 'pillar0' : 'pillar1', a.x + (p[0] + 0.5) * ts, a.y + (p[1] + 1.5) * ts - 2, {});
      }
    }));
    a._gtDraw = out;
    return out;
  }


  return {
    spec, pillarTiles, isZapdosDry, moltresPillars, moltresCell, moltresSector,
    articunoPillars, articunoDrawables, hitsArticRock, mewPillars, mewCrystals, celebiPillars,
    resetIntro, startIntro, introActive, canSkipIntro, skipIntro, updateIntro, tickAtmosphere, drive,
    holdsPlayer, quietEnter, musicOverride, debugSeek, drawMewMarks,
    enteiPillars, enteiDrawables, raikouPillars, raikouDrawables, suicunePillars, suicuneDrawables, kyogrePillars, kyogreDrawables, groudonPillars, groudonDrawables, regirockPillars, regirockDrawables, regicePillars, regiceDrawables, latiPillars, latiDrawables, registeelPillars, registeelDrawables, jirachiPillars, jirachiDrawables, xerneasPillars, xerneasDrawables, yveltalPillars, yveltalDrawables, dialgaPillars, dialgaDrawables, palkiaPillars, palkiaDrawables, regigigasPillars, regigigasDrawables, giratinaPillars, giratinaDrawables, hoohPillars, hoohDrawables, moltresDrawables, zapdosDrawables, celebiDrawables, mewDrawables,
    tickVis, drawGround, drawFloor, drawAir, drawOverlay, debugIntro: () => intro, debugDialga: () => ({ S: dgS(dgT()), base: dgBase, scale: dgScale }), debugPalkia: () => ({ S: pkS(pkT()), base: pkBase, scale: pkScale }), debugRegigigas: () => ({ S: rxS(rxT()), base: rxBase }), debugGiratina: () => ({ S: gtS(gtT()), base: gtBase, dim: gtDim, an: gtAn }),
    ZAPDOS_PILLARS
  };
})();
