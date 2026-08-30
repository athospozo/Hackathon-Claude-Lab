import { describe, expect, it } from "vitest";
import { chaveInscricao } from "./queryA.js";

describe("chaveInscricao", () => {
  it("é estável para os mesmos três ids", () => {
    expect(chaveInscricao(195, 10, 20)).toBe(chaveInscricao(195, 10, 20));
  });

  it("distingue ids diferentes, inclusive por posição", () => {
    expect(chaveInscricao(195, 10, 20)).not.toBe(chaveInscricao(195, 20, 10));
    expect(chaveInscricao(195, 10, 20)).not.toBe(chaveInscricao(194, 10, 20));
  });
});
