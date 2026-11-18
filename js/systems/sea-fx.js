/* ============ sea-fx.js — Santuário das Correntes (arena do Lugia) ============
 * "O mar perde o ritmo": plataforma circular de pedra no meio do oceano, sob tempestade.
 * Piso de placas azul-acinzentadas em anéis, bandas de runas gastas, sulcos por onde a água
 * entra e volta ao mar, poças que refletem o céu, quatro pilares quebrados nos pontos
 * cardeais e, no centro, a bacia onde o Lugia nasce. Em volta, o oceano (animado em baixa
 * resolução: ondas, redemoinho, sombra sob a água, anéis de luz) e a chuva inclinada.
 *
 * Tudo é procedural, em células de G.Sprites.PX píxeis. As peças pesadas (piso, runas,
 * pilares) são feitas uma vez; o resto sai de funções do tempo local L (segundos depois do
 * teletransporte), então pular a cena (skip) é só mudar L.
 *
 * O region-boss.js só chama: prepare · start · tick · camTarget · bars · drawFloor ·
 * drawables · drawLight · final · stop. A linha do tempo está em M.
 */
G.SeaFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const easeOut = u => { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
  const sn = v => Math.round(v / PX) * PX;
  const mod = (a, n) => ((a % n) + n) % n;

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
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.62 + vnoise(x * 2.1, y * 2.1, s + 5) * 0.38;
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const u32 = h => {
    const n = parseInt(h.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  };

  /* ---------------- paletas ---------------- */
  const ST = ['#0a1420', '#122032', '#1a2f46', '#243f5a', '#2f5070', '#3d6585', '#5185a6', '#7aa9c4'].map(u32);
  const RK = ['#060c14', '#0d1722', '#16232f', '#223340', '#324656', '#4a6070'].map(u32);
  const WT = ['#050d18', '#08182a', '#0c2640', '#12385a'].map(u32);
  const MS = ['#0f2a33', '#173c46', '#1f4d55'].map(u32);
  const GL = ['#1d5f8f', '#3a9bd0', '#8fd8f5', '#e8fbff'];
  const GL32 = GL.map(u32);
  const sc8 = (arr, i) => arr[clamp(i | 0, 0, arr.length - 1)];

  /* ---------------- geometria ---------------- */
  const RB = 22.5;            // raio caminhável (= ARENA_R - 1.5)
  const HALF = 400;           // meia-largura do piso em células (25 tiles)
  const FACE = 9;             // altura do paredão da plataforma (células)
  const R_BASIN = 3.6;        // bacia central (= `lake` do tema)
  const BANDS = [9.5, 15.7];  // centros das bandas de runas
  const SUB = [[4.7, 6.85, 14, 0], [6.85, 9.0, 18, 0.5], [10.0, 12.6, 22, 0.25], [12.6, 15.2, 26, 0.7], [16.2, 19.35, 34, 0.1], [19.35, 22.5, 40, 0.55]];
  const NGRV = 8, G0 = TAU / 16;
  const PILLARS = [[-1, -14], [12, -1], [-1, 12], [-14, -1]];   // 2×2 tiles, N · L · S · O
  const HOV = 74;             // altura do Lugia no ar (px)
  const SEA_K = 4;            // px de mundo por pixel do mar (baixa resolução)

  /* ---------------- linha do tempo (s depois do teletransporte) ---------------- */
  const M = {
    SIL: 3.6,        // o som de onda some
    GLOW0: 3.9, GLOW1: 6.0,     // brilho azul nos sulcos, da borda ao centro
    SHAD0: 5.6, SHAD1: 10.0,    // sombra sob a água
    SWIRL0: 6.4,     // o mar começa a girar
    RINGS: 7.6,      // anéis baixos e luminosos
    FLASH2: 9.2,     // relâmpago: forma alada lá embaixo
    WHIRL: 10.6,     // redemoinho se abre no centro
    HEAD: 12.0,      // cabeça e costas
    EMERGE: 14.0,    // o corpo sai
    RISE_END: 15.4,  // suspenso
    WING1: 16.6,     // primeiro bater de asas: rajada circular
    WING2: 18.8,     // segundo: as nuvens se abrem
    CALL: 20.8,      // o chamado
    RUNES0: 21.2, RUNES1: 23.4, // inscrições acendem uma a uma
    STEADY: 23.0,    // o mar reencontra o compasso
    LEAN: 23.8,      // inclina, avalia o jogador
    FLAP3: 25.4,     // último bater de asas
    WIPE: 25.9,      // vento apaga as runas
    BACK: 27.0,      // câmera volta ao jogador
    END: 28.6
  };

  let ts = 32, C = null, Lt = 99, nowT = 0, anim = null, scene = null;
  let floorSet = null, finalBase = null, lastLight = 0;
  let sfxT = {};

  /* ================= relógios (função do tempo local) ================= */
  const CL_DT = 0.05, CL_N = 800;
  let scT = null, rcT = null;
  function scRate(L) {
    if (L < M.SIL) return 1;
    if (L < M.SIL + 0.3) return 1 - smooth((L - M.SIL) / 0.3) * 0.97;
    if (L < M.STEADY) return 0.03;
    return 0.03 + 0.97 * smooth((L - M.STEADY) / 1.2);
  }
  function rcRate(L) {
    if (L < M.SWIRL0) return 0;
    const up = smooth((L - M.SWIRL0) / 3.0) * 0.5;
    if (L < M.STEADY) return up - (L > M.WHIRL ? 0.1 * smooth((L - M.WHIRL) / 3) : 0);
    return lerp(0.4, 0.22, smooth((L - M.STEADY) / 3));
  }
  function clocks() {
    if (scT) return;
    scT = new Float32Array(CL_N + 1); rcT = new Float32Array(CL_N + 1);
    let s = 0, r = 0;
    for (let i = 0; i <= CL_N; i++) {
      scT[i] = s; rcT[i] = r;
      s += CL_DT * scRate(i * CL_DT); r += CL_DT * rcRate(i * CL_DT);
    }
  }
  function tab(T, L) {
    const x = clamp(L / CL_DT, 0, CL_N - 1), i = Math.floor(x);
    return lerp(T[i], T[i + 1], x - i);
  }
  function scOf(L) {
    if (L >= 99) return finalBase ? finalBase.sc + (nowT - finalBase.t) : nowT;
    return tab(scT, L);
  }
  function rcOf(L) {
    if (L >= 99) return finalBase ? finalBase.rc + (nowT - finalBase.t) * 0.22 : nowT * 0.22;
    return tab(rcT, L);
  }

  /* ================= PILARES ================= */
  const pillarSpr = [];
  function pillarBuild(v) {
    const W = 46, Hh = 74;
    const cv = mk(W, Hh), c = cv.getContext('2d');
    const r = rng(900 + v * 17);
    const cx = 23, R = 13, baseY = 64;
    const top0 = 14 + Math.floor(r() * 14);
    const prof = [];
    let yv = top0;
    for (let x = cx - R; x <= cx + R; x++) {
      yv += (r() - 0.5) * 5;
      if (r() < 0.12) yv += (r() - 0.5) * 12;
      yv = clamp(yv, top0 - 7, top0 + 9);
      prof[x] = Math.round(yv);
    }
    const fill = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const hex = u => '#' + [(u & 255), (u >> 8) & 255, (u >> 16) & 255].map(n => n.toString(16).padStart(2, '0')).join('');
    // plinto
    for (let x = cx - 17; x <= cx + 17; x++) {
      const k = (x - cx) / 17;
      const ii = k < -0.4 ? 5 : k < 0.2 ? 4 : k < 0.65 ? 3 : 2;
      fill(x, baseY - 2, 1, 6, hex(ST[ii]));
    }
    fill(cx - 17, baseY - 2, 35, 1, hex(ST[7]));
    fill(cx - 17, baseY + 3, 35, 1, hex(ST[0]));
    // fuste, em tambores
    for (let x = cx - R; x <= cx + R; x++) {
      const k = (x - cx) / R;
      const ii = k < -0.62 ? 6 : k < -0.2 ? 5 : k < 0.28 ? 4 : k < 0.66 ? 3 : 2;
      const ytop = prof[x];
      for (let y = ytop; y < baseY - 2; y++) {
        let col = ST[ii];
        const drum = (y - top0) % 13;
        if (drum === 0) col = ST[Math.max(0, ii - 2)];
        else if (drum === 1) col = ST[Math.min(7, ii + 1)];
        else if (hash(x, y, 90 + v) < 0.06) col = ST[Math.max(0, ii - 1)];
        // musgo e craca na base
        if (y > baseY - 12) {
          const m = hash(x, y, 71 + v);
          if (m < 0.34 + (y - (baseY - 12)) * 0.02) col = MS[hash(x, y, 72) < 0.5 ? 0 : 1];
          if (y > baseY - 8 && hash(x, y, 73) < 0.07) col = ST[7];
        }
        c.fillStyle = hex(col);
        c.fillRect(x, y, 1, 1);
      }
      // quebra: borda clara no topo
      c.fillStyle = hex(ST[7]);
      c.fillRect(x, ytop, 1, 1);
      if (k < 0.3) { c.fillStyle = hex(ST[6]); c.fillRect(x, ytop + 1, 1, 1); }
    }
    // rachaduras
    c.fillStyle = hex(ST[0]);
    for (let i = 0; i < 3; i++) {
      let x = cx - R + 3 + Math.floor(r() * (2 * R - 6)), y = top0 + 5 + Math.floor(r() * 6);
      for (let k = 0; k < 8 + Math.floor(r() * 10); k++) {
        c.fillRect(x, y, 1, 1);
        y++; if (r() < 0.45) x += r() < 0.5 ? -1 : 1;
      }
    }
    // face de cima: a ruptura
    c.fillStyle = hex(ST[5]);
    for (let x = cx - R + 1; x <= cx + R - 1; x++) {
      const y0 = prof[x] - 1;
      c.fillRect(x, y0, 1, 1);
    }
    // entulho no pé
    for (let i = 0; i < 7; i++) {
      const bx = cx + Math.round((r() - 0.5) * 34), by = baseY + 2 + Math.floor(r() * 3), bw = 2 + Math.floor(r() * 3);
      fill(bx, by - 1, bw, 2, hex(ST[3 + Math.floor(r() * 2)]));
      fill(bx, by - 1, bw, 1, hex(ST[6]));
    }
    // runa gasta no meio do fuste (máscara do brilho vai junto)
    const rune = mk(W, Hh), rc = rune.getContext('2d');
    const gy = Math.min(baseY - 20, top0 + 16);
    const pts = [[0, 0], [0, 5], [3, 2], [-3, 2], [0, 8]];
    for (const [dx, dy] of pts) {
      c.fillStyle = hex(ST[0]); c.fillRect(cx + dx - 1, gy + dy, 2, 1);
      rc.fillStyle = GL[2]; rc.fillRect(cx + dx - 1, gy + dy, 2, 1);
    }
    return { cv, rune, W, Hh, cx, baseY };
  }

  /* ================= RUNAS ================= */
  let glyphs = null;
  function buildGlyphs() {
    if (glyphs) return glyphs;
    glyphs = [];
    for (let v = 0; v < 12; v++) {
      const r = rng(400 + v * 31);
      const cv = mk(9, 11), g = cv.getContext('2d');
      const px = [[1, 1], [4, 1], [7, 1], [1, 5], [4, 5], [7, 5], [1, 9], [4, 9], [7, 9]];
      let a = px[Math.floor(r() * 9)];
      g.fillStyle = '#fff';
      for (let s = 0; s < 3 + Math.floor(r() * 2); s++) {
        const b = px[Math.floor(r() * 9)];
        // linha de Bresenham simples
        let x0 = a[0], y0 = a[1];
        const dx = Math.abs(b[0] - x0), dy = -Math.abs(b[1] - y0), sx = x0 < b[0] ? 1 : -1, sy = y0 < b[1] ? 1 : -1;
        let err = dx + dy, guard = 0;
        for (;;) {
          g.fillRect(x0, y0, 1, 1);
          if ((x0 === b[0] && y0 === b[1]) || ++guard > 30) break;
          const e2 = 2 * err;
          if (e2 >= dy) { err += dy; x0 += sx; }
          if (e2 <= dx) { err += dx; y0 += sy; }
        }
        a = b;
      }
      if (r() < 0.5) g.fillRect(4 + (r() < 0.5 ? -2 : 2), 3, 1, 1);
      glyphs.push(cv);
    }
    return glyphs;
  }

  /* ================= PISO ================= */
  function grooveAng(k, rc) { return G0 + k * (TAU / NGRV) + 0.035 * Math.sin(rc * 0.9 + k * 2.1); }
  function buildFloor() {
    const N = HALF * 2;
    const cv = mk(N, N), cx = cv.getContext('2d');
    const img = cx.createImageData(N, N), d = new Uint32Array(img.data.buffer);
    const top = new Uint8Array(N * N);
    const pool = new Uint8Array(N * N);
    const gMask = new Uint8Array(N * N);
    const rail = new Uint8Array(N * N);
    const r = rng(2490);
    // poças: entre as bandas, longe dos sulcos
    const pools = [];
    const zones = [[5.6, 8.4], [11.0, 14.4], [17.0, 21.0], [5.6, 8.4], [11.0, 14.4], [17.0, 21.0], [11.0, 14.4], [17.0, 21.0], [5.6, 8.4], [17.0, 21.0], [11.0, 14.4], [17.0, 21.0]];
    let guard = 0;
    while (pools.length < 12 && guard++ < 200) {
      const z = zones[pools.length % zones.length];
      const rr = lerp(z[0], z[1], r()), aa = r() * TAU;
      const nearG = Math.abs(((aa - G0 + TAU / 16) % (TAU / 8) + TAU / 8) % (TAU / 8) - TAU / 16);
      if (nearG < 0.20 / (rr / 10 + 0.5)) continue;
      // longe dos pilares (N, L, S, O a 13 tiles)
      const ang4 = Math.abs(((aa + TAU / 8) % (TAU / 4) + TAU / 4) % (TAU / 4) - TAU / 8);
      if (rr > 11.5 && ang4 < 0.2) continue;
      const p = { x: rr * 16 * Math.cos(aa), y: rr * 16 * Math.sin(aa), rx: 8 + Math.floor(r() * 12), ry: 4 + Math.floor(r() * 5), s: 600 + pools.length };
      if (pools.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 48)) continue;
      pools.push(p);
    }
    const inPool = (px, py) => {
      for (let i = 0; i < pools.length; i++) {
        const p = pools[i];
        const dx = (px - p.x) / p.rx, dy = (py - p.y) / p.ry;
        if (dx > 1.4 || dy > 1.4 || dx < -1.4 || dy < -1.4) continue;
        const nz = (vnoise(px * 0.22, py * 0.22, p.s) - 0.5) * 0.8;
        if (dx * dx + dy * dy < 1 + nz) return i + 1;
      }
      return 0;
    };
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const px = x - HALF + 0.5, py = y - HALF + 0.5;
        const dc = Math.hypot(px, py), rc = dc / 16;
        if (rc > 25.2) continue;
        const a = Math.atan2(py, px);
        const edge = 23.2 + 1.5 * fbm(Math.cos(a) * 2.4 + 9, Math.sin(a) * 2.4 + 9, 11);
        if (rc > edge) continue;
        const i = y * N + x;
        top[i] = 1;
        // sulco mais próximo
        const kk = Math.round((a - G0) / (TAU / NGRV));
        const ga = grooveAng(kk, rc);
        const dperp = Math.abs(Math.sin(a - ga)) * dc * (Math.cos(a - ga) > 0 ? 1 : 9);
        let col;
        // -------- borda de rocha --------
        if (rc >= RB) {
          const j = Math.floor(y / 6), xo = Math.floor(hash(j, 7, 3) * 9), i2 = Math.floor((x + xo) / 9);
          let k = 3 + Math.floor(hash(i2, j, 5) * 2);
          const sx = (x + xo) % 9;
          if (y % 6 === 0 || sx === 0) k = 0; else if (y % 6 === 1) k += 1; else if (hash(x, y, 8) < 0.1) k += (hash(x, y, 9) < 0.5 ? -1 : 1);
          if (rc > edge - 1.1) k -= 1;
          if (rc < RB + 0.45) k = Math.max(k, 3);
          col = sc8(RK, k);
          if (dperp < 3.2 && rc > 4.7) col = dperp < 2.0 ? sc8(WT, 0) : sc8(RK, 1);
          d[i] = col;
          continue;
        }
        // -------- sulcos (do coping até a borda) --------
        if (rc > 4.7 && dperp < 3.2) {
          gMask[i] = dperp < 1.9 ? 2 : 1;
          if (dperp < 1.5) col = sc8(WT, 0);
          else if (dperp < 2.3) col = sc8(WT, 1);
          else col = Math.cos(a - ga) * Math.sin(a - ga) > 0 ? sc8(ST, 6) : sc8(ST, 1);
          d[i] = col;
          continue;
        }
        // -------- bacia --------
        if (rc < R_BASIN) {
          let k = rc > R_BASIN - 0.45 ? 1 : 0;
          if (hash(x, y, 33) < 0.05) k++;
          d[i] = sc8(WT, k);
          continue;
        }
        // -------- coping da bacia --------
        if (rc < 4.7) {
          const f = (a / TAU + 1) * 24;
          const fr = f - Math.floor(f);
          let k = 5 + (hash(Math.floor(f), 3, 12) < 0.3 ? -1 : hash(Math.floor(f), 3, 13) > 0.8 ? 1 : 0);
          const dsg = Math.min(fr, 1 - fr) * rc * 16 * TAU / 24;
          if (dsg < 0.55) k = 1;
          else if (dsg < 1.5 && fr < 0.5) k += 1;
          if (rc < R_BASIN + 0.3) { k = 1; } else if (rc < R_BASIN + 0.65) { k = 7; rail[i] = 1; }
          else if (rc > 4.45) { k = 2; }
          else if (hash(x, y, 14) < 0.07) k += (hash(x, y, 15) < 0.5 ? -1 : 1);
          d[i] = sc8(ST, k);
          continue;
        }
        // -------- bandas de runas (rebaixadas) --------
        let band = -1;
        for (let b = 0; b < 2; b++) if (Math.abs(rc - BANDS[b]) < 0.5) band = b;
        if (band >= 0) {
          const e = Math.abs(rc - BANDS[band]) * 16;
          let k = 2;
          if (e > 7.2) { k = 7; rail[i] = 1; } else if (e > 6.2) k = 1;
          else if (hash(x, y, 21) < 0.08) k = 1 + (hash(x, y, 22) < 0.5 ? 1 : 0);
          const w = fbm(px * 0.04, py * 0.04, 6) < 0.3;
          if (w && k === 2) k = 1;
          d[i] = sc8(ST, k);
          continue;
        }
        // -------- placas --------
        let si = -1;
        for (let s = 0; s < SUB.length; s++) if (rc >= SUB[s][0] && rc < SUB[s][1]) { si = s; break; }
        if (si < 0) si = rc < 10 ? 1 : rc < 16 ? 3 : 5;
        const sb = SUB[si];
        const f = (a / TAU + 1) * sb[2] + sb[3];
        const j = Math.floor(f), fr = f - j;
        const dseg = Math.min(fr, 1 - fr) * rc * 16 * TAU / sb[2];
        const dr = Math.min(rc - sb[0], sb[1] - rc) * 16;
        const hh = hash(si, j, 41);
        let k = 4 + (hh < 0.3 ? -1 : hh > 0.78 ? 1 : 0);
        if (rc > 20.9) k -= 1;                                  // beira molhada
        const wet = fbm(px * 0.03 + 3, py * 0.03, 17);
        const gr = hash(x, y, 5);
        if (wet < 0.30) {
          col = sc8(MS, 1 + (gr < 0.35 ? 1 : 0) - (gr > 0.92 ? 1 : 0));
          if (rc > 20.9) col = sc8(MS, 0);
        } else {
          if (gr < 0.07) k += (gr < 0.035 ? -1 : 1);
          else if (gr > 0.994) k = 7;
          const cn = vnoise(px * 0.15, py * 0.15, 7);
          if (Math.abs(cn - 0.5) < 0.016 && vnoise(px * 0.05, py * 0.05, 8) > 0.45) k = 1;
          // lascado: borda superior-esquerda da placa
          col = sc8(ST, k);
        }
        if (dseg < 0.55 || dr < 0.55) col = sc8(ST, 0);
        else if ((dseg < 1.5 && fr < 0.5) || (dr < 1.5 && rc - sb[0] < 1.5 / 16 + 0.001)) col = sc8(ST, Math.min(7, k + 1));
        const pl = inPool(px, py);
        if (pl) { pool[i] = pl; col = sc8(WT, 1 + (hash(x, y, 50) < 0.3 ? 1 : 0)); }
        d[i] = col;
      }
    }
    // bordas das poças + paredão (face sul da plataforma)
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const i = y * N + x;
        if (pool[i] || !top[i]) continue;
        if (pool[i + N] || pool[i + 1]) d[i] = sc8(ST, 1);
        else if (pool[i - N]) d[i] = sc8(ST, 6);
        else if (pool[i - 1]) d[i] = sc8(ST, 2);
      }
    }
    for (let x = 0; x < N; x++) {
      let last = -999;
      for (let y = 0; y < N; y++) {
        const i = y * N + x;
        if (top[i]) { last = y; continue; }
        const k = y - last;
        if (k >= 1 && k <= FACE) {
          const st = hash(x >> 1, 3, 61);
          let ci = 3 - Math.floor((k - 1) / 3);
          if (st < 0.28) ci -= 1; else if (st > 0.9) ci += 1;
          if (k === 1) ci = 0;
          let col = sc8(RK, ci);
          if (k >= FACE - 1) col = sc8(MS, hash(x, y, 62) < 0.5 ? 0 : 1);
          else if (hash(x, y, 63) < 0.05) col = sc8(RK, ci - 1);
          d[i] = col;
        }
      }
    }
    cx.putImageData(img, 0, 0);
    // ---------- runas: gravadas (escuro) e brilho (claro) ----------
    const gl = buildGlyphs();
    const rg = mk(N, N), rgc = rg.getContext('2d');
    rgc.imageSmoothingEnabled = false; cx.imageSmoothingEnabled = false;
    const runes = [];
    const carve = (g, X, Y, ang) => {
      const lip = mk(9, 11);
      const lc = lip.getContext('2d');
      lc.drawImage(g, 0, 0);
      lc.globalCompositeOperation = 'source-in';
      lc.fillStyle = '#7aa9c4'; lc.fillRect(0, 0, 9, 11);
      const dk = mk(9, 11), dc2 = dk.getContext('2d');
      dc2.drawImage(g, 0, 0);
      dc2.globalCompositeOperation = 'source-in';
      dc2.fillStyle = '#060e18'; dc2.fillRect(0, 0, 9, 11);
      cx.save(); cx.translate(X, Y); cx.rotate(ang + Math.PI / 2);
      cx.globalAlpha = 0.55; cx.drawImage(lip, -4, -4);
      cx.globalAlpha = 1; cx.drawImage(dk, -5, -5);
      cx.restore();
      const gc = mk(9, 11), gcc = gc.getContext('2d');
      gcc.drawImage(g, 0, 0);
      gcc.globalCompositeOperation = 'source-in';
      gcc.fillStyle = GL[3]; gcc.fillRect(0, 0, 9, 11);
      rgc.save(); rgc.translate(X, Y); rgc.rotate(ang + Math.PI / 2);
      rgc.globalAlpha = 0.28; rgc.drawImage(gc, -6, -5); rgc.drawImage(gc, -4, -5); rgc.drawImage(gc, -5, -6); rgc.drawImage(gc, -5, -4);
      rgc.globalAlpha = 1; rgc.drawImage(gc, -5, -5);
      rgc.restore();
    };
    for (let b = 0; b < 2; b++) {
      const rr = BANDS[b] * 16, n = Math.round(TAU * rr / 12.5);
      for (let q = 0; q < n; q++) {
        const aa = (q + 0.5) / n * TAU + b * 0.07;
        const nearG = Math.abs(((aa - G0 + TAU / 16) % (TAU / 8) + TAU / 8) % (TAU / 8) - TAU / 16);
        if (nearG < 4.6 / rr) continue;
        const X = HALF + Math.cos(aa) * rr, Y = HALF + Math.sin(aa) * rr;
        const v = Math.floor(hash(q, b, 77) * 12);
        carve(gl[v], X, Y, aa);
        runes.push({ x: Math.cos(aa) * rr * PX, y: Math.sin(aa) * rr * PX, a: aa, b, r: BANDS[b], ord: 0, h: hash(q, b, 78), X, Y });
      }
    }
    // ordem de acender: do sul, no sentido horário
    for (const q of runes) q.ord = mod(q.a - Math.PI / 2, TAU) / TAU;
    // máscaras de brilho: sulcos e trilhos
    const mkMask = (m, colFn) => {
      const c = mk(N, N), cc = c.getContext('2d'), im = cc.createImageData(N, N), dd = new Uint32Array(im.data.buffer);
      for (let i = 0; i < m.length; i++) if (m[i]) dd[i] = colFn(m[i], i);
      cc.putImageData(im, 0, 0);
      return c;
    };
    const gGroove = mkMask(gMask, (v, i) => (v === 2 ? GL32[2] : GL32[0]));
    const gRail = mkMask(rail, () => GL32[1]);
    // poças: máscara por poça
    const poolSpr = pools.map((p, idx) => {
      const w = Math.ceil(p.rx * 2 * 1.5) + 4, h = Math.ceil(p.ry * 2 * 1.5) + 4;
      const m = mk(w, h), mc = m.getContext('2d'), im = mc.createImageData(w, h), dd = new Uint32Array(im.data.buffer);
      const ox = Math.round(p.x) - (w >> 1), oy = Math.round(p.y) - (h >> 1);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const gx = Math.round(ox + xx + HALF), gy = Math.round(oy + yy + HALF);
        if (pool[gy * N + gx] === idx + 1) dd[yy * w + xx] = 0xffffffff;
      }
      mc.putImageData(im, 0, 0);
      return { x: p.x, y: p.y, w, h, ox, oy, mask: m, s: p.s };
    });
    return { cv, rg, gGroove, gRail, N, runes, pools: poolSpr };
  }

  /* ================= GEOMETRIA DOS SULCOS PARA A ÁGUA QUE CORRE ================= */
  function groovePt(k, s) {   // s: 0 (borda) .. 1 (bacia)
    const rc = lerp(23.6, 4.9, s);
    const a = grooveAng(k, rc);
    return [Math.cos(a) * rc * ts, Math.sin(a) * rc * ts];
  }

  /* ================= CENA (listas determinísticas) ================= */
  function build() {
    const r = rng(7711);
    // ondas que batem na borda (tempo do mar `sc`, ângulo, largura)
    const hits = [];
    const ts0 = [0.35, 1.05, 1.5, 2.25, 2.7, 3.15, 3.42];
    const ang0 = [1.05, 0.62, 1.72, 1.28, 0.28, 1.95, 0.9];
    for (let i = 0; i < ts0.length; i++) hits.push({ t: ts0[i], a: ang0[i], w: 120 + r() * 90, k: Math.round((ang0[i] - G0) / (TAU / NGRV)), seed: i });
    // relâmpagos: [tempo, força]
    const bolts = [[1.4, 0.55], [2.95, 0.4], [3.1, 0.25], [M.FLASH2, 1.0], [M.FLASH2 + 0.32, 0.6], [M.WING2 + 0.5, 0.35], [M.WIPE + 0.2, 0.5], [M.BACK + 0.4, 0.45]];
    // lascas de pedra soltas pelo primeiro bater de asas
    const chips = [];
    for (let i = 0; i < 16; i++) {
      const a = r() * TAU, rr = lerp(2.2, 11, r()) * ts;
      chips.push({ a, r0: rr, d: lerp(30, 120, r()), s: 1 + Math.floor(r() * 2), spin: (r() - 0.5) * 6, ph: r(), pil: i < 8 ? i % 4 : -1 });
    }
    return { hits, bolts, chips };
  }

  /* ================= SOMBRA / SILHUETA DO LUGIA (vista de cima) ================= */
  function lugiaShape(g, len, detail, alpha, col) {
    const w = (u, v) => [u * len, v * len];
    g.save();
    g.fillStyle = col; g.globalAlpha = alpha;
    g.beginPath();
    const pts = [
      [0.50, 0], [0.42, 0.045], [0.30, 0.05], [0.20, 0.075],
      [0.12, 0.30], [-0.02, 0.50], [-0.16, 0.54], [-0.10, 0.34], [-0.14, 0.16],
      [-0.30, 0.09], [-0.46, 0.04], [-0.58, 0.0]
    ];
    const half = pts.map(p => w(p[0], p[1]));
    g.moveTo(half[0][0], half[0][1]);
    for (let i = 1; i < half.length; i++) g.lineTo(half[i][0], half[i][1]);
    for (let i = half.length - 2; i >= 1; i--) g.lineTo(half[i][0], -half[i][1]);
    g.closePath(); g.fill();
    if (detail > 0) {
      g.globalAlpha = detail * 0.8;
      g.strokeStyle = '#9ee0ff'; g.lineWidth = 3;
      g.stroke();
      g.globalAlpha = detail * 0.5; g.fillStyle = '#e8fbff';
      g.beginPath(); g.moveTo(0.42 * len, 0); g.lineTo(0.12 * len, 0.03 * len); g.lineTo(-0.3 * len, 0.0); g.lineTo(0.12 * len, -0.03 * len); g.closePath(); g.fill();
    }
    g.restore();
  }
  const shadowAng = L => -2.35 + 0.62 * (L - M.SHAD0);
  const SHADOW_R = 27;
  function shadowPose(L) {
    const a = shadowAng(L), rr = SHADOW_R * ts;
    return { x: C.x + Math.cos(a) * rr, y: C.y + Math.sin(a) * rr, h: a + Math.PI / 2 };
  }
  function shadowAlpha(L) {
    if (L < M.SHAD0 || L > M.SHAD1) return 0;
    return smooth((L - M.SHAD0) / 0.9) * (1 - smooth((L - (M.SHAD1 - 0.9)) / 0.9));
  }

  /* ================= clima: relâmpagos, escuridão, claro do céu ================= */
  function env(d) {
    if (d < 0) return 0;
    return Math.min(1, Math.exp(-d * 6) + (d > 0.17 ? 0.7 * Math.exp(-(d - 0.17) * 7) : 0));
  }
  function flashOf(L) {
    if (L >= 99) {
      const t = nowT;
      const k = Math.floor(t / 7.3), ph = t - k * 7.3, off = 2 + hash(k, 3, 5) * 4;
      return ph > off ? 0.4 * env(ph - off) : 0;
    }
    let f = 0;
    for (const b of scene.bolts) f = Math.max(f, b[1] * env(L - b[0]));
    return f;
  }
  function darkness(L) {
    if (L >= 99) return 0.30;
    let k = 0.50;
    k += 0.06 * smooth((L - M.SIL) / 1.5);
    k -= 0.26 * smooth((L - M.WING2 + 0.2) / 1.6) * (1 - smooth((L - (M.WIPE - 0.4)) / 1.0));
    k += 0.04 * smooth((L - M.WIPE) / 1.2);
    k -= 0.2 * smooth((L - M.BACK) / 1.4);
    return clamp(k, 0, 1);
  }
  /** Quanto o céu está aberto sobre o Lugia (0..1). */
  function skyOpen(L) {
    if (L >= 99) return 0;
    return smooth((L - M.WING2 + 0.2) / 1.6) * (1 - smooth((L - (M.WIPE - 0.4)) / 1.0));
  }
  function rainK(L) {
    if (L >= 99) return 0;
    return 1 - 0.7 * smooth((L - M.WING2) / 1.0) * (1 - smooth((L - M.WIPE) / 1.0));
  }
  function domeR(L) {
    if (L < M.HEAD) return 0;
    let r = 130;
    if (L >= M.WING1) {
      const u = (L - M.WING1);
      r = u < 0.9 ? lerp(130, 760, easeOut(u / 0.9)) : lerp(760, 170, smooth((u - 0.9) / 1.6));
    }
    if (L >= M.WING2) { const u = L - M.WING2; r = u < 1.0 ? lerp(170, 520, easeOut(u / 1.0)) : lerp(520, 200, smooth((u - 1.0) / 1.8)); }
    if (L > M.WIPE) r *= 1 - smooth((L - M.WIPE) / 1.0);
    return r;
  }

  /* ================= POSE DO LUGIA ================= */
  function lugiaPose(L) {
    if (L >= 99 || L < M.HEAD) return { vis: false };
    let dip = 0, lift = 0, clip = false, push = 1;
    if (L < M.EMERGE) {
      dip = lerp(135, 14, smooth((L - M.HEAD) / (M.EMERGE - M.HEAD)));
      clip = true;
    } else if (L < M.RISE_END) {
      const k = smooth((L - M.EMERGE) / (M.RISE_END - M.EMERGE));
      dip = lerp(14, 0, clamp((L - M.EMERGE) / 0.5, 0, 1));
      lift = HOV * k;
      clip = lift < 10;
    } else {
      lift = HOV + 3 * Math.sin((L - M.RISE_END) * 1.3);
      if (L >= M.LEAN && L < M.FLAP3) push = 1 + 0.05 * smooth((L - M.LEAN) / 1.0);
      if (L >= M.FLAP3) push = 1.05 - 0.05 * smooth((L - M.FLAP3) / 0.8);
      if (L > M.BACK) lift = lerp(lift, 0, smooth((L - M.BACK) / (M.END - M.BACK)));
    }
    return { vis: true, dip, lift, clip, push };
  }

  /* ================= PREPARO / API ================= */
  function prepare(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    clocks();
    if (!floorSet) floorSet = buildFloor();
    if (!pillarSpr.length) for (let v = 0; v < 4; v++) pillarSpr.push(pillarBuild(v));
    buildGlyphs();
  }
  /** prepare() en pasos pequeños (uno por fotograma desde region-boss). */
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    return [
      () => { clocks(); if (!floorSet) floorSet = buildFloor(); },
      ...[0, 1, 2, 3].map(v => () => { if (pillarSpr.length <= v) pillarSpr.push(pillarBuild(v)); }),
      () => buildGlyphs()
    ];
  }
  function start(center, skin) {
    ts = G.Tiles.T * PX;
    prepare(ts);
    C = { x: center.x, y: center.y };
    Lt = 0; finalBase = null; sfxT = {};
    scene = build();
    seaTexGet();
    anim = new G.Sprites.Animator(249, 1, false, skin || '');
    anim.dir = 0;
    anim.loop('Idle', 1);
    rain = null; lastLight = 0;
  }
  function stop() {
    C = null; scene = null; anim = null; Lt = 99; finalBase = null;
    if (G.Audio && G.Audio.seaAir) G.Audio.seaAir(-1, 0, 0, 0);
  }
  function setLocal(L) { Lt = L; }
  function final() {
    nowT = performance.now() / 1000;
    finalBase = { sc: tab(scT, M.END), rc: tab(rcT, M.END), t: nowT };
    Lt = 99;
    if (G.Audio && G.Audio.seaAir) G.Audio.seaAir(0.3, 0.3, 0.3, 0, 0.12);
  }
  function marks(portT) {
    const T = { TITLE: 0.8, FLASH: 3.2, PORT: portT };
    for (const k in M) T[k] = portT + M[k];
    T.DESC = 999; T.LAND = T.BACK;
    return T;
  }
  function pillarTiles() { return PILLARS; }

  /* ================= tick: sons, partículas, anim ================= */
  function tick(prev, L, dt) {
    if (!C || !scene) return;
    nowT += dt;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX;
    const pose = lugiaPose(L);
    // ---- cama de som ----
    if (A.seaAir) {
      const swell = L < M.SIL ? 0.7 : L < M.STEADY ? 0 : 0.35 * smooth((L - M.STEADY) / 1.5);
      const wind = (0.3 + 0.35 * smooth((L - M.SWIRL0) / 3)) * (1 - 0.5 * skyOpen(L));
      const drone = 0.85 * smooth((L - M.SHAD0) / 2.5) * (1 - 0.6 * smooth((L - M.CALL) / 2));
      const swellRate = L < M.SIL ? 0.17 : 0.11;
      A.seaAir(wind, swell, 0.45 * rainK(L) + 0.1, drone, swellRate);
    }
    // ---- ondas que batem ----
    for (const h of scene.hits) {
      if (at(h.t)) {
        A.sfx('seaCrash', { k: 0.8 + 0.3 * (h.seed % 3) / 2 });
        G.Camera.kick(0.14);
        const px = C.x + Math.cos(h.a) * 23.2 * ts, py = C.y + Math.sin(h.a) * 23.2 * ts;
        for (let i = 0; i < 12; i++) {
          if (!G.Camera.sees(px, py, 80)) break;
          FX.px(px + G.U.rand(-60, 60), py - 4, i % 3 ? '#ffffff' : '#c8e8ff', { vx: G.U.rand(-60, 60) - Math.cos(h.a) * 120, vy: G.U.rand(-260, -90) - Math.sin(h.a) * 60, grav: 520, drag: 0.99, life: G.U.rand(0.5, 0.9), size: Math.random() < 0.3 ? 2 : 1 });
        }
      }
    }
    if (at(M.SIL)) A.sfx('seaHush');
    if (at(M.SHAD0)) A.sfx('deepPing');
    if (at(M.RINGS)) A.sfx('seaRing');
    if (at(M.FLASH2)) { A.sfx('thunderFar'); G.Game.flash('#cfe6ff', 0.3); A.sfx('deepPing'); G.Camera.kick(0.3); }
    if (at(M.WHIRL)) { A.sfx('whirl'); G.Camera.kick(0.25); }
    if (at(M.HEAD)) {
      A.sfx('lugiaRise');
      for (let i = 0; i < 4; i++) FX.ring(C.x, C.y, 10, 120 + i * 40, i % 2 ? '#e8f4ff' : '#9ec8ff', 0.6 + i * 0.15, 4);
    }
    if (L > M.HEAD && L < M.RISE_END + 1.2 && Math.random() < dt * 14) {
      const w = 40 + 30 * smooth((L - M.HEAD) / 3);
      FX.px(C.x + G.U.rand(-w, w), C.y - pose.lift * 0.5 - G.U.rand(0, 100), Math.random() < 0.4 ? '#ffffff' : '#9ec8ff', { vx: G.U.rand(-20, 20), vy: G.U.rand(20, 80), grav: 380, drag: 0.99, life: G.U.rand(0.5, 0.9), size: Math.random() < 0.25 ? 2 : 1 });
      if (Math.random() < 0.3) A.sfx('drip');
    }
    if (at(M.EMERGE)) { A.sfx('lugiaRise'); G.Camera.kick(0.35); FX.ring(C.x, C.y, 20, 260, '#c8e8ff', 0.7, 6); }
    // ---- asas ----
    if (at(M.WING1)) {
      A.sfx('lugiaWing', { k: 1 }); G.Camera.kick(0.75);
      FX.ring(C.x, C.y, 30, 780, '#c8e8ff', 0.9, 7);
      FX.ring(C.x, C.y, 20, 600, '#9ec8ff', 0.8, 4);
      for (const c of scene.chips) if (Math.random() < 0.6) FX.px(C.x + Math.cos(c.a) * c.r0, C.y + Math.sin(c.a) * c.r0, '#6a8aa4', { vx: Math.cos(c.a) * 120, vy: -60, grav: 300, drag: 0.97, life: 0.7, size: 2 });
    }
    if (at(M.WING2)) {
      A.sfx('lugiaWing', { k: 0.6 }); G.Camera.kick(0.4);
      FX.ring(C.x, C.y, 30, 520, '#dff0ff', 0.9, 5);
    }
    // ---- o chamado ----
    if (at(M.CALL)) {
      A.sfx('lugiaCall', { k: 1 }); G.Camera.kick(0.7);
      G.Game.flash('#d8ecff', 0.22);
      for (let i = 0; i < 3; i++) FX.ring(C.x, C.y - HOV, 20 + i * 14, 700 + i * 160, i % 2 ? '#e8f4ff' : '#7ec0f0', 1.0 + i * 0.2, 6 - i);
    }
    for (let q = 0; q < 12; q++) {
      const t = M.RUNES0 + q * (M.RUNES1 - M.RUNES0) / 12;
      if (at(t)) A.sfx('runeChime', { i: q });
    }
    if (at(M.STEADY)) A.sfx('seaRhythm');
    if (at(M.FLAP3)) {
      A.sfx('lugiaWing', { k: 1.1 }); G.Camera.kick(0.9);
      FX.ring(C.x, C.y, 30, 900, '#c8e8ff', 1.0, 7);
    }
    if (at(M.WIPE)) {
      A.sfx('whoosh'); G.Camera.kick(0.5);
      FX.ring(C.x, C.y, 30, 1100, '#e8f4ff', 1.1, 8);
    }
    if (at(M.BACK)) {
      A.sfx('lugiaCall', { k: 1.25 }); G.Camera.kick(1.0);
      G.Game.flash('#e8f4ff', 0.5);
      for (let i = 0; i < 4; i++) FX.ring(C.x, C.y - 40, 16 + i * 14, 800 + i * 160, i % 2 ? '#e8f4ff' : '#7ec0f0', 0.9 + i * 0.15, 7 - i);
    }
    if (anim && pose.vis && !anim.once) anim.update(dt);
  }

  /* ================= câmera (em tiles, relativo ao centro) ================= */
  const KF = [
    [0.0, 7.0, 13.5, 0.90],
    [3.4, 4.0, 10.0, 0.93],
    [M.SHAD0, 2.0, 6.0, 1.0],
    [M.SHAD1, 4.0, 3.0, 0.95],
    [M.WHIRL - 0.4, 0.0, 2.0, 1.08],
    [M.HEAD + 0.6, 0.0, -0.2, 1.3],
    [M.EMERGE, 0.0, -2.0, 1.42],
    [M.RISE_END, 0.0, -3.7, 1.45],
    [M.WING1 - 0.4, 0.0, -3.7, 1.45],
    [M.WING1 + 1.0, 0.0, -2.2, 1.0],
    [M.WING2, 0.0, -3.0, 1.15],
    [M.WING2 + 1.6, 0.0, -3.4, 0.95],
    [M.CALL - 0.2, 0.0, -3.8, 1.3],
    [M.CALL + 0.9, 0.0, -3.9, 1.55],
    [M.RUNES0 + 1.0, 0.0, 0.5, 0.82],
    [M.STEADY + 0.4, 0.0, 0.3, 0.84],
    [M.LEAN, 0.0, -3.7, 1.5],
    [M.FLAP3, 0.0, -3.6, 1.3],
    [M.WIPE + 0.4, 0.0, -2.6, 1.05],
    [M.BACK, 0.0, -1.0, 1.0],
    [M.END, 0.0, 4.9, 1.0]
  ];
  function camTarget(L) {
    if (!C) return { x: 0, y: 0, zoom: 1 };
    let i = 0;
    while (i < KF.length - 2 && L >= KF[i + 1][0]) i++;
    const a = KF[i], b = KF[i + 1];
    const k = smooth((L - a[0]) / Math.max(0.001, b[0] - a[0]));
    let x = lerp(a[1], b[1], k), y = lerp(a[2], b[2], k), z = lerp(a[3], b[3], k);
    // segue a sombra por baixo do mar
    const w = smooth((L - (M.SHAD0 + 0.3)) / 0.8) * (1 - smooth((L - (M.SHAD1 - 0.5)) / 1.1));
    if (w > 0) {
      const p = shadowPose(L - 0.2);
      x = lerp(x, (p.x - C.x) / ts * 0.84, w); y = lerp(y, (p.y - C.y) / ts * 0.84, w); z = lerp(z, 0.86, w);
    }
    // leve balanço de mão
    const t = performance.now() / 1000;
    x += Math.sin(t * 0.7) * 0.05; y += Math.cos(t * 0.9) * 0.04;
    return { x: C.x + x * ts, y: C.y + y * ts, zoom: z };
  }
  function bars(L) {
    const inn = smooth((L - 0.2) / 0.9);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.9, 0, 1) : 1;
    return inn * out;
  }

  /* ================= MAR (baixa resolução) ================= */
  let seaCv = null, seaCx = null, seaW = 0, seaH = 0, seaTex = null;
  function seaTexGet() {
    if (seaTex) return seaTex;
    const n = 64, cv = mk(n, n), c = cv.getContext('2d'), im = c.createImageData(n, n), d = new Uint32Array(im.data.buffer);
    const lt = u32('#7fb6d4'), dk = u32('#020a14');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = vnoise(x * 0.3, y * 0.3, 3) * 0.6 + hash(x, y, 4) * 0.4;
      const a = hash(x, y, 9);
      if (v > 0.74 && a < 0.55) d[y * n + x] = (lt & 0x00ffffff) | (60 << 24);
      else if (v < 0.28 && a < 0.7) d[y * n + x] = (dk & 0x00ffffff) | (96 << 24);
    }
    c.putImageData(im, 0, 0);
    seaTex = cv;
    return cv;
  }
  const NR = 36;
  function drawSea(ctx, L, sc, rc, fl) {
    const cam = G.Camera, K = SEA_K;
    const ox = Math.floor((cam.left() - 24) / K) * K, oy = Math.floor((cam.top() - 24) / K) * K;
    const w = Math.ceil((cam.w + 56) / K), h = Math.ceil((cam.h + 56) / K);
    if (!seaCv || w > seaW || h > seaH) {
      seaW = Math.max(w, seaW); seaH = Math.max(h, seaH);
      seaCv = mk(seaW, seaH); seaCx = seaCv.getContext('2d');
    }
    const s = seaCx;
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, seaW, seaH);
    s.setTransform(1 / K, 0, 0, 1 / K, -ox / K, -oy / K);
    s.globalAlpha = 1;
    // fundo: raso junto à rocha, fundo no horizonte
    const g = s.createRadialGradient(C.x, C.y, 22 * ts, C.x, C.y, 78 * ts);
    g.addColorStop(0, '#154868'); g.addColorStop(0.22, '#0e3252'); g.addColorStop(0.6, '#091d33'); g.addColorStop(1, '#040c18');
    s.fillStyle = g;
    s.fillRect(ox, oy, w * K, h * K);
    // textura em duas camadas
    const tw = 64 * K, drift = sc * 6;
    for (let layer = 0; layer < 2; layer++) {
      s.globalAlpha = layer ? 0.55 : 0.8;
      const dx = layer ? -drift * 0.7 : drift, dy = layer ? drift * 0.5 : -drift * 0.35;
      const x0 = Math.floor((ox - dx) / tw) * tw + dx, y0 = Math.floor((oy - dy) / tw) * tw + dy;
      for (let yy = y0; yy < oy + h * K; yy += tw) for (let xx = x0; xx < ox + w * K; xx += tw) s.drawImage(seaTex, xx, yy, tw, tw);
    }
    s.globalAlpha = 1;
    // anéis de luz (baixos, luminosos)
    const ringA = smooth((L - M.RINGS) / 1.4) * (1 - smooth((L - (M.CALL + 0.4)) / 1.6));
    if (ringA > 0.01 && L < 99) {
      s.globalCompositeOperation = 'lighter';
      for (let q = 0; q < 3; q++) {
        const rr = (26.4 + q * 2.6 + 0.35 * Math.sin(sc * 0.8 + q)) * ts;
        const rise = smooth((L - M.RINGS - q * 0.5) / 1.2);
        if (rise <= 0) continue;
        s.lineWidth = 12; s.strokeStyle = `rgba(60,150,220,${0.2 * ringA * rise})`;
        s.setLineDash([rr * 1.1, rr * 0.3, rr * 0.5, rr * 0.2]);
        s.lineDashOffset = -(rc * rr * (1 + q * 0.1));
        s.beginPath(); s.arc(C.x, C.y, rr, 0, TAU); s.stroke();
        s.lineWidth = 4; s.strokeStyle = `rgba(190,235,255,${0.55 * ringA * rise})`;
        s.beginPath(); s.arc(C.x, C.y, rr, 0, TAU); s.stroke();
      }
      s.setLineDash([]);
      s.globalCompositeOperation = 'source-over';
    }
    // sombra sob a água
    const sa = shadowAlpha(L);
    const reveal = Math.max(0, env(L - M.FLASH2 - 0.02) * (L < M.FLASH2 + 0.9 ? 1 : 0));
    if (sa > 0.01) {
      const p = shadowPose(L);
      s.save(); s.translate(p.x, p.y); s.rotate(p.h);
      s.globalCompositeOperation = 'lighter';
      lugiaShape(s, 760, 0, sa * (0.16 + 0.3 * reveal), '#2a78b0');
      s.globalCompositeOperation = 'source-over';
      lugiaShape(s, 640, reveal, sa * 0.88, '#01050c');
      s.restore();
      // rastro de luz pálida
      s.globalCompositeOperation = 'lighter';
      for (let k = 1; k < 14; k++) {
        const pk = shadowPose(L - k * 0.09);
        s.globalAlpha = sa * (1 - k / 14) * 0.5;
        s.fillStyle = '#6fb4dc';
        s.save(); s.translate(pk.x, pk.y); s.rotate(pk.h);
        for (const sg of [-1, 1]) s.fillRect(-250, sg * (60 + k * 9) - 2, 70 - k * 3, 4);
        s.restore();
      }
      s.globalAlpha = 1; s.globalCompositeOperation = 'source-over';
    }
    // cristas: faixas largas de inchaço + linha de crista quebrada em trechos longos
    const swirl = rc;
    for (let i = 0; i < NR; i++) {
      const u = mod(i - sc * 0.8, NR) / NR;                       // 0 junto à rocha .. 1 no horizonte
      const rr = (24.6 + 44 * Math.pow(u, 1.12)) * ts;
      const a = smooth(u / 0.06) * (1 - 0.72 * u);
      if (a < 0.03) continue;
      const hh = hash(i, 1, 55), h2 = hash(i, 2, 55), h3 = hash(i, 3, 55);
      const ang = swirl * (1 - 0.55 * u) * rr + sc * (hh - 0.5) * 14;
      const near = 1 - u;
      // inchaço: faixa larga e suave
      s.setLineDash([]);
      s.lineWidth = 36 + 26 * near;
      s.strokeStyle = `rgba(150,205,235,${0.05 * a})`;
      s.beginPath(); s.arc(C.x, C.y, rr, 0, TAU); s.stroke();
      // sombra da crista e a crista
      s.setLineDash([120 + hh * 260, 90 + h2 * 260, 60 + h3 * 140, 140 + hh * 200]);
      s.lineDashOffset = -ang;
      s.lineWidth = 8;
      s.strokeStyle = `rgba(2,10,22,${0.5 * a})`;
      s.beginPath(); s.arc(C.x, C.y, rr + 8, 0, TAU); s.stroke();
      s.lineWidth = 8;
      s.strokeStyle = u < 0.25 ? '#cfe9f7' : u < 0.55 ? '#78aecb' : '#3e7595';
      s.globalAlpha = a * (0.5 + 0.5 * near);
      s.beginPath(); s.arc(C.x, C.y, rr, 0, TAU); s.stroke();
      if (u < 0.32) {
        s.setLineDash([40 + hh * 90, 150 + h2 * 220]);
        s.lineDashOffset = -ang * 1.15 - sc * 22;
        s.strokeStyle = '#ffffff'; s.globalAlpha = a * 0.75;
        s.lineWidth = 4;
        s.beginPath(); s.arc(C.x, C.y, rr - 6, 0, TAU); s.stroke();
      }
      s.globalAlpha = 1;
    }
    s.setLineDash([]);
    // espuma que bate na pedra
    for (const rf of [[23.9, 0.9], [24.7, 0.6], [25.6, 0.35]]) {
      const rr = (rf[0] + 0.35 * Math.sin(sc * 1.3 + rf[0] * 3) * (L < M.SIL || L >= M.STEADY ? 1 : 0.1)) * ts;
      s.setLineDash([30 + rf[0] * 2, 22, 12, 40]);
      s.lineDashOffset = -(rc * rr + sc * 14 * (rf[0] - 23));
      s.lineWidth = 8; s.strokeStyle = `rgba(230,246,255,${0.55 * rf[1]})`;
      s.beginPath(); s.arc(C.x, C.y, rr, 0, TAU); s.stroke();
    }
    s.setLineDash([]);
    // relâmpago ilumina o oceano
    if (fl > 0.01) {
      s.globalCompositeOperation = 'lighter';
      s.fillStyle = `rgba(110,150,200,${0.32 * fl})`;
      s.fillRect(ox, oy, w * K, h * K);
      s.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(seaCv, 0, 0, w, h, ox, oy, w * K, h * K);
    ctx.restore();
  }

  /* ================= desenho do piso (ordem: mar, plataforma, água, brilhos) ================= */
  function cellSrc(F, ctx, img, x0, y0, x1, y1) {
    // desenha o trecho visível de uma imagem de células alinhada ao centro
    const cam = G.Camera;
    const l = Math.max(C.x - HALF * PX, Math.floor(cam.left() / PX) * PX - PX);
    const t = Math.max(C.y - HALF * PX, Math.floor(cam.top() / PX) * PX - PX);
    const r = Math.min(C.x + HALF * PX, cam.left() + cam.w + PX * 2);
    const b = Math.min(C.y + HALF * PX, cam.top() + cam.h + PX * 2);
    if (r <= l || b <= t) return null;
    const sx = Math.round((l - (C.x - HALF * PX)) / PX), sy = Math.round((t - (C.y - HALF * PX)) / PX);
    const sw = Math.round((r - l) / PX), sh = Math.round((b - t) / PX);
    return { sx, sy, sw, sh, dx: C.x - HALF * PX + sx * PX, dy: C.y - HALF * PX + sy * PX };
  }
  function blit(ctx, img, view) {
    if (!view) return;
    ctx.drawImage(img, view.sx, view.sy, view.sw, view.sh, view.dx, view.dy, view.sw * PX, view.sh * PX);
  }

  /** Brilho (0..1) de cada runa no instante L. */
  function runeLight(q, L, sc) {
    if (L >= 99) return 0.07 + 0.05 * Math.sin(nowT * 0.9 + q.h * 20);
    let a = 0;
    if (L < M.SIL) {
      a = 0.55 * Math.pow(Math.max(0, Math.sin(sc * 1.9 + q.h * 40)), 18);
      for (const h of scene.hits) {
        const d = Math.abs(mod(q.a - h.a + Math.PI, TAU) - Math.PI);
        if (d < 0.5 && sc > h.t) a = Math.max(a, 0.8 * Math.exp(-(sc - h.t) * 2.2) * (1 - d / 0.5) * (q.r > 14 ? 1 : 0.5));
      }
    }
    if (L >= M.GLOW0) {
      const front = lerp(24, 4.7, clamp((L - M.GLOW0) / (M.GLOW1 - M.GLOW0), 0, 1));
      if (q.r >= front) a = Math.max(a, 0.28 + 0.12 * Math.sin(L * 1.4 + q.h * 9) + 0.5 * Math.exp(-(q.r - front) * 0.5));
    }
    if (L >= M.RINGS) a = Math.max(a, 0.22 + 0.1 * Math.sin(L * 2 - q.a * 3));
    if (L >= M.WING1 && L < M.WIPE) {
      const dt = L - M.WING1 - q.r * 16 * PX / 560;
      if (dt > 0) a = Math.max(a, 0.8 * Math.exp(-dt * 1.6));
      const dt2 = L - M.WING2 - q.r * 16 * PX / 460;
      if (dt2 > 0) a = Math.max(a, 0.5 * Math.exp(-dt2 * 1.8));
    }
    if (L >= M.RUNES0 && L < M.WIPE) {
      const on = smooth((L - (M.RUNES0 + q.ord * (M.RUNES1 - M.RUNES0))) / 0.35);
      a = Math.max(a, on * (0.85 + 0.15 * Math.sin(L * 3 + q.h * 20)));
    }
    if (L >= M.WIPE) {
      const dt = L - M.WIPE - q.r * 16 * PX / 700;
      const off = smooth(dt / 0.3);
      const base = L >= M.RUNES0 ? 0.9 : a;
      a = base * (1 - off) + (L >= M.BACK ? 0.07 : 0) * off;
    }
    return clamp(a, 0, 1);
  }

  function drawFloor(ctx) {
    if (!C || !scene || !floorSet) return;
    const L = Lt;
    nowT = performance.now() / 1000;
    const sc = scOf(L), rc = rcOf(L), fl = flashOf(L);
    const F = floorSet;
    const view = cellSrc(F);
    // 1. o mar
    drawSea(ctx, L, sc, rc, fl);
    // 2. plataforma
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    blit(ctx, F.cv, view);
    ctx.restore();
    // 3. bacia + redemoinho
    drawBasin(ctx, L, sc);
    // 4. sulcos: água que corre e invade
    drawGrooves(ctx, L, sc);
    // 5. poças
    drawPools(ctx, L, sc, fl);
    // 6. brilhos (sulcos, trilhos, runas)
    drawGlows(ctx, F, view, L, sc);
    // 7. molhado + respingos da borda
    drawRimWaves(ctx, L, sc);
    // 8. lascas de pedra, anéis de vento, sombra do Lugia
    drawChips(ctx, L);
    drawGust(ctx, L);
    drawLugiaShadow(ctx, L);
  }

  function drawBasin(ctx, L, sc) {
    const R = R_BASIN * ts - 4;
    // intensidade do redemoinho: 0 em silêncio, vai a 1 em WHIRL..EMERGE, volta
    const wk = smooth((L - M.WHIRL) / 1.6) * (1 - smooth((L - (M.RISE_END + 0.8)) / 2.4));
    const still = L >= M.SIL && L < M.WHIRL;
    ctx.save();
    ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU); ctx.clip();
    const g = ctx.createRadialGradient(C.x, C.y, 4, C.x, C.y, R);
    g.addColorStop(0, wk > 0.2 ? '#020812' : '#061a2e'); g.addColorStop(0.65, '#0a2a46'); g.addColorStop(1, '#134a70');
    ctx.fillStyle = g; ctx.fillRect(C.x - R, C.y - R, R * 2, R * 2);
    if (still || (L >= 99)) {
      // espelho: reflexo liso do céu escuro
      const m = ctx.createLinearGradient(0, C.y - R, 0, C.y + R);
      m.addColorStop(0, 'rgba(70,110,160,0.28)'); m.addColorStop(0.5, 'rgba(20,50,80,0.05)'); m.addColorStop(1, 'rgba(70,110,160,0.14)');
      ctx.fillStyle = m; ctx.fillRect(C.x - R, C.y - R, R * 2, R * 2);
    }
    // anéis de água girando
    const spin = L >= 99 ? 0.4 : (0.35 + 3.4 * wk) * (L < M.SIL || L >= M.WHIRL ? 1 : 0);
    const spinT = L >= 99 ? nowT * 0.4 : (sc < M.SIL ? sc * 0.35 : M.SIL * 0.35) + (L > M.WHIRL ? (smooth((L - M.WHIRL) / 1.6) * (L - M.WHIRL) * 1.7 + (L - M.WHIRL) * 0.4) * (1 - 0.5 * smooth((L - M.RISE_END) / 3)) : 0);
    for (let i = 0; i < 8; i++) {
      const rr = R * (0.18 + i * 0.115) * (1 + 0.04 * wk * Math.sin(sc * 3 + i));
      ctx.setLineDash([R * 0.5, R * 0.35, R * 0.18, R * 0.4]);
      ctx.lineDashOffset = -(spinT * (1 + i * 0.35) * rr * (L >= M.WHIRL ? 1 : 0.4));
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(${150 + i * 12},${200 + i * 6},255,${(0.12 + 0.35 * wk) * (still ? 0 : 1)})`;
      ctx.beginPath(); ctx.arc(C.x, C.y, rr, 0, TAU); ctx.stroke();
    }
    ctx.setLineDash([]);
    if (wk > 0.05) {
      // olho do redemoinho
      const hr = R * 0.22 * wk;
      ctx.fillStyle = '#01050b'; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(C.x, C.y, hr, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // a água transborda sobre a pedra durante o redemoinho
    if (wk > 0.02) {
      const R2 = R + (2.6 * ts) * wk;
      for (let i = 0; i < 4; i++) {
        const rr = R + 6 + (R2 - R) * (i + 1) / 4;
        ctx.save();
        ctx.setLineDash([rr * 0.9, rr * 0.4, rr * 0.3, rr * 0.5]);
        ctx.lineDashOffset = -(spinT * rr * (1 + i * 0.25));
        ctx.lineWidth = 6 - i; ctx.strokeStyle = `rgba(${i ? 160 : 230},${i ? 210 : 245},255,${0.5 * wk * (1 - i * 0.2)})`;
        ctx.beginPath(); ctx.arc(C.x, C.y, rr, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.22 * wk; ctx.fillStyle = '#08203a';
      ctx.beginPath(); ctx.arc(C.x, C.y, R2, 0, TAU); ctx.arc(C.x, C.y, R, 0, TAU, true); ctx.fill();
      ctx.restore();
    }
    // lábio da bacia
    ctx.save();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(200,236,255,0.28)';
    ctx.beginPath(); ctx.arc(C.x, C.y, R + 2, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function drawGrooves(ctx, L, sc) {
    const calm = L >= M.SIL && L < M.STEADY;
    for (let k = 0; k < NGRV; k++) {
      // ondas que invadem: avanço por golpe
      let surge = 0;
      if (L < M.SIL) {
        for (const h of scene.hits) {
          if (h.k !== k && h.k + NGRV !== k && Math.abs(h.k - k) % NGRV !== 1) continue;
          const u = (sc - h.t) / 1.9;
          if (u > 0 && u < 1) surge = Math.max(surge, u < 0.4 ? easeOut(u / 0.4) : Math.pow(1 - (u - 0.4) / 0.6, 2));
        }
      }
      const reach = 0.55 * surge;
      if (reach > 0.01) {
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const n = 14;
        for (let pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          for (let i = 0; i <= n; i++) {
            const [x, y] = groovePt(k, reach * i / n);
            if (i) ctx.lineTo(C.x + x, C.y + y); else ctx.moveTo(C.x + x, C.y + y);
          }
          ctx.lineWidth = pass ? 4 : 8;
          ctx.strokeStyle = pass ? 'rgba(210,240,255,0.7)' : 'rgba(30,110,170,0.75)';
          ctx.stroke();
        }
        const [fx, fy] = groovePt(k, reach);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(sn(C.x + fx) - 2, sn(C.y + fy) - 2, 6, 4);
        ctx.restore();
      }
      // fio de água corrente
      if (calm) continue;
      const phase = L >= 99 ? nowT * 0.05 : 0.35 * Math.sin(sc * 0.7 + k * 0.9) + 0.04 * sc;
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const s = mod(i / 16 + phase, 1);
        const [x, y] = groovePt(k, s);
        const a = Math.sin(s * Math.PI) * 0.5;
        ctx.fillStyle = `rgba(150,210,245,${a})`;
        ctx.fillRect(sn(C.x + x), sn(C.y + y), 4, 2);
      }
      ctx.restore();
    }
  }

  function drawPools(ctx, L, sc, fl) {
    const F = floorSet, cam = G.Camera;
    const smoothMirror = L >= M.SIL && L < M.WING1;
    const conc = L >= M.WING1 && L < M.WIPE + 1.0;
    for (const p of F.pools) {
      const wx = C.x + p.x * PX, wy = C.y + p.y * PX;
      if (!cam.sees(wx, wy, 100)) continue;
      let sc2 = poolScratch(p.w, p.h);
      const g = sc2.getContext('2d');
      g.clearRect(0, 0, p.w, p.h);
      g.globalCompositeOperation = 'source-over';
      // céu escuro refletido
      const lg = g.createLinearGradient(0, 0, 0, p.h);
      const kk = 0.35 + 0.65 * (1 - skyOpen(L) * 0.0);
      lg.addColorStop(0, '#2a4e72'); lg.addColorStop(0.55, '#16324e'); lg.addColorStop(1, '#0c2036');
      g.fillStyle = lg; g.fillRect(0, 0, p.w, p.h);
      // nuvens que passam
      if (L >= 99 || !(smoothMirror)) {
        const drift = (L >= 99 ? nowT : sc) * 3.5;
        for (let i = 0; i < 4; i++) {
          const y = (i + 0.5) * p.h / 4 + Math.sin(sc * 0.4 + i) * 1.5;
          g.fillStyle = `rgba(150,190,225,${0.12 + 0.05 * (i % 2)})`;
          const xx = mod(i * 9 + drift * (1 + i * 0.2), p.w + 14) - 14;
          g.fillRect(xx, y, 9 + (i % 3) * 3, 1);
        }
      }
      if (smoothMirror) {
        // espelho perfeito: faixa de céu e brilho nítido, sem ondular
        g.fillStyle = 'rgba(190,225,255,0.22)';
        g.fillRect(2, Math.floor(p.h * 0.32), p.w - 4, 1);
        g.fillStyle = 'rgba(190,225,255,0.12)';
        g.fillRect(4, Math.floor(p.h * 0.32) + 2, p.w - 10, 1);
      }
      if (fl > 0.01) { g.fillStyle = `rgba(200,225,255,${0.45 * fl})`; g.fillRect(0, 0, p.w, p.h); }
      // ondulações da chuva (somem no silêncio)
      if (!smoothMirror && !conc) {
        const cnt = L >= 99 ? 4 : 6;
        for (let i = 0; i < cnt; i++) {
          const T0 = (L >= 99 ? nowT : sc) * 1.4 + hash(p.s, i, 3) * 10;
          const ph = T0 - Math.floor(T0);
          const id = Math.floor(T0);
          const rx = 3 + hash(p.s + id, i, 4) * (p.w - 6), ry = 2 + hash(p.s + id, i, 5) * (p.h - 4);
          const rad = ph * 6;
          g.strokeStyle = `rgba(190,225,255,${(1 - ph) * 0.55})`; g.lineWidth = 1;
          g.beginPath(); g.ellipse(rx, ry, rad + 0.5, (rad + 0.5) * 0.45, 0, 0, TAU); g.stroke();
        }
      }
      if (conc) {
        // círculos concêntricos em volta do centro do santuário
        const ccx = (0 - p.ox), ccy = (0 - p.oy);
        const a = smooth((L - M.WING1) / 0.6) * (1 - smooth((L - M.WIPE) / 1.0));
        for (let i = 0; i < 40; i++) {
          const rr = i * 8 - mod(sc * 5 + L * 3, 8);
          g.strokeStyle = `rgba(190,230,255,${0.5 * a * (i % 2 ? 0.6 : 1)})`; g.lineWidth = 1;
          g.beginPath(); g.arc(ccx, ccy, Math.max(0, rr), 0, TAU); g.stroke();
        }
      }
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(p.mask, 0, 0);
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(sc2, 0, 0, p.w, p.h, C.x + p.ox * PX, C.y + p.oy * PX, p.w * PX, p.h * PX);
    }
  }
  let poolSc = null;
  function poolScratch(w, h) {
    if (!poolSc || poolSc.width < w || poolSc.height < h) poolSc = mk(Math.max(w, poolSc ? poolSc.width : 0), Math.max(h, poolSc ? poolSc.height : 0));
    return poolSc;
  }

  function annulusClip(ctx, r0, r1) {
    ctx.beginPath();
    ctx.arc(C.x, C.y, r1, 0, TAU);
    ctx.arc(C.x, C.y, Math.max(0, r0), 0, TAU, true);
    ctx.clip();
  }
  function drawGlows(ctx, F, view, L, sc) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    // sulcos: onda de luz da borda ao centro
    let gA = 0, front = 0;
    if (L >= 99) gA = 0.1;
    else if (L >= M.GLOW0) {
      const u = clamp((L - M.GLOW0) / (M.GLOW1 - M.GLOW0), 0, 1);
      front = lerp(24.2, 4.7, u);
      gA = 0.55;
      if (L >= M.WING1) gA = 0.35 + 0.3 * Math.exp(-(L - M.WING1) * 1.2);
      if (L >= M.RUNES0) gA = 0.5 + 0.35 * smooth((L - M.RUNES0) / 1.5);
      if (L >= M.WIPE) gA *= 1 - smooth((L - M.WIPE) / 0.6);
      gA *= 0.8 + 0.2 * Math.sin(L * 2.2);
      if (L >= M.SIL + 0.0 && L < M.WHIRL) gA *= 0.85;
    }
    if (gA > 0.01) {
      ctx.save();
      const r0 = L >= 99 ? 0 : front * ts;
      annulusClip(ctx, r0, 26 * ts);
      ctx.globalAlpha = gA * 0.9;
      blit(ctx, F.gGroove, view);
      ctx.restore();
      if (L < M.GLOW1 + 0.4 && L >= M.GLOW0) {
        ctx.save();
        annulusClip(ctx, front * ts, (front + 2.6) * ts);
        ctx.globalAlpha = 0.9;
        blit(ctx, F.gGroove, view);
        ctx.restore();
      }
    }
    // trilhos das bandas
    let rA = 0;
    if (L >= M.GLOW0) rA = 0.18 + 0.1 * Math.sin(L * 1.6);
    if (L >= M.RUNES0) rA = 0.5 + 0.2 * Math.sin(L * 3);
    if (L >= M.WIPE) rA *= 1 - smooth((L - M.WIPE) / 0.5);
    if (L >= 99) rA = 0.06;
    if (rA > 0.01) { ctx.globalAlpha = rA; blit(ctx, F.gRail, view); }
    // runas
    ctx.globalAlpha = 1;
    const cam = G.Camera;
    for (const q of F.runes) {
      const wx = C.x + q.x, wy = C.y + q.y;
      if (!cam.sees(wx, wy, 24)) continue;
      const a = runeLight(q, L, sc);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      const sx = Math.round(q.X) - 9, sy = Math.round(q.Y) - 9;
      ctx.drawImage(F.rg, sx, sy, 18, 18, C.x - HALF * PX + sx * PX, C.y - HALF * PX + sy * PX, 18 * PX, 18 * PX);
    }
    ctx.restore();
  }

  function drawRimWaves(ctx, L, sc) {
    if (L >= M.SIL && L < M.STEADY) {
      // tudo parado no meio do movimento: um último filete de espuma congelado
    }
    for (const h of scene.hits) {
      const u = (sc - h.t) / 1.7;
      if (u < 0 || u > 1) continue;
      const cs = Math.cos(h.a), sn_ = Math.sin(h.a);
      const px = C.x + cs * 23.3 * ts, py = C.y + sn_ * 23.3 * ts;
      const tx = -sn_, ty = cs;
      const inx = -cs, iny = -sn_;
      // lâmina de água sobre a pedra, que depois escorre de volta
      const adv = u < 0.35 ? easeOut(u / 0.35) : 1 - smooth((u - 0.35) / 0.65) * 0.9;
      ctx.save();
      ctx.globalAlpha = 0.78 * (1 - u * 0.6);
      ctx.fillStyle = '#0d3a5e';
      ctx.beginPath();
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const o = (i / n - 0.5) * h.w * 2.2;
        const dpt = (22 + 36 * Math.sin(i / n * Math.PI)) * adv * (0.7 + 0.3 * hash(i, h.seed, 6));
        const x = px + tx * o + inx * dpt, y = py + ty * o + iny * dpt;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      for (let i = n; i >= 0; i--) {
        const o = (i / n - 0.5) * h.w * 2.2;
        ctx.lineTo(px + tx * o + cs * 30, py + ty * o + sn_ * 30);
      }
      ctx.closePath(); ctx.fill();
      // borda de espuma
      ctx.globalAlpha = 0.9 * (1 - u);
      ctx.fillStyle = '#e6f6ff';
      for (let i = 0; i <= n * 2; i++) {
        const o = (i / (n * 2) - 0.5) * h.w * 2.2;
        const dpt = (22 + 36 * Math.sin(i / (n * 2) * Math.PI)) * adv * (0.7 + 0.3 * hash(i >> 1, h.seed, 6));
        ctx.fillRect(sn(px + tx * o + inx * dpt), sn(py + ty * o + iny * dpt), 6, 4);
      }
      ctx.restore();
      // jato de gotas, com rastro curto: forma leques de água que sobem e caem
      const N = 46;
      ctx.save();
      for (let k = 0; k < N; k++) {
        const hv = hash(k, h.seed, 7), hv2 = hash(k, h.seed, 8), hv3 = hash(k, h.seed, 9);
        const o = (hv - 0.5) * h.w * 1.5;
        const hgt = 60 + hv3 * 150 * (1 - Math.abs(hv - 0.5));
        for (let j = 0; j < 4; j++) {
          const uj = clamp(u * 1.25 - hv2 * 0.2 - j * 0.035, 0, 1);
          if (uj <= 0 || uj >= 1) continue;
          const up = Math.sin(Math.PI * uj) * hgt;
          const adv2 = uj * (30 + hv2 * 80);
          ctx.globalAlpha = (1 - u) * (0.9 - j * 0.2);
          ctx.fillStyle = j || hv3 < 0.45 ? '#bfe4fa' : '#ffffff';
          const s2 = j === 0 && hv < 0.3 ? 6 : 4;
          ctx.fillRect(sn(px + tx * (o + (uj - 0.5) * 30 * (hv - 0.5)) + inx * adv2), sn(py + ty * o + iny * adv2 - up), s2 - j, s2 - j);
        }
      }
      ctx.restore();
    }
  }

  function drawChips(ctx, L) {
    if (L < M.WING1) return;
    const u = L >= 99 ? 9 : L - M.WING1;
    for (const c of scene.chips) {
      const k = easeOut(clamp(u / 1.6, 0, 1));
      const dd = c.d * k;
      const x = C.x + Math.cos(c.a) * (c.r0 + dd), y = C.y + Math.sin(c.a) * (c.r0 + dd);
      if (!G.Camera.sees(x, y, 20)) continue;
      ctx.fillStyle = '#0d1b2a'; ctx.fillRect(sn(x), sn(y) + PX, c.s * PX * 2, PX);
      ctx.fillStyle = '#5b7f9a'; ctx.fillRect(sn(x), sn(y), c.s * PX * 2, PX * 1.0);
      ctx.fillStyle = '#9ec0d6'; ctx.fillRect(sn(x), sn(y), PX, PX);
    }
  }

  function drawGust(ctx, L) {
    const rings = [[M.WING1, 620, 1.7], [M.WING2, 460, 1.5], [M.FLAP3, 760, 1.6], [M.WIPE, 900, 1.5]];
    for (const [t0, spd, life] of rings) {
      const u = (L - t0) / life;
      if (u < 0 || u > 1 || L >= 99) continue;
      const R = (L - t0) * spd + 60;
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.5;
      ctx.strokeStyle = '#dff0ff'; ctx.lineWidth = 6 * (1 - u) + 2;
      ctx.setLineDash([R * 0.6, R * 0.1, R * 0.3, R * 0.14]);
      ctx.lineDashOffset = -L * 90;
      ctx.beginPath(); ctx.arc(C.x, C.y, R, 0, TAU); ctx.stroke();
      ctx.globalAlpha = (1 - u) * 0.18; ctx.lineWidth = 22 * (1 - u);
      ctx.strokeStyle = '#8fc0ec'; ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(C.x, C.y, R * 0.97, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  function drawLugiaShadow(ctx, L) {
    const pose = lugiaPose(L);
    if (L >= M.WIPE && L < M.END + 0.6 && pose.vis) {
      // sobra só um pequeno arco azul sob os pés
      const k = smooth((L - M.WIPE - 0.5) / 0.5) * (1 - smooth((L - M.END + 0.2) / 0.8));
      if (k > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 4;
        ctx.strokeStyle = `rgba(150,215,255,${0.85 * k})`;
        ctx.beginPath(); ctx.ellipse(C.x, C.y + 8, 60, 20, 0, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
        ctx.strokeStyle = `rgba(60,140,220,${0.35 * k})`; ctx.lineWidth = 10;
        ctx.beginPath(); ctx.ellipse(C.x, C.y + 8, 60, 20, 0, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
        ctx.restore();
      }
    }
    if (!pose.vis || pose.lift < 6) return;
    const k = clamp(pose.lift / HOV, 0, 1);
    // sombra sobre a água, mais larga quando as asas se abrem
    const wing = (L >= M.WING1 && L < M.WIPE) ? 1.4 : 1;
    ctx.save();
    ctx.globalAlpha = 0.34 * k;
    ctx.fillStyle = '#01060e';
    ctx.beginPath(); ctx.ellipse(C.x, C.y + 6, 62 * wing * (0.7 + 0.3 * k), 20 * (0.7 + 0.3 * k), 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ================= objetos ordenados por Y: pilares e o Lugia ================= */
  function pillarPos(i) {
    const [px, py] = PILLARS[i];
    return { x: C.x + (px + 1) * ts, y: C.y + (py + 2) * ts - ts / 2 };
  }
  function drawPillar(ctx, i, L, sc) {
    const sp = pillarSpr[i % 4], p = pillarPos(i);
    let jx = 0, jy = 0;
    if (L >= M.WING1 && L < M.WING1 + 1.4) { const u = 1 - (L - M.WING1) / 1.4; jx = Math.round(Math.sin(L * 60 + i) * 2 * u / PX) * PX; }
    if (L >= M.FLAP3 && L < M.FLAP3 + 1.0) { const u = 1 - (L - M.FLAP3); jx = Math.round(Math.sin(L * 55 + i) * 2 * u / PX) * PX; }
    const x = Math.round(p.x - sp.cx * PX + jx), y = Math.round(p.y - sp.baseY * PX - 3 * PX + jy);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // sombra
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(p.x + 6, p.y - 4, 44, 14, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.drawImage(sp.cv, x, y, sp.W * PX, sp.Hh * PX);
    // runa do pilar acende junto com as bandas
    let a = 0;
    if (L >= 99) a = 0.07;
    else {
      if (L >= M.GLOW0) a = 0.25 + 0.1 * Math.sin(L * 1.7 + i);
      if (L >= M.RUNES0 && L < M.WIPE) a = 0.9;
      if (L >= M.WIPE) a *= 1 - smooth((L - M.WIPE) / 0.5);
      if (L >= M.WING1 && L < M.WING1 + 1.5) a = Math.max(a, 0.9 * (1 - (L - M.WING1) / 1.5));
    }
    if (a > 0.02) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
      ctx.drawImage(sp.rune, x, y, sp.W * PX, sp.Hh * PX);
    }
    ctx.restore();
  }


  /* Animações do Lugia como função do tempo (pular a cena não quebra as asas).
   * [início, animação, velocidade, de trás pra frente, último quadro] */
  const ANIM_EV = [
    [M.WING1, 'Attack', 0.5, false, 9],
    [M.WING1 + 1.5, 'Attack', 0.7, true, 9],
    [M.WING2, 'Attack', 0.6, false, 9],
    [M.WING2 + 1.7, 'Attack', 0.7, true, 9],
    [M.CALL, 'Shoot', 0.55, false, 8],
    [M.CALL + 2.4, 'Shoot', 0.6, true, 8],
    [M.FLAP3, 'Attack', 0.6, false, 9],
    [M.FLAP3 + 1.5, 'Attack', 0.7, true, 9],
    [M.FLAP3 + 2.4, null]
  ];
  function syncAnim(L) {
    if (!anim) return;
    let ev = null;
    for (const e of ANIM_EV) if (L >= e[0]) ev = e;
    if (!ev || !ev[1]) {
      if (anim.once || anim.cur !== 'Idle') { anim._start('Idle', false); anim.speed = 1; anim.hold = false; }
      anim.dir = 0;
      return;
    }
    if (anim.cur !== ev[1] || !anim.once) { anim._start(ev[1], true); anim.hold = true; }
    anim.dir = 0;
    const m = G.Sprites.animMeta(249, anim.cur, anim.shiny, anim.form);
    if (!m || !m.d) return;
    const ticks = Math.max(0, (L - ev[0]) * 60 * ev[2]);
    let acc = 0, idx = 0;
    for (let i = 0; i < m.n; i++) { idx = i; acc += m.d[i]; if (ticks < acc) break; }
    idx = Math.min(idx, ev[4]);
    anim.frame = ev[3] ? Math.max(0, ev[4] - idx) : idx;
    anim.t = 0; anim.done = false;
  }

  function drawLugia(ctx, L) {
    const pose = lugiaPose(L);
    if (!pose.vis || !anim) return;
    syncAnim(L);
    const wy = C.y + 6;
    const feetY = C.y + pose.dip - pose.lift;
    ctx.save();
    if (pose.clip) { ctx.beginPath(); ctx.rect(C.x - 600, C.y - 2400, 1200, 2400 + 6); ctx.clip(); }
    if (pose.push !== 1) { ctx.translate(C.x, feetY); ctx.scale(pose.push, pose.push); ctx.translate(-C.x, -feetY); }
    anim.draw(ctx, C.x, feetY);
    ctx.restore();
    // água escorrendo das placas
    if (L > M.HEAD && L < M.RISE_END + 2.4) {
      const k = L < M.RISE_END ? 1 : 1 - (L - M.RISE_END) / 2.4;
      ctx.save();
      ctx.globalAlpha = 0.55 * k; ctx.fillStyle = '#d6f0ff';
      for (let i = 0; i < 14; i++) {
        const hx = C.x + (hash(i, 3, 91) - 0.5) * 120, hv = hash(i, 4, 91);
        const t = (L * 1.4 + hv * 3) % 1;
        const y0 = feetY - 40 - hv * 50;
        const y1 = Math.min(wy, y0 + 20 + t * 140);
        ctx.fillRect(sn(hx), sn(y0 + t * 60), 2, Math.max(2, Math.min(14, y1 - y0 - t * 60)));
      }
      ctx.restore();
    }
    // linha d'água e marolas em volta do corpo
    if (pose.clip || (L > M.EMERGE && L < M.EMERGE + 2.5)) {
      const u = L < M.EMERGE ? 1 : 1 - (L - M.EMERGE) / 2.5;
      ctx.save();
      ctx.strokeStyle = '#e6f6ff'; ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        const rx = 46 + i * 22 + 14 * Math.sin(L * 3 + i), ry = 11 + i * 6;
        ctx.globalAlpha = (0.8 - i * 0.22) * u;
        ctx.beginPath(); ctx.ellipse(C.x, wy, rx, ry, 0, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawables() {
    if (!C || !scene || !floorSet) return [];
    const L = Lt, cam = G.Camera, sc = scOf(L), out = [];
    for (let i = 0; i < 4; i++) {
      const p = pillarPos(i);
      if (!cam.sees(p.x, p.y - 80, 130)) continue;
      out.push({ y: p.y, draw: ctx => drawPillar(ctx, i, L, sc) });
    }
    if (L < 99) {
      const pose = lugiaPose(L);
      if (pose.vis) out.push({ y: C.y + 4, draw: ctx => drawLugia(ctx, L) });
    }
    return out;
  }

  /* ================= luz, chuva e céu (espaço de tela) ================= */
  let rain = null;
  function rainInit(w, h) {
    const n = Math.round(w * h / 2600);
    rain = { w, h, p: [] };
    for (let i = 0; i < n; i++) rain.p.push({ x: Math.random() * (w + 200), y: Math.random() * h, z: 0.5 + Math.random() * 0.9, l: 7 + Math.random() * 11 });
  }
  function drawLight(ctx, w, h) {
    if (!C || !scene || !G.Camera) return;
    const L = Lt, cam = G.Camera;
    const now = performance.now() / 1000;
    const dtR = clamp(now - (lastLight || now), 0, 0.05);
    lastLight = now;
    const fl = flashOf(L), dk = darkness(L);
    // escuridão da tempestade
    ctx.save();
    ctx.fillStyle = `rgba(3,9,22,${dk})`;
    ctx.fillRect(0, 0, w, h);
    // o céu abre sobre o Lugia
    const so = skyOpen(L);
    const lp = lugiaPose(L);
    const lx = (C.x - cam.left()) * cam.scale, ly = (C.y - (lp.vis ? lp.lift + 90 : 90) - cam.top()) * cam.scale;
    if (so > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      const rr = Math.max(w, h) * 0.62;
      const g = ctx.createRadialGradient(lx, ly - 30 * cam.scale, 10, lx, ly - 30 * cam.scale, rr);
      g.addColorStop(0, `rgba(80,140,215,${0.34 * so})`); g.addColorStop(0.55, `rgba(40,90,165,${0.16 * so})`); g.addColorStop(1, 'rgba(10,30,80,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    // brilho azul-claro em volta do Lugia
    if (lp.vis && L >= M.RISE_END && L < M.BACK + 1) {
      ctx.globalCompositeOperation = 'lighter';
      const a = (0.1 + 0.12 * smooth((L - M.WING1) / 1.0)) * (L > M.WIPE ? 1 - smooth((L - M.WIPE) / 1.5) : 1);
      const rr = 150 * cam.scale;
      const g = ctx.createRadialGradient(lx, ly, 6, lx, ly, rr);
      g.addColorStop(0, `rgba(150,210,255,${a})`); g.addColorStop(1, 'rgba(60,120,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(lx, ly + 20 * cam.scale, rr, rr * 0.9, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    // chuva inclinada pelo vento (some dentro da corrente de ar do Lugia)
    if (L < 99) {
      if (!rain || rain.w !== w || rain.h !== h) rainInit(w, h);
      const wind = 0.34 + 0.12 * Math.sin(scOf(L) * 0.55) + (L > M.WIPE ? 0.18 * Math.sin((L - M.WIPE) * 0.8) : 0);
      const rk = rainK(L), dome = domeR(L) * cam.scale;
      ctx.lineCap = 'butt';
      for (let i = 0; i < rain.p.length; i++) {
        const p = rain.p[i];
        if (i / rain.p.length > rk) continue;
        const spd = 880 * p.z;
        p.y += spd * dtR; p.x -= spd * wind * dtR;
        if (p.y > h + 20 || p.x < -40) { p.y = -20 - Math.random() * 40; p.x = Math.random() * (w + 240); }
        let x = p.x, y = p.y;
        if (dome > 4) {
          const dx = x - lx, dy = (y - ly) / 0.85, d = Math.hypot(dx, dy);
          if (d < dome) {
            const push = dome * (1 + 0.08 * Math.sin(i)) - d;
            x += dx / (d || 1) * push + (dy > 0 ? -1 : 1) * push * 0.2;
            y += dy / (d || 1) * push * 0.85;
          }
        }
        ctx.globalAlpha = 0.2 + 0.22 * p.z;
        ctx.strokeStyle = p.z > 1.1 ? '#c8dcf4' : '#8fb0d4';
        ctx.lineWidth = p.z > 1.1 ? 1.6 : 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + p.l * wind * p.z, y - p.l * p.z); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // relâmpago: clarão azulado na tela e um raio distante
    if (fl > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(120,160,215,${0.30 * fl})`;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      const seed = Math.floor((L >= 99 ? now : L) * 0.7) + 5;
      let x = w * (0.15 + hash(seed, 1, 99) * 0.7), y = 0;
      ctx.strokeStyle = `rgba(225,240,255,${0.85 * fl})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, y);
      const ey = h * (0.18 + hash(seed, 2, 99) * 0.25);
      for (let i = 1; i <= 9; i++) {
        x += (hash(seed, i + 10, 99) - 0.5) * 26; y = ey * i / 9;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars, pillarTiles,
    drawFloor, drawables, drawLight,
    get active() { return !!C; },
    get center() { return C; }
  };
})();
