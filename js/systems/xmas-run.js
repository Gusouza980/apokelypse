/* ============ xmas-run.js — Run de Natal (evento, repetible) ============
 * Run conmemorativa del evento de Navidad. No es el evento semanal: se juega con el Pokémon
 * que quieras, en solitario, en dificultad Normal; el jefe llega a los 10:00 y cada victoria
 * da 50 Bastones de caramelo, siempre. Pensada para repetirse.
 *
 *   Nevasca            la nieve engorda con los minutos (nivel 0 → 1 en SNOW_RAMP s): todos van un poco
 *                      más lentos (menos los de Hielo) y los ataques de Hielo y Agua pegan más.
 *   Luces del árbol    por el mapa aparecen luces de una en una. Te quedas cerca unos segundos para
 *                      encender cada una (+LIGHT_CANDY de caramelo). Con LIGHT_GOAL luces las llevas de
 *                      vuelta al pueblo (el spawn) y se las das a Stantler, el ayudante de Papá Noel: sortea
 *                      3 regalos y eliges uno (objeto equipable, ítem activo o un pack de PACK_CANDY
 *                      Bastones). Se repite: otras LIGHT_GOAL luces, otra entrega, hasta el jefe.
 *
 * Contrato: G.Tiers.begin llama a G.XmasRun.take(); G.Tiers.run.xmas marca la run; G.Game.win()
 * llama a G.XmasRun.reward(pl). El dibujo de luces, flecha y contador lo hace la capa visual
 * (draw / state). Clima aleatorio apagado durante la run (la Nevasca ocupa su lugar).
 */
