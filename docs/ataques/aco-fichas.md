# Aço (`steel`): fichas de ataque, fase 1

**Aprovado em 19-11-2026:** o dono escolheu a alternativa A e ela já está implementada (`js/entities/vfx-steel.js`, `js/systems/combat-steel.js`, `js/data/moves/steel.js`).

Pipeline `pokesurvivor-ataques`. Modo: **Novo / reformulação** (visual, funcionamento, evolução do nv5 com comportamento novo, balanceamento e 3 ataques novos), no padrão de Fogo (`docs/ataques/fogo-fichas.md`), Veneno e Fada.
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo em **espanhol** (chave i18n). O nome entre parênteses é o inglês oficial que o `lang-pt.js` mostra ao jogador, quando a chave solta já existe. Onde não existe, está dito na ficha — o fechamento cria a frase inteira.

Medição fresca: `node tools/balance/ataques_balance.js --type steel` e `--move <id>` em 19-11-2026. Mediana global: **nv1 32,7 · nv5 152,2 · evo 281,5**. Faixa ×0,6–×1,6. O modelo é dano × acertos × alvos ÷ ciclo. Não conta break, escudo, knock, ímã, lastro, marcha, puxão nem o segundo golpe. Confiança **baixa** em `meteor` e `mine`.

---

## Fase 0: briefing

**O que existe** (`js/data/moves/steel.js`): 5 golpes de dano e 2 buffs. `metal-claw` é o inicial (`START.steel` em `moves.js`). `evoMods` está **vazio**: todos evoluem pela regra genérica do `kind`. Os nomes da tabela `evo` (Cabeza de Hierro, Rayo Metálico, Bomba Imán, Metaláser, Cuerpo Pesado) são dado morto: desde 18-11 o nome não muda ao evoluir (`moves.js`, `evolve`). Dá para reusar a fantasia; não prometer troca de nome.

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `metal-claw` | melee | 37,8 (1,16) | 234 (1,54) | 579 (**2,06**) | Inicial. O nv1 está saudável. O nv5 abre 360° e a evolução genérica do `melee` (×1,9, mais alcance, 360° de novo) estoura o evo. `knock` fora do modelo |
| `flash-cannon` | beam | 29,7 (0,91) | 112 (0,73) | 318 (1,13) | Um pouco fraco no nv5. Raio de gema genérico |
| `meteor-mash` | meteor | 54,8 (**1,67 ▲**) | 152 (1,00) | 259 (0,92) | Confiança **baixa**. O ▲ do nv1 é a área que o modelo inventa (st no alvo único é só 24,3). **Não nerfar o dano cru por causa disso.** `knock` fora do modelo |
| `mirror-shot` | bounce | 31,3 (0,95) | 148 (0,97) | 461 (**1,64**) | Nv1 e nv5 saudáveis. A evolução genérica do `bounce` (×1,8, +1 projétil, +2 rebotes) passa um fio da faixa |
| `gyro-ball` | spin | 60,8 (**1,86 ▲**) | 284 (**1,86 ▲**) | 766 (**2,72**) | Forte nos dois níveis e pior ainda na evolução genérica do `spin`. O dano cru tem que descer |
| `iron-defense` | buff | — | — | — | DEF 0,11, dur 7, stacks 5, cd 0,85. Buff não evolui |
| `shift-gear` | buff | — | — | — | patk 0,08 + spd 0,10, dur 7, stacks 5, cd 0,80. Buff não evolui |

(Score = média geométrica entre alvo único e área. Entre parênteses, razão sobre a mediana global.)

### O bug do Disparo Espejo que o briefing citava já não está no catálogo

O raw de `mirror-shot` **tem** `count: 1`. O degrau do nv5 («+1 proyectil y +1 rebote») sobe para 2 projéteis: o harness marca `hits 2` no nv5 e `hits 3` na evolução genérica. O changelog já descreve o conserto (a frase de Bomba Ácida, Bola Voltio, Disparo Espejo e Joya de Luz). Não repetir esse patch. O que ainda falta é a evolução própria: a genérica deixa o evo em 1,64×.

### Como a Armadura rota (`break`) funciona hoje

- Todo acerto de Aço que não é buff chama `G.TypeStatus.onHit` (`combat.js` ~2125 no `hit` e ~2280 no projétil). `TYPE_TAG.steel = 'break'`, rótulo «Armadura rota».
- `type-status.js`: cap **6**, duração **4 s**, imune se o inimigo tem tipo steel. Rede: código `'r'`. O cliente cooperativo sabe o **bit**, não a contagem.
- Efeito real: **só o escudo**. `shieldAbsorbMul = max(0,28, 1 − 0,12 × stacks)` e `shieldDurMul = max(0,10, 1 − 0,15 × stacks)`. No cap 6 o escudo absorve 72 % menos e dura 10 % do tempo.
- Escudo só existe no comportamento `shielder` (`enemy.js` `castShields`: 35 % da vida máx., 8 s, até 6 aliados). A maioria dos inimigos nunca tem escudo. Fora isso, Armadura rota não muda dano, velocidade nem nada.
- Pokémon de tipo steel **não** recebem break. Não usar esse estado para «quebrar a própria armadura» do jogador.

**Decisão do fio:** o `break` **fica como está** (escudo). Não alargar para dano, não gastar acúmulos. Motivo: todo golpe de Aço já aplica 1 acúmulo por acerto. Um bônus passivo deixaria o tipo inteiro mais forte sem combo; um gasto universal faria todo golpe alimentar o mesmo finalizador, e a escolha de build some. O recurso que se forja e se gasta é do **jogador** (lastro / marcha), mais uma marca de **ímã** que só alguns golpes aplicam. Dois eixos, nada de terceiro.

### Onde o Aço vive no código

- **Não há** `js/systems/combat-steel.js`. Grep dos ids em `combat.js`: nenhum ramo por golpe. O que existe é o `kind` genérico (`melee`, `beam`, `meteor`, `bounce` via `fireProjectiles` + `rebound`, `spin`, `buff`) e o `onHit` do break.
- **Não há bloco para migrar.** O código novo nasce em `js/systems/combat-steel.js`, registrado com `G.Combat.register`, no molde de `combat-fire.js` / `combat-poison.js`. O `combat.js` só ganha a chamada `X.algo(...)` quando o campo do golpe existir.
- Todo `melee` do jogo, ao carregar o catálogo, recebe +20 % de dano, +25 % de alcance e +25 % de arco (teto de arco 3) em `moves.js` (~391–398). O raw de Garra Metal é dmg 15 / raio 50 / arco 1,6; o harness já vê **18 / 63 / 2,0**. Os números da ficha são o raw; o DPS citado é o do harness, depois desse passe. Não aplicar o +20 % de novo.
- Visual hoje, em `vfx.js` `MOVE`: `metal-claw` `melee: claw`; `flash-cannon` `beam/proj: gem`; `meteor-mash` `proj: comet` + `trail: spark`; `mirror-shot` `proj: shard` + `trail: spark`; `gyro-ball` `melee: impact`; os dois buffs `buff: arrow` com `pal: steel`. Paleta `steel`: `#232d38 #56667a #8c9caf #cad6e2 #ffffff` (`vfx.js` ~33). Forma genérica do tipo: `shard`.
- Desenho novo em `js/entities/vfx-steel.js` (novo), carregado depois dos `vfx-*.js` que já existem. `dev.html` ganha os `<script>` de `combat-steel.js` e `vfx-steel.js` (o `index.html` só no build).
- **Não existe** `tools/aco-ataques-preview.html` nem preview `metal`. Copiar `tools/fogo-ataques-preview.html` (o mais recente) e trocar o tipo. A fase 2 estende o preview antes de ligar no jogo.
- Vagas de uma run: ataque 2 (até 6), buff 2 (até 4). Cada build abaixo cabe em **2 ataques + 1 buff**. O resto é luxo de quando sobra vaga.
- Todo golpe, novo ou velho, continua danando props (`damageProp` / `blast`). No cooperativo o `ghost` repete o visual sem dano e sem aplicar estado.

### Chaves de nome que já existem em `lang-pt.js`

| chave ES | o que o jogador vê |
|---|---|
| Garra Metal | Metal Claw |
| Foco Resplandor | Flash Cannon |
| Puño Meteoro | Meteor Mash |
| Defensa Férrea | Iron Defense |
| Cambio de Marcha | Shift Gear |
| Cabeza de Hierro | Iron Head |
| Rayo Metálico | Steel Beam |
| Bomba Imán | Magnet Bomb |

