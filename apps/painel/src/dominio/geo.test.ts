import { describe, expect, it } from "vitest";
import {
  bairrosDaMicrorregiao,
  cepParaLocal,
  coordenadaUnidade,
  distanciaKmUnidade,
  enderecosDeRanking,
  formatarKm,
  haversineKm,
  microrregiaoDoBairro,
} from "./geo";
import { UNIDADES } from "./unidades";
import { clonarExemplo } from "./exemplo";

describe("CEP → bairro/microrregião (fallback por centroide de bairro)", () => {
  it("resolve CEPs reais da base de unidades", () => {
    expect(cepParaLocal("20931-004")).toMatchObject({
      bairro: "Caju",
      microrregiao: "Portuária e Caju",
    });
    expect(cepParaLocal("20910062")).toMatchObject({
      bairro: "São Cristóvão",
      microrregiao: "São Cristóvão",
    });
    expect(cepParaLocal("20241-263")).toMatchObject({
      bairro: "Santa Teresa",
      microrregiao: "Rio Comprido e Santa Teresa",
    });
  });

  it("CEP fora da cobertura devolve null — nunca coordenada inventada", () => {
    expect(cepParaLocal("22041-001")).toBeNull(); // Copacabana
    expect(cepParaLocal("123")).toBeNull();
    expect(cepParaLocal("")).toBeNull();
  });

  it("todo bairro das unidades da amostra tem microrregião", () => {
    for (const unidade of UNIDADES) {
      expect(microrregiaoDoBairro(unidade.bairro)).not.toBeNull();
    }
  });

  it("as microrregiões particionam os bairros sem sobreposição", () => {
    const vistos = new Set<string>();
    for (const micro of ["Portuária e Caju", "Centro", "São Cristóvão", "Rio Comprido e Santa Teresa"] as const) {
      for (const bairro of bairrosDaMicrorregiao(micro)) {
        expect(vistos.has(bairro)).toBe(false);
        vistos.add(bairro);
      }
    }
  });
});

describe("distância (Haversine sobre centroide de bairro)", () => {
  it("1 grau de latitude ≈ 111 km", () => {
    const d = haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(110.5);
    expect(d).toBeLessThan(112);
  });

  it("distância é simétrica e zero para o mesmo ponto", () => {
    const a = { lat: -22.8792, lng: -43.2258 };
    const b = { lat: -22.9068, lng: -43.1729 };
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 10);
    expect(haversineKm(a, a)).toBe(0);
  });

  it("coordenada da unidade é determinística (mesmo id → mesmo ponto)", () => {
    const unidade = { id: "0101601", bairro: "Caju" };
    expect(coordenadaUnidade(unidade)).toEqual(coordenadaUnidade(unidade));
  });

  it("unidades do mesmo bairro têm pontos distintos (jitter por hash)", () => {
    const a = coordenadaUnidade({ id: "0101601", bairro: "Caju" });
    const b = coordenadaUnidade({ id: "0101604", bairro: "Caju" });
    expect(a).not.toEqual(b);
  });

  it("distância mínima usa o endereço mais próximo da lista", () => {
    const caju = cepParaLocal("20931-004");
    const saoCristovao = cepParaLocal("20910-062");
    expect(caju).not.toBeNull();
    expect(saoCristovao).not.toBeNull();
    if (!caju || !saoCristovao) return;
    const unidadeCaju = { id: "0101601", bairro: "Caju" };
    const soLonge = distanciaKmUnidade(unidadeCaju, [saoCristovao]);
    const comPerto = distanciaKmUnidade(unidadeCaju, [saoCristovao, caju]);
    expect(soLonge).not.toBeNull();
    expect(comPerto).not.toBeNull();
    if (soLonge === null || comPerto === null) return;
    expect(comPerto).toBeLessThanOrEqual(soLonge);
    expect(comPerto).toBeLessThan(1.5); // mesmo bairro: só o jitter
  });

  it("bairro sem centroide ou lista vazia → null, nunca 0", () => {
    expect(distanciaKmUnidade({ id: "x", bairro: "Bairro Fantasma" }, [])).toBeNull();
    expect(
      distanciaKmUnidade({ id: "0101601", bairro: "Caju" }, []),
    ).toBeNull();
  });
});

describe("endereços de ranking e formatação", () => {
  it("usa os marcados com usarNoRanking; sem nenhum, cai para a residência", () => {
    const dados = clonarExemplo();
    expect(enderecosDeRanking(dados.enderecos)).toHaveLength(2);
    for (const endereco of dados.enderecos) endereco.usarNoRanking = false;
    const fallback = enderecosDeRanking(dados.enderecos);
    expect(fallback).toHaveLength(1);
    expect(fallback[0]?.tipo).toBe("RESIDENCIA");
  });

  it("formata km com vírgula decimal", () => {
    expect(formatarKm(1.234)).toBe("1,2 km");
    expect(formatarKm(0)).toBe("0,0 km");
  });
});
