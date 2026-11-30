# Evento semanal — Charmander contra Suicune (skin Aurora Boreal)

## Contexto
O evento do Koffing (Cresselia, skin Tóxico Aurora) acabou em 29/11. O próximo evento dá como prêmio a skin shiny **Aurora Boreal** (`gelo-aurora`) da linha do Charmander, já desenhada em `tools/charmander_gelo_linha.py` (4, 5, 6 e Mega Charizard X). A run segue o modelo do Koffing: só o Charmander, inimigos com vantagem contra fogo, boss lendário com vantagem (Suicune, o "Pokémon Aurora") e mapa inteiro tematizado, como o Vale da Lua Nova.

Decisões do dono: **Suicune** · mapa **Tundra da Aurora** · arena, entrada e kit **novos** (como a Cresselia) · **seg 30/11 (antecipado pelo dono) a dom 06/12, 23:59 (Brasília)**.

Hoje o evento está todo fixo no Koffing: constantes em `js/data/event-week.js`, regras e textos em `js/ui/menu.js:133-170`, `combat.js:263` (veneno/normal), `region-boss.js:118` (sempre `SPEC_CRESSELIA`), `moon-valley.js` (liga em qualquer run de evento). O primeiro passo é deixar isso dirigido por dados.

## Regras da run (espelho do Koffing)
- Normal, solo, só **Charmander** (dex 4; da coleção ou emprestado nível 1), melhorias de Pokémon sem efeito, região **Johto** (casa do Suicune; `REGION` = índice de Johto em `G.Regions`), boss aos **10:00**.
- Só nascem inimigos de **Água, Terra ou Pedra** (os ×2 contra fogo em `js/data/types.js`). Duplos como Swinub/Piloswine, Lapras, Dewgong e Quagsire entram e dão o clima de tundra. O fallback "todas as gerações" de `enemies.js:138` já existe.
- Inimigos recebem **−40% de dano de fogo**. Ataques **normais** do jogador **−40%** (Arranhão e cia.; mesma regra do Koffing).
- A primeira vitória dá **Charmander shiny + skin `gelo-aurora`** (para a linha toda). Vitórias seguintes não dão prêmio.

## Fases
| Fase | O que | Arquivos | Depende |
|---|---|---|---|
| A | Generalizar o evento: `EVENTS` em `event-week.js` (id, dex, boss, região, finale, skin, `weakTypes`, `resistType`/`resistMul`, `normalMul`, textos, `biome`, `bossSpec`, datas). O ativo é o da data atual; no `?dev` é o mais novo (ou `?event=<id>`). A API pública fica igual (`ID`, `DEX`, `BOSS`, `allows`, `reward`…) e ganha `cfg()`. `poisonMul` vira `typeMul(type, e)` em `combat.js`. O menu lê regras e textos do config. Os dados do Koffing ficam como histórico (datas passadas). | `js/data/event-week.js`, `js/systems/combat.js`, `js/ui/menu.js`, `js/data/tiers.js` | — |
| B | Integrar a skin: copiar folhas para `assets/pokemon/{4,5,6}/gelo-aurora/s/` e `assets/pokemon/6/gelo-aurora/mega/s/` (`--apply` no script). Entrada em `SHINY_VARIANTS` (`js/data/skins.js`) com `how: { via: 'event', id: 'charmander-suicune' }` e `colors` de fogo em paleta aurora (os ataques de fogo saem verde→violeta). **Mega + skin**: hoje `form` é `'mega'` **ou** skin (`js/core/sprites.js:22,201,309`). Adicionar a forma combinada (`<skin>/mega/`) quando o jogador tem a skin e megaevolui, com fallback para a mega shiny normal se a folha faltar. | `tools/charmander_gelo_linha.py`, `js/data/skins.js`, `js/core/sprites.js`, `js/entities/player.js` (refreshMega) | — |
| C | Bioma **Tundra da Aurora**: novo bioma em `tiles.js` (como `MOON`, `tiles.js:297-301`) e módulo `js/world/aurora-tundra.js` (`G.AuroraTundra`) no padrão de `moon-valley.js`: atlas PNG pequeno (`tools/make_tundra_atlas.py` → `assets/cenario/tundra-aurora.png`) com fallback pintado. Ligado só por `cfg().biome`. `MoonValley.on()` passa a checar o id do Koffing. | `js/world/tiles.js`, `js/world/aurora-tundra.js` (novo), `js/world/moon-valley.js`, `js/game.js:158,200,1264,1538`, `js/systems/weather.js:97`, `dev.html` | A |
| D | Arena **Lago da Aurora Congelada** e entrada do Suicune do evento (cine ~10 s, pulável), em `js/systems/aurora-lake-fx.js` (`G.AuroraLakeFX`, no molde de `cresselia-fx.js`). Em `region-boss.js`, o spec vem do config do evento (`SPEC_SUICUNE_EVT`: dex 245, `arena: 'aurora-lake'`, `kit: 'suicune-evt'`). `ARENA_THEMES` ganha a paleta que fecha com a tundra. | `js/systems/aurora-lake-fx.js` (novo), `js/systems/region-boss.js`, `js/world/tiles.js` | A (contrato) |
| E | Kit do Suicune (3 fases: 100–70 / 70–35 / 35–0%). Pipeline da skill `pokesurvivor-ataques`: **ficha `docs/ataques/ficha-suicune-evento.md` aprovada pelo dono antes de codar**. | `region-boss.js` (bloco do kit, como `tickCresselia`/`startCresselia`) | D |
| F | Fechamento: changelog ES/EN + frase inteira em `lang-pt.js`, textos novos do menu em PT-BR, `docs/plans/2026-12-02-evento-charmander-suicune.md`, build. Discord e deploy só quando o dono pedir (título dele). | `js/data/changelog.js`, `js/data/lang-pt.js` | A–E |

