import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { valorCelula } from "./xlsx.js";

describe("valorCelula", () => {
  it("devolve null para célula vazia", () => {
    expect(valorCelula(null)).toBeNull();
    expect(valorCelula(undefined)).toBeNull();
  });

  it("devolve primitivo direto para número e texto", () => {
    expect(valorCelula(42)).toBe(42);
    expect(valorCelula("Creche Tuiuti")).toBe("Creche Tuiuti");
  });

  it("devolve o resultado cacheado, não a fórmula, para célula de fórmula", () => {
    const bruto = { formula: "SUM(A1:A3)", result: 99 } as unknown as ExcelJS.CellValue;
    expect(valorCelula(bruto)).toBe(99);
  });

  it("concatena rich text em texto plano", () => {
    const bruto = { richText: [{ text: "Berçário " }, { text: "I" }] } as unknown as ExcelJS.CellValue;
    expect(valorCelula(bruto)).toBe("Berçário I");
  });

  it("converte Date para ISO string", () => {
    const data = new Date("2025-05-01T00:00:00.000Z");
    expect(valorCelula(data)).toBe(data.toISOString());
  });
});
