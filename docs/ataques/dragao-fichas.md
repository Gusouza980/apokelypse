# Dragão (`dragon`): fichas de ataque, fase 1

Pipeline `pokesurvivor-ataques`. Modo: **Novo / reformulação** (visual, funcionamento, evolução do nv5 com comportamento novo, balanceamento e 5 ataques novos), no padrão de Voador (`docs/ataques/voador-fichas.md`), Fogo (`fogo-fichas.md`) e Normal (`normal-fichas.md`).
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo em **espanhol** (chave i18n). O nome entre aspas é o nome oficial em inglês, que é o que o jogador vê em PT-BR. As chaves de nome estão em `lang-pt.js` (`'Furia Dragón': 'Dragon Rage'`, `'Cometa Draco': 'Draco Meteor'`, `'Danza Dragón'`, `'Clamor Escama'`) ou na coluna PT de `lang-updates.js` (`Dragoaliento → Dragon Breath`, `Garra Dragón → Dragon Claw`, `Enfado → Outrage`, `Pulso Dragón → Dragon Pulse`). As que faltam (Cola Dragón, Ráfaga Escamas, Corte Vacío) o fechamento cria.

Medição fresca: `node tools/balance/ataques_balance.js --type dragon` e `--move <id>` em 20-11-2026. Mediana global: **nv1 32,6 · nv5 137,3 · evo 254,2**. Faixa ×0,6–×1,6. O modelo é dano × acertos × alvos ÷ ciclo. **Não conta a regra do Dragão** (dano maior contra feridos), nem crit, knock, estado, fragmentos, saltos, explosão secundária ou atração. Os números «propostos» foram simulados numa cópia do catálogo fora do repo (mesmo modelo do harness, escadas novas incluídas). Onde a confiança é `baixa` (meteor, vortex), a ficha dá também uma estimativa manual e diz como foi feita.

---

## Fase 0: briefing

**O que existe** (`js/data/moves/dragon.js`): 4 golpes de dano e 2 buffs. `dragon-rage` é o golpe inicial de todo Pokémon com Dragão como tipo principal (`START.dragon`, `moves.js:578`): são **37** Pokémon (Dratini, Bagon, Gible, Axew, Goomy, Jangmo-o, Dreepy, Frigibax, Latias/Latios, Rayquaza, Reshiram, Zekrom...), e 67 têm Dragão em algum dos tipos. `evoMods` está **vazio**: todos evoluem pela regra genérica do `kind`.

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `dragon-rage` | beam | 35,4 (1,08) | 133 (0,97) | 379 (1,49) | Inicial. Números saudáveis. Visual é o `comet` do **Hiperrayo** (`vfx.js:964` e `:1002`) |
| `dragon-breath` | cone | 70,0 (**2,15 ▲**) | 257 (**1,88 ▲**) | 701 (**2,76**) | 7 baforadas de 7. O harness superestima `cone` em alvo único (conta todas as baforadas no mesmo inimigo), mas mesmo descontando é o mais forte do tipo no nv1. Visual é a forma `fire` com brasas: **parece Fogo** |
| `dragon-claw` | melee | 53,6 (**1,64 ▲**) | 297 (**2,17 ▲**) | 734 (**2,89**) | A escada do `melee` abre 360° no nv5 e a evolução genérica dá 360° de novo (o mesmo problema do Ataque Ala e do Placaje). Visual é a cruz (`cross`) do Tajo Umbrío e de Inseto |
| `outrage` | spin | 82,5 (**2,53 ▲**) | 361 (**2,63 ▲**) | 936 (**3,68**) | O golpe mais forte do tipo e um dos mais fortes do jogo. É o 5.º `spin` do catálogo (Giro Rápido, Patada Giro, Giro Bola, Tajo Umbrío), sem nada próprio |
| `dragon-dance` | buff | – | – | – | Ataque físico e velocidade, 5 acúmulos. Funciona |
| `clangorous-soul` | buff | – | – | – | Vários atributos, paga 0,1 % da vida por nível. Funciona |

(Score = média geométrica entre alvo único e área. Entre parênteses, razão sobre a mediana global.)

### A regra do tipo hoje

- `G.TypeStatus.dragonMul(e)` (`type-status.js:129`): dano × (1 + 0,75 × vida perdida do alvo). Vida cheia ×1,0; metade ×1,375; quase morto ×1,75. Aplicada em `dressHit` (`combat.js:214–224`), chamado no `hit` (`combat.js:2188`) e no acerto de projétil (`combat.js:2355`). Acima de ×1,15 o número de dano sai violeta (`#b06cff`).
- Vale contra chefes. Não vale em PvP (`e.uid` sai antes do `dressHit`).
- **Cooperativo:** o cliente recebe a vida dos inimigos no instantâneo (`coop.js:209`, `Math.ceil(e.hp)`), então a regra funciona no cliente sem código de rede.
- **É invisível para o jogador.** Só aparece no wiki (`wiki.js:247`) e numa frase antiga do changelog. Nenhum card mostra o chip, porque `TYPE_TAG` (`moves.js:665`) não tem `dragon`, e nenhum golpe joga com ela: todos são genéricos e só "acontecem" de ser melhores no fim da luta.
- Dragão **não tem estado no inimigo** (`TypeStatus.BY_TYPE` não tem `dragon`), como Normal e Fantasma.

### Achados (valem independente da reforma)

1. **Chave duplicada em `G.VFX.MOVE`**: `'dragon-dance'` aparece em `vfx.js:965` (`{ buff: 'arrow' }`) e `vfx.js:977` (`{ buff: 'arrow', pal: 'dragon' }`). A segunda ganha; a primeira é lixo. Tirar na fase 2.
2. Os nomes da tabela `evo` (Cometa Draco, Pulso Dragón, Carga Dragón, Dracoflecha) são **dado morto**: desde 18-11 o nome não muda ao evoluir (`moves.js` `evolve`). Esta reforma usa Cometa Draco e Pulso Dragón como **golpes novos**; proposta: igualar a tabela ao nome do próprio golpe, como em Voador e Fantasma.
3. **Discos (MT)**: `tms.js` vende `dragon-claw` (780), `dragon-dance` (400) e `outrage` (1020), e muitos Pokémon de outros tipos aprendem Garra Dragón e Enfado por disco (Charizard, Gyarados, Tyranitar, Garchomp...). Mudar esses golpes muda o que quem comprou o disco recebe (o id fica; o golpe muda).
4. **Vórtice no cliente**: o tique do campo `vortex` pula inimigos `remote` (`combat.js:1557`), então no cooperativo o remolino de um **convidado** não puxa ninguém (vale para Vendaval, Torbellino etc. hoje). Afeta Corte Vacío (ficha nova). Fica registrado; não é desta reforma.
5. **Skins**: Rayquaza e Giratina de Halloween tingem os ataques de Dragão com `ETHER_DRAGON` (`skins.js:25`, `:48–50`) via `castLook`. Todo desenho novo tem que usar `vis.pal`, nunca a paleta `dragon` fixa.

### Onde o Dragão vive no código

