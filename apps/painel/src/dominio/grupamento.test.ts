import { describe, expect, it } from "vitest";
import { indicarGrupamento } from "./grupamento";

// Data-base: 31/03/2026 (Res. SME 542, Art. 5º).
describe("indicação de grupamento pela data de nascimento", () => {
  it("menos de 6 meses completos → inelegível", () => {
    const r = indicarGrupamento("2025-10-01"); // 5 meses em 31/03/2026
    expect(r.elegivel).toBe(false);
    expect(r.grupamento).toBeNull();
  });

  it("exatamente 6 meses completos → Berçário I (Lactário)", () => {
    const r = indicarGrupamento("2025-09-30");
    expect(r.elegivel).toBe(true);
    expect(r.grupamento).toBe("Berçário I (Lactário)");
  });

  it("1 ano → Berçário II", () => {
    expect(indicarGrupamento("2024-06-10").grupamento).toBe("Berçário II");
  });

  it("2 anos → Maternal I", () => {
    expect(indicarGrupamento("2023-06-10").grupamento).toBe("Maternal I");
  });

  it("3 anos e 11 meses → Maternal II (limite superior)", () => {
    const r = indicarGrupamento("2022-04-01");
    expect(r.elegivel).toBe(true);
    expect(r.grupamento).toBe("Maternal II");
  });

  it("4 anos completos até 31/03/2026 → inelegível (é Pré-Escola)", () => {
    const r = indicarGrupamento("2022-03-31");
    expect(r.elegivel).toBe(false);
    expect(r.mensagem).toContain("Pré-Escola");
  });

  it("entrada vazia ou inválida não lança exceção", () => {
    expect(indicarGrupamento("").elegivel).toBe(false);
    expect(indicarGrupamento("data-invalida").elegivel).toBe(false);
  });
});
