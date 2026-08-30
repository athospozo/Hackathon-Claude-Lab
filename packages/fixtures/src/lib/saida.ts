import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const DIR_DATA = fileURLToPath(new URL("../../data/", import.meta.url));

export async function escreverFixture(nomeArquivo: string, dado: unknown): Promise<void> {
  await mkdir(DIR_DATA, { recursive: true });
  // Uma linha por registro de nível superior quando for array — diffs de
  // git legíveis; indentação 2 espaços — determinístico entre execuções.
  const conteudo = `${JSON.stringify(dado, null, 2)}\n`;
  await writeFile(`${DIR_DATA}${nomeArquivo}`, conteudo, "utf-8");
}
