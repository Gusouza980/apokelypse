/* ============ moves/ground.js — ataques de tipo Terra ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).ground = {
  raw: [
    { id: 'mud-shot', name: 'Disparo Lodo', type: 'ground', kind: 'nova',
      desc: 'Salpica lodo alrededor y ralentiza.',
      cd: 1.10, dmg: 11, speed: 200, count: 7, pierce: 0, life: 1.0, size: 9, slow: 0.4 },

    { id: 'bulldoze', name: 'Terratemblor', type: 'ground', kind: 'aura',
      desc: 'Sacude el suelo: daña y frena a lo cercano.',
      cd: 0.7, dmg: 11, radius: 80, slow: 0.35 },

    { id: 'bonemerang', name: 'Huesomerang', type: 'ground', kind: 'boomerang',
      desc: 'Un hueso que va y vuelve golpeando fuerte.',
      cd: 0.95, dmg: 16, speed: 300, count: 1, radius: 230, size: 8, knock: 40 },

    { id: 'spikes', name: 'Púas', type: 'ground', kind: 'mine',
      desc: 'Siembra púas que estallan al pisarlas.',
      cd: 1.2, dmg: 18, count: 2, radius: 60, dur: 8 },

    { id: 'sand-tomb', name: 'Bucle Arena', type: 'ground', kind: 'vortex',
      desc: 'Un remolino de arena que atrapa y arrastra a los enemigos.',
      cd: 3.0, dmg: 9, radius: 70, dur: 2.6, pull: 140 },

    { id: 'magnitude', name: 'Magnitud', type: 'ground', kind: 'quake',
      desc: 'El suelo revienta en línea delante de ti, onda tras onda.',
      cd: 1.15, dmg: 18, count: 6, radius: 30 },

    { id: 'shore-up', name: 'Recogida', type: 'ground', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más en tormenta de arena).',
      cd: 0.90, stat: 'regen', amount: 1.8, dur: 8, stacks: 4, wx: { sand: 1.25 } },

    { id: 'mud-sport', name: 'Chapoteo Lodo', type: 'ground', kind: 'buff',
      desc: 'Aura de equipo: reduce el daño Eléctrico que recibes.',
      cd: 0.90, defType: { electric: 0.08 }, dur: 7, stacks: 5 },
  ],
  physical: ['bulldoze', 'bonemerang', 'spikes', 'sand-tomb', 'magnitude'],
  evo: {
    'mud-shot': ['Tierra Viva', 'atk'],
    'bulldoze': ['Terremoto', 'atk'],
    'bonemerang': ['Ataque Óseo', 'atk'],
    'spikes': ['Fisura', 'atk'],
    'sand-tomb': ['Fuerza Equina', 'hp'],
    'magnitude': ['Taladradora', 'atk']
  },
  evoMods: {

  }
};
