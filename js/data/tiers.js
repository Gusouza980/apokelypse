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
    { id: 0, key: 'easy',    name: 'Fácil',    cap: 15 * 60, label: '15:00', judge: false,
      spdMul: 1.20, atkMul: 1.15, xpMul: 1.25, ticketMul: 0.70,
      blurb: 'Para aprender. 15 minutos. Más velocidad, más daño y más experiencia; menos tickets.',
      perks: ['+20% movimiento', '+15% daño', '+25% experiencia', '−30% tickets'] },
    { id: 1, key: 'normal',  name: 'Normal',   cap: 30 * 60, label: '30:00', judge: false,
      spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1,
      blurb: 'La run de siempre, hasta el minuto 30. Sin bonificaciones ni penalizaciones.',
      perks: ['Sin bonificaciones', 'Hasta 30:00'] },
    { id: 2, key: 'hard',    name: 'Difícil',  cap: 0, label: '45:00', judge: true, winArena: 15 * 60,
      spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1,
      blurb: 'Aguanta 15 minutos ante Arceus (minuto 30). Si ganas, te quedas a Arceus.',
      perks: ['Más curanderos, escudos e invocadores', 'Sentencia al minuto 30', 'Victoria a los 15 min de arena'] },
    { id: 3, key: 'endless', name: 'Endless',  cap: 0, label: 'Sin límite', judge: true,
      spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1,
      blurb: 'Sin límite. La Sentencia sigue al minuto 30. Los affixes suben la dificultad y las recompensas.',
      perks: ['Sin límite de tiempo', 'Affixes a tu gusto'] }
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

  let picked = 0;
  let run = null;            // { id, cap, judge, winArena, spdMul, …, heat, pvp }

  function save() { return (G.DB && G.DB.save) || {}; }
  function unlocked() { return Math.max(0, Math.min(3, save().diff | 0)); }
  function isOpen(id) { return id <= unlocked(); }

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
    return { id: 0, key: 'easy', cap: 0, judge: false, winArena: 0,
             spdMul: 1, atkMul: 1, xpMul: 1, ticketMul: 1, heat: {}, pvp: false };
  }

  /** Empieza la run: `id` −1 = PvP (sin cap ni Sentencia de dificultad). */
  function begin(id, heat) {
    if (id < 0) { run = Object.assign(blank(), { id: -1, pvp: true }); return run; }
    const d = LIST[G.U.clamp(id | 0, 0, 3)] || LIST[0];
    run = {
      id: d.id, key: d.key, cap: d.cap, judge: d.judge, winArena: d.winArena || 0,
      spdMul: d.spdMul, atkMul: d.atkMul, xpMul: d.xpMul, ticketMul: d.ticketMul,
      heat: d.id === 3 ? heatOf(heat) : {}, pvp: false
    };
    return run;
  }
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

  function onWin() {
    if (!run || run.pvp || run.id < 0) return { unlocked: null, arceus: false };
    const s = save();
    const next = run.id + 1;
    let unlockedName = null;
    if (next <= 3 && (s.diff | 0) < next) {
      s.diff = next;
      unlockedName = LIST[next].name;
    }
    let arceus = false;
    if (run.id === 2 && s.owned && !s.owned[493]) {
      G.DB.grant(493, 'hard');
      arceus = true;
    }
    return { unlocked: unlockedName, arceus };
  }

  return {
    LIST, HEAT, MAX, TICKET_PCT, GOLD_PCT,
    unlocked, isOpen, pick, setHeat, heatOf, heatLv, heatTotal, reward, begin, end, onWin,
    get picked() { return picked; },
    get run() { return run; },
    cap() { return run && run.cap ? run.cap : 0; },
    hasJudgment() { return !!(run && run.judge); },
    winArena() { return (run && run.winArena) || 0; },
    spdMul() { return (run && run.spdMul) || 1; },
    atkMul() { return (run && run.atkMul) || 1; },
    xpMul() { return (run && run.xpMul) || 1; },
    ticketMul, goldMul, supportExtra,
    spawnMul() { return mul(1, 'manada', 0.15); },
    enemySpdMul() { return mul(1, 'prisa', 0.10); },
    shotSpdMul() { return mul(1, 'proyectiles', 0.12); },
    zoneMul() { return mul(1, 'zonas', 0.10); },
    enemyHpMul() { return mul(1, 'vitalidad', 0.12); },
    enemyDmgMul() { return mul(1, 'furia', 0.10); },
    name() { return run && run.id >= 0 ? LIST[run.id].name : ''; }
  };
})();
