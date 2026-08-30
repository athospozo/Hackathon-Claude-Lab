import { describe, expect, it } from "vitest";
import {
  cepValido,
  cpfValido,
  emailValido,
  formatarCpf,
  formatarTelefone,
  horaValida,
  janelaValida,
  mascararTelefone,
  telefoneValido,
} from "./validacao";

describe("validação de CPF (dígito verificador)", () => {
  it("aceita CPFs válidos", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("111.444.777-35")).toBe(true);
    expect(cpfValido("52998224725")).toBe(true); // sem máscara
  });

  it("rejeita CPFs inválidos", () => {
    expect(cpfValido("123.456.789-00")).toBe(false);
    expect(cpfValido("529.982.247-26")).toBe(false); // dígito trocado
    expect(cpfValido("123")).toBe(false);
    expect(cpfValido("")).toBe(false);
  });

  it("rejeita sequências repetidas que passariam no cálculo", () => {
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cpfValido("000.000.000-00")).toBe(false);
  });
});

describe("validação de CEP, telefone e e-mail", () => {
  it("CEP exige exatamente 8 dígitos", () => {
    expect(cepValido("20931-004")).toBe(true);
    expect(cepValido("20931004")).toBe(true);
    expect(cepValido("2093100")).toBe(false);
    expect(cepValido("")).toBe(false);
  });

  it("telefone aceita fixo (10) e celular (11) com DDD", () => {
    expect(telefoneValido("(21) 98877-6655")).toBe(true);
    expect(telefoneValido("(21) 3333-4444")).toBe(true);
    expect(telefoneValido("98877-6655")).toBe(false); // sem DDD
    expect(telefoneValido("")).toBe(false);
  });

  it("e-mail básico", () => {
    expect(emailValido("ana.santos@example.com")).toBe(true);
    expect(emailValido("sem-arroba")).toBe(false);
  });
});

describe("janelas de contato (melhor dia e horário)", () => {
  it("início deve ser antes do fim", () => {
    expect(janelaValida("09:00", "12:00")).toBe(true);
    expect(janelaValida("12:00", "09:00")).toBe(false);
    expect(janelaValida("09:00", "09:00")).toBe(false);
  });

  it("hora exige formato HH:MM de 24h", () => {
    expect(horaValida("23:59")).toBe(true);
    expect(horaValida("24:00")).toBe(false);
    expect(horaValida("9:00")).toBe(false);
  });
});

describe("máscaras e formatação", () => {
  it("telefone aparece mascarado (LGPD, regra da A-09)", () => {
    expect(mascararTelefone("(21) 98877-6655")).toBe("2198****6655");
  });

  it("formata CPF e telefone durante a digitação", () => {
    expect(formatarCpf("52998224725")).toBe("529.982.247-25");
    expect(formatarTelefone("21988776655")).toBe("(21) 98877-6655");
    expect(formatarTelefone("2133334444")).toBe("(21) 3333-4444");
  });
});