- **Não há `js/systems/combat-dragon.js`** e **não há ramo por id de Dragão no `combat.js`** (grep pelos 6 ids: só `vfx.js`, `tms.js` e `START`). O que é do tipo no motor é só a regra (`dressHit`, 4 linhas), que fica no núcleo como a do Fantasma (`ghostDotMul`) e a do Elétrico (`soakElectricMul`).
- **Não há bloco para migrar.** O código novo nasce em `js/systems/combat-dragon.js`, registrado com `G.Combat.register`, carregado depois de `combat-normal.js` em `dev.html`. O `combat.js` só ganha as chamadas `X.algo(...)` quando o campo do golpe existir (no `beam`, `cone`/acerto de projétil, `meleeStrike`, campo `spin`, `meteors`, `fireProjectiles`, `vortex`). Como nenhum bloco sai do `combat.js`, o A/B (`combat_fingerprint.js`) não é obrigatório antes da primeira mudança; continua valendo rodar `--snapshot-check` antes e `--snapshot-update` depois.
- Visual hoje: `vfx.js:964` (`dragon-rage`: `beam/proj: comet`), `:965` e `:977` (`dragon-dance`), `:1033–1035` (`dragon-breath`: `fire` + `ember`; `dragon-claw`: `cross`; `outrage`: `claw`). Forma `comet` em `vfx.js:321` (fica para o Hiperrayo e o Puño Meteoro). Paleta `dragon` em `vfx.js:31` (`#160a50 #2e1ea0 #5a3cff #a490ff #e8e2ff`). Desenho próprio novo vai em `js/entities/vfx-dragon.js` (novo), carregado depois de `vfx-normal.js`.
- **Não existe `tools/dragao-ataques-preview.html`.** Será criado na fase 2 copiando `tools/aco-ataques-preview.html` (o mais recente, que já carrega um único `vfx-<tipo>.js` e tem `melee`, `beam` e `meteor`), trocando `vfx-steel.js` por `vfx-dragon.js` e os cartões pelos 11 golpes.
- Vagas de uma run: 2 ataques (até 6) e 2 buffs (até 4).

---

## Fio do tipo: **abrir a ferida e caçar o ferido**

Fogo ficou com «acender e detonar», Veneno com «piorar com o tempo», Normal com a Revanche de quem apanha, Voador com execução. Dragão já tem a regra certa para um tipo de **caçador**: quanto mais ferido o alvo, mais dói. A reforma não troca a regra, só a torna **visível** e faz os golpes **jogarem com ela**, com três papéis:

- **Abrir** (ferir muitos e marcar): Dragoaliento, Cola Dragón e o rugido final do Enfado evoluído aplicam **Herida** (Ferida).
- **Caçar** (escolher o mais ferido): Pulso Dragón, os fragmentos do Cometa Draco, o bote da Garra Dragón evoluída e os ramos da Furia Dragón evoluída miram o inimigo com **menor % de vida** no alcance (campo `prey`).
- **Rematar** (pagar mais pelo ferido): Furia Dragón (a regra vale em dobro) e Garra Dragón (crítico contra ferido).

### Estado novo (opcional): **«Herida» (Ferida dracônica)**

- Aplicado **só** por golpes com o campo `wound` (Dragoaliento, Cola Dragón, rugido do Enfado evoluído), não por todo golpe de Dragão.
- Dura 4 s, não acumula (renova). Enquanto dura, a regra do Dragão lê o alvo como se tivesse perdido **+25 % de vida a mais** (teto 100 %): `dragonMul = 1 + 0,75 × min(1, perdida + 0,25)`. Um inimigo de vida cheia com Ferida leva ×1,19 de todo golpe de Dragão; com metade da vida, ×1,56 em vez de ×1,375.
- Por que existe: sem ela, os golpes de "abrir" do tipo não têm pagamento nenhum (um inimigo novo leva ×1,0). Com ela, o tipo tem um ritmo: o sopro marca, o resto da build paga em cima.
- Vale contra chefes (é só +19 pontos no multiplicador). No cooperativo, a Ferida de um jogador ajuda **todos** os jogadores com golpes de Dragão no mesmo inimigo.
- Visual: três riscos de garra violeta sobre o inimigo (`VFX.drawStatusWound`), que somem ao acabar.
- **Custo:** chave nova `wound` em `type-status.js` (`FIELD` cap 1 dur 4, `NET` com código livre, proposta `'d'`, `BIT` 8192, entrada em `DRAW` e em `pack`), `applyWound` em `enemy.js` no molde de `applyBlind`, e `dragonMul` lendo `e.wound > 0 || (e.net && e.net.st2 & BIT.wound)` (no cliente o estado chega só como bit; como a Ferida é 0/1, o bit basta). Não passa pelo `TypeStatus.onHit` (o tipo não ganha `BY_TYPE`): `combat-dragon.js` chama `e.applyType('wound', 1)` só nos golpes com `wound`.

### Mira «presa» (`prey`)

Golpes com `prey` escolhem, dentro do alcance, o inimigo com **menor % de vida** (a Ferida conta como os 25 % a mais). Inimigo de vida cheia só é escolhido se não houver ferido. Uma função só em `combat-dragon.js` (`X.preyPick(pl, x, y, r, n, exclude)`), lida no cliente pela vida sincronizada. Nenhum outro tipo mira por vida: Desquite mira quem te bateu, Rapidez os mais longe, Carga Tóxica os envenenados, Puño Meteoro o mais imantado.

### Chip «Remate» nos cards

`TYPE_TAG.dragon = 'finisher'`, rótulo `TAG_LABEL.finisher = 'Remate'` (PT «Remate»). Todo golpe de Dragão passa a mostrar o chip, e é a primeira vez que o jogador vê que a regra existe. Custo: 2 linhas em `moves.js` e a tradução. Serve também de `affects` para a melhoria abaixo.

### Melhoria nova (opcional): **«Frenesí»** (`syn_frenzy`)

`desc`: «Cada golpe de Dragón a un enemigo con menos del 30 % de vida te da 1 de Frenesí (máx. 5; se pierde 3 s después del último): +6 % de daño de Dragón y +3 % de velocidad por acumulación.»
- `affects: ['finisher']`, `max: 1`, `synW: 6`, `noTier: true` (como Embiste e Aguante). Só aparece com golpe de Dragão.
- É o Enfado do jogo (fúria que se alimenta da caça) e o "rampage" do tipo. Diferença de Incendio (Fogo, passa queimadura **na morte**) e de Revanche (Normal, sobe quando você **apanha**): aqui sobe quando você **bate em ferido**.
- Gatilho em "golpe em inimigo abaixo de 30 %", e **não** em "abate": no cliente cooperativo o inimigo é uma cópia que nunca morre localmente (`enemy.js:291–296`, a vida fica em 1 até o anfitrião decidir), então "ao matar" nunca dispararia para o convidado. A vida da cópia é sincronizada, então "abaixo de 30 %" funciona.
- Recurso **local** do jogador (como Nitro e Revanche): sem código de rede. Custo: `pl.frenzyN/frenzyT` em `combat-dragon.js`, leitura no multiplicador de dano dos golpes de Dragão e na fórmula de velocidade de `player.js:196` (mesmo lugar do Nitro), visual `FX.frenzy` (olhos e contorno vermelho-violeta pulsando por acúmulo, sem número).
- Condição de evolução do **Enfado**.
- Alternativa B: **«Golpe de gracia»** (`syn_finisher`): «La regla de Dragón sube: hasta ×2 contra enemigos casi muertos (+0,25 por mejora, máx. 2).» Mais barata (um coeficiente em `dragonMul`, que precisa saber o dono do golpe), só número.

### Builds

