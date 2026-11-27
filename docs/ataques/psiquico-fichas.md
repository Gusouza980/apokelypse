# Psíquico (`psychic`): fichas de ataque, fase 1

Pipeline `pokesurvivor-ataques`. Modo: **Novo / reformulação** (visual, funcionamento, balanceamento e evoluções do nível 5 que mudam o comportamento), no padrão de Planta, Fantasma, Voador, Fada (`docs/ataques/fada-fichas.md`) e Terra (`docs/ataques-terra-ficha.md`).
**Objetivo do dono para este tipo: sinergias.** Por isso o documento abre com um fio do tipo (regra de dano ligada ao estado Confusão) e fecha os golpes em 3 conjuntos nomeados.
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo estão em **espanhol** (chave i18n); o nome PT-BR ao lado é o que `lang-pt.js` mostra (nome oficial em inglês). `tms.js` não é tocado.

---

## Fase 0: briefing

**O que existe** (`js/data/moves/psychic.js`): 6 golpes de dano e 2 buffs. `confusion` é o golpe inicial de todo Pokémon com Psíquico como tipo principal (`START.psychic`, `moves.js:620`). **O tipo não tem código próprio**: não há `combat-psychic.js` nem `vfx-psychic.js`, e `combat.js` não tem um único ramo `psychic` (nasce direto, como Fada, Terra e Dragão). Todas as formas visuais são `ring` emprestado (`vfx.js:940-1006`).

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `confusion` | projectile (homing 2,0) | 22,4 (0,70) | 184 (1,41) | 780 (**3,24 ▲**) | Inicial. Fraco no começo; o evo sobe demais pela regra genérica do `projectile` (+2 proj., +2 perfuração) |
| `psybeam` | beam | 22,8 (0,72) | 86 (0,66) | 245 (1,02) | Raio reto genérico. Fraco no meio da curva |
| `psychic` | nova | 92 (**2,89 ▲**) | 287 (**2,20 ▲**) | 598 (**2,48 ▲**) | O pior outlier do tipo. Parte é vício do modelo (todo `nova` sai ▲), mas 12 projéteis teleguiados é muito |
| `psycho-cut` | boomerang | 26,0 (0,81) | 60 (**0,46 ▼**) | 119 (0,49 ▼) | O modelo **ignora `count`** no boomerang (`hits = 2` fixo), então o ▼ é em parte falso: na prática o golpe dá 2 lâminas |
| `extrasensory` | shove | 36,2 (1,13) | 118 (0,91) | 217 (0,90) | Saudável, é o «botão de pânico» (igual a Voz Cautivadora, Remolino) |
| `mist-ball` | homing (slow 0,3) | 23,6 (0,74) | 128 (0,98) | 461 (**1,91 ▲**) | O nv5 dá o salto do `homing` genérico (+1 proj.), e o evo sobe demais |
| `calm-mind` | buff | – | – | – | +10 % ATQ esp. e +5 % DEF por acúmulo (×5) |
| `cosmic-power` | buff | – | – | – | +9 % DEF por acúmulo (×5) |

(Score do harness `node tools/balance/ataques_balance.js --type psychic`: média geométrica de DPS em alvo único e em área; entre parênteses, a razão sobre a mediana global **nv1 31,9 · nv5 130,3 · evo 241,0**. O evo não aparece na tabela do harness; calculei com `--move <id>`. Não há burn, splash, stun nem crit em nenhum golpe do tipo; `extrasensory` tem `knock` e `mist-ball` tem `slow`, que o modelo não conta.)

**O estado do tipo está desligado.** `conf` «Confusión» (`type-status.js`, `BY_TYPE.psychic`): cap 6, 3,5 s, imune Psíquico. Todo acerto psíquico soma 1 acúmulo, e o **único efeito** é `confOff` (`type-status.js:204`, usado em `enemy.js:741`): o inimigo desvia o passo por `0,25 + 0,08·acúmulos` rad a cada 0,35 s. Nenhuma regra de dano o lê e nenhum golpe o escolhe (não existe `conf: n` por golpe, como Terra tem `root: n`). É o estado mais fraco do jogo; o desvio de passo mal se nota em horda.

**Por que falta identidade:** os seis golpes são o `kind` puro, `evoMods` está vazio (todos evoluem pela regra do `kind`), e não há papel que os faça jogar juntos. Papéis ausentes: zona de controle, mobilidade, detonação, satélite que cresce, cadeia. Os dois buffs são só stats genéricos.

**Restrição de slots que muda o desenho dos conjuntos:** o Pokémon começa com **2 slots de ataque e 2 de buff** (`player.js:84-85`: `maxDmg = 2 + slotsDmg`, `maxBuf = 2 + slotsBuf`; o upgrade `slotsDmg` vai até +4). Um conjunto «de 4 golpes» é, no começo, **2 de dano + 2 buffs**. Os dois buffs de Psíquico precisam, portanto, valer o slot: hoje são só stats; na proposta passam a escalar o fio.

**Código:** não há bloco para migrar. Tudo o que for por id ou por campo novo nasce em `js/systems/combat-psychic.js`, registrado com `G.Combat.register` como `combat-fairy.js`/`combat-ground.js`. O `combat.js` ganha só chamadas `m.campo && X.fn(...)`. Os ganchos genéricos já prontos servem: `pending` com `kind: 'x'`, `fieldTick`, `hit(...)`, `spotFor`, `blast`, `meteors()` com `fall`/`aimed` (Fuerza Lunar), `curl` do projétil (Viento Feérico), `pl.invuln` (Excavar). A primitiva `terrain` de Terra é **local** a `combat-ground.js` (não está em `X` nem em `ctx`): o Psíquico ou copia o pedaço de que precisa ou ela sobe para o `ctx` (decisão 6).

**VFX** (`js/entities/vfx-psychic.js`, carregado depois de `vfx-fairy.js`/`vfx-ground.js`). Paleta `psychic` atual (`#5e0a3a … #ffe8f3`) serve; vale uma variante `mind` (violeta-rosa com branco quente) para o estado de Desvarío. Formas novas:
- `SHAPES.mwave`: onda mental, 2 arcos concêntricos que pulsam (3 frames). Serve para Confusión e os anéis de Paranormal.
- `SHAPES.eye`: olho psíquico (Premonición, marca no chão e sobre o inimigo; 2 frames, pisca).
- `SHAPES.mblade`: lâmina psíquica fina, rosa a branco-quente (Psicocorte).
- `SHAPES.morb`: esfera com anel e brilho (Poder Reserva, Bola Neblina evoluída).
- `FX.confSpiral`: espiral de 3–6 estrelinhas sobre a cabeça do inimigo, uma por acúmulo (hoje o estado usa só o ícone padrão). No cap, vira halo vermelho-violeta pulsando (Desvarío).
- `FX.mindLink` (fio de energia entre dois inimigos, com anel nas pontas), `FX.eyeMark`, `FX.futureStrike` (coluna rosa-branca que cai e anel), `FX.mistField` (névoa no chão), `FX.rewarp` (distorção em anel para o Teletransporte e o Espacio Raro, **sem** `ctx.filter`; só anéis e cópias de sprite), `FX.desvario` (anel que estala entre inimigos que se chocam).

---

## Fio do tipo: «Mente Quebrada» (Confusión → Resonancia → Cosecha → Desvarío)

Mesmo desenho do Anclado em Terra (`groundMul`) e da Herida em Dragão, com duas peças a mais para o Psíquico ser um tipo de **semear e colher**, não só de acumular bônus.

**1. Semear.** Campo novo `conf: n` por golpe = acúmulos de Confusión por acerto (padrão 1, via `statusK`, como `root: n`). `conf: 0` marca um golpe que **não** semeia (os detonadores).

**2. Resonancia (regra passiva).** `G.TypeStatus.psychicMul(e, k)` = `1 + 0,04 · k · acúmulos` (k = `mindK` do golpe, padrão 1; nos golpes «mentais» pesados, 2). Máximo ×1,24 (normal) e ×1,48 (`mindK: 2`). Entra em `dressHit` (`combat.js:218`) ao lado de `groundMul` e `dragonMul`, só para `m.type === 'psychic'`. Cor de dano rosa-claro (`#ff9fcf`) quando passa de ×1,15. É deliberadamente **menor que a de Terra** (×1,30/×1,60), porque este tipo tem mais duas peças. O acúmulo do próprio golpe entra *depois* do dano (`onHit` roda depois de `dressHit`), então o primeiro golpe não se beneficia.

