/* Ficha da coleção: natureza, habilidade e MT (Loja Kecleon). */
G.DexExtras = (() => {
  let extraOpen = '';
  const STAT_NAME = { pa: 'Ataque', sa: 'At. Esp.', df: 'Defensa', sd: 'Def. Esp.', spd: 'Velocidad' };
  const natLine = n => (n.up ? `+${G.T(STAT_NAME[n.up])} −${G.T(STAT_NAME[n.down])}` : G.T('neutra'));
  const natBadges = n => {
    if (!n.up) {
      return `<div class="mx-nat-badges"><span class="mx-nat-badge neu">${G.T('neutra')}</span></div>`;
    }
    return `<div class="mx-nat-badges">
      <span class="mx-nat-badge up">+ ${G.T(STAT_NAME[n.up])}</span>
      <span class="mx-nat-badge down">− ${G.T(STAT_NAME[n.down])}</span>
    </div>`;
  };

  function monExtras(dex) {
    const p = G.DEX_BY[dex], n = G.Mons.natureOf(dex), ab = G.Mons.abilityOf(dex);
    const fx = G.AbilityFX.of(ab.id, p), taught = G.Mons.taught(dex);
    const tmsHere = G.Mons.learnable(dex).filter(id => G.Shop.tmCount(id) > 0);
    const btn = (key, icon, label, count) => count > 0
      ? `<button class="btn small" data-extra="${key}">${G.Icons.html(icon, 14)} <span>${label}</span> <small>×${count}</small></button>` : '';
    const capN = G.Mons.abilityChoices(dex, false).length ? G.Shop.count('cap') : 0;
    const caphN = G.Mons.abilityChoices(dex, true).length ? G.Shop.count('caph') : 0;
    const hidden = ab.slot === 2 ? `<span class="mx-tag gold">${G.T('oculta')}</span>` : '';
    const abDesc = `<p class="mx-ability-desc"><span>${G.AbilityFX.desc(fx.d)}</span>${fx.d2 ? ` <span>${G.AbilityFX.desc(fx.d2)}</span>` : ''}</p>`;
    const tmBody = taught.length
      ? `<div class="move-icons mx-tm-icons">${taught.map(id => `<span title="${G.Moves.BY_ID[id].name}">${G.Icons.html('move:' + id, 16)}</span>`).join('')}</div>`
      : `<p class="mx-tm-empty">${G.T('Aún no ha aprendido ninguna')}</p>`;
    const actNat = btn('nat', 'mint', G.T('Menta'), G.Shop.count('mint'));
    const actCap = btn('cap', 'capsule', G.T('Cápsula Habilidad'), capN) + btn('caph', 'capsuleh', G.T('Cápsula Habilidad Oculta'), caphN);
    const actTm = btn('tm', 'tm', G.T('Enseñar MT'), tmsHere.length);
    return `<div class="mon-extra" id="dex-extras">
      <div class="mx-block mx-nature">
        <div class="mx-block-label">${G.T('Naturaleza')}</div>
        <div class="mx-stat-line mx-nature-line"><b class="mx-highlight" translate="no">${G.Mons.natureName(n)}</b>${natBadges(n)}</div>
        ${actNat ? `<div class="mx-actions">${actNat}</div>` : ''}
      </div>
      <div class="mx-block mx-ability">
        <div class="mx-block-label">${G.T('Habilidad')}</div>
        <div class="mx-stat-line"><b class="mx-highlight" translate="no">${G.Mons.abilityName(ab.id)}</b>${hidden}</div>
        ${abDesc}
        ${actCap ? `<div class="mx-actions">${actCap}</div>` : ''}
      </div>
      <div class="mx-block mx-tm">
        <div class="mx-block-label">MT</div>
        ${tmBody}
        ${actTm ? `<div class="mx-actions">${actTm}</div>` : ''}
      </div>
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
