# Plano: Itens ativos (consumíveis de run)

- Data: 2026-11-20
- Pedido original: "Quero adicionar uma nova feature no jogo, que seriam os itens ativos. Esses itens seriam dropáveis dos monstros de elite, dos boss de fenda e das invasões." Ideias do dono: subir 1 nível de raridade de um movimento (ataques e potenciadores); forçar clima por tempo; aumentar chance de captura por tempo; invulnerabilidade por segundos; reduzir recarga por segundos; Master Ball (ao vencer lendário de fenda, captura 100%); flash que atordoa todos (não funciona em boss). Boss de fenda e invasões dropam com mais chance. Jogador tem N slots; pode jogar fora pelo menu de pausa. Perks de treinador: +chance de item e +slots. Caprichar na UX (desktop: teclas 1,2,3…; mobile: fácil de usar).
- Resultado visível ao jogador: inimigos de elite, lendários de fenda e invasões soltam itens brilhantes; o jogador guarda até N na bolsa (HUD), usa com 1–6 (ou toque) e gerencia/descarta na aba **Itens** da pausa.
- Fora de escopo: cooperativo e PvP (v1 é só solo, igual à Invasão); persistência entre runs (a bolsa morre com a run); loja/compra de itens; achievements/missões novas; itens passivos (isso já é `G.Items`, os "objetos equipáveis"); drop em jefe de região comum (só elite, lendário de fenda e invasão).

## 1. Contexto atual (como está hoje)

- **Elite:** `js/systems/spawner.js:145` — `e.elite = true` quando `G.EnemyMgr.count >= cap() * ELITE_FROM` (0,85). Ou seja, "elite" aparece em momentos de horda cheia, é comum. Não há drop específico para elite.
- **Morte/botín:** `js/entities/enemy.js` → `die()` (linha ~488). Ramo não-remoto: jefes soltam `G.Pickups.drop('item', x, y, G.Items.roll())` (objeto equipável); `this.legend` = lendário de fenda; `this.invasion` = Pokémon do treinador da Invasão (`js/systems/invasion.js:210`). `die()` termina com `if (G.RunAllies.tryStun(this)) return;`, então o gancho de drop precisa ficar **antes** desse `return`.
- **Pickups:** `js/entities/pickup.js` (`KIND`, `drop`, `push`, `pullAll`, desenho com ícone em ~194). Coleta em `js/game.js` ~803: `if (p.kind === 'item') { if (mine) offerItem(p.value); }`. `offerItem` abre a tela `scr-item` ("Sólo puedes llevar UNO; eliges con cuál quedarte") — **é o precedente para "bolsa cheia"**.
- **Capturar lendário:** `js/systems/rift.js` → `won()` (~linha 640) chama `tryCapture(save, dex, { from:'rift', shiny })`. `tryCapture` já aceita `opts.guaranteed` (100%). `captureRate()` = `min(0.30, LEG_CAPTURE + perk legCapture)`. Depois `startLegCine({success,...})`. `arena.endT = 5` corre em `tickArena` (~597) e `legCine` segura `finish()`.
- **Captura de ajudante (Pokémon aturdido):** `js/systems/run-allies.js` — `tryStun(e)` (~1% ao matar), `CAPTURE_CHANCE` 40% em `startCapture` (~308, soma `G.Trainer.run.allyCapture`).
- **Clima:** `js/systems/weather.js` — `G.Weather.force(kind, dur, opts)` (já usado em rift/events/judgment), `kinds`: `sun, rain, sand, snow, fog`. Arena e neve ferem quem não é do tipo "safe" (afeta jogador e inimigos).
- **Stun:** `Enemy.applyStun(dur)` (`enemy.js:365`); já limita em `finale` e `legend` fase ≥2. Flag de boss: `e.boss`, `e.legend`, `e.finale`, `e.judge`, `e.invasion`.
- **Invulnerabilidade:** `Player.hurt` (`js/entities/player.js:380`) retorna se `this.invuln > 0`. Mas `invuln` é sobrescrito em vários pontos (0,3 / 0,45 / 1,2 / lava zera em :641) → **não reusar** para o item; criar campo próprio (`pl.shieldT`).
- **Recarga:** `Player.cdMul` (`player.js:29`, aplicado em :367 via `G.Mastery.moveCdMul` ou `max(0.25, cdMul)`). Item de Chinelo/Garra Rápida (`items.js`) já usa `p.cdMul *= 0.8` e desfaz com `/= 0.8` — padrão on/off a copiar.
- **Movimentos:** `pl.allMoves()` = `dmgMoves + bufMoves` (potenciadores = `bufMoves`, `kind:'buff'`). Cada um é `G.Moves.instance(id, lvl, tier)` (`js/data/moves.js:542`); o tier só entra em `applyTierBase` + replay de `def.ups`. **Para subir o tier = reinstanciar com `tier+1` e copiar os campos de runtime** (ver Task T5). `G.Rarity.LIST` tem 5 tiers (0 Comum … 4 Lendário).
- **Input:** `js/core/input.js` (`G.Input.tap('digit1')`, `tap('numpad1')`). Em `js/game.js` ~871–928 os dígitos já são usados nos estados `levelup`, `item`, spawn theme, pausa (`G.RunUI.pauseKey(i)`). No estado `playing` os dígitos estão livres.
- **HUD:** `js/ui/hud.js` — barra de ataques (~1064 `{ id:'item', title:'Objeto' }`), botão de pausa tátil (~895–925, registra com `G.Touch.addButton`). Posições custom do mobile: `G.Touch.spot(k)` + `js/ui/layout-ui.js` (`Colocar los botões`, chaves `bar`, `pause`, `stick`, `aim`).
- **Pausa:** `js/ui/run-ui.js` (~937 `pauseTab`: `'player'|'ally'|'loot'`), HTML em `dev.html` ~898 (`#pause-tabs`, botões `pause-tab-player/ally/loot`). Tab Botín: `renderPause()` ~1253 (`lootMode`).
- **Perks de treinador:** `js/data/trainer.js` (`G.Trainer.LIST` + `perks()`); compra em `js/ui/shop-ui.js`. A foto da run é `G.Trainer.run`. Em PvP todas as perks são zero (`snapshot`).
- **Idioma:** chave do i18n é **espanhol**; PT-BR via `js/data/lang-pt.js` frase inteira; EN via `lang-en.js` / `changelog.js`.

