# Fada (`fairy`): fichas de ataque, fase 1

Pipeline `pokesurvivor-ataques`. Modo assumido: **Novo / reformulação** (visual, funcionamento, balanceamento e evoluções de nível 5 que mudam o comportamento), no mesmo padrão de Planta (`f4e7d4ee`), Fantasma (`25eefd9b`) e Voador (`f3eb292b`, fichas em `docs/ataques/voador-fichas.md`).
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo estão em **espanhol** (chave i18n). O nome PT-BR ao lado é o que `lang-pt.js` mostra, que no caso dos golpes é o nome oficial em inglês (ex.: `'Fuerza Lunar': 'Moonblast'`, que já existe em `lang-pt.js:107`).

---

## Fase 0: briefing

**O que existe** (`js/data/moves/fairy.js`): 5 ataques de dano e 2 buffs. `fairy-wind` é o golpe inicial de todo Pokémon com Fada como tipo principal (`START.fairy` em `moves.js:435`).

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `fairy-wind` | nova | 73,8 (**2,16 ▲**) | 384 (**2,52 ▲**) | 819 (**2,58**) | Acima da faixa em tudo. Parte é vício do modelo: **todo `nova` sai ▲** (Pulso Umbrío 3,39, Psíquico 2,71, Vozarrón 2,48), porque o harness conta metade dos projéteis como alvos. Mesmo descontando, é o `nova` com mais projéteis (10) e o inicial do tipo |
| `dazzling-gleam` | aura | 38,3 (1,12) | 194 (1,27) | 349 (1,10) | Saudável, mas é uma das 8 auras do jogo, sem nada próprio |
| `draining-kiss` | homing | 23,6 (0,69) | 128 (0,84) | 461 (1,45) | Fraco no começo, forte só depois da evolução genérica do `homing` |
| `play-rough` | melee | 50,9 (1,49) | 282 (**1,85 ▲**) | 697 (**2,20**) | Forte demais no fim. Mesmo vício de todo `melee`: o nv5 dá 360° e a evolução genérica repete «360°» e só soma ×1,9 de dano |
| `disarming-voice` | shove | 36,2 (1,06) | 118 (0,77) | 212 (**0,67**) | Cai nos níveis altos, como o Remolino caía |

(Score do harness `node tools/balance/ataques_balance.js --type fairy`, e entre parênteses a razão sobre a mediana global: nv1 34,1, nv5 152,5, evo 317,5. A razão do evo não aparece na tabela do harness; calculei com o score do `--move`. Nenhum golpe de Fada tem burn, splash ou crit. `play-rough` e `disarming-voice` têm `knock`, que o modelo não conta.)

**Por que falta identidade:**
- `evoMods` vazio: todos evoluem pela regra do `kind` (mais dano, mais projéteis, mais raio).
- Os cinco são o `kind` puro, sem campo próprio. Nada no jogo diferencia Viento Feérico de Psíquico ou Vozarrón além da forma (`petal`).
- **O estado do tipo, Debilitado (`weak`), não é usado por nenhum golpe.** Ele é bom: cada acerto de Fada soma 1 acúmulo (máx. 6, 4 s), e cada acúmulo tira 8 % do dano que o inimigo causa (até −45 %, `type-status.js:157`). É o único estado **defensivo** do jogo, e é a cara de Fada: encanto que desarma. As fichas abaixo usam isso como fio do tipo.
- Papéis que o tipo não cobre: artilharia à distância (tudo de Fada é perto ou 360°), armadilha/controle que segura, mobilidade, e Fada físico só tem `play-rough`.
- Formas: Fada usa formas emprestadas (`petal` de Planta, `star`, `heart`, `note`, `impact`). Só `moon` é dela, e hoje só aparece no buff de Luz de Luna.

**Código:** Fada **não tem código próprio** no `combat.js` (só aparece em listas de comportamento de chefe em `judgment.js`/`rift.js` e no clima em `weather.js`). Não há bloco para migrar. Tudo o que for por id ou por campo novo nasce em `js/systems/combat-fairy.js`, registrado com `G.Combat.register`, como Planta e Voador. Os ramos genéricos de `nova`, `aura`, `homing`, `melee`, `shove`, `meteor`, `mine` e `dash` no `combat.js` ganham só a chamada `X.algo(...)` quando o campo existir. Os ganchos genéricos já prontos (`pending` com `kind: 'x'`, `fieldTick`, `hit(...)` devolvendo `{ crit }`, `cancelFoe` no `ctx`) cobrem quase tudo.

**O que Fada precisaria em VFX** (`js/entities/vfx-fairy.js`, carregado depois de `vfx-flying.js`, no padrão de `vfx-grass.js`/`vfx-flying.js`):
- `SHAPES.sparkle`: brilho de 4 pontas (2 frames, pisca). É a forma-assinatura do tipo e serve para o rastro do Viento Feérico, o Brillo Mágico, as partículas de Debilitado e o Cerrojo Feérico.
- `SHAPES.brawl`: a "nuvem de briga" de desenho animado (bola de poeira com estrelas, uma mãozinha e um pé saindo), 3 frames. Para Carantoña.
- `PROJ_DRAW['draining-kiss']`: coração com brilho e rastro de mini-corações; na volta, o coração fica mais claro e gira.
- `FX.dazzle` (clarão branco-rosa curto, com 6–8 `sparkle` saindo), `FX.echoRing` (anel fino de notas), `FX.moonFall` (lua grande descendo com halo prateado e sombra que cresce, mais o estouro em lua crescente), `FX.moonShard`, `FX.fairyRing` (anel de cogumelinhos e brilhos no chão, desenhado no `drawGroundFields` por id), `FX.charmHearts` (corações girando sobre o inimigo aturdido ou com Debilitado no máximo), `FX.spiritHit` (punho rosa com estrela), `FX.kissHeal` (coraçãozinho subindo do Pokémon).
- Paleta: a `fairy` atual (`#6a2050 … #ffffff`) serve. Vale uma variante `moon` (prata, azul-lavanda e branco com um toque de rosa) para Fuerza Lunar e Luz de Luna.

