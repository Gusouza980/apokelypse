# Normal (`normal`): fichas de ataque, fase 1

Pipeline `pokesurvivor-ataques`. Modo: **Novo / reformulação** (visual, funcionamento, evolução do nv5 com comportamento novo, balanceamento e 6 ataques novos), no padrão de Aço (`docs/ataques/aco-fichas.md`) e Fogo (`docs/ataques/fogo-fichas.md`).
**Status (19-11-2026): fichas aprovadas e implementadas** (fases 2, 3 e 5 feitas: `vfx-normal.js`, `combat-normal.js`, `moves/normal.js`, PT-BR e changelog). O texto abaixo é o registro da fase 1.

Nomes e `desc` de jogo em **espanhol** (chave i18n). O nome entre parênteses é o inglês oficial que o `lang-pt.js` mostra ao jogador quando a chave solta existe. Onde não existe, a ficha diz — o fechamento cria a frase inteira.

Medição fresca: `node tools/balance/ataques_balance.js --type normal` e `--move <id>` em 19-11-2026. Mediana global: **nv1 32,7 · nv5 141,8 · evo 267,3**. Faixa ×0,6–×1,6. O modelo é dano × acertos × alvos ÷ ciclo. Não conta knock, stun, estado, explosão secundária, crit, isca nem nada que dependa da vida do alvo ou do jogador. Os números «propostos» foram simulados numa cópia do catálogo fora do repo (mesmo `ataques_balance.js`, escadas novas incluídas).

---

## Fase 0: briefing

**O que existe** (`js/data/moves/normal.js`): 7 golpes de dano e 5 buffs. `tackle` é o inicial do tipo (`START.normal`) e o fallback de `startFor`. `evoMods` está **vazio**: todos evoluem pela regra genérica do `kind`. Os nomes da tabela `evo` (Derribo, Velocidad Extrema, Gigaimpacto, Alboroto, Doble Equipo, Rayo Prisma, Triataque) são **dado morto**: desde 18-11 o nome não muda ao evoluir (`moves.js` `evolve`). Dá para reusar a fantasia como comportamento; Triataque vira golpe novo.

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `tackle` | melee | 33,0 (1,01) | 198 (1,40) | 490 (**1,83**) | Inicial. O nv1 está certo. O degrau 360° do `melee` e a evolução genérica (×1,9 e 360° de novo) viram um pião. Mesmo desenho `impact` do Golpe Cuerpo |
| `quick-attack` | dash | 27,2 (0,83) | 110 (0,77) | 291 (1,09) | Um pouco fraco. É o dash mais genérico do jogo (há 10 dashes no catálogo, quase todos com cara própria) |
| `body-slam` | melee | 43,0 (1,32) | 227 (**1,60 ▲**) | 561 (**2,10**) | Mesmo arco do Placaje, só mais lento e mais forte. O 360° do nv5 estoura. Knock fora do modelo |
| `hyper-voice` | nova | 84,5 (**2,59 ▲**) | 344 (**2,43 ▲**) | 745 (**2,79**) | O mais forte do tipo em tudo, e está no pool de **todo** Pokémon. 9 notas com perfuração |
| `substitute` | turret | 35,0 (1,07) | 199 (1,40) | 503 (**1,88**) | Torreta que atira estrelas. Fantasia errada: o Substitute do jogo é um **boneco isca**. Igual ao Fuego Fatuo antes da reforma |
| `hyper-beam` | charge | 37,6 (1,15) | 137 (0,97) | 325 (1,22) | Números saudáveis. Terceiro raio carregado do jogo (Rayo Solar, Sofoco); sem nada próprio |
| `rapid-spin` | spin | 49,5 (1,51) | 231 (**1,63 ▲**) | 623 (**2,33**) | Pião genérico, forte. Há 5 spins no catálogo; o Giro Bola já lê peso |
| `work-up`, `defense-curl`, `wish` | buff | — | — | — | Universais (`UNIVERSAL_BUFFS`) |
| `swords-dance`, `belly-drum` | buff | — | — | — | Só Pokémon de tipo Normal. O Tambor cobra vida (`hpCostPerLevel`) |

(Score = média geométrica entre alvo único e área. Entre parênteses, razão sobre a mediana global.)

### O que é diferente no Normal (pesa em todas as fichas)

- **Todo golpe de dano Normal está no pool de todo Pokémon.** `poolFor` (`moves.js` ~440) soma `POOL.normal` (menos os buffs) para qualquer um, e o `candidates` de `levelup.js` (~137) sorteia 8 do pool com peso igual. Hoje um Pokémon de tipo único de Fogo vê 7 golpes Normais + 3 buffs universais + 12 de Fogo: 32 % das cartas de golpe novo são Normais. **Com 6 golpes novos universais, sobe para 46 %**, e a identidade de cada tipo dilui. Ver a decisão do pool logo abaixo.
- **Normal não tem estado de tipo.** `TYPE_TAG` e `G.TypeStatus.BY_TYPE` não têm `normal`. Os golpes não aplicam nada ao acertar. A reforma não cria um estado Normal no inimigo: o recurso novo fica **no jogador** (ver o fio).
- O **Hyper Voice** em ▲ é o problema mais urgente do tipo: é universal, então infla o pool de todos os Pokémon.
- **Bug de tradução (achado, vale independente da reforma):** `'Hiperrayo'` e `'Giro Rápido'` **não têm chave** em `js/data/lang-pt.js`. O jogador PT-BR vê o nome em espanhol. O fechamento cria `'Hiperrayo': 'Hyper Beam'` e `'Giro Rápido': 'Rapid Spin'`.
- **Discos (MT).** `js/data/tms.js` vende `body-slam` (810), `hyper-beam` (1200), `hyper-voice` (840), `substitute` (400) e `swords-dance` (400). Mudar o Sustituto muda o que quem comprou o disco recebe (o id não muda; o golpe muda). Ver a pergunta ao dono.
- Todo `melee` recebe +20 % de dano, +25 % de alcance e de arco no carregamento (`moves.js` ~404). Os números das fichas são o raw; o DPS citado é o do harness, depois desse passe. Com um `melee` equipado o jogador leva −25 % de dano (`player.js` `hurt`, `close`). Isso entra no fio.

### Decisão do pool (proposta)

Os **7 golpes atuais continuam universais** (são o «básico» que todo mundo conhece). Os **6 novos** levam um campo `normalOnly: 1` e só entram no pool de Pokémon com tipo Normal — a mesma regra que os buffs Danza Espada e Tambor já seguem. Fora disso, chegam pelo ensino de aliado (`allyLearnMoves`) e, se o dono quiser, por disco. Custo: em `poolFor`, `if (d && d.kind !== 'buff' && !d.normalOnly) ids.add(id)`. O pool dos Pokémon Normais sobe de 12 para 18; os outros tipos não mudam.

### Onde o Normal vive no código

- **Não há** `js/systems/combat-normal.js`. Grep dos 12 ids em `combat.js`: nenhum ramo por golpe. Só `kind` genérico (`melee`, `dash`, `nova`, `turret`, `charge`, `spin`, `buff`) e as linhas `MOVE` de `vfx.js`.
- **Não há bloco para migrar.** O código novo nasce em `js/systems/combat-normal.js`, registrado com `G.Combat.register`, no molde de `combat-steel.js` / `combat-fire.js`. O `combat.js` só ganha a chamada `X.algo(...)` quando o campo do golpe existir. O A/B (`combat_fingerprint.js`) tem que dar `changed: []` antes da primeira mudança de comportamento só se algum bloco for movido; não é o caso.
- Visual hoje (`vfx.js` `MOVE`): `tackle`, `body-slam`, `rapid-spin` → `melee: impact`; `quick-attack` → `proj: streak`; `hyper-voice` → `proj: note`; `substitute` → `proj: star`; `hyper-beam` → `beam/proj: comet` (o cometa de dragão); buffs `arrow` (Avivar paleta `normal`, Rizo Defensa `steel`, Danza Espada e Tambor `fighting`), Deseo `heart`. Paleta `normal`: `#3e3834 #7a7068 #c4bcb0 #ece6dc #ffffff`.
- Desenho novo em `js/entities/vfx-normal.js` (novo), carregado depois de `vfx-steel.js`. Preview novo `tools/normal-ataques-preview.html`, copiado de `tools/aco-ataques-preview.html`. `dev.html` ganha os dois `<script>`.
- Vagas de uma run: ataque 2 (até 6), buff 2 (até 4). Cada build abaixo cabe em **2 ataques + 1 buff**.
- Todo golpe continua danando props. No cooperativo o `ghost` repete o visual sem dano e sem estado.

### Chaves de nome em `lang-pt.js`

| chave ES | o jogador vê |
|---|---|
| Placaje | Tackle |
| Ataque Rápido | Quick Attack |
| Golpe Cuerpo | Body Slam |
| Vozarrón | Hyper Voice |
| Sustituto | Substitute |
| Derribo · Velocidad Extrema · Gigaimpacto · Alboroto · Doble Equipo | Take Down · Extreme Speed · Giga Impact · Uproar · Double Team (já existem; viram texto de comportamento) |
| Danza Espada · Tambor · Avivar · Rizo Defensa · Deseo | Swords Dance · Belly Drum · Work Up · Defense Curl · Wish |