**3. Cosecha (consumir).** Campo novo `reap: n`: ao acertar, o golpe **gasta até `n` acúmulos** do inimigo e dá `+12 %` de dano por acúmulo gasto (além da Resonancia, que lê o valor antes de gastar). Detonadores usam `reap` e `conf: 0`. É a escolha do tipo: manter o acúmulo (bônus passivo em tudo) ou gastá-lo (pico). Gasto no `hit()` antes do `onHit`.

**4. Desvarío (o teto).** Quando o acúmulo **chega** a 6 (a mesma transição que o `para` usa para aturdir, `type-status.js:103`), o inimigo entra em Desvarío por **2 s** (campo `desvT`, só no anfitrião):
- anda **sem rumo** (o `confOff` passa a sortear a direção inteira a cada 0,3 s, em vez de ±0,73 rad);
- a cada 0,6 s (3 estalos, o primeiro na hora) **bate nos inimigos a ≤ 44 px**: dano = 50 % do golpe que fechou o cap (mín. 4), tipo psíquico, creditado ao jogador, e `+1` Confusión em cada vizinho (o `hit()` já semeia sozinho);
- **reação em cadeia permitida, com teto:** um vizinho que chega a 6 por contágio também entra em Desvarío, mas no máximo **4 Desvaríos ativos por jogador** e **5 s de carência por inimigo** depois que o dele acaba;
- **chefes e elites:** não perdem o rumo, mas levam **um estalo** ao chegar a 6 (dano ×1,0 do golpe que fechou, carência 6 s). Continuam recebendo a Resonancia.
- No cooperativo o cliente só precisa ver o bit `conf` no máximo para desenhar o halo (`FX.desvario`); a simulação (movimento e estalos) é do anfitrião. Sem código de rede novo.

**5. Buffs que escalam o fio** (os dois slots de buff de Psíquico passam a valer):
- **Paz Mental**: mantém +ATQ esp./+DEF e soma `+0,2 acúmulo de Confusión por golpe` por acúmulo do buff (5 acúmulos = +1 por golpe em média; sorteio no anfitrião). É a fonte de *velocidade de semeadura*.
- **Masa Cósmica**: mantém +DEF e soma, por acúmulo, `+0,10 ao mindK` (5 = +0,5, ou seja, Resonancia 0,04 → 0,06) e `+0,3 s` de duração da Confusión (5 = +1,5 s, de 3,5 para 5 s). É a fonte de *profundidade* (o bônus e o tempo que ele dura).
- Precedente de código: `rootAdd` do Chapoteo Lodo (Terra) lê o buff pelo jogador.

**6. Melhoria nova `syn_mind` «Mente abierta»** (`synW: 6`, `noTier`, máx. 2; `affects: ['conf']`, a tag já existe em `TAG_ORDER` e `moves.js:706`): «La Confusión y el Desvarío duran 1 s más y el Desvarío pega un 30 % más.» (por nível). Serve como condição de evolução do Psicocorte e do Psicochoque. Falta a entrada em `NEED_NAME` (`moves.js`).

**Tabela de papéis** (S semeia · D detona · C controle · M móvel · B suporte):

| golpe | papel | `conf` | `reap` | `mindK` |
|---|---|---|---|---|
| Confusión | S (linha) | 1 | – | 1 |
| Bola Neblina | S + C (névoa) | 1 + 1/0,5 s na névoa | evo: 3 | 1 |
| Paranormal | S (equaliza a horda) | iguala à média + 1 | evo: 2 | 1 |
| Psicochoque | S (cadeia, passa o estado) | copia −1 por salto | – | 1 |
| Espacio Raro | S + C (zona) | 1/0,8 s (até 4) | evo: 3 | 1 |
| Psicorrayo | S + foco | 1 | – | 1 |
| Psicocorte | S (ida) + D (volta) | 1 | 3 (volta) | 1 |
| Psíquico | D (área) | 0 | 2 | 1 |
| Premonición | D (golpe único) | 1 ao marcar | 6 | **2** |
| Poder Reserva | satélite que cresce | 1 por 0,5 s por orbe | evo: 3 | 1 |
| Teletransporte | M + armadilha | 2 no eco | – | 1 |
| Paz Mental / Masa Cósmica | B | – | – | – |

**Riscos do fio** (valem para todas as fichas):
- **Pico de dano.** Premonición no cap com Masa Cósmica cheia chega a ×2,5–2,8 (Resonancia ×1,6 e Cosecha ×1,72). É o pico desenhado, mas pede teste real; o plano B é `mindK: 1` (×2,13). O modelo analítico **não vê nada disso**.
- **Desvarío em cadeia** é a parte mais cara em CPU: no máximo 4 ativos, cada um com uma consulta `foes()` a cada 0,6 s (barato) e nada por frame além do desvio de passo que já existe.
- **Psíquico vs. Sombrio/Psíquico:** inimigos Psíquico são imunes à Confusión (`immune: ['psychic']` já existe), logo `psychicMul = 1` neles, o que é coerente. Contra Sombrio a tabela de tipos já zera.
- **Mistura de tipos:** Fada/Psíquico (Gardevoir etc.) soma Debilitado e Confusión, defesa e dano. Terra/Psíquico soma Anclado (inimigo preso que desvaria sem poder andar: o Desvarío vira só estalo). Ambos são casos para o teste, não para bloquear.
- **Cooperativo (`ghost`):** tudo o que muda dano, estado ou posição de inimigo fica atrás de `!C.ghost`; o fantasma repete só o desenho. O Teletransporte **não** move o jogador no fantasma.

---

## Conjuntos

Cada conjunto lista a interação concreta. Como o começo é **2 de dano + 2 buffs**, os três funcionam no núcleo mínimo (dois golpes de dano e os dois buffs de Psíquico, ou um deles) e crescem com `slotsDmg`.

### Conjunto 1 · «Cosecha Mental» (alvo único e chefes): Confusión + Premonición + Paz Mental + Masa Cósmica
- **Confusión semeia na linha:** a onda atravessa 2 inimigos e soma 1 por acerto; com Paz Mental cheia (+1 em média) e `cd 0,55 → 0,44` o alvo chega a 6 em ~1,5–2 s.
- **Premonición escolhe sozinha o inimigo mais confuso**, marca (+1) e cai 1,4 s depois **onde ele vai estar** (mira adiantada). No impacto lê Resonancia (×1,24, ×1,48 com `mindK 2`) e **colhe os 6 acúmulos** (×1,72): ~165 de dano num golpe de base 60 (estimativa, sem Masa Cósmica ~ ×2,13 → 128).
- **Masa Cósmica** segura os acúmulos 1,5 s mais, o que cobre o atraso da Premonición, e sobe o `mindK` (a Cosecha rende mais).
- Depois da colheita o alvo volta a 0 e Confusión recomeça o ciclo; o ritmo natural são ~3,2 s.
- **Sem a Confusión**, Premonición cai a um meteoro lento de 60 (nv1 34 de score, 1,08×): funciona, mas sem o pico. **Sem Premonición**, Confusión é um semeador de DPS ~0,9×. A graça é a dependência dos dois.
- Variante com 3.º slot: + Psicocorte (a lâmina de volta também colhe; compete com a Premonição pelos acúmulos, e por isso é escolha do jogador, não bônus).

### Conjunto 2 · «Reacción en Cadena» (horda): Paranormal + Psíquico + Psicochoque (+ Paz Mental)
- **Paranormal** empurra pouco (knock 280 e `spread`), **iguala** a Confusión de todos os atingidos à média do grupo (+1) e, evoluído, **puxa de volta** (`pullBack`): a horda fica compacta.
- **Psicochoque** salta na horda **passando o estado** (cada salto copia o acúmulo do anterior −1). Em 3 saltos três inimigos ficam perto do cap.
- Quem chega a 6 entra em **Desvarío**: com a horda compactada pelo Paranormal, o estalo (44 px) acerta vários e **semeia mais**, o que fecha o laço. O teto de 4 Desvaríos simultâneos segura o exagero.
- **Psíquico** colhe (`reap 2` por projétil, `conf: 0`): cada projétil que cai em quem está a 4–6 acúmulos dá ×1,3–×1,5 por acerto.
- Fraqueza: pouco dano em alvo único (os três são ▲▼ do modelo em horda, ~0,9 em alvo único). Funciona pior contra chefe e elite (sem o desvio de passo).
- Precisa de **3 slots de dano** (1 upgrade `slotsDmg`); com 2 slots, use Paranormal + Psicochoque e deixe o Psíquico de fora.

