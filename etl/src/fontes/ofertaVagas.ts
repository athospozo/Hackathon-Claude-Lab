import { normalizarCodigoUnidade } from "@creche/geo";
import { CAMINHOS } from "../lib/caminhos.js";
import { abrirEscritaNdjson, escreverResumo, garantirDiretorioSaida } from "../lib/saida.js";
import { abrirPlanilha, valorCelula, type ValorCelula } from "../lib/xlsx.js";
import type { Worksheet } from "exceljs";

export type FonteOferta = "PUBLICA" | "PARCEIRA";

export interface LinhaOferta {
  ano: number;
  fonte: FonteOferta;
  unidadeId: string | null; // null quando a planilha da fonte não traz código (ex.: Parceiras 2021)
  cre: number | null;
  grupamento: "BERCARIO" | "MATERNAL_I" | "MATERNAL_II" | null; // null = total da unidade, sem quebra
  horario: "INTEGRAL" | "PARCIAL" | null;
  metrica: "ALUNOS" | "TURMAS" | "VAGAS";
  valor: number;
}

export interface ResumoOfertaVagas {
  totalLinhas: number;
  linhasPorAno: Record<number, number>;
  linhasSemUnidadeId: number;
  unidadesDistintasNormalizadas: number;
  todaUnidadeIdNormalizada: boolean;
}

const MAPA_GRUPAMENTO_PUBLICA: Record<string, LinhaOferta["grupamento"]> = {
  Berçário: "BERCARIO",
  "Maternal I": "MATERNAL_I",
  "Maternal II": "MATERNAL_II",
};

function normalizarTexto(v: ValorCelula): string {
  return String(v ?? "").trim();
}

// --- fonte pública: totalalunoscreche20XX.xlsx --------------------------
// O número de linhas de cabeçalho varia por ano: a maioria empilha
// grupamento / horário / métrica (3 linhas), mas 2022 não quebra por
// horário (só grupamento / métrica, 2 linhas). Em vez de fixar a posição,
// acha a primeira linha de dado (coluna "Designação" numérica) e usa tudo
// acima como banda de cabeçalho, coluna a coluna. As colunas de
// "CRECHE(S) TOTAL" são agregado por fórmula — ignoradas, para não somar
// duas vezes o que já está nas colunas de grupamento. A última linha —
// "Total" geral da planilha, sem código de unidade — também é ignorada.
async function carregarPublicaDoAno(ano: number, ndjson: { escrever(r: LinhaOferta): void }): Promise<number> {
  const wb = await abrirPlanilha(CAMINHOS.ofertaVagas.publica(ano));
  const aba = wb.worksheets[0];
  if (!aba) throw new Error(`nenhuma aba em ${CAMINHOS.ofertaVagas.publica(ano)}`);

  const pareceCodigoUnidade = (v: ValorCelula): boolean =>
    typeof v === "number" || (typeof v === "string" && /^\d+$/.test(v.trim()));

  let primeiraLinhaDado = -1;
  for (let r = 1; r <= aba.rowCount; r++) {
    if (pareceCodigoUnidade(valorCelula(aba.getRow(r).getCell(2).value))) {
      primeiraLinhaDado = r;
      break;
    }
  }
  if (primeiraLinhaDado === -1) throw new Error(`nenhuma linha de dado em ${CAMINHOS.ofertaVagas.publica(ano)}`);
  const linhasCabecalho = primeiraLinhaDado - 1;

  type ColunaInfo = { grupamento: LinhaOferta["grupamento"]; horario: LinhaOferta["horario"]; metrica: "ALUNOS" | "TURMAS" };
  const colunas: (ColunaInfo | null)[] = new Array(aba.columnCount + 1).fill(null);
  for (let c = 4; c <= aba.columnCount; c++) {
    const pilha: string[] = [];
    for (let r = 1; r <= linhasCabecalho; r++) {
      const v = normalizarTexto(valorCelula(aba.getRow(r).getCell(c).value));
      if (v !== "") pilha.push(v);
    }

    const grupamento = pilha.map((v) => MAPA_GRUPAMENTO_PUBLICA[v]).find((v) => v !== undefined) ?? null;
    if (grupamento === null) continue; // "CRECHE(S) TOTAL" ou coluna não reconhecida

    const metricaBruto = (pilha.at(-1) ?? "").toUpperCase();
    const metrica: "ALUNOS" | "TURMAS" | null =
      metricaBruto === "ALUNO" ? "ALUNOS" : metricaBruto === "TURMA" ? "TURMAS" : null;
    if (metrica === null) continue;

    const horarioBruto = pilha.length >= 3 ? pilha[1] : null;
    const horario: LinhaOferta["horario"] =
      horarioBruto === "TU" || horarioBruto === "Integral" ? "INTEGRAL"
        : horarioBruto === "TP" || horarioBruto === "Parcial" ? "PARCIAL"
        : null; // 2022 não quebra por horário — fica null (total do grupamento)

    colunas[c] = { grupamento, horario, metrica };
  }

  let n = 0;
  for (let r = primeiraLinhaDado; r <= aba.rowCount; r++) {
    const linha = aba.getRow(r);
    const designacao = valorCelula(linha.getCell(2).value);
    if (!pareceCodigoUnidade(designacao)) continue; // ex.: linha "Total"

    const cre = valorCelula(linha.getCell(1).value);
    const unidadeId = normalizarCodigoUnidade(designacao as string | number);

    for (let c = 4; c <= aba.columnCount; c++) {
      const info = colunas[c];
      if (!info) continue;
      const valor = valorCelula(linha.getCell(c).value);
      if (typeof valor !== "number") continue;
      ndjson.escrever({
        ano,
        fonte: "PUBLICA",
        unidadeId,
        cre: typeof cre === "number" ? cre : Number(cre) || null,
        grupamento: info.grupamento,
        horario: info.horario,
        metrica: info.metrica,
        valor,
      });
      n += 1;
    }
  }
  return n;
}

