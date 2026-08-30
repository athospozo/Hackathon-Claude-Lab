import { describe, expect, it } from "vitest";
import {
  agregarPorCre,
  agregarPorMicroarea,
  agregarTerritorialComFallback,
  coberturaPorBairro,
  dissolverMicroareas,
  paresDuplicados,
  type FeatureMicroarea,
} from "./microareas.js";

// Fixture sintética que reproduz o formato do problema real (§5.5): 4
// features, mas a microárea "7.28" tem 2 polígonos.
const FEATURES: FeatureMicroarea[] = [
  { cre: 1, codTerrit: "1.1" },
  { cre: 7, codTerrit: "7.28" },
  { cre: 7, codTerrit: "7.28" }, // segundo polígono da mesma microárea
  { cre: 2, codTerrit: "2.5" },
];

describe("dissolverMicroareas / paresDuplicados", () => {
  it("233→232: dissolve os pares repetidos num só registro", () => {
    const dissolvidas = dissolverMicroareas(FEATURES);
    expect(dissolvidas.size).toBe(3); // 4 features, 3 pares distintos
  });

  it("identifica exatamente o par duplicado, e mais nenhum", () => {
    expect(paresDuplicados(FEATURES)).toEqual(["7|7.28"]);
  });
});

describe("agregarPorMicroarea", () => {
  const microareasValidas = new Set(["1.1", "7.28", "2.5"]);

  it("não duplica as unidades da microárea 7.28, mesmo com 2 polígonos na fonte", () => {
    const unidades = [
      { id: "u1", microarea: "7.28", cre: 7 },
      { id: "u2", microarea: "7.28", cre: 7 },
      { id: "u3", microarea: "1.1", cre: 1 },
    ];
    const { porMicroarea } = agregarPorMicroarea(unidades, microareasValidas);
    expect(porMicroarea.get("7.28")).toHaveLength(2); // as 2 unidades reais, não 4
  });

  it("soma das partes por microárea = total de entrada (sem dupla contagem)", () => {
    const unidades = [
      { id: "u1", microarea: "7.28", cre: 7 },
      { id: "u2", microarea: "1.1", cre: 1 },
      { id: "u3", microarea: null, cre: 2 },
    ];
    const { porMicroarea, semMicroarea } = agregarPorMicroarea(unidades, microareasValidas);
    const totalAgregado = [...porMicroarea.values()].reduce((s, g) => s + g.length, 0) + semMicroarea.length;
    expect(totalAgregado).toBe(unidades.length);
  });

  it("microárea desconhecida (fora do conjunto válido) cai em semMicroarea", () => {
    const unidades = [{ id: "u1", microarea: "99.9", cre: 1 }];
    const { semMicroarea } = agregarPorMicroarea(unidades, microareasValidas);
    expect(semMicroarea).toHaveLength(1);
  });
});

describe("agregarTerritorialComFallback", () => {
  const microareasValidas = new Set(["1.1"]);

  it("unidades sem microárea caem para agregação por CRE, marcadas como tal", () => {
    const unidades = [
      { id: "u1", microarea: null, cre: 3 },
      { id: "u2", microarea: null, cre: 3 },
      { id: "u3", microarea: "1.1", cre: 1 },
    ];
    const resultado = agregarTerritorialComFallback(unidades, microareasValidas);
    expect(resultado.porCreFallback.get(3)).toHaveLength(2);
    expect(resultado.porMicroarea.get("1.1")).toHaveLength(1);
    expect(resultado.semTerritorioNenhum).toHaveLength(0);
  });

  it("item sem microárea e sem CRE cai em semTerritorioNenhum, sem lançar", () => {
    const unidades = [{ id: "u1", microarea: null, cre: null }];
    const resultado = agregarTerritorialComFallback(unidades, microareasValidas);
    expect(resultado.semTerritorioNenhum).toHaveLength(1);
  });
});

describe("agregarPorCre", () => {
  it("as CREs agregam corretamente e a soma delas = total de entrada", () => {
    const unidades = [
      { id: "u1", cre: 1 },
      { id: "u2", cre: 1 },
      { id: "u3", cre: 7 },
    ];
    const { porCre } = agregarPorCre(unidades);
    const soma = [...porCre.values()].reduce((s, g) => s + g.length, 0);
    expect(soma).toBe(unidades.length);
    expect(porCre.get(1)).toHaveLength(2);
  });
});

describe("coberturaPorBairro", () => {
  it("cruza a contagem por bairro com nascidos vivos, normalizando o nome", () => {
    const contagem = new Map([["Tijuca", 5]]);
    const nascidosVivos = [{ bairroNome: "  tijuca ", total: 1000 }];
    const resultado = coberturaPorBairro(contagem, nascidosVivos);
    expect(resultado.get("Tijuca")).toEqual({ contagem: 5, nascidosVivos: 1000 });
  });

  it("bairro sem correspondência em nascidos vivos devolve nascidosVivos null, sem lançar", () => {
    const contagem = new Map([["Bairro Sem Dado", 2]]);
    const resultado = coberturaPorBairro(contagem, []);
    expect(resultado.get("Bairro Sem Dado")).toEqual({ contagem: 2, nascidosVivos: null });
  });
});
