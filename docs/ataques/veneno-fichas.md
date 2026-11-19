# Veneno (`poison`): fichas de ataque, fase 1

Pipeline `pokesurvivor-ataques`. Modo assumido: **Novo / reformulação** (visual, funcionamento, balanceamento, evoluções de nível 5 com comportamento novo e 3 ataques novos), no padrão de Planta (`f4e7d4ee`), Voador (`f3eb292b`, `docs/ataques/voador-fichas.md`) e Fada (`0c8ef6cb`, `docs/ataques/fada-fichas.md`).
Nada aqui está implementado. O dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes das fases 2 e 3.

Nomes e `desc` de jogo estão em **espanhol** (chave i18n). O nome PT-BR ao lado é o que `lang-pt.js` mostra para golpes (o nome oficial em inglês; `'Residuos': 'Sludge'` já existe em `lang-pt.js:59`).

---

## Fase 0: briefing

**O que existe** (`js/data/moves/poison.js`): 5 ataques de dano e 2 buffs. `sludge` é o golpe inicial de todo Pokémon com Veneno como tipo principal (`START.poison`, `moves.js:452`). `evoMods` está vazio: todos evoluem pela regra genérica do `kind`.

| id | kind | nv1 | nv5 | evo | leitura |
|---|---|---|---|---|---|
| `sludge` | projectile | 28,3 (0,86) | 232 (1,53) | 986 (**3,24**) | Inicial. Saudável até o nv5; a evolução genérica do `projectile` (×1,8, +2 projéteis, +2 perfuração) explode o número, como em Ascuas (3,96) e Pistola Agua (4,07) |
| `poison-sting` | projectile | 23,5 (0,71) | 193 (1,27) | 819 (**2,69**) | Mesmo caso: ok até o nv5, evolução inflada. Visualmente é o Residuos menor e mais rápido |
| `toxic` | trail | 20,0 (0,61) | 54,5 (**0,36 ▼**) | 123 (0,40) | Mesma mecânica de Rueda Fuego (único outro `trail`, 0,69 no nv5). Confiança `baixa` |
| `toxic-spikes` | mine | 23,4 (0,71) | 69,3 (**0,46 ▼**) | 125 (0,41) | Mina que explode, igual a Púas (Terra), Disparo Demora (Inseto) e Cerrojo Feérico (Fada). Confiança `baixa` |
| `acid-spray` | bounce | 24,2 (0,73) | 57,4 (**0,38 ▼**) | 239 (0,78) | Ver **bug** abaixo: o "+1 proyectil" do nv5 não faz nada |

(Score do harness `node tools/balance/ataques_balance.js --type poison` e `--move <id>`; entre parênteses, razão sobre a mediana global: nv1 33,0 · nv5 152,2 · evo 304,5. Todos têm `poison` em `extras`: **o modelo não conta o veneno**, que é o dano principal do tipo.)

### Como o veneno funciona hoje (`enemy.js:28–31`, `375–378`, `573–588`; `combat.js:2076`, `2225`)

- Cada acerto de um golpe com `poison: n` chama `e.applyPoison(n × sk)` (`sk` = 0 com Potencia Bruta, 2 com Dicha). Acúmulos **somam até 8** e qualquer aplicação **renova a duração para 4 s** (não há duração por acúmulo).
- Tique a cada 0,6 s (× `dotCdMul`, mín. 0,2 s): `dano = (0,4 % da vida máx. + 0,8 × (1 + 0,04 × nível do jogador)) × acúmulos × dotDmgMul`. Chefe: teto de 0,25 % da vida máx. por tique.
- Ordem de grandeza: com 8 acúmulos e o jogador no nível 20, cada inimigo perde **~19 de vida/s + 5,3 % da vida máx./s**. Cinco inimigos no máximo = ~96/s fixos mais o percentual. É mais que o golpe direto de quase todos os ataques do tipo. Por isso os ▼ do harness em Veneno são em parte falso alarme.
- **O teto de 8 é o problema de design**: os 5 golpes só *aplicam* veneno. Com 2 ou 3 golpes de Veneno equipados, o inimigo chega a 8 em 1–2 s e o resto do veneno é desperdiçado. Nada no tipo *usa* o veneno que já está no inimigo.
- Melhorias permanentes que já mexem nisso: «Toxinas» (`dotdmg`, +6 % de dano de veneno e queimadura) e «Contagio» (`dotcd`, −5 % entre tiques), em `upgrades.js:18–19`. A tag `contagion` é dada a todo golpe com `burn` ou `poison` (`moves.js:563`), mas **nenhuma melhoria da partida** (`levelup.js`) usa essa tag.
- **Cooperativo:** num cliente, o inimigo é uma cópia remota. `applyPoison` vira `G.Coop.status(e, 'p', n)` e o host aplica. O cliente **não sabe quantos acúmulos** o inimigo tem, só se está envenenado (`e.net.st & 2`, `enemy.js:1186`). O tique de veneno roda no host e usa o `pl` do host para `dotDmgMul`/nível (peculiaridade que já existe). Toda mecânica abaixo foi desenhada para ler **só "está envenenado ou não"**, para funcionar igual no cliente.

### Bug encontrado (vale corrigir já, independente da reforma)

`acid-spray` não tem `count` no `raw`. O degrau do nv5 da escada `bounce` («+1 proyectil y +1 rebote», `m: { count: 1, … }`) soma 1 a `undefined` e o golpe fica com `count: 1`: **continua saindo 1 projétil** (`shots()` em `combat.js:138` usa `max(1, count)`). Só a evolução genérica (+1) chega a 2. O texto da carta promete algo que não acontece. O mesmo vale para **`electro-ball`, `mirror-shot` e `power-gem`** (Elétrico, Aço, Pedra), que também não têm `count`. Correção: `count: 1` nos quatro `raw`. Isso muda o snapshot (`--snapshot-update`).

### Por que falta identidade

- Os cinco são o `kind` puro, sem campo próprio, e evoluem só em número.
- Residuos e Picotazo Veneno são o mesmo projétil em dois tamanhos.
- Visual emprestado: `blob` (Terra/Veneno), `needle` (Inseto), `bubble` (Água), `star` (genérica, nas Púas Tóxicas). Só a paleta roxa é do tipo.
- Papéis que o tipo não cobre: área à volta do corpo, corpo a corpo físico, e qualquer golpe que **aproveite** o veneno já aplicado.

### Fio do tipo proposto: **aplicar, espalhar, aproveitar**