Sem chave (o fechamento cria): Hiperrayo → Hyper Beam, Giro Rápido → Rapid Spin, Superdiente → Super Fang, Rapidez → Swift, Triataque → Tri Attack, Explosión → Explosion, Sorpresa → Fake Out, Desquite → Retaliate, e os rótulos novos «Revancha» → **Revanche** e «Aguante» → **Aguante** (a melhoria).

---

## Fio do tipo: **o básico bem feito, e a Revanche de quem apanha**

O Normal é o tipo que todo Pokémon tem à mão. Por isso o fio **não** é um estado no inimigo (não copia Combustão, ímã, veneno que piora). São duas coisas:

1. **Cada golpe é um arquétipo puro**, que nenhum outro tipo faz igual: o combo de três (Placaje), a mordida que tira um pedaço da vida (Superdiente), o tapa que abre a luta (Sorpresa), as estrelas que caçam o atirador do fundo (Rapidez), o triângulo que empresta estados de outros tipos (Triataque), o boneco isca (Sustituto), o raio que procura a fila mais cheia (Hiperrayo), a voz que abre espaço (Vozarrón), o pião que te acelera (Giro Rápido), o último recurso (Explosión).
2. **«Revancha» (Revanche), no jogador.** Um contador de raiva que sobe quando você **apanha**. Só três golpes leem; dois geram de propósito. É o eixo do brigão, que já tem −25 % de dano recebido com um `melee` equipado.

### Revanche: contas

```
revanche   0..5 acúmulos (teto 7 com a melhoria «Aguante»)
+1         a cada golpe que você leva de verdade (player.hurt passou do invuln, da esquiva e da Graça)
+1         ao lançar Tambor (paga vida)            +2  ao estourar Explosión (paga vida)
duração    todos os acúmulos somem 4 s depois do último ganho (6 s com «Aguante»)
```

O `invuln` de 0,45 s depois de cada golpe já limita o ganho a ~2 por segundo. Quem lê:

| golpe | leitura | em 5 acúmulos |
|---|---|---|
| Golpe Cuerpo | dano × (1 + 0,08 × n), não gasta | ×1,40 |
| Desquite (novo) | dano × (1 + 0,12 × n), não gasta | ×1,60 |
| Golpe Cuerpo **evoluído** (Gigaimpacto) | com 5 ou mais, **gasta tudo** num golpe 360° | ver a ficha |

Ataque Rápido não lê os acúmulos: ele **reage** ao golpe (prioridade), que é a mesma ideia de «responder a quem te bateu» sem mexer no contador.

- Recurso **local** de cada jogador: não precisa de código de rede. O bônus de dano roda em quem lança, como o resto do `atkFor`.
- Visual: veia de raiva (`SHAPES.anger`, a cruz vermelha dos mangás) no canto da cabeça do sprite, que pulsa mais forte por acúmulo; some com a Revanche. Sem número na tela.
- Custo: um gancho no fim de `player.hurt` (`if (X.gritOnHurt) X.gritOnHurt(this)`, só se `!this.remote`), um no custo de vida do Tambor (`buffs.js` ~243) e a leitura em `combat-normal.js`. Tag nova `grit` («Revancha») em `TAG_ORDER`/`TAG_LABEL`, posta por `tagsOf` em golpe com `grit` ou `gritGain`.

### Melhoria nova: **«Aguante»** (`syn_grit`)

`desc`: «La Revancha llega hasta 7 acumulaciones y dura 2 s más.»
- `affects: ['grit']`, `max: 1`, `synW: 6`, `noTier: true` (como Embiste). Só aparece se você tiver Golpe Cuerpo, Desquite, Explosión ou Tambor.
- Condição de evolução do **Desquite**. Golpe Cuerpo continua com a sua (ver ficha), para não amarrar duas evoluções na carta nova.
- Com 7: Golpe Cuerpo ×1,56, Desquite ×1,84. O Gigaimpacto continua disparando em 5 e gasta tudo (os 2 a mais dão +20 % naquele golpe).
- Nome: «Aguante» é o Endure do jogo, e não há golpe com esse id no catálogo. Alternativa «Temple».

### Builds

| build | golpes (par mínimo) | buff | o que a combinação faz | o que não combina |
|---|---|---|---|---|
| **Brigão** | Golpe Cuerpo + Desquite | Tambor (ou Rizo Defensa) | Você fica no meio, leva −25 % por ter `melee`, a Revanche sobe; o Golpe Cuerpo bate ×1,40 e o Desquite persegue quem te bateu a ×1,60. Tambor paga vida e dá +1 | **Sustituto.** O boneco tira os inimigos de cima de você: menos golpes recebidos, menos Revanche |
| **Isca** | Sustituto + Explosión (ou Hiperrayo) | Rizo Defensa | O boneco junta a horda num ponto; a Explosión ou o raio acham a horda junta. Você apanha pouco | Desquite e Golpe Cuerpo rendem o dano cru: a Revanche quase não sobe |
| **Abre-luta** | Sorpresa + Superdiente | Avivar | A Sorpresa pune quem acabou de chegar (vida cheia); o Superdiente morde o mais grosso do grupo. Anti-onda e anti-tanque | Vozarrón. Ele acerta todo mundo logo, e a Sorpresa perde os alvos de vida cheia |
| **Combo** | Placaje + Giro Rápido (ou Ataque Rápido) | Danza Espada | Básico físico rápido, móvel; o Giro te acelera e solta das armadilhas | Nada lê Revanche aqui; é o build «sem conta», jogável sozinho |

Triataque, Rapidez e Vozarrón são **coringas**: não leem Revanche e combinam com qualquer coisa — o Triataque, em especial, alimenta golpes de **outros** tipos (Combustão do Fogo, Infortunio do Fantasma). Isso é o papel do Normal: cobertura.

---

## Placaje (`tackle`, «Tackle»): Normal, modo Funcionamento + Balanceamento + Visual

Hoje: `melee` físico, `impact`, raw dmg 13, cd 0,5, raio 48, arco 1,7, knock 90 (harness: 16 / 60 / 2,1). nv1 33,0 (1,01), nv5 198 (1,40), evo 490 (**1,83**). Inicial do tipo e fallback de todo Pokémon sem inicial.
Problema / oportunidade: o nv1 tem que ficar igual. O 360° do nv5 e o da evolução genérica viram pião (o papel do Giro Rápido). E é o Golpe Cuerpo com outro ritmo.

Identidade: o único golpe com **ciclo de três**: dois toques leves e um **Derribo**.

Fantasia: o primeiro golpe de todo treinador. Toque, toque, *pancada*.

Alternativas
  A (recomendada) — **série de três.** Cada lançamento conta 1, 2, 3. O terceiro é um **Derribo**: ×1,8 de dano, ×2 de empurrão, arco ×1,2 e um tranco de câmera. Os dois primeiros são o Placaje de hoje. Nada no jogo conta lançamentos em ciclo (Ladrón Espectral sobe por uso e acumula; aqui é um ritmo que se repete). A escada deixa de abrir 360°: reusa a escada **`garra`** do Aço (+40 % dano / +25 % alcance / −25 % recarga / +45 % dano e empurra mais).
      Visual: deixa o `impact` genérico. Toques: poeirinha `FX.tackleDust` (2 nuvens cinza `normal`). Derribo: estrela de impacto maior, 4 nuvens e linhas de choque brancas no arco (`FX.takeDown`). O sprite dá um passo de 6 px no desenho (só no desenho; o jogador não se move).
      Evolução (nv5): **Derribo a cada dois e onda de choque.** ×1,4 de dano, arco ×1,15, o ciclo vira **dois** (toque, Derribo), e o Derribo solta uma onda no chão 60 px à frente (raio 40, 60 % do dano) que pega a segunda fila.
      `evoMods`: `{ t: '×1,4 daño, arco más ancho; ahora cada segundo golpe es un Derribo, y el Derribo suelta una onda de choque hacia delante', m: { dmg: 1.4, arc: 1.15, combo: 2, shock: 1 } }`
      Melhoria associada: nenhuma nova. Condição fica `hp` (Vigor). A entrada `evo` passa a `['Placaje', 'hp']`.
      Números: raw igual (dmg 13, cd 0,5, raio 48, arco 1,7, knock 90), mais `combo: 3`, `ladder: 'garra'`. Harness: nv1 **33,0 (1,01)**, nv5 **112 (0,79)**, evo **168 (0,63)**. Fora do modelo: o Derribo (×1,8 num de cada três = ×1,27 na média; no evo, um de cada dois = ×1,4) e a onda. Real: nv5 ~1,0, evo ~0,95. Não é ▼ de verdade.
      `desc`: «Embistes en arco a lo que tienes delante. Cada tercer golpe es un Derribo: más daño y más empuje.»
      Custo: no `melee()` (`combat.js` ~515), `if (m.combo && X.tackle) { X.tackle(pl, m); return; }`. O contador vive na instância (`m.cmb`). O Derribo é o `meleeStrike` com dano, knock e arco do golpe multiplicados naquele lançamento (uma cópia rasa de `m`). A onda é um `blast` pequeno. Desenho em `vfx-normal.js`. Sem `kind` novo.
      Riscos: é o inicial; o nv1 dos dois primeiros golpes é idêntico ao de hoje. Fantasma: o ciclo roda na cópia também (só visual). «Ráfaga extra» não entra (sem tag `multihit`).
  B: **investida curta no Derribo.** O mesmo ciclo, mas o Derribo te leva 40 px para a frente. Mais «Take Down», mas mexer o jogador sozinho a cada ~1 s no inicial de muita gente incomoda.
  C: **só cortar o 360°** (escada `garra`, evolução `{ dmg: 1.5, radius: 1.15 }`). Barato, sem cara.

