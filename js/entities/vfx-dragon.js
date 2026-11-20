/* ============ vfx-dragon.js — visual dos ataques de Dragão ============
 * Carregar DEPOIS de vfx.js, fx.js e dos outros vfx-*.js (depois de vfx-normal.js). Pixel art em blocos de PX.
 * Ficha: docs/ataques/dragao-fichas.md (alternativa A em todas). SEMPRE usa a paleta que o golpe traz
 * (`vis.pal`: nome de tipo ou array de 5 cores, para as skins Éter), nunca a `dragon` fixa. Todo FX abaixo
 * aceita `pal` (omitido = 'dragon').
 *
 * Formas (G.VFX.SHAPES):
 *   scale       escama losangular com reflexo, gira (Ráfaga Escamas, partículas de Garra, Danza, Clamor, Muda)
 *   dbreath     baforada: nuvem de chama arredondada, 3 quadros que incham e se desfazem (Dragoaliento)
 *   dracocomet  cometa inclinado com cauda, 2 quadros (o campo `meteor` do Cometa Draco desenha esta forma por padrão)
 *
 *   BEAM_DRAW.dragonflame        duas fitas de chama trançadas + escamas correndo (Furia Dragón)
 *   PROJ_DRAW['dragon-pulse']    cabeça de dragão de energia + corpo de 3 segmentos que serpenteia (Pulso Dragón)
 *                                p.r escala o desenho (evo ×1,3); p.hopAt = p.t do último salto (anel + boca aberta 0,3 s)
 *
 * Contrato para o gameplay (chamar; o visual não lê o catálogo). Coordenadas de mundo; `pal` = vis.pal:
 *   FX.dragonFork(x0,y0,x1,y1,pal)           ramo de chama curvo da linha do raio até um ferido (evo da Furia)
 *   FX.dragonClaw(x,y,ang,R,pal,opt)         três riscos paralelos curvos. opt.crit = brancos + escamas
 *                                            slash com vis.melee 'dragonclaw' cai aqui (vis.crit)
 *   FX.rampage(owner,n,dur,pal)              fúria do Enfado: contorno vermelho-violeta tremendo + riscos em volta, mais
 *                                            fortes a cada golpe n (1..8). n omitido = conta sozinho. Renovar a cada golpe
 *   FX.dizzy(owner,dur,pal)                  3 estrelas girando na cabeça (cansaço). dur padrão 1 s
 *   FX.dragonRoar(x,y,R,pal,opt)             rugido: onda 360° com presas e escamas (fim do Enfado evo; opt.small = salto do pulso)
 *   FX.dracoComet(x,y,R,fall,pal,opt)        cometa + sombra + clarão/cratera/poeira. opt.impactOnly = só o impacto
 *                                            (use quando o campo `meteor` já desenha a queda com a forma `dracocomet`)
 *   FX.dracoShard(x0,y0,x1,y1,pal,opt)       fragmento (cometa pequeno) até um ferido; opt.blast = raio da explosão da evo
 *   FX.dragonTail(x,y,ang,R,pal,opt)         cauda escamada varrendo o arco; opt.arc, opt.step (>0 = a volta da evo, sentido inverso)
 *                                            slash com vis.melee 'dragontail' cai aqui (vis.step)
 *   FX.dragonPush(x,y,ang)                   2 riscos de velocidade num inimigo empurrado
 *   FX.shed(owner,n,pal)                     2-3 escamas caem do sprite (a Muda)
 *   FX.spaceRift(ax,ay,bx,by,dur,pal,opt)    fenda de (a) a (b): abre, treme puxando, fecha com um corte branco. Chamar 2x para o X
 *   FX.frenzy(owner,n,pal,dur)               olhos e contorno pulsando por acúmulo n (0..5). Renovar enquanto vive
 *   FX.dragonEmber(x,y,dur,pal)              brasa dracônica flutuante (cortina do Dragoaliento evo). dur padrão 1,2 s
 *   FX.scaleRing(owner,dur,pal)              anel de escamas que fecham no peito (Clamor Escama)
 *   VFX.drawStatusWound(ctx,x,y,time,{r,bodyH,pal})  três riscos de garra sobre o inimigo ferido
 *
 * Buffs: vis.buff 'dflame' (Danza Dragón: espiral de chama e escamas subindo) e 'sring' (Clamor Escama) são engolidos
 * pelo fx.sp e viram os desenhos acima. O combate chama o sp 3x por lançamento; o anel junta as 3 chamadas num só.
 */
