/* ============ vfx-water.js — desenhos próprios dos ataques de Água ============
 * Estende G.VFX e G.FX (carregar DEPOIS de vfx.js e fx.js). Tudo em pixel art:
 * blocos de G.Sprites.PX, paleta do tipo (contorno, escuro, médio, claro, brilho).
 *
 *   BEAM_DRAW.hydro      Hidrobomba: jato grosso com fluxo, espuma, ondas e borrifo
 *   BEAM_DRAW.bubblejet  Rayo Burbuja: cone de pequenas bolhas (como o Lanzallamas)
 *   drawWhirlpool        Torbellino: funil em espiral no chão
 *   drawRain             Chuva (Danza Lluvia): gotas com camadas, vento e respingos
 *   FX.waterBlade        Hidrocorte: a lâmina de água se forma, corta e se desfaz
 *   FX.bubblePop         Burbuja Saltarina: a bolha estoura (película, estilhaços, gotas)
 *   FX.rainShower        chuva ao redor de quem lança Danza Lluvia
 */
(() => {
  const PX = G.Sprites.PX;
  const H = (a, b, c) => G.U.hash(a, b, c);
  const snap = v => Math.round(v / PX) * PX;
  const stepA = k => k > 0.66 ? 1 : k > 0.33 ? 0.66 : 0.33;
  const lowFx = () => G.Settings && G.Settings.fx === 0;
  const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const sees = (x, y, m) => !G.Camera || !G.Camera.sees || G.Camera.sees(x, y, m);

  // ---------------- bolha em pixels ----------------
  // s = tamanho em pixels de arte (1 = ponto, 2 = 4x4, 3 = 6x6, 4 = 8x8...). Película clara e centro vazio.
  function pixBubble(ctx, cx, cy, s, P, a) {
    const A = ctx.globalAlpha;
    if (s <= 1) {
      const x = snap(cx), y = snap(cy);                          // bolinha de 2x2: brilho em cima, sombra embaixo
      ctx.globalAlpha = A * a;
      ctx.fillStyle = P[3]; ctx.fillRect(x, y, PX * 2, PX * 2);
      ctx.fillStyle = P[2]; ctx.fillRect(x + PX, y + PX, PX, PX);
      ctx.fillStyle = P[4]; ctx.fillRect(x, y, PX, PX);
      ctx.globalAlpha = A;
      return;
    }
    const n = s * 2;
    const c = (n - 1) / 2, r = n / 2 - 0.2;
    const x0 = snap(cx - n * PX / 2), y0 = snap(cy - n * PX / 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const d = Math.hypot(i - c, j - c);
      if (d > r + 0.35) continue;
      if (d > r - 0.95) {
        const dark = i + j > n * 1.3;
        ctx.globalAlpha = A * a;
        ctx.fillStyle = dark ? P[2] : P[3];
      } else {
        ctx.globalAlpha = A * a * 0.3;                           // interior quase transparente
        ctx.fillStyle = P[2];
      }
      ctx.fillRect(x0 + i * PX, y0 + j * PX, PX, PX);
    }
    ctx.globalAlpha = A * a;                                     // reflexo da janela
    ctx.fillStyle = P[4];
    ctx.fillRect(x0 + PX, y0 + PX, PX, PX);
    if (s >= 3) ctx.fillRect(x0 + PX * 2, y0 + PX, PX, PX);
    ctx.globalAlpha = A;
  }

  // =====================================================================
  //  HIDROBOMBA
  // =====================================================================
  // Jato de água: boca estreita que abre num corpo grosso, linhas de fluxo correndo em faixas,
  // luz em cima e sombra embaixo, cristas de onda viajando, espuma e borrifo na ponta.
  function hydroBeam(ctx, b, P, now, k) {
    const seed = b.seed | 0;
    const stride = lowFx() ? PX * 2 : PX;
    const grow = Math.min(1, b.t / 0.06);                         // o jato sai em disparo
    const L = Math.max(PX * 4, b.len * (1 - Math.pow(1 - grow, 3)));
    const halfMax = Math.max(PX * 3, Math.min(40, snap(b.width * 0.5)));
    // opaco quase toda a vida (a água não some aos poucos): só os últimos 25% desvanecem em degraus
    const life01 = Math.min(1, b.t / b.life);
    ctx.globalAlpha = b.team ? G.Settings.skillAlpha(life01 > 0.82 ? 0.5 : life01 > 0.7 ? 0.8 : 1) : (life01 > 0.88 ? 0.4 : life01 > 0.75 ? 0.7 : 1);
    const A = ctx.globalAlpha;
    const tipLen = Math.max(PX * 8, L * 0.2);
    const flow = now * PX;

    // brilho da boca
    if (!lowFx()) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, halfMax * 1.5);
      g.addColorStop(0, 'rgba(234,247,255,0.55)');
      g.addColorStop(0.5, 'rgba(61,139,255,0.2)');
      g.addColorStop(1, 'rgba(15,47,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, halfMax * 1.5, 0, 6.2832); ctx.fill();
      ctx.restore();
    }

    for (let x = 0; x <= L; x += stride) {
      const t = x / L;
      const mouth = smooth(x / (PX * 9));
      const tipU = x > L - tipLen ? (x - (L - tipLen)) / tipLen : 0;
      const half = halfMax * (0.38 + 0.62 * mouth) * (1 + 0.07 * Math.sin(x * 0.08 - now * 17)) * (1 + tipU * 0.38);
      const cy = Math.sin(x * 0.05 - now * 9) * PX * 1.4 * t + Math.sin(x * 0.021 + now * 4.4 + seed) * PX * t * 1.2;
      const yLim = half * 1.28 + PX * 2;
      for (let y = -yLim; y <= yLim; y += stride) {
        const d = y - cy;
        const ly = d / half;                                      // -1 topo, +1 base
        const n = Math.abs(ly);
        const gx = Math.floor((x - flow * 22) / PX), gy = Math.floor(y / PX);
        const noise = H(gx, gy, seed + 3) - 0.5;
        const edge = n + noise * (0.16 + tipU * 0.7);
        if (edge > 1.0) {
          if (edge < 1.2 && H(gx + 7, gy, seed + (now * 18 | 0)) < 0.18 + tipU * 0.25) {   // respingo solto
            ctx.fillStyle = noise > 0.1 ? P[4] : P[3];
            ctx.fillRect(snap(x), snap(y), PX, PX);
          }
          continue;
        }
        if (tipU > 0.55 && n > 0.45 && H(gx, gy, seed + 9 + (now * 14 | 0)) < (tipU - 0.5) * 1.1) continue;   // ponta desfiada

        // faixas de fluxo: cada faixa corre numa velocidade
        const lane = Math.floor((ly + 1) * 3.5);
        const sp = 24 + lane * 9 + (lane % 2) * 7;
        const seg = Math.floor((x - now * sp * PX) / (PX * 5));
        const streak = H(seg, lane, seed + 11) > 0.6;

        let col;
        if (n > 0.9) col = H(gx, gy, seed + 5) < 0.45 ? P[0] : P[1];        // borda escura intermitente
        else if (n < 0.2 && H(gx + 3, gy, seed + (now * 22 | 0)) > 0.22) col = P[4];   // miolo branco quebrado
        else if (n < 0.46) col = streak ? P[4] : P[3];
        else if (n < 0.74) col = streak ? P[3] : P[2];
        else col = P[1];
        // luz vinda de cima: topo mais claro, base mais escura
        if (ly < -0.5 && col === P[2]) col = P[3];
        else if (ly > 0.5 && col === P[3]) col = P[2];
        else if (ly > 0.62 && col === P[2]) col = P[1];
        // espuma nas bordas e na ponta
        if (n > 0.55 && H(gx + 1, gy + 4, seed + (now * 12 | 0)) < 0.07 + tipU * 0.24) col = P[4];
        ctx.fillStyle = col;
        ctx.fillRect(snap(x), snap(y), stride, stride);
      }
    }

    // cristas de onda correndo pelo jato
    const gap = Math.max(46, L / 5);
    for (let c = 0; c < 6; c++) {
      const x = (now * 330 + c * gap) % (L + gap) - gap * 0.2;
      if (x < PX * 8 || x > L - PX * 2) continue;
      const half = halfMax * (0.85 + 0.15 * smooth(x / (PX * 9)));
      const cy = Math.sin(x * 0.05 - now * 9) * PX * 1.4 * (x / L);
      for (let y = -half * 0.86; y <= half * 0.86; y += PX) {
        const u = y / half;
        const bx = x - u * u * PX * 5;                            // crista curva, ponta para a frente
        ctx.fillStyle = P[4];
        ctx.fillRect(snap(bx), snap(y + cy), PX, PX);
        ctx.fillStyle = P[3];
        ctx.fillRect(snap(bx - PX), snap(y + cy), PX, PX);
      }
    }

    // borrifo lateral
    const nDrop = lowFx() ? 8 : 22;
    for (let i = 0; i < nDrop; i++) {
      const u = (H(i, seed, 21) + now * (0.9 + H(i, seed, 22) * 0.9)) % 1;
      const x = L * (0.12 + u * 0.92);
      const side = H(i, seed, 23) < 0.5 ? -1 : 1;
      const half = halfMax * (1 + (x > L - tipLen ? 0.3 : 0));
      const y = side * (half * (0.85 + u * 0.9)) - (1 - u) * PX * 3 + u * u * PX * 4 * side;
      ctx.globalAlpha = A * stepA(1 - u * 0.8);
      ctx.fillStyle = u < 0.5 ? P[4] : P[3];
      ctx.fillRect(snap(x), snap(y), PX, PX);
      if (i % 3 === 0) ctx.fillRect(snap(x) - PX, snap(y), PX, PX);
    }
    ctx.globalAlpha = A;

    // neblina na ponta onde o jato bate
    const nMist = lowFx() ? 6 : 16;
    for (let i = 0; i < nMist; i++) {
      const a = H(i, seed, 31 + (now * 16 | 0)) * 6.2832;
      const r = halfMax * (0.35 + H(i, seed, 32 + (now * 16 | 0)) * 1.1);
      const x = L + Math.cos(a) * r * 0.9, y = Math.sin(a) * r;
      ctx.globalAlpha = A * (H(i, seed, 33) < 0.5 ? 0.9 : 0.55);
      ctx.fillStyle = H(i, seed, 34) < 0.45 ? P[4] : P[3];
      ctx.fillRect(snap(x), snap(y), PX * (i % 4 === 0 ? 2 : 1), PX * (i % 4 === 0 ? 2 : 1));
    }
    ctx.globalAlpha = A;
  }

  // =====================================================================
  //  RAYO BURBUJA — cone de bolhas
  // =====================================================================
  function bubbleCone(ctx, b, P, now) {
    const pad = b.startPad || 0;
    const len = b.len;
    if (len <= pad) return;
    const thick = Math.max(0.35, (b.width || 24) / 24);
    const halfMax = Math.min(96, Math.max(PX * 5, 44 * Math.sqrt(thick)));
    const span = len - pad;
    const seed = b.seed | 0;
    const A = ctx.globalAlpha;
    const coneHalf = u => halfMax * (0.1 + 0.9 * Math.pow(Math.min(1, Math.max(0, u)), 0.82));

    // névoa de água: cunha translúcida (mais densa no eixo) com fios de espuma correndo para fora
    if (!lowFx()) {
      const st = PX * 2;
      for (let x = pad; x <= len; x += st) {
        const u = (x - pad) / span;
        const half = coneHalf(u);
        for (let y = -half; y <= half; y += st) {
          const e = Math.abs(y) / half;
          const gx = Math.floor((x - now * 70 * PX) / st), gy = Math.floor(y / st);
          const h = H(gx, gy, seed + 3);
          const streak = H(Math.floor((x - now * 90 * PX) / (st * 3)), Math.floor(y / st), seed + 8) > 0.82;
          if (e > 0.94) { if (h < 0.5) { ctx.globalAlpha = A * 0.55; ctx.fillStyle = P[3]; ctx.fillRect(snap(x), snap(y), st, st); } continue; }   // contorno do cone
          ctx.globalAlpha = A * (streak ? 0.34 : 0.15 + (1 - e) * 0.1) * (1 - u * 0.3);
          ctx.fillStyle = streak ? P[4] : P[2];
          ctx.fillRect(snap(x), snap(y), st, st);
        }
      }
      ctx.globalAlpha = A;
    }

    // bolhas: várias vezes mais numerosas que no sprite único, pequenas perto da boca e maiores longe
    const N = lowFx() ? 40 : 95;
    for (let i = 0; i < N; i++) {
      const sp = 0.5 + H(i, seed, 1) * 0.55;
      const u = (H(i, seed, 2) + now * sp) % 1;
      const lane = (H(i, seed, 3) < 0.5 ? -1 : 1) * Math.pow(H(i, seed, 9), 0.7);
      const x = pad + u * span;
      const half = coneHalf(u);
      const y = lane * half * 0.94 + Math.sin(u * 11 + i * 1.7 + now * 3) * PX * (1 + u * 1.5) - u * u * PX * 3;
      const roll = H(i, seed, 4);
      const s = u < 0.3 ? 1 : u < 0.6 ? (roll > 0.6 ? 2 : 1) : (roll > 0.72 ? 3 : roll > 0.3 ? 2 : 1);
      const fade = u < 0.07 ? u / 0.07 : u > 0.82 ? Math.max(0, (1 - u) / 0.18) : 1;
      if (fade <= 0.05) continue;
      if (u > 0.93) {                                              // estoura no fim: quatro faíscas de água
        const k = (u - 0.93) / 0.07;
        ctx.globalAlpha = A * stepA(1 - k);
        ctx.fillStyle = P[4];
        const r = PX * (2 + k * 4);
        ctx.fillRect(snap(x + r), snap(y), PX, PX); ctx.fillRect(snap(x - r), snap(y), PX, PX);
        ctx.fillRect(snap(x), snap(y + r), PX, PX); ctx.fillRect(snap(x), snap(y - r), PX, PX);
        ctx.globalAlpha = A;
        continue;
      }
      pixBubble(ctx, x, y, s, P, stepA(fade));
    }
    ctx.globalAlpha = A;

    // bolhas grandes saindo da boca
    for (let j = 0; j < 3; j++) {
      const u = (now * 2.4 + j * 0.34) % 1;
      pixBubble(ctx, pad + u * span * 0.28, (j - 1) * halfMax * 0.12 * (0.4 + u), 2 + (j % 2), P, stepA(1 - u * 0.7));
    }
  }

  // =====================================================================
  //  TORBELLINO — redemoinho no chão
  // =====================================================================
  const RY = 0.62;                                                // achatamento do chão
  function drawWhirlpool(ctx, cx, cy, R, now, alpha, age, pal) {
    if (alpha <= 0.02) return;
    const P = G.VFX.colors(pal || 'water');
    const grow = smooth(age / 0.3);
    const Rr = R * (0.25 + 0.75 * grow);
    const stride = (lowFx() || Rr > 120) ? PX * 2 : PX;
    const ry = Rr * RY;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let y = -ry; y <= ry; y += stride) {
      for (let x = -Rr; x <= Rr; x += stride) {
        const nx = x / Rr, ny = y / ry;
        const r = Math.sqrt(nx * nx + ny * ny);
        if (r > 1) continue;
        const gx = Math.floor(x / PX), gy = Math.floor(y / PX);
        const th = Math.atan2(ny, nx);
        // três braços em espiral; a fase anda com o tempo e as bandas correm para dentro
        const arms = Math.sin(3 * th + 6.8 * r - now * 5.2);
        const rings = Math.sin(r * 21 + now * 8.4);
        const v = arms * 0.72 + rings * 0.2 + (H(gx, gy, 5) - 0.5) * 0.32;
        let h = v * 0.5 + 0.5 + (r - 0.45) * 0.22;
        let col;
        if (r < 0.1) col = H(gx, gy, 2) < 0.5 ? '#02101e' : P[0];                 // olho do funil
        else if (r < 0.17) col = H(gx, gy, 3) < 0.6 ? P[0] : P[1];
        else {
          if (r < 0.5 && h < 0.5) h -= (0.5 - r) * 0.5;                           // parede interna mais funda
          col = h > 0.9 ? P[4] : h > 0.7 ? P[3] : h > 0.45 ? P[2] : h > 0.25 ? P[1] : P[0];
        }
        // borda: espuma e dissolve
        if (r > 0.82) {
          const u = (r - 0.82) / 0.18;
          if (H(gx, gy, 11) < u * 0.95) {
            if (r > 0.94 && r < 0.99 && H(gx, gy, 12) < 0.4) { ctx.fillStyle = P[0]; ctx.fillRect(snap(cx + x), snap(cy + y), stride, stride); }
            continue;
          }
          if (r > 0.86 && H(gx + 4, gy, 13 + (now * 4 | 0)) < 0.34) col = P[4];
        }
        ctx.fillStyle = col;
        ctx.fillRect(snap(cx + x), snap(cy + y), stride, stride);
      }
    }
    // borda frontal (dá espessura ao funil)
    ctx.fillStyle = P[0];
    for (let x = -Rr * 0.88; x <= Rr * 0.88; x += stride) {
      const yy = ry * Math.sqrt(Math.max(0, 1 - (x / Rr) * (x / Rr)));
      if (H(Math.floor(x / PX), 77, 1) < 0.7) ctx.fillRect(snap(cx + x), snap(cy + yy) + PX, stride, PX);
    }
    // espirais claras de espuma girando por cima
    const nFoam = lowFx() ? 14 : 34;
    for (let i = 0; i < nFoam; i++) {
      const arm = i % 3;
      const u = (H(i, 1, 41) + now * (0.12 + H(i, 2, 41) * 0.1)) % 1;      // 0 = fora, 1 = centro
      const r = 0.95 - u * 0.78;
      const th = arm * 2.0944 - r * 6.8 / 3 + now * 5.2 / 3 + (H(i, 3, 41) - 0.5) * 0.35;
      const px_ = cx + Math.cos(th) * r * Rr, py_ = cy + Math.sin(th) * r * ry;
      ctx.globalAlpha = alpha * stepA(1 - Math.abs(u - 0.45) * 1.6);
      ctx.fillStyle = P[4];
      ctx.fillRect(snap(px_), snap(py_), PX, PX);
      if (i % 2 === 0) ctx.fillRect(snap(px_) + PX, snap(py_), PX, PX);
    }
    ctx.restore();
  }

  // =====================================================================
  //  CHUVA
  // =====================================================================
  // Cada gota tem camada (longe/perto), velocidade, inclinação, período e posição próprios: a cada queda sorteia
  // outro x e outro ponto de pouso, e o vento dá rajadas lentas. Não repete um padrão regular.
  function drawRain(ctx, x0, x1, landY0, landY1, fall, now, alpha, o) {
    o = o || {};
    const P = G.VFX.colors(o.pal || 'water');
    const n = o.count || 90;
    const seed = (o.seed | 0) + 17;
    const w = x1 - x0;
    const gust = Math.sin(now * 0.61 + seed) * 0.5 + Math.sin(now * 1.7 + seed * 2.1) * 0.25;   // -0.75..0.75
    const A = ctx.globalAlpha;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const layer = H(i, seed, 1);                                // 0 longe, 1 perto
      const near = layer > 0.72, far = layer < 0.3;
      const speed = (far ? 230 : near ? 520 : 360) * (0.85 + H(i, seed, 2) * 0.3);
      const slant = 0.16 + (H(i, seed, 3) - 0.5) * 0.16 + gust * 0.14 * (0.4 + layer);
      const len = (far ? 3 : near ? 11 : 6) + Math.floor(H(i, seed, 4) * (near ? 6 : 3));
      const fallT = fall / speed;
      const gap = 0.05 + H(i, seed, 5) * 0.9;
      const period = fallT + 0.24 + gap;
      const tt = now + H(i, seed, 6) * period * 8;
      const cyc = Math.floor(tt / period);
      const ph = tt - cyc * period;
      const bx = x0 + H(i, seed + cyc * 13, 7) * w;
      const landY = landY0 + (landY1 - landY0) * Math.pow(H(i, seed + cyc * 7, 8), far ? 0.6 : 1.1);
      const aBase = far ? 0.45 : near ? 0.95 : 0.7;
      if (ph < fallT) {
        const f = ph / fallT;
        const hy = landY - fall + fall * f;
        const hx = bx - slant * (fall - fall * f);                // chega a bx no pouso
        const wid = near ? 2 : 1;
        for (let s = 0; s < len; s++) {                           // cabeça brilhante, cauda mais fraca
          const ty = hy - s * PX, tx = hx + slant * s * PX;
          ctx.globalAlpha = A * aBase * (s < 2 ? 1 : 1 - s / (len + 2) * 0.75);
          ctx.fillStyle = s === 0 ? P[4] : s < len * 0.45 ? P[3] : P[2];
          ctx.fillRect(snap(tx), snap(ty), PX * wid, PX);
        }
      } else if (ph < fallT + 0.24) {
        const u = (ph - fallT) / 0.24;                            // respingo: coroa de gotas + anel
        const gx = bx, gy = landY;
        ctx.globalAlpha = A * aBase * stepA(1 - u);
        ctx.fillStyle = P[4];
        const nd = near ? 4 : 2;
        for (let d = 0; d < nd; d++) {
          const dir = (d / (nd - 1 || 1) - 0.5) * 2 + (H(i, d, cyc) - 0.5) * 0.4;
          const t = u * 0.24;
          ctx.fillRect(snap(gx + dir * 26 * t * 4), snap(gy - 46 * t + 180 * t * t), PX, PX);
        }
        const rr = PX * (1 + u * (near ? 6 : 4));
        ctx.fillStyle = P[3];
        ctx.globalAlpha = A * aBase * 0.7 * stepA(1 - u);
        for (let a = 0; a < 6; a++) {
          const aa = a * 1.0472 + 0.3;
          ctx.fillRect(snap(gx + Math.cos(aa) * rr), snap(gy + Math.sin(aa) * rr * 0.45), PX, PX);
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = A;
  }

  // =====================================================================
  //  EFEITOS (listas próprias, ligadas a G.FX)
  // =====================================================================
  let blades = [], pops = [], showers = [];
  const team = () => !!(G.FX.teamFxActive && G.FX.teamFxActive());
  const fa = (base, t) => t ? G.Settings.skillAlpha(base) : base;

  // ---- Hidrocorte: lâmina de água ----
  function waterBlade(x, y, angle, R, arc, pal) {
    if (blades.length >= 10) blades.shift();
    blades.push({ x, y, angle, R, arc: Math.min(arc, 2.2), pal: pal || 'water', t: 0, life: 0.44, team: team(), seed: (Math.random() * 999) | 0, shed: 0 });
  }

  // Meia-lua: o gume (fora) é branco, o corpo azul claro com listras de fluxo, a base escura. Pontas finas.
  function bladeShape(ctx, P, x, y, ac, rb, span, T, now, seed, alpha, soft) {
    const A = ctx.globalAlpha;
    const n = Math.max(10, Math.ceil(rb * span / (PX * 0.8)));
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * 2 - 1;
      const a = ac + s * span / 2;
      const body = Math.pow(Math.max(0, 1 - s * s), 0.75);
      const th = T * body;
      if (th < 0.4) continue;
      const rIn = rb - th * 0.42, rOut = rb + th * 0.62;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let r = rIn; r <= rOut; r += PX * 0.55) {
        const q = (r - rIn) / (rOut - rIn);                      // 0 base, 1 gume
        const flowK = Math.floor((s * 16 - now * 22) * 1);
        const lane = Math.floor(q * 4);
        const streak = H(flowK, lane, seed) > 0.68;
        let col;
        if (q > 0.86) col = P[4];
        else if (q > 0.62) col = streak ? P[4] : P[3];
        else if (q > 0.3) col = streak ? P[3] : P[2];
        else col = P[1];
        if (Math.abs(s) > 0.8 && q < 0.7) col = P[3];            // pontas mais claras
        if (soft && H(Math.floor(r / PX), i, seed + 4) < soft) continue;
        ctx.globalAlpha = A * alpha * (q < 0.3 ? 0.9 : 1);
        ctx.fillStyle = col;
        ctx.fillRect(snap(x + ca * r), snap(y + sa * r), PX, PX);
      }
    }
    ctx.globalAlpha = A;
  }

  function drawBlade(ctx, o) {
    if (o.team && G.Settings.skillAlpha() <= 0) return;
    const P = G.VFX.colors(o.pal);
    const u = o.t / o.life;
    const now = performance.now() / 1000;
    const half = o.arc / 2;
    const span = Math.min(1.9, o.arc * 0.95);
    const rb = o.R * 0.8;
    const T = Math.max(PX * 5, Math.min(o.R * 0.3, 24));
    ctx.save();
    ctx.globalAlpha = fa(1, o.team);
    const A = ctx.globalAlpha;
    const FORM = 0.3, SLASH = 0.72;
    if (u < FORM) {
      // a água se junta: gotas chegam de fora e a lâmina cresce do centro para as pontas
      const f = u / FORM;
      const ac = o.angle - half * 0.9;
      const gr = smooth(f);
      const cxs = o.x + Math.cos(o.angle) * rb * 0.2, cys = o.y + Math.sin(o.angle) * rb * 0.2;
      bladeShape(ctx, P, o.x, o.y, ac, rb * (0.78 + 0.22 * gr), span * (0.15 + 0.85 * gr), T * (0.35 + 0.65 * gr), now, o.seed, 0.55 + 0.45 * f, 0.18 * (1 - f));
      const nd = lowFx() ? 7 : 16;
      for (let i = 0; i < nd; i++) {
        const a = ac + (H(i, o.seed, 51) - 0.5) * span * 1.8;
        const r0 = rb * (1.35 + H(i, o.seed, 52) * 0.5), r1 = rb * (0.95 + H(i, o.seed, 53) * 0.12);
        const r = r0 + (r1 - r0) * smooth(Math.min(1, f * 1.15));
        ctx.globalAlpha = A * stepA(1 - Math.max(0, f - 0.7) * 3);
        ctx.fillStyle = i % 3 === 0 ? P[4] : P[3];
        ctx.fillRect(snap(o.x + Math.cos(a) * r), snap(o.y + Math.sin(a) * r), PX * (i % 4 === 0 ? 2 : 1), PX);
      }
    } else if (u < SLASH) {
      const f = (u - FORM) / (SLASH - FORM);
      const e = 1 - Math.pow(1 - f, 2.4);                         // arranca rápido e freia
      const ac = o.angle - half * 0.9 + e * half * 1.8;
      // rastro: cópias mais finas e apagadas para trás
      for (let j = 4; j >= 1; j--) {
        bladeShape(ctx, P, o.x, o.y, ac - j * 0.15, rb * (1 - j * 0.015), span * (1 - j * 0.07), T * (1 - j * 0.2), now, o.seed + j, 0.5 / j, 0.1 * j);
      }
      bladeShape(ctx, P, o.x, o.y, ac, rb, span, T, now, o.seed, 1, 0);
      // brilho do gume no ponto de corte
      const ex = o.x + Math.cos(ac) * (rb + T * 0.6), ey = o.y + Math.sin(ac) * (rb + T * 0.6);
      ctx.fillStyle = P[4];
      ctx.globalAlpha = A * stepA(1 - f * 0.6);
      ctx.fillRect(snap(ex) - PX, snap(ey), PX * 3, PX);
      ctx.fillRect(snap(ex), snap(ey) - PX, PX, PX * 3);
      // gotas que a lâmina arranca (ao longo da trajetória)
      o.shed += 1;
      const emit = o.emit || G.FX.px;
      if (o.shed % 2 === 0 && emit) {
        for (const side of [-1, 1]) {
          const ta = ac + side * span / 2;
          const sx = o.x + Math.cos(ta) * rb, sy = o.y + Math.sin(ta) * rb;
          emit(sx, sy, side > 0 ? P[4] : P[3], { vx: -Math.sin(ta) * 60 + Math.cos(ta) * 40 + (Math.random() - 0.5) * 30,
            vy: Math.cos(ta) * 60 + Math.sin(ta) * 40 - 20, life: 0.28 + Math.random() * 0.12, grav: 300, drag: 0.96, size: 1 });
        }
      }
    } else {
      // a lâmina se parte em gotas que seguem a direção do golpe
      const f = (u - SLASH) / (1 - SLASH);
      const ac = o.angle + half * 0.9;
      bladeShape(ctx, P, o.x, o.y, ac + f * 0.1, rb * (1 + f * 0.1), span * (1 - f * 0.35), T * (1 - f * 0.7), now, o.seed, 1 - f, 0.18 + f * 0.65);
      const nd = lowFx() ? 8 : 18;
      for (let i = 0; i < nd; i++) {
        const a = ac + (H(i, o.seed, 61) - 0.5) * span * 1.1;
        const r = rb + T * 0.5 + f * (14 + H(i, o.seed, 62) * 30);
        const drop = f * f * 14;
        ctx.globalAlpha = A * stepA(1 - f);
        ctx.fillStyle = i % 2 ? P[3] : P[4];
        ctx.fillRect(snap(o.x + Math.cos(a) * r - Math.sin(a) * f * 10), snap(o.y + Math.sin(a) * r + Math.cos(a) * f * 10 + drop), PX, PX);
      }
    }
    ctx.restore();
  }

  // ---- Burbuja Saltarina: estouro ----
  function bubblePop(x, y, pal, r) {
    if (pops.length >= 24) pops.shift();
    const rr = Math.max(6, (r || 7) * 1.5);                      // raio do sprite da bolha em jogo
    pops.push({ x, y, pal: pal || 'water', r: rr, t: 0, life: 0.55, team: team(), seed: (Math.random() * 999) | 0, spawned: false });
  }

  function drawPop(ctx, o) {
    if (o.team && G.Settings.skillAlpha() <= 0) return;
    const P = G.VFX.colors(o.pal);
    const t = o.t;
    ctx.save();
    ctx.globalAlpha = fa(1, o.team);
    const A = ctx.globalAlpha;
    const T1 = 0.1, T2 = 0.2;
    const ring = (rad, col, step_) => {
      const n = Math.max(12, Math.ceil(rad * 6.2832 / (PX * 1.6)));
      ctx.fillStyle = col;
      for (let i = 0; i < n; i += step_ || 1) {
        const a = i / n * 6.2832;
        ctx.fillRect(snap(o.x + Math.cos(a) * rad), snap(o.y + Math.sin(a) * rad), PX, PX);
      }
    };
    if (t < T1) {
      // a película estica e fica fina antes de estourar
      const f = t / T1;
      const rad = o.r * (1 + f * 0.55);
      ring(rad, P[3]);
      ctx.fillStyle = P[4];
      const hx = o.x - rad * 0.55, hy = o.y - rad * 0.55;
      ctx.fillRect(snap(hx), snap(hy), PX * 2, PX); ctx.fillRect(snap(hx), snap(hy), PX, PX * 2);
      ctx.globalAlpha = A * 0.3;
      ctx.fillStyle = P[2];
      for (let j = -rad; j <= rad; j += PX * 2) for (let i = -rad; i <= rad; i += PX * 2) {
        if (i * i + j * j < rad * rad * 0.8 && (((i + j) / PX) | 0) % 4 === 0) ctx.fillRect(snap(o.x + i), snap(o.y + j), PX, PX);
      }
    } else {
      if (!o.spawned) {
        o.spawned = true;
        const emit = o.emit || G.FX.px;
        if (emit) {
          const nd = lowFx() ? 6 : 12;
          for (let i = 0; i < nd; i++) {
            const a = (i / nd) * 6.2832 + H(i, o.seed, 1) * 0.5;
            const s = 60 + H(i, o.seed, 2) * 90;
            emit(o.x, o.y, i % 3 === 0 ? P[4] : P[3], { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.32 + H(i, o.seed, 3) * 0.22, grav: 340, drag: 0.93, size: i % 4 === 0 ? 2 : 1 });
          }
        }
      }
      const f = Math.min(1, (t - T1) / (o.life - T1));
      const R0 = o.r * 1.55;
      // flash: estrela de raios curtos nos primeiros quadros
      if (t < T2) {
        const k = (t - T1) / (T2 - T1);
        ctx.fillStyle = P[4];
        ctx.globalAlpha = A * stepA(1 - k);
        for (let i = 0; i < 8; i++) {
          const a = i * 0.7854 + 0.2;
          const r1 = R0 * 0.55 + k * R0 * 0.6, r2 = r1 + PX * (i % 2 ? 2 : 4);
          for (let r = r1; r <= r2; r += PX) ctx.fillRect(snap(o.x + Math.cos(a) * r), snap(o.y + Math.sin(a) * r), PX, PX);
        }
      }
      // estilhaços da película: arcos curtos que voam para fora e desaceleram
      const e = 1 - Math.pow(1 - f, 2.2);
      const nA = 9;
      for (let i = 0; i < nA; i++) {
        const a0 = (i / nA) * 6.2832 + H(i, o.seed, 5) * 0.3;
        const rad = R0 + e * o.r * (2.1 + H(i, o.seed, 6) * 1.3);
        ctx.globalAlpha = A * stepA(1 - f);
        ctx.fillStyle = i % 2 ? P[3] : P[4];
        for (let s = -1; s <= 1; s++) {
          const a = a0 + s * 0.09;
          ctx.fillRect(snap(o.x + Math.cos(a) * rad), snap(o.y + Math.sin(a) * rad), PX, PX);
        }
      }
      // anel de névoa que se dissolve
      if (f < 0.75) {
        const k = f / 0.75;
        ctx.globalAlpha = A * 0.7 * stepA(1 - k);
        const rad = R0 * (0.9 + k * 1.5);
        const n = Math.ceil(rad * 6.2832 / (PX * 2.4));
        ctx.fillStyle = P[2];
        for (let i = 0; i < n; i++) {
          if (H(i, o.seed, 7) < 0.4) continue;
          const a = i / n * 6.2832;
          ctx.fillRect(snap(o.x + Math.cos(a) * rad), snap(o.y + Math.sin(a) * rad * 0.9), PX, PX);
        }
      }
    }
    ctx.restore();
  }

  // ---- chuva em volta de quem usa Danza Lluvia ----
  function rainShower(owner, w, h) {
    let s = showers.find(o => o.owner === owner);
    if (!s) {
      if (showers.length >= 6) showers.shift();
      s = { owner, age: 0, left: 1.4, w: w || 260, h: h || 150, team: team(), seed: (Math.random() * 99) | 0 };
      showers.push(s);
    }
    s.left = 1.4; s.w = w || s.w; s.h = h || s.h;
  }

  function update(dt) {
    for (const arr of [blades, pops]) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const o = arr[i];
        o.t += dt;
        if (o.t >= o.life) arr.splice(i, 1);
      }
    }
    for (let i = showers.length - 1; i >= 0; i--) {
      const s = showers[i];
      s.age += dt; s.left -= dt;
      if (s.left <= 0 || !s.owner || s.owner.dead) showers.splice(i, 1);
    }
  }

  function draw(ctx) {
    for (const s of showers) {
      const o = s.owner;
      if (!o || (s.team && G.Settings.skillAlpha() <= 0)) continue;
      const a = Math.min(1, s.age * 2.5, s.left * 2) * (s.team ? G.Settings.skillAlpha(1) : 1) * 0.9;
      if (a <= 0.02 || !sees(o.x, o.y, s.w)) continue;
      ctx.save();
      ctx.globalAlpha = a;
      drawRain(ctx, o.x - s.w / 2, o.x + s.w / 2, o.y - s.h * 0.35, o.y + s.h * 0.4, s.h * 1.2, performance.now() / 1000, 1,
               { count: lowFx() ? 26 : 60, seed: s.seed });
      ctx.restore();
    }
    for (const o of pops) if (sees(o.x, o.y, 60)) drawPop(ctx, o);
    for (const o of blades) if (sees(o.x, o.y, o.R + 40)) drawBlade(ctx, o);
  }

  function clear() { blades = []; pops = []; showers = []; }

  // ---- ligações ----
  G.VFX.BEAM_DRAW.hydro = hydroBeam;
  G.VFX.BEAM_DRAW.bubblejet = bubbleCone;
  Object.assign(G.VFX, { drawWhirlpool, drawRain, drawPixBubble: pixBubble, drawWaterBlade: drawBlade, drawBubblePop: drawPop });

  const fx = G.FX;
  const baseUpdate = fx.update, baseDraw = fx.draw, baseClear = fx.clear;
  fx.update = dt => { baseUpdate(dt); update(dt); };
  fx.draw = ctx => { baseDraw(ctx); draw(ctx); };
  fx.clear = () => { baseClear(); clear(); };
  Object.assign(fx, { waterBlade, bubblePop, rainShower });
})();
