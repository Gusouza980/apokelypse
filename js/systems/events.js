/* ============ events.js — eventos a mitad de partida y duendes del tesoro ============
 *
 * Cada 4-5 minutos (nunca con un jefe vivo ni en la grieta) pasa uno de estos:
 *
 *   horde   Horda de un tipo: 30 s en los que todos los que salen son de un
 *           mismo tipo (si tu tipo les gana, es tu momento)
 *   gold    Hora dorada: 30 s de enemigos dorados que dan el doble de
 *           experiencia y a veces sueltan monedas
 *   lost    Pokémon perdido: lo tocas, te sigue y lo llevas hasta la marca.
 *           Los enemigos le hacen daño; si cae (o tardas más de 2 min), se va.
 *           Premio: cura la mitad de la vida, monedas, un ticket y, 1 de cada
 *           5 veces, se une a tu colección.
 *
 *   silence Silencio: 40 s con tu ataque más usado bloqueado (el resto recarga
 *           un 15 % más rápido). Hace falta llevar 2 ataques o más.
 *   curse   Maldición: 40 s con tu tipo principal haciendo un 30 % menos de daño.
 *           Silencio y Maldición los decide cada ordenador según SU build.
 *
 *   wear    Desgaste: un objeto equipado (al azar) se rompe y vuelve a tu mochila
 *           cuando derrotas a un élite (o a los 2 min). Adelanta el siguiente élite.
 *
 *   pact    Pacto (sólo en solitario): te ofrecen un objeto épico o legendario a
 *           cambio de una maldición de 75 s (más daño recibido, más salvajes o
 *           dos élites). Si resistes, el objeto cae a tus pies. Si no, no pasa nada.
 *
 * Duendes del tesoro (1-2 por partida, ver Enemy behavior 'thief'): un
 * Meowth cargado de monedas (o, 1 de cada 8, un Gholdengo con un ticket ×10)
 * que huye y se escapa a los 15 s si no lo atrapas.
 *
 * Cooperativo: decide el anfitrión y avisa con 'ev' (ver coop.js). Todos ven lo
 * mismo y el premio es para todos.
 */
