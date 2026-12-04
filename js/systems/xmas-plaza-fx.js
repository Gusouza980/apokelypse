/* ============ xmas-plaza-fx.js — Praça da Noite Feliz (arena do Delibird Gigamax, Run de Natal) ============
 * Ficha aprovada: docs/ataques/ficha-delibird-gmax.md (§1 visual, §4 arena e entrada, §6 integração).
 *
 * Composição (UMA, em tiles relativos ao centro; norte = y negativo):
 *   praça oval de pedra (centro 0,-0.5; 10,5 × 8,6) com medalhão de estrela no meio (onde o Delibird pousa);
 *   no topo da praça, o PINHEIRO GIGANTE num canteiro de pedra (base 0,-8.7; tronco = 3×2 tiles WALL),
 *   presentes ao pé; quatro POSTES com guirlanda num quadrado (±6,-5)/(±6,4) (1 tile WALL cada, luz quente no chão);
 *   avenida de neve pisada para o sul (onde o jogador chega) com dois portais de bengalas;
 *   banco de neve na borda (WALL); fora dele, a moldura: quatro casinhas acesas em arco ao norte,
 *   boneco de neve, trenó com pilha de presentes a leste (rastros dos patins chegando), pinheiros nevados
 *   em volta; além das casas, o horizonte: colinas, pinheiros em silhueta, céu e a lua.
 *   A árvore mostra as luzes que o jogador acendeu na run (G.XmasRun.state().lit, 0–5; uma saia por luz,
 *   de baixo para cima) e a estrela só brilha com a árvore completa (treeDone).
 *
 * Entrada A "A Entrega da Noite Feliz" (M, s depois do teletransporte): sinos ao longe → a câmera sobe ao
 *   céu → o Delibird cruza a lua → pousa no topo do pinheiro e a árvore acende numa onda → desce em espiral
 *   largando 6 presentes ao pé da árvore → pousa no medalhão → arremessa uma caixa no jogador → estoura
 *   (o saco pulsa vermelho: prévia do Gmax) → título → luta.
 *
 * Luta: drawField (caixas, área da bomba, faixas, grade do Gigarregalo, sinos, bolas, sombra do aplaste),
 *   aura Gigamax (3 nuvens pré-renderizadas + flocos, halo no chão, coluna da transformação), véu do G-Max.
 *
 * Desempenho: piso (praça, neve, rastros, poças de luz quente) e céu pré-renderizados (bake em passos);
 *   pinheiro em 6 variantes pré-renderizadas (uma por nº de luzes); props = drawImage do atlas do Natal;
 *   brilhos ≤ 14 pré-renderizados ('lighter'); neve e flocos = fillRect, função do relógio (sem estado);
 *   sem shadowBlur, sem filter, sem gradiente por quadro. Partículas só com Settings.fx ≥ 1.
 *
 * Contrato (region-boss.js): marks · prepare · prepareSteps · start · tick · camTarget · bars · final · stop ·
 *   setLocal · M.BACK · active · drawFloor · drawables · drawLight; kit: drawField · blockers · treeBase ·
 *   gmaxStart · gmaxMove · setFury · drawVeil. Mundo (world.js, layout 'xmas'): isWall(lx, ly).
 */
