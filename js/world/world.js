/* ============ world.js — arena abierta infinita con obstáculos ============
 *
 * Terreno por tile, determinista (ruido de valor con semilla):
 *   floor   suelo (con manchas de tierra)
 *   wall    formaciones rocosas: bloquean a quien camina y a los proyectiles
 *   liquid  agua (ralentiza) o lava en el volcán (quema)
 *
 * Objetos del escenario (props), dibujados ordenados por Y con las entidades:
 *   tree    bloquea, indestructible (cobertura)
 *   rock    bloquea, se rompe; puede soltar experiencia, monedas o bayas
 *   chest   bloquea, se rompe; suelta un buen botín
 *   grass   hierba alta, no bloquea; se corta con cualquier ataque
 *   altar   altar de poder: al tocarlo da un poder temporal (una vez)
 *   spring  manantial: cura mientras estás encima; se agota y se recarga
 *   bigchest cofre con candado: se abre quedándote al lado unos segundos
 *   trap    trampa (veneno, pegajosa, explosiva): salta al pisarla, también
 *           con los enemigos
 *   (la lógica de los interactivos está en systems/interact.js)
 *
 * Grieta: setArena() convierte una zona lejana del mapa en una arena redonda
 * cerrada por paredes, donde se lucha contra un legendario (systems/rift.js).
 *
 * Los Pokémon voladores, los fantasma y los jefes ignoran el terreno.
 *
 * Coordenadas: (x, y) de una entidad = sus PIES, en el plano del suelo.
 * Los chunks se separan en DATOS (baratos, siempre) e IMAGEN (horneada a
 * resolución de arte y sólo para los visibles).
 */
