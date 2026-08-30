import Fastify from "fastify";
import { registrarRotasProbabilidade } from "./probabilidade/rotas.js";
import { criarRepositorioFixtures } from "./probabilidade/repositorioFixtures.js";
import { criarServicoProbabilidade } from "./probabilidade/servico.js";
import type { ServicoProbabilidade } from "./probabilidade/servico.js";

const PORTA = Number(process.env["PORT"] ?? 3333);

export function criarApp(servicoProbabilidade?: ServicoProbabilidade) {
  const app = Fastify({ logger: true });

  app.get("/health", async () => ({ status: "ok" }));
  registrarRotasProbabilidade(app, servicoProbabilidade ?? criarServicoProbabilidade(criarRepositorioFixtures()));

  return app;
}

async function main(): Promise<void> {
  const app = criarApp();
  await app.listen({ port: PORTA, host: "0.0.0.0" });
}

// Evita subir o servidor quando o arquivo é importado por teste — só roda
// quando é o processo principal (`tsx src/index.ts` / `tsx watch`).
if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  await main();
}
