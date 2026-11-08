/* ============ shiny-family.js — shiny em toda a linha evolutiva ============
 * Ao ganhar shiny de uma forma, desbloqueia o shiny das demais formas da
 * mesma família (G.Evo.family). Usado por db.js, gacha e backfill Firestore.
 */
G.ShinyFamily = (() => {
  function family(dex) {
    return G.Evo ? G.Evo.family(+dex) : [+dex];
  }

  function hasShinySprite(dex) {
    const m = G.SPRITE_META && G.SPRITE_META[dex];
    if (m && m.sh) return true;
    return !!(G.Sprites && G.Sprites.hasShiny(dex));
  }

  /** Legendários: grieta/difícil, ou forma evoluída na run com raíz legítima (ver db.js). */
  function canHoldShiny(dex, from, save) {
    const p = G.DEX_BY && G.DEX_BY[dex];
    if (!p || !p.leg) return true;
    if (from === 'rift' || from === 'hard') return true;
    if (from === 'evo' && save && save.owned && G.Evo) {
      const root = G.Evo.rootOf(+dex);
      if (root !== +dex) {
        const re = save.owned[root];
        if (re && (re.from === 'rift' || re.from === 'hard')) return true;
      }
    }
    return false;
  }

  /**
   * Marca shiny em todas as formas da linha que faltarem.
   * @returns {boolean} true se adicionou ao menos uma entrada nova
   */
  function grantLine(save, anchorDex, from, at) {
    if (!save) return false;
    save.shiny = save.shiny || {};
    const ts = at != null ? at : Date.now();
    let anyNew = false;
    for (const d of family(anchorDex)) {
      if (!hasShinySprite(d)) continue;
      if (!canHoldShiny(d, from, save)) continue;
      const key = String(d);
      if (save.shiny[key]) continue;
      save.shiny[key] = { at: ts, from };
      anyNew = true;
    }
    return anyNew;
  }

  /** Preenche formas faltantes para quem já tinha shiny só em parte da linha. */
  function backfillSave(save) {
    if (!save || !save.shiny || !G.Evo) return false;
    const shiny = save.shiny;
    const rootsDone = new Set();
    let changed = false;
    for (const key of Object.keys(shiny)) {
      const dex = +key;
      if (!shiny[key] || !Number.isFinite(dex)) continue;
      const root = G.Evo.rootOf(dex);
      if (rootsDone.has(root)) continue;
      const fam = family(root);
      if (!fam.some(d => shiny[d] || shiny[String(d)])) continue;
      rootsDone.add(root);
      let template = null;
      for (const d of fam) {
        const ent = shiny[d] || shiny[String(d)];
        if (!ent) continue;
        if (!template || (ent.at || 0) < (template.at || 0)) template = ent;
      }
      if (!template) continue;
      const from = template.from || 'evo';
      const at = template.at || Date.now();
      if (grantLine(save, root, from, at)) changed = true;
    }
    return changed;
  }

  return { family, canHoldShiny, hasShinySprite, grantLine, backfillSave };
})();
