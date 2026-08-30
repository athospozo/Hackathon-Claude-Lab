# Model card — Probabilidade de vaga (Trilha B)

> **Os dados usados para calibrar e validar este estimador são anonimizados. Os números abaixo não
> representam a realidade da rede municipal** — servem para calibrar e validar o método, não para gerar
> número oficial. Recalibração obrigatória com dado real antes de qualquer piloto (`ESBOCO_PROJETO.md` §2,
> §12).

## O que o sistema calcula

Para cada `(unidade, grupamento, horário)`, e opcionalmente condicionado a `(percentil de pontuação, ordem da
opção)`, o sistema devolve `p` (probabilidade de a opção ser confirmada), um intervalo de 80% (`ic80`), uma
faixa qualitativa (`ALTA`/`MEDIA`/`BAIXA`/`INSUFICIENTE`) e uma explicação em texto. Nunca promete vaga — ver
`packages/core-probabilidade/src/explicacao.ts`.

## Estimadores

| Estimador | Tarefa | Entrada | Onde |
|---|---|---|---|
| Baseline | B-03 | `opcoesRecebidas`, `confirmadas`, `pMicroarea` | `baseline.ts` |
| Condicionado | B-08 | baseline + percentil de pontuação (B-07) + ordem da opção | `condicionado.ts` |

**Baseline (B-03):** suavização de Laplace encolhendo para a média da microárea —
`p̂ = (confirmadas + α·p_microarea) / (opções + α)`, `α = 20`. Faixa usa os quartis reais da taxa bruta 2025
(p25 = 23,5%, p75 = 49,0% — `FATOS-DOS-DADOS.md` §4) como corte.

**Condicionado (B-08):** multiplica o baseline por dois fatores — a taxa medida por ordem da opção (relativa
à média das ordens) e um fator crescente no percentil do candidato na fila da unidade (B-07). Sem histórico
suficiente ou sem nota de corte disponível, cai para o baseline sem quebrar.

## Limitação conhecida: percentil de pontuação ainda não é real

O percentil do candidato (B-07) depende da pontuação calculada pelo motor de régua da **Trilha A**
(`packages/core-inscricao`), que ainda não foi implementado — nenhuma régua foi aplicada às respostas de
`02_QueryB`. A avaliação abaixo usa a **ordem da opção real** (já disponível em `01_QueryA`) mas mantém o
fator de percentil neutro (`0,5` fixo para todo candidato) por não haver pontuação real para alimentá-lo.
**Esta avaliação deve ser refeita quando a Trilha A entregar o motor de pontuação** — o resultado abaixo só
mede a parte de B-08 que já pode rodar com dado real hoje (ordem da opção), não a personalização completa.

## Validação temporal (B-09) — treino 2024, teste 2025

Medido em 2026-08-30 com `pnpm -F @creche/core-probabilidade run avaliar`, contra os dados reais do
repositório (não a amostra de fixtures). Nenhuma linha de 2025 entra no treino — `separarTreinoTeste`
filtra por `ano` e tem teste unitário dedicado de vazamento temporal.

- Treino (2024): 197.406 linhas. Teste (2025): 159.979 linhas.

| Métrica | Baseline | Condicionado (ordem real, percentil neutro) |
|---|---:|---:|
| Brier score | 0,19177 | **0,17668** |
| Log loss | **0,56782** | 0,89208 |

**Vencedor por Brier score (critério de B-09): condicionado.** O baseline fica substituído pelo
condicionado-parcial (só ordem da opção) em produção — sujeito a reavaliação completa quando o percentil
real estiver disponível.

Log loss do condicionado é pior que o do baseline: o multiplicador de ordem da opção empurra `p` para mais
perto dos extremos (ordem 1 sobe, ordem 5 desce), o que reduz o erro quadrático médio (Brier) mas penaliza
mais forte os casos em que essa direção erra — log loss cresce rápido perto de 0/1. Registrado como candidato
a ajuste fino de calibração numa iteração futura; não bloqueia o critério de B-09, que é Brier score.

### Curva de calibração do baseline (10 faixas, teste 2025)

