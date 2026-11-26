# Plano: desempenho da partida (medir, aliviar o quadro, batch opt-in)

- Data: 2026-11-20
- Pedido original: analisar a arquitetura e pensar uma estratégia de app multiplataforma por causa do limite de desempenho no navegador. Em seguida: "Perfeito. Monte esse plano de melhorias de performance em um .md para eu pedir para outra IA analisar e validar também". O plano pedido é o da fase de motor (medir, encaixar desenho em lote sem reescrever o combate, provar com o fingerprint que a luta não muda, e deixar medido o que aconteceria com mais Pokémon na tela).
- Resultado visível ao jogador: a run normal continua com as mesmas regras e o mesmo teto de 64 Pokémon (96 em Ultra/Hyper). Partículas deixam de alocar um objeto novo a cada faísca. A sombra deixa de ser um `ellipse` por pé e passa a ser a mesma elipse já rasterizada. Com `?dev&batch=1`, props e Pokémon do miolo da cena saem num canvas WebGL transparente entre o chão e os ataques; sem essa flag o quadro é o de hoje. O teste `G.Game.debugStress(n)` (só `?dev`) enche a tela de bonecos que não lutam, para ler o custo de 64 / 128 / 256 / 400 corpos.
- Fora de escopo: Electron, Tauri, Capacitor, Godot, Unity, PixiJS, npm e qualquer `package.json`. Subir `BASE_CAP` em produção (task T8, bloqueada no dono). Mudar dano, recarga, spawn, densidade, vida, XP, ranking, save, Firebase, WebRTC, ofuscador, `updater.js`. Reescrever VFX de ataque (`js/entities/vfx*.js`, `js/systems/combat-*.js`). Portar o jogo para app nativo.

## 1. Contexto atual (como está hoje)

Motor: JavaScript puro, sem dependências de runtime. `dev.html` carrega ~183 scripts na ordem; `tools/build.js` junta, minifica (Terser) e ofusca. Não editar `index.html`.

Loop e orçamento, em `js/game.js`:

- `loop` → `frame` → `update` → `render`. `requestAnimationFrame`. O `dt` de simulação é `Math.min(1/30, real)` (`frame`, ~1066).
- Contadores já existentes, ligados com Ajustes → FPS e, em `?dev`, a linha `map ene cmb prj fx drw` (`render`, ~1507–1516).
  - `profMap`: `World.drawGround`.
  - `profEne`: `EnemyMgr.update` + invasão + `rebuildGrid` (~1270–1275).
  - `profCmb`: `Combat.tick` + `Combat.resolve`.
  - `profPrj`: `Projectiles.update` (a simulação, não o desenho).
  - `profFx`: `FX.update`.
  - `profDrw`: desenho da cena + projéteis + campos de ar + `FX.draw`, menos o mapa. Está misturado. Não separa sprite de vetor.
- Resolução interna: `resize` (~52–59). Qualidade alta limita o DPR a 1,5; média a 1,25; baixa a 1. `G.Settings.fx` é 0, 1 ou 2 (`js/core/settings.js`). No automático, 3 s abaixo de 45 FPS descem um nível.
- Teto de inimigos: `js/systems/spawner.js` `BASE_CAP = 64` (comentário: já foi 420 e a tela travava). `DENSITY = 0.24`. Ultra/Hyper multiplicam o teto por 1,5 (`js/data/tiers.js` `enemyCapMul`). O spawner só cria enquanto `count < cap()` (~230). `spawnBoss` não olha o teto.

Desenho, um único `<canvas id="game">` 2D (`css/style.css` linha 61). `render` (~1441):

1. `setTransform(dpr)`, `clearRect`, `imageSmoothingEnabled = false`.
2. `scale(Camera.scale)` + `Camera.apply` (arredonda a translação para pixel físico: `js/core/camera.js` 57–63). `VIEW_W = 1130`.
3. `drawScene` (~1333): chão em `drawImage` de chunk (`world.js` `drawGround` ~686), líquido em `fillRect` (`drawLiquid` ~722), hazards com `ellipse` (`hazards.js` `draw` ~96), campos de chão com `ellipse` e VFX (`combat.js` `drawGroundFields` ~1930), pickups com `ellipse`/`arc` (`pickup.js` `draw` ~173), depois lista ordenada por Y misturando `World.drawProp` (`drawImage`, ~762) e `ent.draw`.
4. Cada item do Y-sort faz `ctx.save` / `restore` (`game.js` 1417–1424).
5. Ainda dentro da câmera: `Projectiles.draw` (elipse de sombra + `G.VFX.draw` / `PROJ_DRAW`, `projectile.js` ~177), `Combat.drawAirFields`, `FX.draw`.
6. Fora da câmera: clima, vinheta, HUD, flash.

Sprite de Pokémon: `Animator.draw` em `js/core/sprites.js` ~400–448. Um `drawImage` da folha (e outro da cópia branca no flash). Sombra: `Sprites.drawShadow` ~285–293, um `ellipse` por chamada. Folhas: teto 200, orçamento 220 MB (110 MB em celular / `deviceMemory <= 4`). `dropSheet` ~139 zera o `src` da imagem.

`Enemy.draw` (~1136) desenha aura em `ellipse` para chefe, shiny, dourado e campeão, depois sombra e `anim.draw`. Ramo `capturable` e `cineXform` usam `translate`, `scale`, `rotate` e `ctx.filter`.

Áudio é Web Audio sintetizado (`js/core/audio.js`). Não entra neste plano.

Rede e save não entram. Partida de teste já tem gancho: `snapshotRun` grava `devTest: devTestNow()` (`game.js` ~443 e ~457). Com `devTest`, o pagamento de moedas é 0 e não há recorde (`applyPayout` ~503–514) e não sobe ranking (`endRun` ~604). Hoje `devTestNow` só é verdade para invasão e laboratório de sprite.

Fingerprint de regressão do combate (não mede FPS e não olha pixel):

- Arquivo: `tools/balance/combat_fingerprint.js`.
- Roda no navegador, em `dev.html?dev`, já no menu.
- Para cada ataque: 10 s a 60 Hz, 10 inimigos parados, `Math.random` com semente. Devolve dano, golpes, campos, projéteis.
- O próprio arquivo diz que a base salva entre recargas não é reproduzível. Usar `run.ab` na mesma página.
- O desenho amostrado a cada 15 quadros vai para um canvas 2D à parte (`getContext('2d')`). Qualquer mudança em `draw` que exija WebGL quebra esse `guard('draw')` se o caminho 2D deixar de existir. Por isso o 2D continua sendo o caminho padrão e o WebGL é opt-in.

