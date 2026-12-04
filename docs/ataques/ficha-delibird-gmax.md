# Delibird Gigantamax (dex 225) — fichas do chefe da Run de Natal

Pipeline `pokesurvivor-ataques`, modo **Novo** (kit de chefe `delibird-gmax`, fora do catálogo de golpes). **Nada implementado**: o dono aprova cada ponto (aprovar, trocar de alternativa ou corrigir) antes de qualquer código. Molde: `docs/ataques/ficha-suicune-evento.md`. Plano: `docs/plans/2026-12-04-evento-natal.md`, Fatia 7.

Os nomes, falas e a `desc` no jogo ficam em **espanhol** (chave i18n), com a frase inteira em PT-BR em `lang-pt.js`. O resto deste documento está em PT-BR.

**Só solo.** A Run de Natal já bloqueia salas (`G.XmasRun.start()` recusa com `G.Social.room`). Sem `ghost`, sem broadcast `hz`/`fxr` novo; o estado novo (listas locais no chefe) vive só na autoridade, como `e.snow/e.holes/e.pure` do Suicune.

**O harness `ataques_balance.js` não se aplica**: ele mede golpes do catálogo do jogador (rodado para `ice`, mediana do tipo nv1 28,1; serve só de referência do que o jogador traz). O "número" de cada golpe do chefe é `pct` (fração da vida máxima do jogador, travada em **12–32%** por `pct()` em `region-boss.js:638`, que já multiplica por `D.dmg`) ou `frac` de projétil (sem a trava). Atenção: qualquer `pct` abaixo de 0,12 vira 0,12. Todos os valores são ponto de partida sobre `DIFF[1]` (Normal: hp 1, ttk 40, dmg 1, size 1, spd 1, cd 1, tp 0, clone 8) e `LUG_FURY` (área ×1/1,25/1,5; aviso ×1/1,35/1,8; projétil ×1/1,35/1,75; `plus` +0/+2%/+4%).

---

## Fase 0: o que existe e o que falta

**O Delibird Gigantamax é design de fã.** No molde de Espada/Escudo: Dynamax (~3× de tamanho, nuvens vermelho-rosadas de energia sobre a cabeça, barra de vida "estendida", dura 3 turnos) + forma redesenhada exclusiva + golpe G-Max exclusivo com efeito secundário (ex.: G-Max Wildfire deixa fogo por turnos; G-Max Snooze dá sono no turno seguinte). Em espanhol os golpes G-Max oficiais usam o prefixo "Giga-" (Gigatronada, Gigacañonazo, Gigabostezo), por isso a chave aqui é **Gigarregalo**.

**Dá para reaproveitar (em `js/systems/region-boss.js`):**
- `EVENT_SPECS` (l. 127), `eventKit()` (l. 128), `spec()`, `startEvent(kind)` (l. 3304, dev), o contrato do `*-fx.js` (`prepare · start · tick · camTarget · bars · drawFloor · drawables · drawLight · final · stop · marks · setLocal`) e o padrão "lista própria no chefe + tick + desenho" do Suicune (`tickSuicuneEvt` l. 1300, `drawSuiField` via `drawFloor` l. 2911).
- Helpers: `later`/`tickQueue` (l. 1435), `lugHold`/`holdCast`, `lugZone` (l. 1631, zona com clamp na arena), `lugBeam`, `ringWaves` (l. 1972, anéis com vão que gira), `bagPick` (l. 1954), `clampArena` (l. 1966), `lead`, `aimOf`, `ringNet`, `healCeil`, `pct/fa/fw/fs`, `tickDash` (l. 1883, investida real do Lugia), `spawnClones` (l. 2623).
- Portões de fase: `clampHit` + `holdFloor` já aceitam `e.gates` (l. 719–733). O dono pediu **70/35**; `hasFury()` sem `e.gates` usaria 2/3–1/3 (`LAB_GATES`). A barra do HUD (`js/ui/hud.js:641`) já desenha as marcas em 0,70/0,35. Basta `e.gates = [0.70, 0.35]` no `spawnBoss`.
- Troca de forma no meio da luta: o Rayquaza → Mega (`megaSwap` l. 663 / `startMegaCine` l. 676) é o molde técnico (novo `Animator`, `e.r`/`e.bodyH` recalculados, `finaleLock`).
- Mundo natalino: atlas `assets/cenario/natal.png` com pinheiro gigante, casas, postes, bengalas, trenó, presentes e pilhas (`G.Xmas`, `js/world/xmas.js`, tabela `A`). Pickup `gift` com valor 1 = dourado (`js/entities/pickup.js:28`, `G.Season.rollGift` em `js/data/season.js:131`).
- Música: `G.MUSIC['natal-jefe']` (`js/data/music.js:546`, 138 bpm, Mi menor, cascabeles).
- Run: `G.Tiers.begin` (`js/data/tiers.js:161,181`) marca `run.xmas = true` e `run.finaleAt = 600`. `G.XmasRun.busy()` já pausa as luzes do objetivo quando `G.RegionBoss.active`. `G.Game.winRun()` (`js/game.js:454`) já paga +50 via `G.XmasRun.reward`.

**Não existe ainda:**
- Gancho para a Run de Natal: `eventKit()` só olha `G.WeekEvent`. Hoje a Run de Natal cai no chefe normal da região (Mewtwo/Lugia/…).
- Forma `gmax` no carregador de sprites: `G.Sprites.metaForm`/`sheet` (`js/core/sprites.js:32,197`) só conhecem `mega`, skins e Kyurem `white/black`.
- Arena natalina de chefe (`ARENA_THEMES` em `js/world/tiles.js:216+` não tem nenhuma).
- "Presente que cura o jogador": nenhum hazard de chefe cura. Será lista local (`e.gifts[]`), **não** pickup `gift` (ver Riscos: farm de Bastões).
- Bola de neve que rola e cresce: não há hazard móvel; será lista local (`e.balls[]`), como `e.waves` do Suicune.

**Identidade:** a Cresselia trabalha com o lago e o ritmo; o Suicune muda o **estado do chão**. O Delibird é o chefe da **troca de escala e do risco/recompensa**: na fase 1 é um passarinho pequeno, rápido e chato de acertar que distribui presentes (uns explodem, outros te curam); ao virar Gigantamax ele fica **lento, enorme e fácil de acertar**, mas passa a controlar a arena inteira (avalanche, pisão, chuva de presentes). O jogador troca "caçar um alvo pequeno" por "sobreviver a um mapa hostil e ir buscar a cura no meio do perigo".

---

## 1. Conceito visual do Delibird Gigantamax

