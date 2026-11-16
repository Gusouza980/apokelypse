/* dev-sprite-lab.js — protótipo jogável só com ?dev (dex 9999, não está na Pokédex global).
 * Folhas: assets/pokemon/9999/ · stats/moves clonados de Giratina (487).
 * Sincronize folhas e PACK com tools/sync_dev_sprite_lab.py (fonte: assets/pokemon/487/mega/).
 */
G.DevSpriteLab = (() => {
  const DEX = 9999;
  const CLONE = 487;
  const PACK = {"s":2,"hv":1,"vs":0.62,"a":{"Idle":{"w":162,"h":88,"n":8,"ax":81,"ay":78,"d":[9,9,9,9,9,9,9,9],"r":8},"Walk":{"w":140,"h":86,"n":8,"ax":70,"ay":75,"d":[5,5,5,5,5,5,5,5],"r":8},"Attack":{"w":174,"h":108,"n":12,"ax":87,"ay":87,"d":[6,5,4,3,3,3,3,4,4,5,5,8],"r":8},"Shoot":{"w":174,"h":90,"n":11,"ax":87,"ay":80,"d":[8,6,4,4,4,4,4,4,4,6,8],"r":8},"Charge":{"w":146,"h":84,"n":10,"ax":73,"ay":75,"d":[6,6,6,6,6,6,6,6,6,6],"r":8},"Hurt":{"w":180,"h":104,"n":2,"ax":90,"ay":83,"d":[6,10],"r":8},"Faint":{"w":168,"h":84,"n":6,"ax":84,"ay":69,"d":[8,8,8,8,10,60],"r":8}}};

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
    const vs = PACK.vs || 1;
    pl.anim = new G.Sprites.Animator(pl.dex, vs, pl.shiny, pl.skin || '');
    pl.r = G.Sprites.bodyRadius(pl.dex);
    pl.bodyH = G.Sprites.bodyHeight(pl.dex);
    pl.hp = pl.maxHp;
  }

  return { DEX, CLONE, PACK, install, uninstall, partnerMon, preparePlayer, active, isDev };
})();
