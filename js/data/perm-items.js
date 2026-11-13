/* ============ perm-items.js — objetos permanentes de la Mochila ============
 * No se gastan ni se compran. El primero es el Amuleto shiny de cada región:
 * al completar la Pokédex de esa generación (la misma cuenta que la Colección),
 * queda en save.pitems y duplica el shiny de su banner y de las partidas
 * en ese mapa. No entra en la libreta (como los logros).
 */
G.PItems = (() => {
  const GEN_NAMES = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Teselia', 'Kalos', 'Alola', 'Galar', 'Paldea'];
  const DESC = 'Duplica la probabilidad de shiny en el gacha de esta región y en las partidas de su mapa.';
  let pendingToast = [];

  function charmId(gen) { return 'shiny-charm-' + (gen | 0); }

  function regionName(gen) { return GEN_NAMES[(gen | 0) - 1] || ''; }

  function regionList(gen) {
    if (!G.DEX) return [];
    const g = gen | 0;
    return G.DEX.filter(p => p.gen === g);
  }

  function regionProgress(save, gen) {
    const list = regionList(gen);
    const owned = save && save.owned;
    const have = owned ? list.filter(p => owned[p.dex]).length : 0;
    return { have, total: list.length, complete: list.length > 0 && have >= list.length };
  }

  function hasId(save, id) {
    return !!(save && save.pitems && save.pitems[id]);
  }

  function has(save, gen) { return hasId(save, charmId(gen)); }

  /** ×2 en el banner de esa generación. Halloween y banners sin gen: ×1. */
  function gachaMult(save, bannerKey) {
    if (!save || !G.Gacha || !G.Gacha.BANNERS) return 1;
    const key = String(bannerKey);
    const b = G.Gacha.BANNERS.find(x => String(G.Gacha.bannerKey(x)) === key);
    if (!b || !b.gen || b.pool === 'ghost') return 1;
    return has(save, b.gen) ? 2 : 1;
  }

  /** ×2 si la partida es de una región 1–9 y tienes su amuleto. Endless (0): ×1. */
  function runMult(save) {
    const gen = (G.Regions && G.Regions.genOfRun) ? (G.Regions.genOfRun() | 0) : 0;
    if (gen < 1 || gen > 9) return 1;
    return has(save, gen) ? 2 : 1;
  }

  function charms() {
    const out = [];
    for (let gen = 1; gen <= 9; gen++) {
      out.push({ id: charmId(gen), gen, icon: 'shiny', name: 'Amuleto shiny de {x}', region: regionName(gen), desc: DESC });
    }
    return out;
  }

  function announce(gen) {
    const name = (G.T ? G.T(regionName(gen)) : regionName(gen));
    const title = G.I18n ? G.I18n.f('¡Amuleto shiny de {x}!', name) : ('¡Amuleto shiny de ' + name + '!');
    const sub = G.I18n ? G.I18n.f('Doble probabilidad de shiny en {x} (gacha y partidas).', name) : '';
    if (G.Progress && G.Progress.notify) G.Progress.notify(title, sub);
    else if (G.UI && G.UI.toast) G.UI.toast(title);
  }

  /**
   * Concede los amuletos de las regiones ya completas.
   * `silent`: no avisa ahora (se guarda para flushToasts, p. ej. al cargar).
   * Devuelve las generaciones recién concedidas.
   */
  function syncCharms(save, opts) {
    if (!save || !G.DEX) return [];
    if (!save.pitems || typeof save.pitems !== 'object') save.pitems = {};
    const fresh = [];
    for (let gen = 1; gen <= 9; gen++) {
      const id = charmId(gen);
      if (save.pitems[id]) continue;
      if (!regionProgress(save, gen).complete) continue;
      save.pitems[id] = Date.now();
      fresh.push(gen);
      if (opts && opts.silent) pendingToast.push(gen);
      else announce(gen);
    }
    if (fresh.length && G.DB && save === G.DB.save && G.DB.commit) G.DB.commit(true);
    return fresh;
  }

  function flushToasts() {
    if (!pendingToast.length) return;
    const gens = pendingToast;
    pendingToast = [];
    for (const gen of gens) announce(gen);
  }

  return {
    GEN_NAMES, DESC, charmId, regionName, regionList, regionProgress,
    has, hasId, gachaMult, runMult, charms, syncCharms, flushToasts
  };
})();
