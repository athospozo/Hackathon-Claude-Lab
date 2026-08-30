import { gerarReguaCompleta } from "./geradores/regua.js";
import { gerarUnidadesComGeo, gerarUnidadesSemGeo } from "./geradores/unidades.js";
import { gerarMicroareas, gerarNascidosVivos, gerarOfertaVagas } from "./geradores/territorio.js";
import { gerarInscricoesDoAno } from "./geradores/inscricoes.js";
import { gerarCasosLimite } from "./geradores/casosLimite.js";
import { gerarCamposNovos } from "./geradores/camposNovos.js";
import { gerarFilaClassificada } from "./geradores/fila.js";
import { gerarCasosLimiteSelecao } from "./geradores/selecao.js";

// Ordem importa: campos-novos, fila-classificada e casos-limite-selecao lêem
// de volta o JSON que os geradores anteriores já escreveram em data/, em vez
// de reabrir os arquivos brutos — mais rápido e mantém as fixtures
// derivadas consistentes com as fixtures de base.
async function main(): Promise<void> {
  console.log("regua-completa.json");
  await gerarReguaCompleta();

  console.log("unidades-com-geo.json / unidades-sem-geo.json");
  await gerarUnidadesComGeo();
  await gerarUnidadesSemGeo();

  console.log("microareas.json");
  await gerarMicroareas();

  console.log("nascidos-vivos.json");
  await gerarNascidosVivos();

  console.log("oferta-vagas.json");
  await gerarOfertaVagas();

  console.log("inscricoes-2025.json");
  await gerarInscricoesDoAno(2025, "inscricoes-2025.json");

  console.log("inscricoes-2024.json");
  await gerarInscricoesDoAno(2024, "inscricoes-2024.json");

  console.log("casos-limite.json");
  await gerarCasosLimite();

  console.log("campos-novos.json");
  await gerarCamposNovos();

  console.log("fila-classificada.json");
  await gerarFilaClassificada();

  console.log("casos-limite-selecao.json");
  await gerarCasosLimiteSelecao();

  console.log("\npnpm -F @creche/fixtures run gerar concluído.");
}

await main();
