/* ============ tiers.js — dificultades de la run ============
 * Fácil → Normal → Difícil → Endless. Se desbloquean al ganar la anterior.
 * Endless: affixes que el jugador sube antes de empezar; cada punto sube
 * tickets y Pokémonedas (se ve al elegir).
 */
G.Tiers = (() => {
  const MAX = 5;
  const TICKET_PCT = 8;
  const GOLD_PCT = 6;

  const LIST = [
    { id: 0, key: 'easy',    name: 'Fácil',    cap: 0, finaleAt: 15 * 60, label: '15:00', judge: false,
      spdMul: 1.20, atkMul: 1.15, xpMul: 1.25,       ticketMul: 0.70,
      blurb: '15 minutos de Pokémon de esta región y después el jefe. Más velocidad, más daño y más experiencia; enemigos más lentos y con un solo disparo; menos tickets. El jefe pega menos y avisa antes.',
      perks: [['15:00 y luego el jefe', 0], ['+20% movimiento', 1], ['+15% daño', 1], ['+25% experiencia', 1],
              ['−15% velocidad enemiga', 1], ['1 proyectil enemigo', 1], ['−40% apoyos', 1], ['−30% tickets', -1]] },
    { id: 1, key: 'normal',  name: 'Normal',   cap: 0, finaleAt: 15 * 60, label: '15:00', judge: false,
      spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1,
      blurb: '15 minutos de Pokémon de esta región y después el jefe. Sin bonificaciones ni penalizaciones.',
      perks: [['Sin bonificaciones', 0], ['Hasta 15:00, luego el jefe', 0]] },
    { id: 2, key: 'hard',    name: 'Difícil',  cap: 0, finaleAt: 15 * 60, label: '15:00', judge: false,
      spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1.60,
      blurb: '15 minutos de Pokémon de esta región y después el jefe en su peor forma. Más apoyos enemigos. Si ganas, puedes quedarte al jefe. +60% tickets y un ticket ×10.',
      perks: [['Más curanderos, escudos e invocadores', -1], ['Jefe final de la región', -1],
              ['Victoria al derrotarlo', 1], ['+60% tickets', 1]] },
    { id: 3, key: 'endless', name: 'Endless',  cap: 0, label: 'Sin límite', judge: true,
      spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1,
      blurb: 'Sin límite. La Sentencia sigue al minuto 30. Los affixes suben la dificultad y las recompensas.',
      perks: [['Sin límite de tiempo', 0], ['Affixes a tu gusto', 0]] }
  ];

  const HEAT = [
    { id: 'manada',      icon: 'friends', name: 'Manada',       desc: '+15% Pokémon salvajes por nivel.' },
    { id: 'prisa',       icon: 'boot',    name: 'Prisa',        desc: '+10% velocidad de los salvajes por nivel.' },
    { id: 'proyectiles', icon: 'shots',   name: 'Proyectiles',  desc: '+12% velocidad de los disparos enemigos por nivel.' },
    { id: 'zonas',       icon: 'area',    name: 'Zonas',        desc: '+10% área de los ataques de jefe por nivel.' },
    { id: 'vitalidad',   icon: 'heart',   name: 'Vitalidad',    desc: '+12% vida de los salvajes por nivel.' },
    { id: 'furia',       icon: 'fist',    name: 'Furia',        desc: '+10% daño de los salvajes por nivel.' },
    { id: 'apoyo',       icon: 'berry',   name: 'Apoyo',        desc: 'Más curanderos, escudos e invocadores por nivel.' },
    { id: 'juicio',      icon: 'star',    name: 'Juicio',       desc: 'Arceus más rápido y legendarios más a menudo (tras el minuto 30).' }
  ];

  const SPRINT_AT = 60;      // ?dev: jefe a 1:00 para probarlo

  let picked = 0;
  let wantHyper = false;     // interruptor de la pantalla de dificultad
  let wantUltra = false;     // exclusivo con Hyper: reloj ×3 y enemigos más duros
  let wantSprint = false;    // ?dev: run de 1 min (solo local)
  let wantInvasion = false;  // ?dev: nivel 40 y la invasión a los 10 s
  let wantSpriteLab = false; // ?dev: mapa normal con prototipo dex 9999 (folhas locais)
  let wantPerfLab = false;   // ?dev: laboratorio de rendimiento (panel de pruebas, no cuenta)
  let run = null;            // { id, cap, judge, winArena, spdMul, …, heat, hyper, ultra, pvp }

  function isDev() { return /[?&]dev\b/.test(location.search); }

  function save() { return (G.DB && G.DB.save) || {}; }
  function unlocked() { return Math.max(0, Math.min(3, save().diff | 0)); }
  function isOpen(id) { return id <= unlocked(); }
  /** Ya ganó esa dificultad (Endless: llegó a la Sentencia al menos una vez). */
  function canHyper(id) {
    id = id == null ? picked : id | 0;
    if (id < 0 || id > 3) return false;
    if (id < 3) return unlocked() > id;
    return !!save().endless30;
  }
  function setHyper(on) {
    wantHyper = !!on && canHyper(picked);
    if (wantHyper) wantUltra = false;
    return wantHyper;
  }
  function setUltra(on) {
    wantUltra = !!on && canHyper(picked);
    if (wantUltra) wantHyper = false;
    return wantUltra;
  }
  function setSprint(on) {
    wantSprint = !!on && isDev();
    if (wantSprint) { wantInvasion = false; wantSpriteLab = false; wantPerfLab = false; }
    return wantSprint;
  }
  function setInvasion(on) {
    wantInvasion = !!on && isDev();
    if (wantInvasion) { wantSprint = false; wantSpriteLab = false; wantPerfLab = false; }
    return wantInvasion;
  }
  function setSpriteLab(on) {
    wantSpriteLab = !!on && isDev();
    if (wantSpriteLab) { wantSprint = false; wantInvasion = false; wantPerfLab = false; }
    return wantSpriteLab;
  }
  function setPerfLab(on) {
    wantPerfLab = !!on && isDev();
    if (wantPerfLab) { wantSprint = false; wantInvasion = false; wantSpriteLab = false; }
    return wantPerfLab;
  }
  function markEndless30() {
    const s = save();
    if (!s || s.endless30) return;
    if (run && run.id === 3) {
      s.endless30 = true;
      if (G.DB && G.DB.commit) G.DB.commit();
    }
  }

  function clampHeat(h) {
    const o = {};
    for (const a of HEAT) o[a.id] = G.U.clamp((h && h[a.id]) | 0, 0, MAX);
    return o;
  }
  function heatOf(h) { return clampHeat(h || save().heat); }
  function heatLv(id, h) { return (h || (run && run.heat) || {})[id] | 0; }
  function heatTotal(h) {
    const x = h || (run && run.heat) || heatOf();
    let n = 0;
    for (const a of HEAT) n += x[a.id] | 0;
    return n;
  }
  function reward(h) {
    const n = heatTotal(h);
    return { n, ticketPct: n * TICKET_PCT, goldPct: n * GOLD_PCT };
  }

  function pick(id) {
    picked = G.U.clamp(id | 0, 0, 3);
    if (!isOpen(picked)) picked = unlocked();
    if (!canHyper(picked)) { wantHyper = false; wantUltra = false; }
    if (!isDev()) { wantSprint = false; wantInvasion = false; wantSpriteLab = false; wantPerfLab = false; }
    return picked;
  }
  function setHeat(id, lv) {
    const s = save();
    s.heat = heatOf(s.heat);
    if (!HEAT.some(a => a.id === id)) return s.heat;
    s.heat[id] = G.U.clamp(lv | 0, 0, MAX);
    return s.heat;
  }

  function blank() {
    return { id: 0, key: 'easy', cap: 0, judge: false, winArena: 0, finaleAt: 0, region: 0,
             spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1, heat: {}, hyper: false, ultra: false, sprint: false, invasion: false, spriteLab: false, perfLab: false, pvp: false };
  }

  function regionOf(id, region) {
    if (id < 0 || id === 3) return 0;
    const explicit = region != null;
    const g = explicit ? (region | 0) : (G.Regions ? G.Regions.picked : 1);
    if (g <= 0) return 1;
    // El invitado juega la región de la sala aunque no la tenga desbloqueada.
    if (explicit) return g;
    return (G.Regions && G.Regions.isOpen(g)) ? g : 1;
  }

  /** Empieza la run: `id` −1 = PvP (sin cap ni Sentencia de dificultad).
   *  `ultra` undefined = usar el interruptor local (solo). En coop llega boolean. */
  function begin(id, heat, hyper, region, ultra) {
    // Evento semanal (solo): Normal, región del evento, sin Hyper/Ultra, jefe a los 10:00.
    const ev = id >= 0 && G.WeekEvent && G.WeekEvent.take();
    const evc = ev && G.WeekEvent.EVENTS.find(e => e.id === ev);
    if (evc) { id = 1; heat = undefined; hyper = false; ultra = false; region = evc.region; }
    // Run de Navidad (solo): Normal, sin Hyper/Ultra, región elegida, jefe a los 10:00.
    const xm = !evc && id >= 0 && G.XmasRun && G.XmasRun.take();
    if (xm) { id = 1; heat = undefined; hyper = false; ultra = false; region = undefined; }
    if (id < 0) { run = Object.assign(blank(), { id: -1, pvp: true, region: 0 }); return run; }
    const d = LIST[G.U.clamp(id | 0, 0, 3)] || LIST[0];
    const perfLabOn = isDev() && wantPerfLab && hyper === undefined;
    const spriteLabOn = isDev() && wantSpriteLab && hyper === undefined && !perfLabOn;
    const invasionOn = isDev() && wantInvasion && hyper === undefined && !spriteLabOn && !perfLabOn;
    const ultraOn = (invasionOn || spriteLabOn || perfLabOn) ? false : (ultra != null ? !!ultra : wantUltra);
    let hyperOn = (invasionOn || spriteLabOn || perfLabOn) ? false : (hyper != null ? !!hyper : wantHyper);
    if (ultraOn) hyperOn = false;
    // Sprint sólo en solitario con ?dev (en coop `hyper` y `ultra` llegan definidos).
    const sprintOn = isDev() && wantSprint && hyper === undefined && ultra === undefined && !invasionOn && !spriteLabOn && !perfLabOn;
    const reg = regionOf(d.id, region);
    run = {
      id: d.id, key: d.key, cap: d.cap, judge: d.judge, winArena: d.winArena || 0,
      finaleAt: sprintOn && d.finaleAt ? SPRINT_AT : (d.finaleAt || 0), region: reg,
      spdMul: d.spdMul, atkMul: d.atkMul, xpMul: d.xpMul * (sprintOn ? 15 : 1), ticketMul: d.ticketMul,
      heat: d.id === 3 ? heatOf(heat) : {}, hyper: hyperOn, ultra: ultraOn, sprint: sprintOn, invasion: invasionOn, spriteLab: spriteLabOn, perfLab: perfLabOn, pvp: false
    };
    if (evc) { run.event = evc.id; run.finaleAt = evc.finale; run.sprint = false; }
    if (xm) { run.xmas = true; run.finaleAt = 10 * 60; run.sprint = false; }
    return run;
  }
  function hyper() { return !!(run && run.hyper && !run.pvp); }
  function ultra() { return !!(run && run.ultra && !run.pvp); }
  function sprint() { return !!(run && run.sprint && !run.pvp); }
  function timeMul() { return ultra() ? 3 : hyper() ? 2 : 1; }
  function enemyCapMul() { return (ultra() || hyper()) ? 1.5 : 1; }
  function ultraMoveMul() { return ultra() ? 1.7 : 1; }
  function enemyAtkMul() { return (ultra() ? 2 : 1) * (G.XmasRun ? G.XmasRun.enemyAtkMul() : 1); }
  function attackAreaMul() { return ultra() ? 1.5 : 1; }
  /** Reloj de avisos y de la animación de soltar (no la cadencia entre ataques). */
  function paceDt(dt) { return dt * (ultra() ? 2 : 1); }
  /** Duración visual de anillos que copian el windup. El aviso usa paceDt. */
  function windMul() { return ultra() ? 0.5 : 1; }
  function end() { run = null; }

  function mul(base, id, step) { return base * (1 + step * heatLv(id)); }

  function ticketMul() {
    if (!run || run.pvp) return 1;
    return run.ticketMul * (1 + heatTotal() * (TICKET_PCT / 100));
  }
  function goldMul() {
    if (!run || run.pvp) return 1;
    return 1 + heatTotal() * (GOLD_PCT / 100);
  }

  /** Extra de apoyos en el elenco (Difícil = 1; Endless Apoyo = nivel). */
  function supportExtra() {
    if (!run || run.pvp) return 0;
    if (run.id === 2) return 1;
    return heatLv('apoyo');
  }
  /** En Fácil los apoyos (cura, escudo, invocador) salen un 40 % menos. */
  function supportMul() {
    if (!run || run.pvp) return 1;
    return run.id === 0 ? 0.6 : 1;
  }

  function onWin() {
    if (!run || run.pvp || run.id < 0 || run.invasion || run.spriteLab || run.perfLab) return { unlocked: null, unlockedRegion: null, arceus: false, boss: null, cap: 60, capRaised: false };
    const s = save();
    const firstHard = (s.diff | 0) < 3;
    const next = run.id + 1;
    let unlockedName = null;
    if (next <= 3 && (s.diff | 0) < next) {
      s.diff = next;
      unlockedName = LIST[next].name;
    }
    let unlockedRegion = null;
    if (run.region > 0) {
      const prev = s.regionUnlock | 0;
      const nextGen = Math.min(9, run.region + 1);
      if (nextGen > prev) {
        s.regionUnlock = nextGen;
        if (G.Regions && G.Regions.isOpen && G.Regions.isOpen(nextGen)) {
          const r = G.Regions.of && G.Regions.of(nextGen);
          unlockedRegion = (r && r.name) || null;
        }
      }
    }
    let arceus = false, boss = null;
    if (run.id === 2 && G.Rift && G.Rift.tryCapture) {
      if (run.region > 0) {
        const reg = G.Regions && G.Regions.current();
        const dex = (reg && reg.boss) || 150;
        const owned = !!(s.owned && s.owned[dex]);
        const shiny = !!(G.RegionBoss && G.RegionBoss.wasShiny && G.RegionBoss.wasShiny());
        const cap = G.Rift.tryCapture(s, dex, { from: 'hard', guaranteed: !owned || shiny, shiny });
        if (cap && cap.captured) boss = (G.DEX_BY[dex] && G.DEX_BY[dex].name) || (reg && reg.bossName) || 'Mewtwo';
      } else {
        const cap = G.Rift.tryCapture(s, 493, { from: 'hard', guaranteed: firstHard, shiny: false });
        if (cap && cap.captured) arceus = true;
      }
    }
    let cap = 60, capRaised = false;
    if (G.Upgrades && G.Upgrades.recordWin) {
      const rec = G.Upgrades.recordWin(s.partner, run.id);
      cap = rec.cap;
      capRaised = !!rec.raised;
    }
    return { unlocked: unlockedName, unlockedRegion, arceus, boss, cap, capRaised };
  }

  return {
    LIST, HEAT, MAX, TICKET_PCT, GOLD_PCT, SPRINT_AT,
    unlocked, isOpen, canHyper, setHyper, setUltra, setSprint, setInvasion, setSpriteLab, setPerfLab, isDev, markEndless30, pick, setHeat, heatOf, heatLv, heatTotal, reward, begin, end, onWin,
    hyper, ultra, sprint, timeMul, enemyCapMul, ultraMoveMul, enemyAtkMul, attackAreaMul, paceDt, windMul,
    get picked() { return picked; },
    get wantHyper() { return wantHyper; },
    get wantUltra() { return wantUltra; },
    get wantSprint() { return wantSprint; },
    get wantInvasion() { return wantInvasion; },
    get wantSpriteLab() { return wantSpriteLab; },
    get wantPerfLab() { return wantPerfLab; },
    invasion() { return !!(run && run.invasion); },
    spriteLab() { return !!(run && run.spriteLab); },
    perfLab() { return !!(run && run.perfLab); },
    get run() { return run; },
    cap() { return run && run.cap ? run.cap : 0; },
    hasJudgment() { return !!(run && run.judge); },
    winArena() { return (run && run.winArena) || 0; },
    finaleAt() { return (run && run.region > 0 && run.finaleAt) ? run.finaleAt : 0; },
    spdMul() { return (run && run.spdMul) || 1; },
    atkMul() { return (run && run.atkMul) || 1; },
    xpMul() { return (run && run.xpMul) || 1; },
    ticketMul, goldMul, supportExtra, supportMul,
    spawnMul() { return mul(1, 'manada', 0.15); },
    enemySpdMul() { return mul(run && run.id === 0 && !run.pvp ? 0.85 : 1, 'prisa', 0.10) * ultraMoveMul(); },
    shotSpdMul() { return mul(1, 'proyectiles', 0.12); },
    zoneMul() { return mul(1, 'zonas', 0.10); },
    enemyHpMul() { return mul(1, 'vitalidad', 0.12); },
    enemyDmgMul() { return mul(1, 'furia', 0.10); },
    name() { return run && run.id >= 0 ? LIST[run.id].name : ''; }
  };
})();