Por que não dá para "ligar WebGL" no canvas inteiro: Canvas 2D e WebGL não se intercalam no mesmo canvas sem cópia. O Y-sort mistura `drawImage` (prop, sprite) com `ellipse` (aura, hazard, pickup, campo). Um batch que engole o quadro cai no fallback o tempo todo, porque hazard, campo e pickup usam path em quase toda run. O batch deste plano cobre só o miolo ordenado por Y (prop + Pokémon), numa camada transparente. Chão, líquido, hazard, campo e pickup ficam no canvas de baixo. Ataques, `FX` e HUD ficam no canvas de cima, como já são desenhados depois do Y-sort.

## 2. Objetivo da mudança

- Run normal, sem query de teste: mesmas regras, mesmo `BASE_CAP`, mesmo dano. Menos lixo por partícula. Sombra equivalente à elipse de hoje.
- `?dev` + contador de FPS: a linha de tempos passa a separar `solo`, `ysort`, `prjD`, `fxD`. No console, `G.Perf.summary()` devolve mediana e p95 desses tempos e a contagem de operações do miolo (drawImage, fillRect, ellipse, filter, outro).
- `?dev` + `G.Game.debugStress(128)` (também 64, 256, 400): apaga os selvagens da run, cria N Rattata parados no meio da tela, marca a run como teste (`devTest`), não dá moeda nem ranking. Os bonecos não andam, não batem e ignoram dano.
- `?dev&batch=1` durante a run: liga a camada WebGL do miolo. Sem a flag, ou se `getContext('webgl')` falhar, ou se no quadro houver entidade com `cineXform` ou `capturable`, o miolo desenha em 2D como hoje.
- Prova de que o combate não mudou: `run.ab` com `changed: []` nos arquivos de combate que não devem ser editados (a lista de `old` e `new` é a mesma, porque combate não muda; ver T6). A prova visual é o roteiro da seção 7, não o fingerprint.

Números que o implementador não inventa:

- `debugStress(n)`: `n` inteiro, preso a 1..400. Dex fixo 19 (Rattata). `spd = 0`, `dmg = 0`, `xp = 0`, `hp` alto, `stressDummy = true`.
- Grade: colunas de 36 px de mundo, linhas de 28, centrada em `pl.x, pl.y`, para caber na vista (`Camera.VIEW_W` 1130, alto mínimo 618).
- Textura da sombra: no máximo 48 entradas numa `Map`, chave `` `${rx}|${ry}` `` com `rx` e `ry` arredondados ao pixel. Acima disso, apaga a mais antiga (`keys().next()`).
- WebGL: filtro `NEAREST`. Uma textura por `HTMLImageElement` ou `HTMLCanvasElement`, guardada em `WeakMap`. No `dropSheet`, soltar a textura da folha e a da cópia branca (`img._wb` não existe; a cópia está no `WeakMap` `whites` de `sprites.js` — chamar `G.Batch.forget` na imagem e, se `whites.get(img)`, nela também, antes de `whites.delete`).

Idioma: nenhum texto novo de jogador nas tasks T1–T6. T7 é o changelog, com chave ES e frase inteira em PT-BR.

## 3. O que não se deve fazer

- Não editar `index.html` à mão. Script novo entra em `dev.html` dentro de `<!-- scripts:begin -->`.
- Não criar `package.json`, não dar `npm install`, não importar Pixi, three.js ou reg packer.
- Não mudar `js/systems/combat.js`, `js/systems/combat-*.js`, `js/data/moves/`, `js/entities/vfx*.js`, `js/entities/vfx.js`.
- Não mudar `BASE_CAP`, `DENSITY`, `DMG_K`, `XP_K`, `hpK`, `milestoneHpMul` em `spawner.js`. Isso é a T8, e a T8 não se implementa neste plano.
- Não mudar fórmula de dano, `hurt` de inimigo que não seja o `return` imediato do `stressDummy`, nem `Player.hurt`.
- Não desenhar o chão, o líquido, o hazard, o campo de chão, o pickup, o projétil, o `FX` ou o HUD no canvas WebGL.
- Não substituir o canvas `#game` por WebGL. `#game` continua 2D e continua sendo o alvo de `Camera.toWorld` (`camera.js` usa `document.getElementById('game')`).
- Não deixar o batch ligado sem `?dev&batch=1`.
- Não fazer o fingerprint passar a desenhar em WebGL. O `draw` amostrado tem de continuar aceitando `CanvasRenderingContext2D`.
- Não colocar PT-BR como string-fonte. O changelog usa espanhol na coluna ES e a frase inteira em `js/data/lang-pt.js`.
- Não mandar Discord. Não rodar `tools/build.js` salvo se for preciso conferir que o script novo entra no bundle; o padrão da validação é `dev.html`.
- Não refatorar `enemy.js` além do gancho `stressDummy`, nem `game.js` além dos pontos citados nas tasks.
- Não mexer em Firebase, `updater.js`, `version.json`, `firestore.rules`, Identity Platform.
- Não ofuscar menos nem mais: `tools/build.js` fica como está.

## 4. Arquivos que serão tocados

| Arquivo | Por quê | Task |
|---------|---------|------|
| `js/core/perf.js` | Novo. Mediana, p95, contagem de ops. Só age em `?dev`. | T1 |
| `dev.html` | Incluir `js/core/perf.js` logo após `js/core/diag.js`. Incluir `js/core/batch.js` logo após `js/core/sprites.js`. | T1, T5 |
| `js/game.js` | Timers separados; `debugStress`; `stressOn` dentro de `devTestNow`; classe `batch-on` no `body`; partir o `render` quando o batch está ativo. | T1, T5 |
| `js/entities/enemy.js` | `stressDummy` em `hurt` e `update`. | T1 |
| `js/entities/fx.js` | Piscina das partículas `parts` (o array de quadrados). | T2 |
| `js/core/sprites.js` | `drawShadow` usa elipse cacheada; `dropSheet` avisa `G.Batch.forget` se existir. | T3, T5 |
| `js/entities/projectile.js` | As duas elipses de chão (preta e vermelha) viram elipse cacheada. O `G.VFX.draw` não muda. | T3 |
| `js/core/batch.js` | Novo. Canvas WebGL, shader, textura por imagem, submit de quad, fallback. | T5 |
| `css/style.css` | Pilha `#game-back` / `#game-gl` / `#game` só com `body.batch-on`. | T5 |
| `js/data/changelog.js` | Uma linha `chg` na data de hoje. | T7 |
| `js/data/lang-pt.js` | A mesma frase ES → PT-BR, inteira. | T7 |

Arquivos que não tocar, e por quê:

- `index.html`, `js/app.min.js`, `version.json`: gerados pelo build.
- `js/systems/spawner.js`: teto e densidade são balanceamento. T8 descreve a mudança e não se aplica agora.
- `js/systems/combat*.js`, `js/entities/vfx*.js`, `js/data/moves/*`: fingerprint e visual de ataque.
- `js/net/*`, `js/core/db.js`, `js/core/firebase-config.js`: save e cooperativo.
- `js/main.js` `NEED`: `Perf` e `Batch` não entram na lista. Se o script falhar, a run segue sem eles (`G.Perf &&`, `G.Batch &&`).
- `css/mobile.css`, `css/run.css`: z-index do chrome da run já é 8 (`run.css` linha 6). O canvas de batch fica em z-index 1–3. Não rebaixar o chrome.

