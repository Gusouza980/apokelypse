# Terra (ground) — fichas APROVADAS pelo dono (alternativa A em tudo)

Decisões: fio «Anclar y sacudir» aprovado; Tormenta Arena entra; Chapoteo Lodo mexe no Anclado;
evolução do Bucle Arena exige `syn_vortex`; Excavar entra (custo alto); Disparo Lodo perde cobertura nv5
(escada própria). Discos (`tms.js`) dos golpes novos: NÃO mexer (dono decide depois).

## Fio do tipo
- Estado existente `ground → root` («Anclado»), em `BY_TYPE` de `js/data/type-status.js` (cap 6, 4 s, imune Terra).
- Regra nova: `G.TypeStatus.groundMul(e, k)` = 1 + 0,05·k·root. `k=1` padrão; sísmicos levam `seismK: 2` (máx ×1,60; normais máx ×1,30).
  Entra em `dressHit` (combat.js ~l.214) ao lado do `dragonMul`. Cor de dano marrom quando > ×1,15. PvP não vale.
- Campo novo `root: n` = acúmulos por golpe (padrão 1, via `statusK`); semeadores usam 2.
- Primitiva `terrain` em `js/systems/combat-ground.js`: campo `{x,y,r,life,root,slow,tickDmg}`; tica a cada 0,5 s (Anclado + dano pequeno); cap 6 por jogador (o mais velho some); desenho barato. `fields` nunca se reatribui.
- Clima: `G.Weather.force('sand', dur)` já existe.
- Criar `js/systems/combat-ground.js` (migrar primeiro o bloco de ground do combat.js SEM mudar comportamento, provar com combat_fingerprint A/B `changed: []`), pendurar por `m.campo && X.fn` como dragão/aço. Registrar `<script>` em dev.html e previews.
- Coop: tudo no anfitrião; ghost só repete o visual.
- Nomes da tabela `evo` são dado morto (nome não muda ao evoluir).

## Existentes
1. **mud-shot** (nova): dmg 10, count 6, cd 1,1. Escada própria `mudnova`: nv2 +2 gotas, nv3 +40% dano, nv4 −20% recarga, nv5 +2 gotas (sem perfuração). Cada gota que acerta = Anclado ×1; a que falha cai em splat (partícula). Evo nv5: ×1,5 dano, +2 gotas, gota que NÃO acerta deixa terreno de lodo 2,5 s (r 22). Melhoria `shots`. Alvo score nv1≈34, nv5≈150, evo≈270. Visual: gota `blob` marrom, rastro `dirt`, splat.
2. **bulldoze** (aura): `beat: 3`. Pulsos 1–2 normais; 3.º «Sacudida»: raio ×1,5, dano ×2, `seismK:2`, Anclado +2, empurrão. dmg 8, cd 0,75, r 80. Evo: ×1,5 dano; Sacudida solta 6 estilhaços (r 140, 40% dano) que criam 2 terrenos. Melhoria `syn_aura`. Alvo 36/160/285. Visual: anel de poeira por pulso; Sacudida anel duplo + `Camera.kick` 0,1.
3. **bonemerang** (boomerang): dmg 18, cd 1,0, r 230. «Hueso Clavado»: no ponto mais longe crava 0,8 s como terreno (r 26, ticks 35% dano, Anclado ×1), depois volta (flag `plant` no projétil; mexe em projectile.js). Escada própria `bonefling` (+osso, +45%). Evo: +1 osso, ×1,6 dano, ao arrancar solta 3 lascas em leque (50%). Melhoria `atk`. Alvo 41/125/235.
4. **spikes** (mine): dmg 20, cd 1,3, count 2, r 56, dur 8. Minas caem à frente da mira (110–150 px, leque) (`m.ahead` no `mines()` ~l.857). Ao detonar deixam terreno (r 40, 2 s, reaplica Anclado). Evo: minas ligadas por rachaduras; quando uma detona, outras a ≤160 px detonam 0,12 s depois (Anclado ×2); máx 6 por cadeia, 1 explosão por frame. Melhoria `syn_mine`. Alvo 36/115/230.
5. **sand-tomb** (vortex): «Arenas Movedizas». dmg 9, cd 3,0, r 70, dur 2,6, pull 100, `root: 2` por tick. Ao fechar desaba: golpe único ×2,5 de um tick (`endBlast` já existe, l.~1785). Sob tormenta de areia: r ×1,25, dur ×1,5. Evo: dois poços (2.º 0,8 s depois), colapso deixa terreno 3 s. Evolução passa a exigir `syn_vortex` (era `hp`). Alvo 32/125/250. Visual: poço côncavo marrom-areia girando + poeira; colapso anel+coluna.
6. **magnitude** (quake): dmg 22 médio, count 6, r 30, cd 1,1. Magnitude sorteada 4–10 a cada disparo: dano ×0,7–×1,8 (média ≈1,15), comprimento ×0,8–×1,5; `seismK:2`. Magnitude 10: câmera treme, mais pedras. Extrair o `quake()` inline (l.~1313) para `X.magnitude`. Evo «Magnitud 10»: leque com 2 linhas laterais ±0,45 rad (60% dano, 60% comprimento), ondas que acertam ancorado soltam lasca; limitar count das laterais. Melhoria `atk`. Alvo 30/100/210.
7. **shore-up** (buff): regen +4% por inimigo Anclado em 140 px (teto +6 = +24%), lido 1×/s; mantém `wx.sand`. Visual: poeira ascendente, folhas de areia quando bônus > +12%. Toca `buffs.js`.
8. **mud-sport** (buff): «Lodo Pesado». Por acúmulo: `rootAdd` 0,25 (via `statusK`), `defType.electric` 0,06, −2% velocidade (estilo `drag` do Defensa Férrea). dur 7, stacks 5. Visual: halo de lama no jogador.

