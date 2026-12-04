/* ============ pickup.js — orbes de experiencia y objetos ============
 * Los orbes se quedan quietos hasta que entras en el radio del imán; entonces
 * aceleran hacia ti. Para que no se acumulen miles, al pasar de MAX se fusionan
 * los más antiguos.
 *
 * Cooperativo: los objetos los crea el anfitrión (cada uno con su id) y los
 * demás reciben una copia. Todos vuelan hacia el jugador más cercano; quien
 * decide quién lo ha cogido es el anfitrión.
 */
G.Pickups = (() => {
  let list = [];
  const MAX = 420;
  let nextId = 1;

  const KIND = {
    xp:    { color: '#7fe0ff', glow: '#2a8fd0', r: 4.5 },
    xpBig: { color: '#ffd95e', glow: '#c08a10', r: 7 },
    heal:  { color: '#5fe08a', glow: '#1f8f4d', r: 6.5 },
    magnet:{ color: '#ff9ed8', glow: '#b03d84', r: 6.5 },
    bomb:  { color: '#ff7b3d', glow: '#b03d10', r: 6.5 },
    coin:  { color: '#ffd23f', glow: '#b8860b', r: 5.5 },
    ticket:   { color: '#ffd23f', glow: '#c08a10', r: 7 },
    ticket10: { color: '#c47bff', glow: '#8a3fd0', r: 8 },
    rrTok:    { color: '#5fe08a', glow: '#2f9a52', r: 7 },
    banTok:   { color: '#ff5f6d', glow: '#c23a4b', r: 7 },
    item:     { color: '#ffd23f', glow: '#c08a10', r: 9 },      // value = id del objeto
    active:   { color: '#7ad7ff', glow: '#2a8fd0', r: 9 },      // value = id del ítem activo (data/actives.js)
    gift:     { color: '#e5483f', glow: '#ff8a6a', r: 8 }       // regalo de Natal; value 1 = dorado (élite/jefe)
  };

  /* Presente de Natal: pixel art 10×10 desenhado a G.Sprites.PX por pixel de arte (20 px).
   * k contorno · H/R/r caixa clara/média/escura · Y/y/o fita clara/média/escura. */
  const GIFT_ART = [
    '.kk....kk.',
    'kYyk..kyok',
    'kyYykkyyok',
    '.kkyYyokk.',
    'kkkkYykkkk',
    'kHHRYyRRrk',
    'kYYYYyyyok',
    'kHRRYyRrrk',
    'krrroorrrk',
    'kkkkkkkkkk'
  ];
  const GIFT_PAL = {
    normal: { k: '#1b1528', H: '#ff8a7e', R: '#e5343c', r: '#a0182c', Y: '#fff4b0', y: '#ffd23f', o: '#c08a10' },
    gold:   { k: '#1b1528', H: '#fffbd0', R: '#ffe04a', r: '#d0961a', Y: '#ff8a7e', y: '#e5343c', o: '#a0182c' }
  };
  const giftCv = {};
  function giftSprite(gold) {
    const key = gold ? 'gold' : 'normal';
    if (giftCv[key]) return giftCv[key];
    const cv = document.createElement('canvas');
    cv.width = GIFT_ART[0].length; cv.height = GIFT_ART.length;
    const c = cv.getContext('2d'), pal = GIFT_PAL[key];
    GIFT_ART.forEach((row, y) => [...row].forEach((ch, x) => {
      if (!pal[ch]) return;
      c.fillStyle = pal[ch]; c.fillRect(x, y, 1, 1);
    }));
    return (giftCv[key] = cv);
  }

  /** Presente no chão: quica junto com os outros, dá uma sacudida de vez em quando; o dourado brilha. */
  function drawGift(ctx, p, y) {
    const PX = G.Sprites.PX, gold = p.value === 1;
    const cv = giftSprite(gold), w = cv.width * PX, h = cv.height * PX;
    const sec = p.t / 4, seed = ((p.id | 0) * 0.37) % 1;
    // A cada ~2,6 s treme um pixel de arte para os lados durante 0,32 s (como quem chacoalha um presente).
    const ph = (sec + seed * 2.6) % 2.6;
    const shake = ph < 0.32 ? (Math.floor(ph / 0.08) % 2 ? PX : -PX) : 0;
    const x0 = Math.round((p.x - w / 2) / PX) * PX + shake, y0 = Math.round((y - h / 2) / PX) * PX;
    if (gold) {
      // Halo dourado pulsando, para se ver de longe.
      ctx.globalAlpha = 0.22 + Math.sin(sec * 3.2) * 0.08;
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath(); ctx.arc(p.x, y, 17, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = p.hold ? 0.55 : 1;
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, x0, y0, w, h);
    ctx.imageSmoothingEnabled = prev;
    ctx.globalAlpha = 1;
    if (gold && G.Icons && G.Icons.twinkle) {
      // Cintilar: uma estrela de pixels por vez, saltando entre os cantos da caixa.
      const u = sec * 0.85 + seed, k = Math.floor(u) % 4;
      const SPOT = [[-w / 2 + PX, -h / 2 + 4 * PX], [w / 2 - PX, -h / 2 + 5 * PX], [w / 2 - 2 * PX, h / 2 - PX], [-w / 2 + 2 * PX, h / 2 - 2 * PX]];
      G.Icons.twinkle(ctx, x0 - shake + w / 2 + SPOT[k][0], y0 + h / 2 + SPOT[k][1], u % 1, PX / 2);
    }
  }
  /** Probabilidad de que un Pokémon normal suelte un ticket del gacha. */
  const BOSS_T10 = 1 / 5;               // ticket ×10 de un jefe normal
  const LEGEND_T10 = 1 / 12;            // ticket ×10 del legendario de la grieta
  const TICKET_RATE = 1 / 750;          // (antes 1/400; más raros desde 2026-10-18)

  function clear() { list = []; }
  function all() { return list; }

  function push(o) {
    // En cooperativo sólo el anfitrión crea objetos (las copias llegan por la red).
    if (G.Coop.active && !G.Coop.isHost) return;
    if (G.Watch && G.Watch.viewing) return;
    o.id = nextId++;
    list.push(o);
    if (G.Coop.isHost) G.Coop.pickupAdded(o);
    if (list.length > MAX) {
      // Fusiona los dos más antiguos de XP para no crecer sin límite.
      const i = list.findIndex(p => p.kind === 'xp' || p.kind === 'xpBig');
      if (i >= 0) {
        const a = list.splice(i, 1)[0];
        const j = list.findIndex(p => p.kind === 'xp' || p.kind === 'xpBig');
        if (j >= 0) { list[j].value += a.value; list[j].kind = 'xpBig'; }
        if (G.Coop.isHost) G.Coop.pickupGone(a.id);
      } else {
        const a = list.shift();
        if (G.Coop.isHost) G.Coop.pickupGone(a.id);
      }
    }
  }

  /** Copia de un objeto del anfitrión. */
  function addRemote(id, kind, x, y, value) {
    if (list.some(p => p.id === id)) return;
    const o = orb(kind, x, y, value);
    o.id = id;
    list.push(o);
  }

  function removeId(id) {
    const i = list.findIndex(p => p.id === id);
    if (i < 0) return null;
    return list.splice(i, 1)[0];
  }

  /** Imán: todo vuela hacia el jugador más cercano. */
  function pullAll() { for (const o of list) o.pulled = true; }

  /** @param plain  sólo la experiencia (los legendarios de la Sentencia de Arceus) */
  function dropXp(x, y, value, boss = false, legend = false, plain = false) {
    if (boss) {
      // Los jefes revientan en un montón de orbes grandes + recompensas.
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 6.2832, d = G.U.rand(10, 70);
        push(orb('xpBig', x + Math.cos(a) * d, y + Math.sin(a) * d, Math.ceil(value / 14)));
      }
      if (plain) return;
      push(orb('heal', x + 24, y, 0));
      push(orb('magnet', x - 24, y, 0));
      // Ticket ×10: 1 de cada 5 un jefe; 1 de cada 12 el legendario de la grieta.
      if (Math.random() < (legend ? LEGEND_T10 : BOSS_T10) * (G.Tiers ? G.Tiers.ticketMul() : 1)) push(orb('ticket10', x, y - 20, 1));
      const tokExtra = (G.Game && G.Game.player && G.Game.player.traitTokens) || 0;
      if (Math.random() < (legend ? 1 / 4 : 1 / 6) + tokExtra) push(orb(Math.random() < 0.5 ? 'rrTok' : 'banTok', x, y - 28, 1));
      return;
    }
    push(orb(value >= 20 ? 'xpBig' : 'xp', x, y, value));
    const ticketRate = TICKET_RATE * ((G.Trainer.run && G.Trainer.run.ticketMul) || 1) * (G.Tiers ? G.Tiers.ticketMul() : 1);
    if (Math.random() < ticketRate) push(orb('ticket', x + G.U.rand(-6, 6), y, 1));

    // Drops ocasionales.
    const r = Math.random();
    if (r < 0.012) push(orb('heal', x + G.U.rand(-8, 8), y, 0));
    else if (r < 0.020) push(orb('magnet', x, y, 0));
    else if (r < 0.026) push(orb('bomb', x, y, 0));
  }

  /** Suelta un objeto suelto: 'heal' | 'magnet' | 'bomb' | 'coin'. */
  function drop(kind, x, y, value = 0, opts) {
    const o = orb(kind, x, y, value);
    if (opts && opts.hold) o.hold = true;      // no se recoge hasta que te alejes y vuelvas (bolsa llena)
    push(o);
  }

  function orb(kind, x, y, value) {
    const a = Math.random() * 6.2832;
    return {
      kind, x, y, value,
      vx: Math.cos(a) * G.U.rand(10, 46), vy: Math.sin(a) * G.U.rand(10, 46),
      t: Math.random() * 6.28, pulled: false
    };
  }

  /**
   * @param players  un jugador o la lista de jugadores (los caídos no recogen)
   * @param onCollect(pickup, jugador)
   */
  function update(dt, players, onCollect) {
    if (!Array.isArray(players)) players = [players];
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.t += dt * 4;

      // El jugador vivo más cercano (en solitario, siempre tú).
      let pl = null, d2 = Infinity;
      for (const o of players) {
        if (o.dead && players.length > 1) continue;
        const dd = G.U.dist2(o.x, o.y, p.x, p.y);
        if (dd < d2) { d2 = dd; pl = o; }
      }
      if (!pl) continue;
      if (p.hold) {
        // Dejado a propósito: quieto hasta que te alejes un poco; no se atrae ni se recoge.
        if (d2 > 90 * 90) p.hold = false;
        p.pulled = false;
        p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
        p.x += p.vx * dt; p.y += p.vy * dt;
        continue;
      }
      const dx = pl.x - p.x, dy = pl.y - p.y;
      const mag = (p.kind === 'ticket' || p.kind === 'ticket10' || p.kind === 'rrTok' || p.kind === 'banTok')
        ? pl.magnet * ((G.Trainer.run && G.Trainer.run.ticketMagnet) || 1)
        : pl.magnet;
      const mag2 = mag * mag;

      if (p.pulled || d2 < mag2) {
        p.pulled = true;
        const d = Math.sqrt(d2) || 1;
        const pull = 240 + 1400 / d;
        p.vx = G.U.damp(p.vx, (dx / d) * pull, 7, dt);
        p.vy = G.U.damp(p.vy, (dy / d) * pull, 7, dt);
      } else {
        p.vx *= Math.pow(0.02, dt);
        p.vy *= Math.pow(0.02, dt);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (d2 < 15 * 15) {
        list.splice(i, 1);
        onCollect(p, pl);
      }
    }
  }

  function draw(ctx) {
    for (const p of list) {
      if (!G.Camera.sees(p.x, p.y, 30)) continue;
      const k = KIND[p.kind];
      const bounce = Math.abs(Math.sin(p.t * 0.8)) * 3;
      const r = k.r;
      const y = p.y - 6 - bounce;

      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.9, r * 0.35, 0, 0, 6.2832); ctx.fill();

      ctx.globalAlpha = 0.3;
      ctx.fillStyle = k.glow;
      ctx.beginPath(); ctx.arc(p.x, y, r * 2, 0, 6.2832); ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = k.color;
      if (p.kind === 'xp' || p.kind === 'xpBig') {
        ctx.beginPath();
        ctx.moveTo(p.x, y - r); ctx.lineTo(p.x + r * 0.78, y);
        ctx.lineTo(p.x, y + r); ctx.lineTo(p.x - r * 0.78, y);
        ctx.closePath(); ctx.fill();
      } else if (p.kind === 'coin') {
        // Moneda que gira: elipse que se estrecha.
        const sx = Math.max(0.25, Math.abs(Math.cos(p.t * 0.9)));
        ctx.beginPath(); ctx.ellipse(p.x, y, r * sx, r, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#b8860b';
        ctx.beginPath(); ctx.ellipse(p.x, y, r * sx * 0.5, r * 0.5, 0, 0, 6.2832); ctx.fill();
      } else if (p.kind === 'gift') {
        drawGift(ctx, p, y);
        continue;
      } else {
        // Baya, imán y bomba: su icono pixel art.
        const ICON = { heal: 'berry', magnet: 'magnet', bomb: 'bomb', ticket: 'ticket', ticket10: 'ticket10', rrTok: 'up', banTok: 'ban' };
        const sz = p.kind === 'ticket10' || p.kind === 'item' || p.kind === 'active' ? 24 : 18;
        if (p.kind === 'active') {
          // Ítem activo: haz de luz del color de su rareza + halo latiendo, visible desde lejos.
          const ai = G.ActiveItems.BY[p.value];
          const rc = G.ActiveItems.rarityOf(p.value).color;
          const big = ai && (ai.rarity === 'epic' || ai.rarity === 'legend');
          ctx.globalAlpha = 0.22 + Math.sin(p.t * 1.2) * 0.08;
          ctx.fillStyle = rc;
          ctx.fillRect(p.x - 3, y - (big ? 90 : 60), 6, (big ? 90 : 60));
          ctx.globalAlpha = 0.4 + Math.sin(p.t * 1.5) * 0.15;
          ctx.beginPath(); ctx.arc(p.x, y, big ? 22 : 17, 0, 6.2832); ctx.fill();
          ctx.globalAlpha = p.hold ? 0.55 : 1;
          if (ai) G.Icons.draw(ctx, ai.icon, p.x - sz / 2, y - sz / 2 - 1, sz);
          ctx.globalAlpha = 1;
          continue;
        }
        if (p.kind === 'item') {
          // Objeto: brillo dorado latiendo, para que se vea desde lejos.
          ctx.globalAlpha = 0.35 + Math.sin(p.t * 1.5) * 0.15;
          ctx.fillStyle = '#ffe14d';
          ctx.beginPath(); ctx.arc(p.x, y, 18, 0, 6.2832); ctx.fill();
          ctx.globalAlpha = 1;
        }
        G.Icons.draw(ctx, p.kind === 'item' ? p.value : ICON[p.kind], p.x - sz / 2, y - sz / 2 - 1, sz);
        continue;
      }
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath(); ctx.arc(p.x - r * 0.25, y - r * 0.3, r * 0.28, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { clear, all, dropXp, drop, update, draw, addRemote, removeId, pullAll, KIND, giftSprite, get count() { return list.length; } };
})();
