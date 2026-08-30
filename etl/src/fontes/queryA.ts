import { normalizarCodigoUnidade } from "@creche/geo";
import { lerCsv } from "../lib/csv.js";
import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";

const MAPA_GRUPAMENTO: Record<string, "BERCARIO" | "MATERNAL_I" | "MATERNAL_II"> = {
  Berçário: "BERCARIO",
  "Maternal I": "MATERNAL_I",
  "Maternal II": "MATERNAL_II",
};

const MAPA_HORARIO: Record<string, "INTEGRAL" | "PARCIAL"> = {
  Integral: "INTEGRAL",
  Parcial: "PARCIAL",
};

// A grafia exata da base, sem acento nem cedilha (FATOS-DOS-DADOS.md §4).
const MAPA_SITUACAO: Record<string, string> = {
  Ativo: "ATIVO",
  Selecionado: "SELECIONADO",
  "Selecionado da lista": "SELECIONADO_DA_LISTA",
  "Lista de espera": "LISTA_DE_ESPERA",
  Confirmado: "CONFIRMADO",
  Cancelado: "CANCELADO",
  "Cancelado pelo sistema": "CANCELADO_PELO_SISTEMA",
  "Cancelado na confirmacao": "CANCELADO_NA_CONFIRMACAO",
};

const GRUPAMENTOS_CANONICOS: ReadonlySet<string> = new Set(Object.values(MAPA_GRUPAMENTO));
const HORARIOS_CANONICOS: ReadonlySet<string> = new Set(Object.values(MAPA_HORARIO));
const SITUACOES_CANONICAS: ReadonlySet<string> = new Set(Object.values(MAPA_SITUACAO));

export interface LinhaInscricaoOpcao {
  ano: number;
  prmId: number;
  plmId: number;
  iplId: number;
  opcao: number;
  unidadeId: string;
  nomeUnidade: string;
  grupamento: string;
  horario: string;
  dataCriacao: string;
  alunoAnon: string;
  sexoCrianca: string;
  nascimentoAlunoAnomes: string;
  responsavelAnon: string;
  cep: string | null;
  bairro: string | null;
  situacao: string;
}

export interface ResumoQueryA {
  totalLinhas: number;
  unidadesDistintas: string[];
  totalInscricoesDistintas: number;
  cepNulos: number;
  bairroNulos: number;
  situacaoContagem: Record<string, number>;
  situacaoDesconhecida: string[];
  grupamentoDesconhecido: string[];
  horarioDesconhecido: string[];
}

// Chave de inscrição: (prm_id, plm_id, ipl_id) — única mesmo entre anos,
// porque prm_id já identifica o processo do ano. Usada por queryB.ts para
// achar respostas órfãs e inscrições sem nenhuma resposta, sem reabrir o
// CSV.gz de 837 mil linhas uma segunda vez.
export function chaveInscricao(prmId: number, plmId: number, iplId: number): string {
  return `${prmId}|${plmId}|${iplId}`;
}

// Mapeia para o enum canônico; devolve o valor cru (marcado desconhecido
// pelo chamador) quando a régua de tradução não cobre o valor.
function mapEnumOuFalha(mapa: Record<string, string>, bruto: string): string {
  return mapa[bruto.trim()] ?? bruto;
}

// Gerador puro (sem side effect de I/O de saída): S0-04 reusa isto para
// amostrar fixtures sem reimplementar o parsing de 01_QueryA.
export async function* iterarQueryA(): AsyncGenerator<{
  linha: LinhaInscricaoOpcao;
  situacaoBruta: string;
  grupamentoBruto: string;
}> {
  for await (const l of lerCsv(CAMINHOS.queryA, { gzip: true, comCabecalho: true })) {
    const unidadeId = normalizarCodigoUnidade(l["unidade"] ?? "");
    const grupamentoBruto = l["grupamento"] ?? "";
    const grupamento = mapEnumOuFalha(MAPA_GRUPAMENTO, grupamentoBruto);
    const horario = mapEnumOuFalha(MAPA_HORARIO, l["horario"] ?? "");
    const situacaoBruta = l["situacao"] ?? "";
    const situacao = mapEnumOuFalha(MAPA_SITUACAO, situacaoBruta);

    const linha: LinhaInscricaoOpcao = {
      ano: Number(l["ano"]),
      prmId: Number(l["prm_id"]),
      plmId: Number(l["plm_id"]),
      iplId: Number(l["ipl_id"]),
      opcao: Number(l["opcao"]),
      unidadeId,
      nomeUnidade: l["nome_unidade"] ?? "",
      grupamento,
      horario,
      dataCriacao: l["data_criacao"] ?? "",
      alunoAnon: l["aluno_anon"] ?? "",
      sexoCrianca: l["sexo_crianca"] ?? "",
      nascimentoAlunoAnomes: l["nascimento_aluno_anomes"] ?? "",
      responsavelAnon: l["responsavel_anon"] ?? "",
      cep: l["CEP"] ?? null,
      bairro: l["bairro"] ?? null,
      situacao,
    };
    yield { linha, situacaoBruta, grupamentoBruto };
  }
}

export async function carregarQueryA(): Promise<ResumoQueryA> {
  await garantirDiretorioSaida();
  const ndjson = abrirEscritaNdjson("queryA");

  let totalLinhas = 0;
  const unidades = new Set<string>();
  const inscricoes = new Set<string>();
  let cepNulos = 0;
  let bairroNulos = 0;
  const situacaoContagem = new Map<string, number>();
  const situacaoDesconhecida = new Set<string>();
  const grupamentoDesconhecido = new Set<string>();
  const horarioDesconhecido = new Set<string>();

  for await (const { linha, situacaoBruta } of iterarQueryA()) {
    if (!GRUPAMENTOS_CANONICOS.has(linha.grupamento)) grupamentoDesconhecido.add(linha.grupamento);
    if (!HORARIOS_CANONICOS.has(linha.horario)) horarioDesconhecido.add(linha.horario);
    if (!SITUACOES_CANONICAS.has(linha.situacao)) situacaoDesconhecida.add(situacaoBruta);

    ndjson.escrever(linha);
    totalLinhas += 1;
    unidades.add(linha.unidadeId);
    inscricoes.add(chaveInscricao(linha.prmId, linha.plmId, linha.iplId));
    if (linha.cep === null) cepNulos += 1;
    if (linha.bairro === null) bairroNulos += 1;
    situacaoContagem.set(situacaoBruta, (situacaoContagem.get(situacaoBruta) ?? 0) + 1);
  }

  await ndjson.fechar();
  await escreverResumo("queryA.chaves-inscricao", [...inscricoes].sort());

  const resumo: ResumoQueryA = {
    totalLinhas,
    unidadesDistintas: [...unidades].sort(),
    totalInscricoesDistintas: inscricoes.size,
    cepNulos,
    bairroNulos,
    situacaoContagem: Object.fromEntries(situacaoContagem),
    situacaoDesconhecida: [...situacaoDesconhecida],
    grupamentoDesconhecido: [...grupamentoDesconhecido],
    horarioDesconhecido: [...horarioDesconhecido],
  };
  await escreverResumo("queryA", resumo);
  return resumo;
}