G.World = (() => {
  const T = G.Tiles.T;                     // px de arte por tile
  const N = 16;                            // tiles por chunk
  const TS = T * G.Sprites.PX;             // tamaño de tile en mundo (32)
  const CW = N * TS;                       // tamaño de chunk en mundo (512)
  const FLOOR = 0, WALL = 1, LIQUID = 2;
  const KIND = ['floor', 'wall', 'liquid'];

  let seed = 1, biome = 0;
  let arena = null;                        // { tx, ty, r } en tiles
  const data = new Map();                  // "cx,cy" -> datos del chunk
  let images = new Map();                  // "cx,cy" -> canvas horneado
  // Cambio de bioma: durante FADE segundos se funde la paleta vieja con la nueva.
  const FADE = 2.6;
  let fade = null;                         // { from, images, t }
  const MAX_IMAGES = 48, MAX_DATA = 400;
  const broken = new Set();                // props destruidos: "tx,ty"
  let nextPropId = 1;
  let baked = 0;                           // paintChunk deste quadro
  let bakeCap = 2;                         // 2, ou 1 se o quadro anterior passou de 12 ms
  let prevCamX = null, prevCamY = null;
  const chunkBuf = [];

  // ---------------- ruido ----------------

  const H = (x, y, s) => G.U.hash(x, y, s);

  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = H(xi, yi, s), b = H(xi + 1, yi, s), c = H(xi, yi + 1, s), d = H(xi + 1, yi + 1, s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.65 + vnoise(x * 2.13 + 17, y * 2.13 - 9, s + 1) * 0.35;

  /** Terreno "puro" de un tile (sin caché). */
  function arenaDist(tx, ty) { return arena ? Math.hypot(tx - arena.tx, ty - arena.ty) : Infinity; }

  /* Poças da arena do Rayquaza (tiles relativos ao centro). Esquerda lava, direita água. */
  const SKY_LAVA = [
    { x: -6.25, y: 0.25, rx: 2.5, ry: 1.2 },
    { x: -9.4, y: 2.2, rx: 1.1, ry: 0.55 },
    { x: -4.1, y: 4.1, rx: 1.25, ry: 0.6 },
    { x: -7.8, y: -4.1, rx: 0.9, ry: 0.45 }
  ];
  const SKY_LAKES = [
    { x: 6.25, y: 0.25, rx: 2.7, ry: 1.3 },
    { x: 9.1, y: 2.5, rx: 1.2, ry: 0.55 },
    { x: 4.4, y: 4.4, rx: 1.0, ry: 0.5 },
    { x: 7.5, y: -3.75, rx: 0.95, ry: 0.45 }
  ];
  function inSkyPool(lx, ly) {
    if (Math.abs(lx) <= 1) return false;
    const list = lx < 0 ? SKY_LAVA : SKY_LAKES;
    for (const p of list) {
      const dx = (lx - p.x) / p.rx, dy = (ly - p.y) / p.ry;
      if (dx * dx + dy * dy <= 1) return true;
    }
    return false;
  }

  /**
   * Pasillo libre de la arena: donde aparecéis (sur) y el legendario (norte).
   * Con `clear` en el tema, además un claro donde aterriza Arceus (5 al norte).
   */
  function arenaSafe(tx, ty) {
    const lx = tx - arena.tx, ly = ty - arena.ty;
    return (Math.abs(lx) <= 2 && ly >= -6 && ly <= 5) || Math.hypot(lx, ly) < 2.5 ||
           (arena.th.clear > 0 && Math.hypot(lx, ly + 5) < arena.th.clear);
  }

  function terrainRaw(tx, ty) {
    const ad = arenaDist(tx, ty);
    if (ad < arena_outer()) {
      if (ad >= arena.r) return WALL;
      const th = arena.th;
      const lx = tx - arena.tx, ly = ty - arena.ty;
      // `lake` no tema: água no centro; ganha do corredor seguro (arenaSafe).
      if (th.lake && ad < th.lake) return LIQUID;
      if (th.split && inSkyPool(tx - arena.tx, ty - arena.ty)) return LIQUID;
      // Zapdos: plataforma de pedra com quatro colunas quebradas. Os sulcos só importam na luta (alta tensão).
      if (th.layout === 'zapdos' && ad < arena.r) {
        const pillars = (G.RiftBoss && G.RiftBoss.pillarTiles) ? G.RiftBoss.pillarTiles() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Moltres: basalto, fosso de lava, raios diagonais e pontes. Antes do corredor seguro.
      if (th.layout === 'moltres' && ad < arena.r - 0.5) {
        const cell = (G.RiftBoss && G.RiftBoss.moltresCell) ? G.RiftBoss.moltresCell(lx, ly) : 'floor';
        if (cell === 'wall') return WALL;
        if (cell === 'liquid') return LIQUID;
        return FLOOR;
      }
      if (th.layout === 'articuno' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.articunoPillars) ? G.RiftBoss.articunoPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Lugia: santuário de pedra no mar. Anel de rocha na borda, quatro pilares quebrados (G.SeaFX) e a bacia central (`lake`).
      if (th.layout === 'sea' && ad < arena.r - 0.5) {
        if (ad >= arena.r - 1.5) return WALL;
        const pillars = (G.SeaFX && G.SeaFX.pillarTiles) ? G.SeaFX.pillarTiles() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Cresselia: lago raso e espelhado. Junco/água funda na borda e quatro cristais 2×2 (G.CresseliaFX desenha).
      if (th.layout === 'moon' && ad < arena.r - 0.5) {
        if (ad >= arena.r - 1.5) return WALL;
        const pillars = (G.CresseliaFX && G.CresseliaFX.pillarTiles) ? G.CresseliaFX.pillarTiles() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Suicune (evento): lago congelado. Margem de neve na borda e seis pilares de gelo 2×2 (G.AuroraLakeFX desenha).
      if (th.layout === 'aurora' && ad < arena.r - 0.5) {
        if (ad >= arena.r - 1.5) return WALL;
        const pillars = (G.AuroraLakeFX && G.AuroraLakeFX.pillarTiles) ? G.AuroraLakeFX.pillarTiles() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Delibird Gigamax (Run de Natal): praça nevada. Banco de neve na borda; tronco do pinheiro (3×2) e
      // quatro postes (1 tile) bloqueiam. O desenho todo vem de G.XmasPlazaFX.
      if (th.layout === 'xmas' && ad < arena.r - 0.5) {
        if (ad >= arena.r - 1.5) return WALL;
        if (G.XmasPlazaFX && G.XmasPlazaFX.isWall && G.XmasPlazaFX.isWall(lx, ly)) return WALL;
        return FLOOR;
      }
      // Arceus: plataforma lisa e vazia, sem cobertura; o anel externo é o vazio (G.GenesisFX desenha tudo).
      if (th.layout === 'genesis' && ad < arena.r - 0.5) {
        if (ad >= arena.r - 1.5) return WALL;
        return FLOOR;
      }
      // Rayquaza vs. Deoxys: plataforma circular do observatório; anel de metal na borda, resto liso (G.SkyFX desenha).
      if (th.layout === 'sky' && ad < arena.r - 0.5) {
        if (ad >= arena.r - 1.5) return WALL;
        return FLOOR;
      }
      // Mewtwo: laboratório de piso liso; o desenho vem de G.LabFX.
      if (th.layout === 'lab' && ad < arena.r - 0.5) return FLOOR;
      // Mew: chão limpo, quatro pilares e cristais fixos. A fase 2 dispara dos cristais; a fase 3 corta a onda neles.
      if (th.layout === 'mew' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.mewPillars) ? G.RiftBoss.mewPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Celebi: clareira de pedra antiga e quatro pilares; a vegetação da entrada é só visual.
      if (th.layout === 'celebi' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.celebiPillars) ? G.RiftBoss.celebiPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Entei: chão de basalto limpo e um anel de pedras 2×2 onde ele salta.
      if (th.layout === 'entei' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.enteiPillars) ? G.RiftBoss.enteiPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Raikou: platô liso e sete monólitos 2×2 que servem de cobertura.
      if (th.layout === 'raikou' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.raikouPillars) ? G.RiftBoss.raikouPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Suicune: praça lunar limpa e seis colunas 2×2 de cobertura.
      if (th.layout === 'suicune' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.suicunePillars) ? G.RiftBoss.suicunePillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Kyogre: plataforma de pedra no meio do oceano e quatro blocos 2×2 de cobertura (um por ponto cardeal).
      if (th.layout === 'kyogre' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.kyogrePillars) ? G.RiftBoss.kyogrePillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Groudon: cratera de basalto e quatro dentes de pedra 2×2 nas diagonais.
      if (th.layout === 'groudon' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.groudonPillars) ? G.RiftBoss.groudonPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Regirock: câmara de arenito e quatro colunas quebradas 2×2 de cobertura.
      if (th.layout === 'regirock' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.regirockPillars) ? G.RiftBoss.regirockPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Regice: câmara de gelo e quatro cristais grandes 2×2 de cobertura.
      if (th.layout === 'regice' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.regicePillars) ? G.RiftBoss.regicePillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Registeel: tumba de aço e quatro pedestais baixos 2×2 de cobertura.
      if (th.layout === 'registeel' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.registeelPillars) ? G.RiftBoss.registeelPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Latios e Latias: praça de pedra e quatro bases com lanterna 2×2 de cobertura (a fonte é baixa e se pisa).
      if (th.layout === 'lati' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.latiPillars) ? G.RiftBoss.latiPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Jirachi: palco de festival e quatro pilhas de caixas 2×2 de cobertura.
      if (th.layout === 'jirachi' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.jirachiPillars) ? G.RiftBoss.jirachiPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Xerneas: clareira das quatro estações e quatro tocos de árvore 2×2 de cobertura (o arco é só visual).
      if (th.layout === 'xerneas' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.xerneasPillars) ? G.RiftBoss.xerneasPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Yveltal: lago-espelho raso e quatro rochas baixas 2×2 de cobertura.
      if (th.layout === 'yveltal' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.yveltalPillars) ? G.RiftBoss.yveltalPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Dialga: disco de pedra lisa e quatro rochas baixas 2×2 de cobertura (rio e cascata são só visuais).
      if (th.layout === 'dialga' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.dialgaPillars) ? G.RiftBoss.dialgaPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Palkia: plataforma de pedra branca e quatro estelas 2×2 de cobertura (o vazio e as janelas são só visuais).
      if (th.layout === 'palkia' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.palkiaPillars) ? G.RiftBoss.palkiaPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Regigigas: plataforma lisa e três pilares 2×2 de cobertura (rocha, aço, gelo); o vazio e os arcos são só visuais.
      if (th.layout === 'regigigas' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.regigigasPillars) ? G.RiftBoss.regigigasPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Giratina: plataforma de obsidiana e quatro colunas quebradas 2×2 de cobertura (céu, ruínas e cópia invertida são só visuais).
      if (th.layout === 'giratina' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.giratinaPillars) ? G.RiftBoss.giratinaPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      // Ho-Oh: altar liso e sete estelas-prisma 2×2 de cobertura.
      if (th.layout === 'hooh' && ad < arena.r - 0.5) {
        const pillars = (G.RiftBoss && G.RiftBoss.hoohPillars) ? G.RiftBoss.hoohPillars() : [];
        for (const [px, py] of pillars) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return WALL;
        }
        return FLOOR;
      }
      if (arenaSafe(tx, ty)) return FLOOR;
      // Columnas de 2×2 (cobertura) y charcos según el tipo de la arena.
      if (th.pillars && ad < arena.r - 2 && H(tx >> 1, ty >> 1, seed + 31 + arena.tx) < th.pillars) return WALL;
      if (th.pools && ad < arena.r - 1.5 && fbm(tx / 3.2, ty / 3.2, seed + 37 + arena.tx) < th.pools) return LIQUID;
      return FLOOR;
    }
    const d = Math.hypot(tx, ty);
    if (d < 9) return FLOOR;                          // claro inicial
    const ramp = G.U.clamp((d - 9) / 8, 0, 1);       // aparición suave
    if (fbm(tx / 13, ty / 13, seed + 101) < 0.04 + 0.23 * ramp) return LIQUID;
    if (fbm(tx / 8, ty / 8, seed + 202) > 1 - 0.27 * ramp) return WALL;
    return FLOOR;
  }

  // ---------------- datos de chunk ----------------

  // Índice local de un tile dentro de su chunk (N=16): numérico, sin crear cadenas "tx,ty" en cada consulta
  // (terreno y props se consultan miles de veces por fotograma: choques, IA, caminos, proyectiles).
  const pk = (tx, ty) => ((ty & 15) << 4) | (tx & 15);
  // Último chunk consultado: casi todas las consultas seguidas caen en el mismo.
  let lcx = NaN, lcy = NaN, lc = null;
  const dropLast = () => { lcx = lcy = NaN; lc = null; };
  function chunkAt(cx, cy) {
    if (cx === lcx && cy === lcy && lc) return lc;
    const c = data.get(cx + ',' + cy) || chunkData(cx, cy);
    lcx = cx; lcy = cy; lc = c;
    return c;
  }
  function chunkData(cx, cy) {
    const k = cx + ',' + cy;
    let c = data.get(k);
    if (c) return c;

    c = { cx, cy, terr: new Uint8Array(N * N),
          props: [], propAt: new Map(), liquids: [] };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const tx = cx * N + i, ty = cy * N + j;
      const t = terrainRaw(tx, ty);
      c.terr[j * N + i] = t;
      if (t === LIQUID) c.liquids.push(tx, ty);
    }
    if (data.size > MAX_DATA) { data.delete(data.keys().next().value); dropLast(); }
    data.set(k, c);
    placeProps(c);
    return c;
  }

  function terrainAt(tx, ty) {
    const cx = Math.floor(tx / N), cy = Math.floor(ty / N);
    const c = chunkAt(cx, cy);
    return c.terr[(ty - cy * N) * N + (tx - cx * N)];
  }

  const arena_outer = () => (arena ? arena.r + 7 : 0);

  function placeProps(c) {
    // Natal (G.Xmas): vila no spawn + vinhetas; os tiles que elas tomam ficam sem props comuns.
    const xm = G.Xmas && G.Xmas.on() ? G.Xmas : null;
    if (xm) {
      const open = (tx, ty) => terrainRaw(tx, ty) === FLOOR && arenaDist(tx, ty) >= arena_outer() + 2;
      for (const e of xm.place(c.cx, c.cy, N, seed, open)) {
        const p = makeProp('xmas', e.tx, e.ty, e.v);
        p.xk = e.k; p.ox = e.ox; p.r = e.r; p.solid = e.solid; p.hidden = e.hidden;
        c.props.push(p);
        if (p.solid) c.propAt.set(pk(e.tx, e.ty), p);
      }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (c.terr[j * N + i] !== FLOOR) continue;
      const tx = c.cx * N + i, ty = c.cy * N + j;
      if (Math.hypot(tx, ty) < 7) continue;
      if (broken.has(tx + ',' + ty)) continue;
      if (xm && xm.taken(tx, ty, seed)) continue;

      // Necesita suelo alrededor para no pegarse a paredes / agua.
      let open = true;
      for (let b = -1; b <= 1 && open; b++) for (let a = -1; a <= 1; a++)
        if (terrainRaw(tx + a, ty + b) !== FLOOR) { open = false; break; }

      // Dentro de la arena: la decoración de su tipo (y nada en el pasillo).
      const ad = arenaDist(tx, ty);
      if (ad < arena_outer() + 2) {
        if (!arena || ad >= arena.r - 1.2 || arenaSafe(tx, ty)) continue;
        const pr = arena.th.props, hh = H(tx, ty, seed + 777);
        let at = null;
        if (open && hh < (pr.tree || 0)) at = 'tree';
        else if (open && hh < (pr.tree || 0) + (pr.rock || 0)) at = 'rock';
        else if (hh > 1 - (pr.grass || 0)) at = 'grass';
        if (at) { const p = makeProp(at, tx, ty); c.props.push(p); if (p.solid) c.propAt.set(pk(tx, ty), p); }
        continue;
      }

      const h = H(tx, ty, seed + 404);
      const grove = fbm(tx / 10, ty / 10, seed + 505) > 0.6;
      let type = null, kind = 0;
      // Interactivos (raros), lejos del claro del principio.
      const hs = H(tx, ty, seed + 909);
      const trapHi = (biome < G.Tiles.ARENA && biome % 3 === 0) ? 0.0055 : 0.0032;
      if (open && Math.hypot(tx, ty) > 12 && hs < trapHi) {
        type = hs < 0.0004 ? 'altar' : hs < 0.0008 ? 'spring' : hs < 0.0011 ? 'bigchest' : 'trap';
        kind = Math.floor(H(tx, ty, seed + 910) * (type === 'altar' ? 4 : 3));
      }
      if (type) { /* ya elegido */ }
      else if (open && h < (grove ? 0.07 : 0.006)) type = 'tree';
      else if (open && h > 0.992) type = 'rock';
      else if (open && h > 0.985 && h <= 0.992 && H(tx, ty, seed + 606) < 0.07 * ((G.Trainer.run && G.Trainer.run.chestMul) || 1)) type = 'chest';
      else if (fbm(tx / 5, ty / 5, seed + 707) > 0.66 && H(tx, ty, seed + 808) < 0.75) type = 'grass';
      if (!type) continue;

      const p = makeProp(type, tx, ty, kind);
      c.props.push(p);
      if (p.solid) c.propAt.set(pk(tx, ty), p);
    }
    if (arena && arena.th && arena.th.layout === 'mew' && G.RiftBoss && G.RiftBoss.mewCrystals) {
      for (const [lx, ly] of G.RiftBoss.mewCrystals()) {
        const tx = arena.tx + lx, ty = arena.ty + ly;
        if (Math.floor(tx / N) !== c.cx || Math.floor(ty / N) !== c.cy) continue;
        const key = tx + ',' + ty;
        if (c.propAt.has(pk(tx, ty)) || broken.has(key)) continue;
        const crystal = makeProp('tree', tx, ty);
        c.props.push(crystal);
        c.propAt.set(pk(tx, ty), crystal);
      }
    }
  }

  const PROP = {
    tree:  { solid: true,  hp: Infinity, r: 13 },
    rock:  { solid: true,  hp: 34,       r: 12 },
    chest: { solid: true,  hp: 22,       r: 12 },
    grass: { solid: false, hp: 1,        r: 14 },
    altar:    { solid: true,  hp: Infinity, r: 9 },
    spring:   { solid: false, hp: Infinity, r: 22, flat: true },
    bigchest: { solid: true,  hp: Infinity, r: 14 },
    trap:     { solid: false, hp: Infinity, r: 9, flat: true },
    xmas:     { solid: false, hp: Infinity, r: 8 }      // enfeite de Natal (G.Xmas): sólido/raio vêm do enfeite
  };
  const SPECIAL = new Set(['altar', 'spring', 'bigchest', 'trap']);

  function makeProp(type, tx, ty, kind = 0) {
    const d = PROP[type];
    return {
      id: nextPropId++, type, tx, ty, kind,
      x: tx * TS + TS / 2, y: ty * TS + TS - 4,
      r: d.r, hp: d.hp, maxHp: d.hp, solid: d.solid, flat: !!d.flat,
      destructible: d.hp !== Infinity, flash: 0,
      wiggle: H(tx, ty, 9) * 6.28,
      used: false, charge: 1, open: 0          // altar / manantial / cofre con candado
    };
  }

  // ---------------- consultas ----------------

  const tileOf = v => Math.floor(v / TS);

  function kindAt(x, y) { return KIND[terrainAt(tileOf(x), tileOf(y))]; }
  function isWall(x, y) { return terrainAt(tileOf(x), tileOf(y)) === WALL; }
  function isLiquid(x, y) { return terrainAt(tileOf(x), tileOf(y)) === LIQUID; }
  function liquidKind() { return G.Tiles.BIOMES[biome].liquid; }
  function liquidKindAt(tx, ty) {
    const B = G.Tiles.BIOMES[biome];
    if (B.split && arena) return tx < arena.tx ? (B.liquidL || 'lava') : (B.liquidR || 'water');
    return B.liquid;
  }

  /**
   * Efecto del charco actual sobre un Pokémon de estos tipos:
   *   { slow, dmg, every, color, slide }  (dmg en % de vida máxima)
   * Los de su tipo no sufren el suyo (Fuego en lava, Veneno en veneno...).
   */
  const LIQ = {
    water: { slow: 0.6, immune: ['water'] },     // los de tipo agua nadan sin frenarse
    swamp: { slow: 0.45, immune: ['water'] },
    lava:   { dmg: 0.06, flat: 5, every: 0.5, color: '#ff8a3d', immune: ['fire'] },
    poison: { dmg: 0.035, flat: 3, every: 0.5, color: '#c86bdc', immune: ['poison', 'steel'] },
    spark:  { dmg: 0.045, flat: 4, every: 0.7, color: '#ffe14d', immune: ['electric', 'ground'] },
    ice:    { slide: true, immune: ['ice'] }
  };
  function liquidEffect(types, x, y) {
    const kind = (x != null && y != null) ? liquidKindAt(tileOf(x), tileOf(y)) : liquidKind();
    const e = LIQ[kind] || LIQ.water;
    if (e.immune && types && types.some(t => e.immune.includes(t))) return {};
    return e;
  }

  function propAtTile(tx, ty) {
    const cx = Math.floor(tx / N), cy = Math.floor(ty / N);
    const c = chunkAt(cx, cy);
    return c.propAt.get(pk(tx, ty)) || null;
  }

  /** ¿Se puede pasar por esta casilla andando? (pathing.js) */
  function walkable(tx, ty) {
    const t = terrainAt(tx, ty);
    if (t === WALL) return false;
    if (t === LIQUID && (LIQ[liquidKindAt(tx, ty)] || {}).dmg) return false;   // lava, veneno, descarga
    const p = propAtTile(tx, ty);
    return !(p && p.solid);
  }

  /** ¿Hay sitio para que algo de radio r esté aquí? */
  function isFree(x, y, r = 12, allowLiquid = false) {
    const t0x = tileOf(x - r), t1x = tileOf(x + r), t0y = tileOf(y - r), t1y = tileOf(y + r);
    if (!(t1x - t0x < 400 && t1y - t0y < 400)) return false;     // radio absurdo/Infinity: sin bucle
    for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) {
      const t = terrainAt(tx, ty);
      if (t === WALL || (!allowLiquid && t === LIQUID)) return false;
      const p = propAtTile(tx, ty);
      if (p && G.U.dist2(x, y, p.x, p.y) < (r + p.r) ** 2) return false;
    }
    return true;
  }

  /** Objetos destructibles (incluida la hierba) que tocan un círculo. */
  function propsInCircle(x, y, r) {
    const out = [];
    const c0x = Math.floor((x - r) / CW), c1x = Math.floor((x + r) / CW);
    const c0y = Math.floor((y - r) / CW), c1y = Math.floor((y + r) / CW);
    if (!(c1x - c0x < 100 && c1y - c0y < 100)) return out;
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
      const c = chunkData(cx, cy);
      for (const p of c.props) {
        if (!p.destructible || p.hp <= 0) continue;
        if (G.U.dist2(x, y, p.x, p.y) <= (r + p.r) ** 2) out.push(p);
      }
    }
    return out;
  }

  /** Baúles pequeños intactos cerca (radar del entrenador; no el cofre con candado). */
  function chestsNear(x, y, r) {
    const out = [];
    const c0x = Math.floor((x - r) / CW), c1x = Math.floor((x + r) / CW);
    const c0y = Math.floor((y - r) / CW), c1y = Math.floor((y + r) / CW);
    if (!(c1x - c0x < 100 && c1y - c0y < 100)) return out;
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
      for (const p of chunkData(cx, cy).props) {
        if (p.type === 'chest' && p.hp > 0 && G.U.dist2(x, y, p.x, p.y) <= (r + p.r) ** 2) out.push(p);
      }
    }
    return out;
  }

  /** Objetos interactivos (altares, manantiales, cofres con candado, trampas) cerca. */
  function specialsNear(x, y, r) {
    const out = [];
    const c0x = Math.floor((x - r) / CW), c1x = Math.floor((x + r) / CW);
    const c0y = Math.floor((y - r) / CW), c1y = Math.floor((y + r) / CW);
    if (!(c1x - c0x < 100 && c1y - c0y < 100)) return out;
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
      for (const p of chunkData(cx, cy).props) {
        if (SPECIAL.has(p.type) && G.U.dist2(x, y, p.x, p.y) <= (r + p.r) ** 2) out.push(p);
      }
    }
    return out;
  }

  /** Roca o cofre más cercano (para apuntar cuando no hay enemigos). */
  function nearestBreakable(x, y, r) {
    let best = null, bd = r * r;
    for (const p of propsInCircle(x, y, r)) {
      if (!p.solid) continue;
      const d = G.U.dist2(x, y, p.x, p.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  /**
   * Empuja un círculo fuera de paredes y objetos sólidos (deslizando).
   * Devuelve true si ha chocado con algo.
   */
  function collide(e) {
    const r = e.r;
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      const t0x = tileOf(e.x - r), t1x = tileOf(e.x + r), t0y = tileOf(e.y - r), t1y = tileOf(e.y + r);
      if (!(t1x - t0x < 400 && t1y - t0y < 400)) return hit;
      for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) {
        if (terrainAt(tx, ty) === WALL) {
          // Punto más cercano de la caja del tile al centro del círculo.
          const bx0 = tx * TS, by0 = ty * TS, bx1 = bx0 + TS, by1 = by0 + TS;
          const qx = G.U.clamp(e.x, bx0, bx1), qy = G.U.clamp(e.y, by0, by1);
          let dx = e.x - qx, dy = e.y - qy;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r * r) continue;
          hit = true;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            e.x += dx / d * (r - d); e.y += dy / d * (r - d);
          } else {
            // Centro dentro de la caja: sal por el lado más cercano.
            const l = e.x - bx0, rr = bx1 - e.x, u = e.y - by0, b = by1 - e.y;
            const m = Math.min(l, rr, u, b);
            if (m === l) e.x = bx0 - r; else if (m === rr) e.x = bx1 + r;
            else if (m === u) e.y = by0 - r; else e.y = by1 + r;
          }
        }
        const p = propAtTile(tx, ty);
        if (p && p.solid) {
          const dx = e.x - p.x, dy = e.y - p.y;
          const min = r + p.r, d2 = dx * dx + dy * dy;
          if (d2 < min * min) {
            hit = true;
            const d = Math.sqrt(d2) || 0.01;
            e.x = p.x + dx / d * min; e.y = p.y + dy / d * min;
          }
        }
      }
    }
    return hit;
  }

  /** ¿Choca un proyectil aquí? Devuelve 'wall', el prop sólido, o null. */
  function projectileBlock(x, y, r) {
    const tx = tileOf(x), ty = tileOf(y);
    if (terrainAt(tx, ty) === WALL) return 'wall';
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const p = propAtTile(tx + a, ty + b);
      if (p && p.solid && G.U.dist2(x, y, p.x, p.y) < (r + p.r) ** 2) return p;
    }
    return null;
  }

  // ---------------- daño a objetos ----------------

  function damageProp(p, amount, color = '#fff') {
    if (!p.destructible || p.hp <= 0) return false;
    p.hp -= amount;
    p.flash = 0.08;
    if (p.type !== 'grass') G.FX.spark(p.x, p.y - 10, color, 0, -1, 3);
    if (p.hp <= 0) { destroyProp(p); return true; }
    return false;
  }

  /** Rompe el objeto de esa casilla (llega por la red en cooperativo). */
  function breakAt(tx, ty) {
    const k = tx + ',' + ty;
    if (broken.has(k)) return;
    const c = data.get(Math.floor(tx / N) + ',' + Math.floor(ty / N));
    const p = c && c.props.find(o => o.tx === tx && o.ty === ty);
    if (p) destroyProp(p, true); else broken.add(k);
  }

  function destroyProp(p, fromNet = false) {
    broken.add(p.tx + ',' + p.ty);
    if (G.Coop.active && !fromNet) G.Coop.propBroken(p);
    if (G.Watch && G.Watch.hosting && !fromNet) G.Watch.note(['pb', p.tx, p.ty]);
    const cx = Math.floor(p.tx / N), cy = Math.floor(p.ty / N);
    const c = data.get(cx + ',' + cy);
    if (c) {
      c.props.splice(c.props.indexOf(p), 1);
      c.propAt.delete(pk(p.tx, p.ty));
    }
    const B = G.Tiles.pal(biome);
    G.Audio.sfx(p.type === 'grass' ? 'grass' : p.type === 'chest' ? 'chest' : 'break');
    if (p.type === 'grass') {
      G.FX.burst(p.x, p.y - 6, B.grass[1], 6, 70);
      const r = Math.random();
      if (r < 0.05) G.Pickups.drop('heal', p.x, p.y);
      else if (r < 0.11) G.Pickups.drop('coin', p.x, p.y, 1);
      return;
    }
    if (p.type === 'rock') {
      G.FX.burst(p.x, p.y - 10, B.rock[1], 14, 140);
      G.FX.ring(p.x, p.y - 8, 4, 26, B.rock[2], 0.3, 3);
      const r = Math.random();
      if (r < 0.40) G.Pickups.dropXp(p.x, p.y, 6);
      if (r > 0.75) G.Pickups.drop('coin', p.x, p.y, 2);
      if (r > 0.94) G.Pickups.drop('heal', p.x + 8, p.y);
      return;
    }
    if (p.type === 'chest') {
      G.FX.burst(p.x, p.y - 10, '#f2c443', 22, 180);
      G.FX.ring(p.x, p.y - 8, 6, 46, '#f2c443', 0.45, 4);
      G.Camera.kick(0.25);
      const n = G.U.randInt(4, 7);
      for (let i = 0; i < n; i++) G.Pickups.drop('coin', p.x + G.U.rand(-14, 14), p.y + G.U.rand(-10, 10), 3);
      G.Pickups.drop(Math.random() < 0.5 ? 'heal' : 'magnet', p.x, p.y);
      G.Pickups.dropXp(p.x, p.y, 20);
      if (Math.random() < 0.08) G.Pickups.drop('item', p.x, p.y - 12, G.Items.roll());
      return;
    }
    if (p.type === 'bigchest') {
      // Botín grande: monedas, tickets y experiencia para subir un nivel.
      G.FX.burst(p.x, p.y - 12, '#f2c443', 34, 220);
      G.FX.ring(p.x, p.y - 8, 6, 80, '#f2c443', 0.6, 5);
      G.Camera.kick(0.4);
      for (let i = 0; i < 9; i++) G.Pickups.drop('coin', p.x + G.U.rand(-22, 22), p.y + G.U.rand(-14, 14), 4);
      const tk = G.U.randInt(1, 3);
      for (let i = 0; i < tk; i++) G.Pickups.drop('ticket', p.x + G.U.rand(-16, 16), p.y + G.U.rand(-10, 10), 1);
      if (Math.random() < 0.15) G.Pickups.drop('ticket10', p.x, p.y - 10, 1);
      if (Math.random() < 0.5) G.Pickups.drop('item', p.x + 14, p.y - 14, G.Items.roll());
      G.Pickups.dropXp(p.x, p.y, G.Game.levelXp());
      G.Progress.event('chest');
      return;
    }
    if (p.type === 'trap') G.Interact.trapEffect(p);
  }

  // ---------------- dibujo ----------------

  function chunkImage(cx, cy, bi = biome, cache = images) {
    const k = cx + ',' + cy;
    let img = cache.get(k);
    if (img) return img;
    if (baked >= bakeCap) return null;
    baked++;
    const at = (tx, ty) => {
      const t = terrainAt(tx, ty);
      // Entei: as pedras 2×2 bloqueiam, mas o desenho é um sprite próprio; o tile fica como chão.
      if (t === WALL && arena && arena.th && arena.th.layout === 'entei' && G.RiftBoss && G.RiftBoss.enteiPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.enteiPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'raikou' && G.RiftBoss && G.RiftBoss.raikouPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.raikouPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'mew' && G.RiftBoss && G.RiftBoss.mewPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.mewPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'celebi' && G.RiftBoss && G.RiftBoss.celebiPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.celebiPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'suicune' && G.RiftBoss && G.RiftBoss.suicunePillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.suicunePillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'kyogre' && G.RiftBoss && G.RiftBoss.kyogrePillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.kyogrePillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'groudon' && G.RiftBoss && G.RiftBoss.groudonPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.groudonPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'regirock' && G.RiftBoss && G.RiftBoss.regirockPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.regirockPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'regice' && G.RiftBoss && G.RiftBoss.regicePillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.regicePillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'registeel' && G.RiftBoss && G.RiftBoss.registeelPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.registeelPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'lati' && G.RiftBoss && G.RiftBoss.latiPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.latiPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'jirachi' && G.RiftBoss && G.RiftBoss.jirachiPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.jirachiPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'xerneas' && G.RiftBoss && G.RiftBoss.xerneasPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.xerneasPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'yveltal' && G.RiftBoss && G.RiftBoss.yveltalPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.yveltalPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'dialga' && G.RiftBoss && G.RiftBoss.dialgaPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.dialgaPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'palkia' && G.RiftBoss && G.RiftBoss.palkiaPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.palkiaPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'regigigas' && G.RiftBoss && G.RiftBoss.regigigasPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.regigigasPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'giratina' && G.RiftBoss && G.RiftBoss.giratinaPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.giratinaPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      if (t === WALL && arena && arena.th && arena.th.layout === 'hooh' && G.RiftBoss && G.RiftBoss.hoohPillars &&
          arenaDist(tx, ty) < arena.r - 0.5) {
        const lx = tx - arena.tx, ly = ty - arena.ty;
        for (const [px, py] of G.RiftBoss.hoohPillars()) {
          if (lx >= px && lx <= px + 1 && ly >= py && ly <= py + 1) return KIND[FLOOR];
        }
      }
      return KIND[t];
    };
    // Campo continuo de "tierra"; tiles.js lo muestrea en rejilla y lo
    // interpola por píxel para que las manchas tengan bordes orgánicos.
    const S = 6 * G.Tiles.T;
    const dirtField = (gx, gy) => fbm(gx / S, gy / S, seed + 303);
    img = G.Tiles.paintChunk(cx, cy, N, at, dirtField, bi, seed);
    if (cache.size > MAX_IMAGES) cache.delete(cache.keys().next().value);
    cache.set(k, img);
    return img;
  }

  /** 0..1 del fundido de bioma (suavizado), o null si no hay. */
  function fadeK() { if (!fade) return null; const x = Math.min(1, fade.t / FADE); return x * x * (3 - 2 * x); }

  function visibleChunks(cam, pad = 0) {
    chunkBuf.length = 0;
    const x0 = Math.floor((cam.left() - pad) / CW), x1 = Math.floor((cam.left() + cam.w + pad) / CW);
    const y0 = Math.floor((cam.top() - pad) / CW), y1 = Math.floor((cam.top() + cam.h + pad) / CW);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) chunkBuf.push([cx, cy]);
    const px = cam.x, py = cam.y;
    chunkBuf.sort((a, b) => {
      const ax = (a[0] + 0.5) * CW - px, ay = (a[1] + 0.5) * CW - py;
      const bx = (b[0] + 0.5) * CW - px, by = (b[1] + 0.5) * CW - py;
      return ax * ax + ay * ay - (bx * bx + by * by);
    });
    return chunkBuf;
  }

  /** Quadro anterior lento (mais de 12 ms) horneia só 1 chunk; senão 2. Nunca 0. */
  function noteFrame(sec) {
    if (!Number.isFinite(sec) || sec >= 0.25) { bakeCap = 2; return; }
    bakeCap = sec > 0.012 ? 1 : 2;
  }

  function fillChunk(ctx, cx, cy, bi) {
    ctx.fillStyle = G.Tiles.pal(bi).floor[0];
    ctx.fillRect(cx * CW, cy * CW, CW + 1, CW + 1);
  }

  function drawGround(ctx, cam) {
    ctx.imageSmoothingEnabled = false;
    baked = 0;
    const k = fadeK();
    for (const [cx, cy] of visibleChunks(cam)) {
      // +1 de solape: con escalas no enteras evita juntas entre chunks.
      if (k == null) {
        const img = chunkImage(cx, cy);
        if (img) ctx.drawImage(img, cx * CW, cy * CW, CW + 1, CW + 1);
        else fillChunk(ctx, cx, cy, biome);
        continue;
      }
      // Fundido: el bioma viejo debajo y el nuevo apareciendo encima.
      const old = chunkImage(cx, cy, fade.from, fade.images);
      if (old) ctx.drawImage(old, cx * CW, cy * CW, CW + 1, CW + 1);
      else fillChunk(ctx, cx, cy, fade.from);
      ctx.globalAlpha = k;
      const img = chunkImage(cx, cy);
      if (img) ctx.drawImage(img, cx * CW, cy * CW, CW + 1, CW + 1);
      else fillChunk(ctx, cx, cy, biome);
      ctx.globalAlpha = 1;
    }
    if (prevCamX != null && baked < bakeCap) {
      const dx = cam.x - prevCamX, dy = cam.y - prevCamY;
      const len2 = dx * dx + dy * dy;
      if (len2 >= 1) {
        const len = Math.sqrt(len2);
        const cx = Math.floor((cam.x + dx / len * CW) / CW);
        const cy = Math.floor((cam.y + dy / len * CW) / CW);
        if (!images.has(cx + ',' + cy)) chunkImage(cx, cy);
      }
    }
    prevCamX = cam.x; prevCamY = cam.y;
  }

  /** Brillos animados sobre el agua / burbujas de la lava (y del veneno y la electricidad). */
  function drawLiquid(ctx, cam, t) {
    if (G.Settings && G.Settings.fx === 0) return;
    const B = G.Tiles.pal(biome);
    const P = G.Sprites.PX;
    for (const [cx, cy] of visibleChunks(cam)) {
      const c = chunkData(cx, cy);
      for (let i = 0; i < c.liquids.length; i += 2) {
        const tx = c.liquids[i], ty = c.liquids[i + 1];
        const x = tx * TS, y = ty * TS;
        if (!cam.sees(x + TS / 2, y + TS / 2, TS)) continue;
        const kind = liquidKindAt(tx, ty);
        const lava = kind === 'lava' || kind === 'poison' || kind === 'spark';
        ctx.fillStyle = (B.split && tx >= (arena ? arena.tx : tx) && B.foamR) ? B.foamR : B.foam;
        const ph = H(tx, ty, 77) * 6.28;
        const k = (Math.sin(t * (lava ? 2.2 : 1.6) + ph) + 1) / 2;
        ctx.globalAlpha = lava ? 0.35 + k * 0.5 : k * 0.7;
        const sx = x + Math.floor(H(tx, ty, 78) * 12 + 2) * P;
        const sy = y + Math.floor(H(tx, ty, 79) * 12 + 2) * P;
        ctx.fillRect(sx + Math.round(k * 2) * P, sy, P * (lava ? 2 : 3), P);
        if (lava && k > 0.8) ctx.fillRect(sx, sy - P * 2, P, P);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Props visibles, para mezclarlos en el orden por Y con las entidades. */
  function visibleProps(cam) {
    const out = [];
    const hideOutside = !!(arena && arena.th && (arena.th.layout === 'moltres' || arena.th.layout === 'zapdos' || arena.th.layout === 'articuno' || arena.th.layout === 'mew' || arena.th.layout === 'lab' || arena.th.layout === 'sea' || arena.th.layout === 'kyogre' || arena.th.layout === 'groudon' || arena.th.layout === 'regirock' || arena.th.layout === 'regice' || arena.th.layout === 'registeel' || arena.th.layout === 'lati' || arena.th.layout === 'jirachi' || arena.th.layout === 'xerneas' || arena.th.layout === 'yveltal' || arena.th.layout === 'dialga' || arena.th.layout === 'palkia' || arena.th.layout === 'regigigas' || arena.th.layout === 'giratina' || arena.th.layout === 'xmas'));
    for (const [cx, cy] of visibleChunks(cam, 60)) {
      for (const p of chunkData(cx, cy).props) {
        if (!cam.sees(p.x, p.y, 96)) continue;
        // Moltres: fora da cratera só cinza escura (o fundo desenhado cobre o mapa); sem árvores e capim soltos.
        if (hideOutside && Math.hypot(p.tx - arena.tx, p.ty - arena.ty) > arena.r) continue;
        out.push(p);
      }
    }
    return out;
  }

  function drawProp(ctx, p, t) {
    if (p.type === 'xmas') { G.Xmas.drawProp(ctx, p, t); return; }
    const P = G.Sprites.PX;
    const variant = p.type === 'grass' ? (Math.sin(t * 2.4 + p.wiggle) > 0.55 ? 1 : 0)
                  : p.type === 'tree' ? Math.floor(H(p.tx, p.ty, 51) * 6)
                  : p.type === 'rock' ? (p.hp < p.maxHp * 0.5 ? 1 : 0)
                  : p.type === 'altar' ? p.kind * 2 + (p.used ? 1 : 0)
                  : p.type === 'spring' ? (p.charge < 0.15 ? 1 : 0)
                  : p.type === 'trap' ? p.kind : 0;
    const img = G.Tiles.propSprite(biome, p.type, variant);
    const w = img.width * P, h = img.height * P;
    if (p.flat) {
      // Planos (manantial, trampa): pegados al suelo, centrados en su casilla.
      ctx.drawImage(img, Math.round(p.x - w / 2), Math.round(p.y - 8 - h / 2), w, h);
      if (p.type === 'spring' && p.charge >= 0.15 && Math.sin(t * 3 + p.wiggle) > 0.92) {
        G.FX.twinkle(p.x + G.U.rand(-20, 20), p.y - 8 + G.U.rand(-6, 6));
      }
      return;
    }
    if (p.type === 'altar' && !p.used) {
      // Halo del orbe, latiendo.
      const col = ['#ff5f6d', '#5fd4ff', '#ff8ad8', '#ffd23f'][p.kind];
      ctx.save();
      ctx.globalAlpha = 0.22 + Math.sin(t * 3 + p.wiggle) * 0.1;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p.x, p.y - h + 11 * P, 13, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    if (p.type === 'bigchest' && p.open > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - h / 2, 26, -Math.PI / 2, -Math.PI / 2 + 6.2832 * Math.min(1, p.open / G.Interact.CHEST_TIME));
      ctx.stroke();
      ctx.restore();
    }
    if (p.type !== 'grass') {
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.1, p.r * 0.38, 0, 0, 6.2832); ctx.fill();
    }
    ctx.save();
    const breakA = p.riftBreak > 0.02 ? Math.max(0.12, 1 - p.riftBreak * 0.88) : 1;
    const x = Math.round(p.x - w / 2), y = Math.round(p.y - h + (p.type === 'grass' ? 4 : 2));
    if (p.glow > 0.02) {
      ctx.globalAlpha = 0.34 * Math.min(1, p.glow);
      ctx.fillStyle = '#ffd6f2';
      ctx.beginPath();
      ctx.arc(p.x, p.y - h * 0.62, 14 + p.glow * 6, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (p.lean) {
      const ax = p.x + (p.shake || 0), ay = p.y - h * 0.78;
      ctx.translate(ax, ay);
      ctx.rotate(p.lean);
      ctx.translate(-ax, -ay);
    }
    const k = fadeK();
    if (k != null) {
      // El objeto viejo se desvanece mientras aparece el nuevo.
      const old = G.Tiles.propSprite(fade.from, p.type, variant);
      ctx.globalAlpha = (1 - k) * breakA;
      ctx.drawImage(old, Math.round(p.x - old.width * P / 2), Math.round(p.y - old.height * P + (p.type === 'grass' ? 4 : 2)), old.width * P, old.height * P);
      ctx.globalAlpha = k * breakA;
    } else if (breakA < 1) ctx.globalAlpha = breakA;
    ctx.drawImage(img, x, y, w, h);
    if (p.flash > 0) {
      const wh = G.Sprites.white(img);
      if (wh) { ctx.globalAlpha = 0.6 * breakA; ctx.drawImage(wh, x, y, w, h); }
    }
    ctx.restore();
  }

  function update(dt, cam) {
    if (fade && (fade.t += dt) >= FADE) fade = null;
    for (const [cx, cy] of visibleChunks(cam, 60)) {
      for (const p of chunkData(cx, cy).props) if (p.flash > 0) p.flash -= dt;
    }
  }

  // ---------------- control ----------------

  function reset(s) {
    seed = (s | 0) || 1;
    data.clear(); images.clear(); broken.clear(); dropLast();
    fade = null; arena = null;
  }

  /**
   * @param i        bioma (G.Tiles.ARENA y siguientes son las arenas de la grieta)
   * @param instant  sin fundido (al empezar una run)
   * Una run cambia de bioma cada 4 min y recorre toda la lista; al acabarse,
   * vuelve a empezar. (Antes, pasado el último, hacia el minuto 84, se pedía
   * un bioma que no existe: pantalla negra, el juego roto y niveles sin fin.)
   */
  function setBiome(i, instant = false) {
    const n = G.Tiles.BIOMES.length;
    const b = ((i % n) + n) % n;
    if (b === biome) return;
    // El terreno es el mismo: sólo cambia la paleta, fundiéndose poco a poco.
    fade = instant ? null : { from: biome, images, t: 0 };
    biome = b;
    images = new Map();
  }

  /** Pré-aquece (pinta) os chunks ao redor de (x, y) fora do limite por quadro: ver G.MoonValley / startRun. */
  function warm(x, y, rad = 1) {
    const c0 = Math.floor(x / CW), r0 = Math.floor(y / CW), keep = bakeCap;
    bakeCap = 1e9; baked = 0;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) chunkImage(c0 + dx, r0 + dy);
    bakeCap = keep; baked = 0;
  }

  function biomeName() { return G.Tiles.BIOMES[biome].name; }

  /** Viñeta en coordenadas de pantalla. */
  function drawVignette(ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  return {
    TS, CW, reset, setBiome, warm, biomeName, liquidKind, liquidEffect, walkable,
    kindAt, isWall, isLiquid, isFree, collide, projectileBlock, propsInCircle, nearestBreakable, chestsNear,
    damageProp, breakAt, specialsNear, update,
    breakProp(p) { if (!broken.has(p.tx + ',' + p.ty)) destroyProp(p); },
    noteFrame,
    /** Arena de la grieta: { tx, ty, r } (en tiles) o null. */
    setArena(a) {
      arena = a;
      if (!a) return;
      a.th = G.Tiles.ARENA_THEMES[a.type] || G.Tiles.ARENA_THEMES.normal;
      // Olvida los chunks de esa zona (si se hubieran generado antes).
      const R = a.r + 9;
      for (const k of [...data.keys(), ...images.keys()]) {
        const [cx, cy] = k.split(',').map(Number);
        if (Math.abs(cx * N + N / 2 - a.tx) < R + N && Math.abs(cy * N + N / 2 - a.ty) < R + N) { data.delete(k); images.delete(k); dropLast(); }
      }
    },
    get arena() { return arena; }, drawGround, drawLiquid, visibleProps, drawProp, drawVignette,
    get biome() { return biome; }
  };
})();
