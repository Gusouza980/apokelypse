/* ============ moves/ghost.js — ataques de tipo Fantasma ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).ghost = {
  raw: [
    { id: 'lick', name: 'Lengüetazo', type: 'ghost', kind: 'melee',
      desc: 'Lametazo espectral que paraliza un poco.',
      cd: 0.48, dmg: 12, radius: 48, arc: 1.8, slow: 0.4 },

    { id: 'shadow-ball', name: 'Bola Sombra', type: 'ghost', kind: 'projectile',
      desc: 'Esfera oscura que atraviesa a varios.',
      cd: 0.66, dmg: 19, speed: 280, count: 1, spread: 0.1, pierce: 2, life: 1.6, size: 9 },

    { id: 'hex', name: 'Infortunio', type: 'ghost', kind: 'chain',
      desc: 'Una llama fantasmal brota bajo el enemigo y se propaga a los cercanos. Mucho más daño si están quemados, envenenados o frenados.',
      cd: 0.9, dmg: 17, count: 4, radius: 150, hex: 1.7 },

    { id: 'shadow-sneak', name: 'Sombra Vil', type: 'ghost', kind: 'homing',
      desc: 'Una sombra que se arrastra por el suelo y sube bajo el enemigo para dañarlo.',
      cd: 0.45, dmg: 14, speed: 300, life: 1.8, size: 7, homing: 6 },

    { id: 'ominous-wind', name: 'Viento Aciago', type: 'ghost', kind: 'vortex',
      desc: 'Un viento maldito que arremolina a los enemigos y los va dañando.',
      cd: 3.0, dmg: 9, radius: 74, dur: 2.6, pull: 140 },

    { id: 'last-respects', name: 'Homenaje Póstumo', type: 'ghost', kind: 'turret', ladder: 'summon',
      desc: 'Invoca pequeños fantasmas que persiguen a los enemigos y los golpean con la lengua durante un rato.',
      cd: 6.0, dmg: 10, count: 2, dur: 7, radius: 38, rate: 0.85, speed: 125 },

    { id: 'shadow-bone', name: 'Hueso Sombra', type: 'ghost', kind: 'projectile', ladder: 'bonefling',
      desc: 'Un hueso etéreo y desgastado que se astilla al impactar.',
      cd: 0.95, dmg: 22, speed: 330, count: 1, spread: 0.12, pierce: 0, life: 1.3, size: 8 },

    { id: 'spectral-thief', name: 'Ladrón Espectral', type: 'ghost', kind: 'dash', ladder: 'thief',
      desc: 'Te escondes en el suelo, corres como una sombra y saltas bajo el enemigo golpeando en área. Cada uso aumenta el daño.',
      cd: 2.4, dmg: 20, radius: 54, dist: 190, stacks: 5, dur: 3 },

    { id: 'curse', name: 'Maldición', type: 'ghost', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE físico. Tú pagas un 0,1 % de tu vida actual por nivel (p. ej. nivel 10 → 1 %).',
      cd: 0.95, stat: 'patk', amount: 0.13, dur: 7, stacks: 5, hpCostPerLevel: 0.001 },

    { id: 'phantom-force', name: 'Paso Fantasma', type: 'ghost', kind: 'buff',
      desc: 'Aura de equipo: acumula VELOCIDAD y DEFENSA.',
      cd: 0.85, stats: { spd: 0.08, def: 0.05 }, dur: 7, stacks: 5 },
  ],
  physical: ['lick', 'shadow-sneak', 'last-respects', 'shadow-bone', 'spectral-thief'],
  evo: {
    'lick': ['Puño Sombra', 'atk'],
    'shadow-ball': ['Golpe Fantasma', 'cd'],
    'hex': ['Poltergeist', 'mag'],
    'shadow-sneak': ['Garra Umbría', 'cd'],
    'ominous-wind': ['Golpe Umbrío', 'mag'],
    'last-respects': ['Homenaje Póstumo', 'syn_turret'],
    'shadow-bone': ['Hueso Sombra', 'shots'],
    'spectral-thief': ['Ladrón Espectral', 'spd']
  },
  evoMods: {
    'lick':           { t: '+30% alcance, +10% daño y la lengua da 3 latigazos rápidos seguidos', m: { dmg: 1.1, radius: 1.3, rapid: 3 } },
    'shadow-ball':    { t: '×1,6 daño, +1 proyectil y pequeñas explosiones en área al llegar al límite del alcance', m: { dmg: 1.6, count: 1, edgeBlast: 1 } },
    'hex':            { t: '×1,5 daño y deja al enemigo ardiendo 4 s, con el daño completo en cada tick (hasta 4 acumulaciones)', m: { dmg: 1.5, curse: 4 } },
    'shadow-sneak':   { t: '×1,6 daño, +1 proyectil y la sombra rebota entre hasta 5 enemigos cercanos, prendiéndoles la llama fantasma', m: { dmg: 1.6, count: 1, bounce: 4, flame: 1 } },
    'ominous-wind':   { t: '×1,6 daño, +20% de radio y una explosión al final del remolino: más daño cuantos más enemigos atrape', m: { dmg: 1.6, radius: 1.2, endBlast: 1 } },
    'last-respects':  { t: '×1,3 daño, +50% de área de ataque (golpea también a los cercanos) y atacan más rápido', m: { dmg: 1.3, radius: 1.5, rate: 0.7, splash: 1 } },
    'shadow-bone':    { t: '×1,6 daño, +2 proyectiles y el hueso se parte al impactar: las astillas dañan a los enemigos de detrás en cono', m: { dmg: 1.6, count: 2, splinter: 1 } },
    'spectral-thief': { t: '×1,2 daño y una copia sombría ataca contigo: el golpe cae dos veces', m: { dmg: 1.2, twin: 1 } }
  }
};
