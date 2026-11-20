/* ============ actives.js (sistema) — ítems activos: bolsa, uso, drops y efectos ============
 * La bolsa vive en pl.actives = [{ id }, ...] sólo durante la run (no se guarda).
 * Sólo en solitario: en cooperativo, PvP o viendo a otro, no hay drops ni bolsa.
 * Datos en data/actives.js (G.ActiveItems) · interfaz en ui/actives-ui.js.
 *
 * Efectos con duración: pl.fxT = { lure, xspeed }; el Escudo usa pl.shieldT
 * (no pl.invuln, que se pisa en muchos sitios); X Velocidad usa pl.fxCd,
 * que lee data/mastery.js al calcular la recarga.
 */
G.Actives = (() => {
  const BASE_SLOTS = 3;
  const MAX_SLOTS = 6;
  const FLASH_STUN = 4;
  const XSPEED_MUL = 0.6;
  const LURE_STUN_MUL = 4;
  const LURE_CAPTURE = 0.20;
  const LURE_LEGEND = 0.10;
  const EXEMPT = e => e.boss || e.legend || e.finale || e.judge || e.invasion || e.champ;

  /** ¿Hay ítems activos en esta partida? Sólo solitario. */
  function enabled() {
    return !!(G.Game && G.Game.player && !G.Coop.active && !(G.Watch && G.Watch.viewing));
  }

  function reset(pl) {
    if (!pl) return;
    pl.actives = new Array(slots(pl)).fill(null);     // huecos fijos: la tecla 2 es siempre el hueco 2
    pl.shieldT = 0;
    pl.fxCd = 1;
    pl.fxT = { lure: 0, xspeed: 0 };
    flashA = 0;
  }

  function slots(pl) {
    const n = (G.Trainer.run && G.Trainer.run.bagSlots) || BASE_SLOTS;
    return Math.max(1, Math.min(MAX_SLOTS, n));
  }
  function bag(pl) { return (pl && pl.actives) || []; }
  function has(pl, id) { return bag(pl).some(s => s && s.id === id); }
  function isFull(pl) { const b = bag(pl); for (let i = 0; i < slots(pl); i++) if (!b[i]) return false; return true; }
  function luck() { return (G.Trainer.run && G.Trainer.run.itemLuck) || 1; }
  function def(id) { return G.ActiveItems.BY[id]; }
  function name(id) { const d = def(id); return d ? G.T(d.name) : ''; }
  function say(es, ...vals) { G.Spawner.say(G.I18n.f(es, ...vals), 2.4, true); }

  function grant(pl, id) {
    if (!pl || !def(id)) return false;
    for (let i = 0; i < slots(pl); i++) if (!pl.actives[i]) { pl.actives[i] = { id }; return true; }
    return false;
  }
  function removeAt(pl, i) { const s = bag(pl)[i] || null; if (s) bag(pl)[i] = null; return s; }
  function consume(pl, id) {
    const i = bag(pl).findIndex(s => s && s.id === id);
    if (i < 0) return false;
    removeAt(pl, i);
    return true;
  }
  /** Cambia el ítem del hueco `i` por `id` (bolsa llena). */
  function swap(pl, i, id) { if (bag(pl)[i]) bag(pl)[i] = { id }; }
  function discard(pl, i) {
    const s = removeAt(pl, i);
    if (s) G.Audio.sfx('back');
    return s;
  }

  // ---------------- uso ----------------
  /** Usa el ítem del hueco `i`. Devuelve true si se ha usado (y gastado). */
  function use(pl, i) {
    if (!enabled() || !pl || pl.dead || G.Game.state !== 'playing') return false;
    const s = bag(pl)[i];
    if (!s) return false;
    const d = def(s.id);
    if (!d) return false;
    if (d.kind === 'special') { G.Spawner.say(G.T('Sólo sirve al vencer a un legendario de grieta'), 2.6, true); G.Audio.sfx('error'); return false; }
    if (d.kind === 'target') { return useTarget(pl, i, d); }
    if (!apply(pl, d)) { G.Spawner.say(G.T('Sin efecto ahora'), 1.8, true); G.Audio.sfx('error'); return false; }
    removeAt(pl, i);
    announce(pl, d);
    return true;
  }

  function announce(pl, d) {
    const col = G.ActiveItems.rarityOf(d.id).color;
    say('¡{x}!', d.name);
    G.FX.ring(pl.x, pl.y, 8, 70, col, 0.5, 4);
    G.FX.burst(pl.x, pl.y - pl.bodyH * 0.5, col, 10, 120);
    G.Audio.sfx(d.rarity === 'common' ? 'select' : 'surge');
  }

  /** Aplica el efecto. false = no sirve ahora (no se gasta). */
  function apply(pl, d) {
    switch (d.id) {
      case 'rock_sun': case 'rock_rain': case 'rock_sand': case 'rock_snow':
        G.Weather.force(d.weather, d.dur);
        return true;
      case 'lure': pl.fxT.lure = d.dur; return true;
      case 'shield': pl.shieldT = d.dur; return true;
      case 'xspeed': pl.fxT.xspeed = d.dur; pl.fxCd = XSPEED_MUL; return true;
      case 'flash': return flash(pl);
      case 'potion':
        if (pl.hp >= pl.maxHp - 0.5) return false;
        pl.heal(pl.maxHp * 0.5);
        return true;
      case 'vacuum':
        if (!G.Pickups.count) return false;
        G.Pickups.pullAll();
        return true;
    }
    return false;
  }

  // ---------------- Bomba Destello ----------------
  let flashA = 0;
  function flash(pl) {
    flashA = 1;
    G.FX.ring(pl.x, pl.y, 10, 520, '#ffffff', 0.7, 8);
    G.Camera.kick(0.5);
    for (const e of G.EnemyMgr.all()) {
      if (e.dead || e.remote || EXEMPT(e)) continue;
      if (!G.Camera.sees(e.x, e.y, 80)) continue;
      e.applyStun(FLASH_STUN);
      G.FX.burst(e.x, e.y - (e.bodyH || 20) * 0.5, '#fff7c2', 5, 90);
    }
    return true;
  }
  function flashAlpha() { return flashA; }

  // ---------------- Caramelo Raro ----------------
  function rankables(pl) { return pl.allMoves().filter(m => (m.tier | 0) < 4); }

  function useTarget(pl, i, d) {
    if (!rankables(pl).length) { G.Spawner.say(G.T('Sin efecto ahora'), 1.8, true); G.Audio.sfx('error'); return false; }
    if (G.ActivesUI.busy()) return false;
    G.ActivesUI.pickMove(rankables(pl), move => {
      if (!consume(pl, d.id)) return;
      rankUp(pl, move);
      announce(pl, d);
    });
    return true;
  }

  /** Sube 1 de tier: recrea el movimiento (mismo nivel y evolución) y conserva su estado de combate. */
  function rankUp(pl, m) {
    const bagMoves = pl.bagOf(m.id);
    const idx = bagMoves.indexOf(m);
    if (idx < 0 || (m.tier | 0) >= 4) return false;
    const n = G.Moves.instance(m.id, m.lvl, (m.tier | 0) + 1);
    if (m.evolved) G.Moves.evolve(n);
    for (const k of Object.keys(m)) if (!(k in n)) n[k] = m[k];
    n.t = m.t;
    n.since = m.since;
    bagMoves[idx] = n;
    if (G.Projectiles && G.Projectiles.clearOrbs) G.Projectiles.clearOrbs(pl);
    return true;
  }

  // ---------------- tick ----------------
  function tick(pl, dt) {
    if (!pl || !pl.fxT) return;
    if (flashA > 0) flashA = Math.max(0, flashA - dt * 2.2);
    if (pl.shieldT > 0) pl.shieldT = Math.max(0, pl.shieldT - dt);
    for (const k of ['lure', 'xspeed']) if (pl.fxT[k] > 0) pl.fxT[k] = Math.max(0, pl.fxT[k] - dt);
    if (!(pl.fxT.xspeed > 0)) pl.fxCd = 1;
  }

  /** Efectos activos para los chips del HUD: [{ id, icon, left, dur }]. */
  function activeEffects(pl) {
    const out = [];
    if (!pl || !pl.fxT) return out;
    if (pl.shieldT > 0) out.push({ id: 'shield', left: pl.shieldT, dur: def('shield').dur });
    if (pl.fxT.xspeed > 0) out.push({ id: 'xspeed', left: pl.fxT.xspeed, dur: def('xspeed').dur });
    if (pl.fxT.lure > 0) out.push({ id: 'lure', left: pl.fxT.lure, dur: def('lure').dur });
    return out;
  }

  // ---------------- Cebo Dorado ----------------
  function lureOn() { const pl = G.Game && G.Game.player; return !!(pl && pl.fxT && pl.fxT.lure > 0); }
  function stunMul() { return lureOn() ? LURE_STUN_MUL : 1; }
  function captureBonus() { return lureOn() ? LURE_CAPTURE : 0; }
  function legendBonus() { return lureOn() ? LURE_LEGEND : 0; }

  // ---------------- drops ----------------
  function sourceOf(e) {
    if (e.legend) return 'legend';
    if (e.invasion) return 'invasion';
    if (e.elite && !e.boss) return 'elite';
    return null;
  }

  /** Llamado al morir un enemigo (sólo el que manda en solitario). */
  function onKill(e) {
    if (!e || e.remote || !enabled()) return;
    const src = sourceOf(e);
    if (!src) return;
    const d = G.ActiveItems.DROP[src];
    const pl = G.Game.player;
    let n = 0;
    const k = luck();
    if (Math.random() < Math.min(0.95, d.chance * k)) {
      n = 1;
      if (Math.random() < Math.min(0.95, d.extra * k)) n = 2;
    }
    let master = has(pl, 'masterball');
    for (let i = 0; i < n; i++) {
      const id = G.ActiveItems.roll(src, master);
      if (!id) continue;
      if (id === 'masterball') master = true;
      G.Pickups.drop('active', e.x + G.U.rand(-34, 34), e.y + G.U.rand(-24, 24), id);
    }
  }

  /** Recoge un pickup 'active'. Con la bolsa llena abre la pantalla de cambio. */
  function collect(pl, p) {
    if (!enabled() || !def(p.value)) return;
    if (grant(pl, p.value)) {
      const col = G.ActiveItems.rarityOf(p.value).color;
      G.FX.dmgText(pl.x, pl.y - pl.bodyH - 8, '+ ' + name(p.value), col, true);
      G.FX.ring(pl.x, pl.y, 6, 50, col, 0.4, 3);
      G.Audio.sfx(def(p.value).rarity === 'common' ? 'confirm' : 'legend');
      return;
    }
    G.ActivesUI.bagFull(p.value, i => {
      if (i >= 0) {
        const old = bag(pl)[i];
        swap(pl, i, p.value);
        if (old) G.Pickups.drop('active', pl.x, pl.y, old.id, { hold: true });
        G.Audio.sfx('confirm');
      } else {
        G.Pickups.drop('active', pl.x, pl.y, p.value, { hold: true });
      }
    });
  }

  return {
    BASE_SLOTS, MAX_SLOTS,
    enabled, reset, slots, bag, has, isFull, def, name, grant, consume, swap, discard, use,
    tick, activeEffects, flashAlpha, rankables, rankUp,
    stunMul, captureBonus, legendBonus, onKill, collect, luck
  };
})();
