/* Sólo en Docker. Apunta el juego al emulador de Firebase de este ordenador. */
(function () {
  var host = location.hostname;
  if (host === 'localhost' || host === '::1') host = '127.0.0.1';
  window.PS_FIREBASE_OVERRIDE = {
    apiKey: 'demo',
    authDomain: host,
    projectId: 'demo-ps',
    appId: 'demo',
    databaseURL: 'http://' + host + ':9000?ns=demo-ps-default-rtdb',
    emulator: true,
    emulatorHost: host,
    sdkBase: '/vendor/firebase/'
  };
})();
