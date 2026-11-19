/* ============ moves/normal.js — ataques de tipo Normal ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).normal = {
  raw: [
    { id: 'tackle', name: 'Placaje', type: 'normal', kind: 'melee',
      desc: 'Embiste en arco a todo lo que tengas delante.',
      cd: 0.50, dmg: 13, radius: 48, arc: 1.7, knock: 90 },

    { id: 'quick-attack', name: 'Ataque Rápido', type: 'normal', kind: 'dash',
      desc: 'Cruzas como un rayo hacia el enemigo y golpeas todo el camino.',
      cd: 0.75, dmg: 20, radius: 110, width: 34, knock: 40 },

    // Universales (poolFor los da a cualquiera, aunque sean tipo Normal).
    { id: 'work-up', name: 'Avivar', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y especial.',
      cd: 0.85, stats: { patk: 0.08, satk: 0.08 }, dur: 7, stacks: 5 },

    { id: 'defense-curl', name: 'Rizo Defensa', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: acumula reducción de daño recibido.',
      cd: 0.85, stat: 'def', amount: 0.07, dur: 7, stacks: 5 },

    { id: 'wish', name: 'Deseo', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: a los 3 s empieza a regenerar vida (fuerte).',
      cd: 0.90, stat: 'regen', amount: 2.4, dur: 8, stacks: 4, delay: 3 },

    // Sólo tipo Normal.
    { id: 'swords-dance', name: 'Danza Espada', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico.',
      cd: 0.85, stat: 'patk', amount: 0.13, dur: 7, stacks: 5 },

    { id: 'belly-drum', name: 'Tambor', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: gran ATAQUE físico. Tú pagas un 0,2 % de tu vida actual por nivel (p. ej. nivel 10 → 2 %).',
      cd: 1.00, stat: 'patk', amount: 0.20, dur: 7, stacks: 4, hpCostPerLevel: 0.002 },

    { id: 'body-slam', name: 'Golpe Cuerpo', type: 'normal', kind: 'melee',
      desc: 'Placaje con todo el peso: lento, corto y brutal.',
      cd: 0.95, dmg: 30, radius: 46, arc: 2.2, knock: 140 },

    { id: 'hyper-voice', name: 'Vozarrón', type: 'normal', kind: 'nova',
      desc: 'Onda sonora que sale en todas direcciones.',
      cd: 1.15, dmg: 12, speed: 260, count: 9, pierce: 1, life: 0.9, size: 7 },

    { id: 'substitute', name: 'Sustituto', type: 'normal', kind: 'turret',
      desc: 'Un muñeco que se queda disparando por ti.',
      cd: 4.0, dmg: 14, rate: 0.4, dur: 6, count: 1, range: 280, speed: 320, size: 6 },

    { id: 'hyper-beam', name: 'Hiperrayo', type: 'normal', kind: 'charge',
      desc: 'Se carga un momento y suelta un rayo enorme que lo atraviesa todo.',
      cd: 2.2, charge: 0.75, dmg: 58, radius: 300, width: 44 },

    { id: 'rapid-spin', name: 'Giro Rápido', type: 'normal', kind: 'spin',
      desc: 'Giras sobre ti mismo golpeando todo lo que te rodea varias veces.',
      cd: 1.0, dmg: 9, count: 3, radius: 62 },
  ],
  physical: ['tackle', 'quick-attack', 'body-slam', 'substitute', 'rapid-spin'],
  evo: {
    'tackle': ['Derribo', 'hp'],
    'quick-attack': ['Velocidad Extrema', 'spd'],
    'body-slam': ['Gigaimpacto', 'atk'],
    'hyper-voice': ['Alboroto', 'cd'],
    'substitute': ['Doble Equipo', 'def'],
    'hyper-beam': ['Rayo Prisma', 'atk'],
    'rapid-spin': ['Triataque', 'spd']
  },
  evoMods: {

  }
};