G.XmasRun = (() => {
  const WIN_CANDY = 50;
  const LIGHT_GOAL = 5;
  const LIGHT_CANDY = 2;
  const PACK_CANDY = 10;           // pack de Bastones de una de las 3 opciones de Stantler
  const NPC_R = 56;                // px: distancia a Stantler para entregar las luces
  const SNOW_RAMP = 480;           // s hasta la nevasca completa
  const SLOW = 0.10;               // velocidad perdida con nevasca completa (no afecta a Hielo)
  const ICE_BOOST = 0.35, WATER_BOOST = 0.2;
  const FIRST_LIGHT = 45;          // s hasta la primera luz
  const NEXT_LIGHT = 20;           // s entre una luz (encendida o perdida) y la siguiente
  const LIGHT_TTL = 100;           // s que dura una luz sin encender
  const LIGHT_R = 34;              // px: radio para encenderla
  const LIGHT_HOLD = 4;            // s cerca para encenderla (antes 1,1: demasiado fácil)
  const ENEMY_SPEED_UP = 0.35;     // mientras enciendes una luz, los enemigos van un 35 % más rápido…
  const ENEMY_ATK_UP = 0.35;       // …y atacan un 35 % más rápido
  const MAX_SPAWNS = 30;

  let want = false;
  // lit = luces en tu poder (0..LIGHT_GOAL), totalLit = luces encendidas en la run, delivered = entregas hechas.
  let t = 0, lit = 0, totalLit = 0, delivered = 0, spawns = 0, nextAt = FIRST_LIGHT, light = null, announced = false;
  let offerOpen = false, hintAt = 0, readyAnnounced = false, reopenAt = 0;

  const isDev = () => !!(G.Tiers && G.Tiers.isDev && G.Tiers.isDev());
  /** ¿Hay Run de Natal para jugar? Con ?dev siempre. */
  function active() { return !!(G.Season && G.Season.is('natal')) || isDev(); }
  function running() { const r = G.Tiers && G.Tiers.run; return !!(r && r.xmas); }

  /** Empieza la Run de Natal (sólo en solitario). */
  function start() {
    if (!active() || (G.Social && G.Social.room)) return false;
    want = true;
    G.Game.startRun();
    want = false;
    return true;
  }
  /** G.Tiers.begin lo pregunta una vez. */
  function take() { const w = want; want = false; return w; }

  function reset() { t = 0; lit = 0; totalLit = 0; delivered = 0; spawns = 0; nextAt = FIRST_LIGHT; light = null; announced = false; offerOpen = false; hintAt = 0; readyAnnounced = false; reopenAt = 0; }

  /** Nevasca 0..1. */
  function snow() { return running() ? Math.min(1, t / SNOW_RAMP) : 0; }
  /** Factor de velocidad de la Nevasca para un Pokémon con estos tipos (lo usa G.Weather.speedFor). */
  function speedMul(types) { return running() && !(types && types.includes('ice')) ? 1 - SLOW * snow() : 1; }
  /** Factor de daño de la Nevasca para un ataque de este tipo (lo usa G.Weather.mult). */
  function typeMul(type) {
    if (!running()) return 1;
    if (type === 'ice') return 1 + ICE_BOOST * snow();
    if (type === 'water') return 1 + WATER_BOOST * snow();
    return 1;
  }

  /** ¿Estás encima de la luz (encendiéndola)? Los enemigos se ponen más agresivos. */
  function channeling() {
    if (!running() || !light || offerOpen || busy()) return false;
    const pl = G.Game && G.Game.player;
    return !!(pl && !pl.dead && G.U.dist2(pl.x, pl.y, light.x, light.y) <= LIGHT_R * LIGHT_R);
  }
  /** Factor de velocidad de movimiento de los enemigos (lo usa Enemy.update). */
  function enemySpeedMul() { return channeling() ? 1 + ENEMY_SPEED_UP : 1; }
  /** Factor de ritmo de ataque de los enemigos (lo usa G.Tiers.enemyAtkMul). */
  function enemyAtkMul() { return channeling() ? 1 + ENEMY_ATK_UP : 1; }

  function busy() {
    return !!((G.Rift && G.Rift.inArena) || (G.Judgment && G.Judgment.active) || (G.RegionBoss && G.RegionBoss.active));
  }

  function spawnLight(pl) {
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * 6.2832, d = G.U.rand(380, 760);
      const x = pl.x + Math.cos(a) * d, y = pl.y + Math.sin(a) * d;
      if (G.World && G.World.isFree && !G.World.isFree(x, y, 16)) continue;
      light = { x, y, t: 0, p: 0, n: spawns };
      spawns++;
      if (G.Spawner && G.Spawner.say) G.Spawner.say(G.T(spawns === 1 ? '¡Una luz del árbol! Encenderla lleva unos segundos y los enemigos se ponen más agresivos mientras lo haces.' : '¡Una luz del árbol! Acércate para encenderla.'), spawns === 1 ? 5 : 3.4, true);
      if (G.Audio) G.Audio.sfx('biome');
      return;
    }
    nextAt = t + 5;   // sin sitio libre: reintenta en 5 s
  }

  /** Dónde está Stantler: en la plaza del pueblo, junto al pino (la capa visual lo coloca con G.Xmas). */
  function npcPos() {
    const X = G.Xmas;
    if (X && X.npcPos) { const p = X.npcPos(); if (p) return p; }
    return { x: 0, y: -70 };
  }

  const FALLBACK_ACTIVE_W = { common: 5, rare: 3, epic: 1.5, legend: 0.3 };
  function rollActive() {
    const AI = G.ActiveItems;
    if (!AI || !G.Actives || !G.Actives.enabled()) return null;
    const pool = AI.LIST.filter(a => FALLBACK_ACTIVE_W[a.rarity] && a.id !== 'masterball');
    const total = pool.reduce((s, a) => s + FALLBACK_ACTIVE_W[a.rarity], 0);
    let r = Math.random() * total;
    for (const a of pool) { r -= FALLBACK_ACTIVE_W[a.rarity]; if (r <= 0) return a.id; }
    return pool.length ? pool[0].id : null;
  }

  /** Sortea las 3 opciones de Stantler: objeto equipable, ítem activo o pack de Bastones (máx. uno). */
  function rollOffer(pl) {
    const out = [], seen = new Set();
    let candy = false;
    for (let guard = 0; out.length < 3 && guard < 60; guard++) {
      const r = Math.random();
      if (r < 0.2 && !candy) { candy = true; out.push({ kind: 'candy', n: PACK_CANDY }); continue; }
      if (r < 0.6) {
        const id = G.Items.roll(undefined, pl);
        if (id && !pl.hasItem(id) && !seen.has('i' + id)) { seen.add('i' + id); out.push({ kind: 'item', id }); }
      } else {
        const id = rollActive();
        if (id && !seen.has('a' + id)) { seen.add('a' + id); out.push({ kind: 'active', id }); }
      }
    }
    while (out.length < 3) out.push(candy ? { kind: 'item', id: G.Items.roll(undefined, pl) } : (candy = true, { kind: 'candy', n: PACK_CANDY }));
    return out;
  }

  function applyOffer(pl, o) {
    if (!o) return;
    if (o.kind === 'candy') {
      pl.candy = (pl.candy | 0) + o.n;
      if (G.FX) { G.FX.dmgText(pl.x, pl.y - (pl.bodyH || 16) - 12, '+' + o.n, '#ff6a6a', true); G.FX.ring(pl.x, pl.y, 8, 90, '#ffd23f', 0.5, 3); }
      if (G.Audio) G.Audio.sfx('present');
    } else if (o.kind === 'item') {
      if (G.Game && G.Game.offerItem) G.Game.offerItem(o.id);
    } else if (o.kind === 'active') {
      if (G.Actives) G.Actives.collect(pl, { value: o.id });
    }
  }

  /** Cartas para G.ActivesUI.openScreen. */
  function offerCards(pl, opts) {
    return opts.map(o => {
      if (o.kind === 'candy') {
        return { icon: '<img src="assets/ui/bastao-doce.png" alt="" width="36" height="36" style="image-rendering:pixelated">',
          name: G.I18n.f('Pack de {x} Bastones de caramelo', o.n), color: '#ff6a6a',
          desc: G.T('Para gastar en la Tienda del Delibird.'), onPick: () => finishDelivery(pl, o) };
      }
      if (o.kind === 'item') {
        const it = G.Items.BY[o.id], rc = G.Items.RARITY[it.rarity] || {};
        return { icon: G.Icons.html(o.id, 36), name: G.T(it.name), color: rc.color,
          desc: G.T(it.desc), onPick: () => finishDelivery(pl, o) };
      }
      const d = G.ActiveItems.BY[o.id], rc = G.ActiveItems.rarityOf(o.id);
      return { icon: G.Icons.html(d.icon, 36), name: G.T(d.name) + ' <small>' + G.T('Ítem activo') + '</small>', color: rc.color,
        desc: G.T(d.desc || ''), onPick: () => finishDelivery(pl, o) };
    });
  }

  function finishDelivery(pl, o) {
    offerOpen = false;
    lit = 0; delivered++; readyAnnounced = false;
    nextAt = t + NEXT_LIGHT;
    applyOffer(pl, o);
    if (G.Spawner && G.Spawner.say) G.Spawner.say(G.T('¡Gracias! Sigue encendiendo luces.'), 3, true);
  }

  /** Tienes las luces y estás junto a Stantler: abre la elección de 1 entre 3. */
  function openDelivery(pl) {
    const AUI = G.ActivesUI;
    if (!AUI || !AUI.openScreen || !G.Items) { finishDelivery(pl, { kind: 'candy', n: PACK_CANDY }); return; }
    const opts = rollOffer(pl);
    const ok = AUI.openScreen({
      title: G.T('Entrega de luces'),
      sub: G.T('Stantler te ofrece un regalo por las luces del árbol: elige uno.'),
      cards: offerCards(pl, opts), onCancel: () => { offerOpen = false; reopenAt = t + 4; }
    });
    offerOpen = !!ok;
    if (ok) { offerOpen = true; if (G.Audio) G.Audio.sfx('present'); }
  }

  function update(dt, time, pl) {
    if (!running() || !pl || pl.dead || (G.Watch && G.Watch.viewing)) return;
    t += dt;
    if (!announced && t > 1) {
      announced = true;
      if (G.Spawner && G.Spawner.say) G.Spawner.say(G.T('Run de Navidad: la Nevasca irá a más. ¡Junta luces para Stantler!'), 4, true);
    }
    if (offerOpen) return;
    if (busy()) { if (light) light.p = Math.max(0, light.p - dt); return; }
    // Con las luces en la mano: vuelve al pueblo y dáselas a Stantler.
    if (lit >= LIGHT_GOAL) {
      const n = npcPos();
      if (!readyAnnounced) {
        readyAnnounced = true;
        if (G.Spawner && G.Spawner.say) G.Spawner.say(G.T('¡Tienes las 5 luces! Llévaselas a Stantler, en el pueblo.'), 4.5, true);
        if (G.Audio) G.Audio.sfx('shinyGet');
      }
      if (t >= reopenAt && G.U.dist2(pl.x, pl.y, n.x, n.y) <= (NPC_R + (pl.r || 0)) ** 2) openDelivery(pl);   // Esc cierra la tela: no reabre hasta 4 s después
      return;
    }
    // Sin las 5 luces, junto a Stantler: un aviso (cada 8 s).
    const n = npcPos();
    if (t - hintAt > 8 && G.U.dist2(pl.x, pl.y, n.x, n.y) <= NPC_R * NPC_R) {
      hintAt = t;
      if (G.Spawner && G.Spawner.say) G.Spawner.say(G.I18n.f('Stantler: tráeme {x} luces del árbol y te doy un regalo.', LIGHT_GOAL - lit), 3, true);
    }
    if (!light) {
      if (spawns < MAX_SPAWNS && t >= nextAt) spawnLight(pl);
      return;
    }
    light.t += dt;
    const near = G.U.dist2(pl.x, pl.y, light.x, light.y) <= LIGHT_R * LIGHT_R;
    light.p = near ? Math.min(LIGHT_HOLD, light.p + dt) : Math.max(0, light.p - dt * 0.5);
    if (light.p >= LIGHT_HOLD) {
      lit++; totalLit++;
      pl.candy = (pl.candy | 0) + LIGHT_CANDY;
      pl.lights = totalLit;
      if (G.FX) {
        G.FX.dmgText(light.x, light.y - 16, '+' + LIGHT_CANDY, '#ffd23f', true);
        G.FX.ring(light.x, light.y, 8, 70, '#ffd23f', 0.5, 3);
      }
      if (G.Audio) G.Audio.sfx('present');
      light = null; nextAt = t + NEXT_LIGHT;
    } else if (light.t >= LIGHT_TTL) {
      light = null; nextAt = t + NEXT_LIGHT;
    }
  }

  /** Victoria: 50 Bastones de caramelo, siempre (se suman a los de la partida y se cobran al terminar). */
  function reward(pl) {
    if (!running() || !pl) return 0;
    pl.candy = (pl.candy | 0) + WIN_CANDY;
    return WIN_CANDY;
  }

  /**
   * Estado para la capa visual (HUD, flecha, dibujo de la luz).
   * lit = luces en tu poder (0..goal); ready = tienes las `goal` y toca ir a Stantler (npc);
   * totalLit/treeLit = luces encendidas en toda la run (la árbol de la arena enciende un piso por luz, máx. 5).
   */
  function state() {
    const tl = Math.min(LIGHT_GOAL, totalLit);
    return {
      running: running(), snow: snow(), lit, goal: LIGHT_GOAL, ready: lit >= LIGHT_GOAL, npc: npcPos(), npcRadius: NPC_R,
      totalLit, treeLit: tl, treeDone: totalLit >= LIGHT_GOAL, delivered, offerOpen,
      light, holdFor: LIGHT_HOLD, radius: LIGHT_R, ttl: LIGHT_TTL
    };
  }

  // ---------------- capa visual (sólo dibujo: no cambia nada de la lógica de arriba) ----------------
  // Adorno del árbol en pixel art (13×13): gancho, tapa plateada, bola dorada con franja roja.
  const ORB = [
    '......k......',
    '.....k.k.....',
    '....kCcck....',
    '...kkkkkkk...',
    '..kYYyyyyyk..',
    '.kYwYyyyyyok.',
    '.kYYyyyyyyok.',
    '.krwrrwrrwrk.',
    '.kyyyyyyyook.',
    '.kyyyyyyyook.',
    '..kyyyyyook..',
    '...koooook...',
    '....kkkkk....'
  ];
  const ORB_PAL = { k: '#4a2306', C: '#f4f8ff', c: '#a9b6cc', Y: '#fff3b0', y: '#ffc42e', o: '#d9800f', w: '#ffffff', r: '#e5343c' };
  let orbCv = null, orbHot = null, glowCv = null, beamCv = null, orbUrl = '';
  function paintOrb(pal) {
    const cv = document.createElement('canvas'); cv.width = 13; cv.height = 13;
    const c = cv.getContext('2d');
    for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
      const k = ORB[y][x];
      if (k === '.') continue;
      c.fillStyle = pal[k]; c.fillRect(x, y, 1, 1);
    }
    return cv;
  }
  function sprites() {
    if (orbCv) return;
    orbCv = paintOrb(ORB_PAL);
    // versión "encendiéndose": el oro se vuelve blanco cálido
    orbHot = paintOrb(Object.assign({}, ORB_PAL, { y: '#fff6d2', o: '#ffd86a', Y: '#ffffff', r: '#ff9a8a', k: '#8a4a10' }));
    glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 64;
    let c = glowCv.getContext('2d');
    let g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,246,200,1)'); g.addColorStop(0.25, 'rgba(255,210,63,0.55)');
    g.addColorStop(0.6, 'rgba(255,170,40,0.16)'); g.addColorStop(1, 'rgba(255,150,30,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    beamCv = document.createElement('canvas'); beamCv.width = 16; beamCv.height = 64;
    c = beamCv.getContext('2d');
    g = c.createLinearGradient(0, 0, 16, 0);
    g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(0.5, 'rgba(255,236,170,1)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = g; c.fillRect(0, 0, 16, 64);
    c.globalCompositeOperation = 'destination-in';
    g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = g; c.fillRect(0, 0, 16, 64);
  }
  /** Icono del adorno (data URL) para el HUD y el menú. */
  function orbIcon() {
    if (!orbUrl) { sprites(); try { orbUrl = orbCv.toDataURL(); } catch (e) { orbUrl = ''; } }
    return orbUrl;
  }
  const calm = () => !!(G.Settings && G.Settings.get && G.Settings.get('calm'));
  const fxLv = () => (G.Settings && G.Settings.fx != null ? G.Settings.fx : 2);
  const SEGS = 20;

  /** La luz activa en el mundo (coordenadas de mundo; la cámara ya está aplicada). */
  function draw(ctx) {
    if (!running() || !light) return;
    sprites();
    const cam = G.Camera;
    if (cam && cam.visible && !cam.visible(light.x, light.y - 60, 220)) return;
    const now = performance.now() / 1000;
    const L = light, x = L.x, y = L.y;
    const k = L.p / LIGHT_HOLD;                              // 0..1 encendiendo
    const quiet = calm();
    const pulse = quiet ? 0.5 : 0.5 + 0.5 * Math.sin(now * 3.2);
    const pop = Math.min(1, L.t / 0.35);                     // aparece con un pequeño salto
    const ending = L.t > LIGHT_TTL - 15;                     // últimos 15 s: parpadea
    const blink = ending && !quiet ? (Math.sin(now * 12) > -0.2 ? 1 : 0.45) : 1;
    const bob = quiet ? 0 : Math.round(Math.sin(now * 2.2) * 2);
    const oy = y - 28 + bob;                                 // el adorno flota sobre el suelo (y sobre la cabeza del jugador)
    ctx.imageSmoothingEnabled = true;
    // columna de luz que sube del adorno (se ve de lejos): base dorada + núcleo aditivo
    if (fxLv() >= 1) {
      const ba = (0.3 + 0.12 * pulse + 0.3 * k) * blink * pop;
      ctx.globalAlpha = ba * 0.7;
      ctx.drawImage(beamCv, x - 10, oy - 190, 20, 190);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ba;
      ctx.drawImage(beamCv, x - 4, oy - 170, 8, 170);
      ctx.globalCompositeOperation = 'source-over';
    }
    // halo: un velo cálido (se ve también sobre la nieve clara) y el brillo aditivo encima
    const hr = (40 + 10 * pulse + 22 * k) * pop;
    ctx.globalAlpha = (0.45 + 0.15 * pulse) * blink;
    ctx.drawImage(glowCv, x - hr * 1.3, oy - hr * 1.3, hr * 2.6, hr * 2.6);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (0.6 + 0.25 * pulse + 0.15 * k) * blink;
    ctx.drawImage(glowCv, x - hr * 0.7, oy - hr * 0.7, hr * 1.4, hr * 1.4);
    ctx.globalAlpha = 0.35 * blink;
    ctx.drawImage(glowCv, x - 30, y - 10, 60, 20);           // reflejo en la nieve
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    // anillo de progreso: 20 bloques en el radio para encenderla
    const R = LIGHT_R, on = Math.floor(k * SEGS + 1e-6);
    for (let i = 0; i < SEGS; i++) {
      const a = -Math.PI / 2 + i / SEGS * Math.PI * 2;
      const px = Math.round(x + Math.cos(a) * R) - 2, py = Math.round(y + Math.sin(a) * R * 0.62) - 1;
      const lit = i < on;
      ctx.globalAlpha = lit ? 1 : 0.55 * blink;
      ctx.fillStyle = '#081226'; ctx.fillRect(px - 1, py - 1, 6, 4);
      ctx.fillStyle = lit ? (i === on - 1 ? '#ffffff' : '#ffd23f') : (i % 2 ? '#2fb86a' : '#e5343c');
      ctx.fillRect(px, py, 4, 2);
    }
    // sombra y adorno
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#081226';
    ctx.fillRect(x - 6, y - 1, 12, 2); ctx.fillRect(x - 4, y - 2, 8, 4);
    const sc = 2 * (0.4 + 0.6 * pop);
    const sw = 13 * sc;
    ctx.globalAlpha = blink;
    ctx.drawImage(orbCv, Math.round(x - sw / 2), Math.round(oy - sw / 2), sw, sw);
    if (k > 0) { ctx.globalAlpha = Math.min(1, k * 1.2); ctx.drawImage(orbHot, Math.round(x - sw / 2), Math.round(oy - sw / 2), sw, sw); }
    // estrellita que titila sobre el gancho
    const st = quiet ? 0.8 : 0.5 + 0.5 * Math.sin(now * 4.1);
    const sy0 = Math.round(oy - sw / 2 - 5);
    ctx.globalAlpha = (0.55 + 0.45 * st) * blink;
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(x - 1, sy0 - 4, 2, 10); ctx.fillRect(x - 4, sy0, 10, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, sy0 - 1, 2, 4); ctx.fillRect(x - 2, sy0, 4, 2);
    // destellos en cruz que giran alrededor
    if (!quiet && fxLv() >= 1) {
      ctx.fillStyle = '#fff6d2';
      for (let i = 0; i < 4; i++) {
        const a = now * (1.4 + k * 3) + i * 1.5708;
        const rr = 20 + 4 * Math.sin(now * 2 + i);
        const sx = Math.round(x + Math.cos(a) * rr), sy = Math.round(oy + Math.sin(a) * rr * 0.8);
        const tw = 0.5 + 0.5 * Math.sin(now * 6 + i * 2);
        ctx.globalAlpha = (0.4 + 0.6 * tw) * blink;
        ctx.fillRect(sx, sy - 2, 1, 5); ctx.fillRect(sx - 2, sy, 5, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Flecha en el borde de la pantalla (coordenadas de pantalla): hacia la luz activa o, con las
   * LIGHT_GOAL luces en la mano, hacia Stantler (balón con regalo). Debajo, la distancia en metros
   * (1 tile = 1 m). No sale cuando el objetivo está a la vista.
   */
  function drawHud(ctx, w, h) {
    if (!running() || busy() || offerOpen || (G.Watch && G.Watch.viewing)) return;
    const ready = lit >= LIGHT_GOAL;
    if (!ready && !light) return;
    const cam = G.Camera;
    if (!cam) return;
    sprites();
    const npc = ready ? npcPos() : null;
    const wx = ready ? npc.x : light.x, wy = ready ? npc.y - 24 : light.y - 28;   // Stantler: el cuerpo, no el balón
    const s = cam.scale;
    const sx = (wx - cam.left() + (cam._sx || 0)) * s, sy = (wy - cam.top() + (cam._sy || 0)) * s;
    const mt = h < 560 ? 56 : 84, mb = 26, ml = 26, mr = 26;   // arriba va la barra de la run
    if (sx > ml && sx < w - mr && sy > mt && sy < h - mb) return;
    const cx = w / 2, cy = h / 2, dx = sx - cx, dy = sy - cy;
    // punto del borde en la dirección del objetivo (un poco más dentro con la distancia debajo)
    const pad = 10;
    const tx = dx > 0 ? (w - mr - pad - cx) / dx : dx < 0 ? (ml + pad - cx) / dx : Infinity;
    const ty = dy > 0 ? (h - mb - pad - 10 - cy) / dy : dy < 0 ? (mt + pad - cy) / dy : Infinity;
    const f = Math.min(tx, ty);
    const ax = cx + dx * f, ay = cy + dy * f, ang = Math.atan2(dy, dx);
    const now = performance.now() / 1000;
    const quiet = calm();
    const pul = quiet ? 0 : Math.sin(now * 5) * 2;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ready ? 0.45 + (quiet ? 0.15 : 0.25 * Math.sin(now * 5)) : 0.5;
    ctx.drawImage(glowCv, ax - 28, ay - 28, 56, 56);
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(ax), Math.round(ay));
    ctx.globalAlpha = 1;
    const bub = ready && G.Xmas && G.Xmas.giftBubble ? G.Xmas.giftBubble() : null;
    // icono al centro: el balón del regalo de Stantler o el adorno
    if (bub) ctx.drawImage(bub, -15, -18 + (quiet ? 0 : Math.round(Math.sin(now * 4))), 30, 32);
    else ctx.drawImage(orbCv, -13, -13, 26, 26);
    // distancia en metros debajo del icono
    const dist = Math.round(Math.hypot(wx - G.Game.player.x, wy - G.Game.player.y) / 32);
    if (dist >= 1) {
      ctx.font = (G.font ? G.font(800, 10) : '800 10px sans-serif');
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const txt = dist + ' m', ty0 = bub ? 15 : 14;
      ctx.lineWidth = 3; ctx.strokeStyle = '#081226';
      ctx.strokeText(txt, 0, ty0);
      ctx.fillStyle = ready ? '#ffe27a' : '#fff6d2';
      ctx.fillText(txt, 0, ty0);
    }
    // flecha de píxeles que apunta hacia fuera
    ctx.rotate(ang);
    const d = (bub ? 21 : 19) + pul;
    ctx.fillStyle = ready ? '#5a0610' : '#4a2306';
    ctx.beginPath(); ctx.moveTo(d + 11, 0); ctx.lineTo(d - 2, -9); ctx.lineTo(d - 2, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ready ? '#e5343c' : '#ffd23f';
    ctx.beginPath(); ctx.moveTo(d + 7, 0); ctx.lineTo(d, -5); ctx.lineTo(d, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ready ? '#ff9a9a' : '#fff3b0';
    ctx.fillRect(d, -3, 3, 2);
    ctx.restore();
  }

  /** Reglas para el aviso del menú (español = clave de traducción). */
  const RULES = [
    'Juegas con el Pokémon que quieras, en solitario y en dificultad Normal.',
    'El jefe llega a los 10:00. Cada victoria da 50 Bastones de caramelo, siempre.',
    'El jefe es Delibird Gigamax: se transforma a mitad de la pelea y sus regalos pueden curarte… o explotar.',
    'Nevasca: la nieve engorda con los minutos. Todos van más lentos (menos los de Hielo) y el Hielo y el Agua pegan más.',
    'Luces del árbol: quédate cerca de las luces que aparecen por el mapa para encenderlas (2 Bastones cada una).',
    'Encender una luz lleva 4 s y, mientras lo haces, los enemigos van un 35 % más rápido y atacan un 35 % más rápido.',
    'Con 5 luces, vuelve al pueblo y dáselas a Stantler: sortea 3 regalos y eliges uno (objeto, ítem activo o 10 Bastones). Se repite hasta el jefe.',
    'Los regalos de la partida siguen cayendo como siempre.'
  ];

  return {
    active, running, start, take, reset, update, reward, state, draw, drawHud, orbIcon, snow, speedMul, typeMul, channeling, enemySpeedMul, enemyAtkMul, RULES,
    WIN_CANDY, LIGHT_GOAL, LIGHT_CANDY, PACK_CANDY, npcPos
  };
})();