// --- fonte conveniada: Parceiras20XX.xlsx --------------------------------
// As 5 planilhas têm layouts diferentes ano a ano (colunas, nomes de aba,
// número de linhas de cabeçalho). Em vez de fixar posição, resolvemos o
// nome de cada coluna varrendo as 3 primeiras linhas de cima para baixo e
// mantendo o último rótulo não vazio visto — o de baixo é sempre o mais
// específico ("Vagas" sob o guarda-chuva "B I"). Isso generaliza sem
// hardcode por ano, ao custo de não separar vagas por grupamento em todos
// os anos — aceitável, porque o pedido (S0-03) só exige que a oferta
// carregue para os 5 anos e que toda unidade com código tenha
// `unidadeId` normalizado, não uma quebra fina por grupamento aqui.
const ABAS_AUXILIARES = new Set(["apoio", "endereços", "enderecos", "quadro resumo"]);

function encontrarAbaPrincipal(wb: { worksheets: Worksheet[] }): Worksheet {
  const candidatas = wb.worksheets.filter((s) => !ABAS_AUXILIARES.has(s.name.trim().toLowerCase()));
  if (candidatas.length === 0) throw new Error("nenhuma aba principal encontrada (só auxiliares)");
  return candidatas.reduce((maior, atual) => (atual.rowCount > maior.rowCount ? atual : maior));
}

// A linha com a coluna "CRE" nem sempre é a primeira: 2024 tem 2 linhas de
// metadado soltas antes ("Realidade: X", "Fonte: ..."). Em vez de fixar a
// posição, acha a linha que contém a célula "CRE" e usa-a com a linha
// imediatamente acima (rótulo de grupamento, quando existe) — o rótulo mais
// específico (a linha da própria "CRE") sempre vence.
function resolverRotulosColuna(aba: Worksheet): { rotulos: string[]; linhaCre: number } {
  let linhaCre = -1;
  for (let r = 1; r <= Math.min(10, aba.rowCount); r++) {
    const linha = aba.getRow(r);
    for (let c = 1; c <= aba.columnCount; c++) {
      if (normalizarTexto(valorCelula(linha.getCell(c).value)).toUpperCase() === "CRE") {
        linhaCre = r;
        break;
      }
    }
    if (linhaCre !== -1) break;
  }
  if (linhaCre === -1) return { rotulos: [], linhaCre: -1 };

  const rotulos: string[] = new Array(aba.columnCount + 1).fill("");
  for (let r = Math.max(1, linhaCre - 1); r <= linhaCre; r++) {
    const linha = aba.getRow(r);
    for (let c = 1; c <= aba.columnCount; c++) {
      const v = normalizarTexto(valorCelula(linha.getCell(c).value));
      if (v !== "") rotulos[c] = v;
    }
  }
  return { rotulos, linhaCre };
}

function acharColuna(rotulos: string[], regex: RegExp, ultima = false): number | null {
  let achado: number | null = null;
  for (let c = 1; c < rotulos.length; c++) {
    if (regex.test(rotulos[c]!)) {
      achado = c;
      if (!ultima) return achado;
    }
  }
  return achado;
}

