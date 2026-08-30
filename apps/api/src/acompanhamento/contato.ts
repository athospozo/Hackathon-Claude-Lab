// C-14 — Autoatendimento de contato do responsável.
//
// O problema real: responsável troca de telefone e e-mail com frequência, e a
// rede descobre isso quando a ligação não completa — quando já é tarde. Duas
// defesas moram aqui: a família atualiza o próprio contato pelo link de
// acompanhamento, sem CRE e sem senha; e o contato adicional/emergência
// (A-09) é o canal que sobrevive à troca de número.
//
// O que NÃO é editável — opções de creche, respostas da régua, endereços que
// afetam pontuação — não é filtrado depois de interpretar o pedido: o pedido
// bruto só é reconhecido se o campo estiver na lista fechada abaixo. Um campo
// fora da lista não passa perto da lógica de aplicação, então não tem como um
// bug de "esqueci de validar" liberar edição de pontuação.
//
// Função pura: nada de I/O. Quem chama resolve o token (token.ts) e persiste
// o estado resultante.

import type { CanalContato, ContatoResponsavel, JanelaContato } from "@creche/contracts";
import { CanalContato as CanalContatoSchema, ContatoResponsavel as ContatoResponsavelSchema } from "@creche/contracts";
import {
  avaliarAcesso,
  respostaAcessoNegado,
  seletorDe,
  type RegistroToken,
} from "./token.js";
import {
  verificarEConsumir,
  type ConfigLimitador,
  type EstadoLimitador,
  LIMITE_PADRAO_AUTOATENDIMENTO,
} from "./limitadorTaxa.js";

const HORA_HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const TELEFONE_E164 = /^\+55\d{10,11}$/;

// Mensagens em linguagem simples — quem lê é o responsável (C-04), nunca o
// texto crú de uma lib de validação.
export const MENSAGENS_ERRO = {
  telefoneInvalido: "Este número de telefone não parece completo. Use o formato +55 seguido do DDD e do número.",
  emailInvalido: "Este e-mail não parece válido. Confira se está escrito corretamente.",
  nomeContatoAdicionalObrigatorio: "Para cadastrar um contato adicional, informe o nome dele.",
  parentescoObrigatorio: "Para cadastrar um contato adicional, informe o parentesco com a criança.",
  horaInvalida: "O horário informado não é válido. Use o formato HH:MM, como 08:00.",
  diaInvalido: "O dia da semana precisa ser um número de 0 (domingo) a 6 (sábado).",
} as const;

/** Só estes cinco nomes de campo são reconhecidos. Ver o cabeçalho do arquivo. */
export const CAMPOS_EDITAVEIS = [
  "telefonePrincipal",
  "emailPrincipal",
  "contatoAdicional",
  "janelasContato",
  "canalPreferido",
] as const;
export type CampoEditavelNome = (typeof CAMPOS_EDITAVEIS)[number];

export interface PedidoBruto {
  readonly campo: string;
  readonly valor: unknown;
}

export type CampoEditavel =
  | { readonly campo: "telefonePrincipal"; readonly telefone: string }
  | { readonly campo: "emailPrincipal"; readonly email: string }
  | {
      readonly campo: "contatoAdicional";
      readonly nome: string;
      readonly parentesco: string;
      readonly telefone: string;
      readonly email: string | null;
      readonly aceitaWhatsapp: boolean;
    }
  | { readonly campo: "janelasContato"; readonly janelas: readonly JanelaContato[] }
  | { readonly campo: "canalPreferido"; readonly canal: CanalContato };

export interface VersaoContato {
  readonly contato: ContatoResponsavel;
  readonly criadoEm: string;
  /** `null` = versão vigente. Nunca é removida — é o registro de auditoria. */
  readonly substituidoEm: string | null;
}

export interface EstadoContatoInscricao {
  readonly inscricaoId: string;
  readonly versoes: readonly VersaoContato[];
  readonly janelasContato: readonly JanelaContato[];
  readonly canalPreferido: CanalContato;
}

export function contatoVigente(
  estado: EstadoContatoInscricao,
  tipo: ContatoResponsavel["tipo"],
): ContatoResponsavel | null {
  const versao = estado.versoes.find((v) => v.substituidoEm === null && v.contato.tipo === tipo);
  return versao?.contato ?? null;
}

