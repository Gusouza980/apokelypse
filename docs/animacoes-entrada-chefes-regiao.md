# Animações de entrada — chefes finais de região

Guia para implementar ou alterar a **cinemática antes da luta** quando a run regional chega ao **15:00** e o jogador é levado à arena do chefe da região (Mewtwo, Lugia, Rayquaza, Arceus, Reshiram/Zekrom/Kyurem).

**Escopo:** só o sistema em `js/systems/region-boss.js`. Lendários de **fenda** usam `js/data/rift-bosses.js` + `js/systems/rift-boss.js` — ver [`docs/animacoes-entrada-lendarios-fenda.md`](animacoes-entrada-lendarios-fenda.md). A **Sentença de Arceus** ao minuto 30 (Difícil/Endless) é `js/systems/judgment.js`, arena `judgment` em `tiles.js` — outro fluxo.

---

## Fluxo (partida real)

```mermaid
sequenceDiagram
  participant T as tiers.js (finaleAt)
  participant RB as region-boss.js
  participant W as world.js
  participant G as game.js

  T->>RB: update — time >= 15:00 e authority()
  RB->>RB: start() / begin(cfg) — phase = 'cine', ct = 0
  loop cada frame enquanto cinematic
    G->>RB: cineTick(dt)
    G->>RB: drawOverlay (drawCine)
    Note over G: HUD oculto; skip Espaço/Enter/Escape se permitido
  end
  RB->>RB: ct >= T.END → fight() — spawn boss, phase = 'fight'
```

Disparo automático: `G.RegionBoss.update(dt, pl, time)` compara `time` com `G.Tiers.finaleAt()` (900 s nas dificuldades com região). O host chama `start()`; convidados recebem `['rb', cfg]` via cooperativo (`coop.js` / `watch.js`).

Ponto de entrada manual (dev): `G.RegionBoss.debugStart()` no console (precisa de `authority()` e run regional).

---

## Arquivos principais

| Papel | Arquivo | O que fazer aqui |
|-------|---------|------------------|
| **Ficha por geração** | `js/systems/region-boss.js` | `SPECS[gen]`: dex, clone, `arena`, `music`, `rage`, cores, `kit` (`mewtwo` \| `lugia` \| …). Quase toda a cine + luta (`drive`, fases, Unova/fusão). |
| **Região da run** | `js/data/regions.js` | Nome do chefe na UI (`boss`, `bossName`); `G.Regions.genOfRun()` escolhe qual `SPECS`. |
| **Quando disparar** | `js/data/tiers.js` | `finaleAt: 15 * 60` em Fácil/Normal/Difícil com região. Endless sem região = sem este chefe. |
| **Orquestração** | `js/game.js` | `cineTick` durante `cinematic`; `drawOverlay` / `drawAir`; HUD e input de skip; música `G.RegionBoss.music`. |
| **Terreno** | `js/world/tiles.js` + `js/world/world.js` | `ARENA_THEMES.mewtwo` \| `lugia` \| `stratos` \| `arceus` (layout `genesis`) \| `unova`… (paleta, `layout`, `lake`, `split`, `clear`). O layout decide parede/chão em `terrainRaw`. |
| **Arena no mapa** | `G.World.setArena` | Chamado em `port()` com `type: spec().arena`, raio `ARENA_R` (24 tiles). |
| **Entidade** | `js/entities/enemy.js` | `e.finale` → `G.RegionBoss.drive` / `clampHit` / `onDead` (não `bossMove` genérico). |
| **Cooperativo** | `js/net/coop.js`, `watch.js` | Eventos `'rb'` (begin), `'rk'` (skip), `'ru'` (cine de fusão Unova). |
| **Scripts no dev** | `dev.html` | `region-boss.js` após `regions.js` / `tiers.js`. |
| **Preview isolado** | `tools/arceus-origem-preview.html` (usa o `genesis-fx.js` de verdade), `tools/cresselia-intro-preview.html`, `tools/rayquaza-intro-preview.html`, `tools/unova-intro-preview.html` | Canvas com seek; espelham `T_*` após o bloco de teleporte (+3,5 s). Mewtwo e Lugia só têm página de instruções (`mewtwo-intro-preview.html`, `lugia-intro-preview.html`): a cena é procedural, teste na run. |

