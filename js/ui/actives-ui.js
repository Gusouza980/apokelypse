/* ============ actives-ui.js — interfaz de los ítems activos ============
 *   · barra de huecos en el HUD (teclas 1..N · toque en móvil) y chips de efectos
 *   · pantalla de elección (reutiliza #scr-item): selector del Caramelo Raro,
 *     bolsa llena y Master Ball
 *   · pestaña "Ítems activos" de la pausa (ver y descartar)
 * La lógica está en systems/actives.js y los datos en data/actives.js.
 */
G.ActivesUI = (() => {
  const $ = id => document.getElementById(id);
  const F = (w, s) => G.font(w, s);
  const GAP = 6;

  // ---------------- iconos (12×12, se añaden al catálogo de G.Icons) ----------------
  const ROCK = ['............', '............', '....kkkk....', '..kkbbwwkk..', '.kbbbwwbbbk.', '.kbbwbbbbbk.',
                'kbbbbbbbbbdk', 'kbbbbbbbbddk', 'kbbbbbbbdddk', '.kdddddddddk', '..kkkkkkkk..', '............'];
  const ICONS = {
    act_candy: { pal: { b: '#4fb4ff', w: '#e6f6ff', d: '#2a6fd0' }, rows: [
      '............', '..kk....kk..', '.kwwk..kwwk.', '..kkkkkkkk..', '.kbbbbbbbbk.', 'kbbwwbbbbbdk',
      'kbbwbbbbbbdk', '.kbbbbbbbdk.', '..kkkkkkkk..', '.kwwk..kwwk.', '..kk....kk..', '............'] },
    act_rock_sun: { pal: { b: '#ff9a3d', w: '#ffe0b0', d: '#c05a10' }, rows: ROCK },
    act_rock_rain: { pal: { b: '#4f8fff', w: '#cfe2ff', d: '#2a4fb0' }, rows: ROCK },
    act_rock_sand: { pal: { b: '#d9b36a', w: '#f6e6b8', d: '#a07a30' }, rows: ROCK },
    act_rock_snow: { pal: { b: '#bfe8ff', w: '#ffffff', d: '#7fb0d0' }, rows: ROCK },
    act_lure: { pal: { y: '#ffd23f', w: '#fff3b0', o: '#c08a10', r: '#ff5f6d' }, rows: [
      '....kkkk....', '..kkyyyykk..', '.kyywwyyyyk.', '.kywyyyyyok.', 'kyyyyyrryyok', 'kyyyyrrrryok',
      'kyyyyrrrryok', 'kyyyyyrryyok', '.kyyyyyyyook.', '.kooyyyyook.', '..kkooookk..', '....kkkk....'] },
    act_shield: { pal: { b: '#4fb4ff', w: '#e6f6ff', d: '#2a6fd0' }, rows: [
      '.kkkkkkkkkk.', 'kbbbbwwbbbbk', 'kbbbwwwwbbbk', 'kbbbbwwbbbdk', 'kbbbbbbbbbdk', '.kbbbbbbbdk.',
      '.kbbbbbbbdk.', '..kbbbbbdk..', '...kbbbdk...', '....kbdk....', '.....kk.....', '............'] },
    act_bolt: { pal: { y: '#ffd23f', w: '#fff3b0', o: '#c08a10' }, rows: [
      '......kkkk..', '.....kyyyk..', '....kywyk...', '...kywyk....', '..kyyyyyyk..', '...kkkywyk..',
      '.....kyyk...', '.....kyk....', '....kyk.....', '....kk......', '............', '............'] },
    act_flash: { pal: { y: '#ffe36a', w: '#ffffff' }, rows: [
      '.....kk.....', '....kyyk....', '.k..kyyk..k.', '.kk.kwwk.kk.', '..kkkwwkkk..', 'kyywwwwwwyyk',
      'kyywwwwwwyyk', '..kkkwwkkk..', '.kk.kwwk.kk.', '.k..kyyk..k.', '....kyyk....', '.....kk.....'] },
    act_potion: { pal: { r: '#ff7ad0', w: '#e6ecff', b: '#b07a4a', d: '#c04a98' }, rows: [
      '....kkkk....', '....kbbk....', '....kwwk....', '...kwwwwk...', '..kwrrrrwk..', '.kwrrwrrrwk.',
      '.kwrrrrrrdk.', '.kwrrrrrrdk.', '.kwrrrrrddk.', '..kwwwwwwk..', '...kkkkkk...', '............'] },
    act_magnet: { pal: { r: '#ff5f6d', b: '#4f8fff', w: '#f4f8ff' }, rows: [
      '............', '.kkkk..kkkk.', '.krrk..kbbk.', '.krrk..kbbk.', '.kwwk..kwwk.', '.krrk..kbbk.',
      '.krrk..kbbk.', '.krrrkkbbbk.', '..krrrbbbk..', '...kkkkkk...', '............', '............'] },
    act_master: { pal: { p: '#a64fd8', m: '#ff7ad0', w: '#f4f8ff', d: '#6a2a9a' }, rows: [
      '....kkkk....', '..kkppppkk..', '.kppmppppwk.', 'kppppppppppk', 'kppppppppdpk', 'kkkkkkkkkkkk',
      'kwwwwkkwwwwk', 'kwwwwkkwwwwk', '.kwwwwwwwwk.', '..kkwwwwkk..', '....kkkk....', '............'] }
  };
  for (const k in ICONS) G.Icons.UI[k] = ICONS[k];

  const rc = id => G.ActiveItems.rarityOf(id).color;
  const nm = id => G.T(G.ActiveItems.BY[id].name);
  const ds = id => G.T(G.ActiveItems.BY[id].desc);

  // ---------------- pantalla de elección (#scr-item) ----------------
  const TITLE0 = '¡Un objeto!';
  const SUB0 = 'Elige qué soltar · <kbd>1</kbd> <kbd>2</kbd> …';
  let scr = null;               // { cancel(), at }

  function restoreItemScreen() {
    const box = document.querySelector('#scr-item .box');
    if (!box) return;
    box.querySelector('h2').textContent = TITLE0;
    box.querySelector('.sub').innerHTML = SUB0;
    const cards = $('item-cards');
    if (cards) cards.classList.remove('evo-pick');
    scr = null;
  }

  /**
   * @param o { title, sub (html), cards:[{icon,name,desc,color,evo,onPick}], cancelIx, long }
   * @returns false si no se ha podido parar el juego (el que llama decide qué hacer)
   */
  function openScreen(o) {
    const box = document.querySelector('#scr-item .box');
    const cardsEl = $('item-cards');
    if (!box || !cardsEl || !G.Game.holdChoice()) return false;
    box.querySelector('h2').textContent = o.title;
    box.querySelector('.sub').innerHTML = o.sub;
    cardsEl.innerHTML = '';
    cardsEl.classList.toggle('evo-pick', !!o.long);
    const at = performance.now();
    const close = fn => {
      if (!scr) return;
      scr = null;
      G.UI.hide('scr-item');
      G.Game.releaseChoice();
      restoreItemScreen();
      fn();
    };
    o.cards.forEach((c, i) => {
      const el = document.createElement('div');
      el.className = 'card' + (c.evo ? ' evo' : '');
      if (c.color) el.style.borderColor = c.color;
      el.innerHTML = `<div class="ico">${c.icon}</div><div class="txt"><div class="nm">${c.name}</div><div class="ds">${c.desc}</div></div>` +
        (i < 9 ? `<div class="key">${i + 1}</div>` : '');
      el.onclick = () => {
        if (performance.now() - at < 350) return;       // evita el toque que acaba de abrirla
        close(c.onPick);
      };
      cardsEl.appendChild(el);
    });
    scr = { at, cancel: () => { if (performance.now() - at > 200) close(o.onCancel || (() => {})); } };
    G.UI.show('scr-item');
    G.Audio.sfx('select');
    return true;
  }

  function busy() { return !!scr; }
  function screenOpen() { return !!scr; }
  function cancel() { if (scr) scr.cancel(); }

  /** Caramelo Raro: elige el movimiento al que subir de rareza. */
  function pickMove(moves, cb) {
    const R = G.Rarity;
    const cards = moves.map(m => {
      const t = m.tier | 0, a = R.info(t), b = R.info(t + 1);
      return {
        icon: G.Icons.html('move:' + m.id, 36),
        name: `${m.name} <small>Nv. ${m.lvl}</small>`,
        desc: `<span style="color:${a.color}">${G.T(a.name)}</span> → <span style="color:${b.color}">${G.T(b.name)}</span> · ×${a.mult.toFixed(1)} → ×${b.mult.toFixed(1)}`,
        color: b.color,
        onPick: () => cb(m)
      };
    });
    cards.push({ icon: G.Icons.html('ban', 36), name: G.T('Cancelar'), desc: G.T('No gastar el Caramelo Raro'), onPick: () => {} });
    const ok = openScreen({
      title: G.T('Caramelo Raro'),
      sub: G.T('Elige qué ataque o potenciador sube de rareza') + ' · <kbd>Esc</kbd> ' + G.T('cancelar'),
      cards, long: true, onCancel: () => {}
    });
    if (!ok) G.Spawner.say(G.T('Ahora no puedes usarlo'), 1.8, true);
  }

  /** Bolsa llena: cambia un hueco por el ítem nuevo o descártalo. cb(i) con i>=0 = hueco cambiado, -1 = descartado. */
  function bagFull(id, cb) {
    const pl = G.Game.player;
    const bag = G.Actives.bag(pl);
    const cards = bag.map((s, i) => ({
      icon: G.Icons.html(G.ActiveItems.BY[s.id].icon, 36),
      name: `${G.T('Soltar')} ${nm(s.id)}`, desc: ds(s.id), color: rc(s.id),
      onPick: () => cb(i)
    }));
    cards.push({ icon: G.Icons.html(G.ActiveItems.BY[id].icon, 36), evo: true,
      name: `${G.T('Descartar')} ${nm(id)}`, desc: G.T('Se pierde: no se queda en el suelo.'), color: rc(id),
      onPick: () => cb(-1) });
    const ok = openScreen({
      title: G.T('¡Bolsa llena!'),
      sub: `<span style="color:${rc(id)}">${nm(id)}</span> — ${ds(id)}`,
      cards, long: cards.length > 5, onCancel: () => cb(-1)
    });
    if (!ok) cb(-1);
  }

  /** Master Ball al vencer a un legendario. cb(true) = usarla. */
  function masterBallPrompt(meta, cb) {
    const ok = openScreen({
      title: G.I18n.f('¡Has vencido a {x}!', meta.name),
      sub: meta.owned ? G.T('Ya lo tienes: capturarlo de nuevo te da un vínculo.') : G.T('¿Usas la Master Ball? Captura asegurada.'),
      cards: [
        { icon: G.Icons.html('act_master', 36), evo: true, color: '#ffcb3d',
          name: G.T('Usar la Master Ball'), desc: G.T('Captura al 100%.'), onPick: () => cb(true) },
        { icon: G.Icons.html('ball', 36),
          name: G.T('Guardarla'), desc: G.T('Tirada normal de captura; te quedas con la Master Ball.'), onPick: () => cb(false) }
      ],
      onCancel: () => cb(false)
    });
    if (!ok) cb(false);
  }

  // ---------------- HUD ----------------
  function slotSize(touch) { return touch ? 48 : 44; }

  /** Medidas del grupo de huecos (para el HUD y para el editor de botones). */
  function groupInfo(n, touch, low) {
    const S = slotSize(touch), vertical = !!touch && !low;
    const len = n * S + (n - 1) * GAP;
    return { S, n, vertical, w: vertical ? S : len, h: vertical ? len : S };
  }

  /** Centro por defecto del grupo (sin posición guardada). `bar` = rectángulo de la barra de ataques. */
  function defaultCenter(g, w, h, bar) {
    const sa = G.Touch.safeArea();
    if (g.vertical) return [w - g.S / 2 - 8 - Math.min(44, sa.right), 12 + Math.min(20, sa.top) + 40 + 12 + g.h / 2];
    const cx = bar ? bar.x + bar.w / 2 : w / 2;
    const cy = bar ? bar.y - 30 - g.S / 2 : h - 140;
    return [cx, cy];
  }

  function wrap(ctx, text, maxW) {
    const words = String(text).split(' '), lines = [];
    let line = '';
    for (const wd of words) {
      const t = line ? line + ' ' + wd : wd;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  /** Datos del tooltip de un ítem activo. */
  function activeTip(id) {
    const d = G.ActiveItems.BY[id];
    return { name: d.name, desc: d.desc, color: rc(id), sub: null };
  }
  /** Datos del tooltip de un objeto equipable (data/items.js). */
  function heldTipOf(id) {
    const it = G.Items.BY[id], r = G.Items.RARITY[it.rarity] || G.Items.RARITY.common;
    return { name: it.name, desc: it.desc, color: r.color, sub: r.name };
  }

  function drawTip(ctx, w, h, t, x, y, S, below) {
    ctx.save();
    ctx.font = F(600, 11);
    const lines = wrap(ctx, G.T(t.desc), 210);
    const subH = t.sub ? 14 : 0;
    const bw = 230, bh = 30 + subH + lines.length * 14;
    let bx = G.U.clamp(x + S / 2 - bw / 2, 6, w - bw - 6);
    let by = below ? y + S + 8 : y - bh - 8;
    by = G.U.clamp(by, 6, h - bh - 6);
    G.HUD.roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(8,12,22,.94)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = t.color; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = F(800, 12); ctx.fillStyle = t.color;
    ctx.fillText(G.T(t.name), bx + 10, by + 18);
    if (t.sub) { ctx.font = F(700, 10); ctx.fillStyle = 'rgba(190,205,230,.8)'; ctx.fillText(G.T(t.sub), bx + 10, by + 31); }
    ctx.font = F(600, 11); ctx.fillStyle = 'rgba(230,238,250,.9)';
    lines.forEach((ln, i) => ctx.fillText(ln, bx + 10, by + 33 + subH + i * 14));
    ctx.restore();
  }

  /**
   * Dibuja huecos y chips de efectos. `bar` = { x, y, w, h } de la barra de ataques.
   * Registra un botón táctil por hueco ocupado.
   */
  function draw(ctx, w, h, pl, bar, touch, low) {
    // destello de la Bomba Destello (aunque ya no queden ítems)
    const fa = G.Actives.flashAlpha();
    if (fa > 0) { ctx.save(); ctx.globalAlpha = Math.min(0.85, fa); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
    if (!pl || pl.remote) return;
    const on = G.Actives.enabled();      // en cooperativo los activos no están, pero los objetos equipables sí

    const n = G.Actives.slots(pl);
    const g = groupInfo(n, touch, low);
    const sp = touch && G.Touch.spot('actives');
    const c = sp ? [sp[0] * w, sp[1] * h] : defaultCenter(g, w, h, bar);
    // En escritorio (fila horizontal) se centra el CONJUNTO: objetos equipables + activos.
    const hLen = Math.max(1, pl.maxItems || 1) * g.S + (Math.max(1, pl.maxItems || 1) - 1) * GAP;
    const HGAP = 16;
    let gx;
    if (!g.vertical && on) {
      const total = hLen + HGAP + g.w;
      const x0 = G.U.clamp(c[0] - total / 2, 4, Math.max(4, w - total - 4));
      gx = x0 + hLen + HGAP;
    } else gx = G.U.clamp(c[0] - g.w / 2, 4, Math.max(4, w - g.w - 4));
    const gy = G.U.clamp(c[1] - g.h / 2, 4, Math.max(4, h - g.h - 4));
    const bag = G.Actives.bag(pl);
    const mouse = G.Input.mouse();
    let tip = null;
    const held = heldGeom(pl, g, gx, gy, on);

    ctx.save();
    for (let i = 0; i < (on ? n : 0); i++) {
      const x = gx + (g.vertical ? 0 : i * (g.S + GAP)), y = gy + (g.vertical ? i * (g.S + GAP) : 0);
      const s = bag[i];
      G.HUD.roundRect(ctx, x, y, g.S, g.S, 9);
      if (!s) {
        ctx.fillStyle = 'rgba(10,16,28,.32)'; ctx.fill();
        ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(180,200,230,.35)'; ctx.stroke(); ctx.setLineDash([]);
      } else {
        const col = rc(s.id), def = G.ActiveItems.BY[s.id];
        ctx.fillStyle = 'rgba(10,16,28,.82)'; ctx.fill();
        ctx.lineWidth = 2.4; ctx.strokeStyle = col; ctx.stroke();
        G.Icons.draw(ctx, def.icon, x + (g.S - 36) / 2, y + (g.S - 36) / 2, 36);
        if (touch) G.Touch.addButton(x, y, g.S, g.S, () => G.Actives.use(pl, i), 2);
        else if (mouse.x >= x && mouse.x <= x + g.S && mouse.y >= y && mouse.y <= y + g.S) tip = { id: s.id, x, y };
      }
      if (!touch) {
        ctx.font = F(800, 11); ctx.textAlign = 'left';
        ctx.fillStyle = s ? 'rgba(255,255,255,.95)' : 'rgba(180,200,230,.45)';
        ctx.fillText(String(i + 1), x + 5, y + 13);
      }
    }
    ctx.restore();

    // chips de efectos activos
    const fx = on ? G.Actives.activeEffects(pl) : [];
    const chipOff = 0;
    fx.forEach((e, i) => {
      const cw = 72, ch = 24;
      const x = g.vertical ? gx - cw - 8 - chipOff : gx + g.w / 2 - cw / 2;
      const y = g.vertical ? gy + i * (ch + 4) : gy - 10 - (i + 1) * (ch + 4) + 4;
      const d = G.ActiveItems.BY[e.id];
      ctx.save();
      G.HUD.roundRect(ctx, x, y, cw, ch, 8);
      ctx.fillStyle = 'rgba(10,16,28,.82)'; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = rc(e.id); ctx.stroke();
      // barra de tiempo restante
      ctx.fillStyle = rc(e.id); ctx.globalAlpha = 0.35;
      G.HUD.roundRect(ctx, x, y, cw * G.U.clamp(e.left / e.dur, 0, 1), ch, 8); ctx.fill();
      ctx.globalAlpha = 1;
      G.Icons.draw(ctx, d.icon, x + 3, y + 3, 18);
      ctx.font = F(800, 12); ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
      ctx.fillText(Math.ceil(e.left) + ' s', x + cw - 7, y + 16);
      ctx.restore();
    });

    if (tip) drawTip(ctx, w, h, activeTip(tip.id), tip.x, tip.y, g.S, false);
    drawHeld(ctx, w, h, pl, held, touch, mouse);
  }

  // ---------------- objetos equipables (data/items.js) ----------------
  // Se distinguen de los ítems activos: huecos REDONDOS con aro dorado, sin tecla, con rótulo
  // «Objetos». Se ven siempre (también en cooperativo) y enseñan su efecto al pasar el ratón
  // o al tocarlos en el móvil.
  let heldTipId = null, heldTipUntil = 0;

  /** Dónde va el grupo: a la izquierda de los activos (o en su lugar si no hay activos). */
  function heldGeom(pl, g, gx, gy, on) {
    const n = Math.max(1, pl.maxItems || 1), S = g.S, len = n * S + (n - 1) * GAP;
    let x, y;
    // Móvil (columna de activos a la derecha): fila de objetos justo debajo de la columna.
    if (g.vertical) { x = gx + g.S - len; y = gy + g.h + 24; }
    else { x = on ? gx - 16 - len : gx + g.w / 2 - len / 2; y = gy; }   // con activos: gx ya deja sitio (conjunto centrado)
    x = Math.max(4, x); y = Math.max(20, y);
    return { n, S, vertical: false, len, x, y };
  }

  function drawHeld(ctx, w, h, pl, hg, touch, mouse) {
    const items = pl.items || [];
    const now = performance.now();
    let tip = null;
    ctx.save();
    // rótulo
    ctx.font = F(800, 10); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,210,63,.95)';
    ctx.fillText(G.T('Equipados').toUpperCase(), hg.vertical ? hg.x + hg.S / 2 : hg.x + hg.len / 2, hg.y - 6);
    for (let i = 0; i < hg.n; i++) {
      const x = hg.x + (hg.vertical ? 0 : i * (hg.S + GAP)), y = hg.y + (hg.vertical ? i * (hg.S + GAP) : 0);
      const cx = x + hg.S / 2, cy = y + hg.S / 2, R = hg.S / 2 - 1;
      const id = items[i], it = id && G.Items.BY[id];
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832);
      if (!it) {
        ctx.fillStyle = 'rgba(40,30,10,.3)'; ctx.fill();
        ctx.setLineDash([3, 4]); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,210,63,.45)'; ctx.stroke(); ctx.setLineDash([]);
        continue;
      }
      const rar = G.Items.RARITY[it.rarity] || G.Items.RARITY.common;
      ctx.fillStyle = 'rgba(40,30,10,.9)'; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#ffd23f'; ctx.stroke();                         // aro dorado
      ctx.beginPath(); ctx.arc(cx, cy, R - 3.5, 0, 6.2832);
      ctx.lineWidth = 1.6; ctx.strokeStyle = rar.color; ctx.stroke();                          // aro de rareza
      const ico = hg.S >= 48 ? 30 : 28;
      G.Icons.draw(ctx, id, cx - ico / 2, cy - ico / 2, ico);
      if (touch) {
        G.Touch.addButton(x, y, hg.S, hg.S, () => {
          const same = heldTipId === id && performance.now() < heldTipUntil;
          heldTipId = same ? null : id; heldTipUntil = performance.now() + 4500;
          G.Audio.sfx('select');
        }, 2);
      } else if (G.Input.mouse && (mouse.x - cx) ** 2 + (mouse.y - cy) ** 2 <= R * R) tip = { id, x, y };
    }
    ctx.restore();
    if (tip) drawTip(ctx, w, h, heldTipOf(tip.id), tip.x, tip.y, hg.S, false);
    else if (touch && heldTipId && now < heldTipUntil && items.includes(heldTipId)) {
      const i = items.indexOf(heldTipId);
      const x = hg.x + (hg.vertical ? 0 : i * (hg.S + GAP)), y = hg.y + (hg.vertical ? i * (hg.S + GAP) : 0);
      drawTip(ctx, w, h, heldTipOf(heldTipId), x, y, hg.S, hg.vertical);
    }
  }

  // ---------------- pestaña de la pausa ----------------
  let sel = 0, confirmIx = -1, confirmTimer = 0;

  function renderPauseTab(host, hint) {
    const pl = G.Game.player;
    if (!pl || !host) return;
    const n = G.Actives.slots(pl);
    const bag = G.Actives.bag(pl);
    sel = G.U.clamp(sel, 0, n - 1);
    if (hint) hint.textContent = G.I18n.f('Usa los ítems con 1–{x} en partida. Aquí puedes descartarlos.', n);
    host.className = 'pause-actives';
    let slots = '';
    for (let i = 0; i < n; i++) {
      const s = bag[i];
      slots += `<button type="button" class="act-slot${i === sel ? ' sel' : ''}${s ? '' : ' empty'}" data-i="${i}"${s ? ` style="--rc:${rc(s.id)}"` : ''}>` +
        (s ? G.Icons.html(G.ActiveItems.BY[s.id].icon, 36) : '') + `<i>${i + 1}</i></button>`;
    }
    const cur = bag[sel];
    let detail;
    if (cur) {
      const d = G.ActiveItems.BY[cur.id], r = G.ActiveItems.rarityOf(cur.id);
      detail = `<div class="act-detail" style="--rc:${r.color}">
        <div class="act-ico">${G.Icons.html(d.icon, 48)}</div>
        <div class="act-txt"><b>${nm(cur.id)}</b><span class="act-rar" style="color:${r.color}">${G.T(r.name)}</span>
        <p>${ds(cur.id)}</p></div>
        <button type="button" class="btn small act-discard${confirmIx === sel ? ' danger' : ''}" id="act-discard">${confirmIx === sel ? G.T('¿Seguro?') : G.T('Descartar')}</button></div>`;
    } else {
      detail = `<div class="act-detail empty"><p>${bag.some(Boolean) ? G.T('Hueco vacío') : G.T('Aún no tienes ítems. Los sueltan élites, invasiones y legendarios de grieta.')}</p></div>`;
    }
    host.innerHTML = `<div class="act-grid">${slots}</div>${detail}`;
    host.querySelectorAll('.act-slot').forEach(b => {
      b.onclick = () => { sel = +b.dataset.i; confirmIx = -1; G.Audio.sfx('select'); G.RunUI.refreshPause(); };
    });
    const dBtn = $('act-discard');
    if (dBtn) dBtn.onclick = () => discardSel();
  }

  const tabOn = () => { const t = $('pause-tab-actives'); return !!t && t.classList.contains('on'); };

  function discardSel() {
    const pl = G.Game.player;
    if (!tabOn() || !pl || !G.Actives.bag(pl)[sel]) return;
    if (confirmIx !== sel) {
      confirmIx = sel;
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => { confirmIx = -1; G.RunUI.refreshPause(); }, 3000);
      G.Audio.sfx('click');
    } else {
      clearTimeout(confirmTimer);
      confirmIx = -1;
      G.Actives.discard(pl, sel);
    }
    G.RunUI.refreshPause();
  }

  /** Teclas de la pausa (aba de ítems): 1..N elige hueco; Supr / X descarta. */
  function pauseKey(i) {
    const pl = G.Game.player;
    if (!pl || i >= G.Actives.slots(pl)) return;
    sel = i; confirmIx = -1;
    G.RunUI.refreshPause();
  }
  function resetPause() { sel = 0; confirmIx = -1; clearTimeout(confirmTimer); }

  return {
    busy, screenOpen, cancel, restoreItemScreen, openScreen, pickMove, bagFull, masterBallPrompt,
    draw, groupInfo, defaultCenter, renderPauseTab, pauseKey, discardSel, resetPause
  };
})();
