# Plano: Zapdos — primeira fenda única (Kanto)

- Data: 2026-11-14
- Pedido original: Bosses de fenda com arena, identidade visual, intro e kit de ataques próprios; começar por Zapdos (Kanto), com tela de preview por boss; ataques desafiadores que usam a arena; em cada fase podem cair ataques da fase atual e das anteriores.
- Resultado visível: ao enfrentar Zapdos na fenda, chuva escura, arena alagada com ilhas secas e quatro rochas altas, intro com trovões e descida do lendário, luta com ataques nomeados por fase (Thundershock, Bico Broca, Thunderbolt, Canhão Zap, High-Voltage Siege), preview em `tools/zapdos-rift-preview.html`.
- Fora de escopo desta entrega: outros lendários Kanto; rebalance de PV base; deploy; mudar gacha/Pokédex.

## 1. Contexto atual

| Peça | Onde | Hoje |
|------|------|------|
| Fenda | [`js/systems/rift.js`](js/systems/rift.js) | Arena por **tipo** aleatório (`G.U.pick(mon.types)`), tema em [`js/world/tiles.js`](js/world/tiles.js) `ARENA_THEMES.electric`, boss genérico `bossMove` (4 skills genéricos). Fases 3 + cap 1 % já em `clampHit`. |
| Terreno arena | [`js/world/world.js`](js/world/world.js) `terrainRaw` | `pools`/`pillars` procedural; `lake`/`clear` só em temas de chefe regional. |
| Chefe regional | [`js/systems/region-boss.js`](js/systems/region-boss.js) | Modelo: cinemática → `drive(e)` → ataques por fase, temas `mewtwo`/`lugia`… em `ARENA_THEMES`. |
| Preview | [`tools/mewtwo-intro-preview.html`](tools/mewtwo-intro-preview.html), [`tools/raio-ataques-preview.html`](tools/raio-ataques-preview.html) | HTML standalone, canvas, botões de seek / lista de mecânicas. |
| Projéteis × rocha | [`js/world/world.js`](js/world/world.js) `projectileBlock`, [`js/systems/combat.js`](js/systems/combat.js) | Parede e props sólidos bloqueiam. |
| Zapdos | dex **145**, `SPRITE_META` scale 2, `hv: 1` (voa) | Tipos electric/flying; pool Kanto `gen === 1`. |

## 2. Arquitetura proposta

```mermaid
flowchart TB
  start[start rift] --> pick[legendPool]
  pick --> reg{G.RiftBosses.byDex?}
  reg -->|145| cfgZ[cfg.arenaKey zapdos]
  reg -->|outro| cfgT[cfg.type tema tipo]
  cfgZ --> begin[begin + setArena]
  cfgT --> begin
  begin --> cine{cine intro?}
  cine -->|sim| fight
  cine -->|não| fight[fase fight]
  fight --> drive[G.RiftBoss.drive Zapdos]
  drive --> hurt[clampHit fases]
```

1. **[`js/data/rift-bosses.js`](js/data/rift-bosses.js)** — registro: `byDex`, nome, `arenaKey`, `music`, lista de ataques `{ id, nameKey, minPhase, desc }` (para preview e UI).
2. **[`js/systems/rift-boss.js`](js/systems/rift-boss.js)** — `spec(dex)`, cinemática Zapdos, `drive(e,dt,pl)`, helpers de ataque, `isDryTile(tx,ty)` para Siege, export `drawOverlay` se precisar escurecer arena.
3. **`ARENA_THEMES.zapdos`** — paleta tempestade, `layout: 'zapdos'`, `pools` alto, `weather: 'rain'`, nome ES para i18n.
4. **`world.js`** — ramo `th.layout === 'zapdos'`: ~75 % água, ilhas secas em anel, **4 pilares WALL** fixos (coords normalizados ao centro da arena, cobertura projétil).
5. **`rift.js`** — se `G.RiftBosses.byDex(mon.dex)`: `cfg.arenaKey = boss.arenaKey`, `cfg.type` electric (legado); `begin` usa `cfg.arenaKey || cfg.type` em `setArena` e `setBiome`; após `begin`, host chama `G.RiftBoss.startIntro(arena)`; `spawnLegend` marca `e.riftBossDex = 145`, `e.flying = true`, desliga `bossInit` genérico.
6. **`enemy.js`** — em `update`/`bossMove`: se `e.riftBossDex && G.RiftBoss.drive` → `drive` (como `finale`).
7. **Preview** [`tools/zapdos-rift-preview.html`](tools/zapdos-rift-preview.html) — abas: Arena (terreno + rochas), Intro (timeline), Ataques (cartão por skill, badge Fase 1–3, botão “disparar” no canvas).

### Ataques (comportamento alvo)

