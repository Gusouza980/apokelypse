/* ============ moves/fire.js — ataques de tipo Fogo ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).fire = {
  raw: [
    { id: 'ember', name: 'Ascuas', type: 'fire', kind: 'projectile',
      desc: 'Bola de fuego al enemigo más cercano.',
      cd: 0.52, dmg: 18, speed: 310, count: 1, spread: 0.12, pierce: 0, life: 1.6, size: 7, burn: 1 },

    { id: 'flamethrower', name: 'Lanzallamas', type: 'fire', kind: 'jet',
      desc: 'Sostiene un gran lanza llamas un instante; quema lo que toca.',
      cd: 1.05, dmg: 9, radius: 118, width: 22, dur: 0.46, rate: 0.085, burn: 1 },

    { id: 'fire-spin', name: 'Giro Fuego', type: 'fire', kind: 'orbit',
      desc: 'Llamas que giran a tu alrededor. Defensa constante.',
      cd: 0.30, dmg: 14, count: 3, radius: 62, speed: 2.4, size: 9, burn: 1 },

    { id: 'heat-wave', name: 'Onda Ígnea', type: 'fire', kind: 'pulse',
      desc: 'Una onda de fuego sale de ti, se abre en 360° y quema todo el camino.',
      cd: 1.25, dmg: 13, radius: 60, burn: 1 },

    { id: 'will-o-wisp', name: 'Fuego Fatuo', type: 'fire', kind: 'turret',
      desc: 'Deja una llama flotante que dispara sola y quema.',
      cd: 3.5, dmg: 15, rate: 0.55, dur: 6, count: 1, range: 300, speed: 300, size: 7, burn: 1 },

    { id: 'flame-wheel', name: 'Rueda Fuego', type: 'fire', kind: 'trail',
      desc: 'Corres envuelto en fuego y dejas un rastro de llamas.',
      cd: 0.28, dmg: 10, radius: 28, dur: 2.6, burn: 1 },

    { id: 'flame-charge', name: 'Nitrocarga', type: 'fire', kind: 'dash',
      desc: 'Te lanzas envuelto en llamas y quemas todo el camino.',
      cd: 0.8, dmg: 19, radius: 115, width: 36, burn: 1 },

    { id: 'sunny-day', name: 'Día Soleado', type: 'fire', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes de Fuego (más si hay sol).',
      cd: 0.90, typeBoost: { fire: 0.10 }, dur: 7, stacks: 5, wx: { sun: 1.25 } },

    { id: 'morning-sun', name: 'Sol Matinal', type: 'fire', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más si hay sol).',
      cd: 0.90, stat: 'regen', amount: 1.7, dur: 8, stacks: 4, wx: { sun: 1.25 } },
  ],
  physical: ['flame-wheel', 'flame-charge'],
  evo: {
    'ember': ['Llamarada', 'atk'],
    'flamethrower': ['Sofoco', 'cd'],
    'fire-spin': ['Fuego Sagrado', 'rgn'],
    'heat-wave': ['Erupción', 'hp'],
    'will-o-wisp': ['Infierno', 'cd'],
    'flame-wheel': ['Envite Ígneo', 'spd'],
    'flame-charge': ['Golpe Calor', 'spd']
  },
  evoMods: {

  }
};
