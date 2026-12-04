/* ============ player.js — el Pokémon que controlas ============
 * (x, y) son los PIES. Todos los movimientos de daño y de potenciador
 * equipados se lanzan a la vez, cada uno con su recarga. Hay tres tipos de
 * hueco (ataque / potenciador / mejora). Cada disparo reproduce la animación
 * de ataque de Mundo Misterioso que le toca (Attack, Shoot o Charge).
 */
G.Player = class Player {
  /**
   * @param mon   entrada de G.DEX
   * @param perks mejoras permanentes ya resueltas (ver data/upgrades.js)
   */
  constructor(mon, perks = {}, shiny = false, skin = '') {
    this.mon = mon;
    this.dex = mon.dex;
    this.shinyWanted = !!shiny;
    this.form = '';
    this.skin = typeof skin === 'string' ? skin : '';
    this._megaMul = 1;
    this.megaKills = 0;
    this.megaStone = null;
    this.shiny = shiny && G.Sprites.hasShiny(mon.dex);
    this.anim = new G.Sprites.Animator(mon.dex, 1, this.shiny, this.skin);
    this.syncPackScale();
    this.x = 0; this.y = 0;
    this.evoDone = {};

    this.atkMul = perks.atkMul || 1;
    this.spdMul = perks.spdMul || 1;
    this.cdMul = perks.cdMul || 1;
    this.dmgReduce = perks.dmgReduce || 0;
    this.regenFlat = perks.regen || 0;
    const tr = G.Trainer && G.Trainer.run;
    this.magnet = 78 * ((tr && tr.magnetMul) || 1);
    this.xpMul = perks.xpMul || 1;
    this.coinMul = (tr && tr.coinMul) || 1;
    this.dotDmgMul = perks.dotDmgMul || 1;
    this.dotCdMul = perks.dotCdMul == null ? 1 : perks.dotCdMul;
    this.infestAdd = perks.infestAdd || 0;
    this.infestSpreadMul = perks.infestSpreadMul != null ? perks.infestSpreadMul : 0.6;
    this.multiBase = perks.multiAdd || 0;
    this.multiAdd = this.multiBase;
    this.leafShield = 0; this.leafShieldT = 0;
    this.radiusMul = perks.radiusMul || 1;
    this.meleeReachMul = perks.meleeReachMul || 1;
    this.countAdd = perks.countAdd || 0;
    this.orbitAdd = 0;
    this.turretAdd = 0;
    this.vortexAdd = 0;
    this.mindOpen = 0;
    this.meteorAdd = 0;
    this.toxAdd = 0;
    this.blazeAdd = 0;
    this.nitroN = 0; this.nitroT = 0;
    this.tireT = 0;                       // Dragón: cansancio del Enfado (−15 % de velocidad)
    this.shedN = 0; this.shedT = 0;       // Dragón: Muda de la Ráfaga Escamas (+6 % velocidad, −5 % defensa por acumulación)
    this.frenzyOn = false; this.frenzyN = 0; this.frenzyT = 0;   // Dragón: «Frenesí» (syn_frenzy)
    this.shotSpdMul = 1;
    this.allyLearnMoves = new Set();
    this.synMine = 1;
    this.synMineDmg = 1;
    this.synDash = false;
    this.synAura = 1;
    this.synCover = 0;
    this.metro = 0;
    this.gemType = null;
    this.gemT = 0;
    this._evtMag = false;

    this.masteryOn = !(G.Tiers && G.Tiers.run && G.Tiers.run.pvp);
    const st = G.U.playStats(mon, this.shinyWanted, null, this.masteryOn);
    this.maxHp = st.hp + (perks.hp || 0);
    this.hp = this.maxHp;
    this.baseSpd = st.spd;
    this.baseAtk = st.atk;
    this.basePa = st.pa != null ? st.pa : st.atk;
    this.baseSa = st.sa != null ? st.sa : st.atk;
    this.df = st.df || 75;
    this.sd = st.sd || 75;

    this.dashLock = false;     // T: no lanza movimientos kind dash
    this.dmgMoves = [];        // ataques que hacen daño
    this.bufMoves = [];        // potenciadores
    this.statTiers = {};       // id de mejora -> tier de cada stack
    this.statLoad = {};        // id de mejora de run -> stacks (sin Baya Zidra)
    this.maxDmg = 2 + (perks.slotsDmg || 0);
    this.maxBuf = 2 + (perks.slotsBuf || 0);
    this.maxStat = 3 + (perks.slotsStat || 0);
    this.loadBase = null;      // stats de combate al empezar (para reconstruir al sustituir)
    this._castAnimT = 0;       // no reiniciar la animación en cada disparo si hay muchos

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

    this.level = 1;
    this.xp = 0;
    this.xpNext = Player.xpFor(1);
    this.kills = 0;
    this.bosses = 0;
    this.rerolls = 0;          // veces que ha cambiado las cartas de nivel en esta run
    this.rerollBonus = (tr && tr.rerolls) || 0;
    this.rerollTok = 0;        // cambios extra soltados por jefes
    this.bans = 0;             // veces que ha vetado una carta en esta run
    this.banBonus = (tr && tr.bans) || 0;
    this.banTok = 0;           // vetos extra soltados por jefes
    this.critChance = perks.crit || 0;       // probabilidad de golpe crítico (Mejoras)
    this.traitAtkType = {};
    this.traitDefType = {};
    this.masteryType = (mon.types || [])[0] || null;
    this.masteryBy = null;
    this.masteryDmg = 0;
    this.masterySe = 0;
    this.masteryCdr = 0;
    this.masteryCrit = 0;
    this.traitHoming = 0;
    this.traitReflect = 0;
    this.traitShotSlow = 0;
    this.traitTokens = 0;
    this.banned = new Set();                 // movimientos vetados en esta run (no vuelven a salir)
    this.coins = 0;            // monedas recogidas en esta run
    this.pumpkins = 0;         // calabazas del evento, en esta run (0 si no hay evento)
    this.candy = 0;            // Bastões de Doce (evento de Natal), en esta run
    this.t1 = 0; this.t10 = 0; // tickets del gacha recogidos en esta run
    this.dmgDealt = 0;
    this.fxDmg = { burn: 0, poison: 0, contact: 0, infest: 0 };

    this.invuln = 0;
    this.flash = 0;
    this.aim = Math.PI / 2;
    this.moveAngle = Math.PI / 2;
    this.walking = false;
    this.inLiquid = false;
    this.lavaTick = 0;
    this.attackFace = 0;       // tiempo que sigue mirando al objetivo tras atacar
    this.dead = false;
    this.eliminated = false;
    this.power = null;         // poder de altar activo: { def, t, dur }
    this.slowT = 0;            // pegado por una trampa
    this.grit = 0; this.gritT = 0;          // Normal: Revancha (acumulaciones y tiempo que le queda)
    this.extremeT = 0; this.spinT = 0;      // Normal: velocidad extra de Velocidad Extrema y Giro Rápido
    this.items = [];           // objetos equipados (data/items.js), hasta maxItems por run
    this.physMul = 1; this.specMul = 1;   // daño con ataques físicos / especiales (objetos)
    this.seMul = 1;            // daño extra si el golpe es supereficaz (objetos)
    this.eliteMul = 1;         // daño extra a élites y jefes (objetos)
    this.megaDmg = 1;          // daño extra megaevolucionado (Orbe Dorado)
    this._feather = false;
    this.luckAdd = 0;          // suerte de rareza extra en las cartas de nivel (objetos)
    this._balloonT = -99999; this._clayT = -99999; this._sitrus = false; this._esc = false;
    this.typeBoost = {};       // multiplicador de daño por tipo de ataque (objetos de tipo)
    this.critDmgAdd = 0;       // se suma al multiplicador de crítico (objetos)
    this.lifesteal = 0;        // fracción del daño hecho que se cura (objetos)
    this.thorns = 0;           // daño plano a quien te toca cuerpo a cuerpo (objetos)
    this._leech = 0;           // curación pendiente del robo de vida
    this.maxItems = Math.max(1, (G.Trainer && G.Trainer.run && G.Trainer.run.heldSlots) || 1);
    this.sashT = -999;         // última vez que salvó la Banda Focus
    this.bellHeal = 0;         // curación pendiente del Cascabel Concha
    this.statsTaken = {};      // mejoras de stat cogidas (condición de evolución)
    this.vitaminStacks = {};   // vitaminas por Saltar en level-up (solo esta run)
    this.abil = null;          // efecto de su habilidad (data/ability-fx.js)
    this.abilId = '';
    this.sturdyAt = -999;      // última vez que le salvó Robustez
  }

  /** Pone la habilidad (G.AbilityFX.of) y aplica lo que hace al empezar. */
  setAbility(id) {
    this.abilId = id || '';
    this.abil = G.AbilityFX ? G.AbilityFX.of(id, this.mon) : null;
    if (this.abil && this.abil.cdMul) this.cdMul *= this.abil.cdMul;
    if (this.abil && this.abil.start) this.abil.start(this);
  }

  /** Segundos que hay que estar junto a un compañero caído para levantarlo. */
  static get REVIVE_TIME() { return 3; }
  get types() {
    return (this.form === 'mega' && G.Mega && G.Mega.typesFor)
      ? G.Mega.typesFor(this) : this.mon.types;
  }
  get moves() { return this.dmgMoves.concat(this.bufMoves); }

  // (×2 y luego ×4 el 2026-10-10: se subía de nivel demasiado rápido.)
  static xpFor(level) {
    return Math.floor((8 + level * 6 + Math.pow(level, 1.75) * 1.6) * 4);
  }

  cy() { return this.y; }

  // ---------------- stats efectivos ----------------
  static get MONO_K() { return 1.2; }
  monoType(type) { return this.mon.types.length === 1 && type === this.mon.types[0]; }
  get atk() { return this.baseAtk * this.atkMul * (1 + this.buffs.atk.n * this.buffs.atk.amount) * (this._megaMul || 1); }
  /** Ataque efectivo de un movimiento: lado físico/especial × STAB monotipo. */
  atkFor(m) {
    const cat = m && m.cat;
    const b = cat === 'physical' ? this.buffs.patk : cat === 'special' ? this.buffs.satk : null;
    const k = this._megaMul || 1;
    const fitMon = { pa: this.basePa * k, sa: this.baseSa * k, atk: this.baseAtk * k };
    let v = this.atk * G.Stats.fit(fitMon, cat) * (b ? 1 + b.n * b.amount : 1) * (m && this.monoType(m.type) ? Player.MONO_K : 1);
    if (this.metro) v *= (1 + this.metro);
    if (m && m.type && this.typeBoost[m.type]) v *= this.typeBoost[m.type];
    if (this.megaDmg !== 1 && (this._megaMul || 1) > 1) v *= this.megaDmg;
    if (m && m.cat === 'physical') v *= this.physMul;
    else if (m && m.cat === 'special') v *= this.specMul;
    if (this.hasItem && this.hasItem('weatherrock') && G.Weather && G.Weather.current) v *= 1.2;
    const prim = this.mon && this.mon.types && this.mon.types[0];
    if (this.synCover && m && m.type && prim && m.type !== prim) v *= Math.pow(1.12, this.synCover);
    return v;
  }
  get spd() {
    const ab = this.abil || {}, stuck = this.slowT > 0 && !ab.steady;
    const s = this.baseSpd * this.spdMul * (1 + this.buffs.spd.n * this.buffs.spd.amount) * (stuck ? 0.5 : 1) * (ab.speed ? ab.speed(this) : 1) * (this._megaMul || 1) * (this.nitroN > 0 ? 1 + 0.05 * this.nitroN : 1)
      * (this.tireT > 0 ? 0.85 : 1) * (this.shedN > 0 ? 1 + 0.06 * this.shedN : 1) * (this.frenzyN > 0 ? 1 + 0.03 * this.frenzyN : 1)      // Dragón: cansancio, Muda, Frenesí
      * (this.extremeT > 0 ? 1.25 : 1) * (this.spinT > 0 ? 1 + (this.spinBoost || 0.15) : 1);       // Normal: Velocidad Extrema, Giro Rápido
    const w = G.Weather.speedFor(this.mon.types);
    const slow = this.inLiquid && !ab.steady ? G.World.liquidEffect(this.mon.types, this.x, this.y).slow || 1 : 1;
    let out = s * slow * w;
    // Defensa Férrea: −drag de andar por acúmulo (tope de lectura 6). Sólo este buff, sólo quien lo lanzó.
    const plates = this.buffSrc && this.buffSrc['iron-defense'];
    if (plates && plates.n > 0) {
      const def = G.Moves && G.Moves.BY_ID && G.Moves.BY_ID['iron-defense'];
      const drag = def && def.drag;
      if (drag) out *= (1 - drag * Math.min(6, plates.n));
    }
    // Chapoteo Lodo (Tierra): −2 % de andar por acumulación (mismo estilo, `drag` del golpe). Tormenta Arena: +10 % a Tierra/Roca/Acero (sandT).
    const mud = this.buffSrc && this.buffSrc['mud-sport'];
    if (mud && mud.n > 0) {
      const def = G.Moves && G.Moves.BY_ID && G.Moves.BY_ID['mud-sport'];
      const drag = def && def.drag;
      if (drag) out *= (1 - drag * Math.min(6, mud.n));
    }
    if (this.sandT > 0) out *= 1.10;
    if (G.Judgment && G.Judgment.active && typeof G.Judgment.capSpd === 'function') out = G.Judgment.capSpd(out);
    return out;
  }
  get reductionRaw() { return this.dmgReduce + this.buffs.def.n * this.buffs.def.amount; }
  get reduction() { return Math.min(0.8, this.reductionRaw); }
  get regen() { return this.regenFlat + this.buffs.regen.n * this.buffs.regen.amount; }

  // ---------------- movimientos y huecos ----------------
  allMoves() { return this.dmgMoves.concat(this.bufMoves); }
  activeGroup() { return this.allMoves(); }
  activeMove() { return this.dmgMoves[0] || this.bufMoves[0]; }
  bagOf(id) { return (G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff') ? this.bufMoves : this.dmgMoves; }
  capOf(id) { return (G.Moves.BY_ID[id] && G.Moves.BY_ID[id].kind === 'buff') ? this.maxBuf : this.maxDmg; }
  hasMove(id) { return this.allMoves().some(m => m.id === id); }

  addMove(id, tier = 0) {
    if (this.hasMove(id) || !G.Moves.BY_ID[id]) return false;
    const bag = this.bagOf(id);
    if (bag.length >= this.capOf(id)) return false;
    const inst = G.Moves.instance(id, 1, tier);
    inst.since = G.Game && G.Game.st ? G.Game.st.time : 0;
    bag.push(inst);
    return true;
  }

  /** Quita un movimiento y pone otro del mismo tipo al nivel 1. */
  replaceMove(old, newId, tier = 0) {
    if (!old || !G.Moves.BY_ID[newId] || this.hasMove(newId)) return false;
    const bag = this.bagOf(newId);
    if ((old.kind === 'buff') !== (G.Moves.BY_ID[newId].kind === 'buff')) return false;
    const i = bag.indexOf(old);
    if (i < 0) return false;
    bag[i] = G.Moves.instance(newId, 1, tier);
    G.Projectiles.clearOrbs(this);
    return true;
  }

  /** Foto de los stats de combate (después de perks y dificultad, antes de cartas). */
  snapshotLoad() {
    this.loadBase = {
      atkMul: this.atkMul, spdMul: this.spdMul, cdMul: this.cdMul,
      dmgReduce: this.dmgReduce, regenFlat: this.regenFlat, magnet: this.magnet,
      xpMul: this.xpMul, radiusMul: this.radiusMul, countAdd: this.countAdd,
      orbitAdd: this.orbitAdd || 0, shotSpdMul: this.shotSpdMul || 1,
      maxHp: this.maxHp, coinMul: this.coinMul
    };
  }

  /** Rehace multiplicadores a partir de loadBase + mejoras equipadas. */
  rebuildLoad() {
    const b = this.loadBase;
    if (!b) return;
    const hpNow = this.hp;
    const power = this.power;
    for (const id of (this._itemsOn || [])) { const it = G.Items.BY[id]; if (it) it.off(this); }
    this._itemsOn = [];
    if (power) power.def.off(this);
    this.atkMul = b.atkMul; this.spdMul = b.spdMul; this.cdMul = b.cdMul;
    this.dmgReduce = b.dmgReduce; this.regenFlat = b.regenFlat; this.magnet = b.magnet;
    this.xpMul = b.xpMul; this.radiusMul = b.radiusMul; this.countAdd = b.countAdd;
    this.orbitAdd = b.orbitAdd || 0;
    this.shotSpdMul = b.shotSpdMul || 1;
    this.maxHp = b.maxHp; this.coinMul = b.coinMul;
    this.synMine = 1; this.synMineDmg = 1; this.synDash = false; this.synAura = 1; this.synCover = 0; this.turretAdd = 0; this.vortexAdd = 0; this.mindOpen = 0; this.meteorAdd = 0; this.toxAdd = 0; this.blazeAdd = 0;
    this.multiAdd = this.multiBase || 0;
    this.hp = Math.min(hpNow, this.maxHp);
    for (const s of G.LevelUp.STATS) {
      if (s.id === 'heal') continue;
      const n = this.statLoad[s.id] || 0;
      const tl = this.statTiers[s.id] || [];
      for (let i = 0; i < n; i++) s.apply(this, G.Rarity.mult(tl[i] | 0));
    }
    // Los objetos no pueden pasar de x1,6 de daño (atkMul) ni bajar la recarga de x0,4 (salvo lo que ya había sin ellos).
    // Contando los de tipo / físico / especial, un build de cuatro objetos queda por debajo de x2 (tools/balance, 2026-11).
    const atk0 = this.atkMul, cd0 = this.cdMul;
    for (const id of this.items) { G.Items.BY[id].on(this); this._itemsOn.push(id); }
    if (this.atkMul > atk0 * 1.6) this.atkMul = atk0 * 1.6;
    const cdFloor = Math.min(cd0, 0.4);
    if (this.cdMul < cdFloor) this.cdMul = cdFloor;
    if (power) power.def.on(this);
    this.hp = Math.min(hpNow, this.maxHp);
    const vHp = G.Vitamins && G.Vitamins.hpBonus(this);
    if (vHp > 0) this.addMaxHp(vHp);
    if (this._evtMag) this.magnet *= 0.15;
    const bitter = this.vitaminStacks && this.vitaminStacks.bitter;
    if (bitter) for (let i = 0; i < bitter; i++) this.atkMul *= 0.92;
    if (G.AllyTraits && G.AllyTraits.afterRebuild) G.AllyTraits.afterRebuild(this);
    this.hp = Math.min(hpNow, this.maxHp);
  }

  takeStat(s, tier = 0) {
    if (!s) return false;
    const T = G.Rarity.mult(tier);
    if (s.id === 'heal') {
      s.apply(this, T);
      this.statsTaken.heal = (this.statsTaken.heal || 0) + 1;
      return true;
    }
    const n = this.statLoad[s.id] || 0;
    if (n > 0) {
      if (s.max && n >= s.max) return false;
      s.apply(this, T);
      (this.statTiers[s.id] = this.statTiers[s.id] || []).push(tier | 0);
      this.statLoad[s.id] = n + 1;
      this.statsTaken[s.id] = n + 1;
      return true;
    }
    if (Object.keys(this.statLoad).length >= this.maxStat) return false;
    s.apply(this, T);
    this.statTiers[s.id] = [tier | 0];
    this.statLoad[s.id] = 1;
    this.statsTaken[s.id] = 1;
    return true;
  }

  replaceStat(oldId, s, tier = 0) {
    if (!s || s.id === 'heal' || s.id === oldId || !this.statLoad[oldId]) return false;
    delete this.statLoad[oldId];
    delete this.statTiers[oldId];
    this.statsTaken[oldId] = 0;
    this.rebuildLoad();
    s.apply(this, G.Rarity.mult(tier));
    this.statTiers[s.id] = [tier | 0];
    this.statLoad[s.id] = 1;
    this.statsTaken[s.id] = 1;
    return true;
  }

  /**
   * Lo llama combat.js al lanzar un movimiento. Elige la animación de PMD y la
   * acelera si la recarga es más corta que la animación, para que encadene.
   */
  cast(m) {
    // Vidasfera: cada ataque cuesta un poco de vida (nunca te deja KO).
    if (this.hasItem('lifeorb') && m.kind !== 'orbit' && m.kind !== 'trail' && !this.remote) {
      this.hp = Math.max(1, this.hp - Math.max(1, this.maxHp * 0.01));
    }
    const anim = m.windup || m.burrow ? 'Charge' : { melee: 'Attack', beam: 'Shoot', projectile: 'Shoot', nova: 'Attack', pulse: 'Attack',
                   aura: 'Charge', buff: 'Charge', orbit: 'Charge', boomerang: 'Shoot', chain: 'Shoot',
                   mine: 'Charge', meteor: 'Charge', turret: 'Charge', dash: 'Attack', trail: 'Walk', cone: 'Shoot', sweep: 'Shoot', gust: 'Attack', sting: 'Attack' }[m.kind] || 'Attack';
    // Las familias nuevas suenan como la parecida de las de siempre.
    const SND = { boomerang: 'projectile', chain: 'beam', mine: 'nova', meteor: 'nova', turret: 'buff', dash: 'melee', trail: 'aura', cone: 'projectile', pulse: 'nova', sweep: 'beam', gust: 'projectile', sting: 'melee' };
    // El rastro no suena a cada charco (sería un zumbido constante).
    if (m.kind !== 'trail') G.Audio.sfx('shot', { kind: SND[m.kind] || m.kind, type: m.type });
    if (m.kind === 'trail') return;
    // Con varios ataques a la vez no se relanza la animación a cada disparo.
    if (this._castAnimT > 0) return;
    // No reinicies una animación que va por la mitad: se vería a tirones.
    if (this.anim.busy() && this.anim.progress() < 0.65) return;
    this._castAnimT = 0.2;
    const meta = G.Sprites.animMeta(this.dex, anim);
    const len = meta ? meta.d.reduce((a, b) => a + b, 0) / 60 : 0.4;
    const cdMin = G.Mastery ? G.Mastery.CD_TIME_MIN : 0.1;
    const mul = G.Mastery ? G.Mastery.moveCdMul(this, m) : Math.max(0.25, this.cdMul || 1);
    const cd = Math.max(cdMin, m.cd * mul);
    this.anim.play(anim, { speed: Math.max(1, len / (cd * 0.9)) });
    this.attackFace = 0.35;
  }

  // ---------------- daño y curación ----------------
  /**
   * @param type  tipo del ataque (tabla de tipos y clima); sin tipo, daño tal cual
   * @param pure  daño que no baja con la defensa ni el cuerpo a cuerpo (Arceus)
   * @param cat   'physical' | 'special': con qué defensa tuya se para
   */
  hurt(amount, type = null, pure = false, cat = null) {
    if (this.invuln > 0 || this.shieldT > 0 || this.dead || G.Grace.on()) return;
    // Globo Helio: esquiva el primer golpe y otro cada 20 s.
    if (!this.remote && this.hasItem('airballoon') && performance.now() - this._balloonT > 20000) {
      this._balloonT = performance.now();
      this.invuln = 0.5;
      G.FX.dmgText(this.x, this.y - this.bodyH - 4, G.T ? G.T('¡Esquiva!') : '¡Esquiva!', '#ffd8d8');
      return;
    }
    const ab = this.abil, cls = cat === 'physical' ? 'p' : cat === 'special' ? 's' : '';
    if (ab && !pure) {
      if (type && ab.absorb === type) {
        this.invuln = 0.3;
        this.heal(this.maxHp * 0.03);
        return;
      }
      if (ab.dodge && Math.random() < ab.dodge(this, type, cls)) {
        this.invuln = 0.3;
        G.FX.dmgText(this.x, this.y - this.bodyH - 4, G.T ? G.T('¡Esquiva!') : '¡Esquiva!', '#bfe8ff');
        return;
      }
      if (ab.inMul) amount *= ab.inMul(this, type, cls);
    }
    if (!pure && G.Events && G.Events.hurtMul && G.Events.hurtMul !== 1) amount *= G.Events.hurtMul;
    if (!pure) {
      const k = this._megaMul || 1;
      amount *= G.Stats.taken({ df: this.df * k, sd: this.sd * k }, cat);
      if (this.shedN > 0) amount *= 1 + 0.05 * this.shedN;          // Muda (Ráfaga Escamas): −5 % de defensa por acumulación
    }
    let eff = null;
    if (type) {
      const k = G.Types.mult(type, this.mon.types);
      eff = G.Types.label(k);
      amount *= k * G.Weather.mult(type);
      if (this.traitDefType && this.traitDefType[type]) amount *= (1 - this.traitDefType[type]);
      if (this.buffs && this.buffs.defType && this.buffs.defType[type]) {
        amount *= (1 - Math.min(0.7, this.buffs.defType[type]));
      }
      if (G.Mastery) {
        const se = G.Mastery.seAgainst(this, type);
        if (se) amount *= (1 - se);
      }
    }
    // Con un ataque cuerpo a cuerpo activo se recibe un 25 % menos: hay que
    // estar encima de los enemigos para pegar (iban muy por detrás).
    const close = this.dmgMoves.some(m => m.kind === 'melee') ? 0.75 : 1;
    const shield = this.leafShield > 0 && this.leafShieldT > 0 ? this.leafShield * 3 : 0;
    const d = pure ? Math.max(1, amount) : Math.max(1, amount * (1 - this.reduction) * close - shield);
    if (this.metro) this.metro = 0;
    this.hp -= d;
    this.invuln = 0.45;
    this.flash = 0.14;
    if (!this.remote && G.Game && G.Game.hurtEdge) G.Game.hurtEdge(d / this.maxHp);
    G.Audio.sfx('hurt');
    G.Camera.kick(0.28);
    if (!this.remote && G.Pad && G.Pad.rumble) G.Pad.rumble(0.25 + Math.min(0.75, d / this.maxHp * 3), 140);
    G.FX.dmgText(this.x, this.y - this.bodyH - 4, '-' + Math.round(d), eff === 'super' ? '#ff3048' : eff === 'weak' ? '#c9a0a8' : '#ff6b7a', eff === 'super');
    G.FX.burst(this.x, this.y - this.bodyH * 0.5, '#ff5f6d', 6, 90);
    if (!this.remote && G.Combat && G.Combat.onHurt) G.Combat.onHurt(this, d);       // Normal: Revancha, prioridad del Ataque Rápido, contragolpe del Desquite
    // Banda Focus: aguanta el golpe con 1 de vida (una vez cada 60 s).
    if (this.hp <= 0 && this.hasItem('focussash') && performance.now() - this.sashT > 60000) {
      this.sashT = performance.now();
      this.hp = 1; this.invuln = 1.2;
      G.FX.dmgText(this.x, this.y - this.bodyH - 16, '¡Banda Focus!', '#ff9a3d', true);
      G.FX.ring(this.x, this.y, 6, 70, '#ff9a3d', 0.5, 4);
    }
    if (this.hp <= 0 && this.hasItem('sturdyfeather') && !this._feather) {
      this._feather = true;
      this.hp = this.maxHp * 0.5; this.invuln = 1.5;
      G.FX.dmgText(this.x, this.y - this.bodyH - 16, G.T ? G.T('¡Pluma Resistente!') : '¡Pluma Resistente!', '#ffcb3d', true);
      G.FX.ring(this.x, this.y, 6, 90, '#ffcb3d', 0.6, 4);
    }
    if (this.hp <= 0 && ab && ab.sturdy && performance.now() - this.sturdyAt > 90000) {
      this.sturdyAt = performance.now();
      this.hp = 1; this.invuln = 1.2;
      G.FX.dmgText(this.x, this.y - this.bodyH - 16, G.T ? G.T('¡Robustez!') : '¡Robustez!', '#c9b48a', true);
      G.FX.ring(this.x, this.y, 6, 70, '#c9b48a', 0.5, 4);
    }
    if (ab && ab.hurt && this.hp > 0) ab.hurt(this, type, cls);
    if (this.items.length && this.hp > 0 && !this.remote) G.Items.each(this, 'hurt', d, type);
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true;
      this.anim.play('Faint', { hold: true });
      G.Projectiles.clearOrbs(this);
      this.reviveT = 0;
    }
  }

  heal(amount) {
    if (this.abil && this.abil.healMul) amount *= this.abil.healMul;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    const got = Math.round(this.hp - before);
    if (got >= 1) G.FX.dmgText(this.x, this.y - this.bodyH - 6, '+' + got, '#5fe08a');
  }

  addMaxHp(amount) { this.maxHp += amount; this.hp += amount; }

  /** Escala visual do sprite (mega ou skin com G.SKIN_SPRITE). */
  syncPackScale() {
    if (this.form === 'mega') {
      this.refreshMega();
      return;
    }
    const drawForm = this.skin || '';
    const vs = drawForm ? G.Sprites.packDrawScale(this.dex, drawForm) : 1;
    if (this.anim) this.anim.scale = vs;
    this.r = G.Sprites.bodyRadius(this.dex, 1, drawForm);
    this.bodyH = G.Sprites.bodyHeight(this.dex, 1, drawForm);
  }

  refreshMega() {
    const old = this._megaMul || 1;
    let mul = 1;
    if (this.form === 'mega' && this.megaStone && G.Mega) {
      const root = G.Evo ? G.Evo.rootOf(this.dex) : this.dex;
      mul = 1 + G.Mega.bonus(G.Mega.bond01(root), this.megaStone.tier);
    }
    if (mul !== old) {
      const ratio = mul / old;
      this.maxHp = Math.max(1, this.maxHp * ratio);
      this.hp = Math.max(1, this.hp * ratio);
    }
    this._megaMul = mul;
    if (this.form === 'mega') {
      const md = this.megaStone ? this.megaStone.dex : this.dex;
      const vs = G.Sprites.packDrawScale(md, 'mega');
      if (this.anim) this.anim.scale = vs;
      this.r = G.Sprites.bodyRadius(md, 1, 'mega');
      this.bodyH = G.Sprites.bodyHeight(md, 1, 'mega');
    }
  }

  /** Cambia de forma en la run (stats de la nueva, rácio de vida, sprite). */
  evolveTo(dex) {
    const next = G.DEX_BY[dex];
    if (!next || next.dex === this.dex) return;
    const oldMul = this._megaMul || 1;
    if (oldMul !== 1) {
      this.maxHp = Math.max(1, this.maxHp / oldMul);
      this.hp = Math.max(1, this.hp / oldMul);
    }
    this.form = '';
    this._megaMul = 1;
    this._megaTypesBase = null;
    const hpRatio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    const oldBase = G.U.playStats(this.mon, this.shinyWanted, null, this.masteryOn).hp;
    const natMon = G.Mons && G.Mons.applyNature ? G.Mons.applyNature(next, G.Mons.natureOf(next.dex).id) : next;
    this.mon = natMon;
    this.dex = next.dex;
    this.shiny = this.shinyWanted && G.Sprites.hasShiny(next.dex);
    const st = G.U.playStats(natMon, this.shinyWanted, null, this.masteryOn);
    this.maxHp += st.hp - oldBase;
    this.hp = Math.max(1, hpRatio * this.maxHp);
    this.baseAtk = st.atk;
    this.basePa = st.pa != null ? st.pa : st.atk;
    this.baseSa = st.sa != null ? st.sa : st.atk;
    this.df = st.df || 75;
    this.sd = st.sd || 75;
    this.baseSpd = st.spd;
    const dir = this.anim ? this.anim.dir : 0;
    this.skin = this.remote ? '' : ((G.Skins && G.Skins.forRun(next.dex, this.skin)) || '');
    this.anim = new G.Sprites.Animator(next.dex, 1, this.shiny, this.skin);
    this.anim.dir = dir;
    this.syncPackScale();
    if (G.Vitamins) G.Vitamins.reapplyFlats(this);
    if (this.hasItem('eviolite') && G.Items && G.Items.BY.eviolite) {
      G.Items.BY.eviolite.off(this);
      G.Items.BY.eviolite.on(this);
    }
  }

  /** Devuelve cuántos niveles ha subido (pueden ser varios de golpe). */
  gainXp(amount) {
    const ev = (G.Events && G.Events.xpMul) ? G.Events.xpMul : 1;
    this.xp += amount * this.xpMul * ev;
    if (!isFinite(this.xp)) this.xp = 0;           // Infinity/NaN daría un bucle sin fin
    let leveled = 0;
    while (this.xp >= this.xpNext && leveled < 500) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Player.xpFor(this.level);
      leveled++;
    }
    return leveled;
  }

  // ---------------- objeto equipado ----------------
  hasItem(id) { return this.items.includes(id); }
  /** Primer objeto (compatibilidad); null si no llevas ninguno. */
  get item() { return this.items.length ? this.items[0] : null; }
  get itemsFull() { return this.items.length >= this.maxItems; }

  /** Se pone un objeto. Si `replace` es un objeto que llevas, ocupa su hueco. */
  equip(id, replace) {
    if (!id || this.items.includes(id)) return;
    const ix = replace ? this.items.indexOf(replace) : -1;
    if (ix >= 0) this.items[ix] = id;
    else if (this.items.length < this.maxItems) this.items.push(id);
    else return;
    if (this.loadBase) this.rebuildLoad();
    else { G.Items.BY[id].on(this); this._itemsOn = (this._itemsOn || []).concat(id); }
  }

  /** Cascabel Concha: un poco de vida por el daño que haces (tope 4/s). */
  onDealt(dmg) {
    if (this.hasItem('shellbell')) this.bellHeal = Math.min(4, this.bellHeal + dmg * 0.04);
    if (this.lifesteal > 0) this._leech = Math.min(6, this._leech + dmg * this.lifesteal);
  }

  /** Poder de un altar (ver systems/interact.js): se aplica y se quita solo. */
  addPower(def, dur) {
    if (this.power) this.power.def.off(this);
    def.on(this);
    this.power = { def, t: dur, dur };
  }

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

  // ---------------- ciclo ----------------
  update(dt) {
    this.anim.update(dt);
    if (this.dead) return;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hideT > 0) this.hideT -= dt;
    if (this.braceT > 0) this.braceT -= dt;          // Pájaro Osado: quieto mientras se prepara
    if (this.leafShieldT > 0) { this.leafShieldT -= dt; if (this.leafShieldT <= 0) this.leafShield = 0; }
    if (this.flash > 0) this.flash -= dt;
    if (this.attackFace > 0) this.attackFace -= dt;
    if (this._castAnimT > 0) this._castAnimT -= dt;

    if (G.Buffs) G.Buffs.tick(this, dt);
    else {
      for (const k in this.buffs) {
        const b = this.buffs[k];
        if (b && b.n > 0) { b.t -= dt; if (b.t <= 0) b.n = 0; }
      }
    }
    if (this.slowT > 0) this.slowT -= dt;
    if (this.nitroT > 0) { this.nitroT -= dt; if (this.nitroT <= 0) this.nitroN = 0; }      // Nitrocarga: +5 % de velocidad por Nitro
    if (this._leech > 0) { const h = Math.min(this._leech, 6 * dt); this.hp = Math.min(this.maxHp, this.hp + h); this._leech -= h; }
    if (this.items.length) G.Items.each(this, 'tick', dt);
    if (this.bellHeal > 0) { const h = Math.min(this.bellHeal, 4 * dt); this.hp = Math.min(this.maxHp, this.hp + h); this.bellHeal -= h; }
    if (this.gemT > 0) { this.gemT -= dt; if (this.gemT <= 0) { this.gemT = 0; this.gemType = null; } }
    if (this.power && (this.power.t -= dt) <= 0) { this.power.def.off(this); this.power = null; }
    if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
    if (this.abil && this.abil.tick) this.abil.tick(this, dt);
    if (this.abil && this.abil.summon && (!G.Coop.active || G.Coop.isHost) && (this.sumT = (this.sumT || 0) - dt) <= 0) {
      this.sumT = 180;
      if (!G.Weather.current) G.Weather.debugStart(this.abil.summon, 60);
    }

    // --- movimiento con colisiones ---
    // (En cooperativo la pausa no para el juego: sólo te quedas quieto.)
    // Tornado de Moltres: andar no saca. La embestida corre después de este update y sí puede salir.
    const caught = this._riftPull > 0;
    if (this._riftPull > 0) this._riftPull -= dt;
    const [ax, ay] = (this.frozen || caught || this.braceT > 0) ? [0, 0] : G.Input.axis();
    this.walking = ax !== 0 || ay !== 0;
    const s = this.spd;
    // Hielo: resbalas (la velocidad cambia despacio).
    const slide = this.inLiquid && G.World.liquidEffect(this.mon.types, this.x, this.y).slide;
    this.svx = caught ? 0 : (slide ? G.U.damp(this.svx || 0, ax * s * 1.15, 1.6, dt) : ax * s);
    this.svy = caught ? 0 : (slide ? G.U.damp(this.svy || 0, ay * s * 1.15, 1.6, dt) : ay * s);
    this.x += this.svx * dt;
    this.y += this.svy * dt;
    G.World.collide(this);
    if (this.walking) this.moveAngle = Math.atan2(ay, ax);

    // --- terreno líquido ---
    this.inLiquid = !(this.abil && this.abil.levitate) && G.World.isLiquid(this.x, this.y);
    if (this.inLiquid) {
      const le = G.World.liquidEffect(this.mon.types, this.x, this.y);
      if (le.dmg && !(this.abil && this.abil.lavaProof)) {
        this.lavaTick -= dt;
        if (this.lavaTick <= 0) {
          this.lavaTick = le.every; this.invuln = 0;
          this.hurt(Math.max(le.flat, this.maxHp * le.dmg * 0.5));
          G.FX.burst(this.x, this.y - 4, le.color, 5, 70);
        }
      } else if (this.walking && Math.random() < dt * 8) {
        G.FX.burst(this.x, this.y, le.slide ? '#ffffff' : '#b3defa', 2, 40);
      }
    }

    // --- apuntado ---
    // Automática: enemigo más cercano (o jefe a distancia); si no hay, hacia donde caminas.
    // Manual: dirección del ratón (PC) o del joystick de mira (móvil).
    const all = G.EnemyMgr.all().slice();
    if (G.Coop.pvpArena) {
      for (const p of G.Coop.players()) {
        if (p !== this && !p.dead && !p.eliminated) all.push(p);
      }
    }
    const ranged = this.dmgMoves.some(m => m.kind === 'projectile' || m.kind === 'beam' || m.kind === 'sweep');
    const threat = G.Projectiles.nearest(all, this.x, this.y, this.r + 24);
    const boss = all.find(e => e.boss && !e.dead && G.U.dist(this.x, this.y, e.x, e.y) < 330);
    const tg = (ranged ? boss || threat : threat || boss)
            || G.Projectiles.nearest(all, this.x, this.y, 520)
            || G.World.nearestBreakable(this.x, this.y, 200);
    this.target = tg;
    const manual = G.Settings.get('aim') === 'manual';
    if (manual) this.applyManualAim();
    else if (tg) this.aim = Math.atan2(tg.y - this.y, tg.x - this.x);
    else if (this.walking) this.aim = this.moveAngle;

    // Automática: mira al objetivo al atacar, si no a donde camina.
    // Manual: siempre hacia donde apuntas.
    const face = manual || this.attackFace > 0 || !this.walking ? this.aim : this.moveAngle;
    this.anim.dir = this.cineDir != null ? this.cineDir : G.Sprites.dirFromAngle(face);
    if (this.cineAnim) this.anim.loop(this.cineAnim, 0.85);
    else this.anim.loop(this.walking ? 'Walk' : 'Idle', this.walking ? s / 110 : 1);
  }

  /** Mira manual: joystick de mira si está desviado; si no, el ratón (PC). */
  applyManualAim() {
    const pad = G.Pad && G.Pad.aim && G.Pad.aim();
    if (pad && (pad[0] || pad[1])) { this.aim = Math.atan2(pad[1], pad[0]); return; }
    const t = G.Touch && G.Touch.aimVector && G.Touch.aimVector();
    if (t && (t[0] || t[1])) { this.aim = Math.atan2(t[1], t[0]); return; }
    if (G.Touch && G.Touch.active) return;   // stick de mira en reposo: se queda mirando
    const mouse = G.Input.mouse();
    const [wx, wy] = G.Camera.toWorld(mouse.x, mouse.y);
    const dx = wx - this.x, dy = wy - this.y;
    if (dx * dx + dy * dy > 4) this.aim = Math.atan2(dy, dx);
  }

  /** Vuelve a levantarse (lo revive un compañero en cooperativo). */
  revive(frac = 0.5) {
    if (this.eliminated) return;
    this.dead = false;
    this.hp = Math.max(1, this.maxHp * frac);
    this.invuln = 2;
    this.reviveT = 0;
    this.anim._start('Idle', false);
    G.FX.ring(this.x, this.y, 6, 70, '#5fe08a', 0.5, 4);
    G.FX.burst(this.x, this.y - this.bodyH * 0.5, '#9dffb8', 18, 150);
    G.Audio.sfx('heal');
  }

  // ---------------- compañero (cooperativo) ----------------

  /**
   * Un compañero en otro ordenador: su dueño manda su estado (posición, vida,
   * movimiento activo...) y aquí se sigue con suavidad.
   * n = { x, y, ang, walk, hp, maxHp, dead, mv, ml, mag, aim, rev, rm, ca }
   */
  netUpdate(dt) {
    this.anim.update(dt);
    const n = this.net;
    if (!n) return;
    if (this.flash > 0) this.flash -= dt;
    if (this.attackFace > 0) this.attackFace -= dt;
    if (G.U.dist2(this.x, this.y, n.x, n.y) > 300 * 300) { this.x = n.x; this.y = n.y; }
    else { this.x = G.U.damp(this.x, n.x, 14, dt); this.y = G.U.damp(this.y, n.y, 14, dt); }
    if (n.hp < this.hp - 0.5 && !n.dead) this.flash = 0.14;
    this.hp = n.hp; this.maxHp = n.maxHp;
    this.magnet = n.mag || this.magnet;
    if (n.rm) this.radiusMul = n.rm;
    if (n.ca != null) this.countAdd = n.ca | 0;
    if (n.oa != null) this.orbitAdd = n.oa | 0;
    if (n.ss) this.shotSpdMul = n.ss;
    this.reviveT = n.rev || 0;
    if (n.dex && n.dex !== this.dex && G.DEX_BY[n.dex]) this.evolveTo(n.dex);
    if (n.dead && !this.dead) { this.dead = true; this.anim.play('Faint', { hold: true }); G.Projectiles.clearOrbs(this); }
    else if (!n.dead && this.dead && !this.eliminated) this.revive(n.hp / (n.maxHp || 1));
    // Órbitas (y un movimiento para el halo) del compañero.
    if (n.orbs) {
      const want = n.orbs.split(',').filter(Boolean).map(s => {
        const [id, lvl, tier] = s.split(':');
        return { id, lvl: +lvl || 1, tier: +tier || 0 };
      }).filter(o => G.Moves.BY_ID[o.id]);
      const same = want.length === this.dmgMoves.length &&
        want.every((o, i) => this.dmgMoves[i] && this.dmgMoves[i].id === o.id && this.dmgMoves[i].lvl === o.lvl && (this.dmgMoves[i].tier | 0) === o.tier);
      if (!same) {
        this.dmgMoves = want.map(o => G.Moves.instance(o.id, o.lvl, o.tier));
        this.bufMoves = [];
        G.Projectiles.clearOrbs(this);
      }
    } else if (n.mv && (!this.dmgMoves[0] || this.dmgMoves[0].id !== n.mv || this.dmgMoves[0].lvl !== n.ml) && G.Moves.BY_ID[n.mv]) {
      this.dmgMoves = [G.Moves.instance(n.mv, n.ml || 1)];
      this.bufMoves = [];
      G.Projectiles.clearOrbs(this);
    }
    if (G.Buffs) G.Buffs.tickPersonal(this, dt);
    if (this.dead) return;
    this.walking = !!n.walk;
    this.moveAngle = n.ang;
    this.aim = n.aim;
    const face = this.attackFace > 0 || !this.walking ? this.aim : this.moveAngle;
    this.anim.dir = G.Sprites.dirFromAngle(face);
    this.anim.loop(this.walking ? 'Walk' : 'Idle', this.walking ? this.baseSpd / 110 : 1);
  }

  draw(ctx) {
    if (G.MegaCine && G.MegaCine.hidePlayer) return;
    // Halo del tipo del movimiento activo, en el suelo.
    const m = this.activeMove();
    if (m && !this.dead) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const megaOk = this.form === 'mega' && this.skin && G.Skins && G.Skins.hasMega && G.Skins.hasMega(this.skin, this.dex);
      const tint = (this.form !== 'mega' || megaOk) && this.skin && G.Skins && G.Skins.attackTint(this.dex, this.skin, m.type);
      ctx.strokeStyle = tint ? tint.color : G.U.TYPE_COLOR[m.type];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(this.x, this.y, this.r * 1.5, this.r * 0.6, 0, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    const shadowForm = this.form === 'mega' ? 'mega' : (this.skin || '');
    if (!this.cineNoShadow) G.Sprites.drawShadow(ctx, this.dex, this.x, this.y, 1, shadowForm);
    // Poder de altar: aro de su color latiendo bajo los pies.
    if (this.power && !this.dead) {
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(performance.now() / 120) * 0.15;
      ctx.strokeStyle = this.power.def.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(this.x, this.y, this.r * 2.1, this.r * 0.85, 0, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }

    if (this.shieldT > 0 && !this.dead) {
      // Escudo Brillante (ítem activo): burbuja que parpadea el último segundo.
      const blink = this.shieldT < 1 && Math.floor(this.shieldT * 10) % 2 === 0;
      if (!blink) {
        const cy = this.y - this.bodyH * 0.5, rr = Math.max(this.r * 1.7, this.bodyH * 0.75);
        ctx.save();
        ctx.globalAlpha = 0.22 + Math.sin(performance.now() / 140) * 0.05;
        ctx.fillStyle = '#7fd0ff';
        ctx.beginPath(); ctx.arc(this.x, cy, rr, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.lineWidth = 2; ctx.strokeStyle = '#d6f3ff';
        ctx.beginPath(); ctx.arc(this.x, cy, rr, 0, 6.2832); ctx.stroke();
        ctx.restore();
      }
    }
    const alpha = this.invuln > 0 && !this.dead ? (Math.floor(this.invuln * 18) % 2 ? 0.45 : 1) : 1;
    const ivPerfect = G.IVs && G.IVs.isPerfect(G.IVs.of(this.dex));
    if (!(this.hideT > 0)) this.anim.draw(ctx, this.x, this.y, { flash: this.flash > 0, softFlash: true, alpha, color: '#ffcb3d', ivPerfect });
    if (G.Settings.get('aim') === 'manual' && !this.dead) {
      const ca = Math.cos(this.aim), sa = Math.sin(this.aim);
      const d = this.r + 12;
      const x = this.x + ca * d, y = this.y + sa * d;
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#7fe0ff';
      ctx.beginPath();
      ctx.moveTo(x + ca * 7, y + sa * 7);
      ctx.lineTo(x - ca * 4 - sa * 5, y - sa * 4 + ca * 5);
      ctx.lineTo(x - ca * 4 + sa * 5, y - sa * 4 - ca * 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (G.Buffs) G.Buffs.drawAura(ctx, this);
    if (this.leafShield > 0 && this.leafShieldT > 0 && G.VFX.drawLeafShield) G.VFX.drawLeafShield(ctx, this.x, this.y - this.bodyH * 0.5, this.leafShield, this.leafShieldT, performance.now() / 1000);

    // Arcos de buff alrededor de los pies.
    const COL = { atk: '#ff6b4d', patk: '#ff8a5c', satk: '#c9a0ff', spd: '#7fe0ff', def: '#b0b8c8', regen: '#5fe08a' };
    let i = 0;
    for (const k in this.buffs) {
      const b = this.buffs[k];
      if (!b || typeof b.n !== 'number' || b.n <= 0) continue;
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = COL[k];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.r * 1.8 + i * 5, (this.r * 1.8 + i * 5) * 0.42, 0, 0, 6.2832 * (b.n / 5));
      ctx.stroke();
      ctx.restore();
      i++;
    }

    // Cooperativo: anillo de "reviviendo" y nombre encima.
    if (this.dead && this.reviveT > 0) {
      ctx.save();
      ctx.strokeStyle = '#5fe08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.r * 2.4, this.r * 1.0, 0, -Math.PI / 2, -Math.PI / 2 + 6.2832 * Math.min(1, this.reviveT / G.Player.REVIVE_TIME));
      ctx.stroke();
      ctx.restore();
    }
    if (this.tag) {
      ctx.save();
      ctx.font = G.font(700, 7);
      ctx.textAlign = 'center';
      const y = this.y - this.bodyH - 8;
      ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,.75)';
      ctx.strokeText(this.tag, this.x, y);
      ctx.fillStyle = this.dead ? '#ff8a96' : this.tagColor || '#fff';
      ctx.fillText(this.tag, this.x, y);
      if (this.dead) {
        ctx.font = G.font(700, 6);
        ctx.strokeText(this.revLabel || '', this.x, y - 8);
        ctx.fillText(this.revLabel || '', this.x, y - 8);
      }
      ctx.restore();
    }
  }
};
