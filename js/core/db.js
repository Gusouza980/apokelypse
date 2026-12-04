/* ============ db.js — base de datos: Firebase (nube) o local ============
 * TODO el acceso a datos persistentes pasa por aquí. El resto del juego sólo
 * usa G.DB.*.
 *
 * Dos modos (se decide en ready()):
 *
 *   NUBE  (Firebase Authentication + Cloud Firestore)
 *     Si hay configuración en js/core/firebase-config.js y el juego se abre
 *     desde una web (http/https, también localhost). La partida se guarda en
 *     saves/{uid} y se puede seguir en cualquier ordenador.
 *       - Usuario + contraseña: Firebase pide un email, así que el nombre se
 *         convierte en uno interno (nunca se le envía nada).
 *       - Cuenta de Google.
 *     Además se guarda una copia local para poder jugar sin conexión; al
 *     sincronizar se FUSIONA (ver merge): las colecciones se unen y nunca se
 *     pierde un Pokémon ni un shiny.
 *
 *   LOCAL (localStorage)
 *     Si no hay configuración o se abre con doble clic (file://). Igual que
 *     antes: cuentas y partidas sólo en este navegador.
 *       ps.accounts      { clave: { name, salt, hash, created } }
 *       ps.save.<clave>  partida de esa cuenta
 *       ps.session       última cuenta con sesión iniciada
 *
 * El modo invitado juega con una partida en memoria que no se guarda.
 */
