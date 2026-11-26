# Cresselia (dex 488), fichas de ataque do chefe do evento Koffing vs Cresselia

Pipeline `pokesurvivor-ataques`, modo assumido: **Novo** (kit de chefe, não do catálogo de golpes). Substitui o `startCresselia` provisório de `js/systems/region-boss.js`. Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes de qualquer código.

Nomes e `desc` de jogo em **espanhol** (chave i18n); o PT-BR vai em `lang-pt.js`. O resto do texto é PT-BR.

**Só solo.** O evento ignora o cooperativo, então nenhuma ficha precisa de `ghost`, de broadcast `hz`/`fxr` nem de sincronia de campo novo. Onde um campo novo for criado, ele pode viver só no host/solo. (Se um dia abrir para coop, o custo extra está sinalizado em cada ficha.)

**O harness `ataques_balance.js` não se aplica:** ele mede golpes do catálogo de jogador (`js/data/moves/<tipo>.js`), não ataques de chefe. Aqui o "número" é o **dano em % da vida máxima** do jogador (`pct`, passa por `pct()` que trava entre 12% e 32%) ou a fração `frac` de projétil, como Lugia e Mewtwo. Os valores abaixo são pontos de partida, a calibrar jogando.

---

## Fase 0: o que existe hoje

- `SPEC_CRESSELIA` já está ligado (`kit: 'cresselia'`, música `lugia`/`lugiaRage`, arena `cresselia`). `hasMoon()` já entra em `hasFury()` e usa a tabela `LUG_FURY` (área ×1 / ×1,25 / ×1,5; velocidade ×1 / ×1,35 / ×1,8; projétil ×1 / ×1,35 / ×1,75; `plus` +0 / +2% / +4% de dano).
- `startCresselia` hoje é só um leque de `mewShot` (3/5/7 tiros psíquicos), cooldown 2,6/2,2/1,9 s. Serve de placeholder.
- **Portões de fase:** `hasFury()` usa `LAB_GATES = [2/3, 1/3]` (66,7% e 33,3%), não os 70/35 do plano. Ou se aceita 66,7/33,3 (o padrão de Lugia/Mewtwo), ou se passa `e.gates = [0.70, 0.35]` ao criar o chefe (o código já aceita `e.gates`). **Decisão do dono.**
- **Ferramentas reaproveitáveis** (todas já existem):
  - `G.Hazards.add` com `kind: 'zone'` (círculo) e `'beam'` (reto), aviso no chão que enche, `pct`, `vis: 'pillar' | 'psy-pillar'`.
  - Projéteis com `slowPl` (já deixa o jogador lento: `pl.slowT` em `combat.js:2310`).
  - Helpers do Lugia: `lugZone`, `lugBeam`, `lugShot`, `later` (fila com atraso), `lead` (prever posição), `holdCast`, `bagPick` (bolsa embaralhada sem repetir), `ringWaves`, `lugWall`.
  - Combos curtos encadeados (`LUG_COMBO`), `enterPhase` (limpa Hazards, flash, anel, e na fase 2 `barrierT = 4` que reduz o dano recebido a ×0,4).
- **O que o código NÃO tem:**
  - Hazard persistente (todo `Hazards` é "aviso, detona uma vez, some").
  - Hazard com área segura (inverso de zona).
  - Beam que gira continuamente (varredura é emulada com vários beams escalonados por `later`).
  - Projétil que ricocheteia.
