/* ============ upgrades.js — mejoras permanentes entre runs ============
 * Se compran con Pokémonedas en el menú. `per` es lo que da cada nivel.
 */
G.Upgrades = (() => {
  const LIST = [
    { id: 'hp',     icon: 'heart', name: 'Vitalidad',      unit: '+8 vida',            max: 10, base: 70,  grow: 1.40 },
    { id: 'atk',    icon: 'fist', name: 'Fuerza',         unit: '+4% daño',           max: 10, base: 100, grow: 1.43 },
    { id: 'spd',    icon: 'boot', name: 'Zancada',        unit: '+3% velocidad',      max: 8,  base: 80,  grow: 1.45 },
    { id: 'cd',     icon: 'clock', name: 'Reflejos',       unit: '-3% recarga',        max: 8,  base: 110, grow: 1.47 },
    { id: 'def',    icon: 'shield', name: 'Coraza',         unit: '+2% defensa',        max: 8,  base: 100, grow: 1.45 },
    { id: 'regen',  icon: 'sprout', name: 'Síntesis',       unit: '+0.2 vida/s',        max: 5,  base: 140, grow: 1.55 },
    { id: 'xp',     icon: 'book', name: 'Sabiduría',      unit: '+5% experiencia',    max: 8,  base: 120, grow: 1.47 },
    { id: 'moves',  icon: 'cards', name: 'Repertorio',     unit: 'Empiezas con 2 movimientos', max: 1, base: 1800, grow: 1 },
    { id: 'slotsDmg', icon: 'fist', name: 'Huecos de ataque', unit: '+1 hueco de ataque', max: 4, base: 1200, grow: 2.1 },
    { id: 'slotsBuf', icon: 'up', name: 'Huecos de potenciador', unit: '+1 hueco de potenciador', max: 2, base: 1200, grow: 2.3 },
    { id: 'slotsStat', icon: 'heart', name: 'Huecos de mejora', unit: '+1 hueco de mejora', max: 3, base: 1200, grow: 2.1 },
    { id: 'crit',   icon: 'star', name: 'Golpe Crítico',  unit: '+3% de críticos (x1,5 de daño)', max: 10, base: 110, grow: 1.45 },
    { id: 'dotdmg', icon: 'flame', name: 'Toxinas',      unit: '+6% daño de quemadura y veneno', max: 8, base: 110, grow: 1.45, affects: ['contagion'] },
    { id: 'dotcd',  icon: 'drop', name: 'Contagio',      unit: '-5% entre ticks de quemadura y veneno', max: 6, base: 120, grow: 1.47, affects: ['contagion'] },
    { id: 'infestn', icon: 'friends', name: 'Enjambre', unit: '+1 enemigo en Infestación', max: 4, base: 130, grow: 1.48, affects: ['infest'] },
    { id: 'infestpct', icon: 'bond', name: 'Eslabón', unit: '+10% daño compartido en Infestación', max: 4, base: 130, grow: 1.48, affects: ['infest'] },
    { id: 'multihit', icon: 'shots', name: 'Multigolpe', unit: '+1 al mínimo y al máximo de multi-golpe', max: 4, base: 140, grow: 1.5, affects: ['multihit'] },
    { id: 'area',   icon: 'area', name: 'Amplitud',     unit: '+5% área de ataque', max: 8, base: 110, grow: 1.45, affects: ['area'] },
    { id: 'mreach', icon: 'fist', name: 'Brazos Largos', unit: '+6% alcance cuerpo a cuerpo', max: 8, base: 120, grow: 1.47, affects: ['melee'] },
    { id: 'shots',  icon: 'shots', name: 'Ráfaga',      unit: '+1 proyectil',       max: 2, base: 3000, grow: 2.1, affects: ['projectile'] },
    { id: 'start',  icon: 'cursor', name: 'Movimiento inicial', unit: 'Eliges con qué ataque empiezas la partida', max: 1, base: 400, grow: 1 },
    { id: 'start2', icon: 'cursor', name: 'Segundo movimiento inicial', unit: 'Eliges el segundo ataque con el que empiezas (necesita Repertorio)', max: 1, base: 400, grow: 1, needs: 'moves' }
  ];
  const BY = {};
  for (const u of LIST) BY[u.id] = u;
  const CAP = 60;

  function rootDex(dex) {
    const n = +dex;
    return (G.Evo && Number.isFinite(n)) ? G.Evo.rootOf(n) : n;
  }

  /** Mayor dificultad vencida con este Pokémon: −1 ninguna, 0 Fácil, 1 Normal, 2 Difícil. */
  function beatenOf(dex) {
    const s = G.DB && G.DB.save;
    if (!s || !s.pdiff || dex == null || dex === '') return -1;
    const d = rootDex(dex);
    if (!Number.isFinite(+d)) return -1;
    const raw = s.pdiff[d];
    if (raw == null || raw === '') return -1;
    const n = Math.floor(+raw);
    if (!Number.isFinite(n) || n < 0) return -1;
    return n > 2 ? 2 : n;
  }

  /** Tope de puntos de mejoras: 60 / 70 / 85 / 100 según lo que haya vencido. */
  function capOf(dex) {
    const b = beatenOf(dex);
    if (b >= 2) return 100;
    if (b >= 1) return 85;
    if (b >= 0) return 70;
    return CAP;
  }

  /** Anota una victoria Fácil/Normal/Difícil. PvP y Endless no cuentan. */
  function recordWin(dex, tierId) {
    const before = capOf(dex);
    const id = tierId | 0;
    if (id < 0 || id > 2 || dex == null || dex === '') return { raised: false, cap: before };
    const s = G.DB && G.DB.save;
    if (!s) return { raised: false, cap: before };
    const d = rootDex(dex);
    if (!Number.isFinite(+d)) return { raised: false, cap: before };
    s.pdiff = s.pdiff || {};
    const prev = beatenOf(d);
    s.pdiff[d] = Math.max(prev, id);
    const cap = capOf(d);
    return { raised: cap > before, cap };
  }

  function cost(id, lvl) {
    const u = BY[id];
    return Math.round(u.base * Math.pow(u.grow, lvl) / 10) * 10;
  }

  /** Niveles ya comprados de este Pokémon (cada perk recortada a su máximo). */
  function spent(levels = {}) {
    let n = 0;
    for (const u of LIST) n += Math.max(0, Math.min(u.max, Math.floor(+levels[u.id] || 0)));
    return n;
  }

  /** Pokémonedas gastadas en los niveles actuales (coste bruto al 100 %). */
  function invested(levels = {}) {
    let n = 0;
    for (const u of LIST) {
      const lvl = Math.max(0, Math.min(u.max, Math.floor(+levels[u.id] || 0)));
      for (let i = 0; i < lvl; i++) n += cost(u.id, i);
    }
    return n;
  }

  /** Reembolso al quitar el nivel `levelIndex` (0 = primer nivel comprado). */
  function refundForLevel(id, levelIndex) {
    return Math.floor(cost(id, levelIndex) / 2);
  }

  /** Suma de reembolsos al vaciar los niveles actuales (50 % por nivel). */
  function refundInvested(levels = {}) {
    let n = 0;
    for (const u of LIST) {
      const lvl = Math.max(0, Math.min(u.max, Math.floor(+levels[u.id] || 0)));
      for (let i = 0; i < lvl; i++) n += refundForLevel(u.id, i);
    }
    return n;
  }

  // ---------------- Poképuntos (PP) ----------------
  // Saldo fijo POR POKÉMON (mejora de entrenador «Poképuntos»). Se gasta antes que las
  // Pokémonedas. Lo ya usado vive en el saco de mejoras del Pokémon: save.pupg[dex]._pp.
  // Al quitar un nivel, la parte pagada con PP vuelve entera al saldo y el resto da el 50 %.
  const PP_MAX = 12000;
  function ppPool() {
    const t = G.Trainer && G.Trainer.current && G.Trainer.current();
    return Math.max(0, Math.min(PP_MAX, Math.floor((t && t.ppPool) || 0)));
  }
  function ppUsed(bag) { return Math.max(0, Math.floor(+(bag && bag._pp) || 0)); }
  function ppLeft(bag) { return Math.max(0, ppPool() - ppUsed(bag)); }
  /** Cómo se paga un coste `c`: primero PP, el resto en Pokémonedas. */
  function splitCost(bag, c) {
    const pp = Math.min(c, ppLeft(bag));
    return { pp, coins: c - pp };
  }
  /** Quitar un nivel de coste `c` con `used` PP gastados: { ppBack, coinBack }. */
  function removeSplit(used, c) {
    const ppBack = Math.min(Math.max(0, used), c);
    return { ppBack, coinBack: Math.floor((c - ppBack) / 2) };
  }
  /** Reembolso de pasar de los niveles guardados (`bag`) al borrador `draft`: { ppBack, coinBack }. */
  function respecRefund(bag, draft) {
    let used = ppUsed(bag), ppBack = 0, coinBack = 0;
    for (const u of LIST) {
      const to = Math.max(0, Math.min(u.max, Math.floor(+(bag && bag[u.id]) || 0)));
      const from = Math.max(0, Math.min(to, Math.floor(+(draft && draft[u.id]) || 0)));
      for (let L = to - 1; L >= from; L--) {
        const r = removeSplit(used, cost(u.id, L));
        used -= r.ppBack; ppBack += r.ppBack; coinBack += r.coinBack;
      }
    }
    return { ppBack, coinBack };
  }

  /** Niveles comprados -> modificadores para G.Player. */
  function perks(levels = {}) {
    // Nunca por encima del máximo (una partida editada a mano no da más poder).
    const L = id => Math.max(0, Math.min(BY[id].max, Math.floor(+levels[id] || 0)));
    return {
      hp: L('hp') * 8,
      atkMul: 1 + L('atk') * 0.04,
      spdMul: 1 + L('spd') * 0.03,
      cdMul: 1 - L('cd') * 0.03,
      dmgReduce: L('def') * 0.02,
      regen: L('regen') * 0.2,
      xpMul: 1 + L('xp') * 0.05,
      startMoves: 1 + L('moves'),
      slotsDmg: L('slotsDmg'),
      slotsBuf: L('slotsBuf'),
      slotsStat: L('slotsStat'),
      crit: L('crit') * 0.03,
      dotDmgMul: 1 + L('dotdmg') * 0.06,
      dotCdMul: 1 - L('dotcd') * 0.05,
      infestAdd: L('infestn'),
      infestSpreadMul: Math.min(1, 0.6 + L('infestpct') * 0.1),
      multiAdd: L('multihit'),
      radiusMul: 1 + L('area') * 0.05,
      meleeReachMul: 1 + L('mreach') * 0.06,
      countAdd: L('shots')
    };
  }

  return { LIST, BY, CAP, capOf, beatenOf, recordWin, cost, spent, invested, refundForLevel, refundInvested, perks,
           ppPool, ppUsed, ppLeft, splitCost, removeSplit, respecRefund };
})();
