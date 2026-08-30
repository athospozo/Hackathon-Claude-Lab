// C-09 — Cadência pós-admissão.
//
// Disparada pelo evento `candidato.admitido`, emitido pela alocação da
// Trilha D (D-07). Este módulo consome o evento do contrato — quando D
// existir, é ligar o consumidor no outbox; nada aqui muda.
//
// 🟡 C-2 (3 dias corridos ou úteis?): a decisão NÃO mora aqui. O prazo chega
// pronto em `prazoMatriculaAte`, calculado por D-07 com o `calcularPrazo` da
// Trilha A (A-11). C só ecoa a data do evento — é o que garante, por
// construção, que a data da mensagem bate com a que o servidor da creche diz
// no balcão. Reimplementar o cálculo aqui criaria a segunda fonte que a 🟡
// existe para evitar.
//
// Cadência: imediato → lembrete em D+1 (manhã) → último aviso em D+2 de manhã.
// `matricula.efetivada` cancela a cadência INTEIRA, a qualquer momento.

import type { EventoDominio } from "@creche/contracts";
import {
  diaCivilSaoPaulo,
  formatarDataCurtaSaoPaulo,
  instanteEmSaoPaulo,
  somarDias,
  type TemplateId,
} from "@creche/notificacao";

export type EventoAdmitido = Extract<EventoDominio, { tipo: "candidato.admitido" }>;
export type EventoMatriculaEfetivada = Extract<EventoDominio, { tipo: "matricula.efetivada" }>;

export interface MensagemPlanejada {
  readonly quando: string;
  readonly template: TemplateId;
  readonly vars: Record<string, string>;
}

export interface PlanoCadencia {
  readonly inscricaoId: string;
  readonly unidadeId: string;
  readonly mensagens: readonly MensagemPlanejada[];
  readonly canceladoEm: string | null;
}

export interface TarefaLigacaoSemConsentimento {
  readonly inscricaoId: string;
  readonly motivo: "SEM_CONSENTIMENTO_WHATSAPP";
  readonly assunto: "ADMISSAO_DOCUMENTOS";
  readonly criadaEm: string;
}

export interface ContextoCadencia {
  readonly nomeUnidade: string | null;
  readonly linkAcompanhamento: string;
  readonly consentimentoWhatsapp: { readonly concedido: boolean; readonly revogadoEm: string | null };
}

const HORA_LEMBRETE = "09:00";
const HORA_ULTIMO_AVISO = "08:00";

export interface ResultadoPlanejamento {
  readonly plano: PlanoCadencia;
  /** Sem consentimento, a família não some em silêncio: vira ligação humana. */
  readonly tarefa: TarefaLigacaoSemConsentimento | null;
}

export function planejarCadencia(
  evento: EventoAdmitido,
  contexto: ContextoCadencia,
  agora: Date,
): ResultadoPlanejamento {
  const { inscricaoId, unidadeId, prazoMatriculaAte, documentosExigidos } = evento.payload;

  const semConsentimento =
    !contexto.consentimentoWhatsapp.concedido || contexto.consentimentoWhatsapp.revogadoEm !== null;
  if (semConsentimento) {
    return {
      plano: { inscricaoId, unidadeId, mensagens: [], canceladoEm: null },
      tarefa: {
        inscricaoId,
        motivo: "SEM_CONSENTIMENTO_WHATSAPP",
        assunto: "ADMISSAO_DOCUMENTOS",
        criadaEm: agora.toISOString(),
      },
    };
  }

  const nomeUnidade = contexto.nomeUnidade ?? `Unidade ${unidadeId}`;
  // A data no texto é a do EVENTO, formatada — nunca recalculada aqui (🟡 C-2).
  const prazoTexto = formatarDataCurtaSaoPaulo(prazoMatriculaAte);
  const varsBase = {
    nome_unidade: nomeUnidade,
    prazo: prazoTexto,
    link_acompanhamento: contexto.linkAcompanhamento,
  };

  // D+1 e D+2 contam do dia civil da admissão EM SÃO PAULO: admissão às 23h
  // (ou às 21h que virou dia seguinte em UTC) pertence ao dia que a família
  // viveu, e o lembrete de "amanhã" tem de ser o amanhã dela.
  const diaAdmissao = diaCivilSaoPaulo(evento.em);

  const mensagens: MensagemPlanejada[] = [
    {
      quando: agora.toISOString(),
      template: "admissao_documentos",
      vars: { ...varsBase, documentos: documentosExigidos.join(", ") },
    },
    {
      quando: instanteEmSaoPaulo(somarDias(diaAdmissao, 1), HORA_LEMBRETE),
      template: "lembrete_prazo_d1",
      vars: varsBase,
    },
    {
      quando: instanteEmSaoPaulo(somarDias(diaAdmissao, 2), HORA_ULTIMO_AVISO),
      template: "ultimo_aviso_d2",
      vars: varsBase,
    },
  ];

  return { plano: { inscricaoId, unidadeId, mensagens, canceladoEm: null }, tarefa: null };
}

/**
 * `matricula.efetivada` cancela a cadência inteira — quem já matriculou não
 * recebe lembrete. Vale em qualquer ponto, inclusive entre D+1 e D+2.
 */
export function cancelarCadencia(plano: PlanoCadencia, evento: EventoMatriculaEfetivada): PlanoCadencia {
  if (evento.payload.inscricaoId !== plano.inscricaoId) return plano;
  if (plano.canceladoEm !== null) return plano;
  return { ...plano, canceladoEm: evento.em };
}

/** O que o disparador ainda deve enviar em `agora`. Plano cancelado → nada. */
export function mensagensPendentes(plano: PlanoCadencia, agora: Date): readonly MensagemPlanejada[] {
  if (plano.canceladoEm !== null) return [];
  return plano.mensagens.filter((m) => Date.parse(m.quando) > agora.getTime());
}
