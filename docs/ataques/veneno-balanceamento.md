# Veneno — proposta de balanceamento (fase 4, NADA aplicado)

Harness: `node tools/balance/ataques_balance.js --type poison` (medianas globais: nv1 32,7 · nv5 152,5 · evo 298,9; faixa 0,6–1,6x).
Os números "com veneno" são **estimativa à mão** (script de rascunho, não gravado no repo), não saída do harness.

## 1. O que o harness não vê: o DoT de veneno

Tique (`enemy.js:587-606`): a cada 0,6 s, por acúmulo = `0,004 × vidaMáx + 0,8 × (1 + 0,04 × nível do jogador)`, × `dotDmgMul`, × `min(2,5, (1 + 0,1·badPoison) × (corroído ? 1,5 : 1))`. Teto de 8 acúmulos, 4 s de duração renovada a cada aplicação (os acúmulos **não decaem**: enquanto algo reaplicar a cada <4 s, sobe até 8). Chefe: tique limitado a 0,25 % da vida máx.

Taxa por acúmulo (dano/s), com vida do inimigo normal `hp_tier × (1 + t/95)`:

| momento | t (s) / nível | vida típica | por acúmulo | 8 acúmulos |
|---|---|---|---|---|
| nv1 | 60 / 3 | 28 | 1,7/s | 14/s |
| nv5 | 400 / 15 | 780 | 7,3/s | 58/s |
| evo | 900 / 28 | 2630 | 20,4/s | 163/s (6 %/s da vida) |

Conclusão: a parte `%` da vida domina depois do nv5. **Todo ataque de Veneno que reaplica com frequência chega a 8 acúmulos**; o que diferencia é quantos inimigos recebem acúmulos (área/espalhar) e quão rápido. Por isso o DoT soma muito mais ao tipo no evo do que no nv1, e a maior parte dos ▼ do harness some.

Método da estimativa: acúmulos médios numa janela de 4 s de engajamento (escada discreta por golpe) × taxa × multiplicadores (Gravemente ×1,15/1,5/1,7 no nv1/nv5/evo, Corroído ×1,5) × alvos envenenados (N do harness ou espalhar do ataque). **Aplico 50 % de eficácia** (overkill: o inimigo morre do dano direto antes de pagar o veneno inteiro). `score com veneno = raiz((st + 0,5·DoT_st) × (aoe + 0,5·DoT_aoe))`. Margem de erro real: ±30–40 %; tipo `trail`/`mine` mais (confiança baixa).

## 2. Situação atual (nada mexido), por ataque

Formato: score (razão sobre a mediana). "Sem veneno" = harness (com a correção manual indicada); "com veneno" = estimativa acima.

