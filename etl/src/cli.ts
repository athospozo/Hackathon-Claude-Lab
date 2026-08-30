import { carregarQueryA } from "./fontes/queryA.js";
import { carregarQueryB } from "./fontes/queryB.js";
import { carregarQueryC } from "./fontes/queryC.js";
import { carregarUnidades04 } from "./fontes/unidades04.js";
import { carregarUnidadesGeo } from "./fontes/unidadesGeo.js";
import { carregarMicroareas } from "./fontes/microareas.js";
import { carregarNascidosVivos } from "./fontes/nascidosVivos.js";
import { carregarOfertaVagas } from "./fontes/ofertaVagas.js";
import { rodarVerify } from "./verify.js";

const CARREGADORES: Record<string, () => Promise<unknown>> = {
  queryA: carregarQueryA,
  queryB: carregarQueryB,
  queryC: carregarQueryC,
  unidades04: carregarUnidades04,
  unidadesGeo: carregarUnidadesGeo,
  microareas: carregarMicroareas,
  nascidosVivos: carregarNascidosVivos,
  ofertaVagas: carregarOfertaVagas,
};

async function main(): Promise<void> {
  const [comando, ...resto] = process.argv.slice(2);

  if (comando === "verify") {
    await rodarVerify();
    return;
  }

  if (comando === "load") {
    const fonteArg = resto.find((a) => a.startsWith("--fonte="));
    const fonte = fonteArg?.split("=")[1];
    if (!fonte) {
      console.log(`uso: load --fonte=<${Object.keys(CARREGADORES).join("|")}|todas>`);
      process.exitCode = 1;
      return;
    }
    const alvos = fonte === "todas" ? Object.keys(CARREGADORES) : [fonte];
    for (const nome of alvos) {
      const carregar = CARREGADORES[nome];
      if (!carregar) {
        console.log(`fonte desconhecida: ${nome}`);
        process.exitCode = 1;
        continue;
      }
      console.log(`--- carregando ${nome} ---`);
      const resumo = await carregar();
      console.log(JSON.stringify(resumo, null, 2));
    }
    return;
  }

  console.log("uso: load --fonte=<nome> | verify");
  process.exitCode = 1;
}

await main();