## Novos (ids em inglês, name/desc em espanhol)
- **dig** «Excavar»: kind `dash` + flag `burrow`. Afunda, invulnerável 0,5 s (`pl.invuln`), emerge no centro do grupo mais denso (até 220 px, respeitar `isFree`). Golpe de área sísmico (`seismK:2`) r 60 + Anclado ×2. dmg 55, dist 200, cd 3,2. desc: «Cavas bajo tierra y sales de golpe entre los enemigos, sin que te toquen». Evo: estalo na entrada e na saída, brotada solta 6 rochas. Melhoria `syn_dash`. Alvo 36/130/250. Sprite do Pokémon some (player.js); coop: convidado vê sumir.
- **mud-bomb** «Bomba Lodo»: projétil escada `seedbomb`, `blast`; explode no impacto (r 48), terreno 2,5 s (Anclado ×1/0,5 s, −35% vel). dmg 16, cd 0,95, speed 280. desc: «Una bola de barro que estalla y deja un charco que atrapa». Evo: ×1,6 dano, poça r ×1,5 por 4 s, 4 grumos (35%). Melhoria `atk`. Alvo 33/135/250.
- **sand-field** «Zona Arena»: zona r 96, 5 s, no grupo mais denso, cd 6; tick 0,4 s dano 6 + Anclado ×1, −25% vel. desc: «Una zona de arena movediza en el grupo: daña y ancla a todos los que entran». Evo: 2 zonas (uma segue o jogador), ao expirar desaba (×2). Melhoria `area`. Alvo 30/125/240.
- **bone-club** «Hueso Palo»: kind `melee` (escada `garra`). arc 1,2, r 62, dmg 30, cd 1,25, knock 280; na ponta (r ~36) estalo sísmico (`seismK:2`) 60% dano + empurrão. desc: «Un garrotazo pesado con un hueso: el impacto final sacude el suelo». Evo: martelada dupla (2.º golpe 0,2 s depois) + estalo de pedra. Melhoria `atk`. Alvo 38/140/260.
- **stomping-tantrum** «Pataleta»: kind `stun` (zona com aviso, `stunzone` ~l.1625). Aviso r 70 0,35 s, depois pisão sísmico (`seismK:2`), aturde 0,5 s (menor em boss), Anclado ×2; 3.ª pisada ×1,6. dmg 38, cd 2,2. desc: «Pisoteas con rabia: un tremor con aviso que aturde y ancla a los que están cerca». Evo: duas ondas (2.ª maior), aturde 0,8 s. Melhoria `syn_grit`. Alvo 33/130/250.
- **thousand-arrows** «Mil Flechas»: kind `meteor` com flag `line`. Fileira de 5 estacas à frente (60–260 px, direção da mira ou do alvo), sombra de aviso, r 26, fall 0,6, dmg 14, cd 2,2; aturde 0,4 s + Anclado ×1. desc: «Una lluvia de estacas cae en fila y clava a los enemigos al suelo». Evo: 2 fileiras, estacas ficam 1,5 s mantendo Anclado. Melhoria `syn_meteor`. Alvo 34/135/255.
- **drill-run** «Taladro»: kind `jet` com `ramp`. Jato 0,9 s, r 110, largura 22, dmg 7/tick, cd 1,5; dano do tick +12% por tick no MESMO alvo (até ×2,2); tabela por alvo limpa quando morre. desc: «Una broca que perfora en línea recta: cuanto más tiempo en el mismo enemigo, más daño». Evo: atravessa 2 alvos, última volta ancora ×3 + estalo final. Melhoria `atk`. Alvo 30/135/260.
- **sandstorm** «Tormenta Arena»: kind `buff` (clima). `G.Weather.force('sand', 20)`, cd 40; +10% velocidade Terra/Pedra/Aço e +25% regen (Recogida). desc: «Levantas una tormenta de arena: potencia Tierra, Roca y Acero, y castiga al resto». Sem evolução. Checar `hurts()` do weather.

## Performance
Terrenos cap 6/jogador; cadeia de minas ≤6, 1 explosão/frame; laterais da Magnitud limitadas; Taladro limpa rampa; ghost só visual.

## Arquivos
Gameplay: `js/data/moves/ground.js`, `js/data/moves.js` (escadas `mudnova`, `bonefling`, etc., NEED_NAME), `js/data/type-status.js`, `js/systems/combat.js`, `js/systems/combat-ground.js` (novo), `js/systems/buffs.js`, `js/entities/projectile.js`, `js/entities/player.js`, `js/systems/weather.js` se preciso, `dev.html` + previews (script tags).
Visual: `js/entities/vfx-ground.js` (novo), `G.VFX.MOVE` em `js/entities/vfx.js`, `fx.js`, `tools/ground-ataques-preview.html` (novo, copiar preview de inseto/dragão). Visual lê da ficha: ids, `terrain`, flags `plant`, `burrow`, `line`, `ramp`, `beat`, Sacudida, colapso.
