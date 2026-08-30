import { describe, expect, it } from "vitest";
import { estimarBaseline, type EstimativaBaseline } from "@creche/core-probabilidade";
import { criarArmazenamentoEmMemoria, estadoVazio } from "./estado.js";
import { rodarRecalculo, type AtualizacaoCiclo, type CacheInvalidavelPorChave, type FonteDadosCiclo } from "./job.js";

const HISTORICO: EstimativaBaseline = estimarBaseline(
  { opcoesRecebidas: 500, confirmadas: 150 },
  { pMicroarea: 0.3, amostraMicroarea: 1000 },
);

function fonteFixa(atualizacoes: readonly AtualizacaoCiclo[]): FonteDadosCiclo {
  return { async buscarAtualizacoes() { return atualizacoes; } };
}

function cacheContando(): CacheInvalidavelPorChave & { chamadas: string[] } {
  const chamadas: string[] = [];
  return { chamadas, invalidar: (chave) => chamadas.push(chave) };
}

const HISTORICO_POR_CHAVE = new Map([["u1|BERCARIO|INTEGRAL", HISTORICO]]);

describe("rodarRecalculo", () => {
  it("recalcula e publica um novo estado com a chave afetada", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    const cache = cacheContando();
    const resultado = await rodarRecalculo(
      armazenamento,
      HISTORICO_POR_CHAVE,
      fonteFixa([{ chave: "u1|BERCARIO|INTEGRAL", nAtual: 10, pCicloAtual: 0.5 }]),
      cache,
    );
    expect(resultado.unidadesAfetadas).toEqual(["u1|BERCARIO|INTEGRAL"]);
    expect(armazenamento.ler().porChave.get("u1|BERCARIO|INTEGRAL")).toBeDefined();
  });

  it("é idempotente: rodar 3× com o mesmo ciclo produz o mesmo estado final (exceto versão/timestamp)", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    const cache = cacheContando();
    const fonte = fonteFixa([{ chave: "u1|BERCARIO|INTEGRAL", nAtual: 10, pCicloAtual: 0.5 }]);

    await rodarRecalculo(armazenamento, HISTORICO_POR_CHAVE, fonte, cache);
    const primeiraEstimativa = armazenamento.ler().porChave.get("u1|BERCARIO|INTEGRAL");
    await rodarRecalculo(armazenamento, HISTORICO_POR_CHAVE, fonte, cache);
    await rodarRecalculo(armazenamento, HISTORICO_POR_CHAVE, fonte, cache);
    const terceiraEstimativa = armazenamento.ler().porChave.get("u1|BERCARIO|INTEGRAL");

    expect(terceiraEstimativa!.p).toBe(primeiraEstimativa!.p);
    expect(terceiraEstimativa!.w).toBe(primeiraEstimativa!.w);
  });

  it("invalida no cache só as chaves afetadas, não o cache inteiro", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    const cache = cacheContando();
    const historico = new Map([
      ["u1|BERCARIO|INTEGRAL", HISTORICO],
      ["u2|BERCARIO|INTEGRAL", HISTORICO],
    ]);
    await rodarRecalculo(
      armazenamento,
      historico,
      fonteFixa([{ chave: "u1|BERCARIO|INTEGRAL", nAtual: 5, pCicloAtual: 0.4 }]),
      cache,
    );
    expect(cache.chamadas).toEqual(["u1|BERCARIO|INTEGRAL"]);
  });

  it("chave sem baseline conhecido é ignorada, sem lançar", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    const cache = cacheContando();
    const resultado = await rodarRecalculo(
      armazenamento,
      new Map(), // nenhum histórico conhecido
      fonteFixa([{ chave: "desconhecida", nAtual: 5, pCicloAtual: 0.4 }]),
      cache,
    );
    expect(resultado.unidadesAfetadas).toEqual([]);
  });

  it("recálculo concorrente com leitura nunca serve estado parcial", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    const cache = cacheContando();
    const chaves = Array.from({ length: 50 }, (_, i) => `u${i}|BERCARIO|INTEGRAL`);
    const historico = new Map(chaves.map((c) => [c, HISTORICO]));
    const atualizacoes = chaves.map((chave) => ({ chave, nAtual: 5, pCicloAtual: 0.4 }));

    const promessaRecalculo = rodarRecalculo(armazenamento, historico, fonteFixa(atualizacoes), cache);
    // Qualquer leitura feita enquanto o recálculo ainda está em andamento
    // (antes do await resolver) tem que ver 0 ou todas as 50 chaves — nunca
    // um número parcial, porque `publicar` só troca a referência de uma vez.
    const leituraDuranteRecalculo = armazenamento.ler().porChave.size;
    expect(leituraDuranteRecalculo === 0 || leituraDuranteRecalculo === 50).toBe(true);

    await promessaRecalculo;
    expect(armazenamento.ler().porChave.size).toBe(50);
  });

  it("falha no meio (fonte de dados lança) deixa o estado anterior íntegro", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    await rodarRecalculo(
      armazenamento,
      HISTORICO_POR_CHAVE,
      fonteFixa([{ chave: "u1|BERCARIO|INTEGRAL", nAtual: 10, pCicloAtual: 0.5 }]),
      cacheContando(),
    );
    const estadoAntesDaFalha = armazenamento.ler();

    const fonteQueLanca: FonteDadosCiclo = {
      async buscarAtualizacoes() {
        throw new Error("fonte de dados indisponível");
      },
    };
    await expect(
      rodarRecalculo(armazenamento, HISTORICO_POR_CHAVE, fonteQueLanca, cacheContando()),
    ).rejects.toThrow();

    expect(armazenamento.ler()).toBe(estadoAntesDaFalha);
  });

  it("carga: recálculo completo de 836 unidades em menos de 60s", async () => {
    const armazenamento = criarArmazenamentoEmMemoria();
    const cache = cacheContando();
    const chaves = Array.from({ length: 836 }, (_, i) => `u${i}|BERCARIO|INTEGRAL`);
    const historico = new Map(chaves.map((c) => [c, HISTORICO]));
    const atualizacoes = chaves.map((chave) => ({ chave, nAtual: 10, pCicloAtual: 0.4 }));

    const inicio = performance.now();
    await rodarRecalculo(armazenamento, historico, fonteFixa(atualizacoes), cache);
    const duracaoMs = performance.now() - inicio;

    expect(duracaoMs).toBeLessThan(60_000);
    expect(armazenamento.ler().porChave.size).toBe(836);
  });

  it("estado vazio inicial tem versão 0", () => {
    expect(estadoVazio().versao).toBe(0);
  });
});
