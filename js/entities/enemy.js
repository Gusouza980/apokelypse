/* ============ enemy.js — Pokémon salvajes y su gestor ============
 * (x, y) son los PIES. Animaciones de Mundo Misterioso:
 *   Walk al moverse · Idle parado · Charge apuntando una embestida ·
 *   Attack al embestir o al golpearte · Shoot al disparar · Hurt al recibir ·
 *   Faint al caer (se queda en el suelo y se desvanece).
 *
 * Los voladores, los fantasma y los jefes ignoran el terreno. El resto choca
 * con paredes y objetos, va más lento en el agua y se quema en la lava.
 *
 * El gestor mantiene una rejilla espacial (reconstruida cada frame) para la
 * separación entre enemigos y las colisiones de proyectiles.
 */
(() => {
  const CHAMP = {
    shield: { w: 2, color: '#9fd8ff', icon: 'shield', title: 'Escudo' },
    boom:   { w: 2, color: '#ff8d3d', icon: 'bomb',   title: 'Estalla' },
    haste:  { w: 2, color: '#ffd23f', icon: 'boot',   title: 'Presteza' },
    heal:   { w: 2, color: '#5fe08a', icon: 'heart',  title: 'Cura a los suyos' },
    typed:  { w: 2, color: '#fff',    icon: 'star',   title: 'Tipo reforzado' },
    pierce: { w: 1, color: '#f4f8ff', icon: 'fist',   title: 'Golpe puro' }
  };
  let nextId = 1;
  // Infestación (bicho): un grupo comparte el daño. El golpeado se queda
  // con el golpe entero y cada compañero del grupo recibe esa misma vida.
  const INFEST_TIME = 5;
  const INFEST_R = 150;
  /** Veneno: híbrido % vida + pilas × nivel (tick en update). Jefes: tope 0,25 % maxHp/tic. */
  const POISON_HP_PCT = 0.004;
  const POISON_STACK_FLAT = 0.8;
  const POISON_LEVEL_SCALE = 0.04;
  const POISON_BOSS_TICK_CAP = 0.0025;
  const POISON_STATE_CAP = 2.5;
  const infestGroups = new Map();
  let infestSeq = 1;
  function infestLeave(e) {
    if (!e) return;
    const set = e.infestGroup && infestGroups.get(e.infestGroup);
    if (set) {
      set.delete(e);
      if (!set.size) infestGroups.delete(e.infestGroup);
    }
    e.infestGroup = 0;
    e.infestT = 0;
    e.infestN = 0;
  }
  function infestJoin(e, group, slots) {
    if (e.infestGroup && e.infestGroup !== group) infestLeave(e);
    e.infestGroup = group;
    e.infestN = slots;
    e.infestT = INFEST_TIME;
    let set = infestGroups.get(group);
    if (!set) { set = new Set(); infestGroups.set(group, set); }
    set.add(e);
  }
  function infestMates(e) {
    const set = e.infestGroup && infestGroups.get(e.infestGroup);
    if (!set) return [];
    const out = [];
    for (const o of set) {
      if (o !== e && !o.dead && !o.capturable && o.infestT > 0) out.push(o);
    }
    return out;
  }
  function infestSpreadMul(credit) {
    if (credit && credit.infestSpreadMul != null) return credit.infestSpreadMul;
    const pl = G.Game && G.Game.player;
    if (pl && pl.infestSpreadMul != null) return pl.infestSpreadMul;
    return 0.6;
  }
  function infestSpread(mates, amount, credit) {
    const mul = infestSpreadMul(credit);
    const shared = mul <= 0 ? 0 : Math.max(0, Math.round(amount * mul));
    if (shared <= 0) return;
    let sum = 0;
    for (const o of mates) {
      if (!o || o.dead || o.capturable || o.remote) continue;
      sum += o.hurt(shared, '#c6e86a', 0, 0, 0, null, true) || 0;
    }
    if (sum > 0 && G.DmgMeter) G.DmgMeter.note(credit || (G.Game && G.Game.player), 'infest', sum);
  }
  const stunOutlines = new WeakMap();
  function stunOutlineSheet(img) {
    if (!(img && img.naturalWidth > 0)) return null;
    let c = stunOutlines.get(img);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    if (!c.width || !c.height) return null;
    const x = c.getContext('2d');
    try { x.drawImage(img, 0, 0); }
    catch (e) { return null; }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#7dffb0';
    x.fillRect(0, 0, c.width, c.height);
    stunOutlines.set(img, c);
    return c;
  }
  function drawStunOutline(ctx, anim, x, y, glow) {
    const meta = G.Sprites.animMeta(anim.dex, anim.cur, anim.shiny);
    const s = G.Sprites.sheet(anim.dex, anim.cur, anim.shiny);
    if (!glow || !s || !s.ready || !s.img || !s.img.naturalWidth || !meta) return;
    const sil = stunOutlineSheet(s.img);
    if (!sil) return;
    const k = G.Sprites.PX * (anim.scale || 1);
    const row = Math.min(anim.dir, meta.r - 1);
    const fr = Math.min(anim.frame, meta.n - 1);
    const dx = Math.round(x - meta.ax * k), dy = Math.round(y - meta.ay * k);
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * glow;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.drawImage(sil, fr * meta.w, row * meta.h, meta.w, meta.h,
        dx + Math.cos(a) * 3, dy + Math.sin(a) * 3, meta.w * k, meta.h * k);
    }
    ctx.globalAlpha = prev;
  }
  /** Los jefes se agrandan hasta ~110 de alto, según lo grande que ya sea su sprite. */
  function bossScale(dex) {
    const m = G.Sprites.animMeta(dex, 'Idle');
    const h = (m ? m.ay : 30) * G.Sprites.PX;
    // En múltiplos de 0,5: con la cámara a ×2 cada píxel de arte ocupa un
    // número entero de píxeles de pantalla (escalas como 1,37 lo deforman).
    return G.U.clamp(Math.round(110 / h * 2) / 2, 1, 2);
  }

  class Enemy {
    constructor(def, x, y, sc, boss = false) {
      this.id = nextId++;
      this.def = def;
      this.dex = def.dex;
      this.name = (G.DEX_BY[def.dex] && G.DEX_BY[def.dex].name) || def.name;
      this.x = x; this.y = y;
      this.boss = boss;
      this.scale = boss ? bossScale(def.dex) : 1;
      this.anim = new G.Sprites.Animator(def.dex, this.scale);
      this.r = G.Sprites.bodyRadius(def.dex, this.scale);
      this.bodyH = G.Sprites.bodyHeight(def.dex, this.scale);

      const host = !G.Coop.active || G.Coop.isHost;
      const kHp = host && G.Tiers ? G.Tiers.enemyHpMul() : 1;
      const kSp = host && G.Tiers ? G.Tiers.enemySpdMul() : 1;
      const kDg = host && G.Tiers ? G.Tiers.enemyDmgMul() : 1;
      this.maxHp = Math.round(def.hp * sc.hp * kHp);
      this.hp = this.maxHp;
      this.spd = def.spd * sc.spd * kSp;
      this.dmg = def.dmg * sc.dmg * kDg;
      this.xp = def.xp;
      this.behavior = def.behavior;

      const types = (G.DEX_BY[def.dex] && G.DEX_BY[def.dex].types) || [];
      this.types = types.length ? types : ['normal'];
      this.atkType = this.types[0];         // tipo de sus golpes (tabla de tipos)
      this.mon = G.DEX_BY[def.dex] || null;
      this.cat = G.Stats.sideOf(this.mon);
      // Vuelan por encima de rocas y agua sólo los que FLOTAN en su sprite (un
      // Rowlet camina aunque sea Volador). Los jefes, por su tamaño, también.
      this.flying = boss || G.Sprites.hovers(def.dex);

      this.flash = 0;
      this.slow = 0; this.slowT = 0;
      this.burn = 0; this.burnT = 0; this.burnTick = 0;
      this.blaze = 0;            // Incendio (syn_blaze): al morir quemado pasa la mitad de sus quemaduras (0 = sin marca, n = mejoras del dueño)
      this.poison = 0; this.poisonT = 0; this.poisonTick = 0;
      this.badPoison = 0;        // Tóxico: «Gravemente envenenado» (0-8): +10 % por punto en el tic de veneno
      this.corrodeT = 0;         // Bomba Ácida: «Corroído» (s): ×1,5 en el tic de veneno
      this.magnet = 0; this.magnetT = 0;   // Imán del Acero (cap 4, 5 s). No es Armadura rota.
      this.infestT = 0; this.infestGroup = 0; this.infestN = 0;
      if (G.TypeStatus) G.TypeStatus.init(this);
      this.lavaTick = 0;
      this.kx = 0; this.ky = 0;
      this.touchCd = 0;
      this.dead = false;
      this.fade = 0;             // tiempo de desvanecimiento tras caer

      // embestida
      this.phase = 'walk'; this.pt = 0; this.dx = 0; this.dy = 0;
      // distancia
      this.shotCd = def.shotCd ? G.U.rand(0.3, def.shotCd) : 0;
      // desatasco
      this.stuckT = 0; this.sideT = 0; this.side = 1;
      this.bob = Math.random() * 6.28;
      this.shiny = false;
      // personalidades
      this.sc = sc;                       // escala de la run (para sus invocaciones)
      this.shield = 0; this.shieldT = 0;  // escudo que absorbe daño
      this.skillCd = G.U.rand(1, 4);      // escudos / saltos
      this.minions = [];
      this.jump = null;                   // { sx, sy, tx, ty, t, dur }
      // Rezagados: si se quedan atrás, fuera de la vista, mientras huyes,
      // vuelven a salir por delante (ver EnemyMgr.update).
      this.lagT = 0;
      this.champ = null;         // modificador visible (spawn-theme de campeón)
      this.elite = false;        // élite con afijos (systems/elite.js)
      this.affix = null;         // ids de afijos del élite
      this.aff = null;           // estado de los afijos
      this.healT = 0;
    }

    cy() { return this.y; }

    /** Lo convierte en shiny: otro sprite, más aguante y mucha más XP. */
    makeShiny() {
      this.shiny = true;
      this.anim = new G.Sprites.Animator(this.dex, this.scale, true);
      this.maxHp *= 2; this.hp = this.maxHp;
      this.xp *= 5;
      G.Sprites.preload([this.dex], 4000, true);
    }

    /** Hora dorada (events.js): doble de experiencia y a veces monedas. */
    makeGolden() {
      if (this.golden || this.boss || this.behavior === 'thief') return;
      this.golden = true;
      this.xp *= 2;
    }

    /**
     * Papel extra de un individuo (no del elenco). No toca `this.def`:
     * el siguiente spawn de la misma especie conserva su behavior.
     */
    applyWildRole(role) {
      if (role !== 'healer' && role !== 'shielder' && role !== 'summoner' && role !== 'runner' && role !== 'bomber') return;
      if (this.boss || this.behavior === 'thief') return;
      this.behavior = role;
      if (role === 'runner') {
        this.spd *= 1.6;
        this.maxHp = this.hp = Math.round(this.maxHp * 0.7);
      }
      if (role === 'healer' || role === 'summoner') {
        this._shotCd = role === 'healer' ? 3.5 : 7;
        this._range = 230;
        if (!this.shotCd) this.shotCd = G.U.rand(0.3, this._shotCd);
      }
      if (role === 'summoner' && G.Enemies && G.Enemies.minionDex) this._minion = G.Enemies.minionDex(this.dex);
    }

    reach() { return this._range || (this.def && this.def.range) || 200; }
    shotEvery() { return this._shotCd || (this.def && this.def.shotCd) || 2; }
    atkDt(dt) {
      const r = G.TypeStatus ? G.TypeStatus.atkRate(this) : 1;
      const pace = G.Tiers && G.Tiers.enemyAtkMul ? G.Tiers.enemyAtkMul() : 1;
      return dt * r * pace;
    }

    /**
     * Campeón del mapa: 1 modificador visible. `visualOnly` = copia de red
     * (el anfitrión ya mandó la vida; aquí sólo el anillo y el id).
     */
    makeChamp(id, visualOnly = false) {
      const d = CHAMP[id];
      if (!d || this.boss || this.behavior === 'thief') return;
      this.champ = id;
      if (visualOnly) return;
      if (id === 'pierce') {
        this.maxHp = this.hp = Math.round(this.maxHp * 1.3);
        this.dmg *= 0.85;
      } else {
        this.maxHp = this.hp = Math.round(this.maxHp * 1.5);
        this.dmg *= 1.2;
      }
      this.xp = Math.round(this.xp * 1.8);
      if (id === 'shield') this.shield = Math.round(this.maxHp * 0.4);
      if (id === 'haste') this.spd *= 1.45;
      if (id === 'typed') this.dmg *= 1.35;
    }

    champColor() {
      if (this.champ === 'typed') return (G.U.TYPE_COLOR && G.U.TYPE_COLOR[this.atkType]) || '#fff';
      const d = CHAMP[this.champ];
      return (d && d.color) || '#ffe14d';
    }

    champTitle() {
      const d = CHAMP[this.champ];
      if (!d) return '';
      return G.T ? G.T(d.title) : d.title;
    }

    champIcon() {
      if (this.champ === 'typed') return 'type:' + this.atkType;
      const d = CHAMP[this.champ];
      return (d && d.icon) || 'star';
    }

    /** @param eff  'super' | 'weak' | null (tabla de tipos, sólo para enseñarlo)
     *  @param echo  copia de Infestación: misma vida, sin volver a repartir */
    hurt(amount, color = '#fff', dirX = 0, dirY = 0, knock = 0, eff = null, echo = false) {
      if (this.dead || this.capturable) return 0;
      if (this.stressDummy) return 0;        // ?dev debugStress: boneco de teste, ignora dano
      if (this.riftBossDex && G.RiftBoss && G.RiftBoss.introActive && G.RiftBoss.introActive()) return 0;
      if ((this.finale || this.riftBossDex) && G.Grace.on()) return 0;
      const d0 = Math.max(1, Math.round(amount));
      // Copia de un enemigo del anfitrión: el golpe se le manda a él, que es
      // quien decide si cae. Aquí sólo se ve (número, destello y animación).
      if (this.remote) {
        if (echo) return 0;
        G.Coop.hit(this, d0, color, dirX, dirY, knock);
        this.hp = Math.max(1, this.hp - d0);
        this.showHurt(d0, color, dirX, dirY, eff);
        return 0;
      }
      if (!echo && G.TypeStatus) {
        const s = this._strike || {};
        amount *= G.TypeStatus.damageTakenMul(this, s.type, s.cat);
      }
      if (!echo && G.Elite) {
        G.Elite.noteStrike(this, amount);
        if (this.affix) amount = G.Elite.onHurt(this, amount, eff);
      }
      const d = Math.max(1, Math.round(amount));
      const mates = !echo && this.infestT > 0 ? infestMates(this) : null;
      const credit = this._credit;
      // Escudo: absorbe primero. Lo que no llega a la vida no se reparte.
      if (this.shield > 0) {
        const absorb = G.TypeStatus ? G.TypeStatus.shieldAbsorbMul(this) : 1;
        const a = Math.min(this.shield, Math.max(1, Math.round(d * absorb)));
        this.shield -= a;
        if (a >= d) { G.FX.dmgText(this.x, this.y - this.bodyH - 4, d, '#9fd8ff'); this.flash = 0.05; return 0; }
        amount = d - a;
      }
      const before = this.hp;
      if (this.legend && G.Rift && G.Rift.clampHit) {
        amount = G.Rift.clampHit(this, amount);
        this.hp -= Math.max(0, Math.round(amount));
      } else if (this.finale && G.RegionBoss && G.RegionBoss.clampHit) {
        amount = G.RegionBoss.clampHit(this, amount);
        this.hp -= Math.max(0, Math.round(amount));
      } else {
        this.hp -= Math.max(1, Math.round(amount));
      }
      const taken = Math.max(0, before - Math.max(0, this.hp));
      G.Judgment.noteDmg(amount, this);
      if (G.RegionBoss) G.RegionBoss.noteDmg(amount, this);
      if (echo) {
        if (taken > 0) {
          G.FX.dmgText(this.x, this.y - this.bodyH - 4, taken, '#c6e86a');
          G.FX.spark(this.x, this.y - this.bodyH * 0.45, '#cbe86c', 0, 0, 2);
          this.flash = 0.06;
        }
      } else if (!this.legend || taken > 0) {
        this.showHurt(this.legend ? taken : d, color, dirX, dirY, eff);
      }
      if (knock > 0 && !this.boss && !echo) {
        const [nx, ny] = G.U.norm(dirX, dirY);
        const kk = knock * (G.TypeStatus ? G.TypeStatus.knockMul(this) : 1);
        this.kx += nx * kk;
        this.ky += ny * kk;
      }
      if (G.Coop.isHost && (!echo || taken > 0)) G.Coop.hurtShown(this, echo || this.legend ? taken : d, echo ? '#c6e86a' : color);
      if (this.hp <= 0) this.die();
      if (!echo && !this._shatterBurst && G.TypeStatus) G.TypeStatus.noteDamage(this, taken);
      if (mates && taken > 0 && !this._sharing) {
        this._sharing = true;
        try { infestSpread(mates, taken, credit); }
        finally { this._sharing = false; }
      }
      return taken;
    }

    /** Lo que se VE al recibir un golpe. */
    showHurt(d, color, dirX = 0, dirY = 0, eff = null) {
      this.flash = 0.09;
      // Muy eficaz: número amarillo y grande. Poco eficaz: gris. Crítico: naranja y grande.
      G.FX.dmgText(this.x, this.y - this.bodyH - 4, d, eff === 'crit' ? '#ff9a3c' : eff === 'super' ? '#ffe14d' : eff === 'weak' ? '#a3abb8' : color,
                   this.boss || eff === 'super' || eff === 'crit');
      G.FX.spark(this.x, this.y - this.bodyH * 0.5, color, dirX, dirY, 3);
      if (!this.anim.busy() && this.phase !== 'dash') this.anim.play('Hurt');
      G.Audio.sfx('hit');
    }

    /** Aturdido: se queda quieto y no ataca `dur` s. */
    applyStun(dur) {
      if (this.finale) dur = Math.min(dur, 0.15);
      if (this.legend && this.legendPhase >= 2) dur = Math.min(dur, 0.2);
      if (this.remote) { G.Coop.status(this, 't', dur); return; }
      this.stunT = Math.max(this.stunT || 0, dur);
    }

    applySlow(factor, dur = 1.2) {
      if (this.remote) { G.Coop.status(this, 's', factor); return; }
      this.slow = Math.max(this.slow, factor);
      this.slowT = Math.max(this.slowT, dur);
    }
    applyBurn(stacks = 1) {
      if (this.remote) { G.Coop.status(this, 'b', stacks); return; }
      this.burn = Math.min(8, this.burn + stacks); this.burnT = 3;
    }
    /** Incendio: marca al enemigo para que, si muere quemado, el fuego salte a los vecinos (`n` = nivel de la mejora). */
    applyBlaze(n = 1) {
      if (this.remote) { G.Coop.status(this, 'e', n); return; }
      this.blaze = Math.max(this.blaze, n);
    }
    applyPoison(stacks = 1) {
      if (this.remote) { G.Coop.status(this, 'p', stacks); return; }
      this.poison = Math.min(8, this.poison + stacks); this.poisonT = 4;
    }
    /** Tóxico: «Gravemente envenenado». Cada punto = +10 % en el tic de veneno; se va con el veneno. */
    applyBadPoison(n = 1) {
      if (this.remote) { G.Coop.status(this, 'z', n); return; }
      this.badPoison = Math.min(8, this.badPoison + n);
    }
    /** Bomba Ácida: «Corroído» `s` s: el tic de veneno hace ×1,5 (con el anterior, tope ×2,5). */
    applyCorrode(s = 4) {
      if (this.remote) { G.Coop.status(this, 'a', s); return; }
      this.corrodeT = Math.max(this.corrodeT, s);
    }
    applyType(key, stacks = 1) {
      if (this.remote) {
        const code = G.TypeStatus && G.TypeStatus.netCode(key);
        if (code && G.Coop) G.Coop.status(this, code, stacks);
        return;
      }
      if (G.TypeStatus) G.TypeStatus.applyLocal(this, key, stacks);
    }
    applySoak(n) { this.applyType('soak', n); }
    applyPara(n) { this.applyType('para', n); }
    applyLeech(n) { this.applyType('leech', n); }
    applyCold(n) { this.applyType('cold', n); }
    applyVuln(n) { this.applyType('vuln', n); }
    applyRoot(n) { this.applyType('root', n); }
    applyBlind(n) { this.applyType('blind', n); }
    applyConf(n) { this.applyType('conf', n); }
    applyShatter(n) { this.applyType('shatter', n); }
    applyHealCut(n) { this.applyType('healCut', n); }
    applyBreak(n) { this.applyType('break', n); }
    /** Imán (Acero): cap 4, dura 5 s y se renueva. `n` negativo gasta. La copia se lo pide al anfitrión (código 'n'). Un acero SÍ se imanta. */
    applyMagnet(n = 1) {
      if (this.dead || this.capturable) return;
      const k = n | 0;
      if (!k) return;
      if (this.remote) { if (G.Coop) G.Coop.status(this, 'n', k); return; }
      if (k < 0) {
        this.magnet = Math.max(0, (this.magnet || 0) + k);
        if (this.magnet <= 0) { this.magnet = 0; this.magnetT = 0; }
        return;
      }
      this.magnet = Math.min(4, (this.magnet || 0) + k);
      this.magnetT = 5;
    }
    applyWeak(n) { this.applyType('weak', n); }
    /** Dragão: «Herida» (4 s, no acumula): la regla del tipo cuenta +25 % de vida perdida. */
    applyWound(n = 1) { this.applyType('wound', n); }
    hazard(h) {
      if (h && h.dmg && G.TypeStatus) h.dmg *= G.TypeStatus.outgoingMul(this);
      h.src = this;
      return G.Hazards.add(h);
    }

    /** Cancela lo que prepara (aviso en el suelo, carrera, salto, mecha). Los jefes no se dejan. */
    cancelAttack() {
      if (this.boss || this.legend || this.judge || this.invasion || this.finale) return;
      if (this.phase === 'aim' || this.phase === 'dash' || this.phase === 'fuse') { this.phase = 'walk'; this.pt = 1.1; }
      if (this.jump) { this.jump = null; this.jumpLift = 0; }
      if (this.anim) this.anim.play('Hurt');
      G.FX.sp('impact', 'grass', this.x, this.y - this.bodyH * 0.5, { life: 0.16, scale: 1.2 });
    }

    /** Enlaza a este enemigo con hasta `n` del grupo (él incluido) que estén cerca. */
    applyInfest(n) {
      if (this.dead || this.capturable) return;
      if (this.remote) { if (G.Coop) G.Coop.status(this, 'i', n); return; }
      const slots = Math.max(1, Math.min(12, n | 0));
      let group = this.infestT > 0 ? this.infestGroup : 0;
      if (!group && G.EnemyMgr) {
        for (const o of G.EnemyMgr.queryCircle(this.x, this.y, INFEST_R)) {
          if (o === this || o.capturable || o.remote || !(o.infestT > 0) || !o.infestGroup) continue;
          if (G.U.dist2(this.x, this.y, o.x, o.y) > INFEST_R * INFEST_R) continue;
          const set = infestGroups.get(o.infestGroup);
          if (set && set.size < (o.infestN || slots)) { group = o.infestGroup; break; }
        }
      }
      if (!group) group = ++infestSeq;
      const cap = Math.max(slots, this.infestN || 0);
      infestJoin(this, group, cap);
      const set = infestGroups.get(group);
      let want = cap;
      for (const o of set) want = Math.max(want, o.infestN || 0);
      if (set.size < want && G.EnemyMgr) {
        const near = G.EnemyMgr.queryCircle(this.x, this.y, INFEST_R);
        near.sort((a, b) => G.U.dist2(this.x, this.y, a.x, a.y) - G.U.dist2(this.x, this.y, b.x, b.y));
        for (const o of near) {
          if (set.size >= want) break;
          if (o === this || o.capturable || o.remote) continue;
          if (o.infestGroup && o.infestGroup !== group) continue;
          if (G.U.dist2(this.x, this.y, o.x, o.y) > INFEST_R * INFEST_R) continue;
          infestJoin(o, group, want);
        }
      }
      for (const o of infestGroups.get(group) || []) {
        o.infestN = want;
        o.infestT = INFEST_TIME;
      }
    }
    endInfest() { infestLeave(this); }

    die() {
      if (this.dead) return;
      this.dead = true;
      infestLeave(this);
      this.fade = 0.9;
      this.anim.play('Faint', { hold: true });
      if (this.finale && G.RegionBoss && G.RegionBoss.onDead) G.RegionBoss.onDead(this);
      const col = this.boss ? '#ffd95e' : '#ffffff';
      const cy = this.y - this.bodyH * 0.5;
      G.FX.burst(this.x, cy, col, this.boss ? 34 : 9, this.boss ? 260 : 120);
      G.FX.ring(this.x, this.y, this.r, this.r * (this.boss ? 6 : 2.6), col, this.boss ? 0.6 : 0.3, this.boss ? 6 : 3);
      // En una copia, el botín y los shinies los reparte el anfitrión.
      if (this.remote) {
        if (this.boss) G.Camera.kick(0.9);
        G.Audio.sfx(this.boss ? 'bossDown' : 'faint');
        if (this.shiny) { G.FX.burst(this.x, cy, '#ffe9a0', 30, 220); G.FX.ring(this.x, this.y, this.r, this.r * 7, '#9ae6ff', 0.7, 5); }
        return;
      }
      if (this.blaze > 0 && this.burn > 0 && G.Combat && G.Combat.blazeDeath) G.Combat.blazeDeath(this);   // Incendio: el fuego salta a los vecinos
      // (Los legendarios de la Sentencia de Arceus sólo dan experiencia.)
      if (this.boss && !this.judge && !this.finale && !this.invasion) {
        G.Camera.kick(0.9);
        for (let i = 0; i < 10; i++) G.Pickups.drop('coin', this.x + G.U.rand(-40, 40), this.y + G.U.rand(-30, 30), 5);
        // Los jefes siempre sueltan un objeto equipable.
        G.Pickups.drop('item', this.x - 26, this.y - 10, G.Items.roll(undefined, undefined, { boss: true }));
      }
      if (!this.invasion) G.Pickups.dropXp(this.x, this.y, this.xp, this.boss, !!this.legend, !!this.judge);
      if (this.golden && Math.random() < 0.35) G.Pickups.drop('coin', this.x + 6, this.y - 4, 3);
      // Duende del tesoro: Meowth suelta monedas; Gholdengo, un ticket ×10.
      if (this.behavior === 'thief') {
        const n = this.def.loot === 'ticket10' ? 6 : 20;
        for (let i = 0; i < n; i++) G.Pickups.drop('coin', this.x + G.U.rand(-36, 36), this.y + G.U.rand(-26, 26), 5);
        if (this.def.loot === 'ticket10') G.Pickups.drop('ticket10', this.x, this.y - 12, 1);
        G.FX.ring(this.x, this.y, this.r, this.r * 5, '#ffd23f', 0.6, 4);
      }
      if (this.legend) {
        // El legendario de la grieta: un ticket suelto y monedas (el ×10
        // sale en dropXp, 1 de cada 12).
        if (!this.noTicket) G.Pickups.drop('ticket', this.x + G.U.rand(-30, 30), this.y + G.U.rand(-20, 20), 1);   // luta dupla: um ticket só
        for (let i = 0; i < 10; i++) G.Pickups.drop('coin', this.x + G.U.rand(-50, 50), this.y + G.U.rand(-35, 35), 8);
      }
      if (this.elite && this.affix) G.Elite.onDie(this);
      if (this.champ === 'boom' && G.Hazards) {
        this.hazard({
          kind: 'zone', x: this.x, y: this.y, r: 70, delay: 0.35,
          dmg: this.dmg * 2, type: this.atkType,
          color: (G.U.TYPE_COLOR && G.U.TYPE_COLOR[this.atkType]) || '#ff8d3d'
        });
      }
      if (this._credit && this._credit.items && this._credit.items.length) G.Items.each(this._credit, 'kill', this);
      if (G.Actives) G.Actives.onKill(this);       // ítems activos (élite, invasión, legendario de grieta)
      G.Audio.sfx(this.boss ? 'bossDown' : 'faint');
      if (G.RunAllies && G.RunAllies.tryStun(this)) return;
      if (this.shiny) {
        G.FX.burst(this.x, cy, '#ffe9a0', 30, 220);
        G.FX.ring(this.x, this.y, this.r, this.r * 7, '#9ae6ff', 0.7, 5);
        if (G.onShinyCaught) G.onShinyCaught(this);
      }
    }

    /**
     * Copia de un enemigo del anfitrión: va hacia la última posición recibida
     * (más la velocidad estimada, para que no avance a saltos) y anima según
     * se mueva o según la animación que tenga en el anfitrión.
     */
    netUpdate(dt) {
      if (this.cineOwnAnim) {
        if (this.flash > 0) this.flash -= dt;
        return;
      }
      this.anim.update(dt);
      if (this.flash > 0) this.flash -= dt;
      if (this.dead) { this.fade -= dt; return; }
      if (this.touchCd > 0) this.touchCd -= dt;
      this.bob += dt * 6;
      const n = this.net;
      if (!n) return;
      // Se adelanta hasta 0,3 s (por si llegan pocas posiciones por segundo).
      const lead = Math.min(0.3, n.age);
      n.age += dt;
      const tx = n.x + n.vx * lead, ty = n.y + n.vy * lead;
      const ox = this.x, oy = this.y;
      if (G.U.dist2(this.x, this.y, tx, ty) > 160 * 160) { this.x = tx; this.y = ty; }
      else { this.x = G.U.damp(this.x, tx, 12, dt); this.y = G.U.damp(this.y, ty, 12, dt); }
      const vx = (this.x - ox) / (dt || 1), vy = (this.y - oy) / (dt || 1);
      const moving = Math.abs(vx) + Math.abs(vy) > 8;
      this.anim.dir = n.dir;
      // Animaciones de una vez (embestida, disparo...) que ha empezado el anfitrión.
      const netName = G.Coop.ANIMS[n.anim];
      if (n.anim !== this.lastNetAnim) {
        this.lastNetAnim = n.anim;
        if (netName && netName !== 'Idle' && netName !== 'Walk' && netName !== 'Faint') this.anim.play(netName, { speed: 1.4 });
      }
      if (this.riftBossDex && netName && netName !== 'Idle' && netName !== 'Walk' && netName !== 'Hurt' && netName !== 'Faint') {
        this.anim.loop(netName);
      } else this.anim.loop(moving ? 'Walk' : 'Idle');
    }

    update(dt, pl) {
      if (this.stressDummy) { this.anim.update(dt); return; }        // ?dev debugStress (sem IA)
      // Fuera de pantalla no hace falta animar (sí moverse y pensar).
      const seen = G.Camera.sees(this.x, this.y, 120);
      if ((seen || this.dead || this.capturable) && !this.cineOwnAnim) this.anim.update(dt);
      if (this.flash > 0) this.flash -= dt;
      if (this.capturable) {
        this.anim.loop('Faint', 1);
        return;
      }
      if (this.dead) { this.fade -= dt; return; }
      if (this.touchCd > 0) this.touchCd -= this.atkDt(dt);
      this.bob += dt * 6;
      if (this.affix && !this.remote) G.Elite.tick(this, dt, pl);

      // --- estados ---
      if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 0; }
      if (this.burn > 0) {
        this.burnT -= dt; this.burnTick -= dt;
        if (this.burnTick <= 0) {
          this.burnTick = Math.max(0.2, 0.5 * (pl.dotCdMul || 1));
          const burnDmg = 1.6 * this.burn * (1 + pl.level * 0.06) * (pl.dotDmgMul || 1);
          if (G.DmgMeter) G.DmgMeter.note(pl, 'burn', burnDmg);
          this._credit = pl;
          try { this.hurt(burnDmg, '#ff9a4d'); }
          finally { this._credit = null; }
        }
        if (this.burnT <= 0) this.burn = 0;
      }
      if (this.corrodeT > 0) this.corrodeT -= dt;
      if (this.poison > 0) {
        this.poisonT -= dt; this.poisonTick -= dt;
        if (this.poisonTick <= 0) {
          this.poisonTick = Math.max(0.2, 0.6 * (pl.dotCdMul || 1));
          const lvl = pl.level || 1;
          let poisonDmg = (this.maxHp * POISON_HP_PCT * this.poison
            + POISON_STACK_FLAT * this.poison * (1 + lvl * POISON_LEVEL_SCALE))
            * (pl.dotDmgMul || 1);
          // «Gravemente envenenado» (+10 % por punto) y «Corroído» (×1,5) se multiplican, con tope ×2,5
          poisonDmg *= Math.min(POISON_STATE_CAP, (1 + 0.1 * this.badPoison) * (this.corrodeT > 0 ? 1.5 : 1));
          if (this.boss) poisonDmg = Math.min(poisonDmg, this.maxHp * POISON_BOSS_TICK_CAP);
          if (G.DmgMeter) G.DmgMeter.note(pl, 'poison', poisonDmg);
          this._credit = pl;
          try { this.hurt(poisonDmg, '#d47cf0'); }
          finally { this._credit = null; }
        }
        if (this.poisonT <= 0) this.poison = 0;
      }
      if (this.magnetT > 0) {
        this.magnetT -= dt;
        if (this.magnetT <= 0) { this.magnetT = 0; this.magnet = 0; }
      }
      if (this.poison <= 0 && this.badPoison) this.badPoison = 0;
      if (G.TypeStatus) G.TypeStatus.tick(this, dt, pl);
      if (this.dead) return;
      if (this.infestT > 0) {
        this.infestT -= dt;
        if (this.infestT <= 0) infestLeave(this);
      }
      if (this.legend && this.legendLock > 0) this.legendLock -= dt;
      if (this.stunT > 0) { this.stunT -= dt; this.anim.loop('Idle'); return; }
      if (this.freezeT > 0) { this.anim.loop('Idle'); return; }

      if (this.champ === 'heal' && !this.remote && (!G.Coop.active || G.Coop.isHost) && G.EnemyMgr) {
        this.healT -= dt;
        if (this.healT <= 0) {
          this.healT = 1.2;
          for (const o of G.EnemyMgr.queryCircle(this.x, this.y, 110)) {
            if (o.dead || o.remote) continue;
            const gain = o.maxHp * 0.04 * (G.TypeStatus ? G.TypeStatus.healMul(o) : 1);
          o.hp = Math.min(o.maxHp, o.hp + gain);
          }
        }
      }

      // --- terreno ---
      let terrainMul = 1;
      // (El legendario está en su casa: su arena no le afecta. Los de Arceus, tampoco.)
      if (!this.flying && !this.legend && !this.judge && G.World.isLiquid(this.x, this.y)) {
        const le = G.World.liquidEffect(this.types, this.x, this.y);
        if (le.dmg) {
          this.lavaTick -= dt;
          if (this.lavaTick <= 0) { this.lavaTick = le.every; this.hurt(6 + this.maxHp * 0.04, le.color); }
          if (this.dead) return;
        } else if (le.slow) terrainMul = le.slow < 0.5 ? 0.45 : 0.55;
      }

      const slowCap = Math.min(0.85, this.slow + (G.TypeStatus ? G.TypeStatus.slowAdd(this) : 0));
      const spd = this.spd * (1 - slowCap) * terrainMul * G.Weather.speedFor(this.types) * (G.XmasRun ? G.XmasRun.enemySpeedMul() : 1);
      let [dx, dy] = G.U.norm(pl.x - this.x, pl.y - this.y);
      const dist = G.U.dist(this.x, this.y, pl.x, pl.y);
      // Duende del tesoro: huye de ti (en zigzag) en cuanto te acercas.
      if (this.behavior === 'thief') {
        this.zig = (this.zig || 0) + dt;
        const near = dist < 300, a = Math.atan2(-dy, -dx) + Math.sin(this.zig * 2.2) * 0.7;
        const k = near ? 1 : 0.35;
        const vx0 = Math.cos(a) * spd * k, vy0 = Math.sin(a) * spd * k;
        const ox = this.x, oy = this.y;
        this.x += (vx0 + this.kx) * dt; this.y += (vy0 + this.ky) * dt;
        this.kx *= Math.pow(0.0015, dt); this.ky *= Math.pow(0.0015, dt);
        if (G.World.collide(this) && Math.hypot(this.x - ox, this.y - oy) < spd * k * dt * 0.3) this.zig += 1.4;
        if (Math.random() < dt * 6 && G.Camera.sees(this.x, this.y, 0)) G.FX.twinkle(this.x + G.U.rand(-this.r, this.r), this.y - G.U.rand(4, this.bodyH));
        this.anim.dir = G.Sprites.dirFromAngle(a);
        this.anim.loop('Walk', 1.4);
        return;
      }
      // Corredor: va a donde VAS a estar (te corta el paso si sólo huyes).
      if (this.behavior === 'runner' && pl._vx != null) {
        const lead = G.U.clamp(dist / Math.max(60, spd), 0, 1.4);
        [dx, dy] = G.U.norm(pl.x + pl._vx * lead - this.x, pl.y + pl._vy * lead - this.y);
        if (G.Camera.sees(this.x, this.y, 0) && Math.random() < dt * 10) G.FX.px(this.x - dx * 8 + G.U.rand(-4, 4), this.y, '#e8dcc0', { vy: -12, life: 0.35 });
      }

      // --- personalidad (escudos, saltos, explosión) ---
      if (this.shieldT > 0 && (this.shieldT -= dt) <= 0) this.shield = 0;
      if (this.jump) { this.updateJump(dt); return; }
      if (this.behavior === 'bomber' && this.phase === 'fuse') {
        this.pt -= G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
        this.flash = Math.floor(this.pt * 10) % 2 ? 0.05 : 0;
        if (this.pt <= 0) { this.hp = 0; this.die(); }
        this.anim.loop('Idle');
        return;
      }
      if (this.behavior === 'bomber' && dist < this.r + pl.r + 26) { this.startFuse(); return; }
      if (this.behavior === 'shielder' || this.behavior === 'jumper') {
        this.skillCd -= this.atkDt(dt);
        if (this.skillCd <= 0) {
          if (this.behavior === 'shielder') { this.skillCd = 6; this.castShields(); }
          else if (dist < 250) { this.skillCd = G.U.rand(5, 7); this.startJump(pl); return; }
          else this.skillCd = 0.5;
        }
      }

      // Si lleva rato atascado contra algo, rodea por un lado.
      if (this.sideT > 0) {
        this.sideT -= dt;
        const a = Math.atan2(dy, dx) + this.side * 1.25;
        dx = Math.cos(a); dy = Math.sin(a);
      }

      // Camino alrededor de los obstáculos (los que no vuelan).
      if (!this.flying && this.phase !== 'dash' && this.sideT <= 0) {
        const pd = G.Path.dirFor(this, pl);
        if (pd && !(this.keepsDistance() && dist < this.reach() * 0.82)) { dx = pd[0]; dy = pd[1]; }
      }

      [dx, dy] = this.steerCrowd(pl, dx, dy, dist);
      if (this.conf > 0 && G.TypeStatus) {
        const off = G.TypeStatus.confOff(this, dt);
        if (off) {
          const a = Math.atan2(dy, dx) + off;
          dx = Math.cos(a); dy = Math.sin(a);
        }
      }

      let vx = dx * spd, vy = dy * spd;
      let animBase = 'Walk';

      if (this.boss && !this.invasion) {
        // Mewtwo (finale) mueve y anima en drive(); no devuelve [vx, vy].
        if (this.finale && G.RegionBoss && G.RegionBoss.drive) {
          G.RegionBoss.drive(this, dt, pl);
          return;
        }
        if (this.riftBossDex && G.RiftBoss && G.RiftBoss.drive) {
          if (G.RiftBoss.drive(this, dt, pl) !== false) return;
        }
        [vx, vy, animBase] = this.bossMove(dt, pl, dist, dx, dy, spd);
      } else if (this.behavior === 'charger') {
        this.pt -= this.phase === 'dash' ? dt : this.atkDt(dt);
        if (this.phase === 'walk') {
          if (dist < 200 && this.pt <= 0) {
            this.phase = 'aim'; this.pt = 0.55;
            this.anim.play('Charge', { speed: 1.6 });
          }
        } else if (this.phase === 'aim') {
          vx = vy = 0; animBase = 'Idle';
          if (this.pt <= 0) {
            this.phase = 'dash'; this.pt = 0.42;
            this.dx = dx; this.dy = dy;
            this.anim.play('Attack', { speed: 1.4 });
            G.FX.ring(this.x, this.y, this.r, this.r * 2.4, '#ff6b6b', 0.25, 2);
          }
        } else if (this.phase === 'dash') {
          vx = this.dx * spd * 3.4; vy = this.dy * spd * 3.4;
          if (this.pt <= 0) { this.phase = 'walk'; this.pt = 1.1; }
        }
      } else if (this.keepsDistance()) {
        const range = this.reach();
        const keep = range * 0.82;
        // Recta hacia ti (no el camino) para alejarse.
        const [ddx, ddy] = G.U.norm(pl.x - this.x, pl.y - this.y);
        if (dist < keep * 0.75) { vx = -ddx * spd * 0.8; vy = -ddy * spd * 0.8; }
        else if (dist < keep) { vx *= 0.1; vy *= 0.1; animBase = 'Idle'; }
        this.shotCd -= this.atkDt(dt);
        if (this.shotCd <= 0 && dist < range) {
          this.shotCd = this.shotEvery();
          this.special(pl, ddx, ddy);
        }
      }

      // --- integración ---
      const ox = this.x, oy = this.y;
      this.x += this.kx * dt; this.y += this.ky * dt;
      this.kx *= Math.pow(0.0015, dt); this.ky *= Math.pow(0.0015, dt);
      this.x += vx * dt; this.y += vy * dt;

      if (!this.flying && G.World.collide(this)) {
        // ¿Ha avanzado bastante menos de lo que quería?
        const want = Math.hypot(vx, vy) * dt;
        const got = Math.hypot(this.x - ox, this.y - oy);
        if (want > 0.5 && got < want * 0.35) {
          this.stuckT += dt;
          if (this.stuckT > 0.35 && this.sideT <= 0) {
            this.sideT = 0.7; this.stuckT = 0;
            this.side = Math.random() < 0.5 ? -1 : 1;
          }
        } else this.stuckT = 0;
      }

      // --- animación ---
      const moving = Math.abs(vx) + Math.abs(vy) > 2;
      const faceA = this.phase === 'dash' ? Math.atan2(this.dy, this.dx)
                  : moving ? Math.atan2(vy, vx) : Math.atan2(pl.y - this.y, pl.x - this.x);
      this.anim.dir = G.Sprites.dirFromAngle(faceA);
      this.anim.loop(moving ? animBase : 'Idle', moving ? Math.max(0.6, spd / 70) : 1);
    }

    // ---------------- jefes ----------------
    // Cada jefe (y cada legendario de las grietas) tiene 4 ataques: 2 de
    // cerca (Pisotón siempre + Embestida o Salto) y 2 de lejos según su tipo.
    // Va alternando entre ir a por ti y pelear a distancia, así que el que
    // dispara también se te echa encima y el de cuerpo a cuerpo también
    // dispara. Todo avisa en el suelo. Por debajo de la mitad de vida se
    // enfurece: más rápido, menos espera y a veces encadena dos ataques.

    bossInit() {
      const T = this.types, has = (...xs) => xs.some(x => T.includes(x));
      const melee = ['slam', G.U.hash(this.dex, 3, 7) < 0.5 ? 'dash' : 'leap'];
      const pref = has('fire', 'ground', 'poison', 'rock', 'grass') ? 'rain'
                 : has('electric', 'psychic', 'dragon', 'ice', 'steel') ? 'beam'
                 : has('fairy', 'ghost', 'water', 'flying') ? 'nova' : 'volley';
      const others = ['rain', 'beam', 'nova', 'volley'].filter(x => x !== pref);
      const ranged = [pref, others[Math.floor(G.U.hash(this.dex, 5, 9) * 3) % 3]];
      const far = this.behavior === 'ranged';
      this.ai = { melee, ranged, farLike: far ? 0.65 : 0.35, mode: far ? 'far' : 'close', modeT: G.U.rand(6, 8),
                  cd: 1.6, cast: null, fury: false, side: Math.random() < 0.5 ? -1 : 1 };
    }

    bossMove(dt, pl, dist, dx, dy, spd) {
      if (this.finale && G.RegionBoss && G.RegionBoss.drive) {
        G.RegionBoss.drive(this, dt, pl);
        return [0, 0, 'Walk'];
      }
      if (!this.ai) this.bossInit();
      const ai = this.ai;
      if (!ai.fury && this.hp < this.maxHp * 0.5 && !(this.legend && this.legendPhase)) this.enrage();
      const phaseK = (this.legend && this.legendPhase) ? (1 + (this.legendPhase - 1) * 0.12) : 1;
      const k = (ai.fury ? 1.25 : 1) * phaseK;
      if (ai.cast) return this.bossCast(dt, pl);
      ai.modeT -= dt; ai.cd -= this.atkDt(dt) * k;
      // Alterna siempre: en su distancia favorita está más rato (7-9 s) que en la otra (4-5 s).
      if (ai.modeT <= 0) {
        ai.mode = ai.mode === 'far' ? 'close' : 'far';
        ai.modeT = (ai.mode === 'far') === (ai.farLike > 0.5) ? G.U.rand(7, 9) : G.U.rand(4, 5);
        ai.side = -ai.side;
      }
      let vx = dx * spd * k * 1.1, vy = dy * spd * k * 1.1;
      const [ddx, ddy] = G.U.norm(pl.x - this.x, pl.y - this.y);
      if (ai.mode === 'far') {
        if (dist < 170) { vx = -ddx * spd; vy = -ddy * spd; }
        else if (dist < 300) { vx = -ddy * spd * 0.55 * ai.side; vy = ddx * spd * 0.55 * ai.side; }   // te rodea
      }
      if (ai.cd <= 0) {
        let id = null;
        if (ai.mode === 'close') {
          const ok = ai.melee.filter(m => m === 'slam' ? dist < 125 : dist < 320);
          // De vez en cuando, aunque esté cerca, también dispara.
          id = ok.length && Math.random() < 0.8 ? G.U.pick(ok) : dist < 480 ? G.U.pick(ai.ranged) : null;
        } else {
          id = dist < 115 ? 'slam' : dist < 430 ? G.U.pick(ai.ranged) : null;
        }
        if (id) this.bossStart(id, pl);
      }
      return [vx, vy, 'Walk'];
    }

    enrage() {
      this.ai.fury = true;
      this.spd *= 1.15;
      if (!this.judge) G.Spawner.say('¡' + this.name + ' se ha enfurecido!', 2.4);
      G.FX.ring(this.x, this.y, this.r, this.r * 5, '#ff4a4a', 0.6, 5);
      G.Camera.kick(0.5);
      G.Audio.sfx('boss');
    }

    bossStart(id, pl) {
      const ai = this.ai, f = ai.fury ? 0.8 : 1, type = this.atkType;
      const col = G.U.TYPE_COLOR[type] || '#ff7a9e';
      const ang = Math.atan2(pl.y - this.y, pl.x - this.x);
      const c = ai.cast = { id, t: 0, wind: 0.6 * f, after: 0.35, ang };
      switch (id) {
        case 'slam':       // pisotón: onda alrededor
          c.wind = 0.85 * f;
          this.hazard({ kind: 'zone', x: this.x, y: this.y, r: 96 + this.r, delay: c.wind, dmg: this.dmg * 1.3, type, color: col, boss: true });
          this.anim.play('Charge', { speed: 1.2 });
          break;
        case 'dash':       // embestida en línea recta
          c.wind = 0.75 * f; c.len = 330; c.dur = 0.32;
          this.hazard({ kind: 'beam', x: this.x, y: this.y, angle: ang, len: c.len + this.r, w: this.r * 2 + 16,
                          delay: c.wind + c.dur, dmg: this.dmg * 1.2, type, color: col, boss: true });
          this.anim.play('Charge', { speed: 1.3 });
          break;
        case 'leap':       // salto y caída sobre ti
          this.jump = { sx: this.x, sy: this.y, tx: pl.x, ty: pl.y, t: -0.5 * f, dur: 0.65 };
          this.hazard({ kind: 'zone', x: pl.x, y: pl.y, r: 82, delay: 0.5 * f + 0.65, dmg: this.dmg * 1.25, type, color: col, boss: true });
          this.anim.play('Charge', { speed: 1.4 });
          ai.cast = null; ai.cd = G.U.rand(1.4, 2) + 0.6;
          break;
        case 'rain': {     // zonas que caen alrededor de ti
          const n = ai.fury ? 6 : 4;
          for (let i = 0; i < n; i++) {
            const a = i ? Math.random() * 6.2832 : 0, d = i ? G.U.rand(40, 120) : 0;
            this.hazard({ kind: 'zone', x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d * 0.8, r: 50,
                            delay: 1.05 + i * 0.12, dmg: this.shotDmg() * 1.15, type, color: col, boss: true });
          }
          c.wind = 0.5; this.anim.play('Shoot');
          break;
        }
        case 'beam': {     // rayos en abanico
          const n = ai.fury ? 5 : 3, sp = ai.fury ? 0.42 : 0.5;
          for (let i = 0; i < n; i++) {
            this.hazard({ kind: 'beam', x: this.x, y: this.y, angle: ang + (i - (n - 1) / 2) * sp, len: 400, w: 26,
                            delay: 1.0, dmg: this.shotDmg() * 1.2, type, color: col, boss: true });
          }
          c.wind = 1.0; c.after = 0.25; this.anim.play('Charge', { speed: 1.1 });
          break;
        }
        case 'volley':     // abanico de disparos
        case 'nova':       // anillo de disparos
          c.wind = (id === 'nova' ? 0.7 : 0.5) * f;
          this.anim.play('Charge', { speed: 1.4 });
          G.FX.ring(this.x, this.y, this.r, this.r * 2.4, col, c.wind * (G.Tiers && G.Tiers.windMul ? G.Tiers.windMul() : 1), 2);
          break;
      }
    }

    bossCast(dt, pl) {
      const ai = this.ai, c = ai.cast;
      c.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
      if (c.id === 'dash' && c.t >= c.wind) {
        if (!c.go) { c.go = true; this.anim.play('Attack', { speed: 1.6 }); }
        if (c.t >= c.wind + c.dur) return this.bossEnd();
        const sp = c.len / c.dur;
        return [Math.cos(c.ang) * sp, Math.sin(c.ang) * sp, 'Walk'];
      }
      if (c.t >= c.wind && !c.fired) {
        c.fired = true;
        const [ax, ay] = G.U.norm(pl.x - this.x, pl.y - this.y);
        if (c.id === 'volley') this.shoot(ax, ay, 1.1, ai.fury ? 9 : 7, 0.8);
        else if (c.id === 'nova') { const n = ai.fury ? 18 : 14; this.shoot(ax, ay, 6.2832 * (n - 1) / n, n, 0.7); }
        else if (c.id === 'slam') this.anim.play('Attack', { speed: 1.4 });
      }
      if (c.t >= c.wind + c.after) return this.bossEnd();
      return [0, 0, 'Idle'];
    }

    bossEnd() {
      const ai = this.ai;
      ai.cast = null;
      ai.cd = G.U.rand(1.3, 2.0);
      if (ai.fury && Math.random() < 0.35) ai.cd = 0.3;    // encadena otro
      return [0, 0, 'Idle'];
    }

    keepsDistance() { return ['ranged', 'fan', 'beamer', 'zoner', 'healer', 'summoner'].includes(this.behavior); }

    /**
     * Abre el abanico: cada salvaje aborda al jugador en un ángulo propio
     * (id estable) y, si hay un bolo, se despega del centroide.
     */
    steerCrowd(pl, dx, dy, dist) {
      if (this.boss || this.legend || this.judge || this.behavior === 'thief' || this.jump
          || this.phase === 'dash' || this.phase === 'aim' || this.phase === 'fuse') {
        return [dx, dy];
      }
      const slotA = (this.id * 2.399963229728653) % (Math.PI * 2);
      let ring = 40;
      if (this.behavior === 'shielder') ring = 95;
      else if (this.keepsDistance()) ring = this.reach() * 0.82;
      const [sx, sy] = G.U.norm(pl.x + Math.cos(slotA) * ring - this.x, pl.y + Math.sin(slotA) * ring - this.y);
      const w = G.U.clamp((220 - dist) / 140, 0, 0.65);
      dx += (sx - dx) * w;
      dy += (sy - dy) * w;
      [dx, dy] = G.U.norm(dx, dy);
      if (G.EnemyMgr && G.EnemyMgr.queryCircle) {
        const near = G.EnemyMgr.queryCircle(this.x, this.y, 52).filter(o => o !== this && !o.dead);
        if (near.length >= 4) {
          let cx = 0, cy = 0;
          for (const o of near) { cx += o.x; cy += o.y; }
          const [px, py] = G.U.norm(this.x - cx / near.length, this.y - cy / near.length);
          [dx, dy] = G.U.norm(dx + px * 0.40, dy + py * 0.40);
        }
      }
      return [dx, dy];
    }

    shotDmg() { return (this.def.shotDmg || 10) * (this.dmg / this.def.dmg); }

    /** Disparo normal de enemigo (uno, o varios en abanico). */
    shoot(ax, ay, spread = 0, n = 1, k = 1) {
      const slow = (G.Game && G.Game.player && G.Game.player.traitShotSlow) || 0;
      const sp = 190 * (G.Tiers ? G.Tiers.shotSpdMul() : 1) * (1 - slow), type = this.atkType;
      const base = Math.atan2(ay, ax);
      const weak = G.TypeStatus ? G.TypeStatus.outgoingMul(this) : 1;
      for (let i = 0; i < n; i++) {
        let a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
        if (this.blind > 0) {
          a += (Math.random() - 0.5) * 0.15 * this.blind * 2;
          if (Math.random() < 0.08) a += (Math.random() < 0.5 ? -1 : 1) * 0.4;
        }
        const shot = G.Projectiles.spawn({
          x: this.x, y: this.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          dmg: this.shotDmg() * k * weak, r: 7 * (G.Tiers && G.Tiers.attackAreaMul ? G.Tiers.attackAreaMul() : 1), life: 2.4, friendly: false, color: '#ff7a9e', mtype: type, cat: this.cat,
          vis: G.VFX.forType(type), owner: this
        });
        if (G.Coop.isHost) G.Coop.enemyShot(shot, type);
        if (G.Watch && G.Watch.hosting) G.Watch.note(['es', Math.round(shot.x), Math.round(shot.y), Math.round(shot.vx), Math.round(shot.vy), Math.round(shot.dmg * 100) / 100, shot.r, shot.life, type]);
      }
      this.anim.play('Shoot');
      G.FX.ring(this.x, this.y - G.LIFT, 4, 14, '#ff7a9e', 0.2, 2);
    }

    /** Lo que hace cada personalidad cuando le toca (anfitrión / solitario). */
    special(pl, dx, dy) {
      const col = G.U.TYPE_COLOR[this.atkType] || '#ff7a9e';
      switch (this.behavior) {
        case 'fan': {
          const n = Math.max(1, Math.min(this.def.fanN || 5, G.Enemies.fanCap(G.Game.st.time)));
          const spread = n <= 1 ? 0 : n === 2 ? 0.5 : n === 3 ? 0.6 : 0.9;
          this.shoot(dx, dy, spread, n, 0.65); break;
        }
        case 'beamer':
          // Rayo con aviso: primero se ve la franja en el suelo.
          this.hazard({ kind: 'beam', x: this.x, y: this.y, angle: Math.atan2(dy, dx), len: 360, w: 22,
                          delay: 1.0, dmg: this.shotDmg() * 1.05, type: this.atkType, color: col });
          this.anim.play('Charge', { speed: 1.2 });
          break;
        case 'zoner': {
          const n = G.U.randInt(1, this.def.zones || 3);
          for (let i = 0; i < n; i++) {
            this.hazard({ kind: 'zone', x: pl.x + (i ? G.U.rand(-70, 70) : 0), y: pl.y + (i ? G.U.rand(-55, 55) : 0), r: 44,
                            delay: 1.2, dmg: this.shotDmg() * 0.95, type: this.atkType, color: col });
          }
          this.anim.play('Shoot');
          break;
        }
        case 'healer': this.healAround(); break;
        case 'summoner': this.summon(); break;
        default: this.shoot(dx, dy);
      }
    }

    healAround() {
      // 7 % de la vida (era 15 %: con varios curanderos curaban más de lo que
      // pegabas), y más cuanto más fuerte pegas, pero cada vez menos: con el
      // doble de ataque cura un 27 % más, con 10 veces más un 124 %, y como
      // mucho ×2,5. (Como los enemigos que tienen más vida si haces más daño.)
      const pow = Math.max(1, ...G.Game.everyone().map(p => (p.atk > 0 && p.baseAtk > 0 ? p.atk / p.baseAtk : 1)));
      const k = 0.07 * Math.min(2.5, Math.pow(pow, 0.35));
      let n = 0;
      for (const e of G.EnemyMgr.queryCircle(this.x, this.y, 150)) {
        if (e.dead || e.hp >= e.maxHp) continue;
        const gain = e.maxHp * k * (G.TypeStatus ? G.TypeStatus.healMul(e) : 1);
        e.hp = Math.min(e.maxHp, e.hp + gain);
        G.FX.burst(e.x, e.y - e.bodyH * 0.6, '#7dffb0', 5, 60);
        n++;
      }
      this.anim.play('Charge');
      G.FX.ring(this.x, this.y, 8, 150, '#5fe08a', 0.5, 3);
      if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['fxr', Math.round(this.x), Math.round(this.y), 150, '#5fe08a']);
      if (n && G.Camera.sees(this.x, this.y, 0)) G.Audio.sfx('heal');
    }

    castShields() {
      const near = G.EnemyMgr.queryCircle(this.x, this.y, 160).filter(e => !e.dead)
        .sort((a, b) => G.U.dist2(a.x, a.y, this.x, this.y) - G.U.dist2(b.x, b.y, this.x, this.y)).slice(0, 6);
      for (const e of near) {
        e.shield = Math.max(e.shield, e.maxHp * 0.35);
        const dur = 8 * (G.TypeStatus ? G.TypeStatus.shieldDurMul(e) : 1);
        e.shieldT = Math.max(e.shieldT, dur);
      }
      this.anim.play('Charge');
      G.FX.ring(this.x, this.y, 8, 160, '#7fc8ff', 0.5, 3);
      if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['fxr', Math.round(this.x), Math.round(this.y), 160, '#7fc8ff']);
    }

    summon() {
      this.minions = this.minions.filter(m => !m.dead && G.EnemyMgr.get(m.id));
      // Con el tope general de enemigos (menos Pokémon en pantalla), con un pequeño margen.
      if (this.minions.length >= 4 || G.EnemyMgr.count > G.Spawner.CAP + 15) return;
      const dex = this._minion || this.def.minion || this.dex;
      const mon = G.DEX_BY[dex];
      const def = { dex, name: mon ? mon.name : '', hp: Math.round(this.def.hp * 0.35), spd: Math.round(this.def.spd * 1.1),
                    dmg: Math.round(this.def.dmg * 0.6), xp: Math.max(1, Math.round(this.def.xp * 0.25)), behavior: 'chase' };
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * 6.2832;
        const m = new Enemy(def, this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 22, this.sc || { hp: 1, spd: 1, dmg: 1 });
        G.EnemyMgr.add(m);
        this.minions.push(m);
        G.FX.burst(m.x, m.y - 8, '#c47bff', 8, 90);
      }
      this.anim.play('Charge');
      G.FX.ring(this.x, this.y, 8, 50, '#c47bff', 0.4, 3);
    }

    startFuse() {
      this.phase = 'fuse'; this.pt = 1.0;
      this.hazard({ kind: 'zone', x: this.x, y: this.y, r: 62, delay: 1.0, dmg: this.dmg * 1.4, type: this.atkType, color: '#ff7b3d' });
    }

    startJump(pl) {
      const tx = pl.x, ty = pl.y;
      this.jump = { sx: this.x, sy: this.y, tx, ty, t: -0.45, dur: 0.6 };
      this.anim.play('Charge', { speed: 1.4 });
      this.hazard({ kind: 'zone', x: tx, y: ty, r: 50, delay: 1.05, dmg: this.dmg * 1.2, type: this.atkType,
                      color: G.U.TYPE_COLOR[this.atkType] || '#ff7a9e' });
    }

    /** Salto: se agacha, vuela en arco y cae donde estabas. */
    updateJump(dt) {
      const j = this.jump;
      j.t += G.Tiers && G.Tiers.paceDt ? G.Tiers.paceDt(dt) : dt;
      if (j.t < 0) { this.anim.loop('Idle'); return; }
      const k = Math.min(1, j.t / j.dur);
      this.x = j.sx + (j.tx - j.sx) * k;
      this.y = j.sy + (j.ty - j.sy) * k;
      this.jumpLift = Math.sin(k * Math.PI) * 46;
      this.anim.dir = G.Sprites.dirFromAngle(Math.atan2(j.ty - j.sy, j.tx - j.sx));
      if (k >= 1) {
        this.jump = null; this.jumpLift = 0;
        if (!this.flying) G.World.collide(this);
        this.anim.play('Attack', { speed: 1.4 });
      }
    }

    /** Lo llama combat.js cuando te toca: anima el golpe. */
    strike(pl) {
      if (!this.anim.busy()) {
        this.anim.dir = G.Sprites.dirFromAngle(Math.atan2(pl.y - this.y, pl.x - this.x));
        this.anim.play('Attack', { speed: 1.5 });
      }
    }

    draw(ctx) {
    if (G.MegaCine && G.MegaCine.hides && G.MegaCine.hides(this)) return;
      if (this.captureHidden || this.cineHide) return;
      const alpha = this.dead ? G.U.clamp(this.fade / 0.5, 0, 1) : 1;
      if (alpha <= 0) return;
      const xf = this.cineXform;

      const gold = this.golden || this.behavior === 'thief' || (this.remote && !this.boss && G.Events.golden);
      if ((this.boss || this.shiny || gold || this.champ) && !this.dead && !xf) {
        ctx.save();
        ctx.globalAlpha = (gold && !this.boss ? 0.32 : this.champ ? 0.38 : 0.22) + Math.sin(this.bob * 0.5) * 0.06;
        ctx.fillStyle = this.champ ? this.champColor()
          : this.ai && this.ai.fury ? '#ff4a4a' : this.shiny ? '#9ae6ff' : gold ? '#ffd23f' : '#ffd95e';
        ctx.beginPath(); ctx.ellipse(this.x, this.y, this.r * (this.champ ? 1.85 : 1.6), this.r * 0.6, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = alpha * (xf && xf.alpha != null ? xf.alpha : 1);
      const shadowY = xf && xf.ground != null ? xf.ground : this.y;
      G.Sprites.drawShadow(ctx, this.dex, this.x, shadowY, this.scale);
      // Los que flotan ya van en el aire en su sprite: sólo se mecen un poco.
      // (Y los que saltan, en arco.)
      const lift = (this.flying && !this.boss ? 1 + Math.sin(this.bob) * 1.5 : 0) + (this.jumpLift || 0);
      const feetY = this.y - lift;
      if (xf && xf.aura > 0) {
        const cy = feetY - (this.bodyH || 36) * 0.42;
        const rad = (this.bodyH || 40) * 0.7;
        const g = ctx.createRadialGradient(this.x, cy, 4, this.x, cy, rad);
        g.addColorStop(0, `rgba(255,190,224,${(0.22 * xf.aura).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,190,224,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(this.x, cy, rad, 0, 6.2832);
        ctx.fill();
      }
      if (this.capturable) {
        // Pulso de escala anclado a los pies (latido débil: lub-dub + pausa).
        const t = performance.now() / 1000 + this.bob * 0.05;
        const p = (t % 1.05) / 1.05;
        let beat = 0;
        if (p < 0.12) beat = Math.sin(p / 0.12 * Math.PI);
        else if (p > 0.18 && p < 0.30) beat = Math.sin((p - 0.18) / 0.12 * Math.PI) * 0.55;
        const k = 1 + beat * 0.1;
        const glow = 0.45 + 0.25 * Math.sin(performance.now() / 180);
        ctx.translate(this.x, feetY);
        ctx.scale(k, k);
        drawStunOutline(ctx, this.anim, 0, 0, glow);
        this.anim.draw(ctx, 0, 0, { flash: this.flash > 0, alpha });
      } else if (xf) {
        const py = feetY - (this.bodyH || 36) * 0.42;
        ctx.translate(this.x, py);
        if (xf.rot) ctx.rotate(xf.rot);
        if (xf.flip) ctx.scale(1, -1);
        ctx.translate(-this.x, -py);
        const lowFx = G.Settings && G.Settings.fx === 0;
        if (!lowFx && xf.rim > 0.03) {
          ctx.save();
          ctx.globalAlpha *= xf.rim;
          ctx.filter = 'sepia(1) saturate(6) brightness(1.8)';
          this.anim.draw(ctx, this.x - G.Sprites.PX, feetY - G.Sprites.PX, { alpha: 1 });
          ctx.restore();
        }
        if (xf.shade > 0.04) {
          ctx.save();
          const b = (0.16 + (1 - xf.shade) * 0.55).toFixed(2);
          ctx.filter = `brightness(${b}) sepia(1) saturate(3)`;
          this.anim.draw(ctx, this.x, feetY, { alpha: 1 });
          ctx.restore();
          if (xf.core > 0.04) {
            ctx.save();
            ctx.globalAlpha *= xf.core;
            this.anim.draw(ctx, this.x, feetY, { alpha: 1 });
            ctx.restore();
          }
        } else {
          this.anim.draw(ctx, this.x, feetY, { flash: this.flash > 0, alpha: 1 });
        }
        if (G.RiftBoss && G.RiftBoss.drawMewMarks) G.RiftBoss.drawMewMarks(ctx, this.x, feetY, this.scale || 1, xf, this.anim.frame);
      } else {
        this.anim.draw(ctx, this.x, feetY, { flash: this.flash > 0, alpha });
      }
      ctx.restore();

      if (this.dead || (xf && !xf.keepHud)) return;

      // Escudo: burbuja azul.
      if (this.shield > 0 || (this.net && this.net.st & 4)) {
        ctx.save();
        ctx.globalAlpha = 0.35 + Math.sin(this.bob) * 0.08;
        ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(127,200,255,.14)';
        ctx.beginPath(); ctx.ellipse(this.x, this.y - this.bodyH * 0.45, this.r * 1.5, this.bodyH * 0.65, 0, 0, 6.2832);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      if (this.burn > 0 || this.poison > 0 || (this.net && this.net.st & 3)) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = this.burn > 0 || (this.net && this.net.st & 1) ? '#ff8a3d' : '#c86bdc';
        ctx.beginPath(); ctx.ellipse(this.x, this.y, this.r * 1.2, this.r * 0.5, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
      }
      // Veneno (Tóxico, Bomba Ácida): el dibujo es de vfx-poison.js (G.VFX.drawStatusBadPoison / drawStatusCorrode)
      if (G.VFX && (this.badPoison > 0 || this.corrodeT > 0 || (this.net && this.net.st & 48))) {
        const tm = performance.now() / 1000 + this.bob, yy = this.y - this.bodyH * 0.45;
        if ((this.badPoison > 0 || (this.net && this.net.st & 16)) && G.VFX.drawStatusBadPoison) {
          G.VFX.drawStatusBadPoison(ctx, this.x, yy, tm, { stacks: this.badPoison || 4, r: this.r || 14, bodyH: this.bodyH || 28 });
        }
        if ((this.corrodeT > 0 || (this.net && this.net.st & 32)) && G.VFX.drawStatusCorrode) {
          G.VFX.drawStatusCorrode(ctx, this.x, yy, tm, { stacks: 1, r: this.r || 14, bodyH: this.bodyH || 28 });
        }
      }
      if ((this.infestT > 0 || (this.net && this.net.st & 8)) && G.VFX && G.VFX.drawSwarm) {
        G.VFX.drawSwarm(ctx, this.x, this.y - this.bodyH * 0.45, performance.now() / 1000 + this.bob);
      }
      if (G.TypeStatus) G.TypeStatus.drawOverlays(ctx, this);

      // Apoyos: icono encima, para saber a quién ir primero.
      const SUP = { healer: 'heart', shielder: 'shield', summoner: 'friends' };
      const iconY = Math.round(this.y - this.bodyH - (this.hp < this.maxHp || this.champ || this.boss ? 26 : 18));
      if (SUP[this.behavior]) G.Icons.draw(ctx, SUP[this.behavior], Math.round(this.x - 6), iconY, 12);
      if (this.champ && G.Icons) G.Icons.draw(ctx, this.champIcon(), Math.round(this.x + (SUP[this.behavior] ? 8 : -6)), iconY, 12);

      if (this.affix) G.Elite.draw(ctx, this);
      else if (this.boss || this.champ || this.hp < this.maxHp) {
        const w = this.boss ? 90 : Math.max(22, this.r * 2);
        const y = this.y - this.bodyH - 10;
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.fillRect(this.x - w / 2, y, w, 3.4);
        ctx.fillStyle = this.boss ? '#ffcb3d' : '#ff5f6d';
        ctx.fillRect(this.x - w / 2, y, w * Math.max(0, this.hp / this.maxHp), 3.4);
      }
    }
  }

  // ---------------- gestor ----------------

  G.Enemy = Enemy;
  G.Enemy.CHAMP = CHAMP;

  G.EnemyMgr = (() => {
    let list = [];            // vivos
    let corpses = [];         // cayendo / desvaneciéndose
    const CELL = 52;
    const grid = new Map();
    const bucketPool = [];

    const byId = new Map();
    function clear() { list = []; corpses = []; grid.clear(); byId.clear(); infestGroups.clear(); }
    function all() { return list; }
    function add(e) {
      list.push(e);
      byId.set(e.id, e);
      if (G.Coop.isHost) G.Coop.enemyAdded(e);
      return e;
    }
    function get(id) { return byId.get(id); }

    /** Copia local de un enemigo del anfitrión (cooperativo). */
    function addRemote(o) {
      if (byId.has(o.id)) return byId.get(o.id);
      const def = { dex: o.dex, hp: o.hp, spd: 0, dmg: o.dmg, xp: 0, behavior: o.beh || 'remote' };
      const e = new Enemy(def, o.x, o.y, { hp: 1, spd: 1, dmg: 1 }, o.boss);
      e.id = o.id;
      e.remote = true;
      if (o.shiny) e.makeShiny();
      e.maxHp = o.hp; e.hp = o.hp;
      if (o.champ) e.makeChamp(o.champ, true);
      if (o.affix && G.Elite) G.Elite.dressRemote(e, o.affix.split(','));
      if (o.finale || (o.boss && (o.dex === 150 || o.dex === 249 || o.dex === 384) && G.RegionBoss && G.RegionBoss.active)) e.finale = true;
      if (o.boss && !e.finale && G.Rift && G.Rift.localIn) {
        e.legend = true;
        if (G.RiftBosses && G.RiftBosses.byDex(o.dex)) {
          e.riftBossDex = o.dex;
          e.flying = !G.RiftBosses.isGrounded(o.dex);
        }
      }
      if (o.summon) e.summon = true;
      if (e.finale && G.RegionBoss && G.RegionBoss.dressFinale) G.RegionBoss.dressFinale(e);
      e.net = { x: o.x, y: o.y, vx: 0, vy: 0, age: 0, dir: 0, anim: 0, st: 0, st2: 0 };
      list.push(e);
      byId.set(e.id, e);
      return e;
    }

    // --- arena de la grieta ---
    let stashed = null;

    /** Guarda los enemigos del mapa mientras dura la arena. */
    function stash() {
      stashed = list.filter(e => !e.dead);
      for (const e of stashed) byId.delete(e.id);
      list = []; corpses = [];
    }

    /** Al volver: quita los de la arena y devuelve los del mapa (avisando a los demás). */
    function restore() {
      for (const e of list) { byId.delete(e.id); if (G.Coop.isHost) G.Coop.enemyGone(e, false); }
      list = []; corpses = [];
      for (const e of stashed || []) add(e);
      stashed = null;
    }

    /** Invitado: borra las copias (llegarán otra vez del anfitrión). */
    function clearRemote() {
      for (const e of list) if (e.remote) byId.delete(e.id);
      list = list.filter(e => !e.remote);
      corpses = corpses.filter(e => !e.remote);
    }

    /** Quita una copia (el anfitrión dice que ha caído o que se ha alejado). */
    function removeRemote(id, died) {
      const e = byId.get(id);
      if (!e) return;
      byId.delete(id);
      if (died) { e.die(); G.Progress.kill(e); }
      const i = list.indexOf(e);
      if (i >= 0) list.splice(i, 1);
      if (died) corpses.push(e);
    }

    function key(cx, cy) { return cx * 73856093 ^ cy * 19349663; }

    function rebuildGrid() {
      for (const b of grid.values()) { b.length = 0; bucketPool.push(b); }
      grid.clear();
      for (const e of list) {
        if (e.dead) continue;
        const k = key(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
        let b = grid.get(k);
        if (!b) { b = bucketPool.pop() || []; grid.set(k, b); }
        b.push(e);
      }
    }

    /** Enemigos vivos cuyo círculo toca este círculo. */
    function queryCircle(x, y, r) {
      const out = [];
      const c0x = Math.floor((x - r) / CELL) - 1, c1x = Math.floor((x + r) / CELL) + 1;
      const c0y = Math.floor((y - r) / CELL) - 1, c1y = Math.floor((y + r) / CELL) + 1;
      if (!(c1x - c0x < 200 && c1y - c0y < 200)) return out;       // radio absurdo/Infinity: sin bucle
      for (let cy = c0y; cy <= c1y; cy++) {
        for (let cx = c0x; cx <= c1x; cx++) {
          const b = grid.get(key(cx, cy));
          if (!b) continue;
          for (const e of b) {
            if (e.dead) continue;
            const rr = r + e.r;
            if (G.U.dist2(x, y, e.x, e.y) <= rr * rr) out.push(e);
          }
        }
      }
      return out;
    }

    function separate(dt) {
      for (const e of list) {
        if (e.dead) continue;
        const cx = Math.floor(e.x / CELL), cy = Math.floor(e.y / CELL);
        let px = 0, py = 0, n = 0;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const b = grid.get(key(cx + i, cy + j));
            if (!b) continue;
            for (const o of b) {
              if (o === e || o.dead) continue;
              const min = (e.r + o.r) * 1.55;
              const dx = e.x - o.x, dy = e.y - o.y;
              const d2 = dx * dx + dy * dy;
              if (d2 > min * min || d2 < 1e-4) continue;
              const d = Math.sqrt(d2);
              const f = (min - d) / min;
              px += (dx / d) * f; py += (dy / d) * f;
              if (++n > 10) break;
            }
          }
        }
        if (n) {
          e.x += px * 88 * dt;
          e.y += py * 88 * dt;
          if (!e.flying) G.World.collide(e);
        }
      }
    }

    /** El jugador vivo más cercano (los caídos no atraen a nadie). */
    function nearestPlayer(players, x, y, e) {
      const a = G.Rift.arena;
      let pool = players;
      if (a && a.exclusive) {
        pool = e && e.legend ? players.filter(p => p.uid === a.uid) : players.filter(p => p.uid !== a.uid);
      }
      let best = null, bd = Infinity;
      for (const p of pool) {
        if (p.dead) continue;
        const d = G.U.dist2(x, y, p.x, p.y);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    }

    /**
     * @param players  [jugador local, ...compañeros]. Las estadísticas de la
     *                 run (derrotados, jefes) se apuntan en el primero.
     */
    // Segundos que un rezagado tiene que llevar fuera de la vista antes de volver por delante.
    const LAG_T = 2.5;

    function update(dt, players) {
      if (!Array.isArray(players)) players = [players];
      const pl = players[0];
      // Velocidad suavizada de cada jugador (vale también para los compañeros).
      for (const p of players) {
        if (p._px != null && dt > 0) {
          const k = Math.min(1, dt * 5);
          p._vx += ((p.x - p._px) / dt - p._vx) * k; p._vy += ((p.y - p._py) / dt - p._vy) * k;
          if (Math.abs(p.x - p._px) > 200 || Math.abs(p.y - p._py) > 200) p._vx = p._vy = 0;    // teletransporte
        } else { p._vx = 0; p._vy = 0; }
        p._px = p.x; p._py = p.y;
      }
      rebuildGrid();
      const P = G.Perf && G.Perf.on(), tAi = P ? performance.now() : 0;
      for (const e of list) {
        if (e.remote) e.netUpdate(dt);
        else {
          const tgt = nearestPlayer(players, e.x, e.y) || pl;
          e.update(dt, G.Combat && G.Combat.decoyFor ? G.Combat.decoyFor(e, tgt) : tgt);      // Sustituto: el boneco atrae a los cercanos
        }
      }
      if (P) G.Perf.add('ai', performance.now() - tAi);
      const tSep = P ? performance.now() : 0;
      if (!(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost)) separate(dt);
      if (P) G.Perf.add('separate', performance.now() - tSep);
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (e.remote) continue;
        if (e.dead) {
          if (e.capturable) {
            if (!e.killDone) {
              e.killDone = true;
              pl.kills++;
              if (e.boss && !e.judge && !e.invasion) pl.bosses++;
              if (G.Mastery) G.Mastery.onKill(pl);
              if (G.Research) G.Research.onKill(e);
              if (pl.abil && pl.abil.kill) pl.abil.kill(pl, e);
              G.Progress.kill(e);
              if (G.Mega) G.Mega.onKill(pl, e);
              if (G.Season && G.Season.onKill) G.Season.onKill(pl, e);
            }
            continue;
          }
          if (!e.killDone) {
            e.killDone = true;
            pl.kills++;
            if (e.boss && !e.judge && !e.invasion) pl.bosses++;
            if (G.Mastery) G.Mastery.onKill(pl);
            if (G.Research) G.Research.onKill(e);
            if (pl.abil && pl.abil.kill) pl.abil.kill(pl, e);
            G.Progress.kill(e);
            if (G.Mega) G.Mega.onKill(pl, e);
            if (G.Season && G.Season.onKill) G.Season.onKill(pl, e);
          }
          corpses.push(e);
          list.splice(i, 1);
          byId.delete(e.id);
          if (G.Coop.isHost) G.Coop.enemyGone(e, true);
          continue;
        }
        const near = nearestPlayer(players, e.x, e.y, e) || pl;
        // El duende del tesoro se escapa si no lo atrapas a tiempo.
        if (e.behavior === 'thief' && (e.life -= dt) <= 0) {
          G.FX.burst(e.x, e.y - 10, '#ffd23f', 16, 140);
          G.Spawner.say('¡' + e.name + ' se ha escapado!', 2.4);
          list.splice(i, 1); byId.delete(e.id);
          if (G.Coop.isHost) G.Coop.enemyGone(e, false);
          continue;
        }
        if (e.boss || e.shiny || G.Rift.inArena || (G.RegionBoss && G.RegionBoss.active)) continue;
        // Rezagados: los que se quedan atrás mientras corres y llevan un rato
        // FUERA DE LA VISTA (de todos) vuelven a salir por delante de ti. Así
        // no se puede huir sin más, y nunca desaparece uno que estés viendo.
        const d2 = G.U.dist2(e.x, e.y, near.x, near.y);
        const R = G.Camera.outerRadius() + 40;
        const unseen = d2 > R * R && !G.Camera.sees(e.x, e.y, 60);
        const sp = Math.hypot(near._vx || 0, near._vy || 0);
        const behind = sp > 40 && ((e.x - near.x) * near._vx + (e.y - near.y) * near._vy) < -0.2 * Math.sqrt(d2) * sp;
        if (unseen && behind) e.lagT += dt;
        else if (!unseen) e.lagT = 0;
        if ((unseen && e.lagT > LAG_T) || d2 > 1400 * 1400) {
          e.lagT = 0;
          if (!G.Spawner.ahead(e, near)) { list.splice(i, 1); byId.delete(e.id); if (G.Coop.isHost) G.Coop.enemyGone(e, false); }
        }
      }
      for (let i = corpses.length - 1; i >= 0; i--) {
        if (corpses[i].remote) corpses[i].netUpdate(dt); else corpses[i].update(dt, pl);
        if (corpses[i].fade <= 0) corpses.splice(i, 1);
      }
      if (corpses.length > 120) corpses.splice(0, corpses.length - 120);
    }

    /** Lo que hay que dibujar ordenado por Y junto al resto de la escena. */
    function drawables(cam) {
      const out = [];
      const pad = 80, shinyPad = pad + ((G.Trainer.run && G.Trainer.run.shinyPad) || 0);
      for (const e of corpses) if (cam.sees(e.x, e.y, 80)) out.push(e);
      for (const e of list) if (cam.sees(e.x, e.y, e.shiny ? shinyPad : pad)) out.push(e);
      return out;
    }

    function bossAlive() { return list.some(e => e.boss && !e.dead); }
    function shinies() { return list.filter(e => e.shiny && !e.dead); }

    return { clear, all, add, get, addRemote, removeRemote, stash, restore, clearRemote, update, drawables, queryCircle, rebuildGrid, bossAlive, shinies, nearestPlayer,
             get count() { return list.length; } };
  })();
})();