---

## Fairy Wind (`fairy-wind`, ES «Viento Feérico»): Fada, modo Funcionamento + Balanceamento + Visual

Hoje: `nova`, 10 pétalas (`petal`) em 360°, dmg 11, cd 1,0, speed 230, life 1,2. nv1 73,8 (2,16× ▲), nv5 384 (2,52× ▲), evo 819 (2,58×). É o golpe inicial do tipo.
Problema / oportunidade: é o mesmo anel radial de Psíquico, Vozarrón, Pulso Umbrío, Burbuja e Disparo Lodo, só com outra forma. Os números estão acima da faixa até para um `nova`.

Fantasia: uma brisa de pétalas e brilhos que gira em espiral à volta do Pokémon.

Alternativas
  A (recomendada): **brisa em espiral.** As pétalas saem em 360°, mas **curvam** enquanto voam (velocidade angular `curl`), desenhando uma espiral que abre. Varrem de lado o espaço entre as linhas retas, onde os outros `nova` deixam buracos. Menos projéteis, menos dano por pétala, cobertura mais uniforme. É o único golpe radial do jogo que não sai em linha reta.
      Visual: `petal` com a paleta `fairy` e um `sparkle` piscando atrás de cada pétala (rastro curto). No lançamento, `FX.ring` fino rosa.
      Evolução (nv5): **«espiral doble»**: ×1,25 dano e sai uma **segunda espiral girando ao contrário**; as duas se cruzam e formam um desenho de flor.
      `evoMods`: `{ t: '×1,25 daño y sale una segunda espiral que gira al revés: las dos se cruzan como una flor', m: { dmg: 1.25, twinSpiral: 1 } }`
      Melhoria associada: nenhuma nova. Já conversa com «Andanada» (o `nova` tem a tag `projectile`) e «Impulso».
      Números iniciais: dmg 11 → **9**, count 10 → **8**, cd 1,0, speed 230 → **210**, life 1,25, size 7, `curl: 2.2` (rad/s), pierce 0, escada nova `breeze` (+2 pétalas / +40 % dano / −25 % recarga / +2 pétalas e +1 perfuração) no lugar da `nova` (+4/+4, que é o que infla o nv5) → nv1 43,2 (1,27×), nv5 210 (1,37×), evo **~445 (1,40×)** contando a segunda espiral como ×1,7 (o harness puro dá 262, 0,82×, porque não conhece `twinSpiral`).
      `desc`: «Una brisa de pétalas que sale a tu alrededor girando en espiral.»
      Custo: campo `curl` no movimento do projétil (`projectile.js`: girar `vx/vy` por `curl × dt`, 3 linhas, genérico). `twinSpiral` em `nova()` do `combat.js` (um segundo laço com `curl` negativo e ângulo deslocado meio passo) ou `X.fairyWind` em `combat-fairy.js`. Escada `breeze` em `LADDERS`. `sparkle` em `vfx-fairy.js`.
      Riscos: é o inicial, então a perda de ~40 % de dano no nv1 se sente nas primeiras ondas. Com a espiral, o alcance efetivo cai (a pétala anda em curva), e o harness não vê isso. Vale testar a primeira onda com Clefairy antes de fechar o número. No cooperativo, o fantasma repete a espiral igual (o `curl` é determinístico; só o ±0,06 de ruído do ângulo inicial muda).
  B: **só balanceamento e visual.** Mesmo anel reto, dmg 9, count 8, escada `breeze`, `sparkle` no rastro e evolução própria só de números (`{ dmg: 1.6, count: 4 }`). Custo baixo, continua igual aos outros `nova`.
  C: **brisa que volta.** As pétalas saem e voltam ao Pokémon (o `boomerang` da Shuriken de Água). Repete a evolução da Hoja Afilada e a dinâmica do Beso Drenaje proposto abaixo.

Pergunta ao dono: o inicial pode perder tanto dano no nv1 (de 2,16× para 1,27× no modelo), sabendo que o modelo superestima todo `nova`?

---

## Dazzling Gleam (`dazzling-gleam`, ES «Brillo Mágico»): Fada, modo Funcionamento + Visual

Hoje: `aura`, raio 72, dmg 9 a cada 0,5 s, estrelas (`star`) girando. nv1 38,3 (1,12×), nv5 194 (1,27×), evo 349 (1,10×). Números bons.
Problema / oportunidade: é uma das 8 auras do jogo (Tormenta Floral, Hierba Lazo, Chispazo, Terratemblor, Zumbido, Nieve Polvo, Tinieblas) e não tem nada de "brilho".

Fantasia: um brilho que pulsa à volta do Pokémon e, de tempos em tempos, explode num clarão que ofusca.

