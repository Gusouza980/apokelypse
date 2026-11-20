/* ============ moves/normal.js — ataques de tipo Normal ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).normal = {
  raw: [
    { id: 'tackle', name: 'Placaje', type: 'normal', kind: 'melee',
      desc: 'Embistes en arco a lo que tienes delante. Cada tercer golpe es un Derribo: más daño y más empuje.',
      cd: 0.50, dmg: 13, radius: 48, arc: 1.7, knock: 90, combo: 3, ladder: 'garra' },

    { id: 'quick-attack', name: 'Ataque Rápido', type: 'normal', kind: 'dash',
      desc: 'Cruzas como un rayo hacia el enemigo. Si te golpean, sale al instante: siempre ataca primero.',
      cd: 0.75, dmg: 24, radius: 110, width: 34, knock: 40, priority: 0.4 },

    // Universales (poolFor los da a cualquiera, aunque sean tipo Normal).
    { id: 'work-up', name: 'Avivar', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y especial.',
      cd: 0.85, stats: { patk: 0.08, satk: 0.08 }, dur: 7, stacks: 5 },

    { id: 'defense-curl', name: 'Rizo Defensa', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: acumula reducción de daño recibido.',
      cd: 0.85, stat: 'def', amount: 0.07, dur: 7, stacks: 5 },

    { id: 'wish', name: 'Deseo', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: a los 3 s empieza a regenerar vida (fuerte).',
      cd: 0.90, stat: 'regen', amount: 2.4, dur: 8, stacks: 4, delay: 3 },

    // Sólo tipo Normal.
    { id: 'swords-dance', name: 'Danza Espada', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico.',
      cd: 0.85, stat: 'patk', amount: 0.13, dur: 7, stacks: 5 },

    { id: 'belly-drum', name: 'Tambor', type: 'normal', kind: 'buff',
      desc: 'Aura de equipo: gran ATAQUE físico. Tú pagas un 0,2 % de tu vida actual por nivel (p. ej. nivel 10 → 2 %) y ganas Revancha.',
      cd: 1.00, stat: 'patk', amount: 0.20, dur: 7, stacks: 4, hpCostPerLevel: 0.002 },

    { id: 'body-slam', name: 'Golpe Cuerpo', type: 'normal', kind: 'melee',
      desc: 'Te lanzas con todo el peso. Cuanta más Revancha llevas, más duele.',
      cd: 0.95, dmg: 28, radius: 46, arc: 2.2, knock: 140, grit: 0.08, ladder: 'garra' },

    { id: 'hyper-voice', name: 'Vozarrón', type: 'normal', kind: 'nova',
      desc: 'Un grito que sale en todas direcciones. Duele mucho a los que tienes encima y menos a los de lejos.',
      cd: 1.15, dmg: 8, speed: 260, count: 8, pierce: 1, life: 0.9, size: 7, falloff: 0.5, ladder: 'voz' },

    { id: 'substitute', name: 'Sustituto', type: 'normal', kind: 'turret',
      desc: 'Dejas un muñeco que atrae a los enemigos cercanos. Van a por él en lugar de a por ti y, al rato, estalla.',
      cd: 4.0, dmg: 70, dur: 3.5, count: 1, radius: 64, lure: 150, decoy: 1, ladder: 'isca' },

    { id: 'hyper-beam', name: 'Hiperrayo', type: 'normal', kind: 'charge',
      desc: 'Se carga un momento y suelta un rayo enorme hacia donde hay más enemigos en fila, apartándolos a los lados.',
      cd: 2.2, charge: 0.75, dmg: 58, radius: 300, width: 44, bestLine: 1, part: 1 },

    { id: 'rapid-spin', name: 'Giro Rápido', type: 'normal', kind: 'spin',
      desc: 'Giras sobre ti mismo golpeando alrededor. Te suelta de las trampas y te deja correr más un momento.',
      cd: 1.0, dmg: 7, count: 3, radius: 62, spinSpd: 0.15 },

    // ---- Nuevos (19-11-2026): sólo Pokémon de tipo Normal (normalOnly) ----
    { id: 'super-fang', name: 'Superdiente', type: 'normal', kind: 'melee', normalOnly: 1, ladder: 'fang',
      desc: 'Un mordisco al enemigo con más vida que tengas delante. Le quita un buen pedazo de la vida que le queda.',
      cd: 1.0, dmg: 18, radius: 40, arc: 0.9, knock: 20, fang: 0.20, fangCap: 3 },

    { id: 'swift', name: 'Rapidez', type: 'normal', kind: 'homing', normalOnly: 1,
      desc: 'Estrellas que nunca fallan y van a por los enemigos más lejanos, cada una a uno distinto.',
      cd: 0.95, dmg: 13, count: 3, spread: 0.25, speed: 380, life: 1.6, size: 6, homing: 6, seekFar: 1 },

    { id: 'tri-attack', name: 'Triataque', type: 'normal', kind: 'projectile', normalOnly: 1, ladder: 'tri',
      desc: 'Un triángulo que quema, paraliza o congela, por turnos. Con dos o más, cada uno lleva un estado distinto.',
      cd: 0.85, dmg: 22, count: 1, spread: 0.2, speed: 300, life: 1.4, size: 8, tri: 1 },

    { id: 'explosion', name: 'Explosión', type: 'normal', kind: 'pulse', normalOnly: 1, ladder: 'boom',
      desc: 'Estallas con todas tus fuerzas y dañas a todo lo que tienes alrededor. Te cuesta un poco de vida y te da Revancha.',
      cd: 4.5, dmg: 48, radius: 120, hpCost: 0.06, gritGain: 2, windup: 0.35 },

    { id: 'fake-out', name: 'Sorpresa', type: 'normal', kind: 'gust', normalOnly: 1, ladder: 'sorpresa',
      desc: 'Una palmada delante de ti. A los enemigos que aún no has herido les duele mucho más y los deja aturdidos un momento.',
      cd: 1.0, dmg: 18, radius: 80, arc: 1.8, fresh: 2.5, stun: 0.4 },

    { id: 'retaliate', name: 'Desquite', type: 'normal', kind: 'homing', normalOnly: 1, ladder: 'desquite',
      desc: 'Un puñetazo que va a por el último enemigo que te ha golpeado. Cuanta más Revancha llevas, más fuerte.',
      cd: 1.0, dmg: 24, count: 1, spread: 0.2, speed: 420, life: 1.2, size: 7, homing: 6, grit: 0.12, seekAttacker: 1 },
  ],
  physical: ['tackle', 'quick-attack', 'body-slam', 'substitute', 'rapid-spin', 'super-fang', 'explosion', 'fake-out', 'retaliate'],
  evo: {
    'tackle': ['Placaje', 'hp'],
    'quick-attack': ['Ataque Rápido', 'spd'],
    'body-slam': ['Golpe Cuerpo', 'def'],
    'hyper-voice': ['Vozarrón', 'cd'],
    'substitute': ['Sustituto', 'syn_turret'],
    'hyper-beam': ['Hiperrayo', 'area'],
    'rapid-spin': ['Giro Rápido', 'spd'],
    'super-fang': ['Superdiente', 'atk'],
    'swift': ['Rapidez', 'shots'],
    'tri-attack': ['Triataque', 'xp'],
    'explosion': ['Explosión', 'hp'],
    'fake-out': ['Sorpresa', 'cd'],
    'retaliate': ['Desquite', 'syn_grit']
  },
  evoMods: {
    'tackle': { t: '×1,4 daño, arco más ancho; ahora cada segundo golpe es un Derribo, y el Derribo suelta una onda de choque hacia delante',
                m: { dmg: 1.4, arc: 1.15, combo: 2, shock: 1 } },
    'quick-attack': { t: '×1,4 daño, más distancia y menos recarga; reacciona a cualquier golpe sin esperar la recarga y, tras cada carrera, corres un 25 % más 1,5 s',
                      m: { dmg: 1.4, radius: 1.3, cd: 0.85, extreme: 1 } },
    'body-slam': { t: '×1,4 daño y más alcance; con la Revancha llena la gasta en un Gigaimpacto: golpe en 360°, mucho más grande, que aturde',
                   m: { dmg: 1.4, radius: 1.1, giga: 1 } },
    'hyper-voice': { t: '×1,3 daño, +4 notas y, cuantos más enemigos tienes encima, más rápido vuelves a gritar (hasta el doble)',
                     m: { dmg: 1.3, count: 4, uproar: 1 } },
    'substitute': { t: '×1,3 daño; cada vez deja dos muñecos, uno a cada lado, y al estallar aturden a los que tienen alrededor',
                    m: { dmg: 1.3, pair: 1, boomStun: 0.4 } },
    'hyper-beam': { t: '×1,45 daño, rayo más grueso y carga más rápida; al final de la línea se abre en tres rayos de colores',
                    m: { dmg: 1.45, width: 1.2, charge: 0.8, prism: 3 } },
    'rapid-spin': { t: '×1,3 daño, más radio y, mientras corres, el giro sigue: +1 vuelta por cada tramo que avanzas (hasta 4)',
                    m: { dmg: 1.3, radius: 1.1, roll: 50 } },
    'super-fang': { t: '×1,3 daño y muerde dos veces seguidas; el segundo mordisco también se lleva un pedazo de la vida que le queda',
                    m: { dmg: 1.3, bite2: 1 } },
    'swift': { t: '×1,35 daño, +2 estrellas y, si una estrella derrota a su enemigo, sigue hacia el siguiente más lejano',
               m: { dmg: 1.35, count: 2, carry: 1 } },
    'tri-attack': { t: '×1,4 daño y, al impactar, el triángulo se parte en tres pequeños: uno quema, otro paraliza y otro congela',
                    m: { dmg: 1.4, size: 1.2, triSplit: 3 } },
    'explosion': { t: '×1,5 daño, más radio y los enemigos que caen en la explosión estallan también y dañan a los de al lado',
                   m: { dmg: 1.5, radius: 1.15, chain: 1 } },
    'fake-out': { t: '×1,35 daño y, cuando llegan tres o más enemigos sin heridas a tu lado, das la palmada sin esperar a la recarga',
                  m: { dmg: 1.35, ambush: 1 } },
    'retaliate': { t: '×1,3 daño y, durante 1,5 s tras lanzarlo, cada golpe que recibes devuelve un puñetazo al que te lo dio (hasta 3)',
                   m: { dmg: 1.3, counter: 3 } }
  }
};
