/* ============ moves/electric.js — ataques de tipo Elétrico ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).electric = {
  raw: [
    { id: 'thunder-shock', name: 'Impactrueno', type: 'electric', kind: 'projectile',
      desc: 'Descarga rapidísima que atraviesa varios enemigos.',
      cd: 0.40, dmg: 13, speed: 480, count: 1, spread: 0.08, pierce: 2, life: 1.1, size: 5 },

    { id: 'discharge', name: 'Chispazo', type: 'electric', kind: 'aura',
      desc: 'Campo eléctrico permanente alrededor de ti.',
      cd: 0.45, dmg: 8, radius: 70 },

    { id: 'thunderbolt', name: 'Rayo', type: 'electric', kind: 'chain',
      desc: 'Un rayo que salta de un enemigo a otro.',
      cd: 0.95, dmg: 21, count: 4, radius: 140 },

    { id: 'thunder-wave', name: 'Onda Trueno', type: 'electric', kind: 'stun',
      desc: 'Una descarga que sale de ti hacia delante y paraliza a los que pilla.',
      cd: 1.6, dmg: 22, radius: 102, stun: 1.0 },

    { id: 'electro-ball', name: 'Bola Voltio', type: 'electric', kind: 'bounce',
      desc: 'Una bola eléctrica que salta de enemigo en enemigo.',
      cd: 0.62, dmg: 10, speed: 340, count: 1, life: 1.6, size: 7, bounce: 3 },

    { id: 'charge', name: 'Carga', type: 'electric', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial y un poco de DEFENSA.',
      cd: 0.85, stats: { satk: 0.10, def: 0.04 }, dur: 7, stacks: 5 },

    { id: 'electric-terrain', name: 'Terreno Eléctrico', type: 'electric', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes Eléctricos.',
      cd: 0.90, typeBoost: { electric: 0.09 }, dur: 7, stacks: 5 },
  ],
  physical: [],
  evo: {
    'thunder-shock': ['Trueno', 'atk'],
    'discharge': ['Campo Eléctrico', 'def'],
    'thunderbolt': ['Electrocañón', 'cd'],
    'thunder-wave': ['Voltio Cruel', 'atk'],
    'electro-ball': ['Chispa', 'spd']
  },
  evoMods: {

  }
};
