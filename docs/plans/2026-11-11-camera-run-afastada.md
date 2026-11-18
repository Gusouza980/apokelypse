# Plano: câmera da run mais afastada

- Data: 2026-11-11
- Pedido original: A próxima melhoria que quero fazer é em relação a run. Hoje eu acho a câmera muito próxima e tudo acaba ficando muito grande. Queria afastar a câmera, dando um campo de visão maior ao jogador.
- Resultado visível ao jogador: numa janela 1920×1080 a escala da câmera fica em 1,7 (hoje é 2,5). O jogador vê mais terreno e os Pokémon ficam menores; barras, cartas, joystick e o resto do HUD continuam do mesmo tamanho.
- Fora de escopo: slider ou opção em Ajustes; zoom diferente no celular; mudar taxa de spawn, dano, alcance de ataque, caps de inimigos ou tamanho de sprite; HUD; cinemáticas de mega, chefe de região, julgamento e evolução; radar; previews em `tools/`; `index.html`; deploy.

## 1. Contexto atual (como está hoje)

- Onde vive o comportamento: `js/core/camera.js` → `G.Camera` (objeto inteiro, linhas 4–84). Constantes nas linhas 9 e 18. Escala calculada em `G.Camera._applyScale` (linhas 28–33).
- O jogo não tem uma câmera 3D. “Afastar a câmera” significa **mostrar mais unidades de mundo no mesmo retângulo de tela**. Isso deixa os sprites menores. O HUD é desenhado **depois** de `ctx.restore()`, em pixels de tela, e não encolhe.
- Fluxo atual:
  1. `G.Game.resize` em `js/game.js` (por volta da linha 46) mede o canvas CSS e chama `G.Camera.resize(w, h, dpr)`.
  2. `_applyScale` faz `scale = min(cssW / VIEW_W, cssH / MIN_VIEW_H) * zoom`.
  3. `this.w = cssW / scale` e `this.h = cssH / scale` são o retângulo de mundo visível.
  4. `G.Game.render` (`js/game.js`, por volta da linha 1058) faz `ctx.scale(G.Camera.scale, G.Camera.scale)`, chama `G.Camera.apply(ctx)`, desenha o mundo, restaura o contexto e só então desenha clima, vinheta e `G.HUD.draw`.
  5. Spawn, despawn de atrasados e “está na tela?” já usam `G.Camera.outerRadius()` e `G.Camera.sees`. Eles acompanham `w`/`h` sozinhos. Não há número mágico 768 espalhado no spawn.
- Números de hoje (comentário no próprio arquivo e `GDD.md` por volta da linha 470): `VIEW_W` era 640 e passou a **768** (+20%). `MIN_VIEW_H` é **420**. Proporção 768/420 = 64/35 ≈ 1,829.
- `zoom` (padrão 1) é só o punch-in de cinema. `G.Camera.setZoom` em `js/systems/mega-cine.js` (`zoomAt`, `applyZoom`, `clearZoom`) e `js/systems/region-boss.js` multiplica em cima da escala base. `setZoom(1)` significa “volta ao enquadramento normal”, não “volta aos 768 antigos”.
- O menu, a grieta, o julgamento, o modo espectador e o cooperativo usam o mesmo `G.Camera`. O fundo do menu (Pokémon vagando) também fica mais largo. Os botões do menu são HTML e não mudam de tamanho.
- Dados envolvidos: nenhum. Não há save, Firebase nem `localStorage` de zoom.
- O que reutilizar: só as duas constantes e `_applyScale`. Não criar um segundo sistema de câmera.

Referência rápida do que a tela mostra hoje, com zoom 1 (o implementador pode comparar depois):

| Janela CSS | `scale` hoje | Mundo visível hoje (`w` × `h`) |
|------------|--------------|--------------------------------|
| 1920×1080 | 2,5 | 768 × 540 |
| 1366×768 | ≈1,78 | 768 × 674 |
| 844×390 (celular deitado) | ≈0,93 | ≈909 × 420 |

