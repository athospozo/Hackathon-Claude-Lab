import type { EstimativaMista } from "@creche/core-probabilidade";

export interface EstadoProbabilidade {
  readonly porChave: ReadonlyMap<string, EstimativaMista>;
  readonly versao: number;
  readonly atualizadoEm: string;
}

export function estadoVazio(): EstadoProbabilidade {
  return { porChave: new Map(), versao: 0, atualizadoEm: new Date(0).toISOString() };
}

/**
 * Troca de estado sempre atômica: quem lê nunca vê um Map pela metade —
 * `publicar` só substitui a referência depois que o novo Map inteiro já
 * está montado (B-13: "recálculo concorrente com leitura nunca serve
 * estado parcial"). Não precisa de lock: reassignment de referência em JS
 * de thread única já é a operação atômica que isso exige.
 */
export interface ArmazenamentoEstado {
  ler(): EstadoProbabilidade;
  publicar(novoEstado: EstadoProbabilidade): void;
}

export function criarArmazenamentoEmMemoria(inicial: EstadoProbabilidade = estadoVazio()): ArmazenamentoEstado {
  let estadoAtual = inicial;
  return {
    ler: () => estadoAtual,
    publicar: (novoEstado) => {
      estadoAtual = novoEstado;
    },
  };
}