G.DB = (() => {
  const K_ACC = 'ps.accounts', K_SES = 'ps.session', K_SAVE = 'ps.save.';
  const K_CLOUD = 'ps.cloud.', K_MIGRATED = 'ps.migrated.';
  const VERSION = 4;
  const START_COINS = 500;
  const SDK = 'https://www.gstatic.com/firebasejs/13.0.0/';
  const NAME_DOMAIN = 'jugadores.pokesurvivor.net';   // sólo para el email interno
  const nativeApp = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const NATIVE_GOOGLE = 'En la app, entra con tu nombre y contraseña. Entrar con Google sigue en el navegador, en apokelypse.xyz.';

  let mode = 'local';       // 'cloud' | 'local'
  let localReason = '';     // por qué no hay nube: 'file' | 'config' | 'host' | 'error'
  let user = null;          // nombre visible
  let key = null;           // clave local (minúsculas) o uid de Firebase
  let guest = false;
  let save = null;
  let storageOk = true;

  // ---------------- almacenamiento local seguro ----------------

  // Aviso (una vez por minuto) cuando el navegador no deja guardar: antes el fallo era mudo y el
  // progreso de la partida sólo vivía en la memoria hasta recargar.
  let warnAt = 0;
  function warnStorage() {
    const now = Date.now();
    if (now - warnAt < 60000) return;
    warnAt = now;
    try { if (G.UI && G.UI.toast) G.UI.toast(G.T('Tu navegador no deja guardar la partida (almacenamiento lleno o bloqueado).'), 6000); } catch (e) { /* nada */ }
    try { if (G.Diag) G.Diag.err('storage', 'localStorage no escribe'); } catch (e) { /* nada */ }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* nada */ }
  }
  function read(k) {
    let v = null;
    try { v = localStorage.getItem(k); } catch (e) { storageOk = false; return null; }
    if (!v) return null;
    try { return JSON.parse(v); }
    catch (e) {
      // Registro ilegible: se guarda tal cual en <clave>.bad ANTES de que lo pise una partida nueva.
      try { if (!localStorage.getItem(k + '.bad')) localStorage.setItem(k + '.bad', v); } catch (e2) { /* nada */ }
      try { if (G.Diag) G.Diag.err('save.corrupto', k); } catch (e2) { /* nada */ }
      return null;
    }
  }
  // Copia de la última partida buena (<clave>.bak), como mucho cada 10 min: si el registro se corrompe, queda esta.
  const bakAt = Object.create(null);
  function backupOf(k) {
    const now = Date.now();
    if (now - (bakAt[k] || 0) < 600000) return;
    bakAt[k] = now;
    try { const prev = localStorage.getItem(k); if (prev) localStorage.setItem(k + '.bak', prev); } catch (e) { /* sin sitio: no es crítico */ }
  }
  function write(k, v) {
    const s = JSON.stringify(v);
    if (k.indexOf('ps.save.') === 0 || k.indexOf('ps.cloud.') === 0) backupOf(k);
    try { localStorage.setItem(k, s); return true; }
    catch (e) {
      // Navegador lleno (sobre todo por lo que guarda el ranking): se libera lo
      // prescindible y se reintenta. Antes la copia de la partida dejaba de
      // guardarse sin avisar y, al recargar, se volvía a la de la nube.
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key && /^ps\.rk\.c\./.test(key)) localStorage.removeItem(key);
        }
        localStorage.setItem(k, s); return true;
      } catch (e2) { storageOk = false; warnStorage(); return false; }
    }
  }
  function remove(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }

  // ---------------- partida ----------------

  function newSave(name) {
    return {
      v: VERSION,
      name,
      created: Date.now(),
      updated: Date.now(),    // última modificación (para fusionar)
      coins: START_COINS,
      pumpkins: 0,            // calabazas del evento (se quedan al acabar; la tienda las gasta)
      candy: 0,               // Bastões de Doce, moneda del evento de Natal (la tienda del Delibird las gasta)
      owned: {},              // dex -> { at, from: 'starter'|'gacha'|'wild', iv: { hp, atk, spd } }
      shiny: {},              // dex -> { at, from } — variantes shiny conseguidas
      partner: null,          // dex del Pokémon con el que juegas
      partnerShiny: false,    // jugar con su versión shiny (si la tienes)
      skins: {},              // dex -> { id de skin -> { at } } conseguidas
      skinPick: {},           // dex -> id de skin equipada (sólo si la tiene)
      fxOwn: {},              // efectos de Pokémon perfecto comprados: id -> { at } (el pilar es gratis)
      fxPick: {},             // { perfect: id } efecto elegido en Personalización
      starter: null,          // dex que te tocó en el test
      personality: null,      // { trait, scores }
      upgrades: {},           // (antiguo) mejoras de la cuenta; ahora van por Pokémon
      pupg: {},               // dex -> { id -> nivel }: mejoras de cada Pokémon
      dfav: {},               // dex -> fecha: favorito de la colección (negativa = quitado entonces)
      pused: {},              // dex -> partidas jugadas con él (orden "más usados")
      pstart: {},             // dex -> movimiento inicial elegido (Mejoras → Movimiento inicial)
      pstart2: {},            // dex raíz -> segundo movimiento inicial (Mejoras → Segundo movimiento inicial)
      bag: {},                // Mochila: id -> cuántos (mint, cap, caph); en la libreta, como las monedas
      tms: {},                // MT sin usar: movimiento -> cuántas; también en la libreta
      ptm: {},                // dex raíz -> [movimientos aprendidos con MT] (para siempre)
      pnat: {},               // dex raíz -> [naturaleza, fecha]: la cambiada con Menta (si no, la que le tocó)
      pabil: {},              // dex raíz -> [0|1|2, fecha]: la habilidad cambiada con Cápsula (2 = oculta)
      pupgGen: {},            // dex -> n: generación del redistribuir (el mayor gana el saco entero)
      prespec: {},            // dex -> true: ya usó el redistribuir gratis de ese Pokémon
      pdiff: {},              // dex raíz -> 0|1|2: mayor dificultad vencida (Fácil/Normal/Difícil)
      ptraitOwn: {},          // dex raíz -> { id de Trait: true }
      ptraitSel: {},          // dex raíz -> [id|null, …] huecos equipados
      pmastery: {},           // dex raíz -> { kills, done } medalla de maestría
      pmasteryXp: {},         // tipo -> décimos de nivel (10 = 1, tope 300)
      pmasteryOver: {},       // tipo -> kills extra (10000 = +1 nivel)
      tresearch: {},          // tipo -> KO de inimigos daquele tipo (pesquisa do treinador)
      tupg: {},               // id -> nivel: mejoras del entrenador (todas las runs)
      tickets: { t1: 0, t10: 0 },   // tickets del gacha (x1 y x10)
      pity: {},               // generación del banner -> tiradas sin ★5
      legends: {},            // dex -> fecha: legendarios vencidos en grietas
      arenas: {},             // tipo -> fecha: arenas de grieta ganadas
      itemsFound: {},         // id -> fecha: objetos equipables encontrados
      evoMoves: {},           // id -> fecha: movimientos evolucionados alguna vez
      ach: {},                // id -> fecha: logros conseguidos
      pitems: {},             // id -> fecha: objetos permanentes (Amuleto shiny por región)
      missions: {},           // misiones del día / semana (systems/progress.js)
      profile: { favs: [], title: '' },   // perfil público: 3 favoritos y título
      watchOk: true,          // los amigos pueden ver tus partidas solo
      diff: 0,                // índice de dificultad más alto desbloqueado (0 = Fácil)
      regionUnlock: 1,        // mayor generación abierta (1 = Kanto; 2 = Johto; 3 = Hoenn; 4 = Sinnoh; 5 = Teselia)
      endless30: false,       // llegó a la Sentencia al menos una vez en Endless (desbloquea Hyper)
      shotsRefund: false,     // Ráfaga recortada: se devolvieron los niveles viejos
      tupgRefund: false,      // Entrenador más caro: se devolvieron y se vaciaron las perks
      tupgMultiGone: false,   // Instinto múltiple quitado del entrenador: niveles devueltos
      pupgTrainerMove: false, // Imán, Fortuna, Cambio y Veto pasaron al entrenador
      pbond: {},              // dex raíz -> segundos de vínculo (mega)
      mstones: {},            // dex mega -> { c,u,r,e,l -> cantidad }
      mseq: {},               // dex raíz -> { dex, tier } megapiedra equipada
      heat: {},               // último loadout de affixes de Endless { id -> nivel }
      stats: { runs: 0, bestTime: 0, bestLevel: 0, totalKills: 0, pulls: 0, coinsEarned: 0, shinies: 0,
               bossesTotal: 0, riftWins: 0, evolutions: 0, missionsDone: 0, groupRuns: 0, bestGroupTime: 0 }
    };
  }

  /** Rellena campos que falten en partidas de versiones anteriores. */
  function migrate(s, name) {
    const base = newSave(name || s.name);
    for (const k in base) if (s[k] == null) s[k] = base[k];
    for (const k in base.stats) if (s.stats[k] == null) s.stats[k] = base.stats[k];
    // v1 -> v2: había un único banner (Kanto) con el pity como número.
    if (typeof s.pity === 'number') s.pity = { 1: s.pity };
    // v2 -> v3: las mejoras eran de la cuenta; pasan al compañero de entonces.
    if (!s.pupgDone) {
      if (s.partner && Object.values(s.upgrades || {}).some(v => v > 0)) {
        s.pupg[s.partner] = Object.assign({}, s.upgrades);
      }
      s.pupgDone = true;
    }
    s.tickets = Object.assign({ t1: 0, t10: 0 }, s.tickets);
    if (s.watchOk == null) s.watchOk = true;
    if (s.diff == null) s.diff = 0;
    if (s.regionUnlock == null) s.regionUnlock = 1;
    if (!s.heat || typeof s.heat !== 'object') s.heat = {};
    if (!s.legWipe) wipeLegendaries(s);
    refundShots(s);
    sanitize(s);
    refundTrainerMultihit(s);
    refundTrainer(s);
    migratePupgToTrainer(s);
    migrateEvoRoots(s);
    if (G.ShinyFamily) G.ShinyFamily.backfillSave(s);
    if (G.Skins && G.Skins.backfillSave) G.Skins.backfillSave(s);
    fillIvs(s);
    s.v = VERSION;
    return s;
  }

  function legendaryRootLegal(s, root) {
    const re = s && s.owned && s.owned[root];
    if (!re) return false;
    const from = re.from;
    return from === 'rift' || from === 'hard';
  }

  /** Lendário na coleção: grieta/difícil na raíz, ou forma evoluída na run (from evo) com raíz legítima. */
  function legendaryOwnOk(dex, entry, s) {
    const p = G.DEX_BY && G.DEX_BY[dex];
    if (!p || !p.leg) return true;
    const from = entry && entry.from;
    if (from === 'rift' || from === 'hard') return true;
    if (from === 'evo' && s && G.Evo) {
      const root = G.Evo.rootOf(+dex);
      if (root !== +dex && legendaryRootLegal(s, root)) return true;
    }
    return false;
  }

  /** Quita legendarios obtenidos antes del cambio (gacha, ayudantes…). */
  function wipeLegendaries(s) {
    if (!G.DEX) { s.legWipe = true; return; }
    for (const p of G.DEX) {
      if (!p.leg) continue;
      const d = String(p.dex);
      if (s.owned) delete s.owned[d];
      if (s.shiny) delete s.shiny[d];
      if (s.dfav) delete s.dfav[d];
      if (s.ptraitOwn) delete s.ptraitOwn[d];
      if (s.ptraitSel) delete s.ptraitSel[d];
    }
    if (s.profile && Array.isArray(s.profile.favs)) {
      s.profile.favs = s.profile.favs.filter(f => f && G.DEX_BY[f.dex] && !G.DEX_BY[f.dex].leg);
    }
    if (s.partner && G.DEX_BY[s.partner] && G.DEX_BY[s.partner].leg) {
      let np = s.starter && s.owned && s.owned[s.starter] ? s.starter : null;
      if (!np && s.owned) {
        const k = Object.keys(s.owned).find(d => G.DEX_BY[d]);
        np = k ? +k : null;
      }
      s.partner = np;
      if (!s.partner) s.partnerShiny = false;
    }
    s.legWipe = true;
  }

  function stripInvalidLegendaries(s) {
    if (!s || !G.DEX_BY) return;
    for (const d of Object.keys(s.owned || {})) {
      if (!legendaryOwnOk(d, s.owned[d], s)) delete s.owned[d];
    }
    for (const d of Object.keys(s.shiny || {})) {
      if (!legendaryOwnOk(+d, s.shiny[d], s)) delete s.shiny[d];
    }
  }

  /** El compañero se juega desde la forma inicial: concede la raíz y junta mejoras. */
  function migrateEvoRoots(s) {
    if (!G.Evo || !s) return;
    const rootOf = d => G.Evo.rootOf(+d);
    for (const d of Object.keys(s.owned || {})) {
      const r = rootOf(d);
      if (r && !s.owned[r]) s.owned[r] = Object.assign({}, s.owned[d], { from: s.owned[d].from || 'evo' });
    }
    if (s.partner && G.DEX_BY[s.partner] && !G.Evo.isRoot(s.partner)) {
      s.partner = rootOf(s.partner);
    }
    if (s.partner && !s.owned[s.partner] && G.DEX_BY[s.partner]) {
      s.owned[s.partner] = { at: Date.now(), from: 'evo' };
    }
    // Shiny en toda la línea: G.ShinyFamily.backfillSave (migrate).
    const fold = (bag, merge) => {
      if (!bag || typeof bag !== 'object') return;
      const seen = {};
      for (const d of Object.keys(bag)) {
        const r = String(rootOf(d));
        if (r === d) continue;
        merge(bag, r, d);
        delete bag[d];
        seen[r] = 1;
      }
    };
    // Mejoras: si se redistribuyó en la raíz, no se rellenan con la forma evolucionada.
    if (s.pupg && typeof s.pupg === 'object') {
      s.pupgGen = s.pupgGen && typeof s.pupgGen === 'object' ? s.pupgGen : {};
      const gen = d => Math.max(0, s.pupgGen[d] | 0);
      const keys = [...new Set([...Object.keys(s.pupg), ...Object.keys(s.pupgGen)])];
      for (const d of keys) {
        const r = String(rootOf(d));
        if (r === d) continue;
        const gR = gen(r), gD = gen(d);
        if (gD > gR) {
          s.pupg[r] = Object.assign({}, s.pupg[d] || {});
          s.pupgGen[r] = gD;
        } else if (gR === gD) {
          const src = s.pupg[d];
          if (src) {
            const dst = s.pupg[r] = s.pupg[r] || {};
            for (const k in src) dst[k] = Math.max(dst[k] || 0, src[k] || 0);
          }
        }
        delete s.pupg[d];
        delete s.pupgGen[d];
      }
    }
    fold(s.pbind, (bag, r, d) => { if (!bag[r]) bag[r] = bag[d]; });
    fold(s.pban, (bag, r, d) => {
      const a = bag[r] || [], b = bag[d] || [];
      bag[r] = [...new Set(a.concat(b))].slice(0, 3);
    });
    fold(s.prespec, (bag, r, d) => { if (bag[d]) bag[r] = true; });
    fold(s.ptraitOwn, (bag, r, d) => { bag[r] = Object.assign({}, bag[d] || {}, bag[r] || {}); });
    fold(s.ptraitSel, (bag, r, d) => { if (!Array.isArray(bag[r]) || !bag[r][0]) bag[r] = bag[d]; });
    fold(s.pmastery, (bag, r, d) => {
      const a = bag[r] || { kills: 0, done: 0 }, b = bag[d] || { kills: 0, done: 0 };
      const rec = G.Mastery ? G.Mastery.mergeRec(a, b) : { kills: Math.max(a.kills | 0, b.kills | 0), done: a.done || b.done || 0 };
      bag[r] = rec;
    });
    fold(s.pdiff, (bag, r, d) => {
      const a = bag[r] == null || bag[r] === '' ? -1 : bag[r] | 0;
      const b = bag[d] == null || bag[d] === '' ? -1 : bag[d] | 0;
      const v = Math.max(a, b);
      if (v >= 0) bag[r] = v > 2 ? 2 : v;
    });
    fold(s.ptm, (bag, r, d) => { bag[r] = [...new Set((bag[r] || []).concat(bag[d] || []))]; });
    for (const k of ['pnat', 'pabil']) {
      fold(s[k], (bag, r, d) => {
        if (!bag[d]) return;
        if (!bag[r] || (+bag[d][1] || 0) > (+bag[r][1] || 0)) bag[r] = bag[d];
      });
    }
    fold(s.pstart2, (bag, r, d) => { if (!bag[r] && bag[d]) bag[r] = bag[d]; });
  }

  /**
   * Quita lo imposible de una partida editada a mano (la copia del navegador
   * se puede tocar): números negativos o raros, mejoras por encima del
   * máximo y Pokémon que no existen. Lo que sí sea posible lo frena el
   * servidor (firestore.rules, saves).
   */
  function sanitize(s) {
    const n = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
    s.coins = n(s.coins);
    s.pumpkins = n(s.pumpkins);
    s.candy = n(s.candy);
    s.tickets.t1 = n(s.tickets.t1);
    s.tickets.t10 = n(s.tickets.t10);
    if (!isObj(s.pitems)) s.pitems = {};
    else {
      for (const k of Object.keys(s.pitems)) {
        if (!/^shiny-charm-[1-9]$/.test(k) || !(+s.pitems[k] > 0)) delete s.pitems[k];
      }
    }
    if (isObj(s.led)) {
      for (const dev of Object.keys(s.led)) {
        const e = s.led[dev];
        if (!isObj(e)) { delete s.led[dev]; continue; }
        for (const k of Object.keys(e)) {
          if (!isCurKey(k) || !Array.isArray(e[k])) { delete e[k]; continue; }
          e[k] = [n(e[k][0]), n(e[k][1])];
        }
      }
    } else delete s.led;
    if (G.DEX_BY) for (const coll of ['owned', 'shiny', 'dfav', 'pused']) {
      for (const d of Object.keys(s[coll] || {})) if (!G.DEX_BY[d]) delete s[coll][d];
    }
    stripInvalidLegendaries(s);
    for (const coll of ['dfav', 'pused']) {
      if (!isObj(s[coll])) { s[coll] = {}; continue; }
      for (const d of Object.keys(s[coll])) if (!Number.isFinite(+s[coll][d])) delete s[coll][d];
    }
    for (const k of ['pstart', 'pstart2']) {
      if (!isObj(s[k])) s[k] = {};
      for (const d of Object.keys(s[k])) {
        if (typeof s[k][d] !== 'string' || (G.DEX_BY && !G.DEX_BY[d]) || (G.Moves && !G.Moves.BY_ID[s[k][d]])) delete s[k][d];
      }
    }
    for (const [k, ok] of [['bag', id => !G.Shop || G.Shop.ITEMS[id]], ['tms', id => !G.Moves || G.Moves.BY_ID[id]]]) {
      if (!isObj(s[k])) s[k] = {};
      for (const id of Object.keys(s[k])) {
        s[k][id] = Math.min(999, n(s[k][id]));
        if (!s[k][id] || !ok(id)) delete s[k][id];
      }
    }
    if (G.IvFx) G.IvFx.sanitize(s);
    else { s.fxOwn = isObj(s.fxOwn) ? s.fxOwn : {}; s.fxPick = isObj(s.fxPick) ? s.fxPick : {}; }
    if (G.Skins) G.Skins.sanitize(s);
    else { s.skins = isObj(s.skins) ? s.skins : {}; s.skinPick = isObj(s.skinPick) ? s.skinPick : {}; }
    if (G.Mega && G.Mega.sanitizeSave) G.Mega.sanitizeSave(s);
    else { s.pbond = isObj(s.pbond) ? s.pbond : {}; s.mstones = isObj(s.mstones) ? s.mstones : {}; s.mseq = isObj(s.mseq) ? s.mseq : {}; }
    if (!isObj(s.ptm)) s.ptm = {};
    for (const d of Object.keys(s.ptm)) {
      const l = Array.isArray(s.ptm[d]) ? s.ptm[d] : [];
      s.ptm[d] = [...new Set(l.filter(id => typeof id === 'string' && (!G.Moves || G.Moves.BY_ID[id])))];
      if (!s.ptm[d].length || (G.DEX_BY && !G.DEX_BY[d])) delete s.ptm[d];
    }
    for (const [k, ok] of [['pnat', v => typeof v === 'string' && (!G.NATURE_BY || G.NATURE_BY[v])], ['pabil', v => v === 0 || v === 1 || v === 2]]) {
      if (!isObj(s[k])) s[k] = {};
      for (const d of Object.keys(s[k])) {
        const e = s[k][d];
        if (!Array.isArray(e) || !ok(e[0]) || (G.DEX_BY && !G.DEX_BY[d])) delete s[k][d];
        else s[k][d] = [e[0], n(e[1])];
      }
    }
    // Atajos: 4 huecos con un movimiento que exista (o null), sin repetir.
    if (s.pbind && typeof s.pbind === 'object') {
      for (const d of Object.keys(s.pbind)) {
        const l = Array.isArray(s.pbind[d]) ? s.pbind[d].slice(0, 4) : [];
        const seen = new Set();
        s.pbind[d] = [0, 1, 2, 3].map(i => {
          const id = l[i];
          if (typeof id !== 'string' || (G.Moves && !G.Moves.BY_ID[id]) || seen.has(id)) return null;
          seen.add(id); return id;
        });
      }
    } else s.pbind = {};
    // Veto: listas de movimientos que existen, sin repetir, como mucho 3.
    if (s.pban && typeof s.pban === 'object') {
      for (const d of Object.keys(s.pban)) {
        const l = Array.isArray(s.pban[d]) ? s.pban[d] : [];
        s.pban[d] = [...new Set(l.filter(id => typeof id === 'string' && (!G.Moves || G.Moves.BY_ID[id])))].slice(0, 3);
      }
    } else s.pban = {};
    if (s.prespec && typeof s.prespec === 'object') {
      for (const d of Object.keys(s.prespec)) {
        if (s.prespec[d]) s.prespec[d] = true;
        else delete s.prespec[d];
      }
    } else s.prespec = {};
    if (s.pupgGen && typeof s.pupgGen === 'object') {
      for (const d of Object.keys(s.pupgGen)) {
        const g = Math.floor(+s.pupgGen[d] || 0);
        if (g > 0) s.pupgGen[d] = g;
        else delete s.pupgGen[d];
      }
    } else s.pupgGen = {};
    if (s.pdiff && typeof s.pdiff === 'object') {
      for (const d of Object.keys(s.pdiff)) {
        if (G.DEX_BY && !G.DEX_BY[d]) { delete s.pdiff[d]; continue; }
        const n = Math.floor(+s.pdiff[d]);
        if (!Number.isFinite(n) || n < 0 || n > 2) delete s.pdiff[d];
        else s.pdiff[d] = n;
      }
    } else s.pdiff = {};
    if (G.Upgrades) for (const d of Object.keys(s.pupg || {})) {
      const u = s.pupg[d];
      if (!u || typeof u !== 'object') { delete s.pupg[d]; continue; }
      for (const id of Object.keys(u)) {
        if (id === '_pp') { const v = Math.max(0, Math.floor(+u[id] || 0)); if (v) u[id] = v; else delete u[id]; }   // Poképuntos usados
        else if (!G.Upgrades.BY[id]) delete u[id];
        else u[id] = Math.min(G.Upgrades.BY[id].max, n(u[id]));
      }
    }
    migrateEvoRoots(s);
    if (G.Mastery) G.Mastery.sanitize(s);
    if (G.Research) G.Research.sanitize(s);
    else if (!s.tresearch || typeof s.tresearch !== 'object') s.tresearch = {};
    fillIvs(s);
    if (G.Trainer) {
      const t = s.tupg;
      if (!t || typeof t !== 'object') s.tupg = {};
      else {
        for (const id of Object.keys(t)) {
          if (!G.Trainer.BY[id]) delete t[id];
          else t[id] = Math.min(G.Trainer.BY[id].max, n(t[id]));
        }
      }
    }
    if (s.ptraitOwn && typeof s.ptraitOwn === 'object') {
      for (const d of Object.keys(s.ptraitOwn)) {
        const bag = s.ptraitOwn[d];
        if (!bag || typeof bag !== 'object' || (G.DEX_BY && !G.DEX_BY[d])) { delete s.ptraitOwn[d]; continue; }
        for (const id of Object.keys(bag)) {
          if (G.Traits && !G.Traits.parse(id)) delete bag[id];
          else if (id.indexOf('legpow') === 0 && G.DEX_BY && (!G.DEX_BY[d] || !G.DEX_BY[d].leg)) delete bag[id];
          else bag[id] = true;
        }
      }
    } else s.ptraitOwn = {};
    if (s.ptraitSel && typeof s.ptraitSel === 'object') {
      for (const d of Object.keys(s.ptraitSel)) {
        const nSlots = G.Mastery && G.Mastery.slotsOfSave ? G.Mastery.slotsOfSave(s, d) : (G.Traits ? G.Traits.slotsOf(d) : 1);
        const own = s.ptraitOwn[d] || {};
        const raw = Array.isArray(s.ptraitSel[d]) ? s.ptraitSel[d] : [];
        const a = [];
        const seen = new Set();
        for (let i = 0; i < nSlots; i++) {
          const id = raw[i];
          const ok = typeof id === 'string' && own[id] && (!G.Traits || G.Traits.parse(id)) && !seen.has(id);
          a[i] = ok ? id : null;
          if (ok) seen.add(id);
        }
        s.ptraitSel[d] = a;
      }
    } else s.ptraitSel = {};
    if (!s.pmastery || typeof s.pmastery !== 'object') s.pmastery = {};
    if (!s.pmasteryXp || typeof s.pmasteryXp !== 'object') s.pmasteryXp = {};
    if (!s.pmasteryOver || typeof s.pmasteryOver !== 'object') s.pmasteryOver = {};
    s.watchOk = s.watchOk !== false;
  }

  /**
   * Fusiona dos versiones de la misma partida (p. ej. una jugada sin
   * conexión y la de la nube). Nunca se pierde nada conseguido:
   *   - colecciones (owned, shiny): unión
   *   - mejoras y estadísticas: el máximo de cada una
   *   - pupg: si se redistribuyó, el saco de la generación más alta
   *   - monedas, compañero, pity...: los de la versión más reciente
   * Es idempotente: fusionar dos veces da lo mismo.
   */
  /*
   * LIBRETA de monedas y tickets (14-10-2026). Antes las monedas y los tickets
   * eran "los de la versión más reciente": si un aparato con datos viejos (el
   * móvil con la pestaña abierta de ayer) guardaba algo, su número ganaba y se
   * perdía lo conseguido en el otro (un jugador pasó de 36 tickets a 3).
   * Ahora cada aparato apunta en save.led[aparato] lo que ha ganado y gastado
   * de cada cosa ([ganado, gastado], sólo crecen) y el saldo es la suma de
   * todos: al fusionar se toma el mayor de cada apunte y no se pierde nada.
   *   led.base: el saldo que había antes de la libreta (o al empezar).
   *   led.old:  cambios de una versión anterior del juego (pestañas sin actualizar).
   */
  const CUR = {
    c: [s => s.coins, (s, v) => { s.coins = v; }],
    t1: [s => s.tickets.t1, (s, v) => { s.tickets.t1 = v; }],
    t10: [s => s.tickets.t10, (s, v) => { s.tickets.t10 = v; }],
    pk: [s => s.pumpkins | 0, (s, v) => { s.pumpkins = v; }],
    cd: [s => s.candy | 0, (s, v) => { s.candy = v; }]
  };
  const isCurKey = k => !!CUR[k] || /^b:[a-z0-9]{1,12}$/.test(k) || /^m:[a-z0-9-]{1,40}$/.test(k);
  const SUB = { b: 'bag', m: 'tms' };
  function curGet(s, k) {
    if (CUR[k]) return CUR[k][0](s);
    const o = s[SUB[k[0]]];
    return o ? o[k.slice(2)] : 0;
  }
  function curSet(s, k, v) {
    if (CUR[k]) { CUR[k][1](s, v); return; }
    const o = s[SUB[k[0]]] = s[SUB[k[0]]] || {};
    if (v > 0) o[k.slice(2)] = Math.min(999, v); else delete o[k.slice(2)];
  }
  function curKeys(s, led) {
    const ks = new Set(Object.keys(CUR));
    for (const id of Object.keys(s.bag || {})) ks.add('b:' + id);
    for (const id of Object.keys(s.tms || {})) ks.add('m:' + id);
    for (const dev in led || {}) for (const k in led[dev]) if (isCurKey(k)) ks.add(k);
    return [...ks];
  }
  // Este aparato (navegador): un nombre al azar que se queda guardado.
  const DEV = (() => {
    let d = read('ps.dev');
    if (typeof d !== 'string' || !/^[a-z0-9]{6,12}$/.test(d)) { d = 'd' + Math.random().toString(36).slice(2, 10); write('ps.dev', d); }
    return d;
  })();
  const num = v => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
  const balOf = (s, led) => { const o = {}; for (const k of curKeys(s, led)) o[k] = num(curGet(s, k)); return o; };
  function ledSum(led, k) {
    let t = 0;
    for (const dev in led) { const e = led[dev] && led[dev][k]; if (e) t += num(e[0]) - num(e[1]); }
    return t;
  }
  function addTo(led, dev, k, d) {
    if (!d) return;
    const e = led[dev] = led[dev] || {};
    const p = e[k] = e[k] || [0, 0];
    if (d > 0) p[0] = num(p[0]) + d; else p[1] = num(p[1]) - d;
  }
  /** La libreta de una partida (sin tocarla); lo que no cuadre, a `dev`. */
  function ledOf(s, dev) {
    if (!isObj(s.led)) {
      const b = balOf(s), base = {};
      for (const k in b) base[k] = [b[k], 0];
      return { base };
    }
    const led = JSON.parse(JSON.stringify(s.led)), b = balOf(s, led);
    // Un saldo en negativo (lo mismo gastado en dos aparatos sin conexión) se ve como 0.
    for (const k in b) addTo(led, dev, k, b[k] - Math.max(0, ledSum(led, k)));
    return led;
  }
  /** Apunta en la libreta de ESTE aparato lo que ha cambiado desde la última vez. */
  function fold(s) {
    if (!s) return s;
    s.led = ledOf(s, DEV);
    return s;
  }

  function skinEntryCount(skins) {
    let n = 0;
    if (!skins || typeof skins !== 'object') return 0;
    for (const d of Object.keys(skins)) {
      const bag = skins[d];
      if (bag && typeof bag === 'object' && !Array.isArray(bag)) n += Object.keys(bag).length;
    }
    return n;
  }

  /**
   * Ráfaga pasó de 3 niveles baratos (200/310/480) a 2 caros (2500/5000).
   * Se quitan los niveles viejos y se devuelve lo gastado, una sola vez.
   * El crédito va al aparato `shotsR` del ledger: al fusionar dos copias
   * se toma el máximo, no se suma dos veces.
   */
  function refundShots(s) {
    if (!s || s.shotsRefund) return;
    const OLD = [200, 310, 480];
    let back = 0;
    for (const d of Object.keys(s.pupg || {})) {
      const bag = s.pupg[d];
      if (!bag || typeof bag !== 'object') continue;
      const n = Math.min(3, Math.floor(+bag.shots || 0));
      for (let i = 0; i < n; i++) back += OLD[i];
      delete bag.shots;
    }
    s.shotsRefund = true;
    if (!back) return;
    s.led = ledOf(s, DEV);
    addTo(s.led, 'shotsR', 'c', back);
    s.coins = Math.max(0, ledSum(s.led, 'c'));
    setTimeout(() => {
      if (G.UI && G.UI.toast) G.UI.toast('Te devolvimos las Pokémonedas gastadas en Ráfaga.');
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }, 700);
  }

  /**
   * Las mejoras de entrenador pasaron a costar mucho más. Se vacían y se
   * devuelve lo gastado a los precios viejos, una sola vez. El crédito va
   * al aparato `tupgR` del ledger para no pagarlo dos veces al fusionar.
   */
  /**
   * Imán, Fortuna, Cambio de cartas y Veto dejan de ser por Pokémon: el mayor
   * nivel invertido en cualquier compañero pasa a entrenador y se quitan de pupg.
   * Por cada nivel retirado se devuelve el 50 % del precio viejo (como al redistribuir).
   */
  function migratePupgToTrainer(s) {
    if (!s || s.pupgTrainerMove) return;
    const MOVED = ['magnet', 'coins', 'reroll', 'ban'];
    const OLD = {
      magnet: { max: 6, base: 60, grow: 1.45 },
      coins: { max: 8, base: 140, grow: 1.50 },
      reroll: { max: 5, base: 180, grow: 1.65 },
      ban: { max: 3, base: 360, grow: 1.95 }
    };
    const CAP = { magnet: 6, coins: 8, reroll: 5, ban: 3 };
    const pokeCost = (id, lvl) => {
      const u = OLD[id];
      return Math.round(u.base * Math.pow(u.grow, lvl) / 10) * 10;
    };
    const best = {};
    let refund = 0;
    for (const d of Object.keys(s.pupg || {})) {
      const bag = s.pupg[d];
      if (!bag || typeof bag !== 'object') continue;
      for (const id of MOVED) {
        const cap = OLD[id].max;
        const lvl = Math.min(cap, Math.max(0, Math.floor(+bag[id] || 0)));
        if (!lvl) continue;
        for (let i = 0; i < lvl; i++) refund += Math.floor(pokeCost(id, i) / 2);
        best[id] = Math.max(best[id] || 0, lvl);
        delete bag[id];
      }
    }
    s.tupg = s.tupg || {};
    for (const id of MOVED) {
      const cap = CAP[id];
      const prev = Math.min(cap, Math.max(0, Math.floor(+s.tupg[id] || 0)));
      const fromPoke = best[id] || 0;
      const merged = Math.min(cap, Math.max(prev, fromPoke));
      if (merged) s.tupg[id] = merged;
      else delete s.tupg[id];
    }
    s.pupgTrainerMove = true;
    if (!refund) return;
    s.led = ledOf(s, DEV);
    addTo(s.led, 'pupgTr', 'c', refund);
    s.coins = Math.max(0, ledSum(s.led, 'c'));
    setTimeout(() => {
      if (G.UI && G.UI.toast) G.UI.toast('Imán, Fortuna, Cambio y Veto pasaron a Mejoras de entrenador. Te devolvimos parte de las Pokémonedas de los niveles quitados del Pokémon.');
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }, 700);
  }

  // Precios de Instinto múltiple (base 1800, ×1,85): nivel 1, 2 y 3.
  const MULTIHIT_PAID = [1800, 3330, 6160];
  function multihitPaid(bag) {
    const n = Math.min(MULTIHIT_PAID.length, Math.max(0, Math.floor(+(bag && bag.multihit) || 0)));
    let t = 0;
    for (let i = 0; i < n; i++) t += MULTIHIT_PAID[i];
    return t;
  }

  /**
   * Instinto múltiple salió de las mejoras de entrenador: lo mismo ya lo hace
   * Multigolpe en cada Pokémon. Se quita el nivel y se devuelve lo pagado, una
   * sola vez. El crédito va al aparato `mhR` del ledger (al fusionar, el máximo).
   */
  function refundTrainerMultihit(s) {
    if (!s) return;
    const bag = (s.tupg && typeof s.tupg === 'object') ? s.tupg : null;
    if (s.tupgMultiGone) {
      if (bag) delete bag.multihit;
      return;
    }
    const back = multihitPaid(bag);
    if (bag) delete bag.multihit;
    s.tupgMultiGone = true;
    if (!back) return;
    s.led = ledOf(s, DEV);
    addTo(s.led, 'mhR', 'c', back);
    s.coins = Math.max(0, ledSum(s.led, 'c'));
    setTimeout(() => {
      if (G.UI && G.UI.toast) G.UI.toast('Te devolvimos las Pokémonedas gastadas en Instinto múltiple.');
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }, 700);
  }

  function refundTrainer(s) {
    if (!s || s.tupgRefund) return;
    const OLD = {
      shiny: [400, 620, 960, 1490, 2310],
      ticket: [350, 530, 790, 1180, 1770],
      chest: [280, 420, 630, 940, 1420],
      cards4: [450, 700, 1080, 1680, 2600],
      double: [500, 800, 1280, 2050, 3280],
      reroll: [400, 680, 1160, 1970],
      map: [320, 480, 720, 1080, 1620],
      eye: [300, 450, 680, 1010, 1520],
      tmag: [260, 390, 580, 880, 1320],
      start: [240, 370, 580, 890, 1390]
    };
    let back = 0;
    const bag = (s.tupg && typeof s.tupg === 'object') ? s.tupg : {};
    for (const id of Object.keys(OLD)) {
      const prices = OLD[id];
      const n = Math.min(prices.length, Math.max(0, Math.floor(+bag[id] || 0)));
      for (let i = 0; i < n; i++) back += prices[i];
    }
    s.tupg = {};
    s.tupgRefund = true;
    if (!back) return;
    s.led = ledOf(s, DEV);
    addTo(s.led, 'tupgR', 'c', back);
    s.coins = Math.max(0, ledSum(s.led, 'c'));
    setTimeout(() => {
      if (G.UI && G.UI.toast) G.UI.toast('Te devolvimos las Pokémonedas gastadas en las mejoras de entrenador.');
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }, 700);
  }

  function merge(a, b) {
    if (!a) return b;
    if (!b) return a;
    const newer = (a.updated || 0) >= (b.updated || 0) ? a : b;
    const older = newer === a ? b : a;
    const r = JSON.parse(JSON.stringify(newer));
    // Monedas y tickets: el mayor de cada apunte de cada aparato, y el saldo es la suma.
    const la = ledOf(a, 'old'), lb = ledOf(b, 'old'), led = {};
    for (const src of [la, lb]) for (const dev in src) for (const k in src[dev]) {
      const p = ((led[dev] = led[dev] || {})[k] = led[dev][k] || [0, 0]), q = src[dev][k];
      p[0] = Math.max(p[0], num(q[0])); p[1] = Math.max(p[1], num(q[1]));
    }
    r.led = led;
    r.tickets = r.tickets || { t1: 0, t10: 0 };
    r.bag = {}; r.tms = {};
    for (const k of curKeys({ bag: {}, tms: {} }, led)) curSet(r, k, Math.max(0, ledSum(led, k)));
    r.ptm = r.ptm || {};
    for (const d in older.ptm || {}) r.ptm[d] = [...new Set((r.ptm[d] || []).concat(older.ptm[d] || []))];
    for (const k of ['pnat', 'pabil']) {
      r[k] = r[k] || {};
      for (const d in older[k] || {}) if (!r[k][d] || (+older[k][d][1] || 0) > (+r[k][d][1] || 0)) r[k][d] = older[k][d];
    }
    for (const coll of ['owned', 'shiny']) {
      r[coll] = r[coll] || {};
      for (const k in older[coll] || {}) {
        const ent = older[coll][k];
        if (coll === 'owned' && !legendaryOwnOk(k, ent, r)) continue;
        if (coll === 'shiny' && !legendaryOwnOk(+k, ent, r)) continue;
        if (!r[coll][k] || (ent.at || 0) < (r[coll][k].at || 0)) r[coll][k] = ent;
      }
    }
    // Skins: si uno de los dos aparatos la compró, se queda (la fecha más antigua).
    r.skins = r.skins || {};
    for (const d in older.skins || {}) {
      const bag = older.skins[d];
      if (!bag || typeof bag !== 'object') continue;
      r.skins[d] = r.skins[d] || {};
      for (const id in bag) {
        const ent = bag[id];
        if (!r.skins[d][id] || ((ent && ent.at) || 0) < ((r.skins[d][id] && r.skins[d][id].at) || 0)) r.skins[d][id] = ent;
      }
    }
    // Efectos de Pokémon perfecto: unión de los comprados.
    if (G.IvFx) G.IvFx.mergeInto(r, older);
    stripInvalidLegendaries(r);
    if (G.IVs) for (const k in older.owned || {}) {
      if (!r.owned[k]) continue;
      const a = G.IVs.parse(r.owned[k].iv), b = G.IVs.parse(older.owned[k].iv);
      if (!a && b) r.owned[k].iv = b;
      else if (a && b && G.IVs.total(b) > G.IVs.total(a)) r.owned[k].iv = b;
    }
    for (const k in older.upgrades || {}) r.upgrades[k] = Math.max(r.upgrades[k] || 0, older.upgrades[k]);
    const newRef = !!newer.shotsRefund, oldRef = !!older.shotsRefund;
    // Redistribuir: pupgGen[dex] sube y ese saco gana entero (si no, un max
    // de cada perk devolvía los niveles viejos desde la nube).
    const genOf = (s, d) => Math.max(0, Math.floor(+((s.pupgGen || {})[d] || 0)));
    const bagOf = (s, d) => ((s.pupg || {})[d] && typeof s.pupg[d] === 'object') ? s.pupg[d] : {};
    const dexes = new Set([
      ...Object.keys(newer.pupg || {}), ...Object.keys(older.pupg || {}),
      ...Object.keys(newer.pupgGen || {}), ...Object.keys(older.pupgGen || {})
    ]);
    r.pupg = {};
    r.pupgGen = {};
    for (const d of dexes) {
      const gN = genOf(newer, d), gO = genOf(older, d);
      const g = Math.max(gN, gO);
      if (g) r.pupgGen[d] = g;
      let bag;
      if (gN > gO) bag = Object.assign({}, bagOf(newer, d));
      else if (gO > gN) bag = Object.assign({}, bagOf(older, d));
      else {
        const a = bagOf(newer, d), b = bagOf(older, d);
        bag = Object.assign({}, a);
        for (const k in b) {
          if (k === 'shots') continue;
          bag[k] = Math.max(bag[k] || 0, b[k] || 0);
        }
        const aLv = Math.floor(+a.shots || 0);
        const bLv = Math.floor(+b.shots || 0);
        let shots;
        if (newRef && !oldRef) shots = aLv;
        else if (oldRef && !newRef) shots = bLv;
        else shots = Math.max(aLv, bLv);
        if (shots) bag.shots = shots; else delete bag.shots;
      }
      let any = false;
      for (const k in bag) if (bag[k]) { any = true; break; }
      if (any) r.pupg[d] = bag;
    }
    r.shotsRefund = newRef || oldRef;
    r.pupgTrainerMove = !!(newer.pupgTrainerMove || older.pupgTrainerMove);
    r.pupgDone = r.pupgDone || older.pupgDone;
    r.dfav = r.dfav || {};
    for (const d in older.dfav || {}) if (Math.abs(+older.dfav[d] || 0) > Math.abs(+r.dfav[d] || 0)) r.dfav[d] = older.dfav[d];
    r.pused = r.pused || {};
    for (const d in older.pused || {}) r.pused[d] = Math.max(+r.pused[d] || 0, +older.pused[d] || 0);
    if (G.Skins) G.Skins.mergeInto(r, older);
    if (G.Mega && G.Mega.mergeInto) G.Mega.mergeInto(r, older);
    else {
      r.pbond = r.pbond || {};
      for (const d in older.pbond || {}) r.pbond[d] = Math.max(+r.pbond[d] || 0, +older.pbond[d] || 0);
    }
    for (const k of ['pstart', 'pstart2']) {
      r[k] = r[k] || {};
      for (const d in older[k] || {}) if (!(d in r[k])) r[k][d] = older[k][d];
    }
    r.prespec = r.prespec || {};
    for (const d in older.prespec || {}) if (older.prespec[d]) r.prespec[d] = true;
    r.pdiff = r.pdiff && typeof r.pdiff === 'object' ? r.pdiff : {};
    for (const d in older.pdiff || {}) {
      const a = r.pdiff[d] == null || r.pdiff[d] === '' ? -1 : r.pdiff[d] | 0;
      const b = older.pdiff[d] == null || older.pdiff[d] === '' ? -1 : older.pdiff[d] | 0;
      const v = Math.max(a, b);
      if (v >= 0) r.pdiff[d] = v > 2 ? 2 : v;
    }
    const newT = !!newer.tupgRefund, oldT = !!older.tupgRefund;
    r.tupgRefund = newT || oldT;
    const maxTupg = (a, b) => {
      const o = Object.assign({}, a || {});
      for (const k in b || {}) o[k] = Math.max(o[k] || 0, b[k] || 0);
      return o;
    };
    if (newT && oldT) r.tupg = maxTupg(newer.tupg, older.tupg);
    else if (newT) r.tupg = Object.assign({}, newer.tupg || {});
    else if (oldT) r.tupg = Object.assign({}, older.tupg || {});
    else r.tupg = maxTupg(newer.tupg, older.tupg);
    // Instinto múltiple ya no existe. Si alguna copia aún tenía niveles sin
    // devolver, el crédito de `mhR` sube hasta ese gasto (máximo, no suma).
    const dueMh = Math.max(multihitPaid(newer.tupg), multihitPaid(older.tupg));
    if (r.tupg) delete r.tupg.multihit;
    r.tupgMultiGone = true;
    if (dueMh && r.led) {
      const cell = ((r.led.mhR = r.led.mhR || {}).c = r.led.mhR.c || [0, 0]);
      if (num(cell[0]) < dueMh) {
        cell[0] = dueMh;
        curSet(r, 'c', Math.max(0, ledSum(r.led, 'c')));
      }
    }
    r.ptraitOwn = r.ptraitOwn || {};
    for (const d in older.ptraitOwn || {}) {
      r.ptraitOwn[d] = Object.assign({}, older.ptraitOwn[d], r.ptraitOwn[d]);
    }
    if (G.Mastery) G.Mastery.mergeInto(r, older);
    else {
      r.pmastery = r.pmastery || {};
      r.pmasteryXp = r.pmasteryXp || {};
      r.pmasteryOver = r.pmasteryOver || {};
    }
    if (G.Research) G.Research.mergeInto(r, older);
    else r.tresearch = r.tresearch || {};
    // Lo conseguido nunca se pierde: unión de legendarios, arenas, objetos, logros...
    for (const coll of ['legends', 'arenas', 'itemsFound', 'evoMoves', 'ach', 'pitems']) {
      r[coll] = r[coll] || {};
      for (const k in older[coll] || {}) {
        if (!r[coll][k]) r[coll][k] = older[coll][k];
        else if (coll === 'pitems' && +older[coll][k] > 0 && +older[coll][k] < +r[coll][k]) r[coll][k] = older[coll][k];
      }
    }
    // Misiones del mismo día/semana: el mayor progreso y lo ya recogido.
    const mo = older.missions || {}, mr = r.missions = r.missions || {};
    for (const [per, list] of [['day', 'daily'], ['week', 'weekly']]) {
      if (mr[per] !== mo[per] || !mr[list] || !mo[list]) continue;
      mr[list].forEach((m, i) => {
        const o = mo[list][i];
        if (!o || o.id !== m.id) return;
        m.prog = Math.max(m.prog || 0, o.prog || 0);
        m.claimed = m.claimed || o.claimed;
        m.told = m.told || o.told;
      });
    }
    for (const k in older.stats || {}) r.stats[k] = Math.max(r.stats[k] || 0, older.stats[k] || 0);
    if (r.starter == null) r.starter = older.starter;
    if (r.personality == null) r.personality = older.personality;
    if (r.partner == null || !r.owned[r.partner]) { r.partner = older.partner; r.partnerShiny = older.partnerShiny; }
    r.created = Math.min(a.created || Date.now(), b.created || Date.now());
    r.updated = Math.max(a.updated || 0, b.updated || 0);
    r.regionUnlock = Math.max(a.regionUnlock | 0, b.regionUnlock | 0, 1);
    // El tope se queda con los ids más nuevos: si el aparato viejo ya trae 20, el recién liquidado no se cae.
    r.settledRuns = [...new Set([...(older.settledRuns || []), ...(newer.settledRuns || [])])].slice(-20);
    return r;
  }

  /** Sustituye el contenido de `save` sin cambiar el objeto (otros módulos lo tienen). */
  // Copia `s` sobre la partida SIN cambiar los objetos de dentro (mejoras,
  // Pokémon...): las pantallas abiertas guardan referencias a ellos. Antes se
  // sustituían y una compra hecha justo después de subir la partida se
  // apuntaba en la copia vieja: se cobraban las monedas y la mejora se perdía.
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  function assignDeep(dst, src) {
    for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k];
    for (const k in src) {
      if (isObj(src[k]) && isObj(dst[k])) assignDeep(dst[k], src[k]);
      else dst[k] = src[k];
    }
  }
  function applyInPlace(s) { assignDeep(save, s); }

  const VALID = /^[A-Za-z0-9_ñÑáéíóúÁÉÍÓÚ]{3,16}$/;

  // =====================================================================
  //                               MODO LOCAL
  // =====================================================================

  async function hash(pass, salt) {
    const text = salt + ':' + pass;
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    return 'f' + (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }

  function randomSalt() {
    const a = new Uint8Array(12);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < a.length; i++) a[i] = Math.random() * 256;
    return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function loadLocal(k, name) {
    const s = read(K_SAVE + k);
    return s ? migrate(s, name) : newSave(name);
  }

  /** Concede amuletos de regiones ya completas, sin aviso (el menú los muestra). */
  function touchPerms() {
    if (save && G.PItems) G.PItems.syncCharms(save, { silent: true });
  }

  function beginLocal(k, name) {
    key = k; user = name; guest = false;
    const raw = read(K_SAVE + k);
    save = fold(loadLocal(k, name));
    touchPerms();
    write(K_SES, k);
    if (raw && skinEntryCount(save.skins) > skinEntryCount(raw.skins)) write(K_SAVE + k, save);
  }

  async function registerLocal(name, pass) {
    const accs = read(K_ACC) || {};
    const k = name.toLowerCase();
    if (accs[k]) return { ok: false, error: 'Ese nombre ya existe.' };
    const salt = randomSalt();
    accs[k] = { name, salt, hash: await hash(pass, salt), created: Date.now() };
    if (!write(K_ACC, accs)) return { ok: false, error: 'El navegador no deja guardar datos (¿modo incógnito?).' };
    beginLocal(k, name);
    write(K_SAVE + k, save);
    return { ok: true, isNew: true };
  }

  async function loginLocal(name, pass) {
    const accs = read(K_ACC) || {};
    const acc = accs[name.toLowerCase()];
    if (!acc || acc.hash !== await hash(pass || '', acc.salt)) {
      return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    }
    beginLocal(name.toLowerCase(), acc.name);
    return { ok: true, isNew: !save.partner };
  }

  function restoreLocal() {
    const k = read(K_SES);
    if (!k) return false;
    const accs = read(K_ACC) || {};
    if (!accs[k]) { remove(K_SES); return false; }
    beginLocal(k, accs[k].name);
    return true;
  }

  /** Partida de una cuenta local antigua, si el nombre y la contraseña coinciden. */
  async function legacySave(name, pass) {
    const k = (name || '').toLowerCase();
    const acc = (read(K_ACC) || {})[k];
    if (!acc || read(K_MIGRATED + k)) return null;
    if (acc.hash !== await hash(pass || '', acc.salt)) return null;
    const s = read(K_SAVE + k);
    return s ? { key: k, save: migrate(s, acc.name) } : null;
  }

  // =====================================================================
  //                               MODO NUBE
  // =====================================================================

  let auth = null, fs = null, rtdb = null, uid = null, unlisten = null;
  let pushT = 0, retryT = 0, pending = false, pushing = null, lastPush = 0;
  // Como mucho una subida cada 30 min (con miles de jugadores, cada 5 min
  // eran decenas de miles de escrituras por hora); lo que cuesta algo
  // (gacha, mejoras), a los 30 s. La copia local se guarda siempre al momento (y se fusiona con la
  // nube al volver a entrar), y al ocultar o cerrar la pestaña se sube lo pendiente.
  // Tras tiradas y compras se sube a los 3 min (era 30 s: quien hacía muchas tiradas
  // guardaba 2 veces por minuto y eran millones de escrituras al día). Lo hecho sigue
  // en la copia del navegador al momento, y se sube al salir de la pestaña.
  // Desde el 13-10-2026, lo normal cada 2 h (era 30 min: 216.000 jugadores al día
  // guardaban unas 12 millones de veces); al cerrar la pestaña, siempre; al
  // cambiar de pestaña, si hace más de 30 min.
  // Lo que vale algo (tiradas, compras, Pokémon nuevos, shinies, premios,
  // récords que entran en un top) se sube enseguida, y al acabar cada partida
  // como mucho cada 30 min:
  // con 2 h, quien abría el juego en otro aparato (o en el navegador de otra
  // app) veía la copia vieja de la nube y creía que lo había perdido.
  const PUSH_GAP = 2 * 3600 * 1000, PUSH_GAP_URGENT = 15 * 1000, PUSH_GAP_RUN = 30 * 60 * 1000, HIDE_GAP = 30 * 60 * 1000;
  let syncState = 'local';           // 'ok' | 'syncing' | 'pending' | 'offline' | 'local'
  const listeners = new Set();

  function setSync(s) { syncState = s; listeners.forEach(fn => { try { fn(s); } catch (e) { /* nada */ } }); }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = src; el.async = true;
      el.onload = res; el.onerror = () => rej(new Error('No se pudo cargar ' + src));
      document.head.appendChild(el);
    });
  }

  /*
   * La nube (Firebase) sólo desde la web oficial: el
   * código está en GitHub, y una copia publicada en otra web sin cambiar
   * firebase-config.js guardaría sus cuentas y partidas en NUESTRO proyecto
   * (y lo pagaríamos nosotros). Ahí el juego va en modo local. Lo que lo
   * cierra de verdad es la clave de la API restringida a estos dominios en
   * Google Cloud; esto frena las copias que ni lo miran (14-10-2026).
   *
   * Docker (u otro emulador) puede reescribir la config ANTES de este módulo
   * con window.PS_FIREBASE_OVERRIDE (incluso null = forzar modo local, sin
   * tocar la CDN). En la web publicada esa variable no existe.
   */
  const HOSTS = ['apokelypse.xyz', 'www.apokelypse.xyz', 'jpter78.github.io', 'localhost', '127.0.0.1']
    .concat(typeof window !== 'undefined' && Array.isArray(window.PS_ALLOWED_HOSTS) ? window.PS_ALLOWED_HOSTS : []);

  function cloudConfig() {
    if (Object.prototype.hasOwnProperty.call(window, 'PS_FIREBASE_OVERRIDE')) return window.PS_FIREBASE_OVERRIDE;
    return G.FIREBASE_CONFIG;
  }

  function emulatorHost(cfg) {
    if (cfg && cfg.emulatorHost) return cfg.emulatorHost;
    const h = location.hostname || '127.0.0.1';
    return (h === 'localhost' || h === '::1') ? '127.0.0.1' : h;
  }

  async function initCloud() {
    const cfg = cloudConfig();
    G.FIREBASE_CONFIG = cfg;
    if (!/^https?:$/.test(location.protocol)) { localReason = 'file'; return false; }
    if (cfg && !cfg.emulator && !HOSTS.includes(location.hostname)) { localReason = 'host'; return false; }
    if (!cfg || !cfg.apiKey || !cfg.projectId) { localReason = 'config'; return false; }
    const sdk = (nativeApp() ? 'vendor/firebase/' : (cfg.sdkBase || SDK)).replace(/\/?$/, '/');
    await loadScript(sdk + 'firebase-app-compat.js');
    await loadScript(sdk + 'firebase-auth-compat.js');
    await loadScript(sdk + 'firebase-firestore-compat.js');
    // Base de datos en tiempo real: amigos en línea, invitaciones y salas.
    if (cfg.databaseURL) await loadScript(sdk + 'firebase-database-compat.js');
    firebase.initializeApp(cfg);
    auth = firebase.auth();
    fs = firebase.firestore();
    // Algunas redes y antivirus cortan las actualizaciones en directo (amigos,
    // invitaciones): Firebase prueba otra forma de recibirlas si hace falta.
    try { fs.settings({ experimentalAutoDetectLongPolling: true }); } catch (e) { /* ya estaba */ }
    rtdb = cfg.databaseURL ? firebase.database() : null;
    // Sólo para pruebas / Docker: { ..., emulator: true } usa el emulador local.
    if (cfg.emulator) {
      const host = emulatorHost(cfg);
      const authPort = cfg.authPort || 9099;
      const fsPort = cfg.firestorePort || 8080;
      const dbPort = cfg.databasePort || 9000;
      auth.useEmulator('http://' + host + ':' + authPort, { disableWarnings: true });
      fs.useEmulator(host, fsPort);
      if (rtdb) rtdb.useEmulator(host, dbPort);
    }
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    auth.languageCode = 'es';
    addEventListener('online', () => { if (pending) pushNow(); });
    // Al salir de la pestaña o cerrarla se sube lo pendiente, pero no más de una
    // vez cada 10 min: la gente cambia de pestaña a menudo y cada partida se
    // subía cada ~9 min en vez de cada 30 (12-10-2026, el mayor gasto de
    // Firebase). Lo que no se sube sigue en la copia de este navegador y se
    // sube al volver a entrar.
    const hideFlush = () => { if (pending && Date.now() - lastPush > HIDE_GAP) pushNow(); };
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); hideFlush(); }
      else if (hiddenAt && Date.now() - hiddenAt > PULL_GAP) pullSoon();
    });
    // Al cerrar o recargar la página, lo pendiente se sube siempre.
    addEventListener('pagehide', () => { if (pending) pushNow(); });
    return true;
  }

  /*
   * Al volver al juego tras más de 30 min fuera (el móvil con la pestaña
   * abierta de ayer), se baja la partida de la nube y se junta con la de aquí
   * (1 lectura): así se ve lo conseguido en el otro aparato. En plena partida
   * se espera a volver al menú.
   */
  const PULL_GAP = 30 * 60 * 1000;
  let lastPull = 0, pullT = 0;
  function pullSoon() {
    clearTimeout(pullT);
    if (mode !== 'cloud' || guest || !save || !uid || Date.now() - lastPull < PULL_GAP) return;
    if (pushing || (G.Game && G.Game.state && G.Game.state !== 'ui')) { pullT = setTimeout(pullSoon, 20000); return; }
    lastPull = Date.now();
    const u = uid;
    docRef().get().then(snap => {
      if (!snap.exists || !save || uid !== u) return;
      applyInPlace(merge(plain(fold(save)), migrate(snap.data().save)));
      touchPerms();
      write(K_CLOUD + uid, save);
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }).catch(e => console.warn('[DB] no se pudo bajar la partida:', e.code || e.message));
  }

  /** Firebase pide email: el nombre se codifica en uno interno, único y válido. */
  function nameToEmail(name) {
    const hex = [...new TextEncoder().encode(name.trim().toLowerCase())].map(b => b.toString(16).padStart(2, '0')).join('');
    return hex + '@' + NAME_DOMAIN;
  }

  function displayNameOf(u) {
    const n = ((u && u.displayName) || 'Entrenador').trim().split(/\s+/)[0].replace(/[^A-Za-z0-9_ñÑáéíóúÁÉÍÓÚ]/g, '');
    return (n || 'Entrenador').slice(0, 16);
  }

  const docRef = () => fs.collection('saves').doc(uid);
  const plain = s => JSON.parse(JSON.stringify(s));      // Firestore no admite undefined

  /** Abre la partida de la nube de un usuario recién autenticado. */
  async function openCloud(u, opts = {}) {
    uid = u.uid;
    const cached = read(K_CLOUD + uid);
    let remote = null, online = true;
    try {
      const snap = await docRef().get();
      remote = snap.exists ? snap.data().save : null;
    } catch (e) {
      if (!cached) throw e;                // sin conexión y sin copia: no hay nada que abrir
      online = false;
    }
    const remoteSkinN = skinEntryCount(remote && remote.skins);
    let s = merge(cached && fold(migrate(cached)), remote && migrate(remote));
    if (!s) s = newSave(opts.name || displayNameOf(u));
    if (opts.legacy) {
      s = merge(s, opts.legacy.save);
      write(K_MIGRATED + opts.legacy.key, uid);
    }
    save = fold(migrate(s, s.name));
    key = uid; user = save.name; guest = false;
    touchPerms();
    write(K_CLOUD + uid, save);
    lastPull = Date.now();
    // Sólo se sube si hay algo que la nube no tenga (cuenta nueva, progreso de
    // este ordenador sin subir...), y SIN esperar: antes el menú no salía hasta
    // terminar la subida, y con Firebase lento se tardaba hasta 9 s en entrar.
    // (Comparar el texto entero daba "distinto" casi siempre y se subía en cada
    // entrada: ahora sólo si esta copia es más nueva que la de la nube.)
    const same = remote && !opts.legacy && (!cached || (cached.updated || 0) <= (remote.updated || 0));
    const skinFilled = skinEntryCount(save.skins) > remoteSkinN;
    lastPush = Date.now();       // la primera compra o ticket no sube al momento: espera como las demás
    if (!online) { pending = true; setSync('offline'); scheduleRetry(); }
    else if (same && !skinFilled) setSync('ok');
    else pushNow();
  }

  /*
   * Ya no se escucha el documento en vivo (cada cambio costaba una lectura).
   * Si juegas en dos ordenadores, las partidas se fusionan al entrar y en
   * cada subida (transacción con merge()).
   */
  function stopListening() { if (unlisten) { unlisten(); unlisten = null; } }

  /*
   * Si el admin ha baneado la cuenta del ranking (ban = true en la nube, ver
   * firestore.rules), cada guardado tiene que conservarlo: se copia de la nube.
   * Nunca se sube dos veces en menos de 65 s; mientras, todo está en el navegador.
   */
  const K_OK = 'ps.cloudok.', MIN_GAP = 65000;
  const sinceOk = () => Date.now() - (+read(K_OK + uid) || 0);

  /** Sube la partida fusionándola con lo que haya en la nube (transacción). */
  function pushNow() {
    if (mode !== 'cloud' || guest || !save || !uid) return Promise.resolve();
    // Si ya hay una subida en marcha, se hace otra justo después (para lo que haya cambiado mientras).
    if (pushing) { pending = true; return pushing.then(() => (pending ? pushNow() : undefined)); }
    clearTimeout(pushT); pushT = 0; pushDue = 0;
    if (navigator.onLine === false) {
      pending = true; setSync('offline'); scheduleRetry();
      return Promise.resolve();
    }
    if (sinceOk() < MIN_GAP) {
      pending = true; setSync('pending');
      schedulePush(MIN_GAP - sinceOk() + 500);
      return Promise.resolve();
    }
    pending = false;
    lastPush = Date.now();
    setSync('syncing');
    let merged = null;
    const tr = fs.runTransaction(async tx => {
      const ref = docRef();
      const snap = await tx.get(ref);
      const remote = snap.exists ? migrate(snap.data().save) : null;
      merged = remote ? merge(plain(fold(save)), remote) : plain(fold(save));
      const doc = { save: merged, updatedAt: firebase.firestore.FieldValue.serverTimestamp(), v: VERSION };
      if (snap.exists && snap.data().ban === true) doc.ban = true;
      tx.set(ref, doc);
    });
    // Si la red se cae a medias, Firestore puede quedarse esperando: tope de 12 s.
    const timeout = new Promise((_, rej) => setTimeout(() => rej({ code: 'unavailable' }), 12000));
    let failed = false;
    pushing = Promise.race([tr, timeout]).then(() => {
      fails = 0;
      write(K_OK + uid, Date.now());
      // Se FUSIONA con lo de ahora (no se sobrescribe): si has cambiado algo
      // mientras se subía (elegir compañero, una compra...), no se pierde.
      if (merged && save) { applyInPlace(merge(plain(fold(save)), merged)); touchPerms(); write(K_CLOUD + uid, save); }
      setSync(pending ? 'pending' : 'ok');
      if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    }).catch(e => {
      console.warn('[DB] no se pudo sincronizar:', e.code || e.message);
      // Errores que no se arreglan reintentando (documento demasiado grande, reglas): se registran con el tamaño.
      if (e && /invalid-argument|resource-exhausted|permission-denied|failed-precondition/.test(String(e.code || ''))) {
        let size = -1; try { size = JSON.stringify(save).length; } catch (e2) { /* nada */ }
        try { if (G.Diag) G.Diag.err('sync.' + e.code, 'tam=' + size); } catch (e2) { /* nada */ }
      }
      pending = true; failed = true;
      setSync(navigator.onLine === false || e.code === 'unavailable' ? 'offline' : 'pending');
      scheduleRetry();
    }).finally(() => {
      pushing = null;
      // (Si ha fallado, el reintento ya está programado con su espera creciente.)
      if (!failed && pending && syncState === 'pending') schedulePush(Math.max(1500, PUSH_GAP - (Date.now() - lastPush)));
    });
    return pushing;
  }

  // Si ya había una subida programada antes, se respeta (una compra no espera a la siguiente partida).
  let pushDue = 0;
  function schedulePush(ms) {
    const due = Date.now() + ms;
    if (pushT && pushDue && pushDue <= due) return;
    clearTimeout(pushT); pushDue = due;
    pushT = setTimeout(() => { pushT = 0; pushDue = 0; pushNow(); }, ms);
  }
  /**
   * Reintento con espera creciente: 15 s, 30 s, 1 min, 2 min... hasta 10 min.
   * Con muchos jugadores, reintentar siempre a los 15 s cuando Firebase falla
   * (cupo agotado, caída) multiplicaba las lecturas (pasó el 10-10-2026).
   */
  let fails = 0;
  function scheduleRetry() {
    const ms = Math.min(10 * 60e3, 15e3 * Math.pow(2, fails)) * (0.8 + Math.random() * 0.4);
    fails = Math.min(fails + 1, 8);
    clearTimeout(retryT);
    retryT = setTimeout(() => { if (pending) pushNow(); }, ms);
  }

  /** El botón Guardar: sube ahora (o dice cuándo toca). */
  async function saveNow() {
    if (guest || !save) return { ok: false, why: 'guest' };
    if (mode !== 'cloud') return { ok: true, why: 'local' };
    if (!pending && !pushing && syncState === 'ok') return { ok: true, why: 'done' };
    if (navigator.onLine === false) { pushNow(); return { ok: false, why: 'offline' }; }
    const wait = MIN_GAP - sinceOk();
    if (!pushing && wait > 0) { pending = true; setSync('pending'); schedulePush(wait + 500); return { ok: true, why: 'wait', secs: Math.ceil(wait / 1000) + 1 }; }
    await pushNow();
    if (pushing) await pushing;
    if (syncState === 'ok') return { ok: true };
    if (syncState === 'pending' && pushT) return { ok: true, why: 'wait', secs: Math.max(1, Math.ceil((pushDue - Date.now()) / 1000)) };
    return { ok: false, why: syncState === 'offline' ? 'offline' : 'fail' };
  }

  function authError(e) {
    const c = (e && e.code) || '';
    const M = {
      'auth/email-already-in-use': 'Ese nombre ya existe.',
      'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
      'auth/invalid-login-credentials': 'Usuario o contraseña incorrectos.',
      'auth/wrong-password': 'Usuario o contraseña incorrectos.',
      'auth/user-not-found': 'Usuario o contraseña incorrectos.',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/too-many-requests': 'Demasiados intentos seguidos. Espera un poco.',
      'auth/network-request-failed': 'Sin conexión a internet.',
      'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes.',
      'auth/unauthorized-domain': 'Este dominio no está autorizado en Firebase (Authentication > Configuración > Dominios autorizados).',
      'auth/operation-not-allowed': 'Ese método de inicio de sesión no está activado en Firebase.',
      // Registro de cuentas nuevas desactivado en Firebase (Authentication > Configuración).
      'auth/admin-restricted-operation': 'Ahora mismo no se pueden crear cuentas nuevas. Si ya tienes cuenta, entra normal; si no, puedes jugar como invitado.',
      'auth/requires-recent-login': 'Por seguridad, vuelve a iniciar sesión y repite la operación.',
      'permission-denied': 'La base de datos rechazó el acceso (revisa las reglas de Firestore).',
      'unavailable': 'Sin conexión con la base de datos.'
    };
    if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return '';
    return M[c] || ('Error: ' + (c || (e && e.message) || 'desconocido'));
  }

  // =====================================================================
  //                           API PÚBLICA
  // =====================================================================

  let readyP = null;

  /** Arranca la base de datos y recupera la sesión anterior. → true si hay sesión. */
  function ready() {
    if (readyP) return readyP;
    readyP = (async () => {
      try { if (await initCloud()) mode = 'cloud'; }
      catch (e) { console.warn('[DB] sin nube:', e.message); localReason = 'error'; mode = 'local'; }
      if (mode === 'local') { setSync('local'); return restoreLocal(); }
      const u = await new Promise(res => { const off = auth.onAuthStateChanged(x => { off(); res(x); }); });
      if (!u) return false;
      try { await openCloud(u); return true; }
      catch (e) { console.warn('[DB] no se pudo abrir la partida:', e.code || e.message); return false; }
    })();
    return readyP;
  }

  async function register(name, pass) {
    name = (name || '').trim();
    if (!VALID.test(name)) return { ok: false, error: 'El nombre debe tener 3-16 letras, números o _.' };
    const min = mode === 'cloud' ? 6 : 4;
    if ((pass || '').length < min) return { ok: false, error: `La contraseña debe tener al menos ${min} caracteres.` };
    if (mode === 'local') return registerLocal(name, pass);
    // Tope de cuentas del mes (Firebase cobra a partir de 50.000 al mes).
    try {
      const legacy = await legacySave(name, pass);
      const cred = await auth.createUserWithEmailAndPassword(nameToEmail(name), pass);
      await openCloud(cred.user, { name, legacy });
      return { ok: true, isNew: !save.partner, imported: !!legacy };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  async function login(name, pass) {
    name = (name || '').trim();
    if (mode === 'local') return loginLocal(name, pass);
    try {
      const legacy = await legacySave(name, pass);
      const cred = await auth.signInWithEmailAndPassword(nameToEmail(name), pass || '');
      await openCloud(cred.user, { name, legacy });
      return { ok: true, isNew: !save.partner, imported: !!legacy };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  async function loginWithGoogle() {
    if (nativeApp()) return { ok: false, error: NATIVE_GOOGLE };
    if (mode !== 'cloud') return { ok: false, error: 'Entrar con Google necesita la versión publicada del juego.' };
    try {
      const cred = await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
      await openCloud(cred.user, { name: displayNameOf(cred.user) });
      return { ok: true, isNew: !save.partner };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  /** Cambia el nombre que se ve en la partida (al elegir apodo). */
  function setName(n) {
    if (!save || guest) return;
    save.name = n; user = n;
    commit();
  }

  function playAsGuest() {
    user = 'Invitado'; key = null; guest = true; uid = null;
    save = newSave('Invitado');
    touchPerms();
    if (mode === 'local') remove(K_SES);
    return { ok: true, isNew: true };
  }

  /**
   * Guarda la partida actual (no hace nada en modo invitado). En el navegador,
   * al momento; en la nube:
   * @param urgent  true: lo que vale algo (tiradas, compras, Pokémon, premios): enseguida
   *                'run': al acabar una partida (como mucho cada 30 min) · false: cada 2 h
   */
  function commit(urgent = false) {
    if (guest || !key || !save) return false;
    save.updated = Date.now();
    fold(save);
    if (mode === 'local') return write(K_SAVE + key, save);
    const wrote = write(K_CLOUD + uid, save);
    pending = true;
    setSync('pending');
    const gap = urgent === 'run' ? PUSH_GAP_RUN : urgent ? PUSH_GAP_URGENT : PUSH_GAP;
    schedulePush(Math.max(1200, gap - (Date.now() - lastPush)));
    return wrote;
  }

  /** Guardado "sin prisa" para mitad de partida: se hace cuando el navegador está ocioso (un commit
   *  serializa el save entero y escribe en localStorage de forma síncrona: un tirón en móviles lentos). */
  let idleCommit = false;
  function commitIdle() {
    if (idleCommit) return;
    idleCommit = true;
    const run = () => { idleCommit = false; try { commit(); } catch (e) { if (G.Diag) G.Diag.err('commitIdle', e); } };
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 5000 });
    else setTimeout(run, 800);
  }

  /** Funciones que se ejecutan al cerrar sesión o borrar la cuenta (amigos, salas...). */
  const leaveHooks = [];

  async function logout() {
    for (const fn of leaveHooks) { try { await fn('logout'); } catch (e) { /* nada */ } }
    if (mode === 'cloud' && !guest && save) {
      if (pending) { try { await pushNow(); } catch (e) { /* queda la copia local */ } }
      stopListening();
      try { await auth.signOut(); } catch (e) { /* nada */ }
    } else if (mode === 'local' && !guest) {
      commit();
      remove(K_SES);
    }
    clearTimeout(pushT); clearTimeout(retryT);
    user = key = save = uid = null; guest = false; pending = false;
    setSync(mode === 'cloud' ? 'ok' : 'local');
  }

  function nameAccount() { return !!(auth && auth.currentUser && (auth.currentUser.email || '').endsWith('@' + NAME_DOMAIN)); }

  /*
   * Recuperar la cuenta: las de nombre y contraseña no tienen correo de verdad
   * (no se les puede mandar un enlace), así que se les ofrece VINCULAR su Gmail:
   * si un día olvidan la contraseña, entran con Google y es la misma cuenta.
   * Lo hace el sistema de cuentas de Firebase (gratis): ni una lectura ni una
   * escritura de la base de datos.
   */
  function hasGoogle() {
    const u = auth && auth.currentUser;
    return !!(u && u.providerData.some(p => p.providerId === 'google.com'));
  }
  async function linkGoogle() {
    if (nativeApp()) return { ok: false, error: NATIVE_GOOGLE };
    if (!auth || !auth.currentUser) return { ok: false, error: 'Inicia sesión primero.' };
    try {
      await auth.currentUser.linkWithPopup(new firebase.auth.GoogleAuthProvider());
      return { ok: true };
    } catch (e) {
      const c = (e && e.code) || '';
      if (c === 'auth/provider-already-linked') return { ok: true };
      if (c === 'auth/credential-already-in-use' || c === 'auth/email-already-in-use')
        return { ok: false, error: 'Ese Gmail ya tiene su propia cuenta del juego. Usa otro Gmail.' };
      return { ok: false, error: authError(e) };
    }
  }

  /**
   * Borra la cuenta y la partida (en la nube o en este navegador).
   * @param pass  contraseña (cuentas de nombre y contraseña)
   */
  async function deleteAccount(pass) {
    if (guest || !key) return { ok: false, error: 'No hay cuenta que borrar.' };
    if (mode === 'local') {
      const accs = read(K_ACC) || {};
      delete accs[key];
      write(K_ACC, accs);
      remove(K_SAVE + key); remove(K_SAVE + key + '.bak'); remove(K_SAVE + key + '.bad'); remove(K_SES);
      user = key = save = null;
      return { ok: true };
    }
    try {
      // Primero se confirma quién eres: Firebase sólo deja borrar la cuenta si
      // se ha entrado hace poco. Antes se borraban los datos y luego fallaba
      // ese último paso: la cuenta quedaba vacía pero existía y su nombre no
      // se podía volver a usar.
      const cu = auth.currentUser;
      if (nameAccount()) {
        if (!pass) return { ok: false, error: 'Escribe tu contraseña.' };
        await cu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(cu.email, pass));
      } else {
        if (nativeApp()) return { ok: false, error: NATIVE_GOOGLE };
        await cu.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
      }
      clearTimeout(pushT); clearTimeout(retryT); pending = false;
      stopListening();
      for (const fn of leaveHooks) await fn('delete');
      await docRef().delete();
      remove(K_CLOUD + uid);
      await auth.currentUser.delete();
      user = key = save = uid = null;
      return { ok: true };
    } catch (e) { return { ok: false, error: authError(e) }; }
  }

  // ---------------- helpers de partida ----------------

  function owns(dex) { return !!(save && save.owned[dex]); }

  function fillIvs(s) {
    if (!s || !s.owned) return;
    for (const d of Object.keys(s.owned)) {
      const o = s.owned[d];
      if (!o || typeof o !== 'object') continue;
      o.iv = G.IVs ? (G.IVs.parse(o.iv) || G.IVs.neutral()) : (o.iv || { hp: 14, atk: 14, spd: 14 });
    }
  }

  function grant(dex, from) {
    if (!save.owned[dex]) save.owned[dex] = { at: Date.now(), from, iv: G.IVs ? G.IVs.roll() : { hp: 14, atk: 14, spd: 14 } };
    else if (!save.owned[dex].iv) save.owned[dex].iv = G.IVs ? G.IVs.neutral() : { hp: 14, atk: 14, spd: 14 };
  }

  function ownsShiny(dex) { return !!(save && save.shiny && save.shiny[dex]); }

  /** Favoritos de la colección. */
  function isFav(dex) { return !!(save && save.dfav && +save.dfav[dex] > 0); }
  function setFav(dex, on) {
    if (!save) return;
    save.dfav = save.dfav || {};
    save.dfav[dex] = on ? Date.now() : -Date.now();
    commit();
  }

  /** Mejoras compradas para un Pokémon: { id -> nivel }. */
  function upgradesOf(dex) {
    if (!save) return {};
    save.pupg = save.pupg || {};
    const d = G.Evo ? G.Evo.rootOf(+dex) : dex;
    return save.pupg[d] || (save.pupg[d] = {});
  }

  function traitRoot(dex) { return G.Evo ? G.Evo.rootOf(+dex) : +dex; }

  /** Traits coleccionadas de una especie: { id -> true }. */
  function traitsOwn(dex) {
    if (!save) return {};
    save.ptraitOwn = save.ptraitOwn || {};
    const d = traitRoot(dex);
    return save.ptraitOwn[d] || (save.ptraitOwn[d] = {});
  }

  /** Huecos de Trait equipados (hoy 1). */
  function traitsSel(dex) {
    if (!save) return [null];
    save.ptraitSel = save.ptraitSel || {};
    const d = traitRoot(dex);
    const n = G.Traits ? G.Traits.slotsOf(d) : 1;
    let a = save.ptraitSel[d];
    if (!Array.isArray(a)) a = [];
    const own = traitsOwn(d);
    a = a.slice(0, n);
    while (a.length < n) a.push(null);
    for (let i = 0; i < n; i++) {
      if (a[i] && (!own[a[i]] || (G.Traits && !G.Traits.parse(a[i])))) a[i] = null;
    }
    save.ptraitSel[d] = a;
    return a;
  }

  function setTraitSlot(dex, i, id) {
    const sel = traitsSel(dex);
    if (i < 0 || i >= sel.length) return;
    const next = (id && traitsOwn(dex)[id]) ? id : null;
    if (next) {
      for (let j = 0; j < sel.length; j++) if (j !== i && sel[j] === next) sel[j] = null;
    }
    sel[i] = next;
  }

  function masteryOf(dex) {
    return G.Mastery ? G.Mastery.of(dex) : { kills: 0, done: 0 };
  }

  /** Mejoras del entrenador: { id -> nivel }. */
  function trainerOf() {
    if (!save) return {};
    save.tupg = save.tupg || {};
    return save.tupg;
  }

  /** Da la versión shiny (y la normal, si no la tenía). Propaga a toda la línea. Devuelve true si alguna forma nueva. */
  function grantShiny(dex, from) {
    grant(dex, from);
    save.shiny = save.shiny || {};
    return G.ShinyFamily ? G.ShinyFamily.grantLine(save, dex, from) : (() => {
      if (save.shiny[dex]) return false;
      save.shiny[dex] = { at: Date.now(), from };
      return true;
    })();
  }

  /** ?dev: suma tickets al save actual (libreta incluida) y sube a la nube si hay cuenta. */
  function debugTickets(t1 = 0, t10 = 0) {
    if (!save) return null;
    save.tickets = save.tickets || { t1: 0, t10: 0 };
    save.led = ledOf(save, DEV);
    const a1 = Math.max(0, t1 | 0), a10 = Math.max(0, t10 | 0);
    if (a1) addTo(save.led, DEV, 't1', a1);
    if (a10) addTo(save.led, DEV, 't10', a10);
    save.tickets.t1 = Math.max(0, ledSum(save.led, 't1'));
    save.tickets.t10 = Math.max(0, ledSum(save.led, 't10'));
    commit(true);
    if (G.UI && G.UI.refreshCoins) G.UI.refreshCoins();
    if (G.UI && G.UI.toast) G.UI.toast('Dev: +' + a1 + ' tickets, +' + a10 + ' ×10');
    return { t1: save.tickets.t1, t10: save.tickets.t10 };
  }

  const pub = {
    ready, register, login, loginWithGoogle, playAsGuest, logout, commit, commitIdle, deleteAccount, flush: pushNow, saveNow,
    owns, grant, ownsShiny, grantShiny, merge, setName, upgradesOf, trainerOf, isFav, setFav,
    traitsOwn, traitsSel, setTraitSlot, masteryOf,
    onSync(fn) { listeners.add(fn); },
    onLeave(fn) { leaveHooks.push(fn); },
    /** Acceso de bajo nivel para los módulos de red (sólo en modo nube). */
    get fb() { return mode === 'cloud' ? { auth, fs, rtdb, uid, emulator: !!(G.FIREBASE_CONFIG || {}).emulator, emulatorHost: emulatorHost(G.FIREBASE_CONFIG || {}) } : null; },
    /** ¿Está disponible lo online (amigos, ranking, multijugador)? */
    get online() { return mode === 'cloud' && !guest && !!uid && !!save; },
    /** ¿La cuenta es de usuario y contraseña (no de Google)? */
    get nameAccount() { return nameAccount(); },
    get hasGoogle() { return hasGoogle(); }, linkGoogle,
    get mode() { return mode; },
    get localReason() { return localReason; },
    get syncState() { return syncState; },
    get user() { return user; },
    get guest() { return guest; },
    get save() { return save; },
    get loggedIn() { return !!save; },
    get storageOk() { return storageOk; },
    START_COINS
  };
  if (typeof location !== 'undefined' && /[?&]dev\b/.test(location.search)) pub.debugTickets = debugTickets;
  return pub;
})();
