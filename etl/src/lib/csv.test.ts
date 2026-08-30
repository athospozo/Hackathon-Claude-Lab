import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lerCsv } from "./csv.js";

describe("lerCsv", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "creche-etl-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("lê BOM UTF-8, separador ; e mapeia NULL/vazio para null", async () => {
    const caminho = join(dir, "amostra.csv");
    const conteudo =
      "﻿ano;grupamento;bairro;cep\r\n" +
      '2025;"Maternal II ";NULL;20000000\r\n' +
      "2025;Berçário;;NULL\r\n";
    await writeFile(caminho, conteudo, "utf-8");

    const linhas = [];
    for await (const l of lerCsv(caminho)) linhas.push(l);

    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toEqual({ ano: "2025", grupamento: "Maternal II ", bairro: null, cep: "20000000" });
    expect(linhas[1]).toEqual({ ano: "2025", grupamento: "Berçário", bairro: null, cep: null });
  });

  it("lê CSV sem cabeçalho com colunas nomeadas explicitamente", async () => {
    const caminho = join(dir, "sem-cabecalho.csv");
    await writeFile(caminho, "1;NULL;Nome A\r\n2;NULL;Nome B\r\n", "utf-8");

    const linhas = [];
    for await (const l of lerCsv(caminho, { comCabecalho: false, colunas: ["seq", "extra", "nome"] })) {
      linhas.push(l);
    }

    expect(linhas).toEqual([
      { seq: "1", extra: null, nome: "Nome A" },
      { seq: "2", extra: null, nome: "Nome B" },
    ]);
  });

  it("descomprime .csv.gz em stream", async () => {
    const { gzipSync } = await import("node:zlib");
    const caminho = join(dir, "amostra.csv.gz");
    const conteudo = "ano;valor\r\n2025;10\r\n";
    await writeFile(caminho, gzipSync(Buffer.from(conteudo, "utf-8")));

    const linhas = [];
    for await (const l of lerCsv(caminho, { gzip: true })) linhas.push(l);

    expect(linhas).toEqual([{ ano: "2025", valor: "10" }]);
  });
});
