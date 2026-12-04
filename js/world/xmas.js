/* ============ xmas.js — mundo natalino (evento de Natal, G.Season 'natal') ============
 * Com `G.Season.is('natal')` TODAS as runs normais ganham o mundo de Natal; a run do evento
 * semanal (G.WeekEvent: vale da lua, tundra) e as arenas (grieta, chefes de região, juízo,
 * invasão) ficam como sempre. Sem o tema (Season id null) nada aqui roda e o mundo é o de sempre.
 *
 * Como entra no jogo (ganchos mínimos):
 *   tiles.js  G.Tiles.pal(bi): durante o Natal os biomas normais trocam de PALETA (neve) mas
 *             mantêm índice, nome e tipo de líquido (lava continua queimando e laranja). Os 3
 *             primeiros têm paleta própria (bosque nevado, gruta de gelo, vulcão com neve);
 *             os biomas seguintes do ciclo usam a do índice % 3 com as cores de líquido originais.
 *             `atlas: 'Xmas'` liga os props do atlas (prop), o bake extra do chão (paint) e as
 *             estampas (stamp), igual ao vale/tundra.
 *   world.js  placeProps → G.Xmas.place(): a vila natalina em volta do spawn (UMA composição) e
 *             vinhetas pequenas espalhadas; drawProp → G.Xmas.drawProp() para o tipo 'xmas'.
 *   game.js   warm dos chunks do spawn e G.Xmas.draw() (ambiente) depois do clima.
 *
 * Atlas: assets/cenario/natal.png (tools/make_natal_atlas.py). Sem atlas os props comuns saem
 * pintados em código com a paleta (tiles.js) e os enfeites com um desenho simples (fallback()).
 *
 * Composição do spawn (tiles; o jogador nasce em 0,0): praça de pedra com o pinheiro gigante
 * enfeitado no centro (presentes ao pé), rua leste-oeste na frente de 4 casinhas de janelas
 * acesas (vermelha/pedra alternadas, simétricas), pinheiros enfeitados espiando entre os
 * telhados, postes com guirlanda marcando praça e rua, avenida para o sul com dois portais
 * de bengalas, bonecos de neve no quintal (quebra de simetria: trenó só a leste).
 *
 * Custo: chão/estampas só no bake do chunk; props = drawImage do atlas; ambiente (fx ≥ 1) =
 * 1 vinheta fria pré-renderizada + até ~14 brilhos quentes ('lighter') + 2 camadas de neve
 * (fx 2: 44 + 18 fillRect; fx 1: metade). Medido (2026-12-04, desktop): bake do chunk 2,3 ms
 * contra 1,9 ms sem o tema (+0,4; vila +0,6); G.Xmas.draw mediana 0,0 ms / p95 0,1 ms de CPU
 * (G.Perf 'xmas'). Preview e benchmark: tools/cenario-natal-preview.html.
 */
