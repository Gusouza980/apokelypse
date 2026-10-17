/* ============ touch.js — controles táctiles ============
 * Joystick flotante: pones el dedo en cualquier sitio de la pantalla de juego
 * y ahí aparece; arrastras para moverte y al soltar desaparece. Si el dedo se
 * aleja más que el radio, la base le sigue (nunca se queda "atascado").
 *
 * Botones del HUD (iconos de ataque, pausa): el HUD los registra en cada
 * fotograma con addButton(); un toque (o un clic con el ratón) sobre uno lo
 * pulsa en vez de abrir el joystick. Varios dedos a la vez funcionan.
 *
 * Joystick fijo (Ajustes > Controles > Colocar los botones): siempre en el
 * mismo sitio; sólo se coge tocando cerca de él.
 *
 * Mira manual: un segundo joystick (siempre fijo, a la derecha) apunta.
 */
G.Touch = (() => {
  let cv = null, stick = null, aimStick = null;
  let active = G.Settings.touch;      // ¿se está usando táctil?
  let buttons = [];

  const R = () => 56 * (G.Settings.get('stick') || 1);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** Dónde ha colocado el jugador una cosa ('bar', 'pause', 'stick', 'aim'): [x, y] en 0..1, o null. */
  function spot(k) { const p = G.Settings.get('pad'); return p && Array.isArray(p[k]) ? p[k] : null; }
  const STICK_DEF = [0.14, 0.72];
  const AIM_DEF = [0.86, 0.72];
  const fixed = () => G.Settings.get('stickMode') === 'fixed';
  const wantAim = () => G.Settings.get('aim') === 'manual' && G.Game && G.Game.state === 'playing';
  function cssSize() { return { w: cv ? cv.clientWidth : innerWidth, h: cv ? cv.clientHeight : innerHeight }; }
  /** Centro del joystick fijo, en px de pantalla. */
  function stickBase(w, h) {
    if (w == null) ({ w, h } = cssSize());
    const p = spot('stick') || STICK_DEF, r = R();
    return { x: clamp(p[0] * w, r + 4, w - r - 4), y: clamp(p[1] * h, r + 4, h - r - 4) };
  }
  function aimBase(w, h) {
    if (w == null) ({ w, h } = cssSize());
    const p = spot('aim') || AIM_DEF, r = R();
    return { x: clamp(p[0] * w, r + 4, w - r - 4), y: clamp(p[1] * h, r + 4, h - r - 4) };
  }
  function near(base, x, y) { return Math.hypot(x - base.x, y - base.y) <= R() * 2.2; }

  function init(canvas) {
    cv = canvas;
    if (active) document.body.classList.add('touch');
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    // iPhone: la pulsación larga sobre el juego abría la lupa y el menú de
    // "Copiar / Seleccionar todo". Cortar el toque aquí lo evita (los eventos
    // pointer, que son los que usa el joystick, siguen llegando).
    // Además, los botones (movimientos, pausa) se pulsan también desde aquí: en
    // iPhone (Safari y Chrome usan WebKit) a veces no llegaba el pointerdown de
    // un segundo dedo con el otro en el joystick y no se podía cambiar de movimiento.
    cv.addEventListener('touchstart', e => {
      if (e.cancelable) e.preventDefault();
      if (!active) { active = true; document.body.classList.add('touch'); }
      for (const t of e.changedTouches) { const b = hit(t.clientX, t.clientY); if (b) press(b); }
    }, { passive: false });
    document.addEventListener('selectstart', e => {
      if (!e.target.closest || !e.target.closest('input, textarea, [contenteditable]')) e.preventDefault();
    });
    addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
  }

  function hit(x, y) {
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (x >= b.x - b.pad && x <= b.x + b.w + b.pad && y >= b.y - b.pad && y <= b.y + b.h + b.pad) return b;
    }
    return null;
  }

  // Un mismo toque llega por touchstart y por pointerdown: se pulsa una sola vez.
  let lastKey = '', lastAt = 0;
  function press(b) {
    const k = Math.round(b.x) + ',' + Math.round(b.y), now = performance.now();
    if (k === lastKey && now - lastAt < 350) return;
    lastKey = k; lastAt = now;
    b.fn();
  }

  function grab(e, ox, oy, isFixed) {
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* nada */ }
    return { id: e.pointerId, ox, oy, x: e.clientX, y: e.clientY, fixed: !!isFixed };
  }

  function down(e) {
    const touchy = e.pointerType !== 'mouse';
    if (touchy && !active) { active = true; document.body.classList.add('touch'); }
    const b = hit(e.clientX, e.clientY);
    if (b) { e.preventDefault(); press(b); return; }
    if (!touchy || !G.Game || G.Game.state !== 'playing') return;

    if (wantAim() && !aimStick && near(aimBase(), e.clientX, e.clientY)) {
      const b0 = aimBase();
      aimStick = grab(e, b0.x, b0.y, true);
      return;
    }
    if (stick) return;
    if (fixed()) {
      const b0 = stickBase();
      if (!near(b0, e.clientX, e.clientY)) return;
      stick = grab(e, b0.x, b0.y, true);
    } else {
      if (wantAim() && near(aimBase(), e.clientX, e.clientY)) return;
      stick = grab(e, e.clientX, e.clientY, false);
    }
  }

  function drag(s, e) {
    s.x = e.clientX; s.y = e.clientY;
    if (s.fixed) return;
    const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy), r = R();
    if (d > r) { s.ox = s.x - dx / d * r; s.oy = s.y - dy / d * r; }
  }

  function move(e) {
    if (aimStick && e.pointerId === aimStick.id) { drag(aimStick, e); return; }
    if (stick && e.pointerId === stick.id) drag(stick, e);
  }

  function up(e) {
    if (aimStick && e.pointerId === aimStick.id) aimStick = null;
    if (stick && e.pointerId === stick.id) stick = null;
  }
  function reset() { stick = null; aimStick = null; }

  /** Dirección del joystick (con fuerza 0..1), o null si no se usa. */
  function dirOf(s) {
    if (!s) return null;
    const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy);
    if (d < 7) return [0, 0];
    // A partir de medio radio ya va a toda velocidad.
    const k = Math.min(1, (d - 7) / (R() * 0.5 - 7));
    return [dx / d * k, dy / d * k];
  }
  function vector() { return dirOf(stick); }
  function aimVector() { return dirOf(aimStick); }

  /** Márgenes del iPhone (barra de inicio abajo, muesca a los lados), en px. */
  let safe = null;
  function safeArea() {
    if (safe) return safe;
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(d);
    const cs = getComputedStyle(d);
    safe = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0,
             bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
    d.remove();
    return safe;
  }
  addEventListener('resize', () => { safe = null; });
  addEventListener('orientationchange', () => { safe = null; });

  /** El HUD vacía y vuelve a registrar sus botones cada fotograma. */
  function clearButtons() { buttons = []; }
  function addButton(x, y, w, h, fn, pad = 6) { buttons.push({ x, y, w, h, fn, pad }); }

  /** Dibuja el joystick (coordenadas de pantalla, CSS px). */
  function draw(ctx) {
    if (!G.Game || G.Game.state !== 'playing') return;
    const r = R();
    if (wantAim() && active) {
      const b0 = aimBase();
      const s = aimStick || { ox: b0.x, oy: b0.y, x: b0.x, y: b0.y };
      drawStick(ctx, s, r, aimStick ? 1 : 0.55, true);
    }
    // El fijo se ve siempre (más tenue sin tocarlo), para saber dónde está.
    const base = !stick && fixed() && active ? stickBase() : null;
    if (stick || base) {
      const s = stick || { ox: base.x, oy: base.y, x: base.x, y: base.y };
      drawStick(ctx, s, r, base ? 0.55 : 1, false);
    }
  }
  /** Dibuja un joystick (también lo usa el editor de botones); k: opacidad. */
  function drawStick(ctx, stick, r, k = 1, aim = false) {
    const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy);
    const kx = stick.ox + (d > r ? dx / d * r : dx), ky = stick.oy + (d > r ? dy / d * r : dy);
    ctx.save();
    ctx.globalAlpha = 0.5 * k;
    ctx.fillStyle = 'rgba(10,20,48,.55)';
    ctx.beginPath(); ctx.arc(stick.ox, stick.oy, r, 0, 6.2832); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = aim ? '#7fe0ff' : '#f4f8ff';
    ctx.stroke();
    ctx.globalAlpha = 0.85 * k;
    ctx.fillStyle = aim ? '#7fe0ff' : '#ffd23f';
    ctx.beginPath(); ctx.arc(kx, ky, r * 0.42, 0, 6.2832); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = aim ? '#1a6a8a' : '#a55f00'; ctx.stroke();
    ctx.restore();
  }

  return { init, vector, aimVector, draw, drawStick, clearButtons, addButton, reset, safeArea, spot,
           stickBase, aimBase, R, STICK_DEF, AIM_DEF,
           get active() { return active; }, get stick() { return stick; } };
})();
