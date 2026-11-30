# Suicune (dex 245) — fichas do chefe do evento "Charmander contra Suicune"

Pipeline `pokesurvivor-ataques`, modo **Novo** (kit de chefe `suicune-evt`, fora do catálogo de golpes). **Nada implementado**: o dono aprova cada ficha (aprovar, trocar de alternativa ou corrigir) antes de qualquer código. Molde: `docs/ataques/ficha-cresselia.md`. Plano: `docs/plans/2026-12-02-evento-charmander-suicune.md`.

Os nomes e a `desc` no jogo ficam em **espanhol** (chave i18n), com o PT-BR em `lang-pt.js`. O resto deste documento está em PT-BR.

**Só solo.** Como no evento da Cresselia, o cooperativo fica de fora: sem `ghost` e sem broadcast `hz`/`fxr`. O estado novo (listas locais) vive só no anfitrião.

**O harness `ataques_balance.js` não se aplica**, porque mede golpes do catálogo do jogador, não de chefe. O "número" de cada golpe é `pct` (% da vida máxima do jogador, travado em 12–32% por `pct()`, que já multiplica por `D.dmg`) ou `frac` de projétil. Todos os valores são ponto de partida, a calibrar jogando, sobre o `DIFF` (dmg 0,80 / 1 / 1,15; cd 1,20 / 1 / 0,88) e a tabela `LUG_FURY` (área ×1 / 1,25 / 1,5; velocidade ×1 / 1,35 / 1,8; projétil ×1 / 1,35 / 1,75; `plus` +0 / +2% / +4%).

---

## Fase 0: o que existe e o que falta

**Dá para reaproveitar:**
- `EVENT_SPECS` em `region-boss.js` e `bossKit: 'suicune-evt'` em `event-week.js` já existem. Falta `SPEC_SUICUNE_EVT` (dex 245), `hasSuicuneEvt()` e a entrada em `hasFury()`/`furyTab()`, nos mesmos pontos de contato de `hasMoon()`.
- Helpers do Lugia/Cresselia: `lugZone`, `lugBeam`, `lugShot`, `cShot`, `later`, `lead`, `holdCast`/`lugHold`, `bagPick`, `ringNet`, `healCeil`, `shuffle`. O padrão "lista própria no chefe + tick + desenho" (`e.shr`, `tickCresselia`) serve de molde para o que persiste (rastro de neve, buracos, círculos).
- Hazards: só `zone`, `beam` e `flood` (com `safe`).
- Fenda: `suicune-fx.js` (`drawRibbons`, `drawWindScreen`, `drawMist`, `drawMotes`, `drawAurora`, pilares, reflexo) e o áudio `suicuneAir/Chime/Step/Spread/Purify/Land/Drip`. Reaproveitar o que for independente do `plan` da fenda (conferir antes de codar) e copiar o resto, sem acoplar o evento à fenda.

**Não existe ainda:**
- Hazard persistente: resolvido com lista local, como `e.shr`.
- Efeito "recarga mais lenta" no jogador: `pl.dampMul` em `tickMove` (`combat.js`), a única mudança de combate do kit.
- Empurrão do jogador por golpe de chefe: não verificado. Sem ele, o vento fica com lentidão e rastro (pergunta 3).

**Portões de fase:** `hasFury()` usa 66,7% / 33,3%, como Lugia e Cresselia. O plano dizia 70/35, e o código aceita `e.gates` (pergunta 1).

**Contexto do jogador:** só o Charmander, que tem só fogo e normal, e o normal já leva −40%. Ele chega ao chefe espremido pela horda de Água/Terra/Pedra. Por isso o chefe aperta em **espaço e ritmo**, não em dano. As lentidões são curtas e sempre têm saída.

**Identidade:** a Cresselia trabalha com o lago (ricochete, ilhotas) e o ritmo (cura, prender). O Suicune é o chefe do **vento e do gelo**: o terreno **muda de estado** (liso, rachado, afundado), e o perigo vem de uma **direção** (rajadas, ondas que o pilar corta, feixes que o gelo espelha). A aurora é a assinatura visual e nunca é o único aviso.

---

## Entrada (~10 s, pulável)

Contrato igual ao do `cresselia-fx.js`, via `G.AuroraLakeFX`: `prepare · start · tick · camTarget · bars · drawFloor · drawables · drawLight · final · stop · marks · setLocal · pillars`. Tudo é função do tempo local `L`.

