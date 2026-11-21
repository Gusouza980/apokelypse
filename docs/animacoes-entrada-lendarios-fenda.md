# Animações de entrada — lendários de fenda (grieta)

Guia para implementar ou alterar a **cinemática antes da luta** quando o jogador entra numa fenda contra um lendário com arena própria.

**Escopo:** só lendários cadastrados em `js/data/rift-bosses.js`. Os demais lendários de fenda **não** têm entrada customizada (spawn genérico). Chefe regional / Sentença de Arceus usam **`js/systems/region-boss.js`** — outro sistema.

---

## Fluxo (partida real)

```mermaid
sequenceDiagram
  participant R as rift.js
  participant RB as rift-boss.js
  participant G as game.js
  participant E as enemy.js

  R->>R: begin(cfg) — monta arena
  R->>RB: startIntro(arena) se G.RiftBosses.byDex(dex)
  R->>E: spawnLegend() — boss com riftCine se intro ativa
  loop cada frame enquanto intro
    R->>RB: updateIntro(dt)
    Note over R: arena.t NÃO avança (timer 150s congela)
    G->>RB: drawFloor / drawAir / drawOverlay
  end
  RB->>RB: intro.done → coloca boss no chão, phase fight
```

Ponto de entrada: `G.Rift.begin()` chama `G.RiftBoss.startIntro(arena)` quando existe ficha em `G.RiftBosses.byDex(cfg.dex)` (`js/systems/rift.js`, por volta da linha do `begin`).

---

## Arquivos principais

| Papel | Arquivo | O que fazer aqui |
|-------|---------|------------------|
| **Registro** | `js/data/rift-bosses.js` | `BY_DEX[dex]`: `arenaKey`, `intro: { dur ou parâmetros }`, ataques (luta, não a entrada). Sem linha aqui = **sem** cinemática. |
| **Lógica da entrada** | `js/systems/rift-boss.js` | Quase tudo: timelines (`MEW_T`, `CELEBI_T`, `ENTEI_T`, …), `startIntro`, `updateIntro`, `resetIntro`, posição do boss, FX, câmera, som ambiente, `holdsPlayer` / `quietEnter` / `musicOverride`. |
| **Orquestração da fenda** | `js/systems/rift.js` | `begin`, `spawnLegend`, `arenaTick` (pára o relógio durante `introActive()`), `debugArenaDex(dex)` para testar. |
| **Desenho na run** | `js/game.js` | Chama `G.RiftBoss.drawFloor`, `drawAir`, `drawOverlay` no pipeline do canvas. |
| **Terreno / props** | `js/world/tiles.js` | `ARENA_THEMES[arenaKey]` (paleta, `layout`, clima). |
| | `js/world/world.js` | Ramificações `th.layout === 'zapdos' \| 'articuno' \| 'mew' \| 'celebi' \| …` (água, pilares, cristais). Helpers expostos por `G.RiftBoss` (`pillarTiles`, `mewCrystals`, etc.). |
| **Entidade do boss** | `js/entities/enemy.js` | `riftBossDex` + `G.RiftBoss.drive` na luta; durante intro, `riftCine` e IA pausada se `introActive()`. |
| **VFX reutilizáveis** | módulo `G.VFX` | Raios, nevasca, meteoros, etc. — usados dentro de `drawAir` / `drawOverlay` em `rift-boss.js`. |
| **Áudio (entradas longas)** | `js/core/audio.js` | `articunoAir` (+ `articunoGust/Flap/Flash/Screech/Freeze/Chime/Call/Land/Drop`), `mewAir`, `celebiAir` (+ `celebiBird/Tick/Rewind/Shimmer/Portal/Out/Bloom/Era/Wave/Ring/Dust`), `enteiAir`, `kyogreAir` (+ `kyogreHush/Tremor/Glint/Column/Shadow/Splash/Emerge/Surge/Thunder/Pulse/Arch/Call`), `groudonAir` (+ `groudonPebble/Tremor/Crack/Shift/Flash/Rise/Debris/Stomp/Roar/Beam/Claw/Chunk/Breath/Wave/Drums`), `regirockAir` (+ `regirockSand/Roll/Glyph/Sweep/Rumble/Pebble/Grind/Fit/Open/Rise/Lock/Dot/Eyes/Swap/Stomp/Roar/Out/Dust/Step/Drums`), `regiceAir` (+ `regiceBreath/Crystal/Crack/Pulse/Shard/Quake/Slide/Glow/Sheen/Plates/Rise/Dot/Tinkle/Blink/Crystals/Frost/Chime/Lower/Start/Step`; sinos de vidro pelo helper `glass`), `registeelAir` (+ `registeelMark/Flow/Sink/Crack/Seam/Open/Quake/Rise/Glint/Clack/Land/Dot/Pulse/Flex/Gong/Rattle/Slide/Slam/Eyes/Out/Start/Step`; bronze e aço pelo helper `clank`), `zapdosAir` (+ `zapdosThunder/Crackle/Strike/Flap/Pass/Dive/Land/Screech/Call`), `latiAir` (+ `latiBell/Gondola/Orb/Reverse/Shadow/Reflect/Tilt/Emerge/Cry/Look/Gust/Streak/Fly/Brake/Approach/Touch/Glow/Orbit/Split/Cross/Grooves/Link/Lean/Tuck/Pulse/Ripple/Start`) — camadas procedural; `rift-boss.js` ajusta volumes ao longo de `intro.t`. Moltres/Articuno usam sobretudo `G.Audio.sfx('thunder')` e clima. |
| **Scripts no dev** | `dev.html` | `rift-bosses.js` antes de `rift-boss.js` (após `rift.js`). |
| **Preview isolado (só 3, o do Zapdos é da entrada antiga)** | `tools/zapdos-rift-preview.html`, `tools/moltres-rift-preview.html`, `tools/articuno-rift-preview.html` | Canvas + aba **Entrada** com seek; útil para iterar sem partida. Mew/Celebi/Entei/Raikou/Suicune ainda **sem** preview HTML dedicado — testar com `debugArenaDex`. |
| **Plano de referência** | `docs/plans/2026-11-14-zapdos-fenda-unica.md` | Arquitetura original do primeiro boss (Zapdos); padrão repetido nos outros. |

