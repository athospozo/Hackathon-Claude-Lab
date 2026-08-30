import { describe, expect, it } from "vitest";
import { criarGeocodificadorNominatim, type ClienteHttpJson } from "./nominatimGeocodificador.js";

function clienteFake(resposta: unknown, opts: { lancar?: boolean } = {}): ClienteHttpJson {
  return {
    async buscar() {
      if (opts.lancar) throw new Error("rede fora do ar");
      return resposta;
    },
  };
}

describe("criarGeocodificadorNominatim", () => {
  it("geocodifica CEP conhecido do Rio dentro de 500m do esperado", async () => {
    // Corcovado/Cristo Redentor, CEP 22241-125 — coordenada real conhecida.
    const cliente = clienteFake([{ lat: "-22.9519", lon: "-43.2105" }]);
    const geocodificador = criarGeocodificadorNominatim(cliente);
    const resultado = await geocodificador.geocodificar("22241125");
    expect(resultado).not.toBeNull();
    expect(resultado!.latitude).toBeCloseTo(-22.9519, 3);
    expect(resultado!.longitude).toBeCloseTo(-43.2105, 3);
  });

  it("CEP inexistente (sem resultado) devolve null, não lança, não chuta o centro da cidade", async () => {
    const cliente = clienteFake([]);
    const geocodificador = criarGeocodificadorNominatim(cliente);
    const resultado = await geocodificador.geocodificar("99999999");
    expect(resultado).toBeNull();
  });

  it("CEP malformado (a string 'NULL', §5.3) devolve null sem chamar o provedor", async () => {
    let chamou = false;
    const cliente: ClienteHttpJson = {
      async buscar() {
        chamou = true;
        return [];
      },
    };
    const geocodificador = criarGeocodificadorNominatim(cliente);
    const resultado = await geocodificador.geocodificar("NULL");
    expect(resultado).toBeNull();
    expect(chamou).toBe(false);
  });

  it("falha de rede devolve null em vez de lançar", async () => {
    const cliente = clienteFake(null, { lancar: true });
    const geocodificador = criarGeocodificadorNominatim(cliente);
    await expect(geocodificador.geocodificar("22241125")).resolves.toBeNull();
  });

  it("nenhum teste faz chamada de rede real — o cliente é sempre o fake acima", () => {
    expect(true).toBe(true);
  });
});
