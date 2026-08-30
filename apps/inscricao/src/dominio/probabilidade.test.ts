import { describe, expect, it } from "vitest";
import { estimarProbabilidade, hashEstavel } from "./probabilidade";
import { SOMA_MAXIMA_REGUA, calcularPontuacao, REGUA_2026 } from "./regua2026";

describe("régua 2026 (Resolução SME nº 542/2025)", () => {
  it("os critérios pontuados somam exatamente 100", () => {
    expect(SOMA_MAXIMA_REGUA).toBe(100);
  });

  it("ehDesempate === true ⟺ pontos === 0", () => {
    for (const criterio of REGUA_2026) {
      expect(criterio.ehDesempate).toBe(criterio.pontos === 0);
    }
  });

  it("sem nenhuma resposta → total 0, sem exceção", () => {
    const resultado = calcularPontuacao({});
    expect(resultado.total).toBe(0);
    expect(resultado.semResposta.length).toBe(REGUA_2026.length);
  });

  it("CadÚnico + educação especial = 66 pontos", () => {
    const resultado = calcularPontuacao({
      cadunico: true,
      educacao_especial: true,
    });
    expect(resultado.total).toBe(66);
  });

  it("desempate respondido SIM não altera o total", () => {
    const resultado = calcularPontuacao({ irmao_matriculado: true });
    expect(resultado.total).toBe(0);
    expect(resultado.chavesDesempate).toEqual(["irmao_matriculado"]);
  });
});

describe("estimador de probabilidade (fake determinístico, A-02)", () => {
  it("mesma entrada devolve sempre o mesmo valor", () => {
    const pedido = { unidadeId: "0101601", pontuacao: 51, ordemOpcao: 1 };
    const a = estimarProbabilidade(pedido);
    const b = estimarProbabilidade(pedido);
    expect(a).toEqual(b);
  });

  it("p sempre em [0, 1]", () => {
    for (const unidadeId of ["0101601", "01004", "0102001", "x"]) {
      for (const pontuacao of [0, 51, 100]) {
        for (const ordemOpcao of [1, 3, 6]) {
          const { p } = estimarProbabilidade({ unidadeId, pontuacao, ordemOpcao });
          expect(p).toBeGreaterThanOrEqual(0);
          expect(p).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("mais pontos nunca reduz a probabilidade", () => {
    for (let pontos = 0; pontos < 100; pontos += 5) {
      const menor = estimarProbabilidade({ unidadeId: "0101601", pontuacao: pontos, ordemOpcao: 1 });
      const maior = estimarProbabilidade({ unidadeId: "0101601", pontuacao: pontos + 5, ordemOpcao: 1 });
      expect(maior.p).toBeGreaterThanOrEqual(menor.p);
    }
  });

  it("ordem de opção mais alta nunca aumenta a probabilidade", () => {
    for (let ordem = 1; ordem < 6; ordem++) {
      const antes = estimarProbabilidade({ unidadeId: "01004", pontuacao: 51, ordemOpcao: ordem });
      const depois = estimarProbabilidade({ unidadeId: "01004", pontuacao: 51, ordemOpcao: ordem + 1 });
      expect(depois.p).toBeLessThanOrEqual(antes.p);
    }
  });

  it("hash é estável entre execuções", () => {
    expect(hashEstavel("0101601")).toBe(hashEstavel("0101601"));
    expect(hashEstavel("0101601")).not.toBe(hashEstavel("0101602"));
  });
});
