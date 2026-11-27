/* ============ moves.js — motor del catálogo de movimientos ============
 *
 * Los datos de cada ataque viven en js/data/moves/<tipo>.js (raw, physical, evo, evoMods),
 * que se cargan ANTES que este archivo y se registran en G.MoveDefs. Aquí están las
 * escaleras de nivel (LADDERS), la instancia, la evolución genérica (EVO_MODS) y la UI.
 * Para añadir un ataque: editar sólo js/data/moves/<tipo>.js.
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
      { t: '-25% recarga y +50% daño',      m: { cd: 0.75, dmg: 1.50 } }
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
      { t: '-25% recarga y +50% daño',      m: { cd: 0.75, dmg: 1.50 } }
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
    // Voador (19-11-2026)
    aircutter: [
      { t: '+2 cuchillas y abanico un 15% más ancho', m: { count: 2, arc: 1.15 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+10% de probabilidad de crítico', m: { crit: 0.10 } },
      { t: '-25% recarga y +1 perforación',  m: { cd: 0.75, pierce: 1 } }
    ],
    // Hada (19-11-2026)
    breeze: [
      { t: '+2 pétalos',                    m: { count: 2 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+2 pétalos y +1 perforación',   m: { count: 2, pierce: 1 } }
    ],
    brawl: [
      { t: '+1 golpe en la nube',           m: { rapid: 4 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% tamaño de la nube',        m: { radius: 1.25 } },
      { t: '-25% recarga y +50% daño',      m: { cd: 0.75, dmg: 1.50 } }
    ],
    moon: [
      { t: '+30% radio',                    m: { radius: 1.30 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 luna y +30% daño',           m: { count: 1, dmg: 1.30 } }
    ],
    // Veneno (19-11-2026)
    sludge: [
      { t: '+1 proyectil',                  m: { count: 1, spread: 1.4 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y +2 gotas de salpicadura', m: { count: 1, splat: 5, spread: 1.2 } }
    ],
    caltrop: [
      { t: '+2 púas',                       m: { count: 2 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+40% duración de las púas',     m: { dur: 1.40 } },
      { t: '-25% recarga y +50% daño',      m: { cd: 0.75, dmg: 1.50 } }
    ],
    acid: [
      { t: '+1 rebote',                     m: { bounce: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 rebote y +40% daño',         m: { bounce: 1, dmg: 1.40 } }
    ],
    sludgewave: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+45% daño y +1 acumulación de veneno', m: { dmg: 1.45, poison: 3 } }
    ],
    cross: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% alcance',                  m: { radius: 1.25 } },
      { t: '+10% de probabilidad de crítico', m: { crit: 0.10 } },
      { t: '-25% recarga y +50% daño',      m: { cd: 0.75, dmg: 1.50 } }
    ],
    // Fuego (19-11-2026)
    ember: [
      { t: '+1 proyectil',                  m: { count: 1, spread: 1.4 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 proyectil y las brasas crecen un 50% más', m: { count: 1, grow: 0.75, spread: 1.2 } }
    ],
    flame: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+30% alcance y +15% grosor',    m: { radius: 1.30, width: 1.15 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+35% duración y +30% daño',     m: { dur: 1.35, dmg: 1.30 } }
    ],
    heatwave: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+45% daño y aviva 1 quemadura más', m: { dmg: 1.45, stoke: 4 } }
    ],
    wisp: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: 'Dispara un 25% más rápido',     m: { rate: 0.75 } },
      { t: '+1 a la vez y +50% duración',   m: { count: 1, dur: 1.50 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } }
    ],
    punch: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: 'La antorcha quema en un radio mayor', m: { torchR: 57 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+1 s de antorcha y +40% daño',  m: { torch: 4, dmg: 1.40 } }
    ],
    eruption: [
      { t: '+1 roca',                       m: { count: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '+2 rocas y -20% recarga',       m: { count: 2, cd: 0.80 } }
    ],
    // Aço (19-11-2026): a garra não abre 360°; a bomba não soma projétil cedo
    garra: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% alcance',                  m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+45% daño y empuja más',        m: { dmg: 1.45, knock: 1.45 } }
    ],
    iman: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% radio de explosión',       m: { radius: 1.25 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+1 bomba y +25% daño',          m: { count: 1, dmg: 1.25 } }
    ],
    // Normal (19-11-2026)
    voz: [
      { t: '+2 notas',                      m: { count: 2 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+30% daño y +30% alcance',      m: { dmg: 1.30, life: 1.30 } }
    ],
    isca: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+25% radio del estallido y de la atracción', m: { radius: 1.25, lure: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+30% duración y +40% daño',     m: { dur: 1.30, dmg: 1.40 } }
    ],
    fang: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% alcance',                  m: { radius: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+30% daño y el pedazo sube al 25 %', m: { dmg: 1.30, fang: 0.25 } }
    ],
    tri: [
      { t: '+1 triángulo',                  m: { count: 1, spread: 1.3 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } }
    ],
    boom: [
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+20% radio y -20% recarga',     m: { radius: 1.20, cd: 0.80 } }
    ],
    sorpresa: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% alcance y arco más ancho', m: { radius: 1.25, arc: 1.25 } },
      { t: '-25% recarga',                  m: { cd: 0.75 } },
      { t: '+40% daño y aturde un 50% más', m: { dmg: 1.40, stun: 1.50 } }
    ],
    desquite: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+1 puño y +20% daño',           m: { count: 1, dmg: 1.20, spread: 1.3 } }
    ],
    // Dragão (20-11-2026)
    dbreath: [
      { t: '+2 bocanadas',                  m: { count: 2 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+30% alcance',                  m: { life: 1.30 } },
      { t: '+2 bocanadas y +25% daño',      m: { count: 2, dmg: 1.25 } }
    ],
    rampage: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '+2 golpes en la furia',         m: { count: 2 } },
      { t: '-20% recarga y +40% daño',      m: { cd: 0.80, dmg: 1.40 } }
    ],
    draco: [
      { t: '+1 fragmento',                  m: { frags: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '-20% recarga, +30% daño y +1 fragmento', m: { cd: 0.80, dmg: 1.30, frags: 1 } }
    ],
    dpulse: [
      { t: '+1 salto',                      m: { leap: 1 } },
      { t: '+45% daño',                     m: { dmg: 1.45 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+1 pulso y +20% daño',          m: { count: 1, dmg: 1.20, spread: 1.3 } }
    ],
    // Psíquico (27-11-2026)
    wavelet: [
      { t: '+1 onda',                       m: { count: 1, spread: 1.4 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+1 onda',                       m: { count: 1, spread: 1.2 } }
    ],
    mindnova: [
      { t: '+2 proyectiles',                m: { count: 2 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+2 proyectiles',                m: { count: 2 } }
    ],
    // Tierra (20-11-2026)
    mudnova: [
      { t: '+2 gotas',                      m: { count: 2 } },
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '-20% recarga',                  m: { cd: 0.80 } },
      { t: '+2 gotas',                      m: { count: 2 } }
    ],
    sandzone: [
      { t: '+40% daño',                     m: { dmg: 1.40 } },
      { t: '+25% radio',                    m: { radius: 1.25 } },
      { t: '+40% duración',                 m: { dur: 1.40 } },
      { t: '-20% recarga y +40% daño',      m: { cd: 0.80, dmg: 1.40 } }
    ],
    sandstorm: [
      { t: '+25% duración',                 m: { dur: 1.25 } },
      { t: '-10% recarga',                  m: { cd: 0.90 } },
      { t: '+25% duración',                 m: { dur: 1.25 } },
      { t: '-10% recarga',                  m: { cd: 0.90 } }
    ],
    buff: [
      { t: '+1 acumulación máxima',         m: { stacks: 1 } },
      { t: '+40% potencia',                 m: { amount: 1.40 } },
      { t: '+50% duración',                 m: { dur: 1.50 } },
      { t: '+1 acumulación y +40% potencia', m: { stacks: 1, amount: 1.40 } }
    ]
  };

  // El catálogo vive en js/data/moves/<tipo>.js (G.MoveDefs). Este archivo se carga después.
  const TYPES = ['normal', 'fire', 'water', 'grass', 'electric', 'psychic', 'poison', 'ground', 'flying', 'bug', 'rock', 'ice',
                 'fighting', 'ghost', 'dragon', 'fairy', 'steel', 'dark'];
  const DEFS = G.MoveDefs || {};
  for (const t of TYPES) if (!DEFS[t]) throw new Error(`moves: falta js/data/moves/${t}.js`);
  const RAW = [];
  for (const t of TYPES) RAW.push(...DEFS[t].raw);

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
  const PHYSICAL = new Set();
  for (const t of TYPES) for (const id of DEFS[t].physical) PHYSICAL.add(id);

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
      if (d && d.kind !== 'buff' && !d.normalOnly) ids.add(id);   // los nuevos de Normal (normalOnly) sólo para Pokémon Normal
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
                'pull', 'knock', 'stun', 'charge', 'lure'];
  const ADD = ['count', 'pierce', 'stacks', 'bounce', 'crit', 'hitsMin', 'hitsMax', 'leap', 'frags'];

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
                      syn_orbit: 'Órbita extra', syn_turret: 'Torreta extra', syn_multi: 'Ráfaga extra', syn_dash: 'Embiste', syn_vortex: 'Remolino extra',
                      syn_grit: 'Aguante', syn_aura: 'Aura amplia', syn_mine: 'Campo minado', syn_meteor: 'Lluvia extra', syn_toxin: 'Virulencia', syn_blaze: 'Incendio', syn_frenzy: 'Frenesí', syn_mind: 'Mente abierta' };
  // Un movimiento al nivel máximo evoluciona; cada js/data/moves/<tipo>.js trae su tabla `evo`.
  const EVO = {};
  for (const t of TYPES) Object.assign(EVO, DEFS[t].evo);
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
  // Evolución propia de un golpe (manda sobre la de su `kind`). Vive en cada js/data/moves/<tipo>.js.
  const EVO_MODS_ID = {};
  for (const t of TYPES) Object.assign(EVO_MODS_ID, DEFS[t].evoMods);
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


  const TAG_ORDER = ['duration', 'projectile', 'multihit', 'melee', 'area', 'contagion', 'infest', 'orbit', 'mine', 'meteor', 'turret', 'vortex', 'chain', 'dash', 'aura', 'trail', 'burn', 'grit',
    'soak', 'para', 'leech', 'cold', 'vuln', 'root', 'blind', 'conf', 'shatter', 'healcut', 'break', 'weak', 'finisher'];
  const TAG_LABEL = {
    duration: 'Duración', projectile: 'Proyectil', multihit: 'Multi-golpe', melee: 'Cuerpo a cuerpo', area: 'Área', contagion: 'Contagio', infest: 'Infestación', orbit: 'Órbita',
    mine: 'Mina', meteor: 'Meteoro', turret: 'Torreta', vortex: 'Vórtice', chain: 'Cadena',
    dash: 'Embestida', aura: 'Aura', trail: 'Rastro', burn: 'Quemadura', grit: 'Revancha',
    soak: 'Encharcado', para: 'Parálisis', leech: 'Absorción', cold: 'Helado', vuln: 'Vulnerable',
    root: 'Anclado', blind: 'Desorientado', conf: 'Estado de confusión', shatter: 'Astillas',
    healcut: 'Anticura', break: 'Armadura rota', weak: 'Debilitado', finisher: 'Remate'
  };
  const TYPE_TAG = {
    fire: 'burn', water: 'soak', electric: 'para', grass: 'leech', ice: 'cold', fighting: 'vuln',
    ground: 'root', flying: 'blind', psychic: 'conf', rock: 'shatter',
    dark: 'healcut', steel: 'break', fairy: 'weak', dragon: 'finisher'
  };
  const KIND_TAGS = {
    projectile: ['projectile', 'area'], nova: ['projectile', 'area'], cone: ['projectile', 'area'],
    homing: ['projectile', 'area'], bounce: ['projectile', 'area'], boomerang: ['projectile', 'area'],
    melee: ['melee', 'area'], beam: ['area'], jet: ['area'], sweep: ['duration', 'area'], spin: ['area'], quake: ['area'],
    shove: ['area'], stun: ['area'], vortex: ['vortex', 'area'], charge: ['area'], pulse: ['area'],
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
    if (m.grit > 0 || m.gritGain > 0 || m.id === 'belly-drum') set.add('grit');          // Normal: Revancha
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
      if (hasTag(m, 'meteor')) extra += pl.meteorAdd | 0;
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
