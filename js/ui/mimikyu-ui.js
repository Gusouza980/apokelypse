/* ============ mimikyu-ui.js — Tienda Mimikyu (evento) ============
 * Sólo existe mientras G.Season está en halloween. Al dejar id en null,
 * el menú deja de ofrecerla. Las calabazas viven en save.pumpkins (libreta
 * `pk`), igual que las monedas: gastarlas aquí no se pierde al fusionar.
 *   Tickets: el amarillo cuesta 1, el morado (×10) cuesta 10. Se pueden
 *   repetir. Skins de Halloween, una sola vez y para toda la línea
 *   evolutiva: iniciales (1, 4, 7) 500 calabazas, comunes (81, 92) 300,
 *   legendarios (150, 249, 384, 487) 1000.
 */
G.MimikyuUI = (() => {
  const $ = G.UI.$;
  const P = 3;
  const KS = 240;
  const GOODS = [
    { id: 't1', kind: 'ticket', ticket: 't1', n: 1, price: 1, icon: 'ticket', name: 'Ticket amarillo', desc: 'Una tirada del gacha.' },
    { id: 't10', kind: 'ticket', ticket: 't10', n: 1, price: 10, icon: 'ticket10', name: 'Ticket morado', desc: 'Diez tiradas del gacha.' },
    { id: 'skin4', kind: 'skin', dex: 4, price: 500 },
    { id: 'skin1', kind: 'skin', dex: 1, price: 500 },
    { id: 'skin7', kind: 'skin', dex: 7, price: 500 },
    { id: 'skin92', kind: 'skin', dex: 92, price: 300 },
    { id: 'skin81', kind: 'skin', dex: 81, price: 300 },
    { id: 'skin150', kind: 'skin', dex: 150, price: 1000 },
    { id: 'skin249', kind: 'skin', dex: 249, price: 1000 },
    { id: 'skin384', kind: 'skin', dex: 384, price: 1000 },
    { id: 'skin487', kind: 'skin', dex: 487, price: 1000 }
  ];
  const SKIN_DESC = 'Se desbloquea para toda la línea evolutiva.';
  const LINES = [
    '¡Truco o trato... si traes calabazas!',
    'El disfraz es de Pikachu. La tienda, no.',
    'Un ticket amarillo por una calabaza. El morado pide diez.'
  ];
  const THANKS = ['¡Trato hecho!', '¡Gracias! Vuelve con más calabazas.'];

  function balance() {
    const s = G.DB && G.DB.save;
    return s ? (s.pumpkins | 0) : 0;
  }

  function ownedSkin(dex) { return !!(G.Skins && G.Skins.owns(dex, 'halloween')); }

  function buy(id) {
    const g = GOODS.find(x => x.id === id);
    const s = G.DB && G.DB.save;
    if (!g || !s) return { ok: false };
    if (!G.Season || !G.Season.is('halloween')) return { ok: false, error: 'La tienda está cerrada.' };
    if (g.kind === 'skin' && ownedSkin(g.dex)) return { ok: false, error: 'Esa skin ya es tuya.' };
    if ((s.pumpkins | 0) < g.price) return { ok: false, error: 'No tienes calabazas suficientes.' };
    s.pumpkins = (s.pumpkins | 0) - g.price;
    if (g.kind === 'ticket') {
      s.tickets = s.tickets || { t1: 0, t10: 0 };
      s.tickets[g.ticket] = (s.tickets[g.ticket] | 0) + g.n;
    } else if (!G.Skins.grant(g.dex, 'halloween')) {
      s.pumpkins = (s.pumpkins | 0) + g.price;
      return { ok: false, error: 'La tienda está cerrada.' };
    }
    G.DB.commit(true);
    return { ok: true, kind: g.kind };
  }

  // ---------------- el puesto, de noche ----------------

  const Scene = (() => {
    const KEEPER_SCALE = 1.8; // só o Mimikyu; o balcão vem do layout()
    let cv, ctx, back, bg, front, fg, kc, kcx;
    let raf = 0, last = 0, W = 0, H = 0, LW = 0, LH = 0, T = 0;
    let L = {}, parts = [], bats = [], stars = [], timers = [];
    let keeper, ghosts, pumpkinMon, lurker, fog = 0;
    const calm = () => !!(G.Settings && G.Settings.get('calm'));
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };

    function layout() {
      const groundY = LH - 6;
      const SW = Math.min(LW - 18, Math.floor(LW * 0.72));
      const x0 = Math.floor((LW - SW) / 2);
      const counterTop = groundY - 16;
      const roofH = 10;
      const roofY = Math.max(36, counterTop - 52);
      L = { groundY, SW, x0, x1: x0 + SW, roofY, roofH, counterTop };
      L.feet = counterTop + 2;
      L.openTop = roofY + roofH + 1;
    }

    function resize() {
      const r = cv.getBoundingClientRect();
      if (!r.width) return false;
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w === W && h === H && LW) return true;
      const old = LW;
      W = w; H = h; cv.width = W; cv.height = H;
      LW = Math.ceil(W / P); LH = Math.ceil(H / P);
      back.width = front.width = LW; back.height = front.height = LH;
      layout();
      if (old && keeper) {
        const k = LW / old;
        keeper.x *= k;
        for (const g of ghosts) g.x *= k;
        pumpkinMon.x *= k;
        lurker.x *= k;
      }
      return true;
    }

    function actor(dex, scale) {
      const a = new G.Sprites.Animator(dex, (scale || 1) * P / G.Sprites.PX, false);
      a.loop('Idle');
      a.dir = 0;
      return { a, x: 0, y: 0, phase: Math.random() * 6, hop: 0, vy: 0, alpha: 1 };
    }

    function bootCast() {
      keeper = actor(778, KEEPER_SCALE);
      ghosts = [actor(92, 1.35), actor(93, 1.25), actor(200, 1.15)];
      pumpkinMon = actor(710, 1.45);
      lurker = actor(355, 1.35);
      keeper.x = (L.x0 + L.x1) / 2;
      ghosts[0].x = L.x0 + 8;
      ghosts[1].x = L.x1 - 10;
      ghosts[2].x = LW * 0.22;
      pumpkinMon.x = L.x0 - 4;
      lurker.x = L.x1 - 10;
      stars = [];
      for (let i = 0; i < 28; i++) stars.push({ x: Math.random() * LW, y: Math.random() * (L.roofY + 8), p: Math.random() * 6 });
      bats = [];
      for (let i = 0; i < 3; i++) bats.push({ x: Math.random() * LW, y: 6 + Math.random() * 16, v: 10 + Math.random() * 8, p: Math.random() * 6, flip: Math.random() < 0.5 });
    }

    let retryRaf = 0;
    function start(tries) {
      tries = (typeof tries === 'number') ? tries : 0;
      cancelAnimationFrame(retryRaf);
      cv = $('mim-scene');
      if (!cv) return;
      ctx = cv.getContext('2d');
      if (!back) {
        back = document.createElement('canvas'); bg = back.getContext('2d');
        front = document.createElement('canvas'); fg = front.getContext('2d');
        kc = document.createElement('canvas'); kc.width = kc.height = KS; kcx = kc.getContext('2d');
      }
      W = 0; H = 0;
      timers.forEach(clearTimeout); timers = [];
      parts = [];
      if (!resize()) { if (tries < 90) retryRaf = requestAnimationFrame(() => start(tries + 1)); return; }
      bootCast();
      fog = calm() ? 0 : 1;
      if (fog) at(900, () => G.Audio && G.Audio.sfx('chest'));
      at(fog ? 1700 : 400, greet);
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
      const b = $('mim-bubble');
      if (!b) return;
      b.textContent = G.T(text);
      b.classList.remove('hide');
      b.classList.remove('pop');
      void b.offsetWidth;
      b.classList.add('pop');
      at(5200, () => { if (b.textContent === G.T(text) && !b.dataset.hold) b.classList.add('hide'); });
    }

    function cheer() {
      if (!keeper) return;
      keeper.vy = -78;
      keeper.a.play('Attack');
      const cols = ['#ff9a2e', '#ffd56a', '#a855f7', '#ff5f6d', '#ffe7c4'];
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 30 + Math.random() * 50;
        parts.push({ x: keeper.x, y: L.feet - 16, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.1 + Math.random(), c: G.U.pick(cols) });
      }
      say(G.U.pick(THANKS));
    }

    function lookAt(screenX) {
      if (!cv || !keeper || fog > 0.4) return;
      const r = cv.getBoundingClientRect();
      const x = (screenX - r.left) / P;
      keeper.a.dir = x > keeper.x + 6 ? 2 : x < keeper.x - 6 ? 6 : 0;
    }

    function frame(now) {
      raf = 0;
      if (!G.UI.isOpen('scr-mimikyu') || !cv) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; T += dt;
      resize();
      if (fog > 0) fog = Math.max(0, fog - dt * 0.42);
      for (const b of bats) {
        b.x += (b.flip ? -1 : 1) * b.v * dt;
        if (b.x > LW + 8) { b.x = -8; b.y = 4 + Math.random() * 18; }
        if (b.x < -8) { b.x = LW + 8; b.y = 4 + Math.random() * 18; }
      }
      step(keeper, dt, false);
      ghosts.forEach((g, i) => { g.a.update(dt); g.y = (52 + i * 14) + Math.sin(T * 1.3 + g.phase) * 4; });
      pumpkinMon.a.update(dt);
      if ((pumpkinMon.think = (pumpkinMon.think || 2) - dt) <= 0) {
        pumpkinMon.think = 2.4 + Math.random() * 2;
        if (Math.random() < 0.4) pumpkinMon.vy = -46;
      }
      hop(pumpkinMon, dt);
      lurker.a.update(dt);
      lurker.y = L.groundY - 2;
      lurker.alpha = Math.max(0, Math.sin(T * 0.45 + 1));
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.t += dt;
        if (p.t >= p.life) { parts.splice(i, 1); continue; }
        p.vy += 70 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      }
      if (!calm() && Math.random() < dt * 1.4) {
        parts.push({ x: Math.random() * LW, y: -2, vx: 3 + Math.random() * 5, vy: 8 + Math.random() * 6, t: 0, life: 8, c: G.U.pick(['#e87820', '#a855f7', '#ffd56a']), leaf: 1 });
      }
      drawBack();
      drawFront();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(back, 0, 0, LW * P, LH * P);
      blit(keeper, keeper.x, L.feet - keeper.hop, 1);
      ctx.drawImage(front, 0, 0, LW * P, LH * P);
      blit(pumpkinMon, L.x0 - 2, L.groundY - pumpkinMon.hop, 1);
      blit(lurker, L.x1 + 2, L.groundY, lurker.alpha * 0.92);
      ghosts.forEach(g => blit(g, g.x, g.y, 0.95));
      drawGlow();
      drawParts();
      if (fog > 0.02) { ctx.fillStyle = `rgba(8,4,12,${fog})`; ctx.fillRect(0, 0, W, H); }
      raf = requestAnimationFrame(frame);
    }

    function step(k, dt) {
      k.a.update(dt);
      if (k.tx != null) {
        const d = k.tx - k.x, step = 28 * dt;
        if (Math.abs(d) <= step) { k.x = k.tx; k.tx = null; k.a.loop('Idle'); k.a.dir = 0; }
        else { k.x += Math.sign(d) * step; k.a.dir = d > 0 ? 2 : 6; }
      } else if ((k.think = (k.think || 2.2) - dt) <= 0 && fog < 0.2) {
        k.think = 2 + Math.random() * 2.6;
        const r = Math.random();
        if (r < 0.45) { k.tx = (L.x0 + L.x1) / 2 + (Math.random() - 0.5) * 18; k.a.loop('Walk'); }
        else if (r < 0.7) k.vy = -70;
        else k.a.play('Attack');
      }
      hop(k, dt);
    }

    function hop(k, dt) {
      if (!k.vy && !k.hop) return;
      k.vy += 280 * dt; k.hop -= k.vy * dt;
      if (k.hop <= 0) { k.hop = 0; k.vy = 0; }
    }

    function blit(k, x, y, alpha) {
      if (!k || alpha < 0.04) return;
      kcx.setTransform(1, 0, 0, 1, 0, 0);
      kcx.clearRect(0, 0, KS, KS);
      kcx.imageSmoothingEnabled = false;
      k.a.draw(kcx, KS / 2, KS - 10);
      ctx.globalAlpha = alpha;
      ctx.drawImage(kc, Math.round(x * P) - KS / 2, Math.round(y * P) - KS + 10);
      ctx.globalAlpha = 1;
    }

    function jack(g, x, y, lit) {
      R(g, x + 3, y - 11, 2, 3, '#2f6a28');
      R(g, x + 2, y - 8, 6, 2, '#ff9a2e');
      R(g, x + 1, y - 6, 8, 5, '#e87820');
      R(g, x + 2, y - 1, 6, 1, '#c45e10');
      R(g, x + 6, y - 6, 2, 5, '#a84810');
      const eye = lit ? '#ffe7a0' : '#1a0c08';
      R(g, x + 2, y - 5, 2, 2, eye);
      R(g, x + 6, y - 5, 2, 2, eye);
      R(g, x + 4, y - 2, 2, 1, eye);
    }

    function grave(g, x, y) {
      R(g, x, y - 8, 8, 8, '#3a3548');
      R(g, x + 1, y - 11, 6, 4, '#3a3548');
      R(g, x + 1, y - 11, 6, 1, '#6a6480');
      R(g, x + 3, y - 7, 1, 4, '#8a84a0');
      R(g, x + 2, y - 6, 3, 1, '#8a84a0');
    }

    function tree(g, x, y) {
      R(g, x, y - 16, 2, 16, '#14080c');
      R(g, x - 6, y - 18, 8, 2, '#14080c');
      R(g, x - 5, y - 22, 2, 5, '#14080c');
      R(g, x + 2, y - 20, 2, 4, '#14080c');
      R(g, x - 8, y - 16, 3, 2, '#14080c');
    }

    function web(g, ox, oy, flip) {
      const pix = (x, y) => R(g, flip ? ox - x : ox + x, oy + y, 1, 1, '#d9d0c6');
      for (let i = 0; i < 18; i++) { pix(i, 0); pix(0, i); pix(i, (i * 0.45) | 0); pix((i * 0.45) | 0, i); }
      for (const r of [6, 11, 16]) for (let x = 0; x <= r; x++) pix(x, ((r - x) * 0.45) | 0);
    }

    function drawBack() {
      const g = bg;
      g.clearRect(0, 0, LW, LH);
      const top = [18, 8, 28], mid = [42, 16, 48], bot = [16, 8, 14];
      for (let y = 0; y < L.groundY; y++) {
        const t = y / L.groundY;
        const a = t < 0.55 ? top : mid, b = t < 0.55 ? mid : bot, u = t < 0.55 ? t / 0.55 : (t - 0.55) / 0.45;
        R(g, 0, y, LW, 1, `rgb(${a.map((v, i) => (v + (b[i] - v) * u) | 0).join(',')})`);
      }
      const mx = (LW * 0.78) | 0, my = 11;
      disc(g, mx, my, 7, '#ffe6b0'); disc(g, mx, my, 6, '#fff4d2');
      R(g, mx - 2, my - 1, 2, 2, '#e7d39a'); R(g, mx + 2, my + 2, 2, 1, '#e7d39a');
      for (const s of stars) if (Math.sin(T * 2 + s.p) > -0.2) R(g, s.x | 0, s.y | 0, 1, 1, '#fff6e0');
      const hill = L.groundY - 16;
      for (let x = 0; x < LW; x++) {
        const h = 5 + Math.round(Math.sin(x * 0.08) * 3 + Math.sin(x * 0.21) * 2);
        R(g, x, hill - h, 1, L.groundY - (hill - h), '#241018');
      }
      tree(g, 8, hill + 4); tree(g, LW - 14, hill + 2); tree(g, (LW * 0.3) | 0, hill + 6);
      grave(g, 18, hill + 2); grave(g, LW - 28, hill + 1);
      if (Math.sin(T * 1.7) > 0.55) { R(g, 16, hill - 6, 1, 1, '#ff5a3c'); R(g, 18, hill - 6, 1, 1, '#ff5a3c'); }
      if (Math.sin(T * 1.3 + 2) > 0.62) { R(g, LW - 16, hill - 8, 1, 1, '#ff5a3c'); R(g, LW - 14, hill - 8, 1, 1, '#ff5a3c'); }
      R(g, 0, L.groundY - 2, LW, 2, '#2a140c');
      R(g, 0, L.groundY, LW, LH - L.groundY, '#14080c');
      for (let x = 2; x < LW; x += 7) R(g, x, L.groundY - 3, 1, 2, '#3a2014');
      web(g, 1, 1, false); web(g, LW - 2, 1, true);
      const hang = 8 + Math.round(Math.sin(T * 1.4) * 2);
      R(g, 10, 16, 1, hang, '#c8bfb4');
      R(g, 9, 16 + hang, 3, 2, '#1a100c');
      R(g, 8, 17 + hang, 1, 1, '#1a100c'); R(g, 12, 17 + hang, 1, 1, '#1a100c');
      // Puesto: pared oscura.
      const { x0, x1, openTop, counterTop } = L;
      R(g, x0 + 2, openTop, x1 - x0 - 4, counterTop - openTop + 2, '#2a120c');
      for (let y = openTop + 3; y < counterTop; y += 4) R(g, x0 + 2, y, x1 - x0 - 4, 1, '#1a0a08');
      R(g, x0 + 2, openTop, x1 - x0 - 4, 2, '#6a1848');
      for (const b of bats) bat(g, b.x | 0, b.y + Math.sin(T * 6 + b.p) * 1.2, Math.sin(T * 10 + b.p) > 0);
    }

    function bat(g, x, y, up) {
      R(g, x, y, 2, 1, '#0c0608');
      R(g, x - 3, y + (up ? -1 : 1), 3, 1, '#0c0608');
      R(g, x + 2, y + (up ? -1 : 1), 3, 1, '#0c0608');
    }

    function disc(g, cx, cy, r, c) {
      g.fillStyle = c;
      for (let y = -r; y <= r; y++) {
        const w = Math.round(Math.sqrt(r * r - y * y));
        g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
      }
    }

    function drawFront() {
      const g = fg;
      g.clearRect(0, 0, LW, LH);
      const { x0, x1, roofY, roofH, groundY, counterTop } = L;
      for (const px of [x0, x1 - 3]) {
        R(g, px, roofY + roofH, 3, groundY - roofY - roofH + 2, '#4a2814');
        R(g, px, roofY + roofH, 1, groundY - roofY - roofH + 2, '#7a4a28');
      }
      // Toldo naranja y negro, con el borde roto.
      for (let x = x0 - 3; x < x1 + 3; x++) {
        const dark = (Math.floor((x - x0) / 6) % 2) === 0;
        R(g, x, roofY, 1, roofH, dark ? '#1a0c10' : '#e87820');
        const drip = (x * 3) % 5;
        R(g, x, roofY + roofH, 1, drip, dark ? '#1a0c10' : '#c45e10');
      }
      R(g, x0 - 3, roofY, x1 - x0 + 6, 1, '#ffb020');
      // Mostrador con el trapo morado de Mimikyu.
      R(g, x0 - 1, counterTop, L.SW + 2, groundY - counterTop + 1, '#5a3018');
      R(g, x0 - 1, counterTop, L.SW + 2, 2, '#c4844a');
      R(g, x0 + 4, counterTop + 2, L.SW - 8, 5, '#6a2878');
      for (let x = x0 + 4; x < x1 - 4; x += 3) R(g, x, counterTop + 6, 2, 3, '#4a1860');
      jack(g, x0 + 6, counterTop + 1, (T % 0.8) < 0.5);
      jack(g, x1 - 16, counterTop + 1, (T % 0.9) > 0.3);
      // Velas.
      candle(g, x0 + 2, counterTop);
      candle(g, x1 - 6, counterTop);
    }

    function candle(g, x, y) {
      R(g, x, y - 5, 3, 5, '#f0e2c4');
      R(g, x, y - 5, 3, 1, '#c8b898');
      const h = 2 + ((T * 8 + x) % 2 | 0);
      R(g, x + 1, y - 5 - h, 1, h, '#ffb020');
      R(g, x + 1, y - 6 - h, 1, 1, '#fff4d0');
    }

    function drawGlow() {
      const spots = [
        [L.x0 + 3, L.counterTop - 6],
        [L.x1 - 5, L.counterTop - 6],
        [L.x0 + 10, L.counterTop],
        [L.x1 - 12, L.counterTop]
      ];
      spots.forEach(([x, y], i) => {
        const cx = x * P, cy = y * P, r = 22 + Math.sin(T * 7 + i) * 4;
        const gr = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        gr.addColorStop(0, 'rgba(255,160,50,.38)');
        gr.addColorStop(1, 'rgba(255,120,20,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      });
    }

    function drawParts() {
      for (const p of parts) {
        const a = 1 - p.t / p.life;
        const x = Math.round(p.x) * P, y = Math.round(p.y) * P;
        ctx.globalAlpha = p.leaf ? 0.9 : Math.min(1, a * 1.6);
        ctx.fillStyle = p.c;
        ctx.fillRect(x, y, p.leaf ? 2 * P : P, P);
      }
      ctx.globalAlpha = 1;
    }

    return { start, stop, cheer, lookAt, say };
  })();

  function priceBtn(g, cant) {
    const off = cant ? 'disabled' : '';
    return `<button type="button" class="btn small mim-buy" data-buy="${g.id}" data-sfx="none" ${off}>
      <img src="assets/ui/abobora.png" alt=""> ${g.price.toLocaleString(G.I18n.locale)}</button>`;
  }

  function render() {
    const box = $('mim-body');
    const wallet = $('mim-wallet-n');
    if (wallet) wallet.textContent = balance().toLocaleString(G.I18n.locale);
    const w = $('mim-wallet');
    if (w) w.title = G.T('Calabazas guardadas');
    if (!box) return;
    const have = balance();
    const ticket = GOODS.filter(g => g.kind === 'ticket').map(g => {
      const mine = (G.DB.save.tickets && G.DB.save.tickets[g.ticket]) | 0;
      return `<div class="mim-card"><div class="mim-ic">${G.Icons.html(g.icon, 32)}</div>
        <div><b>${G.T(g.name)}</b><div class="sub">${G.T(g.desc)}${mine ? ` <small class="gold">· ${G.I18n.f('tienes {x}', mine)}</small>` : ''}</div></div>
        ${priceBtn(g, have < g.price)}</div>`;
    }).join('');
    const skins = GOODS.filter(g => g.kind === 'skin').map(g => {
      const name = G.DEX_BY[g.dex] ? G.DEX_BY[g.dex].name : '';
      const has = ownedSkin(g.dex);
      const right = has
        ? `<button type="button" class="btn small ghost" disabled>${G.T('Ya la tienes')}</button>`
        : priceBtn(g, have < g.price);
      return `<div class="mim-card${has ? ' owned' : ''}"><canvas data-dex="${g.dex}" data-owned="${has ? 1 : 0}" width="72" height="80"></canvas>
        <div><b>${name}</b><div class="sub">${G.T('Skin de Halloween')}. ${G.T(SKIN_DESC)}</div></div>
        ${right}</div>`;
    }).join('');
    box.innerHTML = `<h3>${G.T('Tickets del gacha')}</h3><div class="mim-list">${ticket}</div>
      <h3>${G.T('Skins de Halloween')}</h3><div class="mim-list">${skins}</div>`;
    box.querySelectorAll('canvas[data-dex]').forEach(cv => {
      const dex = +cv.dataset.dex;
      const has = cv.dataset.owned === '1';
      G.UI.sprite(cv, dex, has
        ? { skin: 'halloween', scale: 2, shadow: true, fit: true }
        : { scale: 2, silhouette: true, shadow: false, fit: true });
    });
    box.querySelectorAll('[data-buy]').forEach(b => {
      b.onclick = () => {
        const r = buy(b.dataset.buy);
        if (!r.ok) { if (r.error) G.UI.toast(G.T(r.error)); G.Audio.sfx('error'); return; }
        G.Audio.sfx('buy');
        G.UI.refreshCoins();
        Scene.cheer();
        render();
      };
    });
    box.querySelectorAll('.mim-card').forEach(it => {
      it.addEventListener('pointerenter', () => {
        const r = it.getBoundingClientRect();
        Scene.lookAt(r.left + r.width / 2);
      });
    });
  }

  function open() {
    if (!G.Season || !G.Season.is('halloween')) { G.MenuUI.open(); return; }
    G.UI.chrome(true);
    G.UI.show('scr-mimikyu');
    render();
    Scene.start();
  }

  return { open, buy, balance };
})();