### Conjunto 3 · «Torre Mental» (defensivo, pé no chão): Poder Reserva + Espacio Raro + Paz Mental + Masa Cósmica
- **Os dois buffs são o motor.** Poder Reserva ganha +1 orbe a cada 5 acúmulos e +4 % de dano por acúmulo, até 10 acúmulos; com os dois buffs cheios chega a 5 orbes e ×1,4. Sem os buffs é fraco (0,35× no nv1). Por isso, **é o único conjunto que obriga a usar os dois slots de buff**.
- **Espacio Raro** planta a zona onde está o grupo: lentidão de 40 %, soma +1 Confusión a cada 0,8 s (até 4) e **congela o relógio** do estado enquanto o inimigo está dentro. Os orbes giram em volta do jogador, no centro da zona.
- Quem tem 4 acúmulos dentro da zona recebe a Resonancia ×1,16 em todos os golpes psíquicos (×1,24 com `mindK` da Masa Cósmica), e qualquer outro golpe que passe de 4 a 6 dispara o Desvarío.
- É o conjunto «fica e aguenta»: +45 % DEF da Masa Cósmica e +25 % da Paz Mental, a zona lenta quem chega perto. Não tem fuga; o 3.º slot natural é o **Teletransporte** (deixa o eco que atrai e semeia na hora da fuga).

---

## Fichas

### Confusion (`confusion`, ES «Confusión»): Psíquico, modo Funcionamento + Balanceamento + Visual
Hoje: `projectile` homing 2,0, 1 projétil, dmg 13, cd 0,58, sem perfuração. nv1 22,4 (0,70×), nv5 184 (1,41×), evo 780 (**3,24× ▲**).
Problema / oportunidade: é o golpe inicial e hoje não faz nada do que o tipo promete (a Confusión é um efeito colateral que ninguém vê). O evo explode pela regra genérica do `projectile`. Parece com Bola Neblina (os dois são projéteis teleguiados, um mais lento).

Fantasia: uma onda mental que ondula pelo ar, atravessa e deixa a cabeça dos inimigos rodando.

Alternativas
  A (recomendada): **onda sinuosa que atravessa e semeia.** O projétil faz zigue-zague suave (`weave`), perfura 1 inimigo e cada acerto soma `conf: 1`. Homing fraco (1,2), só para corrigir. É a fonte de Confusión da linha.
      Visual: forma nova `mwave` (2 arcos concêntricos que pulsam) com cauda de 3 anéis menores; no acerto, `FX.confSpiral` sobe sobre o inimigo (1 estrelinha por acúmulo).
      Evolução (nv5): **«onda que se parte»**: ×1,4 dano, +1 onda e, ao tocar um inimigo com **3 ou mais** acúmulos, a onda se **divide em duas ondinhas** (50 % do dano) que perseguem outros alvos (1 divisão por onda; as filhas não se dividem).
      `evoMods`: `{ t: '×1,4 daño, +1 onda y, al tocar a un enemigo con 3 o más de Confusión, la onda se parte en dos ondas pequeñas que persiguen a otros enemigos', m: { dmg: 1.4, count: 1, split: 2 } }`
      Melhoria associada: «Andanada» (`shots`, o `projectile` tem a tag). Condição de evolução fica `cd`.
      Números iniciais: dmg 13 → **11**, cd 0,58 → **0,55**, speed 250, count 1, pierce **1**, life 2,0, size 8, homing 1,2, `weave: 1`, `conf: 1`. Escada nova `wavelet` (+1 onda / +40 % dano / −20 % recarga / +1 onda, **sem** a perfuração extra, que é o que infla o nv5 hoje) → nv1 28,3 (**0,89×**), nv5 148,5 (**1,14×**), evo 277 (**1,15×**) + divisão (não modelada, ~+15 %). Alta confiança no modelo.
      `desc`: «Una onda mental que zigzaguea, atraviesa al enemigo y lo deja confuso.»
      Custo: baixo. Reusa `projectile`. Campo `weave` em `projectile.js` (inverter o `curl` do Viento Feérico a cada 0,35 s; ~6 linhas), campo `conf` lido em `TypeStatus.onHit` (como `root`), `split` em `combat-psychic.js` por `onHit` do projétil. Escada `wavelet` em `LADDERS`. Forma `mwave` e `FX.confSpiral` em `vfx-psychic.js`.
      Riscos: a divisão com perfuração não pode entrar em laço (marca `_sp` na onda e nas filhas; teto de 8 ondas vivas por jogador). No cooperativo o fantasma repete o zigue-zague (`weave` é determinístico) sem efeito. Mudar o inicial de 22,4 para 28,3 é aumento no nv1; o nv5 cai de 1,41 para 1,14.
  B: **onda expansiva.** Projétil lento que cresce em voo e estoura num anel de 48 px (`blast`) semeando todos. Mais área, menos precisão; repete a Bomba Germen/Bomba Lodo (`seedbomb`).
  C: **só balanceamento e visual.** `conf: 2` por acerto, sem perfuração, evolução própria `{ dmg: 1.5, count: 2 }`. Custo quase zero, sem identidade nova.

Pergunta ao dono: o inicial pode ganhar +25 % no nv1 e perder no nv5 (o modelo põe o `projectile` evoluído em 3×, o que é vício da regra genérica)?

---

### Mist Ball (`mist-ball`, ES «Bola Neblina»): Psíquico, modo Funcionamento + Balanceamento + Visual
Hoje: `homing` (5), dmg 13, cd 0,55, `slow 0,3`. nv1 23,6 (0,74×), nv5 128 (0,98×), evo 461 (**1,91× ▲**).
Problema / oportunidade: dois golpes teleguiados (com Confusión) pisam no mesmo papel; Bola Neblina só tem um slow. Evo alto pela regra genérica do `homing`.

Fantasia: uma bola de bruma que persegue o inimigo e deixa uma névoa onde bate.

Alternativas
  A (recomendada): **bruma que fica.** A bola persegue e, ao acertar, **deixa uma névoa** (raio 40, 2 s) onde frena 35 % e soma `+1 Confusión` a cada 0,5 s a quem está dentro, com um dano pequeno por pulso. Vira a «semeadora de zona» do tipo: o que Confusión faz em linha, a névoa faz em área pequena.
      Visual: bola `morb` pequena com cauda de neblina (o `wisp` que já existe); a névoa é `FX.mistField` (elipse cinza-violeta no chão, 4–5 fiapos subindo).
      Evolução (nv5): **«bruma que colapsa»**: ×1,5 dano, +1 bola, a névoa dura 1,5× e, ao acabar, **implode**: puxa os inimigos 40 px para o centro e estoura com `reap: 3` (+12 % por acúmulo gasto).
      `evoMods`: `{ t: '×1,5 daño, +1 bola y la niebla dura más y, al disiparse, implosiona: atrae a los enemigos y revienta gastando su Confusión', m: { dmg: 1.5, count: 1, mistDur: 1.5, mistCollapse: 1 } }`
      Melhoria associada: nenhuma nova. Condição de evolução: `area` (hoje `cd`, que três golpes do tipo repetem).
      Números iniciais: dmg 13 → **14**, cd 0,55 → **0,65**, speed 270, homing 5, slow 0,3, `mist: 1` (raio 40, dur 2, `conf` 1 por 0,5 s, tick dmg 3), escada `homing` → nv1 21,5 (**0,67×**), nv5 116,6 (**0,89×**), evo 262 (**1,09×**). O que o harness não vê: o slow, a névoa (+25–40 % em horda) e a implosão. Alta confiança no projétil, **baixa** na névoa.
      `desc`: «Una bola de bruma que persigue al enemigo, lo frena y deja una niebla que sigue confundiendo.»
      Custo: médio. Reusa `homing`. A névoa é um campo próprio (`fields.push({ kind: 'mist', ... })` com `fieldTick`), teto de 6 por jogador (a mais velha some), desenho barato. `mistCollapse` por `pending`. `FX.mistField` e `morb` em `vfx-psychic.js`.
      Riscos: a névoa com a Zona de Espacio Raro pode empilhar semeadura. O teto de 4 acúmulos por ticks (a névoa semeia só até 4) segura. No fantasma, a névoa se desenha sem estado.
  B: **bola que marca.** Em vez da névoa, a bola deixa uma **marca** de 3 s que dá +30 % dano ao próximo golpe psíquico que acerte o alvo (e some). Mais barato e mais legível, mas briga com a Cosecha.
  C: **só números:** dmg 14, cd 0,65, evo própria `{ dmg: 1.6, count: 1 }` (corta o salto do `homing`).

---

### Psychic (`psychic`, ES «Psíquico»): Psíquico, modo Funcionamento + Balanceamento + Visual
Hoje: `nova`, 12 projéteis teleguiados (homing 1,0), dmg 10, cd 1,35, perfuração 1. nv1 92 (**2,89× ▲**), nv5 287 (**2,20× ▲**), evo 598 (**2,48× ▲**).
Problema / oportunidade: o maior outlier do tipo (parte vício do modelo, parte real: 12 projéteis que perseguem). É o mesmo anel radial de Viento Feérico, Pulso Umbrío e Disparo Lodo.

