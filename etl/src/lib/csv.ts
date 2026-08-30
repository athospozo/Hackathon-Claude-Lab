import { createReadStream } from "node:fs";
import { createGunzip } from "node:zlib";
import { parse, type Options } from "csv-parse";

export type Registro = Record<string, string | null>;

/**
 * Lê um CSV `;` UTF-8-BOM em stream, nunca materializando o arquivo inteiro
 * (02_QueryB tem 4.357.119 linhas — FATOS-DOS-DADOS.md §5.6). `NULL` (string)
 * vira `null` em todo campo, uniformemente (regra S0-03). Campo vazio ("")
 * também vira `null` — é o caso de 104 dos 23.725 `bairro` nulos de
 * `01_QueryA` que não usam o literal `NULL` (medido, não documentado em
 * FATOS-DOS-DADOS.md).
 */
export async function* lerCsv(
  caminho: string,
  opcoes: { gzip?: boolean; comCabecalho?: boolean; colunas?: readonly string[] } = {},
): AsyncGenerator<Registro> {
  const { gzip = false, comCabecalho = true, colunas } = opcoes;

  const origem = createReadStream(caminho);
  const fluxo = gzip ? origem.pipe(createGunzip()) : origem;

  const opcoesParse: Options = {
    bom: true,
    delimiter: ";",
    quote: '"',
    ...(comCabecalho ? { columns: true } : colunas ? { columns: [...colunas] } : {}),
    relax_column_count: true,
    skip_empty_lines: true,
    trim: false,
  };
  const parser = fluxo.pipe(parse(opcoesParse));

  for await (const linhaCrua of parser as AsyncIterable<Record<string, string>>) {
    const linha: Registro = {};
    for (const [chave, valor] of Object.entries(linhaCrua)) {
      linha[chave] = valor === "NULL" || valor === "" ? null : valor;
    }
    yield linha;
  }
}