- **Geometria da arena** (`cresselia-fx.js`, `world.js`, `tiles.js`): raio `ARENA_R = 24` tiles; caminhável até 22,5. **Todo o lago é piso comum** (`FLOOR`): a água é só desenho, não freia nem machuca. Só a borda (junco, `WALL`) e **quatro cristais 2×2** em `PILLARS` `[8,8] [-10,8] [8,-10] [-10,-10]` bloqueiam. As 13 ilhotas (`ISLETS`, em tiles, relativas ao centro) são **só visuais** hoje. As maiores: `[-6,-14,3,2]`, `[9,-16,2.6,1.8]`, `[16,-3,3,2]`, `[-14,11,2.8,1.9]`, `[3,15,3.2,2.1]`, `[-15,-5,2.4,1.7]`, `[15,12,2.2,1.5]`. Isso importa: para as ilhotas virarem terreno seguro (Lua Cheia, Dança Lunar), é preciso lógica nova, não só visual. Posições delas estão em constante local de `cresselia-fx.js`: seria preciso expor `G.CresseliaFX.islets()` (função de 3 linhas).
- **Ritmo de referência (Lugia):** cooldown base 2,3 / 1,6 / 1,15 s; fase 1 em ordem fixa (didática), fases 2 e 3 em bolsa embaralhada sem repetir o último; combos curtos 35% (fase 2) e 70% (fase 3) depois do golpe principal; golpes pesados (`LUG_HEAVY`) não recebem combo.

**Identidade do chefe:** Cresselia é a "chefe de espaço": os outros chefes do jogo ocupam o chão com zonas e raios; ela **usa o lago como mecânica** (rebater na borda, refletir, ilhotas como refúgio) e **toma conta do ritmo do jogador** (lento, preso, curando). Tudo em azul-noite, violeta, menta e as faixas rosa/verde da aurora.

---

## Ficha 1: Corte Lunar (`corte`), fase 1

**Identidade:** é o único golpe do kit que **volta para você**: as meias-luas batem na borda do lago e retornam, então o perigo vem de onde você acha que está seguro.

### Alternativa A (recomendada): Leque que ricocheteia
- **Funcionamento:** 5 meias-luas em leque apontadas para o jogador (abertura ~0,9 rad), via `lugShot` (`mtype: 'psychic'`, `slowPl` 0). Cada uma segue reta até a borda do lago (raio 22,5 tiles) e **rebate uma vez**, voltando com ângulo refletido e mais fina. Para não criar campo novo em `Projectiles`, o ponto de impacto é calculado **analiticamente na criação** (interseção do raio com o círculo da arena) e o segundo trecho nasce com `later(e, tempo_de_voo, ...)` no ponto de rebate. Custo: só código em `region-boss.js`, ~50 linhas.
- **Visual:** meia-lua azul-menta com cauda de poeira de luz (`G.VFX.forType('psychic')` com a cor `spec().main`); ao rebater, anel pequeno + brilho na água (`G.FX.ring` curto). Sem sprite novo.
- **Aviso ao jogador:** `Shoot`/`Charge` da Cresselia ~0,6 s e as luas nascem pálidas (alpha) por 0,25 s antes de ganharem velocidade. O rebate é previsível porque a segunda trajetória é a reflexão simples; a fase 1 dispara com ângulo bem aberto.
- **Dano:** `frac` 0,11 por lua (similar ao `mewShot` de 0,12), segundo trecho 0,09. Pega pouco, mas 5 luas × 2 trechos exige reposicionar.
- **Lago/ilhotas:** a borda é a "parede" do rebate. Os cristais 2×2 bloqueiam projétil (`projectileBlock`): são esconderijos do primeiro trecho. Ilhotas não interferem (continua sendo dano aéreo).
- **Fases:** fase 1: 5 luas, rebate 1×. Fase 2: 7 luas, segundo leque em direção levemente mirada ao jogador. Fase 3: 7 luas + as do rebate saem **rápidas** (`fs` ×1,75) e, 0,7 s depois, um segundo leque cruza o primeiro.
- **Coop:** ignorado; usa `Projectiles.spawn` + `Coop.enemyShot`, que já existe, então abrir coop depois não custa nada.