Alternativas
  A (recomendada): **aura que pisca.** Continua a aura de toque contínuo, mais fraca, e **a cada 4 pulsos solta um clarão** com ×3 de dano e +1 acúmulo extra de Debilitado. Dá ritmo à aura (o jogador vê e sente o clarão) e é a fonte mais estável de Debilitado do tipo.
      Visual: estrelas pequenas girando perto do corpo (como hoje), e no clarão `FX.dazzle`: flash branco-rosa de 0,15 s no raio todo, com 6–8 `sparkle` saindo para fora.
      Evolução (nv5): **«destello cegador»**: ×1,6 dano, +20 % de raio, e o clarão **aturde 0,5 s** os inimigos que já estão com Debilitado no máximo (cada inimigo no máximo uma vez a cada 3 s; chefes não).
      `evoMods`: `{ t: '×1,6 daño, +20% radio y el destello deja aturdidos 0,5 s a los enemigos con Debilitado al máximo (los jefes no)', m: { dmg: 1.6, radius: 1.2, dazzle: 1 } }`
      Melhoria associada: «Aura amplia» (`syn_aura`), que já existe. Proposta: trocar a condição de evolução de `rgn` para `syn_aura`, porque `rgn` fica com Beso Drenaje.
      Números iniciais: dmg 9 → **6**, cd 0,5, radius 72, `flash: 4` (×3 a cada 4 pulsos, e na média ×1,5) → efetivo nv1 38 (1,12×), nv5 194 (1,27×), evo 310 (0,98×). ⚠ O harness não conhece `flash` e vai mostrar 25,5 (0,75) / 129 (0,85) / 207 (0,65). Falso alarme.
      `desc`: «Un brillo mágico te rodea y daña sin parar. Cada pocos pulsos estalla en un destello que debilita aún más.»
      Custo: contador por instância em `aura()` (`m._fl`) e ramo `if (m.flash) X.dazzlingGleam(...)` em `combat-fairy.js` (dano extra, acúmulo extra com `e.applyWeak(1)`, aturdir com `e.applyStun` e marca `e._dazzleT`). `FX.dazzle` e `sparkle` em `vfx-fairy.js`. `NEED_NAME.syn_aura` (hoje falta no `moves.js:450`).
      Riscos: o aturdir pode virar travamento em grupo parado dentro da aura. Por isso a marca de 3 s por inimigo e 0,5 s só. A `synAura` de «Aura amplia» já aumenta o raio de toda aura. No fantasma, o contador do clarão roda no cliente que vê (só visual), e pode piscar em outro tempo que no dono. Aceitável.
  B: **troca para `pulse`.** Vira uma onda que se expande do corpo (o `pulse` só tem Onda Ígnea). Mais legível como "clarão", mas perde a aura contínua, e o `pulse` está ▼ no modelo (Onda Ígnea 0,54×).
  C: **só visual.** Estrelas + `sparkle` e evolução própria de números (`{ dmg: 1.7, radius: 1.35 }`). Custo quase zero.

---

## Draining Kiss (`draining-kiss`, ES «Beso Drenaje»): Fada, modo Funcionamento + Balanceamento

Hoje: `homing`, 1 coração, dmg 13, cd 0,55, homing 5, `drain: 1` (cura 1 por acerto). nv1 23,6 (0,69×), nv5 128 (0,84×), evo 461 (1,45×).
Problema / oportunidade: é o único golpe de cura do tipo, mas a cura não aparece: o número 1 some no meio da partida. Começa fraco e só a evolução genérica (+2 projéteis, ×1,8) o salva.

Fantasia: um beijo que vai, rouba um pouco de vida e volta para o Pokémon.

Alternativas
  A (recomendada): **beijo que volta.** O coração persegue o inimigo, acerta e **volta voando para o Pokémon**, atravessando os inimigos do caminho (50 % do dano). **A cura chega quando o coração chega**: 1 de vida, ×(1 + 0,1 por acúmulo de Debilitado do alvo), até ×1,6. A cura passa a ser visível (o coração volta e "entra" no Pokémon) e premia jogar com o Debilitado.
      Visual: `PROJ_DRAW['draining-kiss']` (coração com brilho e rastro de mini-corações). Na volta, o coração fica mais claro e gira, e ao chegar sai `FX.kissHeal` (coraçãozinho subindo).
      Evolução (nv5): **«beso de vuelta»**: ×1,5 dano, +1 coração, corações 20 % maiores, e **se você está com a vida cheia, o coração não se gasta**: ao voltar, sai de novo contra outro inimigo (até 2 vezes por coração). A cura que sobraria vira dano.
      `evoMods`: `{ t: '×1,5 daño, +1 beso y, si tienes la vida llena, el beso no se gasta: vuelve a salir hacia otro enemigo (hasta 2 veces)', m: { dmg: 1.5, count: 1, size: 1.2, relaunch: 2 } }`
      Melhoria associada: nenhuma nova. Condição de evolução fica `rgn` (Síntesis).
      Números iniciais: dmg 13 → **16**, cd 0,55, speed 280, life 2,0, size 7, homing 5, `drain: 1`, `kissBack: 1` → nv1 29,1 (0,85×), nv5 157 (1,03×), evo 354 (1,12×). A passagem de volta (50 %) e os relançamentos não entram no modelo.
      Cura no nv5 (2 corações, cd 0,41): ~5 de vida/s sem Debilitado, até ~8/s com o alvo no máximo. Para comparar: Luz de Luna no máximo dá 6,8/s de regeneração.
      `desc`: «Un beso que persigue al enemigo, le quita un poco de vida y vuelve a ti para curarte. Cura más si el enemigo está debilitado.»
      Custo: o campo `boomerang` (Shuriken) já faz o projétil voltar, mas por tempo, não por acerto. Precisa de `kissBack` no tratamento de acerto do projétil (`combat.js`, perto do `if (p.drain) pl.heal(p.drain)` da linha ~2200): em vez de curar, marca `p.back = true`, guarda o multiplicador e troca o alvo pelo dono. A cura vai no fim do projétil (`onExpire` ou chegada ao dono), via `X.kissHome` em `combat-fairy.js`. `relaunch` no mesmo ponto. `PROJ_DRAW['draining-kiss']` em `vfx-fairy.js`.
      Riscos: a cura atrasada pode não chegar se o Pokémon morrer antes, o que é intencional. O relançamento com vida cheia é forte com «Vigor»/regeneração alta, e por isso o limite de 2. No fantasma, o coração vai e volta sem curar (o `drain` e o `pl.heal` já estão atrás de `!ghost`). O `drain` hoje cura a cada acerto de qualquer golpe com o campo; mudar só o deste golpe (`kissBack`) não afeta os outros.
  B: **cura em área.** Mantém o projétil comum e, no acerto, solta um pulso que cura aliados num raio de 80 px (apoio no cooperativo). Bom no cooperativo, invisível no solo.
  C: **só balanceamento.** dmg 16, `drain` ×(1 + 0,1 por acúmulo de Debilitado) e evolução própria `{ dmg: 1.6, count: 1, size: 1.3 }`. Custo baixo, sem identidade visual nova.

