# Cenário único do evento Koffing vs Cresselia — validação e plano

Pedido: um cenário só do evento (chão, pedra, árvore, etc. com sprites e estilo próprios), com **máximo cuidado com desempenho**. Complementa [2026-11-25-evento-koffing-cresselia.md](2026-11-25-evento-koffing-cresselia.md) e respeita o orçamento de [2026-11-20-desempenho-partida.md](2026-11-20-desempenho-partida.md).

## 1. Veredito

**Viável, e o custo de execução por quadro pode ficar praticamente igual ao de hoje.** O motor já separa arte de custo: tudo é pintado uma vez (`tiles.js`) e depois só copiado com `drawImage`. Trocar a arte não muda quantos `drawImage` saem por quadro; o que muda o custo é (a) quantos props e efeitos existem, (b) quanto custa **pintar** um chunk novo, (c) memória. Mantendo esses três sob controle, um cenário "novo" custa o mesmo que o Bosque Umbrío.

Ressalva de esforço: o cenário só aparece em 10 minutos de run durante 5 dias. Há um escopo mínimo (seção 6) que entrega a identidade com ~70% do impacto.

## 2. Como o cenário é desenhado hoje (o que importa para custo)

| Parte | Como funciona | Custo por quadro |
|---|---|---|
| Chão e paredes | `Tiles.paintChunk` pinta um chunk de 16×16 tiles (256×256 px de arte) em `ImageData`, `world.js` guarda em cache (`MAX_IMAGES = 48`, ~256 KB cada) e `drawGround` faz um `drawImage` por chunk visível | ~9–12 `drawImage`; independe da arte |
| Novo chunk | `chunkImage` pinta ao entrar na vista; `bakeCap` = 2 por quadro (1 se o quadro anterior passou de 12 ms) | só ao andar; **é o ponto a vigiar** |
| Líquido | `drawLiquid`: 1 `fillRect` de brilho por tile de líquido visível | pequeno; some com `fx = 0` |
| Props (árvore, pedra, capim, baú, altar...) | `propSprite(bioma, tipo, variante)` pinta uma vez num canvas e cacheia; `drawProp` = 1 `drawImage` + sombra em `ellipse` + `save/restore` | proporcional à **quantidade** de props visíveis |
| Troca de bioma | a cada 4 min com fundido (desenha dois chãos) | **não se aplica**: o evento usa um bioma fixo |
| Clima | multiplica dano por tipo (`weather.js`) | desligar no evento (não mexer no balanço do veneno) |

Conclusão técnica: arte nova entra **no bake e no cache de props**, não no laço de desenho.

## 3. Regras de desempenho (aceite do cenário)

1. **Tudo estático vai para o chunk.** Flores, musgo, pétalas, rachaduras, reflexo da lua no lago: pintados no bake. Custo por quadro zero.
2. **Props: mesma quantidade e mesma pegada que hoje.** Mesmos raios de colisão e densidades (`props` do tema); nenhum prop decorativo novo desenhado por quadro. Gameplay e balanço intactos.
3. **Animação de prop = 2–3 quadros pré-pintados**, escolhidos por tempo (como o capim já faz). Sem rotação, sem `save/restore` extra, sem gradiente ou `arc` por prop.
4. **Proibido por quadro:** `ctx.filter`, `shadowBlur`, `globalCompositeOperation = 'lighter'` em área grande, gradientes novos. Brilho é pixel pintado no sprite.
5. **Ambiente (aurora, vaga-lumes) com teto:** no máximo 1 `drawImage` de overlay pré-renderizado + até 24 partículas reaproveitando o pool de `G.FX`; só com `Settings.fx >= 1`; nada com `fx = 0`.
6. **Bake barato:** ≤ 4 ms por chunk em celular médio (medir). Sem ruído por pixel caro (usar tabelas e `U.hash`), pré-aquecer os chunks ao redor do ponto de partida durante a tela de carga, manter `bakeCap`.
7. **Memória:** +≤ 2 MB. Se usar atlas PNG: um único arquivo ≤ 512×512, carregado antes da run, com **fallback** (paleta pintada em código) se falhar. `MAX_IMAGES` não sobe.
8. **Isolamento:** tudo só ativa quando `G.WeekEvent.running()`; fora do evento nada muda e o código sai com uma linha.
9. **Legibilidade em combate:** o chão fica numa faixa de luminância que deixe inimigos, projéteis e a fumaça neon do Koffing lerem bem. Escuro ≠ ilegível.

Aceite medido (seção 7): `profMap` e FPS iguais ao Bosque Umbrío ± margem, com 64 inimigos.

## 4. Direção de arte proposta — "Vale da Lua Nova"

Pradaria noturna de Sinnoh onde a Cresselia protege os sonhos; liga com o lago da arena que a outra sessão já fez.

