/* ============ aurora-tundra.js — cenário do evento Charmander vs Suicune ============
 * "Tundra de la Aurora" (bioma G.Tiles.TUNDRA, definido em tiles.js). Só ativa na run do
 * evento semanal cujo `biome` é 'tundra'; fora dela nada muda. Molde: js/world/moon-valley.js.
 *
 * Técnica híbrida: autotile de chão/parede em código (tiles.js) + props e estampas de chão
 * de UM atlas PNG (assets/cenario/tundra-aurora.png, gerado por tools/make_tundra_atlas.py,
 * 128×64): pinheiros nevados, menir de gelo, capim com geada, cintilação/pegadas/rachaduras.
 * Sem atlas (falha de rede) os props saem pintados em código com a mesma paleta.
 *
 * Custo: props com as mesmas dimensões/pegada dos pintados; estampas só no bake do chunk;
 * ambiente = 1 drawImage de aurora pré-renderizada + até 24 flocos (fillRect), só com fx ≥ 1.
 *
 *   G.AuroraTundra.on()          verdadeiro na run do evento da tundra
 *   G.AuroraTundra.startBiome()  bioma de abertura da run (tundra no evento, 0 no resto)
 *   G.AuroraTundra.prop/stamp/draw  usados por tiles.js e game.js
 */
