/* dev-sprite-lab.js — protótipo jogável só com ?dev (dex 9999, não está na Pokédex global).
 * Folhas: assets/pokemon/9999/ · stats/moves clonados de Torterra (389).
 * Meta: tools/out/custom-sprite-preview/meta.json (sincronize com tools/sync_dev_sprite_lab.py).
 */
G.DevSpriteLab = (() => {
  const DEX = 9999;
  const CLONE = 389;
  const PACK = {"s":2,"a":{"Idle":{"w":80,"h":72,"n":6,"r":8,"d":[14,14,14,14,10,14],"ax":40,"ay":66},"Walk":{"w":80,"h":72,"n":8,"r":8,"d":[5,5,5,5,5,5,5,5],"ax":40,"ay":66},"Attack":{"w":128,"h":104,"n":12,"r":8,"d":[6,5,4,3,3,3,3,4,4,5,5,8],"ax":64,"ay":82},"Shoot":{"w":104,"h":88,"n":11,"r":8,"d":[8,6,4,4,4,4,4,4,4,6,8],"ax":52,"ay":72},"Charge":{"w":96,"h":80,"n":10,"r":8,"d":[6,6,6,6,6,6,6,6,6,6],"ax":48,"ay":70},"Hurt":{"w":96,"h":88,"n":2,"r":8,"d":[6,10],"ax":48,"ay":74},"Faint":{"w":88,"h":72,"n":6,"r":8,"d":[8,8,8,8,10,60],"ax":44,"ay":66}},"sh":1};

  let installed = false;

  function isDev() { return G.Tiers && G.Tiers.isDev && G.Tiers.isDev(); }
  function active() { return !!(G.Tiers.run && G.Tiers.run.spriteLab); }

  function install() {
    if (!isDev() || installed) return;
    const base = G.DEX_BY && G.DEX_BY[CLONE];
    if (!base) return;
    G.DEX_BY[DEX] = Object.assign({}, base, {
      dex: DEX,
      name: 'Prototipo',
      rarity: 5,
      leg: false,
    });
    if (G.EVO) G.EVO[DEX] = { root: DEX, next: [], stage: 0, len: 1 };
    if (G.DEX_ABIL && G.DEX_ABIL[CLONE]) G.DEX_ABIL[DEX] = G.DEX_ABIL[CLONE].slice();
    if (G.SPRITE_META) G.SPRITE_META[DEX] = PACK;
    installed = true;
  }

  function uninstall() {
    if (!installed) return;
    if (G.DEX_BY) delete G.DEX_BY[DEX];
    if (G.EVO) delete G.EVO[DEX];
    if (G.DEX_ABIL) delete G.DEX_ABIL[DEX];
    if (G.SPRITE_META) delete G.SPRITE_META[DEX];
    installed = false;
  }

  function partnerMon() {
    install();
    return G.Mons ? G.Mons.monFor(DEX) : G.DEX_BY[DEX];
  }

  function preparePlayer(pl) {
    if (!pl || !active()) return;
    pl.level = 35;
    pl.xp = 0;
    pl.xpNext = G.Player.xpFor(35);
    if (G.InvasionData && G.InvasionData.grantTestBuild) G.InvasionData.grantTestBuild(pl);
    const wantShiny = !!(PACK.sh && G.Sprites && G.Sprites.hasShiny(DEX));
    pl.shinyWanted = wantShiny;
    pl.shiny = wantShiny;
    pl.anim = new G.Sprites.Animator(pl.dex, 1, pl.shiny, pl.skin || '');
    pl.hp = pl.maxHp;
  }

  return { DEX, CLONE, PACK, install, uninstall, partnerMon, preparePlayer, active, isDev };
})();
