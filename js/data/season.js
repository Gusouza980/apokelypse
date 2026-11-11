/* ============ season.js — evento temporal ============
 * Interruptor único. Para volver a la interfaz de siempre, deja id en null.
 * El CSS (css/season-halloween.css) y los colores del canvas sólo entran
 * mientras id === 'halloween'. Quitar el <script> y el <link> también apaga
 * el evento: sin este archivo, la HUD usa los colores de siempre.
 */
G.Season = (() => {
  let id = 'halloween';

  const HUD = {
    allyFill: 'rgba(16,6,10,.84)',
    allyStroke: 'rgba(255,150,60,.6)',
    allyName: '#fff1e0',
    allyLvl: '#ffb020',
    allyXp: '#ff9a2e',
    allyLbl: '#d7b59a',
    radar: 'rgba(255,154,46,.7)',
    radarSoft: 'rgba(255,154,46,.28)',
    radarDot: '#ff9a2e',
    hint: 'rgba(232,196,160,.6)',
    dockFill: 'rgba(22,8,12,.78)',
    dockStroke: 'rgba(255,140,40,.38)',
    dockTitle: '#f0c49a',
    slotFill: 'rgba(12,6,10,.88)',
    slotEmpty: 'rgba(12,6,10,.45)',
    slotStroke: 'rgba(255,160,70,.32)',
    slotEmptyStroke: 'rgba(255,160,70,.16)',
    itemFill: 'rgba(48,22,8,.92)',
    itemStroke: '#ffb020',
    pauseFill: 'rgba(20,8,12,.82)',
    pauseStroke: '#e87820',
    pauseMark: '#ffe7c4',
    xp0: '#ff6a00',
    xp2: '#a855f7',
    boss: '#ff9a2e',
    bossGrad: 'linear-gradient(90deg,#ff7a18,#ffd56a)'
  };

  function on() { return id === 'halloween'; }

  /** Música de la pantalla de inicio: suspense mientras dura el evento. */
  function menuTrack() { return on() ? 'haunt' : 'village'; }

  /** Música del bioma en partida: el mismo tema de suspense durante Halloween. */
  function runTrack(biome) {
    if (on()) return 'haunt';
    const b = biome | 0;
    return G.BIOME_MUSIC[((b % G.BIOME_MUSIC.length) + G.BIOME_MUSIC.length) % G.BIOME_MUSIC.length];
  }

  function paint(key, fallback) {
    return on() && HUD[key] != null ? HUD[key] : fallback;
  }

  function apply() {
    const onNow = on();
    document.documentElement.classList.toggle('season-halloween', onNow);
    if (document.body) document.body.classList.toggle('season-halloween', onNow);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', onNow ? '#12080e' : '#0a1430');
  }

  function pumpkins(pl) { return pl && pl.pumpkins ? (pl.pumpkins | 0) : 0; }

  /** ~50 calabazas cada 2500 derrotas (2 % por abate). Sólo con el evento activo. */
  const KILL_RATE = 50 / 2500;
  /** Legendario de grieta (e.legend): 20 % de soltar 10 calabazas de golpe. */
  const LEGEND_RATE = 0.2;
  const LEGEND_PUMPKINS = 10;

  function onKill(pl, enemy) {
    if (!on() || !pl) return;
    if (G.Watch && G.Watch.viewing) return;
    if (G.Coop && G.Coop.active && !G.Coop.isHost) return;
    let n = 0;
    if (enemy && enemy.legend && Math.random() < LEGEND_RATE) n += LEGEND_PUMPKINS;
    if (Math.random() < KILL_RATE) n += 1;
    if (!n) return;
    pl.pumpkins = (pl.pumpkins | 0) + n;
    if (!enemy || !G.FX) return;
    const cy = enemy.y - (enemy.bodyH || 16) * 0.5;
    const big = n >= LEGEND_PUMPKINS;
    G.FX.dmgText(enemy.x, cy - 10, '+' + n, '#ffb020', true);
    G.FX.ring(enemy.x, enemy.y, big ? 8 : 5, big ? 52 : 30, '#ff9a2e', big ? 0.48 : 0.32, big ? 3 : 2);
  }

  apply();

  return { on, paint, apply, pumpkins, menuTrack, runTrack, onKill, killRate: KILL_RATE, legendRate: LEGEND_RATE, legendPumpkins: LEGEND_PUMPKINS };
})();