---

## Play Rough (`play-rough`, ES «Carantoña»): Fada, modo Funcionamento + Balanceamento + Visual

Hoje: `melee`, físico, arco 2,0 (2,5 com o bônus de corpo a corpo), dmg 22 (26 com o bônus), knock 60, cd 0,6. nv1 50,9 (1,49×), nv5 282 (**1,85× ▲**), evo 697 (**2,20×**). É o único golpe físico de Fada.
Problema / oportunidade: corte de arco genérico (`impact`), igual a Placaje e Garra Metal. Forte demais no fim, pelo mesmo vício de todo `melee` (o nv5 dá 360° e a evolução repete).

Fantasia: a "briga de desenho animado": uma nuvem de poeira com estrelas, mãos e pés saindo, na frente do Pokémon.

Alternativas
  A (recomendada): **nuvem de briga.** Cada lançamento abre a nuvem na frente e dá **3 golpes rápidos** (0,12 s entre eles) em arco, com dano menor por golpe. É o mesmo mecanismo de `rapid` do Lengüetazo evoluído e do Ataque Ala, mas aqui a nuvem fica parada na frente por 0,36 s e os golpes saem em direções sorteadas dentro do arco.
      Visual: forma nova `brawl` (nuvem com estrelinhas, uma mão e um pé que aparecem e somem), desenhada a ~60 % do raio na direção da mira, com `sparkle` e `star` voando a cada golpe. Sem `FX.slash`.
      Evolução (nv5): **«pelotera rodante»**: ×1,3 dano, e no fim a nuvem **sai rolando para a frente** 150 px, batendo em tudo o que cruza (como os tornados do Ciclón de Hojas).
      `evoMods`: `{ t: '×1,3 daño y, al acabar, la nube de pelea sale rodando hacia delante y golpea a todo lo que cruza', m: { dmg: 1.3, rollCloud: 1 } }`
      Melhoria associada: nenhuma. Condição fica `atk` (Potencia).
      Números iniciais: dmg 22 → **8** (10 com o bônus) × `rapid: 3`, `rapidGap: 0.12`, cd 0,6 → **0,7**, radius 44 (55 com o bônus), arc 2,0, knock 60 → **30**, escada nova `brawl` (+1 golpe na nuvem / +40 % dano / +25 % tamanho da nuvem / −25 % recarga e +30 % dano), **sem o 360°** → contando os golpes: nv1 44 (1,29×), nv5 195 (1,28×), evo 253 (0,80×) **mais** a nuvem rolando (estimativa +25–35 %, e aí ~1,05×).
      ⚠ O harness não conta `rapid` (fica em `extras`) e vai mostrar 14,6 (0,43 ▼) / 48,6 (0,32 ▼) / 63 (0,20 ▼). Falso alarme, como no Ataque Ala.
      `desc`: «Una pelea de dibujos animados: una nube de polvo delante de ti que da varios golpes seguidos.»
      Custo: reusa `rapid` em `melee()` (genérico). Escada `brawl` em `LADDERS`. Como `rapid` não está em `ADD` do `applyMods`, a escada usa atribuição (`m: { rapid: 4 }`), o que funciona. A direção sorteada por golpe é um `side` aleatório (o campo `side` já existe). `rollCloud` em `combat-fairy.js`: cria um projétil com `pierce: 999` e `tick`, igual ao Ciclón de Hojas (o campo `tick` já existe), com `vis.proj = 'brawl'`. Forma `brawl` em `vfx-fairy.js`.
      Riscos: parece com o Ataque Ala (dois golpes alternados); a diferença está na nuvem e no número de golpes. Conferir no preview se lê diferente. Com `knock` em cada golpe, o inimigo sai do arco antes do 3.º golpe, e por isso o knock cai para 30. O Vidasfera cobra uma vez (um `cast`). O fantasma repete os golpes (o `pending` leva `ghost`) e a nuvem rolando vai sem dano.
  B: **só balanceamento.** Mantém o arco único, escada própria sem 360° e evolução própria `{ dmg: 1.5, radius: 1.3, knock: 1.4 }` → evo ~1,3×. Custo quase zero, sem identidade.
  C: **abraço que puxa.** O arco puxa os inimigos para o Pokémon em vez de empurrar (`knock` negativo) e o golpe seguinte pega todos juntos. Mais controle, mas briga com Voz Cautivadora (que empurra) e é física nova no `enemy.js`.

---

## Disarming Voice (`disarming-voice`, ES «Voz Cautivadora»): Fada, modo Funcionamento + Balanceamento

Hoje: `shove`, 360°, raio 94, dmg 15, knock 300, cd 1,15, notas (`note`) saindo. nv1 36,2 (1,06×), nv5 118 (0,77×), evo 212 (**0,67×**).
Problema / oportunidade: é o "botão de pânico" do tipo, igual a Paranormal, Onda Vacío e (antes da reforma) Remolino. Perde valor no fim.

Fantasia: uma voz encantadora que ecoa em ondas e deixa os inimigos sem vontade de lutar.

