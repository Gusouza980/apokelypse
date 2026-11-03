/* ============ ally-capture-ui.js — reveal de rareza y vínculos ============
 * La cinemática de la Pokébola vive en systems/run-allies.js (drawCine).
 */
G.AllyCaptureUI = (() => {
  function T(s) { return G.T ? G.T(s) : s; }
  function Tf(s, ...vals) { return G.I18n && G.I18n.f ? G.I18n.f(s, ...vals) : s.replace(/\{x\}/g, () => vals.shift()); }

  function mountReveal(el, meta, ally) {
    if (!el) return;
    el.innerHTML = '';
    if (!meta && !ally) return;
    const rarity = (meta && meta.allyRarity) || (ally && ally.allyRarity) || { r: 0 };
    const traits = (meta && meta.allyTraits) || (ally && ally.allyTraits) || [];
    const dex = (ally && ally.dex) || (meta && meta.dex);
    const r = rarity.r | 0;
    const cssR = G.AllyTraits ? G.AllyTraits.allyCssR(r) : r + 1;
    const traitLeg = G.AllyTraits && G.AllyTraits.hasLegendaryTrait(traits);
    const wrap = document.createElement('div');
    wrap.className = 'ally-reveal-inner' + ((r >= 3 || traitLeg) ? ' ally-reveal-leg' : '');
    if (r >= 3 || traitLeg) {
      const rays = document.createElement('div');
      rays.className = 'ally-reveal-rays';
      for (let i = 0; i < 10; i++) {
        const sp = document.createElement('span');
        sp.style.setProperty('--i', String(i));
        rays.appendChild(sp);
      }
      wrap.appendChild(rays);
    }
    if (dex && G.UI && G.UI.spriteCanvas) {
      const spr = document.createElement('div');
      spr.className = 'ally-reveal-spr';
      spr.appendChild(G.UI.spriteCanvas(dex, 96, 80, { lively: true, scale: 2 }));
      wrap.appendChild(spr);
    }
    const seal = document.createElement('div');
    seal.className = 'ally-rarity r' + cssR;
    seal.textContent = Tf('Ayudante {x}', T(G.AllyTraits ? G.AllyTraits.rarityName(r) : 'Común'));
    wrap.appendChild(seal);
    const chips = document.createElement('div');
    chips.className = 'ally-reveal-chips';
    traits.forEach((id, i) => {
      if (!G.AllyTraits) return;
      const html = G.AllyTraits.chipHtml(id);
      if (!html) return;
      const holder = document.createElement('div');
      holder.innerHTML = html;
      const chip = holder.firstElementChild;
      if (!chip) return;
      chip.style.animationDelay = (i * 220) + 'ms';
      chips.appendChild(chip);
    });
    wrap.appendChild(chips);
    el.appendChild(wrap);
    if (G.AllyTraits) G.AllyTraits.bindChip(el);
  }

  return { mountReveal };
})();
