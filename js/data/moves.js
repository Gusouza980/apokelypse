/* ============ moves.js — catálogo de movimientos ============
 *
 * kind (comportamiento, implementado en systems/combat.js):
 *   projectile  dispara `count` proyectiles al enemigo más cercano
 *   melee       golpe en arco alrededor del Pokémon
 *   beam        rayo recto que atraviesa todo lo que pilla
 *   orbit       orbes que giran alrededor mientras el movimiento está activo
 *   nova        ráfaga radial en todas las direcciones
 *   aura        círculo de daño continuo alrededor
 *   buff        potenciador acumulable: aura de equipo, caduca
 *   ---- desde 2026-10-10 (mismos gráficos, otra forma de jugar) ----
 *   boomerang   sale hacia el enemigo y vuelve a ti, golpeando a la ida y a la vuelta
 *   chain       golpea a uno y salta a los `count` siguientes más cercanos
 *   mine        minas en el suelo que estallan al pisarlas
 *   meteor      caen `count` meteoros sobre enemigos cercanos (avisa la sombra)
 *   turret      deja algo que dispara solo durante `dur` segundos
 *   dash        cruzas hacia el enemigo golpeando todo el camino (sin recibir daño)
 *   trail       vas dejando charcos que dañan a lo que los pisa
 *   cone        muchos disparos cortos en abanico (aliento, chorro...)
 *   jet         chorro sostenido en la mira (lanza llamas): dura `dur` s y daña por tick
 *   sweep       láser que se clava en el más cercano y, si cae, gira al siguiente
 *   ---- desde 2026-10-19 (más ataques por tipo; mismos gráficos) ----
 *   homing      proyectiles que persiguen al enemigo
 *   bounce      un proyectil que rebota de enemigo en enemigo `bounce` veces
 *   charge      se carga `charge` s y sale un rayo enorme
 *   spin        giras golpeando todo alrededor `count` veces seguidas
 *   quake       una onda avanza por el suelo en línea: `count` explosiones
 *   vortex      un remolino atrae a los enemigos a su centro y les va dañando
 *   shove       onda alrededor que daña y aparta a los enemigos
 *   stun        zona con aviso que daña y deja aturdidos (quietos) `stun` s
 *   gust        un golpe en cono delante (viento), sin proyectil
 *   sting       varios golpes cortos que alternan izquierda y derecha
 *
 * En este fork se ejecutan TODOS los movimientos equipados a la vez.
 *
 * El icono no se guarda aquí: G.Icons lo compone (emblema del tipo +
 * insignia de la familia), ver ui/icons.js.
 *
 * Las mejoras (lvl 1 -> 5) salen de una escalera común por `kind`:
 *   mods multiplicativos -> dmg, cd, speed, radius, dur, amount, arc
 *   mods aditivos        -> count, pierce, stacks
 */
