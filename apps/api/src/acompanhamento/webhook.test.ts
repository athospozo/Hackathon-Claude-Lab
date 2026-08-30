import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { ContatoResponsavel, JanelaContato } from "@creche/contracts";
import {
  iniciarRastreamento,
  processarNotificacaoStatus,
  proximaJanela,
  validarAssinaturaWebhook,
  type ContextoResponsavel,
  type EnvioRastreado,
  type NotificacaoStatus,
  type StatusMeta,
} from "./webhookWhatsapp.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z"); // segunda-feira, 11:00 em SP
const SEGREDO = "segredo-do-app";

const ADICIONAL: ContatoResponsavel = {
  tipo: "ADICIONAL",
  nome: "Maria",
  parentesco: "Tia",
  telefone: "+5521977776666",
  email: null,
  aceitaWhatsapp: true,
  verificadoEm: null,
};

function contexto(parcial: Partial<ContextoResponsavel> = {}): ContextoResponsavel {
  return { contatoAdicional: null, janelasContato: [], ...parcial };
}

function notificacao(status: StatusMeta, em = "2026-03-02T14:00:00.000Z"): NotificacaoStatus {
  return { envioId: "wamid.1", status, em };
}

function contadorSeq(): () => number {
  let seq = 0;
  return () => seq++;
}

function aplicar(
  envio: EnvioRastreado,
  status: StatusMeta[],
  ctx = contexto(),
): { envio: EnvioRastreado; eventos: unknown[]; tarefas: unknown[] } {
  const seq = contadorSeq();
  let atual = envio;
  const eventos: unknown[] = [];
  const tarefas: unknown[] = [];
  for (const s of status) {
    const r = processarNotificacaoStatus(atual, notificacao(s), ctx, seq, AGORA);
    atual = r.envio;
    eventos.push(...r.eventos);
    if (r.tarefa !== null) tarefas.push(r.tarefa);
  }
  return { envio: atual, eventos, tarefas };
}

describe("assinatura do webhook", () => {
  const corpo = JSON.stringify({ entry: [] });
  const assinatura = `sha256=${createHmac("sha256", SEGREDO).update(corpo).digest("hex")}`;

  it("aceita payload assinado corretamente", () => {
    expect(validarAssinaturaWebhook(SEGREDO, corpo, assinatura)).toBe(true);
  });

  it("payload não assinado é rejeitado", () => {
    expect(validarAssinaturaWebhook(SEGREDO, corpo, null)).toBe(false);
  });

  it("assinatura de outro segredo é rejeitada", () => {
    const errada = `sha256=${createHmac("sha256", "outro").update(corpo).digest("hex")}`;
    expect(validarAssinaturaWebhook(SEGREDO, corpo, errada)).toBe(false);
  });

  it("corpo adulterado após assinar é rejeitado", () => {
    expect(validarAssinaturaWebhook(SEGREDO, `${corpo} `, assinatura)).toBe(false);
  });

  it("prefixo ausente ou malformado é rejeitado sem lançar", () => {
    expect(validarAssinaturaWebhook(SEGREDO, corpo, "md5=abc")).toBe(false);
    expect(validarAssinaturaWebhook(SEGREDO, corpo, "sha256=curta")).toBe(false);
  });
});

describe("persistência de status", () => {
  it("sent, delivered, read e failed são persistidos em statusVistos", () => {
    const { envio } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), [
      "sent",
      "delivered",
      "read",
    ]);
    expect(envio.statusVistos).toEqual(["sent", "delivered", "read"]);
    expect(envio.statusAtual).toBe("read");
  });
});

describe("idempotência — a Meta reenvia webhooks", () => {
  it("o mesmo status duas vezes não gera segundo evento nem segunda tarefa", () => {
    const { envio, eventos, tarefas } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), [
      "failed",
      "failed",
      "failed",
    ]);
    expect(eventos).toHaveLength(1);
    expect(tarefas).toHaveLength(1);
    expect(envio.statusVistos).toEqual(["failed"]);
  });
});

describe("webhook fora de ordem", () => {
  it("read antes de sent não corrompe: o estado fica em read", () => {
    const { envio } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["read", "sent"]);
    expect(envio.statusAtual).toBe("read"); // sent atrasado não rebaixa
    expect(envio.statusVistos).toEqual(["read", "sent"]);
  });
});

