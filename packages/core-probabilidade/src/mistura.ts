import type { EstimativaBaseline } from "./baseline.js";

/** Os quatro regimes do contrato `Probabilidade.baseadoEm` — B-03 só produz os dois primeiros. */
export type BaseadoEmCompleto = "HISTORICO" | "MISTO" | "CICLO_ATUAL" | "SEM_BASE";

// Atualização progressiva durante o ciclo (B2): começa 100% histórico e
// migra para o ciclo corrente conforme entram inscrições novas.
// w = n_atual / (n_atual + k) — Bayes empírico simples, mesma família de
// ideia da suavização de Laplace de B-03, só que encolhendo para o ciclo
// atual em vez da microárea.

/**
 * 🟡 B-1 — escolhido com dado (não é decisão de produto, README de execução
 * permite o agente decidir aqui): `k = 5` minimiza o Brier score numa
 * simulação cronológica real do ciclo 2025 (treino 2024), medida por
 * `pnpm -F @creche/core-probabilidade run escolher-k`. Registrado com a
 * métrica em `docs/model-card.md`.
 */
export const K_PADRAO_MISTURA = 5;

/** w cresce de 0 a 1 conforme n_atual cresce; k é o "meio-termo": em n_atual = k, w = 0,5. */
export function pesoCicloAtual(nAtual: number, k: number): number {
  return nAtual / (nAtual + k);
}

function classificarBaseadoEm(historico: EstimativaBaseline, nAtual: number, w: number): BaseadoEmCompleto {
  if (nAtual === 0) return historico.baseadoEm; // SEM_BASE ou HISTORICO, inalterado
  if (w >= 0.99) return "CICLO_ATUAL";
  return "MISTO";
}

export interface EstimativaMista extends Omit<EstimativaBaseline, "baseadoEm"> {
  baseadoEm: BaseadoEmCompleto;
  w: number;
}

/**
 * p = w·p_ciclo_atual + (1−w)·p_historico (B-12). `historico` vem de B-03/B-08
 * — usa o `p` dele mesmo quando `baseadoEm` já é SEM_BASE (nesse caso é a
 * média da microárea, um número válido, só com pouca base).
 */
export function misturarComCicloAtual(
  historico: EstimativaBaseline,
  pCicloAtual: number,
  nAtual: number,
  k: number,
): EstimativaMista {
  const w = pesoCicloAtual(nAtual, k);
  const p = w * pCicloAtual + (1 - w) * historico.p;

  return {
    p,
    ic80: [Math.min(historico.ic80[0], p), Math.max(historico.ic80[1], p)],
    faixa: historico.faixa,
    amostra: historico.amostra + nAtual,
    baseadoEm: classificarBaseadoEm(historico, nAtual, w),
    w,
  };
}
