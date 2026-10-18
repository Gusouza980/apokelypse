/* ============ ivs.js — valores individuales (PS / AT / VE) ============
 * Cada copia de un Pokémon tiene 3 IVs de 0 a 31. El 0 vale el 70 % del
 * stat base y el 31, el 135 %. La media de un Pokémon viejo (sin IVs) se
 * rellena con 14, que deja el stat casi igual que antes (~99 %).
 */
G.IVs = (() => {
  const MAX = 31;
  const MIN_MUL = 0.70;
  const MAX_MUL = 1.35;
  const NEUTRAL = 14;

  function clamp(n) { return G.U.clamp(n | 0, 0, MAX); }
  function parse(v) {
    if (!v || typeof v !== 'object') return null;
    return { hp: clamp(v.hp), atk: clamp(v.atk), spd: clamp(v.spd) };
  }
  function roll() {
    const r = () => (Math.random() * (MAX + 1)) | 0;
    return { hp: r(), atk: r(), spd: r() };
  }
  function neutral() { return { hp: NEUTRAL, atk: NEUTRAL, spd: NEUTRAL }; }
  function total(iv) { iv = parse(iv) || { hp: 0, atk: 0, spd: 0 }; return iv.hp + iv.atk + iv.spd; }
  function pct(iv) { return Math.round(total(iv) / (MAX * 3) * 100); }
  function mul(n) { return MIN_MUL + (clamp(n) / MAX) * (MAX_MUL - MIN_MUL); }
  function apply(st, iv) {
    const v = parse(iv);
    if (!v || !st) return st;
    return {
      hp: Math.round(st.hp * mul(v.hp)),
      atk: Math.round(st.atk * mul(v.atk) * 100) / 100,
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
    const v = parse(iv) || { hp: 0, atk: 0, spd: 0 };
    return 'Vida ' + v.hp + ' · Ataque ' + v.atk + ' · Velocidad ' + v.spd;
  }
  function cmp(a, b) { return pct(a) - pct(b); }

  return { MAX, MIN_MUL, MAX_MUL, NEUTRAL, roll, parse, neutral, total, pct, mul, apply, of, set, tip, cmp, rootDex };
})();
