/* ============ moves/fire.js — ataques de tipo Fogo ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Campos de golpe próprios do Fogo (docs/ataques/fogo-fichas.md; lógica em systems/combat-fire.js):
 *   grow/star      projectile: o dano sobe até +grow com a distância (320 px); evo: no impacto estoura numa estrela de `star` braços (raio `radius`)
 *   heat/heatMax   jet: cada tique seguido no mesmo inimigo soma +heat de dano, até ×heatMax (esfria 0,25 s sem tocar)
 *   hold/ring      orbit: a chama prende (hold s) quem toca, sem chefe; evo: as chamas viram um anel contínuo
 *   stoke/haze     pulse: quem já queima ganha `stoke` queimaduras no total; evo: o ar fica ardendo `haze` s no círculo
 *   roam/lure      turret: a lanterna flutua (px/s) até o grupo mais próximo; evo: atrai (px/s) quem está a 90 px
 *   rolling/loopBurst  trail: embalo de corrida (+dano/+raio); evo: fechar um laço com o rastro estoura o que está dentro (×loopBurst)
 *   nitro/combust  dash: +1 Nitro por inimigo atravessado (máx. `nitro`); evo: Combustão no queimado atravessado
 *   torch/torchR/torchThrow  melee: o inimigo socado vira tocha (torch s) que acende a quem está a torchR px; evo: é arremessado ao grupo
 *   hpScale/giant  meteor: rochas e dano proporcionais à vida; evo: com vida >= 90 % cai também uma rocha gigante
 *   combust/combustAll  charge: ao acertar quem já queima, consome as queimaduras e causa dano de uma vez (×combust); evo: em todos a combustAll px
 */
