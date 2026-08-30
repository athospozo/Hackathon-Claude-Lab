// D-11 — histórico de contato do candidato (protótipo determinístico) e
// utilidades de janela de contato (A-09) com relógio INJETADO — nunca
// Date.now() dentro da regra.

import type { DesfechoContato, RegistroContato } from "@creche/contracts";
import { hashEstavel } from "./dados";

const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"] as const;

export interface Janela {
  diaSemana: number;
  horaInicio: string;
  horaFim: string;
}

/**
 * "Está na janela de contato agora?" — função pura, recla o relógio por
 * parâmetro em America/Sao_Paulo (o chamador converte antes).
 * Sem janela declarada → null ("sem preferência"), nunca uma janela
 * padrão inventada (aceite da A-09 e caso SEM_JANELA_DE_CONTATO da fixture).
 */
export function estaEmJanelaDeContato(
  diaSemanaLocal: number,
  horaLocal: string, // "HH:MM" já em America/Sao_Paulo
  janelas: readonly Janela[],
): boolean | null {
  if (janelas.length === 0) return null;
  return janelas.some(
    (j) => j.diaSemana === diaSemanaLocal && j.horaInicio <= horaLocal && horaLocal < j.horaFim,
  );
}

export function rotuloJanela(janela: Janela): string {
  return `${DIAS_SEMANA[janela.diaSemana] ?? "?"} ${janela.horaInicio}–${janela.horaFim}`;
}

// ---------- Timeline determinística ----------

const DESFECHOS_SAIDA: readonly DesfechoContato[] = [
  "MENSAGEM_ENTREGUE",
  "MENSAGEM_LIDA",
  "NAO_ATENDEU",
  "FALOU_COM_RESPONSAVEL",
  "FALOU_COM_TERCEIRO",
  "NUMERO_INVALIDO",
];

const CANAIS = ["WHATSAPP", "LIGACAO", "SMS", "EMAIL"] as const;

/**
 * Gera a timeline fictícia de contatos de uma inscrição — determinística
 * por hash, ordenada por `quando` desc. Em produção, isto vem da tabela
 * `contato` alimentada por C-07/C-08 (automático) e pela unidade (manual).
 */
export function historicoDeContato(inscricaoId: string, unidadeId: string): RegistroContato[] {
  const h = hashEstavel(`contato|${inscricaoId}`);
  const quantidade = h % 5; // 0 a 4 contatos — inclui o caso NUNCA_CONTATADO
  const registros: RegistroContato[] = [];
  for (let i = 0; i < quantidade; i++) {
    const hi = hashEstavel(`contato|${inscricaoId}|${i}`);
    const dia = 20 + (hi % 9); // 20–28/01/2026
    const desfecho = DESFECHOS_SAIDA[hi % DESFECHOS_SAIDA.length] ?? "NAO_ATENDEU";
    const automatico = hi % 3 !== 0;
    registros.push({
      inscricaoId,
      unidadeId: normalizarParaContrato(unidadeId),
      quando: `2026-01-${String(dia).padStart(2, "0")}T${String(9 + (hi % 8)).padStart(2, "0")}:${String(hi % 60).padStart(2, "0")}:00.000Z`,
      canal: automatico ? "WHATSAPP" : (CANAIS[hi % CANAIS.length] ?? "LIGACAO"),
      direcao: hi % 7 === 0 ? "ENTRADA" : "SAIDA",
      autor: automatico
        ? { tipo: "SISTEMA", id: "broadcast-c07" }
        : { tipo: "UNIDADE", id: `servidor-${hi % 90}` },
      desfecho,
      observacao: null, // opcional por requisito — obrigatório mata o histórico
      proximoPasso: null,
      proximaTentativaEm: null,
    });
  }
  return registros.sort((a, b) => (a.quando < b.quando ? 1 : -1));
}

function normalizarParaContrato(unidadeId: string): string {
  return unidadeId.replace(/^0+(?=\d)/, "");
}

export interface DerivadosContato {
  tentativasSemSucesso: number;
  nuncaContatado: boolean;
  escaladaParaSre: boolean; // 3+ tentativas sem sucesso
}

const DESFECHOS_DE_SUCESSO: ReadonlySet<DesfechoContato> = new Set([
  "FALOU_COM_RESPONSAVEL",
  "COMPARECEU",
  "PROMETEU_COMPARECER",
  "MENSAGEM_LIDA",
]);

/** Deriva os badges da lista: `tentativasSemSucesso` zera ao primeiro sucesso (do mais antigo ao mais novo). */
export function derivadosDeContato(registros: readonly RegistroContato[]): DerivadosContato {
  const cronologico = [...registros].sort((a, b) => (a.quando < b.quando ? -1 : 1));
  let tentativasSemSucesso = 0;
  for (const registro of cronologico) {
    if (registro.direcao !== "SAIDA") continue;
    if (DESFECHOS_DE_SUCESSO.has(registro.desfecho)) tentativasSemSucesso = 0;
    else tentativasSemSucesso += 1;
  }
  return {
    tentativasSemSucesso,
    nuncaContatado: registros.length === 0,
    escaladaParaSre: tentativasSemSucesso >= 3,
  };
}

export const ROTULO_DESFECHO: Record<DesfechoContato, string> = {
  FALOU_COM_RESPONSAVEL: "Falou com o responsável",
  FALOU_COM_TERCEIRO: "Falou com terceiro",
  NAO_ATENDEU: "Não atendeu",
  NUMERO_INVALIDO: "Número inválido",
  MENSAGEM_ENTREGUE: "Mensagem entregue",
  MENSAGEM_LIDA: "Mensagem lida",
  COMPARECEU: "Compareceu",
  PROMETEU_COMPARECER: "Prometeu comparecer",
  SEM_SUCESSO_OUTRO: "Sem sucesso (outro)",
};

/** Máscara de telefone para exibição (LGPD) — nunca o número completo na timeline. */
export function mascararTelefone(telefone: string): string {
  const digitos = telefone.replace(/\D/g, "");
  if (digitos.length < 8) return "****";
  return `${digitos.slice(0, 4)}****${digitos.slice(-4)}`;
}
