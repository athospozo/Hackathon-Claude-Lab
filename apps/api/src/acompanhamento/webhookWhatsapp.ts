// C-08 — Webhook de status do WhatsApp e fila de contato humano.
//
// Todo envio e todo status viram entrada no histórico de contato (D-11),
// automaticamente: C **emite** `contato.registrado` e D consome e monta a
// timeline. O evento sai validado contra o schema `EventoDominio` de
// packages/contracts — é este o ponto de conexão C→D: quando a trilha D
// existir, ela consome exatamente o que este módulo produz, sem adaptação.
//
// Número inválido não silencia a família: vira tarefa de ligação para a CRE
// ou unidade, usando o contato adicional/emergência (A-09) quando existir e
// respeitando as janelas de contato declaradas (C-14).
//
// Função pura: assinatura, estado e relógio entram por parâmetro.

import { createHmac, timingSafeEqual } from "node:crypto";
import {
  EventoDominio,
  type ContatoResponsavel,
  type JanelaContato,
  type RegistroContato,
  type UnidadeId,
} from "@creche/contracts";

// ── Assinatura ───────────────────────────────────────────────────────────────

/**
 * Valida `X-Hub-Signature-256` (HMAC-SHA256 do corpo bruto com o segredo do
 * app). Payload sem assinatura ou com assinatura errada é rejeitado — webhook
 * aberto é um endpoint que qualquer um usa para inventar status de entrega.
 */
export function validarAssinaturaWebhook(
  segredoApp: string,
  corpoBruto: string,
  cabecalhoAssinatura: string | null,
): boolean {
  if (cabecalhoAssinatura === null || !cabecalhoAssinatura.startsWith("sha256=")) return false;
  const esperada = createHmac("sha256", segredoApp).update(corpoBruto, "utf-8").digest("hex");
  const recebida = cabecalhoAssinatura.slice("sha256=".length);
  if (recebida.length !== esperada.length) return false;
  return timingSafeEqual(Buffer.from(esperada, "utf-8"), Buffer.from(recebida, "utf-8"));
}

// ── Máquina de estados do envio ──────────────────────────────────────────────

export type StatusMeta = "sent" | "delivered" | "read" | "failed";

// A ordem real do ciclo de vida. Status atrasado (rank menor que o atual)
// é registrado como visto, mas nunca rebaixa o estado — é assim que
// `read` antes de `sent` não corrompe nada.
const RANK: Record<StatusMeta, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };

export interface EnvioRastreado {
  readonly envioId: string;
  readonly inscricaoId: string;
  readonly unidadeId: UnidadeId | null;
  /** Melhor status já visto (por rank). */
  readonly statusAtual: StatusMeta | null;
  /** Todos os status já processados — é o que torna o reenvio da Meta idempotente. */
  readonly statusVistos: readonly StatusMeta[];
}

export function iniciarRastreamento(envioId: string, inscricaoId: string, unidadeId: UnidadeId | null): EnvioRastreado {
  return { envioId, inscricaoId, unidadeId, statusAtual: null, statusVistos: [] };
}

export interface NotificacaoStatus {
  readonly envioId: string;
  readonly status: StatusMeta;
  readonly em: string;
}

// ── Desfecho para a timeline (D-11) ─────────────────────────────────────────

const DESFECHO_POR_STATUS = {
  sent: "MENSAGEM_ENTREGUE",
  delivered: "MENSAGEM_ENTREGUE",
  read: "MENSAGEM_LIDA",
  failed: "NUMERO_INVALIDO",
} as const satisfies Record<StatusMeta, RegistroContato["desfecho"]>;

// ── Janela de contato ────────────────────────────────────────────────────────

const FUSO = "America/Sao_Paulo";
const DIAS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function agoraEmSaoPaulo(agora: Date): { diaSemana: number; horaMinuto: string } {
  const partes = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: FUSO,
  }).formatToParts(agora);
  const dia = partes.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hora = partes.find((p) => p.type === "hour")?.value ?? "00";
  const minuto = partes.find((p) => p.type === "minute")?.value ?? "00";
  return { diaSemana: DIAS.indexOf(dia as (typeof DIAS)[number]), horaMinuto: `${hora}:${minuto}` };
}

