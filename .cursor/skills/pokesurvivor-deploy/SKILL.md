---
name: pokesurvivor-deploy
description: >-
  Publica o PokéSurvivor: build, commit, push e webhook EasyPanel. Usar quando o
  usuário pedir deploy, publicar, fazer deploy, release ou colocar em produção
  neste repositório.
---

# Deploy PokéSurvivor (EasyPanel)

Fluxo obrigatório quando o usuário pedir **deploy** (ou equivalente: publicar, subir produção, release).

## Pré-requisitos

- Trabalhar na **raiz** do repo (`pokesurvivor`).
- Seguir `CLAUDE.md`: editar só `dev.html` (nunca `index.html` à mão); changelog de jogo em `js/data/changelog.js` **e** tradução PT-BR de frase inteira em `js/data/lang-pt.js` na mesma alteração.
- **Não** incluir no commit: `.env`, credenciais, `tools/out/`, scripts/sprites experimentais não pedidos.
- Commits **sem** "Co-Authored-By" nem assinatura de IA.
- Conventional Commits (`feat`, `fix`, `chore`, etc.).

## Passo 1 — Build

Da raiz do repo, **nesta ordem** (usar `python3`, não `python`):

```bash
node tools/build.js && node tools/export_data.js && python3 tools/make_seo_pages.py
```

Confirma que gerou/atualizou pelo menos: `index.html`, `js/app.min.js`, `version.json` (e páginas SEO se aplicável).

## Passo 2 — Git (commit + push)

1. `git status` e `git diff` — entender o que vai publicar.
2. **Se não houver nada para commitar** (working tree limpa, branch em dia): pular commit e ir ao push só se necessário; se já está pushed, ir ao passo 3.
3. **Se houver mudanças**: stage só arquivos do jogo + artefatos de build (ex.: `dev.html`, `js/**`, `css/**`, `index.html`, `en/index.html`, `version.json`, páginas SEO geradas). **Não** dar `git add` em lixo local.
4. Mensagem de commit em 1–2 frases (foco no *porquê*). Exemplo:

```bash
git commit -m "$(cat <<'EOF'
fix: descrição curta do que vai para produção.

EOF
)"
```

5. `git push origin main` (não force push).

Se o push falhar, **não** chamar o webhook até resolver.

## Passo 3 — Webhook EasyPanel

Disparar deploy no servidor (POST, sem body obrigatório):

A URL fica em `.env` (`EASYPANEL_DEPLOY_URL`), que o git ignora. O script lê esse arquivo:

```bash
bash tools/deploy.sh --hook-only
```

- O script usa `curl -sf`: falha se HTTP ≥ 400 — reportar o erro ao usuário.
- Se o host não responder, informar e sugerir rede/firewall; o push já pode ter ido ao Git.

Atalho (só build + webhook, **sem** git): `bash tools/deploy.sh --hook-only` após build manual.

Script completo build + webhook: `bash tools/deploy.sh` (git continua manual neste script).

Build + webhook + Discord: `bash tools/deploy.sh --discord` (git continua manual).

## Passo 4 — Patch notes no Discord

Anunciar no canal de releases **depois** do webhook OK, **somente** se o deploy
inclui mudanças de jogo (entrada correspondente em `js/data/changelog.js`).
Infra, build vazio ou só servidor → pular este passo.

**Idioma obrigatório:** português brasileiro em 100 % do embed (regra do repo
`.cursor/rules/discord-pt-br.mdc`). **Proibido** publicar patch notes em espanhol
ou misturado.

**Padrão visual e de mensagem:** seguir integralmente
`references/discord-patch-notes-prompt.md` (embed amarelo `#FFCC00`, seções
🆕 Novidades / 🔧 Ajustes / 🐛 Correções, versão + link do fork em EasyPanel).
Cada linha nova do changelog (coluna ES) precisa de tradução **de frase inteira**
em `js/data/lang-pt.js` (ou `lang-updates.js`). O script aborta se faltar tradução
ou se detectar espanhol no payload.

**Título do embed (obrigatório):** não inferir do changelog. Se o usuário pediu deploy
e **não** deu o título curto em PT-BR, **perguntar** e só então rodar o script.
Usar `--title "…"` em todo `--dry-run` e envio (ou `DISCORD_PATCH_TITLE`).

1. Conferir que `js/data/changelog.js` tem **só as linhas novas deste deploy** (pode ser
   uma entrada extra no mesmo dia; o in-game Novidades aceita vários blocos por data).
2. Pré-visualizar (obrigatório): o `--dry-run` deve listar **apenas** o delta desde o
   commit anterior, não itens já anunciados em deploys passados.

```bash
node tools/discord_patch_notes.js --dry-run --title "Título curto que o dono passou"
```

3. Se o JSON estiver correto, enviar (mesmo `--title`). Por padrão usa
   `HEAD~1` como base; após push, isso é o commit **antes** do deploy atual.

```bash
node tools/discord_patch_notes.js --title "Título curto que o dono passou"
```

4. Repetir anúncio de um dia inteiro (exceção, não usar no fluxo normal):

```bash
node tools/discord_patch_notes.js --date YYYY-MM-DD --full-entry
```

5. Base explícita do delta: `--since-commit <hash>` (ex.: commit já publicado antes deste).

Webhook em `.env` (`DISCORD_PATCH_WEBHOOK`), fora do git. Sem essa variável o envio falha.

## Passo 5 — Resposta ao usuário

Informar de forma curta:

- Hash/versão de `version.json` após o build.
- Commit publicado (hash + mensagem) ou “nada novo para commit”.
- Se o webhook retornou OK (exit 0 do curl).
- Se patch notes foram enviadas ao Discord (data do changelog + `--dry-run` revisado).

## Erros comuns

| Problema | Ação |
|----------|------|
| Build falha | Corrigir, repetir build; não fazer push/webhook. |
| Hook falha após push OK | Avisar; código já está no remoto — redeploy manual no EasyPanel se preciso. |
| Só artefatos de build mudaram | Commit `chore: build` ou junto com o commit de feature anterior se ainda unstaged. |

## Quando **não** usar

- Usuário pediu só **build** ou só **commit** — seguir pedido literal, sem webhook.
- Branch que não é `main` — confirmar com o usuário antes de push/deploy.
