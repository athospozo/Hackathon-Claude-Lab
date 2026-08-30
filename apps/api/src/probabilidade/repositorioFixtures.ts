import { readFileSync } from "node:fs";
import type { Grupamento, Horario, UnidadeId } from "@creche/contracts";
import { agregarHistorico, type OpcaoHistorica } from "@creche/core-probabilidade";
import { CAMINHOS_FIXTURES } from "@creche/fixtures";
import type { AgregadoParaEstimativa, ChaveAgregado, RepositorioProbabilidade } from "./repositorio.js";

interface InscricaoFixture {
  ano: number;
  opcoes: {
    ordemOpcao: number;
    unidadeId: string;
    grupamento: string;
    horario: string;
    situacao: string;
  }[];
}

function carregarOpcoes(caminho: string): OpcaoHistorica[] {
  const inscricoes: InscricaoFixture[] = JSON.parse(readFileSync(caminho, "utf-8"));
  return inscricoes.flatMap((inscricao) =>
    inscricao.opcoes.map((opcao) => ({
      ano: inscricao.ano,
      unidadeId: opcao.unidadeId as UnidadeId,
      grupamento: opcao.grupamento as Grupamento,
      horario: opcao.horario as Horario,
      ordemOpcao: opcao.ordemOpcao,
      situacao: opcao.situacao as OpcaoHistorica["situacao"],
    })),
  );
}

function chaveTexto(chave: Pick<ChaveAgregado, "ano" | "unidadeId" | "grupamento" | "horario">): string {
  return `${chave.ano}|${chave.unidadeId}|${chave.grupamento}|${chave.horario}`;
}

/**
 * Repositório de desenvolvimento: agrega a amostra determinística de
 * `@creche/fixtures` (500 inscrições de 2025 + 2024), não o histórico
 * completo. Serve para a API subir e responder algo real sem banco — troque
 * por uma implementação sobre Postgres quando a carga de S0-03 for
 * persistida (ver docs/adr). `pMicroarea` aqui é a média global da amostra;
 * o valor por microárea de fato é tarefa de B-14, ainda não feita.
 */
export function criarRepositorioFixtures(): RepositorioProbabilidade {
  const opcoes = [
    ...carregarOpcoes(CAMINHOS_FIXTURES.inscricoes2025),
    ...carregarOpcoes(CAMINHOS_FIXTURES.inscricoes2024),
  ];
  const agregados = agregarHistorico(opcoes);
  const porChave = new Map(agregados.map((a) => [chaveTexto(a), a]));

  const totalOpcoes = agregados.reduce((soma, a) => soma + a.opcoesRecebidas, 0);
  const totalConfirmadas = agregados.reduce((soma, a) => soma + a.confirmadas, 0);
  const pMicroareaGlobal = totalOpcoes > 0 ? totalConfirmadas / totalOpcoes : 0;

  return {
    async buscarAgregado(chave: ChaveAgregado): Promise<AgregadoParaEstimativa | null> {
      const agregado = porChave.get(chaveTexto(chave));
      if (!agregado) return null;
      return {
        opcoesRecebidas: agregado.opcoesRecebidas,
        confirmadas: agregado.confirmadas,
        notaDeCorte: agregado.notaDeCorte,
      };
    },
    async buscarContextoMicroarea() {
      return { pMicroarea: pMicroareaGlobal, amostraMicroarea: totalOpcoes };
    },
  };
}