Fantasia: a mente estoura e a força psíquica acerta tudo ao redor, sobretudo quem já está fraco da cabeça.

Alternativas
  A (recomendada): **a nova que colhe.** 8 projéteis (não 12), sem perfuração, `conf: 0` e `reap: 2`: cada projétil que acerta **gasta até 2 acúmulos** e dá +12 % por acúmulo gasto. Quem está no cap leva ×1,3 por projétil e mais Resonancia. É o detonador de área do tipo e só rende de verdade com um semeador junto.
      Visual: projéteis `morb` em anel que abre; ao colher, `FX.confSpiral` desfaz a espiral do inimigo (estrelinhas sobem e somem) e o número de dano sai rosa claro.
      Evolução (nv5): **«fuerza vasta»**: ×1,5 dano, +4 projéteis, e os projéteis **ficam girando 0,6 s em volta do Pokémon** antes de sair e **buscam o inimigo com mais Confusión** (a mira prefere acúmulos a distância).
      `evoMods`: `{ t: '×1,5 daño, +4 proyectiles que giran un momento a tu alrededor y salen contra los enemigos con más Confusión', m: { dmg: 1.5, count: 4, spiral: 0.6, focus: 1 } }`
      Melhoria associada: «Andanada» (`nova` tem a tag `projectile`). Condição de evolução fica `mag`.
      Números iniciais: dmg 10, **count 8**, cd 1,35 → **1,5**, pierce 0, homing 1,0, `reap: 2`, `conf: 0`. Escada nova `mindnova` (+2 proj. / +40 % dano / −20 % recarga / +2 proj., sem perfuração) → nv1 32,0 (**1,00×**), nv5 102,9 (**0,79×**), evo 237,6 (**0,99×**). Com Resonancia/Cosecha o rendimento real num alvo confuso é +30–60 %, e o harness não vê. ⚠ Todo `nova` sai inflado no modelo; mesmo assim, 8 projéteis sem perfuração derrubam o outlier.
      `desc`: «Estalla en todas direcciones y busca enemigos. Gasta la Confusión de los que golpea para pegar mucho más fuerte.»
      Custo: médio. Reusa `nova`. `reap` e `conf: 0` em `hit()` (genéricos, servem a vários golpes). `spiral` (projétil que fica orbitando e sai) e `focus` (mira por acúmulo) em `combat-psychic.js`/`projectile.js`. Escada `mindnova` em `LADDERS`.
      Riscos: a nova **perde** a identidade de «gira tudo e acerta» no nv1 (de 92 para 32). É a maior queda de DPS do tipo, intencional. No fantasma, os projéteis se veem sem efeito. Sem semeador, o golpe fica em ~0,8×: a ficha deixa claro que ele pede companhia.
  B: **nova em dois anéis.** 2.º anel 0,35 s depois (girado meio passo), `reap 1` em cada um. Cobre melhor o buraco entre as linhas, mas é mais projéteis vivos.
  C: **só balanceamento:** count 8, sem perfuração, sem `reap`, evolução própria `{ dmg: 1.5, count: 4 }` → mesmos números. Custo quase zero, mantém o anel genérico.

---

### Psybeam (`psybeam`, ES «Psicorrayo»): Psíquico, modo Funcionamento + Balanceamento
Hoje: `beam`, raio 215, largura 40, dmg 17, cd 1,15. nv1 22,8 (0,72×), nv5 86 (0,66×), evo 245 (1,02×).
Problema / oportunidade: raio reto que mira o mais próximo; sem nada de «psíquico». Fraco no meio.

Fantasia: um raio de mente que vai atrás de quem está mais perturbado.

Alternativas
  A (recomendada): **raio-foco.** Em vez do inimigo mais próximo, mira o **mais confuso** dentro do alcance (empate: o mais próximo). Atravessa tudo e soma `conf: 1` em cada um. Assim o tipo ganha uma peça que **escolhe alvos**: o raio atravessa o grupo na direção do que está mais perto do cap.
      Visual: o raio `ring` atual muda para uma faixa com anéis `mwave` correndo ao longo, e um olho `eye` piscando na ponta quando o alvo-foco tem 4+ acúmulos.
      Evolução (nv5): **«rayo reflejado»**: ×1,6 dano, +30 % de largura e +15 % de alcance; **se o raio toca um inimigo em Desvarío, ricocheteia** num segundo segmento (60 %) até o inimigo mais próximo dele que ainda não foi atingido.
      `evoMods`: `{ t: '×1,6 daño, rayo un 30% más ancho y largo; si toca a un enemigo en Desvarío, rebota hacia el más cercano con el 60% del daño', m: { dmg: 1.6, width: 1.3, radius: 1.15, bounceDesv: 1 } }`
      Melhoria associada: nenhuma. Condição de evolução fica `atk` (Premonición deixa de ser nome de evolução e passa a ser golpe, ver `evo` na decisão 7).
      Números iniciais: dmg 17 → **20**, cd 1,15, radius 215, width 40, `focus: 1`, `conf: 1` → nv1 26,9 (**0,84×**), nv5 101 (**0,78×**), evo 198 (**0,82×**). O harness não vê a escolha de alvo nem o ricochete; é um golpe de 0,8× que o resto do conjunto torna melhor.
      `desc`: «Un rayo ancho que apunta al enemigo más confuso y confunde a todos los que atraviesa.»
      Custo: baixo. Reusa `beam`. A mira por foco é uma função `X.mostMind(pl, R)` que o `beam()` chama antes de usar `pl.aim` (se `m.focus`). Ricochete: segundo `beam` curto em `combat-psychic.js`. Forma de rayo em `vfx-psychic.js`.
      Riscos: a mira «mais confuso» pode ignorar o inimigo que mais ameaça o jogador (mira longe). Limite a escolha a 120° da direção da mira do jogador. Em modo de mira manual (`aim: manual`), o foco é desligado.
  B: **leque.** 3 raios finos em ±0,35 rad (⅓ do dano cada). Mais cobertura, menos Confusión por inimigo. Parecido com Aire Afilado de Voador.
  C: **só números:** dmg 20 e evolução própria `{ dmg: 1.7, width: 1.35 }`.

---

### Psycho Cut (`psycho-cut`, ES «Psicocorte»): Psíquico, modo Funcionamento + Balanceamento + Visual
Hoje: `boomerang`, físico, 2 lâminas, dmg 9, raio 200, cd 0,8. nv1 26 (0,81×), nv5 60 (**0,46× ▼**), evo 119 (0,49× ▼). **O modelo ignora `count`**: o ▼ é parcialmente falso, mas o golpe também é fraco no nv5 de verdade (a escada +1 bumerán e +45 % some em horda).
Problema / oportunidade: é a lâmina de dois tempos (ida e volta) e o jogo não aproveita isso.

Fantasia: lâminas de mente que cortam na ida e voltam mais afiadas.

Alternativas
  A (recomendada): **ida semeia, volta colhe.** Na **ida**: `conf: 1`, dano normal. Na **volta**: `reap: 3` (gasta até 3 acúmulos, +12 % cada) e dano ×1,3. Dois tempos, dois papéis, num golpe só.
      Visual: lâmina `mblade` rosa na ida, **branco-quente** depois do ponto de retorno (o jogador vê a virada) e `FX.confSpiral` encolhendo no corte de volta.
      Evolução (nv5): **«corte residual»**: ×1,5 dano, +1 lâmina e o caminho de **volta** deixa uma linha cortante por 1 s (largura 24) que soma `+1 Confusión` por 0,5 s e frena 20 % a quem a cruza.
      `evoMods`: `{ t: '×1,5 daño, +1 cuchilla y el camino de vuelta deja un corte residual que confunde y frena a quien lo cruza', m: { dmg: 1.5, count: 1, radius: 1.15, backTrail: 1 } }`
      Melhoria associada: **`syn_mind`** «Mente abierta» (nova). Condição de evolução: `syn_mind` (hoje `cd`).
      Números iniciais: dmg 9 → **11**, cd 0,8 → **0,85**, speed 360, count 2, spread 0,6, radius 200, `conf: 1` (ida), `reapBack: 3`, `backMul: 1,3`, escada `boomerang` → nv1 29,9 (**0,94×**), nv5 69,2 (**0,53× ▼**), evo 111 (**0,46× ▼**). Com `count` contado (2 → 4 lâminas no nv5) o real seria ~1,0–1,3× nos três pontos; os ▼ são limitação do modelo. Confiança `média`.
      `desc`: «Cuchillas psíquicas: a la ida confunden y a la vuelta gastan la Confusión para cortar más hondo.»
      Custo: médio. Reusa `boomerang()`: ao virar, o projétil já marca `back`; basta ler `reapBack`/`backMul` no tratamento de acerto. `backTrail`: linha de campo (`segDist2`) em `combat-psychic.js`. `mblade` em `vfx-psychic.js`.
      Riscos: a volta pode gastar o que a Premonición precisa: no conjunto Cosecha Mental, escolha um dos dois (decisão do jogador). No fantasma, as lâminas e o corte residual só se veem.
  B: **cuchillas cruzadas.** As lâminas saem em X e se cruzam no meio. Mais cobertura inicial, sem o jogo de dois tempos.
  C: **só números:** dmg 11, evolução própria `{ dmg: 1.6, count: 1, radius: 1.3 }`, e deixar o count fora do modelo.

