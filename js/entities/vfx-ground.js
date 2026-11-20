/* ============ vfx-ground.js — visual dos ataques de Terra ============
 * Carregar DEPOIS de vfx.js, fx.js e dos outros vfx-*.js. Pixel art em blocos de PX.
 * Ficha: docs/ataques-terra-ficha.md (alternativa A). Paleta: G.VFX.PAL.ground (marrom/areia) + ouro nos sísmicos.
 *
 * Camadas: os efeitos que ficam NO CHÃO (terrenos, poço, rachaduras, avisos, sombras) saem em
 * FX.drawGround(ctx) (chamar em drawGroundFields, antes das entidades). Se ninguém chamar, FX.draw
 * pinta tudo junto com o resto (funciona, só que por cima dos bichos).
 *
 * Formas/projéteis/feixe (já ligados em G.VFX.MOVE; o gameplay não precisa chamar nada):
 *   SHAPES earthspike (Púas), stake (Mil Flechas), sandleaf (Recogida), mudglob
 *   PROJ_DRAW['mud-shot'], PROJ_DRAW['mud-bomb']   gota/bola de lodo (rastro de gotas)
 *   BEAM_DRAW.drill                                 Taladro: broca em cone com espiral que gira
 *   fx.slash com vis.melee 'boneclub'               Hueso Palo: osso girando + estalo na ponta (auto)
 *
 * Contrato para o gameplay (chamar; o visual não lê o catálogo). Todos aceitam ghost: dentro de
 * G.FX.pushTeamFx() o desenho já sai com skillAlpha. x,y = pés/chão.
 *   TERRENO (primitiva `terrain` do combat-ground)
 *     FX.terrain(x, y, r, dur, opt)   opt.look 'mud' | 'sand' | 'rock' (padrão rock), opt.swirl (zona de areia girando),
 *                                      opt.follow = owner (segue o jogador). Devolve o objeto; FX.terrainEnd(o) apaga cedo.
 *     VF.drawTerrain(ctx, f, now, alpha, look)   alternativa PURA para o campo do combate: f = {x,y,r,t,life,look?,seed?}.
 *                                      Use em drawGroundFields se preferir o campo ser dono da vida.
 *   BULLDOZE
 *     FX.dustRing(x, y, R, opt)       pulso normal (anel de poeira). opt.big = Sacudida (anel duplo + rachaduras + estilhaços + kick)
 *     FX.rockShards(x, y, R, n, opt)  estilhaços/rochas voando (evo da Sacudida: n=6; Excavar evo: n=6)
 *   OSSO
 *     FX.boneStuck(x, y, dur, ang)    osso cravado (Hueso Clavado, 0,8 s); treme no fim
 *     FX.boneChips(x, y, ang, n, spread)  lascas em leque (ao arrancar, evo)
 *     FX.boneSmash(x, y, ang, R, opt) estalo sísmico na ponta do Hueso Palo; opt.evo = pedras
 *   MINAS
 *     FX.spikeBurst(x, y, R, opt)     detonação: púas de terra brotam. opt.chain = veio de cadeia
 *     FX.crackLink(x0, y0, x1, y1, dur)  rachadura entre minas (evo Fisura)
 *   AREIA
 *     FX.sandPit(x, y, R, dur, opt)   poço côncavo girando (Arenas Movedizas). opt.storm = versão da tormenta. Pode usar
 *                                      VF.drawSandPit(ctx, f.x, f.y, f.r, now, alpha, f.t, f.life, storm) como alternativa pura
 *     FX.sandCollapse(x, y, R, opt)   colapso (anel + coluna). Apaga o poço mais perto. opt.terrain = dur do terreno que fica (evo)
 *     FX.sandZone(x, y, r, dur, opt)  Zona Arena (= terrain sand com swirl). opt.follow = owner. Ao fim chame sandCollapse (evo)
 *   MAGNITUDE
 *     FX.quakeStep(x, y, r, ang, mag, opt)  uma onda (mag 4..10). opt.lateral = linha lateral (menor). Mag 10: ouro + rochas extras
 *     FX.quakeShard(x, y, ang)        lasca solta da evo (onda acerta ancorado)
 *   ESCAVAR (dig)
 *     FX.digDive(x, y, opt)           buraco + terra subindo (entrada). opt.evo = estalo
 *     FX.digTrail(x0, y0, x1, y1, dur) monte de terra correndo sob o chão do ponto 0 ao 1
 *     FX.digEmerge(x, y, R, opt)      saída (anel, rachadura, rochas). opt.evo = estalo + 6 rochas
 *   LODO
 *     FX.mudBomb(x, y, R, opt)        estouro da Bomba Lodo. opt.puddle = s de poça (cria terrain mud), opt.pr = raio dela, opt.evo = 4 grumos
 *     FX.mudSplat(x, y, n)            gota que cai/acerta (mancha + respingo)
 *   PATAETA
 *     FX.stompWarn(x, y, r, delay, opt)  aviso (opt.wave2 = 2.ª onda maior da evo)
 *     FX.stomp(x, y, R, opt)          pisão. opt.third = 3.ª pisada (ouro, maior). Apaga o aviso mais perto
 *   MIL FLECHAS
 *     FX.stakeRain(x, y, r, fall, opt)  sombra + estaca caindo; opt.stay = s que a estaca fica cravada (evo 1,5)
 *   TALADRO
 *     FX.drillHit(x, y, ang, n)       faíscas/lascas no alvo (limitar a ~1 por tique)
 *     FX.drillBurst(x, y, R)          estalo final da evo
 *   BUFFS
 *     FX.sandstorm(x, y)              cast da Tormenta Arena (anel de vento de areia)
 *     FX.shoreUp(owner, bonus, dur)   Recogida: poeira subindo; bonus (0..0,24) > 0,12 solta folhas de areia. Renovar enquanto o buff vive
 *     FX.mudHalo(owner, n, dur)       Lodo Pesado: halo de lama (n = acúmulos 0..5). Renovar enquanto o buff vive
 *   Preview: FX.groundSwap(lista), FX.groundKeep = true
 */
