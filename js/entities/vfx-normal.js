/* ============ vfx-normal.js — visual dos ataques de tipo Normal ============
 * Carregar DEPOIS de vfx.js, fx.js (e dos outros vfx-*.js). Pixel art em blocos de PX.
 * Ficha: docs/ataques/normal-fichas.md (alternativa A). Todo desenho lê a paleta pelo `pal`
 * do golpe (G.VFX.colors), então skins continuam valendo. `ghost` (aliado no coop) chama as
 * mesmas funções: tudo respeita G.Settings.skillAlpha() quando criado dentro de pushTeamFx().
 *
 * Paletas novas (G.VFX.PAL): anger (vermelho), speed (azul-branco), voice (lilás), swift (amarelo),
 *   doll (pano bege), hyperbeam (laranja), boom (explosão).
 * Formas (G.VFX.SHAPES): anger, doll, soundArc, musicnote, fang, tri, clap, star5, nfist, qstreak
 *   soundArc  frame 0/1/2 = 3/2/1 arcos (a queda com a distância)   fang  frame 0 aberta, 1 fechada
 *   clap      frame 0 afastadas, 1 juntas                          anger frame 0/1 (pulso)
 *
 * Ligações automáticas (sem o gameplay chamar nada):
 *   PROJ_DRAW['hyper-voice']   arcos de onda sonora; a fração k = p.t / p.life decide quantos arcos
 *                              e a transparência. Cada 4º projétil (p.id % 4 === 0) é uma nota.
 *   PROJ_DRAW['swift']         estrela de 5 pontas com rastro arco-íris. Nos primeiros 0,08 s traça um risco
 *                              fino até p.target (se existir). p.small = pedaço menor.
 *   PROJ_DRAW['tri-attack']    triângulo girando. Estado do disparo: p.triState = 0 queima | 1 paralisa |
 *                              2 gela (ou 'b'/'burn', 'q'/'p'/'para', 'c'/'cold'). p.small = pedaço (×0,6).
 *   PROJ_DRAW['retaliate']     punho branco com veia de raiva. p.counter = punho do contra-ataque (menor)
 *   BEAM_DRAW.hyperBeam        feixe laranja/núcleo branco (FX.beam com { beam: 'hyperBeam', pal: 'hyperbeam' } ;
 *                              o FX.beam já solta a poeira das bordas sozinho)
 *   FX.slash com vis.melee: 'tackle' | 'bodyslam' (vis.grit) | 'rapidspin' | 'superfang' | 'fakeout'
 *   FX.sp('drumcue'|'swordcue') (Tambor / Danza Espada sem owner): vira o efeito, 1 por 0,3 s
 *
 * Contrato G.FX.* (o gameplay chama defensivamente: `G.FX.nome && G.FX.nome(...)`). Coordenadas são as do mundo;
 * x,y de golpe = centro do corpo (pl.y - G.LIFT * 0.5), x,y de chão = pés. owner = pl, ou {x, y, bodyH, anim}.
 *   FX.tackleDust(x, y, ang, R)                 toque leve do Placaje (2 nuvens + faísca)
 *   FX.takeDown(x, y, ang, R, arc, opt)         3º golpe/Derribo: estrela grande, 4 nuvens, linhas de choque, tranco.
 *                                               opt.shock = true solta shockWave 60 px à frente (evo)
 *   FX.shockWave(x, y, ang, dist, R)            onda no chão que anda `dist` px (padrão 60) e abre até R (padrão 40)
 *   FX.bodySlam(x, y, ang, R, arc, opt)         meia-lua de poeira + rachaduras. opt.grit 0..7: poeira avermelhada >= 3
 *   FX.gigaImpact(x, y, R, opt)                 Gigaimpacto 360°: aura roxa/laranja, raios, anel no chão, tranco
 *   FX.grit(owner, n, dur)                      veia de raiva na cabeça (Revanche n 0..7). Renovar a cada ~0,25 s; n = 0 não desenha
 *   FX.bang(owner, dur, ch)                     "!" (padrão) ou "?" sobre a cabeça. FX.priority(owner) = bang 0,45 s;
 *                                               FX.stunMark(foe, dur) = bang(foe, dur||0.4); FX.lureMark(foe, dur) = "?" 0,3 s
 *   FX.afterimage(owner, x0, y0, x1, y1, dur)   3 cópias do sprite (pés) ao longo do traço + riscos azuis, 0,2 s
 *   FX.shellSpin(owner|null, opt)               Giro Rápido: anel/casco girando. opt { R, life, x, y }. Renovar a cada tique
 *                                               (vida 0,3 s). Sem owner usa opt.x/opt.y (o centro do corpo)
 *   FX.doll(x, y, opt)                          Sustituto: boneco no chão. opt { dur (3,5), R (64 = raio do estouro), lure (anel que aparece 0,35 s),
 *                                               pop: false desliga o estouro automático }. Devolve { hit(), kill() }:
 *                                               hit() balança o boneco ao ser "atacado"; kill() acaba agora (e estoura)
 *   FX.dollPop(x, y, R)                         estouro de algodão + estrelas (chamado sozinho no fim de FX.doll)
 *   FX.hyperCharge(owner, dur, ang)             carga do Hiperrayo: partículas sugadas, orbe e, no último 0,2 s, a seta
 *                                               da direção escolhida piscando. Chamar de novo atualiza `ang`
 *   FX.prismSplit(x, y, ang, len, width)        os 3 feixes coloridos (vermelho/verde/azul, ±25°) do Rayo Prisma; len padrão 120
 *   FX.beamDust(x, y, ang, len)                 poeira nas bordas (já vem junto com FX.beam hyperBeam)
 *   FX.fangBite(x, y, ang, R, opt)              presas fechando no alvo. opt.pct = true mostra o "−%" amarelo; opt.second = 2ª mordida
 *   FX.fakeOut(x, y, ang, R, arc)               palmas + linhas de impacto (use FX.stunMark nos aturdidos)
 *   FX.selfDestructWindup(owner, dur)           aviso da Explosión (dur 0,35): aura que incha e pisca
 *   FX.explosion(x, y, R, opt)                  clarão + anel de fumaça + brasas + tranco. opt.mini = mini-explosão da cadeia (sem tranco)
 *   FX.swiftLine(x0, y0, x1, y1)                risco fino até o alvo (a Rapidez já faz sozinha via p.target)
 *   FX.triSpark(x, y, state)                    faísca da cor do estado (0 fogo, 1 raio, 2 gelo) no acerto
 *   FX.angerHit(x, y)                           veia de raiva piscando no inimigo atingido pelo Desquite
 *   FX.drum(owner|x, y)                         Tambor: batidas na barriga com anel vermelho
 *   FX.swordsDance(owner, n, dur)               Danza Espada: duas espadas girando (renovar enquanto o buff vive)
 *   FX.normalSwap(list)                         só preview: troca a lista de efeitos de um cartão
 *
 * Campo novo de golpe sugerido: nenhum é lido aqui. Só o sprite do jogador ficaria sem o "pulo" de 4 px do
 * Golpe Cuerpo e o inchaço da Explosión (precisariam de player.js); o visual compensa com a aura.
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
  const TAU = 6.2832;
  const NORM = () => VF.colors('normal');
  const kick = a => { if (G.Camera && G.Camera.kick && !team()) G.Camera.kick(a); };

  Object.assign(VF.PAL, {
    anger:     ['#4a0a0a', '#a01818', '#e83030', '#ff7a6a', '#ffe4de'],
    speed:     ['#2c4a78', '#6a9ae0', '#b4d4ff', '#e6f2ff', '#ffffff'],
    voice:     ['#3e3834', '#8a7aa8', '#c9bde8', '#f3eeff', '#ffffff'],
    swift:     ['#8a5a00', '#d9a100', '#ffd21a', '#fff08a', '#ffffff'],
    doll:      ['#4a3a2a', '#a08a68', '#d8c49a', '#f2e6c8', '#ffffff'],
    hyperbeam: ['#7a1500', '#e8590c', '#ffa030', '#fff0a0', '#ffffff'],
    boom:      ['#5a1000', '#d8400a', '#ff9a30', '#ffe080', '#ffffff']
  });
  const RED = VF.PAL.anger, ORANGE = VF.PAL.boom, SWIFT = VF.PAL.swift;
  const PRISM = [
    ['#5a0808', '#c01818', '#ff5a50', '#ffb8b0', '#ffffff'],
    ['#0a4a14', '#1e9a38', '#58e070', '#b8f8c4', '#ffffff'],
    ['#0a2a7a', '#2058d8', '#5a98ff', '#b8d4ff', '#ffffff']
  ];
  const TRI_COL = ['#ff5a2a', '#ffe030', '#5ae0ff'];      // queima · paralisa · gela
  
  function blk(ctx, x, y, col, a, s) {
    if (!(a > 0)) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * (a > 1 ? 1 : a);
    ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), (s || 1) * PX, (s || 1) * PX);
    ctx.globalAlpha = A;
  }
  function ellRows(ctx, x, y, rx, ry, col, a) {
    if (!(a > 0) || rx < PX) return;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * (a > 1 ? 1 : a);
    ctx.fillStyle = col;
    const row = ry < 7 ? PX : PX * 2;
    for (let j = -ry; j <= ry; j += row) {
      const w = rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.01)));
      ctx.fillRect(snap(x - w), snap(y + j), snap(w * 2) + PX, row);
    }
    ctx.globalAlpha = A;
  }
  function lowRing(ctx, x, y, r, col, a, sq) {
    if (!(a > 0) || r < 4) return;
    const n = Math.max(8, Math.ceil(r * TAU / (PX * 2.2)));
    for (let i = 0; i < n; i++) {
      const ang = i / n * TAU;
      blk(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * (sq || 0.42), col, a);
    }
  }
  function puff(ctx, x, y, r, P, a) {
    if (!(a > 0) || r < 2) return;
    ellRows(ctx, x, y, r, r * 0.8, P[2], a);
    ellRows(ctx, x - r * 0.18, y - r * 0.2, r * 0.68, r * 0.52, P[3], a);
    if (r > 6) ellRows(ctx, x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.2, P[4], a * 0.9);
  }
  function chipField(n) {
    const a = new Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = (i + 0.35) / n * TAU; a[i * 2 + 1] = 0.62 + (i % 3) * 0.2; }
    return a;
  }
  const bodyH = o => (o && o.bodyH) || 28;

  // ---------------- formas ----------------
  Object.assign(VF.SHAPES, {
    // veia de raiva: quatro L virados para o centro; o quadro 1 abre 1 px (pulso)
    anger: { w: 11, h: 11, frames: 2, proto: { name: 'Veia de raiva', pal: 'anger', uses: 'Revancha, Desquite' }, gen(P, f) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const cx = 5 + sx * (2 + f), cy = 5 + sy * (2 + f);
        P.set(cx, cy, 'w');
        for (let i = 1; i <= 2; i++) { P.set(cx + sx * i, cy, i === 1 ? 'l' : 'm'); P.set(cx, cy + sy * i, i === 1 ? 'l' : 'm'); }
      }
      P.outline();
    } },
    // boneco do Substitute: pano bege, olhos de botão, costura
    doll: { w: 13, h: 16, frames: 2, proto: { name: 'Boneco', pal: 'doll', uses: 'Sustituto' }, gen(P, f) {
      P.fill((x, y) => {
        const hd = Math.hypot(x - 6, y - 5);
        if (hd < 4.6) return hd > 3.5 ? 'm' : (x < 5 && y < 5 ? 'w' : 'l');
        if (y >= 9 && y <= 14) {
          const hw = 3.2 + (y - 9) * 0.28;
          if (Math.abs(x - 6) > hw) return null;
          return Math.abs(x - 6) > hw - 1 ? 'm' : (x < 6 ? 'l' : 'l');
        }
        return null;
      });
      // braços e pés
      const arm = f ? 1 : 0;
      P.line(2, 10, 0, 9 + arm * 2, 'm', 1, 'd'); P.line(10, 10, 12, 9 + arm * 2, 'm', 1, 'd');
      P.set(4, 15, 'm'); P.set(8, 15, 'm');
      // olhos de botão, costura da boca e do corpo
      P.set(4, 4, 'd'); P.set(8, 4, 'd'); P.set(5, 7, 'd'); P.set(6, 7, 'd'); P.set(7, 7, 'd');
      for (let y = 10; y <= 14; y += 2) P.set(6, y, 'd');
      P.set(6, 1, 'w'); P.set(5, 1, 'l');
      P.outline();
    } },
    // arcos de onda sonora virados para a direita; o quadro dita quantos restam
    soundArc: { w: 13, h: 17, frames: 3, dir: true, proto: { name: 'Arco sonoro', pal: 'voice', uses: 'Vozarrón' }, gen(P, f) {
      const rs = [3.2, 6.2, 9.2];
      const n = 3 - f;
      for (let i = 0; i < n; i++) {
        const k = i + (f ? 0 : 0);
        const r = rs[i], span = 0.95 - i * 0.12;
        P.arc(1, 8, r, -span, span, i === 0 ? 'w' : i === 1 ? 'l' : 'm');
        P.arc(1, 8, r + 0.9, -span * 0.85, span * 0.85, i === 0 ? 'l' : 'd');
      }
    } },
    // dois incisivos: aberta (0) e fechada (1). Aponta para a direita.
    fang: { w: 15, h: 17, frames: 2, dir: true, proto: { name: 'Presas', pal: 'normal', uses: 'Superdiente' }, gen(P, f) {
      const dy = f ? 3 : 0;
      for (let x = 2; x <= 12; x++) { P.set(x, 0 + dy, 'm'); P.set(x, 16 - dy, 'm'); }
      // dois incisivos de cima (compridos, afinando) e dois de baixo (curtos)
      for (const cx of [4, 10]) {
        for (let k = 0; k < 8; k++) {
          const hw = 1.9 - k * 0.22;
          for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) P.set(x, 1 + k + dy, x <= cx - 1 && k < 6 ? 'w' : 'l');
          if (k === 7) P.set(cx, 1 + k + dy, 'w');
        }
        for (let k = 0; k < 5; k++) {
          const hw = 1.6 - k * 0.28;
          for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) P.set(x, 15 - k - dy, x <= cx - 1 ? 'w' : 'l');
        }
      }
      P.outline();
    } },
    // triângulo (sem núcleo de cor: o projétil pinta o estado por cima)
    tri: { w: 15, h: 14, proto: { name: 'Triângulo', pal: 'normal', uses: 'Triataque' }, gen(P) {
      const v = [[7, 1], [1, 12], [13, 12]];
      for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3]; P.line(a[0], a[1], b[0], b[1], 'l', 1, 'm'); }
      P.fill((x, y) => Math.hypot(x - 7, y - 8) < 2 ? 'w' : null);
      for (const [x, y] of v) P.set(x, y, 'w');
      P.outline();
    } },
    // palmas: afastadas (0) e juntas (1). Aponta para a direita (uma mão em cima, outra embaixo).
    clap: { w: 15, h: 13, frames: 2, dir: true, proto: { name: 'Palmas', pal: 'normal', uses: 'Sorpresa' }, gen(P, f) {
      const yOff = f ? 3 : 0;
      for (const side of [-1, 1]) {
        const cy = 6 + side * (4 - yOff);
        P.fill((x, y) => {
          const dx = (x - 6) / 5.2, dy = (y - cy) / 2.4;
          const d = dx * dx + dy * dy;
          if (d > 1) return null;
          return d > 0.62 ? 'm' : (y < cy ? 'w' : 'l');
        });
        for (let i = 0; i < 3; i++) P.set(10 + i, cy + (i - 1) * (side > 0 ? 1 : -1) * 0, 'l');
      }
      if (f) { P.set(13, 6, 'w'); P.set(14, 6, 'w'); P.set(13, 2, 'w'); P.set(13, 10, 'w'); }
      P.outline();
    } },
    // estrela de cinco pontas, gira
    star5: { w: 15, h: 15, spin: true, proto: { name: 'Estrela de 5 pontas', pal: 'swift', uses: 'Rapidez' }, gen(P) {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.1 : 7;
        pts.push([7 + Math.cos(a) * r, 7 + Math.sin(a) * r]);
      }
      const inside = (x, y) => {
        let c = false;
        for (let i = 0, j = 9; i < 10; j = i++) {
          const a = pts[i], b = pts[j];
          if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
        }
        return c;
      };
      P.fill((x, y) => {
        if (!inside(x, y)) return null;
        const d = Math.hypot(x - 7, y - 7);
        return d < 2 ? 'w' : d < 4.2 ? 'l' : 'm';
      });
      P.outline();
    } },
    // punho do Desquite: branco, nós marcados
    nfist: { w: 13, h: 11, dir: true, proto: { name: 'Punho', pal: 'normal', uses: 'Desquite' }, gen(P) {
      P.fill((x, y) => {
        if (x < 1 || x > 10 || y < 1 || y > 9) return null;
        const corner = (x === 1 || x === 10) && (y === 1 || y === 9);
        if (corner) return null;
        if (x >= 9) return y % 2 ? 'w' : 'l';
        return y < 4 ? 'w' : y < 7 ? 'l' : 'm';
      });
      for (const y of [3, 5, 7]) P.set(10, y, 'm');
      P.line(0, 3, 1, 3, 'm'); P.line(0, 7, 1, 7, 'm');
      P.outline();
    } },
    // colcheia (nota musical) das notas soltas do Vozarrón. Sem direção: fica em pé
    musicnote: { w: 9, h: 12, proto: { name: 'Nota musical', pal: 'voice', uses: 'Vozarrón' }, gen(P) {
      P.fill((x, y) => (Math.hypot(x - 2.5, y - 9.5) < 2.3 ? (x < 2.5 && y < 9.5 ? 'w' : 'l') : null));
      for (let y = 1; y <= 9; y++) P.set(4, y, 'w');
      P.set(5, 1, 'l'); P.set(6, 2, 'l'); P.set(7, 3, 'm'); P.set(7, 4, 'm'); P.set(6, 5, 'l');
      P.outline();
    } },
    // traço fino do Ataque Rápido (mais fino que o streak genérico)
    qstreak: { w: 17, h: 3, dir: true, proto: { name: 'Traço rápido', pal: 'speed', uses: 'Ataque Rápido' }, gen(P) {
      for (let x = 0; x < 17; x++) P.set(x, 1, x < 5 ? 'm' : x < 11 ? 'l' : 'w');
      for (let x = 9; x < 15; x++) { P.set(x, 0, 'm'); P.set(x, 2, 'm'); }
    } }
  });

  // ---------------- lista de efeitos ----------------
  let list = [];
  const keyed = new Map();      // (kind|owner) -> efeito; só para track

  function add(o) {
    if (list.length >= 90) list.shift();
    o.t = 0;
    o.team = team();
    o.seed = o.seed || ((Math.random() * 997) | 0);
    list.push(o);
    return o;
  }
  function track(k, owner, patch, life) {
    for (const o of list) if (o.k === k && o.owner === owner) {
      o.t = 0; o.life = life;
      if (patch) Object.assign(o, patch);
      return o;
    }
    return add(Object.assign({ k, owner, life }, patch));
  }
  // nuvens: [ang, vel, tamanho]
  function puffField(n, ang, arc, vel, size) {
    const a = new Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = n === 1 ? ang : ang - arc / 2 + arc * (i / (n - 1));
      a[i * 3 + 1] = vel * (0.75 + (i % 3) * 0.18);
      a[i * 3 + 2] = size * (0.8 + (i % 2) * 0.35);
    }
    return a;
  }
  const front = (x, y, ang, d) => [x + Math.cos(ang) * d, y + Math.sin(ang) * d];

  // ---- Placaje ----
  function tackleDust(x, y, ang, R) {
    R = R || 48;
    const f = front(x, y, ang, R * 0.65);
    G.FX.sp('impact', 'normal', f[0], f[1], { life: 0.16, scale: 1, frameRate: 12, fade: false });
    return add({ k: 'puffs', x: f[0], y: f[1] + 8, pf: puffField(2, ang + Math.PI / 2, 2.6, 18, 5), life: 0.36, rise: 8 });
  }
  function takeDown(x, y, ang, R, arc, opt) {
    R = R || 48; arc = arc || 1.7;
    const f = front(x, y, ang, R * 0.7);
    G.FX.sp('impact', 'normal', f[0], f[1], { life: 0.26, scale: 2.4, frameRate: 12, fade: false });
    add({ k: 'rays', x, y, ang, R, arc, life: 0.28 });
    add({ k: 'puffs', x: f[0], y: f[1] + 8, pf: puffField(lowFx() ? 3 : 4, ang + Math.PI / 2, Math.PI * 1.2, 30, 8), life: 0.46, rise: 10 });
    kick(0.16);
    if (opt && opt.shock) shockWave(x, y, ang, 60, 40);
  }
  function shockWave(x, y, ang, dist, R) {
    return add({ k: 'wave', x, y: y + 8, ang, dist: dist || 60, R: R || 40, life: 0.4 });
  }
  function bodySlam(x, y, ang, R, arc, opt) {
    R = R || 46; arc = arc || 2.2;
    const grit = clamp((opt && opt.grit) | 0, 0, 7);
    const f = front(x, y, ang, R * 0.7);
    G.FX.sp('impact', 'normal', f[0], f[1], { life: 0.22, scale: 2.1, frameRate: 12, fade: false });
    add({
      k: 'slam', x, y: y + 9, ang, R, arc, grit, life: 0.55,
      pf: puffField(lowFx() ? 5 : 8, ang, arc, 18, 7)
    });
    kick(0.14 + grit * 0.02);
  }
  function gigaImpact(x, y, R, opt) {
    R = R || 70;
    G.FX.sp('impact', 'normal', x, y, { life: 0.3, scale: 3.4, frameRate: 12, fade: false });
    kick(0.38);
    return add({ k: 'giga', x, y: y + 8, R, life: 0.6, chips: chipField(lowFx() ? 8 : 14) });
  }

  // ---- Revanche ----
  function grit(owner, n, dur) {
    if (!owner) return null;
    n = clamp(n | 0, 0, 7);
    if (!n) return null;
    return track('vein', owner, { n }, dur || 0.3);
  }
  function bang(owner, dur, ch) {
    if (!owner) return null;
    return track('bang' + (ch || '!'), owner, { ch: ch || '!' }, dur || 0.4);
  }
  const priority = owner => bang(owner, 0.45, '!');
  const stunMark = (foe, dur) => bang(foe, dur || 0.4, '!');
  const lureMark = (foe, dur) => bang(foe, dur || 0.3, '?');

  // ---- Ataque Rápido ----
  function afterimage(owner, x0, y0, x1, y1, dur) {
    if (!owner) return null;
    return add({ k: 'after', owner, x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: dur || 0.2 });
  }

  // ---- Giro Rápido ----
  function shellSpin(owner, opt) {
    opt = opt || {};
    if (owner) return track('shell', owner, { R: opt.R || 50 }, opt.life || 0.3);
    const x = opt.x || 0, y = opt.y || 0;
    for (const o of list) if (o.k === 'shell' && !o.owner && Math.hypot(o.x - x, o.y - y) < 40) {
      o.t = 0; o.x = x; o.y = y; o.life = opt.life || 0.3; if (opt.R) o.R = opt.R; return o;
    }
    return add({ k: 'shell', x, y, R: opt.R || 50, life: opt.life || 0.3 });
  }

  // ---- Sustituto ----
  function doll(x, y, opt) {
    opt = opt || {};
    const o = add({
      k: 'doll', x, y, life: opt.dur || 3.5, R: opt.R || 64, lure: opt.lure || 0, pop: opt.pop !== false, wob: 0
    });
    return {
      hit() { o.wob = 0.3; },
      kill() { o.t = o.life; },
      get alive() { return o.t < o.life; }
    };
  }
  function dollPop(x, y, R) {
    kick(0.12);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.4;
      G.FX.sp('star5', 'swift', x + Math.cos(a) * 6, y - 12 + Math.sin(a) * 4, {
        vx: Math.cos(a) * 110, vy: Math.sin(a) * 70 - 40, life: 0.5, scale: 0.9, spin: 6, grav: 80
      });
    }
    const r = R || 64;
    add({ k: 'puffs', x, y: y - 8, pf: puffField(lowFx() ? 4 : 6, 0.5, TAU * 0.85, r * 0.38, 12), life: 0.6, rise: 12, cotton: true });
    return add({ k: 'puffs', x, y: y - 8, pf: puffField(lowFx() ? 5 : 9, 0, TAU * 0.9, r * 0.8, 13), life: 0.6, rise: 16, cotton: true });
  }

  // ---- Hiperrayo ----
  function hyperCharge(owner, dur, ang) {
    if (!owner) return null;
    return track('hch', owner, { ang: ang || 0, dur: dur || 0.75 }, (dur || 0.75) + 0.05);
  }
  function prismSplit(x, y, ang, len, width) {
    return add({ k: 'prism', x, y, ang: ang || 0, len: len || 120, width: width || 20, life: 0.34 });
  }
  function beamDust(x, y, ang, len) {
    len = len || 200;
    const n = lowFx() ? 6 : 12, pf = new Array(n * 3);
    for (let i = 0; i < n; i++) { pf[i * 3] = (0.1 + 0.85 * ((i + H(i, 1, 9) * 0.6) / n)) * len; pf[i * 3 + 1] = i & 1 ? 1 : -1; pf[i * 3 + 2] = 4 + (i % 3) * 2; }
    return add({ k: 'edust', x, y, ang, len, pf, life: 0.55 });
  }

  // ---- novos ----
  function fangBite(x, y, ang, R, opt) {
    opt = opt || {};
    const f = front(x, y, ang, (R || 40) * 0.8);
    if (opt.pct) G.FX.dmgText(f[0], f[1] - 26, '−%', '#ffe14d');
    return add({ k: 'bite', x: f[0], y: f[1], ang, second: !!opt.second, life: 0.4, chips: chipField(lowFx() ? 4 : 6) });
  }
  function fakeOut(x, y, ang, R, arc) {
    kick(0.1);
    return add({ k: 'fclap', x, y, ang, R: R || 80, arc: arc || 1.8, life: 0.34 });
  }
  function selfDestructWindup(owner, dur) {
    dur = dur || 0.35;
    if (owner && owner.x != null && !owner.anim && owner.bodyH == null) return add({ k: 'windup', x: owner.x, y: owner.y, life: dur });
    return track('windup', owner, {}, dur);
  }
  function explosion(x, y, R, opt) {
    const mini = !!(opt && opt.mini);
    R = R || 120;
    if (!mini) kick(0.55);
    return add({ k: 'boom', x, y: y + 6, R, mini, life: mini ? 0.34 : 0.62, chips: chipField(mini ? 5 : (lowFx() ? 8 : 14)) });
  }
  function swiftLine(x0, y0, x1, y1) { return add({ k: 'sline', x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, life: 0.12 }); }
  function triSpark(x, y, state) {
    const s = triState(state);
    if (G.FX.burst) G.FX.burst(x, y, TRI_COL[s], lowFx() ? 4 : 8, 80);
    return add({ k: 'tspark', x, y, s, life: 0.3 });
  }
  function angerHit(x, y) {
    G.FX.sp('anger', 'anger', x, y - 24, { life: 0.4, scale: 1.9, frameRate: 9, fade: false });
  }
  function drum(a, b) {
    if (typeof a === 'number') return add({ k: 'drum', x: a, y: b, life: 0.6 });
    if (!a) return null;
    return add({ k: 'drum', owner: a, life: 0.6 });
  }
  function swordsDance(owner, n, dur) {
    if (!owner) return null;
    return track('swords', owner, { n: clamp(n | 0, 1, 7) }, dur || 0.4);
  }
  function triState(s) {
    if (s === 1 || s === 'q' || s === 'p' || s === 'para' || s === 'paralysis') return 1;
    if (s === 2 || s === 'c' || s === 'cold' || s === 'freeze') return 2;
    return 0;
  }

  // ---------------- atualização ----------------
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      o.t += dt;
      if (o.wob > 0) o.wob -= dt;
      if (o.k === 'doll' && o.t >= o.life && !o.popped) {
        o.popped = true;
        if (o.pop) dollPop(o.x, o.y, o.R);
      }
      if (o.t >= o.life) list.splice(i, 1);
    }
  }

  // ---------------- desenho dos efeitos ----------------
  function drawPuffs(ctx, o, P) {
    const u = o.t / o.life;
    const col = o.cotton ? VF.PAL.doll : P;
    const n = o.pf.length / 3;
    for (let i = 0; i < n; i++) {
      const a = o.pf[i * 3], v = o.pf[i * 3 + 1], s = o.pf[i * 3 + 2];
      const d = v * easeOut(u);
      puff(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.55 - u * (o.rise || 0), s * (0.55 + 0.7 * u), col, (1 - u) * 0.95);
    }
  }
  function drawRays(ctx, o, P) {
    const u = o.t / o.life, fade = 1 - u;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = o.ang - o.arc / 2 + o.arc * (i + 0.5) / n;
      const r0 = o.R * (0.3 + 0.7 * easeOut(u));
      for (let k = 0; k < 5; k++) {
        const r = r0 + k * PX * 1.6;
        blk(ctx, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, k < 2 ? P[4] : P[2], fade * (1 - k * 0.12), k === 0 ? 2 : 1);
      }
    }
  }
  function drawWave(ctx, o, P) {
    const u = o.t / o.life, fade = 1 - u;
    const cx = o.x + Math.cos(o.ang) * o.dist * easeOut(u * 1.3);
    const cy = o.y + Math.sin(o.ang) * o.dist * easeOut(u * 1.3) * 0.6;
    const r = o.R * (0.35 + 0.65 * easeOut(u));
    lowRing(ctx, cx, cy, r, P[4], fade);
    lowRing(ctx, cx, cy, r * 0.7, P[2], fade * 0.8);
    ellRows(ctx, cx, cy, r * 0.5, r * 0.2, P[3], fade * 0.3);
  }
  const REDDUST = ['#3a1410', '#8a3a2a', '#c4705a', '#ecb09c', '#ffe4d8'];
  function drawSlam(ctx, o, P) {
    const u = o.t / o.life;
    const col = o.grit >= 3 ? REDDUST : P;
    const n = o.pf.length / 3;
    for (let i = 0; i < n; i++) {
      const a = o.pf[i * 3], s = o.pf[i * 3 + 2];
      const d = o.R * (0.55 + 0.4 * easeOut(u * 1.5));
      puff(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.5 - u * 6, s * (0.6 + 0.7 * u), col, (1 - u) * 0.95);
    }
    // rachaduras: três linhas quebradas saindo do ponto de impacto
    const f = c01(u * 3);
    const fade = u < 0.6 ? 1 : (1 - u) / 0.4;
    const cx = o.x + Math.cos(o.ang) * o.R * 0.55, cy = o.y + Math.sin(o.ang) * o.R * 0.55 * 0.6;
    for (let c = 0; c < 3; c++) {
      let px = cx, py = cy;
      const base = o.ang + (c - 1) * 0.75;
      const segs = Math.ceil(5 * f);
      for (let s = 0; s < segs; s++) {
        const a = base + (H(c, s, o.seed) - 0.5) * 1.0;
        for (let k = 0; k < 3; k++) {
          px += Math.cos(a) * PX * 1.4; py += Math.sin(a) * PX * 0.85;
          blk(ctx, px, py, P[0], fade * 0.9);
        }
      }
    }
  }
  const GIGA_P = ['#2a0a4a', '#6a2ab0', '#a05ae8', '#d8a8ff', '#ffffff'];
  function drawGiga(ctx, o) {
    const u = o.t / o.life, fade = 1 - u;
    const R = o.R;
    if (u < 0.22) {
      const e = easeOut(u / 0.22);
      ellRows(ctx, o.x, o.y - 6, R * (0.5 + 0.5 * e), R * 0.5 * (0.5 + 0.5 * e), '#ffffff', 0.55 * (1 - u / 0.22) + 0.15);
    }
    ellRows(ctx, o.x, o.y - 4, R * 0.78 * easeOut(u * 1.6), R * 0.38 * easeOut(u * 1.6), GIGA_P[1], fade * 0.32);
    ellRows(ctx, o.x, o.y - 4, R * 0.5 * easeOut(u * 1.6), R * 0.24 * easeOut(u * 1.6), '#ff9a30', fade * 0.36);
    lowRing(ctx, o.x, o.y, R * easeOut(u * 1.3), GIGA_P[4], fade);
    lowRing(ctx, o.x, o.y, R * 0.86 * easeOut(u * 1.3), '#ff9a30', fade * 0.9);
    lowRing(ctx, o.x, o.y, R * 0.7 * easeOut(u * 1.3), GIGA_P[2], fade * 0.8);
    // raios do anime
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + 0.2;
      const r0 = R * (0.2 + 0.8 * easeOut(u * 1.4));
      for (let k = 0; k < 5; k++) {
        const r = r0 - k * PX * 1.8;
        if (r < 6) break;
        blk(ctx, o.x + Math.cos(a) * r, o.y - 4 + Math.sin(a) * r * 0.5, i & 1 ? '#ff9a30' : GIGA_P[3], fade * (1 - k * 0.15), k ? 1 : 2);
      }
    }
    paintChips(ctx, o, GIGA_P, R);
  }
  function paintChips(ctx, o, P, reach) {
    if (!o.chips) return;
    const u = o.t / o.life, fade = 1 - u;
    const n = o.chips.length >> 1;
    for (let i = 0; i < n; i++) {
      const a = o.chips[i * 2], sp = o.chips[i * 2 + 1];
      const d = reach * 0.9 * easeOut(u) * sp;
      const x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d * 0.45 + u * u * 40 - 6;
      blk(ctx, x, y, i % 3 === 0 ? P[4] : i % 3 === 1 ? P[3] : P[2], fade, 2);
    }
  }
  function drawVein(ctx, o) {
    const ow = o.owner;
    if (!ow || ow.dead || o.n <= 0) return;
    const now = performance.now() / 1000;
    const f = ((now * (3 + o.n * 1.3)) | 0) & 1;
    const sc = (0.85 + o.n * 0.11) * (1 + 0.1 * Math.sin(now * (6 + o.n * 2)));
    VF.draw(ctx, 'anger', 'anger', ow.x + 9 + o.n, ow.y - bodyH(ow) - 2, { scale: sc, frame: f });
  }
  const GLYPH = {
    '!': ['11', '11', '11', '11', '00', '11'],
    '?': ['0110', '1001', '0001', '0010', '0000', '0010']
  };
  function drawBang(ctx, o) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const g = GLYPH[o.ch] || GLYPH['!'];
    const u = o.t / o.life;
    const bob = Math.sin(u * 9) * 1.5 - easeOut(u * 3) * 4;
    const gw = g[0].length, cx = ow.x - gw * PX, top = ow.y - bodyH(ow) - 22 + bob;
    const a = u < 0.8 ? 1 : (1 - u) / 0.2;
    for (const [dx, dy] of [[-PX, 0], [PX, 0], [0, -PX], [0, PX]]) {
      for (let y = 0; y < g.length; y++) for (let x = 0; x < gw; x++) {
        if (g[y][x] === '1') blk(ctx, cx + x * PX * 2 + dx, top + y * PX * 2 + dy, '#3a1a00', a, 2);
      }
    }
    for (let y = 0; y < g.length; y++) for (let x = 0; x < gw; x++) {
      if (g[y][x] === '1') blk(ctx, cx + x * PX * 2, top + y * PX * 2, y < 2 ? SWIFT[4] : SWIFT[3], a, 2);
    }
  }
  function drawAfter(ctx, o, P) {
    const ow = o.owner;
    const SP = VF.PAL.speed;
    const dx = o.x1 - o.x0, dy = o.y1 - o.y0;
    const len = Math.hypot(dx, dy) || 1;
    const fadeAll = 1 - o.t / o.life;
    for (let l = -1; l <= 1; l += 2) {
      for (let d = 0; d < len; d += PX * 2) {
        if (H((d / PX) | 0, l, o.seed) > 0.62) continue;
        blk(ctx, o.x0 + dx * d / len, o.y0 + dy * d / len - 10 + l * 8, d % 12 < 6 ? SP[4] : SP[2], fadeAll * 0.8, 1);
      }
    }
    for (let i = 0; i < 3; i++) {
      const f = (i + 1) / 4;
      const x = o.x0 + dx * f, y = o.y0 + dy * f;
      const a = clamp(1 - (o.t - i * 0.025) / (o.life * 0.85), 0, 1) * 0.42;
      if (!(a > 0)) continue;
      let ok = false;
      if (ow && ow.anim && ow.anim.draw) {
        try { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; ow.anim.draw(ctx, x, y, { alpha: a * 0.8 }); ctx.globalCompositeOperation = op; ok = true; } catch (e) { ok = false; }
      }
      if (!ok) ellRows(ctx, x, y - 14, 10, 14, SP[2], a);
    }
  }
  function drawShell(ctx, o, P) {
    const ow = o.owner;
    let cx = o.x, cy = o.y;
    if (ow) { cx = ow.x; cy = ow.y - 12; }
    if (ow && ow.dead) return;
    const R = clamp((o.R || 50) * 0.62, 26, 46);
    const now = performance.now() / 1000;
    const spin = now * 11 + o.seed;
    lowRing(ctx, cx, cy + 6, R * 1.04, P[2], 0.35, 0.42);
    for (let arm = 0; arm < 3; arm++) {
      const a0 = spin + arm * TAU / 3;
      for (let j = 0; j < 14; j++) {
        const a = a0 - j * 0.1;
        const col = j < 3 ? P[4] : j < 8 ? P[3] : P[2];
        const al = 1 - j * 0.06;
        blk(ctx, cx + Math.cos(a) * R, cy + 6 + Math.sin(a) * R * 0.42, col, al, j < 5 ? 2 : 1);
        blk(ctx, cx + Math.cos(a) * R * 0.74, cy + 6 + Math.sin(a) * R * 0.31, P[3], al * 0.7, j < 3 ? 2 : 1);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = H(i, (now * 14) | 0, o.seed) * TAU, r = R * (0.7 + 0.5 * H(i, 3, o.seed));
      blk(ctx, cx + Math.cos(a) * r, cy + 14 + Math.sin(a) * r * 0.3 - (now * 40 + i * 5) % 8, P[3], 0.7);
    }
  }
  function drawDoll(ctx, o) {
    const u = o.t / o.life;
    const left = o.life - o.t;
    const D = VF.PAL.doll;
    let sc = 1.2, alpha = 1;
    if (left < 0.5) {
      const k = 1 - left / 0.5;
      sc *= 1 + 0.3 * k * k;
      alpha = ((o.t * 14) | 0) & 1 ? 0.55 : 1;
    }
    const wob = o.wob > 0 ? Math.sin(o.wob * 60) * 2.5 : 0;
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * 0.3;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(o.x, o.y, 12 * sc, 4 * sc, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = A;
    if (o.lure && o.t < 0.35) lowRing(ctx, o.x, o.y, o.lure * easeOut(o.t / 0.3), D[3], 1 - o.t / 0.35, 0.5);
    const f = (o.wob > 0 && ((o.t * 20) | 0) & 1) ? 1 : 0;
    VF.draw(ctx, 'doll', 'doll', o.x + wob, o.y - 17 * sc + 2, { scale: sc, frame: f, alpha });
  }
  function drawHCharge(ctx, o, P) {
    const ow = o.owner;
    if (!ow || ow.dead) return;
    const now = performance.now() / 1000;
    const u = c01(o.t / o.dur);
    const mx = ow.x + Math.cos(o.ang) * 26, my = ow.y - 14 + Math.sin(o.ang) * 14;
    for (let i = 0; i < 12; i++) {
      const p = (u * 3 + i / 12 + H(i, 4, o.seed) * 0.3) % 1;
      const a = H(i, 1, o.seed) * TAU, d = 44 * (1 - p);
      blk(ctx, mx + Math.cos(a) * d, my + Math.sin(a) * d * 0.8, p > 0.6 ? P[4] : P[3], p, p > 0.7 ? 2 : 1);
    }
    const r = 3 + 11 * easeOut(u);
    ellRows(ctx, mx, my, r + 2, r + 2, P[1], 0.7);
    ellRows(ctx, mx, my, r, r, P[2], 0.9);
    ellRows(ctx, mx, my, r * 0.6, r * 0.6, P[3], 1);
    ellRows(ctx, mx, my, r * 0.3, r * 0.3, P[4], 1);
    if (o.dur - o.t < 0.22 && ((now * 22) | 0) % 2 === 0) {
      const ca = Math.cos(o.ang), sa = Math.sin(o.ang);
      for (let d = 36; d <= 62; d += PX * 2) blk(ctx, ow.x + ca * d, ow.y - 14 + sa * d * 0.9, P[4], 1);
      for (const s of [-1, 1]) for (let k = 1; k <= 4; k++) {
        const bx = ow.x + ca * (62 - k * 3) - sa * s * k * 3, by = ow.y - 14 + (sa * (62 - k * 3) + ca * s * k * 3) * 0.9;
        blk(ctx, bx, by, P[3], 1);
      }
    }
  }
  // corpo de um feixe laranja/colorido; desenhado no espaço rotacionado do ctx (0,0 = boca)
  function paintBeam(ctx, len, hw0, P, now, seed, k) {
    const seg = PX * 2;
    for (let d = 0; d < len; d += seg) {
      const t = d / len;
      const mouth = t < 0.08 ? 1 + (0.08 - t) / 0.08 * 0.35 : 1;
      const tip = t > 0.92 ? 1 - (t - 0.92) / 0.08 * 0.5 : 1;
      const pulse = 0.88 + 0.12 * Math.sin(d * 0.08 - now * 40 + seed);
      const h = Math.max(PX, hw0 * mouth * tip * pulse * (0.72 + 0.28 * k));
      const edge = (H((d / PX) | 0, 2, seed | 0) - 0.5) * PX;
      for (let y = -h; y <= h; y += PX) {
        const r = Math.abs(y) / h;
        ctx.fillStyle = r > 0.9 ? P[0] : r > 0.66 ? P[1] : r > 0.4 ? P[2] : r > 0.18 ? P[3] : P[4];
        ctx.fillRect(d, snap(y + (r > 0.7 ? edge : 0)), seg, PX);
      }
    }
    ctx.fillStyle = P[4];
    for (let i = 0; i < 5; i++) {
      const d = (now * 520 + i * len / 5) % len;
      const y = (H(i, (now * 20) | 0, seed | 0) - 0.5) * hw0 * 1.3;
      ctx.fillRect(snap(d), snap(y), PX * 3, PX);
    }
  }
  function hyperBeamDraw(ctx, b, P, now, k) {
    if ((b.len || 0) < PX) return;
    paintBeam(ctx, b.len, Math.max(PX * 3, (b.width || 44) * 0.5), P, now, b.seed || 0, k == null ? 1 : k);
  }
  function drawPrism(ctx, o) {
    const u = o.t / o.life, k = 1 - u;
    const now = performance.now() / 1000;
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(snap(o.x), snap(o.y));
      ctx.rotate(Math.round((o.ang + i * 0.436) / (Math.PI / 16)) * (Math.PI / 16));
      ctx.globalAlpha *= clamp(k * 1.6, 0, 1);
      paintBeam(ctx, o.len * easeOut(u * 5 + 0.3), Math.max(PX * 2, o.width * 0.5), PRISM[i + 1], now, o.seed + i, k);
      ctx.restore();
    }
  }
  function drawEdust(ctx, o, P) {
    const u = o.t / o.life;
    const ca = Math.cos(o.ang), sa = Math.sin(o.ang), nx = -sa, ny = ca;
    const n = o.pf.length / 3;
    for (let i = 0; i < n; i++) {
      const d = o.pf[i * 3], side = o.pf[i * 3 + 1], s = o.pf[i * 3 + 2];
      const out = 10 + 22 * easeOut(u);
      puff(ctx, o.x + ca * d + nx * side * out, o.y + sa * d + ny * side * out * 0.8 - u * 6, s * (0.6 + 0.7 * u), P, (1 - u) * 0.85);
    }
  }
  function drawBite(ctx, o, P) {
    const u = o.t / o.life;
    const closed = u > 0.28;
    const fade = u < 0.7 ? 1 : (1 - u) / 0.3;
    const sc = 1.25 * (closed ? 1 : 1.1);
    VF.draw(ctx, 'fang', 'normal', o.x, o.y, { angle: o.ang, scale: sc, frame: closed ? 1 : 0, alpha: fade });
    if (closed) {
      const e = (u - 0.28) / 0.72;
      ellRows(ctx, o.x, o.y, 10 * (1 - e) + 3, 8 * (1 - e) + 2, P[4], (1 - e) * 0.75);
      paintChips(ctx, { x: o.x, y: o.y, t: (u - 0.28) * 0.5, life: 0.4, chips: o.chips }, P, 30);
    }
  }
  function drawFclap(ctx, o, P) {
    const u = o.t / o.life;
    const f = front(o.x, o.y, o.ang, o.R * 0.5);
    const fade = u < 0.6 ? 1 : (1 - u) / 0.4;
    VF.draw(ctx, 'clap', 'normal', f[0], f[1], { angle: o.ang, scale: 2, frame: u < 0.28 ? 0 : 1, alpha: fade });
    if (u >= 0.28) {
      const e = (u - 0.28) / 0.72;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU + 0.15;
        const r0 = 12 + e * 34;
        for (let k = 0; k < 3; k++) blk(ctx, f[0] + Math.cos(a) * (r0 + k * PX * 1.5), f[1] + Math.sin(a) * (r0 + k * PX * 1.5), k ? P[3] : P[4], (1 - e) * (1 - k * 0.2), k ? 1 : 2);
      }
      lowRing(ctx, f[0], f[1], 8 + e * 26, P[4], (1 - e) * 0.9, 0.8);
    }
  }
  function drawWindup(ctx, o, P) {
    const ow = o.owner;
    if (ow && ow.dead) return;
    const cx = ow ? ow.x : o.x, cy = (ow ? ow.y : o.y) - 14;
    const u = c01(o.t / o.life);
    const hot = ((o.t * 16) | 0) & 1;
    const r = 14 + 16 * easeOut(u);
    ellRows(ctx, cx, cy, r, r * 1.1, hot ? '#ffffff' : ORANGE[2], 0.22 + 0.2 * u);
    lowRing(ctx, cx, cy + 6, r + 6, hot ? ORANGE[4] : ORANGE[3], 0.9, 0.55);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + o.t * 3;
      const d = 46 * (1 - ((u * 2 + i / 8) % 1));
      blk(ctx, cx + Math.cos(a) * (r + d), cy + Math.sin(a) * (r + d) * 0.8, ORANGE[3], 0.9);
    }
  }
  function drawBoom(ctx, o, P) {
    const u = o.t / o.life, fade = 1 - u, R = o.R;
    const e = easeOut(Math.min(1, u / 0.5));
    if (u < 0.22) {
      const k = easeOut(u / 0.22), a = 1 - u / 0.22 * 0.5;
      ellRows(ctx, o.x, o.y, R * (0.6 + 0.4 * k), R * 0.5 * (0.6 + 0.4 * k), ORANGE[1], a * 0.9);
      ellRows(ctx, o.x, o.y, R * 0.8 * k, R * 0.4 * k, ORANGE[2], a);
      ellRows(ctx, o.x, o.y, R * 0.55 * k, R * 0.28 * k, ORANGE[3], a);
      ellRows(ctx, o.x, o.y, R * 0.32 * k, R * 0.16 * k, '#ffffff', a);
    } else {
      const a = c01(1 - (u - 0.22) / 0.6);
      ellRows(ctx, o.x, o.y, R * 0.9, R * 0.45, ORANGE[1], a * 0.28);
      ellRows(ctx, o.x, o.y, R * 0.55, R * 0.27, ORANGE[2], a * 0.3);
    }
    lowRing(ctx, o.x, o.y, R * e, ORANGE[4], fade, 0.5);
    lowRing(ctx, o.x, o.y, R * e * 0.94, ORANGE[3], fade * 0.9, 0.5);
    lowRing(ctx, o.x, o.y, R * e * 0.86, ORANGE[1], fade * 0.8, 0.5);
    if (!o.mini) {
      const SM = ['#2a2420', '#5a5048', '#8a7e72', '#c4bcb0', '#ece6dc'];
      const n = lowFx() ? 6 : 10;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + 0.3;
        puff(ctx, o.x + Math.cos(a) * R * e * 0.9, o.y + Math.sin(a) * R * e * 0.45 - u * 14, 8 + 6 * u, SM, fade * 0.8);
      }
    }
    paintChips(ctx, o, ORANGE, R);
  }
  function drawTSpark(ctx, o) {
    const u = o.t / o.life, fade = 1 - u;
    const c = TRI_COL[o.s];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU, d = 4 + 16 * easeOut(u);
      blk(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, i & 1 ? '#ffffff' : c, fade, 2);
    }
  }
  function drawSLine(ctx, o) {
    const u = o.t / o.life;
    const n = Math.max(1, Math.ceil(Math.hypot(o.x1 - o.x0, o.y1 - o.y0) / PX));
    for (let i = 0; i <= n; i += 2) {
      const t = i / n;
      blk(ctx, o.x0 + (o.x1 - o.x0) * t, o.y0 + (o.y1 - o.y0) * t, i % 8 < 4 ? SWIFT[4] : SWIFT[2], 1 - u, 1);
    }
  }
  function drawDrum(ctx, o) {
    const ow = o.owner;
    let cx = o.x, cy = o.y;
    if (ow) { cx = ow.x; cy = ow.y - bodyH(ow) * 0.38; }
    for (let b = 0; b < 3; b++) {
      const lt = o.t - b * 0.14;
      if (lt < 0 || lt > 0.28) continue;
      const u = lt / 0.28, e = easeOut(u);
      for (const dr of [0, 2, 4]) lowRing(ctx, cx, cy, 12 + 26 * e + dr, dr === 2 ? RED[4] : RED[2], 1 - u, 0.7);
      lowRing(ctx, cx, cy, 6 + 16 * e, RED[3], (1 - u) * 0.8, 0.7);
      const side = b & 1 ? 1 : -1;
      const hx = cx + side * (20 - 10 * Math.min(1, u * 3)), hy = cy - 2;
      ellRows(ctx, hx, hy, 7, 7, RED[1], 1 - u);
      ellRows(ctx, hx, hy, 5, 5, RED[4], 1 - u);
    }
  }
  function drawSword(ctx, x, y, ang, P) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let d = 0; d < 28; d += PX) {
      const col = d < 5 ? '#6a4a2a' : d < 8 ? '#ffd24a' : d > 24 ? P[4] : d % 4 < 2 ? P[3] : P[2];
      blk(ctx, x + ca * d, y + sa * d, col, 1, d >= 8 && d < 26 ? 1.5 : 1);
      if (d >= 8 && d < 26) blk(ctx, x + ca * d - sa * PX * 1.5, y + sa * d + ca * PX * 1.5, P[1], 1);
    }
    for (const s of [-1, 1]) blk(ctx, x + ca * 7 - sa * s * 5, y + sa * 7 + ca * s * 5, '#ffd24a', 1, 1.5);
  }
  function drawSwords(ctx, o) {
    const ow = o.owner;
    if (ow && ow.dead) return;
    const cx = ow ? ow.x : o.x, cy = (ow ? ow.y - bodyH(ow) * 0.45 : o.y);
    const S = VF.colors('steel'), now = performance.now() / 1000;
    const sp = 3.2 + (o.n || 1) * 0.55;
    for (let i = 0; i < 2; i++) {
      const a = now * sp + i * Math.PI;
      const x = cx + Math.cos(a) * 24, y = cy + Math.sin(a) * 10;
      drawSword(ctx, x, y - 4, a + Math.PI / 2 + 0.6, S);
    }
  }

  function anchor(o) {
    if (o.owner) return { x: o.owner.x, y: o.owner.y, m: 90 };
    if (o.x0 != null) return { x: o.x, y: o.y, m: 160 };
    return { x: o.x || 0, y: o.y || 0, m: (o.R || o.len || 40) + 70 };
  }

  function draw(ctx) {
    const P = NORM();
    for (const o of list) {
      const al = o.team && G.Settings && G.Settings.skillAlpha ? G.Settings.skillAlpha() : 1;
      if (!(al > 0)) continue;
      const a = anchor(o);
      if (!sees(a.x, a.y, a.m)) continue;
      ctx.save();
      ctx.globalAlpha *= al;
      try {
        switch (o.k) {
          case 'puffs': drawPuffs(ctx, o, P); break;
          case 'rays': drawRays(ctx, o, P); break;
          case 'wave': drawWave(ctx, o, P); break;
          case 'slam': drawSlam(ctx, o, P); break;
          case 'giga': drawGiga(ctx, o); break;
          case 'vein': drawVein(ctx, o); break;
          case 'bang!': case 'bang?': drawBang(ctx, o); break;
          case 'after': drawAfter(ctx, o, P); break;
          case 'shell': drawShell(ctx, o, P); break;
          case 'doll': drawDoll(ctx, o); break;
          case 'hch': drawHCharge(ctx, o, VF.PAL.hyperbeam); break;
          case 'prism': drawPrism(ctx, o); break;
          case 'edust': drawEdust(ctx, o, P); break;
          case 'bite': drawBite(ctx, o, P); break;
          case 'fclap': drawFclap(ctx, o, P); break;
          case 'windup': drawWindup(ctx, o, P); break;
          case 'boom': drawBoom(ctx, o, P); break;
          case 'tspark': drawTSpark(ctx, o); break;
          case 'sline': drawSLine(ctx, o); break;
          case 'drum': drawDrum(ctx, o); break;
          case 'swords': drawSwords(ctx, o); break;
        }
      } catch (e) { /* um VFX não derruba o quadro */ }
      ctx.restore();
    }
  }
  function clear() { list = []; }

  // ---------------- projéteis ----------------
  function drawVoice(ctx, p, L, alpha) {
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const k = c01(p.t / (p.life || 0.9));
    const pal = (p.vis && p.vis.pal) || 'voice';
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    if ((p.id | 0) % 4 === 0) {
      VF.draw(ctx, 'musicnote', pal, p.x, p.y - (L || 0), { scale: 1.2 - k * 0.3, alpha: 1 - k * 0.5 });
    } else {
      const f = k < 0.33 ? 0 : k < 0.66 ? 1 : 2;
      VF.draw(ctx, 'soundArc', pal, p.x, p.y - (L || 0), { angle: ang, scale: 1.7 - k * 0.55, frame: f, alpha: 1 - k * 0.5 });
    }
    ctx.restore();
  }
  function drawSwift(ctx, p, L, alpha) {
    const x = p.x, y = p.y - (L || 0);
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const sc = p.small ? 0.8 : 1.35;
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    const RB = ['#ff5a50', '#ffa030', '#ffe030', '#58e070', '#5a98ff'];
    for (let i = 5; i >= 1; i--) {
      const s = Math.sin(p.t * 20 + i) * 2.4;
      blk(ctx, x - ca * i * 6.5 - sa * s, y - sa * i * 6.5 + ca * s, RB[i - 1], 0.95 - i * 0.14, i < 4 ? 2 : 1);
    }
    VF.draw(ctx, 'star5', (p.vis && p.vis.pal) || 'swift', x, y, { angle: p.t * 7, scale: sc });
    if (p.t < 0.08 && p.target && !p.target.dead) drawSLine(ctx, { x0: x, y0: y, x1: p.target.x, y1: (p.target.cy ? p.target.cy() : p.target.y - 16), t: p.t, life: 0.12 });
    ctx.restore();
  }
  function drawTri(ctx, p, L, alpha) {
    const x = p.x, y = p.y - (L || 0);
    const s = triState(p.triState != null ? p.triState : (p.vis && p.vis.state));
    const R = p.small ? 8 : (p.r >= 8 ? 15 : 13);
    const a0 = p.t * 4.5;
    const v = [0, 1, 2].map(i => [x + Math.cos(a0 - Math.PI / 2 + i * TAU / 3) * R, y + Math.sin(a0 - Math.PI / 2 + i * TAU / 3) * R]);
    const P = VF.colors((p.vis && p.vis.pal) || 'normal');
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    // interior preenchido com a cor do estado (mais claro no centro)
    const [A, B, C] = v;
    const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
    for (let j = -R; j <= R; j += PX) for (let i = -R; i <= R; i += PX) {
      const px = x + i, py = y + j;
      const w1 = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (py - C[1])) / den;
      const w2 = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (py - C[1])) / den;
      const w3 = 1 - w1 - w2;
      if (w1 < 0 || w2 < 0 || w3 < 0) continue;
      const m = Math.min(w1, w2, w3);
      blk(ctx, px, py, m > 0.22 ? '#ffffff' : TRI_COL[s], m > 0.22 ? 0.85 : 0.75);
    }
    // arestas e vértices
    for (let e = 0; e < 3; e++) {
      const A2 = v[e], B2 = v[(e + 1) % 3];
      const n = Math.max(2, Math.ceil(Math.hypot(B2[0] - A2[0], B2[1] - A2[1]) / PX));
      for (let i = 0; i <= n; i++) {
        const t2 = i / n;
        blk(ctx, A2[0] + (B2[0] - A2[0]) * t2, A2[1] + (B2[1] - A2[1]) * t2, P[3], 1, 1);
      }
    }
    for (let i = 0; i < 3; i++) blk(ctx, v[i][0] - PX, v[i][1] - PX, TRI_COL[i], 1, 2);
    ctx.restore();
  }
  function drawRetaliate(ctx, p, L, alpha) {
    const x = p.x, y = p.y - (L || 0);
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const sc = p.counter ? 1.1 : 1.6;
    const pal = (p.vis && p.vis.pal) || 'normal';
    const P = VF.colors(pal);
    ctx.save();
    ctx.globalAlpha *= alpha == null ? 1 : alpha;
    for (let i = 3; i >= 1; i--) blk(ctx, x - ca * i * 6, y - sa * i * 6, i === 1 ? P[3] : P[2], 0.8 - i * 0.18, 2);
    VF.draw(ctx, 'nfist', pal, x, y, { angle: ang, scale: sc });
    VF.draw(ctx, 'anger', 'anger', x, y - 13 * sc, { scale: p.counter ? 0.6 : 0.85, frame: ((p.t * 8) | 0) & 1 });
    ctx.restore();
  }

  // ---------------- ligações ----------------
  VF.PROJ_DRAW = Object.assign(VF.PROJ_DRAW || {}, {
    'hyper-voice': drawVoice, 'swift': drawSwift, 'tri-attack': drawTri, 'retaliate': drawRetaliate
  });
  VF.BEAM_DRAW.hyperBeam = hyperBeamDraw;

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear, baseSp = fx.sp, baseSlash = fx.slash, baseBeam = fx.beam;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); if (!fx.normalKeep) clear(); };
  let cueT = -9, cueK = '';
  fx.sp = (shape, pal, x, y, o) => {
    if (shape === 'drumcue' || shape === 'swordcue') {
      const now = performance.now() / 1000;
      if (shape === cueK && now - cueT < 0.3) return;
      cueT = now; cueK = shape;
      if (shape === 'drumcue') drum(x, y + 6);
      else add({ k: 'swords', x, y, n: 2, life: 0.8 });
      return;
    }
    return baseSp(shape, pal, x, y, o);
  };
  fx.slash = (x, y, angle, radius, arc, color, vis) => {
    vis = vis || {};
    switch (vis.melee) {
      case 'tackle': tackleDust(x, y, angle, radius); return;
      case 'bodyslam': bodySlam(x, y, angle, radius, arc, { grit: vis.grit }); return;
      case 'rapidspin': shellSpin(null, { x, y, R: radius }); return;
      case 'superfang': fangBite(x, y, angle, radius, { pct: !!vis.pct }); return;
      case 'fakeout': fakeOut(x, y, angle, radius, arc); return;
    }
    return baseSlash(x, y, angle, radius, arc, color, vis);
  };
  fx.beam = (x, y, angle, len, width, color, o) => {
    baseBeam(x, y, angle, len, width, color, o);
    if (o && o.beam === 'hyperBeam' && !o.noDust) beamDust(x, y, angle, len);
  };
  fx.normalSwap = l => { const old = list; list = l; return old; };
  Object.assign(fx, {
    tackleDust, takeDown, shockWave, bodySlam, gigaImpact, grit, bang, priority, stunMark, lureMark, afterimage,
    shellSpin, doll, dollPop, hyperCharge, prismSplit, beamDust, fangBite, fakeOut, selfDestructWindup,
    explosion, swiftLine, triSpark, angerHit, drum, swordsDance
  });

  Object.assign(VF.MOVE, {
    'tackle':       { melee: 'tackle', pal: 'normal' },
    'quick-attack': { proj: 'qstreak', trail: 'spark', pal: 'speed' },
    'body-slam':    { melee: 'bodyslam', pal: 'normal' },
    'hyper-voice':  { proj: 'note', pal: 'voice' },                 // PROJ_DRAW['hyper-voice']
    'substitute':   { proj: 'doll', pal: 'doll' },                  // FX.doll
    'hyper-beam':   { beam: 'hyperBeam', proj: 'hyperBeam', pal: 'hyperbeam' },
    'rapid-spin':   { melee: 'rapidspin', proj: 'wind', pal: 'normal' },
    'super-fang':   { melee: 'superfang', proj: 'fang', pal: 'normal' },
    'swift':        { proj: 'star', pal: 'swift' },                 // PROJ_DRAW['swift'] ('star' não ganha Área)
    'tri-attack':   { proj: 'tri', pal: 'normal' },                 // PROJ_DRAW['tri-attack']
    'explosion':    { pulse: true, pal: 'boom' },
    'fake-out':     { melee: 'fakeout', pal: 'normal' },
    'retaliate':    { proj: 'star', pal: 'normal' },                // PROJ_DRAW['retaliate']
    'belly-drum':   { buff: 'drumcue', pal: 'fighting' },
    'swords-dance': { buff: 'swordcue', pal: 'fighting' }
  });
})();
