# Arceus (dex 493), kit do chefe de Sinnoh

Implementado em `js/systems/region-boss.js` (`startArceus`, `ARC_*`). Dano sempre `normal`; as Placas só mudam a cor.

## Fúrias (1/3 e 2/3 da vida perdida)
`ARC_FURY`, portões `LAB_GATES` (66,7% e 33,3%). Tudo nasce por `fa()` (área), `fw()` (aviso) e `fs()` (projétil); atrasos e cooldowns dividem por `FU.speed`.

| Fúria | Área | Velocidade (aviso, cooldown) | Projétil |
|---|---|---|---|
| 0 | x1 | x1 | x1 |
| I | x1,25 | x1,4 | x1,4 |
| II | x1,5 | x1,8 | x1,8 |

## Ataques
- Fase 1 (ordem fixa): `veloz` (Velocidade Extrema, dash com rastro), `esferas` (leque em duas velocidades + rajada com `lead`), `hiper` (Hiper-Raio), `juicio` (fileira de pilares).
- Fase 2 acrescenta: `roda` (anéis com buraco), `rasgo` (dois X de raios), `chuva` (zonas escalonadas).
- Fase 3 acrescenta: `varredura` (raio giratório), `espiral` (3 braços de projéteis), `tiempo` (Rugido do Tempo, pesado, deixa exausto +1 s).
- Cooldown base `ARC_CD` 2,4 / 1,7 / 1,25 s. Fúrias usam `bagPick`; combo curto 30% (I) e 50% (II), exceto `ARC_HEAVY`.

Valores de dano (`pct`, limitado a 12-32%) e de frações de projétil são pontos de partida a calibrar jogando.
