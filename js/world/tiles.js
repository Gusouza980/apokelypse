/* ============ tiles.js — pixel art del mundo, pintado en código ============
 * Todo se pinta a resolución de ARTE (16 px por tile) escribiendo en un
 * ImageData, y luego se dibuja escalado ×G.Sprites.PX sin suavizado. Así los
 * tiles comparten tamaño de píxel con los sprites de Mundo Misterioso.
 *
 * Autotiling: cada tile mira a sus 8 vecinos al pintarse (bordes de pared,
 * cara frontal, esquinas redondeadas, espuma de la orilla...).
 */
G.Tiles = (() => {
  const T = 16;                       // píxeles de arte por tile

  const BIOMES = [
    { name: 'Bosque Umbrío', liquid: 'water',
      floor: ['#3e7a39', '#44813d', '#397134'], dirt: ['#7d6742', '#735e3b', '#86704a'],
      speck: '#2f5f2b', light: '#5f9d50', flowers: ['#f4d65c', '#f39ac0', '#eef2ff'],
      wallTop: ['#5d6e49', '#677a50', '#566544'], wallLight: '#88a06e', wallEdge: '#26301f',
      wallFace: ['#3e4934', '#363f2d'], wallFaceDark: '#232a1d',
      liq: '#3b7fc6', liqDeep: '#2c64a6', foam: '#b3defa', shore: '#2b5b2a',
      prop: 'tree', leaf: ['#235a2b', '#2f7535', '#45943f', '#64b252'], trunk: ['#5b3b22', '#7a5130'],
      rock: ['#5e6670', '#7f8893', '#a1aab4'], grass: ['#2f6b2c', '#4c9a3f', '#7cc45a'] },
    { name: 'Cueva Cristal', liquid: 'water',
      floor: ['#4d5778', '#535e81', '#47506f'], dirt: ['#3c4462', '#424a69', '#37405b'],
      speck: '#3b4363', light: '#6a78a4', flowers: ['#8fe3ff', '#c9a6ff', '#7ef0d0'],
      wallTop: ['#5f5089', '#695996', '#56497d'], wallLight: '#a08ddc', wallEdge: '#1f1934',
      wallFace: ['#3f3463', '#382e59'], wallFaceDark: '#221c3a',
      liq: '#2a9cab', liqDeep: '#1d7c8a', foam: '#aaf4f7', shore: '#33405e',
      prop: 'crystal', leaf: ['#5ad1e8', '#8fe7f5', '#c8f7ff', '#ffffff'], trunk: ['#3a4a78', '#4e64a0'],
      rock: ['#555d79', '#737c9c', '#959fc0'], grass: ['#3d5c8a', '#5a86c0', '#8ab8ee'] },
    { name: 'Volcán Ceniza', liquid: 'lava',
      floor: ['#5b4537', '#644c3c', '#533f32'], dirt: ['#403530', '#473b34', '#392f2b'],
      speck: '#47362b', light: '#806452', flowers: ['#ff8d3d', '#ffc45e', '#e06a4a'],
      wallTop: ['#3c3634', '#443d3a', '#35302e'], wallLight: '#625752', wallEdge: '#141110',
      wallFace: ['#2b2624', '#25201f'], wallFaceDark: '#151211',
      liq: '#e45a1f', liqDeep: '#b9401a', foam: '#ffd46a', shore: '#3a2a22',
      prop: 'dead', leaf: ['#4a3a30', '#5e4a3c', '#6f5a49', '#806a58'], trunk: ['#3a2e27', '#52423a'],
      rock: ['#4e4642', '#6a605b', '#877c76'], grass: ['#6b4a2a', '#94693a', '#c4914e'] },
  ];
  const NORMAL = 3;                   // biomas que se van turnando en una run
  const ARENA = 3;                    // a partir de aquí, las arenas de la grieta (una por tipo)

  // ---------------- arenas de la grieta ----------------
  /*
   * Cada tipo tiene su arena: paleta, terreno y clima.
   *   liquid   charcos: water (frena) · swamp (frena más) · lava (quema) ·
   *            poison (envenena) · spark (descarga) · ice (resbala)
   *   pools    cuánto terreno es charco (0 = ninguno)
   *   pillars  probabilidad de una columna 2×2 (cobertura) por bloque
   *   props    densidad de árboles / rocas / hierba
   *   weather  clima que trae (ver systems/weather.js) o null
   */
  const ARENA_THEMES = {
    normal:   { name: 'Pradera Eterna', floor: '#6f8a4f', wall: '#8a7f6a', liquid: 'water', liq: '#4f8fd0', prop: 'tree',
                leaf: '#5aa04a', trunk: '#6b4a2a', flowers: ['#f4d65c', '#ffffff', '#f39ac0'], grass: '#5a9a40', rock: '#8a8a8a',
                pools: 0, pillars: 0.035, props: { tree: 0.025, grass: 0.05 }, weather: null },
    fire:     { name: 'Volcán Ígneo', floor: '#5b3a2e', wall: '#3a2826', liquid: 'lava', liq: '#e45a1f', foam: '#ffd46a', prop: 'dead',
                leaf: '#5e4a3c', trunk: '#3a2e27', flowers: ['#ff8d3d', '#ffc45e', '#e06a4a'], grass: '#94693a', rock: '#6a605b',
                pools: 0.31, pillars: 0.03, props: { tree: 0.01 }, weather: 'sun' },
    water:    { name: 'Gruta Marina', floor: '#3c6a80', wall: '#2a4660', liquid: 'water', liq: '#2f86d6', foam: '#bfeaff', prop: 'crystal',
                leaf: '#5fd0e8', trunk: '#2a4a78', flowers: ['#ff9ec4', '#7ef0d0', '#ffffff'], grass: '#3f8a9a', rock: '#5d7a90',
                pools: 0.33, pillars: 0.02, props: { tree: 0.015 }, weather: 'rain' },
    grass:    { name: 'Selva Esmeralda', floor: '#3a7a32', wall: '#4a6a36', liquid: 'swamp', liq: '#4f6b2a', foam: '#9ac25a', prop: 'tree',
                leaf: '#3f9a3a', trunk: '#5b3b22', flowers: ['#f4d65c', '#ff8ad8', '#ffffff'], grass: '#4caa3f', rock: '#6a7a5a',
                pools: 0.22, pillars: 0, props: { tree: 0.05, grass: 0.12 }, weather: null },
    electric: { name: 'Central Voltio', floor: '#4a4840', wall: '#3a3a48', liquid: 'spark', liq: '#e8c020', foam: '#fff6c0', prop: 'crystal',
                leaf: '#ffd23f', trunk: '#5a5030', flowers: ['#ffe14d', '#ffffff', '#7fd0ff'], grass: '#8a8a40', rock: '#70707a',
                pools: 0.28, pillars: 0.04, props: { tree: 0.01 }, weather: 'rain' },
    ice:      { name: 'Glaciar Eterno', floor: '#b8cfe0', wall: '#7f9fc0', liquid: 'ice', liq: '#9fd8f0', foam: '#ffffff', prop: 'crystal',
                leaf: '#bfe8ff', trunk: '#6f8fb0', flowers: ['#ffffff', '#9fe0ff', '#d8f1ff'], grass: '#9fc0d8', rock: '#8fa8c0',
                pools: 0.36, pillars: 0.02, props: { tree: 0.02 }, weather: 'snow' },
    fighting: { name: 'Dojo Ancestral', floor: '#8a6a46', wall: '#5e4232', liquid: 'water', liq: '#4f8fd0', prop: 'tree',
                leaf: '#4f8a3a', trunk: '#5b3b22', flowers: ['#ff5f6d', '#f4d65c', '#ffffff'], grass: '#6a8a40', rock: '#8a7a6a',
                pools: 0, pillars: 0.075, props: { tree: 0.008 }, weather: null },
    poison:   { name: 'Ciénaga Tóxica', floor: '#46384f', wall: '#33263f', liquid: 'poison', liq: '#9a4fc0', foam: '#e0a6ff', prop: 'dead',
                leaf: '#5a4a6a', trunk: '#3a2f45', flowers: ['#c86bdc', '#8bd94a', '#e0a6ff'], grass: '#6a5a8a', rock: '#5a4f6a',
                pools: 0.31, pillars: 0.015, props: { tree: 0.02 }, weather: null },
    ground:   { name: 'Desierto Rojo', floor: '#b08a52', wall: '#8a5e34', liquid: 'swamp', liq: '#9a7a48', foam: '#d6b98a', prop: 'dead',
                leaf: '#8a6a40', trunk: '#6a4a2a', flowers: ['#e06a4a', '#f4d65c', '#ffffff'], grass: '#b0904a', rock: '#9a7a5a',
                pools: 0.25, pillars: 0.04, props: { tree: 0.01, rock: 0.015 }, weather: 'sand' },
    flying:   { name: 'Pico Celeste', floor: '#9fb8d8', wall: '#dfe8f4', liquid: 'water', liq: '#7fb8ff', prop: 'tree',
                leaf: '#e8f2ff', trunk: '#9aa8c0', flowers: ['#ffffff', '#ffe14d', '#bfe0ff'], grass: '#b8d0e8', rock: '#c0ccdc',
                pools: 0, pillars: 0.02, props: { tree: 0.025 }, weather: null },
    psychic:  { name: 'Templo Mental', floor: '#5e4470', wall: '#3e2a55', liquid: 'water', liq: '#8a5ad0', prop: 'crystal',
                leaf: '#ff8ad8', trunk: '#5a3a7a', flowers: ['#ff8ad8', '#c9a6ff', '#ffffff'], grass: '#8a5a9a', rock: '#7a6a8a',
                pools: 0, pillars: 0.045, props: { tree: 0.02 }, weather: null },
    bug:      { name: 'Bosque Colmena', floor: '#5a6a2a', wall: '#5e4a26', liquid: 'swamp', liq: '#6a7a2a', foam: '#c4d65a', prop: 'tree',
                leaf: '#8aaa30', trunk: '#5b3b22', flowers: ['#f4d65c', '#ffffff', '#c4d65a'], grass: '#8aaa30', rock: '#7a7a5a',
                pools: 0.2, pillars: 0, props: { tree: 0.04, grass: 0.12 }, weather: null },
    rock:     { name: 'Cantera Antigua', floor: '#7a6a58', wall: '#55473a', liquid: 'water', liq: '#4f8fd0', prop: 'dead',
                leaf: '#6a5a4a', trunk: '#4a3e32', flowers: ['#c9b28a', '#ffffff', '#a89070'], grass: '#8a7a5a', rock: '#8a7a6a',
                pools: 0, pillars: 0.08, props: { rock: 0.03 }, weather: 'sand' },
    ghost:    { name: 'Cementerio Sombrío', floor: '#383447', wall: '#24202e', liquid: 'water', liq: '#3a3a6a', prop: 'dead',
                leaf: '#4a4060', trunk: '#2e2838', flowers: ['#9a8ad0', '#5fe0c0', '#c9cfdc'], grass: '#4a4a60', rock: '#5a5670',
                pools: 0, pillars: 0.03, props: { tree: 0.03 }, weather: 'fog' },
    dragon:   { name: 'Santuario Dragón', floor: '#363a5e', wall: '#24264a', liquid: 'lava', liq: '#7b5cff', foam: '#c9a6ff', prop: 'crystal',
                leaf: '#7b5cff', trunk: '#2a2a5a', flowers: ['#7b5cff', '#ffd23f', '#ffffff'], grass: '#4a4a8a', rock: '#5a5a8a',
                pools: 0.22, pillars: 0.04, props: { tree: 0.015 }, weather: null },
    dark:     { name: 'Callejón Oscuro', floor: '#2c282e', wall: '#1c181f', liquid: 'water', liq: '#2a2a3a', prop: 'dead',
                leaf: '#3a3040', trunk: '#241e28', flowers: ['#ff5f6d', '#6b5c52', '#9a8a9a'], grass: '#3a343a', rock: '#4a444a',
                pools: 0, pillars: 0.05, props: { tree: 0.02 }, weather: null },
    steel:    { name: 'Fortaleza de Acero', floor: '#6d7888', wall: '#465060', liquid: 'water', liq: '#4f8fd0', prop: 'crystal',
                leaf: '#c9d2de', trunk: '#5d6773', flowers: ['#c9d2de', '#ffd23f', '#ffffff'], grass: '#8a96a6', rock: '#9aa6b5',
                pools: 0, pillars: 0.08, props: { tree: 0.01 }, weather: null },
    fairy:    { name: 'Bosque Encantado', floor: '#4f7f5a', wall: '#7a5a8a', liquid: 'water', liq: '#8fd8ff', foam: '#ffe0f4', prop: 'tree',
                leaf: '#e08ad0', trunk: '#6b4a5a', flowers: ['#ff8ad8', '#ffffff', '#c9a6ff'], grass: '#c48ad8', rock: '#9a8aa8',
                pools: 0.16, pillars: 0, props: { tree: 0.05, grass: 0.1 }, weather: null },
    // La arena de Arceus al minuto 30 (systems/judgment.js): ceniza, ruinas y
    // árboles muertos, con un claro donde aterriza (clear). No es de ninguna grieta.
    judgment: { name: 'Ruinas del Juicio', floor: '#4a4240', wall: '#2e2829', liquid: 'lava', liq: '#e8a82a', foam: '#fff1b8', prop: 'dead',
                leaf: '#3e3633', trunk: '#2a2321', flowers: ['#8a7f76', '#e8a82a', '#5a514c'], grass: '#5e544c', rock: '#6a625c',
                pools: 0, pillars: 0.03, props: { tree: 0.012, rock: 0.02 }, weather: null, clear: 4.5 },
    // Laboratório da Ilha Nova (arena do Mewtwo): aço escuro e frio. O desenho de verdade
    // (piso, anteparo, cápsulas, porta) vem de systems/lab-fx.js; aqui só a cor de fundo.
    mewtwo:   { name: 'Laboratorio de Isla Nueva', layout: 'lab', floor: '#10151f', wall: '#0a0d14', liquid: 'water', liq: '#0a0e18', foam: '#1c2434', prop: 'rock',
                leaf: '#2a3448', trunk: '#10151f', flowers: ['#1c2434', '#273148', '#35425e'], grass: '#131a26', rock: '#1c2434',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    // Santuário das Correntes (arena do Lugia): o desenho de verdade (piso, mar, pilares, runas)
    // vem de systems/sea-fx.js; aqui só as cores de fundo, a bacia central (`lake`) e o layout.
    lugia:    { name: 'Santuario de las Corrientes', layout: 'sea', floor: '#243f5a', wall: '#0a1420', liquid: 'water', liq: '#0c2c46', foam: '#c8e8ff', prop: 'rock',
                leaf: '#7eb0d8', trunk: '#2a3848', flowers: ['#9ec8ff', '#e8f4ff', '#4a9ad0'], grass: '#2a455f', rock: '#3d6585',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0, lake: 3.6 },
    rayquaza: { name: 'Pilar Celeste', floor: '#4a2418', wall: '#1e1814', liquid: 'water',
                liquidL: 'lava', liquidR: 'water', split: true,
                liq: '#ff6a1a', foam: '#ffd27a',
                floorR: '#163a5c', liqR: '#1f6fbf', foamR: '#d4eeff',
                strip: '#2c2a28',
                leaf: '#6fbf62', trunk: '#243028', flowers: ['#7dce4a', '#eaffc8', '#c6a15a'], grass: '#4a6850', rock: '#5a6858',
                pools: 0, pillars: 0.04, props: { rock: 0.015 }, weather: null, clear: 4.5 },
    // Círculo da Origem (Arceus): plataforma lisa num vazio estrelado. O desenho de verdade (piso, linhas,
    // mosaicos, oval de luz, céu) vem de systems/genesis-fx.js; aqui só as cores de fundo e o layout.
    arceus:   { name: 'Círculo del Origen', layout: 'genesis', floor: '#13152a', wall: '#03040b', liquid: 'water', liq: '#0a0e20', foam: '#d5dde6', prop: 'rock',
                leaf: '#c8d0dc', trunk: '#13152a', flowers: ['#d5dde6', '#ffd25e', '#c8d4e8'], grass: '#13152a', rock: '#292e4c',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    zapdos:   { name: 'Isla del Trueno', layout: 'zapdos', floor: '#2a3040', wall: '#161a24', liquid: 'water',
                liq: '#1766b0', foam: '#d7f3ff', prop: 'rock',
                leaf: '#5a6a40', trunk: '#3a4a30', flowers: ['#ffe14d', '#ffffff', '#8ec8ff'], grass: '#4a6a50', rock: '#8b98a6',
                pools: 0, pillars: 0, props: {}, weather: 'rain', clear: 0 },
    moltres:  { name: 'Cráter de la Isla de Fuego', layout: 'moltres', floor: '#3a2a28', wall: '#241a17', liquid: 'lava',
                liq: '#e45a1f', foam: '#ffd46a', prop: 'rock',
                leaf: '#5a4038', trunk: '#3a2824', flowers: ['#ffb22e', '#ff6a1f', '#fff2a0'], grass: '#4a3830', rock: '#8a7568',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    articuno: { name: 'Montaña Helada', layout: 'articuno', floor: '#8a5a32', wall: '#5c6772', liquid: 'water',
                liq: '#3a6a8a', foam: '#d5e8f4', prop: 'rock',
                leaf: '#5a6a48', trunk: '#3a4a38', flowers: ['#d5e8f4', '#f4fbff', '#9ec8ff'], grass: '#5a6848', rock: '#6a5348',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    unova:    { name: 'Torre Espiral', floor: '#3a2428', wall: '#1e1418', liquid: 'water',
                liquidL: 'lava', liquidR: 'water', split: true,
                liq: '#ff5a3c', foam: '#ffd0c0',
                floorR: '#1a2438', liqR: '#3a6ad0', foamR: '#d0e4ff',
                strip: '#2c2830',
                leaf: '#c8b0a8', trunk: '#3a2828', flowers: ['#ffb199', '#9ec4ff', '#f4f7ff'], grass: '#4a3838', rock: '#5a5048',
                pools: 0, pillars: 0.03, props: { rock: 0.02 }, weather: null, clear: 4.5 },
    mew:      { name: 'Santuario Psíquico', layout: 'mew', floor: '#2d2445', wall: '#1a142c', liquid: 'water', liq: '#8a5ad0', prop: 'mewcrystal',
                leaf: '#ff8ad8', trunk: '#5a3a7a', flowers: ['#ff8ad8', '#c9a6ff', '#ffffff'], grass: '#8a5a9a', rock: '#7a6a8a',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    celebi:   { name: 'Claro Ancestral', layout: 'celebi', floor: '#6a5e4a', wall: '#3e3a34', liquid: 'water', liq: '#4a5648', prop: 'rock',
                leaf: '#6ea84a', trunk: '#5b4632', flowers: ['#d7e38a', '#f3e7a2', '#ffffff'], grass: '#5a6350', rock: '#8a8174',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    entei:    { name: 'Volcán Ígneo', layout: 'entei', floor: '#5b3a2e', wall: '#241a19', liquid: 'lava', liq: '#e45a1f', foam: '#ffd46a', prop: 'dead',
                leaf: '#5e4a3c', trunk: '#3a2e27', flowers: ['#ff8d3d', '#ffc45e', '#e06a4a'], grass: '#94693a', rock: '#6a605b',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    raikou:   { name: 'Meseta de la Tormenta', layout: 'raikou', floor: '#2b3047', wall: '#12152a', liquid: 'water', liq: '#2a3a6a', prop: 'rock',
                leaf: '#3a4468', trunk: '#222844', flowers: ['#3c4468', '#566087', '#2a3050'], grass: '#3a4260', rock: '#4a5478',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    suicune:  { name: 'Plaza de la Luna', layout: 'suicune', floor: '#3f5671', wall: '#1c2a42', liquid: 'water', liq: '#4a8ac8', prop: 'rock',
                leaf: '#4a6a8a', trunk: '#2a3a52', flowers: ['#9ad8f0', '#d8f4ff', '#6aa8d8'], grass: '#4a6a82', rock: '#5a7490',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    kyogre:   { name: 'Plataforma del Océano', layout: 'kyogre', floor: '#232d3e', wall: '#121a28', liquid: 'water', liq: '#175680', foam: '#d8eef6', prop: 'rock',
                leaf: '#2a4a5a', trunk: '#1a2a38', flowers: ['#6aa8c8', '#d8eef6', '#3a7aa0'], grass: '#2e4a58', rock: '#3a4a60',
                pools: 0, pillars: 0, props: {}, weather: 'rain', clear: 0 },
    hooh:     { name: 'Altar del Arcoíris', layout: 'hooh', floor: '#6f655e', wall: '#2a2530', liquid: 'water', liq: '#4a6a8a', prop: 'rock',
                leaf: '#7a7552', trunk: '#3a3029', flowers: ['#e8c25a', '#f0e0a0', '#c88a4a'], grass: '#6a6a58', rock: '#7e746b',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    groudon:  { name: 'Cráter del Despertar', layout: 'groudon', floor: '#2a1c17', wall: '#120b09', liquid: 'lava', liq: '#d4400e', foam: '#ffb04a', prop: 'rock',
                leaf: '#3a2a22', trunk: '#241a15', flowers: ['#7a5238', '#a07048', '#57392b'], grass: '#3a2a22', rock: '#4b332a',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    regirock: { name: 'Cámara de las Ruinas', layout: 'regirock', floor: '#6a5535', wall: '#1a120b', liquid: 'water', liq: '#3a3022', prop: 'rock',
                leaf: '#6e5a38', trunk: '#3a2c1c', flowers: ['#b69a64', '#d6bc84', '#917449'], grass: '#6e5a38', rock: '#7f6444',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    regice:   { name: 'Cámara Helada', layout: 'regice', floor: '#7ea0c8', wall: '#0d1830', liquid: 'water', liq: '#2a4a7a', prop: 'rock',
                leaf: '#8fb2d6', trunk: '#223e6a', flowers: ['#c2dcef', '#e3f1fa', '#9ac0e0'], grass: '#8fb2d6', rock: '#709fcb',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    registeel: { name: 'Tumba del Despertar', layout: 'registeel', floor: '#3a4653', wall: '#0b0d10', liquid: 'water', liq: '#161c23', prop: 'rock',
                leaf: '#4d5b69', trunk: '#1f2730', flowers: ['#657584', '#8394a3', '#413a31'], grass: '#4d5b69', rock: '#3a4653',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    lati:     { name: 'Plaza de las Dos Corrientes', layout: 'lati', floor: '#cdbfb1', wall: '#2a2240', liquid: 'water', liq: '#2f6c9b', foam: '#d6f0f4', prop: 'rock',
                leaf: '#8a9a70', trunk: '#4a3a3a', flowers: ['#e978b4', '#7fb6ff', '#fff0f4'], grass: '#8a9a70', rock: '#bcaea3',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    jirachi:  { name: 'Escenario de los Mil Deseos', layout: 'jirachi', floor: '#2d2132', wall: '#05070e', liquid: 'water', liq: '#121c30', prop: 'rock',
                leaf: '#173246', trunk: '#231c20', flowers: ['#f2c85a', '#8fc4ff', '#fff0c0'], grass: '#172a30', rock: '#3a2c40',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    xerneas:  { name: 'Anfiteatro de las Estaciones', layout: 'xerneas', floor: '#1d2738', wall: '#050b09', liquid: 'water', liq: '#1a2a3c', prop: 'rock',
                leaf: '#1c3a2c', trunk: '#241a1c', flowers: ['#ff9ad2', '#f4f4ee', '#f6d84a'], grass: '#1c3a2c', rock: '#323b4e',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    yveltal:  { name: 'Cuenca del Eclipse', layout: 'yveltal', floor: '#0d0818', wall: '#04020a', liquid: 'water', liq: '#0a0614', prop: 'rock',
                leaf: '#2a1830', trunk: '#120a18', flowers: ['#7a1a34', '#c0283c', '#8a7aa8'], grass: '#2a1f32', rock: '#322a3e',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    dialga:   { name: 'Cañón del Segundo Quieto', layout: 'dialga', floor: '#1b2530', wall: '#05090d', liquid: 'water', liq: '#0d3243', prop: 'rock',
                leaf: '#325f3e', trunk: '#16212b', flowers: ['#a2d3da', '#58a3b2', '#cfe9ee'], grass: '#214530', rock: '#2c3f50',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    palkia:   { name: 'Plaza de las Distancias Rotas', layout: 'palkia', floor: '#8c8aa8', wall: '#05030f', liquid: 'water', liq: '#150a38', prop: 'rock',
                leaf: '#3a2a6a', trunk: '#1a1236', flowers: ['#b8a8ff', '#ff9ad0', '#cfe8ff'], grass: '#3a2a6a', rock: '#8c8aa8',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    regigigas: { name: 'Salón de las Tres Anclas', layout: 'regigigas', floor: '#1b1d2b', wall: '#05050c', liquid: 'water', liq: '#0a0a1c', prop: 'rock',
                leaf: '#2a2a4a', trunk: '#12121e', flowers: ['#ffb445', '#7fd8ff', '#e6f2ff'], grass: '#1b1d2b', rock: '#3a3e56',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    giratina: { name: 'Círculo del Revés', layout: 'giratina', floor: '#0c0716', wall: '#04020a', liquid: 'water', liq: '#0a0614', prop: 'rock',
                leaf: '#2a1a4a', trunk: '#12081e', flowers: ['#c4244a', '#8a5ae0', '#aca0dc'], grass: '#0c0716', rock: '#312753',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    // Observatório da Estratosfera (Rayquaza vs. Deoxys): o desenho (radar, antena, nuvens, aurora)
    // vem de systems/sky-fx.js; aqui só as cores de fundo e o layout.
    stratos:  { name: 'Observatorio de la Estratosfera', layout: 'sky', floor: '#0f192b', wall: '#05080f', liquid: 'water', liq: '#0a1020', prop: 'rock',
                leaf: '#2a3a5a', trunk: '#0f192b', flowers: ['#1b7488', '#2aa6bb', '#7be8f7'], grass: '#101a2e', rock: '#25395a',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    // Lago da Lua Nova (arena da Cresselia, evento): o desenho de verdade (lago espelhado, ilhotas,
    // lírios, cristais, aurora) vem de systems/cresselia-fx.js; aqui só as cores de fundo e o layout.
    cresselia: { name: 'Lago de la Luna Nueva', layout: 'moon', floor: '#141d3a', wall: '#02040c', liquid: 'water', liq: '#0b1230', foam: '#9fe8ff', prop: 'rock',
                leaf: '#195a52', trunk: '#141d3a', flowers: ['#7dffd8', '#ffa8d8', '#9ee8ff'], grass: '#103f44', rock: '#2b3a68',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    // Lago da Aurora Congelada (arena do Suicune, evento Charmander contra Suicune): o desenho de verdade
    // (gelo em placas, margem de neve, seis pilares de gelo, aurora) vem de systems/aurora-lake-fx.js.
    'aurora-lake': { name: 'Lago de la Aurora Helada', layout: 'aurora', floor: '#6f93c4', wall: '#0a1230', liquid: 'water', liq: '#1b2a5c', foam: '#cfe1f7', prop: 'rock',
                leaf: '#9db8da', trunk: '#1b2a5c', flowers: ['#8fffc0', '#8fe8ff', '#b79aff'], grass: '#9db8da', rock: '#8fb6e6',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 },
    // Praça da Noite Feliz (arena do Delibird Gigamax, Run de Natal): o desenho de verdade (praça de pedra,
    // pinheiro gigante, postes, casas, céu) vem de systems/xmas-plaza-fx.js; world.js (layout 'xmas') faz
    // do banco de neve, do tronco e dos postes paredes. Aqui só as cores de fundo (neve à noite, meio-tom).
    'xmas-plaza': { name: 'Plaza de la Nochebuena', layout: 'xmas', floor: '#607298', wall: '#0b1430', liquid: 'water', liq: '#1d2a56', foam: '#eaf2ff', prop: 'rock',
                leaf: '#2fb86a', trunk: '#4a2306', flowers: ['#e5343c', '#ffd23f', '#2fb86a'], grass: '#6c7fa3', rock: '#8a8f9e',
                pools: 0, pillars: 0, props: {}, weather: null, clear: 0 }
  };
  const ARENA_TYPES = Object.keys(ARENA_THEMES);

  /** Aclara (k>0) u oscurece (k<0) un color. */
  function shade(hex, k) {
    const c = rgb(hex).map(v => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }

  /** Paleta completa de bioma a partir de los pocos colores de una arena. */
  function sideFrom(f, L, foam) {
    return {
      floor: [f, shade(f, 0.05), shade(f, -0.06)],
      dirt: [shade(f, -0.16), shade(f, -0.12), shade(f, -0.2)],
      speck: shade(f, -0.25), light: shade(f, 0.22),
      liq: L, liqDeep: shade(L, -0.22), foam: foam || shade(L, 0.55), shore: shade(f, -0.32)
    };
  }

  function arenaBiome(th) {
    const f = th.floor, w = th.wall, L = th.liq;
    const out = {
      name: 'Grieta · ' + th.name, liquid: th.liquid,
      floor: [f, shade(f, 0.05), shade(f, -0.06)], dirt: [shade(f, -0.16), shade(f, -0.12), shade(f, -0.2)],
      speck: shade(f, -0.25), light: shade(f, 0.22), flowers: th.flowers,
      wallTop: [w, shade(w, 0.07), shade(w, -0.07)], wallLight: shade(w, 0.32), wallEdge: shade(w, -0.7),
      wallFace: [shade(w, -0.3), shade(w, -0.38)], wallFaceDark: shade(w, -0.55),
      liq: L, liqDeep: shade(L, -0.22), foam: th.foam || shade(L, 0.55), shore: shade(f, -0.32),
      prop: th.prop, leaf: [shade(th.leaf, -0.35), shade(th.leaf, -0.15), th.leaf, shade(th.leaf, 0.3)],
      trunk: [shade(th.trunk, -0.2), th.trunk],
      rock: [shade(th.rock, -0.2), th.rock, shade(th.rock, 0.22)],
      grass: [shade(th.grass, -0.28), th.grass, shade(th.grass, 0.28)]
    };
    if (th.split) {
      out.split = true;
      out.liquidL = th.liquidL || 'lava';
      out.liquidR = th.liquidR || 'water';
      const R = sideFrom(th.floorR, th.liqR, th.foamR);
      out.floorR = R.floor; out.dirtR = R.dirt; out.speckR = R.speck; out.lightR = R.light;
      out.liqR = R.liq; out.liqDeepR = R.liqDeep; out.foamR = R.foam; out.shoreR = R.shore;
      const S = sideFrom(th.strip || '#2c2a28', L, th.foam);
      out.floorS = S.floor; out.dirtS = S.dirt; out.speckS = S.speck; out.lightS = S.light; out.shoreS = S.shore;
    }
    return out;
  }
  for (const t of ARENA_TYPES) BIOMES.push(arenaBiome(ARENA_THEMES[t]));
  BIOMES[ARENA + ARENA_TYPES.indexOf('judgment')].name = ARENA_THEMES.judgment.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('mewtwo')].name = ARENA_THEMES.mewtwo.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('lugia')].name = ARENA_THEMES.lugia.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('rayquaza')].name = ARENA_THEMES.rayquaza.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('arceus')].name = ARENA_THEMES.arceus.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('unova')].name = ARENA_THEMES.unova.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('zapdos')].name = ARENA_THEMES.zapdos.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('moltres')].name = ARENA_THEMES.moltres.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('articuno')].name = ARENA_THEMES.articuno.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('mew')].name = ARENA_THEMES.mew.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('celebi')].name = ARENA_THEMES.celebi.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('entei')].name = ARENA_THEMES.entei.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('raikou')].name = ARENA_THEMES.raikou.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('suicune')].name = ARENA_THEMES.suicune.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('hooh')].name = ARENA_THEMES.hooh.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('kyogre')].name = ARENA_THEMES.kyogre.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('groudon')].name = ARENA_THEMES.groudon.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('regirock')].name = ARENA_THEMES.regirock.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('regice')].name = ARENA_THEMES.regice.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('registeel')].name = ARENA_THEMES.registeel.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('lati')].name = ARENA_THEMES.lati.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('jirachi')].name = ARENA_THEMES.jirachi.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('xerneas')].name = ARENA_THEMES.xerneas.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('yveltal')].name = ARENA_THEMES.yveltal.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('dialga')].name = ARENA_THEMES.dialga.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('palkia')].name = ARENA_THEMES.palkia.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('regigigas')].name = ARENA_THEMES.regigigas.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('giratina')].name = ARENA_THEMES.giratina.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('stratos')].name = ARENA_THEMES.stratos.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('cresselia')].name = ARENA_THEMES.cresselia.name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('aurora-lake')].name = ARENA_THEMES['aurora-lake'].name;
  BIOMES[ARENA + ARENA_TYPES.indexOf('xmas-plaza')].name = ARENA_THEMES['xmas-plaza'].name;

  // ---------------- Valle de la Luna Nueva (evento semanal Koffing vs Cresselia) ----------------
  // Bioma extra, SEM índice fixo: se usa só na run do evento (G.MoonValley). Paleta azul-noite +
  // menta (opção A de docs/plans/2026-11-25-cenario-evento-lua-nova.md). `atlas` liga os props
  // e estampas do atlas PNG (js/world/moon-valley.js); sem atlas cai nesta mesma paleta pintada.
  const MOON = BIOMES.push({
    name: 'Valle de la Luna Nueva', liquid: 'water', atlas: 'MoonValley',
    floor: ['#3b5384', '#41598d', '#354b79'], dirt: ['#4a4a86', '#434280', '#52528f'],
    speck: '#2c4068', light: '#6f8cc4', flowers: ['#eaf6ff', '#9ff3d2', '#d2b8ff'],
    wallTop: ['#7384ae', '#7d8eb8', '#6a7ba5'], wallLight: '#b9c8ee', wallEdge: '#1b2040',
    wallFace: ['#43457a', '#3a3c6e'], wallFaceDark: '#232649',
    liq: '#2f78b4', liqDeep: '#245f95', foam: '#bfe9ff', shore: '#2b3d66',
    prop: 'tree', leaf: ['#4a4a92', '#6a68b8', '#9a96e0', '#c9f2e2'], trunk: ['#2f2a55', '#4a4380'],
    rock: ['#6f7cac', '#94a2d0', '#c4d0f2'], grass: ['#3f9b86', '#6fd0b0', '#b6f6dc']
  }) - 1;

  // ---------------- Tundra de la Aurora (evento semanal Charmander vs Suicune) ----------------
  // Igual al valle: sin índice fijo, sólo en la run del evento (G.AuroraTundra). Paleta A de
  // tools/cenario-tundra-preview.html (nieve azul-noche, hielo azul, lago helado claro). `atlas`
  // nombra el módulo con pinos nevados, menhires de hielo y estampas (js/world/aurora-tundra.js).
  const TUNDRA = BIOMES.push({
    name: 'Tundra de la Aurora', liquid: 'water', atlas: 'AuroraTundra',
    floor: ['#56698f', '#5c7097', '#4f6288'], dirt: ['#4a74a4', '#456d9c', '#5280ae'],
    speck: '#43557a', light: '#8ea6cc', flowers: ['#ffffff', '#bff4ff', '#c6f7dc'],
    wallTop: ['#c3d3ec', '#cddcf2', '#b6c8e4'], wallLight: '#f2f8ff', wallEdge: '#121c36',
    wallFace: ['#4b78b2', '#416ca4'], wallFaceDark: '#29467a',
    liq: '#6aa4d4', liqDeep: '#528cc0', foam: '#eaf7ff', shore: '#3a5684',
    prop: 'tree', leaf: ['#1d3c48', '#2c5660', '#4b8084', '#e8f4ff'], trunk: ['#2a2438', '#40364e'],
    rock: ['#7f9cc4', '#a8c4e6', '#e2eeff'], grass: ['#4c8894', '#84bac4', '#d8f2f6']
  }) - 1;

  // ---------------- utilidades de color / píxel ----------------

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // Empaquetado ABGR (little-endian) para escribir de golpe en un Uint32Array.
  function pack(hex, a = 255) {
    const [r, g, b] = rgb(hex);
    return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  /** Mezcla dos colores hex y devuelve el empaquetado. */
  function mixPack(h1, h2, t) {
    const a = rgb(h1), b = rgb(h2);
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
  }

  /** Lienzo de píxeles: set(x,y,color) y canvas() al final. */
  function Pix(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const img = c.createImageData(w, h);
    const buf = new Uint32Array(img.data.buffer);
    return {
      w, h,
      set(x, y, col) { if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = col; },
      get(x, y) { return buf[y * w + x]; },
      canvas() { c.putImageData(img, 0, 0); return cv; }
    };
  }

  const H = (x, y, s) => G.U.hash(x, y, s);

  // ---------------- chunk de suelo ----------------

  /**
   * Pinta un chunk de n×n tiles. `at(tx,ty)` devuelve el tipo de terreno
   * global ('floor' | 'wall' | 'liquid'), así el autotiling ve más allá del
   * borde del chunk.
   */
  /**
   * Máscara de tierra del chunk a resolución de píxel (más una fila por
   * arriba para detectar bordes). El ruido se evalúa cada 4 px y se interpola:
   * ~30 veces menos llamadas que evaluarlo píxel a píxel.
   */
  function dirtMask(gx0, gy0, W, field, seed) {
    const S = 4, gw = W / S + 3;
    const grid = new Float32Array(gw * gw);
    for (let j = 0; j < gw; j++) for (let i = 0; i < gw; i++)
      grid[j * gw + i] = field(gx0 + (i - 1) * S, gy0 + (j - 1) * S);
    const mask = new Uint8Array(W * (W + 1));
    for (let y = -1; y < W; y++) {
      const fy = (y + S) / S, j = Math.floor(fy), v = fy - j;
      for (let x = 0; x < W; x++) {
        const fx = (x + S) / S, i = Math.floor(fx), u = fx - i;
        const a = grid[j * gw + i], b = grid[j * gw + i + 1];
        const c = grid[(j + 1) * gw + i], d = grid[(j + 1) * gw + i + 1];
        let val = (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
        val += (H((gx0 + x) >> 1, (gy0 + y) >> 1, seed + 9) - 0.5) * 0.05;
        mask[(y + 1) * W + x] = val > 0.64 ? 1 : 0;
      }
    }
    // dirtAt(x, y) en coordenadas locales del chunk (y puede ser -1).
    return (x, y) => mask[(y + 1) * W + x] === 1;
  }

  function packPalette(B, ovr) {
    const src = ovr ? Object.assign({}, B, ovr) : B;
    const C = {};
    for (const k of ['floor', 'dirt', 'wallTop', 'wallFace', 'flowers', 'grass'])
      C[k] = src[k].map(h => pack(h));
    for (const k of ['speck', 'light', 'wallLight', 'wallEdge', 'wallFaceDark', 'liq', 'liqDeep', 'foam', 'shore'])
      C[k] = pack(src[k]);
    C.liqLight = mixPack(src.liq, src.foam, 0.28);
    return C;
  }

  /** Paleta efetiva do bioma: a de sempre, ou a natalina (G.Xmas) durante o Natal. */
  function palOf(bi) {
    const X = G.Xmas;
    return (X && X.on() && X.biome(bi)) || BIOMES[bi];
  }

  function paintChunk(cx, cy, n, at, dirtField, bi, seed = 0) {
    const B = palOf(bi);
    const P = Pix(n * T, n * T);
    const C = packPalette(B);
    let CR = null, CS = null;
    if (B.split) {
      CR = packPalette(B, {
        floor: B.floorR, dirt: B.dirtR, speck: B.speckR, light: B.lightR,
        liq: B.liqR, liqDeep: B.liqDeepR, foam: B.foamR, shore: B.shoreR
      });
      CS = packPalette(B, {
        floor: B.floorS, dirt: B.dirtS, speck: B.speckS, light: B.lightS, shore: B.shoreS
      });
    }
    const ax = (B.split && G.World && G.World.arena) ? G.World.arena.tx : 0;
    const pal = tx => {
      if (!CR) return C;
      if (Math.abs(tx - ax) <= 1) return CS || C;
      return tx < ax ? C : CR;
    };

    const tx0 = cx * n, ty0 = cy * n;
    const dirtAt = dirtMask(tx0 * T, ty0 * T, n * T, dirtField, seed);

    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const tx = tx0 + i, ty = ty0 + j;
        const ox = i * T, oy = j * T;
        const kind = at(tx, ty);
        const col = pal(tx);

        // 1) Suelo bajo todo (las esquinas redondeadas de las paredes lo dejan ver).
        paintFloor(P, col, ox, oy, tx, ty, dirtAt, at);

        if (kind === 'wall') paintWall(P, col, ox, oy, tx, ty, at);
        else if (kind === 'liquid') paintLiquid(P, col, ox, oy, tx, ty, at);
      }
    }
    if (B.atlas && G[B.atlas] && G[B.atlas].paint) G[B.atlas].paint(P, tx0, ty0, n, at, seed);   // chão extra no buffer (Natal)
    const cv = P.canvas();
    if (B.atlas && G[B.atlas]) G[B.atlas].stamp(cv, tx0, ty0, n, at, seed);   // estampas de chão (biomas de evento)
    return cv;
  }

  function paintFloor(P, C, ox, oy, tx, ty, dirtAt, at) {
    let dirtCount = 0;
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const gx = tx * T + x, gy = ty * T + y;
        const lx = ox + x, ly = oy + y;           // coordenadas locales del chunk
        const dirt = dirtAt(lx, ly);
        if (dirt) dirtCount++;
        const pal = dirt ? C.dirt : C.floor;
        // Tono por ruido suave + tramado por píxel.
        const band = H(gx >> 3, gy >> 3, 11) * 0.7 + H(gx, gy, 12) * 0.5;
        let col = pal[Math.min(pal.length - 1, Math.floor(band * pal.length / 1.2))];
        const r = H(gx, gy, 13);
        if (r < 0.035) col = C.speck;
        else if (r > 0.985) col = C.light;
        // Borde de la tierra: labio oscuro arriba, hierba que la invade abajo.
        if (dirt && !dirtAt(lx, ly - 1)) col = C.speck;
        else if (!dirt && dirtAt(lx, ly - 1) && r < 0.5) col = C.light;
        P.set(ox + x, oy + y, col);
      }
    }
    const dirt = dirtCount > T * T / 2;
    // Sombra de contacto bajo las paredes que hay justo al norte.
    if (at(tx, ty - 1) === 'wall') {
      for (let x = 0; x < T; x++) { P.set(ox + x, oy, C.wallFaceDark); if ((x + ty) % 2) P.set(ox + x, oy + 1, C.speck); }
    }

    // Detalles: matojo, piedrecita o flor.
    const d = H(tx, ty, 14);
    const dx = ox + 3 + Math.floor(H(tx, ty, 15) * 10), dy = oy + 4 + Math.floor(H(tx, ty, 16) * 9);
    if (dirt) {
      if (d < 0.22) { P.set(dx, dy, C.light); P.set(dx + 1, dy, C.light); P.set(dx, dy + 1, C.speck); P.set(dx + 1, dy + 1, C.speck); }
      return;
    }
    if (d < 0.18) {                         // matojo
      P.set(dx, dy, C.light); P.set(dx - 1, dy - 1, C.light); P.set(dx + 1, dy - 1, C.light);
      P.set(dx, dy - 2, C.light); P.set(dx, dy + 1, C.speck);
    } else if (d < 0.26) {                  // flor
      const fc = C.flowers[Math.floor(H(tx, ty, 17) * C.flowers.length)];
      P.set(dx, dy - 1, fc); P.set(dx - 1, dy, fc); P.set(dx + 1, dy, fc); P.set(dx, dy + 1, fc);
      P.set(dx, dy, C.light);
    } else if (d < 0.32) {                  // piedrecita
      P.set(dx, dy, C.light); P.set(dx + 1, dy, C.light); P.set(dx, dy + 1, C.speck); P.set(dx + 1, dy + 1, C.speck);
    }
  }

  function paintWall(P, C, ox, oy, tx, ty, at) {
    const W = (x, y) => at(x, y) === 'wall';
    const n = W(tx, ty - 1), s = W(tx, ty + 1), w = W(tx - 1, ty), e = W(tx + 1, ty);
    const FACE = s ? 0 : 6;                 // filas de cara frontal visibles

    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        // Esquinas redondeadas exteriores: dejan ver el suelo.
        if (!n && !w && x + y < 3) continue;
        if (!n && !e && (T - 1 - x) + y < 3) continue;
        if (!s && !w && x + (T - 1 - y) < 2) continue;
        if (!s && !e && (T - 1 - x) + (T - 1 - y) < 2) continue;

        const gx = tx * T + x, gy = ty * T + y;
        let col;
        if (y >= T - FACE) {
          // Cara frontal: vetas verticales y base oscura.
          const fy = y - (T - FACE);
          col = C.wallFace[(x + (H(gx, 0, 21) < 0.5 ? 0 : 1)) % 3 === 0 ? 1 : 0];
          if (fy === 0) col = C.wallEdge;
          else if (y === T - 1) col = C.wallFaceDark;
          else if (H(gx, gy, 22) < 0.08) col = C.wallFaceDark;
        } else {
          // Cara superior con tramado.
          col = C.wallTop[Math.floor(H(gx >> 1, gy >> 1, 23) * 2.2 + H(gx, gy, 24) * 0.8) % C.wallTop.length];
          if (H(gx, gy, 25) < 0.05) col = C.wallLight;
          // Bordes: luz al norte, contorno oscuro a los lados.
          if (!n && y === 0) col = C.wallEdge;
          else if (!n && y === 1) col = C.wallLight;
          if (!w && x === 0) col = C.wallEdge;
          if (!e && x === T - 1) col = C.wallEdge;
        }
        P.set(ox + x, oy + y, col);
      }
    }
  }

  function paintLiquid(P, C, ox, oy, tx, ty, at) {
    const L = (x, y) => at(x, y) === 'liquid';
    const n = L(tx, ty - 1), s = L(tx, ty + 1), w = L(tx - 1, ty), e = L(tx + 1, ty);
    const nw = L(tx - 1, ty - 1), ne = L(tx + 1, ty - 1), sw = L(tx - 1, ty + 1), se = L(tx + 1, ty + 1);
    const BIG = 99;

    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        // Esquinas exteriores redondeadas: dejan ver el suelo de debajo.
        if (!n && !w && x + y < 3) continue;
        if (!n && !e && (T - 1 - x) + y < 3) continue;
        if (!s && !w && x + (T - 1 - y) < 3) continue;
        if (!s && !e && (T - 1 - x) + (T - 1 - y) < 3) continue;

        // Distancia a la orilla dentro del tile (incluye esquinas interiores).
        let d = Math.min(n ? BIG : y, s ? BIG : T - 1 - y, w ? BIG : x, e ? BIG : T - 1 - x);
        if (n && w && !nw) d = Math.min(d, Math.hypot(x, y) - 0.5);
        if (n && e && !ne) d = Math.min(d, Math.hypot(T - 1 - x, y) - 0.5);
        if (s && w && !sw) d = Math.min(d, Math.hypot(x, T - 1 - y) - 0.5);
        if (s && e && !se) d = Math.min(d, Math.hypot(T - 1 - x, T - 1 - y) - 0.5);

        const gx = tx * T + x, gy = ty * T + y;
        const r = H(gx, gy, 31);
        let col;
        if (d < 1) col = C.shore;                       // labio de tierra
        else if (d < 2) col = C.foam;                   // espuma
        else if (d < 4) col = C.liqLight;               // agua somera
        else if (d < 6) col = r < 0.5 ? C.liq : C.liqLight;
        else col = d < 8 && r < 0.5 ? C.liq : C.liqDeep;
        if (d >= 6 && d < BIG && r < 0.08) col = C.liq;

        // Olas sueltas: rayitas horizontales de 3 px, pocas.
        if (d >= 3 && H(gx >> 2, gy, 33) < 0.045 && (gx & 3) !== 3) col = C.liqLight;
        if (d >= 3 && H(gx, gy, 34) < 0.004) col = C.foam;
        P.set(ox + x, oy + y, col);
      }
    }
  }

  // ---------------- sprites de objetos del escenario ----------------

  const propCache = new Map();          // "bioma/tipo/variante" -> canvas

  function propSprite(bi, type, variant = 0) {
    const B = palOf(bi);
    // Cristal y árbol muerto no tienen siluetas: una sola pintura por bioma.
    if (type === 'tree' && B.prop !== 'tree' && B.prop !== 'mewcrystal') variant = 0;
    const k = (B === BIOMES[bi] ? '' : 'x') + bi + '/' + type + '/' + variant;
    let cv = propCache.get(k);
    if (!cv) {
      // Biomas de evento (vale, tundra, Natal): props do atlas. null = atlas ainda carregando (pinta sem guardar); false = falhou/sem arte (pintado em código, guardado).
      const AM = B.atlas && G[B.atlas];
      if (AM) {
        cv = AM.prop(type, variant, B);
        if (cv) { propCache.set(k, cv); return cv; }
        if (cv === null) return PAINT[type](B, variant);   // pendente: não guarda
      }
      cv = PAINT[type](B, variant); propCache.set(k, cv);
    }
    return cv;
  }

  function disc(P, cx, cy, r, colFn) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r) { const c = colFn(x, y, d / r); if (c != null) P.set(x, y, c); }
      }
  }

  function outline(P, col) {
    // Contorno de 1 px alrededor de todo lo opaco.
    const marks = [];
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      if (P.get(x, y) >>> 24) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
        const xx = x + a, yy = y + b;
        return xx >= 0 && yy >= 0 && xx < P.w && yy < P.h && (P.get(xx, yy) >>> 24);
      });
      if (near) marks.push([x, y]);
    }
    for (const [x, y] of marks) P.set(x, y, col);
  }

  /** Luz de copa: más claro arriba-izquierda, con un poco de ruido. */
  function leafShade(L, x, y, cx, cy, r, seed) {
    const lit = ((x - cx) * -0.6 + (y - cy) * -0.8) / Math.max(r, 0.01);
    let idx = lit > 0.45 ? 3 : lit > 0.05 ? 2 : lit > -0.45 ? 1 : 0;
    if (H(x, y, seed) < 0.12 && idx > 0) idx--;
    return L[idx];
  }

  /** Elipse irregular (ruido en el borde) para copas menos redondas. */
  function lumpy(P, L, cx, cy, rx, ry, seed) {
    const rmax = Math.max(rx, ry);
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry;
        const n = (H(x, y, seed) - 0.5) * 0.42 + (H(x >> 1, y >> 1, seed + 3) - 0.5) * 0.28;
        if (nx * nx + ny * ny + n <= 1)
          P.set(x, y, leafShade(L, x, y, cx - rx * 0.35, cy - ry * 0.45, rmax, seed + 7));
      }
    }
  }

  /** Tronco con raíz de 2 px a cada lado. */
  function trunk(P, Tr, x0, x1, y0, y1) {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++)
        P.set(x, y, Tr[x === x0 || x === x1 ? 0 : 1]);
    P.set(x0 - 1, y1, Tr[0]); P.set(x1 + 1, y1, Tr[0]);
    P.set(x0 - 2, y1, Tr[0]); P.set(x1 + 2, y1, Tr[0]);
  }

  /** Capa triangular dentada (pino). */
  function pineLayer(P, L, cx, top, bot, half, seed) {
    const hgt = Math.max(bot - top, 1);
    for (let y = top; y <= bot; y++) {
      const t = (y - top) / hgt;
      let hw = Math.round(half * (0.18 + 0.82 * t));
      if (H(y, cx, seed) < 0.22) hw++;
      if (H(y, cx, seed + 1) < 0.12) hw = Math.max(1, hw - 1);
      for (let x = cx - hw; x <= cx + hw; x++) {
        const edge = x === cx - hw || x === cx + hw || y === top;
        P.set(x, y, edge ? L[t < 0.55 ? 0 : 1] : leafShade(L, x, y, cx - 2, top + 1, half, seed));
      }
    }
  }

  const PAINT = {
    // 6 siluetas (variant 0..5): bolas, pino, roble, bifurcada, baja, torcida.
    tree(B, variant = 0) {
      if (B.prop === 'crystal') return PAINT.crystal(B);
      if (B.prop === 'mewcrystal') return G.MewFX ? G.MewFX.crystalProp(variant) : PAINT.crystal(B);
      if (B.prop === 'dead') return PAINT.deadtree(B);
      const L = B.leaf.map(h => pack(h)), Tr = B.trunk.map(h => pack(h));
      const edge = pack('#14200f');
      const shape = variant % 6;
      let P;
      if (shape === 0) {
        P = Pix(30, 40);
        for (let y = 26; y < 38; y++) for (let x = 13; x < 18; x++) P.set(x, y, Tr[x === 13 || x === 17 ? 0 : 1]);
        P.set(12, 37, Tr[0]); P.set(18, 37, Tr[0]); P.set(11, 38, Tr[0]); P.set(19, 38, Tr[0]);
        for (const [bx, by, br] of [[15, 20, 10], [9, 16, 7], [21, 16, 7], [15, 10, 8], [10, 23, 6], [20, 23, 6]]) {
          disc(P, bx, by, br, (x, y) => leafShade(L, x, y, bx, by, br, 41));
        }
      } else if (shape === 1) {
        P = Pix(30, 44);
        trunk(P, Tr, 13, 16, 32, 42);
        pineLayer(P, L, 14, 22, 34, 11, 11);
        pineLayer(P, L, 14, 13, 25, 9, 12);
        pineLayer(P, L, 14, 5, 16, 7, 13);
        pineLayer(P, L, 14, 1, 8, 4, 14);
      } else if (shape === 2) {
        P = Pix(38, 40);
        trunk(P, Tr, 16, 21, 26, 37);
        P.set(15, 37, Tr[0]); P.set(22, 37, Tr[0]); P.set(14, 38, Tr[0]); P.set(23, 38, Tr[0]);
        lumpy(P, L, 19, 18, 14, 11, 21); lumpy(P, L, 11, 20, 8, 7, 22); lumpy(P, L, 28, 19, 8, 7, 23);
        lumpy(P, L, 16, 10, 7, 6, 24); lumpy(P, L, 24, 11, 6, 5, 25);
        for (const [x, y] of [[6, 24], [7, 25], [31, 24], [32, 23], [8, 26], [30, 26]])
          P.set(x, y, L[H(x, y, 8) < 0.5 ? 1 : 2]);
      } else if (shape === 3) {
        P = Pix(36, 44);
        for (let y = 28; y < 42; y++) for (let x = 16; x < 20; x++) P.set(x, y, Tr[x === 16 || x === 19 ? 0 : 1]);
        P.set(15, 41, Tr[0]); P.set(20, 41, Tr[0]); P.set(14, 42, Tr[0]); P.set(21, 42, Tr[0]);
        for (const [x, y] of [[15, 27], [14, 26], [13, 25], [12, 24], [11, 23]]) {
          P.set(x, y, Tr[0]); P.set(x, y + 1, Tr[1]);
        }
        for (const [x, y] of [[20, 26], [21, 25], [22, 24], [23, 23], [24, 22]]) {
          P.set(x, y, Tr[1]); P.set(x, y + 1, Tr[0]);
        }
        lumpy(P, L, 11, 16, 9, 8, 41); lumpy(P, L, 10, 10, 6, 5, 42);
        lumpy(P, L, 25, 14, 9, 8, 43); lumpy(P, L, 27, 8, 6, 5, 44);
      } else if (shape === 4) {
        P = Pix(36, 32);
        trunk(P, Tr, 16, 20, 22, 29);
        lumpy(P, L, 18, 16, 15, 10, 51); lumpy(P, L, 8, 18, 7, 6, 52); lumpy(P, L, 28, 17, 7, 6, 53);
        lumpy(P, L, 14, 9, 6, 5, 54); lumpy(P, L, 22, 8, 6, 5, 55);
      } else {
        P = Pix(34, 42);
        for (let y = 24; y < 40; y++) {
          const x0 = 18 - Math.floor((y - 24) * 3 / 16);
          for (let x = x0; x < x0 + 4; x++) P.set(x, y, Tr[x === x0 || x === x0 + 3 ? 0 : 1]);
        }
        P.set(14, 39, Tr[0]); P.set(20, 39, Tr[0]); P.set(13, 40, Tr[0]); P.set(21, 40, Tr[0]);
        lumpy(P, L, 20, 16, 11, 10, 61); lumpy(P, L, 12, 14, 7, 7, 62);
        lumpy(P, L, 26, 12, 6, 6, 63); lumpy(P, L, 18, 8, 6, 5, 64);
      }
      outline(P, edge);
      return P.canvas();
    },

    crystal(B) {
      const P = Pix(26, 40);
      const L = B.leaf.map(h => pack(h)), D = B.trunk.map(h => pack(h));
      const spires = [[13, 2, 5, 38], [7, 14, 4, 38], [19, 12, 4, 38]];
      for (const [cx, top, half, bot] of spires) {
        for (let y = top; y <= bot; y++) {
          const t = Math.min(1, (y - top) / 8);
          const hw = Math.round(half * t);
          for (let x = cx - hw; x <= cx + hw; x++) {
            const side = x < cx ? (x === cx - hw ? 3 : 2) : x === cx ? 1 : 0;
            P.set(x, y, side >= 2 ? L[side] : y > bot - 4 ? D[1] : L[side]);
          }
        }
      }
      outline(P, D[0]);
      return P.canvas();
    },

    deadtree(B) {
      const P = Pix(28, 40);
      const Tr = B.trunk.map(h => pack(h)), L = B.leaf.map(h => pack(h));
      for (let y = 12; y < 38; y++) for (let x = 12; x < 16; x++) P.set(x, y, Tr[x < 14 ? 0 : 1]);
      const branch = (x0, y0, dx, len) => {
        for (let i = 0; i < len; i++) { P.set(x0 + dx * i, y0 - i, L[1]); P.set(x0 + dx * i, y0 - i + 1, L[0]); }
      };
      branch(12, 20, -1, 9); branch(15, 17, 1, 10); branch(13, 13, -1, 7); branch(14, 12, 1, 6);
      outline(P, pack('#0f0b09'));
      return P.canvas();
    },

    rock(B, variant) {
      const P = Pix(22, 17);
      const R = B.rock.map(h => pack(h));
      const shine = pack('#ffffff');
      // Peñasco achatado: elipse más ancha que alta, base plana.
      for (let y = 2; y <= 15; y++) for (let x = 1; x <= 20; x++) {
        const nx = (x - 10.5) / 9.5, ny = (y - 9.5) / 7;
        const d = nx * nx + ny * ny + (H(x, y, 61) - 0.5) * 0.08;
        if (d > 1) continue;
        const lit = -nx * 0.55 - ny * 0.85 + (H(x, y, 62) - 0.5) * 0.25;
        let c = R[lit > 0.4 ? 2 : lit > -0.15 ? 1 : 0];
        if (y >= 14) c = R[0];
        P.set(x, y, c);
      }
      // Brillo y textura.
      [[6, 5], [7, 5], [6, 6], [8, 4]].forEach(([x, y]) => P.set(x, y, shine));
      [[13, 8], [14, 9], [9, 11], [16, 11], [11, 7]].forEach(([x, y]) => P.set(x, y, R[0]));
      // Grietas en la variante dañada.
      if (variant === 1) {
        const dark = pack('#1b1d22');
        [[9, 4], [10, 5], [10, 6], [11, 7], [10, 8], [12, 8], [13, 9], [8, 9], [7, 10]].forEach(([x, y]) => P.set(x, y, dark));
      }
      outline(P, pack('#17191d'));
      return P.canvas();
    },

    grass(B, variant) {
      // Matojo de hojas en abanico: cada hoja es una curva que se inclina
      // hacia fuera, con la base oscura y la punta clara. La variante 1 es el
      // fotograma "mecido por el viento".
      const P = Pix(20, 17);
      const Gc = B.grass.map(h => pack(h));
      const dark = pack(B.speck);
      const sway = variant === 1 ? 1.2 : 0;
      const blades = 11;
      // Primero las de atrás (más oscuras), luego las de delante.
      for (let pass = 0; pass < 2; pass++) {
        for (let b = pass; b < blades; b += 2) {
          const t = b / (blades - 1);                     // 0 izquierda .. 1 derecha
          const x0 = 3 + t * 13 + (H(b, 7, 52) - 0.5) * 2;
          const hgt = 8 + Math.floor(H(b, 3, 51) * 6) + (Math.abs(t - 0.5) < 0.25 ? 3 : 0);
          const lean = (t - 0.5) * 7 + sway * (0.6 + H(b, 1, 53));
          for (let i = 0; i <= hgt; i++) {
            const k = i / hgt;
            const x = Math.round(x0 + lean * k * k);
            const y = 16 - i;
            let c = k > 0.78 ? Gc[2] : k > 0.25 ? Gc[1] : Gc[0];
            if (pass === 0 && k <= 0.78) c = Gc[0];
            P.set(x, y, c);
            if (i < hgt * 0.45) P.set(x + 1, y, k < 0.15 ? dark : Gc[0]);
          }
        }
      }
      outline(P, pack('#0e1d0c'));
      return P.canvas();
    },

    // ---------- objetos interactivos ----------

    /** Altar de poder. variante = efecto*2 + (usado ? 1 : 0). */
    altar(B, variant) {
      const P = Pix(18, 27);
      const R = B.rock.map(h => pack(h));
      const eff = variant >> 1, used = variant & 1;
      const ORB = [['#ff5f6d', '#c23a4b', '#ffd3d8'], ['#5fd4ff', '#2a8fd0', '#d8f6ff'],
                   ['#ff8ad8', '#b03d84', '#ffe0f4'], ['#ffd23f', '#c08a10', '#fff3b0']][eff];
      const O = (used ? ['#6b7380', '#4a505c', '#9aa2ae'] : ORB).map(h => pack(h));
      // Escalones, columna y losa.
      for (let y = 21; y <= 25; y++) for (let x = 1; x <= 16; x++) P.set(x, y, R[y === 21 ? 2 : y >= 24 ? 0 : 1]);
      for (let y = 12; y <= 20; y++) for (let x = 5; x <= 12; x++) P.set(x, y, R[x === 5 ? 2 : x >= 11 ? 0 : 1]);
      for (let y = 10; y <= 11; y++) for (let x = 3; x <= 14; x++) P.set(x, y, R[y === 10 ? 2 : 1]);
      // Runas de su color en la columna.
      [[7, 14], [8, 15], [10, 14], [9, 17], [7, 18], [10, 18]].forEach(([x, y]) => P.set(x, y, O[1]));
      // Orbe.
      disc(P, 8.5, 5.5, 4.2, (x, y, d) => {
        const lit = (8.5 - x) * 0.5 + (5.5 - y) * 0.7;
        return lit > 1.6 ? O[2] : d > 0.75 ? O[1] : O[0];
      });
      outline(P, pack('#120e1a'));
      return P.canvas();
    },

    /** Manantial curativo. variante 1 = agotado. */
    spring(B, variant) {
      const P = Pix(34, 16);
      const R = B.rock.map(h => pack(h));
      const W = (variant ? ['#2f5f68', '#3a6f7a', '#4f8a92'] : ['#2ba8b8', '#5fe8d8', '#b8fff4']).map(h => pack(h));
      for (let y = 0; y < 16; y++) for (let x = 0; x < 34; x++) {
        const nx = (x - 16.5) / 16.5, ny = (y - 8) / 7.5;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        if (d > 0.62) { P.set(x, y, R[(H(x, y, 71) < 0.5 ? 1 : 0) + (ny < -0.2 ? 1 : 0)]); continue; }
        const wave = Math.sin(x * 0.7 + y * 1.3) > 0.6;
        P.set(x, y, d < 0.18 ? W[2] : wave ? W[2] : d < 0.4 ? W[1] : W[0]);
      }
      if (!variant) [[10, 6], [11, 5], [22, 9], [23, 8], [16, 11]].forEach(([x, y]) => P.set(x, y, pack('#ffffff')));
      outline(P, pack('#14161c'));
      return P.canvas();
    },

    /** Cofre grande con candado. */
    bigchest() {
      const P = Pix(24, 20);
      const wood = pack('#6b3a1e'), woodL = pack('#8e5329'), woodD = pack('#432210');
      const iron = pack('#9aa6b5'), ironD = pack('#5d6773'), gold = pack('#f2c443'), goldD = pack('#b5832a');
      for (let y = 2; y < 19; y++) for (let x = 1; x < 23; x++) {
        let c = y < 8 ? woodL : wood;
        if (y === 8 || y === 9) c = ironD;
        if (x === 1 || x === 22 || y === 18) c = woodD;
        if (x === 5 || x === 6 || x === 17 || x === 18) c = (x === 5 || x === 17) ? iron : ironD;
        if (y === 2 && x > 1 && x < 22) c = iron;
        P.set(x, y, c);
      }
      // Candado.
      for (let x = 10; x <= 13; x++) { P.set(x, 5, iron); }
      P.set(9, 6, iron); P.set(14, 6, iron); P.set(9, 7, iron); P.set(14, 7, iron);
      for (let y = 8; y <= 13; y++) for (let x = 8; x <= 15; x++) P.set(x, y, (x + y) % 4 ? gold : goldD);
      P.set(11, 10, woodD); P.set(12, 10, woodD); P.set(11, 11, woodD); P.set(11, 12, woodD);
      outline(P, pack('#1e0f06'));
      return P.canvas();
    },

    /** Trampa de Mundo Misterioso. variante: 0 veneno · 1 pegajosa · 2 explosiva. */
    trap(B, variant) {
      const P = Pix(14, 14);
      const COL = [['#b45ec4', '#e6a3f0'], ['#8bd94a', '#d2ff9a'], ['#ff7b3d', '#ffd08a']][variant];
      const c = pack(COL[0]), l = pack(COL[1]);
      const base = pack('#2a2238'), baseL = pack('#3b3150');
      for (let y = 1; y < 13; y++) for (let x = 1; x < 13; x++) {
        const edge = x === 1 || y === 1 || x === 12 || y === 12;
        P.set(x, y, edge ? c : (x + y) % 2 ? base : baseL);
      }
      const sym = [
        // veneno: calavera de puntos
        [[5, 4], [6, 4], [7, 4], [8, 4], [4, 5], [9, 5], [4, 6], [6, 6], [7, 6], [9, 6], [5, 7], [8, 7], [5, 8], [6, 8], [7, 8], [8, 8], [5, 9], [8, 9]],
        // pegajosa: gotas
        [[4, 4], [4, 5], [3, 6], [5, 6], [4, 7], [8, 5], [8, 6], [7, 7], [9, 7], [8, 8], [6, 9], [5, 10], [7, 10], [6, 11]],
        // explosiva: mina
        [[6, 3], [7, 3], [5, 4], [8, 4], [4, 5], [9, 5], [4, 6], [6, 6], [7, 6], [9, 6], [4, 7], [6, 7], [7, 7], [9, 7], [4, 8], [9, 8], [5, 9], [8, 9], [6, 10], [7, 10]]
      ][variant];
      for (const [x, y] of sym) P.set(x, y, l);
      outline(P, pack('#0c0812'));
      return P.canvas();
    },

    /** Grieta hacia la arena del legendario. variante = fotograma 0..3. */
    rift(B, variant) {
      const P = Pix(30, 46);
      const glow = pack('#7b3cff'), mid = pack('#b48aff'), core = pack('#140a26'), white = pack('#f2e6ff');
      for (let y = 2; y < 44; y++) {
        const t = (y - 2) / 42;
        const w = Math.sin(t * Math.PI) * 9 + 1;
        const off = Math.round(Math.sin(t * 9 + variant * 1.6) * 2.2 + (H(y, variant, 91) - 0.5) * 2);
        for (let x = -Math.ceil(w) - 2; x <= Math.ceil(w) + 2; x++) {
          const ax = Math.abs(x) / w;
          const px = 15 + x + off;
          if (ax <= 0.45) P.set(px, y, core);
          else if (ax <= 0.75) P.set(px, y, H(px, y, 92 + variant) < 0.15 ? white : mid);
          else if (ax <= 1.15 || H(px, y, 93 + variant) < 0.3) P.set(px, y, glow);
        }
      }
      // Chispas en el centro.
      for (let i = 0; i < 6; i++) P.set(13 + Math.floor(H(i, variant, 94) * 5), 8 + Math.floor(H(i, variant, 95) * 30), white);
      return P.canvas();
    },

    chest() {
      const P = Pix(16, 14);
      const gold = pack('#f2c443'), goldD = pack('#b5832a'), wood = pack('#8a4f2a'), woodD = pack('#5e3418');
      const lid = pack('#c4662e');
      for (let y = 2; y < 13; y++) for (let x = 1; x < 15; x++) {
        let c = y < 6 ? lid : wood;
        if (y === 6) c = goldD;
        if (x === 1 || x === 14) c = woodD;
        if ((x === 4 || x === 11) && y > 1) c = y < 6 ? gold : goldD;
        if (y === 12) c = woodD;
        P.set(x, y, c);
      }
      for (let x = 6; x < 10; x++) for (let y = 5; y < 9; y++) P.set(x, y, (x + y) % 3 ? gold : goldD);
      outline(P, pack('#2a160a'));
      return P.canvas();
    }
  };

  function clearProps() { propCache.clear(); }

  return { T, BIOMES, MOON, TUNDRA, NORMAL, ARENA, ARENA_THEMES, ARENA_TYPES, paintChunk, propSprite, clearProps, pal: palOf, pack,
           /** Índice de bioma de la arena de un tipo. */
           arenaBiome: type => ARENA + Math.max(0, ARENA_TYPES.indexOf(type)) };
})();