Pergunta ao dono: nenhuma além de aprovar a A.

---

## Ataque Rápido (`quick-attack`, «Quick Attack»): Normal, modo Funcionamento + Balanceamento + Visual

Hoje: `dash` físico, `streak`, dmg 20, cd 0,75, distância 110, largura 34, knock 40. nv1 27,2 (0,83), nv5 110 (0,77), evo 291 (1,09).
Problema / oportunidade: o dash mais genérico de 10. Golpe Aéreo tem crítico e segunda investida, Pájaro Osado remata, Nitrocarga acumula Nitro, Cabeza de Hierro lê marcha, Choque Anímico arremessa, Ida y Vuelta infesta. Este não tem nada.

Identidade: o único golpe que **responde na hora** a um golpe recebido. É prioridade.

Fantasia: o Ataque Rápido sempre sai primeiro.

Alternativas
  A (recomendada) — **prioridade.** Quando você leva um golpe e a recarga do Ataque Rápido já passou de 40 %, ele **dispara na hora** contra o inimigo mais próximo (sem dano extra). É uma esquiva que pune, e o jogador sente o golpe «reagindo». Fora isso, é o dash de hoje, um pouco mais forte. Não lê os acúmulos de Revanche.
      Visual: `streak` branco-azulado mais fino e um «!» de anime em cima do sprite quando a prioridade dispara (`FX.priority`). Evoluído: imagens residuais do próprio sprite ao longo do traço (`FX.afterimage`, 3 cópias que somem em 0,2 s).
      Evolução (nv5): **Velocidad Extrema.** ×1,4 de dano, distância ×1,3, recarga ×0,85, a prioridade passa a disparar **com qualquer recarga**, e cada traço te dá +25 % de velocidade de andar por 1,5 s (renova, não acumula).
      `evoMods`: `{ t: '×1,4 daño, más distancia y menos recarga; reacciona a cualquier golpe sin esperar la recarga y, tras cada carrera, corres un 25 % más 1,5 s', m: { dmg: 1.4, radius: 1.3, cd: 0.85, extreme: 1 } }`
      Melhoria associada: «Embiste» (`syn_dash`) combina (+20 % e −15 % de recarga em todo dash), mas a condição fica `spd` (Carrera). Entrada `evo`: `['Ataque Rápido', 'spd']`.
      Números: dmg **24** (era 20), resto igual, `priority: 0.4`. Escada `dash` sem mudança. Harness: nv1 **32,6 (1,00)**, nv5 **131 (0,93)**, evo **247 (0,92)**. Fora: os disparos extras da prioridade (num cerco, +1 traço a cada ~1–2 s) e a velocidade.
      `desc`: «Cruzas como un rayo hacia el enemigo. Si te golpean, sale al instante: siempre ataca primero.»
      Custo: gancho em `player.hurt` (o mesmo da Revanche) chama `X.priority(pl)`, que acha a instância com `m.priority`, confere `m.t` contra a recarga e chama o `dash` do motor. A velocidade é um campo `pl.extremeT` lido no getter de velocidade (`player.js`), não um buff de equipe. Desenho em `vfx-normal.js`.
      Riscos: o disparo reativo pode te levar para dentro da horda quando você queria fugir: o traço já dá 0,3 s de invulnerável, e a direção é o mais próximo (o mesmo de hoje). Se incomodar, a B. Fantasma: a cópia não leva golpe, então só repete os traços normais. «Embiste» vale para ele como para qualquer dash.
  B: **Prioridade sem disparo automático:** cada golpe recebido corta 50 % da recarga restante. Mais suave, menos sentido.
  C: **só número** (dmg 24, evolução genérica). Continua o dash sem cara.

Pergunta ao dono: o disparo automático ao levar golpe (A) ou só cortar a recarga (B)?

---

## Golpe Cuerpo (`body-slam`, «Body Slam»): Normal, modo Funcionamento + Balanceamento + Visual

Hoje: `melee` físico, `impact`, raw dmg 30, cd 0,95, raio 46, arco 2,2, knock 140 (harness: 36 / 58 / 2,75). nv1 43,0 (1,32), nv5 227 (**1,60 ▲**), evo 561 (**2,10**).
Problema / oportunidade: é o Placaje mais lento. O 360° do nv5 e da evolução estoura a faixa. Disco à venda (810).

Identidade: o golpe pesado do **brigão**: fica mais forte com a Revanche e, evoluído, a **gasta** num Gigaimpacto.

Fantasia: Snorlax se jogando em cima. Quanto mais ele apanhou, com mais vontade cai.

Alternativas
  A (recomendada) — **peso com raiva.** Arco frontal largo, empurrão forte. Dano × (1 + 0,08 × Revanche) (×1,40 em 5). Sem Revanche é o golpe pesado de hoje, um pouco mais leve. Escada **`garra`** (sem 360°).
      Visual: deixa o `impact`. O sprite «pula» 4 px no desenho e cai; poeira em meia-lua e rachaduras curtas no chão (`FX.bodySlam`). Com Revanche, a poeira fica avermelhada.
      Evolução (nv5): **Gigaimpacto.** ×1,4 de dano e raio ×1,1. Se você tem **5 ou mais** de Revanche ao lançar, ela é **gasta toda** e o golpe vira um Gigaimpacto: 360°, raio ×1,5, dano ×2 (por cima do ×1,40 daquele lançamento), aturde 0,3 s quem não é chefe. Sem Revanche cheia, é o golpe evoluído normal.
      `evoMods`: `{ t: '×1,4 daño y más alcance; con la Revancha llena la gasta en un Gigaimpacto: golpe en 360°, mucho más grande, que aturde', m: { dmg: 1.4, radius: 1.1, giga: 1 } }`
      Melhoria associada: nenhuma nova. **Condição passa de `atk` para `def` (Coraza):** o brigão precisa aguentar para encher a Revanche. Entrada `evo`: `['Golpe Cuerpo', 'def']`.
      Números: dmg **28** (era 30), resto igual, `grit: 0.08`, `ladder: 'garra'`. Harness (sem Revanche): nv1 **40,6 (1,24)**, nv5 **137 (0,97)**, evo **211 (0,79)**. Fora: Revanche (até ×1,40; nv5 real no brigão ~1,36), o Gigaimpacto (um golpe 360° ×2,8 a cada vez que a Revanche enche; no evo real ~1,1–1,3) e o knock.
      `desc`: «Te lanzas con todo el peso. Cuanta más Revancha llevas, más duele.»
      Custo: em `meleeStrike`, `const grit = m.grit && X.gritMul ? X.gritMul(pl, m) : 1` multiplicando o dano (o mesmo molde do `head` da Cabeza de Hierro). O Gigaimpacto é `X.gigaImpact(pl, m)` chamado no `melee()` quando `m.giga` e a Revanche ≥ 5: zera a Revanche, `meleeStrike` com arco 9 e raio ×1,5, stun pelo `applyStun` do inimigo. Desenho em `vfx-normal.js` (`FX.gigaImpact`: aura roxa e laranja do anime, anel no chão).
      Riscos: o brigão empurra os inimigos para longe (knock 140) e isso tira golpes recebidos. É de propósito: o golpe pesado te dá respiro, o Desquite pune. Fantasma: a cópia não tem a Revanche do dono; mostra o golpe normal. O disco vendido continua o mesmo golpe, com outra cara.
  B: **paralisa** (o efeito do jogo). Aplica 1 `para` por acerto. Rouba o estado do Elétrico para um golpe universal: todo Pokémon passaria a paralisar.
  C: **só número** (escada `garra`, evolução `{ dmg: 1.5, radius: 1.15 }`). Sai do ▲, continua o Placaje lento.

Pergunta ao dono: nenhuma além do fio (aprovar a Revanche).

---

## Vozarrón (`hyper-voice`, «Hyper Voice»): Normal, modo Funcionamento + Balanceamento + Visual

Hoje: `nova` especial, `note`, dmg 12, cd 1,15, 9 notas, speed 260, perfura 1, life 0,9. nv1 84,5 (**2,59 ▲**), nv5 344 (**2,43 ▲**), evo 745 (**2,79**). Disco à venda (840).
Problema / oportunidade: é o golpe mais forte do tipo e é universal. Há 6 `nova` no catálogo; Viento Feérico faz espiral, Disparo Lodo e Burbuja freiam. A Voz Cautivadora (Fada) já é «três ecos seguidos», então eco está tomado.

Identidade: o grito que **abre espaço**. Dói muito perto e pouco longe. É o contrário das Ascuas (que crescem com a distância).

Fantasia: Exploud gritando. Quem está colado leva tudo; quem está longe só ouve.

