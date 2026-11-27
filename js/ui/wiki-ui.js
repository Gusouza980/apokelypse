/* ============ wiki-ui.js — "Wiki" en la barra de arriba ============
 * Overlay como Ajustes: pestañas y texto de js/data/wiki.js. Las listas de
 * mejoras, affixes y objetos se pintan del juego para no quedar viejas.
 */
G.WikiUI = (() => {
  const $ = G.UI.$;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let tab = 'poke';
  let backScreen = 'scr-menu';
  const MENU_SCREENS = ['scr-menu', 'scr-dex', 'scr-diff', 'scr-upgrades', 'scr-mastery', 'scr-research', 'scr-gacha', 'scr-shop', 'scr-mimikyu', 'scr-goals', 'scr-friends', 'scr-rank', 'scr-news'];

  function init() {
    const b = $('btn-wiki');
    b.innerHTML = G.Icons.html('ball', 18) + ' <span>Wiki</span>';
    b.onclick = () => open();
    $('wiki-close').onclick = close;
    const box = $('wiki-tabs');
    box.innerHTML = G.WIKI.tabs.map(t =>
      `<button class="gen-tab" data-t="${t.id}">${esc(t.name[0])}</button>`).join('');
    box.querySelectorAll('.gen-tab').forEach(el => {
      el.onclick = () => { tab = el.dataset.t; render(); };
    });
  }

  function open(t) {
    if (t) tab = t;
    const cur = MENU_SCREENS.find(id => G.UI.isOpen(id));
    if (cur) backScreen = cur;
    G.UI.chrome(true);
    G.UI.show('scr-wiki');
    if (G.Shell) G.Shell.syncScreen('');
    render();
  }
  function close() {
    G.UI.chrome(true);
    G.UI.show(backScreen);
    if (G.Shell) G.Shell.syncScreen(backScreen);
    if (backScreen === 'scr-menu' && G.MenuUI) G.MenuUI.open();
  }

  function txt(pair) { return G.I18n.pick(pair); }

  function section(h) {
    return `<h3 class="set-h">${esc(h)}</h3>`;
  }

  function live(kind) {
    const maxL = G.I18n.lang === 'en' ? 'max ' : 'máx. ';
    if (kind === 'upgrades') {
      return `<div class="wiki-list">${G.Upgrades.LIST.map(u => {
        const mech = u.affects && G.Moves ? G.Moves.tagChipsHtml(u.affects) : '';
        return `<div class="wiki-row"><span class="ic">${G.Icons.html(u.icon, 20)}</span><div class="grow"><b>${esc(G.T(u.name))}</b> ${mech}<small>${esc(G.T(u.unit))} · ${maxL}${u.max}</small></div></div>`;
      }).join('')}</div>`;
    }
    if (kind === 'trainer') {
      return `<div class="wiki-list">${G.Trainer.LIST.map(u =>
        `<div class="wiki-row"><span class="ic">${G.Icons.html(u.icon, 20)}</span><div class="grow"><b>${esc(G.T(u.name))}</b><small>${esc(G.T(u.unit))} · ${maxL}${u.max}</small></div></div>`
      ).join('')}</div>`;
    }
    if (kind === 'items') {
      return `<div class="wiki-list">${G.Items.LIST.map(it =>
        `<div class="wiki-row"><span class="ic">${G.Icons.html(it.id, 20)}</span><div class="grow"><b style="color:${G.Items.RARITY[it.rarity].color}">${esc(G.T(it.name))}</b><small>${esc(G.T(it.desc))}</small></div></div>`
      ).join('')}</div>`;
    }
    if (kind === 'affixes') {
      return `<div class="wiki-list">${G.Tiers.HEAT.map(a =>
        `<div class="wiki-row"><span class="ic">${G.Icons.html(a.icon, 20)}</span><div class="grow"><b>${esc(G.T(a.name))}</b><small>${esc(G.T(a.desc))}</small></div></div>`
      ).join('')}</div>`;
    }
    return '';
  }

  function render() {
    document.querySelectorAll('#wiki-tabs .gen-tab').forEach(b => {
      const def = G.WIKI.tabs.find(t => t.id === b.dataset.t);
      if (def) b.textContent = txt(def.name);
      b.classList.toggle('on', b.dataset.t === tab);
    });
    const blocks = (G.WIKI.body[tab] || []);
    const html = blocks.map(b => {
      let out = b.h ? section(txt(b.h)) : '';
      if (b.p) out += b.p.map(t => `<p>${esc(txt(t))}</p>`).join('');
      if (b.live) out += live(b.live);
      return out;
    }).join('');
    const box = $('wiki-body');
    box.setAttribute('translate', 'no');
    box.innerHTML = html;
    box.scrollTop = 0;
  }

  return { init, open, close };
})();
