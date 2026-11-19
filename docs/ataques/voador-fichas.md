# Voador (`flying`, "vento"): fichas de ataque, fase 1

Piloto do pipeline `pokesurvivor-ataques`. Modo assumido: **Novo / reformulação** (visual, funcionamento e balanceamento), no mesmo padrão de Planta (`f4e7d4ee`) e Fantasma (`25eefd9b`).
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo estão em **espanhol** (chave i18n). O nome PT-BR ao lado é o que `lang-pt.js` mostra, que no caso dos golpes é o nome oficial em inglês (ex.: `'Tornado': 'Gust'`).

---

## Fase 0: briefing

**O que existe** (`js/data/moves/flying.js`): 5 ataques de dano e 2 buffs. 103 Pokémon do jogo têm Voador, e `gust` é o golpe inicial de todo Pokémon com Voador como tipo principal (`START.flying`).

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `gust` | orbit | 22,2 (0,65) | 149,9 (0,98) | 410 (1,26) | É o inicial e começa fraco |
| `wing-attack` | melee | 41,0 (1,20) | 233 (1,52) | 570 (**1,75**, acima da faixa) | Forte demais no fim. A evolução do `melee` dá 360°, que o nv5 já deu, então na prática só soma ×1,9 de dano |
| `aerial-ace` | dash | 27,7 (0,81) | 112 (0,73) | 297 (0,91) | Fraco, mas a investida dá mobilidade e invulnerabilidade |
| `whirlwind` | shove | 36,1 (1,05) | 115 (0,75) | 207 (**0,64**, quase ▼) | Cai muito nos níveis altos |
| `air-slash` | homing | 32,7 (0,95) | 177 (1,15) | 478 (1,47) | Saudável. A evolução do `homing` é generosa |

(Score do harness `node tools/balance/ataques_balance.js --type flying`, e entre parênteses a razão sobre a mediana global: nv1 34,3, nv5 153,4, evo 326. Nenhum desses golpes tem burn, splash ou crit, só `knock`, que o modelo não conta.)

**Por que falta identidade:**
- Nenhum golpe tem evolução própria (`evoMods` vazio). Todos usam a do `kind`: mais dano, mais orbes, mais raio.
- **Não existe forma pixel de pena.** O `melee: 'feather'` do Ataque Ala desenha a forma `leaf` com a paleta de voador (`fx.js:116`). Também não há lâmina de ar própria: `air-slash` usa `crescent`, a mesma de Sucker Punch, de Sombra e do tipo Sombrio.
- `gust` e `aerial-ace` usam `wind`, um anelzinho de 13×11 px. `whirlwind` usa o `tornado` genérico, compartilhado com Torbellino e Tumba Arena.
- Papéis que o tipo não cobre: controle de multidão (só empurra, não segura), golpe carregado ou execução, projétil de área.
- O estado do tipo é `blind` (Desorientado: os tiros do inimigo saem tortos, `enemy.js:953`). Hoje nenhum golpe joga com isso além do efeito automático.

**Código:** Voador **não tem código próprio** no `combat.js`, então não há bloco para migrar. Tudo que for por id ou por campo novo deve nascer em `js/systems/combat-flying.js`, registrado com `G.Combat.register`, como Planta. Os ramos genéricos de `orbit`, `melee`, `dash`, `shove`, `vortex` e `cone` no `combat.js` ganham só a chamada `X.algo(...)` quando o campo existir.

**O que Voador precisaria em VFX** (`js/entities/vfx-flying.js`, carregado depois de `vfx-grass.js`, no padrão de `vfx-grass.js` e `vfx-water.js`):
- `SHAPES.feather`: pena branco-azulada com `spin`. É a forma-assinatura do tipo e serve para Ataque Ala, Respiro e as partículas de Desorientado.
- `SHAPES.airblade`: lâmina de ar fina e alongada (`dir`), com 2–3 fiapos de vento atrás. Mais aguda que `crescent`, para Tajo Aéreo e Aire Afilado.
- `PROJ_DRAW['gust']`: minitornado com fiapos para os orbes (o `projectile.js:191` já chama `PROJ_DRAW[mid]`; falta conferir se os orbes passam pelo mesmo ramo).
- `FX.windStreaks` (estela das investidas), `FX.featherBurst`, `FX.crossCut` (pode reusar a forma `cross` de Inseto), `FX.windWall` (anel de vento), `FX.hurricane` (funil grande com nuvem e detritos, no estilo `drawWhirlpool` de água ou `drawTornado` de planta), `FX.braveAura` (aura de fogo azul) e `FX.toss` (inimigo sobe e cai, com sombra).
- Paleta: a `flying` atual (`#283c66 … #ffffff`) puxa para o azul. Para o vento, vale uma variante `wind` mais branca e cinza, e o azul forte fica para Pájaro Osado.

---

## Gust (`gust`, ES «Tornado»): Voador, modo Funcionamento + Balanceamento

