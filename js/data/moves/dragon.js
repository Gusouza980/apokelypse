/* ============ moves/dragon.js — ataques de tipo Dragão ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome do golpe, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Hilo do tipo (docs/ataques/dragao-fichas.md, alternativa A): «abrir a ferida e caçar o ferido».
 * Lógica em js/systems/combat-dragon.js; a regra do tipo (dano maior contra feridos) em type-status.js (dragonMul).
 * Campos próprios do Dragão (os nomes de forma/FX são o contrato com js/entities/vfx-dragon.js):
 *   woundK      a regra do Dragão vale ×k neste golpe (Furia Dragón: 2). Lido em dressHit → dragonMul(e, k)
 *   fork        raio evoluído: N ramos de chama até os N inimigos mais feridos perto da linha (60 % do dano). FX.dragonFork
 *   wound       aplica Ferida (estado `wound`: 4 s, a regra lê +25 % de vida perdida). Dragoaliento, Cola Dragón
 *   curtain     baforadas evoluídas: ao fim do alcance ficam `curtain` s como brasa (campo 'dragonEmber', 40 % do dano a cada 0,3 s). FX.dragonEmber
 *   critVsWound +chance de crítico contra quem tem < 50 % de vida (a Ferida conta). Garra Dragón
 *   pounce      garra evoluída: se um inimigo do arco ficou com < 30 %, salta até 110 px ao mais ferido (150 px) e rasga de novo (recarga 1,2 s). FX.dragonPounce
 *   crescendo   giro: cada golpe +k mais forte que o anterior (Enfado: 0,08). `gap` = intervalo entre golpes (padrão 0,13). FX.rampage
 *   tire        Enfado: cansaço de `tire` s ao fim da fúria (−15 % de velocidade, pl.tireT). Evoluído: 0. FX.dizzy
 *   roar        Enfado evoluído: rugido 360° (raio 90, ×roar do dano de um golpe, empurra, Ferida) ao fim da fúria. FX.dragonRoar
 *   dense       meteoro: cai no grupo mais denso (não no mais perto). Cometa Draco
 *   frags       Cometa Draco: fragmentos que voam aos mais feridos a < 160 px do impacto (40 % do dano). `fragBlast`: raio da explosão de cada um (evo). FX.dracoComet
 *   prey        projétil: escolhe o inimigo de MENOR % de vida no alcance (G.Combat X.preyPick). Pulso Dragón
 *   leap        Pulso Dragón: saltos para o próximo mais ferido (≤ 140 px) se rematou ou deixou < 15 %
 *   rear        melee: o arco sai para TRÁS (oposto à mira). `tailBack`: evo, 0,15 s depois um 2.º golpe à frente (×tailBack do dano). FX.dragonTail
 *   shed        rajada: ganha 1 de Muda (máx. 3, 2,5 s): +6 % de velocidade, −5 % de defesa por acúmulo. `shedPierce`: evo, com 3 de Muda atravessa 1. FX.shed
 *   rift        vortex: fenda de `rift` px perpendicular à mira que puxa para a LINHA; ao fechar corta (×closeDmg). `cross`: evo, duas fendas em X. FX.spaceRift
 * Nomes diferentes da ficha (colidiam com campos já usados por outros tipos): `frags`/`fragBlast` (ficha: shards/shardBlast) e `leap` (ficha: hop).
 */
