/* ============ moves/steel.js — ataques de tipo Aço ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Campos próprios do Aço (docs/ataques/aco-fichas.md, alternativa A; lógica em systems/combat-steel.js):
 *   magnet/magnetDmg/magnetDmgCap  marca de ímã (cap 4, 5 s) e bônus lido ANTES de somar a deste golpe
 *   magnetSeek                     meteoro: cai primeiro em quem tem mais ímã
 *   seekFew/shard                  espelho: salta a quem tem menos ímã; evo: anel no último salto
 *   seekMost/pull/stick            bomba: voa ao mais imantado, puxa e estoura (o projétil viaja com dano 0)
 *   inertia/slam                   giro: giroMul (lastro sobe, marcha desce); evo: a última volta é corpo pesado
 *   drag                           Defensa Férrea: −3 % de andar por acúmulo, só no lançador
 *   lastroR/bed/slow               púas: o raio cresce com o lastro; evo: canteiro no chão
 *   marcha/lastroPen/bash/bashK    cabeçada: headMul; evo: segundo impacto no mesmo traço
 *   rail                           canhão evoluído: o feixe fica no chão e imanta quem cruza (sem dano)
 *   crush                          meteoro evoluído: puxa imantados e gasta 1 ímã numa segunda onda
 * Lastro e marcha leem buffSrc['iron-defense'] e buffSrc['shift-gear'], não o canal fundido.
 * Armadura rota (break) não muda.
 */
