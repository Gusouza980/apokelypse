# Estrutura da folha

O loader está em `js/core/sprites.js`. A skin reusa `G.SPRITE_META[dex]` (`js/data/sprites-meta.js`, gerado). Não criar geometria nova e não editar a meta à mão.

## Arquivos

`{id}` é o id da skin (`halloween`), igual em `SKIN_FORMS` e em `G.Skins`.

```
assets/pokemon/{dex}/{id}/Idle.png
assets/pokemon/{dex}/{id}/Walk.png
assets/pokemon/{dex}/{id}/Attack.png
assets/pokemon/{dex}/{id}/Shoot.png
assets/pokemon/{dex}/{id}/Charge.png
assets/pokemon/{dex}/{id}/Hurt.png
assets/pokemon/{dex}/{id}/Faint.png
assets/pokemon/{dex}/{id}/s/   # só se o dono pediu shiny; os mesmos sete nomes
```

Caminho que o jogo pede: `assets/pokemon/${dex}/${id}/${shiny ? 's/' : ''}${Anim}.png`.

## Grade

- Colunas = quadros. Linhas = 8 direções, sempre.
- Ordem da linha: 0 Baixo, 1 Baixo-direita, 2 Direita, 3 Cima-direita, 4 Cima, 5 Cima-esquerda, 6 Esquerda, 7 Baixo-esquerda.
- Largura do PNG = `w * n`. Altura = `h * 8`.
- `w`, `h`, `n` e a âncora (`ax`, `ay`) vêm de `G.SPRITE_META[dex].a[Anim]`. A skin não muda esses números: o pé fica no mesmo pixel da folha base, senão o sprite pula ao trocar Idle por Attack.
- Formato: PNG de paleta, cor 0 transparente. Não entregar RGBA de folha de IA com outro tamanho (há um exemplo solto em `assets/pokemon/1/halloween/` que **não** serve de modelo).

Conferir cada animação contra a meta antes de cadastrar. Se um lado divergir, a folha está errada.

## Como desenhar

1. Abrir a folha base `assets/pokemon/{dex}/{Anim}.png`.
2. Recolorir no lugar. Não reescalar, não mudar o número de quadros, não deslocar o personagem dentro do quadro.
3. Script novo em `tools/`, um por família de skin. Não reaproveitar `tools/charmander_halloween_sprite.py` para outro tema: o padrão dele refaz Charmeleon e Charizard e pode estragar uma folha já aceita.
4. Shiny: segundo passo que só troca cores da folha já aceita e grava em `{id}/s/`.

## O que entra no código

1. `js/core/sprites.js`: acrescentar o `id` ao `Set` `SKIN_FORMS`. O `Animator` ignora um form que não esteja aí.
2. `js/data/skins.js`: um item em `LIST` com `id`, `name` (chave em espanhol) e `dex: [ … ]`.
3. `colors` só se o dono pediu elemento e cor. Chave do elemento = o `type` do movimento (`fire`, `water`, `electric`, …). Valor = cinco hex ou um `#rrggbb`. Por dex, não por linha evolutiva:

```javascript
colors: {
  4: { fire: ['#082014', '#0e6028', '#30be4e', '#b0ff8c', '#e6ffce'] }
}
```

`attackTint` já entrega isso ao combate. Não há outro lugar para pintar o ataque do jogador.

## Onde a skin aparece

Só no Pokémon da conta: menu (`#menu-partner`), ficha e grade da Pokédex quando a skin está equipada, tela de melhorias e o `Player` da run (incluindo a evolução, se **aquele** dex tiver a skin equipada).

Não passar a skin para gacha, inimigo, ajudante, chefe ou jogador remoto. Com `form === 'mega'`, a mega forma ganha da skin até a mega acabar.
