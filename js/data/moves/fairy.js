/* ============ moves/fairy.js — ataques de tipo Fada ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Mecânicas próprias (fichas docs/ataques/fada-fichas.md): js/systems/combat-fairy.js.
 *   curl       nova: velocidade angular (rad/s) do projétil: sai em espiral    twinSpiral  evo: segunda espiral ao contrário
 *   flash      aura: a cada `flash` pulsos, um clarão (×3 de dano, +1 Debilitado)   dazzle  evo: o clarão aturde 0,5 s quem tem Debilitado máx.
 *   kissBack   homing: ao acertar volta ao dono e a cura chega com ele (×(1+0,1 por Debilitado), até ×1,6)   relaunch  evo: vida cheia → sai de novo (até N)
 *   brawl/scatter/rapid/rapidGap  melee: nuvem de briga, `rapid` golpes seguidos em direções sorteadas (±scatter rad)   rollCloud  evo: a nuvem sai rolando
 *   echo       shove: `echo` anéis seguidos (50 % → 100 % do raio, 0,18 s entre eles)   charmMax  evo: 3+ ecos → Debilitado máximo (chefes +2)
 *   aimed/fall/weakAdd  meteor: cai sobre o alvo atual, aviso de `fall` s, +`weakAdd` Debilitado   shards  evo: lascas em X
 *   stun/lockPull  mine: ao pisá-la, aturde `stun` s a todos dentro   lockPull  evo: puxa os de um raio 1,6× antes de prender
 *   bowl/hitRun  dash: o último inimigo cruzado leva um soco e voa (dana os que bate a `bowl`× do dano)   hitRun  evo: salta de volta ao ponto de partida
 */
