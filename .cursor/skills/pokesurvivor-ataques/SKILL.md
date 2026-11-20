---
name: pokesurvivor-ataques
description: >-
  Cria, reformula ou melhora ataques do PokéSurvivor (visual, funcionamento e/ou
  balanceamento) com o pipeline de fichas aprovadas pelo dono e subagentes
  especializados. Usar quando pedirem ataque novo, reformular os ataques de um
  tipo, melhorar a animação ou a identidade de um golpe, ou balancear ataques.
---

# Ataques — pipeline de criação e melhoria

Quem orquestra é a conversa principal. O corpo dos subagentes é o mesmo nos dois harnesses; só o `model` muda.

- **Cursor:** `.cursor/agents/ataque-*.md` (prioridade sobre a pasta do Claude). Lançar **sem** nomear modelo — se a chamada passar um modelo, ele substitui o do arquivo.
- **Claude Code:** `.claude/agents/ataque-*.md` (`sonnet` em todos os agentes).

Cada um tem um escopo pequeno de arquivos. **Nada de código antes do dono aprovar a ficha de cada ataque.**

Leitura obrigatória antes de começar: `docs/ataques-animacoes-fluxo.md` (camadas, `kind`, checklist).

## 1. Escolher o modo

Três tipos de ação, que podem vir sozinhas ou juntas:

| Modo | O que é | Fases que liga |
|---|---|---|
| **Visual** | Melhorar só a aparência/animação de um ataque que já funciona | 0 → 2 → 5 |
| **Funcionamento** | Dar identidade ao ataque (ex.: Seed Bomb vira semente que explode no impacto) | 0 → 1 → 2 → 3 → 4 → 5 |
| **Balanceamento** | Só números | 0 → 4 → 5 |
| **Novo / reformulação** | Ataque novo ou reforma total | todas |

Se o pedido não deixa claro o modo, **inferir e dizer em uma linha qual modo você assumiu**; só perguntar se mudaria muito o trabalho.

## 2. Fases

**Fase 0 — Briefing.** Rodar `node tools/balance/ataques_balance.js --type <tipo>` (estado atual), ler `js/data/moves/<tipo>.js`, o preview do tipo (`tools/<tipo>-ataques-preview.html`) e, se o tipo ainda tem código no `combat.js`, localizar o bloco (grep pelos ids). Resumir ao dono em poucas linhas: o que existe, o que está fora da curva, o que parece sem identidade.

**Fase 1 — Design (ficha por ataque).** Agente `ataque-designer`. Para **cada** ataque, uma ficha (`references/ficha-ataque.md`) com 2–3 alternativas e uma recomendada. O dono aprova **cada ficha** (aprovar, trocar de alternativa ou corrigir). Sem ficha aprovada, a fase 2 e a 3 não começam. **Lote:** pedir as fichas de todos os ataques do tipo numa única chamada do designer (ele lê catálogo, `moves.js` e harness uma vez só), não uma chamada por ataque.

**Fase 2 — Visual.** Agente `ataque-vfx`. Só `js/entities/vfx*.js`, `fx.js`, `projectile.js` e o preview do tipo. Estende o preview ANTES de ligar no jogo e confere por screenshot (`#debug` + `shot()` nos previews). Ao fechar, o dono vê o preview.

**Fase 3 — Funcionamento.** Agente `ataque-gameplay`. `js/data/moves/<tipo>.js`, `moves.js` (escada/`EVO_MODS` por `kind`), `combat.js` / `combat-<tipo>.js`, `projectile.js`, `enemy.js`, `player.js`. Regra: **se o tipo ainda vive no `combat.js`, migrar o bloco dele para `combat-<tipo>.js` primeiro, sem mudar comportamento**, e provar com o teste A/B (ver §4). Só então mudar o comportamento.

**Fase 4 — Balanceamento.** Agente `ataque-balance`. Roda o harness, compara com a mediana, propõe números (sempre dizendo o que o modelo NÃO cobre: burn, splash, escudos…) e aplica só o que o dono aprovar. Os pedidos de "mais forte/mais fraco" do dono valem mais que o modelo.

**Fase 5 — Fechamento.** Agente `ataque-fechamento`: PT-BR de frase inteira em `lang-pt.js`, `changelog.js` (ES+EN, `new/chg/fix` da data), snapshot, build e revisão cruzada. **Não** commitar nem fazer push sem o dono pedir; deploy segue `pokesurvivor-deploy`.