Hoje: `orbit`, 3 remolinos (`wind`) a 72 px, dmg 13, rehit 0,26 s. nv1 22,2 (0,65×), nv5 150 (0,98×), evo 410 (1,26×), com a evolução genérica do `orbit` (+2 orbes, ×1,7). É o golpe inicial do tipo e se sente fraco e "parado": os orbes giram longe do corpo e os inimigos entram pelo meio.
Problema / oportunidade: é o primeiro contato do jogador com Voador e não tem cara de vento. A evolução só soma orbes.

Fantasia: rajadas de vento que rodeiam o Pokémon e sopram para fora.

Alternativas
  A (recomendada): **remolinos que respiram.** Os 3 remolinos abrem e fecham o raio (±35 %, ciclo de 1,2 s), cobrindo também o espaço junto ao corpo. Continua sendo a órbita defensiva, e a diferença para as outras órbitas (Giro Fuego etc.) é que pulsa.
      Visual: `PROJ_DRAW['gust']` com minitornado e fiapos brancos que ficam para trás na rotação. Ao fechar, um anel tênue (`FX.ring` fino).
      Evolução (nv5): **«los remolinos se sueltan»**: +1 remolino, ×1,5 dano, +10 % de raio, e a cada 1,5 s um dos remolinos sai voando atrás do inimigo mais próximo (projétil teleguiado curto) e se refaz na órbita.
      `evoMods`: `{ t: '×1,5 daño, +1 remolino y cada 1,5 s uno sale disparado hacia el enemigo más cercano y vuelve a formarse', m: { dmg: 1.5, count: 1, radius: 1.1, fling: 1 } }`
      Melhoria associada: nenhuma nova. Já conversa com «Órbita extra» (`syn_orbit`) e «Impulso».
      Números iniciais: dmg 13 → **16**, cd 0,26, count 3, radius 72, speed 2,8, size 8, knock 40, `breathe: 0.35` → nv1 27,3 (0,80×), nv5 185 (1,20×), evo 365 (1,12×) sem contar os remolinos soltos. Faixa do tipo depois da reforma: ~31–44 no nv1.
      `desc`: «Tres remolinos de viento te escoltan; se abren y se cierran a tu alrededor como una respiración.»
      Custo: campo `breathe` lido em `orbit()` e em `ghostOrbit()` do `combat.js` (genérico, 3–4 linhas). `fling` em `combat-flying.js` (cria um projétil `homing` da posição do orbe e esconde o orbe por 1,5 s). `PROJ_DRAW['gust']` em `vfx-flying.js`.
      Riscos: o raio que pulsa muda o alcance real e o harness não vê. No cooperativo, o `ghostOrbit` precisa ler o mesmo `breathe` e a mesma fase (usar `now`, não um contador local), senão o aliado vê outro raio.
  B: **só balanceamento e visual.** Mesma mecânica, dmg 16, `PROJ_DRAW` novo, e evolução própria só de números (+1 orbe, ×1,6). Custo baixo, mas continua sem identidade.
  C: **remolinos que arrastam.** O empurrão vira tangencial: o inimigo tocado é levado na direção da rotação e se acumula num ponto da órbita. Controle mais forte, mas briga com o `knock` radial do Remolino e é física nova no `enemy.js`.

Pergunta ao dono: com a A, quer o `fling` (a evolução ganha ataque à distância) ou prefere uma evolução só defensiva?

---

## Wing Attack (`wing-attack`, ES «Ataque Ala»): Voador, modo Funcionamento + Balanceamento

Hoje: `melee`, físico, arco 1,9 (2,38 depois do bônus de corpo a corpo), dmg 14 (17 com o bônus), knock 70. nv1 41 (1,20×), nv5 233 (1,52×), evo 570 (**1,75×, acima da faixa**). A evolução genérica do `melee` dá «360°», que o nv5 já deu.
Problema / oportunidade: é um corte genérico de arco que só se diferencia pela cor. O fim de curva está forte demais.

Fantasia: duas asas abertas que batem, uma depois da outra.