### Alternativa B: Bumerangue grande
- **Funcionamento:** uma meia-lua grande (r ×2,2) vai até a **posição atual** do jogador (não persegue) e **volta** ao chefe pelo mesmo trajeto, depois some. Versão em fase 3: duas, uma gira em torno da outra.
- **Visual:** lua enorme girando (`vis` psíquico com rotação). Aviso: linha pontilhada no chão (beam fino de aviso, `pct` baixo, só visual).
- **Dano:** `frac` 0,18 (um golpe só, mas largo).
- **Lago/ilhotas:** nada. Ritmo mais lento.
- **Custo:** mesmo código de `later` para a volta, ~40 linhas. **Menos variedade** que A (o jogador só tem de sair da linha, duas vezes).

### Alternativa C: Chicote de arcos (zonas em arco)
- **Funcionamento:** em vez de projétil, `lugZone` em arco de 7 zonas pequenas que "cortam" da Cresselia para fora em leque (cada zona com delay crescente). Sem rebate: o arco **vai e vem** (ida e depois volta, invertendo a ordem).
- **Visual:** avisos de zonas já existentes (elipse com borda tracejada). Pouco "corte": parece mais um feixe de bombas.
- **Custo:** zero campo novo, mas é o que mais se parece com os golpes do Lugia (`remolino`). Menor identidade.

**Recomendada: A.** É o que dá o nome ao golpe (corte que gira e ricocheteia) e usa a borda do lago como parte da luta.

---

## Ficha 2: Raio de Aurora (`aurora`), fase 1

**Identidade:** o único raio do jogo que **varre e muda de cor**: é uma cortina em arco, não uma linha. O jogador tem de achar o vão entre as faixas, não só sair do caminho.

### Alternativa A (recomendada): Varredura em arco de fitas
- **Funcionamento:** `lugBeam` x5 em sequência (`later` com 0,18 s entre cada), cada um 14° (~0,25 rad) à frente do anterior, formando um arco de ~70° que "varre" da esquerda para a direita (ou vice-versa, sorteado). Cada feixe é largo (w 70) com aviso longo (0,95 s). Deixa **um vão** entre o 3º e o 4º feixe (a fita "pula"), para o jogador passar. Reaproveita o padrão de `lugTijera` e o `sweep` do Mewtwo (`MEW_ROT`), sem campo novo.
- **Visual:** cada feixe tem uma cor da aurora: verde-menta, ciano, violeta, rosa, menta de novo (`color` por feixe, um `spec().main` só para o primeiro). Ao detonar, `G.FX.beam` já desenha o raio; as cores variadas é que vendem a "fita".
- **Aviso:** cada faixa mostra no chão sua barra enchendo, na mesma cor, e o vão fica sem aviso. A Cresselia levanta as asas (`Charge`).
- **Dano:** `pct` 0,17 por feixe (`pct()` aplica `D.dmg`/Tiers e `plus` por fúria). Quem fica no feixe errado toma 1 golpe só (cada feixe detona uma vez).
- **Lago/ilhotas:** nenhuma interação mecânica. Os feixes cruzam o lago todo (len 520), o que **limita onde se esconder**; os cristais 2×2 NÃO bloqueiam beams (o `Hazards` não consulta o mundo), portanto não são abrigo contra isso: bom, dá contraste com o Corte.
- **Fases:** fase 1: 5 feixes, 1 vão. Fase 2: 7 feixes, 2 vãos (`fa` alarga cada um ×1,25, vãos ficam mais estreitos), varredura em ida e volta (dois arcos seguidos em sentidos opostos). Fase 3: duas varreduras cruzadas (uma da esquerda, outra da direita) com vão em lados diferentes + `plus` +4%.
- **Coop:** ignorado.

### Alternativa B: Cortina de colunas de aurora
- **Funcionamento:** em vez de um feixe do chefe, colunas de luz verticais (`vis: 'psy-pillar'`) caem em **linha reta atravessando o lago**, deslocando-se em onda (da esquerda para a direita), 9 colunas com um vão. Parece uma cortina de aurora de verdade no céu.
- **Visual:** pilares coloridos (cada coluna uma cor); é o que mais combina com o céu com aurora do lago. Aviso: elipses no chão.
- **Dano:** `pct` 0,15 por coluna.
- **Lago:** colunas poupam ilhotas? Não precisa; mas dá para "pular" as ilhotas se o dono quiser coerência. Mais 15 linhas.
- **Custo:** zero campo novo, só `lugZone`. Fica visualmente mais próximo dos pilares que o Lugia já tem (`pilares`); menos distinto do kit anterior de chefes.

