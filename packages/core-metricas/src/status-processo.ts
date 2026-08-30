// D-04 — definição CANÔNICA das 6 estatísticas do Status do Processo.
// Trilha C (C-11) e os painéis de D-12/D-13 CONSOMEM daqui, nunca recalculam.
// Duas definições de "vaga ociosa" no mesmo sistema = dois números
// diferentes na mesma reunião = o painel perde a confiança.
//
// Função pura: relógio, dado e escopo entram por parâmetro. Sem I/O.

import type { EstadoInscricao, EstadoOpcao, StatusDoProcesso } from "@creche/contracts";

export type TipoEscopo = "UNIDADE" | "MICROAREA" | "CRE" | "MUNICIPIO";

export interface EscopoMetrica {
  tipo: TipoEscopo;
  id: string; // unidadeId | código de microárea | número da CRE (como string) | "" para MUNICIPIO
}

export interface InfoUnidade {
  unidadeId: string;
  cre: number;
  microarea: string | null; // null = unidade sem microárea (51 casos, §5.6) — cai só na agregação por CRE
}

export interface FatoOferta {
  unidadeId: string;
  vagasTotais: number;
  vagasReservadas: number;
}

export interface FatoOpcao {
  inscricaoId: string;
  unidadeId: string;
  estado: EstadoOpcao;
  prazoVigente: boolean; // só importa quando estado === ALOCADA_AGUARDANDO_RESPONSAVEL
}

export interface FatoInscricao {
  inscricaoId: string;
  estado: EstadoInscricao;
}

export interface FatosDoCiclo {
  ciclo: string;
  unidades: readonly InfoUnidade[];
  ofertas: readonly FatoOferta[];
  opcoes: readonly FatoOpcao[];
  inscricoes: readonly FatoInscricao[];
}

function unidadesDoEscopo(escopo: EscopoMetrica, unidades: readonly InfoUnidade[]): Set<string> {
  switch (escopo.tipo) {
    case "MUNICIPIO":
      return new Set(unidades.map((u) => u.unidadeId));
    case "CRE":
      return new Set(
        unidades.filter((u) => String(u.cre) === escopo.id).map((u) => u.unidadeId),
      );
    case "MICROAREA":
      return new Set(
        unidades.filter((u) => u.microarea === escopo.id).map((u) => u.unidadeId),
      );
    case "UNIDADE":
      return new Set(unidades.filter((u) => u.unidadeId === escopo.id).map((u) => u.unidadeId));
  }
}

/**
 * Calcula as 6 estatísticas do Status do Processo para um escopo (unidade,
 * microárea, CRE ou município). `agora` e `interpretacaoValidada` entram
 * por parâmetro — nada de `Date.now()` nem de suposição sobre a régua 🟡 D-5.
 */
export function statusDoProcesso(
  escopo: EscopoMetrica,
  fatos: FatosDoCiclo,
  agora: string,
  interpretacaoValidada = false,
): StatusDoProcesso {
  const idsUnidades = unidadesDoEscopo(escopo, fatos.unidades);

  const ofertasDoEscopo = fatos.ofertas.filter((o) => idsUnidades.has(o.unidadeId));
  const opcoesDoEscopo = fatos.opcoes.filter((o) => idsUnidades.has(o.unidadeId));

  const vagasTotais = ofertasDoEscopo.reduce((soma, o) => soma + o.vagasTotais, 0);
  const vagasReservadas = ofertasDoEscopo.reduce((soma, o) => soma + o.vagasReservadas, 0);

  const matriculados = opcoesDoEscopo.filter((o) => o.estado === "MATRICULADA").length;
  const alocadosAguardandoResponsavel = opcoesDoEscopo.filter(
    (o) => o.estado === "ALOCADA_AGUARDANDO_RESPONSAVEL" && o.prazoVigente,
  ).length;
  const recusas = opcoesDoEscopo.filter((o) => o.estado === "RECUSADA_PELO_RESPONSAVEL").length;

  // Ociosa desconta reserva viva; nunca fica negativa — overbooking vira
  // sobrealocação, exposta, nunca escondida com Math.max(0, ...) silencioso.
  const bruto = vagasTotais - vagasReservadas - matriculados - alocadosAguardandoResponsavel;
  const vagasOciosas = Math.max(0, bruto);
  const sobrealocacao = Math.max(0, -bruto);

  // Desistência não é somável entre unidades: a mesma família desistente
  // aparece em todas as unidades que escolheu. Conta-se por INSCRIÇÃO
  // DISTINTA que tinha ao menos uma opção neste escopo.
  const inscricoesComOpcaoNoEscopo = new Set(
    fatos.opcoes.filter((o) => idsUnidades.has(o.unidadeId)).map((o) => o.inscricaoId),
  );
  const desistencias = fatos.inscricoes.filter(
    (i) => i.estado === "DESISTENCIA" && inscricoesComOpcaoNoEscopo.has(i.inscricaoId),
  ).length;

  return {
    escopo: { tipo: escopo.tipo, id: escopo.id },
    ciclo: fatos.ciclo,
    vagasTotais,
    vagasReservadas,
    matriculados,
    alocadosAguardandoResponsavel,
    vagasOciosas,
    sobrealocacao,
    recusas,
    desistencias,
    naoSomavel: ["desistencias"],
    interpretacaoValidada,
    calculadoEm: agora,
  };
}
