/* ============ research.js — investigación de tipos del entrenador ============
 * 8 niveles por tipo. Suben al derrotar salvajes de ese tipo (un híbrido
 * cuenta en los dos). Cada nivel suma +0,05 a ventaja / desventaja / inmunidad
 * / neutro contra ese tipo. Vale con cualquier compañero o ayudante; en PvP no cuenta.
 */
G.Research = (() => {
  const MAX = 8, STEP = 0.05;
  const NEED = [150, 400, 800, 1400, 2200, 3300, 4800, 7000];

  function types() { return Object.keys(G.U.TYPE_NAME); }
  function save() { return G.DB && G.DB.save; }

  function bag() {
    const s = save();
    if (!s) return {};
    if (!s.tresearch || typeof s.tresearch !== 'object') s.tresearch = {};
    return s.tresearch;
  }

  function killsOf(type) { return Math.max(0, bag()[type] | 0); }

  function level(type) {
    const k = killsOf(type);
    let lv = 0;
    for (let i = 0; i < NEED.length; i++) if (k >= NEED[i]) lv = i + 1;
    return Math.min(MAX, lv);
  }

  function bonus(type) { return STEP * level(type); }
  function needAt(lv) { return NEED[lv - 1]; }

  function progress(type) {
    const kills = killsOf(type), lv = level(type);
    const next = lv >= MAX ? null : NEED[lv];
    const prev = lv >= 1 ? NEED[lv - 1] : 0;
    return { lv, kills, next, barKills: kills - prev, barNeed: (next != null ? next : NEED[MAX - 1]) - prev };
  }

  function totalLevels() {
    let n = 0;
    for (const t of types()) n += level(t);
    return n;
  }

  function applies(pl) {
    if (!pl || pl.remote) return false;
    if (G.Watch && G.Watch.viewing) return false;
    if (G.Tiers && G.Tiers.run && G.Tiers.run.pvp) return false;
    return true;
  }

  function typeName(t) { return (G.U.TYPE_NAME && G.U.TYPE_NAME[t]) || t; }

  function addKills(type, n) {
    if (!type || n <= 0) return false;
    const s = save();
    if (!s) return false;
    const b = bag();
    const before = level(type);
    b[type] = (b[type] | 0) + n;
    const after = level(type);
    if (after <= before) return false;
    if (G.UI && G.UI.toast) {
      G.UI.toast(G.I18n ? G.I18n.f('¡Investigación de {x} Nv. {x}!', typeName(type), after)
        : ('¡Investigación de ' + typeName(type) + ' Nv. ' + after + '!'), 2800);
    }
    if (G.Audio && G.Audio.sfx) G.Audio.sfx('confirm');
    return true;
  }

  function onKill(e) {
    if (G.Watch && G.Watch.viewing) return;
    if (!e || !e.types || !e.types.length) return;
    if (!save()) return;
    const seen = Object.create(null);
    let gained = false;
    for (const t of e.types) {
      if (!t || seen[t]) continue;
      seen[t] = 1;
      if (addKills(t, 1)) gained = true;
    }
    if (gained && G.DB && G.DB.commit) G.DB.commit(true);
  }

  function sanitize(s) {
    if (!s) return;
    if (!s.tresearch || typeof s.tresearch !== 'object') s.tresearch = {};
    const ok = Object.create(null);
    for (const t of types()) ok[t] = 1;
    for (const t of Object.keys(s.tresearch)) {
      if (!ok[t]) { delete s.tresearch[t]; continue; }
      s.tresearch[t] = Math.max(0, s.tresearch[t] | 0);
      if (!s.tresearch[t]) delete s.tresearch[t];
    }
  }

  function mergeInto(r, older) {
    r.tresearch = r.tresearch || {};
    for (const t of Object.keys(older.tresearch || {})) {
      r.tresearch[t] = Math.max(r.tresearch[t] | 0, older.tresearch[t] | 0);
    }
  }

  function debugAdd(type, n) {
    if (!/\bdev\b/.test(location.search)) return;
    addKills(type, n | 0);
    if (G.DB && G.DB.commit) G.DB.commit(true);
  }

  const api = {
    MAX, STEP, NEED,
    types, killsOf, level, bonus, needAt, progress, totalLevels,
    applies, onKill, sanitize, mergeInto
  };
  if (/\bdev\b/.test(location.search)) api.debugAdd = debugAdd;
  return api;
})();
