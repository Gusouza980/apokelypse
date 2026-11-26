/* ============ event-week.js — evento semanal: Koffing contra Cresselia ============
 * Run especial solo (Normal, región Sinnoh, jefe a los 10:00) que se juega sólo con Koffing.
 * Sólo salen Pokémon que le ganan al veneno (Tierra / Psíquico) y todos reciben −40 % de
 * daño de tipo veneno. Ganar da la skin shiny `toxico-aurora` (y el Koffing shiny, para poder
 * lucirla). Plan: docs/plans/2026-11-25-evento-koffing-cresselia.md
 *
 * Contrato con el resto del juego:
 *   G.Tiers.run.event === G.WeekEvent.ID   la run actual es la del evento
 *   G.WeekEvent.BOSS (488)                 el jefe a los `FINALE` s en lugar del de la región
 *   G.Game.win()                           al ganar, G.WeekEvent.reward() entrega el premio
 * Para apagar el evento basta quitar el <script> o pasar la fecha UNTIL.
 */
G.WeekEvent = (() => {
  const ID = 'koffing-cresselia';
  const DEX = 109;            // Koffing: el único que se puede llevar
  const BOSS = 488;           // Cresselia
  const REGION = 4;           // Sinnoh
  const FINALE = 10 * 60;     // el jefe sale a los 10:00
  const SKIN = 'toxico-aurora';
  const WEAK_TYPES = ['ground', 'psychic'];   // los únicos con ×2 contra veneno
  const POISON_TAKEN = 0.6;                   // −40 % de daño de veneno a los enemigos
  const NORMAL_DEALT = 0.6;                   // −40 % de daño de tus ataques de tipo normal
  const FROM = Date.parse('2026-11-25T00:00:00-03:00');
  const UNTIL = Date.parse('2026-11-29T23:59:59-03:00');   // domingo, hora de Brasilia

  let want = false;

  const isDev = () => !!(G.Tiers && G.Tiers.isDev && G.Tiers.isDev());

  /** ¿Está abierto el evento? Con ?dev siempre, para poder probarlo. */
  function active() {
    if (isDev()) return true;
    const n = Date.now();
    return n >= FROM && n <= UNTIL;
  }

  function msLeft() { return Math.max(0, UNTIL - Date.now()); }

  /** "3 d 4 h", "5 h 10 min", "12 min". */
  function leftText() {
    const m = Math.floor(msLeft() / 60000);
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    if (d) return d + ' d ' + h + ' h';
    if (h) return h + ' h ' + mi + ' min';
    return Math.max(1, mi) + ' min';
  }

  /** ¿La run en curso es la del evento? */
  function running() {
    const r = G.Tiers && G.Tiers.run;
    return !!(r && r.event === ID);
  }

  /** Empieza la run del evento (sólo en solitario). */
  function start() {
    if (!active() || (G.Social && G.Social.room)) return false;
    want = true;
    G.Game.startRun();
    want = false;
    return true;
  }

  /** G.Tiers.begin lo pregunta una vez: ¿esta run es la del evento? */
  function take() {
    const w = want;
    want = false;
    return w;
  }

  /** ¿Puede salir este Pokémon como salvaje o jefe en la run del evento? */
  function allows(p) {
    if (!running()) return true;
    return !!(p && p.types && p.types.some(t => WEAK_TYPES.includes(t)));
  }

  /** Multiplicador al daño de veneno que recibe el enemigo `e`. */
  function poisonMul(e) {
    return running() && e && !e.isPlayer ? POISON_TAKEN : 1;
  }

  /** Multiplicador al daño de tus ataques de tipo normal (sólo en la run del evento). */
  function normalMul() { return running() ? NORMAL_DEALT : 1; }

  /** Ya ganó el premio (la skin es la marca; viaja con el guardado y la nube). */
  function claimed() { return !!(G.Skins && G.Skins.owns(DEX, SKIN)); }

  /** Premio de la primera victoria: skin Tóxico Aurora + Koffing shiny. */
  function reward() {
    const s = G.DB && G.DB.save;
    if (!s || !running() || claimed()) return false;
    G.DB.grantShiny(DEX, 'event');
    G.Skins.grant(DEX, SKIN);
    G.DB.commit();
    if (G.Spawner && G.Spawner.say) G.Spawner.say('¡Skin Tóxico Aurora conseguida!', 4, true);
    return true;
  }

  return { ID, DEX, BOSS, REGION, FINALE, SKIN, WEAK_TYPES, active, msLeft, leftText, running, start, take, allows, poisonMul, normalMul, claimed, reward };
})();
