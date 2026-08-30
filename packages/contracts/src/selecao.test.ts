import { describe, expect, it } from "vitest";
import { Escopo, RegistroContato, StatusDoProcesso } from "./selecao.js";

function statusValido(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    escopo: { tipo: "UNIDADE", id: "101601" },
    ciclo: "195",
    vagasTotais: 30,
    vagasReservadas: 0,
    matriculados: 20,
    alocadosAguardandoResponsavel: 2,
    vagasOciosas: 8,
    sobrealocacao: 0,
    recusas: 1,
    desistencias: 0,
    naoSomavel: ["desistencias"],
    interpretacaoValidada: false,
    calculadoEm: new Date().toISOString(),
    ...overrides,
  };
}

describe("StatusDoProcesso", () => {
  it("aceita status válido", () => {
    expect(StatusDoProcesso.safeParse(statusValido()).success).toBe(true);
  });
  it("rejeita vagasOciosas negativo — sobrealocação tem campo próprio", () => {
    expect(StatusDoProcesso.safeParse(statusValido({ vagasOciosas: -1 })).success).toBe(false);
  });
});

describe("Escopo", () => {
  it("aceita cre: 11 (existem 11 CREs)", () => {
    expect(Escopo.safeParse({ tipo: "CRE", cre: 11 }).success).toBe(true);
  });
  it("rejeita cre: 12", () => {
    expect(Escopo.safeParse({ tipo: "CRE", cre: 12 }).success).toBe(false);
  });
});

describe("RegistroContato", () => {
  it("aceita observacao: null (campo opcional é requisito de produto, D-11)", () => {
    const r = RegistroContato.safeParse({
      inscricaoId: "insc-1",
      unidadeId: "101601",
      quando: new Date().toISOString(),
      canal: "WHATSAPP",
      direcao: "SAIDA",
      autor: { tipo: "SISTEMA", id: "worker" },
      desfecho: "MENSAGEM_ENTREGUE",
      observacao: null,
      proximoPasso: null,
      proximaTentativaEm: null,
    });
    expect(r.success).toBe(true);
  });
  it("rejeita desfecho fora do enum", () => {
    const r = RegistroContato.safeParse({
      inscricaoId: "insc-1",
      unidadeId: "101601",
      quando: new Date().toISOString(),
      canal: "WHATSAPP",
      direcao: "SAIDA",
      autor: { tipo: "SISTEMA", id: "worker" },
      desfecho: "DESFECHO_INVENTADO",
      observacao: null,
      proximoPasso: null,
      proximaTentativaEm: null,
    });
    expect(r.success).toBe(false);
  });
});