Não há arquivo de dados separado tipo `rift-bosses.js`: registro e lógica vivem no mesmo `region-boss.js`.

---

## Prólogo compartilhado (todas as regiões com cine)

Marcas comuns em `T_*` (e em `T_DEFAULT` de fallback):

| Marco | ~tempo | Efeito |
|-------|--------|--------|
| `TITLE` | 0,8 s | `G.Audio.sfx('toll')` |
| `FLASH` | 3,2 s | Clarão `G.Game.flash(spec().flash)` |
| `PORT` | 3,5 s | `port()`: limpa projéteis/inimigos, `G.World.setArena`, preload, **props de kit** (exército Kanto, trio Hoenn, cúpula Sinnoh, par Reshiram/Zekrom) |
| `DESC` | varia | Som `descend`; início do corpo específico do `kit` |
| `LAND` | varia | Pouso (FX `land` salvo Arceus/Summit/Sky em casos especiais) |
| `BACK` | varia | Câmera volta; fusão Unova usa outro ritmo |
| `END` | varia | `fight()` → spawn do chefe |

Antes de `PORT`: vinheta escura + título rotativo (`sp.title`) e lugar (`sp.place`, passar por `G.T` se virar chave i18n).

---

## Chefes com entrada hoje

| Gen | Chefe | Dex | Timeline | `arena` / lugar | Duração `T.END` (aprox.) | Notas da cine |
|-----|-------|-----|----------|-----------------|-------------------------|----------------|
| 1 | Mewtwo | 150 | `G.LabFX.M` (`js/systems/lab-fx.js`) | `mewtwo` (layout `lab`) — Laboratório da Ilha Nova | 21,2 s | **Roteiro «A Criação que se Libertou»**: luzes correm pelas 16 cápsulas e apagam; telas morrem juntas; luz de emergência roxa; porta se abre; Mewtwo flutua até a plataforma, cabos se erguem, 44 fragmentos se soltam das paredes e orbitam, cápsulas são drenadas; estende a mão, congela e empurra os fragmentos para as bordas; olhos, anéis do piso acendem, onda psíquica; tudo cai de uma vez; inclina a cabeça, câmera abre. Tudo é função do tempo local (pular = mudar `ct`). Piso/anteparo/cápsulas são desenhados por `G.LabFX` (hooks `drawFloor`, `drawables`, `drawLight` no `game.js`). Sem exército de Kanto. Clone na luta: dex 63. |
| 2 | Lugia | 249 | `G.SeaFX.M` (`js/systems/sea-fx.js`) | `lugia` (layout `sea`) — Santuário das Correntes (`lake: 3.6` = bacia central) | 28,6 s | **Roteiro «O mar perde o ritmo»**: tempestade já em curso, ondas batem na borda e invadem os sulcos; o som das ondas some (poças lisas, ondas congeladas), brilho azul corre pelos sulcos até o centro; sombra sob a água, mar gira em anéis luminosos, relâmpago revela forma alada; redemoinho na bacia e Lugia emerge, sobe e fica suspenso (chuva desviada); duas batidas de asas (rajada circular, lascas, nuvens se abrem), chamado, runas acendem uma a uma, mar volta ao compasso; última batida apaga as runas e deixa um arco azul. Tudo é função do tempo local (pular = mudar `ct`; asas em `ANIM_EV`). Mar em baixa resolução (`drawSea`), piso/runas/pilares por `G.SeaFX` (hooks `drawFloor`, `drawables`, `drawLight` genéricos em `region-boss.js` via `fxOf()`). Sem exército. Clone na luta: dex 177. |
| 3 | Rayquaza | 384 | `T_RAYQUAZA` | `rayquaza` — Pilar Celeste (split lava/água) | 13,7 s | **Groudon + Kyogre** em `TRIO_DEF` fogem após rugido (`T.FLEE`); raios procedurais (`spawnBolt`); céu escurece; descida do céu (`rayLiftNow`, `HOVER_LIFT`); frame de rugido travado em `ROAR_FRAME`; anéis `drawRoarRings`. Halloween skin no evento (`halloweenBoss`). |
| 4 | Arceus | 493 | `G.GenesisFX.M` (`js/systems/genesis-fx.js`) | `arceus` (layout `genesis`) — Círculo da Origem | 28,2 s | **Roteiro «O Primeiro Traço»**: plataforma pequena (8 tiles) num vazio; estrelas piscam e apagam; ponto dourado → oval que pulsa; linha dourada sobe até a borda e fecha o contorno; círculos, raios, dodecagrama e sol central de mapa celeste, constelações incompletas; faixas de cor, 6 mosaicos que "experimentam" uma textura e assentam em outra, 18 gemas dos tipos, horizonte; o oval abre em 4 segmentos e o Arceus surge em silhueta (contorno dourado), ganha cor, inclina a cabeça e as linhas giram até se alinhar; desce e, ao tocar o piso, onda de criação até 22,5 tiles (mosaicos B/C, anéis externos, contorno final) com um único impacto grave; câmera sobe (zoom 0,46), constelações viram símbolo azul-branco e se desfazem; oval se fecha, título. Tudo é função do tempo local. Piso em células (`compose`, janela da câmera; piso final em cache), vazio/estrelas/horizonte por `drawFloor`, Arceus+oval por `drawables`. Sem selvagens nem pedras. Clone na luta: dex 443. |
| 5 | Reshiram/Zekrom | 643/644 | `T_UNOVA` (+ `T_UNOVA_FUSE`) | `unova` — Torre Espiral (split fogo/elétrico) | 8,2 s entrada | Par lado a lado (`taoPair`); quatro golpes alternados (`HIT1`–`HIT4`); olhar + rugido duplo; `DESC` ignorado no relógio (99) — luta começa cedo. **Segunda cine:** ao cair um dragão, `beginFusion` → `T_UNOVA_FUSE` (~6,3 s): véu, Kyurem desce, absorve sobrevivente, morph White/Black, rugido. Evento de rede `'ru'`. Luta em duo até fusão. |

