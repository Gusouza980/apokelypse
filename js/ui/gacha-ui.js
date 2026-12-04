/* ============ gacha-ui.js — banners por generación y animación de tirada ============
 * La lógica (probabilidades, pity, shiny, repetidos) está en systems/gacha.js.
 */
G.GachaUI = (() => {
  const $ = G.UI.$;
  let busy = false;
  let cur = '1';

  const HW_DECO =
    '<div class="hw-deco" aria-hidden="true">' +
      '<i class="hw-moon"></i>' +
      '<i class="hw-star s1"></i><i class="hw-star s2"></i><i class="hw-star s3"></i><i class="hw-star s4"></i>' +
      '<img class="hw-pump a" src="assets/ui/abobora.png" alt="">' +
      '<img class="hw-pump b" src="assets/ui/abobora.png" alt="">' +
    '</div>';
  // Navidad: pisca-pisca arriba, copos y un bastón de caramelo (css/season-natal.css).
  const XM_DECO =
    '<div class="xm-deco" aria-hidden="true">' +
      '<i class="xm-lights"></i>' +
      '<img class="xm-flake a" src="assets/ui/floco.png" alt="">' +
      '<img class="xm-flake b" src="assets/ui/floco.png" alt="">' +
      '<img class="xm-flake c" src="assets/ui/floco.png" alt="">' +
      '<img class="xm-cane" src="assets/ui/bastao-doce.png" alt="">' +
      '<i class="xm-snow"></i>' +
    '</div>';

  function init() {
    $('pull-1').onclick = () => pull(1);
    $('pull-10').onclick = () => pull(10, 't1');
    $('pull-10b').onclick = () => pull(10, 't10');
    $('pull-close').onclick = close;

    const banner = $('banner');
    if (banner && !banner.querySelector('.hw-deco')) banner.insertAdjacentHTML('afterbegin', HW_DECO);
    if (banner && !banner.querySelector('.xm-deco')) banner.insertAdjacentHTML('afterbegin', XM_DECO);

    const tabs = $('gacha-gens');
    G.Gacha.BANNERS.forEach(b => {
      const key = String(G.Gacha.bannerKey(b));
      const t = document.createElement('button');
      t.className = 'gen-tab' + (b.pool === 'ghost' ? ' gen-tab-hw' : b.pool === 'ice' ? ' gen-tab-xm' : '');
      t.dataset.gen = key;
      t.innerHTML = `<b>${b.name}</b><small>${b.gen ? 'Gen ' + b.gen : ''}</small>`;
      t.onclick = () => { cur = key; refresh(); };
      tabs.appendChild(t);
    });
  }

  function open() {
    G.UI.show('scr-gacha');
    refresh();
  }

  function refresh() {
    const s = G.DB.save;
    const banner = G.Gacha.bannerOf(cur);
    const key = String(G.Gacha.bannerKey(banner));
    const hw = banner.pool === 'ghost';
    const xm = banner.pool === 'ice';
    document.querySelectorAll('#gacha-gens .gen-tab').forEach(t => t.classList.toggle('on', t.dataset.gen === key));
    const screen = $('scr-gacha');
    if (screen) { screen.classList.toggle('gacha-hw', hw); screen.classList.toggle('gacha-xm', xm); }

    G.Gacha.BANNERS.forEach(b => {
      const id = G.Gacha.bannerKey(b);
      const list = G.Gacha.bannerList(id);
      const have = list.filter(p => s.owned[p.dex]).length;
      const tab = document.querySelector('#gacha-gens .gen-tab[data-gen="' + id + '"]');
      if (!tab) return;
      const small = tab.querySelector('small');
      if (small) small.textContent = have + '/' + list.length;
      tab.classList.toggle('done', list.length > 0 && have >= list.length);
    });

    const pool = G.Gacha.bannerList(key);
    const owned = pool.filter(p => s.owned[p.dex]).length;
    const shinyPool = pool.filter(p => G.Sprites.hasShiny(p.dex));
    const shinies = shinyPool.filter(p => s.shiny && s.shiny[p.dex]).length;
    const card = $('banner');
    card.classList.toggle('banner-hw', hw);
    card.classList.toggle('banner-xm', xm);
    if (hw || xm) card.style.background = '';
    else {
      const [c1, c2, c3] = banner.color;
      card.style.background =
        `radial-gradient(circle at 80% 30%, rgba(255,210,63,.3), transparent 45%),
         radial-gradient(circle at 15% 80%, rgba(196,123,255,.3), transparent 50%),
         linear-gradient(135deg, ${c1}, ${c2} 55%, ${c3})`;
    }
    $('banner-title').textContent = banner.title || (banner.name + ' Misterioso');
    $('banner-desc').textContent = hw
      ? G.I18n.f('En este banner sólo salen {x} formas iniciales de tipo Fantasma, como tipo principal o secundario. Los legendarios se capturan en las grietas. La probabilidad de shiny es un 15 % mayor ({x} por tirada).',
        pool.length, G.Gacha.shinyPctLabel(key))
      : xm
      ? G.I18n.f('En este banner sólo salen {x} formas iniciales de tipo Hielo, como tipo principal o secundario. Los legendarios se capturan en las grietas. La probabilidad de shiny es un 15 % mayor ({x} por tirada).',
        pool.length, G.Gacha.shinyPctLabel(key))
      : 'En este banner salen ' + pool.length + ' formas iniciales. Los legendarios se capturan en las grietas.';
    const have = owned >= pool.length
      ? 'Tienes ' + owned + ' de ' + pool.length + ' · Completo'
      : 'Tienes ' + owned + ' de ' + pool.length + ' · te faltan ' + (pool.length - owned);
    const shinyBit = shinyPool.length
      ? ' · ' + G.Icons.html('shiny', 12) + ' <span>' + shinies + ' de ' + shinyPool.length + ' shiny</span>'
      : '';
    $('gacha-owned').innerHTML = '<span>' + have + '</span>' + shinyBit;

    const feat = $('gacha-feat');
    feat.innerHTML = '';
    for (const dex of G.Gacha.featured(key)) {
      feat.appendChild(G.UI.spriteCanvas(dex, 170, 190, { lively: true, scale: 2, dir: 1 }));
    }

    const ballRows = G.Gacha.IV_BALL_WEIGHTS.map((w, i) => {
      const tier = i + 1;
      const ico = G.Icons.GACHA_IV_BALL[tier] || 'ball';
      return `<div><span>${G.Icons.html(ico, 12)} ${G.Gacha.IV_BALL_NAME[tier]}</span><span>${w}%</span></div>`;
    }).join('');
    const ivTable = [1, 2, 3, 4].map(ball => {
      const o = G.IVs.GACHA_OUTCOME[ball];
      const sub = ball === 1 ? G.T('Peor · Igual · Mejor') + ' — ' : '';
      return `<div class="gacha-iv-row"><span>${G.Icons.html(G.Icons.GACHA_IV_BALL[ball], 10)} ${sub}${G.Gacha.IV_BALL_NAME[ball]}</span>` +
        `<span>${o.worse}% · ${o.equal}% · ${o.better}%</span></div>`;
    }).join('');
    $('gacha-rates').innerHTML =
      '<h3>Probabilidades</h3>' +
      `<div><span>${G.T('Cada especie del banner')}</span><span>${G.Gacha.speciesOddsLabel(key)}</span></div>` +
      `<p class="note">${G.I18n.f('Las {x} formas iniciales de este banner salen con la misma probabilidad. Las estrellas marcan las Pokémonedas de un repetido, no la chance de salir.', pool.length)}</p>` +
      `<div><span>${G.Icons.html('shiny', 12)} Shiny</span><span>${G.Gacha.shinyPctLabel(key, s)}${G.PItems && G.PItems.gachaMult(s, key) > 1 ? ' ' + G.T('(×2 con Amuleto shiny)') : ''}</span></div>
       <h3 class="gacha-sub">${G.T('Bolas del tragaperras')}</h3>` + ballRows +
      `<p class="note">${G.T('Las bolas del tragaperras marcan la calidad de los IVs (no la rareza del Pokémon).')}<br>
       ${G.T('Cualquier Pokémon del banner puede salir con cualquier bola: la bola no decide qué especie toca.')}</p>
       <h3 class="gacha-sub">${G.T('IVs en repetidos (por suma total)')}</h3>` + ivTable +
      `<p class="note">${G.T('Con Master Ball y IVs mejores, un 40 % trae todos los IVs mejores stat a stat.')}</p>
       <p class="note">· ${G.T('Con una copia en la colección, cada bola tiene probabilidades de IVs peores, iguales o mejores (por suma total).')}<br>
       · Los repetidos dan Pokémonedas. Puedes quedarte con una copia si sus IVs son mejores.<br>
       · Los shiny no se repiten.<br>
       · Los tickets se consiguen jugando: algunos Pokémon los sueltan al caer, y
         los jefes y los legendarios de las grietas, a veces, tickets ×10.<br>
       · Salen las formas iniciales: evolucionan en la partida (nv. 15 y 40, o 20).</p>`;

    const t = s.tickets;
    $('cost-1').innerHTML = `${G.Icons.html('ticket', 18)} 1`;
    $('cost-10').innerHTML = `${G.Icons.html('ticket', 18)} 10`;
    $('cost-10b').innerHTML = `${G.Icons.html('ticket10', 18)} 1`;
    $('gacha-tickets').innerHTML = `Tienes ${G.Icons.html('ticket', 18)} <b>${t.t1}</b> tickets y ${G.Icons.html('ticket10', 18)} <b>${t.t10}</b> tickets ×10`;
    $('pull-1').disabled = !G.Gacha.costOf(s, 1);
    $('pull-10').disabled = !G.Gacha.costOf(s, 10, 't1');
    $('pull-10b').disabled = !G.Gacha.costOf(s, 10, 't10');
    G.UI.refreshCoins();
  }

  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function pull(n, use = 't1') {
    if (busy) return;
    const res = G.Gacha.pull(G.DB.save, n, cur, use);
    if (!res) { G.Audio.sfx('error'); G.UI.toast('No tienes tickets suficientes: consíguelos jugando'); return; }
    G.Progress.checkAch();
    G.DB.commit(true);
    busy = true;

    const best = Math.max(...res.map(r => r.rarity));
    const skipAnim = G.Settings.get('gachaAnim') === false;
    const fx = $('pull-fx'), slot = $('slot'), out = $('pull-results');
    out.innerHTML = '';
    $('pull-close').classList.add('hidden');
    fx.classList.remove('hidden');

    if (skipAnim) {
      slot.style.display = 'none';
    } else {
      slot.style.display = '';
      await G.Slots.play(slot, res);
      G.Audio.sfx('burst', { rarity: best });
      slot.style.display = 'none';
    }

    const cards = [];
    for (const r of res) {
      const c = makeCard(r);
      cards.push({ el: c, r });
      out.appendChild(c);
      if (!skipAnim) {
        G.Audio.sfx('reveal', { rarity: r.rarity });
        await wait(n === 10 ? 150 : 0);
      }
    }
    if (skipAnim) G.Audio.sfx('burst', { rarity: best });
    const paintCmp = () => cards.forEach(({ el, r }) => fillCmp(el, r));
    cards.forEach(({ el, r }) => {
      const btn = el.querySelector('.pcard-keep');
      if (!btn) return;
      btn.onclick = () => {
        G.IVs.set(r.dex, r.iv);
        G.DB.commit(true);
        cards.forEach(({ el: other, r: o }) => {
          if (o.dex !== r.dex || o.isNewMon) return;
          const b = other.querySelector('.pcard-keep');
          const on = o === r;
          other.classList.toggle('kept', on);
          if (b) { b.disabled = on; b.textContent = on ? 'Conservado' : 'Conservar'; }
        });
        paintCmp();
      };
    });
    $('pull-close').classList.remove('hidden');
    busy = false;
  }

  function makeCard(r) {
    const mon = G.DEX_BY[r.dex];
    const c = document.createElement('div');
    c.className = 'pcard r' + r.rarity + (r.shiny ? ' shiny' : '');
    c.style.setProperty('--rc', r.shiny ? '#9ae6ff' : G.Gacha.RARITY_COLOR[r.rarity]);
    c.innerHTML = `<div class="stars">${G.UI.stars(r.rarity, 24)}</div>`;
    const ivPerfect = G.IVs && G.IVs.isPerfect(r.iv);
    c.appendChild(G.UI.spriteCanvas(r.dex, 132, 120, { lively: r.rarity >= 4 || r.shiny, scale: 2, shiny: r.shiny, ivPerfect }));
    const tag = r.isNew
      ? `<span class="new">${r.shiny ? '¡SHINY NUEVO!' : '¡NUEVO!'}</span>`
      : `Repetido · <span class="coin"></span> +${r.refund}`;
    const keep = r.isNewMon ? '' : `<button type="button" class="btn small pcard-keep">Conservar</button>`;
    const trait = r.trait && G.Traits ? G.Traits.chipHtml(r.trait, r.traitDup) : '';
    const ballIco = r.ball && G.Icons.GACHA_IV_BALL[r.ball]
      ? `<span class="pcard-ball" title="${G.Gacha.IV_BALL_NAME[r.ball] || ''}">${G.Icons.html(G.Icons.GACHA_IV_BALL[r.ball], 14)}</span> ` : '';
    c.insertAdjacentHTML('beforeend',
      `<b>${ballIco}${r.shiny ? G.Icons.html('shiny', 12) + ' ' : ''}${mon.name}</b>
       ${trait}
       <div class="tag">${tag}</div>
       <div class="pcard-iv"></div>
       ${keep}`);
    if (trait) G.Traits.bindChip(c);
    fillCmp(c, r);
    return c;
  }

  function ivArrow(a, b) {
    if (b > a) return { cls: 'up', html: G.Icons.html('up', 12) };
    if (b < a) return { cls: 'down', html: G.Icons.html('down', 12) };
    return { cls: 'eq', html: '<span class="pcard-eq">=</span>' };
  }

  function fillCmp(el, r) {
    const box = el.querySelector('.pcard-iv');
    if (!box) return;
    const neu = G.IVs.parse(r.iv) || G.IVs.neutral();
    // isNewMon: el gacha ya guardó este IV; no uses of() o saldría empate.
    const old = r.isNewMon ? null : G.IVs.of(r.dex);
    const rows = [
      ['Vida', old ? old.hp : null, neu.hp],
      ['Ataque', old ? old.atk : null, neu.atk],
      ['At. Esp.', old ? old.spa : null, neu.spa],
      ['Defensa', old ? old.def : null, neu.def],
      ['Def. Esp.', old ? old.sdf : null, neu.sdf],
      ['Velocidad', old ? old.spd : null, neu.spd],
      ['', old ? G.IVs.pct(old) : null, G.IVs.pct(neu), true]
    ];
    box.innerHTML = `<div class="pcard-iv-row head" translate="no"><span></span><span>${G.T('Tuyo')}</span><span></span><span>${G.T('Nuevo')}</span></div>` +
      rows.map(([lab, a, b, tot]) => {
        let arr = '', cls = tot ? ' tot' : '';
        if (old) {
          const ar = ivArrow(tot ? G.IVs.pct(old) : a, tot ? G.IVs.pct(neu) : b);
          arr = ar.html;
          cls += ' ' + ar.cls;
        }
        const left = a == null ? '—' : (tot ? a + '%' : a);
        const right = tot ? b + '%' : b;
        return `<div class="pcard-iv-row${cls}"><span class="k">${lab}</span><span class="old">${left}</span><span class="arr">${arr}</span><span class="new">${right}</span></div>`;
      }).join('');
  }

  function close() {
    $('pull-fx').classList.add('hidden');
    refresh();
  }

  return { init, open, get open_() { return !$('pull-fx').classList.contains('hidden'); } };
})();
