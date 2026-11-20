/* ============ layout-ui.js — colocar los botones (móvil) ============
 * Ajustes > Controles > Colocar los botones: se ven los ataques (con el
 * objeto), la pausa y, si es fijo, el joystick, y se arrastran a donde se
 * quiera. Se guarda el centro de cada cosa en proporción a la pantalla
 * (G.Settings 'pad'); lo que no se mueve se queda en su sitio de siempre.
 * El HUD (hud.js) y los joysticks (touch.js) leen esas posiciones.
 * El tamaño de la barra sale de G.HUD.barSize (mismos huecos que en partida).
 */
G.LayoutUI = (() => {
  let el = null, pos = null, moved = null, mode = 'float';

  function dummyPl() {
    return { maxDmg: 2, maxBuf: 2, maxStat: 3, dmgMoves: [], bufMoves: [], statLoad: {}, item: null };
  }
  function barM(w) {
    if (G.HUD && G.HUD.barSize) return G.HUD.barSize(dummyPl(), w);
    return { width: 420, height: 66 };
  }

  /** Medidas del grupo de ítems activos (según huecos de la bolsa y orientación). */
  function actG(w, h) {
    const n = (G.Trainer.current().bagSlots) || 3;
    return G.ActivesUI.groupInfo(n, true, h < 520);
  }

  /** Dónde está cada cosa ahora mismo (centro en px), con lo guardado o lo de siempre. */
  function current(k, w, h) {
    const p = G.Touch.spot(k);
    if (k === 'stick') { const b = G.Touch.stickBase(w, h); return [b.x, b.y]; }
    if (k === 'aim') { const b = G.Touch.aimBase(w, h); return [b.x, b.y]; }
    const sa = G.Touch.safeArea();
    if (k === 'bar') {
      if (p) return [p[0] * w, p[1] * h];
      const m = barM(w);
      return [w / 2, h - m.height - 18 - Math.min(28, sa.bottom) + m.height / 2];
    }
    if (p) return [p[0] * w, p[1] * h];
    if (k === 'actives') {
      const m = barM(w), g = actG(w, h);
      return G.ActivesUI.defaultCenter(g, w, h, { x: w / 2 - m.width / 2, y: h - m.height - 18 - Math.min(28, sa.bottom), w: m.width, h: m.height });
    }
    return [w - 52 - Math.min(44, sa.right) + 20, 12 + Math.min(20, sa.top) + 20];
  }

  /** Lo mismo que hace el HUD para que no se salga de la pantalla. */
  function fit(k, x, y, w, h) {
    if (k === 'bar') {
      const m = barM(w);
      return [G.U.clamp(x, 6 + m.width / 2, Math.max(6 + m.width / 2, w - m.width / 2 - 6)),
              G.U.clamp(y, 24 + m.height / 2, h - m.height / 2 - 6)];
    }
    if (k === 'pause') return [G.U.clamp(x, 24, w - 24), G.U.clamp(y, 30, h - 24)];
    if (k === 'actives') {
      const g = actG(w, h);
      return [G.U.clamp(x, 6 + g.w / 2, Math.max(6 + g.w / 2, w - g.w / 2 - 6)), G.U.clamp(y, 6 + g.h / 2, Math.max(6 + g.h / 2, h - g.h / 2 - 6))];
    }
    const r = G.Touch.R();
    return [G.U.clamp(x, r + 4, w - r - 4), G.U.clamp(y, r + 4, h - r - 4)];
  }

  function group(title, n, extra) {
    const slots = Array.from({ length: n }, () => `<div class="lay-slot${extra || ''}"></div>`).join('');
    return `<div class="lay-group"><span>${title}</span>${slots}</div>`;
  }

  function build() {
    el = document.createElement('section');
    el.id = 'scr-layout';
    el.className = 'scr hidden';
    el.innerHTML = `
      <div class="lay-thing lay-bar" data-k="bar">${group('Objeto', 1, ' item')}${group('Ataques', 2)}${group('Potenciadores', 2)}${group('Mejoras', 3)}</div>
      <div class="lay-thing lay-pause" data-k="pause"><b></b><b></b></div>
      <div class="lay-thing lay-actives" data-k="actives"></div>
      <div class="lay-thing lay-stick" data-k="stick"><div class="knob"></div><span class="lay-tag">Joystick</span></div>
      <div class="lay-thing lay-stick lay-aim" data-k="aim"><div class="knob"></div><span class="lay-tag">Mira</span></div>
      <div class="box lay-panel">
        <h3>Arrastra los botones a donde quieras</h3>
        <p class="lay-turn">Gira el móvil: se juega en horizontal.</p>
        <div class="chips set-chips" id="lay-mode"><b>Joystick</b>
          <button class="chip" data-m="float">Flotante</button><button class="chip" data-m="fixed">Fijo</button>
        </div>
        <small class="lay-help">Flotante: aparece donde pones el dedo. Fijo: siempre en el mismo sitio. El joystick cian es la mira (mira manual).</small>
        <div class="row wrap lay-btns">
          <button class="btn small ghost" id="lay-cancel">Cancelar</button>
          <button class="btn small" id="lay-reset">Restablecer</button>
          <button class="btn small gold" id="lay-save">Guardar</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    el.querySelectorAll('.lay-thing').forEach(drag);
    el.querySelectorAll('#lay-mode .chip').forEach(b => { b.onclick = () => { mode = b.dataset.m; paint(); }; });
    el.querySelector('#lay-cancel').onclick = close;
    el.querySelector('#lay-reset').onclick = () => {
      moved = {}; mode = 'float';
      const w = innerWidth, h = innerHeight, sa = G.Touch.safeArea();
      const m = barM(w);
      pos = { bar: [w / 2, h - m.height - 18 - Math.min(28, sa.bottom) + m.height / 2],
              pause: [w - 52 - Math.min(44, sa.right) + 20, 12 + Math.min(20, sa.top) + 20],
              actives: G.ActivesUI.defaultCenter(actG(w, h), w, h, { x: w / 2 - m.width / 2, y: h - m.height - 18 - Math.min(28, sa.bottom), w: m.width, h: m.height }),
              stick: [G.Touch.STICK_DEF[0] * w, G.Touch.STICK_DEF[1] * h],
              aim: [G.Touch.AIM_DEF[0] * w, G.Touch.AIM_DEF[1] * h] };
      for (const k in pos) pos[k] = fit(k, pos[k][0], pos[k][1], w, h);
      paint();
    };
    el.querySelector('#lay-save').onclick = save;
    addEventListener('resize', () => { if (isOpen()) { load(); paint(); } });
  }

  function drag(node) {
    const k = node.dataset.k;
    let off = null;
    node.addEventListener('pointerdown', e => {
      e.preventDefault();
      off = [e.clientX - pos[k][0], e.clientY - pos[k][1]];
      node.classList.add('held');
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    });
    node.addEventListener('pointermove', e => {
      if (!off) return;
      pos[k] = fit(k, e.clientX - off[0], e.clientY - off[1], innerWidth, innerHeight);
      moved[k] = true;
      paint();
    });
    const up = () => { off = null; node.classList.remove('held'); };
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
  }

  function load() {
    const w = innerWidth, h = innerHeight;
    pos = {}; moved = {};
    for (const k of ['bar', 'pause', 'actives', 'stick', 'aim']) {
      const c = current(k, w, h);
      pos[k] = fit(k, c[0], c[1], w, h);
      moved[k] = !!G.Touch.spot(k);
    }
  }

  function paint() {
    const r = G.Touch.R();
    const m = barM(innerWidth);
    const place = (k, ww, hh) => {
      const n = el.querySelector(`[data-k="${k}"]`);
      n.style.left = (pos[k][0] - ww / 2) + 'px'; n.style.top = (pos[k][1] - hh / 2) + 'px';
      n.style.width = ww + 'px'; n.style.height = hh + 'px';
      return n;
    };
    place('bar', m.width, m.height);
    place('pause', 40, 40);
    const ag = actG(innerWidth, innerHeight);
    const an = place('actives', ag.w, ag.h);
    an.classList.toggle('vert', ag.vertical);
    if (an.childElementCount !== ag.n) an.innerHTML = '<div class="lay-slot item"></div>'.repeat(ag.n);
    place('stick', r * 2, r * 2).classList.toggle('hidden', mode !== 'fixed');
    place('aim', r * 2, r * 2);
    el.querySelectorAll('#lay-mode .chip').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    el.querySelector('.lay-turn').classList.toggle('hidden', innerWidth >= innerHeight);
  }

  function save() {
    const w = innerWidth, h = innerHeight, pad = {};
    for (const k in pos) if (moved[k]) pad[k] = [+(pos[k][0] / w).toFixed(4), +(pos[k][1] / h).toFixed(4)];
    G.Settings.set('pad', Object.keys(pad).length ? pad : null);
    G.Settings.set('stickMode', mode);
    G.UI.toast('Botones colocados');
    close();
  }

  function open() {
    if (!el) build();
    mode = G.Settings.get('stickMode') === 'fixed' ? 'fixed' : 'float';
    load();
    el.classList.remove('hidden');
    paint();
  }
  function close() { if (el) el.classList.add('hidden'); }
  const isOpen = () => !!el && !el.classList.contains('hidden');

  return { open, close, get isOpen() { return isOpen(); } };
})();
