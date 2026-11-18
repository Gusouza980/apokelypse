# Plano: Maestria dupla (tipo secundário) — progresso a 50% e buffs 100/60 + 80/40

- Data: 2026-11-18
- (Ao implementar: copiar este arquivo para `docs/plans/2026-11-18-maestria-tipo-secundario.md`, como pede a skill `pokesurvivor-planejar-melhoria`.)
- Pedido original: pokémons de dois tipos (ex.: Weedle, Inseto/Veneno) ganham nível nas duas maestrias. No tipo secundário recebem só 50% dos pontos (se o nível pede 1500 kills, o secundário pede 3000). Buffs: ver decisões abaixo. Slots de traits só do tipo principal.
- Resultado visível ao jogador: Weedle com 1500 kills ganha medalha de Inseto; com 3000 kills (contados da mesma run/acúmulo) ganha também a medalha secundária de Veneno (+1 nível inteiro). Na run, golpes de Veneno também recebem buff.
- Fora de escopo: slots de trait, pesquisa (`research`), PvP (continua sem maestria), balanceamento dos PERKS, servidores/Firebase, Discord (só `--dry-run`).

## 0. Decisões do dono (já fechadas)

1. Secundário = **medalha secundária por Pokémon**: ao chegar em `2 × killsForLevelUp(nível atual do tipo secundário)` kills do Pokémon (raiz), ganha +1,0 nível no tipo secundário. **Substitui** o +0,3 fixo da medalha primária.
2. Kills depois da medalha secundária enchem a barra extra do secundário a **50%**.
3. Buffs **por tipo do golpe** (dano `dmg`, recarga `cdr`, crítico `crit`, resistência `se`): golpe do tipo primário = **100%** do buff do primário; golpe do tipo secundário = **60%** do buff do secundário.
4. Buffs **globais** (PS `hp`, `pa`, `sa`, `df`, `sd`, `spd`, XP `xp`, evolução `evo`): **80% do primário + 40% do secundário**.
5. Pokémon de tipo único: nada muda (100% do primário, nos dois grupos).
6. Slots de trait: só primário (já é assim em `slotsOf`, não mexer).

Decisões minhas (confirmar se discordar): `se` (resistência) entra no grupo "por tipo" (100/60) por depender de fraquezas de um tipo; se o mesmo tipo atacante é super efetivo contra os dois tipos, vale o maior valor (não soma). `evo` global é arredondado (`Math.round`) pois é inteiro.

## 1. Contexto atual

- `js/data/mastery.js` (`G.Mastery`): `save.pmastery[dexRaiz] = {kills, done, medalNeed}`; níveis derivados em `rebuildXp` → `save.pmasteryXp[tipo]` (décimos de nível; medalha = +10 primário, **+3 secundário**, ver `medalXpMap`). `save.pmasteryOver[tipo]` = kills extras (barra extra). `step()` (chamado por `onKill`/`endRun`) concede medalha e kills extras (secundário: `ceil(post*0.3)`). `grantPending`/`sanitize`/`mergeInto`/`packRec` re-derivam e mesclam saves.
- Buffs de combate só usam `types[0]`: `applyRun` (chamado em `js/game.js:188`) preenche `pl.masteryType/Dmg/Se/Cdr/Crit` e `xpMul`; consumidores: `js/systems/combat.js:229` (dano), `:1615` (crítico), `:49` e `moveCdMul` (recarga), `js/entities/player.js:377` (resistência `masterySe`), `js/entities/run-ally.js:82-86` (inicializa campos).
- Buffs globais: `G.Mastery.addBase(st, mon)` via `G.U.playStats` (`js/core/util.js:106`) e `evoNeed` (exportado, hoje sem uso externo — conferir com grep antes de mexer).
- UI: `js/ui/mastery-ui.js` (aba de tipo: roster `prim` e `sec` "Híbridos"), `js/ui/menu.js` `masteryLine` (~400) e linha ~454, `js/ui/run-ui.js:1150` (célula "Maestría"), `js/data/wiki.js:35` (texto explicativo ES/EN).
- Save/cloud: `js/core/db.js` linhas ~101 (defaults), ~278 (`fold` ao unificar espécies — hoje descarta `medalNeed`), ~414, ~455, ~801 (merge).

## 2. O que NÃO fazer

- Não editar `index.html` (só `dev.html`); não colocar PT-BR como string-fonte (chave é espanhol; PT em `lang-pt.js`).
- Não mexer em slots de trait, pesquisa, PvP (`combatOn()` false continua sem buffs), nem nos valores de `PERKS`.
- Não apagar `pmasteryOver` nem `rec.kills` (a migração re-deriva níveis a partir deles).
- Não duplicar contagem de kills: o secundário usa o **mesmo** `rec.kills` do Pokémon; sem novo contador por run.
- Não enviar Discord, não commitar, não fazer deploy.

