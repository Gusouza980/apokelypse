/* ============ icons.js — iconos pixel art (sustituyen a los emojis) ============
 * Todo se dibuja desde mapas de caracteres, igual que los tiles: así la
 * interfaz comparte estilo con los sprites de Mundo Misterioso.
 *
 *   G.Icons.html('coin', 18)     <img> para el DOM
 *   G.Icons.draw(ctx, 'coin', x, y, 18)   en el canvas
 *   G.Icons.url('star')          data URL (para CSS)
 *   'move:<id>'                  emblema del tipo + insignia de la familia
 *   'type:<tipo>'                sólo el emblema
 */
G.Icons = (() => {
  const K = '#1b1528';          // contorno

  // ---------------- iconos de interfaz (12×12) ----------------
  const MEDAL = ['.kkk....kkk.', '.krk....kqk.', '..krk..kqk..', '...krkkqk...', '....kkkk....', '...kmmmmk...',
                 '..kmwmmmnk..', '.kmwmsmmmnk.', '.kmmsssmmnk.', '.kmmmsmmmnk.', '..kmmmmmnk..', '...kkkkkk...'];

  const HEART_SHAPE = [
    '............', '.kkk....kkk.', 'kwwrk..krrrk', 'kwrrrkkrrrsk', 'krrrrrrrrrsk', 'krrrrrrrrrsk',
    '.krrrrrrrsk.', '..krrrrrsk..', '...krrrsk...', '....krsk....', '.....kk.....', '............'];
  const HEART_SHAPE_EMPTY = HEART_SHAPE.map(row => row.replace(/[rs]/g, 'w'));

  const UI = {
    tm: { pal: { b: '#7f93ff', d: '#4a5bc4', w: '#e6ecff' }, rows: [
      '....kkkk....', '..kkbbbbkk..', '.kbbwwbbbbk.', '.kbwwbbbbbk.', 'kbbwbkkbbbbk', 'kbbbk..kbbbk',
      'kbbbk..kbbbk', 'kbbbbkkbbbdk', '.kbbbbbbbdk.', '.kbbbbbbddk.', '..kkbbddkk..', '....kkkk....'] },
    mint: { pal: { g: '#5fe08a', w: '#d6ffe2' }, rows: [
      '............', '.......kkk..', '.....kkgggk.', '....kgggwgk.', '...kgggwggk.', '..kgggwgggk.',
      '..kggwgggk..', '.kggwgggk...', '.kgwgggk....', '.kwkkkk.....', 'kk..........', 'k...........'] },
    capsule: { pal: { r: '#ff5f6d', w: '#f4f8ff' }, rows: [
      '............', '.......kkk..', '......krrrk.', '.....krwrrk.', '....krwrrrk.', '...kkrrrrk..',
      '..kwwkkrk...', '.kwwwwkk....', '.kwwwwk.....', '.kwwwk......', '..kkk.......', '............'] },
    capsuleh: { pal: { r: '#ffd23f', w: '#c47bff' }, rows: [
      '............', '.......kkk..', '......krrrk.', '.....krwrrk.', '....krrrrrk.', '...kkrrrrk..',
      '..kwwkkrk...', '.kwwwwkk....', '.kwwwwk.....', '.kwwwk......', '..kkk.......', '............'] },
    bag: { pal: { b: '#e0743d', d: '#9a4418', w: '#ffc59f', y: '#ffd23f' }, rows: [
      '....kkkk....', '...k....k...', '..kkkkkkkk..', '.kbbbbbbbbk.', '.kbwbbbbbbk.', '.kkkkkkkkkk.',
      '.kbbbyybbbk.', '.kbbbyybbbk.', '.kbbbbbbbbk.', '.kbbbbbbbdk.', '.kddddddddk.', '..kkkkkkkk..'] },
    shop: { pal: { g: '#5fe08a', w: '#f4f8ff', b: '#b07a4a', y: '#ffd23f' }, rows: [
      '....kkkk....', '..kggggggk..', '.kggwwwwggk.', '.kgwwbbbwwgk', '.kgwbyyybwwk', '.kgwbyyybwwk',
      '.kgwwbbbwwgk', '.kggwwwwggk.', '..kggggggk..', '....kkkk....', '............', '............'] },
    gear: { pal: { g: '#c9d6ff', d: '#7f93c9' }, rows: [
      '....kkkk....', '.kk.kggk.kk.', '.kgkkggkkgk.', '..kggggggk..', 'kkggkkkkggkk', 'kgggk..kgddk',
      'kgggk..kgddk', 'kkggkkkkddkk', '..kggddddk..', '.kgkkddkkdk.', '.kk.kddk.kk.', '....kkkk....'] },
    full: { pal: { w: '#f4f8ff' }, rows: [
      'kkkkk..kkkkk', 'kwwwk..kwwwk', 'kwkk....kkwk', 'kwk......kwk', 'kkk......kkk', '............',
      '............', 'kkk......kkk', 'kwk......kwk', 'kwkk....kkwk', 'kwwwk..kwwwk', 'kkkkk..kkkkk'] },
    phone: { pal: { b: '#2c519f', s: '#9fd8ff', w: '#e6f4ff' }, rows: [
      '...kkkkkk...', '...kbbbbk...', '...kssssk...', '...kswssk...', '...kssssk...', '...kssssk...',
      '...kssssk...', '...kssssk...', '...kssssk...', '...kbbbbk...', '...kbwwbk...', '...kkkkkk...'] },
    // Banderita: reportar una marca del ranking.
    flag: { pal: { r: '#ff5f6d', w: '#c9cfdc' }, rows: [
      '.kk.........', '.kwkkkkkk...', '.kwkrrrrrk..', '.kwkrrrrrrk.', '.kwkrrrrrk..', '.kwkrrrrk...',
      '.kwkkkkk....', '.kwk........', '.kwk........', '.kwk........', 'kkwkk.......', 'kkkkk.......'] },
    // Prohibido (Veto: movimiento bloqueado).
    lock: { pal: { y: '#ffd23f', o: '#c08a10', w: '#fff3b0' }, rows: [
      '............', '....kkkk....', '...kyyyyk...', '...ky..yk...', '...ky..yk...', '..kkyyyykkk.',
      '.kyyyyyyyyk.', '.kyyyyywwyk.', '.kyyyyyyyyk.', '.kyyyyyyyyk.', '.koooooooook.', '..kkkkkkkk..'] },
    ban: { pal: { r: '#ff5f6d' }, rows: [
      '...kkkkkk...', '..krrrrrrk..', '.krrkkkkrrk.', 'krrk..krrrrk', 'krk..krrkkrk', 'krk.krrk.krk',
      'krkkrrk..krk', 'krrrrk..krrk', '.krrkkkkrrk.', '..krrrrrrk..', '...kkkkkk...', '............'] },
    heart: { pal: { r: '#ff5f6d', s: '#c23a4b', w: '#ffd3d8' }, rows: HEART_SHAPE },
    // Vínculo (mega): só contorno + interior preto; o `heart` por cima recorta pela %.
    heartEmpty: { pal: { r: '#ff5f6d', s: '#c23a4b', w: '#0a0a12' }, rows: HEART_SHAPE_EMPTY },
    fist: { pal: { r: '#ff5f6d', s: '#c23a4b', w: '#ffd3d8', c: '#e8e8f0' }, rows: [
      '............', '..kkkkkk....', '.krrrrrrk...', 'krwwrrrrrkk.', 'krwrrrrrrrrk', 'krrrrrrrkrsk',
      'krrrrrrrkrsk', '.krrrrrrskk.', '..kssssssk..', '..kcccccck..', '..kkkkkkkk..', '............'] },
    up: { pal: { g: '#5fe08a', d: '#2f9a52', w: '#c8ffd8' }, rows: [
      '.....kk.....', '....kwgk....', '...kwgggk...', '..kwgggggk..', '.kwgggggggk.', 'kkkkggggkkkk',
      '...kggggk...', '...kggggk...', '...kggddk...', '...kgdddk...', '...kddddk...', '...kkkkkk...'] },
    down: { pal: { r: '#ff5f6d', s: '#c23a4b', w: '#ffd3d8' }, rows: [
      '...kkkkkk...', '...krrrrk...', '...krrrrk...', '...krrssk...', '...kssssk...', 'kkkksssskkkk',
      '.kwsssssssk.', '..kwsssssk..', '...kwsssk...', '....kwsk....', '.....kk.....', '............'] },
    boot: { pal: { b: '#4fb4ff', d: '#2a6fb0', w: '#e6f4ff', g: '#e8e8f0' }, rows: [
      '............', '....kkkk....', '....kbbk....', '....kbbk....', '....kbbk....', '....kbbbkk..',
      '...kbwbbbbk.', '..kbbbbbbbbk', '..kdddddddbk', '..kgggggggk.', '...kkkkkkk..', '............'] },
    // Vínculo (premio de los legendarios): dos eslabones enlazados.
    bond: { pal: { y: '#ffd23f', w: '#fff3b0', p: '#ff8ad8', q: '#ffd3f1' }, rows: [
      '.kkkkk......', 'kwyyyyk.....', 'kykkkyk.....', 'kyk.kyk.....', 'kykkkyk.....', 'kyyyyykkkkk.',
      '.kkkkkqppppk', '.....kpkkkpk', '.....kpk.kpk', '.....kpkkkpk', '.....kpppppk', '......kkkkk.'] },
    clock: { pal: { w: '#f4f4ff', y: '#ffd23f', o: '#c9c9e0' }, rows: [
      '....kkkk....', '..kkyyyykk..', '.kyywwwwyyk.', '.kywwwkwwyk.', 'kywwwwkwwwyk', 'kywwwwkwwwyk',
      'kywwwwkkkwyk', 'kywwwwwwwwyk', '.kywwwwwwyk.', '.kyyowwwyyk.', '..kkyyyykk..', '....kkkk....'] },
    shield: { pal: { s: '#9fb1c9', d: '#5d6f8c', w: '#e6eef8', r: '#4fb4ff' }, rows: [
      '............', '.kkkkkkkkkk.', '.kwwsssssdk.', '.kwssrrssdk.', '.kwssrrssdk.', '.kssrrrrsdk.',
      '.kssrrrrsdk.', '..kssrrsdk..', '..kssssddk..', '...ksssdk...', '....kddk....', '.....kk.....'] },
    sprout: { pal: { g: '#5fe08a', d: '#2f9a52', b: '#8a5a2b' }, rows: [
      '............', '..kkk..kkk..', '.kgggk.kgggk', '.kggggkgggdk', '..kdggkggdk.', '...kkdgdkk..',
      '.....kgk....', '.....kgk....', '...kkkdkkk..', '..kbbbbbbbk.', '..kbbbbbbbk.', '...kkkkkkk..'] },
    magnet: { pal: { r: '#ff5f6d', s: '#c23a4b', w: '#e8e8f0' }, rows: [
      '............', '..kkkkkkkk..', '.krrrrrrrrk.', 'krrsskkssrrk', 'krrk....krrk', 'krrk....krrk',
      'krrk....krrk', 'kwwk....kwwk', 'kwwk....kwwk', 'kkkk....kkkk', '............', '............'] },
    research: { pal: { c: '#4fb4ff', d: '#2a6fb0', y: '#ffd23f', w: '#f4f4ff' }, rows: [
      '............', '...kkk......', '..kcckk.....', '.kccwcck....', '.kcwwcck....', '.kccwcck....',
      '..kccckykk..', '...kkkkyyk..', '.......kyk..', '........kk..', '............', '............'] },
    book: { pal: { c: '#4fb4ff', d: '#2a6fb0', p: '#f4f4ff', y: '#ffd23f' }, rows: [
      '............', '.kkkkkkkkkk.', '.kcccccccck.', '.kcyyyyyyck.', '.kcccccccck.', '.kccyyyyyck.',
      '.kcccccccck.', '.kcccccccck.', '.kddddddddk.', '.kppppppppk.', '.kkkkkkkkkk.', '............'] },
    coin: { pal: { y: '#ffd23f', o: '#c08a10', w: '#fff4b0' }, rows: [
      '....kkkk....', '..kkyyyykk..', '.kyywwyyyyk.', '.kywyyyyyok.', 'kyyyyooyyyok', 'kywyoyyoyyok',
      'kyyyoyyoyyok', 'kyyyyooyyyok', '.kyyyyyyyok.', '.kooyyyyook.', '..kkooookk..', '....kkkk....'] },
    chest: { pal: { y: '#ffd23f', o: '#c08a10', w: '#fff4b0', b: '#8a5a2b', d: '#5a3a18' }, rows: [
      '............', '...kkkkkk...', '..kbbbbbbk..', '.kbbbbbbbbk.', 'kkkkkkkkkkkk', 'kyyyyyyyyyyk',
      'kyyywowyyyyk', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', 'kddddddddddk', '.kkkkkkkkkk.', '............'] },
    cards: { pal: { a: '#ffd23f', b: '#4fb4ff', w: '#e6f4ff' }, rows: [
      '............', '.kkkkkk.....', '.kaaaaakkkk.', '.kaaaakbbbbk', '.kaaaakbwwbk', '.kaaaakbwwbk',
      '.kaaaakbbbbk', '.kaaaakbwwbk', '.kkkkkkbwwbk', '......kbbbbk', '......kkkkkk', '............'] },
    berry: { pal: { r: '#ff7a9e', s: '#c23a6b', w: '#ffd3e0', g: '#5fe08a', d: '#2f9a52' }, rows: [
      '............', '.....kkk....', '....kgggk...', '..kkkgdkkk..', '.krrrkkrrrk.', 'krwwrrrrrrsk',
      'krwrrrrrrrsk', 'krrrrrrrrrsk', 'krrrrrrrrssk', '.krrrrrrssk.', '..kkssssskk.', '....kkkkk...'] },
    bomb: { pal: { b: '#3a3a4a', w: '#8a8aa0', f: '#ffd23f', r: '#ff7b3d' }, rows: [
      '........r...', '.......rfr..', '......kfr...', '.....kfk....', '...kkkkkk...', '..kbbbbbbk..',
      '.kbwwbbbbbk.', '.kbwbbbbbbk.', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '..kbbbbbbk..', '...kkkkkk...'] },
    flame: { pal: { r: '#ff7b3d', o: '#ffd23f', w: '#fff4b0' }, rows: [
      '......kk....', '.....krk....', '.....krk....', '....krrrk...', '...krrorrk..', '...krworrk..',
      '..krrworrk..', '..krrworrk..', '...krrorrk..', '...krrrrk...', '....krrk....', '.....kk.....'] },
    area: { pal: { c: '#7fc8ff', d: '#3a7ec0', w: '#e6f4ff' }, rows: [
      '............', '....kkkk....', '..kkcccckk..', '.kcwcccccdk.', '.kcwwccwwdk.', 'kcw......wdk',
      'kcw......wdk', '.kcwwccwwdk.', '.kcdcccccdk.', '..kkddddkk..', '....kkkk....', '............'] },
    shots: { pal: { y: '#ffd23f', o: '#c08a10', w: '#fff4b0' }, rows: [
      '............', 'kk..........', 'kyk.kk......', 'kok.kyk.kk..', '.kk.kok.kyk.', '....kk..kok.',
      '........kk..', '..kk........', '.kyk.kk.....', '.kok.kyk....', '..kk.kok....', '......kk....'] },
    drop: { pal: { p: '#d47cf0', q: '#8a3fd0', w: '#f0d8ff' }, rows: [
      '............', '.....kk.....', '....kpwk....', '....kpwk....', '...kpwppk...', '...kpwppk...',
      '..kppwpppk..', '..kpppppqk..', '..kpppppqk..', '...kpppqk...', '....kkkk....', '............'] },
    star: { pal: { y: '#ffd23f', o: '#c08a10', w: '#fff4b0' }, rows: [
      '.....kk.....', '.....kk.....', '....kwyk....', '....kyyk....', 'kkkkwyyykkkk', 'kwyyyyyyyyok',
      '.kyyyyyyyok.', '..kyyyyyyk..', '..kyyyoyyk..', '.kyok..koyk.', '.kok....kok.', '.kk......kk.'] },
    // Marca de shiny: la estrella roja de la ficha de los juegos, con un destello.
    shiny: { pal: { y: '#ff4d5e', w: '#ffd0d6', o: '#b8283a', x: '#fff6b0' }, rows: [
      '.....kk...x.', '.....kk..xxx', '....kwyk..x.', '....kyyk....', 'kkkkwyyykkkk', 'kwyyyyyyyyok',
      '.kyyyyyyyok.', '..kyyyyyyk..', '..kyyyoyyk..', '.kyok..koyk.', '.kok....kok.', '.kk......kk.'] },
    crown: { pal: { y: '#ffd23f', o: '#c08a10', r: '#ff5f6d' }, rows: [
      '............', '............', 'k....k....k.', 'kk..kyk..kk.', 'kyk.kyk.kyk.', 'kyykyyykyyk.',
      'kyyyyyyyyyk.', 'kyyryyyryyk.', 'kyyyyyyyyyk.', 'koooooooook.', 'kkkkkkkkkkk.', '............'] },
    user: { pal: { u: '#b9cbf0', d: '#7f93c0' }, rows: [
      '............', '....kkkk....', '...kuuuuk...', '...kuuuuk...', '...kuuuuk...', '....kuuk....',
      '..kkkuukkk..', '.kuuuuuuuuk.', '.kuuuuuuuuk.', '.kdduuuuddk.', '.kkkkkkkkkk.', '............'] },
    cursor: { pal: { y: '#ffd23f' }, rows: [
      'k.......', 'kk......', 'kyk.....', 'kyyk....', 'kyyyk...', 'kyyyyk..',
      'kyyyk...', 'kyyk....', 'kyk.....', 'kk......', 'k.......', '........'] },
    sound: { pal: { w: '#e8eef8' }, rows: [
      '............', '.....kk.....', '....kwk..k..', '...kwwk...k.', 'kkkwwwk.k..k', 'kwwwwwk..k.k',
      'kwwwwwk..k.k', 'kkkwwwk.k..k', '...kwwk...k.', '....kwk..k..', '.....kk.....', '............'] },
    mute: { pal: { w: '#e8eef8', r: '#ff5f6d' }, rows: [
      '............', '.....kk.....', '....kwk.....', '...kwwk.....', 'kkkwwwk.r..r', 'kwwwwwk..rr.',
      'kwwwwwk..rr.', 'kkkwwwk.r..r', '...kwwk.....', '....kwk.....', '.....kk.....', '............'] },
    save: { pal: { b: '#4f7bd6', d: '#2a4590', w: '#e8eefc', s: '#8a96b8', l: '#f4f4ff', g: '#9fb0d8' }, rows: [
      'kkkkkkkkkkk.', 'kbkwwwwwkbkk', 'kbkwwswwkbbk', 'kbkwwswwkbbk', 'kbbkkkkkbbbk', 'kbbbbbbbbbbk',
      'kbkkkkkkkkbk', 'kbkllllllkbk', 'kbklgggglkbk', 'kbkllllllkbk', 'kdkllllllkdk', 'kkkkkkkkkkkk'] },
    ticket: { pal: { y: '#ffd23f', d: '#c08a10', w: '#fff3b0', r: '#ff5f6d' }, rows: [
      '............', '............', 'kkkkkkkkkkkk', 'kwyyydyyyyyk', 'kyyyyyyrryyk', '.kyyydyrryk.',
      '.kyyyyyrryk.', 'kyyyydyyyyyk', 'kddddddddddk', 'kkkkkkkkkkkk', '............', '............'] },
    ticket10: { pal: { p: '#c47bff', q: '#8a3fd0', w: '#f0d8ff', y: '#ffd23f' }, rows: [
      '............', '............', 'kkkkkkkkkkkk', 'kwpppqppyypk', 'kppppqpyyypk', '.kpppqpyyyk.',
      '.kpppqppyyk.', 'kppppqpppppk', 'kqqqqqqqqqqk', 'kkkkkkkkkkkk', '............', '............'] },
    wsun: { pal: { y: '#ffd23f', o: '#ff9a3d' }, rows: [
      '.....yy.....', '..y..yy..y..', '...y....y...', '....kkkk....', 'yy.kyyyyk.yy', 'yy.kyyoyk.yy',
      '...kyooyk...', '....kkkk....', '...y....y...', '..y..yy..y..', '.....yy.....', '............'] },
    wrain: { pal: { w: '#e8eef8', g: '#9fb1c9', b: '#4fb4ff' }, rows: [
      '............', '...kkkk.....', '..kwwwwkkk..', '.kwwwwwwwwk.', 'kwwwwwwwwwgk', 'kggggggggggk',
      '.kkkkkkkkkk.', '..b...b...b.', '.b...b...b..', '..b...b...b.', '.b...b...b..', '............'] },
    wsand: { pal: { s: '#e0bf73', d: '#9a7a3a' }, rows: [
      '............', '..ssssss....', '........ss..', 'ssssssss..s.', '.........s..', '..dddddd....',
      '........dd..', 'dddddd....d.', '.........d..', '...sssss....', '............', '............'] },
    wsnow: { pal: { w: '#ffffff', c: '#9fe0ff' }, rows: [
      '.....w......', '...w.w.w....', '....www.....', '.w..cwc..w..', '..w.cwc.w...', 'wwwwwwwwwww.',
      '..w.cwc.w...', '.w..cwc..w..', '....www.....', '...w.w.w....', '.....w......', '............'] },
    wfog: { pal: { g: '#c9cfdc', d: '#8f98ab' }, rows: [
      '............', '............', '..gggggg....', '.g......gg..', '............', '....gggggg..',
      '..dd......d.', '............', '.ggggggg....', 'g.......gg..', '............', '............'] },
    // Bolas del tragaperras del gacha (una por rareza).
    ball2: { pal: { r: '#3d7bff', s: '#2a56b8', w: '#cfe0ff', b: '#f4f4f4' }, rows: [
      '....kkkk....', '..kkrrrrkk..', '.krwrrrrrrk.', '.krwrrrrrsk.', 'krrrrkkrrssk', 'kkkkkbbkkkkk', 'kbbbkbbkbbbk', 'kbbbbkkbbbbk', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '..kkbbbbkk..', '....kkkk....'] },
    ball3: { pal: { r: '#3a3a46', s: '#1d1d26', w: '#ffd23f', b: '#f4f4f4' }, rows: [
      '....kkkk....', '..kkrrrrkk..', '.krwrrrrrrk.', '.krwrrrrrsk.', 'krrrrkkrrssk', 'kkkkkbbkkkkk', 'kbbbkbbkbbbk', 'kbbbbkkbbbbk', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '..kkbbbbkk..', '....kkkk....'] },
    ball4: { pal: { r: '#8a3fd0', s: '#5e2a96', w: '#ff8ad8', b: '#f4f4f4' }, rows: [
      '....kkkk....', '..kkrrrrkk..', '.krwrrrrrrk.', '.krwrrrrrsk.', 'krrrrkkrrssk', 'kkkkkbbkkkkk', 'kbbbkbbkbbbk', 'kbbbbkkbbbbk', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '..kkbbbbkk..', '....kkkk....'] },
    ballLux: { pal: { r: '#30303a', s: '#18181e', w: '#ff5f6d', b: '#ffd23f' }, rows: [
      '....kkkk....', '..kkrrrrkk..', '.krwrrrrrrk.', '.krwrrrrrsk.', 'krrrrkkrrssk', 'kkkkkbbkkkkk', 'kbbbkbbkbbbk', 'kbbbbkkbbbbk', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '..kkbbbbkk..', '....kkkk....'] },
    // ---------- objetos equipables (data/items.js) ----------
    leftovers: { pal: { r: '#ff5f6d', d: '#b8283a', w: '#ffd8d8', g: '#5fe08a' }, rows: [
      '.....kgk....', '....kggk....', '..kkkkkkkk..', '.krwrrrrrrk.', 'krwrrrrrrrdk', 'krrrrrrrrrdk',
      'krrrrrrrrrdk', 'krrrrrrrrddk', '.krrrrrrrdk.', '..kdrrrrdk..', '...kkkkkk...', '............'] },
    choiceband: { pal: { p: '#ff8ad8', q: '#c04a98', w: '#ffe0f4' }, rows: [
      '............', '............', '...kkkkkk...', '.kkppwwppkk.', 'kpp......ppk', 'kq........qk',
      'kq........qk', 'kpp......ppk', '.kkppppppkk.', '...kkkkkk...', '............', '............'] },
    quickclaw: { pal: { y: '#ffd23f', o: '#c08a10', b: '#8a5a2b' }, rows: [
      '........kk..', '.......kyk..', '......kyok..', '..kk..kyok..', '.kyk.kyok...', '.kyokyok....',
      '.kyyyok..kk.', '.kbbbbk.kyk.', 'kbbbbbbkyok.', 'kbbbbbbyok..', '.kkkkkkkk...', '............'] },
    focussash: { pal: { o: '#ff9a3d', d: '#c0601a', w: '#ffd0a0' }, rows: [
      '.kk.........', 'kook........', 'kwook.......', '.kwook......', '..kwook.....', '...kwook....',
      '....kwook...', '.....kwook..', '......kwook.', '.......koodk', '........kddk', '.........kk.'] },
    shellbell: { pal: { p: '#ff9ec4', q: '#c05a88', w: '#ffe0ee', y: '#ffd23f' }, rows: [
      '.....kk.....', '....kyyk....', '...kkkkkk...', '..kwppppqk..', '.kwppppppqk.', '.kpppppppqk.',
      'kpppppppppqk', 'kppqpqpqppqk', 'kkkkkkkkkkkk', '....kyyk....', '.....kk.....', '............'] },
    amuletcoin: { pal: { y: '#ffd23f', o: '#c08a10', w: '#fff3b0', r: '#ff5f6d' }, rows: [
      '..kk....kk..', '..krk..krk..', '...krkkrk...', '....kkkk....', '...kyyyyk...', '..kywyyyok..',
      '..kyyooyok..', '..kyyooyok..', '..kyyyyyok..', '...kooook...', '....kkkk....', '............'] },
    luckyegg: { pal: { w: '#fffaf0', s: '#e0d6c8', r: '#ff5f6d' }, rows: [
      '....kkkk....', '...kwwwwk...', '..kwwrwwwk..', '..kwwwwwwk..', '.kwrwwwwrwk.', '.kwwwwwwwwk.',
      '.kwwwrwwwsk.', '.kwwwwwwwsk.', '.kwrwwwwssk.', '..kwwwwssk..', '...kkkkkk...', '............'] },
    lifeorb: { pal: { p: '#c04a98', d: '#7a1f5a', w: '#ffb0e0', r: '#ff3048' }, rows: [
      '....kkkk....', '..kkpppdkk..', '.kwwpppppdk.', '.kwpprrpppk.', 'kppprrrrppdk', 'kpprrrrrrpdk',
      'kpprrrrrrpdk', 'kppprrrrppdk', '.kpppprppdk.', '.kdpppppddk.', '..kkddddkk..', '....kkkk....'] },
    choicescarf: { pal: { b: '#4fb4ff', d: '#2a6fb0', w: '#cfe8ff' }, rows: [
      '............', '............', 'kkkkkkkkkk..', 'kwbbbbbbbbk.', 'kbbbbbbbbdk.', 'kkkkkkkbbdk.',
      '......kbbdk.', '......kbbdk.', '.....kbbbdk.', '.....kbbddk.', '.....kkkkkk.', '............'] },
    rockyhelmet: { pal: { g: '#9aa6b5', d: '#5d6773', w: '#e0e6ee' }, rows: [
      '............', '.k...k...k..', 'kgk.kgk.kgk.', '.kkkkkkkkk..', 'kwggggggggk.', 'kwgggggggdk.',
      'kggggggggdk.', 'kgggkkkkgdk.', 'kggk....kdk.', 'kkk......kk.', '............', '............'] },
    assaultvest: { pal: { g: '#4f8a3a', d: '#2f5a22', y: '#ffd23f' }, rows: [
      '............', '.kkk....kkk.', 'kggk....kggk', 'kgggkkkkgggk', 'kgggyggygggk', 'kgggggggggdk',
      'kggyggggygdk', 'kgggggggggdk', 'kgggggggggdk', 'kddddddddddk', 'kkkkkkkkkkkk', '............'] },
    kingsrock: { pal: { g: '#c9b48a', d: '#7a6540', w: '#fff3c8', y: '#ffd23f' }, rows: [
      '............', '.k...k...k..', 'kgk.kgk.kgk.', '.kkkkkkkkk..', 'kwggggggggk.', 'kwgyyyyygdk.',
      'kggggggggdk.', 'kgggkkkkgdk.', 'kggk....kdk.', 'kkk......kk.', '............', '............'] },
    metronome: { pal: { r: '#ff5f6d', d: '#b8283a', w: '#ffe0e4', y: '#ffd23f' }, rows: [
      '....kkkk....', '..kkwwwwkk..', '.kwyrrrrywk.', '.kwrrrrrrwk.', 'kwrrkkkkrrdk', 'kwrk....krdk',
      'kwrk.kk.krdk', 'kwrrkwwkrrdk', '.kwrrrrrrdk.', '.kdrrrrrddk.', '..kkddddkk..', '....kkkk....'] },
    typegem: { pal: { p: '#7f93ff', d: '#4a5bc4', w: '#e6ecff', r: '#ff5f6d' }, rows: [
      '....kkkk....', '..kkpppdkk..', '.kwwpppppdk.', '.kwpprrpppk.', 'kppprrrrppdk', 'kpprrrrrrpdk',
      'kpprrrrrrpdk', 'kppprrrrppdk', '.kpppprppdk.', '.kdpppppddk.', '..kkddddkk..', '....kkkk....'] },
    eviolite: { pal: { g: '#5fe08a', d: '#2f9a52', w: '#d6ffe2', y: '#ffd23f' }, rows: [
      '....kkkk....', '...kggggk...', '..kggygggk..', '..kggggggk..', '.kgyggggygk.', '.kggggggggk.',
      '.kgggygggdk.', '.kgggggggdk.', '.kgyggggddk.', '..kggggddk..', '...kkkkkk...', '............'] },
    weatherrock: { pal: { y: '#7fb8ff', o: '#2a6fb0', w: '#e6f4ff', r: '#ffcb3d' }, rows: [
      '..kk....kk..', '..krk..krk..', '...krkkrk...', '....kkkk....', '...kyyyyk...', '..kywyyyok..',
      '..kyyooyok..', '..kyyooyok..', '..kyyyyyok..', '...kooook...', '....kkkk....', '............'] },
    // Poképuntos (saldo fijo por Pokémon, mejora de entrenador)
    ppoint: { pal: { b: '#4fb4ff', d: '#2a6fb0', w: '#e6f6ff' }, rows: [
      '....kkkk....', '..kkbbbbkk..', '.kbbwwwbbdk.', 'kbbwbbbwbbdk', 'kbbwbbbwbbdk', 'kbbwwwwbbbdk',
      'kbbwbbbbbbdk', 'kbbwbbbbbbdk', '.kbbbbbbbdk.', '.kdddbbdddk.', '..kkddddkk..', '....kkkk....'] },
    // ---------- medallas de logros (bronce, plata, oro) ----------
    medal1: { pal: { r: '#ff5f6d', q: '#b8283a', m: '#d08a4a', n: '#8a5226', w: '#ffd0a0', s: '#ffe8c8' }, rows: MEDAL },
    medal2: { pal: { r: '#4fb4ff', q: '#2a6fb0', m: '#c9d2de', n: '#7d8899', w: '#ffffff', s: '#ffffff' }, rows: MEDAL },
    medal3: { pal: { r: '#c47bff', q: '#7a3fb0', m: '#ffd23f', n: '#c08a10', w: '#fff3b0', s: '#fffbe0' }, rows: MEDAL },
    medalSec: { pal: { r: '#aab3c5', q: '#6d768a', m: '#cfd5df', n: '#8a93a6', w: '#f2f5fa', s: '#ffffff' }, rows: MEDAL },
    medalOff: { pal: { r: '#3a4870', q: '#2a3458', m: '#3a4870', n: '#2a3458', w: '#4a5a88', s: '#4a5a88' }, rows: MEDAL },
    trophy: { pal: { y: '#ffd23f', d: '#c08a10', w: '#fff3b0' }, rows: [
      '............', '..kkkkkkkk..', 'kkkwyyyydkkk', 'k.kwyyyydk.k', 'k.kwyyyydk.k', '.kkwyyyydkk.',
      '...kyyyyk...', '....kyyk....', '....kyyk....', '...kddddk...', '..kyyyyyyk..', '..kkkkkkkk..'] },
    friends: { pal: { b: '#4fb4ff', d: '#2a6fb0', g: '#5fe08a', h: '#2f9a52' }, rows: [
      '............', '..kkk..kkk..', '.kbbbkkgggk.', '.kbbbkkgggk.', '..kkk..kkk..', '............',
      '.kkkkkkkkkk.', 'kbbbbkkggggk', 'kbbbbkkggggk', 'kddddkkhhhhk', 'kkkkkkkkkkkk', '............'] },
    ball: { pal: { r: '#ff4d4d', w: '#f4f4f4', s: '#c23a3a' }, rows: [
      '....kkkk....', '..kkrrrrkk..', '.krwrrrrrrk.', '.krwrrrrrsk.', 'krrrrkkrrssk', 'kkkkkwwkkkkk',
      'kwwwkwwkwwwk', 'kwwwwkkwwwwk', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '..kkwwwwkk..', '....kkkk....'] }
  };
  // Variantes de paleta.
  UI.starDim = { rows: UI.star.rows, pal: { y: '#3a4870', o: '#2a3458', w: '#4a5a88' } };

  // Objetos del lote B/C/D (data/items.js): formas compartidas, una paleta por objeto.
  const SHAPE = {
    orb: ['....kkkk....', '..kkppppkk..', '.kppwwpppdk.', '.kpwwppppdk.', 'kppwpppppddk', 'kpppppppppdk',
          'kpppppppppdk', 'kppppppppddk', '.kpppppppdk.', '.kdpppppddk.', '..kkddddkk..', '....kkkk....'],
    lens: ['....kkkk....', '..kkddddkk..', '.kdwwwppddk.', '.kdwwppppdk.', 'kdwwpppppddk', 'kdwpppppppdk',
           'kdppppppppdk', 'kdpppppppddk', '.kdppppppdk.', '.kddppppddk.', '..kkddddkk..', '....kkkk....'],
    glasses: ['............', '............', '............', '.kkkk..kkkk.', 'kwpppkkwpppk', 'kppppkkppppk',
              'kdpppkkdpppk', '.kdddk.kdddk', '..kkk...kkk.', '............', '............', '............'],
    block: ['............', '............', '..kkkkkkkk..', '.kwwwwppppk.', '.kwppppppdk.', '.kpppppppdk.',
            '.kppppppppk.', '.kpppppppdk.', '.kppppppddk.', '.kddddddddk.', '..kkkkkkkk..', '............'],
    balloon: ['....kkkk....', '..kkppppkk..', '.kppwwpppdk.', '.kpwwppppdk.', '.kppppppddk.', '.kpppppppdk.',
              '..kppppddk..', '...kkddkk...', '....kdk.....', '.....k......', '....kyk.....', '.....k......'],
    bell: ['.....kk.....', '....kyyk....', '...kkkkkk...', '..kwppppdk..', '.kwpppppddk.', '.kpppppppdk.',
           '.kpppppppdk.', 'kpppppppppdk', 'kkkkkkkkkkkk', '....kyyk....', '.....kk.....', '............'],
    star: ['.....kk.....', '....kwpk....', '....kppk....', 'kkkkkppkkkkk', 'kwppppppppdk', '.kpppppppdk.',
           '..kpppppdk..', '..kppppddk..', '.kpppkkpddk.', '.kppk..kpdk.', '.kkk....kkk.', '............'],
    fang: ['............', '.kkkkkkkkkk.', '.kwwppppppk.', '..kwppppdk..', '..kwpppddk..', '...kwppdk...',
           '...kwpddk...', '....kppk....', '....kpdk....', '.....kdk....', '.....kk.....', '............'],
    feather: ['.........kk.', '........kwpk', '.......kwppk', '......kwppdk', '.....kwppdk.', '....kwppdk..',
              '...kwppdk...', '..kwppdk....', '.kkpdkk.....', 'kyk.kk......', 'ky..........', 'k...........'],
    bolt: ['......kkk...', '.....kyyk...', '....kyyk....', '...kyyk.....', '..kyyyyyyk..', '..kkkkyyk...',
           '.....kyk....', '....kyk.....', '....kyk.....', '...kyk......', '...kk.......', '............'],
    band: UI.choiceband.rows, claw: UI.quickclaw.rows, berry: UI.leftovers.rows
  };
  const ITEM_ICON = {
    scopelens:   ['lens',    { p: '#ff6b7a', d: '#8a2433', w: '#ffe0e4' }],
    zoomlens:    ['lens',    { p: '#4fb4ff', d: '#1f5f9a', w: '#e0f2ff' }],
    razorclaw:   ['claw',    { y: '#cfd8e6', o: '#7d8899', b: '#3a4560' }],
    expertbelt:  ['band',    { p: '#6a739a', q: '#3a4260', w: '#ffd23f' }],
    muscleband:  ['band',    { p: '#ffd23f', q: '#c08a10', w: '#fff3b0' }],
    powerband:   ['band',    { p: '#c47bff', q: '#7a3fb0', w: '#ead0ff' }],
    wiseglasses: ['glasses', { p: '#9fe0ff', d: '#2a6fb0', w: '#ffffff' }],
    flameorb:    ['orb',     { p: '#ff8a3d', d: '#b8400f', w: '#ffd9a8' }],
    blacksludge: ['orb',     { p: '#6a4a8a', d: '#2e1f40', w: '#b99ad8' }],
    pureincense: ['orb',     { p: '#b9a8ff', d: '#6a58c4', w: '#f0eaff' }],
    oranberry:   ['berry',   { r: '#4fb4ff', d: '#1f5f9a', w: '#e0f2ff', g: '#5fe08a' }],
    lumberry:    ['berry',   { r: '#5fe08a', d: '#2f9a52', w: '#d6ffe2', g: '#ffd23f' }],
    lightclay:   ['block',   { p: '#e8b86b', d: '#a77a35', w: '#fff0c8' }],
    airballoon:  ['balloon', { p: '#ff5f6d', d: '#b8283a', w: '#ffd8d8', y: '#ffd23f' }],
    escapebell:  ['bell',    { p: '#7fb8ff', d: '#2a6fb0', w: '#e6f4ff', y: '#ffd23f' }],
    starpiece:   ['star',    { p: '#ff9ed8', d: '#c0508a', w: '#ffe0f4' }],
    crystalbell: ['bell',    { p: '#9fe8ff', d: '#3a8fb8', w: '#ffffff', y: '#ffcb3d' }],
    sturdyfeather: ['feather', { p: '#ffcb3d', d: '#c08a10', w: '#fff3b0', y: '#ff9a3d' }],
    goldorb:     ['orb',     { p: '#ffd23f', d: '#c08a10', w: '#fff3b0' }],
    chainlightning: ['bolt', { y: '#ffe94a' }],
    razorfang:   ['fang',    { p: '#f4f4ff', d: '#9aa6c0', w: '#ffffff' }]
  };
  for (const id in ITEM_ICON) UI[id] = { pal: ITEM_ICON[id][1], rows: SHAPE[ITEM_ICON[id][0]] };

  // ---------------- glifos de tipo (8×8, blancos sobre el emblema) ----------------
  const TYPE_GLYPH = {
    normal:   ['..####..', '.#....#.', '#......#', '#..##..#', '#..##..#', '#......#', '.#....#.', '..####..'],
    fire:     ['...#....', '...##...', '..###.#.', '.#####..', '.######.', '##.####.', '##..###.', '.######.'],
    water:    ['...##...', '...##...', '..####..', '.######.', '.##.###.', '.#.####.', '.######.', '..####..'],
    grass:    ['.....###', '...#####', '..######', '.####.##', '.###.###', '.##.####', '.#.####.', '#.......'],
    electric: ['....###.', '...###..', '..###...', '.######.', '...###..', '..###...', '.##.....', '#.......'],
    psychic:  ['.######.', '#......#', '#.####.#', '#.#..#.#', '#.#.##.#', '#.#....#', '#.######', '#.......'],
    ice:      ['...#....', '.#.#.#..', '..###...', '#######.', '..###...', '.#.#.#..', '...#....', '........'],
    fighting: ['.######.', '########', '########', '#.#.#.##', '########', '.#######', '..#####.', '..####..'],
    poison:   ['.....##.', '....####', '.....##.', '.###....', '#####...', '#####.##', '.###.###', '.....##.'],
    ground:   ['........', '...##...', '..####..', '.##..##.', '.######.', '##.##.##', '########', '........'],
    flying:   ['#.......', '##......', '###.....', '####....', '######..', '########', '.#######', '...####.'],
    bug:      ['.#....#.', '..#..#..', '..####..', '.##.###.', '########', '###.####', '.######.', '..####..'],
    rock:     ['...###..', '..#####.', '.###.###', '######.#', '##.#####', '#######.', '.#####..', '........'],
    ghost:    ['..####..', '.######.', '##.##.##', '##.##.##', '########', '########', '########', '#.#..#.#'],
    dragon:   ['#.......', '##....#.', '.##..##.', '.######.', '..####..', '.######.', '##.##.##', '#..##..#'],
    dark:     ['..####..', '.###....', '###.....', '###.....', '###.....', '###.....', '.###....', '..####..'],
    steel:    ['..####..', '.######.', '###..###', '##....##', '##....##', '###..###', '.######.', '..####..'],
    fairy:    ['...#....', '...#....', '..###...', '#######.', '..###...', '..#.#...', '.#...#..', '........']
  };

  // Insignia de la familia de movimiento (5×5).
  const KIND_GLYPH = {
    projectile: ['..#..', '...#.', '#####', '...#.', '..#..'],
    melee:      ['....#', '...#.', '..#..', '.#...', '#....'],
    beam:       ['.....', '#####', '.....', '#####', '.....'],
    orbit:      ['.###.', '#...#', '#...#', '#...#', '.###.'],
    nova:       ['#.#.#', '.###.', '#####', '.###.', '#.#.#'],
    aura:       ['.###.', '#...#', '#.#.#', '#...#', '.###.'],
    buff:       ['..#..', '.###.', '#####', '..#..', '..#..'],
    boomerang:  ['####.', '#....', '#....', '#....', '#....'],
    chain:      ['##...', '..#..', '...##', '..#..', '##...'],
    mine:       ['..#..', '.###.', '##.##', '.###.', '..#..'],
    meteor:     ['....#', '...#.', '.##..', '####.', '.##..'],
    turret:     ['.###.', '.#.#.', '.###.', '..#..', '#####'],
    dash:       ['#.#..', '.#.#.', '..#.#', '.#.#.', '#.#..'],
    trail:      ['#....', '.....', '..#..', '.....', '....#'],
    cone:       ['....#', '..###', '#####', '..###', '....#'],
    homing:     ['.#...', '..#..', '#..#.', '.#..#', '..###'],
    bounce:     ['#...#', '.#.#.', '..#..', '.....', '#####'],
    charge:     ['.###.', '#####', '##.##', '#####', '.###.'],
    spin:       ['.###.', '#....', '#.#.#', '....#', '.###.'],
    quake:      ['.....', '#...#', '##.##', '#####', '#.#.#'],
    vortex:     ['####.', '#....', '#.##.', '#..#.', '####.'],
    shove:      ['#...#', '.#.#.', '.....', '.#.#.', '#...#'],
    stun:       ['#.#.#', '.....', '..#..', '.....', '#.#.#'],
    pulse:      ['#####', '#...#', '#.#.#', '#...#', '#####']
  };

  // ---------------- render ----------------

  const cache = new Map();      // clave -> canvas a 1×
  const urls = new Map();

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = c => Math.max(0, Math.min(255, Math.round(c * k)));
    return '#' + [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function fromRows(def) {
    const h = def.rows.length, w = Math.max(...def.rows.map(r => r.length));
    const pad = def.outline ? 1 : 0;
    const cv = document.createElement('canvas');
    cv.width = w + pad * 2; cv.height = h + pad * 2;
    const c = cv.getContext('2d', { willReadFrequently: true });   // se lee en svgOf()
    const pal = Object.assign({ k: K }, def.pal);
    if (def.outline) {
      c.fillStyle = K;
      def.rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === '.' || ch === ' ') return;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.fillRect(x + pad + dx, y + pad + dy, 1, 1);
      }));
    }
    def.rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ' || !pal[ch]) return;
      c.fillStyle = pal[ch];
      c.fillRect(x + pad, y + pad, 1, 1);
    }));
    return cv;
  }

  /** Emblema circular de un tipo (16×16), con insignia de familia opcional. */
  function emblem(type, kind) {
    const S = 16;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const c = cv.getContext('2d', { willReadFrequently: true });   // se lee en svgOf()
    const col = G.U.TYPE_COLOR[type] || '#b0a99f';
    const dark = shade(col, 0.55), lite = shade(col, 1.3);
    // Disco con contorno, sombra abajo-derecha y brillo arriba-izquierda.
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 7.6) continue;
      let f = col;
      if (d > 6.6) f = K;
      else if ((x - 7.5) + (y - 7.5) > 6) f = dark;
      else if ((x - 7.5) + (y - 7.5) < -6.5) f = lite;
      c.fillStyle = f; c.fillRect(x, y, 1, 1);
    }
    const g = TYPE_GLYPH[type] || TYPE_GLYPH.normal;
    // Sombra del glifo y glifo.
    c.fillStyle = dark;
    g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.fillRect(x + 5, y + 5, 1, 1); }));
    c.fillStyle = '#ffffff';
    g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.fillRect(x + 4, y + 4, 1, 1); }));

    if (kind && KIND_GLYPH[kind]) {
      c.fillStyle = K; c.fillRect(9, 9, 7, 7);
      c.fillStyle = '#2b3454'; c.fillRect(10, 10, 5, 5);
      c.fillStyle = '#ffd23f';
      KIND_GLYPH[kind].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.fillRect(x + 10, y + 10, 1, 1); }));
    }
    return cv;
  }

  /** Gema facetada del color del tipo (objetos de tipo, id `tb_<tipo>`), 16×16. */
  function typeItem(type) {
    const S = 16;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const c = cv.getContext('2d', { willReadFrequently: true });
    const col = G.U.TYPE_COLOR[type] || '#b0a99f';
    const dark = shade(col, 0.55), mid = shade(col, 0.8), lite = shade(col, 1.35);
    // Octógono apaisado: contorno, caras clara (arriba-izq.), media y oscura (abajo-der.).
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5);
      const d = Math.max(dx, dy) + (dx + dy) * 0.45;
      if (d > 10.2 || dx > 7.5 || dy > 7.5) continue;
      let f = col;
      if (d > 9.0) f = K;
      else if ((x - 7.5) + (y - 7.5) > 5) f = dark;
      else if ((x - 7.5) + (y - 7.5) > 1.5) f = mid;
      else if ((x - 7.5) + (y - 7.5) < -6) f = lite;
      c.fillStyle = f; c.fillRect(x, y, 1, 1);
    }
    const g = TYPE_GLYPH[type] || TYPE_GLYPH.normal;
    c.fillStyle = dark;
    g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.fillRect(x + 5, y + 5, 1, 1); }));
    c.fillStyle = '#ffffff';
    g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') c.fillRect(x + 4, y + 4, 1, 1); }));
    return cv;
  }

  function canvas(name) {
    let cv = cache.get(name);
    if (cv) return cv;
    if (name.startsWith('tb_')) {
      cv = typeItem(name.slice(3));
    } else if (name.startsWith('move:')) {
      const m = G.Moves.BY_ID[name.slice(5)];
      cv = emblem(m ? m.type : 'normal', m ? m.kind : null);
    } else if (name.startsWith('type:')) {
      cv = emblem(name.slice(5));
    } else {
      cv = fromRows(UI[name] || UI.star);
    }
    cache.set(name, cv);
    return cv;
  }

  function url(name) {
    let u = urls.get(name);
    if (!u) {
      // Los de interfaz, directamente de su dibujo; los emblemas (tipos, movimientos), del canvas.
      const plain = !name.startsWith('move:') && !name.startsWith('type:') && !name.startsWith('tb_');
      u = plain ? svgOfRows(UI[name] || UI.star) : svgOf(canvas(name));
      urls.set(name, u);
    }
    return u;
  }

  /**
   * El icono como SVG de texto (un rectángulo por tramo de píxeles iguales).
   * toDataURL() hacía lo mismo en PNG, pero la primera vez el navegador tarda
   * ~175 ms en prepararlo y eso bloqueaba la carga de la página (Lighthouse).
   */
  function svgDoc(W, H, rects) {
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">${rects}</svg>`);
  }

  /** Igual que fromRows() pero sin canvas (ni lectura de píxeles). */
  function svgOfRows(def) {
    const h = def.rows.length, w = Math.max(...def.rows.map(r => r.length));
    const pad = def.outline ? 1 : 0;
    const pal = Object.assign({ k: K }, def.pal);
    const px = new Map();
    if (def.outline) def.rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.set((x + pad + dx) + ',' + (y + pad + dy), K);
    }));
    def.rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ' || !pal[ch]) return;
      px.set((x + pad) + ',' + (y + pad), pal[ch]);
    }));
    let out = '';
    for (const [k, c] of px) { const [x, y] = k.split(','); out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`; }
    return svgDoc(w + pad * 2, h + pad * 2, out);
  }

  function svgOf(cv) {
    const W = cv.width, H = cv.height;
    const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    let out = '';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W;) {
        const i = (y * W + x) * 4, a = d[i + 3];
        if (!a) { x++; continue; }
        let n = 1;
        while (x + n < W && d[i + n * 4] === d[i] && d[i + n * 4 + 1] === d[i + 1] && d[i + n * 4 + 2] === d[i + 2] && d[i + n * 4 + 3] === a) n++;
        const hex = '#' + ((1 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).slice(1);
        out += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${hex}"${a < 255 ? ` fill-opacity="${(a / 255).toFixed(3)}"` : ''}/>`;
        x += n;
      }
    }
    return svgDoc(W, H, out);
  }

  /**
   * Ajusta el tamaño a un múltiplo entero de la resolución del icono: un
   * icono de 16 px pintado a 24 duplicaría unos píxeles sí y otros no.
   */
  function snap(name, size) {
    const w = canvas(name).width;
    return w * Math.max(1, Math.round(size / w));
  }

  /** Objetos equipables con sprite de PokeAPI (data/items.js `sprite`); null si usan el icono de píxeles. */
  function itemSprite(name) {
    const it = G.Items && G.Items.BY && G.Items.BY[name];
    return it && it.sprite && G.ItemSprites ? it.sprite : null;
  }
  const spriteImgs = new Map();
  function spriteImg(slug) {
    let im = spriteImgs.get(slug);
    if (!im) { im = new Image(); im.src = G.ItemSprites.localUrl(slug); spriteImgs.set(slug, im); }
    return im;
  }

  /** <img> pixelado para el DOM. */
  function html(name, size = 20, cls = '') {
    const sp = itemSprite(name);
    if (sp) return G.ItemSprites.html(sp, size, cls);
    if (name.startsWith('item:') && G.ItemSprites) {
      return G.ItemSprites.html(name.slice(5), size, cls);
    }
    if (name.startsWith('megastone:') && G.ItemSprites) {
      return G.ItemSprites.megaHtml(+name.slice(10), size, cls);
    }
    const cv = canvas(name), w = snap(name, size), h = w * cv.height / cv.width;
    return `<img class="pix ${cls}" src="${url(name)}" width="${w}" height="${h}" alt="" draggable="false">`;
  }

  /** Coração de vínculo (0–100 %): vazio = interior preto; fill sobe de baixo. */
  function heartBond(pct01, size = 14) {
    const p = Math.max(0, Math.min(1, +pct01 || 0));
    const pct = Math.floor(p * 100);
    const tip = (G && G.I18n) ? G.I18n.f('Vínculo · {x}', pct + '%') : '';
    const empty = html('heartEmpty', size, 'dex-bond-heart-bg');
    if (p <= 0) return `<span class="dex-bond-heart" title="${tip}">${empty}</span>`;
    const clipTop = (100 - pct).toFixed(2);
    const full = html('heart', size, 'dex-bond-heart-img');
    return `<span class="dex-bond-heart" title="${tip}">${empty}<span class="dex-bond-heart-fill" style="clip-path:inset(${clipTop}% 0 0 0)">${full}</span></span>`;
  }

  function draw(ctx, name, x, y, size) {
    const sp = itemSprite(name);
    if (sp) {
      const im = spriteImg(sp);
      if (im.complete && im.naturalWidth) {
        const prev0 = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(im, Math.round(x), Math.round(y), size, size);
        ctx.imageSmoothingEnabled = prev0;
        return;
      }
    }
    const cv = canvas(name);
    const s2 = snap(name, size);
    x += (size - s2) / 2; y += (size - s2) / 2; size = s2;
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, Math.round(x), Math.round(y), size, size * cv.height / cv.width);
    ctx.imageSmoothingEnabled = prev;
  }

  /**
   * Centelleo de shiny, dibujado píxel a píxel (no es un icono): una cruz que
   * nace, crece, echa puntas en diagonal y se apaga, como en los juegos.
   * phase 0..1 · px = tamaño de píxel en pantalla.
   */
  function twinkle(ctx, x, y, phase, px = 2) {
    const st = phase < 0.15 ? 0 : phase < 0.32 ? 1 : phase < 0.62 ? 2 : phase < 0.82 ? 1 : 0;
    const X = Math.round(x / px) * px, Y = Math.round(y / px) * px;
    const dot = (dx, dy, c) => { ctx.fillStyle = c; ctx.fillRect(X + dx * px, Y + dy * px, px, px); };
    const ARM = '#fff3a8', TIP = '#9ae6ff';
    dot(0, 0, '#ffffff');
    if (st >= 1) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(dx, dy, ARM);
    if (st >= 2) {
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) dot(dx, dy, ARM);
      for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) dot(dx, dy, TIP);
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) dot(dx, dy, TIP);
    }
  }

  /**
   * Rareza como Poké Ball: Poké (Común), Super (Poco común), Ultra (Rara),
   * Lujo (Épica) y Master (Legendaria).
   */
  const RARITY_BALL = { 1: 'ball', 2: 'ball2', 3: 'ball3', 4: 'ballLux', 5: 'ball4' };
  /** Bolas del tragaperras (calidad de IV, no rareza de especie). */
  const GACHA_IV_BALL = { 1: 'ball', 2: 'ball2', 3: 'ball3', 4: 'ball4' };
  function rarity(n, size = 12) {
    return `<span class="rarity-ball" title="${(G.Gacha && G.Gacha.RARITY_NAME[n]) || ''}">${html(RARITY_BALL[n] || 'ball', size)}</span>`;
  }

  /** Publica en CSS los iconos que usan las hojas de estilo. */
  function installCss() {
    const r = document.documentElement.style;
    r.setProperty('--ico-coin', `url("${url('coin')}")`);
    r.setProperty('--ico-cursor', `url("${url('cursor')}")`);
  }

  return { canvas, url, html, draw, twinkle, rarity, heartBond, RARITY_BALL, GACHA_IV_BALL, installCss, UI, TYPE_GLYPH };
})();
