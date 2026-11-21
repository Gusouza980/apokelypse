/* ============ sky-fx2.js — atores e efeitos da entrada "Disputa pelo Céu" ============
 * Rayquaza (sprites reais: voo em 8 direções + espiral de pouso) e Deoxys (sprite real, recolorido
 * por forma: Normal, Ataque, Defesa, Velocidade). Rastros, feixe de chegada, escudo hexagonal,
 * feixe psíquico, esfera de luz, clarão final e as duas saídas (Rayquaza vence / Deoxys vence).
 *
 * Tudo é função do tempo local L (s depois do teletransporte; ver G.SkyFX.M) — pular = mudar L.
 * Coordenadas das trilhas: px relativos ao centro da arena (x → direita, y → baixo, z → altura).
 */
G.SkyAct = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const sn = v => Math.round(v / PX) * PX;
  const U = () => G.SkyFX.util;
  const hash = (x, y, s) => G.SkyFX.util.hash(x, y, s);
  const M = () => G.SkyFX.M;

  const RAY_DEX = 384, DEO_DEX = 386;
  const DEO_K = 3;                    // PX × 1,5: cada píxel de arte do Deoxys = 3 px de mundo
  const FORM_COL = {
    normal: ['#ffb27a', '#7ec0ff'], attack: ['#ff5a66', '#c9a0ff'],
    defense: ['#ffd45a', '#7fb8ff'], speed: ['#fff08a', '#6fe8f7']
  };

  /* ---------------- estado ---------------- */
  let C = null, pick = 0, ray = null, skin = '', V = null;
  let rayAnim = null;
  const formCv = new Map();
  let lastForm = 'normal', lastFormT = -9;

  /* ================= trilhas (Hermite) ================= */
  function sample(tr, t) {
    const n = tr.length;
    if (t <= tr[0][0]) return [tr[0][1], tr[0][2], tr[0][3]];
    if (t >= tr[n - 1][0]) return [tr[n - 1][1], tr[n - 1][2], tr[n - 1][3]];
    let i = 0;
    while (i < n - 2 && t >= tr[i + 1][0]) i++;
    const a = tr[i], b = tr[i + 1], dt = b[0] - a[0];
    const u = (t - a[0]) / dt;
    const same = (p, q) => p && q && p[1] === q[1] && p[2] === q[2] && p[3] === q[3];
    const tan = j => {
      const p = tr[j], pr = tr[j - 1], nx = tr[j + 1];
      if (!pr || !nx || same(p, pr) || same(p, nx)) return [0, 0, 0];
      const d = nx[0] - pr[0];
      return [(nx[1] - pr[1]) / d, (nx[2] - pr[2]) / d, (nx[3] - pr[3]) / d];
    };
    const m0 = tan(i), m1 = tan(i + 1);
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
    const out = [0, 0, 0];
    for (let k = 0; k < 3; k++) out[k] = h00 * a[k + 1] + h10 * dt * m0[k] + h01 * b[k + 1] + h11 * dt * m1[k];
    return out;
  }

  /* ---- Rayquaza ---- */
  const R_COMMON = [
    [13.9, -940, 300, -130], [14.5, -790, 225, -55], [15.0, -640, 170, 15], [15.5, -420, 95, 70],
    [16.0, -170, 25, 92], [16.4, 0, -110, 100], [16.8, 150, -30, 104], [17.15, 70, 115, 112],
    [17.5, -120, 100, 128], [17.9, -290, 10, 150], [18.3, -312, -30, 150], [19.2, -312, -34, 150],
    [19.65, -110, -120, 126], [20.0, 80, -85, 98], [20.3, 215, -40, 72], [20.7, 370, 15, 58],
    [21.2, 330, 150, 60], [21.7, 170, 215, 66], [22.0, 0, 205, 72],
    [22.45, -90, 110, 76], [22.95, -150, 15, 72], [23.2, -110, 40, 78],
    [23.7, -10, 140, 92], [24.2, 150, 80, 104], [24.7, 170, -70, 112], [25.2, 40, -160, 116], [25.7, -130, -110, 112],
    [26.3, -230, 10, 106], [26.9, -120, 150, 100], [27.5, 90, 200, 98], [28.1, 230, 60, 102], [28.7, 140, -110, 96],
    [29.3, -5, -25, 78], [29.7, -200, 40, 100], [30.2, -340, 60, 125], [30.8, -430, -80, 250], [31.4, -460, -230, 430],
    [32.9, 60, -560, 520], [33.5, 40, -300, 250], [34.0, 10, -100, 130], [34.45, 0, -34, 96]
  ];
  const R_A = [
    [35.9, -340, -10, 120], [36.25, -340, -10, 120], [36.7, -40, -80, 112], [37.0, 82, -92, 108], [37.2, 243, -227, 100],
    [37.4, 441, -155, 94], [37.6, 477, 52, 88], [37.8, 316, 187, 84], [38.0, 119, 115, 82], [38.2, 95, 40, 82],
    [38.5, 95, 20, 82], [39.5, 95, 20, 82], [40.4, 0, 0, 92], [41.4, 0, 0, 92], [42.2, 0, 0, 4], [42.4, 0, 0, 4]
  ];
  const R_B = [
    [35.9, -340, -10, 120], [36.2, -340, -10, 120], [36.6, -120, -60, 112], [36.95, 50, -50, 100],
    [37.3, 110, -120, 55], [37.7, 0, -150, 48], [38.0, -80, -60, 56], [38.15, 150, -30, 66],
    [38.2, 190, -30, 70], [38.5, 420, -60, 60], [38.9, 760, -40, 25], [39.3, 1000, -10, -50], [39.6, 1100, 0, -90]
  ];
  /* ---- Deoxys ---- */
  const D_COMMON = [
    [7.45, 150, -10, 62], [8.75, 150, -10, 62], [8.95, 215, -45, 66], [20.1, 215, -45, 66],
    [20.4, 60, -130, 74], [21.0, -90, -135, 76], [21.8, -200, -70, 76], [22.4, -150, 0, 70], [25.7, -150, 0, 70],
    [25.95, 90, -90, 74], [26.9, 90, -90, 74], [27.15, -60, 55, 70], [28.1, -60, 55, 70],
    [28.35, 30, -30, 74], [29.1, 30, -30, 74], [29.2, 0, -12, 72], [29.4, 0, -12, 72],
    [29.8, 120, -20, 70], [30.3, 165, -25, 66], [31.0, 80, -15, 70], [31.6, 0, -12, 76], [34.5, 0, -12, 76]
  ];
  const D_A = [
    [35.9, 280, -20, 52], [36.9, 280, -20, 52], [37.5, 300, -10, 16], [38.05, 300, -10, 16],
    [38.2, 390, 0, 46], [38.45, 440, 8, 4], [38.9, 520, 10, 6], [39.35, 640, -6, 24], [39.6, 640, -6, 24]
  ];
  const D_B = [
    [35.9, 280, -20, 52], [38.4, 280, -20, 52], [39.5, 150, -14, 58], [40.4, 0, 0, 64], [41.4, 0, 0, 64], [42.2, 0, 0, 4], [42.4, 0, 0, 4]
  ];
  let TR = null, TD = null;
  function setTracks() {
    TR = R_COMMON.concat(pick === 0 ? R_A : R_B);
    TD = D_COMMON.concat(pick === 0 ? D_A : D_B);
  }

  function rayVis(L) {
    const m = M();
    if (L < 14.0 || (L >= 34.45 && L < m.SEP)) return 0;
    if (pick === 1 && L > 39.6) return 0;
    let a = smooth((L - 14.0) / 0.5);
    if (L >= 30.9 && L < 32.8) a = 1 - smooth((L - 30.9) / 0.6);       // sobe acima das nuvens
    else if (L >= 32.8 && L < 33.4) a = smooth((L - 32.8) / 0.5);      // e volta em mergulho
    if (L >= m.SEP) a = 1;
    if (pick === 1 && L > 38.9) a = 1 - smooth((L - 38.9) / 0.5);
    return a;
  }
  function deoVis(L) {
    const m = M();
    if (L < m.APPEAR - 0.1) return 0;
    if (L > 34.45 && L < m.SEP) return 0;
    if (pick === 0 && L > 39.3) return 1 - smooth((L - 39.3) / 0.3);
    return smooth((L - m.APPEAR) / 0.45);
  }

  /* ---- formas do Deoxys ---- */
  function formAt(L) {
    const m = M();
    if (L >= m.CONC0 && L < m.FIRE - 0.25) {
      const q = ['normal', 'attack', 'defense', 'speed'];
      const k = Math.floor((L - m.CONC0) / 0.2);
      return q[(k + (L < m.CONC0 + 1.0 ? 0 : 2)) % 4];
    }
    let f = 'normal';
    const S = pick === 0
      ? [[m.HOP, 'speed'], [10.6, 'normal'], [m.DODGE, 'speed'], [20.9, 'normal'], [m.SHIELD - 0.12, 'defense'], [m.CHARGE, 'attack'],
         [m.B1, 'speed'], [m.B2, 'defense'], [m.B3, 'attack'], [29.8, 'normal'], [m.FIRE - 0.25, 'attack'],
         [m.SEP, 'normal'], [m.A_PUSH - 0.1, 'speed'], [m.A_PUSH + 0.55, 'normal']]
      : [[m.HOP, 'speed'], [10.6, 'normal'], [m.DODGE, 'speed'], [20.9, 'normal'], [m.SHIELD - 0.12, 'defense'], [m.CHARGE, 'attack'],
         [m.B1, 'speed'], [m.B2, 'defense'], [m.B3, 'attack'], [29.8, 'normal'], [m.FIRE - 0.25, 'attack'],
         [m.SEP, 'normal'], [m.B_PULSE - 0.05, 'attack'], [m.B_BLOCK - 0.1, 'defense'], [m.B_NORM, 'normal']];
    for (const s of S) if (L >= s[0]) f = s[1];
    return f;
  }

  /* ================= sprite do Deoxys, recolorido por forma ================= */
  const PAL = (() => {
    const u = h => G.SkyFX.util.u32(h);
    const src = ['#773f00', '#af671f', '#df771f', '#ff9747', '#373f8f', '#4f5f97', '#5767b7', '#6787af', '#879fff', '#b7cfff', '#b7bfc7'];
    const maps = {
      attack: ['#3d0610', '#8c1426', '#d42a3a', '#ff6b5e', '#140a26', '#241240', '#3a2266', '#5a3a8c', '#8a5cff', '#d8bfff', '#ffd0d0'],
      defense: ['#3a2a0c', '#7a5a18', '#c8982a', '#ffd45a', '#0c2850', '#14407a', '#2a66b8', '#3f84d8', '#6fb0ff', '#c8e4ff', '#e6f2ff'],
      speed: ['#5e4a00', '#a88200', '#ffd21a', '#fff08a', '#0e4a5a', '#146b80', '#1f9ab4', '#38c4da', '#7de8f6', '#d8fbff', '#ffffff']
    };
    return { u, src, maps };
  })();
  function formSprite(form, dir, frame) {
    const key = form + dir + '_' + frame;
    let cv = formCv.get(key);
    if (cv) return cv;
    const s = G.Sprites.sheet(DEO_DEX, 'Idle');
    if (!s || !s.ready || !s.img || !s.img.naturalWidth) return null;
    const m = G.Sprites.animMeta(DEO_DEX, 'Idle');
    if (!m) return null;
    cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h;
    const c = cv.getContext('2d');
    c.drawImage(s.img, frame * m.w, Math.min(dir, m.r - 1) * m.h, m.w, m.h, 0, 0, m.w, m.h);
    if (form !== 'normal') {
      const im = c.getImageData(0, 0, m.w, m.h), d = new Uint32Array(im.data.buffer);
      const map = new Map();
      PAL.src.forEach((h, i) => map.set(PAL.u(h), PAL.u(PAL.maps[form][i])));
      for (let i = 0; i < d.length; i++) {
        const v = d[i];
        if ((v >>> 24) === 0) continue;
        const r = map.get((v | 0xff000000) >>> 0);
        if (r !== undefined) d[i] = r;
      }
      c.putImageData(im, 0, 0);
    }
    formCv.set(key, cv);
    return cv;
  }
  function deoDir(L, P) {
    // olha para Rayquaza; nunca de costas
    const m = M();
    if (L >= m.LOOK0 && L < m.LOOK1) {
      const q = (L - m.LOOK0) / (m.LOOK1 - m.LOOK0);
      return q < 0.25 ? 0 : q < 0.5 ? 6 : q < 0.62 ? 7 : q < 0.82 ? 2 : 0;
    }
    if (L >= m.SEP && ((pick === 0 && L >= m.A_EXIT) )) return 2;
    if (pick === 1 && L >= m.B_TURN) return 0;
    if (pick === 1 && L >= m.B_NORM) return 1;
    const rv = rayVis(L);
    let tx = 0, ty = 40;
    if (rv > 0.5) { const R = sample(TR, L); tx = R[0] - P[0]; ty = (R[1] - R[2]) - (P[1] - P[2]); }
    else if (L < m.LOOK0) return 0;
    if (ty < -Math.abs(tx) * 0.4) return tx >= 0 ? 2 : 6;
    const a = Math.atan2(ty, tx);
    const d = G.Sprites.dirFromAngle(a);
    return (d === 3 || d === 4 || d === 5) ? (tx >= 0 ? 2 : 6) : d;
  }

  /* ---- golpe decisivo: quem foge leva um golpe forte (A: Deoxys · B: Rayquaza) ---- */
  const hitT = () => (pick === 0 ? M().A_ROAR + 0.1 : M().B_SHOCK);
  /** 0..1: 1 no impacto, some em ~1,6 s; -1 fora da janela. */
  function hurtK(L) {
    const d = L - hitT();
    if (d < 0 || d > 1.7) return -1;
    return 1 - d / 1.7;
  }
  function jitter(L, k) { return [Math.sin(L * 83) * 5 * k, Math.cos(L * 71) * 4 * k]; }
  function drawHit(ctx, L) {
    const d = L - hitT();
    if (d < -0.25 || d > 0.6) return;
    const R = sample(TR, L), D = sample(TD, L);
    const ax = C.x + (pick === 0 ? R[0] : D[0]), ay = C.y + (pick === 0 ? R[1] - R[2] : D[1] - D[2] - 40);
    const tx = C.x + (pick === 0 ? D[0] : R[0]), ty = C.y + (pick === 0 ? D[1] - D[2] - 40 : R[1] - R[2]);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (d < 0.05) {                               // lança de energia do atacante até a vítima
      const u = smooth((d + 0.25) / 0.3);
      const ex = lerp(ax, tx, u), ey = lerp(ay, ty, u);
      const col = pick === 0 ? ['#7dff8a', '#dfffe0'] : ['#b48cff', '#f2e8ff'];
      ctx.lineCap = 'round';
      for (const [w, c, al] of [[26, col[0], 0.4], [12, col[1], 0.9], [4, '#fff', 1]]) {
        ctx.globalAlpha = al; ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
      }
    }
    if (d >= 0) {                                 // estrela de impacto
      const u = d / 0.6, r = 30 + 150 * smooth(u);
      ctx.globalAlpha = (1 - u) * 0.95; ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = (1 - u) * 0.5; ctx.fillStyle = pick === 0 ? '#7dff8a' : '#b48cff';
      ctx.beginPath(); ctx.arc(tx, ty, r * 1.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  /** Vítima machucada: brilho vermelho de dano, rachaduras de energia e fagulhas. */
  function drawHurtOverlay(ctx, x, y, L, k) {
    if (k < 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 * k * (0.6 + 0.4 * Math.sin(L * 40));
    ctx.fillStyle = '#ff2a2a';
    ctx.beginPath(); ctx.ellipse(x, y - 54, 44, 64, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const hx = x + (hash(i, 1, 33) - 0.5) * 70, hy = y - 54 + (hash(i, 2, 33) - 0.5) * 100;
      ctx.globalAlpha = k * (0.4 + 0.6 * hash(i, Math.floor(L * 18), 34));
      ctx.fillStyle = pick === 0 ? '#ffd0d0' : '#e8ffe0';
      ctx.fillRect(sn(hx), sn(hy), 2, 10 + hash(i, 3, 33) * 14);
    }
    ctx.restore();
  }

  /* ================= desenho: Deoxys ================= */
  function rect(ctx, x, y, w, h) { ctx.fillRect(sn(x), sn(y), w, h); }
  function drawDeoxys(ctx, L, alphaK) {
    const P = sample(TD, L), form = formAt(L);
    const hk0 = pick === 0 ? hurtK(L) : -1;
    const va = deoVis(L) * (alphaK == null ? 1 : alphaK) * (hk0 > 0.3 && L - hitT() > 0.12 ? (Math.sin(L * 55) > -0.3 ? 1 : 0.35) : 1);
    if (va <= 0.01) return;
    const bob = Math.sin(L * 2.4) * 3 + (L > 100 ? 0 : 0);
    const hk = pick === 0 ? hurtK(L) : -1, hj = hk >= 0 ? jitter(L, hk) : [0, 0];
    const x = C.x + P[0] + hj[0], gy = C.y + P[1], y = gy - P[2] - bob + hj[1];
    const m = G.Sprites.animMeta(DEO_DEX, 'Idle');
    if (!m) return;
    const dir = deoDir(L, P), frame = Math.floor(L * 5) % m.n;
    const cv = formSprite(form, dir, frame);
    // afterimages
    const m0 = M();
    const sp = speedAt(TD, L);
    const ghosts = form === 'speed' || sp > 380;
    if (cv && ghosts) {
      for (let k = 4; k >= 1; k--) {
        const Q = sample(TD, L - k * 0.05);
        const gx = C.x + Q[0], gyy = C.y + Q[1] - Q[2];
        if (Math.hypot(gx - x, gyy - y) < 8) continue;
        ctx.save();
        ctx.globalAlpha = va * (0.34 - k * 0.06);
        ctx.drawImage(cv, 0, 0, m.w, m.h, Math.round(gx - m.ax * DEO_K), Math.round(gyy - bob - m.ay * DEO_K), m.w * DEO_K, m.h * DEO_K);
        ctx.restore();
      }
      // cópia luminosa que fica no ponto de partida da forma Velocidade
      if (L >= m0.HOP && L < m0.HOP + 0.9 && pick >= 0) {
        const Q = sample(TD, m0.HOP);
        const fa = 0.55 * (1 - smooth((L - m0.HOP - 0.1) / 0.8));
        if (fa > 0.01) {
          ctx.save();
          ctx.globalAlpha = va * fa;
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(cv, 0, 0, m.w, m.h, Math.round(C.x + Q[0] - m.ax * DEO_K), Math.round(C.y + Q[1] - Q[2] - m.ay * DEO_K), m.w * DEO_K, m.h * DEO_K);
          ctx.restore();
        }
      }
    }
    // aura da forma (atrás do corpo)
    drawFormAura(ctx, L, form, x, y, va);
    if (cv) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = va;
      // materializa de baixo para cima dentro do feixe
      const rev = L < m0.APPEAR + 0.9 ? smooth((L - m0.APPEAR) / 0.9) : 1;
      const dx0 = Math.round(x - m.ax * DEO_K), dy0 = Math.round(y - m.ay * DEO_K);
      if (rev < 1) {
        const h = m.h * DEO_K, cut = Math.round(h * (1 - rev) / DEO_K) * DEO_K;
        ctx.beginPath(); ctx.rect(dx0 - 4, dy0 + cut, m.w * DEO_K + 8, h - cut + 4); ctx.clip();
      }
      ctx.drawImage(cv, 0, 0, m.w, m.h, dx0, dy0, m.w * DEO_K, m.h * DEO_K);
      // clarão de troca de forma
      const since = L - lastChange(L);
      if (since >= 0 && since < 0.16) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = va * (1 - since / 0.16) * 0.8;
        ctx.drawImage(cv, 0, 0, m.w, m.h, dx0, dy0, m.w * DEO_K, m.h * DEO_K);
      }
      ctx.restore();
    }
    drawFormFront(ctx, L, form, x, y, va);
    drawHurtOverlay(ctx, x, y, L, hk);
    if (hk > 0.9) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (hk - 0.9) * 8; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y - 54, 50, 70, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  function lastChange(L) {
    // instante da última troca de forma antes de L
    let t0 = -99;
    let f = formAt(0);
    const step = 0.04;
    for (let t = Math.max(0, L - 0.3); t <= L; t += step) {
      const g = formAt(t);
      if (g !== f) { t0 = t; f = g; }
    }
    return t0;
  }
  function speedAt(tr, L) {
    const a = sample(tr, L - 0.03), b = sample(tr, L + 0.03);
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.06;
  }

  /** Cristal do peito e adereços de cada forma (desenhados sobre o corpo, em pixels). */
  function drawFormFront(ctx, L, form, x, y, va) {
    const cx = x, cy = y - 58;                       // peito
    ctx.save();
    ctx.globalAlpha = va;
    const m = M();
    let pulse = 0;
    for (const t of [m.PULSE1, m.PULSE2, m.B_TURN, m.BACK]) { const d = L - t; if (d >= 0 && d < 0.5) pulse = Math.max(pulse, 1 - d / 0.5); }
    ctx.globalCompositeOperation = 'lighter';
    const col = form === 'attack' ? '#ff5a66' : form === 'defense' ? '#7fb8ff' : form === 'speed' ? '#6fe8f7' : '#c9a6ff';
    ctx.globalAlpha = va * (0.45 + 0.25 * Math.sin(L * 5) + pulse * 0.6);
    ctx.fillStyle = col;
    rect(ctx, cx - 4, cy - 4, 8, 8);
    ctx.globalAlpha = va * (0.12 + pulse * 0.25);
    rect(ctx, cx - 12, cy - 12, 24, 24);
    ctx.restore();
  }
  function hexPath(ctx, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = rot + i * TAU / 6; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath();
  }
  function drawFormAura(ctx, L, form, x, y, va) {
    ctx.save();
    ctx.translate(x, y - 54);
    ctx.globalCompositeOperation = 'lighter';
    if (form === 'attack') {
      // lâminas psíquicas nos ombros e brasa vermelha
      for (let s = -1; s <= 1; s += 2) {
        for (let k = 0; k < 4; k++) {
          ctx.globalAlpha = va * (0.55 - k * 0.1) * (0.8 + 0.2 * Math.sin(L * 14 + k));
          ctx.fillStyle = k < 2 ? '#ff4a5a' : '#ffb0a8';
          const bx = s * (34 + k * 9), by = -18 - k * 11;
          ctx.fillRect(sn(bx) - 2, sn(by) - 2, 6, 6);
          ctx.fillRect(sn(bx + s * 6) - 2, sn(by - 8) - 2, 4, 4);
        }
      }
      ctx.globalAlpha = va * 0.12;
      ctx.fillStyle = '#ff3a4a';
      ctx.beginPath(); ctx.ellipse(0, 6, 54, 70, 0, 0, TAU); ctx.fill();
    } else if (form === 'speed') {
      for (let k = 0; k < 8; k++) {
        const yy = -40 + k * 12 + Math.sin(L * 9 + k) * 2;
        ctx.globalAlpha = va * 0.35;
        ctx.fillStyle = k % 2 ? '#ffe86a' : '#7de8f6';
        ctx.fillRect(sn(-26 - 30 - (hash(k, 3, 9) * 36)), sn(yy), 20 + hash(k, 4, 9) * 30, 2);
      }
    } else if (form === 'defense') {
      ctx.globalAlpha = va * 0.18;
      ctx.fillStyle = '#5f9bff';
      ctx.beginPath(); ctx.ellipse(0, 6, 52, 66, 0, 0, TAU); ctx.fill();
    } else {
      ctx.globalAlpha = va * 0.1;
      ctx.fillStyle = '#b48cff';
      ctx.beginPath(); ctx.ellipse(0, 6, 46, 62, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ================= desenho: Rayquaza ================= */
  function rayPose(L) {
    const m = M();
    const P = sample(TR, L), P2 = sample(TR, L + 0.05), P0 = sample(TR, L - 0.05);
    const vx = P2[0] - P0[0], vy = (P2[1] - P2[2]) - (P0[1] - P0[2]);
    const sp = Math.hypot(vx, vy) / 0.1;
    let mode = sp > 140 ? 'fly' : 'coil';
    let dir = G.Sprites.dirFromAngle(Math.atan2(vy, vx));
    let frame = 3 + Math.floor(L * 13) % 6;
    if (mode === 'coil') {
      frame = Math.floor(L * 2.5) % 4;
      // encara Deoxys; no final A, o treinador (sul)
      const D = sample(TD, L);
      let ax = D[0] - P[0], ay = (D[1] - D[2]) - (P[1] - P[2]);
      if (pick === 0 && L >= m.A_LOOK) { const q = smooth((L - m.A_LOOK) / 0.9); ax = lerp(ax, 0, q); ay = lerp(ay, 120, q); }
      if (L >= m.A_DESC && pick === 0) { ax = 0; ay = 120; }
      if (pick === 1 && L >= m.B_SLIDE) { ax = D[0] - P[0]; }
      dir = G.Sprites.dirFromAngle(Math.atan2(ay, ax));
      if (dir === 4 || dir === 3 || dir === 5) dir = ax >= 0 ? 2 : 6;
    }
    let roar = false;
    if ((pick === 0 && ((L >= m.A_ROAR && L < m.A_ROAR + 0.9) || L >= m.BACK))) roar = true;
    if (roar) { mode = 'roar'; dir = (pick === 0 && L >= m.BACK) ? 0 : dir; }
    return { P, mode, dir, frame, sp, vx, vy };
  }
  function drawRay(ctx, L) {
    const va = rayVis(L);
    if (va <= 0.01) return;
    const o = rayPose(L);
    const [px, py, pz] = o.P;
    // some ao subir acima do céu
    let a = va * (1 - smooth((pz - 300) / 160));
    if (a <= 0.01) return;
    const x = C.x + px, y = C.y + py - pz;
    if (!rayAnim) return;
    const an = rayAnim;
    an.cur = (o.mode === 'fly' || o.mode === 'roar') ? 'Attack' : 'Idle';
    an.frame = o.mode === 'roar' ? 2 : o.frame;
    an.dir = o.dir; an.t = 0; an.once = true; an.hold = true; an.done = true; an._sheet = null;
    const prev = ctx.globalAlpha;
    const hkR = pick === 1 ? hurtK(L) : -1;
    ctx.globalAlpha = prev * a;
    if (hkR >= 0) {
      const dd = L - hitT(), j = jitter(L, hkR);
      ctx.save();
      ctx.translate(x + j[0], y + j[1]); ctx.rotate(Math.sin(dd * 5) * 0.5 + dd * 1.6); ctx.translate(-x, -y);
      an.draw(ctx, x, y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = prev * a * (dd < 0.12 ? 0.9 : 0.3 * hkR * (0.6 + 0.4 * Math.sin(L * 40)));
      an.draw(ctx, x, y);
      ctx.restore();
      drawHurtOverlay(ctx, x, y + 40, L, hkR);
    } else an.draw(ctx, x, y);
    // fiapo de vento na frente da cabeça durante o voo
    ctx.globalAlpha = prev;
    if (o.mode === 'fly') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const len = Math.hypot(o.vx, o.vy) || 1;
      const ux = o.vx / len, uy = o.vy / len;
      for (let i = 0; i < 5; i++) {
        const t = hash(i, Math.floor(L * 14), 66);
        ctx.globalAlpha = a * 0.28 * (1 - i / 5);
        ctx.fillStyle = '#c8ffd0';
        const ox = (hash(i, 5, 66) - 0.5) * 90, oy = (hash(i, 6, 66) - 0.5) * 50;
        ctx.fillRect(sn(x + ox - ux * (30 + t * 80)), sn(y + oy - uy * (30 + t * 80)), 12, 2);
      }
      ctx.restore();
    }
  }
  /** Rastro verde de Rayquaza e violeta de Deoxys: pontos que somem. */
  function drawTrail(ctx, L, who) {
    const tr = who === 'r' ? TR : TD;
    const vis = who === 'r' ? rayVis : deoVis;
    const cols = who === 'r' ? ['#b8ffc4', '#6dff8c', '#2fd16a', '#0f7a3a'] : ['#f2e8ff', '#c9a6ff', '#8a5cff', '#4a2a9a'];
    const life = who === 'r' ? 1.5 : 1.1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const N = 80;
    let px = null, py = null;
    for (let i = N; i >= 1; i--) {
      const age = i / N * life, t = L - age;
      if (vis(t) < 0.05) { px = null; continue; }
      const P = sample(tr, t);
      const sp = speedAt(tr, t);
      if (sp < 200) { px = null; continue; }
      let ox = 0, oy = 0;
      if (who === 'r') {                 // sai da cauda, não do centro do corpo
        const Q = sample(tr, t + 0.05), Q0 = sample(tr, t - 0.05);
        const vx = Q[0] - Q0[0], vy = (Q[1] - Q[2]) - (Q0[1] - Q0[2]), l = Math.hypot(vx, vy) || 1;
        ox = -vx / l * 110; oy = -vy / l * 110;
      }
      const u = 1 - age / life;
      const sz = (who === 'r' ? 5 + u * 13 : 4 + u * 9);
      const x = C.x + P[0] + ox, y = C.y + P[1] - P[2] + oy + (who === 'r' ? 4 : -50);
      ctx.globalAlpha = clamp(u * 0.6, 0, 0.55) * Math.min(1, sp / 500);
      ctx.fillStyle = cols[u > 0.75 ? 0 : u > 0.5 ? 1 : u > 0.25 ? 2 : 3];
      // liga com o ponto anterior: sem buracos, mesmo nas curvas rápidas
      const steps = px == null ? 1 : Math.min(12, Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / (sz * 0.6))));
      for (let k = 1; k <= steps; k++) {
        const q = k / steps, qx = px == null ? x : lerp(px, x, q), qy = px == null ? y : lerp(py, y, q);
        if (!G.Camera.sees(qx, qy, 40)) continue;
        ctx.fillRect(sn(qx - sz / 2), sn(qy - sz / 2), sz, sz);
      }
      px = x; py = y;
    }
    ctx.restore();
  }
  function drawShadow(ctx, P, rot, len, k) {
    const gz = P[2];
    if (gz < 4) return;
    const r = Math.hypot(P[0], P[1]);
    if (r > G.SkyFX.RB / 1 + 10) return;
    ctx.save();
    ctx.globalAlpha = k * clamp(0.34 - gz / 700, 0.08, 0.34);
    ctx.fillStyle = '#000';
    ctx.translate(C.x + P[0], C.y + P[1] + 6);
    ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, len, len * 0.34, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ================= efeitos ================= */
  /** Feixe azul-violeta que sobe do radar e vira a silhueta angular do Deoxys. */
  function beamState(L) {
    const m = M();
    if (L < m.RISE0 - 0.1 || L > m.APPEAR + 1.1) return null;
    const rise = smooth((L - m.RISE0) / (m.RISE1 - m.RISE0));
    const fold = smooth((L - m.RISE1) / (m.APPEAR - m.RISE1));
    const fade = L > m.APPEAR ? 1 - smooth((L - m.APPEAR - 0.2) / 0.9) : 1;
    return { rise, fold, fade };
  }
  function drawBeam(ctx, L) {
    const b = beamState(L);
    if (!b || b.fade <= 0.01) return;
    const bx = C.x + 150, by = C.y - 10;
    const H = 20 + 150 * b.rise;
    ctx.save();
    ctx.globalAlpha = b.fade;
    // linha vertical azul-violeta; dobra no meio e forma uma silhueta fina e angular
    const cols = ['#3a2f9a', '#6e5cf0', '#b9a8ff', '#ffffff'];
    const fx = b.fold * 26;              // deslocamento do cotovelo
    const pts = [[0, 0], [fx * 0.4, -H * 0.3], [-fx, -H * 0.55], [fx * 0.7, -H * 0.8], [0, -H]];
    for (let w = 3; w >= 0; w--) {
      ctx.strokeStyle = cols[3 - w];
      ctx.lineWidth = 2 + w * 3 - (b.fold * w);
      ctx.beginPath();
      pts.forEach((p, i) => { const X = sn(bx + p[0]), Y = sn(by + p[1]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
      ctx.stroke();
    }
    // arestas: o corpo ganha ombros e cabeça de martelo
    if (b.fold > 0.15) {
      ctx.strokeStyle = '#d8ccff'; ctx.lineWidth = 2;
      ctx.globalAlpha = b.fade * b.fold;
      ctx.beginPath();
      ctx.moveTo(sn(bx - 30 * b.fold), sn(by - H * 0.78)); ctx.lineTo(sn(bx + fx * 0.7), sn(by - H * 0.8)); ctx.lineTo(sn(bx + 30 * b.fold), sn(by - H * 0.78));
      ctx.moveTo(sn(bx - 40 * b.fold), sn(by - H * 0.58)); ctx.lineTo(sn(bx - fx), sn(by - H * 0.55)); ctx.lineTo(sn(bx + 40 * b.fold), sn(by - H * 0.58));
      ctx.stroke();
    }
    // brilho + fagulhas ascendentes
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = b.fade * 0.22;
    ctx.fillStyle = '#7a66ff';
    ctx.fillRect(sn(bx - 14), sn(by - H), 28, H);
    for (let i = 0; i < 14; i++) {
      const u = (L * 1.6 + hash(i, 2, 12)) % 1;
      ctx.globalAlpha = b.fade * (1 - u) * 0.8;
      ctx.fillStyle = '#d8ccff';
      ctx.fillRect(sn(bx + (hash(i, 3, 12) - 0.5) * 34), sn(by - u * H), 2, 4);
    }
    // base do feixe no radar
    ctx.globalAlpha = b.fade * 0.4;
    ctx.beginPath(); ctx.ellipse(bx, by + 4, 22 + 10 * Math.sin(L * 8), 9, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /** Escudo hexagonal da Forma Defesa. */
  const SHIELDS = () => {
    const m = M();
    return pick === 0
      ? [[m.SHIELD - 0.05, m.IMPACT, 'break'], [m.B2, m.B2 + 0.9, 'fade']]
      : [[m.SHIELD - 0.05, m.IMPACT, 'break'], [m.B2, m.B2 + 0.9, 'fade'], [m.B_BLOCK - 0.05, m.B_SHOCK + 0.15, 'break']];
  };
  function drawShield(ctx, L) {
    for (const [t0, t1, kind] of SHIELDS()) {
      if (L < t0 || L > t1 + 0.7) continue;
      const P = sample(TD, L);
      const x = C.x + P[0], y = C.y + P[1] - P[2] - 54;
      const on = smooth((L - t0) / 0.18);
      const breaking = kind === 'break' && L > t1;
      const bu = breaking ? (L - t1) / 0.7 : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalCompositeOperation = 'lighter';
      if (!breaking) {
        const a = kind === 'fade' ? on * (1 - smooth((L - t1 + 0.35) / 0.35)) : on;
        ctx.globalAlpha = 0.16 * a; ctx.fillStyle = '#7fb8ff';
        hexPath(ctx, 78, 0.1); ctx.fill();
        ctx.lineJoin = 'miter';
        for (const [r, w, al] of [[78, 4, 0.9], [64, 2, 0.5]]) {
          ctx.globalAlpha = al * a; ctx.strokeStyle = r > 70 ? '#cfe6ff' : '#7fb8ff'; ctx.lineWidth = w;
          hexPath(ctx, r, 0.1 + L * 0.2 * (r > 70 ? 1 : -1)); ctx.stroke();
        }
        // favo de mel
        ctx.globalAlpha = 0.3 * a; ctx.lineWidth = 1; ctx.strokeStyle = '#a9ccff';
        for (let i = 0; i < 6; i++) { const aa = i * TAU / 6 + 0.1; ctx.save(); ctx.translate(Math.cos(aa) * 36, Math.sin(aa) * 36); hexPath(ctx, 20, 0.1); ctx.stroke(); ctx.restore(); }
      } else {
        // abre-se em placas de luz
        for (let i = 0; i < 8; i++) {
          const aa = i * TAU / 8 + 0.4, d = 50 + 160 * bu;
          ctx.save();
          ctx.translate(Math.cos(aa) * d, Math.sin(aa) * d * 0.9);
          ctx.rotate(aa + bu * 3);
          ctx.globalAlpha = 0.85 * (1 - bu);
          ctx.fillStyle = i % 2 ? '#cfe6ff' : '#7fb8ff';
          hexPath(ctx, 22 * (1 - bu * 0.5), 0); ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  /** Feixe psíquico (Forma Ataque) atravessando o céu ao lado de Rayquaza. */
  function beamsOf(L) {
    const m = M();
    const out = [];
    const D0 = sample(TD, L);
    const bx = D0[0], by = D0[1] - D0[2] - 54;
    if (L >= m.CHARGE && L < m.BEAM) out.push({ kind: 'charge', x: bx, y: by, u: (L - m.CHARGE) / (m.BEAM - m.CHARGE) });
    if (L >= m.BEAM && L < m.BEAM_END) out.push({ kind: 'beam', x: bx, y: by, ang: 0.26, len: 1500, u: (L - m.BEAM) / (m.BEAM_END - m.BEAM) });
    if (L >= m.B3 + 0.1 && L < m.B3 + 0.9) out.push({ kind: 'bolt', x: bx, y: by, ang: -0.9, len: 420, u: (L - m.B3 - 0.1) / 0.8 });
    if (L >= m.CONC0 + 1.2 && L < m.FIRE) out.push({ kind: 'charge', x: bx, y: by, u: clamp((L - m.CONC0 - 1.2) / 1.1, 0, 1) });
    if (L >= m.FIRE && L < m.ORB) {
      const R = sample(TR, L);
      const tx = R[0], ty = R[1] - R[2];
      out.push({ kind: 'bolt', x: bx, y: by, ang: Math.atan2(ty - by, tx - bx), len: Math.hypot(tx - bx, ty - by) * smooth((L - m.FIRE) / 0.4), u: (L - m.FIRE) / (m.ORB - m.FIRE), thick: 1.6 });
    }
    if (pick === 1 && L >= m.B_PULSE && L < m.B_PULSE + 0.9) out.push({ kind: 'pulse', x: bx, y: by, u: (L - m.B_PULSE) / 0.9 });
    if (pick === 1 && L >= m.B_TURN && L < m.B_TURN + 0.8) out.push({ kind: 'pulse', x: bx, y: by, u: (L - m.B_TURN) / 0.8, small: true });
    if (pick === 1 && L >= m.BACK && L < m.BACK + 0.9) out.push({ kind: 'pulse', x: bx, y: by, u: (L - m.BACK) / 0.9 });
    return out;
  }
  function drawBeams(ctx, L) {
    for (const b of beamsOf(L)) {
      const x = C.x + b.x, y = C.y + b.y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (b.kind === 'charge') {
        const r = 6 + 26 * b.u;
        for (let i = 0; i < 12; i++) {                                 // energia que converge no cristal
          const a = hash(i, 1, 41) * TAU + L * 5, d = (1 - ((L * 1.8 + hash(i, 2, 41)) % 1)) * 70;
          ctx.globalAlpha = 0.7 * b.u; ctx.fillStyle = i % 2 ? '#ff9bd0' : '#c9a6ff';
          ctx.fillRect(sn(x + Math.cos(a) * d), sn(y + Math.sin(a) * d), 4, 4);
        }
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#b48cff';
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, TAU); ctx.fill();
      } else if (b.kind === 'pulse') {
        const r = (b.small ? 80 : 280) * smooth(b.u);
        ctx.globalAlpha = (1 - b.u) * 0.8; ctx.strokeStyle = '#d8b8ff'; ctx.lineWidth = 6 * (1 - b.u) + 1;
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = (1 - b.u) * 0.4; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r * 0.64, 0, 0, TAU); ctx.stroke();
      } else {
        const th = (b.thick || 1) * (1 - Math.abs(b.u - 0.35) * 0.4);
        const k = b.kind === 'bolt' ? 0.6 : 1;
        ctx.translate(x, y); ctx.rotate(b.ang);
        const widths = [[40, '#5a2ab8', 0.28], [26, '#9a6cff', 0.5], [14, '#d8b8ff', 0.8], [5, '#ffffff', 1]];
        for (const [w, col, al] of widths) {
          ctx.globalAlpha = al * (b.kind === 'bolt' ? (1 - b.u * 0.7) : (1 - Math.max(0, b.u - 0.75) * 4));
          ctx.fillStyle = col;
          const ww = Math.round(w * th * k / PX) * PX;
          ctx.fillRect(0, -ww / 2, b.len, ww);
        }
        // fagulhas e rajadas ao longo do feixe
        for (let i = 0; i < 16; i++) {
          const q = (hash(i, 1, 51) + L * 1.7) % 1;
          ctx.globalAlpha = 0.8 * (1 - q);
          ctx.fillStyle = '#fff';
          ctx.fillRect(sn(q * b.len), sn((hash(i, 2, 51) - 0.5) * 34 * k), 4, 2);
        }
        ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.arc(0, 0, 18 * th * k, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }

  /** Esfera de luz branca, verde e violeta; o clarão final cobre a tela. */
  function drawOrb(ctx, L) {
    const m = M();
    if (L < m.FIRE + 0.15 || L > m.ORB + 0.5) return;
    const O = [0, -34, 98];
    const x = C.x + O[0], y = C.y + O[1] - O[2];
    const u = clamp((L - (m.ORB - 0.3)) / 0.55, 0, 1);
    const r = 6 + 60 * smooth(u) + (L > m.ORB ? 140 * smooth((L - m.ORB) / 0.45) : 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(210,255,215,0.9)');
    g.addColorStop(0.65, 'rgba(160,120,255,0.55)'); g.addColorStop(1, 'rgba(60,200,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    for (let i = 0; i < 18; i++) {
      const a = i * TAU / 18 + L * 6;
      ctx.globalAlpha = 0.5 * u; ctx.fillStyle = i % 2 ? '#7dff8a' : '#b48cff';
      ctx.fillRect(sn(x + Math.cos(a) * r * 1.05), sn(y + Math.sin(a) * r * 1.05), 4, 4);
    }
    ctx.restore();
  }

  /** Onda circular do choque: no ar (anel elíptico) e no piso. */
  function drawWaves(ctx, L) {
    const m = M();
    const ev = [[m.CLASH, 0, -20, 76, 1.0, '#e8f0ff'], [m.IMPACT, -130, 25, 72, 0.5, '#bcd8ff']];
    if (pick === 1) ev.push([m.B_SHOCK, 210, -30, 68, 0.7, '#e0c8ff']);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [t, ex, ey, ez, k, col] of ev) {
      const u = (L - t) / 1.1;
      if (u < 0 || u > 1) continue;
      const r = (40 + 540 * k * smooth(u));
      ctx.globalAlpha = (1 - u) * 0.85; ctx.strokeStyle = col; ctx.lineWidth = 6 * (1 - u) + 2;
      ctx.beginPath(); ctx.ellipse(C.x + ex, C.y + ey - ez, r, r * 0.7, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = (1 - u) * 0.35; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(C.x + ex, C.y + ey - ez, r * 0.82, r * 0.58, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  /** Feixe que leva Deoxys às nuvens (final A). */
  function drawExitBeam(ctx, L) {
    const m = M();
    if (pick !== 0 || L < m.A_EXIT || L > m.A_GONE + 0.8) return;
    const P = sample(TD, L);
    const x = C.x + P[0], y = C.y + P[1];
    const u = smooth((L - m.A_EXIT) / 0.9), fade = 1 - smooth((L - m.A_GONE) / 0.8);
    const H = 20 + 520 * u;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 * fade; ctx.fillStyle = '#7a66ff';
    ctx.fillRect(sn(x - 18), sn(y - H), 36, H);
    ctx.globalAlpha = 0.8 * fade; ctx.fillStyle = '#d8ccff';
    ctx.fillRect(sn(x - 6), sn(y - H), 12, H);
    ctx.globalAlpha = fade; ctx.fillStyle = '#fff';
    ctx.fillRect(sn(x - 2), sn(y - H), 4, H);
    for (let i = 0; i < 16; i++) {
      const q = (L * 2 + hash(i, 1, 7)) % 1;
      ctx.globalAlpha = (1 - q) * fade; ctx.fillStyle = '#e8e0ff';
      ctx.fillRect(sn(x + (hash(i, 2, 7) - 0.5) * 40), sn(y - q * H), 2, 6);
    }
    ctx.restore();
  }

  /* ---- campo de quadrados psíquicos (as linhas do radar viram quadrados que correm) ---- */
  function drawSquares(ctx, L) {
    const m = M();
    const a0 = m.CROSS0 + 0.1, a1 = m.CLASH - 0.2;
    if (L < a0 || L > a1 + 0.8) return;
    const k = smooth((L - a0) / 0.6) * (1 - smooth((L - a1) / 0.8));
    if (k <= 0.01) return;
    ctx.save();
    ctx.translate(C.x, C.y);
    ctx.globalCompositeOperation = 'lighter';
    for (let r = 1; r <= 3; r++) {
      const R = r * 96 * PX, n = 18 + r * 10;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + (L - a0) * (0.5 + r * 0.25) * (r % 2 ? 1 : -1) + hash(i, r, 5) * 0.4;
        const dr = Math.sin(L * 3 + i) * 12 * hash(i, r, 6) * k;
        const x = Math.cos(a) * (R + dr), y = Math.sin(a) * (R + dr);
        if (!G.Camera.sees(C.x + x, C.y + y, 30)) continue;
        const s = 6 + hash(i, r, 7) * 10;
        ctx.globalAlpha = 0.65 * k * (0.5 + 0.5 * Math.sin(L * 4 + i));
        ctx.fillStyle = (i + r) % 3 ? '#b48cff' : '#e8d8ff';
        ctx.fillRect(sn(x - s / 2), sn(y - s / 2), s, s);
        ctx.globalAlpha *= 0.3;
        ctx.fillRect(sn(x - s), sn(y - s), s * 2, s * 2);
      }
    }
    ctx.restore();
  }

  /* ---- radar: ponto que cruza, reaparece, sinais duplos e bipes ---- */
  function blipPos(L) {
    const m = M();
    if (L < m.BLIP0 || L >= m.BLIP2 - 0.1 && L < m.BLIP2) return null;
    if (L < m.BLIP1 + 0.4) {
      const u = smooth((L - m.BLIP0) / (m.BLIP1 - m.BLIP0));
      const q = clamp(u, 0, 1);
      // curva do borda NE em direção ao centro
      const x = lerp(560, 300, q) + 40 * Math.sin(q * 3), y = lerp(-520, -190, q) - 30 * Math.sin(q * 3);
      return { x, y, a: L < m.BLIP1 + 0.2 ? 1 : 0.4 * (1 - (L - m.BLIP1 - 0.2) / 0.2) };
    }
    if (L < m.BLIP2) return null;
    return { x: 150, y: -10, a: 1 };
  }
  function drawRadarFx(ctx, L, c) {
    const m = M();
    if (L >= 99) return;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalCompositeOperation = 'lighter';
    // bipes: anéis que correm do mastro
    [[m.BEEP1, '#8ff3ff'], [m.BEEP2, '#59c8e8'], [m.BEEP3, '#3a8fc8']].forEach(([t, col], i) => {
      const u = (L - t) / 1.1;
      if (u < 0 || u > 1) return;
      ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = col; ctx.lineWidth = 5 - i;
      ctx.beginPath(); ctx.arc(0, 0, 40 + 600 * smooth(u), 0, TAU); ctx.stroke();
    });
    // ponto
    const b = blipPos(L);
    if (b && L < m.RISE1) {
      const blink = L > m.BLIP1 + 0.4 ? (Math.sin(L * 16) > -0.2 ? 1 : 0.2) : 1;
      for (let k = 6; k >= 1; k--) {                          // persistência do radar
        const q = blipPos(L - k * 0.09);
        if (!q || q.x === 150) continue;
        ctx.globalAlpha = 0.5 * (1 - k / 7) * b.a; ctx.fillStyle = '#6fe8f7';
        ctx.fillRect(sn(q.x) - 2, sn(q.y) - 2, 4, 4);
      }
      ctx.globalAlpha = b.a * blink; ctx.fillStyle = '#e9fdff';
      ctx.fillRect(sn(b.x) - 6, sn(b.y) - 6, 12, 12);
      ctx.fillStyle = '#6fe8f7'; ctx.globalAlpha = b.a * blink * 0.5;
      ctx.fillRect(sn(b.x) - 14, sn(b.y) - 14, 28, 28);
      const pu = (L * 1.3) % 1;
      ctx.globalAlpha = (1 - pu) * 0.6 * b.a; ctx.strokeStyle = '#6fe8f7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, 14 + 60 * pu, 0, TAU); ctx.stroke();
    }
    // dois sinais sobrepostos: um vem de muito acima, outro nasce no centro
    if (L >= m.DUAL0 && L < m.DUAL1 + 0.6) {
      const u = (L - m.DUAL0) / (m.DUAL1 - m.DUAL0);
      const f = smooth(u) * (1 - smooth((L - m.DUAL1) / 0.6));
      const yy = lerp(-640, -300, smooth(u));
      ctx.globalAlpha = 0.9 * f; ctx.strokeStyle = '#7dff8a'; ctx.fillStyle = '#7dff8a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-26, yy - 26); ctx.lineTo(26, yy - 26); ctx.lineTo(0, yy + 14); ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.3 * f; ctx.fill();
      ctx.setLineDash([6, 8]); ctx.globalAlpha = 0.4 * f;
      ctx.beginPath(); ctx.moveTo(0, yy + 14); ctx.lineTo(0, -20); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 3; i++) {
        const q = (L * 0.8 + i / 3) % 1;
        ctx.globalAlpha = (1 - q) * 0.55 * f; ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, yy, 10 + 130 * q, 0, TAU); ctx.stroke();
      }
      // o ponto do centro
      ctx.fillStyle = '#b48cff'; ctx.strokeStyle = '#b48cff';
      for (let i = 0; i < 3; i++) {
        const q = (L * 1.1 + i / 3) % 1;
        ctx.globalAlpha = (1 - q) * 0.7 * f; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(150, -10, 8 + 90 * q, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Luzes que as ações acendem nas nuvens + serpente de sombra. */
  function cloudLights(L) {
    const m = M();
    const out = [];
    if (L >= m.DISCH - 0.4 && L < m.DISCH + 1.2) {
      const u = L - (m.DISCH - 0.4);
      const fl = Math.max(0, Math.sin(u * 40)) * Math.exp(-u * 1.5);
      out.push({ x: -950, y: 300, r: 720, col: '60,255,140', a: 0.65 * Math.min(1, 0.4 + fl) * (1 - smooth((L - m.DISCH - 0.4) / 0.8)) });
    }
    if (L >= m.BEAM && L < m.BEAM_END + 0.4) {
      const D = sample(TD, L);
      const k = (1 - smooth((L - m.BEAM_END) / 0.4)) * smooth((L - m.BEAM) / 0.15);
      for (let i = 1; i <= 6; i++) out.push({ x: D[0] + Math.cos(0.26) * i * 260, y: D[1] + Math.sin(0.26) * i * 260 + 120, r: 380, col: '150,100,255', a: 0.42 * k });
    }
    if (L >= m.ORB - 0.3 && L < m.SEP) {
      const k = smooth((L - m.ORB + 0.3) / 0.4) * (1 - smooth((L - m.ORB - 0.8) / 1.2));
      out.push({ x: 0, y: 0, r: 1100, col: '230,255,235', a: 0.75 * k });
    }
    if (pick === 1 && L >= m.B_FALL && L < m.B_FALL + 1.4) {
      out.push({ x: 1000, y: 0, r: 520, col: '70,230,130', a: 0.35 * (1 - (L - m.B_FALL) / 1.4) });
    }
    if (pick === 0 && L >= m.A_EXIT && L < m.A_GONE + 1) out.push({ x: 560, y: -20, r: 600, col: '150,100,255', a: 0.3 });
    return out;
  }
  function shadowHead(L) {
    const t = L - M().SHADOW0, a = 0.19 + t * 0.78;
    return { x: Math.cos(a) * 960, y: Math.sin(a) * 960 };
  }
  function drawSerpentShadow(ctx, L) {
    const m = M();
    if (L < m.SHADOW0 || L > m.DISCH + 0.7) return;
    const a = smooth((L - m.SHADOW0) / 1.0) * (1 - smooth((L - m.DISCH + 0.3) / 1.0));
    if (a <= 0.01) return;
    const t = L - m.SHADOW0;
    const head = 0.19 + t * 0.78, Rs = 960;
    ctx.save();
    ctx.translate(C.x, C.y);
    ctx.fillStyle = '#01030c';
    for (let pass = 0; pass < 3; pass++) {
      const grow = 1 + pass * 0.45;
      for (let i = 0; i < 52; i++) {
        const ang = head - i * 0.04;
        const rr = Rs + 36 * Math.sin(i * 0.45 + L * 2.4) + i * 2.5;
        const w = (i < 5 ? 40 - i * 2 : 34 * (1 - i / 62)) * grow;
        const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
        if (!G.Camera.sees(C.x + x, C.y + y, 80)) continue;
        ctx.globalAlpha = a * (0.11 - pass * 0.025);
        ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.8, ang, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawCloudLights(ctx, L) {
    const ls = cloudLights(L);
    if (!ls.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of ls) {
      if (l.a <= 0.01) continue;
      const x = C.x + l.x, y = C.y + l.y;
      if (!G.Camera.sees(x, y, l.r)) continue;
      const g = ctx.createRadialGradient(x, y, 4, x, y, l.r);
      g.addColorStop(0, `rgba(${l.col},${l.a})`); g.addColorStop(1, `rgba(${l.col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, l.r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ================= API para sky-fx.js ================= */
  function start(center, sk, p) {
    C = { x: center.x, y: center.y };
    pick = p | 0; skin = sk || '';
    setTracks();
    formCv.clear();
    rayAnim = new G.Sprites.Animator(RAY_DEX, 1, false, skin);
    lastForm = 'normal';
  }
  function stop() { C = null; rayAnim = null; formCv.clear(); }
  function prepareSteps() { return []; }

  function drawBelow(ctx, L, c, Vw) {
    if (!C) return;
    drawCloudLights(ctx, L);
    drawSerpentShadow(ctx, L);
    // quem está abaixo do piso aparece só fora da plataforma
    const R = sample(TR, L), vr = rayVis(L);
    if (vr > 0.01 && R[2] < 0) { drawTrail(ctx, L, 'r'); drawRay(ctx, L); }
    drawBeamClouds(ctx, L);
  }
  function drawBeamClouds() { /* luz do feixe já entra por cloudLights */ }

  function drawFloorFx(ctx, L, c, rk) {
    if (!C) return;
    const m = M();
    drawSquares(ctx, L);
    // sombras dos voadores sobre a plataforma
    const R = sample(TR, L), D = sample(TD, L);
    const o = rayVis(L) > 0.01 && R[2] >= 0 ? rayPose(L) : null;
    if (o) drawShadow(ctx, R, o.mode === 'fly' ? Math.atan2(o.vy, o.vx) : 0, o.mode === 'fly' ? 120 : 64, rayVis(L));
    if (deoVis(L) > 0.01) drawShadow(ctx, D, 0, 30, deoVis(L));
    // círculo violeta único do radar (final B) e luz sob Deoxys
    if (pick === 1 && L >= m.B_NORM + 0.1) {
      const k = smooth((L - m.B_NORM - 0.1) / 0.5);
      ctx.save();
      ctx.translate(C.x + D[0], C.y + D[1]);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.18 * k; ctx.fillStyle = '#9a6cff';
      ctx.beginPath(); ctx.arc(0, 0, 150, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.9 * k * (0.7 + 0.3 * Math.sin(L * 5)); ctx.strokeStyle = '#c9a6ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 150, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.5 * k; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 122, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    // onda de choque no piso
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [t, ex, ey, k] of [[m.CLASH, 0, -12, 1], [m.IMPACT, -130, 25, 0.5]]) {
      const u = (L - t) / 1.3;
      if (u < 0 || u > 1) continue;
      const r = 30 + 700 * k * smooth(u);
      ctx.globalAlpha = (1 - u) * 0.6; ctx.strokeStyle = '#cfe0ff'; ctx.lineWidth = 8 * (1 - u) + 2;
      ctx.beginPath(); ctx.arc(C.x + ex, C.y + ey, r, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawables(L, c) {
    if (!C) return [];
    const out = [];
    const b = beamState(L);
    if (b && b.fade > 0.01) out.push({ y: C.y - 10 + 2, draw: ctx => drawBeam(ctx, L) });
    if (deoVis(L) > 0.01) {
      const P = sample(TD, L);
      out.push({ y: C.y + P[1] + 60, draw: ctx => { drawTrail(ctx, L, 'd'); drawDeoxys(ctx, L); drawShield(ctx, L); } });
    }
    if (rayVis(L) > 0.01) {
      const P = sample(TR, L);
      if (P[2] >= 0) out.push({ y: C.y + P[1] + (P[2] > 100 ? 260 : 20), draw: ctx => { drawTrail(ctx, L, 'r'); drawRay(ctx, L); } });
    }
    out.push({ y: C.y + 4000, draw: ctx => { drawHit(ctx, L); drawExitBeam(ctx, L); drawBeams(ctx, L); drawWaves(ctx, L); drawOrb(ctx, L); } });
    return out;
  }

  function drawLightFx(ctx, w, h, L, c) {
    if (!C) return;
    const m = M(), cam = G.Camera;
    const scr = (x, y) => [(C.x + x - cam.left()) * cam.scale, (C.y + y - cam.top()) * cam.scale];
    ctx.save();
    // clarão da descarga verde (Rayquaza ilumina a nuvem por dentro)
    if (L >= m.DISCH - 0.5 && L < m.DISCH + 0.8) {
      const u = L - (m.DISCH - 0.5);
      const f = Math.max(0, Math.sin(u * 38)) * Math.exp(-u * 1.6) + (L >= m.DISCH ? 0.5 * Math.exp(-(L - m.DISCH) * 5) : 0);
      ctx.fillStyle = `rgba(110,255,160,${0.2 * f})`; ctx.fillRect(0, 0, w, h);
    }
    // brilhos aditivos nos personagens
    ctx.globalCompositeOperation = 'lighter';
    if (rayVis(L) > 0.05) {
      const R = sample(TR, L), [sx, sy] = scr(R[0], R[1] - R[2]);
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 260 * cam.scale);
      g.addColorStop(0, `rgba(90,255,150,${0.16 * rayVis(L)})`); g.addColorStop(1, 'rgba(40,200,100,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    if (deoVis(L) > 0.05) {
      const D = sample(TD, L), [sx, sy] = scr(D[0], D[1] - D[2] - 54);
      const f = formAt(L);
      const col = f === 'attack' ? '255,90,110' : f === 'defense' ? '110,170,255' : f === 'speed' ? '120,235,245' : '170,120,255';
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 200 * cam.scale);
      g.addColorStop(0, `rgba(${col},${0.2 * deoVis(L)})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'source-over';
    // o grande clarão: cobre a tela; o som some e volta com a imagem
    if (L >= m.ORB && L < m.SEP + 0.2) {
      const inn = smooth((L - m.ORB) / 0.25);
      const out = 1 - smooth((L - (m.SEP - 0.9)) / 1.1);
      const a = inn * out;
      ctx.fillStyle = `rgba(250,255,250,${a})`; ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.6);
      g.addColorStop(0, `rgba(255,255,255,${a * 0.5})`); g.addColorStop(0.6, `rgba(140,255,170,${a * 0.18})`); g.addColorStop(1, `rgba(170,130,255,${a * 0.3})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    // pulso psíquico violeta (final B)
    if (pick === 1 && L >= m.B_PULSE && L < m.B_PULSE + 0.7) {
      ctx.fillStyle = `rgba(150,100,255,${0.18 * (1 - (L - m.B_PULSE) / 0.7)})`; ctx.fillRect(0, 0, w, h);
    }
    // rugido de Rayquaza: clarão verde-claro curto
    if (pick === 0 && ((L >= m.A_ROAR && L < m.A_ROAR + 0.35) || (L >= m.BACK && L < m.BACK + 0.35))) {
      const q = L >= m.BACK ? (L - m.BACK) / 0.35 : (L - m.A_ROAR) / 0.35;
      ctx.fillStyle = `rgba(210,255,200,${0.2 * (1 - q)})`; ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  /* ================= tick: sons e partículas ================= */
  const fired = {};
  function tick(prev, L, dt, c, p) {
    if (!C) return;
    const m = M(), A = G.Audio, FX = G.FX;
    const at = x => prev < x && L >= x;
    if (prev === 0 && L < 0.2) for (const k in fired) delete fired[k];
    // formas
    const f = formAt(L);
    if (f !== lastForm && L - lastFormT > 0.05) {
      lastForm = f; lastFormT = L;
      A.sfx('formShift', { f });
      const D = sample(TD, L);
      const col = FORM_COL[f][1];
      for (let i = 0; i < 6; i++) FX.px(C.x + D[0] + G.U.rand(-26, 26), C.y + D[1] - D[2] - 54 + G.U.rand(-30, 30), i % 2 ? col : FORM_COL[f][0], { vx: G.U.rand(-80, 80), vy: G.U.rand(-90, 20), grav: 80, drag: 0.96, life: 0.5, size: 2 });
    } else if (L < 1) { lastForm = 'normal'; lastFormT = -9; }
    if (at(m.RISE1)) A.sfx('foldAngle');
    if (at(m.APPEAR)) { A.sfx('deoxysBloom'); G.Camera.kick(0.25); FX.ring(C.x + 150, C.y - 10, 10, 220, '#b48cff', 0.6, 4); }
    if (at(m.PULSE1)) { A.sfx('crystalPulse'); const D = sample(TD, L); FX.ring(C.x + D[0], C.y + D[1] - D[2] - 54, 8, 260, '#d8c8ff', 0.7, 5); }
    if (at(m.HOP)) { A.sfx('hopStep'); }
    if (at(m.DARK)) A.sfx('skyDark');
    if (at(m.WIND)) A.sfx('windRise');
    if (at(m.DISCH)) { A.sfx('rayDischarge'); G.Camera.kick(0.45); G.Game.flash('#bfffd0', 0.22); }
    if (at(m.PASS0 + 1.1)) A.sfx('rayPass', { k: 1 });
    if (at(m.PASS0 + 2.2)) A.sfx('rayPass', { k: 0.8 });
    if (at(m.FACE + 0.3)) A.sfx('rayHover');
    if (at(m.PULSE2)) { A.sfx('crystalPulse'); const D = sample(TD, L); FX.ring(C.x + D[0], C.y + D[1] - D[2] - 54, 8, 300, '#d8c8ff', 0.7, 5); }
    if (at(m.DIVE)) A.sfx('rayDive');
    if (at(m.DODGE)) { A.sfx('deoxysDash'); G.Camera.kick(0.3); }
    if (at(m.CROSS0 + 0.35)) { A.sfx('rayPass', { k: 1.2 }); G.Camera.kick(0.35); }
    if (at(m.CROSS0 + 1.0)) A.sfx('radarWarp');
    if (at(m.LUNGE)) A.sfx('rayDive');
    if (at(m.SHIELD - 0.12)) A.sfx('shieldUp');
    if (at(m.IMPACT)) { A.sfx('shieldBreak'); G.Camera.kick(0.7); const D = sample(TD, L); FX.ring(C.x + D[0], C.y + D[1] - D[2] - 40, 14, 460, '#cfe6ff', 0.8, 6); }
    if (at(m.CHARGE)) A.sfx('psyCharge');
    if (at(m.BEAM)) { A.sfx('psyBeam'); G.Camera.kick(0.55); }
    if (at(m.B1)) A.sfx('rayPass', { k: 0.9 });
    if (at(m.B2)) A.sfx('shieldUp');
    if (at(m.B3)) { A.sfx('psyBolt'); }
    if (at(m.CLASH)) { A.sfx('skyShock'); G.Camera.kick(1.0); G.Game.flash('#e8f0ff', 0.3); }
    if (at(m.RISE_R)) A.sfx('rayRise');
    if (at(m.CONC0)) A.sfx('formStorm');
    if (at(m.RETURN)) A.sfx('rayDive');
    if (at(m.FIRE)) A.sfx('psyBeam');
    if (at(m.ORB - 0.05)) { A.sfx('orbMeet'); G.Camera.kick(1.1); }
    if (at(m.SEP)) A.sfx('hushBack');
    // golpe decisivo: impacto, fagulhas e fumaça seguindo quem foge
    if (at(hitT())) {
      A.sfx('heavyHit'); G.Camera.kick(1.1); G.Game.flash('#ffffff', 0.4);
      const V = p === 0 ? sample(TD, L) : sample(TR, L), vx = C.x + V[0], vy = C.y + V[1] - V[2] - 40;
      for (let i = 0; i < 4; i++) FX.ring(vx, vy, 10 + i * 8, 300 + i * 120, i % 2 ? '#ffffff' : (p === 0 ? '#7dff8a' : '#b48cff'), 0.7, 6 - i);
      FX.burst(vx, vy, '#ffffff', 40, 420);
      FX.burst(vx, vy, p === 0 ? '#ff6a5e' : '#b48cff', 30, 320);
    }
    if (hurtK(L) > 0.05) {
      const V = p === 0 ? sample(TD, L) : sample(TR, L);
      if (Math.random() < dt * 40) FX.px(C.x + V[0] + G.U.rand(-30, 30), C.y + V[1] - V[2] - G.U.rand(10, 80), Math.random() < 0.5 ? '#ffb08a' : '#555', { vx: G.U.rand(-60, 60), vy: G.U.rand(-90, -20), grav: -20, drag: 0.97, life: G.U.rand(0.5, 1.1), size: Math.random() < 0.4 ? 3 : 2 });
    }
    if (p === 0) {
      if (at(m.A_CIRC)) A.sfx('rayPass', { k: 1.1 });
      if (at(m.A_PUSH)) A.sfx('gustDown');
      if (at(m.A_ROAR)) { A.sfx('rayRoar', { k: 1 }); G.Camera.kick(0.8); for (let i = 0; i < 3; i++) FX.ring(C.x + 95, C.y + 20 - 82, 12 + i * 10, 360 + i * 120, i % 2 ? '#dfffe0' : '#7dff8a', 0.8, 5); }
      if (at(m.A_EXIT)) A.sfx('violetExit');
      if (at(m.A_DESC)) A.sfx('rayHover');
      if (at(m.BACK)) { A.sfx('rayRoar', { k: 1.25 }); G.Camera.kick(1.0); G.Game.flash('#dfffe0', 0.35); for (let i = 0; i < 4; i++) FX.ring(C.x, C.y - 80, 14 + i * 10, 520 + i * 140, i % 2 ? '#dfffe0' : '#7dff8a', 0.9, 7 - i); }
    } else {
      if (at(m.B_PULSE)) { A.sfx('psyPulse'); G.Camera.kick(0.5); }
      if (at(m.B_SLIDE)) A.sfx('raySlide');
      if (at(m.B_LAST)) A.sfx('rayDive');
      if (at(m.B_BLOCK - 0.05)) A.sfx('shieldUp');
      if (at(m.B_SHOCK)) { A.sfx('skyShock'); G.Camera.kick(0.9); }
      if (at(m.B_FALL)) A.sfx('rayFall');
      if (at(m.B_NORM)) A.sfx('formShift', { f: 'normal' });
      if (at(m.B_TURN)) A.sfx('crystalPulse');
      if (at(m.BACK)) { A.sfx('psyPulse'); G.Camera.kick(0.9); G.Game.flash('#e8dcff', 0.35); const D = sample(TD, L); for (let i = 0; i < 3; i++) FX.ring(C.x + D[0], C.y + D[1] - D[2] - 40, 12 + i * 10, 440 + i * 120, i % 2 ? '#f2e8ff' : '#b48cff', 0.9, 6 - i); }
    }
    // partículas: faíscas na antena e fragmentos do vento
    if (L >= m.CROSS0 && L < m.SEP && Math.random() < dt * 8) FX.px(C.x + G.U.rand(-40, 40), C.y - 60 + G.U.rand(-20, 20), '#cfe0ff', { vx: G.U.rand(-60, 60), vy: G.U.rand(-60, 0), life: 0.4, size: 2 });
  }

  /** Ponto que a câmera acompanha durante o confronto (px relativos ao centro). */
  function focus(L) {
    const vr = rayVis(L), vd = deoVis(L);
    const D = sample(TD, L), R = sample(TR, L);
    let x, y, sep;
    const dp = [D[0], D[1] - D[2]];
    const rp = [R[0], R[1] - Math.min(R[2], 200) * 0.9];
    if (vr > 0.5 && L < M().FACE - 0.3) { x = rp[0]; y = rp[1]; return { x, y, zoom: 1.0 }; }
    if (vr > 0.5 && vd > 0.5) {
      x = (dp[0] + rp[0]) / 2; y = (dp[1] + rp[1]) / 2; sep = Math.hypot(dp[0] - rp[0], dp[1] - rp[1]);
    } else if (vd > 0.5) { x = dp[0]; y = dp[1]; sep = 0; } else { x = rp[0]; y = rp[1]; sep = 0; }
    return { x, y, zoom: clamp(1.18 - (sep + 80) / 1100, 0.58, 0.95) };
  }

  return { start, stop, prepareSteps, tick, drawBelow, drawFloorFx, drawRadarFx, drawables, drawLightFx, focus, shadowHead, sample: (who, L) => sample(who === 'r' ? TR : TD, L), formAt };
})();
