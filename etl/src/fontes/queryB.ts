import { readFile } from "node:fs/promises";
import { lerCsv } from "../lib/csv.js";
import { CAMINHOS } from "../lib/caminhos.js";
import { garantirDiretorioSaida, escreverResumo } from "../lib/saida.js";
import { chaveInscricao } from "./queryA.js";

export interface ResumoQueryB {
  totalLinhas: number;
  respostasSemInscricao: number;
  inscricoesSemResposta: number;
  totalInscricoesQueryA: number;
  legendaSempreNula: boolean;
}

async function carregarChavesQueryA(): Promise<Set<string>> {
  const bruto = await readFile(`${CAMINHOS.saida}queryA.chaves-inscricao.summary.json`, "utf-8");
  return new Set(JSON.parse(bruto) as string[]);
}

export interface RespostaBruta {
  chave: string;
  ichPergId: number;
  resposta: string | null;
  confirmado: string | null;
}

/**
 * Uma segunda passagem em stream sobre a QueryB, filtrando só as respostas
 * das inscrições pedidas. Usado por S0-04 para montar `inscricoes-2025.json`
 * / `inscricoes-2024.json` sem materializar as 4,3M linhas.
 */
export async function* iterarRespostasFiltradas(
  chavesAlvo: ReadonlySet<string>,
): AsyncGenerator<RespostaBruta> {
  for await (const l of lerCsv(CAMINHOS.queryB, { gzip: true, comCabecalho: true })) {
    const chave = chaveInscricao(Number(l["prm_id"]), Number(l["plm_id"]), Number(l["ipl_id"]));
    if (!chavesAlvo.has(chave)) continue;
    yield {
      chave,
      ichPergId: Number(l["ich_perg_id"]),
      resposta: l["resposta"] ?? null,
      confirmado: l["confirmado"] ?? null,
    };
  }
}

/**
 * Não persiste as 4.357.119 linhas em ndjson — nenhum consumidor downstream
 * precisa da QueryB inteira (S0-04 usa amostra). Só o resumo de verificação.
 * Isso também é o que mantém a carga em stream verdadeiro: nenhuma
 * estrutura cresce proporcional ao total de linhas, só ao total de
 * inscrições distintas (343.308 chaves, ordens de grandeza menor).
 */
export async function carregarQueryB(): Promise<ResumoQueryB> {
  await garantirDiretorioSaida();
  const chavesQueryA = await carregarChavesQueryA();

  let totalLinhas = 0;
  let respostasSemInscricao = 0;
  let legendaSempreNula = true;
  const chavesComResposta = new Set<string>();

  for await (const l of lerCsv(CAMINHOS.queryB, { gzip: true, comCabecalho: true })) {
    totalLinhas += 1;
    const chave = chaveInscricao(Number(l["prm_id"]), Number(l["plm_id"]), Number(l["ipl_id"]));
    if (chavesQueryA.has(chave)) {
      chavesComResposta.add(chave);
    } else {
      respostasSemInscricao += 1;
    }
    if (l["pergunta_legenda"] !== null) legendaSempreNula = false;
  }

  const inscricoesSemResposta = chavesQueryA.size - chavesComResposta.size;

  const resumo: ResumoQueryB = {
    totalLinhas,
    respostasSemInscricao,
    inscricoesSemResposta,
    totalInscricoesQueryA: chavesQueryA.size,
    legendaSempreNula,
  };
  await escreverResumo("queryB", resumo);
  return resumo;
}
