// D-09 — papéis, escopo territorial e MINIMIZAÇÃO de dados.
//
// Os itens da régua de pontuação incluem violência doméstica, uso abusivo
// de drogas, familiar presidiário, refúgio e deficiência — dado pessoal
// SENSÍVEL (LGPD art. 11), não "campo de formulário". A unidade precisa da
// pontuação e da posição; não precisa do porquê.
//
// 🟡 D-4 (padrão provisório, deliberadamente restritivo, só a SME+jurídico
// afrouxa): unidade vê pontuacaoTotal/posição/faixa, NUNCA os itens; o texto
// livre de PERICULOSIDADE fica no nível SRE, a unidade vê só a categoria.

import type { Perfil } from "@creche/contracts";

export type CampoCandidato =
  | "identificacao" // criança, nascimento (ano-mês), grupamento, horário
  | "contatos" // telefone principal + contato de emergência
  | "janelasContato"
  | "justificativaCategoria" // a categoria da justificativa da opção DESTA unidade
  | "justificativaTexto" // texto livre — sensível (pode narrar violência)
  | "pontuacaoTotal"
  | "posicaoNaFila"
  | "itensPontuacao" // sensível — LGPD art. 11
  | "historicoContato"
  | "estadoOpcao";

// Matriz perfil × campo (operação de LEITURA). A escrita fica nas ações
// específicas (registrar desistência, aplicar remanejamento — abaixo).
const CAMPOS_POR_PERFIL: Record<Perfil, ReadonlySet<CampoCandidato>> = {
  UNIDADE_SECRETARIA: new Set([
    "identificacao",
    "contatos",
    "janelasContato",
    "justificativaCategoria",
    "pontuacaoTotal",
    "posicaoNaFila",
    "historicoContato",
    "estadoOpcao",
  ]),
  UNIDADE_GESTOR: new Set([
    "identificacao",
    "contatos",
    "janelasContato",
    "justificativaCategoria",
    "pontuacaoTotal",
    "posicaoNaFila",
    "historicoContato",
    "estadoOpcao",
  ]),
  SRE_TECNICO: new Set([
    "identificacao",
    "contatos",
    "janelasContato",
    "justificativaCategoria",
    "justificativaTexto", // nível SRE, com acesso auditado (D-15)
    "pontuacaoTotal",
    "posicaoNaFila",
    "itensPontuacao", // nível SRE, com justificativa registrada
    "historicoContato",
    "estadoOpcao",
  ]),
  SRE_GESTOR: new Set([
    "identificacao",
    "contatos",
    "janelasContato",
    "justificativaCategoria",
    "justificativaTexto",
    "pontuacaoTotal",
    "posicaoNaFila",
    "itensPontuacao",
    "historicoContato",
    "estadoOpcao",
  ]),
  SME_ADMIN: new Set([
    "identificacao",
    "contatos",
    "janelasContato",
    "justificativaCategoria",
    "justificativaTexto",
    "pontuacaoTotal",
    "posicaoNaFila",
    "itensPontuacao",
    "historicoContato",
    "estadoOpcao",
  ]),
};

export function podeVerCampo(perfil: Perfil, campo: CampoCandidato): boolean {
  return CAMPOS_POR_PERFIL[perfil].has(campo);
}

export function camposPermitidos(perfil: Perfil): readonly CampoCandidato[] {
  return [...CAMPOS_POR_PERFIL[perfil]];
}

// ---------- Escopo territorial ----------

export interface VinculoUsuario {
  perfil: Perfil;
  cre: number | null; // exigido para SRE_*
  unidadeId: string | null; // exigido para UNIDADE_*
}

export interface AlvoAcesso {
  unidadeId: string;
  cre: number;
}

/**
 * Escopo vem do VÍNCULO do usuário (banco), nunca de parâmetro de request.
 * Fora do escopo → o chamador responde 404 GENÉRICO (403 confirmaria que o
 * registro existe — vazamento por enumeração).
 */
export function dentroDoEscopo(vinculo: VinculoUsuario, alvo: AlvoAcesso): boolean {
  switch (vinculo.perfil) {
    case "SME_ADMIN":
      return true;
    case "SRE_GESTOR":
    case "SRE_TECNICO":
      return vinculo.cre !== null && vinculo.cre === alvo.cre;
    case "UNIDADE_GESTOR":
    case "UNIDADE_SECRETARIA":
      return vinculo.unidadeId !== null && vinculo.unidadeId === alvo.unidadeId;
  }
}

// ---------- Ações de escrita ----------

export type AcaoEscrita =
  | "REGISTRAR_CONTATO"
  | "REGISTRAR_RECUSA"
  | "REGISTRAR_DESISTENCIA_TOTAL" // 🟡 D-6: exige evidência; SECRETARIA não pode
  | "SIMULAR_REMANEJAMENTO"
  | "APLICAR_REMANEJAMENTO"; // SRE_TECNICO simula mas NÃO aplica

const ACOES_POR_PERFIL: Record<Perfil, ReadonlySet<AcaoEscrita>> = {
  UNIDADE_SECRETARIA: new Set(["REGISTRAR_CONTATO", "REGISTRAR_RECUSA"]),
  UNIDADE_GESTOR: new Set(["REGISTRAR_CONTATO", "REGISTRAR_RECUSA", "REGISTRAR_DESISTENCIA_TOTAL"]),
  SRE_TECNICO: new Set(["REGISTRAR_CONTATO", "REGISTRAR_RECUSA", "REGISTRAR_DESISTENCIA_TOTAL", "SIMULAR_REMANEJAMENTO"]),
  SRE_GESTOR: new Set([
    "REGISTRAR_CONTATO",
    "REGISTRAR_RECUSA",
    "REGISTRAR_DESISTENCIA_TOTAL",
    "SIMULAR_REMANEJAMENTO",
    "APLICAR_REMANEJAMENTO",
  ]),
  SME_ADMIN: new Set([
    "REGISTRAR_CONTATO",
    "REGISTRAR_RECUSA",
    "REGISTRAR_DESISTENCIA_TOTAL",
    "SIMULAR_REMANEJAMENTO",
    "APLICAR_REMANEJAMENTO",
  ]),
};

export function podeExecutar(perfil: Perfil, acao: AcaoEscrita): boolean {
  return ACOES_POR_PERFIL[perfil].has(acao);
}

/**
 * Minimiza um objeto de candidato para o perfil: remove FISICAMENTE do
 * payload todo campo fora da lista permitida (nunca filtrar só no front —
 * "se chegou no navegador, vazou").
 */
export function minimizarPayload<T extends Partial<Record<CampoCandidato, unknown>>>(
  perfil: Perfil,
  payload: T,
): Partial<T> {
  const permitidos = CAMPOS_POR_PERFIL[perfil];
  const saida: Partial<T> = {};
  for (const chave of Object.keys(payload) as Array<keyof T & CampoCandidato>) {
    if (permitidos.has(chave)) saida[chave] = payload[chave];
  }
  return saida;
}
