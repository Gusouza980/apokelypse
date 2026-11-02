/* ============ ranking.js — clasificación de tiempo aguantado ============
 * Firestore (pensado para gastar lo mínimo del plan gratuito):
 *
 *   lbs/{tabla}        RESUMEN: el top 50 de la tabla en UN documento
 *                      { top: { id: { t, uids, names, dex, shiny, lv, kills } }, me, ev }
 *                      Ver una pestaña del ranking = 1 lectura (antes ~52).
 *   lb/{tabla}/e/{id}  la marca de cada jugador o equipo (la que sirve para
 *                      calcular tu puesto si no estás en el top 50)
 *
 *   tabla = modo + periodo (el modo lleva la dificultad 0–3: s0 Fácil … s3 Endless):
 *     s0_d20261008  solitario Fácil, hoy      g2_...  grupo Difícil
 *     s0_k1_d20261102  Kanto Fácil solo (victoria, menor tiempo)
 *     s1_w2026-41   semana ISO                s2_m202610  mes
 *     s3_all2       histórico Endless
 *     s0_k1_all2_p25  histórico Kanto Fácil sólo con Pikachu
 *                   (las tablas viejas s0/s1/s2 sin _k ya no se muestran)
 *   id = tu uid (solitario) o los uid del equipo ordenados y unidos con "_".
 *
 * Ahorros:
 *   - Lo leído se guarda 30 min en el navegador (cambiar de pestaña y volver: 0).
 *   - Tus mejores marcas se recuerdan en el navegador: al acabar una partida
 *     no hay que leer nada para saber si has mejorado, y sólo se escribe
 *     donde mejoras.
 *   - El resumen sólo se toca si tu marca entra en el top 50.
 *   - En diario, semanal y mensual sólo se guardan las marcas del top 50: si
 *     no entras no se escribe nada y tu puesto sale como "fuera del top 50".
 *     Tu puesto exacto, aunque estés el 3.000, sólo en el histórico. Con mucha
 *     gente jugando, ahorra unas 6 de cada 10 escrituras del ranking.
 *
 * Los periodos se cuentan en hora de España (Europe/Madrid).
 */
