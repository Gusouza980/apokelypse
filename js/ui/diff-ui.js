/* ============ diff-ui.js — elegir dificultad y affixes de Endless ============ */
G.DiffUI = (() => {
  const $ = G.UI.$;

  function init() {
    $('diff-back').onclick = () => G.MenuUI.open();
    $('diff-start').onclick = start;
    $('diff-start').dataset.sfx = 'confirm';
  }

  function open() {
    G.Regions.pick(1);
    G.Tiers.pick(0);
    G.UI.show('scr-diff');
    render();
  }

  function start() {
    const id = G.Tiers.picked;
    if (!G.Tiers.isOpen(id)) { G.UI.toast('Gana la anterior para desbloquearla'); return; }
    G.Flow.play();
  }

  /** 1 = bueno para el jugador (verde), −1 = malo (rojo), 0 = neutro. */
  function perkLi(p) {
    const t = Array.isArray(p) ? p[0] : p;
    const v = Array.isArray(p) ? p[1] | 0 : 0;
    const cls = v > 0 ? 'perk-good' : v < 0 ? 'perk-bad' : '';
    return `<li${cls ? ` class="${cls}"` : ''}>${t}</li>`;
  }

  function fillRegions(box, onPick) {
    if (!box || !G.Regions) return;
    box.innerHTML = '';
    box.classList.toggle('dim', G.Tiers.picked === 3);
    const sel = G.Regions.picked;
    for (const r of G.Regions.LIST) {
      const locked = !G.Regions.isOpen(r.gen);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'diff-card' + (r.gen === sel ? ' on' : '') + (locked ? ' locked' : '');
      el.disabled = locked;
      const lockKey = locked && G.Regions.lockLabelKey ? G.Regions.lockLabelKey(r.gen) : 'Pronto';
      el.innerHTML = `<b>${r.name}</b><small>${locked ? G.Icons.html('lock', 14) + ' ' + (G.T ? G.T(lockKey) : lockKey) : (r.bossName || '')}</small>`;
      el.onclick = () => { G.Regions.pick(r.gen); if (onPick) onPick(); };
      box.appendChild(el);
    }
  }

  function render() {
    const box = $('diff-cards');
    box.innerHTML = '';
    const sel = G.Tiers.picked;
    const invasionOn = !!(G.Tiers.wantInvasion && G.Tiers.isDev && G.Tiers.isDev());
    const spriteLabOn = !!(G.Tiers.wantSpriteLab && G.Tiers.isDev && G.Tiers.isDev());
    const perfLabOn = !!(G.Tiers.wantPerfLab && G.Tiers.isDev && G.Tiers.isDev());
    const devModeOn = invasionOn || spriteLabOn || perfLabOn;
    fillRegions($('diff-regions'), render);
    for (const d of G.Tiers.LIST) {
      const locked = !G.Tiers.isOpen(d.id);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'diff-card' + (!devModeOn && d.id === sel ? ' on' : '') + (locked ? ' locked' : '');
      el.disabled = locked;
      const dur = d.label || (d.cap ? G.U.mmss(d.cap) : 'Sin límite');
      el.innerHTML = `<b>${d.name}</b><small>${locked ? G.Icons.html('lock', 14) + ' ' : ''}${dur}</small>`;
      el.onclick = () => { G.Tiers.setInvasion(false); G.Tiers.setSpriteLab(false); G.Tiers.setPerfLab(false); G.Tiers.pick(d.id); render(); };
      box.appendChild(el);
    }
    if (G.Tiers.isDev && G.Tiers.isDev()) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'diff-card' + (invasionOn ? ' on' : '');
      const blurb = G.T('Empiezas en el nivel 40. A los 10 s aparece un entrenador. No cuenta.');
      el.innerHTML = `<b>${G.T('Invasión')}</b><small>${blurb}</small>`;
      el.onclick = () => { G.Tiers.setInvasion(true); G.Tiers.setSpriteLab(false); G.Tiers.setPerfLab(false); render(); };
      box.appendChild(el);
      const lab = document.createElement('button');
      lab.type = 'button';
      lab.className = 'diff-card' + (spriteLabOn ? ' on' : '');
      const labBlurb = G.T('Juegas con el prototipo del laboratorio en el mapa que elijas. Nivel 35 con cartas. No cuenta.');
      lab.innerHTML = `<b>${G.T('Laboratorio sprite')}</b><small>${labBlurb}</small>`;
      lab.onclick = () => { G.Tiers.setSpriteLab(true); G.Tiers.setInvasion(false); G.Tiers.setPerfLab(false); render(); };
      box.appendChild(lab);
      const perf = document.createElement('button');
      perf.type = 'button';
      perf.className = 'diff-card' + (perfLabOn ? ' on' : '');
      perf.innerHTML = `<b>${G.T('Laboratorio de rendimiento')}</b><small>${G.T('Panel con botones para generar hordas, ser invulnerable y medir los fotogramas. No cuenta.')}</small>`;
      perf.onclick = () => { G.Tiers.setPerfLab(true); G.Tiers.setInvasion(false); G.Tiers.setSpriteLab(false); render(); };
      box.appendChild(perf);
    }
    const d = G.Tiers.LIST[sel];
    $('diff-detail').innerHTML = invasionOn
      ? `<p>${G.T('Empiezas en el nivel 40. A los 10 s aparece un entrenador. No cuenta.')}</p>`
      : perfLabOn
        ? `<p>${G.T('Panel con botones para generar hordas, ser invulnerable y medir los fotogramas. No cuenta.')}</p>`
      : spriteLabOn
        ? `<p>${G.T('Juegas con el prototipo del laboratorio en el mapa que elijas. Nivel 35 con cartas. No cuenta.')}</p>`
        : (d ? `<p>${d.blurb}</p><ul>${d.perks.map(perkLi).join('')}</ul>` : '');
    fillHyper($('diff-hyper'));
    fillUltra($('diff-ultra'));
    fillSprint($('diff-sprint'));
    if (devModeOn) {
      const hyp = $('diff-hyper');
      if (hyp) hyp.classList.add('hidden');
      const ult = $('diff-ultra');
      if (ult) ult.classList.add('hidden');
      const sp = $('diff-sprint');
      if (sp) sp.classList.add('hidden');
    }
    const heat = $('diff-heat');
    heat.classList.toggle('hidden', sel !== 3 || devModeOn);
    if (sel === 3 && !devModeOn) fillHeat($('diff-heat-list'), $('diff-reward'));
    $('diff-start').disabled = !devModeOn && !G.Tiers.isOpen(sel);
  }

  function fillHyper(el) {
    if (!el) return;
    const ok = G.Tiers.canHyper(G.Tiers.picked);
    el.classList.toggle('hidden', !ok);
    if (!ok) { G.Tiers.setHyper(false); el.innerHTML = ''; return; }
    const on = G.Tiers.wantHyper;
    el.innerHTML = `<div class="set-row"><div class="grow"><b translate="no">Hyper</b><small>El reloj va al doble. Salen más Pokémon y el tope es mayor. No cuenta para el ranking.</small></div>
      <button type="button" class="btn small switch ${on ? 'gold' : ''}">${on ? 'Sí' : 'No'}</button></div>`;
    el.querySelector('button').onclick = () => {
      G.Tiers.setHyper(!G.Tiers.wantHyper);
      fillHyper(el);
      const ult = el.parentElement && el.parentElement.querySelector('#diff-ultra, .diff-ultra');
      if (ult && ult !== el) fillUltra(ult);
    };
  }

  function fillUltra(el) {
    if (!el) return;
    const ok = G.Tiers.canHyper(G.Tiers.picked);
    el.classList.toggle('hidden', !ok);
    if (!ok) { G.Tiers.setUltra(false); el.innerHTML = ''; return; }
    const on = G.Tiers.wantUltra;
    el.innerHTML = `<div class="set-row"><div class="grow"><b translate="no">Ultra</b><small>El reloj va al triple. Salen más Pokémon y el tope es mayor, como en Hyper. Salvajes y jefes se mueven un 70 % más rápido, atacan el doble de rápido y con un 50 % más de área. Los avisos en el suelo salen el doble de rápido. No cuenta para el ranking.</small></div>
      <button type="button" class="btn small switch ${on ? 'gold' : ''}">${on ? 'Sí' : 'No'}</button></div>`;
    el.querySelector('button').onclick = () => {
      G.Tiers.setUltra(!G.Tiers.wantUltra);
      fillUltra(el);
      const hyp = el.parentElement && el.parentElement.querySelector('#diff-hyper, .diff-hyper:not(.diff-ultra)');
      if (hyp && hyp !== el) fillHyper(hyp);
    };
  }

  function fillSprint(el) {
    if (!el) return;
    const ok = !!(G.Tiers.isDev && G.Tiers.isDev());
    el.classList.toggle('hidden', !ok);
    if (!ok) { G.Tiers.setSprint(false); el.innerHTML = ''; return; }
    const on = G.Tiers.wantSprint;
    el.innerHTML = `<div class="set-row"><div class="grow"><b translate="no">Sprint</b><small>El jefe sale al minuto 1. Sólo para pruebas. No cuenta para el ranking.</small></div>
      <button type="button" class="btn small switch ${on ? 'gold' : ''}">${on ? 'Sí' : 'No'}</button></div>`;
    el.querySelector('button').onclick = () => { G.Tiers.setSprint(!G.Tiers.wantSprint); fillSprint(el); };
  }

  function fillHeat(list, rewardEl, onChange) {
    list.innerHTML = '';
    const h = G.Tiers.heatOf();
    for (const a of G.Tiers.HEAT) {
      const lv = h[a.id] | 0;
      const row = document.createElement('div');
      row.className = 'heat-row';
      row.innerHTML = `${G.Icons.html(a.icon, 20)}<div class="heat-txt"><b>${a.name} · ${lv}/${G.Tiers.MAX}</b><small>${a.desc}</small></div>
        <button type="button" class="btn small ghost heat-pm" data-d="-1" ${lv <= 0 ? 'disabled' : ''}>−</button>
        <button type="button" class="btn small ghost heat-pm" data-d="1" ${lv >= G.Tiers.MAX ? 'disabled' : ''}>+</button>`;
      row.querySelectorAll('.heat-pm').forEach(b => {
        b.onclick = () => {
          G.Tiers.setHeat(a.id, lv + (+b.dataset.d));
          fillHeat(list, rewardEl, onChange);
          if (onChange) onChange();
        };
      });
      list.appendChild(row);
    }
    paintReward(rewardEl);
  }

  function paintReward(el) {
    if (!el) return;
    const r = G.Tiers.reward();
    el.innerHTML = r.n
      ? `<b>Recompensa de esta run: +${r.ticketPct}% tickets · +${r.goldPct}% Pokémonedas</b>`
      : `<b>Recompensa de esta run: sin bonus</b><small>Sube affixes para ganar más tickets y Pokémonedas.</small>`;
  }

  /** Bloque de dificultad en la sala (sólo cooperativo, no PvP). */
  function fillLobby(el, host) {
    if (!el) return;
    el.innerHTML = '';
    if (!host) {
      el.innerHTML = '<p class="note">El anfitrión elige la dificultad al empezar.</p>';
      return;
    }
    const wrap = document.createElement('div');
    wrap.innerHTML = '<h3>Dificultad</h3>';
    const regions = document.createElement('div');
    regions.className = 'diff-cards region-cards lobby';
    wrap.appendChild(regions);
    const cards = document.createElement('div');
    cards.className = 'diff-cards lobby';
    wrap.appendChild(cards);
    const hyperBox = document.createElement('div');
    hyperBox.className = 'diff-hyper hidden';
    wrap.appendChild(hyperBox);
    const ultraBox = document.createElement('div');
    ultraBox.className = 'diff-hyper diff-ultra hidden';
    wrap.appendChild(ultraBox);
    const heatBox = document.createElement('div');
    heatBox.className = 'diff-heat' + (G.Tiers.picked === 3 ? '' : ' hidden');
    heatBox.innerHTML = '<div class="heat-list"></div><div class="heat-reward"></div>';
    wrap.appendChild(heatBox);
    el.appendChild(wrap);

    const paint = () => {
      fillRegions(regions, paint);
      cards.innerHTML = '';
      for (const d of G.Tiers.LIST) {
        const locked = !G.Tiers.isOpen(d.id);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'diff-card' + (d.id === G.Tiers.picked ? ' on' : '') + (locked ? ' locked' : '');
        b.disabled = locked;
        b.innerHTML = `<b>${d.name}</b><small>${locked ? G.Icons.html('lock', 14) + ' ' : ''}${d.label || (d.cap ? G.U.mmss(d.cap) : 'Sin límite')}</small>`;
        b.onclick = () => { G.Tiers.pick(d.id); paint(); };
        cards.appendChild(b);
      }
      fillHyper(hyperBox);
      fillUltra(ultraBox);
      heatBox.classList.toggle('hidden', G.Tiers.picked !== 3);
      if (G.Tiers.picked === 3) fillHeat(heatBox.querySelector('.heat-list'), heatBox.querySelector('.heat-reward'));
    };
    paint();
  }

  return { init, open, fillLobby };
})();
