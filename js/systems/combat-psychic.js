/* ============ combat-psychic.js — código de combate propio de los ataques Psíquicos ============
 * combat.js lo llama como X.nombre(...). Se carga DESPUÉS de combat.js. (Psíquico no tenía código propio: nace sin migración.)
 * Hilo del tipo (docs/ataques/psiquico-fichas.md, «Mente Quebrada»): Confusión → Resonancia → Cosecha → Desvarío.
 *   `conf: n`  acumulaciones por golpe (por defecto 1; 0 no siembra)      `mindK`  k de la Resonancia (2 = golpe mental pesado)
 *   `reap: n`  el golpe gasta hasta n acumulaciones: +12 % por acumulación gastada
 *   Resonancia = G.TypeStatus.psychicMul (dressHit → X.psychicHit); Desvarío = X.desvario / X.desvTick (TypeStatus.applyLocal / tick).
 * Qué hay aquí:
 *   psychicHit / confAdd / confDurAdd / mindKAdd             Resonancia + Cosecha, Paz Mental, Masa Cósmica, syn_mind (pl.mindOpen)
 *   desvario / desvTick / forceDesv                          Desvarío (2 s, chasquido cada 0,6 s a ≤ 44 px; máx. 4 por jugador; carencia 5 s)
 *   psyProjHit                                               Confusión: la onda se parte · Poder Reserva evolucionado: el orbe estalla
 *   psySpiral / release                                      Psíquico evolucionado: los proyectiles giran 0,6 s y salen contra el más confuso
 *   mindAim / beamBounce                                     Psicorrayo: apunta al más confuso · evolucionado: rebota en el que desvaría
 *   psyTrail (campo 'ptrail')                                Psicocorte evolucionado: la vuelta deja un corte residual
 *   mindWave / mindWaveFx / psyPull                          Paranormal: iguala la Confusión · evolucionado: el pulso vuelve y atrae
 *   mistDrop (campo 'mist') / mistEnd                        Bola Neblina: niebla; evolucionada: implosiona al disiparse
 *   psyChain                                                 Psicochoque: la cadena pasa la Confusión (−1 por salto); evolucionado: bucle + Desvarío
 *   futureSight (campo 'fsight')                             Premonición: marca al más confuso y golpea donde estará
 *   blink / echoEnd (campo 'echo')                           Teletransporte: salto + eco que implosiona
 *   mindZone (campo 'mindzone')                              Espacio Raro: zona que frena y congela el reloj de la Confusión
 *   storedOrbs                                               Poder Reserva: orbes y daño según los potenciadores activos
 *   psyBuff                                                  Paz Mental / Masa Cósmica: halo
 *   drawPsyGround                                            dibujo de los campos (el visual puede aportar G.VFX.drawMistField, drawMindZone, drawPsyEcho, drawFutureMark, drawPsyTrail)
 * Cooperativo: bajo ghost todo es sólo visual (sin daño ni estado). `ghost` se lee SIEMPRE como C.ghost.
 */