Como o Debilitado em Fada, cada golpe ganha um papel em relação ao veneno:
- **Aplicar:** Picotazo Veneno (procura quem ainda **não** está envenenado), Púas Tóxicas, Onda Tóxica (2 acúmulos em área).
- **Espalhar:** Residuos (respingo para trás do alvo), Tóxico evoluído (nuvem de gás), Carga Tóxica evoluída (estouro).
- **Aproveitar:** Tóxico («Gravemente envenenado», o veneno piora), Bomba Ácida («Corroído», o veneno dói mais), Carga Tóxica (×1,6 contra envenenados), Veneno X (mais crítico contra envenenados).

**Código:** Veneno **não tem código próprio** no `combat.js` (grep pelos 7 ids: só `vfx.js` e `START`). Não há bloco para migrar. Tudo o que for por id ou por campo novo nasce em `js/systems/combat-poison.js` (**novo**), registrado com `G.Combat.register`, como Planta, Voador e Fada. Os ramos genéricos (`fireProjectiles`, acerto de projétil, `patch`, `mine`, `rebound`, `pulse`, `melee`, `hit`) ganham só a chamada `X.algo(...)` quando o campo existir. Diferente de Fada, Veneno precisa de **dois estados novos no inimigo** (`enemy.js`: «Gravemente envenenado» e «Corroído») e da linha de rede de cada um em `coop.js` (cliente P2P, não servidor), no mesmo molde de `'p'`.

**O que Veneno precisaria em VFX** (`js/entities/vfx-poison.js`, **novo**, carregado depois de `vfx-fairy.js`):
- Paleta nova `acid` (verde-ácido: `#2a3a08 #5c7a12 #9ccc2a #d8f060 #f8ffd0`) para Bomba Ácida e o estado Corroído. A `poison` roxa atual fica para o resto.
- `SHAPES.sludge`: gota de lodo com brilho, 2 frames que deformam (achata no ar, estica ao cair). `SHAPES.caltrop`: púa de 3 pontas, roxa com ponta clara. `SHAPES.venomneedle`: agulha com uma gota pendurada.
- `PROJ_DRAW['venoshock']`: orbe roxo com núcleo que pulsa e anel de gotinhas.
- `FX.splat` (respingo de 3–5 gotas), `FX.sludgePuddle` (poça com bolhas, desenhada pelo `patch`), `FX.gasCloud` (nuvem roxa que sobe e se desfaz), `FX.badPoison` (bolhas verde-escuras e uma caveirinha sobre quem está «Gravemente envenenado»), `FX.acidHiss` (fumacinha amarela sobre «Corroído»), `FX.venomBurst` (estouro roxo com gotas), `FX.poisonX` (corte em X roxo; **não** reutilizar o nome `FX.crossCut`, que já é do Voador), e um ramo da `drawPulse` com crista de lodo (gotas na frente da onda).
- Preview novo `tools/veneno-ataques-preview.html` (copiar o de Fada e trocar o tipo), seguindo os nomes em português dos outros previews.

---

## Sludge (`sludge`, ES «Residuos»): Veneno, modo Funcionamento + Balanceamento + Visual

Hoje: `projectile`, 1 gota (`blob`), dmg 17, cd 0,6, speed 290, `poison: 1`. nv1 28,3 (0,86), nv5 232 (1,53), evo 986 (**3,24**). É o inicial do tipo.
Problema / oportunidade: projétil reto genérico; a única diferença para Picotazo Veneno é o tamanho. A evolução genérica o deixa 3× acima da mediana.

Fantasia: uma bola de lodo tóxico que se esborracha no alvo e respinga em quem está atrás.

Alternativas
  A (recomendada): **gota que respinga.** A gota acerta o primeiro inimigo e **se esborracha**: 3 gotinhas saem num leque de ~70° **para trás do alvo** (na direção do tiro), voam ~60 px, dão 35 % do dano e 1 acúmulo cada. É o "espalhar" do inicial: um tiro envenena o alvo e o grupo atrás dele. Diferença para Bomba Germen (explosão redonda no ponto) e para os `nova`: o respingo é direcional e curto.
      Visual: `SHAPES.sludge` na paleta `poison`, com rastro de 2–3 gotinhas caindo; no impacto `FX.splat` (gotas em leque) e uma mancha roxa de 0,3 s no chão.
      Evolução (nv5): **«Bomba Lodo»**: ×1,5 dano, gota 30 % maior, e o impacto **explode** (raio 44, 2 acúmulos em todos) e deixa uma **poça de lodo** por 2 s que envenena quem pisa.
      `evoMods`: `{ t: '×1,5 daño, gota más grande y al impactar estalla en una explosión de lodo que deja un charco tóxico 2 s', m: { dmg: 1.5, size: 1.3, radius: 44, sludgeBomb: 1 } }`
      Melhoria associada: nenhuma nova. Condição fica `atk` (Potencia).
      Números iniciais: dmg 17, cd 0,6, speed 290, life 1,5 → **1,3**, size 8, `poison: 1`, `splat: 3` (gotas), `splatK: 0.35`; escada nova `sludge` (+1 projétil / +45 % dano / −25 % recarga / **+1 projétil e +2 gotas**, no lugar da perfuração) → nv1 28,3 (0,86), nv5 164 (1,08), evo 247 (0,81) no harness. Contando o respingo (~1,5 gota acerta por tiro: +50 %) e, na evolução, a explosão e a poça: nv5 ~1,6×, evo ~1,4–1,6×.
      `desc`: «Una bola de lodo tóxico que revienta en el objetivo y salpica a los que están detrás.»
      Custo: `X.sludgeSplat(pl, p, e)` em `combat-poison.js`, chamado no acerto de projétil (`combat.js` ~2225, ao lado do `X.flyHit`) quando `p.src.splat`: cria 3 projéteis curtos (`pierce: 0`, `life: 0.2`, `vis.proj = 'sludge'` em escala 0,5, sem `splat` para não encadear). `sludgeBomb`: explosão no molde do `X.seedBlast` (raio, dano 75 % em volta, sem repetir o alvo) e uma poça empurrada em `fields` com `kind: 'patch'` (o `patch` já dana a cada 0,5 s e aplica `m.poison`). Escada `sludge` em `LADDERS`. Formas em `vfx-poison.js`.
      Riscos: a poça da evolução usa o mesmo limite de 18 poças do jogador que o Tóxico (`combat.js:898`); com os dois, as mais velhas somem antes. Medir no jogo. É o inicial: no nv1 o dano não muda, só ganha o respingo. No fantasma, o respingo e a explosão saem sem dano (os projéteis herdam `ghost`; a poça sai com `ghost`, e o `blast` dela já não dana).
  B: **gota que deixa poça sempre.** Cada impacto deixa uma poça de 1,5 s. Mais simples, mas repete o Tóxico e enche o chão de poças cedo.
  C: **só balanceamento e visual.** `SHAPES.sludge` e evolução própria só de números (`{ dmg: 1.6, count: 1, size: 1.3 }`, evo ~1,4×). Custo quase zero, continua sem identidade.