### A (recomendada): "A trilha do vento"
| L (s) | O que acontece |
|---|---|
| 0,0 | Corte a partir do teleporte. Neblina baixa cobre o lago, o céu quase sem aurora. Letterbox. |
| 0,5–2,2 | O vento norte varre a neblina (névoa e flocos correm de norte para sul). Áudio `suicuneAir` sobe. O lago aparece espelhado. |
| 1,8–4,2 | A aurora desce: as fitas do céu (verde, ciano, violeta) se esticam em colunas até o gelo. A câmera sobe um pouco e desce. |
| 4,2 | A coluna toca o gelo: flash curto, `Camera.kick(0.3)` e um estalo. |
| 4,2–5,8 | O gelo racha numa trilha sinuosa do aro norte até o centro, pintada célula a célula. |
| 5,0–7,2 | Suicune corre pela trilha e deixa ondas que congelam atrás (anéis de gelo, `suicuneStep`). A câmera acompanha de lado. |
| 7,2 | Para no centro: anel de gelo grande e `kick(0.5)`. |
| 7,4–8,6 | As fitas da crina abrem a aurora no céu e os 6 pilares de gelo cintilam. |
| 8,0–10,2 | Título **"SUICUNE · Encarnación del Viento del Norte"** (PT: "Encarnação do Vento Norte"). |
| 9,8 | `BACK`: a câmera volta ao jogador. |
| 10,6 | `END`: começa a luta. |

Para pular, `final()` põe `L = 99`. **Custo:** médio, ~400–500 linhas de FX.

### B: "A aurora cai"
Sem corrida: uma coluna de aurora cai no centro, o gelo racha em estrela e o Suicune emerge da luz (8 s). Barata, mas repete a Cresselia.

### C: "A volta no anel"
Suicune corre em círculo pelo anel e acende um pilar a cada passo. As fitas formam um domo de aurora e ele vai ao centro (10 s). A mais distinta, mas custa ~40% a mais de código (câmera orbitando).

---

## Arena: Lago da Aurora Congelada

- Mesma geometria da Cresselia: `ARENA_R = 24` tiles, caminhável até 22,5.
- **6 pilares de gelo 2×2 em anel** a ~11 tiles do centro, a cada 60°. Eles bloqueiam projétil, mas **não** feixes nem zonas: são **abrigo** na Oleada e **espelho** no Raio Aurora.
- **Placas do lago** para o Gelo Fino: grade lógica de ~5×5 tiles, cerca de 60 placas.
- **Paleta:** céu `#0a1230 → #1b2a5c`, neve `#cfe1f7 / #9db8da`, gelo `#6f93c4 / #8fb6e6`, aurora `#8fffc0` / `#8fe8ff` / `#b79aff`. Luminância média, gelo claro e fosco.
- **Desempenho** (regras do plano da Lua Nova §3): piso e rachaduras no bake; aurora num único overlay; até 24 partículas do pool, só com `fx ≥ 1`; sem `shadowBlur`, sem `filter` e sem gradiente por quadro.

---

## Rotação por fase

| Fase (vida) | Golpes | Ordem | Recarga base | Combo curto |
|---|---|---|---|---|
| 1 (100–66,7%) | `viento`, `aurora`, `oleada` | fixa: viento, aurora, viento, oleada | 2,5 s | não tem |
| 2 (66,7–33,3%) | + `hielo` | bolsa (`bagPick`), `hielo` abre a fase | 1,8 s | 35%: viento ou aurora curtos 0,9 s depois |
| 3 (33,3–0%) | + `purif` | bolsa, `purif` abre a fase e volta a cada ~4 golpes (mín. 14 s) | 1,35 s | 70%; `purif` e `oleada` não recebem combo |

`SUI_CD = [2.5, 1.8, 1.35]` e `e.finaleCd = SUI_CD[fury] * D.cd / FU.speed`.

---

## Ficha 1: Viento del Norte (`viento`), fase 1
**Identidade:** tira o controle do ritmo sem dano grande, porque o leque deixa um rastro de neve que lentifica.