### Alternativa C: Raio com reflexo no lago
- **Funcionamento:** um feixe grosso sai do chefe até o jogador, **bate na borda e volta** (um segundo beam refletido, partindo do ponto de impacto, com ângulo refletido e 0,5 s de atraso). Ensina a mesma ideia do Corte (rebater).
- **Visual:** feixe verde-menta que vira rosa depois do reflexo.
- **Custo:** ~30 linhas (interseção + reflexão). Repete a mecânica do Corte Lunar A, então reduz a variedade do kit. **Só vale se o dono trocar o Corte por B ou C.**

**Recomendada: A.** É o que o plano pede ("feixe de fita colorida que varre o lago em arco, com aviso no chão") e dá ao jogador a leitura do vão, algo que os outros chefes não fazem.

---

## Ficha 3: Dança Lunar (`danza`), fase 1 (didática) e todas as seguintes

**Identidade:** é o único golpe do kit que **não quer te matar**: quer que você pise nele. É a mecânica de risco/recompensa do chefe (apagar a luz ou deixá-la curar).

> Atenção à regra de vida do chefe: qualquer cura nunca pode passar do teto da fase atual (`holdFloor`/`clampHit`), nem fazer o chefe voltar de fase. Limite de **cura total por uso: 5% da vida máxima**, e nunca acima do início da fase.

### Alternativa A: Círculos de luar curativos (a do plano, simples)
- **Funcionamento:** 3 círculos de luar (`lugZone`, r 70) caem em volta do jogador e, ao detonar, deixam **um campo persistente** por 5 s. Dentro do campo: jogador lento (`pl.slowT`) e a Cresselia recupera 0,5% da vida máxima por segundo **por jogador dentro**.
- **Visual:** discos de luz azul-prata no chão, com partículas subindo (como pólen de lua). O aviso de queda é o mesmo das zonas.
- **Dano:** o golpe inicial `pct` 0,10 (mínimo do `pct()` é 0,12, então na prática 12%). O campo não tem dano.
- **Lago/ilhotas:** nenhuma.
- **Custo:** **alto para a simplicidade do efeito**: precisa de um hazard persistente (não existe). Ou de uma lista própria `fields[]` em `region-boss.js`, ~70 linhas: spawn, tick de cura, tick de lentidão, desenho no chão (`drawFloor` do chefe).
- **Problema de design:** punição passiva ("não pise"). Quem nunca pisa nunca vê o efeito, então o jogador não lê o golpe como parte da luta.

