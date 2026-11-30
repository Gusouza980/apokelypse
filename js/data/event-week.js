/* ============ event-week.js — evento semanal (run especial solo) ============
 * Cada evento es una entrada de EVENTS: un único Pokémon que se puede llevar, sólo salen
 * salvajes con ventaja de tipo sobre él, reciben menos daño de su tipo, sus ataques normales
 * pegan menos, las mejoras de Pokémon no cuentan y el jefe (legendario) sale a los 10:00.
 * Ganar da una skin shiny (y el Pokémon shiny, para poder lucirla).
 *
 * El evento activo es el de la fecha actual. Con ?dev, el más nuevo (o ?event=<id>).
 * Planes: docs/plans/2026-11-25-evento-koffing-cresselia.md · docs/plans/2026-12-02-evento-charmander-suicune.md
 *
 * Contrato con el resto del juego:
 *   G.Tiers.run.event === G.WeekEvent.ID   la run actual es la del evento
 *   G.WeekEvent.cfg()                      datos del evento activo (biome, bossKit…)
 *   G.WeekEvent.BOSS                       el jefe a los `FINALE` s en lugar del de la región
 *   G.Game.win()                           al ganar, G.WeekEvent.reward() entrega el premio
 * Para apagar el evento basta quitar el <script> o pasar la fecha `until`.
 */
