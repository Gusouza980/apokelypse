/* ============ shell.js — navegação lateral (modelo C) ============ */
G.Shell = (() => {
  const $ = id => document.getElementById(id);

  const NAV = [
    ['play', 'ball', 'Jugar'],
    ['dex', 'book', 'Pokémon'],
    ['upgrades', 'up', 'Mejoras'],
    ['mastery', 'medal2', 'Maestría'],
    ['research', 'research', 'Investigación'],
    ['gacha', 'ball4', 'Gacha'],
    ['shop', 'shop', 'Tienda Kecleon'],
    ...(G.Season && G.Season.is('halloween') ? [['mimikyu', 'bag', 'Tienda Mimikyu']] : []),
    ...(G.Season && G.Season.is('natal') ? [['delibird', 'bag', 'Tienda Delibird']] : []),
    ['bag', 'bag', 'Mochila'],
    ['custom', 'star', 'Personalización'],
    ['goals', 'medal3', 'Misiones'],
    ['friends', 'friends', 'Amigos'],
    ['rank', 'trophy', 'Ranking'],
  ];

  const SCREEN_GO = {
    'scr-menu': 'play',
    'scr-dex': 'dex',
    'scr-diff': 'play',
    'scr-upgrades': 'upgrades',
    'scr-mastery': 'mastery',
    'scr-research': 'research',
    'scr-gacha': 'gacha',
    'scr-shop': 'shop',
    'scr-mimikyu': 'mimikyu',
    'scr-delibird': 'delibird',
    'scr-bag': 'bag',
    'scr-custom': 'custom',
    'scr-goals': 'goals',
    'scr-friends': 'friends',
    'scr-rank': 'rank',
    'scr-settings': 'settings',
  };

  const NAV_SUB = {
    play: '',
    dex: 'Tu colección',
    upgrades: 'Haz más fuerte cada run',
    mastery: '0 / 540',
    research: '0 / 144',
    gacha: '9 regiones · Pokémon y shinies',
    shop: 'Mentas, Cápsulas y MT',
    mimikyu: 'Cambia calabazas por premios',
    delibird: 'Cambia bastones de caramelo por premios',
    bag: 'Megapiedras, objetos permanentes y MT',
    custom: 'Efectos y estilo visual',
    goals: 'Misiones, logros y perfil',
    friends: 'Juega en grupo, hasta 4',
    rank: 'Quién aguanta más',
    settings: 'Sonido, gráficos, controles y cuenta',
  };

  function navSub(go) { return document.getElementById('shell-sub-' + go); }

  function setSub(go, text, gold) {
    const el = navSub(go);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('gold', !!gold);
  }

  function init() {
    const nav = $('shell-nav');
    if (!nav) return;
    nav.setAttribute('aria-label', G.T ? G.T('Menú principal') : 'Menú principal');
    nav.innerHTML = `
      <div class="shell-brand">
        <img class="logo-img" src="assets/logo.png" alt="Apokelypse" width="1599" height="510" translate="no">
      </div>`;
    for (const [go, ico, label] of NAV) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'shell-nav-item';
      b.dataset.go = go;
      b.dataset.sfx = 'click';
      const sub = NAV_SUB[go] ? G.T(NAV_SUB[go]) : '';
      const icoHtml = go === 'mimikyu'
        ? '<img class="mim-nav-ico" src="assets/ui/abobora.png" alt="">'
        : go === 'delibird'
          ? '<img class="mim-nav-ico" src="assets/ui/bastao-doce.png" alt="">'
          : G.Icons.html(ico, 22);
      b.innerHTML = `<span class="mi-ico">${icoHtml}</span>
        <span class="shell-nav-text"><span class="shell-lbl">${G.T(label)}</span>
        <small class="shell-nav-sub" id="shell-sub-${go}">${sub}</small></span>`;
      b.onclick = () => G.MenuUI.navigate(go);
      nav.appendChild(b);
    }
    const set = document.createElement('button');
    set.type = 'button';
    set.className = 'shell-nav-item settings-item';
    set.dataset.go = 'settings';
    set.dataset.sfx = 'click';
    set.innerHTML = `<span class="mi-ico">${G.Icons.html('gear', 22)}</span>
      <span class="shell-nav-text"><span class="shell-lbl">${G.T('Ajustes')}</span>
      <small class="shell-nav-sub" id="shell-sub-settings">${G.T(NAV_SUB.settings)}</small></span>`;
    set.onclick = () => G.MenuUI.navigate('settings');
    nav.appendChild(set);
  }

  function setActive(go) {
    const nav = $('shell-nav');
    if (!nav) return;
    nav.querySelectorAll('.shell-nav-item').forEach(el => {
      el.classList.toggle('on', !!go && el.dataset.go === go);
    });
  }

  function syncScreen(screenId) {
    setActive(SCREEN_GO[screenId] || '');
  }

  function visible(on) {
    const shell = $('app-shell');
    if (shell) shell.classList.toggle('hidden', !on);
  }

  return { init, setActive, syncScreen, visible, setSub, navSub };
})();
