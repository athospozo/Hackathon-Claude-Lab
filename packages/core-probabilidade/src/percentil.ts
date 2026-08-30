// A pontuação absoluta não é comparável entre anos: a régua de 2024/2025
// soma 100, a de 2021–2023 soma 465 (FATOS-DOS-DADOS.md §3). O que decide a
// chance é a posição relativa do candidato na fila daquela unidade — daí
// normalizar pela soma máxima da régua do próprio ano antes de comparar.

export interface Distribuicao {
  /** Pontuações já normalizadas (pontos / somaMaximaDaRegua) de quem disputou a mesma fila, ordenadas ou não. */
  readonly valoresNormalizadosOrdenados: readonly number[];
}

/**
 * Percentil do candidato na fila (fração da distribuição com pontuação
 * normalizada ≤ a dele). `pontos` e `somaMaximaDaRegua` são sempre do mesmo
 * ano/régua — nunca misture, por isso a validação abaixo.
 */
export function percentilNaFila(pontos: number, somaMaximaDaRegua: number, distribuicao: Distribuicao): number {
  if (somaMaximaDaRegua <= 0) {
    throw new Error("somaMaximaDaRegua deve ser positiva");
  }
  if (pontos > somaMaximaDaRegua) {
    // Sintoma típico de misturar pontuação bruta de anos diferentes (ex.:
    // 237 pontos de uma régua de 2021 que soma 465, contra o máximo 100 de
    // 2025) — pontos nunca deveria exceder o próprio máximo do ano.
    throw new Error(
      `pontuação (${pontos}) maior que a soma máxima da régua (${somaMaximaDaRegua}) — ` +
        "provável comparação entre anos sem normalizar pela régua de cada um",
    );
  }
  if (pontos < 0) {
    throw new Error("pontuação não pode ser negativa");
  }

  const normalizado = pontos / somaMaximaDaRegua;
  const { valoresNormalizadosOrdenados } = distribuicao;
  if (valoresNormalizadosOrdenados.length === 0) return 0;

  let quantosMenoresOuIguais = 0;
  for (const valor of valoresNormalizadosOrdenados) {
    if (valor <= normalizado) quantosMenoresOuIguais += 1;
  }
  return quantosMenoresOuIguais / valoresNormalizadosOrdenados.length;
}

/** Menor pontuação (normalizada) entre as admitidas — nota de corte comparável entre anos. */
export function notaDeCorteNormalizada(
  pontuacoesAdmitidas: readonly { pontos: number; somaMaximaDaRegua: number }[],
): number | null {
  if (pontuacoesAdmitidas.length === 0) return null;
  return Math.min(...pontuacoesAdmitidas.map((p) => p.pontos / p.somaMaximaDaRegua));
}