G.Ranking = (() => {
  const TZ = 'Europe/Madrid';
  const PERIODS = [['d', 'Diario'], ['w', 'Semanal'], ['m', 'Mensual'], ['a', 'Histórico']];
  // Periodos en los que sólo se guarda el top 50 (ver arriba).
  // ('p' = histórico de un Pokémon: casi cada partida entraba en el de su
  //  Pokémon y escribía; ahora también sólo el top 50.)
  const TOP_ONLY = new Set(['d', 'w', 'm', 'p']);
  const TOP = 50;
  // Las runs de menos de 2 minutos no se suben (nunca entran en un top que
  // importe y eran muchas lecturas y escrituras para nada: los que empiezan
  // mueren a menudo en el primer minuto; era 1 min hasta el 14-10-2026).
  const MIN_T = 120;
  const TTL = 30 * 60 * 1000;            // caché de lo leído (30 min: menos lecturas de Firestore)

  const fbx = () => G.DB.online ? G.DB.fb : null;

  // ---------------- periodos ----------------

  function madridDate(date) {
    const p = {};
    for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)) p[x.type] = x.value;
    return { y: +p.year, m: +p.month, d: +p.day };
  }

  /** Semana ISO (lunes a domingo) de una fecha y-m-d. */
  function isoWeek(y, m, d) {
    const t = new Date(Date.UTC(y, m - 1, d));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return { year: t.getUTCFullYear(), week: Math.ceil(((t - y0) / 86400000 + 1) / 7) };
  }

  const ALL = 'all2';                     // histórico (ver arriba)
  function periodIds(date = new Date()) {
    const { y, m, d } = madridDate(date);
    const w = isoWeek(y, m, d);
    const p2 = n => String(n).padStart(2, '0');
    return { d: 'd' + y + p2(m) + p2(d), w: 'w' + w.year + '-' + p2(w.week), m: 'm' + y + p2(m), y: 'y' + y, a: ALL };
  }

  /*
   * Nombres de las tablas: los de periodIds() salvo semana y mes, que llevan
   * una "j" (desde la Sentencia de Arceus, 14-10-2026: empezaron de cero como el
   * histórico, que tenían marcas de antes del final del minuto 30). periodIds()
   * se queda igual porque también lo usan las misiones (progress.js).
   */
  function boardIds(date) {
    const p = periodIds(date);
    return Object.assign({}, p, { w: p.w + 'j', m: p.m + 'j' });
  }

  /** El filtro por Pokémon sólo existe en el histórico. */
  function board(mode, period, dex) {
    return mode + '_' + boardIds()[period] + (dex && period === 'a' ? '_p' + dex : '');
  }
  const isSolo = m => m.charAt(0) === 's';
  /** Tablas regionales (Kanto…): menor tiempo gana; empate, más kills. */
  function isFast(board) { return /^[sg][0-2]_k\d/.test(board); }
  function modeId(tier, region, solo) {
    const p = solo ? 's' : 'g';
    const t = tier | 0;
    if ((region | 0) > 0 && t >= 0 && t <= 2) return p + t + '_k' + (region | 0);
    return p + t;
  }
  function asMark(v) {
    if (v == null || v === 0) return null;
    if (typeof v === 'number') return { t: v, kills: 0 };
    return { t: v.t | 0, kills: v.kills | 0 };
  }
  /** true si `a` es mejor que `b` en esa tabla. */
  function better(board, a, b) {
    a = asMark(a); b = asMark(b);
    if (!a) return false;
    if (!b) return true;
    if (isFast(board)) {
      if (a.t !== b.t) return a.t < b.t;
      return a.kills > b.kills;
    }
    return a.t > b.t;
  }
  function periodOf(board) {
    const m = String(board || '').match(/_(d\d{8}|w[\d-]+j?|m\d{6}j?|y\d+|all2)(?:_p\d+)?$/);
    return m ? m[1] : '';
  }
  function remember(entry, board) {
    return isFast(board) ? { t: entry.t | 0, kills: entry.kills | 0 } : entry.t | 0;
  }
  function cmpRows(board, a, c) {
    if (better(board, a, c)) return -1;
    if (better(board, c, a)) return 1;
    return 0;
  }

  const col = b => fbx().fs.collection('lb').doc(b).collection('e');
  const sumRef = b => fbx().fs.collection('lbs').doc(b);

  // ---------------- caché en el navegador ----------------

  const mem = new Map();                 // clave -> { at, v }
  // Tu puesto exacto (fuera del top 50) cuesta 1 lectura por cada 1.000 marcas
  // que tienes por delante: se guarda 6 h, y se vuelve a mirar antes si mejoras.
  const RANK_TTL = 6 * 3600 * 1000;
  const ttlOf = k => (k.startsWith('r:') ? RANK_TTL : TTL);
  function cacheGet(k) {
    let c = mem.get(k);
    if (!c) { try { c = JSON.parse(localStorage.getItem('ps.rk.c.' + k) || 'null'); } catch (e) { c = null; } if (c) mem.set(k, c); }
    return c && Date.now() - c.at < ttlOf(k) ? c.v : undefined;
  }
  function cacheSet(k, v) {
    const c = { at: Date.now(), v };
    mem.set(k, c);
    try { localStorage.setItem('ps.rk.c.' + k, JSON.stringify(c)); } catch (e) { /* lleno */ }
  }
  /** Borra lo caducado (la caché del navegador no crece sin límite). */
  function cachePrune() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('ps.rk.c.')) continue;
        const c = JSON.parse(localStorage.getItem(k) || 'null');
        if (!c || Date.now() - c.at > ttlOf(k.slice(8))) localStorage.removeItem(k);
      }
    } catch (e) { /* nada */ }
  }
  cachePrune();

  // Tus mejores marcas por tabla (para no leer antes de escribir).
  // (best2 desde 2026-10-12: se quitaron del ranking las marcas rotas; así quien
  //  tenía una vuelve a mirar su marca real y puede volver a entrar.)
  const bestKey = () => 'ps.rk.best2.' + (fbx() ? fbx().uid : '');
  function bests() { try { return JSON.parse(localStorage.getItem(bestKey()) || '{}'); } catch (e) { return {}; } }
  function saveBests(b) {
    // Sólo se conservan las tablas de los periodos actuales y las históricas.
    const cur = Object.values(boardIds());
    for (const k of Object.keys(b)) if (!cur.some(p => periodOf(k.split(':')[0]) === p)) delete b[k];
    try { localStorage.setItem(bestKey(), JSON.stringify(b)); } catch (e) { /* lleno */ }
  }

  // ---------------- umbral de cada tabla ----------------
  /*
   * La marca más baja del top 50 de cada tabla, cuando está llena. Sólo puede
   * subir con el tiempo, así que un valor viejo sigue sirviendo: si tu marca
   * no lo supera, seguro que no entra y no hace falta leer nada (cada resumen
   * pesa ~30 KB y al acabar una partida se miraban hasta 5; 13-10-2026).
   */
  const THR = 'ps.rk.thr';
  function thresholds() { try { return JSON.parse(localStorage.getItem(THR) || '{}'); } catch (e) { return {}; } }
  function noteTop(b, top) {
    const vals = Object.values(top || {});
    if (vals.length < TOP) return;
    const worst = sorted(top, b).pop();
    if (!worst) return;
    const mark = remember(worst, b);
    const t = thresholds();
    if (t[b] && !better(b, mark, t[b])) return;
    t[b] = mark;
    const cur = Object.values(boardIds());
    for (const k of Object.keys(t)) if (!cur.some(p => periodOf(k) === p)) delete t[k];
    try { localStorage.setItem(THR, JSON.stringify(t)); } catch (e) { /* lleno */ }
  }

  // ---------------- guardar ----------------

  const rowOf = (id, v) => ({ id, t: v.t, uids: v.uids || [], names: v.names || [], dex: v.dex || [], shiny: v.shiny || [], lv: v.lv, kills: v.kills });
  const sorted = (top, board) => Object.entries(top || {}).map(([id, v]) => rowOf(id, v)).sort((a, c) => cmpRows(board, a, c));
  const now = () => firebase.firestore.FieldValue.serverTimestamp();

  // ---------------- anti-trampas ----------------

  /**
   * Al empezar la PRIMERA partida de la sesión (en grupo, el anfitrión) el
   * servidor apunta la hora: ninguna marca puede durar más que el tiempo real
   * desde entonces (firestore.rules, validEntry). Una vez por sesión y no en
   * cada partida (14-10-2026: eran casi 150.000 escrituras al día de más; es
   * igual de seguro, porque la sesión siempre empieza antes que la partida).
   * Antes se espera a que acabe de subirse la marca de la partida anterior.
   */
  let busy = Promise.resolve(), runMarked = '';
  function runStarted(mode) {
    const fb = fbx();
    if (!fb || runMarked === fb.uid) return;
    runMarked = fb.uid;
    const go = n => fb.fs.collection('runs').doc(fb.uid).set({ startedAt: now(), mode })
      .catch(e => {
        console.warn('[Ranking] inicio:', e.code || e.message);
        if (n < 2) setTimeout(() => go(n + 1), 15000); else runMarked = '';
      });
    busy.then(() => go(0));
  }
  /** La subida de una marca (para que la partida siguiente espere a que acabe). */
  function track(p) { busy = p.catch(() => {}); return p; }

  /** Guarda la entrada en cada tabla donde mejore. → periodos mejorados */
  async function store(boards, id, entry) {
    const fb = fbx();
    const gains = [];
    const known = bests();
    await Promise.all(boards.map(async ([b, period]) => {
      const key = b + ':' + id;
      try {
        const topOnly = TOP_ONLY.has(period);
        // Si no llegas a la 50.ª marca que conoce este navegador, no entras: en
        // diario, semanal, mensual y por Pokémon no hay nada que hacer (ni leer).
        const thr = thresholds()[b];
        if (topOnly && thr && !better(b, entry, thr)) return;
        // ¿Ya tenías una marca mejor? En el histórico, si este navegador no lo
        // sabe, se mira una vez tu marca (pequeña). En las demás lo dice el
        // resumen, que se lee igualmente dentro de la transacción de abajo.
        if (known[key] === undefined && !topOnly) {
          const old = await col(b).doc(id).get();
          known[key] = old.exists ? remember(old.data(), b) : 0;
        }
        if (known[key] && !better(b, entry, known[key])) return;
        const data = Object.assign({}, entry, { at: firebase.firestore.FieldValue.serverTimestamp() });
        // Si la tabla ya está llena y no llegas al top 50, no hace falta tocar el resumen
        // (y en diario, semanal y mensual, ni siquiera se guarda la marca).
        const cached = cacheGet('s:' + b);
        if (thr && !better(b, entry, thr) && !(cached && id in cached)) {
          if (!topOnly) await col(b).doc(id).set(data);
          else { known[key] = remember(entry, b); return; }
        } else {
          let entered = true;
          let newTop = null;
          await fb.fs.runTransaction(async tx => {
            const s = await tx.get(sumRef(b));
            const top = Object.assign({}, s.exists ? s.data().top : {});
            // (Sin "shiny" si no hay ninguno: el resumen pesa menos.)
            const mine = { t: entry.t, uids: entry.uids, names: entry.names, dex: entry.dex, lv: entry.lv, kills: entry.kills };
            if (entry.shiny.some(Boolean)) mine.shiny = entry.shiny;
            let ev = '';
            // Ya estabas con una marca mejor (otro ordenador): nada que escribir.
            if (id in top && !better(b, entry, top[id])) { entered = false; newTop = top; return; }
            if (!(id in top) && Object.keys(top).length >= TOP) {
              const low = sorted(top, b).pop();
              if (!better(b, entry, low)) {                          // no entra en el top
                if (!topOnly) tx.set(col(b).doc(id), data);
                entered = false; newTop = top; return;
              }
              ev = low.id; delete top[ev];
            }
            tx.set(col(b).doc(id), data);
            top[id] = mine;
            tx.set(sumRef(b), { top, me: id, ev });
            newTop = top;
          });
          if (newTop) { cacheSet('s:' + b, newTop); noteTop(b, newTop); }
          if (topOnly && !entered) { known[key] = remember(entry, b); return; }
        }
        known[key] = remember(entry, b);
        if (/^g/.test(b)) {
          const gk = b + ':*';
          if (!known[gk] || better(b, entry, known[gk])) known[gk] = remember(entry, b);
        }
        mem.delete('r:' + b); try { localStorage.removeItem('ps.rk.c.r:' + b); } catch (e) { /* nada */ }
        if (period && period !== 'p' && !gains.includes(period)) gains.push(period);
      } catch (e) { console.warn('[Ranking] no se pudo guardar en', b, e.code || e.message); }
    }));
    saveBests(known);
    return gains;
  }

  function announce(gains) {
    if (!gains.length) return;
    const names = { d: 'de hoy', w: 'de la semana', m: 'del mes', a: 'histórico' };
    const best = PERIODS.map(p => p[0]).filter(p => gains.includes(p)).pop();
    G.UI.toast('¡Nueva mejor marca ' + names[best] + ' en el ranking!', 3400);
  }

  function submitSolo(r) { return track(submitSoloNow(r)); }
  async function submitSoloNow(r) {
    const fb = fbx();
    if (!fb || !G.Social.me || r.t < MIN_T) return [];
    const ids = boardIds();
    const d = r.tier == null ? 0 : r.tier;
    const mode = modeId(d, r.region, true);
    const entry = { t: r.t, uids: [fb.uid], names: [G.Social.me.name], dex: [r.dex], shiny: [!!r.shiny], lv: r.lv, kills: r.kills };
    const boards = PERIODS.map(([p]) => [mode + '_' + ids[p], p]);
    boards.push([mode + '_' + ALL + '_p' + r.dex, 'p']);
    const better = await store(boards, fb.uid, entry);
    announce(better);
    return better;
  }

  /** La sube el anfitrión, con todo el equipo. */
  function submitGroup(r) { return track(submitGroupNow(r)); }
  async function submitGroupNow(r) {
    const fb = fbx();
    if (!fb || r.t < MIN_T || !r.members || r.members.length < 2) return [];
    const ms = r.members.slice().sort((a, b) => (a.uid < b.uid ? -1 : 1));
    const id = ms.map(m => m.uid).join('_');
    const entry = { t: r.t, uids: ms.map(m => m.uid), names: ms.map(m => m.name), dex: ms.map(m => m.dex),
                    shiny: ms.map(m => !!m.shiny), lv: r.lv, kills: r.kills };
    const ids = boardIds();
    const t = r.tier == null ? 0 : r.tier;
    const mode = modeId(t, r.region, false);
    const boards = PERIODS.map(([p]) => [mode + '_' + ids[p], p]);
    for (const dex of new Set(entry.dex)) boards.push([mode + '_' + ALL + '_p' + dex, 'p']);
    const better = await store(boards, id, entry);
    announce(better);
    return better;
  }

  // ---------------- leer ----------------

  /** El top 50 de una tabla (1 lectura, o 0 si se leyó hace menos de 30 min). */
  const inflight = new Map();             // tabla -> lectura en curso (la lista y tu puesto la comparten)
  async function summary(b) {
    const c = cacheGet('s:' + b);
    if (c !== undefined) return c;
    if (!inflight.has(b)) {
      inflight.set(b, sumRef(b).get().then(s => {
        const top = s.exists ? (s.data().top || {}) : {};
        cacheSet('s:' + b, top);
        noteTop(b, top);
        return top;
      }).finally(() => inflight.delete(b)));
    }
    return inflight.get(b);
  }

  /**
   * Mejores marcas de una tabla.
   * @param friendsOnly  sólo tú y tus amigos
   */
  async function top(mode, period, dex, friendsOnly) {
    const fb = fbx();
    if (!fb) return [];
    const b = board(mode, period, dex);
    const rows = sorted(await summary(b), b);
    if (!friendsOnly) return rows.slice(0, TOP);
    const circle = [fb.uid, ...G.Social.friends.filter(f => f.status === 'ok').map(f => f.uid)].slice(0, 30);
    const inTop = rows.filter(r => r.uids.some(u => circle.includes(u)));
    // En diario, semanal, mensual y por Pokémon no hay marcas fuera del top 50.
    if (TOP_ONLY.has(period) || dex) return inTop;
    // Los amigos que no están en el top 50: se buscan aparte (y se guardan 30 min).
    const ck = 'f:' + b + ':' + circle.slice().sort().join(',');
    let extra = cacheGet(ck);
    if (extra === undefined) {
      if (isSolo(mode)) {
        const missing = circle.filter(u => !inTop.some(r => r.id === u));
        const docs = await Promise.all(missing.map(u => col(b).doc(u).get().catch(() => null)));
        extra = docs.filter(d => d && d.exists).map(d => rowOf(d.id, d.data()));
      } else {
        const s = await col(b).where('uids', 'array-contains-any', circle).get();
        extra = s.docs.map(d => rowOf(d.id, d.data()));
      }
      cacheSet(ck, extra);
    }
    const all = new Map();
    for (const r of [...inTop, ...extra]) all.set(r.id, r);
    return [...all.values()].sort((a, c) => cmpRows(b, a, c)).slice(0, TOP);
  }

  /** Tu puesto en la tabla (aunque no salgas en el top). → { pos, t, row } | null */
  async function myRank(mode, period, dex) {
    const fb = fbx();
    if (!fb) return null;
    const b = board(mode, period, dex);
    // ¿Estás en el top 50? Entonces el puesto sale del resumen, sin gastar nada.
    const rows = sorted(await summary(b), b);
    const i = rows.findIndex(r => r.uids.includes(fb.uid));
    if (i >= 0) return { pos: i + 1, t: rows[i].t, row: rows[i] };
    if (TOP_ONLY.has(period) || dex) return { out: true };
    const ck = 'r:' + b;
    const c = cacheGet(ck);
    if (c !== undefined) return c;
    // Si este navegador ya sabe que no tienes marca en esta tabla, no se mira.
    const kb = bests(), mk = b + ':' + (isSolo(mode) ? fb.uid : '*');
    if (kb[mk] === 0) { cacheSet(ck, null); return null; }
    let mine = null;
    if (isSolo(mode)) {
      const d = await col(b).doc(fb.uid).get();
      if (d.exists) mine = rowOf(d.id, d.data());
    } else {
      const s = await col(b).where('uids', 'array-contains', fb.uid).get();
      for (const d of s.docs) { const r = rowOf(d.id, d.data()); if (!mine || better(b, r, mine)) mine = r; }
    }
    kb[mk] = mine ? remember(mine, b) : 0;
    saveBests(kb);
    let res = null;
    if (mine) res = { pos: (await countAbove(b, mine)) + 1, t: mine.t, row: mine };
    cacheSet(ck, res);
    return res;
  }

  /**
   * Cuántas entradas tienen más tiempo. La versión "compat" del SDK no trae
   * count(), así que se usa la API REST de agregación (1 lectura por cada
   * 1.000 entradas, en vez de leerlas todas). Sólo se usa si no estás en el top 50.
   */
  async function aggCount(b, where) {
    const fb = fbx();
    const cfg = G.FIREBASE_CONFIG;
    const host = (fb && fb.emulatorHost) || '127.0.0.1';
    const fsPort = (cfg && cfg.firestorePort) || 8080;
    const base = fb.emulator ? ('http://' + host + ':' + fsPort + '/v1') : 'https://firestore.googleapis.com/v1';
    const url = `${base}/projects/${cfg.projectId}/databases/(default)/documents/lb/${encodeURIComponent(b)}:runAggregationQuery`;
    const token = await fb.auth.currentUser.getIdToken();
    const body = { structuredAggregationQuery: {
      structuredQuery: { from: [{ collectionId: 'e' }], where },
      aggregations: [{ alias: 'n', count: {} }] } };
    try {
      const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      const n = j && j[0] && j[0].result && j[0].result.aggregateFields && j[0].result.aggregateFields.n;
      return n ? +n.integerValue : 0;
    } catch (e) {
      console.warn('[Ranking] puesto:', e.message);
      return 0;
    }
  }
  const fieldOp = (path, op, n) => ({ fieldFilter: { field: { fieldPath: path }, op, value: { integerValue: String(n) } } });
  async function countAbove(b, mine) {
    const t = (mine && mine.t) | 0;
    if (!isFast(b)) return aggCount(b, fieldOp('t', 'GREATER_THAN', t));
    const faster = await aggCount(b, fieldOp('t', 'LESS_THAN', t));
    const same = await aggCount(b, {
      compositeFilter: { op: 'AND', filters: [
        fieldOp('t', 'EQUAL', t),
        fieldOp('kills', 'GREATER_THAN', (mine && mine.kills) | 0)
      ] } });
    return faster + same;
  }

  /** Al borrar la cuenta: quita tus filas de los resúmenes que conoce este navegador. */
  async function removeMine() {
    const fb = fbx();
    if (!fb) return;
    const ids = boardIds();
    const boards = new Set();
    for (const m of ['s', 'g']) for (const t of [0, 1, 2, 3]) for (const [p] of PERIODS) boards.add(m + t + '_' + ids[p]);
    for (const k of Object.keys(bests())) boards.add(k.split(':')[0]);
    await Promise.all([...boards].map(b => fb.fs.runTransaction(async tx => {
      const s = await tx.get(sumRef(b));
      if (!s.exists) return;
      const top = s.data().top || {};
      for (const [id, v] of Object.entries(top)) {
        if (!(v.uids || []).includes(fb.uid)) continue;
        // Una fila por escritura (las reglas sólo dejan quitar una cada vez).
        const next = Object.assign({}, top); delete next[id];
        tx.set(sumRef(b), { top: next, me: '', ev: id });
        return;
      }
    }).catch(() => {})));
    try { localStorage.removeItem(bestKey()); } catch (e) { /* nada */ }
  }

  // ---------------- reportes y moderación ----------------

  /** Reporta una marca sospechosa (una vez por marca y jugador). → true si se ha enviado */
  const repKey = () => 'ps.rk.rep.' + (fbx() ? fbx().uid : '');
  function reported() { try { return new Set(JSON.parse(localStorage.getItem(repKey()) || '[]')); } catch (e) { return new Set(); } }
  async function report(b, row) {
    const fb = fbx();
    if (!fb) return false;
    const key = b + '__' + row.id;
    const done = reported();
    if (!done.has(key)) {
      // (Si ya lo habías reportado desde otro ordenador, el servidor no deja repetirlo: da igual.)
      await fb.fs.collection('reports').doc(key + '__' + fb.uid)
        .set({ board: b, e: row.id, names: row.names.slice(0, 4), t: row.t | 0, by: fb.uid, at: now() }).catch(() => {});
      done.add(key);
      try { localStorage.setItem(repKey(), JSON.stringify([...done].slice(-300))); } catch (e) { /* lleno */ }
    }
    return true;
  }

  // Cuenta de moderación (firestore.rules, admin()): la pantalla oculta de js/ui/mod-ui.js.
  const ADMINS = ['rshaa5gKD3fXw6lE4PPXITbowaG2'];
  const isAdmin = () => !!fbx() && ADMINS.includes(fbx().uid);

  /** Admin: los reportes, juntos por marca (los más reportados primero). */
  async function reports() {
    const s = await fbx().fs.collection('reports').orderBy('at', 'desc').limit(400).get();
    const by = new Map();
    for (const d of s.docs) {
      const v = d.data(), k = v.board + '__' + v.e;
      if (!by.has(k)) by.set(k, { board: v.board, e: v.e, names: v.names || [], t: v.t, n: 0, ids: [], at: v.at && v.at.toMillis ? v.at.toMillis() : 0 });
      const g = by.get(k); g.n++; g.ids.push(d.id);
    }
    return [...by.values()].sort((a, b) => b.n - a.n || b.at - a.at);
  }

  /** Admin: la fila de una marca en el top 50 de su tabla (o null si ya no está). */
  async function entryInfo(b, e) {
    const top = await summary(b);
    return top[e] ? rowOf(e, top[e]) : null;
  }

  /** Admin: quita una marca de una tabla (la marca y su fila del top 50). */
  async function removeEntry(b, e) {
    const fb = fbx();
    await col(b).doc(e).delete().catch(() => {});
    await fb.fs.runTransaction(async tx => {
      const s = await tx.get(sumRef(b));
      const top = Object.assign({}, s.exists ? s.data().top : {});
      if (!(e in top)) return;
      delete top[e];
      tx.set(sumRef(b), { top, me: '', ev: e });
    }).catch(err => console.warn('[Ranking] quitar', b, err.code || err.message));
    cacheSet('s:' + b, undefined);
  }

  /** Admin: quita la marca de un jugador o equipo de todas las tablas de ahora (y de `also`). */
  async function removeEverywhere(e, mode, dexes = [], also = null) {
    const ids = boardIds();
    const boards = new Set();
    const modes = /^[sg]\d(_k\d+)?$/.test(mode) ? [mode] : [0, 1, 2, 3].map(t => (mode || 's').charAt(0) + t);
    const extra = [];
    for (const m of modes) if (/^[sg][0-2]$/.test(m)) extra.push(m + '_k1');
    for (const m of [...modes, ...extra]) {
      for (const [p] of PERIODS) boards.add(m + '_' + ids[p]);
      for (const d of dexes) boards.add(m + '_' + ALL + '_p' + d);
    }
    if (also) boards.add(also);
    await Promise.all([...boards].map(b => removeEntry(b, e)));
  }

  /**
   * Admin: quita de TODAS las tablas las marcas de más de `maxT` segundos (las
   * filas de cada top 50 y las marcas sueltas del histórico). Con la Sentencia
   * de Arceus en Difícil la victoria es ~45 min (30+15). → { rows, boards }
   */
  async function purgeAbove(maxT, onProgress) {
    const fs = fbx().fs;
    const all = await fs.collection('lbs').get();
    let rows = 0, boards = 0, n = 0;
    for (const d of all.docs) {
      n++;
      if (onProgress && n % 50 === 0) onProgress(n, all.size);
      const top = d.data().top || {};
      const bad = Object.keys(top).filter(id => (top[id].t || 0) > maxT);
      if (!bad.length) continue;
      await fs.runTransaction(async tx => {
        const s = await tx.get(d.ref);
        const cur = Object.assign({}, (s.exists && s.data().top) || {});
        const gone = Object.keys(cur).filter(id => (cur[id].t || 0) > maxT);
        if (!gone.length) return;
        for (const id of gone) delete cur[id];
        tx.set(d.ref, { top: cur, me: '', ev: gone[0] });
      });
      await Promise.all(bad.map(id => fs.collection('lb').doc(d.id).collection('e').doc(id).delete().catch(() => {})));
      rows += bad.length; boards++;
      mem.delete('s:' + d.id); try { localStorage.removeItem('ps.rk.c.s:' + d.id); } catch (e) { /* nada */ }
    }
    // Las marcas del histórico que no están en el top 50 (sirven para el puesto exacto).
    for (const m of ['s', 'g']) for (const t of [0, 1, 2, 3]) {
      const q = await col(m + t + '_' + ALL).where('t', '>', maxT).get();
      await Promise.all(q.docs.map(e => e.ref.delete().catch(() => {})));
      rows += q.size;
    }
    return { rows, boards };
  }

  /** Admin: banea o desbanea una cuenta del ranking (baneada = no puede subir marcas). */
  function setMarked(uid, on) { return fbx().fs.collection('saves').doc(uid).update({ ban: !!on }); }
  /** Admin: borra reportes ya vistos. */
  function dismiss(ids) { return Promise.all(ids.map(id => fbx().fs.collection('reports').doc(id).delete().catch(() => {}))); }
  /** Admin: cuentas baneadas del ranking. */
  async function markedAccounts() {
    const s = await fbx().fs.collection('saves').where('ban', '==', true).limit(100).get();
    return s.docs.map(d => { const v = d.data().save || {}; return { uid: d.id, name: v.name || '?', coins: v.coins || 0,
      t1: (v.tickets || {}).t1 || 0, t10: (v.tickets || {}).t10 || 0, owned: Object.keys(v.owned || {}).length }; });
  }

  return { PERIODS, periodIds, board, modeId, better, isFast, runStarted, submitSolo, submitGroup, top, myRank, removeMine,
           report, reported, isAdmin, reports, entryInfo, removeEntry, purgeAbove, removeEverywhere, setMarked, dismiss, markedAccounts };
})();
