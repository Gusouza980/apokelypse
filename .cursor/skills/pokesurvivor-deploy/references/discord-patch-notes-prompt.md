# Prompt — patch notes no Discord (Apokelypse)

Use este padrão sempre que publicar e anunciar no canal de releases. O comando
`node tools/discord_patch_notes.js` monta o embed automaticamente; o agente deve
**validar o conteúdo** antes de enviar e ajustar o changelog se a mensagem ficar
vazia, desatualizada ou confusa para jogadores.

## Objetivo

Uma única mensagem por deploy, visual consistente, linguagem clara para jogadores
(não changelog técnico de infra).

## Fonte da verdade

1. **Só o que entrou neste deploy:** por padrão o script compara `js/data/changelog.js`
   com o commit anterior (`HEAD~1`) e anuncia apenas linhas **novas** (coluna ES) que
   ainda não existiam. Assim não se repete o que já foi anunciado num deploy anterior
   no mesmo dia.
2. Hash curto em `version.json` (`v`, primeiros 8 caracteres na mensagem).
3. Título do embed = `title[0]` da **primeira** entrada do changelog que contém algum
   item novo neste deploy (traduzido para PT).

Se o deploy não tiver mudanças de jogo, **não** enviar patch notes (só `chore` de
build/servidor). Se houver mudanças de produto, o changelog **tem** que incluir as
linhas novas (ES + EN). Traduções PT-BR vêm de `lang-pt.js` / `lang-updates.js`.

Várias entradas na mesma data no changelog são permitidas (Novidades in-game mostra
cada bloco); no Discord vai só o delta do commit.

## Padrão visual (Discord embed)

| Elemento | Regra |
|----------|--------|
| **Username** | `Apokelypse` |
| **Cor da barra** | `#FFCC00` (amarelo do logo) |
| **Título** | `Apokelypse · {título curto do patch}` — `title[0]` do changelog **traduzido para português** |
| **Descrição** | Versão `` `xxxxxxxx` `` + data `YYYY-MM-DD`; frase “Já disponível em produção”; menu **Novidades**; link [Jogar agora](https://pessoal-pokesurvivor.cml7ct.easypanel.host/) |
| **Campos** | Três seções, nesta ordem, só se houver itens: `🆕 Novidades`, `🔧 Ajustes`, `🐛 Correções` |
| **Bullets** | Uma linha por item, prefixo `•`, texto em **português** (`G.I18n.t` sobre a coluna ES; ver `tools/discord_patch_notes.js`) |
| **Rodapé** | `Apokelypse · pessoal-pokesurvivor.cml7ct.easypanel.host` |
| **Timestamp** | Data do patch (`d` do changelog) |

Não usar @everyone nem @here salvo pedido explícito do dono. Não anexar arquivos;
só embed. Não misturar várias datas numa mensagem.

## Padrão de texto (conteúdo)

- Cada bullet do changelog = uma feature ou fix **visível ao jogador**.
- Frases curtas; sem “commit”, “refactor”, “Firebase”, “EasyPanel”, “webhook”.
- Novidades = coisa nova; Ajustes = balanceamento, UI, rebalance; Correções = bugs.
- Se um item for longo demais (> ~900 caracteres no campo), encurtar no
  changelog antes do deploy (Discord limita 1024 por field).

## Checklist antes de enviar

1. Build já rodou e `version.json` está atualizado.
2. Changelog inclui as linhas **deste** deploy (não reutilizar bullets já anunciados).
3. `node tools/discord_patch_notes.js --dry-run` — revisar JSON: só itens novos desde `HEAD~1`.
4. Deploy (push + webhook) OK.
5. `node tools/discord_patch_notes.js` — envio real.

## Comandos

```bash
# Pré-visualizar payload (não posta) — delta desde HEAD~1
node tools/discord_patch_notes.js --dry-run

# Enviar só o delta deste deploy (padrão)
node tools/discord_patch_notes.js

# Delta desde um commit já publicado
node tools/discord_patch_notes.js --since-commit abc1234

# Repetir um dia inteiro (exceção)
node tools/discord_patch_notes.js --date 2026-10-20 --full-entry
```

Webhook alternativo (opcional): variável de ambiente `DISCORD_PATCH_WEBHOOK`.

## Ordem no fluxo de deploy

Build → commit/push → webhook EasyPanel → **patch notes Discord** (só se houve
mudanças de jogo anunciáveis).
