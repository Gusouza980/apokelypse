/* ============ vitamins.js — recompensa al saltar cartas de nivel ============
 * Bonus flat a stats base solo durante la run (ver Player.vitaminStacks).
 */
G.Vitamins = (() => {
  const ATK_MUL = 0.01;

  const LIST = [
    { id: 'hp_up', title: 'Más PS', desc: '+5 PS base en esta run.',
      sprite: 'assets/items/hp-up.png', color: '#ff6b8a',
      applyOnce(p) { p.addMaxHp(5); } },
    { id: 'protein', title: 'Proteína', desc: '+0,01× al multiplicador de Ataque (físico) en esta run.',
      sprite: 'assets/items/protein.png', color: '#e85d5d',
      applyOnce(p) { p.basePa += ATK_MUL; } },
    { id: 'iron', title: 'Hierro', desc: '+1 Defensa base en esta run.',
      sprite: 'assets/items/iron.png', color: '#8fa3c4',
      applyOnce(p) { p.df += 1; } },
    { id: 'calcium', title: 'Calcio', desc: '+0,01× al multiplicador de At. Especial en esta run.',
      sprite: 'assets/items/calcium.png', color: '#7b9cff',
      applyOnce(p) { p.baseSa += ATK_MUL; } },
    { id: 'zinc', title: 'Zinc', desc: '+1 Defensa Especial base en esta run.',
      sprite: 'assets/items/zinc.png', color: '#9b8cff',
      applyOnce(p) { p.sd += 1; } },
    { id: 'carbos', title: 'Carbos', desc: '+1 Velocidad base en esta run.',
      sprite: 'assets/items/carbos.png', color: '#ffd23f',
      applyOnce(p) { p.baseSpd += 1; } }
  ];
  const BY = {};
  for (const v of LIST) BY[v.id] = v;

  /** Ataque de referencia (max. físico / especial), igual que al montar el compañero. */
  function syncBaseAtk(pl) {
    if (!pl) return;
    const pa = pl.basePa != null ? pl.basePa : pl.baseAtk;
    const sa = pl.baseSa != null ? pl.baseSa : pl.baseAtk;
    pl.baseAtk = Math.round(Math.max(pa, sa) * 100) / 100;
  }

  const IDENTITY = [
    { id: 'rr_tok', title: 'Cambio extra', desc: '+1 cambio de cartas en esta run.',
      color: '#5fe08a', icon: 'up',
      applyOnce(p) { p.rerollTok = (p.rerollTok || 0) + 1; } },
    { id: 'ban_tok', title: 'Veto extra', desc: '+1 veto de carta en esta run.',
      color: '#ff5f6d', icon: 'ban',
      applyOnce(p) { p.banTok = (p.banTok || 0) + 1; } },
    { id: 'bitter', title: 'Baya amarga', desc: 'Recuperas el 25 % de la vida, pero −8 % de daño el resto de la run.',
      color: '#c86bdc', icon: 'berry',
      applyOnce(p) { p.heal(p.maxHp * 0.25); p.atkMul *= 0.92; } }
  ];

  function rollPair() {
    return G.U.pickN(LIST, 2);
  }

  /** ~92 % vitaminas; ~8 % cambio/veto/baya con contraprestación. */
  function rollSkip() {
    if (Math.random() < 0.08) return G.U.pickN(IDENTITY, 2);
    return rollPair();
  }

  function apply(pl, id) {
    const v = BY[id];
    if (!v || !pl) return;
    pl.vitaminStacks = pl.vitaminStacks || {};
    pl.vitaminStacks[id] = (pl.vitaminStacks[id] || 0) + 1;
    v.applyOnce(pl);
    syncBaseAtk(pl);
  }

  /** Tras evolucionar: las bases vienen del dex; se vuelven a sumar los flat de vitaminas. */
  function reapplyFlats(pl) {
    if (!pl || !pl.vitaminStacks) return;
    const s = pl.vitaminStacks;
    pl.basePa += (s.protein || 0) * ATK_MUL;
    pl.baseSa += (s.calcium || 0) * ATK_MUL;
    pl.df += (s.iron || 0);
    pl.sd += (s.zinc || 0);
    pl.baseSpd += (s.carbos || 0);
    syncBaseAtk(pl);
  }

  function hpBonus(pl) {
    return ((pl && pl.vitaminStacks && pl.vitaminStacks.hp_up) || 0) * 5;
  }

  /** Flat acumulado por stat (para la pausa). */
  function stackBonus(pl) {
    const s = (pl && pl.vitaminStacks) || {};
    return {
      hp: (s.hp_up || 0) * 5,
      atk: (s.protein || 0) * ATK_MUL,
      df: s.iron || 0,
      sa: (s.calcium || 0) * ATK_MUL,
      sd: s.zinc || 0,
      spd: s.carbos || 0
    };
  }

  for (const v of IDENTITY) BY[v.id] = v;

  return { LIST, IDENTITY, BY, ATK_MUL, rollPair, rollSkip, apply, reapplyFlats, hpBonus, stackBonus };
})();
