/* ============ iv-fx.js — efeitos visuais do Pokémon perfeito (IV 100 %) ============
 * Qual efeito aparece nos Pokémon com os seis IVs em 31 (G.IVs.isPerfect).
 * O desenho vive em core/iv-fx-draw.js; aqui só estão o catálogo, a posse e a escolha.
 *
 *   save.fxOwn  { id -> { at } }   efeitos comprados (o pilar é grátis e não se guarda)
 *   save.fxPick { perfect: id }    efeito escolhido (Personalización → Pokémon perfeito)
 *
 * Os comprados se vendem na Tienda Kecleon (key 'fx:<id>' em G.Shop.buy) por PRICE
 * Pokémonedas. Ao fundir duas cópias do save, a posse é a união (db.js, merge).
 */
G.IvFx = (() => {
  const PRICE = 30000;
  const DEFAULT = 'pilar';
  const NONE = 'none';            // escolha "sem efeito"
  const ORDER = ['pilar', 'holo', 'cromo', NONE];
  const CATALOG = {
    none: { name: 'Sin efecto', price: 0,
      desc: 'El Pokémon se ve normal, sin ningún efecto.' },
    pilar: { name: 'Pilar de luz', price: 0,
      desc: 'Una columna de luz sube desde el suelo detrás del Pokémon, con partículas flotando hacia arriba.' },
    holo: { name: 'Holo', price: PRICE,
      desc: 'Un arcoíris metálico recorre el sprite, como una carta holográfica, y un destello cruza el cuerpo.' },
    cromo: { name: 'Rastro cromático', price: PRICE,
      desc: 'Copias cian y magenta se separan del sprite y dejan rastro; de vez en cuando un glitch lo desplaza.' }
  };

  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const save = () => (G.DB && G.DB.save) || null;
  const valid = id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(CATALOG, id);

  const owns = id => {
    if (!valid(id)) return false;
    if (!CATALOG[id].price) return true;
    const s = save();
    return !!(s && isObj(s.fxOwn) && s.fxOwn[id]);
  };

  /** Efeito escolhido (se não for válido ou não for do jogador, o pilar). */
  function current() {
    const s = save();
    const id = s && isObj(s.fxPick) ? s.fxPick.perfect : null;
    return owns(id) ? id : DEFAULT;
  }

  /** Efeito a desenhar: `force` (prévia na página) ou o escolhido. */
  const resolve = force => (valid(force) ? force : current());

  function pick(id) {
    const s = save();
    if (!s || !owns(id)) return { ok: false };
    if (!isObj(s.fxPick)) s.fxPick = {};
    s.fxPick.perfect = id;
    G.DB.commit(true);
    return { ok: true };
  }

  /** Compra na loja. → { ok, error? } */
  function buy(id) {
    const s = save();
    if (!s || !valid(id) || !CATALOG[id].price) return { ok: false };
    if (owns(id)) return { ok: false, error: 'Ya tienes ese efecto.' };
    if (s.coins < CATALOG[id].price) return { ok: false, error: 'No tienes Pokémonedas suficientes.' };
    s.coins -= CATALOG[id].price;
    if (!isObj(s.fxOwn)) s.fxOwn = {};
    s.fxOwn[id] = { at: Date.now() };
    G.DB.commit(true);
    return { ok: true };
  }

  /** Limpa o save (db.js): só ids do catálogo pagos, e a escolha tem de ser possuída. */
  function sanitize(s) {
    if (!isObj(s.fxOwn)) s.fxOwn = {};
    for (const id of Object.keys(s.fxOwn)) {
      if (!valid(id) || !CATALOG[id].price || !isObj(s.fxOwn[id])) delete s.fxOwn[id];
      else s.fxOwn[id].at = +s.fxOwn[id].at > 0 ? +s.fxOwn[id].at : 0;
    }
    if (!isObj(s.fxPick)) s.fxPick = {};
    if (!valid(s.fxPick.perfect) || (CATALOG[s.fxPick.perfect].price && !s.fxOwn[s.fxPick.perfect])) s.fxPick.perfect = DEFAULT;
  }

  /** Fusão (db.js): `r` (a mais nova) recebe os comprados de `older`. */
  function mergeInto(r, older) {
    if (!isObj(r.fxOwn)) r.fxOwn = {};
    const o = older && isObj(older.fxOwn) ? older.fxOwn : {};
    for (const id of Object.keys(o)) {
      if (!valid(id) || !isObj(o[id])) continue;
      if (!r.fxOwn[id] || (+o[id].at || 0) < (+r.fxOwn[id].at || 0)) r.fxOwn[id] = o[id];
    }
    if (!isObj(r.fxPick)) r.fxPick = isObj(older && older.fxPick) ? Object.assign({}, older.fxPick) : {};
  }

  const count = s => (s && isObj(s.fxOwn) ? Object.keys(s.fxOwn).length : 0);

  return { PRICE, DEFAULT, NONE, ORDER, CATALOG, valid, owns, current, resolve, pick, buy, sanitize, mergeInto, count };
})();
