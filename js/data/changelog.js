/* ============ changelog.js — novedades del juego ============
 * Lo que ve la gente en el botón "Novedades" de la barra de arriba: cambios
 * de juego y fallos arreglados (nada de servidores ni bases de datos).
 * La fecha más nueva, arriba. En cada fecha, por apartados:
 *   new  lo nuevo · chg  cambios y ajustes · fix  fallos arreglados
 * Cada línea en español y en inglés.
 */
G.CHANGELOG = [
  { d: '2026-12-04', title: ["Evento de Navidad", "Christmas event"], new: [
    ["Llega la Navidad: el juego se viste de invierno. Mapa nevado con una aldea en el spawn, un pino gigante enfeitado, casitas con luces, muñecos de nieve, bastones de caramelo, nieve que cae, menú, barras y botones navideños, y villancicos de fondo.",
     "Christmas is here: the game dresses up for winter. A snowy map with a village at the spawn, a giant decorated pine, little lit houses, snowmen, candy canes, falling snow, Christmas menu, bars and buttons, and carols in the background."],
    ["Los enemigos sueltan regalos en las partidas (los élites y jefes, uno dorado). Al cogerlos te dan Bastones de caramelo, la moneda del evento, o un potenciador temporal: velocidad, ataque, defensa, regeneración o imán.",
     "Enemies drop gifts during runs (elites and bosses drop a golden one). Picking one up gives you Candy Canes, the event currency, or a temporary boost: speed, attack, defense, regeneration or magnet."],
    ["Nueva Tienda del Delibird: cambia Bastones de caramelo por tickets del gacha y por la skin de Navidad Pão de Mel, que se desbloquea para toda la línea Pichu, Pikachu y Raichu. Con la skin, los ataques eléctricos se tiñen de ámbar y azúcar.",
     "New Delibird Shop: trade Candy Canes for gacha tickets and for the Pão de Mel Christmas skin, unlocked for the whole Pichu, Pikachu and Raichu line. With the skin, electric attacks turn amber and sugar."],
    ["Nueva skin de Navidad en la Tienda del Delibird: Muñeco de nieve para Munchlax, con cartola y bufanda, para su Pokédex y las partidas.",
     "New Christmas skin in the Delibird Shop: Snowman for Munchlax, with a top hat and scarf, for its Pokédex and runs."],
    ["La skin Muñeco de nieve de la Tienda del Delibird ahora también llega a Snorlax: al evolucionar a Munchlax con la skin, Snorlax conserva la cartola y la bufanda.",
     "The Snowman skin from the Delibird Shop now reaches Snorlax too: when a Munchlax with the skin evolves, Snorlax keeps the top hat and scarf."],
    ["Nueva skin de Navidad en la Tienda del Delibird: Suéter navideño para Caterpie, con lana roja, verde y blanca, que se desbloquea para toda la línea Caterpie, Metapod y Butterfree.",
     "New Christmas skin in the Delibird Shop: Christmas Sweater for Caterpie, in red, green and white wool, unlocked for the whole Caterpie, Metapod and Butterfree line."],
    ["Nueva skin de Navidad legendaria en la Tienda del Delibird: Copo de nieve para Celebi, con cuerpo de cristal de hielo, alas de escarcha y un copo en la frente. Cuesta 1000 Bastones de caramelo.",
     "New legendary Christmas skin in the Delibird Shop: Snowflake for Celebi, with an ice-crystal body, frosty wings and a snowflake on its forehead. It costs 1000 Candy Canes."],
    ["Las skins de Navidad ahora tienen versión shiny propia, con colores y detalles distintos: Chocolate con glaseado de oro (Pichu, Pikachu, Raichu), Noche de Navidad (Caterpie, Metapod, Butterfree), Menta (Munchlax, Snorlax) y Escarcha dorada (Celebi).",
     "Christmas skins now have their own shiny version, with different colors and details: Gold-Glazed Chocolate (Pichu, Pikachu, Raichu), Christmas Night (Caterpie, Metapod, Butterfree), Mint Candy (Munchlax, Snorlax) and Golden Frost (Celebi)."],
    ["Nueva Run de Navidad (botón en el menú, siempre disponible durante el evento): partida Normal en solitario con el Pokémon que quieras. La Nevasca engorda con los minutos (más lentos, Hielo y Agua más fuertes). Enciende luces del árbol repartidas por el mapa y, con 5, llévaselas a Stantler, en el pueblo: sortea 3 regalos y eliges uno (objeto, ítem activo o 10 Bastones de caramelo). Se repite hasta el jefe, y cada victoria da 50 Bastones de caramelo, siempre.",
     "New Christmas Run (button in the menu, always available during the event): a solo Normal run with any Pokémon you like. The Blizzard thickens as the minutes pass (everyone slower, Ice and Water stronger). Light the tree lights scattered around the map and, with 5, take them to Stantler in the village: it draws 3 gifts and you pick one (an item, an active item or 10 Candy Canes). It repeats until the boss, and every win gives 50 Candy Canes, every time."],
    ["En la Run de Navidad, encender una luz del árbol lleva más tiempo (4 s) y, mientras lo haces, los enemigos van un 35 % más rápido y atacan un 35 % más rápido: ¡elige bien cuándo acercarte!",
     "In the Christmas Run, lighting a tree light now takes longer (4 s) and, while you do it, enemies move 35% faster and attack 35% faster: choose your moment wisely!"],
    ["El jefe de la Run de Navidad es Delibird Gigamax: empieza como un pajarillo ágil y a mitad de la pelea se transforma en una versión gigante con el saco lleno de regalos, que resiste Roca, Fuego, Eléctrico y Acero. Sus regalos pueden curarte… o explotar. Tres fases, el golpe G-Max «Presentón» y una arena navideña con intro propia.",
     "The Christmas Run boss is Gigantamax Delibird: it starts as an agile little bird and halfway through the fight turns into a giant version with a sack full of gifts, which resists Rock, Fire, Electric and Steel. Its gifts can heal you… or explode. Three phases, the G-Max move \"Gift Giga\" and a Christmas arena with its own intro."],
    ["Amigo secreto en cooperativo: el regalo que recoges va a un compañero al azar (sin decir quién) y tú te llevas unos Bastones de caramelo por darlo. Verás el regalo volar por el aire.",
     "Secret Santa in co-op: the gift you pick up goes to a random teammate (without saying who) and you get some Candy Canes for giving it. You will see the gift fly through the air."]
  ], chg: [
    ["El evento de Halloween ha terminado: la Tienda Mimikyu se cierra. Las calabazas guardadas y las skins de Halloween que ya tenías siguen siendo tuyas.",
     "The Halloween event is over: the Mimikyu Shop is closed. Your saved pumpkins and the Halloween skins you already own are still yours."]
  ]},
  { d: '2026-12-01', title: ['Captura más rápida', 'Faster catches'], new: [
    ['Nueva mejora de entrenador: «Captura veloz». Cada nivel acelera un 20 % la animación de la Pokébola (hasta 5, el doble de rápida), al capturar ayudantes y legendarios de grieta.',
     'New trainer upgrade: "Quick catch". Each level speeds the Poké Ball animation by 20% (up to 5, twice as fast), when catching helpers and rift legendaries.']
  ], chg: [
    ['Instinto múltiple ya no está entre las mejoras de entrenador: subía el mínimo y el máximo de los multi-golpe, igual que Multigolpe de cada Pokémon. Si lo habías comprado, las Pokémonedas vuelven enteras.',
     'Multi instinct is no longer a trainer upgrade: it raised the minimum and maximum of multi-hit moves, the same as each Pokémon\'s Multi-hit. If you had bought it, your PokéCoins come back in full.']
  ]},
  { d: '2026-12-01', title: ["Corrección de Traits", "Traits fix"], fix: [
    ["Los Pokémon con más de un hueco de Trait ya guardan todas las elecciones: antes, al recargar, sólo se conservaba la del primer hueco.",
     "Pokémon with more than one Trait slot now keep every pick: before, only the first slot's pick survived a reload."],
    ["Bomba Ácida ya no hunde los FPS: con muchos enemigos corroídos en pantalla, el humo de corrosión se dibuja más simple.",
     "Acid Spray no longer tanks the FPS: with many corroded enemies on screen, the corrosion smoke is drawn more simply."]
  ]},
  { d: '2026-11-30', title: ["Evento: Charmander contra Suicune", "Event: Charmander vs Suicune"], new: [
    ["Nuevo evento semanal «Charmander contra Suicune» (desde hoy hasta el domingo 6 de diciembre, sólo en solitario): partida Normal en Johto sólo con Charmander, donde únicamente salen Pokémon de tipo Agua, Tierra y Roca, que reciben un 40 % menos de daño de fuego. Tus ataques normales pegan un 40 % menos y las mejoras de Pokémon no cuentan. El jefe llega a los 10:00.",
     "New weekly event \"Charmander vs Suicune\" (from today until Sunday December 6, solo only): a Normal run in Johto with Charmander only, where only Water, Ground and Rock Pokémon spawn, and they take 40% less fire damage. Your normal attacks hit 40% weaker and Pokémon upgrades do not count. The boss arrives at 10:00."],
    ["Mapa nuevo del evento, la Tundra de la Aurora: nieve azul de noche, pinos nevados, menhires de hielo, hierba escarchada, lagos helados, nieve que cae y una aurora verde, cian y violeta en el cielo.",
     "New event map, the Aurora Tundra: blue night snow, snowy pines, ice menhirs, frosted grass, frozen lakes, falling snow and a green, cyan and violet aurora in the sky."],
    ["Suicune, Encarnación del Viento del Norte, es el jefe del evento: entra corriendo por una grieta en el hielo del Lago de la Aurora Helada y lucha en tres fases con Viento del Norte (ráfagas que dejan nieve que frena), Rayo Aurora (el haz se parte en dos al chocar con los pilares de hielo), Oleada Gélida (una onda que los pilares cortan), Hielo Fino (las placas del lago se hunden) y Purificación (círculos de agua pura que ralentizan tus recargas mientras estás dentro y lo curan un poco).",
     "Suicune, Incarnation of the North Wind, is the event boss: it races in along a crack in the ice of the Frozen Aurora Lake and fights in three phases with North Wind (gusts that leave slowing snow), Aurora Beam (the beam splits in two when it hits the ice pillars), Icy Surge (a wave the pillars cut through), Thin Ice (the lake's plates sink) and Purification (pools of pure water that slow your cooldowns while you stand in them and heal it a little)."],
    ["Si vences a Suicune ganas la skin shiny Aurora Boreal para Charmander, Charmeleon y Charizard (también en Mega Charizard X), y Charmander shiny para poder lucirla: cuerpo azul noche y una llama que corre en verde, cian y violeta. Con la skin, tus ataques de fuego salen con los colores de la aurora.",
     "Beat Suicune to win the Aurora Borealis shiny skin for Charmander, Charmeleon and Charizard (Mega Charizard X too), plus shiny Charmander so you can show it off: a night-blue body and a flame that flows in green, cyan and violet. With the skin, your fire attacks take on the aurora's colors."]
  ], chg: [
    ["Nuevo aspecto shiny para Abra, Kadabra y Alakazam: pelaje plateado, marcas rojas y estrella y cucharas doradas.",
     "New shiny look for Abra, Kadabra and Alakazam: silver fur, red markings and a golden star and spoons."],
  ], fix: [
    ["Onda Ígnea evolucionada ya no hunde los FPS: recastearla quieto prolonga el espejismo existente en vez de apilar otra, y los destellos de avivar quemaduras quedan limitados.",
     "Evolved Heat Wave no longer tanks the FPS: recasting it while standing still extends the existing haze instead of stacking another, and the stoke flashes are now capped."]
  ]},
  { d: '2026-11-27', title: ["Psíquico: Mente Quebrada", "Psychic: Broken Mind"], new: [
    ["Los ataques psíquicos ahora trabajan juntos con la Confusión: cada golpe psíquico confunde (hasta 6 acumulaciones) y el daño psíquico sube un 4 % por acumulación (el doble en los golpes mentales pesados). Los golpes «Cosecha» gastan la Confusión para pegar un 12 % más por acumulación, y al llegar a 6 el enemigo entra en Desvarío: se mueve al azar y suelta una descarga mental.",
     "Psychic attacks now work together through Confusion: every psychic hit confuses (up to 6 stacks) and psychic damage rises 4% per stack (double for heavy mental hits). \"Harvest\" hits spend Confusion to hit 12% harder per stack, and at 6 the enemy goes into Delirium: it moves at random and releases a mental blast."],
    ["Cinco ataques de Psíquico nuevos: Psicochoque (una descarga que salta de enemigo en enemigo pasando la Confusión), Premonición (marca al enemigo más confuso y el golpe cae donde estará), Teletransporte (salto con un eco que atrae y confunde), Espacio Raro (una zona donde la Confusión no se acaba) y Poder Reserva (orbes que crecen con tus potenciadores).",
     "Five new Psychic attacks: Psyshock (a blast that jumps from enemy to enemy, passing on Confusion), Future Sight (marks the most confused enemy and the hit lands where it will be), Teleport (a jump leaving an echo that pulls in and confuses), Trick Room (a zone where Confusion never runs out) and Stored Power (orbs that grow with your buffs)."],
    ["Nueva mejora «Mente abierta» (hasta 2 veces) para los ataques psíquicos: la Confusión y el Desvarío duran 1 s más y el Desvarío pega un 30 % más.",
     "New \"Open mind\" upgrade (up to 2 times) for psychic attacks: Confusion and Delirium last 1 s longer and Delirium hits 30% harder."]
  ], chg: [
    ["Confusión, Psicorrayo, Psíquico, Psicocorte, Paranormal y Bola Neblina se reformulan para encajar con la Confusión: la onda zigzaguea y atraviesa, el rayo apunta al más confuso, el estallido y las cuchillas gastan la Confusión, el pulso la reparte y la bola deja una niebla. Cambian también sus números de daño, recarga y cantidad.",
     "Confusion, Psybeam, Psychic, Psycho Cut, Extrasensory and Mist Ball are reworked to fit Confusion: the wave zigzags and pierces, the beam aims at the most confused enemy, the burst and the blades spend Confusion, the pulse spreads it and the ball leaves a mist. Their damage, cooldown and count numbers change too."],
    ["Los buffs Paz Mental y Masa Cósmica ahora potencian la Confusión: cada acumulación hace que confunda más a menudo, dure más y pegue más fuerte. Todos los ataques psíquicos tienen una evolución nueva en el nivel 5.",
     "The Calm Mind and Cosmic Power buffs now boost Confusion: each stack makes it land more often, last longer and hit harder. Every psychic attack has a new level 5 evolution."],
    ["El logro «Maestro de movimientos» pide ahora evolucionar 144 movimientos distintos.",
     "The \"Move Master\" achievement now requires evolving 144 different moves."]
  ]},
  { d: '2026-11-27', title: ["Evento Pacto", "Pact event"], new: [
    ["Nuevo evento «Pacto» (sólo en solitario): te ofrecen un objeto épico o legendario a cambio de una maldición de 75 s: recibes un 50 % más de daño, salen un 80 % más de salvajes o dos élites te persiguen. Si aceptas y resistes, el objeto cae a tus pies; si rechazas (o pulsas Esc), no pasa nada.",
     "New \"Pact\" event (solo only): you are offered an epic or legendary item in exchange for a 75 s curse: you take 50% more damage, 80% more wild Pokémon spawn, or two elites hunt you. If you accept and hold out, the item drops at your feet; if you decline (or press Esc), nothing happens."]
  ]},
  { d: '2026-11-27', title: ["Evento Desgaste", "Wear event"], new: [
    ["Nuevo evento «Desgaste»: uno de tus objetos equipados se rompe y no cuenta hasta que derrotes a un élite (o pasen 2 minutos). El siguiente élite llega antes. Si ya no cabe en tu mochila al volver, cae al suelo.",
     "New \"Wear\" event: one of your equipped items breaks and stops working until you defeat an elite (or 2 minutes pass). The next elite arrives sooner. If it no longer fits in your bag when it returns, it drops on the ground."]
  ]},
  { d: '2026-11-27', title: ["Eventos que atacan tu build", "Events that attack your build"], new: [
    ["Dos eventos nuevos a mitad de partida, de 40 s: «Silencio» bloquea tu ataque más usado (el resto recarga un 15 % más rápido; hace falta llevar 2 ataques o más) y «Maldición» hace que tu tipo principal pegue un 30 % menos. Cada jugador sufre lo que depende de su propia build, también en cooperativo.",
     "Two new mid-run events, 40 s each: \"Silence\" blocks your most-used attack (the rest recharge 15% faster; you need 2 or more attacks) and \"Curse\" makes your main type hit 30% weaker. Each player suffers what depends on their own build, in co-op too."]
  ]},
  { d: '2026-11-27', title: ["Cuatro afijos más de élite", "Four more elite affixes"], new: [
    ["Cuatro afijos nuevos de élite: Invocador (cada 6 s llama a 3 secuaces, hasta 6 vivos), Trampero (deja charcos pegajosos cerca de ti que te frenan a la mitad; se acaban cuando cae el élite), Sifón (pasados 12 s vivo, te roba experiencia y monedas cada 3 s, y lo suelta al caer) y Furioso (+7 % de velocidad y de daño por cada 10 % de vida que pierde).",
     "Four new elite affixes: Summoner (every 6 s it calls 3 minions, up to 6 alive), Trapper (leaves sticky puddles near you that halve your speed; they vanish when the elite falls), Siphon (after 12 s alive, it steals your experience and coins every 3 s, and drops them when it falls) and Furious (+7% speed and damage for every 10% of health it loses)."]
  ]},
  { d: '2026-11-27', title: ["Élites con afijos", "Elites with affixes"], new: [
    ["Los élites ahora son un encuentro propio: el primero sale a los 3 min y después uno cada 80-100 s (dos a la vez desde el min 12). Llegan con aviso en pantalla, flecha en el borde, una barra de vida grande y botín garantizado: monedas, un ticket y a veces un objeto. Tienen 5 veces más vida, y desde el min 10 llevan dos afijos.",
     "Elites are now an encounter of their own: the first one shows up at 3 min and then one every 80-100 s (two at a time from min 12). They come with an on-screen warning, an edge arrow, a big health bar and guaranteed loot: coins, a ticket and sometimes an item. They have 5 times the health, and from min 10 they carry two affixes."],
    ["Afijos de élite: Espejo (resiste el tipo que más has usado en los últimos 15 s), Escudo de Rayos (un escudo que sólo rompen los críticos y los ataques de área), Reflejo (devuelve parte del daño de los proyectiles) y Salto (se teletransporta junto a ti tras 0,8 s de aviso). Reflejo y Escudo de Rayos nunca salen juntos.",
     "Elite affixes: Mirror (resists the type you used most in the last 15 s), Ray Shield (a shield that only crits and area attacks can break), Reflect (sends back part of projectile damage) and Blink (teleports next to you after a 0.8 s warning). Reflect and Ray Shield never come together."],
  ], chg: [
    ["Antes, el «élite» era cualquier Pokémon que salía con el mapa casi lleno (más vida y daño, sin nada especial). Ese refuerzo sigue, pero ya no cuenta como élite para los objetos.",
     "Before, an \"elite\" was any Pokémon that spawned while the map was almost full (more health and damage, nothing special). That boost stays, but it no longer counts as an elite for items."]
  ]},
  { d: '2026-11-27', title: ['Poképuntos', 'Pokepoints'], new: [
    ["Nueva mejora de entrenador: «Poképuntos». Da a cada Pokémon un saldo propio y fijo (+2000 por nivel, hasta 12000) para comprar sus mejoras. Se gasta antes que las Pokémonedas: puedes usar 2000 en Charmander y otros 2000 en Bulbasaur. Al quitar un nivel, lo pagado con Poképuntos vuelve entero a ese Pokémon y lo pagado con Pokémonedas se reembolsa al 50 %.",
     "New trainer upgrade: \"Pokepoints\". It gives each Pokémon its own fixed balance (+2000 per level, up to 12000) to buy its upgrades. It is spent before PokéCoins: you can use 2000 on Charmander and another 2000 on Bulbasaur. When you remove a level, what you paid with Pokepoints returns in full to that Pokémon and what you paid with PokéCoins is refunded at 50%."],
  ]},
  { d: '2026-11-26', title: ['Hasta 4 objetos y 39 objetos nuevos', 'Up to 4 items and 39 new items'], new: [
    ["Ahora puedes llevar hasta 4 objetos a la vez. La mejora de entrenador «Bolsillos de objeto» (Mejoras > Entrenador) añade un hueco por nivel, hasta 4. Con los huecos llenos, al coger otro eliges cuál sueltas, y la pausa muestra tus objetos.",
     "You can now carry up to 4 items at once. The trainer upgrade \"Item pockets\" (Upgrades > Trainer) adds one slot per level, up to 4. With all slots full, picking up another lets you choose which one to drop, and the pause screen shows your items."],
    ["Hay 39 objetos nuevos para montar builds: 18 de tipo (+18 % de daño con los ataques de ese tipo), ofensivos (Lente Alcance, Garra Afilada, Cinturón Experto, Banda Músculo, Gafas Sabias, Orbe Llama...), defensivos (Baya Aranja, Baya Ziuela, Lodo Negro, Arcilla Luz, Globo Helio...) y de utilidad (Incienso Puro, Campana Huida, Trozo Estrella). Los de tipo salen más a menudo si te sirven.",
     "There are 39 new items to build around: 18 type items (+18% damage with attacks of that type), offensive ones (Scope Lens, Razor Claw, Expert Belt, Muscle Band, Wise Glasses, Flame Orb...), defensive ones (Oran Berry, Lum Berry, Black Sludge, Light Clay, Air Balloon...) and utility ones (Pure Incense, Escape Bell, Star Piece). Type items show up more often when they suit you."],
    ["Los objetos tienen rareza: común, raro, épico y legendario. Los cuatro legendarios (Campana Cristal, Pluma Resistente, Orbe Dorado y Cadena Relámpago) sólo los sueltan los jefes.",
     "Items now have rarity: common, rare, epic and legendary. The four legendaries (Crystal Bell, Sturdy Feather, Golden Orb and Chain Lightning) only drop from bosses."],
  ], chg: [
    ["Ajuste de los objetos originales: la Cinta Elección da +30 % de daño (antes +40 %), la Vidasfera +35 % (antes +30 %), el Pañuelo Elección +25 % de velocidad (antes +35 %), el Huevo Suerte +25 % de experiencia (antes +30 %), Restos cura un 1,2 % por segundo (antes 1,5 %), el Metrónomo llega a +20 % (antes +15 %) y la Roca del Rey aturde un 15 % de los golpes (antes 12 %). Además, los objetos juntos no pasan de x1,6 de daño.",
     "Original items rebalanced: Choice Band gives +30% damage (was +40%), Life Orb +35% (was +30%), Choice Scarf +25% speed (was +35%), Lucky Egg +25% experience (was +30%), Leftovers heals 1.2% per second (was 1.5%), Metronome goes up to +20% (was +15%) and King's Rock stuns 15% of hits (was 12%). Also, items together cap at x1.6 damage."],
  ]},
  { d: '2026-11-26', title: ['Arceus más difícil', 'Harder Arceus'], chg: [
    ["Arceus es mucho más difícil. Tiene diez ataques con las Placas de los tipos: Velocidad Extrema (embiste por una línea que avisa), esferas en dos velocidades, Hiperrayo, hileras de pilares de luz, ruedas de zonas con un hueco, Desgarro Espacial (dos X de rayos), lluvia de placas, barrido de rayos, espiral de proyectiles y el Rugido del Tiempo, que lo deja agotado un instante.",
     "Arceus is much harder. It has ten attacks with the type Plates: Extreme Speed (it charges along a warned line), spheres at two speeds, Hyper Beam, rows of light pillars, rings of zones with a gap, Spacial Rend (two X-shaped beam crosses), a rain of plates, a beam sweep, a projectile spiral and the Roar of Time, which leaves it exhausted for a moment."],
    ["Arceus se enfurece al perder 1/3 y 2/3 de su vida: en cada furia sus ataques cubren más área, salen más rápido (también los que avisan en el suelo) y sus proyectiles vuelan más deprisa.",
     "Arceus gets furious after losing 1/3 and 2/3 of its health: with each fury its attacks cover a larger area, come out faster (including the ones that warn on the ground) and its projectiles fly faster."],
  ]},
  { d: '2026-11-26', title: ['Nueva entrada de Arceus', 'New Arceus entrance'], new: [
    ["La entrada de Arceus es nueva: «el Primer Trazo». La arena no existe al empezar: una plataforma pequeña flota en el vacío, las estrellas parpadean una vez y se apagan, y un punto dorado crece hasta ser un óvalo de luz que late. Una línea dorada sube hasta el borde y cierra el contorno; aparecen círculos y marcas de un mapa celeste, constelaciones sin terminar, y el color entra en franjas y en mosaicos de agua, hierba, piedra y cielo. El óvalo se abre en cuatro segmentos y Arceus surge en silueta, gana color, inclina la cabeza y todas las líneas del suelo se alinean bajo sus pies. Al bajar y tocar el suelo, un único golpe grave completa la plataforma, la cámara se abre para mostrar el círculo entero y las constelaciones forman un gran símbolo antes de deshacerse en estrellas.",
     "Arceus has its own entrance: \"the First Stroke\". The arena doesn't exist at the start: a small platform floats in the void, the stars blink once and go out, and a golden point grows into a pulsing oval of light. A golden line climbs to the edge and closes the outline; circles and marks of a celestial map appear, unfinished constellations, and color enters in bands and in mosaics of water, grass, stone and sky. The oval opens into four segments and Arceus emerges as a silhouette, gains color, tilts its head and every line on the floor aligns under its feet. When it descends and touches the ground, a single deep impact completes the platform, the camera pulls back to show the whole circle and the constellations form a great symbol before dissolving into stars."],
    ["La arena de Arceus es nueva: el Círculo del Origen, una plataforma redonda y lisa que flota en un vacío estrellado, con círculos concéntricos, doce rayos y una estrella dorada, 18 gemas con los colores de los tipos y mosaicos calmados de agua, hierba, piedra, cielo y amatista. Ya no hay ruinas ni rocas: solo el suelo recién creado.",
     "Arceus has a new arena: the Circle of Origin, a round, smooth platform floating in a starry void, with concentric circles, twelve rays and a golden star, 18 gems in the type colors and calm mosaics of water, grass, stone, sky and amethyst. There are no ruins or rocks anymore: just the freshly created floor."],
  ]},
  { d: '2026-11-26', title: ['Efectos de Pokémon perfecto', 'Perfect Pokémon effects'], new: [
    ["Los Pokémon con IV 100 % ya tienen un efecto visual: un pilar de luz, gratis. Hay una página nueva, Personalización, en el menú, para elegirlo, y en la Tienda Kecleon se venden dos efectos más (Holo y Rastro cromático) por 30.000 Pokémonedas cada uno.",
     "Pokémon with 100% IVs now have a visual effect: a pillar of light, free. There is a new page, Customization, in the menu to pick it, and the Kecleon Shop sells two more effects (Holo and Chromatic trail) for 30,000 Pokémoney each."],
  ]},
  { d: '2026-11-26', title: ['Nueva entrada de Giratina', 'New Giratina entrance'], new: [
    ["La entrada de Giratina es nueva: «el Revés del Mundo». La arena no se rompe: se da la vuelta. Tu sombra se alarga contra la luz y se mueve antes que tú; las nubes se frenan hasta quedar quietas. Una onda oscura recorre el suelo y lo convierte en un espejo negro que refleja el cielo y las ruinas fuera de su sitio. Las líneas del suelo se abren en capas y una copia invertida de la arena sube sobre la real, con las ruinas pasando de una capa a otra. En la copia crece una silueta de seis formas alargadas y dos puntos rojos; una costura se abre y Giratina cruza la frontera de arriba abajo, trozo a trozo, soltando fragmentos del reflejo. Flota inmóvil, una pulsación morada y las marcas rojas se encienden de la cabeza a las puntas, los ojos estallan en rojo y las ruinas giran. Inclina la cabeza hacia ti (su sombra, un instante antes), abre las alas y una onda oscura borra el espejo de golpe; baja casi hasta el suelo y tu sombra, tras moverse sola un momento, vuelve a su sitio. Con sonido propio: ruidos apagados y al revés, y un impacto grave con eco al cruzar.",
     "Giratina has its own entrance: \"the Reverse of the World\". The arena isn't broken: it is turned inside out. Your shadow stretches against the light and moves before you do; the clouds slow down until they stop. A dark ripple runs over the floor and turns it into a black mirror that reflects the sky and the ruins out of place. The floor lines open in layers and an inverted copy of the arena rises above the real one, the ruins drifting from one layer to the other. In the copy a silhouette grows, six elongated shapes and two red points; a seam opens and Giratina crosses the border from top to bottom, piece by piece, shedding fragments of the reflection. It hovers still, a purple pulse and the red marks light up from head to tips, the eyes burst red and the ruins turn. It tilts its head toward you (its shadow, a moment earlier), spreads its wings and a dark wave wipes the mirror away at once; it sinks almost to the ground and your shadow, after moving on its own for a moment, snaps back into place. With its own sound: muffled, reversed noises and a deep impact with an echo as it crosses."],
    ["La arena de Giratina es nueva: el Círculo del Revés, una plataforma redonda de obsidiana pulida, casi un espejo, con un círculo central y seis líneas grabadas que llegan hasta un santuario hexagonal en ruinas: cuatro columnas rotas en pie sirven de cobertura, las otras dos flotan sobre sus pedestales y las vigas que cerraban el techo planean alineadas sobre ellas. Alrededor, ocho bloques del mismo templo (escalera, tambores de columna, arco, pórtico) derivan en una órbita regular, los del sur de pie y los del norte boca abajo, bajo un cielo morado cortado por franjas de nubes que corren en sentidos opuestos y una silueta de ruinas que se refleja en el horizonte.",
     "Giratina has a new arena: the Circle of the Reverse, a round platform of polished obsidian, almost a mirror, with a central circle and six engraved lines that reach a ruined hexagonal shrine: four broken columns standing serve as cover, the other two float above their pedestals and the beams that once closed the roof hover aligned above them. Around it, eight blocks of the same temple (stairs, column drums, arch, portico) drift in a regular orbit, the southern ones upright and the northern ones upside down, under a purple sky cut by cloud bands that run in opposite directions and a ruin skyline mirrored on the horizon."]
  ]},
  { d: '2026-11-26', title: ['Nueva entrada de Regigigas', 'New Regigigas entrance'], new: [
    ["La entrada de Regigigas es nueva: «el Despertar de las Tres Anclas». Tres golpes lentos —piedra, hielo, acero— encienden uno a uno los tres anillos del suelo y luego todo calla. Tres arcos gigantes empiezan a girar alrededor de la arena; de cada uno se sueltan piezas (bloques de roca, cristales, placas de acero) que vuelan hasta un símbolo del suelo y se encajan en un glifo. Los tres glifos laten cada uno a su ritmo, hasta que un cuarto golpe bajo la arena los pone de acuerdo: los anillos giran en sentidos opuestos, los arcos se inclinan y lanzan tres haces de los que nacen tres cuerdas de luz (ocre, azul y plateada) que se enroscan en el centro y se hunden en el suelo. Oscuridad: los glifos se deshacen en cuadraditos que el centro atrae como limaduras y el cuerpo de Regigigas se arma por partes —pies, piernas, torso, cabeza—. La roca, el hielo y el acero se incorporan a su cuerpo y los tres dibujos luminosos de los Regis se encienden uno tras otro. Cuerdas de luz atan sus brazos a los fragmentos de tierra del horizonte: tira, los fragmentos ceden, los anillos se detienen alineados, levanta la cabeza y sus ojos se encienden —ámbar, azul, blanco—. Suelta las cuerdas, que dejan una marca en el suelo; da un paso, una onda de luz recorre anillos y arcos, y empieza la lucha.",
     "Regigigas has its own entrance: \"the Awakening of the Three Anchors\". Three slow strikes —stone, ice, steel— light the three floor rings one by one, then everything goes silent. Three giant arcs start turning around the arena; pieces come loose from each one (rock blocks, crystals, steel plates) and fly to a symbol on the floor to lock into a glyph. The three glyphs beat each at its own pace until a fourth strike under the arena brings them into agreement: the rings turn in opposite directions, the arcs tilt and cast three beams from which three ropes of light (ochre, blue and silver) are born, coiling around the center and sinking into the floor. Darkness: the glyphs break into little squares that the center pulls in like iron filings and Regigigas' body is assembled in parts —feet, legs, torso, head—. Rock, ice and steel merge into its body and the three luminous patterns of the Regis light up one after another. Ropes of light tie its arms to the land fragments on the horizon: it pulls, the fragments give way, the rings stop perfectly aligned, it lifts its head and its eyes ignite —amber, blue, white—. It lets go of the ropes, which leave a mark on the floor; it takes a step, a wave of light runs through rings and arcs, and the fight begins."],
    ["La arena de Regigigas es nueva: el Salón de las Tres Anclas, un observatorio circular suspendido en un vacío nocturno. Un disco central liso y oscuro está rodeado por tres anillos —placas ocres de roca, una franja azul de hielo y segmentos grises de acero con puntos de luz—, tres símbolos apagados en el suelo, tres arcos monumentales flotando alrededor y, al fondo, fragmentos de tierra sujetos por hilos finísimos. Tres pilares sirven de cobertura.",
     "Regigigas has a new arena: the Hall of the Three Anchors, a circular observatory hanging in a night void. A smooth dark central disc is surrounded by three rings —ochre rock plates, a blue band of ice and gray steel segments with points of light—, three dormant symbols on the floor, three monumental arcs floating around it and, far away, land fragments held by hair-thin threads. Three pillars serve as cover."]
  ]},
  { d: '2026-11-26', title: ['Nueva entrada de Palkia', 'New Palkia entrance'], new: [
    ["La entrada de Palkia es nueva: «el Horizonte Doblado». La arena flota en un vacío violeta con cuatro ventanas sin marco —océano, montaña, cielo estrellado y llanura— y la distancia empieza a fallar: el océano se aleja y la montaña llena su ventana. Hilos de luz azul unen las ventanas con el círculo central y ellas giran alrededor de la arena. Una silueta aparece lejos, en la montaña; da un paso y la imagen se comprime a su alrededor, y reaparece en otra ventana, más grande. La ventana se cierra sobre ella y Palkia surge flotando sobre el círculo. El espacio se curva a su alrededor, sus perlas se encienden en azul y rosa y las ventanas se pliegan como un mapa hasta quedar a su alrededor. Abre los brazos, las ventanas giran una última vez y se encajan en un único horizonte; un pulso azul recorre el suelo de fuera hacia dentro, inclina la cabeza y el vacío calla. Al tocar el suelo, el horizonte se divide otra vez en cuatro paisajes y empieza el combate.",
     "Palkia has its own entrance: \"the Folded Horizon\". The arena floats in a violet void with four frameless windows —ocean, mountain, starry sky and plain— and distance starts to fail: the ocean slides away and the mountain fills its window. Thin blue lines of light link the windows to the central circle and they swing around the arena. A silhouette appears far away in the mountain; it takes a step and the image squeezes around it, then it shows up in another window, larger. The window closes around it and Palkia emerges hovering above the circle. Space bends around it, its pearls light up in blue and pink and the windows fold like a map until they surround it. It spreads its arms, the windows spin one last time and lock into a single horizon; a blue pulse crosses the floor from the outside in, it tilts its head and the void falls silent. As it touches the ground, the horizon splits into four landscapes again and the battle begins."],
    ["La arena de Palkia es nueva: la Plaza de las Distancias Rotas, una plataforma circular de piedra blanca hecha de placas triangulares que apuntan al centro, con un círculo liso en el medio y una franja azul clara en el borde, suspendida en un vacío violeta con cuatro ventanas flotantes que muestran paisajes.",
     "Palkia has a new arena: the Plaza of Broken Distances, a circular white-stone platform made of triangular plates that point to the center, with a smooth circle in the middle and a pale blue band along the edge, hanging in a violet void with four floating windows that show landscapes."]
  ]},
  { d: '2026-11-26', title: ['Nueva entrada de Dialga', 'New Dialga entrance'], new: [
    ["La entrada de Dialga es nueva: «el Segundo Inmóvil». El sonido de una gota llega tarde y una hoja se detiene en el aire y retrocede. De pronto toda el agua se para: la cascada queda suspendida en franjas, las gotas flotan y reina el silencio. Una luz azul recorre los tres hilos de agua: uno sigue quieto, otro sube por la pared y el tercero corre un instante y se congela. Tres imágenes azuladas de Dialga aparecen en instantes distintos, se superponen y son atraídas a un círculo de luz que se enciende sobre el disco hasta formar un solo Dialga. El cristal del pecho pulsa con un brillo que recorre sus placas, levanta la cabeza y su llamada lanza una onda azul hasta el río: el tiempo vuelve (la cascada sube un instante y se desploma, la hoja termina de caer). Da un paso y quedan gotas inmóviles a su alrededor al empezar el combate.",
     "Dialga has its own entrance: \"the Second Stilled\". The sound of a drop arrives late and a leaf stops in mid-air and drifts back. Suddenly all the water halts: the waterfall hangs in vertical bands, droplets float and silence falls. A blue light runs over the three streams: one stays still, one climbs the wall, and the third runs for a moment and freezes. Three bluish images of Dialga appear at different instants, overlap and are pulled into a circle of light on the disc until they form a single Dialga. The chest crystal pulses with a glow that travels along its plates, it raises its head and its call sends a blue wave to the river: time resumes (the waterfall rises for a moment and crashes down, the leaf finishes falling). It takes a step, and still droplets hang around it as the battle begins."],
    ["La arena de Dialga es nueva: el Cañón del Segundo Quieto, un disco de piedra lisa marcado por círculos de erosión, rodeado por un río y con una gran cascada que se divide en tres hilos al fondo, entre paredes altas y musgo con solo una franja de cielo.",
     "Dialga has a new arena: the Canyon of the Stilled Second, a smooth stone disc marked by erosion circles, ringed by a river with a great waterfall that splits into three streams at the back, between tall mossy walls with only a strip of sky."]
  ]},
  { d: '2026-11-25', title: ['Nueva entrada de Yveltal', 'New Yveltal entrance'], new: [
    ["La entrada de Yveltal es nueva: «el Eclipse Carmesí». El agua oscura del lago refleja un cielo vino y negro con el sol casi tapado; una franja de sombra cruza el reflejo —no el cielo— y una forma enorme, de alas anchas y cola de plumas, pasa por encima del sol negro. El viento se apaga, luego las hojas secas, el eco y el agua: silencio. Puntos de luz se deslizan hacia la silueta de Yveltal bajo el agua y dejan rastros oscuros. La silueta abre las alas (ondas en líneas rectas) y Yveltal se desprende del espejo: primero las alas, aplastadas sobre la superficie, y luego el cuerpo, mientras su reflejo se queda atrás con las alas cerradas. Sube, las plumas se encienden en rojo de las puntas al centro, las luces restantes son absorbidas y el cielo se oscurece. Un aleteo empuja la niebla hacia el borde, su sombra cubre el lago y aparece un sigilo rojo y negro; el sonido vuelve de golpe con un grito grave de eco largo. Baja hasta flotar frente a ti, con anillos de ondas oscuras, entra la música y abre las alas.",
     "Yveltal has its own entrance: \"the Crimson Eclipse\". The dark lake mirrors a wine-and-black sky with the sun almost covered; a band of shadow crosses the reflection (not the sky) and a huge shape with broad wings and a feathered tail passes over the black sun. The wind dies, then the dry leaves, the echo and the water: silence. Points of light slide toward Yveltal's silhouette under the water, leaving dark trails. The silhouette opens its wings (ripples in straight lines) and Yveltal peels away from the mirror: wings first, flattened on the surface, then the body, while its reflection lags behind with closed wings. It rises, its feathers light up red from the tips to the center, the remaining lights are absorbed and the sky darkens. A wingbeat pushes the mist to the edge, its shadow covers the lake and a red and black sigil appears; sound returns all at once in a deep cry with a long echo. It descends to hover in front of you with rings of dark ripples, the music starts and it spreads its wings."],
    ["La arena de Yveltal es nueva: la Cuenca del Eclipse, un círculo de agua oscura y poco profunda en lo alto de una meseta, lisa como un espejo, con borde de arena pálida, rocas bajas, árboles secos a lo lejos y un sol eclipsado sobre un cielo vino, morado y negro.",
     "Yveltal has a new arena: the Eclipse Basin, a circle of dark, shallow water on a high plateau, smooth as a mirror, with a pale sand rim, low rocks, dry trees in the distance and an eclipsed sun over a wine, purple and black sky."]
  ]},
  { d: '2026-11-25', title: ['Nueva entrada de Xerneas', 'New Xerneas entrance'], new: [
    ['La entrada de Xerneas es nueva: «el Ciclo de la Vida». Una hoja seca cae en el centro de un claro oscuro y frío, y un campanazo lejano suena una sola vez. Una línea de luz recorre el círculo y deja vida a su paso: el hielo se derrite y brotan hojas, se abren flores, la hierba se vuelve dorada y hojas rojas se sueltan de los árboles. Una silueta cruza el arco natural del norte y en cada paso se enciende una marca de luz. En el centro, sus cuernos se encienden con siete colores y la luz une los cuatro cuartos del claro. Xerneas alza la cabeza y una onda de vida recorre el suelo hasta la orilla y sube por los árboles en destellos. Después te mira, la música entra y la lucha empieza.',
     "Xerneas has its own entrance: \"the Cycle of Life\". A dry leaf falls in the middle of a dark, cold clearing and a distant bell rings once. A line of light sweeps around the circle and leaves life in its wake: ice melts and sprouts grow, flowers open, the grass turns golden and red leaves loosen from the trees. A silhouette crosses the natural arch to the north and every step lights a mark of light. At the center its antlers light up in seven colors and the light joins the four quarters of the clearing. Xerneas raises its head and a wave of life runs along the ground to the edge and climbs the trees in sparkles. Then it looks at you, the music starts and the fight begins."],
    ['La arena de Xerneas es nueva: el Anfiteatro de las Estaciones, un claro circular rodeado de árboles altos y dividido en cuatro cuartos: invierno con escarcha, primavera con flores, verano con hierba dorada y otoño con hojas. Hay un arco natural de dos troncos al norte y cuatro tocones viejos que sirven de cobertura.',
     "Xerneas has a new arena: the Amphitheater of the Seasons, a circular clearing surrounded by tall trees and split into four quarters: winter with frost, spring with flowers, summer with golden grass and autumn with leaves. There is a natural two-trunk arch to the north and four old stumps for cover."]
  ]},
  { d: '2026-11-25', title: ['Menos lag con Planta', 'Less lag with Grass'], fix: [
    ['Energibola: se corrige la caída de FPS cuando había muchas esferas en pantalla. Ahora se dibujan mucho más rápido y, con gráficos bajos, de forma más simple.',
     'Energy Ball: fixed the FPS drop when many orbs were on screen. They now draw much faster and, on low graphics, in a simpler way.']
  ]},
  { d: '2026-11-22', title: ['Mega Lugia', 'Mega Lugia'], new: [
    ['Lugia puede megaevolucionar con la megapiedra Lugianita. Sprite y animaciones propias en partida, con versión shiny dorada.',
     'Lugia can mega evolve with the Lugianite mega stone. Custom sprite and animations in runs, with a golden shiny version.'],
    ['La Lugianita cae al vencer a Lugia: 30 % si es un jefe y 0,2 % en un encuentro normal (más con Suerte de megapiedra). En la ficha se equipa la piedra.',
     'Lugianite drops when you beat Lugia: 30% from a boss and 0.2% from a normal encounter (higher with Mega stone luck). The stone is equipped on the profile screen.']
  ]},
  { d: '2026-11-21', title: ['Evolución y captura, mucho más vistosas', 'Evolution and capture, much flashier'], chg: [
    ['La evolución tiene una animación nueva: la energía del tipo converge en tu Pokémon, su silueta blanca pulsa y cambia de forma, hay un flash con una pausa breve y el nuevo aparece con un rebote mientras su nombre se escribe letra a letra.',
     'Evolution has a new animation: type energy converges on your Pokémon, its white silhouette pulses and changes shape, there is a flash with a brief freeze and the new Pokémon appears with a bounce while its name is typed out letter by letter.'],
    ['La captura con Pokébola tiene una animación nueva: la bola se lanza en arco, se abre y absorbe al Pokémon, rebota en el suelo, se sacude con tensión y se cierra con un clic. Si falla, la bola se rompe y el Pokémon sale de un salto. La luz y las estrellas del final cambian de color según la rareza del ayudante.',
     'Pokéball capture has a new animation: the ball is thrown in an arc, opens and absorbs the Pokémon, bounces on the ground, shakes with tension and closes with a click. If it fails, the ball cracks and the Pokémon jumps out. The light and stars at the end change color with the helper rarity.']
  ]},
  { d: '2026-11-21', title: ['Rayquaza y Deoxys, mucho más difíciles', 'Rayquaza and Deoxys, much tougher'], new: [
    ['Rayquaza tiene un repertorio nuevo: hiperrayo en abanico, barrido giratorio, tornados en anillos con hueco, embestidas encadenadas, pilares que caen donde vas a estar, cometas y paredes de viento. Cada fase usa una rotación distinta y los golpes se encadenan.',
     'Rayquaza has a new moveset: fanned hyper beams, rotating sweeps, tornado rings with a gap, chained dives, pillars that land where you are going to be, comets and wind walls. Each phase uses a different rotation and attacks chain together.'],
    ['Al perder un tercio de la vida, Rayquaza y Deoxys entran en furia: sus ataques ocupan más área, los avisos del suelo y los ataques salen más rápido y los proyectiles vuelan más deprisa. Una segunda furia llega a dos tercios.',
     'After losing a third of their health, Rayquaza and Deoxys enter a fury: their attacks cover more area, the ground warnings and attacks come out faster and projectiles fly faster. A second fury comes at two thirds.'],
    ['Rayquaza hace Mega Evolución en su último tercio de vida: aguanta mucho más daño, golpea más fuerte y gana tres ataques nuevos: Draco Meteoro, Hiperrayo Mega y Onda Devastadora.',
     'Rayquaza Mega Evolves in its last third of health: it takes much less damage, hits harder and gains three new attacks: Draco Meteor, Mega Hyper Beam and Devastating Wave.'],
    ['Deoxys suma ataques nuevos: Psico-impulso, Cúpula con anillos que se cierran, Imágenes con rayos cruzados y Rastro triple; ataca más seguido y encadena golpes en las furias.',
     'Deoxys gains new attacks: Psycho Impulse, a Dome of closing rings, Afterimages with crossing beams and a triple Trail; it attacks more often and chains hits during the furies.']
  ]},
  { d: '2026-11-21', title: ['Shiny en la megaevolución', 'Shiny on mega evolution'], fix: [
    ['Al megaevolucionar, un Charizard o un Gengar shiny pasaba al dibujo normal de la mega, también si llevaba una skin. El shiny de la mega se mantiene.',
     'When mega evolving, a shiny Charizard or Gengar switched to the normal mega artwork, even with a skin on. The mega shiny now stays.']
  ]},
  { d: '2026-11-21', title: ['Nueva entrada de Jirachi', 'New Jirachi entrance'], new: [
    ['La entrada de Jirachi es nueva: «el Deseo que No Duerme». Empieza como un festival nocturno: flauta y campanillas a lo lejos, farolillos que se mecen y papelitos de deseos que tiemblan en los hilos. La música se corta en mitad de una nota, el viento se detiene y los farolillos se apagan uno a uno, primero los lejanos; una franja azul del cometa crece en el cielo mientras los papelitos siguen moviéndose solos. En el centro, sobre un cojín dorado, el capullo de cristal late y abre sus cinco capas como pétalos; cada una enciende un farolillo con una estrella. Jirachi sube con los ojos cerrados, sus cintas se desenrollan, bosteza y gira una vez en el aire mientras el azul de la alfombra y el dorado de los farolillos se reflejan en su cuerpo. Los papelitos se sueltan de los hilos en grupos, orbitan a su alrededor y muestran dibujos de luz (una estrella, una flor, una casita, una silueta de Pokémon) que se deshacen en puntos brillantes. Abre un ojo, lo cierra y, cuando das un paso hacia el centro, todo cambia: los papelitos se detienen, las cintas apuntan hacia ti, los farolillos se apagan de golpe, las marcas de su frente se encienden y los papeles forman una estrella de cinco puntas. Jirachi inclina la cabeza sin despertar, la estrella se vuelve cinco cintas de luz, vuelve la música del festival, más grave y espaciada, y el viento regresa desde varios lados. Las cintas se hacen puntos que corren por el borde del escenario, los farolillos se encienden en azul, blanco y dorado, Jirachi flota al lado opuesto, suena una campana y entra la música de combate: Jirachi lucha dormido.',
     "Jirachi has its own entrance: \"the Wish that Never Sleeps\". It starts as a night festival: flute and little bells in the distance, paper lanterns swaying and wish notes fluttering on the strings. The music stops in the middle of a note, the wind dies and the lanterns go out one by one, the far ones first; a blue streak of the comet grows in the sky while the notes keep moving by themselves. In the center, on a golden cushion, the crystal cocoon throbs and opens its five layers like petals; each one lights a lantern with a star inside. Jirachi rises with its eyes closed, its ribbons unroll, it yawns and spins once in the air while the blue of the rug and the gold of the lanterns reflect on its body. The notes come loose from the strings in groups, orbit around it and show drawings of light (a star, a flower, a little house, a Pokémon silhouette) that melt into glowing dots. It opens one eye, closes it again and, when you take a step toward the center, everything changes: the notes stop, the ribbons point at you, the lanterns go out at once, the marks on its forehead light up and the papers line up into a five-pointed star. Jirachi tilts its head without waking, the star turns into five ribbons of light, the festival music returns, lower and sparser, and the wind comes back from several directions. The ribbons become dots that run along the edge of the stage, the lanterns relight in blue, white and gold, Jirachi floats to the opposite side, a bell rings and the battle music starts: Jirachi fights in its sleep."],
    ['La arena de Jirachi es nueva: el Escenario de los Mil Deseos, una plataforma redonda de tablas oscuras en medio de un festival nocturno, cubierta por una gran alfombra azul marino bordada en oro (un medallón de estrella, constelaciones y un cometa) con un cojín dorado en el centro. Alrededor hay puestos cerrados a rayas, farolillos de papel con forma de luna, estrella y cometa, banderines, papelitos de deseos atados a los hilos, cuatro pilas de cajas con lona estrellada para cubrirte y un cielo limpio con las primeras estrellas.',
     "Jirachi's arena is new: the Stage of a Thousand Wishes, a round platform of dark planks in the middle of a night festival, covered by a big navy rug embroidered in gold (a star medallion, constellations and a comet) with a golden cushion in the center. Around it are closed striped stalls, paper lanterns shaped like moons, stars and comets, bunting, wish notes tied to the strings, four stacks of crates under a starry tarp for cover and a clear sky full of first stars."]
  ]},
  { d: '2026-11-21', title: ['Nueva entrada de Latios y Latias', 'New Latios and Latias entrance'], new: [
    ['La entrada de Latios y Latias es nueva: «los Guardianes de Altomare». Al caer la tarde, la cámara recorre la plaza y los canales: una góndola baja la velocidad al pasar, las linternas se mecen y la esfera de la fuente late una vez. El agua del canal empieza a correr contra la corriente, los reflejos de las fachadas se alargan y se deforman, y una sombra cruza la plaza sin que haya nadie. Latias aparece primero como un reflejo rosado en el agua de la fuente; inclina la cabeza para mirarte y, un instante después, surge de verdad en el aire, en el mismo punto, mientras la luz de las linternas resbala por su cuerpo. Suena el viento, una franja azul cruza el cielo entre los tejados y Latios corta la ciudad a toda velocidad, da una curva cerrada alrededor de la arena y frena ante ella dejando un único rastro azul. Latias roza su ala, la esfera responde con una luz suave que llena la plaza y el canal, y los dos completan una sola órbita alrededor de la fuente antes de separarse. El reflejo de Latias se queda en el agua y se divide en dos puntos rosados que se deslizan por la superficie; Latios cruza al lado opuesto y deja una corriente de viento por los surcos del suelo. Se detienen en lados contrarios y el agua entre ellos se tiñe de azul y rosa. Latias se inclina hacia delante mientras tiemblan sus ilusiones, Latios recoge las patas, la fuente da un último pulso, las linternas brillan a la vez, entra la música y empieza el combate contra los dos a la vez.',
     "Latios and Latias have their own entrance: \"the Guardians of Altomare\". At dusk the camera tours the square and the canals: a gondola slows as it passes, the lanterns sway and the orb in the fountain pulses once. The canal water starts to run against the current, the reflections of the façades stretch and distort, and a shadow crosses the square with nobody casting it. Latias shows up first as a pink reflection in the fountain water; she tilts her head to look at you and, a moment later, truly appears in the air at the same spot while lantern light slides over her body. The wind rises, a blue streak crosses the sky between the rooftops and Latios cuts through the city at full speed, makes a tight turn around the arena and brakes in front of her, leaving one single blue trail. Latias brushes his wing, the orb answers with a soft light that fills the square and the canal, and the two complete a single orbit around the fountain before splitting apart. Latias's reflection stays in the water and splits into two pink points that glide across the surface; Latios crosses to the opposite side and leaves a current of wind running through the grooves in the floor. They stop on opposite sides and the water between them turns blue and pink. Latias leans forward while her illusions flicker, Latios tucks his legs, the fountain gives one last pulse, the lanterns flare together, the music starts and the fight against both at once begins."],
    ['La arena de Latios y Latias es nueva: la Plaza de las Dos Corrientes, una plaza circular de piedra clara en el centro de una ciudad de canales, con un medallón de rombos azules y rosas, una fuente baja con una esfera azulada y cuatro surcos poco profundos que llevan el agua al canal que la rodea. Dos puentes cruzan el canal; al fondo hay fachadas de colores con ventanas iluminadas, tejados, un campanario, góndolas y linternas colgadas bajo un cielo coral y lila. Cuatro bases de piedra con linterna sirven de cobertura.',
     "Latios and Latias's arena is new: the Square of the Two Currents, a circular square of pale stone in the middle of a city of canals, with a medallion of blue and pink diamonds, a low fountain holding a bluish orb and four shallow grooves that carry the water to the canal around it. Two bridges cross the canal; beyond it stand colorful façades with lit windows, rooftops, a bell tower, gondolas and hanging lanterns under a coral and lilac sky. Four stone bases with lanterns serve as cover."],
    ['Latios y Latias se enfrentan a la vez en la fenda: cada uno tiene su barra de vida (menos vida que un legendario solo) y los dos pueden ser capturados al terminar, uno detrás de otro. Latios embiste y Latias ataca a distancia.',
     "Latios and Latias face you at the same time in the rift: each has its own health bar (less health than a lone legendary) and both can be captured afterwards, one after the other. Latios charges while Latias attacks from a distance."]
  ]},
  { d: '2026-11-21', title: ['Nueva entrada de Registeel', 'New Registeel entrance'], new: [
    ['La entrada de Registeel es nueva: «el Despertar de la Tumba». La cámara empieza en silencio, con un haz gris que cae del techo sobre el polvo suspendido. Un sonido grave bajo el suelo hace vibrar el polvo y deslizar la chatarra hacia el centro; las marcas de los dos anillos se encienden una a una en verde azulado y la luz corre por los surcos hasta la plataforma central. La plataforma se hunde, una línea de luz parte el sello y se ramifica en ocho, el iris de ocho piezas se abre sobre el pozo y el suelo tiembla una vez. Registeel sube despacio con los puntos apagados, un reflejo desliza por su metal, flota un instante, el iris se cierra bajo él y aterriza con un pulso que recorre los anillos y una onda de polvo. Los puntos de su rostro se encienden de uno en uno y las marcas responden; inclina la cabeza, estira un brazo y lo recoge, levanta los brazos mientras las placas del muro suenan como un gong, cierra los puños y golpea: temblor, piezas que saltan y puntos más fuertes. Las marcas se apagan desde los bordes hasta sus pies, entra la música y da un paso adelante.',
     "Registeel has its own entrance: \"the Awakening of the Tomb\". The chamber starts in silence, with a gray beam falling from the ceiling through the hanging dust. A deep sound under the floor shakes the dust and slides scrap metal toward the center; the marks on both rings light up one by one in blue-green and the light runs along the grooves to the central platform. The platform sinks, a line of light splits the seal and branches into eight, the eight-piece iris opens over the pit and the floor shakes once. Registeel rises slowly with its dots dark, a reflection slides over its metal, it hovers for a moment, the iris closes under it and it lands with a pulse that runs through the rings and a wave of dust. The dots on its face light up one by one and the marks answer; it tilts its head, stretches an arm and pulls it back, raises its arms while the wall plates ring like a gong, clenches its fists and strikes: a tremor, pieces that jump and stronger dots. The marks go out from the edges to its feet, the music comes in and it takes a step forward."],
    ['La arena de Registeel es nueva: la Tumba del Despertar, una cámara circular de acero y piedra de plomo, con placas gastadas en anillos, canales con marcas geométricas, una plataforma central de ocho piezas sobre un pozo, un muro de piedra oscura con placas metálicas atornilladas, cuatro pedestales bajos como cobertura y un haz de luz gris que cae del techo.',
     "Registeel's arena is new: the Tomb of the Awakening, a circular chamber of steel and lead stone, with worn plates in rings, channels with geometric marks, an eight-piece central platform over a pit, a dark stone wall with bolted metal plates, four low pedestals as cover and a gray beam of light falling from the ceiling."]
  ]},
  { d: '2026-11-21', title: ['Nueva entrada de Regice', 'New Regice entrance'], new: [
    ['La entrada de Regice es nueva: «el Silencio Congelado». Empieza con el viento que cruza la cámara y tu aliento convertido en nube; los copos entran por la rendija del muro, resbalan por el hielo y se detienen en el centro, y los cristales bajos de la pared brillan uno a uno, débiles y breves. El viento se apaga y la cámara queda en silencio. Una línea fina nace del disco central y avanza despacio hacia el muro; otras forman un dibujo de siete puntas y la luz azul recorre las grietas. Fragmentos de cristal se sueltan de la pared y quedan suspendidos antes de caer, el suelo vibra una vez y la nieve de los bordes se desliza para revelar inscripciones antiguas. El disco se aclara, una silueta angulosa aparece bajo el hielo, un brillo la recorre de arriba abajo y las siete placas del centro se apartan mientras una niebla fría sube de la abertura. Regice se alza despacio: primero la cabeza, con los puntos del rostro encendiéndose en secuencia; luego el cuerpo y los brazos, mientras finos trozos de hielo se deshacen al tocar el suelo. Flota inmóvil, la niebla se aparta en círculos, inclina la cabeza y los puntos parpadean a la vez. Un pulso de luz azul cruza el dibujo del suelo y llega a los cristales, que brillan juntos; los bordes de las placas se cubren de escarcha, vuelve el viento con copos que giran a su alrededor, alza los brazos y los cristales suenan como copas de vidrio. Baja los brazos, la niebla se retira, entra la música y da un leve impulso hacia delante: empieza el combate.',
     "Regice has its own entrance: \"the Frozen Silence\". It starts with the wind crossing the chamber and your breath turning into a cloud; snowflakes come in through the slit in the wall, slide over the ice and stop at the center, and the low crystals along the wall glow one by one, faint and brief. The wind dies and the chamber falls silent. A thin line grows from the central disc and slowly runs toward the wall; others form a seven-pointed pattern and blue light runs through the cracks. Crystal shards break loose from the wall and hang in the air before falling, the floor shakes once and the snow along the edges slides away to reveal ancient inscriptions. The disc brightens, an angular silhouette appears under the ice, a glow sweeps over it from top to bottom and the seven plates at the center slide apart while a cold mist rises from the opening. Regice rises slowly: first the head, its face dots lighting up in sequence; then the body and arms, while thin pieces of ice crumble as they touch the floor. It hovers motionless, the mist drifts away in circles, it tilts its head and the dots blink all at once. A pulse of blue light crosses the pattern on the floor and reaches the crystals, which glow together; frost forms along the edges of the plates, the wind returns with flakes spinning around it, it raises its arms and the crystals ring like glass goblets. It lowers its arms, the mist pulls back, the music starts and it takes a slight push forward: the fight begins."],
    ['La arena de Regice es nueva: la Cámara Helada, una sala circular en una cueva congelada de una isla remota, con placas de hielo mate (algunas transparentes, con piedra oscura debajo), un disco liso en el centro, cristales bajos junto a la pared, cuatro cristales grandes como cobertura y una rendija en el muro por la que se ve el mar gris.',
     "Regice's arena is new: the Frozen Chamber, a circular hall in a frozen cave on a remote island, with matte ice plates (some of them transparent, with dark stone underneath), a smooth disc at the center, low crystals along the wall, four large crystals as cover and a slit in the wall that shows the gray sea."]
  ]},
  { d: '2026-11-20', title: ['Nueva entrada de Regirock', 'New Regirock entrance'], new: [
    ['La entrada de Regirock es nueva: «el Guardián de las Ruinas». Todo empieza a oscuras y en silencio: un grano de arena cae sobre el disco de piedra del centro y rueda por un surco hasta un glifo, que se enciende en naranja; otro responde en el lado opuesto y la luz recorre despacio el anillo exterior, encendiendo las inscripciones en braille. Un rumor grave suena tras los muros y las piedrecitas de los nichos tiemblan y caen. El disco se desplaza, aparece una línea oscura entre las placas y las piedras sueltas ruedan hacia la grieta; cada encaje hace pulsar las inscripciones. El disco se abre en cuñas y las piezas de Regirock suben, flotan un instante y encajan una a una: primero los brazos, apoyados en el borde; después el cuerpo, la cabeza y, por último, la piedra del hombro. Los puntos de su rostro parpadean de izquierda a derecha y se encienden juntos; inclina la cabeza, un fragmento del brazo se suelta y una piedra del suelo ocupa su lugar antes de que toque el suelo. Pisa fuerte (los tres anillos brillan en secuencia y cae polvo del techo), alza los brazos y ruge con un sonido de rocas rozándose. Las inscripciones se apagan una tras otra hasta quedar solo la luz de su rostro, entra la música y da un paso pesado: empieza el combate.',
     "Regirock has its own entrance: \"the Guardian of the Ruins\". It starts in darkness and silence: a grain of sand falls on the stone disc in the center and rolls along a groove to a glyph, which lights up orange; another answers on the opposite side and the light slowly runs around the outer ring, lighting the braille inscriptions. A deep rumble sounds behind the walls and the little stones in the niches tremble and fall. The disc shifts, a dark line appears between the plates and loose stones roll toward the gap; every fit makes the inscriptions pulse. The disc opens into wedges and Regirock's pieces rise, hover for a moment and lock in one by one: first the arms, braced on the edge; then the body, the head and, last, the stone on the shoulder. The dots on its face blink from left to right and then light up together; it tilts its head, a piece of its arm breaks loose and a stone from the floor takes its place before it touches the ground. It stomps hard (the three rings glow in sequence and dust falls from the ceiling), raises its arms and roars with the sound of grinding rocks. The inscriptions go out one after another until only the light of its face is left, the music starts and it takes one heavy step: the fight begins."],
    ['La arena de Regirock es nueva: la Cámara de las Ruinas, una sala circular de arenisca bajo el desierto, con placas anchas y gastadas en tres anillos, un disco central con un emblema de siete puntos, inscripciones en braille, cuatro columnas rotas, nichos vacíos en el muro y brechas por las que entran arena y luz dorada.',
     "Regirock's arena is new: the Chamber of the Ruins, a circular sandstone hall under the desert, with broad worn plates in three rings, a central disc with a seven-dot emblem, braille inscriptions, four broken columns, empty niches in the wall and breaches where sand and golden light pour in."]
  ]},
  { d: '2026-11-20', title: ['Nueva entrada de Groudon', 'New Groudon entrance'], new: [
    ['La entrada de Groudon es nueva: «el Despertar de la Tierra». Todo empieza en silencio: una piedrecita rueda por el basalto hasta el centro y el suelo tiembla dos veces, la segunda más fuerte; las grietas se encienden apenas y se apagan. El aire caliente sube, las grietas brillan una tras otra en espiral hacia el centro y el polvo se despega del suelo. Una placa se desplaza y la luz roja aparece por debajo; las cuatro placas del centro se separan, un fogonazo ilumina la arena desde abajo y se ve la silueta de Groudon en la lava. Groudon sube despacio entre piedras que caen, pisa el suelo (una onda circular recorre la arena, las grietas se apagan y la abertura se cierra) y ruge: el humo lejano se deshace, las nubes se abren en un haz de luz cálida y la escena pasa del marrón pesado al cobre y al rojo. Golpea el suelo con la garra y una fisura luminosa recorre el anillo, pasa por los cuatro dientes de piedra y se detiene antes de llegar a ti; un bloque se suelta de un diente. Te mira con los brazos abiertos mientras el brillo de las grietas respira con él, se agacha, una última onda de calor cruza la arena, entra la música y empieza el combate.',
     'Groudon has its own entrance: "the Awakening of the Earth". It all starts in silence: a small pebble rolls across the basalt to the center and the ground shakes twice, the second harder; the cracks glow faintly and go out. Hot air rises, the cracks light up one after another in a spiral toward the center and dust lifts off the floor. One slab shifts and red light shows beneath it; the four center slabs pull apart, a flash lights the arena from below and Groudon\'s silhouette shows in the lava. Groudon rises slowly among falling stones, stomps the ground (a circular wave sweeps the arena, the cracks go dark and the opening closes) and roars: the distant smoke breaks up, the clouds open into a beam of warm light and the scene shifts from heavy brown to copper and red. It strikes the ground with a claw and a glowing fissure runs around the ring, passes the four stone teeth and stops before reaching you; a block breaks off one tooth. It stares at you with its arms open while the glow in the cracks breathes with it, crouches, one last heat wave crosses the arena, the music kicks in and the battle begins.'],
    ['La arena de Groudon es nueva: el Cráter del Despertar, un círculo de placas anchas de basalto con grietas de lava fría, cuatro dientes de piedra en el borde, un anillo de rocas irregulares y, al fondo, tierra árida, montañas oscuras y columnas de humo.',
     "Groudon's arena is new: the Awakening Crater, a circle of broad basalt slabs with cracks of cooled lava, four stone teeth at the edge, a ring of jagged rocks and, in the background, barren land, dark mountains and columns of smoke."]
  ]},
  { d: '2026-11-20', title: ['Vendaval', 'Hurricane'], fix: [
    ['Menos caídas de FPS con el ataque Vendaval: el huracán se dibuja con mucho menos trabajo, con el mismo aspecto.',
     'Fewer FPS drops with the Hurricane attack: the tornado is drawn with far less work, looking exactly the same.']
  ]},
  { d: '2026-11-20', title: ['Shinies', 'Shinies'], new: [
    ['Cufant y Naclstack ya tienen sprite shiny de SpriteCollab: salen en el gacha, en la colección y como salvajes.',
     'Cufant and Naclstack now have SpriteCollab shiny sprites: they show up in the gacha, in the collection and as wild Pokémon.']
  ], fix: [
    ['El sprite normal de Naclstack recortaba mal el reposo y la carga (el fotograma era más alto que la hoja). Vuelve a verse entero.',
     'Naclstack’s normal sprite cropped idle and charge wrong (the frame was taller than the sheet). It shows in full again.']
  ]},
  { d: '2026-11-20', title: ['Lugia mucho más duro', 'A much tougher Lugia'], new: [
    ['Lugia tiene ataques nuevos: Ciclón Perseguidor (zonas que te siguen), Tornados que se cruzan, Aerochorro Giratorio, Pilares del Santuario en dos golpes, Investida que recorre la arena dejando géiseres, Marea Cruzada con dos paredes seguidas y, en la última furia, el Aeroblast Final que se vuelve a apuntar.',
     'Lugia has new attacks: Chasing Cyclone (zones that follow you), crossing Tornadoes, Spinning Aeroblast, two-hit Sanctuary Pillars, a Charge that sweeps the arena leaving geysers, Crossing Tide with two walls in a row and, in the last fury, a Final Aeroblast that re-aims at the last moment.']
  ], chg: [
    ['Las furias de Lugia (a 1/3 y 2/3 de vida perdida) son más fuertes: más área, avisos y ataques mucho más rápidos, proyectiles más veloces, Lugia se mueve y se teletransporta más y pega algo más fuerte.',
     'Lugia\'s furies (at 1/3 and 2/3 of its life lost) are stronger: more area, much faster warnings and attacks, faster projectiles, Lugia moves and teleports more and hits a bit harder.'],
    ['Lugia ya no se queda quieto durante todo el ataque: los ataques se solapan, el orden en furia es aleatorio y a veces encadena dos seguidos.',
     'Lugia no longer stands still through a whole attack: attacks overlap, the order is random in fury and it sometimes chains two in a row.']
  ]},
  { d: '2026-11-20', title: ['Discord', 'Discord'], new: [
    ['En Ajustes, la pestaña Acerca de tiene un botón para entrar al Discord del juego.',
     'In Settings, the About tab has a button to join the game’s Discord.']
  ], chg: [
    ['Al terminar la partida ya no aparece el aviso para donar.',
     'The donation notice no longer appears at the end of a run.'],
    ['La web oficial pasa a ser apokelypse.xyz.',
     'The official website is now apokelypse.xyz.']
  ] },
  { d: '2026-11-20', title: ['Ítems activos', 'Active items'], chg: [
    ["Ítems activos: las élites sueltan ítems con menos probabilidad que antes (la mitad). Con la bolsa llena, el ítem que sueltas o no coges se descarta y desaparece: ya no queda en el suelo para recogerlo luego.",
     "Active items: elites now drop items less often (half as likely as before). With a full bag, the item you drop or leave is discarded and disappears: it no longer stays on the ground to pick up later."]
  ] },
  { d: '2026-11-20', title: ['Rendimiento de la partida', 'Run performance'], chg: [
    ["Menos tirones en las peleas con muchos enemigos y estados, y en la batalla contra Kyogre: los números de daño, los estados de los enemigos y el cielo de la tormenta se dibujan de forma más ligera.",
     "Fewer hitches in fights with many enemies and status effects, and in the Kyogre battle: damage numbers, enemy status effects and the storm sky are now drawn more lightly."],
    ["Prueba de más Pokémon salvajes a la vez según la dificultad: Fácil hasta 64, Normal hasta 96 y Difícil hasta 128.",
     "Trial of more wild Pokémon at once depending on difficulty: Easy up to 64, Normal up to 96 and Hard up to 128."]
  ] },
  { d: '2026-11-20', title: ['Ítems activos', 'Active items'], new: [
    ["Ítems activos: consumibles que sueltan las élites, las invasiones y los legendarios de grieta (estos y las invasiones, mucho más a menudo). Los guardas en una bolsa de 3 huecos y los usas con las teclas 1, 2, 3… o con un toque en el móvil. Hay Caramelo Raro (sube un nivel de rareza a un ataque o potenciador), rocas que fuerzan un clima, Cebo Dorado (más capturas), Escudo Brillante (invulnerable 5 s), X Velocidad (menos recarga), Bomba Destello (aturde a los salvajes, no a los jefes), Superpoción, Superimán y la rarísima Master Ball: al vencer a un legendario de grieta puedes usarla para capturarlo al 100%.",
     "Active items: consumables dropped by elites, invasions and rift legendaries (the latter two much more often). You keep them in a 3-slot bag and use them with the 1, 2, 3… keys or a tap on mobile. There is the Rare Candy (raises an attack or booster by one rarity tier), rocks that force a weather, the Golden Lure (more captures), the Shining Shield (invulnerable for 5 s), X Speed (shorter cooldowns), the Flash Bomb (stuns wild Pokémon, not bosses), Super Potion, Super Magnet and the very rare Master Ball: after beating a rift legendary you can use it to catch it with 100% chance."],
    ["Dos mejoras nuevas del entrenador: «Bolsa grande» (+1 hueco para ítems activos, hasta 6) y «Olfato de tesoro» (más probabilidad de que caigan). Los ítems se ven y se descartan en la pestaña «Ítems activos» de la pausa. Sólo en partida en solitario.",
     "Two new trainer upgrades: \"Big bag\" (+1 slot for active items, up to 6) and \"Treasure nose\" (higher drop chance). Items are shown and discarded in the \"Active items\" tab of the pause menu. Solo runs only."]
  ] },
  { d: '2026-11-20', title: ['Ataques de Tierra', 'Ground attacks'], new: [
    ["Ocho golpes nuevos de Tierra: Excavar (te hundes, eres intocable un instante y sales entre los enemigos), Bomba Fangosa (estalla y deja un charco que atrapa), Zona Arena (una zona de arena movediza en el grupo), Hueso Palo (garrotazo cuyo impacto final sacude el suelo), Pataleta (pisotón con aviso que aturde), Mil Flechas (una fila de estacas que cae del cielo), Taladro (una broca que pega más cuanto más tiempo sigue en el mismo enemigo) y Tormenta Arena de Tierra (levanta una tormenta de arena durante 20 s).",
     "Eight new Ground moves: Dig (you burrow, are untouchable for a moment and pop out among the enemies), Mud Bomb (bursts and leaves a puddle that traps), Sand Field (a quicksand zone on the crowd), Bone Club (a club swing whose final impact shakes the ground), Stomping Tantrum (a telegraphed stomp that stuns), Thousand Arrows (a row of stakes falling from the sky), Drill Run (a drill that hits harder the longer it stays on the same enemy) and the Ground version of Sandstorm (raises a sandstorm for 20 s)."],
    ["El estado «Anclado» ahora potencia a Tierra: cada acumulación suma +5 % de daño de Tierra al enemigo (hasta +30 %), y los golpes sísmicos (Magnitud, Excavar, Pataleta y el impacto de Hueso Palo) lo duplican (hasta +60 %). Muchos golpes de Tierra ahora anclan.",
     "The \"Rooted\" status now powers up Ground: every stack adds +5% Ground damage to the enemy (up to +30%), and seismic hits (Magnitude, Dig, Stomping Tantrum and the Bone Club impact) double it (up to +60%). Many Ground moves now root."]
  ], chg: [
    ["Ataques de Tierra rediseñados: Disparo Lodo ancla con cada gota, Terratemblor da una Sacudida mayor cada tercer pulso, Huesomerang se clava un instante en el suelo, Púas caen delante de ti y dejan el suelo agrietado, Bucle Arena pasa a ser Arenas Movedizas y se desploma al cerrarse, Magnitud sortea una magnitud de 4 a 10, Recogida regenera más con enemigos Anclados cerca y Chapoteo Lodo hace que tus golpes aten más a costa de andar más lento.",
     "Ground moves reworked: Mud Shot roots with every drop, Bulldoze gives a bigger Shake every third pulse, Bonemerang sticks in the ground for a moment, Spikes land in front of you and leave the ground cracked, Sand Tomb becomes Quicksand and collapses when it closes, Magnitude rolls a magnitude from 4 to 10, Shore Up heals more with Rooted enemies nearby and Mud Sport makes your hits root more at the cost of moving slower."],
    ["Evoluciones nuevas de Tierra: Disparo Lodo (la gota que falla deja un charco), Terratemblor (la Sacudida lanza esquirlas), Huesomerang (suelta lascas al arrancarse), Púas (estallan en cadena), Arenas Movedizas (dos pozos), Magnitud (dos líneas laterales), Excavar (estalla al entrar y al salir), Bomba Fangosa (charco mayor y grumos), Zona Arena (dos zonas), Hueso Palo (martillazo doble), Pataleta (dos ondas), Mil Flechas (dos filas de estacas) y Taladro (atraviesa y estalla al acabar).",
     "New Ground evolutions: Mud Shot (the drop that misses leaves a puddle), Bulldoze (the Shake throws shards), Bonemerang (sheds splinters when pulled out), Spikes (burst in a chain), Quicksand (two pits), Magnitude (two side lines), Dig (bursts on entry and exit), Mud Bomb (bigger puddle and lumps), Sand Field (two zones), Bone Club (double hammer swing), Stomping Tantrum (two waves), Thousand Arrows (two rows of stakes) and Drill Run (pierces and bursts at the end)."],
    ["La evolución de Arenas Movedizas ahora pide la mejora «Remolino extra» en lugar de Vigor.",
     "The Quicksand evolution now asks for the \"Extra whirl\" upgrade instead of Vigor."],
    ["El logro «Maestro de movimientos» pide ahora evolucionar 59 movimientos distintos.",
     "The \"Move master\" achievement now asks you to evolve 59 different moves."]
  ] },
  { d: '2026-11-20', title: ['Ataques de Dragón', 'Dragon attacks'], new: [
    ["Cinco golpes nuevos de Dragón: Cometa Draco (un cometa cae sobre el grupo más grande y suelta fragmentos hacia los enemigos más heridos), Pulso Dragón (persigue al enemigo más herido y salta al siguiente si lo remata), Cola Dragón (un coletazo hacia atrás que aparta y hiere), Ráfaga Escamas (de 2 a 5 escamas seguidas que te dan velocidad a costa de defensa) y Corte Vacío (una grieta que atrae a los enemigos y los corta al cerrarse).",
     "Five new Dragon moves: Draco Meteor (a comet falls on the biggest group and sheds fragments toward the most wounded enemies), Dragon Pulse (chases the most wounded enemy and leaps to the next one if it finishes it off), Dragon Tail (a backward tail swipe that knocks back and wounds), Scale Shot (a volley of 2 to 5 scales that give you speed at the cost of defense) and Spacial Rend (a rift that pulls enemies in and cuts them when it closes)."],
    ["Nuevo estado «Herida»: Dragoaliento, Cola Dragón y el rugido final de Enfado la aplican durante 4 s, y los ataques de Dragón tratan al enemigo como si tuviera un 25 % menos de vida.",
     "New \"Wound\" status: Dragon Breath, Dragon Tail and the final roar of Outrage apply it for 4 s, and Dragon moves treat the enemy as if it had 25% less health."],
    ["Nueva mejora «Frenesí» (etiqueta Remate): cada golpe de Dragón a un enemigo con menos del 30 % de vida suma 1 de Frenesí (hasta 5): +6 % de daño de Dragón y +3 % de velocidad por acumulación.",
     "New upgrade \"Frenzy\" (Finisher tag): every Dragon hit on an enemy under 30% health adds 1 Frenzy (up to 5): +6% Dragon damage and +3% speed per stack."]
  ], chg: [
    ["Ataques de Dragón rediseñados, todos con animaciones nuevas y la etiqueta «Remate»: Furia Dragón duplica la regla del tipo contra enemigos heridos, Dragoaliento es un abanico corto que hiere, Garra Dragón da críticos contra poca vida y Enfado es ahora una furia de 2 s que acaba con un mareo.",
     "Dragon moves reworked, all with new animations and the \"Finisher\" tag: Dragon Rage doubles the type's rule against wounded enemies, Dragon Breath is a short fan that wounds, Dragon Claw crits enemies with low health and Outrage is now a 2 s fury that ends with dizziness."],
    ["Evoluciones nuevas de Dragón: Furia Dragón (dos llamas hacia los enemigos más heridos), Dragoaliento (las bocanadas se quedan flotando como brasas), Garra Dragón (salta sobre el enemigo más herido), Enfado (rugido final que aparta y hiere), Cometa Draco (los fragmentos estallan), Pulso Dragón (más saltos y atraviesa), Cola Dragón (la cola vuelve por delante), Ráfaga Escamas (con la muda completa atraviesan) y Corte Vacío (dos grietas en cruz).",
     "New Dragon evolutions: Dragon Rage (two flames toward the most wounded enemies), Dragon Breath (the puffs stay floating as embers), Dragon Claw (leaps onto the most wounded enemy), Outrage (a final roar that knocks back and wounds), Draco Meteor (the fragments burst), Dragon Pulse (more leaps and pierces), Dragon Tail (the tail comes back from the front), Scale Shot (with a full molt the scales pierce) and Spacial Rend (two rifts in a cross)."],
    ["El logro «Maestro de movimientos» pide ahora evolucionar 52 movimientos distintos.",
     "The \"Move master\" achievement now asks you to evolve 52 different moves."]
  ] },
  { d: '2026-11-19', title: ['Ataques Normales', 'Normal attacks'], new: [
    ["Seis golpes nuevos de Normal: Superdiente (un mordisco que se lleva un pedazo de la vida que le queda al enemigo), Rapidez (estrellas que nunca fallan y van a los enemigos más lejanos), Triataque (un triángulo que quema, paraliza o congela), Explosión (estallas y dañas todo alrededor, a cambio de vida), Sorpresa (una palmada que duele mucho a los enemigos sin herir y los aturde) y Desquite (un puñetazo que va a por el último que te golpeó). Sólo los pueden aprender los Pokémon de tipo Normal; cada uno con su evolución.",
     "Six new Normal moves: Super Fang (a bite that takes a chunk of the enemy's remaining health), Swift (stars that never miss and go for the farthest enemies), Tri Attack (a triangle that burns, paralyzes or freezes), Explosion (you blow up and hurt everything around you, at the cost of health), Fake Out (a clap that hurts unhurt enemies a lot and stuns them) and Retaliate (a punch that goes for the last enemy that hit you). Only Normal-type Pokémon can learn them; each one with its own evolution."],
    ["Nueva mecánica «Revancha»: cada golpe que recibes (y Tambor o Explosión) la acumula, hasta 5, y Golpe Cuerpo y Desquite pegan más fuerte con ella. Se pierde si pasan 4 s sin ganarla.",
     "New \"Grit\" mechanic: every hit you take (and Belly Drum or Explosion) builds it up, to 5, and Body Slam and Retaliate hit harder with it. It is lost if 4 s pass without gaining any."],
    ["Nueva mejora «Aguante» (etiqueta Revancha): la Revancha llega hasta 7 acumulaciones y dura 2 s más.",
     "New upgrade \"Endurance\" (Grit tag): Grit reaches up to 7 stacks and lasts 2 s longer."]
  ], chg: [
    ["Ataques de Normal rediseñados, todos con animaciones nuevas: Placaje encadena un Derribo cada tercer golpe, Ataque Rápido sale al instante cuando te golpean, Golpe Cuerpo pega más con la Revancha, Vozarrón duele más de cerca, Sustituto atrae a los enemigos y estalla, Hiperrayo busca la línea con más enemigos y Giro Rápido te suelta de las trampas.",
     "Normal moves reworked, all with new animations: Tackle chains a Takedown every third hit, Quick Attack fires instantly when you are hit, Body Slam hits harder with Grit, Hyper Voice hurts more up close, Substitute lures enemies and explodes, Hyper Beam seeks the line with the most enemies and Rapid Spin frees you from traps."],
    ["Evoluciones nuevas de Normal: Placaje (onda de choque tras el Derribo), Ataque Rápido (corres más tras cada carrera), Golpe Cuerpo (Gigaimpacto con la Revancha llena), Vozarrón (grita más rápido con enemigos encima), Sustituto (dos muñecos que aturden), Hiperrayo (se abre en tres rayos de colores) y Giro Rápido (el giro sigue mientras corres).",
     "New Normal evolutions: Tackle (a shockwave after the Takedown), Quick Attack (you run faster after every dash), Body Slam (a Giga Impact with full Grit), Hyper Voice (shouts faster with enemies on you), Substitute (two decoys that stun), Hyper Beam (splits into three colored beams) and Rapid Spin (the spin continues while you run)."]
  ] },
  { d: '2026-11-19', title: ['Ataques de Acero', 'Steel attacks'], new: [
    ["Tres ataques de Acero nuevos: Púas de Acero (púas en el suelo que crecen con Defensa Férrea y frenan a quien las pisa), Cabeza de Hierro (embestida que duele más con Cambio de Marcha) y Bomba Imán (vuela al más imantado, junta a los marcados y estalla). Cada uno con su evolución.",
     "Three new Steel moves: Steel Spikes (spikes on the ground that grow with Iron Defense and slow whoever steps on them), Iron Head (a charge that hits harder with Shift Gear) and Magnet Bomb (flies to the most magnetized enemy, gathers the marked ones and explodes). Each one with its own evolution."]
  ], chg: [
    ["Ataques de Acero rediseñados, todos con animaciones nuevas: el lastre de Defensa Férrea hace más fuertes Giro Bola y las púas y te vuelve más lento; Cambio de Marcha fortalece Cabeza de Hierro y debilita Giro Bola; Foco Resplandor y Disparo Espejo imantan, Bomba Imán junta a los marcados y Puño Meteoro cae encima.",
     "Steel moves reworked, all with new animations: Iron Defense ballast makes Gyro Ball and the spikes stronger and slows you down; Shift Gear strengthens Iron Head and weakens Gyro Ball; Flash Cannon and Mirror Shot magnetize, Magnet Bomb gathers the marked enemies and Meteor Mash falls on them."],
    ["Evoluciones nuevas de Acero: Garra Metal (un segundo zarpazo al otro lado), Foco Resplandor (el haz queda en el suelo e imanta), Puño Meteoro (aplasta a los imantados), Disparo Espejo (esquirlas al último salto), Giro Bola (última vuelta de cuerpo pesado), Púas de Acero (el suelo queda sembrado y frena), Cabeza de Hierro (segundo cabezazo) y Bomba Imán (se pega, atrae e imanta al estallar).",
     "New Steel evolutions: Metal Claw (a second slash on the other side), Flash Cannon (the beam stays on the ground and magnetizes), Meteor Mash (crushes the magnetized), Mirror Shot (shards on the last bounce), Gyro Ball (a heavy last spin), Steel Spikes (a slowing patch on the ground), Iron Head (a second headbutt) and Magnet Bomb (sticks, pulls and magnetizes on burst)."]
  ] },
  { d: '2026-11-19', title: ['Ataques de Fuego', 'Fire attacks'], new: [
    ["Tres ataques de Fuego nuevos: Puño Fuego (un puñetazo que convierte al enemigo en una antorcha que quema a los de alrededor), Erupción (rocas de lava que caen sobre los enemigos; con la vida llena salen todas) y Sofoco (una llamarada enorme que hace estallar la quemadura de los enemigos que ya se queman). Cada uno con su evolución.",
     "Three new Fire moves: Fire Punch (a punch that turns the enemy into a torch that burns those around it), Eruption (lava rocks that fall on enemies; at full health they all come out) and Overheat (a huge blast of flame that makes the burn of already burning enemies burst at once). Each one with its own evolution."],
    ["Nueva mecánica «Combustión»: algunos ataques de Fuego consumen las quemaduras de un enemigo que ya se quema y las convierten en daño de golpe.",
     "New \"Combustion\" mechanic: some Fire moves consume the burns of an enemy that is already burning and turn them into damage all at once."],
    ["Nueva mejora «Incendio» (etiqueta Quemadura): los enemigos que mueren quemados pasan la mitad de sus quemaduras a los 2 enemigos más cercanos (+1 enemigo por mejora).",
     "New upgrade \"Blaze\" (Burn tag): enemies that die burning pass half of their burns to the 2 nearest enemies (+1 enemy per upgrade)."]
  ], chg: [
    ["Ataques de Fuego rediseñados, todos con animaciones nuevas: Ascuas crece mientras vuela, Lanzallamas se calienta cuanto más tiempo quema al mismo enemigo, Giro Fuego atrapa a quien toca, Onda Ígnea aviva las quemaduras, Fuego Fatuo flota hacia el grupo más cercano, Rueda Fuego se calienta si corres en línea recta y Nitrocarga gana Nitro con cada enemigo atravesado.",
     "Fire moves reworked, all with new animations: Ember grows as it flies, Flamethrower heats up the longer it burns the same enemy, Fire Spin traps whoever it touches, Heat Wave stokes burns, Will-O-Wisp floats toward the nearest group, Flame Wheel heats up if you run in a straight line and Flame Charge gains Nitro with every enemy it passes through."],
    ["Evoluciones nuevas de Fuego: Ascuas (estalla en una estrella de fuego), Lanzallamas (el chorro no se apaga y el calor sube más), Giro Fuego (las llamas forman un anillo continuo), Onda Ígnea (deja el aire ardiendo), Fuego Fatuo (atrae a los enemigos), Rueda Fuego (cerrar un círculo con el rastro lo hace estallar), Nitrocarga (Combustión al atravesar), Puño Fuego (lanza al enemigo en llamas al grupo), Erupción (roca gigante con la vida casi llena) y Sofoco (la Combustión alcanza a todos los quemados cercanos).",
     "New Fire evolutions: Ember (bursts into a star of fire), Flamethrower (the jet never goes out and the heat climbs higher), Fire Spin (the flames form a continuous ring), Heat Wave (leaves the air burning), Will-O-Wisp (draws enemies in), Flame Wheel (closing a circle with the trail makes it burst), Flame Charge (Combustion on pass-through), Fire Punch (throws the burning enemy into the group), Eruption (giant rock at near-full health) and Overheat (Combustion reaches all nearby burning enemies)."],
    ["Fuego: ajustes de balance. Lanzallamas baja de 9 a 6 de daño por tic, pero el calor lo compensa si sigue sobre el mismo enemigo; Giro Fuego, Onda Ígnea, Rueda Fuego y Nitrocarga ajustan su daño y alcance; Fuego Fatuo dura menos y tiene menos alcance.",
     "Fire: balance adjustments. Flamethrower drops from 9 to 6 damage per tick, but the heat makes up for it if it stays on the same enemy; Fire Spin, Heat Wave, Flame Wheel and Flame Charge adjust their damage and reach; Will-O-Wisp lasts less and has less range."]
  ], fix: [
    ["El chorro de Lanzallamas (y el de Rayo Burbuja) ahora rompe los objetos del escenario que quedan dentro del haz.",
     "The Flamethrower jet (and Bubble Beam) now breaks the props of the scenery that fall inside the beam."]
  ] },
  { d: '2026-11-19', title: ['Ataques de Veneno', 'Poison attacks'], new: [
    ["Tres ataques de Veneno nuevos: Carga Tóxica (una esfera que persigue a los enemigos envenenados y les pega mucho más fuerte), Onda Tóxica (una ola de lodo en todas direcciones que envenena mucho) y Veneno X (dos tajos en forma de X con más probabilidad de crítico contra envenenados). Cada uno con su evolución.",
     "Three new Poison moves: Venoshock (a sphere that chases poisoned enemies and hits them much harder), Sludge Wave (a wave of sludge in all directions that heavily poisons) and Cross Poison (two X-shaped slashes with a higher critical chance against poisoned enemies). Each one with its own evolution."],
    ["Nueva mejora «Virulencia»: tus ataques que envenenan o queman aplican +1 acumulación por golpe.",
     "New upgrade \"Virulence\": your attacks that poison or burn apply +1 stack per hit."],
    ["Dos estados nuevos en los enemigos: «Gravemente envenenado» (Tóxico: cada tic en el charco hace que el veneno duela un 10 % más, hasta 8 veces) y «Corroído» (Bomba Ácida: el veneno hace un 50 % más de daño durante unos segundos). Se ven sobre el enemigo y también en el cooperativo.",
     "Two new states on enemies: \"Badly poisoned\" (Toxic: each tick in the puddle makes the poison hurt 10% more, up to 8 times) and \"Corroded\" (Acid Spray: poison deals 50% more damage for a few seconds). You can see them on the enemy, and in co-op too."]
  ], chg: [
    ["Ataques de Veneno rediseñados, todos con animaciones nuevas: Residuos salpica a los que están detrás, Picotazo Veneno busca a los enemigos sin veneno, Tóxico deja un rastro que envenena cada vez más, Púas Tóxicas se quedan en el suelo como un tapete y Bomba Ácida salta entre envenenados y los corroe.",
     "Poison moves reworked, all with new animations: Sludge splashes those behind the target, Poison Sting seeks out enemies without poison, Toxic leaves a trail that poisons more and more, Toxic Spikes stay on the ground like a carpet and Acid Spray jumps between poisoned enemies and corrodes them."],
    ["Evoluciones nuevas de Veneno: Residuos (explota en lodo y deja un charco), Picotazo Veneno (atraviesa a los ya envenenados), Tóxico (los charcos suben como nubes de gas), Púas Tóxicas (las que quedan saltan al enemigo), Bomba Ácida (el último salto estalla en lluvia ácida), Carga Tóxica (estalla sobre envenenados), Onda Tóxica (deja un anillo de charcos) y Veneno X (la X sale volando).",
     "New Poison evolutions: Sludge (explodes into sludge and leaves a puddle), Poison Sting (pierces enemies that are already poisoned), Toxic (the puddles rise as gas clouds), Toxic Spikes (the remaining ones leap at an enemy), Acid Spray (the last jump bursts into acid rain), Venoshock (bursts on poisoned enemies), Sludge Wave (leaves a ring of puddles) and Cross Poison (the X flies away)."]
  ], fix: [
    ["Bomba Ácida, Bola Voltio, Disparo Espejo y Joya de Luz ya tienen bien definida su cantidad de bolas, así que las mejoras de proyectiles les afectan como al resto de ataques.",
     "Acid Spray, Electro Ball, Mirror Shot and Power Gem now have their ball count properly defined, so projectile upgrades affect them like any other move."]
  ] },
  { d: '2026-11-19', title: ['Ayudantes con vida propia', 'Helpers with a life of their own'], chg: [
    ["Los ayudantes capturados ya no van pegados a ti: vagan cerca, salen a atacar al enemigo que tienen más a mano y vuelven contigo si se alejan. Si se pierden de vista o se quedan lejos, saltan a tu lado, y también te siguen cuando una grieta, un jefe o una invasión te llevan a otro sitio.",
     "Captured helpers are no longer glued to you: they wander nearby, go after the closest enemy to them and come back if they stray. If they get out of sight or too far, they jump to your side, and they also follow you when a rift, a boss or an invasion takes you somewhere else."]
  ] },
  { d: '2026-11-19', title: ['Ataques de Hada', 'Fairy attacks'], new: [
    ["Tres ataques de Hada nuevos: Fuerza Lunar (una luna llena cae sobre el enemigo y lo debilita), Cerrojo Feérico (un anillo de hadas que aturde a quien lo pisa) y Choque Anímico (embestida que lanza al último enemigo golpeado por los aires). Nueva mejora «Lluvia extra» para los ataques de meteoro.",
     "Three new Fairy moves: Moonblast (a full moon falls on the enemy and weakens it), Fairy Lock (a ring of fairies that stuns whoever steps on it) and Spirit Break (a charge that launches the last enemy hit through the air). New upgrade \"Extra rain\" for meteor moves."]
  ], chg: [
    ["Ataques de Hada rediseñados: Viento Feérico sale en espiral, Brillo Mágico estalla en un destello cada pocos pulsos, Beso Drenaje vuelve a ti para curarte, Carantoña es una pelea de nube de polvo, Voz Cautivadora suelta ecos y Geocontrol tarda más en recargarse. Todos con animaciones nuevas.",
     "Fairy moves reworked: Fairy Wind comes out in a spiral, Dazzling Gleam bursts into a flash every few pulses, Draining Kiss returns to you to heal, Play Rough is a dust-cloud brawl, Disarming Voice releases echoes and Geomancy takes longer to recharge. All with new animations."],
    ["Evoluciones nuevas de Hada: Viento Feérico (segunda espiral al revés), Brillo Mágico (el destello aturde), Beso Drenaje (vuelve a salir con la vida llena), Carantoña (la nube sale rodando), Voz Cautivadora (cuarto eco), Fuerza Lunar (esquirlas en X), Cerrojo Feérico (atrae a los enemigos) y Choque Anímico (vuelve al punto de partida).",
     "New Fairy evolutions: Fairy Wind (a second spiral in reverse), Dazzling Gleam (the flash stuns), Draining Kiss (launches again at full health), Play Rough (the cloud rolls forward), Disarming Voice (a fourth echo), Moonblast (X-shaped shards), Fairy Lock (pulls enemies in) and Spirit Break (jumps back to the start point)."],
    ["Hada: ajustes de daño en los ataques para equilibrarlos con el resto de tipos.",
     "Fairy: damage adjustments on the moves to balance them with the other types."]
  ] },
  { d: '2026-11-19', title: ['Entrada de Mewtwo y Lugia', 'Mewtwo and Lugia entrance'], fix: [
    ['Si dejabas correr entera la entrada de Mewtwo o de Lugia, la partida se cerraba y se guardaba antes de empezar el combate. Ahora la batalla empieza al terminar la animación.',
     'If you let Mewtwo or Lugia\'s entrance play all the way through, the run closed and was saved before the fight started. The battle now begins when the animation finishes.']
  ] },
  { d: '2026-11-19', title: ['Ataques de Volador', 'Flying attacks'], new: [
    ["Tres ataques de Volador nuevos: Vendaval (un huracán que atrae, desorienta y lanza por los aires a los enemigos), Aire Afilado (abanico de cuchillas cortas con mucho crítico) y Pájaro Osado (embestida con aura azul que remata a los débiles). Nueva mejora «Remolino extra» para los ataques de remolino.",
     "Three new Flying moves: Hurricane (a hurricane that pulls in, disorients and hurls enemies into the air), Air Cutter (a fan of short blades with lots of crit) and Brave Bird (a blue-aura charge that finishes off the weak). New upgrade \"Extra vortex\" for vortex moves."]
  ], chg: [
    ["Ataques de Volador rediseñados: Tornado respira abriendo y cerrando sus remolinos, Ataque Ala da dos aletazos seguidos, Golpe Aéreo empieza siempre con un crítico, Remolino desvía los disparos enemigos y Tajo Aéreo puede cancelar el ataque del enemigo. Todos con animaciones nuevas.",
     "Flying moves reworked: Gust breathes by opening and closing its whirlwinds, Wing Attack strikes twice in a row, Aerial Ace always starts with a critical hit, Whirlwind deflects enemy shots and Air Slash can cancel the enemy's attack. All with new animations."],
    ["Evoluciones nuevas de Volador: Tornado (un remolino sale disparado hacia el enemigo), Ataque Ala (suelta plumas), Golpe Aéreo (segunda embestida), Remolino (muro de viento), Tajo Aéreo (tajo en X), Vendaval (persigue a los enemigos), Aire Afilado (los críticos parten la cuchilla) y Pájaro Osado (reduce la recarga al rematar).",
     "New Flying evolutions: Gust (a whirlwind shoots out at the enemy), Wing Attack (sheds feathers), Aerial Ace (a second dash), Whirlwind (a wall of wind), Air Slash (an X-shaped slash), Hurricane (chases enemies), Air Cutter (crits split the blade) and Brave Bird (cuts the cooldown on a finish)."]
  ] },
  { d: '2026-11-19', title: ['Ataques de Planta', 'Grass attacks'], new: [
    ["Tres ataques de Planta nuevos: Ciclón de Hojas (tornados de hojas que atraviesan a los enemigos), Recurrente (ráfaga de semillas verdes de varios golpes) y Abrecaminos (embestida con explosión de hojas y hierba alta). Nueva mejora «Ráfaga extra» para los ataques de varios golpes.",
     "Three new Grass moves: Leaf Tornado (leaf tornadoes that tear through enemies), Bullet Seed (a multi-hit burst of green seeds) and Trailblaze (a charge with a burst of leaves and tall grass). New upgrade \"Extra burst\" for multi-hit moves."]
  ], chg: [
    ["Ataques de Planta rediseñados: Látigo Cepa lanza dos látigos rectos, Hoja Afilada ya no vuelve (sólo al evolucionar), Tormenta Floral es ahora un aura de torbellino, Bomba Germen es una semilla explosiva de polen (sin rebotes), y Energibola, Rayo Solar y Campo de Hierba tienen animaciones nuevas.",
     "Grass moves reworked: Vine Whip throws two straight whips, Razor Leaf no longer returns (only once evolved), Petal Blizzard is now a whirlwind aura, Seed Bomb is an explosive pollen seed (no bouncing), and Energy Ball, Solar Beam and Grassy Terrain have new animations."],
    ["Evoluciones nuevas de Planta: Látigo Cepa (látigos en arco que arrastran al centro), Hoja Afilada (vuelve como bumerán), Bomba Germen (rebota una vez y explota dos veces), Energibola (explosión de energía al impactar), Rayo Solar (más duración y distancia), Ciclón de Hojas (frena y cancela golpes preparados), Recurrente (rebota entre enemigos) y Abrecaminos (escudo de hojas).",
     "New Grass evolutions: Vine Whip (arc whips that drag enemies to the centre), Razor Leaf (returns like a boomerang), Seed Bomb (bounces once and explodes twice), Energy Ball (energy blast on impact), Solar Beam (longer and farther), Leaf Tornado (slows and cancels prepared attacks), Bullet Seed (ricochets between enemies) and Trailblaze (leaf shield)."]
  ] },
  { d: '2026-11-18', title: ['Ataques de Fantasma', 'Ghost attacks'], new: [
    ['Tres ataques de Fantasma nuevos: Homenaje Póstumo (fantasmas invocados que persiguen y lamen), Hueso Sombra (hueso etéreo que se parte en astillas) y Ladrón Espectral (te escondes y saltas bajo el enemigo, con daño que se acumula). Nueva mejora «Torreta extra» para los ataques de torreta.',
     'Three new Ghost moves: Last Respects (summoned ghosts that chase and lick), Shadow Bone (an ethereal bone that breaks into splinters) and Spectral Thief (you hide and leap out under the enemy, with damage that stacks). New upgrade "Extra turret" for turret moves.'],
    ['Evoluciones nuevas de Fantasma: Lengüetazo (3 latigazos rápidos y más alcance), Bola Sombra (explosiones en área al final del alcance), Infortunio (maldición que arde 4 s, hasta 4 acumulaciones), Sombra Vil (rebota entre hasta 5 enemigos con la llama fantasma) y Viento Aciago (explosión final según los enemigos atrapados).',
     'New Ghost evolutions: Lick (3 quick lashes and more range), Shadow Ball (area explosions at the end of its range), Hex (a curse that burns for 4 s, up to 4 stacks), Shadow Sneak (ricochets between up to 5 enemies with the ghost flame) and Ominous Wind (final explosion based on the enemies it trapped).']
  ], chg: [
    ['Los ataques ya no cambian de nombre al evolucionar: conservan su nombre y sólo ganan potencia.',
     'Attacks no longer change name when they evolve: they keep their name and just gain power.']
  ] },
  { d: '2026-11-18', title: ['Tipos en la Pokédex', 'Types in the Pokédex'], new: [
    ['En la lista de la Pokédex, cada Pokémon que ya tienes muestra ahora los iconos de sus tipos junto al nombre.',
     'In the Pokédex list, each Pokémon you own now shows its type icons next to its name.']
  ] },
  { d: '2026-11-18', title: ['Estabilidad y rendimiento', 'Stability and performance'], chg: [
    ['Las medallas de maestría ahora se conceden al terminar la partida, sumando todas las victorias de la run de una vez (sus beneficios ya valían sólo para la siguiente partida). Las victorias de una partida cortada también cuentan al recuperarla.',
     'Mastery medals are now awarded when the run ends, adding up all the run\'s victories at once (their benefits already applied from the next run on). Victories from a run that was cut short also count when it is recovered.']
  ], fix: [
    ['Corregido un cuelgue total de la pestaña al ganar una medalla de maestría (por ejemplo, al llegar a 1.500 victorias con un Pokémon): el juego se quedaba congelado y había que cerrar la pestaña.',
     'Fixed a total tab freeze when earning a mastery medal (for example, when reaching 1,500 victories with a Pokémon): the game froze and the tab had to be closed.'],
    ['Al salir de una grieta de legendario, los árboles, rocas y hierba ya no desaparecen del mapa dejando un obstáculo invisible.',
     'After leaving a legendary rift, trees, rocks and grass no longer vanish from the map leaving an invisible obstacle behind.'],
    ['Si algo falla dentro de la partida (un ataque, un efecto o una pantalla), el juego sigue en vez de congelarse, y la pantalla de resumen siempre aparece al terminar.',
     'If something fails inside a run (an attack, an effect or a screen), the game keeps going instead of freezing, and the summary screen always shows up at the end.'],
    ['Si «Cargando…» tarda demasiado, aparece un botón para recargar; el arranque ya no se queda colgado esperando a la fuente o a la conexión.',
     'If "Loading…" takes too long, a reload button appears; startup no longer hangs waiting for the font or the connection.'],
    ['Menos tirones y menos memoria: las hojas de sprites se limitan por peso (importante en móviles), los efectos de los jefes se preparan por partes y el cielo de Ho-Oh y Moltres se redibuja menos veces.',
     'Fewer stutters and less memory: sprite sheets are capped by size (important on phones), boss effects are prepared in pieces and the Ho-Oh and Moltres skies are redrawn less often.'],
    ['El juego pausa el sonido con la pestaña oculta, deja de crear sonidos con la música en silencio y corta el ambiente de los jefes al acabar la partida.',
     'Sound now pauses when the tab is hidden, stops being generated while music is muted, and boss ambience is cut when a run ends.'],
    ['Se guarda un respaldo si tu partida local se corrompe, se avisa cuando el navegador no deja guardar y el progreso de la partida también se guarda al cambiar de pestaña.',
     'A backup is kept if your local save gets corrupted, you get a warning when the browser won\'t let the game save, and run progress is also saved when you switch tabs.'],
    ['Cooperativo: si un compañero esconde la pestaña, la subida de nivel de los demás ya no se queda esperándolo.',
     'Co-op: if a teammate hides their tab, everyone else\'s level-up no longer waits for them.']
  ] },
  { d: '2026-11-18', title: ['Móvil en horizontal, rehecho', 'Landscape mobile, rebuilt'], new: [
    ['Interfaz nueva para móvil en horizontal: la barra de arriba queda en una sola línea fina, el menú lateral pasa a una cuadrícula de iconos con nombre y desaparecen los textos largos y el pie de créditos, para que todo quepa sin rodar la pantalla.',
     'New landscape mobile interface: the top bar is now a single thin line, the side menu becomes a grid of icons with names, and long texts and the credits footer are gone so everything fits without scrolling.'],
    ['La pantalla de inicio se ve entera también en pantalla completa: la tarjeta del compañero, el rasgo y el botón de dificultad quedan a la vista.',
     'The home screen is now fully visible in fullscreen too: the partner card, trait and difficulty button stay in view.'],
    ['Pokédex en móvil: título, regiones y «Volver» comparten una línea, la búsqueda y el tipo van en otra y los filtros se esconden tras el botón «Filtros». La lista y la ficha ganan mucho más espacio.',
     'Pokédex on mobile: title, regions and Back share one line, search and type go on another, and the filters hide behind a Filters button. The list and detail get much more room.'],
    ['Dificultad, Mejoras, Maestría, Gacha, tiendas, login, elección de marea y subida de nivel se reorganizan en paneles lado a lado para pantallas bajas. En partida, la barra de arriba es más fina y el daño de la run queda en una etiqueta pequeña.',
     'Difficulty, Upgrades, Mastery, Gacha, shops, login, tide choice and level-up are rearranged into side-by-side panels for short screens. In a run, the top bar is thinner and run damage becomes a small tag.']
    ,['En partida con el móvil en horizontal: el botón de pausa y la etiqueta de daño ya no tapan la barra de arriba, los efectos activos suben pegados a ella, el mapa se ve más de cerca y los iconos de aliados son más pequeños. En la subida de nivel, el primer toque selecciona la carta y enseña su detalle, y el segundo la confirma. Tocar un Pokémon caído lo captura a la primera, sin que salga el joystick.',
     'In a run on a landscape phone: the pause button and the damage tag no longer cover the top bar, active effects sit right under it, the map is shown closer and ally icons are smaller. On level-up, the first tap selects the card and shows its detail, and the second confirms it. Tapping a fainted Pokémon captures it on the first try, without the joystick appearing.']
  ] },
  { d: '2026-11-18', title: ['Maestría de dos tipos', 'Dual-type mastery'], new: [
    ['Cada Pokémon puede ganar hasta 3 medallas de maestría por tipo, sin depender de nada más: la primera pide 1.500, 3.000 o 4.500 victorias (según el nivel del tipo), la segunda el doble y la tercera el cuádruple, y cada medalla da +1 nivel. La barra extra compartida ya no crece.',
     'Each Pokémon can now earn up to 3 mastery medals per type, with no other requirement: the first asks for 1,500, 3,000 or 4,500 victories (according to the type level), the second double and the third four times that, and each medal gives +1 level. The shared extra bar no longer grows.'],
    ['Los Pokémon de dos tipos también ganan maestría en el secundario, con eficiencia del 50 %: sus tres medallas piden el doble (2×, 4× y 8×).',
     'Dual-type Pokémon also gain mastery in the secondary type, at 50% efficiency: its three medals ask for double (2×, 4× and 8×).'],
    ['Los buffs de maestría de un Pokémon de dos tipos se reparten: los golpes de su tipo principal usan el 100 % del buff y los del secundario el 60 %; los stats base, la experiencia y la evolución usan el 80 % del principal más el 40 % del secundario. Los huecos de Trait siguen dependiendo sólo del tipo principal.',
     'A dual-type Pokémon\'s mastery buffs are now split: moves of its primary type use 100% of the buff and moves of the secondary use 60%; base stats, experience and evolution use 80% of the primary plus 40% of the secondary. Trait slots still depend only on the primary type.'],
    ['La ficha del Pokémon en la Pokédex muestra una tarjeta de maestría con la barra de cada tipo, divisorias por medalla y las medallas ganadas. En la lista, una medalla gris marca la maestría secundaria conseguida.',
     'The Pokémon detail in the Pokédex shows a mastery card with a bar for each type, a divider per medal and the medals earned. In the list, a grey medal marks an earned secondary mastery.']
  ], chg: [
    ['La medalla ya no da un +0,3 fijo al tipo secundario y la barra extra compartida dejó de crecer (lo ya ganado se conserva). Algunos niveles de maestría secundarios pueden bajar.',
     'The medal no longer gives a fixed +0.3 to the secondary type and the shared extra bar no longer grows (what you already earned is kept). Some secondary mastery levels may go down.']
  ] },
  { d: '2026-11-18', title: ['Nueva entrada de Kyogre', 'New Kyogre entrance'], new: [
    ['Kyogre tiene entrada propia en la grieta, «el Despertar del Océano»: el mar deja de respirar, las olas se detienen, las nubes empiezan a girar y las marcas de la piedra brillan un instante. Una columna de agua sube más allá del borde mientras el océano gira alrededor de la plataforma y una sombra enorme pasa por debajo; el suelo vibra y las gotas saltan de los charcos. La columna se abre y Kyogre emerge con el agua escurriéndole por el cuerpo; la columna cae como una cascada y las ondas se parten contra la plataforma. Te mira en silencio bajo relámpagos lejanos, abre las aletas y un pulso hace llegar una ola circular por los cuatro lados: la marea invade el suelo sin cubrir el centro y empieza la lluvia. Las aguas suben y bajan en sincronía y, con cada marea, los surcos brillan en azul. Su llamado hace vibrar los bloques de piedra y la lluvia se inclina hacia fuera; detrás de él se alza un arco de ola que se desploma en una neblina azul. Avanza sobre el agua poco profunda hasta el centro, un último pulso recorre los anillos y empieza la batalla.',
     'Kyogre has its own rift entrance, "the Awakening of the Ocean": the sea stops breathing, the waves go still, the clouds begin to spin and the marks in the stone flash for an instant. A column of water rises beyond the edge while the ocean turns around the platform and a huge shadow passes underneath; the floor shakes and droplets leap from the puddles. The column splits and Kyogre emerges with water streaming down its body; the column falls as a cascade and the waves break against the platform. It stares at you in silence under distant lightning, spreads its fins and a pulse sends a circular wave in from all four sides: the tide floods the floor without covering the center and the rain begins. The waters rise and fall in sync and, with each tide, the grooves glow blue. Its call makes the stone blocks vibrate and the rain slants outward; behind it an arch of wave rises and collapses into a blue mist. It advances over the shallow water to the center, one last pulse runs through the rings and the battle begins.'],
    ['La arena de Kyogre es nueva: la Plataforma del Océano, un círculo de piedra oscura en mitad del mar con placas en anillos, surcos grabados que brillan en azul, grietas, charcos, un disco central seco y cuatro bloques rotos con runas, uno en cada punto cardinal. Alrededor, el océano con rocas que aparecen y desaparecen entre las olas.',
     "Kyogre's arena is new: the Ocean Platform, a circle of dark stone in the middle of the sea with ring-shaped plates, engraved grooves that glow blue, cracks, puddles, a dry central disc and four broken blocks with runes, one at each cardinal point. All around, the ocean with rocks that appear and disappear between the waves."]
  ] },
  { d: '2026-11-18', title: ['Lugia más difícil, con furias', 'Harder Lugia, with furies'], new: [
    ['Lugia, jefe final de Johto, tiene un repertorio nuevo y mucho más difícil: Aerochorro que vuelve a apuntar, Tijera de Viento giratoria, Hidrobomba que corre hacia ti, Remolino en anillo, Jaula de Géiseres, Marea Viva en franjas con un solo hueco libre, Chubasco, Poder Pasado en tablero, Ráfaga Cortante con puntería predictiva y Buceo con onda de choque.',
     'Lugia, the final boss of Johto, has a new and much harder moveset: re-aiming Aeroblast, rotating Wind Scissors, Hydro Pump that runs toward you, ring-shaped Whirlpool, Geyser Cage, Rising Tide in lanes with a single free gap, Rain Squall, checkerboard Ancient Power, Cutting Gust with predictive aim and Dive with a shockwave.'],
    ['Lugia ahora se enfurece al perder 1/3 y 2/3 de su vida. Con cada furia sus ataques tienen más área, los avisos del suelo y sus ataques salen más rápido y sus proyectiles vuelan más deprisa.',
     'Lugia now enrages when it loses 1/3 and 2/3 of its health. With each fury its attacks cover more area, ground warnings and attacks come out faster and its projectiles fly faster.']
  ] },
  { d: '2026-11-18', title: ['Nueva entrada de Lugia', 'New Lugia entrance'], new: [
    ['La entrada de Lugia, jefe final de Johto, es nueva: «El mar pierde el compás». Bajo una tormenta, las olas chocan contra la roca, el agua invade los surcos de la arena y las inscripciones del suelo brillan un instante. De repente el sonido de las olas se corta: la lluvia sigue cayendo, los charcos quedan lisos como espejos y un brillo azul recorre los surcos hacia el centro. Una sombra enorme pasa bajo el agua, el mar gira alrededor de la arena en anillos luminosos y un relámpago deja ver una forma alada en el fondo. En el centro se abre un remolino y Lugia emerge despacio, sube hasta quedar suspendido sobre la arena y la lluvia se desvía a su alrededor. Abre las alas dos veces: la primera lanza una ráfaga circular que empuja el agua y la lluvia y hace vibrar los pilares; la segunda abre las nubes y deja ver su silueta contra el cielo. Lanza su llamado, las inscripciones se encienden una a una hasta formar un círculo completo y las olas encuentran de nuevo su compás. Inclina el cuerpo, te mira y da un último aleteo que apaga las runas: la tormenta ahora gira alrededor de la arena y empieza la batalla.',
     'Lugia\'s entrance, the final boss of Johto, is new: "The Sea Loses Its Rhythm". Under a storm, waves crash against the rock, water floods the grooves of the arena and the inscriptions in the floor flash for an instant. Suddenly the sound of the waves cuts out: the rain keeps falling, the puddles go flat as mirrors and a blue glow runs along the grooves toward the center. A huge shadow passes under the water, the sea turns around the arena in luminous rings and a lightning flash reveals a winged shape deep below. A whirlpool opens in the center and Lugia slowly rises from it, climbs until it hangs above the arena and the rain bends around it. It spreads its wings twice: the first throws a circular gust that pushes the water and rain outward and shakes the pillars; the second parts the clouds and shows its silhouette against the sky. It lets out its call, the inscriptions light up one by one until they form a full circle and the waves find their rhythm again. It leans forward, looks at you and flaps one last time, putting out the runes: the storm now circles the arena and the battle begins.'],
    ['La arena de Lugia es nueva: el Santuario de las Corrientes, una plataforma de piedra en mitad del océano con placas en anillos, inscripciones gastadas, surcos por los que corre el agua, charcos que reflejan el cielo, cuatro pilares rotos en los puntos cardinales y una cuenca en el centro. Alrededor, el mar bate la roca bajo la tormenta.',
     'Lugia\'s arena is new: the Sanctuary of the Currents, a stone platform in the middle of the ocean with ring-shaped plates, worn inscriptions, grooves where water runs, puddles that reflect the sky, four broken pillars at the cardinal points and a basin in the center. All around, the sea batters the rock under the storm.']
  ] },
  { d: '2026-11-18', title: ['Mewtwo más difícil, con furias', 'Harder Mewtwo, with furies'], new: [
    ['Mewtwo, jefe final de Kanto, tiene un repertorio nuevo y mucho más difícil: abanico de rayos, barrido giratorio, Visión del Futuro (cae donde estuviste), Aura Esférica con puntería predictiva, espiral de esferas, Campo Psíquico en tablero, estrella de ocho puntas, anillo de Bolas Sombrías, Salto en Cadena y Gravedad en dos ondas.',
     'Mewtwo, the final boss of Kanto, has a new and much harder moveset: fan of beams, rotating sweep, Future Sight (strikes where you have been), Aura Sphere with predictive aim, sphere spiral, checkerboard Psychic Field, eight-point star, Shadow Ball ring, Chain Jump and two-wave Gravity.'],
    ['Mewtwo ahora se enfurece al perder 1/3 y 2/3 de su vida. Con cada furia sus ataques tienen más área, los avisos del suelo y sus ataques salen más rápido y sus proyectiles vuelan más deprisa.',
     'Mewtwo now enrages when it loses 1/3 and 2/3 of its health. With each fury its attacks cover more area, ground warnings and attacks come out faster and its projectiles fly faster.']
  ] },
  { d: '2026-11-18', title: ['Nueva entrada de Mewtwo', 'New Mewtwo entrance'], new: [
    ['La entrada de Mewtwo, jefe final de Kanto, es nueva: «La Criación que se Liberó». En un laboratorio subterráneo, luces recorren las cápsulas de contención y se apagan; las pantallas parpadean y se quedan negras a la vez. Una luz de emergencia morada se enciende, la puerta del fondo se abre sola y Mewtwo avanza flotando mientras cables y piezas de metal se sueltan de las paredes y orbitan a su alrededor, y las cápsulas se apagan una a una. En la plataforma central extiende la mano: las piezas se congelan y las manda a los bordes. Abre los ojos, las marcas del suelo se encienden y una onda psíquica hace vibrar las cápsulas agrietadas. Baja la mano, todo cae de golpe, inclina la cabeza y empieza la batalla. La arena es nueva: el Laboratorio de Isla Nueva, con suelo de acero, rieles, cápsulas, monitores y una gran puerta.',
     'Mewtwo\'s entrance, the final boss of Kanto, is new: "The Creation That Broke Free". In an underground lab, lights run along the containment capsules and go out; the screens flicker and all die at once. A purple emergency light turns on, the far door opens by itself and Mewtwo floats in while cables and metal pieces tear loose from the walls and orbit him, and the capsules go dark one by one. On the central platform he reaches out a hand: the pieces freeze and he pushes them to the edges. He opens his eyes, the floor markings light up and a psychic wave rattles the cracked capsules. He lowers his hand, everything drops at once, he tilts his head and the battle begins. The arena is new: the New Island Lab, with a steel floor, rails, capsules, monitors and a huge door.'],
    ['Todas las peleas de jefe (de grieta y finales de región) empiezan con 3 segundos de tregua tras la animación de entrada: ni el jefe ni los jugadores reciben daño, y un escudo luminoso rodea a ambos (azul en los jugadores, dorado en el jefe).',
     'All boss fights (rift and regional finals) now start with 3 seconds of truce after the entrance animation: neither the boss nor the players take damage, and a glowing shield surrounds both (blue on players, gold on the boss).']
  ] },
  { d: '2026-11-18', title: ['Nuevos ataques de Agua', 'New Water moves'], new: [
    ['Tres ataques de Agua nuevos. Hidrocorte (físico, cuerpo a cuerpo): una cuchilla de agua se forma ante ti y corta en arco, con un 10% extra de probabilidad de crítico y mejoras de daño, área y crítico; al evolucionar (nivel 5 + Extensión) corta también hacia atrás. Burbuja Saltarina (especial): tres burbujas rápidas que rebotan de enemigo en enemigo y estallan tras el último rebote, con mejoras de daño, burbujas y rebotes máximos; al evolucionar (nivel 5 + Andanada) gana 4 rebotes y cura el 3% del daño causado. Shuriken de Agua (especial, multigolpe): shurikens hechas de agua que atraviesan al primer enemigo, con mejoras de daño, recarga, golpes mínimos y máximos y perforación; al evolucionar (nivel 5 + Andanada) vuelven como un bumerán.',
     "Three new Water moves. Aqua Cutter (physical, melee): a blade of water forms in front of you and cuts in an arc, with an extra 10% critical hit chance and upgrades for damage, area and critical chance; when evolved (level 5 + Extension) it also cuts backwards. Bouncy Bubble (special): three fast bubbles that bounce from enemy to enemy and burst after the last bounce, with upgrades for damage, bubbles and max bounces; when evolved (level 5 + Volley) it gains 4 bounces and heals 3% of the damage dealt. Water Shuriken (special, multi-hit): shurikens made of water that pierce the first enemy, with upgrades for damage, cooldown, minimum and maximum hits and piercing; when evolved (level 5 + Volley) they come back like a boomerang."]
  ], chg: [
    ['Rayo Burbuja ahora funciona como el Lanzallamas: un chorro sostenido en cono de muchas burbujas pequeñas que daña por tick (en vez de por burbuja), moja y frena.',
     "Bubble Beam now works like Flamethrower: a sustained cone jet of many small bubbles that deals damage per tick (instead of per bubble), soaks and slows."],
    ['Nuevas animaciones de Agua: Hidrobomba es un chorro de agua con flujo, espuma y ondas; Torbellino es un remolino en espiral sin tornados; Danza Lluvia hace llover con gotas de distinto tamaño, velocidad e inclinación, y cada gota salpica al caer.',
     "New Water move animations: Hydro Pump is a water jet with flow, foam and waves; Whirlpool is a spiral whirlpool with no tornadoes; Rain Dance makes it rain with drops of different size, speed and slant, and each drop splashes when it lands."]
  ] },
  { d: '2026-11-18', title: ['Detalles al subir de nivel', 'Level-up details'], new: [
    ['Las opciones al subir de nivel ahora vienen en cinco rarezas: Común, Poco común, Raro, Épico y Legendario. La rareza multiplica los números base de la habilidad y los de sus mejoras (×1,0 / ×1,1 / ×1,2 / ×1,3 / ×1,4) y se queda fija mientras dure la partida: si la consigues Legendaria, todas sus subidas serán Legendarias. Las cartas de mejora de estadísticas también tienen rareza. La rareza se ve en el color y el borde de cada carta (la Legendaria brilla) y la carta de detalles muestra cuánto aporta a cada número.',
     "Level-up choices now come in five rarities: Common, Uncommon, Rare, Epic and Legendary. Rarity multiplies the skill's base numbers and those of its upgrades (×1.0 / ×1.1 / ×1.2 / ×1.3 / ×1.4) and stays fixed for the whole run: if you get it as Legendary, all its level-ups are Legendary. Stat upgrade cards have rarity too. Rarity shows in each card's color and border (Legendary shines) and the details card shows how much it adds to each number."],
    ['Nueva mejora de entrenador «Suerte de rareza»: aumenta la probabilidad de que salgan rarezas altas en las cartas al subir de nivel.',
     'New trainer perk "Rarity luck": raises the chance of high rarities in level-up cards.']
  ], chg: [
    ['La carta de detalles al subir de nivel ahora muestra los números reales: daño, recarga, DPS aproximado, área, proyectiles, perforación y los efectos que aplica (quemadura, veneno, ralentización, aturdimiento y el estado de cada tipo), comparando el nivel actual con el siguiente. En las evoluciones y en los ataques nuevos también aparece la ficha completa.',
     'The level-up details card now shows real numbers: damage, cooldown, approximate DPS, area, projectiles, piercing and the effects it applies (burn, poison, slow, stun and the status of each type), comparing your current level with the next one. Evolutions and new moves also get the full sheet.'],
    ['Megacuerno hace más daño base (18 → 24) y ahora ataca en cuanto el enemigo entra en su alcance con la mira automática. Picadura tiene más alcance inicial.',
     'Megahorn deals more base damage (18 → 24) and now attacks as soon as the enemy enters its range with auto-aim. Bug Bite has more starting range.'],
    ['Nuevas animaciones de Bicho: Picadura son dos mandíbulas de hormiga que se cierran de lado; Zumbido, ondas de sonido en anillo con rayas de vibración; Megacuerno, un cuerno de escarabajo Hércules con dientes que embiste y retrocede; Viento Plata, ráfagas de viento en media luna con remolino en la punta y destellos de escamas. Todas crecen con el Área sin deformarse.',
     'New Bug move animations: Bug Bite is a pair of ant mandibles closing from the sides; Bug Buzz, ring-shaped sound waves with vibration marks; Megahorn, a toothed Hercules beetle horn that thrusts and recoils; Silver Wind, crescent gusts of wind with a swirl at the tip and scale glints. All of them grow with Area without distorting.'],
    ['En Ultra, el área de los ataques enemigos es un 50 % mayor, en vez del doble.',
     'In Ultra, enemy attack area is 50% larger, instead of double.'],
    ['Ya se puede saltar la animación de entrada de los jefes de la grieta de Kanto y Johto (Articuno, Zapdos, Moltres, Raikou, Entei, Suicune y Ho-Oh, además de Celebi y Mew): pulsa Espacio, Intro o Esc, o toca la pantalla. En cooperativo, la salta el anfitrión y se salta para todos.',
     'You can now skip the entrance animation of the Kanto and Johto rift bosses (Articuno, Zapdos, Moltres, Raikou, Entei, Suicune and Ho-Oh, plus Celebi and Mew): press Space, Enter or Esc, or tap the screen. In co-op, the host skips it and it is skipped for everyone.']
  ], fix: [
    ['Al elegir la marea puedes marcar la opción con las teclas 1 y 2, como al subir de nivel; Espacio o Intro confirman.',
     'When picking the tide you can select an option with keys 1 and 2, like on level-up; Space or Enter confirm.']
  ] },
  { d: '2026-11-17', title: ['Mega Mismagius', 'Mega Mismagius'], new: [
    ['Mew tiene entrada propia en la grieta, «la Presencia Imposible»: el sonido ambiente se apaga, los cristales pierden brillo y las partículas de luz se detienen en el aire. Un punto de luz crece hasta ser una esfera de cristal rosa con una silueta dentro y se cierra. Mew aparece detrás de ti, boca abajo, inclina la cabeza y se refleja en los cristales; sale disparado a ras de suelo, en espiral y en zigzag entre bloques y cristales, dejando estelas rosas. Se detiene en el centro y tres imágenes repiten sus gestos con retraso (dos se apagan y una vuelve a él). Con los ojos cerrados, una onda de luz recorre las líneas grabadas del suelo, sube polvo y los cristales vibran sin romperse; abre los ojos, su cola dibuja un arco, la luz se concentra y se disipa. Después la cámara se abre, da un paso y empieza la música de combate. La arena es nueva, el Santuario Psíquico: una cámara circular de placas púrpuras y grises con líneas circulares casi borradas, cristales rosas facetados y bloques bajos de piedra con runas.',
     'Mew has its own rift entrance, "the Impossible Presence": ambient sound fades, the crystals lose their glow and the light particles stop in mid-air. A point of light grows into a pink glass sphere with a silhouette inside, then closes. Mew appears behind you, upside down, tilts its head and is reflected in the crystals; it dashes at ground level, spirals up and zigzags between blocks and crystals, leaving short pink trails. It stops at the center and three images repeat its movements with a delay (two fade out, one returns to it). With its eyes closed, a wave of light runs along the engraved lines of the floor, dust rises and the crystals vibrate without breaking; it opens its eyes, its tail draws an arc, the light gathers and fades. Then the camera pulls back, it steps forward and the battle music starts. The arena is new, the Psychic Sanctuary: a circular chamber of purple and gray plates with almost-erased circular lines, faceted pink crystals and low stone blocks with runes.'],
    ['Articuno tiene entrada propia en la grieta, «la Llegada de la Ventisca»: en la cima de la montaña, de día claro, el viento sube y arrastra polvo y hojas secas; el cielo se oscurece y los picos desaparecen tras las nubes. Caen los primeros copos y la ventisca se vuelve cerrada, con remolinos de nieve a ras de suelo. La nieve se acumula en las grietas y detrás de las rocas, la tierra marrón se vuelve gris azulado y aparece una capa de hielo. Un destello azul en las nubes y la silueta lejana de Articuno, que baja en círculos; cada aleteo barre la nieve del campo. Abre las alas y una onda de frío corre del centro al borde congelando grietas y charcos; nacen cristales y algunos salen volando entre giros. En el punto más fuerte de la ventisca casi se pierde tras la cortina de nieve; grita, el viento aparta la nieve del centro y los cristales quedan suspendidos y brillando. Aterriza con una ráfaga circular y los cristales caen y se clavan en el hielo formando un marco. La arena es nueva: la Cima de la Montaña Nevada, una plataforma de tierra y roca con rocas que se cubren de nieve y un valle lejano entre nubes.',
     'Articuno has its own rift entrance, "the Coming of the Blizzard": on a clear day at the mountaintop, the wind rises and drags dust and dry leaves; the sky darkens and the peaks vanish behind clouds. The first flakes fall and the blizzard thickens, with snow whirls along the ground. Snow piles up in the cracks and behind the rocks, the brown earth turns blue-gray and a layer of ice appears. A blue flash in the clouds and the distant silhouette of Articuno, circling down; each wingbeat sweeps snow across the field. It spreads its wings and a wave of cold runs from the center to the edge freezing cracks and puddles; crystals sprout and some fly off spinning. At the blizzard\'s peak it is almost hidden behind the curtain of snow; it screams, the wind pushes the snow away from the center and the crystals hang in the air, glowing. It lands with a circular gust and the crystals fall and stick into the ice, framing the field. The arena is new: the Snowy Mountain Peak, a dirt and rock platform with rocks that gather snow and a distant valley among the clouds.'],
    ['Zapdos tiene entrada propia en la grieta, «la Furia de la Tormenta»: el viento sube y la niebla del mar cruza la plataforma; un trueno lejano y otro más cerca, el viento se apaga y queda un zumbido eléctrico que crece. Chispas amarillas abren grietas de luz en las nubes, un rayo cae en el mar tras la arena y por un instante la sombra de un ave enorme cruza las nubes. Zapdos sale de detrás del borde lejano y cruza el cielo (cada aleteo corre por los surcos del suelo), da una vuelta al perímetro dejando una estela, sube al centro, pliega las alas y se lanza en picado: al aterrizar, una onda eléctrica dibuja el círculo de la arena en los surcos. Eriza las plumas, abre las alas y grita: las columnas vibran y caen rayos en las nubes y en el mar. La arena es nueva, la Isla del Trueno: una plataforma de piedra oscura con surcos de antiguos rayos, columnas rotas, mar bravo y rocas a lo lejos. Alta Tensión ahora electrifica los surcos del suelo.',
     'Zapdos has its own rift entrance, "the Fury of the Storm": wind rises and sea mist crosses the platform; a distant thunderclap and another closer, the wind dies and only a growing electric hum remains. Yellow sparks open cracks of light in the clouds, lightning hits the sea behind the arena and for an instant the shadow of a huge bird crosses the clouds. Zapdos emerges from behind the far edge and crosses the sky (each wingbeat runs along the grooves in the floor), circles the perimeter leaving a trail, rises over the center, folds its wings and dives: on landing, an electric wave traces the circle of the arena in the grooves. It bristles its feathers, spreads its wings and screams: the pillars shake and lightning strikes the clouds and the sea. The arena is new, Thunder Island: a dark stone platform with grooves from ancient lightning, broken pillars, a rough sea and distant rocks. High Voltage now electrifies the grooves in the floor.'],
    ['Moltres tiene entrada propia en la grieta, «la Llama de la Isla»: el viento arrastra ceniza por el cráter, un rugido grave sube del suelo y las grietas de la plataforma de basalto se encienden una a una formando un camino curvo hasta el centro. Una columna de fuego irrumpe tras la arena y muestra la silueta de Moltres, que sube y se pierde en el humo; un destello rojo ilumina las nubes y se lanza en picado, cruza el campo a ras de suelo con fuego solo en las puntas de las alas, da una vuelta y sube al centro. Bate las alas (las llamas de las grietas se inclinan hacia fuera), aterriza con un anillo de fuego que corre por las grietas, abre las alas y llama mientras el humo del volcán se enciende por detrás. La arena es nueva: basalto, grietas de brasa, columnas hexagonales y lava en el fondo.',
     'Moltres has its own rift entrance, "the Flame of the Island": wind drags ash across the crater, a deep rumble rises from the ground and the cracks of the basalt platform light up one by one into a curved path to the center. A column of fire erupts behind the arena and shows Moltres\' silhouette, which rises and vanishes into the smoke; a red flash lights the clouds and he dives, sweeps the field low with fire only on his wingtips, circles and rises above the center. He beats his wings (the flames in the cracks lean outward), lands with a ring of fire running through the cracks, spreads his wings and calls as the volcano\'s smoke lights up from behind. The arena is new: basalt, ember cracks, hexagonal columns and lava far below.'],
    ['Ho-Oh tiene entrada propia en la grieta, «el Guardián del Arcoíris»: el cielo se cierra con viento fuerte, polvo, hojas y un trueno lejano, y de pronto el viento se detiene. Una pluma iridiscente baja girando, toca el suelo y una onda dorada revela los colores escondidos del altar y de las estelas. Las nubes se abren, un haz de luz ilumina la pluma y nace un arcoíris; una sombra enorme lo cruza y Ho-Oh aparece entre las nubes, da una vuelta dejando un rastro de siete colores y plumas luminosas, desciende, su ráfaga barre la niebla y aterriza sobre la pluma. Lanza su llamado, el arcoíris se intensifica, las nubes se apartan y la pluma se deshace en partículas que suben al cielo antes de la lucha.',
     'Ho-Oh has its own rift entrance, "the Guardian of the Rainbow": the sky closes with strong wind, dust, leaves and distant thunder, then the wind suddenly stops. An iridescent feather drifts down spinning, touches the ground and a golden wave reveals the hidden colors of the altar and the steles. The clouds open, a shaft of light lights the feather and a rainbow is born; a huge shadow crosses it and Ho-Oh appears among the clouds, circles leaving a seven-color trail and glowing plumes, descends, its gust sweeps the mist away and it lands on the feather. It calls out, the rainbow intensifies, the clouds part and the feather dissolves into particles rising to the sky before the fight.'],
    ['Entei tiene una entrada nueva en la grieta, «el Emperador de la Torre de Cristal»: la arena pierde el color, un latido grave y brasas pulsan en las grietas del suelo, los cristales se encienden por dentro con vetas doradas y rojas y muestran su silueta, y un palacio de cristal parpadea un instante y se deshace. Entei da dos pasos que encienden las grietas, te mira y ruge dos veces: los cristales vibran, se apagan y se deshacen en brasas que suben. La arena es ahora una plaza de obsidiana con un sello solar y cristales; tras el rugido, las grietas la iluminan y Entei se agacha y bufa antes de combatir.',
     'Entei has a new rift entrance, "the Emperor of the Crystal Tower": the arena loses its color, a deep heartbeat and embers pulse in the cracks of the floor, the crystals light up from within with gold and red veins and show his silhouette, and a crystal palace flickers for a moment and falls apart. Entei takes two steps that light up the cracks, stares at you and roars twice: the crystals shake, go dark and crumble into rising embers. The arena is now an obsidian plaza with a solar seal and crystals; after the roar the cracks light it up and Entei crouches and snorts before the fight.'],
    ['Suicune tiene entrada propia en la grieta: un viento frío y una niebla azul rodean la arena en silencio, puntos de luz dibujan un camino curvo hasta el centro y el agua poco profunda lo sigue. Suicune surge de la niebla, camina sobre el agua dejando ondas y purifica una mancha oscura a su paso; salta al centro, levanta la cabeza, forma un círculo de agua luminoso y lanza su llamada. Las ondas llegan al borde, el agua se evapora en niebla fina y la cámara se abre para el combate. La arena es una plaza lunar con seis columnas rúnicas.',
     'Suicune has its own rift entrance: a cold wind and blue mist surround the arena in silence, points of light trace a curved path to the center and shallow water follows it. Suicune emerges from the mist, walks on the water leaving ripples and purifies a dark stain on its way; it leaps to the center, raises its head, forms a luminous ring of water and sounds its call. The ripples reach the edge, the water evaporates into a thin mist and the camera opens up for the fight. The arena is a moonlit plaza with six runic columns.'],
    ['Raikou tiene entrada propia en la grieta: la arena se oscurece, el viento arrastra polvo, un trueno lejano y un golpe en el suelo. Arcos eléctricos corren por los monolitos hasta el centro, su silueta aparece en cada destello, cae un rayo y ruge con ondas de choque; luego corre media vuelta con un rastro eléctrico y frena frente a ti. La arena es una meseta de monolitos con pista y sello rúnicos.',
     'Raikou has its own rift entrance: the arena darkens, wind drags dust, distant thunder and a thud in the ground. Electric arcs run along the monoliths to the center, his silhouette shows in each flash, lightning strikes and he roars with shockwaves; then he sprints half a lap leaving an electric trail and skids to face you. The arena is a plateau of monoliths with a runic track and seal.'],
    ['Mismagius puede megaevolucionar con la megapiedra Mismagiusita. Sprite y animaciones propias en partida.',
     'Mismagius can mega evolve with the Mismagiusite mega stone. Custom sprite and animations in runs.'],
    ['Mega Mismagius es de tipo Fantasma y Siniestro: STAB y cartas de nivel de ambos tipos.',
     'Mega Mismagius is Ghost and Dark type: STAB and level-up cards of both types.'],
    ['La Mismagiusita cae al vencer la línea Misdreavus (0,2 %; más con Suerte de megapiedra). Misdreavus y Mismagius equipan la piedra en la ficha.',
     'Mismagiusite drops when you beat the Misdreavus line (0.2%; higher with Mega stone luck). Misdreavus and Mismagius can equip the stone on the profile screen.'],
    ['Si ya ganaste una dificultad, puedes jugarla en Ultra (en Endless, al llegar una vez a la Sentencia). El reloj va al triple, salen más Pokémon y el tope es el de Hyper. Salvajes y jefes se mueven un 70 % más rápido, atacan el doble de rápido y con el doble de área. Los avisos en el suelo salen el doble de rápido. No cuenta para el ranking.',
     'If you already beat a difficulty, you can play it in Ultra (in Endless, after reaching Judgment once). The clock runs three times as fast, more Pokémon spawn and the cap is Hyper\'s. Wild Pokémon and bosses move 70% faster, attack twice as fast and cover twice the area. Ground warnings go off twice as fast. It does not count for the leaderboard.']
  ], chg: [
    ['El daño del veneno en el tiempo ahora mezcla un poco de la vida máxima del enemigo con tu nivel; en los jefes, cada tic no puede pasar del 0,25 % de su vida.',
     'Poison damage over time now blends a slice of the foe\'s max HP with your level; on bosses, each tick is capped at 0.25% of their HP.'],
    ['La entrada de Celebi es nueva, «la Voz del Bosque»: en un claro de piedra antigua y seca cae una hoja, toca el suelo y vuelve a subir como si el tiempo corriera hacia atrás; luciérnagas verdes, cantos lejanos y un portal ovalado con un bosque antiguo que se ve por dentro, rodeado de hojas que giran en sentidos opuestos. Celebi sale de la luz, flota al centro, da una vuelta y deja caer una semilla que parte la piedra: brotan hierba, flores, helechos, enredaderas y una flor dorada, y los pilares se cubren de musgo. Por un instante la piedra aparece cubierta de musgo (otra época); luego una onda de luz, un anillo de hojas que se deshace en partículas y la cámara se abre para el combate. Al terminar quedan flores y hojas, pero la vegetación ya no bloquea: los cuatro pilares siguen siendo la única cobertura.',
     'Celebi has a new entrance, "the Voice of the Forest": in a clearing of ancient, dry stone a leaf falls, touches the ground and rises again as if time ran backwards; green fireflies, distant birdsong and an oval portal showing an ancient forest inside, ringed by leaves spinning in opposite directions. Celebi steps out of the light, floats to the center, circles once and drops a seed that splits the stone: grass, flowers, ferns, vines and a golden flower sprout, and the pillars are covered in moss. For an instant the stone shows up covered in moss (another era); then a wave of light, a ring of leaves that dissolves into particles, and the camera opens up for the fight. Some flowers and leaves remain afterwards, but the vegetation no longer blocks: the four pillars are still the only cover.'],
    ['La cinemática de megaevolución es mucho más elaborada, como en los juegos: oscuridad, chispas que convergen, rayos de luz con el símbolo Mega, esfera con anillos que se agrieta y estalla, y el símbolo que sube al aparecer la Mega.',
     'The Mega Evolution cinematic is much more elaborate, like in the games: darkness, converging sparks, light rays with the Mega symbol, a ringed sphere that cracks and bursts, and the symbol rising as the Mega appears.'],
    ['El Fuego Fatuo sigue siendo una llama flotante con carita, pero ahora dispara bolas de fuego (como Ascuas) en vez de otra llama con cara.',
     'Will-O-Wisp is still a floating flame with a little face, but it now shoots fireballs (like Ember) instead of another face flame.'],
    ['Lengüetazo ahora es una lengua que azota en arco, con pixel art detallado. Infortunio ya no salta como cadena: una llama fantasmal brota bajo el enemigo y se propaga por el suelo a los cercanos. Sombra Vil es una sombra que se arrastra por el suelo y sube bajo el enemigo en garras de oscuridad.',
     'Lick is now a tongue lashing in an arc, with detailed pixel art. Hex no longer jumps like a chain: a ghostly flame erupts under the enemy and spreads along the ground to nearby ones. Shadow Sneak is a shadow crawling along the ground and rising under the enemy in claws of darkness.'],
    ['Los ataques de Fantasma se ven mejor: Bola Sombra con remolino y brillo, Lengüetazo con una lengua espectral de verdad, Viento Aciago con anillos de píxeles y Maldición y Paso Fantasma con resplandor.',
     'Ghost moves look better: Shadow Ball with a swirl and shine, Lick with a real spectral tongue, Ominous Wind with pixel rings, and Curse and Phantom Force with a glow.'],
    ['Los ataques de Fuego se ven mucho mejor: bola de fuego con núcleo brillante, chorro del Lanzallamas con llamas que corren y chispas, arcos de Giro Fuego con estela, charcos de llamas más vivos, llama flotante con carita para Fuego Fatuo y sol con rayos más detallados.',
     'Fire moves look much better: fireball with a bright core, Flamethrower stream with flowing flames and sparks, Fire Spin arcs with trails, livelier flame patches, a floating flame with a little face for Will-O-Wisp, and a more detailed sun.'],
    ['La ficha del Pokémon en la colección usa dos columnas: identidad y estadísticas a la izquierda; megaevolución, naturaleza, habilidad y movimientos a la derecha.',
     'The Pokémon profile in the collection uses two columns: identity and stats on the left; Mega Evolution, nature, ability and moves on the right.'],
    ['La skin equipada se elige en un popup (vista previa del sprite y Confirmar); en la ficha solo ves la skin actual y el botón Cambiar.',
     'Equipped skins are chosen in a popup (sprite preview and Confirm); the profile only shows the current skin and a Change button.'],
    ['En la ficha de la colección, el sprite queda a la izquierda y los IVs a la derecha en barras de 0 a 31.',
     'On the collection profile, the sprite sits on the left and IVs on the right as bars from 0 to 31.'],
    ['Las barras de IV en la ficha cambian de color según el valor: rojo menor que 10, amarillo 10–19, azul 20–30 y verde con brillo en 31.',
     'IV bars on the profile change color by value: red below 10, yellow 10–19, blue 20–30, and green with shine at 31.'],
    ['En la colección ya no se usa la rareza del gacha: ni en la ficha, ni en la lista ni en los filtros.',
     'Gacha rarity is gone from the collection: not on the profile, list or filters.'],
    ['Filtro «No mostrar formas evolucionadas» en la colección (activo por defecto): solo salen especies elegibles como compañero al empezar una run.',
     'Collection filter “Don’t show evolved forms” (on by default): only species you can pick as partner at run start.'],
    ['Los sprites en listas y vitrinas pequeñas (colección, Mimikyu, etc.) se reducen para verse enteros, sin recortar.',
     'Sprites in small list/thumbnail frames (collection, Mimikyu shop, etc.) scale down to fit fully without clipping.'],
    ['La sección Megaevolución en la ficha de la colección tiene mejor jerarquía: título, vínculo con barra y bloques separados para la megapiedra.',
     'The Mega Evolution block on the collection profile has clearer hierarchy: title, bond bar and separate mega stone section.'],
    ['En la ficha, naturaleza, habilidad, MT y movimientos usan el mismo estilo de bloques con títulos y datos destacados.',
     'On the profile, nature, ability, TMs and moves use the same block style with titles and highlighted values.'],
    ['En la ficha, la naturaleza muestra el stat que sube en una insignia verde y el que baja en roja; si es neutra, una insignia gris.',
     'On the profile, nature shows the raised stat in a green badge and the lowered stat in red; neutral natures get a gray badge.'],
    ['En la ficha, la línea evolutiva es una cronología horizontal: sprite, nombre y nivel de cada forma (sin la base).',
     'The evolution line on the profile is a horizontal timeline: sprite, name and level for each form (excluding the base).'],
    ['La entrada de Entei en la grieta es más espectacular: polvo y rocas al saltar entre piedras, grieta que se abre bajo sus pies y se extiende por toda la arena, rugido con temblor de cámara más fuerte y llamas que saltan por las grietas y dejan charcos de fuego que queman si pisas encima durante el combate.',
     'Entei’s rift entrance is more spectacular: dust and rubble as it leaps between stones, a crack that opens under its feet and spreads across the whole arena, a roar with a stronger camera tremor, and flames that burst through the cracks and leave fire pools that burn you if you step on them during the fight.'],
    ['Las piedras del volcán de Entei ahora son basalto con vetas de lava y él salta de verdad sobre cada una. Las grietas brillan al rojo vivo y los charcos de lava, más grandes y con pixel art nuevo, queman a quien los pise.',
     'Entei’s volcano stones are now basalt with lava veins and he really leaps onto each one. The cracks glow red-hot, and the lava pools, bigger and with new pixel art, burn anyone who steps on them.'],
    ['En el menú y en la ficha, elegir Trait abre un popup con la lista completa, efecto visible y Confirmar (como las skins).',
     'On the menu and profile, choosing a Trait opens a popup with the full list, visible effects and Confirm (like skins).']
  ]},
  { d: '2026-11-17', title: ['Teclado', 'Keyboard'], fix: [
    ['Algunos eventos de teclado (atajos del sistema o extensiones) llegaban sin code ni key y lanzaban error en consola varias veces por partida.',
     'Some keyboard events (system shortcuts or extensions) arrived without code or key and threw console errors many times per run.']
  ]},
  { d: '2026-11-16', title: ['Entei en la grieta', 'Entei in the rift'], new: [
    ['Entei salta de piedra en piedra por el volcán de la grieta. Al caer en el centro, las grietas cruzan la arena y el rugido hace brotar llamas de ellas.',
     'Entei leaps from rock to rock across the rift volcano. When he lands in the center, cracks cross the arena and his roar sends flames up from them.']
  ]},
  { d: '2026-11-16', title: ['Dificultad en pantallas pequeñas', 'Difficulty on small screens'], fix: [
    ['En pantallas pequeñas la columna Región y Modo hace scroll entera; antes sólo Modo tenía barra y a veces no se veía.',
     'On small screens the Region and Mode column scrolls as a whole; before only Mode scrolled and could stay off-screen.'],
    ['Al abrir la pantalla de dificultad queda preseleccionado Fácil en Kanto; antes se marcaba la última dificultad desbloqueada (a menudo Endless).',
     'Opening the difficulty screen now preselects Easy in Kanto; before it picked the last unlocked tier (often Endless).']
  ]},
  { d: '2026-11-16', title: ['Celebi en la grieta', 'Celebi in the rift'], new: [
    ['Celebi aparece en el Claro Ancestral: el tiempo retrocede, se abre un portal y la piedra recuerda el bosque antes del combate.',
     'Celebi appears in the Ancient Clearing: time runs backward, a portal opens and the stone remembers the forest before the battle.'],
    ['El portal de Celebi es grande y muestra un bosque antiguo; la arena queda en niebla y el brote crece hasta un árbol enorme.',
     'Celebi’s portal is large and shows an ancient forest; the arena sits in mist and the sprout grows into a huge tree.'],
    ['Después del brote, el Claro Ancestral se llena de hierba, flores y árboles. La raíz del tronco grande no se cruza y, al crecer, tapa el sol.',
     'After the sprout, the Ancient Clearing fills with grass, flowers and trees. The big trunk’s roots cannot be crossed and, once grown, they block the sun.']
  ]},
  { d: '2026-11-16', title: ['Giratina Halloween', 'Halloween Giratina'], new: [
    ['Giratina tiene skin de Halloween en la tienda de Mimikyu (1000 calabazas), con sprite de forma Origen.',
     'Giratina has a Halloween skin in the Mimikyu shop (1000 pumpkins), with an Origin Forme sprite.'],
    ['Con la skin de Halloween de Giratina, sus ataques de tipo fantasma y dragón salen en verde espectral y éter.',
     'With Halloween Giratina, ghost- and dragon-type attacks use spectral green and ether palettes.']
  ], chg: [
    ['La skin de Halloween de Giratina tiene versión shiny Éter: cuerpo índigo profundo, ectoplasma cian y garras violeta.',
     'Giratina’s Halloween skin has an Éther shiny version: deep indigo body, cyan ectoplasm and violet claws.'],
    ['La skin de Halloween de Giratina usa escala visual propia para no tapar la pantalla en combate.',
     'Giratina’s Halloween skin uses its own draw scale so it does not cover the screen in combat.']
  ]},
  { d: '2026-11-16', title: ['Mega Giratina shiny', 'Shiny Mega Giratina'], chg: [
    ['El Mega Giratina shiny usa la paleta Inferno: carbón, alas en llamas blancas y dorado fundido.',
     'Shiny Mega Giratina uses the Inferno palette: charcoal body, white-flame wings and molten gold.']
  ]},
  { d: '2026-11-16', title: ['Shiny Dratini', 'Shiny Dratini line'], chg: [
    ['Los shiny de Dratini, Dragonair y Dragonite usan la paleta Aurora: cuerpo índigo y alas cian-menta.',
     'Shiny Dratini, Dragonair and Dragonite use the Aurora palette: indigo body and cyan-mint wings.']
  ]},
  { d: '2026-11-16', title: ['Mega Giratina', 'Mega Giratina'], new: [
    ['Giratina puede megaevolucionar con la megapiedra Giratinita. Sprite y animaciones propias en partida.',
     'Giratina can mega evolve with the Giratinite mega stone. Custom sprite and animations in runs.'],
    ['La Giratinita cae al vencer a Giratina (0,2 %; más con Suerte de megapiedra). En la ficha se equipa la piedra.',
     'Giratinite drops when you beat Giratina (0.2%; higher with Mega stone luck). The stone is equipped on the profile screen.']
  ], chg: [
    ['Un jefe shiny de la grieta o el jefe final de la región se captura siempre.',
     'A shiny rift boss or the region final boss is always caught.'],
    ['Un jefe de una especie que puede megaevolucionar tiene un 30 % de soltar su megapiedra. El resto de la línea sigue en 0,2–1 %.',
     'A boss of a species that can mega evolve has a 30% chance to drop its mega stone. The rest of the line stays at 0.2–1%.']
  ]},
  { d: '2026-11-16', title: ['Mega Dusknoir', 'Mega Dusknoir'], new: [
    ['Dusknoir puede megaevolucionar con la megapiedra Dusknoirita. Sprite y animaciones propias en partida.',
     'Dusknoir can mega evolve with the Dusknoirite mega stone. Custom sprite and animations in runs.'],
    ['La Dusknoirita cae al vencer la línea Duskull (0,2 %; más con Suerte de megapiedra). Duskull y Dusclops equipan la piedra en la ficha.',
     'Dusknoirite drops when you beat the Duskull line (0.2%; higher with Mega stone luck). Duskull and Dusclops can equip the stone on the profile screen.']
  ]},
  { d: '2026-11-16', title: ['Mega Dusknoir shiny', 'Shiny Mega Dusknoir'], chg: [
    ['El Mega Dusknoir shiny usa la paleta Canal: cuerpo turquesa de portal, marcas doradas en el vientre y guanteletes claros.',
     'Shiny Mega Dusknoir uses the Canal palette: portal-turquoise body, golden belly zigzags and pale gauntlets.']
  ]},
  { d: '2026-11-16', title: ['Sprites', 'Sprites'], chg: [
    ['El efecto visual de IV al 100 % queda desactivado de forma temporal hasta retocarlo.',
     'The 100% IV visual effect is temporarily disabled until it is reworked.']
  ], fix: [
    ['Tras el brillo de IVs al 100 %, los sprites del menú y de la colección dejaban de dibujarse (el juego pasaba null como opciones de dibujo).',
     'After the 100% IV aura, menu and collection sprites stopped drawing (the game passed null as draw options).'],
    ['Con gráficos en Bajo o en Automático reducido a ese nivel, el aura de IV al 100 % no se dibujaba (sí seguía el brillo shiny).',
     'With graphics on Low or Auto stepped down to that level, the 100% IV aura did not draw (shiny sparkles still did).'],
    ['En gráficos bajos el aura de IV al 100 % quedaba solo en el contorno: vuelve el modo híbrido completo (casca + dilatación).',
     'On low graphics the 100% IV aura was outline-only: full hybrid mode is back (shell + dilation).']
  ]},
  { d: '2026-11-15', title: ['IVs al 100 %', '100% IVs'], new: [
    ['Los Pokémon con IVs al 100 % (los seis stats en 31) muestran una aura brillante en la silueta en partida, menú, Pokédex y gacha.',
     'Pokémon with 100% IVs (all six stats at 31) show a bright silhouette aura in runs, the menu, Pokédex and gacha.']
  ]},
  { d: '2026-11-15', title: ['Ataques invisibles', 'Invisible attacks'], fix: [
    ['Si un sprite no cargaba, el fotograma entero fallaba: los ataques desaparecían y a los pocos segundos se cerraba la partida. Un sprite roto ya no tumba el dibujo ni la run.',
     'If a sprite failed to load, the whole frame died: attacks vanished and a few seconds later the run ended. A broken sprite no longer knocks out drawing or the run.']
  ]},
  { d: '2026-11-15', title: ['Sprites', 'Sprites'], fix: [
    ['A mitad de la partida los Pokémon podían quedarse sin sprite (sombra o bola gris) al reciclar las hojas de animación. Vuelven a dibujarse en cuanto se recargan.',
     'Mid-run, Pokémon could lose their sprite (a shadow or a grey blob) when animation sheets were recycled. They draw again as soon as the sheets reload.']
  ]},
  { d: '2026-11-15', title: ['Grieta de Mew', 'Mew rift'], new: [
    ['Mew (Kanto) entra en la grieta del templo psíquico con una presentación propia: el sonido baja, surgen luces rosadas y una burbuja, y Mew flota por la arena antes de que empiece el combate.',
     'Mew (Kanto) enters the psychic temple rift with its own entrance: the sound fades, pink lights and a bubble appear, and Mew floats across the arena before the fight starts.'],
    ['En la fase 1, Mew usa el Abanico Psíquico: flota, te sigue con la mirada, aparece un círculo rosa bajo él y unas líneas estrechas se abren en abanico. Mantiene la mira un instante y dispara varios rayos seguidos. El ancho del abanico y la cantidad de rayos cambian; es más fácil salir por el lado que huir en línea recta.',
     'In phase 1, Mew uses Psychic Fan: it floats, tracks you with its gaze, a pink circle appears under it and narrow lines open into a fan. It holds its aim for a moment and fires several beams in a row. Fan width and beam count change; stepping sideways is easier than running straight away.'],
    ['En la fase 2, Mew levanta una mano y dos o tres cristales avisan su línea antes de disparar astillas. Salir de la línea o poner un pilar de piedra en medio rompe el tiro.',
     'In phase 2, Mew raises a hand and two or three crystals telegraph their line before firing shards. Stepping off the line or putting a stone pillar in between breaks the shot.'],
    ['En la fase 2, Mew crea dos o tres copias. Solo la verdadera tiene sombra nítida y marca un círculo antes de la embestida: hay que salir de ese círculo, no seguir el movimiento de las imágenes.',
     'In phase 2, Mew creates two or three copies. Only the real one has a sharp shadow and marks a circle before the dash: leave that circle instead of following the images.'],
    ['En la fase 2, Mew suelta dos ondas en anillo. Cada una avisa una abertura y la siguiente la cambia de sitio: hay que cruzar el hueco y moverse otra vez. Quedarse en el borde no siempre salva.',
     'In phase 2, Mew releases two ring waves. Each one telegraphs an opening and the next one moves it: cross the gap and move again. Staying on the edge does not always save you.'],
    ['En la fase 3, Mew usa la Ruptura del Árbol del Inicio: sube al centro y se queda quieto, la luz baja, los cristales rosas laten y del suelo se levantan piedras hacia él. Luego abre los brazos y una onda cruza la arena. Los bloques de piedra y los cristales grandes la cortan; hay que esconderse detrás antes de que llegue. Al frenarla, esa cobertura se rompe y la siguiente pide otro sitio.',
     'In phase 3, Mew uses Rupture of the Tree of Beginning: it rises to the center and holds still, the light falls, the pink crystals pulse and stones lift off the floor toward it. Then it opens its arms and a wave crosses the arena. Stone blocks and large crystals cut it short; hide behind one before it arrives. Once it stops the wave, that cover breaks and the next pass needs another spot.']
  ], chg: [
    ['Mew en la grieta pega más fuerte: el Abanico Psíquico aprieta la pausa y dispara los rayos más seguidos; la Onda de Anéis deja menos hueco; las Fintas encadenan tres embestidas rápidas.',
     'Mew in the rift hits harder: Psychic Fan shortens the hold and fires beams closer together; the Ring Wave gap is smaller; Feints chain three quick lunges.']
  ]},
  { d: '2026-11-15', title: ['Megaevolución', 'Mega Evolution'], fix: [
    ['Al megaevolucionar, el compañero asume los tipos de su forma mega: en las cartas de nivel vuelven a salir ataques de esos tipos (p. ej. Dragón con Mega Charizard X).',
     'When mega evolving, your partner takes its mega form types: level-up cards include moves of those types again (e.g. Dragon with Mega Charizard X).']
  ]},
  { d: '2026-11-15', title: ['Grieta de Articuno', 'Articuno rift'], new: [
    ['Articuno (Kanto) lucha en su propia grieta: montaña de roca con cuatro pilares y una entrada con nevasca y descenso desde el cielo.',
     'Articuno (Kanto) fights in its own rift: a rocky mountain with four pillars and a blizzard entrance with a descent from the sky.'],
    ['En esa grieta los ataques cambian con la fase: Rajada de Nieve, Estilhaços de Hielo, Tornados de Hielo, Estacas de Hielo y Cierre Helado. La rajada persigue al jugador; los tornados arrastran; las estacas dividen la arena en cuatro sectores.',
     'In that rift the attacks change with the phase: Snow Gust, Ice Shards, Ice Tornadoes, Ice Stakes and Frozen Closure. The gust chases the player; tornadoes pull you in; stakes split the arena into four sectors.']
  ], fix: [
    ['En la grieta de Articuno, el primer ataque de hielo hacía desaparecer los sprites y acababa la partida. El combate sigue con normalidad.',
     'In the Articuno rift, the first ice attack made sprites vanish and ended the run. The fight now continues normally.']
  ]},
  { d: '2026-11-14', title: ['Quadro da run', 'Run frame'], chg: [
    ['El suelo nuevo y los disparos teledirigidos ya no frenan tanto la partida.',
     'Newly entered ground and homing shots no longer slow the run as much.']
  ]},
  { d: '2026-11-14', title: ['Partida trabada', 'Frozen run'], fix: [
    ['Si la partida se trababa a mitad, ahora vuelve al juego si la pantalla de elección se perdió, y si se corta del todo el progreso queda guardado.',
     'If the run froze mid-way, it now returns to play when a choice screen was lost, and if it dies completely the progress is kept.']
  ]},
  { d: '2026-11-14', title: ['Skins de Halloween', 'Halloween skins'], fix: [
    ['Al comprar una skin de Halloween, se desbloquea en toda la línea evolutiva (Gastly también da Haunter y Gengar) y se mantiene al evolucionar en la partida. Quien ya la había comprado recibe las formas que faltaban.',
     'Buying a Halloween skin unlocks it for the whole evolutionary line (Gastly also grants Haunter and Gengar) and it stays on when you evolve in a run. Anyone who already bought it receives the missing forms.']
  ]},
  { d: '2026-11-14', title: ['Mega Charizard X', 'Mega Charizard X'], fix: [
    ['El aviso al megaevolucionar a Charizard X mostraba el nombre de la forma Y o un hueco {y} en lugar del nombre correcto.',
     'The message when mega evolving into Mega Charizard X showed the Y form name or a stray {y} instead of the correct name.']
  ]},
  { d: '2026-11-14', title: ['Mega Dragapult shiny', 'Shiny Mega Dragapult'], chg: [
    ['El Mega Dragapult shiny usa la paleta Dourado: acentos ámbar y dardos dorados, escamas turquesa y cuerpo sombrío.',
     'Shiny Mega Dragapult uses the Golden palette: amber accents and golden darts, turquoise scales and a shadowy body.']
  ]},
  { d: '2026-11-14', title: ['Mega Dragapult', 'Mega Dragapult'], new: [
    ['Dragapult puede megaevolucionar con la megapiedra Dragapultita. Sprite y animaciones propias en partida.',
     'Dragapult can mega evolve with the Dragapultite mega stone. Custom sprite and animations in runs.'],
    ['La Dragapultita cae al vencer la línea Dreepy (0,2 %; más con Suerte de megapiedra). Dreepy y Drakloak equipan la piedra en la ficha.',
     'Dragapultite drops when you beat the Dreepy line (0.2%; higher with Mega stone luck). Dreepy and Drakloak can equip the stone on the profile screen.']
  ]},
  { d: '2026-11-14', title: ['Megapiedras', 'Mega stones'], chg: [
    ['Al vencer un jefe legendario (grieta o Sentencia de Arceus), hay un 30 % de que caiga una megapiedra de esa especie si puede megaevolucionar. El resto de la línea sigue con 0,2–1 %.',
     'When you beat a legendary boss (rift or Arceus Judgment), there is a 30% chance to drop a mega stone for that species if it can mega evolve. The rest of the line still uses 0.2–1%.']
  ]},
  { d: '2026-11-14', title: ['Mega Torterra shiny', 'Shiny Mega Torterra'], chg: [
    ['El Mega Torterra shiny usa la paleta Otoño: follaje cobre y ámbar, tierra cálida y flores doradas.',
     'Shiny Mega Torterra uses the Autumn palette: copper and amber foliage, warm earth and golden flowers.']
  ]},
  { d: '2026-11-14', title: ['Mega Torterra', 'Mega Torterra'], new: [
    ['Torterra puede megaevolucionar con la megapiedra Torterrita. Sprite y animaciones propias en partida.',
     'Torterra can mega evolve with the Torterrite mega stone. Custom sprite and animations in runs.'],
    ['La Torterrita cae al vencer la línea Turtwig (0,2 %; más con Suerte de megapiedra). Turtwig y Grotle equipan la piedra en la ficha.',
     'Torterrite drops when you beat the Turtwig line (0.2%; higher with Mega stone luck). Turtwig and Grotle can equip the stone on the profile screen.']
  ]},
  { d: '2026-11-14', title: ['Grieta de Moltres', 'Moltres rift'], new: [
    ['Moltres (Kanto) lucha en su propia grieta: cráter de ceniza con lava, puentes y cuatro rocas, y una entrada con meteoros.',
     'Moltres (Kanto) fights in its own rift: an ash crater with lava, bridges and four rocks, and a meteor entrance.'],
    ['En esa grieta los ataques cambian con la fase: Llamarada, Tornado de Fuego, Fisura, Pluma Ígnea e Incendio. El tornado arrastra al centro y sólo una embestida te saca; las grietas de lava y la pluma queman el suelo.',
     'In that rift the attacks change with the phase: Fire Blast, Fire Tornado, Fissure, Burning Feather and Wildfire. The tornado pulls you to the center and only a dash gets you out; the lava cracks and the feather burn the ground.']
  ]},
  { d: '2026-11-14', title: ['Grieta de Zapdos', 'Zapdos rift'], new: [
    ['Zapdos (Kanto) lucha en su propia grieta: arena inundada con islas secas y cuatro rocas, y una entrada con tormenta.',
     'Zapdos (Kanto) fights in its own rift: a flooded arena with dry islands and four rocks, and a storm entrance.'],
    ['En esa grieta los ataques cambian con la fase: Thundershock, Bico Broca, Thunderbolt, Canhão Zap y High-Voltage Siege. El asedio electrocuta el agua; las islas secas protegen.',
     'In that rift the attacks change with the phase: Thundershock, Drill Peck, Thunderbolt, Zap Cannon and High-Voltage Siege. The siege electrocutes the water; the dry islands protect you.']
  ]},
  { d: '2026-11-14', title: ['Skins', 'Skins'], fix: [
    ['Al evolucionar con una skin de Halloween (u otra) equipada, el compañero la mantiene en las siguientes formas de la misma línea si también la tienes en la colección.',
     'When you evolve with a Halloween (or other) skin equipped, your partner keeps it on later forms in the same line if you also own it on that form.']
  ]},
  { d: '2026-11-13', title: ['Grietas', 'Rifts'], chg: [
    ['Cada golpe contra un legendario de la grieta le quita como máximo un 1 % de su vida.',
     'Each hit against a rift legendary removes at most 1% of its health.'],
    ['Los legendarios de la grieta luchan en tres fases (100–70 %, 70–35 %, 35–0 %); en cada una se vuelven más duros.',
     'Rift legendaries fight in three phases (100–70%, 70–35%, 35–0%); each phase makes them tougher.'],
    ['El combate en la arena de la grieta dura 150 s (antes 120 s).',
     'The rift arena fight lasts 150 s (it used to be 120 s).']
  ]},
  { d: '2026-11-13', title: ['SpriteCollab', 'SpriteCollab'], new: [
    ['Nuevos Pokémon jugables con sprite del SpriteCollab: Rolycoly, Cufant y Bombirdier (gacha, colección y salvajes).',
     'New playable Pokémon with SpriteCollab sprites: Rolycoly, Cufant and Bombirdier (gacha, collection and wild).']
  ]},
  { d: '2026-11-13', title: ['Mega Feraligatr shiny', 'Shiny Mega Feraligatr'], chg: [
    ['El Mega Feraligatr shiny usa la paleta Obsidiana: cuerpo carbón, escamas violeta y acentos magenta.',
     'Shiny Mega Feraligatr uses the Obsidian palette: charcoal body, violet scales and magenta accents.']
  ]},
  { d: '2026-11-13', title: ['Mega Feraligatr', 'Mega Feraligatr'], new: [
    ['Feraligatr puede megaevolucionar con la megapiedra Feraligita. Sprite y animaciones propias en partida.',
     'Feraligatr can mega evolve with the Feraligite mega stone. Custom sprite and animations in runs.'],
    ['La Feraligita cae al vencer la línea Totodile (0,2 %; más con Suerte de megapiedra). Totodile y Croconaw equipan la pedra en la ficha.',
     'Feraligite drops when you beat the Totodile line (0.2%; higher with Mega stone luck). Totodile and Croconaw can equip the stone on the profile screen.']
  ]},
  { d: '2026-11-13', title: ['Mega Charizard X shiny', 'Shiny Mega Charizard X'], chg: [
    ['Al megaevolucionar, un Charizard shiny seguía con el arte del Mega Charizard X normal. El Mega Charizard X shiny ahora tiene cuerpo rojo, barriga y interior del ala gris oscuro y llamas de humo gris.',
     'When mega evolving, a shiny Charizard still used the normal Mega Charizard X artwork. Shiny Mega Charizard X now has a red body, dark grey belly and inner wings, and grey smoke flames.']
  ]},
  { d: '2026-11-13', title: ['Perks de entrenador', 'Trainer perks'], chg: [
    ['Imán, Fortuna, Cambio de cartas y Veto dejan de ser mejoras del Pokémon y pasan a Mejoras de entrenador (valen con cualquier compañero). El mayor nivel que tenías en un Pokémon se conserva en el entrenador; lo quitado del Pokémon devuelve el 50 % de las Pokémonedas.',
     'Magnet, Fortune, Card reroll and Ban are no longer Pokémon upgrades and move to Trainer upgrades (they apply with any partner). The highest level you had on one Pokémon carries over to the trainer; removed Pokémon levels refund 50% of the PokéCoins.'],
    ['En entrenador, Cambio de cartas sube a 5 niveles (antes Cambio extra tenía 4).',
     'On the trainer, Card reroll now goes up to 5 levels (Extra reroll used to cap at 4).']
  ]},
  { d: '2026-11-13', title: ['Rayquaza de Halloween', 'Halloween Rayquaza'], new: [
    ['Rayquaza tiene skin de Halloween en la tienda de Mimikyu (1000 calabazas). En Hoenn, el Rayquaza jefe sale con esa skin mientras dura el evento.',
     'Rayquaza has a Halloween skin in Mimikyu’s shop (1000 pumpkins). In Hoenn, the boss Rayquaza appears with that skin while the event lasts.'],
    ['Con la skin de Halloween de Rayquaza, sus ataques de tipo dragón salen en cian y violeta.',
     'With Rayquaza’s Halloween skin, its Dragon-type attacks come out in cyan and violet.']
  ]},
  { d: '2026-11-13', title: ['Pidgey', 'Pidgey'], chg: [
    ['El Pidgey shiny, el Pidgeotto shiny y el Pidgeot shiny pasan a ser de aurora: alas violetas, pecho rosado, mejillas magenta y cresta al atardecer, para distinguirse del marrón normal.',
     'Shiny Pidgey, Pidgeotto and Pidgeot turn aurora-themed: violet wings, pink chest, magenta cheeks and a sunset crest, to stand apart from the normal brown.']
  ]},
  { d: '2026-11-13', title: ['Lugia de Halloween', 'Halloween Lugia'], new: [
    ['Lugia tiene skin de Halloween en la tienda de Mimikyu. En Johto, el Lugia jefe sale con esa skin mientras dura el evento.',
     'Lugia has a Halloween skin in Mimikyu’s shop. In Johto, the boss Lugia appears with that skin while the event lasts.']
  ], chg: [
    ['Las skins de Halloween de la tienda de Mimikyu cuestan 500 calabazas para los iniciales, 300 para los comunes y 1000 para los legendarios.',
     'Halloween skins in Mimikyu’s shop cost 500 pumpkins for starters, 300 for common Pokémon and 1000 for legendaries.']
  ]},
  { d: '2026-11-13', title: ['Amuleto shiny', 'Shiny Charm'], new: [
    ['Nueva pestaña Permanentes en la Mochila. Al completar la Pokédex de una región (Colección), obtienes el Amuleto shiny de esa región: duplica la probabilidad de shiny en su banner del gacha y en partidas de ese mapa.',
     'New Permanents tab in the Bag. When you complete a region’s Pokédex (Collection), you get that region’s Shiny Charm: it doubles the shiny chance on its gacha banner and in runs on that map.']
  ]},
  { d: '2026-11-13', title: ['Brazos Largos', 'Long Reach'], new: [
    ['Nueva mejora permanente en cada Pokémon: Brazos Largos (+6 % de alcance en ataques cuerpo a cuerpo por nivel, hasta 8 niveles). Sólo cuenta en los movimientos con etiqueta Cuerpo a cuerpo.',
     'New permanent upgrade on each Pokémon: Long Arms (+6% melee attack reach per level, up to 8 levels). Only applies to moves tagged Melee.']
  ]},
  { d: '2026-11-13', title: ['Estados de tipo', 'Type status'], new: [
    ['Cada tipo de ataque, salvo Normal, deja una marca al golpear: agua encharca y ataca más despacio, eléctrico paraliza, planta absorbe vida, hielo puede congelar, lucha deja vulnerable, tierra ancla, volador desvía disparos, psíquico confunde, roca estalla en grietas, siniestro corta la cura, acero rompe armadura y hada baja el daño enemigo.',
     'Every attack type except Normal leaves a mark on hit: Water soaks and attacks more slowly, Electric paralyzes, Grass leeches, Ice can freeze, Fighting exposes, Ground anchors, Flying throws off shots, Psychic confuses, Rock bursts into cracks, Dark cuts healing, Steel breaks armor and Fairy lowers enemy damage.'],
    ['Fantasma atraviesa enemigos desde el primer golpe y pega más si el objetivo ya arde, está envenenado o pierde vida con el tiempo. Dragón pega más cuanto menos vida le queda al enemigo.',
     'Ghost passes through foes from the first hit and hits harder if the target is already burning, poisoned or losing health over time. Dragon hits harder the less health the foe has left.']
  ]},
  { d: '2026-11-12', title: ['Multi-golpe', 'Multi-hit'], new: [
    ['Nuevos ataques bicho: Misil Aguja (varias agujas seguidas), Megacuerno (cornada), Viento Plata (cono plateado) y Doble Aguijón (izquierda y derecha). Los que pegan llevan Infestación.',
     'New Bug moves: Pin Missile (several needles in a row), Megahorn (horn thrust), Silver Wind (silver cone) and Twinneedle (left and right). Damaging ones carry Infestation.'],
    ['Multigolpe, en cada Pokémon, y Instinto múltiple, del entrenador, suben el mínimo y el máximo de los multi-golpe. De serie Misil Aguja pega de 2 a 5 veces y Doble Aguijón pega 2.',
     'Multi-hit, on each Pokémon, and Multi instinct, from the trainer, raise the minimum and maximum of multi-hit moves. By default Pin Missile hits 2 to 5 times and Twinneedle hits 2.']
  ]},
  { d: '2026-11-12', title: ['Infestación', 'Infestation'], new: [
    ['Los ataques de bicho infligen Infestación: el golpe enlaza a ese enemigo con otros cercanos y, mientras dura, el daño que recibe cualquiera de ellos también lo reciben los demás, venga de un ataque, de un compañero, de quemadura o de veneno. Unos mosquitos revolotean a su alrededor.',
     'Bug moves inflict Infestation: the hit links that foe with others nearby and, while it lasts, damage any of them takes is also taken by the rest, whether it comes from an attack, an ally, burn or poison. Mosquitoes flutter around them.'],
    ['El daño compartido de Infestación empieza al 60 %. Dos mejoras nuevas en cada Pokémon: Enjambre (+1 enemigo enlazado) y Eslabón (+10 % de ese daño compartido, hasta el 100 %).',
     'Infestation shared damage starts at 60%. Two new Pokémon upgrades: Swarm (+1 linked foe) and Link (+10% of that shared damage, up to 100%).']
  ]},
  { d: '2026-11-12', title: ['Rayo Señal', 'Signal Beam'], chg: [
    ['Rayo Señal ya no rebota: apunta un láser al enemigo más cercano, lo atraviesa hasta el final del alcance y, si ese cae, gira hacia el siguiente. Dura un tiempo, el Área lo ensancha y no vuelve a disparar hasta que el haz se apaga.',
     'Signal Beam no longer bounces: it aims a laser at the nearest foe, passes through to the end of its range and, if that foe falls, turns toward the next. It lasts a while, Area makes it wider, and it does not fire again until the beam goes out.']
  ]},
  { d: '2026-11-11', title: ['Invasión', 'Invasion'], new: [
    ['A veces, en una partida en solitario, un entrenador invade el mapa. Luchas contra su Pokémon en una arena y, si ganas, vuelves al mismo sitio.',
     'Sometimes, in a solo run, a trainer invades the map. You fight their Pokémon in an arena and, if you win, you return to the same spot.'],
    ['En Kanto también puede aparecer un Cazabichos, con Caterpie, Metapod, Butterfree, Weedle, Kakuna, Beedrill, Paras o Parasect.',
     'In Kanto a Bug Catcher can also show up, with Caterpie, Metapod, Butterfree, Weedle, Kakuna, Beedrill, Paras or Parasect.'],
    ['En Kanto también puede aparecer el Teniente Surge, con Voltorb, Pikachu o Raichu.',
     'In Kanto Lt. Surge can also show up, with Voltorb, Pikachu or Raichu.'],
    ['En Kanto también puede aparecer Erika, con Victreebel, Tangela o Vileplume.',
     'In Kanto Erika can also show up, with Victreebel, Tangela or Vileplume.'],
    ['En Kanto también puede aparecer Koga, con Koffing, Muk o Weezing.',
     'In Kanto Koga can also show up, with Koffing, Muk or Weezing.'],
    ['En Kanto también puede aparecer Sabrina, con Kadabra, Mr. Mime, Venomoth o Alakazam.',
     'In Kanto Sabrina can also show up, with Kadabra, Mr. Mime, Venomoth or Alakazam.'],
    ['En Kanto también puede aparecer Blaine, con Growlithe, Ponyta, Rapidash o Arcanine.',
     'In Kanto Blaine can also show up, with Growlithe, Ponyta, Rapidash or Arcanine.'],
    ['En Kanto también puede aparecer Giovanni, con Rhyhorn, Dugtrio, Nidoqueen o Nidoking.',
     'In Kanto Giovanni can also show up, with Rhyhorn, Dugtrio, Nidoqueen or Nidoking.']
  ], chg: [
    ['El Pokémon de la invasión tiene diez veces más vida, y su nivel queda entre un 20 % y un 50 % por encima del tuyo.',
     'The invasion Pokémon has ten times the health, and its level lands between 20% and 50% above yours.'],
    ['Cada golpe contra el Pokémon de la invasión le quita como máximo un 1 % de su vida.',
     'Each hit against the invasion Pokémon removes at most 1% of its health.'],
    ['En Kanto, Brock puede traer a Geodude, Onix, Zubat o Vulpix, y Misty a Staryu, Starmie o Psyduck.',
     'In Kanto, Brock can bring Geodude, Onix, Zubat or Vulpix, and Misty can bring Staryu, Starmie or Psyduck.'],
    ['El fondo del cartel de la invasión cambia según el entrenador.',
     'The invasion poster background changes to match the trainer.']
  ] },
  { d: '2026-11-11', title: ['Halloween', 'Halloween'], chg: [
    ['Mientras dura Halloween, la partida también suena con el tema lento de suspense; jefes y grietas siguen con su música.',
     'While Halloween lasts, the run also plays the slow suspense theme; bosses and rifts keep their own music.']
  ] },
  { d: '2026-11-11', title: ['Cámara', 'Camera'], chg: [
    ['Durante la partida la cámara está más lejos: se ve más terreno y los Pokémon se ven más pequeños. Las barras, las cartas y el joystick siguen del mismo tamaño.',
     'During a run the camera sits farther back: you see more terrain and the Pokémon look smaller. The bars, the cards and the joystick stay the same size.']
  ] },
  { d: '2026-11-11', title: ['Shiny', 'Shiny'], chg: [
    ['El Pikachu shiny pasa a ser azul noche, con las mejillas amarillas, para distinguirse del amarillo normal.',
     'Shiny Pikachu turns night blue, with yellow cheeks, so it stands apart from the normal yellow one.'],
    ['El Pichu shiny pasa a ser azul noche, con las mejillas amarillas, para distinguirse del amarillo normal.',
     'Shiny Pichu turns night blue, with yellow cheeks, so it stands apart from the normal yellow one.'],
    ['El Raichu shiny pasa a ser azul noche, con la barriga, las orejas y la cola amarillas.',
     'Shiny Raichu turns night blue, with a yellow belly, ears and tail.'],
    ['El Magnemite shiny, el Magneton shiny y el Magnezone shiny pasan a ser de latón, con los polos rojo y azul. La antena del Magnezone pasa a cobre.',
     'Shiny Magnemite, Magneton and Magnezone turn brass, with red and blue poles. Magnezone\'s antenna turns copper.']
  ], new: [
    ['Los Pokémon shiny sueltan chispas quietas a su alrededor: aparecen y se apagan, en el menú, la colección, el gacha y la partida.',
     'Shiny Pokémon shed still sparkles around them: they appear and fade, in the menu, the collection, the gacha and the run.'],
    ['En la Pokédex, el interruptor Normal / Shiny de tu compañero lo elige al momento, igual que en el menú principal.',
     'In the Pokédex, the Normal / Shiny switch on your partner picks it right away, the same as on the main menu.']
  ] },
  { d: '2026-11-11', title: ['Gengar', 'Gengar'], chg: [
    ['El Gengar shiny pasa a ser blanco, con sombra gris, para no confundirse con el morado normal.',
     'Shiny Gengar turns white, with a grey shadow, so it no longer blends in with the normal purple one.']
  ] },
  { d: '2026-11-11', title: ['Sprites', 'Sprites'], fix: [
    ['Al publicar sprites nuevos (shiny, skins), el juego ya no se queda con la imagen vieja en caché.',
     'When new sprites ship (shiny, skins), the game no longer keeps the old cached image.']
  ] },
  { d: '2026-11-11', title: ['Megaevolución', 'Mega Evolution'], fix: [
    ['Al megaevolucionar, un Gengar shiny se quedaba con el dibujo normal. El Mega Gengar shiny ahora tiene el cuerpo blanco y los pinchos rosa.',
     'When mega evolving, a shiny Gengar kept the normal artwork. Shiny Mega Gengar now has a white body and pink spikes.']
  ] },
  { d: '2026-11-10', title: ['Partida', 'Run'], new: [
    ['Durante la partida, un marcador arriba a la derecha muestra el daño de cada ataque y el de la quemadura, el veneno y el contacto, con el porcentaje de cada uno.',
     'During a run, a counter at the top right shows each attack’s damage and the damage from burn, poison and contact, with the share of each one.'],
    ['El radar de baúles (mejora Mapa del tesoro) es más grande, alcanza más lejos y muestra el terreno, los enemigos como puntos rojos y los baúles con un icono.',
     'The chest radar (Treasure Map upgrade) is larger, reaches farther and shows the terrain, enemies as red dots and chests as an icon.']
  ], chg: [
    ['La marea llena unos 8 de cada 10 huecos del elenco (ahora hay 10 especies por tramo). Curar, escudar, invocar y el corredor son papeles, no especies fijas, y a veces otro salvaje nace con uno de esos papeles.',
     'The tide fills about 8 of every 10 cast slots (there are now 10 species per tier). Healing, shields, summoning and the runner are roles, not fixed species, and sometimes another wild Pokémon is born with one of those roles.'],
    ['Las mareas ya sólo son elementales, en todas las dificultades y en Endless: un enjambre de un tipo, o salvajes que resisten a un tipo. Se fueron las de región, las de defensa física o especial, la veloz y las de formas básicas.',
     'Tides are only elemental now, on every difficulty and in Endless: a swarm of one type, or wild Pokémon that resist a type. Region tides, physical or special defense tides, the swift tide and first-form tides are gone.']
  ] },
  { d: '2026-11-10', title: ['Gacha', 'Gacha'], chg: [
    ['En cada banner del gacha, todas las formas iniciales tienen la misma probabilidad. Ya no hay tasas por estrellas, ni pity de 5★, ni garantía de Épica en la tirada ×10.',
     'On every gacha banner, all first forms have the same odds. Star rates, the 5★ pity and the Epic guarantee on the ×10 pull are gone.']
  ] },
  { d: '2026-11-10', title: ['Halloween', 'Halloween'], new: [
    ['Magnemite, Magneton y Magnezone tienen la skin de Halloween: el cuerpo es una calabaza linterna gastada, con un pedazo de menos y cera que escurre, y los imanes son de hierro.',
     'Magnemite, Magneton and Magnezone have the Halloween skin: the body is a worn pumpkin lantern, with a missing chunk and dripping wax, and the magnets are iron.'],
    ['La skin de Halloween de Magnemite, Magneton y Magnezone tiene versión shiny: la calabaza pasa a verde espectral, la vela a magenta y las puntas de los imanes a ámbar y hielo.',
     'The Halloween skin of Magnemite, Magneton and Magnezone has a shiny version: the pumpkin turns spectral green, the candle turns magenta and the magnet tips turn amber and ice.'],
    ['Con la skin de Halloween, los ataques de tipo Eléctrico de Magnemite, Magneton y Magnezone salen de un verde neón.',
     'With the Halloween skin, Magnemite, Magneton and Magnezone’s Electric attacks come out neon green.'],
    ['La Tienda Mimikyu también cambia calabazas por la skin de Halloween de Magnemite (1000 calabazas).',
     'The Mimikyu Shop also trades pumpkins for Magnemite’s Halloween skin (1000 pumpkins).'],
    ['Mewtwo tiene la skin de Halloween: el cuerpo es negro, con barriga y cola de verde neón, ojos verdes, colmillos y garras.',
     'Mewtwo has the Halloween skin: a black body, with a neon-green belly and tail, green eyes, fangs and claws.'],
    ['La skin de Halloween de Mewtwo tiene versión shiny: el cuerpo sigue negro y el verde neón de la barriga, la cola y los ojos pasa a magenta.',
     'Mewtwo’s Halloween skin has a shiny version: the body stays black and the neon green on the belly, tail and eyes turns magenta.'],
    ['Con la skin de Halloween, los ataques de tipo Psíquico de Mewtwo salen de un verde neón.',
     'With the Halloween skin, Mewtwo’s Psychic attacks come out neon green.'],
    ['Durante el evento, el Mewtwo jefe de Kanto aparece con la skin de Halloween.',
     'During the event, the Kanto boss Mewtwo appears with the Halloween skin.'],
    ['Pokédex, Maestría, Investigación, Mochila, Misiones, Amigos, Ranking, la elección de nivel, el cierre de la partida, Ajustes, Novedades y Mejoras llevan la piel de Halloween mientras dura el evento. Al terminar, vuelven a la interfaz de siempre.',
     'The Pokédex, Mastery, Research, Bag, Missions, Friends, Ranking, the level-up choice, the run-end screen, Settings, News and Upgrades wear the Halloween skin while the event lasts. When it ends, they return to the usual interface.'],
    ['Squirtle, Wartortle y Blastoise tienen la skin de Halloween: el caparazón es una calabaza y el cuerpo es un zombi, con ojos huecos y heridas.',
     'Squirtle, Wartortle and Blastoise have the Halloween skin: the shell is a pumpkin and the body is a zombie, with hollow eyes and wounds.'],
    ['La skin de Halloween de Squirtle, Wartortle y Blastoise tiene versión shiny: el cuerpo es violeta y el caparazón, verde espectral.',
     'The Halloween skin of Squirtle, Wartortle and Blastoise has a shiny version: the body is violet and the shell is spectral green.'],
    ['La Tienda Mimikyu también cambia calabazas por la skin de Halloween de Squirtle.',
     'The Mimikyu Shop also trades pumpkins for Squirtle’s Halloween skin.'],
    ['La Tienda Mimikyu también cambia calabazas por la skin de Halloween de Mewtwo (5000 calabazas).',
     'The Mimikyu Shop also trades pumpkins for Mewtwo’s Halloween skin (5000 pumpkins).'],
    ['Gastly, Haunter y Gengar tienen la skin de Halloween: van disfrazados con una sábana. La humareda de Gastly es roja y la boca es una llama; Haunter y Gengar tienen un ojo rojo y el otro rasgado.',
     'Gastly, Haunter and Gengar have the Halloween skin: they wear a sheet costume. Gastly’s smoke is red and his mouth is a flame; Haunter and Gengar have one red eye and one torn eye.'],
    ['La Tienda Mimikyu también cambia calabazas por la skin de Halloween de Gastly (1000 calabazas).',
     'The Mimikyu Shop also trades pumpkins for Gastly’s Halloween skin (1000 pumpkins).'],
    ['Con la skin de Halloween, los ataques de tipo Fantasma de Gastly, Haunter y Gengar salen rojos, del color de la llama.',
     'With the Halloween skin, Gastly, Haunter and Gengar’s Ghost attacks come out red, the color of the flame.'],
    ['La skin de Halloween de Gastly, Haunter y Gengar tiene versión shiny: la sábana pasa a azul de luna y el rojo de la humareda, la llama y el ojo pasa a ciano.',
     'The Halloween skin of Gastly, Haunter and Gengar has a shiny version: the sheet turns moon blue and the red of the smoke, the flame and the eye turns cyan.'],
    ['La Mochila tiene una pestaña de Halloween con las calabazas guardadas.',
     'The Bag has a Halloween tab showing your saved pumpkins.'],
    ['Con la skin de Halloween, los ataques de tipo Agua de Squirtle, Wartortle y Blastoise salen de un verde neón, como residuos tóxicos.',
     'With the Halloween skin, Squirtle, Wartortle and Blastoise’s Water attacks come out a neon green, like toxic waste.']
  ], chg: [
    ['En el banner de Halloween del gacha, la probabilidad de shiny es un 15 % mayor (1,15 % por tirada en vez del 1 % habitual).',
     'On the gacha Halloween banner, shiny odds are 15% higher (1.15% per pull instead of the usual 1%).'],
    ['En Halloween, cada Pokémon derrotado tiene un 2 % de dejar una calabaza (~50 por cada 2500 derrotas); se guardan al terminar la partida.',
     'During Halloween, each defeated Pokémon has a 2% chance to drop a pumpkin (~50 per 2500 defeats); they are saved when the run ends.'],
    ['Los legendarios de las grietas tienen un 20 % de dejar 10 calabazas al derrotarlos (evento de Halloween).',
     'Rift legendaries have a 20% chance to drop 10 pumpkins when defeated (Halloween event).']
  ] },
  { d: '2026-11-09', title: ['Halloween', 'Halloween'], new: [
    ['Durante el evento, la interfaz de la partida pasa a Halloween y cuenta las calabazas de esa run. Al acabar el evento, vuelve la de siempre.',
     'During the event, the in-run interface switches to Halloween and counts that run\'s pumpkins. When the event ends, the usual interface returns.'],
    ['La pantalla de inicio también lleva la piel de Halloween mientras dura el evento: el menú, el botón de jugar y un aviso.',
     'The home screen also wears the Halloween skin while the event lasts: the menu, the play button and a notice.'],
    ['La Tienda Mimikyu cambia calabazas por tickets y por las skins de Halloween de Charmander y Bulbasaur. Cada skin se compra una sola vez.',
     'The Mimikyu Shop trades pumpkins for tickets and for the Halloween skins of Charmander and Bulbasaur. Each skin can be bought only once.'],
    ['Mientras dura Halloween, la pantalla de inicio suena con un tema lento de suspense. Fuera del evento vuelve la música de siempre.',
     'While Halloween lasts, the home screen plays a slow suspense theme. Outside the event, the usual music returns.'],
    ['El gacha tiene un banner de Halloween: sólo formas iniciales de tipo Fantasma (principal o secundario). Los legendarios siguen en las grietas.',
     'The gacha has a Halloween banner: only Ghost-type first forms (primary or secondary). Legendaries stay in the rifts.']
  ] },
  { d: '2026-11-09', title: ['Rayos', 'Lightning'], chg: [
    ['Impactrueno, Chispazo, Rayo, Onda Trueno y Bola Voltio usan las animaciones nuevas de rayo.',
     'Thunder Shock, Discharge, Thunderbolt, Thunder Wave and Electro Ball use the new lightning animations.'],
    ['Onda Trueno empieza más corta, para que el arco no cubra de más. Sigue creciendo con Área.',
     'Thunder Wave starts shorter, so the arc does not cover too much. It still grows with Area.']
  ] },
  { d: '2026-11-09', title: ['Skins', 'Skins'], new: [
    ['Algunos Pokémon avisan en la Pokédex que tienen una skin por desbloquear, sin mostrar cómo es. Cuando la consigas, la eliges en la Pokédex o en el menú: aparece en el inicio, en la colección y en la partida. Los salvajes y el gacha no cambian.',
     'Some Pokémon show in the Pokédex that they have a skin to unlock, without revealing what it looks like. Once you have it, you pick it in the Pokédex or the menu: it shows on the home screen, in the collection and in the run. Wild Pokémon and the gacha stay the same.'],
    ['Con la skin de Halloween, los ataques de tipo Fuego de Charmander, Charmeleon y Charizard salen verdes.',
     'With the Halloween skin, Charmander, Charmeleon and Charizard’s Fire attacks come out green.'],
    ['Bulbasaur, Ivysaur y Venusaur tienen la skin de Halloween: el bulbo es una calabaza y el cuerpo tiene color de hoja seca.',
     'Bulbasaur, Ivysaur and Venusaur have the Halloween skin: the bulb is a pumpkin and the body is the color of a dried leaf.'],
    ['La skin de Halloween de Bulbasaur, Ivysaur y Venusaur tiene versión shiny: el cuerpo es violeta tóxico y el bulbo, verde espectral.',
     'The Halloween skin of Bulbasaur, Ivysaur and Venusaur has a shiny version: the body is toxic purple and the bulb is spectral green.'],
    ['Con la skin de Halloween, los ataques de tipo Planta de Bulbasaur, Ivysaur y Venusaur salen del color de una hoja seca.',
     'With the Halloween skin, Bulbasaur, Ivysaur and Venusaur’s Grass attacks come out the color of a dried leaf.']
  ] },
  { d: '2026-11-09', title: ['Onda Trueno', 'Thunder Wave'], chg: [
    ['Onda Trueno ya no cae del cielo: sale de ti en un arco hacia delante y paraliza a quien alcanza. El daño y la parálisis no cambian. Su única etiqueta es Área.',
     'Thunder Wave no longer falls from the sky: it leaves you in a forward arc and paralyzes whoever it reaches. Damage and paralysis stay the same. Its only tag is Area.']
  ] },
  { d: '2026-11-08', title: ['Megaevolución', 'Mega Evolution'], new: [
    ['Con la Megapulsera (10.000 Pokémonedas), una megapiedra equipada, vínculo de al menos 50 % y 100 derrotas en la forma final, tu compañero megaevoluciona.',
     'With the Mega Bracelet (10,000 PokéCoins), an equipped mega stone, at least 50% bond and 100 KOs in the final form, your partner mega evolves.'],
    ['La Mochila del menú guarda megapiedras, MT y objetos. Diez piedras del mismo tier se funden en una del tier superior.',
     'The menu Bag holds mega stones, TMs and items. Ten stones of the same tier fuse into one of the next tier.'],
    ['Las megapiedras caen al vencer la línea de ese Pokémon (0,2 %). Suerte de megapiedra del entrenador sube esa chance hasta el 1 %.',
     'Mega stones drop when you defeat that Pokémon’s line (0.2%). The trainer’s Mega stone luck raises that chance up to 1%.'],
    ['En pausa, la pestaña Botín lista las megapiedras de esta run. Al terminar, también salen en el resumen.',
     'In pause, the Loot tab lists mega stones from this run. They also show up on the run-end summary.'],
    ['Al megaevolucionar, el compañero se envuelve en un disco de energía que se rompe y revela la megaforma.',
     'When mega evolving, your partner is wrapped in an energy disc that shatters and reveals the mega form.'],
    ['Las megapiedras muestran su icono oficial en la Mochila, en el botín de la run y en el resumen al terminar.',
     'Mega stones show their official item icon in the Bag, in the run loot tab and on the run-end summary.'],
    ['Pokémon con megaevolución jugable en esta versión: Mega Charizard X, Mega Alakazam, Mega Slowbro, Mega Gengar, Mega Kangaskhan, Mega Aerodactyl, Mega Mewtwo Y, Mega Steelix, Mega Houndoom, Mega Tyranitar, Mega Gardevoir, Mega Sableye, Mega Mawile, Mega Medicham, Mega Manectric, Mega Sharpedo, Mega Camerupt, Mega Altaria, Mega Banette, Mega Absol, Mega Glalie, Mega Latias, Mega Latios, Mega Rayquaza, Mega Lopunny, Mega Lucario, Mega Gallade y Mega Diancie.',
     'Pokémon with playable Mega Evolution in this version: Mega Charizard X, Mega Alakazam, Mega Slowbro, Mega Gengar, Mega Kangaskhan, Mega Aerodactyl, Mega Mewtwo Y, Mega Steelix, Mega Houndoom, Mega Tyranitar, Mega Gardevoir, Mega Sableye, Mega Mawile, Mega Medicham, Mega Manectric, Mega Sharpedo, Mega Camerupt, Mega Altaria, Mega Banette, Mega Absol, Mega Glalie, Mega Latias, Mega Latios, Mega Rayquaza, Mega Lopunny, Mega Lucario, Mega Gallade and Mega Diancie.'],
    ['Teselia ya se puede jugar tras ganar Sinnoh. Reshiram y Zekrom luchan a la vez. Cuando uno cae, Kyurem desciende, absorbe al que queda y vuelve con la vida llena: Kyurem Blanco si queda Reshiram, Kyurem Negro si queda Zekrom.',
     'Unova is now playable after clearing Sinnoh. Reshiram and Zekrom fight at the same time. When one falls, Kyurem descends, absorbs the one still standing and returns at full health: White Kyurem if Reshiram remains, Black Kyurem if Zekrom remains.'],
    ['En Difícil, la primera victoria en Teselia captura a Kyurem. Reshiram y Zekrom siguen apareciendo en las grietas.',
     'On Hard, the first clear of Unova captures Kyurem. Reshiram and Zekrom still appear in rifts.']
  ], chg: [
    ['En el gacha, las bolas del tragaperras marcan la calidad de los IVs: Poké 50 %, Super 30 %, Ultra 18 % y Master 2 %. Cualquier especie del banner puede salir con cualquier bola.',
     'In the gacha, slot-machine balls mark IV quality: Poké 50%, Great 30%, Ultra 18% and Master 2%. Any banner species can appear with any ball.'],
    ['En repetidos, los IVs (suma total) dependen de la bola: Poké Ball 60 % peores, 20 % iguales, 20 % mejores; Super Ball 45/15/40; Ultra Ball 30/10/60; Master Ball 10/5/85 (si salen mejores, 40 % suben todos los stats).',
     'On duplicates, IVs (total sum) depend on the ball: Poké Ball 60/20/20 worse/equal/better; Great 45/15/40; Ultra 30/10/60; Master 10/5/85 (if better, 40% raise every stat).'],
    ['Nueva mejora de entrenador: Mano experta del gacha (+3 % hacia bola mejor por nivel, máx. 5).',
     'New trainer upgrade: Gacha expert hand (+3% toward a better ball per level, max 5).'],
    ['Onda Ígnea ya no dispara proyectiles: una onda de fuego sale de ti, se abre en 360° y quema todo lo que alcanza.',
     'Heat Wave no longer fires projectiles: a wave of fire bursts from you, opens in a full circle and burns everything it reaches.'],
    ['Las cartas de subida de nivel muestran etiquetas: el ataque dice de qué se beneficia y la mejora dice qué etiquetas toca.',
     'Level-up cards show tags: an attack says what it benefits from, and an upgrade says which tags it affects.'],
    ['Andanada y Ráfaga solo suman proyectiles a los ataques con etiqueta Proyectil. Órbita extra suma orbes.',
     'Volley and Barrage only add projectiles to attacks tagged Projectile. Extra Orbit adds orbs.'],
    ['Los ataques dibujados como hueso, fuego, gota, burbuja, hoja, esquirla, rayo, roca, mancha, aguja, estrella o estela ya no crecen con Área.',
     'Attacks drawn as bone, fire, drop, bubble, leaf, shard, bolt, rock, blob, needle, star or streak no longer grow with Area.'],
    ['Giro Fuego ya no parece un filo: cada orbe es una bola de fuego con estela y juntos forman el anillo.',
     'Fire Spin no longer looks like a blade: each orb is a fireball with a trail, and together they form the ring.'],
    ['El anillo de fuego engorda con Área, gana otra órbita por fuera con Órbita extra y un proyectil más con Andanada. Nueva carta Impulso: los proyectiles van más rápido y las órbitas giran más deprisa.',
     'The fire ring thickens with Area, gains an outer orbit with Extra Orbit and one more projectile with Volley. New Impulse card: projectiles move faster and orbits spin faster.']
  ], fix: [
    ['Al fundir megapiedras o equiparlas, el inventario ya no vuelve atrás al recargar o sincronizar.',
     'Fusing or equipping mega stones no longer rolls back after reload or cloud sync.'],
    ['Lanzallamas ya no se rompe en píxeles enormes al ganar área: el chorro se dibuja con píxeles fijos, más largo y más ancho, sin tapar la pantalla.',
     'Flamethrower no longer shatters into huge pixels as its area grows: the jet is drawn at a fixed pixel size, longer and thicker, without covering the screen.']
  ] },
  { d: '2026-11-04', title: ['Ayudantes y maestría', 'Helpers and mastery'], new: [
    ['Tres mejoras de entrenador nuevas: Suerte de captura (+2 % de captura de ayudante por nivel), Ojo para ayudantes y Vínculos finos (más rareza alta).',
     'Three new trainer upgrades: Catch luck (+2% helper catch chance per level), Eye for helpers and Fine bonds (higher rarity).']
  ], chg: [
    ['Los ayudantes rinden al 50 % de base (hasta 100 % con Entrenamiento de ayudantes al máximo).',
     'Helpers work at 50% efficiency (up to 100% with Helper Training maxed).'],
    ['La maestría por tipo pide 1.500, 3.000 o 4.500 derrotados por nivel (niveles 1–10, 11–20 y 21–30), en la medalla y en la barra extra.',
     'Type mastery now needs 1,500, 3,000 or 4,500 KOs per level (levels 1–10, 11–20 and 21–30), for the medal and the extra bar.'],
    ['Los vínculos de ayudante de vida, daño, recarga, coraza y tipo son más fuertes.',
     'Helper bonds for HP, damage, cooldown, armor and type are stronger.']
  ] },
  { d: '2026-11-03', title: ['Arceus, Rayquaza y desempeño', 'Arceus, Rayquaza and performance'], new: [
    ['Sinnoh ya se puede jugar al ganar Hoenn: 15 minutos con Pokémon de esa región y terminan contra Arceus.',
     'Sinnoh becomes playable after beating Hoenn: 15 minutes with that region’s Pokémon and they end against Arceus.'],
    ['Arceus cambia de comportamiento al 70% y al 35% de vida: más rápido, otros ataques y, en Normal y Difícil, clones de Gible.',
     'Arceus changes behavior at 70% and 35% HP: faster, different attacks and, on Normal and Hard, Gible clones.'],
    ['La primera victoria en Difícil de Sinnoh entrega a Arceus. En las grietas de Sinnoh siguen los otros legendarios de esa región.',
     'The first Hard win in Sinnoh awards Arceus. Other Sinnoh legendaries still appear in that region’s rifts.'],
    ['Los ayudantes de la run ya no traen mejoras: salen con rareza (común a legendario) y vínculos que te buffean mientras luchan a tu lado.',
     'Run helpers no longer roll stat upgrades: they come with a rarity (common to legendary) and bonds that buff you while they fight beside you.'],
    ['Un ayudante común trae 1 vínculo; inusual 2; raro 3; legendario 4. Los vínculos legendarios y los ayudantes legendarios son muy raros.',
     'A common helper brings 1 bond; uncommon 2; rare 3; legendary 4. Legendary bonds and legendary helpers are very rare.'],
    ['Algunos vínculos enseñan un ataque de su especie (puede salir en tus cartas de nivel), suben daño o resistencia de un tipo, huecos, área, proyectiles u orbes.',
     'Some bonds teach an attack from their species (it can appear on your level-up cards), or raise type damage or resist, slots, area, projectiles or orbs.'],
    ['Investigación del entrenador: 8 niveles por tipo al derrotar salvajes de ese tipo. Cada nivel suma +0,05 a ventaja, desventaja, inmunidad y neutro contra ese tipo (vale con cualquier Pokémon; no en PvP). Nueva pantalla en el menú.',
     'Trainer research: 8 levels per type by defeating wilds of that type. Each level adds +0.05 to super-effective, resisted, immune and neutral matchups against that type (any Pokémon; not in PvP). New screen on the menu.']
  ], chg: [
    ['Al entrar en la arena de Rayquaza, Groudon y Kyogre se enfrentan entre lava y agua. El cielo se oscurece, Rayquaza baja rugiendo y los dos huyen. La arena queda partida: lava a un lado, agua al otro.',
     'When you enter Rayquaza’s arena, Groudon and Kyogre face off between lava and water. The sky darkens, Rayquaza descends roaring and the two flee. The arena stays split: lava on one side, water on the other.'],
    ['Al entrar en la arena de Arceus, en la cima del Monte Corona, el viento para y los Pokémon se congelan. Un círculo dorado se enciende, el cielo se abre y Arceus desciende. Toca el suelo en silencio; una onda empuja a los demás y empieza el combate.',
     'When you enter Arceus’s arena, at the summit of Mt. Coronet, the wind stops and the Pokémon freeze. A golden circle lights up, the sky opens and Arceus descends. It touches the ground in silence; a wave pushes the others away and the battle begins.'],
    ['Los salvajes aturdidos llevan un contorno y una flecha (también fuera de pantalla) para que no se te escapen.',
     'Stunned wild Pokémon have an outline and an arrow (also off-screen) so they don’t get away.'],
    ['Todo Pokémon que captures en la run entra en tu colección al acabar, aunque lo hayas dejado ir.',
     'Every Pokémon you catch in a run enters your collection at the end, even if you let it go.']
  ], fix: [
    ['El juego gasta menos memoria y aguanta mejor en equipos justos, con menos tirones al rato de partida.',
     'The game uses less memory and holds up better on modest machines, with fewer freezes mid-run.'],
    ['Johto y Hoenn bloqueadas por progreso ya no dicen «Pronto»: muestran «Bloqueada». Las regiones que aún no existen siguen con «Pronto».',
     'Progress-locked Johto and Hoenn no longer say “Soon”; they show “Locked”. Regions not in the game yet still say “Soon”.'],
    ['Los ayudantes de la run ya no se quedan en el mapa: viajan contigo a la arena del jefe de región.',
     'Run helpers no longer stay on the map: they travel with you to the region boss arena.'],
  ] },
  { d: '2026-11-02', title: ['Kanto y Mewtwo', 'Kanto and Mewtwo'], new: [
    ['Kanto ya se puede jugar: Fácil, Normal y Difícil duran 15 minutos con Pokémon de esa región y terminan contra Mewtwo.',
     'Kanto is now playable: Easy, Normal and Hard last 15 minutes with Pokémon from that region and end against Mewtwo.'],
    ['Mewtwo cambia de comportamiento al 70% y al 35% de vida: más rápido, otros ataques y, en Normal y Difícil, clones de Abra.',
     'Mewtwo changes behavior at 70% and 35% HP: faster, different attacks and, on Normal and Hard, Abra clones.'],
    ['El ranking de cada región y dificultad cuenta sólo las victorias: gana el menor tiempo y, si empatan, quien derrotó a más Pokémon. Endless no cambia.',
     'Each region and difficulty leaderboard counts wins only: lowest time wins and, on a tie, whoever defeated more Pokémon. Endless is unchanged.'],
    ['La primera victoria en Difícil de Kanto entrega a Mewtwo. Arceus ya no se garantiza al ganar Difícil.',
     'The first Hard win in Kanto awards Mewtwo. Arceus is no longer guaranteed for winning Hard.'],
    ['Johto ya se puede jugar al ganar Kanto: 15 minutos con Pokémon de esa región y terminan contra Lugia.',
     'Johto becomes playable after beating Kanto: 15 minutes with that region’s Pokémon and they end against Lugia.'],
    ['La primera victoria en Difícil de cada región entrega a su jefe (Lugia en Johto), aunque ya hayas conseguido a Mewtwo.',
     'The first Hard win in each region awards its boss (Lugia in Johto), even if you already have Mewtwo.'],
    ['Hoenn ya se puede jugar al ganar Johto: 15 minutos con Pokémon de esa región y terminan contra Rayquaza.',
     'Hoenn becomes playable after beating Johto: 15 minutes with that region’s Pokémon and they end against Rayquaza.'],
    ['Rayquaza cambia de comportamiento al 70% y al 35% de vida: más rápido, otros ataques y, en Normal y Difícil, clones de Bagon.',
     'Rayquaza changes behavior at 70% and 35% HP: faster, different attacks and, on Normal and Hard, Bagon clones.'],
    ['La primera victoria en Difícil de Hoenn entrega a Rayquaza. En las grietas de Hoenn siguen los otros legendarios, como Kyogre y Groudon.',
     'The first Hard win in Hoenn awards Rayquaza. Other Hoenn legendaries, such as Kyogre and Groudon, still appear in rifts.']
  ], chg: [
    ['Al entrar en la arena de Mewtwo te espera un ejército de Kanto: un aura psíquica los envuelve y él los lanza fuera al descender.',
     'When you enter Mewtwo’s arena a Kanto army is waiting: a psychic aura takes them and he throws them off-screen as he descends.'],
    ['Al entrar en la arena de Lugia, un remolino crece en el lago, brillan sus ojos y él salta echando agua a los lados. Empieza a llover y comienza el combate.',
     'When you enter Lugia’s arena, a whirlpool grows in the lake, his eyes shine and he leaps out throwing water to the sides. Rain starts and the battle begins.'],
    ['En una run de región (Kanto, Johto…) ya no sale la marea de esa misma región: el elenco ya es sólo de allí. En Endless las mareas de región siguen.',
     'In a regional run (Kanto, Johto…) that region’s tide no longer appears: the cast is already only from there. In Endless, region tides still appear.'],
    ['Mewtwo y Lugia tienen más vida mínima: 35 por cada segundo de la run (antes 3200 + 18 por segundo).',
     'Mewtwo and Lugia have a higher HP floor: 35 per run second (was 3200 + 18 per second).']
  ], fix: [
    ['Al saltar las cartas de nivel, la ficha de la derecha muestra qué hace cada vitamina.',
     'When you skip level-up cards, the right-hand panel shows what each vitamin does.'],
    ['Mewtwo ya no cae al instante al llegar (pasaba en Fácil, sobre todo en Hyper): hay que pasar las tres fases.',
     'Mewtwo no longer drops the moment you arrive (it happened on Easy, especially Hyper): you have to go through the three phases.'],
    ['Al aparecer Mewtwo el juego se cerraba y guardaba la run: ya se puede pelear contra él.',
     'When Mewtwo appeared the game closed and saved the run: you can now fight him.']
  ] },
  { d: '2026-10-27', title: ['HUD da run e pausa', 'Run HUD and pause'], chg: [
    ['Lanzallamas ya no dispara proyectiles: mantiene un chorro grande de llamas un instante que quema en la mira.',
     'Flamethrower no longer fires projectiles: it holds a large flame jet for a moment that burns along your aim.'],
    ['Lanzallamas: chorro más grande al empezar; mejoras con más alcance; al nivel 5 duplica el área acumulada; Sofoco amplía más y quema más rápido.',
     'Flamethrower: larger base jet; upgrades grant more reach; at level 5 double stacked area; Overheat adds more area and faster burn ticks.'],
    ['Durante la partida, barra superior con vida, reloj, clima y jefe (estilo del menú). En móvil, los ayudantes sólo muestran icono; detalle en pausa.',
     'During a run, a top bar shows HP, timer, weather and boss (menu-style). On mobile, allies show icons only; details in pause.'],
    ['Level up en escritorio: opciones a ancho completo y explicación a la derecha. Pausa: ataques, potenciadores y mejoras en rejilla de 3 columnas.',
     'Desktop level-up: full-width options with details on the right. Pause: attacks, buffs and upgrades in a 3-column grid.']
  ], fix: [
    ['El menú ya no se recarga sin parar al detectar una actualización (pasaba si la versión nueva se publicaba a medias).',
     'The menu no longer reloads over and over when detecting an update (it happened if a new version was only partly published).'],
    ['El vídeo de fondo del menú y otros archivos en assets/videos/ vuelven a incluirse al publicar (antes el .gitignore los dejaba fuera).',
     'The menu background video and other files under assets/videos/ are included in deploys again (they were excluded by .gitignore).']
  ] },
  { d: '2026-10-26', title: ['Vida tardía y vitaminas', 'Late-game HP and vitamins'], chg: [
    ['Los salvajes ganan picos extra de vida a los 9, 12, 15, 20, 25 y 30 minutos (×8 de vida por esta curva al minuto 30, además del escalado habitual).',
     'Wild Pokémon get extra HP bumps at 9, 12, 15, 20, 25 and 30 minutes (×8 from this curve at minute 30, on top of the usual scaling).'],
    ['Los legendarios de grieta escalan +18 PV por segundo de run (antes +13).',
     'Rift legendaries scale +18 HP per run second (was +13).'],
    ['Proteína y Calcio al saltar cartas suman +0,01× al multiplicador de Ataque y At. Especial (antes +0,05×).',
     'Protein and Calcium when skipping cards add +0.01× to Attack and Sp. Atk multipliers (was +0.05×).'],
    ['Al saltar cartas, cambio extra, veto extra o baya salen mucho menos a menudo (≈8 %, antes ≈30 %).',
     'When skipping cards, extra reroll, extra ban or downside berry show up much less often (~8%, was ~30%).'],
    ['En la Sentencia, Arceus empieza un 30 % más lento y gana +1 % de velocidad de movimiento por minuto en la arena (hasta +60 %).',
     'In Judgment, Arceus starts 30% slower and gains +1% movement speed per minute in the arena (up to +60%).'],
    ['Menú con barra lateral y colección en lista compacta con ficha grande al elegir un Pokémon.',
     'Side navigation menu and collection as a compact list with a large detail panel when you pick a Pokémon.'],
    ['La lista duplicada de botones del menú desaparece: la navegación queda sólo en la barra lateral.',
     'The duplicate menu button list is gone: navigation lives only in the side bar.'],
    ['La pantalla de dificultad usa el mismo diseño que el menú lateral (sin caja modal encima).',
     'The difficulty screen uses the same side-menu layout (no modal box on top).'],
    ['Mejoras de Pokémon y entrenador integradas en el menú lateral, con el mismo estilo que Dificultad y la colección.',
     'Pokémon and trainer upgrades use the side menu layout, matching Difficulty and the collection screen.'],
    ['Maestría por tipo con el mismo diseño del menú lateral: tipos a la izquierda y detalle a la derecha.',
     'Type mastery uses the side menu layout: types on the left and details on the right.'],
    ['Gacha integrado al menú lateral: banner y tiradas a la izquierda, probabilidades a la derecha.',
     'Gacha uses the side menu layout: banner and pulls on the left, rates on the right.'],
    ['Tienda Kecleon con el mismo diseño del menú lateral: puesto animado y lista de compra en paneles planos.',
     'Kecleon Shop uses the side menu layout: animated stall and purchase list in flat panels.'],
    ['Misiones, Amigos y Ranking integrados al menú lateral, con paneles planos y scroll en la zona principal.',
     'Missions, Friends and Ranking use the side menu layout with flat panels and scroll in the main area.'],
    ['Novedades y Wiki dejan la caja modal: mismas pestañas y contenido dentro del shell del menú.',
     'News and Wiki drop the modal box: same tabs and content inside the menu shell.'],
    ['Ajustes en el menú lateral (desde la pausa sigue abriéndose encima de la partida).',
     'Settings in the side menu (from pause it still opens on top of the run).']
  ] },
  { d: '2026-10-25', title: ['Campeones, mareas y builds', 'Champions, tides and builds'], new: [
    ['De vez en cuando un salvaje sale campeón: escudo, explosión al caer, más velocidad, cura a los suyos, tipo reforzado o golpe que ignora tu reducción de daño.',
     'Now and then a wild Pokémon spawns as a champion: shield, explosion on death, extra speed, healing allies, a boosted type, or a hit that ignores your damage reduction.'],
    ['Los eventos de mitad de partida también pueden secar el imán, subir experiencia y daño recibido, fijar el clima o soltar un enjambre.',
     'Mid-run events can also dry your magnet, raise XP and damage taken, lock the weather or start a swarm.'],
    ['Las cartas de nivel favorecen el tipo de ataque que ya usas (minas, embestidas, orbes…) y hay mejoras de sinergia, incluida Cobertura para ataques de otro tipo.',
     'Level-up cards favor the attack kind you already use (mines, dashes, orbs…) and there are synergy upgrades, including Coverage for off-type attacks.'],
    ['Cinco objetos nuevos: Roca del Rey, Metrónomo, Gema, Evolución y Roca clima.',
     'Five new items: King\'s Rock, Metronome, Gem, Eviolite and Weather Rock.'],
    ['Cada bioma cambia un poco el combate: más trampas en el bosque, más ataques a distancia en la cueva y zonas de fuego en el volcán.',
     'Each biome changes combat a bit: more traps in the forest, more ranged attacks in the cave and fire zones in the volcano.']
  ], chg: [
    ['En Fácil los tickets bajan un 30 % (antes un 45 %).',
     'On Easy, tickets are 30% lower (was 45%).'],
    ['En Endless, a partir de 8 minutos en la arena de Arceus el clima va rotando.',
     'In Endless, after 8 minutes in Arceus’s arena the weather starts rotating.'],
    ['Al saltar cartas, a veces eliges un cambio extra, un veto extra o una baya con contraprestación, no sólo vitaminas.',
     'When you skip cards, you sometimes pick an extra reroll, an extra ban or a berry with a downside, not just vitamins.'],
    ['Al cambiar de mapa eliges entre dos mareas; el elenco se arma cuando confirmas.',
     'On map change you pick between two tides; the cast is built when you confirm.'],
    ['Doce ataques ganan forma propia (cometa, cubo de hielo, ola, pilar, cruz, ojo, luna, sol, gema, tornado, pétalo y hueso), en el mismo pixel art de Mundo Misterioso.',
     'Twelve moves get their own shape (comet, ice cube, wave, pillar, cross, eye, moon, sun, gem, tornado, petal and bone), in the same Mystery Dungeon pixel art.'],
    ['Los salvajes ya no se amontonan tanto: van a por ti desde ángulos distintos y se apartan unos de otros.',
     'Wild Pokémon no longer pile up as much: they come at you from different angles and keep space from each other.'],
    ['Andanada y Andanada afín son una sola carta: sólo sale si ya disparas y se coge hasta 2 veces.',
     'Volley and Kindred volley are now one card: it only appears if you already shoot, and you can take it twice.'],
    ['Las cartas de mejora de nivel muestran qué ataques tuyos van a cambiar.',
     'Level-up upgrade cards show which of your attacks they will change.']
  ] },
  { d: '2026-10-22', title: ['Mareas, ayudantes y ranking', 'Tides, helpers and ranking'], new: [
    ['Al empezar y en cada cambio de mapa sale una marea (región, defensas, resistencias…) que define qué Pokémon aparecen. El juego se pausa hasta que confirmas.',
     'At the start and on every map change a tide (region, defenses, resistances…) decides which Pokémon appear. The run pauses until you confirm.'],
    ['Tras capturar un ayudante ves su ficha (ataques y mejoras) y decides si entra al equipo. También puedes rechazarlo si ya llevas 2.',
     'After catching a helper you see its sheet (moves and upgrades) and choose whether it joins. You can also refuse it if you already have 2.'],
    ['Los Pokémon aturdidos salen en una lista abajo a la derecha, con el tiempo que les queda (hasta 5; el resto se agrupa).',
     'Stunned Pokémon show in a list at the bottom right, with time left (up to 5; the rest are grouped).'],
    ['Pulsa T para bloquear las embestidas (Ataque Rápido y similares). El hueco queda gris con un candado. En móvil hay un botón.',
     'Press T to lock dashes (Quick Attack and the like). The slot turns gray with a padlock. On mobile there is a button.']
  ], fix: [
    ['Proteína y Calcio al saltar cartas actualizan también el ataque de referencia (el mayor entre Ataque y At. Especial), no sólo el stat de la vitamina.',
     'Protein and Calcium when skipping level-up cards now update the reference attack (the higher of Attack and Sp. Atk), not just the vitamin\'s stat.'],
    ['En pausa, los detalles de un ataque salen al tocarlo, no al pasar el cursor, y la ficha ya no salta de tamaño.',
     'In pause, attack details show on tap, not hover, and the sheet no longer jumps in size.'],
    ['El tiempo dentro de la Sentencia de Arceus cuenta en el ranking y en tu mejor marca.',
     'Time spent in Arceus’s Judgment now counts toward the ranking and your best time.'],
    ['Al cambiar de mapa (minuto 4, 8…) el juego se quedaba congelado unos segundos antes de mostrar la marea. Ahora el aviso sale al momento.',
     'On map change (minute 4, 8…) the game froze for a few seconds before showing the tide. The notice now appears immediately.']
  ] },
  { d: '2026-10-21', title: ['Gacha y ayudantes', 'Gacha and helpers'], chg: [
    ['Los repetidos del gacha dan un 50 % más de Pokémonedas (12, 23, 45, 90 y 225 por rareza).',
     'Duplicate gacha pulls pay 50% more PokéCoins (12, 23, 45, 90 and 225 by rarity).'],
    ['Los ayudantes rinden al 35 % de eficiencia (hasta el 50 % con Entrenamiento de ayudantes al máximo).',
     'Helpers work at 35% efficiency (up to 50% with Helper Training maxed).'],
    ['Los ayudantes ganan el triple de tu experiencia hasta alcanzar tu nivel; después, la misma por orbe.',
     'Helpers earn triple your XP until they match your level; then the same per orb.'],
    ['En pausa puedes ver los stats, movimientos y mejoras de tus ayudantes (pestaña Ayudantes).',
     'In pause you can view your helpers\' stats, moves and upgrades (Helpers tab).'],
    ['Maestría: los niveles que daban +1 de Ataque o +1 de Ataque Especial al stat base dan +0,3 a ambos a la vez.',
     'Mastery: levels that granted +1 Attack or +1 Special Attack to base stats now grant +0.3 to both at once.']
  ] },
  { d: '2026-10-21', title: ['La Sentencia de Arceus', 'The Judgment of Arceus'], fix: [
    ['Al empezar la Sentencia de Arceus en Difícil, la partida se cerraba sola a los pocos segundos. Ahora la arena arranca y salen los legendarios.',
     'When Arceus’s Judgment started on Hard, the run closed by itself after a few seconds. The arena now starts and legendaries spawn.']
  ] },
  { d: '2026-10-21', title: ['Comparar stats en la colección', 'Compare stats in the collection'], new: [
    ['Colección: botón para comparar los stats del Pokémon de la ficha con tu compañero actual (misma vista que al repetir en el gacha).',
     'Collection: button to compare the selected Pokémon\'s stats with your current partner (same layout as a duplicate gacha pull).']
  ] },
  { d: '2026-10-21', title: ['Loja Kecleon', 'Kecleon Shop'], new: [
    ['Tienda Kecleon en el menú: Mentas, Cápsulas de habilidad y 8 MT al día (gracias a TheAdro7). Cada Pokémon tiene naturaleza y habilidad con efecto en la partida; puedes enseñar MTs desde la ficha de la colección.',
     'Kecleon Shop in the menu: Mints, Ability Capsules and 8 TMs per day (thanks to TheAdro7). Each Pokémon has a nature and ability that affect the run; you can teach TMs from the collection screen.'],
    ['Segundo movimiento inicial: con Repertorio comprado, eliges el segundo ataque con el que empiezas (o lo dejas al azar).',
     'Second starting move: with Repertoire purchased, choose the second attack you start with (or leave it random).'],
    ['En cooperativo, si caes puedes mirar a un compañero vivo (botón, Q/E, Tab o LB/RB) y la cámara sigue a quien elijas.',
     'In co-op, when you fall you can watch a living teammate (button, Q/E, Tab or LB/RB) and the camera follows who you pick.']
  ] },
  { d: '2026-10-21', title: ['Shiny en toda la línea', 'Shiny across the evolution line'], fix: [
    ['Al conseguir un shiny de una forma evolucionada, también se desbloquea el shiny del resto de formas de esa misma línea (incluidas las previas).',
     'When you obtain a shiny of an evolved form, shiny is also unlocked for every other form in that same evolution line (including prior stages).']
  ] },
  { d: '2026-10-21', title: ['Ayudantes y captura de legendarios', 'Helpers and legendary capture'], new: [
    ['Al pasar el cursor por un ataque, un potenciador o una mejora de un ayudante, ves su nombre y qué hace.',
     'Hovering an attack, a buff or an upgrade on a helper\'s card shows its name and what it does.'],
    ['Al intentar capturar un legendario de una grieta, la Pokébola aparece en el centro con el mismo fondo oscuro que al capturar un ayudante. Si trae Poder Legendario, la captura se celebra en dorado.',
     'Trying to catch a rift legendary shows the Poké Ball in the center on the same dark background as a helper catch. If it brings Legendary Power, the catch is celebrated in gold.']
  ], fix: [
    ['El aviso de captura o de escape de un legendario de grieta sale en el idioma de Ajustes.',
     'The rift legendary catch or escape notice uses the language from Settings.'],
    ['La descripción de Rizo Defensa indica reducción de daño recibido, no la stat Defensa.',
     'Defense Curl\'s description now says damage reduction, not the Defense stat.']
  ] },
  { d: '2026-10-21', title: ['Legendarios en las grietas', 'Legendaries in rifts'], new: [
    ['Al vencer a un legendario en una grieta tienes un 10 % de capturarlo (hasta 30 % con la mejora de entrenador Cazador de grietas). Puede traer la Trait exclusiva Poder Legendario (+20 % a los stats base, 30 % si aún no la tienes en esa especie).',
     'When you beat a rift legendary you have a 10% chance to catch it (up to 30% with the trainer upgrade Rift hunter). It may bring the exclusive Trait Legendary Power (+20% to base stats, 30% if you do not have it on that species yet).'],
    ['Nueva mejora de entrenador: Cazador de grietas (+5 % de captura de legendarios por nivel, máx. 4).',
     'New trainer upgrade: Rift hunter (+5% legendary capture chance per level, max 4).']
  ], chg: [
    ['Los legendarios ya no salen en el gacha: el contador de cada región sólo cuenta formas que puedes tirar ahí. Las 5★ del banner son las líneas más fuertes (no legendarios). Los legendarios que tenías vuelven a estar por capturar en las grietas.',
     'Legendaries no longer appear in the gacha: each region counter only counts forms you can pull there. Banner 5★ are the strongest lines (not legendaries). Legendaries you owned must be caught again in rifts.'],
    ['Arceus ya no cae en el gacha: la primera vez que completas Difícil te lo garantiza; después, la misma probabilidad que en grieta.',
     'Arceus is no longer from the gacha: the first time you complete Hard it is guaranteed; after that, the same rift capture odds apply.']
  ] },
  { d: '2026-10-21', title: ['Tope de mejoras por dificultad', 'Upgrade cap by difficulty'], chg: [
    ['El tope de mejoras de cada Pokémon sube al ganar dificultades con él: 60 de base, 70 al vencer Fácil, 85 al vencer Normal y 100 al vencer Difícil. Si ya tenía más puntos, se quedan.',
     'Each Pokémon’s upgrade cap rises when you beat difficulties with it: 60 by default, 70 after Easy, 85 after Normal and 100 after Hard. If it already had more points, they stay.']
  ] },
  { d: '2026-10-21', title: ['Redistribuir mejoras', 'Redistribute upgrades'], chg: [
    ['Redistribuir entra en modo edición: quitas niveles con −, ves el reembolso acumulado (50 %) y confirmas con Aplicar. Mientras editas no puedes comprar mejoras; Cancelar o salir pregunta si descartas el borrador.',
     'Redistribute opens edit mode: remove levels with −, see accumulated refund (50%), then confirm with Apply. While editing you cannot buy upgrades; Cancel or leaving asks to discard the draft.']
  ], fix: [
    ['Al quitar puntos y volver a gastarlos, a veces el nivel quitado reaparecía tras salir de Mejoras: ahora los cambios se aplican de una vez y se sincronizan bien con la nube.',
     'After removing points and spending them elsewhere, the removed level sometimes came back when leaving Upgrades: changes now apply in one step and sync correctly with the cloud.']
  ] },
  { d: '2026-10-20', title: ['Potenciadores y cartas de nivel', 'Buffs and level-up cards'], new: [
    ['En Ajustes → Gráficos puedes elegir la opacidad de tus ataques y los de tus ayudantes y compañeros en cooperativo (0 % ocultos, 100 % visibles). No afecta a los enemigos.',
     'In Settings → Graphics you can set the opacity of your attacks and those of helpers and co-op teammates (0% hidden, 100% visible). Does not affect enemies.'],
    ['Al saltar las cartas de nivel, salen dos vitaminas al azar: eliges una y subes un stat base sólo en esa run (Más PS +5, Proteína +1 Ataque, Hierro +1 Defensa, Calcio +1 At. Especial, Zinc +1 Def. Especial, Carbos +1 Velocidad).',
     'When you skip level-up cards, two random vitamins appear: pick one for a base-stat boost this run only (HP Up +5, Protein +1 Attack, Iron +1 Defense, Calcium +1 Sp. Atk, Zinc +1 Sp. Def, Carbos +1 Speed).'],
    ['En la barra de movimientos y mejoras, el nivel se muestra como número (p. ej. 2/5 o 12/40) en lugar de cuadraditos.',
     'On the move and upgrade bar, level is shown as numbers (e.g. 2/5 or 12/40) instead of little squares.']
  ], chg: [
    ['El popup de Novedades usa el idioma de Ajustes (traducciones en lang-pt / lang-updates) y queda por encima de la barra superior.',
     'The What\'s new popup follows Settings language (via lang-pt / lang-updates) and renders above the top bar.'],
    ['Proteína y Calcio suman +0,05× al multiplicador de Ataque (físico) y de At. Especial al saltar cartas (antes +1 entero). En pausa, esos multiplicadores se muestran con × y dos decimales.',
     'Protein and Calcium now add +0.05× to the physical Attack and Sp. Atk multipliers when you skip cards (was a flat +1). In pause, those multipliers show with × and two decimals.'],
    ['Clamor Escama, Maldición y Tambor ya no quitan un porcentaje fijo de vida al lanzarse: pagas por tu nivel (0,1 %, 0,1 % y 0,2 % de vida actual por nivel; p. ej. nivel 10 → 1 %, 1 % y 2 %).',
     'Clangorous Soul, Curse and Belly Drum no longer cost a flat HP % per cast: you pay by level (0.1%, 0.1% and 0.2% of current HP per level; e.g. level 10 → 1%, 1% and 2%).'],
    ['Al subir de nivel, las cartas de potenciadores muestran qué atributos suben o bajan y cuánto, con flechas verdes o rojas.',
     'On level-up, buff cards show which stats go up or down and by how much, with green or red arrows.'],
    ['Al recibir daño, un borde rojo en la pantalla avisa del golpe (más intenso si te quitan mucha vida). Con «Menos sacudidas y destellos» se suaviza.',
     'When you take damage, a red border on the screen shows you were hit (stronger when you lose a lot of HP). With “Less shake and flashes” it is softer.'],
    ['Los ayudantes capturados en solitario pegan y potencian al 15 % de eficiencia (p. ej. 100 de daño → 15). Si tú lanzas el mismo potenciador, vale el tuyo. Nueva mejora de entrenador: +5 % por nivel (máx. 3, hasta 30 %).',
     'Helpers caught in solo runs deal damage and buff at 15% efficiency (e.g. 100 damage → 15). If you cast the same buff, yours wins. New trainer upgrade: +5% per level (max 3, up to 30%).'],
    ['Cooperativo (no PvP): por cada jugador extra, los salvajes tienen +20 % de vida y +5 % de daño (2 → 120 % / 105 %; 3 → 140 % / 110 %; 4 → 160 % / 115 %).',
     'Co-op (not PvP): for each extra player, wild Pokémon get +20% HP and +5% damage (2 → 120% / 105%; 3 → 140% / 110%; 4 → 160% / 115%).'],
    ['La recarga de los movimientos no baja de 0,1 s y la reducción total de recarga tiene un tope del 75 % (incluye cartas, objetos, altar y maestría).',
     'Move cooldowns cannot go below 0.1 s and total cooldown reduction is capped at 75% (cards, items, altar and mastery included).'],
    ['Prueba de interfaz: fuente Silkscreen (OFL) en lugar de Pixelify Sans; cambio centralizado en G.FONT_FAMILY.',
     'UI trial: Silkscreen (OFL) instead of Pixelify Sans; switch via G.FONT_FAMILY.'],
    ['Tamaños de texto reducidos (~87,5 %) para compensar que Silkscreen se ve más grande que Pixelify.',
     'Text sizes reduced (~87.5%) because Silkscreen reads larger than Pixelify at the same px.'],
    ['Los legendarios de las grietas escalan más de vida con el tiempo de partida (+13 PV/s en lugar de +9).',
     'Rift legendaries scale run time into more HP (+13 HP/s instead of +9).'],
    ['Redistribuir mejoras ya no tiene tasa: devuelve el 50 % de las Pokémonedas gastadas. Cada mejora tiene su botón para quitar un nivel con la misma regla.',
     'Redistributing upgrades no longer has a fee: you get back 50% of the PokéCoins spent. Each upgrade has its own button to remove one level under the same rule.']
  ], fix: [
    ['Capturar un segundo ayudante ya no congela la partida (los golpes cuerpo a cuerpo del aliado rompían el fotograma). Ahora espera un ciclo de ataques antes de pegar y carga el sprite durante la Pokébola, no al aparecer.',
     'Catching a second helper no longer freezes the run (the ally’s melee hits were crashing the frame). It now waits one attack cycle before firing, and the sprite loads during the Poké Ball cine, not on spawn.'],
    ['Si un ayudante llevaba Hiperrayo o Rayo Solar, un fallo al disparar el rayo se repetía cada fotograma y acababa la run con la vida llena. El disparo ya no se reintenta si falla.',
     'If a helper had Hyper Beam or Solar Beam, a failed beam shot retried every frame and ended the run at full HP. The shot is no longer retried if it fails.'],
    ['En la ficha del Pokédex y en el menú, la lista de Traits al desplegar ya no queda tapada por los IVs ni recortada por el contenedor.',
     'On the Pokédex detail and menu, the Traits dropdown is no longer hidden behind IVs or clipped by its container.'],
    ['Al subir de nivel, la ventana de cartas ya no deja un hueco vacío a la derecha cuando las descripciones son largas.',
     'On level-up, the card window no longer leaves an empty gap on the right when descriptions are long.'],
    ['En la partida, la tarjeta de ayudantes vuelve a alinear el nivel y las etiquetas Potenciadores y Mejoras con el mismo estilo que Ataques.',
     'In-run helper cards again align level text correctly and style Potenciadores and Mejoras labels like Ataques.']
  ]},
  { d: '2026-10-19', title: ['Físico y especial, 38 golpes e idiomas', 'Physical and special, 38 moves and languages'], new: [
    ['En partida en solitario, al derrotar un Pokémon hay un 1 % de que quede aturdido: acércate y pulsa C (o toca el aviso en móvil) para lanzar una Pokébola. Si lo capturas (40 %), lucha a tu lado con ataques aleatorios de su especie: hasta 2 ayudantes, experiencia compartida y, al acabar, desbloqueo o comparación de IVs como en el gacha.',
     'In solo runs, defeating a Pokémon has a 1% chance to leave it stunned: walk up and press C (or tap the prompt on mobile) to throw a Poké Ball. If you catch it (40%), it fights beside you with random moves from its species: up to 2 helpers, shared XP, and at run end unlock or IV comparison like the gacha.'],
    ['Maestría por tipo: 30 niveles con buffs permanentes (daño de ese tipo, resistencia a sus debilidades, un poco de stats al base, menos nivel para evolucionar). Cada Pokémon inicial da una medalla al derrotar 5.000 enemigos. Los niveles 10, 20 y 30 abren un hueco más de Trait. Hay una pantalla nueva en el menú y filtros en la colección.',
     'Type mastery: 30 levels with permanent buffs (damage of that type, resistance to its weaknesses, a little extra to the base stats, lower evolution level). Each first-form Pokémon gives a medal after 5,000 KOs. Levels 10, 20 and 30 open an extra Trait slot. There is a new screen on the menu and filters in the collection.'],
    ['Al subir de nivel puedes saltar las cartas y no coger ninguna mejora.',
     'On level-up you can skip the cards and take no upgrade.'],
    ['Los Pokémon del gacha pueden salir con una Trait (30 %): una pasiva de la especie, de Común a Legendario. Las coleccionas y eliges una en el compañero antes de jugar. El Teledirigido legendario hace que tus proyectiles persigan al enemigo.',
     'Gacha Pokémon can come with a Trait (30%): a species passive, from Common to Legendary. You collect them and pick one on your partner before a run. Legendary Homing makes your projectiles chase the enemy.'],
    ['38 ataques nuevos: ahora todos los tipos tienen 5 o más (Roca, Lucha, Dragón y Hada tenían sólo 2). Entre ellos Hiperrayo, Rayo Solar, Magnitud, Torbellino, Onda Trueno, Enfado, Carantoña, Golpe Bajo... cada uno con su evolución.',
     '38 new moves: every type now has 5 or more (Rock, Fighting, Dragon and Fairy had only 2). Among them Hyper Beam, Solar Beam, Magnitude, Whirlpool, Thunder Wave, Outrage, Play Rough, Sucker Punch... each with its evolution.'],
    ['Formas nuevas de atacar: disparos que persiguen al enemigo o rebotan entre ellos, rayos que se cargan, giros que golpean todo alrededor, ondas que avanzan por el suelo, remolinos que atraen a los enemigos, ondas que los apartan y zonas que los dejan aturdidos.',
     'New ways to attack: shots that chase enemies or bounce between them, beams you charge up, spins that hit everything around you, shockwaves that travel along the ground, vortexes that pull enemies in, waves that push them away and zones that stun them.'],
    ['Ataques físicos y especiales, como en los juegos: cada Pokémon tiene su Ataque, Ataque Especial, Defensa y Defensa Especial. Los físicos pegan con su Ataque y los especiales con su Ataque Especial. Al subir de nivel, cada carta dice la categoría y cuánto rinde con tu Pokémon.',
     'Physical and special moves, like in the games: every Pokémon has Attack, Special Attack, Defense and Special Defense. Physical moves use Attack and special moves Special Attack. On level-up, each card shows the category and how well it works with your Pokémon.'],
    ['Danza Espada y Danza Dragón suben sólo el Ataque (físico), como en los juegos, y llega Maquinación, que sube el Ataque Especial y la puede aprender cualquier Pokémon. Al subir de nivel, los ataques del lado bueno de tu Pokémon salen el doble de a menudo.',
     'Swords Dance and Dragon Dance now raise only (physical) Attack, like in the games, and Nasty Plot arrives, raising Special Attack, learnable by any Pokémon. When leveling up, moves on your Pokémon’s strong side show up twice as often.'],
    ['Mejora nueva, Movimiento inicial: se compra una vez por Pokémon y luego eliges gratis con qué ataque empieza la partida (puedes volver al de serie aunque no sea de su tipo).',
     'New upgrade, Starting move: buy it once per Pokémon and then choose for free which move it starts the run with (you can go back to the default even if it is not of its type).'],
    ['Ya se puede jugar con mando (Xbox, PlayStation, Switch y la mayoría de mandos USB o Bluetooth): moverte, pausar, elegir cartas y manejar todos los menús, con vibración al recibir daño. El stick derecho apunta si tienes la mira manual. Se configura en Ajustes > Controles.',
     'You can now play with a controller (Xbox, PlayStation, Switch and most USB or Bluetooth controllers): move, pause, pick cards and use every menu, with vibration when you take damage. The right stick aims if you have manual aim. Set it up in Settings > Controls.'],
    ['Colección: buscador por nombre o número, pestaña con todas las generaciones, filtros que se combinan (tengo / me faltan, varias rarezas a la vez, shiny, favoritos y tipo) y orden por número, nombre, rareza, recién conseguidos o más usados. Los favoritos van con tu cuenta.',
     'Collection: search by name or number, a tab with every generation, filters that combine (owned / missing, several rarities at once, shiny, favorites and type) and sorting by number, name, rarity, recently caught or most played. Favorites go with your account.'],
    ['Botón Guardar arriba a la derecha: sube tu partida a la nube al momento. Úsalo antes de cerrar el juego o de cambiar de aparato.',
     'Save button at the top right: it uploads your game to the cloud right away. Use it before closing the game or switching devices.'],
    ['Idiomas nuevos: francés, italiano, chino simplificado y chino tradicional, en Ajustes > Gráficos > Idioma.',
     'New languages: French, Italian, Simplified Chinese and Traditional Chinese, in Settings > Graphics > Language.']
  ], chg: [
    ['Los potenciadores ahora son un aura: compañeros y jugadores cercanos reciben el mismo efecto. Si varios lanzan el mismo, vale el más fuerte; al alejarte te quedas sólo con el tuyo. El tope de acumulaciones no se suma.',
     'Buffs are now an aura: nearby helpers and players get the same effect. If several people use the same one, the strongest wins; if you walk away you keep only your own. Stack caps do not add.'],
    ['Cada tipo tiene 2 potenciadores propios. Avivar, Rizo Defensa y Deseo los puede aprender cualquiera. Danza Espada queda en Normal, Maquinación pasa a Siniestro, y Agilidad y Fortaleza salen de la pool común.',
     'Each type has 2 buffs of its own. Anyone can learn Work Up, Defense Curl and Wish. Swords Dance stays Normal, Nasty Plot moves to Dark, and Agility and Harden leave the shared pool.'],
    ['Al lanzar la Pokébola, la pantalla se oscurece y la bola se agita en el centro. El resultado se confirma con un botón.',
     'When you throw the Poké Ball, the screen darkens and the ball shakes in the center. You confirm the result with a button.'],
    ['Los ayudantes de la run se mueven a tu misma velocidad y te siguen de cerca.',
     'Run helpers now move at your speed and stay close beside you.'],
    ['La medalla de maestría pide 5.000 derrotados (antes 1.500). La barra extra pasa a 10.000.',
     'The mastery medal now needs 5,000 KOs (was 1,500). The extra bar is now 10,000.'],
    ['La ventana para sustituir un ataque o mejora al subir de nivel es roja, para no confundirla con elegir carta.',
     'The window to replace an attack or upgrade on level-up is red, so it is not mistaken for picking a card.'],
    ['En pantallas grandes, las cartas de una tirada ×10 del gacha salen de cinco en cinco; en las muy grandes, de siete en siete.',
     'On large screens, ×10 gacha cards show five per row; on extra-large screens, seven.'],
    ['En el menú, el selector de Trait es más ancho, al pasar por una opción ves qué hace y debajo sale el efecto de la que llevas. Normal y Shiny están encima del compañero.',
     'On the menu, the Trait selector is wider, hovering an option shows what it does and below you see the effect of the one you have equipped. Normal and Shiny sit above the partner.'],
    ['El juego pasa a llamarse Apokelypse. El logo sigue en amarillo y «poke» sale en rojo, como las Pokébolas.',
     'The game is now called Apokelypse. The logo stays yellow and “poke” is in red, like the Poké Balls.'],
    ['El logo pasa a ser el dibujo oficial: la Pokébola hace de la o.',
     'The logo is now the official artwork: the Poké Ball stands in for the o.'],
    ['Los árboles del bosque salen con varias formas: pino, roble, bifurcados, bajos y torcidos, además de la de siempre.',
     'Forest trees now come in several shapes: pine, oak, forked, squat and leaning, plus the original one.'],
    ['Las formaciones de roca vuelven a ser las de siempre: los picos, mesas y pedregales no quedaban bien apilados.',
     'Rock formations are back to the original cubes: the peaks, mesas and boulder piles did not stack well.'],
    ['Los IVs también cubren Defensa y Defensa Especial. Salen en el gacha y en la ficha de la colección, y cuentan en la partida (un 0 vale el 70 % y un 31, el 135 %). Las copias antiguas se quedan en 14, como si no hubiera cambiado nada.',
     'IVs now include Defense and Special Defense. They show up in the gacha and on the collection card, and they count in a run (0 is 70% of the stat and 31 is 135%). Old copies stay at 14, as if nothing had changed.'],
    ['Los Pokémon de un solo tipo pegan un 20 % más con los ataques de su tipo, para compensar que tienen menos variedad.',
     'Single-type Pokémon deal 20% more damage with moves of their type, to make up for having less variety.'],
    ['Las defensas también cuentan (un poco): los enemigos se defienden de tus ataques físicos con su Defensa y de los especiales con su Defensa Especial, y cada enemigo te pega con su lado fuerte, que paras con tu Defensa o tu Defensa Especial.',
     'Defenses count too (a little): enemies resist your physical moves with their Defense and special moves with their Special Defense, and each enemy hits you with its strong side, which you block with your Defense or Special Defense.'],
    ['Resumen de la partida en la pausa: cada ataque con su categoría, el daño que lleva hecho y su daño por segundo.',
     'Run summary in the pause screen: each move with its category, the damage it has dealt and its damage per second.'],
    ['Las cartas de nivel y de objeto no se pueden elegir durante un momento al aparecer (se ven apagadas), para no pulsar una sin querer.',
     'Level-up and item cards can’t be picked for a moment after they appear (they look dimmed), so you don’t tap one by accident.'],
    ['En la pausa salen tu Defensa y tu Defensa Especial, con el porcentaje que bajan (o suben) el daño físico y especial.',
     'The pause screen now shows your Defense and Special Defense, with the percent they cut (or raise) physical and special damage.']
  ], fix: [
    ['Al capturar un ayudante, a veces no aparecía a tu lado (si le tocaba la mejora Vigor). Al sustituir uno de los 2, el nuevo podía desaparecer y el juego no se pausaba; ahora se pausa y se elige con 1 o 2.',
     'Catching a helper sometimes failed to spawn it (if it rolled the HP upgrade). Replacing one of the 2 could make the new one vanish and the run kept going; it now pauses and you pick with 1 or 2.'],
    ['Los ayudantes evolucionan en la run (nv. 15 y 40, o 20) con la misma animación que tu Pokémon, y te acompañan al entrar y salir de una grieta.',
     'Helpers now evolve in the run (lv. 15 and 40, or 20) with the same animation as your Pokémon, and they come with you when you enter or leave a rift.'],
    ['Un movimiento vetado con Veto ya no vuelve a salir en las cartas de esa run, tampoco al evolucionar.',
     'A move banned with Ban no longer shows up in that run’s cards, including after evolution.'],
    ['Si te toca elegir dos cartas, la segunda sale de una oferta nueva: la primera ya está puesta y los huecos están al día.',
     'If you get to pick two cards, the second comes from a new offer: the first is already applied and the slots are up to date.']
  ] },
  { d: '2026-10-18', title: ['Cuatro dificultades', 'Four difficulties'], new: [
    ['Cuatro dificultades: Fácil (15 min, más rápido y más daño, menos tickets), Normal (30 min), Difícil (15 min ante Arceus y te lo quedas) y Endless. Ganas una para desbloquear la siguiente. El ranking es distinto en cada una.',
     'Four difficulties: Easy (15 min, faster and stronger, fewer tickets), Normal (30 min), Hard (15 min against Arceus and you keep it) and Endless. Win one to unlock the next. Each has its own leaderboard.'],
    ['En Endless eliges affixes (más salvajes, más rápidos, zonas más grandes…) y ves al momento cuántos tickets y Pokémonedas extra te dan.',
     'In Endless you pick affixes (more wild Pokémon, faster, bigger zones…) and you see right away how many extra tickets and PokéCoins they give you.'],
    ['Dos mejoras nuevas en cada Pokémon: Amplitud (+área de ataque) y Ráfaga (+proyectiles). En la partida salen como Extensión y Andanada.',
     'Two new upgrades on each Pokémon: Amplitude (attack area) and Burst (extra projectiles). In a run they show up as Reach and Volley.'],
    ['Cada Pokémon tiene IVs de Vida, Ataque y Velocidad (0–31) al salir del gacha. El 0 vale el 70 % del stat y el 31, el 135 %. Si te sale repetido puedes conservarlo si los IVs son mejores; si cierras, se descarta.',
     'Each Pokémon has HP, Attack and Speed IVs (0–31) when it comes out of the gacha. 0 is 70% of the stat and 31 is 135%. If you pull a duplicate you can keep it if the IVs are better; if you close, it is discarded.'],
    ['En Ajustes puedes quitar la animación del gacha: las cartas salen al momento.',
     'In Settings you can turn off the gacha animation: the cards show up right away.'],
    ['Si ya ganaste una dificultad, puedes jugarla en Hyper: el reloj va al doble, salen más Pokémon y el tope es mayor. No cuenta para el ranking. En Endless se desbloquea al llegar a la Sentencia.',
     'If you already beat a difficulty, you can play it in Hyper: the clock runs twice as fast, more Pokémon spawn and the cap is higher. It does not count for the leaderboard. In Endless it unlocks when you reach the Judgment.'],
    ['Todos los ataques y potenciadores equipados se lanzan a la vez: ya no cambias de movimiento ni apilas ataques. Hay huecos de ataque (2, hasta 6), de potenciador (2, hasta 4) y de mejora (3, hasta 6). Si un tipo está lleno, las cartas nuevas de ese tipo salen mucho menos; si eliges una, sustituye a otra y entra al nivel 1. La Baya Zidra no ocupa hueco.',
     'Every equipped attack and buff fires at once: you no longer switch moves or stack attacks. There are attack slots (2, up to 6), buff slots (2, up to 4) and upgrade slots (3, up to 6). If a type is full, new cards of that type show up much less; if you pick one, it replaces another and enters at level 1. Sitras Berry does not take a slot.'],
    ['En Mejoras hay huecos extra por Pokémon, caros y que suben de precio muy rápido.',
     'In Upgrades there are extra slots per Pokémon, expensive and with a steep price climb.'],
    ['En la barra de arriba hay una Wiki: Pokémon, mejoras, modos, gacha, mecánica y objetos.',
     'There is a Wiki in the top bar: Pokémon, upgrades, modes, gacha, mechanics and items.'],
    ['El juego también está en portugués de Brasil (Ajustes → Idioma). Los nombres de los movimientos se quedan en inglés.',
     'The game is also in Brazilian Portuguese (Settings → Language). Move names stay in English.'],
    ['En pausa ves todos los status de la run. Si algo está en el tope (como la reducción de daño), sale en amarillo y el total al lado.',
     'In pause you see all your run stats. If something is at the cap (like damage reduction), it shows in yellow with the total next to it.'],
    ['Al subir de nivel, las cartas nuevas llevan una marca verde (Nueva) y, si ese tipo de hueco está lleno, una naranja (Sustituir).',
     'On level-up, new cards have a green New mark and, if that slot type is full, an orange Replace mark.'],
    ['Abajo ves objeto, ataques, potenciadores y mejoras en grupos, con los huecos vacíos también.',
     'At the bottom you see item, attacks, buffs and upgrades in groups, empty slots included.']
  ], chg: [
    ['Si te sale un Pokémon repetido ves tus IVs y los de la tirada, stat a stat, con una flecha si suben o bajan.',
     'If you pull a Pokémon you already have, you see your IVs and the pull’s, stat by stat, with an arrow if they go up or down.'],
    ['Ráfaga pasa a 2 niveles y cuesta 2500 y 5000. Si ya la tenías, te devolvemos las Pokémonedas gastadas.',
     'Burst is now 2 levels and costs 2500 then 5000. If you already had it, we refund the PokéCoins you spent.'],
    ['Al principio los salvajes disparan un solo proyectil, a partir del minuto 4 disparan dos, y desde el 8 el abanico de siempre.',
     'At the start wild Pokémon fire a single projectile, from minute 4 they fire two, and from minute 8 the usual fan.'],
    ['Salen menos tickets por partida (sobre todo en las grietas). En Difícil, si aguantas 15 min ante Arceus, ganas un ticket ×10 extra.',
     'Fewer tickets drop per run (especially from rifts). On Hard, if you last 15 min against Arceus, you get an extra ×10 ticket.'],
    ['Los repetidos del gacha dan la mitad de Pokémonedas.',
     'Gacha duplicates give half as many PokéCoins.'],
    ['Las mejoras de entrenador rinden más en cada nivel: más tickets, más baúles, más radar y más cartas.',
     'Trainer upgrades do more per level: more tickets, more chests, more radar and more cards.'],
    ['Suerte shiny suma menos: +0,2/4096 por nivel. Al máximo, el doble de shiny salvajes.',
     'Shiny luck adds less: +0.2/4096 per level. At max, twice as many wild shinies.'],
    ['El Veto ya no se elige en Mejoras: al subir de nivel, si te quedan vetos, descartas una carta de esa oferta (sin que salga otra). Un Cambio después sortea cartas nuevas y la vetada puede volver. Los jefes del mapa (1 de cada 6) y el legendario de una grieta (1 de cada 4) a veces sueltan un cambio o un veto extra.',
     'Ban is no longer picked in Upgrades: on level-up, if you still have bans, you discard one card from that offer (no replacement). A later reroll draws a new hand and the banned card can come back. Map bosses (1 in 6) and a rift legendary (1 in 4) sometimes drop an extra reroll or ban.'],
    ['En Fácil los enemigos van más lentos, disparan un solo proyectil y salen menos apoyos. Los tickets bajan un 45 %.',
     'On Easy, enemies are slower, fire a single projectile and fewer supports spawn. Tickets drop by 45%.'],
    ['Si aguantas más de un minuto, al acabar la partida ganas 1 ticket extra.',
     'If you last more than a minute, you get 1 extra ticket at the end of the run.'],
    ['La Cinta Elección sigue dando +40 % de daño (ya no bloquea el cambio de movimiento, porque ya no se cambia). Las grietas ya no dan vínculo.',
     'Choice Band still gives +40% damage (it no longer locks switching, because there is no switching). Rifts no longer grant a bond.']
  ], fix: [
    ['Si redistribuyes las mejoras de un Pokémon, se quedan vacías: ya no vuelven llenas al recargar o al abrir Mejoras otra vez.',
     'If you redistribute a Pokémon’s upgrades, they stay empty: they no longer fill back up after a reload or when you open Upgrades again.']
  ] },
  { d: '2026-10-17', title: ['Evolución en la partida', 'Evolution during the run'], new: [
    ['Mejoras de entrenador en Mejoras: valen con cualquier Pokémon. Suerte shiny, más tickets, más baúles, chance de 4 cartas o de elegir dos, y un cambio extra de cartas.',
     'Trainer upgrades in Upgrades: they apply with any Pokémon. Shiny luck, more tickets, more chests, a chance of 4 cards or picking two, and an extra card reroll.'],
    ['Los Pokémon shiny tienen un 15 % más de vida, ataque y velocidad. Lo verás en su ficha al elegir compañero.',
     'Shiny Pokémon have 15% more HP, attack and speed. You will see it on their card when picking your partner.'],
    ['Más mejoras de entrenador: radar de baúles, aviso de shiny más lejos, imán sólo de tickets y Pokémonedas al empezar cada partida.',
     'More trainer upgrades: a chest radar, a longer-range shiny warning, a ticket-only magnet, and PokéCoins at the start of each run.'],
    ['Tu compañero empieza en su forma inicial y evoluciona en la partida: a los niveles 15 y 40 si tiene tres formas, o al 20 si tiene dos. Las líneas evolutivas acaban más fuertes; Lapras, Mewtwo y los que no evolucionan salen más fuertes desde el principio.',
     'Your partner now starts in its first form and evolves during the run: at levels 15 and 40 if it has three stages, or at 20 if it has two. Evolution lines end up stronger; Lapras, Mewtwo and others that do not evolve are stronger from the start.'],
    ['Mira automática o manual (Ajustes → Controles). En manual los ataques salen hacia donde mira tu Pokémon: en PC con el ratón, en móvil con un joystick de mira. En PC, F cambia de una a otra durante la partida.',
     'Auto or manual aim (Settings → Controls). In manual, attacks fire the way your Pokémon is facing: mouse on PC, aim stick on mobile. On PC, F switches between them during the run.'],
    ['Dos mejoras nuevas en cada Pokémon: Toxinas (+daño de quemadura y veneno) y Contagio (esos estados tictaquean más a menudo).',
     'Two new upgrades on each Pokémon: Toxins (more burn and poison damage) and Contagion (those statuses tick more often).'],
    ['En Mejoras puedes redistribuir los puntos de un Pokémon: te devolvemos las Pokémonedas. La primera vez de cada uno es gratis; después cuesta 5000.',
     'In Upgrades you can redistribute a Pokémon’s points: we refund the PokéCoins. The first time for each one is free; after that it costs 5000.'],
    ['Modo PvP (todos contra todos, 2 a 4) en la sala: 15 min en el mapa sin fuego amigo, experiencia y botín personales, y la grieta sólo para el primero. Luego arena: el último en pie gana. Morir a un enemigo te elimina.',
     'PvP mode (free-for-all, 2 to 4) in the room: 15 min on the map with no friendly fire, personal XP and loot, and the rift only for the first player in. Then an arena: last one standing wins. Dying to an enemy eliminates you.'],
    ['En Amigos ves si un amigo está jugando, con qué Pokémon y desde hace cuánto. El botón Actualizar refresca su estado y el tiempo.',
     'In Friends you see if a friend is playing, which Pokémon and for how long. Refresh updates their status and the timer.']
  ], chg: [
    ['En el gacha y al elegir compañero ya no salen las evoluciones (Charizard, etc.): tiras y juegas la cría, y evoluciona en la run. La Pokédex sigue teniendo las 966 especies.',
     'The gacha and partner picker no longer offer fully evolved Pokémon (Charizard and so on): you pull and play the first form, and it evolves in the run. The Pokédex still has all 966 species.'],
    ['El gacha cuenta sólo las formas que salen (las iniciales): en cada región ves cuántas tienes y cuántas te faltan, para no gastar tickets en un banner que ya tienes completo.',
     'The gacha now counts only the forms that can drop (the first ones): in each region you see how many you have and how many you still need, so you don’t spend tickets on a banner you already finished.'],
    ['Cada Pokémon puede tener como mucho 60 niveles de mejoras en total: eliges en qué gastarlos. Si ya tenías más, se quedan; no se pueden comprar más.',
     'Each Pokémon can have at most 60 upgrade levels in total: you choose where to spend them. If you already had more, they stay; you just cannot buy more.'],
    ['En el gacha, las rarezas de cada región vuelven a ser una pirámide: la mayoría comunes, luego poco comunes, raras, épicas y legendarias. Antes, como sólo salen las crías, en Kanto casi todas las tiradas comunes eran Ditto.',
     'In the gacha, each region’s rarities are a pyramid again: most commons, then uncommons, rares, epics and legendaries. Before, because only first forms drop, almost every common pull in Kanto was Ditto.'],
    ['En PvP las mejoras de entrenador no cuentan: ni más baúles, ni radar, ni suerte extra. Así no gana quien más ha invertido fuera de la partida.',
     'In PvP, trainer upgrades do not apply: no extra chests, radar or luck. Spending outside the match does not decide the fight.'],
    ['Los primeros minutos son más llevaderos (ahora empiezas en la forma inicial): los salvajes salen más débiles y pegan menos al principio, la primera marea llega un poco más tarde y el primer jefe al minuto 4. Hacia el minuto 6 el ritmo es el de siempre.',
     'The first minutes are more manageable (you now start in your first form): wild Pokémon are weaker and hit less at first, the first surge comes a bit later and the first boss at minute 4. By minute 6 the pace is the same as before.'],
    ['Los salvajes que curan a los demás (Chansey, Audino…) no salen hasta el minuto 5.',
     'Wild Pokémon that heal others (Chansey, Audino…) do not show up until minute 5.']
  ], fix: [
    ['En Mejoras, el botón de elegir movimientos vetados ya no aplasta el texto de Veto.',
     'In Upgrades, the button to pick banned moves no longer crushes Ban’s description.']
  ] },
  { d: '2026-10-15', title: ['Actualizaciones obligatorias', 'Required updates'], chg: [
    ['Cuando una actualización sea obligatoria (por ejemplo, para arreglar un fallo importante), la partida en curso se termina tras un aviso de 10 s y el juego se recarga. No pierdes nada: las monedas, los tickets, los récords y el ranking de esa partida se guardan como al abandonarla.',
     'When an update is required (for example, to fix an important bug), your current run ends after a 10 s notice and the game reloads. You lose nothing: that run’s coins, tickets, records and leaderboard entry are saved as if you had quit.']
  ] },
  { d: '2026-10-14', title: ['Recupera tu cuenta con Gmail', 'Recover your account with Gmail'], new: [
    ['Si juegas con nombre y contraseña, puedes vincular tu Gmail: si un día olvidas la contraseña, entras con Google y es tu misma cuenta. Te lo ofrecemos al entrar.',
     'If you play with a name and password, you can link your Gmail: if you ever forget your password, sign in with Google and it is the same account. We offer it when you sign in.'],
    ['Móvil: ya puedes colocar los botones donde quieras. En Ajustes > Controles > Colocar los botones arrastras los ataques (con el objeto), la pausa y el joystick, que ahora también puede ser fijo en vez de aparecer donde pones el dedo.',
     'Mobile: you can now place the buttons wherever you want. In Settings > Controls > Place the buttons, drag the attacks (with the item), the pause button and the joystick, which can now also be fixed instead of appearing where you put your finger.']
  ], chg: [
    ['Las tablas de la semana y del mes del ranking empiezan de cero, como el histórico: ahora sólo cuentan partidas con la Sentencia de Arceus y todas las tablas cuadran entre sí.',
     'The weekly and monthly leaderboards start from scratch, like the all-time one: now only runs with the Judgment of Arceus count, and all boards match each other.'],
    ['Aviso importante: la única web oficial de Apokelypse es apokelypse.xyz. El juego es y será gratis: si alguna otra web te pide pagar (por tickets, monedas o lo que sea), no somos nosotros. Lo verás también al entrar y en el Aviso legal.',
     'Important: the only official Apokelypse website is apokelypse.xyz. The game is and always will be free: if any other website asks you to pay (for tickets, coins or anything else), it isn’t us. You will also see this when signing in and in the Legal notice.'],
    ['El código del juego pasa a una licencia no comercial (PolyForm Noncommercial 1.0.0): se puede seguir estudiando y modificando, pero nadie puede cobrar por él.',
     'The game’s code moves to a non-commercial license (PolyForm Noncommercial 1.0.0): you can still study and modify it, but nobody may charge for it.']
  ], fix: [
    ['Cooperativo: la partida ya no se queda parada con cada uno esperando a que el otro elija. Un objeto y las cartas de nivel ya no se tapan, y si la conexión pierde un aviso se arregla solo.',
     'Co-op: the game no longer freezes with each player waiting for the other to choose. An item and the level-up cards no longer cover each other, and if the connection drops a message it fixes itself.'],
    ['Cooperativo: al volver de una grieta, quien no era el anfitrión ya ve a todos los enemigos (antes algunos eran invisibles y sólo se veían sus ataques).',
     'Co-op: after coming back from a rift, players who are not the host can see every enemy again (some used to be invisible, with only their attacks showing).'],
    ['Amigos: si tu móvil u ordenador tiene la hora (o la zona horaria) mal puesta, tus amigos ya no salen siempre desconectados y sus invitaciones te llegan.',
     'Friends: if your phone or computer has the wrong time (or time zone), your friends no longer always show as offline and their invitations reach you.'],
    ['Jugar en dos aparatos (PC y móvil) ya no hace perder monedas ni tickets: antes, si uno tenía la partida abierta con datos viejos y guardaba, borraba lo ganado en el otro. Ahora se suma lo de los dos. Y al volver al juego tras un rato fuera, se trae lo conseguido en el otro aparato (Pokémon, shinies...) sin recargar.',
     'Playing on two devices (PC and phone) no longer loses coins or tickets: before, if one had the game open with old data and saved, it erased what you earned on the other. Now both are added up. And when you come back to the game after a while away, it brings in what you got on the other device (Pokémon, shinies...) without reloading.'],
    ['Los avisos grandes de la partida (un Gholdengo cerca, una marea...) ya salen siempre centrados.',
     'Big in-game announcements (a nearby Gholdengo, a swarm...) are always centered now.']
  ] },
  { d: '2026-10-13', title: ['La Sentencia de Arceus', 'The Judgment of Arceus'], new: [
    ['La Sentencia de Arceus: al llegar al minuto 30, Arceus baja del cielo y te lleva a las Ruinas del Juicio. Es invencible, te persigue cada vez más deprisa y lanza pilares de luz, rayos y ondas; si te toca, te quita casi media vida. Cada 5 segundos acude un legendario con el doble de vida y de daño que el anterior. ¿Cuánto aguantarás?',
     'The Judgment of Arceus: at minute 30, Arceus descends from the sky and takes you to the Ruins of Judgment. It is invincible, chases you faster and faster and casts pillars of light, beams and shockwaves; if it touches you, you lose almost half your HP. Every 5 seconds a legendary joins, each with twice the HP and damage of the previous one. How long can you last?'],
    ['Tres logros nuevos: La Sentencia (llega al minuto 30), Ante el Creador (aguanta 1 minuto ante Arceus) y Desafío divino (derrota a 3 legendarios ante Arceus en una partida).',
     'Three new achievements: The Judgment (reach minute 30), Before the Creator (survive 1 minute against Arceus) and Divine challenge (defeat 3 legendaries against Arceus in a single run).'],
    ['Música nueva para la pelea contra Arceus.', 'New music for the fight against Arceus.'],
    ['Botón para reportar marcas sospechosas en el ranking (la banderita de cada fila).',
     'A button to report suspicious records on the leaderboard (the little flag on each row).']
  ], chg: [
    ['El ranking histórico empieza de cero: ahora que las partidas acaban ante Arceus, las marcas de antes ya no se podrían alcanzar. Las tablas de hoy, de la semana y del mes siguen igual.',
     'The all-time leaderboard starts from scratch: now that runs end against Arceus, older records could no longer be reached. The daily, weekly and monthly boards are unchanged.'],
    ['Se quita el tiempo extra del minuto 60 (ya no se llega hasta ahí).',
     'Overtime from minute 60 is removed (runs no longer get that far).'],
    ['Desde el minuto 28 ya no se abren grietas, para que la Sentencia no te pille dentro de una.',
     'Rifts no longer open from minute 28 on, so the Judgment does not catch you inside one.'],
    ['Ranking protegido contra trampas: el servidor comprueba que cada marca se ha jugado de verdad. Nunca se pierde nada de lo que ganas jugando.',
     'Leaderboard protected against cheating: the server checks that every record was really played. You never lose anything you earn by playing.'],
    ['Se han quitado del ranking las marcas de más de 35 minutos: con la Sentencia de Arceus ya no son posibles.',
     'Records over 35 minutes have been removed from the leaderboard: with the Judgment of Arceus they are no longer possible.']
  ], fix: [
    ['Las tiradas del gacha, los Pokémon nuevos y los premios se guardan en la nube al momento. Si abriste el juego en otro aparato o navegador y te faltaba algo, vuelve a abrirlo donde lo conseguiste: se recupera solo.',
     'Gacha pulls, new Pokémon and rewards are saved to the cloud right away. If you opened the game on another device or browser and something was missing, open it again where you got it: it comes back on its own.']
  ] },
  { d: '2026-10-12', title: ['Tiempo extra y grietas con menos azar', 'Overtime and less random rifts'], new: [
    ['Tiempo extra: desde el minuto 60 los Pokémon salvajes se vuelven cada vez más fuertes (más vida y más daño), y cada vez más deprisa. Antes, con las mejoras al máximo, algunas partidas no acababan nunca; ahora las mejores rondarán la hora y media.',
     'Overtime: from minute 60 on, wild Pokémon keep getting stronger (more HP and more damage), faster and faster. Before, with maxed upgrades, some runs never ended; now the best ones will last about an hour and a half.'],
    ['El juego se actualiza solo cuando sale una versión nueva: si estás en el menú, a los 5 segundos; si estás jugando, al acabar la partida (sin perder nada).',
     'The game now updates itself when a new version is out: within 5 seconds if you are in the menu, or after your run if you are playing (without losing anything).'],
    ['Botón de Novedades (esta ventana) con todos los cambios del juego.',
     'A "What\'s new" button (this window) with every change to the game.'],
    ['Números más fáciles de leer: el 2, el 5 y el 8 ya no se confunden.',
     'Easier to read numbers: 2, 5 and 8 no longer look alike.'],
    ['Elige la versión normal o shiny de tu compañero desde el menú principal, debajo de él.',
     'Pick the normal or shiny version of your partner right from the main menu, under it.'],
    ['Mejoras nuevas para cada Pokémon: Golpe Crítico (+3 % de críticos por nivel, que hacen x1,5 de daño), Cambio de cartas (+1 cambio de las cartas de nivel por run) y Veto (bloquea movimientos para que no te salgan en las cartas; se eligen en Mejoras).',
     'New upgrades for each Pokémon: Critical Hit (+3% critical chance per level, crits deal x1.5 damage), Card reroll (+1 level-up card reroll per run) and Ban (block moves so they never show up in your cards; pick them in Upgrades).'],
    ['Atajos de movimientos (en Mejoras, para cada Pokémon): elige qué movimiento va siempre en cada hueco, por ejemplo Confusión siempre en el 1, para la memoria muscular.',
     'Move shortcuts (in Upgrades, for each Pokémon): choose which move always goes in each slot, for example Confusion always on 1, for muscle memory.']
  ], chg: [
    ['Avalancha hace menos daño (21 en vez de 26): derrotaba casi el doble que la media de los movimientos.',
     'Rock Slide deals less damage (21 instead of 26): it defeated almost twice as many as the average move.'],
    ['Los cambios de cartas de nivel ya no se ganan venciendo jefes: tienes 1 gratis por run y el resto se compra en Mejoras.',
     'Level-up card rerolls are no longer earned by defeating bosses: you get 1 free per run and can buy more in Upgrades.'],
    ['Los legendarios de grieta ya no dan siempre tickets x10: dan uno la mitad de las veces (antes daban 2 siempre y salían demasiados).',
     'Rift legendaries no longer always drop x10 tickets: they drop one half of the time (they used to always drop 2, which was too many).'],
    ['Cooperativo: si vuestras redes no consiguen conectar entre sí, la sala lo avisa y lo reintenta sola, en vez de jugar a tirones por un servidor lento.',
     'Co-op: if your networks cannot connect to each other, the room says so and keeps retrying, instead of playing laggy through a slow server.'],
    ['Hemos cambiado de servidores para que el juego siga siendo gratis: puede que tengas que volver a iniciar sesión (con la misma cuenta y contraseña, o con Google). Tu partida y tus Pokémon siguen igual.',
     'We moved to new servers so the game can stay free: you may need to sign in again (with the same account and password, or with Google). Your save and your Pokémon are unchanged.'],
    ['Gacha: los shiny ya no salen repetidos. Si te toca uno que ya tienes, sale otro de la misma rareza que te falte.',
     'Gacha: shinies no longer come out as duplicates. If you roll one you already have, you get another of the same rarity that you are missing.'],
    ['Grietas con menos azar: cada vez que no sale una, la siguiente es más probable (como mucho 2,5 minutos sin grieta).',
     'Less random rifts: every time one does not show up, the next one is more likely (at most 2.5 minutes without a rift).'],
    ['Los legendarios que aún no has vencido salen 4 veces más en las grietas.',
     'Legendaries you have not beaten yet show up 4 times as often in rifts.'],
    ['Los curanderos curan más cuanto más fuerte pegas, pero cada vez menos y con un tope (como mucho el 2,5x).',
     'Healers heal more the harder you hit, but with diminishing returns and a cap (2.5x at most).'],
    ['Ataques cuerpo a cuerpo más fuertes: mientras llevas uno activo recibes un 25 % menos de daño, llegan un 25 % más lejos y hacen un 20 % más de daño.',
     'Stronger melee attacks: while one is active you take 25% less damage, and they reach 25% further and deal 20% more damage.'],
    ['Cooperativo: al elegir con qué objeto quedarte, la partida se para para todos (antes seguía y te pegaban mientras elegías).',
     'Co-op: choosing which held item to keep now pauses the run for everyone (it used to keep going and you got hit while choosing).'],
    ['Cooperativo: mientras alguien elige una fusión, la partida se para para todos.',
     'Co-op: while someone is choosing a fusion, the run pauses for everyone.'],
    ['Cooperativo: si el anfitrión cambia de pestaña o se le para el juego, la partida se pausa para todos hasta que vuelva.',
     'Co-op: if the host switches tabs or their game stalls, the run pauses for everyone until they are back.'],
    ['Las runs de menos de 1 minuto ya no cuentan para el ranking.',
     'Runs shorter than 1 minute no longer count for the leaderboard.']
  ], fix: [
    ['Quitadas del ranking las marcas rotas por el fallo del minuto 84 (el reloj seguía corriendo con el juego parado) y alguna imposible. Si tenías una, tu próxima partida vuelve a contar.',
     'Removed broken records from the leaderboard caused by the minute 84 bug (the clock kept running while the game was frozen) and a few impossible ones. If you had one, your next run counts again.'],
    ['iPhone (Safari y Chrome): a veces no se podía cambiar de movimiento tocando los iconos, sobre todo con el otro dedo en el joystick. Además los botones quedan por encima de la barra de inicio.',
     'iPhone (Safari and Chrome): sometimes you could not switch moves by tapping the icons, especially with your other finger on the joystick. Buttons also sit above the home bar now.'],
    ['En las partidas de más de 84 minutos la pantalla se quedaba en negro, el juego se paraba o empezabas a subir de nivel sin fin. Ya puedes jugar todo lo que aguantes.',
     'In runs longer than 84 minutes the screen went black, the game froze or you kept levelling up forever. Now you can play for as long as you survive.'],
    ['Si el juego fallara, la partida se cierra sola y se guarda (tiempo, derrotados, récords y ranking) en vez de perderse.',
     'If the game ever crashes, the run ends by itself and is saved (time, defeated, records and leaderboard) instead of being lost.'],
    ['Las partidas muy largas a veces se tomaban por trampas y no contaban para el ranking.',
     'Very long runs were sometimes flagged as cheating and did not count for the leaderboard.'],
    ['Cooperativo: si el anfitrión cambiaba de pestaña, los enemigos se quedaban quietos y los demás jugaban con ventaja.',
     'Co-op: if the host switched tabs, enemies stood still and everyone else got a free advantage.'],
    ['iPhone: mantener el dedo en el joystick sacaba "Copiar / Seleccionar todo".',
     'iPhone: holding your finger on the joystick brought up "Copy / Select all".'],
    ['iPhone: a veces no salía la pantalla completa. Ahora el botón explica cómo tenerla (Compartir y "Añadir a pantalla de inicio").',
     'iPhone: fullscreen sometimes did not show up. Now the button explains how to get it (Share and "Add to Home Screen").']
  ] },
  { d: '2026-10-11', title: ['Vínculos', 'Bonds'], new: [
    ['Vínculos: al vencer a un legendario fusionas movimientos que se lanzan a la vez desde un solo hueco (hasta 4).',
     'Bonds: defeating a legendary lets you fuse moves that fire at the same time from a single slot (up to 4).'],
    ['Botón para cambiar las cartas de subir de nivel.',
     'A button to reroll the level-up cards.']
  ], chg: [
    ['Más grietas.', 'More rifts.'],
    ['Movimientos psíquicos y curanderos más flojos.', 'Weaker psychic moves and healers.'],
    ['Las mejoras de las cartas de nivel (velocidad, recarga, experiencia, imán, coraza y potencia) tienen un tope de veces.',
     'Level-up card upgrades (speed, cooldown, experience, magnet, armor and power) can only be taken a limited number of times.'],
    ['En el móvil, la ficha del Pokémon sale al lado; entrar es más rápido y el gacha x10 se puede cerrar.',
     'On mobile, the Pokémon details show alongside; logging in is faster and the x10 gacha can be closed.']
  ], fix: [
    ['Pantalla negra en partidas de más de una hora por llenarse la memoria de imágenes.',
     'Black screen in runs longer than an hour because image memory filled up.'],
    ['Los tickets se perdían si se cerraba la pestaña antes de acabar la partida: ahora se guardan al cogerlos.',
     'Tickets were lost if the tab closed before the run ended: now they are saved as soon as you pick them up.'],
    ['Una mejora comprada justo después de guardar se cobraba y no se apuntaba.',
     'An upgrade bought right after saving was charged but not applied.'],
    ['El juego se quedaba congelado para siempre si algo fallaba a mitad de partida.',
     'The game froze forever if something went wrong mid-run.']
  ] },
  { d: '2026-10-10', title: ['Más reto', 'More challenge'], new: [
    ['Jefes y legendarios con 4 ataques avisados que se enfurecen a media vida.',
     'Bosses and legendaries with 4 telegraphed attacks that get enraged at half health.'],
    ['12 movimientos nuevos y 8 formas de atacar nuevas: bumerán, cadena, minas, meteoros, torreta, embestida, rastro y abanico.',
     '12 new moves and 8 new ways to attack: boomerang, chain, mines, meteors, turret, dash, trail and spray.'],
    ['Eventos a mitad de partida (hordas de un tipo, hora dorada, Pokémon perdidos) y Meowth y Gholdengo que huyen cargados de monedas.',
     'Mid-run events (single-type hordes, golden hour, lost Pokémon) and Meowth and Gholdengo running away loaded with coins.'],
    ['Estatuas para los Pokémon grandes.', 'Statues for big Pokémon.']
  ], chg: [
    ['Más difícil: menos enemigos pero más duros.', 'Harder: fewer but tougher enemies.'],
    ['Subir de nivel es más lento, los tickets son más raros y los jefes dan ticket x10 una de cada tres veces.',
     'Levelling up is slower, tickets are rarer and bosses drop a x10 ticket one time in three.'],
    ['Carga más rápida.', 'Faster loading.']
  ], fix: [
    ['Los enemigos rezagados desaparecían delante de ti: ahora sólo fuera de la vista.',
     'Straggling enemies vanished in front of you: now only off-screen.'],
    ['Los menús y pantallas se montaban encima de la barra de arriba.',
     'Menus and screens overlapped the top bar.']
  ] },
  { d: '2026-10-09', title: ['Móvil e inglés', 'Mobile and English'], new: [
    ['Se puede jugar en móvil y tablet con joystick táctil, e instalar como app.',
     'Play on phones and tablets with a touch joystick, and install it as an app.'],
    ['El juego, en español y en inglés.', 'The game in English and Spanish.'],
    ['Pantalla de ajustes con calidad gráfica automática.', 'Settings screen with automatic graphics quality.']
  ], chg: [
    ['Menos enemigos en pantalla pero más fuertes.', 'Fewer but stronger enemies on screen.'],
    ['Gigadrenado pasa a ser Hierba Lazo (ya no cura).', 'Giga Drain becomes Grass Knot (no more healing).']
  ] },
  { d: '2026-10-08', title: ['Misiones, grietas y cooperativo', 'Missions, rifts and co-op'], new: [
    ['Misiones diarias y semanales, logros con medallas y títulos, y perfil público.',
     'Daily and weekly missions, achievements with medals and titles, and a public profile.'],
    ['Objetos equipables, evoluciones de movimientos y enemigos que curan, protegen, invocan o explotan.',
     'Held items, move evolutions and enemies that heal, shield, summon or explode.'],
    ['Grietas que llevan a 18 arenas legendarias, una por tipo, y clima que cambia la batalla.',
     'Rifts leading to 18 legendary arenas, one per type, and weather that changes the fight.'],
    ['Cooperativo con tu lista de amigos y ranking.', 'Co-op with your friends list and leaderboards.'],
    ['Mejoras para cada Pokémon, gacha tragaperras con tickets y tabla de tipos.',
     'Upgrades for each Pokémon, a slot-machine ticket gacha and a type chart.']
  ], chg: [
    ['Cámara más lejos y enemigos que rodean los obstáculos.', 'Camera further out and enemies that walk around obstacles.']
  ] },
  { d: '2026-10-07', title: ['Primera versión', 'First version'], new: [
    ['Primera versión pública de Apokelypse.', 'First public version of Apokelypse.']
  ] }
];
