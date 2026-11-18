# Template do plano de melhoria

Preencher todas as seções. Idioma do plano: **português brasileiro**. Ser concreto: arquivos, funções, strings, comandos.

```markdown
# Plano: <título curto da melhoria>

- Data: YYYY-MM-DD
- Pedido original: <colar o pedido do usuário, sem reescrever o sentido>
- Resultado visível ao jogador: <uma frase>
- Fora de escopo: <lista do que NÃO entra>

## 1. Contexto atual (como está hoje)

- Onde vive o comportamento: `caminho/arquivo.js` → `Nome.funcao` (linhas se souber).
- Fluxo atual, passo a passo (jogador faz X → código faz Y).
- Dados envolvidos (save, Firebase, `localStorage`, constantes em `js/data/…`).
- O que já existe que deve ser reutilizado (não reinventar).

## 2. Objetivo da mudança

- Comportamento novo, em termos de jogador.
- Regras numéricas/exatas (porcentagens, caps, teclas, limites).
- Idioma: textos novos em PT-BR por padrão; chave ES no código; tradução de frase inteira em `js/data/lang-pt.js` na mesma entrega. Outros idiomas só se o pedido incluir.

## 3. O que não se deve fazer

Lista explícita, por exemplo:

- Não editar `index.html` à mão (só `dev.html`; `index.html` sai do `tools/build.js`).
- Não colocar PT-BR como string-fonte no JS/HTML (quebra o i18n; a chave é espanhol).
- Não enviar Discord em espanhol/inglês.
- Não mexer em Firebase Identity Platform, Cloudflare pago, updater.js, `version.json` à mão.
- Não refatorar arquivos vizinhos “já que está mexendo”.
- Não alterar balanceamento / saves / ranking a menos que a task peça.
- <itens específicos desta melhoria>

## 4. Arquivos que serão tocados

Tabela:

| Arquivo | Por quê | Task |
|---------|---------|------|
| `js/...` | ... | T1 |

Arquivos que **não** tocar, e por quê.

## 5. Tasks (ordem de implementação)

Cada task no formato abaixo. Uma task = um passo que um modelo fraco consegue fechar sem adivinhar. Preferir 1–3 arquivos por task.

### Task T1 — <nome>

- **Dependências:** nenhuma / T0
- **Arquivos:** `a.js`, `b.js`
- **Contexto para o implementador:** <como o código atual funciona neste ponto; trecho de padrão a copiar>
- **Fazer:**
  1. ...
  2. ...
- **Não fazer:** ...
- **Textos (se houver):**
  - Chave ES: `...`
  - PT-BR: `...`
  - EN (changelog): `...`
- **Critérios de aceite:**
  - [ ] ...
  - [ ] Com idioma PT-BR o jogador não vê espanhol neste fluxo
- **Validação desta task:**
  - Comando: `...`
  - Browser: `http://127.0.0.1:5599/dev.html?dev` — passos clicáveis
  - Idiomas a checar: PT (padrão), e o idioma que o pedido afetar
  - O que deve acontecer / o que não deve

Repetir T2, T3, … incluindo no fim, se couber:

- Task de changelog (`js/data/changelog.js` data de hoje, `new` / `chg` / `fix`) + `lang-pt.js` frase inteira
- Task de regressão (coop, save, mobile) se a mudança puder quebrar isso

## 6. Critérios de aceite globais

O que precisa ser verdade quando **todas** as tasks estiverem [x]:

- [ ] Fluxo feliz
- [ ] Bordas (vazio, máximo, desligado, `?dev`, sem save)
- [ ] PT-BR completo; ES/EN não quebrados
- [ ] Changelog só se for mudança de jogo visível
- [ ] Sem texto de jogador hardcoded sem `G.T` / `G.I18n.pick`

## 7. Validação final (o implementador executa)

1. Servidor: se a porta 5599 já escuta, não levantar outro; senão `bash tools/dev_server.sh`.
2. URL: `http://127.0.0.1:5599/dev.html?dev`
3. Roteiro ponta a ponta (cliques, teclas, o que olhar na tela). Incluir pelo menos:
   - caminho feliz
   - um caso de erro/borda
   - conferir o mesmo fluxo com idioma PT-BR (Ajustes) e, se mexeu em i18n, ES ou EN
4. Se houver changelog: `node tools/discord_patch_notes.js --dry-run` e confirmar JSON 100 % PT-BR (não enviar).
5. Não precisa `tools/build.js` salvo se o plano pedir artefato gerado.

## 8. Ordem e tamanho

- Ordem: T1 → T2 → …
- O que pode ser paralelo (se nada) escrever “nada em paralelo”.
- Estimativa relativa: S/M/L por task.

## 9. Riscos e regressões

| Risco | Por que pode acontecer | Como o implementador evita / testa |
|-------|------------------------|-------------------------------------|
| ... | ... | ... |

Pontos frágeis típicos deste repo, só se aplicarem: cooperativo/PvP, captura de ajudante, i18n por chave ES, Novidades/Discord, cloud save, `updater.js`.

## 10. Decisões já tomadas

- <escolha A em vez de B, e por quê>
- Se algo ficou em aberto: **não** deixar implícito — ou decidir no plano com recomendação, ou marcar como bloqueio para o dono.

## 11. Prompt curto para o modelo implementador

Parágrafo de 5–10 linhas que o dono pode colar no Agent, apontando este arquivo:

“Implemente o plano em `docs/plans/<arquivo>.md` na ordem das tasks. Não saia do escopo da seção 3. Feche os critérios de aceite de cada task antes da próxima. Idioma do jogador: PT-BR (regra `idioma-pt-br`). Não faça deploy nem commit a menos que eu peça.”
```