## 3. Arquivos

| Arquivo | Por quê | Task |
|---|---|---|
| `js/data/mastery.js` | modelo de progresso, mistura de buffs, helpers | T1–T3 |
| `js/core/db.js` | preservar `doneSec`/`medalNeedSec` no `fold` e merge | T4 |
| `js/systems/combat.js`, `js/entities/player.js`, `js/entities/run-ally.js` | consumir buffs por tipo | T3 |
| `js/ui/mastery-ui.js`, `js/ui/menu.js`, `js/ui/run-ui.js` | mostrar progresso secundário | T5 |
| `js/data/wiki.js`, `js/data/changelog.js`, `js/data/lang-pt.js` (+ `lang-en.js` se a chave existir) | textos | T6 |

## 4. Tasks

### T1 — Modelo de dados e progresso secundário (`mastery.js`)
- Registro novo: `{kills, done, medalNeed, doneSec, medalNeedSec}`. Atualizar `of()`, `packRec()` (gravar só se > 0), `mergeInto()` (max/OR de `doneSec`, `medalNeedSec`).
- `secTypeOf(dex)`: `G.DEX_BY[rootOf(dex)].types[1] || null` (tipos da **raiz**, igual à medalha primária).
- `medalNeedSecOn(s, dex)`: `killsForLevelUp(levelOfSave(s, secTipo)) * 2` (0/inexistente se sem secundário). Exportar `medalNeedSec(dex)`.
- `medalXpMap`: `done` → +10 no primário; `doneSec` → **+10** no secundário; remover o +3.
- `step()`: após o bloco da medalha primária, repetir para secundário: se `!rec.doneSec && next >= needSec && prev < needSec` → `rec.medalNeedSec = needSec; rec.doneSec = Date.now()`; `recompute()`; empilhar `gained` e `toast('¡Maestría de {x}!')`-equivalente (reusar `grantMedal` generalizado com parâmetro `slot`). Pós-medalha secundária: `addOverKills(secTipo, ceil(postB*0.5) - ceil(postA*0.5), gained)` com cutoff = `rec.medalNeedSec`. Remover o ramo `0.3` antigo.
- `canOverflow(tipo)`: para cada raiz possuída que tem o tipo, exigir `done` se é primário dela e `doneSec` se é secundário dela.
- `grantPending(s)`: no laço, além do primário, conceder `doneSec` quando `rec.kills >= medalNeedSecOn(s, d)` (mantém o `while` até estabilizar; níveis podem subir em cascata).
- Aceite: com save de teste, Weedle (Inseto/Veneno) 1500 kills → medalha Inseto; 3000 → medalha Veneno; nível Veneno sobe 1,0 (não 0,3).

### T2 — Migração de saves existentes
- Sem campo novo obrigatório: `sanitize` → `grantPending` re-deriva `doneSec` das `kills` já salvas. Efeito: o +0,3 antigo deixa de existir; jogador mantém secundário só se o Pokémon tiver kills ≥ 2× o limite. **Pode reduzir o nível secundário de alguns jogadores** (risco aceito; mitigado porque `pmasteryOver` e kills são preservados). Registrar no changelog como `chg`.
- `medalNeedSec` congelado no momento da concessão (igual ao primário) para o cutoff de kills extras ser estável.

### T3 — Mistura de buffs e consumo no combate
- Constantes em `mastery.js`: `W_GLOBAL_PRIM = 0.8, W_GLOBAL_SEC = 0.4, W_TYPED_PRIM = 1, W_TYPED_SEC = 0.6`.
- `blendedMods(mon)`: tipo único → `modsOf(t0)`; dois tipos → globais `= 0.8*P + 0.4*S` (hp, pa, sa, df, sd, spd, xp; `evo` com `Math.round`); `slots` = `modsOf(t0).slots`. Usar em `addBase`, `evoNeed`, `applyRun` (xp).
- `applyRun(pl)`: preencher `pl.masteryBy = { [t0]: {dmg, cdr, crit, se} , [t1]: {dmg*0.6, cdr*0.6, crit*0.6, se*0.6 (de modsOf(t1))} }`; manter `masteryOn`/`masteryType` e zerar/manter campos antigos só para compatibilidade com `run-ally.js` (que inicializa `masteryDmg` etc.).
- Helper `G.Mastery.typed(pl, type, key)` → `(pl.masteryOn !== false && pl.masteryBy && pl.masteryBy[type] && pl.masteryBy[type][key]) || 0`. Trocar os 4 consumidores: `combat.js:229` (`k *= 1 + typed(pl,type,'dmg')`), `combat.js:1615` (`p += typed(pl,m.type,'crit')`), `moveCdMul` (`k *= 1 - typed(pl,m.type,'cdr')`), `player.js:377` (resistência: maior `typed(pl,t,'se')` entre os tipos `t` do Pokémon cujos `G.Types.seAgainst(t)` contêm o tipo atacante).
- Não alterar `CD_MUL_MIN` nem `CD_TIME_MIN`.
- Aceite: Weedle com Inseto Nv.10 e Veneno Nv.10: golpe de Veneno dá `dmg_Veneno*0.6`; golpe de Inseto dá 100% do `dmg_Inseto`; PS base = `0.8*hp_Inseto + 0.4*hp_Veneno`. Pokémon mono-tipo idêntico ao de hoje.