## 5. Tasks (ordem de implementação)

### Task T1 — Medir o quadro e o teste de horda

- **Dependências:** nenhuma
- **Arquivos:** `js/core/perf.js`, `dev.html`, `js/game.js`, `js/entities/enemy.js`
- **Contexto para o implementador:** `?dev` já é `/\bdev\b/.test(location.search)` em `game.js` (overlay de FPS ~1513, `debugStuck` ~1742). Funções de teste setam `tampered = true` para a partida não contar como limpa (`clean` ~654). `devTestNow` (~443) é o gancho que zera moeda e ranking. `G.EnemyMgr.clear`, `add`, `all` estão no return de `enemy.js` ~1543. `hurt` começa em ~284. `update(dt, pl)` do inimigo começa em ~584. Não usar `Spawner.spawnOne`: ele respeita o teto, rola shiny e elite.
- **Fazer:**
  1. Criar `js/core/perf.js` com `G.Perf = (() => { ... })()`. API:
     - `on()` → verdadeiro só se `/\bdev\b/.test(location.search)`.
     - `time(name, fn)` → se `!on()`, só chama `fn()`. Senão mede `performance.now()` ao redor e soma em `cur[name]`.
     - `count(name, n)` → se `on()`, soma `n` (padrão 1) em `curCount[name]`.
     - `endFrame()` → se `on()`, empurra uma cópia de `cur` e de `curCount` para um anel de 180 quadros e zera os acumuladores.
     - `summary()` → se o anel estiver vazio, `{ frames: 0 }`. Senão `{ frames, med, p95, ops }`. `med` e `p95` são um número por chave de tempo, em ms, com 2 casas. p95 = valor na posição `floor(0.95 * (n-1))` da lista ordenada. `ops` é a mediana inteira das contagens.
     - `reset()` esvazia o anel.
     - Fora de `?dev`, `summary()` devolve `{ frames: 0, off: true }` e não guarda nada.
  2. Em `dev.html`, logo depois de `<script defer src="js/core/diag.js"></script>`, acrescentar `<script defer src="js/core/perf.js"></script>`.
  3. Em `js/game.js` `update`, não criar timers novos de simulação: os `prof*` atuais continuam. Em `render`:
     - Envolver `drawScene` com `G.Perf.time('ysort', ...)` além do `profDrw` já existente. O chão já tem `profMap` dentro de `drawScene`; não tirar.
     - Envolver `G.Projectiles.draw` com `G.Perf.time('prjD', ...)`.
     - Envolver `G.FX.draw` com `G.Perf.time('fxD', ...)`.
     - No fim de `render`, se `G.Perf`, chamar `G.Perf.endFrame()`. Também publicar no anel, uma vez por quadro, os valores já medidos: `ene = profEne`, `cmb = profCmb`, `prj = profPrj`, `fx = profFx`, `map = profMap`. Faz-se com um `G.Perf.add(name, ms)` (soma, igual a `time`, para o `endFrame` daquele quadro). Chamar `add` logo antes de `endFrame`.
     - Na linha de `?dev` do overlay (~1516), acrescentar `solo` não: mostrar `ysort`, `prjD`, `fxD` com o mesmo `ms()`.
  4. `stressOn` é um `let` ao lado de `tampered`. `devTestNow` passa a `return !!(stressOn || (G.Tiers.run && (G.Tiers.run.invasion || G.Tiers.run.spriteLab)));`.
  5. `G.Game.debugStress(n)`:
     - Se não houver `?dev`, ou `state` não for `playing`, ou não houver `pl`: return.
     - `tampered = true`. `stressOn = true`.
     - `n = Math.max(1, Math.min(400, n|0))`.
     - `G.EnemyMgr.clear()`.
     - Defesa fixa `{ dex: 19, name: 'Rattata', hp: 1e7, spd: 0, dmg: 0, xp: 0, behavior: 'chase' }`. Escala `{ hp: 1, spd: 1, dmg: 1 }`.
     - Para `i` de 0 a `n-1`: coluna `i % 16`, linha `floor(i / 16)`. `x = pl.x + (col - 7.5) * 36`, `y = pl.y + (row - 6) * 28`. `e = new G.Enemy(def, x, y, scale)`. Depois: `e.spd = 0; e.dmg = 0; e.xp = 0; e.stressDummy = true; G.EnemyMgr.add(e)`.
     - `G.Perf.reset()` se existir.
  6. Em `Enemy.hurt`, logo após o `if (this.dead || this.capturable) return 0;`: `if (this.stressDummy) return 0;`. Não alterar o ramo `remote`.
  7. Em `Enemy.update`, como primeira linha do corpo: `if (this.stressDummy) { this.anim.update(dt); return; }`.
- **Não fazer:** não integrar `debugStress` a botão de UI. Não spawnar pela `Spawner`. Não setar `boss`, `shiny`, `legend`. Não chamar `debugStress` no boot. Não mudar `separate` nem o reciclador de atrasados (`lagT`): boneco no meio da tela não é "unseen".
- **Critérios de aceite:**
  - [ ] Sem `?dev`, `G.Perf.summary()` é `{ frames: 0, off: true }` e `debugStress` não faz nada.
  - [ ] Com `?dev`, FPS ligado, 5 s de run: `summary().frames` entre 120 e 400 e existem as chaves `ene`, `map`, `ysort`, `prjD`, `fxD`.
  - [ ] `debugStress(128)` deixa `G.EnemyMgr.count === 128`, todos com `stressDummy`. Em 3 s nenhum morre e nenhum anda (posição estável salvo o empurrão de `separate`, que pode afastar vizinhos no primeiro segundo; depois para).
  - [ ] Sair da run de stress não dá moeda nem entra no ranking (`devTest` verdadeiro).
  - [ ] Inimigo normal (sem a flag) continua recebendo dano: o `return` novo não roda.
- **Validação desta task:**
  - Comando: `node --check js/core/perf.js && node --check js/game.js && node --check js/entities/enemy.js`
  - Browser: `http://127.0.0.1:5599/dev.html?dev`
  - Passos: entrar como convidado, começar uma run solo, ligar FPS em Ajustes, esperar 5 s, no console `copy(JSON.stringify(G.Perf.summary()))`. Guardar esse JSON. Pausar não é obrigatório. Chamar `G.Game.debugStress(64)` e de novo `summary` após 3 s. Repetir com 128, 256 e 400, dando `G.Perf.reset()` antes de cada espera. Anotar `med` de `ene`, `ysort`, `prjD`, `fxD`, `map`.
  - O que deve acontecer: a run abre, o jogo não lança no console, os quatro números existem. O que não deve: moeda creditada ao sair, ou `debugStress` funcionando sem `?dev`.

### Task T2 — Piscina de partículas quadradas

