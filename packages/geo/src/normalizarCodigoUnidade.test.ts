import { describe, expect, it } from "vitest";
import { UnidadeId } from "@creche/contracts";
import { normalizarCodigoUnidade } from "./normalizarCodigoUnidade.js";

describe("normalizarCodigoUnidade", () => {
  it("remove zeros à esquerda de código de 7 dígitos", () => {
    expect(normalizarCodigoUnidade("0101601")).toBe("101601");
  });
  it("remove zeros à esquerda de código de 5 dígitos", () => {
    expect(normalizarCodigoUnidade("01004")).toBe("1004");
  });
  it("é idempotente sobre código já normalizado", () => {
    expect(normalizarCodigoUnidade("101601")).toBe("101601");
  });
  it("aceita número (célula numérica do Excel)", () => {
    expect(normalizarCodigoUnidade(101601)).toBe("101601");
  });
  it("produz um valor que valida contra UnidadeId", () => {
    expect(UnidadeId.safeParse(normalizarCodigoUnidade("0101601")).success).toBe(true);
    expect(UnidadeId.safeParse(normalizarCodigoUnidade("01004")).success).toBe(true);
  });
});
