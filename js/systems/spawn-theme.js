/* ============ spawn-theme.js — mareas que sesgan el elenco salvaje ============
 *
 * Al empezar la run y en cada cambio de bioma (4 min) se sortea un TEMA
 * (región, defensas, resistencias a un tipo…). El elenco de G.Enemies se
 * vuelve a montar DESPUÉS, con peso 6/1 a favor de quien encaja.
 *
 * No confundir con G.Events (horda / hora dorada / perdido, opcode 'ev').
 * Aquí el opcode de red es 'td'.
 *
 * ?dev: G.SpawnTheme.debugForce('region:1') para el próximo sorteo.
 */
G.SpawnTheme = (() => {
  const GEN_NAMES = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Teselia', 'Kalos', 'Alola', 'Galar', 'Paldea'];
  const FAMILIES = ['region', 'defense', 'resist', 'extra'];
  const GUARD = 0.6;
  const Tf = (s, ...vals) => G.I18n && G.I18n.f ? G.I18n.f(s, ...vals) : s.replace(/\{x\}/g, () => vals.shift());

  let catalog = null, byIdMap = null;
  let lastId = null, current = null, forceId = null;
  let guardUntil = 0, waiting = false;

  function types() { return Object.keys(G.U.TYPE_NAME); }

  function build() {
    if (catalog) return;
    const list = [];
    GEN_NAMES.forEach((name, i) => list.push({ id: 'region:' + (i + 1), family: 'region', gen: i + 1, name }));
    list.push({ id: 'def:sd', family: 'defense', stat: 'sd' });
    list.push({ id: 'def:df', family: 'defense', stat: 'df' });
    types().forEach(ty => list.push({ id: 'resist:' + ty, family: 'resist', type: ty }));
    list.push({ id: 'extra:spd', family: 'extra', kind: 'spd', stat: 'spd' });
    types().forEach(ty => list.push({ id: 'extra:type:' + ty, family: 'extra', kind: 'type', type: ty }));
    list.push({ id: 'extra:root', family: 'extra', kind: 'root' });
    catalog = list;
    byIdMap = Object.fromEntries(list.map(th => [th.id, th]));
  }

  function byId(id) { build(); return byIdMap[id] || null; }

  function tierAt(t) {
    const T = G.Enemies && G.Enemies.TIERS;
    if (!T) return 0;
    let ti = 0;
    T.forEach((tr, i) => { if (t >= tr.from) ti = i; });
    return ti;
  }

  function poolAt(t) {
    if (!G.Enemies) return [];
    return G.Enemies.candidates(G.Enemies.TIERS[tierAt(t)]);
  }

  function statOf(p, key) {
    if (key === 'sd') return +p.sd || 0;
    if (key === 'df') return +p.df || 0;
    if (key === 'spd') return +p.spd || 0;
    return 0;
  }

  const cutCache = new WeakMap();
  function percentileCut(pool, key) {
    let slot = cutCache.get(pool);
    if (!slot) { slot = {}; cutCache.set(pool, slot); }
    if (slot[key] != null) return slot[key];
    const vals = pool.map(p => statOf(p, key)).sort((a, b) => a - b);
    const cut = vals.length ? vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.6))] : 0;
    slot[key] = cut;
    return cut;
  }

  function resistMult(atk, defTypes) {
    const row = G.Types && G.Types.CHART && G.Types.CHART[atk];
    if (!row || !defTypes) return 1;
    let m = 1;
    for (const t of defTypes) if (row[t] != null) m *= row[t];
    return m;
  }

  /** ¿Este Pokémon encaja en el tema, respecto al pool del tramo? */
  function match(p, theme, pool) {
    if (!p || !theme) return false;
    if (!theme.family && theme.id) theme = byId(theme.id) || theme;
    if (theme.family === 'region') return p.gen === theme.gen;
    if (theme.family === 'resist') return resistMult(theme.type, p.types) < 1;
    if (theme.stat) {
      const src = pool && pool.length ? pool : [p];
      return statOf(p, theme.stat) >= percentileCut(src, theme.stat);
    }
    if (theme.kind === 'type') return !!(p.types && p.types.includes(theme.type));
    if (theme.kind === 'root') return !!(G.Evo && G.Evo.isRoot(p.dex));
    return false;
  }

  function viable(theme, t, pool) {
    const src = pool || poolAt(t);
    let n = 0;
    for (const p of src) if (match(p, theme, src)) n++;
    return n >= 3;
  }

  function roll(t, avoidId) {
    build();
    if (forceId) {
      const forced = byId(forceId);
      forceId = null;
      if (forced) return forced;
    }
    const pool = poolAt(t);
    const ok = new Map();
    const isOk = th => {
      if (ok.has(th.id)) return ok.get(th.id);
      const v = viable(th, t, pool);
      ok.set(th.id, v);
      return v;
    };
    for (let i = 0; i < 8; i++) {
      const fam = G.U.pick(FAMILIES);
      const vars = catalog.filter(th => th.family === fam && th.id !== avoidId && isOk(th));
      if (vars.length) return G.U.pick(vars);
    }
    const any = catalog.filter(th => th.id !== avoidId && isOk(th));
    if (any.length) return G.U.pick(any);
    const fallback = catalog.filter(th => isOk(th));
    return fallback[0] || catalog[0];
  }

  function typeLabel(ty) {
    const n = G.U.TYPE_NAME[ty] || ty;
    return G.T ? G.T(n) : n;
  }

  function title(theme) {
    if (!theme) return '';
    if (theme.family === 'region') return Tf('Fiesta de {x}', theme.name);
    if (theme.id === 'def:sd') return 'Marea antimagia';
    if (theme.id === 'def:df') return 'Marea de hierro';
    if (theme.family === 'resist') return Tf('Ascensión frente a {x}', typeLabel(theme.type));
    if (theme.id === 'extra:spd') return 'Marea veloz';
    if (theme.kind === 'type') return Tf('Enjambre de tipo {x}', typeLabel(theme.type));
    if (theme.kind === 'root') return 'Formas básicas';
    return theme.id;
  }

  function desc(theme) {
    if (!theme) return '';
    if (theme.family === 'region') return Tf('Los salvajes de esta zona vienen sobre todo de {x}.', theme.name);
    if (theme.id === 'def:sd') return 'Los salvajes de esta zona tienen una defensa especial notable. Los ataques especiales rinden menos.';
    if (theme.id === 'def:df') return 'Los salvajes de esta zona tienen una defensa física notable. Los golpes físicos rinden menos.';
    if (theme.family === 'resist') return Tf('Aparecen sobre todo Pokémon que resisten o son inmunes a los ataques de tipo {x}.', typeLabel(theme.type));
    if (theme.id === 'extra:spd') return 'Esta zona se llena de Pokémon especialmente rápidos.';
    if (theme.kind === 'type') return Tf('Una marea de tipo {x} recorre el mapa.', typeLabel(theme.type));
    if (theme.kind === 'root') return 'Salen sobre todo primeras formas, aún sin evolucionar.';
    return '';
  }

  function shouldOffer() {
    if (G.Coop && G.Coop.pvp) return false;
    return true;
  }

  function authority() {
    return !(G.Watch && G.Watch.viewing) && (!G.Coop.active || G.Coop.isHost);
  }

  function reset() {
    lastId = null;
    current = null;
    waiting = false;
    guardUntil = 0;
  }

  function $id(id) { return document.getElementById(id); }

  function show(theme, opts) {
    current = theme;
    waiting = false;
    const titleEl = $id('tide-title'), descEl = $id('tide-desc'), biomeEl = $id('tide-biome');
    const waitEl = $id('tide-wait'), go = $id('tide-go');
    if (titleEl) titleEl.textContent = title(theme);
    if (descEl) descEl.textContent = desc(theme);
    if (biomeEl) {
      const bn = G.World && G.World.biomeName ? G.World.biomeName() : '';
      biomeEl.textContent = bn ? Tf('Has llegado a {x}', G.T ? G.T(bn) : bn) : '';
    }
    if (waitEl) { waitEl.textContent = ''; waitEl.classList.add('hidden'); }
    if (go) { go.disabled = false; go.classList.remove('hidden'); }
    if (G.UI && G.UI.show) G.UI.show('scr-tide');
    guardUntil = performance.now() + GUARD * 1000;
    if (opts && opts.sfx === false) { /* el cambio de bioma ya sonó */ }
    else if (G.Audio) G.Audio.sfx('biome');
    if (G.I18n && G.I18n.walk && $id('scr-tide')) G.I18n.walk($id('scr-tide'));
  }

  function offer(t, opts) {
    if (!shouldOffer()) return false;
    if (G.Rift && (G.Rift.inArena || G.Rift.exclusive)) return false;
    if (G.Judgment && G.Judgment.active) return false;
    if (!authority()) {
      if (G.Game && G.Game.setTide) G.Game.setTide(true);
      if (!current) {
        const titleEl = $id('tide-title'), go = $id('tide-go');
        if (titleEl) titleEl.textContent = 'Nueva marea';
        if (go) go.classList.add('hidden');
        if (G.UI && G.UI.show) G.UI.show('scr-tide');
      }
      return true;
    }
    const theme = roll(t || 0, lastId);
    lastId = theme.id;
    current = theme;
    if (G.Coop && (G.Coop.isHost || (G.Watch && G.Watch.hosting))) G.Coop.broadcast(['td', theme.id]);
    if (G.Coop && G.Coop.isHost && G.Coop.holdAll) G.Coop.holdAll();
    if (G.Game && G.Game.setTide) G.Game.setTide(true);
    show(theme, opts);
    const t0 = t || 0;
    requestAnimationFrame(() => {
      if (current !== theme) return;
      if (G.Spawner && G.Spawner.rollCast) G.Spawner.rollCast(theme, t0);
    });
    return true;
  }

  function applyRemote(id) {
    const theme = byId(id);
    if (!theme) return;
    lastId = id;
    current = theme;
    if (G.Game && G.Game.setTide) G.Game.setTide(true);
    show(theme, { sfx: false });
  }

  function onEvent(ev) {
    if (ev && ev[0] === 'td') applyRemote(ev[1]);
  }

  function finish() {
    waiting = false;
    if (G.UI) G.UI.hide('scr-tide');
    if (G.Game && G.Game.setTide) G.Game.setTide(false);
  }

  function confirm() {
    if (performance.now() < guardUntil) return;
    if (waiting) return;
    if (G.Audio) G.Audio.sfx('confirm');
    const coop = G.Coop && G.Coop.active && !G.Coop.pvp;
    if (!coop) { finish(); return; }
    waiting = true;
    const go = $id('tide-go'), waitEl = $id('tide-wait');
    if (go) go.classList.add('hidden');
    if (waitEl) { waitEl.textContent = 'Esperando a los demás…'; waitEl.classList.remove('hidden'); }
    if (G.Coop.holdEnd) G.Coop.holdEnd();
  }

  function onHoldsEmpty() {
    if (G.Game && G.Game.state === 'tide') finish();
  }

  function wire() {
    const go = $id('tide-go');
    if (go) go.onclick = () => confirm();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();

  return {
    reset, roll, match, viable, title, desc, byId, offer, confirm, finish, onEvent, onHoldsEmpty,
    shouldOffer, debugForce(id) { forceId = id; },
    get current() { return current; },
    get catalog() { build(); return catalog; }
  };
})();