G.WeekEvent = (() => {
  const EVENTS = [
    {
      id: 'koffing-cresselia',
      dex: 109,                 // Koffing
      boss: 488,                // Cresselia
      bossKit: 'cresselia',     // spec de region-boss.js
      biome: 'moon',            // G.MoonValley
      region: 4,                // Sinnoh
      finale: 10 * 60,
      skin: 'toxico-aurora',
      weakTypes: ['ground', 'psychic'],     // los únicos con ×2 contra veneno
      resistType: 'poison',                 // los enemigos reciben menos daño de este tipo
      resistMul: 0.6,
      normalMul: 0.6,                       // tus ataques de tipo normal
      from: '2026-11-25T00:00:00-03:00',
      until: '2026-11-29T23:59:59-03:00',
      title: 'Koffing contra Cresselia',
      sub: 'Gana la skin Tóxico Aurora de Koffing. Quedan {x}.',
      subDone: 'Skin Tóxico Aurora conseguida. Puedes volver a jugarlo hasta el domingo.',
      got: '¡Skin Tóxico Aurora conseguida!',
      rules: [
        'Sólo puedes llevar a Koffing.',
        'Partida Normal en Sinnoh: la jefa llega a los 10:00.',
        'Sólo salen Pokémon de tipo Tierra y Psíquico, que le ganan al veneno.',
        'Todos reciben un 40 % menos de daño de veneno.',
        'Tus ataques de tipo normal hacen un 40 % menos de daño.',
        'Las mejoras de Pokémon no tienen efecto en esta partida.',
        'La jefa es Cresselia. Si la vences ganas la skin Tóxico Aurora (y Koffing shiny).'
      ]
    },
    {
      id: 'charmander-suicune',
      dex: 4,                   // Charmander
      boss: 245,                // Suicune
      bossKit: 'suicune-evt',
      biome: 'tundra',          // G.AuroraTundra
      region: 2,                // Johto
      finale: 10 * 60,
      skin: 'gelo-aurora',
      weakTypes: ['water', 'ground', 'rock'],   // los ×2 contra fuego
      banTypes: ['fire'],                       // fuera Magcargo y cía. (resisten ×4 y no pegan con la tundra)
      resistType: 'fire',
      resistMul: 0.6,
      normalMul: 0.6,
      from: '2026-11-30T00:00:00-03:00',   // começa já (pedido do dono)
      until: '2026-12-06T23:59:59-03:00',
      title: 'Charmander contra Suicune',
      sub: 'Gana la skin Aurora Boreal de Charmander. Quedan {x}.',
      subDone: 'Skin Aurora Boreal conseguida. Puedes volver a jugarlo hasta el domingo.',
      got: '¡Skin Aurora Boreal conseguida!',
      rules: [
        'Sólo puedes llevar a Charmander.',
        'Partida Normal en Johto: el jefe llega a los 10:00.',
        'Sólo salen Pokémon de tipo Agua, Tierra y Roca, que le ganan al fuego.',
        'Todos reciben un 40 % menos de daño de fuego.',
        'Tus ataques de tipo normal hacen un 40 % menos de daño.',
        'Las mejoras de Pokémon no tienen efecto en esta partida.',
        'El jefe es Suicune. Si lo vences ganas la skin Aurora Boreal (y Charmander shiny).'
      ]
    }
  ].map(e => Object.assign(e, { FROM: Date.parse(e.from), UNTIL: Date.parse(e.until) }));
  const BY_ID = {};
  for (const e of EVENTS) BY_ID[e.id] = e;

  let want = false;

  const isDev = () => !!(G.Tiers && G.Tiers.isDev && G.Tiers.isDev());
  function devPick() {
    const m = /[?&]event=([\w-]+)/.exec(location.search);
    return (m && BY_ID[m[1]]) || EVENTS[EVENTS.length - 1];
  }
  const inDate = e => { const n = Date.now(); return n >= e.FROM && n <= e.UNTIL; };

  /** Evento de la run en curso; si no, el de la fecha; con ?dev, el elegido. */
  function cfg() {
    const r = G.Tiers && G.Tiers.run;
    if (r && r.event && BY_ID[r.event]) return BY_ID[r.event];
    if (isDev()) return devPick();
    return EVENTS.find(inDate) || EVENTS[EVENTS.length - 1];
  }

  /** ¿Está abierto el evento? Con ?dev siempre, para poder probarlo. */
  function active() { return isDev() || inDate(cfg()); }

  function msLeft() { return Math.max(0, cfg().UNTIL - Date.now()); }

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
    return !!(r && r.event && BY_ID[r.event]);
  }
  /** ¿La run en curso es la de este evento en concreto? */
  function is(id) {
    const r = G.Tiers && G.Tiers.run;
    return !!(r && r.event === id);
  }

  /** Empieza la run del evento (sólo en solitario). */
  function start() {
    if (!active() || (G.Social && G.Social.room)) return false;
    want = cfg().id;
    G.Game.startRun();
    want = false;
    return true;
  }

  /** G.Tiers.begin lo pregunta una vez: id del evento de esta run, o false. */
  function take() {
    const w = want;
    want = false;
    return w;
  }

  /** ¿Puede salir este Pokémon como salvaje o jefe en la run del evento? */
  function allows(p) {
    if (!running()) return true;
    const c = cfg(), ban = c.banTypes || [];
    return !!(p && p.types && p.types.some(t => c.weakTypes.includes(t)) && !p.types.some(t => ban.includes(t)));
  }

  /** Multiplicador de evento al daño de tipo `type` que recibe `e`
   *  (enemigos: menos del tipo del evento; tus ataques normales: menos). */
  function typeMul(type, e) {
    if (!running()) return 1;
    const c = cfg();
    if (type === c.resistType) return e && !e.isPlayer ? c.resistMul : 1;
    if (type === 'normal') return c.normalMul;
    return 1;
  }
  /** Compatibilidad: veneno del evento del Koffing. */
  function poisonMul(e) { return typeMul('poison', e); }
  function normalMul() { return running() ? cfg().normalMul : 1; }

  /** Ya ganó el premio (la skin es la marca; viaja con el guardado y la nube). */
  function claimed() { const c = cfg(); return !!(G.Skins && G.Skins.owns(c.dex, c.skin)); }

  /** Premio de la primera victoria: skin del evento + el Pokémon shiny. */
  function reward() {
    const s = G.DB && G.DB.save;
    if (!s || !running() || claimed()) return false;
    const c = cfg();
    G.DB.grantShiny(c.dex, 'event');
    G.Skins.grant(c.dex, c.skin);
    G.DB.commit();
    if (G.Spawner && G.Spawner.say) G.Spawner.say(c.got, 4, true);
    return true;
  }

  const api = { EVENTS, cfg, active, msLeft, leftText, running, is, start, take, allows, typeMul, poisonMul, normalMul, claimed, reward };
  // Campos del evento activo como antes (G.WeekEvent.ID, DEX, BOSS…), siempre al día.
  const FIELDS = { ID: 'id', DEX: 'dex', BOSS: 'boss', REGION: 'region', FINALE: 'finale', SKIN: 'skin', WEAK_TYPES: 'weakTypes' };
  for (const k in FIELDS) Object.defineProperty(api, k, { get: () => cfg()[FIELDS[k]], enumerable: true });
  return api;
})();
