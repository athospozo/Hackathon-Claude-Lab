import { readFile } from "node:fs/promises";
import { carregarUnidadesGeo, CAMINHOS as CAMINHOS_ETL, FATOS, type LinhaUnidadeGeo } from "@creche/etl";
import { amostrarDeterministico } from "../seed.js";
import { escreverFixture } from "../lib/saida.js";

// Os "4 tipos principais" são os 4 mais frequentes no arquivo de geo
// (FATOS-DOS-DADOS.md §6): Escola (930), Creche Parceira (372), EDI (286),
// Creche (247) — juntos são 1.835 das 1.941 unidades.
const TIPOS_PRINCIPAIS = ["Escola", "Creche Parceira", "EDI", "Creche"] as const;

export async function gerarUnidadesComGeo(): Promise<void> {
  await carregarUnidadesGeo();
  const bruto = await readFile(`${CAMINHOS_ETL.saida}unidadesGeo.ndjson`, "utf-8");
  const todas: LinhaUnidadeGeo[] = bruto
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as LinhaUnidadeGeo);

  const porTipoLimite = Math.ceil(30 / TIPOS_PRINCIPAIS.length);
  const escolhidas = TIPOS_PRINCIPAIS.flatMap((tipo) =>
    amostrarDeterministico(
      todas.filter((u) => u.tipo === tipo),
      porTipoLimite,
      (u) => u.unidadeId,
    ),
  ).slice(0, 30);

  await escreverFixture("unidades-com-geo.json", escolhidas);
}

export async function gerarUnidadesSemGeo(): Promise<void> {
  // Lista exata de FATOS-DOS-DADOS.md §5.1 — não é amostra, é o conjunto
  // completo das 20 unidades da QueryA que não casam com o arquivo de geo.
  await escreverFixture("unidades-sem-geo.json", [...FATOS.unidadesSemGeo].sort());
}
