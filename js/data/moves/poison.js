/* ============ moves/poison.js — ataques de tipo Veneno ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).poison = {
  raw: [
    { id: 'sludge', name: 'Residuos', type: 'poison', kind: 'projectile',
      desc: 'Lodo tóxico que envenena al impactar.',
      cd: 0.60, dmg: 17, speed: 290, count: 1, spread: 0.12, pierce: 0, life: 1.5, size: 8, poison: 1 },

    { id: 'poison-sting', name: 'Picotazo Veneno', type: 'poison', kind: 'projectile',
      desc: 'Aguijón rápido que envenena.',
      cd: 0.34, dmg: 8, speed: 420, count: 1, spread: 0.08, pierce: 0, life: 1.0, size: 4, poison: 1 },

    { id: 'toxic', name: 'Tóxico', type: 'poison', kind: 'trail',
      desc: 'Vas dejando charcos de veneno que intoxican a quien los pisa.',
      cd: 0.3, dmg: 6, radius: 26, dur: 3, poison: 1 },

    { id: 'toxic-spikes', name: 'Púas Tóxicas', type: 'poison', kind: 'mine',
      desc: 'Púas venenosas que envenenan mucho al estallar.',
      cd: 1.1, dmg: 11, count: 2, radius: 56, dur: 8, poison: 2 },

    { id: 'acid-spray', name: 'Bomba Ácida', type: 'poison', kind: 'bounce',
      desc: 'Un chorro ácido que salta entre enemigos y los envenena.',
      cd: 0.66, dmg: 8, speed: 310, life: 1.6, size: 7, bounce: 3, poison: 1 },

    { id: 'acid-armor', name: 'Armadura Ácida', type: 'poison', kind: 'buff',
      desc: 'Aura de equipo: acumula mucha DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.10, dur: 7, stacks: 5 },

    { id: 'coil', name: 'Enrosque', type: 'poison', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y DEFENSA.',
      cd: 0.85, stats: { patk: 0.08, def: 0.05 }, dur: 7, stacks: 5 },
  ],
  physical: ['poison-sting', 'toxic-spikes'],
  evo: {
    'sludge': ['Bomba Lodo', 'atk'],
    'poison-sting': ['Puya Nociva', 'spd'],
    'toxic': ['Gas Venenoso', 'rgn'],
    'toxic-spikes': ['Lanza Mugre', 'rgn'],
    'acid-spray': ['Onda Tóxica', 'rgn']
  },
  evoMods: {

  }
};
