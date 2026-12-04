/* ============ gacha.js — un banner por generación ============
 * Lógica pura: no toca la interfaz. La pantalla está en ui/gacha-ui.js.
 *
 * 9 banners de región (Kanto ... Paldea) y uno de evento, sólo con el evento
 * activo (G.Season): Halloween (formas iniciales de tipo Fantasma) o Navidad
 * (tipo Hielo), principal o secundario; sin legendarios.
 * Cada forma inicial del banner tiene la misma probabilidad. Las estrellas
 * no cambian qué especie sale: sólo las Pokémonedas de un repetido.
 * Shiny: 1 de cada 100 tiradas sale en su versión shiny.
 * Repetidos: se convierten en Pokémonedas según la rareza de la especie
 * (los shiny repetidos, el triple) y traen IVs nuevos según la bola del
 * tragaperras (independiente de qué Pokémon salió): el jugador puede
 * quedarse con esa copia.
 *
 * Bolas del tragaperras (sólo calidad de IV, no la especie): Poké 50 %,
 * Super 30 %, Ultra 18 %, Master 2 %. La mejora Mano experta del gacha
 * empuja hacia bolas mejores.
 *
 * Se tira con TICKETS (se consiguen jugando):
 *   ×1   1 ticket
 *   ×10  10 tickets normales, o 1 ticket ×10 (eliges con qué)
 */
