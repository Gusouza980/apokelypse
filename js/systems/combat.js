/* ============ combat.js — ejecución de movimientos y colisiones ============
 * Se ejecutan TODOS los movimientos equipados del jugador. Cada `kind` tiene
 * aquí su implementación. Todos los ataques dañan también los objetos
 * destructibles del escenario (rocas, cofres, hierba alta).
 *
 * Todo ocurre en el plano del suelo: (x, y) son pies / sombra.
 *
 * Cooperativo: cada ordenador ejecuta los ataques de SU jugador. Los de los
 * compañeros llegan por la red y se repiten como "fantasma" (ghostCast): se
 * ven igual, pero no hacen daño aquí (ya lo hizo su dueño).
 *
 * Lo que se queda en el mapa un rato (minas, meteoros que caen, torretas,
 * charcos del rastro) vive en `fields` y se actualiza/dibuja aquí.
 */
G.Combat = (() => {
  let ghost = false;
  const fields = [];
  const pending = [];
  // Código propio de un tipo: js/systems/combat-<tipo>.js se registra con G.Combat.register(...) y el
  // motor lo llama como X.nombre(...). Esos archivos se cargan DESPUÉS de combat.js (ver dev.html).
  const X = {};
  const FIELD_TICK = {};

  // ---------------- ejecutar el movimiento activo ----------------

  function tick(dt, pl, now) {
    if (pl.dead) return;
    if (X.normalTick) X.normalTick(dt, pl);                    // Normal: Revancha, velocidad de Velocidad Extrema / Giro Rápido, Emboscada
    if (X.dragonTick) X.dragonTick(dt, pl);                    // Dragón: cansancio del Enfado, Muda, Frenesí, recarga del bote de la Garra
    if (X.groundTick) X.groundTick(dt, pl);                    // Tierra: Recogida (enemigos Anclados cerca), Tormenta Arena, Chapoteo Lodo
    if (G.RiftBoss && G.RiftBoss.holdsPlayer && G.RiftBoss.holdsPlayer()) return;
    for (const m of pl.allMoves()) tickMove(dt, pl, m, now);
  }

  function tickMove(dt, pl, m, now) {
    if (m.kind === 'dash' && pl.dashLock && G.Game && pl === G.Game.player) return;
    if (pl === G.Game.player && G.Events.silenced(m)) return;     // evento Silencio: ataque bloqueado
    if (m.kind === 'orbit') {
      G.FX.pushTeamFx();
      try { orbit(pl, m, dt, now); } finally { G.FX.popTeamFx(); }
      return;
    }

    if (m.stkT > 0) { m.stkT -= dt; if (m.stkT <= 0) m.stk = 0; }     // Ladrón Espectral: acumulaciones
    m.t -= dt * (pl.dampMul > 0 && pl.dampMul < 1 ? pl.dampMul : 1);   // Purificación de Suicune (evento): recargas a la mitad
    if (m.t > 0) return;
    // El láser sigue en el aire: la recarga ya pudo llegar a cero, pero no
    // sale otro hasta que este se apaga. No se reinicia la recarga.
    if (m.kind === 'sweep' && sweepField(pl, m)) return;
    if (m.kind === 'sweep') {
      const tgt = nearestSweep(pl, (m.range || 300) + 24);
      if (!tgt) { m.t = 0.05; return; }
      pl.aim = Math.atan2(tgt.y - pl.y, tgt.x - pl.x);
    } else if (needsTarget(m, pl) && !(pl.target && G.U.dist(pl.x, pl.y, pl.target.x, pl.target.y) <= reach(m, pl))) {
      m.t = 0.05;
      return;
    }
    launch(pl, m);
  }

  /** Recarga + animación + red + el movimiento en sí. También lo usa la prioridad del Ataque Rápido (combat-normal.js). */
  function launch(pl, m) {
    const cdMin = G.Mastery ? G.Mastery.CD_TIME_MIN : 0.1;
    let mul = G.Mastery ? G.Mastery.moveCdMul(pl, m) : Math.max(0.25, pl.cdMul || 1);
    if (m.kind === 'dash' && pl.synDash) mul *= 0.85;
    if (pl === G.Game.player) mul *= G.Events.cdBonus();       // evento Silencio: el resto recarga más rápido
    if (m.uproar && X.uproarCd) mul *= X.uproarCd(pl, m);       // Vozarrón evolucionado: más rápido cuantos más enemigos encima
    const next = m.cd * mul;
    m.t = Math.max(cdMin, Number.isFinite(next) && next > 0 ? next : (m.cd || 1));
    if (m.focus && m.kind === 'beam' && X.mindAim && !ghost) X.mindAim(pl, m);   // Psicorrayo: apunta al más confuso (antes de enviar el aim al coop)
    pl.cast(m);
    if (G.Coop.active) G.Coop.cast(pl, m);
    // Destella el icono en el HUD al lanzarse.
    m.castAt = performance.now();

    run(pl, m);
  }

  function run(pl, m) {
    G.FX.pushTeamFx();
    try {
      switch (m.kind) {
        case 'projectile': fireProjectiles(pl, m); break;
        case 'melee':      melee(pl, m); break;
        case 'beam':       beam(pl, m); break;
        case 'nova':       nova(pl, m); break;
        case 'aura':       aura(pl, m); break;
        case 'buff':       buff(pl, m); break;
        case 'boomerang':  boomerang(pl, m); break;
        case 'chain':      chain(pl, m); break;
        case 'mine':       mines(pl, m); break;
        case 'meteor':     meteors(pl, m); break;
        case 'turret':     turret(pl, m); break;
        case 'dash':       dash(pl, m); break;
        case 'trail':      trailPatch(pl, m); break;
        case 'cone':       cone(pl, m); break;
        case 'gust':       gust(pl, m); break;
        case 'sting':      sting(pl, m); break;
        case 'jet':        jet(pl, m); break;
        case 'sweep':      sweep(pl, m); break;
        case 'homing':     fireProjectiles(pl, m); break;
        case 'bounce':     fireProjectiles(pl, m); break;
        case 'charge':     chargeUp(pl, m); break;
        case 'spin':       spin(pl, m); break;
        case 'quake':      quake(pl, m); break;
        case 'vortex':     vortex(pl, m); break;
        case 'shove':      shove(pl, m); break;
        case 'stun':       if (m.id === 'thunder-wave') thunderWave(pl, m); else stunZone(pl, m); break;
        case 'pulse':      pulse(pl, m); break;
      }
    } finally { G.FX.popTeamFx(); }
  }

  const TARGETED = ['melee', 'beam', 'projectile', 'boomerang', 'chain', 'meteor', 'dash', 'cone', 'jet', 'sweep',
                    'homing', 'bounce', 'charge', 'spin', 'quake', 'vortex', 'shove', 'stun', 'gust', 'sting'];
  const FREE_AIM = ['melee', 'beam', 'projectile', 'boomerang', 'dash', 'cone', 'jet', 'homing', 'bounce', 'charge', 'spin', 'quake', 'shove', 'gust', 'sting'];
  function needsTarget(m, pl) {
    const manual = pl && G.Settings.get('aim') === 'manual';
    if (m.id === 'thunder-wave') return !manual;
    return TARGETED.includes(m.kind) && !(manual && FREE_AIM.includes(m.kind));
  }
  function radMul(pl) { return pl && pl.radiusMul > 0 ? pl.radiusMul : 1; }
  function meleeReachMul(pl) { return pl && pl.meleeReachMul > 0 ? pl.meleeReachMul : 1; }
  function shotSpdMul(pl) { return pl && pl.shotSpdMul > 0 ? pl.shotSpdMul : 1; }
  function shotSpd(pl, v) { return v * shotSpdMul(pl); }
  /** Expansão do Pulso: começa menor e alinha VFX ↔ alcance de dano. */
  function pulseGrow(u) {
    const ease = 1 - Math.pow(1 - u, 2.35);
    return ease * (0.3 + 0.7 * ease);
  }

  function rad(pl, m) {
    let r = m.radius || 0;
    if (m.kind === 'melee') r *= meleeReachMul(pl);
    if (G.Moves && G.Moves.hasTag(m, 'area')) r *= radMul(pl);
    if (pl && G.Moves && G.Moves.hasTag(m, 'mine') && pl.synMine && pl.synMine !== 1) r *= pl.synMine;
    if (pl && G.Moves && (G.Moves.hasTag(m, 'aura') || G.Moves.hasTag(m, 'trail')) && pl.synAura && pl.synAura !== 1) r *= pl.synAura;
    return r;
  }
  function wid(pl, m) {
    let w = m.width || 0;
    if (G.Moves && G.Moves.hasTag(m, 'area')) w *= radMul(pl);
    return w;
  }
  function sz(pl, m) {
    let s = m.size || 0;
    if (G.Moves && G.Moves.hasTag(m, 'area')) s *= radMul(pl);
    return s;
  }
  function shots(pl, m, min) {
    if (m.kind === 'jet') return min;
    let extra = 0;
    if (G.Moves && G.Moves.hasTag(m, 'projectile')) extra += pl.countAdd | 0;
    if (G.Moves && G.Moves.hasTag(m, 'orbit')) extra += pl.orbitAdd | 0;
    if (G.Moves && G.Moves.hasTag(m, 'turret')) extra += pl.turretAdd | 0;
    if (G.Moves && G.Moves.hasTag(m, 'meteor')) extra += pl.meteorAdd | 0;
    return Math.max(min, (m.count | 0) + extra);
  }
  function reach(m, pl) {
    const r = rad(pl, m);
    if (m.id === 'megahorn') {
      const hornReach = G.VFX && G.VFX.megahornHornReach ? G.VFX.megahornHornReach(r) : r * 1.05;
      const met = G.VFX && G.VFX.hornMetrics ? G.VFX.hornMetrics(hornReach) : { len: hornReach * 1.75 };
      return (pl.r || 12) + 10 + met.len + 14;   // + raio típico do inimigo: o hitbox alcança o corpo, não só o centro
    }
    if (m.kind === 'melee' || m.kind === 'gust' || m.kind === 'sting') return r + 30;
    if (m.kind === 'beam') return r + 20;
    if (m.kind === 'boomerang') return r + 40;
    if (m.kind === 'chain') return 280;
    if (m.kind === 'meteor') return 340;
    if (m.id === 'spectral-thief') return (m.dist || 190) + 10;
    if (m.id === 'trailblaze') return (m.dist || 175) + 10;
    if (m.blast || m.mudBomb) return m.speed * m.life * (m.hop ? 1.4 : 1) + 24;
    if (m.id === 'razor-leaf' || m.id === 'leaf-tornado' || m.id === 'bullet-seed') return Math.min(520, m.speed * m.life * (m.boomerang ? 1 : 1) + 30);
    if (m.kind === 'dash') return r + 60;
    if (m.kind === 'cone') return m.speed * m.life + 30;
    if (m.kind === 'jet') {
      const vis = G.VFX.forMove(m);
      return jetMetrics(pl, m, vis).len + 24;
    }
    if (m.kind === 'sweep') return (m.range || 300) + 24;
    if (m.kind === 'pulse') return r + 20;
    if (m.kind === 'spin' || m.kind === 'shove' || m.kind === 'charge') return r + 20;
    if (m.kind === 'quake') return (m.count | 0) * QSTEP + r;
    if (m.id === 'thunder-wave') return rad(pl, m);
    if (m.kind === 'vortex' || m.kind === 'stun') return 300;
    return 520;
  }

  /**
   * Color y paleta del ataque. La skin equipada de ESTE Pokémon puede
   * teñir un elemento (fuego verde de Halloween). Salvajes y remotos no.
   */
  function castLook(pl, m) {
    const vis = G.VFX.forMove(m);
    const base = G.U.TYPE_COLOR[m.type] || '#ffffff';
    // Mega: só a skin que tem folha mega própria (gelo-aurora no Mega Charizard X) tinge.
    const megaOk = pl && pl.form === 'mega' && pl.skin && G.Skins && G.Skins.hasMega && G.Skins.hasMega(pl.skin, pl.dex);
    const skin = pl && (pl.form !== 'mega' || megaOk) && !pl.remote && pl.skin;
    const tint = skin && G.Skins && G.Skins.attackTint(pl.dex, skin, m.type);
    if (!tint) return { col: base, vis };
    vis.pal = tint.pal;
    return { col: tint.color, vis };
  }

  function payload(m) {
    return { burn: m.burn || 0, poison: m.poison || 0, infest: m.infest || 0, slow: m.slow || 0, knock: m.knock || 0, mtype: m.type, mcat: m.cat, src: m,
             bounce: m.bounce | 0, drain: m.kissBack ? 0 : m.drain || 0, kissBack: m.kissBack ? 1 : 0, leech: m.leech || 0, pop: m.id === 'bouncy-bubble',
             ethereal: m.type === 'ghost' ? 1 : 0,
             splinter: m.splinter | 0, flame: m.flame | 0, bone: m.id === 'shadow-bone' ? 1 : 0,
             tick: m.tick || 0, tickLog: m.tick > 0 ? new Map() : null, arc: m.blast ? 12 : 0,
             grow: m.grow || 0,        // Ascuas: el daño sube con la distancia (projectile.js)
             weave: m.weave || 0 };    // Confusión: zigzag (projectile.js)
  }
  const GHOST_PIERCE = new Set(['projectile', 'cone', 'jet', 'homing', 'bounce', 'boomerang', 'beam', 'charge', 'nova']);
  function pierceOf(m) {
    const base = m.pierce | 0;
    if (m.id === 'shadow-bone') return base;            // el hueso se parte al primer golpe
    if (m.type === 'ghost' && GHOST_PIERCE.has(m.kind)) return Math.max(base, 999);
    return base;
  }
  function dressHit(e, m, dmg, col, pl, ph) {
    if (!m || !e || !G.TypeStatus) return { dmg, col };
    if (m.type === 'electric') dmg *= G.TypeStatus.soakElectricMul(e);
    if (m.type === 'ghost') dmg *= G.TypeStatus.ghostDotMul(e);
    if (m.type === 'ground') {                                   // Tierra: daño ×(1 + 0,05·k·Anclado); k = seismK (2 en los golpes sísmicos)
      const gm = G.TypeStatus.groundMul(e, m.seismK);
      dmg *= gm;
      if (gm > 1.15) col = '#b8864e';
    }
    if (m.type === 'psychic' && X.psychicHit) {                 // Psíquico: Resonancia ×(1 + 0,04·k·Confusión) y Cosecha (`reap`) en combat-psychic.js
      const pd = X.psychicHit(e, m, dmg, col, pl, ph, ghost);
      dmg = pd.dmg; col = pd.col;
    }
    if (m.type === 'dragon') {
      const dm = G.TypeStatus.dragonMul(e, m.woundK);     // Furia Dragón: la regla vale en doble (woundK)
      dmg *= dm;
      if (dm > 1.15) col = '#b06cff';
      if (pl && !ghost && X.frenzyHit) dmg *= X.frenzyHit(pl, e);       // Frenesí (syn_frenzy): +daño por acumulación; sube al golpear a < 30 %
    }
    return { dmg, col };
  }

  function researchExtra(pl) {
    return t => (G.Research && G.Research.applies(pl) ? G.Research.bonus(t) : 0);
  }

  /** Tabla de tipos (con investigación) para un ataque de tipo `type` contra `e`. */
  function typeMul(type, e, pl) {
    const def = e.types || (e.mon && e.mon.types) || ['normal'];
    return G.Types.multWith(type, def, researchExtra(pl));
  }

  /** SUPER sólo si la tabla base es ventaja; WEAK si el daño real sigue bajo. */
  function typeLabel(type, e, pl) {
    const def = e.types || (e.mon && e.mon.types) || ['normal'];
    if (G.Types.mult(type, def) > 1.05) return 'super';
    return typeMul(type, e, pl) < 0.95 ? 'weak' : null;
  }

  /** Tabla de tipos × clima para un ataque de tipo `type` contra `e`. */
  function typeK(type, e, pl) {
    if (pl && pl.gemType) type = pl.gemType;
    let k = typeMul(type, e, pl) * G.Weather.mult(type);
    if (G.WeekEvent) k *= G.WeekEvent.typeMul(type, e);   // evento semanal: tipo resistido y normales
    if (pl && type && pl.traitAtkType && pl.traitAtkType[type]) k *= (1 + pl.traitAtkType[type]);
    if (type) k *= G.Events.typeCurse(type, pl);                // evento Maldición: tu tipo principal pega menos
    if (pl && type && pl.buffs && pl.buffs.typeBoost && pl.buffs.typeBoost[type]) {
      k *= (1 + pl.buffs.typeBoost[type]);
    }
    if (pl && type && G.Mastery) {
      const md = G.Mastery.typed(pl, type, 'dmg');
      if (md) k *= (1 + md);
    }
    return k;
  }

  function shotHome(pl, m) { return Math.max(m.homing || 0, (pl && pl.traitHoming) || 0); }

  function bounce(pl, dmg, src) {
    const k = pl && pl.traitReflect;
    if (!k || ghost || !src || src.dead) return;
    const back = Math.max(1, dmg * k);
    if (src.uid) { src.hurt(back); return; }
    if (src.hurt) src.hurt(back, '#ffe14d', src.x - pl.x, src.y - pl.y, 40);
  }

  /** Enemigos (y rivales en la arena PvP) en un círculo. */
  function foes(pl, x, y, r) {
    const list = G.EnemyMgr.queryCircle(x, y, r);
    if (!G.Coop.pvpArena || ghost) return list;
    for (const p of G.Coop.players()) {
      if (p === pl || p.dead || p.eliminated) continue;
      if (G.U.dist2(p.x, p.y, x, y) <= (r + (p.r || 12)) ** 2) list.push(p);
    }
    return list;
  }

  function allFoes(pl) {
    const list = G.EnemyMgr.all().slice();
    if (!G.Coop.pvpArena) return list;
    for (const p of G.Coop.players()) {
      if (p !== pl && !p.dead && !p.eliminated) list.push(p);
    }
    return list;
  }

  function multiBonus(pl) {
    let n = pl && pl.multiAdd ? pl.multiAdd : 0;
    if (G.Trainer && G.Trainer.run) n += G.Trainer.run.multiHit || 0;
    return n;
  }
  function rollHits(pl, m) {
    const bonus = multiBonus(pl);
    const min = Math.max(1, Math.min(12, (m.hitsMin || 1) + bonus));
    const max = Math.max(min, Math.min(12, (m.hitsMax || min) + bonus));
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function fireProjectiles(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1);
    const spread = m.spread || 0;
    if (m.hitsMax > 0) {
      let volley = 0;
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * spread * n;
        const a = pl.aim + off + G.U.rand(-0.03, 0.03);
        const hits = rollHits(pl, m);
        for (let h = 0; h < hits; h++) pending.push({ t: h * 0.08, ghost, owner: pl, m, ang: a, kind: 'pin', col, vis });
        volley = Math.max(volley, hits);
      }
      if (m.shed && X.shedBurst) X.shedBurst(pl, m, volley * 0.08 + 0.02, col, vis);       // Ráfaga Escamas: la Muda llega al acabar la ráfaga
      G.FX.spark(pl.x + Math.cos(pl.aim) * pl.r, pl.y - G.LIFT + Math.sin(pl.aim) * pl.r,
                 col, Math.cos(pl.aim), Math.sin(pl.aim), 3);
      return;
    }
    // Picotazo Veneno: cada aguijón mira a un enemigo distinto sin veneno. Carga Tóxica: cada esfera caza a un envenenado.
    const aims = m.seekClean && X.stingAims ? X.stingAims(pl, m, n) : null;
    const prey = m.venom && X.venomTargets ? X.venomTargets(pl, m, n) : null;
    const bomb = !!(m.seekMost && X.magnetAim);          // Bomba Imán: el daño es el estallido, no el viaje
    const far = m.seekFar && X.swiftTargets ? X.swiftTargets(pl, m, n) : null;           // Rapidez: una estrella a cada enemigo lejano
    const grudge = m.seekAttacker && X.retaliateTarget ? X.retaliateTarget(pl, m) : null;   // Desquite: el último que te golpeó
    const hunt = m.prey && X.preyPick ? X.preyPick(pl, pl.x, pl.y, 300, n) : null;           // Pulso Dragón: el de menos vida
    const gritK = m.grit && X.gritMul ? X.gritMul(pl, m) : 1;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * spread * n;
      let a = aims ? aims[i] : pl.aim + off;
      let tg = null;
      if (bomb) { const aim = X.magnetAim(pl, m); if (aim) { a = aim.ang; tg = aim.target; } }
      else if (far && far[i]) tg = far[i];
      else if (grudge) tg = grudge;
      else if (hunt && hunt[i]) tg = hunt[i];
      if (tg && !bomb) a = Math.atan2(tg.y - pl.y, tg.x - pl.x);
      a += G.U.rand(-0.03, 0.03);
      const sp = shotSpd(pl, m.speed);
      const o = {
        x: pl.x + Math.cos(a) * 3, y: pl.y + Math.sin(a) * 3,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: bomb ? 0 : m.dmg * pl.atkFor(m) * gritK, r: sz(pl, m), life: m.life,
        pierce: pierceOf(m), color: col, homing: shotHome(pl, m),
        hits: new Set(), vis, ghost, owner: pl,
        onExpire: m.mudBomb && X.mudBomb ? p => X.mudBomb(pl, m, p, col, null) : m.blast ? p => X.seedBlast(pl, m, p, col, null) : m.edgeBlast ? p => edgeBlast(pl, m, p, col) : bomb ? p => X.magnetBoom(pl, p) : null
      };
      // Hoja Afilada evolucionada: las hojas vuelven al llegar al alcance máximo.
      if (m.boomerang) { o.boom = m.life; o.bsp = sp * 1.1; o.pierce0 = o.pierce; o.life = m.life * 4 + 1.5; }
      if (prey && prey[i]) o.target = prey[i];
      if (tg && !bomb) o.target = tg;
      if (far) o.swiftSet = far.taken;                                   // Rapidez evolucionada: quién ya tiene estrella
      if (m.tri && X.triTag) X.triTag(pl, m, o, i, n);                   // Triataque: estado de este triángulo
      if (m.seekAttacker && pl._ctr) o.counter = 1;                      // Desquite: puño del contragolpe (más pequeño)
      if (bomb) { o.explode = 1; if (tg) o.target = tg; }
      G.Projectiles.spawn(Object.assign(o, payload(m)));
    }
    G.FX.spark(pl.x + Math.cos(pl.aim) * pl.r, pl.y - G.LIFT + Math.sin(pl.aim) * pl.r,
               col, Math.cos(pl.aim), Math.sin(pl.aim), 3);
  }

  // Planta (seedBlast, energyImpact, impactEnd, vineWhip, tickVine, trailblaze): js/systems/combat-grass.js, vía X.

  /** Fin de un disparo al impactar: Planta (X.impactEnd, combat-grass.js) y la Bomba Lodo de Tierra. */
  function impactEnd(pl, p, e) {
    if (p.src && p.src.mudBomb && X.mudBomb) X.mudBomb(pl, p.src, p, p.color, e);
    if (p.src && p.src.mist && X.mistDrop) X.mistDrop(pl, p, e);                // Bola Neblina: deja una niebla
    X.impactEnd(pl, p, e);
  }

  /** Cancela el golpe que el enemigo prepara (los jefes no). Ciclón de Hojas evolucionado, Tajo Aéreo. */
  function cancelFoe(e) {
    if (!e || e.dead || e.uid || e.boss || e.legend || e.judge || e.invasion) return;
    if (G.Hazards && G.Hazards.cancelFrom) G.Hazards.cancelFrom(e);
    if (e.cancelAttack) e.cancelAttack();
  }

  /** Bola Sombra evolucionada: al llegar al límite de su alcance estalla en pequeñas explosiones en área. */
  function edgeBlast(pl, m, p, col) {
    if (!pl || !m) return;
    const R = 34 * radMul(pl);
    const dmg = m.dmg * pl.atkFor(m) * 0.55;
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * 6.2832, d = i ? G.U.rand(14, 30) : 0;
      pending.push({ t: i * 0.13, ghost: !!p.ghost, owner: pl, m, kind: 'edge', col,
                     x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.7, r: R * (i ? 0.85 : 1), dmg });
    }
  }
  function edgeStrike(item) {
    const { x, y, r, col, owner: pl, m } = item;
    G.FX.ring(x, y, 3, r, col, 0.28, 3);
    G.FX.burst(x, y - 8, col, 9, 130);
    G.FX.sp('shadow', 'ghost', x, y - 10, { life: 0.26, scale: 1.7 });
    if (G.Camera.sees(x, y, 40)) G.Audio.sfx('break');
    if (item.ghost) return;
    for (const e of foes(pl, x, y, r)) hit(pl, e, item.dmg, col, e.x - x, e.y - y, 0, m);
    for (const p of G.World.propsInCircle(x, y, r)) G.World.damageProp(p, item.dmg, col);
  }

  function gust(pl, m) {
    const { col, vis } = castLook(pl, m);
    const half = Math.min(m.arc || 2.4, 6.2832) / 2;
    const R = rad(pl, m);
    if (m.fresh && G.FX.fakeOut) G.FX.fakeOut(pl.x, pl.y - G.LIFT * 0.5, pl.aim, R, m.arc || 2.4, col, vis);      // Sorpresa: las palmas
    else if (G.FX.gust) G.FX.gust(pl.x, pl.y - G.LIFT * 0.5, pl.aim, R, m.arc || 2.4, col, vis);
    if (ghost) return;
    for (const e of foes(pl, pl.x, pl.y, R)) {
      if (!inArc(pl.x, pl.y, e.x, e.y, pl.aim, half)) continue;
      const fk = m.fresh && X.fakeOutMul ? X.fakeOutMul(e, m) : 1;             // Sorpresa: ×2,5 al de vida llena
      hit(pl, e, m.dmg * pl.atkFor(m) * fk, col, e.x - pl.x, e.y - pl.y, 0, m);
      if (fk > 1 && m.stun && !e.dead && X.fakeOutStun) X.fakeOutStun(e, m);
    }
    for (const p of G.World.propsInCircle(pl.x, pl.y, R)) {
      if (inArc(pl.x, pl.y, p.x, p.y, pl.aim, half)) G.World.damageProp(p, m.dmg * pl.atkFor(m), col);
    }
  }

  function sting(pl, m) {
    const hits = rollHits(pl, m);
    const ang = pl.aim;
    for (let h = 0; h < hits; h++) pending.push({ t: h * 0.12, ghost, owner: pl, m, ang, kind: 'sting', step: h });
  }

  function spawnPin(item) {
    const pl = item.owner, m = item.m, a = item.ang;
    if (!pl || !m) return;
    const sp = shotSpd(pl, m.speed);
    const o = {
      x: pl.x + Math.cos(a) * 3, y: pl.y + Math.sin(a) * 3,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      dmg: m.dmg * pl.atkFor(m), r: sz(pl, m), life: m.life,
      pierce: pierceOf(m) + (m.shedPierce && (pl.shedN | 0) >= 3 ? m.shedPierce : 0), color: item.col, homing: shotHome(pl, m),   // Ráfaga Escamas evolucionada: con 3 de Muda atraviesa
      hits: new Set(), vis: item.vis, ghost: item.ghost, owner: pl
    };
    // Shuriken evolucionado: al llegar al alcance máximo (o al agotar la perforación) vuelve.
    if (m.boomerang) { o.boom = m.life; o.bsp = sp * 1.1; o.pierce0 = o.pierce; o.life = m.life * 4 + 1.5; }
    G.Projectiles.spawn(Object.assign(o, payload(m)));
  }

  function stingStrike(item) {
    const pl = item.owner, m = item.m;
    if (!pl || pl.dead || !m) return;
    const ang = item.ang;
    const side = item.step % 2 === 0 ? -1 : 1;
    const px = Math.cos(ang + Math.PI / 2) * 32 * side;
    const py = Math.sin(ang + Math.PI / 2) * 32 * side;
    const x = pl.x + Math.cos(ang) * 40 + px;
    const y = pl.y + Math.sin(ang) * 40 + py;
    const { col } = castLook(pl, m);
    if (G.FX.sting) G.FX.sting(x, y - G.LIFT * 0.5, ang);
    if (item.ghost) return;
    for (const e of foes(pl, x, y, 28)) {
      hit(pl, e, m.dmg * pl.atkFor(m), col, Math.cos(ang), Math.sin(ang), 0, m);
    }
  }

  function drainPending(dt) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const item = pending[i];
      item.t -= dt;
      if (item.t > 0) continue;
      pending.splice(i, 1);
      const prev = ghost;
      ghost = !!item.ghost;
      try {
        if (item.kind === 'pin') spawnPin(item);
        else if (item.kind === 'sting') stingStrike(item);
        else if (item.kind === 'hex') hexStrike(item);
        else if (item.kind === 'x') {                 // código de un tipo (combat-<tipo>.js): X[item.fn](item)
          G.FX.pushTeamFx();
          try { if (X[item.fn]) X[item.fn](item); } finally { G.FX.popTeamFx(); }
        }
        else if (item.kind === 'melee' || item.kind === 'edge' || item.kind === 'thiefpop') {
          G.FX.pushTeamFx();
          try {
            if (item.kind === 'melee') meleeStrike(item.owner, item.m, item.col, item.vis, item.step | 0);
            else if (item.kind === 'edge') edgeStrike(item);
            else thiefPop(item.f, item.R, item.stack, item.dmg);
          } finally { G.FX.popTeamFx(); }
        }
      } finally { ghost = prev; }
    }
  }

  function nova(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + G.U.rand(-0.06, 0.06);
      const np = G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 3, y: pl.y + Math.sin(a) * 3,
        vx: Math.cos(a) * shotSpd(pl, m.speed), vy: Math.sin(a) * shotSpd(pl, m.speed),
        dmg: m.dmg * pl.atkFor(m), r: sz(pl, m), life: m.life,
        pierce: pierceOf(m), color: col, homing: shotHome(pl, m),
        hits: new Set(), vis, ghost, owner: pl, curl: m.curl || 0,
        falloff: m.falloff || 0, frange: m.falloff ? shotSpd(pl, m.speed) * m.life : 0,     // Vozarrón: el daño cae con la distancia (projectile.js)
        onExpire: m.mudMiss && X.mudMiss ? p => X.mudMiss(pl, m, p, col, vis) : null         // Disparo Lodo: la gota que falla cae en una salpicadura
      }, payload(m)));
      if (m.spiral && X.psySpiral) X.psySpiral(pl, m, np, a);                    // Psíquico evolucionado: giran un momento y salen contra el más confuso
    }
    if (m.twinSpiral && X.twinSpiral) X.twinSpiral(pl, m, n, col, vis);      // Viento Feérico evolucionado
    G.FX.ring(pl.x, pl.y, pl.r, pl.r * 4, col, 0.3, 3);
  }

  function pulse(pl, m) {
    if (m.windup && X.explosion) { X.explosion(pl, m); return; }               // Explosión: aviso, estallido pagado con vida
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m);
    fields.push({
      kind: 'pulse', owner: pl, ghost, m, col, vis,
      x: pl.x, y: pl.y, t: 0, life: 0.62, r: R,
      dmg: m.dmg * pl.atkFor(m), hit: new Set()
    });
    if (m.haze && X.hazeStart) X.hazeStart(pl, m, col, vis, ghost);          // Onda Ígnea evolucionada: el aire arde
  }

  function inArc(px, py, x, y, aim, half) {
    const a = Math.atan2(y - py, x - px);
    return Math.abs(((a - aim + Math.PI * 3) % 6.2832) - Math.PI) <= half;
  }

  /** Enemigo más cercano en el cono de mira (mira manual / cadena). */
  function alongAim(pl, maxR, half = 0.7) {
    let best = null, bd = maxR * maxR;
    for (const e of foes(pl,pl.x, pl.y, maxR)) {
      if (e.dead) continue;
      if (!inArc(pl.x, pl.y, e.x, e.y, pl.aim, half)) continue;
      const d = G.U.dist2(pl.x, pl.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** Hidrocorte: una cuchilla de agua ante ti; evolucionado, otra a tu espalda. */
  function aquaCutter(pl, m) {
    const { col, vis } = castLook(pl, m);
    const half = Math.min(m.arc, 6.2832) / 2;
    const R = rad(pl, m);
    const dirs = m.both ? [pl.aim, pl.aim + Math.PI] : [pl.aim];
    for (const a of dirs) {
      if (G.FX.waterBlade) G.FX.waterBlade(pl.x, pl.y - G.LIFT * 0.5, a, R, m.arc, vis.pal);
      else G.FX.slash(pl.x, pl.y - G.LIFT * 0.5, a, R, m.arc, col, vis);
      if (ghost) continue;
      for (const e of foes(pl, pl.x, pl.y, R)) {
        if (!inArc(pl.x, pl.y, e.x, e.y, a, half)) continue;
        hit(pl, e, m.dmg * pl.atkFor(m), col, e.x - pl.x, e.y - pl.y, m.knock || 0, m);
      }
      for (const p of G.World.propsInCircle(pl.x, pl.y, R)) {
        if (inArc(pl.x, pl.y, p.x, p.y, a, half)) G.World.damageProp(p, m.dmg * pl.atkFor(m), col);
      }
    }
  }

  function melee(pl, m) {
    if (m.id === 'megahorn') { megahornMelee(pl, m); return; }
    if (m.id === 'aqua-cutter') { aquaCutter(pl, m); return; }
    if (m.id === 'vine-whip') { X.vineWhip(pl, m); return; }
    if (m.fang && X.superFang) { X.superFang(pl, m); return; }                 // Superdiente
    if (m.combo && X.tackle) { X.tackle(pl, m); return; }                      // Placaje: toque, toque, Derribo
    if (m.giga && X.gigaImpact && X.gigaImpact(pl, m)) return;                 // Golpe Cuerpo evolucionado con la Revancha llena
    const { col, vis } = castLook(pl, m);
    // Lengüetazo evolucionado: tres latigazos rápidos seguidos. Ataque Ala: dos aletazos (`rapidGap`, `side`).
    for (let i = 1; i < (m.rapid | 0); i++) pending.push({ t: i * (m.rapidGap || 0.13), ghost, owner: pl, m, kind: 'melee', col, vis, step: i });
    if (m.tailBack && X.tailReturn) X.tailReturn(pl, m, col, vis);               // Cola Dragón evolucionada: la cola vuelve por delante
    meleeStrike(pl, m, col, vis, 0);
  }
  /** `ov` (combat-normal.js): { dmg, knock, arc, arcSet, radius, stun, draw(aim, R, arc, col, vis) → true si dibujó } para un golpe distinto del normal. */
  function meleeStrike(pl, m, col, vis, step = 0, ov = null) {
    if (!pl || pl.dead) return;
    const half = Math.min(ov && ov.arcSet ? ov.arcSet : m.arc * (ov && ov.arc || 1), 6.2832) / 2;
    const R = rad(pl, m) * (ov && ov.radius || 1);
    const dmgK = (ov && ov.dmg || 1) * (m.grit && X.gritMul ? X.gritMul(pl, m) : 1);       // Golpe Cuerpo: +8 % por Revancha
    if (m.grit) vis.grit = pl.grit | 0;                                                    // el polvo se pone rojizo con Revancha
    // `side`: cada golpe del `rapid` sale desplazado a un lado (izquierda, derecha, izquierda...).
    // `scatter` (Carantoña): cada golpe sale en una dirección sorteada dentro de ±scatter rad.
    const aim = pl.aim + (m.rear && !(ov && ov.front) ? Math.PI : 0) + (m.scatter ? G.U.rand(-m.scatter, m.scatter) : m.side ? m.side * (step % 2 ? 1 : -1) : 0);   // rear: Cola Dragón pega a la espalda
    if (m.brawl && G.FX.brawl) G.FX.brawl(pl.x, pl.y - G.LIFT * 0.5, aim, R, col, vis, step, m.rapid | 0);
    else if (m.xcut && G.FX.poisonX) G.FX.poisonX(pl.x, pl.y - G.LIFT * 0.5, aim, R, col, vis, step, m.rapid | 0);   // Veneno X
    else if (m.side && X.steelClaw && X.steelClaw(pl, m, aim, R, col, vis, step)) { /* Garra Metal: el dibujo propio */ }
    else if (ov && ov.draw && ov.draw(aim, R, half * 2, col, vis)) { /* Normal: Derribo, Gigaimpacto */ }
    else if (m.rear && X.tailLook) { X.tailLook(vis, step); G.FX.slash(pl.x, pl.y - G.LIFT * 0.5, aim, R, m.arc, col, vis); }   // Cola Dragón: vis.step (0 = atrás, 1 = vuelta por delante)
    else G.FX.slash(pl.x, pl.y - G.LIFT * 0.5, aim, R, m.arc, col, vis);
    if (m.feathers && X.wingFeathers) X.wingFeathers(pl, m, aim, col, vis);
    if (m.rollCloud && X.rollCloud && step >= Math.max(0, (m.rapid | 0) - 1)) X.rollCloud(pl, m, pl.aim, col, vis);   // Carantoña evolucionada
    if (m.crossFly && X.crossFly && step >= Math.max(0, (m.rapid | 0) - 1)) X.crossFly(pl, m, pl.aim, col, vis);   // Veneno X evolucionado
    if (m.tip && X.boneTip) X.boneTip(pl, m, aim, R, col, vis, step);                            // Hueso Palo: estallido sísmico en la punta (en ghost, sólo el dibujo)
    if (ghost) return;

    for (const e of foes(pl,pl.x, pl.y, R)) {
      if (!inArc(pl.x, pl.y, e.x, e.y, aim, half)) continue;
      const hr = hit(pl, e, m.dmg * pl.atkFor(m) * dmgK, col, e.x - pl.x, e.y - pl.y, (m.knock || 0) * (ov && ov.knock || 1), m);
      if ((m.critVsWound || m.rear) && X.meleeFx) X.meleeFx(pl, m, e, hr, aim, R, col, vis);   // Garra Dragón: crítico visible · Cola Dragón: riscos de empuje
      if (m.torch && X.torchHit) X.torchHit(pl, m, e);                       // Puño Fuego: el enemigo se vuelve antorcha
      if (ov && ov.stun && X.stunFoe) X.stunFoe(e, ov.stun);                 // Gigaimpacto: aturde a quien no es jefe
    }
    for (const p of G.World.propsInCircle(pl.x, pl.y, R)) {
      if (inArc(pl.x, pl.y, p.x, p.y, aim, half)) G.World.damageProp(p, m.dmg * pl.atkFor(m) * dmgK, col);
    }
    if (m.pounce && X.pounce && !(ov && ov.noPounce)) X.pounce(pl, m, aim, R, half, col, vis);   // Garra Dragón evolucionada: salta sobre el más herido
  }

  function beam(pl, m, o) {
    o = o || {};
    const { col, vis } = castLook(pl, m);
    const w = wid(pl, m);
    const ca = Math.cos(pl.aim), sa = Math.sin(pl.aim);
    const maxLen = rad(pl, m);

    // El rayo se corta en la primera pared.
    let len = maxLen;
    for (let d = 8; d < maxLen; d += 8) {
      if (G.World.isWall(pl.x + ca * d, pl.y + sa * d)) { len = d; break; }
    }
    if (!o.tick) {
      if (m.id === 'solar-beam') {
        G.FX.beam(pl.x, pl.y - G.LIFT, pl.aim, len, w, col, Object.assign({}, vis, {
          life: (m.dur || 0.4) + 0.1, sustain: true, noImpact: true,
          track: () => (pl.dead ? null : { x: pl.x, y: pl.y - G.LIFT, angle: pl.aim, len, width: w })
        }));
      } else G.FX.beam(pl.x, pl.y - G.LIFT, pl.aim, len, w, col, m.focus ? Object.assign({}, vis, { focus: pl._focusN | 0 }) : vis);   // Psicorrayo: focus = acumulaciones del alvo
    }
    if (ghost) {
      if (!o.tick && m.rail && X.steelRail) X.steelRail(pl, m, pl.x, pl.y, pl.x + ca * len, pl.y + sa * len, w, col, vis, true, null);
      if (!o.tick && m.prism && X.prism) X.prism(pl, m, pl.x + ca * len, pl.y + sa * len, pl.aim, 0, col, vis, len >= maxLen - 9, w);
      if (!o.tick && m.fork && X.dragonFork) X.dragonFork(pl, m, pl.x, pl.y, pl.x + ca * len, pl.y + sa * len, col, vis);
      return;
    }
    if (!o.tick) G.Camera.kick(m.id === 'solar-beam' ? 0.2 : 0.08);

    const mx = pl.x + ca * len / 2, my = pl.y + sa * len / 2;
    const onBeam = (x, y, r) => {
      const px = x - pl.x, py = y - pl.y;
      const along = px * ca + py * sa;
      if (along < -r || along > len + r) return false;
      return Math.abs(-px * sa + py * ca) <= w / 2 + r;
    };
    const x1 = pl.x + ca * len, y1 = pl.y + sa * len;
    const dmg = m.dmg * pl.atkFor(m) * (m.id === 'solar-beam' ? 0.45 : 1);
    const marked = [];
    for (const e of foes(pl, mx, my, len / 2 + w)) {
      if (!onBeam(e.x, e.y, e.r)) continue;
      const was = m.combust && X.isBurning ? X.isBurning(e) : false;          // Sofoco: se mira ANTES del golpe (el golpe también quema)
      const hitDmg = m.magnetDmg && X.magnetMul ? dmg * X.magnetMul(e, m) : dmg;   // Foco Resplandor: el bono lee el imán de ANTES
      let hx = ca, hy = sa, kn = 0;
      if (m.part) { const sg = ((e.x - pl.x) * -sa + (e.y - pl.y) * ca) >= 0 ? 1 : -1; hx = -sa * sg; hy = ca * sg; kn = 120; }   // Hiperrayo: aparta hacia los lados
      try { hit(pl, e, hitDmg, col, hx, hy, kn, m); if (was && !e.dead) X.combust(pl, e, m.combust); }
      catch (err) { console.error('[Combat] beam hit', err); }
      marked.push(e);
    }
    if (!o.tick && m.prism && X.prism) X.prism(pl, m, x1, y1, pl.aim, dmg, col, vis, len >= maxLen - 9, w);   // Hiperrayo evolucionado: se abre en tres
    if (!o.tick && m.fork && X.dragonFork) X.dragonFork(pl, m, pl.x, pl.y, x1, y1, col, vis);              // Furia Dragón evolucionada: ramas a los más heridos
    if (m.magnet && X.steelBeam) X.steelBeam(pl, m, marked);                   // marca después del bono
    if (m.bounceDesv && !o.tick && X.beamBounce) X.beamBounce(pl, m, marked, dmg, col, vis, w);   // Psicorrayo evolucionado: rebota en el que desvaría
    if (!o.tick && m.rail && X.steelRail) X.steelRail(pl, m, pl.x, pl.y, x1, y1, w, col, vis, false, marked);
    for (const p of G.World.propsInCircle(mx, my, len / 2 + w)) {
      if (!onBeam(p.x, p.y, p.r)) continue;
      try { G.World.damageProp(p, dmg, col); }
      catch (err) { console.error('[Combat] beam prop', err); }
    }
  }

  function aura(pl, m) {
    if (m.beat && X.bulldoze) { X.bulldoze(pl, m); return; }                  // Terratemblor: pulso, pulso, Sacudida
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m);
    if (m.id === 'discharge') {
      G.FX.lightningPulse(pl.x, pl.y - G.LIFT * 0.5, R, vis.pal, {
        track: () => {
          if (!pl || pl.dead) return null;
          return { x: pl.x, y: pl.y - G.LIFT * 0.5, maxR: rad(pl, m) };
        }
      });
    } else if (m.id === 'leaf-storm') {
      G.FX.leafStorm(pl, R);
    } else if (m.id === 'bug-buzz') {
      G.FX.buzz(pl.x, pl.y - G.LIFT * 0.5, R, () => (pl && !pl.dead ? { x: pl.x, y: pl.y - G.LIFT * 0.5 } : null));
    } else {
      G.FX.ring(pl.x, pl.y, R * 0.5, R, col, 0.28, 2);
      if (vis.aura) {
        for (let i = 0; i < 5; i++) {
          const a = Math.random() * 6.2832, r = R * G.U.rand(0.45, 1);
          const x = pl.x + Math.cos(a) * r, y = pl.y + Math.sin(a) * r * 0.8 - G.LIFT * 0.5;
          // Hierba Lazo tira hacia ti; veneno y sombras suben; el resto gira.
          const v = vis.inward ? [-Math.cos(a) * r * 2.2, -Math.sin(a) * r * 1.8]
                  : vis.rise ? [G.U.rand(-10, 10), -55]
                  : [-Math.sin(a) * 70, Math.cos(a) * 55];
          G.FX.sp(vis.aura, vis.pal, x, y, { vx: v[0], vy: v[1], life: 0.42,
            spin: G.VFX.spins(vis.aura) ? G.U.rand(-6, 6) : 0 });
        }
      }
    }
    const fl = m.flash && X.dazzlingGleam ? X.dazzlingGleam(pl, m, R, col, vis) : 0;   // Brillo Mágico: 1 si este pulso es el clarón
    if (ghost) return;
    let healed = 0;
    for (const e of foes(pl,pl.x, pl.y, R)) {
      hit(pl, e, m.dmg * pl.atkFor(m) * (fl ? 3 : 1), col, e.x - pl.x, e.y - pl.y, 0, m);
      if (fl) X.dazzleHit(pl, m, e);
      if (m.drain) healed += m.drain;
    }
    for (const p of G.World.propsInCircle(pl.x, pl.y, R)) G.World.damageProp(p, m.dmg * pl.atkFor(m) * (fl ? 3 : 1), col);
    if (healed > 0) pl.heal(Math.min(healed, 6));
  }

  function buff(pl, m) {
    if (m.weather && X.sandstorm) { X.sandstorm(pl, m); return; }               // Tormenta Arena: pone el clima
    if (G.Buffs) G.Buffs.cast(pl, m, { ghost });
    else pl.addBuff(m.stat, m.amount, m.dur, m.stacks | 0);
    const { col, vis } = castLook(pl, m);
    const R = G.Buffs ? G.Buffs.radius(pl) : pl.r * 2.4;
    if (m.id === 'grassy-terrain') G.FX.flowerPatch(pl.x, pl.y, 66, 5);
    G.FX.ring(pl.x, pl.y, Math.min(28, R * 0.12), R, col, 0.28, 2.2);
    if (vis.rain && G.FX.rainShower) G.FX.rainShower(pl, Math.min(420, R * 2.2), Math.min(240, R * 1.3));
    if ((m.confAdd || m.mindAdd) && X.psyBuff && X.psyBuff(pl, m, col, vis)) { /* Psíquico: halo mental */ }
    else if ((m.rootAdd || m.anchorRegen) && X.groundBuff && X.groundBuff(pl, m, col, vis)) { /* Tierra: halo de lodo / polvo que sube */ }
    else if ((m.drag || m.id === 'shift-gear') && X.steelBuff) X.steelBuff(pl, m, col, vis);   // chapas / engranaje en lugar de la flecha
    else for (let i = 0; i < 3; i++) {
      G.FX.sp(vis.buff || 'arrow', vis.pal, pl.x + G.U.rand(-pl.r * 1.4, pl.r * 1.4),
              pl.y - G.U.rand(0, pl.bodyH * 0.8), { vy: -70, life: 0.6 });
    }
  }

  // ---------------- familias nuevas (2026-10-10) ----------------

  /** Bumerán: sale hacia el enemigo, se para y vuelve a ti golpeando a la ida y a la vuelta. */
  function boomerang(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1), spread = m.spread || 0.5;
    const sp = shotSpd(pl, m.speed);
    const out = rad(pl, m) / sp;                            // segundos de ida
    for (let i = 0; i < n; i++) {
      const a = pl.aim + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread * Math.min(n, 3));
      const bp = G.Projectiles.spawn(Object.assign({
        x: pl.x, y: pl.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: m.dmg * pl.atkFor(m), r: sz(pl, m), life: out * 4 + 1.5, pierce: 999, color: col,
        hits: new Set(), vis, ghost, owner: pl, boom: out, bsp: sp * 1.1,
        onTrail: m.backTrail && X.psyTrail ? p => X.psyTrail(pl, m, p, col, vis) : null,      // Psicocorte evolucionado: la vuelta deja un corte
        onTurn: m.type === 'psychic' && X.bladeTurn ? p => X.bladeTurn(pl, m, p) : null        // Psicocorte: clarón al dar la vuelta
      }, payload(m)));
      if (m.plant && X.bonePlant) X.bonePlant(pl, m, bp, col, vis);   // Huesomerang: se clava al final de la ida (projectile.js: plant/onPlant/onUproot)
    }
  }

  /** Cadena: golpea a un enemigo y salta a los siguientes más cercanos (cada salto, algo menos). */
  function chain(pl, m) {
    if (m.carry && X.psyChain) { X.psyChain(pl, m); return; }                    // Psicochoque: la cadena pasa la Confusión
    const { col, vis } = castLook(pl, m);
    let cur = G.Settings.get('aim') === 'manual'
      ? alongAim(pl, reach(m, pl))
      : (pl.target && !pl.target.dead && pl.target.hurt ? pl.target : G.Projectiles.nearest(allFoes(pl), pl.x, pl.y, reach(m, pl)));
    if (!cur) return;
    let fx = pl.x, fy = pl.y - G.LIFT, k = 1;
    const done = new Set();
    const n = Math.max(1, m.count | 0);
    const jumpR = rad(pl, m);
    const foeLift = e => e.y - (e.bodyH || 0) * 0.5;
    let linkFrom = pl;
    if (m.id === 'hex') { hexSpread(pl, m, cur, n, jumpR, col); return; }
    for (let i = 0; i < n && cur; i++) {
      done.add(cur.id);
      const target = cur;
      const tx = target.x, ty = foeLift(target);
      const fromPl = i === 0;
      const src = fromPl ? pl : linkFrom;
      if (m.id === 'thunderbolt') {
        G.FX.arcBolt(fx, fy, tx, ty, {
          seed: ((target.id || 1) * 13 + i * 7) | 0, spread: 0.72, life: 0.32, pal: vis.pal,
          track: () => {
            let x0, y0;
            if (fromPl) {
              if (!pl || pl.dead) return null;
              x0 = pl.x; y0 = pl.y - G.LIFT;
            } else if (!src || src.dead) {
              x0 = fx; y0 = fy;
            } else {
              x0 = src.x; y0 = foeLift(src);
            }
            let x1, y1;
            if (target.dead) { x1 = tx; y1 = ty; }
            else { x1 = target.x; y1 = foeLift(target); }
            return { x0, y0, x1, y1 };
          }
        });
      } else {
        G.FX.beam(fx, fy, Math.atan2(ty - fy, tx - fx), Math.hypot(tx - fx, ty - fy), 10, col, vis);
      }
      if (!ghost) {
        // Infortunio: más daño a quien ya sufre un estado.
        const dotted = (G.TypeStatus && G.TypeStatus.hasDot(cur)) || cur.slow > 0 || cur.burn > 0 || cur.poison > 0;
        const hex = m.hex && dotted ? m.hex : 1;
        hit(pl, cur, m.dmg * pl.atkFor(m) * k * hex, col, tx - fx, ty - fy, 0, m);
      }
      k *= 0.85;
      fx = tx; fy = ty;
      linkFrom = target;
      let best = null, bd = jumpR * jumpR;
      for (const e of foes(pl,cur.x, cur.y, jumpR)) {
        if (done.has(e.id)) continue;
        const d = G.U.dist2(cur.x, cur.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      cur = best;
    }
    if (!ghost) G.Camera.kick(0.05);
  }

  /** Infortunio: chama fantasma que brota sob o alvo e vai passando aos vizinhos, um após outro. */
  function hexSpread(pl, m, first, n, jumpR, col) {
    const done = new Set();
    let cur = first, prev = null, k = 1;
    for (let i = 0; i < n && cur; i++) {
      done.add(cur.id);
      pending.push({ t: i * 0.24, ghost, owner: pl, m, kind: 'hex', target: cur, from: prev ? { x: prev.x, y: prev.y } : null,
                     k, col, x: cur.x, y: cur.y });
      prev = cur; k *= 0.85;
      let best = null, bd = jumpR * jumpR;
      for (const e of foes(pl, cur.x, cur.y, jumpR)) {
        if (done.has(e.id)) continue;
        const d = G.U.dist2(cur.x, cur.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      cur = best;
    }
    if (!ghost) G.Camera.kick(0.05);
  }

  function hexStrike(item) {
    const pl = item.owner, m = item.m, e = item.target;
    if (!pl || pl.dead || !m) return;
    const x = e && !e.dead ? e.x : item.x, y = e && !e.dead ? e.y : item.y;
    if (item.from) G.FX.hexSpread(item.from.x, item.from.y, x, y, 0);
    G.FX.hexFlame(x, y, (e && e.r) || 12, item.from ? 0.12 : 0);
    if (item.ghost || !e || e.dead) return;
    const dotted = (G.TypeStatus && G.TypeStatus.hasDot(e)) || e.slow > 0 || e.burn > 0 || e.poison > 0 || e.hexCurse > 0;
    hit(pl, e, m.dmg * pl.atkFor(m) * item.k * (m.hex && dotted ? m.hex : 1), item.col, 0, -1, 0, m);
    if (m.curse > 0 && !e.dead) addCurse(pl, m, e, item.col);
  }

  // ---- Infortunio evolucionado: maldición que arde 4 s (daño completo por tick, hasta 4 acumulaciones) ----
  let curses = [];
  const CURSE_MAX = 4, CURSE_TICK = 1;
  function addCurse(pl, m, e, col) {
    const mine = curses.filter(c => c.e === e && c.owner === pl && c.m === m);
    if (mine.length >= CURSE_MAX) curses.splice(curses.indexOf(mine[0]), 1);   // al tope: renueva la más vieja
    curses.push({ e, id: e.id, owner: pl, m, col, t: 0, life: m.curse, tick: CURSE_TICK });
    syncCurse(e);
  }
  function syncCurse(e) { e.hexCurse = curses.reduce((n, c) => n + (c.e === e ? 1 : 0), 0); }
  function updateCurses(dt) {
    if (!curses.length) return;
    const touched = new Set();
    for (let i = curses.length - 1; i >= 0; i--) {
      const c = curses[i], e = c.e;
      if (!e || e.dead || e.id !== c.id || !c.owner || c.owner.dead || c.t >= c.life) {
        curses.splice(i, 1); if (e) touched.add(e); continue;
      }
      c.t += dt; c.tick -= dt;
      if (c.tick > 0) continue;
      c.tick += CURSE_TICK;
      try {
        G.FX.burst(e.x, e.y - (e.bodyH || 20) * 0.5, c.col, 5, 90);
        hit(c.owner, e, c.m.dmg * c.owner.atkFor(c.m), c.col, 0, -1, 0, c.m);
      } catch (err) { console.error('[Combat] curse', err); }
      if (e.dead) touched.add(e);
    }
    for (const e of touched) syncCurse(e);
  }
  function drawCurses(ctx, sk) {
    if (!curses.length) return;
    const seen = new Set();
    const now = performance.now() / 1000;
    for (const c of curses) {
      const e = c.e;
      if (seen.has(e) || e.dead || !G.Camera.sees(e.x, e.y, 50)) continue;
      seen.add(e);
      G.VFX.drawCurseFlame(ctx, e.x, e.y, e.r || 12, now, e.hexCurse, sk);
    }
  }

  /** Minas: se quedan en el suelo y estallan cuando un enemigo las pisa. */
  function mines(pl, m) {
    if (m.carpet && X.spikeThrow) { X.spikeThrow(pl, m); return; }     // Púas Tóxicas: tapete que se queda
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1);
    const spike = m.lastroR && X.spikeRadius ? X.spikeRadius(pl, m) : 1;   // Púas de Acero: el lastro agranda el estallido
    for (let i = 0; i < n; i++) {
      const ahead = m.ahead && X.spikeAhead ? X.spikeAhead(pl, m, i, n) : null;      // Púas: caen delante de la mira, en abanico
      const a = Math.random() * 6.2832, d = n === 1 ? 0 : G.U.rand(18, 46);
      fields.push({ kind: 'mine', owner: pl, ghost, m, col, vis, x: ahead ? ahead.x : pl.x + Math.cos(a) * d, y: ahead ? ahead.y : pl.y + Math.sin(a) * d * 0.8,
                    t: 0, arm: 0.35, life: m.dur || 7, r: rad(pl, m) * spike,
                    dmg: m.dmg * pl.atkFor(m) * (pl.synMineDmg || 1) });
    }
    // Como mucho unas pocas por jugador: las más viejas se van.
    const mine = fields.filter(f => f.kind === 'mine' && f.owner === pl);
    for (const f of mine.slice(0, Math.max(0, mine.length - (4 + n * 2)))) f.gone = true;
  }

  /** Meteoros: caen del cielo sobre enemigos cercanos (la sombra avisa dónde). */
  function meteors(pl, m) {
    if (m.hpScale && X.eruption) { X.eruption(pl, m); return; }               // Erupción: rocas según tu vida
    if (m.dense && X.dracoMeteor) { X.dracoMeteor(pl, m); return; }           // Cometa Draco: cae en el grupo más denso
    if (m.line && X.arrowRain) { X.arrowRain(pl, m); return; }                 // Mil Flechas: una fila de estacas delante
    if (m.future && X.futureSight) { X.futureSight(pl, m); return; }           // Premonición: marca y golpe adelantado
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1), R = rad(pl, m);
    if (G.Settings.get('aim') === 'manual') {
      const dist = 160;
      for (let i = 0; i < n; i++) {
        const a = pl.aim + G.U.rand(-0.18, 0.18), d = dist + G.U.rand(-24, 36);
        fields.push({ kind: 'meteor', owner: pl, ghost, m, col, vis,
                      x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d,
                      t: -i * 0.09, fall: (m.fall || 0.5) * (pl.meteorAdd ? 0.8 : 1), r: R, dmg: m.dmg * pl.atkFor(m) });
      }
      return;
    }
    const near = foes(pl,pl.x, pl.y, reach(m, pl)).filter(e => !e.dead);
    const fall = (m.fall || 0.5) * (pl.meteorAdd ? 0.8 : 1);       // Lluvia extra: caen un 20 % más rápido
    if (m.aimed) {
      // Fuerza Lunar: cae sobre el objetivo actual; las lunas extra, sobre los siguientes más cercanos.
      const tg = spotFor(pl, m);
      near.sort((a, b) => G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y));
      const order = tg ? [tg].concat(near.filter(e => e !== tg)) : near;
      for (let i = 0; i < n; i++) {
        const e = order[i];
        const x = e ? e.x : pl.x + Math.cos(pl.aim) * 120, y = e ? e.y : pl.y + Math.sin(pl.aim) * 100;
        fields.push({ kind: 'meteor', owner: pl, ghost, m, col, vis, x, y, t: -i * 0.15, fall, r: R, dmg: m.dmg * pl.atkFor(m) });
      }
      return;
    }
    if (m.magnetSeek && X.magnetOrder) X.magnetOrder(pl, near);       // Puño Meteoro: primero el más imantado
    else G.U.shuffle ? G.U.shuffle(near) : near.sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) {
      const e = near[i];
      const x = e ? e.x + G.U.rand(-8, 8) : pl.x + G.U.rand(-140, 140);
      const y = e ? e.y + G.U.rand(-6, 6) : pl.y + G.U.rand(-110, 110);
      fields.push({ kind: 'meteor', owner: pl, ghost, m, col, vis, x, y, t: -i * 0.09, fall, r: R, dmg: m.dmg * pl.atkFor(m) });
    }
  }

  /** Torreta: deja algo en el suelo que dispara solo un rato. */
  function turret(pl, m) {
    if (m.id === 'last-respects') { summonGhostlings(pl, m); return; }
    if (m.decoy && X.substitute) { X.substitute(pl, m); return; }               // Sustituto: boneco isca
    const { col, vis } = castLook(pl, m);
    const a = pl.aim + Math.PI + G.U.rand(-0.6, 0.6);
    fields.push({ kind: 'turret', owner: pl, ghost, m, col, vis, x: pl.x + Math.cos(a) * 26, y: pl.y + Math.sin(a) * 20,
                  t: 0, life: m.dur || 6, shotT: 0.3, dmg: m.dmg * pl.atkFor(m) });
    const mine = fields.filter(f => f.kind === 'turret' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - shots(pl, m, 1)))) f.gone = true;
    G.FX.ring(pl.x, pl.y, 4, 30, col, 0.3, 2);
  }

  /** Embestida: cruzas como un rayo hacia el enemigo y golpeas a todo lo del camino. */
  function dash(pl, m) {
    if (m.id === 'spectral-thief') { thiefDash(pl, m); return; }
    if (m.id === 'trailblaze') { X.trailblaze(pl, m); return; }
    if (m.burrow && X.dig) { X.dig(pl, m); return; }                          // Excavar: te hundes y sales entre los enemigos
    if (m.blink && X.blink) { X.blink(pl, m); return; }                        // Teletransporte: salto con eco
    if ((m.sureCrit || m.redash || m.windup) && X.flyDash) { X.flyDash(pl, m); return; }   // Golpe Aéreo, Pájaro Osado
    const { col, vis } = castLook(pl, m);
    if (m.nitro && (pl.nitroN | 0) >= m.nitro && vis.pal === 'fire') vis.pal = 'blueflame';   // Nitro lleno: rastro azul
    const ca = Math.cos(pl.aim), sa = Math.sin(pl.aim);
    const sx = pl.x, sy = pl.y;
    let len = 0;
    const maxLen = rad(pl, m);
    for (let d = 8; d <= maxLen; d += 8) {
      if (!G.World.isFree(sx + ca * d, sy + sa * d, pl.r * 0.8, true)) break;
      len = d;
    }
    // Estela: varias copias del golpe a lo largo del recorrido.
    for (let d = 0; d <= len; d += 22) G.FX.sp(vis.proj || 'streak', vis.pal, sx + ca * d, sy + sa * d - G.LIFT * 0.6, { life: 0.22, angle: pl.aim });
    if (m.marcha && X.ironHeadFx) X.ironHeadFx(sx, sy, sx + ca * len, sy + sa * len, false);
    G.FX.slash(sx + ca * len, sy + sa * len - G.LIFT * 0.5, pl.aim, 34, 2.2, col, vis);
    if (m.bash && X.ironBash) pending.push({ t: 0.16, ghost, owner: pl, m, kind: 'x', fn: 'ironBash', sx, sy, ca, sa, len, col, vis, w: wid(pl, m) || 34 });
    if (ghost) return;
    pl.x = sx + ca * len; pl.y = sy + sa * len;
    G.World.collide(pl);
    pl.invuln = Math.max(pl.invuln || 0, 0.3);
    const w = wid(pl, m) || 34;
    const mx = sx + ca * len / 2, my = sy + sa * len / 2;
    const struck = m.bowl || m.hitRun ? [] : null;       // Choque Anímico: enemigos cruzados, en orden
    const nit = m.nitro && X.nitroMul ? X.nitroMul(pl, m) : 1;               // Nitrocarga: +8 % de daño por Nitro
    const head = m.marcha && X.headMul ? X.headMul(pl, m) : 1;               // Cabeza de Hierro: marcha sube, lastro baja
    let crossed = 0;
    for (const e of foes(pl,mx, my, len / 2 + w)) {
      if (segDist2(sx, sy, pl.x, pl.y, e.x, e.y) <= (w / 2 + e.r) ** 2) {
        const was = m.combust && X.isBurning ? X.isBurning(e) : false;       // Nitrocarga evolucionada: Combustión en el quemado
        hit(pl, e, m.dmg * pl.atkFor(m) * (pl.synDash ? 1.2 : 1) * nit * head, col, ca, sa, struck ? 30 : m.knock || 0, m);
        if (was && !e.dead) X.combust(pl, e, m.combust);
        if (struck) struck.push(e);
        crossed++;
      }
    }
    if (m.nitro && X.nitro) X.nitro(pl, m, crossed);
    if (m.extreme && X.extreme) X.extreme(pl, m, sx, sy);                              // Ataque Rápido evolucionado: +25 % de velocidad 1,5 s
    if (struck && X.spiritBreak) X.spiritBreak(pl, m, sx, sy, ca, sa, struck, col, vis);
    for (const p of G.World.propsInCircle(mx, my, len / 2 + w)) {
      if (segDist2(sx, sy, pl.x, pl.y, p.x, p.y) <= (w / 2 + p.r) ** 2) G.World.damageProp(p, m.dmg * pl.atkFor(m) * head, col);
    }
    G.Camera.kick(0.12);
  }

  /** Rastro: vas dejando charcos que dañan a lo que pasa por encima. */
  function trailPatch(pl, m) {
    const { col, vis } = castLook(pl, m);
    const pm = trailPatchMetrics(pl, m, vis);
    const heat = m.rolling && X.rollHeat ? X.rollHeat(pl, m) : 0;            // Rueda Fuego: embalo de carrera
    // Parado no deja uno nuevo encima del anterior (sólo de vez en cuando).
    const last = pl.lastPatch;
    if (last && G.U.dist2(last.x, last.y, pl.x, pl.y) < (pm.patchR * 0.9) ** 2 && last.t < 1) return;
    const f = { kind: 'patch', owner: pl, ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, life: m.dur || 3, r: pm.patchR,
                vfxScale: pm.scale, tick: 0, dmg: m.dmg * pl.atkFor(m) };
    if (m.rolling && X.rollPatch) X.rollPatch(pl, m, f, heat);
    fields.push(f);
    if (m.loopBurst && X.rollLoop) X.rollLoop(pl, m, f);                     // Rueda Fuego evolucionada: el círculo cerrado estalla
    pl.lastPatch = f;
    const mine = fields.filter(o => o.kind === 'patch' && o.owner === pl && !o.gone);
    // 18 charcos por jugador; Veneno (Tóxico + charco de Bomba Lodo + foso de Onda Tóxica) tiene un límite mayor.
    for (const o of mine.slice(0, Math.max(0, mine.length - (m.type === 'poison' ? (X.PATCH_CAP || 18) : 18)))) o.gone = true;
  }

  const JET_FLAME_SCALE = 3.41;
  const JET_PAD = 10;

  /** Orbes (Fire Spin / firearc): radio de órbita, hitbox y escala del sprite alineados. */
  function orbMetrics(pl, m, vis) {
    const shape = vis && vis.proj;
    const def = m.def || (G.Moves && G.Moves.BY_ID[m.id]);
    const orad = rad(pl, m);
    if (shape === 'firearc') {
      const S = G.VFX.SHAPES.firearc;
      const PX = G.Sprites.PX;
      const defR = (def && def.radius) || 62;
      const s0 = (def && def.size) || 9;
      const moveR = m.radius != null ? m.radius : defR;
      const moveS = m.size != null ? m.size : s0;
      const scale = 1.05 * Math.sqrt(moveS / s0) * radMul(pl);
      const hitR = Math.max(6, Math.max(S.w, S.h) * PX * scale * 0.36);
      return { orad: moveR, hitR, scale };
    }
    return { orad, hitR: sz(pl, m), scale: null };
  }

  /** Charcos (Flame Wheel / groundfire): radio de daño y escala del sprite. */
  function trailPatchMetrics(pl, m, vis) {
    const patchR = rad(pl, m);
    const shape = (vis && (vis.proj || vis.aura)) || 'groundfire';
    if (shape === 'groundfire') {
      const S = G.VFX.SHAPES.groundfire;
      const PX = G.Sprites.PX;
      const scale = (patchR * 2 * 0.82) / (S.w * PX);
      return { patchR, scale };
    }
    return { patchR, scale: null };
  }

  /** Alcance, grosor y escala del chorro: radius/width del movimiento + radiusMul (Extensión). */
  function jetMetrics(pl, m, vis) {
    const shape = (vis && (vis.beam || vis.proj)) || 'flamejet';
    const S = G.VFX.SHAPES[shape] || G.VFX.SHAPES.flamejet;
    const PX = G.Sprites.PX;
    const def = m.def || (G.Moves && G.Moves.BY_ID[m.id]);
    const r0 = (def && def.radius) || 118;
    const w0 = (def && def.width) || 22;
    const reachMul = ((m.radius != null ? m.radius : r0) / r0) * radMul(pl);
    const thickMul = ((m.width != null ? m.width : w0) / w0) * radMul(pl);
    const scale = JET_FLAME_SCALE * Math.sqrt(reachMul * thickMul);
    const pad = JET_PAD;
    const len = pad + S.w * PX * scale * 0.92;
    const width = wid(pl, m) || (S.h * PX * scale * 0.52);
    return { len, width, scale };
  }

  /** Ponta da frente do corpo (chifre / chispas). */
  function hornMouth(pl) {
    const ca = Math.cos(pl.aim), sa = Math.sin(pl.aim);
    const lead = (pl.r || 12) + 10;
    return {
      x: pl.x + ca * lead,
      y: pl.y + sa * lead,
      bx: pl.x + ca * lead,
      by: pl.y - G.LIFT + sa * lead
    };
  }

  function inHornStrike(mx, my, ex, ey, er, aim, len, baseHalf) {
    const ca = Math.cos(aim), sa = Math.sin(aim);
    const dx = ex - mx, dy = ey - my;
    const along = dx * ca + dy * sa;
    const pad = er || 8;
    if (along < -pad * 0.6 || along > len + pad) return false;
    const t = len > 0 ? Math.max(0, Math.min(1, along / len)) : 0;
    const half = baseHalf * (1 - t * 0.38) + pad;
    return Math.abs(-dx * sa + dy * ca) <= half;
  }

  function megahornMelee(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m);
    const hornReach = G.VFX.megahornHornReach ? G.VFX.megahornHornReach(R) : R * 1.05;
    const met = G.VFX.hornMetrics ? G.VFX.hornMetrics(hornReach) : { len: hornReach * 1.75, baseHalf: 22 };
    const mouth = hornMouth(pl);
    if (G.FX.horn) G.FX.horn(mouth.bx, mouth.by, pl.aim, hornReach);
    if (ghost) return;

    const mx = mouth.x, my = mouth.y;
    for (const e of allFoes(pl)) {
      if (!inHornStrike(mx, my, e.x, e.y, e.r, pl.aim, met.len, met.baseHalf)) continue;
      hit(pl, e, m.dmg * pl.atkFor(m), col, e.x - pl.x, e.y - pl.y, m.knock || 0, m);
    }
    for (const p of G.World.propsInCircle(mx, my, met.len + 16)) {
      if (inHornStrike(mx, my, p.x, p.y, 6, pl.aim, met.len, met.baseHalf)) {
        G.World.damageProp(p, m.dmg * pl.atkFor(m), col);
      }
    }
  }

  /** Boca del chorro: delante del Pokémon (misma referencia que disparos y chispas). */
  function jetMouth(pl, aim) {
    const a = aim != null ? aim : pl.aim;
    const ca = Math.cos(a), sa = Math.sin(a);
    const lead = (pl.r || 12) + 14;
    return {
      x: pl.x + ca * lead,
      y: pl.y + sa * lead * 0.85,
      bx: pl.x + ca * lead,
      by: pl.y - G.LIFT + sa * lead
    };
  }

  /** Chorro sostenido en la mira (lanza llamas): daño por tick mientras dura `dur`. */
  function jetStrike(pl, f) {
    if (f.ghost) return;
    const m = f.m, col = f.col;
    const ca = Math.cos(f.aim), sa = Math.sin(f.aim);
    const mouth = jetMouth(pl, f.aim);
    let len = f.len;
    for (let d = 8; d < len; d += 8) {
      if (G.World.isWall(mouth.x + ca * d, mouth.y + sa * d)) { len = d; break; }
    }
    f.lenNow = len;
    const mx = mouth.x + ca * len / 2, my = mouth.y + sa * len / 2;
    const onBeam = (x, y, r) => {
      const px = x - mouth.x, py = y - mouth.y;
      const along = px * ca + py * sa;
      if (along < -2 || along > len + r) return false;
      return Math.abs(-px * sa + py * ca) <= f.w / 2 + r;
    };
    const dmg = f.dmg;
    if (m.ramp && X.drillStrike) X.drillStrike(pl, f, len, mouth, ca, sa, onBeam, mx, my);       // Taladro: sólo los primeros del haz, el daño sube por tic
    else for (const e of foes(pl, mx, my, len / 2 + f.w)) {
      if (!onBeam(e.x, e.y, e.r)) continue;
      hit(pl, e, m.heat && X.jetHeat ? X.jetHeat(f, e, dmg) : dmg, col, ca, sa, m.knock || 0, m);      // Lanzallamas: «Calor»
    }
    for (const p of G.World.propsInCircle(mx, my, len / 2 + f.w)) {
      if (onBeam(p.x, p.y, p.r)) G.World.damageProp(p, dmg, col);
    }
  }

  function jet(pl, m) {
    const { col, vis } = castLook(pl, m);
    const jm = jetMetrics(pl, m, vis);
    const dur = m.dur || 0.45;
    let f = fields.find(o => o.kind === 'jet' && o.owner === pl && o.m.id === m.id);
    if (!f) {
      f = { kind: 'jet', owner: pl, ghost, m, col, vis, x: pl.x, y: pl.y, aim: pl.aim,
            t: 0, life: dur, tick: 0, tickEvery: m.rate || 0.085, len: jm.len, w: jm.width, scale: jm.scale,
            dmg: m.dmg * pl.atkFor(m), lenNow: jm.len, visT: 0 };
      if (m.ramp) { f.ramp = new Map(); f.endFn = 'drillEnd'; }                    // Taladro: tabla de rampa por enemigo; al acabar, el remate
      fields.push(f);
    } else {
      f.t = 0;
      f.life = dur;
      f.aim = pl.aim;
      f.len = jm.len;
      f.w = jm.width;
      f.scale = jm.scale;
      f.dmg = m.dmg * pl.atkFor(m);
      f.ghost = ghost;
      f.visT = 0;
      f.m = m;
      if (f.ramp) f.ramp.clear();
    }
    const mouth = jetMouth(pl, f.aim);
    const shape = vis.beam || vis.proj || 'flamejet';
    G.FX.beam(mouth.bx, mouth.by, f.aim, f.len, f.w, col, {
      pal: vis.pal, beam: shape, life: dur, shapeScale: f.scale, sustain: true,
      heat: m.heat ? () => f.heatPeak || 0 : undefined, blue: m.heatMax > 2,      // Lanzallamas: color por el «Calor»
      startPad: JET_PAD, shapeSingle: true, beamBody: false, noImpact: true,
      track: () => {
        const p = f.owner;
        if (!p || f.t >= f.life) return null;
        const jm2 = jetMetrics(p, f.m, f.vis);
        f.len = jm2.len;
        f.w = jm2.width;
        f.scale = jm2.scale;
        const m0 = jetMouth(p, f.aim);
        return { x: m0.bx, y: m0.by, angle: f.aim, len: f.len, width: f.w, shapeScale: f.scale };
      }
    });
    if (!ghost) {
      jetStrike(pl, f);
      G.Camera.kick(0.04);
    }
  }

  function foeDown(e) { return !e || e.dead || e.eliminated || (e.hp != null && e.hp <= 0); }

  function turnToward(from, to, maxStep) {
    const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    if (Math.abs(d) <= maxStep) return to;
    return from + Math.sign(d) * maxStep;
  }

  /** Enemigo vivo más cercano, dentro del largo del láser. */
  function nearestSweep(pl, len) {
    let best = null, bd = Infinity;
    for (const e of foes(pl, pl.x, pl.y, len)) {
      if (foeDown(e)) continue;
      const d = G.U.dist(pl.x, pl.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function sweepField(pl, m) {
    return fields.find(o => o.kind === 'sweep' && o.owner === pl && o.m && o.m.id === m.id && !o.gone && o.t < o.life);
  }

  /** Fracción que le queda al láser (0 si no hay ninguno). */
  function sweepLeft(pl, m) {
    const f = sweepField(pl, m);
    if (!f || !(f.life > 0)) return 0;
    return G.U.clamp(1 - f.t / f.life, 0, 1);
  }

  /** Boca del láser: el daño va a ras de suelo y el dibujo, a la altura del pecho. */
  function sweepOrigin(pl, aim) {
    const a = aim || 0;
    const ca = Math.cos(a), sa = Math.sin(a);
    const lead = Math.max(6, (pl.r || 12) * 0.4);
    const x = pl.x + ca * lead;
    const y = pl.y + sa * lead;
    return { x, y, bx: x, by: y - G.LIFT * 0.55 };
  }

  /** El láser no se corta en el enemigo: llega hasta `range`, o a una pared. */
  function sweepCut(pl, f) {
    const o = sweepOrigin(pl, f.aim);
    const ca = Math.cos(f.aim), sa = Math.sin(f.aim);
    let len = f.len;
    for (let d = 8; d < len; d += 8) {
      if (G.World.isWall(o.x + ca * d, o.y + sa * d)) { len = d; break; }
    }
    f.lenNow = len;
    return { o, ca, sa, len };
  }

  function sweepStrike(pl, f) {
    const cut = sweepCut(pl, f);
    if (f.ghost) return;
    const m = f.m;
    const { o, ca, sa, len } = cut;
    const mx = o.x + ca * len / 2, my = o.y + sa * len / 2;
    const onBeam = (x, y, r) => {
      const px = x - o.x, py = y - o.y;
      const along = px * ca + py * sa;
      if (along < -r || along > len + r) return false;
      return Math.abs(px * -sa + py * ca) <= f.w / 2 + r;
    };
    for (const e of foes(pl, mx, my, len / 2 + f.w)) {
      if (foeDown(e) || !onBeam(e.x, e.y, e.r || 12)) continue;
      hit(pl, e, f.dmg, f.col, ca, sa, m.knock || 0, m);
    }
    for (const p of G.World.propsInCircle(mx, my, len / 2 + f.w)) {
      if (onBeam(p.x, p.y, p.r || 8)) G.World.damageProp(p, f.dmg, f.col);
    }
  }

  /** Láser que se clava en el más cercano y gira al siguiente si ese cae. */
  function sweep(pl, m) {
    const { col, vis } = castLook(pl, m);
    const len = m.range || 300;
    const target = nearestSweep(pl, len + 24);
    const aim = target ? Math.atan2(target.y - pl.y, target.x - pl.x) : pl.aim;
    const dur = m.dur || 1.4;
    const f = {
      kind: 'sweep', owner: pl, ghost, m, col, vis,
      x: pl.x, y: pl.y, aim, target,
      t: 0, life: dur, tick: m.rate || 0.12, tickEvery: m.rate || 0.12,
      len, w: wid(pl, m), dmg: m.dmg * pl.atkFor(m), visT: 0, lenNow: len
    };
    fields.push(f);
    if (!ghost) {
      sweepStrike(pl, f);
      G.Camera.kick(0.035);
    }
  }

  /** Abanico corto: muchos disparos rápidos que no llegan lejos (aliento, chorro...). */
  function cone(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 2), arc = m.arc || 0.9;
    for (let i = 0; i < n; i++) {
      const a = pl.aim + (i / (n - 1) - 0.5) * arc + G.U.rand(-0.05, 0.05);
      const sp = shotSpd(pl, m.speed) * G.U.rand(0.85, 1.1);
      G.Projectiles.spawn(Object.assign({
        x: pl.x + Math.cos(a) * 4, y: pl.y + Math.sin(a) * 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        dmg: m.dmg * pl.atkFor(m), r: sz(pl, m), life: m.life * G.U.rand(0.85, 1.05), pierce: pierceOf(m), color: col,
        hits: new Set(), vis, ghost, owner: pl,
        onExpire: m.curtain && X.dragonEmber ? p => X.dragonEmber(pl, m, p, col, vis) : null      // Dragoaliento evolucionado: la bocanada que llega al final se queda
      }, payload(m)));
    }
    G.FX.spark(pl.x + Math.cos(pl.aim) * pl.r, pl.y - G.LIFT + Math.sin(pl.aim) * pl.r, col, Math.cos(pl.aim), Math.sin(pl.aim), 5);
  }


  const QSTEP = 34;

  function spotFor(pl, m) {
    const t = pl.target;
    if (t && !t.dead && t.hurt && G.U.dist(pl.x, pl.y, t.x, t.y) <= reach(m, pl)) return t;
    return G.Projectiles.nearest(G.EnemyMgr.all(), pl.x, pl.y, reach(m, pl));
  }

  function chargeUp(pl, m) {
    for (const f of fields) if (f.kind === 'charge' && f.owner === pl && f.m === m) return;
    const { col, vis } = castLook(pl, m), at = m.charge || 0.75;
    fields.push({ kind: 'charge', owner: pl, ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, at });
    G.FX.ring(pl.x, pl.y - G.LIFT * 0.5, pl.r * 3.2, pl.r * 0.8, col, at, 2);
    if (m.id === 'solar-beam') G.FX.sunCharge(pl, at);
    else if (m.combust && G.FX.overheatCharge) G.FX.overheatCharge(pl, at, vis.pal);   // Sofoco
    else if (m.bestLine && G.FX.hyperCharge) G.FX.hyperCharge(pl, at, pl.aim);          // Hiperrayo: partículas sugadas
  }

  function spin(pl, m) {
    const { col, vis } = castLook(pl, m);
    if (m.spinSpd && X.rapidSpin) X.rapidSpin(pl, m, ghost);                 // Giro Rápido: te suelta de las trampas y corres más
    if (m.crescendo && fields.some(f => f.kind === 'spin' && f.owner === pl && f.m === m && !f.gone)) return;      // Enfado: una furia a la vez
    fields.push({ kind: 'spin', owner: pl, ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, n: Math.max(1, m.count | 0), tot: Math.max(1, m.count | 0), next: 0, a: pl.aim });
  }

  function quake(pl, m) {
    if (m.magnitude && X.magnitude) { X.magnitude(pl, m); return; }            // Magnitud: sorteo 4–10
    const { col, vis } = castLook(pl, m);
    fields.push({ kind: 'quake', owner: pl, ghost, m, col, vis, x: pl.x, y: pl.y, t: 0, ca: Math.cos(pl.aim), sa: Math.sin(pl.aim),
                  i: 0, n: Math.max(1, m.count | 0), next: 0, dmg: m.dmg * pl.atkFor(m) });
    if (!ghost) G.Camera.kick(0.1);
  }

  function vortex(pl, m) {
    if (m.rift && X.spaceRift) { X.spaceRift(pl, m); return; }                 // Corte Vacío: grieta que atrae hacia una línea
    if (m.zone && X.sandField) { X.sandField(pl, m); return; }                 // Zona Arena: terreno en el grupo más denso
    if (m.mindZone && X.mindZone) { X.mindZone(pl, m); return; }               // Espacio Raro: zona que frena y retiene la Confusión
    if (m.collapse && X.sandTomb) { X.sandTomb(pl, m); return; }               // Arenas Movedizas: pozo que se desploma
    const { col, vis } = castLook(pl, m), tg = spotFor(pl, m);
    const x = tg ? tg.x : pl.x + Math.cos(pl.aim) * 120, y = tg ? tg.y : pl.y + Math.sin(pl.aim) * 100;
    const R = rad(pl, m);
    // Remolino extra (syn_vortex): +1 remolino por mejora sobre el 2.º (3.º...) enemigo más cercano y atraen un 20 % más.
    const add = pl.vortexAdd | 0;
    const pull = (m.pull || 140) * (add ? 1 + 0.2 * add : 1);
    const spots = [{ x, y }];
    if (add && tg) {
      const near = G.EnemyMgr.queryCircle(pl.x, pl.y, reach(m, pl)).filter(e => e !== tg && !e.dead)
        .sort((a, b) => G.U.dist2(a.x, a.y, pl.x, pl.y) - G.U.dist2(b.x, b.y, pl.x, pl.y));
      for (let k = 0; k < add && k < near.length; k++) spots.push({ x: near[k].x, y: near[k].y });
    }
    for (const s of spots) {
      fields.push({ kind: 'vortex', owner: pl, ghost, m, col, vis, x: s.x, y: s.y, t: 0, life: m.dur || 2.6, r: R,
                    tick: 0.15, dmg: m.dmg * pl.atkFor(m), pull });
      G.FX.ring(s.x, s.y, R, 6, col, 0.4, 3);
    }
    const mine = fields.filter(f => f.kind === 'vortex' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - (2 + add)))) f.gone = true;
  }

  function shove(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m);
    if (m.echo && X.voiceEcho) { X.voiceEcho(pl, m, R, col, vis); return; }          // Voz Cautivadora: anillos seguidos
    if (m.equalize && X.mindWaveFx && X.mindWaveFx(pl, m, R, col, vis)) { /* Paranormal: onda mental propia */ }
    else {
      G.FX.ring(pl.x, pl.y, pl.r, R, col, 0.35, 4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832;
        G.FX.sp(vis.proj, vis.pal, pl.x + Math.cos(a) * pl.r, pl.y + Math.sin(a) * pl.r * 0.8 - G.LIFT * 0.5,
                { vx: Math.cos(a) * R * 3, vy: Math.sin(a) * R * 2.4, life: 0.3, angle: a });
      }
    }
    if ((m.deflect || m.windWall) && X.whirlwind) X.whirlwind(pl, m, R, col, vis);   // Remolino: apaga tiros, muro de viento
    if (ghost) return;
    G.Camera.kick(0.1);
    const struck = m.equalize ? [] : null;
    for (const e of foes(pl, pl.x, pl.y, R)) { hit(pl, e, m.dmg * pl.atkFor(m), col, e.x - pl.x, e.y - pl.y, m.knock || 300, m); if (struck) struck.push(e); }
    for (const pr of G.World.propsInCircle(pl.x, pl.y, R)) G.World.damageProp(pr, m.dmg * pl.atkFor(m), col);
    if (struck && X.mindWave) X.mindWave(pl, m, struck, R, col);                 // Paranormal: iguala la Confusión; evolucionado, el pulso vuelve
  }

  /** Onda Trueno: abanico de rayos desde el Pokémon. Daño y parálisis, los de antes. */
  const WAVE_ARC = 0.72;
  function waveReachAt(R, off) {
    const half = WAVE_ARC / 2;
    const u = half > 0 ? Math.min(1, off / half) : 0;
    return R * (0.62 + 0.38 * Math.cos(u * Math.PI / 2));
  }
  function inWave(px, py, x, y, aim, R, body) {
    const dx = x - px, dy = y - py;
    const dist = Math.hypot(dx, dy);
    if (dist > R + body) return false;
    const a = Math.atan2(dy, dx);
    const off = Math.abs(((a - aim + Math.PI * 3) % 6.2832) - Math.PI);
    if (off > WAVE_ARC / 2) return false;
    return dist <= waveReachAt(R, off) + body;
  }
  function thunderWave(pl, m) {
    const { col, vis } = castLook(pl, m);
    const R = rad(pl, m);
    const ox = pl.x, oy = pl.y - G.LIFT * 0.5;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const len = R * (0.62 + 0.38 * Math.sin(t * Math.PI));
      G.FX.arcBolt(ox, oy, ox, oy, {
        seed: i * 17 + 5, spread: 0.55, life: 0.32, pal: vis.pal,
        track: () => {
          if (!pl || pl.dead) return null;
          const bx = pl.x, by = pl.y - G.LIFT * 0.5;
          const ang = pl.aim - WAVE_ARC / 2 + t * WAVE_ARC;
          return {
            x0: bx, y0: by,
            x1: bx + Math.cos(ang) * len,
            y1: by + Math.sin(ang) * len
          };
        }
      });
    }
    if (ghost) return;
    const dmg = m.dmg * pl.atkFor(m);
    for (const e of foes(pl, pl.x, pl.y, R)) {
      if (!inWave(pl.x, pl.y, e.x, e.y, pl.aim, R, e.r || 0)) continue;
      hit(pl, e, dmg, col, e.x - pl.x, e.y - pl.y, 0, m);
      if (!e.dead && e.applyStun) e.applyStun((m.stun || 1) * (e.boss || e.judge ? 0.35 : 1));
    }
    for (const pr of G.World.propsInCircle(pl.x, pl.y, R)) {
      if (!inWave(pl.x, pl.y, pr.x, pr.y, pl.aim, R, pr.r || 0)) continue;
      G.World.damageProp(pr, dmg, col);
    }
  }

  function stunZone(pl, m) {
    if (m.stomp && X.stompZone) { X.stompZone(pl, m); return; }                // Pataleta: pisadas con aviso
    const { col, vis } = castLook(pl, m), tg = spotFor(pl, m);
    if (!tg) return;
    fields.push({ kind: 'stunzone', owner: pl, ghost, m, col, vis, x: tg.x, y: tg.y, t: 0, delay: 0.45, r: rad(pl, m), dmg: m.dmg * pl.atkFor(m) });
  }

  /** Burbuja Saltarina: al acabarse revienta con su animación. */
  function popBubble(p) {
    if (p.pop && G.FX.bubblePop) G.FX.bubblePop(p.x, p.y - G.LIFT, p.vis ? p.vis.pal : 'water', p.r);
  }

  /** Hueso Sombra evolucionado: las astillas hieren a los enemigos de detrás, en cono. */
  const SPLINTER_R = 125, SPLINTER_HALF = 0.6;
  function splinterHit(pl, p, e, src) {
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    for (const o of foes(pl, e.x, e.y, SPLINTER_R + 14)) {
      if (o === e || o.dead) continue;
      const dx = o.x - e.x, dy = o.y - e.y;
      const d = Math.hypot(dx, dy);
      if (d < 4 || d > SPLINTER_R + (o.r || 12)) continue;
      let da = Math.atan2(dy, dx) - ang;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      const slack = Math.atan2(o.r || 12, d);                         // el cuerpo cuenta, no sólo el centro
      if (Math.abs(da) > SPLINTER_HALF + slack) continue;
      hit(pl, o, p.dmg * 0.6, p.color, Math.cos(ang), Math.sin(ang), 0, src);
    }
  }

  function rebound(p, from) {
    if (!(p.bounce > 0)) return false;
    let best = null, bd = 220 * 220;
    if (p.src && p.src.corrode && X.acidPick) best = X.acidPick(p, from);      // Bomba Ácida: prefiere envenenados aún sin corroer
    else if (p.src && p.src.seekFew && X.mirrorPick) best = X.mirrorPick(p, from);   // Disparo Espejo: el que menos imán lleva
    else for (const e of G.EnemyMgr.queryCircle(from.x, from.y, 220)) {
      if (e.dead || p.hits.has(e.id)) continue;
      const d = G.U.dist2(from.x, from.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return false;
    if (p.src && p.src.seekFew && X.mirrorHop) X.mirrorHop(from, best);
    p.bounce--;
    const sp = Math.hypot(p.vx, p.vy) || 300, [nx, ny] = G.U.norm(best.x - from.x, best.y - from.y);
    p.vx = nx * sp; p.vy = ny * sp; p.x = from.x; p.y = from.y;
    p.target = best;                       // los teledirigidos (Sombra Vil) siguen al nuevo
    p.t = Math.max(0, p.t - 0.5);
    if (Math.random() < 0.6) G.FX.spark(from.x, from.y - G.LIFT, p.color, nx, ny, 3);
    return true;
  }

  function tickNewField(f, dt) {
    const pl = f.owner, m = f.m;
    if (f.kind === 'jet') {
      if (!pl || pl.dead) return true;
      f.x = pl.x; f.y = pl.y; f.aim = pl.aim;
      const jm = jetMetrics(pl, m, f.vis);
      f.len = jm.len;
      f.w = jm.width;
      f.scale = jm.scale;
      f.dmg = m.dmg * pl.atkFor(m);
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = f.tickEvery;
        jetStrike(pl, f);
      }
      const mouth = jetMouth(pl, f.aim);
      if (f.vis && f.vis.trail && !f.ghost && Math.random() < dt * 22) {
        const ca = Math.cos(f.aim), sa = Math.sin(f.aim);
        const d = Math.random() * (f.lenNow || f.len);
        G.FX.trail(f.vis.trail, f.vis.pal, mouth.bx + ca * d, mouth.by + sa * d * 0.6, ca * 50, sa * 50, true);
      }
      return f.t >= f.life;
    }
    if (f.kind === 'sweep') {
      if (!pl || pl.dead) return true;
      f.x = pl.x; f.y = pl.y;
      if (foeDown(f.target)) f.target = nearestSweep(pl, f.len + 24);
      if (!foeDown(f.target)) {
        const want = Math.atan2(f.target.y - pl.y, f.target.x - pl.x);
        f.aim = turnToward(f.aim, want, 5.2 * dt);
      }
      f.w = wid(pl, m);
      f.dmg = m.dmg * pl.atkFor(m);
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = f.tickEvery;
        sweepStrike(pl, f);
      } else sweepCut(pl, f);
      f.visT += dt;
      return false;
    }
    if (f.kind === 'vine') return X.tickVine(f, dt);
    if (FIELD_TICK[f.kind]) return FIELD_TICK[f.kind](f, dt);
    if (f.kind === 'charge') {
      if (!pl) return true;
      f.x = pl.x; f.y = pl.y;
      if (f.firing) {                                  // Rayo Solar: el rayo sigue un rato y golpea por ticks
        f.fT += dt; f.nextTick -= dt;
        if (f.nextTick <= 0) {
          f.nextTick += 0.12;
          const g = ghost; ghost = f.ghost;
          try { beam(pl, m, { tick: true }); } catch (err) { console.error('[Combat] sun tick', err); } finally { ghost = g; }
        }
        return pl.dead || f.fT >= (m.dur || 0.4);
      }
      if (m.id !== 'solar-beam' && f.vis && Math.random() < dt * 30 && G.Camera.sees(f.x, f.y, 40)) {
        const a = Math.random() * 6.2832, r = G.U.rand(30, 60);
        G.FX.sp(f.vis.proj, f.vis.pal, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.8 - G.LIFT,
                { vx: -Math.cos(a) * r * 3, vy: -Math.sin(a) * r * 2.4, life: 0.3 });
      }
      if (m.bestLine && X.bestLine && !f.ghost && f.bAim == null && f.t >= f.at - 0.2 && !pl.dead) {   // Hiperrayo: elige la fila en el último 0,2 s y la enseña
        f.bAim = X.bestLine(pl, m);
        if (G.FX.hyperCharge) G.FX.hyperCharge(pl, f.at, f.bAim);
      }
      if (f.t < f.at) return false;
      if (pl.dead) return true;
      const g = ghost; ghost = f.ghost;
      const aim0 = pl.aim;
      try {
        if (m.bestLine && X.bestLine && !f.ghost) pl.aim = f.bAim != null ? f.bAim : X.bestLine(pl, m);           // Hiperrayo: la fila con más enemigos
        if (m.combustAll && X.combustAll) X.combustAll(pl, m); beam(pl, m);             // Sofoco evolucionado: Combustión alrededor antes del rayo
      }
      catch (err) { console.error('[Combat] charge beam', err); }
      finally { ghost = g; pl.aim = aim0; }
      if (m.id === 'solar-beam') { f.firing = true; f.fT = 0; f.nextTick = 0.12; return false; }
      if (!f.ghost) G.Camera.kick(0.25);
      return true;
    }
    if (f.kind === 'spin') {
      if (m.roll && X.spinRoll && !f.ghost) X.spinRoll(f, pl, m);            // Giro Rápido evolucionado: +1 vuelta por tramo andado
      f.next -= dt;
      if (f.next > 0) return false;
      f.next = m.gap || 0.13;                                                // Enfado: golpes cada 0,25 s
      let R = rad(pl, m), knock = 40, mul = 1;
      if (m.crescendo) mul *= 1 + m.crescendo * (f.k | 0);                   // Enfado: cada golpe +8 % sobre el anterior
      const kStep = f.k | 0;
      f.k = kStep + 1;
      if (m.inertia && X.gyroMul) { const g = X.gyroMul(pl, m, f.n <= 1); mul = g.mul; R *= g.rad; knock = g.knock; }
      if (m.inertia && X.gyroDraw && X.gyroDraw(pl, m, f, R)) { /* Acero: giro con lastro */ }
      else if (m.crescendo && X.rampageFx && X.rampageFx(pl, m, f, R, kStep)) { /* Enfado: la fúria */ }
      else G.FX.slash(pl.x, pl.y - G.LIFT * 0.5, f.a, R, 3.6, f.col, f.vis);
      f.a += 2.2;
      if (!f.ghost && !pl.dead) {
        const d = m.dmg * pl.atkFor(m) * mul;
        for (const e of foes(pl, pl.x, pl.y, R)) hit(pl, e, d, f.col, e.x - pl.x, e.y - pl.y, knock, m);
        for (const pr of G.World.propsInCircle(pl.x, pl.y, R)) G.World.damageProp(pr, d, f.col);
      }
      if (--f.n > 0) return false;
      if (m.crescendo && X.outrageEnd) X.outrageEnd(f);                      // Enfado: cansancio o rugido al acabar la furia
      return true;
    }
    if (f.kind === 'quake') {
      f.next -= dt;
      while (f.next <= 0 && f.i < f.n) {
        f.next += 0.07; f.i++;
        const x = f.x + f.ca * f.i * QSTEP, y = f.y + f.sa * f.i * QSTEP, r = rad(pl, m);
        if (G.World.isWall(x, y)) { f.i = f.n; break; }
        if (G.Camera.sees(x, y, 40)) {
          G.FX.ring(x, y, 4, r, f.col, 0.3, 3);
          G.FX.burst(x, y - 4, f.col, 6, 120);
          for (let k = 0; k < 2; k++) G.FX.sp(f.vis.proj, f.vis.pal, x + G.U.rand(-r, r) * 0.5, y - 4, { vy: -G.U.rand(50, 90), vx: G.U.rand(-30, 30), life: 0.35 });
        }
        blast({ ghost: f.ghost, owner: pl, m, col: f.col, dmg: f.dmg, x, y }, r);
      }
      return f.i >= f.n;
    }
    if (f.kind === 'vortex') {
      if (m.drift && X.vortexDrift) X.vortexDrift(f, dt);   // Vendaval evolucionado: el ojo persigue al enemigo
      if (!f.ghost) {
        for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.r * 1.4)) {
          if (e.dead || e.remote) continue;
          const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy);
          if (d < 4) continue;
          const k = Math.min(d, f.pull * dt * (e.boss || e.judge ? 0.25 : 1));
          e.x += dx / d * k; e.y += dy / d * k;
        }
      }
      f.tick -= dt;
      if (f.tick <= 0) { f.tick = 0.4; blast(f, f.r); }
      if (f.vis && f.vis.whirl) {                       // Torbellino: sólo gotas, el remolino ya se dibuja solo
        if (Math.random() < dt * 22 && G.Camera.sees(f.x, f.y, 40)) {
          const a = Math.random() * 6.2832, rr = f.r * G.U.rand(0.55, 1);
          const pal = G.VFX.colors(f.vis.pal);
          G.FX.px(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * 0.6 - 2, pal[Math.random() < 0.4 ? 4 : 3],
                  { vx: -Math.sin(a) * 60 + G.U.rand(-14, 14), vy: -G.U.rand(60, 120), life: G.U.rand(0.3, 0.5), grav: 380, drag: 0.98, size: Math.random() < 0.3 ? 2 : 1 });
        }
        return false;
      }
      if (Math.random() < dt * 16 && G.Camera.sees(f.x, f.y, 40)) {
        const a = Math.random() * 6.2832, rr = f.r * G.U.rand(0.5, 1);
        G.FX.sp(f.vis.proj, f.vis.pal, f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * 0.6 - 4,
                { vx: -Math.sin(a) * 110 - Math.cos(a) * 60, vy: Math.cos(a) * 66 - Math.sin(a) * 36, life: 0.45,
                  spin: G.VFX.spins(f.vis.proj) ? 8 : 0 });
      }
      return false;
    }
    if (f.kind === 'stunzone') {
      if (f.t < f.delay) return false;
      G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.35, 4);
      G.FX.burst(f.x, f.y - 6, f.col, 12, 160);
      if (G.Camera.sees(f.x, f.y, 40)) { G.Audio.sfx('break'); if (m.seismK) G.Camera.kick(f.big ? 0.14 : 0.09); }
      if (m.stomp && X.stompFx) X.stompFx(f);                                   // Pataleta: dibujo del pisón
      if (!f.ghost) {
        for (const e of foes(pl, f.x, f.y, f.r)) {
          hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m);
          if (!e.dead && e.applyStun) e.applyStun((m.stun || 1) * (e.boss || e.judge ? 0.35 : 1));
        }
        for (const pr of G.World.propsInCircle(f.x, f.y, f.r)) G.World.damageProp(pr, f.dmg, f.col);
      }
      return true;
    }
    return false;
  }

  /** Daño de un campo (mina, meteoro, charco) a todo lo que hay en su círculo. */
  /** Viento Aciago evolucionado: explosión al acabar el remolino; pega más cuantos más enemigos había dentro. */
  function vortexEnd(f) {
    const R = f.r * 1.15;
    let n = 0;
    for (const e of G.EnemyMgr.queryCircle(f.x, f.y, f.r)) if (!e.dead && !e.remote) n++;
    n = Math.min(n, 14);
    G.FX.vortexBlast(f.x, f.y, R, n);
    G.FX.ring(f.x, f.y, 6, R, f.col, 0.4, 4);
    if (G.Camera.sees(f.x, f.y, 60)) { G.Audio.sfx('break'); G.Camera.kick(0.1 + n * 0.012); }
    blast(f, R, 2.2 + 0.28 * n);
  }

  // ---------------- Homenaje Póstumo: fantasminhas que perseguem e lambem ----------------
  function summonGhostlings(pl, m) {
    const { col, vis } = castLook(pl, m);
    const n = shots(pl, m, 1);
    for (let i = 0; i < n; i++) {
      const a = pl.aim + Math.PI + (i - (n - 1) / 2) * 0.95 + G.U.rand(-0.2, 0.2);
      const x = pl.x + Math.cos(a) * 24, y = pl.y + Math.sin(a) * 18;
      fields.push({ kind: 'minion', owner: pl, ghost, m, col, vis, x, y, vx: 0, vy: 0, t: 0, life: m.dur || 7,
                    atk: 0.35 + i * 0.12, dmg: m.dmg * pl.atkFor(m), look: 0, tg: null, scan: 0, ph: Math.random() * 6.2832, lash: null });
      G.FX.shadowRise(x, y, 7);
      G.FX.ring(x, y, 3, 22, col, 0.28, 2);
    }
    // Las invocaciones viejas no desaparecen: cada una vive su propia duración. Tope de seguridad por rendimiento.
    const mine = fields.filter(f => f.kind === 'minion' && f.owner === pl && !f.gone);
    for (const f of mine.slice(0, Math.max(0, mine.length - 24))) f.gone = true;
  }
  function tickMinion(f, dt) {
    const pl = f.owner, m = f.m;
    if (!pl || pl.dead) { f.gone = true; return; }
    f.scan -= dt;
    if (!f.tg || f.tg.dead || f.scan <= 0) {
      f.scan = 0.25;
      f.tg = G.Projectiles.nearest(allFoes(pl), f.x, f.y, 280);
      if (f.tg && G.U.dist2(f.tg.x, f.tg.y, pl.x, pl.y) > 380 * 380) f.tg = null;     // no se aleja demasiado de ti
    }
    const L = rad(pl, m);
    let gx, gy, want = 0;
    const tg = f.tg;
    if (tg) {
      const dx = tg.x - f.x, dy = tg.y - f.y, d = Math.hypot(dx, dy) || 1;
      const stand = L * 0.75 + (tg.r || 12);
      if (d > stand) { gx = dx / d; gy = dy / d; want = m.speed || 125; }
      f.look = Math.abs(dx) < 6 ? 0 : dx < 0 ? -1 : 1;
    } else {
      const ax = pl.x + Math.cos(f.ph + f.t * 0.7) * 54, ay = pl.y + Math.sin(f.ph + f.t * 0.7) * 38;
      const dx = ax - f.x, dy = ay - f.y, d = Math.hypot(dx, dy) || 1;
      if (d > 8) { gx = dx / d; gy = dy / d; want = Math.min((m.speed || 125) * 1.3, d * 3); }
      f.look = 0;
    }
    const k = Math.min(1, dt * 6);
    f.vx += ((want ? gx * want : 0) - f.vx) * k;
    f.vy += ((want ? gy * want : 0) - f.vy) * k;
    f.x += f.vx * dt; f.y += f.vy * dt;
    // ataque: lengua
    f.atk -= dt;
    if (f.lash) {
      f.lash.t += dt;
      if (!f.lash.done && f.lash.t >= 0.09) { f.lash.done = true; minionStrike(f); }
      if (f.lash.t >= 0.3) f.lash = null;
    }
    if (tg && !f.lash && f.atk <= 0) {
      const d = Math.hypot(tg.x - f.x, tg.y - f.y);
      if (d <= L + (tg.r || 12)) {
        f.atk = m.rate || 0.85;
        f.lash = { t: 0, ang: Math.atan2(tg.y - (f.y - 6), tg.x - f.x), reach: Math.max(16, Math.min(L + 6, d + 4)), done: false, tx: tg.x, ty: tg.y };
      }
    }
  }
  function minionStrike(f) {
    const pl = f.owner, m = f.m, tg = f.tg;
    if (!tg || tg.dead) return;
    G.FX.burst(tg.x, tg.y - (tg.bodyH || 20) * 0.5, f.col, 4, 80);
    if (f.ghost) return;
    hit(pl, tg, f.dmg, f.col, tg.x - f.x, tg.y - f.y, 0, m);
    if (m.splash) {
      const R = rad(pl, m) * 0.8;
      G.FX.ring(tg.x, tg.y, 3, R, f.col, 0.22, 2);
      for (const e of foes(pl, tg.x, tg.y, R)) {
        if (e === tg || e.dead) continue;
        hit(pl, e, f.dmg * 0.7, f.col, e.x - tg.x, e.y - tg.y, 0, m);
      }
    }
  }

  // ---------------- Ladrón Espectral: te escondes, corres como sombra y saltas bajo el enemigo ----------------
  const THIEF_STACK = 0.15;
  function thiefDash(pl, m) {
    const { col, vis } = castLook(pl, m);
    const maxLen = m.dist || 190;
    const manual = G.Settings.get('aim') === 'manual';
    let tgt = !manual && pl.target && !pl.target.dead ? pl.target : null;
    if (!tgt) tgt = G.Projectiles.nearest(allFoes(pl), pl.x, pl.y, maxLen);
    let ang = pl.aim, dist = maxLen * 0.7;
    if (tgt) { ang = Math.atan2(tgt.y - pl.y, tgt.x - pl.x); dist = Math.min(maxLen, Math.hypot(tgt.x - pl.x, tgt.y - pl.y)); }
    const ca = Math.cos(ang), sa = Math.sin(ang);
    let len = 0;
    const stop = tgt ? Math.max(0, dist - (tgt.r || 12) - 6) : dist;
    for (let d = 8; d <= stop; d += 8) {
      if (!G.World.isFree(pl.x + ca * d, pl.y + sa * d, pl.r * 0.8, true)) break;
      len = d;
    }
    const sx = pl.x, sy = pl.y, ex = sx + ca * len, ey = sy + sa * len;
    const cx = tgt && len >= stop - 8 ? tgt.x : ex + ca * 14, cy = tgt && len >= stop - 8 ? tgt.y : ey + sa * 14;
    const stk = m.stkT > 0 ? (m.stk | 0) : 0;
    const dur = Math.max(0.14, len / 640);
    fields.push({ kind: 'thief', owner: pl, ghost, m, col, vis, x: sx, y: sy, sx, sy, ex, ey, cx, cy, ang, t: 0, run: dur, life: dur + 0.8,
                  R: rad(pl, m), stack: stk, dmg: m.dmg * pl.atkFor(m) * (1 + THIEF_STACK * stk), twin: !!m.twin, popped: false });
    m.stk = Math.min(m.stacks | 0, stk + 1);
    m.stkT = m.dur || 3;
    if (!ghost) pl.invuln = Math.max(pl.invuln || 0, dur + 0.2);
  }
  function tickThief(f, dt) {
    const pl = f.owner;
    if (!f.popped) {
      const u = Math.min(1, f.t / f.run);
      const e = 1 - Math.pow(1 - u, 2);
      f.x = f.sx + (f.ex - f.sx) * e; f.y = f.sy + (f.ey - f.sy) * e;
      if (!f.ghost) {
        pl.x = f.x; pl.y = f.y;
        pl.hideT = 0.1;
        pl.invuln = Math.max(pl.invuln || 0, 0.15);
      }
      if (u > 0.06 && Math.random() < dt * 40) G.FX.px(f.x - Math.cos(f.ang) * 8, f.y - 2, '#9e8aea', { vy: -G.U.rand(20, 60), life: 0.3, size: 2 });
      if (u >= 1) {
        f.popped = true;
        if (!f.ghost) { G.World.collide(pl); pl.hideT = 0; }
        thiefPop(f, f.R, f.stack, f.dmg);
        if (f.twin) pending.push({ t: 0.16, ghost: f.ghost, owner: pl, m: f.m, kind: 'thiefpop', f, R: f.R * 0.9, stack: f.stack, dmg: f.dmg });
      }
    }
  }
  function endThief(f) { if (f.owner && !f.ghost) f.owner.hideT = 0; }
  function thiefPop(f, R, stack, dmg) {
    const pl = f.owner;
    G.FX.thiefBurst(f.cx, f.cy, R, stack, 0);
    G.FX.ring(f.cx, f.cy, 4, R, f.col, 0.3, 3);
    if (G.Camera.sees(f.cx, f.cy, 60)) { G.Audio.sfx('break'); G.Camera.kick(0.14); }
    if (f.ghost || !pl) return;
    for (const e of foes(pl, f.cx, f.cy, R)) hit(pl, e, dmg, f.col, e.x - f.cx, e.y - f.cy, 0, f.m);
    for (const p of G.World.propsInCircle(f.cx, f.cy, R)) G.World.damageProp(p, dmg, f.col);
  }

  function blast(f, r, k = 1) {
    if (f.ghost) return;
    const pl = f.owner, m = f.m;
    for (const e of foes(pl,f.x, f.y, r)) hit(pl, e, f.dmg * k, f.col, e.x - f.x, e.y - f.y, m.knock || 0, m);
    for (const p of G.World.propsInCircle(f.x, f.y, r)) G.World.damageProp(p, f.dmg * k, f.col);
  }

  const NEW_FIELDS = new Set(['jet', 'sweep', 'charge', 'spin', 'quake', 'vortex', 'stunzone', 'vine']);
  function updateFields(dt) {
    G.FX.pushTeamFx();
    try {
    updateCurses(dt);
    for (let i = fields.length - 1; i >= 0; i--) {
      const f = fields[i];
      f.t += dt;
      if (f.gone || !f.owner || (f.life && f.t >= f.life && f.kind !== 'mine')) {
        if (!f.gone && f.owner && f.kind === 'vortex' && f.m && f.m.endBlast) {
          try { vortexEnd(f); } catch (err) { console.error('[Combat] vortexEnd', err); }
        }
        if (!f.gone && f.owner && f.kind === 'vortex' && f.m && f.m.toss && X.vortexToss) {
          try { X.vortexToss(f); } catch (err) { console.error('[Combat] vortexToss', err); }
        }
        if (!f.gone && f.owner && f.endFn && X[f.endFn]) {
          try { X[f.endFn](f); } catch (err) { console.error('[Combat] endFn', f.endFn, err); }   // fin de un campo propio de un tipo (Corte Vacío: el corte)
        }
        if (f.kind === 'thief') endThief(f);
        if (!f.gone && f.owner && f.m && f.kind === 'patch' && f.m.gasCloud && X.gasPuff) {
          try { X.gasPuff(f); } catch (err) { console.error('[Combat] gasPuff', err); }       // Tóxico evolucionado: el charco sube en gas
        }
        if (!f.gone && f.owner && f.m && f.kind === 'pulse' && f.m.moat && X.sludgeMoat) {
          try { X.sludgeMoat(f); } catch (err) { console.error('[Combat] sludgeMoat', err); } // Onda Tóxica evolucionada: foso de charcos
        }
        fields.splice(i, 1); continue;
      }
      if (f.kind === 'minion') {
        try { tickMinion(f, dt); } catch (err) { console.error('[Combat] minion', err); fields.splice(i, 1); }
        continue;
      }
      if (f.kind === 'thief') {
        try { tickThief(f, dt); } catch (err) { console.error('[Combat] thief', err); endThief(f); fields.splice(i, 1); }
        continue;
      }
      if (NEW_FIELDS.has(f.kind) || FIELD_TICK[f.kind]) {
        try { if (tickNewField(f, dt)) fields.splice(i, 1); }
        catch (err) { console.error('[Combat] field', f.kind, err); fields.splice(i, 1); }
        continue;
      }
      if (f.kind === 'mine') {
        const armed = f.t >= f.arm;
        const trig = (armed && foes(f.owner, f.x, f.y, 14).length > 0) || (f.fuse != null && (f.fuse -= dt) <= 0);   // fuse: Púas evolucionadas (cadena)
        if (trig || f.t >= f.life) {
          G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.3, 4);
          G.FX.burst(f.x, f.y - 6, f.col, 10, 150);
          if (f.m && f.m.lastroR && X.spikeBurst) X.spikeBurst(f);
          if (G.Camera.sees(f.x, f.y, 40)) G.Audio.sfx('break');
          if (trig && f.m.lockPull && X.fairyLockPull) X.fairyLockPull(f);          // Cerrojo Feérico evolucionado: atrae antes de estallar
          if (f.m.ahead && X.minePop) X.minePop(f, trig); else blast(f, f.r, trig ? 1 : 0.5);   // Púas: Anclado + terreno + cadena (combat-ground.js)
          if (f.m.bed && X.steelBed) X.steelBed(f);                                 // Púas de Acero evolucionadas: el suelo queda sembrado
          if (trig && f.m.stun && X.fairyLock) X.fairyLock(f);                      // Cerrojo Feérico: atrapa a los de dentro
          fields.splice(i, 1);
        }
      } else if (f.kind === 'meteor') {
        if (f.t >= f.fall) {
          G.FX.ring(f.x, f.y, 4, f.r, f.col, 0.35, 4);
          G.FX.burst(f.x, f.y - 6, f.col, 12, 170);
          if (G.Camera.sees(f.x, f.y, 40)) { G.Audio.sfx('break'); G.Camera.kick(0.12); }
          if (f.fireDraw && X.lavaImpact) X.lavaImpact(f);                          // Erupción: impacto de lava
          if (f.m && f.m.magnetDmg && X.magnetBlast) X.magnetBlast(f);             // Puño Meteoro: duele más si ya había imán
          else blast(f, f.r);
          if (f.m && f.m.crush && X.crush) X.crush(f);                             // evolucionado: aplasta y gasta 1 imán
          if ((f.m.weakAdd || f.m.shards) && X.moonImpact) X.moonImpact(f);       // Fuerza Lunar: Debilitado extra y esquirlas
          if (f.draco && X.cometShards) X.cometShards(f);                          // Cometa Draco: los fragmentos salen a los más heridos
          if (f.arrow && X.arrowLand) X.arrowLand(f);                              // Mil Flechas: aturde, Anclado y (evo) la estaca se queda
          fields.splice(i, 1);
        }
      } else if (f.kind === 'turret') {
        if (f.m.roam && X.wispRoam) X.wispRoam(f, dt);                          // Fuego Fatuo: la linterna flota hacia el grupo
        f.shotT -= dt;
        if (f.shotT <= 0) {
          const m = f.m;
          const tg = G.Projectiles.nearest(allFoes(f.owner), f.x, f.y, m.range || 300);
          f.shotT = tg ? m.rate || 0.6 : 0.15;
          if (tg) {
            const a = Math.atan2(tg.y - f.y, tg.x - f.x);
            G.Projectiles.spawn(Object.assign({
              x: f.x, y: f.y, vx: Math.cos(a) * shotSpd(f.owner, m.speed || 300), vy: Math.sin(a) * shotSpd(f.owner, m.speed || 300),
              dmg: f.dmg, r: sz(f.owner, m) || 6, life: 1.4, pierce: pierceOf(m), color: f.col,
              hits: new Set(), vis: f.vis.shot ? Object.assign({}, f.vis, { proj: f.vis.shot }) : f.vis, ghost: f.ghost, owner: f.owner
            }, payload(m)));
            f.kick = 0.12;
          }
        }
        if (f.kick > 0) f.kick -= dt;
      } else if (f.kind === 'pulse') {
        const pl = f.owner, m = f.m;
        if (pl && !pl.dead) { f.x = pl.x; f.y = pl.y; }
        const u = Math.min(1, f.t / f.life);
        const front = pulseGrow(u) * f.r;
        if (!f.ghost && pl && !pl.dead) {
          for (const e of foes(pl, f.x, f.y, front)) {
            const key = e.uid != null ? 'u:' + e.uid : 'e:' + e.id;
            if (f.hit.has(key)) continue;
            f.hit.add(key);
            const stk = m.stoke && X.isBurning ? X.isBurning(e) : false;      // Onda Ígnea: aviva a los que ya se queman
            try { hit(pl, e, f.dmg, f.col, e.x - f.x, e.y - f.y, 0, m); if (stk) X.stoke(pl, e, m); if (m.chain && e.dead && X.chainBoom) X.chainBoom(pl, f, e); }
            catch (err) { console.error('[Combat] pulse hit', err); }
          }
          for (const p of G.World.propsInCircle(f.x, f.y, front)) {
            const key = 'p:' + (p.id != null ? p.id : p.x + ',' + p.y);
            if (f.hit.has(key)) continue;
            f.hit.add(key);
            try { G.World.damageProp(p, f.dmg, f.col); }
            catch (err) { console.error('[Combat] pulse prop', err); }
          }
        }
      } else if (f.kind === 'patch') {
        f.tick -= dt;
        if (f.tick <= 0) { f.tick = 0.5; if (f.m.badPoison && X.toxicTick) X.toxicTick(f); else blast(f, f.r); }
        const pm = trailPatchMetrics(f.owner, f.m, f.vis);
        f.r = pm.patchR * (f.rk || 1);                                       // rk: embalo de la Rueda Fuego
        f.vfxScale = pm.scale != null ? pm.scale * (f.rk || 1) : null;
        if (f.vis.aura && Math.random() < dt * 3 && G.Camera.sees(f.x, f.y, 20)) {
          G.FX.sp(f.vis.aura, f.vis.pal, f.x + G.U.rand(-f.r, f.r) * 0.6, f.y - 4, {
            vy: -40, life: 0.4, scale: f.vfxScale != null ? f.vfxScale * 0.45 : 1
          });
        }
      }
    }
    } finally { G.FX.popTeamFx(); }
  }

  /** Lo de los campos que va en el suelo (debajo de los Pokémon). */
  function drawGroundFields(ctx) {
    const now = performance.now() / 1000;
    const sk = G.Settings.skillAlpha();
    for (const f of fields) {
      if (!G.Camera.sees(f.x, f.y, 60)) continue;
      if (sk <= 0) continue;
      ctx.save();
      if (f.nDraw && X.drawNormalGround) {
        X.drawNormalGround(ctx, f, now, sk);                                  // Normal: sombra del boneco
      } else if (f.steelGround && X.drawSteelGround) {
        X.drawSteelGround(ctx, f, now, sk);
      } else if (f.fireGround && X.drawFireGround) {
        X.drawFireGround(ctx, f, now, sk);                                    // Onda Ígnea evolucionada: aire ardiendo
      } else if (f.groundDraw && X.drawEarthGround) {
        X.drawEarthGround(ctx, f, now, sk);                                   // Tierra: terrenos, pozo de Arenas Movedizas
      } else if (f.psyGround && X.drawPsyGround) {
        X.drawPsyGround(ctx, f, now, sk);                                     // Psíquico: niebla, zona de Espacio Raro, eco, marca de Premonición
      } else if (f.kind === 'vortex' && f.vis && f.vis.whirl) {
        const a = Math.min(1, (f.life - f.t) * 2.2, f.t * 5);
        G.VFX.drawWhirlpool(ctx, f.x, f.y, f.r, now, a * sk, f.t, f.vis.pal);
      } else if (f.kind === 'vortex') {
        const a = Math.min(1, (f.life - f.t) * 2, f.t * 6);
        ctx.globalAlpha = 0.22 * a * sk;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.6 * a * sk;
        ctx.strokeStyle = f.col; ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const rr = f.r * (0.35 + k * 0.28), a0 = now * (3 - k * 0.6) + k * 2;
          ctx.beginPath(); ctx.ellipse(f.x, f.y, rr, rr * 0.6, 0, a0, a0 + 3.4); ctx.stroke();
        }
      } else if (f.kind === 'stunzone') {
        const k = G.U.clamp(f.t / f.delay, 0, 1);
        ctx.globalAlpha = (0.15 + 0.25 * k) * sk;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * k, f.r * k * 0.6, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.8 * sk;
        ctx.strokeStyle = f.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.stroke();
      } else if (f.kind === 'caltrop' && X.drawCaltrop) {
        X.drawCaltrop(ctx, f, now, sk);
      } else if (f.kind === 'patch' && f.m && f.m.type === 'poison' && G.VFX.drawSludgePuddle) {
        // charcos de Veneno (Tóxico, Bomba Lodo, foso de la Onda Tóxica): charco de lodo con burbujas (vfx-poison.js)
        G.VFX.drawSludgePuddle(ctx, f.x, f.y, f.r, now, Math.min(1, (f.life - f.t) * 2, f.t * 6) * sk, f.t, f.vis && f.vis.pal, !!f.m.badPoison);
      } else if (f.kind === 'patch') {
        const a = Math.min(1, (f.life - f.t) * 2, f.t * 6);
        ctx.globalAlpha = 0.22 * a * sk;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.62, 0, 0, 6.2832); ctx.fill();
        if (f.vfxScale != null && f.vis) {
          ctx.globalAlpha = 1;
          const sh = f.vis.proj || f.vis.aura || 'groundfire';
          G.VFX.draw(ctx, sh, f.vis.pal, f.x, f.y - 4, {
            scale: f.vfxScale, frame: Math.floor(now * 8), alpha: sk * a
          });
        } else {
          ctx.globalAlpha = 0.5 * a * sk;
          ctx.strokeStyle = f.col; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 0.8, f.r * 0.5, 0, 0, 6.2832); ctx.stroke();
        }
      } else if (f.kind === 'mine') {
        const armed = f.t >= f.arm, blink = armed && Math.sin(now * 8 + f.x) > 0.3;
        ctx.globalAlpha = 0.18 * sk;
        ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 0.45, f.r * 0.28, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 1;
        G.VFX.draw(ctx, f.vis.proj, f.vis.pal, f.x, f.y - 4, { scale: 1, alpha: sk * (blink ? 1 : 0.75), frame: 0 });
      } else if (f.kind === 'meteor') {
        const k = G.U.clamp(f.t / f.fall, 0, 1);
        ctx.globalAlpha = (0.2 + k * 0.3) * sk;
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.3 + k * 0.7), f.r * 0.6 * (0.3 + k * 0.7), 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.6 * sk;
        ctx.strokeStyle = f.col; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.6, 0, 0, 6.2832); ctx.stroke();
      } else if (f.kind === 'turret') {
        ctx.globalAlpha = 0.3 * sk;
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, 11, 4.5, 0, 0, 6.2832); ctx.fill();
      } else if (f.kind === 'minion') {
        const fade = Math.min(1, (f.life - f.t) * 2, f.t * 4);
        ctx.globalAlpha = 0.28 * fade * sk;
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.ellipse(f.x, f.y, 10, 4, 0, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }
    if (G.FX.drawGround) G.FX.drawGround(ctx);                                 // Tierra: grietas, avisos y sombras en el suelo (vfx-ground.js)
  }

  /** Lo de los campos que va por encima (meteoros cayendo, torretas). */
  function drawAirFields(ctx) {
    const now = performance.now() / 1000;
    const sk = G.Settings.skillAlpha();
    if (sk > 0) drawCurses(ctx, sk);
    for (const f of fields) {
      const seeR = f.kind === 'sweep' ? ((f.len || 300) + 80) : 200;
      if (!G.Camera.sees(f.x, f.y, seeR)) continue;
      if (sk <= 0) continue;
      if (f.nDraw && X.drawNormalAir) {
        X.drawNormalAir(ctx, f, now, sk);                                     // Normal: el boneco del Sustituto
      } else if (f.fireDraw && X.drawFireAir) {
        X.drawFireAir(ctx, f, now, sk);                                       // anillo, antorcha y rocas del Fuego (combat-fire.js)
      } else if (f.kind === 'sweep' && f.owner && !f.owner.dead) {
        const o = sweepOrigin(f.owner, f.aim);
        const len = f.lenNow || f.len;
        const grow = Math.min(1, f.t / 0.1);
        const left = f.life - f.t;
        const fade = left < 0.14 ? Math.max(0, left / 0.14) : 1;
        const pal = f.vis && f.vis.pal;
        G.VFX.drawSignalBeam(ctx, o.bx, o.by,
          o.bx + Math.cos(f.aim) * len, o.by + Math.sin(f.aim) * len,
          f.visT, { grow, fade, width: f.w, alpha: sk, pal });
      } else if (f.kind === 'meteor' && f.t > 0 && !f.arrowFx) {
        const k = G.U.clamp(f.t / f.fall, 0, 1);
        G.VFX.draw(ctx, f.vis.proj, f.vis.pal, f.x + (1 - k) * 40, f.y - (1 - k) * 170 - 6,
                   { scale: 1.5, angle: Math.atan2(170, -40), frame: Math.floor(now * 12), alpha: sk });
      } else if (f.kind === 'turret') {
        const fade = Math.min(1, (f.life - f.t) * 2, f.t * 5);
        const bob = Math.sin(now * 4 + f.x) * 2 - (f.kick > 0 ? 2 : 0);
        G.VFX.draw(ctx, f.vis.proj, f.vis.pal, f.x, f.y - 16 + bob, { scale: 1.5, alpha: fade * sk, frame: Math.floor(now * 8) });
      } else if (f.kind === 'minion') {
        const fade = Math.min(1, (f.life - f.t) * 2, f.t * 4);
        const bob = Math.sin(now * 3.2 + f.ph) * 2.5;
        const gy = f.y - 20 + bob;
        G.VFX.drawGhostling(ctx, f.x, gy, { t: now + f.ph, look: f.look, alpha: fade * sk, flash: f.lash && f.lash.t < 0.1 ? 0.5 : 0 });
        if (f.lash) {
          const u = f.lash.t / 0.3;
          G.VFX.drawGhostTongue(ctx, f.x, gy + G.VFX.GL_MOUTH_DY, f.lash.ang, u, f.lash.reach, fade * sk);
        }
      } else if (f.kind === 'thief') {
        if (!f.popped) {
          const wob = f.t * 1.4;
          G.VFX.drawThiefRun(ctx, f.x, f.y, f.ang, wob, sk);
          if (f.twin) {
            const off = 12, nx = -Math.sin(f.ang) * off, ny = Math.cos(f.ang) * off * 0.55;
            const u2 = Math.max(0, Math.min(1, (f.t - 0.03) / f.run)), e2 = 1 - Math.pow(1 - u2, 2);
            G.VFX.drawThiefRun(ctx, f.sx + (f.ex - f.sx) * e2 + nx, f.sy + (f.ey - f.sy) * e2 + ny, f.ang, wob + 0.4, sk * 0.75);
          }
        } else if (f.twin && f.owner && f.owner.anim) {
          // clon espectral: sube del suelo un poco por delante en el segundo golpe
          const c = f.t - f.run - 0.16;
          if (c >= 0 && c < 0.65) {
            const al = Math.min(1, c / 0.12) * (c > 0.35 ? Math.max(0, 1 - (c - 0.35) / 0.3) : 1) * sk;
            const cx = f.cx - Math.cos(f.ang) * 6, cy = f.cy - Math.sin(f.ang) * 6;
            const rise = 1 - Math.min(1, c / 0.18);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.35 * al;
            ctx.fillStyle = '#7a5ce0';
            ctx.beginPath(); ctx.ellipse(cx, cy, 20, 7, 0, 0, 6.2832); ctx.fill();
            ctx.restore();
            f.owner.anim.draw(ctx, cx, cy + rise * 14, { alpha: 0.6 * al, flash: true, softFlash: true });
          }
        }
      } else if (f.kind === 'windwall') {                 // Remolino evolucionado: muro de viento (vfx-flying.js)
        const fade = Math.min(1, (f.life - f.t) * 3, f.t * 6);
        if (G.VFX.drawWindWall) G.VFX.drawWindWall(ctx, f, now, fade * sk);
        else {
          ctx.save();
          ctx.globalAlpha = 0.5 * fade * sk;
          ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(f.x, f.y - G.LIFT * 0.4, f.r, f.r * 0.7, 0, 0, 6.2832); ctx.stroke();
          ctx.restore();
        }
      } else if (f.kind === 'pulse') {
        if (f.owner && !f.owner.dead) { f.x = f.owner.x; f.y = f.owner.y; }
        const pal = (f.vis && f.vis.pal) || 'fire';
        const u = Math.min(1, f.t / f.life);
        const grow = pulseGrow(u);
        const fade = u > 0.84 ? 1 - (u - 0.84) / 0.16 : 1;
        ctx.save();
        ctx.globalAlpha = sk;
        G.VFX.drawPulse(ctx, pal, f.x, f.y - G.LIFT * 0.5, grow, f.r,
          { directGrow: true, fade, animT: u });
        ctx.restore();
      }
    }
  }

  function clearFields(owner) {
    // en el sitio (no reasignar): los módulos combat-<tipo>.js guardan la referencia a `fields`
    if (owner) { for (let i = fields.length - 1; i >= 0; i--) if (fields[i].owner === owner) fields.splice(i, 1); } else fields.length = 0;
    if (owner) { for (let i = pending.length - 1; i >= 0; i--) if (pending[i].owner === owner) pending.splice(i, 1); } else pending.length = 0;
    for (const c of curses) if (!owner || c.owner === owner) c.t = c.life;
    updateCurses(0);
  }

  function orbit(pl, m, dt, now, isGhost = false) {
    const { col, vis } = castLook(pl, m);
    if (m.ring && X.fireRing) {                                              // Giro Fuego evolucionado: anillo continuo (combat-fire.js)
      X.fireRing(pl, m, dt, now, isGhost);
      pl.orbCastT = (pl.orbCastT || 0) - dt;
      if (pl.orbCastT <= 0) { pl.orbCastT = 1.6; pl.cast({ kind: 'orbit', cd: 1.6 }); }
      return;
    }
    const ring = vis.proj === 'firearc';
    const om = orbMetrics(pl, m, vis);
    const sto = m.storedStacks && X.storedOrbs ? X.storedOrbs(pl, m, now) : null;   // Poder Reserva: orbes y daño según tus potenciadores
    const per = ring
      ? Math.max(1, (m.count | 0) + (pl.countAdd | 0))
      : shots(pl, m, 1) + (sto ? sto.extra : 0);
    const rings = ring ? 1 + (pl.orbitAdd | 0) : 1;
    const want = per * rings;
    const spd = shotSpd(pl, m.speed || 0);
    const GAP = 0.58;
    const slot = i => {
      const ringI = Math.floor(i / per);
      const k = i % per;
      return {
        oa: (k / per) * 6.2832 + ringI * Math.PI / per,
        orad: om.orad * (1 + ringI * (ring ? GAP : 0))
      };
    };
    // Cada movimiento de órbita tiene sus orbes (puede haber dos en un vínculo).
    const mine = p => p.orb && p.owner === pl && p.mid === m.id;
    const orbs = G.Projectiles.all().filter(mine);
    // Si cambia el número de orbes (al mejorar el movimiento), se reparten
    // todos por igual a partir de donde va el primero, sin saltos.
    const relayout = orbs.length !== want;
    const base = orbs.length ? orbs[0].oa : now * spd;
    if (orbs.length > want) for (const p of orbs.slice(want)) G.Projectiles.remove(p);

    for (let i = orbs.length; i < want; i++) {
      const s = slot(i);
      G.Projectiles.spawnOrb({
        owner: pl, ghost: isGhost, mid: m.id,
        x: pl.x, y: pl.y, r: om.hitR, color: col, vis,
        drawScale: om.scale,
        dmg: m.dmg * pl.atkFor(m) * (sto ? sto.mul : 1),
        oa: s.oa, orad: s.orad, ospeed: spd,
        rehit: Math.max(0.12, m.cd),
        knock: m.knock || 0, burn: m.burn || 0, poison: m.poison || 0, infest: m.infest || 0, slow: m.slow || 0, mtype: m.type, mcat: m.cat, src: m
      });
    }
    const live = G.Projectiles.all().filter(mine);
    // Tornado: el radio respira (±breathe, ciclo de 1,2 s). Con `now` para que el compañero vea lo mismo.
    const bk = m.breathe ? 1 + m.breathe * Math.sin(now * 6.2832 / 1.2) : 1;
    live.forEach((p, i) => {
      const s = slot(i);
      p.dmg = m.dmg * pl.atkFor(m) * (sto ? sto.mul : 1);
      if (sto && p.hidden && p.rebuildAt <= now) { p.hidden = false; p.rebuildAt = 0; }     // Poder Reserva: el orbe que estalló se rehace
      p.orad = s.orad * bk;
      p.ospeed = spd;
      p.r = om.hitR;
      p.drawScale = om.scale;
      if (relayout) p.oa = base + s.oa;
    });
    if (m.fling && X.gustFling) X.gustFling(pl, m, live, now, isGhost);   // Tornado evolucionado

    // Animación de concentración de vez en cuando, para que se note vivo.
    pl.orbCastT = (pl.orbCastT || 0) - dt;
    if (pl.orbCastT <= 0) { pl.orbCastT = 1.6; pl.cast({ kind: 'orbit', cd: 1.6 }); }
  }

  /** Repite el ataque de un compañero sólo para verlo (sin daño). */
  function ghostCast(pl, id, lvl, aim, evolved, tier) {
    const def = G.Moves.BY_ID[id];
    if (!def || def.kind === 'orbit') return;
    const m = G.Moves.instance(id, lvl, tier | 0);
    if (evolved) G.Moves.evolve(m);
    pl.aim = aim;
    ghost = true;
    try {
      pl.cast(m);
      run(pl, m);
    } finally { ghost = false; }
  }

  /** Orbes de un compañero que tiene un movimiento de órbita (sólo visual). */
  function ghostOrbit(pl, dt, now) {
    G.FX.pushTeamFx();
    try {
      const orbs = (pl.allMoves ? pl.allMoves() : []).filter(m => m.kind === 'orbit');
      if (orbs.length && !pl.dead) for (const m of orbs) orbit(pl, m, dt, now, true);
      else if (G.Projectiles.all().some(p => p.orb && p.owner === pl)) G.Projectiles.clearOrbs(pl);
    } finally { G.FX.popTeamFx(); }
  }

  // Golpe crítico (Mejoras → Golpe Crítico): x1,5 de daño, número naranja y grande.
  const CRIT_MUL = 1.5;
  const abilOut = (pl, m, e) => (pl.abil && pl.abil.out && m ? pl.abil.out(pl, m, e) : 1);
  const critMul = pl => ((pl.abil && pl.abil.critMul) || CRIT_MUL) + (pl.critDmgAdd || 0);
  const statusK = pl => (!pl.abil ? 1 : pl.abil.sheer ? 0 : pl.abil.serene ? 2 : 1);
  function infestN(pl, m, sk) {
    if (!sk) return 0;
    const base = m && (m.infest || 0);
    if (!base) return 0;
    return Math.min(12, base * sk + (pl && pl.infestAdd ? pl.infestAdd : 0));
  }
  function afterHit(pl, e, m) {
    const a = pl.abil;
    if (!a || e.dead) return;
    if (a.hit) a.hit(pl, e, m);
    if (a.touchPoison && m && (m.kind === 'melee' || m.kind === 'dash') && e.applyPoison) e.applyPoison(1);
  }
  /** Objetos: Cinturón Experto (supereficaz) y Colmillo Agudo (élites y jefes). */
  const itemK = (pl, e, tk) => (pl.seMul > 1 && tk > 1 ? pl.seMul : 1) * (pl.eliteMul > 1 && (e.elite || e.boss) ? pl.eliteMul : 1);
  const isCrit = (pl, m, e) => {
    if (ghost) return false;
    let p = (pl.critChance || 0) + ((m && m.crit) || 0);
    if (m && m.critVsPoison && e && X.isPoisoned && X.isPoisoned(e)) p += m.critVsPoison;     // Veneno X
    if (m && m.critVsWound && e && X.weakened && X.weakened(e)) p += m.critVsWound;           // Garra Dragón: contra quien tiene < 50 % de vida
    if (m && G.Mastery) p += G.Mastery.typed(pl, m.type, 'crit');
    return p > 0 && Math.random() < p;
  };

  /** `forceCrit`: crítico garantizado (Golpe Aéreo). Devuelve { crit }. */
  function hit(pl, e, dmg, col, dx, dy, knock, m, forceCrit) {
    const defK = G.Stats.taken(e.mon || e, m && m.cat);
    if (e.uid) {
      if (ghost) return { crit: false };
      const sk = statusK(pl);
      const k = typeK(m && m.type, e, pl) * defK * abilOut(pl, m, e);
      const crit = forceCrit ? true : isCrit(pl, m);
      dmg *= k * (crit ? critMul(pl) : 1);
      G.Coop.strikePlayer(e, dmg, m && m.type);
      if (typeof pl.onDealt === 'function') pl.onDealt(dmg);
      pl.dmgDealt = (pl.dmgDealt || 0) + dmg;
      if (m) m.dealt = (m.dealt || 0) + dmg;
      return { crit };
    }
    const sk = statusK(pl);
    const tk = typeK(m.type, e, pl);
    const k = tk * defK * abilOut(pl, m, e) * itemK(pl, e, tk);
    const crit = forceCrit && !ghost ? true : isCrit(pl, m, e);
    dmg *= k * (crit ? critMul(pl) : 1);
    const dressed = dressHit(e, m, dmg, col, pl);
    dmg = dressed.dmg; col = dressed.col;
    const infN = infestN(pl, m, sk);
    if (!ghost && infN && !e.dead && e.applyInfest) e.applyInfest(infN);
    e._credit = pl;
    e._strike = { type: m.type, cat: m.cat, kind: m.kind };
    try {
      e.hurt(dmg, col, dx, dy, sk ? knock : 0, crit ? 'crit' : typeLabel((pl && pl.gemType) || m.type, e, pl));
    } finally { e._credit = null; e._strike = null; }
    if (!ghost && pl.hasItem && pl.hasItem('kingsrock') && !e.dead && !e.boss && !e.judge && e.applyStun && Math.random() < 0.15) {
      e.applyStun(0.6);
    }
    if (!ghost && e.dead && pl.hasItem) {
      if (pl.hasItem('metronome')) pl.metro = Math.min(0.20, (pl.metro || 0) + 0.04);
      if (pl.hasItem('typegem') && e.types && e.types[0]) { pl.gemType = e.types[0]; pl.gemT = 8; }
    }
    if (!ghost && typeof pl.onDealt === 'function') pl.onDealt(dmg);
    if (!ghost && pl.items && pl.items.length) {
      G.Items.each(pl, 'hit', e, dmg, crit, m);
      if (crit) G.Items.each(pl, 'crit', e, dmg, m);
    }
    pl.dmgDealt = (pl.dmgDealt || 0) + dmg;
    if (m) m.dealt = (m.dealt || 0) + dmg;
    if (m.burn && sk && e.applyBurn) { e.applyBurn(m.burn * sk + (pl.toxAdd | 0)); if (pl.blazeAdd && X.blazeMark) X.blazeMark(pl, e); }   // Virulencia: +1 acumulación · Incendio: marca
    if (m.poison && sk && e.applyPoison) e.applyPoison(m.poison * sk + (pl.toxAdd | 0));
    if (!ghost && sk && G.TypeStatus) G.TypeStatus.onHit(pl, e, m, sk);
    if (m.slow && sk && e.applySlow) e.applySlow(Math.min(0.8, m.slow * sk));
    if (m.wound && !ghost && X.wound) X.wound(e);                                // Dragón: Herida (Cola Dragón, golpes con `wound`)
    if (m.drain) pl.heal(m.drain);
    afterHit(pl, e, m);
    return { crit };
  }

  // ---------------- colisiones ----------------

  /** Distancia² del punto (cx, cy) al segmento (ax, ay)-(bx, by). */
  function segDist2(ax, ay, bx, by, cx, cy) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((cx - ax) * dx + (cy - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - cx, qy = ay + dy * t - cy;
    return qx * qx + qy * qy;
  }

  function resolve(dt, pl, now) {
    drainPending(dt);
    const projectiles = G.Projectiles.all();

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];

      // --- disparos enemigos: paredes y objetos sólidos dan cobertura ---
      if (!p.friendly) {
        if (G.World.projectileBlock(p.x, p.y, p.r)) {
          G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 70);
          projectiles.splice(i, 1);
          continue;
        }
        if (G.U.dist2(p.x, p.y, pl.x, pl.y) < (p.r + pl.r) * (p.r + pl.r)) {
          const was = pl.invuln;
          const wk = (p.owner && G.TypeStatus) ? G.TypeStatus.outgoingMul(p.owner) : 1;
          if (was <= 0 && X.noteFoe) X.noteFoe(pl, p.owner);                 // Desquite: quién te golpea
          pl.hurt(p.dmg * wk, p.mtype, false, p.cat || p.mcat);
          if (p.slowPl) pl.slowT = Math.max(pl.slowT || 0, p.slowPl);
          if (p.onHitPl) p.onHitPl(p);
          if (was <= 0) bounce(pl, p.dmg, p.owner);
          G.FX.burst(p.x, p.y - G.LIFT, p.color, 7, 110);
          projectiles.splice(i, 1);
        }
        continue;
      }

      // --- disparos de jugadores ---
      G.FX.pushTeamFx();
      try {
      // Orbes de un compañero: sólo se ven.
      if (p.orb && p.ghost) continue;
      if (p.orb && p.hidden) continue;                 // Tornado: orbe que salió volando y aún no se rehízo
      if (!p.orb) {
        const block = G.World.projectileBlock(p.x, p.y, p.r);
        if (block === 'wall' || (block && !block.destructible)) {
          if (p.explode && X.magnetBoom) X.magnetBoom(p.owner || pl, p);
          else { popBubble(p); G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80); }
          projectiles.splice(i, 1);
          continue;
        }
      }

      // Objetos del escenario (rocas, cofres, hierba).
      let consumed = false;
      for (const prop of G.World.propsInCircle(p.x, p.y, p.r)) {
        if (p.orb) {
          const k = 'p' + prop.id, last = p.hitLog.get(k) || -99;
          if (now - last < p.rehit) continue;
          p.hitLog.set(k, now);
          G.World.damageProp(prop, p.dmg, p.color);
          continue;
        }
        if (p.phits.has(prop.id)) continue;
        p.phits.add(prop.id);
        if (!p.ghost && !(p.explode && !(p.dmg > 0))) G.World.damageProp(prop, p.dmg, p.color);
        // La hierba no frena; lo sólido sí gasta perforación.
        if (prop.solid) {
          if (p.pierce > 0) p.pierce--;
          else { consumed = true; break; }
        }
      }
      if (consumed) {
        if (p.explode && X.magnetBoom) X.magnetBoom(p.owner || pl, p);
        else { popBubble(p); G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80); }
        projectiles.splice(i, 1);
        continue;
      }

      // Enemigos. Colisión BARRIDA: se comprueba todo el tramo recorrido en este
      // fotograma, no sólo el punto final. Un Impactrueno avanza 8 unidades por
      // fotograma: sin esto atravesaba a los enemigos pegados al jugador, que
      // eran inmunes a todos los movimientos de proyectil.
      const sx = p.orb || p.px == null ? p.x : p.px, sy = p.orb || p.py == null ? p.y : p.py;
      const half = Math.hypot(p.x - sx, p.y - sy) / 2;
      for (const e of foes(pl,(sx + p.x) / 2, (sy + p.y) / 2, half + p.r)) {
        if (segDist2(sx, sy, p.x, p.y, e.x, e.y) > (p.r + e.r) * (p.r + e.r)) continue;
        if (p.orb) {
          const last = p.hitLog.get(e.id) || -99;
          if (now - last < p.rehit) continue;
          p.hitLog.set(e.id, now);
          // Las órbitas duran toda la partida: se olvidan los golpes viejos.
          if (p.hitLog.size > 300) for (const [k, t] of p.hitLog) if (now - t > p.rehit) p.hitLog.delete(k);
        } else if (p.tickLog) {                       // Ciclón de Hojas: golpea por ticks mientras el enemigo está dentro
          const lt = p.tickLog.get(e.id);
          if (lt != null && now - lt < p.tick) continue;
          p.tickLog.set(e.id, now);
        } else {
          if (p.hits.has(e.id)) continue;
          p.hits.add(e.id);
        }

        if (p.explode && X.magnetBoom) {          // Bomba Imán: estalla aquí; el viaje no daña (dmg 0 se redondearía a 1)
          X.magnetBoom(p.owner || pl, p);
          projectiles.splice(i, 1);
          break;
        }

        if (p.vis && p.vis.rise) G.FX.shadowRise(e.x, e.y, e.r || 12);   // Sombra Vil: sobe sob o inimigo
        if (p.flame) G.FX.hexFlame(e.x, e.y, e.r || 12, 0.05);             // Sombra Vil evolucionada: llama fantasma
        if (p.bone) G.FX.boneShatter(e.x, e.y - (e.bodyH || 20) * 0.45, Math.atan2(p.vy || 0, p.vx || 1), p.splinter ? SPLINTER_R : 50);

        // Disparo fantasma de un compañero: choca y se ve, pero no daña.
        if (p.ghost) {
          G.FX.sp('impact', p.vis ? p.vis.pal : 'normal', e.x, e.y - e.bodyH * 0.5, { life: 0.12, scale: 1 });
          if (rebound(p, e)) break;
          if (p.src && p.src.shard && !(p.pierce > 0) && X.mirrorShard) X.mirrorShard(p.owner || pl, p, e);
          if (p.kissBack && !p.back && X.kissHit) { X.kissHit(pl, p, e); break; }    // Beso Drenaje: vuelve (sólo se ve)
          if (p.src && p.src.type === 'poison' && X.poisonHit) X.poisonHit(pl, p, e, 0);
          if (p.src && p.src.star && X.fireStar) X.fireStar(pl, p, e);                       // Ascuas evolucionada (sólo se ve)
          if (p.tri != null && p.src && p.src.triSplit && !p.child && X.triSplit) X.triSplit(pl, p, e);   // Triataque evolucionado (sólo se ve)
          if (p.src && p.src.venomPierce && X.isPoisoned && X.isPoisoned(e)) continue;   // Púa Nociva: atraviesa a los ya envenenados
          if (p.pierce > 0) { p.pierce--; continue; }
          if (p.src && p.src.acidBurst && X.acidBurst) X.acidBurst(pl, p, e);
          impactEnd(pl, p, e);
          popBubble(p);
          G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80);
          projectiles.splice(i, 1);
          break;
        }

        const crit = isCrit(pl, p.src || { type: p.mtype }, e);
        const sk = statusK(pl);
        const src = p.src || { type: p.mtype, cat: p.mcat, kind: 'projectile' };
        // Carga Tóxica: ×venom contra envenenados (se lee ANTES de aplicar el veneno de este tiro); Púa Nociva: marca si ya lo estaba
        const pv = p.src && (p.src.venom || p.src.venomPierce) && X.venomPre ? X.venomPre(p, e) : 1;
        const tk = p.mtype ? typeK(p.mtype, e, pl) : 1;
        const k = tk * itemK(pl, e, tk) * G.Stats.taken(e.mon || e, p.mcat) * (crit ? critMul(pl) : 1) * abilOut(pl, p.src, e) * pv;
        const dressed = dressHit(e, src, p.dmg * k, p.color, p.owner || pl, p);
        if (e.uid) G.Coop.strikePlayer(e, dressed.dmg, p.mtype);
        else {
          const infN = infestN(pl, p, sk);
          if (infN && !e.dead && e.applyInfest) e.applyInfest(infN);
          e._credit = pl;
          e._strike = { type: src.type, cat: src.cat, kind: src.kind };
          try {
            e.hurt(dressed.dmg, dressed.col, p.vx || (e.x - pl.x), p.vy || (e.y - pl.y), sk ? p.knock : 0,
                   crit ? 'crit' : p.mtype ? typeLabel((pl && pl.gemType) || p.mtype, e, pl) : null);
          } finally { e._credit = null; e._strike = null; }
        }
        if (Math.random() < 0.5) G.FX.sp('impact', p.vis ? p.vis.pal : 'normal', e.x, e.y - e.bodyH * 0.5, { life: 0.12, scale: 1 });
        pl.dmgDealt = (pl.dmgDealt || 0) + dressed.dmg;
        if (typeof pl.onDealt === 'function') pl.onDealt(dressed.dmg);
        if (!e.uid && pl.items && pl.items.length) {
          G.Items.each(pl, 'hit', e, dressed.dmg, crit, p.src || src);
          if (crit) G.Items.each(pl, 'crit', e, dressed.dmg, p.src || src);
        }
        if (p.src) p.src.dealt = (p.src.dealt || 0) + dressed.dmg;
        if (p.burn && sk && e.applyBurn) { e.applyBurn(p.burn * sk + (pl.toxAdd | 0)); if (pl.blazeAdd && X.blazeMark) X.blazeMark(pl, e); }   // Virulencia: +1 acumulación · Incendio: marca
        if (p.poison && sk && e.applyPoison) e.applyPoison(p.poison * sk + (pl.toxAdd | 0));
        if (!p.ghost && sk && G.TypeStatus && p.src) G.TypeStatus.onHit(pl, e, p.src, sk, p);
        if (p.slow && sk && e.applySlow) e.applySlow(Math.min(0.8, p.slow * sk));
        if (p.src && p.src.wound && X.wound) X.wound(e);                                   // Dragoaliento: Herida
        if (p.src && p.src.type === 'psychic' && X.psyProjHit) X.psyProjHit(pl, p, e, sk, now);   // Psíquico: onda que se parte, orbe que estalla
        if (p.drain) pl.heal(p.drain);
        if (p.leech) pl.heal(dressed.dmg * p.leech);
        afterHit(pl, e, p.src);
        if (p.orb && p.src && p.src.hold && X.spinHold) X.spinHold(pl, p, e);            // Giro Fuego: la llama prende al enemigo
        if (p.src && p.src.unbalance && !e.dead) cancelFoe(e);
        if (p.tri != null && X.triHit) X.triHit(pl, p, e, sk);                                // Triataque: quema, paraliza o congela
        if (p.src && p.src.seekAttacker && G.FX.angerHit) G.FX.angerHit(e.x, e.y - (e.bodyH || 20) * 0.5);   // Desquite: la vena de rabia en el golpeado
        if (p.src && p.src.carry && p.swiftSet && X.swiftCarry) X.swiftCarry(pl, p, e);       // Rapidez evolucionada: sigue al siguiente más lejano
        if (p.src && (p.src.flinch || p.src.crossCut || p.src.critSplit) && X.flyHit) X.flyHit(pl, p, e, crit, now);
        if (p.splinter) splinterHit(pl, p, e, src);
        if (p.flame && !e.dead) hit(pl, e, p.dmg * 0.6, p.color, 0, -1, 0, src);
        if (p.src && p.src.type === 'poison' && X.poisonHit) X.poisonHit(pl, p, e, sk);      // Veneno: salpicadura, corrosión, estallidos
        if (p.src && p.src.star && X.fireStar) X.fireStar(pl, p, e);                          // Ascuas evolucionada: estrella de fuego
        if (p.src && p.src.seekFew && p.src.magnet && X.steelMark) X.steelMark(p.owner || pl, p.src, [e]);

        if (p.src && p.src.leap && X.dragonLeap && X.dragonLeap(pl, p, e)) break;          // Pulso Dragón: salta al siguiente más herido
        if (!p.orb && rebound(p, e)) break;
        if (p.kissBack && !p.back && X.kissHit) { X.kissHit(pl, p, e); break; }       // Beso Drenaje: vuelve a ti y la cura llega con él
        if (p.src && p.src.venomPierce && p._wp) { p._wp = false; continue; }              // Púa Nociva: el enemigo ya estaba envenenado: no gasta perforación
        if (!p.orb) {
          if (p.pierce > 0) { p.pierce--; }
          else if (p.boom && !p.back) {            // perforación agotada: da la vuelta
            p.back = true; p.hits = new Set(); p.pierce = p.pierce0 | 0;
            if (p.onTurn) p.onTurn(p);
            G.FX.burst(p.x, p.y - G.LIFT, p.color, 4, 70);
            break;
          } else {
            if (p.src && p.src.shard && X.mirrorShard) X.mirrorShard(p.owner || pl, p, e);   // Disparo Espejo evolucionado: el último salto estalla
            if (p.src && p.src.acidBurst && X.acidBurst) X.acidBurst(pl, p, e);            // Bomba Ácida evolucionada: último salto = lluvia ácida
            impactEnd(pl, p, e);
            popBubble(p);
            G.FX.burst(p.x, p.y - G.LIFT, p.color, 5, 80);
            projectiles.splice(i, 1);
            break;
          }
        }
      }
      } finally { G.FX.popTeamFx(); }
    }

    // --- contacto enemigo <-> jugador ---
    if (pl.dead) return;
    const touchArea = G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1;
    for (const e of G.EnemyMgr.queryCircle(pl.x, pl.y, pl.r + 40 * touchArea)) {
      if (e.finale) continue;
      const reach = e.r * touchArea + pl.r;
      if (G.U.dist2(e.x, e.y, pl.x, pl.y) > reach * reach) continue;
      if (e.touchCd > 0 || e.behavior === 'thief' || e.stunT > 0) continue;
      e.touchCd = 0.55;
      e.strike(pl);
      const was = pl.invuln;
      const wk = G.TypeStatus ? G.TypeStatus.outgoingMul(e) : 1;
      if (was <= 0 && X.noteFoe) X.noteFoe(pl, e);                           // Desquite: quién te golpea
      pl.hurt(e.dmg * wk, e.atkType, e.champ === 'pierce', e.cat);
      if (was <= 0) bounce(pl, e.dmg, e);
      const thorn = (pl.thorns || 0) + (typeof pl.hasItem === 'function' && pl.hasItem('rockyhelmet') ? 15 + pl.level * 4 : 0);
      if (thorn > 0) {
        const hd = thorn;
        e._credit = pl;
        try { e.hurt(hd, '#9aa6b5', e.x - pl.x, e.y - pl.y, 80); }
        finally { e._credit = null; }
        if (G.DmgMeter) G.DmgMeter.note(pl, 'contact', hd);
      }
      if (pl.abil && pl.abil.contact && !pl.dead && !e.dead) pl.abil.contact(pl, e);
      const [nx, ny] = G.U.norm(e.x - pl.x, e.y - pl.y);
      e.kx += nx * 150; e.ky += ny * 150;
    }
  }

  function jetReach(pl, m) {
    return jetMetrics(pl, m, G.VFX.forMove(m)).len;
  }

  /** Lo que necesitan los módulos combat-<tipo>.js (helpers del motor; `ghost` es de lectura, en vivo). */
  const ctx = {
    castLook, rad, wid, sz, foes, allFoes, hit, segDist2, payload, shots, fields, pending, cancelFoe, radMul, shotSpd, shotHome, reach, statusK, blast, spotFor,
    launch, run, meleeStrike, inArc, QSTEP, pierceOf, dressHit, afterHit, alongAim,
    get ghost() { return ghost; }
  };
  // `fieldTick: { kind: fn(f, dt) → true si el campo acaba }`: campos propios de un tipo (se suman, no se pisan).
  function register(fns) {
    for (const k in fns) {
      if (k === 'fieldTick') Object.assign(FIELD_TICK, fns[k]);
      else X[k] = fns[k];
    }
  }

  return { tick, resolve, ghostCast, ghostOrbit, updateFields, drawGroundFields, drawAirFields, clearFields,
           jetReach, sweepLeft, ctx, register,
           onHurt: (pl, d) => { if (X.hurtHook) X.hurtHook(pl, d); },                      // player.hurt: Revancha, prioridad, contragolpe (Normal)
           gritAdd: (pl, n) => { if (X.gritAdd) X.gritAdd(pl, n); },                         // buffs.js: Tambor
           decoyFor: (e, tgt) => (X.decoyFor ? X.decoyFor(e, tgt) : tgt),                    // enemy.js: a quién persigue
           decoyFrom: (pl, x, y, life, lure) => { if (X.decoyFrom) X.decoyFrom(pl, x, y, life, lure); },   // net/coop.js: boneco de un invitado
           rootAdd: (pl, sk) => (X.rootAdd ? X.rootAdd(pl, sk) : 0),                      // type-status.js: Chapoteo Lodo suma Anclado por golpe
           confAdd: (pl, sk) => (X.confAdd ? X.confAdd(pl, sk) : 0),                      // type-status.js: Paz Mental suma Confusión por golpe
           confDurAdd: pl => (X.confDurAdd ? X.confDurAdd(pl) : 0),                       // type-status.js: Masa Cósmica / Mente abierta alargan la Confusión
           desvario: (e, hc) => { if (X.desvario) X.desvario(e, hc); },                   // type-status.js: la Confusión llega a 6
           desvTick: (e, dt) => { if (X.desvTick) X.desvTick(e, dt); },                   // type-status.js: estalla cada 0,6 s
           blazeDeath: e => { if (X.blazeDeath) X.blazeDeath(e); },                       // Enemy.die(): Incendio
           combustFrom: (pl, e, k, credit) => { if (X.combustNow) X.combustNow(pl, e, k, credit); },   // net/coop.js: Combustión pedida por un cliente
           get fieldCount() { return fields.length; } };
})();
