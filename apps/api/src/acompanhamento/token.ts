// C-01 — Token de acesso opaco ao portal de acompanhamento.
//
// O portal não tem login: exigir senha de responsável que não tem e-mail é o
// que mata o canal. Toda a segurança do canal vem deste token, então ele é
// tratado como credencial — valor opaco, guardado só em hash, comparado em
// tempo constante, com expiração e revogável.
//
// Formato do valor: "<seletor>.<verificador>", ambos hex de bytes aleatórios.
// O seletor é o índice de busca e não é segredo; o verificador é o segredo, e
// só o hash dele é persistido. Sem essa divisão, ou o segredo inteiro vira
// índice no banco (e aí está em claro), ou a busca varre a tabela comparando
// hashes. A divisão é também o que dá sentido à comparação em tempo constante:
// há um segredo para comparar depois de encontrar a linha.
//
// Regra de negócio pura: relógio e aleatoriedade entram por parâmetro, nada de
// I/O aqui dentro. Persistência e HTTP são responsabilidade de quem chama.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Só precisa ser único e não-adivinhável o bastante para não ser enumerável. */
export const BYTES_SELETOR = 16; // 128 bits
/** Este é o segredo. 256 bits, bem acima do mínimo de 128 exigido. */
export const BYTES_VERIFICADOR = 32;

// Padrão de política, não decisão técnica: o ciclo de inscrição, classificação
// e chamada se arrasta por meses e o responsável volta ao link muitas vezes.
// 180 dias cobre um ciclo inteiro sem transformar o link em credencial eterna.
// Ajustável por chamada quando a SME definir a janela oficial.
export const VALIDADE_PADRAO_DIAS = 180;

const SEPARADOR = ".";
const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Texto único para toda negativa. Linguagem simples, sem "deferimento" nem
// "token inválido" — quem lê é o responsável, não o suporte (C-04).
export const MENSAGEM_ACESSO_NEGADO =
  "Não encontramos esta página. O endereço pode estar incompleto ou ter passado da validade. " +
  "Procure a creche onde você se inscreveu ou a CRE da sua região para receber um novo endereço.";

export type FonteAleatoria = (bytes: number) => Uint8Array;

/** O que é persistido. Não contém o verificador — só o hash dele. */
export interface RegistroToken {
  readonly seletor: string;
  readonly hashVerificador: string;
  readonly inscricaoId: string;
  readonly criadoEm: string;
  readonly expiraEm: string;
  readonly revogadoEm: string | null;
}

/** O que sai da geração. `valor` é a única vez em que o segredo existe em claro. */
export interface TokenAcompanhamento {
  readonly valor: string;
  readonly registro: RegistroToken;
}

export interface OpcoesGeracao {
  readonly validadeDias?: number;
  readonly aleatorio?: FonteAleatoria;
}

/**
 * Motivo da negativa. Existe para log operacional e auditoria, **nunca** para a
 * resposta: `respostaAcessoNegado()` não recebe parâmetro, então o motivo não
 * tem como atravessar a fronteira e virar oráculo de enumeração.
 */
export type MotivoNegativa =
  | "INEXISTENTE"
  | "VALOR_MALFORMADO"
  | "VERIFICADOR_INVALIDO"
  | "REVOGADO"
  | "EXPIRADO";

export type ResultadoAcesso =
  | { readonly autorizado: true; readonly inscricaoId: string }
  | { readonly autorizado: false; readonly motivoInterno: MotivoNegativa };

export interface RespostaAcessoNegado {
  readonly status: 404;
  readonly corpo: { readonly mensagem: string };
}

const aleatorioSeguro: FonteAleatoria = (bytes) => new Uint8Array(randomBytes(bytes));

function hex(bytes: Uint8Array): string {
  let saida = "";
  for (const b of bytes) saida += b.toString(16).padStart(2, "0");
  return saida;
}