Alternativas
  A (recomendada): **dois aletazos.** Cada lançamento dá 2 golpes, a asa esquerda e depois a direita (0,12 s de intervalo), cada um num arco deslocado para o seu lado. Reaproveita o campo `rapid` do Lengüetazo, que já repete o `meleeStrike` por `pending`. Só falta o deslocamento lateral do arco (`side`).
      Visual: forma nova `feather` saindo das pontas do arco, e `FX.slash` com rastro branco. Os dois arcos se cruzam na frente.
      Evolução (nv5): **«plumas afiladas»**: ×1,3 dano, e cada aletazo solta 3 penas que voam para a frente (projéteis curtos, perfuram 1).
      `evoMods`: `{ t: '×1,3 daño y cada aletazo suelta 3 plumas afiladas que salen hacia delante y atraviesan a un enemigo', m: { dmg: 1.3, feathers: 3 } }`
      Melhoria associada: nenhuma.
      Números iniciais: dmg 14 → **7** (8 com o bônus de corpo a corpo) × 2 golpes, `rapid: 2`, cd 0,55, radius 58, arc 1,9, knock 70 → contando os 2 golpes: nv1 38,6 (1,13×), nv5 220 (1,43×), evo 285 (0,88×) **mais** as penas (estimativa de +20–30 %).
      ⚠ O harness oficial não conta `rapid` (fica na coluna `extras`) e vai mostrar nv1 19,3 / nv5 110 / evo 143, com ▼. É um falso alarme do modelo.
      `desc`: «Dos aletazos seguidos, primero un ala y luego la otra, que barren y empujan.»
      Custo: campo `side` em `meleeStrike` (genérico, um deslocamento do `aim`). `feathers` em `combat-flying.js` (dispara projéteis com `vis.proj = 'feather'`). Forma `feather` em `vfx-flying.js`.
      Riscos: o `knock` 70 dado duas vezes afasta mais. Conferir que o segundo aletazo ainda alcança. Com `rapid`, o Vidasfera cobra uma vez só (`cast` uma vez); ok. O fantasma repete os dois arcos, porque o `pending` leva `ghost`.
  B: **Ala Bis (Dual Wingbeat) no lugar.** Passa a `kind: 'sting'` (golpes curtos que alternam esquerda e direita, como o Doble Aguijón de Inseto), com `hitsMin 2`/`hitsMax 2` e Ráfaga extra. Perde o arco largo e a identidade de "varrer", e repete a mecânica de Inseto.
  C: **só balanceamento.** Mantém tudo e troca a evolução genérica por uma própria sem o 360° redundante (`{ dmg: 1.5, radius: 1.3, knock: 1.5 }`), o que leva o evo a ~1,4×. Custo quase zero, sem identidade nova.

---

## Aerial Ace (`aerial-ace`, ES «Golpe Aéreo»): Voador, modo Funcionamento + Balanceamento

Hoje: `dash`, físico, 120 px de investida, largura 40, dmg 18, cd 0,75. nv1 27,7 (0,81×), nv5 112 (0,73×), evo 297 (0,91×). A estela usa `wind` e o fim usa `FX.slash`.
Problema / oportunidade: é a investida genérica, igual às de outros tipos. No jogo de Pokémon, o golpe "nunca erra".

Fantasia: mergulho rápido e certeiro, o golpe que não falha.

Alternativas
  A (recomendada): **corte certeiro.** Mesma investida, mas o **primeiro inimigo cruzado leva sempre um crítico** (×1,5). Esse é o "nunca falha" traduzido para o survivor. É a mobilidade do tipo, frequente e curta.
      Visual: `FX.windStreaks` (3 linhas brancas paralelas ao longo do traço, no lugar das cópias de `wind`) e, no inimigo do crítico, um corte em V branco e amarelo.
      Evolução (nv5): **«Acróbata»**: ×1,4 dano, −15 % de recarga, e ao terminar o Pokémon gira no ar e **investe outra vez** contra o inimigo mais próximo (segunda investida, ângulo livre).
      `evoMods`: `{ t: '×1,4 daño y, al terminar, giras en el aire y te lanzas otra vez contra el enemigo más cercano', m: { dmg: 1.4, cd: 0.85, redash: 1 } }`
      Melhoria associada: «Embiste» (`syn_dash`), que já existe.
      Números iniciais: dmg 18 → **20**, cd 0,75, radius 120, width 40, knock 60, `sureCrit: 1` → nv1 30,8 (0,90×), nv5 124 (0,81×), evo 204 (0,63×) no harness puro, ou **~327 (1,00×)** contando que a segunda investida acerta uns 60 %. O crítico garantido (+50 % num alvo) não entra no modelo.
      `desc`: «Te lanzas en picado y cortas todo lo que cruzas. El primer enemigo que tocas recibe siempre un golpe crítico.»
      Custo: ramo `if (m.sureCrit || m.redash)` em `dash()` que chama `X.aerialAce` em `combat-flying.js`. O crítico forçado precisa de um parâmetro em `hit()` (hoje `isCrit` só sorteia). A segunda investida vai por `pending` com 0,12 s. `FX.windStreaks` em `vfx-flying.js`.
      Riscos: duas investidas seguidas movem muito o jogador sem ele querer, e somado a Pájaro Osado (ficha nova) pode cansar. A segunda investida deve exigir alvo dentro de `radius` e não atravessar parede (o `isFree` já existe). No fantasma, a posição do jogador não muda (já é assim no `dash`).
  B: **teleporte atrás do alvo.** Some e reaparece atrás do inimigo mais próximo com um corte em X (`melee: 'cross'`). É mais "nunca falha" ainda, mas deixa de ser mobilidade controlável e repete o salto de Ladrón Espectral (Fantasma).
  C: **só balanceamento.** dmg 20, evolução própria `{ dmg: 2.0, radius: 1.3, cd: 0.8 }`, evo ~1,0×.

---

## Whirlwind (`whirlwind`, ES «Remolino»): Voador, modo Funcionamento + Balanceamento

Hoje: `shove`, empurrão de 360° em 96 px, dmg 14, knock 360, cd 1,1. nv1 36,1 (1,05×), nv5 115 (0,75×), evo 207 (**0,64×**). O preview mostra tornados saindo para fora.
Problema / oportunidade: é o "botão de pânico" do tipo, mas perde valor no fim da run e é igual a qualquer `shove`. No jogo de Pokémon, Remolino espanta o adversário.

