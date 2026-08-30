import type { Coordenada } from "./coordenada.js";

export function normalizarNomeBairro(bairro: string): string {
  return bairro.trim().toUpperCase();
}

/**
 * Centroide (média aritmética de lat/long) das unidades de cada bairro —
 * função pura, sem I/O. Quem monta a lista real de unidades (as 1.941 do
 * arquivo de geo) decide, fora deste pacote (regra invíolável #7: nenhum
 * teste aqui lê o XLSX).
 */
export function calcularCentroidesBairro(
  unidades: ReadonlyArray<{ bairro: string | null; latitude: number; longitude: number }>,
): Map<string, Coordenada> {
  const somas = new Map<string, { latitude: number; longitude: number; n: number }>();

  for (const unidade of unidades) {
    if (unidade.bairro === null) continue;
    const chave = normalizarNomeBairro(unidade.bairro);
    const acumulado = somas.get(chave) ?? { latitude: 0, longitude: 0, n: 0 };
    acumulado.latitude += unidade.latitude;
    acumulado.longitude += unidade.longitude;
    acumulado.n += 1;
    somas.set(chave, acumulado);
  }

  return new Map(
    [...somas.entries()].map(([chave, acumulado]) => [
      chave,
      { latitude: acumulado.latitude / acumulado.n, longitude: acumulado.longitude / acumulado.n },
    ]),
  );
}

/** Fallback por bairro: nunca chuta o centro da cidade — bairro desconhecido devolve `null`. */
export function criarGeocodificadorPorBairro(centroides: ReadonlyMap<string, Coordenada>) {
  return {
    async geocodificar(bairro: string | null): Promise<Coordenada | null> {
      if (bairro === null) return null;
      return centroides.get(normalizarNomeBairro(bairro)) ?? null;
    },
  };
}
