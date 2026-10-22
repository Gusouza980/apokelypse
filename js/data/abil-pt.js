/** Nomes PT-BR de habilidades e naturezas (Tienda Kecleon). */
G.ABIL_PT = {};
G.NATURE_PT = {
  hardy: 'Firme', lonely: 'Solitária', brave: 'Valente', adamant: 'Impassível', naughty: 'Audaz',
  bold: 'Ousada', docile: 'Mansa', relaxed: 'Relaxada', impish: 'Travessa', lax: 'Frouxa',
  timid: 'Tímida', hasty: 'Apressada', serious: 'Séria', jolly: 'Alegre', naive: 'Ingênua',
  modest: 'Modesta', mild: 'Mansa', quiet: 'Quieta', bashful: 'Tímida', rash: 'Afoita',
  calm: 'Calma', gentle: 'Gentil', sassy: 'Atrevida', careful: 'Cuidadosa', quirky: 'Peculiar'
};
(function () {
  if (!G.ABIL) return;
  for (const id in G.ABIL) {
    const n = G.ABIL[id];
    if (Array.isArray(n) && n[6] != null && n[6] !== '') G.ABIL_PT[id] = n[6];
  }
})();
