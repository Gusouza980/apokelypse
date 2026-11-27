/* ============ elite.js — élites con afijos ============
 *
 * Un élite es un encuentro, no un efecto del mapa lleno: sale por calendario
 * (el primero a los 3 min, luego uno cada 80-100 s; sólo uno vivo hasta el
 * min 12, después dos), con 1 afijo (2 desde el min 10), aviso en pantalla,
 * flecha en el borde y botín garantizado. Sólo lo decide el anfitrión; las
 * copias del cooperativo reciben la lista de afijos para dibujarlos.
 *
 * Afijos (cada uno pide una respuesta distinta):
 *   mirror     Espejo: resiste (-50 %) el tipo que más has usado en los últimos
 *              15 s; lo recalcula cada 8 s.
 *   rayshield  Escudo de Rayos: un escudo que sólo rompen los críticos y los
 *              ataques de área. Lo demás casi no le hace daño.
 *   reflect    Reflejo: devuelve parte del daño de los proyectiles. Cuerpo a
 *              cuerpo y área no lo activan.
 *   blink      Salto: cada 7 s marca un punto cerca de ti y se teletransporta
 *              allí (0,8 s de aviso, con zona de daño).
 *
 *   summoner   Invocador: cada 6 s llama a 3 secuaces (hasta 6 vivos).
 *   trapper    Trampero: deja charcos pegajosos cerca de ti (aviso de 0,6 s, 9 s de vida,
 *              te frenan a la mitad). Se acaban cuando cae el élite. Sólo en el anfitrión.
 *   siphon     Sifón: pasados 12 s vivo, te roba experiencia y monedas cada 3 s. Lo
 *              robado lo suelta al caer.
 *   furious    Furioso: +7 % de velocidad y de daño por cada 10 % de vida que pierde.
 *
 * Reflejo y Escudo de Rayos no se combinan (el escudo ya castiga los proyectiles).
 */
