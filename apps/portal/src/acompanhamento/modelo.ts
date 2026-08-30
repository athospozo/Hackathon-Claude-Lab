// C-02 — Modelo de exibição da página /acompanhar/:token.
//
// A separação que importa: `EntradaPainel` é o dado cru vindo das trilhas A
// (opções, fila) e B (probabilidade); `PainelAcompanhamento` é o resultado de
// todas as decisões de exibição já tomadas. A tela não decide nada — ela
// imprime. É isso que permite testar as regras sem DOM e trocar a casca de
// render (hoje HTML, amanhã React) sem tocar em nenhuma regra.

import type { Grupamento, Horario, Probabilidade } from "@creche/contracts";

export interface OpcaoEscolhida {
  readonly ordemOpcao: number;
  readonly unidadeId: string;
  readonly nomeUnidade: string | null;
  readonly grupamento: Grupamento;
  readonly horario: Horario;
  /** `null` enquanto a classificação não rodou — não é zero, é desconhecido. */
  readonly posicaoNaFila: { readonly posicao: number; readonly total: number } | null;
  /** `null` quando a trilha B ainda não tem estimativa para esta opção. */
  readonly probabilidade: Probabilidade | null;
}

export interface Convocacao {
  readonly unidadeId: string;
  readonly prazoMatriculaAte: string;
  readonly documentos: readonly string[];
}

export interface EntradaPainel {
  readonly inscricaoId: string;
  readonly ano: number;
  readonly opcoes: readonly OpcaoEscolhida[];
  readonly convocacao: Convocacao | null;
  readonly matriculaEfetivada: boolean;
}

/**
 * Como a chance é mostrada. **Não existe campo numérico aqui, de propósito:** se
 * o modelo não carrega o número, nenhuma tela consegue imprimir "70 %" seco.
 * Faixa e explicação são obrigatórias — é a regra do aceite de C-02 virada em
 * tipo, não em revisão de código.
 */
export interface ChanceExibida {
  readonly rotulo: string;
  readonly faixaTexto: string;
  readonly explicacao: string;
  readonly temBase: boolean;
}

export interface PosicaoExibida {
  readonly conhecida: boolean;
  readonly texto: string;
}

export interface OpcaoExibida {
  readonly ordem: number;
  readonly unidade: string;
  readonly turma: string;
  readonly posicao: PosicaoExibida;
  readonly chance: ChanceExibida;
}

export interface PrazoExibido {
  readonly unidade: string;
  readonly dataTexto: string;
  readonly expirado: boolean;
  readonly documentos: readonly string[];
}

export interface PainelAcompanhamento {
  readonly titulo: string;
  readonly opcoes: readonly OpcaoExibida[];
  readonly prazo: PrazoExibido | null;
  readonly proximosPassos: readonly string[];
  /** Premissa do projeto: os dados são anonimizados. Sempre presente. */
  readonly avisoAnonimizacao: string;
  readonly avisoSemPromessa: string;
}
