import type { Grupamento, Horario } from "@creche/contracts";

// "32%" sozinho não ajuda ninguém e convida a processo judicial (B-04). O
// texto nunca promete vaga — só descreve o histórico — e nunca inventa
// número quando não há base: `opcoesRecebidas === 0` é o único gatilho.

export interface ContextoExplicacao {
  ano: number;
  grupamento: Grupamento;
  horario: Horario;
  opcoesRecebidas: number;
  confirmadas: number;
  notaDeCorte: number | null;
  pontuacaoCandidato?: number | null;
}

const GRUPAMENTO_LEGIVEL: Record<Grupamento, string> = {
  BERCARIO: "Berçário",
  MATERNAL_I: "Maternal I",
  MATERNAL_II: "Maternal II",
};

const HORARIO_LEGIVEL: Record<Horario, string> = {
  INTEGRAL: "integral",
  PARCIAL: "parcial",
};

/** Texto legível para o cidadão, sem I/O e sem relógio. Nunca promete vaga. */
export function gerarExplicacao(contexto: ContextoExplicacao): string {
  const grupamento = GRUPAMENTO_LEGIVEL[contexto.grupamento];
  const horario = HORARIO_LEGIVEL[contexto.horario];

  if (contexto.opcoesRecebidas === 0) {
    return (
      `Não há base suficiente de ${grupamento} ${horario} nesta creche em ${contexto.ano} ` +
      "para estimar a partir do histórico dela — a estimativa usa a média da região."
    );
  }

  let texto =
    `Em ${contexto.ano} esta creche recebeu ${contexto.opcoesRecebidas} ` +
    `pedido${contexto.opcoesRecebidas === 1 ? "" : "s"} de ${grupamento} ${horario} e admitiu ` +
    `${contexto.confirmadas}.`;

  if (contexto.notaDeCorte !== null) {
    texto += ` A última criança admitida tinha ${contexto.notaDeCorte} pontos`;
    texto +=
      contexto.pontuacaoCandidato != null
        ? `; você tem ${contexto.pontuacaoCandidato} pontos.`
        : ".";
  }

  return texto;
}