- **Dependências:** T1
- **Arquivos:** `js/entities/fx.js`
- **Contexto para o implementador:** o comentário do topo de `fx.js` diz que nada ali afeta o gameplay. `px()` (~39) faz `parts.push({...})` até `CAP_PARTS[q()]` (350 / 800 / 1400). `update` remove com `parts.splice` quando `t >= life` (~243). `clear()` troca o array. `swapState` (preview de ataque) troca o array inteiro: a piscina não pode vazar objetos para o preview nem o contrário.
- **Fazer:**
  1. Acrescentar um array `poolP` módulo-local, teto 2048. Não exportar.
  2. `takeP()` devolve `poolP.pop()` ou `{}`.
  3. `px()` quando for descartar por teto, return como hoje. Senão `const o = takeP()`, atribuir os mesmos campos de hoje (`x, y, vx, vy, t, life, color, s, grav, drag, team`), `parts.push(o)`.
  4. Onde `parts.splice(i, 1)` por morte da partícula: `const dead = parts.pop()` se `i` for o último; senão swap-com-último (`parts[i] = parts.pop()`) para não deslocar o array. Empurrar o objeto morto em `poolP` se `poolP.length < 2048`. Cuidado com o `for` decrescente: se o laço é `i` de trás para frente, swap-com-último ainda é válido porque o último já foi visitado. Ler o laço real (~230–250) e manter a ordem de atualização dos que continuam vivos (cada vivo ainda recebe o mesmo `dt`).
  5. `clear()`: empurrar os objetos atuais para `poolP` (respeitando 2048) e `parts.length = 0`. Não reutilizar objeto que `swapState` tenha levado para outro array. Em `swapState`, não devolver ao pool os arrays que saem (o preview ainda os desenha). Ao restaurar, quem chama `swapState` devolve o estado velho; não inventar restore novo.
- **Não fazer:** não pool em `sprites`, `texts`, `rings`, `beams` nem nos outros arrays. Não mudar `CAP_PARTS`, `DENS`, cor, vida, velocidade. Não mudar `burst` / `spark` além do que `px` já absorve.
- **Critérios de aceite:**
  - [ ] `G.FX.burst` com qualidade alta ainda respeita o teto 1400.
  - [ ] `G.FX.clear()` no fim da run não deixa partícula desenhada no quadro seguinte.
  - [ ] Preview de ataque (`tools/*-ataques-preview.html`) não é editado e `swapState` segue trocando os arrays.
  - [ ] Fingerprint da T6 continua com o mesmo dano (partícula não entra no hash, mas `FX.update` roda; a simulação da partícula tem de ser a mesma fórmula).
- **Validação desta task:**
  - Comando: `node --check js/entities/fx.js`
  - Browser: run de 1 minuto com vários ataques. Sem erro no console. Abrir e fechar a pausa. Sair da run e entrar de novo: sem partícula fantasma no primeiro quadro.
  - Idiomas: N/A.

### Task T3 — Sombra e marca de projétil em elipse cacheada

- **Dependências:** T1
- **Arquivos:** `js/core/sprites.js`, `js/entities/projectile.js`
- **Contexto para o implementador:** `drawShadow` (~285) faz `ellipse(x, y, rx, rx * 0.42)` com `fillStyle rgba(0,0,0,.34)`. `rx` depende do tamanho de sombra PMD (`m.s` 0..2) e de `scale`. `render` força `imageSmoothingEnabled = false`, então esticar uma textura pequena pixeliza. A saída é rasterizar a elipse no tamanho final, 1:1, e dar `drawImage` sem escala. `Projectiles.draw` (~181–194) desenha duas elipses por tiro quando `G.Settings.fx !== 0`: preta `rgba(0,0,0,.25)` com raios `r*0.9` e `r*0.38`, e vermelha `rgba(255,60,80,.35)` com `r*1.5` e `r*0.6` só para tiro não amigo. O sprite do tiro (`G.VFX.draw` e `PROJ_DRAW`) fica como está.
- **Fazer:**
  1. Em `sprites.js`, `Map` `shadowBlob`, teto 48. Função `blob(rx, ry, cssColor)`:
     - `rx = Math.max(1, Math.round(rx))`, `ry = Math.max(1, Math.round(ry))`.
     - Chave `` `${rx}|${ry}|${cssColor}` ``.
     - Se não houver: `canvas` `width = rx*2+2`, `height = ry*2+2`, `getContext('2d')`, `imageSmoothingEnabled = true` nesse contexto auxiliar, `fillStyle = cssColor`, `beginPath`, `ellipse(rx+1, ry+1, rx, ry, 0, 0, 6.2832)`, `fill`. Guardar. Se `size >= 48`, `delete` a primeira chave.
     - Devolver o canvas.
  2. `drawShadow`: calcular `rx` como hoje. `ry = rx * 0.42`. `const c = blob(rx, ry, 'rgba(0,0,0,.34)')`. `ctx.drawImage(c, Math.round(x - c.width/2), Math.round(y - c.height/2))`. Não mudar `globalAlpha` aqui (quem chama já seta). Não usar `imageSmoothingEnabled = true` no ctx do jogo.
  3. Em `projectile.js`, a mesma ideia, função local `blob` (não precisa ser a de `Sprites`: cor e raio são outros). Substituir só os dois laços de `ellipse` de chão. O preto usa `cssColor 'rgba(0,0,0,.25)'`, raios `p.r * 0.9` e `p.r * 0.38`. O vermelho usa `'rgba(255,60,80,.35)'`, `p.r * 1.5` e `p.r * 0.6`. Manter os `if (p.friendly && sk <= 0) continue`, `p.hidden`, e o `globalAlpha = sk` do amigo no preto. O vermelho continua só para `!p.friendly`.
- **Não fazer:** não cachear aura de chefe, shiny, hazard, pickup ou campo. Não alterar `Animator.draw`. Não alterar `G.VFX`.
- **Critérios de aceite:**
  - [ ] Sombra continua debaixo do pé, proporcional ao tamanho PMD (três tamanhos base ainda diferentes).
  - [ ] Com gráficos baixos (`fx === 0`), o projétil continua sem elipse de chão e com sprite.
  - [ ] Com gráficos altos, tiro amigo ainda respeita `skillAlpha` (opacidade 0 esconde a marca preta e o sprite, como hoje).
  - [ ] Não aparece sombra pixelizada em escada (comparar Rattata e um chefe grande no mesmo quadro).
- **Validação desta task:**
  - Browser: `http://127.0.0.1:5599/dev.html?dev` — run de 20 s. Olhar sombra do jogador, de um selvagem e de um projétil. Alternar qualidade Alta e Baixa em Ajustes durante a run (`resize` já reage a `G.Settings.on`).
  - O que não deve: sombra deslocada do pé, marca vermelha em tiro amigo, erro no console.

### Task T4 — Contar operações do miolo (ainda em 2D)

