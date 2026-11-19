/* ============ moves/dragon.js — ataques de tipo Dragão ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).dragon = {
  raw: [
    { id: 'dragon-rage', name: 'Furia Dragón', type: 'dragon', kind: 'beam',
      desc: 'Llamarada dracónica en línea recta.',
      cd: 1.0, dmg: 24, radius: 230, width: 34 },

    { id: 'dragon-dance', name: 'Danza Dragón', type: 'dragon', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y VELOCIDAD, más rápido que Danza Espada.',
      cd: 0.7, stats: { patk: 0.09, spd: 0.07 }, dur: 7, stacks: 5 },

    { id: 'dragon-breath', name: 'Dragoaliento', type: 'dragon', kind: 'cone',
      desc: 'Un aliento de dragón en abanico corto que frena.',
      cd: 0.7, dmg: 7, count: 7, arc: 0.95, speed: 330, life: 0.5, size: 7, slow: 0.25 },

    { id: 'dragon-claw', name: 'Garra Dragón', type: 'dragon', kind: 'melee',
      desc: 'Un zarpazo de dragón en arco.',
      cd: 0.52, dmg: 19, radius: 52, arc: 2.0, knock: 70 },

    { id: 'outrage', name: 'Enfado', type: 'dragon', kind: 'spin',
      desc: 'Una furia de golpes en giro que no deja a nadie en pie.',
      cd: 1.1, dmg: 12, count: 4, radius: 64 },

    { id: 'clangorous-soul', name: 'Clamor Escama', type: 'dragon', kind: 'buff',
      desc: 'Aura de equipo: sube varios atributos. Tú pagas un 0,1 % de tu vida actual por nivel (p. ej. nivel 10 → 1 %).',
      cd: 0.95, stats: { patk: 0.07, satk: 0.07, def: 0.05, spd: 0.07 }, dur: 7, stacks: 5, hpCostPerLevel: 0.001 },
  ],
  physical: ['dragon-claw', 'outrage'],
  evo: {
    'dragon-rage': ['Cometa Draco', 'atk'],
    'dragon-breath': ['Pulso Dragón', 'atk'],
    'dragon-claw': ['Carga Dragón', 'atk'],
    'outrage': ['Dracoflecha', 'hp']
  },
  evoMods: {

  }
};
