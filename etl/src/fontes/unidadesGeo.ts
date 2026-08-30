import { normalizarCodigoUnidade } from "@creche/geo";
import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";
import { abrirPlanilha, valorCelula } from "../lib/xlsx.js";

const NOME_ABA = "Unidades_Unificadas";

export interface LinhaUnidadeGeo {
  unidadeId: string;
  cre: number | null;
  microarea: string | null;
  denominacao: string;
  rua: string | null;
  bairro: string | null;
  latitude: number;
  longitude: number;
  tipo: string;
}

export interface ResumoUnidadesGeo {
  totalLinhas: number;
  unidadesDistintas: string[];
  semMicroarea: number;
  semLatLong: number;
  tiposContagem: Record<string, number>;
}

export async function carregarUnidadesGeo(): Promise<ResumoUnidadesGeo> {
  await garantirDiretorioSaida();
  const wb = await abrirPlanilha(CAMINHOS.unidadesGeo);
  const aba = wb.getWorksheet(NOME_ABA);
  if (!aba) throw new Error(`aba "${NOME_ABA}" não encontrada em ${CAMINHOS.unidadesGeo}`);

  const ndjson = abrirEscritaNdjson("unidadesGeo");
  let totalLinhas = 0;
  let semMicroarea = 0;
  let semLatLong = 0;
  const unidades = new Set<string>();
  const tiposContagem = new Map<string, number>();

  aba.eachRow({ includeEmpty: false }, (linha, numero) => {
    if (numero === 1) return; // cabeçalho

    const [designacao, cre, microarea, denominacao, rua, bairro, latitude, longitude, tipo] = [
      valorCelula(linha.getCell(1).value),
      valorCelula(linha.getCell(2).value),
      valorCelula(linha.getCell(3).value),
      valorCelula(linha.getCell(4).value),
      valorCelula(linha.getCell(5).value),
      valorCelula(linha.getCell(6).value),
      valorCelula(linha.getCell(7).value),
      valorCelula(linha.getCell(8).value),
      valorCelula(linha.getCell(9).value),
    ];

    if (designacao === null) return; // linha em branco no meio da planilha

    const registro: LinhaUnidadeGeo = {
      unidadeId: normalizarCodigoUnidade(designacao as string | number),
      cre: typeof cre === "number" ? cre : null,
      microarea: microarea === null ? null : String(microarea),
      denominacao: String(denominacao ?? ""),
      rua: rua === null ? null : String(rua),
      bairro: bairro === null ? null : String(bairro),
      latitude: Number(latitude),
      longitude: Number(longitude),
      tipo: String(tipo ?? ""),
    };

    ndjson.escrever(registro);
    totalLinhas += 1;
    unidades.add(registro.unidadeId);
    if (registro.microarea === null) semMicroarea += 1;
    if (Number.isNaN(registro.latitude) || Number.isNaN(registro.longitude)) semLatLong += 1;
    tiposContagem.set(registro.tipo, (tiposContagem.get(registro.tipo) ?? 0) + 1);
  });

  await ndjson.fechar();

  const resumo: ResumoUnidadesGeo = {
    totalLinhas,
    unidadesDistintas: [...unidades].sort(),
    semMicroarea,
    semLatLong,
    tiposContagem: Object.fromEntries(tiposContagem),
  };
  await escreverResumo("unidadesGeo", resumo);
  return resumo;
}