- **Dependências:** T1, T3
- **Arquivos:** `js/game.js`, `js/core/sprites.js`, `js/world/world.js`
- **Contexto para o implementador:** o batch da T5 só vale a pena se o miolo (props + entidades ordenados por Y) for quase todo `drawImage`. Esta task mede isso sem mudar pixel. `drawScene` já separa o Y-sort no `for (const it of items)`.
- **Fazer:**
  1. Durante o `for` do Y-sort apenas, antes de cada `drawProp` / `ent.draw`, não embrulhar o ctx. Em vez disso, contar nos próprios desenhos quentes, só se `G.Perf.on()`:
     - `Animator.draw`, no `drawImage` da folha (e no da cópia branca, se houver): `G.Perf.count('img')`.
     - `drawShadow`, no `drawImage` novo: `G.Perf.count('img')`.
     - `World.drawProp`, em cada `drawImage`: `G.Perf.count('img')`.
     - No bloco da aura de `Enemy.draw` (o `ellipse` de chefe/shiny/dourado/campeão, ~1143–1149): `G.Perf.count('ell')` uma vez por aura desenhada.
     - Se `ctx.filter` for setado para algo diferente de `'none'` dentro de `Enemy.draw` no ramo `xf`: `G.Perf.count('filter')`. Um por entidade nesse ramo, não por pixel.
  2. Não contar chão, líquido, hazard, pickup, projétil, FX. Esses ficam de fora do batch.
  3. `G.Perf.summary().ops` deve mostrar `img`, `ell`, `filter` depois de uma run com FPS e `?dev`.
- **Não fazer:** não criar proxy de `CanvasRenderingContext2D`. Não pular desenho. Não contar em `?dev` ausente (o `on()` já cobre).
- **Critérios de aceite:**
  - [ ] Run normal de 10 s com alguns inimigos: `ops.img` mediano > 0.
  - [ ] `debugStress(128)` após 3 s: `ops.img` pelo menos 128 (uma folha por boneco; sombra soma mais). `ops.ell` mediano 0, porque Rattata de teste não é chefe nem shiny. `ops.filter` 0.
  - [ ] Pixel da run igual ao de antes desta task (contagem não altera draw).
- **Validação desta task:**
  - Browser: o mesmo roteiro da T1, mais `summary().ops` depois do stress 128.
  - Guardar o JSON. Ele é a porta da T5.

### Task T5 — Camada WebGL opt-in só do Y-sort

- **Dependências:** T4. Não começar a T5 se, no stress 256, `med.ene` for maior que `med.ysort` e `med.ysort` for menor que 4 ms. Nesse caso parar, escrever os números no final do arquivo deste plano sob o heading já existente da seção 10 (subseção "Medição que dispensou a T5") e não criar `batch.js`. Se `med.ysort` ≥ 4 ms ou `med.ysort` ≥ `med.ene`, implementar a T5.
- **Arquivos:** `js/core/batch.js`, `dev.html`, `css/style.css`, `js/game.js`, `js/core/sprites.js`, `js/entities/enemy.js`, `js/world/world.js`
- **Contexto para o implementador:** três superfícies, só com a flag:
  - `#game-back` (2D, z-index 1): chão, líquido, chão de fenda/região, hazards, campos de chão, pickups.
  - `#game-gl` (WebGL, z-index 2, `pointer-events: none`): somente quads do Y-sort.
  - `#game` (2D, z-index 3): o resto que hoje vem depois do Y-sort (projéteis, campos de ar, FX, cine, clima, HUD, toque), mais as auras `ellipse` que não foram convertidas — ver abaixo.
  - Sem a flag, `#game-back` e `#game-gl` ficam `display: none` e `render` é o de hoje, num canvas só.
  - Fórmula da câmera, igual a `Camera.apply` + o `setTransform(dpr)` e o `scale(Camera.scale)` de `render`:
    - `k = Camera.scale * dpr`
    - `ox = Math.round((-Camera.left() + Camera._sx) * k) / k`
    - `oy = Math.round((-Camera.top() + Camera._sy) * k) / k`
    - Pixel de tela do mundo `(x, y)`: `((x + ox) * Camera.scale * dpr, (y + oy) * Camera.scale * dpr)`.
    - O canvas GL tem o mesmo `width/height` em pixel físico que `#game` (`cv.width`, `cv.height`).
  - `Animator.draw` já entrega `dx, dy, dw, dh` em espaço de mundo, com a transformação da câmera no ctx. No modo batch o ctx do Y-sort não tem essa transformação (identidade em pixel de tela). Então o quad não pode usar `dx` já pensado para o ctx transformado. Caminho certo: `Animator.draw` continua calculando `dx, dy, m.w * k, m.h * k` em mundo; quem envia ao GL converte com a fórmula acima. Não pedir para o `draw` de hoje "saber" de tela.
