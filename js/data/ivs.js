/* ============ ivs.js — valores individuales (PS / AT / AE / DF / DE / VE) ============
 * Cada copia de un Pokémon tiene IVs de 0 a 31. El 0 vale el 70 % del
 * stat base y el 31, el 135 %. La media de un Pokémon viejo (sin IVs) se
 * rellena con 14, que deja el stat casi igual que antes (~99 %).
 *
 * Saves antiguos:
 *   - sólo hp/atk/spd: el Ataque Especial (spa) copia el de Ataque;
 *   - sin Defensa / Def. Esp.: 14 (neutro), para no cambiar el daño que
 *     ya recibían.
 */
G.IVs = (() => {
  const MAX = 31;
  const MIN_MUL = 0.70;
  const MAX_MUL = 1.35;
  const NEUTRAL = 14;
  const KEYS = ['hp', 'atk', 'spa', 'def', 'sdf', 'spd'];

  function clamp(n) { return G.U.clamp(n | 0, 0, MAX); }
  function parse(v) {
    if (!v || typeof v !== 'object') return null;
    const atk = clamp(v.atk);
    const spa = v.spa == null ? atk : clamp(v.spa);
    const def = v.def == null ? NEUTRAL : clamp(v.def);
    const sdf = v.sdf == null ? NEUTRAL : clamp(v.sdf);
    return { hp: clamp(v.hp), atk, spa, def, sdf, spd: clamp(v.spd) };
  }
  function roll() {
    const r = () => (Math.random() * (MAX + 1)) | 0;
    return { hp: r(), atk: r(), spa: r(), def: r(), sdf: r(), spd: r() };
  }
  function empty() { return { hp: 0, atk: 0, spa: 0, def: 0, sdf: 0, spd: 0 }; }
  function neutral() {
    return { hp: NEUTRAL, atk: NEUTRAL, spa: NEUTRAL, def: NEUTRAL, sdf: NEUTRAL, spd: NEUTRAL };
  }
  function total(iv) {
    iv = parse(iv) || empty();
    return iv.hp + iv.atk + iv.spa + iv.def + iv.sdf + iv.spd;
  }
  function pct(iv) { return Math.round(total(iv) / (MAX * KEYS.length) * 100); }
  function mul(n) { return MIN_MUL + (clamp(n) / MAX) * (MAX_MUL - MIN_MUL); }
  function apply(st, iv) {
    const v = parse(iv);
    if (!v || !st) return st;
    const pa0 = st.pa != null ? st.pa : st.atk;
    const sa0 = st.sa != null ? st.sa : st.atk;
    const pa = Math.round(pa0 * mul(v.atk) * 100) / 100;
    const sa = Math.round(sa0 * mul(v.spa) * 100) / 100;
    return {
      hp: Math.round(st.hp * mul(v.hp)),
      pa, sa,
      atk: Math.round(Math.max(pa, sa) * 100) / 100,
      df: Math.round((st.df || 75) * mul(v.def)),
      sd: Math.round((st.sd || 75) * mul(v.sdf)),
      spd: Math.round(st.spd * mul(v.spd))
    };
  }
  function rootDex(dex) { return G.Evo ? G.Evo.rootOf(+dex) : +dex; }
  function of(dex, save) {
    const s = save || (G.DB && G.DB.save);
    const o = s && s.owned && s.owned[rootDex(dex)];
    return parse(o && o.iv);
  }
  function set(dex, iv, save) {
    const s = save || (G.DB && G.DB.save);
    if (!s || !s.owned) return null;
    const d = rootDex(dex);
    if (!s.owned[d]) return null;
    s.owned[d].iv = parse(iv) || roll();
    return s.owned[d].iv;
  }
  function tip(iv) {
    const v = parse(iv) || empty();
    return 'Vida ' + v.hp + ' · Ataque ' + v.atk + ' · At. Esp. ' + v.spa
      + ' · Defensa ' + v.def + ' · Def. Esp. ' + v.sdf + ' · Velocidad ' + v.spd;
  }
  function cmp(a, b) { return pct(a) - pct(b); }

  return { MAX, MIN_MUL, MAX_MUL, NEUTRAL, KEYS, roll, parse, neutral, total, pct, mul, apply, of, set, tip, cmp, rootDex };
})();
