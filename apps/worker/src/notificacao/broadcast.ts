// C-07 — Broadcast com opt-in, idempotência e rate limit.
//
// 70 mil destinatários. Um bug aqui manda a mesma mensagem duas vezes para
// todo mundo — por isso as defesas são estruturais, não disciplina:
//
// - O envio real EXIGE o comprovante de um dry-run do mesmo template e ciclo.
//   Não existe caminho de código que dispare sem ensaio prévio.
// - Idempotência por (inscricaoId, template, ciclo) num registro persistente
//   injetado: reenfileirar ou reprocessar após falha parcial não reenvia quem
//   já recebeu.
// - Consentimento (read model de A-10) é verificado por destinatário; sem
//   consentimento ou revogado → rejeição tipada, nunca envio.
// - Disparar a lista inteira como um bloco único de promessas é proibido:
//   o processamento anda em lotes limitados, com pausa de ritmo entre eles.
// - Parada de emergência (C-13): um predicado `pararAgora` é consultado a cada
//   lote; runbook aciona, o broadcast para no lote seguinte.
//
// Efeitos entram por parâmetro (provedor, registro, espera, rng, relógio) —
// o motor em si é determinístico e a suíte roda sem relógio real.

import type { TelefoneE164 } from "@creche/contracts";
import { FalhaProvedor, type ProvedorWhatsapp, type TemplateId, type TipoErroProvedor } from "@creche/notificacao";

/** Espelho estrutural mínimo do read model de consentimento (A-10). */
export interface ConsentimentoWhatsapp {
  readonly concedido: boolean;
  readonly revogadoEm: string | null;
}

export interface DestinatarioBroadcast {
  readonly inscricaoId: string;
  readonly telefone: TelefoneE164;
  readonly consentimentoWhatsapp: ConsentimentoWhatsapp;
  readonly vars: Record<string, string>;
}

export type ChaveEnvio = string;

export function chaveEnvio(inscricaoId: string, template: TemplateId, ciclo: string): ChaveEnvio {
  return `${inscricaoId}|${template}|${ciclo}`;
}

/** Persistência do "já enviei" — injetada. Em produção é tabela; em teste, memória. */
export interface RegistroEnvios {
  jaEnviado(chave: ChaveEnvio): boolean;
  marcarEnviado(chave: ChaveEnvio, envioId: string): void;
}

export class RegistroEnviosMemoria implements RegistroEnvios {
  private readonly chaves = new Map<ChaveEnvio, string>();
  jaEnviado(chave: ChaveEnvio): boolean {
    return this.chaves.has(chave);
  }
  marcarEnviado(chave: ChaveEnvio, envioId: string): void {
    this.chaves.set(chave, envioId);
  }
  get tamanho(): number {
    return this.chaves.size;
  }
}

export interface ConfigBroadcast {
  readonly template: TemplateId;
  readonly ciclo: string;
  /** Ritmo da tier do número na Meta (mensagens por segundo). */
  readonly porSegundo: number;
  /** Tentativas totais para falha recuperável (429/5xx). */
  readonly maxTentativas: number;
  /** Tamanho do lote processado por vez — nunca a lista inteira. */
  readonly tamanhoLote: number;
}

export interface DependenciasBroadcast {
  readonly provedor: ProvedorWhatsapp;
  readonly registro: RegistroEnvios;
  /** Pausa injetada — o teste captura os atrasos em vez de dormir. */
  readonly espera: (ms: number) => Promise<void>;
  /** Aleatoriedade do jitter, injetada. */
  readonly rng: () => number;
  /** Parada de emergência (runbook C-13). Consultada a cada lote. */
  readonly pararAgora?: () => boolean;
}

export interface ComprovanteDryRun {
  readonly template: TemplateId;
  readonly ciclo: string;
  readonly totalElegiveis: number;
  readonly semConsentimento: number;
  readonly jaEnviados: number;
  /** Amostra de inscrições (nunca telefones — amostra vai para tela e log). */
  readonly amostraInscricoes: readonly string[];
  readonly geradoEm: string;
}

export type MotivoRejeicao = "SEM_CONSENTIMENTO" | "CONSENTIMENTO_REVOGADO";

export interface ResultadoBroadcast {
  readonly enviados: number;
  readonly puladosJaEnviados: number;
  readonly rejeitados: ReadonlyArray<{ inscricaoId: string; motivo: MotivoRejeicao }>;
  readonly falhasDefinitivas: ReadonlyArray<{ inscricaoId: string; tipo: TipoErroProvedor }>;
  /** true se a parada de emergência interrompeu antes do fim. */
  readonly interrompido: boolean;
}

export type TipoErroBroadcast = "SEM_DRY_RUN" | "COMPROVANTE_DIVERGENTE";

export class ErroBroadcast extends Error {
  constructor(
    readonly tipo: TipoErroBroadcast,
    detalhe: string,
  ) {
    super(`${tipo}: ${detalhe}`);
    this.name = "ErroBroadcast";
  }
}

function motivoRejeicao(consentimento: ConsentimentoWhatsapp): MotivoRejeicao | null {
  if (consentimento.revogadoEm !== null) return "CONSENTIMENTO_REVOGADO";
  if (!consentimento.concedido) return "SEM_CONSENTIMENTO";
  return null;
}