Em 16:9 a largura trava em `VIEW_W`. Em tela muito larga ou celular deitado, a altura trava em `MIN_VIEW_H` e a largura de mundo passa de `VIEW_W`.

## 2. Objetivo da mudança

- Comportamento novo: o enquadramento normal da partida (e de qualquer vista que use `G.Camera`) usa escala **1,7** numa janela 1920×1080. Hoje essa janela usa escala 2,5. Os sprites ficam em **68%** do tamanho atual na tela (1,7 / 2,5). O mundo visível passa de 768×432 para cerca de 1130×636.
- Regras numéricas exatas, em `js/core/camera.js` (já aplicadas para o teste):
  - `VIEW_W`: **768 → 1130**
  - `MIN_VIEW_H`: **420 → 618**
  - Proporção continua ~64/35 (1130/618 ≈ 768/420).
  - `zoom` padrão continua **1**. Não alterar `setZoom`.
  - Em 1920×1080, `scale = 1920/1130 ≈ 1,699` (o 1,7 pedido).
- Conferência depois da mudança (zoom 1):

| Janela CSS | `scale` novo | Mundo visível novo |
|------------|--------------|--------------------|
| 1920×1080 | 1,699 | 1130 × 636 |
| 1366×768 | 1,209 | 1130 × 635 |
| 844×390 | 0,631 | ≈1338 × 618 |

- A escala **não** é fixa em toda janela. `VIEW_W` é que é fixo, para a quantidade de mundo continuar igual em qualquer tela. 1,7 é o valor numa janela 1920×1080. Numa janela mais estreita a escala desce e o mundo visível continua ~1130 de largura.
- Idioma: uma linha de changelog. Chave em espanhol; inglês na segunda coluna; frase inteira em `js/data/lang-pt.js`. Nenhum texto novo na HUD.

## 3. O que não se deve fazer

- Não editar `index.html` à mão (só `dev.html` se fosse preciso; nesta melhoria **não** editar `dev.html`).
- Não colocar PT-BR como string-fonte no JS/HTML.
- Não enviar Discord. O `--dry-run` só confere o JSON.
- Não mexer em Firebase, Cloudflare, `js/core/updater.js` nem escrever `version.json` à mão.
- Não refatorar `camera.js` (não extrair classe, não renomear `zoom`, não mudar `follow`, `apply`, `toWorld`, `sees`, `kick`, `outerRadius`).
- Não compensar a câmera mudando gameplay: `js/systems/spawner.js` (taxa, anel de spawn), `js/entities/enemy.js` (leash, `LAG_T`, distância 1400), dano, alcance, hitbox, tamanho de sprite, cap de inimigos.
- Não mudar `js/ui/hud.js`, `js/systems/weather.js`, `js/entities/player.js` (a mira `toWorld` já divide por `scale`).
- Não mudar `js/systems/mega-cine.js`, `js/systems/region-boss.js`, `js/systems/judgment.js`, `js/systems/evolve.js`. O zoom de cinema continua relativo a 1.
- Não adicionar opção em Ajustes (`js/core/settings.js`, `js/ui/settings-ui.js`).
- Não criar zoom separado para o menu ou para o celular. Um par de constantes vale para todas as vistas.
- Não editar previews em `tools/*.html` que copiam `VIEW_W` / `MIN_VIEW_H` (`tools/mewtwo-intro-preview.html`, `tools/unova-intro-preview.html`, etc.). São ferramentas locais, não o jogo.
- Não editar `GDD.md` (é histórico datado, não a spec viva).
- Não alterar o fundo de vídeo do menu nem o CSS dos botões.

## 4. Arquivos que serão tocados

| Arquivo | Por quê | Task |
|---------|---------|------|
| `js/core/camera.js` | Subir `VIEW_W` e `MIN_VIEW_H` e atualizar o comentário da linha 9 | T1 |
| `js/data/changelog.js` | Linha visível ao jogador em Novidades | T2 |
| `js/data/lang-pt.js` | Tradução da frase inteira (PT-BR e Discord) | T2 |