Fantasia: uma lufada que limpa o espaço à volta, incluindo o que vem voando.

Alternativas
  A (recomendada): **lufada que desvia.** Mesmo empurrão, e além disso **apaga os tiros inimigos** dentro do raio no momento do golpe (vira um "puff" de vento). Fica sendo o defensivo do tipo, e combina com o Desorientado (os tiros já saem tortos).
      Visual: `FX.windWall` curto (anel de vento branco que abre) e os tiros apagados viram um sopro de 3 fiapos.
      Evolução (nv5): **«muro de viento»**: ×1,8 dano, +25 % de raio, e um anel de vento fica 2,5 s em volta do Pokémon, apagando os tiros inimigos que o cruzam e empurrando quem toca nele.
      `evoMods`: `{ t: '×1,8 daño, +25% radio y deja un muro de viento a tu alrededor 2,5 s que deshace los disparos enemigos y aparta a quien lo toca', m: { dmg: 1.8, radius: 1.25, windWall: 2.5 } }`
      Melhoria associada: nenhuma.
      Números iniciais: dmg 14 → **17**, cd 1,1, radius 96, knock 360, `deflect: 1` → nv1 43,8 (1,28×), nv5 140 (0,91×), evo 252 (0,77×). O valor defensivo de apagar tiros não entra no modelo.
      `desc`: «Un golpe de viento que aparta a todos los que tienes cerca y desvía los disparos enemigos cercanos.»
      Custo: **mecânica nova**, porque nenhum golpe do jogador apaga tiro inimigo. Em `combat-flying.js`: filtrar `G.Projectiles.all()` por `!p.friendly` dentro do raio e remover. O muro vira campo `windwall` em `fields` (`updateFields` e `drawAirFields`). Os avisos de chefe (`Hazards`) **não** são afetados, só os projéteis comuns.
      Riscos: no cooperativo, os tiros inimigos podem ser simulados no anfitrião, e apagar no convidado pode dessincronizar. Precisa confirmar quem é dono do tiro antes de implementar, ou restringir ao dono do jogo. Pode ficar forte demais contra chefes que atiram muito, então convém excluir projéteis de chefe (flag do disparo). O empurrão afasta os inimigos dos golpes corpo a corpo do próprio jogador (antissinergia com Ataque Ala). Já é assim hoje.
  B: **Remolino que expulsa.** Inimigos comuns abaixo de 20 % de vida atingidos são lançados para fora da tela e contam como derrota. É uma execução em área, mas sobrepõe a execução de Pájaro Osado (ficha nova).
  C: **só balanceamento.** dmg 17, evolução própria `{ dmg: 2.0, radius: 1.3, knock: 1.4 }`, evo ~0,85×.

---

## Air Slash (`air-slash`, ES «Tajo Aéreo»): Voador, modo Funcionamento + Visual

Hoje: `homing`, especial, 2 lâminas (`crescent`), dmg 9, cd 0,55, homing 4. nv1 32,7 (0,95×), nv5 177 (1,15×), evo 478 (1,47×). É o golpe à distância mais confiável do tipo.
Problema / oportunidade: os números estão bons, mas usa a mesma forma de Sombrio e não tem o efeito característico do golpe (fazer o alvo recuar).

Fantasia: lâminas de ar que cortam e fazem o alvo recuar.

Alternativas
  A (recomendada): **lâminas que fazem recuar.** Mesmas 2 lâminas teleguiadas, com **15 % de chance por acerto de cancelar o golpe que o inimigo está preparando** (nunca chefes). Reaproveita `cancelFoe` de Planta (`combat-grass.js`, registrado em `X`).
      Visual: forma nova `airblade` (fina, branca, 2 fiapos atrás). No recuo, o inimigo dá um tranco para trás com um "!" de vento.
      Evolução (nv5): **«tajo en X»**: ×1,5 dano, +1 lâmina, lâminas 20 % maiores, e se duas lâminas acertam o **mesmo** inimigo em menos de 0,3 s, estoura um corte em X que dana os vizinhos (60 % do dano, raio 44).
      `evoMods`: `{ t: '×1,5 daño, +1 cuchilla y, si dos cuchillas aciertan al mismo enemigo, estallan en un tajo en X que daña a los de alrededor', m: { dmg: 1.5, count: 1, size: 1.2, crossCut: 1 } }`
      Melhoria associada: nenhuma.
      Números iniciais: iguais aos de hoje (dmg 9, count 2, spread 0,35, speed 330, life 1,6, size 7, homing 4) + `flinch: 0.15` → nv1 32,7 (0,95×), nv5 177 (1,15×), evo **332 (1,02×)** (hoje 478). O corte em X e o recuo não entram no modelo.
      `desc`: «Dos cuchillas de aire que buscan al enemigo. A veces le hacen retroceder y cancelan su ataque (los jefes no).»
      Custo: `flinch` e `crossCut` no tratamento de acerto do projétil (`resolve` no `combat.js`, que chama `X.airSlashHit`). Marca por inimigo `e._xcutT`. O corte em X reusa a forma `cross` de Inseto via `FX.slash`. `cancelFoe` hoje mora em `combat-grass.js`: o ideal é subir para o núcleo (`ctx`) para não criar dependência entre tipos.
      Riscos: o recuo com chance soma com o Ciclón de Hojas evoluído, que cancela sempre. No `Hazards.cancelFrom` está o mesmo cuidado com chefes. O fantasma não rola chance (o `ghost` sai antes do `hit`).
  B: **lâmina perfurante sem teleguiado.** Passa a `projectile` com `pierce: 2` e trajetória reta, e vira projétil de linha. Sobrepõe Aire Afilado (ficha nova) e perde o papel de "atirador".
  C: **só visual.** Forma `airblade` e evolução própria de números (`{ dmg: 1.6, count: 1, size: 1.3 }`, evo ~1,2×).

