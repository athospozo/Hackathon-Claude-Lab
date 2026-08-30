import { fileURLToPath } from "node:url";

export const DIR_FIXTURES = fileURLToPath(new URL("../data/", import.meta.url));

export const CAMINHOS_FIXTURES = {
  reguaCompleta: `${DIR_FIXTURES}regua-completa.json`,
  inscricoes2025: `${DIR_FIXTURES}inscricoes-2025.json`,
  inscricoes2024: `${DIR_FIXTURES}inscricoes-2024.json`,
  unidadesComGeo: `${DIR_FIXTURES}unidades-com-geo.json`,
  unidadesSemGeo: `${DIR_FIXTURES}unidades-sem-geo.json`,
  casosLimite: `${DIR_FIXTURES}casos-limite.json`,
  microareas: `${DIR_FIXTURES}microareas.json`,
  nascidosVivos: `${DIR_FIXTURES}nascidos-vivos.json`,
  ofertaVagas: `${DIR_FIXTURES}oferta-vagas.json`,
  filaClassificada: `${DIR_FIXTURES}fila-classificada.json`,
  camposNovos: `${DIR_FIXTURES}campos-novos.json`,
  casosLimiteSelecao: `${DIR_FIXTURES}casos-limite-selecao.json`,
} as const;
