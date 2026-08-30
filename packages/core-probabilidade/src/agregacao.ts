import type { Grupamento, Horario, Situacao, UnidadeId } from "@creche/contracts";

// Uma linha do histórico (2021–2025), já no grão de "opção de creche
// escolhida" — mesma unidade de análise da 01_QueryA depois do ETL.
//
// `pontuacaoTotal` fica de fora até a Trilha A entregar o motor de pontuação
// (régua versionada sobre 02_QueryB/03_QueryC — README de execução, "Régua,
// pontuação... dono único: A"). Sem ele `notaDeCorte` não pode ser calculado
// honestamente; ver nota em `agregarHistorico`.
export interface OpcaoHistorica {
  ano: number;
  unidadeId: UnidadeId;
  grupamento: Grupamento;
  horario: Horario;
  ordemOpcao: number;
  situacao: Situacao;
  pontuacaoTotal?: number | null;
}

export interface AgregadoUnidade {
  ano: number;
  unidadeId: UnidadeId;
  grupamento: Grupamento;
  horario: Horario;
  opcoesRecebidas: number;
  confirmadas: number;
  taxaBruta: number;
  /** Menor pontuação entre as admitidas. `null` sem `pontuacaoTotal` no histórico. */
  notaDeCorte: number | null;
}

function chaveAgregado(o: Pick<OpcaoHistorica, "ano" | "unidadeId" | "grupamento" | "horario">): string {
  return `${o.ano}|${o.unidadeId}|${o.grupamento}|${o.horario}`;
}

/** Materializa (ano, unidadeId, grupamento, horario) → estatísticas históricas. Função pura, B-02. */
export function agregarHistorico(opcoes: readonly OpcaoHistorica[]): AgregadoUnidade[] {
  interface Acumulador {
    ano: number;
    unidadeId: UnidadeId;
    grupamento: Grupamento;
    horario: Horario;
    opcoesRecebidas: number;
    confirmadas: number;
    notasAdmitidas: number[];
  }
  const grupos = new Map<string, Acumulador>();

  for (const o of opcoes) {
    const k = chaveAgregado(o);
    const acc = grupos.get(k) ?? {
      ano: o.ano,
      unidadeId: o.unidadeId,
      grupamento: o.grupamento,
      horario: o.horario,
      opcoesRecebidas: 0,
      confirmadas: 0,
      notasAdmitidas: [],
    };
    acc.opcoesRecebidas += 1;
    if (o.situacao === "CONFIRMADO") {
      acc.confirmadas += 1;
      if (o.pontuacaoTotal != null) acc.notasAdmitidas.push(o.pontuacaoTotal);
    }
    grupos.set(k, acc);
  }

  return [...grupos.values()].map((acc) => ({
    ano: acc.ano,
    unidadeId: acc.unidadeId,
    grupamento: acc.grupamento,
    horario: acc.horario,
    opcoesRecebidas: acc.opcoesRecebidas,
    confirmadas: acc.confirmadas,
    taxaBruta: acc.confirmadas / acc.opcoesRecebidas,
    notaDeCorte: acc.notasAdmitidas.length > 0 ? Math.min(...acc.notasAdmitidas) : null,
  }));
}

export interface TaxaPorOrdem {
  ordemOpcao: number;
  linhas: number;
  confirmadas: number;
  taxa: number;
}

/** Taxa de confirmação por ordem da opção — fator mais forte já medido (§4). */
export function taxaPorOrdemOpcao(
  opcoes: readonly Pick<OpcaoHistorica, "ordemOpcao" | "situacao">[],
): TaxaPorOrdem[] {
  const grupos = new Map<number, { linhas: number; confirmadas: number }>();
  for (const o of opcoes) {
    const acc = grupos.get(o.ordemOpcao) ?? { linhas: 0, confirmadas: 0 };
    acc.linhas += 1;
    if (o.situacao === "CONFIRMADO") acc.confirmadas += 1;
    grupos.set(o.ordemOpcao, acc);
  }
  return [...grupos.entries()]
    .map(([ordemOpcao, acc]) => ({ ordemOpcao, ...acc, taxa: acc.confirmadas / acc.linhas }))
    .sort((a, b) => a.ordemOpcao - b.ordemOpcao);
}

export interface TaxaPorAno {
  ano: number;
  inscricoes: number;
  comAoMenosUmaConfirmada: number;
  taxa: number;
}

/** Taxa de inscrições (não opções) com ao menos uma confirmação, por ano. */
export function taxaConfirmacaoPorAno(
  opcoes: readonly { ano: number; inscricaoId: string; situacao: Situacao }[],
): TaxaPorAno[] {
  const porAno = new Map<number, Map<string, boolean>>();
  for (const o of opcoes) {
    const inscricoes = porAno.get(o.ano) ?? new Map<string, boolean>();
    const jaConfirmada = inscricoes.get(o.inscricaoId) ?? false;
    inscricoes.set(o.inscricaoId, jaConfirmada || o.situacao === "CONFIRMADO");
    porAno.set(o.ano, inscricoes);
  }
  return [...porAno.entries()]
    .map(([ano, inscricoes]) => {
      const total = inscricoes.size;
      const comConfirmada = [...inscricoes.values()].filter(Boolean).length;
      return { ano, inscricoes: total, comAoMenosUmaConfirmada: comConfirmada, taxa: comConfirmada / total };
    })
    .sort((a, b) => a.ano - b.ano);
}

export interface PercentisTaxa {
  totalUnidades: number;
  unidadesComAmostraMinima: number;
  min: number;
  p25: number;
  mediana: number;
  p75: number;
  max: number;
}

/** Percentil linear (interpolado), mesma convenção do numpy/pandas default. */
function percentilLinear(valoresOrdenados: readonly number[], p: number): number {
  if (valoresOrdenados.length === 1) return valoresOrdenados[0]!;
  const indice = p * (valoresOrdenados.length - 1);
  const inferior = Math.floor(indice);
  const superior = Math.ceil(indice);
  const fracao = indice - inferior;
  const vInf = valoresOrdenados[inferior]!;
  const vSup = valoresOrdenados[superior]!;
  return vInf + (vSup - vInf) * fracao;
}

/** Dispersão da taxa bruta entre unidades, restrita às com amostra mínima (§4). */
export function percentisTaxaBruta(agregados: readonly AgregadoUnidade[], amostraMinima: number): PercentisTaxa {
  const comAmostra = agregados.filter((a) => a.opcoesRecebidas >= amostraMinima);
  const taxas = comAmostra.map((a) => a.taxaBruta).sort((a, b) => a - b);
  if (taxas.length === 0) {
    return {
      totalUnidades: agregados.length,
      unidadesComAmostraMinima: 0,
      min: 0,
      p25: 0,
      mediana: 0,
      p75: 0,
      max: 0,
    };
  }
  return {
    totalUnidades: agregados.length,
    unidadesComAmostraMinima: taxas.length,
    min: taxas[0]!,
    p25: percentilLinear(taxas, 0.25),
    mediana: percentilLinear(taxas, 0.5),
    p75: percentilLinear(taxas, 0.75),
    max: taxas[taxas.length - 1]!,
  };
}
