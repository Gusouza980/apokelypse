/* ============ rift-bosses.js — lendários de fenda com arena e kit únicos ============
 * Chaves ES em name/desc para i18n. Só entram lendários com ficha aqui.
 */
G.RiftBosses = (() => {
  /** @type {Record<number, object>} */
  const BY_DEX = {
    145: {
      dex: 145,
      arenaKey: 'zapdos',
      music: 'rift',
      attacks: [
        { id: 'thundershock', minPhase: 1, name: 'Thundershock',
          desc: 'Quince líneas de aviso en el suelo. Tras unos segundos, rayos amarillos salen de Zapdos por esas marcas y se detienen en las rocas.' },
        { id: 'drill-peck', minPhase: 1, name: 'Bico Broca',
          desc: 'Vuelo rápido en línea recta hacia el jugador con embestida fuerte.' },
        { id: 'thunderbolt', minPhase: 2, name: 'Thunderbolt',
          desc: 'Varios rayos caen por la arena; una sombra avisa donde caerán.' },
        { id: 'zap-cannon', minPhase: 2, name: 'Canhão Zap',
          desc: 'Bolas eléctricas grandes que persiguen al jugador y se detienen en las rocas.' },
        { id: 'high-voltage', minPhase: 3, name: 'High-Voltage Siege',
          desc: 'El agua de la arena brilla y electrocuta; solo los parches secos son seguros.' }
      ],
      intro: { darkSec: 2.4, thunderBolts: 4, descendSec: 5.5 }
    },
    146: {
      dex: 146,
      arenaKey: 'moltres',
      music: 'rift',
      attacks: [
        { id: 'llamarada', minPhase: 1, name: 'Llamarada',
          desc: 'Tres líneas de aviso en el suelo. Tras un momento, llamaradas salen de Moltres por esas marcas y se detienen en las rocas.' },
        { id: 'tornado', minPhase: 1, name: 'Tornado de Fuego',
          desc: 'Un tornado de fuego cruza el cráter. Si entras en el círculo, te arrastra al centro. Sólo una embestida te saca.' },
        { id: 'fisura', minPhase: 2, name: 'Fisura',
          desc: 'Las grietas de lava se encienden desde el foso hacia el centro. El suelo abierto, entre las grietas, aguanta.' },
        { id: 'pluma', minPhase: 2, name: 'Pluma Ígnea',
          desc: 'Dos plumas de fuego planean en curva y dejan un rastro que quema. No persiguen: esquiva el camino.' },
        { id: 'incendio', minPhase: 3, name: 'Incendio',
          desc: 'El sector donde está el jugador se enciende. El centro se calienta después. La salida es un puente u otro sector.' }
      ],
      intro: { darkSec: 2.2, descendSec: 5.2, meteors: 8 }
    }
  };

  function byDex(dex) { return BY_DEX[+dex] || null; }
  function attacksForPhase(dex, phase) {
    const b = byDex(dex);
    if (!b) return [];
    return b.attacks.filter(a => a.minPhase <= (phase || 1));
  }

  return { byDex, attacksForPhase, BY_DEX };
})();