| Faixa prevista | Previsto médio | Observado | n |
|---|---:|---:|---:|
| 0–10% | 6,6% | 10,4% | 21.832 |
| 10–20% | 14,8% | 19,7% | 40.345 |
| 20–30% | 24,8% | 28,5% | 43.307 |
| 30–40% | 34,5% | 40,4% | 27.028 |
| 40–50% | 44,7% | 50,7% | 15.949 |
| 50–60% | 54,5% | 58,6% | 8.029 |
| 60–70% | 64,0% | 68,2% | 2.891 |
| 70–80% | 72,7% | 75,0% | 544 |
| 80–90% | 80,3% | 85,2% | 54 |

O baseline está sistematicamente **subconfiante** (observado > previsto em toda faixa) — o `α = 20` da
suavização de Laplace encolhe mais do que o necessário para o volume real de 2024. Candidato a ajuste de
`α` numa iteração futura, com o mesmo teste de guarda decidindo se a mudança compensa.

## Mistura histórico ↔ ciclo atual (B-12) — escolha de `k`

`p = w·p_ciclo_atual + (1−w)·p_historico`, `w = n_atual / (n_atual + k)`. Decisão 🟡 do plano, mas do tipo que
"pode ser decidida pelo agente com dado" (não é decisão de produto): medida em 2026-08-30 com
`pnpm -F @creche/core-probabilidade run escolher-k`, contra os dados reais.

**Simulação:** para cada `(unidade, grupamento, horário)` de 2025, ordena as opções por `data_criacao` real;
para a i-ésima opção do grupo, `n_atual = i` e `p_ciclo_atual` é a taxa de confirmação só entre as `i`
anteriores do mesmo grupo — nunca espia o próprio resultado nem o futuro do ciclo. `p_historico` vem do
baseline treinado em 2024 (mesmo treino de B-09).

| k | Brier score |
|---:|---:|
| 1 | 0,18153 |
| 2 | 0,18058 |
| **5** | **0,17979** |
| 10 | 0,17984 |
| 15 | 0,18021 |
| 20 | 0,18065 |
| 30 | 0,18149 |
| 50 | 0,18288 |
| 100 | 0,18510 |
| 200 | 0,18726 |
| 400 | 0,18900 |

**`k = 5` escolhido** (menor Brier). A curva é rasa entre k=5 e k=10 (diferença de 0,00005) e sobe
monotonicamente depois — bem menor que os `k = 50` sugeridos como ponto de partida no esboço do projeto:
dentro do mesmo `(unidade, grupamento, horário)`, poucas opções do ciclo atual já carregam sinal forte
(fila da própria unidade, não uma média ampla), então o peso migra para o ciclo corrente mais rápido do que
a intuição inicial previa. `K_PADRAO_MISTURA` em `packages/core-probabilidade/src/mistura.ts`.

Frequência de recálculo (a outra metade da decisão 🟡 B-1) permanece a proposta original do esboço — a cada
15 minutos — porque não há no repositório dado de custo de recálculo em produção para otimizar contra; fica
para B-13 medir o tempo real do job e ajustar se necessário.

## Dados de treino

- Fonte: `01_QueryA_InscricoesPorAno.csv.gz`, anos 2021–2025, lido via `@creche/etl` (stream, nunca carregado
  inteiro em memória — regra invíolável #7).
- `pMicroarea` usado nesta avaliação é a média **global** de confirmação do ano de treino, não por microárea
  real — a agregação territorial (B-14) ainda não existe. Reavaliar quando B-14 estiver pronta.
- `notaDeCorteHistoricaNormalizada` fixado em `0,5` nesta avaliação, pela mesma limitação de percentil acima.

## O que este estimador não garante

- Não é uma promessa de vaga — é uma taxa histórica, ajustada por dois fatores conhecidos.
- Não foi calibrado com dado real da rede (dados anonimizados, ver aviso no topo).
- Risco de retroalimentação: se muita gente vir "esta creche tem 90%" e migrar a 1ª opção para lá, a taxa
  real cai — mitigado por B-12/B-13 (atualização durante o ciclo), ainda não implementados nesta trilha.
