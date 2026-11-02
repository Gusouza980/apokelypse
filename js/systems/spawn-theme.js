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
  let pending = null, selected = null, offerT = 0, guestPick = false;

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

  function runGen() {
    return G.Regions && G.Regions.genOfRun ? G.Regions.genOfRun() : 0;
  }

  /** En run regional no sale “Fiesta de Kanto/Johto…”: el elenco ya es de esa gen. */
  function allowed(th, t, pool) {
    if (!th) return false;
    if (runGen() > 0 && th.family === 'region') return false;
    return viable(th, t, pool);
  }

  function roll(t, avoidId) {
    build();
    if (forceId) {
      const forced = byId(forceId);
      forceId = null;
      if (forced) return forced;
    }
    const pool = poolAt(t);
    const gen = runGen();
    const fams = gen > 0 ? FAMILIES.filter(f => f !== 'region') : FAMILIES;
    const ok = new Map();
    const isOk = th => {
      if (ok.has(th.id)) return ok.get(th.id);
      const v = allowed(th, t, pool);
      ok.set(th.id, v);
      return v;
    };
    for (let i = 0; i < 8; i++) {
      const fam = G.U.pick(fams);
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
    pending = null;
    selected = null;
    offerT = 0;
    guestPick = false;
  }

  function $id(id) { return document.getElementById(id); }

  function paintBiome() {
    const biomeEl = $id('tide-biome');
    if (!biomeEl) return;
    const bn = G.World && G.World.biomeName ? G.World.biomeName() : '';
    biomeEl.textContent = bn ? Tf('Has llegado a {x}', G.T ? G.T(bn) : bn) : '';
  }

  function showChoice(themes, opts) {
    pending = themes.filter(Boolean);
    selected = null;
    current = null;
    waiting = false;
    guestPick = !!(opts && opts.guest);
    const optsEl = $id('tide-opts'), titleEl = $id('tide-title'), descEl = $id('tide-desc');
    const waitEl = $id('tide-wait'), go = $id('tide-go'), kicker = document.querySelector('#scr-tide .tide-kicker');
    if (kicker) kicker.textContent = G.T ? G.T('Elige la marea') : 'Elige la marea';
    paintBiome();
    if (titleEl) { titleEl.textContent = ''; titleEl.classList.add('hidden'); }
    if (descEl) { descEl.textContent = ''; descEl.classList.add('hidden'); }
    if (optsEl) {
      optsEl.innerHTML = pending.map((th, i) =>
        `<button type="button" class="tide-opt" data-i="${i}">
           <b>${title(th)}</b>
           <small>${desc(th)}</small>
         </button>`).join('');
      optsEl.classList.toggle('tide-opts-lock', guestPick);
    }
    if (waitEl) {
      if (guestPick) {
        waitEl.textContent = G.T ? G.T('El anfitrión elige la marea') : 'El anfitrión elige la marea';
        waitEl.classList.remove('hidden');
      } else { waitEl.textContent = ''; waitEl.classList.add('hidden'); }
    }
    if (go) {
      go.disabled = true;
      if (guestPick) go.classList.add('hidden');
      else go.classList.remove('hidden');
    }
    if (G.UI && G.UI.show) G.UI.show('scr-tide');
    guardUntil = performance.now() + GUARD * 1000;
    if (!(opts && opts.sfx === false) && G.Audio) G.Audio.sfx('biome');
    if (G.I18n && G.I18n.walk && $id('scr-tide')) G.I18n.walk($id('scr-tide'));
  }

  function pickOpt(i) {
    if (guestPick || !pending || !pending[i]) return;
    selected = pending[i];
    const optsEl = $id('tide-opts'), go = $id('tide-go');
    if (optsEl) optsEl.querySelectorAll('.tide-opt').forEach((el, j) => el.classList.toggle('on', j === i));
    if (go) { go.disabled = false; go.classList.remove('hidden'); }
    if (G.Audio) G.Audio.sfx('select');
  }

  function show(theme, opts) {
    current = theme;
    selected = theme;
    waiting = false;
    guestPick = false;
    const titleEl = $id('tide-title'), descEl = $id('tide-desc');
    const waitEl = $id('tide-wait'), go = $id('tide-go'), optsEl = $id('tide-opts');
    const kicker = document.querySelector('#scr-tide .tide-kicker');
    if (kicker) kicker.textContent = G.T ? G.T('Nueva marea') : 'Nueva marea';
    if (titleEl) { titleEl.textContent = title(theme); titleEl.classList.remove('hidden'); }
    if (descEl) { descEl.textContent = desc(theme); descEl.classList.remove('hidden'); }
    if (optsEl) { optsEl.innerHTML = ''; optsEl.classList.remove('tide-opts-lock'); }
    paintBiome();
    if (waitEl) { waitEl.textContent = ''; waitEl.classList.add('hidden'); }
    if (go) { go.disabled = false; go.classList.remove('hidden'); }
    if (G.UI && G.UI.show) G.UI.show('scr-tide');
    guardUntil = performance.now() + GUARD * 1000;
    if (opts && opts.sfx === false) { /* el cambio de bioma ya sonó */ }
    else if (G.Audio) G.Audio.sfx('biome');
    if (G.I18n && G.I18n.walk && $id('scr-tide')) G.I18n.walk($id('scr-tide'));
  }

  function rollPair(t) {
    const prim = G.Game && G.Game.player && G.Game.player.mon && G.Game.player.mon.types && G.Game.player.mon.types[0];
    let a = null;
    if (prim && Math.random() < 0.4) {
      const forced = byId('resist:' + prim);
      if (forced && viable(forced, t) && forced.id !== lastId) a = forced;
    }
    if (!a) a = roll(t, lastId);
    let b = roll(t, a && a.id);
    if (b && a && b.id === a.id) b = roll(t, a.id);
    if (!b || (a && b.id === a.id)) {
      const rest = (catalog || []).filter(th => th.id !== (a && a.id) && th.id !== lastId && allowed(th, t));
      if (rest.length) b = G.U.pick(rest);
    }
    return [a, b || a];
  }

  function offer(t, opts) {
    if (!shouldOffer()) return false;
    if (G.Rift && (G.Rift.inArena || G.Rift.exclusive)) return false;
    if (G.Judgment && G.Judgment.active) return false;
    if (G.RegionBoss && G.RegionBoss.active) return false;
    offerT = t || 0;
    if (!authority()) {
      if (G.Game && G.Game.setTide) G.Game.setTide(true);
      if (!current && !pending) {
        const titleEl = $id('tide-title'), go = $id('tide-go');
        if (titleEl) { titleEl.textContent = G.T ? G.T('Nueva marea') : 'Nueva marea'; titleEl.classList.remove('hidden'); }
        if (go) go.classList.add('hidden');
        if (G.UI && G.UI.show) G.UI.show('scr-tide');
      }
      return true;
    }
    const pair = rollPair(offerT);
    pending = pair;
    selected = null;
    current = null;
    if (G.Coop && (G.Coop.isHost || (G.Watch && G.Watch.hosting))) {
      G.Coop.broadcast(['td', 'offer', pair[0] && pair[0].id, pair[1] && pair[1].id]);
    }
    if (G.Coop && G.Coop.isHost && G.Coop.holdAll) G.Coop.holdAll();
    if (G.Game && G.Game.setTide) G.Game.setTide(true);
    showChoice(pair, opts);
    return true;
  }

  function applyRemote(id) {
    const theme = byId(id);
    if (!theme) return;
    lastId = id;
    current = theme;
    selected = theme;
    if (G.Game && G.Game.setTide) G.Game.setTide(true);
    show(theme, { sfx: false });
  }

  function onEvent(ev) {
    if (!ev || ev[0] !== 'td') return;
    if (ev[1] === 'offer') {
      const a = byId(ev[2]), b = byId(ev[3]);
      if (G.Game && G.Game.setTide) G.Game.setTide(true);
      showChoice([a, b].filter(Boolean), { guest: true, sfx: false });
      return;
    }
    if (ev[1] === 'apply') { applyRemote(ev[2]); return; }
    applyRemote(ev[1]);
  }

  function finish() {
    waiting = false;
    pending = null;
    selected = null;
    guestPick = false;
    if (G.UI) G.UI.hide('scr-tide');
    if (G.Game && G.Game.setTide) G.Game.setTide(false);
  }

  function confirm() {
    if (performance.now() < guardUntil) return;
    if (waiting) return;
    if (!selected && pending) return;
    if (G.Audio) G.Audio.sfx('confirm');
    if (selected && authority()) {
      current = selected;
      lastId = current.id;
      if (G.Spawner && G.Spawner.rollCast) G.Spawner.rollCast(current, offerT);
      if (G.Coop && (G.Coop.isHost || (G.Watch && G.Watch.hosting))) {
        G.Coop.broadcast(['td', 'apply', current.id]);
      }
    }
    const coop = G.Coop && G.Coop.active && !G.Coop.pvp;
    if (!coop) { finish(); return; }
    waiting = true;
    const go = $id('tide-go'), waitEl = $id('tide-wait');
    if (go) go.classList.add('hidden');
    if (waitEl) { waitEl.textContent = G.T ? G.T('Esperando a los demás…') : 'Esperando a los demás…'; waitEl.classList.remove('hidden'); }
    if (G.Coop.holdEnd) G.Coop.holdEnd();
  }

  function onHoldsEmpty() {
    if (G.Game && G.Game.state === 'tide') finish();
  }

  function wire() {
    const go = $id('tide-go');
    if (go) go.onclick = () => confirm();
    const optsEl = $id('tide-opts');
    if (optsEl) optsEl.addEventListener('click', e => {
      const btn = e.target.closest && e.target.closest('.tide-opt');
      if (!btn) return;
      pickOpt(+btn.dataset.i);
    });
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
