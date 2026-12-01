/* ============ rift.js — grietas y arena del legendario ============
 *
 * De vez en cuando (pocas veces por partida) se abre una GRIETA cerca de un
 * jugador. Dura GRIETA_TTL segundos; si entras, te lleva (con todo el grupo)
 * a una arena cerrada en el Mundo Distorsión, contra un Pokémon LEGENDARIO.
 *
 *   ganas    el legendario suelta un ticket (el ×10, 1 de cada 12) y monedas, y cada uno se lleva un
 *            VÍNCULO (fusiona movimientos, ver Player.fuse); a los pocos
 *            segundos volvéis al mapa donde estabais y se elige la fusión
 *   pierdes  (caéis todos o se acaba el tiempo) volvéis sin premio, con algo
 *            de vida; la partida sigue
 *
 * Mientras dura la arena, los enemigos del mapa se guardan (EnemyMgr.stash) y
 * no aparecen nuevos; al volver todo sigue como estaba.
 *
 * Cooperativo: lo decide el anfitrión. Mensajes (ver coop.js):
 *   'rift' x y ttl · 'riftx' · 'arena' cfg · 'aw' (ganada) · 'al' (perdida)
 *   y del invitado al anfitrión 're' (he entrado en la grieta).
 */
G.Rift = (() => {
  // (0.14 hasta el 11-10-2026: más grietas para que se vean los vínculos)
  // Menos azar (12-10-2026): cada vez que no sale, la siguiente es más
  // probable (20 %, 40 %, 60 %, 80 %, 100 %): como mucho 2,5 min sin grieta.
  // Desde 2 min antes de la Sentencia de Arceus (minuto 30) ya no se abren.
  const CHECK = 30, CHANCE = 0.2, TTL = 45;
  const ARENA_R = 11, ARENA_TIME = 150, FROM = 75;
  const LEG_HIT_CAP = 0.01;
  const LEG_GATES = [0.70, 0.35];

  function riftCut() {
    const finale = G.Tiers && G.Tiers.finaleAt ? G.Tiers.finaleAt() : 0;
    if (finale > 0) return finale - 120;
    return (G.Judgment && G.Judgment.AT ? G.Judgment.AT : 30 * 60) - 120;
  }

  function legendPool() {
    let pool = G.DEX.filter(p => p.leg && G.SPRITE_META[p.dex]);
    const gen = G.Regions && G.Regions.genOfRun ? G.Regions.genOfRun() : 0;
    if (gen) {
      const bossDex = (G.Regions.current() && G.Regions.current().boss) || 0;
      pool = pool.filter(p => p.gen === gen && p.dex !== bossDex);
    }
    // Latias no sale sola: viene con Latios (luta dupla).
    if (G.RiftBosses && G.RiftBosses.isPartner) pool = pool.filter(p => !G.RiftBosses.isPartner(p.dex));
    return pool;
  }
  /** Luta dupla: añade al cfg la pareja del legendario (y su propio sorteo de shiny). */
  function withPartner(cfg) {
    const pd = G.RiftBosses && G.RiftBosses.partnerOf ? G.RiftBosses.partnerOf(cfg.dex) : 0;
    if (pd) {
      cfg.dex2 = pd;
      cfg.shiny2 = G.Sprites.hasShiny(pd) && Math.random() < 1 / 512;
    }
    return cfg;
  }
  const LEG_CAPTURE = 0.10;
  let debugForceCapture = false;
  let legCine = null;
  let rift = null;          // { x, y, ttl, t }
  let arena = null;         // { tx, ty, r, dex, shiny, x, y, back, biome, t, phase, endT, bossId }
  let checkT = CHECK, asked = false, downT = 0, misses = 0;
  const authority = () => !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);
  const TS = () => G.Tiles.T * G.Sprites.PX;

  function reset() {
    rift = null; arena = null; legCine = null; checkT = CHECK; asked = false; downT = 0; misses = 0;
    if (G.RiftBoss && G.RiftBoss.resetIntro) G.RiftBoss.resetIntro();
  }

  function T(s) { return G.T ? G.T(s) : s; }
  function Tf(s, ...vals) { return G.I18n && G.I18n.f ? G.I18n.f(s, ...vals) : s.replace(/\{x\}/g, () => vals.shift()); }

  function cineFailShake() {
    return Math.random() < 0.34 ? 1 : Math.random() < 0.5 ? 2 : 3;
  }

  function confirmLegCapture(force) {
    if (!legCine) return;
    if (!force && (legCine.phase !== 'result' || legCine.t < 0.22)) return;
    legCine = null;
    // Luta dupla: ahora el turno de captura del otro.
    if (arena && captureStep(arena)) return;
    if (arena) arena.endT = 0.35;
  }

  function tickLegCine(dt) {
    const C = legCine;
    if (!C || C.phase === 'done') return;
    // El tope de seguridad y el cartel de resultado siguen en tiempo real.
    const spd = C.phase === 'result' ? 1 : (G.Trainer && G.Trainer.catchAnimMul ? G.Trainer.catchAnimMul() : 1);
    const adt = dt * spd;
    C.elapsed += dt;
    if (C.elapsed > 12) { confirmLegCapture(true); return; }
    C.t += adt;
    if (C.phase === 'result') {
      if (C.t >= 6) { confirmLegCapture(true); return; }
      if (G.Input && (G.Input.tap('space') || G.Input.tap('enter'))) confirmLegCapture(false);
      return;
    }
    if (C.phase === 'throw') {
      if (C.t >= C.dur) {
        C.phase = 'shake';
        C.t = 0;
        C.shakeT = 0;
        C.shakesDone = 0;
        G.Audio.sfx('select');
      }
      return;
    }
    if (C.phase === 'shake') {
      C.shakeT += adt;
      if (C.shakeT >= 0.55) {
        C.shakeT = 0;
        C.shakesDone++;
        G.Audio.sfx('ball');
        const failNow = !C.success && C.shakesDone >= C.failAt;
        const winNow = C.success && C.shakesDone >= 3;
        if (failNow || winNow) {
          C.phase = 'result';
          C.t = 0;
          if (winNow) G.Audio.sfx('legend');
          else G.Audio.sfx('error');
        }
      }
    }
  }

  function startLegCine(meta) {
    legCine = {
      phase: 'throw',
      t: 0,
      elapsed: 0,
      dur: 0.4,
      success: !!meta.success,
      failAt: cineFailShake(),
      shakeT: 0,
      shakesDone: 0,
      name: meta.name,
      traitName: meta.traitName || '',
      celebrate: !!meta.celebrate
    };
    G.Audio.sfx('ball');
  }

  function drawLegCapture(ctx, sw, sh) {
    if (!legCine || legCine.phase === 'done') return;
    const C = legCine;
    let fade = 0.78;
    if (C.phase === 'throw') fade = Math.min(0.78, (C.t / C.dur) * 0.78);
    ctx.save();
    ctx.fillStyle = `rgba(4,8,18,${fade.toFixed(3)})`;
    ctx.fillRect(0, 0, sw, sh);

    const cx = sw / 2, cy = sh * 0.4;
    const size = Math.max(72, Math.min(120, Math.floor(Math.min(sw, sh) * 0.2)));

    if (C.phase === 'result' && C.celebrate && C.success) {
      const rot = performance.now() / 900;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 10; i++) {
        const a = rot + i * 0.6283;
        const len = 34 + (i % 3) * 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (size * 0.55), Math.sin(a) * (size * 0.55));
        ctx.lineTo(Math.cos(a) * (size * 0.55 + len), Math.sin(a) * (size * 0.55 + len));
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (C.phase === 'throw') {
      const u = Math.min(1, C.t / C.dur);
      const k = 0.4 + u * 0.6;
      ctx.translate(0, (1 - u) * 36);
      ctx.scale(k, k);
    }
    if (C.phase === 'shake') {
      const wobble = Math.sin(C.shakeT * 28) * (12 - C.shakesDone * 2);
      ctx.rotate(wobble * 0.09);
    }
    if (C.phase === 'result' && C.success) {
      ctx.shadowColor = C.celebrate ? '#ffd76a' : '#7dffb0';
      ctx.shadowBlur = 18 + Math.sin(C.t * 6) * 6;
    }
    if (G.Icons && G.Icons.draw) G.Icons.draw(ctx, 'ball', -size / 2, -size / 2, size);
    ctx.restore();

    if (C.phase === 'result') {
      const ok = !!C.success;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let msgY = cy + size / 2 + 28;
      if (C.celebrate && ok) {
        const title = Tf('¡Poder Legendario!');
        ctx.font = G.font(800, 26);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.85)';
        ctx.strokeText(title, cx, cy + size / 2 + 8);
        ctx.fillStyle = '#ffe7a0';
        ctx.fillText(title, cx, cy + size / 2 + 8);
        msgY = cy + size / 2 + 36;
        const capLine = Tf('¡Has capturado a {x}!', C.name);
        ctx.font = G.font(800, 20);
        ctx.fillStyle = '#fff6d0';
        ctx.fillText(capLine, cx, msgY);
        msgY += 22;
        const td = G.Traits ? G.Traits.desc(G.Traits.LEGPOW_ID) : '';
        ctx.font = G.font(600, 13);
        ctx.fillStyle = '#e4d4ff';
        ctx.fillText(td, cx, msgY);
        msgY += 20;
      } else {
        ctx.fillStyle = ok ? '#7dffb0' : '#ff8a96';
        const msg = ok
          ? (C.traitName
            ? Tf('¡Has capturado a {x}! · {x}', C.name, C.traitName)
            : Tf('¡Has capturado a {x}!', C.name))
          : Tf('¡Has vencido a {x}! · {x} ha escapado…', C.name, C.name);
        let fs = 22;
        ctx.font = G.font(800, fs);
        while (fs > 14 && ctx.measureText(msg).width > sw - 36) {
          fs--;
          ctx.font = G.font(800, fs);
        }
        ctx.fillText(msg, cx, msgY);
        msgY += 24;
      }

      const label = ok ? T('¡Vamos!') : T('¡Qué pena!');
      ctx.font = G.font(800, 16);
      const btnW = Math.max(168, Math.ceil(ctx.measureText(label).width) + 48);
      const btnH = 42;
      const bx = cx - btnW / 2;
      const by = (C.celebrate && ok) ? msgY + 16 : cy + size / 2 + 70;
      if (G.HUD && G.HUD.roundRect) G.HUD.roundRect(ctx, bx, by, btnW, btnH, 12);
      else { ctx.beginPath(); ctx.rect(bx, by, btnW, btnH); }
      if (C.celebrate && ok) {
        ctx.fillStyle = '#6a5420';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffd76a';
      } else {
        ctx.fillStyle = ok ? '#1e6b45' : '#6b2430';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ok ? '#7dffb0' : '#ff8a96';
      }
      ctx.stroke();
      ctx.fillStyle = '#e8fff0';
      ctx.fillText(label, cx, by + btnH / 2 + 1);
      if (C.t >= 0.22 && G.Touch) G.Touch.addButton(bx, by, btnW, btnH, confirmLegCapture, 10);
    }
    ctx.restore();
  }

  // ---------------- grieta en el mapa ----------------

  function update(dt, pl, time) {
    if (rift) {
      rift.t += dt;
      rift.ttl -= dt;
      if (rift.ttl <= 0) { rift = null; return; }
      if (!arena && !(G.Watch && G.Watch.viewing) && !pl.dead && !pl.eliminated && G.U.dist2(pl.x, pl.y, rift.x, rift.y - 10) < 30 * 30) enter();
    } else if (!arena && authority() && time > FROM && time < riftCut()) {
      checkT -= dt;
      if (checkT <= 0) {
        checkT = CHECK;
        if (G.EnemyMgr.bossAlive()) return;           // con un jefe vivo no cuenta como intento
        if (Math.random() < CHANCE * (1 + misses)) { misses = 0; open(); }
        else misses++;
      }
    }
    if (arena) arenaTick(dt, pl);
  }

  function open() {
    const alive = G.Game.everyone().filter(p => !p.dead);
    const near = G.U.pick(alive.length ? alive : [G.Game.player]);
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * 6.2832, d = G.U.rand(380, 560);
      const x = near.x + Math.cos(a) * d, y = near.y + Math.sin(a) * d * 0.85;
      if (!G.World.isFree(x, y, 22)) continue;
      show(x, y, TTL);
      if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['rift', Math.round(x), Math.round(y), TTL]);
      return;
    }
  }

  /** Aparece la grieta (también la que manda el anfitrión). */
  function show(x, y, ttl) {
    rift = { x, y, ttl, t: 0 };
    asked = false;
    // (El aviso grande lo dibuja hud.js mientras rift.t < 4,5 s.)
    G.Audio.sfx('rift');
    G.FX.ring(x, y, 6, 80, '#b48aff', 0.7, 5);
  }

  function enter() {
    if (asked) return;
    asked = true;
    if (authority()) {
      if (G.Coop.pvp) startExclusive(G.Game.player.uid);
      else start();
    } else G.Coop.toHost(['re']);
  }

  // ---------------- arena ----------------

  /** Quien manda: elige legendario y lugar, y avisa a todos. */
  let nextType = null;          // pruebas/vídeos: tipo de la próxima arena

  function start(forceType) {
    if (arena) return;
    forceType = forceType || nextType; nextType = null;
    let pool = legendPool();
    if (!pool.length) return;
    if (forceType && pool.some(p => p.types.includes(forceType))) pool = pool.filter(p => p.types.includes(forceType));
    // Los legendarios que aún no has vencido salen 4 veces más (menos repetidos).
    const beaten = (G.DB.save && G.DB.save.legends) || {};
    const ws = pool.map(p => (beaten[p.dex] ? 1 : 4));
    let r = Math.random() * ws.reduce((a, b) => a + b, 0), mi = 0;
    while (mi < pool.length - 1 && (r -= ws[mi]) > 0) mi++;
    const mon = pool[mi];
    const bossDef = G.RiftBosses && G.RiftBosses.byDex(mon.dex);
    const typePick = forceType || G.U.pick(mon.types);
    const arenaKey = bossDef ? bossDef.arenaKey : typePick;
    const cfg = {
      tx: 5000 + Math.floor(Math.random() * 3000), ty: 5000 + Math.floor(Math.random() * 3000), r: ARENA_R,
      dex: mon.dex, shiny: G.Sprites.hasShiny(mon.dex) && Math.random() < 1 / 512,
      type: typePick,
      arenaKey
    };
    withPartner(cfg);
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['arena', cfg]);
    begin(cfg);
    spawnLegend();
  }

  function occupantOf(uid) {
    return G.Game.everyone().find(p => p.uid === uid) || (G.Game.player && G.Game.player.uid === uid ? G.Game.player : null);
  }

  /** PvP: el primero entra solo; el mapa sigue para los demás. */
  function startExclusive(uid) {
    if (arena) return;
    let pool = legendPool();
    if (!pool.length) return;
    const beaten = (G.DB.save && G.DB.save.legends) || {};
    const ws = pool.map(p => (beaten[p.dex] ? 1 : 4));
    let r = Math.random() * ws.reduce((a, b) => a + b, 0), mi = 0;
    while (mi < pool.length - 1 && (r -= ws[mi]) > 0) mi++;
    const mon = pool[mi];
    const bossDef = G.RiftBosses && G.RiftBosses.byDex(mon.dex);
    const typePick = G.U.pick(mon.types);
    const cfg = {
      tx: 5000 + Math.floor(Math.random() * 3000), ty: 5000 + Math.floor(Math.random() * 3000), r: ARENA_R,
      dex: mon.dex, shiny: G.Sprites.hasShiny(mon.dex) && Math.random() < 1 / 512,
      type: typePick,
      arenaKey: bossDef ? bossDef.arenaKey : typePick,
      uid, exclusive: 1
    };
    withPartner(cfg);
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['arena', cfg]);
    begin(cfg);
    spawnLegend();
  }

  /** En cada ordenador: viaje a la arena. */
  function begin(cfg) {
    const pl = G.Game.player;
    const ts = TS();
    const exclusive = !!(cfg.exclusive || cfg.uid);
    const occ = exclusive ? occupantOf(cfg.uid) : pl;
    arena = Object.assign({}, cfg, {
      x: cfg.tx * ts + ts / 2, y: cfg.ty * ts + ts / 2,
      back: occ ? { x: occ.x, y: occ.y } : { x: pl.x, y: pl.y },
      biome: G.World.biome, t: 0, phase: 'fight', endT: 0, bossId: 0,
      exclusive, uid: cfg.uid || null, pvp: !!cfg.pvp
    });
    rift = null; asked = false; downT = 0;
    const aKey = cfg.arenaKey || cfg.type;
    G.World.setArena({ tx: cfg.tx, ty: cfg.ty, r: cfg.r, type: aKey });

    if (exclusive) {
      if (occ) { occ.x = arena.x; occ.y = arena.y + ts * 3; }
      if (pl && pl.uid === cfg.uid) {
        G.Camera.x = pl.x; G.Camera.y = pl.y;
        G.Game.flash('#c9a6ff', 0.9);
        G.Audio.sfx('rift');
        G.Spawner.say('Has entrado en la grieta…', 2.4, true);
      } else {
        G.Spawner.say('El portal se ha cerrado', 2.4, true);
      }
      return;
    }

    if (authority()) G.EnemyMgr.stash(); else G.EnemyMgr.clearRemote();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.Hazards.clear();
    G.World.setBiome(G.Tiles.arenaBiome(aKey), true);
    const th = G.Tiles.ARENA_THEMES[aKey];
    if (G.RiftBoss && G.RiftBosses && G.RiftBosses.byDex(cfg.dex) && !cfg.pvp && !exclusive) {
      G.RiftBoss.startIntro(arena);
    }
    const quietW = G.RiftBoss && G.RiftBoss.quietEnter && G.RiftBoss.quietEnter();
    if (th && th.weather && !quietW) G.Weather.force(th.weather, ARENA_TIME + 15);
    if (cfg.pvp) {
      const alive = G.Game.everyone().filter(p => !p.dead && !p.eliminated);
      alive.forEach((p, i) => {
        const a = (i / Math.max(1, alive.length)) * 6.2832 - Math.PI / 2;
        p.x = arena.x + Math.cos(a) * ts * 6;
        p.y = arena.y + Math.sin(a) * ts * 6;
      });
      G.Game.everyone().filter(p => p.dead || p.eliminated).forEach(p => { p.x = arena.x; p.y = arena.y; });
      G.Coop.setPvpArena(true);
      G.Camera.x = pl.x; G.Camera.y = pl.y;
      G.Game.flash('#ff8a6a', 0.9);
      G.Audio.sfx('rift');
      G.Spawner.say('¡Arena PvP! El último en pie gana', 2.8, true);
      return;
    }
    const ps = G.Game.everyone();
    ps.forEach((p, i) => { p.x = arena.x + (i - (ps.length - 1) / 2) * 34; p.y = arena.y + ts * 3; });
    if (G.RunAllies) G.RunAllies.placeWith(pl);
    G.Camera.x = pl.x; G.Camera.y = pl.y;
    const quietIn = G.RiftBoss && G.RiftBoss.quietEnter && G.RiftBoss.quietEnter();
    if (!quietIn) {
      G.Game.flash('#c9a6ff', 0.9);
      G.Audio.sfx('rift');
    }
    if (!(G.RiftBoss && G.RiftBoss.holdsPlayer && G.RiftBoss.holdsPlayer())) {
      G.Spawner.say('Has entrado en la grieta…', 2.4, true);
    }
  }

  /** A los 15 min: saca a quien esté en la grieta y manda a los vivos a la arena. */
  function startPvpArena() {
    if (!G.Coop.pvp || G.Coop.pvpArena) return;
    if (arena) finish();
    const cfg = {
      tx: 5000 + Math.floor(Math.random() * 3000), ty: 5000 + Math.floor(Math.random() * 3000),
      r: ARENA_R, type: 'fighting', pvp: 1
    };
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['pva', cfg]);
    begin(cfg);
  }

  function gatesOf(e) {
    return (e && e.gates && e.gates.length) ? e.gates : LEG_GATES;
  }

  /** Vida mínima mientras dura el bloqueo de fase (no se cruza el portón). */
  function holdFloor(e) {
    const g = gatesOf(e);
    if ((e.legendPhase || 1) <= 2) return Math.floor(e.maxHp * g[0]) + 1;
    return Math.floor(e.maxHp * g[1]) + 1;
  }

  function enterLegendPhase(e, next) {
    if (!e || e.dead || next === e.legendPhase || next < 2 || next > 3) return;
    if (!e.ai && e.bossInit) e.bossInit();
    e.legendPhase = next;
    e.legendLock = next === 3 ? 1.4 : 1.0;
    if (e._legendDmg0 == null) e._legendDmg0 = e.dmg;
    if (next === 2) {
      e.legendDmgMul = 1.12;
      e.dmg = e._legendDmg0 * e.legendDmgMul;
      e.spd *= 1.08;
      G.Camera.kick(1.0);
      if (G.Game && G.Game.flash) G.Game.flash('#b48aff', 0.35);
      G.FX.ring(e.x, e.y, e.r || 10, (e.r || 16) * 6, '#b48aff', 0.7, 6);
      G.FX.burst(e.x, e.y - 16, '#b48aff', 28, 220);
      // Español a propósito: el canvas traduce el patrón "{x} concentra su poder".
      G.Spawner.say(e.name + ' concentra su poder', 2.6, true);
    } else {
      e.legendDmgMul = 1.2;
      e.dmg = e._legendDmg0 * e.legendDmgMul;
      if (e.ai && !e.ai.fury && e.enrage) e.enrage();
      G.Camera.kick(1.0);
      if (G.Game && G.Game.flash) G.Game.flash('#ff4a4a', 0.45);
      G.Spawner.say(e.name + ' pierde el control', 2.8, true);
    }
  }

  /**
   * Tope del 1 % de la vida por golpe y portones de fase (70 % / 35 %).
   * Devuelve el daño que sí se resta de la vida.
   */
  function clampHit(e, amount) {
    if (!e || !e.legend || e.dead) return amount;
    if (e.legendLock > 0) amount *= 0.2;
    amount = Math.max(0, amount);
    const cap = (e.maxHp || 1) * LEG_HIT_CAP;
    amount = Math.min(amount, cap);
    if (!e.legendPhase) return amount;
    if (e.legendLock > 0) {
      const hold = holdFloor(e);
      if (e.hp - amount < hold) return Math.max(0, e.hp - hold);
      return amount;
    }
    const g = gatesOf(e);
    const gate = e.legendPhase <= g.length ? g[e.legendPhase - 1] : 0;
    if (!gate) return amount;
    const floor = Math.floor(e.maxHp * gate) + 1;
    if (e.hp - amount < floor) {
      enterLegendPhase(e, e.legendPhase + 1);
      return Math.max(0, e.hp - floor);
    }
    return amount;
  }

  /** Crea un legendario de la arena. idx 0 = el que lidera; idx 1 = la pareja de la luta dupla. */
  function spawnOne(dex, idx, duo) {
    const mon = G.DEX_BY[dex];
    const t = G.Game.st.time;
    const n = arena.exclusive ? 1 : G.Game.everyone().length;
    const ts = TS();
    const hpK = duo ? 0.62 : 1, dmgK = duo ? 0.82 : 1;     // dos a la vez: cada uno con menos vida y menos golpe
    const def = {
      dex: mon.dex, name: mon.name,
      hp: Math.round((3200 + t * 18) * G.Coop.scaleHp(n) * (n > 1 ? 1.4 : 1) * hpK),
      spd: Math.round(G.U.clamp(48 + (mon.spd - 78) * 0.6, 48, 105)),
      dmg: Math.round((36 + t / 20) * dmgK), xp: Math.round((500 + t * 1.2) * (duo ? 0.6 : 1)),
      behavior: mon.types.some(x => ['psychic', 'electric', 'ghost', 'fairy', 'fire', 'water', 'ice', 'dragon'].includes(x)) ? 'ranged' : 'charger',
      shotDmg: Math.round((18 + t / 40) * dmgK), shotCd: 0.9, range: 300
    };
    if (duo && idx === 0) def.behavior = 'charger';       // Latios embiste; Latias se queda a distancia
    const ox = duo ? (idx ? 1 : -1) * ts * 1.6 : 0;
    const e = new G.Enemy(def, arena.x + ox, arena.y - ts * 3.5, { hp: 1, spd: 1, dmg: 1 }, true);
    e.legend = true;
    e.legendPhase = 1;
    e.legendLock = 0;
    e.gates = LEG_GATES.slice();
    e.legendDmgMul = 1;
    e._legendDmg0 = e.dmg;
    if (idx > 0) e.noTicket = true;
    const bossDef = G.RiftBosses && G.RiftBosses.byDex(dex);
    if (bossDef) {
      e.riftBossDex = dex;
      e.flying = !G.RiftBosses.isGrounded(dex);
      if (G.RiftBoss && G.RiftBoss.introActive && G.RiftBoss.introActive()) {
        e.y = arena.y - ts * 18;
        e.riftCine = true;
      }
    } else {
      // Choca con las paredes y columnas como tú: si volara por encima de las
      // rocas, tus disparos no podrían alcanzarle (bug de Celebi).
      e.flying = false;
    }
    if (idx === 0 ? arena.shiny : arena.shiny2) e.makeShiny();
    G.EnemyMgr.add(e);
    if (idx === 0) arena.bossId = e.id; else arena.bossId2 = e.id;
    return e;
  }

  function spawnLegend() {
    const duo = !!arena.dex2;
    const e = spawnOne(arena.dex, 0, duo);
    if (duo) spawnOne(arena.dex2, 1, true);
    const quiet = G.RiftBoss && G.RiftBoss.holdsPlayer && G.RiftBoss.holdsPlayer();
    if (!quiet) {
      G.Spawner.say(duo ? '¡Latios y Latias te esperaban en la grieta!' : '¡' + e.name + (e.shiny ? ' shiny' : '') + ' te esperaba en la grieta!', 3.2);
      G.Camera.kick(1.1);
      G.Audio.sfx('boss');
    }
  }

  /** ¿Cayeron todos los legendarios de la arena? (luta dupla: los dos) */
  function bossesDown() {
    const b1 = G.EnemyMgr.get(arena.bossId);
    if (b1 && !b1.dead) return false;
    if (arena.dex2) {
      if (!arena.bossId2) return false;
      const b2 = G.EnemyMgr.get(arena.bossId2);
      if (b2 && !b2.dead) return false;
    }
    return true;
  }

  /** Nadie sale del círculo de la arena (por si algo empuja demasiado). */
  function keepInside() {
    const ts = TS(), max = (arena.r - 1.4) * ts;
    const clamp = o => {
      if (o.riftCine) return;
      const dx = o.x - arena.x, dy = o.y - arena.y, d = Math.hypot(dx, dy);
      if (d > max) { o.x = arena.x + dx / d * max; o.y = arena.y + dy / d * max; }
    };
    for (const e of G.EnemyMgr.all()) {
      if (e.remote) continue;
      clamp(e);
    }
    if (arena.pvp || arena.exclusive) {
      for (const p of G.Game.everyone()) {
        if (arena.exclusive && p.uid !== arena.uid) continue;
        clamp(p);
      }
    }
  }

  function arenaTick(dt, pl) {
    // La cinemática de un jefe único congela arena.t (los 150 s empiezan al aterrizar).
    if (G.RiftBoss && G.RiftBoss.tickAtmosphere) G.RiftBoss.tickAtmosphere(dt);
    if (G.RiftBoss && G.RiftBoss.introActive()) {
      G.RiftBoss.updateIntro(dt, arena);
      keepInside();
      return;
    }
    arena.t += dt;
    if (arena.pvp) { keepInside(); return; }
    if (arena.phase === 'fight') {
      if (arena.exclusive) keepInside();
      if (!authority()) return;
      keepInside();
      if (arena.exclusive) {
        const occ = occupantOf(arena.uid);
        if (bossesDown()) { (G.Coop.isHost || (G.Watch && G.Watch.hosting)) && G.Coop.broadcast(['aw']); won(); return; }
        downT = (occ && occ.dead) ? downT + dt : 0;
        if (downT > 1.4 || arena.t > ARENA_TIME) { (G.Coop.isHost || (G.Watch && G.Watch.hosting)) && G.Coop.broadcast(['al']); lost(); }
        return;
      }
      if (bossesDown()) { (G.Coop.isHost || (G.Watch && G.Watch.hosting)) && G.Coop.broadcast(['aw']); won(); return; }
      const allDown = G.Game.everyone().every(p => p.dead);
      downT = allDown ? downT + dt : 0;
      if (downT > 1.4 || arena.t > ARENA_TIME) { (G.Coop.isHost || (G.Watch && G.Watch.hosting)) && G.Coop.broadcast(['al']); lost(); }
      return;
    }
    if (legCine && legCine.phase !== 'done') {
      tickLegCine(dt);
      return;
    }
    if (arena.mbPrompt) return;                  // eligiendo si usar la Master Ball
    arena.endT -= dt;
    if (arena.endT <= 0) finish();
  }

  function captureRate() {
    const tr = G.Trainer && G.Trainer.current ? G.Trainer.current() : {};
    return Math.min(0.30, LEG_CAPTURE + (tr.legCapture || 0)) + (G.Actives ? G.Actives.legendBonus() : 0);
  }

  /** @returns {{ captured: boolean, dex?, name?, isNewMon?, traitId?, traitDup?, iv? }|null} */
  function tryCapture(save, dex, opts = {}) {
    if (!save || !G.DEX_BY[dex] || !G.DEX_BY[dex].leg) return null;
    const root = G.Evo ? G.Evo.rootOf(+dex) : +dex;
    const mon = G.DEX_BY[root] || G.DEX_BY[dex];
    const name = mon.name;
    const ok = !!opts.guaranteed || !!opts.shiny || debugForceCapture || Math.random() < captureRate();
    if (!ok) return { captured: false, dex: root, name };
    const from = opts.from || 'rift';
    const iv = G.IVs ? G.IVs.roll() : null;
    const isNewMon = !save.owned[root];
    if (opts.shiny && G.Sprites && G.Sprites.hasShiny(root) && !save.shiny[root]) {
      save.shiny = save.shiny || {};
      save.shiny[root] = { at: Date.now(), from };
    }
    if (isNewMon) {
      save.owned[root] = { at: Date.now(), from, iv: iv || (G.IVs ? G.IVs.neutral() : { hp: 14, atk: 14, spd: 14 }) };
    }
    let traitId = null, traitDup = false;
    if (G.Traits) {
      const rolled = G.Traits.rollOnLegendary(save, root);
      if (rolled) {
        traitId = rolled.id;
        traitDup = !G.Traits.grant(save, root, traitId);
      }
    }
    if (G.DB && G.DB.commit) G.DB.commit(true);
    const meta = { dex: root, root, iv, traitId, traitDup, isNewMon, name };
    if (G.RunAllies) G.RunAllies.registerCapture(meta);
    return Object.assign({ captured: true }, meta);
  }

  function shouldRollCapture(a) {
    const pl = G.Game.player;
    if (!pl || !G.DB || !G.DB.save) return false;
    if (a.exclusive && pl.uid !== a.uid) return false;
    return true;
  }

  /**
   * Captura de un legendario de la arena: tira el dado (con `guaranteed` = Master Ball) y arranca la
   * cinemática. Devuelve true si algo (cinemática o pregunta de Master Ball) quedó en marcha.
   */
  function captureOne(a, dex) {
    const monName = G.DEX_BY[dex].name;
    const shiny = dex === a.dex ? a.shiny : a.shiny2;
    const rollCapture = guaranteed => {
      const cap = tryCapture(G.DB.save, dex, { from: 'rift', shiny, guaranteed });
      if (cap && (cap.captured || cap.captured === false)) {
        const traitName = cap.traitId && !cap.traitDup && G.Traits ? G.Traits.name(cap.traitId) : '';
        const celebrate = !!(cap.captured && cap.traitId && !cap.traitDup
          && String(cap.traitId).indexOf('legpow') === 0);
        startLegCine({
          success: !!cap.captured,
          name: cap.captured ? cap.name : monName,
          traitName,
          celebrate
        });
        return true;
      }
      return false;
    };
    const pl0 = G.Game.player;
    if (G.Actives && G.ActivesUI && !G.Coop.active && pl0 && G.Actives.has(pl0, 'masterball')) {
      // Master Ball: el jugador elige antes de la tirada. Mientras decide, la arena espera.
      const root = G.Evo ? G.Evo.rootOf(+dex) : +dex;
      a.mbPrompt = true;
      G.ActivesUI.masterBallPrompt({ name: monName, owned: !!(G.DB.save.owned && G.DB.save.owned[root]) }, use => {
        if (use) G.Actives.consume(pl0, 'masterball');
        if (arena) arena.mbPrompt = false;
        if (!rollCapture(!!use)) {
          G.Spawner.say(Tf('¡Has vencido a {x}! Recoge el premio…', monName), 3.8, true);
          G.Audio.sfx('legend');
          if (arena && !captureStep(arena)) arena.endT = Math.max(arena.endT, 2);
        }
      });
      return true;
    }
    return rollCapture(false);
  }

  /** Luta dupla: pasa al siguiente legendario de la cola de capturas. true si algo quedó en marcha. */
  function captureStep(a) {
    while (a.capQueue && a.capQueue.length) {
      if (captureOne(a, a.capQueue.shift())) return true;
    }
    return false;
  }

  function won() {
    if (!arena || arena.phase !== 'fight') return;
    const a = arena;
    arena.phase = 'won'; arena.endT = 5;
    G.Progress.event('rift', { type: a.type });
    G.Pickups.pullAll();
    const monName = a.dex2 ? G.DEX_BY[a.dex].name + ' / ' + G.DEX_BY[a.dex2].name : G.DEX_BY[a.dex].name;
    let rolledCine = false;
    // Cada legendario (Latios y Latias, uno tras otro) tiene su propia captura.
    if (shouldRollCapture(a)) {
      a.capQueue = [a.dex].concat(a.dex2 ? [a.dex2] : []);
      rolledCine = captureStep(a);
    }
    if (!rolledCine) {
      G.Spawner.say(Tf('¡Has vencido a {x}! Recoge el premio…', monName), 3.8, true);
      G.Audio.sfx('legend');
    }
    const pl = G.Game.player;
    if (pl && (!a.uid || a.uid === pl.uid)) {
      G.FX.ring(pl.x, pl.y, 8, 90, '#c9a6ff', 0.7, 5);
    }
  }

  function lost() {
    if (!arena || arena.phase !== 'fight') return;
    arena.phase = 'lost'; arena.endT = 1.2;
    G.Spawner.say('La grieta os ha expulsado…', 2.6, true);
    G.Audio.sfx('back');
  }

  /** En cada ordenador: vuelta al mapa. */
  function finish() {
    const pl = G.Game.player;
    const a = arena;
    arena = null;
    if (G.RiftBoss && G.RiftBoss.resetIntro) G.RiftBoss.resetIntro();
    legCine = null;
    if (a.exclusive) {
      G.World.setArena(null);
      if (authority()) {
        for (const bid of [a.bossId, a.bossId2]) {
          const boss = bid && G.EnemyMgr.get(bid);
          if (boss) { G.EnemyMgr.removeRemote(boss.id, false); if (G.Coop.isHost) G.Coop.enemyGone(boss, false); }
        }
      }
      const occ = occupantOf(a.uid);
      if (occ) { occ.x = a.back.x; occ.y = a.back.y; }
      if (pl && pl.uid === a.uid) {
        pl.x = a.back.x; pl.y = a.back.y;
        if (pl.dead) pl.revive(0.3);
        G.Camera.x = pl.x; G.Camera.y = pl.y;
        G.Game.flash('#c9a6ff', 0.8);
      }
      return;
    }
    G.World.setArena(null);
    G.World.setBiome(a.biome, true);
    G.Weather.clear();
    // Invitado: no se borra nada. El anfitrión avisa de los de la arena que se
    // van y de los del mapa que vuelven; si el invitado terminaba su cuenta
    // atrás un poco más tarde (pasa casi siempre), borraba los que acababan de
    // volver y no se veían hasta que caían (sólo sus ataques).
    if (authority()) G.EnemyMgr.restore();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.Hazards.clear();
    for (const p of G.Game.everyone()) { p.x = a.back.x; p.y = a.back.y; }
    pl.x = a.back.x; pl.y = a.back.y;
    if (G.RunAllies) G.RunAllies.placeWith(pl);
    if (pl.dead) pl.revive(0.3);
    G.Camera.x = pl.x; G.Camera.y = pl.y;
    G.Game.flash('#c9a6ff', 0.8);
  }

  // ---------------- dibujo ----------------

  /** La grieta, para ordenarla por Y con el resto de la escena. */
  function drawable() {
    if (!rift) return null;
    return {
      y: rift.y,
      draw(ctx) {
        const P = G.Sprites.PX;
        const img = G.Tiles.propSprite(0, 'rift', Math.floor(rift.t * 8) % 4);
        const w = img.width * P, h = img.height * P;
        const fadeIn = Math.min(1, rift.t * 2), fadeOut = Math.min(1, rift.ttl / 1.5);
        ctx.save();
        ctx.globalAlpha = 0.25 * fadeIn * fadeOut;
        ctx.fillStyle = '#7b3cff';
        ctx.beginPath(); ctx.ellipse(rift.x, rift.y, 34, 12, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = fadeIn * fadeOut;
        ctx.drawImage(img, Math.round(rift.x - w / 2), Math.round(rift.y - h + 4), w, h);
        ctx.restore();
        if (Math.random() < 0.3) G.FX.px(rift.x + G.U.rand(-14, 14), rift.y - G.U.rand(10, 80), '#d9c2ff', { vy: -40, life: 0.6 });
      }
    };
  }

  // ---------------- red ----------------

  function onEvent(ev) {
    switch (ev[0]) {
      case 'rift': show(ev[1], ev[2], ev[3]); break;
      case 'riftx': rift = null; break;
      case 'arena': begin(ev[1]); break;
      case 'aw': won(); break;
      case 'al': lost(); break;
      case 'rs': if (G.RiftBoss && G.RiftBoss.skipIntro) G.RiftBoss.skipIntro(true); break;
      case 'pva': if (arena) finish(); begin(ev[1]); break;
    }
  }

  return {
    reset, update, drawable, onEvent, startPvpArena, clampHit,
    enterRequest(uid) {
      if (arena) return;
      if (G.Coop.pvp) startExclusive(uid || G.Game.player.uid);
      else start();
    },
    holds(p) { return !!(arena && arena.exclusive && p && p.uid === arena.uid); },
    get rift() { return rift; }, get arena() { return arena; },
    get inArena() { return !!(arena && !arena.exclusive); },
    get localIn() { return !!(arena && (!arena.exclusive || (G.Game.player && arena.uid === G.Game.player.uid))); },
    get exclusive() { return !!(arena && arena.exclusive); },
    get timeLeft() { return arena ? Math.max(0, ARENA_TIME - arena.t) : 0; },
    debugOpen() { open(); },
    /** Para pruebas: arena de un tipo ya. */
    debugArena(type) { start(type); },
    /** Pruebas: arena del lendario por dex (p. ej. 145 Zapdos). */
    debugArenaDex(dex) {
      if (arena) return;
      if (G.RiftBosses && G.RiftBosses.isPartner(dex)) dex = G.RiftBosses.byDex(dex).lead;   // Latias → Latios (luta dupla)
      const mon = G.DEX_BY[dex];
      if (!mon || !mon.leg) return;
      const bossDef = G.RiftBosses && G.RiftBosses.byDex(dex);
      const typePick = (mon.types && mon.types[0]) || 'normal';
      const cfg = {
        tx: 5000 + Math.floor(Math.random() * 3000), ty: 5000 + Math.floor(Math.random() * 3000), r: ARENA_R,
        dex: +dex, shiny: false, type: typePick, arenaKey: bossDef ? bossDef.arenaKey : typePick
      };
      withPartner(cfg);
      cfg.shiny2 = false;
      if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['arena', cfg]);
      begin(cfg);
      if (authority()) spawnLegend();
    },
    debugPvpArena() { startPvpArena(); },
    /** Para vídeos: la próxima grieta en la que entres será de este tipo. */
    debugNextType(type) { nextType = type; },
    tryCapture, captureRate, LEG_CAPTURE,
    debugForceCapture(v) { debugForceCapture = !!v; },
    drawCapture: drawLegCapture
  };
})();
