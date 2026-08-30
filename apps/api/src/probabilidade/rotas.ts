import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { PedidoProbabilidade } from "@creche/contracts";
import type { ServicoProbabilidade } from "./servico.js";

// "lote, até 6 opções por chamada" (B-05) — mesmo teto do formulário de
// inscrição (5 opções + a linha residual de opção 6 vista em §4).
const CorpoLote = z.object({ pedidos: z.array(PedidoProbabilidade).min(1).max(6) });

export function registrarRotasProbabilidade(app: FastifyInstance, servico: ServicoProbabilidade): void {
  app.post("/probabilidade", async (req, reply) => {
    const corpo = CorpoLote.safeParse(req.body);
    if (!corpo.success) {
      reply.code(400);
      return { erro: "pedido inválido", detalhes: corpo.error.issues };
    }
    return servico.calcular(corpo.data.pedidos);
  });
}
