/* ============ regions.js — región de la run (Kanto, Johto, …) ============
 * Fácil, Normal y Difícil se juegan en una región. Endless no usa región
 * (gen 0). Kanto siempre está abierta; Johto se desbloquea al ganar Kanto
 * (`save.regionUnlock` ≥ 2); Hoenn al ganar Johto (≥ 3); Sinnoh al ganar
 * Hoenn (≥ 4); Teselia al ganar Sinnoh (≥ 5). Kalos+ siguen cerradas.
 * Con `?dev` en la URL (dev.html), todas las regiones de la lista quedan seleccionables sin tocar el save.
 */
G.Regions = (() => {
  const LIST = [
    { gen: 1, name: 'Kanto',   boss: 150, bossName: 'Mewtwo',  open: true },
    { gen: 2, name: 'Johto',   boss: 249, bossName: 'Lugia',   open: false },
    { gen: 3, name: 'Hoenn',   boss: 384, bossName: 'Rayquaza', open: false },
    { gen: 4, name: 'Sinnoh',  boss: 493, bossName: 'Arceus',  open: false },
    { gen: 5, name: 'Teselia', boss: 646, bossName: 'Kyurem', open: false },
    { gen: 6, name: 'Kalos',   boss: 0,   bossName: '',        open: false },
    { gen: 7, name: 'Alola',   boss: 0,   bossName: '',        open: false },
    { gen: 8, name: 'Galar',   boss: 0,   bossName: '',        open: false },
    { gen: 9, name: 'Paldea',  boss: 0,   bossName: '',        open: false }
  ];
  const BY = Object.fromEntries(LIST.map(r => [r.gen, r]));

  let picked = 1;

  function devAllOpen() {
    return !!(G.Tiers && G.Tiers.isDev && G.Tiers.isDev());
  }

  function isOpen(gen) {
    gen = gen | 0;
    if (devAllOpen()) return !!BY[gen];
    if (gen === 1) return true;
    if (gen >= 2 && gen <= 5) return ((G.DB && G.DB.save && G.DB.save.regionUnlock) | 0) >= gen;
    const r = BY[gen];
    return !!(r && r.open);
  }
  /** Clave i18n (ES) para región cerrada: progreso (Johto…Teselia) vs aún no disponible (Kalos+). */
  function lockLabelKey(gen) {
    gen = gen | 0;
    if (gen >= 2 && gen <= 5) return 'Bloqueada';
    return 'Pronto';
  }
  function pick(gen) {
    gen = gen | 0;
    picked = isOpen(gen) ? gen : 1;
    return picked;
  }
  function of(gen) { return BY[gen | 0] || LIST[0]; }
  function current() {
    const run = G.Tiers && G.Tiers.run;
    const g = run && run.region ? run.region : picked;
    return of(g);
  }
  function genOfRun() {
    const run = G.Tiers && G.Tiers.run;
    return (run && run.region) | 0;
  }

  return {
    LIST, BY, isOpen, lockLabelKey, pick, of, current, genOfRun,
    get picked() { return picked; }
  };
})();