## 2. Objetivo da mudança

### 2.1 Conceito e nome
- Nome no jogo: **Itens ativos** (ES chave: `Ítems activos`; PT: `Itens ativos`). Para não confundir com os **objetos equipáveis** (Restos, Cinta Elección…), a UI chama os de aqui sempre de **"Itens ativos"** / ícone de mochila e **nunca** "objeto".
- Bolsa por run (`pl.actives = []` de objetos `{ id }`), **sem save/nuvem**, **sem stack** (1 item por slot).
- Solo apenas: `G.Coop.active` ou `G.Coop.pvp` ou `G.Watch.viewing` → sem drops, sem HUD, sem tecla.

### 2.2 Slots e perks
- Slots base: **3**. Perk `slots` ("Bolsa maior"): +1 slot por nível, máx 3 → **6**. Custo `base: 3000, grow: 2.1`.
- Perk `itemluck` ("Faro de tesouro"): +15% **relativo** na chance de drop por nível, máx 5 (×1,75). Custo `base: 1800, grow: 1.85`. Também sobe 2% por nível a chance de raridade alta (peso do item raro/épico), ver 2.4.
- Ambas entram em `G.Trainer.LIST` e `perks()` (`bagSlots: 3 + L('slots')`, `itemLuck: 1 + L('itemluck')*0.15`). Teclas válidas: `1..bagSlots`.

### 2.3 Catálogo v1 (13 itens)
Cada item: `id`, `name` (ES), `rarity` (`common|rare|epic|legend`), `kind` (`instant|timed|special`), `use(pl)`, `dur` (s, se timed), `desc` (ES), ícone (`G.Icons` ou desenhado em `js/ui/icons.js`).

| id | PT-BR | ES (chave) | Raridade | Efeito |
|----|-------|------------|----------|--------|
| `rarecandy` | Doce Raro | Caramelo Raro | épico | Abre seletor: escolhe 1 ataque **ou** potenciador com tier < 4 e sobe 1 nível de raridade. Cancelável sem gastar. |
| `rock_sun` | Pedra Calor | Roca Calor | comum | `Weather.force('sun', 45)` |
| `rock_rain` | Pedra Úmida | Roca Húmeda | comum | `Weather.force('rain', 45)` |
| `rock_sand` | Pedra Suave | Roca Suave | comum | `Weather.force('sand', 45)` |
| `rock_snow` | Pedra Gelo | Roca Hielo | comum | `Weather.force('snow', 45)` |
| `lure` | Isca Dourada | Cebo Dorado | comum | 60 s: chance de aturdir-ao-matar ×4 (1% → 4%) e +20 pontos de captura de ajudante; no fim de um lendário de fenda vencido com a Isca ativa, +10 pontos na captura (respeitando teto). |
| `shield` | Escudo Brilhante | Escudo Brillante | rara | 5 s de invulnerabilidade (`pl.shieldT`). |
| `xspeed` | X Velocidade | X Velocidad | comum | 10 s de -40% de recarga (`cdMul *= 0.6`; desfaz ao acabar). |
| `flash` | Bomba Flash | Bomba Destello | rara | Flash branco; `applyStun(4)` em todo inimigo vivo na tela que **não** seja `boss/legend/finale/judge/invasion/champ`. |
| `potion` | Super Poção | Superpoción | comum | Cura 50% da vida máxima. |
| `vacuum` | Super Ímã | Superimán | comum | `G.Pickups.pullAll()` (puxa orbes e itens). |
| `revive` | Revivedor | Revivedor | rara | **Fase 2** (opcional, ver T12). Se o jogador morreria com ele na bolsa, revive com 50% e consome. |
| `masterball` | Master Ball | Master Ball | lendária | Não usável manualmente. Ao vencer lendário de fenda, aparece o prompt de captura 100%. |

Notas de regra:
- Climas: forçar pelas mesmas funções que `events.js`/`rift.js` usam; não quebrar se já houver clima (a nova força substitui).
- Itens com efeito de tempo: mostrar contagem regressiva (T7). Usar o mesmo item com efeito ativo **renova** a duração (não soma).
- Item inútil no momento (ex.: potion com vida cheia, Doce Raro sem alvo possível) → **não consome**, toast "Sem efeito agora".

### 2.4 Drops
Chance por morte (aplica `× itemLuck`, teto 0,95):
- **Elite** (`e.elite`): 1,2%.
- **Invasão** (`e.invasion`, o Pokémon do treinador): 55% (1 item); +1 item extra 15%.
- **Lendário de fenda** (`e.legend`): 70% (1 item); +1 item extra 25%.
- Master Ball: dentro do sorteio, peso fixo: lendário de fenda 4% (da chance de item), invasão 1,5%, elite 0%. Nunca duas na bolsa (se já tem, rerola outro item).
- Pesos de raridade do sorteio (`pickByWeight`): comum 60, rara 28, épica 10, lendária só via regra Master Ball. Em lendário de fenda e invasão, comum cai para 35 e raro/épico sobem (boss "mais chance" também de melhor).
- Constantes ficam todas em `js/data/actives.js` (um bloco `DROP = {...}`) para balancear sem caçar números.