Alternativas
  A (recomendada) — **o grito cai com a distância.** Dano × (1 − 0,5 × distância / alcance): cheio colado em você, metade na ponta. Menos notas e menos dano cru. Escada nova **`voz`** (+2 notas / +40 % dano / −25 % recarga / +30 % dano e +30 % alcance), no lugar dos +4 e +4 com perfuração.
      Visual: as notas viram **arcos de onda sonora** (`SHAPES.soundArc`, três traços curvos) que ficam mais finos e mais transparentes ao se afastar — o jogador vê a queda. Notas `note` pequenas soltas no meio. Paleta `normal` com um realce lilás.
      Evolução (nv5): **Alboroto.** ×1,3 de dano, +4 notas, e a recarga cai com a multidão: × max(0,5; 1 − 0,06 × inimigos a 140 px). Cercado por 8, você grita duas vezes mais rápido.
      `evoMods`: `{ t: '×1,3 daño, +4 notas y, cuantos más enemigos tienes encima, más rápido vuelves a gritar (hasta el doble)', m: { dmg: 1.3, count: 4, uproar: 1 } }`
      Melhoria associada: nenhuma nova. Condição fica `cd` (Reflejos). Entrada `evo`: `['Vozarrón', 'cd']`.
      Números: dmg **8** (era 12), count **8** (era 9), resto igual, `falloff: 0.5`, `ladder: 'voz'`. Harness: nv1 **47,2 (1,44)**, nv5 **160 (1,13)**, evo **319 (1,19)**. O harness **não** vê a queda: com os inimigos espalhados pelo alcance, a média é ~×0,75. Real: ~1,08 / 0,85 / 0,9. Fora também: o Alboroto (num cerco, até ×2 de cadência no evo).
      `desc`: «Un grito que sale en todas direcciones. Duele mucho a los que tienes encima y menos a los de lejos.»
      Custo: o `nova` passa a origem e o `falloff` no payload (o mesmo caminho do `grow` das Ascuas). No acerto do projétil (onde Fogo e Veneno têm `X.fireHit`/`X.poisonHit`), `X.voiceHit(pl, p, e)` aplica o fator. O Alboroto é um multiplicador na recarga lido onde o motor desconta `m.t` (`X.uproarCd`). Escada `voz` em `LADDERS`. Forma em `vfx-normal.js`.
      Riscos: é o maior corte do pacote e mexe em golpe de disco. O motivo é forte: ▲ 2,59 universal. Fantasma: notas com `ghost` decaem igual (só visual).
  B: **corte puro.** dmg 12 → 7 e escada `voz`. Sai do ▲, sem cara nova.
  C: **o grito atordoa** quem leva 3 notas no mesmo lançamento. Aturdir é do Elétrico, do Hielo e do `stun`; e num golpe universal vira o melhor controle do jogo.

Pergunta ao dono: confirma o corte (12 → 8 de dano, 9 → 8 notas)? É golpe de disco.

---

## Sustituto (`substitute`, «Substitute»): Normal, modo Funcionamento + Visual

Hoje: `turret` físico, `star`, dmg 14, rate 0,4, dur 6, cd 4. nv1 35,0 (1,07), nv5 199 (1,40), evo 503 (**1,88**). Disco à venda (400).
Problema / oportunidade: é uma torreta de estrelas. O Substitute do jogo é um **boneco que leva os golpes por você**. Não existe golpe que mude o alvo dos inimigos no jogo.

Identidade: o único golpe que **tira os inimigos de cima de você**: eles vão bater no boneco.

Fantasia: o boneco de pano. Os inimigos caem no truque, juntam em volta e ele estoura.

Alternativas
  A (recomendada) — **isca que estoura.** Você larga um boneco atrás de você. Por 3,5 s, inimigos (não chefes) a até 150 px vão atrás **do boneco** em vez de você. Ele não atira e não morre por dano. No fim, estoura: raio 64, o dano do golpe. Como a horda está junta em volta, o estouro pega muitos. Não lê Revanche: é o contrário do brigão.
      Visual: `SHAPES.doll` — o boneco clássico do Substitute (pano bege, olhos de botão, costura), balança quando é «atacado». Sobre os inimigos atraídos, um «?» pequeno. Estouro: nuvem de algodão (`FX.dollPop`) e estrelas.
      Evolução (nv5): **Doble Equipo.** ×1,3 de dano e **dois bonecos por lançamento**, um de cada lado; quem estiver no estouro fica aturdido 0,4 s (chefes, nada).
      `evoMods`: `{ t: '×1,3 daño; cada vez deja dos muñecos, uno a cada lado, y al estallar aturden a los que tienen alrededor', m: { dmg: 1.3, pair: 1, boomStun: 0.4 } }`
      Melhoria associada: «Torreta extra» (`syn_turret`), que já existe: +1 boneco vivo ao mesmo tempo (a tag `turret` continua). **Condição passa de `def` para `syn_turret`.** Entrada `evo`: `['Sustituto', 'syn_turret']`.
      Números: dmg **70** (estouro), cd 4,0, dur **3,5**, raio **64**, `lure: 150`, `decoy: 1`, sem `rate`. Escada nova **`isca`** (+45 % dano / +25 % raio e alcance da isca / −25 % recarga / +30 % duração e +40 % dano). **O harness lê `turret` como disparos e dá ~0** — conta à mão (estouro × alvos no círculo ÷ ciclo): nv1 **~33 (1,01)**, nv5 **~112 (0,79)**, evo **~291 (1,09)**. Fora: a horda juntando (mais alvos que a densidade do modelo) e o valor defensivo, que é o golpe.
      `desc`: «Dejas un muñeco que atrae a los enemigos cercanos. Van a por él en lugar de a por ti y, al rato, estalla.»
      Custo: o maior do pacote. `turret()` ganha `if (m.decoy && X.substitute) { X.substitute(pl, m); return; }` (como o Homenaje Póstumo). O desvio do alvo é em `enemy.js` `EnemyMgr.update` (~1455): antes de `nearestPlayer`, `X.decoyFor(e)` devolve o boneco mais próximo dentro do `lure` (objeto com `x, y, r, dead`, e `hurt` que não faz nada). Atiradores miram nele; os tiros podem ainda passar perto de você. Chefes, juízes e a arena exclusiva da Fenda não mudam de alvo. Branch no harness (`if (s.decoy)`: hits 1, alvos `circle(R)`) para o número não sair ~0. Forma em `vfx-normal.js`.
      Riscos: **cooperativo**: os inimigos são simulados no anfitrião. O boneco do anfitrião atrai; o boneco de um cliente precisa ir ao anfitrião como campo (posição e fim) para atrair, ou fica só visual + estouro. Recomendo mandar (um evento com `x, y, life` pelo canal de campos que o jogo já usa) — dizer na implementação. Fantasma: o boneco aparece e estoura sem dano. O disco: quem comprou recebe a isca, não a torreta.
  B: **torreta com cara de boneco.** Mesma mecânica de hoje, só o desenho `doll` atirando, evolução «Doble Equipo» `+1 a la vez` e dano cortado (`dmg 11`). Barato e fiel no visual, sem a isca.
  C: **boneco com vida** que absorve os golpes que você levaria (escudo). Precisa dividir o dano em `player.hurt`; repete o Escudo de Hojas da Planta.

Pergunta ao dono: a isca (A, mais código, mexe no alvo dos inimigos) ou a torreta com cara de boneco (B)? E o disco muda junto?

---

## Hiperrayo (`hyper-beam`, «Hyper Beam»): Normal, modo Funcionamento + Visual

Hoje: `charge` especial, `comet` (o de dragão), carga 0,75, dmg 58, cd 2,2, alcance 300, largura 44. nv1 37,6 (1,15), nv5 137 (0,97), evo 325 (1,22). **Sem chave em `lang-pt.js`.** Disco à venda (1200).
Problema / oportunidade: os números estão bons. É o terceiro raio carregado (Rayo Solar, Sofoco) e mira no mais próximo, como todo mundo.

Identidade: o único golpe que **escolhe a direção com mais inimigos em fila**. E abre um corredor.

Fantasia: o raio laranja enorme que varre uma fila inteira e deixa um corredor vazio.

Alternativas
  A (recomendada) — **mira na fila mais cheia e empurra para os lados.** No fim da carga, testa 16 direções e dispara na que tem mais inimigos dentro da faixa (empate: a do mais próximo). Quem é acertado é empurrado **para fora da linha** (perpendicular ao raio), abrindo um corredor. Mesmos números.
      Visual: deixa o `comet`. Feixe laranja com núcleo branco (o Hyper Beam do anime), carga com partículas sugadas e a seta da direção escolhida piscando no último 0,2 s. Poeira nas bordas onde os inimigos são jogados (`BEAM_DRAW.hyperBeam`).
      Evolução (nv5): **Rayo Prisma.** ×1,45 de dano, largura ×1,2, carga ×0,8, e no fim da linha o raio **se abre em três** feixes curtos (120 px, ±25°, vermelho/verde/azul), 50 % do dano cada. Alcança quem estava atrás e dos lados do fim da fila.
      `evoMods`: `{ t: '×1,45 daño, rayo más grueso y carga más rápida; al final de la línea se abre en tres rayos de colores', m: { dmg: 1.45, width: 1.2, charge: 0.8, prism: 3 } }`
      Melhoria associada: nenhuma nova. **Condição passa de `atk` para `area` (Extensión).** Entrada `evo`: `['Hiperrayo', 'area']`.
      Números: raw igual, mais `bestLine: 1`, `part: 1`. Escada `charge` sem mudança. Harness: nv1 **37,6 (1,15)**, nv5 **137 (0,97)**, evo **229 (0,86)**. Fora: a mira (na prática, mais alvos que a densidade do modelo) e os três feixes (~+30–40 % no evo; real ~1,15).
      `desc`: «Se carga un momento y suelta un rayo enorme hacia donde hay más enemigos en fila, apartándolos a los lados.»
      Custo: no disparo do campo `charge` (`combat.js` ~1449), `if (m.bestLine && X.bestLine) pl.aim = X.bestLine(pl, m)` antes do `beam`. O empurrão perpendicular é o `dx, dy` do `hit` (vetor normal ao raio, sinal pelo lado do inimigo). O prisma são três `beam` curtos com `o` (origem no fim da linha), sem novo `kind`. `BEAM_DRAW.hyperBeam` em `vfx-normal.js`.
      Riscos: mudar `pl.aim` só durante o disparo (restaurar depois), senão outros golpes mudam de mira. Ajudante capturado com Hiperrayo também usa a regra (o bug antigo do raio que se repetia já foi corrigido; não reintroduzir retentativa). Fantasma: recebe o ângulo no `ghostCast` (`aim`), não recalcula.
  B: **Recarga do jogo:** depois do raio, o Pokémon fica 0,6 s mais lento. Fiel, mas castigo num golpe automático irrita.
  C: **só o visual** (feixe laranja, sem a mira). Bom raio, sem papel.

