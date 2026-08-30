// C-05 — Porta do provedor de WhatsApp.
//
// 🟡 C-1 (a Prefeitura já tem número/BSP contratado?) segue em aberto. O plano
// manda: interface + fake + adaptador Meta, e as tarefas seguintes não
// dependem do provedor real. A resposta da 🟡 muda a implementação concreta
// escolhida na composição — nunca esta interface.

import type { TelefoneE164 } from "@creche/contracts";

/** Os quatro templates do ciclo (C-06). Novo template = novo membro aqui. */
export type TemplateId = "status_inscricao" | "admissao_documentos" | "lembrete_prazo_d1" | "ultimo_aviso_d2";

export type EnvioId = string;

export interface ProvedorWhatsapp {
  enviarTemplate(destino: TelefoneE164, template: TemplateId, vars: Record<string, string>): Promise<EnvioId>;
}

export type TipoErroProvedor =
  | "NUMERO_INVALIDO"
  | "TEMPLATE_NAO_APROVADO"
  | "LIMITE_EXCEDIDO"
  | "CREDENCIAL_INVALIDA"
  | "PROVEDOR_INDISPONIVEL";

/**
 * Todo erro de provedor é isto — nunca `Error` genérico. `recuperavel` é o que
 * o broadcast (C-07) usa para decidir entre retry com backoff e desistir:
 * LIMITE_EXCEDIDO e PROVEDOR_INDISPONIVEL se recuperam sozinhos; número
 * inválido e template reprovado não melhoram tentando de novo.
 *
 * A mensagem carrega só tipo e detalhe técnico neutro. Nem credencial nem o
 * número de destino entram aqui — mensagem de erro vira log, e log com PII é
 * exatamente o que C-12 proíbe.
 */
export class FalhaProvedor extends Error {
  constructor(
    readonly tipo: TipoErroProvedor,
    readonly recuperavel: boolean,
    detalhe: string,
  ) {
    super(`${tipo}: ${detalhe}`);
    this.name = "FalhaProvedor";
  }
}
