# Fogo (`fire`): fichas de ataque, fase 1

Pipeline `pokesurvivor-ataques`. Modo assumido: **Novo / reformulação** (visual, funcionamento, evolução do nv5 com comportamento novo, balanceamento e 3 ataques novos), no padrão de Voador (`f3eb292b`), Fada (`0c8ef6cb`) e Veneno (`11c356ac`).
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo em **espanhol** (chave i18n). O nome entre parênteses é o que o jogador vê em PT-BR (`lang-pt.js` mostra o nome oficial em inglês: `'Ascuas': 'Ember'`, `'Sofoco': 'Overheat'`, `'Erupción': 'Eruption'` já existem, linhas 25–32).

> Observação de caminho: os tipos anteriores guardaram as fichas em `docs/ataques/<tipo>-fichas.md`. Esta ficou em `docs/fichas/fogo.md` porque foi o pedido; dá para mover depois.

---

## Fase 0: briefing

**O que existe** (`js/data/moves/fire.js`): 7 ataques de dano e 2 buffs, todos com `burn: 1`. `ember` é o golpe inicial de todo Pokémon com Fogo como tipo principal (`START.fire`, `moves.js:482`). `evoMods` está vazio: todos evoluem pela regra genérica do `kind`. Os nomes da tabela `evo` (Llamarada, Sofoco, Fuego Sagrado…) são dado morto: desde 18-11 o nome não muda ao evoluir (`moves.js:556`).

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `ember` | projectile | 34,6 (1,06) | 284 (**1,86 ▲**) | 1205 (**4,19**) | Inicial. Projétil reto genérico, igual a uma dúzia de outros. A evolução genérica (+2 projéteis, +2 perfuração) explode o número |
| `flamethrower` | jet | 61,2 (**1,87 ▲**) | 459 (**3,01 ▲**) | 1835 (**6,38**) | O melhor do tipo em tudo. O modelo superestima a área (ver abaixo), mas mesmo o dano num alvo (46,4 no nv1) é o maior do tipo |
| `fire-spin` | orbit | 17,6 (**0,54 ▼**) | 119 (0,78) | 326 (1,13) | Fraco no começo. Mesmo `kind` de Tornado (Voador) e Poder Pasado (Pedra) |
| `heat-wave` | pulse | 18,4 (**0,56 ▼**) | 84 (**0,55 ▼**) | 166 (**0,58 ▼**) | Raio 60: é um "pulso de corpo a corpo". Mesmo `kind` de Onda Tóxica (raio 110) |
| `will-o-wisp` | turret | 46,8 (1,43) | 398 (**2,61 ▲**) | 1343 (**4,67**) | Torreta parada, igual ao Sustituto (Normal). O ▲ do nv5 é em boa parte erro do modelo (ver abaixo) |
| `flame-wheel` | trail | 35,7 (1,09) | 105 (0,69) | 236 (0,82) | Mesma mecânica do Tóxico (Veneno). Confiança `baixa` |
| `flame-charge` | dash | 25,5 (0,78) | 103 (0,67) | 273 (0,95) | Embestida pura, sem nada próprio (Voador e Fada já têm investidas com identidade) |

(Score de `node tools/balance/ataques_balance.js --type fire` e `--move <id>`; entre parênteses, razão sobre a mediana global: nv1 32,7 · nv5 152,5 · evo 287,8. Todos têm `burn` em `extras`: **o modelo não conta a queimadura**.)

### Como a queimadura funciona hoje

- `enemy.js:374–377`: `applyBurn(n)` soma acúmulos **até 8** e renova a duração para **3 s**. No cliente cooperativo vira `G.Coop.status(e, 'b', n)` e o host aplica.
- `enemy.js:574–585`: tique a cada 0,5 s (× `dotCdMul`, mín. 0,2 s): `1,6 × acúmulos × (1 + 0,06 × nível do jogador) × dotDmgMul`. **Sem teto contra chefes** (o veneno tem).
- Ordem de grandeza: 8 acúmulos no nível 15 = **~49 de dano/s por inimigo**, mais que o golpe direto de quase todo ataque no nv1. Os ▼ de Fogo são em parte falso alarme, como em Veneno.
- `combat.js:2096` e `2250`: todo acerto de golpe com `burn` aplica `burn × sk + toxAdd` («Virulencia», `syn_toxin`, já vale para queimadura).
- O cliente só sabe se o inimigo está queimando (`e.net.st & 1`, `enemy.js:1206`), **não quantos acúmulos**. Toda mecânica que precise do número de acúmulos tem que rodar no host.
- Só golpes de Fogo têm `burn` (grep em `js/data/moves/`): mexer na queimadura não afeta outro tipo.
- **Problema de design igual ao do veneno:** os 7 golpes só *aplicam* queimadura. Com Lanzallamas (1 acúmulo a cada 0,085 s) o inimigo chega a 8 em 0,7 s e o resto é desperdício. Nada no tipo *usa* a queimadura.

### Achados (valem independente da reforma)

1. **Bug em `jetStrike` (`combat.js:1043`)**: `if (!onBeam(p.x, p.y, p.r)) G.World.damageProp(...)`. A condição está invertida: o Lanzallamas (e o Rayo Burbuja, que também é `jet`) dana props **fora** do jato dentro do círculo de busca, e **não** os que estão no jato. Correção: tirar o `!`. Muda comportamento (o A/B vai acusar); melhor num commit à parte.
2. **Harness superestima torretas** (`ataques_balance.js:101`): conta `count × dur / rate` disparos por ciclo, mas o jogo só mantém `count` torretas vivas (`combat.js:852–853`). Com `dur > cd` o modelo conta torretas que já foram substituídas. Fórmula real: DPS = `dmg / rate × min(count, dur / cd)`. Fuego Fatuo de verdade: nv1 ~27 (0,83), nv5 ~155 (1,02), evo ~522 (1,81). Vale também para Sustituto. Sugestão para o `ataque-balance`: trocar a linha 101 por `hits = Math.min(n, dur / cd) * cd / rate`.
3. **Harness superestima o `jet`**: usa setor de 0,9 rad (`sector(R, 0.9)`), mas o jato é uma faixa de largura `width`. No nv1 a área do setor é ~2,4× a da faixa. O ▲ do Lanzallamas é real no alvo único, exagerado na área.

### Onde o Fogo vive no código

