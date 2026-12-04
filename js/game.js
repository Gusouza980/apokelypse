/* ============ game.js — flujo del juego y bucle principal ============
 *
 *   login ──> test de personalidad ──> menú ──> run ──> resumen ──> menú
 *                (sólo la 1ª vez)          │
 *                                          ├─ Pokémon (colección)
 *                                          ├─ Mejoras
 *                                          └─ Gacha
 *
 * Estados del bucle: 'ui' (menús, con el mundo de fondo), 'playing',
 * 'levelup', 'paused', 'over'.
 *
 * Cooperativo (G.Coop.active): el anfitrión lleva enemigos, objetos y
 * experiencia; cada uno su Pokémon. La pausa no para el juego, las cartas de
 * nivel esperan a que elijan todos y un compañero caído se levanta si otro
 * se queda a su lado. Ver net/coop.js.
 */
G.Game = (() => {
  let cv, ctx, dpr = 1, w = 0, h = 0;
  let state = 'ui';
  let time = 0, last = 0, pendingLevels = 0, bondAcc = 0;
  let pl = null;
  let caught = [];          // shinies conseguidos en esta run
  let biome = -1, runSeed = 1;
  let won = false;          // victoria por tiempo / Sentencia (no por muerte)
  let winInfo = null;       // { unlocked, arceus } al ganar

  const st = { get time() { return time; } };

  // ---------------- arranque ----------------

  function init() {
    cv = document.getElementById('game');
    ctx = cv.getContext('2d');
    resize();
    addEventListener('resize', resize);
    G.Touch.init(cv);
    // En móvil: al cambiar de app o girarlo en vertical, la partida se pausa.
    // Estados jugables (también en pausa o con las cartas abiertas): si el SO mata la pestaña en segundo plano
    // (iOS/Android), el checkpoint de la última escritura (hasta 20 s antes) es lo que se recupera.
    const LIVE = { playing: 1, paused: 1, levelup: 1, choice: 1, held: 1, evolve: 1, tide: 1, capture: 1 };
    const hideCkpt = () => { if (LIVE[state] && pl && !pl.dead) writeCkpt(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { autoPause(); hideCkpt(); } });
    addEventListener('pagehide', hideCkpt);
    addEventListener('beforeunload', hideCkpt);
    G.RunUI.wirePause(() => { state = 'playing'; G.UI.hideAll(); }, quitRun);
    if (G.Settings && G.Settings.on) G.Settings.on(() => resize());
    Backdrop.init();
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function resize() {
    // Resolución interna según gráficos: alto ×1,5; medio ×1,25; bajo ×1.
    const fx = G.Settings ? G.Settings.fx : 2;
    dpr = fx <= 0 ? 1 : fx === 1 ? Math.min(1.25, window.devicePixelRatio || 1) : Math.min(1.5, window.devicePixelRatio || 1);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    G.Camera.resize(w, h, dpr);
    checkOrientation();
  }

  /** Móvil en vertical: aviso de girarlo (y pausa). */
  function checkOrientation() {
    const portrait = G.Touch.active && innerHeight > innerWidth;
    const el = document.getElementById('rotate');
    if (!el) return;
    if (portrait && !document.getElementById('rotate-ico').innerHTML) document.getElementById('rotate-ico').innerHTML = G.Icons.html('phone', 48);
    el.classList.toggle('hidden', !portrait);
    if (portrait) autoPause();
  }

  /** Pausa sola (sólo en solitario: en grupo los demás siguen). */
  function autoPause() {
    G.Touch.reset();
    if (state === 'playing' && !G.Coop.active) { state = 'paused'; G.RunUI.showPause(); }
  }

  /** Pausa/continúa (tecla Esc o P, o el botón de pausa del móvil). */
  let holdBy = [];                   // grupo: quién está eligiendo (objeto; todo parado)

  function togglePause() {
    // En grupo la pausa no para el juego (los demás siguen jugando).
    if (G.Coop.active) {
      if (state !== 'playing') return;
      if (G.UI.isOpen('scr-pause')) G.UI.hide('scr-pause');
      else { G.RunUI.showPause(true); G.Audio.sfx('pause'); }
      return;
    }
    if (state === 'playing') { state = 'paused'; G.RunUI.showPause(); G.Audio.sfx('pause'); }
    else if (state === 'paused') { state = 'playing'; G.UI.hideAll(); }
  }

  // ---------------- run ----------------

  function runBiomeMusic(b) {
    const i = b != null ? b : biome;
    return G.Season && G.Season.runTrack ? G.Season.runTrack(i) : G.BIOME_MUSIC[i % G.BIOME_MUSIC.length];
  }

  function runMusic() {
    if (G.RiftBoss && G.RiftBoss.musicOverride) {
      const over = G.RiftBoss.musicOverride();
      if (over !== undefined) return over;
    }
    return G.RegionBoss && G.RegionBoss.active ? G.RegionBoss.music
      : G.Judgment.active ? G.Judgment.music : G.Rift.localIn ? 'rift' : G.EnemyMgr.bossAlive() ? 'boss' : runBiomeMusic();
  }

  /** @param coop  { seed, host, members } para una partida en grupo */
  function startRun(coop = null) {
    holdBy = []; awayBy = null; pvpOver = null; won = false; winInfo = null;
    const save = G.DB.save;
    if (G.Evo && save.partner && !G.Evo.isRoot(save.partner)) {
      const root = G.DEX_BY[G.Evo.rootOf(save.partner)];
      if (root) { save.partner = root.dex; G.DB.commit(); }
    }
    const labRun = !!(G.Tiers.wantSpriteLab && G.Tiers.isDev && G.Tiers.isDev());
    let mon = G.Mons ? G.Mons.monFor(save.partner) : G.DEX_BY[save.partner];
    if (labRun && G.DevSpriteLab) mon = G.DevSpriteLab.partnerMon();
    let perks = G.Upgrades.perks(G.DB.upgradesOf(mon.dex));
    G.Trainer.run = G.Trainer.snapshot(coop);
    if (G.Mega && G.Mega.beginRun) G.Mega.beginRun();
    G.Tiers.begin(coop && coop.pvp ? -1 : (coop && coop.tier != null ? coop.tier : G.Tiers.picked),
                  coop && coop.heat,
                  coop && coop.pvp ? false : (coop ? !!coop.hyper : undefined),
                  coop ? coop.region : undefined,
                  coop && coop.pvp ? false : (coop ? !!coop.ultra : undefined));
    // Evento semanal: sólo el Pokémon del evento (el de tu colección, o uno prestado si aún no lo tienes).
    const weekRun = !!(G.WeekEvent && G.WeekEvent.running());
    if (weekRun) {
      mon = G.Mons ? G.Mons.monFor(G.WeekEvent.DEX) : G.DEX_BY[G.WeekEvent.DEX];
      perks = G.Upgrades.perks({});   // las mejoras de Pokémon no cuentan en el evento
    }

    G.UI.hideAll();
    G.UI.chrome(false);
    if (G.RunChrome) G.RunChrome.show();
    G.FX.clear();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.EnemyMgr.clear();
    G.Pickups.clear();
    G.Spawner.reset();
    if (G.SpawnTheme) G.SpawnTheme.reset();
    G.Rift.reset();
    G.Grace.reset();
    if (G.Invasion) G.Invasion.reset();
    G.Judgment.reset();
    if (G.RegionBoss) G.RegionBoss.reset();
    G.Events.reset();
    if (G.RunAllies) G.RunAllies.reset();
    G.Weather.reset();
    if (G.XmasRun) G.XmasRun.reset();
    G.Path.clear();
    G.Hazards.clear();
    runSeed = coop ? coop.seed : Math.floor(Math.random() * 1e6);
    G.World.reset(runSeed);
    biome = (G.MoonValley ? G.MoonValley.startBiome() : 0) || (G.AuroraTundra ? G.AuroraTundra.startBiome() : 0);   // evento semanal: cenário próprio
    G.World.setBiome(biome, true);
    time = 0; pendingLevels = 0;
    runReal = performance.now(); tampered = !!(G.Tiers.sprint && G.Tiers.sprint());
    if (G.DB && G.DB.save && !G.DB.guest) redeemCheckpoint();
    runId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    ckptMark = 0; ckptWarned = false; nanQuit = false; cineStuck = 0; cineForce = false;

    pl = new G.Player(mon, perks, (weekRun || !!save.partnerShiny) && G.DB.ownsShiny(mon.dex),
      (G.Skins && G.Skins.selected(mon.dex)) || '');
    bondAcc = 0;
    pl.form = '';
    pl._megaMul = 1;
    pl.megaKills = 0;
    pl.megaStone = null;
    if (G.Mega && !coop) {
      const root = G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex;
      const eq = G.Mega.equipped(root);
      if (eq && G.Mega.speciesForRoot(root).includes(eq.dex)) pl.megaStone = { dex: eq.dex, tier: eq.tier };
    }
    if (G.Mons) pl.setAbility(G.Mons.abilityOf(pl.dex).id);
    save.pused = save.pused || {};
    save.pused[pl.dex] = (+save.pused[pl.dex] || 0) + 1;
    if (G.Actives) G.Actives.reset(pl);
    pl.spdMul *= G.Tiers.spdMul();
    pl.atkMul *= G.Tiers.atkMul();
    pl.xpMul *= G.Tiers.xpMul();
    banked = { t1: 0, t10: 0 };
    caught = [];
    pl.addMove(G.startMoveOf(mon.dex));
    // Mejora "Repertorio": un segundo movimiento de ataque al azar.
    if (perks.startMoves >= 2) {
      const pick2 = G.startMove2Of && G.startMove2Of(mon.dex);
      if (pick2 && !pl.hasMove(pick2) && G.Moves.BY_ID[pick2].kind !== 'buff') pl.addMove(pick2);
      else {
        const pool = G.Moves.poolFor(mon).filter(id => !pl.hasMove(id) && G.Moves.BY_ID[id].kind !== 'buff');
        if (pool.length) pl.addMove(G.U.pick(pool));
      }
    }
    if (G.Traits) G.Traits.apply(pl, G.DB.traitsSel(mon.dex));
    if (G.Mastery) { G.Mastery.applyRun(pl); G.Mastery.beginRun(pl); }
    pl.snapshotLoad();
    if ((G.MoonValley && G.MoonValley.on()) || (G.AuroraTundra && G.AuroraTundra.on()) || (G.Xmas && G.Xmas.on())) G.World.warm(pl.x, pl.y, 1);   // evento/Natal: chunks do spawn já pintados
    if (G.Tiers.invasion && G.Tiers.invasion()) {
      pl.level = 40;
      pl.xp = 0;
      pl.xpNext = G.Player.xpFor(40);
      // Las 39 cartas del camino hasta el 40, no sólo el golpe inicial.
      if (G.InvasionData && G.InvasionData.grantTestBuild) G.InvasionData.grantTestBuild(pl);
    }
    if (G.Tiers.spriteLab && G.Tiers.spriteLab() && G.DevSpriteLab) {
      G.DevSpriteLab.preparePlayer(pl);
      G.UI.toast(G.T('Modo laboratorio: Mega Giratina (prototipo) activo.'), 3200);
    }
    perfNoSpawn = false; perfInvuln = false;
    if (G.Tiers.perfLab && G.Tiers.perfLab()) {
      // ?dev: laboratorio de rendimiento. Nivel 40 con cartas y el panel de pruebas.
      pl.level = 40;
      pl.xp = 0;
      pl.xpNext = G.Player.xpFor(40);
      if (G.InvasionData && G.InvasionData.grantTestBuild) G.InvasionData.grantTestBuild(pl);
      if (G.DevPerfLab) G.DevPerfLab.open();
      G.UI.toast(G.T('Modo laboratorio de rendimiento activo.'), 3200);
    }
    const startCoins = (G.Trainer.run && G.Trainer.run.startCoins) || 0;
    if (startCoins) {
      pl.coins += startCoins;
      G.UI.toast('Arranque: +' + startCoins + ' Pokémonedas', 2600);
    }

    if (coop) {
      G.Coop.begin(coop, pl, coopApi);
      G.Social.setPlaying(true, { dex: pl.dex });
    } else {
      G.Social.setPlaying(true, { dex: pl.dex });
    }
    G.Camera.x = pl.x; G.Camera.y = pl.y; G.Camera.shake = 0;
    // Hojas de sprites locales: el compañero (con su skin) y los primeros enemigos.
    for (const d of (G.Evo ? G.Evo.family(mon.dex) : [mon.dex])) {
      G.Sprites.preload([d], 8000, pl.shiny, null, (G.Skins && G.Skins.forRun(d, pl.skin)) || undefined);
    }
    G.Audio.music(runBiomeMusic(0));
    // Para el ranking: el servidor apunta cuándo empieza la partida (anti-trampas).
    if ((!coop || G.Coop.isHost) && !(coop && coop.pvp)) G.Ranking.runStarted(coop ? 'g' : 's');
    deathT = 0;
    hurtEdgeT = 0;
    watch = null;

    if (G.SpawnTheme && G.SpawnTheme.shouldOffer()) {
      if (!G.SpawnTheme.offer(0)) {
        if (G.Spawner.rollCast) G.Spawner.rollCast(null, 0);
        state = 'playing';
      }
    } else {
      if (G.Spawner.rollCast) G.Spawner.rollCast(null, 0);
      state = 'playing';
    }
  }

  function setTide(on) {
    if (on) state = 'tide';
    else if (state === 'tide') state = 'playing';
  }

  function quitRun() {
    if (G.Coop.active) G.Coop.leave();
    return endRun(false);
  }

  /** Todos los jugadores de la partida (tú primero). */
  function everyone() { return G.Coop.active ? G.Coop.players() : [pl]; }

  /** Experiencia que hace falta para el siguiente nivel (cofres con candado). */
  function levelXp() {
    if (!pl) return 20;
    const k = (G.Coop.active ? G.Coop.xpFactor() : 1) * (pl.xpMul || 1);
    return Math.ceil((pl.xpNext - pl.xp + 1) / k);
  }

  // Destello de pantalla completa (viaje a la grieta).
  let flashT = 0, flashDur = 1, flashCol = '#fff';
  function flash(col, dur) { flashCol = col; flashDur = dur; flashT = dur; }

  /** Borde rojo al recibir daño (se apaga en render con el dt del fotograma). */
  const HURT_EDGE_DUR = 0.32;
  let hurtEdgeT = 0;
  function hurtEdge(hpFrac) {
    const f = G.U.clamp(hpFrac || 0.08, 0.04, 0.65);
    hurtEdgeT = Math.max(hurtEdgeT, 0.14 + f * 0.3);
  }

  function drawHurtEdge(ctx, w, h) {
    if (hurtEdgeT <= 0) return;
    const k = hurtEdgeT / HURT_EDGE_DUR;
    const calm = G.Settings.get('calm') ? 0.35 : 1;
    const peak = Math.min(1, k * 1.35) * calm;
    const thick = Math.max(16, Math.min(w, h) * 0.085);
    const edge = (x0, y0, x1, y1, a0, a1) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(255,48,72,${a0})`);
      g.addColorStop(1, `rgba(255,48,72,${a1})`);
      return g;
    };
    const a = 0.82 * peak;
    ctx.save();
    ctx.fillStyle = edge(0, 0, 0, thick, a, 0);
    ctx.fillRect(0, 0, w, thick);
    ctx.fillStyle = edge(0, h, 0, h - thick, a, 0);
    ctx.fillRect(0, h - thick, w, thick);
    ctx.fillStyle = edge(0, 0, thick, 0, a, 0);
    ctx.fillRect(0, 0, thick, h);
    ctx.fillStyle = edge(w, 0, w - thick, 0, a, 0);
    ctx.fillRect(w - thick, 0, thick, h);
    ctx.restore();
  }

  function teamState() {
    return { time, level: pl.level, xp: pl.xp, xpNext: pl.xpNext, kills: pl.kills, bosses: pl.bosses, coins: pl.coins, t1: pl.t1, t10: pl.t10 };
  }
  function summary() { return { t: time, ki: pl.kills, bo: pl.bosses, co: pl.coins, lv: pl.level, t1: pl.t1, t10: pl.t10 }; }

  /** Lo que el cooperativo necesita del juego. */
  /**
   * Los tickets recogidos se guardan en cuanto los coges (como los shinies):
   * antes sólo al acabar, y si la pestaña se cerraba de golpe se perdían.
   * `banked` = los de esta partida que ya están en la partida guardada.
   */
  let banked = { t1: 0, t10: 0 };
  function bankTickets(save_ = true) {
    const sv = G.DB.save;
    if (!sv || !pl) return;
    sv.tickets = sv.tickets || { t1: 0, t10: 0 };
    const d1 = Math.max(0, pl.t1 - banked.t1), d10 = Math.max(0, pl.t10 - banked.t10);
    if (!d1 && !d10) return;
    sv.tickets.t1 += d1; sv.tickets.t10 += d10;
    banked = { t1: pl.t1, t10: pl.t10 };
    if (save_) G.DB.commit('run');
  }

  const coopApi = {
    team: teamState,
    summary,
    // Invitado: el anfitrión manda el reloj y lo del equipo.
    syncTeam(t) {
      if (Math.abs(t.time - time) > 0.4) time = t.time;
      if (G.Coop.pvp) return;
      if (t.level > pl.level) G.Audio.sfx('xp');
      pl.level = t.level; pl.xp = t.xp; pl.xpNext = t.xpNext;
      pl.kills = t.kills; pl.bosses = t.bosses; pl.coins = t.coins;
      if (t.t1 > pl.t1 || t.t10 > pl.t10) G.Audio.sfx('shiny');
      pl.t1 = t.t1 || 0; pl.t10 = t.t10 || 0;
      bankTickets();
    },
    gainXp(v) { pendingLevels += pl.gainXp(v); },
    bankTickets,
    levelStart(level) {
      // El reloj del equipo llega a veces después de este aviso: el nivel
      // tiene que estar ya puesto para saber si te toca evolucionar.
      if (level > pl.level) pl.level = level;
      // (Si tenías abierta la elección de objeto, vuelve al terminar: afterLevelUp.)
      if (state === 'choice' && openItem && G.Coop.active) G.Coop.holdEnd();
      const go = () => {
        state = 'levelup';
        G.UI.hide('scr-pause');
        G.Audio.sfx('levelup');
        G.RunUI.showLevelUp(level, G.LevelUp.offer(pl, G.Trainer.cardCount()), (card, done) => {
          try {
            G.Audio.sfx('confirm');
            if (card && card.apply) card.apply(pl);
          } catch (e) { console.error('[Game] carta', e); }
          if (done !== false) G.Coop.localPicked();
        }, true);
      };
      if (G.Evo && G.Evo.pending(pl)) tryEvolve(go);
      else go();
    },
    waiting(names) { G.RunUI.setWaiting(names); },
    resume() {
      G.RunUI.closeLevelUp();
      if (state === 'levelup') { state = holdBy.length ? 'held' : 'playing'; afterLevelUp(); }
    },
    /** ¿Estás eligiendo algo que para la partida (objeto o vínculo)? */
    choosing() { return state === 'choice'; },
    inLevelUp() { return state === 'levelup'; },
    shiny(dex) { G.onShinyCaught({ dex, name: (G.DEX_BY[dex] || {}).name || '' }); },
    over(d) {
      if (d) Object.assign(pl, { kills: d.ki, bosses: d.bo, coins: d.co, level: Math.max(pl.level, d.lv || 1), t1: d.t1 || pl.t1, t10: d.t10 || pl.t10 });
      if (d && d.t) time = d.t;
      if (d && d.why === 'host') G.UI.toast('El anfitrión ha terminado la partida', 3200);
      if (d && d.pvp) pvpOver = { won: d.win === (pl && pl.uid) };
      if (d && d.why === 'win') { won = true; endRun(false); return; }
      endRun(!(d && d.why === 'host') && !(pvpOver && pvpOver.won));
    },
    lost(msg) { G.UI.toast(msg, 3600); endRun(false); },
    item(id) { offerItem(id); },
    mateLeft() {},
    /** Grupo: quién está eligiendo (objeto). Mientras haya alguien, todo parado. */
    hold(names) {
      holdBy = names || [];
      if (holdBy.length) {
        if (state === 'playing') state = 'held';
        const others = holdBy.filter(n => n !== (G.Social.me && G.Social.me.name) && n !== 'Tú');
        if (others.length) G.Spawner.say('Pausa: ' + others.join(', ') + ' ' + (others.length > 1 ? 'están eligiendo…' : 'está eligiendo…'), 999, true);
        else G.Spawner.say(awayBy ? awayText() : '', awayBy ? 999 : 0, true);
      } else {
        if (state === 'held' && !awayBy) state = 'playing';
        if (state === 'tide' && G.SpawnTheme) G.SpawnTheme.onHoldsEmpty();
        G.Spawner.say(awayBy ? awayText() : '', awayBy ? 999 : 0, true);
      }
    },
    /** Grupo (invitado): el anfitrión se ha ido de la pestaña o no responde: todo parado. */
    away(name) {
      awayBy = name || null;
      if (awayBy) {
        if (state === 'playing') state = 'held';
        G.Spawner.say(awayText(), 999, true);
      } else if (!holdBy.length) {
        if (state === 'held') state = 'playing';
        G.Spawner.say('', 0, true);
      }
    },
    watching() { return watched() ? watched().uid : ''; }
  };
  let awayBy = null;
  const awayText = () => 'Pausa: esperando a ' + awayBy + ' (anfitrión)…';

  /** Has llevado a casa a un Pokémon perdido y se une a ti (events.js). */
  G.onRescue = (dex, name) => {
    if (!G.DB.save || !pl) return;
    const isNew = !G.DB.owns(dex);
    if (isNew) { G.DB.grant(dex, 'rescue'); G.DB.commit(true); }
    else pl.coins += 150;
    G.Spawner.say(isNew ? '¡' + name + ' se une a tu equipo!' : '¡' + name + ' te da las gracias! (+150 monedas, ya lo tenías)', 4);
    G.Audio.sfx('shinyGet');
  };

  /** Un shiny salvaje cae: te lo quedas (y la versión normal si no la tenías). */
  G.onShinyCaught = e => {
    if (!G.DB.save || !pl) return;
    if (G.Coop.isHost) G.Coop.shinyCaught(e);
    const isNew = G.DB.grantShiny(e.dex, 'wild');
    G.DB.save.stats.shinies++;
    G.DB.commit(true);
    caught.push({ dex: e.dex, isNew });
    G.Spawner.say(isNew ? '¡Has conseguido a ' + e.name + ' shiny!' : '¡Otro ' + e.name + ' shiny! (+300 monedas)', 4);
    if (!isNew) pl.coins += 300;
    G.Audio.sfx('shinyGet');
  };

  function winRun() {
    if (state === 'over' || !pl || won) return;
    won = true;
    // Difícil: un ×10 extra al aguantar los 15 min ante Arceus.
    if (G.Tiers && G.Tiers.run && G.Tiers.run.id === 2) pl.t10++;
    if (G.WeekEvent) G.WeekEvent.reward();
    if (G.XmasRun && G.XmasRun.running()) {
      const n = G.XmasRun.reward(pl);
      if (n) G.Spawner.say(G.I18n.f('¡Victoria! +{x} Bastones de caramelo', n), 4, true);
    }
    G.Spawner.say('¡Victoria!', 3, true);
    if (G.Coop.active && G.Coop.isHost) G.Coop.over(Object.assign(summary(), { why: 'win' }));
    endRun(false);
  }

  const CKPT_KEY = 'ps.run.ckpt';
  let runId = '', ckptMark = 0, ckptWarned = false, nanQuit = false, cineStuck = 0, cineForce = false;

  function devTestNow() {
    return !!(stressOn || (G.Tiers.run && (G.Tiers.run.invasion || G.Tiers.run.spriteLab || G.Tiers.run.perfLab)));
  }

  function snapshotRun() {
    if (!pl || !runId) return null;
    return {
      id: runId, at: Date.now(), time, ranked: rankTime(),
      kills: pl.kills | 0, bosses: pl.bosses | 0, pickupCoins: pl.coins | 0,
      coinMul: (pl.coinMul || 1) * (G.Tiers.goldMul ? G.Tiers.goldMul() : 1),
      level: pl.level | 0, t1: pl.t1 | 0, t10: pl.t10 | 0,
      bankedT1: banked.t1 | 0, bankedT10: banked.t10 | 0,
      pumpkins: pl.pumpkins | 0, candy: pl.candy | 0, dex: pl.dex | 0,
      types: (pl.mon && pl.mon.types) ? pl.mon.types.slice() : [],
      group: !!(G.Coop && G.Coop.active), won: !!won, devTest: devTestNow(),
      sprint: !!(G.Tiers.sprint && G.Tiers.sprint()),
      pvp: !!(pvpOver || (G.Coop && G.Coop.pvp)),
      region: (G.Tiers.run && G.Tiers.run.region) | 0,
      tierId: (G.Tiers.run && G.Tiers.run.id >= 0) ? G.Tiers.run.id : 0
    };
  }

  function writeCkpt() {
    if (G.DB && G.DB.guest) return;
    const snap = snapshotRun();
    if (!snap) return;
    try {
      const prev = JSON.parse(localStorage.getItem(CKPT_KEY) || 'null');
      const settled = (G.DB && G.DB.save && G.DB.save.settledRuns) || [];
      if (prev && prev.id && prev.id !== runId && settled.indexOf(prev.id) < 0 && !(G.DB && G.DB.guest)) return;
      localStorage.setItem(CKPT_KEY, JSON.stringify(snap));
    } catch (e) {
      if (!ckptWarned) { ckptWarned = true; console.warn('[Game] checkpoint', e); }
    }
  }

  function noteCheckpoint() {
    if (state !== 'playing' || !pl) return;
    const mark = Math.floor(time / 20);
    if (mark < 1 || mark <= ckptMark) return;
    ckptMark = mark;
    writeCkpt();
  }

  /** Mismas monedas, tickets y marcas que el final de la run. `live` false no toca el ranking. */
  function applyPayout(snap, opts) {
    const live = !!(opts && opts.live);
    const save = G.DB && G.DB.save;
    if (!save || !snap) return { ok: false, coins: 0, parts: {}, mul: 1, record: false, t1: 0, t10: 0 };
    save.stats = save.stats || {};
    save.tickets = save.tickets || { t1: 0, t10: 0 };
    const devTest = !!snap.devTest;
    const ranked = snap.ranked != null ? (snap.ranked | 0) : (snap.time | 0);
    const parts = {
      tiempo: Math.floor(ranked / 5),
      derrotados: Math.floor((snap.kills | 0) * 0.25),
      jefes: (snap.bosses | 0) * 80,
      recogidas: snap.pickupCoins | 0
    };
    const mul = snap.coinMul || 1;
    const coins = devTest ? 0 : Math.round((parts.tiempo + parts.derrotados + parts.jefes + parts.recogidas) * mul);
    let t1 = snap.t1 | 0, t10 = snap.t10 | 0;
    if ((snap.time | 0) > 60) t1++;
    save.tickets.t1 += Math.max(0, t1 - (snap.bankedT1 | 0));
    save.tickets.t10 += Math.max(0, t10 - (snap.bankedT10 | 0));
    const pumpkins = snap.pumpkins | 0;
    if (pumpkins > 0) save.pumpkins = (save.pumpkins | 0) + pumpkins;
    const candy = snap.candy | 0;
    if (candy > 0) save.candy = (save.candy | 0) + candy;
    save.coins += coins;
    save.stats.runs = (save.stats.runs || 0) + 1;
    save.stats.totalKills = (save.stats.totalKills || 0) + (snap.kills | 0);
    const record = !devTest && ranked > (save.stats.bestTime || 0);
    if (!devTest) {
      save.stats.bestTime = Math.max(save.stats.bestTime || 0, ranked);
      if (snap.group) save.stats.bestGroupTime = Math.max(save.stats.bestGroupTime || 0, ranked);
      save.stats.bestLevel = Math.max(save.stats.bestLevel || 0, snap.level | 0);
    }
    save.stats.coinsEarned = (save.stats.coinsEarned || 0) + coins;
    if (live && pl) {
      pl.t1 = t1; pl.t10 = t10;
      banked = { t1, t10 };
    }
    if (!live && G.Progress && G.Progress.checkAch) G.Progress.checkAch();
    return { ok: true, coins, parts, mul, record, t1, t10, pumpkins, candy };
  }

  function redeemCheckpoint() {
    if (!G.DB || !G.DB.save || G.DB.guest) return;
    let snap = null;
    try { snap = JSON.parse(localStorage.getItem(CKPT_KEY) || 'null'); }
    catch (e) { snap = null; }
    if (!snap || !snap.id) return;
    const settled = G.DB.save.settledRuns || [];
    if (settled.indexOf(snap.id) >= 0) {
      try { localStorage.removeItem(CKPT_KEY); } catch (e) { /* nada */ }
      return;
    }
    G.DB.save.settledRuns = settled.concat(snap.id).slice(-20);
    applyPayout(snap, { live: false });
    // Las kills de la run cortada cuentan también para la maestría (antes se perdían, salvo medallas ya concedidas).
    if (G.Mastery && G.Mastery.applyKills && !snap.pvp) {
      try { G.Mastery.applyKills(snap.dex, snap.kills); } catch (e) { G.Diag.err('ckpt.mastery', e); }
    }
    const ok = !!G.DB.commit(true);
    if (!ok) return;
    try { localStorage.removeItem(CKPT_KEY); } catch (e) { /* nada */ }
    if ((snap.time | 0) >= 1 && G.UI && G.UI.toast)
      G.UI.toast(G.T('La partida anterior se cortó. Guardamos lo conseguido hasta entonces.'), 5000);
  }

  function endRun(dead = true) {
    G.Trainer.run = null;
    if (G.RunChrome) G.RunChrome.hide();
    if (state === 'over' || !pl) return false;
    const save0 = G.DB && G.DB.save;
    if (save0 && runId && (save0.settledRuns || []).indexOf(runId) >= 0) return false;
    if (save0 && runId) save0.settledRuns = (save0.settledRuns || []).concat(runId).slice(-20);
    const snap = snapshotRun();
    const coop = !!pl.uid;                    // sólo las partidas en grupo le ponen uid
    const wasHost = !!pl.coopHost;
    const team = coop ? G.Coop.members.slice() : [];
    if (G.Watch) { G.Watch.stopListen(); G.Watch.endHost(); }
    if (G.Coop.active) G.Coop.end();
    G.Social.setPlaying(false);
    state = 'over';
    G.Audio.music(null);
    G.Audio.sfx(dead ? 'gameover' : 'back');
    const save = G.DB.save;
    const ranked = snap ? snap.ranked : rankTime();
    const devTestRun = !!(snap && snap.devTest);
    // Cada paso va aislado: si uno falla, el resto (sobre todo guardar y MOSTRAR el resumen) sigue.
    // Antes una excepción aquí dejaba la partida en 'over' sin pantalla y sin forma de salir.
    const tr = (tag, fn, dflt) => { try { return fn(); } catch (e) { G.Diag.err('endRun.' + tag, e); return dflt; } };
    if (won && !(G.Tiers.sprint && G.Tiers.sprint()) && !devTestRun) winInfo = tr('onWin', () => G.Tiers.onWin(), winInfo);
    const pay = tr('payout', () => applyPayout(snap, { live: true }), { coins: 0, parts: {}, mul: 1, record: false, pumpkins: 0, candy: 0 });
    const coins = pay.coins, parts = pay.parts, mul = pay.mul, record = pay.record;
    const bankedPumpkins = pay.pumpkins | 0;
    const bankedCandy = pay.candy | 0;
    const judge = tr('judge', () => G.Judgment.summary(), null);
    const finale = tr('finale', () => G.RegionBoss && G.RegionBoss.summary ? G.RegionBoss.summary() : null, null);
    if (judge) tr('judgeEvt', () => G.Progress.event('judgeEnd', judge));
    tr('judgeReset', () => G.Judgment.reset());
    if (G.RegionBoss) tr('regionReset', () => G.RegionBoss.reset());
    tr('runEnd', () => G.Progress.event('runEnd', { time, level: pl.level, coins: pl.coins, types: pl.mon.types, group: coop }));
    tr('ach', () => G.Progress.checkAch());
    if (G.Mastery) tr('mastery', () => G.Mastery.endRun(pl));
    tr('evoGrant', () => {
      if (G.Evo && pl.mon && pl.mon.leg) {
        const root = G.Evo.rootOf(pl.dex);
        const re = save.owned && save.owned[root];
        if (root !== pl.dex && re && (re.from === 'rift' || re.from === 'hard')) G.DB.grant(pl.dex, 'evo');
      }
    });
    // A la nube al acabar la partida (como mucho cada 30 min); si la marca entra
    // en un top (hoy, semana o mes), enseguida (abajo, tras subirla al ranking).
    const committed = !!tr('commit', () => save && G.DB.commit('run'), false);
    if (committed) { try { localStorage.removeItem(CKPT_KEY); } catch (e) { /* nada */ } }
    tr('profile', () => { if (G.Social.me) G.Social.publishProfile(); });

    // Ranking: en solitario cada uno lo suyo; en grupo lo sube el anfitrión.
    const mark = { t: ranked, lv: pl.level, kills: pl.kills };
    // Si la partida se ha tocado (ver clean()), no sube al ranking (sin avisar); lo demás, sí.
    const region = (G.Tiers.run && G.Tiers.run.region) | 0;
    const ok = clean() && !pvpOver && !devTestRun && !(G.Tiers.hyper && G.Tiers.hyper()) && !(G.Tiers.ultra && G.Tiers.ultra()) && !(G.Tiers.sprint && G.Tiers.sprint()) && (region === 0 || won);
    const tier = (G.Tiers.run && G.Tiers.run.id >= 0) ? G.Tiers.run.id : 0;
    const sent = tr('ranking', () => ok && !coop ? G.Ranking.submitSolo(Object.assign(mark, { dex: pl.dex, shiny: pl.shiny, tier, region }))
               : ok && wasHost ? G.Ranking.submitGroup(Object.assign(mark, { members: team, tier, region })) : null, null);
    if (sent) sent.then(b => { if (b && b.some(p => p !== 'a')) G.DB.commit(true); }).catch(() => {});

    try { G.RunUI.showOver({
      dead, won, winInfo, time: ranked, level: pl.level, kills: pl.kills, bosses: pl.bosses, coins, pumpkins: bankedPumpkins, candy: bankedCandy, record, t1: pl.t1, t10: pl.t10, judge, finale,
      pvp: pvpOver, diff: G.Tiers.name(),
      moves: pl.moves, caught,
      allyCaptures: G.RunAllies ? G.RunAllies.caughtSummary() : [],
      allyPending: G.RunAllies ? G.RunAllies.pendingCaptures() : [],
      loot: G.Mega && G.Mega.runLoot ? G.Mega.runLoot() : [],
      breakdown: Object.entries(parts).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' · ') +
                 (mul > 1 ? ` · ×${mul.toFixed(2)} Fortuna` : '')
    }, () => { pl = null; G.Flow.afterRun(); });
    } catch (e) {
      // Sin pantalla de resumen no hay botón para salir: se vuelve al menú directamente.
      G.Diag.err('endRun.showOver', e);
      try { G.UI.hideAll(); } catch (e2) { /* nada */ }
      pl = null;
      try { G.Flow.afterRun(); } catch (e2) { G.Diag.err('endRun.afterRun', e2); }
    }
    tr('beds', () => G.Audio.stopBeds());
    tr('invasion', () => { if (G.Invasion) G.Invasion.reset(); });
    tr('tiersEnd', () => G.Tiers.end());
    tr('spriteLab', () => { if (G.DevSpriteLab) G.DevSpriteLab.uninstall(); });
    tr('perfLab', () => { if (G.DevPerfLab) G.DevPerfLab.close(); });
    return committed;
  }

  function rankTime() {
    try {
      const j = G.Judgment && G.Judgment.summary();
      const at = (G.Judgment && G.Judgment.AT) || 0;
      if (j && isFinite(at) && at !== Infinity)
        return Math.floor(Math.max(time, at + j.time));
    } catch (e) { G.Diag.err('rankTime', e); }      // el resumen de la Sentencia falla: sirve el tiempo normal
    return Math.floor(time);
  }

  /*
   * ¿Partida limpia? Sólo cosas que ningún jugador legal puede hacer, con
   * márgenes enormes (el sistema del 10-10 daba falsos positivos):
   *   - el reloj de la partida va más deprisa que el real (trucos de velocidad)
   *   - funciones de tu Pokémon sustituidas (así se hace uno invencible)
   *   - vida, ataque, velocidad o recarga muy por encima de lo posible
   *   - se han usado las funciones de pruebas (saltar el reloj...)
   * Si algo salta, esa partida no sube al ranking (sin avisar) y nada más.
   */
  let runReal = 0, tampered = false, stressOn = false;
  function clean() {
    if (tampered) return false;
    const tMul = G.Tiers && G.Tiers.timeMul ? G.Tiers.timeMul() : 1;
    if (time > (performance.now() - runReal) / 1000 * tMul + 10) return false;
    for (const k of ['hurt', 'update', 'heal', 'gainXp']) if (Object.prototype.hasOwnProperty.call(pl, k)) return false;
    if (!isFinite(pl.hp) || !isFinite(pl.maxHp) || pl.hp > pl.maxHp + 1 || pl.maxHp > 50000) return false;
    if (pl.atkMul > 2000 || pl.spdMul > 25 || pl.cdMul < 0.24 || pl.level > 20 + time / 3) return false;
    return true;
  }

  // ---------------- subida de nivel ----------------

  function tryEvolve(then) {
    if (!pl || !G.Evo || !G.Evo.pending(pl) || G.Evolve.busy) { then(); return; }
    state = 'evolve';
    G.Evolve.start(pl, () => {
      if (state === 'evolve') state = holdBy.length ? 'held' : 'playing';
      then();
    });
  }

  function tryAllyEvolve(then) {
    if (!G.RunAllies || G.Evolve.busy || (G.Coop && G.Coop.active)) return false;
    const a = G.RunAllies.allies.find(x => G.Evo && G.Evo.pending(x));
    if (!a) return false;
    state = 'evolve';
    G.Evolve.start(a, () => {
      if (state === 'evolve') state = holdBy.length ? 'held' : 'playing';
      then();
    });
    return true;
  }

  function maybeLevelUp() {
    if (state !== 'playing') return;
    if (pl.dead && !G.Coop.active) return;
    if (G.Evolve.busy) return;
    if (G.Evo && G.Evo.pending(pl)) { tryEvolve(maybeLevelUp); return; }
    if (tryAllyEvolve(maybeLevelUp)) return;
    if (pendingLevels <= 0) return;
    if (G.Coop.active && !G.Coop.pvp) {
      // En grupo, las cartas salen a la vez para todos y se espera a que elijan.
      if (G.Coop.players().every(p => p.dead)) return;
      pendingLevels--;
      G.Coop.levelStart(pl.level);
      return;
    }
    // Nunca abras cartas con el Pokémon caído (morir y recoger XP en el mismo frame).
    if (pl.dead) return;
    pendingLevels--;
    state = 'levelup';
    G.Audio.sfx('levelup');
    G.RunUI.showLevelUp(pl.level, G.LevelUp.offer(pl, G.Trainer.cardCount()), (card, done) => {
      try {
        G.Audio.sfx('confirm');
        if (card && card.apply) card.apply(pl);
      } catch (e) { console.error('[Game] carta', e); }
      if (done !== false) state = holdBy.length ? 'held' : 'playing';
      if (state === 'playing' || state === 'held') afterLevelUp();
    });
  }

  // ---------------- recogida ----------------

  const PICK_SFX = { xp: 'xp', xpBig: 'xp', coin: 'coin', heal: 'heal', bomb: 'break', magnet: 'confirm', ticket: 'shiny', ticket10: 'legend', item: 'legend', rrTok: 'confirm', banTok: 'select', active: 'click', gift: 'present' };

  /*
   * Cooperativo: la elección de objeto y las cartas de nivel no pueden taparse.
   * Si llega un objeto con las cartas abiertas, espera a que elijas carta; y si
   * las cartas llegan con la elección de objeto abierta, ésta vuelve a salir al
   * terminar. (Antes una cerraba la otra, nadie podía terminar de elegir y la
   * partida se quedaba parada para todos.)
   */
  let openItem = null;           // { cur, next, take } elección de objeto sin terminar
  const laterItems = [];         // objetos recogidos con las cartas de nivel abiertas
  function afterLevelUp() {
    if (state !== 'playing' && state !== 'held') return;
    if (openItem && !G.UI.isOpen('scr-item')) {
      const o = openItem;
      if (o.mine) { state = 'choice'; if (G.Coop.active && !G.Coop.pvp) G.Coop.holdStart(); }
      G.RunUI.showItemChoice(o.cur, o.next, o.take);
      return;
    }
    if (laterItems.length) offerItem(laterItems.shift());
  }

  /** Has cogido un objeto: si no llevas ninguno te lo pones; si no, eliges. */
  function offerItem(id) {
    if (!pl || !G.Items.BY[id]) return;
    if (state === 'levelup' || G.UI.isOpen('scr-levelup')) { laterItems.push(id); return; }
    let mine = false;            // esta elección es la que ha parado el juego
    const take = drop => {
      openItem = null;
      try {
        // `drop`: objeto que se suelta para hacer sitio; null = te quedas como estás
        if (drop !== null && !pl.hasItem(id)) {
          pl.equip(id, drop);
          if (pl.hasItem(id)) {
            G.Spawner.say('¡Llevas ' + G.Items.BY[id].name + '!', 2.6, true);
            G.Progress.event('item', { id });
          }
        }
      } catch (e) { console.error('[Game] objeto', e); }
      finally {
        if (mine && state === 'choice') state = holdBy.length ? 'held' : 'playing';
        if (mine && G.Coop.active) G.Coop.holdEnd();
        afterLevelUp();
      }
    };
    if (pl.hasItem(id)) { G.Spawner.say('Ya llevas ' + G.Items.BY[id].name, 2, true); return; }
    if (!pl.itemsFull) { take(undefined); return; }
    // Se para el juego mientras eliges; en grupo, para todos (como con las
    // fusiones). Antes en grupo seguía y te pegaban mientras elegías.
    if (state === 'playing' || state === 'held') {
      mine = true;
      state = 'choice';
      if (G.Coop.active && !G.Coop.pvp) G.Coop.holdStart();
    }
    openItem = { cur: pl.items.slice(), next: id, take, get mine() { return mine; } };
    try { G.RunUI.showItemChoice(pl.items.slice(), id, take); }
    catch (e) {
      console.error('[Game] objeto', e);
      openItem = null;
      if (mine && state === 'choice') {
        state = holdBy.length ? 'held' : 'playing';
        if (G.Coop.active && !G.Coop.pvp) G.Coop.holdEnd();
      }
    }
  }

  /** Ítems activos: para el juego mientras se elige (misma pantalla que el cambio de objeto). Devuelve true si lo ha parado. */
  function holdChoice() {
    if (state !== 'playing' || G.Coop.active) return false;
    state = 'choice';
    return true;
  }
  function releaseChoice() {
    if (state === 'choice') state = holdBy.length ? 'held' : 'playing';
  }

  /** @param who  quien lo ha cogido (en cooperativo puede ser un compañero) */
  function onCollect(p, who = pl) {
    const mine = who === pl;
    if (G.Coop.active && !G.Coop.isHost) {
      // Copia de un objeto del anfitrión: el efecto lo decide él.
      if (mine) G.Audio.sfx(PICK_SFX[p.kind]);
      return;
    }
    if (G.Coop.active) G.Coop.collected(p, who);
    if (mine || p.kind === 'bomb') G.Audio.sfx(PICK_SFX[p.kind]);
    if (p.kind === 'xp' || p.kind === 'xpBig') {
      if (G.Coop.pvp && who !== pl) return;
      const raw = p.value * (G.Coop.active ? G.Coop.xpFactor() : 1);
      pendingLevels += pl.gainXp(raw);
      if (G.RunAllies) G.RunAllies.onPlayerXp(raw * pl.xpMul);
      return;
    }
    if (p.kind === 'gift') {
      // El anfitrión tira el dado; quien lo coge recibe el premio (el invitado lo recibe por la red).
      const g = G.Season.rollGift(p.value === 1);
      // Amigo secreto: en cooperativo (no PvP) el regalo va a un compañero vivo al azar.
      const mates = G.Coop.active && !G.Coop.pvp ? everyone().filter(o => o !== who && !o.dead) : [];
      if (mates.length) G.Coop.secretGift(who, G.U.pick(mates), g);
      else if (who === pl) G.Season.applyGift(pl, g);
      else if (G.Coop.active) G.Coop.giftTo(who, g);
      return;
    }
    if (p.kind === 'coin') {
      if (G.Coop.pvp && who !== pl) return;
      pl.coins += p.value;
      G.FX.dmgText(who.x, who.y - who.bodyH - 6, '+' + p.value, '#ffd23f');
      return;
    }
    if (p.kind === 'item') {
      if (mine) offerItem(p.value);
      return;
    }
    if (p.kind === 'active') {
      if (mine && G.Actives) G.Actives.collect(pl, p);
      return;
    }
    if (p.kind === 'ticket' || p.kind === 'ticket10') {
      if (G.Coop.pvp && who !== pl) return;
      if (p.kind === 'ticket') pl.t1++; else pl.t10++;
      bankTickets();
      G.FX.dmgText(who.x, who.y - who.bodyH - 8, p.kind === 'ticket' ? '+1 ticket' : '¡Ticket ×10!', p.kind === 'ticket' ? '#ffd23f' : '#d9a6ff', true);
      G.FX.ring(who.x, who.y, 6, 50, p.kind === 'ticket' ? '#ffd23f' : '#c47bff', 0.4, 3);
      return;
    }
    if (p.kind === 'rrTok' || p.kind === 'banTok') {
      if (who !== pl) return;
      if (p.kind === 'rrTok') pl.rerollTok = (pl.rerollTok || 0) + 1;
      else pl.banTok = (pl.banTok || 0) + 1;
      const txt = p.kind === 'rrTok' ? '+1 cambio' : '+1 veto';
      const col = p.kind === 'rrTok' ? '#5fe08a' : '#ff5f6d';
      G.FX.dmgText(who.x, who.y - who.bodyH - 8, txt, col, true);
      G.FX.ring(who.x, who.y, 6, 50, col, 0.4, 3);
      G.UI.toast(txt);
      return;
    }
    if (p.kind === 'heal') {
      if (mine) pl.heal(pl.maxHp * 0.3);
      G.FX.ring(who.x, who.y, 6, 60, '#5fe08a', 0.4, 3);
      return;
    }
    if (p.kind === 'magnet') {
      G.Pickups.pullAll();
      G.FX.ring(who.x, who.y, 10, 420, '#ff9ed8', 0.6, 4);
      return;
    }
    if (p.kind === 'bomb') {
      if (G.U.dist2(who.x, who.y, pl.x, pl.y) < 500 * 500) G.Camera.kick(0.8);
      const R = G.Camera.outerRadius();
      G.FX.ring(who.x, who.y, 20, R, '#ff7b3d', 0.5, 6);
      for (const e of G.EnemyMgr.all()) {
        if (mine ? !G.Camera.sees(e.x, e.y, 0) : G.U.dist2(e.x, e.y, who.x, who.y) > R * R) continue;
        e.hurt(60 + pl.level * 14, '#ff7b3d', e.x - who.x, e.y - who.y, 160);
      }
    }
  }

  // ---------------- teclado ----------------

  function handleKeys() {
    if (G.SettingsUI.isOpen) { if (G.Input.tap('escape')) G.SettingsUI.close(); return; }
    // La Sentencia de Arceus / jefe de región: Espacio, Intro o Esc saltan la animación (si se puede).
    if (G.Judgment.cinematic && state === 'playing') {
      if (['space', 'enter', 'escape'].some(k => G.Input.tap(k))) G.Judgment.skip();
      return;
    }
    if (G.RiftBoss && G.RiftBoss.canSkipIntro && G.RiftBoss.canSkipIntro() && state === 'playing') {
      if (['space', 'enter', 'escape'].some(k => G.Input.tap(k))) G.RiftBoss.skipIntro(false);
      return;
    }
    if (G.RegionBoss && G.RegionBoss.cinematic && state === 'playing') {
      if (['space', 'enter', 'escape'].some(k => G.Input.tap(k))) G.RegionBoss.skip();
      return;
    }
    if (G.MegaCine && G.MegaCine.cinematic && state === 'playing') {
      if (['space', 'enter', 'escape'].some(k => G.Input.tap(k)) || G.Input.mouse().down) G.MegaCine.skip();
      return;
    }
    if (state === 'levelup' || (state === 'evolve' && G.UI.isOpen('scr-levelup'))) {
      if (G.Input.tap('escape')) { G.RunUI.cancelReplace(); return; }
      for (let i = 0; i < 8; i++) {
        if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) G.RunUI.pick(i);
      }
      if (state === 'levelup' && !G.RunUI.inVitaminPick()) {
        if (G.Input.tap('keyr')) G.RunUI.reroll();
        if (G.Input.tap('keyb')) G.RunUI.ban();
        if (G.Input.tap('space')) G.RunUI.skip();
      }
      return;
    }
    if (state === 'evolve') return;
    if (G.UI.isOpen('scr-item')) {
      if (G.ActivesUI && G.ActivesUI.screenOpen() && G.Input.tap('escape')) { G.ActivesUI.cancel(); return; }
      const cards = document.querySelectorAll('#item-cards .card');
      for (let i = 0; i < Math.min(cards.length, 9); i++) {
        if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) cards[i].click();
      }
      return;
    }
    if (state === 'ui') {
      // Esc en una subpantalla del menú vuelve al menú.
      if (G.Input.tap('escape') && !G.UI.isOpen('scr-profile') && ['scr-dex', 'scr-upgrades', 'scr-shop', 'scr-mimikyu', 'scr-delibird', 'scr-bag', 'scr-gacha', 'scr-friends', 'scr-rank', 'scr-goals', 'scr-diff'].some(G.UI.isOpen)
          && document.getElementById('pull-fx').classList.contains('hidden')) G.MenuUI.open();
      return;
    }
    if (state === 'watch') {
      if (G.Input.tap('escape')) G.Watch.leaveView();
      return;
    }
    if (state === 'tide') {
      for (let i = 0; i < 8; i++) {
        if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) G.SpawnTheme.pick(i);
      }
      if (G.Input.tap('space') || G.Input.tap('enter')) G.SpawnTheme.confirm();
      return;
    }
    if (state === 'capture') {
      if (G.UI.isOpen('scr-ally-preview')) {
        if (G.Input.tap('escape')) G.RunUI.allyPreviewDecline();
        else if (G.Input.tap('space') || G.Input.tap('enter')) G.RunUI.allyPreviewAccept();
        else {
          for (let i = 0; i < 2; i++) {
            if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) G.RunUI.allyPreviewSwap(i);
          }
        }
        return;
      }
      if (G.UI.isOpen('scr-ally')) {
        for (let i = 0; i < 2; i++) {
          if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) G.RunUI.pickAllyReplace(i);
        }
        return;
      }
      if (G.RunAllies && (G.Input.tap('space') || G.Input.tap('enter') || G.Input.tap('keyc')))
        G.RunAllies.confirmCapture();
      return;
    }
    if (G.Input.tap('escape') || G.Input.tap('keyp')) { togglePause(); return; }
    if ((state === 'paused' || G.UI.isOpen('scr-pause')) && pl) {
      for (let i = 0; i < 6; i++) {
        if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) G.RunUI.pauseKey(i);
      }
      if ((G.Input.tap('delete') || G.Input.tap('keyx')) && G.ActivesUI) G.ActivesUI.discardSel();
      return;
    }
    if (state !== 'playing' || !pl) return;
    if (pl.dead && G.Coop.active && !G.Coop.pvp) {
      if (G.Input.tap('keyq')) cycleWatch(-1);
      if (G.Input.tap('keye') || G.Input.tap('tab')) cycleWatch(1);
      return;
    }
    if (G.Actives && G.Actives.enabled() && !pl.dead) {
      // Ítems activos: teclas 1..N (también el teclado numérico).
      const n = G.Actives.slots(pl);
      for (let i = 0; i < n; i++) {
        if (G.Input.tap('digit' + (i + 1)) || G.Input.tap('numpad' + (i + 1))) { G.Actives.use(pl, i); return; }
      }
    }
    if (G.Input.tap('keyc') && G.RunAllies) {
      const e = G.RunAllies.nearestCapturable(pl);
      if (e) G.RunAllies.startCapture(e);
      return;
    }
    if (G.Input.tap('keyf')) {
      const next = G.Settings.get('aim') === 'manual' ? 'auto' : 'manual';
      G.Settings.set('aim', next);
      G.UI.toast(next === 'manual' ? 'Mira: manual' : 'Mira: automática', 1600);
    }
    if (G.Input.tap('keyt')) toggleDashLock();
    if (G.Input.tap('keym') && G.Mega && G.Mega.debugArm) G.Mega.debugArm();
  }

  function toggleDashLock() {
    if (!pl) return;
    pl.dashLock = !pl.dashLock;
    G.Audio.sfx('select');
    G.UI.toast(pl.dashLock ? 'Embestidas bloqueadas' : 'Embestidas desbloqueadas', 1600);
  }

  // ---------------- bucle ----------------

  let deathT = 0;
  let pvpOver = null;
  let watch = null;
  function watched() {
    if (!pl || !pl.dead || !G.Coop.active || G.Coop.pvp) return (watch = null);
    if (watch && (watch.dead || !G.Coop.puppets().includes(watch))) watch = G.Coop.puppets().find(p => !p.dead) || null;
    return watch;
  }
  function cycleWatch(dir) {
    if (G.Coop.pvp) return;
    const list = [null, ...G.Coop.puppets().filter(p => !p.dead)];
    if (list.length < 2) return;
    watch = list[(list.indexOf(watched()) + dir + list.length) % list.length];
    pl.net = pl.net || {};
    pl.net.wa = watch && watch.uid ? watch.uid : '';
    G.Audio.sfx('click');
  }
  function cameraTarget() { return (watched() || pl); }

  // Estado modal sin su pantalla: al rato se vuelve a jugar (no es una pausa elegida).
  let stuckT = 0;
  function screenMissing() {
    if (state === 'levelup') return !G.UI.isOpen('scr-levelup');
    if (state === 'choice') return !G.UI.isOpen('scr-item');
    if (state === 'evolve') return !(G.Evolve && G.Evolve.cinematic) && !G.UI.isOpen('scr-levelup');
    if (state === 'tide') return !G.UI.isOpen('scr-tide');
    if (state === 'capture') return !(G.RunAllies && (G.RunAllies.inCine || G.RunAllies.inPreview));
    return false;
  }
  function recoverStuck(dt) {
    if (!pl || state === 'ui' || state === 'over' || state === 'watch' || state === 'paused' || !screenMissing()) {
      stuckT = 0;
      return;
    }
    stuckT += dt;
    if (stuckT < 0.45) return;
    stuckT = 0;
    console.warn('[Game] estado sem tela', state);
    if (state === 'levelup') {
      state = holdBy.length ? 'held' : 'playing';
      afterLevelUp();
    } else if (state === 'choice') {
      openItem = null;
      state = holdBy.length ? 'held' : 'playing';
      if (G.Coop.active) G.Coop.holdEnd();
      afterLevelUp();
    } else if (state === 'evolve') {
      if (G.Evolve && G.Evolve.abort) G.Evolve.abort();
      if (state === 'evolve') state = holdBy.length ? 'held' : 'playing';
    } else if (state === 'tide' && G.SpawnTheme && G.SpawnTheme.finish) G.SpawnTheme.finish();
    else if (state === 'capture') setCapture(false);
  }

  let frameDt = 0, speedK = 1;
  let fpsShown = 60, fpsAcc = 0, fpsN = 0;
  // ?dev + FPS: milissegundos do último quadro (chão, inimigos, combate, tiros, efeitos, desenho).
  let perfNoSpawn = false, perfInvuln = false;
  let lastRenderTs = 0, perfShow = {}, perfShowN = 0;
  let profMap = 0, profEne = 0, profCmb = 0, profPrj = 0, profFx = 0, profDrw = 0;
  let vignetteGrad = null, vignetteW = 0, vignetteH = 0;
  // El siguiente fotograma se pide ANTES de nada: si algo falla a mitad, el
  // juego sigue (antes se quedaba congelado para siempre y había que recargar;
  // así se perdió una partida enorme al abrirse una grieta).
  // Si falla fotograma tras fotograma (el juego ya no avanza ni se ve), la
  // partida se da por terminada a los ~3 s y se guarda: tiempo, derrotados,
  // récords y ranking. Mejor eso que una pantalla negra y perderlo todo.
  let loopErrs = 0, errRun = 0, throwLeft = 0;
  // Un subsistema que lanza excepción no debe parar a los demás ni dejar el fotograma a medias
  // (antes: un fallo en un campo/hazard/FX cortaba todo el update y, a los ~3 s, echaba de la run).
  // Si el MISMO subsistema falla 120 fotogramas seguidos, se relanza y manda el corte de siempre.
  const sfFail = Object.create(null);
  function sf(tag, fn) {
    G.Diag.ph = tag;
    try { fn(); sfFail[tag] = 0; }
    catch (e) {
      G.Diag.err(tag, e);
      if ((sfFail[tag] = (sfFail[tag] | 0) + 1) >= 120) { sfFail[tag] = 0; throw e; }
    }
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    try { frame(ts); errRun = 0; }
    catch (e) {
      G.Diag.err('frame', e);
      if (loopErrs++ < 5) console.error('[Game] fallo en un fotograma:', e);
      try { G.Input.endFrame(); } catch (e2) { /* nada */ }
      errRun++;
      if (errRun >= 180 && pl && state !== 'ui' && state !== 'over' && state !== 'watch') {
        errRun = -1;
        try {
          writeCkpt();
          G.UI.hideAll();
          const ok = quitRun();
          G.UI.toast(G.T(ok
            ? 'El juego ha fallado: tu partida se ha guardado hasta aquí'
            : 'No se pudo guardar la partida en este aparato'), 5000);
        } catch (e2) { console.error('[Game] no se pudo cerrar la partida:', e2); }
      }
    }
  }

  function frame(ts) {
    if (throwLeft > 0) { throwLeft--; throw new Error('debug'); }
    if (G.Sprites.beginFrame) G.Sprites.beginFrame();
    const real = (ts - last) / 1000 || 0;
    if (state === 'playing') G.Diag.frame(real);
    if (G.World.noteFrame) G.World.noteFrame(real);
    const dt = Math.min(1 / 30, real) * speedK;
    last = ts;
    if (state === 'playing') G.Settings.sample(real);
    fpsAcc += real; fpsN++;
    if (fpsAcc >= 0.5) { fpsShown = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    frameDt = state === 'playing' ? dt : 0;

    G.Diag.ph = 'input';
    if (G.Pad && G.Pad.poll) G.Pad.poll(real);
    handleKeys();
    G.Diag.ph = 'update';

    if (state === 'playing' || (G.Coop.pvp && pl && (state === 'levelup' || state === 'choice'))) update(dt);
    else if (state === 'capture' && pl) captureTick(dt);
    else if (state === 'watch' && pl) watchTick(dt);
    else if (state === 'evolve' && pl) {
      if (flashT > 0) flashT -= dt;
      G.Evolve.tick(dt);
      G.FX.update(dt);
      G.Camera.follow(pl.x, pl.y, dt);
    } else if (pl && state !== 'ui') { G.FX.update(dt * 0.25); pl.anim.update(dt * 0.25); }
    // La red se atiende siempre (también con las cartas de nivel abiertas).
    G.Diag.ph = 'coop';
    if (G.Coop.active && pl && state !== 'ui' && state !== 'over') G.Coop.tick(dt);
    if (G.Watch && G.Watch.hosting && state !== 'ui' && state !== 'over') G.Watch.tickHost(dt);

    if (hurtEdgeT > 0 && pl && state !== 'ui' && state !== 'over') {
      hurtEdgeT = Math.max(0, hurtEdgeT - Math.min(1 / 30, real) * speedK);
    }
    G.Diag.ph = 'render';
    if (pl && state !== 'ui') render(); else Backdrop.render(ctx, w, h, dpr, dt);
    G.Diag.ph = 'ui';
    G.UI.tick(dt);
    recoverStuck(Math.min(1 / 30, real));

    G.Input.endFrame();
  }

  function captureTick(dt) {
    if (flashT > 0) flashT -= dt;
    if (G.RunAllies) G.RunAllies.update(dt, pl);
    G.FX.update(dt);
    G.Camera.follow(pl.x, pl.y, dt);
  }

  function setCapture(on) {
    if (on && state === 'playing') state = 'capture';
    else if (!on && state === 'capture') state = 'playing';
  }

  function pinCine(dt, kind) {
    cineStuck += dt;
    // La entrada de Mewtwo acaba en ~21 s y la de Lugia en ~32 s (T.END).
    // El corte tiene que quedar después de ese fin: si salta antes, pinCine
    // guarda y cierra la partida con la cine todavía en marcha.
    let cap = kind === 'mega' ? 12 : kind === 'invasion' ? 6.4 : 14;
    if (kind === 'region') cap = (G.RegionBoss && G.RegionBoss.cineLimit) ? G.RegionBoss.cineLimit() : 40;
    if (cineStuck < cap) return false;
    if (!cineForce) {
      cineForce = true;
      try {
        if (kind === 'judge' && G.Judgment.skip) G.Judgment.skip();
        else if (kind === 'region' && G.RegionBoss.skip) G.RegionBoss.skip();
        else if (kind === 'mega' && G.MegaCine.skip) G.MegaCine.skip();
        else if (kind === 'invasion' && G.Invasion.cineTick) G.Invasion.cineTick(30);
      } catch (e) { console.error('[Game] cine', e); }
      return false;
    }
    writeCkpt();
    quitRun();
    return true;
  }

  function update(dt) {
    const coop = G.Coop.active;
    if (pl && (!isFinite(pl.x) || !isFinite(pl.y))) {
      if (!nanQuit) { nanQuit = true; writeCkpt(); quitRun(); }
      return;
    }
    const cineOn = (G.Invasion && G.Invasion.cinematic) || (G.Judgment && G.Judgment.cinematic)
      || (G.RegionBoss && G.RegionBoss.cinematic) || (G.MegaCine && G.MegaCine.cinematic);
    if (!cineOn) { cineStuck = 0; cineForce = false; }
    if (flashT > 0) flashT -= dt;
    // Cartel de la Invasión: el reloj y el resto del mundo esperan.
    if (G.Invasion && G.Invasion.cinematic) {
      G.Invasion.cineTick(dt);
      if (pinCine(dt, 'invasion')) return;
      pl.anim.update(dt);
      G.World.update(dt, G.Camera);
      G.FX.update(dt);
      G.Camera.follow(pl.x, pl.y, dt);
      return;
    }
    // La Sentencia de Arceus / jefe de región: mientras dura la animación, todo lo demás se para.
    if (G.Judgment.cinematic) {
      G.Judgment.cineTick(dt);
      if (pinCine(dt, 'judge')) return;
      pl.anim.update(dt);
      if (coop) for (const p of G.Coop.puppets()) p.netUpdate(dt);
      G.World.update(dt, G.Camera);
      G.FX.update(dt);
      G.Audio.music(G.Judgment.music);
      return;
    }
    if (G.RegionBoss && G.RegionBoss.cinematic) {
      G.RegionBoss.cineTick(dt);
      if (pinCine(dt, 'region')) return;
      pl.anim.update(dt);
      if (coop) for (const p of G.Coop.puppets()) p.netUpdate(dt);
      G.World.update(dt, G.Camera);
      G.FX.update(dt);
      G.Audio.music(G.RegionBoss.music);
      return;
    }
    if (G.MegaCine && G.MegaCine.cinematic) {
      G.MegaCine.tick(dt);
      if (pinCine(dt, 'mega')) return;
      if (coop) for (const p of G.Coop.puppets()) p.netUpdate(dt);
      G.World.update(dt, G.Camera);
      G.FX.update(dt);
      const mf = G.MegaCine.focus || pl;
      G.Camera.follow(mf.x, mf.y, dt);
      return;
    }
    // Tras caer, deja que se vea la animación de Faint antes del resumen.
    // (En la arena de la grieta no: allí caer sólo te echa de vuelta.)
    if (pl.dead && !coop && !G.Rift.inArena) {
      if (G.RegionBoss && G.RegionBoss.active) G.RegionBoss.update(dt, pl, time);
      if (state === 'over') return;
      deathT += dt;
      pl.update(dt);
      G.EnemyMgr.update(dt * 0.3, pl);
      G.FX.update(dt);
      G.Camera.follow(pl.x, pl.y, dt);
      if (deathT > 1.3) { deathT = 0; endRun(true); }
      return;
    }
    const tdt = dt * (G.Tiers.timeMul ? G.Tiers.timeMul() : 1);
    time += tdt;
    if (G.Mega && pl && !pl.dead && !(G.Coop && G.Coop.pvp)) {
      const root = G.Evo ? G.Evo.rootOf(pl.dex) : pl.dex;
      G.Mega.addBond(root, tdt);
      bondAcc += tdt;
      if (bondAcc >= 60) { bondAcc = 0; G.DB.commitIdle(); }
      if (pl.form === 'mega' && pl.refreshMega) pl.refreshMega();
      G.Mega.tryStart(pl);
    }

    const b = Math.floor(time / 240);
    if (b !== biome && !(G.WeekEvent && G.WeekEvent.running()) && !G.Rift.inArena && !G.Rift.exclusive && !G.Judgment.active && !(G.RegionBoss && G.RegionBoss.active)) {
      biome = b;
      G.World.setBiome(b);
      G.Audio.sfx('biome');
      G.FX.ring(pl.x, pl.y, 10, G.Camera.outerRadius(), '#ffffff', 0.7, 6);
      if (G.SpawnTheme && G.SpawnTheme.shouldOffer() && G.SpawnTheme.offer(time, { sfx: false })) return;
      G.Spawner.say('— ' + G.World.biomeName() + ' —', 3);
    }

    pl.frozen = (coop && (G.UI.isOpen('scr-pause') || G.UI.isOpen('scr-item') || (G.Coop.pvp && state === 'levelup')))
      || !!(G.RiftBoss && G.RiftBoss.holdsPlayer && G.RiftBoss.holdsPlayer());
    G.Diag.ph = 'player';
    pl.update(dt);
    if (G.Actives) G.Actives.tick(pl, dt);
    const cam = cameraTarget();
    if (G.Coop.pvp && pl.dead && !pl.eliminated && !G.Coop.pvpArena && !G.Rift.holds(pl)) {
      pl.eliminated = true;
      G.Spawner.say('Has sido eliminado', 2.6, true);
    }
    if (coop) {
      for (const p of G.Coop.puppets()) { p.netUpdate(dt); G.Combat.ghostOrbit(p, dt, time); }
      if (pl.dead && !G.Coop.pvp) reviveTick(dt);
    }
    G.Camera.follow(cam.x, cam.y, dt);
    G.Diag.ph = 'world';
    G.World.update(dt, G.Camera);

    const all = everyone();
    G.Diag.ph = 'spawn';
    if (perfInvuln && pl && G.Tiers.perfLab()) { pl.invuln = Math.max(pl.invuln, 1); pl.hp = pl.maxHp; }
    if (!coop || G.Coop.isHost) {
      G.Path.update(dt, all);
      if (!(perfNoSpawn && G.Tiers.perfLab())) G.Spawner.update(tdt, all, time);
    }
    else G.Spawner.tickBanner(dt);
    let tProf = performance.now();
    G.Diag.ph = 'enemies';
    G.EnemyMgr.update(dt, all);
    if (G.Invasion) G.Invasion.update(dt, pl, time);
    G.EnemyMgr.rebuildGrid();
    profEne = performance.now() - tProf;
    tProf = performance.now();
    sf('combat.tick', () => G.Combat.tick(dt, pl, time));
    const cmbTick = performance.now() - tProf;
    if (G.RunAllies) {
      sf('allies.update', () => G.RunAllies.update(dt, pl));
      sf('allies.combat', () => G.RunAllies.combatTick(dt, time));
    }
    if (G.Buffs) sf('buffs', () => { for (const u of G.Buffs.living()) G.Buffs.recompute(u); });
    tProf = performance.now();
    sf('projectiles.update', () => G.Projectiles.update(dt, pl, G.EnemyMgr.all()));
    profPrj = performance.now() - tProf;
    tProf = performance.now();
    sf('combat.resolve', () => G.Combat.resolve(dt, pl, time));
    profCmb = cmbTick + (performance.now() - tProf);
    sf('combat.fields', () => G.Combat.updateFields(dt));
    sf('pickups', () => G.Pickups.update(dt, all, onCollect));
    sf('hazards', () => G.Hazards.update(dt));
    sf('interact', () => G.Interact.update(dt, pl));
    sf('rift', () => G.Rift.update(dt, pl, time));
    sf('judgment', () => G.Judgment.update(dt, pl, time));
    if (G.RegionBoss) sf('regionboss', () => G.RegionBoss.update(dt, pl, time));
    sf('events', () => G.Events.update(dt, all, time));
    sf('weather', () => G.Weather.update(dt, time, pl));
    if (G.XmasRun) sf('xmasrun', () => G.XmasRun.update(dt, time, pl));
    sf('grace', () => G.Grace.tick(dt));
    tProf = performance.now();
    sf('fx.update', () => G.FX.update(dt));
    profFx = performance.now() - tProf;

    G.Diag.ph = 'post';
    G.Audio.music(runMusic());
    if (!coop || G.Coop.isHost || G.Coop.pvp) maybeLevelUp();
    if (G.Coop.isHost) checkAllDown(dt);
    const cap = G.Tiers.cap();
    if ((!coop || G.Coop.isHost) && cap && time >= cap && !pl.dead && !G.Rift.inArena && !G.Judgment.active && !(G.Invasion && G.Invasion.active)) winRun();
    noteCheckpoint();
  }

  /** Caído en grupo: un compañero a tu lado te va levantando. */
  function reviveTick(dt) {
    const helper = G.Coop.puppets().some(p => !p.dead && G.U.dist2(p.x, p.y, pl.x, pl.y) < 56 * 56);
    pl.reviveT = helper ? (pl.reviveT || 0) + dt : Math.max(0, (pl.reviveT || 0) - dt * 0.5);
    if (pl.reviveT >= G.Player.REVIVE_TIME) pl.revive(0.5);
  }

  /** Anfitrión: si caéis todos, se acaba (tras ver caer al último). */
  function checkAllDown(dt) {
    if (G.Coop.pvp) { checkPvp(dt); return; }
    if (G.Rift.inArena || !G.Coop.players().every(p => p.dead)) { deathT = 0; return; }
    deathT += dt;
    if (deathT > 1.6) {
      deathT = 0;
      G.Coop.over(summary());
      endRun(true);
    }
  }

  function pvpLiving() {
    return G.Coop.players().filter(p => !p.dead && !p.eliminated);
  }

  /** PvP: muerte en el mapa elimina; a los 15 min arena; último vivo gana. */
  function checkPvp(dt) {
    for (const p of G.Coop.players()) {
      if (p.dead && !p.eliminated && !G.Coop.pvpArena && !G.Rift.holds(p)) p.eliminated = true;
    }
    const alive = pvpLiving();
    if (alive.length <= 1) {
      deathT += dt;
      if (deathT > 1.6) {
        deathT = 0;
        const w = alive[0];
        pvpOver = { won: !!(w && w.uid === pl.uid) };
        G.Coop.over(Object.assign(summary(), { why: 'pvp', pvp: 1, win: w ? w.uid : '' }));
        endRun(!pvpOver.won);
      }
      return;
    }
    deathT = 0;
    if (!G.Coop.pvpArena && time >= G.Coop.AT) G.Rift.startPvpArena();
  }

  // ---------------- dibujo ----------------

  function drawScene(cam, extra) {
    const t = performance.now() / 1000;
    const g0 = performance.now();
    G.World.drawGround(ctx, cam);
    profMap = performance.now() - g0;
    G.World.drawLiquid(ctx, cam, t);
    if (G.RiftBoss && G.RiftBoss.drawFloor) G.RiftBoss.drawFloor(ctx);
    if (G.RegionBoss && G.RegionBoss.drawFloor) G.RegionBoss.drawFloor(ctx);
    G.Hazards.draw(ctx);
    G.Combat.drawGroundFields(ctx);
    G.Pickups.draw(ctx);

    // Todo lo que tiene "pies" se ordena por Y: objetos, enemigos, jugador.
    const items = [];
    // Los planos (manantiales, trampas) siempre debajo de todo lo demás.
    for (const p of G.World.visibleProps(cam)) items.push({ y: p.flat ? p.y - 4000 : p.y, prop: p });
    for (const e of G.EnemyMgr.drawables(cam)) items.push({ y: e.y, ent: e });
    if (G.RunAllies) for (const a of G.RunAllies.drawables()) items.push({ y: a.y, ent: a });
    for (const e of extra) items.push({ y: e.y, ent: e });
    const rift = G.Rift.drawable();
    if (rift) items.push({ y: rift.y, ent: rift });
    const arceus = pl && state !== 'ui' ? G.Judgment.drawable() : null;
    if (arceus) items.push({ y: arceus.y, ent: arceus });
    if (G.RegionBoss && G.RegionBoss.drawables) {
      for (const d of G.RegionBoss.drawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.mewDrawables) {
      for (const d of G.RiftBoss.mewDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.celebiDrawables) {
      for (const d of G.RiftBoss.celebiDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.enteiDrawables) {
      for (const d of G.RiftBoss.enteiDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.kyogreDrawables) {
      for (const d of G.RiftBoss.kyogreDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.regirockDrawables) {
      for (const d of G.RiftBoss.regirockDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.registeelDrawables) {
      for (const d of G.RiftBoss.registeelDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.regiceDrawables) {
      for (const d of G.RiftBoss.regiceDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.groudonDrawables) {
      for (const d of G.RiftBoss.groudonDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.suicuneDrawables) {
      for (const d of G.RiftBoss.suicuneDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.moltresDrawables) {
      for (const d of G.RiftBoss.moltresDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.articunoDrawables) {
      for (const d of G.RiftBoss.articunoDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.zapdosDrawables) {
      for (const d of G.RiftBoss.zapdosDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.latiDrawables) {
      for (const d of G.RiftBoss.latiDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.jirachiDrawables) {
      for (const d of G.RiftBoss.jirachiDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.xerneasDrawables) {
      for (const d of G.RiftBoss.xerneasDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.yveltalDrawables) {
      for (const d of G.RiftBoss.yveltalDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.dialgaDrawables) {
      for (const d of G.RiftBoss.dialgaDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.palkiaDrawables) {
      for (const d of G.RiftBoss.palkiaDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.giratinaDrawables) {
      for (const d of G.RiftBoss.giratinaDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.regigigasDrawables) {
      for (const d of G.RiftBoss.regigigasDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.hoohDrawables) {
      for (const d of G.RiftBoss.hoohDrawables()) items.push({ y: d.y, ent: d });
    }
    if (G.RiftBoss && G.RiftBoss.raikouDrawables) {
      for (const d of G.RiftBoss.raikouDrawables()) items.push({ y: d.y, ent: d });
    }
    if (pl && state !== 'ui') for (const d of G.Events.drawables()) items.push({ y: d.y, ent: d });
    const PY = G.Perf && G.Perf.on(), tSort = PY ? performance.now() : 0;
    items.sort((a, b) => a.y - b.y);
    if (PY) { G.Perf.add('ysSort', performance.now() - tSort); G.Perf.count('items', items.length); }
    for (const it of items) {
      ctx.save();
      try {
        if (it.prop) G.World.drawProp(ctx, it.prop, t);
        else it.ent.draw(ctx);
      } catch (e) { /* un sprite roto no tumba el fotograma ni oculta los ataques */ }
      finally { ctx.restore(); }
    }
  }

  // Capa de dibujo aislada: si falla, se devuelve la pila del canvas (save/restore) y el estado
  // (alpha, filtro, sombra, composición) a como estaba, para que no se contagie al resto del fotograma.
  let drawErrs = 0;
  function layer(tag, fn) {
    ctx.save();
    try { fn(); drawErrs = 0; }
    catch (e) {
      G.Diag.err('draw.' + tag, e);
      if (++drawErrs >= 180 && pl && state !== 'ui' && state !== 'over') throw e;   // 3 s fallando: el corte de siempre
    } finally {
      ctx.restore();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; ctx.shadowBlur = 0;
    }
  }
  function render() {
    // reset() (si existe) vacía además la pila de save/restore, el clip y todo el estado.
    if (ctx.reset) ctx.reset();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; ctx.shadowBlur = 0;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    try {
      ctx.scale(G.Camera.scale, G.Camera.scale);
      G.Camera.apply(ctx);
      const d0 = performance.now();
      G.Diag.ph = 'draw.scene';
      G.Perf.time('ysort', () => drawScene(G.Camera, G.Coop.active ? [pl, ...G.Coop.puppets()] : [pl]));
      G.Perf.time('prjD', () => layer('projectiles', () => G.Projectiles.draw(ctx)));
      layer('airfields', () => G.Combat.drawAirFields(ctx));
      G.Perf.time('fxD', () => layer('fx', () => G.FX.draw(ctx)));
      if (G.XmasRun) layer('xmasrun', () => G.XmasRun.draw(ctx));   // Run de Navidad: luz del árbol
      profDrw = performance.now() - d0 - profMap;
      if (G.MegaCine) layer('megacine', () => G.MegaCine.draw(ctx));
      layer('judgment.air', () => G.Judgment.drawAir(ctx));
      if (G.RegionBoss) layer('region.air', () => G.RegionBoss.drawAir(ctx));
      layer('grace', () => G.Grace.draw(ctx));
      if (G.RiftBoss && G.RiftBoss.drawAir) layer('rift.air', () => G.RiftBoss.drawAir(ctx));
    } finally {
      ctx.restore();
    }

    G.Diag.ph = 'draw.weather';
    G.Weather.draw(ctx, w, h, frameDt);
    if (G.MoonValley) G.MoonValley.draw(ctx, w, h, frameDt);   // evento: aurora + vaga-lumes (fx ≥ 1)
    if (G.AuroraTundra) G.AuroraTundra.draw(ctx, w, h, frameDt);   // evento: aurora + neve caindo (fx ≥ 1)
    if (G.Xmas) G.Xmas.draw(ctx, w, h, frameDt);   // Natal: vinheta fria, luzes quentes, neve em 2 camadas (fx ≥ 1)
    if (!vignetteGrad || vignetteW !== w || vignetteH !== h) {
      vignetteW = w; vignetteH = h;
      vignetteGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.78);
      vignetteGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vignetteGrad.addColorStop(1, 'rgba(0,0,0,.5)');
    }
    ctx.fillStyle = vignetteGrad;
    ctx.fillRect(0, 0, w, h);
    // Niebla: la viñeta se cierra un poco (sin tapar el centro).
    const fog = G.Weather.vignette;
    if (fog > 0) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.62);
      g.addColorStop(0, 'rgba(200,205,220,0)');
      g.addColorStop(1, `rgba(200,205,220,${0.45 * fog})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (G.RegionBoss && G.RegionBoss.drawLight) layer('region.light', () => G.RegionBoss.drawLight(ctx, w, h));
    if (G.RiftBoss && G.RiftBoss.drawOverlay) layer('rift.overlay', () => G.RiftBoss.drawOverlay(ctx, w, h));
    if (G.XmasRun) layer('xmasrun.hud', () => G.XmasRun.drawHud(ctx, w, h));   // flecha hacia la luz fuera de pantalla
    G.Diag.ph = 'draw.hud';
    cv.classList.toggle('aim-manual', state === 'playing' && G.Settings.get('aim') === 'manual' && !(G.Touch && G.Touch.active));
    if (!G.Judgment.cinematic && !(G.RegionBoss && G.RegionBoss.cinematic) && !(G.Evolve && G.Evolve.cinematic) && !(G.MegaCine && G.MegaCine.cinematic) && !(G.Invasion && G.Invasion.cinematic)) G.HUD.draw(ctx, w, h, pl, st);
    if (G.Invasion && G.Invasion.cinematic) G.Invasion.drawCine(ctx, w, h);
    layer('judgment.overlay', () => G.Judgment.drawOverlay(ctx, w, h));
    if (G.RegionBoss) layer('region.overlay', () => G.RegionBoss.drawOverlay(ctx, w, h));
    if (G.Evolve) layer('evolve.overlay', () => G.Evolve.drawOverlay(ctx, w, h));
    if (G.MegaCine) layer('megacine.overlay', () => G.MegaCine.drawOverlay(ctx, w, h));
    if (G.RunAllies && state !== 'ui') {
      ctx.save();
      ctx.scale(G.Camera.scale, G.Camera.scale);
      G.Camera.apply(ctx);
      G.RunAllies.drawPrompt(ctx, G.Camera);
      ctx.restore();
      G.RunAllies.drawCine(ctx, w, h);
    }
    if (state !== 'watch') G.Touch.draw(ctx);
    if (G.Settings.get('fps')) {
      ctx.save();
      ctx.font = G.font(700, 11);
      ctx.textAlign = 'right';
      ctx.fillStyle = fpsShown >= 50 ? '#5fe08a' : fpsShown >= 30 ? '#ffd23f' : '#ff5f6d';
      ctx.fillText(fpsShown + ' FPS', w - 10, h - 8);
      if (/\bdev\b/.test(location.search)) {
        ctx.fillStyle = '#fff';
        const ms = (n) => (n || 0).toFixed(1);
        ctx.fillText('map ' + ms(profMap) + ' ene ' + ms(profEne) + ' cmb ' + ms(profCmb) + ' prj ' + ms(profPrj) + ' fx ' + ms(profFx) + ' drw ' + ms(profDrw), w - 10, h - 22);
        if (++perfShowN % 30 === 1) perfShow = G.Perf.summary().med || {};
        const pm = perfShow;
        ctx.fillText('ysort ' + ms(pm.ysort) + ' prjD ' + ms(pm.prjD) + ' fxD ' + ms(pm.fxD) + ' (med)', w - 10, h - 36);
      }
      ctx.restore();
    }
    if (G.Perf.on()) {
      const nowP = performance.now();
      G.Perf.add('map', profMap); G.Perf.add('ene', profEne); G.Perf.add('cmb', profCmb);
      G.Perf.add('prj', profPrj); G.Perf.add('fx', profFx);
      G.Perf.endFrame(lastRenderTs ? nowP - lastRenderTs : 0);
      lastRenderTs = nowP;
    }
    drawHurtEdge(ctx, w, h);
    if (flashT > 0) {
      ctx.save();
      // "Menos destellos": el fogonazo de pantalla se queda en un tercio.
      ctx.globalAlpha = Math.min(1, flashT / flashDur * 1.4) * (G.Settings.get('calm') ? 0.3 : 1);
      ctx.fillStyle = flashCol;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function watchTick(dt) {
    if (flashT > 0) flashT -= dt;
    time = G.Watch.viewTime;
    const sub = document.getElementById('watch-sub');
    if (sub) sub.textContent = G.U.mmss(time);
    G.Spawner.tickBanner(dt);
    const b = Math.floor(time / 240);
    if (b !== biome && !G.Rift.inArena && !G.Judgment.active && !(G.RegionBoss && G.RegionBoss.active)) {
      biome = b;
      G.World.setBiome(b);
    }
    if (G.Judgment.cinematic) {
      G.Judgment.cineTick(dt);
      if (pl) pl.anim.update(dt);
      G.World.update(dt, G.Camera);
      G.FX.update(dt);
      G.Audio.music(G.Judgment.music);
      return;
    }
    if (G.RegionBoss && G.RegionBoss.cinematic) {
      G.RegionBoss.cineTick(dt);
      if (pl) pl.anim.update(dt);
      G.World.update(dt, G.Camera);
      G.FX.update(dt);
      G.Audio.music(G.RegionBoss.music);
      return;
    }
    if (pl) {
      if (pl.net) pl.netUpdate(dt);
      else pl.anim.update(dt);
      G.Camera.follow(pl.x, pl.y, dt);
    }
    G.World.update(dt, G.Camera);
    G.EnemyMgr.update(dt, pl);
    G.EnemyMgr.rebuildGrid();
    G.Projectiles.update(dt, pl, G.EnemyMgr.all());
    G.FX.update(dt);
    G.Hazards.update(dt);
    G.Events.update(dt, pl ? [pl] : [], time);
    G.Rift.update(dt, pl, time);
    G.Judgment.update(dt, pl, time);
    if (G.RegionBoss) G.RegionBoss.update(dt, pl, time);
    G.Weather.update(dt, time, pl);
    G.Audio.music(runMusic());
  }

  function startWatch(cfg) {
    G.UI.hideAll();
    G.UI.chrome(false);
    if (G.RunChrome) G.RunChrome.hide();
    G.FX.clear();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.EnemyMgr.clear();
    G.Pickups.clear();
    G.Spawner.reset();
    G.Rift.reset();
    G.Judgment.reset();
    if (G.RegionBoss) G.RegionBoss.reset();
    G.Events.reset();
    G.Weather.reset();
    if (G.XmasRun) G.XmasRun.reset();
    G.Path.clear();
    G.Hazards.clear();
    runSeed = cfg.seed | 0;
    G.Trainer.run = Object.assign({}, G.Trainer.perks({}), { chestMul: cfg.chestMul || 1 });
    G.World.reset(runSeed);
    biome = cfg.biome | 0;
    G.World.setBiome(biome, true);
    time = 0;
    const mon = G.DEX_BY[cfg.dex] || G.DEX_BY[25];
    pl = new G.Player(mon, {}, !!cfg.shiny);
    pl.remote = true;
    pl.tag = cfg.name || '';
    pl.net = { x: 0, y: 0, ang: Math.PI / 2, walk: 0, hp: pl.maxHp, maxHp: pl.maxHp, dead: 0, mv: '', ml: 1, mag: 78, aim: Math.PI / 2, rev: 0 };
    G.Sprites.preload(G.Evo ? G.Evo.family(mon.dex) : [mon.dex], 8000, pl.shiny);
    G.Camera.x = 0; G.Camera.y = 0;
    G.Audio.music(runBiomeMusic(biome));
    state = 'watch';
  }

  function endWatch() {
    G.Trainer.run = null;
    pl = null;
    state = 'ui';
    Backdrop.restore();
    G.UI.chrome(true);
  }

  function syncWatch(msg) {
    time = msg.t || time;
    if (!pl) return;
    pl.level = msg.lv || pl.level;
    pl.xp = msg.xp || 0;
    pl.xpNext = msg.xn || pl.xpNext;
    pl.kills = msg.ki || 0;
    pl.bosses = msg.bo || 0;
    pl.coins = msg.co || 0;
    if (msg.tk) { pl.t1 = msg.tk[0] || 0; pl.t10 = msg.tk[1] || 0; }
  }

  // ---------------- fondo de los menús ----------------

  /**
   * El mundo de verdad, con Pokémon salvajes paseando y la cámara a la deriva.
   * Así el menú enseña desde el primer segundo cómo se ve el juego.
   */
  const Backdrop = (() => {
    let wanderers = [], t = 0, ready = false, biomeT = 0, bi = 0;
    const CAST = [1, 4, 7, 25, 133, 52, 39, 35, 16, 43, 60, 69, 74, 92, 129, 147, 113, 143, 54, 79];

    function init() {
      G.World.reset(4242);
      G.World.setBiome(0, true);
      G.Camera.x = 0; G.Camera.y = 0;
      wanderers = CAST.map(dex => spawn(dex, true));
      ready = true;
    }

    function spawn(dex, anywhere) {
      const a = new G.Sprites.Animator(dex, 1);
      const r = G.Sprites.bodyRadius(dex);
      let x = 0, y = 0;
      for (let i = 0; i < 20; i++) {
        x = G.Camera.x + G.U.rand(-1, 1) * (anywhere ? G.Camera.w * 0.6 : G.Camera.w * 0.7);
        y = G.Camera.y + G.U.rand(-1, 1) * (anywhere ? G.Camera.h * 0.6 : G.Camera.h * 0.7);
        if (G.World.isFree(x, y, r)) break;
      }
      return { dex, anim: a, x, y, r, vx: 0, vy: 0, t: 0, draw(ctx) {
        G.Sprites.drawShadow(ctx, this.dex, this.x, this.y);
        this.anim.draw(ctx, this.x, this.y);
      } };
    }

    function step(dt) {
      t += dt;
      G.World.update(dt, G.Camera);
      // Deriva lenta de la cámara.
      G.Camera.x += Math.cos(t * 0.05) * 14 * dt;
      G.Camera.y += Math.sin(t * 0.037) * 10 * dt;
      G.Camera.follow(G.Camera.x, G.Camera.y, dt);

      biomeT += dt;
      if (biomeT > 30) { biomeT = 0; bi = (bi + 1) % 3; G.World.setBiome(bi); }

      for (const wd of wanderers) {
        wd.t -= dt;
        if (wd.t <= 0) {
          // Pasea, se para o "ataca" al aire de vez en cuando.
          wd.t = G.U.rand(1, 3.5);
          const r = Math.random();
          if (r < 0.55) {
            const a = Math.random() * 6.2832, s = G.U.rand(25, 55);
            wd.vx = Math.cos(a) * s; wd.vy = Math.sin(a) * s;
          } else {
            wd.vx = wd.vy = 0;
            if (r > 0.85) wd.anim.play(G.U.pick(['Attack', 'Shoot', 'Charge']));
          }
        }
        wd.x += wd.vx * dt; wd.y += wd.vy * dt;
        G.World.collide(wd);
        const moving = Math.abs(wd.vx) + Math.abs(wd.vy) > 1;
        if (moving) wd.anim.dir = G.Sprites.dirFromAngle(Math.atan2(wd.vy, wd.vx));
        wd.anim.loop(moving ? 'Walk' : 'Idle');
        wd.anim.update(dt);
        // Si se queda fuera de cámara, reaparece dentro.
        if (!G.Camera.sees(wd.x, wd.y, 120)) Object.assign(wd, spawn(wd.dex, false));
      }
    }

    function render(ctx, w, h, dpr, dt) {
      if (!ready) return;
      step(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.scale(G.Camera.scale, G.Camera.scale);
      G.Camera.apply(ctx);
      drawScene(G.Camera, wanderers);
      ctx.restore();
      G.World.drawVignette(ctx, w, h);
    }

    /** Al volver de una run, recupera el mundo del menú. */
    function restore() {
      G.World.reset(4242);
      G.World.setBiome(bi, true);
      G.FX.clear(); G.Projectiles.clear(); G.Combat.clearFields(); G.EnemyMgr.clear(); G.Pickups.clear();
      wanderers = CAST.map(dex => spawn(dex, true));
    }

    return { init, render, restore };
  })();

  return {
    init, startRun, everyone, levelXp, flash, hurtEdge, win: winRun, offerItem,
    /** Para pruebas: salta el reloj de la run. */
    debugTime(t) { tampered = true; time = t; },
    /** Para grabar vídeos: cámara lenta (0,5 = mitad de velocidad). */
    debugSpeed(k) { if (k > 1) tampered = true; speedK = k; },
    startWatch, endWatch, syncWatch,
    togglePause, toggleDashLock, cycleWatch, holdChoice, releaseChoice,
    get watching() { return watched(); },
    /** Abandona la partida en curso (p. ej. al cerrar sesión desde Ajustes). */
    quit() {
      if (state === 'watch') { G.Watch.leaveView(); return; }
      if (state !== 'ui' && state !== 'over') quitRun();
    },
    /** Para grabar vídeos: abre las cartas de subir de nivel. */
    debugLevelUp() { tampered = true; pl.level++; pendingLevels++; },
    /** ?dev: deja un estado modal sin su pantalla, para ver si la run se suelta. */
    debugStuck(which) {
      if (!/\bdev\b/.test(location.search) || !pl || state === 'ui' || state === 'over') return;
      tampered = true;
      stuckT = 0;
      const hide = id => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); };
      if (which === 'levelup') { state = 'levelup'; hide('scr-levelup'); }
      else if (which === 'choice') { state = 'choice'; hide('scr-item'); }
      else if (which === 'tide') { state = 'tide'; hide('scr-tide'); }
      else if (which === 'capture') { state = 'capture'; hide('scr-ally'); hide('scr-ally-preview'); }
      else if (which === 'evolve') { state = 'evolve'; hide('scr-levelup'); }
    },
    debugThrowFrames(n) {
      if (!/\bdev\b/.test(location.search)) return;
      tampered = true;
      throwLeft = n | 0;
    },
    /**
     * ?dev: enche a tela de Rattata de teste para medir custo (ver G.Perf.summary()).
     * opts.ai falso (padrão): bonecos parados, só custo de desenho.
     * opts.ai verdadeiro: Rattata reais (IA, separate, steer), vida alta, sem dano. Marca devTest.
     */
    debugStress(n, opts) {
      if (!/\bdev\b/.test(location.search) || state !== 'playing' || !pl) return;
      tampered = true; stressOn = true;
      n = Math.max(1, Math.min(400, n | 0));
      const ai = !!(opts && opts.ai);
      G.EnemyMgr.clear();
      const def = { dex: 19, name: 'Rattata', hp: 1e7, spd: ai ? 40 : 0, dmg: 0, xp: 0, behavior: 'chase' };
      for (let i = 0; i < n; i++) {
        const col = i % 16, row = Math.floor(i / 16);
        const e = new G.Enemy(def, pl.x + (col - 7.5) * 36, pl.y + (row - 6) * 28, { hp: 1, spd: 1, dmg: 1 });
        e.dmg = 0; e.xp = 0;
        if (!ai) { e.spd = 0; e.stressDummy = true; }
        G.EnemyMgr.add(e);
      }
      if (G.Perf) G.Perf.reset();
    },
    /** ?dev: ganchos do laboratório de desempenho (só com o modo ativo). */
    perfLab: {
      get noSpawn() { return perfNoSpawn; }, get invuln() { return perfInvuln; },
      setNoSpawn(b) { if (G.Tiers.perfLab()) perfNoSpawn = !!b; },
      setInvuln(b) { if (G.Tiers.perfLab()) perfInvuln = !!b; },
      markStress() { tampered = true; stressOn = true; }
    },
    debugNan() {
      if (!/\bdev\b/.test(location.search) || !pl) return;
      tampered = true;
      pl.x = NaN;
    },
    redeemCheckpoint,
    toUI() { state = 'ui'; Backdrop.restore(); },
    setTide, setCapture,
    get state() { return state; }, get player() { return pl; },
    get runSeed() { return runSeed; }, get biome() { return biome; }, st
  };
})();

/* ============ Flow — transiciones entre pantallas ============ */
G.Flow = {
  boot() {
    G.Diag.init();
    // Cada módulo arranca aislado: que uno falle no impide cargar el resto (antes: "Cargando…" eterno).
    const safeInit = (tag, fn) => { try { fn(); } catch (e) { G.Diag.err('boot.' + tag, e); console.error('[Arranque]', tag, e); } };
    safeInit('chrome', () => G.UI.initChrome());
    for (const k of ['LoginUI', 'TestUI', 'Shell', 'MenuUI', 'DiffUI', 'GachaUI', 'MasteryUI', 'ResearchUI',
                     'SocialUI', 'RankingUI', 'ModUI', 'GoalsUI', 'ProfileUI', 'CustomUI', 'SettingsUI', 'SupportUI', 'NewsUI', 'WikiUI', 'Updater']) {
      safeInit(k, () => G[k].init());
    }
    // Tu nombre arriba a la derecha abre tu perfil.
    safeInit('pill', () => { document.getElementById('user-pill').onclick = () => G.GoalsUI.open('profile'); });
    safeInit('music', () => G.Audio.music(this.shellMusic()));     // suena tras el primer clic (lo exige el navegador)
    safeInit('game', () => G.Game.init());
    // La base de datos (nube o local) recupera la sesión anterior. Con tope de tiempo: si la
    // conexión se queda colgada, se entra igualmente (modo local) en vez de esperar para siempre.
    const timeout = new Promise(res => setTimeout(() => res('timeout'), 20000));
    Promise.race([G.DB.ready(), timeout]).then(restored => {
      if (restored === 'timeout') { G.Diag.err('boot.db', 'DB.ready sin respuesta en 20 s'); restored = false; }
      document.getElementById('boot').classList.add('hidden');
      // En otra tarea: crear el sonido para comprobarlo cuesta ~60 ms y no debe bloquear la carga.
      setTimeout(() => this.tapToStart(() => { if (restored) this.afterLogin(); else this.toLogin(); }), 0);
    }).catch(e => {
      G.Diag.err('boot.dbReady', e);
      document.getElementById('boot').classList.add('hidden');
      setTimeout(() => this.tapToStart(() => this.toLogin()), 0);
    });
  },
  /**
   * "Pulsa para empezar": los navegadores no dejan que una web suene hasta
   * que se toca algo. Con esta pantalla la música empieza en cuanto entras.
   * (Si el navegador ya deja sonar, no sale.)
   */
  tapToStart(then) {
    G.Audio.unlock();
    if (G.Audio.canPlay()) { then(); return; }
    const el = document.getElementById('tap-start');
    el.classList.remove('hidden');
    const go = e => {
      if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
      e.preventDefault(); e.stopPropagation();
      G.Audio.unlock();
      el.classList.add('hidden');
      el.removeEventListener('click', go); removeEventListener('keydown', go, true);
      then();
    };
    el.addEventListener('click', go);
    addEventListener('keydown', go, true);
  },
  /** village, o haunt mientras el evento de Halloween está activo. */
  shellMusic() {
    return (G.Season && G.Season.menuTrack) ? G.Season.menuTrack() : 'village';
  },
  toLogin() { G.Audio.music(this.shellMusic()); G.LoginUI.open(); },
  afterLogin() {
    if (G.DB && G.DB.save) G.Game.redeemCheckpoint();
    G.Audio.music(this.shellMusic());
    if (!G.DB.save.partner) G.TestUI.start();
    else this.goMenu();
  },
  goMenu() {
    if (G.Game.state !== 'ui') G.Game.toUI();
    G.Audio.music(this.shellMusic());
    G.MenuUI.open();
    G.LoginUI.offerRecovery();
  },
  /** Al cerrar el resumen: a la sala si sigues en una, si no al menú. */
  afterRun() {
    if (G.Social.room) {
      if (G.Game.state !== 'ui') G.Game.toUI();
      G.Audio.music(this.shellMusic());
      if (G.Social.room.isHost) G.Social.setOpen(true);
      G.LobbyUI.open();
    } else this.goMenu();
  },
  play() { G.Game.startRun(); },
  /** Empieza la partida en grupo (el anfitrión la manda a todos). */
  startCoop(cfg) {
    if (G.Game.state !== 'ui' || !G.Social.room) return;
    G.LobbyUI.close();
    G.Game.startRun(cfg);
  }
};