## 3. Paralelismo

- Fase 2 (visual) e fase 3 (funcionamento) **podem rodar em paralelo** quando tocam arquivos diferentes: o `ataque-vfx` só em `vfx*.js`/`fx.js`/preview; o `ataque-gameplay` só em `moves/<tipo>.js`/`combat*.js`. O contrato entre os dois é a ficha (nomes de formas, campos novos do golpe).
- Dois agentes que escrevem nunca tocam o mesmo arquivo. Um agente por tipo por vez.
- Cada brief passa: caminho da ficha aprovada, arquivos do escopo, o que significa "pronto" e os comandos de verificação.

## 4. Ferramentas de verificação (usar sempre)

```bash
node tools/balance/ataques_balance.js --type <tipo>        # DPS por ataque/nível vs mediana (▲ ▼ = fora da faixa)
node tools/balance/ataques_balance.js --move <id>          # detalhe de um ataque
node tools/balance/ataques_balance.js --snapshot-check     # catálogo idêntico ao snapshot? (refatoração pura)
node tools/balance/ataques_balance.js --snapshot-update    # regravar o snapshot depois de mudança INTENCIONAL de números
```

- **Snapshot:** depois de mudar números de propósito, regravar (`--snapshot-update`) e dizer isso no resumo. Depois de refatoração pura, `--snapshot-check` tem que passar.
- **Teste A/B do combate** (mexeu em `combat*.js` sem querer mudar comportamento): `tools/balance/combat_fingerprint.js`, `await run.ab({old, new})` no navegador (instruções no cabeçalho do arquivo; servidor `bash tools/dev_server.sh`, `http://127.0.0.1:5599/dev.html?dev`, `G.DB.playAsGuest()` antes). Tem que dar `changed: []`.
- **Leitura do harness:** modelo analítico (dano × acertos × alvos ÷ ciclo). Confiança `baixa` (mine, meteor, trail, quake, vortex) não é veredito. O que não entra (burn, splash, stun, escudo, crit) está na coluna `extras`.
- **Preview do tipo:** abrir `http://127.0.0.1:5599/tools/<tipo>-ataques-preview.html` e olhar de verdade (screenshot). Preview de tipo novo: copiar o mais próximo (`vento`, `planta`…) e trocar o tipo.

## 5. Onde mora cada coisa

| Coisa | Arquivo |
|---|---|
| Golpes, físicos, evolução própria de um tipo | `js/data/moves/<tipo>.js` (`raw`, `physical`, `evo`, `evoMods`) |
| Escadas de nível, `EVO_MODS` por `kind`, instância, UI | `js/data/moves.js` |
| Motor de combate | `js/systems/combat.js` |
| Combate próprio de um tipo (migrado) | `js/systems/combat-<tipo>.js` (hoje só `combat-grass.js`); helpers em `G.Combat.ctx`, `ghost` lê-se `C.ghost` |
| Visual | `js/entities/vfx.js` (`G.VFX.MOVE[id]`), `vfx-water.js`, `vfx-grass.js`, `fx.js`, `projectile.js` |
| Animação do Pokémon ao lançar | `js/entities/player.js` → `cast(m)` |
| Texto | `desc` e `name` em **espanhol** (chave i18n); PT-BR em `js/data/lang-pt.js` (frase inteira) |
| Novidades | `js/data/changelog.js` |

Tipo novo no catálogo: criar o arquivo em `js/data/moves/`, listar o tipo em `TYPES` de `moves.js` e adicionar `<script>` em `dev.html` (e nos previews).

## 6. Regras do projeto que valem aqui

- Editar `dev.html`, nunca `index.html`. Build: `node tools/build.js && node tools/export_data.js && python3 tools/make_seo_pages.py` (só no fechamento/deploy).
- Língua do jogador e do dono: **português brasileiro**. Espanhol é só chave i18n.
- Commit sem "Co-Authored-By" nem assinatura de IA; commit/push só quando o dono pedir.
- `fields` e `pending` do combate nunca se reatribuem (mutar no sítio).
- Todo ataque também dana destrói props do cenário; no cooperativo o fantasma (`ghost`) repete o visual sem dano.

## 7. Formato do resumo ao dono (a cada fase)

Curto: o que foi feito, o que foi **verificado** (comando + resultado) e o que **não** foi (ex.: "não joguei partida completa", "modelo não cobre burn"). Nunca dizer "pronto" sem a verificação da fase.