(G.MoveDefs = G.MoveDefs || {}).steel = {
  raw: [
    { id: 'metal-claw', name: 'Garra Metal', type: 'steel', kind: 'melee', ladder: 'garra',
      desc: 'Zarpazo de acero hacia delante. Al evolucionar, un segundo zarpazo sale al otro lado.',
      cd: 0.5, dmg: 15, radius: 50, arc: 1.6, knock: 60 },

    { id: 'flash-cannon', name: 'Foco Resplandor', type: 'steel', kind: 'beam',
      desc: 'Un rayo de luz metálica que imanta a quien atraviesa. Si ya estaba imantado, duele un poco más.',
      cd: 1.05, dmg: 26, radius: 220, width: 30, magnet: 1, magnetDmg: 0.10, magnetDmgCap: 0.30 },

    { id: 'meteor-mash', name: 'Puño Meteoro', type: 'steel', kind: 'meteor',
      desc: 'Puños de acero que caen sobre los enemigos más imantados. Cuanto más imán llevan, más duele.',
      cd: 1.4, dmg: 34, count: 2, radius: 54, knock: 80, magnetSeek: 1, magnetDmg: 0.08 },

    { id: 'mirror-shot', name: 'Disparo Espejo', type: 'steel', kind: 'bounce',
      desc: 'Un destello metálico que rebota hacia el enemigo con menos imán, para repartir la marca.',
      cd: 0.64, dmg: 10, speed: 340, count: 1, life: 1.6, size: 7, bounce: 3, magnet: 1, seekFew: 1 },

    { id: 'gyro-ball', name: 'Giro Bola', type: 'steel', kind: 'spin',
      desc: 'Giras como una bola de acero. Con Defensa Férrea golpeas más; Cambio de Marcha lo debilita.',
      cd: 1.05, dmg: 6, count: 3, radius: 60, inertia: 1 },

    { id: 'iron-defense', name: 'Defensa Férrea', type: 'steel', kind: 'buff',
      desc: 'Aura de equipo: acumula mucha DEFENSA y te vuelve más pesado. Giro Bola y las púas aprovechan ese peso.',
      cd: 0.85, stat: 'def', amount: 0.11, dur: 7, stacks: 5, drag: 0.03 },

    { id: 'shift-gear', name: 'Cambio de Marcha', type: 'steel', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y VELOCIDAD. Cabeza de Hierro golpea más; Giro Bola golpea menos.',
      cd: 0.80, stats: { patk: 0.08, spd: 0.10 }, dur: 7, stacks: 5 },

    { id: 'steel-spikes', name: 'Púas de Acero', type: 'steel', kind: 'mine',
      desc: 'Púas de acero en el suelo. Con Defensa Férrea se clavan más grandes y frenan a quien las pisa.',
      cd: 1.2, dmg: 24, count: 2, radius: 44, lastroR: 0.06, slow: 0.22 },

    { id: 'iron-head', name: 'Cabeza de Hierro', type: 'steel', kind: 'dash',
      desc: 'Te lanzas de cabeza. Con Cambio de Marcha duele más; el peso de Defensa Férrea lo frena.',
      cd: 1.0, dmg: 30, radius: 120, width: 34, knock: 160, marcha: 0.08, lastroPen: 0.05 },

    { id: 'magnet-bomb', name: 'Bomba Imán', type: 'steel', kind: 'homing', ladder: 'iman',
      desc: 'Una bomba que vuela hacia el enemigo más imantado, junta a los demás marcados y estalla.',
      cd: 1.15, dmg: 26, count: 1, speed: 280, life: 1.3, size: 8, homing: 5, radius: 48, seekMost: 1, pull: 64 },
  ],
  physical: ['metal-claw', 'meteor-mash', 'gyro-ball', 'steel-spikes', 'iron-head'],
  evo: {
    'metal-claw': ['Garra Metal', 'atk'],
    'flash-cannon': ['Foco Resplandor', 'area'],
    'meteor-mash': ['Puño Meteoro', 'syn_meteor'],
    'mirror-shot': ['Disparo Espejo', 'shots'],
    'gyro-ball': ['Giro Bola', 'def'],
    'steel-spikes': ['Púas de Acero', 'syn_mine'],
    'iron-head': ['Cabeza de Hierro', 'syn_dash'],
    'magnet-bomb': ['Bomba Imán', 'mag']
  },
  evoMods: {
    'metal-claw': { t: '×1,35 daño, arco un poco más ancho y un segundo zarpazo sale al otro lado', m: { dmg: 1.35, arc: 1.12, rapid: 2, rapidGap: 0.12, side: 0.9 } },
    'flash-cannon': { t: '×1,45 daño, rayo más largo y grueso, y el haz queda en el suelo 1,2 s: quien lo cruza queda imantado', m: { dmg: 1.45, radius: 1.12, width: 1.25, cd: 0.90, rail: 1.2 } },
    'meteor-mash': { t: '×1,45 daño, más radio y, al caer sobre un enemigo imantado, lo aplasta: atrae a los marcados y gasta 1 imán en una segunda onda', m: { dmg: 1.45, radius: 1.10, crush: 1 } },
    'mirror-shot': { t: '×1,45 daño, +1 rebote y, al último salto, el destello estalla en esquirlas que imantan a los de alrededor', m: { dmg: 1.45, bounce: 1, shard: 36 } },
    'gyro-ball': { t: '×1,4 daño, más radio y la última vuelta es un cuerpo pesado: duele más, empuja y el radio crece un 20 %', m: { dmg: 1.4, radius: 1.12, slam: 1 } },
    'steel-spikes': { t: '×1,4 daño, explosión más grande y el suelo queda sembrado 2 s: quien lo pisa va más lento', m: { dmg: 1.4, radius: 1.15, bed: 2 } },
    'iron-head': { t: '×1,25 daño, menos recarga y, un instante después, un segundo cabezazo al 70 % por el mismo camino', m: { dmg: 1.25, cd: 0.90, bash: 2, bashK: 0.7 } },
    'magnet-bomb': { t: '×1,35 daño, explosión más grande y la bomba se pega 0,35 s, atrae a los imantados y al estallar imanta a quien estaba dentro', m: { dmg: 1.35, radius: 1.25, stick: 0.35, magnet: 1 } }
  }
};
