import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FalhaProvedor, type ProvedorWhatsapp, type TemplateId } from "./provedor.js";
import { MetaCloudApi, type RespostaHttp, type TransporteHttp } from "./metaCloudApi.js";
import { ProvedorFake } from "./provedorFake.js";

const TOKEN_SECRETO = "EAAB-token-super-secreto-que-nao-pode-vazar";
const DESTINO = "+5521988887777";
const DESTINO_RUIM = "+5521900000000";

const VARIAVEIS: Record<TemplateId, readonly string[]> = {
  status_inscricao: ["nome_unidade", "posicao"],
  admissao_documentos: ["nome_unidade", "prazo", "documentos"],
  lembrete_prazo_d1: ["nome_unidade", "prazo"],
  ultimo_aviso_d2: ["nome_unidade", "prazo"],
};

// ── Guarda de rede ───────────────────────────────────────────────────────────
// Se qualquer código sob teste chamar fetch, o teste explode na hora.
beforeAll(() => {
  vi.stubGlobal("fetch", () => {
    throw new Error("TESTE FEZ CHAMADA DE REDE — proibido pelo aceite de C-05");
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

interface CenarioProvedor {
  readonly provedor: ProvedorWhatsapp;
  /** Faz o próximo envio a DESTINO_RUIM falhar com número inválido. */
  prepararNumeroInvalido(): void;
}

function transporteMock(responder: (url: string, corpo: unknown) => RespostaHttp): {
  transporte: TransporteHttp;
  chamadas: Array<{ url: string; corpo: unknown; cabecalhos: Record<string, string> }>;
} {
  const chamadas: Array<{ url: string; corpo: unknown; cabecalhos: Record<string, string> }> = [];
  const transporte: TransporteHttp = (url, corpo, cabecalhos) => {
    chamadas.push({ url, corpo, cabecalhos });
    return Promise.resolve(responder(url, corpo));
  };
  return { transporte, chamadas };
}

function criarMetaMockada(): CenarioProvedor & { chamadas: Array<{ url: string; corpo: unknown }> } {
  let falharNumero = false;
  const { transporte, chamadas } = transporteMock((_url, corpo) => {
    const destino = (corpo as { to: string }).to;
    if (falharNumero && destino === DESTINO_RUIM) {
      return { status: 400, corpo: { error: { code: 131026, message: "unsupported number" } } };
    }
    return { status: 200, corpo: { messages: [{ id: `wamid.${destino}` }] } };
  });
  return {
    provedor: new MetaCloudApi({
      token: TOKEN_SECRETO,
      numeroRemetenteId: "123456",
      transporte,
      variaveisPorTemplate: VARIAVEIS,
    }),
    prepararNumeroInvalido: () => {
      falharNumero = true;
    },
    chamadas,
  };
}

function criarFake(): CenarioProvedor & { fake: ProvedorFake } {
  const fake = new ProvedorFake();
  return {
    provedor: fake,
    prepararNumeroInvalido: () => fake.falharCom(DESTINO_RUIM, "NUMERO_INVALIDO", false),
    fake,
  };
}

// ── O MESMO conjunto de testes roda contra o fake e contra o real mockado ──
const CENARIOS: Array<[string, () => CenarioProvedor]> = [
  ["ProvedorFake", criarFake],
  ["MetaCloudApi (transporte mockado)", criarMetaMockada],
];

describe.each(CENARIOS)("contrato do provedor — %s", (_nome, criar) => {
  it("envia template e devolve EnvioId não vazio", async () => {
    const { provedor } = criar();
    const id = await provedor.enviarTemplate(DESTINO, "status_inscricao", {
      nome_unidade: "EM Madrid",
      posicao: "3",
    });
    expect(id).toBeTruthy();
  });

  it("dois envios devolvem ids distintos", async () => {
    const { provedor } = criar();
    const a = await provedor.enviarTemplate(DESTINO, "status_inscricao", { nome_unidade: "A", posicao: "1" });
    const b = await provedor.enviarTemplate("+5521977776666", "status_inscricao", { nome_unidade: "B", posicao: "2" });
    expect(a).not.toBe(b);
  });

  it("erro do provedor vira FalhaProvedor tipada, não exceção genérica", async () => {
    const cenario = criar();
    cenario.prepararNumeroInvalido();
    const promessa = cenario.provedor.enviarTemplate(DESTINO_RUIM, "status_inscricao", {
      nome_unidade: "X",
      posicao: "1",
    });
    await expect(promessa).rejects.toBeInstanceOf(FalhaProvedor);
    await promessa.catch((e: FalhaProvedor) => {
      expect(e.tipo).toBe("NUMERO_INVALIDO");
      expect(e.recuperavel).toBe(false);
    });
  });

  it("a mensagem de erro não contém credencial nem o número de destino", async () => {
    const cenario = criar();
    cenario.prepararNumeroInvalido();
    await cenario.provedor
      .enviarTemplate(DESTINO_RUIM, "status_inscricao", { nome_unidade: "X", posicao: "1" })
      .catch((e: Error) => {
        expect(e.message).not.toContain(TOKEN_SECRETO);
        expect(e.message).not.toContain(DESTINO_RUIM);
        expect(e.message).not.toContain(DESTINO_RUIM.slice(1)); // nem sem o "+"
      });
  });
});

// ── Específicos do adaptador Meta ────────────────────────────────────────────
describe("MetaCloudApi — detalhes do protocolo", () => {
  it("monta parâmetros posicionais na ordem declarada do template, não na ordem do objeto", async () => {
    const cenario = criarMetaMockada();
    // vars propositalmente fora de ordem no objeto
    await cenario.provedor.enviarTemplate(DESTINO, "admissao_documentos", {
      documentos: "certidão",
      nome_unidade: "EM Madrid",
      prazo: "05/03/2026",
    });
    const corpo = cenario.chamadas[0]?.corpo as {
      template: { components: Array<{ parameters: Array<{ text: string }> }> };
    };
    const textos = corpo.template.components[0]?.parameters.map((p) => p.text);
    expect(textos).toEqual(["EM Madrid", "05/03/2026", "certidão"]);
  });

  it("variável ausente falha antes de tocar o transporte", async () => {
    const cenario = criarMetaMockada();
    await expect(
      cenario.provedor.enviarTemplate(DESTINO, "admissao_documentos", { nome_unidade: "X" }),
    ).rejects.toBeInstanceOf(FalhaProvedor);
    expect(cenario.chamadas).toHaveLength(0);
  });

  it("mapeia 401 → CREDENCIAL_INVALIDA, 429 → LIMITE_EXCEDIDO recuperável, 500 → INDISPONÍVEL recuperável", async () => {
    for (const [status, tipoEsperado, recuperavel] of [
      [401, "CREDENCIAL_INVALIDA", false],
      [429, "LIMITE_EXCEDIDO", true],
      [500, "PROVEDOR_INDISPONIVEL", true],
    ] as const) {
      const { transporte } = transporteMock(() => ({ status, corpo: {} }));
      const api = new MetaCloudApi({
        token: TOKEN_SECRETO,
        numeroRemetenteId: "123456",
        transporte,
        variaveisPorTemplate: VARIAVEIS,
      });
      await api.enviarTemplate(DESTINO, "lembrete_prazo_d1", { nome_unidade: "X", prazo: "y" }).catch(
        (e: FalhaProvedor) => {
          expect(e.tipo).toBe(tipoEsperado);
          expect(e.recuperavel).toBe(recuperavel);
        },
      );
    }
  });

  it("o token só vai no cabeçalho Authorization — nunca na URL nem no corpo", async () => {
    const cenario = criarMetaMockada();
    await cenario.provedor.enviarTemplate(DESTINO, "status_inscricao", { nome_unidade: "A", posicao: "1" });
    const chamada = cenario.chamadas[0];
    expect(chamada?.url).not.toContain(TOKEN_SECRETO);
    expect(JSON.stringify(chamada?.corpo)).not.toContain(TOKEN_SECRETO);
  });

  it("o fake registra envios inspecionáveis", async () => {
    const { provedor, fake } = criarFake();
    await provedor.enviarTemplate(DESTINO, "status_inscricao", { nome_unidade: "A", posicao: "1" });
    expect(fake.enviados).toHaveLength(1);
    expect(fake.enviados[0]?.destino).toBe(DESTINO);
    expect(fake.enviados[0]?.template).toBe("status_inscricao");
  });
});
