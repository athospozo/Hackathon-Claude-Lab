// Fila de convocação (aba "Resultado Creche") — protótipo sem backend.
// Lista determinística por (unidade, grupamento, horário), espelhando o
// read model ItemFila da A-15: posição, código anonimizado, pontuação e
// situação — SEM itens da régua (dado sensível) e SEM nome de criança.

import { hashEstavel } from "./probabilidade";
import type { Grupamento, Horario } from "./tipos";

export interface ItemFilaExibicao {
  posicao: number;
  codigoAluno: string; // padrão anonimizado das bases: aluno_NNNNNNN
  pontuacao: number;
  situacao: "Confirmado" | "Selecionado" | "Lista de espera";
  dataInscricao: string;
}

export interface FilaUnidade {
  vagas: number;
  notaDeCorte: number;
  itens: ItemFilaExibicao[];
}

const DATAS_INSCRICAO = ["09/12/2025", "10/12/2025", "11/12/2025", "12/12/2025"] as const;

export function gerarFila(
  unidadeId: string,
  grupamento: Grupamento,
  horario: Horario,
): FilaUnidade {
  const semente = `${unidadeId}|${grupamento}|${horario}`;
  const h = hashEstavel(semente);
  const vagas = 8 + (h % 12); // 8 a 19 vagas
  const tamanho = vagas + 10 + ((h >>> 5) % 20); // sempre há lista de espera

  const brutos: Array<{ hi: number; pontuacao: number }> = [];
  for (let i = 0; i < tamanho; i++) {
    const hi = hashEstavel(`${semente}|${i}`);
    brutos.push({ hi, pontuacao: hi % 101 });
  }
  // Ordem da fila: pontuação DESC; empate resolvido por hash estável
  // (mesma regra da cadeia de desempate da A-05 — ordem total determinística).
  brutos.sort((a, b) => b.pontuacao - a.pontuacao || a.hi - b.hi);

  const itens: ItemFilaExibicao[] = brutos.map((bruto, indice) => {
    const posicao = indice + 1;
    const dentroDasVagas = posicao <= vagas;
    return {
      posicao,
      codigoAluno: `aluno_${String(1_000_000 + (bruto.hi % 9_000_000))}`,
      pontuacao: bruto.pontuacao,
      situacao: dentroDasVagas
        ? bruto.hi % 4 === 0
          ? "Selecionado"
          : "Confirmado"
        : "Lista de espera",
      dataInscricao: DATAS_INSCRICAO[bruto.hi % DATAS_INSCRICAO.length] ?? "09/12/2025",
    };
  });

  const ultimoDentro = itens[vagas - 1];
  return { vagas, notaDeCorte: ultimoDentro ? ultimoDentro.pontuacao : 0, itens };
}