---

## Lendários com entrada hoje

| Dex | Nome | Timeline / constantes em `rift-boss.js` | `arenaKey` | Notas |
|-----|------|-------------------------------------------|------------|--------|
| 144 | Articuno | `ARTIC_T`, `articPose`, `updateArticunoIntro`, `drawArticunoFloor/Air/Overlay`, `articunoDrawables`; pixel art em `js/systems/articuno-fx.js` | `articuno` | "A Chegada da Nevasca" no Cume da Montanha Nevada: dia claro, vento com poeira e folhas secas, céu escurece e picos somem; flocos, nevasca em 3 camadas parallax e redemoinhos; piso único (`paintFloor`: frio, neve, película de gelo, onda de gelo que congela rachaduras/poças); clarão, silhueta, círculos, batidas varrem a neve, asas abertas, cristais/estilhaços, grito afasta a neve, pouso e cristais se fincam em moldura. `debugSeek(t)` funciona (t 0–40) |
| 145 | Zapdos | `ZAPDOS_T`, `zapdosPose`, `updateZapdosIntro`, `drawZapdosFloor/Air/Overlay`, `zapdosDrawables`; pixel art em `js/systems/zapdos-fx.js` | `zapdos` | "A Fúria da Tempestade" na Ilha do Trovão: plataforma de pedra com sulcos de relâmpagos antigos (`geo()` em `zapdos-fx.js`, os mesmos sulcos definem a zona da Alta Tensão), mar com cristas e rochedos, névoa, trovões, faíscas e rachaduras de luz nas nuvens, raio no mar e sombra da ave nas nuvens, entrada pela borda distante, volta pelo perímetro com rastro (cada batida corre pelos sulcos), subida, clarão, mergulho, onda elétrica que desenha o anel da arena, penas eriçadas, grito com colunas vibrando e raios no mar. Ave desenhada à mão em `drawAir` durante o voo e vira entidade normal no pouso. `debugSeek(t)` funciona (t 0–35,8) |
| 146 | Moltres | `MOLTRES_T`, `moltresPose`, `updateMoltresIntro`, `drawMoltresFloor/Air/Overlay`, `moltresDrawables`; pixel art em `js/systems/moltres-fx.js` | `moltres` | "A Chama da Ilha": rachaduras acendem uma a uma até o centro, coluna de fogo com silhueta, mergulho/voo rasante com cauda nas asas, rajada que inclina as chamas, pouso com anel de fogo, chamado com auréola de fumaça. Piso, colunas hexagonais, vulcão e auréola rasterizados uma vez (colisão da luta mantida: `moltresCell`). `debugSeek(t)` funciona (t 0–33,4) |
| 151 | Mew | `MEW_T`, `mewPose`, `mewCopies`, `mewOrbState`, `mewCrystalState`, `updateMewIntro`, `drawMewFloor/Air/Overlay`, `mewDrawables`; pixel art em `js/systems/mew-fx.js` | `mew` | "A Presença Impossível" no Santuário Psíquico: câmara circular escura, piso de placas em setores com linhas gravadas (medalhão com trevo) que acendem com a onda, cristais facetados (prop `mewcrystal` em `tiles.js`) e quatro blocos baixos com runas (`mewDrawables`; tiles forçados a piso em `world.js`). Som some e partículas param; ponto de luz vira esfera de vidro com silhueta e se fecha; Mew surge atrás do jogador de cabeça para baixo e é refletido nos cristais; voo (trajetória em `makePlan`) com rastro e cristais que piscam à passagem; três imagens repetem o gesto com atraso; onda de luz pelos sulcos, poeira que sobe, cristais vibram (`p.lean`); olhos abrem, arco da cauda, luz que se concentra e some. Iluminação por mapa de luz (`MewFX.drawLighting`). Piso, cristais e blocos continuam na luta. `debugSeek(t)` funciona (t 0–31,6) |
| 244 | Entei | `ENTEI_T`, `enteiPlan`, `updateEnteiIntro`, `drawEnteiFloor/Air/Overlay`, `enteiDrawables`; pixel art em `js/systems/entei-fx.js` | `entei` | "Imperador da Torre de Cristal": cores drenadas, batidas e brasas nas rachaduras, cristais acendem por dentro e mostram a silhueta, miragem de palácio, dois passos, dois rugidos, cristais se desfazem em brasas, agacha e bufa. `debugSeek(t)` funciona (t 0–27) |
| 243 | Raikou | `RAIKOU_T`, `raikouPlan`, `updateRaikouIntro`, `drawRaikouFloor/Air/Overlay`; pixel art em `js/systems/raikou-fx.js` | `raikou` | Escurece, vento, arcos pelos monólitos, raio, rugido com ondas de choque, corrida parcial com rastro. `debugSeek(t)` funciona (t 0–17,8) |
| 245 | Suicune | `SUICUNE_T`, `suicunePlan`, `updateSuicuneIntro`, `drawSuicuneFloor/Air/Overlay`; pixel art em `js/systems/suicune-fx.js` | `suicune` | Silêncio, vento frio e névoa; pontos de luz desenham trilha curva e a película de água a segue; Suicune surge na névoa, purifica uma mancha escura, salta ao centro, forma círculo de água, chama e a água evapora. Película/mancha/ondas são um passe por célula (`drawWater`); `debugSeek(t)` funciona (t 0–27) |
| 250 | Ho-Oh | `HOOH_T`, `hoohPose`, `hoohFeatherState`, `updateHoohIntro`, `drawHoohFloor/Air/Overlay`, `hoohDrawables`; pixel art em `js/systems/hooh-fx.js` | `hooh` | "O Guardião do Arco-Íris": tempestade com vento, folhas e trovão; vento para, pena iridescente cai girando e a onda dourada revela as cores do altar e dos prismas; nuvens (pixel, dither) se abrem, feixe de luz e arco-íris duplo; sombra cruza o arco, Ho-Oh voa com rastro de 7 fitas e plumas, desce, a rajada varre a névoa, pousa sobre a pena, chama; pena sobe em partículas. Ho-Oh é desenhado à mão em `drawAir` durante o voo (escala/silhueta) e vira entidade normal no pouso. `debugSeek(t)` funciona (t 0–31) |
| 382 | Kyogre | `KYOGRE_T`, `kyPose`, `kyState`, `kyRing/kyCenter/kyTide`, `updateKyogreIntro`, `drawKyogreFloor/Air/Overlay`, `kyogreDrawables`; pixel art em `js/systems/kyogre-fx.js` | `kyogre` | "O Despertar do Oceano" na Plataforma do Oceano: o mar para (`seaSpeed`), nuvens giram, tremor e sulcos azuis; coluna d'água além da borda, redemoinho de espuma horário, sombra enorme sob a plataforma (pedrinhas e gotas saltam); a coluna se abre (camadas de trás/frente com o corpo no meio, `drawColumn`) e Kyogre emerge com água escorrendo (`drawBody`, clip na linha d'água), cascata e anéis de impacto; encara sob relâmpagos, abre as nadadeiras (`Attack`), pulso, onda circular pelos quatro lados e película de maré que invade o piso deixando o centro seco (`drawFilm`); maré sincronizada com o brilho dos sulcos; chamado (blocos vibram, chuva inclina para fora), arco de onda que desaba em névoa, avança sobre a água rasa ao centro, último pulso e chamado. Sprite em escala 2× na entrada (volta ao normal ao pousar). Efeitos em massa usam `Batch` (um fill por cor). `debugSeek(t)` funciona (t 0–40) |
| 383 | Groudon | `GROUDON_T`, `gdPose`, `gdState`, `gdBands`, `gdSlab`, `updateGroudonIntro`, `drawGroudonFloor/Air/Overlay`, `groudonDrawables`; pixel art em `js/systems/groudon-fx.js` | `groudon` | "O Despertar da Terra" na Cratera do Despertar: placas de basalto (Voronoi) com rachaduras de lava fria, quatro dentes de pedra nas diagonais (`groudonPillars`, tiles forçados a piso em `world.js`), anel de rochas, montanhas e colunas de fumaça ao fundo (`bgSteps`, rasterizado em passos por `warmSteps`). Pedrinha rola ao centro, dois tremores (poeira nos dentes), rachaduras acendem em 6 faixas numa espiral rumo ao centro (`drawCracks`), calor distorce o ar (`drawHeat`, cópia de faixas da própria tela no overlay), quatro placas do centro se afastam (`drawHole`: lava por baixo + silhueta via callback `mid`), clarão, destroços lançados, Groudon sobe cortado pela linha do chão (`drawBody` com `wl`/`sil`/`under`), pisão com onda e fenda que fecha, rugido (pose `Charge` + `drawRoarWaves`), fumaça se desfaz, nuvens se abrem (`drawClouds`) num feixe (`drawBeam`) e a cor vira cobre; garra (`Attack`) abre fissura pelo anel (`drawClaw`, duas ramas que param antes do jogador), bloco cai de um dente (variante 1), braços abertos com brilho respirando, agacha, onda de calor final. Nuvens/feixe/poeira continuam na luta (mais leves após `FRAME`). `debugSeek(t)` funciona (t 0–37,4) |
| 377 | Regirock | `REGIROCK_T`, `rgState`, `rgSlab`, `rgCam`, `updateRegirockIntro`, `drawRegirockFloor/Air/Overlay`, `regirockDrawables`; pixel art em `js/systems/regirock-fx.js` | `regirock` | "O Guardião das Ruínas" na Câmara das Ruínas: sala circular de arenito sob o deserto (piso em três anéis de placas gastas, disco central com emblema de sete pontos = rosto do Regirock, glifos em braille entalhados, muro curvo ao norte com nichos e brechas, quatro colunas quebradas que servem de cobertura). Grão de areia rola até um glifo, o oposto responde e a luz corre pelo anel externo (`lightState`: tudo função de `t`); rumor atrás das paredes, pedrinhas dos nichos tremem e caem; o disco se desloca, pedras soltas rolam e se encaixam na fenda (cada encaixe pulsa as inscrições); o disco abre em seis cunhas (`drawHole`). **O corpo é montado em blocos**: `makeBody` corta o quadro Idle em 12 peças (espinhos, molas, punhos, pés, barriga, rosto, coroa, fragmento) lendo os píxeis do sprite; `pose` faz cada peça subir, pairar e encaixar (cronograma em `plan.asm`), inclinar a cabeça, trocar o fragmento do braço (uma pedra sai, outra entra), pisar, erguer os braços e dar o passo final. Pontos do rosto desenhados por cima (piscam esq→dir, depois todos juntos). Sem leitura de píxel (`getImageData` falha), `drawBody` não desenha e a luta segue normal. `debugSeek(t)` funciona (t 0–38,4) |
| 378 | Regice | `REGICE_T`, `rcState`, `rcCry`, `rcPlates`, `rcDots`, `rcCam`, `updateRegiceIntro`, `drawRegiceFloor/Air/Overlay`, `regiceDrawables`; pixel art em `js/systems/regice-fx.js` | `regice` | "O Silêncio Congelado" na Câmara Helada: caverna de gelo numa ilha remota (piso de placas Voronoi fosco/transparente, disco central de sete cunhas, muro de gelo com fresta para o mar cinzento, 12 cristais baixos, 7 lajes de braille cobertas de neve, 4 cristais grandes de cobertura = `regicePillars`). Respiração do jogador vira nuvem, flocos entram pela fresta e deslizam ao centro, cristais acendem um a um, o vento morre; linha de rachadura cresce do disco ao muro e forma sete pontas (`buildLines`, a luz corre por `drawLines`), fragmentos se soltam e caem (`drawShards`), tremor e a neve escorre revelando as inscrições (`drawPiles`); silhueta sob o gelo, brilho de cima para baixo, cunhas deslizam (`drawPlates`), névoa baixa (`drawMist`). Regice sobe clipado pela linha do chão (`drawBody` em fatias de píxel: cabeça que acena, braços que sobem), pontos do rosto como sinos, lascas escorrendo (`drawIceFall`), paira imóvel (quadro congelado), pulso azul, geada nas costuras (`drawFrost`), vento com flocos em órbita (`drawSwirl`), braços erguidos e cristais soando como taças. Os pontos ciano continuam por cima do sprite na luta (`drawDots`). `debugSeek(t)` funciona (t 0–40,8) |
| 379 | Registeel | `REGISTEEL_T`, `rsState`, `rsMarks`, `rsLevel`, `rsIris`, `rsDots`, `rsPose`, `rsCam`, `updateRegisteelIntro`, `drawRegisteelFloor/Air/Overlay`, `registeelDrawables`; pixel art em `js/systems/registeel-fx.js` | `registeel` | "O Despertar da Tumba" na Tumba do Despertar: câmara circular de aço e pedra de chumbo (piso em seis anéis de placas gastas com rebites, ferrugem e poeira; dois canais com 16 + 8 marcas geométricas e sulcos radiais, `geo()`; plataforma central = **íris de oito cunhas** sobre um poço, com colar de aço que esconde as cunhas quando deslizam; muro de pedra com oito placas aparafusadas desenhadas à parte, `drawPlaques`; quatro pedestais baixos de cobertura = `registeelPillars`). Feixe cinza do teto com poeira (`drawShaft`/`drawMotes`); som grave faz a poeira vibrar (`drawSpecks`) e a sucata deslizar (`drawScrap`); marcas acendem em sequência e a luz escorre pelos sulcos até a plataforma (`drawMarks`: tudo função de `t`, buckets por progresso); a plataforma afunda (`sink`), linha de luz racha o selo em oito costuras (`drawSeams`), a íris abre (`drawWedges`) sobre o poço com brilho verde (`drawPit`), tremor e anéis de poeira (`drawDustRing`). O corpo sobe clipado pela borda sul do poço (`wl`), reflexo desliza pelo metal (`sheen`), paira, a íris fecha sob ele e ele pousa (pulso `drawShock` pelas marcas). Pontos do rosto e das mãos são soquetes escuros no sprite e acendem em laranja por cima (`drawDots`, 13 pontos); braços giram em torno dos ombros (`armL/armR`) para esticar, erguer e bater; cabeça inclina (`headDx/headDy`). Placas do muro vibram e acendem no gongo. Marcas se apagam das bordas ao centro. Sem pontos extras na luta: o sprite já tem os seus. `debugSeek(t)` funciona (t 0–40,2) |
| 381 + 380 | Latios (lidera) e Latias (parceira) | `LATI_T`, `ltLatiosAt`, `ltLatiasAt`, `ltDot`, `ltPlanOf`, `ltState`, `ltCam`, `updateLatiIntro`, `drawLatiFloor/Air/Overlay`, `latiDrawables`; pixel art em `js/systems/lati-fx.js` (cenário) e `js/systems/lati-fx2.js` (silhuetas, fitas, véu, ondas) | `lati` | "Os Guardiões de Altomare" na Praça das Duas Correntes: **luta dupla** (os dois ao mesmo tempo, uma barra de vida cada, `bossId` + `bossId2`; Latias não entra no sorteio da fenda, vem junto com Latios; `rift-bosses.js` liga os dois por `partner`/`lead`). Praça circular de lajes em anéis com medalhão de losangos azuis e rosas, fonte baixa (pisável) com a esfera Soul Dew e quatro sulcos de água até o canal, canal anelar com duas pontes (E/O), calçada com 12 postes de lanterna e cordas de bandeirolas, fachadas coloridas ao norte (janelas que cintilam, campanário), telhados ao sul, céu coral e lilás; quatro bases de pedra com lanterna como cobertura (`latiPillars`). Tudo rasterizado uma vez (`floorSteps`, `bgSteps`, reflexo do canal) e o resto é função de `intro.t`. Gôndola que reduz a velocidade, esfera que pulsa, correnteza que inverte (`flow`), reflexos que se deformam (`distort`), sombra sem dono, Latias como reflexo (`silhouette` espelhada no clip da fonte) que emerge no ar, faixa azul no céu, Latios em espiral (`ltLatiosAt`, fita única `drawRibbon`) que freia, toque das asas (`drawContact`), órbita conjunta (véu rosado `drawVeil`), reflexo que vira dois pontos rosados (`ltDot`), correnteza de vento nos sulcos (`drawGrooveWind`), água azul+rosa unida, ilusões que tremulam (`drawIllusionDots`), último pulso e música. Os dois sprites são desenhados pelo próprio inimigo (`cineXform`/`jumpLift`); posições são funções puras de `t` (`ltApply` só as aplica). **Captura:** ao vencer, `rift.js` usa `capQueue` e tenta capturar cada um em sequência (Master Ball pergunta por cada um); só um ticket cai (`noTicket` na parceira). `debugSeek(t)` funciona (t 0–41,4) |
| 251 | Celebi | `CELEBI_T`, `celebiPose`, `updateCelebiIntro`, `drawCelebiFloor/Air/Overlay`, `celebiDrawables`; pixel art em `js/systems/celebi-fx.js` | `celebi` | "A Voz da Floresta": clareira de pedra antiga e seca, folha que cai e sobe ao contrário, vaga-lumes, distorção do ar e portal oval com floresta em parallax e folhas em órbita contrária; Celebi sai da luz, dá uma volta, solta uma semente que racha a pedra e dela nascem capim, flores, samambaias, trepadeiras e um broto dourado; a pedra aparece coberta de musgo por um instante (outra época); olhar, onda de luz, anel de folhas que se desfaz. Piso, musgo, floresta, pilares e sprites são feitos uma vez; resto é função de `intro.t`. Ao final ficam só flores/trepadeiras/musgo **visuais** (sem sólidos): os quatro pilares são a única cobertura. `debugSeek(t)` funciona (t 0–20) |