### Silhueta e paleta (comum às alternativas)
- **Forma:** o Delibird abraçado ao próprio saco, que no Gmax vira um **saco de presentes gigante** (do tamanho do corpo dele, vermelho com boca branca de pelúcia), transbordando caixas com fitas (vermelho/verde/dourado). A cauda-saco do Delibird original é a "origem" do saco: no Gmax ela cresce e passa a ser o volume principal da silhueta (leitura: "um saco de presentes com um pássaro em cima").
- **Adereços:** gorro de Papai Noel com pompom (o topete branco do Delibird vira a borda do gorro), cachecol listrado de bengala (vermelho/branco) esvoaçando, sininho dourado no pescoço, plumas brancas da barriga mais volumosas (barba).
- **Paleta:** vermelho Delibird `#d8343c / #9a1c2a`, branco neve `#f4f8ff / #c9d6ea` (sombra azulada), dourado `#ffd23f / #d9800f` (fitas, sino), verde pinheiro `#2fb86a / #1b7a44` (fitas). Olhos com brilho rosado de Dynamax `#ff6fa8`.
- **Aura Gigantamax (no código, não no sprite):** três **nuvens vermelho-rosadas** (`#ff2a5c`, `#ff6fa8`, núcleo `#7a0f3a`) pairando acima da cabeça, como as nuvens Dynamax dos jogos, soltando **flocos de neve rosados** que caem; um **halo de energia** vermelho na base (elipse no chão, pulsando devagar); faíscas vermelhas subindo do saco. Tudo pré-renderizado (3 sprites de nuvem + 1 halo), ≤ 16 partículas e só com `Settings.fx ≥ 1`. Com `fx = 0`: só as nuvens paradas.

### Tamanho e escala
- Fase 1: Delibird normal **escala 1** (32×40 de arte, ~47 px de mundo de altura, raio ~14 px, do tamanho do jogador). Hoje `bossScale(225)` daria escala 2 (`js/entities/enemy.js:118`), por isso o `spawnBoss` desse kit força a escala 1.
- Gmax: **escala 3** (~141 px de altura com a arte 1×, raio ~42 px). Comparação: Mewtwo/Lugia ficam em ~110 px. O mundo visível tem no mínimo 1130 × 618 px (`js/core/camera.js:9,18`), então o Gmax ocupa ~23% da altura da tela, inclusive no celular. Escala 3 é múltiplo de 0,5, regra do `bossScale` para não deformar o pixel.

### Alternativas de sprite
1. **A (recomendada): folha `gmax` derivada do 225 por gerador Python + adereços em arte 1×.**
   - Um `tools/delibird_gmax_sprite.py` (molde `tools/natal_pao_de_mel_sprite.py`: reconhece cada quadro como pose-base + deslocamento e "carrega" pontos marcados) lê as 7 folhas de `assets/pokemon/225/`, aumenta o quadro (ex.: Idle 32×40 → 48×52) para caber o saco gigante atrás/ao lado, desenha gorro, cachecol, sino e o saco por pose-base e direção, e recolore (vermelho mais profundo, olhos rosados).
   - Saída `assets/pokemon/225/gmax/` (+ `gmax/s/` se houver shiny) e meta gerada `js/data/gmax-forms.js` → `G.GMAX_FORM = { 225: {...} }`, no padrão de `js/data/kyurem-forms.js`.
   - Desenhada em escala 3: cada pixel de arte vira 6 px de mundo. Fica "graúda", mas **coerente** (todo o quadro na mesma densidade), e lê como gigante.
   - Mínimo viável: Idle, Walk, Charge, Shoot, Hurt, Faint. `animName` cai para Idle quando falta uma animação (`js/core/sprites.js:117`), então Attack pode ficar para depois.
   - Custo: 1 gerador (~400–600 linhas Python, subagente de pixel art Opus 5.5 médio, conferido por screenshot) + 6–8 linhas em `sprites.js` (ramo `gmax` em `metaForm` e no `sub` de `sheet`).
2. **B: sprite novo de raiz em resolução maior (ex.: 72×80 por quadro) desenhado em escala 1,5.** Densidade de pixel igual à dos chefes (3 px de mundo por pixel de arte) e redesenho livre. Mas são 8 direções × ~45 quadros à mão: irrealista para um subagente sem degradar. Só se o dono aceitar **3 direções espelhadas** (frente, ¾, perfil) e ~4 animações (Idle 4, Charge 4, Shoot 6, Hurt 2), com ~70 quadros. Custo alto e risco de inconsistência entre quadros.
3. **C: sem folha nova, o 225 em escala 3 + saco/gorro desenhados em código por cima.** Zero arte nova, mas os adereços precisam seguir 8 direções e o balanço de cada quadro, o que é frágil e costuma "descolar". Serve como **plano B temporário** enquanto a folha A não fica pronta.

**Recomendação:** A, com C como fallback de 1 dia se a arte atrasar.

**Shiny:** `rollFinaleShiny(225)` (l. 390) dá 1/512. Ou o gerador também produz `gmax/s/` a partir do 225 shiny (é recolor, barato), ou o kit desliga o shiny do chefe. Ver pergunta 9.

---

## 2. Estrutura de fases

### Números-base (Normal, `DIFF[1]`)
- **Vida total:** `bossHp()` (l. 382) = `max(35 × finaleAt × D.hp, singleDps × D.ttk)`. Com `finaleAt = 600` (Run de Natal): piso **21 000** (o Suicune do evento tem o mesmo piso, porque também é aos 10:00; o chefe normal da região aos 15:00 tem 31 500). Proposta: **×1,1** para o Delibird (`DEL.hpMul = 1.1`, piso ~23 100), porque a transformação come ~3 s de janela e a fase 1 é um alvo pequeno.
- **Portões:** `e.gates = [0.70, 0.35]`. Fase 1 = 30% da barra, Gmax = 35%, fúria = 35%.
- **Tabela de fúria:** `LUG_FURY` (como Suicune e Cresselia): entra em `hasFury()`/`furyTab()` (l. 173–174).
- **Recarga entre golpes:** `DEL_CD = [2.3, 2.1, 1.5]` × `D.cd / FU.speed`. A fase 2 é menos rápida que a do Suicune (1,8) porque os golpes do Gmax são maiores.
- **Toque:** o `touch()` padrão (8% da vida a cada 0,6 s, tipo `ice`). No Gmax o raio de toque cresce sozinho com `e.r`.
- **Ajudantes (fase 3):** `D.clone = 8` → `spawnClones` invoca `spec().clone`. Proposta: **Snorunt (361)** como "duendes" do Delibird (sprite existe em `assets/pokemon/361`).

| Fase (vida) | Forma | Escala / raio | Movimento | Teleporte | Recarga | Ritmo |
|---|---|---|---|---|---|---|
| 1 (100–70%) | Delibird normal | 1 / ~14 px | rápido: o padrão da fase 1 (orbita a 180–260 px), ×1,15 | sim: "planar" de flanco (o `startTeleport` padrão, aviso 0,6 s) | 2,3 s | escaramuça: alvo pequeno que foge e joga presentes |
| transição (70%) | Dynamax | 1 → 3 | parado | não | — | ~3,4 s invulnerável (`finaleLock`), hazards limpos |
| 2 (70–35%) | Gigantamax | 3 / ~42 px | **lento**: ×0,5 (mín. 50 px/s), anda em direção ao jogador | **não** (`e.finaleTp = 1e9`) | 2,1 s | controle de área; alvo enorme |
| 3 (35–0%) | Gigantamax em fúria | 3 / ~42 px | ×0,6 | não | 1,5 s | combos cruzados, ajudantes Snorunt |

Comparação: o Suicune do evento usa a mesma tabela de fúria e piso de vida, recargas 2,5/1,8/1,35, sempre do mesmo tamanho e com teleporte. O chefe normal de região usa `GATES` 70/35, piso 31 500 e `FURY` mais branda.

**Tempo-alvo de luta** (a medir; não há harness de chefe): ~12 s na fase 1 + 3,4 s de transformação + ~14 s em cada fase seguinte = **~45 s de DPS puro**, o que dá ~60–80 s reais com esquiva. O Suicune foi calibrado para a mesma faixa.

