/* ============ levelup.js — las tres cartas de subida de nivel ============
 * Tipos de carta:
 *   new   aprender un movimiento nuevo (si el tipo está lleno, sale raro y sustituye)
 *   up    mejorar un movimiento que ya tienes
 *   stat  mejora permanente de la run (huecos únicos; Baya Zidra no ocupa)
 */
G.LevelUp = (() => {

  const STATS = [
    { id: 'hp',   icon: 'heart', title: 'Vigor',        desc: '+20 de vida máxima (y la recupera).',
      apply: pl => pl.addMaxHp(20) },
    { id: 'atk',  icon: 'fist', title: 'Potencia',     desc: '+10% de daño con todos los movimientos.',
      apply: pl => pl.atkMul *= 1.10, max: 40 },
    { id: 'spd',  icon: 'boot', title: 'Carrera',      desc: '+7% de velocidad de movimiento.',
      apply: pl => pl.spdMul *= 1.07, max: 8 },
    { id: 'cd',   icon: 'clock', title: 'Reflejos',     desc: '-8% de recarga en todos los movimientos.',
      apply: pl => pl.cdMul *= 0.92, max: 10 },
    { id: 'def',  icon: 'shield', title: 'Coraza',       desc: '+6% de reducción de daño recibido.',
      apply: pl => pl.dmgReduce = Math.min(0.7, pl.dmgReduce + 0.06), max: 12 },
    { id: 'rgn',  icon: 'sprout', title: 'Síntesis',     desc: '+0.9 de vida regenerada por segundo.',
      apply: pl => pl.regenFlat += 0.9 },
    { id: 'mag',  icon: 'magnet', title: 'Imán',         desc: '+30% de radio de recogida de experiencia.',
      apply: pl => pl.magnet *= 1.30, max: 6 },
    { id: 'xp',   icon: 'book', title: 'Aprendizaje',  desc: '+12% de experiencia ganada.',
      apply: pl => pl.xpMul *= 1.12, max: 8 },
    { id: 'heal', icon: 'berry', title: 'Baya Zidra',   desc: 'Recupera el 45% de tu vida ahora mismo.',
      apply: pl => pl.heal(pl.maxHp * 0.45) },
    { id: 'area', icon: 'area',  title: 'Extensión',    desc: '+12% de área en todos los ataques.',
      apply: pl => pl.radiusMul *= 1.12, max: 8 },
    { id: 'shots', icon: 'shots', title: 'Andanada',    desc: '+1 proyectil en los ataques que disparan.',
      apply: pl => pl.countAdd += 1, max: 3 }
  ];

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
    const pool = G.Moves.poolFor(pl.mon).filter(id =>
      !pl.hasMove(id) && !(pl.banned && pl.banned.has(id)));
    const fitNote = (mon, cat) => {
      const st = G.U.playStats(mon, pl.shinyWanted, null, pl.masteryOn);
      const f = G.Stats.fit({ pa: st.pa, sa: st.sa, atk: st.atk }, cat);
      return f < 0.95 ? ` <span class="fit-low">Con ${mon.name} rinde un ${Math.round(f * 100)} %: pega mejor con ataques ${G.Stats.sideOf({ pa: st.pa, sa: st.sa }) === 'special' ? 'especiales' : 'físicos'}.</span>` : '';
    };
    const weight = id => { const d = G.Moves.BY_ID[id]; return G.Stats.fit(G.U.playStats(pl.mon, pl.shinyWanted, null, pl.masteryOn), d.cat) >= 0.999 ? 2 : 1; };
    for (const id of G.U.pickN(pool, 8)) {
      const d = G.Moves.BY_ID[id];
      if (!d) continue;
      const slot = slotOfMove(id);
      const full = bagFull(pl, slot);
      out.push({
        w: (full ? 2 : 10) * weight(id), type: 'new', key: 'new:' + id,
        icon: 'move:' + id, color: G.U.TYPE_COLOR[d.type],
        tag: G.U.TYPE_NAME[d.type] + (d.cat ? ' · ' + G.Stats.NAME[d.cat] : ''),
        title: d.name, desc: d.desc + fitNote(pl.mon, d.cat),
        slot, replace: full, id,
        apply: p => p.addMove(id)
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
        w: 40, type: 'evo', key: 'evo:' + m.id, id: m.id,
        icon: 'move:' + m.id, color: '#ffd23f', tag: 'EVOLUCIÓN',
        title: m.name + ' → ' + ev.name, desc: ev.text,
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
        w: 8, type: 'up', key: 'up:' + m.id, id: m.id,
        icon: 'move:' + m.id, color: G.U.TYPE_COLOR[m.type],
        tag: 'Nv.' + m.lvl + ' > ' + (m.lvl + 1),
        title: m.name, desc: txt,
        apply: () => G.Moves.levelUp(m)
      });
    }

    // --- stats ---
    // Las que desbloquean una evolución salen siempre y con aviso.
    // Cada mejora tiene un tope de veces (`max`). Baya Zidra no ocupa hueco.
    // Un tipo nuevo con los huecos llenos sale al 20 % y sustituye.
    const room = s => !s.max || (pl.statsTaken[s.id] || 0) < s.max;
    const pickStats = G.U.pickN(STATS.filter(s => !waiting[s.id] && room(s)), 5).concat(STATS.filter(s => waiting[s.id]));
    const movesFull = bagFull(pl, 'dmg') && bagFull(pl, 'buf');
    const statsFull = bagFull(pl, 'stat');
    for (const s of pickStats) {
      const evoFor = waiting[s.id];
      const isNew = s.id !== 'heal' && !pl.statLoad[s.id];
      const replace = isNew && statsFull;
      let w = evoFor ? 14 : movesFull ? 7 : 4;
      if (replace && !evoFor) w *= 0.2;
      out.push({
        w, type: 'stat', key: 'stat:' + s.id,
        icon: s.icon, color: evoFor ? '#ffd23f' : '#8fa3c4', tag: evoFor ? 'Evoluciona ' + evoFor.name : 'Mejora',
        title: s.title, desc: s.desc,
        slot: s.id === 'heal' ? null : 'stat', replace, id: s.id,
        apply: p => p.takeStat(s)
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

  return { offer, STATS };
})();