Pergunta ao dono: nenhuma além de aprovar a A.

---

## Giro Rápido (`rapid-spin`, «Rapid Spin»): Normal, modo Funcionamento + Balanceamento + Visual

Hoje: `spin` físico, `impact`, dmg 9, cd 1,0, 3 voltas, raio 62. nv1 49,5 (1,51), nv5 231 (**1,63 ▲**), evo 623 (**2,33**). **Sem chave em `lang-pt.js`.**
Problema / oportunidade: 5 spins no catálogo (Patada Giro, Enfado, Giro Bola, Tajo Umbrío). O Giro Bola lê **peso**. No jogo, o Rapid Spin solta de armadilhas e (Gen 8+) sobe a velocidade.

Identidade: o pião que **te solta e te acelera**. O avesso do Giro Bola: quanto mais você corre, mais ele gira.

Fantasia: Blastoise no casco girando para sair de uma armadilha.

Alternativas
  A (recomendada) — **gira e solta.** As 3 voltas de hoje, com dano menor. Cada lançamento **zera o «pegado» de armadilha** (`pl.slowT`) e te dá +15 % de velocidade de andar por 1,5 s (renova, não acumula).
      Visual: casco/disco girando em volta do sprite (`FX.shellSpin`, paleta `normal`), riscos de vento e poeira no chão para trás do movimento.
      Evolução (nv5): **Pião.** ×1,3 de dano, raio ×1,1, e por 1,5 s depois do lançamento cada 50 px que você anda soma +1 volta (até +4). Correndo, o giro não para. Contraste de propósito: Giro Bola premia peso; este, velocidade (Viento Afín, Cambio de Marcha, Carrera).
      `evoMods`: `{ t: '×1,3 daño, más radio y, mientras corres, el giro sigue: +1 vuelta por cada tramo que avanzas (hasta 4)', m: { dmg: 1.3, radius: 1.1, roll: 50 } }`
      Melhoria associada: nenhuma nova. Condição fica `spd` (Carrera). Entrada `evo`: `['Giro Rápido', 'spd']`.
      Números: dmg **7** (era 9), resto igual, `spinSpd: 0.15`. Escada `spin` sem mudança. Harness: nv1 **38,4 (1,18)**, nv5 **180 (1,27)**, evo **257 (0,96)**. Fora: as voltas do Pião (andando sem parar, +2–4 voltas: evo real ~1,3–1,5) e a velocidade.
      `desc`: «Giras sobre ti mismo golpeando alrededor. Te suelta de las trampas y te deja correr más un momento.»
      Custo: no fim do `spin()` (`combat.js` ~1255), `if (m.spinSpd && X.rapidSpin) X.rapidSpin(pl, m)`: `pl.slowT = 0` e `pl.spinT`. `pl.spinT` lido no getter de velocidade (`player.js`, ao lado do `extremeT`). O Pião soma `f.n` no tique do campo `spin` (~1476) pela distância andada (`X.spinRoll(pl, f)`). Desenho em `vfx-normal.js`.
      Riscos: Pião com velocidade alta pode encadear muitas voltas: o teto +4 por lançamento segura. Fantasma: gira sem dano e sem velocidade.
  B: **o giro desvia tiros** inimigos. É o Remolino (Voador).
  C: **só número** (dmg 7, evolução `{ dmg: 1.5, radius: 1.15 }`).

Pergunta ao dono: nenhuma além de aprovar a A.

---

## Buffs: Avivar, Rizo Defensa, Deseo, Danza Espada, Tambor

**Números: não mexer.** Os três primeiros são universais e qualquer mudança afeta todos os tipos.

- **Tambor (`belly-drum`)**: ganha só a ligação com o fio — pagar a vida dá **+1 Revanche**. É o único buff que entra num build de propósito (brigão). `desc` nova: «Aura de equipo: gran ATAQUE físico. Tú pagas un 0,2 % de tu vida actual por nivel (p. ej. nivel 10 → 2 %) y ganas Revancha.» Custo: uma linha em `buffs.js` (~243), `if (X.gritAdd) X.gritAdd(owner, 1)`.
- **Visual (opcional, mesma fase 2):** Tambor deixa a seta e vira batidas na barriga com anel vermelho a cada lançamento (`FX.drum`); Danza Espada vira duas espadas girando em volta do sprite (`FX.swordsDance`). Avivar, Rizo Defensa e Deseo ficam como estão (universais; o desenho é reconhecível).
- **Rizo Defensa** não alimenta a Revanche (não paga vida) e não muda nada.

---

## Ataque novo 1: Superdiente (`super-fang`, «Super Fang»): Normal, modo Novo

Hoje: não existe. Ninguém no jogo bate por **porcentagem da vida** do inimigo.

Identidade: a mordida que **tira um pedaço da vida atual** do mais grosso. Anti-tanque; fraca contra a horda de vida baixa.

Fantasia: o incisivo do Raticate, que tira metade de qualquer coisa.

Alternativas
  A (recomendada) — **morde o mais vivo e leva um pedaço.** Corpo a corpo curto, **um alvo**: o inimigo com mais vida atual a até 50 px na frente (empate: o mais perto). Dano = dano do golpe + **20 % da vida atual** dele, com teto de 3× o dano do golpe (chefes: 1,5×). Contra quem tem pouca vida, é só a mordida. Nunca mata sozinho pela parte de porcentagem (a parte fixa pode).
      Visual: dois incisivos grandes fechando (`SHAPES.fang`, branco com sombra `normal`) e um «−%» amarelo pequeno no número de dano quando a parte de porcentagem entra.
      Evolução (nv5): **Hipercolmillo.** ×1,3 de dano e uma **segunda mordida** 0,2 s depois no mesmo alvo, de novo com os 20 % (da vida que sobrou). Os dois pedaços juntos: ~36 % da vida atual.
      `evoMods`: `{ t: '×1,3 daño y muerde dos veces seguidas; el segundo mordisco también se lleva un pedazo de la vida que le queda', m: { dmg: 1.3, bite2: 1 } }`
      Melhoria associada: nenhuma nova. Condição `atk` (Potencia). Entrada `evo`: `['Superdiente', 'atk']`.
      Números: físico, `kind: 'melee'` (o arco estreito e curto faz o harness ver 1 alvo), dmg **18**, cd **1,0**, raio **40**, arco **0,9**, knock 20, `fang: 0.20`, `fangCap: 3`, `normalOnly: 1`. Escada nova **`fang`** (+40 % dano / +25 % alcance / −25 % recarga / +30 % dano e o pedaço sobe para 25 %). Harness (só a parte fixa): nv1 **22,0 (0,67)**, nv5 **53,4 (0,38 ▼)**, evo **69,4 (0,26 ▼)**. **O ▼ é falso alarme:** contra um inimigo grosso a mordida bate até 4× a parte fixa (nv5 real ~1,5 no alvo único; chefe ~0,9); contra a horda fraca, ~×1,3 (~0,5). O papel é esse.
      `desc`: «Un mordisco al enemigo con más vida que tengas delante. Le quita un buen pedazo de la vida que le queda.»
      Custo: `melee()` ganha `if (m.fang && X.superFang) { X.superFang(pl, m); return; }` (como `vine-whip`). Escolhe o alvo, chama `hit` com `dmg + min(fang × e.hp, cap × dmg)`. A segunda mordida é um `pending` de 0,2 s. Escada `fang`. Forma em `vfx-normal.js`. Sem `kind` novo.
      Riscos: o agente de balance **não** sobe o dano fixo para a mediana; o teto contra chefe é o que importa. O teto relativo ao dano do golpe faz o tier e o AT escalarem a porcentagem também — por isso o teto, e não «20 % puro». Cooperativo: o anfitrião sabe a vida; o cliente bate em cópia com `hp` sincronizado — conferir na implementação que `e.hp` da cópia é atual; se não for, o cliente usa só a parte fixa. Fantasma: mordida sem dano.
  B: **Hipercolmillo puro**: mordida com 20 % de chance de fazer o inimigo perder o próximo ataque. É o «retroceder» do Tajo Aéreo (Voador).
  C: **Superdiente em área** (todos na frente perdem 10 %). Vira limpa-tela contra elite e chefe; perigoso.

