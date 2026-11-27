/* ============ enemies.js — Pokémon salvajes de todas las generaciones ============
 *
 * Los tramos ya no son listas fijas: cada tramo recoge a todos los Pokémon
 * (de cualquier generación) cuyo total de stats base cae en su rango, y al
 * empezar una run se elige al azar un ELENCO de cada tramo. Así cada partida
 * trae Pokémon distintos sin tener que cargar cientos de sprites a la vez.
 *
 * Los stats de combate salen de la plantilla del tramo, ajustados con la
 * vida y la velocidad propias de cada Pokémon.
 *
 * behavior:
 *   chase    va directo a por ti
 *   charger  se para, apunta y embiste
 *   ranged   se mantiene a distancia y dispara
 *   tank     lento, mucha vida
 *   ---- con personalidad ----
 *   healer   cura a los de alrededor; papel del elenco (o extra al nacer),
 *            no sale hasta el minuto 5 (HEAL_FROM). No es una especie fija.
 *   shielder pone escudos a sus compañeros; papel, no especie fija.
 *   summoner llama a su manada; papel. Si la especie está en SUMMON, trae
 *            esa cría; si no, la forma básica o una copia de sí mismo.
 *   bomber   se acerca y explota (Voltorb, Electrode, Koffing, Geodude...):
 *            sigue atado a la especie.
 *   beamer   rayo que avisa en el suelo antes de disparar
 *   zoner    zonas de daño bajo tus pies que estallan al poco
 *   fan      dispara en abanico
 *   jumper   salta y cae sobre ti (la caída se ve antes en el suelo)
 *   runner   corredor: muy rápido y frágil, va a donde vas a estar (corta el
 *            paso al que sólo huye). Uno por tramo: el más rápido del elenco.
 * Los ataques con aviso están en systems/hazards.js.
 *
 * Jefes: Pokémon fuertes NO legendarios (pseudolegendarios, Slaking...), al
 * azar por franjas de poder. Los legendarios sólo salen en las grietas
 * (systems/rift.js).
 */
