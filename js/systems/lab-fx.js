/* ============ lab-fx.js — Laboratório da Ilha Nova (arena do Mewtwo) ============
 * "A Criação que se Libertou": câmara circular de um laboratório subterrâneo.
 * Piso de placas de aço com rebites, grelhas e escotilhas; anéis concêntricos gravados
 * (luz roxa que acende com a energia psíquica); plataforma central elevada; parede
 * (anteparo) com painéis, rodapé de condutos, monitores e uma grande porta ao norte;
 * cápsulas de contenção (intactas, rachadas, estilhaçadas, com silhueta); cabos soltos
 * que se levantam; fragmentos metálicos que se soltam das paredes e orbitam o Mewtwo.
 *
 * Tudo é procedural, em células de G.Sprites.PX píxeis. As peças pesadas (piso,
 * cápsulas, fragmentos) são feitas uma vez; o resto sai de funções do tempo local L
 * (segundos depois do teletransporte), então pular a cena (skip) é só mudar L.
 *
 * O region-boss.js só chama: prepare · start · tick · camTarget · bars · mewtwo ·
 * drawFloor · drawables · drawLight · stop. A linha do tempo está em MARKS.
 */
G.LabFX = (() => {
  const PX = G.Sprites.PX;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const easeOut = u => { u = clamp(u, 0, 1); return 1 - Math.pow(1 - u, 3); };
  const easeIn = u => { u = clamp(u, 0, 1); return u * u * u; };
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
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
  }
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  const u32 = h => {
    const n = parseInt(h.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  };
  const mod = (a, n) => ((a % n) + n) % n;

  /* ---------------- paletas ---------------- */
  const ST = ['#06080d', '#0c1018', '#131a26', '#1c2434', '#273148', '#35425e', '#48587a', '#62749a', '#8196bc'];
  const ST32 = ST.map(u32);
  const CY = ['#04141a', '#08303a', '#0e5566', '#17859a', '#2ec0cf', '#7ae8ec', '#d2fbfa'];
  const PU = ['#1d0f40', '#341c70', '#5230a8', '#7a4ee0', '#a47cff', '#cdb0ff', '#f0e6ff'];
  const PU32 = PU.map(u32);
  const AMB = ['#0e0c06', '#4a3c10', '#85691a'].map(u32);

  /* ---------------- geometria (tiles) ---------------- */
  const RB = 24;          // raio do piso (= ARENA_R do region-boss)
  const OUTER = 31;       // meia-largura do desenho (tiles)
  const RP = 3.7;         // plataforma central
  const PH = 5;           // altura da plataforma (células)
  const DOOR_W = 2.6, DOOR_H = 4.6;
  const FACE_H = 5.4, RIM_T = 1.7, RIM_R = 1.9;
  const GRV = [5.0, 8.4, 12.6, 17.4, 21.4];
  const GROUPS = [
    { top: true, r0: 0, r1: 1.2 },          // medalhão da plataforma
    { top: true, r0: 1.3, r1: 2.8 },        // anel da plataforma
    { r0: 4.55, r1: 5.45 }, { r0: 7.95, r1: 8.85 }, { r0: 12.15, r1: 13.05 },
    { r0: 16.95, r1: 17.85 }, { r0: 20.95, r1: 21.85 }
  ];
  const faceH = u => {
    const yb = Math.sqrt(Math.max(0, RB * RB - u * u));
    return FACE_H * smooth((yb / RB - 0.2) / 0.45);
  };

  /* ================= piso + anteparo (uma vez) ================= */
  let floorCache = null;
  function makeFloor(ts) {
    const cpt = ts / PX;                         // células por tile
    const half = Math.ceil(OUTER * ts), GW = (half * 2) / PX;
    const base = mk(GW, GW), glw = mk(GW, GW);
    const bI = base.getContext('2d').createImageData(GW, GW), gI = glw.getContext('2d').createImageData(GW, GW);
    const bp = new Uint32Array(bI.data.buffer), gp = new Uint32Array(gI.data.buffer);
    const phT = PH / cpt;
    const PLN = 32;                              // placa: 2 tiles
    const LXD = -0.55, LYD = -0.83;              // luz vinda de cima à esquerda
    let glowOut = 0;

    const tone = (t, n) => ST32[clamp(Math.round(t + (n || 0)), 0, 8)];

    function plate(ix, iy, u, v, d) {
      const pxI = Math.floor(ix / PLN), pyI = Math.floor(iy / PLN);
      const lx = ix - pxI * PLN, ly = iy - pyI * PLN;
      const ph = hash(pxI, pyI, 7), ph2 = hash(pxI, pyI, 9);
      let t = 3 + (ph < 0.16 ? -1 : ph > 0.88 ? 1 : 0) - clamp((d - 16) / 8, 0, 1) * 0.9;
      const n = hash(ix, iy, 3);
      let nn = n > 0.987 ? 2 : n < 0.02 ? -1 : 0;
      const vn = vnoise(ix * 0.045, iy * 0.045, 11);
      if (vn < 0.3) nn -= 1;
      else if (vn > 0.78) nn += (n > 0.5 ? 1 : 0);
      // juntas e chanfro
      if (lx === 0 || ly === 0) return ST32[0];
      if (lx === 1 || ly === 1) return tone(t, 1.2);
      if (lx === PLN - 1 || ly === PLN - 1) return tone(t, -1.2);
      // rebites nos cantos
      for (let a = 0; a < 4; a++) {
        const rx = (a & 1) ? PLN - 5 : 3, ry = (a & 2) ? PLN - 5 : 3;
        if (lx >= rx && lx <= rx + 1 && ly >= ry && ly <= ry + 1) return tone(t, 3);
        if ((lx === rx + 2 && ly >= ry + 1 && ly <= ry + 2) || (ly === ry + 2 && lx >= rx + 1 && lx <= rx + 2)) return tone(t, -2);
      }
      // grelha de ventilação
      if (ph >= 0.2 && ph < 0.3 && lx >= 8 && lx <= 23 && ly >= 10 && ly <= 21) {
        if (lx === 8 || ly === 10) return tone(t, 2);
        if (lx === 23 || ly === 21) return ST32[1];
        return (ly & 1) ? ST32[0] : tone(t, 0.4);
      }
      // escotilha
      if (ph >= 0.5 && ph < 0.58 && lx >= 6 && lx <= 25 && ly >= 6 && ly <= 25) {
        if (lx === 6 || ly === 6 || lx === 25 || ly === 25) return ST32[1];
        if (ly >= 15 && ly <= 16 && lx >= 13 && lx <= 18) return tone(t, 3);
        return tone(t, -0.4, 0);
      }
      // faixa de perigo
      if (ph >= 0.62 && ph < 0.68 && ly >= PLN - 7 && ly <= PLN - 4) {
        return ((lx + ly) >> 2) & 1 ? AMB[2] : AMB[0];
      }
      // arranhão
      if (ph2 < 0.34 && ly > 4 && ly < 27) {
        const ln = lx - ly * 0.62 - ph * 22;
        if (Math.abs(ln) < 0.55 && hash(lx, ly, 14) > 0.18) return tone(t, 2.4);
      }
      // marca de queimado (rachaduras)
      if (ph2 >= 0.9 && Math.hypot(lx - 16, ly - 16) < 7 + (n * 3)) return tone(t, -2 + (n > 0.6 ? 1 : 0));
      return tone(t, nn);
    }

    function ringBits(ix, iy, u, v, d, ang, base) {
      // anéis gravados com tracejado; devolve cor (ou 0) e marca o brilho
      for (let g = 0; g < GRV.length; g++) {
        const rg = GRV[g];
        const dr = Math.abs(d - rg) * cpt;
        if (dr >= 3.2) continue;
        const nSeg = 28 + g * 14;
        const seg = Math.floor(ang / TAU * nSeg);
        const sFrac = ang / TAU * nSeg - seg;
        const alive = hash(seg, g, 33) < 0.84 && sFrac > 0.06 && sFrac < 0.94;
        if (dr < 1.1) {
          if (alive && dr < 0.6) {
            glowOut = PU32[2 + ((ix + iy) & 1) + (dr < 0.3 ? 1 : 0)];
            return u32('#2a2150');
          }
          return ST32[0];
        }
        if (dr < 1.9) return ST32[1];
        if (dr < 2.6) {
          const side = d > rg ? 1 : -1;
          return (side * (u * 0.55 + v * 0.83) / (d || 1)) > 0 ? ST32[6] : ST32[2];
        }
      }
      return 0;
    }

    function floorCell(ix, iy, u, v, d, ang) {
      let c;
      glowOut = 0;
      // limiar da porta
      if (Math.abs(u) < DOOR_W + 0.5 && v < -RB + 2.1) {
        const lx = ix - Math.floor(ix / 16) * 16;
        const dy = -RB + 2.1 - v;
        if (dy > 1.15 && dy < 1.55) return ((ix + iy) >> 2) & 1 ? AMB[2] : AMB[0];
        if (dy > 1.55 && dy < 1.7) return ST32[0];
        c = tone(2.2, hash(ix, iy, 5) > 0.97 ? 1 : 0);
        if (lx === 0) return ST32[1];
        return c;
      }
      // anel de perigo em volta da plataforma
      if (d > RP + 0.85 && d < RP + 1.3 && hash(Math.floor(ang / TAU * 40), 2, 8) < 0.7) {
        return ((Math.floor(ix + iy) >> 2) & 1) ? AMB[1] : AMB[0];
      }
      // raios de emenda (12) entre a plataforma e o 2º anel
      if (d > RP + 0.5 && d < 8.4) {
        const k = Math.round(ang / (TAU / 12)) * (TAU / 12);
        if (Math.abs(Math.sin(ang - k)) * d * cpt < 0.7) return ST32[0];
      }
      const r = ringBits(ix, iy, u, v, d, ang);
      if (r) return r;
      // marcas de graduação
      if (d > 6.25 && d < 6.85) {
        const f = ang / (TAU / 48);
        if (Math.abs(f - Math.round(f)) * (TAU / 48) * d * cpt < 0.55) return ST32[6];
      }
      c = plate(ix, iy, u, v, d);
      // sombra de contato da plataforma e da base da parede
      if (d < RP + 1.5 && v > -1) c = ST32[Math.max(0, ST32.indexOf(c) - 1)] || c;
      return c;
    }

    function platTop(ix, iy, pu, pv, pd, pang) {
      glowOut = 0;
      const nrm = (pu * LXD + pv * LYD) / (pd || 1);
      if (pd > RP - 0.13) return nrm > 0 ? ST32[8] : ST32[3];
      if (pd > RP - 0.55) {
        const s = Math.round(pang / (TAU / 24)) * (TAU / 24);
        if (Math.abs(Math.sin(pang - s)) * pd * cpt < 0.6) return ST32[1];
        return ST32[(pd > RP - 0.22) ? 5 : 4];
      }
      // medalhão
      if (pd < 1.12) {
        const dc = Math.abs(pd - 1.0) * cpt;
        if (dc < 0.7) { glowOut = PU32[3]; return u32('#2a2150'); }
        if (pd < 0.2) { glowOut = PU32[5]; return u32('#3b2d78'); }
        if (Math.abs(pd - 0.62) * cpt < 0.8) {
          const a3 = mod(pang + Math.PI / 2, TAU) / TAU * 3;
          const fr = a3 - Math.floor(a3);
          if (fr > 0.12 && fr < 0.88) { glowOut = PU32[3]; return u32('#2a2150'); }
        }
        // raios que ligam o centro ao arco, nas aberturas
        const a3 = mod(pang + Math.PI / 2, TAU) / TAU * 3;
        const fr = a3 - Math.floor(a3);
        if (pd > 0.2 && pd < 0.62 && (fr < 0.06 || fr > 0.94)) { glowOut = PU32[2]; return u32('#241b4a'); }
        return tone(2.4, hash(ix, iy, 4) > 0.9 ? 1 : 0);
      }
      for (const rg of [1.58, 2.52]) {
        const dr = Math.abs(pd - rg) * cpt;
        if (dr < 0.55) { glowOut = PU32[2 + ((ix + iy) & 1)]; return u32('#2a2150'); }
        if (dr < 1.5) return ST32[1];
      }
      // setores
      if (pd > 1.12 && pd < RP - 0.55) {
        const s = Math.round(pang / (TAU / 16)) * (TAU / 16);
        if (Math.abs(Math.sin(pang - s)) * pd * cpt < 0.55) return ST32[1];
      }
      const n = hash(ix, iy, 6);
      return tone(4.2 - (pd / RP) * 0.7, n > 0.985 ? 1.5 : n < 0.03 ? -1 : 0);
    }

    function platSide(ix, iy, u, q) {
      const seam = Math.floor(ix / 20);
      const lx = ix - seam * 20;
      if (lx === 0) return ST32[1];
      if (q < 0.12) return ST32[6];
      if (q > 0.42 && q < 0.62) { glowOut = PU32[2]; return u32('#241b4a'); }
      return tone(4.4 - q * 2.2 + (lx === 1 ? 0.8 : 0), hash(ix, iy, 8) > 0.97 ? 1 : 0);
    }

    function faceCell(ix, iy, u, s, F) {
      const au = Math.abs(u), sc = s * cpt;
      const q = s / F;
      // porta: moldura e abertura
      if (au < DOOR_W + 0.5 && s < DOOR_H + 0.6) {
        if (au < DOOR_W && s < DOOR_H) return ST32[0];
        const ju = DOOR_W + 0.5 - au;                 // distância ao exterior da moldura
        const stripe = (au < DOOR_W + 0.3 || s > DOOR_H + 0.2) && ((ix + iy) >> 2) & 1;
        if (ju < 0.07 || (s > DOOR_H + 0.52 && ju > 0)) return ST32[1];
        return stripe ? AMB[2] : ST32[1 + (hash(ix, iy, 3) > 0.8 ? 1 : 0)];
      }
      if (s > F - 0.12) return ST32[8];
      const PW = 56;
      const lx = ix - Math.floor(ix / PW) * PW, pid = Math.floor(ix / PW);
      const ph = hash(pid, 5, 21);
      if (sc < 10) {
        // rodapé de condutos
        if (sc < 1.2) return ST32[0];
        if (sc >= 3 && sc < 7) return (sc < 3.8) ? ST32[6] : (sc < 6) ? ST32[3 + (lx % 14 < 1 ? -2 : 0)] : ST32[1];
        return ST32[1 + (hash(ix, iy, 9) > 0.9 ? 1 : 0)];
      }
      if (lx === 0) return ST32[0];
      if (lx === 1) return ST32[5];
      if (lx === PW - 1) return ST32[1];
      for (const rb of [20, 46, 72]) {
        if (sc >= rb && sc < rb + 3) return sc < rb + 1 ? ST32[6] : sc < rb + 2 ? ST32[4] : ST32[1];
      }
      for (const ry of [15, 41, 67]) {
        for (const rx of [4, PW - 6]) {
          if (lx >= rx && lx <= rx + 1 && sc >= ry && sc <= ry + 1.9) return ST32[7];
        }
      }
      if (ph < 0.3 && lx >= 12 && lx <= 44 && sc >= 52 && sc <= 64) {
        if (lx === 12 || sc < 53) return ST32[5];
        return Math.floor(sc) & 1 ? ST32[0] : ST32[2];
      }
      const t = 3.7 - 1.7 * q;
      const n = hash(ix, iy, 12);
      const vn = vnoise(ix * 0.05, iy * 0.05, 15);
      return tone(t, (n > 0.988 ? 1 : n < 0.03 ? -1 : 0) + (vn < 0.32 ? -1 : 0));
    }

    function rimCell(ix, iy, e, ang, inner, outer) {
      // topo do anteparo (ou lábio); inner: perto da face
      if (inner) return ST32[8];
      if (outer) return ST32[1];
      const secA = ang / TAU * 128, fr = secA - Math.floor(secA);
      const seam = fr * TAU / 128 * (RB + e) * cpt < 1.0;
      const n = hash(ix, iy, 13);
      if (seam) return ST32[2];
      return tone(5 - e * 0.5, n > 0.97 ? 1 : n < 0.04 ? -1 : 0);
    }

    for (let j = 0; j < GW; j++) {
      for (let i = 0; i < GW; i++) {
        const ix = i - GW / 2, iy = j - GW / 2;
        const u = (ix + 0.5) / cpt, v = (iy + 0.5) / cpt;
        const d = Math.hypot(u, v);
        const pv = v + phT, pd = Math.hypot(u, pv);
        const idx = j * GW + i;
        let col;
        glowOut = 0;
        if (pd < RP) {
          col = platTop(ix, iy, u, pv, pd, Math.atan2(pv, u) + Math.PI);
        } else if (d < RP && pd >= RP) {
          const yTop = -phT + Math.sqrt(Math.max(0, RP * RP - u * u));
          const q = clamp((v - yTop) / phT, 0, 1);
          col = platSide(ix, iy, u, q);
        } else if (d < RB) {
          col = floorCell(ix, iy, u, v, d, Math.atan2(v, u) + Math.PI);
          // sombra de contato da face norte
          if (v < 0 && Math.abs(u) < RB) {
            const yb = -Math.sqrt(RB * RB - u * u);
            if (v - yb < 1.3 && ST32.indexOf(col) > 0 && !glowOut) col = ST32[Math.max(0, ST32.indexOf(col) - 1)];
          }
        } else {
          let done = false;
          if (v < 0 && Math.abs(u) < RB) {
            const yb = -Math.sqrt(RB * RB - u * u);
            const s = yb - v;
            const F = faceH(u);
            if (s < F) { col = faceCell(ix, iy, u, s, F); done = true; }
            else if (s < F + RIM_T) {
              col = rimCell(ix, iy, s - F, Math.atan2(v, u) + Math.PI, s - F < 0.1, s - F > RIM_T - 0.1);
              done = true;
            }
          }
          if (!done) {
            const e = d - RB;
            if (e < RIM_R) col = rimCell(ix, iy, e, Math.atan2(v, u) + Math.PI, e < 0.1, e > RIM_R - 0.1);
            else {
              const n = hash(ix, iy, 17);
              col = n > 0.97 ? ST32[1] : ST32[0];
            }
          }
        }
        bp[idx] = col;
        if (glowOut) gp[idx] = glowOut;
      }
    }
    base.getContext('2d').putImageData(bI, 0, 0);
    glw.getContext('2d').putImageData(gI, 0, 0);
    return { canvas: base, glow: glw, half, GW, ts, cpt };
  }

  function floorOf(ts) {
    if (!floorCache || floorCache.ts !== ts) floorCache = makeFloor(ts);
    return floorCache;
  }

  /** Acende as linhas do grupo g com alpha a (g 0..1 plataforma, 2.. anéis do piso). */
  function drawGlowGroup(ctx, F, ax, ay, g, a) {
    if (a <= 0.015) return;
    const G0 = GROUPS[g], ts = F.ts;
    const cy = G0.top ? ay - PH * PX : ay;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, cy, G0.r1 * ts, 0, TAU);
    if (G0.r0 > 0) ctx.arc(ax, cy, G0.r0 * ts, 0, TAU, true);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.drawImage(F.glow, Math.round(ax - F.half), Math.round(ay - F.half), F.GW * PX, F.GW * PX);
    ctx.restore();
  }

  /* ================= cápsulas de contenção ================= */
  const CW = 28, CH = 64;                      // células
  const capCache = {};
  const FEET = 4;                              // células de pedestal abaixo do pé
  function capBuild(variant) {
    const base = mk(CW, CH), lit = mk(CW, CH);
    const bx = base.getContext('2d'), lx = lit.getContext('2d');
    const bI = bx.createImageData(CW, CH), lI = lx.createImageData(CW, CH);
    const bp = new Uint32Array(bI.data.buffer), lp = new Uint32Array(lI.data.buffer);
    const put = (a, x, y, c) => { if (x >= 0 && y >= 0 && x < CW && y < CH) a[y * CW + x] = c; };
    const B = (x, y, c) => put(bp, x, y, c);
    const L = (x, y, c) => put(lp, x, y, c);
    const r = rng(variant * 77 + 5);
    const cyan = variant !== 2;
    const FL = cyan ? CY.map(u32) : PU.map(u32);
    const GLASS_X0 = 5, GLASS_X1 = 22, GY0 = 12, GY1 = 51;
    const cx = (GLASS_X0 + GLASS_X1) / 2;
    const rad = (GLASS_X1 - GLASS_X0) / 2;
    const fluidTop = variant === 2 ? 30 : variant === 3 ? 999 : GY0 + 2;

    // mangueiras que sobem
    for (const hx of [11, 16]) {
      for (let y = 0; y < 8; y++) {
        B(hx, y, ST32[y & 1 ? 2 : 3]); B(hx + 1, y, ST32[y & 1 ? 3 : 4]); B(hx - 1, y, ST32[1]); B(hx + 2, y, ST32[1]);
      }
    }
    // cúpula
    const dome = [[10, 17], [8, 19], [6, 21], [5, 22], [4, 23]];
    for (let k = 0; k < dome.length; k++) {
      const y = 7 + k;
      for (let x = dome[k][0]; x <= dome[k][1]; x++) {
        const f = x < cx ? 5 : 3;
        B(x, y, ST32[clamp(f + (k === 0 ? 1 : 0) - (x === dome[k][1] ? 2 : 0), 0, 8)]);
      }
      B(dome[k][0], y, ST32[1]);
    }
    for (let x = 4; x <= 23; x++) { B(x, 12, ST32[1]); B(x, 11, x & 1 ? ST32[4] : ST32[3]); }
    // LEDs da cúpula
    const leds = variant === 2 ? [PU[4], PU[3], PU[5]] : ['#e04848', '#5be08a', CY[5]];
    [[7, 9], [20, 9], [13, 8]].forEach(([x, y], i) => { B(x, y, u32(leds[i])); L(x, y, u32(leds[i])); L(x + 1, y, u32(leds[i])); });

    // vidro + fluido
    for (let y = GY0; y <= GY1; y++) {
      for (let x = GLASS_X0; x <= GLASS_X1; x++) {
        const nx = (x - cx) / rad;
        const edge = x <= GLASS_X0 + 1 || x >= GLASS_X1 - 1;
        const glassShattered = variant === 3;
        if (glassShattered) {
          const left = x <= GLASS_X0 + 1, right = x >= GLASS_X1 - 1;
          const tooth = hash(x, y, 33 + variant);
          const keep = (left || right) && (y < GY0 + 5 + tooth * 7 || y > GY1 - 4 - tooth * 6 || tooth > 0.88);
          if (keep) B(x, y, ST32[left ? 6 : 3]);
          else B(x, y, ST32[1]);
          continue;
        }
        if (edge) { B(x, y, ST32[x <= GLASS_X0 + 1 ? 6 : 2]); continue; }
        const inFluid = y >= fluidTop;
        const shade = clamp(Math.floor(3.4 - nx * 1.6 + (hash(x, y, 4) > 0.93 ? 1 : 0)), 0, 6);
        if (inFluid) {
          // fluido: pouco brilho no apagado; cheio no aceso
          B(x, y, ST32[clamp(Math.round(1.6 + (3 - Math.abs(nx) * 2) * 0.35), 0, 4)]);
          const lv = clamp(shade + (y > GY1 - 8 ? 1 : 0) + (y < fluidTop + 3 && variant === 2 ? 1 : 0), 0, 6);
          L(x, y, FL[lv]);
        } else {
          B(x, y, ST32[1 + (nx < -0.3 ? 1 : 0)]);
        }
      }
    }
    // reflexos do vidro
    if (variant !== 3) {
      for (let y = GY0 + 3; y < GY1 - 3; y++) {
        if (y % 11 < 7) B(GLASS_X0 + 2, y, ST32[7]);
        if (y % 13 < 3) B(GLASS_X1 - 3, y, ST32[5]);
      }
    }
    // bolhas estáticas + silhueta
    if (variant === 0 || variant === 1 || variant === 4) {
      for (let k = 0; k < 9; k++) {
        const bx2 = GLASS_X0 + 3 + Math.floor(r() * (rad * 2 - 6)), by = GY0 + 3 + Math.floor(r() * (GY1 - GY0 - 8));
        L(bx2, by, FL[6]); B(bx2, by, ST32[6]);
      }
    }
    if (variant === 4) {
      const sil = (x, y) => { B(x, y, ST32[0]); L(x, y, 0); };
      for (let y = 22; y < 48; y++) {
        let w = 0;
        if (y < 28) w = Math.round(Math.sqrt(Math.max(0, 9 - Math.pow(y - 25, 2))) * 1.1);   // cabeça
        else if (y < 31) w = 1;                                                              // pescoço
        else if (y < 40) w = 4 - Math.floor((y - 31) / 4);                                  // tronco
        else w = 2 + (y > 44 ? 1 : 0);                                                      // pernas
        for (let x = -w; x <= w; x++) sil(Math.round(cx) + x, y);
      }
      for (const [x, y] of [[-3, 21], [3, 21], [-3, 22], [3, 22]]) sil(Math.round(cx) + x, y);     // orelhas
      for (let k = 0; k < 14; k++) sil(Math.round(cx) + 5 + Math.round(Math.sin(k * 0.45) * 2.4), 42 - k);  // cauda
      for (let x = -9; x <= -5; x++) sil(Math.round(cx) + x, 34 + Math.floor((x + 9) * 0.5));
    }
    // rachaduras (variante 2) e lascas
    if (variant === 2) {
      const crack = [];
      let x = 17, y = GY0 + 1;
      for (; y < GY1 - 6; y++) {
        crack.push([x, y]);
        if (hash(y, 3, 50) > 0.45) x += hash(y, 4, 51) > 0.5 ? 1 : -1;
        x = clamp(x, GLASS_X0 + 2, GLASS_X1 - 2);
      }
      for (const [a, b] of crack) { B(a, b, ST32[8]); L(a, b, PU32[5]); L(a + 1, b, PU32[3]); }
      for (let k = 0; k < 8; k++) { B(10 + k, 22 + (k >> 1), ST32[8]); L(10 + k, 22 + (k >> 1), PU32[4]); }
      for (let k = 0; k < 7; k++) { B(18 + k % 4, 36 + k, ST32[7]); L(18 + k % 4, 36 + k, PU32[4]); }
      // gotas
      for (let k = 0; k < 5; k++) { L(13 + (k % 2), 52 + k, CY.map(u32)[4]); }
    }
    // coroa e colar do pedestal
    for (let y = 52; y <= 55; y++) for (let x = 4; x <= 23; x++) {
      const f = y === 52 ? 6 : y === 55 ? 2 : 4;
      B(x, y, ST32[f - (x === 23 ? 1 : 0)]);
    }
    for (let x = 6; x <= 21; x++) {
      const c = variant === 2 ? PU32[4] : u32(CY[4]);
      L(x, 54, c);
      B(x, 54, ST32[2]);
    }
    // corpo do pedestal
    for (let y = 56; y <= 59; y++) for (let x = 3; x <= 24; x++) {
      const seam = (x - 3) % 7 === 0;
      B(x, y, seam ? ST32[1] : ST32[clamp(4 - (y - 56) * 0.5 - (x > 18 ? 1.2 : 0), 0, 8) | 0]);
    }
    for (let y = 60; y <= 63; y++) for (let x = 1; x <= 26; x++) {
      B(x, y, y === 60 ? ST32[6] : y === 63 ? ST32[0] : ST32[3 - (x > 20 ? 1 : 0)]);
      if (y === 61 && (x === 3 || x === 24)) B(x, y, ST32[7]);
    }
    // cabos soltos na estilhaçada
    if (variant === 3) {
      for (const sx of [10, 14, 18]) {
        for (let y = 8; y < 36 + (sx % 4) * 3; y++) {
          const xx = sx + Math.round(Math.sin(y * 0.4 + sx) * 1.5);
          B(xx, y, ST32[1]); B(xx + 1, y, ST32[3]);
        }
      }
      // cacos no chão
      for (let k = 0; k < 14; k++) {
        const sx = 1 + Math.floor(r() * 26), sy = 58 + Math.floor(r() * 5);
        B(sx, sy, ST32[8]); if (r() > 0.5) B(sx + 1, sy, ST32[6]);
        L(sx, sy, PU32[1]);
      }
    }
    bx.putImageData(bI, 0, 0);
    lx.putImageData(lI, 0, 0);
    return { base, lit };
  }
  function capGet(v) { return capCache[v] || (capCache[v] = capBuild(v)); }

  /** (x, y) = pé da cápsula no mundo. lit 0..1; k = tremor em px. */
  function drawCapsule(ctx, x, y, v, lit, now, shake, ph) {
    const c = capGet(v);
    const ox = Math.round(x - (CW / 2) * PX + (shake ? Math.sin(now * 90 + ph) * shake : 0)), oy = Math.round(y - (CH - FEET) * PX);
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, CW * PX * 0.52, CW * PX * 0.16, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c.base, ox, oy, CW * PX, CH * PX);
    if (lit > 0.02) {
      const fl = 0.88 + 0.12 * Math.sin(now * 3.1 + ph * 2.1) + (hash(Math.floor(now * 14), Math.round(ph * 10), 3) > 0.985 ? -0.3 : 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(lit * fl, 0, 1) * 0.95;
      ctx.drawImage(c.lit, ox, oy, CW * PX, CH * PX);
      // bolhas subindo
      if (v !== 3 && v !== 2) {
        ctx.globalAlpha = clamp(lit, 0, 1) * 0.8;
        ctx.fillStyle = '#9ff4f0';
        for (let k = 0; k < 4; k++) {
          const f = (now * (0.35 + k * 0.07) + ph * 0.37 + k * 0.29) % 1;
          const bx = ox + (8 + ((k * 5 + Math.round(ph * 3)) % 12)) * PX;
          ctx.fillRect(sn(bx), sn(oy + (50 - f * 36) * PX), PX, PX);
        }
      }
    }
    ctx.restore();
  }

  /* ================= fragmentos de metal ================= */
  const FRAG_N = 10;
  let fragSprites = null;
  function buildFrags() {
    fragSprites = [];
    for (let k = 0; k < FRAG_N; k++) {
      const W = 18, H = 14, cv = mk(W, H), x = cv.getContext('2d');
      const I = x.createImageData(W, H), p = new Uint32Array(I.data.buffer);
      const put = (a, b, c) => { if (a >= 0 && b >= 0 && a < W && b < H) p[b * W + a] = ST32[clamp(c, 0, 8)]; };
      const fill = (x0, y0, x1, y1, f) => { for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) put(a, b, f(a - x0, b - y0)); };
      const r = rng(k * 31 + 7);
      const bevel = (w, h) => (a, b) => (b === 0 || a === 0) ? 7 : (b === h || a === w) ? 2 : 4 + (r() > 0.93 ? 1 : 0);
      switch (k % 8) {
        case 0: { // placa rasgada
          fill(2, 3, 15, 11, (a, b) => bevel(13, 8)(a, b));
          put(4, 5, 1); put(5, 5, 1); put(12, 8, 1); put(11, 8, 1);
          for (let b = 3; b < 6; b++) for (let a = 12 + (b - 3); a <= 15; a++) put(a, b, 0);
          for (let a = 2; a <= 15; a++) if (hash(a, k, 3) > 0.7) put(a, 11, 1);
          break;
        }
        case 1: { // cantoneira
          fill(2, 2, 6, 12, bevel(4, 10)); fill(2, 8, 15, 12, bevel(13, 4));
          put(4, 4, 1); put(13, 10, 1);
          break;
        }
        case 2: { // tubo
          fill(1, 5, 16, 9, (a, b) => b === 0 ? 7 : b === 4 ? 2 : b === 1 ? 5 : 4);
          for (const a of [5, 11]) for (let b = 4; b <= 10; b++) put(a, b, a === 5 ? 6 : 3);
          fill(0, 4, 1, 10, (a, b) => b < 1 ? 6 : 1);
          break;
        }
        case 3: { // porca sextavada
          for (let b = 2; b <= 11; b++) {
            const w = b < 5 ? 3 + (b - 2) : b > 8 ? 3 + (11 - b) : 6;
            for (let a = 9 - w; a < 9 + w; a++) put(a, b, b === 2 || a === 9 - w ? 7 : b === 11 || a === 8 + w ? 2 : 5);
          }
          for (let b = 5; b <= 8; b++) for (let a = 7; a <= 10; a++) put(a, b, 0);
          break;
        }
        case 4: { // grelha
          fill(2, 1, 14, 12, (a, b) => (a === 0 || b === 0) ? 7 : (a === 12 || b === 11) ? 2 : (a % 3 === 1) ? 1 : 4);
          break;
        }
        case 5: { // caco triangular
          for (let b = 1; b <= 12; b++) {
            const w = Math.round((b / 12) * 7 + hash(b, k, 5));
            for (let a = 9 - w; a <= 9 + (w >> 1); a++) put(a, b, a === 9 - w ? 8 : b === 12 ? 2 : 4 + (a & 1));
          }
          break;
        }
        case 6: { // engrenagem
          for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
            const dx = a - 8.5, dy = b - 6.5, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
            const tooth = Math.cos(ang * 8) > 0.2 ? 6.4 : 5.4;
            if (d < tooth && d > 2) put(a, b, dx < -1 ? 6 : dy > 2 ? 2 : 4);
          }
          break;
        }
        default: { // caixa de junção com LED
          fill(3, 3, 14, 11, bevel(11, 8));
          put(5, 5, 1); put(12, 5, 1);
          put(8, 7, 8); put(9, 7, 6);
          break;
        }
      }
      x.putImageData(I, 0, 0);
      fragSprites.push({ cv, W, H });
    }
  }

  /* ================= estado da cena ================= */
  const M = {
    CHASE0: 0.25, CHASE1: 2.15, OFF: 2.45, EMERG: 3.05,
    DOOR0: 3.55, DOOR1: 5.05, SIL: 5.1,
    WALK0: 5.7, WALK1: 8.7,
    HAND: 9.1, PUSH: 10.0, PUSH_END: 11.0,
    EYES: 11.8, SURGE: 12.3, WAVE: 13.8,
    LOWER: 15.0, FALL: 15.6, TILT: 16.0, BACK: 16.7, END: 17.7
  };
  const NCAP = 16, NFRAG = 44, NCAB = 9, MSEG = 18;
  const SCREEN_U = [-19.4, -16.3, -12.6, -8.4, 8.4, 12.6, 16.3, 19.4];
  const VARIANTS = [0, 1, 2, 4, 1, 2, 3, 0, 4, 1, 3, 2, 0, 1, 2, 3];

  let C = null, ts = 32, Lt = 99, scene = null, anim = null, nowT = 0;

  function capPos(i) {
    const a = scene.caps[i].a;
    return { x: C.x + Math.cos(a) * (RB - 1.35) * ts, y: C.y + Math.sin(a) * (RB - 1.35) * ts };
  }

  /** Percurso do Mewtwo: da soleira ao centro da plataforma. */
  function mewPath(L) {
    const p0y = C.y - (RB + 1.7) * ts;
    if (L < M.WALK0) return { x: C.x, y: p0y, walk: 0 };
    const u = clamp((L - M.WALK0) / (M.WALK1 - M.WALK0), 0, 1);
    const e = 0.3 * u + 0.7 * smooth(u);
    const sway = Math.sin(u * 5.2) * 9 * Math.sin(u * Math.PI);
    return { x: C.x + sway, y: lerp(p0y, C.y, e), walk: u };
  }
  const mewHover = L => {
    let z = 22 + Math.sin(L * 2.1) * 3;
    if (L >= M.SURGE) z += 12 * smooth((L - M.SURGE) / 1.2);
    if (L >= M.WAVE) z += 4 * smooth((L - M.WAVE) / 0.8);
    if (L >= M.LOWER) z -= 14 * smooth((L - M.LOWER) / 1.0);
    if (L >= M.BACK) z = lerp(z, 0, smooth((L - M.BACK) / (M.END - M.BACK)));
    return z;
  };

  function capLit(i, L) {
    const cap = scene.caps[i];
    const standby = cap.v === 2 ? 0.2 + 0.12 * Math.sin(L * 1.3 + i) : 0.3;
    if (L < M.CHASE0) return standby;
    // 1) a luz corre pela fileira
    if (L < M.OFF) {
      const head = (L - M.CHASE0) / (M.CHASE1 - M.CHASE0) * (NCAP + 3) - 1.5;
      const di = cap.rank - head;
      if (di > 0.6) return standby * 0.8;
      if (di > -0.6) return 1;
      return Math.max(0, 0.55 * Math.exp(di * 0.9)) * (L < M.CHASE1 ? 1 : clamp(1 - (L - M.CHASE1) / (M.OFF - M.CHASE1), 0, 1));
    }
    // 2) blecaute e depois a reserva volta (luz de emergência)
    let base = 0;
    if (L >= M.EMERG) base = (cap.v === 2 ? 0.4 : 0.34) * smooth((L - M.EMERG - cap.rank * 0.05) / 0.5);
    if (cap.v === 2 && L > M.OFF + 0.4) base = Math.max(base, 0.12 + 0.1 * Math.sin(L * 1.7 + i));
    // 3) o Mewtwo drena a energia
    const dr = cap.drain;
    if (L >= dr) {
      const k = clamp((L - dr) / 0.55, 0, 1);
      const surge = k < 0.25 ? 1 + k * 2.4 : 0;
      base = base * (1 - smooth(k)) + 0.5 * (1 - k) * (k < 0.35 ? 1 : 0);
      if (surge) base += 0.5 * surge;
    }
    if (L >= M.FALL + 0.35) base = cap.v === 2 ? 0.18 + 0.08 * Math.sin(L * 1.5 + i) : (cap.v === 3 ? 0 : 0.1);
    return clamp(base, 0, 1);
  }

  function doorOpen(L) { return smooth((L - M.DOOR0) / (M.DOOR1 - M.DOOR0)); }
  function lampLevel(L) {
    if (L < M.EMERG) return 0;
    const k = smooth((L - M.EMERG) / 0.25);
    return k * (0.6 + 0.4 * Math.sin((L - M.EMERG) * 4.2));
  }

  /** Fases do Mewtwo → pose, brilho, etc. */
  function mewPose(L) {
    const P = mewPath(L);
    const vis = L >= M.SIL;
    const surge = clamp((L - M.SURGE) / 1.4, 0, 1);
    const aura = L < M.WALK0 ? 0.25 : L < M.SURGE ? (L >= M.PUSH && L < M.PUSH_END + 0.6 ? 0.75 : 0.4) : lerp(0.8, 1, surge);
    const auraOut = L >= M.LOWER ? aura * (1 - 0.35 * smooth((L - M.LOWER) / 1.2)) : aura;
    let name = 'Walk', frame = 0, speed = 0;
    if (L >= M.WALK0 && L < M.WALK1) speed = 1;
    else if (L >= M.HAND && L < M.SURGE) { name = 'Charge'; frame = 4; }
    else if (L >= M.SURGE && L < M.LOWER) { name = 'Charge'; speed = 1; }
    else if (L >= M.LOWER && L < M.LOWER + 0.5) { name = 'Charge'; frame = 4; }
    else if (L >= M.BACK) speed = 0.3;
    const tilt = L >= M.TILT ? -0.09 * smooth((L - M.TILT) / 0.5) * (1 - smooth((L - M.BACK) / 0.9)) : 0;
    return { x: P.x, y: P.y, z: mewHover(L), vis, name, frame, speed, aura: auraOut, tilt, eyes: clamp((L - M.EYES) / 0.25, 0, 1) * (L < M.LOWER + 1.5 ? 1 : 0.4) };
  }

  /** Fragmentos: posição como função do tempo (soltos, orbitando, congelados, afastados, caídos). */
  function fragState(f, L) {
    const hx = f.hx, hy = f.hy;
    if (L < f.t0) return { x: hx, y: hy, z: f.z0, rot: f.rot0, state: 'wall', shake: 0 };
    const orbitAt = Lx => {
      const w = f.w * (1 + 0.15 * Math.sin(Lx * 0.7 + f.ph));
      const a = f.a0 + w * (Lx - f.t0);
      const pm = Lx < M.WALK1 ? mewPath(Lx) : { x: C.x, y: C.y };
      const rr = f.r * (1 + 0.1 * Math.sin(Lx * 1.3 + f.ph));
      return { x: pm.x + Math.cos(a) * rr, y: pm.y + Math.sin(a) * rr * 0.5, z: f.oz + Math.sin(Lx * 1.6 + f.ph) * 8 + 24 };
    };
    const detEnd = f.t0 + 1.0;
    // queda
    if (L >= M.FALL) {
      const tf = L - M.FALL;
      const hov = f.hover;
      const zFall = hov.z - 0.5 * 3200 * tf * tf;
      if (zFall > 0) {
        return { x: hov.x, y: hov.y, z: zFall, rot: hov.rot + tf * f.spin * 1.4, state: 'fall', shake: 0 };
      }
      const t2 = tf - Math.sqrt(2 * hov.z / 3200);
      const bounce = Math.abs(Math.sin(t2 * 20)) * 7 * Math.exp(-t2 * 11);
      return { x: hov.x, y: hov.y, z: bounce, rot: f.restRot, state: t2 > 0.45 ? 'rest' : 'land', shake: 0 };
    }
    // empurrão para as bordas
    if (L >= M.PUSH) {
      const k = clamp((L - M.PUSH) / (M.PUSH_END - M.PUSH + f.pd), 0, 1);
      const e = easeOut(k);
      const hov = f.hover;
      const fz = f.freeze;
      const bob = L > M.PUSH_END ? Math.sin((L - M.PUSH_END) * 1.4 + f.ph) * 3 : 0;
      return {
        x: lerp(fz.x, hov.x, e), y: lerp(fz.y, hov.y, e),
        z: lerp(fz.z, hov.z, e) + bob + Math.sin(k * Math.PI) * 18,
        rot: fz.rot + (L - M.PUSH) * f.spin * (1.6 - e), state: 'push', shake: 0
      };
    }
    // congelados
    if (L >= M.HAND) {
      const fz = f.freeze;
      return { x: fz.x, y: fz.y, z: fz.z, rot: fz.rot, state: 'freeze', shake: L > M.HAND + 0.3 ? 1.4 : 0 };
    }
    // órbita
    const o = orbitAt(L);
    const k = smooth((L - f.t0) / 1.0);
    const rot = f.rot0 + (L - f.t0) * f.spin;
    if (L < detEnd) {
      return { x: lerp(hx, o.x, k), y: lerp(hy, o.y, k), z: lerp(f.z0, o.z, k), rot, state: 'rise', shake: L < f.t0 + 0.28 ? 1.6 : 0 };
    }
    return { x: o.x, y: o.y, z: o.z, rot, state: 'orbit', shake: 0 };
  }

  /** Cabos: pontos da corda no tempo L. */
  function cableState(c, L, out) {
    const k = smooth((L - c.t0) / 1.0) * (L >= M.FALL ? 1 - smooth((L - M.FALL) / 0.28) : 1);
    const mew = L < M.WALK1 ? mewPath(L) : { x: C.x, y: C.y };
    const now = nowT;
    for (let m = 0; m <= MSEG; m++) {
      const f = m / MSEG;
      const g = c.rest[m];
      let x = g[0], y = g[1], z = 0;
      if (k > 0.001) {
        const h = Math.pow(f, 1.25);
        const pull = k * 0.28 * Math.pow(f, 1.6);
        x = lerp(x, mew.x, pull) + Math.sin(now * 1.7 + m * 0.5 + c.ph) * 7 * k * f;
        y = lerp(y, mew.y, pull) + Math.cos(now * 1.3 + m * 0.45 + c.ph) * 4 * k * f;
        z = k * (8 + c.zmax * h) + Math.sin(now * 2.1 + m * 0.6 + c.ph) * 6 * k * f;
      }
      out[m * 3] = x; out[m * 3 + 1] = y; out[m * 3 + 2] = z;
    }
    return k;
  }

  function build() {
    const r = rng(1507);
    scene = { caps: [], frags: [], cabs: [], wisps: [] };
    // cápsulas: do oeste ao leste pelo norte e depois quatro ao sul
    const angs = [];
    for (let k = 5; k >= 0; k--) angs.push(-Math.PI / 2 - (0.28 + 0.2 * k));
    for (let k = 0; k <= 5; k++) angs.push(-Math.PI / 2 + (0.28 + 0.2 * k));
    angs.push(Math.PI / 2 - 1.05, Math.PI / 2 - 0.42, Math.PI / 2 + 0.42, Math.PI / 2 + 1.05);
    for (let i = 0; i < NCAP; i++) {
      scene.caps.push({ a: angs[i], v: VARIANTS[i], rank: i, ph: r() * 6, drain: 999, shake: false });
    }
    // fragmentos: nascem nas paredes (faces ao norte, rim nas laterais)
    for (let i = 0; i < NFRAG; i++) {
      const a = r() < 0.62 ? -Math.PI / 2 + (r() - 0.5) * 2.6 : r() * TAU;
      const rr = (RB - 0.2 + r() * 0.9) * ts;
      const hx = C.x + Math.cos(a) * rr, hy = C.y + Math.sin(a) * rr;
      const rimA = a + (r() - 0.5) * 0.3;
      scene.frags.push({
        k: i % FRAG_N, hx, hy, z0: (Math.sin(a) < -0.2 ? 18 + r() * 90 : 6 + r() * 14), rot0: r() * TAU, spin: (r() - 0.5) * 5,
        a0: r() * TAU, w: (r() < 0.5 ? 1 : -1) * (1.3 + r() * 1.3), r: 90 + r() * 90, oz: r() * 56,
        ph: r() * 6, t0: 999, pd: r() * 0.18, restRot: r() * TAU,
        hover: { x: C.x + Math.cos(rimA) * (15 + r() * 6) * ts, y: C.y + Math.sin(rimA) * (13 + r() * 6) * ts * 0.92, z: 56 + r() * 30, rot: 0 },
        freeze: null, rest: null
      });
    }
    // tempo de soltar (quando o Mewtwo chega perto) e capsulas drenadas
    const samp = [];
    for (let t = M.WALK0; t <= M.WALK1 + 0.001; t += 0.05) samp.push([t, mewPath(t)]);
    const firstNear = (x, y, R) => {
      for (const [t, p] of samp) if (Math.hypot(p.x - x, p.y - y) < R) return t;
      return M.WALK1 - 0.2;
    };
    for (const f of scene.frags) f.t0 = firstNear(f.hx, f.hy, 560) - 0.1 + r() * 0.25;
    for (let i = 0; i < NCAP; i++) {
      const p = capPos(i), c = scene.caps[i];
      const t = firstNear(p.x, p.y, 430);
      c.drain = t >= M.WALK1 - 0.21 ? M.WALK1 + 0.1 + (i % 6) * 0.12 : t;
      c.drain = Math.min(c.drain, M.HAND - 0.15);
    }
    // posições congeladas (a órbita no instante em que ele estende a mão)
    for (const f of scene.frags) {
      const Lx = M.HAND;
      const w = f.w * (1 + 0.15 * Math.sin(Lx * 0.7 + f.ph));
      const a = f.a0 + w * (Lx - f.t0);
      const rr = f.r * (1 + 0.1 * Math.sin(Lx * 1.3 + f.ph));
      f.freeze = { x: C.x + Math.cos(a) * rr, y: C.y + Math.sin(a) * rr * 0.5, z: f.oz + Math.sin(Lx * 1.6 + f.ph) * 8 + 24, rot: f.rot0 + (Lx - f.t0) * f.spin };
      const ang = Math.atan2(f.freeze.y - C.y, f.freeze.x - C.x);
      const dist = (13 + (f.ph % 1) * 8.5) * ts;
      f.hover.x = C.x + Math.cos(ang) * dist; f.hover.y = C.y + Math.sin(ang) * dist * 0.9;
      f.hover.x = clamp(f.hover.x, C.x - 21 * ts, C.x + 21 * ts); f.hover.y = clamp(f.hover.y, C.y - 19 * ts, C.y + 19 * ts);
      f.hover.rot = f.freeze.rot + 4 * f.spin;
    }
    // cabos: saem do pé de nove cápsulas e correm até o meio
    const capIdx = [1, 3, 4, 6, 8, 9, 11, 13, 14];
    for (let n = 0; n < NCAB; n++) {
      const i = capIdx[n % capIdx.length] % NCAP;
      const p = capPos(i);
      const ang = Math.atan2(C.y - p.y, C.x - p.x);
      const len = (150 + r() * 160) * 1.0, rest = [];
      const ph = r() * 6, wig = 8 + r() * 9;
      for (let m = 0; m <= MSEG; m++) {
        const f = m / MSEG;
        const along = f * len, side = Math.sin(f * 6 + ph) * wig * f;
        rest.push([p.x + Math.cos(ang) * along - Math.sin(ang) * side, p.y + 6 + Math.sin(ang) * along + Math.cos(ang) * side * 0.6]);
      }
      scene.cabs.push({ rest, ph, zmax: 70 + r() * 60, t0: 999, cap: i, pts: new Float32Array((MSEG + 1) * 3) });
    }
    const cabOrder = scene.cabs.map((c, i) => [Math.hypot(c.rest[0][0] - C.x, c.rest[0][1] - (C.y - RB * ts)), i]).sort((a, b) => a[0] - b[0]);
    cabOrder.forEach(([, i], rank) => { scene.cabs[i].t0 = M.WALK0 + 0.05 + rank * 0.3; });
    // faíscas de energia (wisps) entre cápsula e Mewtwo
    for (let i = 0; i < NCAP; i++) {
      for (let k = 0; k < 6; k++) scene.wisps.push({ cap: i, k, off: k * 0.07, curve: (r() - 0.5) * 120, ph: r() * 6 });
    }
  }

  /* ================= iluminação / luzes ================= */
  function darkness(L) {
    if (L >= 99) return 0.26;
    if (L < M.OFF) return 0.6;
    if (L < M.SURGE) return lerp(0.84, 0.82, smooth((L - M.OFF) / 2));
    if (L < M.BACK) return lerp(0.8, 0.66, smooth((L - M.SURGE) / 2.5));
    return lerp(0.66, 0.28, smooth((L - M.BACK) / (M.END - M.BACK + 0.5)));
  }
  function lightsOf(L, cam) {
    const out = [];
    const fight = L >= 99;
    for (let i = 0; i < NCAP; i++) {
      const p = capPos(i), c = scene.caps[i];
      if (!cam.sees(p.x, p.y - 60, 260)) continue;
      const lit = capLit(i, L);
      const purple = c.v === 2;
      if (fight) { if (purple) out.push({ x: p.x, y: p.y - 56, r: 150, a: 0.5 * (0.7 + 0.3 * Math.sin(nowT * 1.5 + i)), sq: 0.9, col: '170,90,255' }); else out.push({ x: p.x, y: p.y - 56, r: 110, a: 0.22, sq: 0.9, col: '70,200,215' }); continue; }
      out.push({ x: p.x, y: p.y - 56, r: purple ? 210 : 220, a: 0.95 * lit, sq: 0.9, col: purple ? '170,90,255' : '70,220,235' });
    }
    if (L < M.OFF) {
      for (let s = 0; s < SCREEN_U.length; s++) {
        const sp = screenPos(s);
        out.push({ x: sp.x, y: sp.y, r: 150, a: 0.45 * screenLive(s, L), sq: 0.8, col: '80,230,240' });
      }
    }
    if (L >= M.EMERG && L < 99) {
      const lp = lampPos();
      out.push({ x: lp.x, y: lp.y + 30, r: 300, a: 0.6 * lampLevel(L), sq: 0.9, col: '176,76,255' });
      const dop = doorOpen(L);
      if (dop > 0.02) out.push({ x: C.x, y: C.y - (RB - 0.6) * ts, r: 250, a: 0.3 * dop, sq: 0.7, col: '150,70,255' });
    }
    if (L < 99 && L >= M.SIL) {
      const m = mewPose(L), br = 120 + 300 * smooth((L - M.SIL) / 1.5) * (L >= M.SURGE ? 1.5 : 1);
      const a = 0.45 + 0.75 * smooth((L - M.WALK0) / 3) * (L >= M.HAND ? 1.15 : 1) + (L >= M.SURGE ? 0.2 * smooth((L - M.SURGE) / 1.2) : 0);
      out.push({ x: m.x, y: m.y - m.z - 44, r: br, a: Math.min(1, a * (m.vis ? 1 : 0)) * (0.8 + 0.2 * Math.sin(L * 6)), sq: 0.8, col: '190,120,255' });
    }
    // plataforma e anéis
    if (L >= M.SURGE && L < 99) {
      const g = smooth((L - M.SURGE) / 1.8);
      out.push({ x: C.x, y: C.y - 10, r: 380 + 330 * g, a: 0.7 * g, sq: 0.8, col: '150,80,255' });
    }
    if (L >= M.WAVE && L < M.WAVE + 2.2) {
      const k = (L - M.WAVE) / 2.2;
      out.push({ x: C.x, y: C.y, r: 140 + k * 1500, a: 0.55 * (1 - k), sq: 0.8, col: '190,130,255' });
    }
    if (L >= M.FALL && L < M.FALL + 0.7) {
      const k = (L - M.FALL) / 0.7;
      out.push({ x: C.x, y: C.y, r: 1100, a: 0.55 * (1 - k), sq: 0.8, col: '200,160,255' });
    }
    if (fight) out.push({ x: C.x, y: C.y - 12, r: 330, a: 0.4, sq: 0.8, col: '150,80,255' });
    // jogadores: sempre um halo frio
    if (G.Game && G.Game.everyone) for (const p of G.Game.everyone()) out.push({ x: p.x, y: p.y - 12, r: L >= M.SURGE || fight ? 130 : 105, a: 0.5, sq: 0.9, col: '120,160,230' });
    return out;
  }

  /* ================= desenho: telas, porta, cabos ================= */
  function screenPos(s) {
    const u = SCREEN_U[s];
    const yb = C.y - Math.sqrt(RB * RB - u * u) * ts;
    return { x: C.x + u * ts, y: yb - 3.2 * ts };
  }
  const screenLive = (s, L) => {
    if (L >= M.OFF) return 0;
    const f = hash(Math.floor(L * 11) + s * 17, s, 4) > 0.93 ? 0.25 : 1;
    return f * clamp((L + 0.2) / 0.5, 0.3, 1);
  };
  function lampPos() { return { x: C.x + (DOOR_W + 1.05) * ts, y: C.y - RB * ts - 4.55 * ts }; }

  function drawScreens(ctx, L) {
    const W = Math.round(2.4 * ts), H = Math.round(1.5 * ts);
    for (let s = 0; s < SCREEN_U.length; s++) {
      const p = screenPos(s);
      const x0 = sn(p.x - W / 2), y0 = sn(p.y - H / 2);
      if (!G.Camera.sees(p.x, p.y, 120)) continue;
      ctx.fillStyle = ST[1]; ctx.fillRect(x0 - 4, y0 - 4, W + 8, H + 8);
      ctx.fillStyle = ST[5]; ctx.fillRect(x0 - 4, y0 - 4, W + 8, 2); ctx.fillRect(x0 - 4, y0 - 4, 2, H + 8);
      ctx.fillStyle = ST[0]; ctx.fillRect(x0 - 2, y0 - 2, W + 4, H + 4);
      const live = L < M.OFF ? screenLive(s, L) : 0;
      const off = L - M.OFF;
      if (live > 0.01 || (off >= 0 && off < 0.22)) {
        const collapse = off >= 0 ? clamp(off / 0.22, 0, 1) : 0;
        ctx.fillStyle = '#04141a'; ctx.fillRect(x0, y0, W, H);
        ctx.save();
        ctx.beginPath(); ctx.rect(x0, y0, W, H); ctx.clip();
        const mode = s % 4, t = L;
        const pr = off >= 0 ? 1 : ((t * 0.55 + s * 0.17) % 1);                // revelado (símbolos incompletos)
        ctx.globalAlpha = live > 0 ? live : 1 - collapse;
        if (mode === 0) { // hélice de DNA
          for (let x = 0; x < W; x += PX * 2) {
            const f = (x / W) * 7 + t * 1.6 + s;
            const a = Math.sin(f) * (H * 0.32), b = -a;
            ctx.fillStyle = CY[5]; ctx.fillRect(x0 + x, sn(y0 + H / 2 + a), PX * 2, PX * 2);
            ctx.fillStyle = PU[4]; ctx.fillRect(x0 + x, sn(y0 + H / 2 + b), PX * 2, PX * 2);
            if (Math.floor(x / (PX * 2)) % 3 === 0) { ctx.fillStyle = CY[2]; ctx.fillRect(x0 + x, sn(y0 + H / 2 + Math.min(a, b)), PX, Math.abs(a - b)); }
          }
        } else if (mode === 1) { // gráfico de onda
          ctx.fillStyle = CY[1];
          for (let gx = 0; gx < W; gx += 16) ctx.fillRect(x0 + gx, y0, 1, H);
          for (let gy = 0; gy < H; gy += 12) ctx.fillRect(x0, y0 + gy, W, 1);
          ctx.fillStyle = CY[5];
          const lim = W * Math.max(0.15, pr);
          for (let x = 0; x < lim; x += PX) {
            const y = H * 0.5 + Math.sin(x * 0.09 + t * 2.4) * H * 0.2 + Math.sin(x * 0.27 + s) * H * 0.1;
            ctx.fillRect(x0 + x, sn(y0 + y), PX, PX * 2);
          }
        } else if (mode === 2) { // barras
          for (let b = 0; b < 12; b++) {
            const h = (0.2 + 0.7 * Math.abs(Math.sin(t * (1.1 + b * 0.13) + b + s))) * H * (b / 12 < pr ? 1 : 0.1);
            ctx.fillStyle = b % 4 === 0 ? PU[4] : CY[4];
            ctx.fillRect(x0 + 6 + b * (W - 12) / 12, sn(y0 + H - 4 - h), Math.floor((W - 12) / 12) - 3, sn(h));
          }
        } else { // texto / símbolos incompletos
          for (let row = 0; row < 7; row++) {
            const rl = Math.floor((6 + hash(row, s, 9) * 18) * pr);
            for (let k = 0; k < rl; k++) {
              if (hash(k, row + Math.floor(t * 3), s) > 0.18) {
                ctx.fillStyle = hash(k, row, 12) > 0.85 ? PU[4] : CY[4];
                ctx.fillRect(x0 + 6 + k * 4, y0 + 5 + row * 6, 3, 3);
              }
            }
          }
        }
        // linhas de varredura e trepidação
        ctx.globalAlpha = 0.22 * (live || 1); ctx.fillStyle = '#000';
        for (let y = 0; y < H; y += 4) ctx.fillRect(x0, y0 + y, W, 1);
        if (live > 0) { const gy = ((t * 38 + s * 40) % (H + 20)) - 10; ctx.globalAlpha = 0.18; ctx.fillStyle = CY[6]; ctx.fillRect(x0, y0 + gy, W, 6); }
        // colapso: a imagem vira uma linha e some
        if (off >= 0) {
          ctx.globalAlpha = 1; ctx.fillStyle = '#04141a';
          const hh = H * (1 - smooth(collapse * 1.4));
          ctx.fillRect(x0, y0, W, (H - hh) / 2); ctx.fillRect(x0, y0 + (H + hh) / 2, W, (H - hh) / 2);
          ctx.fillStyle = CY[6]; ctx.globalAlpha = 1 - collapse;
          ctx.fillRect(x0, y0 + H / 2 - 1, W * (1 - smooth(clamp((collapse - 0.5) * 2, 0, 1))), 2);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = '#05080d'; ctx.fillRect(x0, y0, W, H);
        ctx.fillStyle = ST[2]; ctx.globalAlpha = 0.5;
        for (let k = 0; k < 3; k++) ctx.fillRect(x0 + 8 + k * 22, y0, 6, H);
        ctx.globalAlpha = 1;
        ctx.fillStyle = ST[1]; ctx.fillRect(x0 + W - 8, y0 + H - 6, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawDoor(ctx, L) {
    const open = doorOpen(L);
    const W = DOOR_W * ts, yb = C.y - RB * ts, Hh = DOOR_H * ts;
    const x0 = sn(C.x - W), y0 = sn(yb - Hh);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, W * 2, Hh); ctx.clip();
    // corredor: fundo escuro, faixas de teto e uma luz distante
    const g = ctx.createLinearGradient(0, y0, 0, y0 + Hh);
    g.addColorStop(0, '#0b0818'); g.addColorStop(0.6, '#04040a'); g.addColorStop(1, '#020206');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, W * 2, Hh);
    if (open > 0.01) {
      const lamp = lampLevel(L);
      ctx.globalAlpha = 0.5 * open;
      for (let k = 0; k < 4; k++) {
        const yy = y0 + 8 + k * 16 * (1 - k * 0.12);
        const ww = W * 2 * (0.22 + 0.14 * k);
        ctx.fillStyle = ST[2]; ctx.fillRect(sn(C.x - ww / 2), sn(yy), ww, 3);
      }
      ctx.globalAlpha = 0.55 * open * (0.7 + 0.3 * lamp);
      const rg = ctx.createRadialGradient(C.x, y0 + 8, 2, C.x, y0 + 8, W * 1.7);
      rg.addColorStop(0, 'rgba(160,90,255,0.55)'); rg.addColorStop(1, 'rgba(60,20,120,0)');
      ctx.fillStyle = rg; ctx.fillRect(x0, y0, W * 2, Hh);
      ctx.globalAlpha = 1;
    }
    // folhas
    const slot = W * 0.14, span = W - slot;
    const half = W * (1 - open) + slot * open;
    const draw = (xa, xb, dir) => {
      const ww = xb - xa;
      if (ww < 2) return;
      ctx.fillStyle = ST[4]; ctx.fillRect(xa, y0, ww, Hh);
      ctx.fillStyle = ST[3]; ctx.fillRect(xa, y0 + Hh * 0.5, ww, Hh * 0.5);
      ctx.fillStyle = ST[6]; ctx.fillRect(xa, y0, ww, 2);
      for (let by = 0; by < Hh; by += 34) { ctx.fillStyle = ST[1]; ctx.fillRect(xa, y0 + by, ww, 2); ctx.fillStyle = ST[5]; ctx.fillRect(xa, y0 + by + 2, ww, 1); }
      // chevrons de perigo na borda interna
      const ex = dir < 0 ? xb - 14 : xa;
      for (let yy = 0; yy < Hh; yy += 8) {
        ctx.fillStyle = ((yy >> 3) & 1) ? '#85691a' : '#0e0c06';
        if (ww > 14) ctx.fillRect(ex, y0 + yy, 14, 8);
      }
      for (let k = 0; k < 6; k++) { ctx.fillStyle = ST[7]; ctx.fillRect(dir < 0 ? xa + 4 : xb - 6, y0 + 10 + k * 26, 2, 2); }
      ctx.fillStyle = ST[0]; ctx.fillRect(dir < 0 ? xb - 2 : xa, y0, 2, Hh);
    };
    draw(x0, sn(C.x - W + half * 1), -1);
    ctx.restore();
    // folha direita (separado para não limitar à metade)
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, W * 2, Hh); ctx.clip();
    draw(sn(C.x + W - half * 1), x0 + W * 2, 1);
    ctx.restore();
    // lâmpada de emergência
    const lp = lampPos(), lamp = lampLevel(L);
    ctx.fillStyle = ST[1]; ctx.fillRect(sn(lp.x - 9), sn(lp.y - 9), 18, 18);
    ctx.fillStyle = ST[5]; ctx.fillRect(sn(lp.x - 9), sn(lp.y - 9), 18, 2);
    ctx.fillStyle = lamp > 0.02 ? '#e8d4ff' : '#1d1030';
    ctx.globalAlpha = 1;
    ctx.fillRect(sn(lp.x - 6), sn(lp.y - 6), 12, 12);
    if (lamp > 0.02) {
      ctx.fillStyle = PU[3]; ctx.globalAlpha = 0.55 + lamp * 0.45; ctx.fillRect(sn(lp.x - 6), sn(lp.y - 6), 12, 12);
      ctx.globalAlpha = 1;
    }
  }

  function plot(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(sn(x), sn(y), PX, PX); }
  function drawCable(ctx, c, L) {
    const k = cableState(c, L, c.pts);
    const p = c.pts;
    for (let m = 0; m < MSEG; m++) {
      const x0 = p[m * 3], y0 = p[m * 3 + 1] - p[m * 3 + 2], x1 = p[m * 3 + 3], y1 = p[m * 3 + 4] - p[m * 3 + 5];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / PX));
      for (let s = 0; s < n; s++) {
        const f = s / n, x = lerp(x0, x1, f), y = lerp(y0, y1, f);
        if (k > 0.05 && (m + s) % 3 === 0) { // sombra no chão
          ctx.globalAlpha = 0.22 * k;
          plot(ctx, lerp(p[m * 3], p[m * 3 + 3], f), lerp(p[m * 3 + 1], p[m * 3 + 4], f) + 3, '#000');
          ctx.globalAlpha = 1;
        }
        plot(ctx, x, y + PX, '#04060a');
        plot(ctx, x, y, '#1c2535');
        if ((m + s) % 2 === 0) plot(ctx, x, y - PX, '#46556f');
      }
    }
    // ponta de cobre + faísca
    const e = MSEG * 3;
    const tx = p[e], ty = p[e + 1] - p[e + 2];
    plot(ctx, tx, ty, '#c98a4a'); plot(ctx, tx + PX, ty, '#7a4e26');
    if (k > 0.4 && hash(Math.floor(nowT * 16), c.cap, 21) > 0.7) {
      ctx.globalCompositeOperation = 'lighter';
      plot(ctx, tx - PX, ty - PX, '#9ff4f0'); plot(ctx, tx + PX * 2, ty - PX * 2, '#ffffff'); plot(ctx, tx, ty - PX * 3, PU[5]);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function drawFrag(ctx, f, st) {
    if (!fragSprites) buildFrags();
    const spr = fragSprites[f.k];
    const x = st.x, y = st.y - st.z;
    const sc = f.k === 2 || f.k === 1 ? 1.3 : 1;
    if (st.state !== 'wall' || st.shake) {
      // sombra
      ctx.globalAlpha = clamp(0.34 - st.z * 0.002, 0.08, 0.34);
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(x, st.y + 2, spr.W * PX * 0.32 * sc, spr.W * PX * 0.12 * sc, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(Math.round(x + (st.shake ? Math.sin(nowT * 80 + f.ph * 9) * st.shake : 0)), Math.round(y + (st.shake ? Math.cos(nowT * 70 + f.ph * 5) * st.shake : 0)));
    ctx.rotate(st.state === 'wall' || st.state === 'rest' ? f.restRot * (st.state === 'wall' ? 0 : 1) : st.rot);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr.cv, -spr.W * PX * sc / 2, -spr.H * PX * sc / 2, spr.W * PX * sc, spr.H * PX * sc);
    if (st.state === 'orbit' || st.state === 'freeze' || st.state === 'push' || st.state === 'rise') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28 + 0.1 * Math.sin(nowT * 8 + f.ph);
      ctx.fillStyle = PU[4];
      ctx.fillRect(-spr.W * PX * sc / 2, -spr.H * PX * sc / 2, spr.W * PX * sc, PX);
      ctx.fillRect(-spr.W * PX * sc / 2, -spr.H * PX * sc / 2, PX, spr.H * PX * sc);
    }
    ctx.restore();
  }

  /* ================= Mewtwo (cine) ================= */
  const purples = new WeakMap();
  function purpleSheet(img) {
    if (!(img && img.naturalWidth > 0)) return null;
    let c = purples.get(img);
    if (c) return c;
    c = mk(img.width, img.height);
    const x = c.getContext('2d');
    try { x.drawImage(img, 0, 0); } catch (e) { return null; }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#b14cff';
    x.fillRect(0, 0, c.width, c.height);
    purples.set(img, c);
    return c;
  }
  function drawSheetFrame(ctx, img, meta, frame, dir, x, y, scale, alpha) {
    const k = PX * scale;
    const dx = Math.round(x - meta.ax * k), dy = Math.round(y - meta.ay * k);
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    try { ctx.drawImage(img, Math.min(frame, meta.n - 1) * meta.w, Math.min(dir, meta.r - 1) * meta.h, meta.w, meta.h, dx, dy, meta.w * k, meta.h * k); } catch (e) { /* nada */ }
    ctx.globalAlpha = prev;
  }
  function drawOutline(ctx, a, x, y, alpha) {
    if (alpha <= 0.02) return;
    const meta = G.Sprites.animMeta(a.dex, a.cur, a.shiny);
    const s = G.Sprites.sheet(a.dex, a.cur, a.shiny);
    if (!(meta && s && s.ready && s.img && s.img.naturalWidth)) return;
    const sil = purpleSheet(s.img);
    if (!sil) return;
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * alpha;
    for (let i = 0; i < 8; i++) {
      const ang = i * Math.PI / 4;
      drawSheetFrame(ctx, sil, meta, a.frame, a.dir, x + Math.cos(ang) * 3, y + Math.sin(ang) * 3, a.scale, 1);
    }
    ctx.globalAlpha = prev;
  }

  const EYE = { dx: 0, dy: -50 };
  function drawMew(ctx) {
    if (!anim || !C) return;
    const m = mewPose(Lt);
    if (!m.vis) return;
    const gy = m.y;
    const x = m.x, y = m.y - m.z;
    // contração para a porta: só desenha dentro da abertura enquanto está além da soleira
    const sill = C.y - RB * ts;
    ctx.save();
    if (m.y < sill + 22) {
      const W = DOOR_W * ts, Hh = (DOOR_H + 1.1) * ts;
      ctx.beginPath();
      ctx.rect(C.x - W, sill - Hh, W * 2, Hh + 200);
      ctx.rect(C.x - 4000, sill + 22, 8000, 4000);
      ctx.clip();
    }
    // sombra no chão
    ctx.globalAlpha = clamp(0.4 - m.z * 0.004, 0.18, 0.4);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(m.x, gy + 2, 30 - m.z * 0.18, 11 - m.z * 0.07, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    // pose
    anim.dir = 0;
    if (anim.cur !== m.name || anim.base !== m.name) anim.loop(m.name, m.speed);
    else anim.speed = m.speed;
    if (m.speed === 0) { anim.frame = m.frame; anim.t = 0; }
    if (m.tilt) { ctx.translate(x, y - 40); ctx.rotate(m.tilt); ctx.translate(-x, -(y - 40)); }
    drawOutline(ctx, anim, x, y, clamp(m.aura * (0.78 + 0.22 * Math.sin(Lt * 7)), 0, 1));
    // silhueta: ainda sem luz suficiente
    anim.draw(ctx, x, y);
    ctx.restore();
  }

  /* ================= API ================= */
  function prepare(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    floorOf(ts);
    for (const v of [0, 1, 2, 3, 4]) capGet(v);
    if (!fragSprites) buildFrags();
  }

  /** prepare() en pasos pequeños (uno por fotograma desde region-boss): el suelo y las capas cuestan 100+ ms juntos. */
  function prepareSteps(tsPx) {
    ts = tsPx || G.Tiles.T * PX;
    return [() => floorOf(ts), ...[0, 1, 2, 3, 4].map(v => () => capGet(v)), () => { if (!fragSprites) buildFrags(); }];
  }

  function start(center, skin) {
    ts = G.Tiles.T * PX;
    C = { x: center.x, y: center.y };
    Lt = 0;
    build();
    anim = new G.Sprites.Animator(150, 2, false, skin || '');
    anim.dir = 0;
    anim.loop('Walk', 0);
  }
  function stop() {
    C = null; scene = null; anim = null; Lt = 99;
    if (G.Audio && G.Audio.labAir) G.Audio.labAir(-1, 0);
  }

  function setLocal(L) { Lt = L; }
  function final() {
    Lt = 99;
    if (G.Audio && G.Audio.labAir) G.Audio.labAir(-1, 0);
  }

  /** Marcas globais a partir do tempo do teletransporte. */
  function marks(portT) {
    const T = { TITLE: 0.8, FLASH: 3.2, PORT: portT };
    for (const k in M) T[k] = portT + M[k];
    T.DESC = 999; T.LAND = T.BACK; T.PSY_FULL = 999;
    return T;
  }

  /** Efeitos pontuais (sons e partículas) — chamado com o tempo local antes/depois. */
  function tick(prev, L, dt) {
    if (!C || !scene) return;
    nowT += dt;
    Lt = L;
    const at = x => prev < x && L >= x;
    const A = G.Audio, FX = G.FX;
    if (anim) { const m = mewPose(L); if (m.vis) { anim.dir = 0; if (anim.cur !== m.name || anim.base !== m.name) anim.loop(m.name, m.speed); else anim.speed = m.speed; if (m.speed > 0) anim.update(dt); } }
    if (A.labAir) {
      const hum = L < M.OFF ? 0.5 : 0, psy = L < M.WALK0 ? 0 : L < M.SURGE ? 0.35 : L < M.FALL ? 0.7 : 0.25;
      A.labAir(L < M.CHASE0 ? 0.3 : hum, psy);
    }
    // cadeia de luzes
    if (L >= M.CHASE0 && L < M.OFF) {
      const head = (L - M.CHASE0) / (M.CHASE1 - M.CHASE0) * (NCAP + 3) - 1.5, pHead = (L - dt - M.CHASE0) / (M.CHASE1 - M.CHASE0) * (NCAP + 3) - 1.5;
      for (let i = 0; i < NCAP; i++) if (pHead < i && head >= i) A.sfx('labBlip', { i });
    }
    if (at(M.OFF)) { A.sfx('labShutdown'); G.Camera.kick(0.25); }
    if (at(M.EMERG)) A.sfx('labAlarm');
    if (at(M.DOOR0)) A.sfx('labDoor');
    if (at(M.DOOR1)) G.Camera.kick(0.3);
    if (at(M.SIL)) A.sfx('psyHeart', { k: 0.5 });
    if (at(M.WALK0)) A.sfx('psyHum');
    for (const c of scene.caps) if (at(c.drain)) A.sfx('labDrain', { i: c.rank });
    for (const f of scene.frags) if (at(f.t0)) A.sfx('labClink');
    if (at(M.HAND)) { A.sfx('psyHand'); G.Camera.kick(0.3); }
    if (at(M.PUSH)) {
      A.sfx('psyPush'); G.Camera.kick(0.8);
      G.Game.flash('#d8c0ff', 0.28);
      FX.ring(C.x, C.y - 20, 12, 900, '#c9a6ff', 0.9, 6);
      FX.ring(C.x, C.y - 20, 20, 1100, '#7b5cff', 1.05, 4);
    }
    if (at(M.EYES)) { A.sfx('psyEyes'); G.Game.flash('#f2e6ff', 0.18); }
    // batimentos entre o empurrão e os olhos
    const beat = x => at(x);
    if (beat(M.PUSH_END + 0.5) || beat(M.PUSH_END + 1.25) || beat(M.EYES + 0.9)) A.sfx('psyHeart', { k: 1 });
    if (at(M.SURGE)) A.sfx('psySwell');
    if (at(M.WAVE)) {
      A.sfx('psyWave'); G.Camera.kick(1.1);
      G.Game.flash('#e6d4ff', 0.3);
      FX.ring(C.x, C.y, 20, 1500, '#cdb0ff', 1.6, 7);
      FX.ring(C.x, C.y, 10, 1300, '#8a5ad0', 1.5, 4);
      A.sfx('glassRattle');
    }
    if (at(M.FALL)) {
      A.sfx('labFall'); G.Camera.kick(1.15);
      G.Game.flash('#e6d4ff', 0.22);
      for (const f of scene.frags) {
        if (!G.Camera.sees(f.hover.x, f.hover.y, 200)) continue;
        FX.burst(f.hover.x, f.hover.y, '#8e9ab8', 3, 120);
        for (let k = 0; k < 2; k++) FX.px(f.hover.x, f.hover.y, '#4a5470', { vx: G.U.rand(-40, 40), vy: G.U.rand(-60, -10), life: 0.9, grav: 40, drag: 0.96, size: 2 });
      }
      FX.ring(C.x, C.y, 10, 700, '#9a86d8', 0.6, 5);
    }
    // faíscas nas pontas dos cabos erguidos
    if (L > M.WALK0 && L < M.FALL) {
      for (const c of scene.cabs) {
        if (Math.random() < dt * 4) {
          const e = MSEG * 3, k = cableState(c, L, c.pts);
          if (k > 0.5) FX.px(c.pts[e], c.pts[e + 1] - c.pts[e + 2], Math.random() < 0.5 ? '#9ff4f0' : '#ffffff', { vx: G.U.rand(-60, 60), vy: G.U.rand(-80, -10), life: 0.3, grav: 260, size: 1 });
        }
      }
    }
    // poeira e estilhaços que sobem do chão
    if (L >= M.SURGE && L < M.WAVE + 0.3) {
      const n = Math.random() < dt * 50 ? 1 : 0;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * TAU, rr = G.U.rand(30, 520);
        const x = C.x + Math.cos(a) * rr, y = C.y + Math.sin(a) * rr * 0.55;
        FX.px(x, y, Math.random() < 0.35 ? '#cdb0ff' : '#8a96b0', { vx: G.U.rand(-12, 12), vy: G.U.rand(-90, -30), life: G.U.rand(0.7, 1.4), grav: -20, drag: 0.98, size: Math.random() < 0.3 ? 2 : 1 });
      }
    }
    // aura: faíscas subindo ao redor do corpo
    if (L >= M.WALK0 && L < M.BACK + 0.6 && Math.random() < dt * (L >= M.SURGE ? 40 : 14)) {
      const m = mewPose(L);
      FX.px(m.x + G.U.rand(-34, 34), m.y - m.z - G.U.rand(0, 90), Math.random() < 0.5 ? '#cdb0ff' : '#8a5ad0', { vx: G.U.rand(-10, 10), vy: G.U.rand(-60, -20), life: G.U.rand(0.5, 0.9), drag: 0.97, size: Math.random() < 0.25 ? 2 : 1 });
    }
    // drenagem: faíscas saindo das cápsulas
    for (const c of scene.caps) {
      if (L > c.drain && L < c.drain + 0.8 && Math.random() < dt * 30) {
        const p = capPos(scene.caps.indexOf(c));
        FX.px(p.x + G.U.rand(-14, 14), p.y - G.U.rand(10, 100), '#7ae8ec', { vx: G.U.rand(-20, 20), vy: G.U.rand(-40, -5), life: 0.35, size: 1 });
      }
    }
  }

  function camTarget(L) {
    if (!C) return { x: 0, y: 0, zoom: 1 };
    const m = mewPose(L);
    let x = C.x, y = C.y, zoom = 1;
    if (L < M.OFF) { x = lerp(C.x - 230, C.x + 230, smooth(L / M.OFF)); y = C.y - 600; }
    else if (L < M.WALK0) {
      const k = smooth((L - M.OFF) / 1.0);
      x = lerp(C.x + 230, C.x, k); y = C.y - 600;
    } else if (L < M.WALK1 + 0.3) {
      x = lerp(C.x, m.x, 0.6); y = m.y + 140 + (L - M.WALK0) * 4;
      y = Math.min(y, C.y - 30);
    } else if (L < M.EYES) { x = C.x; y = C.y - 30; zoom = 1.04; }
    else if (L < M.SURGE) {
      const k = smooth((L - M.EYES) / 0.55);
      x = C.x; y = lerp(C.y - 30, C.y - 62, k); zoom = lerp(1.04, 1.32, k);
    } else if (L < M.WAVE) {
      x = C.x; y = C.y - 58; zoom = 1.32 + 0.04 * Math.sin((L - M.SURGE) * 2);
    } else if (L < M.LOWER) {
      const k = smooth((L - M.WAVE) / 1.2);
      x = C.x; y = lerp(C.y - 58, C.y - 20, k); zoom = lerp(1.32, 1.1, k);
    } else if (L < M.BACK) {
      x = C.x; y = C.y - 20; zoom = 1.1;
    } else {
      const k = smooth((L - M.BACK) / (M.END - M.BACK));
      x = C.x; y = lerp(C.y - 20, C.y + 48, k); zoom = lerp(1.1, 1, k);
    }
    return { x, y, zoom };
  }

  function bars(L) {
    if (L < M.DOOR0 + 0.5) return 0;
    const inn = clamp((L - M.DOOR0 - 0.5) / 0.8, 0, 1);
    const out = L >= M.BACK ? 1 - clamp((L - M.BACK) / 0.8, 0, 1) : 1;
    return inn * out;
  }

  /* ---- chamados pelo render do jogo ---- */
  function drawFloor(ctx) {
    if (!C || !scene) return;
    const L = Lt, F = floorOf(ts), t = performance.now() / 1000;
    nowT = t;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(F.canvas, Math.round(C.x - F.half), Math.round(C.y - F.half), F.GW * PX, F.GW * PX);
    // anéis: apagados, cintilam só no pulso; acendem com a energia psíquica
    for (let g = 0; g < GROUPS.length; g++) {
      let a = 0.05 + 0.04 * Math.sin(t * 0.9 + g);
      if (L >= 99) a = 0.38 + 0.12 * Math.sin(t * 1.6 - g * 0.8);
      else if (L >= M.HAND) {
        const dist = g < 2 ? 0 : (GROUPS[g].r0 + GROUPS[g].r1) / 2;
        const base = L < M.SURGE ? 0.12 : 0;
        const rise = L >= M.SURGE ? smooth((L - M.SURGE - (g < 2 ? 0 : g * 0.18)) / 0.7) : 0;
        a = Math.max(a, base, 0.85 * rise * (0.75 + 0.25 * Math.sin(t * 5 - g * 1.2)));
        if (L >= M.WAVE) {
          const dt2 = L - (M.WAVE + dist * ts / (ts * 12));
          if (dt2 > -0.05) a = Math.max(a, 1.0 * Math.exp(-Math.max(0, dt2) / 1.1));
        }
        if (L >= M.LOWER) a = lerp(a, 0.5 + 0.2 * Math.sin(t * 1.4 - g * 0.7), smooth((L - M.LOWER) / 1.2));
      }
      drawGlowGroup(ctx, F, C.x, C.y, g, a);
    }
    // onda psíquica sobre o piso
    if (L >= M.WAVE && L < M.WAVE + 2.0) {
      const R = (L - M.WAVE) * 900, k = 1 - smooth((L - M.WAVE) / 2.0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 * k;
      ctx.strokeStyle = '#b690ff'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.ellipse(C.x, C.y, R, R * 0.92, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.9 * k; ctx.strokeStyle = '#efe4ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(C.x, C.y, R, R * 0.92, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // pecas no chão: fragmentos caídos
    for (const f of scene.frags) {
      const st = fragState(f, L);
      if (st.state === 'rest') drawFrag(ctx, f, st);
    }
    // cabos deitados / erguidos
    for (const c of scene.cabs) drawCable(ctx, c, L);
    // porta e monitores
    ctx.save();
    drawScreens(ctx, L);
    drawDoor(ctx, L);
    ctx.restore();
  }

  let drawItems = null;
  function drawables() {
    if (!C || !scene) return [];
    if (!drawItems) {
      drawItems = { caps: [], frags: [], mew: { y: 0, draw: () => {} } };
    }
    const L = Lt, cam = G.Camera, t = performance.now() / 1000, out = [];
    for (let i = 0; i < NCAP; i++) {
      const p = capPos(i), c = scene.caps[i];
      if (!cam.sees(p.x, p.y - 60, 140)) continue;
      const lit = capLit(i, L);
      const shake = (L >= M.WAVE && L < M.WAVE + 2.2 && (c.v === 2 || c.v === 0)) ? 1.3 * (1 - (L - M.WAVE) / 2.2) : 0;
      out.push({ y: p.y, draw: ctx => drawCapsule(ctx, p.x, p.y, c.v, lit, t, shake, c.ph) });
    }
    for (const f of scene.frags) {
      const st = fragState(f, L);
      if (st.state === 'rest') continue;
      if (!cam.sees(st.x, st.y, 160)) continue;
      out.push({ y: st.y, draw: ctx => drawFrag(ctx, f, st) });
    }
    if (L < 99) {
      const m = mewPose(L);
      if (m.vis) out.push({ y: m.y + 3, draw: ctx => drawMew(ctx) });
    }
    return out;
  }

  /** Escuridão + luzes; depois, brilhos aditivos (olhos, aura, faíscas) por cima. */
  function drawLight(ctx, w, h) {
    if (!C || !scene || !G.MewFX) return;
    const L = Lt, cam = G.Camera;
    const lights = lightsOf(L, cam);
    G.MewFX.drawLighting(ctx, w, h, darkness(L), lights, cam, '#05061a');
    if (L >= 99) return;
    ctx.save();
    ctx.scale(cam.scale, cam.scale);
    cam.apply(ctx);
    ctx.globalCompositeOperation = 'lighter';
    const t = performance.now() / 1000;
    const m = mewPose(L);
    // brilho do corpo
    if (m.vis) {
      const cx = m.x, cy = m.y - m.z - 44, A = m.aura;
      const rr = 70 + 60 * A;
      const gg = ctx.createRadialGradient(cx, cy, 6, cx, cy, rr);
      gg.addColorStop(0, `rgba(210,170,255,${0.35 * A})`); gg.addColorStop(1, 'rgba(110,50,200,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * 1.15, 0, 0, TAU); ctx.fill();
      // mãos
      if (L >= M.HAND && L < M.LOWER + 0.5) {
        const hp = clamp((L - M.HAND) / 0.4, 0, 1) * (L >= M.PUSH && L < M.PUSH + 0.35 ? 1.7 : 1);
        for (const sg of [-1, 1]) {
          const hx = cx + sg * 52, hy = cy + 6;
          const g2 = ctx.createRadialGradient(hx, hy, 1, hx, hy, 30 * hp);
          g2.addColorStop(0, `rgba(255,240,255,${0.85 * hp})`); g2.addColorStop(1, 'rgba(160,100,255,0)');
          ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(hx, hy, 30 * hp, 0, TAU); ctx.fill();
        }
      }
      // olhos
      if (m.eyes > 0.02) {
        const e = m.eyes * (0.85 + 0.15 * Math.sin(t * 9));
        const ey = m.y - m.z + EYE.dy * 1;
        for (const sx of [-1, 1]) {
          const ex = m.x + sx * 7 + EYE.dx;
          ctx.fillStyle = `rgba(255,255,255,${e})`; ctx.fillRect(sn(ex - 2), sn(ey), 4 * PX / 2 + 2, PX);
          ctx.fillStyle = `rgba(190,120,255,${e * 0.8})`; ctx.fillRect(sn(ex - 6), sn(ey), 12 * PX / 2 + 2, PX);
        }
        const fl = ctx.createLinearGradient(m.x - 90, ey, m.x + 90, ey);
        fl.addColorStop(0, 'rgba(170,110,255,0)'); fl.addColorStop(0.5, `rgba(235,215,255,${0.7 * e})`); fl.addColorStop(1, 'rgba(170,110,255,0)');
        ctx.fillStyle = fl; ctx.fillRect(m.x - 90, ey - 1, 180, 3);
      }
    }
    // faíscas de energia: das cápsulas ao Mewtwo
    for (const wp of scene.wisps) {
      const c = scene.caps[wp.cap], t0 = c.drain + wp.off;
      const u = (L - t0) / 0.9;
      if (u < 0 || u > 1) continue;
      const p = capPos(wp.cap);
      const tgt = L < M.WALK1 ? mewPath(L) : { x: C.x, y: C.y };
      const e = u * u * (3 - 2 * u);
      const cx = lerp(p.x, tgt.x, e) + Math.sin(e * Math.PI) * wp.curve;
      const cy = lerp(p.y - 70, tgt.y - 70, e) - Math.sin(e * Math.PI) * 50;
      ctx.globalAlpha = Math.sin(u * Math.PI);
      ctx.fillStyle = '#7ae8ec'; ctx.fillRect(sn(cx), sn(cy), PX * 2, PX * 2);
      ctx.fillStyle = '#cdb0ff'; ctx.fillRect(sn(cx - PX), sn(cy + PX), PX, PX);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sn(cx), sn(cy), PX, PX);
    }
    ctx.restore();
    // compressão do ar: vinheta que se fecha e linhas que convergem
    if (L >= M.SURGE && L < M.WAVE) {
      const k = smooth((L - M.SURGE) / (M.WAVE - M.SURGE));
      const sx = (C.x - cam.left()) * cam.scale, sy = (C.y - 40 - cam.top()) * cam.scale;
      const rg = ctx.createRadialGradient(sx, sy, Math.min(w, h) * (0.5 - 0.22 * k), sx, sy, Math.max(w, h) * 0.8);
      rg.addColorStop(0, 'rgba(10,4,30,0)'); rg.addColorStop(1, `rgba(10,4,30,${0.5 * k})`);
      ctx.save(); ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.18 * k; ctx.strokeStyle = '#cdb0ff'; ctx.lineWidth = 1;
      for (let i = 0; i < 28; i++) {
        const a = hash(i, 3, 91) * TAU, r0 = Math.max(w, h) * (0.62 - ((t * 0.7 + hash(i, 4, 91)) % 1) * 0.45), r1 = r0 - 40 - 50 * hash(i, 5, 91);
        ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0 * 0.7); ctx.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1 * 0.7); ctx.stroke();
      }
      ctx.restore();
    }
  }

  return {
    M, marks, prepare, prepareSteps, start, stop, setLocal, final, tick, camTarget, bars,
    drawFloor, drawables, drawLight, mewPose, drawCapsule, drawFrag, fragSpr: () => { if (!fragSprites) buildFrags(); return fragSprites; },
    get active() { return !!C; },
    get center() { return C; }
  };
})();