Sem chave solta (o fechamento cria): «Giro Bola» → Gyro Ball, «Disparo Espejo» → Mirror Shot, «Púas de Acero» → não há golpe oficial com esse nome; rótulo sugerido **Steel Spikes**. «Cuerpo Pesado» (Heavy Slam) e «Metaláser» não viram golpe novo: ficam como fantasia da evolução, e o nome do golpe não muda.

---

## Fio do tipo: **peso contra marcha, e ímã à parte**

Aço não queima e não envenena. A cara é peso, chapa, engrenagem, ímã, lâmina. Dois eixos:

1. **Lastro / marcha, no jogador.** Defensa Férrea forja lastro (peso). Cambio de Marcha forja marcha (engrenagem). O Giro Bola quer o peso e **odeia** a marcha. A Cabeza de Hierro quer a marcha e **odeia** o peso. É a mesma barra, lida dos dois lados. Não é um estado no inimigo, então não copia Combustão nem «veneno piora».
2. **Ímã, no inimigo.** Só Foco Resplandor, Disparo Espejo e (evoluída) a Bomba Imán aplicam a marca. Puño Meteoro e Bomba Imán usam a marca. O resto do tipo não imanta. Inimigo de tipo steel **pode** ser imantado (a imunidade do `break` continua).

Nenhum golpe lê os dois eixos ao mesmo tempo. Por isso equipar tudo não vira um super-build: os buffs puxam para lados opostos, e o ímã não multiplica o giro nem a cabeçada.

### Contas (teto de leitura 6, mesmo se a escada do buff passar disso)

```
lastro = min(6, acúmulos vivos de iron-defense)     // buffSrc['iron-defense'], não o canal DEF fundido
marcha = min(6, acúmulos vivos de shift-gear)       // idem; Viento Afín e outros spd NÃO contam

giroMul  = clamp( (1 + 0,10 × lastro) × (1 − 0,08 × marcha) , 0,50 , 1,70 )
headMul  = clamp( (1 + 0,08 × marcha) × (1 − 0,05 × lastro) , 0,70 , 1,55 )
spikeRad = 1 + 0,06 × lastro
drag     = −3 % de velocidade de andar por lastro   // só iron-defense; não vale para Rizo Defensa
```

O canal `buffs.def` / `buffs.spd` é «o melhor buff daquele stat no raio» (`buffs.js`). Se a conta lesse o canal fundido, Rizo Defensa deixaria o giro mais forte e o Viento Afín (Voador) castigaria o Giro Bola. Por isso a leitura é o `buffSrc` **daquele id**.

O AT físico do Cambio de Marcha (+8 % por acúmulo, +40 % em 5) continua valendo para **todo** golpe físico, via `atkFor`. Isso é o buff, não um terceiro eixo. No Giro Bola ele devolve um pedaço do castigo e não chega a empatar com a bigorna pura (conta na ficha do giro).

| situação | giroMul | headMul | raio das púas | andar |
|---|---|---|---|---|
| sem os dois buffs | ×1,00 | ×1,00 | ×1,00 | normal |
| lastro 5 | ×1,50 | ×0,75 | ×1,30 | −15 % |
| marcha 5 | ×0,60 | ×1,40 | ×1,00 | +50 % de vel (o amount do buff) |
| os dois em 5 | ×0,90 | ×1,05 | ×1,30 | −15 % e +50 %, juntos ≈ +27 % |

Defensa Férrea no teto de leitura (6) leva o giro a ×1,60. Marcha no teto leva o giro ao piso ×0,52 (o clamp segura em ×0,50 se a escada passar de 6). O castigo é de propósito: ver a decisão do dono na ficha do giro, se quiser a versão branda (×0,75).

### Marca de ímã

Campo novo no inimigo, **não** é o `break`: `magnet` / `magnetT`, cap **4**, duração **5 s** (renova ao aplicar). Código de rede novo `'n'` (livres hoje: d, f, j, m, n; `a b c e g h i k l o p q r s t u v w x y z` já existem). Cliente P2P, não servidor.

- Quem aplica: golpe com `magnet: 1` (canhão, espelho, e a bomba evoluída no estouro).
- Quem lê: meteoro (`magnetSeek` + `magnetDmg`) e bomba (`seekMost` + puxão).
- O bônus de dano, o gasto de 1 acúmulo e o puxão rodam no **anfitrião**, que tem a contagem. O cliente só precisa do bit para o brilho. Cópia remota **não se move** (o mesmo limite do Vendaval e do Giro Fuego).
- Potencia Bruta (`sk = 0`) não aplica break hoje; o ímã segue a mesma regra (`sk`), para não virar marca grátis.

### Builds

| build | golpes (par mínimo) | buff | o que a combinação faz | o que não combina |
|---|---|---|---|---|
| **Bigorna** | Giro Bola + Púas de Acero | Defensa Férrea | O lastro sobe o giro (×1,50 em 5) e o raio das púas (×1,30). Você anda 15 % mais devagar e aguenta mais | **Cambio de Marcha.** Em 5 acúmulos o giro cai a ×0,60 (×0,84 se contar o AT físico que o mesmo buff devolve). O prêmio da bigorna some |
| **Ímã** | um marcador (Foco Resplandor **ou** Disparo Espejo) + um esmagador (Puño Meteoro **ou** Bomba Imán) | nenhum obrigatório | O espelho **espalha** a marca (busca quem tem menos). O canhão **pinta uma linha** e dói um pouco mais em quem já está marcado. A bomba **voa até o mais marcado e junta** os outros. O meteoro **cai em cima** e, evoluído, gasta 1 acúmulo num choque | Não lê lastro. Defensa Férrea não aumenta esses números. A Marcha só ajuda o **meteoro**, porque ele é físico (AT). Canhão, espelho e bomba são especiais |
| **Lâmina** | Garra Metal + Cabeza de Hierro | Cambio de Marcha | A garra continua o arco da frente, jogável sozinha (o nv1 não muda). A cabeçada sobe com a marcha (×1,40 em 5) e ainda recebe o AT físico do buff | **Defensa Férrea.** A cabeçada cai a ×0,75 em 5 e você fica mais lento no meio da horda. O lastro não ajuda a garra |

**Ímã + bigorna:** sinergia parcial. Sem a Marcha, o giro rende e o meteoro ainda cai nos marcados, mas um não multiplica o outro. Com 2 vagas de ataque não cabem os dois sistemas. Com 6 vagas dá para equipar, e cada peça paga só dentro do próprio eixo.

**Ímã + lâmina:** o par natural do buff de marcha. Garra, cabeçada e meteoro são físicos e gostam do AT; a cabeçada ainda tem o `headMul`. Canhão e bomba não ficam mais fortes com a marcha. A bigorna fica de fora, porque a marcha corta o giro. Não é «tudo junto».

**Os três ao mesmo tempo:** os dois buffs em 5 deixam o giro em ×0,90 (×1,26 com o AT — ainda abaixo da bigorna pura em ×1,50) e a cabeçada em ×1,05 em vez de ×1,40. Você gastou dois buffs para ninguém estar no pico. Reprovado como build único.

Cada golpe que já existe entra em pelo menos um build: garra na lâmina, canhão e espelho e meteoro no ímã, giro na bigorna, cada buff no seu polo.

---

## Garra Metal (`metal-claw`, «Metal Claw»): Aço, modo Funcionamento + Balanceamento + Visual

Hoje: `melee` físico, forma `claw`, raw dmg 15, cd 0,5, raio 50, arco 1,6, knock 60. Depois do passe global de corpo a corpo o harness vê dmg 18, raio 63, arco 2,0. nv1 37,8 (1,16), nv5 234 (1,54), evo 579 (**2,06**). É o inicial do tipo. `knock` fora do modelo.
Problema / oportunidade: no nv1 está certo e tem que continuar jogável sozinho. A escada `melee` no nv5 abre 360° e a evolução genérica repete o 360° com ×1,9. Vira um giro genérico, o papel do Giro Bola.

Identidade: o único corte de aço **para a frente**. Não gira em volta, não lê lastro, não imanta.

Fantasia: a garra de Scizor/Metagross, dois talhos cruzados, não um pião.

