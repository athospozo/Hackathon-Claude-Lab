// B-09: teste de guarda entre o baseline (B-03) e o estimador condicionado
// (B-08). "Se o condicionado perder, o baseline fica em produção e isso é
// um resultado válido" (docs/adr/0003) — estas funções só medem; a decisão
// de promover ou não mora em quem chama (`avaliar.ts`).

export interface AmostraAvaliacao {
  readonly p: number;
  readonly confirmado: boolean;
}

export function brierScore(amostras: readonly AmostraAvaliacao[]): number {
  if (amostras.length === 0) return NaN;
  const soma = amostras.reduce((s, a) => s + (a.p - (a.confirmado ? 1 : 0)) ** 2, 0);
  return soma / amostras.length;
}

export function logLoss(amostras: readonly AmostraAvaliacao[], epsilon = 1e-9): number {
  if (amostras.length === 0) return NaN;
  const soma = amostras.reduce((s, a) => {
    const p = Math.min(1 - epsilon, Math.max(epsilon, a.p));
    const y = a.confirmado ? 1 : 0;
    return s - (y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }, 0);
  return soma / amostras.length;
}

export interface FaixaCalibracao {
  faixaMin: number;
  faixaMax: number;
  previstoMedio: number | null;
  observado: number | null;
  n: number;
}

/** 10 faixas por padrão: das opções às quais o sistema deu ~30%, quantas de fato foram confirmadas. */
export function curvaCalibracao(amostras: readonly AmostraAvaliacao[], numeroFaixas = 10): FaixaCalibracao[] {
  const faixas: { previstos: number[]; observados: number[] }[] = Array.from({ length: numeroFaixas }, () => ({
    previstos: [],
    observados: [],
  }));
  for (const amostra of amostras) {
    const indice = Math.min(numeroFaixas - 1, Math.floor(amostra.p * numeroFaixas));
    faixas[indice]!.previstos.push(amostra.p);
    faixas[indice]!.observados.push(amostra.confirmado ? 1 : 0);
  }
  const media = (valores: number[]): number | null =>
    valores.length === 0 ? null : valores.reduce((s, v) => s + v, 0) / valores.length;

  return faixas.map((faixa, i) => ({
    faixaMin: i / numeroFaixas,
    faixaMax: (i + 1) / numeroFaixas,
    previstoMedio: media(faixa.previstos),
    observado: media(faixa.observados),
    n: faixa.previstos.length,
  }));
}

export type Vencedor = "BASELINE" | "CONDICIONADO";

/** Menor Brier score vence. Empate fica com o baseline — a regra invíolável #6 exige vitória clara, não ruído. */
export function vencedorPorBrier(brierBaseline: number, brierCondicionado: number): Vencedor {
  return brierCondicionado < brierBaseline ? "CONDICIONADO" : "BASELINE";
}

export interface OpcaoComAno {
  readonly ano: number;
}

/** Separação temporal honesta: treina no ano anterior, testa no ano seguinte — nunca aleatória. */
export function separarTreinoTeste<T extends OpcaoComAno>(
  opcoes: readonly T[],
  anoTreino: number,
  anoTeste: number,
): { treino: T[]; teste: T[] } {
  return {
    treino: opcoes.filter((o) => o.ano === anoTreino),
    teste: opcoes.filter((o) => o.ano === anoTeste),
  };
}