| build | golpes (par mínimo) | buff | o que a combinação faz | o que não combina |
|---|---|---|---|---|
| **Abre e remata** | Dragoaliento + Furia Dragón | Danza Dragón | O sopro marca a fila da frente com Ferida; o raio do inicial paga a regra em dobro. É o caminho natural de quem começa com o inicial | Enfado: os dois querem a horda à frente, o Enfado quer a horda colada |
| **Caçador** | Pulso Dragón + Cometa Draco | Clamor Escama | O cometa fere o grupo e os fragmentos vão nos mais feridos; os pulsos caçam o que sobrou e saltam | Cola Dragón: empurra os feridos para fora do alcance do pulso |
| **Fúria** | Enfado + Cola Dragón (ou Garra Dragón) | Danza Dragón + «Frenesí» | Corpo a corpo (−25 % de dano recebido com `melee`). A cauda limpa as costas e marca; o Enfado gira no meio, e o Frenesí sobe a cada ferido | Ráfaga Escamas: a Muda tira defesa de quem fica no meio |
| **Controle** | Corte Vacío + Cometa Draco | – | A fenda puxa a horda para uma linha; o cometa cai no grupo mais denso, que agora está todo junto | Cola Dragón (empurra para longe da fenda) |
| **Corredor** | Ráfaga Escamas + Pulso Dragón | Danza Dragón | Rajadas que dão velocidade; o pulso mira sozinho enquanto você corre | Enfado (o cansaço freia) |

---

## Furia Dragón (`dragon-rage`, «Dragon Rage»): Dragão, modo Funcionamento + Visual + Balanceamento

Hoje: `beam` especial, inicial do tipo. dmg 24, cd 1,0, alcance 230, largura 34. nv1 35,4 (1,08), nv5 133 (0,97), evo 379 (1,49, com a evolução genérica do `beam`). Desenho: o cometa do Hiperrayo.
Problema / oportunidade: é o primeiro contato de 37 Pokémon com o tipo e não ensina nada dele. Mesmo desenho do Hiperrayo.

Identidade: o raio que **ensina a regra do tipo**: contra ferido, dói em dobro.

Fantasia: um rugido de fogo dracônico em linha, que fica mais feroz quanto mais a presa está machucada.

Alternativas
  A (recomendada): **rugido que remata.** Mesma linha que atravessa tudo, mas a regra do Dragão vale **em dobro** neste golpe (`woundK: 2`): vida cheia ×1,0, metade ×1,75, quase morto ×2,5. Contra a primeira onda (vida cheia) é um raio normal; no meio da luta é o melhor remate do tipo.
      Visual: deixa o `comet`. `BEAM_DRAW.dragonflame`: duas fitas de chama dracônica que se trançam ao longo do raio (violeta escuro por fora, lilás e branco no miolo), com 3–4 escamas brilhando que correm do Pokémon até a ponta. Contra alvo ferido o impacto ganha um clarão violeta maior (o número já sai violeta).
      Evolução (nv5): **«la llamarada serpentea»**: ×1,6 dano, +10 % de alcance, e do raio saem **2 ramos** de chama que se curvam até os 2 inimigos mais feridos a até 80 px da linha (60 % do dano, mira `prey`).
      `evoMods`: `{ t: '×1,6 daño, +10% alcance y del rayo salen dos llamas que se curvan hacia los dos enemigos más heridos cerca de la línea', m: { dmg: 1.6, radius: 1.1, fork: 2 } }`
      Melhoria associada: nenhuma nova. Condição `atk` (Potencia), como hoje.
      Números: dmg 24 → **22**, cd 1,0, radius 230, width 34, `woundK: 2`. Harness: nv1 **32,4 (0,99)**, nv5 **122 (0,89)**, evo **205 (0,81)**. Fora do modelo: a regra em dobro (numa luta típica, alvo com ~35 % de vida perdida, ×1,53 em vez de ×1,26, ou seja +21 % sobre os outros golpes do tipo) e os ramos da evolução (~+25 %). Real estimado: nv1 ~1,2, evo ~1,2.
      `desc`: «Un rugido de fuego dracónico en línea recta que atraviesa a todos. Cuanto más herido está el enemigo, muchísimo más daño le hace.»
      Custo: `woundK` lido em `dressHit` (`combat.js:218`, passar `m` para `dragonMul(e, k)`: 1 linha no núcleo, genérica). Os ramos em `combat-dragon.js` (`X.dragonFork(pl, m, x0, y0, x1, y1, marked)`, chamado no fim de `beam()` como o `prism` do Hiperrayo). `BEAM_DRAW.dragonflame` e `FX.dragonFork` em `vfx-dragon.js`.
      Riscos: é o inicial; o nv1 contra inimigo novo cai 8 % (24 → 22). Compensa a partir do segundo lançamento no mesmo grupo. Fantasma: o raio e os ramos são só desenho (os alvos do ramo saem da vida da cópia; pode diferir um pouco do que o dono viu, sem efeito).
  B: **rugido que abre.** O raio aplica Ferida (em vez de Dragoaliento). Fica o inicial "de abrir", e a regra continua invisível no próprio golpe. Bom se o dono não quiser o estado no sopro.
  C: **só visual e evolução de números** (`BEAM_DRAW.dragonflame`, `{ dmg: 1.7, width: 1.4, radius: 1.15 }`, evo ~1,2). Barato, sem identidade.

---

## Dragoaliento (`dragon-breath`, «Dragon Breath»): Dragão, modo Funcionamento + Balanceamento + Visual

Hoje: `cone` especial, 7 baforadas de 7, arco 0,95, vida 0,5 s, `slow 0.25`. nv1 70,0 (**2,15 ▲**), nv5 257 (**1,88 ▲**), evo 701 (**2,76**). Desenho: forma `fire` e brasas, igual a um golpe de Fogo.
Problema / oportunidade: forte demais e sem cara de dragão. Faz o mesmo papel do Aire Afilado (Voador, também `cone`).

Identidade: o **abridor** do tipo: um sopro curto e largo que deixa todo mundo **Ferido**.

Fantasia: o hálito do dragão, uma névoa de chama violeta que não queima, fere.

Alternativas
  A (recomendada): **sopro que fere.** 5 baforadas mais lentas e gordas em leque curto (arco 0,9, ~135 px). Cada inimigo tocado ganha **Ferida** (4 s). Tira a lentidão (o tipo deixa de copiar o gelo). Diferença do Aire Afilado: menos dano por baforada, sem crítico, o valor está na marca que serve ao resto da build.
      Visual: forma nova `dbreath` (nuvem de chama arredondada, núcleo lilás quase branco, borda violeta escura, 3 quadros que incham e se desfazem), sem brasas: rastro de 2–3 pontinhos violeta. Ao tocar, os três riscos da Ferida aparecem no inimigo.
      Evolução (nv5): **«las brasas se quedan»**: ×1,4 dano, +2 baforadas, e cada baforada que chega ao fim do alcance **fica parada 1,2 s** como uma brasa dracônica flutuante que dana quem a toca (40 % do dano a cada 0,3 s) e aplica Ferida. Vira uma cortina na frente do Pokémon.
      `evoMods`: `{ t: '×1,4 daño, +2 bocanadas y las bocanadas que llegan al final se quedan flotando un momento: dañan y hieren a quien las toca', m: { dmg: 1.4, count: 2, curtain: 1.2 } }`
      Melhoria associada: nenhuma nova. Condição **`shots`** (Andanada), que já soma baforada ao `cone`.
      Números: dmg 7 → **6**, count 7 → **5**, cd 0,7 → **0,8**, arc 0,9, speed 300, life 0,45, size 8, `wound: 1`, sem `slow`, escada nova **`dbreath`** (+2 baforadas / +40 % dano / +30 % alcance / +2 baforadas e +25 % dano; a do `cone` dava +3 e perfuração e estourava). Harness: nv1 **37,5 (1,15)**, nv5 **118 (0,86)**, evo **202 (0,80)**. O harness ainda conta as 5 baforadas no mesmo alvo (superestima); a cortina e o valor da Ferida para os outros golpes ficam fora.
      `desc`: «Un aliento de dragón en abanico corto. Los enemigos que toca quedan heridos: los ataques de Dragón les hacen más daño durante unos segundos.»
      Custo: `wound` no acerto de projétil (`combat.js` ~2355, `if (src.wound && X.wound) X.wound(e)`), no molde de `burn`/`slow`. Cortina: `onExpire` do projétil cria um campo `dragonEmber` em `combat-dragon.js` (`register({ fieldTick: { dragonEmber } })`). Forma `dbreath` em `vfx-dragon.js`.
      Riscos: depende do estado Ferida (decisão do dono). Sem ele, a alternativa B. Fantasma: baforadas e cortina só desenho (`ghost` no projétil e no campo).
  B: **sopro que paralisa** (como no jogo, 30 % de paralisia). Usa o estado do Elétrico (`para`): mistura identidade de tipos, e a paralisia já é do Elétrico.
  C: **só balanceamento e visual**: dmg 6, count 5, `slow` mantido, forma `dbreath`, evo genérica do `cone`. Tira o ▲, sem papel novo.

