# PokéSurvivor — como se trabalha e se publica

Normas fixas do dono do projeto. Valem SEMPRE.

A língua principal do projeto e do jogador é **português brasileiro**. Espanhol é só chave técnica do i18n e opção em Ajustes. Ver `.cursor/rules/idioma-pt-br.mdc`.

## Publicar uma versão
1. Edita-se `dev.html` (nunca `index.html`, que é gerado).
2. `node tools/build.js && node tools/export_data.js && python tools/make_seo_pages.py`
   - `build.js` gera `index.html`, `js/app.min.js` e **`version.json`** (a impressão digital desta versão).
3. Commit (sem "Co-Authored-By" nem assinatura de IA) e `git push origin main` só quando o dono pedir.

Se pedirem **deploy** / publicar em produção: seguir a skill do repo
`.cursor/skills/pokesurvivor-deploy/SKILL.md` (build, commit, push e webhook EasyPanel;
atalho: `bash tools/deploy.sh` para build + webhook).

## Atualização automática dos jogadores (obrigatório)
Ao publicar, todos os jogadores devem passar à versão nova sem perder nada
(`js/core/updater.js`, olha `version.json` a cada 5 min):
- **Fora de partida** (menu, sala de cooperativo incluída): aviso de 5 s e a página recarrega.
  Se estiver no gacha, na loja de melhorias, nos ajustes ou escrevendo num campo, espera terminar.
- **Em partida**: não se mexe. Ao acabar, a run grava como sempre e, ao voltar ao menu, recarrega.
- Antes de recarregar sobe-se à nuvem o que estiver pendente.
Não remover `updater.js` nem a escrita de `version.json` em `tools/build.js`.

## Novidades (changelog)
Cada mudança de jogo ou correção de bug também vai em `js/data/changelog.js`
(espanhol e inglês, em `new` / `chg` / `fix` da data de hoje) **e**, na mesma alteração,
a tradução de frase inteira em `js/data/lang-pt.js`. Sem o PT-BR, o popup Novidades e o
Discord vazam espanhol. Mudanças de servidores, base de dados ou custos NÃO entram aqui.

## Discord (patch notes)
Toda notificação ao Discord (deploy ou manual) vai **em português brasileiro**.
Cada linha nova do changelog precisa da tradução **de frase inteira** em
`js/data/lang-pt.js` antes de `node tools/discord_patch_notes.js --title "…"`.
O **título** do embed vem do dono (`--title`); não inferir do changelog — se faltar, perguntar.
Ver regra `.cursor/rules/discord-pt-br.mdc` e a skill de deploy.

## Ataques (criar, reformular, melhorar)
Qualquer trabalho em ataques (visual, funcionamento, balanceamento ou ataque novo) segue a skill
`.cursor/skills/pokesurvivor-ataques/SKILL.md`: ficha por ataque **aprovada pelo dono** antes de codar,
subagentes por fase (Claude Code: `.claude/agents/ataque-*.md`; Cursor: `.cursor/agents/ataque-*.md`), e verificação com `tools/balance/ataques_balance.js`
(DPS analítico + snapshot) e `tools/balance/combat_fingerprint.js` (A/B do combate).
Catálogo em `js/data/moves/<tipo>.js`; motor em `js/data/moves.js`; combate próprio de tipo em `js/systems/combat-<tipo>.js`.

## Servidores
- Firebase: projeto **pokesurvivor-c1c62** (fork, autenticação normal: contas grátis sem limite).
  **Nunca** ativar "Identity Platform" nem nada que o ative (funções de bloqueio, MFA,
  "Atualizar para habilitar"): cobra por usuário. Não usar o projeto pokesurvivor-free (é do jogo original).
- Cloudflare: SÓ o domínio pokesurvivor.com (comprado lá, DNS grátis). O Worker e o TURN
  (Cloudflare Realtime) saíram em 15-10-2026: o cooperativo vai só com conexão direta
  (STUN grátis do Google). Não voltar a adicionar nada pago.
- Manutenção: `MAINTENANCE` em `js/main.js` (com `?dev` dá para entrar e testar).

## Servidor local (testes no navegador)
- Porta fixa **5599** (`127.0.0.1`). URL: `http://127.0.0.1:5599/dev.html?dev`
- Subir com `bash tools/dev_server.sh` na raiz do repo. Se a 5599 já estiver em uso, o script **não** sobe outra instância.
- Não usar outras portas nem vários `http.server` ao mesmo tempo (evita dezenas de processos presos).