(() => {
  const C = G.Combat.ctx;
  const { castLook, rad, foes, hit, fields, pending, statusK, shots, payload } = C;

  const alive = e => !!e && !e.dead && !e.eliminated;
  const isBoss = e => !!(e.uid || e.boss || e.legend || e.judge || e.invasion || e.finale);
  const bigFoe = e => isBoss(e) || !!e.elite;
  const foeOk = e => alive(e) && !e.uid && !e.capturable;
  const rand = (a, b) => G.U.rand(a, b);
  /** Llama al dibujo del visual si existe (G.FX.nombre). Devuelve true si existía. */
  function fx(name, ...a) {
    const f = G.FX && G.FX[name];
    if (typeof f !== 'function') return false;
    try { f.apply(G.FX, a); } catch (err) { console.error('[Psychic] FX.' + name, err); }
    return true;
  }
  /** Como fx(), pero devuelve lo que devuelve el visual (objeto que luego se apaga con FX.mistEnd / trickEnd / eyeMarkEnd) o null. */
  function fxr(name, ...a) {
    const f = G.FX && G.FX[name];
    if (typeof f !== 'function') return null;
    try { return f.apply(G.FX, a) || true; } catch (err) { console.error('[Psychic] FX.' + name, err); return true; }
  }
  const hasFx = name => !!(G.FX && typeof G.FX[name] === 'function');
  const kick = k => { if (!C.ghost && G.Camera && G.Camera.kick) G.Camera.kick(k); };
  /** Cambia campos del golpe (conf, reap) mientras corre fn: hit() / dressHit los leen de `m`. */
  function withM(m, over, fn) {
    const prev = {};
    for (const k in over) { prev[k] = m[k]; m[k] = over[k]; }
    try { return fn(); } finally { for (const k in over) { if (prev[k] === undefined) delete m[k]; else m[k] = prev[k]; } }
  }
  const DEF = id => G.Moves && G.Moves.BY_ID[id];
  const buffN = (pl, id) => { const s = pl && pl.buffSrc && pl.buffSrc[id]; return s && s.n > 0 ? s.n : 0; };
  const DESV_M = { id: 'desvario', name: 'Desvarío', type: 'psychic', cat: 'special', kind: 'desv', conf: 1, dealt: 0 };
  const BOSS_M = { id: 'desvario', name: 'Desvarío', type: 'psychic', cat: 'special', kind: 'desv', conf: 0, dealt: 0 };

  // ---------------- Resonancia + Cosecha (dressHit) ----------------
  /** Masa Cósmica: +0,10 al k de la Resonancia por acumulación. */
  function mindKAdd(pl) {
    const n = buffN(pl, 'cosmic-power');
    if (!n) return 0;
    const d = DEF('cosmic-power');
    return ((d && d.mindAdd) || 0.10) * n;
  }
  /** Masa Cósmica: +0,3 s de Confusión por acumulación; Mente abierta (syn_mind): +1 s por nivel. */
  function confDurAdd(pl) {
    const n = buffN(pl, 'cosmic-power');
    const d = DEF('cosmic-power');
    return (n ? ((d && d.confDur) || 0.3) * n : 0) + (pl && pl.mindOpen > 0 ? pl.mindOpen : 0);
  }
  /** Paz Mental: +0,2 acumulación de Confusión por golpe y por acumulación del buff (fracciones acumuladas). */
  function confAdd(pl, sk) {
    const n = buffN(pl, 'calm-mind');
    if (!n) return 0;
    const d = DEF('calm-mind');
    pl._confFrac = (pl._confFrac || 0) + ((d && d.confAdd) || 0.2) * n * (sk > 0 ? sk : 1);
    const k = Math.floor(pl._confFrac);
    pl._confFrac -= k;
    return k;
  }
  /** dressHit de combat.js: Resonancia (lee la Confusión ANTES de gastarla) y Cosecha. `ph` = proyectil (vuelta del Psicocorte). */
  function psychicHit(e, m, dmg, col, pl, ph, ghost) {
    const TS = G.TypeStatus;
    const k = (m.mindK > 0 ? m.mindK : 1) + (pl ? mindKAdd(pl) : 0);
    const pm = TS.psychicMul(e, k);
    dmg *= pm;
    if (pm > 1.15) {
      col = '#ff9fcf';
      const now = performance.now();
      if (!(now - (e._resT || 0) < 250)) { e._resT = now; fx('resonance', e.x, e.y, e.conf | 0); }
    }
    const back = !!(ph && ph.back);
    if (back && m.backMul) dmg *= m.backMul;
    const reap = back && m.reapBack ? m.reapBack : (m.reap || 0);
    if (reap > 0 && !ghost && e.conf > 0 && !e.remote) {
      const sp = Math.min(reap, e.conf);
      dmg *= 1 + 0.12 * sp;
      e.conf -= sp;
      if (e.conf <= 0) { e.conf = 0; e.confT = 0; }
      if (!fx('harvest', e.x, e.y, sp, { h: e.bodyH || 28 })) fx('confSpiral', e.x, e.y, sp, { reap: true, h: e.bodyH || 28 });
    }
    e._lastDmg = dmg;               // Desvarío: el chasquido es el 50 % del golpe que cerró el tope
    return { dmg, col };
  }
  /** Siembra n de Confusión con contexto (Desvarío necesita saber quién y con qué daño). */
  function seed(pl, m, e, n, dmg) {
    if (C.ghost || !foeOk(e) || !(n > 0) || !statusK(pl)) return;
    G.TypeStatus.seedConf(e, n, { pl, m, dmg: dmg || 0 }, confDurAdd(pl));
  }

  // ---------------- helpers de búsqueda ----------------
  /** El enemigo más confuso a ≤ R de (x, y) (empate: el más cercano). Sin ninguno confuso: el más cercano. */
  function mostConf(x, y, R, skip) {
    let best = null, bc = -1, bd = 1e12;
    for (const e of G.EnemyMgr.queryCircle(x, y, R)) {
      if (!foeOk(e) || (skip && skip.has(e))) continue;
      const c = e.conf | 0, d = G.U.dist2(x, y, e.x, e.y);
      if (c > bc || (c === bc && d < bd)) { bc = c; bd = d; best = e; }
    }
    return best;
  }
  /** Grupo más denso de enemigos a ≤ maxD de (x, y): { x, y, n } o null. */
  function denseSpot(x, y, maxD, cr) {
    const list = G.EnemyMgr.queryCircle(x, y, maxD).filter(foeOk).slice(0, 40);
    let best = null, bn = 0, bd = 1e12;
    for (const e of list) {
      let n = 0, sx = 0, sy = 0;
      for (const o of list) if (G.U.dist2(e.x, e.y, o.x, o.y) <= cr * cr) { n++; sx += o.x; sy += o.y; }
      const d = G.U.dist2(e.x, e.y, x, y);
      if (n > bn || (n === bn && d < bd)) { bn = n; bd = d; best = { x: sx / n, y: sy / n, n, e }; }
    }
    return best;
  }
  /** Empuja a e hacia (cx, cy) hasta `d` px (jefes y élites poco). Sin atravesar paredes. */
  function tug(e, cx, cy, d, minGap) {
    if (!foeOk(e) || e.remote) return;
    const dx = cx - e.x, dy = cy - e.y, len = Math.hypot(dx, dy);
    if (len < (minGap || 6)) return;
    const k = Math.min(d * (isBoss(e) ? 0.2 : e.elite ? 0.5 : 1), len - (minGap || 6));
    if (!(k > 0)) return;
    const nx = e.x + dx / len * k, ny = e.y + dy / len * k;
    if (G.World.isWall(nx, ny)) return;
    e.x = nx; e.y = ny;
  }
  function capFields(pl, kind, cap) {
    let n = 0;
    for (let i = fields.length - 1; i >= 0; i--) {
      const g = fields[i];
      if (g.kind !== kind || g.owner !== pl || g.gone) continue;
      if (++n > cap) { g.gone = true; if (g.fxo && g.fxEnd) fx(g.fxEnd, g.fxo); }
    }
  }

  // ---------------- Desvarío ----------------
  function desvario(e, hc, force) {
    if (C.ghost || !hc || !hc.pl || !foeOk(e)) return;
    const pl = hc.pl;
    if (pl.dead) return;
    if (!force && e._desvCd > 0) return;
    if (e.desvT > 0) return;
    const open = pl.mindOpen | 0;
    if (bigFoe(e)) {                                              // jefes y élites: un chasquido, no pierden el rumbo
      e._desvCd = 6;
      fx('desvario', e.x, e.y, 44, { boss: true });
      hit(pl, e, Math.max(4, hc.dmg || 0) * (1 + 0.3 * open), '#ff7fbf', 0, 0, 0, BOSS_M);
      return;
    }
    const set = pl._desvSet || (pl._desvSet = new Set());
    let act = 0;
    const nowMs = performance.now();
    for (const o of set) { if (alive(o) && o.desvT > 0 && nowMs - (o._desvAt || 0) < 8000) act++; else set.delete(o); }   // las que se fueron sin morir caducan
    if (act >= 4 && !force) return;
    e.desvT = 2 + open;
    e._desvO = pl;
    e._desvDmg = Math.max(4, (hc.dmg || 0) * 0.5) * (1 + 0.3 * open);
    e._desvTick = 0;
    e._desvAt = nowMs;
    set.add(e);
    fx('desvario', e.x, e.y, 44, { start: true });
  }
  /** Desvarío al instante, ignora el tope de 6 (bucle mental del Psicochoque evolucionado). */
  function forceDesv(pl, m, e, dmg) {
    if (!e || e.dead || !(e.conf > 0)) seed(pl, m, e, 1, dmg);
    desvario(e, { pl, m, dmg: dmg || 0 }, true);
  }
  function snap(e) {
    const pl = e._desvO, dmg = e._desvDmg;
    fx('desvario', e.x, e.y, 44, null);
    kick(0.04);
    for (const o of foes(pl, e.x, e.y, 44)) {
      if (o === e || !foeOk(o)) continue;
      hit(pl, o, dmg, '#ff7fbf', o.x - e.x, o.y - e.y, 0, DESV_M);
    }
    for (const p of G.World.propsInCircle(e.x, e.y, 44)) G.World.damageProp(p, dmg, '#ff7fbf');
  }
  function desvTick(e, dt) {
    const pl = e._desvO;
    e.desvT -= dt;
    if (!pl || pl.dead || e.dead) e.desvT = 0;
    if (e.desvT > 0) {
      e._desvTick -= dt;
      if (e._desvTick <= 0) {
        e._desvTick = 0.6;
        try { snap(e); } catch (err) { console.error('[Psychic] snap', err); }
      }
    }
    if (e.desvT <= 0) {
      e.desvT = 0; e._desvCd = 5;
      if (pl && pl._desvSet) pl._desvSet.delete(e);
    }
  }

  // ---------------- proyectiles ----------------
  /** Tras un acierto de proyectil psíquico: Confusión (se parte la onda) y Poder Reserva (el orbe estalla). */
  function psyProjHit(pl, p, e, sk, now) {
    const m = p.src;
    if (!m || p.ghost || e.dead && !e.desvT) return;
    if (m.split && !p._sp && !p._splitDone && e.conf >= 3) {
      p._splitDone = true;
      let live = 0;
      for (const q of G.Projectiles.all()) if (q._sp && q.owner === pl) live++;
      const ang = Math.atan2(p.vy || 0, p.vx || 1), sp = Math.hypot(p.vx, p.vy) * 0.9 || 220;
      for (let i = 0; i < 2 && live < 8; i++, live++) {
        const a = ang + (i ? 0.9 : -0.9);
        G.Projectiles.spawn(Object.assign(payload(m), {
          x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg: p.dmg * 0.5, r: Math.max(4, p.r * 0.7), life: 1.3,
          pierce: 0, color: p.color, homing: 5, hits: new Set([e.id]), vis: p.vis, ghost: false, owner: pl, _sp: 1, weave: 0, curl: 0
        }));
      }
      fx('waveSplit', e.x, e.y, ang);
    }
    if (m.id === 'confusion') fx('waveHit', e.x, e.y, Math.atan2(p.vy || 0, p.vx || 1));
    if (p.orb && m.orbBurst && !p.hidden && e.desvT > 0) orbBurst(pl, m, p, e, now);
  }
  /** Poder Reserva evolucionado: el orbe que toca a alguien en Desvarío se desprende y estalla (Cosecha); se rehace 2 s después. */
  function orbBurst(pl, m, p, e, now) {
    p.hidden = true;
    p.rebuildAt = (now || 0) + 2;
    const dmg = p.dmg * 1.2, R = 50 * C.radMul(pl);
    fx('orbBurst', p.x, p.y, R);
    kick(0.06);
    withM(m, { reap: m.burstReap || 3, conf: 0 }, () => {
      for (const o of foes(pl, p.x, p.y, R)) if (foeOk(o)) hit(pl, o, dmg, p.color, o.x - p.x, o.y - p.y, 0, m);
    });
    for (const pr of G.World.propsInCircle(p.x, p.y, R)) G.World.damageProp(pr, dmg, p.color);
  }
  /** Psíquico evolucionado: el proyectil gira alrededor del Pokémon (projectile.js, `spiral`) y sale contra el más confuso. */
  function psySpiral(pl, m, p, a) {
    p.spiral = m.spiral; p.spTot = m.spiral; p.spA = a; p.spDir = a;
    p.spV = Math.hypot(p.vx, p.vy); p.vx = 0; p.vy = 0;
    p.onRelease = q => release(m, q);
  }
  function release(m, p) {
    let ang = p.spDir;
    if (m.focus) {
      const best = mostConf(p.x, p.y, 340);
      if (best) { p.target = best; ang = Math.atan2(best.y - p.y, best.x - p.x); }
    }
    p.vx = Math.cos(ang) * p.spV; p.vy = Math.sin(ang) * p.spV;
  }

  // ---------------- Psicorrayo ----------------
  /** Apunta al más confuso dentro del alcance y de ±60° de la mira (antes de lanzar, así el aim viaja al cooperativo). */
  function mindAim(pl, m) {
    if (G.Settings.get('aim') === 'manual') return;
    const R = rad(pl, m) + 20;
    let best = null, bc = 0, bd = 1e12;
    pl._focusN = 0;
    for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, R)) {
      if (!foeOk(e) || !(e.conf > 0)) continue;
      const a = Math.atan2(e.y - pl.y, e.x - pl.x);
      const off = Math.abs(((a - pl.aim + Math.PI * 3) % 6.2832) - Math.PI);
      if (off > 1.05) continue;
      const d = G.U.dist2(pl.x, pl.y, e.x, e.y);
      if (e.conf > bc || (e.conf === bc && d < bd)) { bc = e.conf; bd = d; best = e; }
    }
    if (best) {
      pl.aim = Math.atan2(best.y - pl.y, best.x - pl.x);
      pl._focusN = bc;                                            // el visual pone el ojo en la punta con 4+ acumulaciones
    }
  }
  /** Psicorrayo evolucionado: si el rayo toca a un enemigo en Desvarío, rebota (60 %) hacia el más cercano aún no golpeado. */
  function beamBounce(pl, m, marked, dmg, col, vis, w) {
    const done = new Set(marked);
    let n = 0;
    for (const e of marked) {
      if (n >= 3) break;
      if (!(e.desvT > 0) || !alive(e)) continue;
      let best = null, bd = 220 * 220;
      for (const o of foes(pl, e.x, e.y, 220)) {
        if (done.has(o) || !foeOk(o)) continue;
        const d = G.U.dist2(e.x, e.y, o.x, o.y);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) continue;
      n++;
      done.add(best);
      const ang = Math.atan2(best.y - e.y, best.x - e.x), len = Math.sqrt(bd);
      G.FX.beam(e.x, e.y - (e.bodyH || 16) * 0.5, ang, len, Math.max(8, w * 0.6), col, vis);
      fx('rayBounce', e.x, e.y);
      hit(pl, best, dmg * 0.6, col, Math.cos(ang), Math.sin(ang), 0, m);
    }
  }

  // ---------------- Psicocorte: corte residual ----------------
  function psyTrail(pl, m, p, col, vis) {
    if (!m.backTrail) return;
    const drew = p._tx != null ? fx('cutTrail', p._tx, p._ty, p.x, p.y, 1, { w: 24 }) : hasFx('cutTrail');
    p._tx = p.x; p._ty = p.y;
    fields.push({ kind: 'ptrail', psyGround: true, drew, owner: pl, ghost: p.ghost, m, col, vis, x: p.x, y: p.y, r: 16, t: 0, life: 1, acc: 0.1 });
    capFields(pl, 'ptrail', 70);
  }
  /** Al dar la vuelta el Psicocorte: clarón blanco-cálido en el punto de retorno. */
  function bladeTurn(pl, m, p) { fx('bladeTurn', p.x, p.y, Math.atan2(p.vy || 0, p.vx || 1)); }
  function tickTrail(f, dt) {
    if (f.ghost || !f.owner || f.owner.dead) return false;
    f.acc -= dt;
    if (f.acc > 0) return false;
    f.acc = 0.5;
    const pl = f.owner, sk = statusK(pl);
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!foeOk(e)) continue;
      seed(pl, f.m, e, 1, 0);
      if (sk && e.applySlow) e.applySlow(Math.min(0.8, 0.2 * sk), 0.8);
    }
    return false;
  }

  // ---------------- Paranormal ----------------
  function mindWaveFx(pl, m, R, col, vis) { return fx('psiWave', pl.x, pl.y, R, { evo: !!m.pullBack }); }
  /** Iguala la Confusión de los atingidos a la media del grupo (sube, nunca baja). Evolucionado: el pulso vuelve 0,45 s después. */
  function mindWave(pl, m, list, R, col) {
    const hs = list.filter(foeOk);
    if (hs.length > 1) {
      let sum = 0;
      for (const e of hs) sum += e.conf | 0;
      const want = Math.round(sum / hs.length);
      const pts = [];
      for (const e of hs) {
        if ((e.conf | 0) < want) { seed(pl, m, e, want - (e.conf | 0), 0); pts.push({ x: e.x, y: e.y }); }
      }
      if (pts.length) fx('equalize', pts);
    }
    if (m.pullBack) pending.push({ t: 0.45, ghost: C.ghost, owner: pl, m, kind: 'x', fn: 'psyPull', R, col, dmg: m.dmg * pl.atkFor(m) * 0.8 });
  }
  function psyPull(it) {
    const pl = it.owner, m = it.m;
    if (!pl || pl.dead) return;
    fx('psiPull', pl.x, pl.y, it.R);
    if (it.ghost) return;
    kick(0.08);
    withM(m, { reap: m.backReap || 2, conf: 0 }, () => {
      for (const e of foes(pl, pl.x, pl.y, it.R)) {
        if (!foeOk(e)) continue;
        tug(e, pl.x, pl.y, Math.hypot(e.x - pl.x, e.y - pl.y) * 0.7, pl.r + e.r + 4);
        hit(pl, e, it.dmg, it.col, pl.x - e.x, pl.y - e.y, 0, m);
      }
    });
  }

  // ---------------- Bola Neblina ----------------
  function mistDrop(pl, p, e) {
    const m = p.src;
    if (!m || p._mist) return;
    p._mist = 1;
    const R = rad(pl, m) || 40, dur = m.dur || 2;
    const f = { kind: 'mist', psyGround: true, owner: pl, ghost: !!p.ghost, m, col: p.color, vis: p.vis, x: p.x, y: p.y, r: R, t: 0, life: dur,
                acc: 0.25, dmg: (m.mistDmg || 3) * pl.atkFor(m), endFn: m.mistCollapse ? 'mistEnd' : null, nodraw: false, fxEnd: 'mistEnd' };
    f.fxo = fxr('mistField', f.x, f.y, R, dur, { collapse: !!m.mistCollapse, evo: !!m.mistCollapse });
    f.nodraw = !!f.fxo;
    fields.push(f);
    capFields(pl, 'mist', 6);
  }
  function tickMist(f, dt) {
    if (f.ghost || !f.owner || f.owner.dead) return false;
    f.acc -= dt;
    if (f.acc > 0) return false;
    f.acc = 0.5;
    const pl = f.owner, m = f.m;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!foeOk(e)) continue;
      withM(m, { conf: (e.conf | 0) < 4 ? 1 : 0 }, () => hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m));
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
    return false;
  }
  /** Bola Neblina evolucionada: al disiparse implosiona (atrae 40 px) y revienta gastando la Confusión (Cosecha 3). */
  function mistEnd(f) {
    const pl = f.owner, m = f.m;
    if (!f.fxo) fx('mistCollapse', f.x, f.y, f.r, null);          // si el visual no llevaba la implosión ligada a la niebla
    if (f.ghost || !pl || pl.dead) return;
    kick(0.07);
    const dmg = m.dmg * pl.atkFor(m) * 1.5, R = f.r * 1.15;
    withM(m, { reap: 3, conf: 0 }, () => {
      for (const e of foes(pl, f.x, f.y, R)) {
        if (!foeOk(e)) continue;
        tug(e, f.x, f.y, 40, 6);
        hit(pl, e, dmg, f.col, f.x - e.x, f.y - e.y, 0, m);
      }
    });
    for (const p of G.World.propsInCircle(f.x, f.y, R)) G.World.damageProp(p, dmg, f.col);
  }

  // ---------------- Psicochoque ----------------
  function psyChain(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = C.reach(m, pl), manual = G.Settings.get('aim') === 'manual';
    let cur = manual ? C.alongAim(pl, R) : mostConf(pl.x, pl.y, R);
    if (!cur) return;
    const first = cur, jumpR = rad(pl, m), done = new Set();
    const n = Math.max(1, m.count | 0);
    let k = 1, prevConf = 1, last = null;
    const lift = e => e.y - (e.bodyH || 0) * 0.5;
    const pts = [];
    const strike = (e, kk) => {
      const tx = e.x, ty = lift(e);
      pts.push({ x: e.x, y: e.y, n: prevConf });
      if (C.ghost) return;
      const dmg = m.dmg * pl.atkFor(m) * kk;
      hit(pl, e, dmg, col, tx - pl.x, ty - pl.y, 0, m);
      const need = Math.max(1, prevConf - 1);
      if (alive(e) && need > 1) seed(pl, m, e, need - 1, dmg);
      prevConf = Math.max(1, e.conf | 0);
      pts[pts.length - 1].n = prevConf;
    };
    for (let i = 0; i < n && cur; i++) {
      done.add(cur.id);
      strike(cur, k);
      last = cur;
      k *= 0.85;
      let best = null, bd = jumpR * jumpR;
      for (const e of foes(pl, cur.x, cur.y, jumpR)) {
        if (done.has(e.id) || !foeOk(e)) continue;
        const d = G.U.dist2(cur.x, cur.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      cur = best;
    }
    if (m.loop && last && first !== last && alive(first)) strike(first, k);          // bucle mental: vuelve al primero
    if (m.forceDesv && last && !C.ghost && alive(last)) forceDesv(pl, m, last, m.dmg * pl.atkFor(m));
    if (!fx('psyChain', pts, { loop: !!(m.loop && pts.length > 2), forceDesv: !!m.forceDesv })) {      // sin visual propio: un rayo por salto
      let ax = pl.x, ay = pl.y - G.LIFT;
      for (const q of pts) { G.FX.beam(ax, ay, Math.atan2(q.y - ay, q.x - ax), Math.hypot(q.x - ax, q.y - ay), 10, col, vis); ax = q.x; ay = q.y; }
    }
    kick(0.05);
  }

  // ---------------- Premonición ----------------
  function futureSight(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1), R = rad(pl, m);
    const fall = (m.fall || 1.4) * (pl.meteorAdd ? 0.8 : 1);
    const reach = C.reach(m, pl);
    let list = [];
    if (G.Settings.get('aim') === 'manual') {
      const d = C.alongAim(pl, reach);
      if (d) list = [d];
    } else {
      const taken = new Set();
      for (let i = 0; i < n; i++) { const e = mostConf(pl.x, pl.y, reach, taken); if (!e) break; taken.add(e); list.push(e); }
    }
    for (let i = 0; i < n; i++) {
      const e = list[i];
      let x, y;
      if (e) {
        const dx = pl.x - e.x, dy = pl.y - e.y, len = Math.hypot(dx, dy) || 1;
        const v = Math.min(e.spd || 0, 240) * (1 - Math.min(0.85, e.slow || 0));
        x = e.x + dx / len * v * (m.predict || 0.8); y = e.y + dy / len * v * (m.predict || 0.8);
        if (G.World.isWall(x, y)) { x = e.x; y = e.y; }
        seed(pl, m, e, 1, 0);                                    // la marca: +1 Confusión
      } else {
        const a = pl.aim + rand(-0.2, 0.2);
        x = pl.x + Math.cos(a) * 140; y = pl.y + Math.sin(a) * 110;
      }
      const f = { kind: 'fsight', psyGround: true, owner: pl, ghost: C.ghost, m, col, vis, x, y, r: R, t: -i * 0.25, fall, dmg: m.dmg * pl.atkFor(m) };
      f.drew = !!fxr('eyeMark', x, y, fall + i * 0.25, { R, target: e || null });      // el visual cierra el anillo y llama a futureStrike solo
      fields.push(f);
    }
  }
  function tickFuture(f, dt) {
    if (f.t < f.fall) return false;
    const pl = f.owner, m = f.m;
    if (!f.drew && !fx('futureStrike', f.x, f.y, f.r)) { G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.35, 4); G.FX.burst(f.x, f.y - 6, f.col, 12, 170); }
    if (G.Camera.sees(f.x, f.y, 40)) { G.Audio.sfx('break'); kick(0.14); }
    if (f.ghost || !pl || pl.dead) return true;
    withM(m, { conf: 0 }, () => {
      for (const e of foes(pl, f.x, f.y, f.r)) hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
    });
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
    return true;
  }

  // ---------------- Teletransporte ----------------
  function blinkDest(pl, D) {
    let dx = pl.svx || 0, dy = pl.svy || 0;
    if (Math.hypot(dx, dy) < 25) {                                // parado: lejos del grupo más cercano
      let sx = 0, sy = 0, n = 0;
      for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, 220)) if (foeOk(e)) { sx += e.x - pl.x; sy += e.y - pl.y; n++; }
      if (n) { dx = -sx; dy = -sy; } else { dx = -Math.cos(pl.aim); dy = -Math.sin(pl.aim); }
    }
    const base = Math.atan2(dy, dx);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 2.0, -2.0]) {
      const ca = Math.cos(base + off), sa = Math.sin(base + off);
      let len = 0;
      for (let d = 8; d <= D; d += 8) {
        if (!G.World.isFree(pl.x + ca * d, pl.y + sa * d, pl.r * 0.8, true)) break;
        len = d;
      }
      if (len >= Math.min(60, D * 0.4) || off === 2.0) return { x: pl.x + ca * len, y: pl.y + sa * len, len };
    }
    return { x: pl.x, y: pl.y, len: 0 };
  }
  function echoAt(pl, m, x, y, col, vis) {
    const f = { kind: 'echo', psyGround: true, owner: pl, ghost: C.ghost, m, col, vis, x, y, r: m.echoPull || 90, t: 0, life: m.echo || 0.9,
                dmg: m.dmg * pl.atkFor(m), endFn: 'echoEnd' };
    f.drew = fx('teleEcho', x, y, f.r, f.life, null);                // el visual implosiona solo al terminar
    fields.push(f);
    capFields(pl, 'echo', 4);
  }
  function blink(pl, m) {
    const { col, vis } = castLook(pl, m);
    const D = rad(pl, m) || 170, ox = pl.x, oy = pl.y;
    const dst = blinkDest(pl, D);
    fx('rewarp', ox, oy, {});
    if (!C.ghost) {
      pl.x = dst.x; pl.y = dst.y;
      G.World.collide(pl);
      pl.invuln = Math.max(pl.invuln || 0, m.invuln || 0.35);
    }
    fx('rewarp', dst.x, dst.y, { in: true });
    echoAt(pl, m, ox, oy, col, vis);
    if (m.twinEcho) echoAt(pl, m, dst.x, dst.y, col, vis);
    kick(0.05);
  }
  /** El eco implosiona: atrae a los enemigos, los golpea y los confunde (conf del golpe: 2). */
  function echoEnd(f) {
    const pl = f.owner, m = f.m;
    if (!f.drew && !fx('teleImplode', f.x, f.y, f.r)) { G.FX.ring(f.x, f.y, f.r, 6, f.col, 0.3, 3); G.FX.burst(f.x, f.y - 6, f.col, 12, 150); }
    kick(0.08);
    if (f.ghost || !pl || pl.dead) return;
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!foeOk(e)) continue;
      tug(e, f.x, f.y, Math.hypot(e.x - f.x, e.y - f.y) * 0.8, 8);
      hit(pl, e, f.dmg, f.col, f.x - e.x, f.y - e.y, 0, m);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
  }

  // ---------------- Espacio Raro ----------------
  function mindZone(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m), dur = m.dur || 5;
    const sp = denseSpot(pl.x, pl.y, 220, R);
    const x = sp ? sp.x : pl.x + Math.cos(pl.aim) * 110, y = sp ? sp.y : pl.y + Math.sin(pl.aim) * 90;
    const f = { kind: 'mindzone', psyGround: true, owner: pl, ghost: C.ghost, m, col, vis, x, y, r: R, t: 0, life: dur, acc: 0, n: 0,
                beat: m.beatEvery || 0, dmg: m.dmg * pl.atkFor(m) };
    f.fxo = fxr('trickRoom', x, y, R, dur, { evo: !!m.zonePull });
    f.fxEnd = 'trickEnd';
    f.drew = !!f.fxo;
    fields.push(f);
    capFields(pl, 'mindzone', 3);
  }
  function tickZone(f, dt) {
    if (f.ghost) return false;
    const pl = f.owner, m = f.m;
    if (!pl || pl.dead) return true;
    if (m.zonePull) for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.r)) tug(e, f.x, f.y, 40 * dt, 14);
    if (f.beat > 0) {
      f.beatT = (f.beatT == null ? f.beat : f.beatT) - dt;
      if (f.beatT <= 0) {
        f.beatT = f.beat;
        fx('trickBeat', f.x, f.y, f.r);
        withM(m, { reap: m.beatReap || 3, conf: 0 }, () => {
          for (const e of foes(pl, f.x, f.y, f.r)) if (foeOk(e)) hit(pl, e, f.dmg * 1.3, f.col, e.x - f.x, e.y - f.y, 0, m);
        });
      }
    }
    f.acc -= dt;
    if (f.acc > 0) return false;
    f.acc = 0.4;
    f.n++;
    const sk = statusK(pl), cap = m.holdConf || 4;
    const sow = f.n % 2 === 1;                                    // +1 Confusión cada 0,8 s
    for (const e of foes(pl, f.x, f.y, f.r)) {
      if (!foeOk(e)) continue;
      e._confHold = 0.6;                                          // el reloj de la Confusión no corre mientras esté dentro
      withM(m, { conf: sow && (e.conf | 0) < cap ? 1 : 0 }, () => hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m));
      if (sk && !e.dead && e.applySlow) e.applySlow(Math.min(0.8, (m.slow || 0.4) * sk), 0.8);
    }
    for (const p of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(p, f.dmg, f.col);
    return false;
  }

  // ---------------- Poder Reserva ----------------
  /** Orbes extra (+1 por 5 acumulaciones de potenciadores, máx. +2) y daño (+4 % por acumulación, máx. +40 %); acumulaciones máx. 10. */
  function storedOrbs(pl, m, now) {
    let stacks = 0;
    if (pl.buffSrc) for (const id in pl.buffSrc) { const s = pl.buffSrc[id]; if (s && s.n > 0) stacks += s.n; }
    stacks = Math.min(10, stacks);
    const extra = Math.min(2, Math.floor(stacks / (m.storedStacks || 5)));
    const mul = 1 + Math.min(0.4, (m.storedDmg || 0.04) * stacks);
    if (extra > (pl._stoX | 0)) fx('orbBirth', pl.x, pl.y);
    pl._stoX = extra;
    return { extra, mul };
  }

  // ---------------- buffs ----------------
  function psyBuff(pl, m, col, vis) {
    const src = pl.buffSrc && pl.buffSrc[m.id];
    return fx(m.mindAdd ? 'gravRing' : 'mindHalo', pl, src ? src.n : 1, 0.4);
  }

  // ---------------- dibujo de los campos (suelo) ----------------
  function drawPsyGround(ctx, f, now, sk) {
    const V = G.VFX || {};
    const fade = Math.min(1, ((f.life || 9) - f.t) * 2.5, Math.max(0, f.t) * 6 + 0.001);
    if (f.kind === 'mist') {
      if (f.nodraw || f.drew) return;
      if (V.drawMistField) { V.drawMistField(ctx, f, now, sk, fade); return; }
      ctx.globalAlpha = 0.28 * fade * sk; ctx.fillStyle = '#9a86c4';
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.fill();
    } else if (f.kind === 'mindzone') {
      if (f.drew) return;
      if (V.drawMindZone) { V.drawMindZone(ctx, f, now, sk, fade); return; }
      ctx.globalAlpha = 0.18 * fade * sk; ctx.fillStyle = f.col;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 0.6 * fade * sk; ctx.strokeStyle = f.col; ctx.lineWidth = 2;
      for (let k = 0; k < 2; k++) {
        const rr = f.r * (0.45 + k * 0.4), a0 = -now * (2 - k * 0.7) + k * 2;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, rr, rr * 0.6, 0, a0, a0 + 3.4); ctx.stroke();
      }
    } else if (f.kind === 'echo') {
      if (f.drew) return;
      if (V.drawPsyEcho) { V.drawPsyEcho(ctx, f, now, sk, fade); return; }
      const u = Math.min(1, f.t / f.life);
      ctx.globalAlpha = 0.7 * sk; ctx.strokeStyle = f.col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (1 - u * 0.8), f.r * (1 - u * 0.8) * 0.6, 0, 0, 6.2832); ctx.stroke();
    } else if (f.kind === 'fsight') {
      if (f.drew || f.t < 0) return;
      if (V.drawFutureMark) { V.drawFutureMark(ctx, f, now, sk); return; }
      const u = Math.min(1, f.t / f.fall);
      ctx.globalAlpha = (0.2 + 0.4 * u) * sk; ctx.strokeStyle = f.col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = 0.25 * u * sk; ctx.fillStyle = f.col;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * u, f.r * u * 0.6, 0, 0, 6.2832); ctx.fill();
    } else if (f.kind === 'ptrail') {
      if (V.drawPsyTrail) { V.drawPsyTrail(ctx, f, now, sk, fade); return; }
      ctx.globalAlpha = 0.45 * fade * sk; ctx.fillStyle = '#ffd6ee';
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.55, 0, 0, 6.2832); ctx.fill();
    }
  }

  G.Combat.register({
    psychicHit, confAdd, confDurAdd, desvario: (e, hc) => desvario(e, hc, false), desvTick, psyProjHit, psySpiral,
    mindAim, beamBounce, psyTrail, bladeTurn, mindWave, mindWaveFx, psyPull, mistDrop, mistEnd, psyChain, futureSight, blink, echoEnd,
    mindZone, storedOrbs, psyBuff, drawPsyGround,
    fieldTick: { mist: tickMist, mindzone: tickZone, fsight: tickFuture, ptrail: tickTrail }
  });
  // API pública de la regla del tipo (levelup, pruebas): Desvarío forzado
  G.Combat.psy = { forceDesv, seed, mostConf };
})();
