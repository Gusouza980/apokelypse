/* ============ fx.js — partículas, números de daño y efectos (pixel art) ============
 * Todo lo puramente visual vive aquí. Nada de esto afecta al gameplay.
 *
 * Todo se dibuja en la rejilla de píxeles del juego (G.Sprites.PX): las
 * partículas son cuadrados, los anillos son puntos y los golpes y rayos se
 * construyen con bloques y con los sprites de G.VFX, para que los efectos
 * casen con los sprites de Mundo Misterioso.
 */
G.FX = (() => {
  const PX = G.Sprites.PX;
  // Topes según la calidad (Ajustes → Gráficos): bajo, medio, alto.
  const CAP_PARTS = [350, 800, 1400], CAP_SPRITES = [110, 210, 320], CAP_TEXTS = [25, 45, 70], DENS = [0.35, 0.65, 1];
  const q = () => G.Settings.fx;
  let parts = [], sprites = [], texts = [], rings = [], slashes = [], beams = [], arcBolts = [], pulses = [], horns = [], gusts = [], stings = [], ghostFx = [], customs = [];
  let teamFxDepth = 0;

  function teamFxActive() { return teamFxDepth > 0; }
  function pushTeamFx() { teamFxDepth++; }
  function popTeamFx() { if (teamFxDepth > 0) teamFxDepth--; }
  function fa(base, team) { return team ? G.Settings.skillAlpha(base) : base; }

  function clear() { parts = []; sprites = []; texts = []; rings = []; slashes = []; beams = []; arcBolts = []; pulses = []; horns = []; gusts = []; stings = []; ghostFx = []; customs = []; teamFxDepth = 0; }

  /** Só para páginas de preview: troca todas as listas de efeitos pelas de um cartão e devolve as anteriores. */
  function swapState(st) {
    const old = { parts, sprites, texts, rings, slashes, beams, arcBolts, pulses, horns, gusts, stings, ghostFx, customs };
    st = st || {};
    parts = st.parts || []; sprites = st.sprites || []; texts = st.texts || []; rings = st.rings || []; slashes = st.slashes || [];
    beams = st.beams || []; arcBolts = st.arcBolts || []; pulses = st.pulses || []; horns = st.horns || []; gusts = st.gusts || [];
    stings = st.stings || []; ghostFx = st.ghostFx || []; customs = st.customs || [];
    return old;
  }

  const snap = v => Math.round(v / PX) * PX;

  // ---------------- partículas ----------------

  /** Partícula cuadrada. o: { vx, vy, life, size (en píxeles de arte), grav, drag } */
  function px(x, y, color, o = {}) {
    if (parts.length >= CAP_PARTS[q()]) return;
    parts.push({ x, y, vx: o.vx || 0, vy: o.vy || 0, t: 0, life: o.life || 0.4, color,
                 s: (o.size || 1) * PX, grav: o.grav || 0, drag: o.drag == null ? 0.9 : o.drag,
                 team: !!(o.team || teamFxActive()) });
  }

  function burst(x, y, color, n = 8, power = 110) {
    n = Math.max(1, Math.round(n * DENS[q()]));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, s = G.U.rand(power * 0.35, power);
      px(x, y, color, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: G.U.rand(0.22, 0.5), size: Math.random() < 0.35 ? 2 : 1 });
    }
  }

  function spark(x, y, color, dirX, dirY, n = 4) {
    n = Math.max(1, Math.round(n * DENS[q()]));
    const base = Math.atan2(dirY, dirX);
    for (let i = 0; i < n; i++) {
      const a = base + G.U.rand(-0.9, 0.9), s = G.U.rand(60, 170);
      px(x, y, color, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: G.U.rand(0.14, 0.32) });
    }
  }

  /** Sprite de efecto suelto. o: { vx, vy, life, scale, angle, spin, grav, frameRate, fade } */
  function sp(shape, pal, x, y, o = {}) {
    if (sprites.length >= CAP_SPRITES[q()]) return;
    sprites.push({ shape, pal, x, y, vx: o.vx || 0, vy: o.vy || 0, t: 0, life: o.life || 0.4,
                   scale: o.scale || 1, angle: o.angle || 0, spin: o.spin || 0, grav: o.grav || 0,
                   fr: o.frameRate || 10, fade: o.fade !== false, team: !!(o.team || teamFxActive()) });
  }

  /** Centelleo de shiny (cruz de píxeles que nace y se apaga). */
  function twinkle(x, y) {
    if (sprites.length >= CAP_SPRITES[q()]) return;
    sprites.push({ twinkle: true, x, y, vx: 0, vy: -8, t: 0, life: G.U.rand(0.45, 0.7) });
  }

  /** Partículas de estela de los proyectiles, según el material. */
  function trail(kind, pal, x, y, vx, vy, team = false) {
    if (Math.random() > DENS[q()]) return;          // en calidad baja, menos estela
    const tm = team || teamFxActive();
    if (tm && G.Settings.skillAlpha() <= 0) return;
    const P = G.VFX.colors(pal);
    const back = Math.atan2(-vy, -vx);
    const j = () => G.U.rand(-3, 3);
    const tag = { team: tm };
    switch (kind) {
      case 'ember':   px(x + j(), y + j(), P[Math.random() < 0.5 ? 3 : 2], Object.assign({ vx: Math.cos(back) * 30, vy: -40, life: 0.35 }, tag)); break;
      case 'drip':    px(x + j(), y + j(), P[3], Object.assign({ vx: Math.cos(back) * 20, vy: 10, grav: 260, life: 0.35 }, tag)); break;
      case 'spark':   px(x + j() * 2, y + j() * 2, Math.random() < 0.5 ? P[4] : P[3], Object.assign({ vx: G.U.rand(-60, 60), vy: G.U.rand(-60, 60), life: 0.16 }, tag)); break;
      case 'bubbles': px(x + j(), y + j(), P[3], Object.assign({ vy: -35, life: 0.45, size: Math.random() < 0.3 ? 2 : 1 }, tag)); break;
      case 'dirt':    px(x + j(), y + j(), P[Math.random() < 0.5 ? 2 : 1], Object.assign({ vx: Math.cos(back) * 25, vy: -20, grav: 300, life: 0.35 }, tag)); break;
      case 'wisp':    px(x + j() * 2, y + j() * 2, P[Math.random() < 0.5 ? 1 : 2], Object.assign({ vy: -30, life: 0.5, size: 2 }, tag)); break;
    }
  }

  function dmgText(x, y, value, color = '#ffffff', big = false) {
    // Con cientos de golpes por segundo no se leen igual: tope de 70 (los
    // grandes, como "¡Muy eficaz!" o los de jefe, siempre entran).
    // Ajustes → "Números de daño": los números se ocultan; los avisos de texto no.
    if ((typeof value === 'number' || /^-\d/.test(value)) && !G.Settings.get('dmgNumbers')) return;
    if (texts.length >= CAP_TEXTS[q()]) { if (!big) return; texts.shift(); }
    texts.push({ x: x + G.U.rand(-6, 6), y, vy: -46, t: 0, life: big ? 0.95 : 0.62, s: value, color, big });
  }

  /**
   * Efecto a medida (p. ej. el vuelo del regalo del Amigo secreto): o = { life, step(o, dt, u), draw(ctx, o, u), end(o) }.
   * u = t/life en [0,1]. step corre en update (aquí se sueltan partículas); end, una vez al acabar.
   * Sin efectos a medida vivos no cuesta nada (lista vacía).
   */
  function custom(o) {
    if (!o || customs.length >= 24) return;
    o.t = 0; o.life = o.life || 0.5;
    customs.push(o);
  }

  /** Anillo de onda (puntos de píxel). */
  function ring(x, y, r0, r1, color, life = 0.3, width = 3) {
    if (rings.length >= 28) rings.shift();
    rings.push({ x, y, r0, r1, color, life, t: 0, width, team: teamFxActive() });
  }

  /** Golpe cuerpo a cuerpo. fx: { pal, melee } (ver G.VFX.forMove). */
  function slash(x, y, angle, radius, arc, color, fx = {}) {
    const pal = fx.pal || 'normal';
    if (fx.melee === 'tongue') { lick(x, y, angle, radius, arc); return; }
    if (fx.melee === 'mandible') { mandibles(x, y, angle, radius); return; }
    // Hada (vfx-fairy.js): nuvem de briga (Carantoña) e soco rosa (Choque Anímico), sem o corte genérico
    if (fx.melee === 'brawl' && G.FX.brawl) { G.FX.brawl(x, y, angle, radius, color, fx, 0, 1); return; }
    // Veneno (vfx-poison.js): corte em X (Veneno X); cada golpe do `rapid` é uma lâmina e a segunda fecha o X
    if (fx.melee === 'poisonx' && G.FX.poisonX) { G.FX.poisonX(x, y, angle, radius, color, fx); return; }
    // Fogo (vfx-fire.js): soco de fogo (Puño Fuego), sem o corte genérico
    if (fx.melee === 'firepunch' && G.FX.firePunch) { G.FX.firePunch(x, y, angle, radius, color, fx); return; }
    if (fx.melee === 'spirit' && G.FX.spiritHit) { G.FX.spiritHit(x + Math.cos(angle) * radius * 0.7, y + Math.sin(angle) * radius * 0.7, angle); return; }
    slashes.push({ x, y, angle, radius, arc, pal, t: 0, life: 0.22, team: teamFxActive() });
    const mx = x + Math.cos(angle) * radius * 0.7, my = y + Math.sin(angle) * radius * 0.7;
    switch (fx.melee) {
      case 'impact': sp('impact', pal, mx, my, { life: 0.2, scale: 1.5, frameRate: 12, fade: false }); break;
      case 'jaws':   sp('jaws', pal, mx, my, { life: 0.24, scale: 1.5, frameRate: 9, fade: false }); break;
      case 'claw':   sp('claw', pal, mx, my, { life: 0.2, scale: 1.5, angle: angle - Math.PI / 4 }); break;
      case 'vine':
        for (let i = 0; i < 4; i++) {
          const a = angle + G.U.rand(-arc / 2, arc / 2), r = radius * G.U.rand(0.5, 1);
          sp('leaf', pal, x + Math.cos(a) * r, y + Math.sin(a) * r,
             { vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 + 20, life: 0.45, spin: G.U.rand(-8, 8), grav: 60 });
        }
        break;
      case 'feather':                                  // penas de verdade (vfx-flying.js), brancas ou azuis (Pájaro Osado)
        for (let i = 0; i < 4; i++) {
          const a = angle + G.U.rand(-arc / 2, arc / 2), r = radius * G.U.rand(0.5, 1);
          sp('feather', pal, x + Math.cos(a) * r, y + Math.sin(a) * r,
             { vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 + 20, life: 0.5, spin: G.U.rand(-8, 8), grav: 60, scale: 1.1 });
        }
        break;
      case 'vcut':                                     // corte em V do Golpe Aéreo
        if (G.FX.crossCut) G.FX.crossCut(mx, my, 24, 'v');
        break;
      default:
        if (fx.melee && G.VFX.SHAPES[fx.melee]) {
          const o = { life: 0.22, scale: 1.5, frameRate: 10, fade: false };
          if (G.VFX.isDir(fx.melee)) o.angle = angle;
          sp(fx.melee, pal, mx, my, o);
        }
    }
  }

  // ---- Fantasma: efeitos com desenho próprio (G.VFX.drawLick etc.) ----
  function pushGhost(o) {
    if (ghostFx.length >= 40) ghostFx.shift();
    o.t = 0; o.delay = o.delay || 0; o.team = teamFxActive(); o.seed = o.seed || ((Math.random() * 999) | 0);
    o.life += o.delay;
    ghostFx.push(o);
  }
  /** Língua que chicoteia em arco (Lengüetazo). */
  function lick(x, y, angle, reach, arc) { pushGhost({ k: 'lick', x, y, angle, reach, arc: Math.min(arc || 2.2, 3), life: 0.34 }); }
  /** Mandíbulas de formiga que se fecham de lado (Picadura). */
  function mandibles(x, y, angle, reach) { pushGhost({ k: 'mandible', x, y, angle, reach, life: 0.3 }); }
  /** Ondas de som do Zumbido; `track` mantém o anel preso ao Pokémon. */
  function buzz(x, y, r, track) { pushGhost({ k: 'buzz', x, y, r, life: 0.46, track }); }
  /** Chama fantasma sob um alvo (Infortunio); delay = quando acende. */
  function hexFlame(x, y, r, delay) { pushGhost({ k: 'hex', x, y, r: r || 12, delay: delay || 0, life: 0.95 }); }
  /** Fogo rasteiro que corre de um ponto ao outro no chão. */
  function hexSpread(x0, y0, x1, y1, delay) { pushGhost({ k: 'spread', x0, y0, x1, y1, delay: delay || 0, life: 0.55 }); }
  /** A sombra sobe sob o inimigo (Sombra Vil). */
  function shadowRise(x, y, r) { pushGhost({ k: 'rise', x, y, r: r || 12, life: 0.62 }); }

  /** Osso que se parte e lança lascas em cone (Hueso Sombra evoluído). */
  function boneShatter(x, y, angle, range) { pushGhost({ k: 'bone', x, y, angle, range: range || 110, life: 0.7 }); }
  /** O Ladrão Espectral salta do chão (R = raio da área). */
  function thiefBurst(x, y, R, stack, delay) { pushGhost({ k: 'thief', x, y, r: R, stack: stack | 0, delay: delay || 0, life: 0.62 }); }
  /** Explosão ao fim do Vento Aciago. */
  function vortexBlast(x, y, R, n) { pushGhost({ k: 'vblast', x, y, r: R, n: n | 0, life: 0.7 }); }

  /** Cornada (Megacuerno). */
  function horn(x, y, angle, len) {
    horns.push({ x, y, angle, len, t: 0, life: 0.32, team: teamFxActive() });
  }
  /** Cono de Viento Plata. */
  function gust(x, y, angle, radius, arc) {
    gusts.push({ x, y, angle, radius, arc, t: 0, life: 0.42, team: teamFxActive() });
  }
  /** Punta de Doble Aguijón. */
  function sting(x, y, angle) {
    stings.push({ x, y, angle, t: 0, life: 0.16, team: teamFxActive() });
  }

  /** Raio novo (galhos e núcleo branco) entre dois pontos. */
  function arcBolt(x0, y0, x1, y1, o = {}) {
    if (arcBolts.length >= 24) arcBolts.shift();
    arcBolts.push({
      x0, y0, x1, y1, seed: o.seed | 0, spread: o.spread == null ? 0.72 : o.spread,
      t: 0, life: o.life != null ? o.life : 0.28, pal: o.pal || 'electric', team: teamFxActive(),
      track: o.track || null
    });
  }

  /** Pulso de raios em 360° (Chispazo). */
  function lightningPulse(x, y, maxR, pal, o = {}) {
    if (pulses.length >= 8) pulses.shift();
    pulses.push({
      x, y, maxR, pal: pal || 'electric', t: 0, life: 0.48, team: teamFxActive(),
      track: o.track || null
    });
  }

  /** Rayo recto. fx: { pal, beam } — beam = forma que viaja por él o 'lightning'. */
  function beam(x, y, angle, len, width, color, fx = {}) {
    if (beams.length >= 8) beams.shift();
    beams.push({
      x, y, angle, len, width,
      pal: fx.pal || 'normal', shape: fx.beam || null,
      t: fx.age || 0, life: fx.life != null ? fx.life : 0.2,
      shapeScale: fx.shapeScale != null ? fx.shapeScale : 1.5,
      sustain: !!fx.sustain,
      startPad: fx.startPad || 0,
      shapeSingle: !!fx.shapeSingle,
      heat: fx.heat != null ? fx.heat : null,           // Lanzallamas: calor 0..1 (número ou função) clareia o jato
      blue: !!fx.blue,                                  // Lanzallamas evoluído: núcleo azul
      beamBody: fx.beamBody !== false,
      track: fx.track || null,
      focus: fx.focus || 0,                             // Psicorrayo: acúmulos de Confusión do alvo-foco (vfx-psychic.js, olho na ponta)
      seed: Math.random() * 100, team: teamFxActive()
    });
    if (!fx.noImpact) {
      sp('impact', fx.pal || 'normal', x + Math.cos(angle) * 10, y + Math.sin(angle) * 10, { life: 0.12, scale: 1 });
      sp('impact', fx.pal || 'normal', x + Math.cos(angle) * len, y + Math.sin(angle) * len, { life: 0.18, scale: 1.5 });
    }
  }

  // ---------------- actualización ----------------

  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = Math.pow(p.drag, dt * 60);
      p.vx *= k; p.vy *= k;
    }
    for (let i = sprites.length - 1; i >= 0; i--) {
      const s = sprites[i];
      s.t += dt;
      if (s.t >= s.life) { sprites.splice(i, 1); continue; }
      s.vy += (s.grav || 0) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.spin) s.angle += s.spin * dt;
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.t += dt;
      if (t.t >= t.life) { texts.splice(i, 1); continue; }
      t.y += t.vy * dt; t.vy *= 0.94;
    }
    for (let i = customs.length - 1; i >= 0; i--) {
      const c = customs[i];
      c.t += dt;
      const u = Math.min(1, c.t / c.life);
      if (c.step) c.step(c, dt, u);
      if (c.t >= c.life) { customs.splice(i, 1); if (c.end) c.end(c); }
    }
    for (const arr of [rings, slashes, beams, arcBolts, pulses, horns, gusts, stings, ghostFx]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const b = arr[i];
        if (b.track) {
          const u = b.track();
          if (u) {
            if ('x0' in u) {
              b.x0 = u.x0; b.y0 = u.y0; b.x1 = u.x1; b.y1 = u.y1;
            } else if ('maxR' in b && u.x != null) {
              b.x = u.x; b.y = u.y;
              if (u.maxR != null) b.maxR = u.maxR;
            } else if (u.x != null) {
              b.x = u.x; b.y = u.y; b.angle = u.angle; b.len = u.len; b.width = u.width;
              if (u.shapeScale != null) b.shapeScale = u.shapeScale;
              if (u.heat != null) b.heat = u.heat;
            }
          }
        }
        b.t += dt;
        if (b.t >= b.life) arr.splice(i, 1);
      }
    }
  }

  // ---------------- dibujo ----------------

  // La transparencia va a escalones (1 · ,66 · ,33) para que no parezca vectorial.
  const step = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;

  /** Mitad visual del chorro Lanzallamas (hitbox width ya incluye área/nivel). */
  function flameVisHalf(hitWidth) {
    const BASE_W = 22;
    const BASE_HALF = 42;
    const CAP_HALF = 96;
    const thickMul = Math.max(0.35, (hitWidth || BASE_W) / BASE_W);
    return Math.min(CAP_HALF, Math.max(PX * 4, BASE_HALF * Math.sqrt(thickMul)));
  }

  // Lanzallamas: no escala el bitmap; píxeles fijos, cono según len y grosor visual.
  // La textura (lenguas de ruido) fluye hacia afuera con el tiempo: se ve fuego corriendo, no una forma estática.
  function drawFlameCone(ctx, b, P, now) {
    const pad = b.startPad || 0;
    const len = b.len;
    if (len <= pad) return;
    const halfMax = flameVisHalf(b.width);
    const stride = q() === 0 ? PX * 2 : PX;
    const seed = b.seed | 0;
    const flow = now * PX * 30;                                     // velocidad con que corre la textura
    const tm = (now * 14) | 0;
    const span = len - pad;
    const hv = typeof b.heat === 'function' ? b.heat() : b.heat;
    const heat = hv > 0 ? (hv > 1 ? 1 : hv) : 0, blue = !!b.blue;      // calor: o miolo branco cresce; blue: núcleo azul

    if (q() > 0) {                                                   // halo de calor
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= 0.55;
      ctx.translate(pad + span * 0.5, 0);
      ctx.scale(span * 0.62, halfMax * 1.25);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(255,170,70,0.38)');
      g.addColorStop(0.6, 'rgba(255,80,20,0.14)');
      g.addColorStop(1, 'rgba(120,20,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

    for (let x = pad; x <= len; x += stride) {
      const t = (x - pad) / span;
      const half = t < 0.84
        ? halfMax * (0.16 + 0.84 * Math.pow(t / 0.84, 0.72))
        : halfMax * (1 - ((t - 0.84) / 0.16) * 0.62);
      const wave = Math.sin(x * 0.07 - now * 13) * (PX + t * halfMax * 0.14)
                 + Math.sin(x * 0.031 + now * 5.2) * t * halfMax * 0.12;
      const gx = Math.floor((x - flow) / (PX * 2));
      const yLim = half * 1.45 + PX * 2;
      for (let y = -yLim; y <= yLim; y += stride) {
        const gy = Math.floor(y / (PX * 2));
        const n1 = G.U.hash(gx, gy, seed + 1);                        // lenguas grandes
        const n2 = G.U.hash(Math.floor((x - flow * 1.6) / PX), Math.floor(y / PX), seed + 5);   // grano fino
        const edge = Math.max(PX, half * (0.78 + (n1 - 0.25) * (0.35 + t * 0.9)));
        const d = Math.abs(y - wave);
        const core = d / edge;
        if (core > 1.14) continue;
        const sx = snap(x), sy = snap(y);
        if (core > 1) {                                               // contorno oscuro intermitente
          if (n2 < 0.55) { ctx.fillStyle = P[0]; ctx.fillRect(sx, sy, stride, stride); }
          continue;
        }
        if (t > 0.74 && core > 0.55 && n2 < 0.12 + (t - 0.74) * 1.6) continue;   // punta deshilachada
        const ct = core + (n2 - 0.5) * 0.2 + t * 0.22 - (1 - t) * 0.08;
        if (blue && ct < 0.34 && t < 0.85) ctx.fillStyle = ct < 0.1 ? '#f4fdff' : ct < 0.22 ? '#8fdcff' : '#3a9cff';
        else if (ct < 0.3 + 0.3 * heat && t < 0.62 + 0.3 * heat) ctx.fillStyle = P[4];
        else if (ct < 0.52 + 0.14 * heat) ctx.fillStyle = P[3];
        else if (ct < 0.82) ctx.fillStyle = P[2];
        else ctx.fillStyle = P[1];
        ctx.fillRect(sx, sy, stride, stride);
      }
    }

    // Brasas y chispas que escapan del chorro
    const nSp = q() === 0 ? 5 : 11;
    for (let i = 0; i < nSp; i++) {
      const k = (G.U.hash(i, seed, 9) + now * (0.7 + G.U.hash(i, seed, 2) * 0.6)) % 1;
      const x = pad + span * (0.25 + k * 0.85);
      const side = (G.U.hash(i, seed, 4) - 0.5) * 2;
      const y = side * halfMax * (0.25 + k * 0.9) - k * k * PX * 7;
      ctx.fillStyle = k < 0.45 ? P[4] : k < 0.75 ? P[3] : P[2];
      ctx.globalAlpha *= 1;
      ctx.fillRect(snap(x), snap(y), PX, PX);
      if (i % 3 === 0 && k < 0.6) ctx.fillRect(snap(x) - PX, snap(y), PX, PX);
    }
    // Lenguas sueltas más allá de la punta
    for (let j = 0; j < 3; j++) {
      const lx = snap(len - stride * (j + 1) + ((tm + j) % 3) * PX);
      const ly = snap(Math.sin(lx * 0.07 - now * 13) * halfMax * 0.12 + (j - 1) * halfMax * 0.28);
      ctx.fillStyle = j === 1 ? P[3] : P[2];
      ctx.fillRect(lx, ly, PX * 2, PX);
    }
  }

  function drawBeam(ctx, b) {
    if (b.team && G.Settings.skillAlpha() <= 0) return;
    const k = b.sustain
      ? (b.t >= b.life - 0.07 ? Math.max(0, (b.life - b.t) / 0.07) : 1)
      : (1 - b.t / b.life);
    const P = G.VFX.colors(b.pal);
    const a = Math.round(b.angle / (Math.PI / 16)) * (Math.PI / 16);
    ctx.save();
    ctx.translate(snap(b.x), snap(b.y));
    ctx.rotate(a);
    ctx.globalAlpha = fa(step(k), b.team);
    const seg = PX * 2, now = performance.now() / 1000;

    if (b.shape === 'lightning') {
      // Zigzag que se redibuja cada fotograma.
      let py = 0;
      for (let d = 0; d < b.len; d += seg) {
        const ny = d + seg >= b.len ? 0 : snap((G.U.hash(d | 0, (now * 30) | 0, b.seed | 0) - 0.5) * b.width);
        const lo = Math.min(py, ny), hi = Math.max(py, ny);
        ctx.fillStyle = P[3]; ctx.fillRect(d - PX, lo - PX * 2, seg + PX * 2, hi - lo + PX * 4);
        ctx.fillStyle = P[4]; ctx.fillRect(d, lo - PX, seg, hi - lo + PX * 2);
        py = ny;
      }
    } else if (b.shape && G.VFX.BEAM_DRAW && G.VFX.BEAM_DRAW[b.shape]) {
      G.VFX.BEAM_DRAW[b.shape](ctx, b, P, now, k);        // formas con desenho próprio (Hidrobomba, Rayo Burbuja)
    } else {
      const pad = b.startPad || 0;
      if (b.beamBody !== false) {
        // Cuerpo del rayo a bloques, con el borde vibrando.
        for (let d = pad; d < b.len; d += seg) {
          const wob = 0.7 + 0.3 * Math.sin(d * 0.18 + now * 30 + b.seed);
          const hw = Math.max(PX, snap(b.width / 2 * wob * (0.6 + 0.4 * k)));
          ctx.fillStyle = P[1]; ctx.fillRect(d, -hw - PX, seg, hw * 2 + PX * 2);
          ctx.fillStyle = P[2]; ctx.fillRect(d, -hw, seg, hw * 2);
          ctx.fillStyle = P[3]; ctx.fillRect(d, -snap(hw * 0.55), seg, snap(hw * 0.55) * 2);
          ctx.fillStyle = P[4]; ctx.fillRect(d, -PX, seg, PX * 2);
        }
      }
      // Sprites en el rayo: por defecto varios; jet = un solo sprite en la boca.
      if (b.shape) {
        const sc = b.shapeScale || 1.5;
        if (b.shapeSingle) {
          if (b.shape === 'flamejet') drawFlameCone(ctx, b, P, now);
          else {
            const cx = pad + Math.max(0, b.len - pad) * 0.38;
            G.VFX.draw(ctx, b.shape, b.pal, cx, 0, {
              angle: 0.0001, scale: sc, frame: (now * 12) | 0, alpha: fa(1, b.team)
            });
          }
        } else {
          const gap = Math.max(14, 26 / (sc / 1.5));
          const off = pad + (now * 420) % gap;
          for (let d = off; d < b.len - 6; d += gap) {
            const yo = Math.sin(d * 0.3 + b.seed) * b.width * 0.18;
            G.VFX.draw(ctx, b.shape, b.pal, d, yo, {
              angle: 0.0001, scale: sc, frame: (d / gap + now * 12) | 0, alpha: fa(1, b.team)
            });
          }
        }
      }
    }
    ctx.restore();
  }

  function drawSlash(ctx, s) {
    if (s.team && G.Settings.skillAlpha() <= 0) return;
    const k = 1 - s.t / s.life;
    const P = G.VFX.colors(s.pal);
    const half = Math.min(s.arc, 6.2832) / 2;
    const r = s.radius * (0.72 + 0.28 * (1 - k));
    const n = Math.max(8, Math.ceil(r * half * 2 / PX));
    ctx.globalAlpha = fa(step(k), s.team);
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = s.angle - half + u * half * 2;
      const thick = Math.round(Math.sin(Math.PI * u) * 3 * k);      // grosor en píxeles de arte
      for (let j = -1; j <= thick; j++) {
        const rr = r - j * PX;
        ctx.fillStyle = j < 0 ? P[1] : j === thick ? P[4] : j > thick / 2 ? P[3] : P[2];
        ctx.fillRect(snap(s.x + Math.cos(a) * rr), snap(s.y + Math.sin(a) * rr), PX, PX);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRing(ctx, r) {
    if (r.team && G.Settings.skillAlpha() <= 0) return;
    const k = r.t / r.life;
    const rad = G.U.lerp(r.r0, r.r1, k);
    const n = Math.max(10, Math.ceil(rad * 6.2832 / (PX * 2)));
    const size = r.width >= 4 ? PX * 2 : PX;
    ctx.globalAlpha = fa(step(1 - k), r.team);
    ctx.fillStyle = r.color;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832;
      ctx.fillRect(snap(r.x + Math.cos(a) * rad), snap(r.y + Math.sin(a) * rad * 0.9), size, size);
    }
    ctx.globalAlpha = 1;
  }

  function draw(ctx) {
    const PF = G.Perf && G.Perf.on();
    const tPre = PF ? performance.now() : 0;
    const now = performance.now() / 1000;
    const frame = Math.floor(now * 18);
    for (const b of arcBolts) {
      if (b.team && G.Settings.skillAlpha() <= 0) continue;
      const k = 1 - b.t / b.life;
      G.VFX.drawArcBolt(ctx, b.x0, b.y0, b.x1, b.y1, b.seed, frame, b.spread,
        fa(k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33, b.team), b.pal);
    }
    for (const p of pulses) {
      if (p.team && G.Settings.skillAlpha() <= 0) continue;
      G.VFX.drawLightningPulse(ctx, p.x, p.y, p.t / p.life, p.maxR, fa(1, p.team), p.pal);
    }
    for (const b of beams) drawBeam(ctx, b);
    for (const s of slashes) drawSlash(ctx, s);
    for (const h of horns) {
      if (h.team && G.Settings.skillAlpha() <= 0) continue;
      ctx.save();
      ctx.globalAlpha = fa(step(1 - h.t / h.life), h.team);
      G.VFX.drawHorn(ctx, h.x, h.y, h.angle, h.len, h.t / h.life);
      ctx.restore();
    }
    for (const g of gusts) {
      if (g.team && G.Settings.skillAlpha() <= 0) continue;
      ctx.save();
      { const gu = g.t / g.life; ctx.globalAlpha = fa(step(gu < 0.55 ? 1 : (1 - gu) / 0.45), g.team); }
      G.VFX.drawGust(ctx, g.x, g.y, g.angle, g.radius, g.arc, g.t, g.t / g.life);
      ctx.restore();
    }
    for (const s of stings) {
      if (s.team && G.Settings.skillAlpha() <= 0) continue;
      ctx.save();
      ctx.globalAlpha = fa(step(1 - s.t / s.life), s.team);
      G.VFX.drawSting(ctx, s.x, s.y, s.angle);
      ctx.restore();
    }
    for (const g of ghostFx) {
      if (g.team && G.Settings.skillAlpha() <= 0) continue;
      const u = (g.t - g.delay) / (g.life - g.delay);
      if (u < 0) continue;
      const al = fa(1, g.team);
      if (g.k === 'lick') continue;                      // a língua se desenha por último, na frente de tudo
      if (g.k === 'hex') G.VFX.drawHexFlame(ctx, g.x, g.y, g.r, u, g.seed, al);
      else if (g.k === 'spread') G.VFX.drawHexSpread(ctx, g.x0, g.y0, g.x1, g.y1, u, al);
      else if (g.k === 'rise') G.VFX.drawShadowRise(ctx, g.x, g.y, g.r, u, al);
      else if (g.k === 'bone') G.VFX.drawBoneShatter(ctx, g.x, g.y, g.angle, u, g.range, al, g.seed);
      else if (g.k === 'thief') G.VFX.drawThiefBurst(ctx, g.x, g.y, g.r, u, al, g.seed, g.stack);
      else if (g.k === 'vblast') G.VFX.drawVortexBlast(ctx, g.x, g.y, g.r, u, al, g.n, g.seed);
      else if (g.k === 'mandible') G.VFX.drawMandibles(ctx, g.x, g.y, g.angle, g.reach, u, al);
      else if (g.k === 'buzz') G.VFX.drawBuzz(ctx, g.x, g.y, g.r, u, g.t, al);
    }
    for (const r of rings) drawRing(ctx, r);

    let tP = PF ? performance.now() : 0;
    if (PF) {
      G.Perf.add('fxPre', tP - tPre);
      G.Perf.count('fxObj', arcBolts.length + pulses.length + beams.length + slashes.length + horns.length + gusts.length + stings.length + ghostFx.length + rings.length);
    }
    for (const p of parts) {
      if (p.team && G.Settings.skillAlpha() <= 0) continue;
      ctx.globalAlpha = fa(step(1 - p.t / p.life), p.team);
      ctx.fillStyle = p.color;
      ctx.fillRect(snap(p.x), snap(p.y), p.s, p.s);
    }
    ctx.globalAlpha = 1;
    if (PF) { const n = performance.now(); G.Perf.add('fxPart', n - tP); G.Perf.count('parts', parts.length); tP = n; }

    for (const s of sprites) {
      const k = 1 - s.t / s.life;
      if (s.team && G.Settings.skillAlpha() <= 0) continue;
      if (s.twinkle) { G.Icons.twinkle(ctx, s.x, s.y, s.t / s.life, PX); continue; }
      const baseA = s.fade ? step(k) : 1;
      G.VFX.draw(ctx, s.shape, s.pal, s.x, s.y, {
        angle: s.angle, scale: s.scale, alpha: fa(baseA, s.team),
        frame: Math.floor(s.t * s.fr)
      });
    }

    for (const c of customs) if (c.draw) c.draw(ctx, c, Math.min(1, c.t / c.life));

    for (const g of ghostFx) {
      if (g.k !== 'lick' || (g.team && G.Settings.skillAlpha() <= 0)) continue;
      const u = (g.t - g.delay) / (g.life - g.delay);
      if (u >= 0) G.VFX.drawLick(ctx, g.x, g.y, g.angle, u, g.reach, fa(1, g.team), g.arc);
    }

    if (PF) { const n = performance.now(); G.Perf.add('fxSpr', n - tP); G.Perf.count('sprs', sprites.length); tP = n; }

    // Números de daño. Estado de texto fijado una vez (un solo save/restore), la fuente sólo cambia
    // entre normal y grande.
    if (texts.length) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,.75)';
      let big = null;
      for (const t of texts) {
        const k = 1 - t.t / t.life;
        ctx.globalAlpha = Math.min(1, k * 2.2);
        const b = !!t.big;
        if (b !== big) { big = b; ctx.font = G.font(700, b ? 20 : 13); }
        ctx.strokeText(t.s, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.s, t.x, t.y);
      }
      ctx.restore();
    }
    if (PF) { G.Perf.add('fxTxt', performance.now() - tP); G.Perf.count('texts', texts.length); }
  }

  return { clear, swapState, px, burst, spark, sp, twinkle, trail, dmgText, ring, slash, lick, mandibles, buzz, hexFlame, hexSpread, shadowRise, boneShatter, thiefBurst, vortexBlast, horn, gust, sting, beam, arcBolt, lightningPulse, custom, update, draw,
           pushTeamFx, popTeamFx, teamFxActive,
           get count() { return parts.length + sprites.length + texts.length; } };
})();
