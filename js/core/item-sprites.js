/* ============ item-sprites.js — ícones PNG (PokeAPI → assets/items) ============
 * megastone:<dex> e item:<slug> no G.Icons.html; uso direto via G.ItemSprites.
 */
G.ItemSprites = (() => {
  const BASE = 'assets/items/';
  const CDN = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/';

  function slug(id) {
    id = String(id || '').trim().toLowerCase();
    return id || null;
  }

  function localUrl(slugId) {
    return BASE + slugId + '.png';
  }

  function cdnUrl(slugId) {
    return CDN + slugId + '.png';
  }

  function megaSlug(dex) {
    if (!G.MEGA_STONE_ITEM) return null;
    return G.MEGA_STONE_ITEM[String(+dex)] || null;
  }

  /** <img> pixelado; em ?dev tenta CDN se o arquivo local falhar. */
  function html(slugId, size = 32, cls = '') {
    slugId = slug(slugId);
    if (!slugId) return '';
    const px = Math.max(8, Math.round(+size || 32));
    const devCdn = typeof location !== 'undefined' && /\bdev\b/.test(location.search);
    const onerr = devCdn
      ? ` onerror="if(!this.dataset.fbk){this.dataset.fbk=1;this.src='${cdnUrl(slugId)}'}"`
      : '';
    const c = cls ? ` ${cls}` : '';
    return `<img class="item-spr pix${c}" src="${localUrl(slugId)}" width="${px}" height="${px}" alt="" draggable="false" loading="lazy" decoding="async"${onerr}>`;
  }

  function megaHtml(dex, size = 32, cls = '') {
    const id = megaSlug(dex);
    if (!id) return G.Icons ? G.Icons.html('bond', size, cls) : '';
    return html(id, size, cls);
  }

  return { BASE, CDN, slug, localUrl, cdnUrl, megaSlug, html, megaHtml };
})();
