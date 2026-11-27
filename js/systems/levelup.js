/* ============ levelup.js — las tres cartas de subida de nivel ============
 * Tipos de carta:
 *   new   aprender un movimiento nuevo (si el tipo está lleno, sale raro y sustituye)
 *   up    mejorar un movimiento que ya tienes
 *   stat  mejora permanente de la run (huecos únicos; Baya Zidra no ocupa)
 */
G.LevelUp = (() => {

  const STATS = [
    { id: 'hp',   icon: 'heart', title: 'Vigor',        desc: '+20 de vida máxima (y la recupera).',
      apply: (pl, T = 1) => pl.addMaxHp(20 * T) },
    { id: 'atk',  icon: 'fist', title: 'Potencia',     desc: '+10% de daño con todos los movimientos.',
      apply: (pl, T = 1) => pl.atkMul *= 1 + 0.10 * T, max: 40 },
    { id: 'spd',  icon: 'boot', title: 'Carrera',      desc: '+7% de velocidad de movimiento.',
      apply: (pl, T = 1) => pl.spdMul *= 1 + 0.07 * T, max: 8 },
    { id: 'cd',   icon: 'clock', title: 'Reflejos',     desc: '-8% de recarga en todos los movimientos.',
      apply: (pl, T = 1) => pl.cdMul *= 1 - 0.08 * T, max: 10 },
    { id: 'def',  icon: 'shield', title: 'Coraza',       desc: '+6% de reducción de daño recibido.',
      apply: (pl, T = 1) => pl.dmgReduce = Math.min(0.7, pl.dmgReduce + 0.06 * T), max: 12 },
    { id: 'rgn',  icon: 'sprout', title: 'Síntesis',     desc: '+0.9 de vida regenerada por segundo.',
      apply: (pl, T = 1) => pl.regenFlat += 0.9 * T },
    { id: 'mag',  icon: 'magnet', title: 'Imán',         desc: '+30% de radio de recogida de experiencia.',
      apply: (pl, T = 1) => pl.magnet *= 1 + 0.30 * T, max: 6 },
    { id: 'xp',   icon: 'book', title: 'Aprendizaje',  desc: '+12% de experiencia ganada.',
      apply: (pl, T = 1) => pl.xpMul *= 1 + 0.12 * T, max: 8 },
    { id: 'heal', icon: 'berry', title: 'Baya Zidra',   desc: 'Recupera el 45% de tu vida ahora mismo.',
      apply: (pl, T = 1) => pl.heal(pl.maxHp * 0.45 * T) },
    { id: 'area', icon: 'area',  title: 'Extensión',    desc: '+12% de área en todos los ataques.',
      affects: ['area'],
      apply: (pl, T = 1) => pl.radiusMul *= 1 + 0.12 * T, max: 8 },
    { id: 'shots', icon: 'shots', title: 'Andanada',    desc: '+1 proyectil en los ataques que disparan.',
      affects: ['projectile'],
      apply: pl => pl.countAdd += 1, max: 2, synW: 6, noTier: true },
    { id: 'syn_mine', icon: 'area', title: 'Campo minado',
      desc: 'Tus minas son un 30 % más grandes y pegan un 20 % más.',
      affects: ['mine'],
      apply: (pl, T = 1) => { pl.synMine = (pl.synMine || 1) * (1 + 0.3 * T); pl.synMineDmg = (pl.synMineDmg || 1) * (1 + 0.2 * T); },
      max: 2, synW: 6 },
    { id: 'syn_dash', icon: 'boot', title: 'Embiste',
      desc: 'Tus embestidas pegan un 20 % más y recargan un 15 % más rápido.',
      affects: ['dash'],
      apply: pl => { pl.synDash = true; }, max: 1, synW: 6, noTier: true },
    { id: 'syn_orbit', icon: 'area', title: 'Órbita extra',
      desc: 'Los anillos de fuego ganan otra órbita por fuera. El resto de órbitas gana +1 orbe.',
      affects: ['orbit'],
      apply: pl => { pl.orbitAdd = (pl.orbitAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_turret', icon: 'area', title: 'Torreta extra',
      desc: '+1 torreta a la vez en los ataques de torreta. Homenaje Póstumo invoca un fantasma más.',
      affects: ['turret'],
      apply: pl => { pl.turretAdd = (pl.turretAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_multi', icon: 'shots', title: 'Ráfaga extra',
      desc: '+1 golpe mínimo y máximo en los ataques de varios golpes. Recurrente rebota entre enemigos al evolucionar.',
      affects: ['multihit'],
      apply: pl => { pl.multiAdd = (pl.multiAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_vortex', icon: 'area', title: 'Remolino extra',
      desc: '+1 remolino en cada lanzamiento de los ataques de remolino (aparece sobre el segundo enemigo más cercano) y atraen un 20 % más fuerte.',
      affects: ['vortex'],
      apply: pl => { pl.vortexAdd = (pl.vortexAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_meteor', icon: 'area', title: 'Lluvia extra',
      desc: '+1 meteoro en cada lanzamiento de los ataques de meteoro (Fuerza Lunar lo suelta sobre el segundo enemigo más cercano) y caen un 20 % más rápido.',
      affects: ['meteor'],
      apply: pl => { pl.meteorAdd = (pl.meteorAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_toxin', icon: 'area', title: 'Virulencia',
      desc: 'Tus ataques que envenenan o queman aplican +1 acumulación por golpe.',
      affects: ['contagion'],
      apply: pl => { pl.toxAdd = (pl.toxAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_blaze', icon: 'area', title: 'Incendio',
      desc: 'Los enemigos que mueren quemados pasan la mitad de sus quemaduras a los 2 enemigos más cercanos (+1 enemigo por mejora).',
      affects: ['burn'],
      apply: pl => { pl.blazeAdd = (pl.blazeAdd || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_mind', icon: 'area', title: 'Mente abierta',
      desc: 'La Confusión y el Desvarío duran 1 s más y el Desvarío pega un 30 % más.',
      affects: ['conf'],
      apply: pl => { pl.mindOpen = (pl.mindOpen || 0) + 1; }, max: 2, synW: 6, noTier: true },
    { id: 'syn_frenzy', icon: 'area', title: 'Frenesí',
      desc: 'Cada golpe de Dragón a un enemigo con menos del 30 % de vida te da 1 de Frenesí (máx. 5; se pierde 3 s después del último): +6 % de daño de Dragón y +3 % de velocidad por acumulación.',
      affects: ['finisher'],
      apply: pl => { pl.frenzyOn = true; }, max: 1, synW: 6, noTier: true },
    { id: 'syn_grit', icon: 'shield', title: 'Aguante',
      desc: 'La Revancha llega hasta 7 acumulaciones y dura 2 s más.',
      affects: ['grit'],
      apply: pl => { pl.gritPlus = 1; }, max: 1, synW: 6, noTier: true },
    { id: 'pspd', icon: 'shots', title: 'Impulso',
      desc: '+15% de velocidad de proyectil. Las órbitas giran más rápido.',
      affects: ['projectile', 'orbit'],
      apply: (pl, T = 1) => { pl.shotSpdMul = (pl.shotSpdMul || 1) * (1 + 0.15 * T); }, max: 6 },
    { id: 'syn_aura', icon: 'area', title: 'Aura amplia',
      desc: '+25 % de área en auras y rastros.',
      affects: ['aura', 'trail'],
      apply: (pl, T = 1) => { pl.synAura = (pl.synAura || 1) * (1 + 0.25 * T); }, max: 2, synW: 6 },
    { id: 'syn_cover', icon: 'fist', title: 'Cobertura',
      desc: '+12 % de daño con ataques que no son de tu tipo principal.',
      apply: (pl, T = 1) => { pl.synCover = (pl.synCover || 0) + T; }, max: 3, synW: 6 }
  ];

  /** Texto (ya traducido) de una mejora con los números multiplicados por el tier (T = multiplicador). */
  function statDesc(id, txt, T) {
    const s = STATS.find(x => x.id === id);
    if (!txt || !T || T === 1 || !s || s.noTier) return txt;
    const fmt = n => String(Math.round(n * 10) / 10).replace('.', ',').replace(/,0$/, '');
    const num = n => parseFloat(n.replace(',', '.'));
    return txt
      .replace(/^([+-])(\d+(?:[.,]\d+)?)(?!\d|[.,]?\d|\s?%)/, (a, sg, n) => sg + fmt(num(n) * T))
      .replace(/(\d+(?:[.,]\d+)?)(\s?%)/g, (a, n, u) => fmt(num(n) * T) + u);
  }
  function luckOf() { return ((G.Trainer && G.Trainer.run && G.Trainer.run.luck) || 0) + ((G.Game && G.Game.player && G.Game.player.luckAdd) || 0); }

  function hasKind(pl, kind) {
    return pl.allMoves().some(m => m.kind === kind);
  }
  function kindCount(pl, kind) {
    return pl.allMoves().filter(m => m.kind === kind).length;
  }
  function statOk(s, pl) {
    if (!s.affects) return true;
    const bag = pl.allMoves ? pl.allMoves() : [];
    return s.affects.some(tag => bag.some(m => G.Moves.hasTag(m, tag)));
  }

  /** Ataques actuales a los que aplica esta mejora (para pintarlos en la carta). */
  function hitMoves(s, pl) {
    if (!pl || !s || !pl.allMoves) return [];
    const bag = pl.allMoves();
    let list;
    if (s.id === 'syn_cover') {
      const prim = pl.mon && pl.mon.types && pl.mon.types[0];
      list = bag.filter(m => m.kind !== 'buff' && m.type && prim && m.type !== prim);
    } else if (s.affects) {
      list = bag.filter(m => m.kind !== 'buff' && s.affects.some(tag => G.Moves.hasTag(m, tag)));
    }
    else return [];
    return list.map(m => ({ id: m.id, name: m.name }));
  }

  function slotOfMove(id) { return G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff' ? 'buf' : 'dmg'; }
  function bagFull(pl, slot) {
    if (slot === 'buf') return pl.bufMoves.length >= pl.maxBuf;
    if (slot === 'stat') return Object.keys(pl.statLoad).length >= pl.maxStat;
    return pl.dmgMoves.length >= pl.maxDmg;
  }

  /** Construye el conjunto de cartas candidatas, con pesos. */
  function candidates(pl) {
    const out = [];

    // --- movimientos nuevos ---
    const taught = pl.allyLearnMoves ? [...pl.allyLearnMoves] : [];
    const runMon = (G.Mega && G.Mega.effectiveMon) ? G.Mega.effectiveMon(pl) : pl.mon;
    const pool = [...new Set(G.Moves.poolFor(runMon).concat(taught))].filter(id =>
      !pl.hasMove(id) && !(pl.banned && pl.banned.has(id)));
    const fitNote = (mon, cat) => {
      const st = G.U.playStats(mon, pl.shinyWanted, null, pl.masteryOn);
      const f = G.Stats.fit({ pa: st.pa, sa: st.sa, atk: st.atk }, cat);
      return f < 0.95 ? ` <span class="fit-low">Con ${mon.name} rinde un ${Math.round(f * 100)} %: pega mejor con ataques ${G.Stats.sideOf({ pa: st.pa, sa: st.sa }) === 'special' ? 'especiales' : 'físicos'}.</span>` : '';
    };
    const weight = id => { const d = G.Moves.BY_ID[id]; return G.Stats.fit(G.U.playStats(runMon, pl.shinyWanted, null, pl.masteryOn), d.cat) >= 0.999 ? 2 : 1; };
    for (const id of G.U.pickN(pool, 8)) {
      const d = G.Moves.BY_ID[id];
      if (!d) continue;
      const slot = slotOfMove(id);
      const full = bagFull(pl, slot);
      const same = d.kind ? kindCount(pl, d.kind) : 0;
      const kindW = same >= 2 ? 2 : same >= 1 ? 1.6 : 1;
      const tier = G.Rarity.roll(luckOf());
      out.push({
        w: (full ? 2 : 10) * weight(id) * kindW, type: 'new', key: 'new:' + id,
        icon: 'move:' + id, color: G.U.TYPE_COLOR[d.type],
        tag: G.U.TYPE_NAME[d.type] + (d.cat ? ' · ' + G.Stats.NAME[d.cat] : ''),
        title: d.name, desc: d.desc + fitNote(runMon, d.cat),
        slot, replace: full, id, tier, showTier: true, mechTags: G.Moves.tagsOf(d),
        apply: p => p.addMove(id, tier)
      });
    }

    const banned = id => !!(pl.banned && pl.banned.has(id));

    // --- evoluciones: movimiento al máximo + su condición cumplida ---
    const waiting = {};                   // stat -> movimiento que la espera para evolucionar
    for (const m of pl.moves) {
      if (banned(m.id)) continue;
      const ev = G.Moves.evoInfo(m, pl.statsTaken);
      if (!ev) continue;
      if (!ev.ready) { waiting[ev.needs] = m; continue; }
      out.push({
        w: 40, type: 'evo', key: 'evo:' + m.id, id: m.id, tier: m.tier | 0, showTier: true,
        icon: 'move:' + m.id, color: '#ffd23f', tag: 'EVOLUCIÓN',
        title: m.name, desc: ev.text, mechTags: G.Moves.tagsOf(m),
        apply: p => {
          G.Moves.evolve(m);
          G.FX.ring(p.x, p.y, 8, 120, '#ffd23f', 0.8, 6);
          G.FX.burst(p.x, p.y - p.bodyH * 0.5, '#ffe14d', 40, 240);
          G.Audio.sfx('legend');
          G.Progress.event('evolve', { move: m.id });
        }
      });
    }

    // --- mejoras de movimientos que ya tienes ---
    for (const m of pl.moves) {
      if (banned(m.id)) continue;
      const txt = G.Moves.nextUpText(m);
      if (!txt) continue;
      out.push({
        w: 8, type: 'up', key: 'up:' + m.id, id: m.id, tier: m.tier | 0, showTier: true,
        icon: 'move:' + m.id, color: G.U.TYPE_COLOR[m.type],
        tag: 'Nv.' + m.lvl + ' > ' + (m.lvl + 1),
        title: m.name, desc: txt, mechTags: G.Moves.tagsOf(m),
        apply: () => G.Moves.levelUp(m)
      });
    }

    // --- stats ---
    // Las que desbloquean una evolución salen siempre y con aviso.
    // Cada mejora tiene un tope de veces (`max`). Baya Zidra no ocupa hueco.
    // Un tipo nuevo con los huecos llenos sale al 20 % y sustituye.
    const room = s => !s.max || (pl.statsTaken[s.id] || 0) < s.max;
    const pickStats = G.U.pickN(STATS.filter(s => !waiting[s.id] && room(s) && statOk(s, pl)), 5).concat(STATS.filter(s => waiting[s.id]));
    const movesFull = bagFull(pl, 'dmg') && bagFull(pl, 'buf');
    const statsFull = bagFull(pl, 'stat');
    for (const s of pickStats) {
      const evoFor = waiting[s.id];
      const isNew = s.id !== 'heal' && !pl.statLoad[s.id];
      const replace = isNew && statsFull;
      let w = evoFor ? 14 : s.synW ? s.synW : movesFull ? 7 : 4;
      if (replace && !evoFor) w *= 0.2;
      const tier = s.noTier ? 0 : G.Rarity.roll(luckOf());
      out.push({
        w, type: 'stat', key: 'stat:' + s.id,
        icon: s.icon, color: evoFor ? '#ffd23f' : '#8fa3c4', tag: evoFor ? 'Evoluciona ' + evoFor.name : 'Mejora',
        title: s.title, desc: s.desc,
        slot: s.id === 'heal' ? null : 'stat', replace, id: s.id, tier, showTier: !s.noTier,
        hits: hitMoves(s, pl),
        mechTags: s.affects ? s.affects.slice() : [],
        apply: p => p.takeStat(s, tier)
      });
    }

    return out;
  }

  /** Devuelve 3 cartas distintas, elegidas por peso. */
  function offer(pl, n = 3) {
    const pool = candidates(pl);
    const picked = [];
    const used = new Set();
    // Si hay una evolución lista, su carta dorada sale siempre.
    const evo = pool.findIndex(c => c.type === 'evo');
    if (evo >= 0) { const c = pool.splice(evo, 1)[0]; used.add(c.key); picked.push(c); }

    while (picked.length < n && pool.length) {
      const total = pool.reduce((a, c) => a + c.w, 0);
      let r = Math.random() * total, idx = 0;
      for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { idx = i; break; } }
      const c = pool.splice(idx, 1)[0];
      if (used.has(c.key)) continue;
      used.add(c.key);
      picked.push(c);
    }
    return picked;
  }

  return { offer, STATS, statDesc };
})();
