/* ============ menu.js — menú principal, colección y mejoras ============ */
G.MenuUI = (() => {
  const $ = G.UI.$;
  const GEN_NAMES = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Teselia', 'Kalos', 'Alola', 'Galar', 'Paldea'];
  let dexGen = 1, dexSel = null;
  const DEX0 = () => ({ status: 'all', shiny: false, fav: false, mastery: 'all', rootsOnly: true, type: '', q: '', sort: 'num' });
  let dexF = DEX0();
  const SORTS = [['num', 'Nº'], ['name', 'Nombre'], ['rar', 'Rareza'], ['new', 'Recién conseguidos'], ['used', 'Más usados']];

  function startRun() {
    menuBg(false);
    if (G.Social.room) G.LobbyUI.open();
    else G.DiffUI.open();
  }

  function menuBg(on) {
    const v = $('menu-bg-video');
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (on) v.play().catch(() => {});
    else v.pause();
  }

  function navigate(go) {
    // La tienda del Delibird cambia la música del menú; al salir de ella vuelve la de siempre.
    if (go !== 'delibird' && G.Game && G.Game.shellMusic) G.Audio.music(G.Game.shellMusic());
    if (go === 'play') open();
    else {
      menuBg(false);
      if (go === 'dex') openDex();
      else if (go === 'upgrades') openUpgrades();
      else if (go === 'mastery') G.MasteryUI.open();
      else if (go === 'research') G.ResearchUI.open();
      else if (go === 'gacha') G.GachaUI.open();
      else if (go === 'shop') G.ShopUI.open();
      else if (go === 'mimikyu' && G.MimikyuUI) G.MimikyuUI.open();
      else if (go === 'delibird' && G.DelibirdUI) G.DelibirdUI.open();
      else if (go === 'bag') G.ShopUI.openBag();
      else if (go === 'custom') G.CustomUI.open();
      else if (go === 'goals') G.GoalsUI.open();
      else if (go === 'friends') G.FriendsUI.open();
      else if (go === 'rank') G.RankingUI.open();
      else if (go === 'settings') G.SettingsUI.open();
    }
  }

  function init() {
    const playCta = $('menu-play-cta');
    if (playCta) playCta.onclick = () => startRun();
    document.querySelectorAll('[data-back]').forEach(b => { b.onclick = open; });
    G.Social.on(() => { if (G.UI.isOpen('scr-menu')) socialLine(); });
    $('btn-logout').onclick = () => {
      if (G.DB.guest && !confirm('Eres invitado: se perderá todo el progreso. ¿Salir?')) return;
      G.Audio.music(null);
      G.DB.logout().then(() => G.Flow.toLogin());
    };
  }

  // ---------------- menú principal ----------------

  function open() {
    const s = G.DB.save;
    const mon = G.DEX_BY[s.partner];
    const shiny = !!s.partnerShiny && G.DB.ownsShiny(mon.dex);
    G.UI.chrome(true);
    G.UI.show('scr-menu');
    const eventBanner = $('menu-event');
    if (eventBanner) {
      const hwEvent = !!(G.Season && G.Season.is('halloween'));
      const xmEvent = !!(G.Season && G.Season.is('natal'));
      eventBanner.hidden = !(hwEvent || xmEvent);
      if (xmEvent && eventBanner.dataset.theme !== 'natal') {
        // El HTML trae el cartel de Halloween; en Navidad se cambia icono y texto una vez.
        eventBanner.dataset.theme = 'natal';
        eventBanner.innerHTML = '<img src="assets/ui/bastao-doce.png" alt="">' +
          '<p><b>Evento de Navidad</b><span>Abre los regalos de las partidas y junta Bastones de caramelo. ¡Cámbialos en la tienda de Delibird!</span></p>';
      }
      if (!eventBanner.dataset.bound) {
        eventBanner.dataset.bound = '1';
        eventBanner.onclick = () => {
          if (G.Season && G.Season.is('natal')) {
            if (G.DelibirdUI) G.DelibirdUI.open();
            return;
          }
          if (G.MimikyuUI) G.MimikyuUI.open();
        };
      }
    }
    paintWeekEvent();
    paintXmasRun();
    const skin = (G.Skins && G.Skins.selected(mon.dex)) || '';
    const ivPerfect = G.IVs && G.IVs.isPerfect(G.IVs.of(mon.dex));
    G.UI.sprite($('menu-partner'), mon.dex, { lively: true, scale: 4, hero: true, shiny, skin, ivPerfect });
    $('menu-partner').style.setProperty('--stage-c', shiny ? '#9ae6ff' : G.U.TYPE_COLOR[mon.types[0]]);
    $('menu-partner').classList.toggle('shiny', shiny);
    $('menu-partner-name').innerHTML = mon.name + (shiny ? ' ' + G.Icons.html('shiny', 24) : '');
    $('menu-partner-info').innerHTML = G.UI.typeChips(mon.types) + ' ' + G.UI.stars(G.Evo ? G.Evo.gachaRarity(mon) : mon.rarity);
    if (G.Traits) G.Traits.mountSlot($('menu-partner-traits'), mon.dex);
    // Normal / shiny a mano, aquí mismo (en el móvil no se encontraba en la ficha).
    const seg = $('menu-shiny');
    seg.classList.toggle('hidden', !G.DB.ownsShiny(mon.dex));
    seg.lastChild.innerHTML = G.Icons.html('shiny', 12) + ' Shiny';
    seg.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', (b.dataset.v === '1') === shiny);
      b.onclick = () => {
        if ((b.dataset.v === '1') === shiny) return;
        s.partnerShiny = b.dataset.v === '1';
        G.DB.commit();
        G.Audio.sfx('confirm');
        open();
      };
    });
    paintSkinSeg(mon.dex, skin, shiny);

    const owned = Object.keys(s.owned).filter(d => G.DEX_BY[d]).length;
    const shinies = Object.keys(s.shiny || {}).length;
    if (G.Shell) {
      G.Shell.setSub('dex', `${owned} / ${G.DEX.length}` + (shinies ? ` · ${shinies} shiny` : ''));
      if (G.Mastery)
        G.Shell.setSub('mastery', G.Mastery.totalLevels() + ' / ' + (G.Mastery.types().length * G.Mastery.MAX));
      if (G.Research)
        G.Shell.setSub('research', G.Research.totalLevels() + ' / ' + (G.Research.types().length * G.Research.MAX));
    }

    const st = s.stats;
    $('menu-stats').innerHTML =
      `Runs <b style="color:#fff">${st.runs}</b> · Mejor tiempo <b style="color:#fff">${G.U.mmss(st.bestTime)}</b><br>` +
      `Mejor nivel <b style="color:#fff">${st.bestLevel}</b> · Derrotados <b style="color:#fff">${st.totalKills.toLocaleString('es')}</b>` +
      (G.DB.guest ? '<br><span style="color:#ffb0b8">Modo invitado: no se guarda</span>' : '');

    socialLine();
    // Premios de misiones por recoger.
    G.Progress.checkAch();
    const pend = G.Progress.pending();
    if (G.Shell) {
      G.Shell.setSub('goals', pend ? pend + (pend === 1 ? ' premio por recoger' : ' premios por recoger') : G.T('Misiones, logros y perfil'), pend > 0);
    }
    // Con cuenta en la nube: amigos en línea, invitaciones y (una vez) el apodo.
    if (G.DB.online && !G.Social.started) {
      G.Social.start().then(r => {
        if (r === 'need-nick' && !G.NickUI.skipped && G.UI.isOpen('scr-menu')) G.NickUI.open();
        socialLine();
      });
    }
    const playCta = $('menu-play-cta');
    if (playCta) playCta.textContent = G.T('Seleccionar dificultad');
    menuBg(true);
    G.InvitePop.refresh();
  }

  /** Evento semanal (G.WeekEvent.cfg()): faixa no menu e janela com as regras. */
  function paintWeekEvent() {
    const b = $('menu-week');
    if (!b) return;
    const W = G.WeekEvent;
    const on = !!(W && W.active());
    b.hidden = !on;
    if (!on) return;
    const c = W.cfg();
    const title = $('menu-week-title');
    if (title) title.textContent = G.T(c.title);
    $('menu-week-sub').textContent = W.claimed()
      ? G.T(c.subDone)
      : G.T(c.sub).replace('{x}', W.leftText());
    b.onclick = openWeekEvent;
  }

  let weekOverlay = null;
  function openWeekEvent() {
    const W = G.WeekEvent;
    if (!W || !W.active()) return;
    if (!weekOverlay) {
      weekOverlay = document.createElement('div');
      weekOverlay.className = 'dex-skin-overlay hidden';
      weekOverlay.addEventListener('click', e => { if (e.target === weekOverlay) weekOverlay.classList.add('hidden'); });
      document.body.appendChild(weekOverlay);
    }
    const c = W.cfg();
    const rules = c.rules;
    weekOverlay.innerHTML = `<div class="box dex-skin-modal week-modal" role="dialog" aria-modal="true">
      <header class="row between"><h3>${G.T(c.title)}</h3>
        <button type="button" class="btn small ghost" id="week-close">${G.T('Cerrar')}</button></header>
      <p>${G.T('Evento hasta el domingo. Quedan {x}.').replace('{x}', W.leftText())}</p>
      <ul>${rules.map(r => `<li>${G.T(r)}</li>`).join('')}</ul>
      <button type="button" class="btn gold" id="week-go">${G.T('Jugar')}</button></div>`;
    weekOverlay.classList.remove('hidden');
    weekOverlay.querySelector('#week-close').onclick = () => { G.Audio.sfx('select'); weekOverlay.classList.add('hidden'); };
    weekOverlay.querySelector('#week-go').onclick = () => {
      G.Audio.sfx('confirm');
      weekOverlay.classList.add('hidden');
      menuBg(false);
      if (!W.start()) G.UI.toast(G.T('El evento no está disponible ahora'));
    };
  }

  /** Run de Navidad (G.XmasRun): faixa no menu (só no Natal e fora de sala) e janela com as regras. */
  function paintXmasRun() {
    const b = $('menu-xrun');
    if (!b) return;
    const X = G.XmasRun;
    const on = !!(X && G.Season && G.Season.is('natal') && !(G.Social && G.Social.room));
    b.hidden = !on;
    if (!on) return;
    const ic = $('menu-xrun-ic');
    if (ic && !ic.getAttribute('src') && X.orbIcon) ic.src = X.orbIcon();
    $('menu-xrun-title').textContent = G.T('Run de Navidad');
    $('menu-xrun-sub').textContent = G.T('Nevasca y luces del árbol. Con el Pokémon que quieras.');
    $('menu-xrun-prize').innerHTML = '<img src="assets/ui/bastao-doce.png" alt="">' +
      G.I18n.f('+{x} por victoria', X.WIN_CANDY);
    b.onclick = openXmasRun;
  }

  let xrunOverlay = null;
  function openXmasRun() {
    const X = G.XmasRun;
    if (!X || !X.active() || (G.Social && G.Social.room)) return;
    if (!xrunOverlay) {
      xrunOverlay = document.createElement('div');
      xrunOverlay.className = 'dex-skin-overlay hidden';
      xrunOverlay.addEventListener('click', e => { if (e.target === xrunOverlay) xrunOverlay.classList.add('hidden'); });
      document.body.appendChild(xrunOverlay);
    }
    const ic = X.orbIcon ? X.orbIcon() : '';
    xrunOverlay.innerHTML = `<div class="box dex-skin-modal week-modal xrun-modal" role="dialog" aria-modal="true" translate="no">
      <header class="row between"><h3>${ic ? `<img src="${ic}" alt="" class="xrun-h-ic">` : ''}${G.T('Run de Navidad')}</h3>
        <button type="button" class="btn small ghost" id="xrun-close">${G.T('Cerrar')}</button></header>
      <div class="xrun-prize"><img src="assets/ui/bastao-doce.png" alt="">
        <p><b>${G.I18n.f('+{x} Bastones de caramelo', X.WIN_CANDY)}</b><span>${G.T('por cada victoria, siempre')}</span></p></div>
      <ul>${X.RULES.map(r => `<li>${G.T(r)}</li>`).join('')}</ul>
      <button type="button" class="btn gold" id="xrun-go">${G.T('Jugar')}</button></div>`;
    xrunOverlay.classList.remove('hidden');
    xrunOverlay.querySelector('#xrun-close').onclick = () => { G.Audio.sfx('select'); xrunOverlay.classList.add('hidden'); };
    xrunOverlay.querySelector('#xrun-go').onclick = () => {
      G.Audio.sfx('confirm');
      xrunOverlay.classList.add('hidden');
      menuBg(false);
      if (!X.start()) { menuBg(true); G.UI.toast(G.T('El evento no está disponible ahora')); }
    };
  }

  /** Normal / skin, en el menú, sólo de las que ya tiene. */
  function paintSkinSeg(dex, current, shiny) {
    const seg = $('menu-skin');
    if (!seg) return;
    const owned = G.Skins ? G.Skins.of(dex, !!shiny).filter(sk => G.Skins.owns(dex, sk.id)) : [];
    seg.classList.toggle('hidden', !owned.length);
    if (!owned.length) { seg.innerHTML = ''; return; }
    seg.innerHTML = `<button type="button" data-skin="">${G.T('Normal')}</button>` +
      owned.map(sk => `<button type="button" data-skin="${sk.id}">${G.T(sk.name)}</button>`).join('');
    seg.querySelectorAll('button').forEach(b => {
      const id = b.dataset.skin || '';
      b.classList.toggle('on', id === (current || ''));
      b.onclick = () => {
        if (id === (current || '')) return;
        G.Skins.select(dex, id);
        G.DB.commit();
        G.Audio.sfx('confirm');
        open();
      };
    });
  }

  function skinEquippedName(dex) {
    if (!G.Skins) return G.T('Predeterminado');
    const id = G.Skins.selected(dex);
    if (!id) return G.T('Predeterminado');
    const sk = G.Skins.of(dex).find(s => s.id === id);
    return sk ? G.T(sk.name) : G.T('Predeterminado');
  }

  function skinRow(dex, monOwned) {
    if (!G.Skins || !monOwned) return '';
    if (!G.Skins.of(dex).length) return '';
    return `<div class="mon-extra dex-skin-row" id="dex-skin-row">
      <div class="mx-row"><span>${G.T('Skin')}</span><b translate="no">${skinEquippedName(dex)}</b>
        <button type="button" class="btn small gold" id="dex-skin-open">${G.T('Cambiar')}</button></div></div>`;
  }

  let skinOverlay = null, skinPickDex = 0, skinPickDraft = '', skinPickShiny = false;

  function ensureSkinOverlay() {
    if (skinOverlay) return skinOverlay;
    skinOverlay = document.createElement('div');
    skinOverlay.id = 'dex-skin-overlay';
    skinOverlay.className = 'dex-skin-overlay hidden';
    skinOverlay.innerHTML = `
      <div class="box dex-skin-modal" role="dialog" aria-modal="true">
        <header class="row between dex-skin-modal-head">
          <h3>${G.T('Skin')}</h3>
          <button type="button" class="btn small ghost" id="dex-skin-close">${G.T('Cerrar')}</button>
        </header>
        <div class="dex-skin-modal-body">
          <canvas id="dex-skin-preview" class="stage" width="220" height="190"></canvas>
          <div class="dex-skin-list" id="dex-skin-list"></div>
          <button type="button" class="btn gold dex-skin-confirm" id="dex-skin-confirm">${G.T('Confirmar')}</button>
        </div>
      </div>`;
    skinOverlay.addEventListener('click', e => { if (e.target === skinOverlay) closeSkinPicker(); });
    skinOverlay.querySelector('#dex-skin-close').onclick = () => { G.Audio.sfx('select'); closeSkinPicker(); };
    document.body.appendChild(skinOverlay);
    return skinOverlay;
  }

  function paintSkinPreview(dex) {
    const cv = $('dex-skin-preview');
    if (!cv) return;
    const p = G.DEX_BY[dex];
    cv.style.setProperty('--stage-c', skinPickShiny ? '#9ae6ff' : G.U.TYPE_COLOR[p.types[0]]);
    cv.classList.toggle('shiny', skinPickShiny);
    const ivHero = G.IVs && G.IVs.isPerfect(G.IVs.of(dex));
    G.UI.sprite(cv, dex, { lively: true, spin: true, scale: 3, hero: true, shiny: skinPickShiny, skin: skinPickDraft, ivPerfect: ivHero });
  }

  function openSkinPicker(dex, shiny) {
    if (!G.Skins) return;
    ensureSkinOverlay();
    skinPickDex = dex;
    skinPickDraft = G.Skins.selected(dex) || '';
    skinPickShiny = !!shiny;
    const list = $('dex-skin-list');
    const opts = [{ id: '', name: G.T('Predeterminado'), owned: true }];
    for (const sk of G.Skins.of(dex, skinPickShiny)) {
      opts.push({ id: sk.id, name: G.T(sk.name), owned: G.Skins.owns(dex, sk.id) });
    }
    list.innerHTML = opts.map(o => {
      const on = skinPickDraft === o.id;
      const lock = !o.owned;
      return `<button type="button" class="dex-skin-opt${on ? ' on' : ''}${lock ? ' locked' : ''}" data-pick="${o.id}"${lock ? ' disabled' : ''}>
        ${lock ? G.Icons.html('lock', 14) + ' ' : ''}<span translate="no">${o.name}</span></button>`;
    }).join('');
    list.querySelectorAll('.dex-skin-opt:not(.locked)').forEach(b => {
      b.onclick = () => {
        skinPickDraft = b.getAttribute('data-pick') ?? '';
        list.querySelectorAll('.dex-skin-opt').forEach(x => {
          const v = x.getAttribute('data-pick') ?? '';
          x.classList.toggle('on', v === skinPickDraft);
        });
        G.Audio.sfx('select');
        paintSkinPreview(dex);
      };
    });
    $('dex-skin-confirm').onclick = () => {
      const d = skinPickDex;
      const pick = skinPickDraft;
      G.Skins.select(d, pick);
      G.DB.commit();
      G.Audio.sfx('confirm');
      closeSkinPicker();
      renderGrid(true);
      showDetail(d);
    };
    paintSkinPreview(dex);
    skinOverlay.classList.remove('hidden');
  }

  function closeSkinPicker() {
    if (skinOverlay) skinOverlay.classList.add('hidden');
    skinPickDex = 0;
  }

  /** Texto bajo "Amigos" y "Jugar": quién está en línea, solicitudes, sala. */
  function socialLine() {
    const room = G.Social.room;
    if (G.Shell) {
      G.Shell.setSub('play', room ? 'Volver a tu sala (' + room.members.length + '/' + G.Social.MAX_PLAYERS + ')' : '');
    }
    const fr = G.Social.friends;
    const on = fr.filter(f => f.status === 'ok' && f.online).length;
    const req = fr.filter(f => f.status === 'in').length;
    const parts = [];
    if (on) parts.push(on + ' en línea');
    if (req) parts.push(req + (req === 1 ? ' solicitud' : ' solicitudes'));
    if (G.Shell) G.Shell.setSub('friends', parts.length ? parts.join(' · ') : G.T('Juega en grupo, hasta 4'), req > 0);
  }

  // ---------------- colección ----------------

  function openDex() {
    G.UI.show('scr-dex');
    const s = G.DB.save;
    if (dexSel == null) { dexSel = s.partner; dexGen = G.DEX_BY[s.partner].gen; }
    const owned = Object.keys(s.owned).filter(d => G.DEX_BY[d]).length;
    $('dex-total').textContent = `${owned} / ${G.DEX.length}`;

    const tabs = $('dex-gens');
    tabs.innerHTML = '';
    ['Todas', ...GEN_NAMES].forEach((name, g) => {
      const list = g ? G.DEX.filter(p => p.gen === g) : G.DEX;
      const have = list.filter(p => s.owned[p.dex]).length;
      const b = document.createElement('button');
      b.className = 'gen-tab' + (g === dexGen && !dexF.q ? ' on' : '');
      b.innerHTML = `<b>${name}</b><small>${have}/${list.length}</small>`;
      b.onclick = () => { dexGen = g; openDex(); };
      tabs.appendChild(b);
    });

    const fb = $('dex-filters');
    fb.innerHTML = '';
    const chip = (html, on, fn) => {
      const c = document.createElement('button');
      c.className = 'chip' + (on ? ' on' : '');
      c.innerHTML = html;
      c.onclick = () => { fn(); openDex(); };
      fb.appendChild(c);
    };
    for (const [k, label] of [['all', 'Todos'], ['own', 'Tengo'], ['miss', 'Me faltan']]) chip(label, dexF.status === k, () => { dexF.status = k; });
    chip(G.Icons.html('shiny', 12) + ' Shiny', dexF.shiny, () => { dexF.shiny = !dexF.shiny; });
    chip(G.Icons.html('star', 12) + ' Favoritos', dexF.fav, () => { dexF.fav = !dexF.fav; });
    chip(G.Icons.html('medal3', 12) + ' Maestría', dexF.mastery === 'got', () => { dexF.mastery = dexF.mastery === 'got' ? 'all' : 'got'; });
    chip('Sin maestría', dexF.mastery === 'miss', () => { dexF.mastery = dexF.mastery === 'miss' ? 'all' : 'miss'; });
    chip(G.T('No mostrar formas evolucionadas'), dexF.rootsOnly !== false, () => { dexF.rootsOnly = dexF.rootsOnly === false; });

    const sb = $('dex-sort');
    if (sb) {
      sb.innerHTML = '<span class="sub">Orden:</span>';
      for (const [k, label] of SORTS) {
        const c = document.createElement('button');
        c.className = 'chip' + (dexF.sort === k ? ' on' : '');
        c.textContent = label;
        c.onclick = () => { dexF.sort = k; openDex(); };
        sb.appendChild(c);
      }
    }

    const ts = $('dex-type');
    if (ts) {
      ts.innerHTML = `<option value="">Todos los tipos</option>` +
        Object.keys(G.U.TYPE_NAME).map(tp => `<option value="${tp}">${G.U.TYPE_NAME[tp]}</option>`).join('');
      ts.value = dexF.type;
      ts.onchange = () => { dexF.type = ts.value; openDex(); };
    }
    const q = $('dex-q');
    if (q) {
      if (q.value !== dexF.q) q.value = dexF.q;
      q.oninput = () => {
        clearTimeout(qT);
        qT = setTimeout(() => {
          dexF.q = q.value; renderGrid();
          $('dex-gens').querySelectorAll('.gen-tab').forEach((b, g) => b.classList.toggle('on', g === dexGen && !dexF.q));
        }, 150);
      };
      q.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); q.blur(); } };
    }
    if ($('dex-clear')) $('dex-clear').onclick = () => { dexF = DEX0(); openDex(); };
    // Celular deitado: los filtros se esconden tras un botón (mobile.css).
    if ($('dex-filter-toggle')) $('dex-filter-toggle').onclick = () => {
      const on = $('scr-dex').classList.toggle('filters-open');
      $('dex-filter-toggle').setAttribute('aria-expanded', on);
    };
    const visible = dexList();
    if (!visible.some(p => p.dex === dexSel)) dexSel = visible.find(p => p.dex === s.partner)?.dex ?? visible[0]?.dex ?? s.partner;
    renderGrid();
    showDetail(dexSel);
  }

  function fold(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function dexList() {
    const s = G.DB.save, f = dexF;
    const q = fold(f.q.trim());
    const num = /^#?\d+$/.test(q) ? +q.replace('#', '') : null;
    const list = G.DEX.filter(p => {
      const own = !!s.owned[p.dex];
      if (q) {
        if (num != null ? p.dex !== num : !(own && [p.name, G.T(p.name)].some(name => fold(name).includes(q)))) return false;
      } else if (dexGen && p.gen !== dexGen) return false;
      if (f.status === 'own' && !own) return false;
      if (f.status === 'miss' && own) return false;
      if (f.shiny && !(s.shiny && s.shiny[p.dex])) return false;
      if (f.fav && !G.DB.isFav(p.dex)) return false;
      if (f.mastery === 'got' && !(own && G.Mastery && G.Mastery.of(p.dex).done)) return false;
      if (f.mastery === 'miss' && !(own && G.Mastery && !G.Mastery.of(p.dex).done)) return false;
      if (f.type && !(own && p.types.includes(f.type))) return false;
      if (f.rootsOnly !== false && G.Evo && !G.Evo.isRoot(p.dex)) return false;
      return true;
    });
    const at = p => (s.owned[p.dex] && s.owned[p.dex].at) || 0, used = p => +(s.pused || {})[p.dex] || 0;
    const by = { num: (a, b) => a.dex - b.dex, name: (a, b) => G.T(a.name).localeCompare(G.T(b.name), G.I18n.locale()),
                 rar: (a, b) => (G.Evo ? G.Evo.gachaRarity(b) : b.rarity) - (G.Evo ? G.Evo.gachaRarity(a) : a.rarity) || a.dex - b.dex,
                 new: (a, b) => at(b) - at(a) || a.dex - b.dex,
                 used: (a, b) => used(b) - used(a) || a.dex - b.dex }[f.sort];
    if (f.sort === 'name') list.sort((a, b) => (!s.owned[a.dex]) - (!s.owned[b.dex]) || by(a, b)); else list.sort(by);
    return list;
  }

  const PAGE = 48;
  let qT = 0, gridList = [], gridShown = 0, gridIO = null;
  function renderGrid(keep = false) {
    const grid = $('dex-grid');
    const want = keep ? Math.max(PAGE, gridShown) : PAGE;
    const top = grid.scrollTop;
    grid.innerHTML = '';
    gridList = dexList();
    gridShown = 0;
    const f = dexF, busy = f.q || f.status !== 'all' || f.shiny || f.fav || f.mastery !== 'all' || f.rootsOnly === false || f.type || f.sort !== 'num';
    if ($('dex-count')) $('dex-count').textContent = gridList.length === 1 ? '1 Pokémon' : gridList.length + ' Pokémon';
    if ($('dex-clear')) $('dex-clear').classList.toggle('hidden', !busy);
    if ($('dex-filter-toggle')) $('dex-filter-toggle').classList.toggle('gold', !!busy);
    if (!gridList.length) { grid.innerHTML = '<p class="sub" style="padding:12px">Ninguno con estos filtros.</p>'; return; }
    moreCells(want);
    if (keep) grid.scrollTop = top;
  }

  function moreCells(n = PAGE) {
    const grid = $('dex-grid');
    const old = grid.querySelector('.dex-more');
    if (old) { if (gridIO) gridIO.unobserve(old); old.remove(); }
    const end = Math.min(gridList.length, gridShown + n);
    for (let i = gridShown; i < end; i++) grid.appendChild(dexCell(gridList[i]));
    gridShown = end;
    if (gridShown >= gridList.length) return;
    const more = document.createElement('div');
    more.className = 'dex-more';
    grid.appendChild(more);
    if (!('IntersectionObserver' in window)) { moreCells(gridList.length); return; }
    gridIO = gridIO || new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) moreCells(); }, { rootMargin: '300px' });
    gridIO.observe(more);
  }

  function masteryRow(p, type, isSec) {
    const M = G.Mastery;
    const pm = M.progressMarks(p.dex, isSec);
    const n = M.killsOf(p.dex);
    const fmt = v => v.toLocaleString('es');
    const last = pm.marks[pm.marks.length - 1];
    const pct = Math.min(100, n / last * 100);
    const tn = G.U.TYPE_NAME[type] || type;
    const role = isSec ? G.T('Tipo secundario') : G.T('Tipo principal');
    const earned = isSec ? 'medalSec' : 'medal3';
    const medals = pm.marks.map((_, i) => G.Icons.html(i < pm.count ? earned : 'medalOff', 16)).join('');
    const ticks = pm.marks.slice(0, -1).map((m, i) =>
      `<s class="dm-tick${i === 0 ? ' medal' : ''}" style="left:${(m / last * 100).toFixed(2)}%"></s>`).join('');
    const full = pm.count >= M.MAX_MEDALS;
    const next = full ? 0 : pm.marks[pm.count];
    const prog = full
      ? `<b class="dm-done">${G.T('Maestría máxima')}</b>`
      : `${G.T('Próxima medalla')}: <b>${fmt(n)}</b> / ${fmt(next)}`;
    return `<div class="dm-row${isSec ? ' sec' : ''}${pm.done ? ' done' : ''}" style="--c:${G.U.TYPE_COLOR[type]}">
      <div class="dm-top">
        ${G.Icons.html('type:' + type, 22)}
        <div class="dm-name"><b>${tn}</b><small>${role}${isSec ? ' <em class="dm-eff">50%</em>' : ''}</small><small>${G.T('Nv.')} ${pm.lv} / ${M.MAX}</small></div>
      </div>
      <div class="dm-bar"><i style="width:${pct}%"></i>${ticks}</div>
      <div class="dm-foot"><span>${prog}</span><span class="dm-medal">${medals}</span></div>
    </div>`;
  }

  function masteryLine(p) {
    const types = p.types || [];
    const rows = [masteryRow(p, types[0], false)];
    const secT = G.Mastery.secTypeOf(p.dex);
    if (secT) rows.push(masteryRow(p, secT, true));
    const legend = [G.T('Cada divisoria es una medalla: +1 nivel de maestría'), G.T('Cada medalla pide el doble de victorias que la anterior (1×, 2×, 4×)')];
    if (secT) legend.push(G.T('Eficiencia 50 %: sus medallas piden el doble (2×, 4× y 8×)'));
    return `<section class="dex-mastery">
      <h4>${G.Icons.html('medal3', 14)} ${G.T('Maestría')}</h4>
      ${rows.join('')}
      <p class="dm-legend">${legend.join('<br>')}</p>
    </section>`;
  }

  function ivBarTier(n) {
    const v = n | 0;
    if (v >= 31) return 'iv-g';
    if (v >= 20) return 'iv-b';
    if (v >= 10) return 'iv-y';
    return 'iv-r';
  }

  function ivSparksHtml(n) {
    if ((n | 0) < 31) return '';
    const sparks = [];
    for (let i = 0; i < 9; i++) {
      const left = (6 + Math.random() * 88).toFixed(1);
      const delay = (Math.random() * 2.8).toFixed(2);
      const dur = (0.65 + Math.random() * 1.1).toFixed(2);
      const big = Math.random() < 0.35 ? ' big' : '';
      sparks.push(`<i class="iv-spark${big}" style="left:${left}%;animation-delay:${delay}s;animation-duration:${dur}s"></i>`);
    }
    return `<span class="iv-sparks" aria-hidden="true">${sparks.join('')}</span>`;
  }

  function dexIvBarsHtml(iv) {
    if (!iv || !G.IVs) return '';
    const max = G.IVs.MAX;
    const v = G.IVs.parse(iv) || iv;
    const row = (label, n) => {
      const pct = Math.min(100, n / max * 100);
      return `<div class="stat dex-iv-stat ${ivBarTier(n)}"><span>${G.T(label)}</span><div class="bar">` +
        `${ivSparksHtml(n)}<i style="width:${pct}%"></i></div><span>${n}</span></div>`;
    };
    const perfect = G.IVs.isPerfect(v);
    return `<div class="dex-detail-ivs" title="${G.IVs.tip(iv)}">
      <div class="dex-iv-pct">IVs <b class="${perfect ? 'gold' : ''}">${G.IVs.pct(iv)}%</b></div>
      ${row('Vid', v.hp)}${row('Atk', v.atk)}${row('At Esp', v.spa)}${row('Def', v.def)}${row('Def Esp', v.sdf)}${row('Vel', v.spd)}
    </div>`;
  }

  function dexRowSub(p, own, s) {
    const num = '#' + String(p.dex).padStart(3, '0');
    if (!own) return num;
    if (p.dex === s.partner) return num + ' · ' + G.T('Es tu compañero');
    if (G.Mastery) {
      const rec = G.Mastery.of(p.dex);
      if (rec.done) return num + ' · ' + G.T('Maestría obtenida');
      const n = G.Mastery.killsOf(p.dex);
      const need = G.Mastery.medalNeed(p.dex);
      const pct = Math.min(100, Math.round(n / need * 100));
      return num + ' · ' + G.T('Maestría') + ' ' + pct + '%';
    }
    const iv = G.IVs.of(p.dex);
    if (iv) return num + ' · IV ' + G.IVs.pct(iv) + '%';
    return num;
  }

  function dexCell(p) {
    const s = G.DB.save;
    const own = !!s.owned[p.dex], sh = !!(s.shiny && s.shiny[p.dex]);
    const cell = document.createElement('div');
    cell.className = 'dex-row' + (own ? '' : ' locked') + (p.dex === dexSel ? ' on' : '');
    cell.dataset.pad = '1';
    const sprWrap = document.createElement('div');
    sprWrap.className = 'dex-row-spr';
    const useShiny = sh && p.dex === s.partner && s.partnerShiny;
    const skin = own && G.Skins ? G.Skins.selected(p.dex) : '';
    const ivPerfect = own && G.IVs && G.IVs.isPerfect(G.IVs.of(p.dex));
    sprWrap.appendChild(G.UI.spriteCanvas(p.dex, 48, 44, { scale: 2, silhouette: !own, shadow: own, shiny: useShiny, skin, ivPerfect }));
    cell.appendChild(sprWrap);
    const badges = [];
    if (p.dex === s.partner) badges.push(G.Icons.html('crown', 14));
    else if (sh) badges.push(G.Icons.html('shiny', 12));
    if (G.DB.isFav(p.dex)) badges.push(G.Icons.html('star', 10));
    if (own && G.Mastery) {
      const mr = G.Mastery.of(p.dex);
      if (mr.done) badges.push(G.Icons.html('medal3', 14));
      if (mr.doneSec) badges.push(G.Icons.html('medalSec', 14));
    }
    let bondIco = '';
    if (own && G.Mega && G.Evo) {
      const root = G.Evo.rootOf(p.dex);
      if (G.Mega.speciesForRoot(root).length) bondIco = G.Icons.heartBond(G.Mega.bond01(root), 14);
    }
    const tIcons = own && p.types ? '<span class="dex-row-types">' + p.types.map(t => G.Icons.html('type:' + t, 14, '')).join('') + '</span>' : '';
    cell.insertAdjacentHTML('beforeend', `<div class="dex-row-txt"><b>${own ? p.name : '???'}${tIcons}</b><small>${dexRowSub(p, own, s)}</small></div>
      <div class="dex-row-badges">${badges.join('')}${bondIco}</div>`);
    cell.onclick = () => {
      dexSel = p.dex;
      $('dex-grid').querySelectorAll('.dex-row').forEach(c => c.classList.remove('on'));
      cell.classList.add('on');
      showDetail(p.dex);
    };
    return cell;
  }

  let viewShiny = false;
  let dexStatCmp = false;

  function megaTierBadge(tier) {
    return `<span class="mega-tier-badge mega-tier-${tier}">${G.T(G.Mega.TIER_NAME[tier])}</span>`;
  }

  function megaPanel(dex) {
    if (!G.Mega || !G.Evo) return '';
    const root = G.Evo.rootOf(dex);
    const megas = G.Mega.speciesForRoot(root);
    if (!megas.length) return '';
    const pct = Math.floor(G.Mega.bond01(root) * 100);
    const b01 = G.Mega.bond01(root);
    const seg = G.U.mmss(G.Mega.bondOf(root));
    const cap = G.U.mmss(G.Mega.BOND_FULL);
    const eq = G.Mega.equipped(root);
    const bondOk = b01 >= 0.5;
    let stone = '';
    if (eq) {
      const bonusNow = Math.round(G.Mega.bonus(b01, eq.tier) * 100);
      const bonusCap = Math.round(G.Mega.TIER_MAX[eq.tier] * 100);
      const bonus = bondOk
        ? `<p class="mx-stone-bonus">${G.I18n.f('Bonificación actual: +{x}% a los stats', bonusNow)} · ${G.I18n.f('A vínculo 100%: hasta +{x}%', bonusCap)}</p>` : '';
      stone = `<div class="mx-block mx-stone">
        <div class="mx-block-label">${G.T('Megapiedra')}</div>
        <div class="mx-stone-row">${G.Icons.html('megastone:' + eq.dex, 28)}
          <b translate="no">${G.Mega.formName(eq.dex)}</b>${megaTierBadge(eq.tier)}
          <button type="button" class="btn small" data-mega-uneq="${root}">${G.T('Desequipar')}</button></div>${bonus}</div>`;
    } else {
      const opts = [];
      for (const d of megas) {
        for (const t of G.Mega.TIERS) {
          const n = G.Mega.count(d, t);
          if (n > 0) opts.push(`<option value="${d}:${t}">${G.Mega.formName(d)} · ${G.T(G.Mega.TIER_NAME[t])} ×${n}</option>`);
        }
      }
      if (opts.length) {
        stone = `<div class="mx-block mx-stone">
          <div class="mx-block-label">${G.T('Megapiedra')}</div>
          <div class="mx-row mega-eq-pick">
            <select id="dex-mega-sel">${opts.join('')}</select>
            <button type="button" class="btn small gold" data-mega-eq="${root}">${G.T('Equipar')}</button></div></div>`;
      } else {
        stone = `<p class="mx-note">${G.T('No tienes megapiedras de esta línea en la Mochila.')}</p>`;
      }
    }
  const bondWarn = !bondOk
      ? `<p class="mega-warn">${G.T('Vínculo insuficiente: necesitas al menos 50% para megaevolucionar en partida.')}</p>` : '';
    return `<div class="mon-extra" id="dex-mega">
      <h4 class="mx-head">${G.T('Megaevolución')}</h4>
      <p class="mx-lead">${G.T('En la ficha equipas la megapiedra de la línea. En partida hace falta Mega Bracelete, ≥50% de vínculo y 100 derrotas en la forma final.')}</p>
      <div class="mx-block mx-bond${bondOk ? '' : ' low'}">
        <div class="mx-block-label">${G.T('Vínculo')}</div>
        <div class="mx-bond-main">
          <b class="mx-bond-pct">${pct}%</b>
          <div class="mx-bond-bar"><i style="width:${Math.min(100, pct)}%"></i></div>
        </div>
        <small class="mx-bond-time">${seg} / ${cap}</small>
      </div>
      ${bondWarn}${stone}
    </div>`;
  }

  function evoTimelineSegments(root) {
    const segs = [];
    let cur = root;
    for (;;) {
      const next = G.Evo.nextOf(cur);
      if (!next.length) break;
      const at = G.Evo.of(cur).at || 0;
      if (next.length === 1) {
        segs.push({ kind: 'step', dex: next[0], at });
        cur = next[0];
      } else {
        segs.push({ kind: 'branch', at, dexes: next.slice() });
        break;
      }
    }
    return segs;
  }

  function evoStepNode(dex, at, viewDex) {
    const mon = G.DEX_BY[dex];
    const own = !!G.DB.save.owned[dex];
    const lvl = at
      ? (G.I18n && G.I18n.f ? G.I18n.f('Nv. {x}', at) : 'Nv. ' + at)
      : '';
    return `<div class="dex-evo-node${+viewDex === +dex ? ' is-here' : ''}${own ? '' : ' locked'}" role="listitem">
      <div class="dex-evo-spr" data-evo-dex="${dex}"></div>
      <span class="dex-evo-name" translate="no">${own ? mon.name : '???'}</span>
      ${lvl ? `<span class="dex-evo-lvl">${lvl}</span>` : ''}
    </div>`;
  }

  function evoTimelineHtml(viewDex) {
    if (!G.Evo) return '';
    const root = G.Evo.rootOf(viewDex);
    if (G.Evo.of(root).len <= 1) return '';
    const segs = evoTimelineSegments(root);
    if (!segs.length) return '';
    const connector = '<span class="dex-evo-connector" aria-hidden="true"></span>';
    const body = [];
    segs.forEach((seg, i) => {
      if (i) body.push(connector);
      if (seg.kind === 'step') body.push(evoStepNode(seg.dex, seg.at, viewDex));
      else {
        const nodes = seg.dexes.map(d => evoStepNode(d, seg.at, viewDex)).join('');
        body.push(`<div class="dex-evo-branch" role="group">${nodes}</div>`);
      }
    });
    return `<div class="mx-block dex-evo-block">
      <div class="mx-block-label">${G.T('Línea evolutiva')}</div>
      <div class="dex-evo-timeline" role="list">${body.join('')}</div>
    </div>`;
  }

  function mountEvoTimeline(box) {
    box.querySelectorAll('[data-evo-dex]').forEach(host => {
      const d = +host.dataset.evoDex;
      const own = !!G.DB.save.owned[d];
      const iv = own && G.IVs && G.IVs.isPerfect(G.IVs.of(d));
      const skin = own && G.Skins ? G.Skins.selected(d) : '';
      host.replaceChildren(G.UI.spriteCanvas(d, 56, 52, { scale: 2, silhouette: !own, shadow: own, skin, ivPerfect: iv, fit: true }));
    });
  }

  function showDetail(dex) {
    const s = G.DB.save;
    const p = G.DEX_BY[dex];
    const own = !!s.owned[dex];
    const hasSh = G.DB.ownsShiny(dex);
    const isPartner = dex === s.partner;
    if (!hasSh) viewShiny = false;
    else if (isPartner && dex !== showDetail.last) viewShiny = !!s.partnerShiny;
    if (dex !== showDetail.last) {
      dexStatCmp = false;
      closeSkinPicker();
      if (G.DexExtras) G.DexExtras.resetScroll();
    }
    showDetail.last = dex;

    const max = { hp: 340, atk: 3.1, spd: 230, def: 160 };
    const qMon = own && G.Mons ? G.Mons.monFor(dex) : p;
    const st = G.U.playStats(qMon, viewShiny);
    const natCls = own && G.DexExtras ? G.DexExtras.natCls(dex) : () => '';
    const iv = G.IVs.of(dex);
    const root = G.Evo ? G.Evo.isRoot(dex) : true;
    const hint = G.Evo ? G.Evo.playHint(dex) : '';
    const evoTimeline = own && G.Evo ? evoTimelineHtml(dex) : '';
    const bar = (label, v, m, txt, k) =>
      `<div class="stat${viewShiny ? ' boost' : ''}${k ? natCls(k) : ''}"><span>${label}</span><div class="bar"><i style="width:${Math.min(100, v / m * 100)}%"></i></div><span>${txt}</span></div>`;
    const usingThis = isPartner && (!hasSh || !!s.partnerShiny === viewShiny);
    const pa = st.pa != null ? st.pa : st.atk, sa = st.sa != null ? st.sa : st.atk;
    const barsHtml =
      bar('Vida', st.hp, max.hp, st.hp) +
      bar('Ataque', pa, max.atk, '×' + pa.toFixed(2), 'pa') +
      bar('At. Esp.', sa, max.atk, '×' + sa.toFixed(2), 'sa') +
      bar('Defensa', st.df || 75, max.def, st.df || '—', 'df') +
      bar('Def. Esp.', st.sd || 75, max.def, st.sd || '—', 'sd') +
      bar('Velocidad', st.spd, max.spd, st.spd, 'spd');
    const partnerDex = s.partner;
    const partnerMon = partnerDex && G.DEX_BY[partnerDex];
    const canCmp = own && partnerMon && dex !== partnerDex;
    let statsHtml = barsHtml;
    if (dexStatCmp && canCmp && G.UI.statCompareHtml && G.Mons) {
      const partnerSt = G.U.playStats(G.Mons.monFor(partnerDex), !!s.partnerShiny);
      statsHtml = G.UI.statCompareHtml(partnerSt, st, { headLeft: partnerMon.name, headRight: p.name });
    }
    const cmpBtn = canCmp
      ? `<button type="button" id="dex-cmp-toggle" class="btn small dex-cmp-btn">${G.T(dexStatCmp ? 'Ver barras' : 'Comparar con el actual')}</button>`
      : '';
    const shinySeg = hasSh ? `<div class="seg" id="dex-shiny">
        <button type="button" class="${viewShiny ? '' : 'on'}" data-v="0">Normal</button>
        <button type="button" class="${viewShiny ? 'on' : ''}" data-v="1">${G.Icons.html('shiny', 12)} Shiny</button></div>` : '';
    const identityHead = `
      <div class="dex-detail-meta">
        <div class="dex-detail-no">Nº ${String(p.dex).padStart(3, '0')} · ${GEN_NAMES[p.gen - 1]}</div>
        <h3>${own ? p.name : '???'}</h3>
        ${own ? `<button id="dex-fav" class="chip${G.DB.isFav(dex) ? ' on' : ''}" type="button">${G.Icons.html(G.DB.isFav(dex) ? 'star' : 'starDim', 12)} ${G.DB.isFav(dex) ? 'Favorito' : 'Marcar como favorito'}</button>` : ''}
        <div class="dex-detail-types">${own ? G.UI.typeChips(p.types) : ''}</div>
        ${own ? '<div id="dex-traits" class="trait-slots"></div>' : ''}
      </div>`;
    const sideHint = G.Stats.sideOf(p) === 'special' ? 'especiales' : 'físicos';
    const monoHint = p.types.length === 1 ? ` · Monotipo: +20 % de daño con sus ataques de tipo ${G.U.TYPE_NAME[p.types[0]]}` : '';
    const movesBlock = own ? `<div class="mon-extra" id="dex-moves">
        <h4 class="mx-head">${G.T('Movimientos')}</h4>
        <p class="mx-lead">Pega mejor con ataques <b class="gold">${sideHint}</b>${monoHint}</p>
        <div class="mx-block mx-move-start-block">
          <div class="mx-block-label">${G.T('Movimiento inicial')}</div>
          <p class="mx-highlight move-name" translate="no">${G.Moves.BY_ID[G.startMoveOf(dex)].name}</p>
        </div>
        <div class="mx-block mx-move-pool">
          <div class="mx-block-label">${G.T('Puede aprender')}</div>
          <p class="move-icons mx-move-pool-icons" title="Movimientos que puede aprender">
            ${G.Moves.poolFor(p).map(id => `<span title="${G.Moves.BY_ID[id].name}">${G.Icons.html('move:' + id, 16)}</span>`).join('')}</p>
        </div>
        ${evoTimeline}
      </div>` : '';
    const pickFoot = !own ? '' : usingThis
      ? '<button class="btn grow" disabled style="width:100%">Es tu compañero</button>'
      : !root
        ? `<p class="sub dex-pick-hint">${hint}</p>`
        : `<button id="dex-pick" class="btn gold" data-sfx="confirm" style="width:100%">Elegir de compañero${viewShiny ? ' (shiny)' : ''}</button>`;
    const lockedMsg = !own ? `<p class="dex-locked-msg">${!root && hint
        ? hint + '<br>Evoluciona en la partida, o derrótalo cuando salga shiny.'
        : 'Aún no lo tienes.<br>Consíguelo en el banner de <b class="gold">' + GEN_NAMES[p.gen - 1] + '</b> o derrotándolo cuando salga shiny.'}</p>` : '';

    const box = $('dex-detail');
    box.innerHTML = own ? `
      <div class="dex-detail-layout">
        <div class="dex-detail-col dex-detail-col-id">
          <div class="dex-detail-hero${iv ? '' : ' dex-detail-hero--solo-spr'}">
            <div class="dex-detail-hero-top">
              <canvas id="dex-big" class="stage" width="220" height="190"></canvas>
              ${iv ? dexIvBarsHtml(iv) : ''}
            </div>
            ${shinySeg}
          </div>
          ${identityHead}
          ${viewShiny ? `<p class="shiny-bonus">${G.Icons.html('shiny', 14)} +15% a los atributos</p>` : ''}
          ${G.Mastery ? masteryLine(p) : ''}
          <div id="dex-stats-area">${statsHtml}</div>
          ${cmpBtn}
        </div>
        <div class="dex-detail-col dex-detail-col-build">
          ${skinRow(dex, own)}
          ${megaPanel(dex)}
          ${G.DexExtras ? G.DexExtras.monExtras(dex) : ''}
          ${movesBlock}
        </div>
      </div>
      ${pickFoot ? `<div class="dex-detail-foot">${pickFoot}</div>` : ''}
    ` : `
      <div class="dex-detail-layout dex-detail-layout--solo">
        <div class="dex-detail-col dex-detail-col-id">
          <div class="dex-detail-hero dex-detail-hero--solo-spr">
            <div class="dex-detail-hero-top">
              <canvas id="dex-big" class="stage" width="220" height="190"></canvas>
            </div>
          </div>
          ${identityHead}
          ${lockedMsg}
        </div>
      </div>
    `;
    $('dex-big').style.setProperty('--stage-c', !own ? '#5b83d6' : viewShiny ? '#9ae6ff' : G.U.TYPE_COLOR[p.types[0]]);
    $('dex-big').classList.toggle('shiny', own && viewShiny);
    const skinOn = own && G.Skins ? G.Skins.selected(dex) : '';
    const ivHero = own && G.IVs && G.IVs.isPerfect(G.IVs.of(dex));
    G.UI.sprite($('dex-big'), dex, { lively: own, spin: own, silhouette: !own, scale: 3, hero: true, shiny: own && viewShiny, skin: skinOn, ivPerfect: ivHero });
    if (own) mountEvoTimeline(box);
    if (own && G.Traits) G.Traits.mountSlot($('dex-traits'), dex);
    box.querySelectorAll('#dex-shiny button').forEach(b => {
      b.onclick = () => {
        const next = b.dataset.v === '1';
        if (next === viewShiny) return;
        viewShiny = next;
        // Igual que en el menú: si ya es tu compañero, Normal / Shiny se guarda al momento.
        if (isPartner) {
          s.partnerShiny = next;
          G.DB.commit();
          G.Audio.sfx('confirm');
          renderGrid(true);
        }
        showDetail(dex);
      };
    });
    const skinOpen = $('dex-skin-open');
    if (skinOpen) skinOpen.onclick = () => { G.Audio.sfx('select'); openSkinPicker(dex, viewShiny); };
    const fav = $('dex-fav');
    if (fav) fav.onclick = () => { G.DB.setFav(dex, !G.DB.isFav(dex)); renderGrid(true); showDetail(dex); };
    const pick = $('dex-pick');
    if (pick) pick.onclick = () => {
      s.partner = dex;
      s.partnerShiny = hasSh && viewShiny;
      G.DB.commit();
      G.UI.toast(p.name + (s.partnerShiny ? ' shiny' : '') + ' es ahora tu compañero');
      renderGrid(true); showDetail(dex);
    };
    const cmpToggle = $('dex-cmp-toggle');
    if (cmpToggle) cmpToggle.onclick = () => { dexStatCmp = !dexStatCmp; showDetail(dex); };
    if (own && G.DexExtras) G.DexExtras.wireExtras(dex, box);
    const uneq = box.querySelector('[data-mega-uneq]');
    if (uneq) uneq.onclick = () => {
      G.Mega.unequip(+uneq.dataset.megaUneq);
      G.DB.commit(true);
      showDetail(dex);
    };
    const eqBtn = box.querySelector('[data-mega-eq]');
    if (eqBtn) eqBtn.onclick = () => {
      const sel = $('dex-mega-sel');
      if (!sel) return;
      const [d, t] = sel.value.split(':');
      const r = G.Mega.equip(+eqBtn.dataset.megaEq, +d, t);
      if (!r.ok) {
        if (r.error) G.UI.toast(G.T(r.error));
        return;
      }
      G.DB.commit(true);
      showDetail(dex);
    };
  }

  // ---------------- mejoras ----------------

  let upgDex = null, upgTab = 'poke', startOpen = false, start2Open = false;
  /** Modo redistribución: { dex, draft: { id -> nivel } } */
  let upgRespec = null;

  function inRespecEdit() { return upgRespec && upgRespec.dex === upgDex; }

  function savedLevelsOf(dex) {
    return G.DB.upgradesOf(dex || upgDex);
  }

  function copyLevels(levels) {
    const o = {};
    for (const u of G.Upgrades.LIST) {
      const v = Math.floor(+levels[u.id] || 0);
      if (v > 0) o[u.id] = v;
    }
    return o;
  }

  function levelsDiffer(a, b) {
    for (const u of G.Upgrades.LIST) {
      const x = Math.floor(+a[u.id] || 0), y = Math.floor(+b[u.id] || 0);
      if (x !== y) return true;
    }
    return false;
  }

  /** { ppBack, coinBack } de pasar de lo guardado al borrador (ver G.Upgrades.respecRefund). */
  function respecRefundFromDraft(dex, draft) {
    return G.Upgrades.respecRefund(savedLevelsOf(dex), draft);
  }
  /** HTML corto de un importe en Poképuntos y/o Pokémonedas (omite la parte que sea 0). */
  function payHtml(pp, coins, sign = '') {
    const parts = [];
    if (pp > 0) parts.push(`${sign}${pp} <small>PP</small>`);
    if (coins > 0 || !parts.length) parts.push(`${sign}${coins} <span class="coin"></span>`);
    return parts.join(' ');
  }

  function hasRespecPending() {
    if (!upgRespec || upgRespec.dex !== upgDex) return false;
    return levelsDiffer(upgRespec.draft, savedLevelsOf(upgDex));
  }

  function tryDiscardRespec() {
    if (!inRespecEdit()) return true;
    if (!hasRespecPending()) {
      upgRespec = null;
      return true;
    }
    const msg = G.I18n
      ? G.I18n.t('Tienes cambios sin aplicar. ¿Descartarlos?')
      : 'Tienes cambios sin aplicar. ¿Descartarlos?';
    if (!confirm(msg)) return false;
    upgRespec = null;
    startOpen = false;
    return true;
  }

  function enterRespecEdit() {
    const levels = savedLevelsOf(upgDex);
    if (!G.Upgrades.spent(levels)) return;
    upgRespec = { dex: upgDex, draft: copyLevels(levels) };
    startOpen = false;
    G.Audio.sfx('select');
    renderUpgrades();
  }

  function cancelRespecEdit() {
    if (!inRespecEdit()) return;
    if (!tryDiscardRespec()) return;
    G.Audio.sfx('select');
    renderUpgrades();
  }

  function quitarTodoDraft() {
    if (!inRespecEdit()) return;
    upgRespec.draft = {};
    G.Audio.sfx('select');
    renderUpgrades();
  }

  function respecDraftMinus(u) {
    if (!inRespecEdit()) return;
    const draft = upgRespec.draft;
    const lvl = Math.floor(+draft[u.id] || 0);
    if (lvl <= 0) return;
    const next = lvl - 1;
    if (next <= 0) delete draft[u.id];
    else draft[u.id] = next;
    if (u.id === 'start' && next <= 0) startOpen = false;
    G.Audio.sfx('click');
    renderUpgrades();
  }

  async function applyRespecEdit() {
    if (!inRespecEdit()) return;
    const dex = upgRespec.dex;
    const draft = upgRespec.draft;
    const saved = savedLevelsOf(dex);
    if (!levelsDiffer(draft, saved)) {
      upgRespec = null;
      renderUpgrades();
      return;
    }
    const back = respecRefundFromDraft(dex, draft);
    const mon = G.DEX_BY[dex];
    const s = G.DB.save;
    const levels = savedLevelsOf(dex);
    const ppNow = G.Upgrades.ppUsed(levels);
    for (const u of G.Upgrades.LIST) {
      const v = Math.floor(+draft[u.id] || 0);
      if (v <= 0) delete levels[u.id];
      else levels[u.id] = v;
    }
    if (!(Math.floor(+draft.start || 0) > 0) && s.pban) delete s.pban[dex];
    s.coins += back.coinBack;
    const ppLeftUsed = Math.max(0, ppNow - back.ppBack);
    if (ppLeftUsed > 0) levels._pp = ppLeftUsed; else delete levels._pp;
    s.pupgGen = s.pupgGen || {};
    s.pupgGen[dex] = (s.pupgGen[dex] | 0) + 1;
    G.DB.commit(true);
    G.Audio.sfx('buy');
    G.UI.refreshCoins();
    G.UI.toast(mon.name + ': redistribución aplicada');
    upgRespec = null;
    startOpen = false;
    if (G.DB.mode === 'cloud' && !G.DB.guest) {
      const r = await G.DB.saveNow();
      if (r && r.why === 'offline') {
        G.UI.toast('Sin conexión: los cambios se subirán al volver');
      } else if (r && r.why === 'wait' && r.secs) {
        G.UI.toast('Sincronizando en unos ' + r.secs + ' s…');
      }
    }
    renderUpgrades();
  }

  function levelsForRender() {
    if (inRespecEdit()) return upgRespec.draft;
    return savedLevelsOf(upgDex);
  }

  function leaveUpgrades() {
    if (!tryDiscardRespec()) return;
    open();
  }

  function openUpgrades() {
    G.UI.show('scr-upgrades');
    const s = G.DB.save;
    if (!upgDex || !s.owned[upgDex] || (G.Evo && !G.Evo.isRoot(upgDex))) upgDex = s.partner;
    const backBtn = document.querySelector('#scr-upgrades [data-back]');
    if (backBtn) backBtn.onclick = () => leaveUpgrades();
    document.querySelectorAll('#upg-tabs [data-upg]').forEach(b => {
      b.classList.toggle('on', b.dataset.upg === upgTab);
      b.onclick = () => {
        if (b.dataset.upg === upgTab) return;
        if (b.dataset.upg === 'trainer' && !tryDiscardRespec()) return;
        upgTab = b.dataset.upg;
        G.Audio.sfx('select');
        openUpgrades();
      };
    });
    $('upg-poke-head').classList.toggle('hidden', upgTab !== 'poke');
    $('upg-trainer-note').classList.toggle('hidden', upgTab !== 'trainer');
    if (upgTab === 'trainer') { renderTrainer(); return; }
    $('upg-mon').onchange = () => {
      const next = +$('upg-mon').value;
      if (next === upgDex) return;
      if (!tryDiscardRespec()) {
        $('upg-mon').value = upgDex;
        return;
      }
      upgDex = next;
      G.Audio.sfx('select');
      renderUpgrades();
    };
    renderUpgrades();
  }

  const RESPEC_MINUS = '<span class="upg-respec-minus" aria-hidden="true">−</span>';

  function respecRowBtnHtml(titleEs) {
    const title = titleEs.replace(/"/g, '&quot;');
    return `<button type="button" class="btn small upg-respec-btn danger" data-respec-one data-sfx="none" title="${title}">${RESPEC_MINUS}</button>`;
  }

  function updateRespecChrome(spent) {
    const scr = $('scr-upgrades');
    const editing = inRespecEdit();
    if (scr) scr.classList.toggle('in-respec-edit', editing);
    const enterBtn = $('upg-respec');
    const bar = $('upg-respec-bar');
    if (enterBtn) {
      enterBtn.classList.toggle('hidden', editing);
      if (!editing) {
        const can = spent > 0;
        enterBtn.classList.toggle('danger', can);
        enterBtn.disabled = !can;
        enterBtn.title = can ? 'Redistribuir mejoras (modo edición, 50 % de reembolso)' : 'Redistribuir';
        enterBtn.textContent = 'Redistribuir';
        enterBtn.onclick = () => enterRespecEdit();
      }
    }
    if (bar) {
      bar.classList.toggle('hidden', !editing);
      if (editing) {
        const back = respecRefundFromDraft(upgDex, upgRespec.draft);
        const note = $('upg-respec-note');
        if (note) note.innerHTML = 'Modo redistribución · Reembolso: ' + payHtml(back.ppBack, back.coinBack, '+');
        const clearBtn = $('upg-respec-clear');
        const cancelBtn = $('upg-respec-cancel');
        const applyBtn = $('upg-respec-apply');
        if (clearBtn) clearBtn.onclick = () => quitarTodoDraft();
        if (cancelBtn) cancelBtn.onclick = () => cancelRespecEdit();
        if (applyBtn) {
          applyBtn.disabled = !hasRespecPending();
          applyBtn.onclick = () => { applyRespecEdit(); };
        }
      }
    }
  }

  function fillUpgMon() {
    const s = G.DB.save;
    const sel = $('upg-mon');
    const lv = d => G.Upgrades.spent(s.pupg[d] || {});
    const mons = Object.keys(s.owned).map(Number).filter(d => G.DEX_BY[d] && (!G.Evo || G.Evo.isRoot(d)))
      .sort((a, b) => (b === s.partner) - (a === s.partner) || lv(b) - lv(a) || a - b);
    sel.innerHTML = mons.map(d => `<option value="${d}">${G.DEX_BY[d].name}${d === s.partner ? ' (compañero)' : ''} · ${lv(d)}/${G.Upgrades.capOf(d)}</option>`).join('');
    sel.value = upgDex;
    sel.disabled = inRespecEdit();
  }

  function renderTrainer() {
    const s = G.DB.save;
    const levels = G.DB.trainerOf();
    const box = $('upg-list');
    box.innerHTML = '';
    for (const u of G.Trainer.LIST) {
      const lvl = levels[u.id] || 0;
      const maxed = lvl >= u.max;
      const cost = maxed ? 0 : G.Trainer.cost(u.id, lvl);
      const el = document.createElement('div');
      el.className = 'panel upg-item';
      el.innerHTML = `
        <div class="ic">${G.Icons.html(u.icon, 32)}</div>
        <div class="upg-copy">
          <b>${G.T(u.name)}</b>
          <span class="upg-unit">${G.T(u.unit)}</span>
          <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
        </div>
        <div class="upg-btns">
          <button class="btn small ${maxed ? '' : 'gold'}" data-buy data-sfx="none" ${maxed || s.coins < cost ? 'disabled' : ''}>
          ${maxed ? 'Máx.' : `<span class="coin"></span> ${cost}`}</button></div>`;
      el.querySelector('[data-buy]').onclick = () => {
        const sv = G.DB.save, lv = G.DB.trainerOf(), now = lv[u.id] || 0;
        if (now >= u.max) { renderTrainer(); return; }
        const price = G.Trainer.cost(u.id, now);
        if (sv.coins < price) { renderTrainer(); return; }
        sv.coins -= price;
        lv[u.id] = now + 1;
        G.DB.commit(true);
        G.Audio.sfx('buy');
        G.UI.refreshCoins();
        G.UI.toast(G.T('Entrenador') + ' · ' + G.T(u.name) + ': nivel ' + (now + 1));
        renderTrainer();
      };
      box.appendChild(el);
    }
  }

  function renderUpgrades() {
    const s = G.DB.save;
    const levels = levelsForRender();
    const mon = G.DEX_BY[upgDex];
    const shiny = upgDex === s.partner && !!s.partnerShiny && G.DB.ownsShiny(upgDex);
    const skin = (G.Skins && G.Skins.selected(upgDex)) || '';
    const ivPerfect = G.IVs && G.IVs.isPerfect(G.IVs.of(upgDex));
    G.UI.sprite($('upg-stage'), upgDex, { lively: true, scale: 2, hero: true, shiny, skin, ivPerfect });
    $('upg-stage').style.setProperty('--stage-c', shiny ? '#9ae6ff' : G.U.TYPE_COLOR[mon.types[0]]);
    const spent = G.Upgrades.spent(levels);
    const cap = G.Upgrades.capOf(upgDex);
    const capped = spent >= cap;
    const editing = inRespecEdit();
    const pts = $('upg-points');
    if (pts) {
      pts.textContent = editing && hasRespecPending()
        ? 'Puntos: ' + spent + ' / ' + cap + ' (borrador)'
        : 'Puntos: ' + spent + ' / ' + cap;
    }
    const ppEl = $('upg-pp');
    if (ppEl) {
      const pool = G.Upgrades.ppPool();
      ppEl.classList.toggle('hidden', pool <= 0);
      if (pool > 0) {
        const bagNow = savedLevelsOf(upgDex);
        ppEl.innerHTML = `${G.T('Poképuntos')}: ${G.Icons.html('ppoint', 14)} ${G.Upgrades.ppLeft(bagNow)} / ${pool} <small>(${G.T('se gastan antes que las Pokémonedas')})</small>`;
      }
    }
    const hint = $('upg-cap-hint');
    if (hint) {
      hint.textContent = cap >= 100 ? 'Tope máximo (venciste Difícil).'
        : cap >= 85 ? 'Vence Difícil para subir el tope a 100.'
        : cap >= 70 ? 'Vence Normal para subir el tope a 85.'
        : 'Vence Fácil para subir el tope a 70.';
    }
    fillUpgMon();
    updateRespecChrome(spent);
    const box = $('upg-list');
    box.innerHTML = '';
    for (const u of G.Upgrades.LIST) {
      const lvl = levels[u.id] || 0;
      const maxed = lvl >= u.max;
      const locked = !maxed && u.needs && !levels[u.needs];
      const pick2 = u.id === 'start2' && lvl > 0 ? G.startMove2Of(upgDex) : null;
      const cost = maxed || capped || locked ? 0 : G.Upgrades.cost(u.id, lvl);
      const split = G.Upgrades.splitCost(savedLevelsOf(upgDex), cost);
      let minusBack = { ppBack: 0, coinBack: 0 };
      if (editing && lvl > 0) {
        // Lo que se gana quitando ESTE nivel más (sobre el borrador actual).
        const bag = savedLevelsOf(upgDex);
        const a = G.Upgrades.respecRefund(bag, levels), b = G.Upgrades.respecRefund(bag, Object.assign({}, levels, { [u.id]: lvl - 1 }));
        minusBack = { ppBack: b.ppBack - a.ppBack, coinBack: b.coinBack - a.coinBack };
      }
      const el = document.createElement('div');
      el.className = 'panel upg-item';
      el.innerHTML = `
        <div class="ic">${G.Icons.html(u.icon, 32)}</div>
        <div class="upg-copy">
          <b>${u.name}</b>
          <span class="upg-unit">${u.unit}</span>
          ${u.affects && G.Moves ? G.Moves.tagChipsHtml(u.affects) : ''}
          <div class="pips-row">
            <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>
          </div>
        </div>
        <div class="upg-btns">
          ${editing && lvl > 0 ? respecRowBtnHtml(`Quitar 1 nivel de ${u.name} · +${minusBack.ppBack} PP · +${minusBack.coinBack} (50 %)`): ''}
          <button class="btn small ${maxed || capped || locked ? '' : 'gold'}" data-buy data-sfx="none" ${editing || maxed || capped || locked || s.coins < split.coins ? 'disabled' : ''}>
          ${maxed ? 'Máx.' : capped ? 'Tope' : locked ? G.T('Necesita Repertorio') : payHtml(split.pp, split.coins)}</button>
          ${!editing && u.id === 'start' && lvl > 0 ? `<button class="btn small" data-start>Elegir: ${G.Moves.BY_ID[G.startMoveOf(upgDex)].name}</button>` : ''}
          ${!editing && u.id === 'start2' && lvl > 0 ? `<button class="btn small" data-start2>Elegir: ${pick2 ? G.Moves.BY_ID[pick2].name : G.T('Al azar')}</button>` : ''}
        </div>`;
      el.querySelector('[data-buy]').onclick = () => {
        if (inRespecEdit()) return;
        const sv = G.DB.save, lv = G.DB.upgradesOf(upgDex), now = lv[u.id] || 0;
        if (now >= u.max || (u.needs && !lv[u.needs]) || G.Upgrades.spent(lv) >= G.Upgrades.capOf(upgDex)) { renderUpgrades(); return; }
        const price = G.Upgrades.cost(u.id, now);
        const pay = G.Upgrades.splitCost(lv, price);          // primero Poképuntos, luego Pokémonedas
        if (sv.coins < pay.coins) { renderUpgrades(); return; }
        sv.coins -= pay.coins;
        if (pay.pp > 0) lv._pp = G.Upgrades.ppUsed(lv) + pay.pp;
        lv[u.id] = now + 1;
        G.DB.commit(true);
        G.Audio.sfx('buy');
        G.UI.refreshCoins();
        G.UI.toast(`${mon.name} · ${u.name}: nivel ${now + 1}`);
        renderUpgrades();
      };
      const respecBtn = el.querySelector('[data-respec-one]');
      if (respecBtn) respecBtn.onclick = () => respecDraftMinus(u);
      if (!editing && u.id === 'start' && lvl > 0) el.querySelector('[data-start]').onclick = () => { startOpen = !startOpen; renderUpgrades(); };
      if (!editing && u.id === 'start2' && lvl > 0) el.querySelector('[data-start2]').onclick = () => { start2Open = !start2Open; renderUpgrades(); };
      box.appendChild(el);
      if (!editing && u.id === 'start' && lvl > 0 && startOpen) box.appendChild(startPicker());
      if (!editing && u.id === 'start2' && lvl > 0 && start2Open) box.appendChild(start2Picker());
    }
  }

  function start2Picker() {
    const s = G.DB.save, cur = G.startMove2Of(upgDex), first = G.startMoveOf(upgDex);
    const ids = G.startChoices(upgDex).filter(id => id !== first)
      .sort((a, b) => G.Moves.BY_ID[a].name.localeCompare(G.Moves.BY_ID[b].name, 'es'));
    const el = document.createElement('div');
    el.className = 'panel ban-picker';
    el.innerHTML = `<p class="sub" style="margin:0 0 8px">${G.T('Eliges el segundo ataque con el que empiezas (necesita Repertorio)')}</p>
      <div class="ban-moves"><button class="chip ${!cur ? 'on' : ''}" data-id="">${G.T('Al azar')}</button>${ids.map(id => `<button class="chip ${id === cur ? 'on' : ''}" data-id="${id}">${G.Icons.html('move:' + id, 16)} ${G.Moves.BY_ID[id].name}</button>`).join('')}</div>`;
    el.querySelectorAll('[data-id]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id;
        s.pstart2 = s.pstart2 || {};
        if (!id) delete s.pstart2[upgDex]; else s.pstart2[upgDex] = id;
        G.DB.commit();
        G.Audio.sfx('select');
        G.UI.toast(id ? G.DEX_BY[upgDex].name + ' · ' + G.Moves.BY_ID[id].name : G.T('El segundo ataque saldrá al azar'));
        renderUpgrades();
      };
    });
    return el;
  }

  function startPicker() {
    const s = G.DB.save, cur = G.startMoveOf(upgDex), base = G.baseStartOf(upgDex);
    const ids = G.startChoices(upgDex).sort((a, b) => G.Moves.BY_ID[a].name.localeCompare(G.Moves.BY_ID[b].name, 'es'));
    const el = document.createElement('div');
    el.className = 'panel ban-picker';
    el.innerHTML = `<p class="sub" style="margin:0 0 8px">Elige con qué ataque empieza. Lo puedes cambiar cuando quieras, gratis. El de serie sigue disponible aunque no sea de su tipo.</p>
      <div class="ban-moves">${ids.map(id => { const d = G.Moves.BY_ID[id];
        return `<button class="chip ${id === cur ? 'on' : ''}" data-id="${id}">${G.Icons.html('move:' + id, 16)} ${d.name}${id === base ? ' <small>(de serie)</small>' : ''}</button>`; }).join('')}</div>`;
    el.querySelectorAll('[data-id]').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.id;
        s.pstart = s.pstart || {};
        if (id === base) delete s.pstart[upgDex]; else s.pstart[upgDex] = id;
        G.DB.commit();
        G.Audio.sfx('select');
        G.UI.toast(G.DEX_BY[upgDex].name + ' empezará con ' + G.Moves.BY_ID[id].name);
        renderUpgrades();
      };
    });
    return el;
  }

  return { init, open, navigate, startRun, GEN_NAMES, refreshDetail: showDetail };
})();
