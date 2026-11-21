/* ============ main.js — arranque ============ */
(() => {
  // Si un archivo no llega a cargarse (conexión móvil que se corta), mejor
  // avisar que arrancar a medias.
  const NEED = ['U', 'I18n', 'Settings', 'DB', 'Audio', 'Input', 'Touch', 'Sprites', 'Camera', 'Moves', 'Enemies', 'Upgrades', 'Items',
                'Tiers', 'IVs', 'World', 'FX', 'Projectiles', 'EnemyMgr', 'Pickups', 'Player', 'Combat', 'Spawner', 'LevelUp', 'Gacha',
                'Rift', 'Weather', 'Progress', 'Hazards', 'Social', 'Net', 'Coop', 'Ranking', 'Icons', 'UI', 'HUD',
                'MenuUI', 'DiffUI', 'RunUI', 'SettingsUI', 'Funding', 'SupportUI', 'WikiUI', 'Game', 'Flow'];
  function broken() {
    // (En la versión publicada G no está en window: va encerrado, ver tools/build.js.)
    const miss = NEED.filter(k => typeof G !== 'object' || !G[k]);
    if (!miss.length) return false;
    const el = document.getElementById('boot');
    el.innerHTML = 'No se pudo cargar todo el juego (¿se cortó la conexión?).<br><button class="btn gold" style="margin-top:12px" onclick="location.reload()">Recargar</button>';
    console.warn('[Arranque] faltan:', miss.join(', '));
    return true;
  }

  // Mantenimiento (mudanza a servidores nuevos): no se entra ni se inicia
  // sesión, así no se escribe nada mientras se copian las cuentas y partidas.
  // Para probar en local: añade ?dev a la dirección.
  const MAINTENANCE = window.PS_MAINTENANCE === true || window.PS_MAINTENANCE === 'true' || window.PS_MAINTENANCE === '1';
  function maintenance() {
    if (!MAINTENANCE || /[?&]dev\b/.test(location.search)) return false;
    const lang = typeof G === 'object' && G.I18n ? G.I18n.lang
      : (/^pt/i.test(navigator.language || '') ? 'pt' : !/^es/i.test(navigator.language || '') ? 'en' : 'es');
    const el = document.getElementById('boot');
    el.setAttribute('translate', 'no');
    const copy = lang === 'en'
      ? { t: 'We are under maintenance.', p: 'We are moving the game to new servers so it can stay free for everyone. Your account, your save and your Pokémon are safe. Please come back in a few hours!', b: 'Try again' }
      : lang === 'pt'
      ? { t: 'Estamos em manutenção.', p: 'Estamos mudando o jogo para servidores novos para que continue grátis para todos. Sua conta, seu save e seus Pokémon estão a salvo. Volte em algumas horas!', b: 'Tentar de novo' }
      : { t: 'Estamos en mantenimiento.', p: 'Estamos mudando el juego a servidores nuevos para que siga siendo gratis para todos. Tu cuenta, tu partida y tus Pokémon están a salvo. ¡Vuelve en unas horas!', b: 'Volver a intentarlo' };
    el.innerHTML = '<div class="boot-in"><h1><img class="logo-img" src="assets/logo.png" alt="Apokelypse" width="1599" height="510" translate="no"></h1>' +
      '<p><b>' + copy.t + '</b></p><p>' + copy.p + '</p>' +
      '<button class="btn gold" style="margin-top:12px" onclick="location.reload()">' + copy.b + '</button></div>';
    return true;
  }

  function boot() {
    if (maintenance()) return;
    if (broken()) return;
    G.I18n.startDom();
    // Espera a la fuente pixel para que la UI no salte al cargarla.
    const fam = G.FONT_FAMILY || 'Silkscreen';
    const ready = document.fonts && document.fonts.load ? document.fonts.load('16px ' + fam) : Promise.resolve();
    // Con tope de 3 s: una fuente que no llega no debe dejar el juego en "Cargando…".
    Promise.race([ready, new Promise(r => setTimeout(r, 3000))]).catch(() => {}).then(() => G.Flow.boot());
  }
  const nativeApp = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot);
  else boot();

  // Instalable como app (PWA). Sólo con http(s): abierto con doble clic (file://) no hace falta.
  // En el APK (Capacitor) el service worker no se registra: interceptaba la apertura.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !nativeApp()) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('[PWA]', e.message)));
  }

  // Botón atrás de Android: durante la run no cierra el proceso.
  if (nativeApp()) {
    const App = window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (App && App.addListener) {
      App.addListener('backButton', () => {
        if (typeof G !== 'undefined' && G.Game && G.Game.state !== 'ui') return;
        App.exitApp();
      });
    }
  }
})();