Alternativas
  A (recomendada) — **dois talhos, e o segundo sai do outro lado.** O nv1 não muda de número. A escada deixa de abrir 360°: o quarto degrau é mais dano e mais empurrão, e o arco continua para a frente. Na evolução, um segundo talho sai 0,12 s depois, do lado oposto (`rapid: 2`, `side`), no molde do Ataque Ala. Não lê marcha nem ímã. Entra na lâmina porque é física: o AT do Cambio de Marcha vale para ela como vale para qualquer físico, e a Cabeza de Hierro quer o mesmo buff. Sozinha, sem esse buff, o dano do nv1 é o de hoje.
      Visual: a garra `claw` na paleta `steel`, mais larga e com fio branco; o segundo talho é o espelho do primeiro, com 3 faíscas de metal. Em `vfx-steel.js`, `FX.steelClaw` (não reusar o `FX.poisonX`).
      Evolução (nv5): **segundo zarpazo.** ×1,35 de dano, arco ×1,12 (continua para a frente, não 360°) e o segundo talho.
      `evoMods`: `{ t: '×1,35 daño, arco un poco más ancho y un segundo zarpazo sale al otro lado', m: { dmg: 1.35, arc: 1.12, rapid: 2, rapidGap: 0.12, side: 0.9 } }`
      Melhoria associada: nenhuma nova. Condição fica `atk` (Potencia). A entrada `evo` deixa de apontar para «Cabeza de Hierro» (esse nome vira golpe próprio) e passa a `['Garra Metal', 'atk']`. O nome na carta não muda.
      Números iniciais: raw igual ao de hoje (dmg 15, cd 0,5, raio 50, arco 1,6, knock 60). Escada nova `garra` (+40 % dano / +25 % alcance / −25 % recarga / **+45 % dano e empurra mais**, no lugar do 360°). Harness: nv1 37,8 (1,16), nv5 **128 (0,84)**, evo **183 (0,65)**. O segundo talho não entra no modelo: se os dois acertam o mesmo alvo, o evo real fica por volta de **1,05–1,15×**. O 0,65 do harness é falso alarme, no mesmo tipo do Carantoña.
      `desc`: «Zarpazo de acero hacia delante. Al evolucionar, un segundo zarpazo sale al otro lado.»
      Custo: escada `garra` em `LADDERS` (`moves.js`) e `ladder: 'garra'` no raw. O `rapid`/`side` do `melee` **já existe** (`combat.js` `melee` / `meleeStrike`, usado pelo Ataque Ala). Não precisa de ramo novo no motor; o desenho é que é próprio (`FX.steelClaw` se `m.side` e tipo steel, ou um campo `steelClaw: 1` na evolução para não pintar a garra de outro tipo com o mesmo `side`). `evo` e `evoMods` em `steel.js`.
      Riscos: o passe global de melee já está nos números do harness; não somar +20 % de novo no raw. Fantasma: os dois talhos saem, sem dano. Knock continua fora do modelo. Com «Ráfaga extra» (`syn_multi`) o `rapid` sobe o mínimo de golpes se o golpe tiver a tag `multihit` — esta ficha **não** pede essa tag, para a garra não virar metralhadora.
  B: **só cortar a evolução genérica** (`{ dmg: 1.45, radius: 1.1 }`) e deixar o 360° do nv5. Barato, o evo sai da zona vermelha, e o golpe continua um arco que vira círculo. Sem cara.
  C: **a garra gasta 1 lastro** para um terceiro talho. Amarra a lâmina na bigorna: quem quer a garra boa é obrigado a pegar Defensa Férrea, e o eixo deixa de ser uma escolha. Rejeitada.

Pergunta ao dono: nenhuma além de aprovar a A. A garra não ganha multiplicador de marcha de propósito (senão o inicial depende do buff).

---

## Foco Resplandor (`flash-cannon`, «Flash Cannon»): Aço, modo Funcionamento + Balanceamento + Visual

Hoje: `beam` especial, forma `gem`, dmg 23, cd 1,05, raio 220, largura 30. nv1 29,7 (0,91), nv5 112 (0,73), evo 318 (1,13).
Problema / oportunidade: fraco no nv5 e é um raio de gema igual a Joya de Luz. Não marca ninguém.

Identidade: o único **raio** de Aço. Pinta ímã em linha reta. Não junta (isso é a bomba) e não espalha saltando (isso é o espelho).

Fantasia: o canhão de luz do Magneton, que deixa o metal do outro lado «grudado».

Alternativas
  A (recomendada) — **linha que imanta.** Cada inimigo que o raio atravessa ganha 1 de ímã. Se ele **já** tinha ímã antes deste acerto, o raio faz +10 % de dano por acúmulo, com teto de +30 % (3 acúmulos; o quarto fica para o meteoro e a bomba). O primeiro tiro numa horda limpa é só o dano cru. Não puxa e não lê lastro.
      Visual: o `gem` atual vira um feixe reto de aço polido (núcleo branco, borda `#8c9caf`), com um anel de ímã no ponto em que acerta alguém marcado (`FX.magnetSpark`: duas faíscas em U). Paleta `steel`, não a `rock` da gema genérica.
      Evolução (nv5): **trilho.** ×1,45 de dano, raio ×1,12, largura ×1,25, recarga ×0,90, e o feixe **fica no chão 1,2 s** como um trilho. Quem cruzar o trilho ganha 1 de ímã (uma vez por inimigo por trilho). O golpe deixa de ser só um flash e vira uma linha que a horda pisa. Não custa vida (Steel Beam com custo de vida é a B).
      `evoMods`: `{ t: '×1,45 daño, rayo más largo y grueso, y el haz queda en el suelo 1,2 s: quien lo cruza queda imantado', m: { dmg: 1.45, radius: 1.12, width: 1.25, cd: 0.90, rail: 1.2 } }`
      Melhoria associada: nenhuma nova. **Condição passa de `def` (Coraza) para `area` (Extensión).** Coraza fica com o Giro Bola. Se o canhão continuar em `def`, evoluir o marcador do ímã pede a mesma carta que evolui a bigorna — funciona, mas mistura a chave dos dois builds. É decisão do dono.
      Números: dmg **26** (era 23), o resto do raw igual, `magnet: 1`, `magnetDmg: 0.10`, `magnetDmgCap: 0.30`. Escada `beam` sem mudança. Harness: nv1 **33,5 (1,03)**, nv5 **126 (0,83)**, evo **241 (0,86)**. Fora do modelo: o +10 % por ímã já presente (no alvo cheio, +30 %) e o trilho, que reaplica marca. O nv5 um pouco baixo é de propósito: o valor extra é a marca, que o meteoro e a bomba é que transformam em dano de área.
      `desc`: «Un rayo de luz metálica que imanta a quien atraviesa. Si ya estaba imantado, duele un poco más.»
      Custo: no fim do `beam` genérico, `if (m.magnet && X.steelBeam) X.steelBeam(pl, m, hits)` em `combat-steel.js` (aplica ímã e o bônus, lendo o acúmulo **antes** de somar o deste tiro). O trilho é um campo `kind: 'steelRail'` com `fieldTick` no mesmo arquivo (segmento de dois pontos, teste de cruzamento, sem dano de vida — a marca é o efeito; o dano continua sendo o do raio). Desenho do trilho em `vfx-steel.js`. `dev.html` ganha o script.
      Riscos: o trilho com «Extensión» (`radiusMul`) fica longo; o teto de 1 marca por inimigo por trilho segura. Dois canhões não existem (um slot). Fantasma: o raio e o trilho aparecem e não marcam. Cooperativo: a marca no cliente vai pelo código `'n'`; o bônus de dano só no anfitrião. Props: o raio já dana props pelo `beam` genérico; o trilho não precisa danar de novo.
  B: **Rayo Metálico de verdade.** `kind` continua `beam`, mas a evolução vira uma carga de 0,6 s que custa **6 % da vida atual** (mínimo 1 de vida, nunca mata) e o raio faz ×1,8. Casa com o nome morto «Rayo Metálico» / Steel Beam. Dói em todo build, e dói mais na bigorna, que precisa da vida no meio da horda. Mais punitivo do que o fio precisa; fica de reserva se o dono quiser o custo.
  C: **só o número e a marca**, sem trilho (`dmg 26`, evolução `{ dmg: 1.5, width: 1.3 }`). A marca existe, a evolução não muda o comportamento.

Pergunta ao dono: a evolução pede Extensión (`area`) ou continua em Coraza (`def`)?

---

## Puño Meteoro (`meteor-mash`, «Meteor Mash»): Aço, modo Funcionamento + Visual

Hoje: `meteor` físico, `proj: comet`, dmg 34, cd 1,4, count 2, raio 54, knock 80. nv1 54,8 (**1,67 ▲**), nv5 152 (1,00), evo 259 (0,92). Confiança **baixa**. O st do nv1 é 24,3: o ▲ é o modelo contando a explosão como vários alvos.
Problema / oportunidade: cai em inimigos aleatórios, como qualquer meteoro. O nome morto da evolução era «Bomba Imán», mas a bomba vira golpe próprio — o meteoro não pode ser a mesma coisa. Não baixar o 34.

Identidade: o esmagador que **cai em cima de quem já está imantado** e, evoluído, gasta 1 acúmulo. Não é quem aplica a marca nem quem puxa a horda inteira (a bomba puxa).

