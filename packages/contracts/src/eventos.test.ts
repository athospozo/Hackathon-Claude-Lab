import { describe, expect, it } from "vitest";
import { EventoDominio } from "./eventos.js";

const envelope = { agregadoId: "insc-1", seq: 0, em: new Date().toISOString() };

describe("EventoDominio", () => {
  it("aceita candidato.admitido com payload completo", () => {
    const r = EventoDominio.safeParse({
      ...envelope,
      tipo: "candidato.admitido",
      payload: {
        inscricaoId: "insc-1",
        unidadeId: "101601",
        planoId: "plano-1",
        prazoMatriculaAte: new Date().toISOString(),
        documentosExigidos: ["RG", "comprovante de residência"],
      },
    });
    expect(r.success).toBe(true);
  });

  it("aceita contato.registrado com o payload de RegistroContato", () => {
    const r = EventoDominio.safeParse({
      ...envelope,
      tipo: "contato.registrado",
      payload: {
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
      },
    });
    expect(r.success).toBe(true);
  });

  it("rejeita tipo desconhecido", () => {
    const r = EventoDominio.safeParse({ ...envelope, tipo: "evento.inventado", payload: {} });
    expect(r.success).toBe(false);
  });

  it("rejeita evento sem seq", () => {
    const r = EventoDominio.safeParse({
      agregadoId: "insc-1",
      em: new Date().toISOString(),
      tipo: "prazo.expirado",
      payload: { inscricaoId: "insc-1", unidadeId: "101601" },
    });
    expect(r.success).toBe(false);
  });
});
