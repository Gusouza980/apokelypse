/* ============ rarity.js — rareza (tier) de las cartas de subida de nivel ============
 * Común → Incomún → Raro → Épico → Legendario. El tier se sortea cuando la carta
 * aparece y multiplica los números base del movimiento y sus mejoras (ver
 * moves.js: applyTierBase / applyMods). La Suerte del entrenador desplaza el
 * sorteo hacia los tiers altos.
 * (G.Tiers son las dificultades de la run; esto es otra cosa.)
 */
G.Rarity = (() => {
  const LIST = [
    { id: 0, key: 'common',    name: 'Común',     mult: 1.0, color: '#9fb1c9', weight: 70 },
    { id: 1, key: 'uncommon',  name: 'Poco común', mult: 1.1, color: '#5fe08a', weight: 20 },
    { id: 2, key: 'rare',      name: 'Raro',      mult: 1.2, color: '#4fb4ff', weight: 7 },
    { id: 3, key: 'epic',      name: 'Épico',     mult: 1.3, color: '#c47bff', weight: 2.5 },
    { id: 4, key: 'legendary', name: 'Legendario', mult: 1.4, color: '#ffcb3d', weight: 0.5 }
  ];
  /** Cada punto de Suerte multiplica el peso del tier i por LUCK_STEP^i. */
  const LUCK_STEP = 1.15;

  function mult(t) { const r = LIST[t | 0]; return r ? r.mult : 1; }
  function info(t) { return LIST[t | 0] || LIST[0]; }

  /** Probabilidades (0..1) de cada tier para una Suerte dada. */
  function odds(luck) {
    const k = Math.pow(LUCK_STEP, Math.max(0, luck || 0));
    const w = LIST.map((r, i) => r.weight * Math.pow(k, i));
    const total = w.reduce((a, b) => a + b, 0);
    return w.map(x => x / total);
  }

  /** Sortea un tier (0-4). `G.Rarity.force` fija el tier (pruebas con ?dev). */
  function roll(luck) {
    if (G.Rarity.force != null) return G.Rarity.force | 0;
    const p = odds(luck);
    let r = Math.random();
    for (let i = 0; i < p.length; i++) { r -= p[i]; if (r <= 0) return i; }
    return 0;
  }

  return { LIST, odds, roll, mult, info, force: null, LUCK_STEP };
})();