Fantasia: o punho de metal que despenca no alvo marcado, e o chão cede.

Alternativas
  A (recomendada) — **cai no mais imantado.** Na escolha de alvo do `meteors()`, inimigos com ímã vêm primeiro (empate: o mais perto). Dano +8 % por acúmulo que o alvo **já** tem, teto +32 % em 4. Não consome no nv1: a marca fica para o próximo punho e para a bomba. Não lê lastro. Continua físico, então o AT do Cambio de Marcha entra por `atkFor` — é o único esmagador do ímã que gosta da lâmina. Isso é parcial de propósito: a bigorna não usa este buff.
      Visual: o cometa deixa de ser o `comet` de dragão. Punho de aço (`SHAPES.fist` em `vfx-steel.js`, 2 frames, paleta `steel`) com sombra que cresce, igual ao aviso do `meteor`. No impacto, anel baixo e lascas. Se o alvo tinha ímã, as lascas são puxadas para o centro (`FX.crush`).
      Evolução (nv5): **aplasta.** ×1,45 de dano, raio ×1,10 (não +2 meteoros: no nv5 o modelo já está no teto de 12 alvos, e mais um meteoro não muda o harness e infla a partida). No impacto, inimigos imantados num raio de 80 px são puxados para a cratera (chefes: 25 % do puxão) e **1 acúmulo** daquele alvo é gasto para um choque de 50 % do dano, no mesmo círculo. Não esvazia a marca (não é Combustão: sobra ímã, e o marcador tem o que repor).
      `evoMods`: `{ t: '×1,45 daño, más radio y, al caer sobre un enemigo imantado, lo aplasta: atrae a los marcados y gasta 1 imán en una segunda onda', m: { dmg: 1.45, radius: 1.10, crush: 1 } }`
      Melhoria associada: «Lluvia extra» (`syn_meteor`), que **já existe** e já soma +1 meteoro neste golpe. **Condição passa de `atk` para `syn_meteor`.** A entrada `evo` deixa de dizer «Bomba Imán» e fica `['Puño Meteoro', 'syn_meteor']`.
      Números: raw **igual** (dmg 34, cd 1,4, count 2, raio 54, knock 80), mais `magnetSeek: 1`, `magnetDmg: 0.08`. Escada `meteor` sem mudança. Harness: nv1 54,8 (**1,67 ▲**, confiança baixa — não é nerf), nv5 152 (1,00), evo **221 (0,79)**. Fora do modelo: +8 % por ímã, o puxão e o choque de 50 %. Num grupo já marcado o evo real fica perto de **1,0–1,15×**, não no 0,79. O ▲ do nv1 continua sendo artefato do modelo; no alvo único o st segue 24.
      `desc`: «Puños de acero que caen sobre los enemigos más imantados. Cuanto más imán llevan, más duele.»
      Custo: em `meteors()` (`combat.js` ~814), se `m.magnetSeek`, ordenar `near` por ímã e distância — a função de ordem mora em `combat-steel.js` (`X.magnetOrder`). No estouro do campo `meteor` (~1728), `if (m.crush && X.crush) X.crush(f)` antes ou depois do `blast`: puxa, gasta 1, segundo `blast` a 50 % com `ghost` respeitado. O gasto no cliente vira `G.Coop.status(e, 'n', -1)` e o anfitrião desconta. Puxão não mexe em `e.remote`.
      Riscos: «Lluvia extra» em 2 níveis soma +2 meteoros em cima dos 5 do nv5. O alvo prioritário recebe vários punhos. O teto de +32 % e o gasto de só 1 acúmulo no choque evitam que a marca vire infinito. Fantasma: os punhos caem, sem puxão e sem gasto. Não nerfar o 34 mesmo com o ▲.
  B: **o meteoro é quem puxa, já no nv1**, e a Bomba Imán não existe. Economiza um golpe novo e deixa o ímã com um esmagador só. O build fica mais curto e a bomba deixa de ser a peça que junta. Só se o dono não quiser o terceiro golpe novo.
  C: **não muda o dano nem o alvo**; a evolução genérica permanece. O ▲ do nv1 fica, e o golpe não entra no ímã.

Pergunta ao dono: nenhuma se a A for a escolhida. A B só se a Bomba Imán sair do pacote.

---

## Disparo Espejo (`mirror-shot`, «Mirror Shot»): Aço, modo Funcionamento + Balanceamento + Visual

Hoje: `bounce` especial, `proj: shard`, dmg 10, cd 0,64, speed 340, **count 1**, life 1,6, size 7, bounce 3. nv1 31,3 (0,95), nv5 148 (0,97, **2 projéteis**), evo genérico 461 (**1,64**). O bug do `count` undefined **não existe mais** neste raw.
Problema / oportunidade: o nv1 e o nv5 estão na faixa. A evolução genérica passa de 1,6×. O rebote hoje escolhe o inimigo mais perto (`rebound` em `combat.js` ~1362), igual a Bola Voltio. Não tem papel de ímã.

Identidade: o marcador que **espalha**. Cada salto procura quem tem **menos** ímã. O canhão concentra numa linha; este reparte pela horda.

Fantasia: um caco de espelho que pula de armadura em armadura até achar uma que ainda não brilha.

Alternativas
  A (recomendada) — **salta para o menos imantado.** No `rebound`, se `m.seekFew`, o próximo alvo é quem tem menos `magnet` (empate: o mais perto), ainda sem repetir quem este projétil já acertou. Cada acerto aplica 1 de ímã. **Sem** bônus de dano por acúmulo: se doesse mais no marcado, o espalhador ia querer focar, e viraria um canhão ruim. O dano cru fica o de hoje.
      Visual: o `shard` ganha um brilho de espelho (losango claro, rastro `spark` branco-azulado, paleta `steel`). No salto, um risco reto entre os dois alvos (`FX.mirrorLink`), não um arco de raio. Quem fica marcado solta um pingo de luz parado, para o jogador ver a marca sem ler número.
      Evolução (nv5): **o último salto estilhaça.** ×1,45 de dano, +1 rebote, **sem** projétil extra (a genérica dava +1 e empurrava o evo para 1,64×). Quando o caco não acha mais alvo, estoura num anel de 36 px a 50 % do dano e aplica 1 de ímã em quem estiver dentro. O espalhador, no fim, ainda pinta o grupinho onde parou.
      `evoMods`: `{ t: '×1,45 daño, +1 rebote y, al último salto, el destello estalla en esquirlas que imantan a los de alrededor', m: { dmg: 1.45, bounce: 1, shard: 36 } }`
      Melhoria associada: «Andanada» (`shots`), que já existe. O `bounce` tem tag `projectile`, então Andanada já soma +1 caco. **Condição passa de `atk` para `shots`.** A entrada `evo` deixa de dizer «Metaláser» e fica `['Disparo Espejo', 'shots']`. «Metaláser» não vira golpe.
      Números: raw igual, mais `magnet: 1`, `seekFew: 1`. Escada `bounce` sem mudança. Harness: nv1 31,3 (0,96), nv5 148 (0,97), evo **232 (0,82)**. Fora do modelo: o estilhaço do último salto (cerca de +15–25 % quando o anel pega gente; o evo real fica perto de 1,0×) e o valor de espalhar a marca para a bomba e o meteoro.
      `desc`: «Un destello metálico que rebota hacia el enemigo con menos imán, para repartir la marca.»
      Custo: `rebound` (`combat.js` ~1362) já tem um gancho do mesmo tipo (`X.acidPick` para a Bomba Ácida). Acrescentar `else if (p.src && p.src.seekFew && X.mirrorPick) best = X.mirrorPick(p, from)`. O estilhaço é `X.mirrorShard` quando o `rebound` retorna falso e `m.shard` existe (um `blast` pequeno + ímã). Forma em `vfx-steel.js`. Sem `kind` novo.
      Riscos: numa horda sem marca, «menos ímã» é todo mundo em 0, e o salto cai no mais perto — igual a hoje. Andanada + nv5 = 3 cacos: muito espalha, que é o papel. Fantasma: o caco quica e o estilhaço sai sem dano e sem marca. O cliente não escolhe o alvo pelo número de acúmulos se não tiver a contagem: **a escolha do próximo salto roda no anfitrião**; no cliente o caco pode ir ao mais perto só como visual. Dizer isso na implementação para o desenho não «errar» e aplicar dano (o `ghost` não dana).
  B: **salta para o mais imantado.** Foca, e briga com o canhão e com a bomba pelo mesmo papel. O ímã fica com três golpes que concentram e nenhum que espalha.
  C: **só a evolução de número** (`{ dmg: 1.4, bounce: 1 }`), sem `seekFew`. O evo entra na faixa e o golpe continua um rebote genérico.

