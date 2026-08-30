import * as shapefile from "shapefile";
import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";

export interface FeatureMicroarea {
  objectId: number;
  cre: number;
  codTerrit: string;
  globalId: string;
  areaM2: number;
  perimetroM: number;
  geometry: unknown;
}

export interface ResumoMicroareas {
  totalFeatures: number;
  cresDistintas: number;
  paresCreCodTerritDistintos: number;
  // (cre, cod_territ) que aparece em mais de um polígono — ver FATOS-DOS-DADOS.md §5.5
  paresDuplicados: string[];
  prefixoSempreCasaComCre: boolean;
}

// `(cre, cod_territ)` não é chave única: 233 polígonos, 232 pares distintos
// — a microárea 7.28 tem 2 polígonos separados (enclave/ilha). Dissolver por
// esta chave antes de qualquer soma territorial (consumido por B-14/C-11).
export async function carregarMicroareas(): Promise<ResumoMicroareas> {
  await garantirDiretorioSaida();
  const ndjson = abrirEscritaNdjson("microareas");

  const fonte = await shapefile.open(CAMINHOS.shapefile);
  let totalFeatures = 0;
  const cres = new Set<number>();
  const contagemPorPar = new Map<string, number>();
  let prefixoSempreCasaComCre = true;

  let resultado = await fonte.read();
  while (!resultado.done) {
    const props = resultado.value.properties as {
      objectid: number;
      cre: number;
      cod_territ: string;
      globalid: string;
      st_area_sh: number;
      st_length_: number;
    };

    const feature: FeatureMicroarea = {
      objectId: props.objectid,
      cre: props.cre,
      codTerrit: props.cod_territ,
      globalId: props.globalid,
      areaM2: props.st_area_sh,
      perimetroM: props.st_length_,
      geometry: resultado.value.geometry,
    };

    ndjson.escrever(feature);
    totalFeatures += 1;
    cres.add(feature.cre);
    const par = `${feature.cre}|${feature.codTerrit}`;
    contagemPorPar.set(par, (contagemPorPar.get(par) ?? 0) + 1);
    if (!feature.codTerrit.startsWith(`${feature.cre}.`)) prefixoSempreCasaComCre = false;

    resultado = await fonte.read();
  }

  await ndjson.fechar();

  const paresDuplicados = [...contagemPorPar.entries()].filter(([, n]) => n > 1).map(([par]) => par);

  const resumo: ResumoMicroareas = {
    totalFeatures,
    cresDistintas: cres.size,
    paresCreCodTerritDistintos: contagemPorPar.size,
    paresDuplicados,
    prefixoSempreCasaComCre,
  };
  await escreverResumo("microareas", resumo);
  return resumo;
}