(G.MoveDefs = G.MoveDefs || {}).dragon = {
  raw: [
    { id: 'dragon-rage', name: 'Furia Dragón', type: 'dragon', kind: 'beam',
      desc: 'Un rugido de fuego dracónico en línea recta que atraviesa a todos. Cuanto más herido está el enemigo, muchísimo más daño le hace.',
      cd: 1.0, dmg: 22, radius: 230, width: 34, woundK: 2 },

    { id: 'dragon-dance', name: 'Danza Dragón', type: 'dragon', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y VELOCIDAD, más rápido que Danza Espada.',
      cd: 0.7, stats: { patk: 0.09, spd: 0.07 }, dur: 7, stacks: 5 },

    { id: 'dragon-breath', name: 'Dragoaliento', type: 'dragon', kind: 'cone', ladder: 'dbreath',
      desc: 'Un aliento de dragón en abanico corto. Los enemigos que toca quedan heridos: los ataques de Dragón les hacen más daño durante unos segundos.',
      cd: 0.8, dmg: 6, count: 5, arc: 0.9, speed: 300, life: 0.45, size: 8, wound: 1 },

    { id: 'dragon-claw', name: 'Garra Dragón', type: 'dragon', kind: 'melee', ladder: 'garra',
      desc: 'Tres zarpazos de dragón en arco delante de ti. Contra enemigos con poca vida, suelen ser golpes críticos.',
      cd: 0.55, dmg: 16, radius: 50, arc: 1.8, knock: 50, critVsWound: 0.3 },

    { id: 'outrage', name: 'Enfado', type: 'dragon', kind: 'spin', ladder: 'rampage',
      desc: 'Pierdes los estribos: durante 2 s golpeas todo a tu alrededor, cada golpe más fuerte que el anterior. Al acabar quedas mareado un momento y vas más lento.',
      cd: 3.0, dmg: 7, count: 8, gap: 0.25, radius: 62, crescendo: 0.08, tire: 1.0 },

    { id: 'clangorous-soul', name: 'Clamor Escama', type: 'dragon', kind: 'buff',
      desc: 'Aura de equipo: sube varios atributos. Tú pagas un 0,1 % de tu vida actual por nivel (p. ej. nivel 10 → 1 %).',
      cd: 0.95, stats: { patk: 0.07, satk: 0.07, def: 0.05, spd: 0.07 }, dur: 7, stacks: 5, hpCostPerLevel: 0.001 },

    // ---- nuevos (20-11-2026) ----
    { id: 'draco-meteor', name: 'Cometa Draco', type: 'dragon', kind: 'meteor', ladder: 'draco',
      desc: 'Un cometa enorme cae sobre el grupo de enemigos más grande. Al chocar se rompe en fragmentos que vuelan hacia los enemigos más heridos.',
      cd: 3.4, dmg: 50, count: 1, radius: 68, fall: 1.0, frags: 4, dense: 1 },

    { id: 'dragon-pulse', name: 'Pulso Dragón', type: 'dragon', kind: 'homing', ladder: 'dpulse',
      desc: 'Una onda de energía con forma de dragón que persigue al enemigo más herido. Si lo remata, salta al siguiente más herido.',
      cd: 0.85, dmg: 26, count: 1, speed: 280, life: 1.8, size: 9, homing: 5, prey: 1, leap: 1 },

    { id: 'dragon-tail', name: 'Cola Dragón', type: 'dragon', kind: 'melee', ladder: 'garra',
      desc: 'Un coletazo hacia atrás que barre a los que se te acercan por la espalda, los aparta lejos y los deja heridos.',
      cd: 0.95, dmg: 22, radius: 52, arc: 2.6, knock: 240, rear: 1, wound: 1 },

    { id: 'scale-shot', name: 'Ráfaga Escamas', type: 'dragon', kind: 'projectile', ladder: 'bullet',
      desc: 'Disparas de 2 a 5 escamas seguidas. Cada ráfaga te hace soltar escamas: vas más rápido pero te defiendes un poco peor durante unos segundos.',
      cd: 0.8, dmg: 7, count: 1, hitsMin: 2, hitsMax: 5, speed: 380, life: 0.9, size: 6, spread: 0.15, shed: 1 },

    { id: 'spacial-rend', name: 'Corte Vacío', type: 'dragon', kind: 'vortex',
      desc: 'Rasgas el espacio: se abre una grieta que atrae a los enemigos hacia su línea y, al cerrarse, los corta a todos.',
      cd: 3.0, dmg: 8, radius: 70, dur: 1.0, pull: 180, rift: 150, closeDmg: 4, crit: 0.2 },
  ],
  physical: ['dragon-claw', 'outrage', 'dragon-tail', 'scale-shot'],
  evo: {
    'dragon-rage': ['Furia Dragón', 'atk'],
    'dragon-breath': ['Dragoaliento', 'shots'],
    'dragon-claw': ['Garra Dragón', 'spd'],
    'outrage': ['Enfado', 'syn_frenzy'],
    'draco-meteor': ['Cometa Draco', 'syn_meteor'],
    'dragon-pulse': ['Pulso Dragón', 'atk'],
    'dragon-tail': ['Cola Dragón', 'def'],
    'scale-shot': ['Ráfaga Escamas', 'syn_multi'],
    'spacial-rend': ['Corte Vacío', 'syn_vortex']
  },
  evoMods: {
    'dragon-rage': { t: '×1,6 daño, +10% alcance y del rayo salen dos llamas que se curvan hacia los dos enemigos más heridos cerca de la línea',
                     m: { dmg: 1.6, radius: 1.1, fork: 2 } },
    'dragon-breath': { t: '×1,4 daño, +2 bocanadas y las bocanadas que llegan al final se quedan flotando un momento: dañan y hieren a quien las toca',
                       m: { dmg: 1.4, count: 2, curtain: 1.2 } },
    'dragon-claw': { t: '×1,5 daño, más alcance y, si un enemigo queda con poca vida, saltas sobre el más herido de cerca y le vuelves a arañar',
                     m: { dmg: 1.5, radius: 1.15, pounce: 1 } },
    'outrage': { t: '×1,5 daño, más radio, ya no te cansas y la furia acaba con un rugido que aparta y hiere a todos los de alrededor',
                 m: { dmg: 1.5, radius: 1.15, tire: 0, roar: 1.5 } },
    'draco-meteor': { t: '×1,5 daño, +2 fragmentos y cada fragmento estalla al llegar',
                      m: { dmg: 1.5, frags: 2, fragBlast: 32 } },
    'dragon-pulse': { t: '×1,5 daño, más grande, +2 saltos y atraviesa a un enemigo por el camino',
                      m: { dmg: 1.5, size: 1.3, leap: 2, pierce: 1 } },
    'dragon-tail': { t: '×1,4 daño, arco más ancho y la cola vuelve por delante con un segundo golpe',
                     m: { dmg: 1.4, arc: 1.2, tailBack: 0.7 } },
    'scale-shot': { t: '×1,4 daño, +1 línea de disparo y, con la muda completa, las escamas atraviesan a un enemigo',
                    m: { dmg: 1.4, count: 1, spread: 1.3, shedPierce: 1 } },
    'spacial-rend': { t: '×1,6 daño, más alcance y se abren dos grietas en cruz; en el cruce el corte golpea dos veces',
                      m: { dmg: 1.6, radius: 1.15, cross: 1 } }
  }
};
