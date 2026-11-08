/* ============ gacha.js — un banner por generación ============
 * Lógica pura: no toca la interfaz. La pantalla está en ui/gacha-ui.js.
 *
 * 9 banners (Kanto ... Paldea). Cada uno con su propio pity.
 * Probabilidades por tirada:  1★ 45% · 2★ 30% · 3★ 17% · 4★ 6.5% · 5★ 1.5%
 * Garantías:
 *   - la tirada ×10 trae al menos un 4★ o superior
 *   - a las 70 tiradas sin 5★ en ese banner, el siguiente es 5★ seguro (no legendarios)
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
  const RATES = [[1, 45], [2, 30], [3, 17], [4, 6.5], [5, 1.5]];
  const PITY_5 = 70;
  const SHINY_RATE = 1 / 100;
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

  const BANNERS = [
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

  function inBanner(p, gen) {
    return p.gen === gen && !p.leg && !!G.SPRITE_META[p.dex] && (!G.Evo || G.Evo.isRoot(p.dex));
  }

  /** Formas que realmente salen en el banner (iniciales, con sprite). */
  function bannerList(gen) {
    return G.DEX.filter(p => inBanner(p, gen));
  }

  /** Pokémon de una rareza en un banner (reparto de la línea: ver Evo.gachaRarity). */
  function pool(rarity, gen) {
    return G.DEX.filter(p => inBanner(p, gen) && (G.Evo ? G.Evo.gachaRarity(p) : p.rarity) === rarity);
  }

  /** Pool no vacío más cercano (algunas generaciones tienen rarezas casi vacías). */
  function poolNear(rarity, gen) {
    for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const r = rarity + d;
      if (r < 1 || r > 5) continue;
      const p = pool(r, gen);
      if (p.length) return { rarity: r, list: p };
    }
    return { rarity, list: G.DEX.filter(p => inBanner(p, gen)) };
  }

  function rollRarity(min = 1) {
    const rates = RATES.filter(([r]) => r >= min);
    const total = rates.reduce((a, [, w]) => a + w, 0);
    let x = Math.random() * total;
    for (const [r, w] of rates) { x -= w; if (x <= 0) return r; }
    return rates[rates.length - 1][0];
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

  /**
   * Hace `n` tiradas en el banner `gen` sobre el guardado `save` (lo modifica).
   * Devuelve null si no hay monedas, o la lista de resultados:
   *   { dex, rarity, shiny, isNew, isNewMon, refund, iv, ball, trait, traitDup }
   */
  function pull(save, n, gen = 1, use = 't1') {
    const cost = costOf(save, n, use);
    if (!cost) return null;
    save.tickets.t1 -= cost.t1;
    save.tickets.t10 -= cost.t10;
    save.pity = save.pity || {};
    save.shiny = save.shiny || {};
    save.pity[gen] = save.pity[gen] || 0;

    const out = [];
    for (let i = 0; i < n; i++) {
      save.pity[gen]++;
      let want;
      if (save.pity[gen] >= PITY_5) want = 5;
      else if (n === 10 && i === n - 1 && !out.some(r => r.rarity >= 4)) want = rollRarity(4);
      else want = rollRarity();

      const { rarity, list } = poolNear(want, gen);
      if (rarity === 5) save.pity[gen] = 0;
      let mon = G.U.pick(list);
      let shiny = G.Sprites.hasShiny(mon.dex) && (forceShiny > 0 ? (forceShiny--, true) : Math.random() < SHINY_RATE);
      // Los shiny no se repiten: si ya tienes ese, sale otro de la misma rareza
      // cuyo shiny te falte; si los tienes todos, sale normal.
      if (shiny && lineHasShiny(save, mon.dex)) {
        const missing = list.filter(p => G.Sprites.hasShiny(p.dex) && !lineHasShiny(save, p.dex));
        if (missing.length) mon = G.U.pick(missing);
        else shiny = false;
      }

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
           costOf, RATES, PITY_5, SHINY_RATE, REFUND, RARITY_NAME, RARITY_COLOR, BANNERS,
           IV_BALL_WEIGHTS, IV_BALL_NAME,
           inBanner, bannerList, pool, featured, rollBallTier, pull };
})();
