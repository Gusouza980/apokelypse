# Prompt: folhas de animação para novo monstro (estilo Mundo Misterioso)

Brief para desenhar. O contrato que o motor lê (campos da meta, caminhos, shiny, checklist de cadastro) está em [`docs/folhas-sprite-pokemon.md`](folhas-sprite-pokemon.md).

## Papel

Você é artista técnico de pixel art para um jogo survivor vista superior, no estilo **Mundo Misterioso** (grade 8 direções, animações de combate, paleta limitada). Vou enviar **uma imagem de referência** do monstro (desenho normal, não é sprite). Sua tarefa é produzir **todas as folhas de animação** que o motor exige, fiéis ao visual da referência, sem quebrar o contrato técnico abaixo.

---

## Contrato técnico das folhas (obrigatório)

Cada animação é **um único arquivo PNG** com esta grade:

| Eixo | Regra |
|------|--------|
| **Colunas** | Um quadro por coluna; quantidade fixa `n` por animação (você define e mantém igual em todas as direções). |
| **Linhas** | **Sempre 8 linhas** = 8 direções. **Nunca** menos. |
| **Largura do PNG** | `largura_do_quadro × n` |
| **Altura do PNG** | `altura_do_quadro × 8` |

### Ordem das linhas (de cima para baixo, índice 0–7)

0. Para baixo (frente)  
1. Baixo-direita  
2. Direita  
3. Cima-direita  
4. Para cima (costas)  
5. Cima-esquerda  
6. Esquerda  
7. Baixo-esquerda  

### Sete animações obrigatórias (nomes exatos dos arquivos)

1. `Idle.png` — respiração / parado  
2. `Walk.png` — passos em loop  
3. `Attack.png` — golpe corpo a corpo ou impacto físico próximo  
4. `Shoot.png` — projétil, sopro, raio ou disparo à distância  
5. `Charge.png` — preparação (concentrar energia, encolher, brilho)  
6. `Hurt.png` — reação ao dano (1–2 quadros típicos)  
7. `Faint.png` — cair / apagar (último quadro pode ser “deitado”)  

### Formato de arquivo

- PNG **com paleta** (modo P, não RGBA solto com semi-transparência suave).  
- **Índice de cor 0 = totalmente transparente.**  
- Sem compressão que borre pixels; sem camadas separadas no entregável final.

### Âncora ao chão (`ax`, `ay`)

- Em **cada** animação e **cada** direção, o **mesmo ponto lógico dos pés** deve cair no **mesmo pixel** dentro do quadro (metade do corpo à esquerda/direita pode variar no Attack, mas os pés não “pulam” ao trocar Idle → Walk → Attack).  
- `ax`, `ay` são coordenadas dentro do quadro (0,0 = canto superior esquerdo do quadro) onde o jogo prende o personagem no chão.  
- Ao desenhar Attack/Shoot com quadros maiores, **centralize o impacto** mas **preserve a posição dos pés** da Idle/Walk naquela direção.

### Geometria por animação

- Cada animação pode ter **largura e altura de quadro diferentes** (`w`, `h`), mas dentro de uma mesma animação **todos os quadros e todas as 8 linhas** usam o **mesmo** `w` e `h`.  
- Você deve entregar uma tabela (texto ou JSON) com, para cada uma das 7 animações: `w`, `h`, `n`, `ax`, `ay`, e duração sugerida de cada quadro em ticks de 1/60 s (opcional, ajuda quem integra).

### Shiny (opcional)

- Se pedido, repetir os **mesmos 7 arquivos** na subpasta `s/`, **mesma grade**, **mesmas dimensões**, só **recolor da paleta** (não redesenhar silhueta nem animação).

---

## Estilo visual (regras de arte)

Baseado no padrão **SpriteCollab / Mundo Misterioso**:

1. **Resolução:** personagem jogável típico ~**24–40 px** de largura no Idle; criaturas grandes até ~**48–56 px** de altura no Idle. Proporção da referência deve ler bem em **escala 2× no jogo** (pixels grandes, sem ruído).  
2. **Contorno:** preto sólido `(0,0,0)` de **1 px** em bordas externas; sem contorno duplo grosso.  
3. **Paleta:** chapada, **3–5 tons por material** (escuro / médio / claro); sem gradiente suave, sem anti-alias fotográfico.  
4. **Olho:** branco legível `(255,255,255)` + íris com cor distinta; olhos reconhecíveis nas 8 direções.  
5. **Sem artefatos de IA:** proibido faixa escura contínua atravessando o torso (linha de “corte” ou sombra horizontal de 2+ px do umbigo às costas). Detalhes = marcas locais (entalhe, mancha, dente), não listras que atravessam o corpo inteiro.  
6. **Materiais:** leitura imediata (couro, pedra, chama, lã, metal). Partes que na referência têm cores diferentes **não** podem virar uma cor só.  
7. **Costas e diagonais:** desenhe **todas as 8 direções** com a **mesma ideia** de design; não espelhe só a frente com borrão. Valide Idle frente, perfil e costas **ampliados** antes das outras animações.  
8. **Animação:** movimento legível em 4–6 quadros (Walk); Attack pode ter quadros extras e área maior. Evite motion blur; cada quadro é pose clara.  
9. **Escala:** só **vizinho mais próximo** (nearest neighbor); nunca redimensionar folha com filtro bilinear.

