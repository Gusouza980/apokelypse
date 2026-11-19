/* ============ moves/fairy.js — ataques de tipo Fada ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).fairy = {
  raw: [
    { id: 'fairy-wind', name: 'Viento Feérico', type: 'fairy', kind: 'nova',
      desc: 'Brisa mágica en todas direcciones.',
      cd: 1.0, dmg: 11, speed: 230, count: 10, pierce: 0, life: 1.2, size: 7 },

    { id: 'dazzling-gleam', name: 'Brillo Mágico', type: 'fairy', kind: 'aura',
      desc: 'Destello a tu alrededor.',
      cd: 0.5, dmg: 9, radius: 72 },

    { id: 'draining-kiss', name: 'Beso Drenaje', type: 'fairy', kind: 'homing',
      desc: 'Un beso que persigue al enemigo y te cura un poco al darle.',
      cd: 0.55, dmg: 13, speed: 280, life: 2.0, size: 7, homing: 5, drain: 1 },

    { id: 'play-rough', name: 'Carantoña', type: 'fairy', kind: 'melee',
      desc: 'Un ataque juguetón pero muy fuerte en arco.',
      cd: 0.6, dmg: 22, radius: 50, arc: 2.0, knock: 60 },

    { id: 'disarming-voice', name: 'Voz Cautivadora', type: 'fairy', kind: 'shove',
      desc: 'Un grito encantador que daña y aparta a los que tienes cerca.',
      cd: 1.15, dmg: 15, radius: 94, knock: 300 },

    { id: 'geomancy', name: 'Geocontrol', type: 'fairy', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE especial, DEFENSA y VELOCIDAD (más lento).',
      cd: 1.20, stats: { satk: 0.08, def: 0.04, spd: 0.08 }, dur: 7, stacks: 5 },

    { id: 'moonlight', name: 'Luz de Luna', type: 'fairy', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más con sol, menos con lluvia).',
      cd: 0.90, stat: 'regen', amount: 1.7, dur: 8, stacks: 4, wx: { sun: 1.25, rain: 0.85 } }
  ],
  physical: ['play-rough'],
  evo: {
    'fairy-wind': ['Fuerza Lunar', 'atk'],
    'dazzling-gleam': ['Campo de Niebla', 'rgn'],
    'draining-kiss': ['Luz Lunar', 'rgn'],
    'play-rough': ['Choque Anímico', 'atk'],
    'disarming-voice': ['Encanto', 'def']
  },
  evoMods: {

  }
};
