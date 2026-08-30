import { lerCsv } from "../lib/csv.js";
import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";

const COLUNAS = [
  "seq",
  "esc_codigo",
  "nome",
  "tipo",
  "logradouro",
  "numero",
  "complemento",
  "bairro",
  "cep",
] as const;

export interface LinhaUnidade04 {
  seq: string;
  escCodigo: string | null;
  nome: string | null;
  tipo: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cep: string | null;
}

export interface ResumoUnidades04 {
  totalLinhas: number;
}

export async function carregarUnidades04(): Promise<ResumoUnidades04> {
  await garantirDiretorioSaida();
  const ndjson = abrirEscritaNdjson("unidades04");

  let totalLinhas = 0;
  for await (const l of lerCsv(CAMINHOS.unidades04, { comCabecalho: false, colunas: COLUNAS })) {
    const linha: LinhaUnidade04 = {
      seq: l["seq"] ?? "",
      escCodigo: l["esc_codigo"] ?? null,
      nome: l["nome"] ?? null,
      tipo: l["tipo"] ?? null,
      logradouro: l["logradouro"] ?? null,
      numero: l["numero"] ?? null,
      complemento: l["complemento"] ?? null,
      bairro: l["bairro"] ?? null,
      cep: l["cep"] ?? null,
    };
    ndjson.escrever(linha);
    totalLinhas += 1;
  }
  await ndjson.fechar();

  const resumo: ResumoUnidades04 = { totalLinhas };
  await escreverResumo("unidades04", resumo);
  return resumo;
}