### Alternativas de estrutura
1. **A (recomendada): Gmax a 70% até o fim, fúria a 35%.** É o pedido do dono. A forma muda o kit (fase 1 tem golpes ágeis, o Gmax tem golpes de área), não só os números.
2. **B: "Dynamax dura 3 turnos".** O Gmax dura **3 golpes G-Max** (ou ~25 s). Ao acabar, o Delibird **encolhe** por 6 s (atordoado, recebe +50% de dano, janela de punição) e depois volta a crescer. Aos 35% fica Gmax permanente. É fiel aos jogos e cria um ritmo "aguentar → punir", mas são mais duas transições (+~60 linhas) e mais difícil de ler na primeira vez.
3. **C: Gmax só aos 35% (como o Mega Rayquaza).** Fases 1 e 2 com o Delibird pequeno e o Gmax como clímax. Mais barato (menos tempo com o sprite grande na tela), mas o Gmax vira só ~15 s de luta e o tema "Gigantamax" fica pequeno.

### A transformação (aos 70%)
1. **A (recomendada): transformação dentro do mundo, sem pausar (~3,4 s).**

   | t (s) | O que acontece |
   |---|---|
   | 0,0 | `enterPhase(2)`. `G.Hazards.clear()`, `e.q = []`, os presentes no chão somem com estalo. `e.finaleLock = 3.4` (dano ×0,2 e piso da fase, já em `clampHit`). Fala "¡Delibird se está gigamaxizando!". O Delibird sobe 20 px e fica parado (`Charge`). |
   | 0,0–1,0 | Energia vermelha converge do chão para o saco (≤ 16 partículas), e o halo vermelho acende sob ele. |
   | 1,0–2,2 | O saco incha e engole o Delibird. Coluna vermelho-rosada sobe até o topo da tela e as três nuvens Dynamax se formam lá em cima. `Camera.kick` crescente. |
   | 2,2 | Estouro: `flash('#ffe6ee')`, `kick(1.0)`, anel de neve. Troca o `Animator` para `(225, escala, shiny, 'gmax')` e a escala anima 1 → 3 em 0,6 s (`e.anim.scale`), com `e.r`/`e.bodyH` recalculados no fim. |
   | 2,8–3,4 | Rugido (`Shoot`), música troca para `natal-jefe-gmax`, faixa "¡DELIBIRD GIGAMAX!" no topo por 1,6 s. |
   | 3,4 | `Gigarregalo` abre a fase. |

   O jogador não perde o controle e pode se reposicionar. "Pulável" aqui = não bloqueia nada. Custo ~120 linhas (no `*-fx.js` + ~30 no `region-boss.js`).
2. **B: reaproveitar `G.MegaCine.startBoss`** (como o Rayquaza, l. 680). Zero arte de cena, mas tem identidade de **Mega** (símbolo, esfera rosa), dura 9,8 s e o texto final diz "megaevolucionó". Não recomendada.
3. **C: mini-cine com letterbox e câmera travada (~4 s), pulável com Espaço** (só depois da primeira vez, como `canSkip`). Mais "cinematográfica", mas interrompe a luta. Custa ~+40 linhas de estado de cine dentro de `phase === 'fight'`.

### A "barra de vida estendida"
1. **A (recomendada): só visual.** Com `e.gmax`, `paintBoss` (`hud.js:633`) desenha a barra mais alta (16 px), em vermelho-rosado Dynamax com borda de nuvens, e o nome vira "DELIBIRD GIGAMAX". Sem mudar vida nem portões: zero risco de balanço. ~12 linhas.
2. **B: escudo Dynamax real.** Ao virar Gmax ganha uma camada extra de +20% da vida máxima, mostrada sobre a barra, que absorve dano antes. Fiel aos jogos (o Dynamax aumenta a vida), mas mexe no TTK e no `clampHit`. ~40 linhas.
3. **C: nada.** Perde a leitura de "ficou gigante e mais forte".

---

## 3. Kit de ataques

Tipos: o kit é Gelo (`DEL_TYPE = 'ice'`), e o Pico Taladro é Voador (`'flying'`). Tudo com `fa/fw/fs` e `LUG_FURY`. Todo aviso tem **contorno branco** e um **padrão próprio** (sólido, listrado, pontilhado, xadrez), além de som próprio.

| Fase (vida) | Golpes | Ordem | Combo curto |
|---|---|---|---|
| 1 (100–70%) | `presente`, `pico`, `canto` | fixa: presente, pico, canto, presente | não |
| 2 (70–35%) | `presente`, `alud`, `aplaste` + **`gigarregalo`** | `gigarregalo` abre; bolsa (`bagPick`); G-Max volta a cada ~5 golpes (mín. 18 s) | 30%: `presente` curto (3 caixas) 0,9 s depois |
| 3 (35–0%) | + `campanas` | `campanas` abre; bolsa; G-Max a cada ~4 golpes (mín. 15 s) | 60%; `gigarregalo` e `campanas` não recebem combo |

`pico` e `canto` **saem do kit no Gmax** (ele é grande demais para investir ou atirar estilhaços). Assim a forma muda o jogo, não só o tamanho.

### Ficha 1: Presente (`presente`), fases 1–3 — o golpe-assinatura
**Identidade:** o único golpe de chefe do jogo que **pode te curar**: o Delibird distribui caixas que ora explodem, ora curam, e a cura fica perto do perigo.

- **A (recomendada): caixas com fita que se lê.**
  - O Delibird arremessa 3 caixas (5 na fase 2, saindo do saco; 7 na fase 3) em arco até pontos ao redor do jogador. Uma **sombra no chão** marca a aterrissagem durante o voo (0,8 s).
  - Ao pousar, **2/3 são bomba**: fita vermelha, pavio que pisca e "tique-taque". Explodem 1,4 s depois (`fw`, mín. 0,45) numa zona de raio 1,8 tile (`pct` 0,14). **1/3 é cura**: fita verde com laço dourado e brilho, cura **6% da vida máxima** ao encostar (no máximo 2 por uso) e some em 4 s.
  - **Risco/recompensa:** a caixa de cura sempre cai **dentro do raio** de uma bomba (a 0,8–1,2 tile dela). Pegar antes do estouro exige entrar e sair; esperar o estouro é seguro, mas sobra pouco tempo antes de ela sumir.
  - Visual: caixas pixel art 16×16 (o `giftSprite` do `pickup.js` serve de base: normal = bomba recolorida, dourado = cura), estouro de confete + neve (o `giftBurst` de `season.js:141` é a explosão).
  - Fase 2: 5 caixas, das quais 2 de cura. Fase 3: 7 caixas, 2 de cura, pavio ×1,8 mais curto (o raio cresce com `fa`).
  - Contrajogo: ler a fita, sair das sombras vermelhas, buscar a verde no tempo certo.
  - Custo: ~110 linhas (`e.gifts[]`: voo, pouso, pavio, cura, desenho em `drawField`).
- **B: presente-surpresa (o Present dos jogos).** Todas as caixas são iguais. Encostar abre: 70% cura 8%, 30% explode no colo (`pct` 0,12). As não abertas explodem sozinhas em 2 s. É a aposta pura do golpe original: o valor esperado de abrir é positivo (+2%), mas não dá para ler. Mais barato (~80 linhas), menos "justo".
- **C: devolver o presente.** As bombas podem ser **chutadas** de volta: um ataque do jogador que acerta a caixa a manda para o Delibird (1,5% da vida dele e atordoa 0,5 s). Profundo, mas exige detecção de acerto em objeto não-inimigo no `combat.js`, que hoje não existe. Custo alto (~150 linhas + combate). Fica como ideia para o futuro.

