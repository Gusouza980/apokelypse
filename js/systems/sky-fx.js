/* ============ sky-fx.js — Observatório da Estratosfera (arena de Rayquaza vs. Deoxys) ============
 * "Disputa pelo Céu": plataforma circular no topo de uma torre de pesquisa, acima das nuvens.
 * Piso escuro com desenho de radar (anéis, linhas finas, pontos de luz), anel de metal com
 * parafusos e luzes, paredão da torre ao sul, uma antena de três aros no centro e, em volta,
 * um mar de nuvens muito abaixo, uma aurora verde-violeta no horizonte e poucas estrelas.
 *
 * Tudo é procedural, em células de G.Sprites.PX píxeis. As peças pesadas (piso, nuvens) são
 * feitas uma vez; o resto sai de funções do tempo local L (segundos depois do teletransporte),
 * então pular a cena (skip) é só mudar L.
 *
 * Os personagens (Rayquaza, Deoxys), rastros e golpes moram em sky-fx2.js (G.SkyAct).
 * O region-boss.js só chama: prepare · start · tick · camTarget · bars · drawFloor ·
 * drawables · drawLight · final · stop. A linha do tempo está em M.
 */
G.SkyFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const mod = (a, n) => ((a % n) + n) % n;
  const sn = v => Math.round(v / PX) * PX;

  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function rng(seed) {
    let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }
  function vnoiseT(x, y, s, per) {            // ruído de valor que se repete a cada `per`
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const h = (a, b) => hash(mod(a, per), mod(b, per), s);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
  }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const u32 = h => {
    const n = parseInt(h.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  };
  const u32a = (h, a) => ((((a * 255) | 0) << 24) | (u32(h) & 0x00ffffff)) >>> 0;
  const sc8 = (arr, i) => arr[clamp(i | 0, 0, arr.length - 1)];

  /* ---------------- paletas ---------------- */
  const FL = ['#060b15', '#0a111f', '#0f192b', '#152238', '#1c2d47', '#25395a'].map(u32);   // placas do piso
  const RM = ['#05080f', '#0e1522', '#18223a', '#25324f', '#374a70', '#52688f', '#7388b0'].map(u32);  // anel/paredão
  const TL = ['#0c2f3a', '#13505f', '#1b7488', '#2aa6bb', '#7be8f7'].map(u32);       // linhas de radar
  const WIN = ['#f5c66a', '#6fe3f2', '#a99cff'].map(u32);

  /* ---------------- geometria (em células de PX píxeis) ---------------- */
  const RB = 360;            // raio caminhável: 22,5 tiles
  const ROUT = 384;          // raio externo da plataforma: 24 tiles
  const HALF = 700;          // meia-largura do piso/nuvens (43,75 tiles)
  const FACE = 18;           // altura do paredão da torre (células)
  const PAD_RINGS = [[5, 12], [11, 18], [17, 24]];   // anéis de luzes: [raio em tiles, quantidade]
  const RAD_R = 96;          // anéis de radar a cada 6 tiles (em células)

  /* ---------------- linha do tempo (s depois do teletransporte) ---------------- */
  const M = {
    // 1 · o radar detecta algo impossível
    RADAR: 0.3, BLIP0: 0.7, BLIP1: 2.0, BLIP2: 2.5, BEEP1: 2.9, BEEP2: 3.25, BEEP3: 3.6,
    FLICK0: 3.9, DUAL0: 4.5, DUAL1: 5.5,
    // 2 · Deoxys atravessa o sinal
    SPIN: 5.1, RISE0: 5.5, RISE1: 6.9, APPEAR: 7.5, PULSE1: 8.1, HOP: 8.8, LOOK0: 9.5, LOOK1: 11.2,
    // 3 · Rayquaza surge do manto de nuvens
    DARK: 10.2, SHADOW0: 10.6, WIND: 11.8, DISCH: 14.0, PASS0: 14.2, FACE: 18.1, PULSE2: 18.7,
    // 4 · o confronto começa
    DIVE: 19.3, DODGE: 20.15, CROSS0: 20.4, LUNGE: 22.0, SHIELD: 22.45, IMPACT: 23.1, CHARGE: 23.7, BEAM: 24.5, BEAM_END: 25.7,
    // 5 · a torre vira o centro da disputa
    B1: 25.8, B2: 27.0, B3: 28.2, CLASH: 29.3, LIGHTS1: 30.7, STALL: 30.9,
    // 6 · o golpe decisivo
    RISE_R: 30.2, CONC0: 31.6, RETURN: 33.3, FIRE: 33.85, ORB: 34.45, SEP: 35.9,
    // final A: Rayquaza vence
    A_CIRC: 36.2, A_PUSH: 37.0, A_ROAR: 37.95, A_EXIT: 38.4, A_GONE: 39.4, A_LOOK: 39.5, A_DESC: 39.9,
    // final B: Deoxys vence
    B_PULSE: 36.2, B_SLIDE: 36.9, B_LAST: 37.55, B_BLOCK: 38.05, B_SHOCK: 38.2, B_FALL: 38.35, B_NORM: 39.5, B_TURN: 39.9,
    MUSIC: 40.4, BACK: 41.4, END: 42.2
  };

  /* ---------------- estado ---------------- */
  let C = null, Lt = 99, nowT = 0, ts = 32, pick = 0, floorSet = null, scene = null;
  let cloudFar = null, cloudNear = null, cloudPatF = null, cloudPatN = null;
  let auroraCv = null, auroraCx = null, auroraIm = null, auroraU = null, lastLight = 0;
  let sfxT = {}, finalBase = 0, antTab = null, windSeed = 0;

  /* ================= PISO ================= */
  const GLYPH = {   // 3×5: N E S W
    N: ['101', '111', '111', '101', '101'], E: ['111', '100', '110', '100', '111'],
    S: ['011', '100', '010', '001', '110'], W: ['101', '101', '111', '111', '101']
  };
  function stamp(d, N, cx, cy, key, col) {
    const g = GLYPH[key];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
      if (g[y][x] !== '1') continue;
      const px = cx - 3 + x * 2, py = cy - 5 + y * 2;       // letra ampliada 2×
      for (let k = 0; k < 4; k++) d[(py + (k >> 1)) * N + px + (k & 1)] = col;
    }
  }

  function floorPixel(x, y, N) {
    const dx = x + 0.5 - HALF, dy = y + 0.5 - HALF;
    const r = Math.sqrt(dx * dx + dy * dy);
    if (r >= ROUT) {
      // paredão da torre (só ao sul): entre o disco e o disco deslocado para baixo
      if (dy <= 0) return 0;
      const edge = HALF + Math.sqrt(Math.max(0, ROUT * ROUT - dx * dx));
      const depth = y - edge;
      if (depth < 0 || depth > FACE) return 0;
      const u = depth / FACE;
      const seamX = mod(Math.floor(dx / 15), 1) === 0 && mod(Math.floor(dx), 15) === 0;
      const band = mod(Math.floor(depth), 6) === 0;
      let c = 3 - Math.floor(u * 2.4);
      if (seamX) c -= 1;
      if (band && depth > 1) c -= 1;
      if (depth < 1.2) c = 5;                                            // aresta iluminada
      else if (depth < 2.4) c = 4;
      const win = hash(Math.floor(dx / 5), Math.floor(depth / 4), 31);
      if (win > 0.93 && mod(dx, 5) < 3 && mod(depth, 4) < 2 && depth > 4) {
        const col = WIN[Math.floor(hash(Math.floor(dx / 5), Math.floor(depth / 4), 32) * 3) % 3];
        return (col & 0x00ffffff) | (((1 - u * u) * 230 | 0) << 24);
      }
      const rgba = sc8(RM, c);
      const a = clamp(1 - Math.pow(u, 1.8), 0, 1);
      return ((rgba & 0x00ffffff) | ((a * 255 | 0) << 24)) >>> 0;
    }
    const ang = Math.atan2(dy, dx);
    if (r >= RB) {                                                      // anel de metal
      const k = r - RB;                                                 // 0..24
      let c = 3;
      if (k < 1.2) c = 6; else if (k < 2.4) c = 5;                      // lábio interno aceso
      else if (k > 22.2) c = 0; else if (k > 20.8) c = 1;               // aresta externa
      const pa = (ang + TAU) / TAU * 48;                                 // 48 painéis
      const pf = pa - Math.floor(pa);
      const seam = pf < 0.5 / (r * TAU / 48 / 1) * 1 || pf > 1 - 0.5 / (r * TAU / 48);
      if (seam) c = Math.max(0, c - 2);
      // parafusos no centro de cada painel
      const bx = Math.abs(pf - 0.5) * r * TAU / 48, by = Math.abs(k - 12);
      if (bx < 2 && by < 2) c = (bx < 1 && by < 1) ? 6 : 1;
      // faixa de luzes (apagada no desenho fixo; as luzes vivas vêm do overlay)
      if (k > 4.5 && k < 7.5) c = (k > 5.5 && k < 6.5) ? 0 : 2;
      // alternância de painéis (risca de aviso a cada quatro)
      if (Math.floor(pa) % 4 === 0 && k > 9 && k < 19 && ((Math.floor(pf * r * TAU / 48) + Math.floor(k)) % 6) < 2) c = Math.max(1, c - 2);
      return sc8(RM, c);
    }
    // ---- placas do piso ----
    const ring = Math.floor(r / 48);                                    // bandas de 3 tiles
    const ringR0 = ring * 48;
    const wedges = ring === 0 ? 1 : 8 + ring * 4;
    const wa = (ang + TAU) / TAU * wedges;
    const wf = wa - Math.floor(wa);
    const wedgeD = ring === 0 ? 99 : Math.min(wf, 1 - wf) * r * TAU / wedges;
    const ringD = Math.min(r - ringR0, ringR0 + 48 - r);
    const plate = hash(ring, Math.floor(wa), 17);
    let c = 1 + Math.floor(plate * 3);                                  // 1..3
    const n = hash(x, y, 77);
    if (n > 0.9) c += 1; else if (n < 0.06) c -= 1;
    // chanfro: seam escuro e uma linha clara logo depois
    if (ringD < 0.9 || wedgeD < 0.9) c = 0;
    else if ((r - ringR0 > 0.9 && r - ringR0 < 1.9) || (wedgeD < 1.9 && wf > 0.5)) c += 1;
    let col = sc8(FL, c);
    // linhas de radar
    const rr = r / RAD_R;
    const onRing = Math.abs(rr - Math.round(rr)) * RAD_R < 0.75 && Math.round(rr) >= 1 && Math.round(rr) <= 3;
    if (onRing) col = sc8(TL, Math.round(rr) === 2 ? 2 : 1);
    else if (Math.abs(r - 336) < 0.7) col = sc8(TL, 1);
    const a30 = (ang + TAU) / TAU * 12;
    const radD = Math.abs(a30 - Math.round(a30)) * r * TAU / 12;
    if (radD < 0.6 && r > 40 && r < 336) col = (Math.floor(r / 4) % 2) ? sc8(TL, 1) : sc8(TL, 0);
    // marcações de graus no anel 336 (a cada 3°; longas a cada 15°)
    if (r > 326 && r < 336) {
      const a120 = (ang + TAU) / TAU * 120;
      const tD = Math.abs(a120 - Math.round(a120)) * r * TAU / 120;
      const long = Math.round(a120) % 5 === 0;
      if (tD < 0.55 && (long || r > 331)) col = sc8(TL, long ? 3 : 1);
    }
    // pontos de luz nas interseções
    for (let k = 1; k <= 3; k++) {
      const q = Math.abs(r - k * RAD_R);
      if (q < 2.4 && radD < 2.4) { col = sc8(TL, 4); break; }
    }
    // pedestal da antena
    const oct = Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.7071);
    if (oct < 52) {
      let pc = 2;
      if (oct > 48) pc = 4; else if (oct > 45) pc = 1; else if (oct > 40 && oct < 42) pc = 0;
      if (oct < 30) pc = oct > 26 ? 4 : 1;
      if (oct < 12) pc = 0;
      const bolt = Math.abs(r - 36) < 2 && Math.abs(mod(ang * 8 / TAU * 1, 1) - 0.5) < 0.1;
      if (bolt) pc = 6;
      return sc8(RM, pc);
    }
    return col;
  }

  function buildFloorRows(F, y0, y1) {
    const N = F.N, d = F.d;
    const yMax = HALF + ROUT + FACE + 4, yMin = HALF - ROUT - 2;
    for (let y = y0; y < y1; y++) {
      if (y < yMin || y > yMax) continue;
      for (let x = HALF - ROUT - 2; x < HALF + ROUT + 2; x++) d[y * N + x] = floorPixel(x, y, N);
    }
  }
  function floorBegin() {
    const N = HALF * 2, cv = mk(N, N), c = cv.getContext('2d');
    const im = c.createImageData(N, N);
    return { N, cv, c, im, d: new Uint32Array(im.data.buffer), done: false };
  }
  function floorEnd(F) {
    // letras cardeais no anel (N no alto)
    const col = u32('#9fd6e6');
    const m = HALF;
    stamp(F.d, F.N, m, m - 372 + 4, 'N', col);
    stamp(F.d, F.N, m + 372, m + 4, 'E', sc8(RM, 6));
    stamp(F.d, F.N, m, m + 372 + 4, 'S', sc8(RM, 6));
    stamp(F.d, F.N, m - 372, m + 4, 'W', sc8(RM, 6));
    F.c.putImageData(F.im, 0, 0);
    F.done = true;
    // luzes do piso (posições em px relativos ao centro)
    F.pads = [];
    PAD_RINGS.forEach(([t, n], k) => {
      for (let i = 0; i < n; i++) {
        const a = (i + (k % 2) * 0.5) / n * TAU;
        F.pads.push({ a, r: t * 16 * PX, rt: t, k, i });
      }
    });
    F.rim = [];
    for (let i = 0; i < 48; i++) F.rim.push({ a: (i + 0.5) / 48 * TAU });
    return F;
  }

  /* ================= NUVENS ================= */
  const CL = ['#13244c', '#1d3768', '#2d4d88', '#4468a8', '#6a8cc8', '#a4bde6'].map(u32);
  function buildClouds(seed, n, scale, dense, hi) {
    const cv = mk(n, n), c = cv.getContext('2d'), im = c.createImageData(n, n), d = new Uint32Array(im.data.buffer);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = vnoiseT(x / scale, y / scale, seed, Math.round(n / scale)) * 0.6
        + vnoiseT(x / scale * 2.3, y / scale * 2.3, seed + 3, Math.round(n / scale * 2.3)) * 0.28
        + vnoiseT(x / scale * 5, y / scale * 5, seed + 7, Math.round(n / scale * 5)) * 0.12;
      const t = (v - dense) / (1 - dense);
      if (t <= 0) continue;
      const k = Math.floor(t * hi * 5.2);
      const a = clamp(0.5 + t * 1.2, 0, 1);
      d[y * n + x] = (sc8(CL, k) & 0x00ffffff) | ((a * 245 | 0) << 24);
    }
    c.putImageData(im, 0, 0);
    return cv;
  }

  /* ================= PREPARO / API ================= */
  function prepare(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    if (!floorSet) {
      const F = floorBegin();
      buildFloorRows(F, 0, F.N);
      floorSet = floorEnd(F);
    }
    if (!cloudFar) { cloudFar = buildClouds(41, 192, 18, 0.46, 0.7); cloudNear = buildClouds(77, 160, 11, 0.5, 1.0); }
    antClocks();
  }
  /** prepare() em pasos pequeños (uno por fotograma desde region-boss). */
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    const steps = [];
    let F = null;
    const rows = HALF * 2, chunk = 140;
    steps.push(() => { if (!floorSet && !F) F = floorBegin(); });
    for (let y = 0; y < rows; y += chunk) {
      steps.push(() => { if (!floorSet && F) buildFloorRows(F, y, Math.min(rows, y + chunk)); });
    }
    steps.push(() => { if (!floorSet && F) floorSet = floorEnd(F); });
    steps.push(() => { if (!cloudFar) cloudFar = buildClouds(41, 192, 18, 0.46, 0.7); });
    steps.push(() => { if (!cloudNear) cloudNear = buildClouds(77, 160, 11, 0.5, 1.0); });
    steps.push(() => antClocks());
    if (G.SkyAct && G.SkyAct.prepareSteps) steps.push(...G.SkyAct.prepareSteps());
    return steps;
  }
  function start(center, skin, v) {
    ts = G.Tiles.T * PX;
    prepare(ts);
    C = { x: center.x, y: center.y };
    pick = v | 0;
    Lt = 0; sfxT = {}; finalBase = 0; nowT = performance.now() / 1000;
    scene = { ok: true };
    if (G.SkyAct) G.SkyAct.start(C, skin || '', pick);
    lastLight = 0;
  }
  function stop() {
    C = null; scene = null; Lt = 99; finalBase = 0;
    if (G.SkyAct) G.SkyAct.stop();
    if (G.Audio && G.Audio.skyAir) G.Audio.skyAir(-1, 0, 0, 0);
  }
  function setLocal(L) { Lt = L; }
  function final() {
    nowT = performance.now() / 1000;
    finalBase = nowT;
    Lt = 99;
    if (G.Audio && G.Audio.skyAir) G.Audio.skyAir(0.3, 0.25, 0.1, 0);
  }
  function marks(portT) {
    const T = { TITLE: 0.8, FLASH: 3.2, PORT: portT };
    for (const k in M) T[k] = portT + M[k];
    T.DESC = 999; T.LAND = T.MUSIC;
    return T;
  }

  /* ================= estados em função de L ================= */
  /** Quanto o piso de luzes está aceso (0..1) para um pad a distância `rt` (tiles) do centro. */
  function padOn(L, rt, i) {
    if (L >= 99) return 0.45 + 0.1 * Math.sin(nowT * 1.3 + i);
    if (L < M.RADAR) return 0.22;
    let a = 0.9;
    if (L >= M.FLICK0 && L < M.DUAL0) {
      const f = Math.sin(L * 61) * Math.sin(L * 23.3);
      a = f > 0.15 ? 0.95 : 0.1;
    }
    if (L >= M.DUAL0 && L < M.DUAL1) a = 0.55 + 0.4 * Math.sin(L * 9 + rt);
    if (L >= M.CLASH) {                                              // apagam do centro à borda
      const off = M.CLASH + 0.08 + (rt / 18) * (M.LIGHTS1 - M.CLASH);
      if (L >= off) a = 0.03;
    }
    if (L >= M.SEP) a = 0.03;
    if (L >= M.A_ROAR && L < M.A_ROAR + 1.1 && pick === 0) a = 0.8 * (1 - smooth((L - M.A_ROAR) / 1.1)) + 0.03;
    if (L >= M.B_NORM + 0.2 && pick === 1) a = 0.03;
    return a;
  }
  /** Brilho dos anéis do radar. */
  function ringsK(L) {
    if (L >= 99) return 0.5 + 0.08 * Math.sin(nowT * 1.1);
    if (L < M.RADAR) return 0.1;
    let a = smooth((L - M.RADAR) / 0.7) * 0.85;
    if (L >= M.FLICK0 && L < M.DUAL0) a *= (Math.sin(L * 53) > 0.1 ? 1 : 0.12);
    if (L >= M.CLASH) a *= 1 - smooth((L - M.CLASH) / (M.LIGHTS1 - M.CLASH));
    if (L >= M.SEP) a = 0.0;
    if (pick === 0 && L >= M.A_ROAR) a = 0.95 * (1 - smooth((L - M.A_ROAR - 0.2) / 1.0));
    if (pick === 1 && L >= M.B_NORM + 0.2) a = 0.0;
    return clamp(a, 0, 1);
  }
  function sweepOn(L) {
    if (L >= 99) return 0.5;
    if (L < M.RADAR + 0.2) return 0;
    if (L >= M.CLASH) return 0;
    return smooth((L - M.RADAR) / 0.8) * (L > M.RISE0 ? 0.55 : 1);
  }
  function sweepAng(L) { return -1.2 + (L >= 99 ? nowT : L) * 1.35; }

  /* ---- antena: relógio da rotação (integral da velocidade) ---- */
  function antSpeed(L) {
    if (L >= 99) return 0.3;
    let w = 0;
    if (L >= M.SPIN) w = 0.7 * smooth((L - M.SPIN) / 0.9);
    if (L >= M.PULSE1) w = 0;
    if (L >= M.CROSS0 + 0.1 && L < M.CLASH) w = 5.5 * Math.exp(-(L - M.CROSS0 - 0.1) * 0.3) + 2.0;
    if (L >= M.CLASH) w = 5 * Math.exp(-(L - M.CLASH) * 1.7);
    if (L >= M.STALL) w = 0;
    return w;
  }
  function antClocks() {
    if (antTab) return;
    antTab = [];
    let a = 0;
    for (let t = 0; t <= M.END + 0.0001; t += 0.05) { antTab.push(a); a += antSpeed(t) * 0.05; }
  }
  function antAng(L) {
    antClocks();
    if (L >= 99) return antTab[antTab.length - 1] + 0.3 * (nowT - finalBase);
    const i = clamp(L / 0.05, 0, antTab.length - 1), i0 = Math.floor(i);
    return lerp(antTab[i0], antTab[Math.min(antTab.length - 1, i0 + 1)], i - i0);
  }
  /** Quanto a antena treme (vento de Rayquaza). */
  function antShake(L) {
    if (L >= 99) return 0;
    let s = smooth((L - M.WIND - 1.2) / 2.2) * (L < M.DISCH + 3 ? 1 : 0.4) * 0.8;
    if (L >= M.CROSS0 && L < M.CLASH) s = 1.0;
    if (L >= M.CLASH) s = Math.exp(-(L - M.CLASH) * 1.2);
    if (L >= M.STALL) s = 0;
    return s;
  }
  /** Inclinação dos aros para o céu quando perde o ritmo. */
  function antLean(L) {
    if (L >= 99) return 0.35;
    return smooth((L - M.STALL) / 1.0) * 0.8 + (L >= M.SEP ? 0.0 : 0);
  }
  function darkness(L) {
    if (L >= 99) return 0.1;
    let d = 0.1 + 0.18 * smooth(L / 1.4);                              // noite fria
    d = Math.max(d, 0.34 * smooth((L - M.DARK) / 1.2));                // o céu escurece
    if (L >= M.DISCH + 0.3) d = lerp(d, 0.14, smooth((L - M.DISCH - 0.3) / 0.8));
    if (L >= M.RISE_R) d = lerp(0.14, 0.26, smooth((L - M.RISE_R) / 1.4));
    if (L >= M.SEP) d = lerp(0.26, 0.14, smooth((L - M.SEP) / 1.4));
    return clamp(d, 0, 0.45);
  }
  /** Velocidade de giro das nuvens (rad/s) — acelera no final A. */
  function cloudSpin(L) {
    if (L >= 99) return 0.02;
    let w = 0.012;
    if (L >= M.WIND) w += 0.05 * smooth((L - M.WIND) / 3);
    if (L >= M.CROSS0 && L < M.SEP) w += 0.05;
    if (pick === 0 && L >= M.A_DESC) w = 0.07 + 0.2 * smooth((L - M.A_DESC) / 1.2);
    return w;
  }
  let cloudTab = null;
  function cloudAng(L) {
    if (!cloudTab) {
      cloudTab = [];
      let a = 0;
      for (let t = 0; t <= M.END + 0.0001; t += 0.05) { cloudTab.push(a); a += cloudSpin(t) * 0.05; }
    }
    if (L >= 99) return cloudTab[cloudTab.length - 1] + 0.02 * (nowT - finalBase);
    const i = clamp(L / 0.05, 0, cloudTab.length - 1), i0 = Math.floor(i);
    return lerp(cloudTab[i0], cloudTab[Math.min(cloudTab.length - 1, i0 + 1)], i - i0);
  }
  function windK(L) {
    if (L >= 99) return 0.15;
    let w = smooth((L - M.WIND) / 3) * 0.75;
    if (L >= M.DISCH + 2.5) w = 0.6;
    if (L >= M.CROSS0 && L < M.SEP) w = 1.0;
    if (L >= M.RISE_R && L < M.SEP) w = 0.6 + 0.4 * smooth((L - M.RISE_R) / 2);
    if (L >= M.SEP) w = pick === 0 ? 0.5 + 0.5 * smooth((L - M.A_DESC) / 1.0) : 0.3;
    if (L >= M.ORB && L < M.SEP) w = 0.3;
    return clamp(w, 0, 1);
  }

  /* ================= tick: som, partículas ================= */
  function tick(prev, L, dt) {
    if (!C || !scene) return;
    nowT += dt;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX;
    // cama de som: vento de altitude, zumbido eletrônico, radar
    if (A.skyAir) {
      const ORBQ = L >= M.ORB && L < M.SEP - 0.6;                      // o som desaparece no clarão
      const wind = ORBQ ? 0 : 0.18 + 0.6 * windK(L);
      const hum = ORBQ ? 0 : 0.35 + 0.4 * ringsK(L);
      const psy = ORBQ ? 0 : (L >= M.APPEAR && L < M.SEP ? 0.4 : 0) + (pick === 1 && L >= M.B_PULSE ? 0.4 : 0);
      A.skyAir(wind, hum, psy, 0);
    }
    if (at(M.RADAR)) A.sfx('radarOn');
    if (at(M.BLIP0)) A.sfx('radarPing', { k: 1 });
    if (at(M.BLIP1 + 0.3)) A.sfx('radarPing', { k: 0.8 });
    if (at(M.BLIP2)) A.sfx('radarPing', { k: 1.2 });
    if (at(M.BEEP1)) A.sfx('radarBeep', { i: 0 });
    if (at(M.BEEP2)) A.sfx('radarBeep', { i: 1 });
    if (at(M.BEEP3)) A.sfx('radarBeep', { i: 2 });
    if (at(M.FLICK0)) A.sfx('lightsFlicker');
    if (at(M.DUAL0)) A.sfx('dualSignal');
    if (at(M.RISE0)) A.sfx('beamRise');
    if (at(M.STALL)) A.sfx('antennaStall');
    // sequência de luzes que apagam
    if (at(M.CLASH + 0.1)) A.sfx('lightsOut');
    if (G.SkyAct) G.SkyAct.tick(prev, L, dt, C, pick);
  }

  /* ================= câmera ================= */
  // [tempo, x, y (px relativos ao centro), zoom]
  const KF = [
    [0.0, 40, 110, 0.82],
    [2.1, 80, 30, 0.96],
    [4.4, 120, -10, 1.04],
    [5.6, 140, -40, 1.12],
    [7.3, 150, -50, 1.30],
    [8.4, 165, -46, 1.34],
    [9.6, 160, -45, 1.14],
    [11.4, 70, -20, 0.92],
    [13.4, 0, 20, 0.74],
    [14.6, -180, 100, 0.70],
    [16.2, -80, 40, 0.72],
    [18.3, -20, 0, 0.62],
    [19.6, 0, -20, 0.62],
    [23.4, -20, 0, 0.72],
    [24.8, 20, -20, 0.66],
    [28.8, 0, -10, 0.74],
    [30.1, 0, -10, 0.78],
    [31.6, 0, -30, 1.14],
    [33.3, 0, -40, 1.12],
    [34.4, 0, -60, 1.06],
    [35.9, 0, -20, 0.78],
    [38.5, 0, -10, 0.84],
    [40.0, 0, -40, 1.12],
    [M.BACK, 0, -40, 1.18],
    [M.END, 0, 150, 1.0]
  ];
  function camTarget(L) {
    if (!C) return { x: 0, y: 0, zoom: 1 };
    let i = 0;
    while (i < KF.length - 2 && L >= KF[i + 1][0]) i++;
    const a = KF[i], b = KF[i + 1];
    const k = smooth((L - a[0]) / Math.max(0.001, b[0] - a[0]));
    let x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k), z = lerp(a[3], b[3], k);
    // segue a sombra da serpente sob as nuvens
    if (G.SkyAct && L >= M.SHADOW0 && L < M.DISCH + 0.2) {
      const hd = G.SkyAct.shadowHead(L);
      const w = smooth((L - (M.SHADOW0 + 0.3)) / 1.0) * (1 - smooth((L - (M.DISCH - 0.9)) / 0.9));
      x = lerp(x, hd.x * 0.78, w); y = lerp(y, hd.y * 0.78, w); z = lerp(z, 0.66, w);
    }
    // segue os dois lendários durante o confronto
    if (G.SkyAct && L >= M.DISCH + 0.2 && L < M.CONC0 - 0.2) {
      const f = G.SkyAct.focus(L);
      if (f) {
        const w = smooth((L - (M.DISCH + 0.2)) / 0.7) * (1 - smooth((L - (M.CONC0 - 1.0)) / 0.9));
        x = lerp(x, f.x, w * 0.85); y = lerp(y, f.y, w * 0.85);
        z = lerp(z, f.zoom, w);
      }
    }
    const t = performance.now() / 1000;
    x += Math.sin(t * 0.7) * 1.6; y += Math.cos(t * 0.9) * 1.2;
    return { x: C.x + x, y: C.y + y, zoom: z };
  }
  function bars(L) {
    const inn = smooth((L - 0.2) / 0.9);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.8, 0, 1) : 1;
    return inn * out;
  }

  /* ================= desenho ================= */
  function view() {
    const cam = G.Camera;
    const l = Math.max(C.x - HALF * PX, Math.floor(cam.left() / PX) * PX - PX);
    const t = Math.max(C.y - HALF * PX, Math.floor(cam.top() / PX) * PX - PX);
    const r = Math.min(C.x + HALF * PX, cam.left() + cam.w + PX * 2);
    const b = Math.min(C.y + HALF * PX, cam.top() + cam.h + PX * 2);
    return { l, t, r, b };
  }

  function drawSky(ctx, L, V) {
    const cam = G.Camera;
    // fundo: azul profundo, quase preto
    ctx.fillStyle = '#04081a';
    ctx.fillRect(V.l, V.t, V.r - V.l, V.b - V.t);
    if (!cloudFar) return;
    if (!cloudPatF) { cloudPatF = ctx.createPattern(cloudFar, 'repeat'); cloudPatN = ctx.createPattern(cloudNear, 'repeat'); }
    const ang = cloudAng(L);
    const layer = (pat, par, cell, drift, alpha, ang2) => {
      if (!pat || !pat.setTransform) return;
      const ox = C.x + (cam.x - C.x) * (1 - par) + drift, oy = C.y + (cam.y - C.y) * (1 - par);
      // gira em torno do centro da torre
      const m = new DOMMatrix().translate(C.x, C.y).rotate(ang2 * 180 / Math.PI).translate(ox - C.x, oy - C.y).scale(cell);
      pat.setTransform(m);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = pat;
      ctx.fillRect(V.l, V.t, V.r - V.l, V.b - V.t);
      ctx.restore();
    };
    const t = L >= 99 ? nowT : L;
    layer(cloudPatF, 0.55, PX * 3, t * 3, 0.95, ang * 0.8);
    layer(cloudPatN, 0.75, PX * 2, t * 9, 0.85, ang * 1.2);
  }

  function drawPads(ctx, L) {
    const F = floorSet;
    const k = ringsK(L);
    ctx.save();
    for (const p of F.pads) {
      const a = padOn(L, p.rt, p.i);
      const x = C.x + Math.cos(p.a) * p.r, y = C.y + Math.sin(p.a) * p.r;
      if (!G.Camera.sees(x, y, 30)) continue;
      const sx = sn(x), sy = sn(y);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#04070d';
      ctx.fillRect(sx - 8, sy - 6, 16, 12);
      if (a > 0.04) {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#1f8aa0';
        ctx.fillRect(sx - 6, sy - 4, 12, 8);
        ctx.fillStyle = '#6fe8f7';
        ctx.fillRect(sx - 4, sy - 2, 8, 4);
        ctx.fillStyle = '#e9fdff';
        ctx.fillRect(sx - 2, sy - 1, 4, 2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.16;
        ctx.fillStyle = '#35c8e0';
        ctx.fillRect(sx - 14, sy - 11, 28, 22);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // lábio de luzes do anel externo
    for (const q of F.rim) {
      const r = (RB + 6) * PX;
      const x = C.x + Math.cos(q.a) * r, y = C.y + Math.sin(q.a) * r;
      if (!G.Camera.sees(x, y, 20)) continue;
      const i = Math.round(q.a / TAU * 48);
      const a = clamp(padOn(L, 18, i) * 0.9 + 0.1, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = (L < M.RADAR) ? '#7a5a2a' : '#59e0f2';
      ctx.fillRect(sn(x) - 2, sn(y) - 1, 4, 2);
    }
    ctx.restore();
  }

  /** Radar: anéis que brilham, varredura, pontos e o sinal vindo de cima. */
  function drawRadar(ctx, L) {
    const k = ringsK(L), sw = sweepOn(L);
    ctx.save();
    ctx.translate(C.x, C.y);
    // brilho dos anéis
    if (k > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 3; i++) {
        const R = i * RAD_R * PX;
        ctx.globalAlpha = 0.34 * k;
        ctx.strokeStyle = '#2cc2d8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.1 * k;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 0.14 * k;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 336 * PX, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;
        ctx.globalAlpha = 0.12 * k;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); ctx.lineTo(Math.cos(a) * 672, Math.sin(a) * 672); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // varredura
    if (sw > 0.02) {
      const a0 = sweepAng(L);
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 14; s++) {
        const a1 = a0 - s * 0.045, a2 = a0 - (s + 1) * 0.045;
        ctx.globalAlpha = 0.16 * sw * (1 - s / 14);
        ctx.fillStyle = '#2cc2d8';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 690, a2, a1); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 0.5 * sw;
      ctx.strokeStyle = '#8ff3ff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * 690, Math.sin(a0) * 690); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    if (G.SkyAct && L < 99) G.SkyAct.drawRadarFx(ctx, L, C);
  }

  function drawFloor(ctx) {
    if (!C || !scene || !floorSet) return;
    const L = Lt;
    nowT = performance.now() / 1000;
    const V = view();
    if (V.r <= V.l || V.b <= V.t) return;
    // 1. céu e nuvens (muito abaixo)
    drawSky(ctx, L, V);
    // 1b. luzes nas nuvens (descarga, feixe, esfera), sombra da serpente, personagens abaixo do piso
    if (G.SkyAct && L < 99) G.SkyAct.drawBelow(ctx, L, C, V);
    // 2. plataforma
    const sx = Math.round((V.l - (C.x - HALF * PX)) / PX), sy = Math.round((V.t - (C.y - HALF * PX)) / PX);
    const sw = Math.round((V.r - V.l) / PX), sh = Math.round((V.b - V.t) / PX);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(floorSet.cv, sx, sy, sw, sh, C.x - HALF * PX + sx * PX, C.y - HALF * PX + sy * PX, sw * PX, sh * PX);
    ctx.restore();
    // 3. luzes do piso e radar
    drawPads(ctx, L);
    drawRadar(ctx, L);
    drawWind(ctx, L);
    // 4. sombras, ondas, quadrados psíquicos, escudo no chão
    if (G.SkyAct && L < 99) G.SkyAct.drawFloorFx(ctx, L, C, ringsK(L));
  }

  /* ---- antena: três aros inclinados em volta de um mastro ---- */
  const RINGS = [
    { r: 46, h: 84, tilt: 0.42, ph: 0.0, k: 1.0, col: 0 },
    { r: 62, h: 104, tilt: 1.0, ph: 2.1, k: -0.7, col: 1 },
    { r: 80, h: 126, tilt: 1.42, ph: 4.0, k: 0.45, col: 2 }
  ];
  const RCOL = [['#2a3550', '#6f86b8', '#c4d6ff'], ['#2a3550', '#5b6fa0', '#a9bdea'], ['#2a3550', '#53668f', '#94a8d6']];
  function drawAntenna(ctx, L) {
    const base = antAng(L), shake = antShake(L), lean = antLean(L);
    const t = nowT;
    const shx = shake > 0.01 ? Math.sin(t * 61) * 1.6 * shake : 0;
    const bx = C.x, by = C.y;
    // mastro
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0a0f1a'; ctx.fillRect(bx - 6, by - 160, 12, 162);
    ctx.fillStyle = '#4a5c82'; ctx.fillRect(bx - 4, by - 160, 8, 160);
    ctx.fillStyle = '#9bb0dc'; ctx.fillRect(bx - 4, by - 160, 3, 160);
    ctx.fillStyle = '#2a3550'; for (let q = 0; q < 8; q++) ctx.fillRect(bx - 4, by - 150 + q * 20, 8, 2);
    // luz do topo
    const beep = (L < 99) ? beepGlow(L) : 0;
    const tipA = clamp(0.5 + 0.4 * Math.sin(t * 3) + beep, 0, 1) * (ringsK(L) > 0.05 ? 1 : 0.35);
    ctx.fillStyle = '#04070d'; ctx.fillRect(bx - 6, by - 170, 12, 12);
    ctx.globalAlpha = tipA; ctx.fillStyle = '#7be8f7'; ctx.fillRect(bx - 4, by - 168, 8, 8);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = tipA * 0.3; ctx.fillRect(bx - 12, by - 176, 24, 24);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // aros: ordenados em profundidade por ponto
    const pts = [];
    RINGS.forEach((g, gi) => {
      const spin = base * g.k + g.ph;
      const tilt = g.tilt * (1 - lean) + (1.5 + 0.1 * gi) * lean;      // perdem o ritmo e apontam ao céu
      const wob = shake * 0.08 * Math.sin(t * 37 + gi * 2);
      const cs = Math.cos(spin), sn2 = Math.sin(spin), ct2 = Math.cos(tilt + wob), st2 = Math.sin(tilt + wob);
      const N = 44;
      for (let i = 0; i < N; i++) {
        const a = i / N * TAU;
        let x = Math.cos(a) * g.r, y = Math.sin(a) * g.r, z = 0;
        // inclina em torno de x
        const y2 = y * ct2 - z * st2, z2 = y * st2 + z * ct2;
        // gira em torno do eixo vertical
        const x3 = x * cs - y2 * sn2, y3 = x * sn2 + y2 * cs;
        pts.push({ x: bx + x3 + shx, y: by + y3 * 0.5 - g.h - z2 * 0.9, d: y3, gi, z: z2 });
      }
    });
    pts.sort((a, b) => a.d - b.d);
    for (const p of pts) {
      const f = clamp(0.5 + p.d / 90, 0, 1);
      const col = RCOL[p.gi];
      ctx.fillStyle = f > 0.7 ? col[2] : f > 0.35 ? col[1] : col[0];
      ctx.fillRect(sn(p.x) - 3, sn(p.y) - 3, 6, 6);
      if (f > 0.85) { ctx.fillStyle = '#e6efff'; ctx.fillRect(sn(p.x) - 3, sn(p.y) - 3, 3, 3); }
    }
    ctx.restore();
  }
  /** Pulso do mastro a cada bipe. */
  function beepGlow(L) {
    let g = 0;
    for (const t of [M.BEEP1, M.BEEP2, M.BEEP3, M.APPEAR, M.PULSE1, M.PULSE2]) {
      const d = L - t;
      if (d >= 0 && d < 0.4) g = Math.max(g, 1 - d / 0.4);
    }
    return g;
  }

  function drawables() {
    if (!C || !scene || !floorSet) return [];
    const L = Lt, out = [];
    if (G.Camera.sees(C.x, C.y - 80, 220)) out.push({ y: C.y + 4, draw: ctx => drawAntenna(ctx, L) });
    if (G.SkyAct && L < 99) for (const d of G.SkyAct.drawables(L, C)) out.push(d);
    return out;
  }

  /* ---- vento: fiapos em espiral em volta da torre ---- */
  function drawWind(ctx, L) {
    const w = windK(L);
    if (w < 0.03) return;
    const t = L >= 99 ? nowT : L;
    ctx.save();
    ctx.globalAlpha = 0.5 * w;
    ctx.fillStyle = '#cfe2ff';
    const N = Math.round(46 * w) + 8;
    for (let i = 0; i < N; i++) {
      const r = 120 + hash(i, 1, 55) * 640;
      const sp = (0.55 + 0.9 * w) * (1.4 + 90 / r) * (hash(i, 2, 55) > 0.5 ? 1 : 0.8);
      const a0 = hash(i, 3, 55) * TAU + t * sp - Math.log(r) * 1.7;
      for (let s = 0; s < 4; s++) {
        const a = a0 - s * 0.05;
        const x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r * 0.86;
        if (!G.Camera.sees(x, y, 20)) continue;
        ctx.globalAlpha = 0.5 * w * (1 - s / 4);
        ctx.fillRect(sn(x), sn(y), s < 2 ? 4 : 2, 2);
      }
    }
    ctx.restore();
  }

  /* ================= luz, aurora e estrelas (espaço de tela) ================= */
  function drawAurora(ctx, w, h, L) {
    const aw = 150, ah = 48;
    if (!auroraCv) { auroraCv = mk(aw, ah); auroraCx = auroraCv.getContext('2d'); auroraIm = auroraCx.createImageData(aw, ah); auroraU = new Uint32Array(auroraIm.data.buffer); }
    const t = L >= 99 ? nowT : L;
    const bend = (L >= M.RISE_R + 0.8 && L < M.SEP) ? smooth((L - M.RISE_R - 0.8) / 1.6) * (L > M.ORB ? 0 : 1) : 0;
    const intensity = (L >= 99) ? 0.8 : clamp(0.55 + 0.45 * smooth((L - 1.0) / 2) + 0.35 * bend, 0, 1.2);
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const nx = x / aw, ny = y / ah;
        // duas faixas largas e discretas; no vento elas se curvam para o centro
        const warp = bend * Math.sin((nx - 0.5) * 3.2) * 0.12;
        const yc1 = 0.3 + 0.1 * Math.sin(nx * 4.2 + t * 0.2) + warp;
        const yc2 = 0.56 + 0.08 * Math.sin(nx * 3.3 - t * 0.15 + 2) + warp * 1.4;
        const b1 = Math.exp(-Math.pow((ny - yc1) / 0.13, 2)), b2 = Math.exp(-Math.pow((ny - yc2) / 0.1, 2));
        const rays = 0.82 + 0.18 * Math.sin(nx * 22 + t * 0.5 + Math.sin(nx * 7) * 2);
        const gr = b1 * rays * 0.9, vi = b2 * rays * 0.8;
        let a = clamp((gr + vi) * intensity * 0.8 * (1 - ny * 0.5), 0, 1) * (1 - smooth((ny - 0.3) / 0.3));
        // estrelas: poucas e discretas
        let col = 0;
        if (a > 0.04) {
          const r = Math.round(60 * gr + 150 * vi), g = Math.round(255 * gr + 60 * vi), b = Math.round(160 * gr + 255 * vi);
          col = (((Math.min(255, a * 120) | 0) << 24) | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)) >>> 0;
        }
        if (col === 0) {
          const sh = hash(x, y, 91);
          if (sh > 0.9965) {
            const tw = 0.5 + 0.5 * Math.sin(t * 2 + sh * 400);
            col = (((90 + tw * 140) | 0) << 24 | 0x00f0e8e0) >>> 0;
          }
        }
        auroraU[y * aw + x] = col;
      }
    }
    auroraCx.putImageData(auroraIm, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    // só no horizonte (terço de cima), somando luz: não lava os sprites
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    ctx.drawImage(auroraCv, 0, 0, aw, ah * 0.62, 0, 0, w, h * 0.31);
    ctx.restore();
  }

  function drawLight(ctx, w, h) {
    if (!C || !scene || !G.Camera) return;
    const L = Lt, cam = G.Camera;
    nowT = performance.now() / 1000;
    ctx.save();
    // céu escurece
    const dk = darkness(L);
    ctx.fillStyle = `rgba(4,6,22,${dk})`;
    ctx.fillRect(0, 0, w, h);
    // aurora + estrelas no horizonte
    drawAurora(ctx, w, h, L);
    // vinheta fria
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.38, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(2,4,16,0)');
    g.addColorStop(1, 'rgba(2,4,16,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    if (G.SkyAct && L < 99) G.SkyAct.drawLightFx(ctx, w, h, L, C);
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars,
    drawFloor, drawables, drawLight, drawWind,
    util: { hash, rng, mk, u32, clamp, lerp, smooth, mod, sn },
    get L() { return Lt; },
    get pick() { return pick; },
    get active() { return !!C; },
    get center() { return C; },
    get now() { return nowT; },
    get RB() { return RB * PX; },
    get ROUT() { return ROUT * PX; }
  };
})();
