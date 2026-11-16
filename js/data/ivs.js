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

  /** Los seis stats en 31 (100 % en la ficha, sin redondeo). */
  function isPerfect(iv) {
    const v = parse(iv);
    if (!v) return false;
    return v.hp === MAX && v.atk === MAX && v.spa === MAX && v.def === MAX && v.sdf === MAX && v.spd === MAX;
  }

  /** Gacha: probabilidades peor / igual / mejor según bola (1–4). */
  const GACHA_OUTCOME = {
    1: { worse: 60, equal: 20, better: 20 },
    2: { worse: 45, equal: 15, better: 40 },
    3: { worse: 30, equal: 10, better: 60 },
    4: { worse: 10, equal: 5, better: 85 }
  };
  const GACHA_MASTER_PERFECT = 0.4;
  const MAX_TOTAL = MAX * KEYS.length;

  function pickGachaOutcome(ball) {
    const t = GACHA_OUTCOME[ball] || GACHA_OUTCOME[1];
    let x = Math.random() * 100;
    if (x < t.worse) return 'worse';
    x -= t.worse;
    if (x < t.equal) return 'equal';
    return 'better';
  }

  function fixGachaOutcome(outcome, refTot) {
    const canWorse = refTot > 0;
    const canBetter = refTot < MAX_TOTAL;
    if (outcome === 'worse' && !canWorse) outcome = canBetter ? 'better' : 'equal';
    else if (outcome === 'better' && !canBetter) outcome = canWorse ? 'worse' : 'equal';
    return outcome;
  }

  function buildTotal(targetSum) {
    if (targetSum < 0 || targetSum > MAX_TOTAL) return null;
    const iv = {};
    let rem = targetSum;
    for (let i = 0; i < KEYS.length; i++) {
      const left = KEYS.length - 1 - i;
      const lo = Math.max(0, rem - left * MAX);
      const hi = Math.min(MAX, rem);
      if (lo > hi) return null;
      const v = left === 0 ? rem : lo + ((Math.random() * (hi - lo + 1)) | 0);
      iv[KEYS[i]] = v;
      rem -= v;
    }
    return parse(iv);
  }

  function rollUntil(refTot, mode) {
    for (let i = 0; i < 200; i++) {
      const iv = roll();
      const t = total(iv);
      if (mode === 'worse' && t < refTot) return iv;
      if (mode === 'equal' && t === refTot) return iv;
      if (mode === 'better' && t > refTot) return iv;
    }
    return null;
  }

  function rollAllStatsBetter(ref) {
    for (let i = 0; i < 200; i++) {
      const iv = {};
      let ok = true;
      for (const k of KEYS) {
        const lo = ref[k] + 1;
        if (lo > MAX) { ok = false; break; }
        iv[k] = lo + ((Math.random() * (MAX - lo + 1)) | 0);
      }
      if (ok) return parse(iv);
    }
    const iv = Object.assign({}, ref);
    for (const k of KEYS) { if (iv[k] < MAX) iv[k]++; }
    return parse(iv);
  }

  /** IVs en gacha repetido: tabla por bola; ref = copia actual en la colección. */
  function rollGacha(ball, refIv) {
    const ref = parse(refIv);
    if (!ref) return roll();
    const b = G.U.clamp(ball | 0, 1, 4);
    const refTot = total(ref);
    let outcome = fixGachaOutcome(pickGachaOutcome(b), refTot);

    if (outcome === 'better' && b === 4 && Math.random() < GACHA_MASTER_PERFECT) {
      const perfect = rollAllStatsBetter(ref);
      if (perfect && total(perfect) > refTot) return perfect;
    }

    let iv = rollUntil(refTot, outcome);
    if (!iv) {
      if (outcome === 'worse') iv = buildTotal(Math.max(0, refTot - 1));
      else if (outcome === 'equal') iv = buildTotal(refTot);
      else iv = buildTotal(Math.min(MAX_TOTAL, refTot + 1));
    }
    return parse(iv) || roll();
  }

  return {
    MAX, MIN_MUL, MAX_MUL, NEUTRAL, KEYS, GACHA_OUTCOME, GACHA_MASTER_PERFECT,
    roll, parse, neutral, total, pct, mul, apply, of, set, tip, cmp, isPerfect, rootDex,
    pickGachaOutcome, rollGacha
  };
})();
