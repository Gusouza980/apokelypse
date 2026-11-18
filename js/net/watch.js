/* ============ watch.js — ver la partida solo de un amigo (1 espectador) ============
 * El estado de la run va por WebRTC directo (como el coop). Firebase sólo
 * lleva el pedido (wreq) y unos KB de señalización en watch/{uid}.
 */
G.Watch = (() => {
  const RATE = 1 / 15, NEAR = 950, WAIT_MS = 18000;
  const ANIMS = G.Coop.ANIMS;
  const r1 = v => Math.round(v), r2 = v => Math.round(v * 100) / 100;

  let hosting = false, viewing = false;
  let watcherUid = '', watcherName = '';
  let viewUid = '', viewName = '';
  let unHostReq = null, unViewReq = null, unM = null, discRef = null;
  let q = [], flushT = 0, sentStart = false, waitT = 0;
  let usingRt = false, joining = false;
  let viewTime = 0;

  const fb = () => G.DB.fb;
  const myUid = () => fb() && fb().uid;
  const watchOk = () => !G.DB.save || G.DB.save.watchOk !== false;

  function note(ev) { if (hosting) q.push(ev); }

  // ---------------- jugador: escuchar pedidos ----------------

  function listen() {
    stopListen();
    if (!fb() || !watchOk() || G.Coop.active) return;
    const uid = myUid();
    unHostReq = fb().fs.collection('wreq').doc(uid).onSnapshot(s => {
      if (!s.exists) return;
      const v = s.data();
      if (!v || v.st !== 'ask') return;
      if (hosting || G.Game.state !== 'playing' || G.Coop.active || !watchOk()) {
        s.ref.update({ st: hosting ? 'busy' : 'no' }).catch(() => {});
        return;
      }
      accept(v);
    }, e => console.warn('[Watch] wreq:', e.code || e.message));
  }

  function stopListen() {
    if (unHostReq) { unHostReq(); unHostReq = null; }
  }

  async function accept(v) {
    const uid = myUid();
    hosting = true; usingRt = true; sentStart = false;
    watcherUid = v.from; watcherName = v.name || '???';
    q = []; flushT = 0;
    G.Social.rtOn();
    try {
      await fb().rtdb.ref('watch/' + uid).set({
        host: uid, open: true, at: firebase.database.ServerValue.TIMESTAMP,
        m: { [uid]: { name: (G.Social.me && G.Social.me.name) || '' } }
      });
      discRef = fb().rtdb.ref('watch/' + uid);
      discRef.onDisconnect().remove();
      await fb().fs.collection('wreq').doc(uid).update({ st: 'ok' });
    } catch (e) {
      hosting = false; usingRt = false;
      console.warn('[Watch] aceptar:', e.code || e.message);
      return;
    }
    G.Net.open(uid, true, uid, 'watch');
    const mref = fb().rtdb.ref('watch/' + uid + '/m');
    unM = () => mref.off();
    mref.on('value', s => {
      const m = s.val() || {};
      G.Net.syncMembers(Object.keys(m));
    });
    G.UI.toast(watcherName + ' está viendo tu partida', 3200);
  }

  function myState(pl) {
    const all = pl.allMoves ? pl.allMoves() : [];
    const orbs = all.filter(x => x.kind === 'orbit');
    const m = orbs[0] || all[0];
    return [r1(pl.x), r1(pl.y), r2(pl.moveAngle), pl.walking ? 1 : 0, r1(pl.hp), r1(pl.maxHp),
            pl.dead ? 1 : 0, m ? m.id : '', m ? m.lvl : 1, r1(pl.magnet), r2(pl.aim), r2(pl.xpMul),
            0, 0, 0, pl.dex, r2(pl.radiusMul || 1), pl.countAdd | 0, orbs.map(o => o.id + ':' + o.lvl + ':' + (o.tier | 0)).join(',')];
  }

  function enemyList(near) {
    const out = [];
    const r2n = NEAR * NEAR;
    for (const e of G.EnemyMgr.all()) {
      if (e.dead || G.U.dist2(e.x, e.y, near.x, near.y) > r2n) continue;
      const a = ANIMS.indexOf(e.anim.cur);
      out.push([e.id, r1(e.x), r1(e.y), Math.ceil(e.hp), a < 0 ? 0 : a, e.anim.dir,
                (e.burn > 0 ? 1 : 0) | (e.poison > 0 ? 2 : 0) | (e.shield > 0 ? 4 : 0) | (e.infestT > 0 ? 8 : 0),
                e.dex, e.boss ? 1 : 0, e.shiny ? 1 : 0,
                G.TypeStatus ? G.TypeStatus.pack(e) : 0]);
    }
    return out;
  }

  function pickupList(near) {
    const out = [];
    const r2n = NEAR * NEAR;
    for (const o of G.Pickups.all()) {
      if (G.U.dist2(o.x, o.y, near.x, near.y) > r2n) continue;
      out.push([o.id, o.kind, r1(o.x), r1(o.y), o.value]);
    }
    return out;
  }

  function hostFrame() {
    const pl = G.Game.player;
    if (!pl) return null;
    const ev = q; q = [];
    const f = {
      k: 'f', t: r2(G.Game.st.time), lv: pl.level, xp: r2(pl.xp), xn: pl.xpNext,
      ki: pl.kills, bo: pl.bosses, co: pl.coins, tk: [pl.t1, pl.t10],
      p: myState(pl), e: enemyList(pl), o: pickupList(pl), ev,
      biome: G.Game.biome, chest: (G.Trainer.run && G.Trainer.run.chestMul) || 1
    };
    const ja = G.Judgment.netState();
    if (ja) f.ja = ja;
    return f;
  }

  function tickHost(dt) {
    if (!hosting || !watcherUid) return;
    if (!sentStart && G.Net.mode(watcherUid) === 'direct') {
      const pl = G.Game.player;
      G.Net.send(watcherUid, {
        k: 'wstart',
        seed: G.Game.runSeed,
        dex: pl ? pl.dex : 25,
        shiny: !!(pl && pl.shiny),
        biome: G.Game.biome,
        chestMul: (G.Trainer.run && G.Trainer.run.chestMul) || 1,
        name: (G.Social.me && G.Social.me.name) || ''
      });
      sentStart = true;
    }
    if (G.Net.mode(watcherUid) === 'failed' || G.Net.mode(watcherUid) === 'closed') {
      endHost();
      return;
    }
    flushT -= dt;
    if (flushT > 0) return;
    flushT = RATE;
    if (G.Net.mode(watcherUid) !== 'direct') return;
    const f = hostFrame();
    if (f) G.Net.send(watcherUid, f);
  }

  function endHost() {
    if (!hosting) return;
    if (watcherUid && G.Net.mode(watcherUid) === 'direct') {
      try { G.Net.send(watcherUid, { k: 'wend' }); } catch (e) { /* nada */ }
    }
    hosting = false; sentStart = false; watcherUid = ''; watcherName = '';
    q = [];
    if (unM) { unM(); unM = null; }
    const uid = myUid();
    if (discRef) { discRef.onDisconnect().cancel().catch(() => {}); discRef.remove().catch(() => {}); discRef = null; }
    if (uid && fb()) fb().fs.collection('wreq').doc(uid).delete().catch(() => {});
    if (G.Net.open_) G.Net.close();
    usingRt = false;
    G.Social.rtOff();
  }

  // ---------------- espectador ----------------

  async function request(uid, name) {
    if (!fb() || !G.Social.me) return { ok: false, error: 'Necesitas cuenta y apodo.' };
    if (G.Social.room) return { ok: false, error: 'Sal de la sala para ver una partida.' };
    if (G.Game.state !== 'ui') return { ok: false, error: 'Termina lo que estés haciendo primero.' };
    if (viewing || hosting) return { ok: false, error: 'Ya hay alguien viendo o te están viendo.' };
    viewing = true; usingRt = true; viewUid = uid; viewName = name || '';
    waitT = setTimeout(() => failView('No se pudo conectar (¿su red no deja jugar en grupo?).'), WAIT_MS);
    G.Social.rtOn();
    try {
      await fb().fs.collection('wreq').doc(uid).set({
        from: myUid(), name: G.Social.me.name, at: firebase.firestore.FieldValue.serverTimestamp(), st: 'ask'
      });
    } catch (e) {
      failView('No se pudo pedir ver la partida (' + (e.code || 'error') + ').');
      return { ok: false };
    }
    unViewReq = fb().fs.collection('wreq').doc(uid).onSnapshot(s => {
      const v = s.exists ? s.data() : null;
      if (!v || v.from !== myUid()) return;
      if (v.st === 'busy') failView('Alguien ya está viendo esa partida.');
      else if (v.st === 'no') failView('No se puede ver esa partida.');
      else if (v.st === 'ok') joinWatch(uid);
    }, e => failView('No se pudo pedir ver la partida (' + (e.code || 'error') + ').'));
    G.UI.toast('Conectando…', 2000);
    return { ok: true };
  }

  async function joinWatch(uid) {
    if (!viewing || G.Net.open_ || joining) return;
    joining = true;
    try {
      await fb().rtdb.ref('watch/' + uid + '/m/' + myUid()).set({
        name: G.Social.me.name, at: firebase.database.ServerValue.TIMESTAMP
      });
      fb().rtdb.ref('watch/' + uid + '/m/' + myUid()).onDisconnect().remove();
    } catch (e) {
      joining = false;
      failView('No se pudo entrar a ver.');
      return;
    }
    G.Net.open(uid, false, uid, 'watch');
  }

  function failView(msg) {
    if (!viewing) return;
    clearTimeout(waitT); waitT = 0;
    G.UI.toast(msg, 3200);
    const wasWatch = G.Game.state === 'watch';
    leaveView(true);
    if (wasWatch) G.Flow.goMenu();
  }

  function leaveView(silent) {
    if (!viewing && G.Game.state !== 'watch') return;
    clearTimeout(waitT); waitT = 0;
    if (unViewReq) { unViewReq(); unViewReq = null; }
    if (viewing && viewUid && G.Net.mode(viewUid) === 'direct') {
      try { G.Net.send(viewUid, { k: 'wbye' }); } catch (e) { /* nada */ }
    }
    if (viewUid && fb()) {
      fb().fs.collection('wreq').doc(viewUid).delete().catch(() => {});
      try { fb().rtdb.ref('watch/' + viewUid + '/m/' + myUid()).onDisconnect().cancel(); } catch (e) { /* nada */ }
      fb().rtdb.ref('watch/' + viewUid + '/m/' + myUid()).remove().catch(() => {});
    }
    if (G.Net.open_ && !G.Social.room) G.Net.close();
    viewing = false; usingRt = false; joining = false; viewUid = ''; viewName = '';
    G.Social.rtOff();
    hideBar();
    if (G.Game.state === 'watch') G.Game.endWatch();
    if (!silent) G.Flow.goMenu();
  }

  function readState(a) {
    return { x: a[0], y: a[1], ang: a[2], walk: a[3], hp: a[4], maxHp: a[5], dead: a[6], mv: a[7], ml: a[8],
             mag: a[9], aim: a[10], xpMul: a[11], rev: a[12], ch: a[13], ld: a[14], dex: a[15] };
  }

  function applyFrame(msg) {
    const pl = G.Game.player;
    if (!pl) return;
    viewTime = msg.t || 0;
    G.Game.syncWatch(msg);
    if (msg.p) {
      pl.net = readState(msg.p);
      if (pl.net.dex && pl.net.dex !== pl.dex && G.DEX_BY[pl.net.dex]) {
        pl.evolveTo(pl.net.dex);
        G.Sprites.preload([pl.net.dex], 4000, pl.shiny);
      }
    }
    if (msg.ja) G.Judgment.netApply(msg.ja);
    syncEnemies(msg.e || []);
    syncPickups(msg.o || []);
    for (const ev of msg.ev || []) applyEv(ev);
  }

  function syncEnemies(arr) {
    const seen = new Set();
    const now = performance.now();
    for (const a of arr) {
      seen.add(a[0]);
      let e = G.EnemyMgr.get(a[0]);
      if (!e) {
        G.EnemyMgr.addRemote({
          id: a[0], dex: a[7] || 16, x: a[1], y: a[2], boss: !!a[8], shiny: !!a[9],
          hp: a[3], dmg: 0, beh: 'remote'
        });
        e = G.EnemyMgr.get(a[0]);
      }
      if (!e || !e.remote) continue;
      const n = e.net;
      const dts = (now - (n.last || now)) / 1000;
      if (dts > 0.02 && dts < 1) {
        n.vx = G.U.clamp((a[1] - n.x) / dts, -600, 600);
        n.vy = G.U.clamp((a[2] - n.y) / dts, -600, 600);
      } else { n.vx = 0; n.vy = 0; }
      n.x = a[1]; n.y = a[2]; n.age = 0; n.last = now;
      e.hp = Math.min(e.maxHp, a[3]);
      n.anim = a[4]; n.dir = a[5]; n.st = a[6]; n.st2 = a[10] | 0;
    }
    for (const e of G.EnemyMgr.all()) {
      if (e.remote && !seen.has(e.id)) G.EnemyMgr.removeRemote(e.id, false);
    }
  }

  function syncPickups(arr) {
    const seen = new Set();
    const have = new Map(G.Pickups.all().map(p => [p.id, p]));
    for (const a of arr) {
      seen.add(a[0]);
      const o = have.get(a[0]);
      if (!o) G.Pickups.addRemote(a[0], a[1], a[2], a[3], a[4]);
      else { o.x = a[2]; o.y = a[3]; o.value = a[4]; }
    }
    for (const p of G.Pickups.all().slice()) if (!seen.has(p.id)) G.Pickups.removeId(p.id);
  }

  function applyEv(ev) {
    switch (ev[0]) {
      case 'pb': G.World.breakAt(ev[1], ev[2]); break;
      case 'say': G.Spawner.say(ev[1], ev[2]); break;
      case 'es':
        G.Projectiles.spawn({ x: ev[1], y: ev[2], vx: ev[3], vy: ev[4], dmg: ev[5], r: ev[6], life: ev[7],
                              friendly: false, color: '#ff7a9e', vis: G.VFX.forType(ev[8]), mtype: ev[8] });
        break;
      case 'mag': G.Pickups.pullAll(); break;
      case 'rift': case 'riftx': case 'arena': case 'aw': case 'al': case 'pva': G.Rift.onEvent(ev); break;
      case 'jd': case 'jk': G.Judgment.onEvent(ev); break;
      case 'rb': case 'rk': if (G.RegionBoss) G.RegionBoss.onEvent(ev); break;
      case 'wx': G.Weather.onEvent(ev); break;
      case 'ev': G.Events.onNet(ev); break;
      case 'td': if (G.SpawnTheme) G.SpawnTheme.onEvent(ev); break;
      case 'hz': G.Hazards.add(ev[1], true); break;
      case 'fxr': G.FX.ring(ev[1], ev[2], 8, ev[3], ev[4], 0.5, 3); break;
    }
  }

  G.Net.on((from, msg) => {
    if (!msg) return;
    if (viewing && from === viewUid) {
      if (msg.k === 'wstart') {
        clearTimeout(waitT); waitT = 0;
        G.Game.startWatch(Object.assign({ uid: viewUid, name: msg.name || viewName }, msg));
        showBar(msg.name || viewName);
      } else if (msg.k === 'f') applyFrame(msg);
      else if (msg.k === 'wend') { G.UI.toast('La partida ha terminado', 2800); leaveView(); }
    }
    if (hosting && from === watcherUid && msg.k === 'wbye') endHost();
  });

  G.Net.onPeer((u, mode) => {
    if (viewing && u === viewUid && (mode === 'failed' || mode === 'closed') && G.Game.state === 'watch') {
      failView('Se ha perdido la conexión.');
    }
  });

  const _broadcast = G.Coop.broadcast;
  G.Coop.broadcast = function(ev) {
    _broadcast(ev);
    if (hosting) q.push(ev);
  };

  function showBar(name) {
    const el = document.getElementById('scr-watch');
    const t = document.getElementById('watch-title');
    if (t) t.textContent = 'Viendo a ' + (name || '…');
    if (el) el.classList.remove('hidden');
  }
  function hideBar() {
    const el = document.getElementById('scr-watch');
    if (el) el.classList.add('hidden');
  }

  function init() {
    const b = document.getElementById('watch-leave');
    if (b) b.onclick = () => leaveView();
  }

  return {
    init, listen, stopListen, request, leaveView, endHost, tickHost, note,
    get hosting() { return hosting; },
    get viewing() { return viewing; },
    get usingRt() { return usingRt || hosting || viewing; },
    get viewTime() { return viewTime; },
    get viewName() { return viewName; }
  };
})();