- **Não há ramo por id de Fogo no `combat.js`** (grep pelos 7 ids: só `vfx.js`, `fx.js` e `START`). O que existe é por forma/kind e é compartilhado: `jetMetrics/jetMouth/jetStrike/jet` (`combat.js:945–1089`, também servem o Rayo Burbuja), `orbMetrics` ramo `firearc` (`913–930`), anel `firearc` + «Órbita extra» em `orbit()` (`1952–1957`), `trailPatchMetrics` ramo `groundfire` (`932–943`), `tagsOf` com `firearc` (`moves.js:600`).
- **Migração:** não há bloco próprio para mover. Recomendo **não mover** o motor `jet` (é da Água também) nem as métricas por forma; criar `js/systems/combat-fire.js` **novo** só com o código novo (Combustão, Calor, tocha, Nitro…), registrado com `G.Combat.register`, e no motor só as chamadas `X.algo(...)` quando o campo existir (como Voador/Fada/Veneno). Se o `ataque-gameplay` decidir mover o ramo `firearc`, A/B obrigatório (`combat_fingerprint.js`, `changed: []`).
- Visual: `vfx.js:913–1001` (`MOVE`), formas `fire`, `firearc`, `flamejet`, `groundfire`, `wisp`. Desenho próprio novo iria em `js/entities/vfx-fire.js` (novo), carregado depois de `vfx-poison.js`.
- **Skin de Halloween** da linha Charmander (`skins.js:35–37`, `GHOST_FIRE`) tinge os ataques de Fogo via `castLook` (`combat.js:182–190`). Todo desenho novo tem que usar `vis.pal`, nunca a paleta `fire` fixa.
- Preview `tools/fogo-ataques-preview.html` é feito à mão (cenas por golpe, não roda o combate) e tem uma alteração não commitada (link para Fada). Quem for estendê-lo não pode sobrescrever.

---

## Fio do tipo proposto: **acender, avivar, alastrar, detonar**

Veneno ficou com "aplicar, espalhar, aproveitar" (o veneno **piora** com o tempo). Para não repetir, Fogo vira o tipo do **estouro**: a queimadura se acumula e depois **explode de uma vez**.

- **Acender** (aplicar): Ascuas, Lanzallamas, Rueda Fuego, Giro Fuego, Fuego Fatuo, Erupción.
- **Avivar** (subir os acúmulos de quem já queima): Onda Ígnea.
- **Alastrar** (passar o fogo adiante): Puño Fuego (tocha) e a melhoria «Incendio».
- **Detonar** («Combustión»): Sofoco (base) e Nitrocarga evoluída.

### Mecânica transversal: **«Combustión» (Combustão)**

Golpes com o campo `combust: k`, ao acertar um inimigo queimando, **consomem todas as queimaduras dele** e causam na hora:
`dano = acúmulos × 1,6 × (1 + 0,06 × nível) × 6 × k × dotDmgMul` (6 = os tiques de 3 s inteiros).
Exemplo: 8 acúmulos, nível 15, k 1,5 → ~220 de uma vez. Depois o inimigo fica com 0 acúmulos e o resto do tipo volta a acender.

- Por que não repete Veneno: Carga Tóxica faz ×dano contra envenenados e estoura **sem consumir**. Aqui a queimadura **é gasta**: há um ritmo (acender → detonar → acender), e detonar cedo demais desperdiça.
- Chefes: sem queimadura com teto hoje; proponho teto de **4 % da vida máx. por Combustão** em chefe (decisão do dono).
- Só **2 golpes** detonam (Sofoco e Nitrocarga evoluída), para não virar regra do tipo inteiro.
- Visual: `FX.combust`: clarão branco-laranja no inimigo, coluna de chama curta subindo, número de dano grande laranja. Chip de mecânica novo «Combustión».
- **Custo:** `X.combust(pl, e, k)` em `combat-fire.js`. No host lê `e.burn` e zera. **Cooperativo:** o cliente não sabe os acúmulos; precisa de um código novo de estado em `coop.js` (ex.: `'c'` com `k`), no mesmo molde dos `'z'`/`'a'` do Veneno (é código de cliente P2P, não servidor). O host calcula com o próprio `pl` (mesma peculiaridade que o tique de queimadura já tem). No cliente o clarão sai se `e.net.st & 1`.
- Interação: «Virulencia» (+1 acúmulo por acerto) e «Toxinas» (`dotDmgMul`) alimentam a Combustão. Habilidade Potencia Bruta (`sk = 0`) não queima, então não detona: coerente.

### Melhoria própria do tipo: **«Incendio»** (`syn_blaze`)

`desc`: «Los enemigos que mueren quemados pasan la mitad de sus quemaduras a los 2 enemigos más cercanos (+1 enemigo por mejora).»
- `max: 2`, `synW: 6`, `noTier: true` (como as outras `syn_*`). Metade arredondada para baixo: 8 → 4 → 2 → 1 → 0, então a corrente se apaga sozinha.
- `affects`: precisa de uma tag que só os golpes de Fogo tenham. Proposta: `TYPE_TAG.fire = 'burn'`, rótulo «Quemadura» (`lang-pt.js:2763` já traduz para «Queimadura»). **Não** usar `contagion`: Pokémon só de Veneno receberia a carta sem efeito.
- Condição de evolução de **Sofoco**.
- Diferença de «Virulencia» (+1 acúmulo por golpe): esta não mexe no acerto, mexe na **morte**. É o fogo que se alastra numa horda.
- **Custo:** gancho em `Enemy.die()` (`enemy.js:465`), só no host (a cópia remota sai antes, linha 477). Problema cooperativo: o host não sabe se o **cliente** tem a melhoria. Solução: quem tem «Incendio» marca o inimigo ao queimá-lo (`e.blaze = n`); no cliente isso vai por um código de estado novo em `coop.js`. Visual: 2–3 brasas em arco do morto até os vizinhos (`FX.emberHop`), desenhado também na cópia do cliente (só precisa das posições).
- Nome: «Incendio» já aparece numa frase de chefe de fenda (`lang-pt.js:3006`), mas não como chave solta. Sem conflito; alternativa «Propagación».

---

## Ascuas (`ember`, «Ember»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `projectile`, bola `fire` com rastro `ember`, dmg 18, cd 0,52, speed 310, life 1,6, `burn: 1`. nv1 34,6 (1,06), nv5 284 (**1,86 ▲**), evo 1205 (**4,19**). É o inicial do tipo.
Problema / oportunidade: projétil reto igual a Pistola Agua, Residuos, Lanzarrocas… A evolução genérica é a mais inflada do tipo.

Fantasia: uma brasa pequena que vira bola de fogo enquanto voa; evoluída, explode na estrela 大 do Fire Blast.