---

## Buffs: Tailwind (`tailwind`, «Viento Afín») e Roost (`roost`, «Respiro»)

Os dois funcionam e estão no padrão dos buffs de outros tipos (Viento Afín: +12 % de velocidade × 5 acumulações; Respiro: +1,6 de regeneração × 4). **Não merecem mexida de mecânica nem de número** nesta reforma. Vale só a parte visual barata, quando `vfx-flying.js` existir: Respiro trocar o `buff: 'heart'` genérico pela pena (`feather`) caindo devagar, e Viento Afín ganhar 2–3 fiapos de vento horizontais em vez de `arrow`. Custo: duas linhas no `G.VFX.MOVE`.

---

## NOVO 1: Hurricane (`hurricane`, ES «Vendaval»): Voador, modo Novo

Hoje: não existe. Voador **não tem controle de multidão que segure**: Remolino só empurra para longe.
Problema / oportunidade: preenche o papel de "juntar e segurar". Faz par com Remolino (Vendaval puxa, Remolino empurra) e usa o estado do tipo (Desorientado) em massa.

Fantasia: o huracán: um funil de vento enorme que suga, desorienta e arremessa.

Alternativas
  A (recomendada): **`kind: 'vortex'` com arremesso final.** Nasce sobre o inimigo-alvo, atrai para o centro e dana por tick (os acertos de Voador já acumulam Desorientado sozinhos). **Ao terminar, arremessa ao ar** todos que estão no olho: ficam 0,5 s atordoados no ar (os chefes não). Diferença para Viento Aciago, Torbellino e Bucle Arena: o huracão é maior, mais lento, e o final é controle (arremesso), não explosão de dano.
      Visual: `FX.hurricane` desenhado (funil cinza-branco alto com nuvem no topo, detritos e penas girando, sombra elíptica no chão). O arremesso usa `FX.toss` (inimigo sobe 10–14 px e cai, com sombra).
      Evolução (nv5): **«ojo errante»**: ×1,5 dano, +20 % de raio, e o huracão **anda** atrás do inimigo mais próximo (70 px/s), arrastando o grupo.
      `evoMods`: `{ t: '×1,5 daño, +20% radio y el huracán avanza persiguiendo a los enemigos', m: { dmg: 1.5, radius: 1.2, drift: 70 } }`
      Melhoria associada: **nova `syn_vortex` «Remolino extra»**: «+1 remolino en cada lanzamiento de los ataques de remolino (aparece sobre el segundo enemigo más cercano) y atraen un 20 % más fuerte». Serve também Viento Aciago, Torbellino e Bucle Arena (Fantasma, Água, Terra), como «Torreta extra» serviu as torretas. Condição de evolução: `syn_vortex` (ou `area`, se o dono não quiser a melhoria nova).
      Números iniciais: especial, cd 3,2, dmg 10, radius 80, dur 2,8, pull 160, `toss: 0.5`, escada `vortex` → nv1 41,4 (1,21×), nv5 158 (1,03×), evo 267 (0,82×) + andar. **Confiança `baixa`** (`vortex`). Para comparar: Viento Aciago dá 0,99× e 0,85×.
      `desc`: «Un huracán que atrae a los enemigos a su centro, los desorienta y al final los lanza por los aires.»
      Custo: reusa `vortex()` e o campo `vortex` em `fields`. `toss` vai no fim do campo (já existe `vortexEnd` para o Viento Aciago evoluído) e `drift` no tick do campo. Os dois são genéricos por campo, então o código fica em `combat.js` ou passa ao `combat-flying.js` por `X`. Forma `tornado` (existe) para os detritos, e `FX.hurricane` e `FX.toss` novos. A melhoria nova pede `KIND_TAGS.vortex` com a tag nova `vortex` («Remolino») em `TAG_LABEL`, a entrada em `STATS` do `levelup.js`, `NEED_NAME.syn_vortex` e a leitura de `pl.vortexAdd` em `vortex()` (hoje o limite é 2 por jogador e precisaria virar `2 + vortexAdd`).
      Riscos: atordoar em área a cada 3,2 s é forte com Recurrente, Infortunio etc. Por isso 0,5 s e nunca em chefes. Se o huracão andar, pode arrastar inimigos para cima do jogador, o que é intencional, mas convém limitar a velocidade. No fantasma, o funil aparece sem puxar (o `vortex` já respeita `ghost`).
  B: **tornado viajante.** Projétil lento que atravessa (como o Ciclón de Hojas) e puxa no caminho. Repete demais a mecânica de Planta.
  C: **Vendaval Gélido / Bleakwind Storm** (nome ES a confirmar). `kind: 'gust'`, um cone largo à frente que dana, freia 40 % e desorienta. É controle por lentidão, mais barato (sem código, reusa `gust` e `drawGust`), mas é o mesmo `kind` do Viento Plata de Inseto.