### Ficha 2: Pico Taladro (`pico`), só fase 1
**Identidade:** o Delibird pequeno é rápido: atravessa a arena girando como broca. É o único golpe de investida do kit, e some no Gmax.

- **A (recomendada): investida dupla com reapontar.**
  - Faixa **listrada** do Delibird até 120 px além do jogador (`lugBeam` com `w` 46, aviso 0,8 s, `pct` 0,16, tipo `flying`). Depois ele **percorre a faixa de verdade** (`e.dash`, `tickDash`, 0,35 s) **sem** deixar rastro de zonas, porque o `tickDash` hoje solta `lugZone` a cada 0,11 s: precisa de uma flag `noTrail`.
  - 0,5 s depois, uma segunda faixa reapontada com `lead(t, 0.4)` e a segunda investida.
  - Visual: rastro de penas e neve, `Attack` acelerado.
  - Contrajogo: sair para o lado da faixa e não para trás.
  - Custo: ~40 linhas (reusa `lugInvestida`/`tickDash`).
- **B: investida única e longa (700 px)** que atravessa a arena. Mais simples, mas fácil demais.
- **C: três investidas em triângulo ao redor do jogador.** Muito parecido com o `pico` do Lugia/Deoxys.

### Ficha 3: Canto Helado (`canto`), só fase 1
**Identidade:** o "tapa rápido" do kit: aviso curtíssimo e dano baixo. Castiga quem fica parado entre os golpes grandes.

- **A (recomendada): leque de 3 estilhaços com antecipação.**
  - Linha **pontilhada** de 0,35 s e 3 projéteis rápidos (`fs(320)`, r 7, `frac` 0,08) em leque de 0,25 rad, mirados em `lead(t, 0.3)`.
  - Contrajogo: mudar de direção quando a linha aparece.
  - Custo: ~25 linhas (copia o `suiShot`).
- **B: chuva de 6 estilhaços em volta do jogador** (zonas pequenas, aviso 0,6 s). Repete o Granizo.
- **C: sem `canto`** (fase 1 só com `presente` e `pico`). Rotação curta demais.

### Ficha 4: Alud de Nieve (`alud`), entra na fase 2 (Gmax)
**Identidade:** o único golpe que **atravessa a arena e cresce**: bolas de neve gigantes que o Gmax chuta e que rolam ficando maiores. A árvore e os postes servem de abrigo.

- **A (recomendada): faixas de bolas que crescem.**
  - O Gmax bate o pé (`Charge` 0,6 s). Saem 3 bolas (5 na fase 3) em **faixas paralelas**, perpendiculares à linha chefe → jogador, com **uma faixa vazia** (o vão), sempre a 1 faixa do jogador.
  - Aviso: faixa **tracejada** branca no chão de cada bola, 1,0 s.
  - Cada bola rola a 170 px/s (`fs`), com raio de 14 → 40 px ao longo de 900 px. Acerta uma vez por bola (`pct` 0,16) e se desfaz em neve ao bater na árvore, num poste ou na borda.
  - Fase 3: uma segunda leva 1,2 s depois, girada 90°, cruzando a primeira.
  - Contrajogo: ficar no vão ou atrás da árvore ou de um poste.
  - Custo: ~90 linhas (`e.balls[]`, colisão com os obstáculos da arena via `G.XmasPlazaFX.blockers()`, desenho).
- **B: uma bola enorme teleguiada** que persegue devagar por 4 s. Lê bem, mas é só "corra".
- **C: avalanche do norte**: uma parede de neve com 2 vãos desce a arena. Igual ao `lugWall`.

### Ficha 5: Caída Gigamax (`aplaste`), entra na fase 2 (Gmax)
**Identidade:** o Gmax **se reposiciona pulando em cima de você**. É o golpe que impede o jogador de "acampar" longe do chefe lento.

- **A (recomendada): pisão + anel de neve com vão.**
  - O Gmax salta (sai da tela por cima, 0,3 s). Uma **sombra sólida** cresce sob a posição prevista do jogador (`lead(t, 0.5)`) por 1,2 s.
  - Ao cair: zona de raio 3 tiles (`pct` 0,20), `kick(0.8)`. Logo depois, um **anel** de neve sai do ponto de queda (`ringWaves` com `radii [150]`, vão de ~50°, `pct` 0,14). O vão é a saída.
  - O Gmax fica onde caiu, e isso desloca a luta.
  - Fase 3: dois anéis (150, 240) com o vão girando 70°.
  - Contrajogo: sair da sombra e atravessar o anel pelo vão.
  - Custo: ~50 linhas (reusa `lugZone` + `ringWaves`; o salto é visual: `e.hop`).
- **B: tremor em 3 sombras em sequência** sobre o jogador, sem o chefe se mover. Mais seguro, perde o reposicionamento.
- **C: o Gmax rola sobre o saco** pela arena (investida larga). Repete o `pico`.

### Ficha 6: Campanas Heladas (`campanas`), entra na fase 3
**Identidade:** é o golpe **sonoro**: três sinos gigantes caem e tocam ondas concêntricas, e o som de cada sino marca o tempo da onda.

- **A (recomendada): três sinos com ondas de vão giratório.**
  - 3 sinos dourados caem em triângulo ao redor do jogador (a ~5 tiles). Aviso: **sombra xadrez** de 1,0 s e badalada de anúncio.
  - Cada sino toca 2 ondas (`ringWaves` com origem no sino: precisa de uma variante `ringWavesAt(x, y, o)` de ~5 linhas; `radii` 90 e 170, vão de 0,5 rad girando 60°, `pct` 0,15). Os sinos tocam **em sequência** (0,45 s entre eles), cada um numa nota (Mi, Sol, Si, o acorde da música).
  - O jogador lê "qual sino toca agora" pelo som e pelo brilho do sino.
  - Os sinos ficam 6 s como **obstáculo** que bloqueia projétil, mas não as ondas. Isso abre um abrigo improvisado contra `alud`/`presente`.
  - Contrajogo: atravessar os vãos na ordem das badaladas.
  - Custo: ~70 linhas (sinos em `e.bells[]` + desenho, as ondas reusam `ringWaves`).
- **B: um sino central** que toca 4 ondas seguidas. Barato (~30 linhas), mas é o `oleada` do Suicune outra vez.
- **C: "Noite Feliz"**: a arena escurece e só a luz dos sinos mostra o chão. Bonito, mas viola a regra "a decoração nunca é a única informação".

### Ficha 7 (G-Max): Gigarregalo (`gigarregalo`), abre a fase 2 e volta a cada ~5 golpes (mín. 18 s); na fase 3 a cada ~4 (mín. 15 s)
**Nome:** chave `Gigarregalo` (es, molde Gigatronada/Gigacañonazo). PT-BR sugerido: **"G-Max Presentão"**. Ver pergunta 6.

**Identidade:** é o golpe exclusivo da forma: **o céu inteiro chove presentes**, e o único lugar seguro é onde cai o presente dourado, que ainda te cura. É a versão "Max" do `presente`: o risco/recompensa vira regra de sobrevivência.