Arquivos que **não** tocar:

- `js/game.js` — já chama `resize` e desenha o HUD fora da transformação.
- `js/systems/spawner.js`, `js/entities/enemy.js`, `js/entities/projectile.js` — culling e spawn leem `w`/`h` em tempo real.
- `js/world/world.js` — `visibleChunks` usa `cam.left()`, `cam.w`, `cam.h`. Chunks a mais entram sozinhos.
- `js/net/coop.js` — cada cliente calcula a própria escala com as mesmas constantes. Não há campo de zoom na rede.
- `dev.html`, `index.html`, `js/app.min.js`, `version.json`.

## 5. Tasks (ordem de implementação)

### Task T1 — Afastar o enquadramento base

- **Dependências:** nenhuma
- **Arquivos:** `js/core/camera.js`
- **Contexto para o implementador:** o objeto começa assim (não reescrever o arquivo):

```javascript
G.Camera = {
  x: 0, y: 0,
  scale: 1,
  zoom: 1,                  // extra de cine (Arceus); 1 no resto
  VIEW_W: 768,              // un 20% más de vista que al principio (640)
  shake: 0,
  _sx: 0, _sy: 0,
  // ...
  MIN_VIEW_H: 420,
```

`_applyScale` já faz o trabalho:

```javascript
this.scale = Math.min(cssW / this.VIEW_W, cssH / this.MIN_VIEW_H) * (this.zoom || 1);
this.w = cssW / this.scale;
this.h = cssH / this.scale;
```

Subir as duas constantes aumenta `w` e `h` e diminui `scale`. O resto do jogo acompanha.

- **Fazer:**
  1. Trocar `VIEW_W: 768` por `VIEW_W: 1130`.
  2. Trocar o comentário dessa linha para: `// escala ~1.7 en 1920×1080 (768 daba 2.5)`. Manter o comentário em espanhol, como o resto do arquivo.
  3. Trocar `MIN_VIEW_H: 420` por `MIN_VIEW_H: 618`.
  4. Não mudar mais nada no arquivo.
- **Não fazer:** não introduzir `RUN_ZOOM`, não multiplicar `zoom` por 0,8, não alterar `_applyScale` nem `setZoom`. Um `zoom` menor quebraria as cinemáticas: elas chamam `setZoom(1)` para voltar ao normal e `setZoom(1 + 0.28 * u)` para aproximar. Com as constantes novas, `zoom === 1` já é o enquadramento afastado, e o punch-in continua em cima disso.
- **Textos (se houver):** nenhum.
- **Critérios de aceite:**
  - [ ] `G.Camera.VIEW_W === 1130` e `G.Camera.MIN_VIEW_H === 618`.
  - [ ] `G.Camera.zoom` segue nascendo em 1.
  - [ ] Nenhuma outra linha de `camera.js` mudou (diff só dessas duas constantes e do comentário de `VIEW_W`).
- **Validação desta task:**
  - Comando: se a porta 5599 já escuta, não subir outro servidor. Senão, na raiz do repo: `bash tools/dev_server.sh`.
  - Browser: `http://127.0.0.1:5599/dev.html?dev`
  - No console, depois do canvas existir (menu já serve; a câmera faz resize no boot):

```javascript
({ VIEW_W: G.Camera.VIEW_W, MIN_VIEW_H: G.Camera.MIN_VIEW_H, zoom: G.Camera.zoom, scale: +G.Camera.scale.toFixed(3), w: Math.round(G.Camera.w), h: Math.round(G.Camera.h) })
```

  - Janela perto de 1920×1080: `scale` cerca de 1,7, `w` cerca de 1130, `h` cerca de 636. Tolerância de ±2 px por barra do navegador.
  - O que não deve acontecer: `scale` ainda perto de 2,5 nessa janela (isso é o valor antigo).

