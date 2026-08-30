// Régua de pontuação do processo 2026 — Resolução SME nº 542, de 18/11/2025
// (Diário Oficial, Anexo I, Art. 6º, §4º e §8º).
// A régua é dado versionado (Trilha A, A-03): esta tabela reflete o texto
// publicado e soma exatamente 100 pontos nos critérios pontuados.

export interface CriterioRegua {
  id: string;
  alinea: string;
  texto: string;
  pontos: number;
  ehDesempate: boolean;
  dica?: string;
}

export const ANO_PROCESSO = 2026;

export const REGUA_2026: readonly CriterioRegua[] = [
  {
    id: "cadunico",
    alinea: "a",
    texto:
      "Criança cuja família seja inscrita no CadÚnico (Cadastro Único para Programas Sociais)?",
    pontos: 51,
    ehDesempate: false,
    dica: "Comprovação: folha-resumo do CadÚnico atualizada.",
  },
  {
    id: "educacao_especial",
    alinea: "b",
    texto: "A criança é público da Educação Especial?",
    pontos: 15,
    ehDesempate: false,
    dica: "Comprovação: laudo ou relatório médico.",
  },
  {
    id: "bolsa_familia",
    alinea: "c",
    texto: "A família é beneficiária do Programa Bolsa Família?",
    pontos: 5,
    ehDesempate: false,
  },
  {
    id: "pequenos_cariocas",
    alinea: "d",
    texto: "A criança é público do Programa Pequenos Cariocas?",
    pontos: 5,
    ehDesempate: false,
  },
  {
    id: "violencia_domestica",
    alinea: "e",
    texto:
      "A criança e/ou familiares de seu convívio diário são vítimas de violência doméstica?",
    pontos: 5,
    ehDesempate: false,
  },
  {
    id: "monoparental",
    alinea: "f",
    texto: "A família da criança é monoparental?",
    pontos: 5,
    ehDesempate: false,
  },
  {
    id: "responsavel_deficiencia",
    alinea: "g",
    texto: "A criança possui pais ou responsáveis com deficiência?",
    pontos: 3,
    ehDesempate: false,
  },
  {
    id: "doenca_cronica",
    alinea: "h",
    texto:
      "A criança e/ou alguém do núcleo familiar é acometido por doenças crônicas graves?",
    pontos: 3,
    ehDesempate: false,
    dica: "Comprovação: laudo médico da Rede Pública Oficial de Saúde (Art. 6º, §11).",
  },
  {
    id: "uso_drogas",
    alinea: "i",
    texto:
      "Alguém do núcleo familiar faz uso abusivo de drogas e/ou álcool?",
    pontos: 2,
    ehDesempate: false,
  },
  {
    id: "presidiario",
    alinea: "j",
    texto: "Alguém do núcleo familiar é presidiário?",
    pontos: 2,
    ehDesempate: false,
  },
  {
    id: "refugiada",
    alinea: "k",
    texto: "A criança é refugiada?",
    pontos: 2,
    ehDesempate: false,
  },
  {
    id: "fila_2025",
    alinea: "l",
    texto:
      "A criança aguardou em fila de espera no ano de 2025 sem ter sido atendida?",
    pontos: 2,
    ehDesempate: false,
  },
  // §8º — critérios de desempate (não pontuam)
  {
    id: "irmao_matriculado",
    alinea: "I",
    texto: "Tem irmão matriculado na rede pública ou parceira?",
    pontos: 0,
    ehDesempate: true,
  },
  {
    id: "responsavel_menor_18",
    alinea: "II",
    texto:
      "A criança possui pais ou responsáveis com idade menor que 18 anos?",
    pontos: 0,
    ehDesempate: true,
  },
];

export const SOMA_MAXIMA_REGUA = REGUA_2026.filter((c) => !c.ehDesempate).reduce(
  (soma, c) => soma + c.pontos,
  0,
);

// Motor de pontuação puro (espelho de A-04): pergunta sem resposta soma 0
// e NÃO é tratada como "Não"; desempate soma 0 e entra nas chaves.
export function calcularPontuacao(respostas: Record<string, boolean | null>): {
  total: number;
  chavesDesempate: string[];
  semResposta: string[];
} {
  let total = 0;
  const chavesDesempate: string[] = [];
  const semResposta: string[] = [];
  for (const criterio of REGUA_2026) {
    const resposta = respostas[criterio.id];
    if (resposta === null || resposta === undefined) {
      semResposta.push(criterio.id);
      continue;
    }
    if (resposta && criterio.ehDesempate) chavesDesempate.push(criterio.id);
    if (resposta && !criterio.ehDesempate) total += criterio.pontos;
  }
  return { total: Math.min(total, SOMA_MAXIMA_REGUA), chavesDesempate, semResposta };
}
