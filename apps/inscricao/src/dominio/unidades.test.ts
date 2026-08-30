import { describe, expect, it } from "vitest";
import { UnidadeId } from "@creche/contracts";
import { UNIDADES, buscarUnidade, vagas2025 } from "./unidades";

describe("unidades — fonte de verdade é @creche/fixtures (S0-04), não amostra inventada", () => {
  it("só traz tipos que atendem a modalidade Creche (sem 'Escola' de Ensino Fundamental)", () => {
    expect(UNIDADES.length).toBeGreaterThan(0);
    for (const unidade of UNIDADES) {
      expect(["Pública", "Parceira"]).toContain(unidade.tipoGestao);
    }
  });

  it("todo id normalizado valida contra UnidadeId de @creche/contracts", () => {
    for (const unidade of UNIDADES) {
      const normalizado = unidade.id.replace(/^0+(?=\d)/, "");
      expect(UnidadeId.safeParse(normalizado).success).toBe(true);
    }
  });

  it("toda unidade tem coordenada real (a amostra de geo não inclui as 20 sem geo)", () => {
    for (const unidade of UNIDADES) {
      expect(unidade.lat).not.toBeNull();
      expect(unidade.lng).not.toBeNull();
    }
  });

  it("buscarUnidade encontra por id com ou sem zero à esquerda", () => {
    const unidade = UNIDADES[0];
    expect(unidade).toBeDefined();
    if (!unidade) return;
    expect(buscarUnidade(unidade.id)?.id).toBe(unidade.id);
    expect(buscarUnidade(`0${unidade.id}`)?.id).toBe(unidade.id);
  });

  it("vagas2025 devolve número real quando a unidade aparece em oferta-vagas.json", () => {
    const comOferta = UNIDADES.find((u) => u.ofertaReal);
    expect(comOferta).toBeDefined();
    if (!comOferta) return;
    expect(vagas2025(comOferta.id)).toBeGreaterThan(0);
  });

  it("vagas2025 devolve null (nunca 0 inventado) para unidade sem oferta 2025 na fixture", () => {
    const semOferta = UNIDADES.find((u) => !u.ofertaReal);
    if (!semOferta) return; // toda unidade da amostra pode ter oferta — não é garantido
    expect(vagas2025(semOferta.id)).toBeNull();
  });

  it("unidade com oferta real nunca fica com lista de grupamentos vazia", () => {
    for (const unidade of UNIDADES) {
      expect(unidade.grupamentos.length).toBeGreaterThan(0);
    }
  });
});
