// C-10 — O portal reflete a convocação, e a família responde por ele.
//
// A distinção central: RECUSAR uma vaga não é DESISTIR do processo, e o
// sistema nunca infere uma da outra. A pergunta que as separa ("quer continuar
// na fila das suas outras opções?") não é validação — é FLUXO: a máquina de
// estados abaixo não tem transição que emita recusa sem a resposta, e não há
// tipo em que "recusa sem resposta" seja representável.
//
// Conexão C→D: confirmar recusa emite `vaga.recusada`; confirmar desistência
// emite `desistencia.registrada` — ambos no envelope de packages/contracts,
// validados no parse. Toda ação da família também vira `contato.registrado`
// com direcao ENTRADA, para a timeline de D-11.

import { EventoDominio, type RegistroContato, type UnidadeId } from "@creche/contracts";
import { diaCivilSaoPaulo, formatarDataCurtaSaoPaulo, somarDias } from "@creche/notificacao";
import { TEXTOS } from "./textos.js";

// ── Visão da convocação ──────────────────────────────────────────────────────

export interface VisaoConvocacao {
  readonly unidade: string;
  readonly prazoTexto: string;
  readonly contagemRegressiva: string;
  readonly expirado: boolean;
  readonly documentos: readonly string[];
  readonly aposExpirar: string | null;
}

/** Dias civis (SP) entre hoje e o prazo. Negativo = expirado. */
export function diasRestantes(prazoIso: string, agora: Date): number {
  const hoje = diaCivilSaoPaulo(agora.toISOString());
  const prazo = diaCivilSaoPaulo(prazoIso);
  let dias = 0;
  let cursor = hoje;
  if (prazo >= hoje) {
    while (cursor < prazo && dias < 366) {
      cursor = somarDias(cursor, 1);
      dias += 1;
    }
    return dias;
  }
  while (cursor > prazo && dias > -366) {
    cursor = somarDias(cursor, -1);
    dias -= 1;
  }
  return dias;
}

export function montarVisaoConvocacao(
  convocacao: { unidadeId: string; prazoMatriculaAte: string; documentos: readonly string[] },
  nomeUnidade: string | null,
  agora: Date,
): VisaoConvocacao {
  const dias = diasRestantes(convocacao.prazoMatriculaAte, agora);
  const expirado = dias < 0;
  const unidade = nomeUnidade ?? `Unidade ${convocacao.unidadeId}`;
  const prazoTexto = formatarDataCurtaSaoPaulo(convocacao.prazoMatriculaAte);
  return {
    unidade,
    prazoTexto,
    contagemRegressiva: expirado ? "" : TEXTOS.convocacao.diasRestantes(dias),
    expirado,
    documentos: [...convocacao.documentos],
    aposExpirar: expirado ? TEXTOS.prazo.expirado(unidade, prazoTexto) : null,
  };
}

// ── Máquina de estados da resposta ───────────────────────────────────────────

export interface ContextoResposta {
  readonly inscricaoId: string;
  readonly unidadeId: UnidadeId;
}

export type EstadoResposta =
  | { readonly etapa: "ESCOLHA"; readonly opcoes: readonly [string, string] }
  | { readonly etapa: "CONFIRMAR_ACEITE"; readonly textoConsequencia: string }
  | { readonly etapa: "PERGUNTA_CONTINUIDADE"; readonly pergunta: string; readonly opcoes: readonly [string, string] }
  | { readonly etapa: "CONFIRMAR_RECUSA"; readonly textoConsequencia: string }
  | { readonly etapa: "CONFIRMAR_DESISTENCIA"; readonly textoConsequencia: string; readonly segundaEtapa: false }
  | { readonly etapa: "CONFIRMAR_DESISTENCIA_FINAL"; readonly textoConsequencia: string; readonly segundaEtapa: true }
  | { readonly etapa: "CONCLUIDO"; readonly desfecho: DesfechoResposta };

export interface ComprovanteDesistencia {
  readonly inscricaoId: string;
  readonly codigoConfirmacao: string;
  readonly registradaEm: string;
  readonly mensagem: string;
}

