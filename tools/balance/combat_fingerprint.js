/* combat_fingerprint.js — prueba de regresión del combate (en el navegador).
 *
 * Para cada ataque (nivel 5, y también evolucionado si evoluciona) lanza 10 s simulados
 * contra 10 enemigos quietos, con Math.random con semilla, y devuelve una "huella":
 * daño total, nº de golpes, máx. de campos / proyectiles y errores. Si una refactorización
 * de js/systems/combat*.js no cambia el comportamiento, la huella es IDÉNTICA.
 *
 * Uso (consola del navegador en http://127.0.0.1:5599/dev.html?dev, ya en el menú):
 *     const s = await fetch('tools/balance/combat_fingerprint.js').then(r => r.text());
 *     const fp = (0, eval)(s)();                 // objeto { id: huella }
 *     JSON.stringify(fp)                          // guardar / comparar con tools/balance/combat.fingerprint.json
 * Opciones: (0, eval)(s)({ only: ['gust'], seconds: 4 }).
 * Antes/después de una refactorización: await run.ab({ old: [...], new: [...] })  (ver run.ab abajo) → changed: [] si es idéntico.
 * (run.baseline / run.check existen, pero la base entre recargas de página NO es reproducible: usar run.ab.)
 */
(function () {
  function run(opt = {}) {
    const SECONDS = opt.seconds || 10, DT = 1 / 60, FRAMES = Math.round(SECONDS / DT);
    const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
    const realRandom = Math.random, realRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = () => 0;          // para el bucle real del juego
    if (!G.Game.player) G.Game.startRun();
    const pl = G.Game.player;
    const out = {};
    const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540;
    const ctx = cv.getContext('2d');
    const origHurt = G.Enemy.prototype.hurt;
    let dmgSum = 0, hitN = 0;
    G.Enemy.prototype.hurt = function (amount, ...r) { const hp0 = this.hp; const res = origHurt.call(this, amount, ...r); dmgSum += Math.max(0, hp0 - this.hp); hitN++; return res; };

    // Foto del jugador (primitivos + objetos planos, p. ej. buffs) para volver al mismo estado en cada prueba.
    const snap = {};
    for (const k of Object.keys(pl)) {
      const v = pl[k];
      if (v === null || typeof v !== 'object' && typeof v !== 'function') snap[k] = v;
      else if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) { try { snap[k] = structuredClone(v); } catch (e) { /* no clonable */ } }
    }
    const restorePlayer = () => { for (const k in snap) pl[k] = typeof snap[k] === 'object' && snap[k] !== null ? structuredClone(snap[k]) : snap[k]; };
    const reset = () => {
      restorePlayer();
      pl.dmgMoves = []; pl.bufMoves = [];
      G.Combat.clearFields(); G.Projectiles.clear(); G.FX.clear(); G.EnemyMgr.clear();
      pl.x = 0; pl.y = 0; pl.dead = false; pl.hp = pl.maxHp = 1e9; pl.invuln = 1e9; pl.aim = 0;
      const def = { dex: 19, hp: 1e7, spd: 0, dmg: 0, xp: 0, behavior: 'chase' };
      for (let i = 0; i < 10; i++) {
        const a = i * 0.6283 + 0.3, r = 70 + (i % 5) * 38;
        const e = new G.Enemy(def, Math.cos(a) * r, Math.sin(a) * r, { hp: 1, spd: 1, dmg: 1 });
        e.spd = 0; e.dmg = 0; G.EnemyMgr.add(e);
      }
      G.EnemyMgr.rebuildGrid();
    };
    const aim = () => {
      let best = null, bd = 1e12;
      for (const e of G.EnemyMgr.all()) { const d = (e.x - pl.x) ** 2 + (e.y - pl.y) ** 2; if (!e.dead && d < bd) { bd = d; best = e; } }
      pl.target = best; if (best) pl.aim = Math.atan2(best.y - pl.y, best.x - pl.x);
    };
    const sim = (id, evolved, ghost) => {
      Math.random = mulberry(hash(id + (evolved ? '#e' : '') + (ghost ? '#g' : '')));
      reset();
      const inst = G.Moves.instance(id, G.Moves.BY_ID[id].maxLvl);
      if (evolved) G.Moves.evolve(inst);
      (inst.kind === 'buff' ? pl.bufMoves : pl.dmgMoves).push(inst);
      dmgSum = 0; hitN = 0;
      let maxF = 0, maxP = 0, maxN = 0; const errs = [];
      const guard = (n, f) => { try { f(); } catch (e) { if (errs.length < 3) errs.push(n + ': ' + String(e && e.message || e).slice(0, 80)); } };
      if (ghost) guard('ghostCast', () => G.Combat.ghostCast(pl, inst));
      for (let f = 0; f < FRAMES; f++) {
        const t = f * DT;
        aim();
        if (!ghost) guard('tick', () => G.Combat.tick(DT, pl, t));
        guard('proj', () => G.Projectiles.update(DT, pl, G.EnemyMgr.all()));
        guard('resolve', () => G.Combat.resolve(DT, pl, t));
        guard('fields', () => G.Combat.updateFields(DT));
        guard('fx', () => G.FX.update(DT));
        G.EnemyMgr.rebuildGrid();
        if (f % 15 === 0) { guard('draw', () => { G.Combat.drawGroundFields(ctx); G.Combat.drawAirFields(ctx); G.Projectiles.draw(ctx); G.FX.draw(ctx); }); }
        maxF = Math.max(maxF, G.Combat.fieldCount); maxP = Math.max(maxP, G.Projectiles.all().length);
        maxN = Math.max(maxN, G.EnemyMgr.all().filter(e => e.hp < e.maxHp).length);
      }
      const hurtHp = G.EnemyMgr.all().reduce((s, e) => s + (e.maxHp - e.hp), 0);
      return { dmg: Math.round(dmgSum * 1000) / 1000, hp: Math.round(hurtHp * 1000) / 1000, hits: hitN, hurt: maxN, fields: maxF, proj: maxP, errs };
    };
    try {
      for (const def of G.Moves.ALL) {
        if (opt.only && !opt.only.includes(def.id)) continue;
        out[def.id] = { base: sim(def.id, false, false) };
        if (G.Moves.EVO[def.id]) out[def.id].evo = sim(def.id, true, false);
        out[def.id].ghost = sim(def.id, false, true);
      }
    } finally {
      G.Enemy.prototype.hurt = origHurt; Math.random = realRandom; window.requestAnimationFrame = realRaf;
      reset(); pl.dmgMoves = []; pl.bufMoves = [];
    }
    return out;
  }

  /** Resumen corto por ataque (un hash por cada variante) para guardar en el repo. */
  run.digest = fp => {
    const h = str => { let x = 5381; for (const c of str) x = (Math.imul(x, 33) ^ c.charCodeAt(0)) >>> 0; return x.toString(36); };
    const o = {};
    for (const id in fp) for (const k in fp[id]) o[id + '.' + k] = h(JSON.stringify(fp[id][k]));
    return o;
  };
  /** Base de referencia: dos pasadas; lo que difiera entre ellas es inestable y se ignora al comparar. */
  run.baseline = (opt = {}) => {
    const a = run.digest(run(opt)), b = run.digest(run(opt));
    const unstable = Object.keys(a).filter(k => a[k] !== b[k]);
    const digest = {}; for (const k in a) if (!unstable.includes(k)) digest[k] = a[k];
    return { seconds: opt.seconds || 10, unstable, digest };
  };
  /** Compara una pasada nueva con la base: devuelve la lista de variantes que cambiaron. */
  run.check = (base, opt = {}) => {
    const o = Object.assign({}, opt, { seconds: base.seconds });
    const diff = () => { const cur = run.digest(run(o)); return Object.keys(base.digest).filter(k => cur[k] !== base.digest[k]); };
    const d1 = diff();
    if (!d1.length) return d1;
    const d2 = diff();                  // algunos ataques oscilan al pasar de uno a otro: sólo cuenta lo que repite
    return d1.filter(k => d2.includes(k));
  };
  /**
   * Prueba A/B en la MISMA página (la base guardada entre recargas no es reproducible):
   *   await run.ab({ old: ['tools/out/combat.old.js'], new: ['js/systems/combat.js', 'js/systems/combat-grass.js'], seconds: 8 })
   * `old` y `new` son listas de scripts que redefinen G.Combat (el viejo: `git show HEAD:js/systems/combat.js > tools/out/combat.old.js`).
   * Devuelve las variantes que cambian de verdad (descarta las que ya oscilan entre dos pasadas del mismo código).
   */
  run.ab = async o => {
    const get = u => fetch(u, { cache: 'no-store' }).then(r => r.text());
    const srcs = { old: await Promise.all(o.old.map(get)), new: await Promise.all(o.new.map(get)) };
    const res = {};
    for (const w of ['old', 'new', 'old', 'new']) {
      for (const src of srcs[w]) (0, eval)(src);
      res[w + (res[w] ? '2' : '')] = run.digest(run({ seconds: o.seconds || 8 }));
    }
    const keys = Object.keys(res.old), cmp = (a, b) => keys.filter(k => res[a][k] !== res[b][k]);
    const flaky = new Set([...cmp('old', 'old2'), ...cmp('new', 'new2')]);
    return { flaky: [...flaky], changed: cmp('old', 'new').filter(k => !flaky.has(k)), total: keys.length };
  };
  return run;
})();