### Alternativa B (recomendada): Santuários de luar que você precisa apagar
- **Funcionamento:** 3 santuários acendem **sobre as ilhotas** (sorteadas entre as 7 maiores; duas longe do jogador, uma perto). Cada um fica aceso até 8 s e **cura a Cresselia 1,2% da vida máxima por segundo** (teto de 5% por uso, 3 santuários somam no máximo isso). O jogador **apaga** um santuário entrando e ficando 1,2 s dentro; enquanto está dentro fica **preso** (`pl.slowT` forte, sai quando a luz apaga). Apagou, a cura daquele para. É a dança: você corre até a ilhota, e a Cresselia aproveita esse tempo de lentidão para atacar de novo (por isso o golpe só entra com cooldown mais longo).
- **Visual:** círculo de luar sobre a ilhota, com os cristais da ilhotas piscando; as bolas de luz sobem para a Cresselia em fio (partículas). Ao apagar: anel menta.
- **Aviso:** fala da Cresselia (`G.Spawner.say('La luna se llena de luz')`) e a dança dela (`Charge`); os santuários nascem com um aviso de 1,4 s e a barra de cura aparece sobre o círculo.
- **Dano:** **zero direto**. O risco é o tempo preso quando a Cresselia ataca (porque `holdCast` no chefe é curto aqui, 0,5 s). Faixa de custo: ficar parado numa ilhota enquanto um Corte ou Raio vem.
- **Lago/ilhotas:** **usa as ilhotas como alvos** (a única interação do kit que dá função a elas fora da Lua Cheia). Mantém-se coerente: as ilhotas são os "pontos de luz" do lago.
- **Fases:** fase 1: 2 santuários, cura 0,8%/s, preso 0,8 s. Fase 2: 3 santuários, 1,0%/s. Fase 3: 3 santuários, 1,2%/s e **um aparece já perto do chefe** (a dança dele). O teto de cura por uso (5%) fica igual.
- **Custo:** o maior do kit junto com a Lua Cheia: hazard persistente (lista `fields[]` em `region-boss.js`, ~100 linhas), `G.CresseliaFX.islets()` (~5 linhas), cura clampada (`e.hp = Math.min(...)` com `holdFloor`), desenho no chão (dentro do `drawFloor` do FX da Cresselia, ~30 linhas). Sem alteração de servidor/banco.
- **Risco:** a cura pode ficar pequena ou grande demais; sem o harness (não cobre chefe), só ajustável jogando. Mitigação: parâmetros num bloco `DANZA = {...}` no topo do kit.

### Alternativa C: Dança em espiral (sem cura, sem prender)
- **Funcionamento:** a Cresselia dança e se desloca em espiral deixando um **rastro de zonas** de luar (7 zonas, `lugZone` encadeadas com `later` de 0,12 s) que detonam em ordem. É movimento do chefe + dano, como o `mergulho` do Rayquaza em escala menor.
- **Visual:** a Cresselia desliza sobre o lago; rastro de pétalas luminosas.
- **Dano:** `pct` 0,14 por zona, mas as zonas não se sobrepõem.
- **Custo:** baixo: só `later`, `lugZone`, deslocamento do chefe via `e.tp`/`e.dash` já existentes (a confirmar na hora de codar). **Descumpre o pedido do plano** (cura + prender); só deve ser escolhida se o dono achar B cara.

**Recomendada: B.** É a única que dá sentido a "cura" e "prender" sem virar punição passiva; cumpre o plano e ainda faz as ilhotas jogarem. Se o dono quiser reduzir custo, A é a versão enxuta e C é uma saída que muda o golpe.

---

## Ficha 4: Sonho Pesado (`sueno`), entra na fase 2

**Identidade:** é o único golpe que **dura**: nuvens que ficam no mapa e te seguem devagar, em vez de explodir. É pressão de espaço, não de reflexo.

### Alternativa A (recomendada): Nuvens de sonho perseguidoras
- **Funcionamento:** 3 nuvens (4 na fase 3) nascem ao redor da Cresselia e flutuam **devagar** (60 px/s) para o jogador. Duram 7 s. Tocar uma = dano pequeno (`frac` 0,07) + `slowPl` 2,2 s (lento). Perseguição: a cada 0,5 s a nuvem se reorienta (re-`spawn` do projétil via `later`, para não criar campo `homing` em `Projectiles`). Precisa checar se `Projectiles.spawn` já tem `homing`; se tiver, cai para ~25 linhas, senão ~45.
- **Visual:** nuvem rosa-violeta arredondada com "zzz" pixelados que sobem (partículas), mais lenta e maior (r ×1,4) que um tiro. Combina com a aura de sonho da Cresselia.
- **Aviso:** a Cresselia "boceja" (`Charge`) e as nuvens nascem translúcidas por 0,7 s (inofensivas).
- **Dano:** baixo de propósito. O perigo é o **lento**, que torna o resto do kit mortal (Corte, Aurora).
- **Lago/ilhotas:** as nuvens passam por cima da água sem problemas; **ficar nas ilhotas não protege**. O cristal 2×2 bloqueia projétil (`projectileBlock`), então vale dar uma volta por trás deles. Boa interação.
- **Fases:** fase 2: 3 nuvens, `slowPl` 1,8 s, velocidade 60. Fase 3: 4 nuvens, 2,4 s, velocidade 80 e **uma nuvem rápida** que cruza o mapa uma vez.
- **Coop:** ignorado.