(() => {
  const PX = G.Sprites.PX;
  const VF = G.VFX;
  const H = (a, b, c) => G.U.hash(a, b, c);
  const snap = v => Math.round(v / PX) * PX;
  const lowFx = () => G.Settings && G.Settings.fx === 0;
  const sees = (x, y, m) => !G.Camera || !G.Camera.sees || G.Camera.sees(x, y, m);
  const c01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const easeOut = u => 1 - Math.pow(1 - c01(u), 3);
  const team = () => !!(G.FX.teamFxActive && G.FX.teamFxActive());
  const stepA = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;
  const TAU = 6.2832;
  const PALOF = p => VF.colors(p || 'dragon');
  const RAGE = ['#d85ad0', '#ff4a66'];

  function blk(ctx, x, y, col, a, s) {
    if (!(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * a;
    ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), (s || 1) * PX, (s || 1) * PX);
    ctx.globalAlpha = A;
  }
  function disc(ctx, cx, cy, r, col, a) {
    for (let j = -r; j <= r; j += PX) for (let i = -r; i <= r; i += PX) {
      if (i * i + j * j <= r * r) blk(ctx, cx + i, cy + j, col, a);
    }
  }
  function ringE(ctx, x, y, r, ry, col, a, sz) {
    if (!(a > 0) || r < 3) return;
    const n = Math.max(10, Math.ceil(r * TAU / (PX * 2.2)));
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU;
      blk(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * ry, col, a, sz);
    }
  }
  // curva quadrática
  const qb = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;

  // ---------------- formas ----------------
  Object.assign(VF.SHAPES, {
    scale: { w: 9, h: 11, frames: 2, spin: true, proto: {
      name: 'Escama de dragão', pal: 'dragon', uses: 'Ráfaga Escamas, Danza Dragón, Clamor Escama, Garra Dragón (crítico), Muda'
    }, gen(P, f) {
      const cx = 4, cy = 5;
      for (let y = 0; y < 11; y++) for (let x = 0; x < 9; x++) {
        const d = Math.abs(x - cx) / 4.1 + Math.abs(y - cy) / 5.1;
        if (d > 1) continue;
        let c = d > 0.74 ? 'd' : 'm';
        if (x === cx && y > 1 && y < 9) c = d > 0.74 ? 'd' : 'l';                  // nervura central
        else if (d < 0.62 && ((y - 2) % 3 === 0) && Math.abs(x - cx) > 0) c = 'd';  // fileiras de escama
        P.set(x, y, c);
      }
      if (f) { P.set(5, 4, 'w'); P.set(5, 3, 'l'); P.set(6, 5, 'l'); } else { P.set(3, 4, 'w'); P.set(3, 3, 'l'); P.set(2, 5, 'l'); }
      P.set(cx, 1, 'w');
      P.outline();
    } },
    dbreath: { w: 13, h: 13, frames: 3, proto: {
      name: 'Baforada de dragão', pal: 'dragon', uses: 'Dragoaliento'
    }, gen(P, f) {
      const cx = 6, cy = 6, R = [3.5, 4.3, 5][f];
      const lobes = [[0, 0, 1], [-1.8, -1.3, 0.72], [1.9, 1.4, 0.7], [0.5, -2.3, 0.52]];
      for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
        let v = -9;
        for (const [lx, ly, lr] of lobes) {
          const d = Math.hypot(x - cx - lx * (1 + f * 0.35), y - cy - ly * (1 + f * 0.35)) / (R * lr);
          v = Math.max(v, 1 - d);
        }
        v += (H(x + f * 7, y, 3) - 0.5) * 0.28;
        if (v < 0.06 + f * 0.07) continue;
        const k = v;
        P.set(x, y, k < 0.24 ? 'd' : k < 0.52 ? 'm' : (k < 0.82 || f === 2) ? 'l' : 'w');
      }
      P.outline();
    } },
    dracocomet: { w: 22, h: 12, frames: 2, dir: true, proto: {
      name: 'Cometa dracônico', pal: 'dragon', uses: 'Cometa Draco (campo meteor)'
    }, gen(P, f) {
      const hx = 17, hy = 6;
      for (let x = 0; x < 15; x++) {
        const t = (14 - x) / 14;
        const hw = 3.5 * Math.pow(1 - t, 0.8) + 0.3;
        const yc = hy + Math.sin(x * 0.8 + f * 2) * 0.9 * t;
        for (let y = 0; y < 12; y++) {
          const d = Math.abs(y - yc);
          if (d > hw) continue;
          if (t > 0.6 && H(x + f * 5, y, 2) < 0.4) continue;
          const r = d / hw;
          P.set(x, y, r < 0.35 && t < 0.7 ? 'l' : r < 0.72 ? 'm' : 'd');
        }
      }
      for (let y = 0; y < 12; y++) for (let x = 11; x < 22; x++) {
        const d = Math.hypot(x - hx, y - hy);
        if (d > 4.4) continue;
        const lit = Math.hypot(x - hx + 1, y - hy + 1);
        P.set(x, y, d < 2 ? 'w' : lit < 2.6 ? 'l' : d > 3.4 ? 'd' : 'm');
      }
      P.outline();
    } }
  });

  // ---------------- raio: duas fitas trançadas ----------------
  function dragonFlame(ctx, b, P, now, k) {
    const len = b.len || 0;
    if (len < PX * 2) return;
    const hw = Math.max(PX * 3, (b.width || 34) * 0.5);
    const seg = PX * 2, seed = b.seed | 0;
    const kk = k == null ? 1 : k;
    for (let d = 0; d < len; d += seg) {
      const t = d / len;
      const tip = t > 0.88 ? 1 - (t - 0.88) / 0.12 * 0.85 : (t < 0.05 ? 0.35 + t / 0.05 * 0.65 : 1);
      const amp = hw * 0.52 * tip;
      const ph = d * 0.07 - now * 15 + seed;
      const s1 = Math.sin(ph) * amp;
      const th = Math.max(PX * 1.5, hw * 0.34 * tip * (0.75 + 0.25 * kk));
      // névoa de fundo entre as fitas
      const top = Math.min(s1, -s1) - th, bot = Math.max(s1, -s1) + th;
      for (let y = top - PX; y <= bot + PX; y += PX) {
        const r = Math.abs(y) / (hw * tip + PX);
        if (r > 1) continue;
        const e = H((d / PX) | 0, (y / PX) | 0, seed + (now * 14 | 0));
        ctx.fillStyle = r > 0.8 ? P[0] : P[1];
        if (r > 0.55 && e < 0.45) continue;
        ctx.fillRect(d, snap(y), seg, PX);
      }
      // duas fitas; a da frente muda a cada meio ciclo
      const front = Math.cos(ph) > 0 ? 1 : -1;
      for (const sgn of [-front, front]) {
        const yc = s1 * sgn;
        const hot = sgn === front;
        for (let y = -th; y <= th; y += PX) {
          const r = Math.abs(y) / th;
          ctx.fillStyle = r > 0.8 ? P[1] : r > 0.5 ? (hot ? P[3] : P[2]) : (hot ? P[4] : P[3]);
          ctx.fillRect(d, snap(yc + y), seg, PX);
        }
      }
      // o cruzamento das fitas brilha
      if (Math.abs(s1) < amp * 0.25) {
        ctx.fillStyle = P[4];
        ctx.fillRect(d, -PX, seg, PX * 2);
      }
    }
    // escamas brilhantes correndo do Pokémon até a ponta
    const ns = lowFx() ? 2 : 4;
    for (let i = 0; i < ns; i++) {
      const pos = ((now * 0.95 + i / ns) % 1) * len;
      const t = pos / len;
      const amp = hw * 0.52 * (t > 0.88 ? 0.4 : 1);
      const y = Math.sin(pos * 0.07 - now * 15 + seed) * amp * (i & 1 ? 1 : -1);
      VF.draw(ctx, 'scale', P, pos, y, { scale: 0.85, angle: now * 7 + i * 1.7, frame: ((now * 10) | 0) + i });
    }
    // brasas que escapam e línguas além da ponta
    const nSp = lowFx() ? 4 : 9;
    for (let i = 0; i < nSp; i++) {
      const kf = (H(i, seed, 9) + now * (0.7 + H(i, seed, 2) * 0.6)) % 1;
      const x = len * (0.1 + kf * 0.9);
      const y = (H(i, seed, 4) - 0.5) * 2 * hw * (0.55 + kf * 0.55) - kf * kf * PX * 5;
      ctx.fillStyle = kf < 0.45 ? P[4] : kf < 0.75 ? P[3] : P[2];
      ctx.fillRect(snap(x), snap(y), PX, PX);
    }
    for (let j = 0; j < 3; j++) {
      const lx = snap(len - seg * (j + 1) + ((((now * 12) | 0) + j) % 3) * PX);
      const ly = snap(Math.sin(lx * 0.07 - now * 15) * hw * 0.2 + (j - 1) * hw * 0.28);
      ctx.fillStyle = j === 1 ? P[4] : P[3];
      ctx.fillRect(lx, ly, PX * 2, PX);
    }
    // boca
    ctx.fillStyle = P[4];
    ctx.fillRect(0, -PX * 2, PX * 3, PX * 4);
  }

  // ---------------- projétil: cabeça de dragão ----------------
  function drawPulse(ctx, p, L, alpha) {
    const P = PALOF(p.vis && p.vis.pal);
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const u = clamp((p.r || 9) / 9, 0.8, 1.7) * 1.45;
    const t = p.t || 0;
    const hop = p.hopAt != null && t - p.hopAt < 0.3 && t >= p.hopAt;
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    ctx.translate(Math.round(p.x), Math.round(p.y - (L || 0)));
    ctx.rotate(Math.round(ang / (Math.PI / 16)) * (Math.PI / 16));
    // brilho
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 15 * u);
    g.addColorStop(0, 'rgba(255,255,255,0.35)');
    g.addColorStop(0.5, 'rgba(150,120,255,0.18)');
    g.addColorStop(1, 'rgba(60,30,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 15 * u, 0, TAU); ctx.fill();
    ctx.restore();
    // corpo: 3 segmentos serpenteando, ligados por uma espinha
    for (let i = 3; i >= 1; i--) {
      const cx = -i * 6.2 * u, cy = Math.sin(t * 15 - i * 1.25) * 2.6 * u * (0.6 + i * 0.25);
      const r = (5.7 - i * 0.7) * u;
      disc(ctx, cx, cy, r + PX, P[0], 1);
      disc(ctx, cx, cy, r, i === 3 ? P[1] : P[2], 1);
      disc(ctx, cx - r * 0.15, cy - r * 0.4, r * 0.55, P[3], 1);
      blk(ctx, cx - PX, cy - r - PX * 2, P[4], 1, 2);                       // espinho
      blk(ctx, cx, cy + r * 0.45, P[4], 0.9);                              // barriga clara
    }
    // cabeça
    disc(ctx, 0, 0, 5.8 * u + PX, P[0], 1);
    disc(ctx, 0, 0, 5.8 * u, P[2], 1);
    disc(ctx, -1.2 * u, -1.6 * u, 3 * u, P[3], 1);
    // focinho e mandíbulas
    const open = hop ? 3.2 : 1.1 + Math.sin(t * 11) * 0.9;
    for (let x = 3 * u; x <= 9.5 * u; x += PX) {
      const taper = 1 - (x - 3 * u) / (7.5 * u) * 0.5;
      const up = -2.4 * u * taper, lo = 1.1 * u * taper;
      blk(ctx, x, up - open * 0.5 * u, P[0], 1);
      blk(ctx, x, up - open * 0.5 * u + PX, P[2], 1);
      blk(ctx, x, up - open * 0.5 * u + PX * 2, P[3], 1);
      blk(ctx, x, lo + open * 0.5 * u, P[1], 1);
      blk(ctx, x, lo + open * 0.5 * u + PX, P[0], 1);
    }
    blk(ctx, 8 * u, -1.2 * u - open * 0.4 * u + PX * 2, P[4], 1);             // presa
    blk(ctx, 6 * u, 0.4 * u + open * 0.4 * u - PX, P[4], 1);
    // olho
    blk(ctx, 1.2 * u, -2.2 * u, P[4], 1, 2);
    blk(ctx, 1.2 * u + PX, -2.2 * u + PX, P[0], 1);
    // chifres
    for (const [x0, y0, x1, y1] of [[-2.2, -4.8, -8, -8.6], [0.2, -5.4, -4, -10.4]]) {
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const q = i / n;
        blk(ctx, (x0 + (x1 - x0) * q) * u, (y0 + (y1 - y0) * q) * u, i > n - 2 ? P[4] : P[3], 1);
      }
    }
    // faíscas atrás
    const tm = (t * 14) | 0;
    for (let i = 1; i <= 4; i++) {
      blk(ctx, -(22 + i * 5) * u, (H(i, tm, 5) - 0.5) * 8 * u, i < 3 ? P[3] : P[2], 0.9 - i * 0.15);
    }
    if (hop) {
      const q = (t - p.hopAt) / 0.3;
      ringE(ctx, 0, 0, (6 + 20 * easeOut(q)) * u, 1, P[3], 1 - q);
      ringE(ctx, 0, 0, (4 + 14 * easeOut(q)) * u, 1, P[4], (1 - q) * 0.8);
    }
    ctx.restore();
  }

  // ---------------- efeitos persistentes ----------------
  let list = [];
  let rampCount = 0, rampLast = -9;

  function add(o) {
    if (list.length >= 80) list.shift();
    o.t = 0;
    o.team = team();
    o.P = PALOF(o.pal);
    o.seed = o.seed || ((Math.random() * 997) | 0);
    list.push(o);
    return o;
  }
  function track(k, owner, patch, life) {
    for (const o of list) if (o.k === k && o.owner === owner) {
      o.t = 0; o.life = life;
      if (patch) {
        if (patch.pal != null && patch.pal !== o.pal) o.P = PALOF(patch.pal);
        Object.assign(o, patch);
      }
      return o;
    }
    return add(Object.assign({ k, owner, life }, patch));
  }
  const nowS = () => performance.now() / 1000;

  function dragonFork(x0, y0, x1, y1, pal) {
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    const side = H((x1 | 0), (y1 | 0), 3) < 0.5 ? 1 : -1;
    const off = d * 0.5 * side;
    return add({
      k: 'fork', pal, x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: 0.42,
      cx: (x0 + x1) / 2 - (y1 - y0) / d * off, cy: (y0 + y1) / 2 + (x1 - x0) / d * off
    });
  }

  function dragonClaw(x, y, ang, R, pal, opt) {
    opt = opt || {};
    const crit = !!opt.crit;
    const o = add({ k: 'claw', pal, x, y, ang: ang || 0, R: R || 60, crit, life: 0.34, flip: opt.flip ? -1 : 1 });
    if (crit && !lowFx()) {
      const mx = x + Math.cos(ang) * R * 0.7, my = y + Math.sin(ang) * R * 0.7;
      for (let i = 0; i < 5; i++) {
        const a = ang + G.U.rand(-1, 1);
        G.FX.sp('scale', o.P, mx, my, { vx: Math.cos(a) * G.U.rand(60, 140), vy: Math.sin(a) * G.U.rand(60, 140) - 30, life: 0.5, spin: G.U.rand(-9, 9), grav: 160, scale: 0.85 });
      }
    }
    return o;
  }

  function rampage(owner, n, dur, pal) {
    if (!owner) return null;
    const t = nowS();
    if (n == null) { rampCount = t - rampLast < 0.6 ? rampCount + 1 : 1; n = rampCount; }
    rampLast = t;
    return track('rampage', owner, { pal, n: clamp(n | 0, 1, 8) }, dur || 0.4);
  }
  function rampSlash(x, y, ang, R, pal, vis, arc) {
    const t = nowS();
    let n = vis && vis.rampN;
    if (n == null) { rampCount = t - rampLast < 0.6 ? rampCount + 1 : 1; n = rampCount; }
    rampLast = t;
    return add({ k: 'rslash', pal, x, y, ang, R, n: clamp(n | 0, 1, 8), arc: arc || 3.6, life: 0.24 });
  }
  function dizzy(owner, dur, pal) {
    if (!owner) return null;
    return track('dizzy', owner, { pal }, dur || 1);
  }
  function dragonRoar(x, y, R, pal, opt) {
    opt = opt || {};
    return add({ k: 'roar', pal, x, y, R: R || 90, small: !!opt.small, life: opt.small ? 0.32 : 0.55 });
  }

  function dracoComet(x, y, R, fall, pal, opt) {
    opt = opt || {};
    fall = fall || 1;
    return add({
      k: 'comet', pal, x, y, R: R || 68, fall, impactOnly: !!opt.impactOnly,
      life: (opt.impactOnly ? 0 : fall) + 0.7, ang: H(x | 0, y | 0, 5) * TAU
    });
  }
  function dracoShard(x0, y0, x1, y1, pal, opt) {
    opt = opt || {};
    const d = Math.hypot(x1 - x0, y1 - y0);
    const fly = clamp(d / 520, 0.14, 0.34);
    return add({
      k: 'shard', pal, x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2,
      fly, blast: opt.blast || 0, life: fly + (opt.blast ? 0.4 : 0.2)
    });
  }
  function dragonTail(x, y, ang, R, pal, opt) {
    opt = opt || {};
    const o = add({ k: 'tail', pal, x, y, ang: ang || 0, R: R || 64, arc: opt.arc || 2.9, step: opt.step | 0, life: 0.38 });
    if (!lowFx()) {
      for (let i = 0; i < 5; i++) {
        const a = ang + (i - 2) * 0.5 * (opt.step ? -1 : 1);
        G.FX.px(x + Math.cos(a) * R * 0.85, y + Math.sin(a) * R * 0.85, i & 1 ? o.P[3] : o.P[2], { vx: Math.cos(a) * 40, vy: -26, life: 0.4, size: 2 });
      }
    }
    return o;
  }
  function dragonPush(x, y, ang) {
    return add({ k: 'push', pal: null, x, y, ang: ang || 0, life: 0.24 });
  }
  function shed(owner, n, pal) {
    if (!owner) return;
    const P = PALOF(pal);
    const c = clamp(n || 3, 1, 4);
    for (let i = 0; i < c; i++) {
      G.FX.sp('scale', P, owner.x + G.U.rand(-owner.r * 0.9, owner.r * 0.9), owner.y - (owner.bodyH || 28) * G.U.rand(0.3, 0.85),
        { vx: G.U.rand(-34, 34), vy: G.U.rand(-60, -20), life: 0.6, spin: G.U.rand(-8, 8), grav: 190, scale: 0.8 });
    }
  }
  function spaceRift(ax, ay, bx, by, dur, pal, opt) {
    opt = opt || {};
    return add({
      k: 'rift', pal, x0: ax, y0: ay, x1: bx, y1: by, x: (ax + bx) / 2, y: (ay + by) / 2,
      dur: dur || 1, life: (dur || 1) + 0.3, cross: !!opt.cross
    });
  }
  function frenzy(owner, n, pal, dur) {
    if (!owner) return null;
    return track('frenzy', owner, { pal, n: clamp(n | 0, 0, 5) }, dur || 0.5);
  }
  function dragonEmber(x, y, dur, pal) { return add({ k: 'ember', pal, x, y, life: dur || 1.2 }); }
  function scaleRing(owner, dur, pal) {
    if (!owner) return null;
    return add({ k: 'sring', pal, x: owner.x, y: owner.y - (owner.bodyH || 28) * 0.55, life: dur || 0.62, n: 1 });
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.t >= o.life) list.splice(i, 1);
    }
  }

  // ---------------- desenho de cada efeito ----------------
  function drawFork(ctx, o, P) {
    const u = o.t / o.life;
    const head = easeOut(c01(u / 0.5));
    const tailU = c01((u - 0.2) / 0.55) * head;
    const fade = u > 0.62 ? (1 - u) / 0.38 : 1;
    const a = stepA(fade);
    const N = 20;
    for (let i = Math.floor(tailU * N); i <= Math.floor(head * N); i++) {
      const t = i / N;
      const x = qb(o.x0, o.cx, o.x1, t), y = qb(o.y0, o.cy, o.y1, t);
      const q = (t - tailU) / Math.max(0.05, head - tailU);
      const th = 1.6 + Math.sin(c01(q) * Math.PI * 0.85 + 0.25) * 3.4;
      const wob = (H(i, (o.t * 24) | 0, o.seed) - 0.5) * 3;
      const tx = qb(o.x0, o.cx, o.x1, Math.min(1, t + 0.04)) - x, ty = qb(o.y0, o.cy, o.y1, Math.min(1, t + 0.04)) - y;
      const tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
      for (let j = -th; j <= th; j += 1) {
        const r = Math.abs(j) / th;
        blk(ctx, x + nx * j * PX + wob * 0.4, y + ny * j * PX + wob * 0.6, r > 0.82 ? P[1] : r > 0.6 ? P[2] : r > 0.3 ? P[3] : P[4], a);
      }
    }
    if (head > 0.97) {
      const q = c01((u - 0.5) / 0.4);
      disc(ctx, o.x1, o.y1, 7 * (1 - q), P[4], 1 - q);
      ringE(ctx, o.x1, o.y1, 6 + 12 * easeOut(q), 0.7, P[3], 1 - q);
    }
  }

  function drawClaw(ctx, o, P) {
    const u = o.t / o.life;
    const p = easeOut(c01(u / 0.4));
    const fade = u > 0.55 ? (1 - u) / 0.45 : 1;
    const a = stepA(fade);
    const ca = Math.cos(o.ang), sa = Math.sin(o.ang), R = o.R, crit = o.crit, fl = o.flip;
    const N = Math.max(10, Math.ceil(R * 0.8 / PX));
    const hi = Math.floor(N * p);
    for (let i = -1; i <= 1; i++) {
      const lo = i * R * 0.27;
      for (let k = 0; k <= hi; k++) {
        const v = k / N;
        const fwd = R * (0.36 + 0.62 * v);
        const lat = (lo * (0.62 + 0.38 * v) + (v - 0.5) * R * 0.58 * fl - (v - 0.5) * (v - 0.5) * R * 0.34) * 1;
        const th = Math.max(0.6, Math.sin(Math.PI * Math.min(1, v * 1.05)) * (crit ? 3.6 : 2.7));
        const x = o.x + ca * fwd - sa * lat, y = o.y + sa * fwd + ca * lat;
        for (let j = -th; j <= th; j += 1) {
          const r = Math.abs(j) / th;
          const col = crit ? (r > 0.78 ? P[3] : P[4]) : (r > 0.8 ? P[1] : r > 0.42 ? P[3] : P[4]);
          blk(ctx, x - sa * j * PX, y + ca * j * PX, col, a);
        }
      }
      // ponta brilhante do risco
      if (hi < N && u < 0.45) {
        const v = hi / N;
        const fwd = R * (0.36 + 0.62 * v);
        const lat = lo * (0.62 + 0.38 * v) + (v - 0.5) * R * 0.58 * fl - (v - 0.5) * (v - 0.5) * R * 0.34;
        blk(ctx, o.x + ca * fwd - sa * lat, o.y + sa * fwd + ca * lat, P[4], 1, 2);
      }
    }
  }

  function rageCol(i, P) { return i < 0.34 ? P[3] : i < 0.67 ? RAGE[0] : RAGE[1]; }
  function drawRampage(ctx, o, P) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const i = o.n / 8, now = nowS();
    const bh = ow.bodyH || 28;
    const cx = ow.x, cy = ow.y - bh * 0.5;
    const tf = (now * 30) | 0;
    const rx = 13 + i * 4, ry = bh * 0.5 + 3;
    const n = lowFx() ? 22 : 40;
    const al = 0.75 + 0.25 * Math.sin(now * (14 + o.n * 3));
    for (let k = 0; k < n; k++) {
      const ang = k / n * TAU;
      const jx = (H(k, tf, 3) - 0.5) * (2 + i * 4), jy = (H(k, tf, 5) - 0.5) * (2 + i * 4);
      blk(ctx, cx + Math.cos(ang) * rx + jx, cy + Math.sin(ang) * ry + jy, rageCol(i, P), al, 2);
    }
    const m = 2 + ((i * 3) | 0);
    const th = 2 + ((i * 4) | 0);
    for (let s = 0; s < m; s++) {
      const a0 = now * (9 + i * 7) + s * TAU / m;
      const nn = 9;
      for (let q = 0; q <= nn; q++) {
        const ang = a0 + q * 0.09;
        const rr = 26 + i * 5 + (q - nn / 2) * (q - nn / 2) * -0.06;
        const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * 0.62;
        const w = 1 + Math.round(Math.sin(q / nn * Math.PI) * th);
        for (let j = 0; j < w; j++) blk(ctx, x, y + (j - w / 2) * PX, j === (w >> 1) ? P[4] : rageCol(i, P), 0.95);
      }
    }
  }

  function drawRSlash(ctx, o, P) {
    const u = o.t / o.life;
    const i = o.n / 8;
    const sweep = easeOut(c01(u / 0.5));
    const a = stepA(u > 0.5 ? (1 - u) / 0.5 : 1);
    const arc = Math.min(o.arc, 6.2);
    const a0 = o.ang - arc * 0.5;
    const rad = [o.R * 0.95, o.R * 0.76, o.R * 0.58];
    const th = 2 + ((i * 5) | 0);
    for (let t = 0; t < 3; t++) {
      const r = rad[t];
      const nn = Math.max(8, Math.ceil(arc * sweep * r / (PX * 1.2)));
      for (let q = 0; q <= nn; q++) {
        const f = q / nn;
        const ang = a0 + arc * sweep * f;
        const w = Math.max(1, Math.round((0.3 + Math.sin(f * Math.PI) * 0.7) * th));
        for (let j = 0; j < w; j++) {
          const rr = r - j * PX;
          blk(ctx, o.x + Math.cos(ang) * rr, o.y + Math.sin(ang) * rr * 0.78, j === w - 1 ? P[4] : j === 0 ? P[1] : j < w * 0.5 ? rageCol(i, P) : P[3], a);
        }
      }
    }
  }

  function drawDizzy(ctx, o, P) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const now = nowS();
    const x = ow.x, y = ow.y - (ow.bodyH || 28) - 6;
    const fade = Math.min(1, (o.life - o.t) * 4);
    for (let i = 0; i < 3; i++) {
      const a = now * 5.5 + i * TAU / 3;
      const sx = x + Math.cos(a) * 14, sy = y + Math.sin(a) * 4.5;
      const front = Math.sin(a) > 0;
      const s = front ? 1 : 0.7;
      const col = front ? P[4] : P[3];
      blk(ctx, sx, sy, col, fade, 3);
      blk(ctx, sx - PX * 2 * s, sy + PX * 0.5, P[3], fade * 0.9, 2);
      blk(ctx, sx + PX * 3 * s, sy + PX * 0.5, P[3], fade * 0.9, 2);
      blk(ctx, sx + PX * 0.5, sy - PX * 2 * s, P[3], fade * 0.9, 2);
      blk(ctx, sx + PX * 0.5, sy + PX * 3 * s, P[3], fade * 0.9, 2);
    }
  }

  function drawRoar(ctx, o, P) {
    const u = o.t / o.life;
    const R = o.R * easeOut(c01(u / 0.6));
    const fade = 1 - u;
    ringE(ctx, o.x, o.y, R, 0.55, P[2], fade * 0.7, 2);
    ringE(ctx, o.x, o.y, R, 0.55, P[4], fade);
    ringE(ctx, o.x, o.y, R * 0.8, 0.55, P[3], fade * 0.85);
    const n = o.small ? 6 : 12;
    for (let i = 0; i < n; i++) {                                   // presas que saem do anel
      const ang = i / n * TAU + o.seed;
      const cs = Math.cos(ang), sn = Math.sin(ang) * 0.55;
      for (let k = 0; k < 4; k++) {
        const rr = R + 2 + k * PX * 1.4;
        blk(ctx, o.x + cs * rr, o.y + sn * rr, k < 2 ? P[4] : P[3], fade * (1 - k * 0.2), k === 0 ? 2 : 1);
      }
    }
    if (u < 0.22) disc(ctx, o.x, o.y, (o.small ? 8 : 18) * (1 - u / 0.22), P[4], 0.9 * (1 - u / 0.22));
    if (!o.small && !o.sc) {
      o.sc = true;
      if (!lowFx()) for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU;
        G.FX.sp('scale', P, o.x + Math.cos(a) * 14, o.y + Math.sin(a) * 8, { vx: Math.cos(a) * 130, vy: Math.sin(a) * 70 - 20, life: 0.5, spin: G.U.rand(-9, 9), grav: 120, scale: 0.85 });
      }
    }
  }

  function drawComet(ctx, o, P) {
    const fall = o.fall, t = o.t;
    const R = o.R;
    let t2 = t;
    if (!o.impactOnly) {
      if (t < fall) {
        const k = c01(t / fall);
        // sombra
        ctx.save();
        ctx.globalAlpha *= 0.2 + k * 0.4;
        ctx.fillStyle = '#05020c';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y, R * (0.3 + k * 0.7), R * 0.6 * (0.3 + k * 0.7), 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        // cometa
        const q = Math.pow(k, 1.8);
        const sx = 70, sy = -330;
        const hx = o.x + sx * (1 - q), hy = o.y + sy * (1 - q) - 4;
        const dl = Math.hypot(sx, sy), dx = sx / dl, dy = sy / dl;
        const hr = 9 + R * 0.15;
        const tl = (70 + 90 * q) * (lowFx() ? 0.7 : 1);
        const nx = -dy, ny = dx;
        const tf = (t * 20) | 0;
        for (let d = 0; d < tl; d += PX * 1.5) {
          const f = d / tl;
          const w = hr * Math.pow(1 - f, 0.75) * (0.85 + H((d / PX) | 0, tf, o.seed) * 0.3) + PX;
          const bx = hx + dx * d, by = hy + dy * d;
          for (let j = -w; j <= w; j += PX) {
            const r = Math.abs(j) / w;
            if (f > 0.45 && r > 0.55 && H((d / PX) | 0, (j / PX) | 0, tf + 3) < f * 0.7) continue;
            const col = r < 0.3 ? (f < 0.35 ? P[4] : P[3]) : r < 0.62 ? (f < 0.5 ? P[3] : P[2]) : (f < 0.7 ? P[2] : P[1]);
            blk(ctx, bx + nx * j, by + ny * j, col, 1 - f * 0.55);
          }
        }
        for (let i = 0; i < 6; i++) {                                   // fagulhas soltas
          const f = 0.2 + H(i, tf, o.seed) * 0.7, sd = (H(i, 4, o.seed) - 0.5) * 2 * hr * 1.5;
          blk(ctx, hx + dx * f * tl + nx * sd, hy + dy * f * tl + ny * sd, P[4], 0.9, 1);
        }
        // cabeça: rocha em chamas
        disc(ctx, hx, hy, hr + PX, P[0], 1);
        for (let j = -hr; j <= hr; j += PX) for (let i = -hr; i <= hr; i += PX) {
          const d = Math.hypot(i, j);
          if (d > hr) continue;
          const lit = Math.hypot(i + hr * 0.35, j + hr * 0.35) / hr;
          const n = H(((hx + i) / PX) | 0, ((hy + j) / PX) | 0, o.seed);
          blk(ctx, hx + i, hy + j, lit < 0.35 ? P[4] : lit < 0.75 ? (n > 0.8 ? P[4] : P[3]) : d > hr * 0.82 ? P[1] : (n < 0.25 ? P[1] : P[2]), 1);
        }
        return;
      }
      t2 = t - fall;
    }
    const u = c01(t2 / 0.7);
    const fade = 1 - u;
    ctx.save();
    ctx.globalAlpha *= 0.5 * fade;
    ctx.fillStyle = '#05020c';
    ctx.beginPath(); ctx.ellipse(o.x, o.y, R * 0.55, R * 0.32, 0, 0, TAU); ctx.fill();
    ctx.restore();
    if (u < 0.12) disc(ctx, o.x, o.y - 6, R * 0.4, P[4], 1);
    else if (u < 0.3) disc(ctx, o.x, o.y - 6, R * 0.26 * (1 - (u - 0.12) / 0.18), P[3], 0.9);
    ringE(ctx, o.x, o.y, R * easeOut(u / 0.5), 0.55, P[3], fade);
    ringE(ctx, o.x, o.y, R * 0.7 * easeOut(u / 0.5), 0.55, P[4], fade * 0.85);
    const n = lowFx() ? 8 : 16;
    for (let i = 0; i < n; i++) {
      const ang = (i + 0.3) / n * TAU + o.seed;
      const sp = 0.5 + H(i, 1, o.seed) * 0.6;
      const dist = R * 0.9 * easeOut(u) * sp;
      const x = o.x + Math.cos(ang) * dist, y = o.y + Math.sin(ang) * dist * 0.45 - Math.sin(u * Math.PI) * 18 * sp + u * u * 22;
      blk(ctx, x, y, i % 3 === 0 ? P[4] : i % 3 === 1 ? P[2] : P[1], fade, i % 4 === 0 ? 2 : 1);
    }
  }

  function drawShard(ctx, o, P) {
    const t = o.t;
    const dx = o.x1 - o.x0, dy = o.y1 - o.y0;
    if (t < o.fly) {
      const q = easeOut(t / o.fly) * 0.6 + (t / o.fly) * 0.4;
      const x = o.x0 + dx * q, y = o.y0 + dy * q;
      const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      for (let i = 1; i <= 9; i++) {
        const w = Math.max(1, 5 - i * 0.5);
        for (let j = -w; j <= w; j += PX) {
          const r = Math.abs(j) / (w + 0.1);
          blk(ctx, x - ux * i * 4 - uy * j + (H(i, (t * 30) | 0, 2) - 0.5) * 2, y - uy * i * 4 + ux * j, r < 0.4 ? (i < 4 ? P[4] : P[3]) : i < 6 ? P[2] : P[1], 1 - i / 11);
        }
      }
      disc(ctx, x, y, 5 + PX, P[0], 1);
      disc(ctx, x, y, 5, P[2], 1);
      disc(ctx, x - 1, y - 1, 3, P[3], 1);
      disc(ctx, x - 1.5, y - 1.5, 1.5, P[4], 1);
      return;
    }
    const u = c01((t - o.fly) / (o.life - o.fly));
    const R = o.blast || 12;
    const cy = o.y1 - 12;
    if (o.blast) {
      if (u < 0.25) disc(ctx, o.x1, cy, 7 * (1 - u / 0.25) + 2, P[4], 1);
      ringE(ctx, o.x1, cy, R * easeOut(u / 0.7), 0.8, P[3], 1 - u);
      ringE(ctx, o.x1, cy, R * 0.6 * easeOut(u / 0.7), 0.8, P[4], 1 - u);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU;
        for (let k = 0; k < 3; k++) blk(ctx, o.x1 + Math.cos(a) * (R * 0.55 * easeOut(u / 0.7) + k * PX * 2), cy + Math.sin(a) * (R * 0.55 * easeOut(u / 0.7) + k * PX * 2) * 0.8, k ? P[3] : P[4], 1 - u);
      }
    } else {
      if (u < 0.3) disc(ctx, o.x1, cy, 4 * (1 - u / 0.3) + 1, P[4], 1);
      ringE(ctx, o.x1, cy, 4 + 10 * easeOut(u), 0.8, P[3], 1 - u);
    }
  }

  function drawTail(ctx, o, P) {
    const u = o.t / o.life;
    const sw = easeOut(c01(u / 0.55));
    const arc = o.arc, dir = o.step > 0 ? -1 : 1, R = o.R;
    const a0 = o.ang - dir * arc * 0.5;
    const head = a0 + dir * arc * sw;
    const fade = u > 0.62 ? (1 - u) / 0.38 : 1;
    const a = stepA(fade);
    // rastro do arco atrás da ponta
    const nn = Math.max(8, Math.ceil(arc * sw * R / (PX * 1.4)));
    for (let q = 0; q <= nn; q++) {
      const f = q / nn;
      const ang = a0 + dir * arc * sw * f;
      const al = 0.18 + 0.55 * f;
      blk(ctx, o.x + Math.cos(ang) * R * 0.97, o.y + Math.sin(ang) * R * 0.97 * 0.8, P[2], a * al);
      if (f > 0.4) blk(ctx, o.x + Math.cos(ang) * R * 0.86, o.y + Math.sin(ang) * R * 0.86 * 0.8, P[1], a * al);
    }
    // a cauda: do corpo até a ponta, curvada para trás da varredura
    const N = 13;
    const lag = 0.8;
    let lx = o.x, ly = o.y;
    for (let k = 0; k <= N; k++) {
      const f = k / N;
      const rr = R * (0.12 + 0.88 * f);
      const ang = head - dir * lag * Math.pow(1 - f, 1.7);
      const x = o.x + Math.cos(ang) * rr, y = o.y + Math.sin(ang) * rr * 0.8;
      const r = Math.max(PX * 1.5, (5.4 - 4.2 * f) * 1.0);
      disc(ctx, x, y, r + PX, P[0], a);
      disc(ctx, x, y, r, k % 2 ? P[3] : P[2], a);
      blk(ctx, x - r * 0.4, y - r * 0.5, P[4], a * (k % 3 === 0 ? 1 : 0.6));
      lx = x; ly = y;
    }
    // leque na ponta
    for (let i = -2; i <= 2; i++) {
      const ang = head + i * 0.2 * dir;
      for (let k = 0; k < 4; k++) {
        const rr = PX * (2 + k * 1.7);
        blk(ctx, lx + Math.cos(ang) * rr, ly + Math.sin(ang) * rr * 0.8, k > 1 ? P[4] : P[3], a * (1 - k * 0.15));
      }
    }
  }

  function drawPush(ctx, o) {
    const u = o.t / o.life, fade = 1 - u;
    const ca = Math.cos(o.ang), sa = Math.sin(o.ang);
    for (let s = -1; s <= 1; s += 2) {
      const ox = -sa * s * 7, oy = ca * s * 7;
      for (let i = 0; i < 9; i++) {
        const d = 10 + u * 20 - i * PX * 1.4;
        if (d < 0) continue;
        blk(ctx, o.x + ox - ca * d, o.y + oy - sa * d, i < 2 ? '#ffffff' : '#c8c0ff', fade * (1 - i / 11));
      }
    }
  }

  function drawFrenzy(ctx, o, P) {
    const ow = o.owner;
    if (!ow || ow.dead || o.n <= 0) return;
    const now = nowS();
    const i = o.n / 5, bh = ow.bodyH || 28;
    const pulse = 0.5 + 0.5 * Math.sin(now * (6 + o.n * 2));
    const cx = ow.x, cy = ow.y - bh * 0.5;
    const n = lowFx() ? 14 : 24;
    for (let k = 0; k < n; k++) {
      const ang = k / n * TAU;
      blk(ctx, cx + Math.cos(ang) * (12 + i * 3), cy + Math.sin(ang) * (bh * 0.5 + 2), rageCol(0.4 + i * 0.6, P), 0.25 + pulse * 0.4 + i * 0.2);
    }
    const hy = ow.y - bh * 0.75;
    for (const sd of [-1, 1]) {
      blk(ctx, ow.x + sd * 5 - PX, hy, RAGE[1], 0.7 + pulse * 0.3, 2);
      blk(ctx, ow.x + sd * 5, hy, '#ffffff', 0.6 + pulse * 0.4);
    }
    for (let k = 0; k < o.n; k++) {
      const ph = (now * 1.3 + k * 0.37) % 1;
      blk(ctx, cx + (H(k, 2, 1) - 0.5) * 22, cy - bh * 0.3 - ph * 18, RAGE[k & 1], 1 - ph);
    }
  }

  function drawEmber(ctx, o, P) {
    const now = nowS();
    const fadeIn = Math.min(1, o.t * 8), fadeOut = Math.min(1, (o.life - o.t) * 4);
    const al = Math.min(fadeIn, fadeOut);
    const bob = Math.sin(now * 5 + o.seed) * 2.5;
    const x = o.x, y = o.y - 8 + bob;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 1, x, y, 15);
    g.addColorStop(0, 'rgba(210,190,255,' + (0.4 * al) + ')');
    g.addColorStop(1, 'rgba(60,30,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, TAU); ctx.fill();
    ctx.restore();
    const tf = (now * 12) | 0;
    for (let i = 0; i < 3; i++) {                                       // línguas
      const h = 5 + H(i, tf, o.seed) * 5;
      for (let k = 0; k < h; k += PX) {
        const w = k < h * 0.45 ? 1 : 0;
        blk(ctx, x + (i - 1) * 4 - w * PX * 0.5, y - 4 - k, k > h * 0.55 ? P[2] : P[3], al * (1 - k / (h + 3)));
      }
    }
    disc(ctx, x, y, 5 + PX, P[1], al);
    disc(ctx, x, y, 5, P[2], al);
    disc(ctx, x - 1, y - 1, 3, P[3], al);
    disc(ctx, x - 1, y - 1, 1.5, P[4], al);
  }

  function drawSRing(ctx, o, P) {
    const u = o.t / o.life;
    const closing = easeOut(c01(u / 0.7));
    const r = 30 - 20 * closing;
    const n = 8, ph = u * 4.5;
    for (let i = 0; i < n; i++) {
      const a = ph + i / n * TAU;
      VF.draw(ctx, 'scale', P, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r * 0.78, {
        scale: 0.8, angle: a + 1.57, alpha: u > 0.8 ? (1 - u) / 0.2 : 1, frame: i
      });
    }
    if (u > 0.62) {
      const q = c01((u - 0.62) / 0.38);
      ringE(ctx, o.x, o.y, 8 + 14 * q, 0.78, P[4], 1 - q);
      if (q < 0.5) disc(ctx, o.x, o.y, 6 * (1 - q * 2), P[4], 1);
    }
  }

  // fenda espacial
  function drawRift(ctx, o, P) {
    const now = nowS();
    const dx = o.x1 - o.x0, dy = o.y1 - o.y0;
    const len = Math.hypot(dx, dy) || 1;
    const ca = dx / len, sa = dy / len, nx = -sa, ny = ca;
    const openIn = easeOut(c01(o.t / 0.16));
    const closeT = o.t - o.dur;
    const closing = closeT > 0;
    const W = 9 * (closing ? Math.max(0, 1 - closeT / 0.1) : openIn);
    const steps = Math.max(8, Math.floor(len / PX));
    if (W > 0.5) {
      const tf = (now * 18) | 0;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const prof = Math.pow(Math.sin(f * Math.PI), 0.6);
        const hw = W * prof + (H(s, tf, o.seed) - 0.5) * 2.2 * (closing ? 0 : 1);
        const x = o.x0 + ca * f * len, y = o.y0 + sa * f * len;
        for (let j = -hw; j <= hw; j += PX) {
          const r = Math.abs(j) / (hw + 0.01);
          const col = r > 0.86 ? (s & 1 ? P[4] : P[3]) : r > 0.7 ? P[2] : '#05020c';
          blk(ctx, x + nx * j, y + ny * j, col, 1);
        }
        if (prof > 0.3 && H(s, o.seed, 7) > 0.84 && W > 4) blk(ctx, x + nx * (H(s, 3, o.seed) - 0.5) * hw, y + ny * (H(s, 3, o.seed) - 0.5) * hw, P[4], 0.5 + 0.5 * Math.sin(now * 9 + s));
      }
      // puxar: tracinhos vindo dos dois lados
      if (!closing && o.t > 0.12 && !lowFx()) {
        for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 10; i++) {
          const f = H(i, side + 2, o.seed);
          const ph = (now * 1.6 + H(i, 5, o.seed)) % 1;
          const dist = 8 + (1 - ph) * 38;
          const x = o.x0 + ca * f * len + nx * side * dist, y = o.y0 + sa * f * len + ny * side * dist;
          for (let k = 0; k < 3; k++) blk(ctx, x - nx * side * k * PX, y - ny * side * k * PX, k ? P[2] : P[4], ph * 0.9 * (1 - k * 0.25));
        }
      }
    }
    if (closing) {
      const q = c01(closeT / 0.3);
      const fade = 1 - q;
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const x = o.x0 + ca * f * len, y = o.y0 + sa * f * len;
        blk(ctx, x, y - PX, '#ffffff', fade, 2);
        if (q < 0.5) blk(ctx, x + nx * PX * 2, y + ny * PX * 2, P[3], fade);
      }
      if (q < 0.4) {
        const fl = 1 - q / 0.4;
        for (let i = 0; i < 10; i++) {
          const f = (i + 0.5) / 10;
          const dist = 6 + q * 90;
          const sd = i & 1 ? 1 : -1;
          blk(ctx, o.x0 + ca * f * len + nx * sd * dist, o.y0 + sa * f * len + ny * sd * dist, P[4], fl, 2);
        }
      }
    }
  }

  function anchor(o) {
    if (o.owner) return { x: o.owner.x, y: o.owner.y, m: 90 };
    if (o.x0 != null) return { x: (o.x0 + o.x1) * 0.5, y: (o.y0 + o.y1) * 0.5, m: Math.hypot(o.x1 - o.x0, o.y1 - o.y0) * 0.5 + 60 };
    return { x: o.x || 0, y: o.y || 0, m: (o.R || 40) + (o.k === 'comet' ? 360 : 60) };
  }

  function draw(ctx) {
    for (const o of list) {
      const al = o.team && G.Settings && G.Settings.skillAlpha ? G.Settings.skillAlpha() : 1;
      if (!(al > 0)) continue;
      const a = anchor(o);
      if (!sees(a.x, a.y, a.m)) continue;
      ctx.save();
      ctx.globalAlpha *= al;
      try {
        const P = o.P;
        switch (o.k) {
          case 'fork': drawFork(ctx, o, P); break;
          case 'claw': drawClaw(ctx, o, P); break;
          case 'rampage': drawRampage(ctx, o, P); break;
          case 'rslash': drawRSlash(ctx, o, P); break;
          case 'dizzy': drawDizzy(ctx, o, P); break;
          case 'roar': drawRoar(ctx, o, P); break;
          case 'comet': drawComet(ctx, o, P); break;
          case 'shard': drawShard(ctx, o, P); break;
          case 'tail': drawTail(ctx, o, P); break;
          case 'push': drawPush(ctx, o); break;
          case 'frenzy': drawFrenzy(ctx, o, P); break;
          case 'ember': drawEmber(ctx, o, P); break;
          case 'sring': drawSRing(ctx, o, P); break;
          case 'rift': drawRift(ctx, o, P); break;
          case 'dflame': drawDFlame(ctx, o, P); break;
        }
      } catch (e) { /* um VFX não derruba o quadro */ }
      ctx.restore();
    }
  }

  // espiral de chama e escamas da Danza Dragón (uma partícula; o combate pede 3 por lançamento)
  function drawDFlame(ctx, o, P) {
    const u = o.t / o.life;
    const fade = u > 0.78 ? (1 - u) / 0.22 : 1;
    for (let k = 6; k >= 0; k--) {
      const uu = Math.max(0, u - k * 0.03);
      const ang = o.ph + uu * 11;
      const rad = 22 - uu * 5;
      const x = o.x + Math.cos(ang) * rad, y = o.y - 66 * easeOut(uu) + Math.sin(ang) * rad * 0.34;
      if (k === 0) {
        VF.draw(ctx, 'scale', P, x, y, { scale: 0.8, angle: ang + 1.57, alpha: fade, frame: (o.seed & 1) });
        disc(ctx, x, y + 5, 2, P[3], fade * 0.9);
        blk(ctx, x, y + 5, P[4], fade);
      } else {
        blk(ctx, x, y + 5, k < 3 ? P[3] : P[2], fade * (1 - k * 0.14), k < 3 ? 2 : 1);
      }
    }
  }

  // ---------------- estado Ferida (sobre o inimigo) ----------------
  function drawStatusWound(ctx, x, y, time, opt) {
    opt = opt || {};
    const P = PALOF(opt.pal || 'dragon');
    const bh = opt.bodyH || 28, r = opt.r || 14;
    const pulse = 0.72 + 0.28 * Math.sin(time * 6);
    const top = y - bh * 0.86, len = bh * 0.62;
    ctx.save();
    ctx.globalAlpha *= 0.92 * pulse;
    for (let i = -1; i <= 1; i++) {
      const sx = x + i * Math.min(8, r * 0.55);
      for (let k = 0; k < len; k += 1) {
        const f = k / len;
        const px = sx - len * 0.22 + f * len * 0.44 + Math.sin(f * 3) * 0.5;
        const py = top + k;
        const w = f < 0.2 ? 1 : f > 0.8 ? 1 : 2;
        blk(ctx, px, py, P[0], 1, w + 1);
      }
      for (let k = 0; k < len; k += 1) {
        const f = k / len;
        const px = sx - len * 0.22 + f * len * 0.44 + Math.sin(f * 3) * 0.5;
        const py = top + k;
        const w = f < 0.2 ? 1 : f > 0.8 ? 1 : 2;
        blk(ctx, px, py, f > 0.35 && f < 0.7 ? P[4] : P[3], 1, w);
      }
      const drip = (time * 0.9 + i * 0.4) % 1;
      blk(ctx, sx + len * 0.22, top + len + drip * 8, P[3], 1 - drip);
    }
    ctx.restore();
  }

  function clear() { list = []; rampCount = 0; }

  // ---- ligações ----
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, { 'dragon-pulse': drawPulse });
  VF.BEAM_DRAW.dragonflame = dragonFlame;
  VF.drawStatusWound = drawStatusWound;

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSp = fx.sp, baseSlash = fx.slash;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.dragonKeep) clear(); };
  fx.sp = (shape, pal, x, y, o) => {
    if (shape === 'dflame') {
      add({ k: 'dflame', pal, x, y: y + 20, ph: Math.random() * TAU, life: 0.9 });
      return;
    }
    if (shape === 'sring') {                                      // 3 chamadas por lançamento = um anel só, no meio delas
      for (const r of list) if (r.k === 'sring' && r.t < 0.05) {
        r.n++; r.x += (x - r.x) / r.n; r.y += (y - r.y) / r.n;
        return;
      }
      add({ k: 'sring', pal, x, y, life: 0.62, n: 1 });
      return;
    }
    return baseSp(shape, pal, x, y, o);
  };
  fx.slash = (x, y, angle, radius, arc, color, vis) => {
    vis = vis || {};
    if (vis.melee === 'dragonclaw') { dragonClaw(x, y, angle, radius, vis.pal, { crit: !!vis.crit }); return; }
    if (vis.melee === 'dragontail') { dragonTail(x, y, angle, radius, vis.pal, { arc, step: vis.step }); return; }
    if (vis.melee === 'rampage') { rampSlash(x, y, angle, radius, vis.pal, vis, arc); return; }
    return baseSlash(x, y, angle, radius, arc, color, vis);
  };
  fx.dragonSwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, {
    dragonFork, dragonClaw, rampage, dizzy, dragonRoar, dracoComet, dracoShard, dragonTail, dragonPush,
    shed, spaceRift, frenzy, dragonEmber, scaleRing
  });
})();
