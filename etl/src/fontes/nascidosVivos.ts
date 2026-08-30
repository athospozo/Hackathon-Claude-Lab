import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";
import { abrirPlanilha, valorCelula } from "../lib/xlsx.js";

const LINHA_CABECALHO = 5; // "Bairro Residencia" | 2016 | ... | 2026 | Total

export interface LinhaNascidosVivos {
  bairroCodigo: string | null; // "001", null para linhas sem código (EM BRANCO)
  bairroNome: string;
  porAno: Record<number, number>;
  total: number;
}

export interface ResumoNascidosVivos {
  totalBairros: number;
  totalLinhaGrandeTotal: number | null;
}

export async function carregarNascidosVivos(): Promise<ResumoNascidosVivos> {
  await garantirDiretorioSaida();
  const wb = await abrirPlanilha(CAMINHOS.nascidosVivos);
  const aba = wb.worksheets[0];
  if (!aba) throw new Error(`nenhuma aba encontrada em ${CAMINHOS.nascidosVivos}`);

  const cabecalho = aba.getRow(LINHA_CABECALHO);
  const anos: number[] = [];
  for (let c = 2; c <= aba.columnCount; c++) {
    const v = valorCelula(cabecalho.getCell(c).value);
    if (typeof v === "number") anos.push(v);
  }

  const ndjson = abrirEscritaNdjson("nascidosVivos");
  let totalBairros = 0;
  let totalLinhaGrandeTotal: number | null = null;

  for (let r = LINHA_CABECALHO + 1; r <= aba.rowCount; r++) {
    const linha = aba.getRow(r);
    const rotulo = String(valorCelula(linha.getCell(1).value) ?? "").trim();
    if (rotulo === "") continue;

    const porAno: Record<number, number> = {};
    for (let i = 0; i < anos.length; i++) {
      const valor = valorCelula(linha.getCell(2 + i).value);
      porAno[anos[i]!] = typeof valor === "number" ? valor : 0;
    }
    const totalColuna = valorCelula(linha.getCell(2 + anos.length).value);
    const total = typeof totalColuna === "number" ? totalColuna : 0;

    if (rotulo === "Total") {
      totalLinhaGrandeTotal = total; // total do município, não é um bairro
      continue;
    }

    const casaCodigoNome = /^(\d{3})\s+(.+)$/.exec(rotulo);
    const registro: LinhaNascidosVivos = {
      bairroCodigo: casaCodigoNome ? casaCodigoNome[1]! : null,
      bairroNome: casaCodigoNome ? casaCodigoNome[2]! : rotulo,
      porAno,
      total,
    };

    ndjson.escrever(registro);
    totalBairros += 1;
  }

  await ndjson.fechar();

  const resumo: ResumoNascidosVivos = { totalBairros, totalLinhaGrandeTotal };
  await escreverResumo("nascidosVivos", resumo);
  return resumo;
}
