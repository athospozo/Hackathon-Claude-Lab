# ADR 0002 — Régua de pontuação como dado versionado, nunca código

## Contexto

A régua de pontuação (`03_QueryC`) já mudou de forma significativa entre 2021 e 2025: a soma total passou de
465 para 100 pontos, o número de perguntas e seus pesos mudaram ano a ano, e só 3 das 13 perguntas de 2023
sobrevivem em 2024 (`FATOS-DOS-DADOS.md` §3). É certo que ela muda de novo em 2026 e nos anos seguintes — é
política pública, decidida pela SME, não uma constante de engenharia.

## Decisão

A régua vive inteira em tabela (`regua_pontuacao`), carregada por `packages/core-inscricao/src/regua/carregar.ts`
(tarefa A-03), nunca em `if`/`switch` no código:

```
regua_pontuacao (ano, prmId, ichPergId, pergId, pontos, ehDesempate, ordem, texto, vigenteDe, vigenteAte)
```

`packages/fixtures/data/regua-completa.json` guarda as 65 linhas reais (todos os 5 anos), íntegras — não uma
amostra — porque é o dado que prova que o motor de pontuação (A-04) funciona para qualquer régua carregada,
não só para a de 2025. O teste que mais protege esta decisão é textual: **"adicionar régua de 2026 fictícia
não exige mudar nenhum `.ts`"** (A-03) e **"proibido: `if (ano === 2025)` em qualquer lugar. O comportamento
vem da régua carregada"** (A-04).

`ehDesempate` é campo de dado, não inferido: as 65 linhas confirmam `perg_criterio = 'Sim' ⟺ pontos = 0` sem
exceção, mas gravar a régua com esse booleano explícito evita que uma futura régua com pontuação zero por
outro motivo (ex.: pergunta desativada) seja tratada como desempate por acidente.

## Alternativas descartadas

- **Constante versionada no código (`REGRAS_2025`, `REGRAS_2024`, …).** Repete o erro mais caro de reescrever
  a lógica a cada processo seletivo: qualquer troca de régua vira deploy, e o histórico dos anos anteriores
  fica preso ao código-fonte daquele ano, não ao dado. Torna o teste de "soma 2021 = 465" um teste do próprio
  código, não do que a régua diz.
- **Régua calculada a partir da pergunta e não de uma pontuação explícita.** Chegou a ser considerado
  inferir pontos por regra ("perguntas de vulnerabilidade valem mais"), mas os dados mostram que o peso de
  uma mesma pergunta muda entre anos sem relação com uma fórmula fixa (`perg_id = 2` vale 100 em 2021–2023 e
  25 em 2024) — não há fórmula a extrair, só o dado que a SME decidiu.

## Consequências

- Migrar a régua de um ano novo é uma inserção de linhas, não um deploy — mas ainda exige revisão humana,
  porque a régua é política pública com efeito direto na fila.
- `calcularPontuacao` (A-04) é obrigatoriamente pura e recebe a régua vigente por parâmetro; isso é o que
  torna os testes table-driven contra os 5 anos possíveis sem mock de banco.
- Qualquer painel ou relatório que precise "quantos pontos vale X" tem que consultar a régua vigente na data
  do processo, não assumir a régua atual — histórico de fila só se reconstrói corretamente se a régua de cada
  ciclo continuar acessível (ver A-13, auditoria imutável da fila).
