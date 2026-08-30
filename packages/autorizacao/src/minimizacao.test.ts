import { describe, expect, it } from "vitest";
import { Perfil } from "@creche/contracts";
import {
  camposPermitidos,
  dentroDoEscopo,
  minimizarPayload,
  podeExecutar,
  podeVerCampo,
} from "./minimizacao.js";

describe("minimização por perfil (D-09, 🟡 D-4 provisório restritivo)", () => {
  it("perfil de unidade NUNCA vê itens da pontuação nem texto de periculosidade", () => {
    for (const perfil of ["UNIDADE_GESTOR", "UNIDADE_SECRETARIA"] as const) {
      expect(podeVerCampo(perfil, "itensPontuacao")).toBe(false);
      expect(podeVerCampo(perfil, "justificativaTexto")).toBe(false);
      // mas vê o que precisa para agir:
      expect(podeVerCampo(perfil, "pontuacaoTotal")).toBe(true);
      expect(podeVerCampo(perfil, "posicaoNaFila")).toBe(true);
      expect(podeVerCampo(perfil, "contatos")).toBe(true);
      expect(podeVerCampo(perfil, "justificativaCategoria")).toBe(true);
    }
  });

  it("perfil SRE vê itens e texto (com auditoria de leitura em D-15)", () => {
    expect(podeVerCampo("SRE_GESTOR", "itensPontuacao")).toBe(true);
    expect(podeVerCampo("SRE_TECNICO", "justificativaTexto")).toBe(true);
  });

  it("minimizarPayload remove FISICAMENTE os campos proibidos do objeto", () => {
    const payload = {
      identificacao: { crianca: "aluno_1234567" },
      pontuacaoTotal: 56,
      itensPontuacao: [{ pergId: 17, resposta: "SIM" }], // sensível
      justificativaTexto: "relato sensível",
      posicaoNaFila: 3,
    };
    const minimizado = minimizarPayload("UNIDADE_SECRETARIA", payload);
    expect(minimizado).not.toHaveProperty("itensPontuacao");
    expect(minimizado).not.toHaveProperty("justificativaTexto");
    expect(minimizado).toHaveProperty("pontuacaoTotal", 56);
    // verificado no objeto SERIALIZADO, como o aceite manda:
    const json = JSON.stringify(minimizado);
    expect(json).not.toContain("itensPontuacao");
    expect(json).not.toContain("relato sensível");
  });

  it("property: para todo perfil, o payload minimizado só contém campos da lista permitida", () => {
    const payloadCompleto = Object.fromEntries(
      [
        "identificacao",
        "contatos",
        "janelasContato",
        "justificativaCategoria",
        "justificativaTexto",
        "pontuacaoTotal",
        "posicaoNaFila",
        "itensPontuacao",
        "historicoContato",
        "estadoOpcao",
      ].map((campo) => [campo, `valor-${campo}`]),
    );
    for (const perfil of Perfil.options) {
      const permitidos = new Set(camposPermitidos(perfil));
      const minimizado = minimizarPayload(perfil, payloadCompleto);
      for (const chave of Object.keys(minimizado)) {
        expect(permitidos.has(chave as never), `${perfil} vazou ${chave}`).toBe(true);
      }
    }
  });
});

describe("escopo territorial (D-09)", () => {
  const alvoCre3 = { unidadeId: "301601", cre: 3 };
  const alvoCre7 = { unidadeId: "716030", cre: 7 };

  it("SRE da CRE 3 não acessa unidade da CRE 7 (chamador responde 404 genérico)", () => {
    const vinculo = { perfil: "SRE_GESTOR", cre: 3, unidadeId: null } as const;
    expect(dentroDoEscopo(vinculo, alvoCre3)).toBe(true);
    expect(dentroDoEscopo(vinculo, alvoCre7)).toBe(false);
  });

  it("unidade não acessa candidato de outra unidade", () => {
    const vinculo = { perfil: "UNIDADE_GESTOR", cre: null, unidadeId: "301601" } as const;
    expect(dentroDoEscopo(vinculo, alvoCre3)).toBe(true);
    expect(dentroDoEscopo(vinculo, { unidadeId: "301602", cre: 3 })).toBe(false);
  });

  it("SME_ADMIN tem escopo municipal", () => {
    const vinculo = { perfil: "SME_ADMIN", cre: null, unidadeId: null } as const;
    expect(dentroDoEscopo(vinculo, alvoCre3)).toBe(true);
    expect(dentroDoEscopo(vinculo, alvoCre7)).toBe(true);
  });

  it("vínculo sem CRE/unidade preenchida nega acesso (nunca cai para permitir)", () => {
    expect(dentroDoEscopo({ perfil: "SRE_GESTOR", cre: null, unidadeId: null }, alvoCre3)).toBe(false);
    expect(dentroDoEscopo({ perfil: "UNIDADE_GESTOR", cre: null, unidadeId: null }, alvoCre3)).toBe(false);
  });
});

describe("ações de escrita por perfil", () => {
  it("SRE_TECNICO simula remanejamento e NÃO aplica", () => {
    expect(podeExecutar("SRE_TECNICO", "SIMULAR_REMANEJAMENTO")).toBe(true);
    expect(podeExecutar("SRE_TECNICO", "APLICAR_REMANEJAMENTO")).toBe(false);
  });

  it("UNIDADE_SECRETARIA não registra desistência total (🟡 D-6)", () => {
    expect(podeExecutar("UNIDADE_SECRETARIA", "REGISTRAR_DESISTENCIA_TOTAL")).toBe(false);
    expect(podeExecutar("UNIDADE_GESTOR", "REGISTRAR_DESISTENCIA_TOTAL")).toBe(true);
  });

  it("todo perfil pode registrar contato — é a ação mais barata e mais valiosa (D-11)", () => {
    for (const perfil of Perfil.options) {
      expect(podeExecutar(perfil, "REGISTRAR_CONTATO")).toBe(true);
    }
  });
});
