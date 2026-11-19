/* ============ moves/rock.js — ataques de tipo Pedra ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).rock = {
  raw: [
    { id: 'rock-throw', name: 'Lanzarrocas', type: 'rock', kind: 'projectile',
      desc: 'Pedrusco pesado que empuja al enemigo.',
      cd: 0.7, dmg: 24, speed: 260, count: 1, spread: 0.12, pierce: 0, life: 1.4, size: 9, knock: 90 },

    { id: 'rock-slide', name: 'Avalancha', type: 'rock', kind: 'meteor',
      desc: 'Caen rocas del cielo sobre los enemigos cercanos.',
      cd: 1.3, dmg: 21, count: 3, radius: 46, knock: 50 },     // (12-10-2026: era 26; mataba el doble que la media)

    { id: 'rock-tomb', name: 'Tumba Rocas', type: 'rock', kind: 'stun',
      desc: 'Caen rocas donde avisa el suelo y dejan atrapados a los que pilla.',
      cd: 1.7, dmg: 31, radius: 56, stun: 0.9 },

    { id: 'ancient-power', name: 'Poder Pasado', type: 'rock', kind: 'orbit',
      desc: 'Rocas antiguas que giran a tu alrededor.',
      cd: 0.28, dmg: 13, count: 3, radius: 70, speed: 2.6, size: 9 },

    { id: 'power-gem', name: 'Joya de Luz', type: 'rock', kind: 'bounce',
      desc: 'Un destello de gema que rebota de enemigo en enemigo.',
      cd: 0.66, dmg: 11, speed: 320, count: 1, life: 1.6, size: 8, bounce: 3 },

    { id: 'rock-polish', name: 'Pulimento', type: 'rock', kind: 'buff',
      desc: 'Aura de equipo: acumula VELOCIDAD.',
      cd: 0.80, stat: 'spd', amount: 0.12, dur: 7, stacks: 5 },

    { id: 'sandstorm', name: 'Tormenta Arena', type: 'rock', kind: 'buff',
      desc: 'Aura de equipo: potencia Roca y un poco de DEFENSA (más en arena).',
      cd: 0.90, stats: { def: 0.04 }, typeBoost: { rock: 0.08 }, dur: 7, stacks: 5, wx: { sand: 1.25 } },
  ],
  physical: ['rock-throw', 'rock-slide', 'rock-tomb'],
  evo: {
    'rock-throw': ['Roca Afilada', 'atk'],
    'rock-slide': ['Trampa Rocas', 'cd'],
    'rock-tomb': ['Testarazo', 'hp'],
    'ancient-power': ['Tormenta de Diamantes', 'def'],
    'power-gem': ['Rayo Meteórico', 'atk']
  },
  evoMods: {

  }
};
