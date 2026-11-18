---
name: pokesurvivor-criar-skin
description: >-
  Cria uma skin jogável de Pokémon no PokéSurvivor: folhas de animação no
  formato do jogo, ficha na Pokédex e, se o dono pedir, cor dos ataques de um
  elemento. Usar quando pedirem skin, aparência, fantasia, recolor temático ou
  folhas Idle/Walk/Attack de um Pokémon (Halloween, Natal ou outro tema).
---

# Criar skin de Pokémon

Skin = folhas novas de **um dex**, escolhidas na Pokédex e no menu, desenhadas só no Pokémon do jogador. Como o jogador a obtém fica de fora, salvo pedido explícito.

Antes de gerar PNG ou editar o jogo, ler [references/estrutura-sprite.md](references/estrutura-sprite.md).

## Parar e perguntar

Não desenhar, não criar script e não cadastrar a skin enquanto faltar qualquer item abaixo. Juntar o que falta numa pergunta só e esperar a resposta.

1. **Quais Pokémon.** Dex ou nome, um ou vários. "A linha" só vale se der para listar cada espécie. Skin é por dex: Charmeleon não herda a do Charmander.
2. **Descrição detalhada do visual.** Materiais, paleta, o que muda e o que permanece (olho, asa, chama, barriga). "Faz um Charmander de Natal" não basta. Se a descrição não der para desenhar sem inventar o look, pedir de novo.
3. **Cor dos ataques.** Se o prompt **não** disser se a cor muda, perguntar antes de produzir:
   - quer alterar a cor de algum ataque?
   - de qual elemento (fogo, água, elétrico…)?
   - para qual cor?
   Não inferir a cor do ataque a partir da chama ou da roupa do sprite. Só pintar ataque se o dono pedir o elemento e a cor. Se disser que não quer mudar, seguir sem `colors`.
4. **Shiny.** Se não falou, perguntar se haverá versão shiny e como ela difere. Shiny é recolor da folha já aceita, não um desenho novo.

## Estrutura que o jogo exige

Cada animação é uma folha SpriteCollab: **colunas = quadros, 8 linhas de direção** (0 Baixo, 1 Baixo-direita, 2 Direita, 3 Cima-direita, 4 Cima, 5 Cima-esquerda, 6 Esquerda, 7 Baixo-esquerda).

Obrigatório, para cada dex, com o **mesmo** `w`, `h`, número de quadros e 8 linhas do `G.SPRITE_META[dex]` (não editar esse arquivo à mão):

- `assets/pokemon/{dex}/{id}/Idle.png`
- `Walk.png`, `Attack.png`, `Shoot.png`, `Charge.png`, `Hurt.png`, `Faint.png`
- se houver shiny: os mesmos sete em `assets/pokemon/{dex}/{id}/s/`

PNG de paleta, índice 0 transparente. Partir da folha base em `assets/pokemon/{dex}/{Anim}.png` e recolorir no lugar. Folha com outro tamanho, outro número de quadros ou outra âncora quebra o alinhamento e não entra no jogo. Conferir largura, altura e grade contra a meta **antes** de cadastrar. O contrato completo está na referência.

Registrar o `id` em `SKIN_FORMS` (`js/core/sprites.js`) e em `G.Skins` (`js/data/skins.js`). Sem isso a pasta não é lida.

## Qualidade do desenho

O sprite tem de ficar bem feito, coerente e detalhado em todas as direções e em todas as folhas. Olhar o Idle de frente, de lado e de costas **ampliado** e no tamanho do jogo antes de seguir para o resto.

**Reprovado:** um motivo que vira um traço reto atravessando o corpo. Foi o que aconteceu na primeira versão do Charmander de Halloween: a costela era uma barra de ponta a ponta e a espinha era uma linha vertical. Isso não é osso, cicatriz, listra nem rachadura.

O que passa:

- O material lê sozinho (o corpo inteiro de marfim, no Halloween, em vez de um corte no meio).
- Detalhe é marca isolada: cavidade, dente, entalhe, vértebra. No Idle, o maior risco escuro contínuo no torso fica em 1–3 px, não numa faixa.
- Olho, chama, asa e barriga não se misturam. Classificar pela cor de verdade (a barriga creme tem azul; a chama amarela não).
- A mesma ideia em toda a animação e, se for uma linha, em cada corpo, adaptada à silhueta. Não copiar um pixel de um dex para outro.
- Shiny só troca a paleta combinada. Não redesenha o osso, a roupa nem a silhueta.

Se a prévia parecer um corte, um borrão ou um recolor sem detalhe, refazer antes de mostrar o resto das folhas.

## Cor do ataque

Só depois do dono escolher elemento e cor. Em `js/data/skins.js`, por dex:

```javascript
colors: {
  4: { fire: ['#082014', '#0e6028', '#30be4e', '#b0ff8c', '#e6ffce'] }
}
```

Cinco paradas: contorno, escuro, médio, claro, brilho. O médio é a cor das faíscas. Um único `#rrggbb` também serve. Cada dex da skin pode diferir. Não colocar `colors` "para ficar combinando" se ele não pediu.

Quem pinta é `G.Skins.attackTint` via `castLook` em `js/systems/combat.js`. Não espalhar hex nos ataques. Mega, selvagem, gacha, ajudante e outro jogador não usam a cor.

## Cadastro e texto

- Nome da skin: chave em espanhol (`'Halloween'`) e a frase inteira em `js/data/lang-pt.js` ou `js/data/lang-updates.js`.
- Na Pokédex, sem possuir: cadeado + nome, sprite **normal**. Sem mostrar a arte, a silhueta da skin nem uma descrição do look.
- Com a skin: botão Usar na ficha e Normal / skin no menu. A arte entra no menu, na coleção, nas melhorias e na run do jogador. Não no gacha, no selvagem, no ajudante nem no remoto.
- Não conceder a skin a uma conta, salvo pedido com o nome do jogador.
- Mudança visível ao jogador: linha no `js/data/changelog.js` (ES + EN) e a mesma frase em PT-BR no dicionário. Não commitar nem publicar se o dono não pedir.

## Verificar

1. Os sete PNG (e o shiny, se houver) batem com a meta em tamanho e em quadros.
2. Prévia das 8 direções do Idle em `tools/out/`, mais um quadro ampliado do detalhe que costuma virar traço.
3. No `http://127.0.0.1:5599/dev.html?dev` (servidor já na 5599: não subir outro): bloqueada sem arte; equipada no menu e na ficha; um ataque do elemento pedido na cor nova; um selvagem do mesmo dex continua normal.
