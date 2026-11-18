/* ============ camera.js — vista y transformación mundo<->pantalla ============
 * El ancho visible del mundo es constante (VIEW_W) sea cual sea el tamaño de
 * ventana, así el juego se siente igual en cualquier pantalla.
 */
G.Camera = {
  x: 0, y: 0,
  scale: 1,
  zoom: 1,                  // extra de cine (Arceus); 1 no resto
  VIEW_W: 1130,             // escala ~1.7 en 1920×1080 (768 daba 2.5)
  shake: 0,
  _sx: 0, _sy: 0,

  /** Recalcula la escala para el tamaño actual del canvas. */
  dpr: 1,

  // En pantallas más anchas que 16:9 (móviles en horizontal) se asegura
  // también un alto mínimo de mundo, para no ver una franja estrecha.
  MIN_VIEW_H: 618,          // misma proporción que 420 con VIEW_W 768

  resize(cssW, cssH, dpr = 1) {
    this.dpr = dpr;
    this._cssW = cssW;
    this._cssH = cssH;
    this._applyScale();
  },

  /** Recalcula scale/w/h. El zoom de cine no espera a un resize de ventana. */
  _applyScale() {
    const cssW = this._cssW || 1, cssH = this._cssH || 1;
    // Pantalla baja (móvil en horizontal): se ve menos mundo, para que los
    // sprites no queden diminutos (antes salía ~0,63×; ahora ~0,8×).
    const low = cssH < 520;
    const viewW = low ? 900 : this.VIEW_W, minH = low ? 480 : this.MIN_VIEW_H;
    this.scale = Math.min(cssW / viewW, cssH / minH) * (this.zoom || 1);
    this.w = cssW / this.scale;
    this.h = cssH / this.scale;
  },

  setZoom(z) {
    this.zoom = z;
    this._applyScale();
  },

  follow(tx, ty, dt) {
    this.x = G.U.damp(this.x, tx, 9, dt);
    this.y = G.U.damp(this.y, ty, 9, dt);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.4);
      const a = this.shake * 7;
      this._sx = G.U.rand(-a, a);
      this._sy = G.U.rand(-a, a);
    } else { this._sx = this._sy = 0; }
  },

  kick(amount) {
    if (G.Settings.get('calm')) amount *= 0.25;      // "menos sacudidas"
    this.shake = Math.min(1.2, this.shake + amount);
  },

  /** Aplica la transformación de cámara al contexto. */
  apply(ctx) {
    // Redondea a píxeles físicos de pantalla: sin esto aparecen juntas de
    // 1 px entre chunks y los sprites "tiemblan" al moverse.
    const k = this.scale * this.dpr;
    ctx.translate(Math.round((-this.left() + this._sx) * k) / k,
                  Math.round((-this.top() + this._sy) * k) / k);
  },

  left() { return this.x - this.w / 2; },
  top() { return this.y - this.h / 2; },

  /** Píxel de pantalla (clientX/Y) → mundo. */
  toWorld(clientX, clientY) {
    const cv = document.getElementById('game');
    const r = cv ? cv.getBoundingClientRect() : { left: 0, top: 0 };
    return [this.left() - this._sx + (clientX - r.left) / this.scale,
            this.top() - this._sy + (clientY - r.top) / this.scale];
  },

  /** ¿Está el punto dentro de la vista (con margen)? */
  sees(x, y, pad = 60) {
    return x > this.left() - pad && x < this.left() + this.w + pad &&
           y > this.top() - pad && y < this.top() + this.h + pad;
  },

  /** Radio del círculo que envuelve la vista: usado para spawnear fuera. */
  outerRadius() { return Math.hypot(this.w, this.h) / 2 + 40; }
};
