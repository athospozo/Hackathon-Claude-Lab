import { lerCsv } from "../lib/csv.js";
import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";

export interface LinhaRegua {
  ano: number;
  prmId: number;
  ichPergId: number;
  pergId: number;
  perguntaTexto: string;
  perguntaLegenda: string | null;
  ordem: number;
  pontos: number;
  ehDesempate: boolean;
}

export interface ResumoQueryC {
  totalLinhas: number;
  pergIdsDistintos: number;
  somaPorAno: Record<number, number>;
  linhasPorAno: Record<number, number>;
  todaLegendaNula: boolean;
  criterioCasaComPontuacaoZero: boolean;
}

export async function carregarQueryC(): Promise<ResumoQueryC> {
  await garantirDiretorioSaida();
  const ndjson = abrirEscritaNdjson("queryC");

  let totalLinhas = 0;
  const pergIds = new Set<number>();
  const somaPorAno = new Map<number, number>();
  const linhasPorAno = new Map<number, number>();
  let todaLegendaNula = true;
  let criterioCasaComPontuacaoZero = true;

  for await (const linhaCrua of lerCsv(CAMINHOS.queryC, { comCabecalho: true })) {
    const ano = Number(linhaCrua["ano"]);
    const pontos = Number(linhaCrua["perg_pontuacao"]);
    const criterio = linhaCrua["perg_criterio"];
    const ehDesempate = criterio === "Sim";

    if (ehDesempate !== (pontos === 0)) criterioCasaComPontuacaoZero = false;
    if (linhaCrua["pergunta_legenda"] !== null) todaLegendaNula = false;

    const linha: LinhaRegua = {
      ano,
      prmId: Number(linhaCrua["prm_id"]),
      ichPergId: Number(linhaCrua["ich_perg_id"]),
      pergId: Number(linhaCrua["perg_id"]),
      perguntaTexto: linhaCrua["pergunta_texto"] ?? "",
      perguntaLegenda: linhaCrua["pergunta_legenda"] ?? null,
      ordem: Number(linhaCrua["perg_ordemVisualizacao"]),
      pontos,
      ehDesempate,
    };

    ndjson.escrever(linha);
    totalLinhas += 1;
    pergIds.add(linha.pergId);
    somaPorAno.set(ano, (somaPorAno.get(ano) ?? 0) + pontos);
    linhasPorAno.set(ano, (linhasPorAno.get(ano) ?? 0) + 1);
  }

  await ndjson.fechar();

  const resumo: ResumoQueryC = {
    totalLinhas,
    pergIdsDistintos: pergIds.size,
    somaPorAno: Object.fromEntries(somaPorAno),
    linhasPorAno: Object.fromEntries(linhasPorAno),
    todaLegendaNula,
    criterioCasaComPontuacaoZero,
  };
  await escreverResumo("queryC", resumo);
  return resumo;
}
