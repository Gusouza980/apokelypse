/* ============ moves/ground.js — ataques de tipo Terra ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 * Campos próprios de Terra (docs/ataques-terra-ficha.md; lógica em systems/combat-ground.js):
 *   root n         acúmulos de Anclado por golpe (padrão 1)         seismK 2   golpe sísmico (groundMul vale o dobro)
 *   mudMiss/mudPool  Disparo Lodo: gota que falha cai em splat; evo: deixa terreno de lodo `mudPool` s
 *   mudBomb/pool/poolK/lumps  Bomba Lodo: explode no impacto, terreno `pool` s de raio R·poolK; evo: grumos
 *   beat/shards    Terratemblor: o `beat`-ésimo pulso é a Sacudida; evo: `shards` estilhaços
 *   plant/lascas   Huesomerang: crava `plant` s no ponto mais longe; evo: lascas ao arrancar
 *   ahead/chain    Púas: caem à frente da mira; evo: cadeia de até `chain` minas
 *   collapse/twin/collapseTerrain  Arenas Movedizas e Zona Arena: desabamento ×collapse; 2.º poço (twin s); terreno após o colapso
 *   zone           Zona Arena (kind vortex): terreno no grupo mais denso
 *   magnitude/fan/lasca  Magnitud 4–10; evo: linhas laterais ±fan rad e lascas
 *   burrow/hitR/entry/rocks  Excavar (dash)  ·  tip/stones/rapid  Hueso Palo  ·  stomp/twin  Pataleta
 *   line/rows/linger  Mil Flechas  ·  ramp/pierce/finale  Taladro  ·  anchorRegen/anchorCap  Recogida  ·  rootAdd/drag  Chapoteo Lodo
 *   weather        Tormenta Arena (id sandstorm-ground: `sandstorm` já é de Pedra)
 */