Drop = pickup no chão (`kind:'active'`, `value:id`), com feixe de luz na cor da raridade e nome flutuante. **Nada de auto-grant** (consistência com `item`).

### 2.5 Bolsa cheia
- Coleta com bolsa cheia → abre diálogo reaproveitando o padrão de `scr-item`/`offerItem`: mostra os slots atuais + o novo; jogador troca por qual quiser ou toca **Deixar** (o pickup volta ao chão com `noPickT = 4` s para não reabrir na hora). Toast único "Bolsa cheia" (com throttle de 3 s).
- Item descartado pela troca desaparece.

### 2.6 Uso e UX
**Desktop**
- Teclas `1…N` e `numpad1…N` no estado `playing`. Slot vazio: nada. Item com seletor (Doce Raro): abre overlay; dentro dele `1…9` escolhe, `Esc` cancela.
- Barra HUD de itens: fica logo **acima** da barra de ataques, centrada (ou à direita da barra se a tela for baixa). Cada slot 44×44: ícone, borda na cor da raridade, **número da tecla** no canto, anel de contagem para os timed, slot vazio = contorno tracejado (para o jogador ver a capacidade). Hover mostra tooltip (nome, descrição).
- Ao usar: anel/pulso no jogador, SFX (`confirm`/`legend` conforme raridade), toast com o nome do item, número de teclas continua.
- Efeitos ativos: chips acima da barra de vida (ícone + segundos). Pode reaproveitar o desenho de `drawStunToasts`/chips de `hud.js`.

**Mobile**
- Cada slot é botão tátil (`G.Touch.addButton`) com **mínimo 48×48 CSS px**, `pad` 8 (como o botão de pausa). Toque = usa (todos os itens são seguros: o que tem consequência abre seletor cancelável).
- Posição padrão: coluna vertical à direita da tela, acima do botão de pausa (fora da mão do joystick esquerdo e do mira direita); em tela baixa (`low`), faixa horizontal acima da barra. **Novo grupo `actives` em `layout-ui.js`** para o jogador arrastar a faixa (chave `pad.actives`, igual `bar`/`pause`).
- Toque longo (400 ms) num slot abre mini-card com descrição (sem usar).
- Respeitar `G.Touch.safeArea()`.

**Pausa — aba "Itens"** (nova, ao lado de Botín)
- Grade de slots (N) com cartão grande: ícone, nome, raridade (cor), descrição e botão **Descartar** (confirma com segundo toque inline "¿Seguro?", sem modal) ; tecla `Supr`/`X`.
- Teclas `1…N` selecionam o slot; no mobile, toque seleciona.
- Slots vazios aparecem com "Vazio". Texto de ajuda: "Usa los ítems con 1–N en partida. Descártalos aquí." (PT: "Use os itens com 1–N na partida. Descarte aqui.")
- Descartar nunca pausa-reanuda (já está pausado).

**Master Ball (prompt)**
- Disparo: dentro de `G.Rift.won()` (ou helper chamado dele), **antes** de `tryCapture`, se `shouldRollCapture(a)` e a bolsa tem `masterball`. Prompt de tela cheia leve: ícone grande, "¡Lo has derrotado! ¿Usar la Master Ball? Captura 100%." com botões **Usar** / **Guardar** (teclas `1`/`2`, `Enter` = Usar; mobile: dois botões grandes 56 px). Enquanto o prompt está aberto, `arena.endT` **não** corre (congelar contagem).
- **Usar** → `tryCapture(..., { guaranteed: true })`, remove a bola, segue para `startLegCine`. **Guardar** → sorteio normal (30%), bola mantida.
- Se o lendário já está em `save.owned`, o prompt mostra a nota "Ya lo tienes: ganarías un vínculo" mas permite usar.
- A tecla da bola em jogo normal mostra toast "Sólo sirve al vencer un legendario de grieta".

## 3. O que não se deve fazer

- Não editar `index.html` à mão (só `dev.html`; ele é gerado por `tools/build.js`).
- Não colocar texto PT-BR como string-fonte no JS/HTML: chave é **espanhol**, PT em `lang-pt.js` (frase inteira).
- Não usar `pl.invuln` para o Escudo (é sobrescrito); usar `pl.shieldT`.
- Não usar a palavra "objeto" na UI nova (já existe "Objeto" = equipável).
- Não permitir drops, HUD ou teclas em coop/PvP/watch.
- Não gravar a bolsa no save (`G.DB.save`) nem na nuvem; não mexer em `db.js` nem em regras Firestore.
- Não mexer em `updater.js`, `version.json` à mão, Firebase/Cloudflare.
- Não conflitar teclas: só tratar dígitos de itens com `state === 'playing'` e nenhuma tela aberta (`G.UI.isOpen(...)`); não alterar o tratamento dos dígitos de `levelup/item/pause`.
- Não alterar balanceamento de ataques, XP ou dano base.
- Não fazer o Flash afetar `boss`, `legend`, `finale`, `judge`, `invasion`, `champ`.
- Não rodar `deploy`/commit/push sem o dono pedir.

## 4. Arquivos que serão tocados

