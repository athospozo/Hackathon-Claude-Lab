# ADR 0003 — Baseline estatístico antes de machine learning

## Contexto

A Trilha B estima a probabilidade de uma família conseguir vaga em cada opção declarada. Os dados históricos
já mostram a dispersão real dessa taxa — de 0 % a 98,2 % por unidade em 2025, com mediana de 34,8 %
(`FATOS-DOS-DADOS.md` §4) — o suficiente para produzir uma estimativa útil sem nenhum modelo sofisticado: a
taxa histórica por unidade/grupamento/horário já é informativa. Regra invíolável #6 do
`docs/execucao/README.md`: **"Não otimize antes de medir."**

## Decisão

A Trilha B implementa primeiro um estimador estatístico simples (taxa histórica por
unidade × grupamento × horário × opção, com intervalo de confiança e faixa de confiança declarada quando a
amostra é pequena) e só substitui esse baseline por um modelo mais complexo (condicionado em covariáveis
como pontuação e proximidade) se esse modelo **vencer o baseline num teste explícito** — a tarefa B-09 do
`docs/execucao/trilha-B.md`:

- Validação **temporal honesta**: treina em 2024, testa em 2025 — nunca validação aleatória, que vazaria o
  futuro para o treino.
- Métrica de decisão: **Brier score** (e log loss, reportados) — "o teste falha se o estimador mais complexo
  não vencer o baseline em Brier score." Não há um limiar arbitrário de "bom o suficiente"; a régua é
  comparativa, contra o baseline, não contra um número absoluto.
- Calibração verificada em 10 faixas: das opções às quais o sistema deu ~30 %, de fato ~30 % foram
  confirmadas.
- **Se o modelo condicionado perder, o baseline fica em produção e isso é um resultado válido** — não é
  fracasso do projeto, é o teste de guarda funcionando.
- Toda métrica de B-09 é registrada em `docs/model-card.md`, com data e versão, para que a decisão de qual
  estimador está em produção seja auditável, não tribal.

## Alternativas descartadas

- **Ir direto para um modelo de machine learning (ex.: gradient boosting) na primeira versão.** Mais atraente
  em teoria, mas sem o baseline não há como saber se a complexidade extra está de fato melhorando a
  estimativa ou só ajustando ruído do histórico — e um modelo mal calibrado que erra a probabilidade mostrada
  à família é pior que uma taxa histórica simples e honesta sobre sua própria incerteza (`faixa`,
  `amostra`, `baseadoEm: SEM_BASE`).
- **Validação aleatória (k-fold) em vez de temporal.** Superestimaria a qualidade do modelo condicionado,
  porque deixaria vazar padrões de 2025 para o treino — o modelo pareceria bom no teste e erraria na
  produção real, contra dados que ainda não existiam quando o modelo foi ajustado.

## Consequências

- B-08 (o estimador condicionado) só entra em produção depois de B-09 rodar e vencer — não pode ser
  promovido por decisão de estilo ou por parecer "mais sofisticado".
- Toda troca futura de estimador (inclusive uma nova versão do modelo condicionado) repete o teste B-09
  contra o baseline vigente, não contra a versão anterior do próprio modelo — o baseline é o piso permanente
  de qualidade, não um degrau descartado após a primeira vitória.
- `docs/model-card.md` se torna o registro de qual estimador está ativo e por quê — consultado antes de
  qualquer decisão de trocar `baseadoEm` no contrato `Probabilidade`.