(G.MoveDefs = G.MoveDefs || {}).ground = {
  raw: [
    { id: 'mud-shot', name: 'Disparo Lodo', type: 'ground', kind: 'nova', ladder: 'mudnova',
      desc: 'Salpica lodo en círculo: cada gota que acierta ancla al enemigo.',
      cd: 1.10, dmg: 10, speed: 200, count: 6, pierce: 0, life: 1.0, size: 9, slow: 0.4, mudMiss: 1 },

    { id: 'bulldoze', name: 'Terratemblor', type: 'ground', kind: 'aura',
      desc: 'Sacude el suelo: cada tercer pulso es una Sacudida mayor que empuja y ancla.',
      cd: 0.75, dmg: 8, radius: 80, slow: 0.35, beat: 3 },

    { id: 'bonemerang', name: 'Huesomerang', type: 'ground', kind: 'boomerang', ladder: 'bonefling',
      desc: 'Un hueso que va, se clava un instante en el suelo y vuelve golpeando fuerte.',
      cd: 1.0, dmg: 18, speed: 300, count: 1, radius: 230, size: 8, knock: 40, plant: 0.8 },

    { id: 'spikes', name: 'Púas', type: 'ground', kind: 'mine',
      desc: 'Siembra púas delante de ti que estallan al pisarlas y dejan el suelo agrietado.',
      cd: 1.3, dmg: 20, count: 2, radius: 56, dur: 8, ahead: 1 },

    { id: 'sand-tomb', name: 'Arenas Movedizas', type: 'ground', kind: 'vortex',
      desc: 'Un pozo de arena que ancla y arrastra a los enemigos y, al cerrarse, se desploma de golpe.',
      cd: 3.0, dmg: 9, radius: 70, dur: 2.6, pull: 100, root: 2, collapse: 2.5 },

    { id: 'magnitude', name: 'Magnitud', type: 'ground', kind: 'quake',
      desc: 'Magnitud al azar de 4 a 10: cuanto mayor, más lejos y más fuerte revienta el suelo.',
      cd: 1.1, dmg: 22, count: 6, radius: 30, magnitude: 1, seismK: 2 },

    { id: 'shore-up', name: 'Recogida', type: 'ground', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más en tormenta de arena) y más por cada enemigo Anclado cerca.',
      cd: 0.90, stat: 'regen', amount: 1.8, dur: 8, stacks: 4, wx: { sand: 1.25 }, anchorRegen: 0.04, anchorCap: 6 },

    { id: 'mud-sport', name: 'Chapoteo Lodo', type: 'ground', kind: 'buff',
      desc: 'Aura de equipo: reduce el daño Eléctrico y hace que tus golpes de Tierra aten más, pero andas más lento.',
      cd: 0.90, defType: { electric: 0.06 }, dur: 7, stacks: 5, rootAdd: 0.25, drag: 0.02 },

    // ---- nuevos ----
    { id: 'dig', name: 'Excavar', type: 'ground', kind: 'dash',
      desc: 'Cavas bajo tierra y sales de golpe entre los enemigos, sin que te toquen',
      cd: 3.2, dmg: 62, radius: 200, burrow: 1, hitR: 60, seismK: 2, root: 2 },

    { id: 'mud-bomb', name: 'Bomba Fangosa', type: 'ground', kind: 'projectile', ladder: 'seedbomb',
      desc: 'Una bola de barro que estalla y deja un charco que atrapa',
      cd: 0.95, dmg: 16, speed: 280, count: 1, spread: 0.1, pierce: 0, life: 0.95, size: 7, radius: 48, mudBomb: 1, pool: 2.5, poolK: 0.85 },

    { id: 'sand-field', name: 'Zona Arena', type: 'ground', kind: 'vortex', ladder: 'sandzone',
      desc: 'Una zona de arena movediza en el grupo: daña y ancla a todos los que entran',
      cd: 6.0, dmg: 6, radius: 96, dur: 5, every: 0.4, zone: 1 },

    { id: 'bone-club', name: 'Hueso Palo', type: 'ground', kind: 'melee', ladder: 'garra',
      desc: 'Un garrotazo pesado con un hueso: el impacto final sacude el suelo',
      cd: 1.25, dmg: 30, radius: 62, arc: 1.2, knock: 280, tip: 1 },

    { id: 'stomping-tantrum', name: 'Pataleta', type: 'ground', kind: 'stun',
      desc: 'Pisoteas con rabia: un tremor con aviso que aturde y ancla a los que están cerca',
      cd: 2.2, dmg: 38, radius: 70, stun: 0.5, stomp: 1, seismK: 2, root: 2 },

    { id: 'thousand-arrows', name: 'Mil Flechas', type: 'ground', kind: 'meteor',
      desc: 'Una lluvia de estacas cae en fila y clava a los enemigos al suelo',
      cd: 2.2, dmg: 38, count: 5, radius: 26, fall: 0.6, stun: 0.4, line: 1 },

    { id: 'drill-run', name: 'Taladro', type: 'ground', kind: 'jet',
      desc: 'Una broca que perfora en línea recta: cuanto más tiempo en el mismo enemigo, más daño',
      cd: 1.5, dmg: 3, radius: 110, width: 22, dur: 0.9, ramp: 1 },

    { id: 'sandstorm-ground', name: 'Tormenta Arena', type: 'ground', kind: 'buff', ladder: 'sandstorm',
      desc: 'Levantas una tormenta de arena: potencia Tierra, Roca y Acero, y castiga al resto',
      cd: 40, dur: 20, stacks: 1, weather: 'sand' },
  ],
  physical: ['bulldoze', 'bonemerang', 'spikes', 'sand-tomb', 'magnitude', 'dig', 'bone-club', 'stomping-tantrum', 'thousand-arrows', 'drill-run'],
  evo: {
    'mud-shot': ['Tierra Viva', 'shots'],
    'bulldoze': ['Terremoto', 'syn_aura'],
    'bonemerang': ['Ataque Óseo', 'atk'],
    'spikes': ['Fisura', 'syn_mine'],
    'sand-tomb': ['Fuerza Equina', 'syn_vortex'],
    'magnitude': ['Taladradora', 'atk'],
    'dig': ['Madriguera', 'syn_dash'],
    'mud-bomb': ['Aluvión Fangoso', 'atk'],
    'sand-field': ['Arenal', 'area'],
    'bone-club': ['Hueso Doble', 'atk'],
    'stomping-tantrum': ['Pataleta Doble', 'syn_grit'],
    'thousand-arrows': ['Diez Mil Flechas', 'syn_meteor'],
    'drill-run': ['Taladro Perforador', 'atk']
  },
  evoMods: {
    'mud-shot':  { t: '×1,5 daño, +2 gotas y la gota que no acierta deja un charco de lodo 2,5 s', m: { dmg: 1.5, count: 2, mudPool: 2.5 } },
    'bulldoze':  { t: '×1,5 daño y la Sacudida lanza 6 esquirlas que dejan 2 terrenos', m: { dmg: 1.5, shards: 6 } },
    'bonemerang': { t: '+1 hueso, ×1,6 daño y al arrancarse suelta 3 lascas en abanico', m: { count: 1, dmg: 1.6, lascas: 3 } },
    'spikes':    { t: '×1,8 daño, +2 púas ligadas por grietas: al estallar una, las cercanas estallan en cadena', m: { dmg: 1.8, count: 2, radius: 1.2, chain: 6 } },
    'sand-tomb': { t: '×1,4 daño, dos pozos (el segundo 0,8 s después) y el desplome deja un terreno 3 s', m: { dmg: 1.4, radius: 1.15, twin: 0.8, collapseTerrain: 3 } },
    'magnitude': { t: '×1,5 daño, +2 ondas y dos líneas laterales; las ondas que alcanzan a un Anclado sueltan una lasca', m: { dmg: 1.5, count: 2, fan: 0.45, lasca: 1 } },
    'dig':       { t: '×1,6 daño: estalla al entrar y al salir, y al brotar suelta 6 rocas', m: { dmg: 1.6, entry: 1, rocks: 6 } },
    'mud-bomb':  { t: '×1,6 daño, charco mayor y que dura 4 s, y al estallar suelta 4 grumos', m: { dmg: 1.6, pool: 4, poolK: 1.28, lumps: 4 } },
    'sand-field': { t: '×1,5 daño, dos zonas (una te sigue) y al expirar se desploman', m: { dmg: 1.5, twin: 1, collapse: 2 } },
    'bone-club': { t: '×1,7 daño y martillazo doble (el segundo 0,2 s después) con estallido de piedras', m: { dmg: 1.7, rapid: 2, rapidGap: 0.2, stones: 1 } },
    'stomping-tantrum': { t: '×1,5 daño, dos ondas (la segunda, mayor) y aturde un poco más', m: { dmg: 1.5, twin: 1, stun: 1.1 } },
    'thousand-arrows': { t: '×1,5 daño, dos filas y las estacas se quedan clavadas 1,5 s manteniendo el Anclado', m: { dmg: 1.5, rows: 2, linger: 1.5 } },
    'drill-run': { t: '×1,5 daño, atraviesa 2 enemigos y al acabar ancla ×3 y estalla', m: { dmg: 1.5, pierce: 1, finale: 3 } }
  }
};