- **Fazer:**
  1. `css/style.css`, depois da regra `#game`:
     - `#game-back, #game-gl { display: none; }`
     - `body.batch-on #game { position: fixed; inset: 0; z-index: 3; }`
     - `body.batch-on #game-back { display: block; position: fixed; inset: 0; z-index: 1; width: 100vw; height: 100dvh; pointer-events: none; }`
     - `body.batch-on #game-gl { display: block; position: fixed; inset: 0; z-index: 2; width: 100vw; height: 100dvh; pointer-events: none; }`
     - Não mudar `#game.aim-manual`.
  2. `batch.js` cria os dois canvas uma vez, insere `#game-back` e `#game-gl` como irmãos anteriores de `#game` (mesmo pai). `getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false })`. Se falhar, `supported = false` e toda API vira no-op.
     - Shader de vértice: atributos `a_xy` (pixel de tela), `a_uv`. Uniform `u_res` (largura e altura do canvas em pixel físico). `gl_Position = vec4(a_xy / u_res * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0`.
     - Fragmento: `texture2D` com alpha multiplicado por `u_alpha`. Sem premultiply na textura (`UNPACK_PREMULTIPLY_ALPHA_WEBGL = false`).
     - `NEAREST` min e mag. `CLAMP_TO_EDGE`.
     - Blend: `SRC_ALPHA, ONE_MINUS_SRC_ALPHA`.
     - `texMap` WeakMap de imagem → texture. `forget(img)` dá `deleteTexture` se houver.
     - `begin(cam, dpr, backCtx)` guarda ox, oy, scale, dpr, limpa a lista de quads, `gl.viewport` no tamanho atual, `clearColor(0,0,0,0)`, `clear`.
     - `quad(img, sx, sy, sw, sh, dx, dy, dw, dh, alpha)` converte os quatro cantos mundo→tela, UVs `sx/img.width` etc. `dw, dh` em mundo. Ignora se `alpha <= 0` ou imagem sem `width`.
     - `flush()` sobe no máximo 4096 quads por draw call (repetir se passar), um buffer dinâmico, `drawArrays(TRIANGLES)`.
     - `end()` dá `flush`.
     - `active()` é verdadeiro só no meio de `begin`/`end` e com `supported` e flag.
  3. Flag: `batchWant()` → `supported && /\bdev\b/.test(location.search) && /(?:^|[?&])batch=1(?:&|$)/.test(location.search)`.
  4. `dev.html`: `<script defer src="js/core/batch.js"></script>` imediatamente depois de `js/core/sprites.js`.
  5. `resize` em `game.js`: se os canvas extra existirem, copiar `cv.width/height` e o estilo de tamanho. Não criar contexto de novo.
  6. `render`, quando `batchWant()` e nenhum drawable do Y-sort tiver `cineXform` ou `capturable` (olhar a lista `items` antes de desenhar; prop não tem esses campos):
     - `document.body.classList.add('batch-on')`.
     - Desenhar no `#game-back` o que hoje está em `drawScene` antes do Y-sort (chão, líquido, floors, hazards, ground fields, pickups), com a mesma transformação de câmera. Extrair esse miolo para uma função local `drawUnder(ctx, cam)` usada pelos dois caminhos, para não duplicar a lista de chamadas. O caminho sem batch chama `drawUnder(ctx, cam)` e em seguida o Y-sort no mesmo ctx, como hoje.
     - `G.Batch.begin(...)`.
     - Y-sort: para prop, `drawProp` precisa desenhar via `G.Batch.quad` quando `G.Batch.active()`, senão `drawImage` como hoje. Para entidade, `anim.draw` e `drawShadow` idem. A aura `ellipse` de `Enemy.draw` não vai para o GL: desenha no `#game` (canvas de cima) antes dos projéteis, com a câmera aplicada, senão a aura fica por cima de todo mundo. Ordem no canvas de cima: auras (só quem tem) → projéteis → resto. Aura de chefe fica acima dos outros sprites. Isso é aceite conhecido do modo opt-in, citado na seção 9. Não tentar encaixar `ellipse` no shader.
     - `G.Batch.end()`.
     - `#game`: `clearRect` transparente, não redesenhar o chão. Seguir com projéteis, FX, HUD como hoje, com a transformação de câmera só na parte que já a usa.
  7. Quando `batchWant()` for falso, `document.body.classList.remove('batch-on')` e o `render` antigo.
  8. Quadro com `cineXform` ou `capturable` na lista: não ligar o GL nesse quadro (tudo no `#game`, caminho antigo). Não deixar a classe `batch-on` se o caminho antigo desenha o chão em `#game` — senão o back fica por baixo e o `#game` opaco cobre o GL vazio. Nesse quadro, remover a classe.
  9. `dropSheet` em `sprites.js`: se `G.Batch && G.Batch.forget`, `forget(s.img)` e `forget` da cópia branca se `whites.get(s.img)` antes do `whites.delete`.
  10. `Animator.draw`: se `G.Batch.active()`, emitir `quad` para a folha e, se houver flash branco, outro `quad` com o mesmo retângulo e a mesma alpha que o `drawImage` faria. Não chamar `drawImage` nesse caso. Se não estiver active, código atual.
- **Não fazer:** não batch de `fillRect` de líquido. Não mover `FX.draw` para o GL. Não ler pixel (`readPixels`, `getImageData`). Não exigir `preserveDrawingBuffer`. Não ligar a flag por padrão. Não desenhar HUD no back.
- **Textos:** nenhum.
- **Critérios de aceite:**
  - [ ] Sem `batch=1`, o DOM não mostra `#game-gl` visível (`display: none`) e um print da run é o caminho antigo.
  - [ ] Com `?dev&batch=1`, `debugStress(128)`: os 128 aparecem, pés alinhados ao chão do canvas de baixo (folga máxima de 1 px de mundo, não um corpo flutuando uma tile). Árvore e Pokémon continuam ordenados por Y entre si (quem está mais abaixo na tela tapa o outro).
  - [ ] Pausar a run: o painel HTML recebe clique (z-index do chrome acima do canvas).
  - [ ] `getContext('webgl')` negado (simular com `supported = false` num teste manual, ou bloqueando WebGL nas flags do Chromium): a run desenha em 2D e não lança.
  - [ ] Entrar numa cine de captura (`capturable`) ou cine com `cineXform` não deixa buraco preto no lugar do Pokémon.
  - [ ] Depois de uma run longa o bastante para `dropSheet` (ou forçando muitas espécies), não há erro de textura deletada no quadro seguinte; o sprite some ou recarrega como já acontece hoje quando a folha cai.
- **Validação desta task:**
  - Browser: `http://127.0.0.1:5599/dev.html?dev&batch=1`
  - Roteiro: convidado, run, FPS ligado, 10 s andando perto de árvore e pedra. `debugStress(128)` e `debugStress(400)`. Comparar um print com `batch=1` e outro sem, no mesmo sítio (sem stress): chão, jogador, um inimigo, um tiro. Diferença aceita: aura de chefe/shiny por cima dos vizinhos. Diferença não aceita: jogador sem sprite, chão duplicado, tiro sem câmera, HUD embaçado ou em escala errada.
  - Mobile: a flag não é o padrão. Se der para abrir o mesmo URL estreito, conferir que sem a flag o layout não mudou. Com a flag, o canvas fixo não pode cobrir o botão de pausa.

### Task T6 — Prova de que o combate não mudou

- **Dependências:** T2, T3, e T5 se ela tiver sido feita
- **Arquivos:** nenhum arquivo de combate. Só executar o harness.
- **Contexto para o implementador:** `tools/balance/combat_fingerprint.js` linhas 1–15 e 121–138. `run.ab` recarrega scripts com `eval` e compara hashes. Como `combat*.js` não foi editado, `old` e `new` apontam para os mesmos arquivos atuais. Isso pega efeito colateral de T2/T3 (FX e projétil) no dano. Não pega pixel.
- **Fazer:**
  1. Abrir `http://127.0.0.1:5599/dev.html?dev` e ficar no menu (o harness chama `G.Game.startRun()` se não houver jogador).
  2. No console, colar e esperar:

```js
const s = await fetch('tools/balance/combat_fingerprint.js').then(r => r.text());
const run = (0, eval)(s);
const ab = await run.ab({
  old: ['js/systems/combat.js'],
  new: ['js/systems/combat.js'],
  seconds: 4
});
ab
```

  3. O resultado tem de ter `changed: []`. `flaky` pode não ser vazio; o que importa é `changed`.
  4. Repetir com `seconds: 4` e `only` não existe no `ab` (o `ab` chama `run` sem `only`). Não encurtar a lista de ataques. Se estourar tempo, deixar terminar.
  5. Se `changed` não for vazio, não "atualizar o snapshot". Reverter a causa (quase sempre T2 alterou ordem de partícula que por acaso muda RNG, ou T3 mudou `Projectiles.draw` a ponto de lançar exceção no `guard('draw')`). Exceção no draw entra em `errs` e muda o hash.
