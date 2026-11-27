/* ============ items.js — objetos equipables (uno por run) ============
 * Se encuentran en los cofres (a veces en los normales, a menudo en los de
 * candado) y los sueltan los jefes. Llevas tantos como huecos tengas (1 + mejora
 * de entrenador); si encuentras otro con los huecos llenos, eliges cuál sueltas. Duran lo que dura la run.
 *
 *   on(pl)   se lo pones (lo que hace mientras lo llevas)
 *   off(pl)  se lo quitas (deshace lo de on)
 * Los que reaccionan a algo (golpe mortal, daño hecho...) los mira el
 * jugador con pl.hasItem(id), o declaran un gancho (se llama con G.Items.each):
 *   hit(pl, e, dmg, crit, m)   tras dañar a un salvaje con un ataque tuyo
 *   crit(pl, e, dmg, m)        además, si el golpe fue crítico
 *   kill(pl, e)                al derrotar a un salvaje (con crédito tuyo)
 *   hurt(pl, dmg, type)        al recibir un golpe (ya aplicado, sigues vivo)
 *   tick(pl, dt)               cada fotograma de la run
 * Estadísticas extra del jugador que pueden tocar on/off: critChance,
 * critDmgAdd (se suma al x1,5 del crítico), lifesteal (fracción del daño que
 * curas), thorns (daño plano al que te toca cuerpo a cuerpo), radiusMul.
 */
