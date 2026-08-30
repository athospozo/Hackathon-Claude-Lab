// Indicação de grupamento pelo sistema (Res. 542, Art. 6º, §2º): calculado
// a partir da data de nascimento, com data-base 31/03/2026 (Art. 5º).

import type { Grupamento } from "./tipos";

export const DATA_BASE = new Date(2026, 2, 31); // 31/03/2026

export interface ResultadoGrupamento {
  elegivel: boolean;
  grupamento: Grupamento | null;
  mensagem: string;
}

function idadeEmMeses(nascimento: Date, referencia: Date): number {
  let meses =
    (referencia.getFullYear() - nascimento.getFullYear()) * 12 +
    (referencia.getMonth() - nascimento.getMonth());
  if (referencia.getDate() < nascimento.getDate()) meses -= 1;
  return meses;
}

export function indicarGrupamento(nascimentoIso: string): ResultadoGrupamento {
  if (!nascimentoIso) {
    return { elegivel: false, grupamento: null, mensagem: "" };
  }
  const nascimento = new Date(`${nascimentoIso}T12:00:00`);
  if (Number.isNaN(nascimento.getTime())) {
    return { elegivel: false, grupamento: null, mensagem: "Data inválida." };
  }
  const meses = idadeEmMeses(nascimento, DATA_BASE);
  if (meses < 6) {
    return {
      elegivel: false,
      grupamento: null,
      mensagem:
        "A criança precisa ter 6 meses completos até 31/03/2026 (Res. SME 542, Art. 5º).",
    };
  }
  if (meses > 47) {
    return {
      elegivel: false,
      grupamento: null,
      mensagem:
        "A criança ultrapassa 3 anos e 11 meses em 31/03/2026 — inscrição em Pré-Escola, não em Creche.",
    };
  }
  const anos = Math.floor(meses / 12);
  const grupamento: Grupamento =
    anos < 1
      ? "Berçário I (Lactário)"
      : anos === 1
        ? "Berçário II"
        : anos === 2
          ? "Maternal I"
          : "Maternal II";
  return {
    elegivel: true,
    grupamento,
    mensagem: `Idade em 31/03/2026: ${anos} ano(s) e ${meses % 12} mês(es).`,
  };
}
