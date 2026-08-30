// D-01 — Máquina de estados da vaga e da inscrição.
//
// Regra que este arquivo existe para proteger: RECUSA é da vaga (a família
// disse não para uma unidade; as outras opções continuam vivas);
// DESISTÊNCIA é do processo (a família saiu; todas as opções morrem juntas).
// Confundir os dois infla a evasão no painel de gestão e/ou gera convocação
// para quem não existe mais.
//
// Transições como DADO (array), nunca como switch — é o que a trilha-D.md
// exige explicitamente, para a tabela poder crescer sem tocar em lógica.

import { EstadoInscricao, EstadoOpcao } from "@creche/contracts";

export interface Autor {
  tipo: "SISTEMA" | "UNIDADE" | "SRE";
  id: string;
}

export interface TransicaoRegistrada {
  de: EstadoOpcao;
  para: EstadoOpcao;
  autor: Autor;
  motivo: string;
  quando: string; // ISO — vem de fora, nunca Date.now() interno
}

interface ParTransicao {
  de: EstadoOpcao;
  para: EstadoOpcao;
}

// Espelha o diagrama do D-01: CLASSIFICADA é o único estado com mais de uma
// saída "de origem"; RECUSADA_PELO_RESPONSAVEL, PRETERIDA, MATRICULADA,
// ENCERRADA_SEM_VAGA e REMANEJADA são terminais para aquele registro de opção
// (remanejar cria um novo registro no destino — D-14).
export const TRANSICOES_OPCAO: readonly ParTransicao[] = [
  { de: "CLASSIFICADA", para: "ALOCADA_AGUARDANDO_RESPONSAVEL" },
  { de: "CLASSIFICADA", para: "PRETERIDA" },
  { de: "CLASSIFICADA", para: "ENCERRADA_SEM_VAGA" },
  { de: "CLASSIFICADA", para: "REMANEJADA" },
  { de: "ALOCADA_AGUARDANDO_RESPONSAVEL", para: "MATRICULADA" },
  { de: "ALOCADA_AGUARDANDO_RESPONSAVEL", para: "RECUSADA_PELO_RESPONSAVEL" },
  { de: "ALOCADA_AGUARDANDO_RESPONSAVEL", para: "PRAZO_EXPIRADO" },
  { de: "ALOCADA_AGUARDANDO_RESPONSAVEL", para: "REMANEJADA" },
  { de: "PRAZO_EXPIRADO", para: "CLASSIFICADA" },
];

const TERMINAIS: ReadonlySet<EstadoOpcao> = new Set([
  "MATRICULADA",
  "RECUSADA_PELO_RESPONSAVEL",
  "PRETERIDA",
  "ENCERRADA_SEM_VAGA",
  "REMANEJADA",
]);

export function podeTransicionarOpcao(de: EstadoOpcao, para: EstadoOpcao): boolean {
  return TRANSICOES_OPCAO.some((t) => t.de === de && t.para === para);
}

export class TransicaoInvalidaError extends Error {
  constructor(
    public readonly de: EstadoOpcao,
    public readonly para: EstadoOpcao,
  ) {
    super(`Transição inválida: ${de} → ${para}`);
    this.name = "TransicaoInvalidaError";
  }
}

/** Transiciona uma opção, registrando quem/quando/por quê. Lança se a transição não existir na tabela. */
export function transicionarOpcao(
  de: EstadoOpcao,
  para: EstadoOpcao,
  autor: Autor,
  motivo: string,
  quando: string,
): TransicaoRegistrada {
  if (!podeTransicionarOpcao(de, para)) throw new TransicaoInvalidaError(de, para);
  return { de, para, autor, motivo, quando };
}

export function estadoOpcaoETerminal(estado: EstadoOpcao): boolean {
  return TERMINAIS.has(estado);
}

export interface OpcaoComEstado {
  id: string;
  inscricaoId: string;
  estado: EstadoOpcao;
  posicaoNaFila: number | null;
}

