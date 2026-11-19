/* ============ moves/poison.js — ataques de tipo Veneno ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Mecânicas próprias (fichas docs/ataques/veneno-fichas.md): js/systems/combat-poison.js.
 * Fio do tipo: aplicar, espalhar, aproveitar o veneno.
 *   splat/splatK      projectile: ao acertar, `splat` gotas saem para trás do alvo (splatK × dano, 1 acúmulo cada)   sludgeBomb  evo: explode (raio `radius`) e deixa poça 2 s
 *   seekClean         projectile: cada agulha mira o inimigo mais próximo SEM veneno                                  venomPierce evo: atravessa sem gastar perfuração quem já estava envenenado
 *   badPoison         trail: cada tique da poça soma «Gravemente envenenado» (+10 % no tique de veneno por ponto, até 8)   gasCloud  evo: a poça, ao secar, sobe como nuvem de gás
 *   carpet            mine: lança `count` púas num leque à frente; não explodem, ficam `dur` s e envenenam a quem pisa   spikeJump evo: ao acabar, as púas saltam contra o inimigo mais próximo
 *   corrode           bounce: o acerto deixa o inimigo «Corroído» `corrode` s (+50 % no tique de veneno); a gota prefere envenenados   acidBurst evo: o último salto estoura em chuva ácida (raio `radius`)
 *   venom             homing: ×`venom` de dano contra envenenados; a esfera caça envenenados   venomBurst evo: ao acertar um envenenado estoura (raio `radius`)
 *   moat              pulse: evo, a onda deixa um anel de `moat` poças de lodo na borda
 *   xcut/critVsPoison melee: dois cortes em X (rapid/side); +critVsPoison de crítico contra envenenados     crossFly  evo: depois do segundo corte o X sai voando
 */