Helpers de ramificação: `hasArmy()`, `hasLake()`, `hasSky()`, `hasSummit()`, `hasTao()` mapeiam `spec().kit`.

`T_DEFAULT` existe para kits futuros sem timeline própria (7,8 s, sem corpo extra além do prólogo).

---

## Modelo interno da cinemática

- Estado: `phase` = `null` \| `'cine'` \| `'fight'`.
- Relógio: `ct` avança só em `cineTick` (não no timer da run — o relógio de 15:00 **já passou**; a arena usa `arenaT` na luta).
- `cfg` = `{ tx, ty }` tile da arena (aleatório longe do jogador em `start()`).
- `ported` / `landed` — teleporte e pouso FX disparados uma vez.
- `cineAnim` — `G.Sprites.Animator` do chefe durante a cine (escala 2 em Mewtwo, 1,5 Arceus).
- `center` — pixel do centro da arena após `port()`.
- `T` — objeto de marcos ativo (`T_MEWTWO`, …); trocado em `begin()` e de novo em `beginFusion`.
- Fim: `ct >= T.END` → `fight()` → `spawnBoss()` / `spawnDuo()` / `spawnFusion()`, `G.Spawner.say` (strings **espanhol** + `lang-pt.js`).

Transversal:

- **Skip:** `canSkip` se `save.stats.finale > 0` e `authority()`; `skip()` / tecla Espaço → `doSkip()` (teleporte quieto, `land`, `ct = T.BACK`). Sincroniza com `'rk'`.
- **Música:** getter `music` — silenciada até `T.LAND` (ou `T.WAVE` Arceus, `T.LOOK` Unova, ou fase fuse conforme `act`).
- **Câmera:** segue ponto suavizado (`cam`); zoom extra em Arceus entre `CAM` e `BACK`.
- **Cooperativo:** host decide `start` e spawn; `cineTick` roda em todos os clientes após `begin`.

