import { describe, expect, it, vi } from "vitest";
import type { PedidoProbabilidade } from "@creche/contracts";
import { criarCacheEmMemoria } from "./cache.js";
import { criarServicoProbabilidade, type ResultadoHistorico } from "./servico.js";
import type { AgregadoParaEstimativa, ChaveAgregado, RepositorioProbabilidade } from "./repositorio.js";

function repositorioFake(agregado: AgregadoParaEstimativa | null = { opcoesRecebidas: 100, confirmadas: 30, notaDeCorte: 40 }) {
  const chamadasAgregado: ChaveAgregado[] = [];
  const chamadasContexto: string[] = [];
  const repositorio: RepositorioProbabilidade = {
    async buscarAgregado(chave) {
      chamadasAgregado.push(chave);
      return agregado;
    },
    async buscarContextoMicroarea(unidadeId) {
      chamadasContexto.push(unidadeId);
      return { pMicroarea: 0.25, amostraMicroarea: 1000 };
    },
  };
  return { repositorio, chamadasAgregado, chamadasContexto };
}

function pedido(parcial: Partial<PedidoProbabilidade> = {}): PedidoProbabilidade {
  return {
    ano: 2025,
    unidadeId: "1001",
    grupamento: "BERCARIO",
    horario: "INTEGRAL",
    pontuacaoTotal: 51,
    somaMaximaDaRegua: 100,
    ordemOpcao: 1,
    enderecos: [],
    ...parcial,
  };
}

describe("criarServicoProbabilidade", () => {
  it("devolve uma Probabilidade por pedido, na mesma ordem", async () => {
    const { repositorio } = repositorioFake();
    const servico = criarServicoProbabilidade(repositorio);
    const resultado = await servico.calcular([
      pedido({ unidadeId: "1001" }),
      pedido({ unidadeId: "1002" }),
    ]);
    expect(resultado).toHaveLength(2);
    for (const p of resultado) {
      expect(p.p).toBeGreaterThanOrEqual(0);
      expect(p.p).toBeLessThanOrEqual(1);
      expect(p.explicacao.length).toBeGreaterThan(0);
    }
  });

  it("lote com 6 pedidos na mesma unidade/grupamento/horario faz uma única leitura ao repositório (sem N+1)", async () => {
    const { repositorio, chamadasAgregado, chamadasContexto } = repositorioFake();
    const servico = criarServicoProbabilidade(repositorio);
    const seis = Array.from({ length: 6 }, () => pedido({ unidadeId: "1001" }));
    await servico.calcular(seis);
    expect(chamadasAgregado).toHaveLength(1);
    expect(chamadasContexto).toHaveLength(1);
  });

  it("lote com unidades diferentes faz uma leitura por unidade distinta, não por pedido", async () => {
    const { repositorio, chamadasAgregado } = repositorioFake();
    const servico = criarServicoProbabilidade(repositorio);
    await servico.calcular([
      pedido({ unidadeId: "1001" }),
      pedido({ unidadeId: "1001" }),
      pedido({ unidadeId: "1002" }),
    ]);
    expect(chamadasAgregado).toHaveLength(2);
  });

  it("cache quente não volta ao repositório para a mesma chave", async () => {
    const { repositorio, chamadasAgregado } = repositorioFake();
    const cache = criarCacheEmMemoria<ResultadoHistorico>(60_000);
    const servico = criarServicoProbabilidade(repositorio, cache);
    await servico.calcular([pedido({ unidadeId: "1001" })]);
    await servico.calcular([pedido({ unidadeId: "1001" })]);
    expect(chamadasAgregado).toHaveLength(1);
  });

  it("cache invalidado por (unidadeId, grupamento, horario) não afeta outras chaves", async () => {
    const { repositorio, chamadasAgregado } = repositorioFake();
    const cache = criarCacheEmMemoria<ResultadoHistorico>(60_000);
    const servico = criarServicoProbabilidade(repositorio, cache);
    await servico.calcular([pedido({ unidadeId: "1001" }), pedido({ unidadeId: "1002" })]);
    cache.invalidar({ ano: 2025, unidadeId: "1001", grupamento: "BERCARIO", horario: "INTEGRAL" });
    await servico.calcular([pedido({ unidadeId: "1001" }), pedido({ unidadeId: "1002" })]);
    // 1001 foi invalidada (releu), 1002 continuou em cache (não releu):
    // 2 leituras iniciais + 1 releitura de 1001 = 3.
    expect(chamadasAgregado).toHaveLength(3);
  });

  it("p95 de 1000 chamadas com cache quente fica abaixo de 150ms", async () => {
    const { repositorio } = repositorioFake();
    const servico = criarServicoProbabilidade(repositorio);
    await servico.calcular([pedido({ unidadeId: "1001" })]); // esquenta o cache

    const duracoes: number[] = [];
    for (let i = 0; i < 1000; i += 1) {
      const inicio = performance.now();
      await servico.calcular([pedido({ unidadeId: "1001" })]);
      duracoes.push(performance.now() - inicio);
    }
    duracoes.sort((a, b) => a - b);
    const p95 = duracoes[Math.floor(duracoes.length * 0.95)]!;
    expect(p95).toBeLessThan(150);
  });

  it("unidade sem agregado (histórico ausente) não lança e cai para o contexto da microárea", async () => {
    const { repositorio } = repositorioFake(null);
    const servico = criarServicoProbabilidade(repositorio);
    const [resultado] = await servico.calcular([pedido({ unidadeId: "9999" })]);
    expect(resultado!.baseadoEm).toBe("SEM_BASE");
    expect(resultado!.amostra).toBe(0);
  });

  it("calculadoEm vem do relógio injetado, nunca de Date.now() interno", async () => {
    const { repositorio } = repositorioFake();
    const relogioFixo = vi.fn(() => new Date("2025-06-01T12:00:00.000Z"));
    const servico = criarServicoProbabilidade(repositorio, undefined, relogioFixo);
    const [resultado] = await servico.calcular([pedido()]);
    expect(resultado!.calculadoEm).toBe("2025-06-01T12:00:00.000Z");
    expect(relogioFixo).toHaveBeenCalled();
  });
});
