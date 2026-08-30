// Constantes medidas em FATOS-DOS-DADOS.md. `verify` falha se a carga real
// divergir — regra invíolável #1 do README de execução: não recalcular,
// não "corrigir", só medir e comparar.
export const FATOS = {
  queryA: { totalLinhas: 837_179, unidadesDistintas: 872, cepNulos: 23_617, bairroNulos: 23_725 },
  queryB: { totalLinhas: 4_357_119, respostasSemInscricao: 221, inscricoesSemResposta: 8_162 },
  queryC: { totalLinhas: 65, pergIdsDistintos: 24, somaPorAno: { 2021: 465, 2022: 465, 2023: 465, 2024: 100, 2025: 100 } },
  unidades04: { totalLinhas: 2_188 },
  unidadesGeo: { totalLinhas: 1_941, semMicroarea: 51, semLatLong: 0 },
  microareas: { totalFeatures: 233, cresDistintas: 11, paresCreCodTerritDistintos: 232 },
  joinUnidades: { comGeo: 852, semGeo: 20 },
  unidadesSemGeo: [
    "10046", "10051", "10052", "10072", "10079", "11010", "2020", "2062", "208806", "5002",
    "5009", "6018", "625613", "7046", "8015", "8017", "8022", "8024", "8026", "9038",
  ],
} as const;
