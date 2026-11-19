/* ============ moves/fighting.js — ataques de tipo Lutador ============
 * Dados deste tipo; o motor (escadas, instância, evolução, UI) está em js/data/moves.js,
 * que carrega DEPOIS destes arquivos e monta o catálogo (G.MoveDefs → G.Moves).
 *   raw      definições (formato descrito no cabeçalho de moves.js)
 *   physical ids físicos (o resto é especial)
 *   evo      id → [nome da evolução, melhoria exigida]
 *   evoMods  evolução própria do golpe (manda sobre a do kind)
 */
(G.MoveDefs = G.MoveDefs || {}).fighting = {
  raw: [
    { id: 'karate-chop', name: 'Golpe Kárate', type: 'fighting', kind: 'melee',
      desc: 'Golpe seco y potente al frente.',
      cd: 0.5, dmg: 18, radius: 50, arc: 1.2, knock: 110 },

    { id: 'aura-sphere', name: 'Esfera Aural', type: 'fighting', kind: 'projectile',
      desc: 'Esfera de energía que nunca falla.',
      cd: 0.62, dmg: 17, speed: 300, count: 1, spread: 0.1, pierce: 0, life: 2.0, size: 8, homing: 4 },

    { id: 'rolling-kick', name: 'Patada Giro', type: 'fighting', kind: 'spin',
      desc: 'Patadas en giro que golpean todo lo que tienes alrededor.',
      cd: 0.95, dmg: 11, count: 3, radius: 60 },

    { id: 'vacuum-wave', name: 'Onda Vacío', type: 'fighting', kind: 'shove',
      desc: 'Un puñetazo al aire que lanza una onda y aparta a los enemigos.',
      cd: 1.1, dmg: 17, radius: 88, knock: 330 },

    { id: 'dynamic-punch', name: 'Puño Dinámico', type: 'fighting', kind: 'stun',
      desc: 'Un puñetazo tremendo donde avisa el suelo: deja aturdidos a los que pilla.',
      cd: 1.7, dmg: 33, radius: 54, stun: 0.9 },

    { id: 'bulk-up', name: 'Corpulencia', type: 'fighting', kind: 'buff',
      desc: 'Aura de equipo: acumula ATAQUE físico y DEFENSA.',
      cd: 0.85, stats: { patk: 0.10, def: 0.05 }, dur: 7, stacks: 5 },

    { id: 'victory-dance', name: 'Danza Triunfal', type: 'fighting', kind: 'buff',
      desc: 'Aura de equipo: ATAQUE físico, DEFENSA y VELOCIDAD.',
      cd: 0.90, stats: { patk: 0.07, def: 0.04, spd: 0.07 }, dur: 7, stacks: 5 },
  ],
  physical: ['karate-chop', 'rolling-kick', 'dynamic-punch'],
  evo: {
    'karate-chop': ['A Bocajarro', 'atk'],
    'aura-sphere': ['Onda Certera', 'cd'],
    'rolling-kick': ['Patada Salto Alta', 'spd'],
    'vacuum-wave': ['Puño Incremento', 'def'],
    'dynamic-punch': ['Megapuño', 'atk']
  },
  evoMods: {

  }
};
