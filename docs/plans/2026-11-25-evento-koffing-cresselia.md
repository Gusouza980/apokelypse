# Evento semanal — Koffing contra Cresselia (skin Tóxico Aurora)

Ativo de 2026-11-25 até domingo 2026-11-29, 23:59 (horário de Brasília). Vencer a run dá a skin `toxico-aurora` (Koffing e Weezing). A skin e o sistema de variantes shiny já existem (`js/data/skins.js`, `how: { via: 'dev' }` passa a `{ via: 'event' }`).

## A corrida
- Run do tipo **Normal**, só com **Koffing** (dex 109), região fixa. O jefe aparece aos **10:00** (`finaleAt = 600`) em vez de 15:00. Vitória = derrotar a Cresselia.
- **Só nascem inimigos que vencem veneno**: tipo Terra ou Psíquico (únicos dois com ×2 contra veneno em `types.js`). Todos recebem **−40% de dano de veneno** (multiplicador ×0,6 no dano de tipo veneno que levam).
- Seus ataques de tipo **normal** causam **−40%** de dano na run (`WeekEvent.normalMul`, aplicado em `combat.js typeK`).
- **Melhorias de Pokémon sem efeito** na run (perks vazios em `game.js` e `run-ally.js`; movimento inicial das melhorias ignorado em `starters.js`).
- Entrada: faixa do evento no menu (como `menu-event` de Halloween) com texto, tempo restante e botão **Jogar**. Fora da data, a faixa some e a run não abre.
- Primeira vitória concede a skin e mostra a tela de prêmio. Vitórias seguintes: sem prêmio novo.
- Primeira versão **só solo** (cooperativo fora; ver pergunta 3).

## Cresselia (dex 488) — identidade
Pokémon Lunar, guardiã dos sonhos: suas asas deixam um véu de luz que espanta pesadelos. A história do evento: a fumaça do Koffing virou miasma de pesadelo (a Aurora) e ela vem purificar. Isso amarra o prêmio: a Aurora que ela "vence" é a que você carrega.

**Arena — Lago da Lua Nova.** Lago espelhado em plena noite, lua crescente enorme refletida, aurora lenta no céu, ilhotas de pedra com cristais lunares, lírios luminosos na água, névoa baixa. Paleta azul-noite, violeta e ciano-menta, com rosa/verde só nas faixas da aurora.

**Entrada (cine ~10 s, pulável).** Teleporte do grupo → céu escuro, a lua "se parte" ao meio → uma única pluma desce e toca a água fazendo ondas → o lago acende, o reflexo da lua se junta e sobe → Cresselia emerge do reflexo, as asas abrem faixas de aurora pelo céu → título "CRESSELIA · Guardiã dos Sonhos" → luta. Mesma estrutura de `region-boss.js` (marcas de tempo + `drawCine`).

**Kit (3 fases, 100–70 / 70–35 / 35–0 %) — proposta, vira ficha por ataque para você aprovar:**
1. **Corte Lunar** — meias-luas que giram em leque e ricocheteiam no borda do lago.
2. **Raio de Aurora** — feixe de fita colorida que varre o lago em arco, com aviso no chão.
3. **Dança Lunar** — círculos de luar caem no chão; ficar dentro cura a Cresselia e prende o jogador (sair rápido).
4. **Sonho Pesado** (fase 2) — nuvens de sonho lentas que perseguem; quem toca fica lento.
5. **Lua Cheia** (fase 3) — o lago inunda e só ilhotas de pedra são seguras, enquanto a lua cresce acima.

## Fases de trabalho
| Fase | O que | Arquivos principais | Depende de |
|---|---|---|---|
| A | Evento: janela de datas, faixa no menu, flag de run (`run.event`), região, trava no Koffing, `finaleAt` 600 | `js/data/event-week.js` (novo), `menu.js`, `tiers.js`, `game.js` | — |
| B | Elenco só Terra/Psíquico + −40% de veneno nos inimigos | `spawner.js`, `spawn-theme.js` ou `enemy`/`combat-poison.js` | A |
| C | Arena e entrada da Cresselia | `tiles.js` (arena), `js/systems/cresselia-fx.js` (novo), `region-boss.js` (spec do evento) | — |
| D | Kit da Cresselia (fichas aprovadas → código) | `region-boss.js` + kit novo | C |
| E | Prêmio, skin `how: event`, tela de vitória, changelog ES/EN + `lang-pt.js`, Discord | `game.js`, `skins.js`, `changelog.js`, `lang-pt.js` | A–D |
| F | Verificação no navegador (`?dev`), build, deploy só se você pedir | `tools/build.js` | tudo |

C+D são a maior parte do trabalho e independentes de A+B: dá para rodar em paralelo.

## Decisões (aprovadas: usar as recomendadas)
Vitória dá skin + Koffing shiny · Koffing da coleção (ou emprestado) · só solo · Sinnoh noturno · só Normal.

## Estado
- **A, B e E (código no jogo): feitos** em `js/data/event-week.js` (`G.WeekEvent`), `tiers.js` (`run.event`, `finaleAt` 600), `game.js` (Koffing forçado, prêmio em `winRun`), `enemies.js` (só Terra/Psíquico), `combat.js` (−40% veneno), faixa e janela no menu (`menu.js`, `dev.html`, `shell.css`), textos PT-BR em `lang-pt.js`.
- **Falta (C/D):** arena, entrada e kit da Cresselia. Contrato: na run com `G.Tiers.run.event === G.WeekEvent.ID`, `region-boss.js` deve chamar a entrada da Cresselia (dex `G.WeekEvent.BOSS` = 488) aos `G.Tiers.finaleAt()` (600 s) em vez do Arceus de Sinnoh, e a vitória sobre ela deve chamar `G.Game.win()` (que entrega o prêmio via `G.WeekEvent.reward()`).
- **Falta (fechamento):** changelog ES/EN + PT, build, Discord só se o dono pedir.

## Perguntas (já respondidas)
1. **A skin só vale com o Koffing shiny.** Quem vencer sem ter shiny não vê nada. Opções: (a) a vitória também dá o Koffing shiny; (b) só a skin, o jogador precisa ter o shiny; (c) a skin vale também no normal. Recomendo (a).
2. **Koffing:** usa o Koffing da coleção do jogador (com melhorias dele) e, se não tiver, empresta um nível 1? Recomendo emprestar.
3. **Cooperativo:** deixar de fora na primeira versão? Recomendo sim.
4. **Região/bioma do mapa:** Sinnoh (casa da Cresselia) ou Kanto (casa do Koffing)? Define fundo e música; recomendo Sinnoh com tema noturno.
5. **Dificuldade:** Normal puro, sem Hyper/Ultra/Endless? Recomendo travar em Normal.
