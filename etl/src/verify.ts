import { carregarQueryA } from "./fontes/queryA.js";
import { carregarQueryB } from "./fontes/queryB.js";
import { carregarQueryC } from "./fontes/queryC.js";
import { carregarUnidades04 } from "./fontes/unidades04.js";
import { carregarUnidadesGeo } from "./fontes/unidadesGeo.js";
import { carregarMicroareas } from "./fontes/microareas.js";
import { carregarOfertaVagas } from "./fontes/ofertaVagas.js";
import { FATOS } from "./fatos.js";

export interface ChecagemFato {
  descricao: string;
  esperado: unknown;
  obtido: unknown;
  ok: boolean;
}

function checar(descricao: string, esperado: unknown, obtido: unknown): ChecagemFato {
  return { descricao, esperado, obtido, ok: JSON.stringify(esperado) === JSON.stringify(obtido) };
}

export async function verificarTudo(): Promise<ChecagemFato[]> {
  const [queryA, queryC, unidades04, unidadesGeo, microareas] = await Promise.all([
    carregarQueryA(),
    carregarQueryC(),
    carregarUnidades04(),
    carregarUnidadesGeo(),
    carregarMicroareas(),
  ]);
  // depende dos índices de inscrição que carregarQueryA persistiu
  const queryB = await carregarQueryB();
  const ofertaVagas = await carregarOfertaVagas();

  const comGeo = queryA.unidadesDistintas.filter((u) => unidadesGeo.unidadesDistintas.includes(u));
  const semGeo = queryA.unidadesDistintas.filter((u) => !unidadesGeo.unidadesDistintas.includes(u)).sort();

  return [
    checar("QueryA: total de linhas", FATOS.queryA.totalLinhas, queryA.totalLinhas),
    checar("QueryA: unidades distintas", FATOS.queryA.unidadesDistintas, queryA.unidadesDistintas.length),
    checar("QueryA: CEP nulos", FATOS.queryA.cepNulos, queryA.cepNulos),
    checar("QueryA: bairro nulos", FATOS.queryA.bairroNulos, queryA.bairroNulos),

    checar("QueryB: total de linhas", FATOS.queryB.totalLinhas, queryB.totalLinhas),
    checar("QueryB: respostas sem inscrição", FATOS.queryB.respostasSemInscricao, queryB.respostasSemInscricao),
    checar("QueryB: inscrições sem resposta", FATOS.queryB.inscricoesSemResposta, queryB.inscricoesSemResposta),

    checar("QueryC: total de linhas", FATOS.queryC.totalLinhas, queryC.totalLinhas),
    checar("QueryC: perg_id distintos", FATOS.queryC.pergIdsDistintos, queryC.pergIdsDistintos),
    checar("QueryC: soma da régua por ano", FATOS.queryC.somaPorAno, queryC.somaPorAno),
    checar("QueryC: critério ⟺ pontuação zero", true, queryC.criterioCasaComPontuacaoZero),
    checar("QueryC: pergunta_legenda sempre nula", true, queryC.todaLegendaNula),

    checar("04_Unidades: total de linhas", FATOS.unidades04.totalLinhas, unidades04.totalLinhas),

    checar("Geo: total de linhas", FATOS.unidadesGeo.totalLinhas, unidadesGeo.totalLinhas),
    checar("Geo: unidades sem microárea", FATOS.unidadesGeo.semMicroarea, unidadesGeo.semMicroarea),
    checar("Geo: unidades sem lat/long", FATOS.unidadesGeo.semLatLong, unidadesGeo.semLatLong),

    checar("Shapefile: total de polígonos", FATOS.microareas.totalFeatures, microareas.totalFeatures),
    checar("Shapefile: CREs distintas", FATOS.microareas.cresDistintas, microareas.cresDistintas),
    checar(
      "Shapefile: pares (cre, cod_territ) distintos",
      FATOS.microareas.paresCreCodTerritDistintos,
      microareas.paresCreCodTerritDistintos,
    ),
    checar("Shapefile: cod_territ sempre prefixado pela cre", true, microareas.prefixoSempreCasaComCre),

    checar("Join unidade: com geo", FATOS.joinUnidades.comGeo, comGeo.length),
    checar("Join unidade: sem geo", FATOS.joinUnidades.semGeo, semGeo.length),
    checar("Join unidade: lista exata das sem geo", [...FATOS.unidadesSemGeo].sort(), semGeo),

    checar("Oferta de vagas: carrega os 5 anos", 5, Object.keys(ofertaVagas.linhasPorAno).length),
    checar("Oferta de vagas: toda unidade com código é normalizada", true, ofertaVagas.todaUnidadeIdNormalizada),
  ];
}

export async function rodarVerify(): Promise<void> {
  const checagens = await verificarTudo();
  let falhas = 0;
  for (const c of checagens) {
    const status = c.ok ? "OK  " : "FAIL";
    console.log(`[${status}] ${c.descricao}`);
    if (!c.ok) {
      falhas += 1;
      console.log(`       esperado: ${JSON.stringify(c.esperado)}`);
      console.log(`       obtido:   ${JSON.stringify(c.obtido)}`);
    }
  }
  console.log(`\n${checagens.length - falhas}/${checagens.length} checagens verdes.`);
  if (falhas > 0) {
    process.exitCode = 1;
  }
}
