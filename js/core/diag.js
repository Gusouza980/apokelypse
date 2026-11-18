/* ============ diag.js — diagnóstico de travamentos (sem servidor) ============
 * - Anel de erros (ps.errlog): últimos 20, deduplicados, com contexto da run.
 * - Batimento (ps.alive.<id>) a cada 3 s durante a run: contagens, FPS, memória,
 *   "fase" do fotograma. Se na próxima abertura sobrar um batimento velho sem
 *   `clean`, a sessão anterior morreu (aba morta, falta de memória, travada):
 *   fica registrado em ps.errlog com o último retrato.
 * - Quadros lentos (>100 ms / >250 ms) e tarefas longas entram no retrato.
 * - Tudo local. O botão "Copiar diagnóstico" (Ajustes) devolve o JSON.
 */
G.Diag = (() => {
  const LOG = 'ps.errlog', ALIVE = 'ps.alive.', MAX = 20;
  const id = Math.random().toString(36).slice(2, 8);
  let ph = '', beat = 0, lastErrAt = 0;
  const fr = { n: 0, s100: 0, s250: 0, max: 0, sum: 0 };
  let longTasks = 0, longMax = 0;
  const seen = Object.create(null);

  function rd(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function ver() { try { return (G.Updater && G.Updater.version) || ''; } catch (e) { return ''; } }
  function gs() { try { return G.Game ? G.Game.state : ''; } catch (e) { return ''; } }

  function ctx() {
    return { v: ver(), st: gs(), ph, at: Date.now(), ua: (navigator.userAgent || '').slice(0, 120), dpr: window.devicePixelRatio || 1 };
  }
  function push(entry) {
    const log = rd(LOG) || [];
    const k = entry.m + '|' + entry.w;
    const old = log.find(e => e.m + '|' + e.w === k);
    if (old) { old.n = (old.n || 1) + 1; old.at = entry.at; Object.assign(old, { st: entry.st, ph: entry.ph, v: entry.v }); }
    else { log.push(entry); while (log.length > MAX) log.shift(); }
    wr(LOG, log);
  }

  /** Registra un error capturado (tag = dónde). Máx. 1 escritura/s y deduplicado en memoria. */
  function err(tag, e) {
    try {
      const m = String((e && e.message) || e).slice(0, 160);
      const key = tag + '|' + m;
      seen[key] = (seen[key] || 0) + 1;
      if (seen[key] > 1 && seen[key] % 200 !== 0) return;     // el mismo error cada fotograma: sólo el primero y cada 200
      const now = Date.now();
      if (now - lastErrAt < 250 && seen[key] > 1) return;
      lastErrAt = now;
      const stack = String((e && e.stack) || '').split('\n').slice(0, 4).join(' | ').slice(0, 320);
      push(Object.assign({ m: tag + ': ' + m, w: stack, n: seen[key] }, ctx()));
      if (seen[key] === 1) console.error('[Diag]', tag, e);
    } catch (e2) { /* nunca romper por registrar */ }
  }

  function snapshot() {
    const s = Object.assign(ctx(), { id, fr: Object.assign({}, fr), lt: longTasks, ltMax: Math.round(longMax) });
    const c = (f) => { try { const v = f(); return v == null ? undefined : v; } catch (e) { return undefined; } };
    s.run = c(() => Math.round(G.Game.st.time));
    s.ene = c(() => G.EnemyMgr.all().length);
    s.prj = c(() => G.Projectiles.all().length);
    s.fx = c(() => G.FX.count && G.FX.count());
    s.haz = c(() => G.Hazards.list && G.Hazards.list.length);
    s.spr = c(() => G.Sprites.count() + '/' + Math.round(G.Sprites.bytes() / 1048576) + 'MB');
    s.q = c(() => G.Settings.autoLevel);
    s.cv = c(() => { const cv = document.getElementById('game') || document.querySelector('canvas'); return cv ? cv.width + 'x' + cv.height : ''; });
    s.hp = c(() => performance.memory && Math.round(performance.memory.usedJSHeapSize / 1048576));
    s.dm = navigator.deviceMemory;
    s.hc = navigator.hardwareConcurrency;
    s.co = c(() => !!G.Coop.active);
    s.hid = document.hidden;
    return s;
  }

  function writeAlive(clean) {
    const s = snapshot();
    s.clean = !!clean;
    wr(ALIVE + id, s);
  }

  function heartbeat() {
    if (gs() === 'ui' || gs() === '') { try { localStorage.removeItem(ALIVE + id); } catch (e) { /* nada */ } return; }
    beat++;
    writeAlive(false);
    fr.n = fr.s100 = fr.s250 = fr.max = fr.sum = 0;         // ventana de 3 s
  }

  /** Al abrir: batimentos viejos sin `clean` = la sesión anterior murió. */
  function sweep() {
    try {
      const now = Date.now();
      const dead = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf(ALIVE) === 0 && k !== ALIVE + id) dead.push(k);
      }
      for (const k of dead) {
        const s = rd(k);
        if (!s) { localStorage.removeItem(k); continue; }
        if (now - s.at < 120000 && !s.clean) continue;       // otra pestaña viva
        localStorage.removeItem(k);
        if (!s.clean) {
          push(Object.assign({}, s, { m: 'sesion-muerta' + (s.hid ? '(segundo plano)' : ''), w: 'ph=' + s.ph + ' ene=' + s.ene + ' prj=' + s.prj + ' hp=' + s.hp + 'MB', n: 1 }));
        }
      }
    } catch (e) { /* nada */ }
  }

  function frame(real) {
    fr.n++; fr.sum += real;
    const ms = real * 1000;
    if (ms > 100) fr.s100++;
    if (ms > 250) fr.s250++;
    if (ms > fr.max) fr.max = Math.round(ms);
  }

  function dump() {
    return JSON.stringify({ now: snapshot(), errors: rd(LOG) || [] }, null, 1);
  }

  function init() {
    // Errores globales ya capturados por el script del <head> (antes de cargar el juego).
    try {
      const early = window.__psErr || [];
      for (const q of early) push(Object.assign({ m: 'global: ' + q.m, w: q.s, n: 1 }, ctx()));
      window.__psErr = null;
      addEventListener('error', e => err('global', { message: e.message, stack: (e.filename || '') + ':' + e.lineno + ':' + e.colno }));
      addEventListener('unhandledrejection', e => err('promesa', e.reason || 'rechazo'));
    } catch (e) { /* nada */ }
    sweep();
    setInterval(heartbeat, 3000);
    addEventListener('pagehide', () => writeAlive(true));
    document.addEventListener('visibilitychange', () => { if (gs() !== 'ui' && gs() !== '') writeAlive(false); });
    try {
      if (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes && PerformanceObserver.supportedEntryTypes.indexOf('longtask') >= 0) {
        new PerformanceObserver(l => { for (const t of l.getEntries()) { longTasks++; if (t.duration > longMax) longMax = t.duration; } }).observe({ type: 'longtask', buffered: false });
      }
    } catch (e) { /* nada */ }
  }

  return { init, err, frame, dump, snapshot, get log() { return rd(LOG) || []; }, set ph(v) { ph = v; }, get ph() { return ph; } };
})();
