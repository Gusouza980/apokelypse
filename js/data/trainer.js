/* ============ trainer.js — mejoras permanentes del entrenador ============
 * Se compran con Pokémonedas en Mejoras > Entrenador. Valen en TODAS las
 * partidas, con cualquier compañero (a diferencia de data/upgrades.js).
 * `run` es la foto de las perks al empezar la run (el mapa en cooperativo
 * usa el chestMul del anfitrión para que todos vean los mismos baúles).
 * En PvP no cuentan: todos juegan como si no tuvieran ninguna.
 */
G.Trainer = (() => {
  const LIST = [
    { id: 'shiny',  icon: 'shiny',  name: 'Suerte shiny',      unit: '+0,2/4096 de shiny salvaje',             max: 5, base: 2000, grow: 1.85 },
    { id: 'ticket', icon: 'ticket', name: 'Suerte de tickets', unit: '+25% tickets en combate',               max: 5, base: 1750, grow: 1.8 },
    { id: 'chest',  icon: 'chest',  name: 'Cazatesoros',       unit: '+35% baúles en el mapa',                max: 5, base: 1500, grow: 1.8 },
    { id: 'cards4', icon: 'cards',  name: 'Oferta extra',      unit: '+14% de 4 cartas al subir de nivel',    max: 5, base: 2250, grow: 1.85 },
    { id: 'double', icon: 'bond',   name: 'Elección doble',    unit: '+8% de elegir dos cartas',              max: 5, base: 2500, grow: 1.9 },
    { id: 'magnet', icon: 'magnet', name: 'Imán',              unit: '+12% recogida de orbes y objetos',      max: 6,  base: 1500, grow: 1.80 },
    { id: 'coins',  icon: 'coin',   name: 'Fortuna',           unit: '+8% Pokémonedas',                       max: 8,  base: 1600, grow: 1.85 },
    { id: 'reroll', icon: 'up',     name: 'Cambio de cartas',  unit: '+1 cambio de cartas de nivel por run',  max: 5,  base: 2000, grow: 2.0 },
    { id: 'ban',    icon: 'ban',    name: 'Veto',              unit: '+1 veto de carta por run',              max: 3,  base: 2200, grow: 1.95 },
    { id: 'map',    icon: 'chest',  name: 'Mapa del tesoro',   unit: '+400 px de radar de baúles',            max: 5, base: 1600, grow: 1.8 },
    { id: 'eye',    icon: 'shiny',  name: 'Ojo de águila',     unit: '+90 px de aviso shiny',                 max: 5, base: 1500, grow: 1.8 },
    { id: 'tmag',   icon: 'magnet', name: 'Imán de tickets',   unit: '+40% recogida de tickets',              max: 5, base: 1500, grow: 1.8 },
    { id: 'start',  icon: 'coin',   name: 'Arranque',          unit: '+40 Pokémonedas al empezar',            max: 5, base: 1500, grow: 1.85 },
    { id: 'ally',      icon: 'bond',   name: 'Entrenamiento de ayudantes', unit: '+10% eficiencia de ayudantes (ataques y potenciadores)', max: 5, base: 1750, grow: 1.85 },
    { id: 'allycap',   icon: 'bond',   name: 'Suerte de captura',          unit: '+2% de captura de ayudante',                            max: 5, base: 1750, grow: 1.85 },
    { id: 'catchspd',  icon: 'ball',   name: 'Captura veloz',              unit: '+20% velocidad de la animación de captura',             max: 5, base: 1800, grow: 1.85 },
    { id: 'allytier',  icon: 'shiny',  name: 'Ojo para ayudantes',         unit: '+3% hacia rareza mayor del ayudante',                   max: 5, base: 1900, grow: 1.85 },
    { id: 'allytrait', icon: 'ticket', name: 'Vínculos finos',             unit: '+3% hacia rareza mayor del vínculo',                    max: 5, base: 1900, grow: 1.85 },
    { id: 'gachaball', icon: 'ball4', name: 'Mano experta del gacha',     unit: '+3% hacia bola mejor en el gacha',                      max: 5, base: 1900, grow: 1.85 },
    { id: 'legcap',    icon: 'bond',   name: 'Cazador de grietas',         unit: '+5% captura de legendarios en grieta',                  max: 4, base: 2100, grow: 1.85 },
    { id: 'megabracelet', icon: 'bond',  name: 'Megapulsera', unit: 'Permite megaevolucionar si cumples el resto', max: 1, base: 10000, grow: 1 },
    { id: 'megaluck',     icon: 'shiny', name: 'Suerte de megapiedra', unit: '+0,16% de megapiedra al vencer la línea', max: 5, base: 2000, grow: 1.85 },
    { id: 'luck', icon: 'shiny', name: 'Suerte de rareza', unit: 'Más probabilidad de rarezas altas en las cartas de nivel', max: 5, base: 2600, grow: 1.9 },
    { id: 'slots', icon: 'bag', name: 'Bolsa grande', unit: '+1 hueco para ítems activos', max: 3, base: 3000, grow: 2.1 },
    { id: 'pokepoints', icon: 'ppoint', name: 'Poképuntos', unit: '+2000 Poképuntos por Pokémon (se gastan antes que las Pokémonedas)', max: 6, base: 3000, grow: 1.9 },
    { id: 'heldslots', icon: 'bag', name: 'Bolsillos de objeto', unit: '+1 hueco de objeto equipable', max: 3, base: 6000, grow: 2.2 },
    { id: 'itemluck', icon: 'shiny', name: 'Olfato de tesoro', unit: '+15% de probabilidad de ítem activo', max: 5, base: 1800, grow: 1.85 }
  ];
  const BY = {};
  for (const u of LIST) BY[u.id] = u;

  let run = null;

  function cost(id, lvl) {
    const u = BY[id];
    return Math.round(u.base * Math.pow(u.grow, lvl) / 10) * 10;
  }

  function perks(levels = {}) {
    const L = id => Math.max(0, Math.min(BY[id].max, Math.floor(+levels[id] || 0)));
    return {
      shinyBonus: L('shiny') * 0.2 / 4096,
      ticketMul: 1 + L('ticket') * 0.25,
      chestMul: 1 + L('chest') * 0.35,
      cards4: L('cards4') * 0.14,
      double: L('double') * 0.08,
      magnetMul: 1 + L('magnet') * 0.12,
      coinMul: 1 + L('coins') * 0.08,
      rerolls: L('reroll'),
      bans: L('ban'),
      mapRange: L('map') ? 1400 + L('map') * 400 : 0,
      shinyPad: L('eye') * 90,
      ticketMagnet: 1 + L('tmag') * 0.40,
      startCoins: L('start') * 40,
      allyEff: 0.50 + L('ally') * 0.10,
      allyCapture: L('allycap') * 0.02,
      allyTierShift: L('allytier'),
      allyTraitShift: L('allytrait'),
      gachaBallShift: L('gachaball'),
      legCapture: L('legcap') * 0.05,
      megaBracelet: L('megabracelet'),
      megaDrop: L('megaluck') * 0.0016,
      catchSpeed: 1 + L('catchspd') * 0.20,
      luck: L('luck'),
      bagSlots: 3 + L('slots'),
      heldSlots: 1 + L('heldslots'),
      ppPool: L('pokepoints') * 2000,
      itemLuck: 1 + L('itemluck') * 0.15
    };
  }

  function current() { return perks((G.DB.save && G.DB.save.tupg) || {}); }

  /** Foto al empezar la run. En PvP, ninguna perk de entrenador. */
  function snapshot(coop) {
    if (coop && coop.pvp) return perks({});
    const mine = current();
    if (!coop) return mine;
    return Object.assign({}, mine, { chestMul: coop.chestMul || mine.chestMul });
  }

  /** 3 cartas, o 4 si salta la perk de oferta extra. */
  function cardCount() {
    return Math.random() < ((run && run.cards4) || 0) ? 4 : 3;
  }

  /**
   * Multiplicador de la cinemática de Pokébola (1 = normal). Foto de la run.
   * En cooperativo y al espectar se queda en 1 para que todos vean el mismo tiempo.
   */
  function catchAnimMul() {
    if (!run) return 1;
    if (G.Coop && G.Coop.active) return 1;
    if (G.Watch && G.Watch.viewing) return 1;
    const m = +run.catchSpeed;
    return m > 1 ? m : 1;
  }

  return {
    LIST, BY, cost, perks, current, snapshot, cardCount, catchAnimMul,
    get run() { return run; },
    set run(v) { run = v; }
  };
})();