---

## Poison Sting (`poison-sting`, ES «Picotazo Veneno»): Veneno, modo Funcionamento + Balanceamento + Visual

Hoje: `projectile` físico, agulha (`needle`), dmg 8, cd 0,34, speed 420, `poison: 1`. nv1 23,5 (0,71), nv5 193 (1,27), evo 819 (**2,69**).
Problema / oportunidade: é o Residuos rápido. Com o teto de 8, metralhar o mesmo inimigo já envenenado desperdiça quase todo o veneno.

Fantasia: um enxame de ferrões que vai picando um inimigo diferente a cada vez.

Alternativas
  A (recomendada): **ferrão que procura pele limpa.** Cada agulha mira o **inimigo mais próximo que ainda não está envenenado** (dentro do alcance); se todos estiverem, o mais próximo. Com vários projéteis (nv2, nv5, «Andanada»), cada agulha vai num alvo diferente. É o "aplicar" do tipo: distribui o veneno pela horda em vez de concentrar. Funciona igual no cooperativo (só lê "envenenado ou não").
      Visual: `SHAPES.venomneedle` (agulha com gota pendurada), rastro fino roxo; no acerto, um pinguinho roxo sobe do inimigo.
      Evolução (nv5): **«Puya Nociva»**: ×1,5 dano, +1 agulha, cada agulha injeta **2 acúmulos** e **atravessa os inimigos já envenenados sem gastar perfuração**, seguindo até achar um limpo.
      `evoMods`: `{ t: '×1,5 daño, +1 aguijón; cada aguijón envenena el doble y atraviesa a los enemigos ya envenenados', m: { dmg: 1.5, count: 1, poison: 2, venomPierce: 1 } }`
      Melhoria associada: «Andanada» (`shots`), que já existe e dá +1 agulha (= +1 alvo diferente). Proposta: trocar a condição de evolução de `spd` para `shots`.
      Números iniciais: iguais aos de hoje (dmg 8, cd 0,34, `poison: 1`), campo novo `seekClean: 1`, escada `projectile` → nv1 23,5 (0,71), nv5 193 (1,27), evo **386 (1,27)** (hoje 2,69). O ganho real está no veneno espalhado, que o modelo não vê.
      `desc`: «Aguijones rápidos que buscan a los enemigos que aún no están envenenados.»
      Custo: escolha de alvo por projétil em `fireProjectiles` (`combat.js` ~293): se `m.seekClean`, `X.stingAims(pl, m, n)` em `combat-poison.js` devolve um ângulo por agulha (lista de inimigos no alcance ordenada por "limpo primeiro, depois distância"). `venomPierce` no acerto de projétil: se o alvo já estava envenenado antes do acerto, não decrementa `p.pierce`. Forma em `vfx-poison.js`.
      Riscos: na mira manual a regra de alvo é ignorada (vale a mira do jogador), como em todo `projectile`. Com o alvo trocando a cada tiro, o golpe parece "errático" para quem não lê a descrição; o pinguinho roxo no acerto e a agulha virando para inimigos limpos ajudam. `venomPierce` sem teto pode atravessar a tela inteira numa horda toda envenenada: limitar a `life` (1,0 s) segura. Fantasma: mesma mira, sem dano.
  B: **rajada no mesmo alvo.** 3 agulhas seguidas (`hitsMin/hitsMax`, como Recurrente), cada uma com 1 acúmulo. Satura um alvo rápido, o oposto do fio do tipo, e repete Recurrente.
  C: **só balanceamento e visual.** `venomneedle` e evolução própria `{ dmg: 1.6, count: 1, poison: 2 }` (~1,3×). Custo quase zero.

---

## Toxic (`toxic`, ES «Tóxico»): Veneno, modo Funcionamento + Balanceamento + Visual

Hoje: `trail`, poças de raio 26 a cada 0,3 s andando, dmg 6 a cada 0,5 s por poça, `poison: 1`, dur 3. nv1 20,0 (0,61), nv5 54,5 (**0,36 ▼**), evo 123 (0,40). Confiança `baixa`. Como cada poça aplica 1 acúmulo a cada 0,5 s, quem fica em cima chega a 8 em 4 s: o veneno real é bem maior que o número.
Problema / oportunidade: é a Rueda Fuego roxa (mesma poça, mesmo `groundfire`-like com `bubble`). No jogo original, Tóxico é o veneno que **piora** a cada turno.

Fantasia: um rastro de lodo tóxico que deixa quem fica nele «gravemente envenenado»: o veneno dói mais quanto mais tempo ele passa ali.

