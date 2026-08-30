import type { Grupamento } from "@creche/contracts";

// Este é o ranking que a família vê NA HORA DE ESCOLHER — não confundir com
// o `scoreCasamento` de D-06, que o sistema usa NA HORA DE ALOCAR. São dois
// rankings com propósitos diferentes; este pacote nunca é importado por
// `packages/core-alocacao` (garantido por ranking.test.ts).

export interface PesosRanking {
  readonly wProbabilidade: number;
  readonly wDistancia: number;
}

/**
 * 🟡 B-3 — decisão de produto confirmada com o usuário em 2026-08-30:
 * equilibrado (50/50) até a SME decidir diferente. Configurável em runtime
 * via o parâmetro `pesos` de `rankearPorProximidadeEProbabilidade` — nunca
 * hardcoded dentro da função.
 */
export const PESOS_RANKING_PADRAO: PesosRanking = { wProbabilidade: 0.5, wDistancia: 0.5 };

// Escala de decaimento da proximidade: a 5km, o fator de proximidade já
// caiu à metade. Não é tempo de deslocamento (B-10: "não implemente antes
// de comprovar que Haversine ordena mal") — só normaliza km para [0,1]
// comparável ao `p` de probabilidade.
const ESCALA_DECAIMENTO_KM = 5;

function fatorProximidade(distanciaKm: number): number {
  return 1 / (1 + distanciaKm / ESCALA_DECAIMENTO_KM);
}

export interface ItemRankeavel {
  readonly unidadeId: string;
  readonly grupamentosOferecidos: readonly Grupamento[];
  readonly p: number;
  readonly distanciaKm: number | null;
  readonly enderecoMaisProximoId: string | null;
}

export interface ItemRanking {
  readonly unidadeId: string;
  readonly posicao: number;
  readonly score: number;
  readonly p: number;
  readonly distanciaKm: number | null;
  readonly semGeo: boolean;
  readonly enderecoMaisProximoId: string | null;
  readonly motivo: string;
}

function formatarPct(valor: number): string {
  return `${(valor * 100).toFixed(0)}%`;
}

/**
 * Ranking por proximidade e probabilidade, para a família decidir — nunca
 * usado para alocar (isso é D-06). `score = w_p·p + w_d·f(distância)`.
 * Unidade que não oferece `grupamentoAlvo` não aparece. Sem geolocalização
 * (`distanciaKm: null`), a unidade aparece no fim, marcada, e não entra na
 * comparação por score com as demais.
 */
export function rankearPorProximidadeEProbabilidade(
  itens: readonly ItemRankeavel[],
  grupamentoAlvo: Grupamento,
  pesos: PesosRanking = PESOS_RANKING_PADRAO,
): ItemRanking[] {
  const elegiveis = itens.filter((item) => item.grupamentosOferecidos.includes(grupamentoAlvo));

  const comScore = elegiveis.map((item) => {
    const semGeo = item.distanciaKm === null;
    const proximidade = semGeo ? null : fatorProximidade(item.distanciaKm!);
    const score = semGeo
      ? pesos.wProbabilidade * item.p
      : pesos.wProbabilidade * item.p + pesos.wDistancia * proximidade!;
    const motivo = semGeo
      ? `score ${score.toFixed(3)} = ${pesos.wProbabilidade}×p(${formatarPct(item.p)}) — sem geolocalização, proximidade não entrou`
      : `score ${score.toFixed(3)} = ${pesos.wProbabilidade}×p(${formatarPct(item.p)}) + ${pesos.wDistancia}×proximidade(${item.distanciaKm!.toFixed(1)}km)`;
    return { item, semGeo, score, motivo };
  });

  // Unidades sem geo vão pro fim, ordenadas de forma estável entre si (por p);
  // as demais ordenam por score, maior primeiro; empate desempata por
  // unidadeId — nunca pela ordem de iteração de um Map.
  comScore.sort((a, b) => {
    if (a.semGeo !== b.semGeo) return a.semGeo ? 1 : -1;
    if (a.semGeo && b.semGeo) return b.item.p - a.item.p || a.item.unidadeId.localeCompare(b.item.unidadeId);
    return b.score - a.score || a.item.unidadeId.localeCompare(b.item.unidadeId);
  });

  return comScore.map((entrada, indice) => ({
    unidadeId: entrada.item.unidadeId,
    posicao: indice + 1,
    score: entrada.score,
    p: entrada.item.p,
    distanciaKm: entrada.item.distanciaKm,
    semGeo: entrada.semGeo,
    enderecoMaisProximoId: entrada.item.enderecoMaisProximoId,
    motivo: entrada.motivo,
  }));
}
