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
    const perks = G.Upgrades.perks(G.DB.upgradesOf(root));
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

  follow(pl, dt) {
    const off = this.slotIndex === 0 ? -38 : 38;
    const tx = pl.x + off;
    const ty = pl.y + 22;
    const d = G.U.dist(this.x, this.y, tx, ty);
    const spd = Math.max(pl.spd || 0, this.spd);
    const catchUp = d > 48 ? 1.6 : d > 24 ? 1.25 : 1;
    this.walking = d > 3 || !!pl.walking;
    if (d > 1) {
      const step = Math.min(d, spd * catchUp * dt);
      const [nx, ny] = G.U.norm(tx - this.x, ty - this.y);
      this.x += nx * step;
      this.y += ny * step;
      this.anim.dir = G.Sprites.dirFromAngle(Math.atan2(ny, nx));
    } else if (pl.anim) {
      this.anim.dir = pl.anim.dir;
    }
    this.anim.loop(this.walking ? 'Walk' : 'Idle', this.walking ? (pl.baseSpd || 110) / 110 : 1);
    this.anim.update(dt);
    if (this._castAnimT > 0) this._castAnimT -= dt;
    if (G.Buffs) G.Buffs.tick(this, dt);
    if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
  }

  draw(ctx) {
    if (G.Buffs) G.Buffs.drawAura(ctx, this);
    const cy = this.y - this.bodyH;
    const ivPerfect = G.IVs && G.IVs.isPerfect(this.iv);
    this.anim.draw(ctx, this.x, cy, { ivPerfect });
  }
};