export type DesfechoResposta =
  | { readonly tipo: "ACEITE" }
  | { readonly tipo: "RECUSA_CONTINUA_NA_FILA" }
  | { readonly tipo: "DESISTENCIA"; readonly comprovante: ComprovanteDesistencia };

export interface EfeitosResposta {
  /** Eventos de domínio para D (vaga.recusada / desistencia.registrada). */
  readonly eventos: readonly EventoDominio[];
  /** Entrada na timeline de contato (D-11). Toda ação da família gera uma. */
  readonly registroContato: RegistroContato;
}

export function iniciarResposta(): EstadoResposta {
  return { etapa: "ESCOLHA", opcoes: [TEXTOS.convocacao.botaoAceitar, TEXTOS.convocacao.botaoRecusar] };
}

export function escolher(estado: EstadoResposta, escolha: "ACEITAR" | "RECUSAR"): EstadoResposta {
  if (estado.etapa !== "ESCOLHA") return estado;
  if (escolha === "ACEITAR") {
    return { etapa: "CONFIRMAR_ACEITE", textoConsequencia: TEXTOS.convocacao.consequenciaAceite };
  }
  // Recusar NUNCA leva direto à confirmação: a pergunta discriminadora é
  // etapa obrigatória do fluxo.
  return {
    etapa: "PERGUNTA_CONTINUIDADE",
    pergunta: TEXTOS.convocacao.perguntaContinuidade,
    opcoes: [TEXTOS.convocacao.continuidadeSim, TEXTOS.convocacao.continuidadeNao],
  };
}

export function responderContinuidade(estado: EstadoResposta, querContinuar: boolean): EstadoResposta {
  if (estado.etapa !== "PERGUNTA_CONTINUIDADE") return estado;
  if (querContinuar) {
    return { etapa: "CONFIRMAR_RECUSA", textoConsequencia: TEXTOS.convocacao.consequenciaRecusa };
  }
  return {
    etapa: "CONFIRMAR_DESISTENCIA",
    textoConsequencia: TEXTOS.convocacao.consequenciaDesistencia,
    segundaEtapa: false,
  };
}

function registroEntrada(contexto: ContextoResposta, agora: Date, proximoPasso: string | null): RegistroContato {
  return {
    inscricaoId: contexto.inscricaoId,
    unidadeId: contexto.unidadeId,
    quando: agora.toISOString(),
    canal: "PRESENCIAL", // portal: a família veio até nós — direcao ENTRADA é o que importa
    direcao: "ENTRADA",
    autor: { tipo: "SISTEMA", id: "portal" },
    desfecho: "ACAO_PELO_PORTAL",
    observacao: null,
    proximoPasso,
    proximaTentativaEm: null,
  };
}

export interface ResultadoConfirmacao {
  readonly estado: EstadoResposta;
  readonly efeitos: EfeitosResposta | null;
}

/**
 * O clique de confirmação. Só estados de confirmação avançam — confirmar em
 * ESCOLHA ou na PERGUNTA não faz nada, por construção. A desistência tem DUAS
 * confirmações: a primeira leva à segunda, e só a segunda registra.
 */