Pergunta ao dono: nenhuma se a A for a escolhida.

---

## Giro Bola (`gyro-ball`, «Gyro Ball»): Aço, modo Funcionamento + Balanceamento + Visual

Hoje: `spin` físico, `melee: impact`, dmg 12, cd 1,05, count 3, raio 60. nv1 60,8 (**1,86 ▲**), nv5 284 (**1,86 ▲**), evo genérico 766 (**2,72**). Confiança alta: o ▲ é real.
Problema / oportunidade: é um pião genérico e está forte demais nos dois níveis. No jogo, Gyro Ball dói mais quanto mais **lento** o usuário está em relação ao alvo. Aqui o alvo muda o tempo todo; a leitura é o peso do próprio jogador contra a marcha, que é o que dá para montar de propósito.

Identidade: o único golpe que **fica mais forte com Defensa Férrea e mais fraco com Cambio de Marcha**. É o coração da bigorna e o par que não combina com a lâmina.

Fantasia: você vira uma bola de aço. Quanto mais chapa em cima, mais a bola esmaga; a engrenagem que te acelera tira o peso do golpe.

Alternativas
  A (recomendada) — **baixar o dano cru e devolver a força só no lastro.** dmg 12 → **6**. Cada volta multiplica o dano por `giroMul` (fórmula no fio). Sem buff, o harness fica em 0,93× nos dois níveis: jogável, sem ser o melhor golpe do jogo. Com lastro 5, ×1,50, e o efetivo sobe para cerca de **1,40×** a mediana — o prêmio de ter montado a bigorna, ainda dentro da faixa. Com marcha 5, ×0,60; o AT físico do mesmo buff (+40 % em 5) devolve um pedaço, e o giro fica em cerca de **0,78×** a mediana. Abaixo do giro sem buff (0,93×) e longe da bigorna pura (1,40×). Os dois buffs juntos: ×0,90 × 1,40 de AT ≈ **1,17×**, ainda pior que a bigorna sem marcha. Não imanta e não lê ímã.
      Visual: deixa o `impact`. Uma bola de aço com faixa clara girando em volta do sprite (`FX.gyroBall` em `vfx-steel.js`), maior conforme o lastro (até ×1,4 de desenho em 6, sem mudar o raio de dano — o raio de dano sobe na escada e no slam). Com marcha alta a bola fica mais rápida e mais fina, para o jogador ver que o golpe «não pegou peso».
      Evolução (nv5): **Cuerpo Pesado**, como comportamento, não como nome. ×1,4 de dano, raio ×1,12, e a **última volta** é um corpo pesado: aquele acerto usa `giroMul × 1,45`, knock 160 e +20 % de raio só naquela volta. Não ganha volta extra. A evolução genérica do `spin` (+1 volta, ×1,8, +20 % de raio) em cima do lastro ×1,50 estouraria a faixa no build certo; por isso a evolução troca o último golpe, em vez de acrescentar outro.
      `evoMods`: `{ t: '×1,4 daño, más radio y la última vuelta es un cuerpo pesado: duele más, empuja y el peso cuenta el doble en ese golpe', m: { dmg: 1.4, radius: 1.12, slam: 1 } }`
      Melhoria associada: nenhuma nova. Condição fica `def` (Coraza). A entrada `evo` fica `['Giro Bola', 'def']` (Cuerpo Pesado não vira outro id).
      Números: dmg **6**, cd 1,05, count 3, raio 60, `inertia: 1`. Escada `spin` sem mudança. Harness (sem lastro e sem marcha): nv1 **30,4 (0,93)**, nv5 **142 (0,93)**, evo **222 (0,79)**. O slam não está no modelo (uma das 4 voltas mais forte: cerca de +15 % no evo, real ~0,91× sem buff, ~1,36× na bigorna com lastro 5). Fora do modelo, de propósito: marcha 5 leva o efetivo para ~0,56× **antes** do AT, ~0,78× **com** o AT. Abaixo da faixa. É o castigo do par que não combina.
      `desc`: «Giras como una bola de acero. Con Defensa Férrea golpeas más; Cambio de Marcha lo debilita.»
      Custo: no tique do `spin` (`combat.js` ~1451), o dano passa por `X.gyroMul(pl, m, voltaAtual)` quando `m.inertia`. A função lê `buffSrc` e, se `m.slam` e é a última volta, aplica o ×1,45, o knock e o raio. O arrasto de velocidade **não** entra nesta conta (senão o lastro pagaria duas vezes): ele mora no getter `spd` do jogador, só para a Defensa Férrea. Desenho `FX.gyroBall`.
      Riscos: o harness vai mostrar um giro «normal». O agente de balance não pode subir o 6 de volta para 12, ou a bigorna fica em ~2,8×. Fantasma: a bola gira no tamanho do lastro daquela cópia (o buff é local) e não dana. Chefe no slam recebe o dano e um knock menor, como o resto do jogo. O AT da marcha no giro está explicado acima para ninguém «consertar» o castigo achando que o buff não faz nada.
  B: **castigo mais brando.** O mesmo desenho e o mesmo slam, com `1 − 0,05 × marcha` em vez de 0,08. Marcha 5 deixa o giro em ×0,75 (×1,05 com o AT): ainda pior que a bigorna, mas dentro da faixa. A escolha fica mais suave e menos óbvia. É a alternativa se ×0,60 parecer punitivo demais.
  C: **o giro lê a DEF de qualquer buff** (`buffs.def`), sem marcha na conta. Rizo Defensa e a própria Coraza de outros tipos viram a bigorna, e o Cambio de Marcha deixa de ser o contraposto. Não é a estratégia pedida.

Pergunta ao dono: o castigo da marcha no giro fica em ×0,60 com 5 acúmulos (A) ou no ×0,75 mais brando (B)?

---

## Defensa Férrea (`iron-defense`, «Iron Defense»): Aço, modo Funcionamento + Visual

Hoje: `buff`, DEF 0,11 por acúmulo, dur 7, stacks 5, cd 0,85. Seta genérica `arrow` na paleta `steel`. Não evolui, e continua sem evoluir.
Problema / oportunidade: é um buff de defesa igual a vários outros. Nada no tipo lê essas chapas, e o jogador não fica mais pesado.

Identidade: a única fonte de **lastro**. Sem ela, Giro Bola e Púas de Acero não têm o prêmio da bigorna. Não é um golpe de dano.

Fantasia: placas subindo no corpo. Cada placa pesa.

Alternativas
  A (recomendada) — **as chapas pesam.** Os números de DEF, duração, acúmulos e recarga ficam os de hoje. Cada acúmulo vivo deste buff (não de outro buff de DEF) reduz a velocidade de andar em 3 % (lastro 5 = −15 %, teto de leitura 6 = −18 %). Esse acúmulo **é** o lastro que o giro e as púas leem. A escada de `buff` continua (+1 acúmulo, +40 % potência, +50 % duração, +1 acúmulo e +40 % potência): potência sobe a DEF, não o arrasto. O arrasto é por acúmulo, com teto 6 na fórmula do giro.
      Visual: deixa de ser a seta. Chapas empilhando nos ombros do sprite (`FX.ironPlates` em `vfx-steel.js`), uma a mais por acúmulo, paleta `steel`. Some quando o buff cai.
      Evolução: nenhuma. Buff não evolui.
      Melhoria associada: nenhuma. Não tem condição de evolução.
      Números: os de hoje, mais `drag: 0.03`. Sem DPS.
      `desc`: «Aura de equipo: acumula mucha DEFENSA y te vuelve más pesado. Giro Bola y las púas aprovechan ese peso.»
      Custo: campo `drag` no raw. No getter `player.spd`, se `buffSrc['iron-defense']` estiver ativo, multiplicar por `(1 − 0,03 × min(6, n))`. Não usar `buffs.def`, para Rizo Defensa não deixar ninguém lento. Visual no cast do buff (o `buff()` genérico já desenha a seta; um `if (m.drag && G.FX.ironPlates)` troca o desenho). Sem `combat.js` além desse if, ou o desenho inteiro em `combat-steel.js` via o cast — o gancho mínimo é no `buff()` e no `spd`.
      Riscos: −15 % de andar é sentido, e a bigorna já briga de perto. Se for pesado demais para desviar, a alternativa B tira o arrasto e deixa o lastro só como número. Aliados na aura de equipe ganham a DEF (o buff já é de equipe) mas **não** o arrasto: o lastro é do lançador, senão o aliado fica lento sem ter pedido. Fantasma do cooperativo: o buff do companheiro já replica a aura; o arrasto só no dono do buff.
  B: **sem ficar mais lento.** O lastro existe para o giro e as púas, a velocidade de andar não muda. A fantasia de peso fica só no número do dano. Menos código (`player.js` não entra) e menos risco de a bigorna parecer ruim de controlar.
  C: **a defesa também solta espinhos** (dano em quem encosta). Repete as Púas de Acero e mistura buff com ataque.

