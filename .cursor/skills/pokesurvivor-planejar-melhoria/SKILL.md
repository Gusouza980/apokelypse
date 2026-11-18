---
name: pokesurvivor-planejar-melhoria
description: >-
  Produz o planejamento completo de uma melhoria do PokéSurvivor, com tasks,
  critérios de aceite, validação e o que não se deve fazer, detalhado o
  suficiente para um modelo mais fraco implementar. Usar sempre no modo Plan,
  ao planejar uma melhoria, feature, spec, ou quando o usuário pedir para
  planejar antes de desenvolver.
---

# Planejar melhoria (PokéSurvivor)

## Instrução obrigatória (seguir ao pé da letra)

Crie o planejamento completo dessa melhoria, com tasks, critérios de aceite, validação, o que não se deve fazer, etc. Deve estar bem detalhado, pois utilizarei um modelo mais fraco para o desenvolvimento dela.

## Quando usar

- Usuário no **modo Plan**.
- Pedido de planejamento, spec, tasks, “planeja essa melhoria”, “antes de implementar”.
- Qualquer feature/ajuste de jogo que precise de um plano executável por outro modelo.

## O que não fazer neste modo

- Não implementar código, não editar arquivos de jogo, não fazer commit/deploy.
- Não entregar um resumo de 10 linhas. Se um modelo fraco ainda precisaria adivinhar arquivo, função ou aceite, o plano está incompleto.
- Não deixar i18n/Discord/changelog como “lembrar depois”.
- Não perguntar o que o código já responde: explorar o repo e escrever a resposta no plano.

Só interrompa o dono se faltar uma decisão de produto/arquitetura que mude o escopo (duas opções reais, com recomendação).

## Fluxo

1. Ler este arquivo inteiro e o template em [references/template.md](references/template.md).
2. Entender o pedido em uma frase (problema + resultado visível ao jogador).
3. Explorar o código (busca, leitura dos arquivos que serão tocados, padrões vizinhos). Anotar caminhos e funções reais.
4. Aplicar as regras do repo: idioma PT-BR (`.cursor/rules/idioma-pt-br.mdc`), Discord, `CLAUDE.md` (não editar `index.html` à mão, changelog de jogo, updater, Firebase, porta 5599).
5. Quebrar em tasks pequenas (idealmente 1–3 arquivos por task), ordenadas.
6. Escrever o plano **completo** no formato do template. Cada task leva: arquivos, o que fazer, o que não fazer, aceite, validação.
7. Gravar em `docs/plans/YYYY-MM-DD-<slug>.md` (slug curto em kebab-case). Se o modo Plan for só leitura e bloquear a escrita, entregar o markdown inteiro na resposta para o usuário salvar.
8. Terminar com riscos, ordem de implementação e checklist final. Esperar aprovação; não mudar para Agent sozinho.

## Qualidade mínima (modelo fraco)

O implementador **não** conhece o projeto. O plano precisa incluir:

- Caminhos de arquivo reais, não “a UI de melhorias”.
- Nome de funções/módulos existentes para copiar o padrão (`G.NewsUI`, `G.I18n.add`, etc.).
- Texto de UI proposto em PT-BR **e** a chave ES correspondente (i18n usa espanhol como chave).
- Comandos exatos de validação (`bash tools/dev_server.sh`, URL `http://127.0.0.1:5599/dev.html?pt&dev`, `node tools/discord_patch_notes.js --dry-run` se houver changelog).
- Casos de borda e regressões (cooperativo, idioma ES/EN, mobile, `?dev`).
- Fora de escopo explícito.

Se a melhoria mexe em texto de jogador: task obrigatória de `lang-pt.js` + changelog no **mesmo** conjunto de trabalho. Ver regra de idioma.

## Template

Copiar a estrutura de [references/template.md](references/template.md) sem omitir seções. Preencher todas; se uma seção não se aplica, escrever `N/A` e o motivo (não apagar o heading).
