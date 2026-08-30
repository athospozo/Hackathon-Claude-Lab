// Consulta de inscrição (aba "Consulta Inscrição") — protótipo sem backend.
// O resultado é DERIVADO DETERMINISTICAMENTE do protocolo + CPF (mesma regra
// dos fakes da A-02: nada de Math.random), só para demonstrar a tela. Em
// produção, isto é o GET /inscricoes/:id da tarefa A-07.

import { hashEstavel } from "./probabilidade";
import { somenteDigitos } from "./validacao";
import { UNIDADES } from "./unidades";
import type { Unidade } from "./tipos";

export const REGEX_PROTOCOLO = /^CRE-2026-\d{6}$/;

/** Protocolo do comprovante — determinístico a partir do CPF + nascimento. */
export function gerarProtocolo(cpfCrianca: string, nascimentoCrianca: string): string {
  const semente = `${somenteDigitos(cpfCrianca)}|${nascimentoCrianca}`;
  const numero = String(hashEstavel(semente) % 1_000_000).padStart(6, "0");
  return `CRE-2026-${numero}`;
}

export type SituacaoOpcao = "Selecionado" | "Lista de espera" | "Confirmado";

export interface OpcaoConsultada {
  ordem: number;
  unidade: Unidade;
  situacao: SituacaoOpcao;
  posicaoNaFila: number | null; // null quando não está em lista de espera
  horario: "Integral" | "Parcial";
}

export interface ResultadoConsulta {
  protocolo: string;
  pontuacao: number;
  etapaAtual: string;
  opcoes: OpcaoConsultada[];
}

/**
 * Devolve o andamento fictício da inscrição, ou null se o protocolo não tem
 * o formato válido (CRE-2026-NNNNNN).
 */
export function consultarInscricao(
  protocolo: string,
  cpfResponsavel: string,
): ResultadoConsulta | null {
  const protocoloLimpo = protocolo.trim().toUpperCase();
  if (!REGEX_PROTOCOLO.test(protocoloLimpo)) return null;

  const h = hashEstavel(`${protocoloLimpo}|${somenteDigitos(cpfResponsavel)}`);
  const pontuacao = h % 101;
  const totalOpcoes = 2 + (h % 3); // 2 a 4 opções

  const opcoes: OpcaoConsultada[] = [];
  for (let i = 0; i < totalOpcoes; i++) {
    const hi = hashEstavel(`${protocoloLimpo}|opcao|${i}`);
    const unidade = UNIDADES[hi % UNIDADES.length];
    if (!unidade) continue;
    // A 1ª opção pode estar "Selecionado" (convocada); as demais aguardam.
    const selecionada = i === 0 && hi % 3 === 0;
    opcoes.push({
      ordem: i + 1,
      unidade,
      situacao: selecionada ? "Selecionado" : "Lista de espera",
      posicaoNaFila: selecionada ? null : 1 + (hi % 60),
      horario: hi % 6 === 0 ? "Parcial" : "Integral",
    });
  }

  const temSelecionada = opcoes.some((o) => o.situacao === "Selecionado");
  return {
    protocolo: protocoloLimpo,
    pontuacao,
    etapaAtual: temSelecionada
      ? "Convocação em andamento — confirme a matrícula na unidade em até 2 dias úteis após o contato (Art. 14)"
      : "Classificado — aguardando abertura de vaga nas unidades escolhidas",
    opcoes,
  };
}