Alternativas
  A (recomendada): **«Gravemente envenenado».** Cada tique de poça (0,5 s) em um inimigo soma +1 em `e.badPoison` (máx. 8). Enquanto `badPoison > 0`, **o tique de veneno daquele inimigo faz +10 % por ponto** (até ×1,8). Zera quando o veneno acaba. É o "aproveitar" de quem joga fugindo: puxar a horda por cima do rastro faz o veneno inteiro do tipo crescer, inclusive o de outros golpes.
      Visual: poça com bolhas (`FX.sludgePuddle`, paleta `poison` mais escura no centro) e, sobre o inimigo «Gravemente envenenado», `FX.badPoison` (bolhas verde-escuras que ficam mais rápidas com os pontos e uma caveirinha no máximo).
      Evolução (nv5): **«Gas Venenoso»**: ×1,6 dano, poças 20 % maiores e 20 % mais duradouras, e cada poça, **ao acabar, sobe como uma nuvem de gás** (raio ×1,4, 1 s) que dá 2 acúmulos em quem estiver dentro. O rastro vira uma parede de névoa atrás do jogador.
      `evoMods`: `{ t: '×1,6 daño, charcos más grandes y duraderos; al secarse, cada charco sube en una nube de gas que envenena a los de alrededor', m: { dmg: 1.6, radius: 1.2, dur: 1.2, gasCloud: 1 } }`
      Melhoria associada: «Aura amplia» (`syn_aura`), que já existe e já afeta `trail`. Proposta: trocar a condição de evolução de `rgn` para `syn_aura`.
      Números iniciais: dmg 6 → **8**, cd 0,3, radius 26 → **30**, dur 3, `poison: 1`, `badPoison: 1`, escada `trail` → nv1 26,7 (0,81), nv5 84 (0,55 ▼), evo 161 (0,53). Confiança `baixa`. Fora do modelo: o veneno de até 8 acúmulos em todos que pisam, ×1,8 de «Gravemente envenenado» (um inimigo no máximo, jogador nível 20: ~35/s + 9,6 % da vida máx./s), e a nuvem da evolução. O ▼ é em boa parte falso alarme; o número direto subiu ~33 % para o nv1 não ficar frágil sem o veneno.
      `desc`: «Vas dejando un rastro de lodo tóxico. Quien se queda en él queda gravemente envenenado y el veneno le duele cada vez más.»
      Custo: `enemy.js`: campo `badPoison` (zera junto com `poison`), multiplicador no tique de veneno **antes** do teto de chefe, e `applyBadPoison(n)` com relay `G.Coop.status(e, 't', n)` + uma linha no `coop.js:322`. No `patch` (`combat.js:1745`), se `f.m.badPoison`, `blast` chama `e.applyBadPoison(1)` (via `X.toxicTick` em `combat-poison.js`). `gasCloud`: no fim da vida da poça (`updateFields`, quando `f.kind === 'patch' && f.m.gasCloud`), `X.gasPuff(f)` (dano + 2 acúmulos no raio ×1,4, `FX.gasCloud`). Formas em `vfx-poison.js`.
      Riscos: «Gravemente envenenado» multiplica o veneno de **todos** os golpes, também o de habilidades (Punto Tóxico) e de aliados; é a intenção, mas Veneno com 3–4 golpes pode ficar forte em elites (o percentual da vida máx. cresce junto). O teto de chefe continua valendo (0,25 %/tique), então chefes não derretem. No cooperativo, sem a linha nova no `coop.js`, o efeito só funcionaria no host. No fantasma, poças e nuvens aparecem sem dano (o `blast` já sai se `f.ghost`).
  B: **poças que se juntam.** Poças sobrepostas se fundem numa poça maior que dura mais. Visual bonito, mecânica fraca e difícil de ler.
  C: **só balanceamento.** dmg 8, raio 30 e evolução própria `{ dmg: 1.8, radius: 1.3, dur: 1.4 }`. Custo quase zero, continua a Rueda Fuego roxa.

---

## Toxic Spikes (`toxic-spikes`, ES «Púas Tóxicas»): Veneno, modo Funcionamento + Balanceamento + Visual

Hoje: `mine` físico, 2 minas (`star`) no pé do jogador, dmg 11, raio de explosão 56, dur 8, `poison: 2`. nv1 23,4 (0,71), nv5 69,3 (**0,46 ▼**), evo 125 (0,41). Confiança `baixa`. É a mesma mina que explode de Púas (Terra), Disparo Demora (Inseto) e Cerrojo Feérico (Fada).
Problema / oportunidade: no jogo original, Púas Tóxicas é um tapete de espinhos que **fica no chão** e envenena quem entra, sem sumir. Hoje é uma bomba.

Fantasia: um punhado de púas venenosas jogadas no chão à frente; quem passa por cima pisa e se envenena.

Alternativas
  A (recomendada): **tapete de púas jogado à frente.** O lançamento **joga 4 púas num leque à frente** (na direção da mira, caindo entre 70 e 130 px). As púas **não explodem**: ficam 6 s, e cada inimigo que pisa leva dano pequeno e **2 acúmulos** (no máximo 1 vez a cada 0,8 s por púa e por inimigo). A horda que vem atrás do jogador atravessa o tapete. Diferença para Tóxico: Tóxico fica **atrás** do jogador, segue o caminho e piora o veneno; as Púas ficam **à frente**, paradas, e aplicam veneno em bloco.
      Visual: `SHAPES.caltrop` (púa de 3 pontas, roxa com ponta clara), arremessadas em arco curto (0,25 s de voo, sombrinha no chão) e um brilho na ponta quando alguém pisa; somem afundando no chão.
      Evolução (nv5): **«Lanza Mugre»** (nome da tabela `evo` de hoje): ×1,6 dano, +2 púas, e as púas que sobram **ao acabar saltam** contra o inimigo mais próximo (até 160 px) como projéteis, com dano cheio e 2 acúmulos.
      `evoMods`: `{ t: '×1,6 daño, +2 púas y, al acabarse, las púas que quedan saltan contra el enemigo más cercano', m: { dmg: 1.6, count: 2, spikeJump: 1 } }`
      Melhoria associada: «Campo minado» (`syn_mine`), que já existe (+30 % de tamanho e +20 % de dano em minas). Proposta: condição de evolução de `rgn` para `syn_mine`.
      Números iniciais: físico, cd 1,1 → **1,5**, dmg 11 → **7** por pisada, count 2 → **4**, radius 56 → **20** (área de cada púa), dur 8 → **6**, `poison: 2`, `carpet: 1`, escada nova `caltrop` (+2 púas / +45 % dano / +40 % duração / −25 % recarga e +30 % dano). **O harness não serve aqui**: ele modela mina como "1 explosão" e mostra 8,1 (0,24 ▼) / 20 (0,13 ▼) / 33 (0,11 ▼). Estimativa à mão: com o limite de 12 púas vivas e ~0,25 pisada por púa por segundo numa horda média, nv1 ~21/s (0,64), nv5 ~50–100/s (0,35–0,7, depende muito da densidade), mais 2 acúmulos por pisada (o forte do golpe) e, na evolução, as púas saltando (+~40/s). **Precisa ser medido em partida.**
      `desc`: «Lanzas púas venenosas al suelo delante de ti. No explotan: envenenan mucho a todo el que las pisa.»
      Custo: em `mines()` (`combat.js:787`), se `m.carpet`, `X.spikeThrow(pl, m)` em `combat-poison.js` (posições no leque à frente, voo curto). No tick do `mine` (`combat.js:1686`), se `f.m.carpet`, `X.spikeTick(f)`: pisada por inimigo com mapa `f.hitT` (sem `splice`), e no fim da vida `spikeJump` cria os projéteis. Limite de púas próprio (ex.: 12 + 2 × count), separado das outras minas, para não apagar o Cerrojo Feérico ou as Púas de Terra de um Pokémon com dois tipos. Escada `caltrop`. Forma em `vfx-poison.js`; desenho por id no `drawGroundFields` (hoje o `mine` desenha `vis.proj`).
      Riscos: número incerto (ver acima); se ficar forte demais em hordas densas, baixar a duração antes do dano. Em mapas com corredor, o tapete fecha a passagem, que é a fantasia. Com «Campo minado», a área de cada púa cresce 30 %. No fantasma, as púas caem e brilham sem dano.
  B: **mina que satura.** Mantém a mina que explode (dmg 11 → 14, raio 56), mas a explosão deixa todos os atingidos **direto no máximo de veneno** (8 acúmulos). Papel claro ("saturador") e custo quase zero (`poison: 8`), mas continua uma bomba igual às outras 3 minas do jogo. Harness: 0,90 / 0,59 / 0,52, confiança `baixa`.
  C: **só balanceamento.** dmg 14, `star` → `caltrop` e evolução própria `{ dmg: 1.8, count: 2, radius: 1.3, poison: 4 }`.