### Alternativa B: Névoa de sono em zonas móveis
- **Funcionamento:** zonas de neblina (`lugZone`, r 90) que se "arrastam" em direção ao jogador: a cada 1 s uma nova zona nasce 40 px mais perto. Não precisa de campo novo.
- **Visual:** discos de névoa. Visualmente igual ao resto das zonas, mas colorido; **menos distinto**.
- **Dano:** `pct` 0,12 + lento via projétil auxiliar (zonas não têm `slow`; precisa de um campo novo `slow` em `Hazards` para ser coerente: ~6 linhas em `hazards.js`, `pl.slowT`).
- **Custo:** baixo.

### Alternativa C: Nuvens que o Koffing dissipa (ligação com a história)
- **Funcionamento:** como A, mas as nuvens têm 1 de vida e qualquer golpe do Koffing (projétil do jogador) as dissipa: a fumaça do Koffing vence o sonho. Fazer o jogador **atacar o golpe do chefe** é o que dá humor à luta (veneno x sonho).
- **Custo:** **alto**: colisão projétil-do-jogador × projétil-do-chefe não existe (`combat.js`), ou um novo `kind` de inimigo "nuvem" via `Enemies`. 80+ linhas e risco com o resto do combate. Só vale se o dono quiser essa assinatura temática.

**Recomendada: A.** Barata, legível, e o lento amarra o kit sem aumentar muito o dano.

---

## Ficha 5: Lua Cheia (`luna`), entra na fase 3

**Identidade:** é o único golpe do kit que **reescreve o mapa**: por alguns segundos o lago inteiro vira perigo e só as ilhotas contam. É a assinatura da fase 3.

### Alternativa A (recomendada): Maré de luz (só as ilhotas acesas são seguras)
- **Funcionamento:** a lua do céu cresce (overlay no `drawLight` do FX, a lua do reflexo enche) e 2,6 s depois a água **sobe de luz**: todo o lago dá dano, **exceto 3 ilhotas "acesas"** escolhidas assim: a mais próxima do jogador (para ele sempre ter uma), mais duas sorteadas entre as 7 maiores. Dano: 28% da vida máxima (`pct` 0,28, perto do teto de 32%), uma vez, no instante da detonação. Se a fase 3 está em fúria alta, vem **uma segunda onda** 1,1 s depois com **outras 2** ilhotas acesas (obrigando a correr).
- **Mecânica nova (única do kit além do hazard persistente):** um `kind` novo de Hazard, `flood`/`void`, com `safe: [{x, y, rx, ry}]` (elipses), e a regra "dano se o jogador **não** estiver em nenhuma elipse". ~25 linhas em `hazards.js` (`inside` + `draw` + `detonate`). **Cresselia também ignora o `Tiers.zoneMul`**: `o.r`/`o.w` não existem, então o escalonamento não distorce nada. Não vale emular com 40+ zonas (explode o broadcast e dá bordas feias).
- **Visual:** a água do lago escurece e pulsa em ciano; as ilhotas seguras recebem **anel de luz** pulsante e cristais acesos; as outras escurecem. Na detonação: onda de luz branca varrendo do centro, `G.Camera.kick`, `G.Game.flash`. Fico com o que o `cresselia-fx.js` já sabe fazer (lírios que acendem, aurora): só precisa de um modo "alerta" para o piso e a lua.
- **Aviso:** 2,6 s (`fw(2.6)`: na fase 3 vira ~1,5 s com speed ×1,8, **mas nunca menos que 1,8 s** porque o jogador pode estar longe; é a única exceção ao `windMin` de 0,32 s do kit, justificada por ser golpe de mapa inteiro). A Cresselia fala (`G.Spawner.say('La luna se llena')`).
- **Dano relativo:** o mais alto do kit (0,28), mas **evitável 100%** se correr no aviso.
- **Lago/ilhotas:** é o golpe que **usa o lago**: a água é o perigo, a ilhota é o refúgio. Exige expor `G.CresseliaFX.islets()` (posições em px, já calculáveis a partir de `ISLETS` × `ts`).
- **Fases:** só a fase 3. Uma vez no começo da fase (substitui a zona de `enterPhase` da fase 3 como assinatura, 2 s depois do flash) e depois a cada ~4 golpes (golpe pesado: não recebe combo). Em cooldown mínimo de 14 s.
- **Coop:** ignorado.