---

## Garra Dragón (`dragon-claw`, «Dragon Claw»): Dragão, modo Funcionamento + Balanceamento + Visual

Hoje: `melee` físico, raw dmg 19 (23 depois do bônus de corpo a corpo), cd 0,52, raio 52 (65), arco 2,0 (2,5), knock 70. nv1 53,6 (**1,64 ▲**), nv5 297 (**2,17 ▲**), evo 734 (**2,89**). A escada abre 360° no nv5 e a evolução genérica dá 360° de novo. Desenho: a cruz de Inseto e do Tajo Umbrío. Vendida em disco (780).
Problema / oportunidade: o 360° duplo vira pião (papel do Enfado). O desenho não é de garra.

Identidade: a garra que **acha a ferida**: crítico frequente contra quem já está machucado.

Fantasia: três garras rasgando, do jeito que um dragão termina a caça.

Alternativas
  A (recomendada): **garra do caçador.** Arco à frente, sem 360° (escada **`garra`** do Aço: +40 % dano / +25 % alcance / −25 % recarga / +45 % dano e empurra mais). **+30 % de chance de crítico contra inimigos abaixo de 50 % de vida** (a Ferida conta). Mesmo molde do `critVsPoison` do Veneno X, outra condição.
      Visual: `FX.dragonClaw`: três riscos paralelos curvos (não a cruz), violeta com borda clara, que ficam 0,25 s. No crítico, os riscos ficam brancos e soltam 4–5 escamas (forma nova `scale`).
      Evolução (nv5): **«Carga Dragón»** (o nome antigo vira comportamento): ×1,5 dano, +15 % de alcance, e se algum inimigo do arco ficou abaixo de 30 % de vida, você **dá um bote**: salta até 110 px até o inimigo mais ferido a até 150 px e rasga de novo lá (mesmo golpe, sem custo extra). Recarga interna do bote 1,2 s.
      `evoMods`: `{ t: '×1,5 daño, más alcance y, si un enemigo queda con poca vida, saltas sobre el más herido de cerca y le vuelves a arañar', m: { dmg: 1.5, radius: 1.15, pounce: 1 } }`
      Melhoria associada: nenhuma nova. Condição **`spd`** (Carrera), que combina com o bote (hoje `atk`).
      Números: raw dmg 19 → **16** (19 com o bônus), cd 0,52 → **0,55**, radius 52 → **50**, arc 2,0 → **1,8**, knock 70 → **50**, `critVsWound: 0.3`, `ladder: 'garra'`. Harness: nv1 **38,5 (1,18)**, nv5 **130 (0,95)**, evo **225 (0,88)**. Fora: o crítico (com 30 % a mais contra ferido, ~+15 % no meio da luta) e o bote (~+20 % no evo).
      `desc`: «Tres zarpazos de dragón en arco delante de ti. Contra enemigos con poca vida, suelen ser golpes críticos.»
      Custo: `critVsWound` em `isCrit` (`combat.js:2161`, uma linha ao lado do `critVsPoison`, chamando `X.isWounded(e)`). Bote em `combat-dragon.js` (`X.pounce`, chamado no fim do `meleeStrike` como `wingFeathers`/`rollCloud`; move o jogador com `isFree` e dá `invuln` 0,2 s, no molde do `dash`). `FX.dragonClaw` e forma `scale` em `vfx-dragon.js`.
      Riscos: o bote mexe o jogador sozinho (o mesmo cuidado do Golpe Aéreo evoluído). A recarga interna e o limite de 110 px seguram. Disco: quem comprou leva a garra nova. Fantasma: o bote não move a cópia (como o `dash`), só desenha.
  B: **garra dupla** (`rapid: 2`, `side`). Repete o Ataque Ala e o Veneno X.
  C: **só tirar o 360°** (escada `garra`, evo `{ dmg: 1.6, radius: 1.2 }`, ~1,0). Barato, sem cara.

---

## Enfado (`outrage`, «Outrage»): Dragão, modo Funcionamento + Balanceamento + Visual

Hoje: `spin` físico, 4 golpes de 12 em volta (raio 64) a cada 1,1 s. nv1 82,5 (**2,53 ▲**), nv5 361 (**2,63 ▲**), evo 936 (**3,68**). Desenho: `claw`. Vendido em disco (1020).
Problema / oportunidade: o golpe mais fora da curva do tipo, e o 5.º pião do jogo sem nada próprio.

Identidade: o único golpe com **fúria que cresce e depois cansa**.

Fantasia: o dragão perde a cabeça: golpeia sem parar, cada vez mais forte, e no fim fica tonto (no jogo, Enfado prende o usuário 2–3 turnos e deixa confuso).