(() => {
  const PX = G.Sprites.PX;
  const VF = G.VFX;
  const H = (a, b, c) => G.U.hash(a, b, c);
  const snap = v => Math.round(v / PX) * PX;
  const lowFx = () => G.Settings && G.Settings.fx === 0;
  const sees = (x, y, m) => !G.Camera || !G.Camera.sees || G.Camera.sees(x, y, m);
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeOut = u => 1 - Math.pow(1 - c01(u), 3);
  const team = () => !!(G.FX.teamFxActive && G.FX.teamFxActive());
  const stepA = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;
  const TAU = 6.2832;
  const LIFT = () => G.LIFT || 18;
  const GP = () => VF.colors('ground');                          // ['#3a250c','#6e4c1e','#aa7c3c','#dcb66c','#f6e6b8']
  const MUD = ['#1e1206', '#3a250c', '#5a3a16', '#7a5424', '#a07a3a'];
  const GOLD = ['#a86f12', '#e0a830', '#ffd84a', '#fff0a0'];
  const kick = v => { if (!team() && G.Camera && G.Camera.kick) G.Camera.kick(v); };

  function blk(ctx, x, y, col, a, s) {
    if (!(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a;
    ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), (s || 1) * PX, (s || 1) * PX);
    ctx.globalAlpha = A;
  }

  /** Elipse preenchida em corridas de linha (silhueta em degraus de PX). */
  function ell(ctx, cx, cy, rx, ry, col, a) {
    if (rx < PX || !(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a;
    ctx.fillStyle = col;
    const n = Math.max(1, Math.ceil(ry / PX));
    for (let j = -n; j <= n; j++) {
      const v = j / n, w = rx * Math.sqrt(Math.max(0, 1 - v * v));
      if (w < PX * 0.5) continue;
      ctx.fillRect(snap(cx - w), snap(cy + j * PX), Math.max(PX, snap(w * 2)), PX);
    }
    ctx.globalAlpha = A;
  }

  /** Anel achatado de blocos. */
  function flatRing(ctx, x, y, r, col, a, size, sq) {
    if (!(a > 0) || r < 4) return;
    const n = Math.max(8, Math.ceil(r * TAU / (PX * 2.6)));
    sq = sq || 0.42;
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU;
      blk(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * sq, col, a, size);
    }
  }

  // emite partículas do FX base respeitando o time (ghost) do objeto
  function emit(o, fn) {
    if (o && o.team) G.FX.pushTeamFx();
    try { fn(); } finally { if (o && o.team) G.FX.popTeamFx(); }
  }
  const px = (x, y, col, o) => G.FX.px(x, y, col, o);

  // ---------------- sprites ----------------
  Object.assign(VF.SHAPES, {
    // púa de terra: cone de pedra com lasca clara (Púas). Base no chão (parte de baixo)
    earthspike: { w: 11, h: 15, proto: { name: 'Púa de terra', pal: 'ground', uses: 'Púas (Spikes), Fisura' }, gen(P) {
      P.fill((x, y) => {
        const hw = (y - 1) * 0.36 + 0.4;
        const dx = x - 5;
        if (y < 1 || Math.abs(dx) > hw) return null;
        if (dx < -hw * 0.35) return 'l';
        if (dx > hw * 0.35) return 'd';
        return 'm';
      });
      P.set(5, 1, 'w'); P.set(5, 2, 'w'); P.set(4, 4, 'w'); P.set(4, 5, 'w');
      for (let x = 1; x <= 9; x++) P.set(x, 13, 'd');
      P.outline();
    } },
    // estaca: ponta para baixo, cabeça chata em cima, listras de madeira/pedra (Mil Flechas)
    stake: { w: 9, h: 21, proto: { name: 'Estaca', pal: 'ground', uses: 'Mil Flechas (Thousand Arrows)' }, gen(P) {
      P.fill((x, y) => {
        const dx = x - 4;
        const hw = y < 15 ? 2.4 : Math.max(0, 2.4 - (y - 14) * 0.38);
        if (y < 1 || y > 20 || Math.abs(dx) > hw) return null;
        return dx < -0.8 ? 'l' : dx > 0.8 ? 'd' : 'm';
      });
      for (const y of [4, 8, 12]) for (let x = 2; x <= 6; x++) P.set(x, y, 'd');
      P.set(3, 2, 'w'); P.set(3, 3, 'w'); P.set(3, 6, 'w'); P.set(3, 10, 'w');
      P.set(4, 20, 'm');
      P.outline();
    } },
    // grão/pó de areia: losango pequeno claro (partículas de Terra)
    grain: { w: 5, h: 5, gen(P) {
      P.set(2, 0, 'l'); P.set(1, 1, 'l'); P.set(2, 1, 'w'); P.set(3, 1, 'm'); P.set(0, 2, 'm'); P.set(1, 2, 'w'); P.set(2, 2, 'w'); P.set(3, 2, 'm'); P.set(4, 2, 'd');
      P.set(1, 3, 'm'); P.set(2, 3, 'm'); P.set(3, 3, 'd'); P.set(2, 4, 'd');
    } },
    // folha de areia: faixa ondulada fina e clara (Recogida com bônus alto)
    sandleaf: { w: 9, h: 5, dir: true, gen(P) {
      for (let x = 0; x <= 8; x++) {
        const y = 2 + Math.round(Math.sin(x * 0.9) * 1.2);
        P.set(x, y, x > 6 ? 'w' : x < 2 ? 'd' : 'l');
        if (x > 1 && x < 7) P.set(x, y + 1, 'm');
      }
    } }
  });

  // ---------------- cache de terrenos (1 px de arte por célula) ----------------
  const tcache = new Map();
  function terrainSprite(look, r, v) {
    const rq = Math.max(12, Math.round(r / 6) * 6);
    const key = look + '|' + rq + '|' + v;
    let cv = tcache.get(key);
    if (cv) return cv;
    const rx = Math.ceil(rq / PX), ry = Math.ceil(rq * 0.6 / PX);
    cv = document.createElement('canvas');
    cv.width = rx * 2 + 2; cv.height = ry * 2 + 2;
    const c = cv.getContext('2d');
    const P = GP();
    const ox = rx + 1, oy = ry + 1;
    const rays = [];
    for (let k = 0; k < 7; k++) rays.push(k / 7 * TAU + (H(k, v, 3) - 0.5) * 0.7);
    for (let cy = -ry; cy <= ry; cy++) for (let cx = -rx; cx <= rx; cx++) {
      const nx = cx / rx, ny = cy / ry, d = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);
      const edge = 0.94 - 0.09 * H(Math.round((ang + 3.2) * 4), v, 1) - 0.04 * H(cx >> 1, cy >> 1, v + 7);
      if (d > edge) continue;
      let col = null, a = 1;
      if (look === 'mud') {
        const rim = d > edge - 0.16;
        col = rim ? MUD[3] : MUD[1];
        if (!rim && H(cx, cy, v + 2) > 0.93) col = MUD[2];
        if (!rim && H(cx >> 1, cy, v + 5) > 0.97) col = MUD[4];
        if (!rim && ny < -0.25 && H(cx, cy >> 1, v + 9) > 0.8) col = MUD[0];
        a = rim ? 0.8 : 0.85;
      } else if (look === 'sand') {
        const rim = d > edge - 0.14;
        col = rim ? P[3] : P[2];
        if (!rim && Math.sin(d * 11 + ang * 2) > 0.78) col = P[3];
        if (!rim && Math.sin(d * 11 + ang * 2) > 0.95) col = P[4];
        if (!rim && H(cx, cy, v + 4) > 0.975) col = GOLD[2];
        if (!rim && d < 0.16) col = P[1];
        a = rim ? 0.72 : 0.62;
      } else {                                                      // rock: rachaduras sobre o chão escurecido
        col = '#1a0f04'; a = 0.28;
        for (let k = 0; k < rays.length; k++) {
          let da = ang - rays[k]; da = Math.atan2(Math.sin(da), Math.cos(da));
          const wig = Math.sin(d * 9 + k * 1.7) * 0.05;
          const dist = Math.abs(da + wig) * d * rx * 0.62;
          if (dist < 0.85 && d > 0.06) { col = '#120a02'; a = 0.95; break; }
          if (dist < 1.7 && d > 0.06 && da + wig < 0) { col = P[2]; a = 0.7; break; }
        }
      }
      c.globalAlpha = a;
      c.fillStyle = col;
      c.fillRect(ox + cx, oy + cy, 1, 1);
    }
    tcache.set(key, cv);
    return cv;
  }

  function lookOf(o, look) { return look || o.look || o.tk || (o.m && o.m.look) || 'rock'; }

  /** Terreno no chão. o = { x, y, r, t, life, look?, seed?, swirl? } (campo do combate serve). */
  function drawTerrain(ctx, o, now, alpha, look) {
    const lk = lookOf(o, look);
    const r = o.r || 30;
    const life = o.life || 2;
    const t = o.t || 0;
    const grow = easeOut(t / 0.2);
    const fade = life - t < 0.4 ? stepA((life - t) / 0.4) : 1;
    if (!(fade > 0) || grow <= 0) return;
    const v = ((o.seed != null ? o.seed : (o.x * 7 + o.y * 3)) | 0) & 3;
    const cv = terrainSprite(lk, r, v);
    const rr = r * grow;
    const k = rr / Math.max(12, Math.round(r / 6) * 6);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= (alpha == null ? 1 : alpha) * fade;
    const w = cv.width * PX * k, h = cv.height * PX * k;
    ctx.drawImage(cv, Math.round(o.x - w / 2), Math.round(o.y - h / 2), Math.round(w), Math.round(h));
    const P = GP();
    if (lk === 'mud') {
      const nb = Math.max(2, Math.min(6, (r / 14) | 0));
      for (let i = 0; i < nb; i++) {
        const cyc = now * 1.5 + H(i, 3, v) * 3 + i * 0.37, n = Math.floor(cyc), u = cyc - n;
        const a = H(i, n, v) * TAU, d = Math.sqrt(H(i, n, v + 5)) * 0.62;
        const bx = o.x + Math.cos(a) * d * rr, by = o.y + Math.sin(a) * d * rr * 0.6;
        if (u < 0.62) {
          const br = 1 + Math.floor(u * 4);
          for (let q = 0; q < 6; q++) blk(ctx, bx + Math.cos(q / 6 * TAU) * br * PX, by + Math.sin(q / 6 * TAU) * br * PX * 0.7, MUD[4], 0.9);
        } else if (u < 0.78) {
          for (let q = 0; q < 4; q++) blk(ctx, bx + (q & 1 ? 1 : -1) * 4, by + (q & 2 ? 1 : -1) * 3 - (u - 0.62) * 24, MUD[3], 0.9);
        }
      }
    } else if (lk === 'sand' || o.swirl) {
      const arms = o.swirl ? 3 : 2, steps = Math.max(8, Math.min(20, (r / 5) | 0));
      for (let j = 0; j < arms; j++) for (let s = 0; s < steps; s++) {
        const u = s / steps, ang = now * (o.swirl ? 1.9 : 0.9) + j * TAU / arms + u * 3.2;
        const rad = (0.16 + u * 0.78) * rr;
        blk(ctx, o.x + Math.cos(ang) * rad, o.y + Math.sin(ang) * rad * 0.6, u > 0.7 ? P[4] : P[3], 0.35 + 0.55 * u);
      }
    }
    ctx.restore();
  }
  VF.drawTerrain = drawTerrain;

  /** Poço de areia (Arenas Movedizas): côncavo, gira, areia fina nas bordas. */
  function drawSandPit(ctx, x, y, R, now, alpha, t, life, storm) {
    t = t || 0; life = life || 2.6;
    const gr = easeOut(t / 0.25);
    const fade = life - t < 0.25 ? stepA((life - t) / 0.25) : 1;
    if (!(fade > 0) || gr <= 0) return;
    const P = GP();
    const r = R * gr;
    ctx.save();
    ctx.globalAlpha *= (alpha == null ? 1 : alpha) * fade;
    const cols = [P[3], P[2], P[1], '#4a3010', '#1e1206'];
    for (let i = 0; i < 5; i++) {
      const rr = r * (1 - i * 0.17);
      ell(ctx, x, y + i * r * 0.035, rr, rr * 0.6, cols[i], i === 0 ? 0.85 : 0.95);
    }
    // faixas claras ao redor da boca
    flatRing(ctx, x, y, r * 0.98, P[4], 0.7, 1, 0.6);
    const arms = storm ? 5 : 4, steps = Math.max(10, Math.min(22, (R / 4) | 0));
    for (let j = 0; j < arms; j++) for (let s = 0; s < steps; s++) {
      const u = s / steps, ang = -now * 3.1 + j * TAU / arms + (1 - u) * 3.6;
      const rad = (0.1 + u * 0.88) * r;
      blk(ctx, x + Math.cos(ang) * rad, y + Math.sin(ang) * rad * 0.6 + (1 - u) * r * 0.07,
          u > 0.75 ? P[4] : u > 0.4 ? P[3] : P[2], 0.5 + 0.5 * u, u > 0.6 && storm ? 2 : 1);
    }
    if (storm) for (let k = 0; k < 6; k++) {
      const a = now * 2.2 + k * 1.05, d = r * (0.78 + 0.12 * Math.sin(now * 5 + k));
      blk(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, GOLD[2], 0.9);
    }
    ctx.restore();
  }
  VF.drawSandPit = drawSandPit;

  // ---------------- lista de efeitos persistentes ----------------
  let list = [];
  let groundDone = false;

  function add(o) {
    if (list.length >= 80) {                                      // descarta o mais velho que não seja terreno/poço
      let i = 0;
      while (i < list.length - 1 && (list[i].k === 'terrain' || list[i].k === 'pit')) i++;
      list.splice(i, 1);
    }
    o.t = 0;
    o.team = team();
    o.seed = o.seed != null ? o.seed : ((Math.random() * 997) | 0);
    list.push(o);
    return o;
  }
  function track(k, owner, patch, life) {
    for (const o of list) if (o.k === k && o.owner === owner) {
      o.t = 0; o.life = life;
      if (patch) Object.assign(o, patch);
      return o;
    }
    return add(Object.assign({ k, owner, life, acc: 0 }, patch));
  }
  function nearest(k, x, y, d) {
    let best = null, bd = d * d;
    for (const o of list) if (o.k === k && !o.ended) {
      const dd = (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y);
      if (dd <= bd) { bd = dd; best = o; }
    }
    return best;
  }

  // ---------------- API ----------------
  function terrain(x, y, r, dur, opt) {
    opt = opt || {};
    const o = add({ k: 'terrain', g: 1, x, y, r: r || 30, life: dur || 2, look: opt.look || 'rock', swirl: !!opt.swirl, follow: opt.follow || null });
    return o;
  }
  function terrainEnd(o) { if (o && o.life > o.t + 0.4) o.life = o.t + 0.4; }
  function sandZone(x, y, r, dur, opt) {
    opt = opt || {};
    return terrain(x, y, r, dur, { look: 'sand', swirl: true, follow: opt.follow });
  }
  function sandPit(x, y, R, dur, opt) {
    return add({ k: 'pit', g: 1, x, y, R: R || 70, life: dur || 2.6, storm: !!(opt && opt.storm) });
  }
  function sandCollapse(x, y, R, opt) {
    opt = opt || {};
    R = R || 70;
    const pit = nearest('pit', x, y, 24);
    if (pit) pit.life = Math.min(pit.life, pit.t + 0.12);
    add({ k: 'collapse', g: 1, x, y, R, life: 0.5 });
    add({ k: 'column', x, y, R, life: 0.55 });
    kick(0.06);
    if (opt.terrain) terrain(x, y, R * 0.8, opt.terrain, { look: 'sand' });
  }

  function crackStar(x, y, R, life, tint) {
    return add({ k: 'cstar', g: 1, x, y, R, life: life || 0.75, tint: tint || 0, n: lowFx() ? 5 : 7 });
  }
  function dustRing(x, y, R, opt) {
    opt = opt || {};
    R = R || 80;
    add({ k: 'dring', g: 1, x, y, R, life: opt.big ? 0.42 : 0.34, big: !!opt.big, delay: 0 });
    if (opt.big) {
      add({ k: 'dring', g: 1, x, y, R: R * 0.72, life: 0.4, big: true, delay: 0.08, inner: true });
      crackStar(x, y, R * 0.7, 0.8, 1);
      kick(0.1);
    }
    const o = { team: team() };
    emit(o, () => {
      const P = GP(), n = (opt.big ? 12 : 7);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, d = R * (0.4 + Math.random() * 0.55);
        px(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.42, P[Math.random() < 0.5 ? 3 : 2],
           { vy: -25 - Math.random() * 40, vx: Math.cos(a) * 14, life: 0.3 + Math.random() * 0.25, size: Math.random() < 0.3 ? 2 : 1, grav: 60 });
      }
    });
  }
  function rockShards(x, y, R, n, opt) {
    n = n || 6;
    const o = { team: team() };
    emit(o, () => {
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + Math.random() * 0.5, s = (R || 100) * (0.55 + Math.random() * 0.4);
        G.FX.sp('rock', 'ground', x, y - 6, {
          vx: Math.cos(a) * s * 1.3, vy: Math.sin(a) * s * 0.6 - 70 - Math.random() * 40, grav: 330, life: 0.5 + Math.random() * 0.15,
          scale: 0.7 + Math.random() * 0.4, spin: (Math.random() < 0.5 ? -1 : 1) * 8
        });
      }
    });
  }

  function boneStuck(x, y, dur, ang) {
    add({ k: 'bone', g: 'ga', x, y, life: dur || 0.8, ang: ang != null ? ang : -1.15 });
    crackStar(x, y, 26, (dur || 0.8) + 0.1, 0);
  }
  function boneChips(x, y, ang, n, spread) {
    n = n || 3; spread = spread || 0.7;
    const o = { team: team() };
    emit(o, () => {
      for (let i = 0; i < n; i++) {
        const a = ang + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * spread);
        G.FX.sp('bone', 'ground', x, y - 8, {
          vx: Math.cos(a) * 170, vy: Math.sin(a) * 170 - 40, grav: 220, life: 0.45, scale: 0.55, spin: 14
        });
      }
    });
  }
  function boneSmash(x, y, ang, R, opt) {
    opt = opt || {};
    R = R || 36;
    crackStar(x, y, R * 1.25, 0.7, 1);
    add({ k: 'dring', g: 1, x, y, R: R * 1.2, life: 0.3, delay: 0 });
    const o = { team: team() };
    emit(o, () => {
      const P = GP();
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * TAU;
        px(x, y - 4, i % 3 === 0 ? GOLD[2] : P[3], { vx: Math.cos(a) * 110, vy: Math.sin(a) * 70 - 60, life: 0.3 + Math.random() * 0.2, grav: 280 });
      }
    });
    if (opt.evo) rockShards(x, y, R * 1.8, 3);
    kick(0.05);
  }
  function boneSwing(x, y, angle, radius, arc, step, evo) {
    add({ k: 'swing', x, y, ang: angle, R: radius || 62, arc: arc || 1.2, rev: !!step, life: 0.24, evo: !!evo });
  }

  function spikeBurst(x, y, R, opt) {
    R = R || 56;
    add({ k: 'spikes', g: 'ga', x, y, R, life: 0.5, n: lowFx() ? 5 : 8 });
    crackStar(x, y, R * 0.9, 0.7, 0);
    const o = { team: team() };
    emit(o, () => {
      const P = GP();
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * TAU;
        px(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.3, P[Math.random() < 0.5 ? 3 : 2], { vx: Math.cos(a) * 30, vy: -60 - Math.random() * 60, grav: 300, life: 0.4 });
      }
    });
    kick(0.04);
  }
  function crackLink(x0, y0, x1, y1, dur) {
    add({ k: 'link', g: 1, x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: dur || 0.6 });
  }

  function quakeStep(x, y, r, ang, mag, opt) {
    opt = opt || {};
    mag = Math.max(4, Math.min(10, mag || 6));
    const m = (mag - 4) / 6;                                      // 0..1
    const lat = opt.lateral ? 0.7 : 1;
    const R = (r || 30) * (1.1 + m * 0.7) * lat;
    crackStar(x, y, R, 0.55 + m * 0.3, mag >= 10 ? 2 : 0);
    add({ k: 'dring', g: 1, x, y, R: R * 0.9, life: 0.28, delay: 0, gold: mag >= 10 });
    const o = { team: team() };
    emit(o, () => {
      const P = GP(), nr = (opt.lateral ? 1 : 2) + (mag >= 8 ? 1 : 0) + (mag >= 10 ? 2 : 0);
      for (let i = 0; i < nr; i++) {
        G.FX.sp('rock', 'ground', x + (Math.random() - 0.5) * R, y - 4, {
          vx: (Math.random() - 0.5) * 70, vy: -(70 + m * 80 + Math.random() * 50), grav: 340, life: 0.45, scale: 0.6 + m * 0.35 + Math.random() * 0.2, spin: Math.random() < 0.5 ? -7 : 7
        });
      }
      for (let i = 0; i < 5 + (m * 5 | 0); i++) {
        px(x + (Math.random() - 0.5) * R, y - 2, mag >= 10 && i % 2 ? GOLD[2] : P[Math.random() < 0.5 ? 3 : 2],
           { vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 60, grav: 280, life: 0.3 + Math.random() * 0.2 });
      }
    });
    if (mag >= 10) kick(0.08);
  }
  function quakeShard(x, y, ang) {
    const o = { team: team() };
    emit(o, () => {
      for (let i = 0; i < 2; i++) {
        const a = (ang || 0) + (i ? 0.35 : -0.35);
        G.FX.sp('rock', 'ground', x, y - 6, { vx: Math.cos(a) * 150, vy: Math.sin(a) * 90 - 60, grav: 300, life: 0.4, scale: 0.55, spin: 9 });
      }
    });
  }

  function digDive(x, y, opt) {
    opt = opt || {};
    add({ k: 'hole', g: 1, x, y, life: 0.55 });
    const o = { team: team() };
    emit(o, () => {
      const P = GP();
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * TAU;
        px(x + Math.cos(a) * 14, y + Math.sin(a) * 6, P[Math.random() < 0.5 ? 2 : 3], { vx: Math.cos(a) * 40, vy: -50 - Math.random() * 60, grav: 280, life: 0.4 });
      }
    });
    if (opt.evo) { dustRing(x, y, 46); crackStar(x, y, 44, 0.6, 1); }
  }
  function digTrail(x0, y0, x1, y1, dur) {
    add({ k: 'dtrail', g: 1, x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: dur || 0.5 });
  }
  function digEmerge(x, y, R, opt) {
    opt = opt || {};
    R = R || 60;
    add({ k: 'hole', g: 1, x, y, life: 0.6, big: true });
    dustRing(x, y, R, { big: !!opt.evo });
    crackStar(x, y, R * 1.05, 0.8, 1);
    rockShards(x, y, R * 1.4, opt.evo ? 6 : 3);
    kick(0.12);
  }

  function mudBomb(x, y, R, opt) {
    opt = opt || {};
    R = R || 48;
    add({ k: 'mburst', g: 'ga', x, y, R, life: 0.42, n: lowFx() ? 6 : 10 });
    const o = { team: team() };
    emit(o, () => {
      for (let i = 0; i < (opt.evo ? 4 : 2); i++) {
        const a = Math.random() * TAU, s = R * (1.4 + Math.random());
        G.FX.sp('blob', MUD, x, y - 6, { vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - 90, grav: 320, life: 0.5, scale: opt.evo ? 0.8 : 0.6, spin: 0 });
      }
    });
    if (opt.puddle) terrain(x, y, opt.pr || R, opt.puddle, { look: 'mud' });
  }
  function mudSplat(x, y, n) {
    add({ k: 'blot', g: 1, x, y, life: 0.7, r: 8 + ((Math.random() * 5) | 0) });
    const o = { team: team() };
    emit(o, () => {
      for (let i = 0; i < (n || 4); i++) {
        const a = Math.random() * TAU;
        px(x, y - 3, MUD[Math.random() < 0.5 ? 3 : 2], { vx: Math.cos(a) * 50, vy: -50 - Math.random() * 50, grav: 320, life: 0.35 });
      }
    });
  }

  function stompWarn(x, y, r, delay, opt) {
    return add({ k: 'warn', g: 1, x, y, r: r || 70, life: (delay || 0.35) + 0.12, delay: delay || 0.35, wave2: !!(opt && opt.wave2) });
  }
  function stomp(x, y, R, opt) {
    opt = opt || {};
    R = R || 70;
    const w = nearest('warn', x, y, 20);
    if (w) w.life = Math.min(w.life, w.t + 0.05);
    add({ k: 'foot', g: 1, x, y, R, life: 0.2 });
    crackStar(x, y, R, 0.85, opt.third ? 2 : 1);
    dustRing(x, y, R, { big: !!opt.third });
    rockShards(x, y, R * 0.9, opt.third ? 7 : 4);
    kick(opt.third ? 0.14 : 0.08);
  }

  function stakeRain(x, y, r, fall, opt) {
    opt = opt || {};
    return add({ k: 'stake', g: 'ga', x, y, r: r || 26, fall: fall || 0.6, stay: opt.stay || 0.25, life: (fall || 0.6) + (opt.stay || 0.25) + 0.3 });
  }

  function drillHit(x, y, ang, n) {
    const o = { team: team() };
    emit(o, () => {
      const P = GP(), back = (ang || 0) + Math.PI;
      for (let i = 0; i < (n || 3); i++) {
        const a = back + (Math.random() - 0.5) * 1.6;
        px(x, y - 3, i % 2 ? GOLD[2] : P[3], { vx: Math.cos(a) * 130, vy: Math.sin(a) * 100 - 20, grav: 260, life: 0.22 + Math.random() * 0.12 });
      }
      if (Math.random() < 0.5) G.FX.sp('rock', 'ground', x, y - 6, { vx: Math.cos(back) * 70, vy: -70, grav: 300, life: 0.3, scale: 0.4, spin: 10 });
    });
  }
  function drillBurst(x, y, R) {
    R = R || 40;
    add({ k: 'dring', g: 1, x, y, R, life: 0.3, delay: 0, gold: true });
    crackStar(x, y, R * 0.9, 0.6, 2);
    rockShards(x, y, R * 1.6, 5);
    kick(0.06);
  }

  function sandstorm(x, y) {
    add({ k: 'gale', g: 'ga', x, y, life: 1.2 });
    kick(0.05);
  }
  function shoreUp(owner, bonus, dur) {
    if (!owner) return null;
    return track('shore', owner, { bonus: Math.max(0, bonus || 0) }, dur || 0.4);
  }
  function mudHalo(owner, n, dur) {
    if (!owner) return null;
    return track('halo', owner, { n: Math.max(0, Math.min(5, n | 0)) }, dur || 0.4);
  }

  // ---------------- desenho dos objetos ----------------
  function drawDring(ctx, o, P) {
    const t = o.t - (o.delay || 0);
    if (t < 0) return;
    const u = t / o.life;
    if (u >= 1) return;
    const R = o.R * (o.inner ? 0.35 + 0.65 * easeOut(u) : 0.3 + 0.7 * easeOut(u));
    const a = stepA(1 - u);
    const col = o.gold ? GOLD[2] : o.inner ? P[4] : P[3];
    flatRing(ctx, o.x, o.y, R, col, a, 2, 0.42);
    flatRing(ctx, o.x, o.y, R * 0.93, o.gold ? GOLD[1] : P[2], a * 0.8, 1, 0.42);
    flatRing(ctx, o.x, o.y - 3, R * 0.8, P[1], a * 0.6, 1, 0.42);
  }

  function drawCstar(ctx, o, P) {
    const u = o.t / o.life;
    const reveal = easeOut(o.t / 0.14);
    const fade = u < 0.6 ? 1 : stepA((1 - u) / 0.4);
    if (!(fade > 0)) return;
    const dark = o.tint === 2 ? '#3a1c04' : '#120a02';
    const lit = o.tint === 2 ? GOLD[1] : o.tint === 1 ? P[3] : P[2];
    for (let k = 0; k < o.n; k++) {
      const a0 = k / o.n * TAU + (H(k, o.seed, 1) - 0.5) * 0.7;
      const len = o.R * (0.6 + H(k, o.seed, 2) * 0.4) * reveal;
      let px0 = o.x, py0 = o.y, a = a0;
      const step = PX * 1.5, ns = Math.max(2, Math.ceil(len / step));
      for (let i = 0; i < ns; i++) {
        if (i % 4 === 0) a = a0 + (H(k, o.seed + i, 3) - 0.5) * 0.9;
        px0 += Math.cos(a) * step; py0 += Math.sin(a) * step * 0.55;
        const w = i < ns * 0.4 ? 2 : 1;
        blk(ctx, px0, py0, dark, fade, w);
        blk(ctx, px0 - PX, py0 - PX, lit, fade * 0.8);
        if (i < ns * 0.25) blk(ctx, px0 + PX, py0 + PX, dark, fade);
      }
    }
  }

  function drawPit(ctx, o) {
    const al = o.team && G.Settings && G.Settings.skillAlpha ? 1 : 1;
    drawSandPit(ctx, o.x, o.y, o.R, performance.now() / 1000, al, o.t, o.life, o.storm);
  }

  function drawCollapse(ctx, o, P) {
    const u = o.t / o.life;
    const R = o.R * (0.25 + 0.85 * easeOut(u / 0.8));
    const a = stepA(1 - u);
    ell(ctx, o.x, o.y, o.R * 0.8 * (1 - u * 0.3), o.R * 0.48 * (1 - u * 0.3), '#1e1206', 0.55 * a);
    flatRing(ctx, o.x, o.y, R, P[4], a, 2, 0.5);
    flatRing(ctx, o.x, o.y, R * 0.88, P[3], a, 2, 0.5);
    flatRing(ctx, o.x, o.y, R * 0.7, P[2], a * 0.8, 1, 0.5);
  }
  function drawColumn(ctx, o, P) {
    const u = o.t / o.life;
    const up = easeOut(u / 0.3);
    const down = u > 0.5 ? (u - 0.5) / 0.5 : 0;
    const hMax = o.R * 1.15 * up * (1 - down * 0.85);
    const w0 = o.R * 0.22 * (1 + down * 0.8);
    const a = down > 0 ? stepA(1 - down) : 1;
    const rows = Math.max(2, Math.ceil(hMax / PX));
    for (let i = 0; i < rows; i++) {
      const v = i / rows;
      const hw = w0 * (1 - v * 0.45) + (H(i, o.seed, 4) - 0.5) * PX * 3;
      const y = o.y - i * PX;
      const col = v > 0.8 ? P[4] : v > 0.45 ? P[3] : P[2];
      ctx.globalAlpha = a;
      ctx.fillStyle = P[1];
      ctx.fillRect(snap(o.x - hw - PX), snap(y), Math.max(PX, snap(hw * 2 + PX * 2)), PX);
      ctx.fillStyle = col;
      ctx.fillRect(snap(o.x - hw), snap(y), Math.max(PX, snap(hw * 2)), PX);
      if (H(i, o.seed, 5) > 0.55) { ctx.fillStyle = P[4]; ctx.fillRect(snap(o.x - hw * 0.5), snap(y), PX * 2, PX); }
    }
    ctx.globalAlpha = 1;
    // grãos soltos caindo
    for (let k = 0; k < 10; k++) {
      const s = H(k, o.seed, 6), ang = k * 2.4;
      const dx = Math.cos(ang) * o.R * 0.5 * easeOut(u), dy = -hMax * (0.3 + s * 0.7) + u * u * 60;
      blk(ctx, o.x + dx, o.y + dy, k & 1 ? P[4] : P[3], a);
    }
  }

  function drawBone(ctx, o, P, pass) {
    const left = o.life - o.t;
    const jit = left < 0.18 ? (Math.sin(o.t * 90) * 1.6) : 0;
    const gr = easeOut(o.t / 0.1);
    if (pass === 0) { ell(ctx, o.x, o.y, 12 * gr, 5 * gr, P[1], 0.7); return; }
    // monte de terra na base
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + i / 6 * Math.PI;
      blk(ctx, o.x + Math.cos(a) * 11, o.y + Math.sin(a) * 5 - 2, i % 2 ? P[2] : P[3], gr);
    }
    VF.draw(ctx, 'bone', 'ground', o.x + jit, o.y - 13 + (1 - gr) * 16, { angle: o.ang + Math.PI / 2 * 0 - 0.4, scale: 1.45, alpha: left < 0.12 ? 0.8 : 1 });
  }

  function drawHole(ctx, o, P) {
    const u = o.t / o.life, R = o.big ? 30 : 18;
    const a = u < 0.7 ? 1 : stepA((1 - u) / 0.3);
    ell(ctx, o.x, o.y, R * 1.2, R * 0.55, P[3], 0.8 * a);
    ell(ctx, o.x, o.y + 1, R, R * 0.42, '#120a02', 0.95 * a);
    ell(ctx, o.x, o.y + 3, R * 0.55, R * 0.2, '#000000', 0.8 * a);
    flatRing(ctx, o.x, o.y, R * 1.15, P[4], a, 1, 0.48);
  }
  function drawDTrail(ctx, o, P) {
    const k = c01(o.t / (o.life * 0.85));
    const n = Math.max(2, Math.ceil(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) / 14));
    const fade = o.t > o.life * 0.7 ? stepA((o.life - o.t) / (o.life * 0.3)) : 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      if (u > k) break;
      const x = o.x0 + (o.x1 - o.x0) * u, y = o.y0 + (o.y1 - o.y0) * u;
      const bump = Math.max(0, 1 - (k - u) * 4);
      blk(ctx, x - PX, y + (H(i, o.seed, 1) - 0.5) * 6, P[1], 0.8 * fade, 2);
      if (bump > 0.1) {
        blk(ctx, x - PX, y - 4 * bump, P[3], fade, 2);
        blk(ctx, x - PX * 2, y - 2 * bump, P[2], fade, 1);
        blk(ctx, x + PX, y - 2 * bump, P[2], fade, 1);
      }
    }
    const x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k;
    ell(ctx, x, y - 2, 11, 6, P[2], fade);
    ell(ctx, x, y - 5, 7, 4, P[3], fade);
    ell(ctx, x - 2, y - 6, 3, 2, P[4], fade);
  }

  function drawBlot(ctx, o) {
    const u = o.t / o.life, a = stepA(1 - u);
    const r = o.r * (0.6 + 0.4 * easeOut(u * 4));
    ell(ctx, o.x, o.y, r, r * 0.5, MUD[1], 0.85 * a);
    ell(ctx, o.x - 2, o.y - 1, r * 0.55, r * 0.25, MUD[3], 0.8 * a);
    for (let i = 0; i < 4; i++) {
      const ang = i * 1.7 + o.seed;
      blk(ctx, o.x + Math.cos(ang) * r * 1.2, o.y + Math.sin(ang) * r * 0.6, MUD[2], a);
    }
  }

  function drawWarn(ctx, o, P) {
    const k = c01(o.t / o.delay);
    const R = o.r;
    ell(ctx, o.x, o.y, R * k, R * k * 0.55, P[1], 0.22 + 0.25 * k);
    const blink = k > 0.7 && Math.sin(o.t * 60) > 0;
    flatRing(ctx, o.x, o.y, R, blink ? P[4] : P[3], 0.95, 2, 0.55);
    flatRing(ctx, o.x, o.y, R * 0.97, P[1], 0.9, 1, 0.55);
    if (o.wave2) flatRing(ctx, o.x, o.y, R * 1.3, P[2], 0.5 + 0.4 * k, 1, 0.55);
    // pegada se formando no centro
    const f = easeOut(k);
    ell(ctx, o.x, o.y, 12 * f, 6 * f, P[1], 0.75);
    for (let i = 0; i < 4; i++) blk(ctx, o.x + (i - 1.5) * 6, o.y - 8 * f, P[2], 0.9 * f, 2);
    // rachaduras se insinuando
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + o.seed;
      const len = R * 0.55 * k;
      for (let d = 6; d < len; d += 4) blk(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.55, '#120a02', 0.85);
    }
  }
  function drawFoot(ctx, o, P) {
    const u = o.t / o.life, a = stepA(1 - u);
    ell(ctx, o.x, o.y, o.R * 0.5 * (0.6 + u), o.R * 0.28 * (0.6 + u), P[4], 0.7 * a);
    ell(ctx, o.x, o.y, 16, 8, '#120a02', 0.9 * a);
  }

  function drawLink(ctx, o, P) {
    const u = o.t / o.life;
    const reveal = easeOut(o.t / 0.15);
    const flash = u > 0.7 && Math.sin(o.t * 70) > 0;
    const fade = u > 0.75 ? stepA((1 - u) / 0.25) : 1;
    const dx = o.x1 - o.x0, dy = o.y1 - o.y0, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const ns = Math.ceil(len / 5);
    for (let i = 0; i < ns * reveal; i++) {
      const v = i / ns;
      const off = (H(i >> 1, o.seed, 2) - 0.5) * 9 * Math.sin(v * Math.PI);
      const x = o.x0 + dx * v + nx * off, y = o.y0 + dy * v + ny * off;
      blk(ctx, x, y, flash ? GOLD[3] : '#120a02', fade, 2);
      blk(ctx, x - PX, y - PX, flash ? GOLD[2] : P[2], fade * 0.8);
    }
  }

  function drawSpikes(ctx, o, P, pass) {
    const u = o.t / o.life;
    if (pass === 0) { ell(ctx, o.x, o.y, o.R * 0.75, o.R * 0.42, P[1], 0.4 * stepA(1 - u)); return; }
    const up = easeOut(u / 0.22);
    const sink = u > 0.55 ? (u - 0.55) / 0.45 : 0;
    const sc = 1.2 * up * (1 - sink * 0.9);
    if (sc <= 0.05) return;
    const al = stepA(1 - sink);
    const items = [];
    for (let i = 0; i < o.n; i++) {
      const a = i / o.n * TAU + o.seed;
      items.push({ x: o.x + Math.cos(a) * o.R * 0.55, y: o.y + Math.sin(a) * o.R * 0.55 * 0.5, s: sc * (0.8 + 0.3 * H(i, o.seed, 1)) });
    }
    items.push({ x: o.x, y: o.y, s: sc * 1.25 });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) VF.draw(ctx, 'earthspike', 'ground', it.x, it.y - 7.5 * PX * it.s, { scale: it.s, alpha: al });
  }

  function drawMBurst(ctx, o, P, pass) {
    const u = o.t / o.life;
    if (pass === 0) {
      ell(ctx, o.x, o.y, o.R * (0.5 + 0.5 * easeOut(u * 2)), o.R * 0.3 * (0.5 + 0.5 * easeOut(u * 2)), MUD[1], 0.55 * stepA(1 - u));
      return;
    }
    const a = stepA(1 - u);
    // domo de lama subindo e achatando
    const h = Math.sin(c01(u * 1.6) * Math.PI) * o.R * 0.55;
    const w = o.R * (0.3 + 0.4 * easeOut(u * 1.3));
    for (let j = 0; j < h; j += PX) {
      const v = j / Math.max(h, 1), hw = w * Math.sqrt(Math.max(0, 1 - v * v * 0.9));
      ctx.globalAlpha = a;
      ctx.fillStyle = v > 0.6 ? MUD[4] : v > 0.25 ? MUD[3] : MUD[2];
      ctx.fillRect(snap(o.x - hw), snap(o.y - j), Math.max(PX, snap(hw * 2)), PX);
    }
    ctx.globalAlpha = 1;
    // gotas em anel
    for (let i = 0; i < o.n; i++) {
      const ang = i / o.n * TAU + o.seed * 0.1;
      const d = o.R * (0.35 + 0.75 * easeOut(u * 1.4));
      const lift = Math.sin(c01(u * 1.2) * Math.PI) * 18 * (0.6 + 0.4 * H(i, o.seed, 1));
      VF.draw(ctx, 'blob', MUD, o.x + Math.cos(ang) * d, o.y + Math.sin(ang) * d * 0.5 - lift, { scale: 0.45 * (1 - u * 0.4), alpha: a, frame: i });
    }
  }

  function drawStake(ctx, o, P, pass) {
    const k = c01(o.t / o.fall);
    if (pass === 0) {
      if (o.t < o.fall + 0.05) {
        const rr = o.r * (0.25 + 0.75 * k);
        ell(ctx, o.x, o.y, rr, rr * 0.5, '#120a02', 0.25 + 0.4 * k);
        if (k > 0.55 && Math.sin(o.t * 50) > 0) flatRing(ctx, o.x, o.y, o.r, P[4], 0.9, 1, 0.5);
      } else {
        ell(ctx, o.x, o.y, 9, 4, P[1], 0.7 * (o.life - o.t < 0.3 ? stepA((o.life - o.t) / 0.3) : 1));
      }
      return;
    }
    if (o.t < o.fall) {
      const dropH = 230 * (1 - k * k);
      VF.draw(ctx, 'stake', 'ground', o.x, o.y - 17 - dropH, { scale: 1.2, alpha: 0.4 + 0.6 * k });
    } else {
      const left = o.life - o.t, a = left < 0.3 ? stepA(left / 0.3) : 1;
      const burst = c01((o.t - o.fall) / 0.3);
      if (burst < 1) for (let i = 0; i < 6; i++) {
        const ang = i / 6 * TAU + o.seed;
        blk(ctx, o.x + Math.cos(ang) * burst * 20, o.y + Math.sin(ang) * burst * 9 - burst * 5, i & 1 ? P[3] : P[2], 1 - burst, 2);
      }
      VF.draw(ctx, 'stake', 'ground', o.x, o.y - 12, { scale: 1.2, alpha: a });
      // terra amontoada na base
      for (let i = 0; i < 5; i++) blk(ctx, o.x + (i - 2) * 4, o.y - 3 + (i === 2 ? -2 : 0), i & 1 ? P[2] : P[3], a);
    }
  }

  function drawSwing(ctx, o, P) {
    const u = c01(o.t / o.life);
    const half = o.arc / 2, dir = o.rev ? -1 : 1;
    const a = o.ang + dir * (-half + o.arc * easeOut(u * 1.15));
    const R = o.R * 0.82;
    for (let q = 4; q >= 1; q--) {
      const aa = a - dir * q * 0.16;
      VF.draw(ctx, 'bone', 'ground', o.x + Math.cos(aa) * R, o.y - LIFT() * 0.6 + Math.sin(aa) * R, { angle: aa + 1.57, scale: 1.5, alpha: 0.35 - q * 0.06 });
      blk(ctx, o.x + Math.cos(aa) * R * 1.05, o.y - LIFT() * 0.6 + Math.sin(aa) * R * 1.05, P[3], 0.5 - q * 0.1, 2);
    }
    VF.draw(ctx, 'bone', 'ground', o.x + Math.cos(a) * R, o.y - LIFT() * 0.6 + Math.sin(a) * R, { angle: a + 1.57 + u * 2, scale: o.evo ? 2.1 : 1.8, alpha: stepA(1 - u * 0.5) });
  }

  function drawGale(ctx, o, P, pass) {
    const u = o.t / o.life, a = stepA(1 - u);
    if (pass === 0) {
      flatRing(ctx, o.x, o.y, 30 + 190 * easeOut(u), P[3], a, 2, 0.5);
      flatRing(ctx, o.x, o.y, 20 + 140 * easeOut(u), P[2], a * 0.8, 1, 0.5);
      return;
    }
    const n = lowFx() ? 14 : 26;
    for (let i = 0; i < n; i++) {
      const lane = H(i, o.seed, 1);
      const ang = o.t * (3 + lane * 2) + i * 2.4;
      const rad = (20 + 130 * easeOut(u) * (0.35 + lane * 0.65));
      const x = o.x + Math.cos(ang) * rad, y = o.y - LIFT() + Math.sin(ang) * rad * 0.45 - lane * 24;
      const len = 3 + ((lane * 4) | 0);
      for (let q = 0; q < len; q++) blk(ctx, x - Math.sin(ang) * q * PX * 1.2, y + Math.cos(ang) * q * PX * 0.6, q === 0 ? P[4] : q < 2 ? P[3] : P[2], a * (1 - q / len));
    }
  }

  function ownerPos(o) {
    if (o.owner && !o.owner.dead) return { x: o.owner.x, y: o.owner.y };
    return { x: o.x || 0, y: o.y || 0 };
  }
  function drawHalo(ctx, o, P, pass) {
    const p = ownerPos(o);
    const n = o.n, a = o.life - o.t < 0.15 ? 0.5 : 1;
    if (pass === 0) {
      ell(ctx, p.x, p.y, 16 + n * 3, 7 + n * 1.4, MUD[1], 0.45 * a);
      flatRing(ctx, p.x, p.y, 17 + n * 3, MUD[3], 0.7 * a, 1, 0.45);
      return;
    }
    const cnt = 2 + n;
    const now = performance.now() / 1000;
    for (let i = 0; i < cnt; i++) {
      const ang = now * 1.3 + i / cnt * TAU;
      const rx = 17 + n * 2.5;
      const bx = p.x + Math.cos(ang) * rx, by = p.y - 6 + Math.sin(ang) * rx * 0.4 - (Math.sin(ang) > 0 ? 0 : 2);
      VF.draw(ctx, 'blob', MUD, bx, by - 3 * Math.sin(now * 3 + i), { scale: 0.4 + n * 0.04, alpha: a, frame: i });
    }
    if (n > 0) for (let i = 0; i < Math.min(n, 3); i++) {
      const dx = (H(i, o.seed, 3) - 0.5) * 20, ph = (now * 1.4 + i * 0.37) % 1;
      blk(ctx, p.x + dx, p.y - 30 + ph * 26, MUD[3], a * (1 - ph), 1);
    }
  }

  function drawObj(ctx, o, P, pass) {
    const k = o.k;
    if (k === 'terrain') drawTerrain(ctx, o, performance.now() / 1000, 1);
    else if (k === 'pit') drawPit(ctx, o);
    else if (k === 'dring') drawDring(ctx, o, P);
    else if (k === 'cstar') drawCstar(ctx, o, P);
    else if (k === 'collapse') drawCollapse(ctx, o, P);
    else if (k === 'column') drawColumn(ctx, o, P);
    else if (k === 'bone') drawBone(ctx, o, P, pass);
    else if (k === 'hole') drawHole(ctx, o, P);
    else if (k === 'dtrail') drawDTrail(ctx, o, P);
    else if (k === 'blot') drawBlot(ctx, o);
    else if (k === 'warn') drawWarn(ctx, o, P);
    else if (k === 'foot') drawFoot(ctx, o, P);
    else if (k === 'link') drawLink(ctx, o, P);
    else if (k === 'spikes') drawSpikes(ctx, o, P, pass);
    else if (k === 'mburst') drawMBurst(ctx, o, P, pass);
    else if (k === 'stake') drawStake(ctx, o, P, pass);
    else if (k === 'swing') drawSwing(ctx, o, P);
    else if (k === 'gale') drawGale(ctx, o, P, pass);
    else if (k === 'halo') drawHalo(ctx, o, P, pass);
  }

  function anchor(o) {
    if (o.owner) return { x: o.owner.x, y: o.owner.y, m: 80 };
    if (o.x0 != null) return { x: o.x, y: o.y, m: 160 };
    return { x: o.x || 0, y: o.y || 0, m: (o.R || o.r || 40) + 60 };
  }

  function drawPass(ctx, pass) {
    const P = GP();
    for (const o of list) {
      const isG = o.g === 1, both = o.g === 'ga';
      if (pass === 0 ? !(isG || both) : (isG)) continue;
      if (pass === 1 && !both && o.g) continue;
      const al = o.team && G.Settings && G.Settings.skillAlpha ? G.Settings.skillAlpha() : 1;
      if (!(al > 0)) continue;
      const a = anchor(o);
      if (!sees(a.x, a.y, a.m)) continue;
      ctx.save();
      ctx.globalAlpha *= al;
      try { drawObj(ctx, o, P, pass); } catch (e) { /* um VFX não derruba o quadro */ }
      ctx.restore();
    }
  }
  // objetos de ar (g undefined) e a parte aérea dos 'ga'
  function drawAir(ctx) { drawPass(ctx, 1); }
  function drawGround(ctx) { groundDone = true; drawPass(ctx, 0); }

  // ---------------- atualização ----------------
  function ambient(o, dt) {
    const P = GP();
    if (o.k === 'pit' && Math.random() < dt * (o.storm ? 34 : 24) && sees(o.x, o.y, 50)) {
      emit(o, () => {
        const a = Math.random() * TAU, d = o.R * (0.8 + Math.random() * 0.25);
        px(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.6, P[Math.random() < 0.4 ? 4 : 3],
           { vx: -Math.cos(a) * 55 - Math.sin(a) * 40, vy: -Math.sin(a) * 32 + Math.cos(a) * 20 - 14, life: 0.45, drag: 0.96 });
      });
    } else if (o.k === 'terrain' && Math.random() < dt * 5 && sees(o.x, o.y, 40)) {
      const lk = o.look;
      emit(o, () => {
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * o.r * 0.8;
        if (lk === 'mud') px(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.6, MUD[4], { vy: -22, life: 0.35, grav: 120 });
        else if (lk === 'sand') px(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.6, P[4], { vx: -Math.sin(a) * 40, vy: -16, life: 0.4 });
      });
    } else if (o.k === 'shore') {
      const p = ownerPos(o);
      o.acc += dt * (7 + o.bonus * 40);
      while (o.acc >= 1) {
        o.acc -= 1;
        emit(o, () => {
          const lx = p.x + (Math.random() - 0.5) * 40;
          if (o.bonus > 0.12 && Math.random() < 0.3) {
            G.FX.sp('sandleaf', 'ground', lx, p.y - 4, { vy: -34 - Math.random() * 30, vx: (Math.random() - 0.5) * 30, life: 0.9, scale: 0.8, angle: -0.2, fade: true });
          } else {
            px(lx, p.y - 2, P[Math.random() < 0.5 ? 3 : 4], { vy: -26 - Math.random() * 30, vx: (Math.random() - 0.5) * 12, life: 0.7, drag: 0.97, size: Math.random() < 0.4 ? 2 : 1 });
          }
        });
      }
    } else if (o.k === 'halo' && o.n > 0 && Math.random() < dt * (2 + o.n * 1.5)) {
      const p = ownerPos(o);
      emit(o, () => px(p.x + (Math.random() - 0.5) * 22, p.y - 26, MUD[3], { vy: 14, grav: 200, life: 0.5 }));
    } else if (o.k === 'dtrail' && Math.random() < dt * 30) {
      const k = c01(o.t / (o.life * 0.85));
      emit(o, () => px(o.x0 + (o.x1 - o.x0) * k, o.y0 + (o.y1 - o.y0) * k - 6, P[Math.random() < 0.5 ? 2 : 3], { vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 30, grav: 260, life: 0.3 }));
    } else if (o.k === 'swing' && !o.did && o.t >= o.life * 0.55) {
      o.did = true;
      const tx = o.x + Math.cos(o.ang) * o.R * 0.82, ty = o.y + Math.sin(o.ang) * o.R * 0.82;
      emit(o, () => boneSmash(tx, ty, o.ang, 36, { evo: o.evo }));
    }
  }

  function update(dt) {
    groundDone = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.follow && !o.follow.dead) { o.x = o.follow.x; o.y = o.follow.y; }
      if (o.k === 'stake' && !o.did && o.t >= o.fall) {
        o.did = true;
        if (sees(o.x, o.y, 40)) emit(o, () => { for (let q = 0; q < 6; q++) { const a = Math.random() * TAU; px(o.x, o.y - 3, GP()[Math.random() < 0.5 ? 3 : 2], { vx: Math.cos(a) * 60, vy: -40 - Math.random() * 50, grav: 300, life: 0.3 }); } });
      }
      try { ambient(o, dt); } catch (e) { /* idem */ }
      if (o.t >= o.life) list.splice(i, 1);
    }
  }

  function clear() { list = []; }

  // ---------------- projéteis ----------------
  function mudBlobDraw(ctx, p, L, alpha, big) {
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const x = p.x, y = p.y - (L || 0);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tm = (p.t * 14) | 0;
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    for (let i = 1; i <= (big ? 5 : 4); i++) {
      const off = (H(i, tm, 7) - 0.5) * 5;
      blk(ctx, x - ca * i * 5 - sa * off, y - sa * i * 5 + ca * off + i * 0.6, i & 1 ? MUD[2] : MUD[3], 0.9 - i * 0.14, i < 2 && big ? 2 : 1);
    }
    VF.draw(ctx, 'blob', MUD, x, y, { scale: big ? 1.55 : (p.r >= 8 ? 1.15 : 0.95), frame: (p.t * 10) | 0 });
    ctx.restore();
  }
  function drawMudShot(ctx, p, L, alpha) { mudBlobDraw(ctx, p, L, alpha, false); }
  function drawMudBomb(ctx, p, L, alpha) { mudBlobDraw(ctx, p, L, alpha, true); }

  // ---------------- feixe: broca do Taladro ----------------
  function drillBeam(ctx, b, P, now, k) {
    const len = b.len || 0;
    if (len < PX * 2) return;
    const hw = Math.max(PX * 3, (b.width || 22) * 0.55) * (0.8 + 0.2 * (k == null ? 1 : k));
    const seg = PX;
    const spin = now * 38;
    for (let d = 0; d < len; d += seg) {
      const t = d / len;
      const h = hw * (t < 0.12 ? 0.55 + t / 0.12 * 0.45 : Math.max(0.06, 1 - Math.pow((t - 0.12) / 0.88, 1.4)));
      const rows = Math.max(1, Math.ceil(h / PX));
      for (let j = -rows; j <= rows; j++) {
        const v = j / rows, y = j * PX;
        const stripe = Math.sin(d * 0.42 - spin + Math.asin(Math.max(-1, Math.min(1, v))) * 1.6);
        let col = Math.abs(v) > 0.82 ? P[1] : stripe > 0.55 ? P[4] : stripe > -0.1 ? P[3] : P[2];
        if (v < -0.45 && stripe > -0.1) col = P[4];
        ctx.fillStyle = col;
        ctx.fillRect(d, y, seg, PX);
      }
    }
    // ponta cravada e poeira
    ctx.fillStyle = P[4];
    ctx.fillRect(Math.max(0, len - PX * 3), -PX, PX * 3, PX * 2);
    for (let i = 0; i < 6; i++) {
      const s = H(i, (now * 30) | 0, b.seed | 0);
      blk(ctx, len - 2 + s * 14, (H(i, (now * 25) | 0, 2) - 0.5) * hw * 2.4, i & 1 ? P[3] : P[2], 0.9);
    }
    // anéis da broca (sulcos) em movimento
    for (let i = 0; i < 4; i++) {
      const d = ((now * 120 + i * len / 4) % len);
      const t = d / len, h = hw * (1 - Math.pow(Math.max(0, (t - 0.12) / 0.88), 1.4));
      ctx.fillStyle = 'rgba(30,18,6,.55)';
      ctx.fillRect(snap(d), snap(-h), PX, snap(h * 2));
    }
  }

  // ---------------- ligações ----------------
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, { 'mud-shot': drawMudShot, 'mud-bomb': drawMudBomb });
  VF.BEAM_DRAW.drill = drillBeam;

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSlash = fx.slash;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => {
    baseDraw(ctx);
    if (!groundDone) drawPass(ctx, 0);                           // ninguém pintou o chão neste quadro
    drawPass(ctx, 1);
  };
  fx.clear = () => { baseClear(); if (!fx.groundKeep) clear(); };
  fx.slash = (x, y, angle, radius, arc, color, vis) => {
    vis = vis || {};
    if (vis.melee === 'boneclub') { boneSwing(x, y, angle, radius, arc, vis.step, vis.evo); return; }
    return baseSlash(x, y, angle, radius, arc, color, vis);
  };
  fx.groundSwap = l => { const old = list; list = l; return old; };
  fx.drawGround = drawGround;
  Object.assign(fx, {
    terrain, terrainEnd, sandZone, sandPit, sandCollapse, dustRing, rockShards, boneStuck, boneChips, boneSmash,
    spikeBurst, crackLink, quakeStep, quakeShard, digDive, digTrail, digEmerge, mudBomb, mudSplat, stompWarn, stomp,
    stakeRain, drillHit, drillBurst, sandstorm, shoreUp, mudHalo
  });

  Object.assign(VF.MOVE, {
    'mud-shot':        { proj: 'blob', trail: 'dirt', pal: 'ground' },                      // PROJ_DRAW['mud-shot']
    'mud-bomb':        { proj: 'blob', trail: 'dirt', pal: 'ground' },                      // PROJ_DRAW['mud-bomb']
    'bulldoze':        { aura: 'rock', rise: true, pal: 'ground' },                         // FX.dustRing
    'bonemerang':      { proj: 'bone', pal: 'ground' },
    'spikes':          { proj: 'earthspike', pal: 'ground' },                               // mina = púa de terra
    'sand-tomb':       { proj: 'grain', trail: 'dirt', pal: 'ground', pit: true },           // FX.sandPit / drawSandPit
    'magnitude':       { proj: 'rock', trail: 'dirt', pal: 'ground' },                      // FX.quakeStep
    'shore-up':        { buff: 'grain', pal: 'ground' },                                     // FX.shoreUp
    'mud-sport':       { buff: 'grain', pal: 'ground' },                                     // FX.mudHalo
    'dig':             { proj: 'streak', trail: 'dirt', pal: 'ground' },                    // FX.digDive/digTrail/digEmerge
    'sand-field':      { proj: 'grain', pal: 'ground' },                                     // FX.sandZone
    'bone-club':       { melee: 'boneclub', pal: 'ground' },                                // fx.slash
    'stomping-tantrum': { proj: 'rock', pal: 'ground' },                                    // FX.stompWarn/stomp
    'thousand-arrows': { proj: 'stake', pal: 'ground' },                                    // FX.stakeRain
    'drill-run':       { beam: 'drill', proj: 'streak', pal: 'ground' },                     // BEAM_DRAW.drill
    'sandstorm-ground': { buff: 'grain', pal: 'ground' }                                      // FX.sandstorm
  });
})();
