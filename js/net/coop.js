/* ============ coop.js — partida cooperativa (hasta 4 jugadores) ============
 *
 * Quién manda en qué:
 *   ANFITRIÓN   enemigos (aparición, IA, vida, muerte), objetos del suelo,
 *               experiencia y nivel del equipo, reloj, fin de la partida.
 *   CADA UNO    su propio Pokémon: posición, vida, ataques y lo que le golpea.
 *               Sus golpes a enemigos se mandan al anfitrión, que los aplica.
 *
 * Los invitados ven COPIAS de los enemigos del anfitrión (enemy.remote) y los
 * ataques de los compañeros como "fantasmas" que no hacen daño (ver combat.js).
 *
 * Quién está eligiendo (objeto o vínculo) y quién ha elegido carta de nivel va
 * además en CADA envío (no sólo en un aviso suelto): si un aviso se pierde
 * porque la conexión parpadea, el siguiente envío lo arregla y nadie se queda
 * esperando a otro para siempre (pasaba en 2026-10).
 *
 * Mensajes (por net.js, unas 15 veces por segundo; 5 si va por el relé):
 *   invitado -> anfitrión  { k:'f', p:[estado], ev:[eventos] }
 *   anfitrión -> invitado  { k:'f', t, lv, xp, xn, ki, bo, co, p:{uid:[estado]},
 *                            e:[[id,x,y,vida,anim,dir,estados]], ev:[eventos],
 *                            ja:[x,y,anim,dir] (Arceus, sólo en la Sentencia) }
 *   anfitrión -> todos     { k:'start', seed, host, members:[{uid,name,dex,shiny}] }
 */
