import { readFile } from "node:fs/promises";
import { criarRng, hashString, SEED_FIXA } from "../seed.js";
import { escreverFixture, DIR_DATA } from "../lib/saida.js";

const GRUPAMENTOS = ["BERCARIO", "MATERNAL_I", "MATERNAL_II"] as const;
const HORARIOS = ["INTEGRAL", "PARCIAL"] as const;
const SOMA_MAXIMA_2025 = 100;
const ITENS_POR_UNIDADE = 10;

interface ItemFila {
  inscricaoId: string;
  unidadeId: string;
  grupamento: (typeof GRUPAMENTOS)[number];
  horario: (typeof HORARIOS)[number];
  posicao: number;
  pontuacaoTotal: number;
  somaMaximaDaRegua: number;
  chavesDesempate: Array<boolean | number | string>;
  dataInscricao: string;
  sintetico: true;
}

/**
 * Read model `ItemFila` para 30 unidades — alimenta o `FilaFake` de D-02 e
 * os testes de C-11 antes de A-04/A-05 existirem. `pontuacaoTotal` aqui é
 * um placeholder determinístico, não o resultado da régua real: é fixture
 * de teste, não fila oficial. `sintetico: true` deixa isso explícito.
 */
export async function gerarFilaClassificada(): Promise<void> {
  const bruto = await readFile(`${DIR_DATA}unidades-com-geo.json`, "utf-8");
  const unidades: Array<{ unidadeId: string }> = JSON.parse(bruto);

  const itens: ItemFila[] = [];
  for (const { unidadeId } of unidades) {
    const grupamento = GRUPAMENTOS[hashString(`${SEED_FIXA}:grup:${unidadeId}`) % GRUPAMENTOS.length]!;
    const horario = HORARIOS[hashString(`${SEED_FIXA}:hora:${unidadeId}`) % HORARIOS.length]!;
    const rng = criarRng((hashString(`${SEED_FIXA}:fila:${unidadeId}`) >>> 0) || 1);

    const candidatos = Array.from({ length: ITENS_POR_UNIDADE }, (_, i) => ({
      inscricaoId: `fixture-fila:${unidadeId}:${i}`,
      pontuacaoTotal: Math.floor(rng() * (SOMA_MAXIMA_2025 + 1)),
      dataInscricao: new Date(2025, 0, 1 + Math.floor(rng() * 90)).toISOString(),
    })).sort((a, b) => b.pontuacaoTotal - a.pontuacaoTotal || (a.inscricaoId < b.inscricaoId ? -1 : 1));

    candidatos.forEach((c, i) => {
      itens.push({
        inscricaoId: c.inscricaoId,
        unidadeId,
        grupamento,
        horario,
        posicao: i + 1,
        pontuacaoTotal: c.pontuacaoTotal,
        somaMaximaDaRegua: SOMA_MAXIMA_2025,
        chavesDesempate: [false, false, c.dataInscricao, hashString(c.inscricaoId)],
        dataInscricao: c.dataInscricao,
        sintetico: true,
      });
    });
  }

  await escreverFixture("fila-classificada.json", itens);
}
