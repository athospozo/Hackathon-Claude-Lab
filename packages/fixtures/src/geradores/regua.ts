import { readFile } from "node:fs/promises";
import { carregarQueryC, CAMINHOS as CAMINHOS_ETL, type LinhaRegua } from "@creche/etl";
import { escreverFixture } from "../lib/saida.js";

// Régua é dado íntegro, não amostra — as 65 linhas de 03_QueryC alimentam
// diretamente A-03 (trilha-A.md). Não há por que amostrar 65 linhas.
export async function gerarReguaCompleta(): Promise<void> {
  await carregarQueryC();
  const bruto = await readFile(`${CAMINHOS_ETL.saida}queryC.ndjson`, "utf-8");
  const linhas: LinhaRegua[] = bruto
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l) as LinhaRegua);

  await escreverFixture("regua-completa.json", linhas);
}