- **Não fazer:** não editar `combat_fingerprint.js`. Não gravar `combat.fingerprint.json` por cima. Não usar `run.check` contra arquivo salvo entre recargas.
- **Critérios de aceite:**
  - [ ] `changed` é array vazio.
  - [ ] O console do harness não fica em erro não capturado (os `errs` internos, se existirem, já entram no hash e falhariam o `changed`).
- **Validação desta task:** a do passo 2. Anotar `total` e `changed` numa linha no fim da seção 10 deste plano, sob "Resultado do fingerprint" (pode preencher; é registro da execução, não feature nova).

### Task T7 — Changelog

- **Dependências:** T2 e T3 feitas. T5 não precisa ter ido para o padrão (continua opt-in), então a frase não promete WebGL nem mais inimigos.
- **Arquivos:** `js/data/changelog.js`, `js/data/lang-pt.js`
- **Contexto para o implementador:** `changelog.js` agrupa por data. Hoje é 2026-11-20. Se já existir bloco `{ d: '2026-11-20', ...}`, acrescentar a linha no `chg` desse bloco. Senão criar o bloco com `title` no mesmo formato dos outros: `['Desempenho da partida', 'Run performance']` e `chg: [ ... ]`. Cada item é `[es, en]`. A chave de `lang-pt.js` é a frase espanhola inteira, igual ao changelog, não um pedaço.
- **Fazer:**
  1. Linha ES: `Menos tirones con muchos efectos: las partículas reutilizan memoria y la sombra de cada Pokémon sale de una elipse ya dibujada.`
  2. Linha EN: `Fewer hitches when many effects play: particles reuse memory and each Pokémon shadow comes from an ellipse drawn ahead of time.`
  3. `lang-pt.js`: essa chave ES mapeia para `Menos travadas com muitos efeitos: as partículas reutilizam memória e a sombra de cada Pokémon sai de uma elipse já desenhada.`
- **Não fazer:** não mencionar WebGL, app nativo, nem teto de 64. Não traduzir por pedaços já existentes. Não editar `lang-en.js` (o inglês do changelog já está na coluna EN).
- **Critérios de aceite:**
  - [ ] A frase ES do changelog é idêntica à chave em `lang-pt.js`, incluindo o ponto final.
  - [ ] Novidades em PT-BR mostram a frase em português, não em espanhol.
- **Validação desta task:**
  - `node tools/discord_patch_notes.js --dry-run --title "Desempenho"` e ler o JSON: a linha nova em português, sem espanhol solto. Não enviar.
  - Browser: `http://127.0.0.1:5599/dev.html?pt&dev` — abrir Novidades e achar a linha.

### Task T8 — Subir o teto de inimigos (não implementar)

- **Dependências:** medição da T1 e, se existir, da T5. Bloqueio do dono.
- **Arquivos:** nenhum neste plano.
- **Contexto:** `BASE_CAP = 64` em `spawner.js` linha 17. Ultra/Hyper já usam ×1,5. Subir o teto muda a dificuldade de verdade (`separate`, IA, XP da horda), não só o FPS. O fingerprint não cobre horda.
- **Fazer:** nada. A mudança, se o dono escrever "aprovado T8" depois de ver a tabela, é só `BASE_CAP` de 64 para 96, sem mexer em `DENSITY` nem em vida. Fora deste documento até lá.
- **Não fazer:** não antecipar.
- **Critérios de aceite:**
  - [ ] `BASE_CAP` continua 64 ao fim deste plano.
- **Validação desta task:** `grep -n "BASE_CAP = " js/systems/spawner.js` mostra 64.

## 6. Critérios de aceite globais

- [ ] Run solo normal, sem `batch=1`, jogável do menu até a morte ou a fuga, com sombra e tiro reconhecíveis.
- [ ] `debugStress` só em `?dev`, não credita moeda, não rankeia.
- [ ] `run.ab` com `changed: []`.
- [ ] `BASE_CAP` permanece 64.
- [ ] Sem `batch=1`, não há canvas WebGL visível.
- [ ] Com `batch=1`, stress 128 desenha os bonecos alinhados ao chão e a pausa continua clicável.
- [ ] PT-BR da linha de Novidades é a frase inteira. ES e EN do changelog existem.
- [ ] Nenhum texto novo de HUD sem `G.T`. Esta entrega não cria texto de HUD.
- [ ] Cooperativo: sem a flag, uma sala de dois (se der para abrir) joga como antes. Com a flag, não é obrigatório testar sala; o batch não mexe em rede. Se a sala for testada, o boneco do outro jogador é desenhado no mesmo Y-sort (`drawScene` recebe `[pl, ...puppets]`).

## 7. Validação final (o implementador executa)

1. Servidor: se a porta 5599 já escuta, não levantar outro. Senão `bash tools/dev_server.sh` na raiz do repo.
2. URL base: `http://127.0.0.1:5599/dev.html?dev`
3. Roteiro:
   - Convidado, run solo, qualidade Alta, 30 s andando e atacando. Console sem exceção nova.
   - Ligar FPS. Confirmar a linha com `ysort`, `prjD`, `fxD`.
   - `G.Game.debugStress(64)`, esperar 3 s, `G.Perf.summary()`. Repetir 128, 256, 400 com `reset` entre eles. Colar a tabela na seção 10.
   - Sair dessa run e confirmar que a conta convidado não ganhou moeda (convidado já não grava; mesmo assim o resumo não deve parecer recorde).
   - Qualidade Baixa no meio de uma run nova: sem elipse de chão nos tiros, sprite do tiro continua.
   - `http://127.0.0.1:5599/dev.html?dev&batch=1` — 15 s perto de árvore; stress 128; abrir pausa e clicar em voltar.
   - `http://127.0.0.1:5599/dev.html?pt&dev` — Novidades mostram a frase em PT-BR.
   - Fingerprint da T6.
4. `node tools/discord_patch_notes.js --dry-run --title "Desempenho"`. Não postar.
5. Não rodar `tools/build.js` como critério. Se rodar por curiosidade, não commitar `index.html` nem `app.min.js` a menos que o dono peça.

## 8. Ordem e tamanho

- Ordem: T1 → T2 → T3 → T4 → (porta da T5) → T6 → T7. T8 não entra.
- T2 e T3 podem ser paralelas depois da T1. T4 espera T3 porque conta o `drawImage` da sombra nova. T6 espera T2 e T3 (e T5 se T5 existir).
- Tamanho: T1 M, T2 S, T3 S, T4 S, T5 L, T6 S, T7 S, T8 não conta.

## 9. Riscos e regressões