| id | sem veneno nv1 / nv5 / evo | com veneno nv1 / nv5 / evo | alvo da ficha | leitura |
|---|---|---|---|---|
| sludge | 28 (0,87) / 164 (1,08) / 247 (0,83) | 33 (1,01) / 211 (1,39) / 443 (1,48) | 0,86 / 1,08 / 0,81 (+ ~1,4–1,6) | no alvo; respingo, explosão e poça ficam de fora. **Não mexer** |
| poison-sting | 24 (0,72) / 193 (1,26) / 386 (1,29) | 27 (0,83) / 228 (1,49) / 526 (1,76) | 0,71 / 1,27 / 1,27 | evo passa de 1,6 só com veneno (envenena 2 por agulha, 4 agulhas) e ainda tem `venomPierce` grátis. **Reduzir evo** |
| toxic | 27 (0,82) / 84 (0,55 ▼) / 161 (0,54 ▼) | 32 (0,99) / 127 (0,84) / 357 (1,20) | 0,81 / 0,55 / 0,53 | **▼ falso alarme** (trail, conf. baixa, pessoa fica pouco na poça; o veneno/Gravemente é o dano). **Não mexer** |
| toxic-spikes | 8 (0,25 ▼) / 20 (0,13 ▼) / 33 (0,11 ▼) no harness; **à mão 18 (0,55) / 51 (0,33) / 110 (0,37)** | 20 (0,63) / 65 (0,43) / 165 (0,55) | 0,24 / 0,13 / 0,11 (est. ficha ~0,64 / 0,35–0,7) | **▼ em parte falso alarme** (o harness conta 1 explosão; o tapete é pisado várias vezes). Mesmo na estimativa à mão fica baixo no nv5. **Subir um pouco** |
| acid-spray | 27 (0,83) / 90 (0,59 ▼) / 313 (1,05) | 36 (1,11) / 152 (0,99) / 612 (2,05) | 0,83 / 0,59 / 1,03 | nv5 ▼ é **falso alarme** (Corroído ×1,5 não entra). Evo passa muito de 1,6 com veneno (+2 rebotes, +1 gota, chuva ácida). **Reduzir evo** |
| venoshock | 23 (0,69) / 183 (1,20) / 365 (1,22) sem o ×1,6; **com ×1,6 (efetivo ~×1,5): 34 (1,04) / 276 (1,81) / 551 (1,84)** | 36 (1,11) / 299 (1,96) / 720 (2,41) | 0,68 / 0,80 / 0,90 (ficha: ~1,09 / 1,28 / 1,44 com ×1,6) | a ficha subestimou: ×1,6 vale em quase todo acerto depois do primeiro (a esfera caça envenenados e ele mesmo envenena). Fora da faixa nv5 e evo. **Reduzir** |
| sludge-wave | 34 (1,04) / 103 (0,68) / 175 (0,59) | 44 (1,34) / 176 (1,15) / 379 (1,27) | 1,04 / 0,68 / 0,57 | dano direto baixo de propósito: é o aplicador de área (2→3 acúmulos em até 12 alvos). **Não mexer** |
| cross-poison | 21 (0,65) / 63 (0,41 ▼) / 100 (0,33 ▼) no harness; **com os 2 cortes: 43 (1,30) / 125 (0,82) / 200 (0,67)** | 49 (1,49) / 153 (1,00) / 316 (1,06) | 0,65 / 0,41 / 0,33 | **▼ falso alarme** (`rapid` não entra, como no Ataque Ala; faltam também crítico 10–30 % e X voador). **Não mexer** |

## 3. Proposta (valores a aplicar só depois do OK do dono)

| # | ataque | campo | atual → proposto | motivo | sem veneno nv1 / nv5 / evo | com veneno nv1 / nv5 / evo |
|---|---|---|---|---|---|---|
| 1 | venoshock | `raw.dmg` | 18 → 16 | ×1,6 efetivo contra envenenados deixa o nv5 em ~1,96 com veneno; baixar a base mexe em tudo de forma proporcional | 26 (0,80) / 211 (1,38) / 365 (1,22) | 29 (0,87) / 234 (1,53) / 531 (1,78) |
| 1 | venoshock | `raw.venom` | 1,6 → 1,35 | (idem; ver acima). Mantém a identidade "mais forte em envenenado" (+35 %) | (idem, já incluído) | (idem) |
| 1 | venoshock | `evoMods.m.dmg` | 1,5 → 1,3 | evo ainda tem estouro (`venomBurst`) e +1 esfera que o harness não conta; ficar ≤ ~1,8 com veneno | (idem) | (idem) |
| 2 | poison-sting | `evoMods.m.dmg` | 1,5 → 1,3 | evo 1,76 com veneno + `venomPierce` (travessia grátis) não modelado; nv1/nv5 ficam como estão | 24 (0,72) / 193 (1,26) / 328 (1,10) | 27 (0,83) / 228 (1,49) / 466 (1,56) |
| 3 | acid-spray | `evoMods.m.dmg` | 1,5 → 1,3 | evo 2,05 com veneno (Corroído ×1,5 sobre 6–9 alvos + chuva ácida); fica ~1,5 | 27 (0,83) / 90 (0,59) / 271 (0,91) | 36 (1,11) / 152 (0,99) / 448 (1,50) |
| 4 | toxic-spikes | `raw.dmg` | 7 → 9 | tapete é o ataque mais fraco (0,33 no nv5 mesmo corrigido à mão); +29 % em todos os níveis | 23 (0,71) / 66 (0,43) / ver abaixo | 25 (0,78) / 80 (0,52) / ver abaixo |
| 4 | toxic-spikes | `evoMods.m.dmg` | 1,6 → 2,0 | evo era 0,37 (à mão); o salto das púas (`spikeJump`) não é modelado | evo 177 (0,59) | evo 234 (0,78) |
| 4b (opcional) | toxic-spikes | `ladder caltrop` passo 4 | `cd 0,75, dmg 1,30` → `cd 0,75, dmg 1,50` | só se o nv5 medido em jogo ficar < 0,6 da mediana; escada exclusiva deste ataque (não afeta mais ninguém) | nv5 ~76 (0,50) | nv5 ~92 (0,60) |