(G.MoveDefs = G.MoveDefs || {}).poison = {
  raw: [
    { id: 'sludge', name: 'Residuos', type: 'poison', kind: 'projectile', ladder: 'sludge',
      desc: 'Una bola de lodo tóxico que revienta en el objetivo y salpica a los que están detrás.',
      cd: 0.60, dmg: 17, speed: 290, count: 1, spread: 0.12, pierce: 0, life: 1.3, size: 8, poison: 1, splat: 3, splatK: 0.35 },

    { id: 'poison-sting', name: 'Picotazo Veneno', type: 'poison', kind: 'projectile',
      desc: 'Aguijones rápidos que buscan a los enemigos que aún no están envenenados.',
      cd: 0.34, dmg: 8, speed: 420, count: 1, spread: 0.08, pierce: 0, life: 1.0, size: 4, poison: 1, seekClean: 1 },

    { id: 'toxic', name: 'Tóxico', type: 'poison', kind: 'trail',
      desc: 'Vas dejando un rastro de lodo tóxico. Quien se queda en él queda gravemente envenenado y el veneno le duele cada vez más.',
      cd: 0.3, dmg: 8, radius: 30, dur: 3, poison: 1, badPoison: 1 },

    { id: 'toxic-spikes', name: 'Púas Tóxicas', type: 'poison', kind: 'mine', ladder: 'caltrop',
      desc: 'Lanzas púas venenosas al suelo delante de ti. No explotan: envenenan mucho a todo el que las pisa.',
      cd: 1.5, dmg: 9, count: 4, radius: 20, dur: 6, poison: 2, carpet: 1 },

    { id: 'acid-spray', name: 'Bomba Ácida', type: 'poison', kind: 'bounce', ladder: 'acid',
      desc: 'Una gota de ácido que salta entre enemigos y los deja corroídos: el veneno les hace más daño.',
      cd: 0.66, dmg: 9, speed: 310, count: 1, life: 1.6, size: 7, bounce: 3, poison: 1, corrode: 4 },

    { id: 'venoshock', name: 'Carga Tóxica', type: 'poison', kind: 'homing',
      desc: 'Una esfera de veneno concentrado que persigue a los enemigos envenenados y les hace mucho más daño.',
      cd: 0.8, dmg: 16, speed: 300, count: 1, life: 2.0, size: 8, homing: 5, poison: 1, venom: 1.35 },

    { id: 'sludge-wave', name: 'Onda Tóxica', type: 'poison', kind: 'pulse', ladder: 'sludgewave',
      desc: 'Una ola de lodo sale de ti en todas direcciones y envenena mucho a todos los que alcanza.',
      cd: 1.7, dmg: 18, radius: 110, poison: 2 },

    { id: 'cross-poison', name: 'Veneno X', type: 'poison', kind: 'melee', ladder: 'cross',
      desc: 'Dos tajos venenosos en forma de X. Más probabilidad de golpe crítico contra enemigos envenenados.',
      cd: 0.75, dmg: 13, radius: 46, arc: 1.6, knock: 30, crit: 0.10, critVsPoison: 0.15, poison: 1,
      rapid: 2, rapidGap: 0.08, side: 0.5, xcut: 1 },

    { id: 'acid-armor', name: 'Armadura Ácida', type: 'poison', kind: 'buff',
      desc: 'Aura de equipo: acumula mucha DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.10, dur: 7, stacks: 5 },

    { id: 'coil', name: 'Enrosque', type: 'poison', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y DEFENSA.',
      cd: 0.85, stats: { patk: 0.08, def: 0.05 }, dur: 7, stacks: 5 },
  ],
  physical: ['poison-sting', 'toxic-spikes', 'cross-poison'],
  evo: {
    'sludge': ['Residuos', 'atk'],
    'poison-sting': ['Picotazo Veneno', 'shots'],
    'toxic': ['Tóxico', 'syn_aura'],
    'toxic-spikes': ['Púas Tóxicas', 'syn_mine'],
    'acid-spray': ['Bomba Ácida', 'cd'],
    'venoshock': ['Carga Tóxica', 'syn_toxin'],
    'sludge-wave': ['Onda Tóxica', 'area'],
    'cross-poison': ['Veneno X', 'atk']
  },
  evoMods: {
    'sludge':       { t: '×1,5 daño, gota más grande y al impactar estalla en una explosión de lodo que deja un charco tóxico 2 s', m: { dmg: 1.5, size: 1.3, radius: 44, sludgeBomb: 1 } },
    'poison-sting': { t: '×1,3 daño, +1 aguijón; cada aguijón envenena el doble y atraviesa a los enemigos ya envenenados', m: { dmg: 1.3, count: 1, poison: 2, venomPierce: 1 } },
    'toxic':        { t: '×1,6 daño, charcos más grandes y duraderos; al secarse, cada charco sube en una nube de gas que envenena a los de alrededor', m: { dmg: 1.6, radius: 1.2, dur: 1.2, gasCloud: 1 } },
    'toxic-spikes': { t: '×2,0 daño, +2 púas y, al acabarse, las púas que quedan saltan contra el enemigo más cercano', m: { dmg: 2.0, count: 2, spikeJump: 1 } },
    'acid-spray':   { t: '×1,3 daño, +2 rebotes, +1 gota y, en el último rebote, la gota estalla en una lluvia ácida que corroe a los de alrededor', m: { dmg: 1.3, bounce: 2, count: 1, spread: 1.3, acidBurst: 1, radius: 56 } },
    'venoshock':    { t: '×1,3 daño, +1 esfera y, si el objetivo está envenenado, estalla y envenena a los de alrededor', m: { dmg: 1.3, count: 1, venomBurst: 1, radius: 50 } },
    'sludge-wave':  { t: '×1,7 daño, +15% radio y la ola deja un anillo de charcos de lodo en el borde', m: { dmg: 1.7, radius: 1.15, moat: 6 } },
    'cross-poison': { t: '×1,6 daño y, tras el segundo corte, la X sale volando hacia delante y atraviesa a todos los que cruza', m: { dmg: 1.6, crossFly: 1 } }
  }
};
