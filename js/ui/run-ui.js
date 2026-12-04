/* ============ run-ui.js — cartas de nivel, pausa y fin de run ============ */
G.RunUI = (() => {
  const $ = G.UI.$;
  let offers = null, offerCb = null, coopMode = false;
  let needSecond = false, secondPick = false, banMode = false;
  let vitaminPick = false;
  let replacing = null;       // { card, idx } cuando hay que elegir a quién echa
  const GUARD = 0.6;
  let guardUntil = 0, guardT = 0;
  function guard(box) {
    guardUntil = performance.now() + GUARD * 1000;
    box.classList.add('guard');
    clearTimeout(guardT);
    guardT = setTimeout(() => document.querySelectorAll('.cards.guard').forEach(b => b.classList.remove('guard')), GUARD * 1000);
  }
  const guarded = () => performance.now() < guardUntil;

  function hintKeys(n) {
    const ks = [1, 2, 3, 4].slice(0, n).map(i => '<kbd>' + i + '</kbd>').join(' ');
    $('lvl-hint').innerHTML = 'Elige una recompensa · ' + ks;
  }

  function setReplaceLook(on) {
    $('scr-levelup').classList.toggle('replace', !!on);
    $('cards').classList.toggle('replace-pick', !!on);
  }

  /** @param coop  en grupo: tras elegir, se queda esperando a los demás */
  function restoreLvlTitle() {
    const h = document.querySelector('#scr-levelup h2');
    if (h) h.innerHTML = '¡Nivel <span id="lvl-num">2</span>!';
  }

  function showLevelUp(level, list, cb, coop = false) {
    restoreLvlTitle();
    lvlHover = 0;
    offerCb = cb; coopMode = coop;
    secondPick = false;
    needSecond = rollDouble(list);
    $('lvl-num').textContent = level;
    $('lvl-wait').textContent = '';
    $('lvl-wait').classList.toggle('hidden', !coop);
    $('lvl-second').classList.add('hidden');
    $('cards').classList.remove('done');
    banMode = false;
    vitaminPick = false;
    replacing = null;
    setReplaceLook(false);
    if ($('lvl-replace-back')) $('lvl-replace-back').classList.add('hidden');
    $('cards').classList.remove('vitamin-pick');
    hintKeys(list.length);
    renderCards(list);
    $('lvl-reroll').onclick = reroll;
    if ($('lvl-ban')) $('lvl-ban').onclick = toggleBan;
    if ($('lvl-skip')) $('lvl-skip').onclick = skip;
    G.UI.show('scr-levelup');
    guard($('cards'));
  }

  /** Cambiar las cartas: 1 gratis por run + los de Mejoras + tokens de jefe. */
  function rerollsLeft() {
    const p = G.Game.player;
    const extra = (p && p.rerollBonus || 0) + (p && p.rerollTok || 0);
    return p ? Math.max(0, 1 + extra - (p.rerolls || 0)) : 0;
  }

  /** Vetos: los de Mejoras + tokens de jefe (sin el gratis del cambio). */
  function bansLeft() {
    const p = G.Game.player;
    return p ? Math.max(0, (p.banBonus || 0) + (p.banTok || 0) - (p.bans || 0)) : 0;
  }

  function rollDouble(list) {
    if (secondPick || !list || list.length < 2) return false;
    return Math.random() < ((G.Trainer.run && G.Trainer.run.double) || 0);
  }

  function rewardPick() {
    return !!(offers && offers[0] && offers[0].type !== 'poke');
  }

  function refreshActions() {
    const can = !!(rewardPick() && !replacing);
    const leftR = rerollsLeft();
    const leftB = bansLeft();
    const showBan = can && leftB > 0 && offers.length > 1;
    if (banMode && !showBan) banMode = false;
    $('lvl-rr-n').textContent = leftR;
    $('lvl-reroll').classList.toggle('hidden', !can || leftR <= 0);
    if ($('lvl-ban-n')) $('lvl-ban-n').textContent = leftB;
    if ($('lvl-ban')) {
      $('lvl-ban').classList.toggle('hidden', !showBan);
      $('lvl-ban').classList.toggle('gold', banMode && showBan);
    }
    if ($('lvl-skip')) $('lvl-skip').classList.toggle('hidden', !rewardPick() || !!replacing);
    $('cards').classList.toggle('ban-pick', banMode && showBan);
  }

  function vitaminTitle() {
    const h = document.querySelector('#scr-levelup h2');
    if (h) h.textContent = G.T ? G.T('Elige una vitamina') : 'Elige una vitamina';
  }

  function renderVitaminCards(pair) {
    offers = pair;
    tapSel = -1;
    const box = $('cards');
    box.classList.add('vitamin-pick');
    box.classList.remove('done', 'ban-pick', 'evo-pick');
    box.innerHTML = '';
    lvlHover = 0;
    pair.forEach((v, i) => {
      const el = document.createElement('div');
      el.className = 'card';
      const title = G.T ? G.T(v.title) : v.title;
      const desc = G.T ? G.T(v.desc) : v.desc;
      const ico = v.sprite
        ? `<img class="vitamin-ico" src="${v.sprite}" width="32" height="32" alt="">`
        : (G.Icons ? G.Icons.html(v.icon || 'berry', 32) : '');
      const detail = { title, desc, color: v.color, sprite: v.sprite, icon: v.icon || 'berry' };
      el.innerHTML =
        `<div class="ico" style="background:${v.color}33">${ico}</div>
         <div class="txt"><div class="nm">${title}</div><div class="ds">${desc}</div></div>
         <div class="key">${i + 1}</div>`;
      el.dataset.sfx = 'none';
      el.tabIndex = 0;
      el.onmouseenter = () => { lvlHover = i; markLvlPick(i); paintLvlDetail(detail); };
      el.onfocus = () => { lvlHover = i; markLvlPick(i); paintLvlDetail(detail); };
      el.onclick = () => tapPick(i, pick, () => paintLvlDetail(detail));
      box.appendChild(el);
    });
    $('lvl-hint').innerHTML = (G.T ? G.T('Elige una vitamina') : 'Elige una vitamina') + ' · <kbd>1</kbd> <kbd>2</kbd>';
    if (pair.length) {
      const v0 = pair[0];
      markLvlPick(0);
      paintLvlDetail({
        title: G.T ? G.T(v0.title) : v0.title,
        desc: G.T ? G.T(v0.desc) : v0.desc,
        color: v0.color,
        sprite: v0.sprite,
        icon: v0.icon || 'berry'
      });
    } else paintLvlDetail(null);
    guard(box);
  }

  /** Salta la carta: elige una de dos vitaminas (bonus solo en esta run). */
  function skip() {
    if (vitaminPick || !rewardPick() || replacing || !offerCb || !G.Vitamins) return;
    banMode = false;
    secondPick = false;
    needSecond = false;
    $('lvl-reroll').classList.add('hidden');
    if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
    if ($('lvl-skip')) $('lvl-skip').classList.add('hidden');
    $('cards').classList.remove('ban-pick');
    setReplaceLook(false);
    $('lvl-second').classList.add('hidden');
    vitaminPick = true;
    vitaminTitle();
    G.Audio.sfx('select');
    renderVitaminCards(G.Vitamins.rollSkip ? G.Vitamins.rollSkip() : G.Vitamins.rollPair());
  }

  function finishVitaminPick(i) {
    if (!vitaminPick || !offers || !offers[i] || !offerCb) return;
    const v = offers[i];
    const pl = G.Game.player;
    if (pl) G.Vitamins.apply(pl, v.id);
    const cb = offerCb;
    offers = null; offerCb = null;
    vitaminPick = false;
    banMode = false;
    secondPick = false;
    restoreLvlTitle();
    if ($('lvl-num') && pl) $('lvl-num').textContent = pl.level;
    $('cards').classList.remove('vitamin-pick');
    if (coopMode) {
      $('cards').querySelectorAll('.card').forEach((el, j) => el.classList.toggle('picked', j === i));
      $('cards').classList.add('done');
    } else G.UI.hide('scr-levelup');
    cb({ apply() {} }, true);
  }

  function inVitaminPick() { return vitaminPick; }

  function reroll() {
    if (!offers || replacing || rerollsLeft() <= 0) return;
    const p = G.Game.player;
    p.rerolls = (p.rerolls || 0) + 1;
    banMode = false;
    G.Audio.sfx('select');
    const list = G.LevelUp.offer(p, G.Trainer.cardCount());
    needSecond = rollDouble(list);
    hintKeys(list.length);
    renderCards(list);
  }

  function toggleBan() {
    if (G.Game.state !== 'levelup' || !offers || replacing || bansLeft() <= 0 || offers.length <= 1) return;
    banMode = !banMode;
    G.Audio.sfx('select');
    if (banMode) {
      const ks = [1, 2, 3, 4].slice(0, offers.length).map(i => '<kbd>' + i + '</kbd>').join(' ');
      $('lvl-hint').innerHTML = 'Toca una carta para vetarla · ' + ks;
    } else hintKeys(offers.length);
    refreshActions();
  }

  function banCard(i) {
    if (G.Game.state !== 'levelup' || !offers || !offers[i] || replacing || bansLeft() <= 0 || offers.length <= 1) return;
    const p = G.Game.player;
    p.bans = (p.bans || 0) + 1;
    const c = offers[i];
    if (c && (c.type === 'new' || c.type === 'up' || c.type === 'evo')) {
      const id = c.id || (c.key && String(c.key).split(':')[1]);
      if (id) {
        p.banned = p.banned || new Set();
        p.banned.add(id);
      }
    }
    G.Audio.sfx('select');
    const next = offers.slice();
    next.splice(i, 1);
    banMode = false;
    if (needSecond && next.length < 2) needSecond = false;
    hintKeys(next.length);
    renderCards(next);
  }

  function buffFxLine(fx) {
    if (fx.i18n && G.I18n && G.I18n.f) return G.I18n.f(fx.i18n, ...(fx.args || []));
    const t = fx.text || '';
    return G.T ? G.T(t) : t;
  }

  function buffEffectsHtml(c, pl) {
    if (!G.Buffs || !G.Moves || !c.id) return '';
    let def = G.Moves.BY_ID[c.id];
    if (!def || def.kind !== 'buff') return '';
    let lvl = 1;
    if (c.type === 'up') {
      const owned = pl && pl.bufMoves && pl.bufMoves.find(m => m.id === c.id);
      if (owned && owned.lvl < owned.maxLvl) lvl = owned.lvl + 1;
      else if (owned) lvl = owned.lvl;
    }
    const inst = G.Moves.instance(c.id, lvl, c.tier | 0);
    const { effects, wx } = G.Buffs.cardEffects(inst, pl ? pl.level : 1);
    if (!effects.length && !wx.length) return '';
    let html = '<div class="buff-effects">';
    for (const fx of effects) {
      const cls = fx.dir === 'down' ? 'down' : fx.dir === 'neutral' ? 'neutral' : 'up';
      const arrow = cls === 'down' ? '▼' : cls === 'up' ? '▲' : '·';
      html += `<span class="buff-fx ${cls}">${arrow} ${buffFxLine(fx)}</span>`;
    }
    if (wx.length) html += `<span class="buff-fx-wx">${wx.join(' · ')}</span>`;
    html += '</div>';
    return html;
  }

  function statHitsHtml(c) {
    if (!c.hits || !c.hits.length) return '';
    const chips = c.hits.map(h => {
      const nm = G.T ? G.T(h.name) : h.name;
      return `<span class="stat-hit">${G.Icons.html('move:' + h.id, 14)} ${nm}</span>`;
    }).join('');
    return `<div class="stat-hits" translate="no"><span class="stat-hits-lab">${G.T ? G.T('Afecta') : 'Afecta'}</span>${chips}</div>`;
  }

  let lvlHover = 0;

  function lvlDetailIco(c) {
    if (c.sprite) return `<img class="vitamin-ico" src="${c.sprite}" width="32" height="32" alt="">`;
    if (G.Icons) return G.Icons.html(c.icon || 'berry', 32);
    return '';
  }

  const tr = s => (G.T ? G.T(s) : s);
  const fmt0 = v => String(Math.round(v));
  const fmt1 = v => (+v).toFixed(1);
  const fmt2 = v => (+v).toFixed(2);

  /** Fila "etiqueta · actual → siguiente" con color según mejore o empeore. */
  function ldRow(label, cur, next, o) {
    o = o || {};
    const f = o.f || fmt0, u = o.unit || '';
    const show = v => f(v) + u;
    let val;
    if (cur == null || Math.abs(cur - next) < 1e-9) val = `<b>${show(next)}</b>`;
    else {
      const better = o.low ? next < cur : next > cur;
      val = `<b class="lvd-cmp">${show(cur)} <i>→</i> <em class="${better ? 'up' : 'down'}">${show(next)}</em></b>`;
    }
    return `<div><span>${tr(label)}</span>${val}</div>`;
  }
  function ldText(label, cur, next) {
    const val = (cur == null || cur === next)
      ? `<b>${next}</b>`
      : `<b class="lvd-cmp">${cur} <i>→</i> <em class="up">${next}</em></b>`;
    return `<div><span>${tr(label)}</span>${val}</div>`;
  }

  // Lo que pega por uso se multiplica por el número de proyectiles/golpes; para estos tipos el DPS aprox. tiene sentido.
  const DPS_KINDS = new Set(['projectile', 'nova', 'cone', 'homing', 'bounce', 'boomerang', 'meteor', 'mine', 'quake',
    'melee', 'pulse', 'dash', 'shove', 'stun']);
  const CD_FLOOR = () => (G.Mastery ? G.Mastery.CD_TIME_MIN : 0.1);
  const cdUse = s => (s.cd > 0 ? Math.max(CD_FLOOR(), s.cd) : 0);
  const perUse = s => s.dmgEff * Math.max(1, s.count || 1);

  /** Efectos que el movimiento aplica al acertar (con los números reales). */
  function moveEffectsHtml(s, pl) {
    const out = [];
    const lvl = (pl && pl.level) || 1;
    const dotMul = (pl && pl.dotDmgMul) || 1, dotCd = (pl && pl.dotCdMul) || 1;
    if (s.burn) {
      const tick = Math.max(0.2, 0.5 * dotCd);
      const dmg = 1.6 * s.burn * (1 + lvl * 0.06) * dotMul;
      out.push(['🔥', tr('Quemadura'), tr('+{x} acumulación (máx. 8) · {y} de daño cada {z} s durante 3 s')
        .replace('{x}', +s.burn.toFixed(1)).replace('{y}', fmt1(dmg)).replace('{z}', fmt2(tick))]);
    }
    if (s.poison) {
      const tick = Math.max(0.2, 0.6 * dotCd);
      const flat = 0.8 * s.poison * (1 + lvl * 0.04) * dotMul;
      const pct = 0.4 * s.poison * dotMul;
      out.push(['☠', tr('Veneno'), tr('+{x} acumulación (máx. 8) · {p} % de la vida máx. + {y} cada {z} s durante 4 s')
        .replace('{x}', +s.poison.toFixed(1)).replace('{p}', pct.toFixed(1)).replace('{y}', fmt1(flat)).replace('{z}', fmt2(tick))]);
    }
    if (s.slow) {
      out.push(['❄', tr('Ralentiza'), tr('-{x} % de velocidad al enemigo durante 1,2 s').replace('{x}', fmt0(Math.min(0.8, s.slow) * 100))]);
    }
    if (s.stun) {
      out.push(['💫', tr('Aturde'), tr('{x} s (35 % en jefes)').replace('{x}', fmt1(s.stun))]);
    }
    if (s.infest) {
      out.push(['🐛', tr('Infestación'), tr('Nivel {x}: el enemigo contagia a los de alrededor').replace('{x}', fmt0(s.infest))]);
    }
    if (s.knock) {
      out.push(['↗', tr('Empuje'), fmt0(s.knock)]);
    }
    if (s.drain) {
      out.push(['♥', tr('Absorbe vida'), '+' + fmt1(s.drain) + ' ' + tr('por golpe')]);
    }
    const key = G.TypeStatus && s.type && G.TypeStatus.BY_TYPE[s.type];
    const spec = key && G.TypeStatus.FIELD && G.TypeStatus.FIELD[key];
    if (spec && s.kind !== 'buff' && s.type !== 'fire' && s.type !== 'poison') {
      const tag = G.Moves.tagLabel(key === 'healCut' ? 'healcut' : key);
      out.push(['✦', tr(tag), tr('+1 acumulación por golpe (máx. {x}) · dura {y} s').replace('{x}', spec.cap).replace('{y}', spec.dur)]);
    }
    if (s.homing) out.push(['◎', tr('Teledirigido'), tr('Persigue al enemigo')]);
    if (!out.length) return '';
    return `<div class="lvd-sec">${tr('Efectos al acertar')}</div><ul class="lvd-fx">` +
      out.map(([i, n, t]) => `<li><b>${i} ${n}</b><span>${t}</span></li>`).join('') + '</ul>';
  }

  function critLine(s, pl) {
    if (!pl || s.kind === 'buff') return '';
    let p = pl.critChance || 0;
    if (pl.masteryCrit && pl.masteryOn !== false && s.type === (pl.masteryType || (pl.mon && pl.mon.types[0]))) p += pl.masteryCrit;
    const mul = (pl.abil && pl.abil.critMul) || 1.5;
    if (!(p > 0)) return '';
    return `<li><b>⚡ ${tr('Crítico')}</b><span>${tr('{p} % de probabilidad · ×{m} de daño').replace('{p}', fmt0(p * 100)).replace('{m}', String(mul).replace('.', ','))}</span></li>`;
  }

  // ---------------- rareza (tier) de las cartas ----------------
  const tierOf = c => (c && c.tier) | 0;
  const tierMulOf = c => G.Rarity.mult(tierOf(c));
  /** Descripción de la carta con los números de la mejora multiplicados por la rareza. */
  function tierDesc(c, txt) {
    const T = tierMulOf(c);
    if (!tierOf(c) || T === 1) return txt;
    if (c.type === 'stat') return G.LevelUp.statDesc(c.id, tr(txt), T);
    if (c.type === 'up' || c.type === 'evo') return G.Moves.tierText(tr(txt), T);
    return txt;
  }
  function tierChipHtml(c) {
    const t = tierOf(c);
    if (!c.showTier) return '';
    const r = G.Rarity.info(t);
    return `<span class="tag-chip tier-chip tier-chip-${t}" style="--tc:${r.color}">${tr(r.name)} ×${String(r.mult).replace('.', ',')}</span>`;
  }
  /** Bloque "Bonus de rareza": cada atributo sin rareza → con rareza. */
  function tierBlockHtml(c, pv) {
    const t = tierOf(c);
    if (!t) return '';
    const r = G.Rarity.info(t);
    const rows = [];
    const nx = pv.next;
    const pn = pv.plain && pv.plain.next;
    if (pn && nx.kind !== 'buff') {
      const add = (label, a, b, o) => { if (a && b && Math.abs(a - b) > 1e-6) rows.push(ldRow(label, a, b, o)); };
      add('Daño base', pn.dmg, nx.dmg);
      add('Recarga', cdUse(pn), cdUse(nx), { f: fmt2, unit: ' s', low: true });
      add('Área', pn.radius, nx.radius);
      add('Duración', pn.dur, nx.dur, { f: fmt1, unit: ' s' });
      add('Grosor', pn.width, nx.width);
      add('Velocidad', pn.speed, nx.speed);
    } else if (pn && nx.kind === 'buff') {
      if (Math.abs(cdUse(pn) - cdUse(nx)) > 1e-6) rows.push(ldRow('Recarga', cdUse(pn), cdUse(nx), { f: fmt2, unit: ' s', low: true }));
    } else if (c.type === 'stat') {
      rows.push(`<div><span>${tr('Efecto')}</span><b class="lvd-cmp">${G.LevelUp.statDesc(c.id, tr(c.desc), 1)} <i>→</i> <em class="up">${tierDesc(c, c.desc)}</em></b></div>`);
    }
    return `<div class="lvd-tier tier-${t}" style="--tc:${r.color}">
        <div class="lvd-sec">${tr('Rareza')}: <b style="color:${r.color}">${tr(r.name)}</b> · ${tr('todos los números base y de mejora ×{x}').replace('{x}', String(r.mult).replace('.', ','))}</div>
        ${rows.length ? `<div class="pause-stats lvd-stats">${rows.join('')}</div>` : ''}
      </div>`;
  }

  /** Carta de ataque nuevo / mejora / evolución con ficha completa y comparación nivel actual → siguiente. */
  function moveDetailHtml(c, pv, pl, mech, buffFx) {
    const { cur, next, kind } = pv;
    const col = G.U.TYPE_COLOR[next.type];
    const catTxt = next.cat ? G.Stats.NAME[next.cat] : '';
    const lvlTxt = kind === 'new' ? `Nv.1/${next.maxLvl}`
      : kind === 'evo' ? tr('Evolución') + ` · Nv.${next.lvl}/${next.maxLvl}`
      : `Nv.${cur.lvl} → ${next.lvl}/${next.maxLvl}`;
    const meta = [G.U.TYPE_NAME[next.type], catTxt, next.kindName].filter(Boolean).map(tr).join(' · ') + ' · ' + lvlTxt;
    const cc = cur || null;
    const rows = [];
    if (next.kind === 'buff') {
      rows.push(ldRow('Recarga', cc && cdUse(cc), cdUse(next), { f: fmt2, unit: ' s', low: true }));
      if (next.buff.dur) rows.push(ldRow('Duración', cc && cc.buff.dur, next.buff.dur, { f: fmt1, unit: ' s' }));
      if (next.buff.stacks) rows.push(ldRow('Acumulaciones', cc && cc.buff.stacks, next.buff.stacks));
    } else {
      if (next.dmg) rows.push(ldRow('Daño base', cc && cc.dmg, next.dmg));
      if (next.dmgEff && Math.abs(next.dmgEff - next.dmg) > 0.5) rows.push(ldRow('Daño con tu ataque', cc && cc.dmgEff, next.dmgEff));
      rows.push(ldRow('Recarga', cc && cdUse(cc), cdUse(next), { f: fmt2, unit: ' s', low: true }));
      if (next.countLabel && next.count) rows.push(ldRow(next.countLabel, cc && cc.count, next.count));
      if (next.dmgEff && DPS_KINDS.has(next.kind) && cdUse(next) > 0) {
        if (next.count > 1) rows.push(ldRow('Daño por uso', cc && perUse(cc), perUse(next)));
        rows.push(ldRow('DPS aprox.', cc && perUse(cc) / cdUse(cc), perUse(next) / cdUse(next), { unit: '/s' }));
      }
      if (next.radius) rows.push(ldRow('Área', cc && cc.radius, next.radius));
      if (next.dur) rows.push(ldRow('Duración', cc && cc.dur, next.dur, { f: fmt1, unit: ' s' }));
      if (next.width) rows.push(ldRow('Grosor', cc && cc.width, next.width));
      if (next.hits) rows.push(ldText('Multi-golpe', cc && cc.hits, next.hits));
      if (next.pierce) rows.push(ldRow('Perforación', cc && cc.pierce, next.pierce));
      if (next.bounce) rows.push(ldRow('Rebotes', cc && cc.bounce, next.bounce));
      if (next.speed) rows.push(ldRow('Velocidad', cc && cc.speed, next.speed));
      if (next.charge) rows.push(ldRow('Carga', cc && cc.charge, next.charge, { f: fmt2, unit: ' s', low: true }));
    }
    const change = kind === 'up' ? `<p class="sh-next lvd-change">${tr('Esta mejora')}: ${tierOf(c) ? tierDesc(c, c.desc) : tr(c.desc)}</p>`
      : kind === 'evo' ? `<p class="sh-next lvd-change">${tr('Evolución')}: ${tierOf(c) ? tierDesc(c, c.desc) : tr(c.desc)}</p>` : '';
    const desc = kind === 'new' ? c.desc : (next.desc ? tr(next.desc) : '');
    const repl = (kind === 'new' && c.replace)
      ? `<p class="sh-next lvd-warn">${tr('Tienes el cupo lleno: al elegirlo, decidirás qué ataque sustituir.')}</p>` : '';
    const evo = next.evo && kind !== 'evo'
      ? `<p class="sh-next">${next.evo.ready ? tr('Listo para evolucionar') : tr('Evoluciona con {y}').replace('{y}', tr(next.evo.needName))}</p>` : '';
    const crit = critLine(next, pl);
    const fx = moveEffectsHtml(next, pl);
    const fxBlock = (fx || crit)
      ? (fx ? fx.replace('</ul>', crit + '</ul>') : `<div class="lvd-sec">${tr('Efectos al acertar')}</div><ul class="lvd-fx">${crit}</ul>`) : '';
    return `<div class="sh-top">
        <div class="sh-ico" style="background:${col}33">${lvlDetailIco(c)}</div>
        <div><h3>${next.name}</h3><div class="sh-meta">${meta}</div></div>
      </div>
      ${tierChipHtml(c)}${mech}
      <p class="sh-desc">${desc}</p>
      ${tierBlockHtml(c, pv)}${change}${repl}
      <div class="pause-stats lvd-stats">${rows.join('')}</div>
      ${buffFx ? `<div class="lvd-sec">${tr('Efectos del potenciador')}</div>${buffFx}` : ''}
      ${fxBlock}${evo}${statHitsHtml(c)}`;
  }

  function paintLvlDetail(c, pl) {
    const el = $('lvl-detail');
    if (!el) return;
    if (!c) {
      el.innerHTML = '<p class="ph">' + (G.T ? G.T('Pasa el cursor sobre una opción.') : 'Pasa el cursor sobre una opción.') + '</p>';
      return;
    }
    const p0 = pl || (G.Game && G.Game.player);
    const buffFx = buffEffectsHtml(c, p0);
    const hits = statHitsHtml(c);
    const mech = (c.mechTags && c.mechTags.length && G.Moves) ? G.Moves.tagChipsHtml(c.mechTags) : '';
    let pv = null;
    try { pv = G.Moves && G.Moves.preview ? G.Moves.preview(c, p0) : null; } catch (err) { pv = null; }
    if (pv) {
      el.innerHTML = moveDetailHtml(c, pv, p0, mech, buffFx);
      return;
    }
    if (c.type === 'stat') {
      const def = G.LevelUp && G.LevelUp.STATS && G.LevelUp.STATS.find(s => s.id === c.id);
      const n = (p0 && p0.statsTaken && p0.statsTaken[c.id]) || 0;
      if (def && c.id !== 'heal') {
        const cnt = tr('Lo llevas') + ' ×' + n + (def.max ? '/' + def.max : '') + ' → ×' + (n + 1) + (def.max ? '/' + def.max : '');
        el.innerHTML =
          `<div class="sh-top"><div class="sh-ico" style="background:${c.color}33">${lvlDetailIco(c)}</div>
            <div><h3>${c.title}</h3><div class="sh-meta">${c.tag || ''}</div></div></div>
          ${tierChipHtml(c)}${mech}
          <p class="sh-desc">${tierDesc(c, c.desc)}</p>
          ${tierBlockHtml(c, {})}
          <div class="pause-stats"><div><span>${tr('Nivel de la mejora')}</span><b>${cnt}</b></div></div>
          ${hits}`;
        return;
      }
    }
    el.innerHTML =
      `<div class="sh-top">
        <div class="sh-ico" style="background:${c.color}33">${lvlDetailIco(c)}</div>
        <div>
          <h3>${c.title}</h3>
          <div class="sh-meta">${c.tag || ''}</div>
        </div>
      </div>
      ${mech}
      <p class="sh-desc">${c.desc}${buffFx}${hits}</p>`;
  }

  // Táctil: el primer toque SELECCIONA (enseña el detalle), el segundo confirma.
  let tapSel = -1;
  function tapPick(i, fn, paint) {
    const touch = (G.Touch && G.Touch.active) || (window.matchMedia && matchMedia('(hover: none)').matches);
    if (touch && tapSel !== i) { tapSel = i; lvlHover = i; markLvlPick(i); if (paint) paint(); if (G.Audio) G.Audio.sfx('select'); return; }
    fn(i);
  }

  function markLvlPick(i) {
    const box = $('cards');
    if (!box) return;
    box.querySelectorAll('.card').forEach((el, j) => el.classList.toggle('lvl-pick', j === i));
  }

  function renderCards(list) {
    offers = list;
    tapSel = -1;
    $('cards').classList.remove('evo-pick');
    refreshActions();
    const box = $('cards');
    box.innerHTML = '';
    if (!replacing) setReplaceLook(false);
    const hover = list.length ? G.U.clamp(lvlHover, 0, list.length - 1) : 0;
    list.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'card';
      const pl = G.Game.player;
      const freshMove = c.type === 'new';
      const freshStat = c.type === 'stat' && c.slot === 'stat' && c.id && !(pl && pl.statLoad && pl.statLoad[c.id]);
      const state = (freshMove || freshStat)
        ? (c.replace
          ? '<span class="tag-chip badge-replace">Sustituir</span>'
          : '<span class="tag-chip badge-new">Nueva</span>')
        : '';
      const tag = c.type === 'new'
        ? `<span class="tag-chip" style="background:${c.color}">${c.tag}</span>`
        : c.type === 'up' || c.type === 'evo'
          ? `<span class="tag-chip" style="background:${c.color}">${c.tag}</span>`
          : `<span class="tag-chip" style="background:${c.color === '#ffd23f' ? '#ffd23f' : '#9fb1c9'}">${c.tag}</span>`;
      if (c.type === 'evo') el.classList.add('evo');
      const tr_ = tierOf(c);
      if (c.showTier) { el.classList.add('tier', 'tier-' + tr_); el.style.setProperty('--tc', G.Rarity.info(tr_).color); }
      const buffFx = buffEffectsHtml(c, pl);
      const hits = statHitsHtml(c);
      const mech = (c.mechTags && c.mechTags.length && G.Moves) ? G.Moves.tagChipsHtml(c.mechTags) : '';
      el.innerHTML =
        `<div class="ico" style="background:${c.color}33">${G.Icons.html(c.icon, 32)}</div>
         <div class="txt"><div class="nm">${c.title} ${state} ${tierChipHtml(c)} ${mech} ${tag}</div><div class="ds">${tierDesc(c, c.desc)}${buffFx}${hits}</div></div>
         <div class="key">${i + 1}</div>${c.showTier && tr_ >= 4 ? '<i class="tier-fx"></i><i class="tier-spark s1"></i><i class="tier-spark s2"></i><i class="tier-spark s3"></i>' : ''}`;
      el.dataset.sfx = 'none';             // el juego pone su propio sonido al elegir
      el.tabIndex = 0;
      el.onmouseenter = () => { lvlHover = i; markLvlPick(i); paintLvlDetail(c, pl); };
      el.onfocus = () => { lvlHover = i; markLvlPick(i); paintLvlDetail(c, pl); };
      el.onclick = () => tapPick(i, pick, () => paintLvlDetail(c, pl));
      box.appendChild(el);
    });
    if (list.length) {
      markLvlPick(hover);
      paintLvlDetail(list[hover], G.Game && G.Game.player);
    } else paintLvlDetail(null);
  }

  function occupants(pl, slot) {
    if (slot === 'dmg') return pl.dmgMoves.map(m => ({ kind: 'move', m, title: m.name, icon: 'move:' + m.id, color: G.U.TYPE_COLOR[m.type], sub: 'Nv.' + m.lvl }));
    if (slot === 'buf') return pl.bufMoves.map(m => ({ kind: 'move', m, title: m.name, icon: 'move:' + m.id, color: G.U.TYPE_COLOR[m.type], sub: 'Nv.' + m.lvl }));
    if (slot === 'stat') return Object.keys(pl.statLoad).map(id => {
      const s = G.LevelUp.STATS.find(x => x.id === id);
      return { kind: 'stat', id, s, title: s.title, icon: s.icon, color: '#8fa3c4', sub: '×' + pl.statLoad[id] };
    });
    return [];
  }

  function showReplace(card, idx) {
    replacing = { card, idx };
    banMode = false;
    refreshActions();
    if ($('lvl-replace-back')) {
      $('lvl-replace-back').classList.remove('hidden');
      $('lvl-replace-back').onclick = cancelReplace;
    }
    const list = occupants(G.Game.player, card.slot);
    const ks = [1, 2, 3, 4, 5, 6].slice(0, list.length).map(n => '<kbd>' + n + '</kbd>').join(' ');
    $('lvl-hint').innerHTML = '¿Cuál sustituyes? El nuevo entra al nivel 1 · ' + ks;
    const box = $('cards');
    box.innerHTML = '';
    box.classList.remove('ban-pick');
    setReplaceLook(true);
    list.forEach((o, i) => {
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML =
        `<div class="ico" style="background:${o.color}33">${G.Icons.html(o.icon, 32)}</div>
         <div class="txt"><div class="nm">${o.title} <span class="tag-chip" style="background:${o.color}">${o.sub}</span></div>
         <div class="ds">Sale y entra ${card.title} al nivel 1.</div></div>
         <div class="key">${i + 1}</div>`;
      el.dataset.sfx = 'none';
      el.onclick = () => pickReplace(i);
      box.appendChild(el);
    });
  }

  function cancelReplace() {
    if (!replacing) return;
    replacing = null;
    setReplaceLook(false);
    if ($('lvl-replace-back')) $('lvl-replace-back').classList.add('hidden');
    if (offers) {
      hintKeys(offers.length);
      renderCards(offers);
    }
  }

  function pickReplace(i) {
    if (!replacing || !offers) return;
    const pl = G.Game.player;
    const list = occupants(pl, replacing.card.slot);
    const o = list[i];
    if (!o) return;
    const c = replacing.card;
    const idx = replacing.idx;
    if (c.slot === 'stat') c.apply = p => p.replaceStat(o.id, G.LevelUp.STATS.find(x => x.id === c.id), c.tier | 0);
    else c.apply = p => p.replaceMove(o.m, c.id, c.tier | 0);
    c.replace = false;
    replacing = null;
    setReplaceLook(false);
    if ($('lvl-replace-back')) $('lvl-replace-back').classList.add('hidden');
    renderCards(offers);
    pick(idx);
  }

  function pick(i) {
    if (vitaminPick) { finishVitaminPick(i); return; }
    if (guarded() && !replacing && !banMode) return;
    if (replacing) { pickReplace(i); return; }
    if (banMode) { banCard(i); return; }
    if (!offers || !offers[i]) return;
    const c = offers[i];
    if (c.replace) { G.Audio.sfx('select'); showReplace(c, i); return; }
    if (needSecond && !secondPick) {
      needSecond = false;
      secondPick = true;
      banMode = false;
      replacing = null;
      offerCb(c, false);
      const list = G.LevelUp.offer(G.Game.player, G.Trainer.cardCount());
      $('lvl-second').classList.remove('hidden');
      $('cards').classList.remove('done', 'ban-pick');
      setReplaceLook(false);
      if ($('lvl-replace-back')) $('lvl-replace-back').classList.add('hidden');
      hintKeys(list.length);
      renderCards(list);
      return;
    }
    const cb = offerCb;
    if (!cb) return;
    const closeCards = () => {
      offers = null; offerCb = null;
      banMode = false;
      secondPick = false;
      $('lvl-reroll').classList.add('hidden');
      if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
      if ($('lvl-skip')) $('lvl-skip').classList.add('hidden');
      $('cards').classList.remove('ban-pick');
      setReplaceLook(false);
      $('lvl-second').classList.add('hidden');
    };
    if (coopMode) {
      // Se queda la carta elegida a la vista mientras eligen los demás.
      closeCards();
      $('cards').querySelectorAll('.card').forEach((el, j) => el.classList.toggle('picked', j === i));
      $('cards').classList.add('done');
      cb(c, true);
      return;
    }
    // Solo: aplicar antes de cerrar. Si el efecto falla, la carta sigue a la vista.
    try { cb(c, true); }
    catch (e) { console.error('[RunUI] carta', e); return; }
    closeCards();
    G.UI.hide('scr-levelup');
  }

  /** Cooperativo: quién falta por elegir. */
  function setWaiting(names) {
    const me = G.Social.me ? G.Social.me.name : '';
    const others = names.filter(n => n !== me);
    const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0];
    $('lvl-wait').textContent = !names.length ? ''
      : !others.length ? 'Elige tu carta'
      : names.includes(me) ? 'Faltan por elegir: ' + list([...others, 'tú'])
      : 'Esperando a ' + list(others) + '…';
  }

  function closeLevelUp() {
    offers = null; offerCb = null;
    secondPick = false; needSecond = false; banMode = false; replacing = null;
    vitaminPick = false;
    if ($('lvl-replace-back')) $('lvl-replace-back').classList.add('hidden');
    $('cards').classList.remove('done', 'evo-pick', 'ban-pick', 'vitamin-pick');
    setReplaceLook(false);
    $('lvl-second').classList.add('hidden');
    if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
    if ($('lvl-skip')) $('lvl-skip').classList.add('hidden');
    restoreLvlTitle();
    G.UI.hide('scr-levelup');
  }

  /** Ramal de evolución: elige forma (Eevee, Kirlia…). */
  function showEvoPick(fromName, dexes, cb) {
    restoreLvlTitle();
    const h = document.querySelector('#scr-levelup h2');
    if (h) h.textContent = '¡Evolución!';
    offerCb = (c, done) => { if (done !== false) cb(c.dex); };
    coopMode = false;
    secondPick = false;
    needSecond = false;
    banMode = false;
    replacing = null;
    if ($('lvl-replace-back')) $('lvl-replace-back').classList.add('hidden');
    $('lvl-hint').textContent = '¿En qué evoluciona ' + fromName + '?';
    $('cards').classList.remove('ban-pick');
    setReplaceLook(false);
    $('lvl-wait').classList.add('hidden');
    $('lvl-second').classList.add('hidden');
    offers = dexes.map(d => {
      const p = G.DEX_BY[d];
      return { dex: d, type: 'poke', title: p.name, desc: G.UI.typeChips(p.types), color: G.U.TYPE_COLOR[p.types[0]] };
    });
    refreshActions();
    const box = $('cards');
    box.innerHTML = '';
    box.classList.toggle('evo-pick', offers.length > 4);
    offers.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'card evo';
      el.innerHTML =
        `<div class="ico" style="background:${c.color}33"></div>
         <div class="txt"><div class="nm">${c.title}</div><div class="ds">${c.desc}</div></div>
         <div class="key">${i + 1}</div>`;
      el.querySelector('.ico').appendChild(G.UI.spriteCanvas(c.dex, 46, 40, {
        scale: 1, lively: true, skin: (G.Skins && G.Skins.forRun(c.dex, G.Game.player && G.Game.player.skin)) || ''
      }));
      el.onclick = () => tapPick(i, pick);
      box.appendChild(el);
    });
    G.UI.show('scr-levelup');
    guard(box);
  }

  /**
   * Mensaje de apoyo (Ko-fi) al acabar: tras un récord o cada 10 partidas,
   * nunca en la primera y como mucho una vez al día. Se cierra con la X.
   */
  function askSupport(r) {
    if (!G.Funding || !G.Funding.url) return false;
    const runs = (G.DB.save && G.DB.save.stats && G.DB.save.stats.runs) || 0;
    if (runs < 2 || !(r.record || runs % 10 === 0)) return false;
    const today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem('ps.ask') === today) return false; localStorage.setItem('ps.ask', today); } catch (e) { return false; }
    return true;
  }

  let allyReplaceCb = null;

  /** Sustituir un ayudante cuando ya hay 2 (captura en run). */
  function showAllyReplace(allies, cb) {
    allyReplaceCb = cb;
    const box = $('ally-cards');
    box.innerHTML = '';
    allies.forEach((a, i) => {
      const el = document.createElement('div');
      el.className = 'card';
      el.appendChild(G.UI.spriteCanvas(a.dex, 100, 88, { lively: true, scale: 2 }));
      el.insertAdjacentHTML('beforeend',
        `<div class="txt"><div class="nm">${a.mon.name}</div><div class="ds">Nv. ${a.level} · ayudante ${i + 1}</div></div><div class="key">${i + 1}</div>`);
      el.onclick = () => pickAllyReplace(i);
      box.appendChild(el);
    });
    G.UI.show('scr-ally');
    guard(box);
  }

  function pickAllyReplace(i) {
    if (guarded()) return;
    if (!allyReplaceCb) return;
    const cb = allyReplaceCb;
    allyReplaceCb = null;
    G.UI.hide('scr-ally');
    cb(i);
  }

  function showOver(r, onBack) {
    $('over-title').textContent = r.pvp ? (r.pvp.won ? '¡Has ganado!' : 'Has sido eliminado')
      : r.won ? '¡Has ganado!' : r.dead ? 'Has caído…' : 'Run terminada';
    const winBits = [];
    if (r.won && r.winInfo) {
      if (r.winInfo.arceus) winBits.push('¡Has conseguido a Arceus!');
      if (r.winInfo.boss) winBits.push('¡Has conseguido a ' + r.winInfo.boss + '!');
      if (r.winInfo.unlocked) winBits.push(r.winInfo.unlocked + ' desbloqueado.');
      if (r.winInfo.unlockedRegion) winBits.push(r.winInfo.unlockedRegion + ' desbloqueado.');
      if (r.winInfo.capRaised) winBits.push('Tope de mejoras: ' + r.winInfo.cap);
    }
    const winLine = winBits.length
      ? `<div style="grid-column:1/-1;text-align:center" class="gold">${winBits.join(' · ')}</div>` : '';
    // Run de Navidad: luces encendidas (G.Tiers.end() llega después de este resumen).
    const xr = G.XmasRun && G.XmasRun.running() && !r.pvp
      ? Object.assign({ ic: G.XmasRun.orbIcon ? G.XmasRun.orbIcon() : '' }, G.XmasRun.state()) : null;
    $('over-stats').innerHTML = `
      ${r.diff ? `<div style="grid-column:1/-1"><span>Dificultad</span><b>${r.diff}</b></div>` : ''}
      <div><span>Tiempo</span><b>${G.U.mmss(r.time)}</b></div>
      <div><span>Nivel</span><b>${r.level}</b></div>
      <div><span>Derrotados</span><b>${r.kills}</b></div>
      <div><span>Jefes</span><b>${r.bosses}</b></div>
      ${r.finale ? `<div style="grid-column:1/-1"><span>Ante ${r.finale.name}</span><b class="gold">${G.U.mmss(r.finale.time)}</b></div>` : ''}
      ${r.judge ? `<div style="grid-column:1/-1"><span>Ante Arceus</span><b class="gold">${G.U.mmss(r.judge.time)} · ${r.judge.bosses} ${r.judge.bosses === 1 ? 'legendario' : 'legendarios'}</b></div>` : ''}
      <div style="grid-column:1/-1"><span>Pokémonedas ganadas</span>
        <b class="gold"><span class="coin"></span> +${r.coins}</b>
        <div style="font-size:12px;color:var(--muted)">${r.breakdown}</div></div>
      ${r.candy ? `<div style="grid-column:1/-1"><span>${G.T('Bastones de caramelo guardados')}</span>
        <b class="gold"><img src="assets/ui/bastao-doce.png" alt="" width="18" height="18" style="image-rendering:pixelated;vertical-align:-3px"> +${r.candy}</b></div>` : ''}
      ${xr ? `<div style="grid-column:1/-1" translate="no"><span>${G.T('Luces del árbol')}</span>
        <b class="gold">${xr.ic ? `<img src="${xr.ic}" alt="" width="18" height="18" style="image-rendering:pixelated;vertical-align:-3px"> ` : ''}${G.I18n.f('Entregas a Stantler: {x}', xr.delivered | 0)} · ${G.I18n.f('encendidas: {x}', xr.totalLit | 0)}</b></div>` : ''}
      ${r.pumpkins ? `<div style="grid-column:1/-1"><span>${G.T('Calabazas guardadas')}</span>
        <b class="gold"><img src="assets/ui/abobora.png" alt="" width="18" height="17" style="image-rendering:pixelated;vertical-align:-3px"> +${r.pumpkins}</b></div>` : ''}
      ${r.t1 || r.t10 ? `<div style="grid-column:1/-1"><span>Tickets del gacha</span><b>
        ${r.t1 ? G.Icons.html('ticket', 22) + ' +' + r.t1 + ' ' : ''}${r.t10 ? G.Icons.html('ticket10', 22) + ' +' + r.t10 + ' ×10' : ''}</b></div>` : ''}
      <div style="grid-column:1/-1"><span>Movimientos</span><b style="font-size:15px">
        ${r.moves.map(m => `${G.Icons.html('move:' + m.id, 16)} ${m.name} Nv.${m.lvl}`).join(' · ') || '—'}</b></div>
      ${r.caught && r.caught.length ? `<div style="grid-column:1/-1" class="caught"><span>${G.Icons.html('shiny', 12)} Shinies conseguidos</span>
        <div class="caught-row" id="over-caught"></div></div>` : ''}
      ${r.allyCaptures && r.allyCaptures.length ? `<div style="grid-column:1/-1" class="caught"><span>${G.Icons.html('ball', 12)} Ayudantes capturados</span>
        <div class="caught-row" id="over-allies"></div></div>` : ''}
      ${r.loot && r.loot.length ? `<div style="grid-column:1/-1" class="caught"><span>${G.Icons.html('bag', 12)} ${G.T('Botín de la run')}</span>
        <div class="loot-list" id="over-loot"></div></div>` : ''}
      ${winLine}
      ${r.record ? '<div style="grid-column:1/-1;text-align:center" class="gold">¡Nuevo récord de tiempo!</div>' : ''}
      ${askSupport(r) ? `<div class="support-ask" id="over-ask" style="grid-column:1/-1">
        <button class="x" type="button" aria-label="Cerrar">×</button>
        <p>¿Te está gustando Apokelypse? Lo hago yo solo y los servidores cuestan dinero. Si quieres, puedes ayudarme a mantenerlo en línea.</p>
      </div>` : ''}`;
    const ask = $('over-ask');
    if (ask) ask.querySelector('.x').onclick = () => ask.remove();
    $('btn-again').onclick = onBack;
    if (r.caught && r.caught.length) {
      const row = $('over-caught');
      for (const c of r.caught) {
        const w = document.createElement('div');
        w.appendChild(G.UI.spriteCanvas(c.dex, 90, 72, { shiny: true, lively: true, scale: 2 }));
        w.insertAdjacentHTML('beforeend', `<small>${G.DEX_BY[c.dex].name}${c.isNew ? ' · ¡nuevo!' : ''}</small>`);
        row.appendChild(w);
      }
    }
    if (r.loot && r.loot.length) fillLootList($('over-loot'), r.loot);
    if (r.allyCaptures && r.allyCaptures.length) {
      const row = $('over-allies');
      const pending = r.allyPending || [];
      for (const c of r.allyCaptures) {
        const w = document.createElement('div');
        const rare = c.allyRarity && G.AllyTraits ? G.AllyTraits.allyCssR(c.allyRarity.r) : 3;
        w.className = 'pcard r' + rare;
        w.appendChild(G.UI.spriteCanvas(c.dex, 90, 72, { lively: true, scale: 2 }));
        const mon = G.DEX_BY[c.dex];
        const pend = pending.find(p => p.dex === c.dex && !p.isNewMon);
        const keep = pend && !c.isNewMon
          ? `<button type="button" class="btn small pcard-keep" data-dex="${c.dex}">Conservar</button>` : '';
        const rareName = c.allyRarity && G.AllyTraits
          ? G.I18n.t(G.AllyTraits.rarityName(c.allyRarity.r)) : '';
        const neu = c.isNewMon ? (G.T ? G.T(' · ¡nuevo!') : ' · ¡nuevo!') : (G.T ? G.T(' · repetido') : ' · repetido');
        const kept = c.allyRarity ? (c.kept ? (G.T ? G.T(' · en el equipo') : ' · en el equipo') : (G.T ? G.T(' · liberado') : ' · liberado')) : '';
        const rareBit = rareName ? ' · ' + rareName : '';
        w.insertAdjacentHTML('beforeend',
          `<small><b>${mon.name}</b>${neu}${kept}${rareBit}</small>${keep}<div class="pcard-iv"></div>`);
        if (pend && G.IVs) fillAllyIv(w, c.dex, pend.iv);
        row.appendChild(w);
      }
      row.querySelectorAll('.pcard-keep').forEach(btn => {
        btn.onclick = () => {
          const dex = +btn.dataset.dex;
          const p = pending.find(x => x.dex === dex);
          if (p && p.iv) { G.IVs.set(dex, p.iv); G.DB.commit(true); }
          btn.disabled = true;
          btn.textContent = 'Conservado';
        };
      });
    }
    G.UI.show('scr-over');
  }

  function fillAllyIv(el, dex, iv) {
    const box = el.querySelector('.pcard-iv');
    if (!box || !G.IVs) return;
    const neu = G.IVs.parse(iv) || G.IVs.neutral();
    const old = G.IVs.of(dex);
    const ivArrow = (a, b) => {
      if (b > a) return G.Icons.html('up', 12);
      if (b < a) return G.Icons.html('down', 12);
      return '=';
    };
    const rows = [
      ['Vida', old ? old.hp : null, neu.hp],
      ['Ataque', old ? old.atk : null, neu.atk],
      ['At. Esp.', old ? old.spa : null, neu.spa],
      ['Defensa', old ? old.def : null, neu.def],
      ['Def. Esp.', old ? old.sdf : null, neu.sdf],
      ['Velocidad', old ? old.spd : null, neu.spd],
      ['', old ? G.IVs.pct(old) : null, G.IVs.pct(neu), true]
    ];
    box.innerHTML = rows.map(([lab, a, b, tot]) => {
      const left = a == null ? '—' : (tot ? a + '%' : a);
      const right = tot ? b + '%' : b;
      const arr = old ? ivArrow(tot ? G.IVs.pct(old) : a, tot ? G.IVs.pct(neu) : b) : '';
      return `<div class="pcard-iv-row"><span class="k">${lab}</span><span class="old">${left}</span><span>${arr}</span><span class="new">${right}</span></div>`;
    }).join('');
  }

  /** Has encontrado un objeto con los huecos llenos: ¿cuál sueltas? cb(idSoltado) o cb(null) si descartas el nuevo. */
  function showItemChoice(curList, next, cb) {
    if (G.ActivesUI) G.ActivesUI.restoreItemScreen();
    const cur = Array.isArray(curList) ? curList : [curList];
    const nw = G.Items.BY[next];
    const sub = document.querySelector('#scr-item .box .sub');
    if (sub) sub.innerHTML = `${G.T('Objeto nuevo')}: <b style="color:${G.Items.RARITY[nw.rarity].color}">${G.T(nw.name)}</b> (${G.T(G.Items.RARITY[nw.rarity].name)}) — ${G.T(nw.desc)}`;
    const box = $('item-cards');
    box.innerHTML = '';
    const entries = cur.map(id => [id, G.T('Soltar'), false]);
    entries.push([next, G.T('Descartar'), true]);
    entries.forEach(([id, verb, discard], i) => {
      const it = G.Items.BY[id];
      const el = document.createElement('div');
      el.className = 'card' + (discard ? ' evo' : '');
      if (it.rarity && it.rarity !== 'common') el.style.borderColor = G.Items.RARITY[it.rarity].color;
      el.innerHTML = `<div class="ico">${G.Icons.html(id, 36)}</div>
        <div class="txt"><div class="nm">${verb} ${G.T(it.name)}</div><div class="ds">${G.T(it.desc)}</div></div>
        <div class="key">${i + 1}</div>`;
      el.onclick = () => { if (guarded()) return; G.UI.hide('scr-item'); cb(discard ? null : id); };
      box.appendChild(el);
    });
    G.UI.show('scr-item');
    guard(box);
  }

  // ---------------- pausa: ficha de movimientos y mejoras ----------------

  let pauseFocus = null;    // { type:'move', m } | { type:'stat', s, n }
  let pauseTab = 'player';  // 'player' | 'ally' | 'loot' | 'actives'
  let pauseAllyIx = 0;
  let pauseTabsWired = false;

  function megaTierBadge(tier) {
    return `<span class="mega-tier-badge mega-tier-${tier}">${G.T(G.Mega.TIER_NAME[tier])}</span>`;
  }

  function fillLootList(host, items) {
    if (!host) return;
    host.innerHTML = '';
    if (!items || !items.length) {
      host.innerHTML = `<p class="sub center" style="margin:12px 0">${G.T('Aún no ha caído ninguna megapiedra.')}</p>`;
      return;
    }
    for (const st of items) {
      const row = document.createElement('div');
      row.className = 'loot-row';
      row.insertAdjacentHTML('afterbegin', G.Icons.html('megastone:' + st.dex, 36));
      const name = G.Mega.formName(st.dex);
      row.insertAdjacentHTML('beforeend',
        `<div class="loot-row-txt"><b translate="no">${name}</b><small>${megaTierBadge(st.tier)}</small></div>
         <b class="gold">×${st.n}</b>`);
      host.appendChild(row);
    }
  }

  function pauseAllies() {
    return (G.RunAllies && G.RunAllies.allies) || [];
  }

  function pauseUnit() {
    const pl = G.Game.player;
    if (pauseTab === 'ally') {
      const a = pauseAllies()[pauseAllyIx];
      if (a) return a;
    }
    return pl;
  }

  function defaultPauseFocus(unit) {
    if (!unit) return null;
    if (unit.dmgMoves && unit.dmgMoves[0]) return { type: 'move', m: unit.dmgMoves[0] };
    if (unit.bufMoves && unit.bufMoves[0]) return { type: 'move', m: unit.bufMoves[0] };
    const stats = Object.keys(unit.statLoad || {}).map(id => G.LevelUp.STATS.find(s => s.id === id)).filter(Boolean);
    if (stats[0]) return { type: 'stat', s: stats[0], n: unit.statLoad[stats[0].id] || 1 };
    return null;
  }

  function paintAllyPick(allies) {
    const pick = $('pause-ally-pick');
    if (!pick) return;
    pick.innerHTML = '';
    allies.forEach((a, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab' + (pauseTab === 'ally' && pauseAllyIx === i ? ' on' : '');
      btn.textContent = (a.mon && a.mon.name ? a.mon.name : 'Ayudante') + ' · ' + (i + 1);
      btn.onclick = () => {
        pauseAllyIx = i;
        pauseFocus = defaultPauseFocus(a);
        G.Audio.sfx('select');
        renderPause();
      };
      pick.appendChild(btn);
    });
  }

  function updatePauseTabsUI(coop) {
    const allies = pauseAllies();
    const showAlly = !coop && allies.length > 0;
    const tabs = $('pause-tabs');
    const pick = $('pause-ally-pick');
    const tp = $('pause-tab-player');
    const ta = $('pause-tab-ally');
    const tl = $('pause-tab-loot');
    const tx = $('pause-tab-actives');
    const showActives = !coop && !!(G.Actives && G.Actives.enabled());
    if (tabs) tabs.classList.remove('hidden');
    if (!showAlly && pauseTab === 'ally') pauseTab = 'player';
    if (!showActives && pauseTab === 'actives') pauseTab = 'player';
    if (tx) {
      tx.textContent = G.T('Ítems activos');
      tx.classList.toggle('hidden', !showActives);
      tx.classList.toggle('on', pauseTab === 'actives');
    }
    if (tp) {
      tp.textContent = G.T('Tu Pokémon');
      tp.classList.toggle('on', pauseTab === 'player');
    }
    if (ta) {
      ta.textContent = G.T('Ayudantes');
      ta.classList.toggle('hidden', !showAlly);
      ta.classList.toggle('on', pauseTab === 'ally');
    }
    if (tl) {
      tl.textContent = G.T('Botín');
      tl.classList.toggle('on', pauseTab === 'loot');
    }
    if (pick) {
      pick.classList.toggle('hidden', pauseTab !== 'ally' || !showAlly);
      if (pauseTab === 'ally' && showAlly) paintAllyPick(allies);
    }
    if (pauseAllyIx >= allies.length) pauseAllyIx = 0;
  }

  function wirePauseTabs() {
    if (pauseTabsWired) return;
    pauseTabsWired = true;
    const tp = $('pause-tab-player');
    const ta = $('pause-tab-ally');
    const tl = $('pause-tab-loot');
    const tx = $('pause-tab-actives');
    if (tx) tx.onclick = () => {
      if (pauseTab === 'actives') return;
      pauseTab = 'actives';
      pauseFocus = null;
      if (G.ActivesUI) G.ActivesUI.resetPause();
      G.Audio.sfx('select');
      renderPause();
    };
    if (tp) tp.onclick = () => {
      if (pauseTab === 'player') return;
      pauseTab = 'player';
      pauseFocus = defaultPauseFocus(G.Game.player);
      G.Audio.sfx('select');
      renderPause();
    };
    if (ta) ta.onclick = () => {
      if (pauseTab === 'ally') return;
      pauseTab = 'ally';
      pauseAllyIx = 0;
      pauseFocus = defaultPauseFocus(pauseAllies()[0]);
      G.Audio.sfx('select');
      renderPause();
    };
    if (tl) tl.onclick = () => {
      if (pauseTab === 'loot') return;
      pauseTab = 'loot';
      pauseFocus = null;
      G.Audio.sfx('select');
      renderPause();
    };
  }

  function showPause(coop = false) {
    $('pause-coop').classList.toggle('hidden', !coop);
    $('btn-quit').textContent = coop ? 'Salir de la partida' : 'Abandonar run';
    pauseTab = 'player';
    pauseAllyIx = 0;
    wirePauseTabs();
    updatePauseTabsUI(coop);
    const unit = pauseUnit();
    pauseFocus = defaultPauseFocus(unit);
    renderPause();
    G.UI.show('scr-pause');
  }

  function wirePause(onResume, onQuit) {
    $('btn-resume').onclick = onResume;
    $('btn-quit').onclick = onQuit;
  }

  function pauseKey(i) {
    if (pauseTab === 'actives' && G.ActivesUI) { G.ActivesUI.pauseKey(i); return; }
    const unit = pauseUnit();
    if (!unit) return;
    const all = unit.allMoves ? unit.allMoves() : [];
    if (all[i]) { pauseFocus = { type: 'move', m: all[i] }; renderPause(); }
  }

  function pct(n) { return Math.round(n * 100) + '%'; }
  function signedPct(n) {
    const v = Math.round(n * 100);
    return (v > 0 ? '+' : '') + v + '%';
  }
  /** Valor aplicado (tope) en amarillo; el bruto en gris si lo supera. */
  function capAt(applied, raw, atCap, fmt) {
    const a = fmt(applied), r = fmt(raw);
    if (!atCap) return `<b>${a}</b>`;
    if (raw > applied + 1e-6)
      return `<b class="stat-cap">${a}</b> <small class="stat-over">(${r})</small>`;
    return `<b class="stat-cap">${a}</b>`;
  }

  function pauseBaseVal(total, vitBonus) {
    const core = Math.round(total - vitBonus);
    const vit = Math.round(vitBonus);
    const extra = vit > 0 ? ` <b class="stat-cap">(+${vit})</b>` : '';
    return `<b>${core}</b>${extra}`;
  }

  function pauseBaseMulVal(total, vitBonus) {
    const core = total - vitBonus;
    const fmt = v => '×' + v.toFixed(2);
    const extra = vitBonus > 1e-6 ? ` <b class="stat-cap">(+${fmt(vitBonus)})</b>` : '';
    return `<b>${fmt(core)}</b>${extra}`;
  }

  function paintRun(pl) {
    const box = $('pause-run');
    if (!box) return;
    if (!pl) { box.innerHTML = ''; return; }
    const vb = G.Vitamins ? G.Vitamins.stackBonus(pl) : {};
    const baseTitle = G.T ? G.T('Stats base') : 'Stats base';
    const overviewTitle = G.T ? G.T('Visión general') : 'Visión general';
    const baseCells = [
      ['PS', pauseBaseVal(pl.maxHp, vb.hp)],
      ['Ataque', pauseBaseMulVal(pl.basePa != null ? pl.basePa : pl.baseAtk, vb.atk)],
      ['Defensa', pauseBaseVal(pl.df || 75, vb.df)],
      ['At. Esp.', pauseBaseMulVal(pl.baseSa != null ? pl.baseSa : pl.baseAtk, vb.sa)],
      ['Def. Esp.', pauseBaseVal(pl.sd || 75, vb.sd)],
      ['Velocidad', pauseBaseVal(pl.baseSpd, vb.spd)]
    ];
    const MAG0 = 78;
    const spdB = pl.spdMul * (1 + pl.buffs.spd.n * pl.buffs.spd.amount);
    const rawR = pl.reductionRaw, capR = pl.reduction;
    const defMon = { df: pl.df, sd: pl.sd };
    const fis = 1 - G.Stats.taken(defMon, 'physical'), esp = 1 - G.Stats.taken(defMon, 'special');
    const guardPct = v => (v >= 0 ? '−' : '+') + Math.round(Math.abs(v) * 100) + ' %';
    const cells = [
      ['Vida', `<b>${Math.round(pl.hp)} / ${Math.round(pl.maxHp)}</b>`],
      ['Regeneración', `<b>${pl.regen.toFixed(1)}/s</b>`],
      ['Ataque', `<b>×${pl.atkFor({ cat: 'physical' }).toFixed(2)}</b>`],
      ['At. Esp.', `<b>×${pl.atkFor({ cat: 'special' }).toFixed(2)}</b>`],
      ['Defensa', `<b>${pl.df || 75}</b> <small class="stat-over">${guardPct(fis)} físico</small>`],
      ['Def. Esp.', `<b>${pl.sd || 75}</b> <small class="stat-over">${guardPct(esp)} especial</small>`],
      ['Daño', `<b>${signedPct(pl.atk / pl.baseAtk - 1)}</b>`],
      ['Velocidad', `<b>${signedPct(spdB - 1)}</b>`],
      ['Recarga', `<b>${signedPct((G.Mastery ? G.Mastery.cdMulFor(pl) : Math.max(0.25, pl.cdMul || 1)) - 1)}</b>`],
      ['Reducción', capAt(capR, rawR, capR >= 0.8 - 1e-9, pct)],
      ['Área', `<b>${signedPct(pl.radiusMul - 1)}</b>`],
      ['Proyectiles', `<b>+${pl.countAdd | 0}</b>`],
      ['Impulso', `<b>${signedPct((pl.shotSpdMul || 1) - 1)}</b>`],
      ['Imán', `<b>${signedPct(pl.magnet / MAG0 - 1)}</b>`],
      ['Experiencia', `<b>${signedPct(pl.xpMul - 1)}</b>`],
      ['Crítico', `<b>${pct(pl.critChance || 0)}</b>`],
      ['Pokémonedas', `<b>${signedPct((pl.coinMul || 1) - 1)}</b>`]
    ];
    if (G.Mastery && G.DB && G.DB.save) {
      const dex = G.DB.save.partner, M = G.Mastery;
      const n = M.killsOf(dex);
      const row = (type, sec) => {
        const pm = M.progressMarks(dex, sec);
        if (!pm) return;
        const nm = G.U.TYPE_NAME[type] || type;
        const label = sec ? G.T('Maestría secundaria') + ' ' + nm : 'Maestría ' + nm;
        const next = pm.count >= M.MAX_MEDALS ? 0 : pm.marks[pm.count];
        cells.push([label, next
          ? `<b>${pm.count}/${M.MAX_MEDALS} · ${n.toLocaleString('es')} / ${next.toLocaleString('es')}</b>`
          : `<b>${G.Icons.html(sec ? 'medalSec' : 'medal3', 14)} ${pm.count}/${M.MAX_MEDALS}</b>`]);
      };
      const t0 = (pl.masteryType || (pl.mon.types && pl.mon.types[0]));
      if (t0) row(t0, false);
      const secT = M.secTypeOf(dex);
      if (secT) row(secT, true);
    }
    const BUFF = { atk: 'ATK', patk: 'AT', satk: 'AE', spd: 'VEL', def: 'DEF', regen: 'REG' };
    const buffs = Object.keys(BUFF).filter(k => pl.buffs[k] && pl.buffs[k].n > 0)
      .map(k => `<span>${BUFF[k]} ×${pl.buffs[k].n} · ${(pl.buffs[k].t || 0).toFixed(1)} s</span>`).join('');
    const types = pl.buffs && pl.buffs.typeBoost
      ? Object.keys(pl.buffs.typeBoost).filter(t => pl.buffs.typeBoost[t] > 0)
        .map(t => `<span>${G.U.TYPE_NAME[t] || t} +${Math.round(pl.buffs.typeBoost[t] * 100)}%</span>`).join('')
      : '';
    box.innerHTML =
      `<div class="pause-section-hdr">${baseTitle}</div>`
      + baseCells.map(([k, v]) => `<div class="pause-base-cell"><span>${G.T ? G.T(k) : k}</span>${v}</div>`).join('')
      + `<div class="pause-section-hdr pause-section-gap">${overviewTitle}</div>`
      + cells.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join('')
      + ((buffs || types) ? `<div class="pause-run-buffs">${buffs}${types}</div>` : '');
  }

  function paintAllyRun(a, boxEl) {
    const box = boxEl || $('pause-run');
    if (!box) return;
    if (!a) { box.innerHTML = ''; return; }
    const st = G.U.playStats(a.mon, false, a.iv, false);
    const baseTitle = G.T ? G.T('Stats base') : 'Stats base';
    const overviewTitle = G.T ? G.T('Visión general') : 'Visión general';
    const baseCells = [
      ['PS', `<b>${Math.round(st.hp)}</b>`],
      ['Ataque', `<b>×${(st.pa != null ? st.pa : st.atk).toFixed(2)}</b>`],
      ['Defensa', `<b>${st.df || 75}</b>`],
      ['At. Esp.', `<b>×${(st.sa != null ? st.sa : st.atk).toFixed(2)}</b>`],
      ['Def. Esp.', `<b>${st.sd || 75}</b>`],
      ['Velocidad', `<b>${Math.round(st.spd)}</b>`]
    ];
    const spdB = a.spdMul * (1 + a.buffs.spd.n * a.buffs.spd.amount);
    const allyEff = (G.Trainer.run && G.Trainer.run.allyEff) || 0.50;
    const cdMul = G.Mastery && a.masteryOn ? G.Mastery.cdMulFor(a) : Math.max(0.25, a.cdMul || 1);
    const cells = [
      ['Nivel', `<b>${a.level}</b> <small class="stat-over">XP ${Math.round(a.xp)} / ${Math.round(a.xpNext)}</small>`],
      ['Ataque', `<b>×${a.atkFor({ cat: 'physical' }).toFixed(2)}</b>`],
      ['At. Esp.', `<b>×${a.atkFor({ cat: 'special' }).toFixed(2)}</b>`],
      ['Velocidad', `<b>${signedPct(spdB - 1)}</b>`],
      ['Recarga', `<b>${signedPct(cdMul - 1)}</b>`],
      ['Área', `<b>${signedPct(a.radiusMul - 1)}</b>`],
      ['Proyectiles', `<b>+${a.countAdd | 0}</b>`],
      ['Impulso', `<b>${signedPct((a.shotSpdMul || 1) - 1)}</b>`],
      ['Eficiencia', `<b>${pct(allyEff)}</b>`]
    ];
    if (a.allyRarity && G.AllyTraits) {
      cells.push(['Rareza', `<b>${G.I18n ? G.I18n.t(G.AllyTraits.rarityName(a.allyRarity.r)) : G.AllyTraits.rarityName(a.allyRarity.r)}</b>`]);
    }
    if (a.allyTraits && a.allyTraits.length && G.AllyTraits) {
      cells.push(['Vínculos', `<b>${a.allyTraits.map(id => G.AllyTraits.name(id)).join(' · ')}</b>`]);
    }
    const BUFF = { atk: 'ATK', patk: 'AT', satk: 'AE', spd: 'VEL', def: 'DEF', regen: 'REG' };
    const buffs = Object.keys(BUFF).filter(k => a.buffs[k] && a.buffs[k].n > 0)
      .map(k => `<span>${BUFF[k]} ×${a.buffs[k].n} · ${(a.buffs[k].t || 0).toFixed(1)} s</span>`).join('');
    const types = a.buffs && a.buffs.typeBoost
      ? Object.keys(a.buffs.typeBoost).filter(t => a.buffs.typeBoost[t] > 0)
        .map(t => `<span>${G.U.TYPE_NAME[t] || t} +${Math.round(a.buffs.typeBoost[t] * 100)}%</span>`).join('')
      : '';
    const name = a.mon && a.mon.name ? a.mon.name : 'Ayudante';
    box.innerHTML =
      `<div class="pause-section-hdr pause-ally-title">${name}</div>`
      + `<div class="pause-section-hdr">${baseTitle}</div>`
      + baseCells.map(([k, v]) => `<div class="pause-base-cell"><span>${G.T ? G.T(k) : k}</span>${v}</div>`).join('')
      + `<div class="pause-section-hdr pause-section-gap">${overviewTitle}</div>`
      + cells.map(([k, v]) => `<div><span>${G.T ? G.T(k) : k}</span>${v}</div>`).join('')
      + ((buffs || types) ? `<div class="pause-run-buffs">${buffs}${types}</div>` : '');
  }

  function renderPause() {
    const pl = G.Game.player;
    const slotsEl = $('pause-slots');
    const sheetEl = $('pause-sheet');
    const hintEl = $('pause-loadout-hint');
    const runEl = $('pause-run');
    const bodyEl = document.querySelector('#scr-pause .pause-body');
    const coopOpen = !$('pause-coop').classList.contains('hidden');
    updatePauseTabsUI(coopOpen);
    const actMode = pauseTab === 'actives' && !!G.ActivesUI;
    const lootMode = pauseTab === 'loot' || actMode;
    if (runEl) runEl.classList.toggle('hidden', lootMode);
    if (bodyEl) bodyEl.classList.toggle('loot-only', lootMode);
    if (sheetEl) sheetEl.classList.toggle('hidden', lootMode);
    if (actMode) {
      if (slotsEl) G.ActivesUI.renderPauseTab(slotsEl, hintEl);
      return;
    }
    if (lootMode) {
      if (hintEl) hintEl.textContent = G.T('Megapiedras caídas en esta run.');
      if (slotsEl) {
        slotsEl.className = 'pause-loot';
        fillLootList(slotsEl, G.Mega && G.Mega.runLoot ? G.Mega.runLoot() : []);
      }
      return;
    }
    if (!pl) {
      paintRun(null);
      slotsEl.innerHTML = '';
      sheetEl.innerHTML = '<p class="ph">No hay partida.</p>';
      return;
    }
    const unit = pauseUnit() || pl;
    if (pauseTab === 'ally' && unit !== pl) paintAllyRun(unit);
    else paintRun(pl);
    if (hintEl) {
      hintEl.textContent = G.T(pauseTab === 'ally' && unit !== pl
        ? 'Elige un ayudante y toca un movimiento.'
        : 'Toca un movimiento o una mejora para verlo.');
    }
    const groups = pauseTab === 'ally' && unit !== pl
      ? [
        ['Ataques', unit.dmgMoves, unit.maxDmg, 'dmg'],
        ['Potenciadores', unit.bufMoves, unit.maxBuf, 'buf']
      ]
      : [
        ['Ataques', unit.dmgMoves, unit.maxDmg, 'dmg'],
        ['Potenciadores', unit.bufMoves, unit.maxBuf, 'buf'],
        ['Mejoras', Object.keys(unit.statLoad).map(id => G.LevelUp.STATS.find(s => s.id === id)).filter(Boolean), unit.maxStat, 'stat']
      ].concat(unit.items ? [['Objetos', unit.items.map(id => G.Items.BY[id]).filter(Boolean), unit.maxItems, 'held']] : []);
    slotsEl.innerHTML = '';
    slotsEl.className = 'pause-groups';
    for (const [title, items, cap, kind] of groups) {
      const sec = document.createElement('section');
      sec.className = 'pause-group';
      sec.innerHTML = `<h3>${title} · ${items.length}/${cap}</h3>`;
      const row = document.createElement('div');
      row.className = 'pause-slots';
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'pause-slot empty';
        empty.textContent = 'Vacío';
        row.appendChild(empty);
      }
      items.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        if (kind === 'held') {
          const rar = G.Items.RARITY[it.rarity] || G.Items.RARITY.common;
          btn.className = 'pause-mv';
          btn.title = G.T(it.desc);
          btn.innerHTML = `<div class="ico" style="background:${rar.color}33">${G.Icons.html(it.id, 24)}</div>
            <div><div class="nm">${G.T(it.name)}</div><small>${G.T(rar.name)}</small></div>`;
          btn.onclick = () => { G.Audio.sfx('select'); if (hintEl) hintEl.textContent = G.T(it.name) + ': ' + G.T(it.desc); };
        } else if (kind === 'stat') {
          const n = unit.statLoad[it.id] || 1;
          const sel = pauseFocus && pauseFocus.type === 'stat' && pauseFocus.s.id === it.id;
          btn.className = 'pause-mv' + (sel ? ' sel' : '');
          btn.innerHTML = `<div class="ico" style="background:#8fa3c433">${G.Icons.html(it.icon, 24)}</div>
            <div><div class="nm">${it.title}</div><small>×${n}${it.max ? '/' + it.max : ''}</small></div>`;
          btn.onclick = () => { pauseFocus = { type: 'stat', s: it, n }; G.Audio.sfx('select'); renderPause(); };
        } else {
          const m = it;
          const colr = G.U.TYPE_COLOR[m.type];
          const sel = pauseFocus && pauseFocus.type === 'move' && pauseFocus.m === m;
          btn.className = 'pause-mv' + (sel ? ' sel' : '');
          btn.innerHTML = `<div class="ico" style="background:${colr}33">${G.Icons.html('move:' + m.id, 24)}</div>
            <div><div class="nm">${m.name}</div><small>Nv.${m.lvl}${m.evolved ? ' · Evo' : ''}</small></div>`;
          btn.onclick = () => { pauseFocus = { type: 'move', m }; G.Audio.sfx('select'); renderPause(); };
        }
        row.appendChild(btn);
      });
      sec.appendChild(row);
      slotsEl.appendChild(sec);
    }
    paintSheet(sheetEl, unit, pauseFocus, pauseTab === 'ally' && unit !== pl);
  }

  let previewFocus = null, previewAlly = null, previewCbs = null;

  function fillLoadout(unit, slotsEl, sheetEl, focus, setFocus, redraw, allyMode) {
    if (!slotsEl || !unit) return;
    const groups = allyMode
      ? [
        ['Ataques', unit.dmgMoves, unit.maxDmg, 'dmg'],
        ['Potenciadores', unit.bufMoves, unit.maxBuf, 'buf']
      ]
      : [
        ['Ataques', unit.dmgMoves, unit.maxDmg, 'dmg'],
        ['Potenciadores', unit.bufMoves, unit.maxBuf, 'buf'],
        ['Mejoras', Object.keys(unit.statLoad).map(id => G.LevelUp.STATS.find(s => s.id === id)).filter(Boolean), unit.maxStat, 'stat']
      ];
    slotsEl.innerHTML = '';
    slotsEl.className = 'pause-groups';
    for (const [title, items, cap, kind] of groups) {
      const sec = document.createElement('section');
      sec.className = 'pause-group';
      sec.innerHTML = `<h3>${title} · ${items.length}/${cap}</h3>`;
      const row = document.createElement('div');
      row.className = 'pause-slots';
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'pause-slot empty';
        empty.textContent = 'Vacío';
        row.appendChild(empty);
      }
      items.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        if (kind === 'stat') {
          const n = unit.statLoad[it.id] || 1;
          const sel = focus && focus.type === 'stat' && focus.s.id === it.id;
          btn.className = 'pause-mv' + (sel ? ' sel' : '');
          btn.innerHTML = `<div class="ico" style="background:#8fa3c433">${G.Icons.html(it.icon, 24)}</div>
            <div><div class="nm">${it.title}</div><small>×${n}${it.max ? '/' + it.max : ''}</small></div>`;
          btn.onclick = () => { setFocus({ type: 'stat', s: it, n }); G.Audio.sfx('select'); redraw(); };
        } else {
          const m = it;
          const colr = G.U.TYPE_COLOR[m.type];
          const sel = focus && focus.type === 'move' && focus.m === m;
          btn.className = 'pause-mv' + (sel ? ' sel' : '');
          btn.innerHTML = `<div class="ico" style="background:${colr}33">${G.Icons.html('move:' + m.id, 24)}</div>
            <div><div class="nm">${m.name}</div><small>Nv.${m.lvl}${m.evolved ? ' · Evo' : ''}</small></div>`;
          btn.onclick = () => { setFocus({ type: 'move', m }); G.Audio.sfx('select'); redraw(); };
        }
        row.appendChild(btn);
      });
      sec.appendChild(row);
      slotsEl.appendChild(sec);
    }
    paintSheet(sheetEl, unit, focus, allyMode);
  }

  function renderPreview() {
    if (!previewAlly) return;
    paintAllyRun(previewAlly, $('ap-run'));
    fillLoadout(previewAlly, $('ap-slots'), $('ap-sheet'), previewFocus,
      f => { previewFocus = f; }, renderPreview, true);
  }

  function showAllyPreview({ ally, current, onAccept, onDecline, meta }) {
    previewAlly = ally;
    previewFocus = null;
    previewCbs = { onAccept, onDecline, current: current || [] };
    if (G.AllyCaptureUI && G.AllyCaptureUI.mountReveal) {
      G.AllyCaptureUI.mountReveal($('ap-reveal'), meta || null, ally);
    }
    const swap = $('ap-swap'), accept = $('ap-accept'), decline = $('ap-decline');
    const full = previewCbs.current.length >= 2;
    if (swap) {
      swap.innerHTML = '';
      swap.classList.toggle('hidden', !full);
      if (full) {
        previewCbs.current.forEach((a, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn';
          b.textContent = (G.I18n && G.I18n.f ? G.I18n.f('Sustituir a {x}', a.mon.name) : ('Sustituir a ' + a.mon.name));
          b.onclick = () => { if (!guarded()) allyPreviewSwap(i); };
          swap.appendChild(b);
        });
      }
    }
    if (accept) {
      accept.classList.toggle('hidden', full);
      accept.onclick = () => allyPreviewAccept();
    }
    if (decline) {
      decline.textContent = full ? 'Quedarme con estos dos' : 'Dejarlo ir';
      decline.onclick = () => allyPreviewDecline();
    }
    renderPreview();
    G.UI.show('scr-ally-preview');
    guard($('ap-acts') || $('ap-accept'));
  }

  function allyPreviewAccept() {
    if (guarded() || !previewCbs) return;
    if (previewCbs.current.length >= 2) return;
    const cb = previewCbs.onAccept;
    previewCbs = null; previewAlly = null;
    if (cb) cb(0);
  }
  function allyPreviewDecline() {
    if (guarded() || !previewCbs) return;
    const cb = previewCbs.onDecline;
    previewCbs = null; previewAlly = null;
    if (cb) cb();
  }
  function allyPreviewSwap(i) {
    if (guarded() || !previewCbs) return;
    if (previewCbs.current.length < 2) return;
    const cb = previewCbs.onAccept;
    previewCbs = null; previewAlly = null;
    if (cb) cb(i);
  }

  function paintSheet(el, unit, focus, allyMode) {
    if (!el) return;
    const f = focus !== undefined ? focus : pauseFocus;
    if (!f) {
      el.innerHTML = allyMode
        ? '<p class="ph">Toca un movimiento para verlo.</p>'
        : '<p class="ph">Toca un movimiento o una mejora para verlo.</p>';
      return;
    }
    if (f.type === 'stat') {
      const s = f.s, n = f.n;
      const mech = (s.affects && s.affects.length && G.Moves) ? G.Moves.tagChipsHtml(s.affects) : '';
      el.innerHTML = `
        <div class="sh-top">
          <div class="sh-ico" style="background:#8fa3c433">${G.Icons.html(s.icon, 32)}</div>
          <div>
            <h3>${s.title}</h3>
            <div class="sh-meta">Mejora · ×${n}${s.max ? '/' + s.max : ''}</div>
          </div>
        </div>
        ${mech}
        <p class="sh-desc">${s.desc}</p>`;
      return;
    }
    const m = f.m;
    const s = G.Moves.sheet(m, unit);
    const col = G.U.TYPE_COLOR[s.type];
    const stats = [];
    const cdCap = G.Mastery ? G.Mastery.CD_TIME_MIN : 0.1;
    const cdRaw = s.cd;
    const cdUse = cdRaw > 0 ? Math.max(cdCap, cdRaw) : cdRaw;
    stats.push(['Recarga', capAt(cdUse, cdRaw, cdRaw > 0 && cdRaw <= cdCap + 1e-9, v => v.toFixed(2) + ' s')]);
    if (m.cat) stats.push(['Categoría', `<b>${G.Stats.NAME[m.cat]}</b>`]);
    if (s.dmg) stats.push(['Daño', `<b>${Math.round(s.dmg)}</b>`]);
    if (m.cat) {
      const secs = Math.max(5, (G.Game.st.time || 0) - (m.since || 0));
      stats.push(['Daño total', `<b>${Math.round(m.dealt || 0).toLocaleString('es')}</b>`]);
      stats.push(['DPS', `<b>${Math.round((m.dealt || 0) / secs).toLocaleString('es')}/s</b>`]);
    }
    if (s.countLabel && s.count) stats.push([s.countLabel, `<b>${s.count}</b>`]);
    if (s.radius) stats.push(['Área', `<b>${Math.round(s.radius)}</b>`]);
    if (s.dur) stats.push(['Duración', `<b>${(+s.dur).toFixed(1)} s</b>`]);
    if (s.width) stats.push(['Grosor', `<b>${Math.round(s.width)}</b>`]);
    if (s.hits) stats.push(['Multi-golpe', `<b>${s.hits}</b>`]);
    if (s.pierce) stats.push(['Perforación', `<b>${s.pierce}</b>`]);
    const next = s.evolved ? '' : s.next ? `<p class="sh-next">Siguiente: ${s.next}</p>` : `<p class="sh-next">Nivel máximo</p>`;
    const evo = s.evo ? `<p class="sh-next">${s.evo.ready ? 'Listo para evolucionar' : 'Evoluciona con ' + s.evo.needName}</p>` : '';
    const mech = (s.tags && s.tags.length && G.Moves) ? G.Moves.tagChipsHtml(s.tags) : '';
    el.innerHTML = `
      <div class="sh-top">
        <div class="sh-ico" style="background:${col}33">${G.Icons.html('move:' + m.id, 32)}</div>
        <div>
          <h3>${s.name}</h3>
          <div class="sh-meta">${G.U.TYPE_NAME[s.type]} · ${s.kindName} · Nv.${s.lvl}/${s.maxLvl}${s.evolved ? ' · Evolucionado' : ''}</div>
        </div>
      </div>
      ${mech}
      <p class="sh-desc">${s.desc}</p>
      <div class="pause-stats">${stats.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join('')}</div>
      ${next}${evo}`;
  }

  return { showLevelUp, showEvoPick, reroll, ban: toggleBan, skip, inVitaminPick, showItemChoice, pick, pickReplace, cancelReplace, setWaiting, closeLevelUp, showOver, showAllyReplace, pickAllyReplace, showAllyPreview, allyPreviewAccept, allyPreviewDecline, allyPreviewSwap, wirePause, showPause, pauseKey, refreshPause: () => renderPause() };
})();
