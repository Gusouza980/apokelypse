/* ============ settings.js — ajustes de este dispositivo ============
 * Se guardan en el navegador (no en la cuenta): cada PC o móvil tiene los
 * suyos. El volumen lo guarda audio.js aparte.
 *
 *   quality     'auto' | 'high' | 'mid' | 'low'   efectos y partículas
 *   dmgNumbers  true/false                        números de daño
 *   calm        true/false                        menos sacudidas y destellos
 *   gachaAnim   true/false                        animación de la tragaperras del gacha
 *   fps         true/false                        contador de FPS
 *   stick       0.8 | 1 | 1.25                    tamaño del joystick táctil
 *   stickMode   'float' | 'fixed'                 joystick donde pones el dedo, o siempre en su sitio
 *   aim         'auto' | 'manual'                 auto: apunta al enemigo; manual: ratón / joystick de mira
 *   pad         { bar, pause, actives, stick, aim } | null dónde van los botones en móvil (centro, en
 *                                                 proporción a la pantalla); lo pone layout-ui.js
 *   gamepad     true/false                        jugar con mando (gamepad.js)
 *   padRumble   true/false                        que el mando vibre al recibir daño
 *   skillOpacity 0..1                             opacidad al dibujar tus ataques y los de aliados/coop
 *
 *   G.Settings.get('quality')  ·  G.Settings.set('fps', true)  ·  G.Settings.on(fn)
 *   G.Settings.skillAlpha(f)  multiplicador 0..1 para el dibujo de ataques amigos
 *   G.Settings.fx   nivel efectivo 0 (bajo) .. 2 (alto), ya resuelto el 'auto'
 */
G.Settings = (() => {
  const KEY = 'ps.settings';
  const DEF = { quality: 'auto', dmgNumbers: true, calm: false, gachaAnim: true, fps: false, stick: 1, stickMode: 'float', aim: 'auto', pad: null, gamepad: true, padRumble: true, skillOpacity: 1 };
  let s = Object.assign({}, DEF);
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* nada */ }
  const fns = new Set();

  // Calidad automática: empieza alta (media en móvil) y baja si va a tirones.
  const touchy = matchMedia('(pointer: coarse)').matches;
  let autoLevel = touchy ? 1 : 2;
  let acc = 0, frames = 0, slowT = 0, fastT = 0;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* nada */ } }
  function get(k) { return s[k]; }
  function set(k, v) { s[k] = v; save(); fns.forEach(fn => { try { fn(k, v); } catch (e) { /* nada */ } }); }

  /** Opacidad de ataques amigos (0 ocultos, 1 completos). */
  function skillAlpha(factor = 1) {
    const v = s.skillOpacity;
    const o = typeof v === 'number' && Number.isFinite(v) ? v : 1;
    return G.U.clamp(o, 0, 1) * factor;
  }

  /** Lo llama el bucle del juego en cada fotograma (sólo durante la partida). */
  function sample(dt) {
    if (s.quality !== 'auto' || dt <= 0) return;
    acc += dt; frames++;
    if (acc < 1) return;
    const fps = frames / acc;
    acc = 0; frames = 0;
    // 3 s seguidos por debajo de 45 FPS: baja un nivel; 8 s por encima de 57: sube.
    if (fps < 45) { slowT++; fastT = 0; } else if (fps > 57) { fastT++; slowT = 0; } else { slowT = fastT = 0; }
    if (slowT >= 3 && autoLevel > 0) {
      autoLevel--; slowT = 0;
      fns.forEach(fn => { try { fn('quality', s.quality); } catch (e) { /* nada */ } });
    }
    if (fastT >= 8 && autoLevel < (touchy ? 1 : 2)) {
      autoLevel++; fastT = 0;
      fns.forEach(fn => { try { fn('quality', s.quality); } catch (e) { /* nada */ } });
    }
  }

  return {
    get, set, sample, skillAlpha, DEF,
    on(fn) { fns.add(fn); },
    get all() { return Object.assign({}, s); },
    get fx() { return s.quality === 'auto' ? autoLevel : s.quality === 'high' ? 2 : s.quality === 'mid' ? 1 : 0; },
    get autoLevel() { return autoLevel; },
    get touch() { return touchy; }
  };
})();