---

## Ataque novo 2: Rapidez (`swift`, «Swift»): Normal, modo Novo

Hoje: não existe. Os teleguiados do jogo vão no mais próximo (Canto Helado, Sombra Vil, Esfera Aural…); o Picotazo Veneno escolhe quem não está envenenado.

Identidade: as estrelas que vão nos inimigos **mais longe** do alcance. Caça o atirador escondido atrás da horda.

Fantasia: as estrelas que nunca erram, curvando por cima da multidão.

Alternativas
  A (recomendada) — **estrelas para o fundo.** Cada estrela pega um inimigo **diferente**, do mais longe para o mais perto, dentro de 320 px. Teleguiadas fortes (nunca erram). Contra quem está colado em você, não ajudam: é de propósito (o Vozarrón faz o perto).
      Visual: a forma `star` (sai do Sustituto) amarela de 5 pontas, girando, com rastro curto de arco-íris; um risco fino até o alvo no primeiro quadro.
      Evolução (nv5): **estrela cadente.** ×1,35 de dano, +2 estrelas, e a estrela que **mata** o alvo segue para o próximo inimigo mais longe que nenhuma estrela pegou (uma vez).
      `evoMods`: `{ t: '×1,35 daño, +2 estrellas y, si una estrella derrota a su enemigo, sigue hacia el siguiente más lejano', m: { dmg: 1.35, count: 2, carry: 1 } }`
      Melhoria associada: «Andanada» (`shots`), que já existe (+1 estrela, tag `projectile`). Condição `shots`. Entrada `evo`: `['Rapidez', 'shots']`.
      Números: especial, `kind: 'homing'`, dmg **13**, cd **0,95**, count **3**, speed 380, life 1,6, size 6, `seekFar: 1`, `normalOnly: 1`. Escada `homing` sem mudança. Harness: nv1 **41,1 (1,26)**, nv5 **185 (1,30)**, evo **350 (1,31)**. O harness soma todas as estrelas num alvo; aqui cada uma vai num diferente, o total é o mesmo.
      `desc`: «Estrellas que nunca fallan y van a por los enemigos más lejanos, cada una a uno distinto.»
      Custo: em `fireProjectiles`, ao lado de `seekClean`/`venom`, `const far = m.seekFar && X.swiftTargets ? X.swiftTargets(pl, m, n) : null` e `o.target = far[i]`. O «segue ao matar» é um `onKill` do projétil (`X.swiftCarry`). Sem `kind` novo.
      Riscos: um pouco acima do meio da faixa; se o dono achar forte, dmg 12. Sem inimigo longe, as estrelas pegam o que houver (do mais longe ao mais perto). Fantasma: as estrelas voam sem dano.
  B: **órbita de estrelas** que sai disparada quando alguém entra no raio. Repete o Tornado evoluído (Voador).
  C: **Meteorobola** (Weather Ball): a bola muda de tipo com o clima. O clima é raro (~1 minuto a cada 6), então quase sempre seria um projétil Normal sem cara.

---

## Ataque novo 3: Triataque (`tri-attack`, «Tri Attack»): Normal, modo Novo

Hoje: não existe (o nome estava morto na evolução do Giro Rápido). Nenhum golpe aplica estados de mais de um tipo.

Identidade: o **único** golpe que aplica estado de **outros** tipos: queimadura, paralisia e frio, em rodízio. É o Normal fazendo cobertura.

Fantasia: o triângulo do Porygon, uma ponta de fogo, uma de raio, uma de gelo.

Alternativas
  A (recomendada) — **triângulo em rodízio.** Projétil reto. Cada lançamento usa o próximo estado do ciclo (fogo → elétrico → gelo) e aplica **1 acúmulo** dele: `applyBurn`, `applyPara` ou `applyCold`, que já existem, com as resistências de tipo de cada um. Com 2 triângulos (nv2+), cada um leva um estado diferente. Não ganha Virulência (não tem `burn` no raw) nem Incêndio; **alimenta** a Combustão do Fogo, o Infortunio do Fantasma e o congelar do Hielo no cap.
      Visual: `SHAPES.tri` (triângulo girando, vértices vermelho/amarelo/ciano), a cor do miolo é a do estado daquele disparo; no acerto, uma faísca daquela cor.
      Evolução (nv5): **o triângulo se parte.** ×1,4 de dano, tamanho ×1,2, e no impacto vira **três** triângulos pequenos em leque de 120°, cada um com um estado e 50 % do dano.
      `evoMods`: `{ t: '×1,4 daño y, al impactar, el triángulo se parte en tres pequeños: uno quema, otro paraliza y otro congela', m: { dmg: 1.4, size: 1.2, triSplit: 3 } }`
      Melhoria associada: nenhuma nova. Condição `xp` (Aprendizaje) — o Porygon é dado; se o dono preferir uma condição de combate, `cd` (Reflejos). Entrada `evo`: `['Triataque', 'xp']`.
      Números: especial, `kind: 'projectile'`, dmg **22**, cd **0,85**, count 1, speed 300, life 1,4, size 8, `tri: 1`, `normalOnly: 1`. Escada nova **`tri`** (+1 triângulo / +45 % dano / −25 % recarga / +40 % dano; sem a perfuração da escada `projectile`). Harness: nv1 **25,9 (0,79)**, nv5 **140 (0,99)**, evo **196 (0,73)**. Fora: os três estados (queimadura é dano por tique; paralisia e frio no cap travam o inimigo) e os três pedaços (~+40 % no evo; real ~1,0).
      `desc`: «Un triángulo que quema, paraliza o congela, por turnos. Con dos o más, cada uno lleva un estado distinto.»
      Custo: no acerto do projétil, `if (p.src && p.src.tri && X.triHit) X.triHit(pl, p, e)`. O índice do ciclo vive na instância (`m.triI`). O pedaço é um `spawn` de 3 projéteis no `onHit`/`onExpire`. Os estados vão pela rede com os códigos que já existem (`'b'`, `'q'`, `'c'`). Escada `tri`. Forma em `vfx-normal.js`. Sem `kind` novo.
      Riscos: tags de mecânica: o chip mostraria «Quemadura», «Parálisis» e «Helado»? `tagsOf` só põe a tag do **tipo** do golpe. Proposta: tag nenhuma de estado (fica só «Proyectil» e «Área»), e a `desc` explica. Senão a carta Virulencia apareceria para um golpe que ela não ajuda. Fantasma: triângulo sem estado.
  B: **Meteorobola** (ver Rapidez C). Mesmo «empresta tipo», mas só com clima.
  C: **estado sorteado** (20 % de cada) em vez do rodízio. Fiel ao jogo, menos legível: o jogador não monta nada em cima.

---

## Ataque novo 4: Explosión (`explosion`, «Explosion»): Normal, modo Novo

Hoje: não existe. Nenhum golpe em volta de você **cobra vida**. Pájaro Osado tem recuo, mas é uma investida.

Identidade: a maior área em volta de você, lenta e paga com vida. **Gera Revanche.**

Fantasia: Electrode/Golem estourando. Aqui ninguém desmaia: você paga um pedaço e a tela limpa.

Alternativas
  A (recomendada) — **estouro pago.** 0,35 s de aviso (o sprite incha e pisca branco), depois um anel de raio 120 que acerta todo mundo uma vez. Custa **6 % da vida atual** (mínimo 1, nunca mata) e dá **+2 Revanche**. `kind: 'pulse'` (o anel que já existe).
      Visual: o inchaço (`FX.selfDestructWindup`), clarão branco-laranja que cobre o raio, anel de fumaça e tranco de câmera forte (`FX.explosion`).
      Evolução (nv5): **reação em cadeia.** ×1,5 de dano, raio ×1,15, e todo inimigo que **morre** no estouro estoura também (raio 40, 30 % do dano). Uma geração só: as mini-explosões não encadeiam.
      `evoMods`: `{ t: '×1,5 daño, más radio y los enemigos que caen en la explosión estallan también y dañan a los de al lado', m: { dmg: 1.5, radius: 1.15, chain: 1 } }`
      Melhoria associada: nenhuma nova. Condição `hp` (Vigor) — você paga com vida. Entrada `evo`: `['Explosión', 'hp']`.
      Números: físico, `kind: 'pulse'`, dmg **48**, cd **4,5**, raio **120**, `hpCost: 0.06`, `gritGain: 2`, `windup: 0.35`, `normalOnly: 1`. Escada nova **`boom`** (+45 % dano / −20 % recarga / +40 % dano / +20 % raio e −20 % recarga; a escada `pulse` gasta dois degraus em raio que o teto de 12 alvos do modelo já come). Harness: nv1 **37,0 (1,13)**, nv5 **117 (0,83)**, evo **176 (0,66)**. Fora: a cadeia (numa horda fraca, muitos mortos: evo real ~0,9–1,1) e a Revanche que gera.
      `desc`: «Estallas con todas tus fuerzas y dañas a todo lo que tienes alrededor. Te cuesta un poco de vida y te da Revancha.»
      Custo: `pulse()` (`combat.js` ~471) ganha `if (m.windup && X.explosion) { X.explosion(pl, m); return; }`: `pending` de 0,35 s, custo de vida direto em `pl.hp` (não pelo `hurt`, para não contar golpe nem dar invuln), `X.gritAdd(pl, 2)`, e o campo `pulse` de sempre. A cadeia é um teste `e.dead` depois de cada `hit` do campo, com `blast` pequeno marcado para não encadear. Escada `boom`. Desenho em `vfx-normal.js`.
      Riscos: com Tambor + Explosión você paga vida duas vezes; o «nunca mata» segura e o brigão tem Coraza/Deseo para isso. Fantasma: a cópia incha e estoura sem dano e sem custo. O nome «Explosión» aparece em outras frases do jogo? Conferir no fechamento (não há chave solta hoje).
  B: **Autodestrucción** (`self-destruct`): o mesmo, sem custo de vida, mas te deixa 0,6 s sem atacar. Mais seguro, menos identidade, e não gera Revanche.
  C: **Explosión de verdade**: custo de 25 % da vida, dano enorme. Em run automática vira suicídio acidental.