Pergunta ao dono: a chapa deixa mais lento de verdade (−3 % por acúmulo) ou o peso é só na conta do giro e das púas?

---

## Cambio de Marcha (`shift-gear`, «Shift Gear»): Aço, modo Funcionamento + Visual

Hoje: `buff`, patk 0,08 e spd 0,10 por acúmulo, dur 7, stacks 5, cd 0,80. Seta genérica. Não evolui.
Problema / oportunidade: sobe AT físico e velocidade, e nenhum golpe de Aço trata isso como uma escolha. Hoje é sempre lucro.

Identidade: a única fonte de **marcha**. Cabeza de Hierro lê os acúmulos para cima; Giro Bola lê para baixo. O AT físico continua ajudando garra, meteoro, giro e púas — isso não muda, e está contado nas fichas para o castigo do giro não ser apagado em silêncio.

Fantasia: a engrenagem do Klinklang. Cada marcha te solta e tira peso dos golpes que precisavam de peso.

Alternativas
  A (recomendada) — **a engrenagem é a marcha, e a ficha do giro já diz o preço.** Números iguais aos de hoje. A conta do fio lê os acúmulos **deste** buff, não a velocidade total do jogador (Viento Afín, Carrera e nitro não entram na marcha). Não remove lastro: os dois buffs podem estar ativos, e a tabela do fio mostra que os dois juntos não deixam ninguém no pico. Não evolui.
      Visual: engrenagens girando aos pés (`FX.shiftGear` em `vfx-steel.js`), mais rápidas com os acúmulos, no lugar da seta. Paleta `steel` com um dente claro.
      Evolução: nenhuma.
      Melhoria associada: nenhuma.
      Números: os de hoje. Sem campo novo obrigatório: a leitura é `buffSrc['shift-gear'].n`. Sem DPS.
      `desc`: «Aura de equipo: acumula ATAQUE físico y VELOCIDAD. Cabeza de Hierro golpea más; Giro Bola golpea menos.»
      Custo: quase só texto e visual. A lógica está nas contas de `combat-steel.js` que leem o `buffSrc`. O `desc` é a chave i18n nova (frase inteira no `lang-pt.js` no fechamento).
      Riscos: o jogador que não lê a carta equipa os dois buffs e acha que bugou o giro. O desenho da bola fina (giro) e o texto da carta são o aviso. Não fazer o buff «não poder» ser pego junto com o giro: a escolha é o preço, não uma trava.
  B: **cada cast tira 1 lastro.** A anti-sinergia vira apagar o outro buff. Mais código, e o jogador perde a DEF que já tinha juntado. Mais duro do que a conta, e fácil de odiar.
  C: **não muda nada** além do desenho. A marcha deixa de ser um eixo e o giro não tem o que temer.

Pergunta ao dono: nenhuma se a A for a escolhida. O tamanho do castigo está na ficha do Giro Bola.

---

## Púas de Acero (`steel-spikes`, novo): Aço, modo Novo

Hoje: não existe. A bigorna só teria o Giro Bola, que é o corpo a corpo em volta de você. Falta a peça que fica **onde você passou**.
Problema / oportunidade: sem um segundo golpe, a bigorna é um buff e um pião. Com 2 vagas de ataque, o par é giro + púas.

Identidade: a única armadilha de Aço. Não gira com você, não imanta, não lê marcha. O lastro aumenta o **tamanho**, não um multiplicador de dano escondido.

Fantasia: tachinhas de metal no chão. Quanto mais pesado você está, maior o canteiro.

Alternativas
  A (recomendada) — **minas de aço que crescem com o lastro.** `kind: 'mine'` (reuso; confiança baixa, como Púas e Púas Tóxicas). Você larga 2 púas por cast. Quem pisa toma o dano e um lento de 0,22 por 1,2 s (o `slow` que o `hit` já aplica). O raio da explosão sai × `spikeRad` (lastro 5 = ×1,30, lastro 6 = ×1,36). O dano cru **não** ganha `giroMul`. São físicas, então o AT do Cambio de Marcha sobe o dano delas como sobe o de qualquer físico: com os dois buffs, as púas ficam boas e o giro perde o pico. O pacote bigorna ainda prefere só a Defensa Férrea.
      Visual: `SHAPES.caltrop` (4 pontas, paleta `steel`, ponta clara) no lugar da estrela genérica das Púas. Pisca quando arma, igual à mina. No estouro, lascas curtas, não uma bola de fogo.
      Evolução (nv5): **o chão fica armado.** ×1,4 de dano, raio ×1,15, e a explosão deixa um **canteiro de 2 s** (raio 70 % do estouro) que aplica o mesmo lento em quem atravessa, sem o dano cheio de novo (só 25 % do dano da púa, uma vez a cada 0,5 s). A armadilha vira uma poça de metal, não uma nuvem — não copiar o gás do Tóxico.
      `evoMods`: `{ t: '×1,4 daño, explosión más grande y el suelo queda sembrado 2 s: quien lo pisa va más lento', m: { dmg: 1.4, radius: 1.15, bed: 2 } }`
      Melhoria associada: «Campo minado» (`syn_mine`), que já existe (+30 % tamanho, +20 % dano das minas). Condição `syn_mine`. Entrada `evo`: `['Púas de Acero', 'syn_mine']`.
      Números: físico, dmg **24**, cd **1,2**, count **2**, raio **44**, dur 7 (vida da mina, igual ao padrão do `kind`), `lastroR: 0.06`, `slow: 0.22`. Escada `mine` sem mudança. Harness (confiança **baixa**, sem o lastro): nv1 **36,8 (1,12)**, nv5 **117 (0,77)**, evo **189 (0,67)**. O canteiro e o lento não entram. Com lastro 6 o raio ×1,36 empurra a área para perto do topo da faixa, não para o dobro, porque o coeficiente é 0,06 e não 0,10. Não subir o dmg 24 para «corrigir» o evo 0,67: o canteiro é o pedaço que falta.
      `desc`: «Púas de acero en el suelo. Con Defensa Férrea se clavan más grandes y frenan a quien las pisa.»
      Custo: raw novo em `steel.js`, id na lista `physical`. No spawn da mina (`mines()`), se `m.lastroR`, o `r` do campo já sai multiplicado (`X.spikeRadius`). O lento sai pelo `m.slow` que o `blast` / `hit` já conhecem — conferir na implementação se o `blast` repassa `slow`; se não repassar, um `X.spikeSlow` no estouro da mina, ao lado do gancho do Cerrojo Feérico. O canteiro é um campo `kind: 'steelBed'` desenhado no chão (`vfx-steel.js`), `fieldTick` em `combat-steel.js`. Sem `kind` novo no catálogo: a mina continua `mine`.
      Riscos: confiança baixa do harness, para os dois lados. Limite de minas por jogador já existe (`mines()`, as velhas somem). Com o Tóxico ou as Púas de Terra no mesmo Pokémon, o chão enche: o limite atual segura. Fantasma: as púas aparecem e não estouram com dano. O lento em cópia remota vai pelo fluxo de `slow` que o jogo já tem, se o anfitrião aplicar. Nome: não há «Púas de Acero» no dicionário; o fechamento adiciona a frase e o rótulo Steel Spikes.
  B: **Prensa** (`hard-press`), `kind: 'aura'`. Um anel contínuo em volta de você que lê lastro. O modelo de `aura` tem confiança melhor que o da mina, mas o anel ocupa o mesmo espaço do Giro Bola. Dois golpes «em volta do corpo» na mesma build. Por isso a mina é a recomendada.
  C: **as púas aplicam ímã.** A bigorna passaria a alimentar o meteoro sem o jogador ter escolhido o ímã. Os eixos se somam. Rejeitada.

Pergunta ao dono: mina (A) ou prensa em aura (B)? A A é a recomendada.

---

## Cabeza de Hierro (`iron-head`, «Iron Head»): Aço, modo Novo

Hoje: não existe. O nome está morto na tabela `evo` da Garra Metal. A lâmina não tem investida: a garra é o arco, e sem um golpe que leia a marcha o Cambio de Marcha só seria «+AT e +velocidade», igual a qualquer buff.
Problema / oportunidade: Golpe Aéreo, Pájaro Osado e Choque Anímico já têm investidas com cara. Esta tem que ser a investida do **peso contra a velocidade**, não outro soco que arremessa.

