import { describe, expect, it } from "vitest";
import { ContatoResponsavel, EnderecoReferencia, JanelaContato, JustificativaOpcao } from "./inscricao.js";

describe("EnderecoReferencia", () => {
  it("aceita endereço de residência válido", () => {
    const r = EnderecoReferencia.safeParse({
      id: "end-1",
      tipo: "RESIDENCIA",
      cep: "20000000",
      bairro: "Centro",
      rotulo: null,
      usarNoRanking: true,
    });
    expect(r.success).toBe(true);
  });
  it("rejeita CEP com menos de 8 dígitos", () => {
    const r = EnderecoReferencia.safeParse({
      id: "end-1",
      tipo: "RESIDENCIA",
      cep: "2000",
      bairro: null,
      rotulo: null,
      usarNoRanking: true,
    });
    expect(r.success).toBe(false);
  });
});

describe("JustificativaOpcao", () => {
  it("aceita motivo RESIDENCIA com texto nulo", () => {
    const r = JustificativaOpcao.safeParse({
      ordemOpcao: 1,
      motivo: "RESIDENCIA",
      enderecoReferenciaId: "end-1",
      texto: null,
    });
    expect(r.success).toBe(true);
  });
  it("rejeita motivo OUTRO sem texto", () => {
    const r = JustificativaOpcao.safeParse({
      ordemOpcao: 2,
      motivo: "OUTRO",
      enderecoReferenciaId: null,
      texto: null,
    });
    expect(r.success).toBe(false);
  });
  it("rejeita motivo PERICULOSIDADE sem texto", () => {
    const r = JustificativaOpcao.safeParse({
      ordemOpcao: 3,
      motivo: "PERICULOSIDADE",
      enderecoReferenciaId: null,
      texto: null,
    });
    expect(r.success).toBe(false);
  });
  it("aceita ordemOpcao 6 e rejeita 7", () => {
    const base = { motivo: "RESIDENCIA" as const, enderecoReferenciaId: null, texto: null };
    expect(JustificativaOpcao.safeParse({ ...base, ordemOpcao: 6 }).success).toBe(true);
    expect(JustificativaOpcao.safeParse({ ...base, ordemOpcao: 7 }).success).toBe(false);
  });
});

describe("ContatoResponsavel", () => {
  it("aceita contato principal válido", () => {
    const r = ContatoResponsavel.safeParse({
      tipo: "PRINCIPAL",
      nome: null,
      parentesco: null,
      telefone: "+5521987654321",
      email: null,
      aceitaWhatsapp: true,
      verificadoEm: null,
    });
    expect(r.success).toBe(true);
  });
  it("rejeita telefone fora de E.164", () => {
    const r = ContatoResponsavel.safeParse({
      tipo: "PRINCIPAL",
      nome: null,
      parentesco: null,
      telefone: "21987654321",
      email: null,
      aceitaWhatsapp: true,
      verificadoEm: null,
    });
    expect(r.success).toBe(false);
  });
});

describe("JanelaContato", () => {
  it("aceita 09:00", () => {
    const r = JanelaContato.safeParse({ diaSemana: 1, horaInicio: "09:00", horaFim: "12:00" });
    expect(r.success).toBe(true);
  });
  it("rejeita 25:00", () => {
    const r = JanelaContato.safeParse({ diaSemana: 1, horaInicio: "25:00", horaFim: "12:00" });
    expect(r.success).toBe(false);
  });
  it("rejeita 9:00 (sem zero à esquerda)", () => {
    const r = JanelaContato.safeParse({ diaSemana: 1, horaInicio: "9:00", horaFim: "12:00" });
    expect(r.success).toBe(false);
  });
});