Pergunta ao dono: o número da alternativa A só sai jogando. Aceita implementar com os valores acima e ajustar na fase 4 com uma partida, ou prefere a B (mais previsível)?

---

## Acid Spray (`acid-spray`, ES «Bomba Ácida»): Veneno, modo Funcionamento + Balanceamento + Visual

Hoje: `bounce`, uma gota (`blob`) que salta 3 vezes, dmg 8, cd 0,66, `poison: 1`. nv1 24,2 (0,73), nv5 57,4 (**0,38 ▼**), evo 239 (0,78). E o «+1 proyectil» do nv5 **não funciona** (bug acima).
Problema / oportunidade: mesmo visual do Residuos e mesmo papel de "aplicar". No jogo original, Bomba Ácida **derrete a defesa** do alvo.

Fantasia: uma gota de ácido verde que pula de inimigo em inimigo e os deixa chiando, corroídos.

Alternativas
  A (recomendada): **ácido que corrói.** Cada acerto deixa o inimigo **«Corroído» por 4 s**: o tique de veneno nele faz **+50 %**. Ao saltar, a gota **prefere inimigos envenenados que ainda não estão corroídos** (lê só "envenenado ou não"). É o "aproveitar" em área: não aplica muito veneno, mas multiplica o que os outros golpes deixaram.
      Visual: paleta nova `acid` (verde-ácido), gota com rastro de fumaça amarela; cada salto chia (`FX.acidHiss`) e o inimigo corroído fica com fumacinha amarela subindo por cima das bolhas roxas do veneno.
      Evolução (nv5): **«Bomba Ácida»**: ×1,5 dano, +2 saltos, +1 gota, e no **último salto** a gota estoura numa chuva ácida (raio 56) que corrói todos ali.
      `evoMods`: `{ t: '×1,5 daño, +2 rebotes, +1 gota y, en el último rebote, la gota estalla en una lluvia ácida que corroe a los de alrededor', m: { dmg: 1.5, bounce: 2, count: 1, spread: 1.3, acidBurst: 1, radius: 56 } }`
      Melhoria associada: «Reflejos» (`cd`). Proposta: condição de evolução de `rgn` para `cd` (hoje 3 dos 5 golpes do tipo pedem `rgn`).
      Números iniciais: dmg 8 → **9**, **`count: 1`** (corrige o bug), cd 0,66, bounce 3, `poison: 1`, `corrode: 4`, escada nova `acid` (+1 salto / +45 % dano / −25 % recarga / +1 salto e +40 % dano; sai o "+1 proyectil" do nv5, que fica para a evolução) → nv1 27,3 (0,83), nv5 90 (0,59 ▼ por pouco), evo 313 (1,03). Fora do modelo: +50 % no veneno de até 6–8 inimigos por lançamento (com 8 acúmulos no nível 20, +~10/s por inimigo) e a chuva ácida.
      `desc`: «Una gota de ácido que salta entre enemigos y los deja corroídos: el veneno les hace más daño.»
      Custo: `enemy.js`: campo `corrodeT` (desconta no update), multiplicador ×1,5 no tique de veneno, `applyCorrode(s)` com relay `G.Coop.status(e, 'a', s)` + uma linha no `coop.js`. No acerto de projétil, se `p.src.corrode`, `e.applyCorrode`. Preferência no `rebound()` (`combat.js:1339`): se `p.src.corrode`, ordenar por "envenenado e não corroído" antes da distância (`X.acidPick`). `acidBurst` no fim dos saltos (`onExpire`). Paleta `acid` em `vfx.js` e formas em `vfx-poison.js`.
      Riscos: «Corroído» (×1,5) e «Gravemente envenenado» (até ×1,8) se multiplicam: ×2,7 no veneno de um inimigo. Proposta de teto: ×2,5 no total. Chefes: o teto de 0,25 %/tique continua. Sem o veneno de outro golpe, a corrosão vale pouco (a gota só põe 1 acúmulo): é golpe de combinação, e a `desc` diz isso. No cooperativo, sem a linha nova no `coop.js`, o efeito só funcionaria no host. Fantasma: a gota salta e chia sem dano.
  B: **ácido que dissolve armadura.** Aplica «Armadura rota» (`break`, o estado do Aço). Reusa um estado pronto, mas mistura a identidade de dois tipos.
  C: **só corrigir e balancear.** `count: 1`, dmg 9, evolução própria `{ dmg: 1.7, bounce: 2, count: 1 }` → evo ~1,0×. Custo mínimo.

---

## Buffs: Acid Armor (`acid-armor`, «Armadura Ácida») e Coil (`coil`, «Enrosque»)

Os dois estão na faixa dos outros buffs do jogo (Armadura Ácida: +10 % DEF × 5, igual a outros dois buffs de DEF; Enrosque: +8 % ATQ físico e +5 % DEF × 5, um pouco abaixo dos pares de +10 %/+5 %, mas Veneno é tipo mais especial, então não vale subir). **Manter mecânica e números.**
Só visual barato, quando `vfx-poison.js` existir (2 linhas no `G.VFX.MOVE`):
- Armadura Ácida: hoje `buff: 'arrow'` (seta genérica). Trocar por `sludge` escorrendo para baixo (o corpo "derrete" em armadura) com a paleta `acid`.
- Enrosque: hoje sem entrada (cai no `blob` do tipo). Proposta: anel em espiral (o `FX.ring` com traço que gira) e `venomneedle` pequenas subindo.

