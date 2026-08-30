// Verificação manual contra os dados reais — mesmo espírito de
// `etl/src/verify.ts`: não entra em `pnpm test` (regra invíolável #7, nenhum
// teste lê os arquivos grandes), mas prova que `agregarHistorico` e as
// funções de estatística global de B-02 reproduzem os números de
// FATOS-DOS-DADOS.md §4 a partir do CSV real, não de constante copiada.
//
// Roda com: pnpm -F @creche/core-probabilidade run medir
import { iterarQueryA } from "@creche/etl";
import {
  agregarHistorico,
  percentisTaxaBruta,
  taxaConfirmacaoPorAno,
  taxaPorOrdemOpcao,
  type OpcaoHistorica,
} from "./agregacao.js";

interface Checagem {
  descricao: string;
  esperado: string;
  obtido: string;
  ok: boolean;
}

function pctProximo(a: number, b: number, toleranciaPP: number): boolean {
  return Math.abs(a * 100 - b * 100) <= toleranciaPP;
}

async function main(): Promise<void> {
  const historico: OpcaoHistorica[] = [];
  const paraOrdem: { ordemOpcao: number; situacao: OpcaoHistorica["situacao"] }[] = [];
  const paraAno: { ano: number; inscricaoId: string; situacao: OpcaoHistorica["situacao"] }[] = [];

  for await (const { linha } of iterarQueryA()) {
    const situacao = linha.situacao as OpcaoHistorica["situacao"];
    historico.push({
      ano: linha.ano,
      unidadeId: linha.unidadeId,
      grupamento: linha.grupamento as OpcaoHistorica["grupamento"],
      horario: linha.horario as OpcaoHistorica["horario"],
      ordemOpcao: linha.opcao,
      situacao,
    });
    paraOrdem.push({ ordemOpcao: linha.opcao, situacao });
    paraAno.push({ ano: linha.ano, inscricaoId: `${linha.prmId}|${linha.plmId}|${linha.iplId}`, situacao });
  }

  const checagens: Checagem[] = [];

  // §4 — taxa por ordem da opção: 38,3 / 16,1 / 11,1 / 8,4 / 7,5 (tolerância 0,1pp)
  const esperadoPorOrdem: Record<number, number> = { 1: 0.383, 2: 0.161, 3: 0.111, 4: 0.084, 5: 0.075 };
  for (const linha of taxaPorOrdemOpcao(paraOrdem)) {
    const esperado = esperadoPorOrdem[linha.ordemOpcao];
    if (esperado === undefined) continue;
    checagens.push({
      descricao: `Taxa da opção ${linha.ordemOpcao}`,
      esperado: `${(esperado * 100).toFixed(1)}%`,
      obtido: `${(linha.taxa * 100).toFixed(1)}%`,
      ok: pctProximo(linha.taxa, esperado, 0.1),
    });
  }

  // §4 — taxa de inscrições com ≥1 confirmada, por ano.
  const esperadoPorAno: Record<number, number> = {
    2021: 0.398,
    2022: 0.545,
    2023: 0.552,
    2024: 0.623,
    2025: 0.677,
  };
  for (const linha of taxaConfirmacaoPorAno(paraAno)) {
    const esperado = esperadoPorAno[linha.ano];
    if (esperado === undefined) continue;
    checagens.push({
      descricao: `Taxa de confirmação ${linha.ano}`,
      esperado: `${(esperado * 100).toFixed(1)}%`,
      obtido: `${(linha.taxa * 100).toFixed(1)}%`,
      ok: pctProximo(linha.taxa, esperado, 0.1),
    });
  }

  // §4 — dispersão 2025: 836 unidades, 811 com ≥30 opções, p25 23,5% / mediana 34,8% / p75 49,0%.
  const agregado2025 = agregarHistorico(historico.filter((o) => o.ano === 2025));
  const porUnidade = new Map<string, { opcoesRecebidas: number; confirmadas: number }>();
  for (const a of agregado2025) {
    const acc = porUnidade.get(a.unidadeId) ?? { opcoesRecebidas: 0, confirmadas: 0 };
    acc.opcoesRecebidas += a.opcoesRecebidas;
    acc.confirmadas += a.confirmadas;
    porUnidade.set(a.unidadeId, acc);
  }
  const agregadoPorUnidade = [...porUnidade.entries()].map(([unidadeId, acc]) => ({
    ano: 2025,
    unidadeId,
    grupamento: "BERCARIO" as const, // colapsado só para o percentil; não usado na chave aqui
    horario: "INTEGRAL" as const,
    opcoesRecebidas: acc.opcoesRecebidas,
    confirmadas: acc.confirmadas,
    taxaBruta: acc.confirmadas / acc.opcoesRecebidas,
    notaDeCorte: null,
  }));
  const percentis = percentisTaxaBruta(agregadoPorUnidade, 30);
  checagens.push({
    descricao: "2025: total de unidades",
    esperado: "836",
    obtido: String(percentis.totalUnidades),
    ok: percentis.totalUnidades === 836,
  });
  checagens.push({
    descricao: "2025: unidades com ≥30 opções",
    esperado: "811",
    obtido: String(percentis.unidadesComAmostraMinima),
    ok: percentis.unidadesComAmostraMinima === 811,
  });
  checagens.push({
    descricao: "2025: p25 da taxa bruta",
    esperado: "23.5%",
    obtido: `${(percentis.p25 * 100).toFixed(1)}%`,
    ok: pctProximo(percentis.p25, 0.235, 0.5),
  });
  checagens.push({
    descricao: "2025: mediana da taxa bruta",
    esperado: "34.8%",
    obtido: `${(percentis.mediana * 100).toFixed(1)}%`,
    ok: pctProximo(percentis.mediana, 0.348, 0.5),
  });
  checagens.push({
    descricao: "2025: p75 da taxa bruta",
    esperado: "49.0%",
    obtido: `${(percentis.p75 * 100).toFixed(1)}%`,
    ok: pctProximo(percentis.p75, 0.49, 0.5),
  });

  let falhas = 0;
  for (const c of checagens) {
    console.log(`[${c.ok ? "OK  " : "FAIL"}] ${c.descricao} — esperado ${c.esperado}, obtido ${c.obtido}`);
    if (!c.ok) falhas += 1;
  }
  console.log(`\n${checagens.length - falhas}/${checagens.length} checagens verdes.`);
  if (falhas > 0) process.exitCode = 1;
}

await main();