- **A (recomendada): chuva em xadrez com casas douradas seguras + efeito secundário.**
  - **Aviso (2,0 s):** fala "¡GIGARREGALO!". O Gmax ergue o saco (`Charge`), as três nuvens Dynamax ficam vermelho-vivas e o céu escurece num **véu vermelho de 30%** (um único overlay). Um **grade de casas de 2×2 tiles** aparece no chão num raio de ~9 tiles em volta do jogador, com contorno branco, e cada casa mostra a **sombra** de um presente caindo.
  - **Duas ondas em xadrez:** as casas "brancas" do xadrez recebem presentes a 2,0 s e as "pretas" a 2,8 s (`fw`), com `pct` **0,18** por impacto (0,20 + `plus` na fase 3).
  - **3 casas douradas** (2 na fase 3) **nunca** recebem bomba. Nelas cai um presente dourado de cura (+10% da vida máxima ao encostar, só cura, nunca Bastões), marcado com **contorno dourado e padrão de estrelas** desde o primeiro quadro do aviso, e sempre a ≥ 3 tiles do jogador: dá para alcançar, mas é preciso se mexer.
  - **Efeito secundário (molde G-Max):** por **6 s** depois, as nuvens Dynamax soltam **neve pesada**, zonas pequenas (r 26 px, aviso 0,8 s, `pct` 0,12) a cada 0,9 s perto do jogador. Na fase 3 a neve dura 8 s. Contrajogo: continuar andando.
  - Fase 3: 3 ondas (a terceira repete a primeira com a grade deslocada 1 tile).
  - Visual: presentes caindo do alto da tela com rastro de neve. Estouro = confete vermelho/verde/dourado. O véu vermelho é só decoração (o aviso é a grade + sombra).
  - Custo: ~120 linhas (grade, ondas como `lugZone` por casa, casas douradas na lista `e.gifts[]` com `heal`, a neve pesada em `later`).
- **B: Trenó Gigamax.** O saco vira trenó e dá uma volta inteira pela borda da arena soltando presentes para dentro: só o centro fica seguro, e o centro se estreita a cada volta (2 voltas). Visual muito natalino, mas precisa de um caminho circular do chefe e prende o jogador no meio. ~130 linhas.
- **C: Saco sem Fundo.** O saco aspira: puxa o jogador para o Gmax por 2,5 s (empurrão contínuo), enquanto presentes saem do saco em espiral. Precisa de **puxão do jogador por golpe de chefe**, que não existe (o mesmo "não verificado" do vento do Suicune). Custo alto e frustrante com Pokémon lentos sob a Nevasca.

### Fúrias
- **Fase 2 (Gmax):** área ×1,25, avisos ×1,35 mais curtos, projétil ×1,35, +2%. A `barrierT = 4` padrão de `enterPhase` **não** se aplica: o `finaleLock` da transformação já protege. Fala "¡Delibird se está gigamaxizando!".
- **Fase 3:** área ×1,5, avisos ×1,8 (mín. 0,32 s), projétil ×1,75, +4%. A zona de fúria padrão do `enterPhase` (raio `fa(200)`, `pct` 0,26) **fica**, porque combina com o Gmax batendo o pé. Nuvens de vermelho para carmim, flocos mais rápidos, música de fúria, Snorunt ajudantes a cada 8 s. Fala "¡El saco de Delibird se desborda!".

### Acessibilidade
Vermelho e verde **nunca** são a única diferença entre bomba e cura. A bomba tem pavio que pisca, tique-taque e contorno listrado; a cura tem brilho, laço dourado e contorno de estrelas. Cada golpe tem som próprio. O véu vermelho do G-Max e as nuvens são decoração. Com `fx = 0`: sem partículas, nuvens paradas, véu em 15%.

---

## 4. Arena e entrada

### Arena: Plaza de la Nochebuena (PT: "Praça da Noite Feliz")
1. **A (recomendada): arena nova `xmas-plaza` no molde do `aurora-lake`, montada com o atlas do Natal.**
   - `setArena` como sempre (zona distante, `ARENA_R = 24`, caminhável até 22,5). O tema vai em `ARENA_THEMES['xmas-plaza']` (`tiles.js`), e o desenho em `js/systems/xmas-plaza-fx.js` (`G.XmasPlazaFX`).
   - **Uma composição só** (regra de cenário coerente):
     - praça oval de pedra com borda de neve no centro;
     - o **pinheiro gigante** (atlas `giant`) a ~8 tiles ao norte, como peça central e **obstáculo sólido** que bloqueia projéteis e bolas do `alud`;
     - **4 postes com guirlanda** em losango a ~7 tiles (pequenos abrigos);
     - 3 casinhas de janelas acesas e o trenó **fora** do raio caminhável (moldura norte/leste);
     - pilhas de presentes ao pé da árvore (decoração);
     - neve no chão com rastros.
   - **Ligação com o objetivo "Acender a árvore":** a árvore da arena mostra **as luzes que o jogador acendeu na run** (`G.XmasRun.state().lit`, 0–5). Com a árvore completa (`treeDone`), a estrela do topo brilha e, **na transformação em Gmax**, a árvore solta **1 presente dourado de cura** (+20% da vida, sem Bastões) ao pé dela. Recompensa o objetivo sem mexer em moeda. Ver pergunta 7.
   - Paleta: céu `#0b1430 → #1d2a56`, neve `#eaf2ff / #b9cbe6`, pedra `#8a8f9e / #5d6272`, luz quente `#ffd23f`, vermelho `#e5343c`, verde `#2fb86a`.
   - Desempenho (regras do plano da Lua Nova §3): piso, praça e casas no **bake**; a árvore e os postes como `drawables` ordenados por y (atlas); luzes da árvore = até 14 brilhos pré-renderizados (`lighter`); neve em 2 camadas (o mesmo esquema do `G.Xmas.draw`, ≤ 44 + 18 `fillRect` em `fx 2`); sem `shadowBlur`, sem `filter`, sem gradiente por quadro.
   - Custo: ~500–600 linhas de FX (contando a entrada e a aura Gmax).
2. **B: lutar na vila de verdade (em volta do spawn, 0,0), sem teletransporte.** Imersivo, mas a vila tem colisores e props de chunk, o `setArena` em volta do spawn teria de conviver com o mundo e os inimigos guardados, e o jogador pode estar longe dali aos 10:00 (teria de ser teletransportado do mesmo jeito). Risco alto de bug de colisão. Não recomendada.
3. **C: reaproveitar o `aurora-lake` com enfeites por cima.** Barato (~150 linhas), mas repete o lago do Suicune na mesma semana. Só se faltar tempo.

### Entrada: "A Entrega da Noite Feliz" (~9,4 s locais depois do teletransporte, pulável)
Contrato igual ao `aurora-lake-fx.js`. Tudo é função do tempo local `L`, e `T_DEL = G.XmasPlazaFX.marks(3.5)` soma os 3,5 s padrão de antes do teletransporte (`T_DEFAULT`: TITLE 0,8, FLASH 3,2, PORT 3,5).