const TAMANHO_AMOSTRA = 5;
const BACKOFF_BASE_MS = 1000;

/**
 * Ensaio obrigatório: conta e classifica sem enviar nada. O comprovante que
 * devolve é o único bilhete de entrada de `executarBroadcast`.
 */
export function dryRunBroadcast(
  destinatarios: readonly DestinatarioBroadcast[],
  config: ConfigBroadcast,
  registro: RegistroEnvios,
  agora: Date,
): ComprovanteDryRun {
  let elegiveis = 0;
  let semConsentimento = 0;
  let jaEnviados = 0;
  const amostra: string[] = [];

  for (const destinatario of destinatarios) {
    if (motivoRejeicao(destinatario.consentimentoWhatsapp) !== null) {
      semConsentimento += 1;
      continue;
    }
    if (registro.jaEnviado(chaveEnvio(destinatario.inscricaoId, config.template, config.ciclo))) {
      jaEnviados += 1;
      continue;
    }
    elegiveis += 1;
    if (amostra.length < TAMANHO_AMOSTRA) amostra.push(destinatario.inscricaoId);
  }

  return {
    template: config.template,
    ciclo: config.ciclo,
    totalElegiveis: elegiveis,
    semConsentimento,
    jaEnviados,
    amostraInscricoes: amostra,
    geradoEm: agora.toISOString(),
  };
}

async function enviarComRetry(
  destinatario: DestinatarioBroadcast,
  config: ConfigBroadcast,
  deps: DependenciasBroadcast,
): Promise<{ ok: true; envioId: string } | { ok: false; tipo: TipoErroProvedor }> {
  for (let tentativa = 0; tentativa < config.maxTentativas; tentativa++) {
    try {
      const envioId = await deps.provedor.enviarTemplate(destinatario.telefone, config.template, destinatario.vars);
      return { ok: true, envioId };
    } catch (erro) {
      if (!(erro instanceof FalhaProvedor)) throw erro; // bug nosso, não do provedor — não engolir
      const ultima = tentativa === config.maxTentativas - 1;
      if (!erro.recuperavel || ultima) return { ok: false, tipo: erro.tipo };
      // backoff exponencial com jitter — 429 sem jitter sincroniza os retries
      // e martela o provedor de novo no mesmo instante
      const atraso = BACKOFF_BASE_MS * 2 ** tentativa + Math.floor(deps.rng() * BACKOFF_BASE_MS);
      await deps.espera(atraso);
    }
  }
  return { ok: false, tipo: "PROVEDOR_INDISPONIVEL" };
}

export async function executarBroadcast(
  destinatarios: readonly DestinatarioBroadcast[],
  config: ConfigBroadcast,
  comprovante: ComprovanteDryRun | null,
  deps: DependenciasBroadcast,
): Promise<ResultadoBroadcast> {
  if (comprovante === null) {
    throw new ErroBroadcast("SEM_DRY_RUN", "broadcast real exige o comprovante de um dry-run prévio");
  }
  if (comprovante.template !== config.template || comprovante.ciclo !== config.ciclo) {
    throw new ErroBroadcast(
      "COMPROVANTE_DIVERGENTE",
      `dry-run era de (${comprovante.template}, ${comprovante.ciclo}), o envio é de (${config.template}, ${config.ciclo})`,
    );
  }

  let enviados = 0;
  let pulados = 0;
  let enviadosDesdeAPausa = 0;
  const rejeitados: Array<{ inscricaoId: string; motivo: MotivoRejeicao }> = [];
  const falhas: Array<{ inscricaoId: string; tipo: TipoErroProvedor }> = [];
  let interrompido = false;

  // Lotes limitados, sequenciais entre si. Nunca Promise em cima da lista
  // inteira: 70 mil promessas simultâneas é como se derruba o próprio worker.
  for (let inicio = 0; inicio < destinatarios.length; inicio += config.tamanhoLote) {
    if (deps.pararAgora?.() === true) {
      interrompido = true;
      break;
    }
    const lote = destinatarios.slice(inicio, inicio + config.tamanhoLote);

    for (const destinatario of lote) {
      const motivo = motivoRejeicao(destinatario.consentimentoWhatsapp);
      if (motivo !== null) {
        rejeitados.push({ inscricaoId: destinatario.inscricaoId, motivo });
        continue;
      }
      const chave = chaveEnvio(destinatario.inscricaoId, config.template, config.ciclo);
      if (deps.registro.jaEnviado(chave)) {
        pulados += 1;
        continue;
      }

      const resultado = await enviarComRetry(destinatario, config, deps);
      if (resultado.ok) {
        // marcar ANTES de contar: se o processo cair aqui, o reprocessamento
        // pula este destinatário — duplicar é pior que subcontar
        deps.registro.marcarEnviado(chave, resultado.envioId);
        enviados += 1;
        enviadosDesdeAPausa += 1;
        if (enviadosDesdeAPausa >= config.porSegundo) {
          await deps.espera(1000);
          enviadosDesdeAPausa = 0;
        }
      } else {
        falhas.push({ inscricaoId: destinatario.inscricaoId, tipo: resultado.tipo });
      }
    }
  }

  return { enviados, puladosJaEnviados: pulados, rejeitados, falhasDefinitivas: falhas, interrompido };
}