- **Chão:** azul-noite com musgo menta e manchas violeta; estampas de **lírios-lua** (brilho suave), pétalas e pedrinhas. Sem a "terra" marrom do jogo base.
- **Paredes:** penhascos de **pedra-lunar**, topo claro azulado, face violeta escura, entalhes de meia-lua. Cantos arredondados como hoje (mesmo autotile).
- **Líquido:** lago espelhado (água, mesma regra: ralentiza) com reflexo estático da lua e lírios; brilho animado barato via `drawLiquid`.
- **Árvores (bloqueiam, indestrutíveis):** "árvores-sonho" de copa lavanda-menta e cápsulas luminosas penduradas; 4 silhuetas.
- **Pedra (quebra, solta itens):** menir com meia-lua entalhada, 2 estados (inteiro / rachado).
- **Capim:** capim brilhante, 2 quadros de balanço.
- **Funcionais (baú, baú grande, altar, manancial, armadilha):** mesmas pegadas, estilo novo (baú de pluma e lua, altar com cristal lunar, manancial com lírio, armadilha com esporos).
- **Toque do evento:** de longe em longe, uma faixa de aurora rosa/verde/roxa passa por um overlay do céu (liga a skin Aurora). É só tinta pré-renderizada.

Paleta e luminância fecham na etapa de direção de arte (fichas com 2–3 opções, como nos ataques).

## 5. Técnica de arte (decisão)

| Opção | Prós | Contras |
|---|---|---|
| A. Pintado em código (como `tiles.js`) | zero download, paleta ajustável, sem pipeline | estilo mais limitado, trabalhoso para detalhe fino |
| B. Atlas PNG desenhado à mão (estilo pixel) carimbado no bake | arte realmente única, mais detalhe | 1 download pequeno, pipeline de importação, precisa de fallback |
| **C. Híbrido (recomendado)** | autotile do chão/parede em código (bordas dinâmicas); props e estampas de chão do atlas | exige os dois caminhos |

Recomendo **C**: o autotile precisa ser procedural; props e estampas são onde a identidade aparece.

## 6. Escopo

- **Mínimo (recomendado como primeira entrega):** chão, parede, lago, árvore, pedra, capim, overlay de céu. Baú, altar, manancial e armadilha só ganham a paleta nova.
- **Completo:** todos os props com arte própria, partículas de ambiente, quadros extras de animação.

## 7. Fases e arquivos

| Fase | O que | Onde |
|---|---|---|
| F0 | Medição de base no Bosque Umbrío: `profMap` médio/p95, ms por chunk, nº de `drawImage` e props visíveis, memória (mesma semente, 60 s, 64 inimigos) | `?dev` e contadores existentes |
| F1 | Direção de arte: moodboard, 2–3 paletas, faixa de luminância; **você aprova** | `docs/` |
| F2 | Preview estático (chunk + props) com medição de ms de bake | `tools/cenario-lua-preview.html` |
| F3 | Implementação: bioma do evento e pintores novos | `js/world/tiles.js` (novo bioma + ramos de `PAINT`), atlas em `assets/` se for C |
| F4 | Integração: bioma fixo na run do evento (pular a troca de 240 s e o fundido), clima off, pré-aquecimento na carga | `js/game.js`, `js/world/world.js`, `js/systems/weather.js` |
| F5 | Ambiente: overlay de céu e partículas com teto e níveis de `fx` | `js/world/world.js` / `fx.js` |
| F6 | Verificação de desempenho e legibilidade (critérios abaixo) | contadores do jogo |

Ponto de atenção F4: a arena da Cresselia (`ARENA_THEMES.cresselia`) tem paleta própria; o cenário do evento precisa fechar com ela para a transição não parecer outro jogo.

### Critérios de aceite (F6)
- `profMap` médio ≤ base + 0,3 ms e p95 ≤ base + 1 ms.
- Bake por chunk ≤ 4 ms (celular médio) e sem quadro > 16 ms ao andar em linha reta por 60 s.
- FPS igual ao Bosque Umbrío com 64 inimigos, em qualidade alta, média e baixa.
- Memória extra ≤ 2 MB; nenhum `drawImage` por quadro a mais que a base (exceto o overlay único).
- Teste com CPU 4× mais lenta no navegador, e `fx = 0` sem partículas nem brilho de líquido.
- Fora do evento: diff de comportamento zero.

## 8. Riscos

- **Esforço vs. vida curta do evento:** mitigado pelo escopo mínimo; o bioma fica reaproveitável (tema selecionável por evento).
- **Legibilidade:** fundo escuro demais esconde inimigos e telegrafias. Regra de luminância na F1 e teste na F6.
- **Bake mais lento:** pintores novos podem pesar; medir na F2 antes de integrar.
- **Atlas não carregar:** fallback pintado em código.
- **Cores da aurora:** não depender só de rosa/verde para informação de jogo (daltonismo); aurora é só decoração.