---

### Extrasensory (`extrasensory`, ES «Paranormal»): Psíquico, modo Funcionamento + Balanceamento
Hoje: `shove`, raio 92, dmg 16, knock 320, cd 1,2. nv1 36,2 (1,13×), nv5 118 (0,91×), evo 217 (0,90×).
Problema / oportunidade: «botão de pânico» sem nada psíquico. Os 320 de empurrão jogam a horda longe, justo o contrário do que as peças do tipo querem (horda compacta).

Fantasia: uma onda mental que passa por todos e deixa todos na mesma frequência.

Alternativas
  A (recomendada): **onda que iguala.** Cada pulso atinge a horda ao redor, empurra **pouco** (knock 320 → **240**), e **iguala** a Confusión dos atingidos à média do grupo, `+1` a todos. Quem estava sem nada sai com a média; quem estava no cap não perde. É a ponte entre semeadores e Desvarío.
      Visual: `mwave` em anel que cresce, um filete de estrelas entre os atingidos (mini `FX.mindLink` curto), e ao igualar cada inimigo faz um «flash» rosa.
      Evolução (nv5): **«psicoonda»**: ×1,7 dano, +20 % de raio, e 0,45 s depois o anel **volta**, puxando os inimigos de volta ao Pokémon (**pullBack**) com um 2.º golpe a 80 % que também colhe (`reap 2`). A horda fica compacta no centro.
      `evoMods`: `{ t: '×1,7 daño, +20% radio y el pulso vuelve: tras empujar, 0,45 s después atrae a todos hacia ti con un golpe que gasta su Confusión', m: { dmg: 1.7, radius: 1.2, pullBack: 1, backReap: 2 } }`
      Melhoria associada: nenhuma. Condição de evolução fica `def`.
      Números iniciais: dmg 16 → **14**, radius 92, cd 1,2, knock 320 → **240**, `equalize: 1`, `conf: 1` → nv1 31,8 (**1,00×**), nv5 103,6 (**0,80×**), evo 179,5 (**0,74×**) + o 2.º golpe do evo (~+0,8× do dano, e o harness não conta) → ~1,2×. Confiança `alta` no raio.
      `desc`: «Una onda mental que daña y aparta un poco a los que tienes cerca, y reparte la Confusión entre todos los que toca.»
      Custo: médio. Reusa `shove()`; `X.mindWave` em `combat-psychic.js` (média dos acúmulos do conjunto atingido, aplicada por `e.applyConf(n)`); `pullBack` por `pending` com knock negativo (o `fairyLockPull` já faz algo parecido no Cerrojo Feérico).
      Riscos: igualar para baixo seria uma regressão; a regra é «sobe até a média, nunca desce». O puxão do evo põe os inimigos em cima do jogador: com Desvarío é bom, sem ele é arriscado. Chefes e elites ignoram o puxão (o `knock` já é menor neles). No fantasma, só o desenho.
  B: **onda que apaga tiros.** O pulso cancela projéteis inimigos no raio (igual ao Remolino reformado de Voador).
  C: **só números:** dmg 14, knock 240 e evolução própria `{ dmg: 1.8, radius: 1.3 }`.

---

### Calm Mind (`calm-mind`, ES «Paz Mental») e Cosmic Power (`cosmic-power`, ES «Masa Cósmica»): Psíquico, modo Funcionamento
Hoje: buffs de equipe, ×5. Paz Mental: +10 % ATQ esp. e +5 % DEF por acúmulo; Masa Cósmica: +9 % DEF por acúmulo (7 s, cd 0,85). Não têm identidade nenhuma além de stats.

Alternativas
  A (recomendada): **buffs que alimentam o fio** (descrito em «Fio do tipo», item 5). **Paz Mental «Concentración»**: mantém os números e soma `+0,2` acúmulo de Confusión por golpe e por acúmulo do buff (média +1 com 5 acúmulos). **Masa Cósmica «Gravedad mental»**: mantém os números e soma `+0,10 mindK` e `+0,3 s` de duração da Confusión por acúmulo (+0,5 e +1,5 s com 5).
      `desc` (Paz Mental): «Aura de equipo: acumula ATAQUE especial y DEFENSA. Cada acumulación hace que tus golpes psíquicos confundan más a menudo.»
      `desc` (Masa Cósmica): «Aura de equipo: acumula DEFENSA. Cada acumulación hace que la Confusión dure más y pegue más fuerte.»
      Visual: halo violeta ao redor do Pokémon cujo número de pontos acompanha os acúmulos (Paz Mental) e um anel orbital tracejado que gira (Masa Cósmica); sem forma nova, só `FX.ring` e `sparkle`. Já existem entradas no `G.VFX.MOVE`.
      Números: **nenhum número de stat muda.** Se os testes mostrarem pico demais, o plano B é cortar o `satk` da Paz Mental de 0,10 para 0,08 (a Resonancia e a Cosecha já pagam a diferença). O harness não cobre buffs.
      Custo: baixo a médio. `buffs.js` (ler os acúmulos da fonte e expor `confBonus(pl)` e `mindKAdd(pl)`, no padrão do `rootAdd` de Terra; `mindKAdd` entra no `psychicMul`; `confBonus` entra no `onHit`). O texto do `desc` vai para `lang-pt.js`.
      Riscos: os dois buffs ocupam os dois slots de buff (e `slotsBuf` custa upgrade); os jogadores que não montam Psíquico não ganham o bônus (só se tiver golpe psíquico com `conf`). O bônus de Masa Cósmica soma ao `mindK` de **todos** os golpes psíquicos.
  B: **mudar só um dos dois.** Paz Mental ganha o efeito; Masa Cósmica continua defesa pura. Menos mudança, menos sinergia; deixa um slot de buff «morto» no conjunto.
  C: **nada.** Mantém os buffs como estão e o fio só vive nos golpes de dano.

---

## NOVO 1: Psyshock (`psyshock`, ES «Psicochoque»): Psíquico, modo Novo (cadeia)
Hoje: não existe. O tipo **não tem cadeia** (o único golpe que salta entre inimigos é de Elétrico e Fantasma).
Problema / oportunidade: um golpe que **espalha** a Confusión pela horda, o peão do conjunto «Reacción en Cadena».

Fantasia: uma descarga mental que pula de cabeça em cabeça deixando todo mundo zonzo.

Alternativas
  A (recomendada): **`kind: 'chain'`, cadeia que passa o estado.** Começa no **inimigo mais confuso** perto, e salta 3 vezes para o mais próximo. Cada salto soma `conf` igual à **Confusión do inimigo anterior −1** (mínimo +1): o estado «escorre» pela fileira. Diferença para Rayo e Infortunio (cadeias de dano puro): aqui o que viaja é o estado.
      Visual: `FX.arcBolt` existente, paleta `psychic`, com `FX.mindLink` (fio pulsante com anel nas pontas) entre os pares e `FX.confSpiral` crescendo em cada atingido.
      Evolução (nv5): **«bucle mental»**: ×1,5 dano, +2 saltos, e a cadeia **fecha em laço** voltando ao 1.º inimigo; o **último** atingido entra em **Desvarío na hora** (ignora o cap).
      `evoMods`: `{ t: '×1,5 daño, +2 saltos y la cadena se cierra en bucle: el último enemigo alcanzado entra en Desvarío al instante', m: { dmg: 1.5, count: 2, loop: 1, forceDesv: 1 } }`
      Melhoria associada: **`syn_mind`**. Condição de evolução: `syn_mind`.
      Números iniciais: especial, cd 1,5, dmg 25, count 3 (saltos), radius 150, `carry: 1` → nv1 33,3 (**1,04×**), nv5 127,6 (**0,98×**), evo 214 (**0,89×**). Confiança `média` (cadeia).
      `desc`: «Una descarga mental que salta de enemigo en enemigo y les va pasando la Confusión.»
      Custo: médio. Reusa `chain()`, que já tem ramo por id (`hex`); `if (m.carry) X.psyChain(...)` em `combat-psychic.js`. `loop`/`forceDesv`: entrada pública `G.TypeStatus.forceDesv(e)`. `FX.mindLink` em `vfx-psychic.js`.
      Riscos: com Paranormal, vira um motor de Desvarío; o teto de 4 e a carência de 5 s seguram. Em horda densa, a cadeia pode saltar entre os mesmos vizinhos; `done` (já no `chain`) evita repetir. No fantasma, só o fio visual.
  B: **cadeia que transfere** (gasta o acúmulo do primeiro e o passa ao seguinte). Mais cirúrgica, mas a horda não ganha estado novo.
  C: **cadeia que colhe** (`reap 1` em cada salto). É um detonador em cadeia; repete o papel do Psíquico.

