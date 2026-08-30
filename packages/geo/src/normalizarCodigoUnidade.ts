/**
 * `01_QueryA` traz códigos de unidade com zeros à esquerda (ex. `0101601`).
 * O arquivo de geolocalização traz os mesmos códigos como célula numérica do
 * Excel, sem zeros à esquerda (ex. `101601`). Join direto: 150/872 (17,2%).
 * Join após normalizar: 852/872 (97,7%). Ver FATOS-DOS-DADOS.md §5.1.
 */
export function normalizarCodigoUnidade(codigoCru: string | number): string {
  const semEspacos = String(codigoCru).trim();
  const semZerosAEsquerda = semEspacos.replace(/^0+(?=\d)/, "");
  return semZerosAEsquerda;
}