Desenho: quase tudo em `drawCine` dentro de `drawOverlay` (mundo + HUD canvas transformados com `G.Camera.apply`). `drawAir` está vazio — efeitos aéreos vão no overlay. `drawables()` retorna `[]` de propósito.

---

## Onde criar cada “pedaço” da animação

1. **Nova região / chefe** — entrada em `SPECS[gen]` + ramo `has*()` se o `kit` for novo; timeline `T_NOVO` espelhando preview HTML (+3,5 s para `PORT`).
2. **Marcos** — `at(x)` em `cineTick` (`prev < x && ct >= x`); one-shots de som/FX nos cruzamentos.
3. **Props da cine** — arrays tipo `ARMY_DEF` / `spawnArmy()`; limpar em `clear*` no skip e no `fight()`.
4. **Desenho** — funções `draw*` chamadas de `drawCine` conforme `has*() && ported`; letterbox/vinheta no mesmo bloco.
5. **Tema visual** — `ARENA_THEMES` em `tiles.js` (e `arenaBiome` se precisar).
6. **Luta** — `drive(e)`, `startMewtwo` / `startLugia` / … (mesmo arquivo; fora do escopo da entrada, mas o spawn assume `phase === 'fight'`).
7. **Texto** — frase ES no código + tradução de frase inteira em `js/data/lang-pt.js`; changelog se visível ao jogador.
8. **Preview** — HTML em `tools/` com os mesmos `T_*` locais (tempo 0 = pós-teleporte, salvo documentar os 3,5 s iniciais à parte).

Skin Halloween: `halloweenBoss` para dex 150, 249, 384 quando `G.Season.on()`.

---

## Testar

1. Servidor: `bash tools/dev_server.sh` → `http://127.0.0.1:5599/dev.html?dev`
2. Run regional (Fácil/Normal/Difícil) com região desejada (`?dev` libera seleção).
3. Console: `G.RegionBoss.debugStart()` (pula espera do 15:00; só host/autoridade).
4. Já viu um chefe antes: Espaço/Enter/Escape ou toque na tela durante a cine para **pular** até o pouso.
5. Previews: abrir os HTML em `tools/*-intro-preview.html` (não vão no build de produção).

`G.RegionBoss.debugSeek(t)` congela a cine no tempo global `t` (`debugSeek(null)` solta); hoje serve bem ao Mewtwo.

Unova fusão: derrotar um dos dois dragões na fase 1 da luta para ver `T_UNOVA_FUSE`.

---

## Checklist — novo chefe de região

1. `js/data/regions.js` — `LIST[]` com `boss`, `bossName`, desbloqueio se nova gen.
2. `js/systems/region-boss.js` — `SPECS[gen]`, `T_*`, `has*()`, ramos em `cineTick` + `drawCine`, `begin()` escolhe timeline, `drive` / ataques por fase.
3. `js/world/tiles.js` — `ARENA_THEMES[arenaKey]` + entrada em `ARENA_TYPES` / nomes de bioma se necessário.
4. `js/entities/enemy.js` — só se o dex exigir caso especial em spawn remoto (`finale`).
5. `js/data/tiers.js` — `finaleAt` já cobre 15:00; confirmar que a dificuldade usa região.
6. `js/data/changelog.js` + `js/data/lang-pt.js` se mudança visível.
7. (Recomendado) `tools/<chefe>-intro-preview.html` com seek.

**Não** editar `index.html`; alterar `dev.html` e fontes, depois `node tools/build.js` no deploy.

---

## API pública (`G.RegionBoss`)

Export no fim de `region-boss.js`:

`reset`, `noteDmg`, `update`, `cineTick`, `skip`, `drive`, `clampHit`, `onDead`, `onEvent`, `drawOverlay`, `drawAir`, `drawables`, getters `active`, `cinematic`, `music`, `arenaT`, `bossName`, `summary`, `wasShiny`, `dressFinale`, `debugStart`.

Rede: tratar `onEvent` com `'rb'`, `'rk'`, `'ru'`.

Luta pós-intro: `update` em `phase === 'fight'`, `drive` por entidade `finale`, vitória em `onDead` / `winArmed`.