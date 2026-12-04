# Evento de Natal — plano em fatias

Substitui o evento de Halloween (loja do Mimikyu, skins, abóboras). Data deste plano: 2026-12-04.
O evento semanal atual (Charmander x Suicune) vai até 2026-12-06; a run do Natal entra depois dele.

## Decisões já aprovadas pelo dono
- **Cenário:** neve, chão, props (composição coerente, não props soltos), luz e UI. **Fora:** inimigos e boss temáticos na run normal.
- **Loja do Delibird** (substitui a do Mimikyu).
- **Música** natalina.
- **Mecânicas:** presentes (drop), moeda do evento, Amigo Secreto (co-op).
- **Run especial do evento** (no molde de `G.WeekEvent`) com o modificador *Nevasca* e o objetivo *Acender a árvore*; boss = **Delibird Gigantamax**.
- **Primeira skin à venda:** Pikachu Pão de Mel (e linha evolutiva Pichu/Raichu). Não há megas desses no jogo.
- **Regra de execução:** todo trabalho visual (pixel art, VFX, cenas, ícones, CSS visual) é feito por **subagente Opus 5.5, effort médio**, conferido por screenshot.

## Base técnica (do mapa do Halloween)
- `G.Season` (`js/data/season.js`) é o interruptor do tema: `id`, `on()`, `apply()`, `HUD`/`paint`, `menuTrack()`/`runTrack()`, moeda (`onKill`). Hoje só conhece `'halloween'`.
- `G.WeekEvent` (`js/data/event-week.js`) é o molde da run especial: Pokémon fixo, boss (`bossKit`), bioma, `from`/`until`, `rules[]`, skin de prêmio.
- Halloween não muda o mundo; só HUD, CSS, música, loja, skins. O mundo vem dos biomas de evento (`G.AuroraTundra`, `G.MoonValley`, `js/world/tiles.js`). A Tundra da Aurora já tem neve e é o ponto de partida.
- Skins: `G.Skins.LIST`/`SHINY_VARIANTS`. **Id novo de skin precisa existir na lista antes do deploy**, senão o `sanitize` apaga do save.
- Música é toda sintetizada (`js/data/music.js`, `G.MUSIC[nome]`), sem arquivos de áudio.
- Moeda nova exige: campo em `newSave`, `n(...)` no sanitize, chave no ledger `CUR` (`js/core/db.js`), regra em `firestore.rules`, contagem na run (`pl.*`), payout (`game.js`), HUD.
- Co-op: host autoritativo; pickups criados só no host; efeitos ao convidado via fila `m.q` e `applyHostEvent`.

## Pontos de atenção
- **Delibird não tem Gigantamax oficial.** Os Gigantamax de Espada/Escudo são formas redesenhadas de espécies específicas (Charizard, Pikachu, Eevee, Snorlax, Lapras etc.). Em batalha: Dynamax ~3x de tamanho, aura vermelha ("Dynamax Band" energy), barra de HP estendida, dura 3 turnos, e dá um golpe G-Max exclusivo da forma. O Delibird Gmax será **design de fã**, seguindo esse molde: redesenho visual próprio + aura + golpe exclusivo.
- Pikachu/Pichu/Raichu: o gerador `tools/natal_pao_de_mel_sprite.py` só tem Idle e Walk. Faltam Attack, Shoot, Charge, Hurt e Faint antes de a skin entrar no jogo.
- Em co-op o convidado hoje não ganha moeda de evento (só o host credita). Decidir se o Natal corrige isso (recomendado, por causa do Amigo Secreto).
- Run do evento é solo (`WeekEvent.start` bloqueia salas). O Amigo Secreto vale nas runs normais em co-op.
- Boss/ataques: seguir o espírito da skill de ataques do repo — **ficha do boss aprovada pelo dono antes de codar**.

## Fatias (ordem de implementação)

### Fatia 0 — Fundação e virada de tema
Não visual.
- Generalizar `G.Season` para vários temas (`id: 'natal'`, `on()` por tema, classe `season-natal`, `theme-color`). Desligar Halloween: loja do Mimikyu some do menu/Mochila; **abóboras e skins já compradas permanecem no save**.
- Moeda do evento (nome a definir, ex. *Bastões de Doce*): `save.<moeda>`, sanitize, ledger, `firestore.rules`, `pl.<moeda>`, payout, contador na run.
- Registrar a skin `natal`/Pão de Mel em `G.Skins` (lista de dex 172, 25, 26) para o save não descartar.
- Entregável: build limpo, nada visível ainda além do interruptor.