`startIntro` só aceita esses dex (guard clause no topo da função; Ho-Oh = 250; Zapdos = 145; Kyogre = 382; Groudon = 383; Regirock = 377; Regice = 378; Registeel = 379; Latios = 381, que traz Latias = 380). Para um novo lendário, **além** do registro em `rift-bosses.js`, é obrigatório acrescentar o dex nessa condição e implementar o ramo em `updateIntro` + desenho.

---

## Modelo interno da cinemática

- Estado global em `rift-boss.js`: variável `intro` = `{ dex, t, dur, done, fired, … }`.
- `intro.t` avança em `updateIntro(dt)`; espelhado em `arena.cineT`.
- `arena.cine` string opcional (`'zapdos'`, `'mew'`, `'entei'`, …) para outros subsistemas.
- Ao terminar (`intro.t >= intro.dur`): `intro.done = true`, boss teleportado (`placeIntroBoss` / variantes), mensagem via `G.Spawner.say`, combate segue com `G.RiftBoss.drive`.
- `resetIntro()` limpa estado ao sair da fenda — não vazar `intro` entre arenas.

Comportamentos transversais:

- **`holdsPlayer()`** — Mew, Celebi, Entei: jogador fica ancorado (`pl.cineAnim`) durante boa parte da entrada.
- **`quietEnter()`** — Celebi/Entei: sem flash/SFX de portal no `begin`.
- **`musicOverride()`** — silencia ou atrasa música até certo frame (`CELEBI_T.FRAME`, marca do Entei, etc.).
- Cooperativo: comentário no topo do arquivo — host dirige luta; intro roda em **todos** os clientes (`startIntro` não é só host).

