import { describe, expect, it } from "vitest";
import {
  brierScore,
  curvaCalibracao,
  logLoss,
  separarTreinoTeste,
  vencedorPorBrier,
  type AmostraAvaliacao,
} from "./avaliacao.js";

describe("brierScore", () => {
  it("previsão perfeita dá score 0", () => {
    const amostras: AmostraAvaliacao[] = [
      { p: 1, confirmado: true },
      { p: 0, confirmado: false },
    ];
    expect(brierScore(amostras)).toBe(0);
  });

  it("previsão sempre errada (p invertido) dá score 1", () => {
    const amostras: AmostraAvaliacao[] = [
      { p: 0, confirmado: true },
      { p: 1, confirmado: false },
    ];
    expect(brierScore(amostras)).toBe(1);
  });

  it("p = 0,3 constante com metade confirmada bate a fórmula manual", () => {
    const amostras: AmostraAvaliacao[] = [
      { p: 0.3, confirmado: true },
      { p: 0.3, confirmado: false },
    ];
    // ((0.3-1)^2 + (0.3-0)^2) / 2 = (0.49 + 0.09)/2 = 0.29
    expect(brierScore(amostras)).toBeCloseTo(0.29, 10);
  });

  it("lista vazia devolve NaN, sem lançar", () => {
    expect(Number.isNaN(brierScore([]))).toBe(true);
  });
});

describe("logLoss", () => {
  it("é sempre não negativo e finito, mesmo em p=0 ou p=1 exatos", () => {
    const amostras: AmostraAvaliacao[] = [
      { p: 1, confirmado: true },
      { p: 0, confirmado: false },
    ];
    const resultado = logLoss(amostras);
    expect(resultado).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(resultado)).toBe(true);
  });

  it("penaliza mais forte um erro confiante que um erro cauteloso", () => {
    const erroConfiante = logLoss([{ p: 0.99, confirmado: false }]);
    const erroCauteloso = logLoss([{ p: 0.6, confirmado: false }]);
    expect(erroConfiante).toBeGreaterThan(erroCauteloso);
  });
});

describe("curvaCalibracao", () => {
  it("das opções às quais o sistema deu ~30%, mede quantas de fato foram confirmadas", () => {
    const amostras: AmostraAvaliacao[] = [
      { p: 0.31, confirmado: true },
      { p: 0.32, confirmado: false },
      { p: 0.29, confirmado: false },
    ];
    const curva = curvaCalibracao(amostras, 10);
    const faixaTrinta = curva[3]!; // [0.3, 0.4)
    expect(faixaTrinta.n).toBe(2);
    expect(faixaTrinta.observado).toBeCloseTo(0.5, 5);
  });

  it("faixa sem nenhuma amostra devolve n=0 e médias null, sem lançar", () => {
    const curva = curvaCalibracao([{ p: 0.05, confirmado: true }], 10);
    expect(curva[9]!.n).toBe(0);
    expect(curva[9]!.previstoMedio).toBeNull();
  });
});

describe("vencedorPorBrier", () => {
  it("menor Brier vence", () => {
    expect(vencedorPorBrier(0.2, 0.1)).toBe("CONDICIONADO");
    expect(vencedorPorBrier(0.1, 0.2)).toBe("BASELINE");
  });

  it("empate fica com o baseline", () => {
    expect(vencedorPorBrier(0.15, 0.15)).toBe("BASELINE");
  });
});

describe("separarTreinoTeste", () => {
  it("treina em 2024, testa em 2025, sem sobreposição", () => {
    const opcoes = [{ ano: 2024, id: "a" }, { ano: 2025, id: "b" }, { ano: 2023, id: "c" }];
    const { treino, teste } = separarTreinoTeste(opcoes, 2024, 2025);
    expect(treino).toEqual([{ ano: 2024, id: "a" }]);
    expect(teste).toEqual([{ ano: 2025, id: "b" }]);
  });

  it("nenhum dado do ano de teste entra no treino — teste explícito de vazamento temporal", () => {
    const opcoes = [{ ano: 2024, id: "a" }, { ano: 2025, id: "b" }];
    const { treino } = separarTreinoTeste(opcoes, 2024, 2025);
    expect(treino.some((o) => o.ano === 2025)).toBe(false);
  });
});