Alternativas
  A (recomendada): **brasa que cresce com a distância.** O dano sobe com o caminho percorrido: `dano × (1 + grow × min(1, distância / 320))`, `grow: 0.5` (até +50 %), e o desenho cresce junto (até ×1,6). Recompensa atirar de longe, o contrário do Puño Fuego e da Rueda Fuego. Nenhum projétil do jogo escala com distância.
      Visual: forma `fire` escalada pelo voo; o rastro `ember` fica mais denso conforme cresce; núcleo amarelo-branco no fim do voo.
      Evolução (nv5): **«Llamarada»**: ×1,4 dano, bola 20 % maior e, no impacto, **estoura numa estrela de 5 braços** (forma do kanji 大: um braço para cima, dois na horizontal, dois em diagonal para baixo), cada braço uma faixa de 64 px que dá 50 % do dano e 1 queimadura a quem toca (uma vez por inimigo).
      `evoMods`: `{ t: '×1,4 daño y, al impactar, la bola estalla en una estrella de fuego de cinco brazos que quema a los de alrededor', m: { dmg: 1.4, size: 1.2, star: 5, radius: 64 } }`
      Melhoria associada: nenhuma nova. Condição fica `atk` (Potencia).
      Números: dmg 18, cd 0,52, speed 310, life 1,6, size 7, `burn: 1`, `grow: 0.5`; escada nova `ember` (+1 projétil / +45 % dano / −25 % recarga / **+1 projétil e as brasas crescem 50 % mais** [`grow: 0.75`], no lugar da perfuração) → harness nv1 34,6 (1,06), nv5 201 (1,32), evo 281 (1,00). O harness não conta o crescimento (+20–35 % na prática, depende da distância) nem a estrela.
      `desc`: «Una brasa que crece mientras vuela: cuanto más lejos está el enemigo, más grande y más daño hace.»
      Custo: no spawn do projétil guardar a origem (`ox, oy`) e o `grow` no payload; no acerto (`combat.js` ~2250, onde os outros tipos têm `X.flyHit`/`X.poisonHit`) um `X.fireHit(pl, p, e)` que aplica o fator e, com `star`, chama `X.fireStar`. Escala do desenho em `projectile.js` (ler `p.grow`). Escada `ember` em `LADDERS`. Forma da estrela em `vfx-fire.js` (`FX.fireBlastStar`).
      Riscos: é o inicial; no nv1 o dano perto (inimigo encostado) **não muda**, então ninguém fica mais fraco. Com «Impulso» (`pspd`) o projétil chega mais longe mais rápido: o fator é por distância, não por tempo, então não dobra. Fantasma: projétil com `ghost` cresce igual (só visual) e a estrela sai sem dano.
  B: **brasa que quica no chão.** Ao errar ou acabar a vida, quica uma vez e solta faíscas. Repete o `hop` da Bomba Germen (Planta).
  C: **só balanceamento.** Escada sem perfuração e evolução `{ dmg: 1.5, count: 1, size: 1.3 }`. Barato, continua sem cara.

---

## Lanzallamas (`flamethrower`, «Flamethrower»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `jet` (cone `flamejet` sustentado), dmg 9 por tique a cada 0,085 s durante 0,46 s, cd 1,05, raio 118, largura 22. nv1 61,2 (**1,87 ▲**), nv5 459 (**3,01 ▲**), evo 1835 (**6,38**). Também é o acendedor mais rápido do jogo (1 acúmulo por tique).
Problema / oportunidade: forte demais e sem nada além do número; o modelo exagera a área, mas o alvo único também está alto.

Fantasia: o lança-chamas que vai esquentando: quanto mais tempo no mesmo alvo, mais derrete.

Alternativas
  A (recomendada): **«Calor».** Cada tique seguido no **mesmo inimigo** soma +12 % de dano para ele, até ×2 (em ~0,7 s). Se o inimigo sai do jato por 0,25 s, o calor dele zera. Dano base cai de 9 para 6. Vira o golpe de **foco**: derrete quem fica na frente, rende menos varrendo a horda (o oposto da Onda Ígnea).
      Visual: o jato muda de cor pela ponta: laranja → amarelo → núcleo branco quando o alvo está no calor máximo; o inimigo no máximo solta fumacinha preta (`FX.scorch`).
      Evolução (nv5): **jato contínuo («Llama azul»).** ×1,2 dano, recarga ×0,74 (fica igual à duração: o jato não apaga enquanto houver inimigo na mira) e o teto do calor vai a ×2,5. Muda o golpe de rajadas para canalizado. O núcleo fica azul.
      `evoMods`: `{ t: '×1,2 daño, el chorro no se apaga mientras haya un enemigo en la mira y el calor sube hasta ×2,5', m: { dmg: 1.2, cd: 0.74, heatMax: 2.5 } }`
      Melhoria associada: nenhuma nova. Condição fica `cd` (Reflejos).
      Números: dmg **6**, cd 1,05, raio 118, largura 22, dur 0,46, rate 0,085, `burn: 1`, `heat: 0.12`, `heatMax: 2`; escada nova `flame` (+40 % dano / +30 % alcance e +15 % grosso / −20 % recarga / +35 % duração e +30 % dano), no lugar da escada `jet` (que segue para o Rayo Burbuja) → harness nv1 40,8 (1,24), nv5 163 (1,07), evo 264 (0,94). O calor não está no modelo: no alvo único, +25 % médio no nv1 e até +60 % no evo.
      `desc`: «Un chorro de fuego sostenido en la mira. Cuanto más tiempo quema al mismo enemigo, más daño le hace.»
      Custo: no campo `jet`, um `Map` inimigo → {calor, último tique}; `jetStrike` (`combat.js:1020`) passa o dano por `X.jetHeat(f, e, dmg)` quando `m.heat`. Nada no motor muda para o Rayo Burbuja. A evolução reusa o recast que já existe (`jet()` reinicia o campo se ele ainda vive, `combat.js:1057`), então "contínuo" é só número. Cor do jato: ramo no `FX.beam` de `flamejet` lendo `f.heatPeak` (vfx-fire.js).
      Riscos: o jato contínuo evoluído com «Reflejos» pode baixar a recarga abaixo da duração: sem efeito extra, já fica contínuo. Fantasma: o calor é por cliente; o visual do jato não depende dele (a cor da ponta pode ficar só no dono). Junto com o bug de props (achado 1).
  B: **jato duplo em V** na evolução (dois jatos a ±22°), base só com números. Mais área, sem mudar o papel.
  C: **só balanceamento**: dmg 9 → 6 e escada `flame`. Tira o ▲, continua sem cara.

---

## Giro Fuego (`fire-spin`, «Fire Spin»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `orbit` com anel `firearc`, 3 chamas, dmg 14, rehit 0,3, raio 62, speed 2,4. nv1 17,6 (**0,54 ▼**), nv5 119 (0,78), evo 326 (1,13). «Órbita extra» (`syn_orbit`) já foi escrita para ele («Los anillos de fuego ganan otra órbita por fuera»).
Problema / oportunidade: fraco no começo e igual a Tornado/Poder Pasado. No jogo, Fire Spin **prende** o alvo.

