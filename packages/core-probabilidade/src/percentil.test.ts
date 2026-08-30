import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { notaDeCorteNormalizada, percentilNaFila, type Distribuicao } from "./percentil.js";

describe("percentilNaFila", () => {
  it("51 pontos em 2025 (máx 100) e 237 pontos em 2021 (máx 465) mapeiam para percentis comparáveis", () => {
    // 51/100 = 0.51; 237/465 ≈ 0.5097 — praticamente o mesmo lugar relativo.
    const distribuicao: Distribuicao = {
      valoresNormalizadosOrdenados: Array.from({ length: 100 }, (_, i) => i / 100),
    };
    const percentil2025 = percentilNaFila(51, 100, distribuicao);
    const percentil2021 = percentilNaFila(237, 465, distribuicao);
    expect(Math.abs(percentil2025 - percentil2021)).toBeLessThan(0.02);
  });

  it("comparar pontuação crua entre anos diferentes lança erro explícito", () => {
    // Erro clássico: pegar os 237 pontos de uma inscrição de 2021 (régua soma
    // 465) e comparar contra o máximo 100 de 2025 sem normalizar antes.
    const distribuicao: Distribuicao = { valoresNormalizadosOrdenados: [0.1, 0.5, 0.9] };
    expect(() => percentilNaFila(237, 100, distribuicao)).toThrow(/soma máxima da régua/);
  });

  it("distribuição vazia devolve 0, sem lançar", () => {
    expect(percentilNaFila(50, 100, { valoresNormalizadosOrdenados: [] })).toBe(0);
  });

  it("somaMaximaDaRegua não positiva lança erro explícito", () => {
    expect(() => percentilNaFila(10, 0, { valoresNormalizadosOrdenados: [0.5] })).toThrow();
  });

  it("property: percentil é monotônico não decrescente em pontos", () => {
    fc.assert(
      fc.property(
        fc.array(fc.float({ min: 0, max: Math.fround(1), noNaN: true }), { minLength: 1, maxLength: 50 }),
        fc.integer({ min: 1, max: 500 }),
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 0, max: 500 }),
        (valores, somaMaximaDaRegua, pontosA, pontosB) => {
          fc.pre(pontosA <= somaMaximaDaRegua && pontosB <= somaMaximaDaRegua);
          const distribuicao: Distribuicao = { valoresNormalizadosOrdenados: valores };
          const [menor, maior] = pontosA <= pontosB ? [pontosA, pontosB] : [pontosB, pontosA];
          const percentilMenor = percentilNaFila(menor, somaMaximaDaRegua, distribuicao);
          const percentilMaior = percentilNaFila(maior, somaMaximaDaRegua, distribuicao);
          expect(percentilMaior).toBeGreaterThanOrEqual(percentilMenor);
        },
      ),
    );
  });
});

describe("notaDeCorteNormalizada", () => {
  it("é a menor pontuação normalizada entre as admitidas", () => {
    const resultado = notaDeCorteNormalizada([
      { pontos: 53, somaMaximaDaRegua: 100 },
      { pontos: 80, somaMaximaDaRegua: 100 },
    ]);
    expect(resultado).toBeCloseTo(0.53, 5);
  });

  it("compara corretamente entre anos diferentes, já normalizada", () => {
    const resultado = notaDeCorteNormalizada([
      { pontos: 237, somaMaximaDaRegua: 465 }, // ≈ 0.5097
      { pontos: 60, somaMaximaDaRegua: 100 }, // 0.6
    ]);
    expect(resultado).toBeCloseTo(237 / 465, 5);
  });

  it("lista vazia devolve null, sem lançar", () => {
    expect(notaDeCorteNormalizada([])).toBeNull();
  });

  it("é reproduzível: mesma entrada, mesma saída, sempre", () => {
    const entrada = [
      { pontos: 53, somaMaximaDaRegua: 100 },
      { pontos: 47, somaMaximaDaRegua: 100 },
    ];
    expect(notaDeCorteNormalizada(entrada)).toBe(notaDeCorteNormalizada(entrada));
  });
});