(() => {
  const LADDERS = {
    projectile: [
      { t: '+1 proyectil',                  m: { count: 1, spread: 1.4 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y +1 perforación',   m: { count: 1, pierce: 1, spread: 1.2 } }
    ],
    melee: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% alcance',                  m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: 'Golpea en 360° y +50% daño',    m: { arc: 9, dmg: 1.50 } }
    ],
    beam: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+30% alcance y grosor',         m: { radius: 1.30, width: 1.30 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+50% daño',                     m: { dmg: 1.50 } }
    ],
    orbit: [
      { t: '+1 orbe',                       m: { count: 1 } },
      { t: '+55% daño',                     m: { dmg: 1.55 } },
      { t: '+25% radio y gira más rápido',  m: { radius: 1.25, speed: 1.35 } },
      { t: '+1 orbe y +55% daño',           m: { count: 1, dmg: 1.55 } }
    ],
    nova: [
      { t: '+4 proyectiles',                m: { count: 4 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+4 proyectiles y +1 perforación', m: { count: 4, pierce: 1 } }
    ],
    pulse: [
      { t: '+30% radio',                    m: { radius: 1.30 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+30% radio y +40% daño',        m: { radius: 1.30, dmg: 1.40 } }
    ],
    aura: [
      { t: '+30% radio',                    m: { radius: 1.30 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: 'Golpea un 40% más a menudo',    m: { cd: 0.70 } },
      { t: '+30% radio y +50% daño',        m: { radius: 1.30, dmg: 1.50 } }
    ],
    boomerang: [
      { t: '+1 bumerán',                    m: { count: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+30% alcance',                  m: { radius: 1.30 } },
      { t: '+1 bumerán y +40% daño',        m: { count: 1, dmg: 1.40 } }
    ],
    chain: [
      { t: '+2 saltos',                     m: { count: 2 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+2 saltos y +40% daño',         m: { count: 2, dmg: 1.40 } }
    ],
    mine: [
      { t: '+1 mina',                       m: { count: 1 } },
      { t: '+50% daño',                     m: { dmg: 1.50 } },
      { t: '+30% radio de explosión',       m: { radius: 1.30 } },
      { t: '+1 mina y -25% recarga',        m: { count: 1, cd: 0.75 } }
    ],
    meteor: [
      { t: '+1 meteoro',                    m: { count: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+30% radio',                    m: { radius: 1.30 } },
      { t: '+2 meteoros y -20% recarga',    m: { count: 2, cd: 0.80 } }
    ],
    turret: [
      { t: '+50% daño',                     m: { dmg: 1.50 } },
      { t: 'Dispara un 35% más rápido',     m: { rate: 0.74 } },
      { t: '+1 a la vez',                   m: { count: 1 } },
      { t: '+50% duración y +40% daño',     m: { dur: 1.50, dmg: 1.40 } }
    ],
    dash: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+30% distancia',                m: { radius: 1.30 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+60% daño y más ancho',         m: { dmg: 1.60, width: 1.40 } }
    ],
    trail: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+40% duración',                 m: { dur: 1.40 } },
      { t: 'Charcos un 30% más grandes',    m: { radius: 1.30 } },
      { t: '+50% daño y +30% radio',        m: { dmg: 1.50, radius: 1.30 } }
    ],
    cone: [
      { t: '+3 disparos',                   m: { count: 3 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+30% alcance',                  m: { life: 1.30 } },
      { t: '+3 disparos y +1 perforación',  m: { count: 3, pierce: 1 } }
    ],
    jet: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+45% alcance y grosor',         m: { radius: 1.45, width: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+100% área del chorro, +35% duración y +40% daño',
        m: { radius: 1.414, width: 1.414, dur: 1.35, dmg: 1.40 } }
    ],
    homing: [
      { t: '+1 proyectil',                  m: { count: 1, spread: 1.3 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y +40% daño',      m: { count: 1, dmg: 1.40 } }
    ],
    bounce: [
      { t: '+1 rebote',                     m: { bounce: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y +1 rebote',      m: { count: 1, bounce: 1, spread: 1.3 } }
    ],
    sweep: [
      { t: '+40% duración',                 m: { dur: 1.40 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+40% de grosor',                m: { width: 1.40 } },
      { t: '+45% duración y +35% de grosor', m: { dur: 1.45, width: 1.35 } }
    ],
    charge: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+30% alcance y grosor',         m: { radius: 1.30, width: 1.30 } },
      { t: 'Carga más rápido y -20% recarga', m: { charge: 0.7, cd: 0.8 } },
      { t: '+50% daño',                     m: { dmg: 1.50 } }
    ],
    spin: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '+1 vuelta',                     m: { count: 1 } },
      { t: '-25% recarga y +30% daño',      m: { cd: 0.75, dmg: 1.30 } }
    ],
    quake: [
      { t: '+2 ondas',                      m: { count: 2 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+25% tamaño',                   m: { radius: 1.25 } },
      { t: '-25% recarga y +2 ondas',       m: { cd: 0.75, count: 2 } }
    ],
    vortex: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+30% radio',                    m: { radius: 1.30 } },
      { t: '+50% duración',                 m: { dur: 1.50 } },
      { t: 'Atrae más fuerte y +40% daño',  m: { pull: 1.40, dmg: 1.40 } }
    ],
    shove: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+50% empuje y +40% daño',       m: { knock: 1.50, dmg: 1.40 } }
    ],
    stun: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '+50% aturdimiento',             m: { stun: 1.50 } },
      { t: '-25% recarga y +30% daño',      m: { cd: 0.75, dmg: 1.30 } }
    ],
    gust: [
      { t: '+30% alcance',                  m: { radius: 1.30 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+25% alcance y arco más ancho', m: { radius: 1.25, arc: 1.20 } }
    ],
    sting: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% alcance',                  m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } }
    ],
    // escaleras propias de un golpe (campo `ladder` en RAW)
    summon: [
      { t: '+40% duración',                 m: { dur: 1.40 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+30% duración y +40% daño',     m: { dur: 1.30, dmg: 1.40 } }
    ],
    bonefling: [
      { t: '+1 proyectil',                  m: { count: 1, spread: 1.4 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y +35% daño',      m: { count: 1, dmg: 1.35, spread: 1.2 } }
    ],
    thief: [
      { t: '+2 acumulaciones máximas',      m: { stacks: 2 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-25% recarga y +50% duración de las acumulaciones', m: { cd: 0.75, dur: 1.50 } },
      { t: '+30% área y +30% daño',         m: { radius: 1.30, dmg: 1.30 } }
    ],
    cutter: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% de área',                  m: { radius: 1.25 } },
      { t: '+10% de probabilidad de crítico', m: { crit: 0.10 } },
      { t: '+40% daño, +20% de área y +10% de crítico', m: { dmg: 1.40, radius: 1.20, crit: 0.10 } }
    ],
    bouncy: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+1 burbuja',                    m: { count: 1 } },
      { t: '+1 rebote máximo',              m: { bounce: 1 } },
      { t: '+1 burbuja, +1 rebote y +30% daño', m: { count: 1, bounce: 1, dmg: 1.30 } }
    ],
    shuriken: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+1 golpe mínimo y máximo',      m: { hitsMin: 1, hitsMax: 1 } },
      { t: '+1 perforación y +30% daño',    m: { pierce: 1, dmg: 1.30 } }
    ],
    // Planta (19-11-2026)
    vine: [
      { t: '+30% de distancia del látigo',    m: { radius: 1.30 } },
      { t: '+35% de grosor del látigo',      m: { width: 1.35 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } }
    ],
    tornado: [
      { t: '+1 tornado',                    m: { count: 1, spread: 1.5 } },
      { t: '+25% de área',                  m: { size: 1.25 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } }
    ],
    bullet: [
      { t: '+1 golpe mínimo y máximo',      m: { hitsMin: 1, hitsMax: 1 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+1 proyectil (segunda línea de disparo)', m: { count: 1, spread: 1.4 } }
    ],
    seedbomb: [
      { t: '+30% de radio de explosión',    m: { radius: 1.30 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y +25% de explosión', m: { count: 1, radius: 1.25, spread: 1.3 } }
    ],
    trailblaze: [
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+30% de área de la explosión',  m: { radius: 1.30 } },
      { t: '+35% daño y +25% de área',      m: { dmg: 1.35, radius: 1.25 } }
    ],
    buff: [
      { t: '+1 acumulación máxima',         m: { stacks: 1 } },
      { t: '+40% potencia',                 m: { amount: 1.40 } },
      { t: '+50% duración',                 m: { dur: 1.50 } },
      { t: '+1 acumulación y +40% potencia', m: { stacks: 1, amount: 1.40 } }
    ]
  };

  const RAW = [
    // ---------------- NORMAL (pool común a todos) ----------------
    { id: 'tackle', name: 'Placaje', type: 'normal', kind: 'melee',
      desc: 'Embiste en arco a todo lo que tengas delante.',
      cd: 0.50, dmg: 13, radius: 48, arc: 1.7, knock: 90 },

    { id: 'quick-attack', name: 'Ataque Rápido', type: 'normal', kind: 'dash',
      desc: 'Cruzas como un rayo hacia el enemigo y golpeas todo el camino.',
      cd: 0.75, dmg: 20, radius: 110, width: 34, knock: 40 },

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
      desc: 'Aura de equipo: gran ATAQUE físico. Tú pagas un 0,2 % de tu vida actual por nivel (p. ej. nivel 10 → 2 %).',
      cd: 1.00, stat: 'patk', amount: 0.20, dur: 7, stacks: 4, hpCostPerLevel: 0.002 },

    // ---------------- FUEGO ----------------
    { id: 'ember', name: 'Ascuas', type: 'fire', kind: 'projectile',
      desc: 'Bola de fuego al enemigo más cercano.',
      cd: 0.52, dmg: 18, speed: 310, count: 1, spread: 0.12, pierce: 0, life: 1.6, size: 7, burn: 1 },

    { id: 'flamethrower', name: 'Lanzallamas', type: 'fire', kind: 'jet',
      desc: 'Sostiene un gran lanza llamas un instante; quema lo que toca.',
      cd: 1.05, dmg: 9, radius: 118, width: 22, dur: 0.46, rate: 0.085, burn: 1 },

    { id: 'fire-spin', name: 'Giro Fuego', type: 'fire', kind: 'orbit',
      desc: 'Llamas que giran a tu alrededor. Defensa constante.',
      cd: 0.30, dmg: 14, count: 3, radius: 62, speed: 2.4, size: 9, burn: 1 },

    { id: 'heat-wave', name: 'Onda Ígnea', type: 'fire', kind: 'pulse',
      desc: 'Una onda de fuego sale de ti, se abre en 360° y quema todo el camino.',
      cd: 1.25, dmg: 13, radius: 60, burn: 1 },

    // ---------------- AGUA ----------------
    { id: 'water-gun', name: 'Pistola Agua', type: 'water', kind: 'projectile',
      desc: 'Chorro perforante. Fiable a cualquier distancia.',
      cd: 0.44, dmg: 14, speed: 350, count: 1, spread: 0.10, pierce: 1, life: 1.5, size: 6 },

    { id: 'bubble', name: 'Burbuja', type: 'water', kind: 'nova',
      desc: 'Burbujas en abanico que ralentizan a quien tocan.',
      cd: 1.00, dmg: 9, speed: 210, count: 8, pierce: 0, life: 1.3, size: 8, slow: 0.45 },

    { id: 'hydro-pump', name: 'Hidrobomba', type: 'water', kind: 'beam',
      desc: 'Cañonazo de agua lento pero devastador.',
      cd: 1.50, dmg: 29, radius: 250, width: 30 },

    { id: 'aqua-ring', name: 'Acua Aro', type: 'water', kind: 'buff',
      desc: 'Aura de equipo: acumula REGENERACIÓN de vida.',
      cd: 0.90, stat: 'regen', amount: 1.6, dur: 8, stacks: 4 },

    // ---------------- PLANTA ----------------
    { id: 'vine-whip', name: 'Látigo Cepa', type: 'grass', kind: 'melee', ladder: 'vine',
      desc: 'Dos látigos de cepa azotan en línea recta hacia delante.',
      cd: 0.62, dmg: 16, radius: 92, width: 16, arc: 0.4, knock: 40 },

    { id: 'razor-leaf', name: 'Hoja Afilada', type: 'grass', kind: 'projectile',
      desc: 'Dos hojas afiladas salen disparadas y cortan todo lo que cruzan.',
      cd: 0.90, dmg: 10, speed: 330, count: 2, spread: 0.5, pierce: 2, life: 0.8, size: 6 },

    { id: 'leaf-storm', name: 'Tormenta Floral', type: 'grass', kind: 'aura',
      desc: 'Un torbellino de viento y hojas te rodea y daña sin parar a todo el que entra.',
      cd: 0.50, dmg: 12, radius: 88 },

    // (Antes Gigadrenado: curaba con cada golpe y estaba roto. Mismo id para no romper partidas.)
    { id: 'giga-drain', name: 'Hierba Lazo', type: 'grass', kind: 'aura',
      desc: 'Raíces que atrapan y machacan todo lo que tienes cerca.',
      cd: 0.55, dmg: 9, radius: 76 },

    // ---------------- ELÉCTRICO ----------------
    { id: 'thunder-shock', name: 'Impactrueno', type: 'electric', kind: 'projectile',
      desc: 'Descarga rapidísima que atraviesa varios enemigos.',
      cd: 0.40, dmg: 13, speed: 480, count: 1, spread: 0.08, pierce: 2, life: 1.1, size: 5 },

    { id: 'discharge', name: 'Chispazo', type: 'electric', kind: 'aura',
      desc: 'Campo eléctrico permanente alrededor de ti.',
      cd: 0.45, dmg: 8, radius: 70 },

    { id: 'thunderbolt', name: 'Rayo', type: 'electric', kind: 'chain',
      desc: 'Un rayo que salta de un enemigo a otro.',
      cd: 0.95, dmg: 21, count: 4, radius: 140 },

    // ---------------- PSÍQUICO ----------------
    // (11-10-2026: -22/-30 % de daño y persiguen menos; llenaban el ranking.)
    { id: 'confusion', name: 'Confusión', type: 'psychic', kind: 'projectile',
      desc: 'Onda que persigue sola a su objetivo.',
      cd: 0.58, dmg: 13, speed: 280, count: 1, spread: 0.1, pierce: 0, life: 2.2, size: 8, homing: 2.0 },

    { id: 'psybeam', name: 'Psicorrayo', type: 'psychic', kind: 'beam',
      desc: 'Rayo psíquico ancho y contundente.',
      cd: 1.15, dmg: 17, radius: 215, width: 40 },

    { id: 'psychic', name: 'Psíquico', type: 'psychic', kind: 'nova',
      desc: 'Estallido mental radial que busca enemigos.',
      cd: 1.35, dmg: 10, speed: 230, count: 12, pierce: 1, life: 1.6, size: 7, homing: 1.0 },

    // ---------------- TIPOS SECUNDARIOS ----------------
    { id: 'sludge', name: 'Residuos', type: 'poison', kind: 'projectile',
      desc: 'Lodo tóxico que envenena al impactar.',
      cd: 0.60, dmg: 17, speed: 290, count: 1, spread: 0.12, pierce: 0, life: 1.5, size: 8, poison: 1 },

    { id: 'mud-shot', name: 'Disparo Lodo', type: 'ground', kind: 'nova',
      desc: 'Salpica lodo alrededor y ralentiza.',
      cd: 1.10, dmg: 11, speed: 200, count: 7, pierce: 0, life: 1.0, size: 9, slow: 0.4 },

    { id: 'gust', name: 'Tornado', type: 'flying', kind: 'orbit',
      desc: 'Remolinos de viento que te escoltan.',
      cd: 0.26, dmg: 13, count: 3, radius: 72, speed: 2.8, size: 8, knock: 40 },

    { id: 'wing-attack', name: 'Ataque Ala', type: 'flying', kind: 'melee',
      desc: 'Barrido de alas amplio que empuja.',
      cd: 0.55, dmg: 14, radius: 58, arc: 1.9, knock: 70 },

    // ---------------- NORMAL (extra) ----------------
    { id: 'body-slam', name: 'Golpe Cuerpo', type: 'normal', kind: 'melee',
      desc: 'Placaje con todo el peso: lento, corto y brutal.',
      cd: 0.95, dmg: 30, radius: 46, arc: 2.2, knock: 140 },

    { id: 'hyper-voice', name: 'Vozarrón', type: 'normal', kind: 'nova',
      desc: 'Onda sonora que sale en todas direcciones.',
      cd: 1.15, dmg: 12, speed: 260, count: 9, pierce: 1, life: 0.9, size: 7 },

    // ---------------- VENENO (extra) ----------------
    { id: 'poison-sting', name: 'Picotazo Veneno', type: 'poison', kind: 'projectile',
      desc: 'Aguijón rápido que envenena.',
      cd: 0.34, dmg: 8, speed: 420, count: 1, spread: 0.08, pierce: 0, life: 1.0, size: 4, poison: 1 },

    { id: 'toxic', name: 'Tóxico', type: 'poison', kind: 'trail',
      desc: 'Vas dejando charcos de veneno que intoxican a quien los pisa.',
      cd: 0.3, dmg: 6, radius: 26, dur: 3, poison: 1 },

    // ---------------- TIERRA (extra) ----------------
    { id: 'bulldoze', name: 'Terratemblor', type: 'ground', kind: 'aura',
      desc: 'Sacude el suelo: daña y frena a lo cercano.',
      cd: 0.7, dmg: 11, radius: 80, slow: 0.35 },

    // ---------------- BICHO ----------------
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

    // ---------------- ROCA ----------------
    { id: 'rock-throw', name: 'Lanzarrocas', type: 'rock', kind: 'projectile',
      desc: 'Pedrusco pesado que empuja al enemigo.',
      cd: 0.7, dmg: 24, speed: 260, count: 1, spread: 0.12, pierce: 0, life: 1.4, size: 9, knock: 90 },

    { id: 'rock-slide', name: 'Avalancha', type: 'rock', kind: 'meteor',
      desc: 'Caen rocas del cielo sobre los enemigos cercanos.',
      cd: 1.3, dmg: 21, count: 3, radius: 46, knock: 50 },     // (12-10-2026: era 26; mataba el doble que la media)

    // ---------------- HIELO ----------------
    { id: 'ice-beam', name: 'Rayo Hielo', type: 'ice', kind: 'beam',
      desc: 'Rayo helado que congela casi del todo.',
      cd: 1.1, dmg: 20, radius: 220, width: 30, slow: 0.7 },

    { id: 'powder-snow', name: 'Nieve Polvo', type: 'ice', kind: 'aura',
      desc: 'Ventisca a tu alrededor que ralentiza.',
      cd: 0.55, dmg: 8, radius: 76, slow: 0.45 },

    // ---------------- LUCHA ----------------
    { id: 'karate-chop', name: 'Golpe Kárate', type: 'fighting', kind: 'melee',
      desc: 'Golpe seco y potente al frente.',
      cd: 0.5, dmg: 18, radius: 50, arc: 1.2, knock: 110 },

    { id: 'aura-sphere', name: 'Esfera Aural', type: 'fighting', kind: 'projectile',
      desc: 'Esfera de energía que nunca falla.',
      cd: 0.62, dmg: 17, speed: 300, count: 1, spread: 0.1, pierce: 0, life: 2.0, size: 8, homing: 4 },

    // ---------------- FANTASMA ----------------
    { id: 'lick', name: 'Lengüetazo', type: 'ghost', kind: 'melee',
      desc: 'Lametazo espectral que paraliza un poco.',
      cd: 0.48, dmg: 12, radius: 48, arc: 1.8, slow: 0.4 },

    { id: 'shadow-ball', name: 'Bola Sombra', type: 'ghost', kind: 'projectile',
      desc: 'Esfera oscura que atraviesa a varios.',
      cd: 0.66, dmg: 19, speed: 280, count: 1, spread: 0.1, pierce: 2, life: 1.6, size: 9 },

    // ---------------- DRAGÓN ----------------
    { id: 'dragon-rage', name: 'Furia Dragón', type: 'dragon', kind: 'beam',
      desc: 'Llamarada dracónica en línea recta.',
      cd: 1.0, dmg: 24, radius: 230, width: 34 },

    { id: 'dragon-dance', name: 'Danza Dragón', type: 'dragon', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y VELOCIDAD, más rápido que Danza Espada.',
      cd: 0.7, stats: { patk: 0.09, spd: 0.07 }, dur: 7, stacks: 5 },

    // ---------------- HADA ----------------
    { id: 'fairy-wind', name: 'Viento Feérico', type: 'fairy', kind: 'nova',
      desc: 'Brisa mágica en todas direcciones.',
      cd: 1.0, dmg: 11, speed: 230, count: 10, pierce: 0, life: 1.2, size: 7 },

    { id: 'dazzling-gleam', name: 'Brillo Mágico', type: 'fairy', kind: 'aura',
      desc: 'Destello a tu alrededor.',
      cd: 0.5, dmg: 9, radius: 72 },

    // ---------------- ACERO ----------------
    { id: 'metal-claw', name: 'Garra Metal', type: 'steel', kind: 'melee',
      desc: 'Zarpazo de acero en arco.',
      cd: 0.5, dmg: 15, radius: 50, arc: 1.6, knock: 60 },

    { id: 'flash-cannon', name: 'Foco Resplandor', type: 'steel', kind: 'beam',
      desc: 'Rayo de luz metálica que perfora.',
      cd: 1.05, dmg: 23, radius: 220, width: 30 },

    // ---------------- SINIESTRO ----------------
    { id: 'bite', name: 'Mordisco', type: 'dark', kind: 'melee',
      desc: 'Dentellada rápida que hace retroceder.',
      cd: 0.45, dmg: 14, radius: 46, arc: 1.5, knock: 70 },

    { id: 'dark-pulse', name: 'Pulso Umbrío', type: 'dark', kind: 'nova',
      desc: 'Onda de energía oscura en todas direcciones.',
      cd: 1.15, dmg: 14, speed: 240, count: 10, pierce: 1, life: 1.1, size: 8 },

    { id: 'night-shade', name: 'Tinieblas', type: 'dark', kind: 'aura',
      desc: 'Una sombra te rodea y consume lo cercano.',
      cd: 0.5, dmg: 9, radius: 72 },

    // ---------------- NUEVOS (2026-10-10): mismas formas, otras mecánicas ----------------
    { id: 'bonemerang', name: 'Huesomerang', type: 'ground', kind: 'boomerang',
      desc: 'Un hueso que va y vuelve golpeando fuerte.',
      cd: 0.95, dmg: 16, speed: 300, count: 1, radius: 230, size: 8, knock: 40 },

    { id: 'psycho-cut', name: 'Psicocorte', type: 'psychic', kind: 'boomerang',
      desc: 'Cuchillas psíquicas que vuelven a ti.',
      cd: 0.8, dmg: 9, speed: 360, count: 2, spread: 0.6, radius: 200, size: 7 },

    { id: 'spikes', name: 'Púas', type: 'ground', kind: 'mine',
      desc: 'Siembra púas que estallan al pisarlas.',
      cd: 1.2, dmg: 18, count: 2, radius: 60, dur: 8 },

    { id: 'toxic-spikes', name: 'Púas Tóxicas', type: 'poison', kind: 'mine',
      desc: 'Púas venenosas que envenenan mucho al estallar.',
      cd: 1.1, dmg: 11, count: 2, radius: 56, dur: 8, poison: 2 },

    { id: 'hail', name: 'Granizo', type: 'ice', kind: 'meteor',
      desc: 'Bolas de hielo caen sobre los enemigos y los frenan.',
      cd: 1.2, dmg: 18, count: 4, radius: 40, slow: 0.4 },

    { id: 'meteor-mash', name: 'Puño Meteoro', type: 'steel', kind: 'meteor',
      desc: 'Dos meteoros de acero que aplastan donde caen.',
      cd: 1.4, dmg: 34, count: 2, radius: 54, knock: 80 },

    { id: 'will-o-wisp', name: 'Fuego Fatuo', type: 'fire', kind: 'turret',
      desc: 'Deja una llama flotante que dispara sola y quema.',
      cd: 3.5, dmg: 15, rate: 0.55, dur: 6, count: 1, range: 300, speed: 300, size: 7, burn: 1 },

    { id: 'substitute', name: 'Sustituto', type: 'normal', kind: 'turret',
      desc: 'Un muñeco que se queda disparando por ti.',
      cd: 4.0, dmg: 14, rate: 0.4, dur: 6, count: 1, range: 280, speed: 320, size: 6 },

    { id: 'aerial-ace', name: 'Golpe Aéreo', type: 'flying', kind: 'dash',
      desc: 'Te lanzas en picado y cortas todo lo que cruzas.',
      cd: 0.75, dmg: 18, radius: 120, width: 40, knock: 60 },

    { id: 'flame-wheel', name: 'Rueda Fuego', type: 'fire', kind: 'trail',
      desc: 'Corres envuelto en fuego y dejas un rastro de llamas.',
      cd: 0.28, dmg: 10, radius: 28, dur: 2.6, burn: 1 },

    { id: 'bubble-beam', name: 'Rayo Burbuja', type: 'water', kind: 'jet',
      desc: 'Un chorro sostenido de burbujas en cono, como un lanzallamas de agua: moja y frena a todo lo que toca.',
      cd: 1.0, dmg: 7, radius: 118, width: 24, dur: 0.5, rate: 0.09, slow: 0.3 },

    { id: 'aqua-cutter', name: 'Hidrocorte', type: 'water', kind: 'melee', ladder: 'cutter',
      desc: 'Una cuchilla de agua se forma ante ti y corta en arco. Tiene un 10% extra de probabilidad de crítico.',
      cd: 0.78, dmg: 14, radius: 59, arc: 1.2, knock: 30, crit: 0.10 },   // el bono de cuerpo a cuerpo (abajo) lo deja en 17 de daño, 74 de alcance y 1,5 de arco

    { id: 'bouncy-bubble', name: 'Burbuja Saltarina', type: 'water', kind: 'bounce', ladder: 'bouncy',
      desc: 'Tres burbujas rápidas que rebotan de enemigo en enemigo y estallan tras el último rebote.',
      cd: 1.1, dmg: 11, speed: 400, count: 3, spread: 0.34, pierce: 0, life: 1.7, size: 7, bounce: 3 },

    { id: 'water-shuriken', name: 'Shuriken de Agua', type: 'water', kind: 'projectile', ladder: 'shuriken',
      desc: 'Shurikens hechos de agua que atraviesan al primer enemigo. Cada tiro lanza de 2 a 3.',
      cd: 1.0, dmg: 7, speed: 430, count: 1, spread: 0.22, pierce: 1, life: 0.75, size: 6, hitsMin: 2, hitsMax: 3 },

    { id: 'hex', name: 'Infortunio', type: 'ghost', kind: 'chain',
      desc: 'Una llama fantasmal brota bajo el enemigo y se propaga a los cercanos. Mucho más daño si están quemados, envenenados o frenados.',
      cd: 0.9, dmg: 17, count: 4, radius: 150, hex: 1.7 },

    // ================= NUEVOS (19-10-2026): todos los tipos con 5 o más =================
    // Normal
    { id: 'hyper-beam', name: 'Hiperrayo', type: 'normal', kind: 'charge',
      desc: 'Se carga un momento y suelta un rayo enorme que lo atraviesa todo.',
      cd: 2.2, charge: 0.75, dmg: 58, radius: 300, width: 44 },
    { id: 'rapid-spin', name: 'Giro Rápido', type: 'normal', kind: 'spin',
      desc: 'Giras sobre ti mismo golpeando todo lo que te rodea varias veces.',
      cd: 1.0, dmg: 9, count: 3, radius: 62 },
    // Fuego
    { id: 'flame-charge', name: 'Nitrocarga', type: 'fire', kind: 'dash',
      desc: 'Te lanzas envuelto en llamas y quemas todo el camino.',
      cd: 0.8, dmg: 19, radius: 115, width: 36, burn: 1 },
    // Agua
    { id: 'whirlpool', name: 'Torbellino', type: 'water', kind: 'vortex',
      desc: 'Un remolino que arrastra a los enemigos a su centro y los va dañando.',
      cd: 3.0, dmg: 8, radius: 72, dur: 2.6, pull: 150 },
    // Planta
    { id: 'seed-bomb', name: 'Bomba Germen', type: 'grass', kind: 'projectile', ladder: 'seedbomb',
      desc: 'Una semilla explosiva que estalla en una nube de polen donde impacta.',
      cd: 0.85, dmg: 15, speed: 300, count: 1, spread: 0.1, pierce: 0, life: 0.95, size: 7, radius: 46, blast: 1 },
    { id: 'energy-ball', name: 'Energibola', type: 'grass', kind: 'homing',
      desc: 'Una bola de energía que persigue al enemigo.',
      cd: 0.62, dmg: 19, speed: 280, life: 2.0, size: 8, homing: 5 },
    { id: 'solar-beam', name: 'Rayo Solar', type: 'grass', kind: 'charge',
      desc: 'Absorbe luz un momento y la suelta en un rayo enorme.',
      cd: 2.3, charge: 0.85, dmg: 40, radius: 290, width: 40, dur: 0.4 },
    // Eléctrico
    { id: 'thunder-wave', name: 'Onda Trueno', type: 'electric', kind: 'stun',
      desc: 'Una descarga que sale de ti hacia delante y paraliza a los que pilla.',
      cd: 1.6, dmg: 22, radius: 102, stun: 1.0 },
    { id: 'electro-ball', name: 'Bola Voltio', type: 'electric', kind: 'bounce',
      desc: 'Una bola eléctrica que salta de enemigo en enemigo.',
      cd: 0.62, dmg: 10, speed: 340, life: 1.6, size: 7, bounce: 3 },
    // Psíquico
    { id: 'extrasensory', name: 'Paranormal', type: 'psychic', kind: 'shove',
      desc: 'Una onda mental que daña y aparta a todos los que tienes cerca.',
      cd: 1.2, dmg: 16, radius: 92, knock: 320 },
    { id: 'mist-ball', name: 'Bola Neblina', type: 'psychic', kind: 'homing',
      desc: 'Una bola de bruma que persigue al enemigo y le frena.',
      cd: 0.55, dmg: 13, speed: 270, life: 2.0, size: 8, homing: 5, slow: 0.3 },
    // Veneno
    { id: 'acid-spray', name: 'Bomba Ácida', type: 'poison', kind: 'bounce',
      desc: 'Un chorro ácido que salta entre enemigos y los envenena.',
      cd: 0.66, dmg: 8, speed: 310, life: 1.6, size: 7, bounce: 3, poison: 1 },
    // Tierra
    { id: 'sand-tomb', name: 'Bucle Arena', type: 'ground', kind: 'vortex',
      desc: 'Un remolino de arena que atrapa y arrastra a los enemigos.',
      cd: 3.0, dmg: 9, radius: 70, dur: 2.6, pull: 140 },
    { id: 'magnitude', name: 'Magnitud', type: 'ground', kind: 'quake',
      desc: 'El suelo revienta en línea delante de ti, onda tras onda.',
      cd: 1.15, dmg: 18, count: 6, radius: 30 },
    // Volador
    { id: 'whirlwind', name: 'Remolino', type: 'flying', kind: 'shove',
      desc: 'Un golpe de viento que barre a todos los que tienes cerca.',
      cd: 1.1, dmg: 14, radius: 96, knock: 360 },
    { id: 'air-slash', name: 'Tajo Aéreo', type: 'flying', kind: 'homing',
      desc: 'Dos cuchillas de aire que buscan al enemigo.',
      cd: 0.55, dmg: 9, count: 2, spread: 0.35, speed: 330, life: 1.6, size: 7, homing: 4 },
    // Bicho
    { id: 'signal-beam', name: 'Rayo Señal', type: 'bug', kind: 'sweep',
      desc: 'Un láser que apunta al enemigo más cercano y lo atraviesa hasta el final de su alcance. Si cae y el haz sigue activo, gira hacia el siguiente.',
      cd: 2.6, dmg: 10, dur: 1.4, rate: 0.12, width: 18, range: 300, infest: 3 },
    { id: 'u-turn', name: 'Ida y Vuelta', type: 'bug', kind: 'dash',
      desc: 'Cruzas entre los enemigos golpeando a todos los del camino.',
      cd: 0.7, dmg: 17, radius: 120, width: 34, infest: 3 },
    // Roca
    { id: 'rock-tomb', name: 'Tumba Rocas', type: 'rock', kind: 'stun',
      desc: 'Caen rocas donde avisa el suelo y dejan atrapados a los que pilla.',
      cd: 1.7, dmg: 31, radius: 56, stun: 0.9 },
    { id: 'ancient-power', name: 'Poder Pasado', type: 'rock', kind: 'orbit',
      desc: 'Rocas antiguas que giran a tu alrededor.',
      cd: 0.28, dmg: 13, count: 3, radius: 70, speed: 2.6, size: 9 },
    { id: 'power-gem', name: 'Joya de Luz', type: 'rock', kind: 'bounce',
      desc: 'Un destello de gema que rebota de enemigo en enemigo.',
      cd: 0.66, dmg: 11, speed: 320, life: 1.6, size: 8, bounce: 3 },
    // Hielo
    { id: 'ice-shard', name: 'Canto Helado', type: 'ice', kind: 'homing',
      desc: 'Esquirlas rapidísimas que persiguen al enemigo.',
      cd: 0.32, dmg: 9, speed: 380, life: 1.5, size: 6, homing: 7 },
    { id: 'freeze-dry', name: 'Liofilización', type: 'ice', kind: 'stun',
      desc: 'Un frío repentino que avisa en el suelo y deja congelados a los que pilla.',
      cd: 1.6, dmg: 24, radius: 60, stun: 1.0 },
    // Lucha
    { id: 'rolling-kick', name: 'Patada Giro', type: 'fighting', kind: 'spin',
      desc: 'Patadas en giro que golpean todo lo que tienes alrededor.',
      cd: 0.95, dmg: 11, count: 3, radius: 60 },
    { id: 'vacuum-wave', name: 'Onda Vacío', type: 'fighting', kind: 'shove',
      desc: 'Un puñetazo al aire que lanza una onda y aparta a los enemigos.',
      cd: 1.1, dmg: 17, radius: 88, knock: 330 },
    { id: 'dynamic-punch', name: 'Puño Dinámico', type: 'fighting', kind: 'stun',
      desc: 'Un puñetazo tremendo donde avisa el suelo: deja aturdidos a los que pilla.',
      cd: 1.7, dmg: 33, radius: 54, stun: 0.9 },
    // Fantasma
    { id: 'shadow-sneak', name: 'Sombra Vil', type: 'ghost', kind: 'homing',
      desc: 'Una sombra que se arrastra por el suelo y sube bajo el enemigo para dañarlo.',
      cd: 0.45, dmg: 14, speed: 300, life: 1.8, size: 7, homing: 6 },
    { id: 'ominous-wind', name: 'Viento Aciago', type: 'ghost', kind: 'vortex',
      desc: 'Un viento maldito que arremolina a los enemigos y los va dañando.',
      cd: 3.0, dmg: 9, radius: 74, dur: 2.6, pull: 140 },
    // Fantasma (nuevos 18-11-2026)
    { id: 'last-respects', name: 'Homenaje Póstumo', type: 'ghost', kind: 'turret', ladder: 'summon',
      desc: 'Invoca pequeños fantasmas que persiguen a los enemigos y los golpean con la lengua durante un rato.',
      cd: 6.0, dmg: 10, count: 2, dur: 7, radius: 38, rate: 0.85, speed: 125 },
    { id: 'shadow-bone', name: 'Hueso Sombra', type: 'ghost', kind: 'projectile', ladder: 'bonefling',
      desc: 'Un hueso etéreo y desgastado que se astilla al impactar.',
      cd: 0.95, dmg: 22, speed: 330, count: 1, spread: 0.12, pierce: 0, life: 1.3, size: 8 },
    { id: 'spectral-thief', name: 'Ladrón Espectral', type: 'ghost', kind: 'dash', ladder: 'thief',
      desc: 'Te escondes en el suelo, corres como una sombra y saltas bajo el enemigo golpeando en área. Cada uso aumenta el daño.',
      cd: 2.4, dmg: 20, radius: 54, dist: 190, stacks: 5, dur: 3 },
    // Planta (nuevos 19-11-2026)
    { id: 'leaf-tornado', name: 'Ciclón de Hojas', type: 'grass', kind: 'projectile', ladder: 'tornado',
      desc: 'Lanza tornados de hojas que avanzan y dañan a todo lo que atraviesan.',
      cd: 2.2, dmg: 11, speed: 120, count: 1, spread: 0.3, pierce: 999, life: 2.1, size: 20, tick: 0.28 },
    { id: 'bullet-seed', name: 'Recurrente', type: 'grass', kind: 'projectile', ladder: 'bullet',
      desc: 'Una ráfaga de semillas verdes contra el enemigo más cercano. Cada tiro lanza de 2 a 4.',
      cd: 1.0, dmg: 6, speed: 400, count: 1, spread: 0.22, pierce: 0, life: 0.8, size: 5, hitsMin: 2, hitsMax: 4 },
    { id: 'trailblaze', name: 'Abrecaminos', type: 'grass', kind: 'dash', ladder: 'trailblaze',
      desc: 'Una embestida súbita que abre camino entre la hierba y estalla en hojas al chocar.',
      cd: 2.2, dmg: 22, radius: 60, dist: 175, width: 34 },
    // Dragón
    { id: 'dragon-breath', name: 'Dragoaliento', type: 'dragon', kind: 'cone',
      desc: 'Un aliento de dragón en abanico corto que frena.',
      cd: 0.7, dmg: 7, count: 7, arc: 0.95, speed: 330, life: 0.5, size: 7, slow: 0.25 },
    { id: 'dragon-claw', name: 'Garra Dragón', type: 'dragon', kind: 'melee',
      desc: 'Un zarpazo de dragón en arco.',
      cd: 0.52, dmg: 19, radius: 52, arc: 2.0, knock: 70 },
    { id: 'outrage', name: 'Enfado', type: 'dragon', kind: 'spin',
      desc: 'Una furia de golpes en giro que no deja a nadie en pie.',
      cd: 1.1, dmg: 12, count: 4, radius: 64 },
    // Hada
    { id: 'draining-kiss', name: 'Beso Drenaje', type: 'fairy', kind: 'homing',
      desc: 'Un beso que persigue al enemigo y te cura un poco al darle.',
      cd: 0.55, dmg: 13, speed: 280, life: 2.0, size: 7, homing: 5, drain: 1 },
    { id: 'play-rough', name: 'Carantoña', type: 'fairy', kind: 'melee',
      desc: 'Un ataque juguetón pero muy fuerte en arco.',
      cd: 0.6, dmg: 22, radius: 50, arc: 2.0, knock: 60 },
    { id: 'disarming-voice', name: 'Voz Cautivadora', type: 'fairy', kind: 'shove',
      desc: 'Un grito encantador que daña y aparta a los que tienes cerca.',
      cd: 1.15, dmg: 15, radius: 94, knock: 300 },
    // Acero
    { id: 'mirror-shot', name: 'Disparo Espejo', type: 'steel', kind: 'bounce',
      desc: 'Un destello metálico que rebota entre los enemigos.',
      cd: 0.64, dmg: 10, speed: 340, life: 1.6, size: 7, bounce: 3 },
    { id: 'gyro-ball', name: 'Giro Bola', type: 'steel', kind: 'spin',
      desc: 'Giras como una bola de acero golpeando todo alrededor.',
      cd: 1.05, dmg: 12, count: 3, radius: 60 },
    // Siniestro
    { id: 'sucker-punch', name: 'Golpe Bajo', type: 'dark', kind: 'homing',
      desc: 'Un golpe a traición que busca al enemigo.',
      cd: 0.7, dmg: 22, speed: 330, life: 1.6, size: 7, homing: 6 },
    { id: 'night-slash', name: 'Tajo Umbrío', type: 'dark', kind: 'spin',
      desc: 'Cortes en giro que alcanzan a todo lo que te rodea.',
      cd: 1.0, dmg: 11, count: 3, radius: 62 },

    // ================= POTENCIADORES POR TIPO (19-10-2026) =================
    { id: 'sunny-day', name: 'Día Soleado', type: 'fire', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes de Fuego (más si hay sol).',
      cd: 0.90, typeBoost: { fire: 0.10 }, dur: 7, stacks: 5, wx: { sun: 1.25 } },
    { id: 'morning-sun', name: 'Sol Matinal', type: 'fire', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más si hay sol).',
      cd: 0.90, stat: 'regen', amount: 1.7, dur: 8, stacks: 4, wx: { sun: 1.25 } },

    { id: 'rain-dance', name: 'Danza Lluvia', type: 'water', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes de Agua (más si llueve).',
      cd: 0.90, typeBoost: { water: 0.10 }, dur: 7, stacks: 5, wx: { rain: 1.25 } },

    { id: 'charge', name: 'Carga', type: 'electric', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial y un poco de DEFENSA.',
      cd: 0.85, stats: { satk: 0.10, def: 0.04 }, dur: 7, stacks: 5 },
    { id: 'electric-terrain', name: 'Terreno Eléctrico', type: 'electric', kind: 'buff',
      desc: 'Aura de equipo: potencia tus golpes Eléctricos.',
      cd: 0.90, typeBoost: { electric: 0.09 }, dur: 7, stacks: 5 },

    { id: 'growth', name: 'Desarrollo', type: 'grass', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y especial.',
      cd: 0.85, stats: { patk: 0.09, satk: 0.09 }, dur: 7, stacks: 5 },
    { id: 'grassy-terrain', name: 'Campo de Hierba', type: 'grass', kind: 'buff',
      desc: 'Aura de equipo: regenera vida y potencia golpes de Planta.',
      cd: 0.90, stat: 'regen', amount: 1.4, typeBoost: { grass: 0.06 }, dur: 8, stacks: 4 },

    { id: 'snowscape', name: 'Paisaje Nevado', type: 'ice', kind: 'buff',
      desc: 'Aura de equipo: potencia Hielo y un poco de DEFENSA (más si nieva).',
      cd: 0.90, stats: { def: 0.04 }, typeBoost: { ice: 0.08 }, dur: 7, stacks: 5, wx: { snow: 1.25 } },
    { id: 'aurora-veil', name: 'Velo Aurora', type: 'ice', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA (más si nieva).',
      cd: 0.90, stat: 'def', amount: 0.10, dur: 7, stacks: 5, wx: { snow: 1.25 } },

    { id: 'bulk-up', name: 'Corpulencia', type: 'fighting', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y DEFENSA.',
      cd: 0.85, stats: { patk: 0.10, def: 0.05 }, dur: 7, stacks: 5 },
    { id: 'victory-dance', name: 'Danza Triunfal', type: 'fighting', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE físico, DEFENSA y VELOCIDAD.',
      cd: 0.90, stats: { patk: 0.07, def: 0.04, spd: 0.07 }, dur: 7, stacks: 5 },

    { id: 'acid-armor', name: 'Armadura Ácida', type: 'poison', kind: 'buff',
      desc: 'Aura de equipo: acumula mucha DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.10, dur: 7, stacks: 5 },
    { id: 'coil', name: 'Enrosque', type: 'poison', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y DEFENSA.',
      cd: 0.85, stats: { patk: 0.08, def: 0.05 }, dur: 7, stacks: 5 },

    { id: 'shore-up', name: 'Recogida', type: 'ground', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más en tormenta de arena).',
      cd: 0.90, stat: 'regen', amount: 1.8, dur: 8, stacks: 4, wx: { sand: 1.25 } },
    { id: 'mud-sport', name: 'Chapoteo Lodo', type: 'ground', kind: 'buff',
      desc: 'Aura de equipo: reduce el daño Eléctrico que recibes.',
      cd: 0.90, defType: { electric: 0.08 }, dur: 7, stacks: 5 },

    { id: 'tailwind', name: 'Viento Afín', type: 'flying', kind: 'buff',
      desc: 'Aura de equipo: acumula VELOCIDAD.',
      cd: 0.80, stat: 'spd', amount: 0.12, dur: 7, stacks: 5 },
    { id: 'roost', name: 'Respiro', type: 'flying', kind: 'buff',
      desc: 'Aura de equipo: regenera vida.',
      cd: 0.90, stat: 'regen', amount: 1.6, dur: 8, stacks: 4 },

    { id: 'calm-mind', name: 'Paz Mental', type: 'psychic', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial y DEFENSA.',
      cd: 0.85, stats: { satk: 0.10, def: 0.05 }, dur: 7, stacks: 5 },
    { id: 'cosmic-power', name: 'Masa Cósmica', type: 'psychic', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.09, dur: 7, stacks: 5 },

    { id: 'quiver-dance', name: 'Danza Aleteo', type: 'bug', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE especial, DEFENSA y VELOCIDAD.',
      cd: 0.90, stats: { satk: 0.08, def: 0.04, spd: 0.07 }, dur: 7, stacks: 5 },
    { id: 'defend-order', name: '¡A defender!', type: 'bug', kind: 'buff',
      desc: 'Aura de equipo: acumula DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.09, dur: 7, stacks: 5 },

    { id: 'rock-polish', name: 'Pulimento', type: 'rock', kind: 'buff',
      desc: 'Aura de equipo: acumula VELOCIDAD.',
      cd: 0.80, stat: 'spd', amount: 0.12, dur: 7, stacks: 5 },
    { id: 'sandstorm', name: 'Tormenta Arena', type: 'rock', kind: 'buff',
      desc: 'Aura de equipo: potencia Roca y un poco de DEFENSA (más en arena).',
      cd: 0.90, stats: { def: 0.04 }, typeBoost: { rock: 0.08 }, dur: 7, stacks: 5, wx: { sand: 1.25 } },

    { id: 'curse', name: 'Maldición', type: 'ghost', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE físico. Tú pagas un 0,1 % de tu vida actual por nivel (p. ej. nivel 10 → 1 %).',
      cd: 0.95, stat: 'patk', amount: 0.13, dur: 7, stacks: 5, hpCostPerLevel: 0.001 },
    { id: 'phantom-force', name: 'Paso Fantasma', type: 'ghost', kind: 'buff',
      desc: 'Aura de equipo: acumula VELOCIDAD y DEFENSA.',
      cd: 0.85, stats: { spd: 0.08, def: 0.05 }, dur: 7, stacks: 5 },

    { id: 'clangorous-soul', name: 'Clamor Escama', type: 'dragon', kind: 'buff',
      desc: 'Aura de equipo: sube varios atributos. Tú pagas un 0,1 % de tu vida actual por nivel (p. ej. nivel 10 → 1 %).',
      cd: 0.95, stats: { patk: 0.07, satk: 0.07, def: 0.05, spd: 0.07 }, dur: 7, stacks: 5, hpCostPerLevel: 0.001 },

    { id: 'nasty-plot', name: 'Maquinación', type: 'dark', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE especial.',
      cd: 0.85, stat: 'satk', amount: 0.13, dur: 7, stacks: 5 },
    { id: 'hone-claws', name: 'Afilagarras', type: 'dark', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico.',
      cd: 0.85, stat: 'patk', amount: 0.10, dur: 7, stacks: 5 },

    { id: 'iron-defense', name: 'Defensa Férrea', type: 'steel', kind: 'buff',
      desc: 'Aura de equipo: acumula mucha DEFENSA.',
      cd: 0.85, stat: 'def', amount: 0.11, dur: 7, stacks: 5 },
    { id: 'shift-gear', name: 'Cambio de Marcha', type: 'steel', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y VELOCIDAD.',
      cd: 0.80, stats: { patk: 0.08, spd: 0.10 }, dur: 7, stacks: 5 },

    { id: 'geomancy', name: 'Geocontrol', type: 'fairy', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE especial, DEFENSA y VELOCIDAD (más lento).',
      cd: 1.20, stats: { satk: 0.08, def: 0.04, spd: 0.08 }, dur: 7, stacks: 5 },
    { id: 'moonlight', name: 'Luz de Luna', type: 'fairy', kind: 'buff',
      desc: 'Aura de equipo: regenera vida (más con sol, menos con lluvia).',
      cd: 0.90, stat: 'regen', amount: 1.7, dur: 8, stacks: 4, wx: { sun: 1.25, rain: 0.85 } }
  ];

  // Cuerpo a cuerpo (12-10-2026): +20 % de daño y +25 % de alcance y de arco
  // (y -25 % de daño recibido mientras sea tu ataque activo, en player.js).
  // Pegaban bien, pero había que arriesgar mucho más que con los de distancia.
  for (const m of RAW) {
    if (m.kind !== 'melee') continue;
    m.dmg = Math.round(m.dmg * 1.2);
    m.radius = Math.round(m.radius * 1.25);
    if (m.arc) m.arc = Math.min(3, +(m.arc * 1.25).toFixed(2));
  }

  // Pool de movimientos por tipo. Los ataques Normal los tienen todos;
  // los potenciadores Normal, sólo los de ese tipo (más 3 universales).
  const POOL = {};
  for (const m of RAW) (POOL[m.type] = POOL[m.type] || []).push(m.id);

  /*
   * Físico o especial (G.Stats), como en los juegos. Los de estado que aquí sí
   * hacen daño van por lo que hacen: trampas y golpes, físicos (Púas, Disparo
   * Demora, Sustituto); efectos y energía, especiales (Tóxico, Granizo, Fuego
   * Fatuo). Los potenciadores (buff) no tienen: no hacen daño.
   */
  const PHYSICAL = new Set(['tackle', 'quick-attack', 'vine-whip', 'razor-leaf', 'wing-attack', 'body-slam', 'poison-sting',
    'bulldoze', 'bug-bite', 'string-shot', 'rock-throw', 'rock-slide', 'karate-chop', 'lick', 'metal-claw', 'bite',
    'bonemerang', 'psycho-cut', 'spikes', 'toxic-spikes', 'meteor-mash', 'substitute', 'aerial-ace', 'flame-wheel',
    // nuevos del 19-10-2026
    'rapid-spin', 'flame-charge', 'seed-bomb', 'sand-tomb', 'magnitude', 'u-turn', 'rock-tomb', 'ice-shard',
    'rolling-kick', 'dynamic-punch', 'shadow-sneak', 'dragon-claw', 'outrage', 'play-rough', 'gyro-ball',
    'sucker-punch', 'night-slash', 'aqua-cutter', 'last-respects', 'shadow-bone', 'spectral-thief', 'bullet-seed', 'trailblaze',
    'pin-missile', 'megahorn', 'twinneedle']);

  const BY_ID = {};
  for (const m of RAW) {
    m.cat = m.kind === 'buff' ? null : PHYSICAL.has(m.id) ? 'physical' : 'special';
    m.ups = LADDERS[m.ladder || m.kind];
    m.maxLvl = m.ups.length + 1;
    BY_ID[m.id] = m;
  }

  /** Potenciadores que cualquier Pokémon puede aprender. */
  const UNIVERSAL_BUFFS = ['work-up', 'defense-curl', 'wish'];

  /** Movimientos que este Pokémon puede aprender (ataques Normal + sus tipos + universales). */
  function poolFor(mon) {
    const ids = new Set(UNIVERSAL_BUFFS);
    for (const id of (POOL.normal || [])) {
      const d = BY_ID[id];
      if (d && d.kind !== 'buff') ids.add(id);
    }
    for (const t of mon.types) for (const id of (POOL[t] || [])) ids.add(id);
    if (G.Mons && mon.dex != null) for (const id of G.Mons.taught(mon.dex)) ids.add(id);
    return [...ids];
  }

  /**
   * Instancia de movimiento en una run: los números base de `def` con todas
   * las mejoras de la escalera hasta `lvl` ya aplicadas.
   */
  function instance(id, lvl = 1, tier = 0) {
    const def = BY_ID[id];
    const s = Object.assign({}, def, { id, def, lvl, t: 0, tier: tier | 0 });
    if (def.stats) s.stats = Object.assign({}, def.stats);
    if (def.typeBoost) s.typeBoost = Object.assign({}, def.typeBoost);
    if (def.defType) s.defType = Object.assign({}, def.defType);
    if (def.wx) s.wx = Object.assign({}, def.wx);
    delete s.ups;
    applyTierBase(s);
    for (let i = 0; i < lvl - 1; i++) applyMods(s, def.ups[i].m);
    return s;
  }

  // ---------------- tier (rareza) del movimiento ----------------
  /** Atributos base que el tier multiplica (la recarga se divide). Contagens y spread no cambian. */
  const TIER_BASE = ['dmg', 'amount', 'speed', 'radius', 'dur', 'arc', 'width', 'life', 'size', 'pull', 'knock', 'stun', 'charge'];
  function tierMul(s) { return G.Rarity ? G.Rarity.mult(s.tier | 0) : 1; }
  function applyTierBase(s) {
    const T = tierMul(s);
    if (T === 1) return;
    for (const k of TIER_BASE) if (s[k] != null && s[k] !== 0) s[k] *= T;
    if (s.cd) s.cd /= T;
    scaleMap(s.stats, T);
    scaleMap(s.typeBoost, T);
    scaleMap(s.defType, T);
  }
  /** Reescribe los números de un texto de mejora ("+45% daño", "×1,8 daño") con el tier. */
  function tierText(txt, T) {
    if (!txt || !T || T === 1) return txt;
    const fmt = n => String(Math.round(n * 10) / 10).replace('.', ',').replace(/,0$/, '');
    return txt
      .replace(/([+-])(\d+(?:[.,]\d+)?)(\s?%)/g, (a, sg, n, pc) => sg + fmt(parseFloat(n.replace(',', '.')) * T) + pc)
      .replace(/×(\d+(?:,\d+)?)/g, (a, n) => '×' + fmt(1 + (parseFloat(n.replace(',', '.')) - 1) * T));
  }

  const MULT = ['dmg', 'cd', 'speed', 'radius', 'dur', 'amount', 'arc', 'width', 'spread', 'life', 'size', 'rate',
                'pull', 'knock', 'stun', 'charge'];
  const ADD = ['count', 'pierce', 'stacks', 'bounce', 'crit', 'hitsMin', 'hitsMax'];

  function scaleMap(map, k) {
    if (!map) return;
    for (const id in map) map[id] *= k;
  }

  function applyMods(s, m) {
    const T = tierMul(s);
    // el tier agranda el bono: ×1,4 con tier 1,4 → +40% pasa a +56%; ×0,75 de recarga pasa a ×0,65
    const tf = f => T === 1 ? f : 1 + (f - 1) * T;
    for (const k in m) {
      if (MULT.includes(k) && s[k] != null) s[k] *= (k === 'spread' ? m[k] : k === 'cd' ? Math.max(0.2, tf(m[k])) : tf(m[k]));
      else if (ADD.includes(k)) s[k] = (s[k] || 0) + m[k];
      else if (k !== 'amount') s[k] = m[k];
    }
    if (m.amount != null) {
      const a = tf(m.amount);
      scaleMap(s.stats, a);
      scaleMap(s.typeBoost, a);
      scaleMap(s.defType, a);
    }
  }

  /** Sube de nivel una instancia ya creada. */
  function levelUp(s) {
    if (!s || !s.def || !s.def.ups || !s.def.ups[s.lvl - 1]) return false;
    if (s.lvl >= s.def.maxLvl) return false;
    applyMods(s, s.def.ups[s.lvl - 1].m);
    s.lvl++;
    return true;
  }

  /** Texto de la próxima mejora, para la carta de subida de nivel. */
  function nextUpText(s) {
    return s.lvl >= s.def.maxLvl ? null : s.def.ups[s.lvl - 1].t;
  }

  /** Movimiento inicial según el tipo principal (si el Pokémon no trae uno). */
  const START = {
    fire: 'ember', water: 'water-gun', grass: 'vine-whip', electric: 'thunder-shock',
    psychic: 'confusion', poison: 'sludge', ground: 'mud-shot', flying: 'gust',
    bug: 'bug-bite', rock: 'rock-throw', ice: 'ice-beam', fighting: 'karate-chop',
    ghost: 'shadow-ball', dragon: 'dragon-rage', fairy: 'fairy-wind', steel: 'metal-claw',
    dark: 'bite', normal: 'tackle'
  };
  function startFor(mon) {
    if (mon.start && BY_ID[mon.start]) return mon.start;
    for (const t of mon.types) if (START[t]) return START[t];
    return 'tackle';
  }

  // ---------------- evolución de movimientos ----------------
  /*
   * Un movimiento al NIVEL MÁXIMO evoluciona si en esa run has cogido alguna
   * vez la mejora de su condición (`needs`, un id de LevelUp.STATS). Sale una
   * carta dorada. Los potenciadores (buff) no evolucionan.
   */
  const NEED_NAME = { hp: 'Vigor', atk: 'Potencia', spd: 'Carrera', cd: 'Reflejos', def: 'Coraza',
                      rgn: 'Síntesis', mag: 'Imán', xp: 'Aprendizaje', area: 'Extensión', shots: 'Andanada',
                      syn_turret: 'Torreta extra', syn_multi: 'Ráfaga extra' };
  const EVO = {
    'tackle': ['Derribo', 'hp'],             'quick-attack': ['Velocidad Extrema', 'spd'],
    'body-slam': ['Gigaimpacto', 'atk'],     'hyper-voice': ['Alboroto', 'cd'],
    'ember': ['Llamarada', 'atk'],           'flamethrower': ['Sofoco', 'cd'],
    'fire-spin': ['Fuego Sagrado', 'rgn'],   'heat-wave': ['Erupción', 'hp'],
    'water-gun': ['Escaldar', 'atk'],        'bubble': ['Surf', 'spd'],
    'hydro-pump': ['Hidrocañón', 'atk'],     'vine-whip': ['Latigazo', 'atk'],
    'razor-leaf': ['Lluevehojas', 'cd'],     'leaf-storm': ['Danza Pétalo', 'rgn'],
    'giga-drain': ['Planta Feroz', 'hp'],    'thunder-shock': ['Trueno', 'atk'],
    'discharge': ['Campo Eléctrico', 'def'], 'thunderbolt': ['Electrocañón', 'cd'],
    'confusion': ['Psicocarga', 'cd'],       'psybeam': ['Premonición', 'atk'],
    'psychic': ['Vasta Fuerza', 'mag'],      'sludge': ['Bomba Lodo', 'atk'],
    'poison-sting': ['Puya Nociva', 'spd'],  'toxic': ['Gas Venenoso', 'rgn'],
    'mud-shot': ['Tierra Viva', 'atk'],      'bulldoze': ['Terremoto', 'atk'],
    'gust': ['Vendaval', 'spd'],             'wing-attack': ['Pájaro Osado', 'atk'],
    'bug-bite': ['Tijera X', 'atk'],         'string-shot': ['Red Viscosa', 'cd'],
    'bug-buzz': ['Enjambre', 'rgn'],         'rock-throw': ['Roca Afilada', 'atk'],
    'rock-slide': ['Trampa Rocas', 'cd'],    'ice-beam': ['Ventisca', 'atk'],
    'powder-snow': ['Viento Hielo', 'spd'],  'karate-chop': ['A Bocajarro', 'atk'],
    'aura-sphere': ['Onda Certera', 'cd'],   'lick': ['Puño Sombra', 'atk'],
    'shadow-ball': ['Golpe Fantasma', 'cd'], 'dragon-rage': ['Cometa Draco', 'atk'],
    'fairy-wind': ['Fuerza Lunar', 'atk'],   'dazzling-gleam': ['Campo de Niebla', 'rgn'],
    'metal-claw': ['Cabeza de Hierro', 'atk'], 'flash-cannon': ['Rayo Metálico', 'def'],
    'bite': ['Triturar', 'atk'],             'dark-pulse': ['Alarido', 'spd'],
    'night-shade': ['Pesadilla', 'rgn'],
    'bonemerang': ['Ataque Óseo', 'atk'],    'psycho-cut': ['Psicocolmillo', 'cd'],
    'spikes': ['Fisura', 'atk'],             'toxic-spikes': ['Lanza Mugre', 'rgn'],
    'hail': ['Alud', 'cd'],                  'meteor-mash': ['Bomba Imán', 'atk'],
    'will-o-wisp': ['Infierno', 'cd'],       'substitute': ['Doble Equipo', 'def'],
    'aerial-ace': ['Acróbata', 'spd'],       'flame-wheel': ['Envite Ígneo', 'spd'],
    'bubble-beam': ['Acua Cola', 'atk'],     'hex': ['Poltergeist', 'mag'],
    'aqua-cutter': ['Tajo Marea', 'area'],   'bouncy-bubble': ['Burbuja Vital', 'shots'],
    'water-shuriken': ['Shuriken Marea', 'shots'],
    // nuevos del 19-10-2026
    'hyper-beam': ['Rayo Prisma', 'atk'],    'rapid-spin': ['Triataque', 'spd'],
    'flame-charge': ['Golpe Calor', 'spd'],  'whirlpool': ['Salmuera', 'rgn'],
    'seed-bomb': ['Mazazo', 'atk'],          'energy-ball': ['Gigadrenado', 'rgn'],
    'solar-beam': ['Cuchilla Solar', 'cd'],  'thunder-wave': ['Voltio Cruel', 'atk'],
    'electro-ball': ['Chispa', 'spd'],       'extrasensory': ['Psicoonda', 'def'],
    'mist-ball': ['Resplandor', 'cd'],       'acid-spray': ['Onda Tóxica', 'rgn'],
    'sand-tomb': ['Fuerza Equina', 'hp'],    'magnitude': ['Taladradora', 'atk'],
    'whirlwind': ['Huracán', 'spd'],         'air-slash': ['Ataque Aéreo', 'cd'],
    'signal-beam': ['Megacuerno', 'atk'],    'u-turn': ['Sanguijuela', 'rgn'],
    'rock-tomb': ['Testarazo', 'hp'],        'ancient-power': ['Tormenta de Diamantes', 'def'],
    'power-gem': ['Rayo Meteórico', 'atk'],  'ice-shard': ['Carámbano', 'cd'],
    'freeze-dry': ['Frío Polar', 'atk'],     'rolling-kick': ['Patada Salto Alta', 'spd'],
    'vacuum-wave': ['Puño Incremento', 'def'], 'dynamic-punch': ['Megapuño', 'atk'],
    'shadow-sneak': ['Garra Umbría', 'cd'],  'ominous-wind': ['Golpe Umbrío', 'mag'],
    'dragon-breath': ['Pulso Dragón', 'atk'], 'dragon-claw': ['Carga Dragón', 'atk'],
    'outrage': ['Dracoflecha', 'hp'],        'draining-kiss': ['Luz Lunar', 'rgn'],
    'play-rough': ['Choque Anímico', 'atk'], 'disarming-voice': ['Encanto', 'def'],
    'mirror-shot': ['Metaláser', 'atk'],     'gyro-ball': ['Cuerpo Pesado', 'def'],
    'sucker-punch': ['Juego Sucio', 'atk'],  'night-slash': ['Lariat Oscuro', 'spd'],
    // nuevos del 18-11-2026 (fantasma)
    'last-respects': ['Homenaje Póstumo', 'syn_turret'], 'shadow-bone': ['Hueso Sombra', 'shots'],
    'spectral-thief': ['Ladrón Espectral', 'spd'],
    // nuevos del 19-11-2026 (planta)
    'leaf-tornado': ['Ciclón de Hojas', 'area'], 'bullet-seed': ['Recurrente', 'syn_multi'],
    'trailblaze': ['Abrecaminos', 'hp']
  };
  // Lo que gana al evolucionar, según cómo funcione.
  const EVO_MODS = {
    projectile: { t: '×1,8 daño, +2 proyectiles, +2 perforación y más grandes', m: { dmg: 1.8, count: 2, pierce: 2, size: 1.3, spread: 1.1 } },
    melee:      { t: '×1,9 daño, más alcance y golpea en 360°', m: { dmg: 1.9, radius: 1.3, arc: 9 } },
    beam:       { t: '×1,8 daño, rayo un 50% más grueso y más largo', m: { dmg: 1.8, width: 1.5, radius: 1.2, cd: 0.85 } },
    orbit:      { t: '+2 orbes, ×1,7 daño y más radio', m: { count: 2, dmg: 1.7, radius: 1.15 } },
    nova:       { t: '+6 proyectiles, ×1,6 daño y +1 perforación', m: { count: 6, dmg: 1.6, pierce: 1 } },
    pulse:      { t: '×1,7 daño y un 30% más de radio', m: { dmg: 1.7, radius: 1.30 } },
    aura:       { t: '×1,8 daño y un 35% más de radio', m: { dmg: 1.8, radius: 1.35 } },
    boomerang:  { t: '×1,8 daño, +1 bumerán y más alcance', m: { dmg: 1.8, count: 1, radius: 1.2, size: 1.2 } },
    chain:      { t: '×1,7 daño y +3 saltos', m: { dmg: 1.7, count: 3, radius: 1.2 } },
    mine:       { t: '×1,8 daño, +2 minas y explosión más grande', m: { dmg: 1.8, count: 2, radius: 1.25 } },
    meteor:     { t: '×1,7 daño, +2 meteoros y más radio', m: { dmg: 1.7, count: 2, radius: 1.2 } },
    turret:     { t: '×1,8 daño, +1 a la vez y dispara más rápido', m: { dmg: 1.8, count: 1, rate: 0.8 } },
    dash:       { t: '×1,9 daño, más distancia y menos recarga', m: { dmg: 1.9, radius: 1.25, cd: 0.8 } },
    trail:      { t: '×1,8 daño, charcos más grandes y duraderos', m: { dmg: 1.8, radius: 1.25, dur: 1.3 } },
    cone:       { t: '×1,7 daño, +4 disparos y +1 perforación', m: { dmg: 1.7, count: 4, pierce: 1 } },
    jet:        { t: '×1,7 daño, chorro más ancho y quema más rápido', m: { dmg: 1.7, radius: 1.38, width: 1.38, dur: 1.25, rate: 0.68 } },
    homing:     { t: '×1,8 daño, +2 proyectiles y más grandes', m: { dmg: 1.8, count: 2, size: 1.3, spread: 1.2 } },
    bounce:     { t: '×1,8 daño, +2 rebotes y +1 proyectil', m: { dmg: 1.8, bounce: 2, count: 1, spread: 1.3 } },
    sweep:      { t: '×1,8 daño, láser más ancho y más tiempo activo', m: { dmg: 1.8, width: 1.45, dur: 1.25 } },
    charge:     { t: '×1,8 daño, rayo un 50% más grueso y carga más rápido', m: { dmg: 1.8, width: 1.5, charge: 0.7 } },
    spin:       { t: '×1,8 daño, +1 vuelta y más radio', m: { dmg: 1.8, count: 1, radius: 1.2 } },
    quake:      { t: '×1,8 daño, +3 ondas y ondas más grandes', m: { dmg: 1.8, count: 3, radius: 1.25 } },
    vortex:     { t: '×1,8 daño, más radio y atrae más fuerte', m: { dmg: 1.8, radius: 1.3, pull: 1.4 } },
    shove:      { t: '×1,8 daño, más radio y empuja más', m: { dmg: 1.8, radius: 1.25, knock: 1.4 } },
    stun:       { t: '×1,8 daño, más radio y aturde más rato', m: { dmg: 1.8, radius: 1.3, stun: 1.4 } }
  };

  // Evolución propia de un golpe (manda sobre la de su `kind`).
  const EVO_MODS_ID = {
    'aqua-cutter':    { t: '×1,7 daño, un 20% más de área y corta también hacia atrás', m: { dmg: 1.7, radius: 1.2, both: 1 } },
    'bouncy-bubble':  { t: '+4 rebotes máximos y recupera el 3% del daño causado', m: { bounce: 4, leech: 0.03 } },
    'water-shuriken': { t: '×1,6 daño y los shurikens vuelven como un bumerán al llegar al alcance máximo o al máximo de perforación', m: { dmg: 1.6, boomerang: 1 } },
    'bubble-beam':    { t: '×1,7 daño, chorro más ancho y golpea más rápido', m: { dmg: 1.7, radius: 1.38, width: 1.38, dur: 1.25, rate: 0.68 } },
    // Fantasma
    'lick':           { t: '+30% alcance, +10% daño y la lengua da 3 latigazos rápidos seguidos', m: { dmg: 1.1, radius: 1.3, rapid: 3 } },
    'shadow-ball':    { t: '×1,6 daño, +1 proyectil y pequeñas explosiones en área al llegar al límite del alcance', m: { dmg: 1.6, count: 1, edgeBlast: 1 } },
    'hex':            { t: '×1,5 daño y deja al enemigo ardiendo 4 s, con el daño completo en cada tick (hasta 4 acumulaciones)', m: { dmg: 1.5, curse: 4 } },
    'shadow-sneak':   { t: '×1,6 daño, +1 proyectil y la sombra rebota entre hasta 5 enemigos cercanos, prendiéndoles la llama fantasma', m: { dmg: 1.6, count: 1, bounce: 4, flame: 1 } },
    'ominous-wind':   { t: '×1,6 daño, +20% de radio y una explosión al final del remolino: más daño cuantos más enemigos atrape', m: { dmg: 1.6, radius: 1.2, endBlast: 1 } },
    'last-respects':  { t: '×1,3 daño, +50% de área de ataque (golpea también a los cercanos) y atacan más rápido', m: { dmg: 1.3, radius: 1.5, rate: 0.7, splash: 1 } },
    'shadow-bone':    { t: '×1,6 daño, +2 proyectiles y el hueso se parte al impactar: las astillas dañan a los enemigos de detrás en cono', m: { dmg: 1.6, count: 2, splinter: 1 } },
    // Planta
    'vine-whip':      { t: '×1,6 daño: los látigos azotan en arco y se encuentran en el centro, arrastrando a los enemigos; chocar en el centro duele más', m: { dmg: 1.6, arcVines: 1 } },
    'razor-leaf':     { t: '×1,6 daño y las hojas vuelven como un bumerán al llegar al alcance máximo', m: { dmg: 1.6, boomerang: 1 } },
    'seed-bomb':      { t: '×1,6 daño y la semilla rebota una vez hacia delante: explota en la primera y en la segunda caída', m: { dmg: 1.6, radius: 1.15, hop: 1 } },
    'energy-ball':    { t: '×1,6 daño y al impactar estalla en una pequeña explosión de energía que daña a los enemigos cercanos', m: { dmg: 1.6, splash: 1, radius: 56 } },
    'solar-beam':     { t: '×1,5 daño, el rayo dura más tiempo y llega mucho más lejos', m: { dmg: 1.5, radius: 1.45, width: 1.2, dur: 1.9 } },
    'leaf-tornado':   { t: '×1,4 daño, los tornados llegan más lejos, frenan a los enemigos, los desequilibran y cancelan sus golpes preparados (no a los jefes)', m: { dmg: 1.4, life: 1.45, slow: 0.45, unbalance: 1 } },
    'bullet-seed':    { t: '×1,5 daño y las semillas rebotan hasta en 3 enemigos cercanos', m: { dmg: 1.5, bounce: 3 } },
    'trailblaze':     { t: '×1,3 daño y un escudo de hojas: cada enemigo golpeado da una acumulación (máx. 6) que reduce 3 el daño recibido durante 4 s', m: { dmg: 1.3, leafShield: 1 } },
    'spectral-thief': { t: '×1,2 daño y una copia sombría ataca contigo: el golpe cae dos veces', m: { dmg: 1.2, twin: 1 } }
  };
  const evoMods = m => EVO_MODS_ID[m.id] || EVO_MODS[m.kind];

  /** ¿Puede evolucionar ya? → { name, needs, needName, text, ready } o null */
  function evoInfo(m, statsTaken) {
    const e = EVO[m.id];
    if (!e || m.evolved || m.lvl < m.def.maxLvl || !evoMods(m)) return null;
    const needs = e[1];
    return { name: m.name, needs, needName: NEED_NAME[needs], text: evoMods(m).t,
             ready: !!(statsTaken && statsTaken[needs]) };
  }

  /** Evoluciona una instancia (más potencia; conserva nombre y tipo). */
  function evolve(m) {
    const e = EVO[m.id];
    if (!e || m.evolved || !evoMods(m)) return false;
    applyMods(m, evoMods(m).m);
    // El nombre ya no cambia al evolucionar (18-11-2026): sólo gana potencia.
    m.evolved = true;
    return true;
  }


  const TAG_ORDER = ['duration', 'projectile', 'multihit', 'melee', 'area', 'contagion', 'infest', 'orbit', 'mine', 'meteor', 'turret', 'chain', 'dash', 'aura', 'trail',
    'soak', 'para', 'leech', 'cold', 'vuln', 'root', 'blind', 'conf', 'shatter', 'healcut', 'break', 'weak'];
  const TAG_LABEL = {
    duration: 'Duración', projectile: 'Proyectil', multihit: 'Multi-golpe', melee: 'Cuerpo a cuerpo', area: 'Área', contagion: 'Contagio', infest: 'Infestación', orbit: 'Órbita',
    mine: 'Mina', meteor: 'Meteoro', turret: 'Torreta', chain: 'Cadena',
    dash: 'Embestida', aura: 'Aura', trail: 'Rastro',
    soak: 'Encharcado', para: 'Parálisis', leech: 'Absorción', cold: 'Helado', vuln: 'Vulnerable',
    root: 'Anclado', blind: 'Desorientado', conf: 'Estado de confusión', shatter: 'Astillas',
    healcut: 'Anticura', break: 'Armadura rota', weak: 'Debilitado'
  };
  const TYPE_TAG = {
    water: 'soak', electric: 'para', grass: 'leech', ice: 'cold', fighting: 'vuln',
    ground: 'root', flying: 'blind', psychic: 'conf', rock: 'shatter',
    dark: 'healcut', steel: 'break', fairy: 'weak'
  };
  const KIND_TAGS = {
    projectile: ['projectile', 'area'], nova: ['projectile', 'area'], cone: ['projectile', 'area'],
    homing: ['projectile', 'area'], bounce: ['projectile', 'area'], boomerang: ['projectile', 'area'],
    melee: ['melee', 'area'], beam: ['area'], jet: ['area'], sweep: ['duration', 'area'], spin: ['area'], quake: ['area'],
    shove: ['area'], stun: ['area'], vortex: ['area'], charge: ['area'], pulse: ['area'],
    aura: ['aura', 'area'], trail: ['trail', 'area'], dash: ['dash', 'area'],
    gust: ['area'], sting: ['area', 'multihit'],
    orbit: ['orbit', 'area'], mine: ['mine', 'area'], meteor: ['meteor', 'area'],
    turret: ['turret', 'area'], chain: ['chain'], buff: []
  };

  function tagsOf(m) {
    if (!m) return [];
    // Onda Trueno: arco hacia delante. Sólo Área, aunque el dibujo sea un rayo.
    if (m.id === 'thunder-wave') return ['area'];
    const base = (KIND_TAGS[m.kind] || []).slice();
    const set = new Set(base);
    if ((m.burn > 0 || m.poison > 0) && !set.has('contagion')) set.add('contagion');
    if (m.infest > 0 && !set.has('infest')) set.add('infest');
    if (m.kind !== 'buff' && TYPE_TAG[m.type]) set.add(TYPE_TAG[m.type]);
    if (m.hitsMax > 0 && !set.has('multihit')) set.add('multihit');
    if (m.id === 'spectral-thief' || m.id === 'trailblaze') set.add('melee');
    if (G.VFX && G.VFX.skipsArea && G.VFX.skipsArea(m)) set.delete('area');
    if (G.VFX && G.VFX.attackShape && G.VFX.attackShape(m) === 'firearc') {
      set.add('orbit'); set.add('area'); set.add('projectile');
    }
    return TAG_ORDER.filter(id => set.has(id));
  }
  function hasTag(m, id) { return tagsOf(m).indexOf(id) >= 0; }
  function tagLabel(id) { return TAG_LABEL[id] || id; }

  function tagChipsHtml(ids) {
    if (!ids || !ids.length) return '';
    const chips = ids.map(id => '<span class="mech-tag">' + (G.T ? G.T(tagLabel(id)) : tagLabel(id)) + '</span>').join('');
    return '<span class="mech-tags">' + chips + '</span>';
  }

  const KIND_NAME = {
    projectile: 'Proyectil', melee: 'Cuerpo a cuerpo', beam: 'Rayo',
    orbit: 'Orbes giratorios', nova: 'Ráfaga radial', aura: 'Aura continua', buff: 'Potenciador',
    boomerang: 'Bumerán', chain: 'Cadena de golpes', mine: 'Minas en el suelo', meteor: 'Caída de meteoros',
    turret: 'Torreta', dash: 'Embestida', trail: 'Rastro en el suelo', cone: 'Abanico', jet: 'Chorro sostenido',
    homing: 'Teledirigido', bounce: 'Rebote', sweep: 'Láser giratorio', charge: 'Carga', spin: 'Giro',
    quake: 'Terremoto', vortex: 'Remolino', shove: 'Empujón', stun: 'Aturdir',
    pulse: 'Onda expansiva', gust: 'Viento', sting: 'Doble aguijón'
  };
  /** jet no usa count ni countAdd (ver combat.js shots). */
  const COUNT_LABEL = {
    projectile: 'Proyectiles', nova: 'Proyectiles', cone: 'Disparos', homing: 'Proyectiles', bounce: 'Proyectiles',
    boomerang: 'Bumeranes', orbit: 'Orbes', mine: 'Minas', meteor: 'Meteoros',
    turret: 'A la vez', chain: 'Saltos', spin: 'Vueltas', quake: 'Ondas'
  };

  /** Ficha de un movimiento en pausa: números reales de esta run. */
  function sheet(m, pl) {
    if (!m) return null;
    const fireRing = G.VFX && G.VFX.attackShape && G.VFX.attackShape(m) === 'firearc';
    let extra = 0;
    if (pl && m.kind !== 'jet') {
      if (hasTag(m, 'projectile')) extra += pl.countAdd | 0;
      if (hasTag(m, 'orbit') && !fireRing) extra += pl.orbitAdd | 0;
      if (hasTag(m, 'turret')) extra += pl.turretAdd | 0;
    }
    const count = m.kind === 'jet' ? 1 : (m.count | 0) + extra;
    const rMul = (pl && pl.radiusMul) || 1;
    const evo = evoInfo(m, pl && pl.statsTaken);
    let radius = m.radius || 0;
    if (hasTag(m, 'area') && !fireRing) radius *= rMul;
    if (m.kind === 'jet' && pl && G.Combat && G.Combat.jetReach) {
      radius = G.Combat.jetReach(pl, m);
    }
    let hits = '';
    if (m.hitsMax > 0) {
      let bonus = pl && pl.multiAdd ? pl.multiAdd : 0;
      if (G.Trainer && G.Trainer.run) bonus += G.Trainer.run.multiHit || 0;
      const min = Math.max(1, Math.min(12, (m.hitsMin || 1) + bonus));
      const max = Math.max(min, Math.min(12, (m.hitsMax || min) + bonus));
      hits = min === max ? String(min) : min + '–' + max;
    }
    return {
      name: m.name, type: m.type, kind: m.kind, cat: m.cat,
      kindName: KIND_NAME[m.kind] || m.kind,
      desc: m.desc || '',
      lvl: m.lvl, maxLvl: (m.def && m.def.maxLvl) || 5, tier: m.tier | 0,
      evolved: !!m.evolved,
      cd: m.cd * (G.Mastery && pl ? G.Mastery.moveCdMul(pl, m) : ((pl && pl.cdMul) || 1)),
      dmg: m.dmg,
      count, countLabel: COUNT_LABEL[m.kind] || null,
      radius,
      dur: m.kind === 'sweep' ? (m.dur || 0) : 0,
      width: m.kind === 'sweep' ? (m.width || 0) * (hasTag(m, 'area') ? rMul : 1) : 0,
      pierce: m.pierce | 0,
      hits,
      next: nextUpText(m),
      evo,
      tags: tagsOf(m),
      // Extras para la carta de subida de nivel
      dmgEff: m.dmg ? m.dmg * (pl && pl.atkFor && m.cat ? pl.atkFor(m) : 1) : 0,
      speed: m.speed || 0, knock: m.knock || 0, stun: m.stun || 0, slow: m.slow || 0,
      burn: m.burn || 0, poison: m.poison || 0, infest: m.infest || 0,
      bounce: m.bounce | 0, life: m.life || 0, charge: m.charge || 0, pull: m.pull || 0,
      homing: !!m.homing, drain: m.drain || 0,
      buff: m.kind === 'buff' ? { dur: m.dur || 0, stacks: m.stacks || 0 } : null
    };
  }

  function cloneMove(m) {
    const c = Object.assign({}, m);
    for (const k of ['stats', 'typeBoost', 'defType', 'wx']) if (m[k]) c[k] = Object.assign({}, m[k]);
    return c;
  }

  /**
   * Vista previa para la carta de subida de nivel: ficha actual y ficha tras elegirla.
   * Trabaja sobre una copia: no toca el movimiento real de la run.
   * → { cur: sheet|null, next: sheet, kind: 'new'|'up'|'evo' } o null
   */
  function preview(c, pl) {
    if (!c || !c.id || !BY_ID[c.id]) return null;
    if (c.type === 'new') {
      const t = c.tier | 0;
      return { kind: 'new', cur: null, next: sheet(instance(c.id, 1, t), pl),
               plain: t ? { cur: null, next: sheet(instance(c.id, 1, 0), pl) } : null };
    }
    if (c.type !== 'up' && c.type !== 'evo') return null;
    const owned = pl && pl.allMoves && pl.allMoves().find(m => m.id === c.id);
    if (!owned) return null;
    const clone = cloneMove(owned);
    if (c.type === 'up') levelUp(clone); else evolve(clone);
    // mismo golpe sin tier (para mostrar cuánto aporta la rareza)
    let plain = null;
    if (owned.tier) {
      const p = instance(owned.id, owned.lvl, 0);
      if (owned.evolved) evolve(p);
      const pn = cloneMove(p);
      if (c.type === 'up') levelUp(pn); else evolve(pn);
      plain = { cur: sheet(p, pl), next: sheet(pn, pl) };
    }
    return { kind: c.type, cur: sheet(owned, pl), next: sheet(clone, pl), plain };
  }

  G.Moves = { ALL: RAW, BY_ID, POOL, UNIVERSAL_BUFFS, poolFor, instance, levelUp, nextUpText, tierText, sheet, preview, startFor,
              EVO, NEED_NAME, evoInfo, evolve, tagsOf, hasTag, tagLabel, tagChipsHtml, TAG_ORDER };
})();
