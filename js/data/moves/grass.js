/* ============ moves/grass.js — ataques de tipo Planta ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).grass = {
  raw: [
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

    { id: 'seed-bomb', name: 'Bomba Germen', type: 'grass', kind: 'projectile', ladder: 'seedbomb',
      desc: 'Una semilla explosiva que estalla en una nube de polen donde impacta.',
      cd: 0.85, dmg: 15, speed: 300, count: 1, spread: 0.1, pierce: 0, life: 0.95, size: 7, radius: 46, blast: 1 },

    { id: 'energy-ball', name: 'Energibola', type: 'grass', kind: 'homing',
      desc: 'Una bola de energía que persigue al enemigo.',
      cd: 0.62, dmg: 19, speed: 280, life: 2.0, size: 8, homing: 5 },

    { id: 'solar-beam', name: 'Rayo Solar', type: 'grass', kind: 'charge',
      desc: 'Absorbe luz un momento y la suelta en un rayo enorme.',
      cd: 2.3, charge: 0.85, dmg: 40, radius: 290, width: 40, dur: 0.4 },

    { id: 'leaf-tornado', name: 'Ciclón de Hojas', type: 'grass', kind: 'projectile', ladder: 'tornado',
      desc: 'Lanza tornados de hojas que avanzan y dañan a todo lo que atraviesan.',
      cd: 2.2, dmg: 11, speed: 120, count: 1, spread: 0.3, pierce: 999, life: 2.1, size: 20, tick: 0.28 },

    { id: 'bullet-seed', name: 'Recurrente', type: 'grass', kind: 'projectile', ladder: 'bullet',
      desc: 'Una ráfaga de semillas verdes contra el enemigo más cercano. Cada tiro lanza de 2 a 4.',
      cd: 1.0, dmg: 6, speed: 400, count: 1, spread: 0.22, pierce: 0, life: 0.8, size: 5, hitsMin: 2, hitsMax: 4 },

    { id: 'trailblaze', name: 'Abrecaminos', type: 'grass', kind: 'dash', ladder: 'trailblaze',
      desc: 'Una embestida súbita que abre camino entre la hierba y estalla en hojas al chocar.',
      cd: 2.2, dmg: 22, radius: 60, dist: 175, width: 34 },

    { id: 'growth', name: 'Desarrollo', type: 'grass', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y especial.',
      cd: 0.85, stats: { patk: 0.09, satk: 0.09 }, dur: 7, stacks: 5 },

    { id: 'grassy-terrain', name: 'Campo de Hierba', type: 'grass', kind: 'buff',
      desc: 'Aura de equipo: regenera vida y potencia golpes de Planta.',
      cd: 0.90, stat: 'regen', amount: 1.4, typeBoost: { grass: 0.06 }, dur: 8, stacks: 4 },
  ],
  physical: ['vine-whip', 'razor-leaf', 'seed-bomb', 'bullet-seed', 'trailblaze'],
  evo: {
    'vine-whip': ['Latigazo', 'atk'],
    'razor-leaf': ['Lluevehojas', 'cd'],
    'leaf-storm': ['Danza Pétalo', 'rgn'],
    'giga-drain': ['Planta Feroz', 'hp'],
    'seed-bomb': ['Mazazo', 'atk'],
    'energy-ball': ['Gigadrenado', 'rgn'],
    'solar-beam': ['Cuchilla Solar', 'cd'],
    'leaf-tornado': ['Ciclón de Hojas', 'area'],
    'bullet-seed': ['Recurrente', 'syn_multi'],
    'trailblaze': ['Abrecaminos', 'hp']
  },
  evoMods: {
    'vine-whip':      { t: '×1,6 daño: los látigos azotan en arco y se encuentran en el centro, arrastrando a los enemigos; chocar en el centro duele más', m: { dmg: 1.6, arcVines: 1 } },
    'razor-leaf':     { t: '×1,6 daño y las hojas vuelven como un bumerán al llegar al alcance máximo', m: { dmg: 1.6, boomerang: 1 } },
    'seed-bomb':      { t: '×1,6 daño y la semilla rebota una vez hacia delante: explota en la primera y en la segunda caída', m: { dmg: 1.6, radius: 1.15, hop: 1 } },
    'energy-ball':    { t: '×1,6 daño y al impactar estalla en una pequeña explosión de energía que daña a los enemigos cercanos', m: { dmg: 1.6, splash: 1, radius: 56 } },
    'solar-beam':     { t: '×1,5 daño, el rayo dura más tiempo y llega mucho más lejos', m: { dmg: 1.5, radius: 1.45, width: 1.2, dur: 1.9 } },
    'leaf-tornado':   { t: '×1,4 daño, los tornados llegan más lejos, frenan a los enemigos, los desequilibran y cancelan sus golpes preparados (no a los jefes)', m: { dmg: 1.4, life: 1.45, slow: 0.45, unbalance: 1 } },
    'bullet-seed':    { t: '×1,5 daño y las semillas rebotan hasta en 3 enemigos cercanos', m: { dmg: 1.5, bounce: 3 } },
    'trailblaze':     { t: '×1,3 daño y un escudo de hojas: cada enemigo golpeado da una acumulación (máx. 6) que reduce 3 el daño recibido durante 4 s', m: { dmg: 1.3, leafShield: 1 } }
  }
};