---

## Onde criar cada “pedaço” da animação

1. **Timeline** — objeto `*_T` com tempos em segundos (ex.: `CELEBI_T.STARE`, `MEW_T.BUBBLE`). Dispare efeitos quando `intro.t` cruza cada marca; use `intro.fired[chave]` para one-shots.
2. **Movimento do Pokémon** — funções `place*Intro`, `birdAt`, offsets em `update*Intro`; sprites via `e.anim.loop('Idle'|'Charge'|…)` e `G.Sprites.preload` em `startIntro`.
3. **Partículas / céu** — `drawAir(ctx)` (meteoros, raios, motes) e `drawOverlay(ctx,w,h)` (vinheta, escurecimento, névoa).
4. **Chão / props temporários** — `drawFloor`, `tickAtmosphere` (gelo, lava, flores Celebi).
5. **Câmera** — `G.Camera.setZoom`, `kick`, offsets calculados a partir de `intro.t` (ver previews Articuno).
6. **Clima** — `G.Weather.force` em `startIntro` (Zapdos/Articuno) ou progressivo em `tickAtmosphere`.
7. **Texto pós pouso** — strings em **espanhol** no código (`'¡Zapdos ha descendido!'`) + tradução de frase inteira em `js/data/lang-pt.js` se for nova.