A e B são independentes e rápidas. C e D+E são a maior parte do trabalho e podem rodar em paralelo depois de A.

## Direção de arte (ficha do dono na fase C/D, com 2–3 opções de paleta, como no Koffing)
**Tundra da Aurora (mapa):** taiga nevada à noite. Chão de neve azulada com estampas de pegadas, placas de gelo e capim congelado. Penhascos de gelo azul com topo de neve. Lago congelado (mantém a regra de água, que deixa lento). Pinheiros nevados (4 silhuetas). Menir de gelo que racha (2 estados). Capim com geada (2 quadros). Ambiente: overlay de aurora verde→violeta pré-renderizado (reusar a técnica do `moon-valley.js`) e até 24 flocos de neve, só com `fx ≥ 1`. Paleta que deixa Água/Terra/Pedra e as chamas aurora legíveis.

**Lago da Aurora Congelada (arena):** lago congelado espelhado sob a aurora, pilares de gelo em anel e névoa baixa. **Entrada:** o vento norte apaga a neblina, a aurora desce do céu até o gelo, o gelo racha numa trilha, Suicune corre sobre a trilha deixando ondas que congelam, para no centro, as fitas da crina abrem a aurora no céu, título "SUICUNE · Encarnação do Vento Norte" e começa a luta.

**Kit (proposta; vira ficha):**
1. **Vento Norte**: leque de rajadas que empurram e deixam rastro de neve (lentidão).
2. **Raio Aurora**: feixe-fita que varre o lago em arco, com aviso no chão.
3. **Surfe Gélido**: onda circular a partir do centro; os pilares de gelo servem de abrigo.
4. **Gelo Fino** (fase 2): placas do lago racham e afundam em sequência (zonas que somem por alguns segundos).
5. **Purificação** (fase 3): círculos de água pura que **apagam a chama** de quem fica dentro (ataques de fogo silenciados por 2 s); Suicune se cura um pouco se o jogador não sair.

## Reuso
- `G.WeekEvent` (contrato `run.event`, `take()`, `reward()`), `G.Tiers.begin` (`tiers.js:157-176`), Charmander forçado e prêmio (`game.js:130-132,452`), filtro de elenco `enemies.js:129-140`, perks vazios (`run-ally.js:26`, `starters.js:66,74`).
- `moon-valley.js` (atlas + fallback + overlay de aurora + `World.warm`), `cresselia-fx.js` e `region-boss.js` (marcas de tempo, `drawCine`, `debugSeek`), sprites e áudio do Suicune de fenda (`rift-boss.js:14,431`, `G.Audio.suicuneAir`).
- Orçamento de desempenho: `docs/plans/2026-11-25-cenario-evento-lua-nova.md` §3 e §7 (aceite: `profMap` ≤ base + 0,3 ms, bake ≤ 4 ms por chunk, nenhum `drawImage` por quadro a mais além do overlay).

## Estado (2026-11-30)
- **Feito:** A (evento dirigido por dados, `EVENTS` em `event-week.js`; Magcargo e outros de fogo fora por `banTypes`), B (skin `gelo-aurora` em 4/5/6 e Mega X, cor aurora no fogo também na forma Mega), C (bioma `TUNDRA` em `tiles.js`, `js/world/aurora-tundra.js`, atlas `assets/cenario/tundra-aurora.png` por `tools/make_tundra_atlas.py`), D/E (`js/systems/aurora-lake-fx.js`, kit `suicune-evt` em `region-boss.js`, `pl.dampMul` em `combat.js`; ficha aprovada em `docs/ataques/ficha-suicune-evento.md`), F (changelog 2026-11-30 ES/EN + PT-BR, build).
- **Verificado no navegador:** faixa e regras em PT-BR; run com Charmander, Johto, elenco Água/Terra/Pedra; tundra com bake igual à base (~1,9 ms por chunk); entrada e luta do Suicune; vitória dá Charmander shiny + skin para 4/5/6; evento do Koffing intacto via `?event=koffing-cresselia`.
- **Falta:** calibrar dano/ritmo do Suicune jogando de verdade; medir FPS da arena num navegador sem estrangulamento; Discord (título do dono) e deploy só quando o dono pedir.
