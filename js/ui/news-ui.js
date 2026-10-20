/* ============ news-ui.js — "Novedades" ============
 * Botón en la barra de arriba que abre la lista de cambios del juego
 * (js/data/changelog.js). Lleva un punto mientras haya algo que no has visto.
 */
G.NewsUI = (() => {
  const $ = G.UI.$;
  const KEY = 'ps.news.seen';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const latest = () => (G.CHANGELOG[0] || {}).d || '';
  function seen() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }

  function init() {
    const b = $('btn-news');
    b.innerHTML = G.Icons.html('book', 18) + ` <span>${G.T ? G.T('Novedades') : 'Novedades'}</span><i class="dot"></i>`;
    b.onclick = open;
    $('news-close').onclick = close;
    refresh();
  }
  function refresh() { $('btn-news').classList.toggle('new', seen() < latest()); }

  function fmt(d) {
    const [y, m, day] = d.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString(G.I18n.locale(), { day: 'numeric', month: 'long', year: 'numeric' });
  }

  const TAG = {
    new: ['Nuevo', 'Nouveau', 'Novità', 'Novidades', '新增', '新增'],
    chg: ['Cambios', 'Modifications', 'Modifiche', 'Alterações', '变更', '變更'],
    fix: ['Arreglos', 'Corrections', 'Correzioni', 'Correções', '修复', '修正']
  };
  const TAG_EN = { new: 'New', chg: 'Changes', fix: 'Fixes' };
  const TAG_IDX = { fr: 1, it: 2, pt: 3, 'zh-Hans': 4, 'zh-Hant': 5 };

  function partLabel(k) {
    const l = G.I18n.lang;
    if (l === 'es') return TAG[k][0];
    if (l === 'en') return TAG_EN[k];
    const i = TAG_IDX[l];
    return i != null ? TAG[k][i] : G.T(TAG[k][0]);
  }

  function open() {
    const line = pair => G.I18n.pick(pair);
    const PARTS = [['new', 'new'], ['chg', 'chg'], ['fix', 'fix']];
    $('news-body').innerHTML = G.CHANGELOG.map(v =>
      `<div class="news-day" translate="no"><h3>${esc(v.title ? line(v.title) : '')}<small>${fmt(v.d)}</small></h3>` +
      PARTS.filter(([k]) => v[k] && v[k].length).map(([k]) =>
        `<div class="news-part"><span class="news-tag ${k}">${esc(partLabel(k))}</span><ul>${v[k].map(entry => `<li>${esc(line(entry))}</li>`).join('')}</ul></div>`).join('') +
      '</div>').join('');
    $('news-body').scrollTop = 0;
    $('scr-news').classList.remove('hidden');
    try { localStorage.setItem(KEY, latest()); } catch (e) { /* nada */ }
    refresh();
  }
  function close() { $('scr-news').classList.add('hidden'); }

  return { init, open, close };
})();