G.Items = (() => {
  const LIST = [
    { id: 'leftovers', name: 'Restos', desc: 'Recuperas un 1,2% de tu vida por segundo.',
      on: p => { p.regenFlat += p.maxHp * 0.012; p._itemRegen = p.maxHp * 0.012; },
      off: p => { p.regenFlat -= p._itemRegen || 0; } },
    { id: 'choiceband', name: 'Cinta Elección', desc: '+30% de daño.',
      on: p => { p.atkMul *= 1.3; }, off: p => { p.atkMul /= 1.3; } },
    { id: 'quickclaw', name: 'Garra Rápida', desc: '-20% de recarga en todos tus movimientos.',
      on: p => { p.cdMul *= 0.8; }, off: p => { p.cdMul /= 0.8; } },
    { id: 'focussash', name: 'Banda Focus', desc: 'Un golpe que te dejaría KO te deja con 1 de vida (cada 60 s).',
      on: () => {}, off: () => {} },
    { id: 'shellbell', name: 'Cascabel Concha', desc: 'Recuperas vida con el daño que haces.',
      on: () => {}, off: () => {} },
    { id: 'amuletcoin', name: 'Moneda Amuleto', desc: '+50% de Pokémonedas al acabar la run.',
      on: p => { p.coinMul *= 1.5; }, off: p => { p.coinMul /= 1.5; } },
    { id: 'luckyegg', name: 'Huevo Suerte', desc: '+25% de experiencia.',
      on: p => { p.xpMul *= 1.25; }, off: p => { p.xpMul /= 1.25; } },
    { id: 'lifeorb', name: 'Vidasfera', desc: '+35% de daño, pero cada ataque te quita un poco de vida.',
      on: p => { p.atkMul *= 1.35; }, off: p => { p.atkMul /= 1.35; } },
    { id: 'choicescarf', name: 'Pañuelo Elección', desc: '+25% de velocidad.',
      on: p => { p.spdMul *= 1.25; }, off: p => { p.spdMul /= 1.25; } },
    { id: 'rockyhelmet', name: 'Casco Dentado', desc: 'Los que te golpean cuerpo a cuerpo reciben daño.',
      on: () => {}, off: () => {} },
    { id: 'assaultvest', name: 'Chaleco Asalto', desc: '+20% de reducción de daño recibido.',
      on: p => { p.dmgReduce += 0.2; }, off: p => { p.dmgReduce -= 0.2; } },
    { id: 'kingsrock', name: 'Roca del Rey', desc: 'Un 15 % de tus golpes deja al salvaje aturdido un instante.',
      on: () => {}, off: () => {} },
    { id: 'metronome', name: 'Metrónomo', desc: 'Cada derrota suma daño (hasta +20 %). Recibir un golpe lo reinicia.',
      on: p => { p.metro = 0; }, off: p => { p.metro = 0; } },
    { id: 'typegem', name: 'Gema', desc: 'Al derrotar a uno, 8 s tus ataques copian su tipo principal.',
      on: p => { p.gemType = null; p.gemT = 0; }, off: p => { p.gemType = null; p.gemT = 0; } },
    { id: 'eviolite', name: 'Evolución', desc: 'Si aún no has evolucionado, +18 % de reducción de daño.',
      on: p => {
        if (G.Evo && G.Evo.isRoot(p.mon.dex)) { p.dmgReduce += 0.18; p._eviolite = true; }
      },
      off: p => { if (p._eviolite) { p.dmgReduce -= 0.18; p._eviolite = false; } } },
    { id: 'weatherrock', name: 'Roca clima', desc: 'Con clima: +20 % de daño y no te come la arena ni la nieve.',
      on: () => {}, off: () => {} }
  ];
  // ---- Lote B/C/D: ofensivos, defensivos y de utilidad ----
  const say = (p, txt, col) => { if (G.FX && !p.remote) G.FX.dmgText(p.x, p.y - p.bodyH - 16, G.T ? G.T(txt) : txt, col, true); };
  LIST.push(
    // Ofensivos
    { id: 'scopelens', name: 'Lente Alcance', desc: '+12 % de probabilidad de golpe crítico.',
      on: p => { p.critChance += 0.12; }, off: p => { p.critChance -= 0.12; } },
    { id: 'razorclaw', name: 'Garra Afilada', desc: 'Los golpes críticos pegan un 40 % más fuerte.',
      on: p => { p.critDmgAdd += 0.4; }, off: p => { p.critDmgAdd -= 0.4; } },
    { id: 'expertbelt', name: 'Cinturón Experto', desc: '+20 % de daño cuando el ataque es supereficaz.',
      on: p => { p.seMul *= 1.2; }, off: p => { p.seMul /= 1.2; } },
    { id: 'muscleband', name: 'Banda Músculo', desc: '+15 % de daño con los ataques físicos.',
      on: p => { p.physMul *= 1.15; }, off: p => { p.physMul /= 1.15; } },
    { id: 'wiseglasses', name: 'Gafas Sabias', desc: '+15 % de daño con los ataques especiales.',
      on: p => { p.specMul *= 1.15; }, off: p => { p.specMul /= 1.15; } },
    { id: 'zoomlens', name: 'Lente Zoom', desc: '+15 % de área en todos tus ataques.',
      on: p => { p.radiusMul *= 1.15; }, off: p => { p.radiusMul /= 1.15; } },
    { id: 'flameorb', name: 'Orbe Llama', desc: '+25 % de daño, pero te quema un 0,5 % de vida por segundo.',
      on: p => { p.atkMul *= 1.25; }, off: p => { p.atkMul /= 1.25; },
      tick: (p, dt) => { if (p.hp > 1) p.hp = Math.max(1, p.hp - p.maxHp * 0.005 * dt); } },
    { id: 'powerband', name: 'Cinta Fuerza', desc: '+1 proyectil en los ataques que disparan, pero -10 % de daño.',
      on: p => { p.countAdd += 1; p.atkMul *= 0.9; }, off: p => { p.countAdd -= 1; p.atkMul /= 0.9; } },
    { id: 'razorfang', name: 'Colmillo Agudo', desc: '+25 % de daño a élites y jefes.',
      on: p => { p.eliteMul *= 1.25; }, off: p => { p.eliteMul /= 1.25; } },
    // Defensivos
    { id: 'oranberry', name: 'Baya Aranja', desc: 'Una vez por run, al bajar del 30 % de vida recuperas un 40 %.',
      on: () => {}, off: () => {},
      hurt: p => {
        if (p._sitrus || p.hp >= p.maxHp * 0.3) return;
        p._sitrus = true; p.heal(p.maxHp * 0.4); say(p, '¡Baya Aranja!', '#ffd23f');
      } },
    { id: 'lumberry', name: 'Baya Ziuela', desc: 'Te libera al instante de las trampas pegajosas.',
      on: () => {}, off: () => {}, tick: p => { if (p.slowT > 0) p.slowT = 0; } },
    { id: 'blacksludge', name: 'Lodo Negro', desc: 'Regeneras vida: un 1,2 % por segundo si eres de tipo Veneno y un 0,4 % si no.',
      on: () => {}, off: () => {},
      tick: (p, dt) => {
        const rate = p.mon && p.mon.types && p.mon.types.includes('poison') ? 0.012 : 0.004;
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * rate * dt);
      } },
    { id: 'lightclay', name: 'Arcilla Luz', desc: 'Si un golpe te quita más del 12 % de vida, eres invulnerable 1,5 s (cada 15 s).',
      on: () => {}, off: () => {},
      hurt: (p, d) => {
        const now = performance.now();
        if (d <= p.maxHp * 0.12 || now - p._clayT < 15000) return;
        p._clayT = now; p.invuln = Math.max(p.invuln || 0, 1.5); say(p, '¡Arcilla Luz!', '#ffe9a8');
      } },
    { id: 'airballoon', name: 'Globo Helio', desc: 'Esquiva el primer golpe y otro cada 20 s.',
      on: () => {}, off: p => { p._balloonT = -99999; } },
    // Utilidad
    { id: 'pureincense', name: 'Incienso Puro', desc: 'Más probabilidad de rarezas altas en las cartas de nivel.',
      on: p => { p.luckAdd += 2; }, off: p => { p.luckAdd -= 2; } },
    { id: 'escapebell', name: 'Campana Huida', desc: '+35 % de velocidad cuando te queda menos del 30 % de vida.',
      on: () => {},
      off: p => { if (p._esc) { p._esc = false; p.spdMul /= 1.35; } },
      tick: p => {
        const low = p.hp < p.maxHp * 0.3;
        if (low && !p._esc) { p._esc = true; p.spdMul *= 1.35; }
        else if (!low && p._esc) { p._esc = false; p.spdMul /= 1.35; }
      } },
    { id: 'starpiece', name: 'Trozo Estrella', desc: '+40 % de radio de recogida y +10 % de experiencia.',
      on: p => { p.magnet *= 1.4; p.xpMul *= 1.1; }, off: p => { p.magnet /= 1.4; p.xpMul /= 1.1; } }
  );

  // ---- Legendarios: sólo los sueltan los jefes ----
  LIST.push(
    { id: 'crystalbell', name: 'Campana Cristal', desc: 'Al derrotar a un élite o a un jefe curas un 4 % de tu vida; con los demás, un 0,3 %.',
      on: () => {}, off: () => {},
      kill: (p, e) => { p.heal(p.maxHp * ((e.elite || e.boss) ? 0.04 : 0.003)); } },
    { id: 'sturdyfeather', name: 'Pluma Resistente', desc: 'Una vez por run, un golpe mortal te deja con el 50 % de vida.',
      on: () => {}, off: () => {} },
    { id: 'goldorb', name: 'Orbe Dorado', desc: '+25 % de daño mientras estés megaevolucionado.',
      on: p => { p.megaDmg *= 1.25; }, off: p => { p.megaDmg /= 1.25; } },
    { id: 'chainlightning', name: 'Cadena Relámpago', desc: 'Tus golpes críticos saltan a 2 salvajes cercanos con el 50 % del daño.',
      on: () => {}, off: () => {},
      crit: (p, e, dmg) => {
        if (!G.EnemyMgr) return;
        let n = 0;
        for (const o of G.EnemyMgr.queryCircle(e.x, e.y, 150)) {
          if (o === e || o.dead || o.uid) continue;
          o._credit = p;
          try { o.hurt(dmg * 0.5, '#ffe94a', o.x - e.x, o.y - e.y, 0); } finally { o._credit = null; }
          if (G.FX && G.FX.burst) G.FX.burst(o.x, o.y - (o.bodyH || 10) * 0.5, '#ffe94a', 5, 80);
          if (++n >= 2) break;
        }
      } }
  );

  // Rareza: peso de aparición. Los legendarios sólo caen de jefes.
  const RARITY = {
    common: { id: 'common', name: 'Común',      color: '#9fb1c9', w: 10 },
    rare:   { id: 'rare',   name: 'Raro',       color: '#4fb4ff', w: 5 },
    epic:   { id: 'epic',   name: 'Épico',      color: '#c47bff', w: 7 },
    legend: { id: 'legend', name: 'Legendario', color: '#ffcb3d', w: 10 }
  };
  const RARITY_OF = {
    rare: 'leftovers quickclaw choicescarf shellbell rockyhelmet assaultvest metronome expertbelt razorclaw razorfang blacksludge lightclay airballoon escapebell pureincense powerband',
    epic: 'choiceband lifeorb focussash flameorb',
    legend: 'crystalbell sturdyfeather goldorb chainlightning'
  };
  for (const it of LIST) it.rarity = 'common';
  for (const r in RARITY_OF) for (const id of RARITY_OF[r].split(' ')) { const it = LIST.find(i => i.id === id); if (it) it.rarity = r; }

  // Objetos de tipo (uno por tipo): +18 % de daño con los ataques de ese tipo.
  // Un solo mecanismo: pl.typeBoost[tipo] lo lee Player.atkFor(m).
  const TYPE_BOOST = 1.18;
  const TYPE_ITEMS = [
    ['normal', 'Pañuelo Seda', 'Normal'],
    ['fire', 'Carbón', 'Fuego'],
    ['water', 'Agua Mística', 'Agua'],
    ['grass', 'Semilla Milagro', 'Planta'],
    ['electric', 'Imán', 'Eléctrico'],
    ['ice', 'Hielo Eterno', 'Hielo'],
    ['fighting', 'Cinturón Negro', 'Lucha'],
    ['poison', 'Flecha Venenosa', 'Veneno'],
    ['ground', 'Arena Fina', 'Tierra'],
    ['flying', 'Pico Afilado', 'Volador'],
    ['psychic', 'Cuchara Torcida', 'Psíquico'],
    ['bug', 'Polvo Plata', 'Bicho'],
    ['rock', 'Piedra Dura', 'Roca'],
    ['ghost', 'Hechizo', 'Fantasma'],
    ['dragon', 'Colmillo Dragón', 'Dragón'],
    ['dark', 'Gafas Negras', 'Siniestro'],
    ['steel', 'Revestimiento Metálico', 'Acero'],
    ['fairy', 'Lazo Hada', 'Hada']
  ];
  for (const [t, name, tn] of TYPE_ITEMS) {
    LIST.push({
      id: 'tb_' + t, type: t, name,
      desc: '+18 % de daño con los ataques de tipo ' + tn + '.',
      on: p => { p.typeBoost[t] = (p.typeBoost[t] || 1) * TYPE_BOOST; },
      off: p => { const v = (p.typeBoost[t] || TYPE_BOOST) / TYPE_BOOST; if (Math.abs(v - 1) < 1e-9) delete p.typeBoost[t]; else p.typeBoost[t] = v; }
    });
  }
  for (const it of LIST) if (!it.rarity) it.rarity = 'common';
  // Sprites de PokeAPI (assets/items/<slug>.png); los que no tienen, usan el icono de píxeles de ui/icons.js.
  const SPRITE = {
    leftovers: 'leftovers', choiceband: 'choice-band', quickclaw: 'quick-claw', focussash: 'focus-sash', shellbell: 'shell-bell',
    amuletcoin: 'amulet-coin', luckyegg: 'lucky-egg', lifeorb: 'life-orb', choicescarf: 'choice-scarf', rockyhelmet: 'rocky-helmet',
    assaultvest: 'assault-vest', kingsrock: 'kings-rock', metronome: 'metronome', eviolite: 'eviolite',
    scopelens: 'scope-lens', razorclaw: 'razor-claw', expertbelt: 'expert-belt', muscleband: 'muscle-band', wiseglasses: 'wise-glasses',
    zoomlens: 'zoom-lens', flameorb: 'flame-orb', powerband: 'power-band', razorfang: 'razor-fang', oranberry: 'oran-berry',
    lumberry: 'lum-berry', blacksludge: 'black-sludge', lightclay: 'light-clay', airballoon: 'air-balloon', pureincense: 'pure-incense',
    starpiece: 'star-piece', goldorb: 'griseous-orb',
    tb_normal: 'silk-scarf', tb_fire: 'charcoal', tb_water: 'mystic-water', tb_grass: 'miracle-seed', tb_electric: 'magnet',
    tb_ice: 'never-melt-ice', tb_fighting: 'black-belt', tb_poison: 'poison-barb', tb_ground: 'soft-sand', tb_flying: 'sharp-beak',
    tb_psychic: 'twisted-spoon', tb_bug: 'silver-powder', tb_rock: 'hard-stone', tb_ghost: 'spell-tag', tb_dragon: 'dragon-fang',
    tb_dark: 'black-glasses', tb_steel: 'metal-coat'
  };
  for (const it of LIST) if (SPRITE[it.id]) it.sprite = SPRITE[it.id];
  const BY = {};
  for (const it of LIST) BY[it.id] = it;

  /** ¿Le sirve este objeto de tipo a `pl`? (algún ataque suyo o el tipo del Pokémon) */
  function typeUseful(pl, t) {
    if (!pl) return false;
    if (pl.mon && pl.mon.types && pl.mon.types.includes(t)) return true;
    const mv = (l) => l && l.some(m => m && m.type === t);
    return mv(pl.dmgMoves) || mv(pl.bufMoves);
  }

  /**
   * Uno al azar, distinto de los que ya llevas (por defecto los del jugador).
   * Los de tipo pesan 4 veces más si sirven a tus ataques y la mitad si no.
   */
  function roll(except, pl, opts) {
    const boss = !!(opts && opts.boss);
    if (pl === undefined) pl = G.Game && G.Game.player;
    if (except === undefined) except = pl && pl.items;
    const ex = Array.isArray(except) ? except : [except];
    let pool = LIST.filter(i => !ex.includes(i.id) && (boss || i.rarity !== 'legend'));
    if (!pool.length) pool = LIST.filter(i => i.rarity !== 'legend');
    const w = pool.map(i => (i.type ? (typeUseful(pl, i.type) ? 2 : 0.5) : 1) * RARITY[i.rarity].w);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i].id; }
    return pool[pool.length - 1].id;
  }

  /** Llama al gancho `hook` de cada objeto equipado que lo tenga: it[hook](pl, a, b, c, d). */
  function each(pl, hook, a, b, c, d) {
    const l = pl && pl.items;
    if (!l || !l.length) return;
    for (let i = 0; i < l.length; i++) {
      const it = BY[l[i]];
      if (it && it[hook]) it[hook](pl, a, b, c, d);
    }
  }

  return { LIST, BY, RARITY, roll, each };
})();