Alternativas
  A (recomendada): **eco em 3 ondas.** Em vez de um empurrão só, a voz sai em **3 anéis** com 0,18 s de intervalo, cada um maior (50 %, 75 % e 100 % do raio). Cada anel dana e empurra um pouco, e os inimigos são **levados** para fora onda a onda, em vez de arremessados. Quem está perto leva os 3 anéis.
      Visual: `FX.echoRing` (anel fino de notas `note` rosa) três vezes, com uma "boca" de som (3 arcos) no Pokémon.
      Evolução (nv5): **«Encanto»**: ×1,7 dano, +20 % de raio, +1 anel (4), e quem leva **3 anéis ou mais** no mesmo lançamento fica com **Debilitado no máximo** (6 acúmulos, −45 % do dano que causa). Chefes ganham só +2 acúmulos.
      `evoMods`: `{ t: '×1,7 daño, +20% radio, un cuarto eco y los enemigos que reciben 3 ecos quedan con Debilitado al máximo (los jefes, +2)', m: { dmg: 1.7, radius: 1.2, echo: 4, charmMax: 1 } }`
      Melhoria associada: nenhuma. Condição fica `def` (Coraza), que combina com o papel defensivo.
      Números iniciais: dmg 15 → **8** por anel, `echo: 3`, cd 1,15, radius 96, knock 300 → **140** por anel → contando ~2 anéis por inimigo em média: nv1 39 (1,16×), nv5 126 (0,83×), evo 268 (0,84×). O Debilitado no máximo (defesa) não entra no modelo.
      ⚠ O harness não conhece `echo` e vai mostrar 19,7 (0,58 ▼) / 63 (0,41 ▼) / 107 (0,34 ▼). Falso alarme.
      `desc`: «Una voz encantadora que sale en tres ecos seguidos y va apartando a los enemigos cercanos.»
      Custo: em `shove()`, `if (m.echo) X.voiceEcho(...)` em `combat-fairy.js`: 1.º anel na hora e os outros por `pending` com `kind: 'x'`, `fn: 'voiceEcho'` (gancho que já existe). Contagem de anéis por inimigo numa marca do lançamento (`e._echoId`, `e._echoN`). `charmMax` chama `e.applyWeak(6)` (ou 2 em chefe). `FX.echoRing` e `FX.charmHearts` em `vfx-fairy.js`.
      Riscos: o Debilitado no máximo em área a cada ~0,9 s é muito forte na defesa, e essa é a intenção do golpe evoluído. Por isso o limite em chefes. Com os empurrões em sequência, o inimigo pode sair do 3.º anel antes de levá-lo, e conferir no jogo se "3 anéis" acontece com frequência; se não, baixar para 2. Afasta inimigos dos golpes corpo a corpo do próprio jogador (antissinergia com Carantoña), como já é hoje. O fantasma repete os anéis sem dano.
  B: **voz que desarma tiros.** Igual a hoje, mas apaga projéteis inimigos no raio. É exatamente o Remolino reformado de Voador.
  C: **só balanceamento.** dmg 18, evolução própria `{ dmg: 2.0, radius: 1.3, knock: 1.4 }` → evo ~0,85×.

---

## Buffs: Geomancy (`geomancy`, «Geocontrol») e Moonlight (`moonlight`, «Luz de Luna»)

Os dois funcionam e estão no padrão dos buffs de outros tipos (Geocontrol: +8 % ATQ especial, +4 % DEF e +8 % VEL × 5; Luz de Luna: +1,7 de regeneração × 4, ×1,25 com sol e ×0,85 com chuva). **Não merecem mexida de mecânica nem de número** nesta reforma. Vale a parte visual barata, quando `vfx-fairy.js` existir:
- Luz de Luna: já usa `moon`. Trocar a paleta para a nova `moon` e somar 3–4 `sparkle` caindo devagar, como luar.
- Geocontrol: hoje não tem entrada em `G.VFX.MOVE` e cai no padrão do tipo (`star`). Proposta: `buff: 'sparkle'` subindo em coluna, com um anel de runas (pode ser o `FX.ring` com traço pontilhado).

Custo: duas linhas no `G.VFX.MOVE`. Uma observação de texto: a `desc` do Geocontrol termina com «(más lento)», que o jogador não entende (é a recarga de 1,2 s, maior que a dos outros buffs). Vale reescrever no fechamento, se o dono quiser: «Aura de equipo: acumula ATAQUE especial, DEFENSA y VELOCIDAD. Tarda más en recargarse.»

---

## NOVO 1: Moonblast (`moonblast`, ES «Fuerza Lunar»): Fada, modo Novo

Hoje: não existe. Fada **não tem nada à distância** além do anel do Viento Feérico e do coração teleguiado. Não há golpe de área longe do corpo.
Problema / oportunidade: o papel de artilharia, com o golpe-assinatura de Fada do jogo original (Fuerza Lunar baixa o ataque especial do alvo, isto é, Debilitado).

Fantasia: uma lua cheia cai do céu sobre o grupo de inimigos e estoura em luz prateada.

