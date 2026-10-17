/* ============ trainer.js — mejoras permanentes del entrenador ============
 * Se compran con Pokémonedas en Mejoras > Entrenador. Valen en TODAS las
 * partidas, con cualquier compañero (a diferencia de data/upgrades.js).
 * `run` es la foto de las perks al empezar la run (el mapa en cooperativo
 * usa el chestMul del anfitrión para que todos vean los mismos baúles).
 * En PvP no cuentan: todos juegan como si no tuvieran ninguna.
 */
G.Trainer = (() => {
  const LIST = [
    { id: 'shiny',  icon: 'shiny',  name: 'Suerte shiny',      unit: '+1/4096 de shiny salvaje',              max: 5, base: 400, grow: 1.55 },
    { id: 'ticket', icon: 'ticket', name: 'Suerte de tickets', unit: '+15% tickets en combate',               max: 5, base: 350, grow: 1.5 },
    { id: 'chest',  icon: 'chest',  name: 'Cazatesoros',       unit: '+20% baúles en el mapa',                max: 5, base: 280, grow: 1.5 },
    { id: 'cards4', icon: 'cards',  name: 'Oferta extra',      unit: '+8% de 4 cartas al subir de nivel',     max: 5, base: 450, grow: 1.55 },
    { id: 'double', icon: 'bond',   name: 'Elección doble',    unit: '+4% de elegir dos cartas',              max: 5, base: 500, grow: 1.6 },
    { id: 'reroll', icon: 'up',     name: 'Cambio extra',      unit: '+1 cambio de cartas por run',           max: 3, base: 400, grow: 1.7 },
    { id: 'map',    icon: 'chest',  name: 'Mapa del tesoro',   unit: '+256 px de radar de baúles',            max: 5, base: 320, grow: 1.5 },
    { id: 'eye',    icon: 'shiny',  name: 'Ojo de águila',     unit: '+50 px de aviso shiny',                 max: 5, base: 300, grow: 1.5 },
    { id: 'tmag',   icon: 'magnet', name: 'Imán de tickets',   unit: '+25% recogida de tickets',              max: 5, base: 260, grow: 1.5 },
    { id: 'start',  icon: 'coin',   name: 'Arranque',          unit: '+20 Pokémonedas al empezar',            max: 5, base: 240, grow: 1.55 }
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
      shinyBonus: L('shiny') / 4096,
      ticketMul: 1 + L('ticket') * 0.15,
      chestMul: 1 + L('chest') * 0.20,
      cards4: L('cards4') * 0.08,
      double: L('double') * 0.04,
      rerolls: L('reroll'),
      mapRange: L('map') ? 512 + L('map') * 256 : 0,
      shinyPad: L('eye') * 50,
      ticketMagnet: 1 + L('tmag') * 0.25,
      startCoins: L('start') * 20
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

  return {
    LIST, BY, cost, perks, current, snapshot, cardCount,
    get run() { return run; },
    set run(v) { run = v; }
  };
})();
