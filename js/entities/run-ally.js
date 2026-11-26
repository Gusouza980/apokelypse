/* ============ run-ally.js — ayudante capturado en la run (solo) ============
 * Misma interfaz de combate que G.Player, sin vida ni muerte.
 */
G.RunAlly = class RunAlly {
  constructor(dex, meta = {}) {
    const mon = G.DEX_BY[dex];
    if (!mon) throw new Error('RunAlly: dex ' + dex);
    this.mon = mon;
    this.dex = mon.dex;
    this.shiny = false;
    this.shinyWanted = false;
    this.anim = new G.Sprites.Animator(mon.dex, 1, false);
    this.x = 0;
    this.y = 0;
    this.r = G.Sprites.bodyRadius(mon.dex);
    this.bodyH = G.Sprites.bodyHeight(mon.dex);
    this.dead = false;
    this.remote = false;
    this.iv = meta.iv || (G.IVs ? G.IVs.roll() : null);
    this.traitId = meta.traitId || null;
    this.allyRarity = meta.allyRarity || null;
    this.allyTraits = Array.isArray(meta.allyTraits) ? meta.allyTraits.slice() : [];
    this.slotIndex = meta.slotIndex | 0;

    const root = G.Evo ? G.Evo.rootOf(mon.dex) : mon.dex;
    const perks = G.Upgrades.perks(G.WeekEvent && G.WeekEvent.running() ? {} : G.DB.upgradesOf(root));   // evento: sin mejoras
    const st = G.U.playStats(mon, false, this.iv, false);
    this.maxHp = st.hp;
    this.hp = this.maxHp;
    this.baseSpd = st.spd * 0.92;
    this.baseAtk = st.atk;
    this.basePa = st.pa != null ? st.pa : st.atk;
    this.baseSa = st.sa != null ? st.sa : st.atk;
    this.df = st.df || 75;
    this.sd = st.sd || 75;

    this.atkMul = perks.atkMul || 1;
    this.spdMul = perks.spdMul || 1;
    this.cdMul = perks.cdMul || 1;
    this.dmgReduce = 0;
    this.regenFlat = 0;
    this.magnet = 1;
    this.xpMul = 1;
    this.coinMul = 1;
    this.dotDmgMul = 1;
    this.dotCdMul = 1;
    this.infestAdd = perks.infestAdd || 0;
    this.infestSpreadMul = perks.infestSpreadMul != null ? perks.infestSpreadMul : 0.6;
    this.multiAdd = perks.multiAdd || 0;
    this.radiusMul = perks.radiusMul || 1;
    this.meleeReachMul = perks.meleeReachMul || 1;
    this.countAdd = perks.countAdd || 0;
    this.orbitAdd = 0;
    this.shotSpdMul = 1;
    this.critChance = 0;

    this.maxDmg = 2 + (perks.slotsDmg || 0);
    this.maxBuf = 2 + (perks.slotsBuf || 0);
    this.maxStat = 3 + (perks.slotsStat || 0);
    this.dmgMoves = [];
    this.bufMoves = [];
    this.statLoad = {};
    this.statsTaken = {};
    this.buffs = G.Buffs ? G.Buffs.emptyBuffs() : {
      atk: { n: 0, t: 0, amount: 0 },
      patk: { n: 0, t: 0, amount: 0 },
      satk: { n: 0, t: 0, amount: 0 },
      spd: { n: 0, t: 0, amount: 0 },
      def: { n: 0, t: 0, amount: 0 },
      regen: { n: 0, t: 0, amount: 0 },
      typeBoost: {},
      defType: {}
    };
    this.buffSrc = {};
    this.traitAtkType = {};
    this.traitDefType = {};
    this.traitHoming = 0;
    this.traitReflect = 0;
    this.traitShotSlow = 0;
    this.traitTokens = 0;
    this.masteryOn = false;
    this.masteryType = (mon.types || [])[0] || null;
    this.masteryBy = null;
    this.masteryDmg = 0;
    this.masterySe = 0;
    this.masteryCdr = 0;
    this.masteryCrit = 0;
    this.item = null;
    this.dmgDealt = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = G.Player.xpFor(1);
    this.evoDone = {};
    this.aim = Math.PI / 2;
    this.moveAngle = Math.PI / 2;
    this.target = null;
    this.walking = false;
    this._castAnimT = 0;
    this.loadBase = null;

    RunAlly.rollLoadout(this);
    this.snapshotLoad();
    this.rebuildLoad();
    this.armMoves();
  }

  static rollLoadout(a) {
    const pool = G.Moves.poolFor(a.mon);
    const dmgPool = pool.filter(id => G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind !== 'buff');
    const bufPool = pool.filter(id => G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff');
    for (const id of G.U.pickN(dmgPool, a.maxDmg)) a.addMove(id);
    for (const id of G.U.pickN(bufPool, a.maxBuf)) a.addMove(id);
  }

  get types() { return this.mon.types; }
  get moves() { return this.dmgMoves.concat(this.bufMoves); }
  allMoves() { return this.dmgMoves.concat(this.bufMoves); }
  hasMove(id) { return this.allMoves().some(m => m.id === id); }
  bagOf(id) { return (G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff') ? this.bufMoves : this.dmgMoves; }
  capOf(id) { return (G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff') ? this.maxBuf : this.maxDmg; }

  addMove(id) {
    if (this.hasMove(id) || !G.Moves.BY_ID[id]) return false;
    const bag = this.bagOf(id);
    if (bag.length >= this.capOf(id)) return false;
    const inst = G.Moves.instance(id, 1);
    inst.since = G.Game && G.Game.st ? G.Game.st.time : 0;
    bag.push(inst);
    return true;
  }

  /** Cooldown lleno al nacer: instance() sale con t:0 y dispararía todo el loadout en el primer tick. */
  armMoves() {
    for (const m of this.allMoves()) {
      const cdMin = G.Mastery ? G.Mastery.CD_TIME_MIN : 0.1;
      const mul = G.Mastery ? G.Mastery.moveCdMul(this, m) : Math.max(0.25, this.cdMul || 1);
      m.t = Math.max(cdMin, (m.cd || cdMin) * mul);
    }
  }

  /** Cascabel Concha vive en el jugador; el aliado sólo evita el TypeError de Combat.hit. */
  onDealt() {}
  hasItem() { return false; }

  snapshotLoad() {
    this.loadBase = {
      atkMul: this.atkMul, spdMul: this.spdMul, cdMul: this.cdMul,
      dmgReduce: this.dmgReduce, regenFlat: this.regenFlat, magnet: this.magnet,
      xpMul: this.xpMul, radiusMul: this.radiusMul, countAdd: this.countAdd,
      maxHp: this.maxHp, coinMul: this.coinMul, shotSpdMul: this.shotSpdMul || 1
    };
  }

  rebuildLoad() {
    const b = this.loadBase;
    if (!b) return;
    this.atkMul = b.atkMul; this.spdMul = b.spdMul; this.cdMul = b.cdMul;
    this.dmgReduce = b.dmgReduce; this.regenFlat = b.regenFlat; this.magnet = b.magnet;
    this.xpMul = b.xpMul; this.radiusMul = b.radiusMul; this.countAdd = b.countAdd;
    this.maxHp = b.maxHp; this.coinMul = b.coinMul; this.shotSpdMul = b.shotSpdMul || 1;
    for (const s of G.LevelUp.STATS) {
      if (s.id === 'heal') continue;
      const n = this.statLoad[s.id] || 0;
      for (let i = 0; i < n; i++) s.apply(this);
    }
  }

  takeStat(s) {
    if (!s || s.id === 'heal') return false;
    const n = this.statLoad[s.id] || 0;
    if (n > 0) {
      if (s.max && n >= s.max) return false;
      s.apply(this);
      this.statLoad[s.id] = n + 1;
      this.statsTaken[s.id] = n + 1;
      return true;
    }
    if (Object.keys(this.statLoad).length >= this.maxStat) return false;
    s.apply(this);
    this.statLoad[s.id] = 1;
    this.statsTaken[s.id] = 1;
    return true;
  }

  cast(m) {
    const anim = { melee: 'Attack', beam: 'Shoot', projectile: 'Shoot', nova: 'Attack', pulse: 'Attack',
      aura: 'Charge', buff: 'Charge', orbit: 'Charge', boomerang: 'Shoot', chain: 'Shoot',
      mine: 'Charge', meteor: 'Charge', turret: 'Charge', dash: 'Attack', trail: 'Walk', cone: 'Shoot',
      charge: 'Charge', homing: 'Shoot', bounce: 'Shoot', sweep: 'Shoot', spin: 'Attack', quake: 'Attack',
      vortex: 'Charge', shove: 'Attack', stun: 'Shoot', gust: 'Attack', sting: 'Attack' }[m.kind] || 'Attack';
    const SND = { boomerang: 'projectile', chain: 'beam', mine: 'nova', meteor: 'nova', turret: 'buff',
      dash: 'melee', trail: 'aura', cone: 'projectile', charge: 'beam', homing: 'projectile',
      bounce: 'projectile', sweep: 'beam', spin: 'melee', quake: 'nova', vortex: 'aura', shove: 'melee', stun: 'beam', pulse: 'nova',
      gust: 'projectile', sting: 'melee' };
    if (m.kind !== 'trail') G.Audio.sfx('shot', { kind: SND[m.kind] || m.kind, type: m.type });
    if (m.kind === 'trail') return;
    if (this._castAnimT > 0) return;
    if (this.anim.busy() && this.anim.progress() < 0.65) return;
    this._castAnimT = 0.2;
    const meta = G.Sprites.animMeta(this.dex, anim);
    const len = meta ? meta.d.reduce((a, b) => a + b, 0) / 60 : 0.4;
    const cdMin = G.Mastery ? G.Mastery.CD_TIME_MIN : 0.1;
    const mul = G.Mastery ? G.Mastery.moveCdMul(this, m) : Math.max(0.25, this.cdMul || 1);
    const cd = Math.max(cdMin, m.cd * mul);
    this.anim.play(anim, { speed: Math.max(1, len / (cd * 0.9)) });
  }

  monoType(type) { return this.mon.types.length === 1 && type === this.mon.types[0]; }
  get atk() { return this.baseAtk * this.atkMul * (1 + this.buffs.atk.n * this.buffs.atk.amount); }
  atkFor(m) {
    const cat = m && m.cat;
    const b = cat === 'physical' ? this.buffs.patk : cat === 'special' ? this.buffs.satk : null;
    const fitMon = { pa: this.basePa, sa: this.baseSa, atk: this.baseAtk };
    let n = this.atk * G.Stats.fit(fitMon, cat) * (b ? 1 + b.n * b.amount : 1) * (m && this.monoType(m.type) ? G.Player.MONO_K : 1);
    if (m && this.traitAtkType[m.type]) n *= 1 + this.traitAtkType[m.type];
    const eff = (G.Trainer.run && G.Trainer.run.allyEff) || 0.50;
    return n * eff;
  }

  get spd() { return this.baseSpd * this.spdMul * (1 + this.buffs.spd.n * this.buffs.spd.amount); }
  get reductionRaw() { return this.dmgReduce + this.buffs.def.n * this.buffs.def.amount; }
  get reduction() { return Math.min(0.8, this.reductionRaw); }
  get regen() { return this.regenFlat + this.buffs.regen.n * this.buffs.regen.amount; }
  addBuff(stat, amount, dur, maxStacks) {
    if (G.Buffs) {
      G.Buffs.cast(this, { id: '_' + stat, stat, amount, dur, stacks: maxStacks | 0, type: 'normal' });
      return;
    }
    const b = this.buffs[stat];
    if (!b) return;
    b.amount = amount;
    b.n = Math.min(maxStacks, b.n + 1);
    b.t = dur;
  }
  addMaxHp(amount) { this.maxHp += amount; this.hp += amount; }
  heal(amount) { this.hp = Math.min(this.maxHp, this.hp + amount); }
  cy() { return this.y; }

  evolveTo(dex) {
    const next = G.DEX_BY[dex];
    if (!next || next.dex === this.dex) return;
    const hpRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    const oldBase = G.U.playStats(this.mon, false, this.iv, false);
    this.mon = next;
    this.dex = next.dex;
    const st = G.U.playStats(next, false, this.iv, false);
    const dHp = st.hp - oldBase.hp;
    this.maxHp += dHp;
    if (this.loadBase) this.loadBase.maxHp += dHp;
    this.hp = Math.max(1, hpRatio * this.maxHp);
    this.baseAtk = st.atk;
    this.basePa = st.pa != null ? st.pa : st.atk;
    this.baseSa = st.sa != null ? st.sa : st.atk;
    this.df = st.df || 75;
    this.sd = st.sd || 75;
    this.baseSpd = st.spd * 0.92;
    this.r = G.Sprites.bodyRadius(next.dex);
    this.bodyH = G.Sprites.bodyHeight(next.dex);
    const dir = this.anim ? this.anim.dir : 0;
    this.anim = new G.Sprites.Animator(next.dex, 1, false);
    this.anim.dir = dir;
  }

  gainXp(amount) {
    this.xp += amount;
    if (!isFinite(this.xp)) this.xp = 0;
    let leveled = 0;
    while (this.xp >= this.xpNext && leveled < 500) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = G.Player.xpFor(this.level);
      leveled++;
      if (Math.random() < 0.3 && G.RunAllies) G.RunAllies.levelRandomSkill(this);
    }
    return leveled;
  }

  /** Alcance de ataque más corto de sus golpes de daño: define a qué distancia se planta frente al enemigo. */
  attackReach() {
    const reach = G.Combat && G.Combat.ctx && G.Combat.ctx.reach;
    let best = Infinity;
    if (reach) for (const m of this.dmgMoves) {
      if (G.RunAlly.SELF_KINDS.includes(m.kind)) continue;   // no necesitan acercarse al enemigo
      const r = reach(m, this);
      if (r > 0 && r < best) best = r;
    }
    return isFinite(best) ? best : 120;
  }

  /** Enemigo más cercano a él (no al jugador), sin salirse de la correa del jugador. */
  pickTarget(pl) {
    const A = G.RunAlly.AI;
    let best = null, bd = A.ACQUIRE * A.ACQUIRE;
    for (const e of G.EnemyMgr.queryCircle(this.x, this.y, A.ACQUIRE)) {
      if (e.dead || e.capturable || e.remote) continue;
      const cy = e.cy ? e.cy() : e.y;
      if (G.U.dist2(pl.x, pl.y, e.x, cy) > A.TARGET_LEASH * A.TARGET_LEASH) continue;
      const d = G.U.dist2(this.x, this.y, e.x, cy);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** Salta junto al jugador, en un sitio libre (arena, grieta, jefe, correa rota…). */
  teleportTo(pl, quiet) {
    const base = this.slotIndex === 0 ? Math.PI * 0.75 : Math.PI * 0.25;   // detrás-izq / detrás-der (y hacia abajo)
    let nx = pl.x, ny = pl.y;
    let found = false;
    for (let i = 0; i < 8 && !found; i++) {
      const ang = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.7;
      const dist = 44 + (i >> 2) * 22;
      const x = pl.x + Math.cos(ang) * dist, y = pl.y + Math.sin(ang) * dist;
      if (G.World.isFree(x, y, this.r)) { nx = x; ny = y; found = true; }
    }
    if (!quiet && G.FX && G.FX.ring) G.FX.ring(this.x, this.y, 6, 60, '#7dffb0', 0.4, 3);
    this.x = nx; this.y = ny;
    if (!found) G.World.collide(this);
    this.vx = this.vy = 0;
    this.target = null;
    this.aiMode = 'idle';
    this.wanderT = 0.6;
    this.unseenT = 0;
    this.scanT = 0.1 + 0.07 * this.slotIndex;
    if (!quiet && G.FX && G.FX.ring) G.FX.ring(this.x, this.y, 6, 80, '#7dffb0', 0.55, 4);
  }

  /** Mueve hacia (tx,ty) con velocidad suave; `mul` escala la marcha. Devuelve la distancia que quedaba. */
  steerTo(tx, ty, mul, dt) {
    const d = G.U.dist(this.x, this.y, tx, ty);
    let wx = 0, wy = 0;
    if (d > 2) {
      const [nx, ny] = G.U.norm(tx - this.x, ty - this.y);
      const sp = this.spd * mul * Math.min(1, d / 24);
      wx = nx * sp; wy = ny * sp;
    }
    this.vx = G.U.damp(this.vx, wx, 9, dt);
    this.vy = G.U.damp(this.vy, wy, 9, dt);
    return d;
  }

  /** IA: caza lo que tiene cerca, vaga cuando no hay nada y nunca se aleja del jugador. */
  think(pl, dt) {
    const A = G.RunAlly.AI;
    if (this.vx == null) { this.vx = this.vy = 0; this.aiMode = 'idle'; this.wanderT = 0.5; this.scanT = 0; this.unseenT = 0; }
    let dPl = G.U.dist(this.x, this.y, pl.x, pl.y);

    // Fuera de vista (con el jugador a la vista) o demasiado lejos: se teletransporta a su lado.
    if (G.Camera && G.Camera.sees(pl.x, pl.y, 0) && !G.Camera.sees(this.x, this.y, 0)) this.unseenT += dt;
    else this.unseenT = 0;
    if (dPl > A.TELEPORT_DIST || this.unseenT > A.UNSEEN_T) { this.teleportTo(pl); dPl = G.U.dist(this.x, this.y, pl.x, pl.y); }

    // Objetivo propio (a 4 Hz).
    this.scanT -= dt;
    if (this.target && (this.target.dead || this.target.capturable)) this.target = null;
    if (this.scanT <= 0) {
      this.scanT = 0.25 + 0.06 * this.slotIndex;
      this.target = this.pickTarget(pl);
    }
    const tg = dPl > A.LEASH ? null : this.target;

    const spdFollow = Math.max(pl.spd || 0, this.spd) / Math.max(1, this.spd);
    let moving = false;
    if (dPl > A.LEASH) {
      // Correa: vuelve con el jugador, más rápido cuanto más lejos.
      this.aiMode = 'follow';
      const off = this.slotIndex === 0 ? -38 : 38;
      this.steerTo(pl.x + off, pl.y + 22, spdFollow * (dPl > A.LEASH * 1.3 ? 1.6 : 1.25), dt);
      moving = true;
    } else if (tg) {
      this.aiMode = 'chase';
      const cy = tg.cy ? tg.cy() : tg.y;
      const dT = G.U.dist(this.x, this.y, tg.x, cy);
      const stand = Math.max(24, this.attackReach() * 0.75 + (tg.r || 0) * 0.5);
      if (dT > stand) {
        // Destino: punto a `stand` del enemigo, recortado a la correa del jugador.
        let tx = tg.x - (tg.x - this.x) / dT * stand, ty = cy - (cy - this.y) / dT * stand;
        const dd = G.U.dist(tx, ty, pl.x, pl.y);
        if (dd > A.LEASH * 0.92) { tx = pl.x + (tx - pl.x) / dd * A.LEASH * 0.92; ty = pl.y + (ty - pl.y) / dd * A.LEASH * 0.92; }
        this.steerTo(tx, ty, spdFollow * 1.05, dt);
        moving = true;
      } else {
        this.steerTo(this.x, this.y, 0, dt);
      }
      this.aim = Math.atan2(cy - this.y, tg.x - this.x);
    } else {
      // Vagar cerca del jugador, con pausas.
      this.wanderT -= dt;
      if (this.aiMode !== 'wander' && this.aiMode !== 'idle') { this.aiMode = 'idle'; this.wanderT = 0.3; }
      if (this.wanderT <= 0) {
        if (this.aiMode === 'wander') { this.aiMode = 'idle'; this.wanderT = 0.8 + Math.random() * 1.8; }
        else {
          const ang = Math.random() * Math.PI * 2, r = A.WANDER_MIN + Math.random() * (A.WANDER_MAX - A.WANDER_MIN);
          this.wanderX = pl.x + Math.cos(ang) * r;
          this.wanderY = pl.y + Math.sin(ang) * r;
          this.aiMode = 'wander';
          this.wanderT = 1.5 + Math.random() * 2;
        }
      }
      if (this.aiMode === 'wander') {
        const d = this.steerTo(this.wanderX, this.wanderY, 0.6 * spdFollow, dt);
        if (d < 8) { this.aiMode = 'idle'; this.wanderT = 0.8 + Math.random() * 1.8; }
        else moving = true;
      } else {
        this.steerTo(this.x, this.y, 0, dt);
        if (dPl > A.WANDER_MAX + 30) this.wanderT = 0;   // se pasó del radio: elige punto de vuelta ya
      }
      if (moving) this.aim = Math.atan2(this.vy, this.vx);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    G.World.collide(this);
    const sp2 = this.vx * this.vx + this.vy * this.vy;
    this.walking = moving && sp2 > 9;
    if (this.walking) this.moveAngle = Math.atan2(this.vy, this.vx);
    if (tg) this.anim.dir = G.Sprites.dirFromAngle(this.aim);
    else if (this.walking) this.anim.dir = G.Sprites.dirFromAngle(this.moveAngle);
    else if (pl.anim && dPl < 60) this.anim.dir = pl.anim.dir;
    this.anim.loop(this.walking ? 'Walk' : 'Idle', this.walking ? Math.max(0.6, Math.sqrt(sp2) / 110) : 1);
    this.anim.update(dt);
    if (this._castAnimT > 0) this._castAnimT -= dt;
    if (G.Buffs) G.Buffs.tick(this, dt);
    if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
  }

  draw(ctx) {
    if (G.Buffs) G.Buffs.drawAura(ctx, this);
    const cy = this.y - this.bodyH;
    const ivPerfect = G.IVs && G.IVs.isPerfect(this.iv);
    this.drawPartnerRing(ctx);
    this.anim.draw(ctx, this.x, cy, { ivPerfect });
    this.drawPartnerMark(ctx);
  }

  /** Aro verde pulsante en el suelo: el jugador reconoce a su ayudante de un vistazo. */
  drawPartnerRing(ctx) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 380 + this.slotIndex * 1.7);
    const rx = Math.max(14, this.r + 6 + pulse * 2), ry = rx * 0.42;
    ctx.save();
    ctx.translate(this.x, this.y - this.bodyH + 2);   // el sprite se dibuja en y - bodyH: ahí están sus pies
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(125,255,176,0.14)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(125,255,176,' + (0.7 + pulse * 0.3).toFixed(2) + ')';
    ctx.stroke();
    ctx.restore();
  }

  /** Pequeña flecha verde sobre la cabeza (mismo estilo que la flecha de captura). */
  drawPartnerMark(ctx) {
    const bob = Math.sin(performance.now() / 260 + this.slotIndex) * 2;
    ctx.save();
    ctx.translate(this.x, this.y - this.bodyH * 2 - 10 + bob);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-5, -3);
    ctx.lineTo(5, -3);
    ctx.closePath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#7dffb0';
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
};

/** Ajustes de la IA del ayudante (px y segundos). */
G.RunAlly.SELF_KINDS = ['orbit', 'aura', 'nova', 'pulse', 'mine', 'turret', 'trail', 'buff'];
G.RunAlly.AI = {
  LEASH: 260,          // más allá de esto sólo piensa en volver con el jugador
  TELEPORT_DIST: 420,  // y si pasa de aquí, salta a su lado
  UNSEEN_T: 0.4,       // segundos fuera de pantalla antes de saltar
  ACQUIRE: 300,        // radio en que busca enemigos (desde él)
  TARGET_LEASH: 380,   // no persigue enemigos a más de esto del jugador
  WANDER_MIN: 70,
  WANDER_MAX: 180
};
