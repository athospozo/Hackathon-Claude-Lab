import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { estimarBaseline, type ContextoMicroarea } from "./baseline.js";

const contexto: ContextoMicroarea = { pMicroarea: 0.3, amostraMicroarea: 500 };

describe("estimarBaseline", () => {
  it("unidade com amostra grande fica próxima da taxa bruta (diferença < 1pp)", () => {
    const resultado = estimarBaseline({ opcoesRecebidas: 1000, confirmadas: 350 }, contexto);
    expect(Math.abs(resultado.p - 0.35) * 100).toBeLessThan(1);
  });

  it("unidade com zero histórico devolve p da microárea, amostra 0, baseadoEm SEM_BASE, faixa INSUFICIENTE", () => {
    const resultado = estimarBaseline({ opcoesRecebidas: 0, confirmadas: 0 }, contexto);
    expect(resultado.p).toBeCloseTo(contexto.pMicroarea, 10);
    expect(resultado.amostra).toBe(0);
    expect(resultado.baseadoEm).toBe("SEM_BASE");
    expect(resultado.faixa).toBe("INSUFICIENTE");
  });

  it("unidade com 1 opção e 1 confirmação não devolve p = 1.0", () => {
    const resultado = estimarBaseline({ opcoesRecebidas: 1, confirmadas: 1 }, contexto);
    expect(resultado.p).toBeLessThan(1);
  });

  it("unidade com 1 opção e 0 confirmação não devolve p = 0.0", () => {
    const resultado = estimarBaseline({ opcoesRecebidas: 1, confirmadas: 0 }, contexto);
    expect(resultado.p).toBeGreaterThan(0);
  });

  it("property: p está em [0,1] e ic80 contém p, para qualquer entrada válida", () => {
    fc.assert(
      fc.property(
        fc.record({
          opcoesRecebidas: fc.integer({ min: 0, max: 5000 }),
          confirmadasFrac: fc.float({ min: 0, max: 1, noNaN: true }),
        }),
        fc.float({ min: Math.fround(0.001), max: Math.fround(0.999), noNaN: true }),
        fc.integer({ min: 1, max: 200 }),
        ({ opcoesRecebidas, confirmadasFrac }, pMicroarea, alpha) => {
          const confirmadas = Math.round(opcoesRecebidas * confirmadasFrac);
          const resultado = estimarBaseline(
            { opcoesRecebidas, confirmadas },
            { pMicroarea, amostraMicroarea: 100 },
            alpha,
          );
          expect(resultado.p).toBeGreaterThanOrEqual(0);
          expect(resultado.p).toBeLessThanOrEqual(1);
          expect(resultado.ic80[0]).toBeLessThanOrEqual(resultado.p);
          expect(resultado.ic80[1]).toBeGreaterThanOrEqual(resultado.p);
        },
      ),
    );
  });

  it("property: aumentar alpha aproxima p da média da microárea, monotonicamente", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2000 }),
        fc.integer({ min: 0, max: 2000 }),
        fc.float({ min: Math.fround(0.001), max: Math.fround(0.999), noNaN: true }),
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 1, max: 100 }),
        (opcoesRecebidas, confirmadasBruta, pMicroarea, incremento1, incremento2) => {
          const confirmadas = Math.min(confirmadasBruta, opcoesRecebidas);
          const alpha1 = incremento1;
          const alpha2 = incremento1 + incremento2; // sempre > alpha1
          const ctx = { pMicroarea, amostraMicroarea: 100 };
          const p1 = estimarBaseline({ opcoesRecebidas, confirmadas }, ctx, alpha1).p;
          const p2 = estimarBaseline({ opcoesRecebidas, confirmadas }, ctx, alpha2).p;
          expect(Math.abs(p2 - pMicroarea)).toBeLessThanOrEqual(Math.abs(p1 - pMicroarea) + 1e-9);
        },
      ),
    );
  });

  it("microárea ausente: quem monta o contexto passa a média da CRE, e o estimador funciona igual", () => {
    // A escolha de qual média usar (microárea ou CRE, quando a microárea falta —
    // 51 das 1.941 unidades, §5.6) é responsabilidade de quem monta o
    // ContextoMicroarea, não desta função pura. Aqui só provamos que o
    // fallback não exige nenhum caminho especial no estimador.
    const contextoCre: ContextoMicroarea = { pMicroarea: 0.28, amostraMicroarea: 12_000 };
    const resultado = estimarBaseline({ opcoesRecebidas: 0, confirmadas: 0 }, contextoCre);
    expect(resultado.p).toBe(contextoCre.pMicroarea);
  });
});
