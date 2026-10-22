/* Ficha da coleção: natureza, habilidade e MT (Loja Kecleon). */
G.DexExtras = (() => {
  let extraOpen = '';
  const STAT_NAME = { pa: 'Ataque', sa: 'At. Esp.', df: 'Defensa', sd: 'Def. Esp.', spd: 'Velocidad' };
  const natLine = n => (n.up ? `+${G.T(STAT_NAME[n.up])} −${G.T(STAT_NAME[n.down])}` : G.T('neutra'));

  function monExtras(dex) {
    const p = G.DEX_BY[dex], n = G.Mons.natureOf(dex), ab = G.Mons.abilityOf(dex);
    const fx = G.AbilityFX.of(ab.id, p), taught = G.Mons.taught(dex);
    const tmsHere = G.Mons.learnable(dex).filter(id => G.Shop.tmCount(id) > 0);
    const btn = (key, icon, label, count) => count > 0
      ? `<button class="btn small" data-extra="${key}">${G.Icons.html(icon, 14)} <span>${label}</span> <small>×${count}</small></button>` : '';
    const capN = G.Mons.abilityChoices(dex, false).length ? G.Shop.count('cap') : 0;
    const caphN = G.Mons.abilityChoices(dex, true).length ? G.Shop.count('caph') : 0;
    return `<div class="mon-extra">
      <div class="mx-row"><span>${G.T('Naturaleza')}</span><b translate="no">${G.Mons.natureName(n)}</b><small>${natLine(n)}</small>
        ${btn('nat', 'mint', G.T('Menta'), G.Shop.count('mint'))}</div>
      <div class="mx-row"><span>${G.T('Habilidad')}</span><b translate="no">${G.Mons.abilityName(ab.id)}</b>${ab.slot === 2 ? `<small class="gold">${G.T('oculta')}</small>` : ''}
        ${btn('cap', 'capsule', G.T('Cápsula Habilidad'), capN)}${btn('caph', 'capsuleh', G.T('Cápsula Habilidad Oculta'), caphN)}</div>
      <p class="sub mx-desc"><span>${G.AbilityFX.desc(fx.d)}</span>${fx.d2 ? ` <span>${G.AbilityFX.desc(fx.d2)}</span>` : ''}</p>
      <div class="mx-row"><span>MT</span>${taught.length
        ? `<span class="move-icons">${taught.map(id => `<span title="${G.Moves.BY_ID[id].name}">${G.Icons.html('move:' + id, 16)}</span>`).join('')}</span>`
        : `<small>${G.T('Aún no ha aprendido ninguna')}</small>`}
        ${btn('tm', 'tm', G.T('Enseñar MT'), tmsHere.length)}</div>
      <div id="mx-picker"></div>
    </div>`;
  }

  function wireExtras(dex, box) {
    box.querySelectorAll('[data-extra]').forEach(b => {
      b.onclick = () => { extraOpen = extraOpen === b.dataset.extra ? '' : b.dataset.extra; G.Audio.sfx('select'); G.MenuUI.refreshDetail(dex); };
    });
    const host = box.querySelector('#mx-picker');
    if (!host || !extraOpen) return;
    const s = G.DB.save, mon = G.DEX_BY[dex];
    const done = msg => { extraOpen = ''; G.DB.commit(true); G.Audio.sfx('buy'); G.UI.toast(msg, 2600); G.MenuUI.refreshDetail(dex); };
    if (extraOpen === 'nat' && G.Shop.count('mint')) {
      const cur = G.Mons.natureOf(dex).id;
      const list = G.NATURES.filter(n => n.id !== cur).map(n => ({ v: n.id, html: `<b translate="no">${G.Mons.natureName(n)}</b> <small>${natLine(n)}</small>` }));
      host.innerHTML = `<div class="panel ban-picker"><div class="ban-moves">${list.map(x => `<button class="chip" data-v="${x.v}">${x.html}</button>`).join('')}</div></div>`;
      host.querySelectorAll('[data-v]').forEach(c => {
        c.onclick = () => {
          if (!confirm(G.T('¿Usar una Menta en este Pokémon?'))) return;
          if (!G.Shop.take('mint')) return;
          G.Mons.setNature(dex, c.dataset.v);
          done(mon.name + ' · ' + G.Mons.natureName(G.NATURE_BY[c.dataset.v]));
        };
      });
    } else if ((extraOpen === 'cap' || extraOpen === 'caph') && G.Shop.count(extraOpen)) {
      const l = G.Mons.slots(dex);
      const list = G.Mons.abilityChoices(dex, extraOpen === 'caph').map(i => ({ v: i, html: `<b translate="no">${G.Mons.abilityName(l[i])}</b>${i === 2 ? ` <small class="gold">${G.T('oculta')}</small>` : ''}` }));
      host.innerHTML = `<div class="panel ban-picker"><div class="ban-moves">${list.map(x => `<button class="chip" data-v="${x.v}">${x.html}</button>`).join('')}</div></div>`;
      host.querySelectorAll('[data-v]').forEach(c => {
        c.onclick = () => {
          if (!confirm(G.T('¿Usar una cápsula en este Pokémon?'))) return;
          if (!G.Shop.take(extraOpen)) return;
          G.Mons.setAbility(dex, +c.dataset.v);
          done(mon.name + ' · ' + G.Mons.abilityName(l[+c.dataset.v]));
        };
      });
    } else if (extraOpen === 'tm') {
      const list = G.Mons.learnable(dex).filter(id => G.Shop.tmCount(id) > 0);
      host.innerHTML = `<div class="panel ban-picker"><div class="ban-moves">${list.map(id => `<button class="chip" data-v="${id}">${G.Icons.html('move:' + id, 16)} ${G.Moves.BY_ID[id].name} <small>×${G.Shop.tmCount(id)}</small></button>`).join('')}</div></div>`;
      host.querySelectorAll('[data-v]').forEach(c => {
        c.onclick = () => {
          const id = c.dataset.v;
          if (!G.Mons.teach(dex, id)) return;
          done(mon.name + ' · ' + G.Moves.BY_ID[id].name);
        };
      });
    }
  }

  function resetScroll() { extraOpen = ''; }
  return { monExtras, wireExtras, resetScroll, natCls(dex) {
    const nat = G.Mons.natureOf(dex);
    return k => (!nat ? '' : nat.up === k ? ' nat-up' : nat.down === k ? ' nat-down' : '');
  } };
})();
