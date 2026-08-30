import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { distanciaHaversineKm, distanciaMultiorigem, type OrigemComId } from "./distancia.js";

const RIO: readonly [number, number] = [-22.9, -43.2];

function coord(latitude: number, longitude: number) {
  return { latitude, longitude };
}

describe("distanciaHaversineKm", () => {
  it("1 grau de latitude equivale a ~111,2 km, com tolerância de 1%", () => {
    const distancia = distanciaHaversineKm(coord(RIO[0], RIO[1]), coord(RIO[0] - 1, RIO[1]));
    expect(distancia).toBeCloseTo(111.2, 0);
    expect(Math.abs(distancia - 111.2) / 111.2).toBeLessThan(0.01);
  });

  it("1 grau de longitude na latitude do Rio equivale a ~102,6 km, com tolerância de 1%", () => {
    const distancia = distanciaHaversineKm(coord(RIO[0], RIO[1]), coord(RIO[0], RIO[1] - 1));
    expect(Math.abs(distancia - 102.6) / 102.6).toBeLessThan(0.01);
  });

  it("distância de um ponto a ele mesmo é zero", () => {
    expect(distanciaHaversineKm(coord(RIO[0], RIO[1]), coord(RIO[0], RIO[1]))).toBeCloseTo(0, 9);
  });

  it("property: é simétrica", () => {
    fc.assert(
      fc.property(
        fc.tuple(fc.float({ min: -80, max: 80, noNaN: true }), fc.float({ min: -179, max: 179, noNaN: true })),
        fc.tuple(fc.float({ min: -80, max: 80, noNaN: true }), fc.float({ min: -179, max: 179, noNaN: true })),
        ([lat1, lon1], [lat2, lon2]) => {
          const a = coord(lat1, lon1);
          const b = coord(lat2, lon2);
          expect(distanciaHaversineKm(a, b)).toBeCloseTo(distanciaHaversineKm(b, a), 9);
        },
      ),
    );
  });

  it("property: satisfaz a desigualdade triangular", () => {
    fc.assert(
      fc.property(
        fc.tuple(fc.float({ min: -80, max: 80, noNaN: true }), fc.float({ min: -179, max: 179, noNaN: true })),
        fc.tuple(fc.float({ min: -80, max: 80, noNaN: true }), fc.float({ min: -179, max: 179, noNaN: true })),
        fc.tuple(fc.float({ min: -80, max: 80, noNaN: true }), fc.float({ min: -179, max: 179, noNaN: true })),
        ([lat1, lon1], [lat2, lon2], [lat3, lon3]) => {
          const a = coord(lat1, lon1);
          const b = coord(lat2, lon2);
          const c = coord(lat3, lon3);
          const ab = distanciaHaversineKm(a, b);
          const bc = distanciaHaversineKm(b, c);
          const ac = distanciaHaversineKm(a, c);
          expect(ac).toBeLessThanOrEqual(ab + bc + 1e-6);
        },
      ),
    );
  });
});

describe("distanciaMultiorigem", () => {
  const unidade = coord(RIO[0], RIO[1]);

  it("com 3 origens, devolve o mínimo e identifica corretamente qual origem venceu", () => {
    const origens: OrigemComId[] = [
      { id: "casa", coord: coord(RIO[0] - 1, RIO[1]) }, // ~111km
      { id: "trabalho", coord: coord(RIO[0], RIO[1]) }, // 0km — a mais próxima
      { id: "outro", coord: coord(RIO[0] - 0.5, RIO[1]) }, // ~55km
    ];
    const resultado = distanciaMultiorigem(origens, unidade);
    expect(resultado.enderecoMaisProximoId).toBe("trabalho");
    expect(resultado.distanciaKm).toBeCloseTo(0, 5);
  });

  it("origem única se comporta exatamente como o caso antigo (nenhuma regressão)", () => {
    const origem: OrigemComId = { id: "casa", coord: coord(RIO[0] - 1, RIO[1]) };
    const resultado = distanciaMultiorigem([origem], unidade);
    expect(resultado.distanciaKm).toBeCloseTo(distanciaHaversineKm(origem.coord, unidade), 9);
    expect(resultado.enderecoMaisProximoId).toBe("casa");
  });

  it("nenhuma origem (lista vazia) devolve distanciaKm null e enderecoMaisProximoId null", () => {
    expect(distanciaMultiorigem([], unidade)).toEqual({ distanciaKm: null, enderecoMaisProximoId: null });
  });

  it("unidade sem geo (null) devolve distanciaKm null — nunca 0, nunca coordenada inventada", () => {
    const origens: OrigemComId[] = [{ id: "casa", coord: coord(RIO[0], RIO[1]) }];
    expect(distanciaMultiorigem(origens, null)).toEqual({ distanciaKm: null, enderecoMaisProximoId: null });
  });

  it("empate exato de distância desempata deterministicamente pelo id, não pela ordem de inserção", () => {
    // Mesma latitude da unidade e deslocamento simétrico em longitude: o
    // Haversine fica função só de sin²(dLon/2), que é idêntico para +δ e
    // -δ (sin é ímpar) — empate exato bit a bit, não "quase igual".
    const origens: OrigemComId[] = [
      { id: "z-depois", coord: coord(RIO[0], RIO[1] + 0.01) },
      { id: "a-primeiro", coord: coord(RIO[0], RIO[1] - 0.01) },
    ];
    const resultado = distanciaMultiorigem(origens, unidade);
    expect(resultado.enderecoMaisProximoId).toBe("a-primeiro");

    // Invertendo a ordem do array, o resultado tem que ser o mesmo.
    const resultadoInvertido = distanciaMultiorigem([...origens].reverse(), unidade);
    expect(resultadoInvertido.enderecoMaisProximoId).toBe("a-primeiro");
  });

  it("é estável: mesma entrada, mesma saída, sempre", () => {
    const origens: OrigemComId[] = [
      { id: "a", coord: coord(RIO[0] + 0.01, RIO[1]) },
      { id: "b", coord: coord(RIO[0] - 0.02, RIO[1] + 0.01) },
    ];
    const primeira = distanciaMultiorigem(origens, unidade);
    const segunda = distanciaMultiorigem(origens, unidade);
    expect(primeira).toEqual(segunda);
  });

  it("property: acrescentar uma origem nunca aumenta a distância resultante", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.string({ minLength: 1, maxLength: 5 }),
            latitude: fc.float({ min: -80, max: 80, noNaN: true }),
            longitude: fc.float({ min: -179, max: 179, noNaN: true }),
          }),
          { minLength: 1, maxLength: 10 },
        ),
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 5 }),
          latitude: fc.float({ min: -80, max: 80, noNaN: true }),
          longitude: fc.float({ min: -179, max: 179, noNaN: true }),
        }),
        (origensBase, novaOrigem) => {
          const paraOrigem = (o: { id: string; latitude: number; longitude: number }): OrigemComId => ({
            id: o.id,
            coord: { latitude: o.latitude, longitude: o.longitude },
          });
          const origens = origensBase.map(paraOrigem);
          const antes = distanciaMultiorigem(origens, unidade).distanciaKm!;
          const depois = distanciaMultiorigem([...origens, paraOrigem(novaOrigem)], unidade).distanciaKm!;
          expect(depois).toBeLessThanOrEqual(antes + 1e-9);
        },
      ),
    );
  });
});
