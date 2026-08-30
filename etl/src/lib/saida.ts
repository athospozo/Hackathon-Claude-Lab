import { createWriteStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { CAMINHOS } from "./caminhos.js";

export async function garantirDiretorioSaida(): Promise<void> {
  await mkdir(CAMINHOS.saida, { recursive: true });
}

export function abrirEscritaNdjson(nomeArquivo: string) {
  const caminho = `${CAMINHOS.saida}${nomeArquivo}.ndjson`;
  const fluxo = createWriteStream(caminho);
  return {
    escrever(registro: unknown): void {
      fluxo.write(`${JSON.stringify(registro)}\n`);
    },
    async fechar(): Promise<void> {
      await new Promise<void>((resolve, reject) => {
        fluxo.end((erro: unknown) => (erro ? reject(erro) : resolve()));
      });
    },
  };
}

export async function escreverResumo(nomeArquivo: string, resumo: unknown): Promise<void> {
  await writeFile(`${CAMINHOS.saida}${nomeArquivo}.summary.json`, JSON.stringify(resumo, null, 2));
}