---

## NOVO 2: Future Sight (`future-sight`, ES «Premonición»): Psíquico, modo Novo (detonação)
Hoje: não existe. O tipo não tem golpe de **espera**, nem um detonador de alvo único. `evo` hoje usa «Premonición» como nome da evolução do Psicorrayo; é dado morto (o nome não muda ao evoluir) e eu proponho liberar o nome (decisão 7).
Problema / oportunidade: o golpe de pico do tipo, o que **gasta** o estado acumulado e dá a «Cosecha Mental».

Fantasia: uma visão do futuro: o golpe cai onde o inimigo vai estar e o destrói.

Alternativas
  A (recomendada): **`kind: 'meteor'`, golpe com aviso longo.** Escolhe o inimigo mais confuso no alcance, **marca** (+1 acúmulo) e, 1,4 s depois, o golpe cai **na posição adiantada** (posição + velocidade × 0,8 s) num raio de 62. `reap: 6` (gasta todos) e `mindK: 2`. Diferença para os meteoros do jogo (que caem em alvos sorteados): aqui há uma marca, um prazo e o dano depende do que foi semeado nesse intervalo.
      Visual: `FX.eyeMark` (olho `eye` que abre no chão com anel que fecha em 1,4 s, cor cresce de rosa a branco), e `FX.futureStrike` (coluna de luz rosa-branca, anel no chão, estrelinhas). A sombra de aviso já existe (`meteors()`).
      Evolução (nv5): **«visión triple»**: ×1,6 dano, +2 marcas (3 no total, nos 3 mais confusos distintos), a visão cai em sequência de 0,25 s, raio ×1,1.
      `evoMods`: `{ t: '×1,6 daño, +2 marcas (tres en total, sobre los tres enemigos más confusos) y el raio de la visión es un 10% mayor', m: { dmg: 1.6, count: 2, radius: 1.1 } }`
      Melhoria associada: **`syn_meteor`** «Lluvia extra» (já existe). Condição de evolução: `syn_meteor`.
      Números iniciais: especial, cd 3,2, dmg 60, count 1, radius 62, `fall: 1.4`, `aimed: 'conf'`, `predict: 0.8`, `reap: 6`, `mindK: 2`, `conf: 1` (só na marca), escada `meteor` → nv1 34,3 (**1,08×**), nv5 117,7 (**0,90×**), evo 188 (**0,78×**). O que o harness não vê: a Cosecha (×1,72 no cap) e a Resonancia (×1,48 no cap); em alvo com 6 acúmulos o golpe passa de 2,5×. **Confiança baixa** (`meteor`).
      `desc`: «Marca al enemigo más confuso: un instante después, el golpe cae donde estará y gasta toda su Confusión.»
      Custo: baixo a médio. Reusa `meteors()` e os campos `fall`/`aimed` de Fuerza Lunar. Precisa de `aimed: 'conf'` (a escolha por acúmulo) e `predict` (adiantar a posição pela velocidade do inimigo). `reap` passa por `hit()`. `FX.eyeMark` e `FX.futureStrike` em `vfx-psychic.js`; a `eye` marca também sobre o inimigo.
      Riscos: o pico é o mais alto do tipo (ver «Riscos do fio»). Com 1,4 s de aviso, inimigos rápidos podem escapar mesmo com a mira adiantada; chefes quase não se mexem e sofrem o pico inteiro. «Lluvia extra» põe +1 visão no 2.º alvo, o que dobra o pico: cabe ao dono aprovar. No fantasma, a visão cai sem dano.
  B: **`kind: 'stun'`, zona com aviso** que aturde 0,4 s e colhe. Já existem 4 `stun`; perde o jogo de «onde vai estar».
  C: **marca que seguiria o alvo** (a marca anda com o inimigo e estoura sozinha em 1,4 s). Acerta sempre, mas não pune quem se mexe, e o jogador perde o desenho de «prever».

---

## NOVO 3: Teleport (`teleport`, ES «Teletransporte»): Psíquico, modo Novo (mobilidade)
Hoje: não existe. O tipo **não tem mobilidade** (Terra tem Excavar, Voador tem Golpe Aéreo e Pájaro Osado, Fada tem Choque Anímico).
Problema / oportunidade: uma fuga que não é só correr: deixa uma armadilha para trás.

Fantasia: o Pokémon some e reaparece mais longe, e onde estava fica uma mancha de realidade torcida.

Alternativas
  A (recomendada): **`kind: 'dash'` com `blink`, fuga com eco.** Salta até **170 px** na direção do movimento (ou **para longe** do grupo mais próximo, se está parado), numa posição livre (`isFree`), com **0,35 s de invulnerabilidade**. Onde estava deixa um **eco** que, 0,9 s depois, **implode**: puxa os inimigos num raio de 90 px, dá 50 de dano e `+2 Confusión`. Diferença para Excavar (entra no grupo) e Choque Anímico (arremessa): aqui você **sai**, e o grupo é puxado para onde você não está mais.
      Visual: `FX.rewarp` na saída e na chegada (anel de distorção com cópias do sprite, **sem** `ctx.filter`), o eco é uma espiral `morb` que gira para dentro com `eye` no centro; a implosão faz um anel que fecha e um clarão.
      Evolução (nv5): **«salto cuántico»**: ×1,6 dano, −15 % de recarga, +15 % de distância, e **deixa um eco também no ponto de chegada**: os dois implodem, atraindo o grupo de ambos os lados.
      `evoMods`: `{ t: '×1,6 daño, -15% recarga y también dejas un eco en el punto de llegada: los dos implosionan atrayendo a los enemigos', m: { dmg: 1.6, radius: 1.15, cd: 0.85, twinEcho: 1 } }`
      Melhoria associada: «Embiste» (`syn_dash`: +20 % dano e −15 % recarga, já existe). Condição de evolução: `syn_dash`.
      Números iniciais: especial, cd 3,2, dmg 50 (a implosão), radius 170 (distância), `blink: 1`, `invuln: 0.35`, `echo: 0.9`, `echoPull: 90`, `conf: 2` → nv1 26,3 (**0,82×**), nv5 106 (**0,81×**), evo 214 (**0,89×**). O modelo vê o `dash` como uma linha de dano e **não vê** a implosão nem o puxão (o harness mede o alcance como linha, o que subestima). O ganho principal é de utilidade, não de DPS.
      `desc`: «Te teletransportas un trecho y dejas un eco que, al poco, atrae a los enemigos y los confunde.»
      Custo: médio. Ramo `if (m.blink) X.blink(pl, m)` em `dash()` (como o `burrow`/`dig` de Terra): move o jogador direto e usa `pl.invuln`. O eco é um campo (`fieldTick` do `combat-psychic.js`, ~0,9 s de vida, `pull` por deslocamento direto antes do dano). `isFree` já existe. Sem sprite que some (o Excavar esconde o sprite; aqui só pisca).
      Riscos: pode teletransportar o jogador para fora de uma área de combate de chefe (cine, parede, arena fechada); sempre `isFree` e dentro dos limites do mapa, e **desligado em fendas e arenas de chefe com parede** se o dono preferir (decisão 5). Sobrepõe-se à fuga do Excavar e do Golpe Aéreo (o jogador escolhe). O cooperativo: a posição do jogador já é sincronizada; **no fantasma, o Teletransporte não move ninguém** (só se desenha o eco).
  B: **troca de lugar.** O Pokémon troca de posição com o inimigo **mais distante e mais confuso** no alcance (e fica 0,3 s invulnerável). Mais ousado, mais bizarro para o cooperativo e para a hitbox do inimigo.
  C: **só blink** sem eco (anel e dano na chegada). Quase zero de custo, sem identidade.

---

