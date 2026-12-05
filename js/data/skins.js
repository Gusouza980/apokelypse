/* ============ skins.js — apariencias del compañero ============
 * Una skin se guarda por dex, pero al comprarla se concede a toda la línea
 * evolutiva que también la tenga (Gastly → Haunter y Gengar). Se elige en la
 * Pokédex y en el menú, y sólo se dibuja donde sale TU Pokémon (menú,
 * colección, partida). Salvajes, gacha, ayudantes y otros jugadores no la usan.
 * La ficha avisa con el nombre y un candado, sin enseñar el dibujo.
 *
 * Hojas: assets/pokemon/{dex}/{id}/ y, si es shiny, {id}/s/. La geometría es
 * la del sprite base (G.SPRITE_META).
 */
G.Skins = (() => {
  // Fogo espectral: as mesmas cinco paradas da chama verde do sprite
  // (contorno, escuro, médio, claro, brilho). O médio pinta faíscas e o aro.
  const GHOST_FIRE = ['#082014', '#0e6028', '#30be4e', '#b0ff8c', '#e6ffce'];
  // Folha seca da pele normal: contorno, escuro, médio, claro, brilho.
  const DRIED_LEAF = ['#2a180c', '#4e3016', '#b0843a', '#dec47a', '#f6ecc8'];
  // Lixo tóxico: verde neon, mais ácido que o fogo espectral.
  const TOXIC = ['#0c1804', '#3c8c0c', '#c6ff2e', '#eaff86', '#f7ffd2'];
  // Psíquico do Mewtwo: o mesmo verde neon da barriga (contorno, escuro, médio, claro, brilho).
  const MEWTWO_PSY = ['#04140c', '#0a6828', '#20d640', '#baff80', '#e8ffc4'];
  // Eléctrico de la linterna: el mismo verde neón.
  const NEON = MEWTWO_PSY;
  // Fantasma do lençol: a chama da boca (contorno, escuro, médio, claro, brilho).
  const SHEET_FLAME = ['#180608', '#701014', '#d22418', '#ff8450', '#ffb070'];
  // Dragão do Rayquaza zumbi (Éter): contorno, sombra violeta, ciano, claro, brilho.
  const ETHER_DRAGON = ['#100818', '#483060', '#60e8ff', '#c8f8ff', '#f4ffff'];
  // Faísca de açúcar do Pão de Mel: contorno chocolate, caramelo, âmbar, mel claro, glacê.
  const SUGAR_SPARK = ['#4a200c', '#b8621c', '#ffb43c', '#ffe4a6', '#fffaf0'];
  const LIST = [
    {
      id: 'halloween', name: 'Halloween', dex: [1, 2, 3, 4, 5, 6, 7, 8, 9, 81, 82, 92, 93, 94, 150, 249, 384, 462, 487],
      // Cor dos ataques de um elemento, por dex. Cada Pokémon da skin pode diferir.
      colors: {
        1: { grass: DRIED_LEAF },
        2: { grass: DRIED_LEAF },
        3: { grass: DRIED_LEAF },
        4: { fire: GHOST_FIRE },
        5: { fire: GHOST_FIRE },
        6: { fire: GHOST_FIRE },
        7: { water: TOXIC },
        8: { water: TOXIC },
        9: { water: TOXIC },
        81: { electric: NEON },
        82: { electric: NEON },
        92: { ghost: SHEET_FLAME },
        93: { ghost: SHEET_FLAME },
        94: { ghost: SHEET_FLAME },
        150: { psychic: MEWTWO_PSY },
        249: { psychic: TOXIC },
        384: { dragon: ETHER_DRAGON },
        462: { electric: NEON },
        487: { ghost: GHOST_FIRE, dragon: ETHER_DRAGON }
      }
    },
    {
      // Evento de Natal (Loja do Delibird). Folhas em assets/pokemon/{dex}/pao-de-mel/ (+ s/);
      // geradas por tools/natal_pao_de_mel_sprite.py --apply.
      id: 'pao-de-mel', name: 'Pão de Mel', dex: [172, 25, 26],
      colors: { 172: { electric: SUGAR_SPARK }, 25: { electric: SUGAR_SPARK }, 26: { electric: SUGAR_SPARK } }
    },
    {
      // Evento de Natal (Loja do Delibird). Folhas em assets/pokemon/446/boneco-de-neve/ (+ s/);
      // geradas por tools/natal_munchlax_boneco_sprite.py --apply (Munchlax) e
      // tools/natal_snorlax_boneco_sprite.py --apply (Snorlax, assets/pokemon/143/boneco-de-neve/).
      id: 'boneco-de-neve', name: 'Muñeco de nieve', dex: [446, 143]
    },
    {
      // Evento de Natal (Loja do Delibird). Folhas em assets/pokemon/{10,11,12}/sueter-natalino/ (+ s/);
      // geradas por tools/natal_sueter_linha_sprite.py --apply.
      id: 'sueter-natalino', name: 'Suéter navideño', dex: [10, 11, 12]
    },
    {
      // Evento de Natal (Loja do Delibird). Folhas em assets/pokemon/251/floco-de-neve/ (+ s/);
      // geradas por tools/natal_celebi_floco_sprite.py --apply.
      id: 'floco-de-neve', name: 'Copo de nieve', dex: [251]
    }
  ];
  /* ---- Variantes shiny ----
   * Uma skin com `shiny: true` é uma variante do shiny (mais que recolorir: fumaça, brilhos,
   * detalhes próprios). Só aparece e só vale com o Pokémon shiny; a folha fica em
   * assets/pokemon/{dex}/{id}/s/ (sem versão normal). Escolhe-se como qualquer skin.
   * `how` diz como se consegue (para o desbloqueio e o texto da ficha):
   *   { via: 'shop' | 'drop' | 'mission' | 'event' | 'gacha' | 'dev', ... }
   * Ver tools/koffing_toxico_previews.py (modelo de como gerar as folhas). */
  // Aurora: roxo neon no meio da faixa rosa→verde da fumaça.
  const AURORA = ['#12041c', '#4a1a8c', '#b44bff', '#dfa6ff', '#f6e2ff'];
  // Aurora Boreal (Charmander): contorno noturno, violeta, verde-ciano, claro, brilho.
  const AURORA_ICE = ['#070a1c', '#5a23b8', '#2fd6b0', '#9cffe0', '#eafff8'];
  const SHINY_VARIANTS = [
    {
      id: 'toxico-aurora', name: 'Tóxico Aurora', shiny: true, dex: [109, 110],
      how: { via: 'event', id: 'koffing-cresselia' }, // vencer a Cresselia no evento semanal (js/data/event-week.js)
      colors: { 109: { poison: AURORA }, 110: { poison: AURORA } }
    },
    {
      id: 'gelo-aurora', name: 'Aurora Boreal', shiny: true, dex: [4, 5, 6],
      how: { via: 'event', id: 'charmander-suicune' }, // vencer o Suicune no evento semanal (js/data/event-week.js)
      // Mega com a skin: assets/pokemon/{dex}/{id}/mega/s/ (tools/charmander_gelo_linha.py --apply).
      mega: [6],
      colors: { 4: { fire: AURORA_ICE }, 5: { fire: AURORA_ICE }, 6: { fire: AURORA_ICE } }
    }
  ];
  const BY = {};
  const ID = {};
  for (const sk of LIST.concat(SHINY_VARIANTS)) {
    ID[sk.id] = sk;
    for (const d of sk.dex) (BY[d] = BY[d] || []).push(sk);
  }
  /** ¿Existe uma skin com este id? */
  function known(id) { return !!ID[id]; }
  /** Variante shiny: só vale com o Pokémon shiny. */
  function shinyOnly(id) { return !!(ID[id] && ID[id].shiny); }

  /** Skin com folha própria da forma mega neste dex (campo `mega`). */
  function hasMega(id, dex) { return !!(ID[id] && ID[id].mega && ID[id].mega.includes(dex | 0)); }

  /** Skins do dex. Com `shiny` informado, esconde as variantes quando o Pokémon não é shiny. */
  function of(dex, shiny) {
    const l = BY[+dex] || [];
    return shiny === undefined || shiny ? l : l.filter(sk => !sk.shiny);
  }

  function bag(dex) {
    const s = G.DB && G.DB.save;
    return (s && s.skins && s.skins[dex]) || null;
  }

  function owns(dex, id) {
    const b = bag(dex);
    return !!(b && b[id]);
  }

  /** Id equipada, sólo si de verdad la tiene. Si no, ''. */
  function selected(dex) {
    const s = G.DB && G.DB.save;
    const id = s && s.skinPick && s.skinPick[dex];
    return id && owns(dex, id) ? id : '';
  }

  /**
   * Skin en partida: si llevas una en la run y la siguiente forma también la
   * tiene, se mantiene en toda la línea; si no, la equipada en ese dex.
   */
  function forRun(dex, carry) {
    const d = +dex;
    if (typeof carry === 'string' && carry && owns(d, carry) && of(d).some(sk => sk.id === carry)) return carry;
    return selected(d);
  }

  /** Hay alguna skin de este dex que todavía no tiene. */
  function locked(dex) {
    return of(dex).some(sk => !owns(dex, sk.id));
  }

  /**
   * Paleta do elemento enquanto essa skin está equipada neste dex.
   * Devuelve { pal: [5 hex], color } o null. No mira el guardado: el que
   * dispara pasa la skin que lleva puesta (en la run, pl.skin).
   */
  function attackTint(dex, skinId, type) {
    if (!skinId || !type) return null;
    const sk = of(dex).find(s => s.id === skinId);
    const row = sk && sk.colors && (sk.colors[dex | 0] || sk.colors['*']);
    const raw = row && row[type];
    const pal = Array.isArray(raw) && raw.length >= 5 ? raw.slice(0, 5)
      : (typeof raw === 'string' ? ramp(raw) : null);
    return pal ? { pal, color: pal[2] } : null;
  }

  /** Un solo hex -> cinco paradas, por si la skin no trae la paleta a mano. */
  function ramp(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    if (!Number.isFinite(n) || String(hex).replace('#', '').length !== 6) return null;
    const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    const mix = (k, lift) => '#' + [r, g, b].map(x =>
      Math.max(0, Math.min(255, Math.round(x * k + lift))).toString(16).padStart(2, '0')).join('');
    return [mix(0.16, 0), mix(0.42, 0), '#' + String(hex).replace('#', ''), mix(1.2, 28), mix(1.05, 96)];
  }

  function select(dex, id) {
    const s = G.DB && G.DB.save;
    if (!s) return;
    if (!s.skinPick || typeof s.skinPick !== 'object') s.skinPick = {};
    if (!id) { delete s.skinPick[dex]; return; }
    if (owns(dex, id)) s.skinPick[dex] = id;
  }

  /** Dex de la misma línea que tienen esta skin (compra y backfill). */
  function lineOf(anchorDex, id) {
    const d0 = +anchorDex;
    const fam = (G.Evo && G.Evo.family) ? G.Evo.family(d0) : [];
    const out = fam.length ? fam.slice() : [d0];
    if (!out.includes(d0)) out.push(d0);
    return out.filter(d => of(d).some(sk => sk.id === id));
  }

  /**
   * Marca la skin en todas las formas de la línea que la tengan.
   * @returns {boolean} true si añadió al menos una entrada nueva
   */
  function grantLine(save, anchorDex, id, at) {
    if (!save || !of(anchorDex).some(sk => sk.id === id)) return false;
    if (!save.skins || typeof save.skins !== 'object') save.skins = {};
    const targets = lineOf(anchorDex, id);
    if (!targets.length) return false;
    let ts = at;
    if (ts == null) {
      for (const d of targets) {
        const ent = save.skins[d] && save.skins[d][id];
        if (ent && ent.at != null && (ts == null || ent.at < ts)) ts = ent.at;
      }
    }
    if (ts == null) ts = Date.now();
    let pick = false;
    if (save.skinPick && typeof save.skinPick === 'object') {
      for (const d of targets) {
        if (save.skinPick[d] === id || save.skinPick[String(d)] === id) pick = true;
      }
    }
    let anyNew = false;
    for (const d of targets) {
      if (!save.skins[d] || typeof save.skins[d] !== 'object') save.skins[d] = {};
      if (!save.skins[d][id]) {
        save.skins[d][id] = { at: ts };
        anyNew = true;
        if (pick) {
          if (!save.skinPick || typeof save.skinPick !== 'object') save.skinPick = {};
          if (!save.skinPick[d]) save.skinPick[d] = id;
        }
      }
    }
    return anyNew;
  }

  /** La Tienda Mimikyu llama aquí al comprar una skin del evento. */
  function grant(dex, id) {
    if (!of(dex).some(sk => sk.id === id) || !G.DB || !G.DB.save) return false;
    grantLine(G.DB.save, dex, id);
    return true;
  }

  /** Completa formas faltantes para quien ya tenía la skin en parte de la línea. */
  function backfillSave(save) {
    if (!save || !save.skins || typeof save.skins !== 'object') return false;
    const skins = save.skins;
    const done = new Set();
    let changed = false;
    for (const key of Object.keys(skins)) {
      const dex = +key;
      const bag = skins[key];
      if (!bag || typeof bag !== 'object' || !Number.isFinite(dex)) continue;
      for (const id of Object.keys(bag)) {
        if (!bag[id] || !of(dex).some(sk => sk.id === id)) continue;
        const root = G.Evo ? G.Evo.rootOf(dex) : dex;
        const mark = root + ':' + id;
        if (done.has(mark)) continue;
        done.add(mark);
        let at = bag[id] && bag[id].at;
        for (const d of lineOf(dex, id)) {
          const ent = skins[d] && skins[d][id];
          if (ent && ent.at != null && (at == null || ent.at < at)) at = ent.at;
        }
        if (grantLine(save, dex, id, at != null ? at : Date.now())) changed = true;
      }
    }
    return changed;
  }

  function sanitize(s) {
    if (!s.skins || typeof s.skins !== 'object' || Array.isArray(s.skins)) s.skins = {};
    if (!s.skinPick || typeof s.skinPick !== 'object' || Array.isArray(s.skinPick)) s.skinPick = {};
    for (const d of Object.keys(s.skins)) {
      const known = BY[+d];
      const bag = s.skins[d];
      if (!known || !G.DEX_BY || !G.DEX_BY[d] || !bag || typeof bag !== 'object') {
        delete s.skins[d];
        continue;
      }
      const ok = new Set(known.map(sk => sk.id));
      for (const id of Object.keys(bag)) {
        const e = bag[id];
        if (!ok.has(id) || !e || typeof e !== 'object') { delete bag[id]; continue; }
        const at = Math.floor(+e.at);
        bag[id] = { at: Number.isFinite(at) && at > 0 ? at : Date.now() };
      }
      if (!Object.keys(bag).length) delete s.skins[d];
    }
    for (const d of Object.keys(s.skinPick)) {
      const id = s.skinPick[d];
      if (typeof id !== 'string' || !s.skins[d] || !s.skins[d][id]) delete s.skinPick[d];
    }
  }

  /** Une lo conseguido; la elección del guardado más nuevo se queda si sigue siendo válida. */
  function mergeInto(r, older) {
    r.skins = (r.skins && typeof r.skins === 'object') ? r.skins : {};
    for (const d in older.skins || {}) {
      const a = r.skins[d] && typeof r.skins[d] === 'object' ? r.skins[d] : {};
      const b = older.skins[d];
      if (!b || typeof b !== 'object') continue;
      for (const id in b) if (!a[id]) a[id] = b[id];
      if (Object.keys(a).length) r.skins[d] = a;
    }
    r.skinPick = (r.skinPick && typeof r.skinPick === 'object') ? r.skinPick : {};
    for (const d in older.skinPick || {}) if (!r.skinPick[d]) r.skinPick[d] = older.skinPick[d];
  }

  return { of, known, shinyOnly, hasMega, owns, selected, forRun, locked, select, grant, grantLine, backfillSave, attackTint, sanitize, mergeInto };
})();
