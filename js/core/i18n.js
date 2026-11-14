/* ============ i18n.js — idiomas (ES / EN / PT-BR / FR / IT / ZH) ============
 * El juego está escrito en español. Si el idioma no es español, todo texto que
 * se enseña se traduce con el diccionario (lang-*.js), sin tener
 * que tocar cada pantalla:
 *   - el DOM (menús, cartas, avisos...) con un MutationObserver,
 *   - el canvas (HUD, avisos, números) envolviendo fillText/strokeText,
 *   - confirm()/alert().
 *
 * El diccionario usa el texto español como clave. Tres niveles:
 *   1. frase exacta                    'Volver' -> 'Back'
 *   2. patrón con huecos {x}           '¡Has conseguido a {x} shiny!' -> 'You got a shiny {x}!'
 *                                      (lo que cae en el hueco también se traduce)
 *   3. trozos dentro de un texto más largo, sólo palabras enteras
 * Lo que escriben los jugadores (apodos) va marcado con translate="no".
 *
 * En portugués, los nombres de movimientos se quedan en inglés (Flamethrower…).
 *
 * Idioma: el elegido en Ajustes; si no, /en/ o /pt/ en la dirección o el del
 * navegador (español / portugués si el navegador lo está; si no, inglés).
 */
G.I18n = (() => {
  const KEY = 'ps.lang';
  const choices = [
    ['es', 'Español'], ['pt', 'Português'], ['en', 'English'],
    ['fr', 'Français'], ['it', 'Italiano'],
    ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文']
  ];
  const OK = Object.fromEntries(choices.map(([id]) => [id, 1]));
  const ALIAS = { 'pt-BR': 'pt', 'pt-br': 'pt', 'zh-cn': 'zh-Hans', 'zh-CN': 'zh-Hans',
                  'zh-tw': 'zh-Hant', 'zh-TW': 'zh-Hant', 'zh-hk': 'zh-Hant', 'zh-HK': 'zh-Hant' };
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* nada */ }
  if (saved && ALIAS[saved]) saved = ALIAS[saved];
  const byPath = /\/en(\/|$)/.test(location.pathname) ? 'en'
    : /\/pt(\/|$)/.test(location.pathname) ? 'pt'
    : /\/fr(\/|$)/.test(location.pathname) ? 'fr'
    : /\/it(\/|$)/.test(location.pathname) ? 'it'
    : /\/zh-tw(\/|$)/.test(location.pathname) || /\/zh-hant(\/|$)/.test(location.pathname) ? 'zh-Hant'
    : /\/zh(\/|$)/.test(location.pathname) ? 'zh-Hans' : null;
  const nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'es').toLowerCase().replace(/_/g, '-');
  const fromNav = nav.startsWith('pt') ? 'pt'
    : nav.startsWith('es') ? 'es'
    : nav.startsWith('fr') ? 'fr'
    : nav.startsWith('it') ? 'it'
    : /^zh/.test(nav) ? ((nav.includes('hant') || /zh-(tw|hk|mo)/.test(nav)) ? 'zh-Hant' : 'zh-Hans')
    : 'en';
  const lang = OK[saved] ? saved : byPath || fromNav;
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang === 'zh-Hans' ? 'zh-CN' : lang === 'zh-Hant' ? 'zh-TW' : lang;

  const exact = new Map(), exactLow = new Map();
  let patterns = [], frag = null, fragLow = null, fragMap = new Map();
  const cache = new Map();
  const L = '\\p{L}\\p{N}';
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /** Añade traducciones { 'texto en español': 'English text' }. */
  function add(dict) {
    const fr = [];
    for (const [es, en] of Object.entries(dict)) {
      if (!en || es === en) continue;
      if (es.includes('{x}')) {
        const parts = es.split('{x}').map(reEsc);
        patterns.push({ re: new RegExp('^' + parts.join('(.+?)') + '$', 'u'), reI: new RegExp('^' + parts.join('(.+?)') + '$', 'iu'), en });
      } else {
        exact.set(es, en);
        exactLow.set(es.toLowerCase(), en);
        if (es.length >= 4 || /\s/.test(es)) { fr.push(es); fragMap.set(es.toLowerCase(), en); }
      }
    }
    // Una sola expresión con todos los trozos (los más largos primero), sólo palabras enteras.
    const all = [...fragMap.keys()].sort((a, b) => b.length - a.length).map(reEsc).join('|');
    frag = all ? new RegExp(`(?<![${L}])(${all})(?![${L}])`, 'giu') : null;
    cache.clear();
  }

  function keepCase(src, en) {
    if (src === src.toUpperCase() && /\p{L}/u.test(src)) return en.toUpperCase();
    return en;
  }

  /** Traduce un texto (sin espacios de los lados) al idioma actual. */
  function t(s) {
    if (lang === 'es' || !s || typeof s !== 'string') return s;
    if (!/\p{L}/u.test(s)) return s;
    const c = cache.get(s);
    if (c !== undefined) return c;
    let r = core(s);
    if (cache.size > 4000) cache.clear();
    cache.set(s, r);
    return r;
  }

  function core(s) {
    // Respeta los espacios de alrededor (nodos de texto del DOM).
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    // Los textos del HTML pueden ocupar varias líneas: se comparan con los espacios juntos.
    const lead = m[1], tail = m[3], body = m[2].replace(/\s+/g, ' ');
    if (!body) return s;
    const upper = body === body.toUpperCase() && /\p{L}/u.test(body);
    let r = exact.get(body);
    if (r === undefined && upper) { const e = exactLow.get(body.toLowerCase()); if (e !== undefined) r = keepCase(body, e); }
    if (r === undefined) {
      for (const p of patterns) {
        const mm = (upper ? p.reI : p.re).exec(body);
        if (!mm) continue;
        let i = 1;
        r = p.en.replace(/\{x\}/g, () => { const g = mm[i++]; return g === undefined ? '' : core(g); });
        r = keepCase(body, r);
        break;
      }
    }
    if (r === undefined && frag) {
      r = body.replace(frag, w => keepCase(w, fragMap.get(w.toLowerCase()) || w));
    }
    return lead + (r === undefined ? body : r) + tail;
  }

  /** Texto con huecos para el código: T('Nivel {x}', 5); I18n.f('¡{x} a {y}!', a, b) reemplaza {x},{y}… en orden. */
  function f(es, ...vals) {
    let i = 0;
    return t(es).replace(/\{[a-z]\}/g, () => {
      const v = vals[i++];
      return v === undefined ? '' : (typeof v === 'string' ? t(v) : String(v));
    });
  }

  // ---------------- DOM ----------------
  const ATTRS = ['placeholder', 'title', 'alt', 'aria-label'];
  const skipEl = el => !!(el && el.closest && el.closest('[translate="no"], script, style, code'));

  function doText(n) {
    const p = n.parentElement;
    if (!p || skipEl(p)) return;
    const v = n.nodeValue;
    if (n.__tr === v) return;
    const r = t(v);
    n.__tr = r;
    if (r !== v) n.nodeValue = r;
  }
  function doEl(el) {
    if (skipEl(el)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v) { const r = t(v); if (r !== v) el.setAttribute(a, r); }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    doEl(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = tw.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }

  function startDom() {
    if (lang === 'es') return;
    if (lang === 'en') {
      const EN_LINKS = { 'guia/': 'en/guide/', 'pokedex/': 'en/pokedex/' };
      document.querySelectorAll('a[href]').forEach(a => { const h = a.getAttribute('href'); if (EN_LINKS[h]) a.setAttribute('href', EN_LINKS[h]); });
    }
    walk(document.body);
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doEl(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    document.title = t(document.title);
  }

  // ---------------- canvas y ventanas del navegador ----------------
  if (lang !== 'es') {
    const P = CanvasRenderingContext2D.prototype;
    for (const k of ['fillText', 'strokeText', 'measureText']) {
      const orig = P[k];
      P[k] = function (s, ...a) { return orig.call(this, typeof s === 'string' ? t(s) : s, ...a); };
    }
    const oc = window.confirm, oa = window.alert;
    window.confirm = s => oc.call(window, t(s));
    window.alert = s => oa.call(window, t(s));
  }

  function set(l) {
    try { localStorage.setItem(KEY, l); } catch (e) { /* nada */ }
    location.reload();
  }

  /** Par [es, en, pt?]: en usa [1]; es usa [0]; resto traduce [0] (nunca cae en [1] si no es en). */
  function pick(arr) {
    if (arr == null) return '';
    if (typeof arr === 'string') return t(arr);
    const es = arr[0];
    if (lang === 'es') return es != null ? es : '';
    if (lang === 'en') return arr[1] != null ? arr[1] : (es != null ? es : '');
    if (lang === 'pt' && arr.length > 2 && arr[2] != null) return arr[2];
    if (es != null && es !== '') {
      const tr = t(es);
      if (tr !== es) return tr;
    }
    return es != null ? es : '';
  }

  /** Texto de changelog.js ([es, en]): inglés la columna en; otros el español (traducir con walk o T). */
  function changelogLine(pair) {
    if (pair == null) return '';
    if (typeof pair === 'string') return pair;
    if (lang === 'en') return pair[1] != null ? pair[1] : (pair[0] || '');
    return pair[0] || '';
  }

  function locale() {
    return { en: 'en-GB', pt: 'pt-BR', fr: 'fr-FR', it: 'it-IT', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }[lang] || 'es-ES';
  }

  return { lang, add, t, f, set, startDom, walk, pick, changelogLine, locale, choices };
})();
G.T = G.I18n.t;