Identidade: a investida que dói mais quanto mais **marcha** você tem, e dói menos com lastro. É o inverso do Giro Bola. A garra não faz isso.

Fantasia: a cabeçada do Aggron. Você abaixa a cabeça e atravessa. A engrenagem te joga; a chapa te segura.

Alternativas
  A (recomendada) — **investida com a marcha.** `kind: 'dash'` físico. O traço usa o `dash` genérico (atravessa, não toma dano no meio, dana props no caminho, como os outros dashes). O dano de cada acerto multiplica por `headMul`. Sem os dois buffs, ×1,00. Marcha 5: ×1,40, e o AT físico do mesmo buff entra por cima (o harness não vê buff: o efetivo da lâmina montada fica acima da mediana, e é o prêmio de ter gasto o buff). Lastro 5: ×0,75, mais o −15 % de andar da Defensa Férrea — você cruza, mas o golpe e o passeio ficam piores. Não imanta.
      Visual: o sprite abaixa (o `cast` já existe) e um elmo / cabeça de metal risca o traço (`FX.ironHead` em `vfx-steel.js`: bloco trapezoidal na paleta `steel`, faixa branca, impacto `impact` no fim do traço). Não usar o punho do meteoro.
      Evolução (nv5): **doble golpe.** ×1,25 de dano, recarga ×0,90, e 0,16 s depois sai um segundo impacto a 70 % do dano, no mesmo traço, também com `headMul`. É o Doble Golpe Metálico como comportamento da cabeçada, não como quarto golpe novo. Não aumenta o alcance (a genérica do `dash` alonga e ainda dá ×1,9; aqui o segundo golpe é a mudança).
      `evoMods`: `{ t: '×1,25 daño, menos recarga y, un instante después, un segundo cabezazo al 70 % por el mismo camino', m: { dmg: 1.25, cd: 0.90, bash: 2, bashK: 0.7 } }`
      Melhoria associada: «Embiste» (`syn_dash`), que já existe. Condição `syn_dash`. Entrada `evo`: `['Cabeza de Hierro', 'syn_dash']`.
      Números: dmg **30**, cd **1,0**, raio 120 (distância), largura 34, knock 160, `marcha: 0.08`, `lastroPen: 0.05`. Escada `dash` sem mudança. Harness (sem buff): nv1 **31,9 (0,98)**, nv5 **129 (0,85)**, evo **179 (0,63)**. O segundo impacto não entra no modelo: +70 % no mesmo traço leva o evo real para cerca de **1,0×** sem buff. Com marcha 5, por cima disso, o `headMul` ×1,40. Não somar o `headMul` dentro do dmg cru, ou o golpe fica alto para quem não montou a lâmina.
      `desc`: «Te lanzas de cabeza. Con Cambio de Marcha duele más; el peso de Defensa Férrea lo frena.»
      Custo: raw novo, id em `physical`. No `dash()` genérico, `if (m.marcha && X.ironHead) X.ironHead(pl, m)` devolve o multiplicador aplicado no `hit` daquele cast (não um dash paralelo: o traço continua o do motor). O segundo golpe é um `pending` de 0,16 s com o mesmo segmento, `bashK` no dano, sem teleportar de novo. Desenho em `vfx-steel.js`. O `dash` fantasma já não move o jogador (`combat.js`): o segundo golpe também não move, e não dana.
      Riscos: três investidas no mesmo Pokémon se ele tiver Voador ou Fada (Golpe Aéreo, Choque Anímico). O jogador escolhe as vagas; não fundir os dashes. O segundo golpe em chefes é só dano, sem knock extra além do que o `hit` já reduz. «Embiste» dá +20 % de dano e −15 % de recarga em todo dash: a cabeçada herda, como os outros. Fantasma: o risco do traço aparece, sem o segundo dano.
  B: **Plancha (Smart Strike):** não se desloca. Um corte reto (`kind: 'gust'` ou `beam` curto) que sempre acerta o mais próximo e lê a marcha. Mais simples, e a lâmina fica com dois cortes parados (garra + plancha) e zero mobilidade. A investida é o que diferencia.
  C: **a cabeçada gasta 1 marcha** para o dobro de dano. O buff que você juntou desce sozinho. A lâmina passa a brigar com o próprio buff. Rejeitada.

Pergunta ao dono: nenhuma se a A for a escolhida.

---

## Bomba Imán (`magnet-bomb`, «Magnet Bomb»): Aço, modo Novo

Hoje: não existe. O nome está morto na evolução do Puño Meteoro. O ímã, sem ela, marca e o meteoro cai em cima — falta quem **junta** os marcados num ponto. Com 2 vagas, o par do ímã pode ser espelho + bomba, ou canhão + meteoro. A bomba é o que faz o par «marcar e juntar» existir antes da evolução do meteoro.
Problema / oportunidade: se a bomba também der muito dano de área, o meteoro fica sobrando. O valor dela é o puxão; o dano fica no chão da faixa.

Identidade: o projétil que **voa até o inimigo com mais ímã**, puxa os outros marcados para lá e estoura. Não cai do céu (isso é o meteoro) e não espalha (isso é o espelho).

Fantasia: a bomba do Magnemite, um ímã que gruda na armadura mais carregada e arrasta as outras.

Alternativas
  A (recomendada) — **ímã teleguiado, explosão modesta, puxão de verdade.** `kind: 'homing'` especial (não entra em `physical`: o AT da marcha não soma aqui, senão a lâmina também maximizaria o juntador). Sem marca nenhuma, voa até o mais próximo e estoura do mesmo jeito — dá para usar sozinha, só não junta ninguém. Com marca, o alvo é o de maior `magnet`. No impacto, inimigos com ímã ≥ 1 num raio de 64 px são puxados (chefes: 25 %) e a explosão (raio 48) acerta todo mundo que ficou no círculo, **uma vez**, com o dano do golpe. Não consome ímã. Não lê lastro.
      Visual: esfera com um U de ímã (`SHAPES.magnet` em `vfx-steel.js`, paleta `steel`, pólos branco e `#56667a`), rastro de limalha. No puxão, riscos curtos dos marcados até o centro. Estouro em anel de limalha, não em chama.
      Evolução (nv5): **gruda e depois estoura.** ×1,35 de dano, raio ×1,25, e a bomba **fica grudada 0,35 s** puxando antes de estourar. O estouro aplica 1 de ímã em quem estava limpo dentro do círculo, uma vez. A evolução deixa a bomba capaz de **começar** uma corrente sozinha; antes disso, sem marcador, ela só é um homing que explode. Não ganha a terceira bomba da evolução genérica do `homing` (×1,8 e +2 projéteis), que o harness leria como alvo único e a partida sentiria como três juntadores.
      `evoMods`: `{ t: '×1,35 daño, explosión más grande y la bomba se pega 0,35 s, atrae a los imantados y al estallar imanta a quien estaba dentro', m: { dmg: 1.35, radius: 1.25, stick: 0.35, magnet: 1 } }`
      Melhoria associada: nenhuma nova. **Condição `mag` (Imán).** A carta Imán hoje só aumenta o raio de experiência; aqui ela é a chave temática para evoluir a bomba, no mesmo esquema das outras condições (você pegou a carta uma vez na run). Não muda o que Imán faz. Se o dono achar a carta confusa, a condição alternativa é `cd` (Reflejos), sem carta nova.
      Números: dmg **26**, cd **1,15**, count 1, speed 280, life 1,3, raio de explosão **48**, `seekMost: 1`, `pull: 64`. Escada nova `iman` (+40 % dano / +25 % raio de explosão / −20 % recarga / **+1 bomba e +25 % dano**), no lugar da escada `homing` que soma projétil cedo demais. Harness, que trata `homing` como **1 alvo e ignora a explosão**: nv1 **22,6 (0,69)**, nv5 **98,9 (0,65)**, evo **134 (0,47 ▼)**. Estimativa se a explosão contar como círculo (não é o harness): nv1 **~32 (0,98)**, nv5 **~175 (1,15)**, evo **~296 (1,05)**. O ▼ do evo no harness é falso alarme. **O agente de balance não sobe o dmg 26 para a mediana do homing**, senão o círculo passa de 1,6×.
      `desc`: «Una bomba que vuela hacia el enemigo más imantado, junta a los demás marcados y estalla.»
      Custo: raw novo, **fora** de `physical`, `ladder: 'iman'` em `LADDERS`. Na hora de mirar o `homing` (`fireProjectiles`), se `m.seekMost`, o ângulo sai de `X.magnetAim` (maior ímã no alcance; senão o mais perto). A explosão não é o dano de contato mais um extra: o projétil viaja com dano 0 e o `blast` no impacto é o dano (senão dobra). Padrão próximo da semente que estoura, com o puxão **antes** do `blast` e só em quem tem ímã. Grudar é um campo curto `kind: 'magnetStick'` (0,35 s) que puxa e depois estoura; no nv1 estoura na hora. Puxão não move `e.remote`. Código `'n'` para a marca da evolução. Desenho em `vfx-steel.js`.
      Riscos: o falso ▼ está escrito acima de propósito. Duas bombas no nv5 podem puxar o mesmo grupo duas vezes: a segunda acha o alvo já no centro, e o puxão não soma distância infinita (cada puxão é no máximo ~40 px, chefes 25 %). Sem marcador, `seekMost` cai no mais perto — a bomba não fica morta. Fantasma: a bomba voa, gruda no desenho e estoura sem dano, sem puxão e sem marca. Especial: a marcha não aumenta este dano. O meteoro, físico, continua sendo o esmagador que gosta do AT.
  B: **`kind: 'meteor'`, count 1.** O harness conta a área (a confiança é baixa, mas o número aparece) e «Lluvia extra» também solta mais uma bomba. O desenho de queda cola no Puño Meteoro. Só vale se o dono não quiser um homing cujo harness mente. A recomendação continua sendo a A, com o aviso em negrito para o balance.
  C: **estoura gastando todos os ímãs**, dano × acúmulos. É a Combustão com outro nome. O fio pediu para não copiar isso. Rejeitada.

