import type { PedidoProbabilidade, Probabilidade } from "@creche/contracts";
import { estimarBaseline, gerarExplicacao, type EstimativaBaseline } from "@creche/core-probabilidade";
import { criarCacheEmMemoria, type CacheProbabilidade } from "./cache.js";
import type { ChaveAgregado, RepositorioProbabilidade } from "./repositorio.js";

export interface ServicoProbabilidade {
  calcular(pedidos: readonly PedidoProbabilidade[]): Promise<Probabilidade[]>;
}

export interface ResultadoHistorico {
  estimativa: EstimativaBaseline;
  confirmadas: number;
  notaDeCorte: number | null;
}

function chaveDoPedido(pedido: PedidoProbabilidade): ChaveAgregado {
  return { ano: pedido.ano, unidadeId: pedido.unidadeId, grupamento: pedido.grupamento, horario: pedido.horario };
}

function chaveCacheString(chave: ChaveAgregado): string {
  return `${chave.ano}|${chave.unidadeId}|${chave.grupamento}|${chave.horario}`;
}

export function criarServicoProbabilidade(
  repositorio: RepositorioProbabilidade,
  cache: CacheProbabilidade<ResultadoHistorico> = criarCacheEmMemoria<ResultadoHistorico>(15 * 60 * 1000),
  relogio: () => Date = () => new Date(),
): ServicoProbabilidade {
  async function buscarHistorico(chave: ChaveAgregado): Promise<ResultadoHistorico> {
    const cacheado = cache.obter(chave);
    if (cacheado) return cacheado;

    const [agregado, contexto] = await Promise.all([
      repositorio.buscarAgregado(chave),
      repositorio.buscarContextoMicroarea(chave.unidadeId),
    ]);
    const base = agregado ?? { opcoesRecebidas: 0, confirmadas: 0, notaDeCorte: null };
    const resultado: ResultadoHistorico = {
      estimativa: estimarBaseline(base, contexto),
      confirmadas: base.confirmadas,
      notaDeCorte: base.notaDeCorte,
    };
    cache.definir(chave, resultado);
    return resultado;
  }

  return {
    async calcular(pedidos) {
      // Deduplica por (ano, unidadeId, grupamento, horario) antes de tocar o
      // repositório: um lote de 6 opções que repete unidade/grupamento/horario
      // (duas opções da mesma família num raio pequeno de creches, ou dois
      // candidatos na mesma consulta) faz uma só leitura, não seis.
      const chavesUnicas = new Map<string, ChaveAgregado>();
      for (const pedido of pedidos) {
        const chave = chaveDoPedido(pedido);
        chavesUnicas.set(chaveCacheString(chave), chave);
      }

      const resultadosPorChave = new Map<string, ResultadoHistorico>();
      await Promise.all(
        [...chavesUnicas.entries()].map(async ([chaveStr, chave]) => {
          resultadosPorChave.set(chaveStr, await buscarHistorico(chave));
        }),
      );

      const calculadoEm = relogio().toISOString();
      return pedidos.map((pedido) => {
        const { estimativa, confirmadas, notaDeCorte } = resultadosPorChave.get(
          chaveCacheString(chaveDoPedido(pedido)),
        )!;
        const explicacao = gerarExplicacao({
          ano: pedido.ano,
          grupamento: pedido.grupamento,
          horario: pedido.horario,
          opcoesRecebidas: estimativa.amostra,
          confirmadas,
          notaDeCorte,
          pontuacaoCandidato: pedido.pontuacaoTotal,
        });

        const probabilidade: Probabilidade = {
          p: estimativa.p,
          ic80: estimativa.ic80,
          faixa: estimativa.faixa,
          amostra: estimativa.amostra,
          baseadoEm: estimativa.baseadoEm,
          distanciaKm: null, // geolocalização é B-10, ainda não existe
          enderecoMaisProximoId: null,
          explicacao,
          calculadoEm,
        };
        return probabilidade;
      });
    },
  };
}