---

## NOVO 1: Venoshock (`venoshock`, ES «Carga Tóxica»): Veneno, modo Novo

Hoje: não existe. **Nada no tipo aproveita o veneno já aplicado** com dano direto.
Problema / oportunidade: o golpe "de acabamento" do tipo. No jogo original, Carga Tóxica dobra de poder contra alvos envenenados.

Fantasia: uma esfera de veneno concentrado que vai atrás do inimigo envenenado e estoura nele.

Alternativas
  A (recomendada): **`kind: 'homing'`, caça envenenados.** A esfera persegue, de preferência, o **inimigo envenenado mais próximo** e faz **×1,6 de dano se ele estiver envenenado**. Depois do acerto aplica 1 acúmulo (então o segundo tiro já vale mais, mesmo sozinho). Diferença para Residuos (espalha) e Bomba Ácida (multiplica o veneno): este converte veneno em dano direto, num alvo.
      Visual: `PROJ_DRAW['venoshock']` (orbe roxo com núcleo que pulsa mais rápido quando o alvo está envenenado), estouro `FX.venomBurst` no acerto.
      Evolução (nv5): **«estallido tóxico»**: ×1,5 dano, +1 esfera, e ao acertar um envenenado **estoura** (raio 50): 50 % do dano e 2 acúmulos nos inimigos em volta. Converte e espalha.
      `evoMods`: `{ t: '×1,5 daño, +1 esfera y, si el objetivo está envenenado, estalla y envenena a los de alrededor', m: { dmg: 1.5, count: 1, venomBurst: 1, radius: 50 } }`
      Melhoria associada: **nova `syn_toxin` «Virulencia»** (ver «Melhoria nova» abaixo). Alternativa sem melhoria nova: `atk`.
      Números iniciais: especial, cd 0,8, dmg 18, speed 300, life 2,0, size 8, homing 5, `poison: 1`, `venom: 1.6`, escada `homing` → harness (sem o ×1,6): nv1 22,5 (0,68), nv5 122 (0,80), evo 274 (0,90). Com o alvo envenenado (o caso normal num time de Veneno): ~1,09 / 1,28 / 1,44, mais o estouro da evolução.
      `desc`: «Una esfera de veneno concentrado que persigue a los enemigos envenenados y les hace mucho más daño.»
      Custo: reusa `homing`. Alvo inicial por `X.venomTarget(pl)` (envenenados primeiro) ao criar o projétil; bônus de dano no acerto de projétil (`p.src.venom`, lendo `e.poison > 0 || (e.net && e.net.st & 2)`) **antes** de aplicar o acúmulo do próprio tiro; `venomBurst` em `combat-poison.js`. `PROJ_DRAW` e `FX.venomBurst` em `vfx-poison.js`.
      Riscos: o ×1,6 é dano direto e entra em crítico e em tudo que multiplica dano; com «Gravemente envenenado» não soma (são coisas diferentes). Sem outro golpe de Veneno, o primeiro tiro em cada inimigo sai sem bônus. Fantasma: persegue e estoura sem dano.
  B: **`kind: 'chain'`, «Cadena Virulenta» (Malignant Chain).** Corrente que salta só entre inimigos envenenados. Bonita, mas sem envenenados não salta, e o tipo já tem um golpe que salta (Bomba Ácida).
  C: **detonar acúmulos.** O acerto **consome** os acúmulos do alvo e dá na hora o dano que eles fariam. Satisfatório, mas no cooperativo o cliente não sabe quantos acúmulos o inimigo tem (só o host): precisaria de mensagem de rede nova e o número que o cliente vê seria diferente do real.

---

## NOVO 2: Sludge Wave (`sludge-wave`, ES «Onda Tóxica»): Veneno, modo Novo

Hoje: não existe. Veneno **não tem área à volta do corpo**. (Onda Tóxica hoje é só o nome de evolução da Bomba Ácida, que não aparece no jogo desde 18-11.)
Problema / oportunidade: o "botão de horda" do tipo, que aplica muito veneno de uma vez em quem cerca o jogador.

Fantasia: uma onda de lodo que sai do Pokémon em todas as direções e encharca todo mundo de veneno.

Alternativas
  A (recomendada): **`kind: 'pulse'`, onda de lodo.** Uma onda sai do corpo e cresce até o raio (o `pulse` hoje só tem Onda Ígnea). Cada inimigo atingido leva dano e **2 acúmulos** (3 no nv5). Lenta, larga, previsível: é o oposto do Picotazo Veneno (rápido, um a um).
      Visual: `drawPulse` com crista de lodo (gotas pulando na frente da onda) na paleta `poison`, e manchas roxas no chão por 0,4 s onde a onda passou.
      Evolução (nv5): **«fosso tóxico»**: ×1,7 dano, +15 % de raio, e a onda deixa **6 poças de lodo** em anel na borda por 2,5 s (as mesmas poças do `patch`), um fosso que os inimigos atravessam para chegar no jogador.
      `evoMods`: `{ t: '×1,7 daño, +15% radio y la ola deja un anillo de charcos de lodo en el borde', m: { dmg: 1.7, radius: 1.15, moat: 6 } }`
      Melhoria associada: «Extensión» (`area`), que já existe.
      Números iniciais: especial, cd 1,7, dmg 18, radius 110, `poison: 2`, escada nova `sludgewave` (+45 % dano / +25 % raio / −25 % recarga / +45 % dano e +1 acúmulo) → nv1 34,4 (1,04), nv5 103 (0,68), evo 175 (0,57). O modelo para em 12 alvos e não conta os 2–3 acúmulos em até 12 inimigos por onda nem as poças da evolução.
      `desc`: «Una ola de lodo sale de ti en todas direcciones y envenena mucho a todos los que alcanza.»
      Custo: reusa `pulse()` e o campo `pulse` (o `hit` já aplica `m.poison`). `moat` no fim da onda (`X.sludgeMoat(f)` quando o campo `pulse` acaba): 6 campos `patch` em anel. Escada `sludgewave`. Ramo de crista de lodo na `drawPulse` (por `vis.pal`/id) em `vfx-poison.js`.
      Riscos: as poças do fosso dividem o limite de 18 poças com o Tóxico e com a poça da Bomba Lodo; com os três, o limite pode ter que subir para Veneno. Fantasma: onda e poças sem dano.
  B: **`kind: 'nova'`, chuva de gotas.** Gotas em 360° (como Disparo Lodo de Terra). Barato, mas repete o anel de projéteis de 5 outros tipos.
  C: **`kind: 'vortex'` sem puxão, «Polución» (Smog).** Nuvem de gás que vai flutuando até os inimigos e envenena quem está dentro. Bonito e diferente, mas o `vortex` tem confiança `baixa` e parece com a nuvem da evolução do Tóxico.