Alternativas
  A (recomendada): **fúria e cansaço.** Cada lançamento é uma fúria de **2 s**: você gira golpeando em volta a cada 0,25 s (8 golpes) e **cada golpe bate 8 % mais forte que o anterior** (o 8.º faz ×1,56). Ao fim, **1 s de cansaço**: estrelinhas na cabeça e −15 % de velocidade. Recarga 3 s. Diferença dos outros piões: Giro Rápido acelera, Giro Bola lê peso, Tajo Umbrío e Patada Giro são piões curtos; este é longo, em crescendo, com preço.
      Visual: `FX.rampage`: contorno vermelho-violeta no sprite que treme, riscos de garra em volta que ficam mais grossos e mais vermelhos a cada golpe, e no fim `FX.dizzy` (3 estrelas girando na cabeça).
      Evolução (nv5): **«furia sin fin»**: ×1,5 dano, +15 % de raio, **sem cansaço**, e a fúria termina com um **rugido** (onda 360°, raio 90, 150 % do dano de um golpe) que empurra e deixa todos com Ferida.
      `evoMods`: `{ t: '×1,5 daño, más radio, ya no te cansas y la furia acaba con un rugido que aparta y hiere a todos los de alrededor', m: { dmg: 1.5, radius: 1.15, tire: 0, roar: 1.5 } }`
      Melhoria associada: **«Frenesí»** (`syn_frenzy`, nova). Condição `syn_frenzy` (hoje `hp`). Se o dono não quiser a melhoria, fica `hp`.
      Números: dmg 12 → **7**, count 4 → **8**, `gap: 0.25`, cd 1,1 → **3,0**, radius 64 → **62**, `crescendo: 0.08`, `tire: 1.0`, escada nova **`rampage`** (+40 % dano / +25 % raio / +2 golpes / −20 % recarga e +40 % dano). Harness: nv1 **34,2 (1,05)**, nv5 **131 (0,95)**, evo **226 (0,89)**. Fora: o crescendo (média ×1,28) e o rugido. Real: nv1 ~1,3, evo ~1,2.
      `desc`: «Pierdes los estribos: durante 2 s golpeas todo a tu alrededor, cada golpe más fuerte que el anterior. Al acabar quedas mareado un momento y vas más lento.»
      Custo: o campo `spin` hoje usa intervalo fixo de 0,13 s (`combat.js:1526`). `gap` e `crescendo` são genéricos (2 linhas no tick do `spin`, lendo `m.gap || 0.13` e `1 + m.crescendo × golpe`). Cansaço e rugido em `combat-dragon.js` (`X.outrageEnd(f)` quando `f.n` chega a 0). O cansaço é um campo novo no jogador (`pl.tireT`), lido em `player.js:196` como o `slowT`. `FX.rampage`/`FX.dizzy`/`FX.dragonRoar` em `vfx-dragon.js`.
      Riscos: o cansaço é um imposto a cada 3 s; se incomodar, cortar para 0,6 s ou tirar (alternativa B). O raio segue o jogador durante a fúria (já é assim). Disco: muitos Pokémon não-Dragão aprendem Enfado e levam a mecânica nova. Fantasma: giro e estrelas só desenho; o cansaço não se aplica à cópia.
  B: **fúria sem cansaço.** Só o crescendo e o ritmo longo. Mais simples, sem preço, com a evolução trocada por `{ dmg: 1.6, radius: 1.2, roar: 1.5 }`.
  C: **só balanceamento** (dmg 7, count 4, evo `{ dmg: 1.6, count: 1, radius: 1.15 }`). Tira o ▲, continua o 5.º pião.

---

## Buffs: Danza Dragón (`dragon-dance`) e Clamor Escama (`clangorous-soul`)

Os dois funcionam e estão no padrão dos buffs dos outros tipos. **Não merecem mexida de mecânica nem de número.** Só visual barato quando `vfx-dragon.js` existir:
- Danza Dragón: trocar a seta (`arrow`) por uma espiral de chama dracônica e escamas (`scale`) subindo em volta do sprite (a dança). E tirar a chave duplicada de `vfx.js:965`.
- Clamor Escama: um anel de escamas que tilintam e se fecham no peito (forma `scale`), com o custo de vida já mostrado como hoje.
Custo: duas linhas no `G.VFX.MOVE` e um `FX` curto.

---

## Ataque novo 1: Cometa Draco (`draco-meteor`, «Draco Meteor»): Dragão, modo Novo

Hoje: não existe. Dragão não tem golpe de área à distância. O nome já tem chave em `lang-pt.js:103`.
Problema / oportunidade: o golpe mais conhecido do tipo. Há 5 `meteor` no jogo (Erupción, Avalancha, Granizo, Fuerza Lunar, Puño Meteoro); este precisa de cara própria.

Identidade: **um** cometa gigante no grupo mais denso, que se parte em fragmentos que **caçam os feridos**.

Fantasia: o dragão chama um meteoro do céu, que racha no chão e espalha estilhaços.

Alternativas
  A (recomendada): **cometa que se parte.** Uma sombra grande cresce por 1 s sobre o **grupo mais denso** ao alcance (não o mais perto); cai um cometa (raio 68). No impacto, **4 fragmentos** saem voando até os 4 inimigos **mais feridos** a até 160 px (mira `prey`), cada um com 40 % do dano. Diferença dos outros meteoros: um só e enorme, onde a horda está, e uma segunda fase que procura quem já está machucado.
      Visual: `FX.dracoComet`: cometa grande (~40 px) violeta-azulado com núcleo branco e cauda longa de chama dracônica, entrando inclinado; sombra elíptica que escurece; clarão, anel de cratera e poeira violeta no impacto; fragmentos com a forma `comet` pequena (a mesma do Hiperrayo, aqui faz sentido) com rastro curto.
      Evolução (nv5): **«estallido de estrellas»**: ×1,5 dano, +2 fragmentos, e cada fragmento **explode** no alvo (raio 32, dano do fragmento).
      `evoMods`: `{ t: '×1,5 daño, +2 fragmentos y cada fragmento estalla al llegar', m: { dmg: 1.5, shards: 2, shardBlast: 32 } }`
      Melhoria associada: «Lluvia extra» (`syn_meteor`, já existe: +1 meteoro por lançamento, aqui um segundo cometa no 2.º grupo mais denso, e queda 20 % mais rápida). Condição `syn_meteor`.
      Números: especial, cd 3,4, dmg 50, count 1, radius 68, fall 1,0, `shards: 4`, `dense: 1`, escada nova **`draco`** (+1 fragmento / +45 % dano / +25 % raio / −20 % recarga, +30 % dano e +1 fragmento; a do `meteor` somaria cometas gigantes cedo). Harness (confiança **baixa**): nv1 29,5 (0,91), nv5 87 (0,63), evo 131 (0,51). Estimativa manual somando os fragmentos (cada um num alvo): nv1 **~41 (1,27)**, nv5 **~106 (0,77)**, evo **~164 (0,64)** sem as explosões da evolução nem a regra do Dragão (os fragmentos só pegam feridos, então ganham ×1,3–×1,6).
      `desc`: «Un cometa enorme cae sobre el grupo de enemigos más grande. Al chocar se rompe en fragmentos que vuelan hacia los enemigos más heridos.»
      Custo: ramo `if (m.dense && X.dracoMeteor) { X.dracoMeteor(pl, m); return; }` em `meteors()` (`combat.js:864`, como a Erupción). O campo `meteor` existente faz a queda e o dano; o impacto chama `X.cometShards` (projéteis teleguiados com `target` fixo). "Grupo mais denso": contar vizinhos em `radius` para cada inimigo ao alcance (O(n²) com n ≤ ~60, uma vez a cada 3,4 s). `FX.dracoComet` em `vfx-dragon.js`.
      Riscos: o harness não serve para este golpe. No jogo, "-2 de Ataque Especial depois" não foi traduzido (num survivor automático seria só um corte de dano). Fantasma: o aliado vê o cometa onde ele calcula o grupo mais denso, que pode diferir um pouco; só desenho.
  B: **cometa com cansaço** (fiel ao jogo): o mesmo cometa sem fragmentos, mais forte (dmg 75), mas cada lançamento tira 10 % do dano especial do jogador por 3 s (acumula 2). Preço que o jogador sente pouco, porque o golpe é automático.
  C: **chuva de cometas** (`kind: 'meteor'` comum, 3 cometas aleatórios). Igual à Avalancha com outra cor.

---

## Ataque novo 2: Pulso Dragón (`dragon-pulse`, «Dragon Pulse»): Dragão, modo Novo

Hoje: não existe (era o nome morto da evolução do Dragoaliento). Dragão não tem golpe de alvo único à distância.
Problema / oportunidade: o **caçador** do tipo, o golpe que dá sentido à mira por vida.

Identidade: o único projétil que **escolhe o inimigo mais ferido** e **salta** quando remata.

Fantasia: uma onda de energia em forma de dragão que sai da boca e persegue a presa.

