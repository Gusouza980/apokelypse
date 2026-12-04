/* ============ delibird-scene.js — la tiendita del Delibird (evento de Navidad) ============
 * Escena animada de #dl-scene, mismo molde que el puesto de la Tienda Mimikyu
 * (js/ui/mimikyu-ui.js): lienzo con P píxeles de pantalla por píxel de arte,
 * actores con G.Sprites.Animator y el decorado pintado con fillRect.
 *
 * Composición: plaza de un pueblo nevado de noche. Al fondo, aurora, luna,
 * colinas con pinos y casitas con las ventanas encendidas. En el centro, el puesto:
 * postes de bastón de caramelo, toldo rojo y blanco con nieve encima y una tira de
 * luces, el letrero (#dl-sign, HTML) sobre el tejado, pared de tablas con coronas y
 * una balda de regalos, farol a la derecha y mostrador con paño verde. Delibird
 * atiende; a la izquierda un arbolito con Snorunt mirándolo; a la derecha Spheal
 * espera su turno. Si el escenario es alto, otro Delibird reparte por el cielo.
 *
 * Capas: `sky` (todo lo que no se mueve detrás del tendero) y `front` (todo lo que
 * no se mueve delante) se pintan una vez por tamaño; cada fotograma sólo pinta lo
 * vivo (estrellas, ventanas, luces, farol, nieve, brillos).
 * Con G.Settings 'calm': sin nieve en movimiento, luces fijas, sin humo ni repartidor.
 * API que usa delibird-ui.js: start(), stop(), cheer(), lookAt(screenX), say(text).
 */