G.Events = (() => {
  const EVERY = [240, 300], DUR = 30, RULE_DUR = 40, LOST_TIME = 120;
  const THIEF_FIRST = [120, 240], THIEF_NEXT = [240, 360], THIEF_LIFE = 15;
  const POOL = ['horde', 'gold', 'lost', 'nomag', 'pressure', 'wlock', 'swarm', 'silence', 'curse', 'wear', 'pact'];
  const RULE = { nomag: 1, pressure: 1, wlock: 1, swarm: 1, silence: 1, curse: 1 };
  const CURSE_MUL = 0.7, SILENCE_CD = 0.85, WEAR_MAX = 120;
  const PACT_DUR = 75;
  const PACT_CURSE = {
    frail: { name: 'Fragilidad', desc: 'recibes un 50 % más de daño' },
    tide:  { name: 'Marea',      desc: 'salen un 80 % más de salvajes' },
    hunt:  { name: 'Cacería',    desc: 'dos élites te persiguen' }
  };
  let worn = null;      // id del objeto roto por el Desgaste (sólo en este ordenador)
  const authority = () => !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);

  let nextT = 0, cur = null, last = null, thiefT = 0, thieves = 0;
  let lost = null;      // { dex, name, x, y, hp, maxHp, state, follow, tx, ty, t, anim, r, hitCd, netT, grant }

  function reset() {
    applyNomag(false);
    restoreWorn(true);
    nextT = G.U.rand(EVERY[0], EVERY[1]);
    cur = null; last = null; lost = null;
    thiefT = G.U.rand(THIEF_FIRST[0], THIEF_FIRST[1]); thieves = 0;
  }

  function everyone() {
    return (G.Game && G.Game.everyone) ? G.Game.everyone() : (G.Game && G.Game.player ? [G.Game.player] : []);
  }

  function applyNomag(on) {
    for (const p of everyone()) {
      if (!p) continue;
      if (on) {
        if (p._evtMag) continue;
        p.magnet *= 0.15;
        p._evtMag = true;
      } else if (p._evtMag) {
        p.magnet /= 0.15;
        p._evtMag = false;
      }
    }
  }

  // ---------------- ciclo ----------------

  function update(dt, players, time) {
    if (cur) {
      if (!(cur.id === 'pact' && cur.state === 'offer')) cur.t += dt;
      if (cur.id === 'pact' && cur.state === 'on' && cur.curseId === 'hunt' && !cur.huntDone && cur.t >= 30 && authority()) {
        cur.huntDone = true;
        if (G.Spawner.spawnElite) G.Spawner.spawnElite(time);
      }
      if (cur.id !== 'lost' && cur.t >= cur.dur && authority()) end();
    }
    if (lost) lostTick(dt, players);
    if (((G.Judgment && G.Judgment.active) || (G.RegionBoss && G.RegionBoss.active)) && cur && cur.id !== 'lost' && authority()) { end(); return; }
    if (!authority() || G.Rift.inArena || G.Judgment.active || (G.RegionBoss && G.RegionBoss.active)) return;

    if (thieves < 2) {
      thiefT -= dt;
      if (thiefT <= 0) {
        if (G.EnemyMgr.bossAlive()) thiefT = 8;
        else { spawnThief(players, time); thieves++; thiefT = G.U.rand(THIEF_NEXT[0], THIEF_NEXT[1]); }
      }
    }

    if (cur) return;
    nextT -= dt;
    if (nextT > 0) return;
    if (G.EnemyMgr.bossAlive()) { nextT = 10; return; }
    nextT = G.U.rand(EVERY[0], EVERY[1]);
    const ids = POOL.filter(id => id !== last);
    start(G.U.pick(ids), time, players);
  }

  // ---------------- Silencio y Maldición (dependen de tu build) ----------------

  function localPl() { return G.Game && G.Game.player; }
  function mainType(pl) {
    const sum = {};
    for (const m of pl.dmgMoves || []) if (m.type) sum[m.type] = (sum[m.type] || 0) + (m.dealt || 0);
    let best = null, bv = 0;
    for (const k in sum) if (sum[k] > bv) { bv = sum[k]; best = k; }
    if (best) return best;
    const first = (pl.dmgMoves || [])[0];
    return (first && first.type) || (pl.types && pl.types[0]) || null;
  }
  // ---------------- Pacto ----------------

  function pactItem(pl) {
    for (let i = 0; i < 30; i++) {
      const id = G.Items.roll(undefined, pl, { boss: true });
      const r = G.Items.BY[id] && G.Items.BY[id].rarity;
      if (r === 'epic' || r === 'legend') return id;
    }
    return null;
  }
  /** Abre la oferta. Devuelve false si no se puede (cooperativo, sin objeto, juego no parable). */
  function offerPact() {
    const pl = localPl();
    if (G.Coop.active || (G.Watch && G.Watch.viewing) || !pl || !G.ActivesUI || !G.ActivesUI.openScreen) return false;
    const item = pactItem(pl);
    if (!item) return false;
    const curseId = G.U.pick(Object.keys(PACT_CURSE)), it = G.Items.BY[item], cu = PACT_CURSE[curseId];
    const col = G.Items.RARITY[it.rarity].color;
    cur = { id: 'pact', t: 0, dur: PACT_DUR, state: 'offer', item, curseId };
    const f = G.I18n.f;
    const ok = G.ActivesUI.openScreen({
      title: T('Un pacto oscuro'),
      sub: f('Maldición durante {x} s: {y}. Si resistes, el objeto es tuyo · <kbd>Esc</kbd> rechaza', PACT_DUR, T(cu.desc)),
      cards: [
        { icon: G.Icons.html(item, 36), color: col,
          name: f('Aceptar: {x}', T(it.name)), desc: T(it.desc) + ' · ' + f('Maldición: {x}', T(cu.name)),
          onPick: () => acceptPact() },
        { icon: G.Icons.html('ban', 36), name: T('Rechazar'), desc: T('Seguir como estás'), onPick: () => { cur = null; } }
      ],
      onCancel: () => { cur = null; }
    });
    if (!ok) cur = null;
    return ok;
  }
  function acceptPact() {
    if (!cur || cur.id !== 'pact') return;
    cur.state = 'on'; cur.t = 0;
    if (cur.curseId === 'hunt' && G.Spawner.spawnElite) G.Spawner.spawnElite(G.Game.st.time);
    say(G.I18n.f('¡Pacto sellado! {x}', T(PACT_CURSE[cur.curseId].name)), 3, '#ff8a5c');
    G.Audio.sfx('boss');
  }
  function pactReward() {
    const pl = localPl();
    if (!cur || cur.state !== 'on' || !pl || pl.dead || !G.Pickups) return;
    G.Pickups.drop('item', pl.x + 24, pl.y - 10, cur.item);
    say(G.I18n.f('¡Pacto cumplido! Recoge: {x}', T(G.Items.BY[cur.item].name)), 3.4, '#ffd95e');
  }

  function canWear(pl) { return !!pl && !!pl.items && pl.items.length > 0; }
  /** Desgaste: quita un objeto equipado (se guarda en `worn`). */
  function breakItem() {
    const pl = localPl();
    if (!canWear(pl) || (G.Watch && G.Watch.viewing)) return;
    const id = G.U.pick(pl.items);
    pl.items.splice(pl.items.indexOf(id), 1);
    if (pl.loadBase) pl.rebuildLoad();
    else { G.Items.BY[id].off(pl); pl._itemsOn = (pl._itemsOn || []).filter(x => x !== id); }
    worn = id;
    cur.itemName = G.Items.BY[id].name;
  }
  /** Devuelve el objeto roto (o lo suelta al suelo si ya no cabe). `quiet`: sin aviso. */
  function restoreWorn(quiet) {
    if (!worn) return;
    const id = worn; worn = null;
    const pl = localPl();
    if (!pl || !G.Items.BY[id] || !pl.items) return;
    if (!pl.hasItem(id)) {
      pl.equip(id);
      if (!pl.hasItem(id) && G.Pickups) G.Pickups.drop('item', pl.x + 20, pl.y - 10, id);
    }
    if (!quiet) say(G.I18n && G.I18n.f ? G.I18n.f('¡Recuperas {x}!', G.T(G.Items.BY[id].name)) : T('¡Recuperas tu objeto!'), 2.8);
  }
  function canSilence(pl) { return !!pl && !!pl.dmgMoves && pl.dmgMoves.length >= 2; }
  /** Elige el ataque / tipo afectado en ESTE ordenador. */
  function arm() {
    const pl = localPl();
    if (!cur || !pl || (G.Watch && G.Watch.viewing)) return;
    if (cur.id === 'silence' && canSilence(pl)) {
      let best = pl.dmgMoves[0];
      for (const m of pl.dmgMoves) if ((m.dealt || 0) > (best.dealt || 0)) best = m;
      if (!((best.dealt || 0) > 0)) best = G.U.pick(pl.dmgMoves);
      cur.moveId = best.id;
      cur.moveName = best.name || best.id;
    } else if (cur.id === 'curse') {
      cur.curseType = mainType(pl);
    }
  }

  function start(id, time, players) {
    if (id === 'silence' && !G.Coop.active && !canSilence(localPl())) id = 'curse';
    if (id === 'wear' && !G.Coop.active && !canWear(localPl())) id = 'curse';
    last = id;
    if (id === 'horde') {
      const types = G.Enemies.hordeTypes(time);
      if (!types.length) return start('gold', time, players);
      const type = G.U.pick(types);
      const defs = G.Enemies.hordeDefs(type, time);
      G.Sprites.preload(defs.map(d => d.dex));
      cur = { id, t: 0, dur: DUR, type, defs };
      G.Spawner.burst(Math.round(6 * G.Coop.scaleRate(players.length)));
    } else if (id === 'gold') {
      cur = { id, t: 0, dur: DUR };
      for (const e of G.EnemyMgr.all()) if (!e.remote) e.makeGolden();
    } else if (id === 'nomag') {
      cur = { id, t: 0, dur: RULE_DUR };
      applyNomag(true);
    } else if (id === 'pressure') {
      cur = { id, t: 0, dur: RULE_DUR };
    } else if (id === 'wlock') {
      const kinds = G.Weather && G.Weather.KINDS ? Object.keys(G.Weather.KINDS) : ['rain'];
      const type = G.U.pick(kinds);
      cur = { id, t: 0, dur: RULE_DUR, type };
      if (G.Weather && G.Weather.force) G.Weather.force(type, RULE_DUR);
      if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['wx', type, RULE_DUR]);
    } else if (id === 'pact') {
      if (!offerPact()) return start('swarm', time, players);
      return;
    } else if (id === 'wear') {
      cur = { id, t: 0, dur: WEAR_MAX };
      breakItem();
      if (G.Elite && G.Elite.hurry) G.Elite.hurry(time);
    } else if (id === 'swarm' || id === 'silence' || id === 'curse') {
      cur = { id, t: 0, dur: RULE_DUR };
      arm();
    } else {
      if (!spawnLost(players)) return;
      cur = { id, t: 0, dur: Infinity };
    }
    announce();
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) {
      G.Coop.broadcast(['ev', 's', id, cur.type || '', cur.dur === Infinity ? 0 : cur.dur]);
    }
  }

  function T(s) { return G.T ? G.T(s) : s; }

  function announce() {
    if (!cur) return;
    if (cur.id === 'horde') say('¡Horda de tipo ' + G.U.TYPE_NAME[cur.type] + '!', 3, G.U.TYPE_COLOR[cur.type]);
    else if (cur.id === 'gold') say('¡Hora dorada! Doble de experiencia', 3, '#ffd23f');
    else if (cur.id === 'nomag') say(T('¡El imán se seca!'), 3, '#ff8ad8');
    else if (cur.id === 'pressure') say(T('¡Presión! Más experiencia, más daño recibido'), 3, '#ff5f6d');
    else if (cur.id === 'wlock') {
      const nm = G.Weather && G.Weather.KINDS && G.Weather.KINDS[cur.type] ? G.T(G.Weather.KINDS[cur.type].name) : cur.type;
      const msg = G.I18n && G.I18n.f ? G.I18n.f('¡El clima se queda: {x}!', nm) : ('¡El clima se queda: ' + nm + '!');
      say(msg, 3.2, '#7fb8ff');
    } else if (cur.id === 'swarm') say(T('¡Enjambre! Salen más salvajes'), 3, '#ffe14d');
    else if (cur.id === 'wear') {
      say(cur.itemName && G.I18n && G.I18n.f ? G.I18n.f('¡Desgaste! {x} se rompe: derrota a un élite', G.T(cur.itemName)) : T('¡Desgaste!'), 3.4, '#ffb36b');
    } else if (cur.id === 'silence') {
      say(cur.moveName && G.I18n && G.I18n.f ? G.I18n.f('¡Silencio! {x} queda bloqueado', G.T(cur.moveName)) : T('¡Silencio! Sin ataque que bloquear'), 3.2, '#b5a4ff');
    } else if (cur.id === 'curse') {
      const nm = cur.curseType ? G.T(G.U.TYPE_NAME[cur.curseType] || cur.curseType) : '';
      say(nm && G.I18n && G.I18n.f ? G.I18n.f('¡Maldición! Tus ataques de tipo {x} pegan menos', nm) : T('¡Maldición!'), 3.2, '#c46bff');
    }
    else if (lost) say('¡Un ' + lost.name + ' se ha perdido! Búscalo y llévalo a la marca', 3.4, '#7dffb0');
    G.Audio.sfx(cur.id === 'gold' ? 'shiny' : 'surge');
  }

  function say(text, secs) { G.Spawner.say(text, secs, true); }

  function end() {
    if (!cur) return;
    applyNomag(false);
    restoreWorn();
    if (cur.id === 'pact') pactReward();
    cur = null;
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['ev', 'e']);
  }

  /** Lo que sale durante una horda (lo usa G.Enemies.bagAt). */
  function bag() { return cur && cur.id === 'horde' && cur.defs.length ? cur.defs : null; }

  // ---------------- duende del tesoro ----------------

  function spawnThief(players, time) {
    const gold = Math.random() < 0.125;
    const dex = gold ? 1000 : 52;
    const mon = G.DEX_BY[dex];
    if (!mon || !G.SPRITE_META[dex]) return;
    const pl = G.U.pick(players.filter(p => !p.dead).length ? players.filter(p => !p.dead) : players);
    G.Sprites.preload([dex]);
    const def = { dex, name: mon.name, behavior: 'thief', hp: Math.round(60 * (1 + time / 95) * (gold ? 1.5 : 1)),
                  spd: 92, dmg: 0, xp: 10, loot: gold ? 'ticket10' : 'coins' };
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.2832, d = G.U.rand(230, 300);
      const x = pl.x + Math.cos(a) * d, y = pl.y + Math.sin(a) * d * 0.8;
      if (!G.World.isFree(x, y, 14)) continue;
      const e = new G.Enemy(def, x, y, { hp: 1, spd: 1, dmg: 1 });
      e.life = THIEF_LIFE;
      G.EnemyMgr.add(e);
      G.FX.ring(x, y, 4, 40, '#ffd23f', 0.5, 3);
      G.Spawner.say(gold ? '¡Un ' + mon.name + ' con un ticket ×10! ¡Atrápalo antes de que huya!'
                         : '¡Un ' + mon.name + ' cargado de monedas! ¡Atrápalo antes de que huya!', 3.2);
      G.Audio.sfx('shiny');
      return;
    }
  }

  // ---------------- Pokémon perdido ----------------

  function spawnLost(players) {
    const alive = players.filter(p => !p.dead);
    const pl = G.U.pick(alive.length ? alive : players);
    const pool = G.DEX.filter(p => p.rarity <= 3 && !p.leg && G.SPRITE_META[p.dex] && !G.Sprites.hovers(p.dex));
    const mon = G.U.pick(pool);
    let at = null, to = null;
    for (let i = 0; i < 20 && !at; i++) {
      const a = Math.random() * 6.2832, d = G.U.rand(220, 300);
      const x = pl.x + Math.cos(a) * d, y = pl.y + Math.sin(a) * d * 0.8;
      if (G.World.isFree(x, y, 16)) at = [x, y];
    }
    for (let i = 0; i < 30 && at && !to; i++) {
      const a = Math.random() * 6.2832, d = G.U.rand(700, 850);
      const x = at[0] + Math.cos(a) * d, y = at[1] + Math.sin(a) * d * 0.85;
      if (G.World.isFree(x, y, 30)) to = [x, y];
    }
    if (!at || !to) return false;
    makeLost({ dex: mon.dex, x: at[0], y: at[1], tx: to[0], ty: to[1], state: 'wait', hp: 100, grant: Math.random() < 0.2 });
    G.Sprites.preload([mon.dex]);
    return true;
  }

  function makeLost(o) {
    const mon = G.DEX_BY[o.dex];
    lost = Object.assign({ name: mon ? mon.name : '', maxHp: 100, t: 0, hitCd: 0, netT: 0, follow: null,
                           anim: new G.Sprites.Animator(o.dex, 1), r: G.Sprites.bodyRadius(o.dex) }, o);
  }

  function lostTick(dt, players) {
    const L = lost;
    L.t += dt;
    L.anim.update(dt);
    if (!authority()) { L.anim.loop(L.moving ? 'Walk' : 'Idle'); return; }

    if (L.state === 'wait') {
      const p = players.find(o => !o.dead && G.U.dist2(o.x, o.y, L.x, L.y) < (o.r + L.r + 18) ** 2);
      if (p) { L.state = 'follow'; L.follow = p; say('¡' + L.name + ' te sigue! Llévalo a la marca verde', 3, '#7dffb0'); G.Audio.sfx('confirm'); }
      L.moving = false;
    } else {
      const p = L.follow && !L.follow.dead ? L.follow : players.find(o => !o.dead) || L.follow;
      const d = G.U.dist(L.x, L.y, p.x, p.y), keep = p.r + L.r + 14;
      L.moving = d > keep;
      if (L.moving) {
        const sp = Math.min(d - keep, Math.max(120, p.spd * 1.15) * dt);
        const [nx, ny] = G.U.norm(p.x - L.x, p.y - L.y);
        L.x += nx * sp; L.y += ny * sp;
        G.World.collide(L);
        L.anim.dir = G.Sprites.dirFromAngle(Math.atan2(ny, nx));
      }
      if (G.U.dist2(L.x, L.y, L.tx, L.ty) < 56 * 56) return rescued();
    }
    L.anim.loop(L.moving ? 'Walk' : 'Idle');

    // Los enemigos que lo tocan le hacen daño.
    if ((L.hitCd -= dt) <= 0) {
      const hits = G.EnemyMgr.queryCircle(L.x, L.y, L.r).filter(e => !e.dead && e.behavior !== 'thief');
      if (hits.length) {
        L.hitCd = 0.5;
        L.hp -= Math.min(30, hits.reduce((a, e) => a + 4 + e.dmg * 0.12, 0));
        L.flash = 0.1;
        G.FX.burst(L.x, L.y - 10, '#ff5f6d', 4, 60);
        if (L.hp <= 0) return gone('¡' + L.name + ' se ha asustado y ha huido…!');
      }
    }
    if (L.flash > 0) L.flash -= dt;
    if (L.t > LOST_TIME) return gone(L.name + ' se ha cansado de esperar y se ha ido…');

    if ((G.Coop.isHost || (G.Watch && G.Watch.hosting)) && (L.netT -= dt) <= 0) {
      L.netT = 0.1;
      G.Coop.broadcast(['ev', 'lp', L.dex, Math.round(L.x), Math.round(L.y), Math.round(L.hp), L.state === 'follow' ? 1 : 0,
                        Math.round(L.tx), Math.round(L.ty), L.anim.dir, L.moving ? 1 : 0]);
    }
  }

  function rescued() {
    const L = lost;
    for (let i = 0; i < 12; i++) G.Pickups.drop('coin', L.tx + G.U.rand(-40, 40), L.ty + G.U.rand(-30, 30), 5);
    G.Pickups.drop('ticket', L.tx, L.ty - 12, 1);
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['ev', 'rw', L.dex, L.grant ? 1 : 0]);
    reward(L.dex, L.grant);
    lost = null;
    end();
  }

  /** En cada ordenador: cura, y si toca, el Pokémon se une a tu colección. */
  function reward(dex, grant) {
    if (G.Watch && G.Watch.viewing) return;
    const pl = G.Game.player;
    if (pl && !pl.dead) { pl.heal(pl.maxHp * 0.5); G.FX.ring(pl.x, pl.y, 6, 70, '#5fe08a', 0.5, 3); }
    const name = (G.DEX_BY[dex] || {}).name || '';
    G.FX.burst(lost ? lost.tx : pl.x, lost ? lost.ty - 10 : pl.y, '#7dffb0', 24, 180);
    G.Audio.sfx('legend');
    if (grant && G.onRescue) G.onRescue(dex, name);
    else say('¡Has llevado a ' + name + ' a casa! Te lo agradece', 3.2, '#7dffb0');
  }

  function gone(msg) {
    if (G.Coop.isHost || (G.Watch && G.Watch.hosting)) G.Coop.broadcast(['ev', 'lx', msg]);
    say(msg, 3);
    lost = null;
    end();
  }

  // ---------------- red ----------------

  function onNet(ev) {
    switch (ev[1]) {
      case 's': {
        const id = ev[2];
        cur = { id, t: 0, dur: id === 'lost' ? Infinity : (ev[4] || (RULE[id] ? RULE_DUR : DUR)), type: ev[3] || null };
        if (id === 'nomag') applyNomag(true);
        if (id === 'silence' || id === 'curse') arm();
        if (id === 'wear') breakItem();
        if (id === 'wlock' && cur.type && G.Weather && G.Weather.force) G.Weather.force(cur.type, cur.dur);
        if (id !== 'lost') announce();
        break;
      }
      case 'e': applyNomag(false); restoreWorn(); cur = null; break;
      case 'lp': {
        const [, , dex, x, y, hp, follow, tx, ty, dir, moving] = ev;
        if (!lost || lost.dex !== dex) makeLost({ dex, x, y, tx, ty, hp, state: follow ? 'follow' : 'wait' });
        Object.assign(lost, { x, y, hp, tx, ty, moving: !!moving, state: follow ? 'follow' : 'wait' });
        lost.anim.dir = dir;
        break;
      }
      case 'rw': reward(ev[2], !!ev[3]); lost = null; break;
      case 'lx': say(ev[2], 3); lost = null; break;
    }
  }

  // ---------------- dibujo ----------------

  /** El Pokémon perdido y la marca, para ordenarlos por Y con el resto. */
  function drawables() {
    if (!lost) return [];
    const L = lost;
    const now = performance.now() / 1000;
    const goal = {
      y: L.ty - 4000,          // en el suelo, debajo de todo
      draw(ctx) {
        const k = 0.5 + Math.sin(now * 4) * 0.5;
        ctx.save();
        ctx.globalAlpha = 0.25 + k * 0.15;
        ctx.fillStyle = '#5fe08a';
        ctx.beginPath(); ctx.ellipse(L.tx, L.ty, 56, 40, 0, 0, 6.2832); ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.ellipse(L.tx, L.ty, 56, 40, 0, 0, 6.2832); ctx.stroke();
        ctx.restore();
        G.Icons.draw(ctx, 'heart', Math.round(L.tx - 8), Math.round(L.ty - 30 - k * 6), 16);
      }
    };
    const mon = {
      y: L.y,
      draw(ctx) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#7dffb0';
        ctx.beginPath(); ctx.ellipse(L.x, L.y, L.r * 1.5, L.r * 0.6, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
        G.Sprites.drawShadow(ctx, L.dex, L.x, L.y, 1);
        L.anim.draw(ctx, L.x, L.y, { flash: L.flash > 0 });
        const h = G.Sprites.bodyHeight(L.dex, 1);
        if (L.state === 'wait') {
          // "!" que bota encima: está esperando a que lo toques.
          const by = L.y - h - 14 - Math.abs(Math.sin(now * 5)) * 6;
          ctx.save();
          ctx.font = G.font(700, 16); ctx.textAlign = 'center';
          ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText('!', L.x, by);
          ctx.fillStyle = '#7dffb0'; ctx.fillText('!', L.x, by);
          ctx.restore();
        }
        const w = 30, y = L.y - h - 6;
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(L.x - w / 2, y, w, 3.4);
        ctx.fillStyle = '#5fe08a'; ctx.fillRect(L.x - w / 2, y, w * Math.max(0, L.hp / L.maxHp), 3.4);
      }
    };
    return [goal, mon];
  }

  /** Flecha en el borde hacia el Pokémon perdido (o hacia la marca, si ya te sigue). */
  function drawHud(ctx, w, h, pl, F) {
    const cam = G.Camera;
    if (lost) {
      const L = lost, to = L.state === 'wait' ? [L.x, L.y - 10] : [L.tx, L.ty];
      edgeArrow(ctx, w, h, cam, to[0], to[1], '#7dffb0', (L.state === 'wait' ? L.name : 'Marca') + ' · ' +
                Math.round(G.U.dist(pl.x, pl.y, to[0], to[1]) / 32) + ' m', F);
    }
    for (const e of G.EnemyMgr.all()) {
      if (e.behavior === 'thief' && !e.dead) edgeArrow(ctx, w, h, cam, e.x, e.y - 10, '#ffd23f', e.name, F);
      if (e.champ && !e.dead) {
        const label = e.name + ' · ' + (e.champTitle ? e.champTitle() : e.champ);
        edgeArrow(ctx, w, h, cam, e.x, e.y - 10, e.champColor ? e.champColor() : '#ffe14d', label, F);
      }
    }
    if (cur && cur.id !== 'lost' && !(cur.id === 'pact' && cur.state === 'offer')) {
      const left = Math.max(0, Math.ceil(cur.dur - cur.t));
      const HUD = {
        gold: ['HORA DORADA', '#ffd23f'],
        nomag: ['IMÁN SECO', '#ff8ad8'],
        pressure: ['PRESIÓN', '#ff5f6d'],
        wlock: ['CLIMA FIJO', '#7fb8ff'],
        swarm: ['ENJAMBRE', '#ffe14d'],
        silence: ['SILENCIO', '#b5a4ff'],
        curse: ['MALDICIÓN', '#c46bff'],
        wear: ['DESGASTE', '#ffb36b'],
        pact: ['PACTO', '#ff8a5c']
      };
      let txt, col;
      if (cur.id === 'horde') {
        txt = 'HORDA ' + G.U.TYPE_NAME[cur.type].toUpperCase();
        col = G.U.TYPE_COLOR[cur.type] || '#fff';
      } else {
        const h = HUD[cur.id] || ['EVENTO', '#fff'];
        txt = G.T ? G.T(h[0]) : h[0];
        col = h[1];
      }
      if (cur.id === 'silence' && cur.moveName) txt += ' · ' + G.T(cur.moveName);
      else if (cur.id === 'curse' && cur.curseType) txt += ' · ' + G.T(G.U.TYPE_NAME[cur.curseType] || cur.curseType) + ' -30 %';
      if (cur.id === 'pact' && cur.curseId) txt += ' · ' + T(PACT_CURSE[cur.curseId].name) + ' · ' + left + ' s';
      else if (cur.id === 'wear') txt += (cur.itemName ? ' · ' + G.T(cur.itemName) : '') + ' · ' + T('derrota a un élite');
      else txt += ' · ' + left + ' s';
      ctx.save();
      ctx.font = F(800, 12); ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.8)';
      ctx.strokeText(txt, w / 2, 112);
      ctx.fillStyle = col;
      ctx.fillText(txt, w / 2, 112);
      ctx.restore();
    }
  }

  function edgeArrow(ctx, w, h, cam, x, y, col, label, F) {
    const sx = (x - cam.left()) * cam.scale, sy = (y - cam.top()) * cam.scale;
    if (sx > 0 && sx < w && sy > 0 && sy < h) return;
    const M = 44, ex = G.U.clamp(sx, M, w - M), ey = G.U.clamp(sy, M + 70, h - M - 80);
    const a = Math.atan2(sy - ey, sx - ex), ca = Math.cos(a), sa = Math.sin(a);
    const pulse = 0.65 + Math.sin(performance.now() / 160) * 0.35;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.moveTo(ca * 30, sa * 30);
    ctx.lineTo(Math.cos(a + 2.45) * 15, Math.sin(a + 2.45) * 15);
    ctx.lineTo(Math.cos(a - 2.45) * 15, Math.sin(a - 2.45) * 15);
    ctx.closePath();
    ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = F(800, 11);
    ctx.textAlign = ca > 0.3 ? 'right' : ca < -0.3 ? 'left' : 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)';
    ctx.strokeText(label, -ca * 26, -sa * 24 + 4);
    ctx.fillStyle = col; ctx.fillText(label, -ca * 26, -sa * 24 + 4);
    ctx.restore();
  }

  return {
    reset, update, bag, onNet, drawables, drawHud, edgeArrow,
    get golden() { return !!cur && cur.id === 'gold'; },
    get current() { return cur ? cur.id : null; },
    get hurtMul() { return cur && cur.id === 'pressure' ? 1.35 : (cur && cur.id === 'pact' && cur.state === 'on' && cur.curseId === 'frail' ? 1.5 : 1); },
    /** Un élite ha caído: el Desgaste termina y vuelve el objeto. */
    eliteDown() { if (cur && cur.id === 'wear' && authority()) end(); },
    /** Silencio: este ataque está bloqueado en este ordenador. */
    silenced(m) { return !!cur && cur.id === 'silence' && !!cur.moveId && m.id === cur.moveId; },
    /** Silencio: el resto de ataques recargan algo más rápido. */
    cdBonus() { return cur && cur.id === 'silence' && cur.moveId ? SILENCE_CD : 1; },
    /** Maldición: multiplicador de daño del tipo maldito (sólo para el jugador de este ordenador). */
    typeCurse(type, pl) { return cur && cur.id === 'curse' && cur.curseType && type === cur.curseType && (!pl || pl === localPl()) ? CURSE_MUL : 1; },
    get xpMul() { return cur && cur.id === 'pressure' ? 1.8 : 1; },
    get spawnMul() { return cur && (cur.id === 'swarm' || (cur.id === 'pact' && cur.state === 'on' && cur.curseId === 'tide')) ? 1.8 : 1; },
    /** Para pruebas. */
    debugStart(id) { start(id, G.Game.st.time, G.Game.everyone()); },
    debugThief() { spawnThief(G.Game.everyone(), G.Game.st.time); },
    _dbg() { return lost && { x: lost.x, y: lost.y, tx: lost.tx, ty: lost.ty, state: lost.state, hp: lost.hp }; }
  };
})();
