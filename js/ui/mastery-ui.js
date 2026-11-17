/* ============ mastery-ui.js — pantalla de maestría por tipo ============ */
G.MasteryUI = (() => {
  const $ = G.UI.$;
  let sel = '';

  function init() {}

  function open(type) {
    if (type) sel = type;
    if (!sel) sel = G.Mastery.types()[0];
    G.UI.show('scr-mastery');
    render();
  }

  function render() {
    const M = G.Mastery;
    const types = M.types();
    if (!types.includes(sel)) sel = types[0];
    const tot = M.totalLevels(), cap = types.length * M.MAX;
    $('ms-total').textContent = tot + ' / ' + cap;
    $('ms-medals').innerHTML = G.Icons.html('medal3', 16) + ' ' +
      (M.medalCount() === 1 ? '1 medalla' : M.medalCount() + ' medallas');

    const grid = $('ms-grid');
    grid.innerHTML = '';
    for (const t of types) {
      const lv = M.level(t);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-orb' + (t === sel ? ' on' : '') + (lv >= M.MAX ? ' max' : '');
      b.style.setProperty('--c', G.U.TYPE_COLOR[t]);
      b.style.setProperty('--p', Math.round(lv / M.MAX * 100));
      b.innerHTML = `<span class="ms-ring"></span>
        <span class="ms-face">${G.Icons.html('type:' + t, 28)}<b>${lv}</b></span>
        <small>${G.U.TYPE_NAME[t]}</small>`;
      b.onclick = () => { sel = t; G.Audio.sfx('select'); render(); };
      grid.appendChild(b);
    }

    $('ms-wrap').classList.toggle('show-detail', true);
    paintDetail();
  }

  function paintDetail() {
    const M = G.Mastery, t = sel, lv = M.level(t);
    const mods = M.modsOf(t);
    const box = $('ms-detail');
    const next = lv >= M.MAX ? null : lv + 1;
    const col = G.U.TYPE_COLOR[t];
    const slotsNow = mods.slots;
    const nextSlot = lv < 10 ? 10 : lv < 20 ? 20 : lv < 30 ? 30 : 0;

    let nextBar = '';
    if (next) {
      const nextLabel = G.T(M.perkLabel(next));
      nextBar = `<div class="ms-next"><span>Siguiente · Nv. ${next}</span><b>${nextLabel}</b></div>`;
    } else {
      nextBar = '<div class="ms-next max">Máximo alcanzado</div>';
    }

    let over = '';
    if (lv < M.MAX && M.canOverflow(t)) {
      const bar = M.overProgress(t);
      const pct = bar.need ? Math.min(100, Math.round(bar.cur / bar.need * 100)) : 0;
      over = `<p class="sub">Barra extra: ${bar.cur.toLocaleString('es')} / ${bar.need.toLocaleString('es')} derrotados para +1 nivel
        <span class="ms-mini"><i style="width:${pct}%"></i></span></p>`;
    }

    const perks = [];
    for (let i = 1; i <= M.MAX; i++) {
      const got = i <= lv, cur = i === next;
      const slot = M.perkAt(i) && M.perkAt(i).slot;
      perks.push(`<li class="${got ? 'got' : cur ? 'next' : 'lock'}">
        <em>${i}</em><span>${slot ? G.Icons.html('medal3', 14) + ' ' : ''}${G.T(M.perkLabel(i))}</span></li>`);
    }

    const { prim, sec } = M.roster(t);
    const cell = p => {
      const rec = M.of(p.dex);
      const done = !!rec.done;
      const n = M.killsOf(p.dex);
      const need = M.medalNeed(p.dex);
      const pct = done ? 100 : Math.min(100, Math.round(n / need * 100));
      const mark = done ? G.Icons.html('medal3', 12) : `<span class="ms-mini"><i style="width:${pct}%"></i></span>`;
      return `<div class="ms-mon${done ? ' done' : ''}" data-dex="${p.dex}" title="${p.name}">
        <canvas width="56" height="48"></canvas>
        <b>${p.name}</b>${mark}</div>`;
    };

    box.innerHTML = `
      <div class="ms-head" style="--c:${col}">
        ${G.Icons.html('type:' + t, 36)}
        <div>
          <h3>${G.U.TYPE_NAME[t]} <span class="sub">Nv. ${lv} / ${M.MAX}</span></h3>
          <p class="sub">Huecos de Trait: <b class="gold">${slotsNow}</b>${nextSlot ? ' · siguiente en nv. ' + nextSlot : ''}</p>
        </div>
      </div>
      ${nextBar}
      ${over}
      <ul class="ms-perks">${perks.join('')}</ul>
      <h4>Tus Pokémon de tipo ${G.U.TYPE_NAME[t]}</h4>
      <div class="ms-roster">${prim.length ? prim.map(cell).join('') : '<p class="sub">Aún no tienes ninguno de este tipo como principal.</p>'}</div>
      ${sec.length ? `<h4 class="sub">Híbridos (tipo secundario)</h4><div class="ms-roster dim">${sec.map(cell).join('')}</div>` : ''}`;
    box.querySelectorAll('.ms-mon').forEach(el => {
      G.UI.sprite(el.querySelector('canvas'), +el.dataset.dex, { scale: 1.4, shadow: true, lively: true, fit: true });
    });
  }

  return { init, open };
})();