describe("eventos contato.registrado (integração com D-11)", () => {
  it("cada envio emite evento com canal WHATSAPP, direcao SAIDA e desfecho mapeado", () => {
    const { eventos } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["sent", "read", "failed"]);
    const payloads = eventos.map((e) => (e as { payload: { desfecho: string; canal: string; direcao: string } }).payload);
    expect(payloads.map((p) => p.desfecho)).toEqual(["MENSAGEM_ENTREGUE", "MENSAGEM_LIDA", "NUMERO_INVALIDO"]);
    for (const p of payloads) {
      expect(p.canal).toBe("WHATSAPP");
      expect(p.direcao).toBe("SAIDA");
    }
  });

  it("o evento sai no envelope do contrato, com agregadoId e seq — pronto para D consumir", () => {
    const { eventos } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["sent", "read"]);
    // processarNotificacaoStatus valida com EventoDominio.parse — se chegou
    // aqui, o schema aceitou. Conferimos o envelope:
    const envelopes = eventos as Array<{ agregadoId: string; seq: number; tipo: string }>;
    expect(envelopes[0]?.agregadoId).toBe("insc-1");
    expect(envelopes.map((e) => e.seq)).toEqual([0, 1]);
    expect(envelopes.every((e) => e.tipo === "contato.registrado")).toBe(true);
  });

  it("o evento NÃO carrega o número de telefone em claro — só a referência da inscrição", () => {
    const ctx = contexto({ contatoAdicional: ADICIONAL });
    const { eventos, tarefas } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["failed"], ctx);
    const tudo = JSON.stringify({ eventos, tarefas });
    expect(tudo).not.toContain("+55");
    expect(tudo).toContain("insc-1");
  });
});

describe("failed → tarefa de ligação", () => {
  const JANELAS: JanelaContato[] = [
    { diaSemana: 3, horaInicio: "14:00", horaFim: "17:00" }, // quarta à tarde
    { diaSemana: 1, horaInicio: "08:00", horaFim: "09:00" }, // segunda cedo (já passou às 11h)
  ];

  it("gera tarefa respeitando a janela de contato do responsável", () => {
    const ctx = contexto({ janelasContato: JANELAS });
    const { tarefas } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["failed"], ctx);
    const tarefa = tarefas[0] as { janelaSugerida: JanelaContato };
    // segunda 11:00 SP: a janela de segunda 08:00-09:00 já fechou → quarta 14:00
    expect(tarefa.janelaSugerida).toEqual(JANELAS[0]);
  });

  it("failed em número principal aciona o contato adicional como próximo passo", () => {
    const ctx = contexto({ contatoAdicional: ADICIONAL });
    const { tarefas, eventos } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["failed"], ctx);
    expect((tarefas[0] as { usarContato: string }).usarContato).toBe("ADICIONAL");
    const payload = (eventos[0] as { payload: { proximoPasso: string } }).payload;
    expect(payload.proximoPasso).toContain("contato adicional");
  });

  it("sem contato adicional, a tarefa sai para o principal — a família não é silenciada", () => {
    const { tarefas } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["failed"]);
    expect(tarefas).toHaveLength(1);
    expect((tarefas[0] as { usarContato: string }).usarContato).toBe("PRINCIPAL");
  });

  it("status de sucesso não gera tarefa", () => {
    const { tarefas } = aplicar(iniciarRastreamento("wamid.1", "insc-1", "209008"), ["sent", "delivered", "read"]);
    expect(tarefas).toHaveLength(0);
  });
});

describe("proximaJanela", () => {
  it("hoje com janela ainda aberta → hoje", () => {
    // segunda 11:00 SP; janela de segunda 10:00-12:00 ainda vale
    const janela = proximaJanela([{ diaSemana: 1, horaInicio: "10:00", horaFim: "12:00" }], AGORA);
    expect(janela?.diaSemana).toBe(1);
  });

  it("sem janelas declaradas → null (a tarefa sai mesmo assim)", () => {
    expect(proximaJanela([], AGORA)).toBeNull();
  });

  it("todas as janelas de hoje já fechadas → a mais próxima nos próximos dias", () => {
    const janelas: JanelaContato[] = [
      { diaSemana: 1, horaInicio: "08:00", horaFim: "09:00" },
      { diaSemana: 5, horaInicio: "08:00", horaFim: "12:00" },
    ];
    expect(proximaJanela(janelas, AGORA)?.diaSemana).toBe(5);
  });
});