Sem mudança: sludge, toxic, sludge-wave, cross-poison (e acid-armor/coil, buffs).

Efeito no tipo (com veneno, estimado): nv1 0,83–1,49, nv5 0,52–1,53, evo 0,78–1,78. Evoluções ficam claramente acima do nv5 de cada um (razão evo/nv5 entre 1,6 e 3), nenhuma acima de 2x a faixa do tipo.

## 4. Falsos alarmes do harness (▼) — não mexer

- toxic nv5 (0,55) e evo (0,54): `trail` (conf. baixa); o dano é o veneno Gravemente (até ×1,8) de quem fica na poça. Estimativa com veneno 0,84 / 1,20.
- cross-poison nv5 (0,41) e evo (0,33): `rapid: 2` não entra no modelo (dobra o dano), faltam crítico (+15 % contra envenenado) e X voador. Estimativa 1,00 / 1,06.
- acid-spray nv5 (0,59): Corroído (+50 % no veneno) não entra. Estimativa 0,99.
- toxic-spikes (0,25 / 0,13 ▼ / 0,11): parcialmente falso alarme (mina contada como uma explosão); mesmo assim o ataque é o único de fato abaixo da faixa, por isso a proposta 4.

## 5. O que o modelo NÃO cobre (e minhas estimativas também não)

- Veneno: DoT acima é estimativa (janela de 4 s, 50 % de eficácia, N de alvos chutado). Poison no jogo real depende de HP do inimigo, nível do jogador, `dotDmgMul`/`dotCdMul` (melhorias), chefe (tique limitado a 0,25 % da vida máx: contra chefe quase todo o DoT some) e do teto de 8 acúmulos já ser batido em poucos segundos por qualquer ataque rápido.
- Sinergia entre ataques: Corroído e Gravemente multiplicam o veneno de **qualquer** fonte (teto ×2,5). Dois ataques de Veneno juntos (aplicador + Bomba Ácida/Tóxico) valem bem mais do que a soma; não dá para balancear isso por ataque.
- Tapete de Púas: estimei fluxo de inimigos pela fan à frente (~0,65 acertos/s por púa viva), muito incerto (±2x). Medir com o placar de dano (`G.DmgMeter`) antes de aplicar 4/4b.
- Rapid de Veneno X (2 cortes), crítico (10 % +15 % contra envenenado) e X voador (60 % do dano, atravessa): só entrou o `rapid` na correção manual.
- Explosões da evolução: Bomba Lodo (explosão r44 + poça 2 s), estouro da Carga Tóxica (r50), chuva ácida (r56), fosso da Onda Tóxica (6 poças), gás do Tóxico, salto das Púas. Todas subestimadas (por isso deixei evo de sludge/toxic/sludge-wave sem corte).
- Respingo da Residuos (3→5 gotas a 35 % do dano) e travessia de envenenados do Picotazo (`venomPierce`).
- Knockback, `crit` de outras fontes, maestria, raridade, bônus do treinador (o harness ignora).

## 6. Não verificado em jogo

Tudo acima é analítico; nenhuma partida foi jogada. Prioridade de teste: (1) Carga Tóxica nv5/evo contra horda e contra chefe, (2) Púas Tóxicas no placar de dano, (3) Bomba Ácida evo com outro ataque de Veneno junto (teto ×2,5), (4) Picotazo evo em horda densa. Se algum dos itens 1–4 for aplicado: rodar o harness de novo, `--snapshot-update` e conferir `git diff --stat tools/balance/moves.snapshot.json` (só deve tocar venoshock, poison-sting, acid-spray, toxic-spikes). Nenhum número aparece em `desc`/`t` de forma que exija tradução (os `t` das evoluções citam "×1,5 daño" em venoshock, poison-sting e acid-spray e "×1,6" em toxic-spikes: **se 1/2/3/4 forem aplicados, atualizar esses textos em `poison.js`, `lang-pt.js`, `lang-en.js` para ×1,3 / ×2,0**).
