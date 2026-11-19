/* ============ moves/psychic.js — ataques de tipo Psíquico ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).psychic = {
  raw: [
    // (11-10-2026: -22/-30 % de daño y persiguen menos; llenaban el ranking.)
    { id: 'confusion', name: 'Confusión', type: 'psychic', kind: 'projectile',
      desc: 'Onda que persigue sola a su objetivo.',
      cd: 0.58, dmg: 13, speed: 280, count: 1, spread: 0.1, pierce: 0, life: 2.2, size: 8, homing: 2.0 },

    { id: 'psybeam', name: 'Psicorrayo', type: 'psychic', kind: 'beam',
      desc: 'Rayo psíquico ancho y contundente.',
      cd: 1.15, dmg: 17, radius: 215, width: 40 },

    { id: 'psychic', name: 'Psíquico', type: 'psychic', kind: 'nova',
      desc: 'Estallido mental radial que busca enemigos.',
      cd: 1.35, dmg: 10, speed: 230, count: 12, pierce: 1, life: 1.6, size: 7, homing: 1.0 },

    { id: 'psycho-cut', name: 'Psicocorte', type: 'psychic', kind: 'boomerang',
      desc: 'Cuchillas psíquicas que vuelven a ti.',
      cd: 0.8, dmg: 9, speed: 360, count: 2, spread: 0.6, radius: 200, size: 7 },

    { id: 'extrasensory', name: 'Paranormal', type: 'psychic', kind: 'shove',
      desc: 'Una onda mental que daña y aparta a todos los que tienes cerca.',
      cd: 1.2, dmg: 16, radius: 92, knock: 320 },

    { id: 'mist-ball', name: 'Bola Neblina', type: 'psychic', kind: 'homing',
      desc: 'Una bola de bruma que persigue al enemigo y le frena.',
      cd: 0.55, dmg: 13, speed: 270, life: 2.0, size: 8, homing: 5, slow: 0.3 },

    { id: 'calm-mind', name: 'Paz Mental', type: 'psychic', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial y DEFENSA.',
      cd: 0.85, stats: { satk: 0.10, def: 0.05 }, dur: 7, stacks: 5 },

    { id: 'cosmic-power', name: 'Masa Cósmica', type: 'psychic', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.09, dur: 7, stacks: 5 },
  ],
  physical: ['psycho-cut'],
  evo: {
    'confusion': ['Psicocarga', 'cd'],
    'psybeam': ['Premonición', 'atk'],
    'psychic': ['Vasta Fuerza', 'mag'],
    'psycho-cut': ['Psicocolmillo', 'cd'],
    'extrasensory': ['Psicoonda', 'def'],
    'mist-ball': ['Resplandor', 'cd']
  },
  evoMods: {

  }
};