### Alternativa B: Lua cheia que fecha o círculo (a luz encolhe)
- **Funcionamento:** a lua ilumina **um círculo grande** (r 340) em volta de uma ilhota e, em 3 s, o resto do lago dá dano; o círculo seguro vai **diminuindo** (r 340 → 160) e se desloca para outra ilhota, obrigando a acompanhá-lo. É a mesma mecânica de `flood` com uma só área segura.
- **Visual:** foco de luz sobre a ilhota, o resto escuro; muito legível.
- **Custo:** o mesmo hazard novo; um pouco mais de lógica de movimento (~20 linhas). Mais fácil de ler que A, mas dá menos autonomia ao jogador (só 1 refúgio).

### Alternativa C: Lua cheia com pilares nas ilhotas (inverte o refúgio)
- **Funcionamento:** a lua cheia dispara pilares de luz (`psy-pillar`) **sobre as ilhotas**: o lago fica seguro e as ilhotas é que machucam. Alterna com a Maré (A): uma vez maré alta (ilhota segura), outra vez maré baixa (ilhota perigosa). Sem hazard novo: só `lugZone` nas posições das ilhotas.
- **Custo:** baixo (só `islets()` + zonas). **Perde o grande momento** de "o lago inunda"; é mais um golpe de pilares como o do Lugia.

**Recomendada: A.** Faz o que o plano pede e é o golpe que o jogador vai lembrar. B é uma versão mais fácil e C só serve de reforço barato.

---

## Rotação por fase

| Fase (vida) | Golpes | Ordem | Cooldown base | Combo depois do golpe principal |
|---|---|---|---|---|
| **1** (100–70%) | `corte`, `aurora`, `danza` | Fixa e didática: `corte`, `aurora`, `corte`, `danza` (repete) | 2,6 s | nenhum |
| **2** (70–35%) | `corte`, `aurora`, `danza`, `sueno` | Bolsa embaralhada sem repetir o último (`bagPick`); `sueno` entra de cara no 1º golpe da fase para anunciar a mudança | 1,9 s | 35% de um `corte` curto (3 luas) ou um feixe único de `aurora`, depois de 0,9 s |
| **3** (35–0%) | `corte`, `aurora`, `danza`, `sueno`, `luna` | Bolsa embaralhada; `luna` abre a fase (2 s depois do flash de `enterPhase`) e volta a cada ~4 golpes | 1,4 s | 70% de combo curto (`corte` ou `aurora`); `luna` e `danza` são pesados e não recebem combo |

Os cooldowns da Cresselia são mais lentos que os do Lugia (2,3/1,6/1,15) porque cada golpe dela dura mais (aviso longo, campo persistente, nuvens ficando).