---

## NOVO 2: Air Cutter (`air-cutter`, ES «Aire Afilado»): Voador, modo Novo

Hoje: não existe. Voador **não tem projétil de área**: Tajo Aéreo é de alvo único.
Problema / oportunidade: um leque de lâminas curtas para limpar ondas à frente, com o "alto índice de crítico" do jogo original.

Fantasia: várias lâminas de vento em leque, cortes rápidos que costumam ser críticos.

Alternativas
  A (recomendada): **`kind: 'cone'`, leque de lâminas que perfuram.** 4 lâminas curtas (alcance ~170 px) em leque de 0,8 rad, perfuram 1, com **+15 % de chance de crítico**. Diferença para Tajo Aéreo: curto, largo, atravessa, sem teleguiado. Diferença para o Dragoaliento (outro `cone`): menos disparos, mais dano por lâmina, crítico em vez de lentidão.
      Visual: forma `airblade` (a mesma de Tajo Aéreo, menor e mais transparente). O crítico solta um brilho branco curto.
      Evolução (nv5): **«corte que se divide»**: ×1,5 dano, +2 lâminas, e **cada crítico parte a lâmina em duas**, que seguem em leque.
      `evoMods`: `{ t: '×1,5 daño, +2 cuchillas y cada golpe crítico parte la cuchilla en dos que siguen en abanico', m: { dmg: 1.5, count: 2, critSplit: 1 } }`
      Melhoria associada: nenhuma nova. «Andanada» já soma lâmina (o `cone` tem a tag `projectile`). Condição de evolução sugerida: `shots` (Andanada).
      Números iniciais: especial, cd 0,95, dmg 7, count 4, arc 0,8, speed 380, life 0,45, size 7, pierce 1, crit 0,15, escada nova `aircutter` (+2 lâminas e arco 15 % maior / +40 % dano / +10 % crítico / −25 % recarga e +1 perfuração) → nv1 41,7 (1,22×), nv5 143 (0,93×), evo 286 (0,88×). O crítico (25 % no nv5, ×1,5) soma ~+12 % e não entra no modelo.
      `desc`: «Un abanico de cuchillas de aire cortas que atraviesan. Mucha probabilidad de golpe crítico.»
      Custo: zero código para a base (`cone` lê `pierce`. `crit` é lido em `isCrit` via `m.crit`, mas conferir que o `payload(m)` leva `crit` ao projétil). Escada nova `aircutter` em `LADDERS`. O `critSplit` precisa que o acerto de projétil saiba se foi crítico (hoje `hit()` não devolve isso), então vale uma pequena mudança para `hit()` devolver `{ crit }`. Forma `airblade`.
      Riscos: o harness superestima `cone` em alvo único (conta todas as lâminas no mesmo alvo). Na prática o nv1 deve ficar mais perto de 1,0×. O `critSplit` pode encadear (lâmina filha critando de novo): limitar a 1 geração.
  B: **`kind: 'nova'`, anel de lâminas.** Lâminas em 360°. Repete Viento Feérico, Psíquico e Vozarrón, que já fazem isso.
  C: **`kind: 'boomerang'`, lâmina larga que vai e volta.** Repete Psicocorte e Huesomerang.

---

## NOVO 3: Brave Bird (`brave-bird`, ES «Pájaro Osado»): Voador, modo Novo

Hoje: não existe. Voador **não tem golpe carregado nem execução**. Aerial Ace é a investida curta e frequente.
Problema / oportunidade: um golpe raro, de compromisso, que vale a pena esperar e que termina inimigos. No jogo original tem dano de recuo, e isso dá risco e recompensa.

Fantasia: o pássaro se envolve em energia azul e se atira com tudo, machucando a si mesmo.

