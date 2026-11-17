/* ============ traits.js — passivas por Pokémon (gacha + un hueco) ============
 * Cada especie colecciona Traits al salir en el gacha (30 %). Antes de la
 * run eliges cuáles lleva (1 hueco; la maestría de tipo abre hasta 4).
 */
G.Traits = (() => {
  const CHANCE = 0.30;
  const LEGPOW_ID = 'legpow:0';
  const LEGPOW_CHANCE = 0.30;
  const RARITY = ['Común', 'Inusual', 'Raro', 'Épico', 'Legendario'];
  const RARITY_W = [58, 26, 12, 4, 1];
  const TYPES = () => Object.keys(G.U.TYPE_NAME);

  /** vals[r] = número crudo (0.04 = +4 %; hp y slots en unidades). */
  const FAM = [
    { id: 'hp',       min: 0, vals: [6, 10, 16, 24, 36],           name: 'Emblema Vital {x}',                    desc: '+{x} de vida.' },
    { id: 'atk',      min: 0, vals: [0.04, 0.06, 0.09, 0.13, 0.20], name: 'Emblema del Puño {x}',                 desc: '+{x}% de daño.' },
    { id: 'spd',      min: 0, vals: [0.03, 0.05, 0.07, 0.10, 0.15], name: 'Emblema del Corredor {x}',             desc: '+{x}% de velocidad.' },
    { id: 'typeAtk',  min: 0, type: 1, vals: [0.08, 0.12, 0.16, 0.22, 0.32], name: 'Emblema del {x} {x}',         desc: '+{x}% de daño de tipo {x}.' },
    { id: 'typeDef',  min: 0, type: 1, vals: [0.08, 0.12, 0.16, 0.22, 0.32], name: 'Emblema frente al {x} {x}',   desc: '-{x}% de daño recibido de tipo {x}.' },
    { id: 'cdr',      min: 1, vals: [null, 0.04, 0.06, 0.09, 0.14], name: 'Emblema de los Reflejos {x}',          desc: '-{x}% de recarga.' },
    { id: 'area',     min: 1, vals: [null, 0.06, 0.10, 0.15, 0.22], name: 'Emblema de la Onda {x}',               desc: '+{x}% de área de ataque.' },
    { id: 'xp',       min: 2, vals: [null, null, 0.10, 0.15, 0.22], name: 'Emblema del Aprendiz {x}',             desc: '+{x}% de experiencia.' },
    { id: 'coins',    min: 2, vals: [null, null, 0.10, 0.15, 0.22], name: 'Emblema de la Fortuna {x}',            desc: '+{x}% de Pokémonedas.' },
    { id: 'dr',       min: 2, vals: [null, null, 0.04, 0.06, 0.10], name: 'Emblema de la Coraza {x}',             desc: '+{x}% de reducción de daño.' },
    { id: 'shotSlow', min: 2, vals: [null, null, 0.08, 0.12, 0.18], name: 'Emblema del Lodo {x}',                 desc: '-{x}% de velocidad de los proyectiles enemigos.' },
    { id: 'tickets',  min: 3, vals: [null, null, null, 0.12, 0.20], name: 'Emblema del Ticket {x}',               desc: '+{x}% de tickets.' },
    { id: 'tokens',   min: 3, vals: [null, null, null, 0.08, 0.12], name: 'Emblema del Sorteo {x}',               desc: '+{x}% de tokens de cambio y veto.' },
    { id: 'double',   min: 3, vals: [null, null, null, 0.05, 0.10], name: 'Emblema Doble {x}',                    desc: '+{x}% de elegir dos cartas.' },
    { id: 'crit',     min: 3, vals: [null, null, null, 0.04, 0.08], name: 'Emblema Crítico {x}',                  desc: '+{x}% de críticos.' },
    { id: 'slotDmg',  min: 4, vals: [null, null, null, null, 1],    name: 'Emblema del Arsenal {x}',              desc: '+1 hueco de ataque.' },
    { id: 'slotBuf',  min: 4, vals: [null, null, null, null, 1],    name: 'Emblema del Aura {x}',                 desc: '+1 hueco de potenciador.' },
    { id: 'slotStat', min: 4, vals: [null, null, null, null, 1],    name: 'Emblema del Saco {x}',                 desc: '+1 hueco de mejora.' },
    { id: 'shots',    min: 4, vals: [null, null, null, null, 1],    name: 'Emblema de la Andanada {x}',           desc: '+1 proyectil.' },
    { id: 'shiny',    min: 4, vals: [null, null, null, null, 0.2 / 4096], name: 'Emblema Brillante {x}',          desc: '+0,2/4096 de shiny salvaje.' },
    { id: 'reflect',  min: 4, vals: [null, null, null, null, 0.08], name: 'Emblema del Espejo {x}',               desc: 'Devuelve el 8% del daño recibido.' },
    { id: 'homing',   min: 4, vals: [null, null, null, null, 2.2],  name: 'Emblema Teledirigido {x}',             desc: 'Tus proyectiles persiguen al enemigo.' },
    { id: 'legpow',   min: 0, vals: [0.20],                          name: 'Poder Legendario',                     desc: '+20 % a los stats base. Solo legendarios.' }
  ];
  const BY = {};
  for (const f of FAM) BY[f.id] = f;
  let forceId = null;

  function root(dex) { return G.Evo ? G.Evo.rootOf(+dex) : +dex; }
  function slotsOf(dex) {
    if (G.Mastery && dex) return G.Mastery.slotsOf(dex);
    return 1;
  }
  function rarityName(r) { return RARITY[r] || RARITY[0]; }
  function pct(v) { return Math.round(v * 100); }

  function makeId(fam, type, r) { return type ? fam + ':' + type + ':' + r : fam + ':' + r; }

  function parse(id) {
    if (!id || typeof id !== 'string') return null;
    const p = id.split(':');
    let fam, type = null, r;
    if (p.length === 3) { fam = p[0]; type = p[1]; r = +p[2]; }
    else if (p.length === 2) { fam = p[0]; r = +p[1]; }
    else return null;
    const f = BY[fam];
    if (!f || r < f.min || r > 4 || f.vals[r] == null) return null;
    if (f.type && (!type || !G.U.TYPE_NAME[type])) return null;
    if (!f.type && type) return null;
    return { id, fam: f, type, r, v: f.vals[r] };
  }

  function pickRarity() {
    let t = 0;
    for (const w of RARITY_W) t += w;
    let x = Math.random() * t;
    for (let i = 0; i < RARITY_W.length; i++) { x -= RARITY_W[i]; if (x <= 0) return i; }
    return 0;
  }

  function roll() {
    if (forceId) { const t = parse(forceId); forceId = null; return t; }
    if (Math.random() >= CHANCE) return null;
    const r = pickRarity();
    const pool = FAM.filter(f => f.id !== 'legpow' && f.min <= r && f.vals[r] != null);
    const f = G.U.pick(pool);
    const type = f.type ? G.U.pick(TYPES()) : null;
    return parse(makeId(f.id, type, r));
  }

  function name(id) {
    const t = typeof id === 'string' ? parse(id) : id;
    if (!t) return '';
    if (t.fam.id === 'legpow') return G.I18n.t(t.fam.name);
    const rare = G.I18n.t(rarityName(t.r));
    if (t.fam.type) return G.I18n.f(t.fam.name, G.I18n.t(G.U.TYPE_NAME[t.type]), rare);
    return G.I18n.f(t.fam.name, rare);
  }

  function desc(id) {
    const t = typeof id === 'string' ? parse(id) : id;
    if (!t) return '';
    const f = t.fam;
    if (f.id === 'hp') return G.I18n.f(f.desc, t.v);
    if (f.id === 'legpow' || f.id === 'shiny' || f.id === 'reflect' || f.id === 'homing' || f.id.indexOf('slot') === 0 || f.id === 'shots') return G.I18n.t(f.desc);
    if (f.type) return G.I18n.f(f.desc, pct(t.v), G.I18n.t(G.U.TYPE_NAME[t.type]));
    return G.I18n.f(f.desc, pct(t.v));
  }

  function grant(save, dex, id) {
    if (!save || !parse(id)) return false;
    const d = root(dex);
    const mon = G.DEX_BY[d];
    if (typeof id === 'string' && id.indexOf('legpow') === 0 && (!mon || !mon.leg)) return false;
    save.ptraitOwn = save.ptraitOwn || {};
    const bag = save.ptraitOwn[d] = save.ptraitOwn[d] || {};
    if (bag[id]) return false;
    bag[id] = true;
    save.ptraitSel = save.ptraitSel || {};
    const n = slotsOf(d);
    let sel = save.ptraitSel[d];
    if (!Array.isArray(sel)) sel = save.ptraitSel[d] = [];
    while (sel.length < n) sel.push(null);
    const empty = sel.findIndex(x => !x);
    if (empty >= 0) sel[empty] = id;
    return true;
  }

  function emptyMods() {
    return { hp: 0, atk: 0, spd: 0, cdr: 0, area: 0, xp: 0, coins: 0, dr: 0, shotSlow: 0,
      tickets: 0, tokens: 0, double: 0, crit: 0, slotDmg: 0, slotBuf: 0, slotStat: 0,
      shots: 0, shiny: 0, reflect: 0, homing: 0, legpow: 0, typeAtk: {}, typeDef: {} };
  }

  function mods(ids) {
    const m = emptyMods();
    for (const id of ids || []) {
      const t = parse(id);
      if (!t) continue;
      const k = t.fam.id;
      if (k === 'typeAtk') m.typeAtk[t.type] = (m.typeAtk[t.type] || 0) + t.v;
      else if (k === 'typeDef') m.typeDef[t.type] = (m.typeDef[t.type] || 0) + t.v;
      else m[k] = (m[k] || 0) + t.v;
    }
    return m;
  }

  /** Tras capturar un legendario en grieta: 30 % Poder Legendario (si no lo tienes), si no pool normal. */
  function rollOnLegendary(save, dex) {
    const d = root(dex);
    const mon = G.DEX_BY[d];
    if (!mon || !mon.leg) return roll();
    const bag = (save && save.ptraitOwn && save.ptraitOwn[d]) || {};
    if (!bag[LEGPOW_ID] && Math.random() < LEGPOW_CHANCE) return parse(LEGPOW_ID);
    return roll();
  }

  function applyLegpow(pl, mul) {
    if (!pl || !mul) return;
    const k = 1 + mul;
    pl.maxHp = Math.round(pl.maxHp * k);
    pl.hp = Math.min(pl.maxHp, Math.round(pl.hp * k));
    pl.baseAtk = Math.round(pl.baseAtk * k * 100) / 100;
    pl.basePa = Math.round(pl.basePa * k * 100) / 100;
    pl.baseSa = Math.round(pl.baseSa * k * 100) / 100;
    pl.baseSpd = Math.round(pl.baseSpd * k);
    pl.df = Math.round(pl.df * k);
    pl.sd = Math.round(pl.sd * k);
  }

  function apply(pl, ids) {
    if (!pl) return;
    const m = mods(ids);
    if (m.hp) { pl.maxHp += m.hp; pl.hp = Math.min(pl.maxHp, pl.hp + m.hp); }
    if (m.atk) pl.atkMul *= (1 + m.atk);
    if (m.spd) pl.spdMul *= (1 + m.spd);
    if (m.cdr) pl.cdMul *= (1 - m.cdr);
    if (m.area) pl.radiusMul *= (1 + m.area);
    if (m.xp) pl.xpMul *= (1 + m.xp);
    if (m.coins) pl.coinMul *= (1 + m.coins);
    if (m.dr) pl.dmgReduce = Math.min(0.7, (pl.dmgReduce || 0) + m.dr);
    if (m.crit) pl.critChance = (pl.critChance || 0) + m.crit;
    if (m.shots) pl.countAdd = (pl.countAdd || 0) + m.shots;
    if (m.slotDmg) pl.maxDmg += m.slotDmg;
    if (m.slotBuf) pl.maxBuf += m.slotBuf;
    if (m.slotStat) pl.maxStat += m.slotStat;
    pl.traitAtkType = m.typeAtk;
    pl.traitDefType = m.typeDef;
    pl.traitHoming = m.homing;
    pl.traitReflect = m.reflect;
    pl.traitShotSlow = m.shotSlow;
    pl.traitTokens = m.tokens;
    if (m.legpow) applyLegpow(pl, m.legpow);
    if (G.Trainer && G.Trainer.run) {
      if (m.tickets) G.Trainer.run.ticketMul = (G.Trainer.run.ticketMul || 1) * (1 + m.tickets);
      if (m.shiny) G.Trainer.run.shinyBonus = (G.Trainer.run.shinyBonus || 0) + m.shiny;
      if (m.double) G.Trainer.run.double = (G.Trainer.run.double || 0) + m.double;
    }
  }

  function chipHtml(id, dup) {
    const t = parse(id);
    if (!t) return '';
    return `<div class="trait-chip r${t.r + 1}" tabindex="0">`
      + `<b>${name(t)}</b>${dup ? '<i>Ya lo tienes</i>' : ''}`
      + `<span class="trait-tip">${desc(t)}</span></div>`;
  }

  function bindChip(root) {
    if (!root) return;
    root.querySelectorAll('.trait-chip').forEach(el => {
      el.onclick = e => { e.stopPropagation(); el.classList.toggle('open'); };
    });
  }

  let traitOverlay = null;
  let traitPickDex = 0;
  let traitPickSlot = 0;
  let traitPickDraft = '';
  let traitPickMount = null;

  function ensureTraitOverlay() {
    if (traitOverlay) return traitOverlay;
    const T = s => G.I18n.t(s);
    traitOverlay = document.createElement('div');
    traitOverlay.id = 'trait-modal-overlay';
    traitOverlay.className = 'trait-modal-overlay hidden';
    traitOverlay.innerHTML = `
      <div class="box trait-modal" role="dialog" aria-modal="true">
        <header class="row between trait-modal-head">
          <h3 id="trait-modal-title">Trait</h3>
          <button type="button" class="btn small ghost" id="trait-modal-close">${T('Cerrar')}</button>
        </header>
        <div class="trait-modal-body">
          <div class="trait-modal-list" id="trait-modal-list"></div>
          <button type="button" class="btn gold trait-modal-confirm" id="trait-modal-confirm">${T('Confirmar')}</button>
        </div>
      </div>`;
    traitOverlay.addEventListener('click', e => { if (e.target === traitOverlay) closeTraitPicker(); });
    traitOverlay.querySelector('#trait-modal-close').onclick = () => {
      if (G.Audio) G.Audio.sfx('select');
      closeTraitPicker();
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && traitOverlay && !traitOverlay.classList.contains('hidden')) closeTraitPicker();
    });
    document.body.appendChild(traitOverlay);
    return traitOverlay;
  }

  function closeTraitPicker() {
    if (traitOverlay) traitOverlay.classList.add('hidden');
    traitPickDex = 0;
    traitPickMount = null;
  }

  function traitOptsForSlot(dex, slot) {
    const own = G.DB.traitsOwn(dex);
    const sel = G.DB.traitsSel(dex);
    const ids = Object.keys(own).filter(parse).sort((a, b) => {
      const pa = parse(a), pb = parse(b);
      return pa.r - pb.r || name(a).localeCompare(name(b));
    });
    const used = new Set(sel.filter((id, j) => id && j !== slot));
    return [{ id: '', label: G.I18n.t('Ninguna'), text: '', r: -1 }].concat(
      ids.filter(id => !used.has(id) || id === (sel[slot] || '')).map(id => {
        const t = parse(id);
        return { id, label: name(id), text: desc(id), r: t ? t.r : 0 };
      })
    );
  }

  function paintTraitModalList() {
    const list = traitOverlay && traitOverlay.querySelector('#trait-modal-list');
    if (!list) return;
    const opts = traitOptsForSlot(traitPickDex, traitPickSlot);
    list.innerHTML = opts.map(o => {
      const on = traitPickDraft === o.id;
      const rc = o.r >= 0 ? ' r' + (o.r + 1) : '';
      const ds = o.text ? `<span class="ds">${o.text}</span>` : '';
      return `<button type="button" class="trait-modal-opt${rc}${on ? ' on' : ''}" data-pick="${o.id}">
        <b translate="no">${o.label}</b>${ds}</button>`;
    }).join('');
    list.querySelectorAll('.trait-modal-opt').forEach(b => {
      b.onclick = () => {
        traitPickDraft = b.getAttribute('data-pick') ?? '';
        list.querySelectorAll('.trait-modal-opt').forEach(x => {
          const v = x.getAttribute('data-pick') ?? '';
          x.classList.toggle('on', v === traitPickDraft);
        });
        if (G.Audio) G.Audio.sfx('select');
      };
    });
  }

  function openTraitPicker(dex, slot, mountEl) {
    ensureTraitOverlay();
    traitPickDex = dex;
    traitPickSlot = slot;
    traitPickMount = mountEl;
    const sel = G.DB.traitsSel(dex);
    traitPickDraft = sel[slot] || '';
    const n = slotsOf(dex);
    const title = traitOverlay.querySelector('#trait-modal-title');
    title.textContent = n > 1 ? 'Trait ' + (slot + 1) : 'Trait';
    paintTraitModalList();
    traitOverlay.querySelector('#trait-modal-confirm').onclick = () => {
      const mount = traitPickMount;
      const d = traitPickDex;
      const sl = traitPickSlot;
      G.DB.setTraitSlot(d, sl, traitPickDraft || null);
      G.DB.commit();
      if (G.Audio) G.Audio.sfx('confirm');
      closeTraitPicker();
      if (mount) mountSlot(mount, d);
    };
    traitOverlay.classList.remove('hidden');
  }

  function mountSlot(el, dex) {
    if (!el || !G.DB || !G.DB.save) return;
    el.innerHTML = '';
    const n = slotsOf(dex);
    const sel = G.DB.traitsSel(dex);
    const fx = document.createElement('div');
    fx.className = 'trait-fx';
    function paintFx() {
      const lines = G.DB.traitsSel(dex).filter(Boolean).map(id => desc(id)).filter(Boolean);
      fx.replaceChildren();
      for (const t of lines) {
        const d = document.createElement('div');
        d.textContent = t;
        fx.appendChild(d);
      }
      fx.classList.toggle('hidden', !lines.length);
    }
    const T = s => G.I18n.t(s);
    for (let i = 0; i < n; i++) {
      const cur = sel[i] || '';
      const wrap = document.createElement('div');
      wrap.className = 'trait-slot';
      const row = document.createElement('div');
      row.className = 'trait-slot-row';
      const lab = document.createElement('span');
      lab.className = 'trait-slot-label';
      lab.textContent = n > 1 ? 'Trait ' + (i + 1) : 'Trait';
      const val = document.createElement('b');
      val.className = 'trait-slot-val';
      val.setAttribute('translate', 'no');
      val.textContent = cur ? name(cur) : T('Ninguna');
      const chg = document.createElement('button');
      chg.type = 'button';
      chg.className = 'btn small gold trait-slot-open';
      chg.textContent = T('Cambiar');
      chg.onclick = () => {
        if (G.Audio) G.Audio.sfx('select');
        openTraitPicker(dex, i, el);
      };
      row.append(lab, val, chg);
      wrap.appendChild(row);
      el.appendChild(wrap);
    }
    el.appendChild(fx);
    paintFx();
  }

  return {
    CHANCE, LEGPOW_ID, LEGPOW_CHANCE, RARITY, FAM, parse, roll, rollOnLegendary, grant, name, desc, mods, apply,
    slotsOf, chipHtml, bindChip, mountSlot, rarityName,
    debugForce(id) { forceId = id; }
  };
})();