1. **A (recomendada):**

   | L (s) | Marca | O que acontece |
   |---|---|---|
   | 0,0 | `PORT` | Corte para a praça à noite. A árvore está apagada, exceto as luzes que o jogador acendeu. Neve leve, letterbox. |
   | 0,4–1,0 | `BELLS` | **Cascabeles** ao longe (`sleigh` do sintetizador), a câmera sobe para o céu. |
   | 1,0–2,6 | `PASS` | A silhueta do Delibird **com o saco** cruza a lua da esquerda para a direita, deixando rastro de neve. |
   | 2,6 | `PERCH` | Ele pousa **no topo do pinheiro gigante** (no lugar da estrela), e a árvore inteira acende numa onda de baixo para cima. |
   | 3,4–4,6 | `DROP` | Ele desce planando em espiral. Caem presentes do saco e pousam em volta da praça ("pop" a cada caixa, 6 caixas). |
   | 4,6 | `LAND` | Pousa no centro: anel de neve e `kick(0.6)`. |
   | 5,4 | `THROW` | Abre o saco, tira uma caixa e **arremessa na direção do jogador**. Ela pousa à frente dele. |
   | 6,2 | `POP` | A caixa estoura em confete e uma faísca vermelha (a **prévia do Gmax**: o saco pulsa duas vezes em vermelho Dynamax e apaga). |
   | 6,6–8,4 | `TITLE2` | Título **"DELIBIRD · Repartidor de la Nochebuena"** (PT: "Entregador da Noite Feliz"). Fala "¡Jo, jo, jo!". |
   | 8,8 | `BACK` | A câmera volta ao jogador. |
   | 9,4 | `END` | Começa a luta, com a música `natal-jefe`. |

   Pular: `final()` põe `L = 99` (o `doSkip` já faz o resto). Custo: dentro das ~500–600 linhas da arena.
2. **B: "A chaminé".** O Delibird sai pela chaminé de uma das casas, escorrega no telhado e cai na praça (~7 s). Mais barata (sem voo pela lua) e engraçada, mas perde o "evento".
3. **C: "O trenó".** Um trenó puxado por Stantler (dex 234, a folha existe em `assets/pokemon/234`) atravessa o céu e solta o Delibird de paraquedas-saco. A mais bonita, mas com um segundo ator animado e ~30% a mais de código.

---

## 5. Música

`G.MUSIC['natal-jefe']` já existe (138 bpm, Mi menor, ostinato de sinos, cascabeles em semicolcheia). A troca de faixa no meio da luta usa `musicName` (getter `music`, l. 3284). Hoje ele só troca para `sp.rage` na fase 3 (l. 707); a troca na fase 2 seria uma linha no gancho da transformação.

1. **A (recomendada): três faixas, a mesma família.**
   - Fase 1: `natal-jefe`.
   - Gmax: **`natal-jefe-gmax`**, mesma harmonia com baixo uma oitava abaixo, kick `X.x.X.x.X.x.X.x.`, flauta uma oitava acima, pad mais longo e 146 bpm.
   - Fúria: **`natal-jefe-furia`** (`spec.rage`): a do Gmax a 156 bpm, com cascabeles dobrados e caixa em todas as colcheias da segunda metade.
   - Custo: ~40 linhas de dados em `music.js`.
2. **B: duas faixas.** `natal-jefe` (fase 1) e `natal-jefe-gmax` (Gmax e fúria, `rage` = a mesma). ~20 linhas. A fúria só se nota pelo visual.
3. **C: uma faixa com tempo variável.** Exige que o motor de música aceite mudar bpm em execução: **não verificado** em `audio.js`. Não recomendada sem conferir.

---

## 6. Integração técnica

### Gancho da Run de Natal (o ponto exato)
Hoje `eventKit()` (`region-boss.js:128`) é:
```js
function eventKit() { return evt || (isEventRun() && G.WeekEvent.cfg().bossKit) || ''; }
```
Proposta (uma função nova e uma condição a mais, sem tocar no `G.WeekEvent`):
```js
/** Run de Natal (G.Tiers.run.xmas): o chefe é o Delibird Gigantamax. */
function isXmasRun() { return !!(G.XmasRun && G.XmasRun.running()); }
function eventKit() { return evt || (isEventRun() && G.WeekEvent.cfg().bossKit) || (isXmasRun() && 'delibird-gmax') || ''; }
```
- `EVENT_SPECS` (l. 127) ganha `'delibird-gmax': SPEC_DELIBIRD_GMAX`.
- O resto vem de graça. `update()` (l. 612) chama `start()` quando `time >= G.Tiers.finaleAt()`, que já é 600 na Run de Natal (`tiers.js:181`). `finaleAt()` exige `run.region > 0`, e a Run de Natal usa `regionOf(...)`, então tem região (conferir com `?dev` na primeira vez). `start()` grava `c.ev`, `begin()` restaura `evt`, e `G.RegionBoss.startEvent('delibird-gmax')` funciona no console para testar.
- **Respeita `Tiers.run.xmas`:** Normal forçado (`id = 1` em `tiers.js:162` → `DIFF[1]`), sem Hyper/Ultra (então `paceDt`, `enemyAtkMul` e `attackAreaMul` ficam em ×1), solo. A Nevasca continua a contar durante o chefe (`G.XmasRun.update` soma `t` antes do `busy()`, l. 96–101): aos 10:00 a neve está em 100%, o jogador perde 10% de velocidade (exceto Gelo), e os golpes de Gelo/Água do jogador ganham +35%/+20% (`G.Weather.mult`). Os avisos do kit já contam com isso (todos ≥ 0,8 s fora da fúria 3).

### `SPEC_DELIBIRD_GMAX`
```js
const SPEC_DELIBIRD_GMAX = {
  dex: 225, clone: 361, arena: 'xmas-plaza', music: 'natal-jefe', rage: 'natal-jefe-furia',
  title: 'DELIBIRD', place: 'Plaza de la Nochebuena',
  main: '#ff4d6d', shadow: '#1a0a14', flash: '#ffe6ee', kit: 'delibird-gmax'
};
```

### Pontos de contato em `js/systems/region-boss.js` (mesmos do Suicune: copiar cada `hasSuicuneEvt()`)
| Linha (hoje) | O quê |
|---|---|
| 44–59 | `SPEC_DELIBIRD_GMAX` e `const T_DEL = G.XmasPlazaFX.marks(3.5)` |
| 127–128 | `EVENT_SPECS`, `isXmasRun()`, `eventKit()` |
| 136 | `bossName()`: 'Delibird' / 'Delibird Gigamax' (com `boss.gmax`) |
| 171–174 | `hasDelibird()`, entra em `hasFury()` e em `furyTab()` → `LUG_FURY` |
| 183 | `spawnOffY()`: `TS() * 6.5` |
| 208 | `reset()`: `G.XmasPlazaFX.stop()` |
| 254–260 | `begin()`: `T = T_DEL`, `G.XmasPlazaFX.prepare()`, `preload([225], …, 'gmax')` |
| 321, 345–351 | `port()`: virar jogadores, `start(center)`, `camTarget`, `setLocal(M.BACK)` |
| 435–444 | `spawnBoss()`: vida ×`DEL.hpMul`; `e.gates = [0.70, 0.35]`; força escala 1 (`e.scale = 1`, novo `Animator`, `e.r`/`e.bodyH` via `bodyRadius/bodyHeight(225, 1)`) |
| 458 | `fight()`: `G.XmasPlazaFX.final()` |
| 521–528, 556–560, 572 | `cineTick()`: tick, `landed`, `camTarget`, follow 4,5 |
| 603 | `update()`: preload + `warm(G.XmasPlazaFX)` 25 s antes |
| 696, 705, 707 | `enterPhase()`: `kitType 'ice'`; na fase 2 chama `startGmax(e)` (em vez da `barrierT`) e troca `musicName = 'natal-jefe-gmax'`; falas |
| 768 | `drive()`: `tickDelibird(e, dt)` (presentes, bolas, sinos, transformação, neve pesada); no Gmax, velocidade ×0,5/×0,6 e `e.finaleTp = 1e9` |
| 819 | `touch()`: tipo `'ice'` |
| 847 | `tickTeleport()`: depois do `behind` não há golpe extra para o Delibird (ou `canto` curto) |
| 868 | `startAttack()`: `startDelibird(e, tg, ph)` |
| 2666 | `onDead()`: `delClear(e)` |
| ~2783 | `drawCine`: letterbox via `G.XmasPlazaFX.bars` |
| 2906–2911 | `fxOf()` e `drawFloor()` → `drawDelField(ctx)` |

