import type { Coordenada } from "./coordenada.js";
import type { GeocodificadorCep } from "./geocodificadorCep.js";

const CEP_VALIDO = /^\d{8}$/;

interface ResultadoNominatim {
  lat: string;
  lon: string;
}

/** Cliente HTTP injetável — em teste é sempre um fake; produção usa `fetch` global. */
export interface ClienteHttpJson {
  buscar(url: string): Promise<unknown>;
}

export function criarClienteFetch(): ClienteHttpJson {
  return {
    async buscar(url) {
      const resposta = await fetch(url);
      if (!resposta.ok) return [];
      return resposta.json();
    },
  };
}

/**
 * Geocodificador contra uma instância Nominatim self-hosted (decisão B-06).
 * Nunca lança: CEP inexistente, malformado ("NULL") ou falha de rede
 * devolvem `null` — quem decide o que fazer com `null` é o orquestrador
 * (`geocodificar.ts`), que aplica o fallback por bairro.
 */
export function criarGeocodificadorNominatim(
  cliente: ClienteHttpJson,
  baseUrl = "http://localhost:8080",
): GeocodificadorCep {
  return {
    async geocodificar(cepBruto) {
      if (!CEP_VALIDO.test(cepBruto)) return null;

      try {
        const resultados = (await cliente.buscar(
          `${baseUrl}/search?postalcode=${cepBruto}&country=Brazil&format=json`,
        )) as ResultadoNominatim[];
        const primeiro = resultados[0];
        if (!primeiro) return null;

        const coordenada: Coordenada = { latitude: Number(primeiro.lat), longitude: Number(primeiro.lon) };
        if (Number.isNaN(coordenada.latitude) || Number.isNaN(coordenada.longitude)) return null;
        return coordenada;
      } catch {
        return null;
      }
    },
  };
}