- **A (recomendada): leque de rajadas e rastro de neve.**
  - 5 rajadas (7 a partir da fase 2) em leque de ~0,9 rad (1,2 rad a partir da fase 2), largas e lentas (`r` 11, `life` 2,4 s).
  - Cada rajada solta a cada 0,25 s um ponto de neve (`e.snow[]`, r 30, vida 3 s) que **só lentifica**, sem dano.
  - Aviso: `Charge` 0,6 s e uma linha tracejada branca de 0,3 s antes de cada rajada.
  - Dano: `frac` 0,09 / 0,10 / 0,11 por rajada.
  - Contrajogo: passar entre as rajadas, ficar atrás de um pilar ou evitar o rastro.
  - Fase 2: um segundo leque deslocado. Fase 3: um leque cruzado e rastro de 4 s com raio 36.
  - Custo: ~60 linhas.
- **B: a rajada empurra** o jogador 40–60 px. Depende de knockback de projétil e pode frustrar com o Charmander.
- **C: corrente de vento** contínua que reposiciona o jogador, sem dano. Fraca como ataque.

## Ficha 2: Rayo Aurora (`aurora`), fase 1
**Identidade:** é o feixe que bate num pilar e se parte em dois (o gelo vira prisma).

- **A: fita que gira**, uma varredura de 120°. Fácil de ler, mas repete a Cresselia.
- **B (recomendada): feixe prismático.**
  - Um `lugBeam` aponta para o pilar mais próximo do jogador (aviso 0,95 s). Ao detonar, saem **dois ramos** do pilar a ±0,6 rad (aviso 0,45 s).
  - Atrás do pilar, visto do Suicune, é seguro.
  - Visual: 3 faixas de cor e um padrão diferente por ramo (listrado, pontilhado, sólido), com contorno branco igual nos três.
  - Aviso: o pilar pisca, com anel no chão, 0,5 s antes.
  - Dano: `pct` 0,17 / 0,19 / 0,21.
  - Fase 2: 2 prismas em sequência, ramos a ±0,75 rad. Fase 3: 2 prismas simultâneos e um terceiro ramo reto.
  - Custo: ~50 linhas, mais `pillars()`.
- **C: cortina de colunas de luz** com um vão. Igual ao Lugia e à Cresselia.

## Ficha 3: Oleada Gélida (`oleada`), fase 1
**Identidade:** ocupa o mapa inteiro a partir do centro, e os pilares cortam a onda.

- **A (recomendada): onda de projéteis radiais com sombra de pilar.**
  - 40 projéteis em anel (56 na fase 3) saem do centro. Os pilares bloqueiam e deixam uma sombra segura atrás.
  - A frente da onda é um **arco branco contínuo**: onde ele está cortado fica a sombra.
  - Aviso: o gelo do centro brilha 0,8 s, e os projéteis ficam inofensivos nos primeiros 0,25 s.
  - Dano: `frac` 0,13 (0,15 na fase 3).
  - Fase 2: 2 ondas, a segunda 1,0 s depois e girada 4,5°. Fase 3: 56 projéteis, `fs` ×1,75 e um vão rotativo, para o jogador não decorar.
  - Custo: ~35 linhas (conferir o limite de `Projectiles`).
- **B: hazard `ring`** novo em `hazards.js`. Mais limpo, mas são ~50 linhas e broadcast.
- **C: parede de água reta**, como `lugWall`. Não usa os pilares.

## Ficha 4: Hielo Fino (`hielo`), entra na fase 2
**Identidade:** tira o chão.

- **A (recomendada): placas que racham e afundam em sequência.**
  - 14 placas (18 na fase 3) ao redor do jogador, 3 delas **embaixo** dele. Rachaduras dão 1,2 s de aviso, e as placas afundam uma a cada 0,15 s.
  - Na queda: `pct` 0,14 uma vez. A placa vira **buraco de água gelada** por 5 s (6 s na fase 3) que só lentifica. Depois recongela.
  - O gerador garante sempre um caminho de 3 tiles até a borda ou até um pilar.
  - Aviso visual: contorno branco e xadrez fino na placa em risco.
  - Fase 3: duas ondas, a segunda 1,5 s depois, perto de onde o jogador foi parar.
  - Custo: ~110 linhas (`e.holes[]`).
  - Regras de convivência: `hielo` não se encadeia com `viento` e apaga o rastro de neve.
- **B: gelo que desliza** (inércia). Mexe no movimento do jogador e é difícil de ler. Não recomendada.
- **C: estilhaços caindo**, sem buraco. Esvazia a identidade.

## Ficha 5: Purificación (`purif`), entra na fase 3
**Identidade:** é o golpe da história, em que o Suicune tenta **apagar a chama** do Charmander.

**Justiça:** silenciar o fogo por 2 s desarma o Charmander por completo (o normal já leva −40%) e, somado à cura do chefe, cria uma janela de impotência. **Não é justo.** Além disso, pediria um silêncio novo por chefe no `combat.js` e na interface.