(G.MoveDefs = G.MoveDefs || {}).fire = {
  raw: [
    { id: 'ember', name: 'Ascuas', type: 'fire', kind: 'projectile', ladder: 'ember',
      desc: 'Una brasa que crece mientras vuela: cuanto más lejos está el enemigo, más grande y más daño hace.',
      cd: 0.52, dmg: 18, speed: 310, count: 1, spread: 0.12, pierce: 0, life: 1.6, size: 7, burn: 1, grow: 0.5 },

    { id: 'flamethrower', name: 'Lanzallamas', type: 'fire', kind: 'jet', ladder: 'flame',
      desc: 'Un chorro de fuego sostenido en la mira. Cuanto más tiempo quema al mismo enemigo, más daño le hace.',
      cd: 1.05, dmg: 6, radius: 118, width: 22, dur: 0.46, rate: 0.085, burn: 1, heat: 0.12, heatMax: 2 },

    { id: 'fire-spin', name: 'Giro Fuego', type: 'fire', kind: 'orbit',
      desc: 'Llamas que giran a tu alrededor. Atrapan un momento a los enemigos que tocan y los arrastran con ellas.',
      cd: 0.30, dmg: 18, count: 3, radius: 62, speed: 3.0, size: 9, burn: 1, hold: 0.6 },

    { id: 'heat-wave', name: 'Onda Ígnea', type: 'fire', kind: 'pulse', ladder: 'heatwave',
      desc: 'Una onda de calor sale de ti en 360°. Aviva el fuego: a los enemigos que ya se queman les suma 3 quemaduras.',
      cd: 1.25, dmg: 14, radius: 95, burn: 1, stoke: 3 },

    { id: 'will-o-wisp', name: 'Fuego Fatuo', type: 'fire', kind: 'turret', ladder: 'wisp',
      desc: 'Un fuego fatuo que flota hacia el grupo de enemigos más cercano y les dispara llamas que queman.',
      cd: 4.0, dmg: 14, rate: 0.45, dur: 4.5, count: 1, range: 150, speed: 260, size: 7, burn: 1, roam: 45 },

    { id: 'flame-wheel', name: 'Rueda Fuego', type: 'fire', kind: 'trail',
      desc: 'Corres envuelto en una rueda de fuego. Si sigues en línea recta, la rueda se calienta y el rastro quema más.',
      cd: 0.28, dmg: 12, radius: 28, dur: 2.6, burn: 1, rolling: 1 },

    { id: 'flame-charge', name: 'Nitrocarga', type: 'fire', kind: 'dash',
      desc: 'Te lanzas envuelto en llamas. Cada enemigo que atraviesas te da Nitro: más velocidad y más daño en la próxima carga.',
      cd: 0.8, dmg: 22, radius: 115, width: 36, burn: 1, nitro: 5 },

    { id: 'fire-punch', name: 'Puño Fuego', type: 'fire', kind: 'melee', ladder: 'punch',
      desc: 'Un puñetazo de fuego. El enemigo golpeado se convierte en una antorcha unos segundos y quema a los que tiene cerca.',
      cd: 0.9, dmg: 30, radius: 36, arc: 1.2, knock: 60, burn: 2, torch: 3, torchR: 44 },

    { id: 'eruption', name: 'Erupción', type: 'fire', kind: 'meteor', ladder: 'eruption',
      desc: 'El volcán que llevas dentro escupe rocas de lava sobre los enemigos. Con la vida llena salen todas; con menos vida, menos.',
      cd: 2.4, dmg: 44, count: 4, radius: 48, fall: 0.7, burn: 2, hpScale: 1 },

    { id: 'overheat', name: 'Sofoco', type: 'fire', kind: 'charge',
      desc: 'Te cargas de calor y sueltas una llamarada enorme delante de ti. A los enemigos que ya se queman les estalla toda la quemadura de golpe.',
      cd: 3.2, charge: 0.6, dmg: 60, radius: 170, width: 56, burn: 1, combust: 1.5 },

    { id: 'sunny-day', name: 'Día Soleado', type: 'fire', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes de Fuego (más si hay sol).',
      cd: 0.90, typeBoost: { fire: 0.10 }, dur: 7, stacks: 5, wx: { sun: 1.25 } },

    { id: 'morning-sun', name: 'Sol Matinal', type: 'fire', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más si hay sol).',
      cd: 0.90, stat: 'regen', amount: 1.7, dur: 8, stacks: 4, wx: { sun: 1.25 } },
  ],
  physical: ['flame-wheel', 'flame-charge', 'fire-punch'],
  evo: {
    'ember': ['Ascuas', 'atk'],
    'flamethrower': ['Lanzallamas', 'cd'],
    'fire-spin': ['Giro Fuego', 'syn_orbit'],
    'heat-wave': ['Onda Ígnea', 'area'],
    'will-o-wisp': ['Fuego Fatuo', 'syn_turret'],
    'flame-wheel': ['Rueda Fuego', 'spd'],
    'flame-charge': ['Nitrocarga', 'syn_dash'],
    'fire-punch': ['Puño Fuego', 'atk'],
    'eruption': ['Erupción', 'hp'],
    'overheat': ['Sofoco', 'syn_blaze']
  },
  evoMods: {
    'ember':        { t: '×1,4 daño, bola un 20% más grande y, al impactar, la bola estalla en una estrella de fuego de cinco brazos que quema a los de alrededor', m: { dmg: 1.4, size: 1.2, star: 5, radius: 64 } },
    'flamethrower': { t: '×1,2 daño, el chorro no se apaga mientras haya un enemigo en la mira y el calor sube hasta ×2,5', m: { dmg: 1.2, cd: 0.74, heatMax: 2.5 } },
    'fire-spin':    { t: '×1,5 daño, +15% radio y las llamas se cierran en un anillo de fuego continuo que quema y atrapa a todo el que lo cruza', m: { dmg: 1.5, radius: 1.15, ring: 1 } },
    'heat-wave':    { t: '×1,5 daño, +15% radio y la onda deja el aire ardiendo 2,5 s: dentro, las quemaduras no se apagan y suben solas', m: { dmg: 1.5, radius: 1.15, haze: 2.5 } },
    'will-o-wisp':  { t: '×1,4 daño, dispara más rápido, dura más y atrae poco a poco a los enemigos cercanos (los jefes no)', m: { dmg: 1.4, rate: 0.85, dur: 1.3, lure: 30 } },
    'flame-wheel':  { t: '×1,5 daño, charcos más grandes y duraderos y, si cierras un círculo con el rastro, todo lo de dentro estalla en llamas', m: { dmg: 1.5, radius: 1.15, dur: 1.2, loopBurst: 3 } },
    'flame-charge': { t: '×1,5 daño, -15% recarga, hasta 7 de Nitro y, al atravesar a un enemigo quemado, su quemadura estalla de golpe (Combustión)', m: { dmg: 1.5, cd: 0.85, nitro: 7, combust: 1 } },
    'fire-punch':   { t: '×1,5 daño, antorcha más larga y el puñetazo lanza al enemigo en llamas al medio del grupo más cercano (los jefes no)', m: { dmg: 1.5, torch: 4.5, torchThrow: 1 } },
    'eruption':     { t: '×1,5 daño, +15% radio y, con la vida casi llena, cae además una roca gigante sobre el grupo más grande', m: { dmg: 1.5, radius: 1.15, giant: 1 } },
    'overheat':     { t: '×1,5 daño, rayo más grueso y la Combustión alcanza también a todos los enemigos quemados a tu alrededor', m: { dmg: 1.5, width: 1.2, combustAll: 220 } }
  }
};