G.AuroraTundra = (() => {
  const BI = G.Tiles.TUNDRA;
  const SRC = 'assets/cenario/tundra-aurora.png';
  // x, y, w, h no atlas — igual a tools/make_tundra_atlas.py
  const TREES = [0, 1, 2, 3].map(i => [i * 30, 0, 30, 40]);
  const ROCKS = [0, 1].map(i => [i * 22, 40, 22, 17]);
  const GRASS = [0, 1].map(i => [44 + i * 20, 40, 20, 17]);
  const STAMPS = [0, 1, 2].map(i => [84 + i * 8, 40, 8, 8]);   // cintilação · pegadas · rachadura

  let atlas = null, state = 0;           // 0 carregando · 1 pronto · -1 falhou
  const cut = new Map();

  function on() {
    const W = G.WeekEvent;
    return !!(W && W.running() && W.cfg().biome === 'tundra');
  }
  function startBiome() { return on() ? BI : 0; }

  // Atlas pequeno (~3 KB): baixa já na carga, como o do vale, para o bake do spawn ter estampas.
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
  load();

  function crop(r) {
    const cv = document.createElement('canvas');
    cv.width = r[2]; cv.height = r[3];
    cv.getContext('2d').drawImage(atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    return cv;
  }

  /** Sprite de prop do atlas: canvas · null (atlas carregando) · false (sem arte para o tipo). */
  function prop(type, variant) {
    if (state === 0) load();
    if (state !== 1 && state !== -1) return null;
    if (state < 0) return false;
    let r = null;
    if (type === 'tree') r = TREES[variant % 4];
    else if (type === 'rock') r = ROCKS[variant ? 1 : 0];
    else if (type === 'grass') r = GRASS[variant ? 1 : 0];
    if (!r) return false;                 // baú, altar, manancial, armadilha: só paleta
    const k = type + '/' + (r[0] + ',' + r[1]);
    let cv = cut.get(k);
    if (!cv) { cv = crop(r); cut.set(k, cv); }
    return cv;
  }

  const H = (x, y, s) => G.U.hash(x, y, s);

  /** Estampas de chão no bake: ~8 por chunk, só em tile de chão cercado de chão. */
  function stamp(cv, tx0, ty0, n, at, seed) {
    if (state !== 1) return;
    const ctx = cv.getContext('2d');
    const T = G.Tiles.T;
    for (let j = 1; j < n - 1; j++) {
      for (let i = 1; i < n - 1; i++) {
        const tx = tx0 + i, ty = ty0 + j;
        if (H(tx, ty, seed + 911) < 0.965) continue;
        if (at(tx, ty) !== 'floor' || at(tx + 1, ty) !== 'floor' || at(tx - 1, ty) !== 'floor' ||
            at(tx, ty + 1) !== 'floor' || at(tx, ty - 1) !== 'floor') continue;
        const h = H(tx, ty, seed + 912);
        const r = STAMPS[h < 0.5 ? 0 : h < 0.8 ? 1 : 2];    // mais cintilação, menos rachadura
        ctx.drawImage(atlas, r[0], r[1], r[2], r[3], i * T + 4, j * T + 4, r[2], r[3]);
      }
    }
  }

  // ---------------- ambiente: aurora + neve caindo, só fx ≥ 1 ----------------
  const AW = 256, AH = 96;
  let aurora = null;
  function makeAurora() {
    // 2 períodos lado a lado: 1 drawImage com recorte deslocado dá a rolagem sem emenda.
    // As mesmas cores da skin Aurora Boreal (verde → ciano → violeta).
    const cv = document.createElement('canvas'); cv.width = AW * 2; cv.height = AH;
    const c = cv.getContext('2d');
    const bands = [['#5cf0b0', 0.22, 15], ['#5ad8ff', 0.46, 12], ['#9a7bff', 0.70, 13]];
    for (const [col, yy, amp] of bands) {
      for (let x = 0; x < AW * 2; x++) {
        const w = Math.sin(x / AW * 6.2832 * 2 + yy * 9) * amp + Math.sin(x / AW * 6.2832 * 3 + yy * 4) * amp * 0.4;
        const y = AH * yy + w;
        const g = c.createLinearGradient(0, y - 24, 0, y + 24);
        g.addColorStop(0, col + '00'); g.addColorStop(0.5, col + 'b0'); g.addColorStop(1, col + '00');
        c.fillStyle = g; c.fillRect(x, y - 24, 1, 48);
      }
    }
    return cv;
  }
  const NF = 24;
  let fl = null;
  function initFlakes() {
    fl = [];
    for (let i = 0; i < NF; i++) fl.push({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28, v: 0.03 + Math.random() * 0.04, s: Math.random() < 0.3 ? 3 : 2 });
  }
  let clock = 0;

  function draw(ctx, w, h, dt) {
    if (!on()) return;
    if (G.RegionBoss && G.RegionBoss.active) return;   // arena do Suicune: a aurora é a do aurora-lake-fx
    const fx = G.Settings ? G.Settings.fx : 2;
    if (fx < 1) return;
    dt = dt || 0.016;
    clock += dt;
    if (!aurora) aurora = makeAurora();
    if (!fl) initFlakes();
    // aurora: mais presente que no vale (é o tema), ciclo de ~60 s, nunca forte demais.
    const pulse = 0.5 + 0.5 * Math.sin(clock * 0.105 - 1.2);
    const a = 0.08 + 0.12 * pulse;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = a;
    const sx = ((clock * 7) % AW);
    ctx.drawImage(aurora, sx, 0, AW, AH, 0, 0, w, h * 0.45);
    // neve caindo: 12 flocos em fx 1, 24 em fx 2
    const n = fx >= 2 ? NF : 12;
    ctx.fillStyle = '#eef7ff';
    for (let i = 0; i < n; i++) {
      const f = fl[i];
      f.y += f.v * dt;
      f.x += Math.sin(clock * 0.8 + f.p) * 0.006 * dt - 0.004 * dt;   // vento norte, leve
      if (f.y > 1) { f.y -= 1; f.x = Math.random(); }
      if (f.x < 0) f.x += 1; else if (f.x > 1) f.x -= 1;
      ctx.globalAlpha = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(clock * 1.7 + f.p * 3));
      ctx.fillRect(Math.round(f.x * w), Math.round(f.y * h), f.s, f.s);
    }
    ctx.restore();
  }

  return { BI, on, startBiome, prop, stamp, draw, get ready() { return state; } };
})();