| Arquivo | Por quê | Task |
|---|---|---|
| `js/data/actives.js` (**novo**) | catálogo, pesos, `roll`, constantes `DROP` | T1 |
| `js/systems/actives.js` (**novo**) | bolsa `pl.actives`, `grant`, `use`, `discard`, timers, `onKill`, API p/ HUD/rift | T2, T3, T5 |
| `js/ui/actives-ui.js` (**novo**) | HUD (desenho + toque), overlays (seletor Doce Raro, bolsa cheia, Master Ball), aba Itens | T6–T9 |
| `js/data/trainer.js` | perks `slots` e `itemluck` | T4 |
| `js/ui/shop-ui.js` | só se a lista de perks tiver ícone/seção codificada | T4 |
| `js/entities/pickup.js` | `KIND.active`, desenho, feixe | T3 |
| `js/entities/enemy.js` | chamar `G.Actives.onKill(this)` em `die()` | T3 |
| `js/game.js` | coleta `kind==='active'`; teclas 1–N em `playing`; `pl.shieldT` tick; reset ao iniciar run | T2, T3, T5 |
| `js/entities/player.js` | `hurt()` respeita `shieldT`; campo `actives`; timers; hook de `revive` (fase 2) | T5 |
| `js/systems/rift.js` | prompt Master Ball em `won()` + congelar `endT` + bônus de Isca no `captureRate` | T10 |
| `js/systems/run-allies.js` | bônus da Isca em `tryStun` e `startCapture` | T5 |
| `js/ui/hud.js` | desenho/atalho da barra de itens e chips de efeito | T6 |
| `js/ui/layout-ui.js` | grupo `actives` arrastável | T7 |
| `js/ui/run-ui.js` + `dev.html` | aba "Itens" na pausa | T8 |
| `css/run.css` (+ `css/mobile.css`) | estilos da aba/overlays | T8, T9 |
| `js/ui/icons.js` | ícones dos 13 itens | T1 |
| `js/core/audio.js` | só se faltar SFX; preferir reaproveitar | T6 |
| `js/data/changelog.js`, `js/data/lang-pt.js`, `js/data/lang-en.js` | textos | T11 |
| `dev.html` | incluir novos `<script>` (ordem: data → systems → ui) | T1, T2, T6 |

Não tocar: `index.html`, `js/app.min.js`, `version.json`, `js/net/*`, `js/core/db.js`, regras Firebase, `js/data/moves/*`.

## 5. Tasks (ordem de implementação)

### T1 — Catálogo de itens e ícones
- **Dependências:** nenhuma
- **Arquivos:** `js/data/actives.js` (novo), `js/ui/icons.js`, `dev.html` (tag `<script>`)
- **Contexto:** copiar o formato de `js/data/items.js` (`G.Items = (() => { LIST, BY, roll })`).
- **Fazer:**
  1. Criar `G.Actives` (dados): `LIST` com os 13 itens da seção 2.3 (sem `use` aqui, apenas dados: `id,name,desc,rarity,kind,dur,icon,needsTarget`), `BY`, `DROP` (seção 2.4), `roll(source, luck)` que devolve `id|null` respeitando pesos e regra da Master Ball (não duplicar).
  2. Ícones pixel (24×24 lógicos) em `icons.js` para cada `icon`. Seguir o desenho dos existentes (função `G.Icons.draw(ctx, name, x, y, size)` e `G.Icons.html`).
  3. Registrar o `<script>` em `dev.html` depois de `items.js`.
- **Não fazer:** ainda não ligar a nada de gameplay.
- **Textos:** chaves ES da tabela 2.3 e `desc` (ES), PT na T11.
- **Aceite:**
  - [ ] `G.Actives.roll('legend', 1)` 1000× no console devolve só ids de `LIST`; Master Ball ≈4%.
  - [ ] Todos os ícones aparecem em `?dev` (teste via `G.Icons.html('rarecandy', 32)` no console).
- **Validação:** `bash tools/dev_server.sh` → `http://127.0.0.1:5599/dev.html?dev`; console sem erro.

### T2 — Bolsa e uso (lógica pura)
- **Dependências:** T1
- **Arquivos:** `js/systems/actives.js` (novo), `js/game.js`, `js/entities/player.js`, `dev.html`
- **Fazer:**
  1. `G.Actives.reset(pl)` (chamar onde a run começa, junto do reset de `pl.item`), cria `pl.actives = []`, `pl.shieldT = 0`.
  2. `slots(pl)` = `G.Trainer.run.bagSlots || 3` (T4 cria o campo; fallback 3).
  3. `grant(pl, id)` → `false` se cheio; `discard(pl, i)`; `use(pl, i)` conforme seção 2.3: instantâneos, timed (guardar em `pl.activeFx = { lure: t, xspeed: t }`), `needsTarget` abre seletor (T9), `masterball` só toast.
  4. `tick(pl, dt)` (chamar de `Game` no update do jogador, só em `playing`): decrementa `shieldT` e `activeFx`, desfaz `cdMul` do X Velocidade quando acaba.
  5. Em `Game` (~linha 925, perto de onde `playing` lê input): se `state==='playing'` e solo, para `i` de 1 a `slots`, `G.Input.tap('digit'+i)||tap('numpad'+i)` → `G.Actives.use(pl, i-1)`.
  6. `Player.hurt`: `if (this.shieldT > 0) return;` logo antes/depois da checagem de `invuln` (linha ~380) — sem tomar dano nem aplicar knockback; piscar azul no sprite (usar o mesmo mecanismo de alpha de `invuln` em ~783 mas outra cor).
  7. Flash: `G.EnemyMgr.all()` → inimigos vivos, `!remote`, dentro de ~700 px da câmera; `applyStun(4)` exceto a lista da seção 3; `G.FX.ring`/flash branco de tela (checar `G.FX` para um "screen flash"; se não existir, overlay canvas 0,25 s).