/**
 * Recusa da vaga (D-05): a pergunta discriminadora já foi respondida antes
 * de chamar isto. `continuarNaFila = true` → recusa; `= false` → desistência
 * do processo inteiro (todas as opções da inscrição são encerradas).
 */
export function aplicarRecusa(
  opcoes: readonly OpcaoComEstado[],
  opcaoId: string,
  continuarNaFila: boolean,
  autor: Autor,
  quando: string,
): { opcoes: OpcaoComEstado[]; estadoInscricao: EstadoInscricao } {
  const alvo = opcoes.find((o) => o.id === opcaoId);
  if (!alvo) throw new Error(`opção ${opcaoId} não encontrada`);
  transicionarOpcao(
    alvo.estado,
    "RECUSADA_PELO_RESPONSAVEL",
    autor,
    continuarNaFila ? "recusa da vaga" : "recusa com desistência do processo",
    quando,
  );

  if (continuarNaFila) {
    // Recusa é da VAGA — as outras opções da mesma inscrição não são tocadas.
    return {
      opcoes: opcoes.map((o) =>
        o.id === opcaoId ? { ...o, estado: "RECUSADA_PELO_RESPONSAVEL" } : o,
      ),
      estadoInscricao: "ATIVA",
    };
  }

  // Desistência é do PROCESSO — todas as opções da inscrição encerram juntas,
  // em uma única "transação" (aqui, uma única transformação pura do array).
  return {
    opcoes: opcoes.map((o) => {
      if (o.inscricaoId !== alvo.inscricaoId) return o;
      if (o.id === opcaoId) return { ...o, estado: "RECUSADA_PELO_RESPONSAVEL" };
      if (estadoOpcaoETerminal(o.estado)) return o;
      return { ...o, estado: "ENCERRADA_SEM_VAGA" };
    }),
    estadoInscricao: "DESISTENCIA",
  };
}

/** Registra desistência direta do processo (sem recusa prévia) — mesmo efeito de fechamento em lote. */
export function aplicarDesistencia(
  opcoes: readonly OpcaoComEstado[],
  inscricaoId: string,
): OpcaoComEstado[] {
  return opcoes.map((o) => {
    if (o.inscricaoId !== inscricaoId || estadoOpcaoETerminal(o.estado)) return o;
    return { ...o, estado: "ENCERRADA_SEM_VAGA" };
  });
}

/**
 * Matrícula efetivada (D-01): a opção matriculada vira MATRICULADA; as
 * demais opções ATIVAS da mesma inscrição — em qualquer unidade — viram
 * PRETERIDA, nunca RECUSADA (a família não recusou nada, só já resolveu
 * noutro lugar).
 */
export function aplicarMatricula(
  opcoes: readonly OpcaoComEstado[],
  opcaoMatriculadaId: string,
): { opcoes: OpcaoComEstado[]; estadoInscricao: EstadoInscricao } {
  const alvo = opcoes.find((o) => o.id === opcaoMatriculadaId);
  if (!alvo) throw new Error(`opção ${opcaoMatriculadaId} não encontrada`);
  return {
    opcoes: opcoes.map((o) => {
      if (o.id === opcaoMatriculadaId) return { ...o, estado: "MATRICULADA" };
      if (o.inscricaoId !== alvo.inscricaoId || estadoOpcaoETerminal(o.estado)) return o;
      return { ...o, estado: "PRETERIDA" };
    }),
    estadoInscricao: "MATRICULADA",
  };
}

/** Prazo expirado (evento de A-12): a opção volta a CLASSIFICADA com a posição ORIGINAL preservada. */
export function aplicarPrazoExpirado(opcao: OpcaoComEstado): OpcaoComEstado {
  if (opcao.posicaoNaFila === null) {
    throw new Error("prazo expirado exige posição original preservada — nenhuma foi informada");
  }
  return { ...opcao, estado: "CLASSIFICADA" };
}
