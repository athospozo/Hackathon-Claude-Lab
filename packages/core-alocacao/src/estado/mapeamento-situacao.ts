// 🟡 D-5 — a semântica oficial dos 8 valores de `situacao` do histórico
// ainda não foi confirmada pela SME. O mapeamento vive em DADO
// (mapeamento-situacao.json), nunca em código: trocar o arquivo muda o
// resultado sem recompilar, e toda tela que use isto precisa carimbar
// "interpretação não validada".

import mapeamentoRaw from "./mapeamento-situacao.json" with { type: "json" };
import type { EstadoOpcao } from "@creche/contracts";

export interface LinhaMapeamentoSituacao {
  situacaoHistorica: string;
  estadoOpcaoProposto: EstadoOpcao;
  confianca: "alta" | "baixa";
  nota: string;
}

const MAPEAMENTO = mapeamentoRaw as LinhaMapeamentoSituacao[];

export interface ResultadoMapeamento {
  estadoOpcaoProposto: EstadoOpcao;
  confianca: "alta" | "baixa";
  nota: string;
  interpretacaoValidada: false;
}

/** Mapeia um valor cru de `situacao` (ex.: "Cancelado na confirmacao") para o EstadoOpcao proposto. */
export function mapearSituacaoHistorica(situacaoHistorica: string): ResultadoMapeamento | null {
  const linha = MAPEAMENTO.find((l) => l.situacaoHistorica === situacaoHistorica);
  if (!linha) return null;
  return {
    estadoOpcaoProposto: linha.estadoOpcaoProposto,
    confianca: linha.confianca,
    nota: linha.nota,
    interpretacaoValidada: false,
  };
}

export function situacoesHistoricasConhecidas(): readonly string[] {
  return MAPEAMENTO.map((l) => l.situacaoHistorica);
}
