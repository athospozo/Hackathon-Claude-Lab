import { describe, expect, it } from "vitest";
import { EventoDominio } from "@creche/contracts";
import { formatarDataCurtaSaoPaulo } from "@creche/notificacao";
import {
  cancelarCadencia,
  mensagensPendentes,
  planejarCadencia,
  type ContextoCadencia,
  type EventoAdmitido,
  type EventoMatriculaEfetivada,
} from "./cadencia.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z"); // 02/03 11:00 em SP

function eventoAdmitido(parcial: Partial<EventoAdmitido["payload"]> = {}, em = AGORA.toISOString()): EventoAdmitido {
  // validado contra o contrato — este é o payload que D-07 emite de verdade
  return EventoDominio.parse({
    agregadoId: "insc-1",
    seq: 1,
    em,
    tipo: "candidato.admitido",
    payload: {
      inscricaoId: "insc-1",
      unidadeId: "209008",
      planoId: "plano-7",
      prazoMatriculaAte: "2026-03-05T20:59:59.000Z", // 05/03 17:59 em SP
      documentosExigidos: ["Certidão de nascimento", "Comprovante de residência"],
      ...parcial,
    },
  }) as EventoAdmitido;
}

function eventoMatricula(em: string, inscricaoId = "insc-1"): EventoMatriculaEfetivada {
  return EventoDominio.parse({
    agregadoId: inscricaoId,
    seq: 2,
    em,
    tipo: "matricula.efetivada",
    payload: { inscricaoId, unidadeId: "209008" },
  }) as EventoMatriculaEfetivada;
}

function contexto(parcial: Partial<ContextoCadencia> = {}): ContextoCadencia {
  return {
    nomeUnidade: "EM Madrid",
    linkAcompanhamento: "https://portal/acompanhar/abc",
    consentimentoWhatsapp: { concedido: true, revogadoEm: null },
    ...parcial,
  };
}

describe("cadência: imediato → D+1 → D+2 de manhã", () => {
  it("planeja as três mensagens com os templates certos", () => {
    const { plano, tarefa } = planejarCadencia(eventoAdmitido(), contexto(), AGORA);
    expect(tarefa).toBeNull();
    expect(plano.mensagens.map((m) => m.template)).toEqual([
      "admissao_documentos",
      "lembrete_prazo_d1",
      "ultimo_aviso_d2",
    ]);
    expect(plano.mensagens[0]?.quando).toBe(AGORA.toISOString());
  });

  it("D+1 às 09:00 e D+2 às 08:00, no fuso de São Paulo", () => {
    const { plano } = planejarCadencia(eventoAdmitido(), contexto(), AGORA);
    // admissão em 02/03 (SP) → lembrete 03/03 09:00 SP = 12:00Z; último 04/03 08:00 SP = 11:00Z
    expect(plano.mensagens[1]?.quando).toBe("2026-03-03T12:00:00.000Z");
    expect(plano.mensagens[2]?.quando).toBe("2026-03-04T11:00:00.000Z");
  });

  it("fuso America/Sao_Paulo inclusive para admissão às 23h", () => {
    // 03/03 01:30Z = 02/03 22:30 em SP → o "amanhã" da família é 03/03
    const evento = eventoAdmitido({}, "2026-03-03T01:30:00.000Z");
    const { plano } = planejarCadencia(evento, contexto(), new Date("2026-03-03T01:30:00.000Z"));
    expect(plano.mensagens[1]?.quando).toBe("2026-03-03T12:00:00.000Z"); // 03/03 09:00 SP
    expect(plano.mensagens[2]?.quando).toBe("2026-03-04T11:00:00.000Z"); // 04/03 08:00 SP
  });
});