FX pesados devem preferir **`G.VFX.*`** já usados no mesmo arquivo (evitar duplicar desenho de raio/neve).

---

## Testar

1. Servidor: `bash tools/dev_server.sh` → `http://127.0.0.1:5599/dev.html?dev`
2. No console: `G.Rift.debugArenaDex(145)` (trocar dex).
3. Durante intro Celebi/Entei/Raikou/Suicune/Zapdos: `G.RiftBoss.debugSeek(segundos)` (Celebi: 0–20 s; Zapdos: 0–35,8 s; Articuno: 0–40 s; Kyogre: 0–40 s; Groudon: 0–37,4 s; Regirock: 0–38,4 s; Regice: 0–40,8 s; Registeel: 0–40,2 s; Latios/Latias: 0–41,4 s) (seek parcial). `G.RiftBoss.debugIntro()` devolve o estado da intro (plano, `t`).
4. Previews Kanto: abrir os HTML em `tools/*-rift-preview.html` (não vão para produção no build).

Timer da fenda: enquanto `G.RiftBoss.introActive()`, `arenaTick` retorna cedo — a cinemática **não** consome os 150 s.

---

## Checklist — novo lendário com entrada

1. `js/data/rift-bosses.js` — nova entrada `BY_DEX` com `arenaKey` e `intro`.
2. `js/world/tiles.js` — tema `ARENA_THEMES[arenaKey]` com `layout` único se precisar geometria fixa.
3. `js/world/world.js` — ramo `layout` (pilares, poças, etc.) + exports em `G.RiftBoss` se o layout for compartilhado.
4. `js/systems/rift-boss.js` — constantes de tempo, `startIntro` (dex na guard), `update*Intro`, `draw*`, e fim da intro (`placeIntroBoss` ou equivalente).
5. `js/systems/rift.js` — nada extra se já houver ficha em `RiftBosses` (spawn e `startIntro` são automáticos).
6. `js/data/changelog.js` + `js/data/lang-pt.js` se mudança visível ao jogador.
7. (Opcional) `tools/<nome>-rift-preview.html` com aba Entrada + seek, espelhando as constantes do JS.

**Não** editar `index.html`; alterações em `dev.html` e scripts fonte, depois `node tools/build.js` só no deploy.

---

## API pública (`G.RiftBoss`)

Export relevante para entrada (ver `return { … }` no fim de `rift-boss.js`):

`resetIntro`, `startIntro`, `introActive`, `updateIntro`, `tickAtmosphere`, `holdsPlayer`, `quietEnter`, `musicOverride`, `debugSeek`, `drawFloor`, `drawAir`, `drawOverlay`.

Luta pós-intro: `drive`, `tickVis`, `drawGround` — mesmo arquivo, outra seção.