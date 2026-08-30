// B-14 — verificação manual contra os dados reais (mesmo padrão de
// medir.ts/avaliar.ts): não entra em `pnpm test` (regra invíolável #7),
// roda com:
// pnpm -F @creche/core-probabilidade run medir-territorio
import { readFile } from "node:fs/promises";
import {
  CAMINHOS,
  carregarMicroareas,
  carregarNascidosVivos,
  carregarUnidadesGeo,
  type FeatureMicroarea as FeatureMicroareaEtl,
  type LinhaNascidosVivos,
  type LinhaUnidadeGeo,
} from "@creche/etl";
import {
  agregarPorCre,
  agregarTerritorialComFallback,
  coberturaPorBairro,
  dissolverMicroareas,
  paresDuplicados,
} from "@creche/geo";

async function lerNdjson<T>(nomeArquivo: string): Promise<T[]> {
  const bruto = await readFile(`${CAMINHOS.saida}${nomeArquivo}.ndjson`, "utf-8");
  return bruto
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as T);
}

interface Checagem {
  descricao: string;
  esperado: string;
  obtido: string;
  ok: boolean;
}

async function main(): Promise<void> {
  await Promise.all([carregarMicroareas(), carregarUnidadesGeo(), carregarNascidosVivos()]);

  const features = await lerNdjson<FeatureMicroareaEtl>("microareas");
  const unidades = await lerNdjson<LinhaUnidadeGeo>("unidadesGeo");
  const nascidosVivos = await lerNdjson<LinhaNascidosVivos>("nascidosVivos");

  const featuresGeo = features.map((f) => ({ cre: f.cre, codTerrit: f.codTerrit }));
  const dissolvidas = dissolverMicroareas(featuresGeo);
  const duplicados = paresDuplicados(featuresGeo);
  const microareasValidas = new Set([...dissolvidas.values()].map((f) => f.codTerrit));

  // Descoberta não documentada em FATOS-DOS-DADOS.md §5.6: além das 51 com
  // `microarea: null`, há unidades com `microarea: "0"` — sentinela que não
  // existe no shapefile (cod_territ real é sempre "cre.n", nunca "0").
  // Tratamos como equivalente a "sem microárea" na entrada, e reportamos a
  // contagem em separado, em vez de forçar o número antigo a bater.
  const comSentinelaTratada = unidades.map((u) => (u.microarea === "0" ? { ...u, microarea: null } : u));
  const comMicroareaSentinela = unidades.filter((u) => u.microarea === "0").length;
  const semMicroareaNula = unidades.filter((u) => u.microarea === null).length;

  const territorial = agregarTerritorialComFallback(comSentinelaTratada, microareasValidas);
  const { porCre: porCreTodas, semCre } = agregarPorCre(unidades);

  const totalPorMicroarea = [...territorial.porMicroarea.values()].reduce((s, g) => s + g.length, 0);
  const totalFallbackCre = [...territorial.porCreFallback.values()].reduce((s, g) => s + g.length, 0);
  const somaTotalTerritorial = totalPorMicroarea + totalFallbackCre + territorial.semTerritorioNenhum.length;
  const somaTotalPorCre = [...porCreTodas.values()].reduce((s, g) => s + g.length, 0) + semCre.length;

  const checagens: Checagem[] = [
    { descricao: "233 features no shapefile", esperado: "233", obtido: String(features.length), ok: features.length === 233 },
    {
      descricao: "232 pares (cre, cod_territ) distintos",
      esperado: "232",
      obtido: String(dissolvidas.size),
      ok: dissolvidas.size === 232,
    },
    {
      descricao: "só a microárea 7.28 é duplicada",
      esperado: JSON.stringify(["7|7.28"]),
      obtido: JSON.stringify(duplicados),
      ok: JSON.stringify(duplicados) === JSON.stringify(["7|7.28"]),
    },
    {
      descricao: "cod_territ sempre prefixado pela cre, nas 233 linhas",
      esperado: "true",
      obtido: String(features.every((f) => f.codTerrit.startsWith(`${f.cre}.`))),
      ok: features.every((f) => f.codTerrit.startsWith(`${f.cre}.`)),
    },
    { descricao: "1.941 unidades no arquivo de geo", esperado: "1941", obtido: String(unidades.length), ok: unidades.length === 1941 },
    {
      descricao: "51 unidades com microarea:null (FATOS-DOS-DADOS.md §5.6)",
      esperado: "51",
      obtido: String(semMicroareaNula),
      ok: semMicroareaNula === 51,
    },
    {
      descricao: "descoberta: unidades com microarea:'0' (sentinela fora do shapefile, não documentada em §5.6)",
      esperado: ">= 0 (informativo)",
      obtido: String(comMicroareaSentinela),
      ok: true,
    },
    {
      descricao: "total com fallback para CRE (null + sentinela '0')",
      esperado: String(semMicroareaNula + comMicroareaSentinela),
      obtido: String(totalFallbackCre),
      ok: totalFallbackCre === semMicroareaNula + comMicroareaSentinela,
    },
    {
      descricao: "soma das partes por microárea/CRE fallback = total de unidades (sem dupla contagem)",
      esperado: String(unidades.length),
      obtido: String(somaTotalTerritorial),
      ok: somaTotalTerritorial === unidades.length,
    },
    { descricao: "11 CREs distintas", esperado: "11", obtido: String(porCreTodas.size), ok: porCreTodas.size === 11 },
    {
      descricao: "soma das 11 CREs = total do município (nenhuma unidade sem CRE)",
      esperado: String(unidades.length),
      obtido: `${somaTotalPorCre} (semCre=${semCre.length})`,
      ok: somaTotalPorCre === unidades.length && semCre.length === 0,
    },
  ];

  const contagemPorBairro = new Map<string, number>();
  for (const u of unidades) {
    if (u.bairro === null) continue;
    contagemPorBairro.set(u.bairro, (contagemPorBairro.get(u.bairro) ?? 0) + 1);
  }
  const cobertura = coberturaPorBairro(contagemPorBairro, nascidosVivos);
  const bairrosSemNascidosVivos = [...cobertura.entries()].filter(([, c]) => c.nascidosVivos === null).length;
  checagens.push({
    descricao: "cobertura por bairro cruza com nascidos vivos (informativo)",
    esperado: "a maioria dos bairros com unidade tem nascidos vivos",
    obtido: `${cobertura.size - bairrosSemNascidosVivos}/${cobertura.size} bairros casaram`,
    ok: bairrosSemNascidosVivos < cobertura.size,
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