// 2021 traz a única coluna "CRE" em ordinal textual ("1ª", "2ª"), nunca
// numérica. Extrai o inteiro do prefixo em vez de exigir célula numérica.
function interpretarCre(v: ValorCelula): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const m = /^(\d+)/.exec(v.trim());
    if (m) return Number(m[1]);
  }
  return null;
}

async function carregarParceiraDoAno(ano: number, ndjson: { escrever(r: LinhaOferta): void }): Promise<number> {
  const wb = await abrirPlanilha(CAMINHOS.ofertaVagas.parceira(ano));
  const aba = encontrarAbaPrincipal(wb);
  const { rotulos, linhaCre } = resolverRotulosColuna(aba);
  if (linhaCre === -1) throw new Error(`coluna CRE não encontrada em Parceiras${ano}.xlsx/${aba.name}`);

  // 2022 tem duas colunas rotuladas "CRE": a 1ª em ordinal textual ("1ª"), a
  // 2ª numérica. Pegar a última "CRE" resolve os dois casos sem depender de
  // quantas colunas duplicadas existem.
  const colCre = acharColuna(rotulos, /^CRE$/i, true);
  const colUnidade = acharColuna(rotulos, /C[OÓ]DIGO|DESIGNA[CÇ][AÃ]O/i);
  const colVagas = acharColuna(rotulos, /^VAGAS$/i, true);
  if (colCre === null) throw new Error(`coluna CRE não encontrada em Parceiras${ano}.xlsx/${aba.name}`);

  // dado começa na primeira linha após o cabeçalho em que a coluna CRE dá um inteiro
  let primeiraLinhaDado = -1;
  for (let r = linhaCre + 1; r <= aba.rowCount; r++) {
    if (interpretarCre(valorCelula(aba.getRow(r).getCell(colCre).value)) !== null) {
      primeiraLinhaDado = r;
      break;
    }
  }
  if (primeiraLinhaDado === -1) throw new Error(`nenhuma linha de dado em Parceiras${ano}.xlsx/${aba.name}`);

  let n = 0;
  for (let r = primeiraLinhaDado; r <= aba.rowCount; r++) {
    const linha = aba.getRow(r);
    const creBruto = interpretarCre(valorCelula(linha.getCell(colCre).value));
    if (creBruto === null) continue;

    const unidadeBruta = colUnidade ? valorCelula(linha.getCell(colUnidade).value) : null;
    const unidadeId =
      unidadeBruta === null || unidadeBruta === "" ? null : normalizarCodigoUnidade(unidadeBruta as string | number);

    const vagas = colVagas ? valorCelula(linha.getCell(colVagas).value) : null;
    if (typeof vagas !== "number") continue;

    ndjson.escrever({
      ano,
      fonte: "PARCEIRA",
      unidadeId,
      cre: creBruto,
      grupamento: null,
      horario: null,
      metrica: "VAGAS",
      valor: vagas,
    });
    n += 1;
  }
  return n;
}

export async function carregarOfertaVagas(): Promise<ResumoOfertaVagas> {
  await garantirDiretorioSaida();
  const ndjson = abrirEscritaNdjson("ofertaVagas");

  let totalLinhas = 0;
  let linhasSemUnidadeId = 0;
  const linhasPorAno: Record<number, number> = {};
  const unidades = new Set<string>();
  let todaUnidadeIdNormalizada = true;

  const contador = {
    escrever(r: LinhaOferta) {
      ndjson.escrever(r);
      totalLinhas += 1;
      linhasPorAno[r.ano] = (linhasPorAno[r.ano] ?? 0) + 1;
      if (r.unidadeId === null) {
        linhasSemUnidadeId += 1;
      } else {
        unidades.add(r.unidadeId);
        if (!/^[1-9]\d{3,6}$/.test(r.unidadeId)) todaUnidadeIdNormalizada = false;
      }
    },
  };

  for (const ano of CAMINHOS.ofertaVagas.anos) {
    await carregarPublicaDoAno(ano, contador);
    await carregarParceiraDoAno(ano, contador);
  }

  await ndjson.fechar();

  const resumo: ResumoOfertaVagas = {
    totalLinhas,
    linhasPorAno,
    linhasSemUnidadeId,
    unidadesDistintasNormalizadas: unidades.size,
    todaUnidadeIdNormalizada,
  };
  await escreverResumo("ofertaVagas", resumo);
  return resumo;
}