Pergunta ao dono: a bomba fica teleguiada (`homing`, harness ▼ de propósito) ou vira meteoro para o modelo enxergar a área?

---

## Tabela-resumo do tipo

Score do harness e, entre parênteses, a razão sobre a mediana (nv1 32,7 · nv5 152,2 · evo 281,5). Faixa 0,6–1,6×. «Proposta» é a alternativa A, simulada com as mesmas fórmulas do `ataques_balance.js` (escada, evolução e, na garra, o passe global de melee). Não foi gravada no catálogo.

| id | modo | recomendada | hoje nv1 / nv5 / evo | proposta nv1 / nv5 / evo | build | não entra no modelo |
|---|---|---|---|---|---|---|
| `metal-claw` | Func. + Bal. + Visual | A: escada sem 360°, evo segundo talho | 37,8 (1,16) / 234 (1,54) / 579 (**2,06**) | 37,8 (1,16) / 128 (0,84) / 183 (0,65)* | Lâmina | segundo talho (~×1,7 no alvo; evo real ~1,1×), knock |
| `flash-cannon` | Func. + Bal. + Visual | A: imanta em linha, evo trilho | 29,7 (0,91) / 112 (0,73) / 318 (1,13) | 33,5 (1,03) / 126 (0,83) / 241 (0,86) | Ímã | +10 % por ímã (teto +30 %), trilho |
| `meteor-mash` | Func. + Visual | A: cai no mais imantado, evo aplast | 54,8 (**1,67 ▲**) / 152 (1,00) / 259 (0,92) | 54,8 (**1,67 ▲**) / 152 (1,00) / 221 (0,79)* | Ímã | +8 % por ímã (teto +32 %), puxão, choque 50 %. Confiança **baixa**. Não nerfar o 34 |
| `mirror-shot` | Func. + Bal. + Visual | A: salta ao menos imantado, evo estilhaço | 31,3 (0,95) / 148 (0,97) / 461 (**1,64**) | 31,3 (0,96) / 148 (0,97) / 232 (0,82)* | Ímã | estilhaço do último salto (~+15–25 %) |
| `gyro-ball` | Func. + Bal. + Visual | A: dmg 6, `giroMul`, evo corpo pesado | 60,8 (**1,86 ▲**) / 284 (**1,86 ▲**) / 766 (**2,72**) | 30,4 (0,93) / 142 (0,93) / 222 (0,79)* | Bigorna | lastro ×1,50 (efetivo ~1,40×), marcha ×0,60 (efetivo ~0,78× com o AT), slam |
| `iron-defense` | Func. + Visual | A: lastro e −3 % andar por acúmulo | buff | buff | Bigorna | arrasto, chapas |
| `shift-gear` | Func. + Visual | A: marcha; o giro lê e perde | buff | buff | Lâmina | a conta está no giro e na cabeçada |
| `steel-spikes` (novo) | Novo | A: mina, raio com lastro, evo canteiro | — | 36,8 (1,12) / 117 (0,77) / 189 (0,67)* | Bigorna | lento, canteiro, raio ×1,30 com lastro 5. Confiança **baixa** |
| `iron-head` (novo) | Novo | A: dash com marcha, evo segundo golpe a 70 % | — | 31,9 (0,98) / 129 (0,85) / 179 (0,63)* | Lâmina | `headMul` (×1,40 com marcha 5, ×0,75 com lastro 5), segundo golpe |
| `magnet-bomb` (novo) | Novo | A: homing até o mais imantado, puxa, estoura | — | 22,6 (0,69) / 99 (0,65) / 134 (**0,47 ▼**)* | Ímã | a explosão em círculo (~0,98 / 1,15 / 1,05). **Não subir o dano cru** |

\* O harness oficial, quando estes campos existirem, continua cego ao que está na última coluna. Os ▼ e os 0,6× da garra, do giro evoluído, da cabeçada e da bomba são falso alarme no mesmo sentido das fichas de Fogo e de Fada. A exceção que **não** é falso alarme: o Giro Bola com Cambio de Marcha fica fraco de propósito.

Depois da reforma o tipo passa de 5 para 8 golpes de dano, mais os 2 buffs. Papéis: arco frontal (Garra Metal), raio que marca em linha (Foco Resplandor), queda no marcado (Puño Meteoro), rebote que espalha a marca (Disparo Espejo), pião que lê o peso (Giro Bola), chapas (Defensa Férrea), engrenagem (Cambio de Marcha), armadilha no chão (Púas de Acero), investida da marcha (Cabeza de Hierro) e ímã que junta (Bomba Imán). **Nenhum `kind` novo.** Escadas novas: `garra` e `iman`. O `break` não muda.

**Arquivos que a implementação tocaria** (para dimensionar, não para fazer agora): `js/data/moves/steel.js` (raw, `physical`, `evo`, `evoMods`), `js/data/moves.js` (escadas `garra` e `iman`; as entradas `evo` dos nomes mortos), `js/systems/combat-steel.js` (**novo**), ganchos pequenos no `combat.js` (`beam`, ordem do `meteors`, `rebound`, tique do `spin`, spawn da `mine`, mira do `homing`, `dash`, cast do `buff`), `js/entities/player.js` (arrasto só do `iron-defense`, se a A da defesa for a escolhida), `js/entities/enemy.js` e `js/net/coop.js` (campo `magnet` e código `'n'`), `js/entities/vfx-steel.js` (**novo**) e as linhas `MOVE` em `vfx.js`, `dev.html`, `tools/aco-ataques-preview.html` (novo, copiado do de Fogo). Fechamento, depois: `lang-pt.js` (frase inteira, inclusive Giro Bola, Disparo Espejo e Púas de Acero), `changelog.js`. Sem servidor, Firebase nem custos.

---

## Decisões do dono

1. **O fio.** Lastro e marcha no jogador, ímã só nos golpes que marcam, Armadura rota intocada (só escudo). É o que as fichas assumem. Se preferir alargar o `break` ou uma marca única no lugar dos dois eixos, as fichas mudam.
2. **Aprovar cada ficha A**, ou trocar. As perguntas que mudam trabalho estão nas fichas: castigo do giro (A ×0,60 ou B ×0,75 em 5 acúmulos de marcha); Defensa Férrea deixa mais lento (−3 % por acúmulo) ou o peso é só número; Foco Resplandor evolui com Extensión (`area`) em vez de Coraza (`def`); Púas são mina (A) ou aura (B); Bomba Imán é `homing` com harness ▼ de propósito (A) ou `meteor` (B); a bomba evolui com a carta Imán (`mag`) ou com Reflejos (`cd`).
3. **Não nerfar o Puño Meteoro** por causa do ▲ 1,67 no nv1. Confiança baixa, e o alvo único está em st 24.
4. **Nomes mortos.** Cabeza de Hierro e Bomba Imán passam a ser golpes novos. Cuerpo Pesado, Rayo Metálico e Metaláser ficam só como texto de comportamento. As entradas `evo` usam o nome do próprio golpe, porque o nome na carta não muda.
5. **Sem melhoria nova** (`syn_`). O pacote usa Coraza, Extensión, Andanada, Lluvia extra, Campo minado, Embiste e Imán, que já existem. A conquista de maestro de movimentos sobe com os 3 golpes novos, como nos tipos anteriores — isso é fechamento, não desenho.