### T4 — `db.js`
- `fold(s.pmastery…)` (~278): carregar `doneSec` (OR) e `medalNeedSec`/`medalNeed` (primeiro não zero). Verificar `merge` em ~801 já passa por `G.Mastery.mergeInto`.
- Sem mudança de defaults.

### T5 — UI
- `mastery-ui.js` `cell(p)`: na lista principal usar progresso da medalha primária; em "Híbridos (tipo secundário)" usar `doneSec` e `medalNeedSec(p.dex)` (barra e medalha). Título do bloco de híbridos ganha dica "(50% dos pontos)"; chave ES nova.
- `menu.js` `masteryLine(p)` e linha ~454: mostrar também linha secundária quando `p.types[1]`: `Maestría {tipo2}: n / need2`.
- `run-ui.js:1150`: segunda célula "Maestría {tipo2}" quando houver secundário.
- Strings novas (chave ES → PT-BR): `'Maestría secundaria'` → `'Maestria secundária'`; `'(50 % de los puntos)'` → `'(50% dos pontos)'`.

### T6 — Textos, wiki e changelog
- `wiki.js:35` reescrever os dois parágrafos de Maestría (ES+EN): medalha primária = +1 nível no principal; medalha secundária a 2× os kills = +1 nível no secundário; barra extra do secundário a 50%; buffs 80/40 e 100/60.
- `changelog.js` (data de hoje, `new`): ES + EN. Em `lang-pt.js`: tradução de frase inteira de cada linha nova e dos parágrafos do wiki alterados.
- Aceite: `node tools/discord_patch_notes.js --dry-run` sai 100% PT-BR.

## 5. Ordem
T1 → T2 → T4 → T3 → T5 → T6. Nada em paralelo (mesmo arquivo central). Tamanhos: T1 L, T3 M, T5 M, resto S.

## 6. Riscos
| Risco | Mitigação |
|---|---|
| Níveis secundários caem após migração | informar em `chg`; kills e `pmasteryOver` preservados |
| Forma evoluída com tipo novo (ex.: Charmander→Charizard Voador) | progresso usa tipos da **raiz**; buffs usam `mon.types` da forma atual (já era assim); documentar |
| `pmasteryOver[tipo]` antigo continha 0,3×kills do secundário | não zerar; apenas deixa de crescer assim |
| Dupla contagem de `se` | usar máximo, não soma |
| Coop/aliado | `run-ally.js` não aplica `applyRun`; conferir que campos zerados continuam inócuos |
| Cloud merge perde `doneSec` | T4 + `mergeInto` |

## 7. Validação
1. `bash tools/dev_server.sh` (se 5599 não estiver em uso) → `http://127.0.0.1:5599/dev.html?pt&dev`.
2. No console: injetar `G.DB.save.pmastery[13] = {kills:2999,done:1,medalNeed:1500}` (Weedle) e matar 1+ inimigo → toast Veneno, nível sobe 1; verificar `G.Mastery.level('poison')`.
3. Tela Maestria: aba Veneno lista Weedle em "Híbridos" com barra 50%.
4. Run com Weedle: `pl.masteryBy` presente; golpe de Veneno com 60%; HP base conforme fórmula 80/40.
5. Mono-tipo (Charmander) sem regressão; PvP sem buffs; ES/EN/PT sem espanhol vazando em PT.
6. `node tools/discord_patch_notes.js --dry-run`.
7. Build só se o dono pedir: `node tools/build.js && node tools/export_data.js && python tools/make_seo_pages.py`.

## 8. Prompt para o implementador
"Implemente o plano em `docs/plans/2026-11-18-maestria-tipo-secundario.md` na ordem T1→T6. Não saia da seção 2. Idioma do jogador: PT-BR (regra `idioma-pt-br`). Não faça commit, build nem deploy a menos que eu peça."