## NOVO 4: Trick Room (`trick-room`, ES «Espacio Raro»): Psíquico, modo Novo (zona de controle)
Hoje: não existe. O tipo **não tem zona de controle** (só o slow da Bola Neblina).
Problema / oportunidade: a peça que **segura o estado** (a Confusión não acaba) e faz o inimigo ficar onde o jogador quer.

Fantasia: um quarto em que o tempo se torce: tudo o que entra anda devagar e fica zonzo.

Alternativas
  A (recomendada): **`kind: 'vortex'` com `zone`, o espaço que torce o tempo.** Abre uma zona de raio **105** no grupo mais denso (até 220 px, como a Zona Arena) por **5 s**. Dentro, os inimigos: **−40 % de velocidade**, **+1 Confusión a cada 0,8 s (até 4)** e, enquanto estão dentro, **o relógio da Confusión não corre** (o estado não acaba). Dano pequeno por pulso. Diferença para a Zona Arena (ancora e dana) e a Tormenta de Areia: aqui o que se segura é o **estado**.
      Visual: elipse no chão com bordas que pulsam (`FX.rewarp`), um **relógio** que gira ao contrário no centro e ponteiros `sparkle`, e `FX.confSpiral` nos inimigos que entram.
      Evolução (nv5): **«espacio invertido»**: ×1,7 dano, +30 % de raio, +30 % de duração, a zona **atrai** devagar os inimigos (40 px/s) e a cada 1,5 s dá um **latido** que colhe (`reap 3`).
      `evoMods`: `{ t: '×1,7 daño, +30% radio y duración; la zona atrae despacio a los enemigos y cada 1,5 s late y gasta su Confusión', m: { dmg: 1.7, radius: 1.3, dur: 1.3, zonePull: 1, beat: 1.5, reap: 3 } }`
      Melhoria associada: «Remolino extra» (`syn_vortex`, já existe: +1 zona sobre o 2.º inimigo). Condição de evolução: `syn_vortex`.
      Números iniciais: especial, cd 7, dmg 7 por pulso (0,4 s), radius 105, dur 5, `slow 0,4`, `holdConf: 4` → nv1 31,0 (**0,97×**), nv5 101,8 (**0,78×**), evo 225 (**0,93×**). Estado (Confusión retida, lentidão) e o latido do evo não entram. **Confiança baixa** (`vortex`).
      `desc`: «Un espacio donde el tiempo se tuerce: los enemigos van lentos y su Confusión no se acaba.»
      Custo: médio. Reusa o desenho do `vortex`/`zone` de Zona Arena, mas a zona é nova: `X.mindZone` em `combat-psychic.js`, `fieldTick` a cada 0,4 s (`e.applySlow`, `e.applyConf(1)` até o teto de 4 e `e.confT = dur` para segurar o relógio). Se a primitiva `terrain` de Terra subir para o `ctx`, a zona é 20 linhas. `FX.rewarp` em `vfx-psychic.js`.
      Riscos: com tantos semeadores, a retenção torna a Confusión **permanente** nos que ficam dentro; o teto de 4 (não 6) obriga a usar outro golpe para o último passo até o Desvarío. A zona some se o jogador sai? Não: fica fixa. Recarga de 7 s com 5 s de zona deixa ~70 % de cobertura. Teto de 3 zonas por jogador. No fantasma, só o desenho.
  B: **`kind: 'stun'`, «Hipnosis».** Zona com aviso que **aturde 1 s** quem tem 3+ acúmulos (cai de 1 s por inimigo, chefe 0,35 s). Mais forte e curto; perde o jogo de reter o estado.
  C: **aura** (`kind: 'aura'`) parada em volta do jogador com os mesmos efeitos. Mais barato, mas a zona vira «onde você está», o que briga com o Poder Reserva.

---

## NOVO 5: Stored Power (`stored-power`, ES «Poder Reserva»): Psíquico, modo Novo (satélite que cresce)
Hoje: não existe. O tipo **não tem órbitas** (existem em Fogo e Voador).
Problema / oportunidade: o golpe que faz os **dois buffs de Psíquico valerem**: cresce com os acúmulos, e com isso dá ao tipo um conjunto de apoio.

Fantasia: a energia que o Pokémon guarda toma forma de esferas que giram, e quanto mais ele se potencializa, mais e mais fortes elas ficam.

Alternativas
  A (recomendada): **`kind: 'orbit'`, orbes que crescem com os buffs.** 2 orbes de base. A cada **5 acúmulos** de buff que o jogador tenha ativos, **+1 orbe** (até +2) e **+4 % de dano por acúmulo** (até +40 %). Cada acerto de orbe soma `conf: 1` com intervalo de 0,5 s por orbe. Diferença para Tornado/Giro Fuego: o número de orbes e o dano **não são fixos**: o golpe só chega ao teto com buffs.
      Visual: `morb` (esfera com anel) em órbita; cada orbe extra «nasce» com um estalo no momento em que o acúmulo cruza o limiar; o brilho aumenta com o dano.
      Evolução (nv5): **«poder liberado»**: ×1,5 dano, +1 orbe, e cada orbe que toca um inimigo em **Desvarío** se **desprende e estoura** (`blast` de 50 px com `reap 3`); o orbe volta a se formar 2 s depois.
      `evoMods`: `{ t: '×1,5 daño, +1 orbe y cada orbe que toca a un enemigo en Desvarío se desprende y estalla gastando su Confusión; se rehace 2 s después', m: { dmg: 1.5, count: 1, orbBurst: 1, reap: 3 } }`
      Melhoria associada: «Órbita extra» (`syn_orbit`, já existe: +1 orbe). Condição de evolução: `syn_orbit`.
      Números iniciais: especial, cd 0,3, dmg **10**, count **2**, radius 66, speed 3,0, `storedStacks: 5` (1 orbe a cada 5 acúmulos), `storedDmg: 0.04`, `conf: 1`. **Sem buffs**: nv1 ~11 (**0,35×**), nv5 ~91 (**0,70×**), evo ~170 (**0,71×**). **Com 10 acúmulos** (os dois buffs cheios): nv1 ~31 (**0,97×**), nv5 ~190 (**1,46×**), evo ~333 (**1,38×**). Esses valores são **estimativa** minha: rodei o harness num catálogo-rascunho com count 3/dmg 12 (nv1 20,1; nv5 135,9; evo 244,6) e escalei por orbes × dano. O harness oficial só enxerga o caso «sem buffs». Confiança `média` (órbita).
      `desc`: «Orbes que crecen con tus potenciadores: más acumulaciones, más orbes y más daño.»
      Custo: médio a alto. Reusa `orbit()` (que recalcula o número de orbes a cada frame: `want = per * rings`) e o dano por frame (`p.dmg = m.dmg * pl.atkFor(m)`): precisa de 2 linhas lendo `X.storedStacks(pl)` (soma dos acúmulos dos buffs ativos do jogador, teto 10). `orbBurst` desprende o orbe (`G.Projectiles.remove` + `blast`) e o recria depois. `morb` e o «nascimento» em `vfx-psychic.js`.
      Riscos: sem buffs é fraco, de propósito; **isso pune quem monta só com golpes de dano**. Soma **todos** os buffs ativos do jogador (de qualquer tipo), o que abre combinações com outros tipos: teto de 10. O harness não vê. No cooperativo, os acúmulos lidos são os do dono do golpe; o fantasma desenha os orbes que o dono já tem.
  B: **orbes fixos** (3, dmg 16) sem ligação com os buffs: é só mais uma órbita. Mais seguro, e o golpe perde o sentido do tipo.
  C: **satélite de ataque a distância.** 1 esfera que flutua perto do Pokémon e dispara (`kind: 'turret'`, dur 8 s) nos inimigos mais confusos. Já existem várias torretas; custo maior.

---

## Melhoria nova: `syn_mind` «Mente abierta»
`id: 'syn_mind'`, `icon: 'area'`, `affects: ['conf']`, `synW: 6`, `noTier: true`, máx. 2. Texto: «La Confusión y el Desvarío duran 1 s más y el Desvarío pega un 30 % más.» Aplica `pl.mindOpen += 1` (+1 s no `FIELD.conf.dur` efetivo e no Desvarío, +30 % no dano do estalo, por nível). É a condição de evolução do Psicocorte e do Psicochoque. Custo baixo: entrada em `STATS` do `levelup.js`, uma linha no `confOff`/`applyLocal` para a duração e `NEED_NAME.syn_mind` em `moves.js`.

---

## Tabela-resumo do tipo

Score do harness (média geométrica entre alvo único e área) e, entre parênteses, a razão sobre a mediana global (nv1 31,9 · nv5 130,3 · evo 241,0; faixa aceita 0,6–1,6×). «Proposta» = números da alternativa recomendada, simulados com o modelo do harness num catálogo-rascunho (cópia do script com o catálogo de Psíquico trocado, no escopo da sessão, **não gravada no repo**).

