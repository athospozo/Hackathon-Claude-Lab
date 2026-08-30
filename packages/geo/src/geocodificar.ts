import type { EnderecoReferencia } from "@creche/contracts";
import type { Coordenada } from "./coordenada.js";
import type { GeocodificadorCep } from "./geocodificadorCep.js";

/** Cache persistente entre chamadas — o mesmo CEP não é geocodificado duas vezes. */
export interface CachePersistenteGeo {
  obter(cep: string): Coordenada | null | undefined; // undefined = nunca consultado
  definir(cep: string, valor: Coordenada | null): void;
}

export function criarCacheGeoEmMemoria(): CachePersistenteGeo {
  const armazenamento = new Map<string, Coordenada | null>();
  return {
    obter: (cep) => armazenamento.get(cep),
    definir: (cep, valor) => armazenamento.set(cep, valor),
  };
}

/**
 * Geocodifica uma lista de endereços de referência (A-08: residência,
 * trabalho, outros — não um CEP único). Deduplica por CEP repetido dentro do
 * lote e entre chamadas (via `cache`), tenta o geocodificador principal e
 * cai para o fallback por bairro quando ele devolve `null` — nunca inventa
 * coordenada. Um endereço que falha não derruba os outros do lote.
 */
export async function geocodificar(
  enderecos: ReadonlyArray<EnderecoReferencia>,
  principal: GeocodificadorCep,
  fallbackPorBairro: { geocodificar(bairro: string | null): Promise<Coordenada | null> },
  cache: CachePersistenteGeo = criarCacheGeoEmMemoria(),
): Promise<Map<string, Coordenada | null>> {
  const resultadoPorCep = new Map<string, Coordenada | null>();

  const cepsUnicosPendentes = new Set<string>();
  for (const endereco of enderecos) {
    if (cache.obter(endereco.cep) === undefined && !resultadoPorCep.has(endereco.cep)) {
      cepsUnicosPendentes.add(endereco.cep);
    }
  }

  await Promise.all(
    [...cepsUnicosPendentes].map(async (cep) => {
      const enderecoDoCep = enderecos.find((e) => e.cep === cep)!;
      let coordenada: Coordenada | null = null;
      try {
        coordenada = await principal.geocodificar(cep);
      } catch {
        coordenada = null;
      }
      if (coordenada === null) {
        coordenada = await fallbackPorBairro.geocodificar(enderecoDoCep.bairro);
      }
      resultadoPorCep.set(cep, coordenada);
      cache.definir(cep, coordenada);
    }),
  );

  const resultado = new Map<string, Coordenada | null>();
  for (const endereco of enderecos) {
    const doCache = cache.obter(endereco.cep);
    const coordenada = resultadoPorCep.has(endereco.cep) ? resultadoPorCep.get(endereco.cep)! : doCache ?? null;
    resultado.set(endereco.id, coordenada);
  }
  return resultado;
}
