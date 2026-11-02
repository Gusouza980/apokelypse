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
 *   healer   cura a los de alrededor (Chansey, Blissey, Audino...);
 *            no salen hasta el minuto 5 (HEAL_FROM)
 *   shielder pone escudos a sus compañeros (Shuckle, Bronzong, Mr. Mime...)
 *   summoner llama a su manada (Nidoqueen trae Nidoran, Vespiquen Combee...)
 *   bomber   se acerca y explota (Voltorb, Electrode, Koffing, Geodude...)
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
    { from: 0,   bst: [180, 330], hp: 17,  spd: 56, dmg: 6,  xp: 3.5, cast: 7 },
    { from: 70,  bst: [300, 405], hp: 32,  spd: 62, dmg: 8.5, xp: 5,  cast: 7 },
    { from: 160, bst: [385, 465], hp: 52,  spd: 60, dmg: 11, xp: 8,  cast: 7 },
    { from: 260, bst: [445, 515], hp: 88,  spd: 70, dmg: 14, xp: 13, cast: 7 },
    { from: 380, bst: [495, 560], hp: 150, spd: 66, dmg: 22, xp: 24, cast: 7 },
    { from: 500, bst: [530, 620], hp: 250, spd: 72, dmg: 28, xp: 38, cast: 7 }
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

  // Personalidades fijas de algunos Pokémon.
  const HEAL = new Set([35, 36, 113, 173, 183, 184, 242, 301, 440, 531, 594, 700, 764, 858]);
  const SHIELD = new Set([95, 122, 208, 213, 227, 306, 375, 410, 411, 436, 437, 439, 476, 703]);
  const BOMB = new Set([74, 75, 76, 100, 101, 102, 109, 110, 337, 338, 343, 344]);
  // Invocador -> Pokémon de su manada.
  const SUMMON = { 15: 13, 18: 16, 24: 23, 28: 27, 31: 29, 34: 32, 42: 41, 51: 50, 53: 52, 57: 56, 59: 58,
                   62: 60, 68: 66, 73: 72, 78: 77, 82: 81, 85: 84, 91: 90, 117: 116, 130: 129, 168: 167, 169: 41,
                   199: 79, 230: 116, 262: 261, 334: 333, 405: 403, 416: 415, 462: 81, 466: 239, 553: 551, 637: 636 };

  function behaviorOf(p) {
    const t = p.types, h = H(p.dex, 11);
    const has = (...xs) => xs.some(x => t.includes(x));
    if (HEAL.has(p.dex)) return 'healer';
    if (SHIELD.has(p.dex)) return 'shielder';
    if (BOMB.has(p.dex)) return 'bomber';
    if (SUMMON[p.dex] && G.SPRITE_META[SUMMON[p.dex]]) return 'summoner';
    // Enjambres: algunos Bicho llaman a más de los suyos (desde el principio).
    if (has('bug') && h >= 0.6 && h < 0.78) return 'summoner';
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

  /** Construye la definición de enemigo de un Pokémon para un tramo. */
  function defFor(p, tier, ti) {
    const hpK = G.U.clamp(baseHp(p) / 65, 0.7, 1.6);
    const spdK = G.U.clamp(0.75 + baseSpd(p) / 260, 0.75, 1.3);
    const behavior = behaviorOf(p);
    const d = {
      dex: p.dex, name: p.name, behavior,
      hp: Math.round(tier.hp * hpK * (behavior === 'tank' ? 1.5 : 1)),
      spd: Math.round(tier.spd * spdK * (behavior === 'tank' ? 0.7 : 1)),
      dmg: Math.round(tier.dmg * (behavior === 'tank' ? 1.2 : 1)),
      xp: Math.max(3, Math.round(tier.xp * (behavior === 'tank' ? 1.3 : 1)))
    };
    // Los que pelean de lejos: daño del disparo, recarga y distancia.
    const CD = { ranged: 2.2 - ti * 0.15, fan: 3.2 - ti * 0.15, beamer: 4.4 - ti * 0.2, zoner: 4.6 - ti * 0.2,
                 healer: 3.5, summoner: 7 };
    if (CD[behavior]) {
      d.shotDmg = Math.round(tier.dmg * (behavior === 'fan' ? 0.7 : 0.8));
      d.shotCd = +CD[behavior].toFixed(2);
      d.range = (behavior === 'beamer' ? 260 : behavior === 'healer' || behavior === 'summoner' ? 230 : 190) + ti * 6;
    }
    if (behavior === 'summoner') d.minion = SUMMON[p.dex];
    if (behavior === 'fan') d.fanN = ti < 2 ? 3 : 5;             // abanico más ancho más adelante
    if (behavior === 'zoner') d.zones = ti < 2 ? 1 : ti < 4 ? 2 : 3;   // más zonas más adelante
    if (behavior === 'bomber') { d.spd = Math.round(d.spd * 1.25); d.hp = Math.round(d.hp * 0.8); }
    return d;
  }

  function runGen() { return (G.Regions && G.Regions.genOfRun && G.Regions.genOfRun()) || 0; }
  function inGen(p, gen) { return !gen || p.gen === gen; }

  /** Todos los candidatos de un tramo (sin legendarios ni míticos). */
  function candidates(tier) {
    const gen = runGen();
    const ok = p => p.rarity < 5 && G.SPRITE_META[p.dex] && inGen(p, gen);
    let list = G.DEX.filter(p => ok(p) && p.bst >= tier.bst[0] && p.bst <= tier.bst[1]);
    if (gen && list.length < 4)
      list = G.DEX.filter(p => ok(p) && p.bst >= tier.bst[0] - 80 && p.bst <= tier.bst[1] + 80);
    return list;
  }

  // ---------------- elenco de la run ----------------

  const PLAIN = ['chase', 'charger', 'ranged', 'tank'];
  const SUPPORT = ['healer', 'shielder', 'summoner'];
  const HEAL_FROM = 300;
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

  /**
   * Elenco de un tramo: siempre un "apoyo" (curandero, escudo o invocador)
   * y, desde el segundo tramo, también uno de los que atacan con aviso.
   * En el primero no hay más personalidades (para ir aprendiendo).
   * `theme` sesga el resto (peso 6 si encaja, 1 si no).
   */
  function castFor(tier, theme) {
    const all = candidates(tier);
    const wFn = weightFn(theme, all);
    const kind = p => behaviorOf(p);
    // Primero el tipo de apoyo (a partes iguales) y luego el Pokémon.
    const kinds = SUPPORT.filter(k => all.some(p => kind(p) === k));
    const extra = G.Tiers ? G.Tiers.supportExtra() : 0;
    const nSup = Math.min(kinds.length, 1 + extra);
    const pick = [];
    const usedK = new Set();
    for (let i = 0; i < nSup; i++) {
      const left = kinds.filter(k => !usedK.has(k));
      if (!left.length) break;
      const sk = left[Math.floor(Math.random() * left.length)];
      usedK.add(sk);
      const supPool = all.filter(p => kind(p) === sk && !pick.includes(p));
      pick.push(...fillThemed(supPool, 1, wFn));
    }
    if (tier.from > 0) {
      const spec = all.filter(p => !PLAIN.includes(kind(p)) && !SUPPORT.includes(kind(p)) && !pick.includes(p));
      pick.push(...fillThemed(spec, 1, wFn));
    }
    const need = tier.cast - pick.length;
    if (tier.from === 0) return pick.concat(fillThemed(all.filter(p => !pick.includes(p) && PLAIN.includes(kind(p))), need, wFn));
    return pick.concat(fillThemed(all.filter(p => !pick.includes(p)), need, wFn));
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
    for (const tier of cast) {
      const plain = tier.list.filter(d => d.behavior === 'chase' || d.behavior === 'charger' || d.behavior === 'tank');
      const r = plain.sort((a, b) => b.spd - a.spd)[0];
      if (r) { r.behavior = 'runner'; r.spd = Math.round(r.spd * 1.6); r.hp = Math.round(r.hp * 0.7); }
    }
    const used = new Set();
    if (keep) keep.forEach((b, i) => { if (BOSS_SLOTS[i] && BOSS_SLOTS[i].at <= t0 && b) used.add(b.dex); });
    const finale = G.Tiers && G.Tiers.finaleAt ? G.Tiers.finaleAt() : 0;
    const gen = runGen();
    bosses = BOSS_SLOTS.map((slot, i) => {
      if (finale && slot.at >= finale) return null;
      if (keep && slot.at <= t0 && keep[i]) return keep[i];
      const ok = p => !p.leg && G.SPRITE_META[p.dex] && !used.has(p.dex) && inGen(p, gen);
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
    const ok = e => t >= HEAL_FROM || e.behavior !== 'healer';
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

  return {
    TIERS, BOSS_SLOTS, rollRun, scale, bossScale, bagAt, upcomingDex, candidates, hordeTypes, hordeDefs, fanCap, tierAt,
    get BOSSES() { if (!bosses) rollRun(); return bosses; },
    get cast() { if (!cast) rollRun(); return cast; }
  };
})();
