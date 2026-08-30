import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { estimarBaseline } from "./baseline.js";
import { estimarCondicionado, type ContextoCondicionado } from "./condicionado.js";

const TAXA_MEDIDA_POR_ORDEM = new Map([
  [1, 0.383],
  [2, 0.161],
  [3, 0.111],
  [4, 0.084],
  [5, 0.075],
]);

function contexto(parcial: Partial<ContextoCondicionado> = {}): ContextoCondicionado {
  return {
    baseline: estimarBaseline({ opcoesRecebidas: 500, confirmadas: 150 }, { pMicroarea: 0.3, amostraMicroarea: 1000 }),
    notaDeCorteHistoricaNormalizada: 0.5,
    taxaPorOrdemOpcao: TAXA_MEDIDA_POR_ORDEM,
    ...parcial,
  };
}

describe("estimarCondicionado", () => {
  it("mantendo tudo constante, ordemOpcao = 1 dá p maior que ordemOpcao = 5", () => {
    const ctx = contexto();
    const p1 = estimarCondicionado(0.6, 1, ctx).p;
    const p5 = estimarCondicionado(0.6, 5, ctx).p;
    expect(p1).toBeGreaterThan(p5);
  });

  it("candidato acima da nota de corte histórica recebe faixa ALTA", () => {
    const resultado = estimarCondicionado(0.8, 1, contexto({ notaDeCorteHistoricaNormalizada: 0.5 }));
    expect(resultado.faixa).toBe("ALTA");
  });

  it("candidato abaixo da nota de corte não é automaticamente ALTA", () => {
    const resultado = estimarCondicionado(0.1, 5, contexto({ notaDeCorteHistoricaNormalizada: 0.5 }));
    expect(resultado.faixa).not.toBe("ALTA");
  });

  it("unidade com histórico insuficiente (amostra 0) cai para o baseline, sem quebrar", () => {
    const baseline = estimarBaseline({ opcoesRecebidas: 0, confirmadas: 0 }, { pMicroarea: 0.3, amostraMicroarea: 1000 });
    const resultado = estimarCondicionado(0.9, 1, contexto({ baseline, notaDeCorteHistoricaNormalizada: null }));
    expect(resultado).toEqual(baseline);
  });

  it("sem nota de corte histórica (mesmo com amostra > 0) cai para o baseline", () => {
    const ctx = contexto({ notaDeCorteHistoricaNormalizada: null });
    const resultado = estimarCondicionado(0.9, 1, ctx);
    expect(resultado).toEqual(ctx.baseline);
  });

  it("property: p é monotônico não decrescente em percentil", () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: Math.fround(1), noNaN: true }),
        fc.float({ min: 0, max: Math.fround(1), noNaN: true }),
        fc.integer({ min: 1, max: 5 }),
        (percentilA, percentilB, ordemOpcao) => {
          const ctx = contexto();
          const [menor, maior] = percentilA <= percentilB ? [percentilA, percentilB] : [percentilB, percentilA];
          const pMenor = estimarCondicionado(menor, ordemOpcao, ctx).p;
          const pMaior = estimarCondicionado(maior, ordemOpcao, ctx).p;
          expect(pMaior).toBeGreaterThanOrEqual(pMenor);
        },
      ),
    );
  });

  it("property: p é monotônico não crescente em ordemOpcao (mapa de taxas decrescente por construção)", () => {
    fc.assert(
      fc.property(
        fc.float({ min: 0, max: Math.fround(1), noNaN: true }),
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 1, max: 5 }),
        (percentil, ordemA, ordemB) => {
          const ctx = contexto();
          const [menor, maior] = ordemA <= ordemB ? [ordemA, ordemB] : [ordemB, ordemA];
          const pOrdemMenor = estimarCondicionado(percentil, menor, ctx).p;
          const pOrdemMaior = estimarCondicionado(percentil, maior, ctx).p;
          expect(pOrdemMenor).toBeGreaterThanOrEqual(pOrdemMaior);
        },
      ),
    );
  });
});
