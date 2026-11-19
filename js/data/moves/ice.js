/* ============ moves/ice.js — ataques de tipo Gelo ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).ice = {
  raw: [
    { id: 'ice-beam', name: 'Rayo Hielo', type: 'ice', kind: 'beam',
      desc: 'Rayo helado que congela casi del todo.',
      cd: 1.1, dmg: 20, radius: 220, width: 30, slow: 0.7 },

    { id: 'powder-snow', name: 'Nieve Polvo', type: 'ice', kind: 'aura',
      desc: 'Ventisca a tu alrededor que ralentiza.',
      cd: 0.55, dmg: 8, radius: 76, slow: 0.45 },

    { id: 'hail', name: 'Granizo', type: 'ice', kind: 'meteor',
      desc: 'Bolas de hielo caen sobre los enemigos y los frenan.',
      cd: 1.2, dmg: 18, count: 4, radius: 40, slow: 0.4 },

    { id: 'ice-shard', name: 'Canto Helado', type: 'ice', kind: 'homing',
      desc: 'Esquirlas rapidísimas que persiguen al enemigo.',
      cd: 0.32, dmg: 9, speed: 380, life: 1.5, size: 6, homing: 7 },

    { id: 'freeze-dry', name: 'Liofilización', type: 'ice', kind: 'stun',
      desc: 'Un frío repentino que avisa en el suelo y deja congelados a los que pilla.',
      cd: 1.6, dmg: 24, radius: 60, stun: 1.0 },

    { id: 'snowscape', name: 'Paisaje Nevado', type: 'ice', kind: 'buff',
      desc: 'Aura de equipo: potencia Hielo y un poco de DEFENSA (más si nieva).',
      cd: 0.90, stats: { def: 0.04 }, typeBoost: { ice: 0.08 }, dur: 7, stacks: 5, wx: { snow: 1.25 } },

    { id: 'aurora-veil', name: 'Velo Aurora', type: 'ice', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA (más si nieva).',
      cd: 0.90, stat: 'def', amount: 0.10, dur: 7, stacks: 5, wx: { snow: 1.25 } },
  ],
  physical: ['ice-shard'],
  evo: {
    'ice-beam': ['Ventisca', 'atk'],
    'powder-snow': ['Viento Hielo', 'spd'],
    'hail': ['Alud', 'cd'],
    'ice-shard': ['Carámbano', 'cd'],
    'freeze-dry': ['Frío Polar', 'atk']
  },
  evoMods: {

  }
};
