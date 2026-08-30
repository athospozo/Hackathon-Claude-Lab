import { describe, expect, it } from "vitest";
import {
  MICRORREGIOES,
  bairrosDaMicrorregiao,
  cepParaLocal,
  distanciaKmUnidade,
  enderecosDeRanking,
  formatarKm,
  haversineKm,
  microrregiaoDoBairro,
  rotuloCre,
} from "./geo";
import { UNIDADES } from "./unidades";
import { clonarExemplo } from "./exemplo";

describe("CEP → bairro/CRE (fallback por centroide de bairro, dado real da fixture)", () => {
  it("resolve CEPs reais da base de unidades", () => {
    expect(cepParaLocal("20251-210")).toMatchObject({ bairro: "Tijuca", microrregiao: "CRE 2" });
    expect(cepParaLocal("23013290")).toMatchObject({
      bairro: "Campo Grande",
      microrregiao: "CRE 9",
    });
    expect(cepParaLocal("22763-011")).toMatchObject({
      bairro: "Cidade de Deus",
      microrregiao: "CRE 7",
    });
  });

  it("CEP fora da cobertura devolve null — nunca coordenada inventada", () => {
    expect(cepParaLocal("22041-001")).toBeNull(); // Copacabana
    expect(cepParaLocal("123")).toBeNull();
    expect(cepParaLocal("")).toBeNull();
  });

  it("todo bairro das unidades reais (@creche/fixtures) tem CRE reconhecida", () => {
    for (const unidade of UNIDADES) {
      expect(microrregiaoDoBairro(unidade.bairro)).toBe(rotuloCre(unidade.cre));
    }
  });

  it("as CREs particionam os bairros do protótipo sem sobreposição", () => {
    const vistos = new Set<string>();
    for (const micro of MICRORREGIOES) {
      for (const bairro of bairrosDaMicrorregiao(micro)) {
        expect(vistos.has(bairro)).toBe(false);
        vistos.add(bairro);
      }
    }
  });

  it("rotuloCre formata como 'CRE N'", () => {
    expect(rotuloCre(2)).toBe("CRE 2");
    expect(rotuloCre(11)).toBe("CRE 11");
  });
});

describe("distância (Haversine sobre coordenada real da unidade)", () => {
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

  it("usa a coordenada real da unidade — nunca uma aproximação inventada", () => {
    const unidade = UNIDADES.find((u) => u.id === "208601");
    expect(unidade).toBeDefined();
    if (!unidade) return;
    const local = cepParaLocal("20251-210"); // Tijuca
    expect(local).not.toBeNull();
    if (!local) return;
    const d = distanciaKmUnidade(unidade, [local]);
    expect(d).not.toBeNull();
    // Mesmo bairro (Tijuca): a unidade real fica perto do centroide do bairro.
    expect(d as number).toBeLessThan(5);
  });

  it("distância mínima usa o endereço mais próximo da lista", () => {
    const tijuca = cepParaLocal("20251-210");
    const campoGrande = cepParaLocal("23013-290");
    expect(tijuca).not.toBeNull();
    expect(campoGrande).not.toBeNull();
    if (!tijuca || !campoGrande) return;
    const unidadeTijuca = UNIDADES.find((u) => u.id === "208601");
    expect(unidadeTijuca).toBeDefined();
    if (!unidadeTijuca) return;
    const soLonge = distanciaKmUnidade(unidadeTijuca, [campoGrande]);
    const comPerto = distanciaKmUnidade(unidadeTijuca, [campoGrande, tijuca]);
    expect(soLonge).not.toBeNull();
    expect(comPerto).not.toBeNull();
    if (soLonge === null || comPerto === null) return;
    expect(comPerto).toBeLessThanOrEqual(soLonge);
    expect(comPerto).toBeLessThan(soLonge); // Campo Grande fica longe da Tijuca
  });

  it("unidade sem geo (lat/lng null) ou lista vazia → null, nunca 0", () => {
    expect(distanciaKmUnidade({ lat: null, lng: null }, [])).toBeNull();
    expect(distanciaKmUnidade({ lat: null, lng: null }, [{ lat: -22.9, lng: -43.2 }])).toBeNull();
    const unidade = UNIDADES[0];
    expect(unidade).toBeDefined();
    if (unidade) expect(distanciaKmUnidade(unidade, [])).toBeNull();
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
