import { describe, expect, it } from "vitest";
import { ItemPontuado, Pontuacao } from "./pontuacao.js";

describe("ItemPontuado", () => {
  it("aceita item respondido com pontos", () => {
    const r = ItemPontuado.safeParse({ pergId: 28, pontos: 51, respondido: true, resposta: "SIM", ehDesempate: false });
    expect(r.success).toBe(true);
  });
  it("rejeita pontos negativos", () => {
    const r = ItemPontuado.safeParse({ pergId: 28, pontos: -1, respondido: true, resposta: "SIM", ehDesempate: false });
    expect(r.success).toBe(false);
  });
});

describe("Pontuacao", () => {
  it("aceita pontuação válida com soma máxima 100 (regra 2024/2025)", () => {
    const r = Pontuacao.safeParse({
      total: 76,
      versaoRegua: "195",
      somaMaximaDaRegua: 100,
      itens: [],
      chavesDesempate: [false, 0, "abc"],
    });
    expect(r.success).toBe(true);
  });
  it("rejeita total negativo", () => {
    const r = Pontuacao.safeParse({
      total: -1,
      versaoRegua: "195",
      somaMaximaDaRegua: 100,
      itens: [],
      chavesDesempate: [],
    });
    expect(r.success).toBe(false);
  });
});
