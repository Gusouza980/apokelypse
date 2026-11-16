/* ============ invasion.js — Invasão: cartaz, arena e o Pokémon do treinador ============
 * O rival não passa por G.Combat.tick. Dispara projéteis com friendly:false
 * e, nos golpes de corpo, chama pl.hurt uma vez. A morte do jogador acaba
 * a run (não é a grieta). Só solo.
 */
G.Invasion = (() => {
  const CINE_T = 2.4;
  const BACK_T = 1.2;
  const ARENA_R = 11;
  const BASE = { hp: 52, spd: 60, dmg: 11, xp: 8 };
  const SHOT = new Set(['projectile', 'homing', 'bounce', 'boomerang', 'beam', 'cone', 'jet', 'stun', 'meteor', 'mine', 'turret', 'orbit', 'vortex', 'trail', 'charge']);
  const SHOT_EXTRA = new Set(['projectile', 'homing', 'bounce', 'boomerang']);
  const BODY = new Set(['melee', 'dash', 'spin', 'shove']);
  const AREA = new Set(['nova', 'quake', 'aura', 'pulse']);
  const LW = 240, LH = 135;
  /* Fundo do cartaz, um por treinador. O do Brock é o que foi aprovado no preview. */
  const THEMES = {
    brock: {
      bg: '#171c20', crack: '#101416',
      stripes: [
        ['#3e4448', 15], ['#6e675c', 8], ['#b7a48a', 5], ['#1c2226', 11],
        ['#8d9390', 12], ['#e7e0d2', 3], ['#5a5348', 13], ['#2a3136', 7],
        ['#9a7a52', 8], ['#d5d0c6', 3], ['#4a514f', 14]
      ],
      bits: ['#9aa19c', '#d9d3c6', '#5c6366', '#efe8da', '#8a7358'],
      floor: '#1c2428', lip: '#cbb892', base: '#2c383c',
      flash: '#f3ead2', title: '#f3ead4', stroke: '#1a120c', name: '#e2b56a', mon: '#d5cbb8',
      plate: 'rgba(12,16,18,0.72)'
    },
    misty: {
      bg: '#062838', crack: '#021820', rise: true, bitSp: 0.28,
      stripes: [
        ['#0c4a62', 14], ['#1a8ea8', 8], ['#7ee0ea', 4], ['#083044', 12],
        ['#146878', 11], ['#e8fbff', 3], ['#0e5870', 13], ['#042028', 7],
        ['#3ec4d4', 9], ['#b8f4f8', 3], ['#125868', 14]
      ],
      bits: ['#e8fbff', '#7ee0ea', '#b8f4f8', '#d6f6ff'],
      floor: '#063040', lip: '#7ee7f0', base: '#022830',
      flash: '#e8fbff', title: '#f4fffe', stroke: '#042028', name: '#7ee7f0', mon: '#d5eef2',
      plate: 'rgba(4,24,32,0.72)'
    },
    bugcatcher: {
      bg: '#10210c', crack: '#0a1408', bitSp: 0.36,
      stripes: [
        ['#2f6a28', 14], ['#173318', 10], ['#8fd45a', 4], ['#214e22', 12],
        ['#4a7a32', 11], ['#d8f0a8', 3], ['#1a4018', 13], ['#0e2410', 7],
        ['#6aaa40', 9], ['#e6f6c4', 3], ['#356832', 14]
      ],
      bits: ['#8fd45a', '#d8f0a8', '#4a7a32', '#e6f6c4', '#c6e070'],
      floor: '#1a2e12', lip: '#8fd45a', base: '#14240e',
      flash: '#e6f6c4', title: '#f4ffe4', stroke: '#0e2410', name: '#b6e86a', mon: '#d5e8c0',
      plate: 'rgba(10,22,8,0.72)'
    },
    ltsurge: {
      bg: '#10131c', crack: '#080a12', rise: true, bitSp: 0.7,
      stripes: [
        ['#1a2040', 14], ['#f0d040', 6], ['#101828', 12], ['#ffe98a', 3],
        ['#2a3560', 11], ['#c8a020', 8], ['#0c1020', 13], ['#fff6c8', 3],
        ['#3a4578', 10], ['#e8c020', 5], ['#161c34', 14]
      ],
      bits: ['#fff6c8', '#ffe14a', '#fff', '#f0d040'],
      floor: '#1a1608', lip: '#ffe14a', base: '#2a2208',
      flash: '#fff6c8', title: '#fff8e0', stroke: '#10131c', name: '#ffe14a', mon: '#f0e6c0',
      plate: 'rgba(12,14,22,0.72)'
    },
    erika: {
      bg: '#143018', crack: '#0c2010', bitSp: 0.32,
      stripes: [
        ['#2a6a38', 14], ['#f0b0c8', 4], ['#1a4424', 12], ['#7dce6a', 8],
        ['#245c30', 11], ['#e8f6d0', 3], ['#16381c', 13], ['#d07090', 4],
        ['#4a8a48', 10], ['#c8e8a0', 3], ['#1e5030', 14]
      ],
      bits: ['#f0b0c8', '#e8f6d0', '#7dce6a', '#ffd0e0', '#d8f0a8'],
      floor: '#1c3418', lip: '#7dce6a', base: '#14301a',
      flash: '#e8f6d0', title: '#f4ffe8', stroke: '#0c2010', name: '#d4f0a8', mon: '#f0d0dc',
      plate: 'rgba(10,24,12,0.72)'
    },
    koga: {
      bg: '#140818', crack: '#0c0410', bitSp: 0.55,
      stripes: [
        ['#3a1848', 14], ['#7dff4a', 4], ['#1a0c28', 12], ['#8a48b0', 9],
        ['#4a2060', 11], ['#e0c0ff', 3], ['#120818', 13], ['#5ad040', 4],
        ['#6a3090', 10], ['#c090e0', 3], ['#2a1038', 14]
      ],
      bits: ['#c45cff', '#7dff4a', '#e0c0ff', '#9a60d0'],
      floor: '#1a0c22', lip: '#c45cff', base: '#120818',
      flash: '#e0c0ff', title: '#f6e8ff', stroke: '#120818', name: '#e090ff', mon: '#d8c8e8',
      plate: 'rgba(14,6,20,0.72)'
    },
    sabrina: {
      bg: '#1a1030', crack: '#100818', rise: true, bitSp: 0.22,
      stripes: [
        ['#3a1868', 14], ['#ff7ad9', 5], ['#1a1038', 12], ['#f0d060', 3],
        ['#5a28a0', 11], ['#ffd0f0', 3], ['#140c28', 13], ['#c060e8', 8],
        ['#6a38b8', 10], ['#ffe0a0', 3], ['#2a1450', 14]
      ],
      bits: ['#ffb0ea', '#ffd0f0', '#f0d060', '#e090ff', '#fff'],
      floor: '#22143a', lip: '#ff7ad9', base: '#160c28',
      flash: '#ffd0f0', title: '#fff0fa', stroke: '#140c28', name: '#ffb0ea', mon: '#f0d8c8',
      plate: 'rgba(16,8,28,0.72)'
    },
    blaine: {
      bg: '#1a0c08', crack: '#100604', rise: true, bitSp: 0.62,
      stripes: [
        ['#6a2010', 14], ['#ff7818', 7], ['#2a1008', 12], ['#ffe08a', 3],
        ['#a03010', 11], ['#ffd0a0', 3], ['#1a0806', 13], ['#e04020', 8],
        ['#c05018', 10], ['#fff0c0', 3], ['#4a180c', 14]
      ],
      bits: ['#ffe08a', '#ff7818', '#fff0c0', '#ffd0a0', '#fff'],
      floor: '#2a120c', lip: '#ff7818', base: '#1a0c08',
      flash: '#fff0c0', title: '#fff4e4', stroke: '#1a0c08', name: '#ffb060', mon: '#f0d8c0',
      plate: 'rgba(20,8,4,0.72)'
    },
    giovanni: {
      bg: '#1a140e', crack: '#100c08', bitSp: 0.4,
      stripes: [
        ['#4a3828', 15], ['#2a2018', 10], ['#c4a574', 5], ['#1c1612', 12],
        ['#6a5340', 12], ['#e6d4b4', 3], ['#3a2c22', 13], ['#14100c', 7],
        ['#8a7048', 9], ['#d8c4a0', 3], ['#5a4634', 14]
      ],
      bits: ['#c4a574', '#e6d4b4', '#6a5340', '#d8c4a0', '#8a7048'],
      floor: '#241810', lip: '#c4a574', base: '#1c140e',
      flash: '#e6d4b4', title: '#f6ecdc', stroke: '#14100c', name: '#e0c080', mon: '#e0d4c4',
      plate: 'rgba(16,12,8,0.72)'
    }
  };

  function themeOf(trainer) {
    return THEMES[(trainer && trainer.id)] || THEMES.brock;
  }

  const low = document.createElement('canvas');
  low.width = LW;
  low.height = LH;
  const lx = low.getContext('2d');

  const portraits = {};
  let mode = null;          // 'cine' | 'fight' | 'back'
  let cine = null;
  let fight = null;
  let fired = false;
  let pending = false;
  let rollAcc = 0;

  function portraitOf(src) {
    if (!src) return null;
    let img = portraits[src];
    if (!img) {
      img = new Image();
      img.src = src;
      portraits[src] = img;
    }
    return img;
  }

  /** Região da run. A fase de teste, sem elenco próprio, usa Kanto. */
  function encounterRegion() {
    const g = (G.Regions && G.Regions.genOfRun) ? (G.Regions.genOfRun() | 0) : 0;
    if (G.InvasionData.roster(g).length) return g;
    const dev = !!(G.Tiers.run && G.Tiers.run.invasion);
    if (dev && G.InvasionData.roster(1).length) return 1;
    return g;
  }

  function busy() {
    return !!(G.Rift.inArena || G.Judgment.active || (G.RegionBoss && G.RegionBoss.active));
  }

  function applyKit(e, kit) {
    const n = id => (kit.stats.find(s => s.id === id) || { lvl: 0 }).lvl;
    const vit = id => kit.vitamins.filter(v => v === id).length;
    e.maxHp = Math.round((e.maxHp + 20 * n('hp') + 5 * vit('hp_up')) * 10);
    e.hp = e.maxHp;
    const atk = Math.pow(1.10, n('atk')) * (1 + 0.01 * (vit('protein') + vit('calcium')));
    const spd = Math.pow(1.07, n('spd')) * (1 + 0.02 * vit('carbos'));
    e.dmg *= atk;
    e.spd *= spd;
    e._baseDmg = e.dmg / atk;
    e._dmg0 = e.dmg;
    e._spd0 = e.spd;
    e._cdMul = Math.pow(0.92, n('cd'));
    e._radiusMul = Math.pow(1.12, n('area'));
    e._countAdd = n('shots');
    e._shotSpd = Math.pow(1.15, n('pspd'));
    e._regen = 0.9 * n('rgn');
    e._red0 = Math.min(0.7, 0.06 * n('def') + 0.02 * (vit('iron') + vit('zinc')));
    e._red = e._red0;
    e._bufs = [];
    e._slots = kit.attacks.concat(kit.buffs).map(s => {
      const m = G.Moves.instance(s.id, s.lvl);
      if (s.evolved && G.Moves.evolve) G.Moves.evolve(m);
      return { m, t: G.U.rand(0.15, 0.7) };
    }).filter(s => s.m);
    const orig = e.hurt.bind(e);
    e.hurt = (amount, color, dirX, dirY, knock, eff) => {
      const reduced = amount * (1 - Math.min(0.7, e._red || 0));
      const cap = (e.maxHp || 1) * 0.01;
      orig(Math.min(reduced, cap), color, dirX, dirY, knock, eff);
    };
    e.touchCd = 999;
    e.invasionKit = kit;
  }

  function spawnRival(mon, kit, x, y) {
    const def = {
      dex: mon.dex, name: mon.name, behavior: 'chase',
      hp: BASE.hp, spd: BASE.spd, dmg: BASE.dmg, xp: 0
    };
    const e = new G.Enemy(def, x, y, { hp: 1, spd: 1, dmg: 1 }, true);
    e.invasion = true;
    e.xp = 0;
    applyKit(e, kit);
    G.EnemyMgr.add(e);
    return e;
  }

  function syncBuffs(e, dt) {
    let dmgK = 1, spdK = 1, defA = 0, reg = e._regen || 0;
    const bufs = e._bufs || [];
    for (let i = bufs.length - 1; i >= 0; i--) {
      const b = bufs[i];
      b.t -= dt;
      if (b.t <= 0) { bufs.splice(i, 1); continue; }
      if (!b.stats) continue;
      for (const k in b.stats) {
        const v = b.stats[k] * b.n;
        if (k === 'patk' || k === 'satk' || k === 'atk' || k === 'dmg') dmgK += v;
        else if (k === 'spd') spdK += v;
        else if (k === 'def') defA += v;
        else if (k === 'regen' || k === 'rgn') reg += v;
      }
    }
    e.dmg = e._dmg0 * dmgK;
    e.spd = e._spd0 * spdK;
    e._red = Math.min(0.7, (e._red0 || 0) + Math.max(0, defA));
    if (reg > 0 && e.hp > 0) e.hp = Math.min(e.maxHp, e.hp + reg * dt);
  }

  function castBuff(e, m) {
    let b = e._bufs.find(x => x.id === m.id);
    if (!b) { b = { id: m.id, n: 0, t: 0, stats: null }; e._bufs.push(b); }
    b.n = Math.min(m.stacks || 1, b.n + 1);
    b.t = m.dur || 6;
    b.stats = m.stats || (m.stat ? { [m.stat]: m.amount || 0 } : null);
  }

  function hitDmg(e, m) {
    const base = e._baseDmg || e._dmg0 || 11;
    return (m.dmg || base) * (e.dmg / base);
  }

  function fireShot(e, pl, m, ang) {
    const sp = 220 * (e._shotSpd || 1);
    const col = (G.U.TYPE_COLOR && G.U.TYPE_COLOR[m.type]) || '#fff';
    G.Projectiles.spawn({
      friendly: false, x: e.x, y: e.y - 8,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      dmg: hitDmg(e, m), r: 7, life: 1.6, color: col, mtype: m.type, owner: e
    });
  }

  function tickRival(e, pl, dt) {
    if (!e || e.dead || pl.dead) return;
    e.touchCd = 999;
    syncBuffs(e, dt);
    const dist = Math.hypot(pl.x - e.x, pl.y - e.y);
    for (const slot of e._slots) {
      slot.t -= dt;
      if (slot.t > 0) continue;
      const m = slot.m;
      const cd = Math.max(0.45, (m.cd || 1) * (e._cdMul || 1));
      slot.t = cd;
      const kind = m.kind;
      if (kind === 'buff') { castBuff(e, m); continue; }
      if (kind === 'sweep') {
        const len = (m.range || 300) + (pl.r || 12);
        if (dist > len) { slot.t = 0.25; continue; }
        pl.hurt(hitDmg(e, m), m.type || e.atkType, false, m.cat || null);
        slot.t = Math.max(cd, m.dur || 1.4);
        if (e.anim && !e.anim.once) e.anim.play('Shoot');
        continue;
      }
      const rad = (m.radius || 36) * (e._radiusMul || 1);
      if (SHOT.has(kind)) {
        const extra = SHOT_EXTRA.has(kind) ? (e._countAdd || 0) : 0;
        const n = Math.max(1, (m.count || 1) + extra);
        const ang0 = Math.atan2(pl.y - e.y, pl.x - e.x);
        for (let i = 0; i < n; i++) fireShot(e, pl, m, ang0 + (i - (n - 1) / 2) * 0.18);
        if (e.anim && !e.anim.once) e.anim.play('Shoot');
      } else if ((BODY.has(kind) || AREA.has(kind)) && dist <= rad + (pl.r || 0)) {
        pl.hurt(hitDmg(e, m), m.type || e.atkType, false, m.cat || null);
        if (e.anim && !e.anim.once) e.anim.play('Attack');
      }
    }
  }

  function tickInvaders(dt, pl) {
    for (const e of G.EnemyMgr.all()) if (e.invasion && !e.dead) tickRival(e, pl, dt);
  }

  function enterArena(trainer, dex) {
    const pl = G.Game && G.Game.player;
    const mon = G.DEX_BY[dex];
    if (!pl || !mon || pl.dead) { mode = null; cine = null; return; }
    const ts = G.Tiles.T * G.Sprites.PX;
    const tx = 5000 + Math.floor(Math.random() * 3000);
    const ty = 5000 + Math.floor(Math.random() * 3000);
    const type = (mon.types && mon.types[0]) || 'rock';
    const ax = tx * ts + ts / 2;
    const ay = ty * ts + ts / 2;
    const kit = G.InvasionData.rollKit(pl, mon, null, !!(G.Tiers.run && G.Tiers.run.invasion));
    fight = {
      trainer, mon, kit,
      back: { x: pl.x, y: pl.y },
      biome: G.World.biome,
      endT: 0,
      xp: Math.round(BASE.xp * 8),
      rival: null
    };
    G.EnemyMgr.stash();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.Hazards.clear();
    G.World.setArena({ tx, ty, r: ARENA_R, type });
    G.World.setBiome(G.Tiles.arenaBiome(type), true);
    pl.x = ax;
    pl.y = ay + ts * 3;
    if (G.RunAllies && G.RunAllies.placeWith) G.RunAllies.placeWith(pl);
    G.Camera.x = pl.x;
    G.Camera.y = pl.y;
    fight.rival = spawnRival(mon, kit, ax, ay - ts * 2.2);
    mode = 'fight';
    cine = null;
    if (G.Game.flash) G.Game.flash('#e10e60', 0.45);
  }

  function finishReturn(pl) {
    const f = fight;
    mode = null;
    fight = null;
    if (!f || !pl) return;
    G.World.setArena(null);
    G.World.setBiome(f.biome, true);
    G.EnemyMgr.restore();
    G.Projectiles.clear();
    G.Combat.clearFields();
    G.Hazards.clear();
    pl.x = f.back.x;
    pl.y = f.back.y;
    if (G.RunAllies && G.RunAllies.placeWith) G.RunAllies.placeWith(pl);
    G.Camera.x = pl.x;
    G.Camera.y = pl.y;
    if (G.Game.flash) G.Game.flash('#c9a6ff', 0.6);
    if (f.xp > 0) G.Pickups.dropXp(pl.x, pl.y, f.xp, false);
  }

  function startCine(trainer, dex, only) {
    if (!trainer || !dex || mode) return false;
    portraitOf(trainer.portrait);
    G.Sprites.preload([dex], 4000, false, ['Idle']);
    cine = { t: 0, scroll: 0, frame: 0, acc: 0, trainer, dex, row: G.InvasionData.posterRow(dex), only: !!only };
    mode = 'cine';
    return true;
  }

  function beginInvasion() {
    if (fired || mode || G.Coop.active) return false;
    const pick = G.InvasionData.rollEncounter(encounterRegion());
    if (!pick || !startCine(pick.trainer, pick.dex, false)) return false;
    fired = true;
    pending = false;
    return true;
  }

  function cineTick(dt) {
    if (!cine) return;
    cine.t += dt;
    const burst = Math.exp(-cine.t * 3.2);
    cine.scroll += (78 + burst * 520) * dt;
    const meta = G.Sprites.animMeta(cine.dex, 'Idle');
    const durs = (meta && meta.d) || [16, 16, 16, 16];
    cine.acc += dt;
    const step = (durs[cine.frame] || 16) / 60;
    if (cine.acc >= step) {
      cine.acc -= step;
      cine.frame = (cine.frame + 1) % durs.length;
    }
    if (cine.t < CINE_T) return;
    const only = cine.only;
    const tr = cine.trainer;
    const dex = cine.dex;
    cine = null;
    mode = null;
    if (!only) enterArena(tr, dex);
  }

  function update(dt, pl, time) {
    if (!pl || G.Coop.active) return;
    if (mode === 'back' && fight) {
      fight.endT -= dt;
      if (fight.endT <= 0) finishReturn(pl);
      return;
    }
    if (mode !== 'cine') tickInvaders(dt, pl);
    if (mode === 'fight' && fight && fight.rival && (fight.rival.dead || fight.rival.hp <= 0)) {
      mode = 'back';
      fight.endT = BACK_T;
      return;
    }
    if (mode) return;
    const dev = !!(G.Tiers.run && G.Tiers.run.invasion);
    if (dev) {
      if (!fired && time >= 10 && !pl.dead) beginInvasion();
      return;
    }
    if (fired || pl.dead || busy()) return;
    if (!G.InvasionData.roster(encounterRegion()).length) return;
    if (pending) { beginInvasion(); return; }
    if (time < 120) return;
    if (time >= 480) { beginInvasion(); return; }
    rollAcc += dt;
    if (rollAcc < 45) return;
    rollAcc -= 45;
    if (Math.random() < 0.2) beginInvasion();
  }

  function reset() {
    mode = null;
    cine = null;
    fight = null;
    fired = false;
    pending = false;
    rollAcc = 0;
  }

  function ease(u) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3); }

  function stripeHash(n) {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }

  function wrap(v, m) { return ((v % m) + m) % m; }

  function drawBg(scroll, th) {
    const stripes = th.stripes;
    const stripeH = stripes.reduce((sum, s) => sum + s[1], 0);
    lx.setTransform(1, 0, 0, 1, 0, 0);
    lx.fillStyle = th.bg;
    lx.fillRect(0, 0, LW, LH);
    lx.save();
    lx.transform(1, -0.34, 0, 1, 0, LH * 0.22);
    const off = wrap(scroll, stripeH);
    for (let rep = -3; rep < 8; rep++) {
      let y = rep * stripeH - off - 30;
      const wave = Math.sin(rep * 1.1 + scroll * 0.008) * 3;
      let band = 0;
      for (const [color, h] of stripes) {
        const y0 = Math.round(y + wave);
        const cracks = 5;
        for (let c = 0; c < cracks; c++) {
          const x0 = -40 + ((LW + 200) / cracks) * c;
          const w = (LW + 200) / cracks + 1;
          const jog = Math.round((stripeHash(rep * 17 + band * 3 + c) - 0.5) * 8);
          lx.fillStyle = color;
          lx.fillRect(Math.round(x0), y0 + jog, Math.ceil(w) - 4, h);
        }
        lx.fillStyle = th.crack;
        lx.fillRect(-40, y0 + h - 1, LW + 160, 1);
        y += h;
        band++;
      }
    }
    lx.restore();
    const bits = th.bits;
    const n = 26;
    const sp0 = th.bitSp || 0.48;
    const dir = th.rise ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const sp = sp0 + (i % 5) * 0.16;
      const drift = (i % 2 ? 0.12 : -0.08);
      const y = wrap((i * 37 + 5) + scroll * sp * dir, LH + 18) - 8;
      const x = wrap((i * 53 + 11) + scroll * drift, LW + 24) - 8;
      const s = 2 + (i % 4 === 0 ? 2 : i % 3);
      const ix = Math.round(x), iy = Math.round(y);
      lx.fillStyle = bits[i % bits.length];
      lx.fillRect(ix, iy, s, s - (s > 2 ? 1 : 0));
    }
  }

  function drawCine(ctx, w, h) {
    if (!cine) return;
    const th = themeOf(cine.trainer);
    const floorAt = x => h * 0.80 + (h * 0.075) * (x / Math.max(1, w));
    drawBg(cine.scroll, th);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, 0, 0, w, h);
    const yL = floorAt(0), yR = floorAt(w);
    ctx.fillStyle = th.floor;
    ctx.beginPath();
    ctx.moveTo(0, yL); ctx.lineTo(w, yR); ctx.lineTo(w, h); ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = th.lip;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, yL); ctx.lineTo(w, yR); ctx.stroke();
    ctx.fillStyle = th.base;
    ctx.fillRect(0, h - 8, w, 8);

    const uB = ease(cine.t / 0.22);
    const face = portraitOf(cine.trainer && cine.trainer.portrait);
    if (face && face.complete && face.naturalWidth) {
      const bh = h * 0.76;
      const bw = bh * (face.naturalWidth / face.naturalHeight);
      const x = w * 0.02;
      const foot = floorAt(x + bw * 0.42);
      ctx.save();
      ctx.globalAlpha = uB;
      ctx.imageSmoothingEnabled = true;
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(face, x, foot - bh + 8, bw, bh);
      ctx.restore();
    }

    const uO = ease((cine.t - 0.16) / 0.24);
    const meta = G.Sprites.animMeta(cine.dex, 'Idle');
    const sh = G.Sprites.sheet(cine.dex, 'Idle');
    if (uO > 0 && meta && sh && sh.ready && sh.img && sh.img.naturalWidth) {
      const k = (h * 0.46) / meta.h;
      const x = w * 0.50;
      const y = floorAt(x) + (1 - uO) * 22;
      ctx.save();
      try {
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = uO;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(x, floorAt(x), 54 * (k / 2.4), 12, 0, 0, 6.2832);
        ctx.fill();
        ctx.drawImage(
          sh.img,
          cine.frame * meta.w, (cine.row || 0) * meta.h, meta.w, meta.h,
          Math.round(x - meta.ax * k), Math.round(y - meta.ay * k),
          Math.round(meta.w * k), Math.round(meta.h * k)
        );
      } catch (e) { /* retrato roto no tumba el cine */ }
      finally { ctx.restore(); }
    }

    const uT = ease((cine.t - 0.32) / 0.22);
    if (uT > 0) {
      const title = (G.T ? G.T('Invasión') : 'Invasión').toUpperCase();
      const raw = cine.trainer.name || '';
      const who = G.T ? G.T(raw) : raw;
      const monName = (G.DEX_BY[cine.dex] && G.DEX_BY[cine.dex].name) || '';
      const x = w * 0.94 + (1 - uT) * 48;
      const y = h * 0.42;
      ctx.save();
      ctx.globalAlpha = uT;
      ctx.fillStyle = th.plate;
      ctx.fillRect(x - 250, y - 36, 270, 112);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.font = G.font(700, 42);
      ctx.lineWidth = 8;
      ctx.strokeStyle = th.stroke;
      ctx.strokeText(title, x, y);
      ctx.fillStyle = th.title;
      ctx.fillText(title, x, y);
      ctx.font = G.font(700, 16);
      ctx.fillStyle = th.name;
      ctx.fillText(who, x, y + 36);
      ctx.fillStyle = th.mon;
      ctx.fillText(monName, x, y + 58);
      ctx.restore();
    }

    if (cine.t < 0.12) {
      ctx.save();
      ctx.globalAlpha = (1 - cine.t / 0.12) * 0.85;
      ctx.translate(w * 0.15, h * 0.5);
      ctx.rotate(-0.4);
      ctx.fillStyle = th.flash;
      ctx.fillRect(-w, -7, w * 2, 14);
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    update, reset, cineTick, drawCine,
    get active() { return mode === 'cine' || mode === 'fight' || mode === 'back'; },
    get cinematic() { return mode === 'cine'; },
    debugSpawn(dex) {
      const pl = G.Game && G.Game.player;
      if (!pl || G.Coop.active) return null;
      const want = dex | 0;
      const tr = G.InvasionData.TRAINERS.find(t => (t.team || []).indexOf(want) >= 0);
      const mon = tr && G.DEX_BY[want];
      if (!tr || !mon) return null;
      return spawnRival(mon, G.InvasionData.rollKit(pl, mon, null, !!(G.Tiers.run && G.Tiers.run.invasion)), pl.x, pl.y - 90);
    },
    debugCine() {
      const tr = G.InvasionData.byId.brock || G.InvasionData.TRAINERS[0];
      const dex = (tr.team && tr.team[0]) || 0;
      return startCine(tr, dex, true);
    },
    debugFight() {
      if (G.Coop.active || mode) return false;
      return beginInvasion();
    },
    debugRoll(on) {
      if (!on) return false;
      if (fired || pending || mode || (G.Tiers.run && G.Tiers.run.invasion) || G.Coop.active) return false;
      pending = true;
      return true;
    }
  };
})();