Alternativas
  A (recomendada): **`kind: 'meteor'`, uma lua grande.** Cai **uma** lua por lançamento sobre o alvo atual (não sorteado), com 0,7 s de aviso (sombra redonda que cresce). No impacto, dano em área grande e **+2 acúmulos extras de Debilitado** em todos. Diferença para Avalancha, Granizo e Puño Meteoro: uma queda só, grande e lenta, que debilita.
      Visual: `FX.moonFall` (lua cheia prateada com halo, descendo e crescendo; a sombra no chão fica azulada), estouro em `FX.ring` prata + `sparkle` + um crescente de luz que se abre.
      Evolução (nv5): **«luna llena»**: ×1,6 dano, +15 % de raio, e a lua **se parte em 4 lascas** que voam em X a partir do impacto (projéteis curtos, perfuram 1, 40 % do dano).
      `evoMods`: `{ t: '×1,6 daño, +15% radio y la luna se parte en cuatro esquirlas que salen en X y atraviesan a un enemigo', m: { dmg: 1.6, radius: 1.15, shards: 4 } }`
      Melhoria associada: **nova `syn_meteor` «Lluvia extra»**: «+1 meteoro en cada lanzamiento de los ataques de meteoro y caen un 20 % más rápido». Serve também Avalancha, Granizo e Puño Meteoro (Pedra, Gelo, Aço), que estão baixos no nv5 (0,59×, 0,47× ▼ e 1,00×). Para Fuerza Lunar, «+1 luna» sobre o segundo alvo mais próximo. Condição de evolução: `syn_meteor` (ou `area` se o dono não quiser melhoria nova).
      Números iniciais: especial, cd 2,4, dmg 44, count 1, radius 66, `fall: 0.7`, `weakAdd: 2`, escada nova `moon` (+30 % raio / +45 % dano / −25 % recarga / +1 luna e +30 % dano) → nv1 35,7 (1,05×), nv5 160 (1,05×), evo 255 (0,80×) + lascas. **Confiança `baixa`** (`meteor`).
      `desc`: «Una luna llena cae del cielo sobre el enemigo y estalla en luz plateada. Debilita mucho a los que alcanza.»
      Custo: reusa `meteors()` e o campo `meteor`. Precisa: alvo por `spotFor` em vez do sorteio quando `m.id === 'moonblast'` (ou campo `aimed: 1`), `fall` por golpe (hoje fixo 0,5), e `X.moonImpact` depois do `blast` (Debilitado extra e lascas). `syn_meteor`: entrada em `STATS` do `levelup.js` (`affects: ['meteor']`, a tag já existe), `pl.meteorAdd` lido em `shots()` (uma linha, como `turretAdd`), `NEED_NAME.syn_meteor`. Escada `moon` em `LADDERS`. `FX.moonFall` em `vfx-fairy.js` e ramo do desenho da queda por id (hoje a queda desenha `vis.proj`).
      Riscos: com «Lluvia extra» a lua dupla pode ser forte (2 × 44 em área). No modo de mira manual, o `meteors()` joga a 160 px na direção da mira: manter. No fantasma, a lua cai sem dano (o `blast` já sai se `f.ghost`).
  B: **`projectile` lento com explosão.** Uma esfera lunar que viaja devagar e explode no impacto. Repete a Bomba Germen (`blast`) de Planta.
  C: **`charge`, raio lunar.** Carrega e solta um raio prateado. Repete Rayo Solar e Hiperrayo, e perde a área longe do corpo.

---

## NOVO 2: Fairy Lock (`fairy-lock`, ES «Cerrojo Feérico»): Fada, modo Novo

Hoje: não existe. Fada **não tem controle que segura**: Voz Cautivadora só afasta.
Problema / oportunidade: uma armadilha que prende, para jogar de costas (o jogador foge e deixa o anel para trás). No jogo original, Cerrojo Feérico impede a fuga.

Fantasia: um anel de fadas (cogumelos e brilhos) no chão; quem pisa fica preso no lugar.

Alternativas
  A (recomendada): **`kind: 'mine'`, anel que prende.** Deixa um anel de fadas no chão onde o Pokémon está. Quando um inimigo pisa, o anel estoura: dano em área e **aturde 1 s** todos dentro (chefes 0,35 s, a mesma regra do `stun`). Diferença para Púas, Púas Tóxicas e Disparo Demora: o efeito é segurar no lugar, não veneno nem lentidão.
      Visual: `FX.fairyRing` (6–8 cogumelinhos rosas em círculo com `sparkle` piscando, desenhado no chão) e, ao estourar, colunas de luz curtas saindo dos cogumelos e `FX.charmHearts` sobre os presos.
      Evolução (nv5): **«cerrojo total»**: ×1,8 dano, +20 % de raio, e ao estourar o anel **puxa** para dentro os inimigos num raio 1,6× maior antes de prender.
      `evoMods`: `{ t: '×1,8 daño, +20% radio y, al saltar, el anillo atrae hacia dentro a los enemigos cercanos antes de atraparlos', m: { dmg: 1.8, radius: 1.2, lockPull: 1 } }`
      Melhoria associada: «Campo minado» (`syn_mine`), que já existe. Condição de evolução: `syn_mine` (falta a entrada em `NEED_NAME`).
      Números iniciais: especial, cd 1,6, dmg 24, count 1, radius 62, dur 8, `stun: 1.0`, escada `mine` → nv1 27,5 (0,81×), nv5 104 (0,68×), evo 187 (0,59×). O aturdimento e o puxão não entram no modelo, e a família `mine` toda está baixa no nv5 (0,45×–0,68×). **Confiança `baixa`** (`mine`).
      `desc`: «Dejas en el suelo un anillo de hadas. El primer enemigo que lo pisa lo hace saltar y todos los de dentro quedan atrapados un momento.»
      Custo: reusa `mines()` e o campo `mine`. O `blast` não aplica `stun`, então precisa de `X.fairyLock(f)` logo depois do `blast` do campo (estouro por pisada; no estouro por tempo, sem aturdir). `lockPull` puxa por `knock` negativo ou deslocamento direto antes do aturdir. Desenho do anel por id no `drawGroundFields` (hoje o `mine` desenha `vis.proj`). `NEED_NAME.syn_mine`.
      Riscos: aturdir em área com recarga de 1,6 s é forte com Infortunio, Recurrente e golpes de área. O 1 s e a regra de chefes seguram. O limite de minas por jogador (`4 + n × 2`) é compartilhado com Púas e outras: com várias minas equipadas, as mais velhas somem. No fantasma, o anel aparece e estoura sem dano (o `blast` sai se `ghost`).
  B: **`kind: 'stun'`, zona com aviso.** Aparece sobre o alvo, avisa e aturde. Já existem 4 `stun` (Onda Trueno, Tumba Rocas, Liofilización, Puño Dinámico) e perde o jogo de armadilha.
  C: **Encanto (`charm`, ES «Encanto»), coração que desarma.** Projétil teleguiado lento que busca o inimigo com **mais vida** perto e o deixa com Debilitado no máximo e aturdido 0,6 s. Controle de elite em vez de controle de grupo. Custo baixo (reusa `homing`, alvo por vida), mas sobrepõe a evolução da Voz Cautivadora.

