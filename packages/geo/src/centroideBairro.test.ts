import { describe, expect, it } from "vitest";
import { calcularCentroidesBairro, criarGeocodificadorPorBairro } from "./centroideBairro.js";

describe("calcularCentroidesBairro", () => {
  it("calcula a média de lat/long das unidades do mesmo bairro", () => {
    const centroides = calcularCentroidesBairro([
      { bairro: "Tijuca", latitude: -22.93, longitude: -43.23 },
      { bairro: "Tijuca", latitude: -22.94, longitude: -43.24 },
    ]);
    const tijuca = centroides.get("TIJUCA");
    expect(tijuca).toBeDefined();
    expect(tijuca!.latitude).toBeCloseTo(-22.935, 5);
    expect(tijuca!.longitude).toBeCloseTo(-43.235, 5);
  });

  it("ignora unidades sem bairro, sem lançar", () => {
    const centroides = calcularCentroidesBairro([
      { bairro: null, latitude: -22.9, longitude: -43.2 },
      { bairro: "Tijuca", latitude: -22.93, longitude: -43.23 },
    ]);
    expect(centroides.size).toBe(1);
  });

  it("normaliza espaço e caixa do nome do bairro", () => {
    const centroides = calcularCentroidesBairro([
      { bairro: "  tijuca ", latitude: -22.93, longitude: -43.23 },
    ]);
    expect(centroides.get("TIJUCA")).toBeDefined();
  });
});

describe("criarGeocodificadorPorBairro", () => {
  const centroides = calcularCentroidesBairro([{ bairro: "Tijuca", latitude: -22.93, longitude: -43.23 }]);
  const geocodificador = criarGeocodificadorPorBairro(centroides);

  it("devolve o centroide do bairro conhecido", async () => {
    expect(await geocodificador.geocodificar("Tijuca")).toEqual({ latitude: -22.93, longitude: -43.23 });
  });

  it("bairro nulo devolve null — nunca chuta o centro da cidade", async () => {
    expect(await geocodificador.geocodificar(null)).toBeNull();
  });

  it("bairro desconhecido devolve null", async () => {
    expect(await geocodificador.geocodificar("Bairro Que Não Existe")).toBeNull();
  });
});
