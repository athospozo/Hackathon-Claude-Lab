import { readFile } from "node:fs/promises";
import {
  carregarMicroareas,
  carregarNascidosVivos,
  carregarOfertaVagas,
  CAMINHOS as CAMINHOS_ETL,
  type FeatureMicroarea,
  type LinhaNascidosVivos,
  type LinhaOferta,
} from "@creche/etl";
import { escreverFixture } from "../lib/saida.js";

async function lerNdjson<T>(nome: string): Promise<T[]> {
  const bruto = await readFile(`${CAMINHOS_ETL.saida}${nome}.ndjson`, "utf-8");
  return bruto
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as T);
}

type Anel = [number, number][];
type GeometriaPoligono = { type: "Polygon" | "MultiPolygon"; coordinates: unknown };

function bboxDeGeometria(geometry: unknown): [number, number, number, number] | null {
  const aneis: Anel[] = [];
  const geo = geometry as GeometriaPoligono | null;
  if (!geo) return null;
  const coleta = (c: unknown): void => {
    if (Array.isArray(c) && Array.isArray(c[0]) && typeof c[0]?.[0] === "number") aneis.push(c as Anel);
    else if (Array.isArray(c)) c.forEach(coleta);
  };
  coleta(geo.coordinates);

  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  for (const anel of aneis) {
    for (const [lon, lat] of anel) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }
  return Number.isFinite(minLon) ? [minLon, minLat, maxLon, maxLat] : null;
}

// As 233 microáreas inteiras, incluindo os 2 polígonos de 7.28 (§5.5) — é
// dado íntegro pequeno o bastante para não amostrar. A geometria completa
// do shapefile (8 MB em JSON) estoura o limite de 5 MB por fixture — o
// bounding box basta para os testes de agregação (B-14/C-11); geometria de
// alta fidelidade é ativo de produto, não fixture de teste.
export async function gerarMicroareas(): Promise<void> {
  await carregarMicroareas();
  const features = await lerNdjson<FeatureMicroarea>("microareas");
  const reduzidas = features.map(({ geometry, ...resto }) => ({ ...resto, bbox: bboxDeGeometria(geometry) }));
  await escreverFixture("microareas.json", reduzidas);
}

export async function gerarNascidosVivos(): Promise<void> {
  await carregarNascidosVivos();
  const linhas = await lerNdjson<LinhaNascidosVivos>("nascidosVivos");
  await escreverFixture("nascidos-vivos.json", linhas);
}

export async function gerarOfertaVagas(): Promise<void> {
  await carregarOfertaVagas();
  const linhas = await lerNdjson<LinhaOferta>("ofertaVagas");
  await escreverFixture("oferta-vagas.json", linhas);
}
