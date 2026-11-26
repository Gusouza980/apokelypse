/* ============ sprites.js — sprites estilo Mundo Misterioso (locales) ============
 * Hojas de SpriteCollab en assets/pokemon/{dex}/{Anim}.png, geometría en
 * G.SPRITE_META (js/data/sprites-meta.js, generado por tools/fetch_sprites.py).
 * Forma mega: assets/pokemon/{dex}/mega/ y G.MEGA_SPRITE (tools/fetch_mega_sprites.py).
 * Kyurem Blanco/Negro: assets/pokemon/646/white|black/ y G.KYUREM_FORM.
 * Skin del compañero (halloween): assets/pokemon/{dex}/halloween/ y halloween/s/.
 * Misma geometría que el sprite base. Sólo la pide quien dibuja al jugador.
 *
 *   columnas = fotogramas · filas = 8 direcciones
 *   0 Down · 1 DownRight · 2 Right · 3 UpRight · 4 Up · 5 UpLeft · 6 Left · 7 DownLeft
 *
 * Cada animación tiene su propio tamaño de fotograma, así que se alinean por el
 * ancla al suelo (ax, ay): ese píxel cae siempre en los pies de la entidad y
 * el sprite no "salta" al pasar de Walk a Attack.
 */
G.Sprites = (() => {
  /** Unidades de mundo por píxel de arte. Tiles y sprites comparten escala. */
  const PX = 2;
  const sheets = new Map();          // "dex[/mega]/Anim[/s]" -> {img, ready, failed}
  // Skin = qualquer id de G.Skins. As de variante shiny (shiny: true) só valem com o Pokémon shiny:
  // a folha fica em assets/pokemon/{dex}/{id}/s/ e não existe versão normal.
  const SKIN_FORMS = { has: f => !!f && f !== 'mega' && !!(G.Skins && G.Skins.known(f)) };
  const tag = document.querySelector('script[src*="app.min.js?v="]');
  const ASSET_V = tag ? (tag.getAttribute('src').match(/v=([0-9a-f]+)/) || [])[1] : '';

  function assetUrl(path) {
    return ASSET_V ? path + '?v=' + ASSET_V : path;
  }

  function meta(dex) { return G.SPRITE_META[dex] || null; }
  function metaForm(dex, form) {
    if (form === 'mega' && G.MEGA_SPRITE && G.MEGA_SPRITE[dex]) return G.MEGA_SPRITE[dex];
    if (SKIN_FORMS.has(form) && G.SKIN_SPRITE && G.SKIN_SPRITE[dex]) return G.SKIN_SPRITE[dex];
    if ((dex | 0) === 646 && (form === 'white' || form === 'black') &&
        G.KYUREM_FORM && G.KYUREM_FORM[form] && G.KYUREM_FORM[form].a) return G.KYUREM_FORM[form];
    return G.SPRITE_META[dex] || null;
  }

  /** Escala visual opcional (vs) na meta do mega ou protótipo; não altera folhas PNG. */
  function packDrawScale(dex, form) {
    const m = metaForm(dex, form || '');
    if (!m || m.vs == null) return 1;
    const v = +m.vs;
    return (v > 0 && v <= 2) ? v : 1;
  }

  /** ¿Flota en su sprite? (tools/hover_flags.py) Pasa por encima de rocas y agua. */
  function hovers(dex) { const m = meta(dex); return !!(m && m.hv); }

  /**
   * Versión blanca de una imagen (para el destello al recibir un golpe).
   * Se hace una vez por hoja con composición "source-in": mucho más barato
   * que ctx.filter en cada dibujo, que era lo que más ralentizaba con muchos
   * enemigos a la vez.
   */
  const whites = new WeakMap();
  let whitesThisFrame = 0;
  function beginFrame() {
    whitesThisFrame = 0;
    if (sheets.size >= MAX_SHEETS) evict(performance.now());
    else if (totalBytes > BYTE_BUDGET) {
      const now = performance.now();
      if (now - lastByteEvict > 250) { lastByteEvict = now; evict(now); }   // sin ordenar todo en cada fotograma
    }
  }
  /** Imagen lista para drawImage. Un <img> roto (Firefox) tiene complete y naturalWidth 0 y lanza. */
  function imgOk(img) {
    if (!img) return false;
    if (img.naturalWidth > 0) return true;
    return !!(img.tagName === 'CANVAS' && img.width && img.height);
  }
  function sheetOk(s) {
    return !!(s && !s.dropped && !s.failed && s.ready && s.img && s.img.naturalWidth > 0);
  }
  const MAX_TRIES = 5;      // tras 5 fallos se da por perdida (un 404 real no se reintenta eternamente)
  function markBroken(s) {
    if (!s) return;
    s.ready = false;
    s.failed = true;
    s.retryAt = performance.now() + 1000 * Math.min(8, 2 ** (s.tries || 0));
    if (++s.tries >= MAX_TRIES) s.dead = true;
  }
  function white(img) {
    if (!imgOk(img)) return null;
    let c = whites.get(img);
    if (c) return c;
    if (whitesThisFrame >= 1) return null;
    whitesThisFrame++;
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    if (!c.width || !c.height) return null;
    const x = c.getContext('2d');
    try { x.drawImage(img, 0, 0); }
    catch (e) { return null; }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    whites.set(img, c);
    img._wb = c.width * c.height * 4;      // la copia blanca pesa lo mismo que la hoja: cuenta para el presupuesto
    totalBytes += img._wb;
    return c;
  }

  /** ¿Tiene versión shiny? (assets/pokemon/{dex}/s/ o …/mega/s/) */
  function hasShiny(dex, form) { const m = metaForm(dex, form); return !!(m && m.sh); }

  /** Animaciones disponibles para esa variante. */
  function has(m, anim, shiny) {
    return !!m.a[anim] && !(shiny && m.sm && m.sm.includes(anim));
  }

  function animName(dex, anim, shiny = false, form) {
    const m = metaForm(dex, form);
    if (!m) return null;
    shiny = shiny && !!m.sh;
    if (has(m, anim, shiny)) return anim;
    return has(m, 'Idle', shiny) ? 'Idle' : 'Walk';
  }

  /** Geometría de una animación (la shiny sólo difiere en casos raros). */
  function animMeta(dex, anim, shiny = false, form) {
    const m = metaForm(dex, form);
    if (!m) return null;
    const name = animName(dex, anim, shiny, form);
    if (shiny && m.sh && m.sa && m.sa[name]) return m.sa[name];
    return m.a[name] || null;
  }

  // Hojas en memoria como mucho. Antes no se soltaba ninguna: en partidas de
  // más de una hora pasaban cientos de especies, se llenaba la memoria gráfica
  // y la pantalla se quedaba en negro hasta que el navegador recargaba la página.
  // at = último dibujo (0 = nunca). La precarga no toca at: si lo hacía, ninguna
  // hoja quedaba ociosa y el recorte acababa tirando los sprites de la pantalla.
  const MAX_SHEETS = 200, KEEP_MS = 1500, HARD_SHEETS = 240;
  // Además del número de hojas se cuenta el PESO decodificado (ancho×alto×4): hay hojas de
  // 5–10 MB (ataques de legendarios, megas) y, con la copia blanca del golpe, el doble. En móviles
  // con poca memoria el límite es menor.
  const LOW_MEM = (navigator.deviceMemory && navigator.deviceMemory <= 4) || /iPhone|iPad|Android/i.test(navigator.userAgent || '');
  const BYTE_BUDGET = (LOW_MEM ? 110 : 220) * 1048576;
  let totalBytes = 0, lastByteEvict = 0;
  function dropSheet(k, s) {
    sheets.delete(k);
    if (G.Perf) G.Perf.count('sheetDrop');       // ?dev: cuántas hojas se sueltan (si es mucho, hay ping-pong)
    if (!s || !s.img) return;
    totalBytes -= (s.bytes || 0) + (s.img._wb || 0);
    if (totalBytes < 0) totalBytes = 0;
    s.bytes = 0; s.img._wb = 0;
    whites.delete(s.img);                  // la copia blanca también se suelta (antes quedaba hasta que el GC pasara)
    s.ready = false;
    s.dropped = true;
    s.img.onload = s.img.onerror = null;
    // data: suelta el bitmap sin pedir de nuevo el HTML (src '' recarga la página como imagen).
    try { s.img.src = 'data:,'; } catch (e) { try { s.img.src = ''; } catch (e2) { /* igual */ } }
  }
  function dropOldest() {
    const now = performance.now();
    let neverK = null, neverBorn = Infinity, neverS = null;
    let idleK = null, idleAt = Infinity, idleS = null;
    let anyK = null, anyAt = Infinity, anyS = null;
    for (const [k, s] of sheets) {
      const at = s.at || 0;
      if (!at) {
        const born = s.born || 0;
        if (born < neverBorn) { neverBorn = born; neverK = k; neverS = s; }
      } else if (now - at >= KEEP_MS && at < idleAt) {
        idleAt = at; idleK = k; idleS = s;
      }
      if (at < anyAt) { anyAt = at; anyK = k; anyS = s; }
    }
    const k = neverK != null ? neverK : idleK != null ? idleK : anyK;
    const s = neverK != null ? neverS : idleK != null ? idleS : anyS;
    if (k == null) return false;
    dropSheet(k, s);
    return true;
  }
  function evict(now) {
    if (sheets.size < MAX_SHEETS && totalBytes <= BYTE_BUDGET) return;
    const target = Math.floor(MAX_SHEETS * 0.75), byteTarget = BYTE_BUDGET * 0.75;
    const byAge = [];
    for (const [k, s] of sheets) {
      const at = s.at || 0;
      if (at && now - at < KEEP_MS) continue;
      byAge.push(k, at ? now - at : 1e15);
    }
    const idx = [];
    for (let i = 0; i < byAge.length; i += 2) idx.push(i);
    idx.sort((a, b) => byAge[b + 1] - byAge[a + 1]);
    for (let n = 0; n < idx.length && (sheets.size > target || totalBytes > byteTarget); n++) {
      const k = byAge[idx[n]];
      const s = sheets.get(k);
      if (s) dropSheet(k, s);
    }
    while ((sheets.size > HARD_SHEETS || totalBytes > BYTE_BUDGET * 1.35) && dropOldest()) { /* teto duro */ }
  }

  function sheet(dex, anim, shiny = false, form) {
    const m = metaForm(dex, form);
    shiny = shiny && !!(m && m.sh);
    const name = animName(dex, anim, shiny, form);
    if (!name) return null;
    const sub = form === 'mega' ? 'mega/'
      : SKIN_FORMS.has(form) ? form + '/'
      : ((dex | 0) === 646 && (form === 'white' || form === 'black') &&
         G.KYUREM_FORM && G.KYUREM_FORM[form] && G.KYUREM_FORM[form].a) ? form + '/' : '';
    const k = dex + '/' + sub + name + (shiny ? '/s' : '');
    let s = sheets.get(k);
    const now = performance.now();
    if (s) {
      // Si la descarga se cortó (red mala, servidor saturado), reintenta más tarde.
      if (s.failed && !s.dead && now > s.retryAt) {
        s.failed = false;
        s.ready = false;
        s.img.src = s.src + (s.src.includes('?') ? '&' : '?') + 'r=' + s.tries;
      }
      return s;
    }
    while (sheets.size >= HARD_SHEETS && dropOldest()) { /* abre hueco */ }
    s = { ready: false, failed: false, dropped: false, img: new Image(), tries: 0, retryAt: 0, at: 0, born: now,
          src: assetUrl(`assets/pokemon/${dex}/${sub}${shiny ? 's/' : ''}${name}.png`) };
    const done = () => {
      if (s.dropped) return;
      if (s.img.naturalWidth > 0) {
        s.ready = true; s.failed = false;
        if (!s.bytes) { s.bytes = s.img.naturalWidth * s.img.naturalHeight * 4; totalBytes += s.bytes; }
      } else markBroken(s);
    };
    // decode() antes de marcar lista: así la decodificación pesada no cae dentro del primer drawImage
    // (hoja grande = tirón visible). Si decode falla o no existe, se usa igual.
    s.img.onload = () => {
      if (s.dropped) return;
      if (s.img.decode) s.img.decode().then(done, done); else done();
    };
    s.img.onerror = () => { markBroken(s); };
    s.img.src = s.src;
    sheets.set(k, s);
    return s;
  }

  const ANIMS = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Hurt', 'Faint'];

  /** Precarga animaciones de esos Pokémon. En mareas sólo Idle/Walk, a trozos. */
  function preload(dexes, timeout = 8000, shiny = false, anims = ANIMS, form) {
    const list = anims && anims.length ? anims : ANIMS;
    const jobs = [];
    for (const d of dexes) for (const a of list) jobs.push([d, a, shiny, form]);
    const hs = [];
    let i = 0;
    const CHUNK = 10;
    function pump() {
      const end = Math.min(i + CHUNK, jobs.length);
      for (; i < end; i++) {
        const s = sheet(jobs[i][0], jobs[i][1], jobs[i][2], jobs[i][3]);
        if (s) hs.push(s);
      }
      if (i < jobs.length) requestAnimationFrame(pump);
    }
    pump();
    return new Promise(res => {
      const t0 = performance.now();
      (function check() {
        if ((i >= jobs.length && hs.every(h => h.ready || h.failed)) || performance.now() - t0 > timeout) return res();
        setTimeout(check, 50);
      })();
    });
  }

  /** Ángulo de pantalla (atan2(dy,dx)) -> fila de dirección 0..7. */
  function dirFromAngle(a) {
    return ((Math.round((Math.PI / 2 - a) / (Math.PI / 4)) % 8) + 8) % 8;
  }

  /** Radio de colisión aproximado a partir del tamaño del sprite. */
  function bodyRadius(dex, scale = 1, form) {
    const m = animMeta(dex, 'Idle', false, form);
    const w = m ? m.w : 32;
    const vs = packDrawScale(dex, form || '');
    return G.U.clamp(w * 0.22, 5, 26) * PX * scale * vs;
  }

  /** Alto visual aproximado (para barras de vida y números de daño). */
  function bodyHeight(dex, scale = 1, form) {
    const m = animMeta(dex, 'Idle', false, form);
    const vs = packDrawScale(dex, form || '');
    return (m ? m.ay : 24) * PX * scale * vs;
  }

  /** Sombra elíptica bajo los pies, tamaño según el ShadowSize de PMD. */
  function drawShadow(ctx, dex, x, y, scale = 1, form) {
    const m = metaForm(dex, form);
    const s = m ? m.s : 1;
    const rx = [5, 8, 12][G.U.clamp(s, 0, 2)] * PX * scale;
    ctx.fillStyle = 'rgba(0,0,0,.34)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.42, 0, 0, 6.2832);
    ctx.fill();
  }

  // ---------------- Animator ----------------

  /**
   * Reproduce las animaciones de un Pokémon.
   *   loop(anim)        animación de fondo (Idle / Walk); no reinicia si ya suena
   *   play(anim, opts)  animación de una vez (Attack, Shoot, Hurt...) que tapa
   *                     a la de fondo hasta que termina
   */
  class Animator {
    constructor(dex, scale = 1, shiny = false, form) {
      this.dex = dex;
      this.form = (form === 'mega' || SKIN_FORMS.has(form) ||
        ((dex | 0) === 646 && (form === 'white' || form === 'black'))) ? form : '';
      if (this.form && this.form !== 'mega' && !shiny && G.Skins && G.Skins.shinyOnly(this.form)) this.form = '';
      this.shiny = shiny && hasShiny(dex, this.form);
      this.scale = scale;
      this.base = 'Idle';
      this.cur = 'Idle';
      this.frame = 0;
      this.t = 0;              // tiempo dentro del fotograma, en 1/60 s
      this.speed = 1;
      this.once = false;
      this.hold = false;       // se queda en el último fotograma (Faint)
      this.done = false;
      this.dir = 0;
      // Las hojas se cargan al dibujarse por primera vez; la run las precarga
      // todas con preload() para que no parpadeen al primer ataque.
    }

    loop(anim, speed = 1) {
      this.base = anim;
      if (!this.once && this.cur !== anim) this._start(anim, false);
      if (!this.once) this.speed = speed;
    }

    /** opts: { speed, hold } */
    play(anim, opts = {}) {
      this._start(anim, true);
      this.speed = opts.speed || 1;
      this.hold = !!opts.hold;
    }

    /** ¿Está sonando una animación de una vez sin terminar? */
    busy() { return this.once && !this.done; }

    /** Progreso 0..1 de la animación actual. */
    progress() {
      const m = animMeta(this.dex, this.cur, this.shiny, this.form);
      if (!m) return 1;
      let total = 0, before = 0;
      for (let i = 0; i < m.n; i++) { if (i < this.frame) before += m.d[i]; total += m.d[i]; }
      return total ? (before + this.t) / total : 1;
    }

    _start(anim, once) {
      this.cur = animName(this.dex, anim, this.shiny, this.form) || 'Idle';
      this.frame = 0; this.t = 0;
      this.once = once; this.done = false;
      this._sheet = null; this._sheetKey = '';
    }

    update(dt) {
      const m = animMeta(this.dex, this.cur, this.shiny, this.form);
      if (!m || this.done) return;
      this.t += dt * 60 * this.speed;
      let steps = 0;
      if (!m.d || !(m.d[this.frame] > 0)) { this.t = 0; return; }
      while (this.t >= m.d[this.frame]) {
        if (++steps > 64 || !(m.d[this.frame] > 0)) { this.t = 0; return; }
        this.t -= m.d[this.frame];
        this.frame++;
        if (this.frame >= m.n) {
          if (this.once) {
            if (this.hold) { this.frame = m.n - 1; this.done = true; return; }
            // Vuelve a la animación de fondo.
            this._start(this.base, false);
            this.speed = 1;
            return;
          }
          this.frame = 0;
        }
      }
    }

    /** Dibuja con los pies en (x, y). opts: { flash, alpha } */
    draw(ctx, x, y, opts = {}) {
      if (!opts) opts = {};
      let shiny = this.shiny;
      let m = animMeta(this.dex, this.cur, shiny, this.form);
      const sheetKey = this.dex + '/' + (this.form || '') + '/' + this.cur + (shiny ? '/s' : '');
      let s = this._sheetKey === sheetKey ? this._sheet : null;
      if (s && s.ready && s.img && !s.img.naturalWidth) markBroken(s);
      if (!s || s.failed || s.dropped) {
        s = sheet(this.dex, this.cur, shiny, this.form);
        this._sheet = s; this._sheetKey = sheetKey;
      }
      if (s) s.at = performance.now();
      if (this.form === 'mega' && shiny && s && s.failed) {
        shiny = false;
        m = animMeta(this.dex, this.cur, false, this.form);
        s = sheet(this.dex, this.cur, false, this.form);
        this._sheet = s; this._sheetKey = this.dex + '/' + (this.form || '') + '/' + this.cur;
        if (s) s.at = performance.now();
      }
      const k = PX * this.scale;
      if (s && !sheetOk(s)) {
        // Mientras carga esta animación, enseña Idle si ya está.
        const idle = sheet(this.dex, 'Idle', shiny, this.form);
        if (sheetOk(idle)) {
          s = idle;
          m = animMeta(this.dex, 'Idle', shiny, this.form);
          idle.at = performance.now();
        }
      }
      const frame = s === this._sheet ? this.frame : 0;
      if (!m || !sheetOk(s)) {
        // Respaldo: bolita, por si falta el fichero.
        ctx.fillStyle = opts.color || '#6b7a94';
        ctx.beginPath(); ctx.arc(x, y - 12 * k, 8 * k, 0, 6.2832); ctx.fill();
        return;
      }
      const row = Math.min(this.dir, m.r - 1);
      const alpha = opts.alpha == null ? 1 : opts.alpha;
      if (alpha <= 0) return;
      const sx = Math.min(frame, m.n - 1) * m.w, sy = row * m.h;
      const dx = Math.round(x - m.ax * k), dy = Math.round(y - m.ay * k);
      const prev = ctx.globalAlpha;
      if (alpha < 1) ctx.globalAlpha = prev * alpha;
      const lowFx = G.Settings && G.Settings.fx === 0;
      const canIvAura = IV_AURA_ENABLED && opts.ivPerfect && alpha > 0.05 &&
        (!ctx.filter || ctx.filter === 'none') && sheetOk(s);
      if (canIvAura) {
        drawIvPerfectAura(ctx, s.img, sx, sy, m.w, m.h, dx, dy, k, alpha, this._auraKey(sheetKey, frame, row));
      }
      // Destello: blanco entero (enemigos) o medio blanco encima (tu Pokémon).
      // En gráficos bajos no se crea la copia blanca (otra hoja entera en GPU).
      const noWhite = opts.flash && lowFx;
      try {
        const wh = (opts.flash && !noWhite) ? white(s.img) : null;
        if (!opts.flash || opts.softFlash || noWhite || !wh) ctx.drawImage(s.img, sx, sy, m.w, m.h, dx, dy, m.w * k, m.h * k);
        if (wh) {
          if (opts.softFlash) ctx.globalAlpha = prev * alpha * 0.55;
          ctx.drawImage(wh, sx, sy, m.w, m.h, dx, dy, m.w * k, m.h * k);
        }
      } catch (e) {
        markBroken(s);
        ctx.globalAlpha = prev;
        ctx.fillStyle = opts.color || '#6b7a94';
        ctx.beginPath(); ctx.arc(x, y - 12 * k, 8 * k, 0, 6.2832); ctx.fill();
        return;
      }
      if (this.shiny && alpha > 0.05 && (!ctx.filter || ctx.filter === 'none')) {
        drawSparkles(this, ctx, x, y, m.h * k, m.w * k, k);
      }
      ctx.globalAlpha = prev;
    }

    _auraKey(sheetKey, frame, row) { return sheetKey + ':' + frame + ':' + row; }
  }

  /** IV 100 % — híbrido (casca + dilatação). Desligado até refinar o visual. */
  const IV_AURA_ENABLED = false;
  const IV_AURA = {
    thick: 3,
    intensity: 1,
    pulse: 0.30,
    out: '#4fd4ff',
    mid: '#b8f4ff',
    core: '#ffffff'
  };
  const ivSilCache = new Map();
  const IV_SIL_MAX = 56;
  const ivDirCache = new Map();

  function ivSilFrame(img, sx, sy, w, h, color, key) {
    const id = key + '|' + color;
    let c = ivSilCache.get(id);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    try { x.drawImage(img, sx, sy, w, h, 0, 0, w, h); }
    catch (e) { return null; }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, w, h);
    if (ivSilCache.size >= IV_SIL_MAX) ivSilCache.delete(ivSilCache.keys().next().value);
    ivSilCache.set(id, c);
    return c;
  }

  function ivOffsetDirs(thick, samples) {
    const key = thick + ':' + samples;
    if (ivDirCache.has(key)) return ivDirCache.get(key);
    const set = new Set();
    const out = [];
    for (let r = 1; r <= thick; r++) {
      for (let i = 0; i < samples; i++) {
        const a = (i / samples) * 6.2832;
        const ox = Math.round(Math.cos(a) * r);
        const oy = Math.round(Math.sin(a) * r);
        const tag = ox + ',' + oy;
        if (!set.has(tag)) { set.add(tag); out.push([ox, oy]); }
      }
    }
    ivDirCache.set(key, out);
    return out;
  }

  function ivAuraDilate(ctx, sil, dx, dy, dw, dh, thick, aMul, pulse) {
    const dirs = ivOffsetDirs(thick, thick < 3 ? 12 : 16);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = aMul * pulse;
    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      ctx.drawImage(sil, dx + d[0], dy + d[1], dw, dh);
    }
    ctx.restore();
  }

  function ivAuraShell(ctx, sil, dx, dy, dw, dh, thick, aMul, pulse) {
    const cx = dx + dw * 0.5;
    const cy = dy + dh * 0.5;
    const scales = [1.04 + thick * 0.02, 1.08 + thick * 0.025, 1.12 + thick * 0.03];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < scales.length; i++) {
      const sc = scales[i] * (0.98 + pulse * 0.04);
      ctx.globalAlpha = aMul * (0.35 - i * 0.08) * pulse;
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.translate(-cx, -cy);
      ctx.drawImage(sil, dx, dy, dw, dh);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.restore();
  }

  function drawIvPerfectAura(ctx, img, sx, sy, fw, fh, dx, dy, k, alpha, key) {
    const t = performance.now() / 1000;
    const pulse = 1 + Math.sin(t * 3.2) * IV_AURA.pulse;
    const dw = fw * k;
    const dh = fh * k;
    const thick = IV_AURA.thick;
    const base = IV_AURA.intensity * alpha;
    const silOut = ivSilFrame(img, sx, sy, fw, fh, IV_AURA.out, key);
    const silMid = ivSilFrame(img, sx, sy, fw, fh, IV_AURA.mid, key);
    const silCore = ivSilFrame(img, sx, sy, fw, fh, IV_AURA.core, key);
    if (!silOut || !silMid || !silCore) return;
    ivAuraShell(ctx, silOut, dx, dy, dw, dh, thick, base * 0.55, pulse);
    ivAuraDilate(ctx, silMid, dx, dy, dw, dh, thick, base * 0.75, pulse);
    const inner = Math.max(1, Math.ceil(thick * 0.6));
    ivAuraDilate(ctx, silCore, dx, dy, dw, dh, inner, base * 0.45 * 0.8, pulse);
  }

  /** Faíscas do shiny: nascem paradas ao redor do corpo e só acendem e apagam. */
  const SPARK_N = 5;
  function spawnSpark(now) {
    const ang = Math.random() * 6.2832;
    const rad = 0.38 + Math.random() * 0.48;
    return {
      born: now,
      life: 0.4 + Math.random() * 0.75,
      nx: Math.cos(ang) * rad,
      ny: Math.sin(ang) * rad,
      hot: Math.random() < 0.6,
      big: Math.random() < 0.4
    };
  }
  function drawSparkles(anim, ctx, x, y, dh, dw, k) {
    const now = performance.now() / 1000;
    let pool = anim._sparks;
    if (!pool) {
      pool = anim._sparks = [];
      for (let i = 0; i < SPARK_N; i++) pool.push(spawnSpark(now - Math.random() * 0.9));
    }
    for (let i = 0; i < pool.length; i++) {
      if (now >= pool[i].born + pool[i].life) pool[i] = spawnSpark(now);
    }
    const cx = x;
    const cy = y - dh * 0.46;
    const rx = dw * 0.5;
    const ry = dh * 0.44;
    const base = ctx.globalAlpha;
    for (const s of pool) {
      const u = (now - s.born) / s.life;
      if (u <= 0 || u >= 1) continue;
      const a = Math.sin(u * 3.1416);
      const arm = Math.max(1, Math.round(k * (s.big ? 0.9 : 0.55)));
      const px = Math.round(cx + s.nx * rx);
      const py = Math.round(cy + s.ny * ry);
      ctx.globalAlpha = base * a;
      ctx.fillStyle = s.hot ? '#fffef6' : '#ffd56a';
      ctx.fillRect(px - arm, py, arm * 2 + 1, 1);
      ctx.fillRect(px, py - arm, 1, arm * 2 + 1);
      if (s.hot) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px, py, 1, 1);
      }
    }
    ctx.globalAlpha = base;
  }

  return { PX, count: () => sheets.size, bytes: () => totalBytes, meta, metaForm, packDrawScale, hasShiny, hovers, white, imgOk, sheetOk, animMeta, sheet, preload, beginFrame, dirFromAngle, bodyRadius, bodyHeight,
           drawShadow, Animator, ANIMS, get sheetCount() { return sheets.size; } };
})();