## 9. Perguntas para você

1. Técnica de arte: híbrido (C), como recomendo?
2. Escopo: começar pelo mínimo e ampliar se sobrar tempo?
3. Prazo: o evento acaba domingo (29/11). Se o cenário não ficar pronto até lá, ele entra só na próxima rodada do evento ou publicamos o evento antes com o cenário base?

---

## Base medida (F0) — Bosque Umbrío, 2026-11-25

Método: `dev.html?dev` (servidor 5599) em Chrome headless 1280×720, DPR 1, qualidade/fx padrão (`fx = 2`), convidado, run nova no bioma 0, `G.Game.debugStress(64, {ai:true})` (64 Rattata com IA, invulnerável), jogador andando em linha reta a 150 px/s por 60 s, medição por quadro (hooks em `World.drawGround`, `Tiles.paintChunk`, `CanvasRenderingContext2D.drawImage`, `World.drawProp`, `G.Perf`). Semente aleatória por run (varia de 27 mil a 929 mil entre execuções; os números abaixo não dependeram dela). Scripts: scratchpad da sessão (`cdp.js` + `f0b.js`). O navegador é desktop com GL por software: **vale para comparar bioma com bioma, não como milissegundo de celular**; a coluna "CPU 4× mais lenta" (`Emulation.setCPUThrottlingRate`) dá a ordem de grandeza de celular médio.

| Métrica | CPU normal (60 s) | CPU 4× mais lenta (30 s) |
|---|---|---|
| FPS / quadro mediano / p95 / máx | 60 / 16,7 / 17,8 / 28,9 ms | 24,7 / 39,1 / 49,7 / 96,7 ms |
| `profMap` (`drawGround`) média / mediana / p95 / máx | 0,07 / 0,1 / 0,2 / 4,9 ms | 0,29 / 0,1 / 0,8 / 17,6 ms |
| `ysort` (`drawScene` do miolo) mediana | 1,4 ms (p95 1,5) | 4,1 ms (p95 4,4) |
| Bake `paintChunk` ao andar: mediana / p95 / máx | 3,1 / 3,1 / 4,9 ms | 16,4 ms (n=2) |
| Bake `paintChunk` com 150 teletransportes (n=15 / n=19) mediana / p95 / máx | 3,0 / 3,6 / 4,5 ms | 12,6 / 15,1 / 15,8 ms |
| `drawImage` por quadro (chão + props + sprites + fx) | 225 | 169 (menos quadros úteis) |
| Chamadas `drawProp` por quadro | 157 (em 20 s, `items` do Y-sort ≈ 224 com os 64 inimigos) | 98 |
| Quadros acima de 25 ms | 15 de 3601 (0,4%) | todos (CPU lenta) |
| Memória | heap JS ≈ 40 MB; chunks: 256 KB cada × até 49 (`MAX_IMAGES` 48) ≈ 12,3 MB; sprites de prop em cache ≈ 16 canvases / 45 KB | heap ≈ 37 MB |

Leituras que mudam o plano:
1. **O limite "bake ≤ 4 ms/chunk" já é a base do jogo** (3,1–3,6 ms medianos no desktop, 12–16 ms com CPU 4× mais lenta). O cenário novo só pode igualar a base, não somar nada. Os 3 biomas experimentais do preview ficaram em 3,4–3,9 ms (mediana, n=24), a mesma faixa do Bosque (3,5–3,7 no mesmo teste); a pintura é dominada por `paintFloor`/`paintWall`, não pela paleta.
2. Chão custa quase nada por quadro (`profMap` ≈ 0,07 ms). O que pesa é o Y-sort (props + 64 inimigos ≈ 1,4 ms). Ficar em "mesma quantidade de props" já protege o orçamento.
3. Pintura inicial dos sprites de prop: ~3–4 ms para os ~25 sprites do bioma (única vez).
4. O anel de `G.Perf` guarda só 180 quadros; para médias de 60 s os números acima vêm dos hooks próprios do script (não do `summary()`).

## F1 — 3 opções de direção de arte (aguardando escolha do dono)

Preview: `tools/cenario-lua-preview.html` (abrir por `file://` ou `http://127.0.0.1:5599/tools/cenario-lua-preview.html` no checkout que tiver o arquivo). Pinta com o `paintChunk` real; biomas experimentais registrados na própria página (sem tocar em `tiles.js`). Screenshots: `docs/plans/cenario-lua-preview-opt0.png` (base), `-optA.png`, `-optB.png`, `-optC.png`, `cenario-lua-preview.png` (todas).