describe("a data no texto é idêntica à prazoMatriculaAte do evento", () => {
  it("teste de igualdade, não de formato — a var é o campo do evento formatado", () => {
    const evento = eventoAdmitido();
    const { plano } = planejarCadencia(evento, contexto(), AGORA);
    const esperado = formatarDataCurtaSaoPaulo(evento.payload.prazoMatriculaAte);
    for (const mensagem of plano.mensagens) {
      expect(mensagem.vars.prazo).toBe(esperado);
    }
  });

  it("prazo às 20:59Z é o dia anterior... não: é 17:59 em SP, mesmo dia — e o texto reflete SP", () => {
    const evento = eventoAdmitido({ prazoMatriculaAte: "2026-03-06T01:00:00.000Z" }); // 05/03 22:00 SP
    const { plano } = planejarCadencia(evento, contexto(), AGORA);
    expect(plano.mensagens[0]?.vars.prazo).toBe("05/03/2026");
  });
});

describe("lista de documentos vem do evento, não hardcoded", () => {
  it("os documentos do payload aparecem na primeira mensagem", () => {
    const evento = eventoAdmitido({ documentosExigidos: ["Cartão de vacina", "Foto 3x4"] });
    const { plano } = planejarCadencia(evento, contexto(), AGORA);
    expect(plano.mensagens[0]?.vars.documentos).toBe("Cartão de vacina, Foto 3x4");
  });

  it("evento com lista diferente produz mensagem diferente — não há lista fixa", () => {
    const a = planejarCadencia(eventoAdmitido({ documentosExigidos: ["A"] }), contexto(), AGORA);
    const b = planejarCadencia(eventoAdmitido({ documentosExigidos: ["B"] }), contexto(), AGORA);
    expect(a.plano.mensagens[0]?.vars.documentos).not.toBe(b.plano.mensagens[0]?.vars.documentos);
  });
});

describe("matricula.efetivada cancela a cadência inteira", () => {
  it("quem já matriculou não recebe lembrete nenhum", () => {
    const { plano } = planejarCadencia(eventoAdmitido(), contexto(), AGORA);
    const cancelado = cancelarCadencia(plano, eventoMatricula("2026-03-02T15:00:00.000Z"));
    expect(cancelado.canceladoEm).toBe("2026-03-02T15:00:00.000Z");
    expect(mensagensPendentes(cancelado, AGORA)).toEqual([]);
  });

  it("cancelamento funciona mesmo se o evento chegar entre D+1 e D+2", () => {
    const { plano } = planejarCadencia(eventoAdmitido(), contexto(), AGORA);
    const entreD1eD2 = new Date("2026-03-03T18:00:00.000Z"); // depois do lembrete, antes do último aviso
    expect(mensagensPendentes(plano, entreD1eD2).map((m) => m.template)).toEqual(["ultimo_aviso_d2"]);

    const cancelado = cancelarCadencia(plano, eventoMatricula(entreD1eD2.toISOString()));
    expect(mensagensPendentes(cancelado, entreD1eD2)).toEqual([]);
  });

  it("matrícula de OUTRA inscrição não cancela este plano", () => {
    const { plano } = planejarCadencia(eventoAdmitido(), contexto(), AGORA);
    const naoCancelado = cancelarCadencia(plano, eventoMatricula(AGORA.toISOString(), "outra-inscricao"));
    expect(naoCancelado.canceladoEm).toBeNull();
  });
});

describe("sem consentimento, cai para tarefa de ligação", () => {
  it("não envia nada, mas a família não some em silêncio", () => {
    const semConsentimento = contexto({ consentimentoWhatsapp: { concedido: false, revogadoEm: null } });
    const { plano, tarefa } = planejarCadencia(eventoAdmitido(), semConsentimento, AGORA);
    expect(plano.mensagens).toEqual([]);
    expect(tarefa?.motivo).toBe("SEM_CONSENTIMENTO_WHATSAPP");
    expect(tarefa?.assunto).toBe("ADMISSAO_DOCUMENTOS");
  });

  it("consentimento revogado tem o mesmo tratamento", () => {
    const revogado = contexto({
      consentimentoWhatsapp: { concedido: true, revogadoEm: "2026-01-01T00:00:00.000Z" },
    });
    const { plano, tarefa } = planejarCadencia(eventoAdmitido(), revogado, AGORA);
    expect(plano.mensagens).toEqual([]);
    expect(tarefa).not.toBeNull();
  });
});
