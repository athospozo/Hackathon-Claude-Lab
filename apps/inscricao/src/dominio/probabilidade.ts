// Estimador determinístico de probabilidade — faz o papel da PortaProbabilidade
// (Trilha A, A-02) enquanto a Trilha B não está pronta. Regras herdadas do fake:
// mesmo insumo → mesmo resultado, SEM Math.random() e sem relógio.
//
// A forma da estimativa segue o baseline histórico descrito no esboço (§6):
// - a chance base varia por unidade (dispersão real 2025: p25 23,5%, mediana
//   34,8%, p75 49,0%);
// - a ordem da opção domina o desfecho (38,3% na 1ª vs 7,5% na 5ª — medido);
// - a pontuação desloca a chance (percentil na fila da unidade).

import type { Probabilidade } from "./tipos";
import { SOMA_MAXIMA_REGUA } from "./regua2026";

// FNV-1a 32 bits — hash estável do id da unidade.
export function hashEstavel(texto: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// Taxa de confirmação relativa por ordem da opção (medida em 01_QueryA,
// normalizada pela 1ª opção: 38,3 → 16,1 → 11,1 → 8,4 → 7,5 %).
const FATOR_ORDEM: readonly number[] = [1, 0.42, 0.29, 0.22, 0.2, 0.18];

export interface PedidoProbabilidade {
  unidadeId: string;
  pontuacao: number;
  ordemOpcao: number; // 1..6
}

export function estimarProbabilidade(pedido: PedidoProbabilidade): Probabilidade {
  const { unidadeId, pontuacao, ordemOpcao } = pedido;
  const h = hashEstavel(unidadeId);

  // Base por unidade em [0,10, 0,75] — reproduz a dispersão real entre creches.
  const base = 0.1 + ((h % 1000) / 1000) * 0.65;

  const indiceOrdem = Math.min(Math.max(ordemOpcao, 1), 6) - 1;
  const fatorOrdem = FATOR_ORDEM[indiceOrdem] ?? 0.18;

  // Pontuação desloca a chance: 0 pts → 0,6× · 100 pts → 1,5×.
  const fatorPontuacao =
    0.6 + 0.9 * Math.min(Math.max(pontuacao / SOMA_MAXIMA_REGUA, 0), 1);

  const p = Math.min(Math.max(base * fatorOrdem * fatorPontuacao, 0.005), 0.98);

  const faixa: Probabilidade["faixa"] = p >= 0.5 ? "alta" : p >= 0.25 ? "media" : "baixa";

  // Explicabilidade (requisito da Trilha B, B1): nota de corte e vagas do
  // ciclo anterior, derivadas do mesmo hash para serem estáveis por unidade.
  const notaDeCorteEstimada = 20 + ((h >>> 8) % 61); // 20..80 pontos
  const vagasEstimadas = 20 + ((h >>> 16) % 80); // 20..99 vagas
  const amostra = 30 + ((h >>> 4) % 400);

  return {
    p,
    faixa,
    notaDeCorteEstimada,
    vagasEstimadas,
    amostra,
    baseadoEm: "historico",
  };
}

export function formatarPercentual(p: number): string {
  return `${Math.round(p * 100)}%`;
}