Alternativas
  A (recomendada): **investida carregada com execução e recuo.** `kind: 'dash'` com **0,35 s de preparação** (o Pokémon brilha em aura azul e fica parado), depois uma investida **longa e larga** (230 px × 48). Inimigos comuns abaixo de **20 % de vida** atingidos morrem na hora (chefes, lendários e invasores não). Custa **3 % da vida máxima** ao jogador (nunca deixa abaixo de 1). Diferença para Golpe Aéreo: recarga de 3,4 s contra 0,75 s, o dobro da distância, golpe que define a luta em vez de mobilidade constante.
      Visual: `FX.braveAura` (chamas azuis em volta do sprite durante a preparação), estela larga de fogo azul e penas, e no fim um impacto azul (`FX.ring` + `featherBurst`). A execução mostra um corte vertical branco no inimigo.
      Evolução (nv5): **«sin frenos»**: ×1,6 dano, −15 % de recarga, e se a investida **remata** alguém (execução ou morte), a recarga cai pela metade.
      `evoMods`: `{ t: '×1,6 daño, -15% recarga y, si remata a alguno, la recarga baja a la mitad', m: { dmg: 1.6, cd: 0.85, killReset: 0.5 } }`
      Melhoria associada: «Embiste» (`syn_dash`), que já existe (+20 % de dano e −15 % de recarga nas investidas). Condição de evolução: `syn_dash` (falta a entrada em `NEED_NAME`).
      Números iniciais: físico, cd 3,4, dmg 65, radius 230 (distância), width 48, knock 120, `windup: 0.35`, `recoil: 0.03`, `execute: 0.2`, escada `dash` → nv1 33,5 (0,98×), nv5 135 (0,88×), evo 254 (0,78×). A execução e o reinício de recarga não entram no modelo e valem bastante em ondas grandes.
      `desc`: «Te envuelves en un aura azul y te lanzas con todo en línea recta. Remata a los enemigos con poca vida (los jefes no), pero te cuesta un poco de vida.»
      Custo: ramo `if (m.id === 'brave-bird')` em `dash()` que chama `X.braveBird` em `combat-flying.js`: preparação por `pending`, recuo no dono (`!C.ghost`), execução depois do `hit` (o mesmo filtro de `cancelFoe`: sem `boss/legend/judge/invasion/uid`) e `killReset` mexendo em `m.t`. Mecânica nova: execução (não há precedente no jogo). `reach` do `dash` = `radius + 60`, ok. `player.cast` já mapeia `dash → Attack`. Pode valer `Charge` durante a preparação.
      Riscos: com Golpe Aéreo junto, o jogador é carregado demais pela tela. O recuo com «Vidasfera» soma, e vale testar com pouca vida. A execução contra elites (`e.elite`?) precisa de decisão. A preparação parada é perigosa, e é o preço. No fantasma, mostrar aura e estela sem mover nem cobrar vida.
  B: **Ataque Aéreo / Sky Attack com `kind: 'charge'`.** Carrega 1 s brilhando e solta um "mergulho-raio" reto (o Pokémon fica no lugar e quem viaja é uma silhueta de pássaro de luz), +30 % de crítico. Reusa `charge` e o `BEAM_DRAW`, sem mover o jogador. Bom se o dono não quiser duas investidas no tipo. Não executa.
  C: **Vuelo / Fly.** Some 0,8 s (invulnerável, só a sombra) e cai sobre o grupo mais denso com dano em área. Mobilidade e área, mas parecido demais com o Ladrón Espectral (Fantasma).

---

## Tabela-resumo do tipo

Score do harness (dano × acertos × alvos ÷ ciclo, média geométrica entre alvo único e área) e, entre parênteses, a razão sobre a mediana global (nv1 34,3 · nv5 153,4 · evo 326). Faixa aceita: 0,6–1,6×. "Proposta" = números da alternativa recomendada, simulados com o modelo do harness (script de rascunho, não gravado no repo).

| id | modo | recomendada | hoje nv1 / nv5 / evo | proposta nv1 / nv5 / evo | não modelado |
|---|---|---|---|---|---|
| `gust` | Func. + Bal. | A: remolinos que respiram, evo solta remolinos | 22 (0,65) / 150 (0,98) / 410 (1,26) | 27 (0,80) / 185 (1,20) / 365 (1,12) | raio pulsante, `fling`, knock |
| `wing-attack` | Func. + Bal. | A: dois aletazos, evo penas | 41 (1,20) / 233 (1,52) / 570 (**1,75**) | 39 (1,13) / 220 (1,43) / 285 (0,88)* | penas, knock |
| `aerial-ace` | Func. + Bal. | A: corte certeiro (crit no 1º), evo Acróbata | 28 (0,81) / 112 (0,73) / 297 (0,91) | 31 (0,90) / 124 (0,81) / 327 (1,00)* | crítico garantido |
| `whirlwind` | Func. + Bal. | A: lufada que desvia tiros, evo muro de viento | 36 (1,05) / 115 (0,75) / 207 (0,64) | 44 (1,28) / 140 (0,91) / 252 (0,77) | tiros apagados, knock |
| `air-slash` | Func. + Visual | A: recuo 15 %, evo tajo en X | 33 (0,95) / 177 (1,15) / 478 (1,47) | 33 (0,95) / 177 (1,15) / 332 (1,02) | recuo, corte em X |
| `hurricane` (novo) | Novo | A: `vortex` com arremesso, evo anda | – | 41 (1,21) / 158 (1,03) / 267 (0,82) | atordoamento, conf. **baixa** |
| `air-cutter` (novo) | Novo | A: `cone` de lâminas com crit, evo divide no crit | – | 42 (1,22) / 143 (0,93) / 286 (0,88) | crit 15–25 %, `cone` superestimado |
| `brave-bird` (novo) | Novo | A: investida carregada, execução 20 %, recuo 3 % | – | 34 (0,98) / 135 (0,88) / 254 (0,78) | execução, reinício de recarga |
| `tailwind` / `roost` | Visual | só pena e fiapos no `MOVE` | buff | buff | – |