---

## NOVO 3: Spirit Break (`spirit-break`, ES «Choque Anímico»): Fada, modo Novo

Hoje: não existe. Fada **não tem mobilidade** e só tem um golpe físico (Carantoña). Granbull, Mawile, Azumarill e Grimmsnarl (todos na pokédex do jogo) são de ataque físico no original.
Problema / oportunidade: uma investida física com papel próprio: lançar um inimigo como bola de boliche contra os outros.

Fantasia: um soco cheio de energia rosa que arremessa o inimigo longe e derruba quem estiver atrás.

Alternativas
  A (recomendada): **investida que arremessa.** `kind: 'dash'` curto (130 px). O **último inimigo** atingido na investida leva um soco final e é **arremessado** para a frente (knock 260); enquanto voa, **dana os inimigos em que bate** (60 % do dano). Diferença para Golpe Aéreo (crítico garantido) e Pájaro Osado (execução): o dano em área vem do inimigo arremessado, não da investida.
      Visual: estela rosa com `sparkle` ao longo do traço, `FX.spiritHit` (punho rosa e estrela) no soco, e o inimigo arremessado deixa um rastro de estrelinhas até parar.
      Evolução (nv5): **«golpe y vuelta»**: ×1,5 dano, −15 % de recarga, e depois do soco o Pokémon **salta de volta** ao ponto de partida (bate e foge).
      `evoMods`: `{ t: '×1,5 daño, -15% recarga y, tras el golpe, saltas de vuelta al punto de partida', m: { dmg: 1.5, cd: 0.85, hitRun: 1 } }`
      Melhoria associada: «Embiste» (`syn_dash`), que já existe. Condição de evolução: `syn_dash`.
      Números iniciais: físico, cd 1,4, dmg 36, radius 130 (distância), width 36, knock 260, `bowl: 0.6`, escada `dash` → nv1 29,3 (0,86×), nv5 118 (0,77×), evo 208 (0,66×). O dano do arremesso não entra no modelo (estimativa +25–40 % em grupo, e aí o evo fica perto de 0,9×).
      `desc`: «Te lanzas y le das un puñetazo al último enemigo que tocas: sale volando y golpea a los que encuentra en su camino.»
      Custo: ramo `if (m.bowl || m.hitRun) X.spiritBreak(...)` em `dash()`, em `combat-fairy.js`, no padrão do `flyDash` de Voador (`dashLine` já existe em `combat-flying.js`; vale subir para o `ctx` em vez de copiar). O arremesso é um projétil invisível que segue o inimigo arremessado por 0,4 s (`pierce: 999`, `hits` próprio, excluindo o próprio arremessado), ou um `fieldTick` próprio que lê a posição do inimigo. `hitRun` por `pending` com 0,15 s, voltando com `isFree`. `FX.spiritHit` em `vfx-fairy.js`.
      Riscos: chefes e inimigos pesados não devem voar (o `knock` já é menor neles; conferir e não criar o projétil se o empurrão for pequeno). O salto de volta pode levar o jogador para onde já chegaram inimigos novos. Somado a Golpe Aéreo e Pájaro Osado num Pokémon Fada/Voador (Togekiss), são 3 investidas: o jogador escolhe. No fantasma, sem arremesso nem salto (a posição do jogador não muda no `dash` fantasma).
  B: **só soco, sem investida.** `kind: 'melee'` de arco curto com o mesmo arremesso. Mais barato, mas fica com dois golpes corpo a corpo parecidos no tipo (com Carantoña).
  C: **Encanto (`charm`)**, a mesma da alternativa C do Cerrojo Feérico, se o dono preferir um terceiro golpe de controle a uma investida.

---

## Tabela-resumo do tipo

Score do harness (dano × acertos × alvos ÷ ciclo, média geométrica entre alvo único e área) e, entre parênteses, a razão sobre a mediana global (nv1 34,1 · nv5 152,5 · evo 317,5). Faixa aceita: 0,6–1,6×. "Proposta" = números da alternativa recomendada, simulados com o modelo do harness (cópia do script com o catálogo de Fada trocado, no rascunho, não gravada no repo).

| id | modo | recomendada | hoje nv1 / nv5 / evo | proposta nv1 / nv5 / evo | não modelado |
|---|---|---|---|---|---|
| `fairy-wind` | Func. + Bal. + Visual | A: espiral, evo espiral dupla | 74 (**2,16**) / 384 (**2,52**) / 819 (**2,58**) | 43 (1,27) / 210 (1,37) / ~445 (1,40)* | curva, 2.ª espiral; `nova` superestimado |
| `dazzling-gleam` | Func. + Visual | A: aura que pisca, evo aturde no Debilitado máx. | 38 (1,12) / 194 (1,27) / 349 (1,10) | 38 (1,12) / 194 (1,27) / 310 (0,98)* | clarão ×3, Debilitado extra, aturdir |
| `draining-kiss` | Func. + Bal. | A: beijo que volta e cura na chegada, evo relança | 24 (0,69) / 128 (0,84) / 461 (1,45) | 29 (0,85) / 157 (1,03) / 354 (1,12) | passagem de volta, relançamento, cura |
| `play-rough` | Func. + Bal. + Visual | A: nuvem de briga (3 golpes), evo nuvem rola | 51 (1,49) / 282 (**1,85**) / 697 (**2,20**) | 44 (1,29) / 195 (1,28) / 253 (0,80)* | nuvem rolando, knock |
| `disarming-voice` | Func. + Bal. | A: eco em 3 anéis, evo Debilitado máx. | 36 (1,06) / 118 (0,77) / 212 (0,67) | 39 (1,16) / 126 (0,83) / 268 (0,84)* | Debilitado máx., knock |
| `moonblast` (novo) | Novo | A: `meteor`, lua única, evo lascas | – | 36 (1,05) / 160 (1,05) / 255 (0,80) | Debilitado +2, lascas; conf. **baixa** |
| `fairy-lock` (novo) | Novo | A: `mine`, anel que aturde, evo puxa | – | 28 (0,81) / 104 (0,68) / 187 (0,59) | aturdir 1 s, puxão; conf. **baixa** |
| `spirit-break` (novo) | Novo | A: `dash` que arremessa, evo bate e volta | – | 29 (0,86) / 118 (0,77) / 208 (0,66) | inimigo arremessado (+25–40 %) |
| `geomancy` / `moonlight` | Visual | só `sparkle`/paleta `moon` no `MOVE` | buff | buff | – |

