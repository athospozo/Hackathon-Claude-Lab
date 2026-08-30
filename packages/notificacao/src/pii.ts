// C-12 — Máscara de PII para log e serialização.
//
// A regra 8 do protocolo: PII NUNCA vai para log, em nenhum nível. Este módulo
// é a única porta de saída para log nas áreas da trilha C — quem loga usa
// `criarLogSeguro`, e o log seguro mascara TUDO, sempre, sem parâmetro para
// desligar. Não existe "log verboso de debug" que vaze telefone.
//
// Duas defesas complementares:
// 1. Por NOME de campo (denylist): nome, parentesco, telefone, e-mail, CEP,
//    observação e texto livre somem inteiros, independentemente do valor.
//    Cobre os campos novos: contato de emergência, endereços de referência e
//    o texto de justificativa — em especial PERICULOSIDADE.
// 2. Por PADRÃO no texto: telefone E.164, CEP, e-mail, token (par hex) e
//    aluno_anon são mascarados mesmo quando aparecem dentro de uma string
//    qualquer (mensagem de erro, URL, observação copiada).
//
// Mora em packages/notificacao por ser o único pacote da trilha C — api,
// worker e dashboard importam daqui.

const PADROES: ReadonlyArray<[RegExp, string]> = [
  [/\+55\d{10,11}/g, "[telefone]"],
  [/\b\d{5}-?\d{3}\b/g, "[cep]"],
  [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[email]"],
  // token de acompanhamento: seletor.verificador em hex (C-01)
  [/\b[0-9a-f]{32}\.[0-9a-f]{64}\b/gi, "[token]"],
  [/\baluno_anon[-_]?\w*/gi, "[aluno]"],
];

/** Nomes de campo que nunca saem em log, aconteça o que acontecer com o valor. */
export const CAMPOS_SENSIVEIS: readonly string[] = [
  "nome",
  "parentesco",
  "telefone",
  "email",
  "cep",
  "rua",
  "endereco",
  "enderecos",
  "observacao",
  "texto", // texto livre de justificativa — PERICULOSIDADE em especial
  "justificativa",
  "token",
  "hashVerificador",
  "alunoAnon",
  "aluno_anon",
];

const OCULTO = "[oculto]";

export function mascararTexto(texto: string): string {
  let saida = texto;
  for (const [padrao, substituto] of PADROES) {
    saida = saida.replace(padrao, substituto);
  }
  return saida;
}

/** Mascara recursivamente: campo sensível some inteiro; string passa pelo padrão. */
export function mascararValor(valor: unknown): unknown {
  if (typeof valor === "string") return mascararTexto(valor);
  if (Array.isArray(valor)) return valor.map(mascararValor);
  if (typeof valor === "object" && valor !== null) {
    const saida: Record<string, unknown> = {};
    for (const [chave, v] of Object.entries(valor)) {
      saida[chave] = CAMPOS_SENSIVEIS.includes(chave) ? OCULTO : mascararValor(v);
    }
    return saida;
  }
  return valor;
}

/**
 * URL para log de acesso: o caminho de acompanhamento carrega o token, e log
 * de acesso com token é sessão sequestrável por quem lê o log.
 */
export function sanitizarUrlParaLog(url: string): string {
  return mascararTexto(url).replace(/(\/acompanhar\/)[^/?#\s]+/g, "$1[token]");
}

export interface LogSeguro {
  info(mensagem: string, dados?: unknown): void;
  erro(mensagem: string, dados?: unknown): void;
}

/**
 * O único jeito de logar nas áreas da trilha C. `escrever` é injetado (stdout,
 * arquivo, coletor) — e TUDO que passa por aqui sai mascarado, nos dois níveis.
 */
export function criarLogSeguro(escrever: (linha: string) => void): LogSeguro {
  const linha = (nivel: string, mensagem: string, dados?: unknown): void => {
    const base = { nivel, mensagem: mascararTexto(mensagem), dados: dados === undefined ? undefined : mascararValor(dados) };
    escrever(JSON.stringify(base));
  };
  return {
    info: (mensagem, dados) => linha("info", mensagem, dados),
    erro: (mensagem, dados) => linha("erro", mensagem, dados),
  };
}