Luminância relativa do piso (WCAG, 0–1) e razão de contraste contra efeitos do jogo:

| | Base (Bosque) | A · azul-noite + menta | B · violeta-ameixa | C · jade petróleo + aurora |
|---|---|---|---|---|
| Luminância do piso | 0,153 | 0,091 | 0,064 | 0,097 |
| Fumaça Koffing verde (#7dff5a) | 4,0 | 5,8 | 7,2 | 5,5 |
| Fumaça roxa neon (#c06cff) | 1,7 | 2,4 | 3,0 | 2,3 |
| Projétil fogo | 2,2 | 3,2 | 3,9 | 3,0 |
| Alerta de dano vermelho | 1,6 | 2,3 | 2,8 | 2,2 |
| Bake `paintChunk` (mediana) | 3,5 ms | 3,6 ms | 3,5 ms | 3,4 ms |

Todas ficam mais escuras que o Bosque (que já tem roxo/vermelho fracos) e **melhoram** o contraste de todos os efeitos medidos. Risco comum: a fumaça roxa e o alerta vermelho continuam entre 2 e 3:1; em F3 vale um contorno/halo claro nesses efeitos no evento ou subir a luminância do piso (alvo ≈ 0,08–0,10).

- **A** (recomendada): mais fiel ao lago da arena e à ideia "lua"; pedra-lunar clara dá bom contraste de parede; equilíbrio entre escuridão e legibilidade.
- **B**: a mais "sonho/mistério" e a de melhor contraste medido, mas é a mais escura (0,064): risco de perder inimigos escuros (Zubat, Gastly) e de cansar a vista em 10 min.
- **C**: mais verde/azulada; as flores rosa-aurora e copas rosadas ligam com a skin Aurora; menos "noite", mais "crepúsculo".

Não escolhido ainda: F2 (preview de props próprios com medição) só começa após a escolha. Textos visíveis ao jogador: nenhum novo ainda; o nome do bioma entra em F3 (ES "Valle de la Luna Nueva" + PT "Vale da Lua Nova" em `lang-pt.js`).

## F2–F6 — implementado e medido (opção A escolhida pelo dono)

Feito: atlas `assets/cenario/lua-nova.png` (128×64, 2,8 KB; `tools/make_moon_atlas.py`) com 4 árvores-sonho, menir de meia-lua (inteiro/rachado), capim (2 quadros) e 3 lírios-lua (estampa de chão, carimbada no bake). Bioma `G.Tiles.MOON` em `tiles.js` ("Valle de la Luna Nueva" / PT "Vale da Lua Nova"); `js/world/moon-valley.js` (carrega atlas, `on()`, props, estampas, aurora + vaga-lumes); fallback: atlas falhando → props pintados em código com a mesma paleta. Baú/altar/manancial/armadilha só paleta. Integração: bioma fixo na run do evento (sem troca de 240 s, sem fundido), sem clima aleatório, `World.warm` pré-aquece os 9 chunks do spawn.

Medição F6 (mesma semente 12345, 64 inimigos, mesmo método da "Base medida"; base = Bosque, ev = vale):

| | base | vale |
|---|---|---|
| FPS / quadro p95 (CPU normal, 40 s) | 60 / 18,1 ms | 60 / 18,1 ms |
| `profMap` média / p95 | 0,104 / 0,2 | 0,100 / 0,2 |
| `ysort` mediana | 1,3 ms | 1,3 ms |
| Bake ao andar, mediana | 3,7 ms | 3,7 ms |
| Bake teletransporte, mediana / p95 | 3,3 / 4,0 | 3,0 / 4,3 |
| `drawImage` por quadro | 175 | 173 (+1 da aurora com fx 2; −props repintados) |
| CPU 4×: quadro mediano / bake med | 39,3 ms / 15,2 | 37,4 ms / 13,5 |
| `fx = 0` (30 s) | 60 FPS, ysort 1,1 | 60 FPS, ysort 1,1 (sem aurora nem vaga-lumes) |
| Memória (heap, props em cache) | 40 MB, 45 KB | 38 MB, 31 KB; atlas decodificado 32 KB |
| `startRun` (pré-aquecimento) | 9 ms | 65 ms (237 ms com CPU 4×), durante a carga |

Fora do evento: `on()` falso → `draw`, `warm`, troca de bioma e clima seguem o caminho antigo; `paintChunk`/`propSprite` só ramificam quando `B.atlas`. Não feito: halo claro na fumaça roxa e no alerta vermelho (os efeitos estão em `region-boss.js`/`hazards.js`/`projectile.js`, vetados); piso já em ≈ 0,09 de luminância (alvo 0,09–0,10), contraste da fumaça roxa 2,4:1.
