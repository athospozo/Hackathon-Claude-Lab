# ADR 0005 — Prioridade lexicográfica e score de casamento (guloso, não emparelhamento ótimo)

> Esta é a ADR mais importante do projeto: registra por que a alocação de vaga não maximiza o bem-estar
> global do sistema, e aceita esse custo deliberadamente em troca de uma coisa que a rede não tem hoje —
> conseguir explicar, para uma família específica, por que ela não foi chamada.

## Contexto

O sistema decide duas coisas logicamente distintas, e o projeto insiste nessa separação porque confundi-las
é o defeito mais fácil de introduzir sem perceber:

1. **Quem tem prioridade** — decidido inteiramente pela régua de pontuação de `03_QueryC` (dono: Trilha A).
2. **Qual vaga, entre as elegíveis, é oferecida a quem já está na vez** — o *score de casamento* (dono:
   Trilha D, D-06), que pesa proximidade, justificativa da família e ociosidade da unidade.

A regra invíolável #11 do `docs/execucao/README.md` existe porque essas duas coisas são fáceis de misturar
sob pressão de "otimizar a alocação": **"Ociosidade nunca reordena prioridade. Vaga ociosa influencia *qual*
vaga é oferecida a quem já está na vez, nunca *quem* é atendido primeiro."**

## Decisão

**Prioridade: ordem lexicográfica**, calculada e possuída por A: `pontuação normalizada DESC → desempates
da régua (em ordem) → dataInscricao ASC → hash estável do id`. Determinística, sem empate real possível, e
auditável linha a linha.

**Casamento vaga↔candidato: score ponderado**, possuído por D (D-06):

```
score = w_ord · f_ordem(ordemOpcao) + w_prox · f_prox(distanciaKm) + w_just · f_just(justificativa) + w_ocio · f_ocio(ociosidadeRelativa)
```

com pesos provisórios `w_ord = 0.45 · w_prox = 0.30 · w_just = 0.15 · w_ocio = 0.10`, guardados em
configuração versionada no banco — nunca como constante no código — e travados atrás da decisão aberta
**D-1** (pesos oficiais, pendente de validação da SME).

**Algoritmo de alocação: guloso sequencial**, percorrendo os candidatos na ordem de prioridade (não na ordem
do score de casamento) e, para cada um, oferecendo a vaga elegível de maior `scoreCasamento` disponível no
momento. **Proibido, com property test:** somar pontuação da régua dentro de `scoreCasamento` — prioridade e
casamento não podem se misturar num único número.

## Alternativas descartadas

- **Emparelhamento estável (Gale-Shapley) como algoritmo de alocação.** Foi considerado e **produziria um
  resultado global melhor** — é a alternativa cuja qualidade agregada supera o guloso em praticamente
  qualquer métrica de bem-estar coletivo. Foi descartada por um motivo específico e não técnico: **é cara de
  explicar em audiência pública ou em uma reunião com uma família insatisfeita.** "Você não foi alocado
  porque, ao rodar o algoritmo de proposta-e-rejeição até estabilizar, a combinação ótima global colocou
  outra criança nesta vaga" não é uma frase que qualquer servidor da rede consegue sustentar no balcão, e
  não é uma frase que resiste a uma disputa judicial sobre fila de creche — que a premissa do projeto já
  assume ser um cenário provável (`docs/execucao/trilha-A.md`, A-13: "fila de creche é judicializável").
  O guloso sequencial, ao contrário, responde em uma frase: "a vaga foi para quem estava na frente e a
  queria" — auditável linha a linha, sem depender de reconstruir uma rodada de proposta-e-rejeição inteira.
- **Um único score combinando prioridade e casamento.** Colapsar os dois números é tentador — simplifica o
  algoritmo para "ordenar por score e alocar em ordem" — mas é exatamente o erro que a regra #11 proíbe: a
  ociosidade de uma unidade (componente do score de casamento) passaria a poder furar a fila de quem tem mais
  pontos na régua, o que muda a política pública por acidente de implementação, não por decisão da SME.
- **Pesos fixos no código (`const W_ORDEM = 0.45`).** Descartado pela mesma razão da régua de pontuação
  (ADR 0002): pesos de score são decisão de política, sujeitos a mudar por avaliação da SME, e travar em
  constante de código forçaria deploy para cada ajuste.

## Consequências

- Se algum dia a trilha D trocar o algoritmo guloso por emparelhamento estável, **isso exige uma ADR nova**,
  não uma refatoração silenciosa — a escolha atual é uma troca deliberada de qualidade agregada por
  explicabilidade, e reverter essa troca é uma decisão de produto, não um detalhe de implementação.
- Toda mudança nos pesos do score de casamento é uma migração de configuração versionada, auditável, nunca
  um `git diff` em código de produção.
- O teste de propriedade mais importante desta ADR (D-06) é justamente **provar que ociosidade nunca muda a
  ordem de quem é atendido primeiro** — se esse teste algum dia precisar ser enfraquecido para passar, é
  sinal de que a regra #11 foi violada em algum lugar do pipeline de alocação.
