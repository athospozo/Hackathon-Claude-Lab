import { describe, expect, it } from "vitest";
import { PedidoProbabilidade, Probabilidade } from "./probabilidade.js";

describe("PedidoProbabilidade", () => {
  it("aceita pedido com lista de endereços", () => {
    const r = PedidoProbabilidade.safeParse({
      ano: 2025,
      unidadeId: "101601",
      grupamento: "BERCARIO",
      horario: "INTEGRAL",
      pontuacaoTotal: 76,
      somaMaximaDaRegua: 100,
      ordemOpcao: 1,
      enderecos: [],
    });
    expect(r.success).toBe(true);
  });
  it("rejeita ordemOpcao fora de 1..6", () => {
    const r = PedidoProbabilidade.safeParse({
      ano: 2025,
      unidadeId: "101601",
      grupamento: "BERCARIO",
      horario: "INTEGRAL",
      pontuacaoTotal: 76,
      somaMaximaDaRegua: 100,
      ordemOpcao: 7,
      enderecos: [],
    });
    expect(r.success).toBe(false);
  });
});

describe("Probabilidade", () => {
  it("aceita distanciaKm nula (unidade sem geo)", () => {
    const r = Probabilidade.safeParse({
      p: 0.3,
      ic80: [0.2, 0.4],
      faixa: "MEDIA",
      amostra: 40,
      baseadoEm: "HISTORICO",
      distanciaKm: null,
      enderecoMaisProximoId: null,
      explicacao: "estimativa baseada no histórico do ciclo anterior",
      calculadoEm: new Date().toISOString(),
    });
    expect(r.success).toBe(true);
  });
  it("rejeita p fora de [0,1]", () => {
    const r = Probabilidade.safeParse({
      p: 1.5,
      ic80: [0.2, 0.4],
      faixa: "MEDIA",
      amostra: 40,
      baseadoEm: "HISTORICO",
      distanciaKm: null,
      enderecoMaisProximoId: null,
      explicacao: "x",
      calculadoEm: new Date().toISOString(),
    });
    expect(r.success).toBe(false);
  });
});
