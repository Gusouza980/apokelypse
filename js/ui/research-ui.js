/* ============ research-ui.js — pantalla de investigación por tipo ============ */
G.ResearchUI = (() => {
  const $ = G.UI.$;
  let sel = '';

  function init() {}

  function loc() { return (G.I18n && G.I18n.locale) ? G.I18n.locale() : 'es'; }

  function fmtMul(v) { return '×' + v.toFixed(2).replace('.', ','); }

  function open(type) {
    if (type) sel = type;
    if (!sel) sel = G.Research.types()[0];
    G.UI.show('scr-research');
    render();
  }

  function render() {
    const R = G.Research;
    const types = R.types();
    if (!types.includes(sel)) sel = types[0];
    const tot = R.totalLevels(), cap = types.length * R.MAX;
    $('rs-total').textContent = tot + ' / ' + cap;
    $('rs-line').textContent = G.T('La investigación es del entrenador: vale con cualquier Pokémon. Sube al derrotar salvajes de ese tipo.');

    const grid = $('rs-grid');
    grid.innerHTML = '';
    for (const t of types) {
      const p = R.progress(t);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-orb' + (t === sel ? ' on' : '') + (p.lv >= R.MAX ? ' max' : '');
      b.style.setProperty('--c', G.U.TYPE_COLOR[t]);
      b.style.setProperty('--p', Math.round(p.kills / R.NEED[R.MAX - 1] * 100));
      b.innerHTML = `<span class="ms-ring"></span>
        <span class="ms-face">${G.Icons.html('type:' + t, 28)}<b>${p.lv}</b></span>
        <small>${G.U.TYPE_NAME[t]}</small>`;
      b.onclick = () => { sel = t; G.Audio.sfx('select'); render(); };
      grid.appendChild(b);
    }

    paintDetail();
  }

  function paintDetail() {
    const R = G.Research, t = sel, p = R.progress(t);
    const box = $('rs-detail');
    const col = G.U.TYPE_COLOR[t];
    const se = 1.6 + R.STEP * p.lv, nve = 0.6 + R.STEP * p.lv, imm = 0.3 + R.STEP * p.lv, neu = 1 + R.STEP * p.lv;

    let nextBar = '';
    if (p.next != null) {
      const pct = Math.min(100, Math.round(p.barKills / p.barNeed * 100));
      nextBar = `<div class="ms-next"><span>Siguiente · Nv. ${p.lv + 1}</span>
        <b>${p.kills.toLocaleString(loc())} / ${p.next.toLocaleString(loc())} derrotados</b>
        <span class="ms-mini"><i style="width:${pct}%"></i></span></div>`;
    } else {
      nextBar = '<div class="ms-next max">Máximo alcanzado</div>';
    }

    const perks = [];
    for (let i = 1; i <= R.MAX; i++) {
      const got = i <= p.lv, cur = i === p.lv + 1;
      const label = G.I18n.f('Nv. {x} · ventaja ×{x} · desventaja ×{x} · inmunidad ×{x} · neutro ×{x}',
        i, fmtMul(1.6 + R.STEP * i).slice(1), fmtMul(0.6 + R.STEP * i).slice(1), fmtMul(0.3 + R.STEP * i).slice(1), fmtMul(1 + R.STEP * i).slice(1));
      perks.push(`<li class="${got ? 'got' : cur ? 'next' : 'lock'}"><em>${i}</em><span>${label}</span></li>`);
    }

    box.innerHTML = `
      <div class="ms-head" style="--c:${col}">
        ${G.Icons.html('type:' + t, 36)}
        <div>
          <h3>${G.U.TYPE_NAME[t]} <span class="sub">Nv. ${p.lv} / ${R.MAX}</span></h3>
        </div>
      </div>
      ${nextBar}
      <div class="rs-muls">
        <div class="rs-mul"><span>Muy eficaz</span><b>${fmtMul(1.6)} → ${fmtMul(se)}</b></div>
        <div class="rs-mul"><span>Poco eficaz</span><b>${fmtMul(0.6)} → ${fmtMul(nve)}</b></div>
        <div class="rs-mul"><span>Inmune</span><b>${fmtMul(0.3)} → ${fmtMul(imm)}</b></div>
        <div class="rs-mul"><span>Neutro</span><b>${fmtMul(1)} → ${fmtMul(neu)}</b></div>
      </div>
      <ul class="ms-perks">${perks.join('')}</ul>`;
  }

  return { init, open, render };
})();
