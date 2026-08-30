// Suavização de Laplace encolhendo para a média da microárea (§4 do
// esboço de projeto). B-03: "o baseline é o que vai a produção; só um
// modelo mais sofisticado o substitui se vencer no teste B-09" — por isso
// esta função não sabe nada de pontuação, ordem de opção ou geolocalização,
// só de frequência histórica. `explicacao` (texto pro cidadão) é adicionado
// depois, por B-04 — separar as duas coisas mantém cada uma testável sozinha.

export type Faixa = "ALTA" | "MEDIA" | "BAIXA" | "INSUFICIENTE";
export type BaseadoEm = "HISTORICO" | "SEM_BASE";

export interface ContextoMicroarea {
  /** Taxa média de confirmação da microárea (ou da CRE, se a microárea faltar — §5.6). */
  pMicroarea: number;
  /** Quantas opções sustentam `pMicroarea`. Não entra na fórmula, é só para diagnóstico/log. */
  amostraMicroarea: number;
}

export interface EstimativaBaseline {
  p: number;
  ic80: [number, number];
  faixa: Faixa;
  amostra: number;
  baseadoEm: BaseadoEm;
}

// Quartis medidos da taxa bruta 2025 entre as 811 unidades com ≥30 opções
// (FATOS-DOS-DADOS.md §4: p25 = 23,5 %, p75 = 49,0 %). Usados como corte de
// faixa porque são a própria distribuição real, não um número arbitrário.
const LIMIAR_BAIXA = 0.235;
const LIMIAR_ALTA = 0.49;

// z da normal padrão para intervalo de 80% bicaudal (10 % em cada cauda).
const Z_80 = 1.2816;

export function calcularFaixa(p: number, amostra: number): Faixa {
  if (amostra === 0) return "INSUFICIENTE";
  if (p < LIMIAR_BAIXA) return "BAIXA";
  if (p >= LIMIAR_ALTA) return "ALTA";
  return "MEDIA";
}

/**
 * p̂ = (confirmadas + α·p_microarea) / (opções + α)
 *
 * Pura: mesma entrada sempre produz a mesma saída, sem relógio nem I/O.
 */
export function estimarBaseline(
  agregado: { readonly opcoesRecebidas: number; readonly confirmadas: number },
  contexto: ContextoMicroarea,
  alpha = 20,
): EstimativaBaseline {
  const { opcoesRecebidas, confirmadas } = agregado;
  const nEfetivo = opcoesRecebidas + alpha;
  const p = (confirmadas + alpha * contexto.pMicroarea) / nEfetivo;

  const erroPadrao = Math.sqrt((p * (1 - p)) / nEfetivo);
  const margem = Z_80 * erroPadrao;
  const ic80: [number, number] = [Math.max(0, p - margem), Math.min(1, p + margem)];

  return {
    p,
    ic80,
    faixa: calcularFaixa(p, opcoesRecebidas),
    amostra: opcoesRecebidas,
    baseadoEm: opcoesRecebidas === 0 ? "SEM_BASE" : "HISTORICO",
  };
}
