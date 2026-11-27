/* ============ moves/psychic.js — ataques de tipo Psíquico ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Hilo do tipo «Mente Quebrada» (docs/ataques/psiquico-fichas.md; lógica em systems/combat-psychic.js e data/type-status.js):
 *   Confusión (`conf`) → Resonancia (dano ×(1 + 0,04·k·acúmulos)) → Cosecha (`reap`) → Desvarío (ao chegar a 6).
 * Campos próprios de Psíquico:
 *   conf n         acúmulos de Confusión por golpe (padrão 1; 0 = não semeia)      mindK 2   golpe mental pesado (Resonancia ×2)
 *   reap n         gasta até n acúmulos: +12 % de dano por acúmulo gasto            reapBack/backMul  Psicocorte: a volta colhe (×dano)
 *   weave          Confusión: zigue-zague (projectile.js)                           split n   evo: a onda se parte ao tocar quem tem ≥ 3 acúmulos
 *   mist/mistDmg/dur/mistCollapse   Bola Neblina: névoa (raio = radius, dur s); evo: implosiona ao dissipar
 *   spiral/focus   Psíquico evo: giram `spiral` s em volta do Pokémon e saem contra o mais confuso
 *   focus (beam)   Psicorrayo: mira o mais confuso · bounceDesv: evo, rebate em quem desvaria
 *   backTrail      Psicocorte evo: a volta deixa um corte residual
 *   equalize/pullBack/backReap   Paranormal: iguala a Confusión · evo: o pulso volta, atrai e colhe
 *   carry/loop/forceDesv         Psicochoque: a cadeia passa o estado (−1 por salto) · evo: laço e Desvarío no último
 *   future/predict/fall   Premonición (kind meteor): marca o mais confuso e cai onde ele estará (reap 6, mindK 2)
 *   blink/invuln/echo/echoPull/twinEcho   Teletransporte (kind dash): salto + eco que implosiona (puxa `echoPull` px)
 *   mindZone/holdConf/zonePull/beatEvery/beatReap   Espacio Raro (kind vortex): zona que segura o relógio da Confusión
 *   storedStacks/storedDmg/orbBurst/burstReap       Poder Reserva (kind orbit): +1 orbe por 5 acúmulos de buff, +4 % dano por acúmulo
 *   confAdd        Paz Mental: +0,2 Confusión por golpe e por acúmulo      mindAdd/confDur   Masa Cósmica: +0,10 k e +0,3 s por acúmulo
 * Visual (js/entities/vfx-psychic.js, contrato no cabeçalho dele; combat-psychic.js chama tudo com guarda `G.FX.x && G.FX.x(...)`):
 *   FX.harvest/confSpiral (Cosecha), resonance (>×1,15), waveHit/waveSplit (Confusión), desvario, psiWave/psiPull/equalize (Paranormal),
 *   mistField → objeto (apagar com mistEnd), mistCollapse, rayBounce, bladeTurn, cutTrail, psyChain(pts, {loop, forceDesv}),
 *   eyeMark(x, y, dur, {R, target}) (chama futureStrike sozinho), rewarp, teleEcho (implosiona sozinho), teleImplode,
 *   trickRoom → objeto (trickEnd), trickBeat, orbBirth, orbBurst, mindHalo (Paz Mental), gravRing (Masa Cósmica);
 *   G.VFX.PROJ_DRAW[id] para confusion, mist-ball, psychic, psycho-cut (p.back), stored-power; BEAM_DRAW.mindray (vis.focus = acúmulos do alvo-foco).
 *   Se o FX não existir, há um desenho simples de reserva (G.VFX.drawMistField/drawMindZone/drawPsyEcho/drawFutureMark/drawPsyTrail opcionais).
 */
