import { fileURLToPath } from "node:url";

// etl/src/lib/caminhos.ts -> sobe 3 níveis para a raiz do repositório,
// resolvido a partir do próprio arquivo (não do cwd de quem chama o CLI).
export const RAIZ_REPO = fileURLToPath(new URL("../../../", import.meta.url));

export const CAMINHOS = {
  queryA: `${RAIZ_REPO}Bases IC_ ClassificadoseFila/01_QueryA_InscricoesPorAno.csv.gz`,
  queryB: `${RAIZ_REPO}Bases IC_ ClassificadoseFila/02_QueryB_RespostasSocioEconomicas.csv.gz`,
  queryC: `${RAIZ_REPO}Bases IC_ ClassificadoseFila/03_QueryC_PerguntasComDescricao.csv`,
  unidades04: `${RAIZ_REPO}Bases IC_ ClassificadoseFila/04_UnidadesEscolaresComEndereco.csv`,
  unidadesGeo: `${RAIZ_REPO}OferecimentosEvagas/Unidades_Unificadas_com_Localizacao.xlsx`,
  shapefile: `${RAIZ_REPO}Microáreas_SME_revisãoIPP/Microareas_SME_revisao.shp`,
  nascidosVivos: `${RAIZ_REPO}NascidosvivosRJ.xlsx`,
  ofertaVagas: {
    anos: [2021, 2022, 2023, 2024, 2025] as const,
    publica: (ano: number) =>
      ano === 2025
        ? `${RAIZ_REPO}OferecimentosEvagas/totaalunoscreche${ano}.xlsx` // grafia real do arquivo, sem "l"
        : `${RAIZ_REPO}OferecimentosEvagas/totalalunoscreche${ano}.xlsx`,
    parceira: (ano: number) => `${RAIZ_REPO}OferecimentosEvagas/Parceiras${ano}.xlsx`,
  },
  saida: `${RAIZ_REPO}etl/out/`,
};
