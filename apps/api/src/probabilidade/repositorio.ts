import type { Grupamento, Horario, UnidadeId } from "@creche/contracts";
import type { ContextoMicroarea } from "@creche/core-probabilidade";

export interface ChaveAgregado {
  ano: number;
  unidadeId: UnidadeId;
  grupamento: Grupamento;
  horario: Horario;
}

export interface AgregadoParaEstimativa {
  opcoesRecebidas: number;
  confirmadas: number;
  notaDeCorte: number | null;
}

/** Porta de leitura dos dados históricos. Implementação real (Postgres) fica para depois de S0-03 virar carga persistida. */
export interface RepositorioProbabilidade {
  buscarAgregado(chave: ChaveAgregado): Promise<AgregadoParaEstimativa | null>;
  buscarContextoMicroarea(unidadeId: UnidadeId): Promise<ContextoMicroarea>;
}
