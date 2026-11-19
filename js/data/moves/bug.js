/* ============ moves/bug.js — ataques de tipo Inseto ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).bug = {
  raw: [
    { id: 'bug-bite', name: 'Picadura', type: 'bug', kind: 'melee',
      desc: 'Mordisco rápido en arco corto.',
      cd: 0.42, dmg: 11, radius: 54, arc: 1.6, knock: 40, infest: 3 },

    { id: 'string-shot', name: 'Disparo Demora', type: 'bug', kind: 'mine',
      desc: 'Deja telarañas en el suelo que atrapan y frenan mucho al que las pisa.',
      cd: 1.1, dmg: 14, count: 2, radius: 56, dur: 7, slow: 0.6, infest: 3 },

    { id: 'bug-buzz', name: 'Zumbido', type: 'bug', kind: 'aura',
      desc: 'Vibración constante que machaca lo cercano.',
      cd: 0.45, dmg: 8, radius: 66, infest: 3 },

    { id: 'pin-missile', name: 'Misil Aguja', type: 'bug', kind: 'projectile',
      desc: 'Agujas que salen una detrás de otra, en la misma dirección. Cada tiro acierta de 2 a 5 veces.',
      cd: 0.8, dmg: 5, speed: 460, count: 1, spread: 0.28, pierce: 0, life: 0.55, size: 5, hitsMin: 2, hitsMax: 5, infest: 3 },

    { id: 'megahorn', name: 'Megacuerno', type: 'bug', kind: 'melee',
      desc: 'Una cornada al frente que aparta un poco a quien alcanza.',
      cd: 0.9, dmg: 24, radius: 64, arc: 0.92, knock: 80, infest: 3 },

    { id: 'silver-wind', name: 'Viento Plata', type: 'bug', kind: 'gust',
      desc: 'Un viento plateado en un cono ancho delante de ti.',
      cd: 0.75, dmg: 14, radius: 120, arc: 2.4, infest: 3 },

    { id: 'twinneedle', name: 'Doble Aguijón', type: 'bug', kind: 'sting',
      desc: 'Dos picotazos seguidos, primero a la izquierda y luego a la derecha.',
      cd: 0.62, dmg: 9, radius: 46, hitsMin: 2, hitsMax: 2, infest: 3 },

    { id: 'signal-beam', name: 'Rayo Señal', type: 'bug', kind: 'sweep',
      desc: 'Un láser que apunta al enemigo más cercano y lo atraviesa hasta el final de su alcance. Si cae y el haz sigue activo, gira hacia el siguiente.',
      cd: 2.6, dmg: 10, dur: 1.4, rate: 0.12, width: 18, range: 300, infest: 3 },

    { id: 'u-turn', name: 'Ida y Vuelta', type: 'bug', kind: 'dash',
      desc: 'Cruzas entre los enemigos golpeando a todos los del camino.',
      cd: 0.7, dmg: 17, radius: 120, width: 34, infest: 3 },

    { id: 'quiver-dance', name: 'Danza Aleteo', type: 'bug', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE especial, DEFENSA y VELOCIDAD.',
      cd: 0.90, stats: { satk: 0.08, def: 0.04, spd: 0.07 }, dur: 7, stacks: 5 },

    { id: 'defend-order', name: '¡A defender!', type: 'bug', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.09, dur: 7, stacks: 5 },
  ],
  physical: ['bug-bite', 'string-shot', 'u-turn', 'pin-missile', 'megahorn', 'twinneedle'],
  evo: {
    'bug-bite': ['Tijera X', 'atk'],
    'string-shot': ['Red Viscosa', 'cd'],
    'bug-buzz': ['Enjambre', 'rgn'],
    'signal-beam': ['Megacuerno', 'atk'],
    'u-turn': ['Sanguijuela', 'rgn']
  },
  evoMods: {

  }
};