---

## NOVO 3: Cross Poison (`cross-poison`, ES «Veneno X»): Veneno, modo Novo

Hoje: não existe. Veneno **não tem corpo a corpo**, e os físicos do tipo são só Picotazo Veneno e Púas Tóxicas. Nidoking, Arbok, Crobat, Beedrill e Muk (atacantes físicos no original) não têm o que usar.
Problema / oportunidade: um corte físico do tipo, com papel de crítico.

Fantasia: duas garras venenosas que cortam em X.

Alternativas
  A (recomendada): **corte em X.** `kind: 'melee'`, **2 cortes seguidos** em diagonais cruzadas (o `rapid: 2` com `side` que o Ataque Ala usa), 10 % de crítico de base e **+15 % de crítico contra envenenados**. Sem o 360° no nv5 (escada própria), para não virar o vício de todo `melee`.
      Visual: `FX.poisonX`: duas lâminas roxas cruzando em X a 0,08 s uma da outra, com gotas voando no cruzamento; no crítico, um X maior e mais claro.
      Evolução (nv5): **«X voador»**: ×1,6 dano, e depois do segundo corte o X **sai voando** para a frente 170 px, atravessando tudo (60 % do dano).
      `evoMods`: `{ t: '×1,6 daño y, tras el segundo corte, la X sale volando hacia delante y atraviesa a todos los que cruza', m: { dmg: 1.6, crossFly: 1 } }`
      Melhoria associada: nenhuma nova. Condição: `atk` (Potencia).
      Números iniciais: físico, dmg 13 (16 com o bônus de corpo a corpo), cd 0,75, radius 46 (58), arc 1,6 (2,0), knock 30, `crit: 0.10`, `critVsPoison: 0.15`, `poison: 1`, `rapid: 2`, `rapidGap: 0.08`, `side: 0.5`, escada nova `cross` (+40 % dano / +25 % alcance / +10 % de crítico / −25 % recarga e +30 % dano) → o harness não conta `rapid` e mostra 21,3 (0,65) / 63 (0,41 ▼) / 100 (0,33 ▼). Contando os 2 cortes: ~1,29 / 0,83 / 0,66, mais o crítico e o X voador (+25–35 % em grupo). Falso alarme, como o Ataque Ala.
      `desc`: «Dos tajos venenosos en forma de X. Más probabilidad de golpe crítico contra enemigos envenenados.»
      Custo: reusa `melee()` com `rapid`/`side` (genérico, `combat.js:510–519`). `critVsPoison`: uma linha no cálculo de crítico do `hit` (`combat.js:2032`) lendo "envenenado ou não". `crossFly` em `combat-poison.js`: projétil com `pierce: 999` e `tick` (como o Ciclón de Hojas). Escada `cross`. `FX.poisonX` em `vfx-poison.js`.
      Riscos: pode parecer o Ataque Ala; a diferença está no X (os dois cortes se cruzam no mesmo ponto, em vez de um de cada lado) e na cor. Conferir no preview. Fantasma: os dois cortes e o X voador sem dano.
  B: **`kind: 'meteor'`, «Lanza Mugre» (Gunk Shot).** Um monte de lixo arremessado em arco sobre o alvo; físico e pesado. Bom papel (artilharia física), mas Fuerza Lunar acabou de ocupar esse espaço e a cara de "lixo" é difícil de ler em pixel.
  C: **`kind: 'spin'`, «Giro Mortal» (Mortal Spin).** Gira envenenando tudo em volta. Repete o papel da Onda Tóxica.

---

## Melhoria nova (opcional): `syn_toxin` «Virulencia»

Como Planta (`syn_multi`), Voador (`syn_vortex`) e Fada (`syn_meteor`) ganharam uma melhoria de sinergia, Veneno pode ganhar a sua, ligada à tag `contagion` que já existe e que nenhuma melhoria da partida usa:
- **«Virulencia»**: «Tus ataques que envenenan o queman aplican +1 acumulación por golpe.» (`affects: ['contagion']`, max 2, `noTier`.)
- Por que assim: é **seguro no cooperativo** (só muda o número que vai em `applyPoison`/`applyBurn`, que já é enviado pela rede). Mexer no teto de 8 ou na duração não seria: o host aplicaria a regra do próprio jogador.
- Serve também Fogo (queimadura), o que ajuda Rueda Fuego e os outros golpes de queimadura.
- Custo: entrada em `STATS` do `levelup.js`, `pl.toxAdd` somado em `hit()` e no acerto de projétil (`combat.js:2075–2076` e `2224–2225`), `NEED_NAME.syn_toxin`.
- Se o dono não quiser melhoria nova: Carga Tóxica evolui com `atk`.

---

## Tabela-resumo do tipo

Score do harness e, entre parênteses, a razão sobre a mediana global de hoje (nv1 33,0 · nv5 152,2 · evo 304,5). Faixa aceita: 0,6–1,6×. "Proposta" = números da alternativa recomendada, rodados no modelo do harness (cópia do script com o catálogo de Veneno e as escadas novas trocados, no rascunho, não gravada no repo).

