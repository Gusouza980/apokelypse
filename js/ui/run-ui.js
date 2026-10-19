/* ============ run-ui.js — cartas de nivel, pausa y fin de run ============ */
G.RunUI = (() => {
  const $ = G.UI.$;
  let offers = null, offerCb = null, coopMode = false;
  let needSecond = false, firstIdx = -1, banMode = false;

  function hintKeys(n) {
    const ks = [1, 2, 3, 4].slice(0, n).map(i => '<kbd>' + i + '</kbd>').join(' ');
    $('lvl-hint').innerHTML = 'Elige una recompensa · ' + ks;
  }

  /** @param coop  en grupo: tras elegir, se queda esperando a los demás */
  function restoreLvlTitle() {
    const h = document.querySelector('#scr-levelup h2');
    if (h) h.innerHTML = '¡Nivel <span id="lvl-num">2</span>!';
  }

  function showLevelUp(level, list, cb, coop = false) {
    restoreLvlTitle();
    offerCb = cb; coopMode = coop;
    firstIdx = -1;
    needSecond = Math.random() < ((G.Trainer.run && G.Trainer.run.double) || 0) && list.length >= 2;
    $('lvl-num').textContent = level;
    $('lvl-wait').textContent = '';
    $('lvl-wait').classList.toggle('hidden', !coop);
    $('lvl-second').classList.add('hidden');
    $('cards').classList.remove('done');
    banMode = false;
    hintKeys(list.length);
    renderCards(list);
    $('lvl-reroll').onclick = reroll;
    if ($('lvl-ban')) $('lvl-ban').onclick = toggleBan;
    G.UI.show('scr-levelup');
  }

  /** Cambiar las cartas: 1 gratis por run + los de Mejoras + tokens de jefe. */
  function rerollsLeft() {
    const p = G.Game.player;
    const extra = (p && p.rerollBonus || 0) + ((G.Trainer.run && G.Trainer.run.rerolls) || 0) + (p && p.rerollTok || 0);
    return p ? Math.max(0, 1 + extra - (p.rerolls || 0)) : 0;
  }

  /** Vetos: los de Mejoras + tokens de jefe (sin el gratis del cambio). */
  function bansLeft() {
    const p = G.Game.player;
    return p ? Math.max(0, (p.banBonus || 0) + (p.banTok || 0) - (p.bans || 0)) : 0;
  }

  function refreshActions() {
    const can = !!(offers && firstIdx < 0);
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
    $('cards').classList.toggle('ban-pick', banMode && showBan);
  }

  function reroll() {
    if (!offers || firstIdx >= 0 || rerollsLeft() <= 0) return;
    const p = G.Game.player;
    p.rerolls = (p.rerolls || 0) + 1;
    banMode = false;
    G.Audio.sfx('select');
    const list = G.LevelUp.offer(p, G.Trainer.cardCount());
    needSecond = Math.random() < ((G.Trainer.run && G.Trainer.run.double) || 0) && list.length >= 2;
    hintKeys(list.length);
    renderCards(list);
  }

  function toggleBan() {
    if (G.Game.state !== 'levelup' || !offers || firstIdx >= 0 || bansLeft() <= 0 || offers.length <= 1) return;
    banMode = !banMode;
    G.Audio.sfx('select');
    if (banMode) {
      const ks = [1, 2, 3, 4].slice(0, offers.length).map(i => '<kbd>' + i + '</kbd>').join(' ');
      $('lvl-hint').innerHTML = 'Toca una carta para vetarla · ' + ks;
    } else hintKeys(offers.length);
    refreshActions();
  }

  function banCard(i) {
    if (G.Game.state !== 'levelup' || !offers || !offers[i] || firstIdx >= 0 || bansLeft() <= 0 || offers.length <= 1) return;
    const p = G.Game.player;
    p.bans = (p.bans || 0) + 1;
    G.Audio.sfx('select');
    const next = offers.slice();
    next.splice(i, 1);
    banMode = false;
    if (needSecond && next.length < 2) needSecond = false;
    hintKeys(next.length);
    renderCards(next);
  }

  function renderCards(list) {
    offers = list;
    $('cards').classList.remove('evo-pick');
    refreshActions();
    const box = $('cards');
    box.innerHTML = '';
    list.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'card';
      const tag = c.type === 'new'
        ? `<span class="tag-chip" style="background:${c.color}">Nuevo · ${c.tag}</span>`
        : c.type === 'up' || c.type === 'evo'
          ? `<span class="tag-chip" style="background:${c.color}">${c.tag}</span>`
          : `<span class="tag-chip" style="background:${c.color === '#ffd23f' ? '#ffd23f' : '#9fb1c9'}">${c.tag}</span>`;
      if (c.type === 'evo') el.classList.add('evo');
      el.innerHTML =
        `<div class="ico" style="background:${c.color}33">${G.Icons.html(c.icon, 32)}</div>
         <div class="txt"><div class="nm">${c.title} ${tag}</div><div class="ds">${c.desc}</div></div>
         <div class="key">${i + 1}</div>`;
      el.dataset.sfx = 'none';             // el juego pone su propio sonido al elegir
      el.onclick = () => pick(i);
      box.appendChild(el);
    });
  }

  function pick(i) {
    if (banMode) { banCard(i); return; }
    if (!offers || !offers[i] || i === firstIdx) return;
    const c = offers[i];
    if (needSecond && firstIdx < 0) {
      firstIdx = i;
      banMode = false;
      $('cards').querySelectorAll('.card').forEach((el, j) => { if (j === i) el.classList.add('picked'); });
      $('lvl-reroll').classList.add('hidden');
      if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
      $('cards').classList.remove('ban-pick');
      $('lvl-second').classList.remove('hidden');
      offerCb(c, false);
      return;
    }
    const cb = offerCb;
    offers = null; offerCb = null;
    banMode = false;
    $('lvl-reroll').classList.add('hidden');
    if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
    $('cards').classList.remove('ban-pick');
    $('lvl-second').classList.add('hidden');
    if (coopMode) {
      // Se queda la carta elegida a la vista mientras eligen los demás.
      $('cards').querySelectorAll('.card').forEach((el, j) => el.classList.toggle('picked', j === i || j === firstIdx));
      $('cards').classList.add('done');
    } else G.UI.hide('scr-levelup');
    cb(c, true);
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
    firstIdx = -1; needSecond = false; banMode = false;
    $('cards').classList.remove('done', 'evo-pick', 'ban-pick');
    $('lvl-second').classList.add('hidden');
    if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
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
    firstIdx = -1;
    needSecond = false;
    banMode = false;
    $('lvl-hint').textContent = '¿En qué evoluciona ' + fromName + '?';
    $('lvl-reroll').classList.add('hidden');
    if ($('lvl-ban')) $('lvl-ban').classList.add('hidden');
    $('cards').classList.remove('ban-pick');
    $('lvl-wait').classList.add('hidden');
    $('lvl-second').classList.add('hidden');
    offers = dexes.map(d => {
      const p = G.DEX_BY[d];
      return { dex: d, type: 'poke', title: p.name, desc: G.UI.typeChips(p.types), color: G.U.TYPE_COLOR[p.types[0]] };
    });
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
      el.querySelector('.ico').appendChild(G.UI.spriteCanvas(c.dex, 46, 40, { scale: 1, lively: true }));
      el.onclick = () => pick(i);
      box.appendChild(el);
    });
    G.UI.show('scr-levelup');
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

  function showOver(r, onBack) {
    $('over-title').textContent = r.pvp ? (r.pvp.won ? '¡Has ganado!' : 'Has sido eliminado')
      : r.won ? '¡Has ganado!' : r.dead ? 'Has caído…' : 'Run terminada';
    const winBits = [];
    if (r.won && r.winInfo) {
      if (r.winInfo.arceus) winBits.push('¡Has conseguido a Arceus!');
      if (r.winInfo.unlocked) winBits.push(r.winInfo.unlocked + ' desbloqueado.');
    }
    const winLine = winBits.length
      ? `<div style="grid-column:1/-1;text-align:center" class="gold">${winBits.join(' · ')}</div>` : '';
    $('over-stats').innerHTML = `
      ${r.diff ? `<div style="grid-column:1/-1"><span>Dificultad</span><b>${r.diff}</b></div>` : ''}
      <div><span>Tiempo</span><b>${G.U.mmss(r.time)}</b></div>
      <div><span>Nivel</span><b>${r.level}</b></div>
      <div><span>Derrotados</span><b>${r.kills}</b></div>
      <div><span>Jefes</span><b>${r.bosses}</b></div>
      ${r.judge ? `<div style="grid-column:1/-1"><span>Ante Arceus</span><b class="gold">${G.U.mmss(r.judge.time)} · ${r.judge.bosses} ${r.judge.bosses === 1 ? 'legendario' : 'legendarios'}</b></div>` : ''}
      <div style="grid-column:1/-1"><span>Pokémonedas ganadas</span>
        <b class="gold"><span class="coin"></span> +${r.coins}</b>
        <div style="font-size:12px;color:var(--muted)">${r.breakdown}</div></div>
      ${r.t1 || r.t10 ? `<div style="grid-column:1/-1"><span>Tickets del gacha</span><b>
        ${r.t1 ? G.Icons.html('ticket', 22) + ' +' + r.t1 + ' ' : ''}${r.t10 ? G.Icons.html('ticket10', 22) + ' +' + r.t10 + ' ×10' : ''}</b></div>` : ''}
      <div style="grid-column:1/-1"><span>Movimientos</span><b style="font-size:15px">
        ${r.moves.map(m => `${G.Icons.html('move:' + m.id, 16)} ${m.name} Nv.${m.lvl}`).join(' · ') || '—'}</b></div>
      ${r.caught && r.caught.length ? `<div style="grid-column:1/-1" class="caught"><span>${G.Icons.html('shiny', 12)} Shinies conseguidos</span>
        <div class="caught-row" id="over-caught"></div></div>` : ''}
      ${winLine}
      ${r.record ? '<div style="grid-column:1/-1;text-align:center" class="gold">¡Nuevo récord de tiempo!</div>' : ''}
      ${askSupport(r) ? `<div class="support-ask" id="over-ask" style="grid-column:1/-1">
        <button class="x" type="button" aria-label="Cerrar">×</button>
        <p>¿Te está gustando PokéSurvivor? Lo hago yo solo y los servidores cuestan dinero. Si quieres, puedes ayudarme a mantenerlo en línea.</p>
        <a class="btn small gold" href="${G.Funding.url}" target="_blank" rel="noopener">${G.Icons.html('heart', 14)} Apoyar en Ko-fi</a>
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
    G.UI.show('scr-over');
  }

  /** Has encontrado un objeto llevando ya otro: ¿con cuál te quedas? */
  function showItemChoice(cur, next, cb) {
    const box = $('item-cards');
    box.innerHTML = '';
    [[cur, 'Quedarme con'], [next, 'Cambiar a']].forEach(([id, verb], i) => {
      const it = G.Items.BY[id];
      const el = document.createElement('div');
      el.className = 'card' + (i === 1 ? ' evo' : '');
      el.innerHTML = `<div class="ico">${G.Icons.html(id, 36)}</div>
        <div class="txt"><div class="nm">${verb} ${it.name}</div><div class="ds">${it.desc}</div></div>
        <div class="key">${i + 1}</div>`;
      el.onclick = () => { G.UI.hide('scr-item'); cb(id); };
      box.appendChild(el);
    });
    G.UI.show('scr-item');
  }

  // ---------------- vínculo: qué movimientos se fusionan ----------------

  let bond = null;          // { opt, cb, first, list }

  /**
   * @param opt  pl.bondOptions(): 'add' (uno suelto al grupo) o 'pair' (dos sueltos, en dos pasos)
   * @param cb   recibe la lista de movimientos que se juntan
   */
  function showBond(opt, cb, skip) {
    bond = { opt, cb, skip, first: null, list: [] };
    $('bond-back').onclick = bondBack;
    if ($('bond-later')) $('bond-later').onclick = skipBond;
    renderBond();
    G.UI.show('scr-bond');
  }

  function renderBond() {
    const { opt, first } = bond;
    const names = ms => ms.map(m => m.name).join(' + ');
    const step2 = opt.mode === 'pair' && first;
    $('bond-sub').textContent = opt.mode === 'add' ? 'Elige qué movimiento se une a ' + names(opt.group)
      : step2 ? '¿Con cuál unes ' + first.name + '?' : 'Elige el primer movimiento que vas a unir';
    $('bond-back').classList.toggle('hidden', !step2);
    bond.list = step2 ? opt.loose.filter(m => m !== first) : opt.loose;
    const box = $('bond-cards');
    box.innerHTML = '';
    bond.list.forEach((m, i) => {
      const col = G.U.TYPE_COLOR[m.type];
      const desc = opt.mode === 'add' ? 'Se lanzará a la vez que ' + names(opt.group) + '.'
        : step2 ? 'Se lanzará a la vez que ' + first.name + '. Queda un hueco libre.'
        : m.desc || '';
      const el = document.createElement('div');
      el.className = 'card' + (opt.mode === 'add' || step2 ? ' bond' : '');
      el.innerHTML =
        `<div class="ico" style="background:${col}33">${G.Icons.html('move:' + m.id, 32)}</div>
         <div class="txt"><div class="nm">${m.name} <span class="tag-chip" style="background:${col}">Nv.${m.lvl}</span></div><div class="ds">${desc}</div></div>
         <div class="key">${i + 1}</div>`;
      el.dataset.sfx = 'none';
      el.onclick = () => pickBond(i);
      box.appendChild(el);
    });
  }

  function pickBond(i) {
    if (!bond || !bond.list[i]) return;
    const m = bond.list[i];
    if (bond.opt.mode === 'pair' && !bond.first) {
      bond.first = m;
      G.Audio.sfx('select');
      renderBond();
      return;
    }
    const picked = bond.opt.mode === 'add' ? [m] : [bond.first, m];
    const cb = bond.cb;
    bond = null;
    G.UI.hide('scr-bond');
    cb(picked);
  }

  function bondBack() {
    if (!bond) return;
    bond.first = null;
    renderBond();
  }

  function skipBond() {
    if (!bond) return;
    const skip = bond.skip;
    bond = null;
    G.UI.hide('scr-bond');
    if (skip) skip();
  }

  // ---------------- pausa: ficha y edición de huecos / vínculos ----------------

  let pausePick = null;     // { kind: 'move', m } | { kind: 'slot', i }
  let pauseFocus = null;    // movimiento cuya ficha se muestra

  function showPause(coop = false) {
    $('pause-coop').classList.toggle('hidden', !coop);
    $('btn-quit').textContent = coop ? 'Salir de la partida' : 'Abandonar run';
    pausePick = null;
    const pl = G.Game.player;
    pauseFocus = pl && pl.slots[pl.active] && pl.slots[pl.active][0] || null;
    renderPause();
    G.UI.show('scr-pause');
  }

  function wirePause(onResume, onQuit) {
    $('btn-resume').onclick = onResume;
    $('btn-quit').onclick = onQuit;
  }

  function pauseKey(i) {
    const pl = G.Game.player;
    if (!pl || !pl.slots[i]) return;
    onPauseSlot(i);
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

  function paintRun(pl) {
    const box = $('pause-run');
    if (!box) return;
    if (!pl) { box.innerHTML = ''; return; }
    const MAG0 = 78;
    const spdB = pl.spdMul * (1 + pl.buffs.spd.n * pl.buffs.spd.amount);
    const rawR = pl.reductionRaw, capR = pl.reduction;
    const cells = [
      ['Vida', `<b>${Math.round(pl.hp)} / ${Math.round(pl.maxHp)}</b>`],
      ['Regeneración', `<b>${pl.regen.toFixed(1)}/s</b>`],
      ['Daño', `<b>${signedPct(pl.atk / pl.baseAtk - 1)}</b>`],
      ['Velocidad', `<b>${signedPct(spdB - 1)}</b>`],
      ['Recarga', `<b>${signedPct(pl.cdMul - 1)}</b>`],
      ['Reducción', capAt(capR, rawR, capR >= 0.8 - 1e-9, pct)],
      ['Área', `<b>${signedPct(pl.radiusMul - 1)}</b>`],
      ['Proyectiles', `<b>+${pl.countAdd | 0}</b>`],
      ['Imán', `<b>${signedPct(pl.magnet / MAG0 - 1)}</b>`],
      ['Experiencia', `<b>${signedPct(pl.xpMul - 1)}</b>`],
      ['Crítico', `<b>${pct(pl.critChance || 0)}</b>`],
      ['Pokémonedas', `<b>${signedPct((pl.coinMul || 1) - 1)}</b>`]
    ];
    const BUFF = { atk: 'ATK', spd: 'VEL', def: 'DEF', regen: 'REG' };
    const buffs = Object.keys(BUFF).filter(k => pl.buffs[k] && pl.buffs[k].n > 0)
      .map(k => `<span>${BUFF[k]} ×${pl.buffs[k].n} · ${pl.buffs[k].t.toFixed(1)} s</span>`).join('');
    box.innerHTML = cells.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join('')
      + (buffs ? `<div class="pause-run-buffs">${buffs}</div>` : '');
  }

  function renderPause() {
    const pl = G.Game.player;
    const bar = $('pause-bondbar');
    const slotsEl = $('pause-slots');
    const sheetEl = $('pause-sheet');
    if (!pl) {
      paintRun(null);
      bar.innerHTML = '';
      slotsEl.innerHTML = '';
      sheetEl.innerHTML = '<p class="ph">No hay partida.</p>';
      return;
    }
    paintRun(pl);
    const n = pl.bonds | 0;
    bar.className = 'pause-bondbar' + (n ? '' : ' idle');
    bar.innerHTML = n
      ? `<div><b>Vínculos listos: ${n}</b><small>Toca dos movimientos sueltos para unirlos, o uno suelto y un grupo.</small></div>`
      : `<div><b>Sin vínculos pendientes</b><small>Toca un movimiento para verlo. Toca otro para cambiarlo de hueco. Un grupo y un hueco vacío para separar.</small></div>`;

    slotsEl.innerHTML = '';
    for (let i = 0; i < pl.maxMoves; i++) {
      const g = pl.slots[i];
      const col = document.createElement('div');
      const pickedSlot = pausePick && pausePick.kind === 'slot' && pausePick.i === i;
      col.className = 'pause-slot' + (i === pl.active ? ' on' : '') + (g && g.length > 1 ? ' bond' : '') +
        (!g ? ' empty' : '') + (pickedSlot ? ' pick' : '');
      const tag = g && g.length > 1 ? '<span>Vínculo · ' + g.length + '</span>' : '<span>' + (g ? 'Suelto' : 'Vacío') + '</span>';
      col.innerHTML = `<div class="pause-slot-k"><b>${i + 1}</b>${tag}</div>`;
      col.onclick = e => { if (e.target === col || e.target.closest('.pause-slot-k')) onPauseSlot(i); };
      if (g) {
        for (const m of g) {
          const colr = G.U.TYPE_COLOR[m.type];
          const btn = document.createElement('button');
          btn.type = 'button';
          const sel = pausePick && pausePick.kind === 'move' && pausePick.m === m;
          btn.className = 'pause-mv' + (sel ? ' sel' : '');
          btn.innerHTML = `<div class="ico" style="background:${colr}33">${G.Icons.html('move:' + m.id, 24)}</div>
            <div><div class="nm">${m.name}</div><small>Nv.${m.lvl}${m.evolved ? ' · Evo' : ''}</small></div>`;
          btn.onmouseenter = () => { pauseFocus = m; paintSheet($('pause-sheet'), pl); };
          btn.onclick = ev => { ev.stopPropagation(); onPauseMove(m); };
          col.appendChild(btn);
        }
      }
      slotsEl.appendChild(col);
    }
    paintSheet(sheetEl, pl);
  }

  function paintSheet(el, pl) {
    const m = pauseFocus;
    if (!m) {
      el.innerHTML = '<p class="ph">Toca un movimiento para ver daño, recarga, proyectiles y área.</p>';
      return;
    }
    const s = G.Moves.sheet(m, pl);
    const col = G.U.TYPE_COLOR[s.type];
    const stats = [];
    const cdRaw = s.cd, cdCap = 0.05;
    const cdUse = cdRaw > 0 ? Math.max(cdCap, cdRaw) : cdRaw;
    stats.push(['Recarga', capAt(cdUse, cdRaw, cdRaw > 0 && cdRaw <= cdCap + 1e-9, v => v.toFixed(2) + ' s')]);
    if (s.dmg) stats.push(['Daño', `<b>${Math.round(s.dmg)}</b>`]);
    if (s.countLabel && s.count) stats.push([s.countLabel, `<b>${s.count}</b>`]);
    if (s.radius) stats.push(['Área', `<b>${Math.round(s.radius)}</b>`]);
    if (s.pierce) stats.push(['Perforación', `<b>${s.pierce}</b>`]);
    const g = pl.slots.find(x => x.includes(m));
    const canSplit = g && g.length > 1 && pl.slots.length < pl.maxMoves;
    const next = s.evolved ? '' : s.next ? `<p class="sh-next">Siguiente: ${s.next}</p>` : `<p class="sh-next">Nivel máximo</p>`;
    const evo = s.evo ? `<p class="sh-next">${s.evo.ready ? 'Listo para evolucionar a ' + s.evo.name : 'Evoluciona a ' + s.evo.name + ' con ' + s.evo.needName}</p>` : '';
    el.innerHTML = `
      <div class="sh-top">
        <div class="sh-ico" style="background:${col}33">${G.Icons.html('move:' + m.id, 32)}</div>
        <div>
          <h3>${s.name}</h3>
          <div class="sh-meta">${G.U.TYPE_NAME[s.type]} · ${s.kindName} · Nv.${s.lvl}/${s.maxLvl}${s.evolved ? ' · Evolucionado' : ''}</div>
        </div>
      </div>
      <p class="sh-desc">${s.desc}</p>
      <div class="pause-stats">${stats.map(([k, v]) => `<div><span>${k}</span>${v}</div>`).join('')}</div>
      ${next}${evo}
      <div class="sh-acts">${canSplit ? '<button type="button" class="btn small" id="pause-split">Separar del vínculo</button>' : ''}</div>`;
    const sp = el.querySelector('#pause-split');
    if (sp) sp.onclick = () => {
      if (pl.split(m)) { pausePick = null; G.Audio.sfx('select'); renderPause(); }
      else G.UI.toast('Necesitas un hueco libre para separar.');
    };
  }

  function onPauseMove(m) {
    const pl = G.Game.player;
    pauseFocus = m;
    if (!pausePick) { pausePick = { kind: 'move', m }; G.Audio.sfx('select'); renderPause(); return; }
    if (pausePick.kind === 'move' && pausePick.m === m) { pausePick = null; renderPause(); return; }
    if (pausePick.kind === 'slot') {
      const dest = pl.slots[pausePick.i];
      const src = pl.slots.find(s => s.includes(m));
      if (!dest) {
        if (src && src.length > 1) pl.split(m);
      } else if (dest.includes(m)) {
        pausePick = { kind: 'move', m };
      } else {
        applyMoveToGroup(pl, m, dest);
      }
      pausePick = null;
      G.Audio.sfx('select');
      renderPause();
      return;
    }
    applyMovePair(pl, pausePick.m, m);
    pausePick = null;
    G.Audio.sfx('select');
    renderPause();
  }

  function onPauseSlot(i) {
    const pl = G.Game.player;
    const dest = pl.slots[i];
    if (!pausePick) {
      if (dest && dest[0]) pauseFocus = dest[0];
      pausePick = { kind: 'slot', i };
      G.Audio.sfx('select');
      renderPause();
      return;
    }
    if (pausePick.kind === 'slot') {
      if (pausePick.i !== i) pl.swapSlots(pausePick.i, i);
      pausePick = null;
      G.Audio.sfx('select');
      renderPause();
      return;
    }
    const m = pausePick.m;
    const src = pl.slots.find(s => s.includes(m));
    if (!dest) {
      if (src && src.length > 1) {
        if (!pl.split(m)) G.UI.toast('Necesitas un hueco libre para separar.');
      }
    } else if (!dest.includes(m)) {
      applyMoveToGroup(pl, m, dest);
    }
    pausePick = null;
    G.Audio.sfx('select');
    renderPause();
  }

  function applyMovePair(pl, a, b) {
    const ga = pl.slots.find(s => s.includes(a));
    const gb = pl.slots.find(s => s.includes(b));
    if (!ga || !gb) return;
    if (ga === gb) { pl.swapMoves(a, b); return; }
    const join = (ga.length === 1 && gb.length === 1 && pl.bonds > 0) ||
      (ga.length === 1 && gb.length > 1 && gb.length < G.Player.BOND_MAX && pl.bonds > 0) ||
      (gb.length === 1 && ga.length > 1 && ga.length < G.Player.BOND_MAX && pl.bonds > 0);
    if (join) {
      if (ga.length === 1 && gb.length === 1) pl.fuse([a, b]);
      else if (ga.length === 1) pl.fuse([a], gb);
      else pl.fuse([b], ga);
      return;
    }
    if (ga.length > 1 && gb.length > 1 && gb.length < G.Player.BOND_MAX) { pl.moveToGroup(a, gb); return; }
    pl.swapMoves(a, b);
  }

  function applyMoveToGroup(pl, m, dest) {
    const src = pl.slots.find(s => s.includes(m));
    if (!src || src === dest) return;
    if (src.length === 1 && dest.length < G.Player.BOND_MAX && pl.bonds > 0) pl.fuse([m], dest);
    else if (src.length > 1 && dest.length === 1 && pl.bonds > 0 && dest.length < G.Player.BOND_MAX) pl.fuse(dest.slice(), src);
    else if (src.length > 1 && dest.length > 1 && dest.length < G.Player.BOND_MAX) pl.moveToGroup(m, dest);
    else if (src.length === 1 && dest.length === 1) pl.swapSlots(pl.slots.indexOf(src), pl.slots.indexOf(dest));
    else pl.swapMoves(m, dest[0]);
  }

  return { showLevelUp, showEvoPick, reroll, ban: toggleBan, showItemChoice, showBond, pickBond, bondBack, skipBond, pick, setWaiting, closeLevelUp, showOver, wirePause, showPause, pauseKey };
})();