| ID | Fase min | Nome (UI) | Implementação sugerida |
|----|----------|-----------|------------------------|
| `thundershock` | 1 | Thundershock | `Hazards` linhas radiais ou feixes com `delay`; depois zona `electric` no traço. |
| `drill-peck` | 1 | Bico Broca | Estado `e.riftDash` (Charge → dash em linha, dano contato/hazard beam curto). |
| `thunderbolt` | 2 | Thunderbolt | Várias `zone` com `delay` + sombra (`vis: 'pillar'` ou círculo escuro em `hazards.js`) em tiles aleatórios (evitar safe spawn). |
| `zap-cannon` | 2 | Canhão Zap | Projéteis grandes homing (`G.Projectiles` ou shot boss) com `collide` em rocha/parede (parar, não atravessar). |
| `high-voltage` | 3 | High-Voltage Siege | Cast longo: piscar água (`G.World` liquids + overlay); ao resolver, dano % HP em jogador sobre tile água; ilhas secas seguras (`isDryTile`). |

**Regra de fase:** `pickAttack(e)` só escolhe entre ataques com `minPhase <= e.legendPhase` (fases anteriores permanecem no pool).

**Intro Zapdos (~12 s):** `phase: 'cine'` em arena; `G.Weather.force('rain')` + escurecer overlay; trovões `G.Hazards` decorativos ou FX; Zapdos em `y` alto, `anim` Idle/Walk descendo; ao `LAND`, `phase: 'fight'`, spawn já existente ou teleporta boss ao centro-norte.

## 3. O que não se deve fazer

- Não quebrar lendários sem entrada em `rift-bosses.js` (continuam tipo genérico).
- Não editar `index.html` (só `dev.html` + scripts).
- Chaves ES no código; PT em `lang-pt.js` para nomes novos de arena/avisos.
- Não remover cap 1 % / 3 fases de `rift.js`.
- Preview não precisa ir para produção no `build.js` (ferramenta dev).

## 4. Tasks (ordem)

### T0 — Infraestrutura
- Arquivos: `rift-bosses.js`, `rift-boss.js`, `dev.html` (scripts após `rift.js`).
- `byDex(145)`, `debugArenaDex(145)` em `G.Rift`.
- Aceite: consola `G.Rift.debugArenaDex(145)` abre arena Zapdos (mesmo layout provisório).

### T1 — Arena Zapdos
- `ARENA_THEMES.zapdos`, `terrainRaw` layout, 4 rochas, ilhas secas.
- Aceite: preview e partida mostram água dominante, 4 coberturas, corredor spawn seguro (`arenaSafe`).

### T2 — Preview (`tools/zapdos-rift-preview.html`)
- Desenhar arena + lista de 5 ataques com fase; intro com botões seek.
- Aceite: dono consegue validar visual sem partida completa.

### T3 — Intro cinemática (in-game)
- `G.RiftBoss.startIntro`, bloquear dano/spawn até fim; coop: host autoridade.
- Aceite: entrar na fenda Zapdos mostra chuva/trovões/descida antes do timer de 150 s contar (ou congela `arena.t` durante cine — decidir e documentar no código).

### T4 — Fase 1 (Thundershock + Bico Broca)
- `drive` + telegraphs; integrar `legendPhase`.
- Aceite: só fase 1 na vida alta; desvios claros.

### T5 — Fase 2 (+ Thunderbolt + Canhão Zap)
- Sombras de raio; homing para nas rochas.
- Aceite: fase 2 usa também ataques da fase 1.

### T6 — Fase 3 (+ High-Voltage Siege)
- Brilho na água + dano só em charcos.
- Aceite: sobreviver em ilha seca; morte na água se ficar parado.

### T7 — i18n + changelog
- Nome arena ES: p.ex. `Tormenta Eléctrica` / PT; linhas em `changelog.js` + `lang-pt.js` (fenda Zapdos única).
- `node tools/discord_patch_notes.js --dry-run` quando for deploy.

## 5. Validação

1. `http://127.0.0.1:5599/dev.html?dev` → `G.Rift.debugArenaDex(145)`.
2. `http://127.0.0.1:5599/tools/zapdos-rift-preview.html`.
3. Solo: vencer/perder, fases, cap 1 %.
4. Co-op: host spawn, guest vê arena e boss remoto.
5. Regressão: Articuno/Moltres ainda com arena por tipo.

## 6. Decisões recomendadas

- **Ordem de trabalho:** T2 preview em paralelo com T1 arena (iterar arte antes de IA pesada).
- **Música:** reutilizar `G.MUSIC.rift` até existir `G.MUSIC.zapdos` (opcional T7).
- **Timer 150 s:** pausar `arena.t` durante cinemática (recomendado).

## 7. Prompt implementador

Implementar `docs/plans/2026-11-14-zapdos-fenda-unica.md` em T0→T7. Copiar padrões de `region-boss.js` só onde couber; não generalizar outros lendários ainda. Preview obrigatório antes de fechar T6.