### Fatia 1 — Presentes e moeda (gameplay)
- Pickup `gift` (`pickup.js`: KIND, ICON, `onCollect`, `PICK_SFX`), drop raro de inimigos; presente dourado em elites e bosses.
- Efeito ao abrir: buff temporário aleatório (velocidade, ímã de XP, dano — via `G.Buffs`) ou moeda do evento. Spawn de presentes e crédito de moeda replicados no co-op.
- **Visual (subagente Opus 5.5 médio):** ícone do presente, animação de abrir, partículas, ícone da moeda e do contador no HUD.

### Fatia 2 — Tema visual do cenário
Tudo por subagente Opus 5.5 médio.
- CSS/HUD natalino (`css/season-natal.css`, `Season.HUD`): moldura de azevinho, vermelho e verde, flocos no menu, chapéu no logo, banner do evento no menu.
- Mundo: `G.Xmas` análogo a `G.AuroraTundra` — chão nevado, poças de gelo, **uma composição coerente** (vila natalina em torno de pinheiro central: pinheiros com luzes, bonecos de neve, bengalas gigantes, casinhas com janelas acesas), neve em duas camadas de parallax, acúmulo leve, vinheta azul-fria com pontos quentes. Preview em página própria (padrão `tools/cenario-tundra-preview.html`).
- Banner do gacha com pool de gelo.

### Fatia 3 — Música e SFX
- `G.MUSIC.natal` (menu), faixas de partida, loja (caixinha de música), tema de boss em tom menor; só arranjos de **domínio público** (Jingle Bells, Deck the Halls, We Wish You a Merry Christmas, Carol of the Bells tradicional, Greensleeves, O Come All Ye Faithful). `Season.menuTrack()`/`runTrack()` devolvem as faixas natalinas.
- SFX: abrir presente, sino ao pegar XP, "ho ho ho" no level up, gelo quebrando.
- Não é visual; fica comigo/subagente de código.

### Fatia 4 — Loja do Delibird + skin Pão de Mel integrada
- `G.DelibirdUI` clonando `mimikyu-ui.js`; tela `#scr-delibird`; entrada em `shell.js` e aba da Mochila; compras via `G.Skins.grant`. Catálogo inicial: **Pikachu Pão de Mel (linha Pichu/Pikachu/Raichu)**; preços a definir.
- **Visual (subagente Opus 5.5 médio):**
  - cena animada da loja (Delibird balconista, neve, luzes, personagens);
  - as 5 poses faltantes do Pão de Mel (Attack, Shoot, Charge, Hurt, Faint) para Pichu, Pikachu e Raichu;
  - integração das folhas em `assets/pokemon/{172,25,26}/natal/` e `G.SKIN_SPRITE`;
  - tinta dos ataques via `colors` na skin.

### Fatia 5 — Amigo Secreto (co-op)
- Opcode novo `gift` (convidado→host→alvo e host→convidado), botão/atalho no HUD de co-op, item de presente que um jogador dá ao outro; quem dá ganha moeda do evento. Crédito de moeda também ao convidado.
- **Visual (subagente):** botão, indicador de presente recebido, animação de entrega.

### Fatia 6 — Run especial do evento (sem boss)
- Nova entrada em `G.WeekEvent.EVENTS` (`from` após 2026-12-06, `until` a definir): bioma de Natal, Pokémon fixo, regras.
- Modificador **Nevasca**: a neve engrossa com o tempo da run; inimigos e jogador ficam um pouco mais lentos; ataques de gelo e água mais fortes (`typeMul`, `resistMul`).
- Objetivo **Acender a árvore**: 3 a 5 luzes por run espalhadas pelo mapa; árvore completa dá bônus no fim e moeda extra.
- **Visual (subagente):** luzes coletáveis, árvore/marcador no HUD, efeito da Nevasca (neve que engrossa, tint), banner e modal do evento.