G.Xmas = (() => {
  const SRC = 'assets/cenario/natal.png';
  // x, y, w, h no atlas — igual a tools/make_natal_atlas.py
  const A = {
    pine: [0, 1, 2, 3].map(i => [i * 30, 0, 30, 40]),
    deco: [[120, 0, 30, 44], [150, 0, 30, 44]],
    snowman: [[180, 0, 18, 26], [198, 0, 18, 26]],
    cane: [[216, 0, 12, 34], [228, 0, 12, 34]],
    lamp: [[240, 0, 12, 40]],
    rock: [[0, 44, 22, 17], [22, 44, 22, 17]],
    holly: [[44, 44, 20, 17], [64, 44, 20, 17]],
    stamp: [0, 1, 2, 3].map(i => [84 + i * 8, 44, 8, 8]),
    gift: [[120, 44, 16, 16], [136, 44, 16, 16]],
    pile: [[152, 44, 24, 16]],
    sled: [[176, 44, 30, 18]],
    giant: [[0, 64, 60, 92], [60, 64, 60, 92]],
    house: [[120, 64, 52, 50], [172, 64, 52, 50]]
  };

  let atlas = null, state = 0;           // 0 carregando · 1 pronto · -1 falhou
  const cut = new Map();

  function load() {
    if (state !== 0 || atlas) return;
    state = 0.5;
    try {
      const im = new Image();
      im.onload = () => { atlas = im; state = 1; };
      im.onerror = () => { state = -1; };
      im.src = SRC;
    } catch (e) { state = -1; }
  }
  // Só baixa com o tema ligado (fora do Natal, nem o PNG). season.js carrega depois deste arquivo.
  const tryLoad = () => { if (G.Season && G.Season.is && G.Season.is('natal')) load(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryLoad); else setTimeout(tryLoad, 0);

  function on() {
    const S = G.Season;
    if (!S || !S.is || !S.is('natal')) return false;
    if (state === 0) load();
    const W = G.WeekEvent;
    return !(W && W.running());
  }

  // ---------------- paletas (biomas normais durante o Natal) ----------------
  const XB = [
    { // 0 · bosque nevado sob a lua: chão azul-médio (gemas ciano e golpes claros saltam), paredes de neve
      floor: ['#6c80a3', '#7286a9', '#667a9c'], dirt: ['#7d91b4', '#788caf', '#8296b9'],
      speck: '#5a6d90', light: '#aebfdc', flowers: ['#ffffff', '#e8414f', '#ffd86a'],
      wallTop: ['#c8d5ea', '#d0dcee', '#bfcde4'], wallLight: '#f2f7ff', wallEdge: '#18223c',
      wallFace: ['#4f5b78', '#47526e'], wallFaceDark: '#2c3450',
      liq: '#3f72a8', liqDeep: '#315f93', foam: '#dcefff', shore: '#4d5f82',
      prop: 'tree', leaf: ['#123528', '#1d4f38', '#2c6c4a', '#e8f2ff'], trunk: ['#3a2620', '#5c3b2a'],
      rock: ['#66748e', '#8a98b0', '#e6eefa'], grass: ['#185a36', '#2a8048', '#5aa868'], holly: true },
    { // 1 · gruta de gelo: lilás-gelo, placas de gelo azul, cristais gelados
      floor: ['#66709f', '#6c76a6', '#606a98'], dirt: ['#6f8fc0', '#6a8aba', '#7596c6'],
      speck: '#525b88', light: '#a8b4e4', flowers: ['#ffffff', '#9fe8ff', '#e8b8ff'],
      wallTop: ['#c8d2f2', '#d2dbf6', '#bcc6ea'], wallLight: '#f4f6ff', wallEdge: '#1a1836',
      wallFace: ['#5c62a6', '#53599a'], wallFaceDark: '#363a78',
      liq: '#2f93b0', liqDeep: '#257a96', foam: '#d4fbff', shore: '#4a5288',
      prop: 'crystal', leaf: ['#6fb4e0', '#a8e0ff', '#d8f4ff', '#ffffff'], trunk: ['#3e4a8a', '#5262a8'],
      rock: ['#6a74a4', '#8c96c4', '#e0e6ff'], grass: ['#3e6aa0', '#6a9ad0', '#c0e0ff'] },
    { // 2 · vulcão com neve: cinza-lilás quente, cinza escura, lava continua lava; árvores secas nevadas
      floor: ['#77707e', '#7d7684', '#716a78'], dirt: ['#5c5258', '#564c52', '#62585e'],
      speck: '#5a5260', light: '#aaa4b6', flowers: ['#ffffff', '#ff8d3d', '#ffd86a'],
      wallTop: ['#d4d6e2', '#dee0ea', '#c8cad8'], wallLight: '#ffffff', wallEdge: '#141012',
      wallFace: ['#3c3436', '#342d2f'], wallFaceDark: '#1e1a1b',
      liq: '#e45a1f', liqDeep: '#b9401a', foam: '#ffd46a', shore: '#4a3c3a',
      prop: 'dead', leaf: ['#2e2624', '#eef4ff', '#c8d4ea', '#ffffff'], trunk: ['#2e2624', '#4a3c38'],
      rock: ['#5a5460', '#7a7482', '#e6eefa'], grass: ['#6b5a4a', '#94806a', '#e0e6f0'] }
  ];
  const bcache = new Map();

  /** Paleta natalina do bioma `bi`, ou null quando ele fica como sempre (evento, arena ativa). */
  function biome(bi) {
    const T = G.Tiles;
    if (bi === T.MOON || bi === T.TUNDRA) return null;
    const ar = G.World && G.World.arena;
    if (ar && bi === T.arenaBiome(ar.type)) return null;
    let b = bcache.get(bi);
    if (!b) {
      const O = T.BIOMES[bi];
      if (!O) return null;
      // região natalina pelo caráter do bioma original: lava → vulcão, cristal → gruta, resto → bosque
      const X = bi < T.NORMAL ? XB[bi] : O.liquid === 'lava' ? XB[2] : (O.prop === 'crystal' || O.prop === 'mewcrystal') ? XB[1] : XB[0];
      b = Object.assign({}, X, { name: O.name, liquid: O.liquid, atlas: 'Xmas' });
      if (bi >= T.NORMAL) { b.liq = O.liq; b.liqDeep = O.liqDeep; b.foam = O.foam; }   // perigo com a cor de sempre
      bcache.set(bi, b);
    }
    return b;
  }
  /** O mundo natalino está na tela agora (bioma atual trocado). */
  function active() { return on() && !!(G.World && biome(G.World.biome)); }

  // ---------------- atlas ----------------
  function crop(r) {
    const cv = document.createElement('canvas');
    cv.width = r[2]; cv.height = r[3];
    cv.getContext('2d').drawImage(atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    return cv;
  }
  function piece(name, v) {
    const r = A[name][v % A[name].length];
    const k = name + v;
    let cv = cut.get(k);
    if (!cv) { cv = crop(r); cut.set(k, cv); }
    return cv;
  }

  /** Sprite de prop comum (tiles.js): canvas · null (carregando) · false (pintar em código). */
  function prop(type, variant, B) {
    if (state === 0) load();
    if (state !== 1 && state !== -1) return null;
    if (state < 0) return false;
    if (type === 'tree') return B && B.prop === 'tree' ? piece('pine', variant % 4) : false;
    if (type === 'rock') return piece('rock', variant ? 1 : 0);
    if (type === 'grass') return B && B.holly ? piece('holly', variant ? 1 : 0) : false;
    return false;                          // baú, altar, manancial, armadilha: como sempre
  }

  const H = (x, y, s) => G.U.hash(x, y, s);

  // ---------------- a vila (spawn) ----------------
  // k: tipo · v: variante · x,y: tile da base · ox: deslocamento em px de mundo · c: colisores extra [dx,dy]
  const KIND = {
    giant:   { r: 15, solid: true, c: [[-1, 0], [1, 0], [0, -1]], shadow: 30 },
    house:   { r: 16, solid: true, c: [[-1, 0], [1, 0], [-1, -1], [0, -1], [1, -1]] },
    deco:    { r: 13, solid: true, shadow: 14 },
    pine:    { r: 13, solid: true, shadow: 14 },
    snowman: { r: 10, solid: true, shadow: 11 },
    lamp:    { r: 7, solid: true, shadow: 7 },
    cane:    { r: 6, solid: false, shadow: 5 },
    gift:    { r: 8, solid: false, shadow: 9 },
    pile:    { r: 10, solid: false, shadow: 12 },
    sled:    { r: 12, solid: false, shadow: 16 },
    npc:     { r: 10, solid: true }                       // Stantler (só na Run de Natal; ver drawNpc)
  };
  const VILLAGE = [
    { k: 'giant', x: 0, y: -3 },
    { k: 'house', v: 1, x: -12, y: -5 }, { k: 'house', v: 0, x: -7, y: -5 },
    { k: 'house', v: 0, x: 7, y: -5 }, { k: 'house', v: 1, x: 12, y: -5 },
    { k: 'deco', v: 0, x: -9, y: -7, ox: -16 }, { k: 'deco', v: 1, x: 9, y: -7, ox: 16 },
    { k: 'pine', v: 1, x: -16, y: -8 }, { k: 'pine', v: 3, x: 16, y: -7 }, { k: 'pine', v: 2, x: -4, y: -9 },
    { k: 'lamp', x: -3, y: 0 }, { k: 'lamp', x: 3, y: 0 },
    { k: 'lamp', x: -10, y: -2 }, { k: 'lamp', x: 10, y: -2 },
    { k: 'cane', v: 0, x: -2, y: 3 }, { k: 'cane', v: 1, x: 2, y: 3 },
    { k: 'cane', v: 0, x: -2, y: 7 }, { k: 'cane', v: 1, x: 2, y: 7 },
    { k: 'snowman', v: 0, x: -6, y: 2 }, { k: 'pile', x: -5, y: 2, ox: 10 },
    { k: 'snowman', v: 1, x: 6, y: 3 }, { k: 'sled', x: 9, y: 2 }, { k: 'gift', v: 1, x: 7, y: 3, ox: 6 },
    { k: 'gift', v: 0, x: -14, y: -3 }, { k: 'gift', v: 1, x: 14, y: -3, ox: -4 },
    // Stantler, o ajudante do Papai Noel: na praça, à direita do pinheiro, de frente para a rua
    // (entre o tronco e o poste leste; o jogador nasce a ~90 px). Só entra no mundo na Run de Natal.
    { k: 'npc', x: 2, y: -2 }
  ];
  // Pisos (px de ARTE, 16 por tile): praça oval em volta do pinheiro, rua L-O, avenida para o sul.
  const PLAZA = { x: 8, y: -36, rx: 74, ry: 54 };
  const STREET = { x0: -238, x1: 254, y0: -63, y1: -37 };
  const AVENUE = { x0: -12, x1: 28, y0: 14, y1: 172 };
  const VB = { x0: -260, x1: 276, y0: -100, y1: 180 };      // caixa da vila (arte)

  const inV = (tx, ty) => tx >= -18 && tx <= 18 && ty >= -11 && ty <= 11;

  /** Tiles que a vila reserva (sem árvore/capim/baú comuns): chão pintado e pegada ±1 dos enfeites. */
  let reserved = null;
  function reserve() {
    reserved = new Set();
    const add = (x, y) => reserved.add(x + ',' + y);
    // pegada ±1 e a altura do sprite (pinheiro gigante e casas cobrem bem mais que a base)
    const EXT = { giant: [3, 8], house: [2, 4], deco: [1, 3], pine: [1, 3], lamp: [1, 2] };
    for (const o of VILLAGE) {
      const [ex, up] = EXT[o.k] || [2, 2];
      for (let b = -up; b <= 1; b++) for (let a = -ex - 1; a <= ex + 1; a++) add(o.x + a, o.y + b);
    }
    for (let ty = -11; ty <= 11; ty++) for (let tx = -18; tx <= 18; tx++) {
      const gx = tx * 16 + 8, gy = ty * 16 + 8;
      if (ground(gx, gy, true)) add(tx, ty);
    }
  }

  // ruído suave (bordas orgânicas do fim da avenida)
  function vn(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
    const a = H(xi, yi, 1410), b = H(xi + 1, yi, 1410), c = H(xi, yi + 1, 1410), d = H(xi + 1, yi + 1, 1410);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }

  /** Tipo de piso da vila num px de arte: 0 nada · 1 caminho · 2 praça (pedra) · 3 borda da praça. */
  function ground(gx, gy, loose) {
    const px = (gx - PLAZA.x) / PLAZA.rx, py = (gy - PLAZA.y) / PLAZA.ry;
    const d = px * px + py * py;
    const m = loose ? 0.2 : 0;
    if (d < 0.9) return 2;
    if (d < 1.0 + m) return 3;
    const wob = loose ? 6 : (vn(gx / 5 + 40, gy / 6) - 0.5) * 5;
    if (gx > STREET.x0 + wob * 3 && gx < STREET.x1 - wob * 3 && gy > STREET.y0 + wob && gy < STREET.y1 - wob) return 1;
    const wa = loose ? 6 : (vn(gx / 6, gy / 5) - 0.5) * 5;
    const fade = (gy - AVENUE.y0) / (AVENUE.y1 - AVENUE.y0);
    if (gy > AVENUE.y0 && gy < AVENUE.y1 && gx > AVENUE.x0 - wa && gx < AVENUE.x1 + wa &&
        (loose || fade < 0.55 || vn(gx / 9, gy / 7) > (fade - 0.55) * 2.4)) return 1;
    return 0;
  }

  // ---------------- vinhetas espalhadas (grupos pequenos) ----------------
  const CELL = 13;
  // cada grupo: lista de [tipo, variante, dx, dy, ox]
  const GROUPS = [
    [['snowman', 0, 0, 0, 0], ['gift', 0, 1, 0, 6], ['gift', 1, -1, 1, 4]],            // boneco e presentes
    [['deco', 0, 0, 0, 0], ['pile', 0, 1, 1, -6], ['gift', 1, -1, 1, 6]],              // pinheiro enfeitado
    [['lamp', 0, 0, 0, 0], ['cane', 1, 1, 0, -6], ['snowman', 1, -1, 1, 0]],           // poste, bengala e boneco
    [['cane', 0, -1, 0, 8], ['cane', 1, 1, 0, -8], ['pile', 0, 0, 0, 0]],              // portal de bengalas
    [['sled', 0, 0, 0, 0], ['pine', 0, -2, -1, 0], ['gift', 0, 2, 0, -8]],             // trenó perto do pinheiro
    [['deco', 1, 0, 0, 0], ['snowman', 0, 2, 1, 0], ['lamp', 0, -2, 1, 0]]             // pracinha
  ];
  /** Grupo da célula (gx, gy): { ax, ay, g } ou null. Determinista pela semente da run. */
  function groupAt(gx, gy, seed) {
    const cx = gx * CELL + CELL / 2, cy = gy * CELL + CELL / 2;
    if (Math.abs(cx) < 26 && Math.abs(cy) < 20) return null;           // longe da vila
    if (H(gx, gy, seed + 1201) > 0.34) return null;
    const ax = gx * CELL + 3 + Math.floor(H(gx, gy, seed + 1202) * (CELL - 6));
    const ay = gy * CELL + 3 + Math.floor(H(gx, gy, seed + 1203) * (CELL - 6));
    return { ax, ay, g: GROUPS[Math.floor(H(gx, gy, seed + 1204) * GROUPS.length)] };
  }

  /** O tile está tomado pela vila ou por uma vinheta (sem props comuns). */
  function taken(tx, ty, seed) {
    if (inV(tx, ty)) { if (!reserved) reserve(); if (reserved.has(tx + ',' + ty)) return true; }
    const g = groupAt(Math.floor(tx / CELL), Math.floor(ty / CELL), seed);
    return !!(g && Math.abs(tx - g.ax) <= 3 && ty - g.ay >= -2 && ty - g.ay <= 2);
  }

  /** Um enfeite cabe: o tile da base, os colisores e a margem são chão aberto. */
  function fits(o, open) {
    const K = KIND[o.k];
    const m = o.k === 'house' || o.k === 'giant' ? 1 : 0;
    const ext = o.k === 'house' || o.k === 'giant' ? 2 : 0;
    for (let b = -1 - ext; b <= m; b++) for (let a = -1 - m; a <= 1 + m; a++) if (!open(o.x + a, o.y + b)) return false;
    return !!K;
  }

  /**
   * Props de Natal do chunk (cx, cy). `open(tx,ty)` = chão fora de arena. Devolve entradas
   * { k, v, tx, ty, ox, r, solid, hidden } — os colisores extra vêm como `hidden`.
   */
  function place(cx, cy, N, seed, open) {
    const out = [];
    const inC = (tx, ty) => Math.floor(tx / N) === cx && Math.floor(ty / N) === cy;
    const put = (o) => {
      if (!fits(o, open)) return;
      const K = KIND[o.k];
      if (inC(o.x, o.y)) out.push({ k: o.k, v: o.v || 0, tx: o.x, ty: o.y, ox: o.ox || 0, r: K.r, solid: K.solid, hidden: false });
      if (K.c) for (const [dx, dy] of K.c) {
        const tx = o.x + dx, ty = o.y + dy;
        if (inC(tx, ty)) out.push({ k: o.k, v: 0, tx, ty, ox: 0, r: K.r, solid: true, hidden: true });
      }
    };
    // vila: só os chunks que a tocam
    if (cx * N <= 18 && cx * N + N > -18 && cy * N <= 11 && cy * N + N > -11) {
      for (const o of VILLAGE) if (o.k !== 'npc' || npcOn()) put(o);
    }
    // vinhetas: células que tocam o chunk
    const g0x = Math.floor((cx * N - 3) / CELL), g1x = Math.floor((cx * N + N + 3) / CELL);
    const g0y = Math.floor((cy * N - 3) / CELL), g1y = Math.floor((cy * N + N + 3) / CELL);
    for (let gy = g0y; gy <= g1y; gy++) for (let gx = g0x; gx <= g1x; gx++) {
      const g = groupAt(gx, gy, seed);
      if (!g) continue;
      // o grupo inteiro precisa caber (ou ninguém aparece): checa todos antes
      let ok = true;
      for (let b = -2; b <= 2 && ok; b++) for (let a = -3; a <= 3; a++) if (!open(g.ax + a, g.ay + b)) { ok = false; break; }
      if (!ok) continue;
      for (const [k, v, dx, dy, ox] of g.g) {
        const tx = g.ax + dx, ty = g.ay + dy;
        if (!inC(tx, ty)) continue;
        const K = KIND[k];
        out.push({ k, v, tx, ty, ox, r: K.r, solid: K.solid, hidden: false });
      }
    }
    return out;
  }

  // ---------------- chão: bake extra (praça, caminhos, poças de gelo, neve acumulada) ----------------
  let PK = null;
  function packs() {
    if (PK) return PK;
    const p = G.Tiles.pack;
    const L = a => a.map(h => p(h));
    PK = {
      stone: L(['#4b5573', '#515b7a', '#576282']), stoneHi: p('#6c789a'), mortar: p('#7f8fb0'), snow: L(['#a9bad6', '#c3d2ea', '#dce7f6']),
      rim: p('#363f5a'), rimHi: p('#5d6a8c'),
      path: L(['#58698e', '#54658a', '#5d6f94']), track: p('#4c5e82'), berm: p('#93a7c8'), bermHi: p('#b6c7e2'),
      ice: L(['#3d5f94', '#5d8cc4', '#6c9bd0', '#a9cdf0']), iceRim: p('#33476e'),
      drift: L(['#a9bad6', '#c6d4ea'])
    };
    return PK;
  }

  function paint(P, tx0, ty0, n, at, seed) {
    const C = packs();
    const T = 16, gx0 = tx0 * T, gy0 = ty0 * T, W = n * T;
    // 1) neve acumulada ao pé das paredes (acúmulo leve)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const tx = tx0 + i, ty = ty0 + j;
      if (at(tx, ty) !== 'floor' || at(tx, ty - 1) !== 'wall') continue;
      for (let x = 0; x < T; x++) {
        const gx = tx * T + x;
        const dh = 1 + Math.floor(H(gx >> 2, ty, seed + 1311) * 3) + (H(gx >> 1, ty, seed + 1312) < 0.3 ? 1 : 0);
        for (let y = 1; y <= dh; y++) P.set(i * T + x, j * T + y, y === 1 ? C.drift[1] : C.drift[0]);
      }
    }
    // 2) poças de gelo (só fora da vila, em chão cercado de chão, inteiras dentro do chunk)
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const tx = tx0 + i, ty = ty0 + j;
      if (H(tx, ty, seed + 1301) > 0.011) continue;
      if (inV(tx, ty) || taken(tx, ty, seed)) continue;
      let ok = true;
      for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) if (at(tx + a, ty + b) !== 'floor') { ok = false; break; }
      if (!ok) continue;
      const h = H(tx, ty, seed + 1302);
      const rx = 9 + h * 7, ry = 5 + h * 3, cx = i * T + 8, cy = j * T + 9;
      for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        const dd = nx * nx + ny * ny + (H(x + gx0, y + gy0, 1304) - 0.5) * 0.12;
        if (dd > 1.08) continue;
        let c;
        if (dd > 0.86) c = ny > 0.1 ? C.iceRim : C.ice[0];
        else {
          const lit = -nx * 0.5 - ny * 0.8;
          c = lit > 0.35 ? C.ice[2] : C.ice[1];
          const s = (x - cx) + (y - cy) * 1.6;                     // reflexo diagonal
          if (dd < 0.6 && (Math.abs(s + rx * 0.25) < 0.8 || Math.abs(s + rx * 0.25 - 3) < 0.5)) c = C.ice[3];
        }
        P.set(x, y, c);
      }
    }
    // 3) vila: praça de pedra com neve nas juntas, rua e avenida de neve batida com rastros de trenó
    if (gx0 + W < VB.x0 || gx0 > VB.x1 || gy0 + W < VB.y0 || gy0 > VB.y1) return;
    for (let y = 0; y < W; y++) {
      const gy = gy0 + y;
      if (gy < VB.y0 || gy > VB.y1) continue;
      for (let x = 0; x < W; x++) {
        const gx = gx0 + x;
        if (gx < VB.x0 || gx > VB.x1) continue;
        const kd = ground(gx, gy, false);
        if (!kd) {
          if (!ground(gx, gy, true)) continue;
          // berma de neve na borda do caminho (1 px claro do lado de fora)
          if (ground(gx, gy - 1, false) === 1 || ground(gx, gy + 1, false) === 1 || ground(gx - 1, gy, false) === 1 || ground(gx + 1, gy, false) === 1) {
            if (at(Math.floor(gx / T), Math.floor(gy / T)) === 'floor') P.set(x, y, ground(gx, gy + 1, false) === 1 ? C.bermHi : C.berm);
          }
          continue;
        }
        if (at(Math.floor(gx / T), Math.floor(gy / T)) !== 'floor') continue;
        let c;
        if (kd === 3) c = gy < PLAZA.y - PLAZA.ry * 0.3 ? C.rimHi : C.rim;
        else if (kd === 2) {
          // pedras em fiadas de 5 px, juntas desencontradas
          const row = Math.floor((gy + 400) / 5), off = (row & 1) * 4;
          const col = Math.floor((gx + 400 + off) / 8);
          const ly = (gy + 400) % 5, lx = (gx + 400 + off) % 8;
          if (ly === 0 || lx === 0) c = C.mortar;
          else {
            c = C.stone[Math.floor(H(col, row, 1405) * 3)];
            if (ly === 1 && lx === 1) c = C.stoneHi;
          }
          // montinhos de neve sobre a praça (orgânicos, mais nas bordas)
          const px = (gx - PLAZA.x) / PLAZA.rx, py = (gy - PLAZA.y) / PLAZA.ry;
          const sn = H(gx >> 3, gy >> 3, 1406) * 0.55 + H(gx >> 1, gy >> 1, 1407) * 0.2 + (px * px + py * py) * 0.4;
          if (sn > 0.93) c = C.snow[sn > 1.02 ? 2 : sn > 0.97 ? 1 : 0];
        } else {
          c = C.path[Math.floor(H(gx >> 2, gy >> 1, 1408) * 3)];
          // rastros de trenó: dois sulcos paralelos na rua e na avenida
          if (gy > STREET.y0 - 4 && gy < STREET.y1 + 4) { if (gy === -54 || gy === -46) c = C.track; }
          else if (gx === 4 || gx === 12) c = C.track;
          if (H(gx, gy, 1409) < 0.012) c = C.snow[0];
        }
        P.set(x, y, c);
      }
    }
  }

  /** Estampas do atlas no bake: geada, pegadas, raminho de azevinho, rachadura (fora da vila). */
  function stamp(cv, tx0, ty0, n, at, seed) {
    if (state !== 1) return;
    const ctx = cv.getContext('2d');
    const T = G.Tiles.T;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const tx = tx0 + i, ty = ty0 + j;
      if (H(tx, ty, seed + 911) < 0.962) continue;
      if (inV(tx, ty)) { if (!reserved) reserve(); if (reserved.has(tx + ',' + ty)) continue; }
      if (at(tx, ty) !== 'floor' || at(tx + 1, ty) !== 'floor' || at(tx - 1, ty) !== 'floor' ||
          at(tx, ty + 1) !== 'floor' || at(tx, ty - 1) !== 'floor') continue;
      const h = H(tx, ty, seed + 912);
      const r = A.stamp[h < 0.45 ? 0 : h < 0.72 ? 1 : h < 0.88 ? 2 : 3];
      ctx.drawImage(atlas, r[0], r[1], r[2], r[3], i * T + 4, j * T + 4, r[2], r[3]);
    }
  }

  // ---------------- desenho dos enfeites ----------------
  // luzes (px de arte dentro do sprite, raio em px de mundo, cor): coletadas no drawProp, desenhadas no ambiente
  const LIGHT = {
    house: [[12.5, 40, 30, 0], [39.5, 40, 30, 0], [25.5, 42, 18, 0]],
    lamp: [[5.5, 8, 44, 0]],
    giant: [[30, 5, 46, 1], [30, 50, 72, 2]],
    deco: [[15, 3, 22, 1], [15, 26, 30, 2]]
  };
  const lights = [];
  let lightT = -1;

  const fb = new Map();
  /** Desenho simples quando o atlas falhou (rede): formas chapadas com o mesmo contorno. */
  function fallback(k, v) {
    const key = k + v;
    let cv = fb.get(key);
    if (cv) return cv;
    const S = {
      giant: [60, 92], house: [52, 50], deco: [30, 44], pine: [30, 40], snowman: [18, 26],
      lamp: [12, 40], cane: [12, 34], gift: [16, 16], pile: [24, 16], sled: [30, 18]
    }[k] || [16, 16];
    cv = document.createElement('canvas'); cv.width = S[0]; cv.height = S[1];
    const c = cv.getContext('2d');
    const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const tri = (col, cx, top, bot, hw) => { for (let y = top; y <= bot; y++) R(col, Math.round(cx - hw * (y - top) / (bot - top)), y, Math.max(1, Math.round(hw * 2 * (y - top) / (bot - top))), 1); };
    if (k === 'giant' || k === 'deco' || k === 'pine') {
      const w = S[0], h = S[1];
      R('#5c3b2a', w / 2 - 2, h - 10, 4, 8);
      tri('#1d4f38', w / 2, 2, h - 9, w / 2 - 2); tri('#2c6c4a', w / 2, 2, Math.round(h * 0.55), w / 4);
      if (k !== 'pine') { R('#ffd24a', w / 2 - 1, 0, 3, 3); for (let i = 0; i < 8; i++) R(['#ff4a5a', '#5ad0ff', '#ffd34a'][i % 3], w / 2 - 6 + (i * 7) % 12, 10 + i * (h - 24) / 8, 2, 2); }
    } else if (k === 'house') {
      R(v ? '#66749a' : '#7e4a30', 4, 29, 44, 19); R('#d8e4f4', 4, 6, 44, 24); R('#ffdc8a', 9, 36, 7, 7); R('#ffdc8a', 36, 36, 7, 7); R('#5e3424', 22, 36, 8, 12);
    } else if (k === 'snowman') {
      R('#eef5ff', 4, 14, 11, 11); R('#eef5ff', 5, 8, 8, 7); R('#eef5ff', 6, 3, 6, 6); R('#e3404e', 5, 9, 8, 2);
    } else if (k === 'lamp') {
      R('#2c3242', 5, 10, 2, 30); R('#ffdc8a', 3, 3, 6, 7);
    } else if (k === 'cane') {
      for (let y = 4; y < 32; y += 4) { R('#e3404e', 3, y, 3, 2); R('#ffffff', 3, y + 2, 3, 2); } R('#e3404e', 3, 2, 6, 3);
    } else {
      R(k === 'sled' ? '#b01e2e' : v ? '#1c6a3a' : '#b01e2e', 1, 4, S[0] - 2, S[1] - 5); R('#f6c840', Math.floor(S[0] / 2) - 1, 4, 2, S[1] - 5);
    }
    fb.set(key, cv);
    return cv;
  }

  function sprite(p, t) {
    const k = p.xk;
    const blink = (k === 'giant' || k === 'deco') ? (Math.floor(t * 1.6 + p.wiggle) & 1) : p.kind;
    if (state !== 1) return fallback(k, p.kind);
    return piece(k, blink);
  }

  function drawProp(ctx, p, t) {
    if (p.hidden) return;
    if (!active()) return;                 // arena do lado: enfeites só no mundo natalino
    if (p.xk === 'npc') { drawNpc(ctx, p, t); return; }
    const P = G.Sprites.PX;
    const K = KIND[p.xk];
    const img = sprite(p, t);
    const w = img.width * P, h = img.height * P;
    const x = Math.round(p.x + p.ox - w / 2), y = Math.round(p.y - h + 2);
    if (K && K.shadow) {
      ctx.fillStyle = 'rgba(10,18,40,.32)';
      ctx.beginPath(); ctx.ellipse(p.x + p.ox, p.y, K.shadow * 1.2, K.shadow * 0.4, 0, 0, 6.2832); ctx.fill();
    }
    // casas e pinheiro gigante ficam translúcidos quando o jogador passa por trás
    let a = 1;
    if (p.xk === 'house' || p.xk === 'giant') {
      const pl = G.Game && G.Game.player;
      if (pl && pl.y < p.y - 6 && pl.y > y + 10 && pl.x > x + 6 && pl.x < x + w - 6) a = 0.5;
    }
    if (a < 1) ctx.globalAlpha = a;
    ctx.drawImage(img, x, y, w, h);
    if (a < 1) ctx.globalAlpha = 1;
    const L = LIGHT[p.xk];
    if (L) {
      if (t !== lightT) { lightT = t; lights.length = 0; }
      if (lights.length < 24 * 5) for (const l of L) lights.push(x + (l[0] + 0.5) * P, y + (l[1] + 0.5) * P, l[2], l[3], p.wiggle);
    }
  }

  // ---------------- Stantler, o ajudante do Papai Noel (Run de Natal: G.XmasRun) ----------------
  // Recebe as 5 luzes da árvore (G.XmasRun.update entrega a NPC_R px de npcPos()). Desenho: sprite Idle
  // de verdade (assets/pokemon/234), cachecol vermelho com sino dourado pintado por cima em px de arte,
  // guirlanda de 5 lâmpadas no chão em volta (acesas = luzes em mãos) e, com as 5, um balão com presente.
  const NPC_DEX = 234;
  const npcOn = () => !!(G.XmasRun && G.XmasRun.running());
  /** Posição de Stantler em px de mundo (os pés): tile da entrada 'npc' da VILLAGE. */
  function npcPos() {
    const T = (G.World && G.World.TS) || 32;
    const o = VILLAGE.find(v => v.k === 'npc');
    return { x: o.x * T + T / 2, y: o.y * T + T - 4 };
  }
  // Pescoço no Idle (px de arte do fotograma, ancla 19.5/27.5): [x, y, largura] por direção 0..7.
  // Fotograma 0 = cabeça erguida; os outros (1..13) = cabeça baixa a pastar.
  const NECK0 = [[19, 20, 9], [22, 19, 6], [23, 18, 5], [22, 16, 5], [19, 15, 5], [17, 16, 5], [16, 18, 5], [17, 19, 6]];
  const NECK1 = [[19, 25, 9], [23, 20, 6], [24, 19, 5], [23, 17, 5], [19, 14, 5], [16, 17, 5], [15, 19, 5], [16, 20, 6]];
  // Balão com presente (px de arte, 15×16): sobre Stantler quando tens as 5 luzes, e na seta do HUD.
  const BUB = [
    '..kkkkkkkkkkk..',
    '.kwwwwwwwwwwwk.',
    'kwwwwkkwkkwwwwk',
    'kwwwkyykyykwwwk',
    'kwwwwkkYkkwwwwk',
    'kwwkkkkYkkkkwwk',
    'kwwkrrrYrrrkwwk',
    'kwwkYYYYYYYkwwk',
    'kwwkrrrYrrrkwwk',
    'kwwkdddYdddkwwk',
    'kwwkkkkkkkkkwwk',
    'kcwwwwwwwwwwwck',
    '.kcccccwccccck.',
    '..kkkkkwkkkkk..',
    '......kwk......',
    '.......k.......'
  ];
  const BUB_PAL = { k: '#081226', w: '#f4fbff', c: '#b9cde6', r: '#e5343c', d: '#9a1424', Y: '#ffd23f', y: '#ffc42e' };
  let bubCv = null, npcAnim = null, npcLast = 0;
  /** Balão do presente (canvas 15×16, px de arte). */
  function giftBubble() {
    if (bubCv) return bubCv;
    bubCv = document.createElement('canvas'); bubCv.width = 15; bubCv.height = 16;
    const c = bubCv.getContext('2d');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 15; x++) {
      const k = BUB[y][x];
      if (k === '.') continue;
      c.fillStyle = BUB_PAL[k]; c.fillRect(x, y, 1, 1);
    }
    return bubCv;
  }
  const BULB = ['#ff4a5a', '#3fd27a', '#ffd23f', '#5ad0ff', '#ff8ad0'];
  const RING_X = 34, RING_Y = 12;
  function pushLight(x, y, r, col, w, t) {
    if (t !== lightT) { lightT = t; lights.length = 0; }
    if (lights.length < 24 * 5) lights.push(x, y, r, col, w);
  }
  /** Guirlanda no chão: metade de trás (back) antes do sprite, a da frente depois. */
  function drawRing(ctx, x, y, n, ready, now, back, t) {
    const cy = y + 2;
    // festão de pinheiro: fio contínuo de 2 px, com pontas mais claras alternadas
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * 6.2832, s = Math.sin(a);
      if ((s < 0) !== back) continue;
      const px = Math.round((x + Math.cos(a) * RING_X) / 2) * 2, py = Math.round((cy + s * RING_Y) / 2) * 2;
      ctx.fillStyle = '#0d2a18'; ctx.fillRect(px - 1, py, 2, 2);
      ctx.fillStyle = i % 3 ? '#1d5a34' : '#3f9a5a'; ctx.fillRect(px - 1, py - 2, 2, 2);
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + i * 1.2566, s = Math.sin(a);
      if ((s < 0) !== back) continue;
      const bx = Math.round(x + Math.cos(a) * RING_X), by = Math.round(cy + s * RING_Y);
      const on = i < n;
      const chase = ready && ((Math.floor(now * 5) + i) % 5 === 0);
      ctx.fillStyle = '#081226';
      ctx.fillRect(bx - 4, by - 7, 8, 6); ctx.fillRect(bx - 3, by - 1, 6, 2);
      ctx.fillStyle = '#2c3242'; ctx.fillRect(bx - 2, by - 9, 4, 2);
      ctx.fillStyle = on ? (chase ? '#ffffff' : BULB[i]) : '#3a4566';
      ctx.fillRect(bx - 3, by - 7, 6, 6); ctx.fillRect(bx - 2, by - 1, 4, 1);
      ctx.fillStyle = on ? '#fff6d2' : '#5d6a8c';
      ctx.fillRect(bx - 2, by - 6, 2, 2);
      if (on) pushLight(bx, by - 4, chase ? 22 : 15, 1, i, t);
    }
  }
  function drawNpc(ctx, p, t) {
    const XR = G.XmasRun;
    if (!XR || !XR.running() || (G.RegionBoss && G.RegionBoss.active)) return;
    const st = XR.state();
    const x = Math.round(p.x + p.ox), y = Math.round(p.y);
    const now = performance.now() / 1000;
    const quiet = !!(G.Settings && G.Settings.get && G.Settings.get('calm'));
    if (!npcAnim) { npcAnim = new G.Sprites.Animator(NPC_DEX, 1, false); npcAnim.loop('Idle'); }
    // Stantler fica PARADO: sempre o fotograma 0 do Idle de frente (sem animar nem girar para o jogador).
    npcLast = t;
    const dir = 0;
    npcAnim.dir = dir;
    const n = Math.min(st.lit | 0, st.goal | 0), ready = !!st.ready;
    // sombra
    ctx.fillStyle = 'rgba(10,18,40,.32)';
    ctx.beginPath(); ctx.ellipse(x, y, 18, 6, 0, 0, 6.2832); ctx.fill();
    drawRing(ctx, x, y, n, ready, now, true, t);
    npcAnim.draw(ctx, x, y);
    // cachecol e sino (px de arte por cima do sprite; mesmo arredondamento do Animator)
    const m = G.Sprites.animMeta(NPC_DEX, 'Idle', false, '');
    if (m && npcAnim.cur === 'Idle') {
      const P = G.Sprites.PX;
      const ox = Math.round(x - m.ax * P), oy = Math.round(y - m.ay * P);
      const R = (col, i, j, w, h) => { ctx.fillStyle = col; ctx.fillRect(ox + i * P, oy + j * P, w * P, h * P); };
      const [nx, ny, nw] = (npcAnim.frame ? NECK1 : NECK0)[dir];
      const x0 = nx - (nw >> 1);
      R('#4a0a12', x0 - 1, ny, 1, 2); R('#4a0a12', x0 + nw, ny, 1, 2);
      R('#e5343c', x0, ny, nw, 1); R('#9a1424', x0, ny + 1, nw, 1);
      R('#ff9a9a', x0 + 1, ny, 1, 1);
      // ponta do cachecol para trás nas vistas de lado
      if (dir === 2 || dir === 1 || dir === 3) { R('#e5343c', x0 - 2, ny + 1, 2, 1); R('#9a1424', x0 - 2, ny + 2, 1, 2); }
      if (dir === 6 || dir === 7 || dir === 5) { R('#e5343c', x0 + nw, ny + 1, 2, 1); R('#9a1424', x0 + nw + 1, ny + 2, 1, 2); }
      // sino na frente (vistas de frente e de lado); balança quando tens as luzes
      if (dir !== 3 && dir !== 4 && dir !== 5) {
        const sw = ready && !quiet ? (Math.sin(now * 14) > 0 ? 1 : 0) : 0;
        const bx = nx + (dir === 1 || dir === 2 ? 1 : dir === 6 || dir === 7 ? -1 : 0) + sw;
        // contorno escuro (azul-noite) para destacar do pelo dourado
        R('#081226', bx - 2, ny + 2, 5, 3);
        R('#ffd23f', bx - 1, ny + 2, 3, 1); R('#d9800f', bx - 1, ny + 3, 3, 1);
        R('#fff6d2', bx - 1, ny + 2, 1, 1);
        R('#081226', bx, ny + 5, 1, 1);
      }
    }
    drawRing(ctx, x, y, n, ready, now, false, t);
    // com as 5 luzes: balão com presente, pulsando, e um brilho quente
    if (ready) {
      pushLight(x, y - 30, 46, 0, 0, t);
      const bob = quiet ? 0 : Math.round(Math.sin(now * 4) * 2);
      const P = G.Sprites.PX, bw = 15 * P, bh = 16 * P;
      const bx = x - bw / 2, by = y - 57 - bh + bob;
      const pulse = quiet ? 0.5 : 0.5 + 0.5 * Math.sin(now * 5);
      if (!glows) glows = [makeGlow('#ffb04a'), makeGlow('#ffe27a'), makeGlow('#ff7a8a')];
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + 0.35 * pulse;
      const gr = 26 + 6 * pulse;
      ctx.drawImage(glows[1], x - gr, by + bh * 0.4 - gr, gr * 2, gr * 2);
      ctx.restore();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(giftBubble(), Math.round(bx), Math.round(by), bw, bh);
      // brilhinhos em volta do balão
      if (!quiet) {
        ctx.fillStyle = '#fff6d2';
        for (let i = 0; i < 3; i++) {
          const a = now * 2.2 + i * 2.094, rr = 20 + 2 * Math.sin(now * 3 + i);
          const sx = Math.round(x + Math.cos(a) * rr), sy = Math.round(by + bh * 0.42 + Math.sin(a) * rr * 0.8);
          ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 6 + i * 2));
          ctx.fillRect(sx, sy - 2, 1, 5); ctx.fillRect(sx - 2, sy, 5, 1);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------------- ambiente: vinheta fria, luzes quentes, neve em 2 camadas (fx ≥ 1) ----------------
  let vig = null, glows = null;
  function makeVig() {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 36;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 18, 8, 32, 18, 40);
    g.addColorStop(0, 'rgba(24,44,104,0)');
    g.addColorStop(0.55, 'rgba(24,44,104,0.06)');
    g.addColorStop(1, 'rgba(20,36,92,0.34)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 36);
    return cv;
  }
  function makeGlow(col) {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, col + 'ff'); g.addColorStop(0.35, col + '80'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    return cv;
  }
  const FAR = 44, NEAR = 18;
  // Run de Navidad (G.XmasRun): con la Nevasca entran copos extra (BLZ) y todo cae más rápido y en diagonal.
  const BLZ = 70;
  let flakes = null, blizVig = null;
  function initFlakes() {
    flakes = [];
    for (let i = 0; i < FAR + NEAR + BLZ; i++) {
      const near = i >= FAR && i < FAR + NEAR || (i >= FAR + NEAR && i % 3 === 0);
      flakes.push({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28,
        v: near ? 0.16 + Math.random() * 0.08 : 0.05 + Math.random() * 0.03, near });
    }
  }
  let clock = 0;

  function makeBlizVig() {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 36;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 18, 10, 32, 18, 38);
    g.addColorStop(0, 'rgba(220,236,255,0)');
    g.addColorStop(0.6, 'rgba(206,226,250,0.18)');
    g.addColorStop(1, 'rgba(232,244,255,0.7)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 36);
    return cv;
  }

  function draw(ctx, w, h, dt) {
    // Nevasca de la Run de Navidad (0..1); -1 fuera de ella.
    const XR = G.XmasRun, bz = XR && XR.running() ? XR.snow() : -1;
    const world = active();
    if (!world && bz < 0) { lights.length = 0; return; }
    if (G.RegionBoss && G.RegionBoss.active) return;
    const fx = G.Settings ? G.Settings.fx : 2;
    if (fx < 1) { lights.length = 0; return; }
    const t0 = G.Perf && G.Perf.on() ? performance.now() : 0;
    dt = Math.min(dt || 0.016, 0.1);
    clock += dt;
    if (!vig) { vig = makeVig(); glows = [makeGlow('#ffb04a'), makeGlow('#ffe27a'), makeGlow('#ff7a8a')]; }
    if (!flakes) initFlakes();
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (world) ctx.drawImage(vig, 0, 0, w, h);
    const bl = bz > 0 ? bz : 0;
    const calm = !!(G.Settings && G.Settings.get && G.Settings.get('calm'));
    if (bl > 0.02) {   // a Nevasca fecha as bordas num branco-gelo
      if (!blizVig) blizVig = makeBlizVig();
      ctx.globalAlpha = Math.min(1, bl * (calm ? 0.6 : 0.85));
      ctx.drawImage(blizVig, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    // luzes quentes: janelas, postes, estrela e o brilho da árvore (tremulam devagar)
    const cam = G.Camera, s = cam.scale, L = cam.left() - (cam._sx || 0), Tp = cam.top() - (cam._sy || 0);
    if (lights.length) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < lights.length; i += 5) {
        const r = lights[i + 2] * s, col = lights[i + 3];
        const fl = 0.85 + 0.15 * Math.sin(clock * (col === 2 ? 3.1 : 5.3) + lights[i + 4] * 7);
        ctx.globalAlpha = (col === 2 ? 0.16 : col === 1 ? 0.42 : 0.4) * fl;
        const sx = (lights[i] - L) * s, sy = (lights[i + 1] - Tp) * s;
        ctx.drawImage(glows[col], sx - r, sy - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      lights.length = 0;
    }
    // neve: camada de trás (pequena, lenta, paralaxe 0,35) e da frente (maior, rápida, paralaxe 1,25)
    const nFar = fx >= 2 ? FAR : FAR >> 1, nNear = fx >= 2 ? NEAR : NEAR >> 1;
    // copos extra da Nevasca: entram aos poucos conforme o nível (metade com fx 1)
    const nBlz = Math.round(BLZ * bl * (fx >= 2 ? 1 : 0.5) * (calm ? 0.6 : 1));
    const spd = 1 + 1.6 * bl, wind = 0.006 + 0.05 * bl * (calm ? 0.5 : 1);
    const cx = cam.x * s, cy = cam.y * s;
    const unit = Math.max(1, Math.round(s));
    ctx.fillStyle = '#eef6ff';
    for (let i = 0; i < FAR + NEAR + nBlz; i++) {
      const f = flakes[i];
      if (i < FAR + NEAR) {
        if (!f.near && i >= nFar) continue;
        if (f.near && i - FAR >= nNear) continue;
      }
      f.y += f.v * dt * spd;
      f.x += (Math.sin(clock * 0.7 + f.p) * 0.012 - wind) * dt * (f.near ? 1.6 : 1);
      if (f.y > 1) { f.y -= 1; f.x = Math.random(); }
      if (f.x < 0) f.x += 1; else if (f.x > 1) f.x -= 1;
      const k = f.near ? 1.25 : 0.35;
      let sx = (f.x * w - cx * k) % w; if (sx < 0) sx += w;
      let sy = (f.y * h - cy * k) % h; if (sy < 0) sy += h;
      sx = Math.round(sx); sy = Math.round(sy);
      if (f.near) {
        ctx.globalAlpha = 0.8;
        ctx.fillRect(sx - unit, sy, unit * 3, unit);
        ctx.fillRect(sx, sy - unit, unit, unit * 3);
      } else {
        ctx.globalAlpha = 0.38 + 0.25 * Math.sin(clock * 1.3 + f.p * 3);
        ctx.fillRect(sx, sy, unit * 2, unit * 2);
      }
    }
    ctx.restore();
    if (t0) G.Perf.add('xmas', performance.now() - t0);
  }

  /** O spawn (vila) precisa estar pintado antes do 1º quadro, como no evento. */
  function warmSpawn() { return on(); }

  return { on, active, biome, prop, stamp, paint, place, taken, drawProp, draw, warmSpawn, load, npcPos, giftBubble,
           VILLAGE, get ready() { return state; } };
})();