G.Coop = (() => {
  const ANIMS = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'];
  const COLORS = ['#ffcb3d', '#5fc8ff', '#7ee07a', '#ff8ad8'];
  // Mensajes por segundo: 15 por la conexión directa y 3 por el relé de la
  // Realtime Database (apagado: 1 $ el GB).
  const RATE_FAST = 1 / 15, RATE_SLOW = 1 / 3;
  const rateFor = u => (G.Net.slow(u) ? RATE_SLOW : RATE_FAST);
  const NEAR = 950;                     // radio de enemigos que se mandan a cada uno

  let active = false, host = false, me = null, hostUid = null;
  let local = null;                     // tu Player
  const mates = new Map();              // uid -> { uid, name, color, pl, connected, q:[], flushT, xpMul }
  let outEv = [];                       // invitado: eventos para el anfitrión
  let flushT = 0;
  let hitFrom = null;                   // invitado cuyo golpe se está aplicando (no repetirle el número)
  let api = {};                         // callbacks del juego (game.js)
  let waiting = new Set();              // subida de nivel: quién falta por elegir
  let holds = new Set();                // quién está eligiendo una fusión (la partida se para para todos)
  // El anfitrión mueve a los enemigos: si cambia de pestaña (o se le congela),
  // todo se para para todos. Antes los enemigos se quedaban quietos y los demás
  // seguían jugando con una ventaja enorme.
  let hostAway = false, stalled = false, lastHostAt = 0;
  // Cartas de nivel: número de la ronda (anfitrión), la última que te ha llegado
  // y la última que has elegido (invitado). Y el último "quién elige" aplicado.
  let levelSeq = 0, levelNow = 1, seenSeq = 0, doneSeq = 0, lastHo = '';
  const STALL_MS = 2500;
  let members = [];
  let pvp = false, pvpArena = false;
  const AT = 15 * 60;

  // ---------------- escalado de dificultad ----------------

  const scaleRate = n => pvp ? 1 : 1 + 0.75 * Math.max(0, n - 1);
  const scaleHp = n => pvp ? 1 : 1 + 0.2 * Math.max(0, n - 1);
  const scaleDmg = n => pvp ? 1 : 1 + 0.05 * Math.max(0, n - 1);

  /** PvP: cada uno lejos, en un rumbo andable (~700 px). Misma semilla = mismo sitio. */
  function pvpSpots(n) {
    const R = 700, out = [];
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * 6.2832 / n;
      let x = Math.cos(a0) * R, y = Math.sin(a0) * R;
      for (let k = 0; k < 28; k++) {
        const a = a0 + k * 0.13;
        const d = R + (k % 6) * 36;
        const cx = Math.cos(a) * d, cy = Math.sin(a) * d;
        if (G.World.isFree(cx, cy, 22)) { x = cx; y = cy; break; }
      }
      out.push([x, y]);
    }
    return out;
  }

  // ---------------- arranque / fin ----------------

  /**
   * @param cfg   { seed, host, members }
   * @param pl    tu Player (ya creado)
   * @param cb    { levelStart(lv), resume(), waiting(names), over(data), lost(msg), team(t), shiny(dex) }
   */
  function begin(cfg, pl, cb) {
    active = true;
    me = G.Net.uid; hostUid = cfg.host;
    host = me === hostUid;
    local = pl;
    api = cb;
    members = cfg.members;
    pvp = !!cfg.pvp;
    pvpArena = false;
    mates.clear();
    outEv = []; flushT = 0; waiting = new Set(); holds = new Set();
    hostAway = false; stalled = false; lastHostAt = performance.now();
    levelSeq = 0; levelNow = 1; seenSeq = 0; doneSeq = 0; lastHo = '';
    const n = cfg.members.length;
    const spots = pvp ? pvpSpots(n) : cfg.members.map((_, i) => [(i - (n - 1) / 2) * 34, 0]);
    cfg.members.forEach((m, i) => {
      const [x, y] = spots[i];
      if (m.uid === me) { pl.x = x; pl.y = y; pl.uid = me; pl.id = me; pl.coopHost = host; pl.tagColor = COLORS[i]; return; }
      const mon = G.DEX_BY[m.dex] || G.DEX_BY[25];
      const p = new G.Player(mon, {}, !!m.shiny);
      p.remote = true; p.uid = m.uid; p.id = m.uid; p.tag = m.name; p.tagColor = COLORS[i]; p.revLabel = pvp ? 'Eliminado' : 'Quédate a su lado';
      p.x = x; p.y = y;
      p.net = { x, y, ang: Math.PI / 2, walk: 0, hp: p.maxHp, maxHp: p.maxHp, dead: 0, mv: G.startMoveOf(mon.dex), ml: 1, mag: 78, aim: Math.PI / 2, rev: 0 };
      G.Sprites.preload([mon.dex], 8000, p.shiny);
      mates.set(m.uid, { uid: m.uid, name: m.name, color: COLORS[i], pl: p, connected: true, q: [], flushT: 0, xpMul: 1 });
    });
  }

  function end() {
    active = false; host = false; local = null;
    pvp = false; pvpArena = false;
    mates.clear(); outEv = []; waiting = new Set(); holds = new Set();
  }

  /** Te vas de la partida (los demás siguen). */
  function leave() {
    if (!active) return;
    if (host) {
      // Si se va el anfitrión, la partida termina para todos.
      emit(['ov', Object.assign(api.summary ? api.summary() : {}, { why: 'host' })]);
      flushAll();
    } else {
      outEv.push(['bye']);
      flushClient(true);
    }
    end();
  }

  // ---------------- lista de jugadores ----------------

  function players() {
    const out = [local];
    for (const m of mates.values()) if (m.connected) out.push(m.pl);
    return out;
  }
  function puppets() { const out = []; for (const m of mates.values()) if (m.connected) out.push(m.pl); return out; }

  /**
   * Multiplicador de la experiencia del equipo: la media de los bonus de
   * cada uno, y repartida entre los que sois (en grupo cae mucho más, y si no
   * se subiría de nivel el triple de rápido que en solitario).
   */
  function xpFactor() {
    if (pvp) return 1;
    let s = local.xpMul, n = 1;
    for (const m of mates.values()) if (m.connected) { s += m.xpMul || 1; n++; }
    return (s / n) / local.xpMul / (1 + 0.6 * (n - 1));
  }

  // ---------------- estado de un jugador ----------------

  const r1 = v => Math.round(v), r2 = v => Math.round(v * 100) / 100;

  function myState() {
    const all = local.allMoves();
    const orbs = all.filter(x => x.kind === 'orbit');
    const m = orbs[0] || all[0];
    return [r1(local.x), r1(local.y), r2(local.moveAngle), local.walking ? 1 : 0, r1(local.hp), r1(local.maxHp),
            local.dead ? 1 : 0, m ? m.id : '', m ? m.lvl : 1, r1(local.magnet), r2(local.aim), r2(local.xpMul),
            r2(local.reviveT || 0), api.choosing && api.choosing() ? 1 : 0, doneSeq, local.dex,
            r2(local.radiusMul || 1), local.countAdd | 0, orbs.map(o => o.id + ':' + o.lvl + ':' + (o.tier | 0)).join(','),
            api.watching ? api.watching() : '', local.orbitAdd | 0, r2(local.shotSpdMul || 1)];
  }

  function readState(a) {
    return { x: a[0], y: a[1], ang: a[2], walk: a[3], hp: a[4], maxHp: a[5], dead: a[6], mv: a[7], ml: a[8],
             mag: a[9], aim: a[10], xpMul: a[11], rev: a[12], ch: a[13], ld: a[14], dex: a[15],
             rm: a[16] || 1, ca: a[17] | 0, orbs: a[18] || '',
             wa: typeof a[19] === 'string' ? a[19].slice(0, 64) : '',
             oa: a[20] | 0, ss: a[21] > 0 ? a[21] : 1 };
  }

  function viewOf(m) {
    if (!m || !m.pl) return m && m.pl;
    if (m.pl.dead && m.pl.net && m.pl.net.wa) {
      const tgt = mates.get(m.pl.net.wa);
      if (tgt && tgt.pl && !tgt.pl.dead) return tgt.pl;
    }
    return m.pl;
  }

  // ---------------- envío ----------------

  /** Anfitrión: evento para todos los invitados (menos `except`). */
  function emit(ev, except) {
    if (!host) return;
    for (const m of mates.values()) if (m.connected && m.uid !== except) m.q.push(ev);
  }

  /** Anfitrión: evento sólo para los que están cerca (números de daño). */
  function emitNear(ev, x, y, except) {
    for (const m of mates.values()) {
      if (!m.connected || m.uid === except) continue;
      if (G.U.dist2(m.pl.x, m.pl.y, x, y) > 700 * 700) continue;
      if (m.q.length > 400) continue;
      m.q.push(ev);
    }
  }

  function enemyList(near) {
    const out = [];
    const r2n = NEAR * NEAR;
    for (const e of G.EnemyMgr.all()) {
      if (e.dead || G.U.dist2(e.x, e.y, near.x, near.y) > r2n) continue;
      const a = ANIMS.indexOf(e.anim.cur);
      out.push([e.id, r1(e.x), r1(e.y), Math.ceil(e.hp), a < 0 ? 0 : a, e.anim.dir,
                (e.burn > 0 ? 1 : 0) | (e.poison > 0 ? 2 : 0) | (e.shield > 0 ? 4 : 0) | (e.infestT > 0 ? 8 : 0) | (e.badPoison > 0 ? 16 : 0) | (e.corrodeT > 0 ? 32 : 0) | (e.magnet > 0 ? 64 : 0),
                G.TypeStatus ? G.TypeStatus.pack(e) : 0]);
    }
    return out;
  }

  function hostFrame(m) {
    const st = api.team();
    const p = { [me]: myState() };
    for (const o of mates.values()) {
      if (o.connected && o.uid !== m.uid && o.state) p[o.uid] = o.state;
    }
    const ev = m.q; m.q = [];
    const f = { k: 'f', t: r2(st.time), lv: st.level, xp: r2(st.xp), xn: st.xpNext, ki: st.kills, bo: st.bosses, co: st.coins, tk: [st.t1, st.t10],
                p, e: enemyList(viewOf(m)), ev };
    const ja = G.Judgment.netState();       // Arceus en la Sentencia
    if (ja) f.ja = ja;
    // Siempre: quién está eligiendo y, si hay cartas de nivel, cuáles (ver arriba).
    f.ho = holdNames();
    if (waiting.size) f.lu = [levelSeq, levelNow];
    return f;
  }

  function flushAll() { for (const m of mates.values()) if (m.connected) G.Net.send(m.uid, hostFrame(m)); }

  function flushClient(force) {
    if (!force && !outEv.length && flushT > 0) return;
    G.Net.toHost({ k: 'f', p: myState(), ev: outEv });
    outEv = [];
  }

  /** Cada fotograma (también en la pantalla de subida de nivel). */
  function tick(dt) {
    if (!active) return;
    if (host) {
      const now = performance.now();
      for (const m of mates.values()) {
        if (!m.connected) continue;
        // Un invitado con la pestaña oculta deja de enviar: sin esto el nivel (o la fusión) de todos
        // esperaba hasta que la conexión caía (30 s o más). Pasados 4 s sin noticias se sigue sin él;
        // si vuelve, su próximo envío (reconcile) lo reincorpora.
        if (!m.seenAt) m.seenAt = now;
        if (now - m.seenAt > 4000) {
          if (waiting.has(m.uid)) picked(m.uid);
          if (holds.has(m.uid)) holdOff(m.uid);
        }
        m.flushT -= dt;
        if (m.flushT > 0) continue;
        m.flushT = rateFor(m.uid);
        G.Net.send(m.uid, hostFrame(m));
      }
    } else {
      if (!stalled && performance.now() - lastHostAt > STALL_MS) { stalled = true; updateAway(); }
      flushT -= dt;
      if (flushT <= 0) {
        flushT = rateFor(hostUid);
        G.Net.toHost({ k: 'f', p: myState(), ev: outEv });
        outEv = [];
      }
    }
  }

  // ---------------- recepción ----------------

  G.Net.on((from, msg) => {
    if (!msg) return;
    if (msg.k === 'start') { if (G.Flow.startCoop) G.Flow.startCoop(msg); return; }
    if (!active || msg.k !== 'f') return;
    if (host) onClientFrame(from, msg); else if (from === hostUid) onHostFrame(msg);
  });

  G.Net.onPeer((u, mode) => {
    if (!active || (mode !== 'closed' && mode !== 'failed')) return;
    if (host) mateGone(u);
    else if (u === hostUid) { const cb = api.lost; end(); if (cb) cb('Se ha perdido la conexión con el anfitrión.'); }
  });

  function mateGone(u) {
    const m = mates.get(u);
    if (!m || !m.connected) return;
    m.connected = false;
    if (pvp && m.pl) { m.pl.dead = true; m.pl.eliminated = true; }
    G.Projectiles.clearOrbs(m.pl);
    G.Spawner.say(m.name + ' ha dejado la partida', 2.6);
    if (waiting.has(u)) picked(u);
    if (holds.has(u)) holdOff(u);
    if (api.mateLeft) api.mateLeft(m);
  }

  // --- en el anfitrión ---

  function onClientFrame(from, msg) {
    const m = mates.get(from);
    if (!m || !m.connected) return;
    m.seenAt = performance.now();
    if (msg.p) { m.state = msg.p; m.pl.net = readState(msg.p); m.xpMul = m.pl.net.xpMul || 1; reconcile(from, m.pl.net); }
    for (const ev of msg.ev || []) {
      switch (ev[0]) {
        case 'h': {
          const e = G.EnemyMgr.get(ev[1]);
          if (!e || e.dead || e.remote) break;
          hitFrom = from;
          const mate = mates.get(from);
          e._credit = mate && mate.pl;
          try { e.hurt(ev[2], ev[3], ev[4], ev[5], ev[6]); }
          finally { e._credit = null; hitFrom = null; }
          break;
        }
        case 's': {
          const e = G.EnemyMgr.get(ev[1]);
          if (!e || e.dead) break;
          if (ev[2] === 'b') e.applyBurn(ev[3]);
          else if (ev[2] === 'p') e.applyPoison(ev[3]);
          else if (ev[2] === 'z' && e.applyBadPoison) e.applyBadPoison(ev[3]);
          else if (ev[2] === 'a' && e.applyCorrode) e.applyCorrode(ev[3]);
          else if (ev[2] === 'u' && G.Combat.combustFrom) { const mt = mates.get(from); G.Combat.combustFrom(local, e, ev[3], mt && mt.pl); }   // Combustión del Fuego: la calcula el anfitrión (lee las quemaduras)
          else if (ev[2] === 'e' && e.applyBlaze) e.applyBlaze(ev[3]);                              // Incendio: marca de quien tiene la mejora
          else if (ev[2] === 's') e.applySlow(ev[3]);
          else if (ev[2] === 't' && e.applyStun) e.applyStun(ev[3]);
          else if (ev[2] === 'i' && e.applyInfest) e.applyInfest(ev[3]);
          else if (ev[2] === 'n' && e.applyMagnet) e.applyMagnet(ev[3]);   // Imán del Acero: la cuenta la lleva el anfitrión (bit 64 para el brillo)
          else if (G.TypeStatus && e.applyType) {
            const key = G.TypeStatus.keyOfCode(ev[2]);
            if (key) e.applyType(key, ev[3]);
          }
          break;
        }
        case 'c':
          G.Combat.ghostCast(m.pl, ev[1], ev[2], ev[3], ev[4], ev[5]);
          emit(['c', from, ev[1], ev[2], ev[3], ev[4], ev[5] | 0], from);
          break;
        case 'dc':            // Sustituto de un invitado: el anfitrión mueve a los enemigos, así que el señuelo tiene que estar aquí
          if (G.Combat.decoyFrom) G.Combat.decoyFrom(m.pl, +ev[1], +ev[2], +ev[3], +ev[4]);
          break;
        case 'pb':
          G.World.breakAt(ev[1], ev[2]);
          emit(['pb', ev[1], ev[2]], from);
          break;
        case 'lp': picked(from); break;
        case 'hs': holdOn(from); break;
        case 'pe': applyMateEvo(from, ev[2]); emit(['pe', from, ev[2]], from); break;
        case 'he': holdOff(from); break;
        case 're': G.Rift.enterRequest(from); break;
        case 'ph': strikePlayer(playerByUid(ev[1]), ev[2], ev[3]); break;
        case 'bye': mateGone(from); break;
      }
    }
  }

  /** Anfitrión: lo que dice cada envío del invitado manda sobre avisos que se hayan perdido. */
  function reconcile(from, n) {
    if (n.ch === undefined) return;                        // versión vieja del juego
    if (n.ch && !holds.has(from)) holdOn(from);
    else if (!n.ch && holds.has(from)) holdOff(from);
    if (waiting.has(from) && n.ld >= levelSeq) picked(from);
  }

  // --- en el invitado ---

  /** Invitado: se para (o sigue) según si el anfitrión está. */
  function updateAway() { if (api.away) api.away(hostAway || stalled ? nameOf(hostUid) : null); }

  // Anfitrión: al irse de la pestaña avisa a todos al momento (después ya no
  // podrá mandar nada) y al volver, que sigue.
  document.addEventListener('visibilitychange', () => {
    if (!active || !host) return;
    emit(['ha', document.hidden ? 1 : 0]);
    flushAll();
  });

  function onHostFrame(msg) {
    lastHostAt = performance.now();
    if (stalled) { stalled = false; updateAway(); }
    for (const ev of msg.ev || []) applyHostEvent(ev);
    if (msg.ja) G.Judgment.netApply(msg.ja);
    // Quién elige y las cartas de nivel, aunque se haya perdido algún aviso.
    if (msg.ho) {
      const k = msg.ho.join('|');
      if (k !== lastHo) { lastHo = k; api.hold && api.hold(msg.ho); }
      if (msg.lu && msg.lu[0] > seenSeq) { seenSeq = msg.lu[0]; api.levelStart(msg.lu[1]); }
      else if (!msg.lu && api.inLevelUp && api.inLevelUp()) api.resume();
    }
    api.syncTeam({ time: msg.t, level: msg.lv, xp: msg.xp, xpNext: msg.xn, kills: msg.ki, bosses: msg.bo, coins: msg.co,
                   t1: (msg.tk || [])[0], t10: (msg.tk || [])[1] });
    for (const u in msg.p || {}) {
      const m = mates.get(u);
      if (m) m.pl.net = readState(msg.p[u]);
    }
    const now = performance.now();
    for (const a of msg.e || []) {
      const e = G.EnemyMgr.get(a[0]);
      if (!e || !e.remote || e.dead) continue;
      const n = e.net;
      const dts = (now - (n.last || now)) / 1000;
      if (dts > 0.02 && dts < 1) {
        n.vx = G.U.clamp((a[1] - n.x) / dts, -600, 600);
        n.vy = G.U.clamp((a[2] - n.y) / dts, -600, 600);
      } else { n.vx = 0; n.vy = 0; }
      n.x = a[1]; n.y = a[2]; n.age = 0; n.last = now;
      e.hp = Math.min(e.maxHp, a[3]);
      n.anim = a[4]; n.dir = a[5]; n.st = a[6]; n.st2 = a[7] | 0;
    }
  }

  function applyHostEvent(ev) {
    switch (ev[0]) {
      case 'ne':
        G.EnemyMgr.addRemote({ id: ev[1], dex: ev[2], x: ev[3], y: ev[4], boss: !!ev[5], shiny: !!ev[6], hp: ev[7], dmg: ev[8], beh: ev[9], champ: ev[10] || '', finale: !!ev[11], summon: !!ev[12], affix: ev[13] || '' });
        break;
      case 'ed': G.EnemyMgr.removeRemote(ev[1], true); break;
      case 'eg': G.EnemyMgr.removeRemote(ev[1], false); break;
      case 'hn': {
        const e = G.EnemyMgr.get(ev[1]);
        if (e && !e.dead) {
          if (ev[3] === '#c6e86a') {
            e.flash = 0.06;
            G.FX.dmgText(e.x, e.y - e.bodyH - 4, ev[2], ev[3]);
            G.FX.spark(e.x, e.y - e.bodyH * 0.45, '#cbe86c', 0, 0, 2);
          } else e.showHurt(ev[2], ev[3]);
        }
        break;
      }
      case 'es':
        G.Projectiles.spawn({ x: ev[1], y: ev[2], vx: ev[3], vy: ev[4], dmg: ev[5], r: ev[6], life: ev[7],
                              friendly: false, color: '#ff7a9e', vis: G.VFX.forType(ev[8]), mtype: ev[8] });
        break;
      case 'c': { const m = mates.get(ev[1]); if (m) G.Combat.ghostCast(m.pl, ev[2], ev[3], ev[4], ev[5], ev[6]); break; }
      case 'item': api.item(ev[1]); break;
      case 'pk': G.Pickups.addRemote(ev[1], ev[2], ev[3], ev[4], ev[5]); break;
      case 'pc': G.Pickups.removeId(ev[1]); break;
      case 'mag': G.Pickups.pullAll(); G.FX.ring(local.x, local.y, 10, 420, '#ff9ed8', 0.6, 4); break;
      case 'bomb':
        G.FX.ring(ev[1], ev[2], 20, G.Camera.outerRadius(), '#ff7b3d', 0.5, 6);
        if (G.U.dist2(ev[1], ev[2], local.x, local.y) < 500 * 500) G.Camera.kick(0.8);
        G.Audio.sfx('break');
        break;
      case 'pb': G.World.breakAt(ev[1], ev[2]); break;
      case 'say': G.Spawner.say(ev[1], ev[2]); break;
      case 'heal': if (!local.dead) { local.heal(local.maxHp * ev[1]); G.FX.ring(local.x, local.y, 6, 60, '#5fe08a', 0.4, 3); } break;
      case 'xp': if (api.gainXp) api.gainXp(ev[1]); break;
      case 'coin':
        local.coins += ev[1] || 0;
        G.FX.dmgText(local.x, local.y - local.bodyH - 6, '+' + ev[1], '#ffd23f');
        G.Audio.sfx('coin');
        break;
      case 'tk':
        if (ev[1] === 'ticket') local.t1++; else local.t10++;
        if (api.bankTickets) api.bankTickets();
        G.Audio.sfx('shiny');
        break;
      case 'gift': if (!local.dead && G.Season) G.Season.applyGift(local, { c: ev[1] | 0, b: ev[2] || '', gold: !!ev[3], secret: !!ev[4] }); break;
      case 'gcd': if (G.Season) G.Season.giveBonus(local, !!ev[1]); break;
      case 'gf': if (G.Season) G.Season.giftFlight(ev[1], ev[2], ev[3], ev[4], !!ev[5]); break;
      case 'tok':
        if (ev[1] === 'rrTok') local.rerollTok = (local.rerollTok || 0) + 1;
        else local.banTok = (local.banTok || 0) + 1;
        G.Audio.sfx('confirm');
        G.UI.toast(ev[1] === 'rrTok' ? '+1 cambio' : '+1 veto');
        break;
      case 'ph': local.hurt(ev[1], ev[2] || null); break;
      case 'lu': if (!ev[2] || ev[2] > seenSeq) { seenSeq = ev[2] || seenSeq; api.levelStart(ev[1]); } break;
      case 'lw': api.waiting(ev[1]); break;
      case 'lr': api.resume(); break;
      case 'hp': lastHo = (ev[1] || []).join('|'); api.hold && api.hold(ev[1]); break;
      case 'ha': hostAway = !!ev[1]; updateAway(); break;
      case 'sh': api.shiny(ev[1]); break;
      case 'pe': applyMateEvo(ev[1], ev[2]); break;
      case 'ov': { const cb = api.over; const d = ev[1]; end(); cb(d); break; }
      case 'rift': case 'riftx': case 'arena': case 'aw': case 'al': case 'pva': case 'rs': G.Rift.onEvent(ev); break;
      case 'jd': case 'jk': G.Judgment.onEvent(ev); break;
      case 'rb': case 'rk': case 'ru': if (G.RegionBoss) G.RegionBoss.onEvent(ev); break;
      case 'wx': G.Weather.onEvent(ev); break;
      case 'ev': G.Events.onNet(ev); break;
      case 'td': if (G.SpawnTheme) G.SpawnTheme.onEvent(ev); break;
      case 'hz': G.Hazards.add(ev[1], true); break;
      case 'fxr': G.FX.ring(ev[1], ev[2], 8, ev[3], ev[4], 0.5, 3); break;
    }
  }

  // ---------------- ganchos que llaman los módulos del juego ----------------

  /** Tu ataque: los demás lo repiten como fantasma. */
  function cast(pl, m) {
    if (!active || pl !== local) return;
    if (host) emit(['c', me, m.id, m.lvl, r2(pl.aim), m.evolved ? 1 : 0, m.tier | 0]);
    else outEv.push(['c', m.id, m.lvl, r2(pl.aim), m.evolved ? 1 : 0, m.tier | 0]);
  }

  // invitado
  function hit(e, d, color, dx, dy, knock) { outEv.push(['h', e.id, d, color, r1(dx), r1(dy), knock || 0]); }
  function status(e, kind, val) { outEv.push(['s', e.id, kind, val]); }

  function playerByUid(u) {
    if (!u) return null;
    if (local && (local.uid === u || me === u)) return local;
    const m = mates.get(u);
    return m ? m.pl : null;
  }

  /** Arena PvP: el daño a un rival lo aplica su dueño (la vida la manda él). */
  function strikePlayer(tgt, dmg, type) {
    if (!pvpArena || !tgt || tgt.dead || tgt.eliminated) return;
    if (tgt === local || tgt.uid === me) { local.hurt(dmg, type || null); return; }
    if (host) {
      const m = mates.get(tgt.uid);
      if (m) m.q.push(['ph', dmg, type || '']);
    } else {
      outEv.push(['ph', tgt.uid, dmg, type || '']);
    }
  }

  // anfitrión
  function hurtShown(e, d, color) { emitNear(['hn', e.id, d, color], e.x, e.y, hitFrom); }
  function enemyAdded(e) {
    emit(['ne', e.id, e.dex, r1(e.x), r1(e.y), e.boss ? 1 : 0, e.shiny ? 1 : 0, Math.ceil(e.maxHp), r2(e.dmg), e.behavior, e.champ || '', e.finale ? 1 : 0, e.summon ? 1 : 0, e.affix ? e.affix.join(',') : '']);
  }
  function enemyGone(e, died) { emit([died ? 'ed' : 'eg', e.id]); }
  function enemyShot(p, type) { emit(['es', r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), r2(p.dmg), p.r, p.life, type]); }
  function pickupAdded(o) { emit(['pk', o.id, o.kind, r1(o.x), r1(o.y), o.value]); }
  function pickupGone(id) { emit(['pc', id]); }
  function say(text, secs) { emit(['say', text, secs]); }

  function propBroken(p) {
    if (host) emit(['pb', p.tx, p.ty]);
    else outEv.push(['pb', p.tx, p.ty]);
  }

  /** Anfitrión: alguien ha cogido un objeto. Devuelve true si es para ti. */
  function collected(p, who) {
    emit(['pc', p.id]);
    if (p.kind === 'magnet') emit(['mag']);
    if (p.kind === 'bomb') emit(['bomb', r1(who.x), r1(who.y)]);
    if ((p.kind === 'heal' || p.kind === 'item' || p.kind === 'rrTok' || p.kind === 'banTok') && who !== local) {
      const m = mates.get(who.uid);
      if (m) {
        if (p.kind === 'heal') m.q.push(['heal', 0.3]);
        else if (p.kind === 'item') m.q.push(['item', p.value]);
        else m.q.push(['tok', p.kind]);
      }
    }
    if (!pvp || who === local) return;
    const m = mates.get(who.uid);
    if (!m) return;
    if (p.kind === 'xp' || p.kind === 'xpBig') m.q.push(['xp', p.value]);
    else if (p.kind === 'coin') m.q.push(['coin', p.value]);
    else if (p.kind === 'ticket' || p.kind === 'ticket10') m.q.push(['tk', p.kind]);
  }

  /**
   * Anfitrión, Amigo secreto: `from` recogió un regalo y va para `to` (otro jugador vivo).
   * `to` recibe el premio y `from` cobra su bonus; todos ven volar el regalo.
   */
  function secretGift(from, to, g) {
    const gold = !!g.gold;
    const sg = { c: g.c, b: g.b, gold, secret: true };
    if (to === local) G.Season.applyGift(local, sg);
    else { const m = mates.get(to.uid); if (m) m.q.push(['gift', g.c | 0, g.b || '', gold ? 1 : 0, 1]); }
    if (from === local) G.Season.giveBonus(local, gold);
    else { const m = mates.get(from.uid); if (m) m.q.push(['gcd', gold ? 1 : 0]); }
    G.Season.giftFlight(from.x, from.y, to.x, to.y, gold);
    emit(['gf', r1(from.x), r1(from.y), r1(to.x), r1(to.y), gold ? 1 : 0]);
  }

  /** Anfitrión: el regalo que ha cogido un compañero (se lo aplica él mismo al recibirlo). */
  function giftTo(who, g) {
    const m = mates.get(who.uid);
    if (m) m.q.push(['gift', g.c | 0, g.b || '', g.gold ? 1 : 0]);
  }

  function shinyCaught(e) { emit(['sh', e.dex]); }

  function applyMateEvo(uid, dex) {
    const m = mates.get(uid);
    if (!m || !m.pl || m.pl.dex === dex || !G.DEX_BY[dex]) return;
    m.pl.evolveTo(dex);
    G.Sprites.preload([dex], 4000, m.pl.shiny);
    G.FX.ring(m.pl.x, m.pl.y, 10, 140, '#ffe14d', 0.6, 6);
    G.FX.burst(m.pl.x, m.pl.y - m.pl.bodyH * 0.5, '#fff8dc', 28, 220);
  }

  /** Tú has evolucionado: avisa a los demás (y el anfitrión reenvía). */
  function partnerEvo(dex) {
    if (host) { emit(['pe', me, dex]); flushAll(); }
    else { outEv.push(['pe', me, dex]); flushClient(true); }
  }

  // ---------------- subida de nivel compartida ----------------

  function levelStart(level) {
    waiting = new Set([me]);
    for (const m of mates.values()) if (m.connected) waiting.add(m.uid);
    levelSeq++; levelNow = level;
    emit(['lu', level, levelSeq]);
    flushAll();
    api.levelStart(level);
    sendWaiting();
  }

  function nameOf(u) { return u === me ? (G.Social.me ? G.Social.me.name : 'Tú') : (mates.get(u) || {}).name || '?'; }

  function sendWaiting() {
    const names = [...waiting].map(nameOf);
    emit(['lw', names]);
    api.waiting(names);
  }

  /** Alguien ha elegido carta (anfitrión). */
  function picked(u) {
    if (!waiting.delete(u)) return;
    if (waiting.size) { sendWaiting(); return; }
    emit(['lr']);
    flushAll();
    api.resume();
  }

  // ---------------- fusiones: pausa para todos ----------------
  // Mientras alguien elige qué movimientos fusiona (vínculo de un legendario),
  // la partida se para para todos, como con las cartas de nivel.

  function holdNames() { return [...holds].map(nameOf); }

  /** Anfitrión: `u` empieza a elegir. */
  function holdOn(u) {
    holds.add(u);
    emit(['hp', holdNames()]); flushAll();
    api.hold && api.hold(holdNames());
  }

  /** Anfitrión: `u` ha terminado (o se ha ido). */
  function holdOff(u) {
    if (!holds.delete(u)) return;
    emit(['hp', holdNames()]); flushAll();
    api.hold && api.hold(holdNames());
  }

  /** Tú empiezas / terminas de elegir fusión. */
  function holdStart() { if (host) holdOn(me); else { outEv.push(['hs']); flushClient(true); } }
  function holdEnd() { if (host) holdOff(me); else { outEv.push(['he']); flushClient(true); } }
  /** Anfitrión: todos (tú + conectados) entran en espera (marea). */
  function holdAll() {
    if (!host) return;
    holdOn(me);
    for (const m of mates.values()) if (m.connected) holdOn(m.uid);
  }

  /** Has elegido tu carta. */
  function localPicked() {
    if (host) picked(me);
    else { doneSeq = seenSeq; outEv.push(['lp']); flushClient(true); }
  }

  /** Anfitrión: se acabó para todos. */
  function over(data) {
    emit(['ov', data]);
    flushAll();
    end();
  }

  return {
    ANIMS, COLORS, AT, begin, end, leave, tick, players, puppets, xpFactor, scaleRate, scaleHp, scaleDmg,
    cast, hit, status, strikePlayer, hurtShown, enemyAdded, enemyGone, enemyShot, pickupAdded, pickupGone, giftTo, secretGift, say,
    propBroken, collected, shinyCaught, partnerEvo, levelStart, localPicked, over, holdStart, holdEnd, holdAll,
    setPvpArena(v) { pvpArena = !!v; },
    /** Anfitrión: evento para todos. Invitado: evento para el anfitrión. */
    broadcast(ev) { emit(ev); },
    toHost(ev) { if (active && !host) { outEv.push(ev); flushClient(true); } },
    mate(u) { return mates.get(u); },
    get mates() { return [...mates.values()]; },
    get members() { return members; },
    get active() { return active; },
    get isHost() { return active && host; },
    get local() { return local; },
    get pvp() { return pvp; },
    get pvpArena() { return pvpArena; }
  };
})();