function bytesDeHex(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(texto)) return null;
  const bytes = new Uint8Array(texto.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(texto.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function sha256(texto: string): Uint8Array {
  return new Uint8Array(createHash("sha256").update(texto, "utf-8").digest());
}

// Hash de referência para o caminho "seletor não encontrado". Comparar contra
// ele custa o mesmo que comparar contra um hash real, então o tempo de resposta
// não informa se aquele seletor existe no banco.
const HASH_AUSENTE = sha256("registro-inexistente");

function bytesAleatorios(aleatorio: FonteAleatoria, quantidade: number): Uint8Array {
  const bytes = aleatorio(quantidade);
  if (bytes.length !== quantidade) {
    // Fonte que devolve menos bytes derruba a entropia sem aviso — e um token
    // com 32 bits de entropia parece idêntico a um com 256.
    throw new Error(`fonte aleatória devolveu ${bytes.length} bytes, esperado ${quantidade}`);
  }
  return bytes;
}

export function gerarTokenAcompanhamento(
  inscricaoId: string,
  agora: Date,
  opcoes: OpcoesGeracao = {},
): TokenAcompanhamento {
  const validadeDias = opcoes.validadeDias ?? VALIDADE_PADRAO_DIAS;
  const aleatorio = opcoes.aleatorio ?? aleatorioSeguro;

  const seletor = hex(bytesAleatorios(aleatorio, BYTES_SELETOR));
  const verificador = hex(bytesAleatorios(aleatorio, BYTES_VERIFICADOR));

  return {
    valor: `${seletor}${SEPARADOR}${verificador}`,
    registro: {
      seletor,
      hashVerificador: hex(sha256(verificador)),
      inscricaoId,
      criadoEm: agora.toISOString(),
      expiraEm: new Date(agora.getTime() + validadeDias * MS_POR_DIA).toISOString(),
      revogadoEm: null,
    },
  };
}

function partirValor(valor: string): { seletor: string; verificador: string } | null {
  const partes = valor.split(SEPARADOR);
  if (partes.length !== 2) return null;
  const [seletor, verificador] = partes;
  if (!seletor || !verificador) return null;
  return { seletor, verificador };
}

/** Seletor a usar no `WHERE` da busca. `null` quando o valor é malformado. */
export function seletorDe(valor: string): string | null {
  return partirValor(valor)?.seletor ?? null;
}

export function avaliarAcesso(
  registro: RegistroToken | null,
  valorApresentado: string,
  agora: Date,
): ResultadoAcesso {
  const partes = partirValor(valorApresentado);
  const digestApresentado = sha256(partes?.verificador ?? "");
  const digestArmazenado = registro ? bytesDeHex(registro.hashVerificador) : null;

  // A comparação roda sempre, antes de qualquer decisão, e sempre sobre dois
  // buffers de 32 bytes — inclusive nos caminhos em que já sabemos que vai
  // falhar. É o que impede o tempo de resposta de virar oráculo.
  const referencia =
    digestArmazenado !== null && digestArmazenado.length === digestApresentado.length
      ? digestArmazenado
      : HASH_AUSENTE;
  const confere = timingSafeEqual(referencia, digestApresentado);

  if (partes === null) return { autorizado: false, motivoInterno: "VALOR_MALFORMADO" };
  if (registro === null) return { autorizado: false, motivoInterno: "INEXISTENTE" };
  // Seletor divergente significa que quem chamou buscou pela linha errada.
  // Tratar como inexistente evita que um bug de query se transforme em bypass.
  if (registro.seletor !== partes.seletor) return { autorizado: false, motivoInterno: "INEXISTENTE" };
  if (!confere) return { autorizado: false, motivoInterno: "VERIFICADOR_INVALIDO" };
  if (registro.revogadoEm !== null) return { autorizado: false, motivoInterno: "REVOGADO" };
  if (Date.parse(registro.expiraEm) <= agora.getTime()) {
    return { autorizado: false, motivoInterno: "EXPIRADO" };
  }
  return { autorizado: true, inscricaoId: registro.inscricaoId };
}

/**
 * Revogação irreversível por construção: não existe função que limpe
 * `revogadoEm`, e revogar de novo não move o carimbo — o primeiro é o que vale
 * para auditoria.
 */
export function revogarToken(registro: RegistroToken, agora: Date): RegistroToken {
  if (registro.revogadoEm !== null) return registro;
  return { ...registro, revogadoEm: agora.toISOString() };
}

/**
 * Resposta única para toda negativa. **Sem parâmetro, de propósito:** se a
 * resposta não pode variar com o motivo, não existe oráculo de enumeração.
 * Link inexistente, expirado e revogado são indistinguíveis de fora.
 */
export function respostaAcessoNegado(): RespostaAcessoNegado {
  return { status: 404, corpo: { mensagem: MENSAGEM_ACESSO_NEGADO } };
}