Fantasia: um redemoinho de fogo que agarra quem encosta e o arrasta na roda.

Alternativas
  A (recomendada): **chamas que prendem.** O inimigo tocado por uma chama (não chefe) é **arrastado junto com ela** por 0,6 s (`hold`) e solto com um leve empurrão para fora; cada inimigo só pode ser preso de novo depois de 1,5 s. Defesa ativa: tira os inimigos do caminho e os segura para levar mais toques.
      Visual: o inimigo preso ganha um laço de chama girando nele e uma linha curta de brasas até a chama que o leva.
      Evolução (nv5): **anel fechado («Fuego Sagrado»)**: ×1,5 dano, +15 % raio e as chamas se juntam num **anel contínuo** (rosca de fogo dourado-branco, sem buracos) que dana a cada 0,3 s quem está na faixa (raio ±14 px) e prende 0,4 s quem cruza. Muda de "orbes que batem" para "muralha que ninguém atravessa".
      `evoMods`: `{ t: '×1,5 daño, +15% radio y las llamas se cierran en un anillo de fuego continuo que quema y atrapa a todo el que lo cruza', m: { dmg: 1.5, radius: 1.15, ring: 1 } }`
      Melhoria associada: «Órbita extra» (já existe). **Condição muda de `rgn` para `syn_orbit`.**
      Números: dmg **18**, cd 0,30, count 3, raio 62, speed **3,0**, size 9, `burn: 1`, `hold: 0.6`; escada `orbit` sem mudança → harness nv1 28,3 (0,86), nv5 191 (1,26), evo 330 (1,17). O prender não está no modelo.
      `desc`: «Llamas que giran a tu alrededor. Atrapan un momento a los enemigos que tocan y los arrastran con ellas.»
      Custo: no acerto de orbe (`resolve`, `combat.js` ~2116+) `X.spinHold(p, e)` marca `e.heldT/e.heldOrb`; o movimento do preso fica num `fieldTick` próprio (`kind: 'fireHold'`) para não tocar `enemy.js`. A evolução troca o desenho dos orbes por `VFX.drawFireRing` e o dano por um teste de faixa (anel interno/externo) no mesmo tique de `orbit()`.
      Riscos: **cooperativo**: no cliente, inimigos são cópias remotas e não podem ser movidos (o Vendaval tem o mesmo limite, `combat.js:1469` pula `e.remote`). No cliente o Giro Fuego só dana. Inimigos presos ficam perto do jogador: com 0,6 s e soltura para fora, o risco é pequeno; medir. O anel evoluído com «Órbita extra» vira dois anéis concêntricos (lindo, mas dobra o dano por área: conferir no balance). Orbes não usam `ghostCast` (vão por `ghostOrbit`, `combat.js:2024`): o prender nunca roda em fantasma, certo.
  B: **anel que se abre e fecha.** Repete o `breathe` do Tornado.
  C: **só balanceamento**: dmg 18 e speed 3,0, condição `syn_orbit`.

---

## Onda Ígnea (`heat-wave`, «Heat Wave»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `pulse`, dmg 13, cd 1,25, raio 60. nv1 18,4 (**0,56 ▼**), nv5 84 (**0,55 ▼**), evo 166 (**0,58 ▼**).
Problema / oportunidade: raio de corpo a corpo; mesmo `kind` da Onda Tóxica (que aplica 2 de veneno em área). Precisa de um papel que só ela tenha.

Fantasia: uma lufada de ar quente que **atiça** as chamas de quem já está pegando fogo.

Alternativas
  A (recomendada): **avivar.** A onda (raio 60 → 95) põe 1 queimadura em quem está limpo e **+3 em quem já está queimando** (`stoke: 3`). Só precisa saber "queima ou não" (bit `e.net.st & 1`), então funciona igual no cliente. É o multiplicador da horda: depois de um Lanzallamas ou de uma Rueda Fuego, a onda leva todo mundo a 8 de uma vez, pronto para o Sofoco detonar.
      Visual: `drawPulse` com crista branco-amarela e **linhas de ar quente tremendo** atrás da frente (heat haze), não fogo sólido; nos inimigos avivados, uma labareda sobe no corpo (`FX.stoke`).
      Evolução (nv5): **«Miragem»**: ×1,5 dano, +15 % raio e a onda deixa o **ar ardendo 2,5 s** no círculo que percorreu: a cada 1 s, quem estiver dentro e já queimando ganha +1 queimadura (o que também renova os 3 s, então a queimadura não apaga lá dentro). Vira zona de controle.
      `evoMods`: `{ t: '×1,5 daño, +15% radio y la onda deja el aire ardiendo 2,5 s: dentro, las quemaduras no se apagan y suben solas', m: { dmg: 1.5, radius: 1.15, haze: 2.5 } }`
      Melhoria associada: nenhuma nova. **Condição muda de `hp` para `area` (Extensión).**
      Números: dmg **14**, cd 1,25, raio **95**, `burn: 1`, `stoke: 3`; escada nova `heatwave` (+45 % dano / +25 % radio / −25 % recarga / **+45 % dano e aviva 1 a mais** [`stoke: 4`]) → harness nv1 31,4 (0,96), nv5 109 (0,71), evo 163 (0,58). O avivar e a miragem não estão no modelo e são o grosso do valor: +3 acúmulos em 8 inimigos no nível 15 ≈ +70 de dano/s na horda durante 3 s.
      `desc`: «Una onda de calor sale de ti en 360°. Aviva el fuego: a los enemigos que ya se queman les suma 3 quemaduras.»
      Custo: no acerto do `pulse` (`combat.js:1749`) trocar a queimadura por `X.stoke(pl, e, m)` quando `m.stoke` (aplica `burn` ou `stoke`). A miragem é um campo novo `kind: 'haze'` com `fieldTick` em `combat-fire.js`, empurrado no fim do pulso (no mesmo lugar do `X.sludgeMoat`, `combat.js:1683`). Desenho `VFX.drawHeatHaze` (círculo de ondulações, sem preenchimento forte, para não poluir).
      Riscos: com «Virulencia» o avivar soma mais 1. Se o dono quiser Onda Ígnea como **detonador** (alternativa B), Sofoco perde parte do papel. Fantasma: pulso com `ghost` só desenha; a miragem sai com `ghost` e não aplica.
  B: **onda detonadora**: Combustão leve (`combust: 0.8`) em todo queimado tocado. Forte, mas compete com o Sofoco e deixa o tipo com detonação demais.
  C: **só balanceamento**: raio 95 e dmg 14. Continua sendo a Onda Tóxica laranja.

