/* ============ moves/dark.js — ataques de tipo Sombrio ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).dark = {
  raw: [
    { id: 'bite', name: 'Mordisco', type: 'dark', kind: 'melee',
      desc: 'Dentellada rápida que hace retroceder.',
      cd: 0.45, dmg: 14, radius: 46, arc: 1.5, knock: 70 },

    { id: 'dark-pulse', name: 'Pulso Umbrío', type: 'dark', kind: 'nova',
      desc: 'Onda de energía oscura en todas direcciones.',
      cd: 1.15, dmg: 14, speed: 240, count: 10, pierce: 1, life: 1.1, size: 8 },

    { id: 'night-shade', name: 'Tinieblas', type: 'dark', kind: 'aura',
      desc: 'Una sombra te rodea y consume lo cercano.',
      cd: 0.5, dmg: 9, radius: 72 },

    { id: 'sucker-punch', name: 'Golpe Bajo', type: 'dark', kind: 'homing',
      desc: 'Un golpe a traición que busca al enemigo.',
      cd: 0.7, dmg: 22, speed: 330, life: 1.6, size: 7, homing: 6 },

    { id: 'night-slash', name: 'Tajo Umbrío', type: 'dark', kind: 'spin',
      desc: 'Cortes en giro que alcanzan a todo lo que te rodea.',
      cd: 1.0, dmg: 11, count: 3, radius: 62 },

    { id: 'nasty-plot', name: 'Maquinación', type: 'dark', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial.',
      cd: 0.85, stat: 'satk', amount: 0.13, dur: 7, stacks: 5 },

    { id: 'hone-claws', name: 'Afilagarras', type: 'dark', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico.',
      cd: 0.85, stat: 'patk', amount: 0.10, dur: 7, stacks: 5 },
  ],
  physical: ['bite', 'sucker-punch', 'night-slash'],
  evo: {
    'bite': ['Triturar', 'atk'],
    'dark-pulse': ['Alarido', 'spd'],
    'night-shade': ['Pesadilla', 'rgn'],
    'sucker-punch': ['Juego Sucio', 'atk'],
    'night-slash': ['Lariat Oscuro', 'spd']
  },
  evoMods: {

  }
};