### O que muda na fúria (tabela `LUG_FURY`, já aplicada pelo código)
- **Fase 2 (fúria I):** área ×1,25, avisos mais curtos (×1/1,35), projéteis ×1,35, dano +2%. Entra a barreira de `enterPhase` (`barrierT = 4`, a Cresselia recebe só 40% do dano por 4 s) e a fala "El lago se enciende de luz lunar" já existe.
- **Fase 3 (fúria II):** área ×1,5, avisos ×1,8 mais rápidos (mínimo 0,32 s), projéteis ×1,75, dano +4%, música `lugiaRage`, e `enterPhase` limpa os Hazards e solta uma zona grande (a `luna` pode substituí-la).
- Efeitos por golpe: ver "Fases" de cada ficha. Regra geral: a fase 3 cruza duas versões do mesmo golpe (duas varreduras, dois leques), a fase 2 acrescenta um segundo elemento (segunda mira, segundo vão).

---

## Tabela-resumo

| Golpe | Fase de entrada | Recomendada | Dano (% vida máx., F1/F2/F3) | Custo de código | Campo/kind novo |
|---|---|---|---|---|---|
| Corte Lunar (`corte`) | 1 | A: leque que ricocheteia | frac 0,11 / 0,12 / 0,13 por lua | baixo (~50 linhas em `region-boss.js`) | nenhum |
| Raio de Aurora (`aurora`) | 1 | A: varredura em arco de fitas | pct 0,17 / 0,19 / 0,21 por feixe | baixo (~40 linhas, reaproveita `lugBeam`) | nenhum |
| Dança Lunar (`danza`) | 1 | B: santuários que se apagam | 0 direto; cura do chefe ≤5% por uso | alto (~100 linhas + `islets()`) | hazard persistente (`fields[]` local em `region-boss.js`) |
| Sonho Pesado (`sueno`) | 2 | A: nuvens perseguidoras | frac 0,07 + lento 1,8–2,4 s | médio (~25–45 linhas) | talvez `homing` em `Projectiles` (se não existir, `later`) |
| Lua Cheia (`luna`) | 3 | A: maré de luz | pct 0,28 (evitável) | alto (~25 linhas em `hazards.js` + FX da lua/lago + `islets()`) | `kind: 'flood'` com `safe` em `hazards.js` |

**Ordem de implementação sugerida (para a fase D):** 1) `corte` e `aurora` (baratos, já jogáveis, rotação fase 1 funcionando), 2) `sueno`, 3) `danza` e `luna` (dependem de `islets()` e dos campos novos).

## Riscos e interação entre golpes
- `sueno` + `aurora`/`corte` somam lento + dano: o lento está só em 1,8–2,4 s e nunca durante um `luna` (`luna` não se encadeia com `sueno` ativo, e esvazia as nuvens ao detonar).
- `danza` B prende o jogador numa ilhota: nenhum combo pode sair logo depois dela (marcar como pesado). Se a Cresselia lançar `aurora` com o jogador preso, o vão tem de ser alcançável: usar `lead` e ampliar o vão (+25%) enquanto houver santuário aceso.
- Cura da Cresselia nunca ultrapassa o teto da fase e nunca ocorre durante `barrierT`.
- Os cristais 2×2 bloqueiam projétil mas não beam/zona: já está certo para dar variedade (abrigo do Corte e do Sonho, não da Aurora, nem da Lua).
- Nada disso toca servidor, banco, custos ou Firebase.

## Decisões que precisam do dono
1. **Portões de fase:** 66,7/33,3 (padrão do código, igual Lugia) ou 70/35 do plano (`e.gates`)?
2. **Alternativa de cada golpe:** Corte A, Aurora A, Dança B (ou A, mais barata), Sonho A, Lua A. Confirmar ou trocar.
3. **Dança Lunar:** aceitar o custo do hazard persistente (B) ou trocar por A/C?
4. **Lua Cheia:** aceitar o `kind: 'flood'` novo em `hazards.js` e a exceção ao aviso mínimo (1,8 s)?
5. **Sonho Pesado:** nuvens só com lentidão (A) ou querer a ideia do Koffing dissipar as nuvens (C, custo alto)?
6. **Teto de dano da Lua Cheia (28%):** aceitável para uma run curta de evento, ou prefere um dano menor e mais perdão?
