// Adaptador da Meta Cloud API (WhatsApp Business Platform).
//
// O transporte HTTP entra por parâmetro — o adaptador nunca decide sozinho
// tocar a rede, e é isso que garante "nenhum teste faz chamada de rede": os
// testes injetam um transporte de mentira e inspecionam o que seria enviado.
//
// 🟡 C-1: se a Prefeitura contratar um BSP em vez da Cloud API direta, nasce
// um segundo adaptador ao lado deste, atrás da mesma interface ProvedorWhatsapp.

import type { TelefoneE164 } from "@creche/contracts";
import { FalhaProvedor, type EnvioId, type ProvedorWhatsapp, type TemplateId } from "./provedor.js";

export interface RespostaHttp {
  readonly status: number;
  readonly corpo: unknown;
}

export type TransporteHttp = (
  url: string,
  corpo: unknown,
  cabecalhos: Record<string, string>,
) => Promise<RespostaHttp>;

export interface ConfigMetaCloudApi {
  readonly token: string;
  readonly numeroRemetenteId: string;
  readonly transporte: TransporteHttp;
  /** Ordem posicional das variáveis de cada template ({{1}}, {{2}}, …) — vem de C-06. */
  readonly variaveisPorTemplate: Record<TemplateId, readonly string[]>;
  readonly versaoApi?: string;
}

// Códigos de erro documentados da plataforma → erro tipado nosso.
// https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes
const CODIGO_NUMERO_INVALIDO = 131026;
const CODIGO_TEMPLATE_INEXISTENTE = 132001;
const CODIGO_LIMITE_TAXA = 130429;

function extrairCodigoErro(corpo: unknown): number | null {
  if (typeof corpo !== "object" || corpo === null) return null;
  const erro = (corpo as { error?: { code?: unknown } }).error;
  return typeof erro?.code === "number" ? erro.code : null;
}

function extrairEnvioId(corpo: unknown): EnvioId | null {
  if (typeof corpo !== "object" || corpo === null) return null;
  const mensagens = (corpo as { messages?: Array<{ id?: unknown }> }).messages;
  const id = mensagens?.[0]?.id;
  return typeof id === "string" && id !== "" ? id : null;
}

export class MetaCloudApi implements ProvedorWhatsapp {
  constructor(private readonly cfg: ConfigMetaCloudApi) {}

  async enviarTemplate(destino: TelefoneE164, template: TemplateId, vars: Record<string, string>): Promise<EnvioId> {
    const ordem = this.cfg.variaveisPorTemplate[template];
    const faltando = ordem.filter((nome) => !(nome in vars));
    if (faltando.length > 0) {
      // erro nosso, não da Meta — mas tipado do mesmo jeito, e sem PII
      throw new FalhaProvedor("TEMPLATE_NAO_APROVADO", false, `variáveis ausentes: ${faltando.join(", ")}`);
    }

    const versao = this.cfg.versaoApi ?? "v21.0";
    const url = `https://graph.facebook.com/${versao}/${this.cfg.numeroRemetenteId}/messages`;
    const corpo = {
      messaging_product: "whatsapp",
      to: destino,
      type: "template",
      template: {
        name: template,
        language: { code: "pt_BR" },
        components: [
          {
            type: "body",
            // A Meta exige parâmetros POSICIONAIS na ordem do template — é a
            // lista de C-06 que define a ordem, nunca a iteração do objeto.
            parameters: ordem.map((nome) => ({ type: "text", text: vars[nome] ?? "" })),
          },
        ],
      },
    };

    const resposta = await this.cfg.transporte(url, corpo, {
      Authorization: `Bearer ${this.cfg.token}`,
      "Content-Type": "application/json",
    });

    if (resposta.status === 200) {
      const envioId = extrairEnvioId(resposta.corpo);
      if (envioId !== null) return envioId;
      throw new FalhaProvedor("PROVEDOR_INDISPONIVEL", true, "resposta 200 sem id de mensagem");
    }

    // Detalhe técnico neutro: código e status. Nunca o token, nunca o destino —
    // esta mensagem vai para log, e log com PII é o que C-12 proíbe.
    const codigo = extrairCodigoErro(resposta.corpo);
    if (resposta.status === 401) throw new FalhaProvedor("CREDENCIAL_INVALIDA", false, "http 401");
    if (codigo === CODIGO_NUMERO_INVALIDO) throw new FalhaProvedor("NUMERO_INVALIDO", false, `código ${codigo}`);
    if (codigo === CODIGO_TEMPLATE_INEXISTENTE) {
      throw new FalhaProvedor("TEMPLATE_NAO_APROVADO", false, `código ${codigo}`);
    }
    if (resposta.status === 429 || codigo === CODIGO_LIMITE_TAXA) {
      throw new FalhaProvedor("LIMITE_EXCEDIDO", true, `http ${resposta.status}`);
    }
    throw new FalhaProvedor("PROVEDOR_INDISPONIVEL", resposta.status >= 500, `http ${resposta.status}`);
  }
}