| id | papel | modo | recomendada | hoje nv1 / nv5 / evo | proposta nv1 / nv5 / evo | não modelado |
|---|---|---|---|---|---|---|
| `confusion` | S (linha) | Func. + Bal. + Visual | A: onda sinuosa, evo se divide | 22 (0,70) / 184 (1,41) / 780 (**3,24**) | 28 (0,89) / 149 (1,14) / 277 (1,15) | semeadura, divisão |
| `mist-ball` | S + C | Func. + Bal. + Visual | A: bruma que fica, evo implode | 24 (0,74) / 128 (0,98) / 461 (**1,91**) | 22 (0,67) / 117 (0,89) / 262 (1,09) | névoa, slow, implosão; conf. **baixa** |
| `psychic` | D (área) | Func. + Bal. + Visual | A: nova que colhe, evo foco | 92 (**2,89**) / 287 (**2,20**) / 598 (**2,48**) | 32 (1,00) / 103 (0,79) / 238 (0,99) | Cosecha, Resonancia (+30–60 %) |
| `psybeam` | S + foco | Func. + Bal. | A: raio-foco, evo ricochete | 23 (0,72) / 86 (0,66) / 245 (1,02) | 27 (0,84) / 101 (0,78) / 198 (0,82) | mira, ricochete |
| `psycho-cut` | S + D | Func. + Bal. + Visual | A: ida semeia, volta colhe, evo corte residual | 26 (0,81) / 60 (**0,46**) / 119 (0,49) | 30 (0,94) / 69 (**0,53**) / 111 (**0,46**) | `count` ignorado (real ~1,0–1,3×), corte residual |
| `extrasensory` | S (iguala) | Func. + Bal. | A: onda que iguala, evo volta e puxa | 36 (1,13) / 118 (0,91) / 217 (0,90) | 32 (1,00) / 104 (0,80) / 180 (0,74) | iguala, 2.º golpe (~+0,4×) |
| `calm-mind` | B (semeadura) | Func. | A: +0,2 acúmulo/golpe por acúmulo | buff | buff | – |
| `cosmic-power` | B (profundidade) | Func. | A: +0,10 `mindK` e +0,3 s por acúmulo | buff | buff | – |
| `psyshock` (novo) | S (cadeia) | Novo | A: `chain` que passa o estado, evo bucle | – | 33 (1,04) / 128 (0,98) / 214 (0,89) | estado, Desvarío forçado |
| `future-sight` (novo) | D (alvo único) | Novo | A: `meteor` com marca e golpe adiantado, evo visão triple | – | 34 (1,08) / 118 (0,90) / 188 (0,78) | Cosecha ×1,72, Resonancia ×1,48; conf. **baixa** |
| `teleport` (novo) | M + armadilha | Novo | A: `dash` blink com eco, evo eco duplo | – | 26 (0,82) / 106 (0,81) / 214 (0,89) | implosão, puxão, invuln.; utilidade |
| `trick-room` (novo) | C (zona) | Novo | A: `vortex` zona que segura o estado, evo latido | – | 31 (0,97) / 102 (0,78) / 225 (0,93) | slow, retenção, latido; conf. **baixa** |
| `stored-power` (novo) | satélite | Novo | A: `orbit` que cresce com buffs, evo orbe estoura | – | **sem buffs** 11 (0,35) / 91 (0,70) / 170 (0,71) · **com 10 acúmulos** 31 (0,97) / 190 (1,46) / 333 (1,38) | escala por buffs (estimativa) |

Depois da reforma, o tipo passa de 6 para 11 golpes de dano com papéis distintos: semeador em linha (Confusión), semeador de zona (Bola Neblina), semeador de horda (Paranormal), cadeia (Psicochoque), foco (Psicorrayo), faca de dois tempos (Psicocorte), detonador de área (Psíquico), detonador de alvo único (Premonición), mobilidade (Teletransporte), zona de controle (Espacio Raro) e satélite que cresce (Poder Reserva). **Um `kind` novo: nenhum.** O fio do tipo é a Confusión: ela cresce de 1 a 6 acúmulos, **aumenta** o dano psíquico, pode ser **gasta** por quem colhe e, no teto, vira **Desvarío**. Mecânicas novas: `conf`/`reap`/`mindK` por golpe, `psychicMul`, Desvarío, zigue-zague de projétil, mira por acúmulo, cadeia que passa o estado, marca de golpe adiantado, blink com eco, zona que segura o relógio do estado, órbita que escala com buffs.

**Arquivos que a implementação tocaria** (para o dono dimensionar): `js/data/moves/psychic.js` (dados, `evo`, `evoMods`), `js/data/moves.js` (escadas `wavelet`, `mindnova`; `NEED_NAME.syn_mind`), `js/data/type-status.js` (`psychicMul`, Desvarío, `confOff`), `js/entities/enemy.js` (desvio total no Desvarío), `js/systems/combat-psychic.js` (**novo**, sem migração), ganchos pequenos no `combat.js` (`dressHit`: `psychicMul`; `hit()`: `reap`; `chain`, `beam`, `shove`, `meteors`, `dash`, `boomerang`, `orbit`), `js/entities/projectile.js` (`weave`, mira por foco), `js/systems/buffs.js` (`confBonus`, `mindKAdd`), `js/systems/levelup.js` (`syn_mind`), `js/entities/vfx-psychic.js` (**novo**), `vfx.js` (`MOVE`, paleta `mind`), `dev.html` e `tools/psiquico-ataques-preview.html` (**novo**, copiar de `fada-ataques-preview.html`), e no fechamento `lang-pt.js`, `lang-en.js`, `lang-updates.js` (fr/it/zh), `changelog.js`. Verificação: `ataques_balance.js` (snapshot) e `combat_fingerprint.js` (A/B: o `psychicMul` e o `reap` mudam o dano de todo golpe psíquico, então o fingerprint de Psíquico **vai** mudar; o dos outros tipos deve ficar `changed: []`).

---

## Decisões do dono

1. **Aprovar cada uma das fichas** (8 existentes + 5 novas) ou trocar de alternativa. As recomendadas são todas A.
2. **O fio «Mente Quebrada» inteiro:** Resonancia (+4 % por acúmulo, ×1,24 no cap, ×1,48 com `mindK 2`), Cosecha (`reap`, +12 % por acúmulo gasto) e Desvarío (2 s, estalo de 50 %, máx. 4 ativos, carência de 5 s). Aprovar os números ou apertar (menor Resonancia, teto de 3 Desvaríos)?
3. **Premonición com `mindK: 2` e `reap: 6`** chega a ×2,5–2,8 em alvo no cap. Aprovar, ou cair para `mindK: 1` (×2,13)?
4. **Buffs que escalam o fio** (Paz Mental e Masa Cósmica ganham efeito novo sem perder nada): aprovar? Cortar o `satk` de 0,10 para 0,08 se o teste mostrar pico demais?
5. **Teletransporte:** permitir em fendas e arenas de chefe com parede (com `isFree`), ou desligar nelas?
6. **Primitiva `terrain` de Terra:** subir para o `ctx` e reusar na névoa, na zona e no eco (menos código duplicado, mexe em `combat-ground.js` já aprovado), ou copiar o pedaço necessário para `combat-psychic.js` (zero risco em Terra)?
7. **Nomes da tabela `evo`** (dado morto, o nome não aparece no jogo): hoje `psybeam → 'Premonición'`, `psychic → 'Vasta Fuerza'`, `psycho-cut → 'Psicocolmillo'`, `extrasensory → 'Psicoonda'`, `mist-ball → 'Resplandor'`, `confusion → 'Psicocarga'`. Igualar ao nome do golpe, como em Fada/Fantasma/Voador, para liberar «Premonición» para o golpe novo?
8. **Condições de evolução:** Psicocorte → `syn_mind`; Bola Neblina → `area`; Psicochoque → `syn_mind`; Premonición → `syn_meteor`; Teletransporte → `syn_dash`; Espacio Raro → `syn_vortex`; Poder Reserva → `syn_orbit`. **Melhoria nova `syn_mind` «Mente abierta»**: aprovar? A conquista «Maestro de movimientos» sobe +5 de meta (5 golpes novos), como nas reformas anteriores.
9. **Psíquico (a nova) cai de 92 para 32 de score no nv1** (a maior queda do tipo). Aprovar, sabendo que o modelo superestima todo `nova`?
10. **Quanto do conjunto exigir de slots:** «Reacción en Cadena» pede 3 slots de dano (um upgrade `slotsDmg`). Aceitável, ou redesenhar para 2?