export function historicoDoTipo(
  estado: EstadoContatoInscricao,
  tipo: ContatoResponsavel["tipo"],
): readonly VersaoContato[] {
  return estado.versoes.filter((v) => v.contato.tipo === tipo);
}

export interface EventoContatoAtualizado {
  readonly inscricaoId: string;
  readonly quando: string;
  readonly canal: CanalContato;
  readonly desfecho: "CONTATO_ATUALIZADO";
  readonly direcao: "ENTRADA";
}

export interface AtualizacaoAceita {
  readonly aceito: true;
  readonly estado: EstadoContatoInscricao;
  readonly evento: EventoContatoAtualizado;
  /** Confirmação vai para os dois — defesa contra troca maliciosa. */
  readonly notificar: readonly ContatoResponsavel[];
}

export interface AtualizacaoRejeitada {
  readonly aceito: false;
  readonly status: 403 | 400;
  readonly motivo: "CAMPO_PROIBIDO" | "FORMATO_INVALIDO";
  readonly mensagem: string;
}

export type ResultadoAtualizacao = AtualizacaoAceita | AtualizacaoRejeitada;

export const MENSAGEM_CAMPO_PROIBIDO =
  "Não é possível alterar este dado por aqui. Opções de creche, respostas do questionário e pontuação " +
  "só podem ser corrigidas durante o período de inscrição, na CRE da sua região.";

function rejeitarCampoProibido(): AtualizacaoRejeitada {
  return { aceito: false, status: 403, motivo: "CAMPO_PROIBIDO", mensagem: MENSAGEM_CAMPO_PROIBIDO };
}

