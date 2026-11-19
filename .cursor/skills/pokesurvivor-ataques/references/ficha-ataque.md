# Ficha de ataque (fase 1 — o dono aprova uma por ataque)

Uma ficha por ataque, curta. 2–3 alternativas, uma marcada como **recomendada**. Nada de código nesta fase.

```
## <Nome em PT-BR> (`id`) — <tipo> — modo: Visual | Funcionamento | Balanceamento | Novo

Hoje: <1–2 linhas: kind, números-chave nv1/nv5/evo, o que o jogador sente; DPS do harness e razão vs mediana>
Problema / oportunidade: <falta de identidade? visual fraco? fora da curva? parecido com qual outro ataque do tipo?>

Fantasia: <o que é o golpe no jogo/anime, uma frase>

Alternativas
  A (recomendada) — <mecânica em 2–3 linhas: como dispara, o que acontece no impacto, como se distingue dos vizinhos>
      Visual: <formas, paleta, timing, partículas; referência>
      Evolução (nv5): <o que ganha, em 1 linha>
      Melhoria associada: <ex.: Ráfaga extra / Torreta extra / nenhuma>
      Números iniciais: dmg ..., cd ..., count ..., radius ... → DPS alvo ~X (faixa do tipo: Y–Z)
      Custo: <arquivos tocados; kind novo? campo novo? código no combat.js?>
      Riscos: <o que o modelo analítico não cobre; interação com outros ataques>
  B — <...>
  C — <...>

Pergunta ao dono (se houver): <só o que muda o trabalho>
```

## Critérios de uma boa ficha

- **Identidade:** em uma frase, o que este ataque faz que nenhum outro do mesmo tipo faz.
- **Reuso primeiro:** preferir `kind` e forma pixel existentes; `kind` novo só se nenhum servir (e dizer qual foi descartado e por quê).
- **Números honestos:** dizer o DPS esperado pelo harness e o que ele não cobre.
- **Evolução com cara própria:** a evolução do nível 5 muda o comportamento, não só `×1,8 dano`.
- **Cooperativo:** o golpe funciona como `ghost` (visual sem dano)?
- Pacote de tipo: depois das fichas, uma tabela final (id, modo, alternativa escolhida, DPS nv1/nv5/evo) para o dono ver o tipo inteiro de uma vez.