### Fatia 7 — Boss: Delibird Gigantamax
- **7a. Ficha do boss** (ataques, fases, arena, golpe G-Max) → **aprovação do dono antes de codar**.
- **7b. Visual (subagente Opus 5.5 médio):**
  - redesenho pixel art do **Delibird Gmax** (forma de fã: saco gigante de presentes, adereços natalinos), 7 spritesheets + meta;
  - intro cinematográfica (`*-fx.js` + `marks()` no padrão de `T_MOON`/`T_SUI`);
  - arena natalina;
  - aura vermelha/neve da transformação.
- **7c. Gameplay:** `SPEC_DELIBIRD_EVT` + `EVENT_SPECS` + `bossKit` em `region-boss.js`. Fase 1: Delibird normal; ~70% HP: transformação em Gigantamax (escala ~3x, aura, barra de HP estendida); ~35%: fúria. Golpes inspirados em *Present*: presentes que ora explodem, ora curam o jogador; golpe G-Max exclusivo; música de boss.
- **7d.** Prêmio da run (skin a definir) via `WeekEvent.reward`.

### Fatia 8 — Fechamento
- Traduções de frase inteira em `js/data/lang-pt.js` (+ en/fr/it conforme padrão) para todo texto novo; `js/data/changelog.js` (es/en) na mesma alteração.
- Build (`node tools/build.js && node tools/export_data.js && python tools/make_seo_pages.py`), checagem de console, teste em co-op, teste de save (sanitize/merge).
- Deploy pela skill do repo; patch notes no Discord em PT-BR com `--title` fornecido pelo dono.

## Sugestão de lançamento em 3 ondas
1. **Onda 1 (Natal começa):** fatias 0, 1, 2, 3, 4 — tema, moeda, presentes, loja, skin Pão de Mel, música.
2. **Onda 2:** fatia 5 — Amigo Secreto.
3. **Onda 3 (antes do dia 25):** fatias 6 e 7 — run especial e boss.

## Perguntas em aberto
1. Nome da moeda do evento (*Bastões de Doce*?) e preços da loja.
2. Datas: fim do evento de Natal e janela da run especial.
3. Pokémon fixo da run especial e skin de prêmio (a run do Charmander dá skin shiny).
4. Em co-op, o convidado passa a ganhar moeda do evento?
5. O que acontece com as abóboras restantes (ficam no save; converter?).
6. Outras skins natalinas na loja além do Pão de Mel (as outras 9 do Pikachu)?

---

## Estado (2026-12-04) — fatias 0 a 8 implementadas, sem deploy
Mudanças de desenho em relação ao plano acima (decisões do dono):
- **A run do Natal não é semanal** (`G.WeekEvent`): qualquer Pokémon, solo, Normal, repetível, +50 Bastões de Doce por vitória (`js/systems/xmas-run.js`, `run.xmas`). Modificador **Nevasca** e objetivo **Acender a árvore** (5 luzes; +2 cada, +15 e cura com a árvore completa).
- **Amigo Secreto** é automático (sem botão): em co-op não-PvP o presente recolhido vai para um companheiro vivo ao acaso; quem dá ganha 2 (dourado 4) Bastões.
- **Música:** só o refrão de *Jingle Bells* (menu) e o 1º verso de *Joy to the World* (loja) são de domínio público; as demais faixas são originais.
- **Boss:** Delibird Gigamax (design de fã), ficha em `docs/ataques/ficha-delibird-gmax.md`; resistência a Pedra/Fogo/Elétrico/Aço só enquanto Gmax; shiny permitido; presente dourado por portão (70%/35%).
- **Skin Pão de Mel** (Pichu/Pikachu/Raichu, 7 poses, normal e shiny) à venda na Loja do Delibird (300 Bastões); golpes elétricos tingidos pela skin.
- **Halloween desligado** (`G.Season` id `'natal'`); abóboras e skins de Halloween continuam no save.

Pendente / a validar antes do deploy:
- Deploy de `firestore.rules` (validação de `candy`), se quiser a validação no servidor.
- Testar co-op real com dois clientes (Amigo Secreto: eventos `gift`, `gcd`, `gf`).
- Jogar a luta contra o Delibird Gigamax de verdade (calibrar dano/ritmo; anéis empilhando em `hazards.js`; bombas limitadas a uma por Presente).
- Confirmar se a invasão forçada (≥ 8:00) pode coincidir com a entrada do chefe.
- Preços (8/70/300) e taxa de presentes (1/140) são chute: calibrar jogando.
- Discord (`--title` do dono) e deploy só quando o dono pedir.