---

## Fuego Fatuo (`will-o-wisp`, «Will-O-Wisp»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `turret` parada atrás do jogador (forma `wisp`, dispara `fire`), dmg 15, rate 0,55, dur 6, cd 3,5, alcance 300. Harness nv1 46,8 (1,43), nv5 398 (2,61 ▲), evo 1343 (4,67); **real** (achado 2) nv1 ~27 (0,83), nv5 ~155 (1,02), evo ~522 (1,81).
Problema / oportunidade: é o Sustituto (Normal) com outra cor. A evolução real ainda é alta.

Fantasia: o fogo-fátuo das lendas: uma luz que flutua sozinha até os viajantes e os desvia do caminho.

Alternativas
  A (recomendada): **lanterna errante.** A lanterna **flutua devagar (45 px/s) até o centro do grupo de inimigos mais próximo** (até 260 px dela) e paira ali, disparando chamas curtas (alcance 150) em quem está em volta. Única torreta que se move até a briga; o Sustituto fica parado atrás de você.
      Visual: forma `wisp` com paleta nova `wisp` (azul-violeta, núcleo branco), balanço senoidal, rastro de faíscas frias; os disparos são chaminhas azuis pequenas.
      Evolução (nv5): **«lanterna enganadora»**: ×1,4 dano, dispara mais rápido, dura 30 % mais e **atrai devagar** (30 px/s) os inimigos num raio de 90 px dela (chefes não). Afasta a horda de você.
      `evoMods`: `{ t: '×1,4 daño, dispara más rápido, dura más y atrae poco a poco a los enemigos cercanos (los jefes no)', m: { dmg: 1.4, rate: 0.85, dur: 1.3, lure: 30 } }`
      Melhoria associada: «Torreta extra» (já existe). **Condição muda de `cd` para `syn_turret`.**
      Números: dmg **14**, cd **4,0**, rate **0,45**, dur **4,5**, count 1, alcance **150**, speed 260, `burn: 1`, `roam: 45`; escada nova `wisp` (+40 % dano / dispara 25 % mais rápido / **+1 a la vez e +50 % duração** / +40 % dano). Real (fórmula corrigida): nv1 ~31 (0,95), nv5 ~129 (0,85), evo ~251 (0,87). Harness atual (superestima): nv1 35 (1,06), nv5 257 (1,69), evo 551 (1,95).
      `desc`: «Un fuego fatuo que flota hacia el grupo de enemigos más cercano y les dispara llamas que queman.»
      Custo: no ramo `turret` de `updateFields` (`combat.js:1722`), `if (f.m.roam && X.wispRoam) X.wispRoam(f, dt)` (move a lanterna e, com `lure`, puxa inimigos no host). Paleta `wisp` e desenho em `vfx-fire.js`. Escada `wisp` em `LADDERS`.
      Riscos: atração só no host (mesmo limite do Vendaval). Uma lanterna no meio da horda é alvo de nada (inimigos não atacam torretas), sem risco novo. Fantasma: a torreta com `ghost` anda igual (posições locais) e não dana.
  B: **lanterna de queimadura pura**: disparos sem dano direto, 2 queimaduras cada. Papel claro (acender de longe), mas o harness leria 0 e o jogador sente "não faz nada" até o tique.
  C: **só balanceamento**: torreta parada, números acima. Tira o ▲ real, continua igual ao Sustituto.

---

## Rueda Fuego (`flame-wheel`, «Flame Wheel»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `trail` físico, poças `groundfire`, dmg 10, cd 0,28, raio 28, dur 2,6. nv1 35,7 (1,09), nv5 105 (0,69), evo 236 (0,82). Confiança `baixa`.
Problema / oportunidade: é o Tóxico (Veneno) em laranja.

Fantasia: uma roda de fogo que ganha embalo: quanto mais reto você corre, mais quente fica.

Alternativas
  A (recomendada): **embalo.** O golpe guarda um «calor de rodada» (0 → 1 em 1,2 s) enquanto você corre (velocidade > 70 % da máxima) sem virar mais de ~35° a cada 0,2 s; parar ou virar forte esfria. O rastro sai com dano × (1 + 0,6 × embalo) e raio × (1 + 0,3 × embalo). Premia correr em linha (puxar a horda e cortar por ela), diferente do Tóxico, que rende parado em volta.
      Visual: uma roda de chamas girando em volta do sprite, que cresce e acelera com o embalo; no máximo as poças saem com núcleo branco.
      Evolução (nv5): **círculo de fogo.** ×1,5 dano, poças maiores e mais longas e, **se você fechar um círculo com o rastro** (passar a menos de 30 px de uma poça deixada há mais de 1 s, com área do laço ≥ 6000 px²), **tudo dentro do laço estoura**: 3× o dano da poça e 3 queimaduras (recarga interna 1,5 s).
      `evoMods`: `{ t: '×1,5 daño, charcos más grandes y duraderos y, si cierras un círculo con el rastro, todo lo de dentro estalla en llamas', m: { dmg: 1.5, radius: 1.15, dur: 1.2, loopBurst: 3 } }`
      Melhoria associada: nenhuma nova. Condição fica `spd` (Carrera), que combina com o embalo.
      Números: dmg **12**, cd 0,28, raio 28, dur 2,6, `burn: 1`, `rolling: 1`; escada `trail` sem mudança → harness nv1 42,9 (1,30), nv5 126 (0,83), evo 217 (0,77). Embalo e laço fora do modelo (confiança `baixa` de qualquer jeito).
      `desc`: «Corres envuelto en una rueda de fuego. Si sigues en línea recta, la rueda se calienta y el rastro quema más.»
      Custo: `X.rollHeat(pl, m, dt)` em `combat-fire.js` (lê a posição anterior do jogador; chamado em `trailPatch`, `combat.js:895`, que já roda a cada 0,28 s). Laço: guardar os centros das poças com tempo, testar fechamento e ponto-dentro-de-polígono contra `foes` do retângulo. Roda em volta do sprite: `FX.flameWheel` (vfx-fire.js).
      Riscos: o laço é a coisa mais difícil de descobrir sozinho; a `desc` evoluída explica, mas pode ficar invisível para muitos. O limite de 18 poças por jogador (`combat.js:907`) limita o tamanho do laço (~18 × 0,28 s = 5 s de corrida): suficiente. Fantasma: rastro com `ghost` desenha; o embalo do fantasma é calculado pelo movimento da cópia (só visual).
  B: **só o laço**, já no nv1. Mais marcante, mas difícil para quem está começando.
  C: **só balanceamento**: dmg 12.

