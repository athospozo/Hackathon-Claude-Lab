import { readFile } from "node:fs/promises";
import {
  carregarQueryA,
  chaveInscricao,
  iterarQueryA,
  iterarRespostasFiltradas,
  CAMINHOS as CAMINHOS_ETL,
  type LinhaInscricaoOpcao,
} from "@creche/etl";
import { escreverFixture } from "../lib/saida.js";

interface CasoLimite {
  caso: string;
  opcao: LinhaInscricaoOpcao & { grupamentoBruto: string };
  respostas: Array<{ ichPergId: number; resposta: string | null; confirmado: string | null }> | null;
}

async function acharInscricaoSemResposta(): Promise<string> {
  // reusa o índice de chaves que carregarQueryA já grava, para não reler
  // a QueryA inteira só para achar uma inscrição sem resposta.
  const bruto = await readFile(`${CAMINHOS_ETL.saida}queryA.chaves-inscricao.summary.json`, "utf-8");
  const chaves: string[] = JSON.parse(bruto);

  const comResposta = new Set<string>();
  for await (const r of iterarRespostasFiltradas(new Set(chaves))) comResposta.add(r.chave);

  const semResposta = chaves.filter((c) => !comResposta.has(c)).sort();
  const escolhida = semResposta[0];
  if (!escolhida) throw new Error("nenhuma inscrição sem resposta encontrada — inesperado, ver FATOS-DOS-DADOS.md §5.4");
  return escolhida;
}

export async function gerarCasosLimite(): Promise<void> {
  await carregarQueryA();
  const semResposta = await acharInscricaoSemResposta();

  let opcao6: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;
  let cepNulo: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;
  let bairroNulo: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;
  let maternalIICru: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;
  let unidade5Digitos: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;
  let unidade7Digitos: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;
  let opcaoSemResposta: (LinhaInscricaoOpcao & { grupamentoBruto: string }) | null = null;

  for await (const { linha, grupamentoBruto } of iterarQueryA()) {
    const comBruto = { ...linha, grupamentoBruto };
    if (!opcao6 && linha.opcao === 6) opcao6 = comBruto;
    if (!cepNulo && linha.cep === null) cepNulo = comBruto;
    if (!bairroNulo && linha.bairro === null) bairroNulo = comBruto;
    if (!maternalIICru && grupamentoBruto === "Maternal II ") maternalIICru = comBruto;
    if (!unidade5Digitos && linha.unidadeId.length === 5) unidade5Digitos = comBruto;
    if (!unidade7Digitos && linha.unidadeId.length === 7) unidade7Digitos = comBruto;
    if (!opcaoSemResposta && chaveInscricao(linha.prmId, linha.plmId, linha.iplId) === semResposta) {
      opcaoSemResposta = comBruto;
    }
  }

  const brutos: Array<{ caso: string; opcao: CasoLimite["opcao"] | null; respostas: CasoLimite["respostas"] }> = [
    { caso: "OPCAO_6", opcao: opcao6, respostas: null },
    { caso: "CEP_NULO", opcao: cepNulo, respostas: null },
    { caso: "BAIRRO_NULO", opcao: bairroNulo, respostas: null },
    { caso: "MATERNAL_II_CRU", opcao: maternalIICru, respostas: null },
    { caso: "UNIDADE_5_DIGITOS", opcao: unidade5Digitos, respostas: null },
    { caso: "UNIDADE_7_DIGITOS", opcao: unidade7Digitos, respostas: null },
    { caso: "INSCRICAO_SEM_RESPOSTA", opcao: opcaoSemResposta, respostas: [] },
  ];

  const casos: CasoLimite[] = brutos.map((c) => {
    if (c.opcao === null) throw new Error(`caso-limite não encontrado nos dados reais: ${c.caso}`);
    return { caso: c.caso, opcao: c.opcao, respostas: c.respostas };
  });

  await escreverFixture("casos-limite.json", casos);
}