G.XmasPlazaFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const easeOut = u => { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
  const easeIn = u => { u = clamp(u, 0, 1); return u * u; };
  const sn = v => Math.round(v / PX) * PX;

  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const hex3 = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const pack = (r, g, b) => ((255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
  const u32 = h => { const c = hex3(h); return pack(c[0], c[1], c[2]); };
  const rgba = (h, a) => { const c = hex3(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const fxLvl = () => (G.Settings && G.Settings.fx != null ? G.Settings.fx : 1);
  const calm = () => !!(G.Settings && G.Settings.get && G.Settings.get('calm'));
  const tr = s => (G.T ? G.T(s) : s);

  /* ---------------- paleta (ficha §1 e §4; a do atlas do Natal) ---------------- */
  const EDGE = '#0c1424';
  const NEEDLE = ['#0f2a24', '#173f31', '#215a3f', '#2f7650'];
  const SNOWP = ['#8ea4cc', '#c6d8f0', '#eef5ff'];
  const RED = ['#6e1020', '#b01e2e', '#e3404e', '#ff8c8c'];
  const GRN = ['#103f26', '#1c6a3a', '#33a052', '#7fd88a'];
  const GOLD = ['#7a4e10', '#c48a1c', '#f6c840', '#fff0a0'];
  const BLUE = ['#1d3a78', '#2f62b8', '#5a9ae8', '#b4dcff'];
  const COAL = ['#1c1824', '#2c2636', '#3e3648', '#5a5068'];
  const TRUNK = ['#3a2620', '#5c3b2a'];
  const LIGHTS = ['#ff4a5a', '#ffd34a', '#5ad0ff', '#7dff7a', '#ff8ad8'];
  const LIGHTS_OFF = ['#4a1e2a', '#4e4226', '#1e3a4e', '#24462c', '#4a2244'];
  // neve à noite (meio-tom: os avisos brancos do kit e o contorno escuro se leem por cima)
  const SNOWN = ['#3f4e72', '#4a5a7e', '#55668b', '#607298', '#6c7fa3', '#7a8daf', '#8c9dbf', '#a3b2d0', '#c3cfe6'].map(hex3);
  const STONE = ['#383d50', '#444a5f', '#50576d', '#5b637b', '#677089'].map(hex3);
  const CURB = ['#4e5770', '#5f6984', '#717b96', '#8a94ae'].map(hex3);
  const MORTAR = hex3('#272b3b');
  const TROD = ['#55638a', '#5e6d93', '#68779c', '#7483a7'].map(hex3);
  const MED = { red: hex3('#7c2632'), red2: hex3('#9a3440'), grn: hex3('#245c44'), grn2: hex3('#2f7454'),
    gold: hex3('#a88a3e'), gold2: hex3('#c8a95a'), dark: hex3('#2a2f42') };
  const WARM = hex3('#ffc47a');
  const SKY_TOP = '#0b1430', SKY_BOT = '#1d2a56', BG = '#4a5a7e';

  /* ---------------- geometria (tiles, relativos ao centro) ---------------- */
  const HALF = 28 * 16;                 // meia-largura do piso em células (28 tiles)
  const HORIZ = -27.5;                  // acima disto (norte) é céu
  const PLZ = { y: -0.5, rx: 10.5, ry: 8.6 };
  const TREE = { x: 0, y: -8.7 };       // base do tronco (px de mundo = C + y*ts)
  const PLANTER = { y: -9.1, rx: 3.6, ry: 2.0 };
  const LAMPS = [[-6, -5], [6, -5], [-6, 4], [6, 4]];
  const TREE_WALL = [[-1, -10], [0, -10], [1, -10], [-1, -9], [0, -9], [1, -9]];
  const WALLSET = new Set();
  for (const p of TREE_WALL) WALLSET.add(p[0] * 1000 + p[1]);
  for (const p of LAMPS) WALLSET.add(p[0] * 1000 + p[1]);
  /** world.js (layout 'xmas'): o tile (lx, ly) relativo ao centro da arena é obstáculo (tronco ou poste)? */
  function isWall(lx, ly) { return WALLSET.has(lx * 1000 + ly); }

  // moldura fora do banco de neve (atlas do Natal; [tipo, variante, x, y em tiles])
  const HOUSES = [[1, -13, -21.4], [0, -5, -24.9], [1, 5, -24.9], [0, 13, -21.4]];
  const PROPS = [
    ['snowman', 0, 9.3, -23.4], ['pine', 1, 0, -26.6], ['pine', 3, -9.2, -25.6], ['pine', 0, 18.6, -18.4], ['pine', 2, -18.6, -18.6],
    ['sled', 0, 25.9, 1.6], ['pile', 0, 24.7, 3.4], ['gift', 1, 26.9, -0.4], ['gift', 0, 25.2, -1.1],
    ['cane', 0, -2.6, 10.2], ['cane', 1, 2.6, 10.2], ['cane', 0, -2.6, 15.2], ['cane', 1, 2.6, 15.2]
  ];
  // anel de pinheiros nevados (sul, oeste e leste), longe do trenó e das casas
  for (let i = 0; i < 30; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * TAU / 30, deg = (a * 180 / Math.PI + 360) % 360;
    if (deg > 205 && deg < 335) continue;                // arco norte: casas
    if (deg > 345 || deg < 18) continue;                 // leste: trenó
    if (deg > 84 && deg < 96) continue;                  // sul: a avenida chega aqui
    const r = 25.6 + hash(i, 1, 501) * 1.6;
    PROPS.push(['pine', i & 3, Math.cos(a) * r, Math.sin(a) * r]);
    if (hash(i, 2, 501) > 0.45) { const r2 = r + 2.2; PROPS.push(['pine', (i + 1) & 3, Math.cos(a + 0.06) * r2, Math.sin(a + 0.06) * r2]); }
  }
  // atlas assets/cenario/natal.png (igual a G.Xmas / tools/make_natal_atlas.py)
  const ATL = {
    pine: [[0, 0, 30, 40], [30, 0, 30, 40], [60, 0, 30, 40], [90, 0, 30, 40]],
    snowman: [[180, 0, 18, 26], [198, 0, 18, 26]], cane: [[216, 0, 12, 34], [228, 0, 12, 34]], lamp: [[240, 0, 12, 40]],
    gift: [[120, 44, 16, 16], [136, 44, 16, 16]], pile: [[152, 44, 24, 16]], sled: [[176, 44, 30, 18]],
    house: [[120, 64, 52, 50], [172, 64, 52, 50]]
  };

  /* ---------------- linha do tempo (s depois do teletransporte) ---------------- */
  const M = {
    BELLS: 0.4, PASS0: 1.0, SWOOP: 2.2, PERCH: 2.6, DROP0: 3.4, LAND: 4.6, THROW: 5.4, HIT: 5.9, POP: 6.2,
    TITLE0: 6.6, TITLE1: 8.4, BACK: 8.8, END: 9.4
  };
  const DROP_DUR = M.LAND - M.DROP0;
  const BASE_GIFTS = [[-2.3, -7.7, 0], [2.4, -7.8, 1], [-1.2, -7.1, 2], [1.2, -7.0, 0], [-3.1, -8.3, 1], [3.2, -8.2, 2]];
  const MOON = { x: 6, y: -35.7, r: 30 };            // tiles; r em células

  let ts = 32, C = null, Lt = 99, built = false, fury = 0, gmaxOn = false, vividTill = 0;
  let floor = null, sky = null, treeCv = [], starOn = null, starOff = null, gifts = null, bells = null, clouds = null;
  let glowW = null, glowWarm = null, glowGold = null, glowRed = null, glowPink = null, vigCv = null, colCv = null, noteCv = null;
  let atlas = null, atlasState = 0, anim = null, tmpCv = null, titleCache = null;
  let litN = 0, treeDone = false, litAt = -1;
  let cur = null;                         // estado do kit deste quadro (drawField → drawables/drawLight)
  let statics = [], blk = [];
  const outList = [];

  /* ================= sprites procedurais (células de PX) ================= */
  function Spr(w, h) {
    const cv = mk(w, h), c = cv.getContext('2d'), im = c.createImageData(w, h);
    return { w, h, cv, c, im, d: new Uint32Array(im.data.buffer) };
  }
  const sset = (S, x, y, col) => { x |= 0; y |= 0; if (x >= 0 && x < S.w && y >= 0 && y < S.h) S.d[y * S.w + x] = typeof col === 'number' ? col : u32(col); };
  const sget = (S, x, y) => { x |= 0; y |= 0; return (x >= 0 && x < S.w && y >= 0 && y < S.h) ? S.d[y * S.w + x] : 0; };
  function outline(S, col) {
    const e = u32(col || EDGE), add = [];
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
      if (sget(S, x, y)) continue;
      if (((sget(S, x + 1, y) || sget(S, x - 1, y) || sget(S, x, y + 1) || sget(S, x, y - 1)))) add.push(y * S.w + x);
    }
    for (const i of add) S.d[i] = e;
  }
  const put = S => { S.c.putImageData(S.im, 0, 0); return S.cv; };
  const U = {};                          // cache de cores u32
  const cu = h => U[h] || (U[h] = u32(h));

  /* ---------- o pinheiro gigante (100×150 células): saias, neve, guirlanda, bolas; luzes por saia ---------- */
  const TW = 100, TH = 150, TCX = 50, TBASE = 148;
  const TIERS = [[14, 34, 10], [26, 52, 17], [40, 71, 24], [55, 91, 31], [71, 112, 38], [89, 134, 46]];
  let bulbs = null;                       // [{x,y,g,c}] (g = grupo de luz 0..4, de baixo para cima)
  function treeBody() {
    const S = Spr(TW, TH);
    for (let y = 128; y < TBASE; y++) for (let x = TCX - 4; x < TCX + 4; x++) sset(S, x, y, TRUNK[(x === TCX - 4 || x === TCX + 3) ? 0 : 1]);
    for (let t = 0; t < TIERS.length; t++) {
      const [y0, y1, hw] = TIERS[t];
      for (let y = y0; y <= y1; y++) {
        const k = (y - y0) / Math.max(1, y1 - y0);
        const half = 1 + hw * k + (hash(y, t, 7) - 0.5) * 1.6;
        for (let x = Math.floor(TCX - half); x <= Math.floor(TCX + half); x++) {
          const dx = (x - TCX) / Math.max(1, half);
          const lit = -dx * 0.6 - k * 0.5 + (hash(x, y, 11) - 0.5) * 0.3;
          let c = NEEDLE[lit > 0.45 ? 3 : lit > 0 ? 2 : lit > -0.5 ? 1 : 0];
          const snowline = y0 + 1 + (y1 - y0) * (0.13 + 0.16 * -dx) + (hash(x, t, 21) - 0.5) * 3;
          if (y <= snowline) c = SNOWP[lit > 0.2 ? 2 : lit > -0.4 ? 1 : 0];
          sset(S, x, y, c);
        }
      }
      // pontas da saia caídas (franja recortada) com neve
      for (let x = TCX - hw + 1; x <= TCX + hw - 1; x++) {
        if (((x + t) % 4) !== 0) continue;
        sset(S, x, y1 + 1, NEEDLE[x < TCX ? 1 : 0]);
        if (hash(x, t, 31) > 0.55) sset(S, x, y1 + 1, SNOWP[0]);
      }
    }
    sset(S, TCX, TIERS[0][0] - 1, SNOWP[2]); sset(S, TCX - 1, TIERS[0][0], SNOWP[1]);
    // guirlanda dourada em zigue-zague
    for (let t = 1; t < TIERS.length; t++) {
      const [y0, y1, hw] = TIERS[t], sg = t % 2 ? 1 : -1;
      for (let x = TCX - hw; x <= TCX + hw; x++) {
        const y = Math.round(y0 + (y1 - y0) * 0.5 + (x - TCX) * 0.3 * sg);
        const c0 = sget(S, x, y);
        if (!c0 || c0 === cu(TRUNK[1])) continue;
        sset(S, x, y, x % 4 === 0 ? GOLD[3] : GOLD[2]);
        if (NEEDLE.some(n => cu(n) === sget(S, x, y + 1))) sset(S, x, y + 1, GOLD[0]);
      }
    }
    const needle = (x, y) => { const v = sget(S, x, y); return NEEDLE.some(n => cu(n) === v); };
    // bolas 3×3 (vermelho, azul, ouro), espalhadas pelas saias
    const cols = [RED, BLUE, GOLD];
    let nb = 0;
    for (let t = 1; t < TIERS.length; t++) {
      const [y0, y1, hw] = TIERS[t];
      for (let i = 0; i < 3 + t; i++) {
        const bx = Math.round(TCX + (hash(i, t, 41) - 0.5) * hw * 1.5), by = Math.round(y0 + (y1 - y0) * (0.35 + 0.5 * hash(i, t, 42)));
        if (!needle(bx + 1, by + 1) || !needle(bx, by) || !needle(bx + 2, by + 2)) continue;
        const col = cols[nb++ % 3];
        for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) sset(S, bx + dx, by + dy, col[dx + dy < 2 ? 2 : dx + dy > 2 ? 0 : 1]);
        sset(S, bx, by, col[3]); sset(S, bx + 1, by - 1, GOLD[1]);
      }
    }
    // soquetes das luzes: borda inferior de cada saia e uma fileira no meio (saias 1..5 = grupos 4..0)
    bulbs = [];
    for (let t = 1; t < TIERS.length; t++) {
      const [y0, y1, hw] = TIERS[t], g = TIERS.length - 1 - t;
      let n = 0;
      for (let x = TCX - hw + 3; x <= TCX + hw - 3; x += 4) {
        const y = y1 - 1 - (((x >> 2) & 1) ? 1 : 0);
        if (sget(S, x, y)) bulbs.push({ x, y, g, c: (n++ + t) % 5 });
      }
      for (let x = TCX - (hw >> 1); x <= TCX + (hw >> 1); x += 6) {
        const y = ((y0 + y1) >> 1) + (((x / 6) | 0) % 2 ? 2 : -2);
        if (needle(x, y)) bulbs.push({ x, y, g, c: (n++ + t * 2) % 5 });
      }
    }
    outline(S);
    return S;
  }
  /** Variante do pinheiro com `n` grupos de luz acesos (0–5); as apagadas ficam com o vidro escuro. */
  let treeBase = null;
  function treeVariant(n) {
    if (treeCv[n]) return treeCv[n];
    if (!treeBase) treeBase = treeBody();
    const S = Spr(TW, TH);
    S.d.set(treeBase.d);
    for (const b of bulbs) {
      const on = b.g < n;
      sset(S, b.x, b.y, on ? LIGHTS[b.c] : LIGHTS_OFF[b.c]);
      if (on) { sset(S, b.x, b.y - 1, '#ffffff'); }
    }
    treeCv[n] = put(S);
    return treeCv[n];
  }
  function buildStar() {
    if (starOn) return;
    const mkStar = on => {
      const S = Spr(15, 15), c = 7;
      const pts = [];
      for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
        const a = Math.atan2(y, x) + Math.PI / 2, r = Math.hypot(x, y);
        const f = Math.pow(Math.abs(Math.cos(a * 2.5)), 3);
        if (r <= 2.2 + 4.6 * f) pts.push([x, y, r]);
      }
      for (const [x, y, r] of pts) sset(S, c + x, c + y, on ? (r < 1.6 ? '#ffffff' : x + y < 0 ? GOLD[3] : GOLD[2]) : (x + y < 0 ? '#8a7a44' : '#6a5a30'));
      outline(S, on ? '#7a4e10' : EDGE);
      return put(S);
    };
    starOn = mkStar(true); starOff = mkStar(false);
  }

  /* ---------- caixas de presente 14×16: bomba (carvão, fita vermelha, pavio) · cura (verde, fita e laço dourados) · dourada ---------- */
  function giftSprite(kind) {
    const S = Spr(16, 18);
    const body = kind === 'bomb' ? COAL : kind === 'gold' ? GOLD : kind === 'red' ? RED : kind === 'blue' ? BLUE : GRN;
    const rib = kind === 'bomb' ? RED : kind === 'gold' ? RED : kind === 'cure' ? GOLD : kind === 'red' ? GOLD : ['#c6d8f0', '#eef5ff', '#ffffff', '#ffffff'];
    const x0 = 2, y0 = 6, w = 12, h = 11, top = 4;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      let c = y < y0 + top ? (y === y0 && x < x0 + w - 2 ? body[3] : body[2]) : (x < x0 + w - 3 ? body[1] : body[0]);
      if (kind === 'bomb' && y >= y0 + top && ((x + y) % 4 === 0)) c = body[2];      // xadrez fosco: "não é um presente comum"
      sset(S, x, y, c);
    }
    const rx = x0 + (w >> 1);
    for (let y = y0; y < y0 + h; y++) { sset(S, rx, y, rib[y < y0 + top ? 2 : 1]); sset(S, rx - 1, y, rib[y < y0 + top ? 3 : 2]); }
    for (let x = x0; x < x0 + w; x++) sset(S, x, y0 + (top >> 1), rib[2]);
    if (kind === 'bomb') {                                        // pavio torto (a faísca é desenhada à parte)
      sset(S, rx, y0 - 1, '#2c2636'); sset(S, rx + 1, y0 - 2, '#5a5068'); sset(S, rx + 1, y0 - 3, '#8a7a5a'); sset(S, rx + 2, y0 - 4, '#c8a060');
    } else {                                                      // laço grande
      const bw = kind === 'cure' || kind === 'gold' ? 1 : 0;
      for (const [dx, dy, k] of [[-1, -1, 2], [-2, -2, 2], [-3, -2, 1], [-3, -1, 1], [-2, -1, 1], [1, -1, 2], [2, -2, 2], [3, -2, 1], [3, -1, 1], [2, -1, 1], [0, -1, 3]]) sset(S, rx + dx, y0 + dy, rib[k]);
      if (bw) { sset(S, rx - 4, y0 - 2, rib[1]); sset(S, rx + 4, y0 - 2, rib[1]); sset(S, rx - 3, y0 - 3, rib[2]); sset(S, rx + 3, y0 - 3, rib[2]); sset(S, rx - 1, y0, rib[1]); sset(S, rx + 2, y0, rib[1]); }
    }
    if (kind === 'cure') { sset(S, x0 + 2, y0 + 6, '#ffffff'); sset(S, x0 + 1, y0 + 7, '#ffffff'); sset(S, x0 + 3, y0 + 7, '#ffffff'); sset(S, x0 + 2, y0 + 8, '#ffffff'); }   // cruz de cura
    if (kind === 'gold') { sset(S, x0 + 2, y0 + 6, '#ffffff'); sset(S, x0 + 3, y0 + 7, GOLD[3]); }
    outline(S);
    return put(S);
  }
  function buildGifts() {
    if (gifts) return;
    gifts = { bomb: giftSprite('bomb'), cure: giftSprite('cure'), gold: giftSprite('gold'), red: giftSprite('red'), blue: giftSprite('blue'), green: giftSprite('green') };
  }
  /** Sino dourado 22×24, laço da cor da nota (Mi vermelho · Sol verde · Si azul). */
  function buildBells() {
    if (bells) return;
    bells = [RED, GRN, BLUE].map(rib => {
      const S = Spr(24, 26), cx = 12;
      for (let y = 6; y <= 22; y++) {
        const k = (y - 6) / 16, hw = 3 + 6.5 * Math.pow(k, 0.7) + (y >= 20 ? 1.5 : 0);
        for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw) - 1; x++) {
          const dx = (x + 0.5 - cx) / hw;
          let c = dx < -0.45 ? GOLD[3] : dx < 0.15 ? GOLD[2] : dx < 0.6 ? GOLD[1] : GOLD[0];
          if (y >= 20) c = y === 20 ? GOLD[3] : GOLD[1];
          sset(S, x, y, c);
        }
      }
      for (let y = 23; y <= 24; y++) for (let x = cx - 2; x <= cx + 1; x++) sset(S, x, y, y === 23 ? '#7a4e10' : '#c48a1c');   // badalo
      for (const [dx, dy, k] of [[-1, 4, 2], [-2, 3, 2], [-3, 2, 1], [-3, 3, 1], [-2, 4, 1], [0, 4, 2], [1, 3, 2], [2, 2, 1], [2, 3, 1], [1, 4, 1], [-1, 5, 3], [0, 5, 2]]) sset(S, cx + dx, dy, rib[k]);
      sset(S, cx - 5, 12, '#ffffff'); sset(S, cx - 5, 13, GOLD[3]); sset(S, cx - 4, 10, '#ffffff');
      outline(S, '#3a2208');
      return put(S);
    });
    const N = Spr(7, 9);                                    // colcheia (♪)
    for (let y = 0; y < 6; y++) sset(N, 4, y, '#ffffff');
    sset(N, 5, 0, '#ffffff'); sset(N, 6, 1, '#ffffff'); sset(N, 6, 2, '#ffffff');
    for (let y = 5; y < 8; y++) for (let x = 1; x < 5; x++) if (!((x === 1 || x === 4) && (y === 5 || y === 7))) sset(N, x, y, '#ffffff');
    outline(N);
    noteCv = put(N);
  }
  /** Três nuvens Dynamax por paleta (0 rosa-vermelho · 1 vermelho-vivo · 2 carmim). */
  function buildClouds() {
    if (clouds) return;
    const PAL = [['#ff6fa8', '#ff2a5c', '#c0164a', '#7a0f3a', '#ffd0e0'], ['#ff9ac0', '#ff3a52', '#e01438', '#8a0a26', '#ffffff'], ['#ff5a7a', '#d81e46', '#9a0c30', '#4a0620', '#ffb0c4']];
    // puffs (fração de w, fração de h, raio em fração de h): base larga e achatada, cúmulos altos no meio
    const SH = [
      [48, 26, [[0.16, 0.7, 0.26], [0.34, 0.5, 0.36], [0.56, 0.4, 0.42], [0.78, 0.6, 0.3], [0.46, 0.74, 0.28], [0.68, 0.76, 0.24]]],
      [60, 32, [[0.14, 0.72, 0.24], [0.3, 0.52, 0.34], [0.5, 0.36, 0.44], [0.7, 0.48, 0.36], [0.87, 0.7, 0.24], [0.42, 0.76, 0.26], [0.62, 0.78, 0.26]]],
      [44, 24, [[0.2, 0.66, 0.3], [0.44, 0.44, 0.4], [0.68, 0.5, 0.34], [0.84, 0.72, 0.22], [0.5, 0.76, 0.26]]]
    ];
    clouds = PAL.map(P => SH.map(([w, h, list]) => {
      const S = Spr(w, h);
      const puffs = list.map(([fx, fy, fr]) => [fx * w, fy * h, fr * h]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (y > h * 0.9) continue;                                      // base reta
        let best = 9, bi = -1;
        for (let i = 0; i < puffs.length; i++) { const p = puffs[i]; const d = Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1]) / p[2]; if (d < best) { best = d; bi = i; } }
        if (best > 1) continue;
        const p = puffs[bi], ny = (y + 0.5 - p[1]) / p[2], nx = (x + 0.5 - p[0]) / p[2];
        const lit = -nx * 0.45 - ny * 0.9;                              // luz de cima-esquerda em cada bolota
        let c = lit > 0.55 ? P[4] : lit > 0.15 ? P[0] : lit > -0.35 ? P[1] : P[2];
        const fy = (y + 0.5) / h;
        if (fy > 0.68 && Math.abs((x + 0.5) / w - 0.5) < 0.3 && lit < 0.1) c = P[3];   // núcleo escuro embaixo
        sset(S, x, y, c);
      }
      outline(S, '#3a0618');
      return put(S);
    }));
  }

  /* ================= piso (bake por faixas) ================= */
  let trails = null;
  function buildTrails() {
    if (trails) return;
    // pegadas (tiles): trilhas sinuosas na neve, da borda para a praça; rastro dos patins do trenó
    const T = [];
    const path = (pts, step, kind) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step));
        const nx = -(by - ay) / L, ny = (bx - ax) / L;
        for (let k = 0; k < n; k++) {
          const u = k / n, x = lerp(ax, bx, u), y = lerp(ay, by, u);
          if (kind === 'foot') { const s = (T.length & 1) ? 0.16 : -0.16; T.push([x + nx * s, y + ny * s, 0]); }
          else { T.push([x + nx * 0.42, y + ny * 0.42, 1]); T.push([x - nx * 0.42, y - ny * 0.42, 1]); }
        }
      }
    };
    path([[-21.5, 6], [-17, 4.2], [-13.5, 5.5], [-10.4, 3.4]], 0.42, 'foot');
    path([[16.5, -14], [13.5, -10.8], [11.8, -7.6], [9.6, -5.4]], 0.42, 'foot');
    path([[-15, -15.5], [-12.5, -12.2], [-9.5, -10.6], [-7, -8.2]], 0.42, 'foot');
    path([[-6.5, 13], [-8.8, 16], [-8, 19], [-10.5, 21.6]], 0.42, 'foot');
    path([[34, -8], [30.5, -4.5], [28.2, -1.2], [26.6, 0.8]], 0.12, 'sled');
    trails = T;
  }
  function inPlaza(dx, dy) { const a = dx / PLZ.rx, b = (dy - PLZ.y) / PLZ.ry; return a * a + b * b; }
  function floorColor(x, y) {
    const dx = (x - HALF + 0.5) / 16, dy = (y - HALF + 0.5) / 16;
    if (dy < HORIZ) return 0;
    const r = Math.hypot(dx, dy), h = hash(x, y, 3);
    const n = vnoise(x * 0.035, y * 0.035, 7), drift = vnoise(x * 0.025, y * 0.09, 11);
    let col;
    // neve
    let v = 3.1 + n * 1.6 + drift * 1.3 - 0.9;
    if (r > 24.4) v -= Math.min(1.6, (r - 24.4) * 0.45);
    if (dy < HORIZ + 1.2) v += (HORIZ + 1.2 - dy) * 0.8;   // longe, no horizonte, a neve clareia
    col = SNOWN[clamp(Math.round(v), 0, 8)];
    if (h > 0.994) col = SNOWN[8];
    // avenida pisada para o sul (de onde o jogador chega)
    if (Math.abs(dx) < 2.4 && dy > 7.6 && r < 22.6) {
      const e = Math.abs(dx) > 2.05;
      col = e ? SNOWN[clamp(Math.round(5 + n), 0, 8)] : TROD[clamp(Math.round(1 + n * 2.2 + (h - 0.5)), 0, 3)];
    }
    // banco de neve na borda (WALL a partir de 22,5): crista clara, pé sombreado do lado de dentro
    if (r >= 22.15 && r < 24.7) {
      const b = (r - 22.15) / 2.55, p = Math.sin(b * Math.PI);
      const ix = -dx / r, iy = -dy / r, lit = (b < 0.5 ? (ix * -0.6 + iy * -0.8) : -(ix * -0.6 + iy * -0.8));
      const bv = 4.2 + p * 2.4 + lit * 1.4 + (n - 0.5) * 1.2;
      col = SNOWN[clamp(Math.round(bv), 0, 8)];
      if (b < 0.07) col = SNOWN[1];
    }
    // praça de pedra
    const pe = inPlaza(dx, dy);
    if (pe < 1) {
      const dust = vnoise(x * 0.03, y * 0.03, 17) * 0.8 + vnoise(x * 0.09, y * 0.09, 19) * 0.2 + (pe > 0.6 ? (pe - 0.6) * 0.6 : 0);
      if (pe > 0.86) {                                                  // meio-fio de pedras grandes, lábio de neve por fora
        const a = Math.atan2((dy - PLZ.y) / PLZ.ry, dx / PLZ.rx), seg = Math.floor((a + Math.PI) / TAU * 64);
        const joint = Math.abs(((a + Math.PI) / TAU * 64) - Math.round((a + Math.PI) / TAU * 64)) < 0.06;
        col = joint ? MORTAR : CURB[clamp(Math.round(1 + hash(seg, 1, 71) * 1.8 + (pe < 0.9 ? 1 : 0)), 0, 3)];
        if (pe > 0.965) col = SNOWN[clamp(Math.round(6 + n * 1.5), 0, 8)];
      } else {
        const row = Math.floor(y / 5), ry = ((y % 5) + 5) % 5, off = (row & 1) * 4 + Math.floor(hash(row, 0, 73) * 3);
        const cx = Math.floor((x + off) / 8), rx = ((x + off) % 8 + 8) % 8;
        const mortar = ry === 0 || rx === 0;
        if (mortar) col = dust > 0.56 ? SNOWN[dust > 0.66 ? 7 : 5] : MORTAR;
        else {
          let si = Math.round(1 + hash(cx, row, 77) * 2.6 + (ry === 1 ? 0.8 : ry === 4 ? -0.8 : 0));
          col = STONE[clamp(si, 0, 4)];
          // neve acumulada em manchas inteiras (a borda da mancha é pontilhada, o miolo é liso)
          const dd = dust + (hash(cx, row, 79) - 0.5) * 0.05;
          if (dd > 0.7 || (dd > 0.66 && ((x + y) & 1))) col = SNOWN[dd > 0.76 ? 7 : 6];
        }
        // medalhão: anel de ouro velho e estrela de 8 pontas (vermelho/verde), onde o Delibird pousa
        const rr = Math.hypot(dx, dy);
        if (rr < 3.15) {
          if (rr > 2.7) col = (Math.round(Math.atan2(dy, dx) / TAU * 40) & 1) ? MED.gold : MED.gold2;
          else if (rr > 2.55) col = MORTAR;
          else {
            const a = Math.atan2(dy, dx), f = Math.pow(Math.abs(Math.cos(a * 4)), 3);
            col = MED.dark;
            if (rr < 0.9 + 1.55 * f) {
              const sec = Math.floor((a + Math.PI / 8 + TAU) / (Math.PI / 4)) & 1, bev = Math.sin(a * 4) > 0;
              col = sec ? (bev ? MED.red2 : MED.red) : (bev ? MED.grn2 : MED.grn);
            }
            if (rr < 0.55) col = rr < 0.3 ? MED.gold2 : MED.gold;
          }
        }
      }
    }
    // canteiro do pinheiro: meio-fio de pedra e neve fofa dentro
    const pa = dx / PLANTER.rx, pb = (dy - PLANTER.y) / PLANTER.ry, pp = pa * pa + pb * pb;
    if (pp < 1) {
      if (pp > 0.7) col = pb < 0 ? SNOWN[7] : CURB[clamp(Math.round(2 + (h - 0.5) - (pp > 0.88 ? 1 : 0)), 0, 3)];
      else col = SNOWN[clamp(Math.round(6.4 + n * 1.4 - (pb > 0.2 ? 1 : 0)), 0, 8)];
    }
    // base dos postes
    for (const [lx, ly] of LAMPS) {
      const ax = Math.abs(dx - lx), ay = dy - ly;
      if (ax < 0.62 && ay > -0.55 && ay < 0.5) { col = ax > 0.48 || ay < -0.42 || ay > 0.36 ? MORTAR : (ay < -0.2 ? SNOWN[7] : CURB[1]); break; }
    }
    // luz quente dos postes e da árvore (poças fixas no chão)
    let L = 0;
    for (const [lx, ly] of LAMPS) { const d = Math.hypot(dx - lx, (dy - ly + 0.4) * 1.25); if (d < 3.2) L += Math.pow(1 - d / 3.2, 2) * 0.55; }
    { const d = Math.hypot(dx - TREE.x, (dy - TREE.y + 0.6) * 1.3); if (d < 5.5) L += Math.pow(1 - d / 5.5, 2) * 0.38; }
    for (const [, hx, hy] of HOUSES) { const d = Math.hypot(dx - hx, (dy - hy - 0.8) * 1.6); if (d < 3) L += Math.pow(1 - d / 3, 2) * 0.45; }
    if (L > 0.01) {
      L = Math.min(0.62, L) * 0.55;
      return pack(col[0] + (WARM[0] - col[0]) * L, col[1] + (WARM[1] - col[1]) * L, col[2] + (WARM[2] - col[2]) * L);
    }
    return pack(col[0], col[1], col[2]);
  }
  function floorRows(y0, y1) {
    const N = HALF * 2;
    if (!floor) {
      const cv = mk(N, N), c = cv.getContext('2d');
      const im = c.createImageData(N, N);
      floor = { cv, c, im, d: new Uint32Array(im.data.buffer), done: 0, put: false };
    }
    if (floor.put) return;
    for (let y = Math.max(y0, floor.done); y < y1; y++) for (let x = 0; x < N; x++) floor.d[y * N + x] = floorColor(x, y);
    floor.done = Math.max(floor.done, y1);
    if (floor.done >= N) {
      buildTrails();                                                    // pegadas e patins: amassam a neve (escurece 2 tons)
      const dent = (cx, cy, w, hgt) => {
        for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) {
          const o = (cy + j) * N + cx + i, v = floor.d[o];
          if (!v) continue;
          const r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255;
          floor.d[o] = pack(r * 0.8, g * 0.82, b * 0.86);
        }
      };
      for (const [tx, ty, k] of trails) {
        const cx = Math.round(tx * 16 + HALF), cy = Math.round(ty * 16 + HALF);
        if (k) dent(cx, cy, 1, 1); else { dent(cx - 1, cy - 1, 2, 3); }
      }
      floor.c.putImageData(floor.im, 0, 0); floor.put = true; floor.im = null; floor.d = null;
    }
  }

  /* ---------- céu do horizonte norte (96 × 20 tiles): degradê, estrelas, lua, colinas e pinheiros em silhueta ---------- */
  const SKY_W = 96 * 16, SKY_H = 20 * 16, SKY_X0 = -48, SKY_Y0 = HORIZ - 20;
  function buildSky() {
    if (sky) return;
    const cv = mk(SKY_W, SKY_H), c = cv.getContext('2d'), im = c.createImageData(SKY_W, SKY_H), d = new Uint32Array(im.data.buffer);
    const top = hex3(SKY_TOP), bot = hex3(SKY_BOT), haze = hex3('#2c3a6e');
    const mx = (MOON.x - SKY_X0) * 16, my = (MOON.y - SKY_Y0) * 16, mr = MOON.r;
    // colinas e pinheiros em silhueta: pré-calculados por coluna (topo da colina; topo e meia-largura do pinheiro mais alto)
    const hillY = new Float32Array(SKY_W), pineTop = new Float32Array(SKY_W).fill(1e9), pineBase = new Float32Array(SKY_W), trunkX = new Uint8Array(SKY_W);
    for (let x = 0; x < SKY_W; x++) hillY[x] = SKY_H - (10 + 9 * vnoise(x * 0.008, 3, 96) + 5 * vnoise(x * 0.03, 4, 97));
    for (let i = 0; i < 140; i++) {
      const px = hash(i, 1, 91) * SKY_W, ht = 16 + hash(i, 2, 91) * 14, hw = 4 + hash(i, 3, 91) * 4, base = SKY_H - 3 - hash(i, 4, 91) * 5;
      for (let x = Math.max(0, Math.floor(px - hw)); x <= Math.min(SKY_W - 1, Math.ceil(px + hw)); x++) {
        const yt = base - ht + Math.abs(x + 0.5 - px) / hw * ht;
        if (yt < pineTop[x]) { pineTop[x] = yt; pineBase[x] = base; }
        if (Math.abs(x + 0.5 - px) < 1) trunkX[x] = 1;
      }
    }
    for (let y = 0; y < SKY_H; y++) {
      const k = y / SKY_H;
      for (let x = 0; x < SKY_W; x++) {
        let r = lerp(top[0], bot[0], k), g = lerp(top[1], bot[1], k), b = lerp(top[2], bot[2], k);
        if (k > 0.7) { const q = (k - 0.7) / 0.3; r = lerp(r, haze[0], q); g = lerp(g, haze[1], q); b = lerp(b, haze[2], q); }
        const md = Math.hypot(x - mx, y - my);
        if (md < mr * 3.2) { const q = Math.pow(1 - md / (mr * 3.2), 2) * 0.35; r += (200 - r) * q; g += (210 - g) * q; b += (240 - b) * q; }
        // estrelas (pontuais; as que piscam vão por cima no desenho)
        const hs = hash(x, y, 93);
        if (hs > 0.9986 && k < 0.8) { const s = 150 + hash(x, y, 94) * 105; r = g = s; b = 255; }
        // lua cheia com mares
        if (md < mr) {
          const nx = (x - mx) / mr, ny = (y - my) / mr, sh = nx * 0.55 + ny * 0.35;
          let m = sh > 0.55 ? [200, 192, 160] : sh > 0.1 ? [233, 223, 192] : [255, 246, 220];
          const cr = vnoise(x * 0.12, y * 0.12, 95);
          if (cr > 0.62) m = [m[0] - 22, m[1] - 22, m[2] - 18];
          r = m[0]; g = m[1]; b = m[2];
          if (md > mr - 1) { r = 255; g = 248; b = 228; }
        }
        // colinas nevadas ao longe e pinheiros em silhueta
        const hill = hillY[x];
        if (y > hill) {
          const q = y - hill;
          const hc = q < 1.5 ? [120, 140, 186] : q < 4 ? [74, 90, 134] : [58, 72, 112];
          r = hc[0]; g = hc[1]; b = hc[2];
        }
        if (y >= pineTop[x] && y <= pineBase[x]) {
          r = 22; g = 30; b = 58;
          if (y < pineTop[x] + 1.5 && (x & 3) === 0) { r = 70; g = 86; b = 128; }   // neve na ponta
          if (trunkX[x] && y > pineBase[x] - 2) { r = 34; g = 26; b = 30; }
        }
        // transição para o piso: a última faixa é neve (encosta com o chão)
        if (y >= SKY_H - 2) { const s = SNOWN[7]; r = s[0]; g = s[1]; b = s[2]; }
        d[y * SKY_W + x] = pack(r, g, b);
      }
    }
    c.putImageData(im, 0, 0);
    sky = cv;
  }

  function buildGlows() {
    if (glowW) return;
    const glow = (col, a0) => {
      const cv = mk(64, 64), c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba(col, a0)); g.addColorStop(0.35, rgba(col, a0 * 0.45)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
      return cv;
    };
    glowW = glow('#ffffff', 0.95); glowWarm = glow('#ffb04a', 1); glowGold = glow('#ffe27a', 1); glowRed = glow('#ff2a5c', 1); glowPink = glow('#ff6fa8', 1);
    vigCv = mk(64, 36);
    const v = vigCv.getContext('2d'), vg = v.createRadialGradient(32, 18, 10, 32, 18, 40);
    vg.addColorStop(0, 'rgba(16,28,72,0)'); vg.addColorStop(0.6, 'rgba(16,28,72,0.08)'); vg.addColorStop(1, 'rgba(12,22,60,0.42)');
    v.fillStyle = vg; v.fillRect(0, 0, 64, 36);
    colCv = mk(32, 128);                                               // coluna Dynamax (vertical, apaga no alto)
    const k = colCv.getContext('2d'), cg = k.createLinearGradient(0, 0, 0, 128);
    cg.addColorStop(0, 'rgba(255,42,92,0)'); cg.addColorStop(0.5, 'rgba(255,90,140,0.55)'); cg.addColorStop(1, 'rgba(255,170,200,0.95)');
    k.fillStyle = cg; k.fillRect(0, 0, 32, 128);
    k.globalCompositeOperation = 'destination-in';
    const hg = k.createLinearGradient(0, 0, 32, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.3, 'rgba(0,0,0,1)'); hg.addColorStop(0.7, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = hg; k.fillRect(0, 0, 32, 128);
  }
  function loadAtlas() {
    if (atlasState) return;
    atlasState = 0.5;
    try {
      const im = new Image();
      im.onload = () => { atlas = im; atlasState = 1; };
      im.onerror = () => { atlasState = -1; };
      im.src = 'assets/cenario/natal.png';
    } catch (e) { atlasState = -1; }
  }

  function buildSmall() { loadAtlas(); buildGlows(); buildStar(); buildGifts(); buildBells(); buildClouds(); }
  function prepare(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    buildSmall(); buildSky(); for (let n = 0; n <= 5; n++) treeVariant(n); floorRows(0, HALF * 2);
  }
  /** Passos para o warm() do region-boss: um por quadro (o piso em seis faixas). Idempotentes. */
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    const N = HALF * 2, f = k => () => floorRows(Math.round(N * k / 6), Math.round(N * (k + 1) / 6));
    return [buildSmall, buildSky, () => { for (let n = 0; n <= 5; n++) treeVariant(n); }, f(0), f(1), f(2), f(3), f(4), f(5)];
  }

  /* ================= ciclo de vida ================= */
  function readLit(force) {
    const now = performance.now();
    if (!force && now - litAt < 500) return;
    litAt = now;
    const st = G.XmasRun && G.XmasRun.state ? G.XmasRun.state() : null;
    litN = st ? clamp((st.treeLit != null ? st.treeLit : st.lit) | 0, 0, 5) : 0;
    treeDone = !!(st && st.treeDone) || litN >= 5;
  }
  const W = (tx, ty) => ({ x: C.x + tx * ts, y: C.y + ty * ts });
  function start(center) {
    ts = G.Tiles.T * PX;
    prepare(ts);
    C = { x: center.x, y: center.y };
    Lt = 0; fury = 0; gmaxOn = false; vividTill = 0; cur = null; built = true;
    readLit(true);
    anim = new G.Sprites.Animator(225, 1);
    anim.dir = 2; anim.loop('Walk', 2);
    titleCache = null;
    // obstáculos (alud/canto): tronco e postes
    const tb = W(TREE.x, TREE.y);
    blk = [{ x: tb.x, y: tb.y - ts * 0.6, r: ts * 1.55 }];
    for (const [lx, ly] of LAMPS) { const p = W(lx, ly); blk.push({ x: p.x, y: p.y, r: 13 }); }
    // objetos fixos (ordem por y): pinheiro, postes, casas, adereços
    statics = [];
    statics.push({ x: tb.x, y: tb.y, top: TH * PX, half: TW, draw: drawTree });
    for (const [lx, ly] of LAMPS) { const p = W(lx, ly + 0.38); statics.push({ x: p.x, y: p.y, top: 84, half: 20, draw: ctx => drawAtlas(ctx, 'lamp', 0, p.x, p.y, true) }); }
    for (const [v, hx, hy] of HOUSES) { const p = W(hx, hy); statics.push({ x: p.x, y: p.y, top: 100, half: 56, draw: ctx => drawAtlas(ctx, 'house', v, p.x, p.y, false) }); }
    for (const [k, v, px, py] of PROPS) { const p = W(px, py); statics.push({ x: p.x, y: p.y, top: 80, half: 34, draw: ctx => drawAtlas(ctx, k, v, p.x, p.y, k !== 'cane') }); }
    statics.push({ x: tb.x, y: tb.y + ts * 1.4, top: 40, half: ts * 3.6, draw: drawBasePile });
  }
  function stop() { C = null; anim = null; built = false; Lt = 99; fury = 0; gmaxOn = false; cur = null; statics = []; blk = []; }
  function setLocal(L) { Lt = L; }
  function final() { Lt = 99; }
  function marks(portT) {
    const T = { TITLE: 0.8, FLASH: 3.2, PORT: portT };
    for (const k in M) T[k] = portT + M[k];
    T.DESC = 999;
    return T;
  }
  function blockers() { return blk; }
  function treeBaseFn() { return C ? { x: C.x, y: C.y + (TREE.y + 1.9) * ts } : { x: 0, y: 0 }; }
  function setFury(k, gmax) { fury = k | 0; gmaxOn = !!gmax; }
  function gmaxStart(/* e */) { vividTill = 0; }
  function gmaxMove(e, dur) { vividTill = performance.now() / 1000 + (dur || 2); }

  /* ================= intro: o voo do Delibird ================= */
  const TOP_Y = TREE.y - (TBASE - 13) * PX / 32;      // pés no topo do pinheiro (tiles)
  const P_FROM = [-20, -35.0], P_TO = [13, -34.2];
  /** Posição desenhada do Delibird da entrada: { x, y (chão), z (altura px), sky, dir, moving } ou null. */
  const dp = { x: 0, y: 0, z: 0, sky: false, ang: 0, moving: false };
  function deli(L) {
    if (L >= 99 || L < M.PASS0) return null;
    let gx, gy, z = 0, sky = false;
    if (L < M.SWOOP) {
      const u = (L - M.PASS0) / (M.SWOOP - M.PASS0);
      gx = lerp(P_FROM[0], P_TO[0], u); gy = lerp(P_FROM[1], P_TO[1], u) + Math.sin(u * TAU * 1.5) * 0.4; sky = true;
    } else if (L < M.PERCH) {
      const u = easeIn((L - M.SWOOP) / (M.PERCH - M.SWOOP)), a = [P_TO[0], P_TO[1]], b = [9, -24], c = [TREE.x, TOP_Y];
      gx = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * b[0] + u * u * c[0];
      gy = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * b[1] + u * u * c[1];
      sky = u < 0.4;
    } else if (L < M.DROP0) {
      gx = TREE.x; gy = TOP_Y + (L < M.PERCH + 0.15 ? -Math.sin((L - M.PERCH) / 0.15 * Math.PI) * 0.15 : 0);
    } else if (L < M.LAND) {
      const s = smooth((L - M.DROP0) / DROP_DUR), rad = 3.4 * (1 - s), a = -Math.PI / 2 + s * Math.PI * 3;
      const bx = lerp(TREE.x, 0, s), by = lerp(TREE.y, 0, s);
      gx = bx + Math.cos(a) * rad; gy = by + Math.sin(a) * rad * 0.8;
      const z0 = (gyAtDrop0() - TOP_Y) * ts;
      z = z0 * Math.pow(1 - s, 1.3);
    } else {
      gx = 0; gy = 0;
      if (L >= M.TITLE0 && L < M.TITLE0 + 0.9) { const q = (L - M.TITLE0) / 0.3; z = Math.abs(Math.sin(q * Math.PI)) * 6 * (q < 3 ? 1 : 0); }
    }
    dp.x = C.x + gx * ts; dp.y = C.y + gy * ts; dp.z = z; dp.sky = sky;
    return dp;
  }
  function gyAtDrop0() { const a = -Math.PI / 2; return TREE.y + Math.sin(a) * 3.4 * 0.8; }
  /** Presentes da descida: hora de soltar, ponto de soltura e alvo ao pé da árvore. */
  const dropT = k => M.DROP0 + 0.12 * DROP_DUR + k * 0.14 * DROP_DUR;
  const FALL = 0.45;

  /* ================= tick: sons e marcos ================= */
  function tick(prev, L, dt) {
    if (!C || !built) return;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX;
    if (at(M.BELLS) || at(M.BELLS + 0.55) || at(M.BELLS + 1.1) || at(M.BELLS + 1.6)) A.sfx('jingle');
    if (at(M.PASS0)) A.sfx('whoosh');
    if (at(M.SWOOP)) A.sfx('whoosh');
    if (at(M.PERCH)) {
      A.sfx('shimmer'); A.sfx('jingle');
      const p = W(TREE.x, TOP_Y);
      FX.burst(p.x, p.y - 6, '#eef5ff', 10, 120);
      G.Camera.kick(0.2);
    }
    if (at(M.DROP0)) A.sfx('whoosh');
    for (let k = 0; k < BASE_GIFTS.length; k++) if (at(dropT(k) + FALL)) {
      const g = BASE_GIFTS[k], p = W(g[0], g[1]);
      FX.burst(p.x, p.y - 6, '#eef5ff', 5, 70);
      if (k === BASE_GIFTS.length - 1) A.sfx('present');
    }
    if (at(M.LAND)) {
      A.sfx('land');
      G.Camera.kick(0.6);
      for (let i = 0; i < 3; i++) FX.ring(C.x, C.y, 8 + i * 10, 150 + i * 70, i % 2 ? '#ffe6ee' : '#eef5ff', 0.6 + i * 0.15, 4 - i);
      FX.burst(C.x, C.y - 6, '#eef5ff', 16, 200);
    }
    if (at(M.THROW)) { A.sfx('whoosh'); if (anim) anim.play('Shoot', { speed: 1.1 }); }
    if (at(M.HIT)) { const p = W(0, 4.2); FX.burst(p.x, p.y - 4, '#eef5ff', 6, 80); }
    if (at(M.POP)) {
      const p = W(0, 4.2);
      A.sfx('burst');
      G.Camera.kick(0.45);
      FX.burst(p.x, p.y - 8, '#e5343c', 14, 220); FX.burst(p.x, p.y - 8, '#2fb86a', 10, 190); FX.burst(p.x, p.y - 8, '#ffd23f', 10, 200);
      FX.ring(p.x, p.y, 6, 90, '#ff2a5c', 0.45, 4);
    }
    if (at(M.POP + 0.15) || at(M.POP + 0.5)) A.sfx('pulse');
    if (at(M.TITLE0)) { A.sfx('levelupNatal'); if (anim) anim.play('Attack', { speed: 0.9 }); }
    if (at(M.BACK)) { A.sfx('shimmer'); FX.ring(C.x, C.y - 20, 12, 380, '#eef5ff', 0.9, 4); }
    if (anim && L < 99) {
      const p = deli(L);
      if (p) {
        let dir = 0;
        if (L < M.SWOOP) dir = 2;
        else if (L < M.PERCH) dir = G.Sprites.dirFromAngle(Math.atan2(TOP_Y - (-24), TREE.x - 9));
        else if (L >= M.DROP0 && L < M.LAND) {
          const s = smooth((L - M.DROP0) / DROP_DUR), a = -Math.PI / 2 + s * Math.PI * 3;
          dir = G.Sprites.dirFromAngle(a + Math.PI / 2);
        }
        anim.dir = dir;
        if (L < M.PERCH || (L >= M.DROP0 && L < M.LAND)) anim.loop('Walk', 2.2); else anim.loop('Idle', 1);
      }
      anim.update(dt);
    }
  }

  /* ================= câmera (tiles relativos ao centro) ================= */
  const KF = [
    [0.0, 0, -5.5, 0.95],
    [M.BELLS, 0, -6.0, 0.95],
    [M.PASS0 + 0.2, -2, -28.5, 0.9],
    [M.SWOOP, 3, -29.5, 0.9],
    [M.PERCH, 0.5, -18.5, 1.05],
    [M.DROP0, 0, -16.5, 1.05],
    [M.LAND, 0, -2.0, 1.1],
    [M.THROW, 0, 1.6, 1.12],
    [M.POP, 0, 2.6, 1.15],
    [M.TITLE0 + 0.3, 0, -0.7, 1.25],
    [M.TITLE1, 0, -0.5, 1.2],
    [M.BACK, 0, 3.0, 1.0],
    [M.END, 0, 6.5, 1.0]
  ];
  function camTarget(L) {
    if (!C) return { x: 0, y: 0, zoom: 1 };
    let i = 0;
    while (i < KF.length - 2 && L >= KF[i + 1][0]) i++;
    const a = KF[i], b = KF[i + 1];
    const k = smooth((L - a[0]) / Math.max(0.001, b[0] - a[0]));
    let x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k), z = lerp(a[3], b[3], k);
    // descida em espiral: a câmera acompanha o Delibird
    const w = smooth((L - M.DROP0 + 0.1) / 0.3) * (1 - smooth((L - M.LAND + 0.3) / 0.5));
    if (w > 0 && L < 99) {
      const p = deli(L);
      if (p) { x = lerp(x, (p.x - C.x) / ts, w * 0.5); y = lerp(y, (p.y - p.z - C.y) / ts + 1.5, w); }
    }
    const t = performance.now() / 1000;
    x += Math.sin(t * 0.6) * 0.04; y += Math.cos(t * 0.8) * 0.03;
    return { x: C.x + x * ts, y: C.y + y * ts, zoom: z };
  }
  function bars(L) {
    const inn = smooth((L - 0.1) / 0.8);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.6, 0, 1) : 1;
    return inn * out;
  }

  /* ================= piso ================= */
  function drawFloor(ctx) {
    cur = null;
    if (!C || !built) return;
    const cam = G.Camera, t0 = G.Perf && G.Perf.on() ? performance.now() : 0;
    readLit(false);
    ctx.fillStyle = BG;
    ctx.fillRect(cam.left() - 4, cam.top() - 4, cam.w + 8, cam.h + 8);
    const hy = C.y + HORIZ * ts;
    if (cam.top() < hy + 4) {                                         // céu ao norte
      ctx.fillStyle = SKY_TOP;
      ctx.fillRect(cam.left() - 4, cam.top() - 4, cam.w + 8, hy - cam.top() + 8);
      if (sky) {
        const x0 = C.x + SKY_X0 * ts, y0 = C.y + SKY_Y0 * ts;
        const l = Math.max(x0, cam.left() - PX), r = Math.min(x0 + SKY_W * PX, cam.left() + cam.w + PX);
        const t = Math.max(y0, cam.top() - PX), b = Math.min(y0 + SKY_H * PX, cam.top() + cam.h + PX);
        if (r > l && b > t) {
          const sx = Math.floor((l - x0) / PX), sy = Math.floor((t - y0) / PX), sw = Math.ceil((r - l) / PX) + 1, sh = Math.ceil((b - t) / PX) + 1;
          const w2 = Math.min(sw, SKY_W - sx), h2 = Math.min(sh, SKY_H - sy);
          ctx.save(); ctx.imageSmoothingEnabled = false;
          if (w2 > 0 && h2 > 0) ctx.drawImage(sky, sx, sy, w2, h2, x0 + sx * PX, y0 + sy * PX, w2 * PX, h2 * PX);
          ctx.restore();
        }
        if (fxLvl() >= 1) {                                           // estrelas que piscam
          const now = performance.now() / 1000;
          ctx.fillStyle = '#ffffff';
          for (let i = 0; i < 26; i++) {
            const sx = C.x + (SKY_X0 + hash(i, 1, 99) * 96) * ts, sy = C.y + (SKY_Y0 + hash(i, 2, 99) * 15) * ts;
            if (!cam.sees(sx, sy, 6)) continue;
            const a = Math.pow(0.5 + 0.5 * Math.sin(now * (1 + hash(i, 3, 99) * 2) + i * 2.7), 4);
            if (a < 0.1) continue;
            ctx.globalAlpha = a;
            ctx.fillRect(sn(sx), sn(sy) - PX, PX, PX * 3); ctx.fillRect(sn(sx) - PX, sn(sy), PX * 3, PX);
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    if (floor && floor.put) {
      const l = Math.max(C.x - HALF * PX, Math.floor(cam.left() / PX) * PX - PX);
      const t = Math.max(C.y - HALF * PX, Math.floor(cam.top() / PX) * PX - PX);
      const r = Math.min(C.x + HALF * PX, cam.left() + cam.w + PX * 2);
      const b = Math.min(C.y + HALF * PX, cam.top() + cam.h + PX * 2);
      if (r > l && b > t) {
        const sx = Math.round((l - (C.x - HALF * PX)) / PX), sy = Math.round((t - (C.y - HALF * PX)) / PX);
        const sw = Math.round((r - l) / PX), sh = Math.round((b - t) / PX);
        ctx.save(); ctx.imageSmoothingEnabled = false;
        ctx.drawImage(floor.cv, sx, sy, sw, sh, C.x - HALF * PX + sx * PX, C.y - HALF * PX + sy * PX, sw * PX, sh * PX);
        ctx.restore();
      }
    }
    // sombras dos objetos altos (elipses fixas)
    ctx.save();
    ctx.fillStyle = 'rgba(8,14,36,0.35)';
    ctx.beginPath();
    const tb = W(TREE.x, TREE.y);
    if (cam.sees(tb.x, tb.y, 140)) { ctx.ellipse(tb.x + 10, tb.y + 2, 88, 18, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    drawIntroFloor(ctx, Lt);
    if (t0) G.Perf.add('xplaza', performance.now() - t0);
  }
  function drawIntroFloor(ctx, L) {
    if (L >= 99) return;
    const p = deli(L);
    if (p && !p.sky && L >= M.DROP0) {                               // sombra do Delibird na descida
      const a = clamp(1 - p.z / 260, 0, 1) * 0.4;
      if (a > 0.02) { ctx.fillStyle = `rgba(8,14,36,${a.toFixed(3)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, 14 - p.z * 0.02, 5, 0, 0, TAU); ctx.fill(); }
    }
    if (L >= M.THROW && L < M.POP) {                                  // sombra da caixa arremessada
      const u = clamp((L - M.THROW) / (M.HIT - M.THROW), 0, 1), q = W(0, lerp(0.3, 4.2, u));
      ctx.fillStyle = 'rgba(8,14,36,0.38)'; ctx.beginPath(); ctx.ellipse(q.x, q.y, 9 + 5 * u, 4, 0, 0, TAU); ctx.fill();
    }
  }

  /* ================= objetos (ordem por y) ================= */
  function drawAtlas(ctx, k, v, x, y, shadow) {
    const r = ATL[k] && ATL[k][v % ATL[k].length];
    if (!r) return;
    const w = r[2] * PX, h = r[3] * PX, dx = Math.round(x - w / 2), dy = Math.round(y - h + 2);
    if (shadow) {
      ctx.fillStyle = 'rgba(8,14,36,0.32)';
      ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, Math.max(4, w * 0.13), 0, 0, TAU); ctx.fill();
    }
    if (atlasState === 1) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(atlas, r[0], r[1], r[2], r[3], dx, dy, w, h);
    } else if (k === 'lamp') {                                        // sem atlas: o poste ainda se vê (é obstáculo)
      ctx.fillStyle = EDGE; ctx.fillRect(x - 4, y - 76, 8, 76);
      ctx.fillStyle = '#ffdc8a'; ctx.fillRect(x - 6, y - 80, 12, 14);
    }
  }
  function drawTree(ctx) {
    const tb = W(TREE.x, TREE.y), cv = treeVariant(litN), L = Lt;
    const w = TW * PX, h = TH * PX, x = Math.round(tb.x - w / 2), y = Math.round(tb.y - TBASE * PX);
    const pl = G.Game && G.Game.player;
    let a = 1;
    if (pl && pl.y < tb.y - 8 && pl.y > y + 40 && Math.abs(pl.x - tb.x) < w * 0.42) a = 0.55;
    ctx.imageSmoothingEnabled = false;
    if (a < 1) ctx.globalAlpha = a;
    ctx.drawImage(cv, x, y, w, h);
    const now = performance.now() / 1000;
    // onda de luz da entrada (de baixo para cima) e pisca-pisca das acesas
    const waveOn = L < 99 && L >= M.PERCH && L < M.PERCH + 1.2;
    const wy = waveOn ? lerp(TBASE, 0, (L - M.PERCH) / 0.8) : -99;
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      if (waveOn && Math.abs(b.y - wy) < 7) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + b.x * PX - PX, y + b.y * PX - PX, PX * 3, PX * 3); continue; }
      if (b.g >= litN || fxLvl() < 1) continue;
      const tw = Math.sin(now * 2.2 + i * 1.7);
      if (tw > 0.93) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + b.x * PX, y + b.y * PX, PX, PX); }
    }
    // estrela (o Delibird pousa no lugar dela)
    const perched = L < 99 && L >= M.PERCH - 0.05 && L < M.DROP0;
    if (!perched) {
      const sc = treeDone ? starOn : starOff, s = 15 * PX;
      ctx.drawImage(sc, Math.round(tb.x - s / 2), y + 1 * PX, s, s);
    }
    if (a < 1) ctx.globalAlpha = 1;
  }
  function drawBasePile(ctx) {
    const L = Lt;
    ctx.imageSmoothingEnabled = false;
    const kinds = ['red', 'green', 'blue'];
    for (let k = 0; k < BASE_GIFTS.length; k++) {
      const g = BASE_GIFTS[k];
      if (L < 99 && L < dropT(k) + FALL) continue;                    // ainda caindo (desenhado com o Delibird)
      const p = W(g[0], g[1]), cv = gifts[kinds[g[2]]];
      ctx.drawImage(cv, Math.round(p.x - 16), Math.round(p.y - 34), 32, 36);
    }
  }
  function drawDeli(ctx) {
    const L = Lt, p = deli(L);
    if (!p || !anim) return;
    const now = performance.now() / 1000;
    const x = p.x, y = p.y - p.z;
    // rastro de neve no céu
    if (L < M.PERCH && fxLvl() >= 1) {
      ctx.fillStyle = '#eef5ff';
      for (let k = 1; k <= 12; k++) {
        const q = deli(L - k * 0.045);
        if (!q) break;
        ctx.globalAlpha = (1 - k / 13) * 0.8;
        const j = (hash(k, Math.floor(L * 22), 7) - 0.5) * 10;
        ctx.fillRect(sn(q.x - 6), sn(q.y - q.z - 18 + j), PX, PX);
      }
      deli(L);
      ctx.globalAlpha = 1;
    }
    // silhueta ao cruzar a lua
    const moon = W(MOON.x, MOON.y), sil = p.sky ? clamp(1 - Math.abs(x - moon.x) / (ts * 4), 0, 1) : 0;
    anim.draw(ctx, x, y);
    if (sil > 0.02) {
      if (!tmpCv) tmpCv = mk(96, 96);
      const t = tmpCv.getContext('2d');
      t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, 96, 96); t.imageSmoothingEnabled = false;
      anim.draw(t, 48, 80);
      t.globalCompositeOperation = 'source-in'; t.fillStyle = '#0b1430'; t.fillRect(0, 0, 96, 96);
      ctx.globalAlpha = sil * 0.92;
      ctx.drawImage(tmpCv, Math.round(x - 48), Math.round(y - 80));
      ctx.globalAlpha = 1;
    }
    // presentes da descida (caindo do saco até o pé da árvore)
    if (L >= M.DROP0 && L < M.LAND + FALL) {
      const kinds = ['red', 'green', 'blue'];
      for (let k = 0; k < BASE_GIFTS.length; k++) {
        const t0 = dropT(k), u = (L - t0) / FALL;
        if (u < 0 || u >= 1) continue;
        const q = deli(t0), rx = q.x, ry = q.y - q.z, g = BASE_GIFTS[k], tp = W(g[0], g[1]);
        const gx = lerp(rx, tp.x, u), gy = lerp(ry, tp.y, easeIn(u));
        ctx.drawImage(gifts[kinds[g[2]]], Math.round(gx - 16), Math.round(gy - 34), 32, 36);
      }
      deli(L);
    }
    // caixa arremessada no jogador: arco, pavio piscando, estouro
    if (L >= M.THROW && L < M.POP) {
      const u = clamp((L - M.THROW) / (M.HIT - M.THROW), 0, 1), q = W(0, lerp(0.3, 4.2, u));
      const yy = q.y - Math.sin(u * Math.PI) * 80 - (u < 1 ? 14 : 0);
      ctx.drawImage(gifts.bomb, Math.round(q.x - 16), Math.round(yy - 34 + 14), 32, 36);
      if (u >= 1) fuseSpark(ctx, q.x, yy + 14, (L - M.HIT) / (M.POP - M.HIT), now);
    }
    // o saco pulsa vermelho duas vezes (prévia do Gmax)
    if (L >= M.POP && L < M.POP + 0.9) {
      const q = (L - M.POP) / 0.45, k = Math.sin(clamp(q % 1, 0, 1) * Math.PI) * (q < 2 ? 1 : 0);
      if (k > 0.02) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * 0.85;
        ctx.drawImage(glowRed, x - 34, y - 52, 68, 60);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
    }
  }
  function fuseSpark(ctx, cx, by, k, now) {
    const blink = Math.sin(now * (14 + 40 * clamp(k, 0, 1))) > 0;
    const fx = cx + 4 * PX - 16 + 16, fy = by - 34 + 2 * PX;
    ctx.fillStyle = blink ? '#ffffff' : '#ffd23f';
    ctx.fillRect(sn(fx), sn(fy), PX * 2, PX * 2);
    if (blink) { ctx.fillStyle = '#ff6a3c'; ctx.fillRect(sn(fx) - PX, sn(fy) - PX, PX, PX); ctx.fillRect(sn(fx) + PX * 2, sn(fy) - PX, PX, PX); }
  }

  /* ---------- objetos do kit (pool, sem criar objetos por quadro) ---------- */
  function Item() { this.y = 0; this.k = 0; this.o = null; this.a = 0; this.b = 0; }
  Item.prototype.draw = function (ctx) { drawItem(ctx, this); };
  const pool = [];
  let poolN = 0;
  function item(k, o, y, a, b) {
    let it = pool[poolN];
    if (!it) { it = new Item(); pool.push(it); }
    poolN++;
    it.k = k; it.o = o; it.y = y; it.a = a || 0; it.b = b || 0;
    outList.push(it);
  }
  function drawables() {
    outList.length = 0; poolN = 0;
    if (!C || !built) return outList;
    const cam = G.Camera, t0 = G.Perf && G.Perf.on() ? performance.now() : 0;
    for (const s of statics) if (cam.sees(s.x, s.y - s.top / 2, s.top / 2 + s.half)) outList.push(s);
    const L = Lt;
    if (L < 99 && L >= M.PASS0 && anim) { const p = deli(L); if (p) outList.push({ y: p.sky ? p.y : p.y + 2, draw: drawDeli }); }
    const st = cur;
    if (st) {
      if (st.gifts) for (const g of st.gifts) {
        if (g.t < 0) continue;
        if (!g.landed) { const u = clamp(g.t / g.fly, 0, 1); item(1, g, lerp(g.y0, g.y, u) + 2); }
        else item(1, g, g.y);
      }
      if (st.bells) for (const o of st.bells) item(2, o, o.y + 1);
      if (st.balls) for (const o of st.balls) item(3, o, o.y);
      const gg = st.giga;
      if (gg && fxLvl() >= 1) {
        const w = gg.waves.find(q => !q.done);
        if (w && gg.t > w.at - 0.45) {
          let n = 0;
          for (const c of gg.cells) {
            if (c.gold || c.par !== w.par) continue;
            const x = c.x + w.shift, y = c.y + w.shift;
            if (!cam.sees(x, y - 100, 120)) continue;
            if (++n > 48) break;
            item(4, c, y, x, w.at);
          }
        }
      }
    }
    if (t0) G.Perf.add('xplaza', performance.now() - t0);
    return outList;
  }
  function drawItem(ctx, it) {
    const now = performance.now() / 1000, o = it.o;
    ctx.imageSmoothingEnabled = false;
    if (it.k === 1) {                                                 // caixa de presente
      const cv = gifts[o.kind] || gifts.bomb;
      if (!o.landed) {
        const u = clamp(o.t / o.fly, 0, 1);
        let x, y;
        if (Math.abs(o.x - o.x0) < 1) { x = o.x; y = lerp(o.y0, o.y, easeIn(u)); }
        else { x = lerp(o.x0, o.x, u); y = lerp(o.y0, o.y, u) - Math.sin(u * Math.PI) * 90; }
        const sq = Math.cos(o.t * 13);                                // gira no ar (achata no x)
        ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(Math.abs(sq) < 0.35 ? 0.35 * Math.sign(sq || 1) : sq, 1);
        ctx.drawImage(cv, -16, -34, 32, 36);
        ctx.restore();
        return;
      }
      let x = o.x, y = o.y;
      if (o.kind === 'bomb') {
        const k = clamp((o.t - o.fly) / (o.fuse || 1), 0, 1);
        if (k > 0.55) x += (Math.sin(now * 60) > 0 ? 1 : -1) * PX * (k > 0.85 ? 1 : 0.5);
        ctx.drawImage(cv, Math.round(x - 16), Math.round(y - 34), 32, 36);
        if (k > 0.8 && Math.sin(now * 40) > 0) {                       // pisca branco antes de estourar
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6;
          ctx.drawImage(cv, Math.round(x - 16), Math.round(y - 34), 32, 36);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
        fuseSpark(ctx, x, y, k, now);
      } else {
        const left = (o.fly + (o.life || 4)) - o.t;
        if (left < 1 && Math.sin(now * 24) < 0) return;               // piscando: vai sumir
        const bob = Math.round(Math.sin(now * 4 + o.x * 0.01) * 1.5) * PX * 0.5;
        ctx.drawImage(cv, Math.round(x - 16), Math.round(y - 34 + bob), 32, 36);
        if (fxLvl() >= 1) {
          ctx.fillStyle = o.kind === 'gold' ? '#fff6c8' : '#e0ffe8';
          for (let i = 0; i < 3; i++) {
            const q = (now * 0.9 + i / 3) % 1, a = hash(i, Math.round(o.x), 5) * TAU;
            ctx.globalAlpha = 1 - q;
            const sx = sn(x + Math.cos(a) * 14), sy = sn(y - 18 + Math.sin(a) * 8 - q * 18);
            ctx.fillRect(sx, sy - PX, PX, PX * 3); ctx.fillRect(sx - PX, sy, PX * 3, PX);
          }
          ctx.globalAlpha = 1;
        }
      }
      return;
    }
    if (it.k === 2) {                                                 // sino
      const k = clamp(o.t / o.land, 0, 1), cv = bells[o.note % 3];
      const fade = clamp((o.life - o.t) / 0.5, 0, 1);
      const y = o.landed ? o.y : o.y - (1 - easeIn(k)) * 320;
      ctx.globalAlpha = fade;
      const sw = o.glow > 0 ? Math.sin(now * 30) * 0.22 * Math.min(1, o.glow / 0.6) : 0;
      ctx.save(); ctx.translate(Math.round(o.x), Math.round(y - 50)); if (sw) ctx.rotate(sw);
      ctx.drawImage(cv, -24, 0, 48, 52);
      ctx.restore();
      if (o.landed && !o.rung) {                                      // ordem das badaladas: 1 · 2 · 3 pontos; o próximo pisca
        const soon = clamp(1 - (o.ring - o.t) / 0.45, 0, 1), blink = soon > 0 && Math.sin(now * (10 + 20 * soon)) > 0;
        ctx.fillStyle = blink ? '#ffffff' : '#fff0a0';
        for (let i = 0; i <= o.note % 3; i++) ctx.fillRect(Math.round(o.x - (o.note % 3) * 3 + i * 6 - 2), Math.round(y - 12), 4, 4);
        if (blink) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * soon; ctx.drawImage(cv, Math.round(o.x - 24), Math.round(y - 50), 48, 52); ctx.globalCompositeOperation = 'source-over'; }
      }
      if (o.glow > 0) {
        const g = Math.min(1, o.glow / 0.6);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = g * 0.7 * fade;
        ctx.drawImage(glowGold, o.x - 50, y - 76, 100, 100);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = g * fade;
        const ny = y - 64 - (1 - g) * 30;
        ctx.drawImage(noteCv, Math.round(o.x - 7 + (1 - g) * 10), Math.round(ny), 14, 18);
      }
      ctx.globalAlpha = 1;
      return;
    }
    if (it.k === 3) {                                                 // bola de neve rolando
      const r = Math.max(6, o.r), x = o.x, y = o.y - r * 0.9;
      ctx.fillStyle = '#1e2a48';
      ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9fb2d2';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e2ebf8';                                      // sombra em crescente embaixo à direita
      ctx.beginPath(); ctx.arc(x - r * 0.16, y - r * 0.18, r * 0.84, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sn(x - r * 0.45), sn(y - r * 0.55), PX * 2, PX);
      ctx.fillRect(sn(x - r * 0.55), sn(y - r * 0.4), PX, PX);
      // torrões e gelo girando (rolamento: ângulo = distância / raio), assimétricos
      const ang = o.d / r, k = r > 24 ? 2 : 1;
      for (let i = 0; i < 5; i++) {
        const a = ang + i * 1.257 + hash(i, 3, 17) * 0.6, c = Math.cos(a);
        if (c < 0.15) continue;
        const lat = (hash(i, 4, 17) - 0.5) * 1.4;                     // posição ao longo do eixo de rolamento
        const fwd = Math.sin(a) * r * 0.75;
        const px = x + o.dx * fwd - o.dy * lat * r * 0.6, py = y + o.dy * fwd * 0.8 + o.dx * lat * r * 0.5;
        ctx.fillStyle = i % 2 ? '#7d8fb2' : '#c6d8f0';
        ctx.fillRect(sn(px), sn(py), PX * (i === 0 ? k + 1 : k), PX * (i === 2 ? k : 1));
      }
      return;
    }
    if (it.k === 4) {                                                 // presente do Gigarregalo caindo na casa
      const left = it.b - (cur && cur.giga ? cur.giga.t : it.b), u = clamp(1 - left / 0.45, 0, 1);
      const y = it.y - (1 - easeIn(u)) * 300;
      const cv = (o.i + o.j) & 1 ? gifts.red : gifts.green;
      ctx.drawImage(cv, Math.round(it.a - 12), Math.round(y - 26), 24, 27);
    }
  }

  /** Grade do Gigarregalo pré-renderizada (fundo das casas + contorno escuro + branco), refeita só quando muda o golpe. */
  let gridC = null;
  function gridCv(g) {
    if (gridC && gridC.g === g) return gridC;
    const half = g.cell / 2;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const c of g.cells) { x0 = Math.min(x0, c.x - half); y0 = Math.min(y0, c.y - half); x1 = Math.max(x1, c.x + half); y1 = Math.max(y1, c.y + half); }
    x0 = Math.floor(x0 - 4); y0 = Math.floor(y0 - 4);
    const cv = (gridC && gridC.cv) || mk(8, 8);
    cv.width = Math.ceil(x1 - x0 + 8); cv.height = Math.ceil(y1 - y0 + 8);
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    const box = (q, pad) => c.rect(q.x - half + pad - x0, q.y - half + pad - y0, g.cell - pad * 2, g.cell - pad * 2);
    c.globalAlpha = 0.2; c.fillStyle = '#ffffff'; c.beginPath(); for (const q of g.cells) if (!q.gold && !q.par) box(q, 2); c.fill();
    c.globalAlpha = 0.3; c.fillStyle = '#1a0a1e'; c.beginPath(); for (const q of g.cells) if (!q.gold && q.par) box(q, 2); c.fill();
    c.beginPath(); for (const q of g.cells) if (!q.gold) box(q, 2);
    c.globalAlpha = 0.6; c.strokeStyle = '#120a1c'; c.lineWidth = 4; c.stroke();
    c.globalAlpha = 0.85; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
    gridC = { g, cv, x0, y0 };
    return gridC;
  }

  /* ================= campo do kit (chão) ================= */
  /**
   * st: { gifts:[{kind:'bomb'|'cure'|'gold',x,y,x0,y0,t,fly,fuse?,landed?,Rf?,life?}], balls:[{x,y,dx,dy,d,r}],
   *       bells:[{x,y,t,land,ring,rung,landed,life,note,glow}], lines:[{x,y,ang,len,w,t,life,pat:'dash'|'dot'}],
   *       giga:{t,cells:[{x,y,i,j,par,gold}],cell,waves:[{at,par,shift,done}],end}, gmax, xform:{t}, hop:{t,at,x,y}, boss, pl }
   */
  function drawField(ctx, st) {
    if (!C || !st) return;
    cur = st;
    const t0 = G.Perf && G.Perf.on() ? performance.now() : 0;
    const now = performance.now() / 1000, cam = G.Camera, e = st.boss;
    ctx.save();
    // halo Dynamax no chão (Gigamax e transformação)
    if (e && (st.gmax || st.xform)) {
      const xt = st.xform ? st.xform.t : 9;
      const k = st.gmax ? 1 : smooth(xt / 1.0);
      const R = (st.gmax ? Math.max(40, e.r * 1.5) : 26 + 30 * smooth((xt - 1) / 1.2)) * (1 + 0.05 * Math.sin(now * 2.2));
      ctx.globalAlpha = 0.22 * k; ctx.fillStyle = fury >= 2 ? '#d81e46' : '#ff2a5c';
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.36, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.85 * k; ctx.strokeStyle = '#3a0618'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.36, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = fury >= 2 ? '#ff5a7a' : '#ff6fa8'; ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    // Gigarregalo: grade em xadrez (contorno escuro + branco), casas da próxima onda pulsando, sombra do presente, casas douradas
    if (st.giga) {
      const g = st.giga, half = g.cell / 2, next = g.waves.find(w => !w.done), pul = 0.5 + 0.5 * Math.sin(now * 12);
      const fin = clamp((g.end + 0.3 - g.t) / 0.4, 0, 1), inA = clamp(g.t / 0.25, 0, 1), A = fin * inA;
      const shift = next ? next.shift : 0;
      const gc = gridCv(g);                                          // casas, contornos: pré-renderizados por Gigarregalo
      ctx.globalAlpha = A;
      ctx.drawImage(gc.cv, gc.x0, gc.y0);
      if (next) {                                                   // próxima onda: vermelho pulsando
        ctx.globalAlpha = (0.18 + 0.22 * pul * clamp(1 - (next.at - g.t) / 1.2, 0.3, 1)) * A; ctx.fillStyle = '#ff2a5c';
        ctx.beginPath();
        for (const c of g.cells) if (!c.gold && c.par === next.par) ctx.rect(c.x + shift - half + 4, c.y + shift - half + 4, g.cell - 8, g.cell - 8);
        ctx.fill();
      }
      if (next) {                                                   // sombras dos presentes que caem
        const k = clamp(1 - (next.at - g.t) / 0.8, 0, 1);
        ctx.globalAlpha = (0.25 + 0.4 * k) * A; ctx.fillStyle = '#0a0612';
        ctx.beginPath();
        for (const c of g.cells) {
          if (c.gold || c.par !== next.par) continue;
          const x = c.x + shift, y = c.y + shift, r = 5 + 11 * k;
          ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU);
        }
        ctx.fill();
      }
      for (const c of g.cells) {                                    // casas douradas: seguras, contorno dourado e estrelas
        if (!c.gold) continue;
        const x0 = c.x - half + 2, y0 = c.y - half + 2, s = g.cell - 4;
        ctx.globalAlpha = 0.3 * A; ctx.fillStyle = '#ffd23f'; ctx.fillRect(x0, y0, s, s);
        ctx.globalAlpha = A; ctx.strokeStyle = '#3a2208'; ctx.lineWidth = 6; ctx.strokeRect(x0, y0, s, s);
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.strokeRect(x0, y0, s, s);
        ctx.fillStyle = '#fff6c8';
        for (let q = 0; q < 4; q++) {
          const tw = 0.5 + 0.5 * Math.sin(now * 5 + q * 1.6 + c.i);
          const sx = sn(c.x - half / 2 + (q & 1) * half), sy = sn(c.y - half / 2 + (q >> 1) * half);
          ctx.globalAlpha = A * (0.5 + 0.5 * tw);
          ctx.fillRect(sx - PX, sy - PX * 3, PX * 2, PX * 6); ctx.fillRect(sx - PX * 3, sy - PX, PX * 6, PX * 2);
        }
      }
    }
    // faixas de aviso: alud (pista tracejada com setas) · canto (linha pontilhada)
    if (st.lines) for (const l of st.lines) {
      const k = clamp(l.t / l.life, 0, 1), A = 0.55 + 0.45 * k;
      ctx.save();
      ctx.translate(l.x, l.y); ctx.rotate(l.ang);
      if (l.pat === 'dash') {
        const w = l.w, h2 = w / 2;
        ctx.globalAlpha = 0.22 * A; ctx.fillStyle = '#0a1230'; ctx.fillRect(0, -h2, l.len, w);
        ctx.globalAlpha = 0.12 + 0.18 * k; ctx.fillStyle = '#eaf2ff'; ctx.fillRect(0, -h2, l.len * k, w);
        ctx.globalAlpha = 0.8 * A; ctx.fillStyle = '#0a1230';
        for (let s = 0; s < l.len; s += 36) { ctx.fillRect(s - 2, -h2 - 2, 24, 7); ctx.fillRect(s - 2, h2 - 5, 24, 7); }
        ctx.globalAlpha = A; ctx.fillStyle = '#ffffff';
        for (let s = 0; s < l.len; s += 36) { ctx.fillRect(s, -h2, 20, 3); ctx.fillRect(s, h2 - 3, 20, 3); }
        // setas (para onde a bola rola), correndo para a frente
        const off = (now * 160) % 90, aw = Math.min(14, h2 * 0.6);
        ctx.lineWidth = 5; ctx.strokeStyle = '#0a1230'; ctx.globalAlpha = 0.7 * A;
        ctx.beginPath();
        for (let s = 40 + off; s < l.len - 10; s += 90) { ctx.moveTo(s - aw, -aw); ctx.lineTo(s, 0); ctx.lineTo(s - aw, aw); }
        ctx.stroke();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = A;
        ctx.stroke();
      } else {
        ctx.globalAlpha = A;
        for (let s = 10; s < l.len; s += 14) { ctx.fillStyle = '#0a1230'; ctx.fillRect(s - 1, -3, 6, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(s, -2, 4, 4); }
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#0a1230'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(l.len + 10, 0); ctx.lineTo(l.len - 4, -7); ctx.lineTo(l.len - 4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    // área da bomba: preenchimento que cresce, contorno escuro + listra branca/vermelha girando, anel dourado = pavio
    if (st.gifts) for (const g of st.gifts) {
      if (g.kind !== 'bomb' || !g.landed || !g.Rf) continue;
      if (!cam.sees(g.x, g.y, g.Rf)) continue;
      const k = clamp((g.t - g.fly) / g.fuse, 0, 1);
      ctx.globalAlpha = 0.14 + 0.24 * k; ctx.fillStyle = '#e5343c';
      ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.75; ctx.strokeStyle = '#1a0a14'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.95; ctx.lineWidth = 3; ctx.setLineDash([9, 9]); ctx.lineDashOffset = -now * 30;
      ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.lineDashOffset = -now * 30 + 9; ctx.strokeStyle = '#e5343c'; ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      ctx.globalAlpha = 0.5 + 0.5 * k; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(g.x, g.y, Math.max(2, g.Rf * (1 - k)), 0, TAU); ctx.stroke();
      if (k > 0.85) { ctx.globalAlpha = (k - 0.85) / 0.15 * 0.35; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(g.x, g.y, g.Rf, 0, TAU); ctx.fill(); }
    }
    // sombras: presentes no ar (cor = o que vai cair), cura/dourada pousada (brilho no chão)
    if (st.gifts) for (const g of st.gifts) {
      if (g.t < 0) continue;
      if (!g.landed) {
        const u = clamp(g.t / g.fly, 0, 1);
        ctx.globalAlpha = 0.3 + 0.35 * u; ctx.fillStyle = g.kind === 'bomb' ? '#3a0614' : g.kind === 'gold' ? '#4a3208' : '#06301a';
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 7 + 8 * u, 3 + 4 * u, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.5 * u; ctx.strokeStyle = g.kind === 'bomb' ? '#ff8c8c' : g.kind === 'gold' ? '#ffd23f' : '#7fd88a'; ctx.lineWidth = 2;
        ctx.stroke();
      } else if (g.kind !== 'bomb') {
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now * 5); ctx.fillStyle = g.kind === 'gold' ? '#ffd23f' : '#7dffa8';
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 22, 9, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = g.kind === 'gold' ? '#ffd23f' : '#7dffa8'; ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]); ctx.lineDashOffset = now * 12;
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 24, 10, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      } else {
        ctx.globalAlpha = 0.35; ctx.fillStyle = '#08061a';
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 14, 5, 0, 0, TAU); ctx.fill();
      }
    }
    // sinos: sombra em xadrez enquanto caem; sombra comum quando pousados
    if (st.bells) for (const o of st.bells) {
      const fade = clamp((o.life - o.t) / 0.5, 0, 1);
      if (!o.landed) {
        const k = clamp(o.t / o.land, 0, 1), r = 18 + 14 * k, s = 8;
        ctx.globalAlpha = 0.85; ctx.strokeStyle = '#0a1230'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(o.x, o.y, r, r * 0.55, 0, 0, TAU); ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.ellipse(o.x, o.y, r, r * 0.55, 0, 0, TAU); ctx.clip();
        for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
          ctx.fillStyle = ((i + j) & 1) ? '#ffffff' : '#0a1230'; ctx.globalAlpha = 0.35 + 0.35 * k;
          ctx.fillRect(o.x + i * s, o.y + j * s * 0.55, s, s * 0.55);
        }
        ctx.restore();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(o.x, o.y, r, r * 0.55, 0, 0, TAU); ctx.stroke();
      } else {
        ctx.globalAlpha = 0.4 * fade; ctx.fillStyle = '#08061a';
        ctx.beginPath(); ctx.ellipse(o.x, o.y, 24, 8, 0, 0, TAU); ctx.fill();
      }
    }
    // bolas: sombra e rastro de neve aberta
    if (st.balls) for (const o of st.balls) {
      const r = Math.max(6, o.r);
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#08061a';
      ctx.beginPath(); ctx.ellipse(o.x, o.y + 2, r * 1.05, r * 0.38, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#c6d8f0';
      const L = Math.min(o.d, 110);
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.atan2(o.dy, o.dx));
      ctx.fillRect(-L, -r * 0.55, L - r * 0.4, r * 1.1);
      ctx.globalAlpha = 0.6; ctx.fillStyle = '#eef5ff';
      ctx.fillRect(-L, -r * 0.55, L - r * 0.4, 2); ctx.fillRect(-L, r * 0.55 - 2, L - r * 0.4, 2);
      ctx.restore();
    }
    // aplaste: sombra sólida que cresce onde ele vai cair
    if (st.hop && e) {
      const h = st.hop, k = clamp(h.t / h.at, 0, 1), r = Math.max(30, e.r * 1.25) * (0.35 + 0.65 * k);
      ctx.globalAlpha = 0.3 + 0.35 * k; ctx.fillStyle = '#08061a';
      ctx.beginPath(); ctx.ellipse(h.x, h.y, r, r * 0.42, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.strokeStyle = '#0a1230'; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = k > 0.8 && Math.sin(now * 30) > 0 ? '#ff6fa8' : '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    }
    ctx.restore();
    if (t0) G.Perf.add('xplaza', performance.now() - t0);
  }

  /* ================= luz, aura e título (espaço de tela) ================= */
  function titleLines() {
    if (titleCache) return titleCache;
    titleCache = { name: 'DELIBIRD', sub: tr('Repartidor de la Nochebuena'), jo: tr('¡Jo, jo, jo!') };
    return titleCache;
  }
  function spaced(ctx, txt, cx, y, gap, outline) {
    let tot = 0;
    const ws = [];
    for (const ch of txt) { const w = ctx.measureText(ch).width; ws.push(w); tot += w + gap; }
    tot -= gap;
    let x = cx - tot / 2, i = 0;
    ctx.textAlign = 'left';
    const fill = ctx.fillStyle;
    for (const ch of txt) {
      if (outline) {
        ctx.fillStyle = outline;
        ctx.fillText(ch, x - 2, y); ctx.fillText(ch, x + 2, y); ctx.fillText(ch, x, y - 2); ctx.fillText(ch, x, y + 2);
        ctx.fillStyle = fill;
      }
      ctx.fillText(ch, x, y); x += ws[i++] + gap;
    }
  }
  function drawLight(ctx, w, h) {
    if (!C || !built || !G.Camera) return;
    const t0 = G.Perf && G.Perf.on() ? performance.now() : 0;
    const L = Lt, cam = G.Camera, s = cam.scale, now = performance.now() / 1000, lvl = fxLvl();
    const OX = cam.left() - (cam._sx || 0), OY = cam.top() - (cam._sy || 0);
    const sx = x => (x - OX) * s, sy = y => (y - OY) * s;
    ctx.save();
    ctx.fillStyle = 'rgba(8,14,40,0.16)';                               // noite
    ctx.fillRect(0, 0, w, h);
    // brilhos quentes: postes, janelas, luzes acesas da árvore, estrela (≤ 14, só os visíveis)
    ctx.globalCompositeOperation = 'lighter';
    let n = 0;
    const glow = (img, x, y, r, a) => {
      if (n >= 14 || !cam.sees(x, y, r)) return;
      n++;
      ctx.globalAlpha = a; const R = r * s;
      ctx.drawImage(img, sx(x) - R, sy(y) - R, R * 2, R * 2);
    };
    for (const [lx, ly] of LAMPS) { const p = W(lx, ly + 0.38); glow(glowWarm, p.x, p.y - 72, 44, 0.45 + 0.05 * Math.sin(now * 5 + lx)); }
    for (const [, hx, hy] of HOUSES) { const p = W(hx, hy); glow(glowWarm, p.x, p.y - 26, 46, 0.32); }
    const tb = W(TREE.x, TREE.y), ty = tb.y - TBASE * PX;
    for (let g = 0; g < litN; g++) {
      const tier = TIERS[TIERS.length - 1 - g];
      glow(g % 2 ? glowGold : glowPink, tb.x, ty + ((tier[0] + tier[1]) / 2) * PX, 30 + tier[2] * 1.4, 0.16 + 0.04 * Math.sin(now * 3 + g));
    }
    if (treeDone && !(L < 99 && L >= M.PERCH - 0.05 && L < M.DROP0)) glow(glowGold, tb.x, ty + 16, 48, 0.55 + 0.1 * Math.sin(now * 4));
    if (L < 99 && L >= M.PERCH && L < M.PERCH + 1.4) {                 // a onda de luz sobe pela árvore
      const q = (L - M.PERCH) / 0.8, a = Math.sin(clamp(q, 0, 1) * Math.PI) * 0.7;
      glow(glowW, tb.x, tb.y - q * TBASE * PX, 90, a);
    }
    if (L < 99 && L >= M.PASS0 - 0.4 && L < M.PERCH) {                 // halo da lua (respira na passagem)
      const m = W(MOON.x, MOON.y);
      glow(glowW, m.x, m.y, 150, 0.12 + 0.05 * Math.sin(now * 2));
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // neve caindo (a nevasca da run; o G.Xmas.draw não desenha durante o chefe): 2 camadas, função do relógio
    if (lvl >= 1) {
      const bz = G.XmasRun && G.XmasRun.running && G.XmasRun.running() ? G.XmasRun.snow() : 0.5;
      const k = (lvl >= 2 ? 1 : 0.5) * (calm() ? 0.6 : 1), nFar = Math.round((30 + 20 * bz) * k), nNear = Math.round((12 + 10 * bz) * k);
      const wind = 18 + 50 * bz, unit = Math.max(1, Math.round(s));
      ctx.fillStyle = '#eef6ff';
      const camX = cam.x * s, camY = cam.y * s;
      for (let i = 0; i < nFar + nNear; i++) {
        const near = i >= nFar, par = near ? 1.25 : 0.35;
        const vy = near ? 110 + hash(i, 1, 33) * 60 : 34 + hash(i, 2, 33) * 20, vx = -wind * (near ? 1.2 : 0.6);
        let x = ((hash(i, 3, 33) * w + now * vx + Math.sin(now * 1.1 + i) * 8 - camX * par) % w + w) % w;
        let y = ((hash(i, 4, 33) * h + now * vy - camY * par) % h + h) % h;
        x = Math.round(x); y = Math.round(y);
        if (near) { ctx.globalAlpha = 0.75; ctx.fillRect(x - unit, y, unit * 3, unit); ctx.fillRect(x, y - unit, unit, unit * 3); }
        else { ctx.globalAlpha = 0.35 + 0.3 * hash(i, 5, 33); ctx.fillRect(x, y, unit * 2, unit * 2); }
      }
      ctx.globalAlpha = 1;
    }
    drawAura(ctx, w, h, sx, sy, s, now, lvl);
    ctx.globalAlpha = 1;
    if (vigCv) ctx.drawImage(vigCv, 0, 0, w, h);
    // véu vermelho do G-Max (decoração; o aviso é a grade)
    const st = cur;
    if (st && st.giga) {
      const g = st.giga, k = clamp(g.t / 0.4, 0, 1) * clamp((g.end + 0.3 - g.t) / 0.4, 0, 1);
      ctx.fillStyle = `rgba(255,42,92,${((lvl >= 1 && !calm() ? 0.3 : 0.15) * k).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    drawIntroText(ctx, w, h, sx, sy, L);
    ctx.restore();
    if (t0) G.Perf.add('xplaza', performance.now() - t0);
  }

  /** Nuvens Dynamax sobre a cabeça, flocos rosados, coluna e energia da transformação, faíscas da fúria. */
  function drawAura(ctx, w, h, sx, sy, s, now, lvl) {
    const st = cur, e = st && st.boss;
    if (!e || e.dead) return;
    const xt = st.xform ? st.xform.t : null;
    if (!st.gmax && xt == null) return;
    const lift = e.jumpLift || 0, H = Math.max(e.bodyH || 40, st.gmax ? 0 : 40 + 100 * smooth((xt - 2.2) / 0.6));
    const bx = sx(e.x), feet = sy(e.y - lift), head = sy(e.y - lift - H);
    // energia que converge do chão para o saco (0–1,0 s) e coluna até o céu (1,0–2,4 s)
    if (xt != null && xt < 2.6) {
      if (lvl >= 1 && xt < 1.4) {
        ctx.fillStyle = '#ff6fa8';
        for (let i = 0; i < 16; i++) {
          const q = (xt * 1.4 + i / 16) % 1, a = i * 2.4 + hash(i, 1, 7), R = (150 - 140 * q) * s;
          ctx.globalAlpha = q * (1 - smooth((xt - 1) / 0.4));
          const px = bx + Math.cos(a) * R, py = feet - 20 * s + Math.sin(a) * R * 0.45 - q * 10 * s;
          ctx.fillRect(Math.round(px), Math.round(py), 3 * s, 3 * s);
          ctx.globalAlpha *= 0.5; ctx.fillRect(Math.round(px - Math.cos(a) * 6 * s), Math.round(py - Math.sin(a) * 3 * s), 2 * s, 2 * s);
        }
      }
      const ck = smooth((xt - 0.9) / 0.4) * (1 - smooth((xt - 2.2) / 0.4));
      if (ck > 0.01) {
        const cw = (24 + 50 * smooth((xt - 1) / 1.2)) * s;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ck;
        ctx.drawImage(colCv, bx - cw / 2, -h * 0.05, cw, Math.max(1, feet - 10 * s + h * 0.05));
        ctx.globalAlpha = ck * 0.6;
        ctx.drawImage(glowPink, bx - 60 * s, feet - 80 * s, 120 * s, 100 * s);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // nuvens: aparecem no alto da coluna e descem até a cabeça
    const ca = st.gmax ? 1 : smooth((xt - 1.2) / 0.9);
    if (ca < 0.02) return;
    const vivid = now < vividTill || !!st.giga, pal = vivid ? 1 : fury >= 2 ? 2 : 0;
    const Wd = Math.max(60, H * 0.62), drop = st.gmax ? 0 : (1 - smooth((xt - 1.2) / 1.4)) * 120;
    const bob = lvl >= 1 ? 1 : 0, spd = fury >= 2 ? 1.6 : 1;
    const cs = clouds[pal];
    const CL = [[-0.78, -18, 0], [0, -44, 1], [0.78, -14, 2]];
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < 3; i++) {
      const c = CL[i], img = cs[c[2]], cw = img.width * PX * s, chh = img.height * PX * s;
      const x = bx + c[0] * Wd * s - cw / 2 + Math.sin(now * 0.9 * spd + i * 2) * 4 * s * bob;
      const y = head + (c[1] - drop) * s - chh + Math.sin(now * 1.3 * spd + i) * 3 * s * bob;
      ctx.globalAlpha = ca;
      ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(cw), Math.round(chh));
      if (vivid && lvl >= 1) {                                     // relâmpago interno no G-Max
        const f = Math.sin(now * 17 + i * 2.1);
        if (f > 0.85) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (f - 0.85) * 4 * ca; ctx.drawImage(glowRed, x, y - chh * 0.3, cw, chh * 1.6); ctx.globalCompositeOperation = 'source-over'; }
      }
    }
    // flocos rosados caindo das nuvens (≤ 16)
    if (lvl >= 1) {
      const nF = vivid ? 16 : 12;
      for (let i = 0; i < nF; i++) {
        const c = CL[i % 3], fall = (80 + hash(i, 1, 41) * 70) * s;
        const q = (now * (0.35 + hash(i, 2, 41) * 0.3) * spd + hash(i, 3, 41)) % 1;
        const x = bx + c[0] * Wd * s + (hash(i, 4, 41) - 0.5) * 50 * s + Math.sin(now * 2 + i) * 4 * s;
        const y = head + (c[1] - drop + 2) * s + q * fall;
        ctx.globalAlpha = ca * (1 - q) * 0.95;
        ctx.fillStyle = i & 1 ? '#ffd0e0' : '#ff8ab4';
        const u = Math.max(2, Math.round(2 * s));
        ctx.fillRect(Math.round(x), Math.round(y), u, u);
        if (!(i % 3)) { ctx.fillRect(Math.round(x) - u, Math.round(y) + u, u, u); ctx.fillRect(Math.round(x) + u, Math.round(y) + u, u, u); }
      }
      // fúria: faíscas vermelhas subindo do saco
      if (fury >= 2 && st.gmax) {
        ctx.fillStyle = '#ff5a7a';
        for (let i = 0; i < 8; i++) {
          const q = (now * 0.8 + i / 8) % 1, x = bx + (hash(i, 5, 41) - 0.5) * H * 0.7 * s, y = feet - (H * 0.3 + q * H * 0.8) * s;
          ctx.globalAlpha = (1 - q) * 0.9;
          ctx.fillRect(Math.round(x), Math.round(y), 3 * s, 3 * s);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawIntroText(ctx, w, h, sx, sy, L) {
    if (L >= 99) return;
    // "¡Jo, jo, jo!" num balão de pixel sobre o Delibird
    if (L >= M.TITLE0 && L < M.TITLE0 + 1.6 && anim) {
      const a = smooth((L - M.TITLE0) / 0.15) * (1 - smooth((L - M.TITLE0 - 1.35) / 0.25));
      const T = titleLines(), fs = Math.max(13, Math.round(14 * G.Camera.scale));
      ctx.font = G.font(800, fs);
      const tw = ctx.measureText(T.jo).width, bx = sx(C.x) + 34 * G.Camera.scale, by = sy(C.y) - 78 * G.Camera.scale;
      ctx.globalAlpha = a;
      ctx.fillStyle = EDGE; ctx.fillRect(Math.round(bx - 4), Math.round(by - fs - 6), Math.round(tw + 16), Math.round(fs + 14));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(bx - 2), Math.round(by - fs - 4), Math.round(tw + 12), Math.round(fs + 10));
      ctx.fillStyle = EDGE; ctx.fillRect(Math.round(bx - 2), Math.round(by + 6), 8, 4); ctx.fillRect(Math.round(bx - 6), Math.round(by + 10), 6, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(bx), Math.round(by + 4), 4, 4);
      ctx.fillStyle = '#b01e2e'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(T.jo, Math.round(bx + 4), Math.round(by));
    }
    if (L >= M.TITLE0 && L < M.TITLE1) {
      const a = smooth((L - M.TITLE0) / 0.5) * (1 - smooth((L - (M.TITLE1 - 0.5)) / 0.5));
      const T = titleLines(), cy = h * 0.21, sz = Math.max(26, Math.min(58, w * 0.055));
      ctx.globalAlpha = a;
      ctx.textBaseline = 'alphabetic';
      ctx.font = G.font(800, sz);
      ctx.fillStyle = '#fff4f4';
      spaced(ctx, T.name, w / 2, cy, sz * 0.22, '#3a0a14');
      ctx.font = G.font(600, Math.max(13, sz * 0.36));
      ctx.fillStyle = '#ffd23f';
      spaced(ctx, T.sub, w / 2, cy + sz * 0.7, 3, '#1a0a14');
      // linha de azevinho: duas folhas e a fruta vermelha
      const mw = Math.min(w * 0.18, 150), fy = Math.round(cy - sz * 1.05);
      ctx.fillStyle = 'rgba(255,240,200,0.85)';
      ctx.fillRect(Math.round(w / 2 - mw), fy, Math.round(mw - 18), 2); ctx.fillRect(Math.round(w / 2 + 18), fy, Math.round(mw - 18), 2);
      ctx.fillStyle = '#2fb86a'; ctx.fillRect(Math.round(w / 2 - 14), fy - 3, 9, 6); ctx.fillRect(Math.round(w / 2 + 5), fy - 3, 9, 6);
      ctx.fillStyle = '#e5343c'; ctx.fillRect(Math.round(w / 2 - 4), fy - 4, 8, 8);
      ctx.fillStyle = '#ff8c8c'; ctx.fillRect(Math.round(w / 2 - 2), fy - 2, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars,
    drawFloor, drawables, drawLight, drawField, blockers, treeBase: treeBaseFn, gmaxStart, gmaxMove, setFury, isWall,
    drawVeil: true,
    get sprites() { return { clouds, gifts, bells, tree: treeCv, star: [starOn, starOff] }; },   // (depuração / preview)
    get active() { return !!C; },
    get center() { return C; }
  };
})();