**Código novo no `region-boss.js`:** constantes `DEL_CD`, `DEL_ROT`, `PRESENTE`, `PICO`, `CANTO`, `ALUD`, `APLASTE`, `CAMPANAS`, `GIGA`; funções `delPresente`, `delPico`, `delCanto`, `delAlud`, `delAplaste`, `delCampanas`, `delGigarregalo`, `startGmax`, `startDelibird`, `tickDelibird`, `drawDelField`, `delClear`; `ringWavesAt` (variante de `ringWaves` com origem). Estimativa: **~650–750 linhas** (o kit do Suicune tem ~300; este tem mais golpes e a transformação). Os helpers são privados do módulo, por isso o kit fica em `region-boss.js`, como os outros. O arquivo passa de ~3300 para ~4000 linhas: extrair os kits de evento para um `region-boss-events.js` seria uma refatoração à parte, fora deste escopo.

### Outros arquivos
- **Novo `js/systems/xmas-plaza-fx.js`** → `G.XmasPlazaFX`: arena, entrada, aura/nuvens Gmax, a sequência de transformação (`gmaxFx(e, t)`), `blockers()` (árvore e postes para `alud`/`canto`), `drawField` (caixas, bolas, sinos, grade do G-Max, véu). Em `dev.html`, carregar **antes** de `region-boss.js` (como `aurora-lake-fx.js`, l. 1158), porque `T_DEL` é lido quando o módulo é avaliado.
- **`js/core/sprites.js`:** ramo `gmax` em `metaForm` (l. 32) e no `sub` de `sheet` (l. 202), lendo `G.GMAX_FORM`. ~8 linhas.
- **Novo `js/data/gmax-forms.js`** (gerado) + `assets/pokemon/225/gmax/` (+ `s/`).
- **Novo `tools/delibird_gmax_sprite.py`** (gerador da folha) e **`tools/xmas-plaza-preview.html`** (molde `tools/aurora-lake-preview.html`: `debugSeek`, botões por golpe, botão "Gmax", seletor de fúria).
- **`js/world/tiles.js`:** `ARENA_THEMES['xmas-plaza']` + a linha do `name` (~l. 300).
- **`js/data/music.js`:** `natal-jefe-gmax` e `natal-jefe-furia`.
- **`js/ui/hud.js`:** barra Dynamax com `ent.gmax` (alternativa A do ponto 2).
- **`js/systems/xmas-run.js`:** só o texto de `RULES` ("El jefe es Delibird Gigamax…"). A lógica não muda.
- **`js/data/lang-pt.js`:** nomes, falas e título (frase inteira); `changelog.js` na publicação.
- **Nada em `combat.js`**: o kit não mexe no combate do jogador.

### Recompensa e drops
- **Vitória:** já paga +50 Bastões via `G.XmasRun.reward(pl)` em `winRun()` (`game.js:454`). Nada a fazer.
- **Problema dos presentes dourados:** `G.Season.onKill` já faz o chefe soltar um presente dourado ao morrer (`season.js:387`, `enemy.boss` → dourado), mas o `onDead` arma a vitória em 1,05 s (`winT`, l. 2667) e a run acaba antes de alguém pegar. O drop no fim é inútil.
1. **A (recomendada):** **1 presente dourado (pickup `gift`, valor 1) em cada portão** (70% e 35%), solto aos pés do chefe. São +8–12 Bastões + um potenciador cada (`rollGift(true)`), ~20 Bastões a mais por vitória, ganhos durante a luta. ~6 linhas no `enterPhase`.
2. **B:** nenhum drop extra, só os +50. Mais simples, mas o "presente dourado" do chefe não aparece.
3. **C:** creditar direto, na vitória, o equivalente a um presente dourado (+10). Sem pickup, sem o momento de abrir.

**Regra fixa:** os presentes de **cura** do `presente` e do `gigarregalo` **não** são pickups `gift`. Só curam e nunca dão Bastões; senão a run repetível vira farm de moeda.

---

## 7. Plano de implementação e verificação

### Ordem (cada fase só depois da anterior aprovada por screenshot)
1. **7a.** Esta ficha aprovada.
2. **7b-1. Arte (subagente Opus 5.5 médio):** `tools/delibird_gmax_sprite.py` → folha `gmax` (Idle, Walk, Charge, Shoot, Hurt, Faint; Attack opcional) + `G.GMAX_FORM` + ramo em `sprites.js`. Conferir em `tools/custom-sprite-preview.html` ou numa página própria, em escala 3, nas 8 direções.
3. **7b-2. Arena e entrada (subagente Opus 5.5 médio):** `xmas-plaza-fx.js` + `tools/xmas-plaza-preview.html` (molde `aurora-lake-preview.html`). Benchmark igual ao do Natal (`G.Perf`, mediana/p95 por quadro).
4. **7c-1. Gameplay da fase 1:** gancho `eventKit`, spec, `spawnBoss` (escala 1, `e.gates`), `presente`, `pico`, `canto`.
5. **7c-2. Transformação + Gmax:** `startGmax`, aura, música, `alud`, `aplaste`, `gigarregalo`, barra Dynamax.
6. **7c-3. Fúria:** `campanas`, Snorunt, `natal-jefe-furia`.
7. **7d.** Drops dos portões, `RULES`, `lang-pt.js`, changelog.

### Verificação
- **Disparo:** `?dev` → Run de Natal → conferir que aos 10:00 entra o Delibird, e não o chefe da região. Atalho: `G.RegionBoss.startEvent('delibird-gmax')` no console em qualquer run.
- **Entrada:** `G.RegionBoss.debugSeek(t)` em cada marca de `T_DEL`, com duas capturas por marca (memória: congelar o tempo, preparar a cena de forma síncrona). Pular a cena (Espaço) em t = 1, 5 e 8 s.
- **TTK:** não há harness de chefe. Medir em jogo com 3 perfis (Pokémon fraco nv ~20, médio, forte), anotando `G.RegionBoss.summary().time` na vitória e os instantes dos portões (log temporário no `enterPhase`). Alvo: fase 1 em 10–15 s, luta inteira em 60–90 s. Conferir `bossHp()` no console (piso 21 000 × 1,1).
- **A/B de combate:** `node tools/balance/combat_fingerprint.js` antes e depois, que deve dar **idêntico** porque nada muda no `combat.js`. `ataques_balance.js --type ice` também idêntico (não se mexe em golpe do jogador).
- **Golpes:** no preview, um botão por golpe e por fúria; capturas do aviso, do impacto e do caso "jogador no vão".
- **Desempenho:** `G.Perf` no preview e em jogo com `fx = 2` e `fx = 0`; meta ≤ 1 ms de CPU por quadro para o `drawField` + aura no desktop, e conferir num celular médio (Gmax em escala 3 + 7 caixas + 5 bolas + grade do G-Max no pior caso).