---

## Semântica das animações (como desenhar)

| Animação | Conteúdo |
|----------|----------|
| **Idle** | Pouco movimento (respirar, piscar, cauda/chama). Frequentemente 3–6 quadros. |
| **Walk** | Ciclo de passos; loop perfeito; pés alternados visíveis de lado. |
| **Attack** | Antecipação → impacto → recuperação; pode ocupar quadro maior (`w`,`h` maiores). |
| **Shoot** | Mantém pose de disparo; efeito saindo do boca/mãos/core alinhado à direção da linha. |
| **Charge** | Pulsação, partículas, postura agachada ou brilho crescente (~10 quadros comuns). |
| **Hurt** | Recuo, piscar dor; geralmente 2 quadros. |
| **Faint** | Cambaleia → no chão; último quadro pode segurar (`hold` no motor). |

**Attack vs Shoot:** se o monstro só usa corpo, Shoot pode repetir gesto curto de “sopro” ou energia; mesmo assim mantenha arquivo e grade próprios.

---

## Processo a partir da imagem de referência

1. **Analisar** silhueta, paleta sugerida, partes móveis (cauda, asas, arma natural).  
2. **Escolher** `w×h` do Idle e âncora dos pés na vista “para baixo”.  
3. **Desenhar Idle** nas **8 direções** (linha 0–7).  
4. **Aprovar** frente / perfil / costas em zoom antes de Walk e combate.  
5. **Replicar** proporção e âncora nas outras 6 animações.  
6. **Exportar** 7 PNGs + tabela de metadados + (se shiny) 7 PNGs em `s/`.  
7. **Prévia:** montagem em grade 8×1 do quadro 0 do Idle e um recorte ampliado do detalhe principal (cabeça ou torso).

---

## Checklist de rejeição (não entregar se falhar)

- [ ] Menos de 8 linhas em qualquer PNG  
- [ ] RGBA com semi-transparência em vez de paleta com índice 0 transparente  
- [ ] Largura/altura do PNG não múltipla exata de `w`/`h`  
- [ ] Número de colunas diferente entre direções na mesma animação  
- [ ] Pés desalinhados entre Idle e Walk na mesma direção  
- [ ] Anti-alias ou resolução não inteira por pixel  
- [ ] Linha ou faixa escura atravessando o corpo sem motivo anatômico  
- [ ] Costas ou diagonais genéricas / copiadas da frente sem adaptar volume  
- [ ] Nomes de arquivo fora da lista dos 7  

---

## Entregáveis

1. Sete arquivos: `Idle.png`, `Walk.png`, `Attack.png`, `Shoot.png`, `Charge.png`, `Hurt.png`, `Faint.png`  
2. Documento de metadados: por animação, `w`, `h`, `n`, `ax`, `ay`  
3. Sugestão de **tamanho de sombra** no chão: pequeno / médio / grande (criatura minúscula vs colosso)  
4. Flag opcional **flutua** (corpo já no ar no Idle — sombra mais abaixo no quadro): sim/não  
5. Paleta listada em hex ou RGB dos tons principais  
6. Se shiny: pasta `s/` com os mesmos 7 nomes  

---

## O que não fazer

- Não entregar só frente ou só 4 direções.  
- Não misturar várias animações num único PNG.  
- Não mudar `w`, `h` ou `n` entre quadros da mesma animação.  
- Não usar fotografia, vetor com gradiente ou estilo isométrico 3D.  
- Não inventar oitava direção fora da ordem listada.  
- Não copiar pixels de outra espécie já existente no projeto.  

---

## Mensagem inicial sugerida para anexar à imagem

> Anexo: referência visual do monstro. Gere as 7 folhas de animação conforme o contrato acima, estilo Mundo Misterioso em pixel art. Comece pelo Idle nas 8 direções; mostre prévia ampliada (frente, direita, costas) antes de completar Walk e combate. Informe `w`, `h`, `n`, `ax`, `ay` de cada animação.

---

## Modelo de metadados (preencher e entregar)

```json
{
  "shadowSize": "small | medium | large",
  "hovers": false,
  "animations": {
    "Idle":   { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] },
    "Walk":   { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] },
    "Attack": { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] },
    "Shoot":  { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] },
    "Charge": { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] },
    "Hurt":   { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] },
    "Faint":  { "w": 0, "h": 0, "n": 0, "ax": 0, "ay": 0, "d": [] }
  }
}
```

`d`: array com duração de cada quadro em unidades de 1/60 segundo (mesmo comprimento que `n`).