| Risco | Por que pode acontecer | Como o implementador evita / testa |
|-------|------------------------|-------------------------------------|
| WebGL no meio do Y-sort cobre o chão ou é coberto por ele | Dois canvas com clear errado | Sem a flag, um canvas só. Com a flag, chão só no back, sprite só no GL, HUD só no `#game`. Print comparado. |
| Pé fora do chão | Fórmula da câmera diferente de `Camera.apply` | Usar a fórmula da T5, com o mesmo arredondamento. Stress 128: os pés encostam na sombra. |
| Aura de chefe acima dos vizinhos | `ellipse` ficou no canvas de cima | Aceite só com `batch=1`. Sem a flag, aura volta ao Y-sort 2D. Não "corrigir" isso com batch de path. |
| Cine de captura sem sprite | O quadro especial esqueceu de desligar o GL e não desenhou no 2D | Se houver `capturable` ou `cineXform`, caminho 2D único naquele quadro. Testar um atordoado capturável se aparecer; senão, não simular flag à mão em produção. |
| `dropSheet` usa textura morta | Folha descartada aos 200 / 220 MB | `forget` no `dropSheet`. Run longa ou stress com muitas dex não pode cuspir `WebGL warning` em loop. O teste de 400 usa uma dex só; o vazamento aparece com espécie variada. Andar 2 minutos numa run de verdade com a flag. |
| Fingerprint muda | `Projectiles.draw` lança, ou a piscina de FX altera RNG | T3 não mexe em `Math.random`. T2 não chama `Math.random`. Se `changed` não for vazio, reverter a task suspeita. Não atualizar baseline. |
| Pausa e menu inacessíveis | `#game` `position: fixed` com z-index alto o tempo todo | A classe `batch-on` só existe com a flag e fora dos quadros de fallback. Chrome da run está em z-index 8. Clicar na pausa. |
| Stress credita recompensa | `endRun` grava moeda e maestria | `stressOn` entra em `devTestNow`. Confirmar `applyPayout` com `devTest` (moeda 0, sem recorde). `Progress.event('runEnd')` ainda roda: é o mesmo que uma run de invasão de teste. Não acrescentar outro bypass. |
| Cooperativo dessincroniza | Batch não pode alterar posição | Batch só desenha. `stressDummy` não existe no remoto. Não enviar a flag pela rede. |
| DPR / qualidade | `resize` muda o tamanho do `#game` e esquece o GL | Copiar `width/height` no mesmo `resize`. Trocar Alta/Baixa com a flag ligada: a cena não fica esticada. |
| iOS / WebGL ausente | Contexto nulo | `supported = false`, caminho 2D, sem throw. |

Pontos frágeis do repo que se aplicam: ranking (`tampered` + `devTest`), i18n da frase de changelog, cooperativo só no sentido "não mexer na simulação". Cloud save não muda.

## 10. Decisões já tomadas

- O ganho de um aplicativo embrulhando este JavaScript não entra neste plano. O teto está no quadro 2D e num único thread. Casca nativa fica para outro plano, depois desta medição.
- Sem biblioteca de render. O jogo não tem bundler de runtime; Pixi obrigaria a reescrever `draw` de ataque, e o fingerprint desenha em Canvas 2D.
- WebGL, se a porta da T5 abrir, é uma camada transparente só do Y-sort, opt-in `?dev&batch=1`, com 2D intacto como padrão. Não é o render do jogo inteiro.
- Chão, líquido, hazard, campo, pickup, projétil, FX e HUD não vão para o GL nesta entrega. Eles usam path ou ficam de propósito acima/abaixo do miolo.
- Sombra vira elipse rasterizada 1:1, não textura esticada, por causa de `imageSmoothingEnabled = false`.
- Piscina só do array `parts` de `fx.js`. O resto de FX fica para uma medição futura, se `fxD` for o maior número.
- `BASE_CAP` não sobe aqui. Recomendação se um dia subir: 96, não 420, e sem mudar `DENSITY`. Bloqueado no dono (T8).
- `debugStress` marca `devTest` para não pagar moeda nem ranking. Não é uma run limpa.
- Porta da T5: implementar o GL só se o stress 256 mostrar `med.ysort` ≥ 4 ms ou `med.ysort` ≥ `med.ene`. Caso contrário o custo é a simulação (`Enemy.update`), e batch de sprite não abre a horda. Não otimizar a IA neste plano.

Medição que dispensou a T5:

- (vazio até o implementador colar a tabela, se a porta fechar)

Resultado do fingerprint:

- (vazio até a T6)

## 11. Prompt curto para o modelo implementador

Implemente o plano em `docs/plans/2026-11-20-desempenho-partida.md` na ordem das tasks. Não saia do escopo da seção 3. Feche os critérios de aceite de cada task antes da próxima. A T5 só existe se a porta numérica da própria T5 passar; se não passar, registre os números na seção 10 e siga para a T6. A T8 não se implementa. Não mude combate, ataques, teto de spawn nem Firebase. Idioma do jogador: PT-BR na frase nova do changelog (chave espanhola em `lang-pt.js`). Valide em `http://127.0.0.1:5599/dev.html?dev` e rode o fingerprint da T6. Não faça deploy nem commit a menos que eu peça.

## 12. O que outra IA deve conferir neste plano

Estas afirmações estão amarradas no código citado. Se alguma estiver errada, o plano deve ser corrigido antes de implementar.

1. Intercalar WebGL e path no mesmo canvas, no meio do Y-sort, não é viável sem cópia de framebuffer. O plano evita isso com três camadas e com o GL restrito a quads. Contestar se achar que `drawImage` de um canvas WebGL por cima do 2D, uma vez por quadro, seria mais simples e ainda respeitaria árvore-na-frente. Esse desenho alternativo cobre a aura, mas exige o chão dentro da mesma lista ou um blit opaco que tapa hazard desenhado antes.
2. O teto 64 está em `spawner.js` (`BASE_CAP`), não num limite do navegador. O comentário no arquivo diz que 420 já travou. Subir o teto é balanceamento e está fora de propósito.
3. `combat_fingerprint.js` não prova FPS nem pixel. Prova dano/golpes/campos/projéteis. O plano não usa o fingerprint como prova visual. Contestar se achar que falta um teste de imagem; a prova visual está no roteiro da seção 7 e é manual.
4. `profDrw` hoje mistura cena, projétil e FX. A T1 separa. Sem essa separação, a porta da T5 é chute.
5. `drawShadow` e as elipses de `Projectiles.draw` estão no caminho quente de todo Pokémon e de todo tiro. Aura, hazard e campo não estão no batch. Se a medição da T4 mostrar `ell` alto no stress de Rattata, a premissa "stress não desenha ellipse" está errada e a T4 precisa ser relida.
6. `imageSmoothingEnabled = false` no ctx do jogo torna sombra esticada pixelizada. Por isso a T3 rasteriza 1:1.
7. Ligar o GL por padrão neste plano seria cedo: cine (`filter`, `rotate`) e captura mudam o ctx, e o alinhamento de câmera é fácil de errar. Opt-in é a decisão. Contestar se achar que a flag esconde o único ganho que o jogador veria; o ganho padrão desta entrega é a piscina e a sombra cacheada, de propósito menores.
8. Não há `package.json`. Introduzir Pixi ou um bundler é outro projeto, não uma task a mais.