G.DelibirdScene = (() => {
  const $ = G.UI.$;
  const P = 3;
  const LINES = [
    '¡Jo, jo, jo! ¡Trae bastones de caramelo!',
    'Todo lo que llevo en el saco está a la venta.',
    'Los bastones de caramelo salen de los regalos de las partidas.',
    '¡Qué frío! Compra algo y entras en calor.'
  ];
  const THANKS = ['¡Feliz Navidad!', '¡Gracias! Que no te falten regalos.', '¡Entregado! Un Delibird nunca falla.'];
  const BULB = ['#ff4d5a', '#ffd23f', '#3fdc7c', '#5ab4ff'];
  const BULB_OFF = ['#5a1a22', '#5a4a18', '#164a2a', '#1a3a5a'];
  const BULB_RGB = ['255,77,90', '255,210,63', '63,220,124', '90,180,255'];

  let cv, ctx, sky, sg, front, fg;
  let raf = 0, retryRaf = 0, last = 0, W = 0, H = 0, LW = 0, LH = 0, T = 0;
  let L = {}, parts = [], flakes = [], stars = [], windows = [], chimneys = [], ornaments = [], bulbs = [], timers = [];
  let keeper, snorunt, spheal, flyer, lights = 1, cheerT = 0;
  const glows = {};

  const calm = () => !!(G.Settings && G.Settings.get('calm'));
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------------- tamaño y disposición ----------------

  function layout() {
    const groundY = LH - Math.max(7, Math.round(LH * 0.075));
    const horizon = groundY - Math.max(8, Math.round(LH * 0.09));
    const side = Math.max(12, Math.round(LW * 0.15));
    const SW = clamp(LW - side * 2, 54, 112);
    const x0 = Math.round((LW - SW) / 2) + 3;
    const counterTop = groundY - 15;
    const roofH = 9;
    const roofY = Math.max(15, counterTop - 60);
    L = { groundY, horizon, SW, x0, x1: x0 + SW, cx: x0 + SW / 2, counterTop, roofH, roofY };
    L.openTop = roofY + roofH + 2;
    L.feet = counterTop + 3;
    L.ks = clamp(Math.min((L.feet - L.openTop - 1) / 26, SW / 42), 1.1, 1.7);
    L.treeX = Math.max(8, x0 - 11);
    L.treeH = clamp(Math.round(LH * 0.2), 24, 36);
    L.lampX = L.x1 - 9;
    L.lampY = L.openTop + 2;
    placeSign();
  }

  // El letrero HTML se apoya en el tejado: sus dos postes se pintan en `front`.
  function placeSign() {
    const s = $('dl-sign');
    L.signL = L.signR = L.signB = 0;
    if (!s || !s.offsetHeight) return;
    const h = s.offsetHeight, w = s.offsetWidth;
    const top = Math.max(6, L.roofY * P - 10 - h);
    s.style.top = top + 'px';
    // Con cielo de sobra, el bocadillo sube encima del letrero y deja ver el árbol.
    const b = $('dl-bubble');
    if (b) b.style.bottom = top > 90 ? (H - top + 12) + 'px' : '';
    L.signB = Math.ceil((top + h) / P);
    L.signL = Math.round(L.cx - w / P / 2 + 4);
    L.signR = Math.round(L.cx + w / P / 2 - 5);
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w === W && h === H && LW) return true;
    const old = LW, oldKs = L.ks;
    W = w; H = h; cv.width = W; cv.height = H;
    LW = Math.ceil(W / P); LH = Math.ceil(H / P);
    sky.width = front.width = LW; sky.height = front.height = LH;
    layout();
    buildScenery();
    if (old && keeper) {
      const k = LW / old;
      keeper.x = clamp(keeper.x * k, L.x0 + 14, L.x1 - 14);
      keeper.tx = null;
      if (Math.abs(L.ks - oldKs) > 0.05) {
        const dir = keeper.a.dir;
        keeper.a = new G.Sprites.Animator(225, L.ks * P / G.Sprites.PX, false);
        keeper.a.loop('Idle'); keeper.a.dir = dir;
      }
      snorunt.x = L.treeX + 11;
      spheal.x = Math.min(LW - 10, L.x1 + 6);
      if (flyer) flyer.on = false;
    }
    return true;
  }

  function actor(dex, scale) {
    const a = new G.Sprites.Animator(dex, scale * P / G.Sprites.PX, false);
    a.loop('Idle');
    a.dir = 0;
    return { a, x: 0, y: 0, hop: 0, vy: 0, think: 1 + Math.random() * 2 };
  }

  function bootCast() {
    keeper = actor(225, L.ks);
    keeper.x = L.cx;
    snorunt = actor(361, 0.9);
    snorunt.x = L.treeX + 11;
    snorunt.a.dir = 5;
    spheal = actor(363, 0.95);
    spheal.x = Math.min(LW - 10, L.x1 + 6);
    spheal.a.dir = 7;
    flyer = actor(225, 0.75);
    flyer.a.loop('Walk');
    flyer.on = false;
    flyer.wait = 4 + Math.random() * 5;
  }

  function seedSnow() {
    flakes = [];
    const n = clamp(Math.round(LW * LH / (calm() ? 220 : 110)), 24, 200);
    for (let i = 0; i < n; i++) {
      const near = Math.random() < 0.4;
      flakes.push({
        x: Math.random() * LW, y: Math.random() * LH, near,
        v: near ? 9 + Math.random() * 6 : 4 + Math.random() * 3,
        d: near ? 3 + Math.random() * 3 : 1.5 + Math.random() * 2, ph: Math.random() * 6.3
      });
    }
  }

  // ---------------- arranque ----------------

  function start(tries) {
    tries = (typeof tries === 'number') ? tries : 0;
    cancelAnimationFrame(retryRaf);
    cv = $('dl-scene');
    if (!cv) return;
    ctx = cv.getContext('2d');
    if (!sky) {
      sky = document.createElement('canvas'); sg = sky.getContext('2d');
      front = document.createElement('canvas'); fg = front.getContext('2d');
    }
    W = 0; H = 0;
    timers.forEach(clearTimeout); timers = [];
    parts = [];
    cheerT = 0;
    if (!resize()) { if (tries < 90) retryRaf = requestAnimationFrame(() => start(tries + 1)); return; }
    bootCast();
    seedSnow();
    lights = calm() ? 1 : 0;
    at(lights ? 300 : 1300, greet);
    cancelAnimationFrame(raf);
    last = performance.now();
    frame(last);
  }

  function stop() {
    cancelAnimationFrame(raf); cancelAnimationFrame(retryRaf); raf = 0;
    timers.forEach(clearTimeout); timers = [];
  }

  function greet() { say(G.U.pick(LINES)); }

  function say(text) {
    const b = $('dl-bubble');
    if (!b) return;
    const t = G.T(text);
    b.textContent = t;
    b.classList.remove('hide');
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
    at(5200, () => { if (b.textContent === t && !b.dataset.hold) b.classList.add('hide'); });
  }

  function cheer() {
    if (!keeper) return;
    keeper.vy = -80;
    keeper.tx = null;
    keeper.a.dir = 0;
    keeper.a.play('Attack');
    cheerT = 1.6;
    lights = 1;
    at(180, () => { if (snorunt) snorunt.vy = -46; });
    at(320, () => { if (spheal) spheal.vy = -52; });
    const cols = ['#ff4d5a', '#ffd23f', '#3fdc7c', '#f4fbff', '#7fd0ff'];
    const n = calm() ? 10 : 30;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 30 + Math.random() * 52;
      parts.push({ x: keeper.x, y: L.feet - 18, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1 + Math.random(), c: G.U.pick(cols) });
    }
    say(G.U.pick(THANKS));
  }

  function lookAt(screenX) {
    if (!cv || !keeper || lights < 0.6 || keeper.a.busy()) return;
    const r = cv.getBoundingClientRect();
    const x = (screenX - r.left) / P;
    keeper.a.dir = x > keeper.x + 6 ? 2 : x < keeper.x - 6 ? 6 : 0;
  }

  // ---------------- bucle ----------------

  function frame(now) {
    raf = 0;
    if (!cv || !G.UI.isOpen('scr-delibird')) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; T += dt;
    resize();
    const still = calm();
    if (lights < 1) lights = Math.min(1, lights + dt * 0.85);
    if (cheerT > 0) cheerT = Math.max(0, cheerT - dt);

    stepKeeper(keeper, dt);
    stepGuest(snorunt, dt, [5, 5, 0, 1], 0.25);
    stepGuest(spheal, dt, [7, 6, 0, 7], 0.4);
    if (!still && L.roofY > 42) stepFlyer(dt); else flyer.on = false;
    if (!still) for (const f of flakes) {
      f.y += f.v * dt;
      f.x += (Math.sin(T * 0.9 + f.ph) * f.d + 1.2) * dt;
      if (f.y > LH + 1) { f.y = -2; f.x = Math.random() * LW; }
      if (f.x > LW + 1) f.x = -1;
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      if (p.smoke) { p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      p.vy += 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (!still && Math.random() < dt * 1.6 && chimneys.length) {
      const c = G.U.pick(chimneys);
      parts.push({ x: c.x + 0.5, y: c.y - 1, vx: 0.8 + Math.random(), vy: -2.2 - Math.random(), t: 0, life: 3.4, c: '#8a9cc0', smoke: 1 });
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(P, 0, 0, P, 0, 0);
    ctx.drawImage(sky, 0, 0);
    drawSkyLive(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (flyer.on) blit(flyer, flyer.x, flyer.y + Math.sin(T * 5) * 1.2, 0.9);
    blit(keeper, keeper.x, L.feet - keeper.hop, 1);
    ctx.setTransform(P, 0, 0, P, 0, 0);
    ctx.drawImage(front, 0, 0);
    drawFrontLive(ctx, still);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    blit(snorunt, snorunt.x, L.groundY + 3 - snorunt.hop, 1);
    blit(spheal, spheal.x, L.groundY + 3 - spheal.hop, 1);
    drawGlow(still);
    drawSnow();
    drawParts();
    raf = requestAnimationFrame(frame);
  }

  function stepKeeper(k, dt) {
    k.a.update(dt);
    const span = Math.max(4, L.SW / 2 - 24);
    if (k.tx != null) {
      const d = k.tx - k.x, s = 24 * dt;
      if (Math.abs(d) <= s) { k.x = k.tx; k.tx = null; k.a.loop('Idle'); k.a.dir = 0; }
      else { k.x += Math.sign(d) * s; k.a.dir = d > 0 ? 2 : 6; }
    } else if ((k.think -= dt) <= 0 && lights >= 1 && !k.a.busy()) {
      k.think = 2.2 + Math.random() * 2.6;
      const r = Math.random();
      if (calm()) { k.a.dir = r < 0.6 ? 0 : r < 0.8 ? 2 : 6; }
      else if (r < 0.42) { k.tx = L.cx + (Math.random() * 2 - 1) * span; k.a.loop('Walk'); }
      else if (r < 0.62) k.vy = -68;
      else if (r < 0.78) k.a.play('Attack');
      else k.a.dir = r < 0.9 ? 2 : 6;
    }
    hop(k, dt);
  }

  function stepGuest(k, dt, dirs, hopOdds) {
    k.a.update(dt);
    if ((k.think -= dt) <= 0) {
      k.think = 2.6 + Math.random() * 3;
      k.a.dir = G.U.pick(dirs);
      if (!calm() && Math.random() < hopOdds) k.vy = -40;
    }
    hop(k, dt);
  }

  // El repartidor cruza el cielo por encima del tejado de vez en cuando.
  function stepFlyer(dt) {
    const f = flyer;
    f.a.update(dt);
    if (!f.on) {
      if ((f.wait -= dt) > 0) return;
      f.on = true;
      f.dirX = Math.random() < 0.5 ? 1 : -1;
      f.x = f.dirX > 0 ? -12 : LW + 12;
      f.y = clamp(L.roofY * (0.35 + Math.random() * 0.3), 14, L.roofY - 14);
      f.a.dir = f.dirX > 0 ? 2 : 6;
      return;
    }
    f.x += f.dirX * 20 * dt;
    if (Math.random() < dt * 8) {
      parts.push({ x: f.x - f.dirX * 4, y: f.y - 6 + Math.random() * 3, vx: -f.dirX * 3, vy: 4, t: 0, life: 0.9, c: '#ffe8a0' });
    }
    if (f.x < -16 || f.x > LW + 16) { f.on = false; f.wait = 9 + Math.random() * 9; }
  }

  function hop(k, dt) {
    if (!k.vy && !k.hop) return;
    k.vy += 280 * dt; k.hop -= k.vy * dt;
    if (k.hop <= 0) { k.hop = 0; k.vy = 0; }
  }

  function blit(k, x, y, alpha) {
    if (!k) return;
    k.a.draw(ctx, Math.round(x * P), Math.round(y * P), { alpha });
  }

  // ---------------- decorado fijo ----------------

  const SKY = [[0, [4, 9, 26]], [0.6, [12, 30, 74]], [1, [40, 66, 120]]];
  function skyRGB(y) {
    const t = clamp(y / L.horizon, 0, 1);
    let i = 0;
    while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++;
    const [ta, a] = SKY[i], [tb, b] = SKY[i + 1];
    const u = (t - ta) / (tb - ta);
    return `rgb(${a.map((v, j) => (v + (b[j] - v) * u) | 0).join(',')})`;
  }

  function disc(g, cx, cy, r, c) {
    for (let y = -r; y <= r; y++) {
      const w = Math.round(Math.sqrt(r * r - y * y));
      R(g, cx - w, cy + y, w * 2 + 1, 1, typeof c === 'function' ? c(cy + y) : c);
    }
  }

  // ¿Cae (x, y) dentro del puesto? Lo que está detrás no debe pintarse encima.
  const inStall = (x, y) => x > L.x0 - 6 && x < L.x1 + 6 && y > L.roofY - 8;

  function buildScenery() {
    buildSky(sg);
    buildFront(fg);
  }

  function buildSky(g) {
    const { groundY, horizon, x0, x1, roofY, openTop, counterTop } = L;
    g.clearRect(0, 0, LW, LH);
    for (let y = 0; y <= horizon; y++) R(g, 0, y, LW, 1, skyRGB(y));
    // Aurora verde: cortinas que cuelgan y se apagan hacia abajo (sólo si hay cielo).
    if (roofY > 34) {
      const top = Math.round(roofY * 0.3) + 4;
      for (let x = 0; x < LW; x++) {
        const c = top + Math.round(Math.sin(x * 0.06) * 4 + Math.sin(x * 0.017 + 1) * 7);
        const s = 0.55 + 0.45 * Math.sin(x * 0.11 + Math.sin(x * 0.03) * 2);
        for (let k = 0; k < 16; k++) {
          const a = (1 - k / 16) * 0.17 * s;
          g.fillStyle = k < 2 ? `rgba(170,250,200,${a + 0.05})` : `rgba(47,184,106,${a})`;
          g.fillRect(x, c + k, 1, 1);
        }
      }
    }
    // Luna creciente con un halo leve.
    const mr = roofY > 34 ? 6 : 4;
    const mx = Math.round(LW * 0.84), my = Math.max(mr + 3, Math.round(Math.min(roofY - 10, horizon * 0.2)));
    L.moon = { x: mx, y: my, r: mr };
    g.fillStyle = 'rgba(207,232,255,0.05)';
    disc(g, mx, my, mr + 5, 'rgba(207,232,255,0.05)');
    disc(g, mx, my, mr + 2, 'rgba(207,232,255,0.06)');
    disc(g, mx, my, mr, '#f7f0d6');
    R(g, mx - 2, my + 1, 2, 1, '#e2d6ae'); R(g, mx - 3, my - 2, 1, 1, '#e2d6ae');
    disc(g, mx + Math.ceil(mr * 0.55), my - Math.ceil(mr * 0.35), mr, skyRGB);
    // Colinas lejanas con pinos.
    const hill1 = x => horizon - 7 - Math.round(Math.sin(x * 0.05 + 0.7) * 3 + Math.sin(x * 0.13) * 1.5);
    for (let x = 0; x < LW; x++) {
      const y = hill1(x);
      R(g, x, y, 1, horizon - y + 1, '#1a3462');
      R(g, x, y, 1, 1, '#5d7fb5');
    }
    for (let i = 0; i < LW / 5; i++) {
      const x = Math.round(hash(i * 3.1) * LW), h = 4 + Math.round(hash(i * 7.7) * 4);
      const b = hill1(x) + 2;
      for (let r = 0; r < h; r++) {
        const w = Math.max(0, Math.round((r / h) * 2.4));
        R(g, x - w, b - h + r, w * 2 + 1, 1, '#0c1c3c');
      }
      if (hash(i * 5.3) > 0.4) R(g, x, b - h, 1, 1, '#8aa6d2');
    }
    const hill2 = x => horizon - 3 - Math.round(Math.sin(x * 0.09 + 2) * 2 + Math.sin(x * 0.031) * 1.5);
    for (let x = 0; x < LW; x++) {
      const y = hill2(x);
      R(g, x, y, 1, horizon - y + 1, '#25467a');
      R(g, x, y, 1, 1, '#9db6da');
    }
    // Pueblo: casitas con tejado nevado; las ventanas se encienden en vivo.
    windows = []; chimneys = [];
    let x = 1 + Math.round(hash(91) * 4), n = 0;
    while (x < LW - 6) {
      const w = 7 + Math.round(hash(n * 2.3 + 1) * 4), h = 4 + Math.round(hash(n * 4.1 + 2) * 3);
      if (x + w > LW - 1) break;
      house(g, x, horizon + 1, w, h, n);
      x += w + 3 + Math.round(hash(n * 6.7 + 3) * 7);
      n++;
    }
    // Suelo de nieve: más azul al fondo, casi blanco delante.
    for (let y = horizon + 1; y < LH; y++) {
      const t = (y - horizon) / (LH - horizon);
      const a = [70, 98, 150], b = [214, 228, 246];
      R(g, 0, y, LW, 1, `rgb(${a.map((v, j) => (v + (b[j] - v) * Math.pow(t, 0.7)) | 0).join(',')})`);
    }
    for (let i = 0; i < LW * 0.6; i++) {
      const sx = Math.round(hash(i * 1.7 + 40) * LW), sy = horizon + 2 + Math.round(hash(i * 2.9 + 41) * (LH - horizon - 2));
      R(g, sx, sy, 1, 1, hash(i) > 0.5 ? '#ffffff' : '#b6c8e4');
    }
    // Huellas de Snorunt del árbol al mostrador.
    for (let fx = L.treeX + 3, i = 0; fx < x0 - 1; fx += 3, i++) R(g, fx, groundY + 2 + (i % 2), 1, 1, '#9fb4d6');
    // Sombra del puesto en la nieve.
    g.fillStyle = 'rgba(30,50,100,0.32)';
    g.fillRect(x0 - 4, groundY, L.SW + 8, 3);
    // Interior del puesto: pared de tablas, coronas y balda de regalos.
    const ix0 = x0 + 2, ix1 = x1 - 2, iw = ix1 - ix0;
    R(g, ix0, openTop - 2, iw, counterTop - openTop + 3, '#4a2616');
    for (let y = openTop + 2; y < counterTop; y += 4) R(g, ix0, y, iw, 1, '#3a1c10');
    for (let y = openTop + 2, r = 0; y < counterTop; y += 4, r++) {
      for (let sx = ix0 + 5 + (r % 2) * 6; sx < ix1; sx += 12) R(g, sx, y + 1, 1, 3, '#3a1c10');
    }
    R(g, ix0, openTop - 2, iw, 3, '#24100a');
    R(g, ix0, openTop + 1, iw, 1, '#5e321c');
    const shelf = openTop + Math.round((counterTop - openTop) * 0.46);
    L.shelf = shelf;
    if (counterTop - openTop > 22) {
      R(g, ix0, shelf, iw, 1, '#b0743e');
      R(g, ix0, shelf + 1, iw, 1, '#24100a');
      gift(g, ix0 + 2, shelf, 4, 3, '#e5343c', '#ffd23f');
      gift(g, ix0 + 7, shelf, 3, 4, '#2fb86a', '#f4fbff');
      gift(g, ix1 - 6, shelf, 4, 4, '#3a7bd5', '#ffd23f');
      gift(g, ix1 - 10, shelf, 3, 2, '#ffd23f', '#e5343c');
      wreath(g, ix0 + 6, openTop + Math.max(5, Math.round((shelf - openTop) * 0.45)));
      wreath(g, ix1 - 7, openTop + Math.max(5, Math.round((shelf - openTop) * 0.45)));
    } else {
      wreath(g, ix0 + 6, openTop + 5);
      wreath(g, ix1 - 7, openTop + 5);
    }
    // Estrellas: lejos de la luna, del puesto y de las colinas.
    stars = [];
    for (let i = 0; i < 400 && stars.length < LW * 0.3; i++) {
      const sx = Math.random() * LW, sy = Math.random() * (horizon - 14);
      if (Math.hypot(sx - mx, sy - my) < mr + 4 || inStall(sx, sy)) continue;
      stars.push({ x: sx | 0, y: sy | 0, p: Math.random() * 6.3, big: Math.random() < 0.12 });
    }
  }

  function house(g, x, base, w, h, n) {
    const top = base - h;
    R(g, x, top, w, h, '#353a62');
    R(g, x + w - 2, top, 2, h, '#2a2e50');
    const rows = Math.ceil((w + 2) / 2);
    for (let r = 0; r < rows; r++) {
      const rw = Math.max(1, w + 2 - (rows - 1 - r) * 2);
      R(g, x + (w - rw) / 2, top - rows + r, rw, 1, r === rows - 1 ? '#a9bddc' : '#e6eef9');
    }
    if (hash(n * 3.3 + 7) > 0.35) {
      const cx = x + w - 3, cy = top - rows + 1;
      R(g, cx, cy - 2, 2, 3, '#4a3a48');
      R(g, cx, cy - 3, 2, 1, '#e6eef9');
      if (!inStall(cx, cy)) chimneys.push({ x: cx, y: cy - 3 });
    }
    const wy = top + 1 + (h > 5 ? 1 : 0);
    for (let wx = x + 1 + (w % 2); wx < x + w - 2; wx += 4) {
      if (!inStall(wx, wy)) windows.push({ x: wx, y: wy, ph: hash(wx * 1.3 + n) * 6.3 });
    }
    if (h >= 6 && w >= 9) R(g, x + 1, base - 3, 2, 3, '#1e2140');
  }

  function gift(g, x, base, w, h, c, rib) {
    R(g, x, base - h, w, h, c);
    R(g, x + w - 1, base - h, 1, h, 'rgba(0,0,0,0.28)');
    R(g, x + (w >> 1), base - h, 1, h, rib);
    R(g, x, base - h + (h >> 1), w, 1, rib);
    R(g, x + (w >> 1) - 1, base - h - 1, 1, 1, rib);
    R(g, x + (w >> 1) + 1, base - h - 1, 1, 1, rib);
  }

  function wreath(g, cx, cy) {
    const ring = [[-1, -3], [0, -3], [1, -3], [-2, -2], [2, -2], [-3, -1], [3, -1], [-3, 0], [3, 0], [-3, 1], [3, 1], [-2, 2], [2, 2], [-1, 3], [1, 3]];
    for (const [dx, dy] of ring) R(g, cx + dx, cy + dy, 1, 1, dy < 0 ? '#2fb86a' : '#17663a');
    R(g, cx - 2, cy - 2, 1, 1, '#7fe0a0');
    R(g, cx + 2, cy - 1, 1, 1, '#e5343c'); R(g, cx - 2, cy + 1, 1, 1, '#e5343c');
    R(g, cx - 1, cy + 3, 3, 1, '#e5343c'); R(g, cx, cy + 4, 1, 1, '#9a1424');
  }

  function candyPost(g, x, y0, y1) {
    for (let y = y0; y < y1; y++) {
      for (let i = 0; i < 3; i++) {
        const red = (((y - i) >> 1) % 3 + 3) % 3 === 0;
        const c = red ? (i === 2 ? '#a51c28' : '#e5343c') : (i === 2 ? '#c2cfe0' : '#f4fbff');
        R(g, x + i, y, 1, 1, c);
      }
    }
  }

  function buildFront(g) {
    const { x0, x1, SW, roofY, roofH, groundY, counterTop, cx } = L;
    g.clearRect(0, 0, LW, LH);
    // Postes del letrero sobre el tejado.
    if (L.signB && L.signB < roofY - 3) {
      for (const px of [L.signL, L.signR]) {
        R(g, px, L.signB - 1, 2, roofY - 3 - L.signB + 2, '#5a3018');
        R(g, px, L.signB - 1, 1, roofY - 3 - L.signB + 2, '#8a5530');
      }
    }
    // Postes de bastón de caramelo.
    candyPost(g, x0 - 1, roofY + roofH, groundY + 1);
    candyPost(g, x1 - 2, roofY + roofH, groundY + 1);
    // Toldo: faldón en pendiente, franjas, festón y nieve encima.
    const ax0 = x0 - 4, ax1 = x1 + 4;
    for (let k = 0; k < 3; k++) {
      const y = roofY - 3 + k, inset = 3 - k;
      for (let x = ax0 + inset; x < ax1 - inset; x++) {
        const red = (Math.floor((x - ax0) / 5) % 2) === 0;
        R(g, x, y, 1, 1, red ? '#9a1424' : '#b8c6da');
      }
    }
    for (let x = ax0; x < ax1; x++) {
      const i = Math.floor((x - ax0) / 5), red = i % 2 === 0, lx = (x - ax0) % 5;
      R(g, x, roofY, 1, roofH, red ? '#d42a36' : '#f2f6fb');
      R(g, x, roofY + 1, 1, 1, red ? '#a51c28' : '#c9d6e6');
      R(g, x, roofY + roofH - 1, 1, 1, red ? '#b8202c' : '#dde6f2');
      if (lx >= 1 && lx <= 3) R(g, x, roofY + roofH, 1, 1, red ? '#b8202c' : '#d5dfeb');
      if (lx === 2) R(g, x, roofY + roofH + 1, 1, 1, red ? '#8a1420' : '#aebcd2');
    }
    for (let x = ax0 - 1; x <= ax1; x++) {
      const bump = (hash(x * 0.37) > 0.55 ? 1 : 0) + (hash(x * 0.71 + 3) > 0.85 ? 1 : 0);
      R(g, x, roofY - 4 - bump, 1, 2 + bump, '#f4fbff');
      R(g, x, roofY - 2, 1, 1, '#d6e6f7');
      if (hash(x * 1.9) > 0.55) R(g, x, roofY, 1, 1, '#f4fbff');
    }
    for (let x = ax0 + 2; x < ax1; x += 5) {
      const len = 1 + Math.floor(hash(x * 2.3) * 3);
      if (hash(x * 4.1) > 0.35) R(g, x, roofY + roofH + 2, 1, len, '#cfe8ff');
    }
    // Tira de luces en tres guirnaldas.
    bulbs = [];
    const seg = (ax1 - ax0) / 3;
    const wireY = x => roofY + roofH + 1 + Math.round(Math.sin((((x - ax0) % seg) / seg) * Math.PI) * 2.5);
    for (let x = ax0; x < ax1; x++) R(g, x, wireY(x), 1, 1, '#14261a');
    for (let x = ax0 + 2, i = 0; x < ax1 - 1; x += 4, i++) bulbs.push({ x, y: wireY(x) + 1, c: i % 4, i });
    // Farol colgado a la derecha.
    const lx = L.lampX, ly = L.lampY;
    R(g, lx + 2, roofY + roofH, 1, ly - roofY - roofH, '#2a2434');
    R(g, lx, ly, 5, 1, '#2a2030'); R(g, lx + 1, ly - 1, 3, 1, '#2a2030');
    R(g, lx, ly + 1, 1, 5, '#c9a040'); R(g, lx + 4, ly + 1, 1, 5, '#a07a28');
    R(g, lx, ly + 6, 5, 1, '#2a2030'); R(g, lx + 1, ly + 7, 3, 1, '#2a2030');
    // Mostrador.
    R(g, x0 - 2, counterTop, SW + 4, 2, '#d39a5e');
    R(g, x0 - 2, counterTop, SW + 4, 1, '#e8b47a');
    R(g, x0 - 2, counterTop + 2, SW + 4, 1, '#7a4422');
    R(g, x0 - 1, counterTop + 3, SW + 2, groundY - counterTop - 2, '#6b3a1e');
    for (let x = x0 + 4; x < x1 - 2; x += 6) R(g, x, counterTop + 3, 1, groundY - counterTop - 2, '#552c14');
    // Paño verde con ribete dorado y lazo.
    const c0 = x0 + 2, c1 = x1 - 2, cb = counterTop + 9;
    R(g, c0, counterTop + 1, c1 - c0, cb - counterTop - 1, '#1f7a45');
    for (let x = c0 + 2; x < c1; x += 5) { R(g, x, counterTop + 3, 1, cb - counterTop - 3, '#2fa05f'); R(g, x + 2, counterTop + 3, 1, cb - counterTop - 3, '#145a34'); }
    R(g, c0, counterTop + 1, c1 - c0, 1, '#2fb86a');
    for (let x = c0; x < c1; x++) {
      const lx2 = (x - c0) % 4;
      if (lx2 >= 1 && lx2 <= 2) R(g, x, cb, 1, 1, '#1f7a45');
      R(g, x, cb + (lx2 >= 1 && lx2 <= 2 ? 1 : 0), 1, 1, '#ffd23f');
    }
    R(g, c0, counterTop + 1, 1, cb - counterTop, '#145a34'); R(g, c1 - 1, counterTop + 1, 1, cb - counterTop, '#145a34');
    const bx = Math.round(cx) - 3, by = counterTop + 3;
    R(g, bx, by, 2, 3, '#e5343c'); R(g, bx + 4, by, 2, 3, '#e5343c'); R(g, bx + 2, by + 1, 2, 2, '#ff6a6a');
    R(g, bx, by, 1, 1, '#ff8a8a'); R(g, bx + 1, by + 3, 1, 3, '#c41a26'); R(g, bx + 4, by + 3, 1, 3, '#c41a26');
    // Nieve amontonada al pie del mostrador.
    for (let x = x0 - 4; x <= x1 + 3; x++) {
      const h = 1 + (hash(x * 0.53 + 9) > 0.55 ? 1 : 0) + (hash(x * 0.29 + 2) > 0.85 ? 1 : 0);
      R(g, x, groundY + 1 - h, 1, h, '#eef5fc');
      R(g, x, groundY + 1 - h, 1, 1, '#ffffff');
    }
    // Encima del mostrador: regalos a la izquierda, tarro de bastones a la derecha.
    const gx = x0 + 3;
    gift(g, gx, counterTop, 8, 6, '#d42a36', '#ffd23f');
    gift(g, gx + 2, counterTop - 6, 5, 4, '#2fb86a', '#ff6a6a');
    gift(g, gx + 9, counterTop, 3, 3, '#3a7bd5', '#f4fbff');
    const jx = x1 - 9, jy = counterTop;
    const cane = (x, top, flip) => {
      for (let y = top; y < jy - 2; y++) R(g, x, y, 1, 1, ((y - top) >> 1) % 2 ? '#f4fbff' : '#e5343c');
      R(g, x + (flip ? 1 : -1), top - 1, 1, 1, '#f4fbff'); R(g, x, top - 1, 1, 1, '#e5343c');
      R(g, x + (flip ? 2 : -2), top, 1, 1, '#e5343c');
    };
    cane(jx + 1, jy - 10, true); cane(jx + 3, jy - 11, false); cane(jx + 4, jy - 9, true);
    g.fillStyle = 'rgba(170,210,245,0.45)'; g.fillRect(jx, jy - 6, 6, 6);
    R(g, jx, jy - 6, 6, 1, '#e8f4ff'); R(g, jx, jy - 5, 1, 5, '#cfe8ff'); R(g, jx + 5, jy - 5, 1, 5, '#7fa6cc');
    R(g, jx + 1, jy - 1, 4, 1, '#7fa6cc');
    // Arbolito con regalos.
    tree(g, L.treeX, groundY + 2, L.treeH);
  }

  function tree(g, cx, base, th) {
    R(g, cx - 1, base - 3, 3, 3, '#5a3018'); R(g, cx - 1, base - 3, 1, 3, '#7a4a28');
    const top = base - th;
    const fh = base - 3 - (top + 3), tiers = 4, tierH = fh / tiers;
    ornaments = [];
    for (let r = 0; r < fh; r++) {
      const y = top + 3 + r, t = Math.min(tiers - 1, Math.floor(r / tierH)), local = (r - t * tierH) / tierH;
      const half = Math.round(1 + t * 1.7 + local * 3.4);
      R(g, cx - half, y, half * 2 + 1, 1, '#17663a');
      R(g, cx - half, y, 1, 1, '#0f4a2a'); R(g, cx + half, y, 1, 1, '#0f4a2a');
      R(g, cx - half + 1, y, Math.max(1, (half / 2) | 0), 1, '#2a8a50');
      R(g, cx + Math.ceil(half / 2), y, Math.max(1, (half / 2) | 0), 1, '#125232');
      if (local > 0.78) {
        R(g, cx - half, y, 2, 1, '#e6f0fb'); R(g, cx + half - 1, y, 2, 1, '#e6f0fb');
        if (half > 3) R(g, cx - 1 + (t % 2 ? 2 : -2), y, 2, 1, '#e6f0fb');
      }
      if (Math.abs(local - 0.55) < 0.5 / tierH && t > 0) {
        const n = t + 1;
        for (let j = 0; j < n; j++) {
          const ox = Math.round((j - (n - 1) / 2) * ((half * 2 - 2) / Math.max(1, n - 1 || 1)) * (n > 1 ? 1 : 0));
          ornaments.push({ x: cx + ox, y, c: (t * 3 + j) % 4, ph: hash(t * 10 + j) * 6.3 });
        }
      }
    }
    L.star = { x: cx, y: top + 1 };
    R(g, cx, top, 1, 3, '#e5a21e'); R(g, cx - 1, top + 1, 3, 1, '#e5a21e');
    gift(g, cx - 7, base, 4, 3, '#e5343c', '#ffd23f');
    gift(g, cx + 4, base, 3, 2, '#3a7bd5', '#f4fbff');
  }

  // ---------------- lo que se mueve ----------------

  function drawSkyLive(g) {
    for (const s of stars) {
      const k = Math.sin(T * 1.8 + s.p);
      if (k < -0.35) continue;
      R(g, s.x, s.y, 1, 1, k > 0.6 ? '#ffffff' : '#a8c4e8');
      if (s.big && k > 0.75) {
        g.fillStyle = 'rgba(207,232,255,0.55)';
        g.fillRect(s.x - 1, s.y, 1, 1); g.fillRect(s.x + 1, s.y, 1, 1);
        g.fillRect(s.x, s.y - 1, 1, 1); g.fillRect(s.x, s.y + 1, 1, 1);
      }
    }
    for (const w of windows) {
      const on = Math.sin(T * 0.11 + w.ph * 7) > -0.8;
      R(g, w.x, w.y, 2, 2, !on ? '#1c2140' : Math.sin(T * 3 + w.ph) > -0.6 ? '#ffcf6a' : '#e8a848');
    }
  }

  function bulbOn(b, still) {
    if (b.i >= lights * bulbs.length) return false;
    if (cheerT > 0) return ((b.i + Math.floor(T * 12)) % 2) === 0;
    if (still) return true;
    return ((b.i + Math.floor(T * 2.5)) % 5) !== 0;
  }

  function drawFrontLive(g, still) {
    for (const b of bulbs) {
      const on = bulbOn(b, still);
      R(g, b.x, b.y, 1, 2, on ? BULB[b.c] : BULB_OFF[b.c]);
      if (on) R(g, b.x, b.y, 1, 1, '#ffffff');
    }
    const lx = L.lampX, ly = L.lampY, fl = still ? 0 : Math.sin(T * 13) + Math.sin(T * 7.3);
    R(g, lx + 1, ly + 1, 3, 5, '#ffb84a');
    R(g, lx + 2, ly + 2 + (fl > 0.8 ? 1 : 0), 1, 3, '#fff4c8');
    for (const o of ornaments) {
      const tw = still ? 1 : Math.sin(T * 2.2 + o.ph);
      R(g, o.x, o.y, 1, 1, tw > -0.2 ? BULB[o.c] : BULB_OFF[o.c]);
    }
    if (L.star) {
      const s = L.star, k = still ? 1 : Math.sin(T * 2.6);
      R(g, s.x, s.y - 1, 1, 3, '#ffd23f'); R(g, s.x - 1, s.y, 3, 1, '#ffd23f');
      R(g, s.x, s.y, 1, 1, '#fff8d0');
      if (k > 0.7) { R(g, s.x, s.y - 2, 1, 1, '#fff8d0'); R(g, s.x - 2, s.y, 1, 1, '#fff8d0'); R(g, s.x + 2, s.y, 1, 1, '#fff8d0'); }
    }
  }

  function glow(rgb) {
    if (glows[rgb]) return glows[rgb];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(0.35, `rgba(${rgb},0.45)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return (glows[rgb] = c);
  }

  function halo(rgb, x, y, r, a, sy) {
    if (a <= 0.01) return;
    ctx.globalAlpha = Math.min(1, a);
    const rx = r * P, ry = r * P * (sy || 1);
    ctx.drawImage(glow(rgb), x * P - rx, y * P - ry, rx * 2, ry * 2);
  }

  function drawGlow(still) {
    const fl = still ? 0 : Math.sin(T * 11) * 0.04 + Math.sin(T * 6.1) * 0.03;
    const lit = Math.min(1, lights * 1.4);
    ctx.globalCompositeOperation = 'lighter';
    halo('255,170,80', L.cx, (L.openTop + L.counterTop) / 2, L.SW * 0.55, (0.16 + fl) * lit, 0.7);
    halo('255,190,100', L.lampX + 2.5, L.lampY + 3.5, 20, (0.32 + fl * 2) * lit);
    halo('255,170,80', L.cx, L.groundY + 3, L.SW * 0.6, (0.2 + fl) * lit, 0.22);
    for (const b of bulbs) if (bulbOn(b, still)) halo(BULB_RGB[b.c], b.x + 0.5, b.y + 1, 4.5, 0.42);
    if (L.star) halo('255,210,63', L.star.x + 0.5, L.star.y + 0.5, 7, still ? 0.4 : 0.32 + Math.sin(T * 2.6) * 0.12);
    if (L.moon) halo('207,232,255', L.moon.x, L.moon.y, L.moon.r * 3, 0.12);
    for (const w of windows) halo('255,190,100', w.x + 1, w.y + 1, 3.5, 0.18);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawSnow() {
    for (const f of flakes) {
      const x = Math.round(f.x * P), y = Math.round(f.y * P);
      if (f.near) { ctx.fillStyle = 'rgba(244,251,255,0.92)'; ctx.fillRect(x, y, P, P); }
      else { ctx.fillStyle = 'rgba(207,232,255,0.55)'; ctx.fillRect(x, y, 2, 2); }
    }
  }

  function drawParts() {
    for (const p of parts) {
      const a = 1 - p.t / p.life;
      ctx.globalAlpha = p.smoke ? a * 0.35 : Math.min(1, a * 1.6);
      ctx.fillStyle = p.c;
      const s = p.smoke ? 2 * P : P;
      ctx.fillRect(Math.round(p.x) * P, Math.round(p.y) * P, s, s);
    }
    ctx.globalAlpha = 1;
  }

  return { start, stop, cheer, lookAt, say };
})();