(G.MoveDefs = G.MoveDefs || {}).psychic = {
  raw: [
    { id: 'confusion', name: 'Confusión', type: 'psychic', kind: 'projectile', ladder: 'wavelet',
      desc: 'Una onda mental que zigzaguea, atraviesa al enemigo y lo deja confuso.',
      cd: 0.55, dmg: 11, speed: 250, count: 1, spread: 0.1, pierce: 1, life: 2.0, size: 8, homing: 1.2, weave: 1, conf: 1 },

    { id: 'psybeam', name: 'Psicorrayo', type: 'psychic', kind: 'beam',
      desc: 'Un rayo ancho que apunta al enemigo más confuso y confunde a todos los que atraviesa.',
      cd: 1.15, dmg: 20, radius: 215, width: 40, focus: 1, conf: 1 },

    { id: 'psychic', name: 'Psíquico', type: 'psychic', kind: 'nova', ladder: 'mindnova',
      desc: 'Estalla en todas direcciones y busca enemigos. Gasta la Confusión de los que golpea para pegar mucho más fuerte.',
      cd: 1.5, dmg: 10, speed: 230, count: 8, pierce: 0, life: 1.6, size: 7, homing: 1.0, reap: 2, conf: 0 },

    { id: 'psycho-cut', name: 'Psicocorte', type: 'psychic', kind: 'boomerang',
      desc: 'Cuchillas psíquicas: a la ida confunden y a la vuelta gastan la Confusión para cortar más hondo.',
      cd: 0.85, dmg: 13, speed: 360, count: 2, spread: 0.6, radius: 200, size: 7, conf: 1, reapBack: 3, backMul: 1.3 },

    { id: 'extrasensory', name: 'Paranormal', type: 'psychic', kind: 'shove',
      desc: 'Una onda mental que daña y aparta un poco a los que tienes cerca, y reparte la Confusión entre todos los que toca.',
      cd: 1.2, dmg: 14, radius: 92, knock: 240, equalize: 1, conf: 1 },

    { id: 'mist-ball', name: 'Bola Neblina', type: 'psychic', kind: 'homing',
      desc: 'Una bola de bruma que persigue al enemigo, lo frena y deja una niebla que sigue confundiendo.',
      cd: 0.65, dmg: 14, speed: 270, life: 2.0, size: 8, homing: 5, slow: 0.3, mist: 1, mistDmg: 3, radius: 40, dur: 2 },

    { id: 'calm-mind', name: 'Paz Mental', type: 'psychic', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial y DEFENSA. Cada acumulación hace que tus golpes psíquicos confundan más a menudo.',
      cd: 0.85, stats: { satk: 0.10, def: 0.05 }, dur: 7, stacks: 5, confAdd: 0.2 },

    { id: 'cosmic-power', name: 'Masa Cósmica', type: 'psychic', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA. Cada acumulación hace que la Confusión dure más y pegue más fuerte.',
      cd: 0.85, stat: 'def', amount: 0.09, dur: 7, stacks: 5, mindAdd: 0.10, confDur: 0.3 },

    // ---- nuevos ----
    { id: 'psyshock', name: 'Psicochoque', type: 'psychic', kind: 'chain',
      desc: 'Una descarga mental que salta de enemigo en enemigo y les va pasando la Confusión.',
      cd: 1.5, dmg: 25, count: 3, radius: 150, carry: 1 },

    { id: 'future-sight', name: 'Premonición', type: 'psychic', kind: 'meteor',
      desc: 'Marca al enemigo más confuso: un instante después, el golpe cae donde estará y gasta toda su Confusión.',
      cd: 3.2, dmg: 60, count: 1, radius: 62, fall: 1.4, future: 1, predict: 0.8, reap: 6, mindK: 2, conf: 1 },

    { id: 'teleport', name: 'Teletransporte', type: 'psychic', kind: 'dash',
      desc: 'Te teletransportas un trecho y dejas un eco que, al poco, atrae a los enemigos y los confunde.',
      cd: 3.2, dmg: 86, radius: 170, blink: 1, invuln: 0.35, echo: 0.9, echoPull: 90, conf: 2 },

    { id: 'trick-room', name: 'Espacio Raro', type: 'psychic', kind: 'vortex',
      desc: 'Un espacio donde el tiempo se tuerce: los enemigos van lentos y su Confusión no se acaba.',
      cd: 7, dmg: 7, radius: 105, dur: 5, slow: 0.4, mindZone: 1, holdConf: 4 },

    // cd 0,5 y dmg 16 (ficha: 0,3 y 10): la Confusión de un orbe se siembra a cada golpe (rehit = cd), el DPS es el mismo.
    { id: 'stored-power', name: 'Poder Reserva', type: 'psychic', kind: 'orbit',
      desc: 'Orbes que crecen con tus potenciadores: más acumulaciones, más orbes y más daño.',
      cd: 0.5, dmg: 18, count: 2, radius: 66, size: 9, speed: 3.0, conf: 1, storedStacks: 5, storedDmg: 0.04 },
  ],
  physical: ['psycho-cut'],
  evo: {
    'confusion': ['Confusión', 'cd'],
    'psybeam': ['Psicorrayo', 'atk'],
    'psychic': ['Psíquico', 'mag'],
    'psycho-cut': ['Psicocorte', 'syn_mind'],
    'extrasensory': ['Paranormal', 'def'],
    'mist-ball': ['Bola Neblina', 'area'],
    'psyshock': ['Psicochoque', 'syn_mind'],
    'future-sight': ['Premonición', 'syn_meteor'],
    'teleport': ['Teletransporte', 'syn_dash'],
    'trick-room': ['Espacio Raro', 'syn_vortex'],
    'stored-power': ['Poder Reserva', 'syn_orbit']
  },
  evoMods: {
    'confusion': { t: '×1,4 daño, +1 onda y, al tocar a un enemigo con 3 o más de Confusión, la onda se parte en dos ondas pequeñas que persiguen a otros enemigos', m: { dmg: 1.4, count: 1, split: 2 } },
    'psybeam': { t: '×1,6 daño, rayo un 30% más ancho y largo; si toca a un enemigo en Desvarío, rebota hacia el más cercano con el 60% del daño', m: { dmg: 1.6, width: 1.3, radius: 1.15, bounceDesv: 1 } },
    'psychic': { t: '×1,5 daño, +4 proyectiles que giran un momento a tu alrededor y salen contra los enemigos con más Confusión', m: { dmg: 1.5, count: 4, spiral: 0.6, focus: 1 } },
    'psycho-cut': { t: '×1,5 daño, +1 cuchilla y el camino de vuelta deja un corte residual que confunde y frena a quien lo cruza', m: { dmg: 1.5, count: 1, radius: 1.15, backTrail: 1 } },
    'extrasensory': { t: '×1,7 daño, +20% radio y el pulso vuelve: tras empujar, 0,45 s después atrae a todos hacia ti con un golpe que gasta su Confusión', m: { dmg: 1.7, radius: 1.2, pullBack: 1, backReap: 2 } },
    'mist-ball': { t: '×1,5 daño, +1 bola y la niebla dura más y, al disiparse, implosiona: atrae a los enemigos y revienta gastando su Confusión', m: { dmg: 1.5, count: 1, dur: 1.5, mistCollapse: 1 } },
    'psyshock': { t: '×1,5 daño, +2 saltos y la cadena se cierra en bucle: el último enemigo alcanzado entra en Desvarío al instante', m: { dmg: 1.5, count: 2, loop: 1, forceDesv: 1 } },
    'future-sight': { t: '×1,6 daño, +2 marcas (tres en total, sobre los tres enemigos más confusos) y el radio de la visión es un 10% mayor', m: { dmg: 1.6, count: 2, radius: 1.1 } },
    'teleport': { t: '×1,6 daño, -15% recarga y también dejas un eco en el punto de llegada: los dos implosionan atrayendo a los enemigos', m: { dmg: 1.6, radius: 1.15, cd: 0.85, twinEcho: 1 } },
    'trick-room': { t: '×1,7 daño, +30% radio y duración; la zona atrae despacio a los enemigos y cada 1,5 s late y gasta su Confusión', m: { dmg: 1.7, radius: 1.3, dur: 1.3, zonePull: 1, beatEvery: 1.5, beatReap: 3 } },
    'stored-power': { t: '×1,5 daño, +1 orbe y cada orbe que toca a un enemigo en Desvarío se desprende y estalla gastando su Confusión; se rehace 2 s después', m: { dmg: 1.5, count: 1, orbBurst: 1, burstReap: 3 } }
  }
};