### Riscos
- **Tipo do chefe:** Delibird é Gelo/Voador, então **Pedra bate ×4**, e Fogo/Elétrico/Aço ×2. Como a run aceita qualquer Pokémon, um time de Pedra derrete o chefe. `bossHp` usa o DPS contra inimigos comuns, não contra o tipo do chefe. Ver pergunta 8 (aceitar, limitar a eficácia do chefe a ×2, ou dar resistência no Gmax).
- **Farm de Bastões:** já resolvido acima (cura ≠ pickup `gift`). Os drops dos portões são 2 por luta, no máximo.
- **Sprite em escala 3:** a densidade de pixel (6 px de mundo por pixel de arte) é mais grossa que a dos outros chefes. É aceitável como "gigante", mas deve ser conferida por screenshot antes do gameplay. O branco de acerto (`whites`) usa a folha inteira: as folhas são pequenas, custo desprezível.
- **Transformação no meio da luta:** a troca de `Animator`/`e.r` em pleno combate já foi feita no Mega Rayquaza (`megaSwap`). O cuidado está em limpar `e.dash`, `e.tp` e `e.q` e manter o `finaleLock` até o fim da escala.
- **`tickDash` solta rastro de zonas:** o `pico` precisa de uma flag `noTrail` (1 linha), senão herda os gêiseres do Lugia.
- **Mobile:** avisos grandes, grade do G-Max com contorno branco grosso; a neve pesada do efeito secundário não pode ter mais de 2 zonas ativas ao mesmo tempo.
- **Cooperativo:** não se aplica (run solo). Mesmo assim, o `start()` faz broadcast `rb` se houver host. Como a Run de Natal nunca tem sala, nada a fazer; os golpes novos não ganham broadcast.
- **`canSkip`** só vale depois da primeira luta de chefe da conta (`stats.finale > 0`). Um jogador novo vê a entrada inteira uma vez. É o comportamento atual dos outros chefes.

---

## Tabela-resumo

| Golpe | Entra | Recomendada | Aviso | Dano F1/F2/F3 | Código | Estado novo |
|---|---|---|---|---|---|---|
| `presente` | 1 | A, fitas legíveis, cura dentro do raio | voo 0,8 + pavio 1,4 | pct 0,14 / 0,16 / 0,18; cura 6% | ~110 linhas | `e.gifts[]` |
| `pico` | 1 (só pequeno) | A, investida dupla | 0,8 / reapontar 0,5 | pct 0,16 | ~40 linhas | `noTrail` no `tickDash` |
| `canto` | 1 (só pequeno) | A, 3 estilhaços | 0,35 | frac 0,08 | ~25 linhas | — |
| `alud` | 2 (Gmax) | A, faixas de bolas que crescem | 1,0 | pct 0,16 / 0,18 | ~90 linhas | `e.balls[]` |
| `aplaste` | 2 (Gmax) | A, pisão + anel com vão | 1,2 | pct 0,20 + 0,14 | ~50 linhas | `e.hop` |
| `campanas` | 3 | A, 3 sinos em sequência | 1,0 + 0,45/sino | pct 0,15 + 0,04 | ~70 linhas | `e.bells[]` |
| **`gigarregalo`** (G-Max) | abre a 2 | A, xadrez + casas douradas + neve pesada | 2,0 / 2,8 | pct 0,18 / 0,22; cura 10% | ~120 linhas | grade em `e.giga` |
| transformação | 70% | A, no mundo, 3,4 s | — | — | ~150 linhas (FX + gancho) | `e.gmax` |

Estimativa total: ~700 linhas no `region-boss.js` + ~600 no `xmas-plaza-fx.js` + gerador de sprite + ~60 em `music.js`/`hud.js`/`sprites.js`/`tiles.js`.

## Perguntas para o dono
1. **Sprite:** A (gerador a partir do 225 + adereços, escala 3), B (de raiz, 3 direções espelhadas) ou C (só código por cima, temporário)?
2. **Estrutura:** A (Gmax a 70% até o fim), B (Dynamax "dura 3 G-Max", encolhe e volta) ou C (Gmax só a 35%)?
3. **Transformação:** A (no mundo, sem pausar, 3,4 s), B (reusar a cine de Mega) ou C (mini-cine pulável com letterbox)?
4. **Barra Dynamax:** A (só visual), B (escudo real +20%) ou C (nada)?
5. **Presente:** A (fitas legíveis, cura dentro do raio da bomba), B (surpresa pura, 70/30) ou C (devolver a bomba, custo alto)?
6. **G-Max:** A (Gigarregalo: chuva em xadrez + casas douradas + neve pesada), B (Trenó Gigamax na borda) ou C (Saco que aspira)? E o nome PT-BR: "G-Max Presentão" ou outro?
7. **Arena:** A (praça nova com o atlas do Natal), B (vila real) ou C (lago do Suicune com enfeites)? A árvore completa dá o presente de cura na transformação: sim ou não?
8. **Tipo:** aceitar Pedra ×4 contra o chefe, limitar a eficácia contra ele a ×2, ou dar resistência no Gmax?
9. **Shiny 1/512:** gerar `gmax/s/` ou desligar o shiny desse chefe?
10. **Música:** A (3 faixas), B (2 faixas) ou C (tempo variável, a conferir)?
11. **Drops:** A (1 presente dourado em cada portão), B (só os +50) ou C (+10 direto na vitória)?
12. **Entrada:** A (voo pela lua e pouso na árvore), B (chaminé) ou C (trenó com Stantler)?
13. **Números:** vida ×1,1 sobre o piso de 21 000, recargas 2,3 / 2,1 / 1,5, ajudantes Snorunt na fase 3. Está bom como ponto de partida?

---

## Decisões do dono (2026-12-04)
Aprovada com as opções **recomendadas (A)** em todos os pontos, exceto:
- **8 (Tipo):** **Resistência no Gmax** (opção C): enquanto `e.gmax`, o chefe resiste aos tipos que o batem forte (Pedra, Fogo, Elétrico, Aço) como "proteção de energia"; na fase 1 (Delibird pequeno) vale a tabela normal. Detalhar os fatores no código e comunicar com um aviso/ícone discreto na barra.
- **9 (Shiny):** **Gerar a folha shiny** (`assets/pokemon/225/gmax/s/`); o chefe pode vir shiny 1/512.
- **6 (G-Max):** A, **Gigarregalo** (PT-BR: **G-Max Presentão**).
- **11 (Drops):** A, **1 presente dourado em cada portão** (70% e 35%).
Pontos 1–5, 7, 10, 12 e 13: **A recomendada** (sprite por gerador a partir do 225; Gmax dos 70% ao fim; transformação no mundo sem pausar; barra Dynamax só visual; presentes com fita legível e cura dentro do raio; arena `xmas-plaza`, com presente de cura na transformação se a árvore estiver completa; 3 faixas de música; entrada com voo pela lua; números iniciais da ficha).
