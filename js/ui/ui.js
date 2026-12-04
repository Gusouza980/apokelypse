/* ============ ui.js — utilidades comunes de la interfaz ============
 * - Mostrar / ocultar pantallas.
 * - Sprites animados de PMD dentro de <canvas> del DOM (menú, colección,
 *   gacha...). Se registran aquí y el bucle principal los anima con tick().
 * - Sonidos de interfaz (por delegación: cualquier botón suena solo).
 * - Panel de sonido, avisos (toast), monedas, chips de tipo, estrellas.
 */
G.UI = (() => {
  const $ = id => document.getElementById(id);
  const SCREENS = ['scr-login', 'scr-test', 'scr-result', 'scr-starters', 'scr-menu',
                   'scr-dex', 'scr-upgrades', 'scr-shop', 'scr-mimikyu', 'scr-delibird', 'scr-bag', 'scr-gacha', 'scr-mastery', 'scr-research', 'scr-levelup', 'scr-pause', 'scr-over',
                   'scr-nick', 'scr-friends', 'scr-lobby', 'scr-rank', 'scr-item', 'scr-goals', 'scr-bond', 'scr-mod', 'scr-diff', 'scr-ally', 'scr-tide', 'scr-ally-preview',
                   'scr-news', 'scr-wiki', 'scr-settings', 'scr-custom'];

  function show(id, keepMenu = false) {
    for (const s of SCREENS) if (s !== id && !(keepMenu && s === 'scr-menu')) $(s).classList.add('hidden');
    $(id).classList.remove('hidden');
    if (G.Shell) G.Shell.syncScreen(id);
  }
  function hide(id) { $(id).classList.add('hidden'); }
  function hideAll() { for (const s of SCREENS) $(s).classList.add('hidden'); }
  function isOpen(id) { return !$(id).classList.contains('hidden'); }

  /** Barra superior (monedas, usuario, sonido) sólo fuera de las runs. */
  function chrome(on) {
    if (G.Shell) G.Shell.visible(on);
    $('topbar').classList.toggle('hidden', !on);
    $('credits-line').classList.toggle('hidden', !on);
    if (!on) $('sound-panel').classList.add('hidden');
    if (on) refreshCoins();
  }

  function refreshCoins() {
    const s = G.DB.save;
    $('coins').textContent = s ? s.coins.toLocaleString('es') : '0';
    const t = (s && s.tickets) || { t1: 0, t10: 0 };
    $('tickets-pill').innerHTML = `${G.Icons.html('ticket', 18)} ${t.t1} &nbsp;${G.Icons.html('ticket10', 18)} ${t.t10}`;
    // Punto de sincronización: verde = guardado en la nube, amarillo = guardando,
    // rojo = sin conexión (se guarda en local y se sube al volver).
    const st = G.DB.guest ? 'guest' : G.DB.syncState;
    const TIP = { ok: 'Guardado en la nube', syncing: 'Guardando…', pending: 'Guardando…',
                  offline: 'Sin conexión: se subirá al volver', local: 'Guardado sólo en este navegador', guest: 'Invitado: no se guarda' };
    $('user-pill').innerHTML = G.Icons.html(G.DB.guest ? 'user' : 'crown', 18) + ' <span translate="no">' + (G.DB.guest ? G.T('Invitado') : (G.DB.user || '')) + '</span>' +
      `<i class="sync ${st}" title="${TIP[st] || ''}"></i>`;
    $('user-pill').title = TIP[st] || '';
    const sb = $('btn-save');
    if (sb) sb.classList.toggle('hidden', G.DB.guest || G.DB.mode !== 'cloud');
  }

  let toastEl = null, toastT = 0;
  function toast(msg, ms = 2200) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.style.display = 'none'; }, ms);
  }

  function typeChips(types) {
    return types.map(t => `<span class="type" style="background:${G.U.TYPE_COLOR[t]}">${G.U.TYPE_NAME[t]}</span>`).join('');
  }

  /** Rareza: la Poké Ball que le corresponde (ver G.Icons.rarity). */
  function stars(n, size = 12) { return G.Icons.rarity(n, size > 16 ? 24 : 12); }

  // ---------------- sonido de la interfaz ----------------

  const CLICKABLE = '.btn, .menu-item, .shell-nav-item, .tab, .chip, .card, .cell:not(.locked), .dex-row:not(.locked), .diff-card:not(.locked), .ms-orb, .answer, .gen-tab';
  let lastHover = null;

  function wireSounds() {
    document.addEventListener('pointerover', e => {
      const el = e.target.closest(CLICKABLE);
      if (el && el !== lastHover && !el.disabled) G.Audio.sfx('hover');
      lastHover = el;
    });
    document.addEventListener('click', e => {
      const el = e.target.closest(CLICKABLE);
      if (!el) return;
      if (el.disabled) { G.Audio.sfx('error'); return; }
      // Los botones con su propio sonido (comprar, tirar, elegir...) lo ponen ellos.
      if (el.dataset.sfx === 'none') return;
      G.Audio.sfx(el.matches('[data-back]') ? 'back' : el.dataset.sfx || 'click');
    }, true);
  }

  /** Controles de volumen (se usan en la barra superior y en la pausa). */
  function soundControls(box) {
    const st = G.Audio.settings;
    box.innerHTML = `
      <div class="snd-row">${G.Icons.html('sound', 18)}<span>Música</span>
        <input type="range" min="0" max="100" value="${Math.round(st.music * 100)}" data-k="music"></div>
      <div class="snd-row">${G.Icons.html('sound', 18)}<span>Efectos</span>
        <input type="range" min="0" max="100" value="${Math.round(st.sfx * 100)}" data-k="sfx"></div>
      <button class="btn small ${st.muted ? 'gold' : ''}" data-mute>${st.muted ? 'Activar sonido' : 'Silenciar todo'}</button>`;
    box.querySelectorAll('input[type=range]').forEach(r => {
      r.oninput = () => G.Audio.setVolume(r.dataset.k, r.value / 100);
      r.onchange = () => G.Audio.sfx('click');
    });
    box.querySelector('[data-mute]').onclick = () => { G.Audio.toggleMute(); soundControls(box); refreshSoundIcon(); };
  }

  function refreshSoundIcon() {
    $('btn-sound').innerHTML = G.Icons.html(G.Audio.settings.muted ? 'mute' : 'sound', 20);
  }

  // ---------------- aviso legal ----------------

  const CONTACT = 'jpieratorregrosa@gmail.com';
  const REPO = 'https://github.com/JPTER78/pokesurvivor';
  let legalBack = null;

  function openLegal() {
    legalBack = SCREENS.find(s => isOpen(s)) || null;
    $('legal-mail').textContent = CONTACT;
    $('legal-mail').href = 'mailto:' + CONTACT + '?subject=Apokelypse';
    $('legal-repo').textContent = REPO.replace('https://', '');
    $('legal-repo').href = REPO;
    const canDelete = G.DB.loggedIn && !G.DB.guest;
    $('legal-delete').disabled = !canDelete;
    $('legal-del-msg').textContent = canDelete ? '' : 'Inicia sesión para poder borrar tu cuenta.';
    $('scr-legal').classList.remove('hidden');
  }

  /**
   * "¿Seguro que quieres borrar la cuenta?". Las cuentas de nombre y
   * contraseña escriben su contraseña (Firebase pide confirmar quién eres);
   * las de Google la confirman en la ventana de Google al seguir.
   * Devuelve { pass } o null si se cancela.
   */
  function confirmDelete() {
    if (!G.DB.nameAccount) return Promise.resolve(confirm(G.T('Se borrarán tu cuenta y toda tu partida, para siempre. ¿Seguro?')) ? { pass: '' } : null);
    return new Promise(done => {
      const el = document.createElement('section');
      el.className = 'scr dim';
      el.style.zIndex = 70;
      el.innerHTML = `<div class="box center" style="max-width:380px">
        <h3>Borrar cuenta</h3>
        <p class="sub">Se borrarán tu cuenta y toda tu partida, para siempre. Para confirmarlo, escribe tu contraseña.</p>
        <input class="field" type="password" maxlength="64" autocomplete="current-password" style="width:100%">
        <div style="display:flex;gap:8px;margin-top:12px;justify-content:center;flex-wrap:wrap">
          <button class="btn ghost" data-a="no">Cancelar</button>
          <button class="btn danger" data-a="yes">Borrar para siempre</button>
        </div></div>`;
      document.body.appendChild(el);
      const inp = el.querySelector('input');
      const end = v => { el.remove(); done(v); };
      el.querySelector('[data-a=no]').onclick = () => end(null);
      el.querySelector('[data-a=yes]').onclick = () => { if (inp.value) end({ pass: inp.value }); else inp.focus(); };
      inp.onkeydown = e => { if (e.key === 'Enter' && inp.value) end({ pass: inp.value }); if (e.key === 'Escape') end(null); };
      setTimeout(() => inp.focus(), 50);
    });
  }

  function closeLegal() { $('scr-legal').classList.add('hidden'); }

  function wireLegal() {
    document.addEventListener('click', e => {
      if (e.target.closest('[data-legal]')) { e.preventDefault(); openLegal(); }
    });
    $('legal-close').onclick = closeLegal;
    $('legal-delete').onclick = async () => {
      const ok = await confirmDelete();
      if (!ok) return;
      $('legal-delete').disabled = true;
      const r = await G.DB.deleteAccount(ok.pass);
      if (!r.ok) { $('legal-del-msg').textContent = r.error; $('legal-delete').disabled = false; return; }
      closeLegal();
      toast('Cuenta borrada');
      G.Audio.music(null);
      G.Flow.toLogin();
    };
  }

  function initChrome() {
    G.Icons.installCss();
    wireLegal();
    G.DB.onSync(() => { if (!$('topbar').classList.contains('hidden')) refreshCoins(); });
    const sb = $('btn-save');
    if (sb) {
      sb.innerHTML = G.Icons.html('save', 18) + ' <span>Guardar</span>';
      sb.onclick = async () => {
        sb.disabled = true;
        const r = await (G.DB.saveNow ? G.DB.saveNow() : G.DB.flush());
        sb.disabled = false;
        const MSG = { local: 'Tu partida se guarda en este navegador.', guest: 'Como invitado la partida no se guarda.',
                      done: 'Ya está todo guardado en la nube.', offline: 'Sin conexión: se guardará en cuanto vuelva.',
                      fail: 'No se pudo guardar. Vuelve a probar en un momento.' };
        toast(r && r.why === 'wait' ? `Se guarda en la nube en ${r.secs} s.` : r && r.why ? MSG[r.why] : '¡Partida guardada en la nube!', 3000);
      };
    }
    wireSounds();
    refreshSoundIcon();
    $('btn-sound').onclick = () => {
      const p = $('sound-panel');
      p.classList.toggle('hidden');
      if (!p.classList.contains('hidden')) soundControls(p);
    };
  }

  // ---------------- sprites en canvas del DOM ----------------

  const live = new Set();
  // Sólo se animan los canvas que están a la vista (la colección tiene cientos).
  const seen = new WeakMap();
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(es => es.forEach(e => seen.set(e.target, e.isIntersecting)), { rootMargin: '80px' })
    : null;

  /**
   * Anima un Pokémon dentro de un <canvas>.
   * opts: { anim='Idle', dir=0, shiny, skin (sólo el compañero), silhouette, lively (ataca de vez en
   *         cuando), spin (va girando), shadow=true,
   *         scale=2   tamaño de píxel FIJO (×2 como en el juego): todos los
   *                   Pokémon de una vista salen con el mismo píxel, aunque
   *                   los gigantes no quepan enteros
   *         hero      vista de un solo Pokémon: puede reducir la escala para
   *                   que quepa, porque ahí no se compara con nada }
   */
  function sprite(cv, dex, opts = {}) {
    for (const s of live) if (s.cv === cv) live.delete(s);
    const a = new G.Sprites.Animator(dex, 1, !!opts.shiny, opts.skin || '');
    a.dir = opts.dir || 0;
    a.loop(opts.anim || 'Idle');
    const s = { cv, ctx: cv.getContext('2d'), a, dex, opts, t: Math.random() * 3, spinT: 0 };
    live.add(s);
    if (io) io.observe(cv);
    return s;
  }

  function tick(dt) {
    for (const s of live) {
      if (!s.cv.isConnected) { live.delete(s); if (io) io.unobserve(s.cv); continue; }
      if (s.cv.offsetParent === null) continue;            // pantalla oculta
      if (io && seen.get(s.cv) === false) continue;         // fuera de la vista
      s.a.update(dt);

      if (s.opts.lively) {
        s.t -= dt;
        if (s.t <= 0) { s.t = G.U.rand(2.5, 4.5); s.a.play(G.U.pick(['Attack', 'Shoot', 'Charge'])); }
      }
      if (s.opts.spin) {
        s.spinT += dt;
        if (s.spinT > 1.4) { s.spinT = 0; s.a.dir = (s.a.dir + 7) % 8; }
      }

      const { cv, ctx } = s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.imageSmoothingEnabled = false;

      // Escala entera para que los píxeles queden nítidos.
      const skin = s.opts.skin || s.a.form || '';
      const m = G.Sprites.animMeta(s.dex, 'Idle', false, skin);
      const ay = m ? m.ay : 24;
      const vs = G.Sprites.packDrawScale(s.dex, skin);
      const maxK = s.opts.scale || 2;
      let k = maxK;
      if (m && s.opts.hero) {
        const kH = Math.floor(cv.height * 0.9 / (m.h * vs));
        k = Math.max(1, Math.min(maxK, kH));
        if (m.w * k > cv.width * 0.94) k = Math.max(1, Math.min(k, Math.floor(cv.width * 0.94 / (m.w * vs))));
      } else if (m && s.opts.fit) {
        const kH = Math.floor(cv.height * 0.88 / (m.h * vs));
        const kW = Math.floor(cv.width * 0.9 / (m.w * vs));
        k = Math.max(1, Math.min(maxK, kH, kW));
      }
      s.a.scale = (k / G.Sprites.PX) * vs;
      // Si no cabe de pie, se centra el cuerpo en el recuadro.
      const big = m ? m.h * k > cv.height * (s.opts.hero ? 0.9 : 0.88) : ay * k > cv.height * 0.8;
      const fx = cv.width / 2, fy = big ? cv.height / 2 + ay * k * 0.45 : cv.height * 0.88;

      if (s.opts.shadow !== false && !s.opts.silhouette) {
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.beginPath(); ctx.ellipse(fx, fy, 9 * k, 3.4 * k, 0, 0, 6.2832); ctx.fill();
      }
      const sprOpt = s.opts.ivPerfect ? { ivPerfect: true, ivFx: s.opts.ivFx } : {};
      if (s.opts.silhouette) {
        ctx.save();
        ctx.filter = 'brightness(0)';
        ctx.globalAlpha = 0.55;
        s.a.draw(ctx, fx, fy, sprOpt);
        ctx.restore();
      } else {
        s.a.draw(ctx, fx, fy, sprOpt);
      }
    }
  }

  /** Crea un <canvas> con un sprite animado (para rejillas). */
  function spriteCanvas(dex, w, h, opts = {}) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    sprite(cv, dex, { fit: true, ...opts });
    return cv;
  }

  /** Tabla estilo gacha: stats de juego del compañero (izq.) vs ficha (der.). */
  function statCompareHtml(leftSt, rightSt, opts = {}) {
    const T = G.T || (s => s);
    const headL = opts.headLeft != null ? opts.headLeft : T('Compañero');
    const headR = opts.headRight != null ? opts.headRight : T('En ficha');
    const fmtAtk = v => '×' + Number(v).toFixed(2);
    const fmtDef = v => (v == null || v === '' ? '—' : v);
    const cmpArrow = (a, b) => {
      if (typeof a !== 'number' || typeof b !== 'number') return { cls: 'eq', html: '<span class="pcard-eq">=</span>' };
      if (b > a) return { cls: 'up', html: G.Icons.html('up', 12) };
      if (b < a) return { cls: 'down', html: G.Icons.html('down', 12) };
      return { cls: 'eq', html: '<span class="pcard-eq">=</span>' };
    };
    const rows = [
      [T('Vida'), leftSt.hp, rightSt.hp, v => String(v)],
      [T('Ataque'), leftSt.pa != null ? leftSt.pa : leftSt.atk, rightSt.pa != null ? rightSt.pa : rightSt.atk, fmtAtk],
      [T('At. Esp.'), leftSt.sa != null ? leftSt.sa : leftSt.atk, rightSt.sa != null ? rightSt.sa : rightSt.atk, fmtAtk],
      [T('Defensa'), leftSt.df, rightSt.df, fmtDef],
      [T('Def. Esp.'), leftSt.sd, rightSt.sd, fmtDef],
      [T('Velocidad'), leftSt.spd, rightSt.spd, v => String(v)]
    ];
    const body = rows.map(([lab, a, b, fmt]) => {
      const na = typeof a === 'number' ? a : null;
      const nb = typeof b === 'number' ? b : null;
      const ar = cmpArrow(na, nb);
      return `<div class="pcard-iv-row${ar.cls !== 'eq' ? ' ' + ar.cls : ''}"><span class="k">${lab}</span>` +
        `<span class="old">${fmt(a)}</span><span class="arr">${ar.html}</span><span class="new">${fmt(b)}</span></div>`;
    }).join('');
    return `<div class="pcard-iv dex-stat-cmp"><div class="pcard-iv-row head" translate="no">` +
      `<span></span><span>${headL}</span><span></span><span>${headR}</span></div>${body}</div>`;
  }

  return { $, show, hide, hideAll, isOpen, chrome, refreshCoins, toast, typeChips, stars, confirmDelete,
           sprite, spriteCanvas, tick, initChrome, soundControls, statCompareHtml };
})();
