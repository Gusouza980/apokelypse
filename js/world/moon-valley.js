/* ============ moon-valley.js — cenário do evento Koffing vs Cresselia ============
 * "Valle de la Luna Nueva" (bioma G.Tiles.MOON, definido em tiles.js). Só ativa na run do
 * evento semanal; fora dela nada muda. Plano: docs/plans/2026-11-25-cenario-evento-lua-nova.md
 *
 * Técnica híbrida: autotile de chão/parede em código (tiles.js) + props e estampas de chão
 * de UM atlas PNG (assets/cenario/lua-nova.png, gerado por tools/make_moon_atlas.py, 128×64).
 * Sem atlas (falha de rede) os props saem pintados em código com a mesma paleta.
 *
 * Regras de custo: props = mesmas dimensões/pegada dos pintados (colisão e densidade vêm de
 * world.js e não mudam); estampas só no bake do chunk; ambiente = 1 drawImage de aurora
 * pré-renderizada + até 24 vaga-lumes (fillRect), só com fx ≥ 1.
 *
 *   G.MoonValley.on()          verdadeiro na run do evento
 *   G.MoonValley.startBiome()  bioma de abertura da run (vale no evento, 0 no resto)
 *   G.MoonValley.prop/stamp/draw  usados por tiles.js e game.js
 */
G.MoonValley = (() => {
  const BI = G.Tiles.MOON;
  const SRC = 'assets/cenario/lua-nova.png';
  // x, y, w, h no atlas — igual a tools/make_moon_atlas.py
  const TREES = [0, 1, 2, 3].map(i => [i * 30, 0, 30, 40]);
  const ROCKS = [0, 1].map(i => [i * 22, 40, 22, 17]);
  const GRASS = [0, 1].map(i => [44 + i * 20, 40, 20, 17]);
  const LILIES = [0, 1, 2].map(i => [84 + i * 8, 40, 8, 8]);

  let atlas = null, state = 0;           // 0 carregando · 1 pronto · -1 falhou
  const cut = new Map();                  // "tipo/variante" -> canvas recortado (1× por tipo)

  function load() {
    try {
      const im = new Image();
      im.onload = () => { atlas = im; state = 1; };
      im.onerror = () => { state = -1; };
      im.src = SRC;
    } catch (e) { state = -1; }
  }
  load();

  function on() {
    const r = G.Tiers && G.Tiers.run;
    return !!(r && r.event && G.WeekEvent && G.WeekEvent.running() && G.WeekEvent.cfg().biome === 'moon');
  }
  function startBiome() { return on() ? BI : 0; }

  function crop(r) {
    const cv = document.createElement('canvas');
    cv.width = r[2]; cv.height = r[3];
    cv.getContext('2d').drawImage(atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
    return cv;
  }

  /** Sprite de prop do atlas: canvas · null (atlas carregando) · false (sem arte para o tipo). */
  function prop(type, variant) {
    if (state === 0) return null;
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

  /** Estampas de chão (lírios-lua) no bake: ~8 por chunk, só em tile de chão cercado de chão. */
  function stamp(cv, tx0, ty0, n, at, seed) {
    if (state !== 1) return;
    const ctx = cv.getContext('2d');
    const T = G.Tiles.T;
    for (let j = 1; j < n - 1; j++) {
      for (let i = 1; i < n - 1; i++) {
        const tx = tx0 + i, ty = ty0 + j;
        if (H(tx, ty, seed + 811) < 0.968) continue;
        if (at(tx, ty) !== 'floor' || at(tx + 1, ty) !== 'floor' || at(tx - 1, ty) !== 'floor' ||
            at(tx, ty + 1) !== 'floor' || at(tx, ty - 1) !== 'floor') continue;
        const r = LILIES[Math.floor(H(tx, ty, seed + 812) * 3)];
        ctx.drawImage(atlas, r[0], r[1], r[2], r[3], i * T + 4, j * T + 4, r[2], r[3]);
      }
    }
  }

  // ---------------- ambiente (F5): aurora + vaga-lumes, só fx ≥ 1 ----------------
  const AW = 256, AH = 96;
  let aurora = null;
  function makeAurora() {
    // 2 períodos lado a lado: 1 drawImage com recorte deslocado dá a rolagem sem emenda.
    const cv = document.createElement('canvas'); cv.width = AW * 2; cv.height = AH;
    const c = cv.getContext('2d');
    const bands = [['#5cf0b0', 0.20, 14], ['#ff8ad8', 0.45, 11], ['#9a7bff', 0.70, 13]];
    for (const [col, yy, amp] of bands) {
      for (let x = 0; x < AW * 2; x++) {
        const w = Math.sin(x / AW * 6.2832 * 2 + yy * 9) * amp + Math.sin(x / AW * 6.2832 * 3 + yy * 4) * amp * 0.4;
        const y = AH * yy + w;
        const g = c.createLinearGradient(0, y - 22, 0, y + 22);
        g.addColorStop(0, col + '00'); g.addColorStop(0.5, col + 'aa'); g.addColorStop(1, col + '00');
        c.fillStyle = g; c.fillRect(x, y - 22, 1, 44);
      }
    }
    return cv;
  }
  const FF = 24;
  let ff = null;
  function initFF() {
    ff = [];
    for (let i = 0; i < FF; i++) ff.push({ x: Math.random(), y: Math.random(), p: Math.random() * 6.28, s: 0.01 + Math.random() * 0.02 });
  }
  let clock = 0;

  function draw(ctx, w, h, dt) {
    if (!on()) return;
    const fx = G.Settings ? G.Settings.fx : 2;
    if (fx < 1) return;
    clock += dt || 0.016;
    if (!aurora) aurora = makeAurora();
    if (!ff) initFF();
    // aurora: passa de longe em longe (ciclo de ~100 s), nunca forte: é só decoração.
    const pulse = Math.max(0, Math.sin(clock * 0.0628 - 1.2));
    const a = 0.05 + 0.13 * pulse * pulse;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = a;
    const sx = ((clock * 6) % AW);
    ctx.drawImage(aurora, sx, 0, AW, AH, 0, 0, w, h * 0.45);
    ctx.globalAlpha = 1;
    // vaga-lumes: 12 em fx 1, 24 em fx 2
    const n = fx >= 2 ? FF : 12;
    for (let i = 0; i < n; i++) {
      const f = ff[i];
      f.x += Math.cos(f.p + clock * 0.4) * f.s * (dt || 0.016); f.y += Math.sin(f.p * 1.7 + clock * 0.33) * f.s * (dt || 0.016);
      if (f.x < 0) f.x += 1; else if (f.x > 1) f.x -= 1;
      if (f.y < 0) f.y += 1; else if (f.y > 1) f.y -= 1;
      const tw = 0.5 + 0.5 * Math.sin(clock * 2 + f.p * 3);
      ctx.fillStyle = tw > 0.5 ? '#c9f2e2' : '#7fe6b8';
      ctx.globalAlpha = 0.25 + tw * 0.5;
      ctx.fillRect(Math.round(f.x * w), Math.round(f.y * h), 2, 2);
    }
    ctx.restore();
  }

  return { BI, on, startBiome, prop, stamp, draw, get ready() { return state; } };
})();
