import type { Coordenada } from "./coordenada.js";

const RAIO_TERRA_KM = 6371;

function paraRadianos(graus: number): number {
  return (graus * Math.PI) / 180;
}

/** Haversine — B-10: "não implemente tempo de deslocamento antes de comprovar que Haversine ordena mal." */
export function distanciaHaversineKm(a: Coordenada, b: Coordenada): number {
  const dLat = paraRadianos(b.latitude - a.latitude);
  const dLon = paraRadianos(b.longitude - a.longitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const termo =
    sinDLat * sinDLat + Math.cos(paraRadianos(a.latitude)) * Math.cos(paraRadianos(b.latitude)) * sinDLon * sinDLon;
  const c = 2 * Math.atan2(Math.sqrt(termo), Math.sqrt(1 - termo));
  return RAIO_TERRA_KM * c;
}

export interface OrigemComId {
  readonly id: string;
  readonly coord: Coordenada;
}

export interface ResultadoDistancia {
  distanciaKm: number | null;
  enderecoMaisProximoId: string | null;
}

/**
 * Distância de uma unidade à família = a menor distância a qualquer
 * endereço declarado (A-08), com o id de qual endereço venceu — a tela usa
 * isso pra dizer "a 800 m do seu trabalho" em vez de um número sem
 * referência (B-10). Nunca inventa coordenada: sem unidade ou sem nenhuma
 * origem geocodificada, devolve `null` nos dois campos.
 */
export function distanciaMultiorigem(
  origens: ReadonlyArray<OrigemComId>,
  unidade: Coordenada | null,
): ResultadoDistancia {
  if (unidade === null || origens.length === 0) {
    return { distanciaKm: null, enderecoMaisProximoId: null };
  }

  let melhor: { distanciaKm: number; id: string } | undefined;
  for (const origem of origens) {
    const distanciaKm = distanciaHaversineKm(origem.coord, unidade);
    if (
      melhor === undefined ||
      distanciaKm < melhor.distanciaKm ||
      // Empate exato: desempate determinístico pelo id, nunca pela ordem
      // de iteração do array/Map de quem chamou.
      (distanciaKm === melhor.distanciaKm && origem.id < melhor.id)
    ) {
      melhor = { distanciaKm, id: origem.id };
    }
  }

  return { distanciaKm: melhor!.distanciaKm, enderecoMaisProximoId: melhor!.id };
}