---

## Nitrocarga (`flame-charge`, «Flame Charge»): Fogo, modo Funcionamento + Balanceamento + Visual

Hoje: `dash` físico genérico, dmg 19, cd 0,8, alcance 115, largura 36. nv1 25,5 (0,78), nv5 103 (0,67), evo 273 (0,95).
Problema / oportunidade: Golpe Aéreo (crítico), Pájaro Osado (preparação/remate), Choque Anímico (boliche) e Abrecaminos já têm cara. Este não. No jogo, Flame Charge **sobe a Velocidade**.

Fantasia: cada investida bota mais nitro no tanque.

Alternativas
  A (recomendada): **Nitro.** Cada inimigo atravessado dá **+1 Nitro** (máx. 5, dura 4 s, renova): +5 % de velocidade de movimento e +8 % de dano do próprio Nitrocarga por acúmulo. Quanto mais cheia a horda, mais rápido e forte você fica.
      Visual: chamas saindo dos pés que crescem com o Nitro; ao chegar a 5, o rastro do dash fica azul.
      Evolução (nv5): **detonador.** ×1,5 dano, −15 % recarga, Nitro até 7 e, ao atravessar um inimigo queimando, **Combustão** nele (`combust: 1`). O golpe físico que estoura o fogo que os outros acenderam.
      `evoMods`: `{ t: '×1,5 daño, -15% recarga, hasta 7 de Nitro y, al atravesar a un enemigo quemado, su quemadura estalla de golpe (Combustión)', m: { dmg: 1.5, cd: 0.85, nitro: 7, combust: 1 } }`
      Melhoria associada: «Embiste» (já existe). **Condição muda de `spd` para `syn_dash`.**
      Números: dmg **22**, cd 0,8, alcance 115, largura 36, `burn: 1`, `nitro: 5`; escada `dash` sem mudança → harness nv1 29,5 (0,90), nv5 119 (0,78), evo 210 (0,74). Fora do modelo: até +40 % (Nitro) e a Combustão na evolução.
      `desc`: «Te lanzas envuelto en llamas. Cada enemigo que atraviesas te da Nitro: más velocidad y más daño en la próxima carga.»
      Custo: no `dash` genérico (`combat.js:858`), ao fim do laço de acertos, `if (m.nitro && X.nitro) X.nitro(pl, m, n)`; a velocidade entra como multiplicador temporário no jogador (`pl.nitroT/pl.nitroN`, lido onde o `spdMul` é aplicado em `player.js`). A Combustão chama o mesmo `X.combust`.
      Riscos: velocidade extra empilha com «Carrera» e Viento Afín; teto de 5–7 acúmulos segura. Fantasma: o dash fantasma não move o jogador (`combat.js:874`), então não dá Nitro: certo.
  B: **linha de fogo**: o dash deixa uma faixa reta queimando 1,5 s. Repete Rueda Fuego.
  C: **só balanceamento**: dmg 22.

---

## Buffs: Día Soleado e Sol Matinal

Sem proposta de mudança: funcionam, têm papel claro e o clima de sol já os diferencia. Uma sinergia nova aparece sozinha: **Sol Matinal mantém a vida cheia, o que mantém a Erupción no máximo**. Se o dono quiser mexer: Día Soleado poderia também alongar a queimadura (+1 s) enquanto ativo, mas isso mexe em `enemy.js` para um buff; não recomendo agora.

---

## Ataque novo 1: Puño Fuego (`fire-punch`, «Fire Punch»): Fogo, modo Novo

Hoje: não existe. Fogo não tem corpo a corpo.

Fantasia: um soco que transforma o inimigo numa tocha viva que queima os próprios amigos.

Alternativas
  A (recomendada): **tocha.** Soco curto à frente (`melee`, físico), 2 queimaduras, empurrão leve. O inimigo socado vira **tocha** por 3 s: a cada 0,5 s põe 1 queimadura em todo inimigo a até 44 px dele (sem dano direto da tocha; a queimadura é o dano). No máximo 2 tochas por jogador (a mais velha apaga). Como a horda anda junta atrás de você, a tocha acende o grupo. Nenhum outro golpe usa o inimigo como fonte de estado (Infestação divide dano, não espalha estado; Choque Anímico arremessa, não acende).
      Visual: soco com `impact` laranja; o inimigo-tocha ganha uma labareda alta no topo (`VFX.drawTorch`) e faíscas que pulam até os vizinhos a cada tique.
      Evolução (nv5): **tocha arremessada.** ×1,5 dano, tocha 4,5 s e o soco **joga o inimigo** (não chefe) no centro do grupo mais denso a até 160 px; ao cair, pequena explosão (raio 44, 50 % do dano) e a tocha acende ali no meio.
      `evoMods`: `{ t: '×1,5 daño, antorcha más larga y el puñetazo lanza al enemigo en llamas al medio del grupo más cercano (los jefes no)', m: { dmg: 1.5, torch: 4.5, torchThrow: 1 } }`
      Melhoria associada: «Incendio» combina (a tocha que morre passa o fogo), mas a condição fica `atk` (Potencia) para não amarrar duas evoluções na melhoria nova.
      Números: dmg 30 (o motor dá +20 % e +25 % de alcance a todo `melee`: fica 36 / raio 45), cd 0,9, raio 36, arc 1,2, knock 60, `burn: 2`, `torch: 3`, `torchR: 44`; escada nova `punch` (+40 % dano / **raio da tocha 57** / −25 % recarga / +1 s de tocha e +40 % dano). **Sem** o degrau "360°" do `melee` genérico (viraria várias tochas por soco) → harness nv1 40,0 (1,21), nv5 105 (0,69), evo 157 (0,56). A tocha não está no modelo: ~2–3 vizinhos levando 2 acúmulos/s.
      `desc`: «Un puñetazo de fuego. El enemigo golpeado se convierte en una antorcha unos segundos y quema a los que tiene cerca.»
      `PHYSICAL`: sim.
      Custo: `melee` (`combat.js:508`) com `if (m.torch) { X.firePunch(pl, m); return; }` em `combat-fire.js`; tocha como campo `kind: 'torch'` preso ao inimigo (`fieldTick`), segue `e.x/e.y` e acaba se ele morrer. Arremesso: `hit()` com `dx, dy` apontando para o centróide e `knock` alto (o mesmo empurrão de sempre, não precisa mover inimigo à mão). Escada `punch`. `player.cast`: `Attack`.
      Riscos: com «Virulencia», a tocha põe 2 por tique (forte em horda; medir). Cooperativo: a tocha segue a cópia remota (posições sincronizadas) e a queimadura vai por `'b'`: funciona no cliente. O arremesso usa o empurrão normal, que já funciona em remoto. Fantasma: soco e tocha sem efeito (campo com `ghost`).
  B: **Patada Ígnea** (`blaze-kick`): chute com +15 % de crítico; o crítico põe 3 queimaduras. Parecido demais com Veneno X (crítico condicionado).
  C: **Colmillo Ígneo** (`fire-fang`): mordida que segura e mastiga 3 vezes. Repete Mordisco (Sombrio) e a nuvem de Carantoña.

