# ADR 0009 — Peso padrão equilibrado entre proximidade e probabilidade no ranking da família

## Contexto

B-11 (`docs/execucao/trilha-B.md`) combina `p` (probabilidade de vaga, B-08) e distância (B-10) num único
score para o ranking que a família vê ao decidir onde inscrever: `score = w_p·p + w_d·f(distância)`. O plano
marcou isso 🟡: "decisão de produto: privilegiar 'perto' ou 'provável' muda quem consegue vaga."

Opções avaliadas com o usuário:

- **Priorizar probabilidade** (ex.: 70/30): ajuda a não desperdiçar a 1ª opção — o fator que mais pesa no
  desfecho real (38,3% de confirmação na 1ª opção vs. 7,5% na 5ª, `FATOS-DOS-DADOS.md` §4) — mas pode
  sugerir creches distantes como melhor opção, aumentando desistência por inviabilidade logística.
- **Priorizar proximidade** (ex.: 30/70): reduz o risco de sugerir uma creche inviável na prática, mas
  subestima unidades com alta chance real só por estarem mais distantes.
- **Equilibrado (50/50)**: nenhum dos dois fatores domina por padrão.

## Decisão

**Peso padrão equilibrado: `wProbabilidade = 0,5`, `wDistancia = 0,5`.** Confirmado com o usuário em
2026-08-30.

- `PESOS_RANKING_PADRAO` (`packages/core-probabilidade/src/ranking.ts`) documenta o padrão, mas
  `rankearPorProximidadeEProbabilidade` recebe `pesos` como parâmetro — configurável em runtime, nunca uma
  constante embutida na lógica. Trocar o padrão não exige tocar a função.
- `f(distância)` usa decaimento `1 / (1 + distanciaKm / 5)` — a 5km, o fator de proximidade já caiu à
  metade. É normalização de km para uma escala comparável a `p` (ambos em `[0,1]`), não uma medida de
  viabilidade logística real (isso seria tempo de deslocamento — fora de escopo por decisão de B-10).
- Unidades sem geolocalização (`distanciaKm: null` — as 20 unidades de §5.1, ou endereço não geocodificado)
  vão sempre para o fim do ranking, independente dos pesos, e nunca entram na comparação por score com as
  demais — a regra é incondicional, não uma consequência dos pesos escolhidos.

## Alternativas descartadas

- **70/30 (probabilidade) ou 30/70 (distância) como padrão fixo**: nenhuma delas foi escolhida como default;
  ambas continuam disponíveis via o parâmetro `pesos`, para uso futuro se a SME pedir um comportamento
  diferente por decisão de política pública.

## Consequências

- A UI de inscrição (Trilha C) que renderiza este ranking deve deixar claro para a família que a ordem é
  "perto e provável, em partes iguais", não "o mais provável" nem "o mais perto" isoladamente.
- Se a SME decidir mudar o equilíbrio depois (viés para proximidade, por exemplo, num bairro com pouca oferta
  de creche), a mudança é só no valor de `pesos` — nenhum código muda.
- O ranking de B-11 nunca é importado por `packages/core-alocacao` — há teste dedicado
  (`ranking.test.ts`) que falha se essa dependência aparecer, porque são dois rankings com propósitos
  diferentes (ver D-06/`scoreCasamento`).
