/* ============ custom-ui.js — Personalización ============
 * Página del menú lateral para elegir efectos y cosas visuales. Cada pestaña es una entrada de TABS;
 * hoy sólo existe "Pokémon perfecto" (efecto de los Pokémon con IV 100 %, ver data/iv-fx.js).
 * Los efectos bloqueados se ven en una prévia y se compran en la Tienda Kecleon.
 */
G.CustomUI = (() => {
  const $ = G.UI.$;
  let tab = 'perfect';

  const TABS = [
    { id: 'perfect', label: 'Pokémon perfecto', render: renderPerfect }
  ];

  function init() {}

  function open(id) {
    if (id && TABS.some(t => t.id === id)) tab = id;
    G.UI.show('scr-custom');
    render();
  }

  function render() {
    const bar = $('custom-tabs');
    bar.innerHTML = '';
    for (const t of TABS) {
      const b = document.createElement('div');
      b.className = 'tab' + (t.id === tab ? ' on' : '');
      b.textContent = G.T(t.label);
      b.onclick = () => { if (tab === t.id) return; tab = t.id; G.Audio.sfx('select'); render(); };
      bar.appendChild(b);
    }
    const body = $('custom-body');
    body.innerHTML = '';
    (TABS.find(t => t.id === tab) || TABS[0]).render(body);
  }

  /** Pokémon perfecto: un cartón por efecto, con prévia viva del compañero. */
  function renderPerfect(body) {
    const s = G.DB.save;
    const dex = s.partner || 25;
    const cur = G.IvFx.current();
    const hint = document.createElement('p');
    hint.className = 'custom-hint';
    hint.textContent = G.T('Efecto de tus Pokémon con IV 100 %. Los demás se compran en la Tienda Kecleon.');
    body.appendChild(hint);
    const grid = document.createElement('div');
    grid.className = 'custom-grid';
    for (const id of G.IvFx.ORDER) {
      const def = G.IvFx.CATALOG[id];
      const own = G.IvFx.owns(id), on = id === cur;
      const card = document.createElement('div');
      card.className = 'custom-card' + (on ? ' on' : '') + (own ? '' : ' lock');
      const cv = document.createElement('canvas');
      cv.width = 230; cv.height = 190;
      const tag = on ? G.T('Seleccionado') : own ? '' : '🔒 ' + G.T('Bloqueado');
      const btn = on ? `<button type="button" class="btn small cc-btn" disabled>${G.T('Seleccionado')}</button>`
        : own ? `<button type="button" class="btn small gold cc-btn" data-fx-pick="${id}">${G.T('Seleccionar')}</button>`
          : `<button type="button" class="btn small cc-btn" data-fx-shop>${G.Icons.html('shop', 14)} ${G.I18n.f('{x} en la Tienda Kecleon', def.price.toLocaleString(G.I18n.locale))}</button>`;
      card.innerHTML = (tag ? `<span class="cc-tag">${tag}</span>` : '') +
        `<div class="cc-body"><b>${G.T(def.name)}</b><div class="cc-desc">${G.T(def.desc)}</div>${btn}</div>`;
      card.insertBefore(cv, card.firstChild);
      grid.appendChild(card);
      G.UI.sprite(cv, dex, { scale: 4, hero: true, ivPerfect: true, ivFx: id, shadow: true });
      const pickBtn = card.querySelector('[data-fx-pick]');
      if (pickBtn) pickBtn.onclick = () => {
        if (!G.IvFx.pick(id).ok) { G.Audio.sfx('error'); return; }
        G.Audio.sfx('select');
        render();
      };
      const shopBtn = card.querySelector('[data-fx-shop]');
      if (shopBtn) shopBtn.onclick = () => G.MenuUI.navigate('shop');
    }
    body.appendChild(grid);
  }

  return { init, open, render };
})();