---

## Ataque novo 2: Erupción (`eruption`, «Eruption»): Fogo, modo Novo

Hoje: não existe (o nome era a evolução da Onda Ígnea, que não aparece mais). Fogo não tem artilharia.

Fantasia: o vulcão interior: com saúde, cospe uma chuva de rochas de lava; ferido, só umas poucas.

Alternativas
  A (recomendada): **artilharia pela vida.** `meteor`, mas as rochas **saem do Pokémon** num arco visível (parábola) e caem nos inimigos próximos (sorteio entre os 6 mais perto). Quantidade = `max(1, round(count × vida/vidaMáx))` e dano × (0,6 + 0,4 × vida/vidaMáx). Com vida cheia, 4 rochas; com metade, 2. É o golpe que premia jogar sem levar dano (e conversa com Sol Matinal, Vigor, Coraza). O único efeito do jogo que escala com a **sua** vida.
      Visual: forma nova `lavarock` (rocha escura com rachaduras laranja e brilho), arco com rastro de fumaça, impacto `FX.burst` laranja + mancha escura no chão por 0,5 s; o Pokémon solta um jorro de fumaça para cima no lançamento.
      Evolução (nv5): **rocha gigante.** ×1,5 dano, +15 % raio e, **com vida ≥ 90 %**, sai também uma rocha gigante (raio ×2, dano ×2) sobre o maior grupo de inimigos a até 300 px.
      `evoMods`: `{ t: '×1,5 daño, +15% radio y, con la vida casi llena, cae además una roca gigante sobre el grupo más grande', m: { dmg: 1.5, radius: 1.15, giant: 1 } }`
      Melhoria associada: «Lluvia extra» (`syn_meteor`, já existe: +1 rocha e queda 20 % mais rápida). Condição: **`hp` (Vigor)**, coerente com a mecânica.
      Números: dmg 44, cd 2,4, count 4, raio 48, fall 0,7, `burn: 2`, `hpScale: 1`; escada nova `eruption` (+1 rocha / +45 % dano / +25 % radio / +2 rochas e −20 % recarga) → harness (vida cheia) nv1 45,0 (1,36), nv5 102 (0,67), evo 173 (0,61). Confiança `baixa` (meteor). Com meia vida, ~metade disso.
      `desc`: «El volcán que llevas dentro escupe rocas de lava sobre los enemigos. Con la vida llena salen todas; con menos vida, menos.»
      Custo: `meteors()` (`combat.js:809`) com `if (m.hpScale && X.eruption) { X.eruption(pl, m); return; }`; os campos continuam `kind: 'meteor'` (o impacto e a «Lluvia extra» funcionam sem mudança) com `f.ox, f.oy` (origem) para o desenho em arco em `drawAirFields`. Rocha gigante: um campo `meteor` a mais com `r` e `dmg` dobrados. Forma `lavarock` em `vfx-fire.js`. Escada `eruption`.
      Riscos: o jogador sente o golpe "sumir" quando está apanhando, o momento em que mais precisa; é o preço da fantasia (decisão do dono). Fantasma: a cópia do aliado tem `hp`? Se não estiver sincronizado, o fantasma sempre mostra 4 rochas (só visual).
  B: **gêiseres ao redor**: anel de colunas de lava em volta do jogador (como `quake` em círculo). Mais simples, sem a regra da vida.
  C: **rochas que deixam lava**: cada impacto deixa uma poça `groundfire` 1,5 s. Repete Rueda Fuego e as poças de Veneno.

---

## Ataque novo 3: Sofoco (`overheat`, «Overheat»): Fogo, modo Novo

Hoje: não existe (era o nome da evolução do Lanzallamas). Fogo não tem golpe de carga nem nada que **use** a queimadura.

Fantasia: o Pokémon fica branco de calor e solta tudo de uma vez; quem já estava pegando fogo explode.

Alternativas
  A (recomendada): **o detonador.** `charge`: 0,6 s de carga (o Pokémon brilha branco, ar tremendo em volta) e solta uma **rajada curta e grossa** à frente (alcance 170, largura 56). Quem não queima leva o dano e 1 queimadura; quem **já queima** leva o dano e **Combustão ×1,5**. É o fecho do ciclo: Lanzallamas/Onda Ígnea acendem e avivam, Sofoco estoura.
      Visual: carga com partículas sendo sugadas e o sprite clareando; rajada `BEAM_DRAW.overheat` (cone branco-amarelo com borda laranja, curta e larga); em cada combustão, `FX.combust`.
      Evolução (nv5): **combustão em volta.** ×1,5 dano, rajada 20 % mais grossa e a Combustão também acontece em **todo inimigo queimando a até 220 px de você** (linhas de chama saem deles para o Pokémon antes da rajada). Vira o "limpa-tela" do tipo.
      `evoMods`: `{ t: '×1,5 daño, rayo más grueso y la Combustión alcanza también a todos los enemigos quemados a tu alrededor', m: { dmg: 1.5, width: 1.2, combustAll: 220 } }`
      Melhoria associada: **«Incendio»** (`syn_blaze`, nova). Condição de evolução: `syn_blaze`.
      Números: dmg 60, cd 3,2, charge 0,6, raio 170, largura 56, `burn: 1`, `combust: 1.5`; escada `charge` genérica (+45 % dano / +30 % alcance e grosso / carga mais rápida e −20 % recarga / +50 % dano) → harness nv1 25,7 (0,78), nv5 93 (0,61), evo 152 (0,54). **O modelo não vê a Combustão**, que é o golpe: com 4 inimigos a 8 acúmulos no nível 15, ~4 × 220 = ~880 de uma vez a cada ~3,8 s.
      `desc`: «Te cargas de calor y sueltas una llamarada enorme delante de ti. A los enemigos que ya se queman les estalla toda la quemadura de golpe.»
      Custo: `chargeUp`/`beam` já existem (`combat.js:1209`, `541`); o acerto do `beam` chama `X.combust` quando `m.combust`; `combustAll` roda no disparo, antes do raio. `BEAM_DRAW.overheat` em `vfx-fire.js`. Mais o gancho cooperativo da Combustão (código `'c'`).
      Riscos: o mais difícil de balancear do tipo, porque o valor depende dos outros golpes de Fogo equipados. Sozinho é fraco (0,6–0,8): por design. Em chefe, o teto de 4 % da vida segura. Fantasma: carga e rajada aparecem (`charge` já funciona em `ghostCast`); a Combustão não roda.
  B: **Sofoco fiel ao jogo**: rajada enorme, e depois «Sobrecalentado»: seus golpes de Fogo recarregam 20 % mais devagar por 2 s. Fantasia certa, mas castigo em ataque automático irrita.
  C: **Sofoco sem Combustão**: só um raio enorme. Repete Hiperrayo (Normal).

