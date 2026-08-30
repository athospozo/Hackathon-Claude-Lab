import {
  chaveInscricao,
  iterarQueryA,
  iterarRespostasFiltradas,
  type LinhaInscricaoOpcao,
  type RespostaBruta,
} from "@creche/etl";
import { amostrarDeterministico } from "../seed.js";
import { escreverFixture } from "../lib/saida.js";

export interface InscricaoFixture {
  inscricaoId: string;
  ano: number;
  opcoes: Array<{
    ordemOpcao: number;
    unidadeId: string;
    grupamento: string;
    horario: string;
    situacao: string;
  }>;
  respostas: Array<{ ichPergId: number; resposta: string | null; confirmado: string | null }>;
}

/**
 * 500 inscrições de um ano, com todas as opções e todas as respostas — a
 * amostra que desbloqueia A-04/A-06/B-09 sem esperar o ETL completo em cada
 * teste. Duas passagens em stream (QueryA filtrando o ano, QueryB filtrando
 * só as 500 chaves escolhidas) — nunca materializa as bases inteiras.
 */
export async function gerarInscricoesDoAno(ano: number, arquivo: string): Promise<void> {
  const opcoesPorChave = new Map<string, LinhaInscricaoOpcao[]>();

  for await (const { linha } of iterarQueryA()) {
    if (linha.ano !== ano) continue;
    const chave = chaveInscricao(linha.prmId, linha.plmId, linha.iplId);
    const lista = opcoesPorChave.get(chave);
    if (lista) lista.push(linha);
    else opcoesPorChave.set(chave, [linha]);
  }

  const chavesEscolhidas = amostrarDeterministico([...opcoesPorChave.keys()], 500, (c) => c);
  const conjuntoEscolhidas = new Set(chavesEscolhidas);

  const respostasPorChave = new Map<string, RespostaBruta[]>();
  for await (const r of iterarRespostasFiltradas(conjuntoEscolhidas)) {
    const lista = respostasPorChave.get(r.chave);
    if (lista) lista.push(r);
    else respostasPorChave.set(r.chave, [r]);
  }

  const inscricoes: InscricaoFixture[] = chavesEscolhidas.map((chave) => {
    const opcoes = opcoesPorChave.get(chave) ?? [];
    const respostas = respostasPorChave.get(chave) ?? [];
    return {
      inscricaoId: chave,
      ano,
      opcoes: [...opcoes]
        .sort((a, b) => a.opcao - b.opcao)
        .map((o) => ({
          ordemOpcao: o.opcao,
          unidadeId: o.unidadeId,
          grupamento: o.grupamento,
          horario: o.horario,
          situacao: o.situacao,
        })),
      respostas: respostas
        .map((r) => ({ ichPergId: r.ichPergId, resposta: r.resposta, confirmado: r.confirmado }))
        .sort((a, b) => a.ichPergId - b.ichPergId),
    };
  });

  await escreverFixture(arquivo, inscricoes);
}