(G.MoveDefs = G.MoveDefs || {}).fairy = {
  raw: [
    { id: 'fairy-wind', name: 'Viento Feérico', type: 'fairy', kind: 'nova', ladder: 'breeze',
      desc: 'Una brisa de pétalas que sale a tu alrededor girando en espiral.',
      cd: 1.0, dmg: 9, speed: 210, count: 8, pierce: 0, life: 1.25, size: 7, curl: 2.2 },

    { id: 'dazzling-gleam', name: 'Brillo Mágico', type: 'fairy', kind: 'aura',
      desc: 'Un brillo mágico te rodea y daña sin parar. Cada pocos pulsos estalla en un destello que debilita aún más.',
      cd: 0.5, dmg: 6, radius: 72, flash: 4 },

    { id: 'draining-kiss', name: 'Beso Drenaje', type: 'fairy', kind: 'homing',
      desc: 'Un beso que persigue al enemigo, le quita un poco de vida y vuelve a ti para curarte. Cura más si el enemigo está debilitado.',
      cd: 0.55, dmg: 16, speed: 280, life: 2.0, size: 7, homing: 5, drain: 1, kissBack: 1 },

    { id: 'play-rough', name: 'Carantoña', type: 'fairy', kind: 'melee', ladder: 'brawl',
      desc: 'Una pelea de dibujos animados: una nube de polvo delante de ti que da varios golpes seguidos.',
      cd: 0.7, dmg: 8, radius: 44, arc: 2.0, knock: 30, rapid: 3, rapidGap: 0.12, scatter: 0.4, brawl: 1 },

    { id: 'disarming-voice', name: 'Voz Cautivadora', type: 'fairy', kind: 'shove',
      desc: 'Una voz encantadora que sale en tres ecos seguidos y va apartando a los enemigos cercanos.',
      cd: 1.15, dmg: 8, radius: 96, knock: 140, echo: 3 },

    { id: 'moonblast', name: 'Fuerza Lunar', type: 'fairy', kind: 'meteor', ladder: 'moon',
      desc: 'Una luna llena cae del cielo sobre el enemigo y estalla en luz plateada. Debilita mucho a los que alcanza.',
      cd: 2.4, dmg: 44, count: 1, radius: 66, fall: 0.7, weakAdd: 2, aimed: 1 },

    { id: 'fairy-lock', name: 'Cerrojo Feérico', type: 'fairy', kind: 'mine',
      desc: 'Dejas en el suelo un anillo de hadas. El primer enemigo que lo pisa lo hace saltar y todos los de dentro quedan atrapados un momento.',
      cd: 1.6, dmg: 24, count: 1, radius: 62, dur: 8, stun: 1.0 },

    { id: 'spirit-break', name: 'Choque Anímico', type: 'fairy', kind: 'dash',
      desc: 'Te lanzas y le das un puñetazo al último enemigo que tocas: sale volando y golpea a los que encuentra en su camino.',
      cd: 1.4, dmg: 36, radius: 130, width: 36, knock: 260, bowl: 0.6 },

    { id: 'geomancy', name: 'Geocontrol', type: 'fairy', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE especial, DEFENSA y VELOCIDAD. Tarda más en recargarse.',
      cd: 1.20, stats: { satk: 0.08, def: 0.04, spd: 0.08 }, dur: 7, stacks: 5 },

    { id: 'moonlight', name: 'Luz de Luna', type: 'fairy', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más con sol, menos con lluvia).',
      cd: 0.90, stat: 'regen', amount: 1.7, dur: 8, stacks: 4, wx: { sun: 1.25, rain: 0.85 } }
  ],
  physical: ['play-rough', 'spirit-break'],
  evo: {
    'fairy-wind': ['Viento Feérico', 'atk'],
    'dazzling-gleam': ['Brillo Mágico', 'syn_aura'],
    'draining-kiss': ['Beso Drenaje', 'rgn'],
    'play-rough': ['Carantoña', 'atk'],
    'disarming-voice': ['Voz Cautivadora', 'def'],
    'moonblast': ['Fuerza Lunar', 'syn_meteor'],
    'fairy-lock': ['Cerrojo Feérico', 'syn_mine'],
    'spirit-break': ['Choque Anímico', 'syn_dash']
  },
  evoMods: {
    'fairy-wind':      { t: '×1,25 daño y sale una segunda espiral que gira al revés: las dos se cruzan como una flor', m: { dmg: 1.25, twinSpiral: 1 } },
    'dazzling-gleam':  { t: '×1,6 daño, +20% radio y el destello deja aturdidos 0,5 s a los enemigos con Debilitado al máximo (los jefes no)', m: { dmg: 1.6, radius: 1.2, dazzle: 1 } },
    'draining-kiss':   { t: '×1,5 daño, +1 beso y, si tienes la vida llena, el beso no se gasta: vuelve a salir hacia otro enemigo (hasta 2 veces)', m: { dmg: 1.5, count: 1, size: 1.2, relaunch: 2 } },
    'play-rough':      { t: '×1,3 daño y, al acabar, la nube de pelea sale rodando hacia delante y golpea a todo lo que cruza', m: { dmg: 1.3, rollCloud: 1 } },
    'disarming-voice': { t: '×1,7 daño, +20% radio, un cuarto eco y los enemigos que reciben 3 ecos quedan con Debilitado al máximo (los jefes, +2)', m: { dmg: 1.7, radius: 1.2, echo: 4, charmMax: 1 } },
    'moonblast':       { t: '×1,6 daño, +15% radio y la luna se parte en cuatro esquirlas que salen en X y atraviesan a un enemigo', m: { dmg: 1.6, radius: 1.15, shards: 4 } },
    'fairy-lock':      { t: '×1,8 daño, +20% radio y, al saltar, el anillo atrae hacia dentro a los enemigos cercanos antes de atraparlos', m: { dmg: 1.8, radius: 1.2, lockPull: 1 } },
    'spirit-break':    { t: '×1,5 daño, -15% recarga y, tras el golpe, saltas de vuelta al punto de partida', m: { dmg: 1.5, cd: 0.85, hitRun: 1 } }
  }
};