---

## Pacote visual (para o `ataque-vfx`)

`js/entities/vfx-fire.js` (novo, carregado depois de `vfx-poison.js`; sempre `vis.pal` por causa da skin de Halloween):
- Formas: `lavarock` (Erupción), escala por voo no `fire` (Ascuas), paleta `wisp` azul-violeta (Fuego Fatuo), paleta `blueflame` (núcleo do Lanzallamas evoluído e do Nitro cheio).
- `FX`: `fireBlastStar` (estrela 大), `scorch` (fumaça no calor máximo), `stoke` (labareda ao avivar), `combust` (clarão + coluna + número), `emberHop` (brasas do «Incendio»), `flameWheel` (roda em volta do sprite), `loopBlaze` (laço da Rueda Fuego), `nitroFlames`, `overheatCharge`.
- `VFX`: `drawFireRing` (anel contínuo do Giro Fuego evoluído), `drawHeatHaze` (miragem), `drawTorch` (tocha no inimigo), `BEAM_DRAW.overheat`, ramo de cor do `flamejet` por calor.
- Preview: estender `tools/fogo-ataques-preview.html` com os 3 novos e as evoluções (cuidado com a alteração local não commitada).

---

## Tabela-resumo do tipo

Harness com os números propostos (rodado numa cópia do catálogo, fora do repo). Mediana global nv1 32,7 · nv5 152,5 · evo ~282–288. Em parênteses a razão. "Fora" = valor que o modelo não vê.

| id | modo | recomendada | nv1 | nv5 | evo | fora do modelo |
|---|---|---|---|---|---|---|
| `ember` | Func.+Bal.+Vis. | A: cresce com a distância; evo estrela 大 | 34,6 (1,06) | 201 (1,32) | 281 (1,00) | crescimento, estrela, burn |
| `flamethrower` | Func.+Bal.+Vis. | A: «Calor» no mesmo alvo; evo jato contínuo | 40,8 (1,24) | 163 (1,07) | 264 (0,94) | calor (+25–60 % alvo único), burn |
| `fire-spin` | Func.+Bal.+Vis. | A: chamas que prendem; evo anel fechado | 28,3 (0,86) | 191 (1,26) | 330 (1,17) | prender, burn |
| `heat-wave` | Func.+Bal.+Vis. | A: avivar (+3); evo miragem | 31,4 (0,96) | 109 (0,71) | 163 (0,58) | avivar, miragem, burn |
| `will-o-wisp` | Func.+Bal.+Vis. | A: lanterna errante; evo atrai | real ~31 (0,95) | real ~129 (0,85) | real ~251 (0,87) | atração, burn (harness: 1,06 / 1,69 / 1,95) |
| `flame-wheel` | Func.+Bal.+Vis. | A: embalo; evo laço que estoura | 42,9 (1,30) | 126 (0,83) | 217 (0,77) | embalo, laço, burn |
| `flame-charge` | Func.+Bal.+Vis. | A: Nitro; evo Combustão | 29,5 (0,90) | 119 (0,78) | 210 (0,74) | Nitro, Combustão, burn |
| `fire-punch` (novo) | Novo | A: tocha; evo tocha arremessada | 40,0 (1,21) | 105 (0,69) | 157 (0,56) | tocha, explosão, burn |
| `eruption` (novo) | Novo | A: rochas pela vida; evo rocha gigante | 45,0 (1,36)* | 102 (0,67)* | 173 (0,61)* | *com vida cheia; burn 2 |
| `overheat` (novo) | Novo | A: detonador; evo combustão em volta | 25,7 (0,78) | 93 (0,61) | 152 (0,54) | Combustão (o golpe inteiro) |
| `sunny-day`, `morning-sun` | — | sem mudança | — | — | — | — |

Condições de evolução propostas: `ember` atk · `flamethrower` cd · `fire-spin` **syn_orbit** · `heat-wave` **area** · `will-o-wisp` **syn_turret** · `flame-wheel` spd · `flame-charge` **syn_dash** · `fire-punch` atk · `eruption` hp · `overheat` **syn_blaze**. Na tabela `evo`, o nome passa a ser o do próprio golpe (como nos outros tipos).

Escadas novas em `LADDERS`: `ember`, `flame`, `heatwave`, `wisp`, `punch`, `eruption`. Campos novos de golpe: `grow`, `star`, `heat`, `heatMax`, `hold`, `ring`, `stoke`, `haze`, `roam`, `lure`, `rolling`, `loopBurst`, `nitro`, `combust`, `combustAll`, `torch`, `torchR`, `torchThrow`, `hpScale`, `giant`. Nenhum `kind` novo.

Mudança de snapshot: sim (`--snapshot-update` depois da fase 4).

---

## Perguntas ao dono

1. **Combustão** como mecânica do tipo: aprova a ideia de *consumir* a queimadura para um estouro (Sofoco e Nitrocarga evoluída)? E o teto em chefe (4 % da vida máx. por combustão)?
2. **Melhoria nova**: uma só para o tipo («Incendio», queimadura passa ao morrer), como Virulencia/Lluvia extra, ou quer uma por ataque novo? Nome «Incendio» ou «Propagación»?
3. **Tag nova «Quemadura»** em todos os golpes de Fogo (aparece como chip nas cartas, como «Encharcado» na Água): ok?
4. **Erupción** fica mais fraca com a vida baixa (fiel ao jogo). Aceita esse risco ou prefere a alternativa B (gêiseres sem regra de vida)?
5. **Giro Fuego** prendendo inimigos não funciona no cliente cooperativo (como o Vendaval). Aceitável?
6. **Lanzallamas**: confirma o corte de dano (9 → 6 por tique, compensado pelo Calor)? É o maior corte do pacote e o golpe que mais gente usa.
7. **Bug de props do jato** (`combat.js:1043`) e **correção do harness para torretas**: corrigir agora, num commit separado da reforma?
8. Fichas em `docs/fichas/fogo.md` ou mover para `docs/ataques/fogo-fichas.md` como os outros tipos?
