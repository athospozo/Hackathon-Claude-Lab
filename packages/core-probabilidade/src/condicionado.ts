import { calcularFaixa, type EstimativaBaseline } from "./baseline.js";

// A ordem da opção é o fator mais forte já medido (38,3 % na 1ª → 7,5 % na
// 5ª, FATOS-DOS-DADOS.md §4) e o percentil do candidato na fila da própria
// unidade é a segunda variável — nunca a pontuação absoluta, que não é
// comparável entre anos (B-07). Ambas entram aqui como multiplicadores do
// baseline (B-03), nunca substituindo-o: se a unidade não tem histórico
// suficiente para uma nota de corte, cai para o baseline sem quebrar.

export interface ContextoCondicionado {
  /** Estimativa de B-03 para esta unidade/grupamento/horario — piso e fallback. */
  baseline: EstimativaBaseline;
  /** Percentil histórico (normalizado, B-07) da última criança admitida. `null` sem histórico suficiente. */
  notaDeCorteHistoricaNormalizada: number | null;
  /** Taxa de confirmação medida por ordem da opção (§4) — decrescente por construção dos dados reais. */
  taxaPorOrdemOpcao: ReadonlyMap<number, number>;
}

function fatorOrdem(ordemOpcao: number, taxaPorOrdemOpcao: ReadonlyMap<number, number>): number {
  const valores = [...taxaPorOrdemOpcao.values()];
  if (valores.length === 0) return 1;
  const media = valores.reduce((soma, v) => soma + v, 0) / valores.length;
  const taxaDaOrdem = taxaPorOrdemOpcao.get(ordemOpcao);
  if (taxaDaOrdem === undefined || media === 0) return 1;
  return taxaDaOrdem / media;
}

/** p(vaga | unidade, grupamento, horario, percentil, ordemOpcao) — B-08. */
export function estimarCondicionado(
  percentilCandidato: number,
  ordemOpcao: number,
  contexto: ContextoCondicionado,
): EstimativaBaseline {
  const { baseline, notaDeCorteHistoricaNormalizada, taxaPorOrdemOpcao } = contexto;

  if (baseline.amostra === 0 || notaDeCorteHistoricaNormalizada === null) {
    return baseline;
  }

  const multiplicadorOrdem = fatorOrdem(ordemOpcao, taxaPorOrdemOpcao);
  // (1 + (percentil - 0,5)) varia entre 0,5 e 1,5 — estritamente crescente
  // em percentil, por construção, o que garante a property de B-08 mesmo
  // antes de qualquer calibração fina.
  const multiplicadorPercentil = 1 + (percentilCandidato - 0.5);
  const p = Math.min(1, Math.max(0, baseline.p * multiplicadorOrdem * multiplicadorPercentil));

  const acimaDaNotaDeCorte = percentilCandidato >= notaDeCorteHistoricaNormalizada;

  return {
    p,
    ic80: [Math.min(baseline.ic80[0], p), Math.max(baseline.ic80[1], p)],
    faixa: acimaDaNotaDeCorte ? "ALTA" : calcularFaixa(p, baseline.amostra),
    amostra: baseline.amostra,
    baseadoEm: baseline.baseadoEm,
  };
}