### Task T2 — Novidades e PT-BR

- **Dependências:** T1
- **Arquivos:** `js/data/changelog.js`, `js/data/lang-pt.js`
- **Contexto para o implementador:** `G.CHANGELOG` em `js/data/changelog.js` é um array. A data mais nova fica no índice 0. Já existem objetos com `d: '2026-11-11'` (Shiny, Gengar, Megaevolución). Inserir um **objeto novo no índice 0**, sem editar os objetos que já estão lá. Cada linha é `[espanhol, inglês]`. A chave do dicionário é a frase espanhola **inteira**, idêntica, inclusive pontuação.
- O dicionário PT acaba perto da linha 2641 de `js/data/lang-pt.js`, no último par, antes de `});`. Acrescentar o par novo ali, com vírgula no item anterior.
- **Fazer:**
  1. No topo do array `G.CHANGELOG`, inserir:

```javascript
{ d: '2026-11-11', title: ['Cámara', 'Camera'], chg: [
  ['Durante la partida la cámara está más lejos: se ve más terreno y los Pokémon se ven más pequeños. Las barras, las cartas y el joystick siguen del mismo tamaño.',
   'During a run the camera sits farther back: you see more terrain and the Pokémon look smaller. The bars, the cards and the joystick stay the same size.']
] },
```

  2. Em `js/data/lang-pt.js`, acrescentar a tradução da frase inteira (a chave é só o espanhol, uma linha lógica):

```javascript
'durante la partida la cámara está más lejos: se ve más terreno y los Pokémon se ven más pequeños. Las barras, las cartas y el joystick siguen del mismo tamaño.':
  'Durante a partida a câmera fica mais longe: dá para ver mais terreno e os Pokémon aparecem menores. As barras, as cartas e o joystick continuam do mesmo tamanho.',
```

  A chave real começa com “Durante” maiúsculo, igual à string do changelog. O trecho acima está em minúsculo só porque esta frase do plano começou no meio da linha; **copiar do changelog**, não desta nota.
- **Não fazer:** não traduzir por pedaços; não escrever a frase PT dentro de `changelog.js`; não mudar as entradas de Shiny/Gengar/Megaevolución; não postar no Discord.
- **Textos (se houver):**
  - Chave ES: `Durante la partida la cámara está más lejos: se ve más terreno y los Pokémon se ven más pequeños. Las barras, las cartas y el joystick siguen del mismo tamaño.`
  - PT-BR: `Durante a partida a câmera fica mais longe: dá para ver mais terreno e os Pokémon aparecem menores. As barras, as cartas e o joystick continuam do mesmo tamanho.`
  - EN (changelog): `During a run the camera sits farther back: you see more terrain and the Pokémon look smaller. The bars, the cards and the joystick stay the same size.`
- **Critérios de aceite:**
  - [ ] A frase ES do changelog e a chave em `lang-pt.js` são idênticas, caractere a caractere.
  - [ ] Com o jogo em PT-BR, Novidades mostra a frase em português, sem espanhol misturado.
  - [ ] `node tools/discord_patch_notes.js --dry-run --title "Câmera"` termina sem erro de tradução e o JSON desse item está em PT-BR. Não enviar.
- **Validação desta task:**
  - Comando: `node tools/discord_patch_notes.js --dry-run --title "Câmera"`
  - Browser: `http://127.0.0.1:5599/dev.html?dev` — abrir Novidades no menu e achar a linha da câmera.
  - Idiomas a checar: PT-BR (padrão do jogador; URL com `?pt&dev` se o save local estiver em outro idioma). Não é obrigatório abrir ES/EN se o dry-run passou e a chave bate.
  - O que não deve acontecer: o script acusar frase sem tradução, ou o popup mostrar a frase em espanhol com o idioma em português.

## 6. Critérios de aceite globais