G.Gacha = (() => {
  /** ¿Qué gasta una tirada de n? → { t1, t10 } o null si no te llega. */
  /** @param use  't1' (tickets normales) o 't10' (un ticket ×10, sólo para la ×10) */
  function costOf(save, n, use = 't1') {
    const t = save.tickets || { t1: 0, t10: 0 };
    if (n === 10 && use === 't10') return t.t10 >= 1 ? { t1: 0, t10: 1 } : null;
    return t.t1 >= n ? { t1: n, t10: 0 } : null;
  }
  const SHINY_RATE = 1 / 100;
  /** Banner de evento (Halloween / Navidad): 1,15× la probabilidad base de shiny (1 % → 1,15 %). */
  const SHINY_HALLOWEEN_MULT = 1.15;
  const REFUND = { 1: 12, 2: 23, 3: 45, 4: 90, 5: 225 };
  let forceShiny = 0;           // para pruebas y vídeos: las N próximas salen shiny

  const RARITY_NAME = { 1: 'Común', 2: 'Poco común', 3: 'Rara', 4: 'Épica', 5: 'Legendaria' };
  const RARITY_COLOR = { 1: '#9fb1c9', 2: '#5fe08a', 3: '#4fb4ff', 4: '#c47bff', 5: '#ffcb3d' };

  const IV_BALL_WEIGHTS = [50, 30, 18, 2];
  const IV_BALL_NAME = { 1: 'Poké Ball', 2: 'Super Ball', 3: 'Ultra Ball', 4: 'Master Ball' };

  function rollBallTier() {
    let weights = IV_BALL_WEIGHTS.slice();
    const shift = G.Trainer && G.Trainer.current ? (G.Trainer.current().gachaBallShift || 0) : 0;
    if (shift && G.AllyTraits && G.AllyTraits.shiftWeights) {
      weights = G.AllyTraits.shiftWeights(weights, shift, 0.03);
    }
    let t = 0;
    for (const w of weights) t += w;
    let x = Math.random() * t;
    for (let i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x <= 0) return i + 1;
    }
    return 1;
  }

  // Banners de evento: `season` = tema de G.Season en el que aparecen; `pool` = tipo
  // (principal o secundario) de las formas iniciales que salen.
  const ALL_BANNERS = [
    { id: 'halloween', name: 'Halloween', pool: 'ghost', season: 'halloween', color: ['#241028', '#4c1d62', '#6a2a22'] },
    { id: 'natal', name: 'Navidad', title: 'Navidad Helada', pool: 'ice', season: 'natal', color: ['#0a1838', '#16306a', '#7a1420'] },
    { gen: 1, name: 'Kanto',   color: ['#3a1d6e', '#1b2f78', '#0f4d6e'] },
    { gen: 2, name: 'Johto',   color: ['#5a2a1a', '#7a3d1f', '#2d4a6e'] },
    { gen: 3, name: 'Hoenn',   color: ['#0f4d6e', '#1b6a5a', '#2a3d78'] },
    { gen: 4, name: 'Sinnoh',  color: ['#2a2a5e', '#3d3d8a', '#5a2a6e'] },
    { gen: 5, name: 'Teselia', color: ['#1a1a2a', '#3a3a4e', '#2a4a6e'] },
    { gen: 6, name: 'Kalos',   color: ['#4a1a3a', '#2a3a7a', '#1a5a7a'] },
    { gen: 7, name: 'Alola',   color: ['#7a3a1a', '#1a6a6a', '#2a4a8a'] },
    { gen: 8, name: 'Galar',   color: ['#4a1a5a', '#1a3a6a', '#6a1a3a'] },
    { gen: 9, name: 'Paldea',  color: ['#6a2a1a', '#4a1a5a', '#1a4a6a'] }
  ];

  /** Banners a la vista: los de evento sólo con su tema activo (season.js carga después: se mira al usarlo). */
  function activeBanners() {
    return ALL_BANNERS.filter(b => !b.season || !!(G.Season && G.Season.is && G.Season.is(b.season)));
  }

  function bannerKey(b) { return b.id != null ? b.id : b.gen; }

  function findBanner(id) {
    const key = String(id);
    return activeBanners().find(b => String(bannerKey(b)) === key) || null;
  }

  function bannerOf(id) {
    return findBanner(id) || ALL_BANNERS.find(b => b.gen === 1);
  }

  /** Forma inicial jugable, con sprite y sin legendario. */
  function pullable(p) {
    return !p.leg && !!G.SPRITE_META[p.dex] && (!G.Evo || G.Evo.isRoot(p.dex));
  }

  function inBanner(p, id) {
    const b = findBanner(id);
    if (!b || !pullable(p)) return false;
    if (b.pool) return !!(p.types && p.types.includes(b.pool));
    return p.gen === b.gen;
  }

  /** Formas que realmente salen en el banner (iniciales, con sprite). */
  function bannerList(gen) {
    return G.DEX.filter(p => inBanner(p, gen));
  }

  /** Pokémon de una rareza en un banner (reparto de la línea: ver Evo.gachaRarity). */
  function pool(rarity, gen) {
    return G.DEX.filter(p => inBanner(p, gen) && (G.Evo ? G.Evo.gachaRarity(p) : p.rarity) === rarity);
  }

  function rarityOf(mon) {
    return G.Evo ? G.Evo.gachaRarity(mon) : mon.rarity;
  }

  /** "1/63": cada forma inicial del banner, la misma. */
  function speciesOddsLabel(id) {
    const n = bannerList(id).length;
    return n ? ('1/' + n) : '—';
  }

  /** Los 3 más fuertes de la generación, para el cartel del banner. */
  function featured(gen) {
    return G.DEX.filter(p => inBanner(p, gen) && (G.Evo ? G.Evo.gachaRarity(p) : p.rarity) === 5)
      .sort((a, b) => b.bst - a.bst).slice(0, 3).map(p => p.dex);
  }

  function lineHasShiny(save, dex) {
    if (!G.ShinyFamily) return !!(save.shiny && save.shiny[dex]);
    return G.ShinyFamily.family(dex).some(d => save.shiny && (save.shiny[d] || save.shiny[String(d)]));
  }

  function shinyRate(id, save) {
    const s = save || (G.DB && G.DB.save);
    const b = findBanner(id);
    const mult = b && b.pool ? SHINY_HALLOWEEN_MULT : 1;
    const charm = (G.PItems && s) ? G.PItems.gachaMult(s, id) : 1;
    return SHINY_RATE * mult * charm;
  }

  /** Porcentaje para el panel de probabilidades (p. ej. "1%" o "1.15%"). */
  function shinyPctLabel(id, save) {
    const pct = shinyRate(id, save) * 100;
    return (Math.round(pct * 100) / 100) + '%';
  }

  /**
   * Hace `n` tiradas en el banner `gen` sobre el guardado `save` (lo modifica).
   * Devuelve null si no hay monedas, o la lista de resultados:
   *   { dex, rarity, shiny, isNew, isNewMon, refund, iv, ball, trait, traitDup }
   */
  function pull(save, n, gen = 1, use = 't1') {
    const list = bannerList(gen);
    if (!list.length) return null;
    const cost = costOf(save, n, use);
    if (!cost) return null;
    save.tickets.t1 -= cost.t1;
    save.tickets.t10 -= cost.t10;
    save.shiny = save.shiny || {};

    const out = [];
    for (let i = 0; i < n; i++) {
      let mon = G.U.pick(list);
      const shinyRoll = shinyRate(gen, save);
      let shiny = G.Sprites.hasShiny(mon.dex) && (forceShiny > 0 ? (forceShiny--, true) : Math.random() < shinyRoll);
      // Los shiny no se repiten: si ya tienes ese, sale otro del banner
      // cuyo shiny te falte; si los tienes todos, sale normal.
      if (shiny && lineHasShiny(save, mon.dex)) {
        const missing = list.filter(p => G.Sprites.hasShiny(p.dex) && !lineHasShiny(save, p.dex));
        if (missing.length) mon = G.U.pick(missing);
        else shiny = false;
      }
      const rarity = rarityOf(mon);

      let isNew = false, refund = 0;
      const isNewMon = !save.owned[mon.dex];
      const ball = rollBallTier();
      const iv = G.IVs
        ? (isNewMon ? G.IVs.roll() : G.IVs.rollGacha(ball, G.IVs.of(mon.dex, save)))
        : { hp: 14, atk: 14, spd: 14 };
      if (shiny) {
        if (G.ShinyFamily) isNew = G.ShinyFamily.grantLine(save, mon.dex, 'gacha');
        else {
          isNew = !save.shiny[mon.dex];
          if (isNew) save.shiny[mon.dex] = { at: Date.now(), from: 'gacha' };
        }
        if (!isNew) refund = REFUND[rarity] * 3;
        if (isNewMon) save.owned[mon.dex] = { at: Date.now(), from: 'gacha', iv };
      } else {
        isNew = isNewMon;
        if (isNewMon) save.owned[mon.dex] = { at: Date.now(), from: 'gacha', iv };
        else refund = REFUND[rarity];
      }
      save.coins += refund;
      let trait = null, traitDup = false;
      if (G.Traits) {
        const rolled = G.Traits.roll();
        if (rolled) {
          trait = rolled.id;
          const root = G.Evo ? G.Evo.rootOf(mon.dex) : mon.dex;
          const bag = (save.ptraitOwn || {})[root] || {};
          traitDup = !!bag[trait];
          if (!traitDup) G.Traits.grant(save, mon.dex, trait);
        }
      }
      out.push({ dex: mon.dex, rarity, shiny, isNew, isNewMon, refund, iv, ball, trait, traitDup });
    }
    save.stats.pulls = (save.stats.pulls || 0) + n;
    return out;
  }

  return { debugForceShiny(n = 1) { forceShiny = n; },
           costOf, SHINY_RATE, SHINY_HALLOWEEN_MULT, REFUND, RARITY_NAME, RARITY_COLOR,
           get BANNERS() { return activeBanners(); },
           IV_BALL_WEIGHTS, IV_BALL_NAME,
           bannerKey, bannerOf, inBanner, bannerList, pool, featured, shinyRate, shinyPctLabel, speciesOddsLabel,
           rollBallTier, pull };
})();
