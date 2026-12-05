/* ============ delibird-ui.js — Tienda del Delibird (evento de Natal) ============
 * Sólo existe mientras G.Season está en natal. Los Bastones de caramelo viven en
 * save.candy (libreta `cd`), igual que las monedas: gastarlos aquí no se pierde al fusionar.
 *   Tickets: el amarillo cuesta 8, el morado (×10) cuesta 70. Se pueden repetir.
 *   Skins de Navidad (Pão de Mel para Pichu, Pikachu y Raichu; Muñeco de nieve para Munchlax; Suéter navideño para Caterpie, Metapod y Butterfree), una sola vez cada una.
 * La escena animada vive en G.DelibirdScene (js/ui/delibird-scene.js).
 */
G.DelibirdUI = (() => {
  const $ = G.UI.$;
  const GOODS = [
    { id: 't1', kind: 'ticket', ticket: 't1', n: 1, price: 8, icon: 'ticket', name: 'Ticket amarillo', desc: 'Una tirada del gacha.' },
    { id: 't10', kind: 'ticket', ticket: 't10', n: 1, price: 70, icon: 'ticket10', name: 'Ticket morado', desc: 'Diez tiradas del gacha.' },
    { id: 'skin25', kind: 'skin', dex: 25, skin: 'pao-de-mel', label: 'Pão de Mel', price: 300 },
    { id: 'skin446', kind: 'skin', dex: 446, skin: 'boneco-de-neve', label: 'Muñeco de nieve', price: 300 },
    { id: 'skin10', kind: 'skin', dex: 10, skin: 'sueter-natalino', label: 'Suéter navideño', price: 300 },
    { id: 'skin251', kind: 'skin', dex: 251, skin: 'floco-de-neve', label: 'Copo de nieve', price: 1000, single: true }
  ];
  // Em localhost (testes) as skins saem de graça; em produção o preço é o de sempre.
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/.test(location.hostname);
  const priceOf = g => (LOCAL && g.kind === 'skin' ? 0 : g.price);
  const SKIN_DESC = 'Se desbloquea para toda la línea evolutiva.';

  function balance() {
    const s = G.DB && G.DB.save;
    return s ? (s.candy | 0) : 0;
  }

  function ownedSkin(g) { return !!(G.Skins && G.Skins.owns(g.dex, g.skin)); }

  function buy(id) {
    const g = GOODS.find(x => x.id === id);
    const s = G.DB && G.DB.save;
    if (!g || !s) return { ok: false };
    if (!G.Season || !G.Season.is('natal')) return { ok: false, error: 'La tienda está cerrada.' };
    if (g.kind === 'skin' && ownedSkin(g)) return { ok: false, error: 'Esa skin ya es tuya.' };
    if ((s.candy | 0) < priceOf(g)) return { ok: false, error: 'No tienes bastones de caramelo suficientes.' };
    s.candy = (s.candy | 0) - priceOf(g);
    if (g.kind === 'ticket') {
      s.tickets = s.tickets || { t1: 0, t10: 0 };
      s.tickets[g.ticket] = (s.tickets[g.ticket] | 0) + g.n;
    } else if (!G.Skins.grant(g.dex, g.skin)) {
      s.candy = (s.candy | 0) + priceOf(g);
      return { ok: false, error: 'La tienda está cerrada.' };
    }
    G.DB.commit(true);
    return { ok: true, kind: g.kind };
  }

  const priceBtn = (g, cant) => `<button type="button" class="btn small dl-buy" data-buy="${g.id}" data-sfx="none" ${cant ? 'disabled' : ''}>
      <img src="assets/ui/bastao-doce.png" alt=""> ${priceOf(g) ? priceOf(g).toLocaleString(G.I18n.locale) : G.T('Gratis')}</button>`;

  function render() {
    const box = $('dl-body');
    const wallet = $('dl-wallet-n');
    if (wallet) wallet.textContent = balance().toLocaleString(G.I18n.locale);
    const w = $('dl-wallet');
    if (w) w.title = G.T('Bastones de caramelo guardados');
    if (!box) return;
    const have = balance();
    const ticket = GOODS.filter(g => g.kind === 'ticket').map(g => {
      const mine = (G.DB.save.tickets && G.DB.save.tickets[g.ticket]) | 0;
      return `<div class="dl-card"><div class="dl-ic">${G.Icons.html(g.icon, 32)}</div>
        <div><b>${G.T(g.name)}</b><div class="sub">${G.T(g.desc)}${mine ? ` <small class="gold">· ${G.I18n.f('tienes {x}', mine)}</small>` : ''}</div></div>
        ${priceBtn(g, have < priceOf(g))}</div>`;
    }).join('');
    const skins = GOODS.filter(g => g.kind === 'skin').map(g => {
      const name = G.DEX_BY[g.dex] ? G.DEX_BY[g.dex].name : '';
      const has = ownedSkin(g);
      const right = has
        ? `<button type="button" class="btn small ghost" disabled>${G.T('Ya la tienes')}</button>`
        : priceBtn(g, have < priceOf(g));
      return `<div class="dl-card${has ? ' owned' : ''}"><canvas data-dex="${g.dex}" data-skin="${g.skin}" data-owned="${has ? 1 : 0}" width="72" height="80"></canvas>
        <div><b>${name} · ${G.T(g.label)}</b><div class="sub">${G.T('Skin de Navidad')}.${g.single ? '' : ' ' + G.T(SKIN_DESC)}</div></div>
        ${right}</div>`;
    }).join('');
    box.innerHTML = `<h3>${G.T('Tickets del gacha')}</h3><div class="dl-list">${ticket}</div>
      <h3>${G.T('Skins de Navidad')}</h3><div class="dl-list">${skins}</div>`;
    box.querySelectorAll('canvas[data-dex]').forEach(cv => {
      const dex = +cv.dataset.dex;
      const has = cv.dataset.owned === '1';
      G.UI.sprite(cv, dex, has
        ? { skin: cv.dataset.skin, scale: 2, shadow: true, fit: true }
        : { scale: 2, silhouette: true, shadow: false, fit: true });
    });
    box.querySelectorAll('[data-buy]').forEach(b => {
      b.onclick = () => {
        const r = buy(b.dataset.buy);
        if (!r.ok) { if (r.error) G.UI.toast(G.T(r.error)); G.Audio.sfx('error'); return; }
        G.Audio.sfx('buy');
        G.UI.refreshCoins();
        if (G.DelibirdScene) G.DelibirdScene.cheer();
        render();
      };
    });
    box.querySelectorAll('.dl-card').forEach(it => {
      it.addEventListener('pointerenter', () => {
        const r = it.getBoundingClientRect();
        if (G.DelibirdScene) G.DelibirdScene.lookAt(r.left + r.width / 2);
      });
    });
  }

  function open() {
    if (!G.Season || !G.Season.is('natal')) { G.MenuUI.open(); return; }
    G.UI.chrome(true);
    G.UI.show('scr-delibird');
    G.Audio.music('natal-tienda');
    render();
    if (G.DelibirdScene) G.DelibirdScene.start();
  }

  return { open, buy, balance, render };
})();
