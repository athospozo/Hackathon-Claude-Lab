// Fake das trilhas A e B para C-02, alimentado por `packages/fixtures`.
//
// C não pode esperar A-02 nem B-03 para ter tela. Este é o dublê que permite
// isso: lê as fixtures determinísticas de S0-04 e devolve uma `EntradaPainel`
// completa. Quando A e B publicarem seus adaptadores reais, eles substituem
// `FonteAcompanhamento` sem que nada em `painel.ts` mude.
//
// É dublê de teste, então aqui há I/O — as regras continuam puras em `painel.ts`.

import { readFile } from "node:fs/promises";
import { Grupamento, Horario, Probabilidade } from "@creche/contracts";
import { CAMINHOS_FIXTURES } from "@creche/fixtures";
import type { EntradaPainel, OpcaoEscolhida } from "./modelo.js";

interface InscricaoFixture {
  inscricaoId: string;
  ano: number;
  opcoes: Array<{
    ordemOpcao: number;
    unidadeId: string;
    grupamento: string;
    horario: string;
    situacao: string;
  }>;
}

interface UnidadeFixture {
  unidadeId: string;
  denominacao: string;
}

interface ItemFilaFixture {
  inscricaoId: string;
  unidadeId: string;
  grupamento: string;
  horario: string;
  posicao: number;
}

export interface FonteAcompanhamento {
  readonly inscricoesDisponiveis: readonly string[];
  entradaPara(inscricaoId: string, agora: Date): EntradaPainel | null;
}

function chaveTurma(unidadeId: string, grupamento: string, horario: string): string {
  return `${unidadeId}|${grupamento}|${horario}`;
}

async function lerJson<T>(caminho: string): Promise<T> {
  return JSON.parse(await readFile(caminho, "utf-8")) as T;
}

/**
 * Probabilidade determinística derivada da posição na fila. Não é modelo: é
 * dublê. A posição 1 de 10 vira chance alta, a última vira baixa, e a ausência
 * de posição vira `SEM_BASE` — que é exatamente o caso que a tela mais precisa
 * saber mostrar sem falar "0 %".
 */
function probabilidadeFake(
  posicao: number | null,
  total: number,
  agora: Date,
): Probabilidade {
  if (posicao === null || total === 0) {
    return Probabilidade.parse({
      p: 0,
      ic80: [0, 0],
      faixa: "INSUFICIENTE",
      amostra: 0,
      baseadoEm: "SEM_BASE",
      distanciaKm: null,
      enderecoMaisProximoId: null,
      explicacao: "",
      calculadoEm: agora.toISOString(),
    });
  }
  const p = Math.max(0.02, 1 - (posicao - 1) / total);
  const faixa = p >= 0.66 ? "ALTA" : p >= 0.33 ? "MEDIA" : "BAIXA";
  return Probabilidade.parse({
    p,
    ic80: [Math.max(0, p - 0.1), Math.min(1, p + 0.1)],
    faixa,
    amostra: 40,
    baseadoEm: "HISTORICO",
    distanciaKm: null,
    enderecoMaisProximoId: null,
    explicacao:
      "Esta estimativa vem de quantas famílias em situação parecida conseguiram vaga nesta creche nos anos anteriores.",
    calculadoEm: agora.toISOString(),
  });
}

export async function criarFonteDeFixtures(): Promise<FonteAcompanhamento> {
  const [inscricoes, unidades, fila] = await Promise.all([
    lerJson<InscricaoFixture[]>(CAMINHOS_FIXTURES.inscricoes2025),
    lerJson<UnidadeFixture[]>(CAMINHOS_FIXTURES.unidadesComGeo),
    lerJson<ItemFilaFixture[]>(CAMINHOS_FIXTURES.filaClassificada),
  ]);

  const porInscricao = new Map(inscricoes.map((i) => [i.inscricaoId, i]));
  const nomeUnidade = new Map(unidades.map((u) => [u.unidadeId, u.denominacao]));

  const posicaoPorCandidato = new Map<string, number>();
  const totalPorTurma = new Map<string, number>();
  for (const item of fila) {
    const turma = chaveTurma(item.unidadeId, item.grupamento, item.horario);
    posicaoPorCandidato.set(`${item.inscricaoId}|${turma}`, item.posicao);
    totalPorTurma.set(turma, (totalPorTurma.get(turma) ?? 0) + 1);
  }

  return {
    inscricoesDisponiveis: inscricoes.map((i) => i.inscricaoId),

    entradaPara(inscricaoId, agora) {
      const inscricao = porInscricao.get(inscricaoId);
      if (inscricao === undefined) return null;

      const opcoes: OpcaoEscolhida[] = inscricao.opcoes.map((o) => {
        const turma = chaveTurma(o.unidadeId, o.grupamento, o.horario);
        const total = totalPorTurma.get(turma) ?? 0;
        const posicao = posicaoPorCandidato.get(`${inscricaoId}|${turma}`) ?? null;
        return {
          ordemOpcao: o.ordemOpcao,
          unidadeId: o.unidadeId,
          nomeUnidade: nomeUnidade.get(o.unidadeId) ?? null,
          // Validado contra o contrato, não convertido com `as`: se a fixture
          // divergir do enum canônico, o teste falha aqui e não na tela.
          grupamento: Grupamento.parse(o.grupamento),
          horario: Horario.parse(o.horario),
          posicaoNaFila: posicao === null ? null : { posicao, total },
          probabilidade: probabilidadeFake(posicao, total, agora),
        };
      });

      return {
        inscricaoId: inscricao.inscricaoId,
        ano: inscricao.ano,
        opcoes,
        // Convocação e matrícula são da trilha D. Este fake não inventa nenhuma
        // das duas — em especial, **não** traduz `situacao` do histórico para
        // "matriculado": essa é a 🟡 D-5, decisão pendente da SME. Os testes que
        // precisam desses estados os declaram explicitamente.
        convocacao: null,
        matriculaEfetivada: false,
      };
    },
  };
}
