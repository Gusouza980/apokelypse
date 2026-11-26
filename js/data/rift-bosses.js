/* ============ rift-bosses.js — lendários de fenda com arena e kit únicos ============
 * Chaves ES em name/desc para i18n. Só entram lendários com ficha aqui.
 */
G.RiftBosses = (() => {
  /** @type {Record<number, object>} */
  const BY_DEX = {
    144: {
      dex: 144,
      arenaKey: 'articuno',
      music: 'rift',
      attacks: [
        { id: 'rajada', minPhase: 1, name: 'Rajada de Nieve',
          desc: 'Cono de nevasca que gira persiguiendo al jugador y se detiene en las rocas o en el borde.' },
        { id: 'estilhacos', minPhase: 1, name: 'Estilhaços de Hielo',
          desc: 'Golpes de hielo en 360°, uno por vez y rápido; paran en la roca o en el borde.' },
        { id: 'tornados', minPhase: 2, name: 'Tornados de Hielo',
          desc: 'Tres columnas de hielo se mueven por separado y arrastran a quien entra en el alcance.' },
        { id: 'estacas', minPhase: 2, name: 'Estacas de Hielo',
          desc: 'La arena se divide en cuatro sectores: aviso, estacas, golpe fuerte y daño continuo; con tres llenos, se abre una salida.' },
        { id: 'cierre-helado', minPhase: 3, name: 'Cierre Helado',
          desc: 'Las estacas vuelven más rápido y el cuarto sector queda menos tiempo libre antes del cierre.' }
      ],
      intro: { stormSec: 1.25, freezeSec: 1.85, dive0Sec: 3.55, dive1Sec: 7.15 }
    },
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
          desc: 'Los surcos de la plataforma se cargan y electrocutan; solo las losas entre los surcos son seguras.' }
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
      intro: { dur: 33.4 }
    },
    // Templo psíquico. Fase 1: Abanico. Fase 2: astillas, fintas y anillos. Fase 3: ruptura.
    151: {
      dex: 151,
      arenaKey: 'mew',
      music: 'rift',
      attacks: [
        { id: 'abanico', minPhase: 1, name: 'Abanico Psíquico',
          desc: 'Flota y te sigue con la mirada. Un círculo rosa aparece bajo él y unas líneas estrechas se abren en abanico. Mantiene la mira un instante y dispara varios rayos. El ancho y la cantidad cambian.' },
        { id: 'astillas', minPhase: 2, name: 'Astillas Telequinéticas',
          desc: 'Levanta una mano. Dos o tres cristales avisan la línea y disparan astillas. Un pilar de piedra en medio rompe el tiro.' },
        { id: 'fintas', minPhase: 2, name: 'Fintas de Mew',
          desc: 'Crea dos o tres copias. Solo la verdadera tiene sombra nítida y marca un círculo antes de la embestida.' },
        { id: 'anillos', minPhase: 2, name: 'Onda de Anillos',
          desc: 'Cada onda avisa una abertura y la siguiente la cambia de sitio. Hay que cruzar el hueco. El borde no siempre salva.' },
        { id: 'ruptura', minPhase: 3, name: 'Ruptura del Árbol del Inicio',
          desc: 'Sube al centro y se queda quieto. La luz baja, los cristales laten y el suelo se levanta. Al abrir los brazos, una onda cruza la arena: un bloque o un cristal grande la corta y, después de protegerte, se rompe.' }
      ],
      intro: { dur: 31.6 }
    },
    // Torre de cristal sobre obsidiana. A entrada é própria; a luta segue a IA genérica.
    244: {
      dex: 244,
      arenaKey: 'entei',
      music: 'rift',
      attacks: [],
      intro: { dur: 27 }
    },
    // Platô de monólitos. A entrada é própria; a luta segue a IA genérica.
    243: {
      dex: 243,
      arenaKey: 'raikou',
      music: 'rift',
      attacks: [],
      intro: { dur: 17.8 }
    },
    // Praça lunar de águas puras. A entrada é própria; a luta segue a IA genérica.
    245: {
      dex: 245,
      arenaKey: 'suicune',
      music: 'rift',
      attacks: [],
      intro: { dur: 26.4 }
    },
    // Plataforma de pedra no meio do oceano. A entrada é própria; a luta segue a IA genérica.
    382: {
      dex: 382,
      arenaKey: 'kyogre',
      music: 'rift',
      attacks: [],
      intro: { dur: 38 }
    },
    // Cratera de basalto. A entrada é própria; a luta segue a IA genérica.
    383: {
      dex: 383,
      arenaKey: 'groudon',
      music: 'rift',
      attacks: [],
      intro: { dur: 37.4 }
    },
    // Câmara de arenito sob o deserto. A entrada é própria; a luta segue a IA genérica.
    377: {
      dex: 377,
      arenaKey: 'regirock',
      music: 'rift',
      attacks: [],
      intro: { dur: 38.4 }
    },
    // Câmara de gelo numa ilha remota. A entrada é própria; a luta segue a IA genérica.
    378: {
      dex: 378,
      arenaKey: 'regice',
      music: 'rift',
      attacks: [],
      intro: { dur: 40.8 }
    },
    // Tumba de aço e pedra. A entrada é própria; a luta segue a IA genérica.
    379: {
      dex: 379,
      arenaKey: 'registeel',
      music: 'rift',
      attacks: [],
      intro: { dur: 38.8 }
    },
    // Altar do arco-íris. A entrada é própria; a luta segue a IA genérica.
    250: {
      dex: 250,
      arenaKey: 'hooh',
      music: 'rift',
      attacks: [],
      intro: { dur: 30.4 }
    },
    // Praça de canais de Altomare. Luta dupla: Latios (381) lidera e traz Latias (380) como parceira;
    // a entrada é uma só e a luta segue a IA genérica nos dois. Os dois podem ser capturados no fim.
    381: {
      dex: 381,
      arenaKey: 'lati',
      music: 'rift',
      partner: 380,
      attacks: [],
      intro: { dur: 38.4 }
    },
    380: {
      dex: 380,
      arenaKey: 'lati',
      music: 'rift',
      lead: 381,
      attacks: [],
      intro: { dur: 38.4 }
    },
    // Palco do festival dos mil desejos. A entrada é própria; a luta segue a IA genérica.
    385: {
      dex: 385,
      arenaKey: 'jirachi',
      music: 'rift',
      attacks: [],
      intro: { dur: 43 }
    },
    // Anfiteatro das Estações. A entrada é própria; a luta segue a IA genérica.
    716: {
      dex: 716,
      arenaKey: 'xerneas',
      music: 'rift',
      attacks: [],
      intro: { dur: 45.2 }
    },
    // Bacia do Eclipse: lago-espelho no alto de um planalto. A entrada é própria; a luta segue a IA genérica.
    717: {
      dex: 717,
      arenaKey: 'yveltal',
      music: 'rift',
      attacks: [],
      intro: { dur: 36.6 }
    },
    // Cânion do Segundo Parado: disco de pedra entre rio e cascata. A entrada é própria; a luta segue a IA genérica.
    483: {
      dex: 483,
      arenaKey: 'dialga',
      music: 'rift',
      attacks: [],
      intro: { dur: 38.4 }
    },
    // Praça das Distâncias Quebradas: plataforma suspensa num vazio, com quatro janelas de paisagens. A entrada é própria; a luta segue a IA genérica.
    484: {
      dex: 484,
      arenaKey: 'palkia',
      music: 'rift',
      attacks: [],
      intro: { dur: 40.6 }
    },
    // Salão das Três Âncoras: observatório circular com três anéis (rocha, gelo, aço). A entrada é própria; a luta segue a IA genérica.
    486: {
      dex: 486,
      arenaKey: 'regigigas',
      music: 'rift',
      attacks: [],
      intro: { dur: 53 }
    },
    // Círculo do Avesso: plataforma de obsidiana-espelho num céu roxo dobrado ao meio. A entrada é própria; a luta segue a IA genérica.
    487: {
      dex: 487,
      arenaKey: 'giratina',
      music: 'rift',
      attacks: [],
      intro: { dur: 46.2 }
    },
    // Clareira de pedra. A entrada é própria; a luta segue a IA genérica.
    251: {
      dex: 251,
      arenaKey: 'celebi',
      music: 'rift',
      attacks: [],
      intro: { dur: 20 }
    }
  };

  function byDex(dex) { return BY_DEX[+dex] || null; }
  function attacksForPhase(dex, phase) {
    const b = byDex(dex);
    if (!b) return [];
    return b.attacks.filter(a => a.minPhase <= (phase || 1));
  }

  /** Parceira de luta dupla (Latios → Latias) ou 0. */
  function partnerOf(dex) { const b = byDex(dex); return (b && b.partner) || 0; }
  /** A que não lidera a arena: não entra no sorteio da fenda (Latias vem junto com Latios). */
  function isPartner(dex) { const b = byDex(dex); return !!(b && b.lead); }
  /** Sem voar (colide com paredes e coberturas, os tiros os alcançam). */
  const GROUNDED = [251, 244, 243, 245, 382, 383, 377, 378, 379, 380, 381, 385, 716, 717, 483, 484, 486, 487];
  function isGrounded(dex) { return GROUNDED.indexOf(+dex) >= 0; }

  return { byDex, attacksForPhase, BY_DEX, partnerOf, isPartner, isGrounded };
})();