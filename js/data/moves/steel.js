/* ============ moves/steel.js — ataques de tipo Aço ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).steel = {
  raw: [
    { id: 'metal-claw', name: 'Garra Metal', type: 'steel', kind: 'melee',
      desc: 'Zarpazo de acero en arco.',
      cd: 0.5, dmg: 15, radius: 50, arc: 1.6, knock: 60 },

    { id: 'flash-cannon', name: 'Foco Resplandor', type: 'steel', kind: 'beam',
      desc: 'Rayo de luz metálica que perfora.',
      cd: 1.05, dmg: 23, radius: 220, width: 30 },

    { id: 'meteor-mash', name: 'Puño Meteoro', type: 'steel', kind: 'meteor',
      desc: 'Dos meteoros de acero que aplastan donde caen.',
      cd: 1.4, dmg: 34, count: 2, radius: 54, knock: 80 },

    { id: 'mirror-shot', name: 'Disparo Espejo', type: 'steel', kind: 'bounce',
      desc: 'Un destello metálico que rebota entre los enemigos.',
      cd: 0.64, dmg: 10, speed: 340, count: 1, life: 1.6, size: 7, bounce: 3 },

    { id: 'gyro-ball', name: 'Giro Bola', type: 'steel', kind: 'spin',
      desc: 'Giras como una bola de acero golpeando todo alrededor.',
      cd: 1.05, dmg: 12, count: 3, radius: 60 },

    { id: 'iron-defense', name: 'Defensa Férrea', type: 'steel', kind: 'buff',
      desc: 'Aura de equipo: acumula mucha DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.11, dur: 7, stacks: 5 },

    { id: 'shift-gear', name: 'Cambio de Marcha', type: 'steel', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y VELOCIDAD.',
      cd: 0.80, stats: { patk: 0.08, spd: 0.10 }, dur: 7, stacks: 5 },
  ],
  physical: ['metal-claw', 'meteor-mash', 'gyro-ball'],
  evo: {
    'metal-claw': ['Cabeza de Hierro', 'atk'],
    'flash-cannon': ['Rayo Metálico', 'def'],
    'meteor-mash': ['Bomba Imán', 'atk'],
    'mirror-shot': ['Metaláser', 'atk'],
    'gyro-ball': ['Cuerpo Pesado', 'def']
  },
  evoMods: {

  }
};