- **Não fazer:** nada de UI aqui; nenhum save.
- **Aceite:**
  - [ ] `G.Actives.grant(G.Game.player,'shield')` e `use(pl,0)` pelo console deixa o jogador imune 5 s.
  - [ ] Teclas 1–3 usam os slots em `playing`; não fazem nada em pausa/levelup.
  - [ ] X Velocidade: `pl.cdMul` volta ao valor original em 10 s (conferir num log) mesmo se usado 2× seguidas (renovar, não empilhar).
  - [ ] Flash não atordoa boss/legend/finale/judge/invasion/champ.
  - [ ] Poção com vida cheia não consome.
- **Validação:** `?dev`, console.

### T3 — Drops e pickup
- **Dependências:** T1, T2
- **Arquivos:** `js/entities/enemy.js`, `js/entities/pickup.js`, `js/game.js`
- **Fazer:**
  1. `G.Actives.onKill(e)` (em `systems/actives.js`): se `G.Coop.active||pvp||Watch` sai; define `source`: `e.legend`→`'legend'`, `e.invasion`→`'invasion'`, `e.elite && !e.boss`→`'elite'`, senão sai. Chance conforme `DROP[source] * luck`; para cada item sorteado `G.Pickups.drop('active', x±, y±, id)`.
  2. `Enemy.die()`: chamar `G.Actives.onKill(this)` no ramo não-remoto, **antes** de `RunAllies.tryStun`; não duplicar para `remote`.
  3. `pickup.js`: adicionar `KIND.active = { color:'#7ad7ff', glow:'#2a8fd0', r:9 }` + desenho (como `item`, ~194): ícone do item (`G.Icons.draw(ctx, def.icon, …)`), halo pulsando na cor da raridade e feixe vertical (linha 3 px, alpha 0,6) visível em tela; épica/lendária com brilho maior.
  2. `game.js` coleta (~803): `if (p.kind==='active') { if (mine) G.Actives.collect(pl, p) ; return; }` → `grant`; se cheio abre `G.ActivesUI.bagFull(p.value)` (T9) e devolve o pickup ao chão com `noPickT=4` quando o jogador escolhe "Deixar". Texto flutuante `+ <nome>` na cor da raridade e `G.Audio.sfx('item'||'confirm')`.
- **Não fazer:** não alterar `G.Items.roll()` nem o drop do item equipável do jefe.
- **Aceite:**
  - [ ] Forçar `G.Actives.DROP.elite = 1` no console e matar elite solta item.
  - [ ] Invasão e lendário de fenda soltam item pelas chances; coop não solta.
  - [ ] Pickup pulsante e visível no mapa; coletar põe na bolsa; cheia abre diálogo (T9).
- **Validação:** `?dev` + invasão/grieta já testáveis pelo menu dev (`tools/br-ilha-play.js` não é necessário); matar muitos inimigos.

### T4 — Perks de treinador
- **Dependências:** nenhuma (paralelo a T1–T3)
- **Arquivos:** `js/data/trainer.js`, `js/ui/shop-ui.js` (se necessário)
- **Fazer:** adicionar à `LIST` (copiando formato):
  - `{ id:'slots', icon:'bag', name:'Bolsa grande', unit:'+1 hueco para ítems activos', max:3, base:3000, grow:2.1 }`
  - `{ id:'itemluck', icon:'shiny', name:'Olfato de tesoro', unit:'+15% de probabilidad de ítem activo', max:5, base:1800, grow:1.85 }`
  - em `perks()`: `bagSlots: 3 + L('slots')`, `itemLuck: 1 + L('itemluck') * 0.15`.
  - Garantir que `snapshot()` em PvP devolve `perks({})` (já o faz → `bagSlots:3`, `itemLuck:1`).
- **Não fazer:** não migrar `tupg`/ledger; perk nova não precisa de migração (`L()` lê `0` se faltar).
- **Aceite:**
  - [ ] As duas perks aparecem em Mejoras > Entrenador e se compram.
  - [ ] Comprar `slots` nível 1 dá 4 teclas/slots na próxima run.
  - [ ] Sem perks, valores 3 e 1.
- **Validação:** `?dev`, comprar perks, iniciar run, `G.Trainer.run.bagSlots`.

### T5 — Efeitos por item
- **Dependências:** T2
- **Arquivos:** `js/systems/actives.js`, `js/systems/run-allies.js`, `js/entities/player.js`
- **Fazer:**
  - **Doce Raro (apply):** `G.Actives.rankUp(pl, move)`: `old=move; new = G.Moves.instance(old.id, old.lvl, old.tier+1)`; copiar campos de runtime que `instance` não recria (`since`, `t`, flags de evolução, qualquer `evolved/…` — **ler `js/systems/evolve.js` e `Player.replaceMove` para ver o que é preciso**); substituir no mesmo índice de `bagOf(id)`; `G.Projectiles.clearOrbs(pl)`. Disponível só se `tier < 4`. Se o movimento já está evoluído, manter o id evoluído.
  - **Clima:** `G.Weather.force(kind, 45)` + toast do clima (a função já avisa).
  - **Isca:** em `RunAllies.tryStun` multiplicar a chance ×4 se `pl.activeFx.lure>0`; em `startCapture` somar +0,20 ao `success`; em `Rift.captureRate` somar +0,10 (teto 0,30 permanece).
  - **Super Ímã:** `G.Pickups.pullAll()`.
  - **Super Poção:** `pl.heal(pl.maxHp*0.5)`.
- **Não fazer:** não mexer nas contas de `Mastery` nem em tabelas de `moves/*.js`.
- **Aceite:**
  - [ ] Doce Raro em um ataque de tier 0 vira tier 1 (conferir `Rarity.info`) e o dano/recarga mudam como em uma carta Incomum (comparar com `G.Moves.instance(id,lvl,1)` ao vivo).
  - [ ] Funciona em potenciador (`bufMoves`) sem quebrar buffs ativos.
  - [ ] Ataque evoluído mantém evolução e nível.
  - [ ] Clima aparece e termina em 45 s.
