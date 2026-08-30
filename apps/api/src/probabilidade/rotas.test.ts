import { describe, expect, it } from "vitest";
import Fastify from "fastify";
import { Probabilidade, type PedidoProbabilidade } from "@creche/contracts";
import { registrarRotasProbabilidade } from "./rotas.js";
import { criarServicoProbabilidade } from "./servico.js";
import type { RepositorioProbabilidade } from "./repositorio.js";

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

function criarAppTeste() {
  const repositorio: RepositorioProbabilidade = {
    async buscarAgregado() {
      return { opcoesRecebidas: 180, confirmadas: 47, notaDeCorte: 53 };
    },
    async buscarContextoMicroarea() {
      return { pMicroarea: 0.3, amostraMicroarea: 5000 };
    },
  };
  const app = Fastify();
  registrarRotasProbabilidade(app, criarServicoProbabilidade(repositorio));
  return app;
}

describe("POST /probabilidade", () => {
  it("aceita um lote e devolve uma Probabilidade válida por pedido", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/probabilidade",
      payload: { pedidos: [pedido()] },
    });
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.json();
    expect(corpo).toHaveLength(1);
    expect(Probabilidade.safeParse(corpo[0]).success).toBe(true);
  });

  it("aceita lote de 6 opções em uma única chamada", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/probabilidade",
      payload: { pedidos: Array.from({ length: 6 }, (_, i) => pedido({ unidadeId: String(1001 + i) })) },
    });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toHaveLength(6);
  });

  it("rejeita lote com mais de 6 opções", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/probabilidade",
      payload: { pedidos: Array.from({ length: 7 }, () => pedido()) },
    });
    expect(resposta.statusCode).toBe(400);
  });

  it("rejeita pedido vazio", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/probabilidade",
      payload: { pedidos: [] },
    });
    expect(resposta.statusCode).toBe(400);
  });

  it("rejeita corpo que não valida contra PedidoProbabilidade", async () => {
    const app = criarAppTeste();
    const resposta = await app.inject({
      method: "POST",
      url: "/probabilidade",
      payload: { pedidos: [{ unidadeId: "1001" }] },
    });
    expect(resposta.statusCode).toBe(400);
  });
});