Alternativas
  A (recomendada): **pulso que caça.** Um projétil teleguiado vai até o inimigo **mais ferido** a até 300 px (`prey`). Se o golpe o derrota ou o deixa abaixo de 15 % de vida, o pulso **salta** para o próximo mais ferido a até 140 px (1 salto no nv1). Diferença de Desquite (quem te bateu), Rapidez (os mais longe) e Carga Tóxica (os envenenados): critério de vida, e o salto é recompensa por rematar.
      Visual: `PROJ_DRAW['dragon-pulse']`: cabeça de dragão de energia (2 chifres, olho branco, boca aberta) com corpo de 3 segmentos que serpenteia atrás. No salto, a cabeça dá uma volta curta e rosna (anel violeta).
      Evolução (nv5): **«dragón de energía»**: ×1,5 dano, pulso 30 % maior, **+2 saltos** e atravessa 1 inimigo no caminho.
      `evoMods`: `{ t: '×1,5 daño, más grande, +2 saltos y atraviesa a un enemigo por el camino', m: { dmg: 1.5, size: 1.3, hop: 2, pierce: 1 } }`
      Melhoria associada: nenhuma nova. Condição `atk` (Potencia).
      Números: especial, `homing`, dmg 26, cd 0,85, count 1, speed 280, life 1,8, size 9, homing 5, `prey: 1`, `hop: 1`, escada nova **`dpulse`** (+1 salto / +45 % dano / −20 % recarga / +1 pulso e +20 % dano; a do `homing` dava +2 pulsos e ia a 1,8×). Harness: nv1 **30,6 (0,94)**, nv5 **133 (0,97)**, evo **282 (1,11)**. Fora: os saltos e a regra do Dragão (este golpe **sempre** pega o mais ferido, então a regra rende o máximo: ×1,4–×1,7).
      `desc`: «Una onda de energía con forma de dragón que persigue al enemigo más herido. Si lo remata, salta al siguiente más herido.»
      Custo: `prey` na escolha de alvo de `fireProjectiles` (`combat.js` ~316, ao lado de `venomTargets`/`swiftTargets`: `X.preyPick`). O salto no acerto de projétil (`combat.js` ~2355): se `src.hop` e o alvo ficou abaixo de 15 % (ou morreu), redireciona o mesmo projétil (`p.target = próximo`, `p.hop--`, limpa `p.hits` só do novo alvo), no molde do `rebound` dos `bounce`. `PROJ_DRAW` em `vfx-dragon.js`.
      Riscos: com «Andanada» são 2 pulsos que podem escolher o mesmo alvo; o segundo deve excluir o primeiro. No cliente, o "abaixo de 15 %" lê a vida da cópia (um pouco atrasada); aceitável. Fantasma: o pulso desenha e salta pelo que a cópia vê.
  B: **pulso em onda** (`kind: 'shove'` à frente): uma onda curta em cone que empurra. Vira mais um empurrão (há 4), sem caça.
  C: **raio fino de longo alcance** (`beam`, 380 px). Sobrepõe a Furia Dragón.

---

## Ataque novo 3: Cola Dragón (`dragon-tail`, «Dragon Tail»): Dragão, modo Novo

Hoje: não existe. Nenhum golpe do jogo cobre **as costas** (o Hidrocorte evoluído corta também para trás, mas o golpe é à frente).
Problema / oportunidade: controle de corpo a corpo e o segundo abridor (Ferida), para a build de fúria.

Identidade: a única varrida **para trás**: afasta quem chega pelas costas e o deixa ferido.

Fantasia: o dragão gira o corpo e chicoteia com a cauda o que estava atrás dele (no jogo, Cola Dragón expulsa o adversário da luta).

Alternativas
  A (recomendada): **coletazo atrás.** Arco de ~170° **atrás** do Pokémon (oposto à mira), empurrão muito forte (knock 240) e **Ferida** em quem acerta. Diferença do Remolino (360°, empurra) e da Explosión: só cobre as costas, que é o lado que o jogador não olha.
      Visual: `FX.dragonTail`: uma cauda escamada (segmentos violeta com ponta em leque) desenhando o arco atrás, com rastro de poeira; os empurrados saem com 2 riscos de velocidade.
      Evolução (nv5): **«coletazo de ida y vuelta»**: ×1,4 dano, arco 20 % maior, e 0,15 s depois a cauda **volta pela frente** (segundo golpe à frente, 70 % do dano). Vira uma volta inteira em dois tempos.
      `evoMods`: `{ t: '×1,4 daño, arco más ancho y la cola vuelve por delante con un segundo golpe', m: { dmg: 1.4, arc: 1.2, tailBack: 0.7 } }`
      Melhoria associada: nenhuma nova. Condição **`def`** (Coraza): é o golpe de quem fica no meio.
      Números: físico, `melee`, raw dmg 22 (26 com o bônus de corpo a corpo), cd 0,95, radius 52 (65), arc 2,6 (3,0, teto do bônus), knock 240, `rear: 1`, `wound: 1`, `ladder: 'garra'`. Harness: nv1 **36,3 (1,11)**, nv5 **123 (0,89)**, evo **188 (0,74)**. Fora: o golpe de volta da evolução (~+35 %), o knock e o valor da Ferida.
      `desc`: «Un coletazo hacia atrás que barre a los que se te acercan por la espalda, los aparta lejos y los deja heridos.»
      Custo: `rear` em `meleeStrike` (`combat.js:558`, `aim + (m.rear ? Math.PI : 0)`: 1 linha genérica). `wound` no laço de acerto do `meleeStrike` (`X.wound(e)`, como `torchHit`). Volta da evolução por `pending` (como o `rapid`, com `step` e sem `rear`). `FX.dragonTail` em `vfx-dragon.js`.
      Riscos: o empurrão forte tira os inimigos do alcance de Garra e Enfado (ver builds); por isso só atrás. `player.cast` toca `Attack` virado para a mira; o golpe sai para trás (aceitável, ou virar o sprite 0,15 s). Fantasma: arco só desenho.
  B: **cauda que arremessa** (o inimigo voa e dana quem atinge). É o «bowl» do Choque Anímico (Fada, `combat-fairy.js:204`).
  C: **cauda 360° com atordoar** (`kind: 'stun'`). Há 4 `stun`; perde o "atrás".

---

## Ataque novo 4: Ráfaga Escamas (`scale-shot`, «Scale Shot»): Dragão, modo Novo

Hoje: não existe. Dragão não tem projétil de vários golpes nem nada que dê mobilidade.
Problema / oportunidade: um golpe físico à distância, rápido, que deixa o dragão mais ágil.

Identidade: a rajada que **te deixa mais leve**: cada rajada solta escamas e te acelera, ao preço de defesa.

Fantasia: o dragão dispara as próprias escamas, fica mais rápido e mais exposto (no jogo: +Velocidade, −Defesa).