\* Contando o que o harness oficial **não** vê: segunda espiral (×1,7), clarão (×1,5 na média), `rapid` 3–4 golpes e ~2 anéis de eco por inimigo. O harness oficial vai mostrar: Viento Feérico evo 262 (0,82); Brillo Mágico 25,5 (0,75) / 129 (0,85) / 207 (0,65); Carantoña 14,6 (0,43 ▼) / 48,6 (0,32 ▼) / 63 (0,20 ▼); Voz Cautivadora 19,7 (0,58 ▼) / 63 (0,41 ▼) / 107 (0,34 ▼). São falsos alarmes do modelo, como o Ataque Ala na reforma de Voador.

Depois da reforma, o tipo passa de 5 para 8 golpes de dano, com papéis distintos: espiral radial inicial (Viento Feérico), aura com ritmo (Brillo Mágico), cura visível (Beso Drenaje), corpo a corpo de vários golpes (Carantoña), defesa que debilita (Voz Cautivadora), artilharia (Fuerza Lunar), armadilha que prende (Cerrojo Feérico) e investida física que arremessa (Choque Anímico). **Nenhum `kind` novo.** O fio do tipo é o Debilitado: Brillo Mágico e Fuerza Lunar acumulam mais, Beso Drenaje cura mais com ele, Voz Cautivadora e Brillo Mágico evoluídos o usam no máximo. Mecânicas novas: projétil que curva, projétil que volta ao acertar e cura na chegada, inimigo arremessado que dana.

**Arquivos que a implementação tocaria** (para o dono dimensionar): `js/data/moves/fairy.js` (dados, `evo`, `evoMods`), `js/data/moves.js` (escadas `breeze`, `brawl`, `moon`; `NEED_NAME.syn_aura/syn_mine/syn_meteor`), `js/systems/combat-fairy.js` (**novo**, sem migração, porque Fada não tem código no `combat.js`), ganchos pequenos no `combat.js` (`twinSpiral` no `nova`, `flash` no `aura`, `kissBack`/`relaunch` no acerto de projétil, `echo` no `shove`, alvo e `fall` no `meteor`, `meteorAdd` em `shots()`, estouro do `mine`, `bowl`/`hitRun` no `dash`), `js/entities/projectile.js` (`curl`), `js/systems/levelup.js` (`syn_meteor`), `js/entities/vfx-fairy.js` (**novo**), `vfx.js` (`MOVE` e paleta `moon`), `dev.html` e `tools/fada-ataques-preview.html` (3 cartões novos), e no fechamento `lang-pt.js`, `lang-en.js`, `lang-updates.js` (fr/it/zh), `changelog.js`.

---

## Decisões do dono

1. **Aprovar cada uma das 8 fichas** (ou trocar de alternativa). As recomendadas são todas A.
2. **Viento Feérico (inicial) perde dano no começo**: aceitar ~1,27× no nv1 (hoje 2,16×, mas todo `nova` sai inflado no modelo)? Ou manter dmg 10 para o inicial não se sentir mais fraco?
3. **Melhoria nova `syn_meteor` «Lluvia extra»** (serve Fuerza Lunar, Avalancha, Granizo e Puño Meteoro, que estão baixos no nv5): sim, ou Fuerza Lunar evolui com «Extensión» e fica sem melhoria nova?
4. **Debilitado no máximo em área** (Voz Cautivadora evoluída) e **aturdir quem está no máximo** (Brillo Mágico evoluído): os dois juntos deixam Fada muito defensivo. Aprovar com os limites propostos (chefes só +2 acúmulos e nunca aturdidos pelo clarão; 1 aturdir a cada 3 s por inimigo)?
5. **Terceiro golpe novo**: investida física que arremessa (Choque Anímico) ou um terceiro controle (Encanto, coração que desarma o inimigo mais forte)?
6. **Nomes da tabela `evo`**: hoje `fairy-wind → 'Fuerza Lunar'`, `play-rough → 'Choque Anímico'`, `disarming-voice → 'Encanto'`, `dazzling-gleam → 'Campo de Niebla'`, `draining-kiss → 'Luz Lunar'`. Não aparecem no jogo (o nome é fixo desde 18-11), mas Fuerza Lunar e Choque Anímico passam a ser golpes próprios. Proposta: igualar ao nome do próprio golpe, como em Fantasma e Voador.
7. **Condições de evolução**: Brillo Mágico passa de `rgn` para `syn_aura` (Aura amplia); novos: Fuerza Lunar → `syn_meteor`, Cerrojo Feérico → `syn_mine` (Campo minado), Choque Anímico → `syn_dash` (Embiste). A conquista «Maestro de movimientos» sobe +3 de meta, como em Planta, Fantasma e Voador.
8. **Texto do Geocontrol**: trocar o «(más lento)» por «Tarda más en recargarse»?