---

## Ataque novo 5: Sorpresa (`fake-out`, «Fake Out»): Normal, modo Novo

Hoje: não existe. O Pájaro Osado remata quem tem **pouca** vida; ninguém pune quem tem vida **cheia**.

Identidade: o tapa que **abre a luta**: forte e aturde só em quem você ainda não feriu (vida cheia). Contra quem já está ferido, é fraco.

Fantasia: Meowth batendo palmas na cara do adversário no primeiro turno.

Alternativas
  A (recomendada) — **palmas em quem acabou de chegar.** Cone curto à frente (`kind: 'gust'`). Inimigos com **vida cheia** levam o dano × 2,5 e ficam aturdidos 0,4 s (chefes: sem aturdir e ×1,5). Os outros levam o dano normal. «Vida cheia» é o teste mais barato e funciona no cooperativo (o anfitrião sabe a vida). Cada onda que chega vira um alvo; a horda que você já bateu, não.
      Visual: duas palmas (`SHAPES.clap`) batendo na frente do sprite, linhas de impacto radiais brancas e um «!» sobre cada aturdido (`FX.fakeOut`).
      Evolução (nv5): **Emboscada.** ×1,35 de dano e, sozinho, sem gastar a recarga, o golpe **dispara** quando 3 ou mais inimigos de vida cheia chegam a 90 px de você (no máximo uma vez por segundo).
      `evoMods`: `{ t: '×1,35 daño y, cuando llegan tres o más enemigos sin heridas a tu lado, das la palmada sin esperar a la recarga', m: { dmg: 1.35, ambush: 1 } }`
      Melhoria associada: nenhuma nova. Condição `cd` (Reflejos). Entrada `evo`: `['Sorpresa', 'cd']`.
      Números: físico, dmg **18**, cd **1,0**, raio **80**, arco **1,8**, `fresh: 2.5`, `stun: 0.4`, `normalOnly: 1`. Escada nova **`sorpresa`** (+40 % dano / +25 % alcance e arco / −25 % recarga / +40 % dano e aturde 50 % mais). Harness (sem o ×2,5): nv1 **22,8 (0,70)**, nv5 **83,2 (0,59 ▼)**, evo **112 (0,42 ▼)**. **Falso ▼:** numa horda que chega, ~40–60 % dos acertos pegam vida cheia; média ×1,6–1,9. Real ~1,2 / 1,0 / 0,8, mais a Emboscada (disparos sem recarga) e o aturdir.
      `desc`: «Una palmada delante de ti. A los enemigos que aún no has herido les duele mucho más y los deja aturdidos un momento.»
      Custo: no `gust()` (`combat.js` ~368), o multiplicador por inimigo vem de `X.fakeOutMul(e)` quando `m.fresh` (`e.hp >= e.maxHp`), e o aturdir pelo `applyStun` que já existe. A Emboscada é um tique em `combat-normal.js` (conta inimigos de vida cheia perto, uma vez por segundo, chama o `gust`). Escada `sorpresa`. Desenho em `vfx-normal.js`. Sem `kind` novo.
      Riscos: inimigo que regenera até cheio volta a ser alvo — tudo bem. O Vozarrón e as auras ferem todo mundo cedo e tiram os alvos (anti-sinergia escrita no build). Fantasma: palmas sem dano e sem aturdir; a Emboscada não roda na cópia.
  B: **Sorpresa a cada onda**: só funciona no primeiro golpe depois de uma pausa de 3 s sem atacar. No jogo automático, nunca há pausa.
  C: **Chirrido** (Screech): grito que deixa os inimigos levando mais dano. É o «Vulnerable» da Lucha.

---

## Ataque novo 6: Desquite (`retaliate`, «Retaliate»): Normal, modo Novo

Hoje: não existe. Nenhum golpe mira **em quem te bateu**.

Identidade: o soco que persegue **o último inimigo que te acertou** e cresce com a Revanche. É o leitor puro do fio.

Fantasia: o Desquite do jogo, que fica mais forte depois de você apanhar.

Alternativas
  A (recomendada) — **soco no agressor.** Um punho teleguiado que vai no último inimigo que te acertou (contato ou tiro, nos últimos 3 s); se ninguém te bateu, vai no mais próximo. Dano × (1 + 0,12 × Revanche) (×1,60 em 5). Não gasta Revanche.
      Visual: punho `impact` branco com a veia de raiva vermelha em cima, rastro curto; no acerto, a veia de raiva (`SHAPES.anger`) pisca no inimigo.
      Evolução (nv5): **contra-ataque.** ×1,3 de dano e, por 1,5 s depois de cada lançamento, **cada golpe que você levar** solta um punho extra (sem recarga) no agressor, até 3.
      `evoMods`: `{ t: '×1,3 daño y, durante 1,5 s tras lanzarlo, cada golpe que recibes devuelve un puñetazo al que te lo dio (hasta 3)', m: { dmg: 1.3, counter: 3 } }`
      Melhoria associada: **«Aguante»** (`syn_grit`, nova). Condição `syn_grit`. Entrada `evo`: `['Desquite', 'syn_grit']`.
      Números: físico, `kind: 'homing'`, dmg **24**, cd **1,0**, count 1, speed 420, life 1,2, size 7, `grit: 0.12`, `seekAttacker: 1`, `normalOnly: 1`. Escada nova **`desquite`** (+40 % dano / −20 % recarga / +40 % dano / +1 punho e +20 % dano). Harness (sem Revanche): nv1 **24,0 (0,73)**, nv5 **141 (0,99)**, evo **183 (0,68)**. Com Revanche 5: nv5 ~1,58; com «Aguante» (7) ~1,82 no brigão montado. Fora: os contragolpes do evo (num cerco, +1–3 punhos por lançamento: evo real ~1,0–1,3).
      `desc`: «Un puñetazo que va a por el último enemigo que te ha golpeado. Cuanta más Revancha llevas, más fuerte.»
      Custo: `pl.lastFoe = e` (e `pl.lastFoeT`) nos dois lugares em que o inimigo te fere em `combat.js` (contato ~2369, tiro ~2193, se o tiro souber o dono). Em `fireProjectiles`, `if (m.seekAttacker && X.retaliateTarget) o.target = X.retaliateTarget(pl)`. O contra-ataque usa o gancho de `player.hurt` (o mesmo da Revanche) e chama o disparo de um punho. Escada `desquite`. Sem `kind` novo.
      Riscos: em 7 acúmulos passa de 1,6× no brigão montado; é o prêmio de ter pego uma melhoria nova e apanhado. Se o dono achar alto, `grit: 0.10` (×1,50 / ×1,70). Cooperativo: a Revanche e o `lastFoe` são locais; no cliente o alvo é a cópia remota, o soco vai nela e o dano vai ao anfitrião como sempre. Fantasma: punho sem dano.
  B: **Desquite fiel**: ×2 de dano por 4 s depois que um **aliado** (ajudante capturado ou companheiro) cai. Raro demais numa run solo.
  C: **Furia** (Rage): golpe que acumula +10 % por golpe recebido sem limite de tempo. Revanche sem teto e sem ritmo.

---

## Pacote visual (para o `ataque-vfx`)

`js/entities/vfx-normal.js` (novo, carregado depois de `vfx-steel.js`; sempre `vis.pal` para respeitar skins):
- Formas: `anger` (veia de raiva, Revanche e Desquite), `doll` (Sustituto), `soundArc` (Vozarrón), `fang` (Superdiente), `tri` (Triataque), `clap` (Sorpresa). `star` passa do Sustituto para a Rapidez.
- `FX`: `tackleDust`, `takeDown`, `priority` («!»), `afterimage`, `bodySlam`, `gigaImpact`, `dollPop`, `shellSpin`, `selfDestructWindup`, `explosion`, `fakeOut`, e opcional `drum`, `swordsDance`.
- `BEAM_DRAW.hyperBeam` (laranja com núcleo branco) e o prisma em três cores.
- Linhas `MOVE` em `vfx.js` para os 6 novos. Preview `tools/normal-ataques-preview.html` copiado do de Aço, com cena por golpe e evolução.

---

## Tabela-resumo do tipo

