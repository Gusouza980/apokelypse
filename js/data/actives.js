/* ============ actives.js (datos) — ítems activos: catálogo, rarezas y drops ============
 * Consumibles de la run (no equipables, ver data/items.js para esos). Los
 * sueltan élites, invasiones y legendarios de grieta; se guardan en la bolsa
 * (pl.actives) y se usan con 1..N o con un toque. La lógica está en
 * systems/actives.js y la interfaz en ui/actives-ui.js.
 *
 *   kind  'instant' | 'timed' (dura `dur` s) | 'target' (abre un selector) | 'special' (no se usa a mano)
 */
G.ActiveItems = (() => {
  const RARITY = {
    common: { id: 'common', name: 'Común', color: '#9fb1c9', order: 0 },
    rare:   { id: 'rare',   name: 'Raro',  color: '#4fb4ff', order: 1 },
    epic:   { id: 'epic',   name: 'Épico', color: '#c47bff', order: 2 },
    legend: { id: 'legend', name: 'Legendario', color: '#ffcb3d', order: 3 }
  };

  const LIST = [
    { id: 'rarecandy', icon: 'act_candy', rarity: 'epic', kind: 'target',
      name: 'Caramelo Raro', desc: 'Sube un nivel de rareza a un ataque o potenciador a tu elección.' },
    { id: 'rock_sun', icon: 'act_rock_sun', rarity: 'common', kind: 'instant', weather: 'sun', dur: 45,
      name: 'Roca Calor', desc: 'Fuerza el Sol abrasador durante 45 s.' },
    { id: 'rock_rain', icon: 'act_rock_rain', rarity: 'common', kind: 'instant', weather: 'rain', dur: 45,
      name: 'Roca Húmeda', desc: 'Fuerza la Lluvia durante 45 s.' },
    { id: 'rock_sand', icon: 'act_rock_sand', rarity: 'common', kind: 'instant', weather: 'sand', dur: 45,
      name: 'Roca Suave', desc: 'Fuerza la Tormenta de arena durante 45 s.' },
    { id: 'rock_snow', icon: 'act_rock_snow', rarity: 'common', kind: 'instant', weather: 'snow', dur: 45,
      name: 'Roca Hielo', desc: 'Fuerza la Nevada durante 45 s.' },
    { id: 'lure', icon: 'act_lure', rarity: 'common', kind: 'timed', dur: 60,
      name: 'Cebo Dorado', desc: 'Durante 60 s caen aturdidos 4 veces más Pokémon, la captura de ayudantes sube un 20% y la de legendarios un 10%.' },
    { id: 'shield', icon: 'act_shield', rarity: 'rare', kind: 'timed', dur: 5,
      name: 'Escudo Brillante', desc: 'Eres invulnerable durante 5 s.' },
    { id: 'xspeed', icon: 'act_bolt', rarity: 'common', kind: 'timed', dur: 10,
      name: 'X Velocidad', desc: 'Durante 10 s tus recargas bajan un 40%.' },
    { id: 'flash', icon: 'act_flash', rarity: 'rare', kind: 'instant',
      name: 'Bomba Destello', desc: 'Un destello aturde 4 s a todos los salvajes cercanos. No afecta a los jefes.' },
    { id: 'potion', icon: 'act_potion', rarity: 'common', kind: 'instant',
      name: 'Superpoción', desc: 'Recuperas el 50% de tu vida máxima.' },
    { id: 'vacuum', icon: 'act_magnet', rarity: 'common', kind: 'instant',
      name: 'Superimán', desc: 'Atrae todos los orbes y objetos del mapa.' },
    { id: 'masterball', icon: 'act_master', rarity: 'legend', kind: 'special',
      name: 'Master Ball', desc: 'Al vencer a un legendario de grieta puedes usarla: captura segura (100%).' }
  ];
  const BY = {};
  for (const it of LIST) BY[it.id] = it;

  /** Probabilidad de que caiga algo (se multiplica por la perk de olfato, tope 0,95). */
  const DROP = {
    elite:    { chance: 0.012, extra: 0,    master: 0,     w: { common: 70, rare: 25, epic: 5 } },
    invasion: { chance: 0.55,  extra: 0.15, master: 0.015, w: { common: 40, rare: 40, epic: 20 } },
    legend:   { chance: 0.70,  extra: 0.25, master: 0.04,  w: { common: 35, rare: 40, epic: 25 } }
  };

  function rarityOf(id) { return RARITY[(BY[id] || {}).rarity] || RARITY.common; }

  function pickWeighted(weights, skip) {
    const pool = LIST.filter(it => weights[it.rarity] && it.id !== skip);
    const total = pool.reduce((s, it) => s + weights[it.rarity], 0);
    let r = Math.random() * total;
    for (const it of pool) { r -= weights[it.rarity]; if (r <= 0) return it.id; }
    return pool.length ? pool[0].id : null;
  }

  /** Sortea un ítem para una fuente ('elite' | 'invasion' | 'legend'). `haveMaster`: ya llevas una Master Ball. */
  function roll(source, haveMaster) {
    const d = DROP[source];
    if (!d) return null;
    if (!haveMaster && Math.random() < d.master) return 'masterball';
    return pickWeighted(d.w);
  }

  return { LIST, BY, RARITY, DROP, rarityOf, roll };
})();