G.Enemies = (() => {
  const TIERS = [
    { from: 0,   bst: [180, 330], hp: 17,  spd: 56, dmg: 6,  xp: 3.5, cast: 10 },
    { from: 70,  bst: [300, 405], hp: 32,  spd: 62, dmg: 8.5, xp: 5,  cast: 10 },
    { from: 160, bst: [385, 465], hp: 52,  spd: 60, dmg: 11, xp: 8,  cast: 10 },
    { from: 260, bst: [445, 515], hp: 88,  spd: 70, dmg: 14, xp: 13, cast: 10 },
    { from: 380, bst: [495, 560], hp: 150, spd: 66, dmg: 22, xp: 24, cast: 10 },
    { from: 500, bst: [530, 620], hp: 250, spd: 72, dmg: 28, xp: 38, cast: 10 }
  ];

  // Franjas de jefe: minuto en que salen, PV base y franja de BST.
  const BOSS_SLOTS = [
    { at: 240, hp: 1400,  dmg: 34, xp: 220,  bst: [490, 545] },
    { at: 360, hp: 3200,  dmg: 42, xp: 420,  bst: [520, 580] },
    { at: 540, hp: 5600,  dmg: 48, xp: 680,  bst: [540, 600] },
    { at: 720, hp: 9000,  dmg: 56, xp: 1000, bst: [580, 700] },
    { at: 900, hp: 16000, dmg: 68, xp: 1800, bst: [600, 700] }
  ];

  // Stats base aproximados a partir de los de juego (inverso de fetch_pokedex).
  const baseHp = p => (p.hp - 70) / 0.45;
  const baseSpd = p => (p.spd - 78) / 0.42;

  const H = (d, s) => G.U.hash(d, 7, s);

  // Bomba sigue atada a la especie. Curar, escudo e invocar son papeles del elenco.
  const BOMB = new Set([74, 75, 76, 100, 101, 102, 109, 110, 337, 338, 343, 344]);
  // Preferencia de cría cuando el papel es invocador (no decide el behavior).
  const SUMMON = { 15: 13, 18: 16, 24: 23, 28: 27, 31: 29, 34: 32, 42: 41, 51: 50, 53: 52, 57: 56, 59: 58,
                   62: 60, 68: 66, 73: 72, 78: 77, 82: 81, 85: 84, 91: 90, 117: 116, 130: 129, 168: 167, 169: 41,
                   199: 79, 230: 116, 262: 261, 334: 333, 405: 403, 416: 415, 462: 81, 466: 239, 553: 551, 637: 636 };

  function behaviorOf(p) {
    const t = p.types, h = H(p.dex, 11);
    const has = (...xs) => xs.some(x => t.includes(x));
    if (BOMB.has(p.dex)) return 'bomber';
    if (has('electric', 'psychic', 'dragon', 'ice') && h < 0.18) return 'beamer';
    if (has('fire', 'ground', 'poison') && h < 0.18) return 'zoner';
    if (has('water', 'grass', 'bug', 'fairy') && h >= 0.18 && h < 0.32) return 'fan';
    if (has('fighting', 'ground', 'normal', 'rock') && h >= 0.42 && h < 0.56) return 'jumper';
    if (has('psychic', 'electric', 'ghost', 'fairy') && h < 0.4) return 'ranged';
    if (has('fire', 'water', 'poison', 'ice') && h < 0.22) return 'ranged';
    if (has('fighting', 'normal', 'ground', 'rock', 'dragon', 'steel', 'dark') && h < 0.4) return 'charger';
    if (baseHp(p) > 95 && baseSpd(p) < 50) return 'tank';
    return 'chase';
  }

  /** Cría del invocador: mapa SUMMON, si no la forma básica, si no él mismo. */
  function minionDex(dex) {
    if (SUMMON[dex] && G.SPRITE_META[SUMMON[dex]]) return SUMMON[dex];
    if (G.Evo && G.Evo.rootOf) {
      const r = G.Evo.rootOf(dex);
      if (r && r !== +dex && G.SPRITE_META[r]) return r;
    }
    return dex;
  }

  /** Construye la definición de enemigo de un Pokémon para un tramo. */
  function defFor(p, tier, ti) {
    const hpK = G.U.clamp(baseHp(p) / 65, 0.7, 1.6);
    const spdK = G.U.clamp(0.75 + baseSpd(p) / 260, 0.75, 1.3);
    const behavior = p.role || behaviorOf(p);
    let hp = Math.round(tier.hp * hpK * (behavior === 'tank' ? 1.5 : 1));
    let spd = Math.round(tier.spd * spdK * (behavior === 'tank' ? 0.7 : 1));
    const d = {
      dex: p.dex, name: p.name, behavior,
      hp, spd,
      dmg: Math.round(tier.dmg * (behavior === 'tank' ? 1.2 : 1)),
      xp: Math.max(3, Math.round(tier.xp * (behavior === 'tank' ? 1.3 : 1))),
      themed: !!p.themed
    };
    // Los que pelean de lejos: daño del disparo, recarga y distancia.
    const CD = { ranged: 2.2 - ti * 0.15, fan: 3.2 - ti * 0.15, beamer: 4.4 - ti * 0.2, zoner: 4.6 - ti * 0.2,
                 healer: 3.5, summoner: 7 };
    if (CD[behavior]) {
      d.shotDmg = Math.round(tier.dmg * (behavior === 'fan' ? 0.7 : 0.8));
      d.shotCd = +CD[behavior].toFixed(2);
      d.range = (behavior === 'beamer' ? 260 : behavior === 'healer' || behavior === 'summoner' ? 230 : 190) + ti * 6;
    }
    if (behavior === 'summoner') d.minion = minionDex(p.dex);
    if (behavior === 'fan') d.fanN = ti < 2 ? 3 : 5;             // abanico más ancho más adelante
    if (behavior === 'zoner') d.zones = ti < 2 ? 1 : ti < 4 ? 2 : 3;   // más zonas más adelante
    if (behavior === 'bomber') { spd = Math.round(spd * 1.25); hp = Math.round(hp * 0.8); }
    if (behavior === 'runner') { spd = Math.round(spd * 1.6); hp = Math.round(hp * 0.7); }
    d.hp = hp; d.spd = spd;
    return d;
  }

  function runGen() { return (G.Regions && G.Regions.genOfRun && G.Regions.genOfRun()) || 0; }
  function inGen(p, gen) { return !gen || p.gen === gen; }

  /** Todos los candidatos de un tramo (sin legendarios ni míticos). */
  /** Evento semanal: sólo Pokémon que le ganan al veneno. */
  function weekOk(p) { return !G.WeekEvent || G.WeekEvent.allows(p); }

  function candidates(tier) {
    const gen = runGen();
    const ok = p => p.rarity < 5 && G.SPRITE_META[p.dex] && inGen(p, gen) && weekOk(p);
    let list = G.DEX.filter(p => ok(p) && p.bst >= tier.bst[0] && p.bst <= tier.bst[1]);
    if (gen && list.length < 4)
      list = G.DEX.filter(p => ok(p) && p.bst >= tier.bst[0] - 80 && p.bst <= tier.bst[1] + 80);
    // Evento semanal: el elenco de Tierra/Psíquico de una sola generación se queda corto; abre a todas.
    if (list.length < 4 && G.WeekEvent && G.WeekEvent.running())
      list = G.DEX.filter(p => p.rarity < 5 && G.SPRITE_META[p.dex] && weekOk(p) && p.bst >= tier.bst[0] - 80 && p.bst <= tier.bst[1] + 80);
    return list;
  }

  // ---------------- elenco de la run ----------------

  const PLAIN = ['chase', 'charger', 'ranged', 'tank'];
  const SUPPORT = ['healer', 'shielder', 'summoner'];
  const THEME_RATIO = 0.8, THEME_MIN = 3;
  const HEAL_FROM = 300;
  // TEMPORAL: sin salvajes que curan a los de alrededor (cast 'healer', papel extra y campeón 'heal'). Poner en false para volver.
  const NO_HEAL = true;
  // Abanico de proyectiles: 1 hasta el min 4, 2 hasta el 8, luego fanN.
  // En Fácil se queda en 1 toda la run.
  function fanCap(t) {
    if (G.Tiers && G.Tiers.run && G.Tiers.run.id === 0 && !G.Tiers.run.pvp) return 1;
    return t < 240 ? 1 : t < 480 ? 2 : 99;
  }

  function weightFn(theme, pool) {
    if (!theme || !G.SpawnTheme || !pool || !pool.length) return () => 1;
    const hit = new Set();
    for (const p of pool) if (G.SpawnTheme.match(p, theme, pool)) hit.add(p);
    if (hit.size < 3) return () => 1;
    return p => hit.has(p) ? 6 : 1;
  }

  function fillThemed(pool, n, wFn) {
    if (n <= 0) return [];
    if (G.U.pickWeightedN) return G.U.pickWeightedN(pool, n, wFn);
    return G.U.pickN(pool, n);
  }

  function splitMatch(pool, theme) {
    if (!theme || !G.SpawnTheme) return { inn: [], out: pool.slice() };
    const inn = [], out = [];
    for (const p of pool) {
      if (G.SpawnTheme.match(p, theme, pool)) inn.push(p);
      else out.push(p);
    }
    return { inn, out };
  }

  /** Copia rasa: no se escribe `themed` ni `role` en el objeto de G.DEX. */
  function copyMon(p, themed) {
    return Object.assign({}, p, { themed: !!themed });
  }

  /**
   * n especies distintas. Con tema viable (≥ THEME_MIN): round(n * 0,8) del
   * tema y el resto de fuera. Si faltan de fuera, se completa con el tema.
   * Menos de THEME_MIN coincidencias: sorteo uniforme.
   */
  function pickQuota(pool, n, theme) {
    if (n <= 0 || !pool || !pool.length) return [];
    const { inn, out } = splitMatch(pool, theme);
    if (!theme || inn.length < THEME_MIN) return G.U.pickN(pool, n).map(p => copyMon(p, false));
    const themedN = Math.min(inn.length, Math.round(n * THEME_RATIO));
    const offN = n - themedN;
    const pickedIn = G.U.pickN(inn, themedN);
    const used = new Set(pickedIn.map(p => p.dex));
    let pickedOut = G.U.pickN(out, offN);
    if (pickedOut.length < offN) {
      const rest = inn.filter(p => !used.has(p.dex));
      const extra = G.U.pickN(rest, offN - pickedOut.length);
      extra.forEach(p => used.add(p.dex));
      pickedIn.push(...extra);
    }
    return pickedIn.map(p => copyMon(p, true)).concat(pickedOut.map(p => copyMon(p, false)));
  }

  /** Papeles de apoyo (distintos) y un corredor, sobre copias del elenco. */
  function stampRoles(entries) {
    const extra = G.Tiers ? G.Tiers.supportExtra() : 0;
    const nSup = Math.min(SUPPORT.length, 1 + extra);
    const kinds = SUPPORT.slice();
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = kinds[i]; kinds[i] = kinds[j]; kinds[j] = tmp;
    }
    const used = new Set();
    const take = () => {
      const free = [];
      for (let i = 0; i < entries.length; i++) if (!used.has(i)) free.push(i);
      const themed = free.filter(i => entries[i].themed);
      const bag = themed.length ? themed : free;
      if (!bag.length) return -1;
      return bag[Math.floor(Math.random() * bag.length)];
    };
    for (let k = 0; k < nSup; k++) {
      const i = take();
      if (i < 0) break;
      used.add(i);
      entries[i].role = kinds[k];
    }
    let best = -1, bestSpd = -Infinity;
    for (let i = 0; i < entries.length; i++) {
      if (used.has(i)) continue;
      const b = behaviorOf(entries[i]);
      if (b !== 'chase' && b !== 'charger' && b !== 'tank') continue;
      const s = baseSpd(entries[i]);
      if (s > bestSpd) { bestSpd = s; best = i; }
    }
    if (best >= 0) entries[best].role = 'runner';
    return entries;
  }

  /**
   * Elenco de un tramo: `cast` especies (10). La marea ocupa ~80 % si hay
   * al menos 3 que encajan. El tramo 0 sólo admite chase/charger/ranged/tank
   * como base; curar, escudo, invocar y corredor se estampan después.
   */
  function castFor(tier, theme) {
    let pool = candidates(tier);
    if (tier.from === 0) pool = pool.filter(p => PLAIN.includes(behaviorOf(p)));
    return stampRoles(pickQuota(pool, tier.cast, theme));
  }

  let cast = null;      // [{ from, list: [def] }]
  let bosses = null;    // [def de jefe]

  function bossDef(slot, p) {
    return {
      at: slot.at, dex: p.dex, name: p.name,
      // (Desde 2026-10-10 más duros: ×1,35 de vida y ×1,2 de daño.)
      hp: Math.round(slot.hp * 1.35), spd: Math.round(G.U.clamp(40 + baseSpd(p) * 0.5, 40, 100)),
      dmg: Math.round(slot.dmg * 1.2), xp: slot.xp,
      behavior: behaviorOf(p) === 'ranged' ? 'ranged' : (baseSpd(p) > 90 ? 'charger' : 'chase'),
      shotDmg: Math.round(slot.dmg * 0.55), shotCd: 1.1, range: 260
    };
  }

  /**
   * Sortea el elenco. `theme` es una marea de G.SpawnTheme (opcional).
   * `t0` = segundo de la run: los jefes con `at <= t0` se quedan (ya salieron).
   */
  function rollRun(theme, t0) {
    t0 = t0 || 0;
    const keep = (bosses && t0 > 0) ? bosses.slice() : null;
    cast = TIERS.map((tier, ti) => ({
      from: tier.from,
      list: castFor(tier, theme).map(p => defFor(p, tier, ti))
    }));
    const used = new Set();
    if (keep) keep.forEach((b, i) => { if (BOSS_SLOTS[i] && BOSS_SLOTS[i].at <= t0 && b) used.add(b.dex); });
    const finale = G.Tiers && G.Tiers.finaleAt ? G.Tiers.finaleAt() : 0;
    const gen = runGen();
    bosses = BOSS_SLOTS.map((slot, i) => {
      if (finale && slot.at >= finale) return null;
      if (keep && slot.at <= t0 && keep[i]) return keep[i];
      const ok = p => !p.leg && G.SPRITE_META[p.dex] && !used.has(p.dex) && inGen(p, gen) && weekOk(p);
      let pool = G.DEX.filter(p => ok(p) && p.bst >= slot.bst[0] && p.bst <= slot.bst[1]);
      if (gen && pool.length < 1)
        pool = G.DEX.filter(p => ok(p) && p.bst >= slot.bst[0] - 80 && p.bst <= slot.bst[1] + 80);
      if (!pool.length) pool = G.DEX.filter(p => ok(p) && p.bst >= 580);
      if (!pool.length) return null;
      const p = fillThemed(pool, 1, weightFn(theme, pool))[0] || G.U.pick(pool);
      if (!p) return null;
      used.add(p.dex);
      return bossDef(slot, p);
    });
    return { cast, bosses };
  }

  // (El "tiempo extra" del minuto 60 se quitó al llegar la Sentencia de Arceus,
  //  que acaba todas las partidas en el minuto 30: ver systems/judgment.js.)
  function scale(t) {
    return { hp: 1 + t / 95, dmg: 1 + t / 420, spd: 1 + Math.min(0.35, t / 1400) };
  }

  /**
   * Los jefes ya traen su vida base creciente (1.400 ... 16.000), así que
   * escalan mucho más suave: con la curva normal el último llegaba a 168.000 PV.
   */
  function bossScale(t) { return { hp: 1 + t / 600, dmg: 1 + t / 600, spd: 1 }; }

  /** Tramo que toca en el segundo `t`. */
  function tierAt(t) { let ti = 0; TIERS.forEach((tr, i) => { if (t >= tr.from) ti = i; }); return ti; }

  const NO_HORDE = new Set(['bomber', 'healer', 'shielder', 'summoner']);
  /** Tipos con bastantes Pokémon en el tramo actual para una horda (events.js). */
  function hordeTypes(t) {
    const all = candidates(TIERS[tierAt(t)]).filter(p => !NO_HORDE.has(behaviorOf(p)));
    return Object.keys(G.U.TYPE_COLOR).filter(ty => all.filter(p => p.types.includes(ty)).length >= 3);
  }
  /** Hasta 4 Pokémon de un tipo, con los stats del tramo actual. */
  function hordeDefs(type, t) {
    const ti = tierAt(t);
    const pool = candidates(TIERS[ti]).filter(p => p.types.includes(type) && !NO_HORDE.has(behaviorOf(p)));
    return G.U.pickN(pool, 4).map(p => defFor(p, TIERS[ti], ti));
  }

  /** Bolsa de enemigos disponibles en el segundo `t`. */
  function bagAt(t) {
    // Durante una horda de un tipo sólo salen los de ese tipo (systems/events.js).
    const horde = G.Events && G.Events.bag();
    if (horde) return horde;
    if (!cast) rollRun();
    const ok = e => e.behavior !== 'healer' || (!NO_HEAL && t >= HEAL_FROM);
    const bag = [];
    for (const tier of cast) {
      if (t < tier.from) continue;
      const w = t - tier.from > 260 ? 3 : 10;       // los tramos viejos pierden peso
      const sup = G.Tiers ? G.Tiers.supportExtra() : 0;
      for (const e of tier.list) {
        if (!ok(e)) continue;
        const supW = SUPPORT.includes(e.behavior) ? (1 + sup) * (G.Tiers && G.Tiers.supportMul ? G.Tiers.supportMul() : 1) : 1;
        const n = Math.max(supW > 0 ? 1 : 0, Math.round(w * supW));
        for (let i = 0; i < n; i++) bag.push(e);
      }
    }
    if (bag.length) return bag;
    const fallback = (cast[0].list || []).filter(ok);
    return fallback.length ? fallback : cast[0].list;
  }

  /** dex del elenco que aparecerán pronto (para precargar sprites). */
  function upcomingDex(t, ahead = 60) {
    if (!cast) rollRun();
    const out = [];
    for (const tier of cast) if (tier.from <= t + ahead) for (const e of tier.list) out.push(e.dex);
    for (const b of bosses) if (b && b.dex && b.at <= t + ahead) out.push(b.dex);
    return out;
  }

  /**
   * Vista del elenco que saldría con ese tema, sin sustituir el de la run.
   * En ?dev: G.Enemies.debugQuota('extra:type:ghost') tras G.Tiers.begin.
   */
  function debugQuota(themeId) {
    const theme = themeId && G.SpawnTheme ? G.SpawnTheme.byId(themeId) : null;
    return TIERS.map((tier, ti) => {
      const list = castFor(tier, theme).map(p => defFor(p, tier, ti));
      return {
        from: tier.from,
        names: list.map(d => d.name),
        behaviors: list.map(d => d.behavior),
        themedNames: list.filter(d => d.themed).map(d => d.name)
      };
    });
  }

  return {
    TIERS, BOSS_SLOTS, rollRun, scale, bossScale, bagAt, upcomingDex, candidates, hordeTypes, hordeDefs, fanCap, tierAt,
    minionDex, debugQuota, NO_HEAL,
    get BOSSES() { if (!bosses) rollRun(); return bosses; },
    get cast() { if (!cast) rollRun(); return cast; }
  };
})();