- **A (recomendada): Círculos de Água Pura (Chama Abafada).**
  - 3 círculos perto do jogador (aviso 1,4 s, r ~2,6 tiles) persistem por 6 s (`e.pure[]`).
  - Dentro de um círculo, **as recargas correm à metade** (`pl.dampMul = 0.5`), sem silêncio, com 0,6 s de resíduo ao sair.
  - O Suicune cura 0,7% da vida máxima por segundo por círculo em que o jogador está, com teto de 4% por uso, nunca passando de `healCeil` e nunca durante `barrierT`.
  - Quem fica fora não perde nada.
  - Visual: disco tracejado branco com gotas subindo, e a chama do jogador encolhe enquanto ele está dentro. Fala: "Voy a apagar tu llama".
  - Custo: ~80 linhas, mais 1–3 linhas em `combat.js`.
- **B: silêncio curto de fogo**, 0,8 s, com 10 s de recarga do efeito e sem cura. Ainda pede silêncio novo por chefe.
- **C: Fonte de Pureza.** Repete a Dança Lunar. Não recomendada.

---

## Fúrias
- **Fase 2:** área ×1,25, avisos mais curtos, projétil ×1,35, +2% e `barrierT = 4`. Fala "El viento se vuelve hielo", e `hielo` abre a fase.
- **Fase 3:** área ×1,5, avisos ×1,8 mais rápidos (mín. 0,32 s), projétil ×1,75 e +4%. Música de fúria. As fitas da crina brilham mais, e a fase **cruza duas versões do mesmo golpe**.

## Acessibilidade
A aurora é decoração e nunca a única informação. Todo aviso tem contorno branco e um padrão próprio (sólido, listrado, pontilhado, xadrez), cada golpe tem som próprio, e com `fx = 0` não há partículas nem aurora animada.

## Tabela-resumo
| Golpe | Entra | Recomendada | Dano F1/F2/F3 | Código | Estado novo |
|---|---|---|---|---|---|
| `viento` | 1 | A, leque + neve | frac 0,09/0,10/0,11 | ~60 linhas | `e.snow[]` |
| `aurora` | 1 | B, prisma no pilar | pct 0,17/0,19/0,21 | ~50 linhas | — |
| `oleada` | 1 | A, onda radial + sombra | frac 0,13/0,14/0,15 | ~35 linhas | — |
| `hielo` | 2 | A, placas que afundam | pct 0,14 + lentidão | ~110 linhas | `e.holes[]` |
| `purif` | 3 | A, Chama Abafada | 0 (cura ≤4%) | ~80 linhas + `combat.js` | `e.pure[]`, `pl.dampMul` |

Ordem de implementação: 1) arena, entrada e os três golpes da fase 1; 2) `hielo`; 3) `purif`.

## Perguntas para o dono
1. Portões de fase em 66,7/33,3 (padrão) ou 70/35?
2. Purificação na versão A (recarga à metade, sem silêncio) ou na B (silêncio de 0,8 s)?
3. O vento empurra o jogador ou fica só lentidão e rastro?
4. Raio Aurora prismático (divide no pilar) ou varredura como a da Cresselia?
5. Entrada A (trilha do vento) ou C (volta no anel, mais cara)?
6. Música: `lugia`/`lugiaRage`, como a Cresselia, ou a do Suicune da fenda?
7. 6 pilares 2×2 a ~11 tiles: está bom?

## Arquivos a criar ou mexer
- `js/systems/aurora-lake-fx.js` → `G.AuroraLakeFX` (molde `cresselia-fx.js`). Inclui `pillars()`, `plates()` e o desenho de buracos, neve e círculos.
- `js/systems/region-boss.js`:
  - `SPEC_SUICUNE_EVT`, `hasSuicuneEvt()`, entrada em `hasFury()`/`furyTab()`.
  - Constantes `SUI_CD`, `PURE`, `HIELO`.
  - Funções `suiViento`, `suiAurora`, `suiOleada`, `suiHielo`, `suiPurif`, `startSuicuneEvt`, `tickSuicuneEvt`.
- `js/systems/combat.js`: só `pl.dampMul` em `tickMove`.
- `tools/aurora-lake-preview.html`: preview com `debugSeek` e botões por golpe.
- Falas e nomes em `lang-pt.js` (frase inteira) e changelog quando for publicar.