- **Validação:** `?dev`, console + olhar HUD de ataques.

### T6 — HUD (desktop) da bolsa e dos efeitos
- **Dependências:** T2
- **Arquivos:** `js/ui/hud.js`, `js/ui/actives-ui.js` (novo), `dev.html`
- **Contexto:** a barra de ataques é desenhada em `hud.js` (~1064) com `lay = barSize`; copiar `roundRect`, `C('chave', fallback)` para cores de tema.
- **Fazer:**
  1. `G.ActivesUI.drawBar(ctx, w, h, lay)` chamado do `hud.js` logo após a barra de ataques e antes das dicas.
  2. Slots 44×44, gap 6, centrados acima da barra; borda na cor de `Rarity` (comum #9fb1c9, rara #4fb4ff, épica #c47bff, lendária #ffcb3d); badge da tecla (canto sup-esq); slot vazio tracejado; anel de cooldown para `timed` ativo.
  3. Chips de efeito ativo (Isca, X Velocidade, Escudo, clima forçado pelo item) acima da barra de vida com segundos restantes.
  4. Tooltip no hover do mouse (nome + descrição) com `G.Input.mouse()`.
  5. Atualizar a pista inicial (`hud.js` ~"WASD moverse…") para incluir "1–N ítems" quando a bolsa tem item.
  6. Ocultar tudo se coop/pvp/watch.
- **Aceite:**
  - [ ] Slots vazios visíveis (N = perks), cheios mostram ícone/borda/tecla.
  - [ ] Em 1366×768 a barra de itens não sobrepõe a de ataques, nem a vida; em tela alta/ultrawide ok.
  - [ ] Número de tecla muda se o jogador reconfigurou? (não existe rebind; fixo 1–N)
- **Validação:** `?dev`, `grant` de 3–6 itens pelo console, screenshots em 1366×768 e 1920×1080.

### T7 — Mobile: toque, posição, layout
- **Dependências:** T6
- **Arquivos:** `js/ui/actives-ui.js`, `js/ui/hud.js`, `js/ui/layout-ui.js`
- **Fazer:**
  1. Em `drawBar`, quando `touch`: registrar `G.Touch.addButton(x,y,48,48, () => G.Actives.use(pl,i), 8)` por slot **cheio** (vazio não registra, para não roubar o joystick).
  2. Layout padrão: coluna à direita acima do botão de pausa (`pp = G.Touch.spot('pause')`) ou faixa horizontal em tela `low`. Respeitar `safeArea`.
  3. Toque longo (400 ms) mostra mini-card; implementar com `touchstart/touchend` do canvas ou com contador no botão (ver como `G.Touch` entrega o toque; se `addButton` só tem `fn` de toque, adicionar `onHold` opcional em `touch.js`, mantendo compatibilidade).
  4. `layout-ui.js`: novo grupo `actives` (`current`, `fit`, ícone de pré-visualização com N slots) e leitura em `drawBar` via `G.Touch.spot('actives')`.
- **Não fazer:** não mudar posições de `bar/pause/stick/aim`; não bloquear o joystick fora dos slots.
- **Aceite:**
  - [ ] Em 375×812 (iPhone SE/12 mini) e 812×375 (paisagem) todos os slots são tocáveis, sem sobrepor botão de pausa, joystick nem barra de ataques.
  - [ ] Em Ajustes > Controles > Colocar botões dá para mover o grupo e se mantém.
  - [ ] Toque longo mostra a descrição sem usar o item.
- **Validação:** DevTools mobile (`mcp` do navegador `resize_window mobile`), `http://127.0.0.1:5599/dev.html?dev`.

### T8 — Aba "Itens" na pausa
- **Dependências:** T2
- **Arquivos:** `js/ui/run-ui.js`, `dev.html`, `css/run.css`, `css/mobile.css`
- **Contexto:** copiar o padrão de Botín (`pauseTab==='loot'`, `lootMode` em `renderPause` ~1253; botões `pause-tab-*` ~1036–1060).
- **Fazer:**
  1. `dev.html` (~900): `<button id="pause-tab-actives" class="tab" data-tab="actives">Ítems activos</button>`.
  2. `run-ui.js`: ampliar `pauseTab` com `'actives'`, `wirePauseTabs`, `updatePauseTabsUI` (esconder aba em coop/pvp), `renderPause` ramo `actives` → `G.ActivesUI.renderPauseTab(containerEl)`.
  3. `renderPauseTab`: grade N slots; cartão do selecionado (ícone 56 px, nome, chip de raridade, descrição, botão **Descartar** que no 1º toque vira "¿Seguro?" por 3 s e no 2º descarta). `Supr`/`X` descarta o selecionado; `1–N` selecionam. Ajustar `pauseKey(i)` (run-ui) para rotear dígitos nesta aba.
  4. Mensagem do estado vazio: "Aún no tienes ítems. Los sueltan élites, invasiones y legendarios de grieta."
- **Não fazer:** não quebrar as outras abas (Tu Pokémon/Ayudantes/Botín); não permitir **usar** item na pausa (só descartar) — evita exploit de timing.
- **Aceite:**
  - [ ] Descartar remove da bolsa e libera slot; confirma com 2 toques.
  - [ ] Teclas 1–N selecionam, `Esc` fecha a pausa normalmente.
  - [ ] Mobile: botões ≥ 44 px, sem scroll horizontal.
- **Validação:** `?dev`, pausar com `Esc`/`P`, testar PT/ES/EN.

### T9 — Overlays: seletor do Doce Raro e bolsa cheia
- **Dependências:** T2, T3, T5
- **Arquivos:** `js/ui/actives-ui.js`, `dev.html`, `css/run.css`, `js/game.js`
- **Contexto:** `scr-item` (`offerItem` em `game.js`) é o padrão: tela com cartões `#item-cards .card` e digitos 1–N (game.js ~883). **Estudar `offerItem` e o estado que ele usa** (pausa o jogo? em coop não pode — mas aqui só solo).
- **Fazer:**
  1. **Seletor Doce Raro:** nova tela `scr-active-pick` com a lista de `pl.allMoves()` (ícone, nome, `Comum → Poco común`, antes/depois dos números principais, itens maxados desabilitados). Digitos 1–9 e toque escolhem; botão **Cancelar** e `Esc` fecham sem consumir. Estado de jogo igual ao do `scr-item`.
  2. **Bolsa cheia:** tela com os N slots + o novo item; escolher um slot troca (o antigo some); **Deixar** devolve o pickup ao chão (`noPickT=4`). Teclas `1–N` e `Esc`=Deixar.
  3. Ambas: cartões grandes, hit-area ≥ 48 px, foco por teclado, funcionam em mobile.
- **Aceite:**
  - [ ] Doce Raro: cancelar não gasta; confirmar sobe o tier e fecha.
  - [ ] Bolsa cheia: trocar, deixar, ambos corretos; pickup deixado não reabre por 4 s.
  - [ ] Jogo pausado/fiel durante a tela (sem inimigos andando).
- **Validação:** `?dev`.

### T10 — Master Ball na grieta
- **Dependências:** T2, T9
- **Arquivos:** `js/systems/rift.js`, `js/ui/actives-ui.js`
- **Fazer:**
  1. Em `won()` (rift.js ~640), antes do bloco `if (shouldRollCapture(a))`: se `G.Actives.has(pl,'masterball')` (solo), abrir prompt (`G.ActivesUI.masterBallPrompt(meta, cb)`) e **adiar** o restante do bloco até o callback (`use:true|false`). Reaproveitar o que o `if` já faz (`tryCapture`, `startLegCine`), movendo-o para uma função `rollLegendCapture(a, guaranteed)`.
  2. `arena.endT` não decrementa enquanto `arena.mbPrompt` for true (ajustar em `tickArena` ~597: `if (arena.mbPrompt) return;` antes de `arena.endT -= dt`).
  3. **Usar:** `tryCapture(..., { guaranteed:true })` + remover a bola da bolsa. **Guardar:** sorteio normal.
  4. Prompt: ícone grande, botões **Usar Master Ball** / **Guardar**; teclas `1/2`, `Enter`, `Esc`=Guardar; mobile botões 56 px.
  5. Se o jogador já capturou esse lendário (`save.owned[root]`), mostrar a nota e permitir mesmo assim.
- **Não fazer:** não alterar `LEG_CAPTURE`, nem `tryCapture` além do necessário; não mexer em coop (`a.exclusive`/`uid`).
- **Aceite:**
  - [ ] Com bola na bolsa, ao vencer lendário aparece o prompt e o timer da arena para.
  - [ ] Usar → captura sempre; bola some. Guardar → bola fica e roda o sorteio normal.
  - [ ] Sem bola, o fluxo atual não muda.
  - [ ] Shiny/`debugForceCapture` continuam funcionando.
- **Validação:** `?dev` com `G.Actives.grant(pl,'masterball')`, entrar na grieta por menu dev ou `G.Rift` de teste (ver `js/systems/rift.js` para o gatilho forçado).

### T11 — Textos, changelog, i18n
- **Dependências:** T1–T10
- **Arquivos:** `js/data/changelog.js`, `js/data/lang-pt.js`, `js/data/lang-en.js`
- **Fazer:**
  1. Todo texto novo (nomes, descrições, toasts, abas, perks, prompt) com **chave ES** no código e **tradução de frase inteira** em `lang-pt.js` e `lang-en.js`.
  2. `changelog.js`, data de **hoje**: um `new` explicando "Ítems activos" (ES e EN) + PT em `lang-pt.js`.
  3. Rodar `node tools/discord_patch_notes.js --dry-run` e conferir 100% PT-BR. **Título do embed: perguntar ao dono antes de enviar.**
- **Aceite:**
  - [ ] Em PT (padrão) nenhum texto novo aparece em espanhol; ES e EN sem chaves cruas.
  - [ ] Popup Novidades abre com o novo bloco.

### T12 — (Fase 2, opcional) Revivedor
- **Dependências:** T2
- **Arquivos:** `js/entities/player.js`
- **Fazer:** no ponto em que o jogador morre (player.js ~434–440 onde há tratamento de "último fôlego"/Banda Focus), antes de `dead=true`, `if (G.Actives.consume(pl,'revive')) { hp = maxHp*0.5; invuln = 2; efeito }`. Somente se T1–T11 estiverem ok.
- **Aceite:** morte com Revivedor retorna com 50%; sem ele, morte normal; a run não termina duas vezes.

## 6. Critérios de aceite globais

- [ ] Jogador solo consegue: receber item de elite/invasão/lendário de fenda, ver o drop brilhar, coletar, ver na barra, usar com 1–N e com toque, ver efeitos, descartar na pausa.
- [ ] Master Ball prompt correto e sem regressão na captura normal.
- [ ] Perks `slots` e `itemluck` compráveis e aplicadas na run seguinte.
- [ ] Coop e PvP intactos: sem barra, sem teclas, sem drop, sem aba.
- [ ] Mobile 375×812 e 812×375: nada sobreposto ao joystick/pausa/barra; alvos de toque ≥ 44 px.
- [ ] Teclas de dígito de `levelup`/`item`/spawn-theme/pausa **inalteradas** (regressão).
- [ ] PT-BR completo; ES/EN sem chaves cruas.
- [ ] Sem erros no console durante uma run de 10 minutos.

## 7. Validação final (o implementador executa)

1. Se a 5599 já escuta, não subir outro; senão `bash tools/dev_server.sh`.
2. `http://127.0.0.1:5599/dev.html?pt&dev`
3. Roteiro:
   - Console: `G.Actives.grant(G.Game.player,'shield'); G.Actives.grant(G.Game.player,'flash'); G.Actives.grant(G.Game.player,'rarecandy')` → barra mostra 3 itens; teclas 1,2,3 usam; Doce Raro abre seletor; Esc cancela sem gastar.
   - Encher a bolsa e pisar num pickup → diálogo de bolsa cheia; Trocar e Deixar.
   - Pausa → aba Itens → descartar com 2 toques.
   - Entrar na grieta com `masterball` → vencer → prompt → Usar e Guardar (duas vezes).
   - Comprar perks no menu → nova run → conferir slots/chance.
   - Repetir o essencial em modo mobile 375×812 e 812×375 (resize_window).
   - Coop/PvP: confirmar que nada novo aparece.
   - Mudar idioma em Ajustes: PT, ES, EN.
4. `node tools/discord_patch_notes.js --dry-run` (não enviar).
5. Build **só** quando o dono pedir publicar: `node tools/build.js && node tools/export_data.js && python tools/make_seo_pages.py`.

## 8. Ordem e tamanho

- Ordem: T1 → T2 → T3 → T4 (paralelo a T1–T3) → T5 → T6 → T7 → T8 → T9 → T10 → T11 → (T12).
- Paralelo possível: T4 com T1–T3; T8 com T6 depois de T2.
- Tamanho: T1 M · T2 M · T3 M · T4 S · T5 M · T6 M · T7 L · T8 M · T9 L · T10 M · T11 S · T12 S.

## 9. Riscos e regressões

| Risco | Por que pode acontecer | Como evitar/testar |
|---|---|---|
| Conflito de teclas 1–N | `game.js` já usa dígitos em outros estados | tratar só `playing` e sem tela aberta; teste manual de levelup/item/pausa |
| Doce Raro quebra evolução/estado do movimento | `instance()` recria o objeto, perde campos de runtime | copiar campos; comparar com carta do mesmo tier; testar em ataque evoluído e em potenciador |
| Escudo some por sobrescrita | `invuln` é sobrescrito em vários pontos | usar `shieldT` separado |
| Clima ferido em arena/nevada afeta inimigos e jogador | sand/snow causam dano a quem não é "safe" | dizer isso na descrição ("o resto sofre") e dar duração curta (45 s) |
| Flash dá exploit contra Invasão/Boss | stun em `invasion` ou `legend` | lista de exclusões; teste em boss de região, lendário e invasão |
| Prompt Master Ball trava a arena | `endT` e `legCine` correm | `arena.mbPrompt` congela; teste de saída com Esc/Guardar |
| Drop de lendário perdido no fim da arena | pickups somem ao sair | `pullAll()` já é chamado em `won()`; se a bolsa estiver cheia, a tela de troca precisa aparecer antes do fim (usar o mesmo mecanismo do `item` equipável) |
| Toque rouba o joystick | botões vazios registrados | só registrar slots cheios; `pad:8` |
| `layout-ui` com novo grupo | chave `pad.actives` desconhecida em saves antigos | `G.Touch.spot` devolve `null` e usa o padrão |
| Textos em espanhol vazam | falta de tradução de frase inteira | T11 obrigatória + conferir PT, ES, EN |
| Balanceamento (Doce Raro muito forte) | tier +1 em qualquer ataque | v1: só épico, 10% do sorteio; ajustar em `DROP` |

## 10. Decisões já tomadas

- **Só solo na v1** (mesmo corte da Invasão): drops, climas e stun em coop exigiriam sincronizar `net/`.
- **Bolsa só por run, sem save**: sem mudança de schema nem de regras do Firebase; o valor dos itens fica "usar ou perder", mantendo a pressão.
- **Sem stack**: 1 item por slot. Faz as perks de slots valerem e simplifica a UI.
- **Drop no chão (pickup), não auto-grant**: coerente com os objetos equipáveis e com a tela de "bolsa cheia".
- **Master Ball pergunta antes do sorteio** (literal ao pedido do dono). Alternativa descartada: oferecer só após falha (exigiria refazer a cinemática).
- **Itens "extras" adicionados** (do pedido "pode pensar em outros"): Super Poção, Super Ímã, e Revivedor (fase 2). Climas viraram 4 pedras (sol, chuva, areia, neve); névoa fica de fora (v1) por falta de ícone/efeito claro.
- **Elite é comum** (aparece sempre que a horda está cheia): por isso 1,2% de chance — ajustável em `DROP.elite`.
- **Nome**: "Itens ativos" (nunca "objeto" na UI).
- **Pontos para o dono, se quiser mudar** (já decididos com a recomendação acima): drop em jefe de região comum (fora v1), duração dos efeitos, chance da Master Ball.

## 11. Prompt curto para o modelo implementador

"Implemente o plano em `docs/plans/2026-11-20-itens-ativos.md` na ordem das tasks (T1→T11; T12 só se eu pedir). Não saia do escopo da seção 3. Feche os critérios de aceite de cada task antes da próxima. Idioma do jogador: PT-BR (regra `idioma-pt-br`): chave ES no código, tradução de frase inteira em `lang-pt.js` e changelog na mesma entrega. Edite só `dev.html` (nunca `index.html`). Use a porta 5599 (`bash tools/dev_server.sh`, não suba outra). Não faça build, commit, push nem deploy a menos que eu peça."