- [ ] Numa partida, cabe mais chão ao redor do jogador do que antes e o Pokémon do jogador ocupa menos da tela.
- [ ] Barras de vida, carta de nível, joystick virtual, botão de pausa e contador de dano continuam do tamanho atual (são pixels de tela).
- [ ] Inimigos continuam nascendo fora da tela, não em cima do jogador. Correr para a frente não faz um inimigo sumir enquanto ainda está visível.
- [ ] A mira do mouse continua no cursor (`G.Camera.toWorld`). Um clique/ataque vai para onde o ponteiro está.
- [ ] Não há faixa sem chão nas bordas da tela nem juntas de 1 px entre chunks enquanto o jogador anda (o arredondamento de `apply` e o `+1` de `drawGround` já existem; só confirmar).
- [ ] Megaevolução ou chefe de região, se aparecerem no teste, ainda dão um zoom de aproximação e voltam ao enquadramento novo (não ao 768 antigo). Se a run de teste não chegar lá, não forçar uma run longa: o código dessas cinemáticas não foi editado e `setZoom(1)` usa a escala nova.
- [ ] Menu: botões e o sprite grande do parceiro (HTML/`G.UI.sprite`) do mesmo tamanho. O mundo decorativo atrás pode mostrar mais mapa. Isso é esperado.
- [ ] PT-BR da linha de Novidades completo. Sem texto de jogador novo fora de `G.T` / changelog.
- [ ] Changelog só com essa mudança de câmera nesta entrega (não reescrever as outras linhas de 2026-11-11).

## 7. Validação final (o implementador executa)

1. Servidor: se a porta 5599 já escuta, não levantar outro; senão `bash tools/dev_server.sh` na raiz do repo.
2. URL: `http://127.0.0.1:5599/dev.html?dev`
3. Roteiro:
   - Entrar como convidado (`Jugar como invitado`) se não houver sessão.
   - No console, rodar o objeto da task T1 e anotar `scale`, `w`, `h`.
   - Clicar `Seleccionar dificultad`, escolher a dificuldade normal e começar a partida.
   - Andar com WASD uns 5 segundos. Confirmar: mais terreno visível, jogador menor que o costume, chão contínuo, inimigos entram pela borda.
   - Mover o mouse: o ataque ou a mira segue o cursor, não um ponto deslocado.
   - Abrir a pausa (Esc ou P) e voltar. O enquadramento não “pula” para o zoom antigo.
   - Voltar ao menu (sair da run). Os botões do menu não encolheram.
   - Abrir Novidades e ler a linha da câmera em PT-BR.
   - Borda de celular: nas ferramentas do navegador, viewport paisagem curta (exemplo 844×390). Recarregar. O jogo pede para girar se estiver em pé; deitado, a partida abre, o sprite ainda é reconhecível e o HUD não estoura a tela. Se o sprite ficar ilegível (vira mancha), **parar e reportar**. Não inventar exceção de zoom mobile nesta entrega.
   - Cooperativo: não é obrigatório abrir sala. Não houve mudança de rede. Cada cliente usa as mesmas constantes.
4. Changelog: `node tools/discord_patch_notes.js --dry-run --title "Câmera"`. Confirmar JSON 100% PT-BR. Não enviar.
5. Não rodar `tools/build.js` (não há artefato gerado nesta melhoria).

## 8. Ordem e tamanho

- Ordem: T1 → T2. A validação de jogo da seção 7 fecha depois das duas.
- Paralelo: nada. T2 não depende do número para compilar, mas a ordem evita changelog de uma câmera que ainda não mudou.
- Estimativa: T1 S, T2 S.

## 9. Riscos e regressões