function rejeitarFormato(mensagem: string): AtualizacaoRejeitada {
  return { aceito: false, status: 400, motivo: "FORMATO_INVALIDO", mensagem };
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/**
 * Interpreta o pedido bruto (JSON da requisição) contra a lista fechada de
 * campos editáveis. `campo` fora de `CAMPOS_EDITAVEIS` — inclusive "opcoes",
 * "respostas", "pontuacaoTotal" ou qualquer outro nome — vira `CAMPO_PROIBIDO`
 * antes de examinar `valor`. Erro de formato só existe **depois** de passar
 * pela lista: um campo proibido é sempre 403, nunca 400.
 */
export function interpretarPedido(bruto: PedidoBruto): { alteracao: CampoEditavel } | AtualizacaoRejeitada {
  if (!CAMPOS_EDITAVEIS.includes(bruto.campo as CampoEditavelNome)) {
    return rejeitarCampoProibido();
  }

  switch (bruto.campo as CampoEditavelNome) {
    case "telefonePrincipal": {
      const telefone = bruto.valor;
      if (typeof telefone !== "string" || !TELEFONE_E164.test(telefone)) {
        return rejeitarFormato(MENSAGENS_ERRO.telefoneInvalido);
      }
      return { alteracao: { campo: "telefonePrincipal", telefone } };
    }
    case "emailPrincipal": {
      const email = bruto.valor;
      const parseado = ContatoResponsavelSchema.shape.email.safeParse(email);
      if (typeof email !== "string" || !parseado.success) return rejeitarFormato(MENSAGENS_ERRO.emailInvalido);
      return { alteracao: { campo: "emailPrincipal", email } };
    }
    case "contatoAdicional": {
      const v = bruto.valor;
      if (!ehRegistro(v)) return rejeitarFormato(MENSAGENS_ERRO.nomeContatoAdicionalObrigatorio);
      const nome = typeof v.nome === "string" ? v.nome.trim() : "";
      const parentesco = typeof v.parentesco === "string" ? v.parentesco.trim() : "";
      if (nome === "") return rejeitarFormato(MENSAGENS_ERRO.nomeContatoAdicionalObrigatorio);
      if (parentesco === "") return rejeitarFormato(MENSAGENS_ERRO.parentescoObrigatorio);
      if (typeof v.telefone !== "string" || !TELEFONE_E164.test(v.telefone)) {
        return rejeitarFormato(MENSAGENS_ERRO.telefoneInvalido);
      }
      const email = v.email === null || v.email === undefined ? null : v.email;
      if (email !== null && (typeof email !== "string" || !ContatoResponsavelSchema.shape.email.safeParse(email).success)) {
        return rejeitarFormato(MENSAGENS_ERRO.emailInvalido);
      }
      return {
        alteracao: {
          campo: "contatoAdicional",
          nome,
          parentesco,
          telefone: v.telefone,
          email,
          aceitaWhatsapp: v.aceitaWhatsapp === true,
        },
      };
    }
    case "janelasContato": {
      const lista = bruto.valor;
      if (!Array.isArray(lista)) return rejeitarFormato(MENSAGENS_ERRO.diaInvalido);
      const janelas: JanelaContato[] = [];
      for (const item of lista) {
        if (!ehRegistro(item)) return rejeitarFormato(MENSAGENS_ERRO.diaInvalido);
        const { diaSemana, horaInicio, horaFim } = item;
        if (typeof diaSemana !== "number" || diaSemana < 0 || diaSemana > 6 || !Number.isInteger(diaSemana)) {
          return rejeitarFormato(MENSAGENS_ERRO.diaInvalido);
        }
        if (typeof horaInicio !== "string" || !HORA_HHMM.test(horaInicio)) {
          return rejeitarFormato(MENSAGENS_ERRO.horaInvalida);
        }
        if (typeof horaFim !== "string" || !HORA_HHMM.test(horaFim)) {
          return rejeitarFormato(MENSAGENS_ERRO.horaInvalida);
        }
        janelas.push({ diaSemana, horaInicio, horaFim });
      }
      return { alteracao: { campo: "janelasContato", janelas } };
    }
    case "canalPreferido": {
      const parseado = CanalContatoSchema.safeParse(bruto.valor);
      if (!parseado.success) {
        return rejeitarFormato("Escolha um canal de contato válido: WhatsApp, ligação, e-mail, SMS ou presencial.");
      }
      return { alteracao: { campo: "canalPreferido", canal: parseado.data } };
    }
  }
}

function substituirVersaoVigente(
  versoes: readonly VersaoContato[],
  tipo: ContatoResponsavel["tipo"],
  novoContato: ContatoResponsavel,
  agora: string,
): VersaoContato[] {
  const atualizadas = versoes.map((v) =>
    v.substituidoEm === null && v.contato.tipo === tipo ? { ...v, substituidoEm: agora } : v,
  );
  return [...atualizadas, { contato: novoContato, criadoEm: agora, substituidoEm: null }];
}

/**
 * Aplica uma alteração já interpretada. Não decide se é permitida — isso é
 * `interpretarPedido`. Aqui só existem os cinco campos possíveis.
 */
export function aplicarAlteracao(
  estado: EstadoContatoInscricao,
  alteracao: CampoEditavel,
  agora: Date,
): AtualizacaoAceita {
  const agoraIso = agora.toISOString();
  const principalAtual = contatoVigente(estado, "PRINCIPAL");
  const adicionalAtual = contatoVigente(estado, "ADICIONAL");

  let novoEstado = estado;
  let notificar: ContatoResponsavel[] = [];

  switch (alteracao.campo) {
    case "telefonePrincipal": {
      const base = principalAtual ?? {
        tipo: "PRINCIPAL" as const,
        nome: null,
        parentesco: null,
        email: null,
        aceitaWhatsapp: false,
        verificadoEm: null,
      };
      const novoContato: ContatoResponsavel = { ...base, telefone: alteracao.telefone, verificadoEm: agoraIso };
      novoEstado = {
        ...estado,
        versoes: substituirVersaoVigente(estado.versoes, "PRINCIPAL", novoContato, agoraIso),
      };
      notificar = [principalAtual, novoContato].filter((c): c is ContatoResponsavel => c !== null);
      break;
    }
    case "emailPrincipal": {
      const base = principalAtual ?? {
        tipo: "PRINCIPAL" as const,
        nome: null,
        parentesco: null,
        telefone: "" as ContatoResponsavel["telefone"],
        aceitaWhatsapp: false,
        verificadoEm: null,
      };
      const novoContato: ContatoResponsavel = { ...base, email: alteracao.email, verificadoEm: agoraIso };
      novoEstado = {
        ...estado,
        versoes: substituirVersaoVigente(estado.versoes, "PRINCIPAL", novoContato, agoraIso),
      };
      notificar = [principalAtual, novoContato].filter((c): c is ContatoResponsavel => c !== null);
      break;
    }
    case "contatoAdicional": {
      const novoContato: ContatoResponsavel = {
        tipo: "ADICIONAL",
        nome: alteracao.nome,
        parentesco: alteracao.parentesco,
        telefone: alteracao.telefone,
        email: alteracao.email,
        aceitaWhatsapp: alteracao.aceitaWhatsapp,
        verificadoEm: agoraIso,
      };
      novoEstado = {
        ...estado,
        versoes: substituirVersaoVigente(estado.versoes, "ADICIONAL", novoContato, agoraIso),
      };
      notificar = [adicionalAtual, novoContato, principalAtual].filter(
        (c): c is ContatoResponsavel => c !== null,
      );
      break;
    }
    case "janelasContato": {
      novoEstado = { ...estado, janelasContato: alteracao.janelas };
      notificar = principalAtual !== null ? [principalAtual] : [];
      break;
    }
    case "canalPreferido": {
      novoEstado = { ...estado, canalPreferido: alteracao.canal };
      notificar = principalAtual !== null ? [principalAtual] : [];
      break;
    }
  }

  return {
    aceito: true,
    estado: novoEstado,
    evento: {
      inscricaoId: estado.inscricaoId,
      quando: agoraIso,
      canal: novoEstado.canalPreferido,
      desfecho: "CONTATO_ATUALIZADO",
      direcao: "ENTRADA",
    },
    notificar,
  };
}

/** Ponto único de entrada: interpreta o pedido bruto e, se aceito, aplica. */
export function processarAtualizacaoContato(
  estado: EstadoContatoInscricao,
  bruto: PedidoBruto,
  agora: Date,
): ResultadoAtualizacao {
  const interpretado = interpretarPedido(bruto);
  if ("aceito" in interpretado) return interpretado;
  return aplicarAlteracao(estado, interpretado.alteracao, agora);
}

export interface RespostaHttp {
  readonly status: 400 | 403 | 404 | 429;
  readonly corpo: { readonly mensagem: string };
}

export type ResultadoAutoatendimento =
  | { readonly aceito: true; readonly estado: EstadoContatoInscricao; readonly evento: EventoContatoAtualizado; readonly notificar: readonly ContatoResponsavel[]; readonly limitador: EstadoLimitador }
  | { readonly aceito: false; readonly resposta: RespostaHttp; readonly limitador: EstadoLimitador };

export const MENSAGEM_LIMITE_EXCEDIDO =
  "Você fez muitas alterações em pouco tempo. Espere um pouco e tente novamente, " +
  "ou procure a creche se precisar de ajuda agora.";

/**
 * Ponto de entrada real do endpoint: liga token, limite de taxa e a
 * atualização em si, nessa ordem. Cada camada só é território de uma
 * responsabilidade — token.ts resolve identidade, limitadorTaxa.ts resolve
 * abuso, contato.ts (este arquivo) resolve a regra de negócio — e a ordem
 * importa: um seletor gasta cota mesmo quando o verificador está errado, ou
 * a varredura de força bruta ganharia tentativas ilimitadas de graça.
 */
export function processarAutoatendimento(
  registro: RegistroToken | null,
  valorToken: string,
  estado: EstadoContatoInscricao,
  bruto: PedidoBruto,
  agora: Date,
  limitador: EstadoLimitador,
  configLimite: ConfigLimitador = LIMITE_PADRAO_AUTOATENDIMENTO,
): ResultadoAutoatendimento {
  const chaveLimite = seletorDe(valorToken) ?? valorToken;
  const limite = verificarEConsumir(limitador, chaveLimite, agora, configLimite);
  if (!limite.permitido) {
    return {
      aceito: false,
      resposta: { status: 429, corpo: { mensagem: MENSAGEM_LIMITE_EXCEDIDO } },
      limitador: limite.estado,
    };
  }

  // Token inválido, expirado ou revogado → mesma resposta genérica de C-01.
  // Um pedido de atualização não é uma segunda porta com uma segunda mensagem
  // de erro — é a mesma porta.
  const acesso = avaliarAcesso(registro, valorToken, agora);
  if (!acesso.autorizado) {
    return { aceito: false, resposta: respostaAcessoNegado(), limitador: limite.estado };
  }

  const resultado = processarAtualizacaoContato(estado, bruto, agora);
  if (!resultado.aceito) {
    return {
      aceito: false,
      resposta: { status: resultado.status, corpo: { mensagem: resultado.mensagem } },
      limitador: limite.estado,
    };
  }
  return { ...resultado, limitador: limite.estado };
}