| id | modo | recomendada | hoje nv1 / nv5 / evo | proposta (harness) nv1 / nv5 / evo | estimativa com o que falta | não modelado |
|---|---|---|---|---|---|---|
| `sludge` | Func. + Bal. + Visual | A: gota que respinga, evo Bomba Lodo (explode e deixa poça) | 28 (0,86) / 232 (1,53) / 986 (**3,24**) | 28 (0,86) / 164 (1,08) / 247 (0,81) | – / ~1,6 / ~1,4–1,6 | respingo, explosão, poça, veneno |
| `poison-sting` | Func. + Bal. + Visual | A: procura quem não está envenenado, evo atravessa envenenados | 24 (0,71) / 193 (1,27) / 819 (**2,69**) | 24 (0,71) / 193 (1,27) / 386 (1,27) | igual + veneno espalhado | veneno, travessia grátis |
| `toxic` | Func. + Bal. + Visual | A: «Gravemente envenenado», evo nuvem de gás | 20 (0,61) / 55 (**0,36**) / 123 (0,40) | 27 (0,81) / 84 (0,55 ▼) / 161 (0,53) | veneno até ×1,8 em quem pisa | veneno, rampa, gás; conf. **baixa** |
| `toxic-spikes` | Func. + Bal. + Visual | A: tapete de púas à frente, evo púas saltam | 23 (0,71) / 69 (**0,46**) / 125 (0,41) | 8 (0,24 ▼) / 20 (0,13 ▼) / 33 (0,11 ▼)* | ~0,64 / 0,35–0,7 / +~40/s | pisadas repetidas; conf. **baixa**, medir jogando |
| `acid-spray` | Func. + Bal. + Visual + bug | A: «Corroído» (+50 % veneno), evo chuva ácida | 24 (0,73) / 57 (**0,38**) / 239 (0,78) | 27 (0,83) / 90 (0,59) / 313 (1,03) | +50 % no veneno de 6–8 inimigos | corrosão, chuva ácida |
| `venoshock` (novo) | Novo | A: `homing` ×1,6 contra envenenados, evo estouro | – | 23 (0,68) / 122 (0,80) / 274 (0,90) | ~1,09 / 1,28 / 1,44 | ×1,6, estouro |
| `sludge-wave` (novo) | Novo | A: `pulse` de lodo, evo fosso de poças | – | 34 (1,04) / 103 (0,68) / 175 (0,57) | + 2–3 acúmulos em até 12 | veneno, poças; teto de 12 alvos |
| `cross-poison` (novo) | Novo | A: `melee` 2 cortes em X, evo X voador | – | 21 (0,65) / 63 (0,41 ▼) / 100 (0,33 ▼)* | ~1,29 / 0,83 / 0,66 + X voador | `rapid`, crítico, X voador |
| `acid-armor` / `coil` | Visual | manter; só forma no `MOVE` | buff | buff | – | – |

\* Falsos alarmes do modelo: a mina é contada como 1 explosão (as púas ficam e são pisadas várias vezes) e o `rapid` não entra (como Ataque Ala e Carantoña).

Depois da reforma, o tipo passa de 5 para 8 golpes de dano com papéis distintos: projétil que respinga (inicial), ferrão que distribui, rastro que piora o veneno, tapete à frente, gota que corrói, esfera que cobra o veneno, onda em área e corte físico em X. **Nenhum `kind` novo.** O fio é o veneno: uns aplicam, uns espalham, uns aproveitam, e o teto de 8 deixa de ser desperdício.

**Arquivos que a implementação tocaria** (para o dono dimensionar): `js/data/moves/poison.js` (dados, `evo`, `evoMods`, 3 novos), `js/data/moves.js` (escadas `sludge`, `caltrop`, `acid`, `sludgewave`, `cross`; `NEED_NAME.syn_toxin`), `js/systems/combat-poison.js` (**novo**, sem migração), ganchos pequenos no `combat.js` (mira do `seekClean`, acerto de projétil para `splat`/`sludgeBomb`/`venomPierce`/`venom`/`corrode`, `patch` para `badPoison`/`gasCloud`, `mine` para `carpet`/`spikeJump`, `rebound` para a gota ácida, fim do `pulse` para `moat`, crítico no `hit`, `pl.toxAdd`), `js/entities/enemy.js` (estados `badPoison` e `corrodeT` no tique de veneno), `js/net/coop.js` (2 linhas de relay), `js/systems/levelup.js` (`syn_toxin`), `js/entities/vfx-poison.js` (**novo**), `vfx.js` (`MOVE` e paleta `acid`), `dev.html` e `tools/veneno-ataques-preview.html` (**novo**), e no fechamento `lang-pt.js`, `lang-en.js`, `lang-updates.js`, `changelog.js`. À parte: `count: 1` em `electro-ball`, `mirror-shot`, `power-gem` (bug do `bounce`).

---

## Decisões do dono

1. **Aprovar cada uma das 8 fichas** (ou trocar de alternativa). As recomendadas são todas A. Buffs: manter, só visual.
2. **Bug do `bounce`** (`acid-spray`, `electro-ball`, `mirror-shot`, `power-gem` não ganham o projétil do nv5): corrigir os quatro agora (`count: 1`), mesmo fora da reforma de Veneno?
3. **Dois estados novos no inimigo** («Gravemente envenenado» e «Corroído»), com 2 linhas de relay no `coop.js`. Aceitar, com teto de ×2,5 no veneno somado? Sem o `coop.js`, os dois só funcionam para o host.
4. **Púas Tóxicas**: tapete que fica (A, número só sai jogando) ou mina que satura em 8 acúmulos (B, previsível)?
5. **Melhoria nova `syn_toxin` «Virulencia»** (+1 acúmulo por golpe em veneno e queimadura, também ajuda Fogo): sim, ou Carga Tóxica evolui com «Potencia»?
6. **Terceiro golpe novo**: corte físico em X (Veneno X) ou artilharia física (Lanza Mugre)?
7. **Evoluções da tabela `evo`**: hoje `sludge → 'Bomba Lodo'`, `poison-sting → 'Puya Nociva'`, `toxic → 'Gas Venenoso'`, `toxic-spikes → 'Lanza Mugre'`, `acid-spray → 'Onda Tóxica'`. Não aparecem no jogo (o nome é fixo desde 18-11), e Onda Tóxica passa a ser golpe próprio. Proposta: igualar ao nome do próprio golpe, como em Fantasma, Voador e Fada (os nomes antigos ficam só no texto da evolução, ex.: «Bomba Lodo»).
8. **Condições de evolução**: Picotazo Veneno `spd` → `shots`; Tóxico `rgn` → `syn_aura`; Púas Tóxicas `rgn` → `syn_mine`; Bomba Ácida `rgn` → `cd`; novos: Carga Tóxica → `syn_toxin` (ou `atk`), Onda Tóxica → `area`, Veneno X → `atk`. A conquista «Maestro de movimientos» sobe +3 de meta, como nos outros tipos.
9. **Limite de poças**: com Tóxico, a poça da Bomba Lodo e o fosso da Onda Tóxica, o limite de 18 poças por jogador pode precisar subir. Aceitar ajustar na fase 4?