\* Ataque Ala e Golpe Aéreo contando os 2 aletazos (`rapid`) e a 2ª investida (~60 %). O harness oficial **não** conta isso e vai mostrar: Ataque Ala 19 (0,56 ▼) / 110 (0,72) / 143 (0,44 ▼), e Golpe Aéreo evo 204 (0,63).

Depois da reforma, o tipo passa de 5 para 8 golpes de dano, com papéis distintos: órbita defensiva (Tornado), corpo a corpo largo (Ataque Ala), mobilidade (Golpe Aéreo), defesa contra tiros (Remolino), atirador (Tajo Aéreo), controle de multidão (Vendaval), área à frente (Aire Afilado), golpe carregado e execução (Pájaro Osado). Nenhum `kind` novo. Mecânicas novas: apagar tiro inimigo, execução, crítico garantido e arremesso.

**Arquivos que a implementação tocaria** (para o dono dimensionar): `js/data/moves/flying.js` (dados, `evo`, `evoMods`), `js/data/moves.js` (escada `aircutter`, `NEED_NAME.syn_dash`/`syn_vortex`, `KIND_TAGS.vortex`), `js/systems/combat-flying.js` (**novo**, sem migração, porque Voador não tem código no `combat.js`), pequenos ganchos genéricos no `combat.js` (`breathe` no orbit, `side` no melee, crítico forçado e retorno de crit em `hit`, `toss`/`drift`/`vortexAdd` no vortex), `js/systems/levelup.js` (se houver `syn_vortex`), `js/entities/vfx-flying.js` (**novo**), `vfx.js` (`MOVE`), `dev.html` e `tools/vento-ataques-preview.html` (3 cartões novos), e no fechamento `lang-pt.js`, `lang-en.js`, `lang-updates.js` (fr/it/zh), `changelog.js`.

---

## Decisões do dono

1. **Aprovar cada uma das 8 fichas** (ou trocar de alternativa). As recomendadas são todas A.
2. **Melhoria nova `syn_vortex` «Remolino extra»** (serve Vendaval, Viento Aciago, Torbellino e Bucle Arena): sim, ou Vendaval evolui com «Extensión» e fica sem melhoria nova?
3. **Pájaro Osado**: aceitar duas investidas no tipo (com Golpe Aéreo)? Recuo de 3 % e execução em 20 % estão bons? Execução vale para elites? Se não quiser duas investidas, a alternativa é a B (Sky Attack, `charge`).
4. **Remolino apagando tiros inimigos**: mecânica nova, com risco no cooperativo (quem é dono do tiro) e contra chefes. Aprovar, com tiros de chefe excluídos?
5. **Nomes da tabela `evo`**: hoje `gust → 'Vendaval'`, `wing-attack → 'Pájaro Osado'`, `aerial-ace → 'Acróbata'`, `whirlwind → 'Huracán'`, `air-slash → 'Ataque Aéreo'`. Não aparecem mais no jogo (o nome é fixo desde 18-11), mas Vendaval e Pájaro Osado passam a ser golpes próprios. Proposta: igualar ao nome do próprio golpe, como em Fantasma.
6. **Condições de evolução novas**: Vendaval → `syn_vortex` (ou `area`), Aire Afilado → `shots` (Andanada), Pájaro Osado → `syn_dash` (Embiste). A conquista «Maestro de movimientos» sobe +3 de meta, como já aconteceu com Planta e Fantasma.
7. **`cancelFoe` (Planta) subir para o núcleo do combate**, para Tajo Aéreo usar sem depender de `combat-grass.js`: ok?

---

## Respostas do dono (aprovadas em 2026-11-19)

Todas as fichas aprovadas na alternativa **A**, com estes acréscimos:

- `gust`: A **com `fling`** na evolução.
- `whirlwind`: A. O vento só apaga tiros inimigos **comuns**. Ficam de fora: tiros de chefe, avisos de área (`Hazards`), tiros de aliados (companheiros capturados) e de outros jogadores no cooperativo. Verificar a flag de dono do projétil antes de implementar.
- `air-slash`: A, e `cancelFoe` **sobe de `combat-grass.js` para o núcleo** (`ctx`).
- `hurricane`: A **com a melhoria nova `syn_vortex`** «Remolino extra» (evolução por `syn_vortex`).
- `air-cutter`: A, evolução por `shots` (Andanada).
- `brave-bird`: A completa: duas investidas no tipo, recuo 3 %, execução em 20 %, **sem execução em elites**. Evolução por `syn_dash`.
- Buffs: só visual (pena no Respiro, fiapos no Viento Afín).
- Nomes da tabela `evo`: igualar ao nome do próprio golpe.
- «Maestro de movimientos»: meta +3.
