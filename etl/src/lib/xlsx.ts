import ExcelJS from "exceljs";

export type ValorCelula = string | number | boolean | null;

/**
 * Normaliza o valor de uma célula do ExcelJS: fórmula vira o resultado
 * já cacheado pelo Excel (nunca reavaliamos fórmula), rich text vira texto
 * plano, célula vazia vira `null`. Respeita referência de célula — o próprio
 * ExcelJS já faz isso; o bug do parser ingênuo (FATOS-DOS-DADOS.md §6) é de
 * quem lê célula a célula por índice sequencial em vez de por coluna.
 */
export function valorCelula(bruto: ExcelJS.CellValue): ValorCelula {
  if (bruto === null || bruto === undefined) return null;
  if (typeof bruto === "object") {
    if ("result" in bruto) return valorCelula(bruto.result as ExcelJS.CellValue);
    if ("richText" in bruto) {
      return (bruto.richText as Array<{ text: string }>).map((r) => r.text).join("");
    }
    if (bruto instanceof Date) return bruto.toISOString();
    if ("text" in bruto) return String((bruto as { text: unknown }).text);
    return null;
  }
  return bruto;
}

export async function abrirPlanilha(caminho: string): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(caminho);
  return wb;
}

export function linhaComoLista(linha: ExcelJS.Row, colunas: number): ValorCelula[] {
  const vals: ValorCelula[] = [];
  for (let c = 1; c <= colunas; c++) {
    vals.push(valorCelula(linha.getCell(c).value));
  }
  return vals;
}
