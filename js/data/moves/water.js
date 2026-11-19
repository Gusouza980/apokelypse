/* ============ moves/water.js — ataques de tipo Água ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).water = {
  raw: [
    { id: 'water-gun', name: 'Pistola Agua', type: 'water', kind: 'projectile',
      desc: 'Chorro perforante. Fiable a cualquier distancia.',
      cd: 0.44, dmg: 14, speed: 350, count: 1, spread: 0.10, pierce: 1, life: 1.5, size: 6 },

    { id: 'bubble', name: 'Burbuja', type: 'water', kind: 'nova',
      desc: 'Burbujas en abanico que ralentizan a quien tocan.',
      cd: 1.00, dmg: 9, speed: 210, count: 8, pierce: 0, life: 1.3, size: 8, slow: 0.45 },

    { id: 'hydro-pump', name: 'Hidrobomba', type: 'water', kind: 'beam',
      desc: 'Cañonazo de agua lento pero devastador.',
      cd: 1.50, dmg: 29, radius: 250, width: 30 },

    { id: 'aqua-ring', name: 'Acua Aro', type: 'water', kind: 'buff',
      desc: 'Aura de equipo: acumula REGENERACIÓN de vida.',
      cd: 0.90, stat: 'regen', amount: 1.6, dur: 8, stacks: 4 },

    { id: 'bubble-beam', name: 'Rayo Burbuja', type: 'water', kind: 'jet',
      desc: 'Un chorro sostenido de burbujas en cono, como un lanzallamas de agua: moja y frena a todo lo que toca.',
      cd: 1.0, dmg: 7, radius: 118, width: 24, dur: 0.5, rate: 0.09, slow: 0.3 },

    { id: 'aqua-cutter', name: 'Hidrocorte', type: 'water', kind: 'melee', ladder: 'cutter',
      desc: 'Una cuchilla de agua se forma ante ti y corta en arco. Tiene un 10% extra de probabilidad de crítico.',
      cd: 0.78, dmg: 14, radius: 59, arc: 1.2, knock: 30, crit: 0.10 },   // el bono de cuerpo a cuerpo (abajo) lo deja en 17 de daño, 74 de alcance y 1,5 de arco

    { id: 'bouncy-bubble', name: 'Burbuja Saltarina', type: 'water', kind: 'bounce', ladder: 'bouncy',
      desc: 'Tres burbujas rápidas que rebotan de enemigo en enemigo y estallan tras el último rebote.',
      cd: 1.1, dmg: 11, speed: 400, count: 3, spread: 0.34, pierce: 0, life: 1.7, size: 7, bounce: 3 },

    { id: 'water-shuriken', name: 'Shuriken de Agua', type: 'water', kind: 'projectile', ladder: 'shuriken',
      desc: 'Shurikens hechos de agua que atraviesan al primer enemigo. Cada tiro lanza de 2 a 3.',
      cd: 1.0, dmg: 7, speed: 430, count: 1, spread: 0.22, pierce: 1, life: 0.75, size: 6, hitsMin: 2, hitsMax: 3 },

    { id: 'whirlpool', name: 'Torbellino', type: 'water', kind: 'vortex',
      desc: 'Un remolino que arrastra a los enemigos a su centro y los va dañando.',
      cd: 3.0, dmg: 8, radius: 72, dur: 2.6, pull: 150 },

    { id: 'rain-dance', name: 'Danza Lluvia', type: 'water', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes de Agua (más si llueve).',
      cd: 0.90, typeBoost: { water: 0.10 }, dur: 7, stacks: 5, wx: { rain: 1.25 } },
  ],
  physical: ['aqua-cutter'],
  evo: {
    'water-gun': ['Escaldar', 'atk'],
    'bubble': ['Surf', 'spd'],
    'hydro-pump': ['Hidrocañón', 'atk'],
    'bubble-beam': ['Acua Cola', 'atk'],
    'aqua-cutter': ['Tajo Marea', 'area'],
    'bouncy-bubble': ['Burbuja Vital', 'shots'],
    'water-shuriken': ['Shuriken Marea', 'shots'],
    'whirlpool': ['Salmuera', 'rgn']
  },
  evoMods: {
    'aqua-cutter':    { t: '×1,7 daño, un 20% más de área y corta también hacia atrás', m: { dmg: 1.7, radius: 1.2, both: 1 } },
    'bouncy-bubble':  { t: '+4 rebotes máximos y recupera el 3% del daño causado', m: { bounce: 4, leech: 0.03 } },
    'water-shuriken': { t: '×1,6 daño y los shurikens vuelven como un bumerán al llegar al alcance máximo o al máximo de perforación', m: { dmg: 1.6, boomerang: 1 } },
    'bubble-beam':    { t: '×1,7 daño, chorro más ancho y golpea más rápido', m: { dmg: 1.7, radius: 1.38, width: 1.38, dur: 1.25, rate: 0.68 } }
  }
};
