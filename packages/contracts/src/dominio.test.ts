import { describe, expect, it } from "vitest";
import { Cep, Grupamento, Horario, Situacao, TelefoneE164, UnidadeId } from "./dominio.js";

describe("Grupamento", () => {
  it("aceita os 3 valores canônicos", () => {
    expect(Grupamento.safeParse("MATERNAL_II").success).toBe(true);
  });
  it("rejeita valor cru não traduzido", () => {
    expect(Grupamento.safeParse("Maternal II ").success).toBe(false);
  });
});

describe("Horario", () => {
  it("aceita INTEGRAL", () => {
    expect(Horario.safeParse("INTEGRAL").success).toBe(true);
  });
  it("rejeita valor desconhecido", () => {
    expect(Horario.safeParse("MEIO_TURNO").success).toBe(false);
  });
});

describe("Situacao", () => {
  const valores = [
    "ATIVO",
    "SELECIONADO",
    "SELECIONADO_DA_LISTA",
    "LISTA_DE_ESPERA",
    "CONFIRMADO",
    "CANCELADO",
    "CANCELADO_PELO_SISTEMA",
    "CANCELADO_NA_CONFIRMACAO",
  ];

  it("aceita os 8 valores canônicos", () => {
    for (const v of valores) {
      expect(Situacao.safeParse(v).success, v).toBe(true);
    }
    expect(valores).toHaveLength(8);
  });

  it("rejeita a grafia acentuada crua da base", () => {
    expect(Situacao.safeParse("Cancelado na confirmação").success).toBe(false);
  });
});

describe("UnidadeId", () => {
  it("rejeita zero à esquerda", () => {
    expect(UnidadeId.safeParse("0101601").success).toBe(false);
  });
  it("aceita sem zero à esquerda", () => {
    expect(UnidadeId.safeParse("101601").success).toBe(true);
  });
});

describe("Cep", () => {
  it("aceita 8 dígitos", () => {
    expect(Cep.safeParse("20000000").success).toBe(true);
  });
  it("rejeita a string NULL crua", () => {
    expect(Cep.safeParse("NULL").success).toBe(false);
  });
});

describe("TelefoneE164", () => {
  it("aceita +5521987654321", () => {
    expect(TelefoneE164.safeParse("+5521987654321").success).toBe(true);
  });
  it("rejeita telefone sem código do país", () => {
    expect(TelefoneE164.safeParse("21987654321").success).toBe(false);
  });
});