| Risco | Por que pode acontecer | Como o implementador evita / testa |
|-------|------------------------|-------------------------------------|
| Cinemática de mega/chefe fica sem o close-up, ou volta para o zoom velho | Alguém multiplicou a escala por 0,8 em `zoom` ou reescreveu `setZoom` | Não tocar nesses arquivos. `zoom === 1` é o novo normal. |
| Inimigo nasce dentro da tela | Alguém “corrigiu” o anel de spawn com o raio antigo (~metade de 768) | Não editar `spawner.js`. `ringPoint` usa `G.Camera.outerRadius()`. |
| Inimigo some ainda visível, ou a tela enche demais | Leash ou taxa de spawn alterados para “compensar” | Não editar `enemy.js` nem a função `rate` do spawner. A densidade na tela cai um pouco (mesma quantidade por segundo, área maior). É o efeito pedido. Não rebalancear. |
| Mira deslocada | `toWorld` ignorado ou escala aplicada duas vezes | Não editar `player.js`. No teste, o cursor e o tiro coincidem. |
| HUD menor | Desenho do HUD passou para dentro do `ctx.scale` | Não editar `game.js` nem `hud.js`. Barras continuam grandes. |
| Junta de 1 px no chão | Escala não inteira (1366 px, celular) | Já existe arredondamento em `G.Camera.apply` e overlap em `drawGround`. Só olhar andando. Não “consertar” o mundo. |
| Mais chunks e mais sprites na tela | A vista cresce ~47% em cada eixo (768 → 1130) | Aceitar. Não mudar cap de inimigos nem qualidade gráfica. Se o FPS no canto (Ajustes → FPS, se existir o toggle `fps`) cair de forma óbvia numa janela 1080p, reportar; não otimizar nesta entrega. |
| Celular deitado com sprite pequeno demais | `scale` cai de ~0,93 para ~0,74 | Testar 844×390. Reportar se ilegível. Não criar constante extra. |
| Menu “quebrado” | O mundo de fundo mostra mais mapa | Esperado. Sprite do parceiro e botões são HTML. |
| Novidades em espanhol no Discord/PT | Chave ES diferente da frase do changelog | Copiar e colar a mesma string. Dry-run. |
| Cooperativo dessincronizado | Um cliente com constante velha | Os dois lados leem `camera.js`. Não há mensagem de zoom. Não editar `coop.js`. |

Pontos frágeis deste repo que **não** se aplicam aqui: captura de ajudante, cloud save, `updater.js`, Identity Platform. O modo espectador (`watch`) usa o mesmo `G.Camera.follow`; não precisa de task própria.

## 10. Decisões já tomadas

- Escala **1,7** em 1920×1080, pedida pelo dono para testar (`VIEW_W` 1130, `MIN_VIEW_H` 618). Hoje essa janela usa escala 2,5. O par mantém a proporção ~64/35. Se o teste ficar apertado ou largo demais, só essas duas constantes mudam.
- Uma constante global, não um zoom só no estado `playing`. O menu HTML não encolhe. Um zoom só da run brigaria com `setZoom(1)` das cinemáticas.
- Não compensar spawn nem dano. Ver mais cedo o inimigo, com menos aglomerado por pixel, faz parte do campo de visão maior.
- Sem opção no menu de Ajustes nesta entrega.
- Changelog entra na mesma entrega porque o jogador vê a diferença na partida.

## 11. Prompt curto para o modelo implementador

Implemente o plano em `docs/plans/2026-11-11-camera-run-afastada.md` na ordem das tasks. Não saia do escopo da seção 3. A mudança de jogo é só `VIEW_W = 1130` e `MIN_VIEW_H = 618` em `js/core/camera.js` (escala ~1,7 em 1920×1080), mais a linha de changelog e a frase inteira em `js/data/lang-pt.js`. Não altere spawn, HUD, mira, cinemáticas nem previews. Feche os critérios de aceite de cada task antes da próxima. Idioma do jogador: PT-BR (regra `idioma-pt-br`). Valide em `http://127.0.0.1:5599/dev.html?dev` e rode `node tools/discord_patch_notes.js --dry-run --title "Câmera"` sem enviar. Não faça deploy nem commit a menos que eu peça.
