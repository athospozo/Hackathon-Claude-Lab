import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  rankearPorProximidadeEProbabilidade,
  PESOS_RANKING_PADRAO,
  type ItemRankeavel,
} from "./ranking.js";

function item(parcial: Partial<ItemRankeavel> & Pick<ItemRankeavel, "unidadeId">): ItemRankeavel {
  return {
    grupamentosOferecidos: ["BERCARIO"],
    p: 0.3,
    distanciaKm: 2,
    enderecoMaisProximoId: "casa",
    ...parcial,
  };
}

describe("rankearPorProximidadeEProbabilidade", () => {
  it("com w_d = 0, ordena puramente por p", () => {
    const itens = [
      item({ unidadeId: "a", p: 0.2, distanciaKm: 1 }),
      item({ unidadeId: "b", p: 0.8, distanciaKm: 10 }),
      item({ unidadeId: "c", p: 0.5, distanciaKm: 0.1 }),
    ];
    const ranking = rankearPorProximidadeEProbabilidade(itens, "BERCARIO", { wProbabilidade: 1, wDistancia: 0 });
    expect(ranking.map((r) => r.unidadeId)).toEqual(["b", "c", "a"]);
  });

  it("com w_p = 0, ordena puramente por distância", () => {
    const itens = [
      item({ unidadeId: "a", p: 0.9, distanciaKm: 10 }),
      item({ unidadeId: "b", p: 0.1, distanciaKm: 1 }),
      item({ unidadeId: "c", p: 0.5, distanciaKm: 5 }),
    ];
    const ranking = rankearPorProximidadeEProbabilidade(itens, "BERCARIO", { wProbabilidade: 0, wDistancia: 1 });
    expect(ranking.map((r) => r.unidadeId)).toEqual(["b", "c", "a"]);
  });

  it("unidade que não oferece o grupamento pedido não aparece no ranking", () => {
    const itens = [
      item({ unidadeId: "a", grupamentosOferecidos: ["BERCARIO"] }),
      item({ unidadeId: "b", grupamentosOferecidos: ["MATERNAL_I"] }),
    ];
    const ranking = rankearPorProximidadeEProbabilidade(itens, "BERCARIO");
    expect(ranking.map((r) => r.unidadeId)).toEqual(["a"]);
  });

  it("pesos vêm de configuração — mudar o parâmetro muda o resultado, sem tocar código", () => {
    const itens = [item({ unidadeId: "proxima", p: 0.1, distanciaKm: 0.1 }), item({ unidadeId: "provavel", p: 0.9, distanciaKm: 20 })];
    const priorizaDistancia = rankearPorProximidadeEProbabilidade(itens, "BERCARIO", {
      wProbabilidade: 0.1,
      wDistancia: 0.9,
    });
    const priorizaProbabilidade = rankearPorProximidadeEProbabilidade(itens, "BERCARIO", {
      wProbabilidade: 0.9,
      wDistancia: 0.1,
    });
    expect(priorizaDistancia[0]!.unidadeId).toBe("proxima");
    expect(priorizaProbabilidade[0]!.unidadeId).toBe("provavel");
  });

  it("a resposta expõe por que cada unidade está naquela posição", () => {
    const [resultado] = rankearPorProximidadeEProbabilidade([item({ unidadeId: "a" })], "BERCARIO");
    expect(resultado!.motivo.length).toBeGreaterThan(0);
    expect(resultado!.motivo).toContain(String(resultado!.score.toFixed(3)));
  });

  it("cada item traz enderecoMaisProximoId, passado adiante de B-10", () => {
    const [resultado] = rankearPorProximidadeEProbabilidade(
      [item({ unidadeId: "a", enderecoMaisProximoId: "trabalho" })],
      "BERCARIO",
    );
    expect(resultado!.enderecoMaisProximoId).toBe("trabalho");
  });

  it("unidades com distanciaKm null vão para o fim, marcadas, e não contaminam a ordenação das demais", () => {
    const itens = [
      item({ unidadeId: "sem-geo-mas-alta-p", p: 0.99, distanciaKm: null }),
      item({ unidadeId: "com-geo-baixa-p", p: 0.1, distanciaKm: 1 }),
    ];
    const ranking = rankearPorProximidadeEProbabilidade(itens, "BERCARIO");
    expect(ranking.map((r) => r.unidadeId)).toEqual(["com-geo-baixa-p", "sem-geo-mas-alta-p"]);
    expect(ranking[1]!.semGeo).toBe(true);
  });

  it("ranking é estável: mesma entrada, mesma ordem, sempre", () => {
    const itens = [item({ unidadeId: "a", p: 0.3, distanciaKm: 2 }), item({ unidadeId: "b", p: 0.3, distanciaKm: 2 })];
    const primeiro = rankearPorProximidadeEProbabilidade(itens, "BERCARIO");
    const segundo = rankearPorProximidadeEProbabilidade(itens, "BERCARIO");
    expect(primeiro).toEqual(segundo);
  });

  it("empate exato de score desempata deterministicamente pelo unidadeId", () => {
    const itens = [item({ unidadeId: "z" }), item({ unidadeId: "a" })];
    const ranking = rankearPorProximidadeEProbabilidade(itens, "BERCARIO", PESOS_RANKING_PADRAO);
    expect(ranking.map((r) => r.unidadeId)).toEqual(["a", "z"]);
  });

  it("peso padrão é equilibrado (50/50), decisão confirmada com o usuário", () => {
    expect(PESOS_RANKING_PADRAO).toEqual({ wProbabilidade: 0.5, wDistancia: 0.5 });
  });
});

describe("isolamento arquitetural: este ranking nunca é importado por core-alocacao", () => {
  it("packages/core-alocacao/package.json não depende de @creche/core-probabilidade", () => {
    const caminho = fileURLToPath(new URL("../../core-alocacao/package.json", import.meta.url));
    const pacote = JSON.parse(readFileSync(caminho, "utf-8")) as { dependencies?: Record<string, string> };
    expect(pacote.dependencies?.["@creche/core-probabilidade"]).toBeUndefined();
  });
});
