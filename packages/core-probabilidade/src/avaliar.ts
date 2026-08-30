// B-09 — treina em 2024, testa em 2025, contra os dados reais. Não entra em
// `pnpm test` (regra invíolável #7); roda com:
// pnpm -F @creche/core-probabilidade run avaliar
//
// LIMITAÇÃO REGISTRADA: o estimador condicionado (B-08) usa dois fatores —
// ordem da opção e percentil de pontuação. O percentil depende do motor de
// pontuação da Trilha A, que ainda não existe (nenhuma régua aplicada às
// respostas de 02_QueryB). Esta avaliação usa `ordemOpcao` real (dado que
// já existe em 01_QueryA) e mantém o fator de percentil neutro (0,5) para
// todo mundo — ou seja, testa apenas a parte de B-08 que já pode ser
// alimentada com dado real hoje. Quando a Trilha A entregar a pontuação,
// esta avaliação deve ser refeita com o percentil real.
import { iterarQueryA } from "@creche/etl";
import {
  agregarHistorico,
  brierScore,
  curvaCalibracao,
  estimarBaseline,
  estimarCondicionado,
  logLoss,
  separarTreinoTeste,
  taxaPorOrdemOpcao,
  vencedorPorBrier,
  type AmostraAvaliacao,
  type ContextoMicroarea,
  type EstimativaBaseline,
  type OpcaoHistorica,
} from "./index.js";

const ANO_TREINO = 2024;
const ANO_TESTE = 2025;

async function carregarHistorico(): Promise<OpcaoHistorica[]> {
  const historico: OpcaoHistorica[] = [];
  for await (const { linha } of iterarQueryA()) {
    if (linha.ano !== ANO_TREINO && linha.ano !== ANO_TESTE) continue;
    historico.push({
      ano: linha.ano,
      unidadeId: linha.unidadeId,
      grupamento: linha.grupamento as OpcaoHistorica["grupamento"],
      horario: linha.horario as OpcaoHistorica["horario"],
      ordemOpcao: linha.opcao,
      situacao: linha.situacao as OpcaoHistorica["situacao"],
    });
  }
  return historico;
}

function chave(o: Pick<OpcaoHistorica, "unidadeId" | "grupamento" | "horario">): string {
  return `${o.unidadeId}|${o.grupamento}|${o.horario}`;
}

async function main(): Promise<void> {
  const historico = await carregarHistorico();
  const { treino, teste } = separarTreinoTeste(historico, ANO_TREINO, ANO_TESTE);

  console.log(`Treino (${ANO_TREINO}): ${treino.length} linhas. Teste (${ANO_TESTE}): ${teste.length} linhas.`);
  console.log(`Vazamento temporal: ${treino.some((o) => o.ano === ANO_TESTE) ? "SIM — BUG" : "não"}.\n`);

  const agregadosTreino = agregarHistorico(treino);
  const porChave = new Map(agregadosTreino.map((a) => [chave(a), a]));

  const totalOpcoesTreino = agregadosTreino.reduce((s, a) => s + a.opcoesRecebidas, 0);
  const totalConfirmadasTreino = agregadosTreino.reduce((s, a) => s + a.confirmadas, 0);
  const contextoMicroarea: ContextoMicroarea = {
    pMicroarea: totalConfirmadasTreino / totalOpcoesTreino,
    amostraMicroarea: totalOpcoesTreino,
  };

  const taxaOrdemTreino = new Map(taxaPorOrdemOpcao(treino).map((t) => [t.ordemOpcao, t.taxa]));

  const amostrasBaseline: AmostraAvaliacao[] = [];
  const amostrasCondicionado: AmostraAvaliacao[] = [];

  for (const opcao of teste) {
    const agregado = porChave.get(chave(opcao)) ?? { opcoesRecebidas: 0, confirmadas: 0, notaDeCorte: null };
    const baseline: EstimativaBaseline = estimarBaseline(agregado, contextoMicroarea);
    const condicionado = estimarCondicionado(0.5, opcao.ordemOpcao, {
      baseline,
      notaDeCorteHistoricaNormalizada: 0.5, // percentil real indisponível — ver limitação no topo do arquivo
      taxaPorOrdemOpcao: taxaOrdemTreino,
    });

    const confirmado = opcao.situacao === "CONFIRMADO";
    amostrasBaseline.push({ p: baseline.p, confirmado });
    amostrasCondicionado.push({ p: condicionado.p, confirmado });
  }

  const brierBaseline = brierScore(amostrasBaseline);
  const brierCondicionado = brierScore(amostrasCondicionado);
  const logLossBaseline = logLoss(amostrasBaseline);
  const logLossCondicionado = logLoss(amostrasCondicionado);
  const vencedor = vencedorPorBrier(brierBaseline, brierCondicionado);

  console.log(`Brier score   — baseline: ${brierBaseline.toFixed(5)}  condicionado: ${brierCondicionado.toFixed(5)}`);
  console.log(`Log loss      — baseline: ${logLossBaseline.toFixed(5)}  condicionado: ${logLossCondicionado.toFixed(5)}`);
  console.log(`Vencedor por Brier score: ${vencedor}\n`);

  console.log("Curva de calibração do baseline (10 faixas):");
  for (const faixa of curvaCalibracao(amostrasBaseline)) {
    if (faixa.n === 0) continue;
    console.log(
      `  [${(faixa.faixaMin * 100).toFixed(0)}%-${(faixa.faixaMax * 100).toFixed(0)}%) ` +
        `previsto médio ${(faixa.previstoMedio! * 100).toFixed(1)}%, observado ${(faixa.observado! * 100).toFixed(1)}%, n=${faixa.n}`,
    );
  }

  console.log(
    `\n${vencedor === "CONDICIONADO" ? "OK  " : "FAIL"} — ${
      vencedor === "CONDICIONADO"
        ? "condicionado venceu o baseline em Brier score."
        : "condicionado NÃO venceu o baseline — o baseline fica em produção (ADR 0003). Resultado válido, não é bug."
    }`,
  );

  if (vencedor !== "CONDICIONADO") {
    process.exitCode = 1;
  }
}

await main();