Alternativas
  A (recomendada): **rajada e muda.** Dispara 2 a 5 escamas seguidas no alvo (`hitsMin`/`hitsMax`, como Recurrente e Semilladora). Ao fim de cada rajada, ganha 1 de **Muda** (máx. 3, 2,5 s): +6 % de velocidade e −5 % de defesa por acúmulo. Diferença da Semilladora (Planta, mesmo jeito de disparar): a Muda, que transforma o golpe em mobilidade.
      Visual: forma nova `scale` (losango escamado violeta com reflexo branco, gira). Na Muda, 2–3 escamas caem do sprite e somem (`FX.shed`).
      Evolução (nv5): **«muda completa»**: ×1,4 dano, +1 linha de disparo, e com 3 de Muda as escamas atravessam 1 inimigo.
      `evoMods`: `{ t: '×1,4 daño, +1 línea de disparo y, con la muda completa, las escamas atraviesan a un enemigo', m: { dmg: 1.4, count: 1, spread: 1.3, shedPierce: 1 } }`
      Melhoria associada: «Ráfaga extra» (`syn_multi`, já existe: +1 golpe mínimo e máximo). Condição `syn_multi`.
      Números: físico, `projectile`, dmg 7, cd 0,8, hitsMin 2, hitsMax 5, speed 380, life 0,9, size 6, spread 0,15, `shed: 1`, escada `bullet` (a da Semilladora). Harness: nv1 **30,6 (0,94)**, nv5 **138 (1,00)**, evo **289 (1,14)**. Fora: a velocidade (valor defensivo) e a perfuração da evolução.
      `desc`: «Disparas de 2 a 5 escamas seguidas. Cada ráfaga te hace soltar escamas: vas más rápido pero te defiendes un poco peor durante unos segundos.»
      Custo: o disparo é o caminho `hitsMax` que já existe (`pending` `pin`). A Muda em `combat-dragon.js` (`pl.shedN/shedT`, contada no último `pin` da rajada), lida em `player.js:196` (velocidade, como o Nitro) e no dano recebido (`hurt`). `shedPierce` no `spawnPin`. Forma `scale` e `FX.shed` em `vfx-dragon.js`.
      Riscos: a única defesa negativa do tipo; com Clamor Escama (+defesa) se anula. Sobrepõe um pouco a Semilladora no disparo. Fantasma: a Muda é do dono, a cópia só desenha.
  B: **só velocidade** (sem −defesa). Mais simples; perde o preço do jogo.
  C: **Dracoflechas** (Dragon Darts) no lugar: duas flechas (Dreepy) que vão a dois alvos diferentes e voltam (`boomerang`). Bonito para Dragapult, mas repete a mira por alvo do Pulso Dragón e o vai e volta do Psicocorte.

---

## Ataque novo 5: Corte Vacío (`spacial-rend`, «Spacial Rend»): Dragão, modo Novo

Hoje: não existe. Dragão não tem controle de multidão (só empurra, com a cauda).
Problema / oportunidade: juntar a horda para o Cometa e para o raio; o golpe "lendário" do tipo (assinatura de Palkia).

Identidade: o único golpe que **puxa para uma linha**, não para um ponto.

Fantasia: o espaço se rasga numa fenda; tudo em volta é sugado para a fenda, que fecha com um corte.

Alternativas
  A (recomendada): **fenda que fecha.** Abre uma fenda de 150 px sobre o alvo, **perpendicular à mira**. Por 1 s puxa os inimigos próximos (até 70 px) para a linha e dana um pouco; ao fechar, um **corte** dana tudo na linha (×4 o dano do tique) com +20 % de crítico. Diferença dos 4 remolinos (Vendaval, Torbellino, Bucle Arena, Viento Aciago): a horda vira uma **fila**, o formato ideal para Furia Dragón e Pulso Dragón com perfuração.
      Visual: `FX.spaceRift`: rasgo preto com bordas lilás-perolado (rosa e branco, as cores de Palkia, mas com `vis.pal`), estrelinhas dentro, as bordas tremem enquanto puxa; ao fechar, uma linha branca brilhante e um flash.
      Evolução (nv5): **«desgarro en cruz»**: ×1,6 dano, +15 % de alcance, e abrem **duas fendas em X**; o corte no cruzamento pega duas vezes.
      `evoMods`: `{ t: '×1,6 daño, más alcance y se abren dos grietas en cruz; en el cruce el corte golpea dos veces', m: { dmg: 1.6, radius: 1.15, cross: 1 } }`
      Melhoria associada: «Remolino extra» (`syn_vortex`, já existe: +1 fenda no 2.º inimigo e atração 20 % mais forte). Condição `syn_vortex`.
      Números: especial, `vortex`, dmg 8 (tique a cada 0,4 s), radius 70, dur 1,0, pull 180, `rift: 150`, `closeDmg: 4`, crit 0,2, cd 3,0, escada `vortex`. Harness (confiança **baixa**): nv1 11,0 (0,34), nv5 42 (0,31), evo 78 (0,31), porque não conta o corte. Estimativa manual (2,5 tiques + corte, alvos = círculo do raio): nv1 **~36 (1,10)**, nv5 **~91 (0,67)**, evo **~220 (0,86)**. Fora: o crítico e o valor de juntar a horda para os outros golpes.
      `desc`: «Rasgas el espacio: se abre una grieta que atrae a los enemigos hacia su línea y, al cerrarse, los corta a todos.»
      Custo: ramo `if (m.rift && X.spaceRift)` em `vortex()` (`combat.js:1305`): o campo `vortex` ganha `ax, ay, bx, by` e o tique de atração (`combat.js:1556`) puxa para o ponto mais próximo do segmento (`segDist2` já está no `ctx`) quando o campo tem `rift`. O corte no fim vai pelo mesmo gancho de fim de campo que o Viento Aciago (`endBlast`) e o Vendaval (`toss`) usam (`combat.js:1761–1764`). `FX.spaceRift` em `vfx-dragon.js`.
      Riscos: assinatura de um lendário no pool de todo Dragão (decisão do dono). **Cooperativo:** o vórtice de um convidado não puxa (achado 4); para o convidado o golpe fica só com o dano. Fantasma: fenda só desenho (o `vortex` já respeita `ghost`).
  B: **Distorsión** (Roar of Time, Dialga): um círculo grande onde o tempo para 1,2 s (inimigos e tiros inimigos congelados; chefes só lentos) e, ao voltar, todos levam o dano de uma vez. Muito forte e caro: congelar tiros é a mecânica nova do Remolino de Voador, e o atordoamento em área já tem 4 golpes.
  C: **Ciclón** (Twister, `vortex` comum). Mais um remolino.

---

## Candidatos descartados (para o dono ver por que ficaram de fora)

| golpe | por quê |
|---|---|
| Dracoflechas (Dragon Darts) | Ficou como alternativa C da Ráfaga Escamas. A mira dupla repete o Pulso Dragón; o vai e volta repete Psicocorte e Huesomerang |
| Carga Dragón (Dragon Rush) | Seria o 10.º `dash`. O bote virou a evolução da Garra Dragón |
| Golpe Bis (Dual Chop) | Dois golpes seguidos: Ataque Ala e Veneno X já fazem |
| Ciclón (Twister) | 5.º remolino sem diferença |
| Distorsión (Roar of Time) | Alternativa B do Corte Vacío; caro e perto do Remolino |
| Vasto Impacto (Breaking Swipe) | Baixa o ataque do inimigo: é o Debilitado da Fada |
| Dracoenergía (Dragon Energy) | Dano pela vida do jogador: é a Erupción do Fogo |
| Núcleo Castigo (Core Enforcer) | Raio em Z bonito, mas o efeito (anular habilidade) não existe no jogo; vira mais um raio |

---

## Pacote visual (para o `ataque-vfx`)

