/* ============ spawner.js — oleadas, jefes y shinies ============
 * Los enemigos aparecen en un anillo justo fuera de la vista, así que nunca
 * se materializan en pantalla. Cada ~45 s hay una "marea": una avalancha
 * concentrada desde un lado concreto, para romper el ritmo.
 *
 * Cada enemigo tiene 1/4096 de salir shiny (como en los juegos clásicos).
 * Una run mata 1.500–4.000, así que sale uno cada 1–3 partidas.
 *
 * Cooperativo (sólo en el anfitrión): aparecen alrededor de un jugador vivo
 * al azar, fuera de la vista de TODOS, y hay más y más fuertes según cuántos
 * jugáis (ver G.Coop.scaleRate / scaleHp / scaleDmg).
 */
G.Spawner = (() => {
  // Tope de enemigos a la vez (antes 420: con tantos se ralentizaba). Cuando
  // se llega al tope, los que siguen saliendo son "élite" (más vida, daño y
  // experiencia), así la dificultad no baja.
  const BASE_CAP = 64, ELITE_FROM = 0.85;
  let capDev = 0;   // ?dev laboratorio de rendimiento: tope de prueba (0 = normal)
  // Prueba con jugadores: el tope depende de la dificultad (id 0 Fácil, 1 Normal, 2 Difícil). Endless y el
  // resto siguen con BASE_CAP. Hyper/Ultra multiplican este valor por 1,5 (enemyCapMul).
  const CAP_BY_DIFF = { 0: 64, 1: 96, 2: 128 };
  function baseCap() { const r = G.Tiers && G.Tiers.run; return (r && CAP_BY_DIFF[r.id]) || BASE_CAP; }
  function cap() { if (capDev) return capDev; return Math.round(baseCap() * ((G.Tiers && G.Tiers.enemyCapMul) ? G.Tiers.enemyCapMul() : 1)); }
  // Menos Pokémon pero más fuertes (la pantalla no se satura): salen ~24% de
  // los de antes, cada uno con más vida, daño y experiencia.
  const DENSITY = 0.24, DMG_K = 2.4, XP_K = 5.6;
  // Tras jugar de cría (17-10-2026): al principio más blandos y menos daño;
  // hacia el minuto 6 la vida extra ya es ×5 y el daño el de siempre.
  const hpK = t => 2.4 + Math.min(2.6, t / 140);
  const dmgK = t => 1.7 + Math.min(DMG_K - 1.7, t / 210);
  // Picos extra de vida (min 9…30): ×8 al min 30, además de scale/hpK.
  const HP_MILE = [[540, 2.167], [720, 3.333], [900, 4.5], [1200, 5.667], [1500, 6.833], [1800, 8]];
  function milestoneHpMul(t) {
    if (t < HP_MILE[0][0]) return 1;
    if (t >= HP_MILE[HP_MILE.length - 1][0]) return HP_MILE[HP_MILE.length - 1][1];
    for (let i = 0; i < HP_MILE.length; i++) {
      if (t < HP_MILE[i][0]) {
        const lo = i ? HP_MILE[i - 1] : [0, 1];
        const hi = HP_MILE[i];
        const f = (t - lo[0]) / (hi[0] - lo[0]);
        return lo[1] + (hi[1] - lo[1]) * f;
      }
    }
    return 8;
  }
  const SHINY_RATE = 1 / 4096;
  const CHAMP_FROM = 120, CHAMP_P = 0.035, CHAMP_MAX = 3;
  const ROLE_FROM = 120, ROLE_P = 0.03;
  const ROLE_CAP = { healer: 2, shielder: 2, summoner: 2, runner: 4, bomber: 3 };
  const ROLE_PLAIN = { chase: 1, charger: 1, ranged: 1, tank: 1 };
  let acc = 0, bossIdx = 0, surgeT = 50, announce = null, announceT = 0, preloadT = 0;
  let forceShiny = 0;           // para pruebas: los N próximos salen shiny
  let forceChamp = null;        // ?dev: el próximo spawn sale campeón con este id
  let wantElite = null;         // spawnElite: el próximo spawnOne sale como élite ({ ids })
  let forceRole = null;         // ?dev: el próximo plain sale con este papel
  let fireT = 14;               // Volcán: zona de fuego en el suelo

  function reset() {
    acc = 0; bossIdx = 0; surgeT = 50; announce = null; announceT = 0; preloadT = 0;
    forceChamp = null; wantElite = null; fireT = 14;
    G.Elite.reset();
  }

  function champCount() {
    return G.EnemyMgr.all().filter(e => e.champ && !e.dead).length;
  }

  function pickChamp() {
    const bag = [];
    const src = (G.Enemy && G.Enemy.CHAMP) || {};
    for (const id in src) {
      if (id === 'heal' && G.Enemies.NO_HEAL) continue;   // TEMPORAL: ver NO_HEAL en data/enemies.js
      const w = src[id].w || 1;
      for (let i = 0; i < w; i++) bag.push(id);
    }
    return bag.length ? G.U.pick(bag) : 'shield';
  }

  function overworldBiome() {
    if (!G.World || G.World.biome == null) return -1;
    const cap = (G.Tiles && G.Tiles.ARENA) || 3;
    return G.World.biome < cap ? G.World.biome % 3 : -1;
  }

  /** Tras sortear la marea: elenco + Idle/Walk del tramo que viene. */
  function rollCast(theme, t) {
    G.Enemies.rollRun(theme, t || 0);
    if (G.Sprites && G.Sprites.preload)
      G.Sprites.preload(G.Enemies.upcomingDex(t || 0, 80), 8000, false, ['Idle', 'Walk']);
  }

  /** Enemigos por segundo según el minuto de la run. */
  function rate(t) {
    const ev = (G.Events && G.Events.spawnMul) ? G.Events.spawnMul : 1;
    return (1.6 + t * 0.028 + Math.pow(t / 60, 1.6) * 0.5) * DENSITY * (G.Tiers ? G.Tiers.spawnMul() : 1) * ev;
  }

  function ringPoint(pl, angle) {
    const d = G.Camera.outerRadius() + G.U.rand(10, 70);
    return [pl.x + Math.cos(angle) * d, pl.y + Math.sin(angle) * d * 0.9];
  }

  let players = [];

  /** ¿Lo vería algún jugador? (para no aparecer delante de nadie) */
  function seenByAnyone(x, y) {
    const r = G.Camera.outerRadius() - 30;
    return players.some(o => G.U.dist2(o.x, o.y, x, y) < r * r);
  }

  /** Punto del anillo donde quepa: no dentro de paredes ni en el agua. */
  function freePoint(pl, angle, flying) {
    for (let i = 0; i < 8; i++) {
      const a = angle + (i === 0 ? 0 : G.U.rand(-0.9, 0.9));
      const [x, y] = ringPoint(pl, a);
      if (players.length > 1 && seenByAnyone(x, y)) continue;
      if (flying || G.World.isFree(x, y, 14)) return [x, y];
    }
    return null;
  }

  /** Jugador alrededor del que sale el siguiente enemigo. */
  function anchor() {
    const alive = players.filter(o => !o.dead);
    return alive.length ? G.U.pick(alive) : players[0];
  }

  function scaled(sc, k) { return k === 1 ? sc : Object.assign({}, sc, { hp: sc.hp * k }); }

  function isFlyer(def) { return G.Sprites.hovers(def.dex); }

  function rollShiny(dex) {
    if (!G.Sprites.hasShiny(dex)) return false;
    if (forceShiny > 0) { forceShiny--; return true; }
    const bonus = (G.Trainer.run && G.Trainer.run.shinyBonus) || 0;
    const mul = (G.PItems && G.DB && G.DB.save) ? G.PItems.runMult(G.DB.save) : 1;
    return Math.random() < (SHINY_RATE + bonus) * mul;
  }

  function spawnOne(pl, t, angle) {
    let bag = G.Enemies.bagAt(t);
    if (overworldBiome() === 1 && Math.random() < 0.35) {
      const ranged = bag.filter(d => d.behavior === 'beamer' || d.behavior === 'zoner' || d.behavior === 'fan');
      if (ranged.length) bag = ranged;
    }
    const def = G.U.pick(bag);
    const pt = freePoint(pl, angle == null ? Math.random() * 6.2832 : angle, isFlyer(def));
    if (!pt) return null;
    const shiny = rollShiny(def.dex);
    const e = new G.Enemy(def, pt[0], pt[1], scaled(G.Enemies.scale(t), G.Coop.scaleHp(players.length) * hpK(t) * milestoneHpMul(t)));
    e.dmg *= dmgK(t) * G.Coop.scaleDmg(players.length);
    e.xp = Math.round(e.xp * XP_K);
    if (G.EnemyMgr.count >= cap() * ELITE_FROM) { e.packed = true; e.maxHp = e.hp = Math.round(e.maxHp * 1.6); e.dmg *= 1.25; e.xp = Math.round(e.xp * 1.6); }
    if (shiny) e.makeShiny();
    if (G.Events.golden) e.makeGolden();
    const want = forceChamp;
    forceChamp = null;
    const el = wantElite;
    wantElite = null;
    if (el) {
      G.Elite.dress(e, t);
      if (el.ids) G.Elite.dressRemote(e, el.ids);
    } else if (!e.boss && def.behavior !== 'thief' &&
        (want || (t >= CHAMP_FROM && champCount() < CHAMP_MAX && Math.random() < CHAMP_P))) {
      e.makeChamp(want || pickChamp());
    }
    tryWildRole(e, t);
    G.EnemyMgr.add(e);
    if (shiny) {
      say('¡Un ' + e.name + ' shiny anda cerca!', 3.4);
      G.Audio.sfx('shiny');
    }
    return e;
  }

  /**
   * Papel extra en el individuo. Apoyo y corredor/bomba se sortean aparte
   * (Fácil baja sólo el apoyo vía supportMul) y un spawn no lleva los dos.
   * No corre en jefe. Si ya es campeón, no pisa el anillo.
   */
  function tryWildRole(e, t) {
    if (!e || e.boss || e.champ || e.elite || e.behavior === 'thief' || !ROLE_PLAIN[e.behavior]) return;
    const forced = forceRole;
    if (forced) {
      forceRole = null;
      if (ROLE_CAP[forced] && !(forced === 'healer' && G.Enemies.NO_HEAL) && roleAlive(forced) < ROLE_CAP[forced]) e.applyWildRole(forced);
      return;
    }
    if (t < ROLE_FROM) return;
    const mul = (G.Tiers && G.Tiers.supportMul) ? G.Tiers.supportMul() : 1;
    const sup = ['healer', 'shielder', 'summoner'].filter(id => !(id === 'healer' && G.Enemies.NO_HEAL) && roleAlive(id) < ROLE_CAP[id]);
    const oth = ['runner', 'bomber'].filter(id => roleAlive(id) < ROLE_CAP[id]);
    const hitSup = sup.length && Math.random() < ROLE_P * mul;
    const hitOth = oth.length && Math.random() < ROLE_P;
    if (hitSup && hitOth) e.applyWildRole(Math.random() < 0.5 ? G.U.pick(sup) : G.U.pick(oth));
    else if (hitSup) e.applyWildRole(G.U.pick(sup));
    else if (hitOth) e.applyWildRole(G.U.pick(oth));
  }

  function roleAlive(id) {
    return G.EnemyMgr.all().filter(o => o.behavior === id && !o.dead).length;
  }

  function spawnBoss(pl, t, b) {
    const [x, y] = ringPoint(pl, Math.random() * 6.2832);
    const e = new G.Enemy(b, x, y, scaled(G.Enemies.bossScale(t), G.Coop.scaleHp(players.length) * milestoneHpMul(t) * (players.length > 1 ? 1.4 : 1)), true);
    e.dmg *= G.Coop.scaleDmg(players.length);
    if (rollShiny(b.dex)) e.makeShiny();
    G.EnemyMgr.add(e);
    say('¡' + e.name + (e.shiny ? ' shiny' : '') + ' salvaje apareció!', 3.2);
    G.Camera.kick(1.1);
    G.Audio.sfx('boss');
    return e;
  }

  /** @param who  el jugador o la lista de jugadores (cooperativo) */
  function update(dt, who, t) {
    players = Array.isArray(who) ? who : [who];
    if (G.Rift.exclusive) players = players.filter(p => !G.Rift.holds(p));
    if (announceT > 0) announceT -= dt;
    // En la arena de la grieta no sale nada más (y el reloj de jefes espera).
    // En la Sentencia de Arceus, sólo sus legendarios (systems/judgment.js).
    if (G.Rift.inArena || G.Judgment.active || (G.RegionBoss && G.RegionBoss.active) || (G.Invasion && G.Invasion.active)) return;

    // Precarga lo que va a salir en el próximo minuto.
    preloadT -= dt;
    if (preloadT <= 0) { preloadT = 10; G.Sprites.preload(G.Enemies.upcomingDex(t, 60), 8000, false, ['Idle', 'Walk']); }

    // --- jefes ---
    const b = G.Enemies.BOSSES[bossIdx];
    if (b && t >= b.at) {
      if (b.dex) spawnBoss(anchor(), t, b);
      bossIdx++;
    } else if (b === null) {
      bossIdx++;
    }

    // Combate de jefe: las oleadas bajan al 25% y no hay mareas, para que el
    // jefe sea un momento propio y se le pueda apuntar entre la multitud.
    const bossFight = G.EnemyMgr.bossAlive();
    G.Elite.update(dt, players, t, bossFight);

    // --- goteo normal ---
    if (G.EnemyMgr.count < cap()) {
      acc += rate(t) * G.Coop.scaleRate(players.length) * (bossFight ? 0.25 : 1) * dt;
      let n = Math.floor(acc);
      acc -= n;
      while (n-- > 0 && G.EnemyMgr.count < cap()) spawnOne(anchor(), t);
    }

    // --- marea ---
    if (!bossFight) surgeT -= dt;
    if (surgeT <= 0) {
      surgeT = G.U.rand(38, 56);
      const base = Math.random() * 6.2832;
      const target = anchor();
      const n = Math.min(cap() - G.EnemyMgr.count, Math.round((14 + Math.floor(t / 22)) * G.Coop.scaleRate(players.length) * 0.4 * (G.Tiers ? G.Tiers.spawnMul() : 1)));
      for (let i = 0; i < n; i++) spawnOne(target, t, base + G.U.rand(-0.55, 0.55));
      say('¡Marea de Pokémon!', 2.2);
      G.Audio.sfx('surge');
    }

    // Volcán: residual de fuego cerca de un jugador vivo.
    if (!bossFight && overworldBiome() === 2 && G.Hazards) {
      fireT -= dt;
      if (fireT <= 0) {
        fireT = 14;
        const pl = anchor();
        if (pl && !pl.dead) {
          const a = Math.random() * 6.2832, d = G.U.rand(40, 90);
          G.Hazards.add({
            kind: 'zone',
            x: pl.x + Math.cos(a) * d,
            y: pl.y + Math.sin(a) * d * 0.8,
            r: 38, delay: 0.9, type: 'fire', color: '#ff8d3d',
            dmg: 10 + Math.floor(t / 50), neutral: true
          });
        }
      }
    }
  }

  /** Un élite con afijos, fuera de la vista. `ids` fuerza los afijos (pruebas). */
  function spawnElite(t, ids) {
    const pl = anchor() || G.Game.player;
    if (!pl) return null;
    wantElite = { ids: ids || null };
    const e = spawnOne(pl, t);
    wantElite = null;
    return e;
  }

  /** Unos cuantos de golpe desde un lado (al empezar una horda). */
  function burst(n) {
    const base = Math.random() * 6.2832, target = anchor() || G.Game.player, t = G.Game.st.time;
    for (let i = 0; i < n && G.EnemyMgr.count < cap() + 10; i++) spawnOne(target, t, base + G.U.rand(-0.6, 0.6));
  }

  /**
   * Un rezagado vuelve a salir por delante del jugador (hacia donde corre),
   * fuera de la vista. Devuelve false si no hay sitio (entonces se quita).
   */
  function ahead(e, pl) {
    if (!players.length) players = [pl];
    const sp = Math.hypot(pl._vx || 0, pl._vy || 0);
    const a0 = sp > 20 ? Math.atan2(pl._vy, pl._vx) : Math.random() * 6.2832;
    const pt = freePoint(pl, a0 + G.U.rand(-0.9, 0.9), e.flying);
    if (!pt) return false;
    e.x = pt[0]; e.y = pt[1]; e.kx = e.ky = 0;
    e.phase = 'walk'; e.pt = 0; e.jump = null; e.jumpLift = 0;
    return true;
  }

  /** Aviso grande en pantalla (también lo usan el bioma y los shinies). */
  /** @param local  sólo en este ordenador (no se manda a los compañeros) */
  function say(text, secs = 2.6, local = false) {
    announce = text; announceT = secs;
    if (G.Coop.isHost && !local) G.Coop.say(text, secs);
    if (G.Watch && G.Watch.hosting && !local) G.Watch.note(['say', text, secs]);
  }

  function banner() { return announceT > 0 ? { text: announce, t: announceT } : null; }

  /** Invitado en cooperativo: sólo corre el reloj del aviso. */
  function tickBanner(dt) { if (announceT > 0) announceT -= dt; }

  return { reset, rollCast, update, ahead, burst, spawnElite, tickBanner, banner, say, rate, SHINY_RATE, get CAP() { return cap(); },
    setCapDev(n) { n = Math.max(0, n | 0); if (!n) capDev = 0; else if (/[?&]dev\b/.test(location.search) && G.Tiers.perfLab && G.Tiers.perfLab()) capDev = n; },
           debugForceShiny(n = 1) { forceShiny = n; },
           debugChamp(id) { forceChamp = id || 'shield'; },
           debugWildRole(id) { forceRole = id || 'healer'; } };
})();
