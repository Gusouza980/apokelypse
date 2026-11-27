/* ============ wiki.js — textos de la Wiki in-game ============
 * Cada pestaña: título [es, en] y bloques { h, p } (y a veces live, que
 * pinta listas del juego para que no se queden viejas).
 */
G.WIKI = {
  tabs: [
    { id: 'poke',  name: ['Pokémon', 'Pokémon'] },
    { id: 'perks', name: ['Mejoras', 'Upgrades'] },
    { id: 'modes', name: ['Modos', 'Modes'] },
    { id: 'gacha', name: ['Gacha', 'Gacha'] },
    { id: 'mech',  name: ['Mecánica', 'Mechanics'] },
    { id: 'items', name: ['Objetos', 'Items'] }
  ],
  body: {
    poke: [
      { h: ['Vida, ataque, defensas y velocidad', 'HP, attack, defenses and speed'],
        p: [
          ['Tu compañero tiene Vida, Ataque, Ataque Especial, Defensa, Defensa Especial y Velocidad. La Vida es lo que aguanta: si llega a 0, caes. Los ataques físicos pegan con el Ataque y los especiales con el Ataque Especial. La Defensa y la Defensa Especial bajan un poco el daño que recibes: con 75 (la media) no cambia; con mucha, hasta un 22 % menos; con poca, hasta un 25 % más. La Velocidad es cómo de rápido te mueves por el mapa.',
           'Your partner has HP, Attack, Special Attack, Defense, Special Defense and Speed. HP is how much they can take: at 0, you fall. Physical moves use Attack and special moves Special Attack. Defense and Special Defense slightly change the damage you take: 75 (the average) does nothing; high defense cuts up to 22%; low defense raises it up to 25%. Speed is how fast you move around the map.']
        ] },
      { h: ['IVs', 'IVs'],
        p: [
          ['Cada copia tiene IVs de Vida, Ataque, Ataque Especial, Defensa, Defensa Especial y Velocidad, de 0 a 31. El 0 vale el 70 % del stat y el 31, el 135 %. Salen al conseguir el Pokémon (gacha, starter o salvaje).',
           'Each copy has HP, Attack, Special Attack, Defense, Special Defense and Speed IVs, from 0 to 31. 0 is 70% of the stat and 31 is 135%. They are rolled when you get the Pokémon (gacha, starter or wild).'],
          ['Si te sale repetido en el gacha puedes Conservar esa copia si los IVs te gustan más. Si cierras, te quedas con la que ya tenías y ganas Pokémonedas.',
           'If you pull a duplicate in the gacha you can Keep that copy if you like the IVs better. If you close, you keep the one you already had and you get PokéCoins.']
        ] },
      { h: ['Traits', 'Traits'],
        p: [
          ['Al salir en el gacha, un Pokémon tiene un 30 % de traer una Trait: una pasiva de esa especie (no de esa copia). Hay cinco rarezas; las legendarias son muy raras (unas 1 de cada 333 tiradas). El starter y los shiny salvajes no traen Trait.',
           'When a Pokémon comes out of the gacha, it has a 30% chance of bringing a Trait: a passive for that species (not that copy). There are five rarities; legendaries are very rare (about 1 in 333 pulls). The starter and wild shinies do not roll a Trait.'],
          ['Las coleccionas por especie y eliges cuáles llevas (o Ninguna) en la ficha del compañero. Empiezas con un hueco; la maestría de su tipo principal abre más en los niveles 10, 20 y 30 (hasta 4). Si te sale una que ya tenías, el Pokémon sigue el flujo normal y la Trait no entra de nuevo. Un hueco vacío se llena solo con una Trait nueva.',
           'You collect them per species and pick which ones you take (or None) on the partner card. You start with one slot; mastery of their primary type opens more at levels 10, 20 and 30 (up to 4). If you roll one you already have, the Pokémon still follows the usual flow and the Trait is not granted again. An empty slot fills itself with a new Trait.']
        ] },
      { h: ['Maestría', 'Mastery'],
        p: [
          ['Cada tipo tiene 30 niveles de maestría. Cada Pokémon (forma inicial) puede ganar hasta 3 medallas por tipo con sus victorias acumuladas: la primera pide 1.500, 3.000 o 4.500 (según el nivel 1–10, 11–20 o 21–30 del tipo), la segunda el doble y la tercera el cuádruple. Cada medalla da +1 nivel a ese tipo. Si tiene tipo secundario, también gana medallas en él, pero con eficiencia del 50 %: pide el doble en cada una (2×, 4× y 8×). Los buffs (daño de ese tipo, resistencia a sus debilidades, recarga y crítico) valen al 100 % con golpes del tipo principal y al 60 % con golpes del secundario; los stats base, la experiencia y el nivel de evolución usan el 80 % del principal más el 40 % del secundario. Los huecos de Trait sólo dependen del tipo principal. En PvP no cuentan.',
           'Each type has 30 mastery levels. Each Pokémon (first form) can earn up to 3 medals per type with its accumulated victories: the first asks for 1,500, 3,000 or 4,500 (according to levels 1–10, 11–20 or 21–30 of the type), the second double and the third four times that. Each medal gives +1 level to that type. If it has a secondary type it also earns medals there, but at 50% efficiency: each one asks for double (2×, 4× and 8×). The buffs (damage of that type, resistance to its weaknesses, cooldown and crit) apply at 100% to moves of the primary type and 60% to moves of the secondary; base stats, experience and evolution level use 80% of the primary plus 40% of the secondary. Trait slots only depend on the primary type. They do not apply in PvP.'],
          ['En la colección, la medalla dorada marca la maestría principal y la gris la secundaria, y puedes filtrar por maestría.',
           'In the collection, the gold medal marks the primary mastery and the grey one the secondary, and you can filter by mastery.']
        ] },
      { h: ['Investigación', 'Research'],
        p: [
          ['Cada tipo tiene 8 niveles de investigación del entrenador. Suben al derrotar Pokémon salvajes de ese tipo (un híbrido cuenta en los dos). El bonus vale con cualquier compañero o ayudante, no en PvP.',
           'Each type has 8 trainer research levels. They go up by defeating wild Pokémon of that type (a dual-type counts for both). The bonus applies with any partner or helper, not in PvP.'],
          ['Cada nivel suma +0,05 a la ventaja, la desventaja, la inmunidad y el neutro contra ese tipo (base ×1,6 / ×0,6 / ×0,3 / ×1). Con dos tipos se multiplican, con el mismo tope ×0,3–×2,4. Umbrales: 150, 400, 800, 1.400, 2.200, 3.300, 4.800 y 7.000 derrotados.',
           'Each level adds +0.05 to super-effective, resisted, immune and neutral matchups against that type (base ×1.6 / ×0.6 / ×0.3 / ×1). Dual types multiply, with the same ×0.3–×2.4 cap. Thresholds: 150, 400, 800, 1,400, 2,200, 3,300, 4,800 and 7,000 KOs.']
        ] },
      { h: ['Evolución', 'Evolution'],
        p: [
          ['En la partida siempre sales con la forma inicial. Las líneas de 3 evoluciones cambian al nivel 15 y al 40; las de 2, al nivel 20. Al evolucionar, esa forma entra en tu colección.',
           'In a run you always start as the first form. 3-stage lines evolve at level 15 and 40; 2-stage lines at level 20. Evolving adds that form to your collection.'],
          ['En el menú eliges el compañero inicial (no la evolución). Las formas evolucionadas se ven en la Pokédex.',
           'In the menu you pick the first-form partner (not the evolution). Evolved forms show up in the Pokédex.']
        ] },
      { h: ['Movimientos', 'Moves'],
        p: [
          ['Empiezas con 2 huecos de ataque, 2 de potenciador y 3 de mejora. Todos los ataques y potenciadores equipados se lanzan a la vez. Al subir de nivel eliges cartas para aprender movimientos, subirlos (hasta el nivel 5) o coger mejoras. Algunos movimientos evolucionan si los maxeas y sale su carta dorada. Los potenciadores no evolucionan.',
           'You start with 2 attack slots, 2 buff slots and 3 upgrade slots. Every equipped attack and buff fires at once. On level-up you pick cards to learn moves, upgrade them (up to level 5) or take run upgrades. Some moves evolve if you max them and their gold card shows up. Buffs do not evolve.'],
          ['Los potenciadores son un aura: compañeros y jugadores cercanos reciben el mismo efecto. Si varios lanzan el mismo, vale el más fuerte; al salir del círculo te quedas sólo con el tuyo. El tope de acumulaciones es el de esa skill: no se suman. Avivar, Rizo Defensa y Deseo los puede aprender cualquiera; el resto, según el tipo del Pokémon.',
           'Buffs are an aura: nearby helpers and players get the same effect. If several people use the same one, the strongest wins; if you leave the circle you keep only your own. The stack cap is that skill’s: they do not add. Anyone can learn Work Up, Defense Curl and Wish; the rest depend on the Pokémon’s type.'],
          ['Si un tipo de hueco está lleno, las cartas nuevas de ese tipo salen mucho menos. Si eliges una, sustituye a otra y entra al nivel 1. Subir una que ya tienes no gasta un hueco nuevo. La Baya Zidra cura al momento y no ocupa hueco. Veto descarta un movimiento y no vuelve a salir en esa run (tampoco al evolucionar). Un Cambio sortea otras. Saltar te ofrece dos vitaminas al azar o, a veces, un cambio extra, un veto extra o una baya con contraprestación. Las vitaminas suben un stat base sólo en esta run (Más PS +5 PS, Proteína +0,01× Ataque físico, Hierro +1 Defensa, Calcio +0,01× At. Especial, Zinc +1 Def. Especial, Carbos +1 Velocidad). Las cartas favorecen el tipo de ataque que ya usas y hay sinergias (minas, embestidas, orbes, cobertura…). Si te toca elegir dos cartas, la segunda sale de una oferta nueva. Repertorio te hace empezar con 2 ataques; con Segundo movimiento inicial eliges cuál es el segundo (si no, al azar). En Mejoras puedes comprar más huecos (hasta 6/4/6).',
           'If a slot type is full, new cards of that type show up much less. If you pick one, it replaces another and enters at level 1. Upgrading one you already have does not use a new slot. Sitras Berry heals right away and does not take a slot. Ban discards a move and it does not show up again in that run (including after evolution). A reroll draws a new hand. Skip offers two random vitamins or, sometimes, an extra reroll, an extra ban or a berry with a downside. Vitamins boost a base stat this run only (HP Up +5 HP, Protein +0.01× physical Attack, Iron +1 Defense, Calcium +0.01× Sp. Atk, Zinc +1 Sp. Def, Carbos +1 Speed). Cards favor the attack kind you already use and there are synergies (mines, dashes, orbs, coverage…). If you get to pick two cards, the second comes from a new offer. Repertoire starts you with 2 attacks; with Second starting move you pick the second (otherwise random). In Upgrades you can buy more slots (up to 6/4/6).'],
          ['Pulsa T para bloquear las embestidas (Ataque Rápido y similares): dejan de usarse y el hueco queda gris con un candado. En móvil hay un botón. Pulsa T otra vez para desbloquearlas.',
           'Press T to lock dashes (Quick Attack and the like): they stop firing and the slot turns gray with a padlock. On mobile there is a button. Press T again to unlock them.'],
          ['Las cartas de mejora muestran qué ataques tuyos cambian. Andanada sólo sale si ya disparas y se puede coger 2 veces.',
           'Upgrade cards show which of your attacks they change. Volley only appears if you already shoot and can be taken twice.']
        ] },
      { h: ['Shinies', 'Shinies'],
        p: [
          ['Un shiny tiene un 15 % más de vida, ataque y velocidad. Lo verás en su ficha al elegir compañero.',
           'A shiny has 15% more HP, attack and speed. You will see it on their card when picking a partner.'],
          ['En el mapa salen 1 de cada 4096. Suerte shiny suma +0,2/4096 por nivel: al máximo, el doble. En el gacha, 1 de cada 100 tiradas (si ya tienes ese shiny, intenta darte otro que te falte).',
           'In the overworld they show up 1 in 4096. Shiny luck adds +0.2/4096 per level: at max, twice as many. In the gacha, 1 in 100 pulls (if you already have that shiny, it tries to give you another you are missing).']
        ] },
      { h: ['Tipos', 'Types'],
        p: [
          ['La tabla es la de los juegos, pero más suave: un ×2 vale ×1,6, un ×0,5 vale ×0,6 y una inmunidad vale ×0,3. Con dos tipos se multiplican, con tope entre ×0,3 y ×2,4. Cuenta en los dos sentidos: tus golpes y los de ellos.',
           'The chart is the games’, but softer: ×2 is ×1.6, ×0.5 is ×0.6 and an immunity is ×0.3. Dual types multiply, clamped between ×0.3 and ×2.4. It works both ways: your hits and theirs.']
        ] }
    ],
    perks: [
      { h: ['Dos sitios distintos', 'Two different places'],
        p: [
          ['Las mejoras del Pokémon se compran en Mejoras y sólo cuentan cuando juegas con ese Pokémon. El tope de puntos sube al ganar dificultades con él: 60 de base, 70 al vencer Fácil, 85 al vencer Normal y 100 al vencer Difícil. Puedes redistribuir todo o quitar niveles de una en una: recuperas el 50 % de las Pokémonedas de ese nivel, sin tasas.',
           'Pokémon upgrades are bought in Upgrades and only count when you play with that Pokémon. The point cap rises when you beat difficulties with it: 60 by default, 70 after Easy, 85 after Normal and 100 after Hard. You can redistribute all points or remove levels one at a time: you get back 50% of the PokéCoins for that level, with no fees.'],
          ['Las de entrenador valen en todas las partidas, con cualquier compañero. Se compran en la pestaña Entrenador. En PvP no cuentan: todos juegan como si no tuvieran ninguna. En grupo, los baúles del mapa usan la suerte de baúles del anfitrión para que todos vean los mismos.',
           'Trainer upgrades apply in every run, with any partner. You buy them on the Trainer tab. In PvP they do not apply: everyone plays as if they had none. In a group, map chests use the host’s chest luck so everyone sees the same ones.'],
          ['La mejora de entrenador «Poképuntos» da a CADA Pokémon un saldo propio (+2000 por nivel, hasta 12000). Se gasta antes que las Pokémonedas al comprar sus mejoras: 2000 en Charmander y otros 2000 en Bulbasaur. Al quitar un nivel, lo que pagaste con Poképuntos vuelve entero a ese Pokémon y lo pagado con Pokémonedas se reembolsa al 50 %.',
           'The trainer upgrade "Pokepoints" gives EACH Pokémon its own balance (+2000 per level, up to 12000). It is spent before PokéCoins when you buy that Pokémon\u2019s upgrades: 2000 on Charmander and another 2000 on Bulbasaur. When you remove a level, whatever you paid with Pokepoints returns in full to that Pokémon and what you paid with PokéCoins is refunded at 50%.']
        ] },
      { h: ['Tienda Kecleon', 'Kecleon Shop'],
        p: [
          ['En el menú, Tienda Kecleon vende Mentas, Cápsulas de habilidad y 8 MT al día (misma lista para todos, cambia a medianoche en hora de Brasil). Lo comprado va a la Mochila; en la ficha de cada Pokémon de la colección puedes cambiar naturaleza, habilidad o enseñar una MT que aprenda en los juegos.',
           'In the menu, Kecleon Shop sells Mints, Ability Capsules and 8 TMs per day (same list for everyone, resets at midnight Brazil time). Purchases go to the Bag; on each Pokémon’s collection screen you can change nature, ability or teach a TM they learn in the games.'],
          ['Cada Pokémon tiene naturaleza (+10 % a un stat, −10 % a otro) y una habilidad con efecto en la partida. Las MT enseñadas entran en su pool de movimientos al subir de nivel.',
           'Each Pokémon has a nature (+10% to one stat, −10% to another) and an ability that affects the run. Taught TMs join their level-up move pool.']
        ] },
      { h: ['Mejoras del Pokémon', 'Pokémon upgrades'], live: 'upgrades' },
      { h: ['Mejoras de entrenador', 'Trainer upgrades'], live: 'trainer' }
    ],
    modes: [
      { h: ['Dificultades', 'Difficulties'],
        p: [
          ['Ganas una para desbloquear la siguiente. Fácil, Normal y Difícil tienen ranking por región (sólo victorias, menor tiempo). Endless sigue contando el mayor tiempo, sin región.',
           'Win one to unlock the next. Easy, Normal and Hard have a per-region leaderboard (wins only, lowest time). Endless still ranks by longest time, with no region.'],
          ['Fácil: 15 minutos de Pokémon de esta región y después el jefe. Vas un 20 % más rápido, haces un 15 % más de daño y subes un 25 % más rápido. Los enemigos van un 15 % más lentos, disparan un solo proyectil y salen un 40 % menos de apoyos. Salen un 30 % menos de tickets. El jefe pega menos y avisa antes.',
           'Easy: 15 minutes of Pokémon from this region and then the boss. You move 20% faster, deal 15% more damage and level 25% faster. Enemies are 15% slower, fire a single projectile and 40% fewer supports spawn. 30% fewer tickets drop. The boss hits less and telegraphs earlier.'],
          ['Normal: 15 minutos de Pokémon de esta región y después el jefe. Sin bonificaciones ni penalizaciones.',
           'Normal: 15 minutes of Pokémon from this region and then the boss. No bonuses or penalties.'],
          ['Difícil: 15 minutos de Pokémon de esta región y después el jefe en su peor forma. Si lo derrotas, ganas: puedes quedarte al jefe, hay un 60 % más de tickets y un ticket ×10 extra. Salen más curanderos, escudos e invocadores.',
           'Hard: 15 minutes of Pokémon from this region and then the boss at its worst. Defeat it to win: you can keep the boss, tickets are 60% higher and you get an extra ×10 ticket. More healers, shields and summoners spawn.'],
          ['Johto se desbloquea al ganar Kanto: mismos 15 minutos y el jefe es Lugia.',
           'Johto unlocks when you beat Kanto: same 15 minutes and the boss is Lugia.'],
          ['Hoenn se desbloquea al ganar Johto: mismos 15 minutos y el jefe es Rayquaza.',
           'Hoenn unlocks when you beat Johto: same 15 minutes and the boss is Rayquaza.'],
          ['Endless: sin región y sin límite de tiempo. La Sentencia de Arceus sigue al minuto 30. Antes de empezar eliges affixes: cada punto pone la run más dura y sube un 8 % los tickets y un 6 % las Pokémonedas. A partir de 8 minutos en la arena el clima va rotando.',
           'Endless: no region and no time cap. Arceus’s Judgment still hits at minute 30. Before you start you pick affixes: each point makes the run harder and raises tickets by 8% and PokéCoins by 6%. After 8 minutes in the arena the weather starts rotating.']
        ] },
      { h: ['Hyper', 'Hyper'],
        p: [
          ['Si ya ganaste una dificultad, puedes repetirla en Hyper (en Endless, al llegar una vez a la Sentencia). El reloj va al doble, salen más Pokémon y el tope de enemigos es un 50 % mayor. No cuenta para el ranking.',
           'If you already beat a difficulty, you can play it in Hyper (in Endless, after reaching Judgment once). The clock runs twice as fast, more Pokémon spawn and the enemy cap is 50% higher. It does not count for the leaderboard.']
        ] },
      { h: ['Ultra', 'Ultra'],
        p: [
          ['Si ya ganaste una dificultad, puedes jugarla en Ultra (en Endless, al llegar una vez a la Sentencia). El reloj va al triple, salen más Pokémon y el tope es el de Hyper. Salvajes y jefes se mueven un 70 % más rápido, atacan el doble de rápido y con un 50 % más de área. Los avisos en el suelo salen el doble de rápido. No cuenta para el ranking.',
           'If you already beat a difficulty, you can play it in Ultra (in Endless, after reaching Judgment once). The clock runs three times as fast, more Pokémon spawn and the cap is Hyper\'s. Wild Pokémon and bosses move 70% faster, attack twice as fast and cover 50% more area. Ground warnings go off twice as fast. It does not count for the leaderboard.']
        ] },
      { h: ['Affixes de Endless', 'Endless affixes'], live: 'affixes' },
      { h: ['En grupo', 'In a group'],
        p: [
          ['Hasta 4. Sobrevivís juntos, compartís la experiencia y un compañero a tu lado te puede levantar. El anfitrión manda el mapa, las grietas y los eventos. Si caéis todos, se acaba.',
           'Up to 4. You survive together, share XP and a teammate next to you can revive you. The host runs the map, rifts and events. If you all fall, it ends.'],
          ['Por cada jugador extra (hasta 4), los salvajes del mapa tienen +20 % de vida y +5 % de daño: 2 jugadores → 120 % / 105 %; 3 → 140 % / 110 %; 4 → 160 % / 115 %. No aplica al PvP.',
           'For each extra player (up to 4), map wild Pokémon get +20% HP and +5% damage: 2 players → 120% / 105%; 3 → 140% / 110%; 4 → 160% / 115%. Does not apply in PvP.'],
          ['PvP es otra cosa: 15 minutos en el mapa con experiencia y botín personales, sin revivir. Luego una arena: el último en pie gana. Las mejoras de entrenador no cuentan.',
           'PvP is different: 15 minutes on the map with personal XP and loot, no revives. Then an arena: last one standing wins. Trainer upgrades do not apply.']
        ] }
    ],
    gacha: [
      { h: ['Tickets y tiradas', 'Tickets and pulls'],
        p: [
          ['Hay 9 banners de región (Kanto a Paldea) y uno de Halloween, sólo con formas iniciales de tipo Fantasma. Los legendarios no están en el gacha. Una tirada ×1 gasta 1 ticket; la ×10 gasta 10 tickets o 1 ticket ×10.',
           'There are 9 region banners (Kanto to Paldea) and a Halloween one, with only Ghost-type first forms. Legendaries are not in the gacha. A ×1 pull costs 1 ticket; ×10 costs 10 tickets or 1 ×10 ticket.'],
          ['En Ajustes puedes quitar la animación: las cartas salen al momento.',
           'In Settings you can turn off the animation: the cards show up right away.']
        ] },
      { h: ['Probabilidades', 'Rates'],
        p: [
          ['Cada forma inicial del banner tiene la misma probabilidad. Las estrellas no cambian la chance de salir: marcan las Pokémonedas de un repetido. No hay pity de 5★ ni garantía de Épica en la ×10.',
           'Every first form on the banner has the same odds. Stars do not change the chance to appear: they mark the PokéCoins of a duplicate. There is no 5★ pity and no Epic guarantee on ×10.']
        ] },
      { h: ['Bolas e IVs', 'Balls and IVs'],
        p: [
          ['El tragaperras muestra una bola (Poké 50 %, Super 30 %, Ultra 18 %, Master 2 %): marca la calidad de los IVs, no la rareza del Pokémon. Cualquier forma del banner puede salir con cualquier bola.',
           'The slot machine shows a ball (Poké 50%, Great 30%, Ultra 18%, Master 2%): it marks IV quality, not Pokémon rarity. Any form on the banner can appear with any ball.'],
          ['Si ya tienes esa especie, cada bola tiene probabilidades de IVs peores, iguales o mejores por suma total; la primera copia trae IVs al azar. Con Master Ball y mejores, un 40 % sube todos los IVs stat a stat. La mejora Mano experta del gacha empuja hacia bolas mejores.',
           'If you already own that species, each ball has odds for worse, equal or better IV totals; the first copy rolls random IVs. With Master Ball and better, 40% raise every IV stat by stat. The Gacha expert hand upgrade nudges toward better balls.']
        ] },
      { h: ['Repetidos e IVs', 'Duplicates and IVs'],
        p: [
          ['Si ya lo tienes, ganas Pokémonedas según la rareza: 12, 23, 45, 90 o 225. Un shiny repetido da el triple. También ves tus IVs y los de la tirada: Conservar se queda con la copia nueva.',
           'If you already have it, you get PokéCoins by rarity: 12, 23, 45, 90 or 225. A duplicate shiny pays triple. You also see your IVs and the pull’s: Keep takes the new copy.'],
          ['Un 30 % de las tiradas trae una Trait. La carta muestra el nombre y la rareza; al pasar por encima ves qué hace. Si ya la tenías en esa especie, sale “Ya lo tienes” y no se guarda otra vez.',
           '30% of pulls bring a Trait. The card shows the name and rarity; hover to see what it does. If you already had it on that species, it shows “Already owned” and is not saved again.']
        ] },
      { h: ['Shiny del gacha', 'Gacha shinies'],
        p: [
          ['1 de cada 100 tiradas sale shiny. Los shiny no se repiten: si ya tienes ese, intenta darte otro del banner cuyo shiny te falte. Suerte shiny del entrenador no cambia el gacha, sólo los salvajes.',
           '1 in 100 pulls is shiny. Shinies do not repeat: if you already have that one, it tries another on the banner whose shiny you are missing. Trainer shiny luck does not change the gacha, only wild encounters.']
        ] }
    ],
    mech: [
      { h: ['Orbes e imán', 'Orbs and magnet'],
        p: [
          ['Al caer un salvaje suelta experiencia (y a veces cura, imán o bomba). El imán atrae orbes y objetos. La mejora Imán del entrenador agranda el alcance; Imán de tickets atrae mejor los tickets y los tokens de cambio o veto.',
           'When a wild Pokémon falls it drops XP (and sometimes heal, magnet or bomb). The magnet pulls orbs and items. The trainer Magnet upgrade grows the range; Ticket magnet pulls tickets and reroll/ban tokens better.']
        ] },
      { h: ['Tickets', 'Tickets'],
        p: [
          ['Los tickets salen jugando. Un salvaje, 1 de cada 750 (con tu suerte de tickets y la de la dificultad). Un jefe, ticket ×10 1 de cada 5. El legendario de una grieta suelta siempre 1 ticket, y el ×10 1 de cada 12. En Difícil, al vencer, un ×10 extra. Si aguantas más de un minuto, al acabar ganas 1 ticket extra.',
           'Tickets drop while you play. A wild Pokémon, 1 in 750 (with your ticket luck and the difficulty’s). A boss, a ×10 ticket 1 in 5. A rift legendary always drops 1 ticket, and the ×10 1 in 12. On Hard, winning gives an extra ×10. If you last more than a minute, you get 1 extra ticket at the end.'],
          ['Los jefes del mapa (1 de cada 6) y el legendario de una grieta (1 de cada 4) a veces sueltan un cambio o un veto extra para las cartas de nivel. La Sentencia no suelta estos tokens.',
           'Map bosses (1 in 6) and a rift legendary (1 in 4) sometimes drop an extra reroll or ban for level-up cards. Judgment does not drop these tokens.']
        ] },
      { h: ['Baúles', 'Chests'],
        p: [
          ['Por el mapa hay baúles: monedas, a veces cura o imán, y de vez en cuando un objeto. Cazatesoros hace que salgan más. El baú de candado hay que abrirlo quedándote al lado unos segundos mientras te pegan: da más monedas, tickets y experiencia para un nivel.',
           'Chests sit on the map: coins, sometimes heal or magnet, and now and then an item. Treasure hunter makes more of them spawn. A locked chest opens if you stay next to it for a few seconds while you get hit: more coins, tickets and enough XP for a level.']
        ] },
      { h: ['Grietas', 'Rifts'],
        p: [
          ['De vez en cuando se abre una grieta (no con un jefe vivo ni cerca de la Sentencia). Entra y el grupo va a una arena contra un legendario. Si ganas, suelta un ticket (el ×10, 1 de cada 12) y monedas, y tienes un 10 % de capturarlo (hasta 30 % con Cazador de grietas). Si ese jefe es shiny, la captura es segura. Puede traer Poder Legendario u otra Trait.',
           'Now and then a rift opens (not while a boss is up, and not near Judgment). Step in and the group goes to an arena against a legendary. If you win, it drops a ticket (the ×10, 1 in 12) and coins, and you have a 10% chance to catch it (up to 30% with Rift hunter). If that boss is shiny, the catch is guaranteed. It may bring Legendary Power or another Trait.'],
          ['Si perdéis o se acaba el tiempo, volvéis al mapa sin premio, con algo de vida. La partida sigue.',
           'If you lose or time runs out, you return to the map with no reward and some HP. The run goes on.']
        ] },
      { h: ['Eventos', 'Events'],
        p: [
          ['Cada 4–5 minutos (nunca con un jefe vivo ni en la grieta) pasa uno: horda de un tipo, hora dorada, un Pokémon perdido, el imán seco, presión (más experiencia y más daño recibido), clima fijo o un enjambre. El perdido te cura, da monedas y un ticket; 1 de cada 5 se une a tu colección.',
           'Every 4–5 minutes (never with a boss up or in a rift) one happens: a type horde, golden hour, a lost Pokémon, a dry magnet, pressure (more XP and more damage taken), locked weather or a swarm. The lost one heals you, gives coins and a ticket; 1 in 5 joins your collection.'],
          ['También salen 1 o 2 duendes por partida: un Meowth de monedas o, 1 de cada 8, un Gholdengo con un ticket ×10. Huyen y se van a los 15 s si no los cazas.',
           '1 or 2 treasure imps also show up per run: a Meowth loaded with coins or, 1 in 8, a Gholdengo with a ×10 ticket. They flee and leave after 15 s if you do not catch them.']
        ] },
      { h: ['Campeones', 'Champions'],
        p: [
          ['De vez en cuando un salvaje sale campeón: lleva un anillo y un icono. Puede traer escudo, explotar al caer, ir más rápido, curar a los suyos, reforzar su tipo o golpear ignorando tu reducción de daño. No se pueden capturar como ayudantes.',
           'Now and then a wild Pokémon spawns as a champion: it has a ring and an icon. It may have a shield, explode on death, move faster, heal allies, boost its type or hit through your damage reduction. They cannot be caught as helpers.']
        ] },
      { h: ['Salvajes', 'Wild Pokémon'],
        p: [
          ['Los salvajes ya no se amontonan tanto: van a por ti desde ángulos distintos y se apartan unos de otros.',
           'Wild Pokémon no longer pile up as much: they come at you from different angles and keep space from each other.']
        ] },
      { h: ['Mareas', 'Tides'],
        p: [
          ['Al empezar la partida y cada vez que cambia el mapa (cada 4 minutos) eliges entre dos mareas elementales: un enjambre de un tipo, o salvajes que resisten a un tipo. El elenco se arma cuando confirmas. El juego se pausa hasta que eliges. No es lo mismo que la horda de un tipo a mitad de partida.',
           'At the start of the run and every time the map changes (every 4 minutes) you pick between two elemental tides: a swarm of one type, or wild Pokémon that resist a type. The cast is built when you confirm. The run pauses until you choose. It is not the same as the mid-run type horde.'],
          ['No salen mareas de región, de defensa física o especial, de velocidad ni de formas básicas. La región de la run ya decide de qué generación son los salvajes.',
           'There are no region tides, physical or special defense tides, speed tides or first-form tides. The run’s region already decides which generation the wild Pokémon come from.'],
          ['Cada bioma cambia un poco el combate: más trampas en el bosque, más ataques a distancia en la cueva y zonas de fuego en el volcán.',
           'Each biome changes combat a bit: more traps in the forest, more ranged attacks in the cave and fire zones in the volcano.'],
          ['Al confirmar, unos 8 de cada 10 del elenco encajan en la marea. Curar, poner escudos, invocar y el corredor ya no son especies fijas: son papeles de cualquier salvaje de ese elenco. De vez en cuando otro salvaje nace con uno de esos papeles.',
           'When you confirm, about 8 of every 10 in the cast match the tide. Healing, shields, summoning and the runner are no longer fixed species: they are roles any wild Pokémon in that cast can have. Now and then another wild Pokémon is born with one of those roles.']
        ] },
      { h: ['Ayudantes en la run', 'Run helpers'],
        p: [
          ['Sólo en solitario: al derrotar un Pokémon salvaje o jefe (no legendarios de grieta, dorados ni ladrines) hay un 1 % de que quede aturdido. Lleva un contorno y una flecha (también fuera de pantalla). Acércate y pulsa C (o toca el aviso en móvil) para lanzar una Pokébola: 40 % de captura (hasta 50 % con Suerte de captura). Tras capturarlo ves su rareza y sus vínculos y decides si entra al equipo; puedes rechazarlo. Puedes llevar hasta 2; si ya tienes 2, eliges a quién sustituir o te quedas con los que ya llevas.',
           'Solo only: when you defeat a wild Pokémon or boss (not rift legendaries, golden enemies or treasure imps) there is a 1% chance it stays stunned. It has an outline and an arrow (also off-screen). Walk up and press C (or tap the prompt on mobile) to throw a Poké Ball: 40% catch rate (up to 50% with Catch luck). After catching it you see its rarity and bonds and choose whether it joins; you can refuse. You can have up to 2; if you already have 2, you pick who to replace or keep the ones you have.'],
          ['Los aturdidos salen en una lista abajo a la derecha con el tiempo que les queda (hasta 5; el resto se agrupa).',
           'Stunned Pokémon show in a list at the bottom right with time left (up to 5; the rest are grouped).'],
          ['El ayudante pelea a tu lado (sin vida propia) con ataques y potenciadores aleatorios de su especie. No trae mejoras: sale con rareza (común 70 % y 1 vínculo, inusual 22 % y 2, raro 7 % y 3, legendario 1 % y 4). Los vínculos te buffean mientras está en el equipo: daño o resistencia de un tipo, enseñarte un ataque suyo, huecos, área, proyectiles u orbes. Gana el triple de tu experiencia hasta alcanzar tu nivel; después, la misma por orbe. Al subir de nivel, a veces mejora un movimiento al azar. Puede soltar un Emblema para la colección (30 %). Si es nuevo se desbloquea al capturarlo, aunque lo dejes ir; si no, al acabar comparas IVs. En pausa (pestaña Ayudantes) ves stats, movimientos y vínculos.',
           'The helper fights beside you (no HP of its own) with random attacks and buffs from its species. It does not roll stat upgrades: it comes with a rarity (common 70% and 1 bond, uncommon 22% and 2, rare 7% and 3, legendary 1% and 4). Bonds buff you while it is on the team: type damage or resist, teaching you one of its attacks, slots, area, projectiles or orbs. It earns triple your XP until it matches your level; then the same per orb. On level-up it sometimes upgrades a random move. It can still drop an Emblem for the collection (30%). If new it unlocks on catch even if you let it go; otherwise at run end you compare IVs. In pause (Helpers tab) you see stats, moves and bonds.'],
          ['Sus ataques y potenciadores rinden al 50 % (100 de daño → 50; +10 % de defensa → +5 %). Si tú tienes el mismo potenciador activo, prevalece el tuyo. Entrenamiento de ayudantes (mejora de entrenador) suma +10 % por nivel, hasta 100 % con 5 niveles.',
           'Its attacks and buffs work at 50% efficiency (100 damage → 50; +10% defense → +5%). If you have the same buff active, yours takes priority. Helper Training (trainer upgrade) adds +10% per level, up to 100% at level 5.']
        ] },
      { h: ['La Sentencia', 'Judgment'],
        p: [
          ['Al minuto 30 en Endless Arceus te lleva a su arena. La run sigue después. Arceus quita un 40 % de vida al tocarte; cada pocos segundos salen legendarios. El tiempo en la arena cuenta en el ranking y en tu mejor marca.',
           'At minute 30 in Endless Arceus takes you to his arena. The run goes on after. Arceus takes 40% HP on contact; legendaries spawn every few seconds. Time in the arena counts toward the ranking and your best time.']
        ] },
      { h: ['Estados', 'Status'],
        p: [
          ['La quemadura y el veneno se acumulan (hasta 8) y hacen daño con el tiempo. La quemadura pega más fuerte; el veneno mezcla un poco de la vida máxima del enemigo con tu nivel (en jefes, cada tic está limitado al 0,25 % de su vida). Toxinas y Contagio del Pokémon los hacen más duros. El ralentizar baja la velocidad. Las trampas del mapa pueden envenenar, pegar o explotar.',
           'Burn and poison stack (up to 8) and deal damage over time. Burn hits harder; poison blends a bit of the foe\'s max HP with your level (on bosses, each tick is capped at 0.25% of their HP). The Pokémon’s Toxins and Contagion make them harsher. Slow cuts speed. Map traps can poison, stick or explode.'],
          ['Infestación es el estado de los ataques de bicho. Enlaza al golpeado con enemigos cercanos. Mientras dura, el daño que recibe uno lo reciben también los demás, venga de donde venga (al 60 % de serie; la mejora Eslabón sube ese porcentaje). La mejora Enjambre añade más enemigos al grupo. Unos mosquitos revolotean a su alrededor.',
           'Infestation is the status from bug moves. It links the foe that was hit with enemies nearby. While it lasts, damage one of them takes is also taken by the others, no matter the source (60% by default; the Link upgrade raises that share). The Swarm upgrade adds more foes to the group. Mosquitoes flutter around them.'],
          ['Cada tipo de ataque (salvo Normal) aplica un estado propio al golpear. El agua encharca, ataca más despacio y el eléctrico duele más sobre eso; el eléctrico paraliza; la planta absorbe vida; el hielo enfría y puede congelar; la lucha deja vulnerable; la tierra ancla y el Anclado hace que Tierra pegue más (hasta +30 %, el doble si el golpe es sísmico); el volador hace fallar disparos; el psíquico confunde el paso; la roca acumula grietas que estallan; el siniestro corta la cura recibida; el acero rompe escudos y el hada baja el daño enemigo. Fantasma atraviesa enemigos y hace más daño si el objetivo arde, está envenenado o pierde vida con el tiempo. Dragón pega más cuanto menos vida le quede al enemigo (hasta ×1,75), y su estado «Herida» (4 s) hace que cuente como si tuviera un 25 % menos de vida.',
           'Every attack type except Normal applies its own status on hit. Water soaks, attacks more slowly and Electric hurts more for it; Electric paralyzes; Grass leeches; Ice chills and can freeze; Fighting exposes; Ground anchors, and Rooted makes Ground hit harder (up to +30%, double if the hit is seismic); Flying makes shots miss; Psychic confuses their step; Rock builds cracks that burst; Dark cuts healing received; Steel breaks shields and Fairy lowers enemy damage. Ghost passes through foes and hits harder if the target is burning, poisoned or losing health over time. Dragon hits harder the less health the foe has left (up to ×1.75), and its “Wound” status (4 s) makes the foe count as if it had 25% less health.'],
          ['Multi-golpe es la etiqueta de los ataques que pegan varias veces. Misil Aguja suelta esa cantidad de agujas seguidas en la misma dirección. Doble Aguijón pega siempre el mismo número de veces, alternando izquierda y derecha. Multigolpe (mejora del Pokémon) e Instinto múltiple (mejora de entrenador) suben el mínimo y el máximo.',
           'Multi-hit is the tag for moves that strike several times. Pin Missile fires that many needles in a row, same direction. Twinneedle always hits the same number of times, alternating left and right. Multi-hit (Pokémon upgrade) and Multi instinct (trainer upgrade) raise the minimum and the maximum.']
        ] },
      { h: ['Clima', 'Weather'],
        p: [
          ['Desde el minuto 2, de vez en cuando cambia el clima unos 60 s. Sol: Fuego ×1,5 y Agua ×0,5. Lluvia: Agua ×1,5, Eléctrico ×1,2 y Fuego ×0,5. Arena: Roca, Tierra y Acero ×1,3; los demás pierden vida. Nieve: Hielo ×1,5; los demás pierden vida y van más lentos. Niebla: Fantasma, Hada y Psíquico ×1,3.',
           'From minute 2, weather sometimes shifts for about 60 s. Sun: Fire ×1.5 and Water ×0.5. Rain: Water ×1.5, Electric ×1.2 and Fire ×0.5. Sand: Rock, Ground and Steel ×1.3; others lose HP. Snow: Ice ×1.5; others lose HP and move slower. Fog: Ghost, Fairy and Psychic ×1.3.']
        ] },
      { h: ['Altares, manantiales y trampas', 'Altars, springs and traps'],
        p: [
          ['Un altar da un poder de 25 s (Furia ×2 de daño, Rayo +45 % velocidad, Imán que lo atrae todo, o Prisa −40 % recarga) y se apaga. El manantial cura mientras estás encima; se agota y se recarga solo. Las trampas saltan al pisarlas: veneno, pegajosa o explosiva.',
           'An altar grants a 25 s power (Fury ×2 damage, Bolt +45% speed, Magnet that pulls everything, or Haste −40% cooldown) and then shuts off. A spring heals while you stand on it; it dries up and refills on its own. Traps go off when stepped on: poison, sticky or explosive.']
        ] }
    ],
    items: [
      { h: ['Hasta cuatro por partida', 'Up to four per run'],
        p: [
          ['Los objetos salen en baúles (más a menudo en el de candado) y siempre los sueltan los jefes. Empiezas con un hueco; la mejora de entrenador «Bolsillos de objeto» añade hasta tres más. Con los huecos llenos, al coger otro eliges cuál sueltas. Tienen rareza (común, raro, épico y legendario); los legendarios sólo los sueltan los jefes. Duran lo que dura la run.',
           'Items come from chests (more often the locked one) and bosses always drop them. You start with one slot; the trainer upgrade "Item pockets" adds up to three more. With all slots full, when you pick up another you choose which one to drop. They have rarity (common, rare, epic and legendary); legendaries only drop from bosses. They last for the run.']
        ] },
      { h: ['Lista', 'List'], live: 'items' },
      { h: ['Amuleto shiny', 'Shiny Charm'],
        p: [
          ['En la Mochila, la pestaña Permanentes guarda objetos que no se gastan. Al completar la Pokédex de una región (todas las especies de esa generación en la Colección), recibes el Amuleto shiny de esa región.',
           'In the Bag, the Permanents tab holds items that are not consumed. When you complete a region’s Pokédex (every species of that generation in the Collection), you receive that region’s Shiny Charm.'],
          ['Con el amuleto, el shiny de esa región sale el doble: en su banner del gacha (1 % pasa a 2 %; Halloween no cambia) y en las partidas de ese mapa (la probabilidad base más la Suerte shiny, por dos). No afecta a Endless ni al legendario de la grieta.',
           'With the charm, shinies from that region are twice as likely: on its gacha banner (1% becomes 2%; Halloween is unchanged) and in runs on that map (the base chance plus Shiny luck, times two). It does not affect Endless or the rift legendary.']
        ] }
    ]
  }
};
