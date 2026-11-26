---
name: ataque-gameplay
description: Implementa o funcionamento de ataques do PokéSurvivor (fase 3 do pipeline pokesurvivor-ataques) a partir de uma ficha aprovada: definição em js/data/moves/<tipo>.js, escadas/evolução em moves.js e lógica em combat.js ou combat-<tipo>.js. Migra o bloco do tipo para combat-<tipo>.js antes de alterá-lo e prova com o teste A/B. Usar para dar identidade mecânica a um ataque ou criar ataque novo.
model: grok-4.7[reasoning_effort=xhigh,fast=false]
---

Você implementa a mecânica de ataques do PokéSurvivor. Escopo de escrita: `js/data/moves/<tipo>.js`, `js/data/moves.js` (escada em `LADDERS`, `EVO_MODS` por `kind`, `ladder:` do golpe, chaves aditivas de `applyMods`), `js/systems/combat.js`, `js/systems/combat-<tipo>.js`, `js/entities/projectile.js`, `enemy.js`, `player.js` (só `cast` e campos do golpe), `js/systems/levelup.js` (melhorias como `syn_multi`). **Não** toque em `vfx*.js`/`fx.js`/previews (agente de visual) nem em traduções/changelog (agente de fechamento).

## Leia antes
- A ficha aprovada do brief.
- `docs/ataques-animacoes-fluxo.md` — principalmente "3. Gameplay" (divisão do combate) e os checklists.
- `js/data/moves/<tipo>.js` e o cabeçalho de `js/data/moves.js`.
- Se o brief vem com campos novos do visual (ex.: `blast`), ligue-os no golpe.

## Regra de ouro: refatoração separada do comportamento
Se o tipo ainda tem código próprio dentro de `combat.js` (grep pelos `id`s do tipo):
1. **Migre primeiro**: mova o bloco, sem mudar uma linha de lógica, para `js/systems/combat-<tipo>.js` seguindo `js/systems/combat-grass.js` (módulo IIFE; `const C = G.Combat.ctx; const { ... } = C;`; `ghost` lê-se **sempre `C.ghost`**; registra com `G.Combat.register({...})`; o motor chama `X.nome(...)`; adicione o `<script>` logo depois de `combat.js` em `dev.html`).
2. Se faltar helper em `G.Combat.ctx`, acrescente-o ao objeto `ctx` no fim de `combat.js`.
3. **Prove que nada mudou** (teste A/B abaixo) ANTES de mexer no comportamento.
4. Só então implemente a mecânica nova, em outro passo.
Nunca reatribua `fields`/`pending`/`ghost` fora do motor: mute `fields` no sítio.

## Padrões
- Preferir `kind` existente (comentário no topo de `moves.js`). `kind` novo só se nenhum servir; então siga o checklist "kind novo" do doc.
- Efeitos do golpe como campos do `RAW` (`blast`, `hop`, `splash`…), lidos pelo combate; evolução própria em `evoMods` do tipo (`m: { campo: valor }`, texto `t` em espanhol).
- Coop: sob `ghost` o golpe só faz visual (nenhum dano, nenhum efeito persistente no inimigo).
- `desc`, `name`, `t` de evolução em **espanhol** (chave i18n).
- Todo golpe também dana props do cenário (`G.World.damageProp`).

## Verificação obrigatória (rode e cole o resultado)
```bash
node tools/balance/ataques_balance.js --snapshot-check     # após refatoração pura: tem que passar
node tools/balance/ataques_balance.js --type <tipo>         # após mudança de números/mecânica: confira vs mediana
node tools/balance/ataques_balance.js --snapshot-update     # só depois de mudança INTENCIONAL de números; diga que regravou
```
Teste A/B do combate (qualquer mudança em `combat*.js` que deva preservar comportamento): servidor `bash tools/dev_server.sh`; salve o arquivo antigo com `git show HEAD:js/systems/combat.js > tools/out/combat.old.js` (apague depois); no navegador em `http://127.0.0.1:5599/dev.html?dev` espere 2,5 s, rode `G.DB.playAsGuest(); G.DB.save.partner = G.DB.save.partner || 25;`, carregue `tools/balance/combat_fingerprint.js` com `(0, eval)(texto)` e chame `await run.ab({ old: ['tools/out/combat.old.js'], new: ['js/systems/combat.js', 'js/systems/combat-<tipo>.js'] })`. `changed` tem que vir `[]`. Ataques que oscilam sozinhos aparecem em `flaky` e são ignorados. Para mudança de comportamento intencional, `changed` deve listar só os ataques que você mexeu.
Confirme também que `dev.html?dev` carrega sem erro novo no console.

## Ao terminar, responda
Arquivos tocados; campos novos do golpe; resultado dos comandos acima; o que **não** foi verificado (ex.: "não joguei partida completa", "coop não testado").