export function confirmar(
  estado: EstadoResposta,
  contexto: ContextoResposta,
  proximoSeq: () => number,
  agora: Date,
  gerarCodigo: () => string,
): ResultadoConfirmacao {
  switch (estado.etapa) {
    case "CONFIRMAR_ACEITE": {
      const registro = registroEntrada(contexto, agora, "aguardar documentos na unidade");
      return {
        estado: { etapa: "CONCLUIDO", desfecho: { tipo: "ACEITE" } },
        efeitos: { eventos: [], registroContato: { ...registro, desfecho: "PROMETEU_COMPARECER" } },
      };
    }
    case "CONFIRMAR_RECUSA": {
      const evento = EventoDominio.parse({
        agregadoId: contexto.inscricaoId,
        seq: proximoSeq(),
        em: agora.toISOString(),
        tipo: "vaga.recusada",
        payload: { inscricaoId: contexto.inscricaoId, unidadeId: contexto.unidadeId },
      });
      return {
        estado: { etapa: "CONCLUIDO", desfecho: { tipo: "RECUSA_CONTINUA_NA_FILA" } },
        efeitos: { eventos: [evento], registroContato: registroEntrada(contexto, agora, null) },
      };
    }
    case "CONFIRMAR_DESISTENCIA": {
      // primeira etapa confirmada → segunda etapa, ainda sem efeito nenhum
      return {
        estado: {
          etapa: "CONFIRMAR_DESISTENCIA_FINAL",
          textoConsequencia: TEXTOS.convocacao.confirmacaoFinalDesistencia,
          segundaEtapa: true,
        },
        efeitos: null,
      };
    }
    case "CONFIRMAR_DESISTENCIA_FINAL": {
      const evento = EventoDominio.parse({
        agregadoId: contexto.inscricaoId,
        seq: proximoSeq(),
        em: agora.toISOString(),
        tipo: "desistencia.registrada",
        payload: { inscricaoId: contexto.inscricaoId, motivo: "DESISTENCIA_PELO_PORTAL" },
      });
      const comprovante: ComprovanteDesistencia = {
        inscricaoId: contexto.inscricaoId,
        codigoConfirmacao: gerarCodigo(),
        registradaEm: agora.toISOString(),
        mensagem: TEXTOS.convocacao.comprovanteDesistencia,
      };
      return {
        estado: { etapa: "CONCLUIDO", desfecho: { tipo: "DESISTENCIA", comprovante } },
        efeitos: { eventos: [evento], registroContato: registroEntrada(contexto, agora, null) },
      };
    }
    default:
      return { estado, efeitos: null };
  }
}

// ── Oferta fora das opções (🟡 D-2) ─────────────────────────────────────────

export interface ConviteForaDasOpcoes {
  readonly inscricaoId: string;
  readonly unidadeId: UnidadeId;
  readonly nomeUnidade: string | null;
  readonly prazoRespostaAte: string;
}

export interface VisaoConvite {
  readonly texto: string;
  readonly unidade: string;
  readonly prazoTexto: string;
}

export function montarVisaoConvite(convite: ConviteForaDasOpcoes): VisaoConvite {
  return {
    texto: TEXTOS.convocacao.conviteForaDasOpcoes,
    unidade: convite.nomeUnidade ?? `Unidade ${convite.unidadeId}`,
    prazoTexto: formatarDataCurtaSaoPaulo(convite.prazoRespostaAte),
  };
}

export interface RespostaConvite {
  /** Recusar convite NÃO é recusa de vaga nem desistência — nenhum evento de fila sai. */
  readonly eventos: readonly EventoDominio[];
  readonly registroContato: RegistroContato;
  readonly aceito: boolean;
}

export function responderConvite(
  convite: ConviteForaDasOpcoes,
  resposta: "ACEITAR" | "RECUSAR",
  agora: Date,
): RespostaConvite {
  return {
    eventos: [], // 🟡 D-2: o aceite do convite vira alocação pela trilha D, fora deste fluxo
    registroContato: registroEntrada(
      { inscricaoId: convite.inscricaoId, unidadeId: convite.unidadeId },
      agora,
      resposta === "ACEITAR" ? "encaminhar aceite do convite à alocação" : null,
    ),
    aceito: resposta === "ACEITAR",
  };
}

// ── Remanejamento aplicado (D-14) ────────────────────────────────────────────

export interface VisaoRemanejamento {
  readonly aviso: string;
  readonly antes: string;
  readonly depois: string;
  readonly comoContestar: string;
}

export function montarVisaoRemanejamento(
  payload: { unidadeOrigemId: string; unidadeDestinoId: string },
  nomes: ReadonlyMap<string, string>,
): VisaoRemanejamento {
  return {
    aviso: TEXTOS.convocacao.remanejamentoAviso,
    antes: nomes.get(payload.unidadeOrigemId) ?? `Unidade ${payload.unidadeOrigemId}`,
    depois: nomes.get(payload.unidadeDestinoId) ?? `Unidade ${payload.unidadeDestinoId}`,
    comoContestar: TEXTOS.convocacao.remanejamentoContestar,
  };
}

export function contestarRemanejamento(contexto: ContextoResposta, agora: Date): RegistroContato {
  return registroEntrada(contexto, agora, "CRE avaliar contestação de remanejamento");
}