Score do harness e, entre parênteses, a razão sobre a mediana global (nv1 32,7 · nv5 141,8 · evo 267,3). Faixa 0,6–1,6×. «Proposta» é a alternativa A simulada numa cópia do catálogo com as mesmas fórmulas do `ataques_balance.js`. Não foi gravada no repo.

| id | modo | recomendada | hoje nv1 / nv5 / evo | proposta nv1 / nv5 / evo | build | não entra no modelo |
|---|---|---|---|---|---|---|
| `tackle` | Func. + Bal. + Visual | A: série de três, evo Derribo a cada dois + onda | 33,0 (1,01) / 198 (1,40) / 490 (**1,83**) | 33,0 (1,01) / 112 (0,79) / 168 (0,63)* | Combo | Derribo (×1,27 médio; evo ×1,4), onda, knock |
| `quick-attack` | Func. + Bal. + Visual | A: prioridade, evo Velocidad Extrema | 27,2 (0,83) / 110 (0,77) / 291 (1,09) | 32,6 (1,00) / 131 (0,93) / 247 (0,92) | Combo | disparos reativos, velocidade |
| `body-slam` | Func. + Bal. + Visual | A: lê Revanche, evo Gigaimpacto (gasta) | 43,0 (1,32) / 227 (**1,60 ▲**) / 561 (**2,10**) | 40,6 (1,24) / 137 (0,97) / 211 (0,79)* | Brigão | Revanche ×1,40, Gigaimpacto, knock |
| `hyper-voice` | Func. + Bal. + Visual | A: cai com a distância, evo Alboroto | 84,5 (**2,59 ▲**) / 344 (**2,43 ▲**) / 745 (**2,79**) | 47,2 (1,44) / 160 (1,13) / 319 (1,19)* | Coringa | queda (real ~×0,75), cadência do Alboroto |
| `substitute` | Func. + Visual | A: isca que estoura, evo Doble Equipo | 35,0 (1,07) / 199 (1,40) / 503 (**1,88**) | ~33 (1,01) / ~112 (0,79) / ~291 (1,09)** | Isca | horda junta, defesa, aturdir |
| `hyper-beam` | Func. + Visual | A: fila mais cheia + corredor, evo prisma | 37,6 (1,15) / 137 (0,97) / 325 (1,22) | 37,6 (1,15) / 137 (0,97) / 229 (0,86)* | Isca / coringa | mira, três feixes |
| `rapid-spin` | Func. + Bal. + Visual | A: solta e acelera, evo Pião | 49,5 (1,51) / 231 (**1,63 ▲**) / 623 (**2,33**) | 38,4 (1,18) / 180 (1,27) / 257 (0,96)* | Combo | voltas do Pião, velocidade |
| buffs (5) | — | sem número; Tambor dá +1 Revanche | buff | buff | Brigão (Tambor) | — |
| `super-fang` (novo) | Novo | A: % da vida do mais vivo, evo duas mordidas | — | 22,0 (0,67) / 53,4 (0,38 ▼) / 69,4 (0,26 ▼)* | Abre-luta | o pedaço de vida (até 4× no grosso) |
| `swift` (novo) | Novo | A: estrelas no mais longe, evo segue ao matar | — | 41,1 (1,26) / 185 (1,30) / 350 (1,31) | Coringa | estrela que segue |
| `tri-attack` (novo) | Novo | A: rodízio queimar/paralisar/gelar, evo parte em três | — | 25,9 (0,79) / 140 (0,99) / 196 (0,73)* | Coringa | três estados, pedaços |
| `explosion` (novo) | Novo | A: estouro pago + Revanche, evo cadeia | — | 37,0 (1,13) / 117 (0,83) / 176 (0,66)* | Isca / brigão | cadeia, custo, Revanche |
| `fake-out` (novo) | Novo | A: palmas na vida cheia, evo Emboscada | — | 22,8 (0,70) / 83,2 (0,59 ▼) / 112 (0,42 ▼)* | Abre-luta | ×2,5 na vida cheia, aturdir, Emboscada |
| `retaliate` (novo) | Novo | A: soco no agressor + Revanche, evo contra-ataque | — | 24,0 (0,73) / 141 (0,99) / 183 (0,68)* | Brigão | Revanche ×1,60, contragolpes |

\* O harness, quando estes campos existirem, continua cego ao que está na última coluna. Os ▼ do Superdiente e da Sorpresa são **falso alarme** (o dano deles depende da vida do alvo, que o modelo não tem); o agente de balance não sobe o dano fixo.
\*\* Conta à mão: o harness lê `turret` como disparos e dá ~0 para a isca. A implementação inclui o ramo `decoy` no harness.

Depois da reforma o tipo passa de 7 para 13 golpes de dano, mais os 5 buffs. Papéis: combo de três (Placaje), prioridade (Ataque Rápido), peso com raiva (Golpe Cuerpo), grito de perto (Vozarrón), isca (Sustituto), fila mais cheia (Hiperrayo), pião que acelera (Giro Rápido), pedaço da vida (Superdiente), estrelas no fundo (Rapidez), estados emprestados (Triataque), estouro pago (Explosión), abre-luta (Sorpresa), soco no agressor (Desquite). **Nenhum `kind` novo.** Escadas novas: `voz`, `isca`, `fang`, `tri`, `boom`, `sorpresa`, `desquite` (Placaje e Golpe Cuerpo reusam `garra`). Campos novos: `combo`, `shock`, `priority`, `extreme`, `grit`, `giga`, `falloff`, `uproar`, `decoy`, `lure`, `pair`, `boomStun`, `bestLine`, `part`, `prism`, `spinSpd`, `roll`, `fang`, `fangCap`, `bite2`, `seekFar`, `carry`, `tri`, `triSplit`, `hpCost`, `gritGain`, `windup`, `chain`, `fresh`, `ambush`, `seekAttacker`, `counter`, `normalOnly`.

Condições de evolução propostas: `tackle` hp · `quick-attack` spd · `body-slam` **def** · `hyper-voice` cd · `substitute` **syn_turret** · `hyper-beam` **area** · `rapid-spin` spd · `super-fang` atk · `swift` shots · `tri-attack` xp · `explosion` hp · `fake-out` cd · `retaliate` **syn_grit**. Na tabela `evo`, o nome passa a ser o do próprio golpe.

**Arquivos que a implementação tocaria** (para dimensionar): `js/data/moves/normal.js` (raw, `physical`, `evo`, `evoMods`), `js/data/moves.js` (escadas, `poolFor` com `normalOnly`, `NEED_NAME.syn_grit`, tag `grit`), `js/systems/levelup.js` (`syn_grit`), `js/systems/combat-normal.js` (**novo**), ganchos pequenos no `combat.js` (`melee`, `meleeStrike`, `dash`, `nova`/acerto de projétil, `turret`, campo `charge`, `spin`, `pulse`, `gust`, `fireProjectiles`, os dois pontos em que o inimigo te fere), `js/entities/player.js` (gancho no `hurt`, `extremeT`/`spinT` na velocidade), `js/systems/buffs.js` (Tambor → Revanche), `js/entities/enemy.js` (isca no `EnemyMgr.update`), `js/net/coop.js` (só se a isca do cliente for ao anfitrião), `js/entities/vfx-normal.js` (**novo**) e as linhas `MOVE` em `vfx.js`, `dev.html`, `tools/normal-ataques-preview.html` (novo), `tools/balance/ataques_balance.js` (ramo `decoy`). Fechamento: `lang-pt.js` (frase inteira; e as chaves que faltam hoje, Hiperrayo e Giro Rápido), `changelog.js`. Sem servidor, Firebase nem custos.

---

## Decisões do dono

1. **O fio.** Revanche no jogador (sobe ao apanhar, Golpe Cuerpo e Desquite leem, Gigaimpacto gasta, Tambor e Explosión geram) e nenhum estado Normal no inimigo. Se preferir sem recurso novo, Golpe Cuerpo e Desquite caem para as alternativas sem Revanche.
2. **Pool.** Os 6 novos só para Pokémon de tipo Normal (`normalOnly`), os 7 atuais seguem universais? Sem isso, 46 % das cartas de golpe novo de qualquer Pokémon de tipo único seriam Normais.
3. **Aprovar cada ficha A**, ou trocar. As que mudam trabalho: Ataque Rápido dispara sozinho ao levar golpe (A) ou só corta a recarga (B); Sustituto vira isca (A, mexe no alvo dos inimigos e no cooperativo) ou torreta com cara de boneco (B).
4. **Cortes em golpe de disco.** Vozarrón 12 → 8 de dano e 9 → 8 notas; Golpe Cuerpo 30 → 28; Giro Rápido 9 → 7. E o disco do Sustituto passa a dar a isca.
5. **Melhoria nova «Aguante»** (`syn_grit`, teto 7 e +2 s de Revanche), condição do Desquite. Nome «Aguante» ou «Temple»?
6. **Condições que mudam:** Golpe Cuerpo `atk` → `def`; Sustituto `def` → `syn_turret`; Hiperrayo `atk` → `area`. Triataque com `xp` (Aprendizaje) ou `cd`?
7. **Não subir o dano fixo** do Superdiente e da Sorpresa por causa do ▼ do harness.
8. **Achado à parte:** faltam as chaves `'Hiperrayo'` e `'Giro Rápido'` em `lang-pt.js` (o jogador PT-BR vê espanhol). Dá para corrigir já, sem esperar a reforma.