/**
 * Próxima janela de contato declarada pelo responsável (C-14) a partir de
 * `agora`, no fuso de São Paulo. `null` quando não há janelas — a tarefa sai
 * mesmo assim, sem sugestão de horário.
 */
export function proximaJanela(janelas: readonly JanelaContato[], agora: Date): JanelaContato | null {
  if (janelas.length === 0) return null;
  const { diaSemana, horaMinuto } = agoraEmSaoPaulo(agora);

  let melhor: { janela: JanelaContato; chave: number } | null = null;
  for (const janela of janelas) {
    let deltaDias = (janela.diaSemana - diaSemana + 7) % 7;
    // hoje, mas a janela já fechou → só daqui a uma semana
    if (deltaDias === 0 && janela.horaFim <= horaMinuto) deltaDias = 7;
    const chave = deltaDias * 24 * 60 + Number(janela.horaInicio.slice(0, 2)) * 60 + Number(janela.horaInicio.slice(3));
    if (melhor === null || chave < melhor.chave) melhor = { janela, chave };
  }
  return melhor?.janela ?? null;
}

// ── Processamento ────────────────────────────────────────────────────────────

export interface TarefaLigacao {
  readonly inscricaoId: string;
  readonly motivo: "NUMERO_INVALIDO";
  /** A-09: o contato adicional é o canal que sobrevive à troca de número. */
  readonly usarContato: "ADICIONAL" | "PRINCIPAL";
  readonly janelaSugerida: JanelaContato | null;
  readonly criadaEm: string;
}

export interface ContextoResponsavel {
  readonly contatoAdicional: ContatoResponsavel | null;
  readonly janelasContato: readonly JanelaContato[];
}

export interface ResultadoNotificacao {
  readonly envio: EnvioRastreado;
  /** Eventos `contato.registrado`, já no envelope do contrato — consumo de D-11. */
  readonly eventos: readonly EventoDominio[];
  readonly tarefa: TarefaLigacao | null;
}

export function processarNotificacaoStatus(
  envio: EnvioRastreado,
  notificacao: NotificacaoStatus,
  contexto: ContextoResponsavel,
  proximoSeq: () => number,
  agora: Date,
): ResultadoNotificacao {
  // A Meta reenvia webhooks: status já visto é reprocessamento, não novidade.
  if (envio.statusVistos.includes(notificacao.status)) {
    return { envio, eventos: [], tarefa: null };
  }

  const rankNovo = RANK[notificacao.status];
  const rankAtual = envio.statusAtual === null ? 0 : RANK[envio.statusAtual];
  const statusAtual = rankNovo > rankAtual ? notificacao.status : envio.statusAtual;

  const envioNovo: EnvioRastreado = {
    ...envio,
    statusAtual,
    statusVistos: [...envio.statusVistos, notificacao.status],
  };

  const registro: RegistroContato = {
    inscricaoId: envio.inscricaoId,
    unidadeId: envio.unidadeId,
    quando: notificacao.em,
    canal: "WHATSAPP",
    direcao: "SAIDA",
    autor: { tipo: "SISTEMA", id: "worker-notificacao" },
    desfecho: DESFECHO_POR_STATUS[notificacao.status],
    observacao: null,
    proximoPasso:
      notificacao.status === "failed"
        ? contexto.contatoAdicional !== null
          ? "ligar para o contato adicional"
          : "ligar para o responsável"
        : null,
    proximaTentativaEm: null,
  };

  // O envelope completo do contrato — validado no parse. É o que D consome.
  const evento = EventoDominio.parse({
    agregadoId: envio.inscricaoId,
    seq: proximoSeq(),
    em: agora.toISOString(),
    tipo: "contato.registrado",
    payload: registro,
  });

  const tarefa: TarefaLigacao | null =
    notificacao.status === "failed"
      ? {
          inscricaoId: envio.inscricaoId,
          motivo: "NUMERO_INVALIDO",
          usarContato: contexto.contatoAdicional !== null ? "ADICIONAL" : "PRINCIPAL",
          janelaSugerida: proximaJanela(contexto.janelasContato, agora),
          criadaEm: agora.toISOString(),
        }
      : null;

  return { envio: envioNovo, eventos: [evento], tarefa };
}
