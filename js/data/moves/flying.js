/* ============ moves/flying.js — ataques de tipo Voador ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Mecânicas próprias (fichas docs/ataques/voador-fichas.md): js/systems/combat-flying.js.
 *   breathe  orbit: o raio pulsa ±breathe (ciclo 1,2 s)          fling     evo: um remolino sai teleguiado a cada 1,5 s
 *   rapid/rapidGap/side  melee: golpes seguidos, cada um deslocado `side` rad para um lado   feathers  evo: penas por aletazo
 *   sureCrit dash: o 1.º inimigo cruzado leva crítico            redash    evo: segunda investida ao mais próximo
 *   deflect  shove: apaga tiros inimigos comuns no raio          windWall  evo: muro de vento (s)
 *   flinch   chance de cancelar o golpe do inimigo (não chefes)  crossCut  evo: corte em X se 2 lâminas no mesmo em <0,3 s
 *   toss     vortex: no fim atordoa `toss` s os do olho          drift     evo: o vórtice persegue (px/s)
 *   critSplit cone: cada crítico parte a lâmina em duas
 *   windup/recoil/execute  dash: preparação (s), recuo (fração da vida máx.), remate (<fração da vida)   killReset  evo: recarga ×valor se remata
 */
(G.MoveDefs = G.MoveDefs || {}).flying = {
  raw: [
    { id: 'gust', name: 'Tornado', type: 'flying', kind: 'orbit',
      desc: 'Tres remolinos de viento te escoltan; se abren y se cierran a tu alrededor como una respiración.',
      cd: 0.26, dmg: 16, count: 3, radius: 72, speed: 2.8, size: 8, knock: 40, breathe: 0.35 },

    { id: 'wing-attack', name: 'Ataque Ala', type: 'flying', kind: 'melee',
      desc: 'Dos aletazos seguidos, primero un ala y luego la otra, que barren y empujan.',
      cd: 0.55, dmg: 7, radius: 58, arc: 1.9, knock: 70, rapid: 2, rapidGap: 0.12, side: 0.45 },

    { id: 'aerial-ace', name: 'Golpe Aéreo', type: 'flying', kind: 'dash',
      desc: 'Te lanzas en picado y cortas todo lo que cruzas. El primer enemigo que tocas recibe siempre un golpe crítico.',
      cd: 0.75, dmg: 20, radius: 120, width: 40, knock: 60, sureCrit: 1 },

    { id: 'whirlwind', name: 'Remolino', type: 'flying', kind: 'shove',
      desc: 'Un golpe de viento que aparta a todos los que tienes cerca y desvía los disparos enemigos cercanos.',
      cd: 1.1, dmg: 17, radius: 96, knock: 360, deflect: 1 },

    { id: 'air-slash', name: 'Tajo Aéreo', type: 'flying', kind: 'homing',
      desc: 'Dos cuchillas de aire que buscan al enemigo. A veces le hacen retroceder y cancelan su ataque (los jefes no).',
      cd: 0.55, dmg: 9, count: 2, spread: 0.35, speed: 330, life: 1.6, size: 7, homing: 4, flinch: 0.15 },

    { id: 'hurricane', name: 'Vendaval', type: 'flying', kind: 'vortex',
      desc: 'Un huracán que atrae a los enemigos a su centro, los desorienta y al final los lanza por los aires.',
      cd: 3.2, dmg: 10, radius: 80, dur: 2.8, pull: 160, toss: 0.5 },

    { id: 'air-cutter', name: 'Aire Afilado', type: 'flying', kind: 'cone', ladder: 'aircutter',
      desc: 'Un abanico de cuchillas de aire cortas que atraviesan. Mucha probabilidad de golpe crítico.',
      cd: 0.95, dmg: 7, count: 4, arc: 0.8, speed: 380, life: 0.45, size: 7, pierce: 1, crit: 0.15 },

    { id: 'brave-bird', name: 'Pájaro Osado', type: 'flying', kind: 'dash',
      desc: 'Te envuelves en un aura azul y te lanzas con todo en línea recta. Remata a los enemigos con poca vida (los jefes no), pero te cuesta un poco de vida.',
      cd: 3.4, dmg: 65, radius: 230, width: 48, knock: 120, windup: 0.35, recoil: 0.03, execute: 0.2 },

    { id: 'tailwind', name: 'Viento Afín', type: 'flying', kind: 'buff',
      desc: 'Aura de equipo: acumula VELOCIDAD.',
      cd: 0.80, stat: 'spd', amount: 0.12, dur: 7, stacks: 5 },

    { id: 'roost', name: 'Respiro', type: 'flying', kind: 'buff',
      desc: 'Aura de equipo: regenera vida.',
      cd: 0.90, stat: 'regen', amount: 1.6, dur: 8, stacks: 4 },
  ],
  physical: ['wing-attack', 'aerial-ace', 'brave-bird'],
  evo: {
    'gust': ['Tornado', 'spd'],
    'wing-attack': ['Ataque Ala', 'atk'],
    'aerial-ace': ['Golpe Aéreo', 'spd'],
    'whirlwind': ['Remolino', 'spd'],
    'air-slash': ['Tajo Aéreo', 'cd'],
    'hurricane': ['Vendaval', 'syn_vortex'],
    'air-cutter': ['Aire Afilado', 'shots'],
    'brave-bird': ['Pájaro Osado', 'syn_dash']
  },
  evoMods: {
    'gust':        { t: '×1,5 daño, +1 remolino y cada 1,5 s uno sale disparado hacia el enemigo más cercano y vuelve a formarse', m: { dmg: 1.5, count: 1, radius: 1.1, fling: 1 } },
    'wing-attack': { t: '×1,3 daño y cada aletazo suelta 3 plumas afiladas que salen hacia delante y atraviesan a un enemigo', m: { dmg: 1.3, feathers: 3 } },
    'aerial-ace':  { t: '×1,4 daño y, al terminar, giras en el aire y te lanzas otra vez contra el enemigo más cercano', m: { dmg: 1.4, cd: 0.85, redash: 1 } },
    'whirlwind':   { t: '×1,8 daño, +25% radio y deja un muro de viento a tu alrededor 2,5 s que deshace los disparos enemigos y aparta a quien lo toca', m: { dmg: 1.8, radius: 1.25, windWall: 2.5 } },
    'air-slash':   { t: '×1,5 daño, +1 cuchilla y, si dos cuchillas aciertan al mismo enemigo, estallan en un tajo en X que daña a los de alrededor', m: { dmg: 1.5, count: 1, size: 1.2, crossCut: 1 } },
    'hurricane':   { t: '×1,5 daño, +20% radio y el huracán avanza persiguiendo a los enemigos', m: { dmg: 1.5, radius: 1.2, drift: 70 } },
    'air-cutter':  { t: '×1,5 daño, +2 cuchillas y cada golpe crítico parte la cuchilla en dos que siguen en abanico', m: { dmg: 1.5, count: 2, critSplit: 1 } },
    'brave-bird':  { t: '×1,6 daño, -15% recarga y, si remata a alguno, la recarga baja a la mitad', m: { dmg: 1.6, cd: 0.85, killReset: 0.5 } }
  }
};
