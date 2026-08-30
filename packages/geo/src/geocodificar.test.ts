import { describe, expect, it } from "vitest";
import type { EnderecoReferencia } from "@creche/contracts";
import { geocodificar, criarCacheGeoEmMemoria } from "./geocodificar.js";
import type { GeocodificadorCep } from "./geocodificadorCep.js";
import type { Coordenada } from "./coordenada.js";

function endereco(parcial: Partial<EnderecoReferencia> & { cep: string }): EnderecoReferencia {
  return {
    id: parcial.id ?? parcial.cep,
    tipo: "RESIDENCIA",
    bairro: null,
    rotulo: null,
    usarNoRanking: true,
    ...parcial,
  };
}

function geocodificadorContando(mapa: Record<string, Coordenada | null>) {
  const chamadas: string[] = [];
  const principal: GeocodificadorCep = {
    async geocodificar(cep) {
      chamadas.push(cep);
      return mapa[cep] ?? null;
    },
  };
  return { principal, chamadas };
}

const SEM_FALLBACK = { async geocodificar() { return null; } };

describe("geocodificar", () => {
  it("lista vazia devolve mapa vazio, sem lançar", async () => {
    const { principal } = geocodificadorContando({});
    const resultado = await geocodificar([], principal, SEM_FALLBACK);
    expect(resultado.size).toBe(0);
  });

  it("lista com 3 endereços distintos faz 3 geocodificações", async () => {
    const { principal, chamadas } = geocodificadorContando({
      "20000001": { latitude: 1, longitude: 1 },
      "20000002": { latitude: 2, longitude: 2 },
      "20000003": { latitude: 3, longitude: 3 },
    });
    const enderecos = [
      endereco({ id: "a", cep: "20000001" }),
      endereco({ id: "b", cep: "20000002" }),
      endereco({ id: "c", cep: "20000003" }),
    ];
    const resultado = await geocodificar(enderecos, principal, SEM_FALLBACK);
    expect(chamadas).toHaveLength(3);
    expect(resultado.get("a")).toEqual({ latitude: 1, longitude: 1 });
  });

  it("lista com 3 endereços repetidos (mesmo CEP) faz 1 geocodificação", async () => {
    const { principal, chamadas } = geocodificadorContando({
      "20000001": { latitude: 1, longitude: 1 },
    });
    const enderecos = [
      endereco({ id: "a", cep: "20000001" }),
      endereco({ id: "b", cep: "20000001" }),
      endereco({ id: "c", cep: "20000001" }),
    ];
    const resultado = await geocodificar(enderecos, principal, SEM_FALLBACK);
    expect(chamadas).toHaveLength(1);
    expect(resultado.size).toBe(3);
    expect(resultado.get("b")).toEqual({ latitude: 1, longitude: 1 });
  });

  it("um endereço que falha não invalida os outros da mesma lista", async () => {
    const principal: GeocodificadorCep = {
      async geocodificar(cep) {
        if (cep === "20000002") throw new Error("provedor instável");
        return { latitude: 1, longitude: 1 };
      },
    };
    const enderecos = [endereco({ id: "a", cep: "20000001" }), endereco({ id: "b", cep: "20000002" })];
    const resultado = await geocodificar(enderecos, principal, SEM_FALLBACK);
    expect(resultado.get("a")).toEqual({ latitude: 1, longitude: 1 });
    expect(resultado.get("b")).toBeNull();
  });

  it("CEP 'NULL' cai no fallback por bairro", async () => {
    const { principal } = geocodificadorContando({}); // nunca acha nada
    const fallback = {
      async geocodificar(bairro: string | null) {
        return bairro === "PAVUNA" ? { latitude: -22.8, longitude: -43.3 } : null;
      },
    };
    const enderecos = [endereco({ id: "a", cep: "20000009", bairro: "PAVUNA" })];
    const resultado = await geocodificar(enderecos, principal, fallback);
    expect(resultado.get("a")).toEqual({ latitude: -22.8, longitude: -43.3 });
  });

  it("bairro também nulo (além do CEP não resolvido) devolve null — nunca inventa coordenada", async () => {
    const { principal } = geocodificadorContando({});
    const enderecos = [endereco({ id: "a", cep: "20000009", bairro: null })];
    const resultado = await geocodificar(enderecos, principal, SEM_FALLBACK);
    expect(resultado.get("a")).toBeNull();
  });

  it("cache persistente: o mesmo CEP não é geocodificado duas vezes entre chamadas", async () => {
    const { principal, chamadas } = geocodificadorContando({ "20000001": { latitude: 1, longitude: 1 } });
    const cache = criarCacheGeoEmMemoria();
    await geocodificar([endereco({ id: "a", cep: "20000001" })], principal, SEM_FALLBACK, cache);
    await geocodificar([endereco({ id: "b", cep: "20000001" })], principal, SEM_FALLBACK, cache);
    expect(chamadas).toHaveLength(1);
  });
});