`js/entities/vfx-dragon.js` (novo, depois de `vfx-normal.js`; sempre `vis.pal`, por causa das skins Éter):
- Formas: `scale` (escama), `dbreath` (baforada).
- `BEAM_DRAW.dragonflame` (Furia Dragón), `PROJ_DRAW['dragon-pulse']` (cabeça de dragão).
- `FX`: `dragonFork` (ramos curvos), `dragonClaw` (três riscos), `rampage`, `dizzy`, `dragonRoar`, `dracoComet` (cometa + sombra + cratera), `dragonTail`, `shed`, `spaceRift`, `frenzy`, `dragonEmber` (brasa flutuante da cortina).
- `VFX.drawStatusWound` (três riscos violeta sobre o inimigo; também no cliente pelo bit).
- `G.VFX.MOVE` em `vfx.js`: entradas novas e corrigidas para os 11 ids; tirar a duplicata de `vfx.js:965`.
- Preview novo `tools/dragao-ataques-preview.html` (cópia de `aco-ataques-preview.html`), com `#debug` + `shot()`.

---

## Tabela-resumo do tipo

Score do harness (média geométrica entre alvo único e área) e, entre parênteses, a razão sobre a mediana global (nv1 32,6 · nv5 137,3 · evo 254,2). Faixa aceita: 0,6–1,6×. "Proposta" = números da alternativa recomendada, simulados com o modelo do harness numa cópia fora do repo. **Nenhum número inclui a regra do Dragão** (×1,0 a ×1,75 conforme a vida do alvo; com Ferida, a partir de ×1,19).

| id | modo | recomendada | hoje nv1 / nv5 / evo | proposta nv1 / nv5 / evo | não modelado |
|---|---|---|---|---|---|
| `dragon-rage` | Func. + Visual + Bal. | A: regra em dobro, evo ramos aos feridos | 35 (1,08) / 133 (0,97) / 379 (1,49) | 32 (0,99) / 122 (0,89) / 205 (0,81) | `woundK` (+~21 %), ramos |
| `dragon-breath` | Func. + Bal. + Visual | A: sopro que fere, evo cortina | 70 (**2,15**) / 257 (**1,88**) / 701 (2,76) | 38 (1,15) / 118 (0,86) / 202 (0,80) | Ferida, cortina; `cone` superestimado |
| `dragon-claw` | Func. + Bal. + Visual | A: crítico contra ferido, evo bote | 54 (**1,64**) / 297 (**2,17**) / 734 (2,89) | 39 (1,18) / 130 (0,95) / 225 (0,88) | crit +30 %, bote |
| `outrage` | Func. + Bal. + Visual | A: fúria em crescendo e cansaço, evo rugido | 83 (**2,53**) / 361 (**2,63**) / 936 (3,68) | 34 (1,05) / 131 (0,95) / 226 (0,89) | crescendo (×1,28), rugido |
| `draco-meteor` (novo) | Novo | A: cometa no grupo, fragmentos nos feridos | – | 30 (0,91) / 87 (0,63) / 131 (0,51) harness; ~41 (1,27) / ~106 (0,77) / ~164 (0,64) manual | fragmentos, explosões; conf. **baixa** |
| `dragon-pulse` (novo) | Novo | A: caça o mais ferido e salta | – | 31 (0,94) / 133 (0,97) / 282 (1,11) | saltos; pega sempre o mais ferido |
| `dragon-tail` (novo) | Novo | A: coletazo atrás com Ferida | – | 36 (1,11) / 123 (0,89) / 188 (0,74) | volta da evo, knock, Ferida |
| `scale-shot` (novo) | Novo | A: rajada e Muda | – | 31 (0,94) / 138 (1,00) / 289 (1,14) | velocidade, perfuração da evo |
| `spacial-rend` (novo) | Novo | A: fenda que puxa para uma linha | – | 11 (0,34) / 42 (0,31) / 78 (0,31) harness; ~36 (1,10) / ~91 (0,67) / ~220 (0,86) manual | corte final, crit; conf. **baixa** |
| `dragon-dance` / `clangorous-soul` | Visual | só escamas e espiral no `MOVE` | buff | buff | – |

Depois da reforma, o tipo passa de 4 para 9 golpes de dano, com papéis distintos: raio de remate (Furia), sopro que marca (Aliento), garra de crítico (Garra), pião em fúria (Enfado), área à distância (Cometa), caçador teleguiado (Pulso), varrida para trás (Cola), rajada que acelera (Escamas), controle em linha (Corte Vacío). **Nenhum `kind` novo.** Mecânicas novas: estado Ferida, mira por vida (`prey`), regra em dobro, crescendo com cansaço, varrida para trás, atração para segmento, Muda (velocidade por defesa).

**Arquivos que a implementação tocaria:** `js/data/moves/dragon.js` (dados, `evo`, `evoMods`, cabeçalho de campos), `js/data/moves.js` (escadas `dbreath`, `rampage`, `draco`, `dpulse`; `TYPE_TAG.dragon`, `TAG_LABEL.finisher`, `NEED_NAME.syn_frenzy`), `js/systems/combat-dragon.js` (**novo**, sem migração), ganchos pequenos no `combat.js` (`woundK` em `dressHit`, `critVsWound` em `isCrit`, `rear` no `meleeStrike`, `gap`/`crescendo` no `spin`, `prey`/`hop` nos projéteis, ramos em `meteors()` e `vortex()`, segmento no tique do `vortex`), `js/data/type-status.js` e `js/entities/enemy.js` (Ferida), `js/entities/player.js` (cansaço, Muda, Frenesí na velocidade e no dano recebido), `js/systems/levelup.js` (Frenesí), `js/entities/vfx-dragon.js` (**novo**), `vfx.js` (`MOVE`), `dev.html`, `tools/dragao-ataques-preview.html` (**novo**), `js/data/achievements.js` (meta de «Maestro de movimientos» 47 → 52), e no fechamento `lang-pt.js`, `lang-en.js`, `lang-updates.js`, `wiki.js:247` (frase do Dragão) e `changelog.js`.

---

## Perguntas ao dono

1. **Aprovar cada ficha** (11: 4 existentes, os buffs e 5 novas), ou trocar de alternativa. As recomendadas são todas A.
2. **Estado novo «Herida» (Ferida)**: sim? Sem ele, Dragoaliento fica na alternativa C (lentidão) e Cola Dragón e o rugido do Enfado perdem a marca.
3. **Melhoria nova «Frenesí»** (`syn_frenzy`, condição do Enfado), a alternativa «Golpe de gracia» (só coeficiente), ou nenhuma (Enfado volta a `hp`)?
4. **Chip «Remate»** em todos os golpes de Dragão (mostra a regra pela primeira vez): ok?
5. **Enfado com cansaço** (−15 % de velocidade 1 s a cada fúria): aceitar, encurtar, ou alternativa B sem cansaço?
6. **Corte Vacío** (assinatura de Palkia) no pool de todo Pokémon Dragão: ok? Ou prefere Distorsión (Dialga), ou nenhum lendário?
7. **Ráfaga Escamas** com −defesa (fiel ao jogo) ou só velocidade? Ou trocar por Dracoflechas?
8. **Garra Dragón evoluída** move o jogador sozinho no bote (110 px, recarga interna 1,2 s): ok?
9. **Discos**: Garra Dragón e Enfado mudam para quem já comprou (e para os não-Dragão que aprendem por disco). Ok, ou o dono quer compensação?
10. **Nomes da tabela `evo`** igualados ao nome do próprio golpe (Cometa Draco e Pulso Dragón viram golpes) e **condições novas**: Dragoaliento → `shots`, Garra → `spd`, Enfado → `syn_frenzy`, Cometa → `syn_meteor`, Pulso → `atk`, Cola → `def`, Escamas → `syn_multi`, Corte Vacío → `syn_vortex`. «Maestro de movimientos» sobe +5.