G.Elite = (() => {
  const FIRST = 180, EVERY = [80, 100], TWO_AFFIX_FROM = 600, SECOND_FROM = 720;
  const HP_MUL = 5, DMG_MUL = 1.4, XP_MUL = 6;

  const AFFIX = {
    mirror:    { title: 'Espejo',           color: '#c9d6ff', icon: 'star',   desc: 'Resiste tu tipo más usado' },
    rayshield: { title: 'Escudo de Rayos',  color: '#ffe14d', icon: 'shield', desc: 'Sólo lo rompen críticos y área' },
    reflect:   { title: 'Reflejo',          color: '#ff8da8', icon: 'fist',   desc: 'Devuelve el daño de proyectiles' },
    blink:     { title: 'Salto',            color: '#b98bff', icon: 'boot',   desc: 'Se teletransporta junto a ti' },
    summoner:  { title: 'Invocador',        color: '#c47bff', icon: 'friends', desc: 'Llama a secuaces' },
    trapper:   { title: 'Trampero',         color: '#8fdc5a', icon: 'drop',   desc: 'Deja charcos que te frenan' },
    siphon:    { title: 'Sifón',            color: '#ff5f9a', icon: 'heart',  desc: 'Te roba experiencia y monedas' },
    furious:   { title: 'Furioso',          color: '#ff7b3d', icon: 'flame',  desc: 'Más fuerte cuanto más herido' }
  };
  const IDS = Object.keys(AFFIX);
  const CLASH = { reflect: 'rayshield', rayshield: 'reflect' };

  const AREA = { nova: 1, meteor: 1, vortex: 1, aura: 1, pulse: 1, quake: 1, cone: 1, sweep: 1, spin: 1, mine: 1, trail: 1, gust: 1, beam: 1, shove: 1, jet: 1 };
  const PROJ = { projectile: 1, homing: 1, bounce: 1, boomerang: 1, chain: 1, turret: 1 };

  const MIRROR_WINDOW = 15, MIRROR_EVERY = 8, MIRROR_CUT = 0.5;
  const SHIELD_FRAC = 0.3, SHIELD_BLEED = 0.2;
  const REFLECT_FRAC = 0.3, REFLECT_CAP = 0.04, REFLECT_CD = 0.5;
  const BLINK_EVERY = 7, BLINK_WARN = 0.8;
  const SUMMON_EVERY = 6, SUMMON_N = 3, SUMMON_MAX = 6, ACT_RANGE = 900;
  const TRAP_EVERY = 4, TRAP_MAX = 4, TRAP_R = 54, TRAP_WARN = 0.6, TRAP_LIFE = 9;
  const SIPHON_FIRST = 12, SIPHON_EVERY = 3, SIPHON_XP = 0.04, SIPHON_COINS = 4, SIPHON_RANGE = 520;
  const RAGE_STEP = 0.07, RAGE_MAX = 9;

  let nextT = 0, live = 0;
  let hist = [];            // [{ t, type, d }] golpes recientes del jugador (sólo si hay élite vivo)

  const T = s => (G.T ? G.T(s) : s);

  function reset() { nextT = FIRST + G.U.rand(0, 20); live = 0; hist = []; scanT = 0; }

  function alive() { return G.EnemyMgr.all().filter(e => e.elite && !e.dead); }

  function pickAffixes(n) {
    const pool = IDS.slice(), out = [];
    while (out.length < n && pool.length) {
      const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      if (out.some(o => CLASH[o] === id)) continue;
      out.push(id);
    }
    return out;
  }

  /** Estado de un afijo en el enemigo (host y copias: las copias sólo lo dibujan). */
  function setup(e, ids) {
    e.affix = ids;
    e.aff = { mirrorType: null, mirrorT: 0, shield: 0, shieldMax: 0, blinkT: BLINK_EVERY * 0.6, blink: null, reflCd: 0,
      sumT: 3, minions: [], pools: [], trapT: 2, sifT: SIPHON_FIRST, stolenXp: 0, stolenCoins: 0, rage: 0 };
    if (ids.includes('rayshield')) e.aff.shield = e.aff.shieldMax = Math.round(e.maxHp * SHIELD_FRAC);
  }

  /** Convierte un enemigo recién creado en élite (antes de añadirlo al gestor). */
  function dress(e, t) {
    e.elite = true;
    e.maxHp = e.hp = Math.round(e.maxHp * HP_MUL);
    e.dmg *= DMG_MUL;
    e.xp = Math.round(e.xp * XP_MUL);
    setup(e, pickAffixes(t >= TWO_AFFIX_FROM ? 2 : 1));
  }

  function dressRemote(e, ids) {
    e.elite = true;
    setup(e, ids);
  }

  function title(e) {
    return (e.affix || []).map(id => T(AFFIX[id].title)).join(' + ');
  }

  // ---------------- calendario ----------------

  let scanT = 0;
  function update(dt, players, t, bossFight) {
    scanT -= dt;
    if (scanT <= 0) { scanT = 0.5; live = alive().length; }
    if (t < nextT || bossFight) return;
    const max = t >= SECOND_FROM ? 2 : 1;
    const n = alive().length;
    if (n >= max) { nextT = t + 10; return; }
    const e = G.Spawner.spawnElite(t);
    nextT = t + (e ? G.U.rand(EVERY[0], EVERY[1]) : 4);
    if (e) {
      G.Spawner.say(T('¡Élite salvaje!') + ' ' + title(e), 3.4);
      G.Audio.sfx('boss');
    }
  }

  // ---------------- daño ----------------

  /** Cada golpe del jugador a cualquier enemigo, mientras haya un élite vivo (alimenta al Espejo). */
  function noteStrike(e, d) {
    const type = e._strike && e._strike.type;
    if (!live || !type) return;
    const now = performance.now() / 1000;
    hist.push({ t: now, type, d });
    if (hist.length > 400) hist.splice(0, hist.length - 400);
  }

  function topType() {
    const now = performance.now() / 1000;
    const sum = {};
    hist = hist.filter(h => now - h.t <= MIRROR_WINDOW);
    for (const h of hist) sum[h.type] = (sum[h.type] || 0) + h.d;
    let best = null, bv = 0;
    for (const k in sum) if (sum[k] > bv) { bv = sum[k]; best = k; }
    return best;
  }

  /** Antes de aplicar el golpe. Devuelve el daño ya modificado. */
  function onHurt(e, amount, eff) {
    const a = e.aff, ids = e.affix;
    if (!a || !ids) return amount;
    const s = e._strike || {};
    if (ids.includes('mirror') && a.mirrorType && s.type === a.mirrorType) {
      amount *= MIRROR_CUT;
    }
    if (ids.includes('rayshield') && a.shield > 0) {
      if (eff === 'crit' || AREA[s.kind]) {
        const take = Math.min(a.shield, amount);
        a.shield -= take;
        amount -= take;
        G.FX.dmgText(e.x, e.y - e.bodyH - 4, Math.round(take), '#ffe14d');
        G.FX.spark(e.x, e.y - e.bodyH * 0.5, '#ffe14d', 0, 0, 4);
        if (a.shield <= 0) { G.FX.ring(e.x, e.y, e.r, e.r * 3.4, '#ffe14d', 0.45, 4); G.Audio.sfx('hit'); }
      } else {
        amount *= SHIELD_BLEED;
      }
    }
    if (ids.includes('reflect') && PROJ[s.kind] && a.reflCd <= 0) {
      const pl = e._credit;
      if (pl && pl.hurt && !pl.dead && pl.maxHp) {
        a.reflCd = REFLECT_CD;
        const back = Math.min(amount * REFLECT_FRAC, pl.maxHp * REFLECT_CAP);
        pl.hurt(Math.max(1, back), s.type || null, true, s.cat || null);
        G.FX.spark(pl.x, pl.y - 12, AFFIX.reflect.color, 0, 0, 5);
        G.FX.ring(e.x, e.y - e.bodyH * 0.5, 6, e.r * 1.8, AFFIX.reflect.color, 0.25, 3);
      }
    }
    return amount;
  }

  // ---------------- por fotograma (sólo anfitrión) ----------------

  function tick(e, dt, pl) {
    const a = e.aff;
    if (!a || e.dead) return;
    const ids = e.affix;
    if (a.reflCd > 0) a.reflCd -= dt;
    if (ids.includes('mirror')) {
      a.mirrorT -= dt;
      if (a.mirrorT <= 0) { a.mirrorT = MIRROR_EVERY; a.mirrorType = topType(); }
    }
    const alivePl = pl && !pl.dead;
    if (ids.includes('furious')) rage(e, a);
    if (ids.includes('summoner') && alivePl && G.U.dist2(e.x, e.y, pl.x, pl.y) < ACT_RANGE * ACT_RANGE) {
      a.sumT -= dt;
      if (a.sumT <= 0) { a.sumT = SUMMON_EVERY; summon(e, a); }
    }
    if (ids.includes('trapper')) trapTick(e, a, dt, alivePl ? pl : null);
    if (ids.includes('siphon') && alivePl) siphonTick(e, a, dt, pl);
    if (ids.includes('blink') && alivePl && !(e.stunT > 0)) blinkTick(e, a, dt, pl);
  }

  function blinkTick(e, a, dt, pl) {
    if (a.blink) {
      a.blink.t -= dt;
      if (a.blink.t <= 0) {
        const b = a.blink;
        G.FX.burst(e.x, e.y - e.bodyH * 0.5, AFFIX.blink.color, 12, 150);
        e.x = b.x; e.y = b.y; e.kx = e.ky = 0; e.jump = null;
        G.FX.burst(e.x, e.y - e.bodyH * 0.5, AFFIX.blink.color, 12, 150);
        G.FX.ring(e.x, e.y, e.r, e.r * 3, AFFIX.blink.color, 0.35, 3);
        a.blink = null;
        a.blinkT = BLINK_EVERY;
      }
    } else {
      a.blinkT -= dt;
      if (a.blinkT <= 0) {
        const spot = blinkSpot(e, pl);
        if (!spot) { a.blinkT = 1; return; }
        a.blink = { t: BLINK_WARN, x: spot[0], y: spot[1] };
        e.hazard({ kind: 'zone', x: spot[0], y: spot[1], r: 62, delay: BLINK_WARN, dmg: e.dmg * 1.2,
                   type: e.atkType, color: AFFIX.blink.color });
      }
    }
  }

  function rage(e, a) {
    const steps = Math.min(RAGE_MAX, Math.floor((1 - e.hp / e.maxHp) * 10));
    if (steps <= a.rage) return;
    const k = Math.pow(1 + RAGE_STEP, steps - a.rage);
    a.rage = steps;
    e.spd *= k; e.dmg *= k;
    G.FX.ring(e.x, e.y, e.r, e.r * 3, AFFIX.furious.color, 0.4, 4);
    G.FX.burst(e.x, e.y - e.bodyH * 0.5, AFFIX.furious.color, 8, 130);
  }

  function summon(e, a) {
    a.minions = a.minions.filter(m => !m.dead && G.EnemyMgr.get(m.id));
    if (a.minions.length >= SUMMON_MAX || G.EnemyMgr.count > G.Spawner.CAP + 15) return;
    const dex = (G.Enemies.minionDex && G.Enemies.minionDex(e.dex)) || e.dex;
    const mon = G.DEX_BY[dex];
    if (!mon || !G.SPRITE_META[dex]) return;
    G.Sprites.preload([dex]);
    const def = { dex, name: mon.name, hp: Math.round(e.def.hp * 0.3), spd: Math.round(e.def.spd * 1.1),
                  dmg: Math.round(e.def.dmg * 0.5), xp: 1, behavior: 'chase' };
    for (let i = 0; i < SUMMON_N && a.minions.length < SUMMON_MAX; i++) {
      const ang = Math.random() * 6.2832;
      const m = new G.Enemy(def, e.x + Math.cos(ang) * 34, e.y + Math.sin(ang) * 26, e.sc || { hp: 1, spd: 1, dmg: 1 });
      G.EnemyMgr.add(m);
      a.minions.push(m);
      G.FX.burst(m.x, m.y - 8, AFFIX.summoner.color, 8, 90);
    }
    e.anim.play('Charge');
    G.FX.ring(e.x, e.y, 8, 60, AFFIX.summoner.color, 0.4, 3);
  }

  function trapTick(e, a, dt, pl) {
    for (let i = a.pools.length - 1; i >= 0; i--) {
      const p = a.pools[i];
      p.t += dt;
      if (p.t >= TRAP_LIFE) { a.pools.splice(i, 1); continue; }
      if (pl && p.t >= TRAP_WARN && G.U.dist2(pl.x, pl.y, p.x, p.y) < (TRAP_R + pl.r * 0.5) ** 2) {
        pl.slowT = Math.max(pl.slowT || 0, 0.3);
      }
    }
    if (!pl || G.U.dist2(e.x, e.y, pl.x, pl.y) > ACT_RANGE * ACT_RANGE) return;
    a.trapT -= dt;
    if (a.trapT <= 0 && a.pools.length < TRAP_MAX) {
      a.trapT = TRAP_EVERY;
      const ang = Math.random() * 6.2832, d = G.U.rand(0, 60);
      a.pools.push({ x: pl.x + Math.cos(ang) * d, y: pl.y + Math.sin(ang) * d * 0.8, t: 0 });
    }
  }

  function siphonTick(e, a, dt, pl) {
    a.sifT -= dt;
    if (a.sifT > 0) return;
    if (G.U.dist2(e.x, e.y, pl.x, pl.y) > SIPHON_RANGE * SIPHON_RANGE) { a.sifT = 0.5; return; }
    a.sifT = SIPHON_EVERY;
    const xp = Math.min(pl.xp || 0, Math.max(1, Math.round((pl.xpNext || 0) * SIPHON_XP)));
    const coins = Math.min(pl.coins || 0, SIPHON_COINS);
    if (xp <= 0 && coins <= 0) return;
    pl.xp -= xp; pl.coins -= coins;
    a.stolenXp += xp; a.stolenCoins += coins;
    G.FX.dmgText(pl.x, pl.y - 34, '-' + xp + ' XP', AFFIX.siphon.color);
    G.FX.spark(pl.x, pl.y - 14, AFFIX.siphon.color, e.x - pl.x, e.y - pl.y, 5);
    G.FX.ring(e.x, e.y, e.r, e.r * 2.6, AFFIX.siphon.color, 0.35, 3);
  }

  function blinkSpot(e, pl) {
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * 6.2832, d = G.U.rand(70, 130);
      const x = pl.x + Math.cos(ang) * d, y = pl.y + Math.sin(ang) * d * 0.8;
      if (!e.flying && !G.World.isFree(x, y, e.r)) continue;
      return [x, y];
    }
    return null;
  }

  // ---------------- muerte y botín ----------------

  function onDie(e) {
    const x = e.x, y = e.y;
    for (let i = 0; i < 12; i++) G.Pickups.drop('coin', x + G.U.rand(-44, 44), y + G.U.rand(-30, 30), 5);
    G.Pickups.drop('ticket', x + G.U.rand(-20, 20), y - 8, 1);
    const a = e.aff;
    if (a && a.stolenXp > 0) G.Pickups.dropXp(x, y, a.stolenXp);
    if (a && a.stolenCoins > 0) {
      const n = Math.min(8, a.stolenCoins);
      for (let i = 0; i < n; i++) G.Pickups.drop('coin', x + G.U.rand(-30, 30), y + G.U.rand(-20, 20), Math.ceil(a.stolenCoins / n));
    }
    if (Math.random() < 0.3) G.Pickups.drop('item', x - 22, y - 14, G.Items.roll());
    if (G.Events && G.Events.eliteDown) G.Events.eliteDown();
    G.Camera.kick(0.5);
    G.FX.ring(x, y, e.r, e.r * 5, e.affix && e.affix[0] ? AFFIX[e.affix[0]].color : '#ffd95e', 0.5, 5);
    G.Audio.sfx('bossDown');
  }

  // ---------------- dibujo ----------------

  function color(e) { return e.affix && e.affix[0] ? AFFIX[e.affix[0]].color : '#ffd95e'; }

  /** Después del sprite, en coordenadas de mundo. */
  function draw(ctx, e) {
    if (!e.affix || e.dead) return;
    const a = e.aff || {}, col = color(e), now = performance.now();
    // Aura en el suelo.
    ctx.save();
    ctx.globalAlpha = 0.34 + Math.sin(now / 220) * 0.08;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * 2.1, e.r * 0.7, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
    // Charcos del Trampero.
    if (a.pools) for (const p of a.pools) {
      const warn = p.t < TRAP_WARN, fade = Math.min(1, (TRAP_LIFE - p.t) / 1.5);
      ctx.save();
      ctx.globalAlpha = (warn ? 0.25 + Math.sin(now / 60) * 0.1 : 0.38) * fade;
      ctx.fillStyle = warn ? '#ffffff' : AFFIX.trapper.color;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, TRAP_R, TRAP_R * 0.7, 0, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 0.8 * fade; ctx.lineWidth = 2; ctx.strokeStyle = AFFIX.trapper.color; ctx.stroke();
      ctx.restore();
    }
    // Punto de llegada del Salto.
    if (a.blink) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(now / 70) * 0.25;
      ctx.strokeStyle = AFFIX.blink.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(a.blink.x, a.blink.y, 62, 62 * 0.8, 0, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    // Barra de vida grande + escudo + nombre.
    const w = Math.max(64, e.r * 2.6), x0 = e.x - w / 2, y0 = e.y - e.bodyH - 12;
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x0 - 1, y0 - 1, w + 2, 7);
    ctx.fillStyle = '#ff5f6d'; ctx.fillRect(x0, y0, w * Math.max(0, e.hp / e.maxHp), 5);
    if (a.shield > 0) {
      ctx.fillStyle = '#ffe14d'; ctx.fillRect(x0, y0 - 4, w * Math.min(1, a.shield / a.shieldMax), 3);
    }
    if (G.Icons) {
      let ix = e.x - (e.affix.length * 14) / 2 + 7;
      for (const id of e.affix) { G.Icons.draw(ctx, AFFIX[id].icon, Math.round(ix), Math.round(y0 - 14), 12); ix += 14; }
      if (a.mirrorType) G.Icons.draw(ctx, 'type:' + a.mirrorType, Math.round(e.x + w / 2 + 8), Math.round(y0 - 2), 12);
    }
    ctx.save();
    ctx.font = G.font(800, 10); ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)';
    const label = title(e);
    ctx.strokeText(label, e.x, y0 - 20); ctx.fillStyle = col; ctx.fillText(label, e.x, y0 - 20);
    ctx.restore();
  }

  /** Flechas en el borde hacia los élites fuera de pantalla. */
  function drawHud(ctx, w, h, F) {
    if (!G.Events || !G.Events.edgeArrow || !G.Camera || !G.EnemyMgr) return;
    for (const e of G.EnemyMgr.all()) {
      if (!e.elite || e.dead) continue;
      G.Events.edgeArrow(ctx, w, h, G.Camera, e.x, e.y, color(e), T('ÉLITE'), F);
    }
  }

  /** El Desgaste pide un élite pronto (si no hay uno ya en camino antes). */
  function hurry(t) { nextT = Math.min(nextT, t + 8); }

  return {
    hurry, reset, update, noteStrike, dress, dressRemote, onHurt, tick, onDie, draw, drawHud, title, AFFIX,
    /** Para pruebas (?dev). */
    debugSpawn(ids) { return G.Spawner.spawnElite(G.Game.st.time, ids); }
  };
})();
