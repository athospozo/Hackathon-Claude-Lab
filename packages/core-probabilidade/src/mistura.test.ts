import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { estimarBaseline } from "./baseline.js";
import { misturarComCicloAtual, pesoCicloAtual } from "./mistura.js";

const HISTORICO = estimarBaseline({ opcoesRecebidas: 500, confirmadas: 150 }, { pMicroarea: 0.3, amostraMicroarea: 1000 });

describe("pesoCicloAtual", () => {
  it("n_atual = 0 dá w = 0", () => {
    expect(pesoCicloAtual(0, 50)).toBe(0);
  });

  it("n_atual muito maior que k aproxima w de 1", () => {
    expect(pesoCicloAtual(1_000_000, 50)).toBeGreaterThan(0.999);
  });

  it("n_atual = k dá w = 0,5 exatamente", () => {
    expect(pesoCicloAtual(50, 50)).toBe(0.5);
  });

  it("property: w é monotônico crescente em n_atual e sempre em [0,1]", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 1, max: 1000 }),
        (nA, nB, k) => {
          const [menor, maior] = nA <= nB ? [nA, nB] : [nB, nA];
          const wMenor = pesoCicloAtual(menor, k);
          const wMaior = pesoCicloAtual(maior, k);
          expect(wMenor).toBeGreaterThanOrEqual(0);
          expect(wMaior).toBeLessThanOrEqual(1);
          expect(wMaior).toBeGreaterThanOrEqual(wMenor);
        },
      ),
    );
  });
});

describe("misturarComCicloAtual", () => {
  it("n_atual = 0 devolve w = 0 e baseadoEm HISTORICO (herdado do baseline)", () => {
    const resultado = misturarComCicloAtual(HISTORICO, 0.9, 0, 50);
    expect(resultado.w).toBe(0);
    expect(resultado.p).toBeCloseTo(HISTORICO.p, 10);
    expect(resultado.baseadoEm).toBe("HISTORICO");
  });

  it("n_atual muito grande aproxima p do ciclo atual e marca baseadoEm CICLO_ATUAL", () => {
    const resultado = misturarComCicloAtual(HISTORICO, 0.9, 1_000_000, 50);
    expect(resultado.p).toBeCloseTo(0.9, 2);
    expect(resultado.baseadoEm).toBe("CICLO_ATUAL");
  });

  it("n_atual intermediário produz MISTO", () => {
    const resultado = misturarComCicloAtual(HISTORICO, 0.9, 50, 50);
    expect(resultado.baseadoEm).toBe("MISTO");
  });

  it("baseline SEM_BASE com n_atual = 0 permanece SEM_BASE", () => {
    const semBase = estimarBaseline({ opcoesRecebidas: 0, confirmadas: 0 }, { pMicroarea: 0.3, amostraMicroarea: 1000 });
    const resultado = misturarComCicloAtual(semBase, 0.9, 0, 50);
    expect(resultado.baseadoEm).toBe("SEM_BASE");
  });

  it("as quatro faixas do enum aparecem conforme o esperado", () => {
    const semBase = estimarBaseline({ opcoesRecebidas: 0, confirmadas: 0 }, { pMicroarea: 0.3, amostraMicroarea: 1000 });
    expect(misturarComCicloAtual(semBase, 0.9, 0, 50).baseadoEm).toBe("SEM_BASE");
    expect(misturarComCicloAtual(HISTORICO, 0.9, 0, 50).baseadoEm).toBe("HISTORICO");
    expect(misturarComCicloAtual(HISTORICO, 0.9, 50, 50).baseadoEm).toBe("MISTO");
    expect(misturarComCicloAtual(HISTORICO, 0.9, 1_000_000, 50).baseadoEm).toBe("CICLO_ATUAL");
  });
});
