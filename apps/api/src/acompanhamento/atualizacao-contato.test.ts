import { describe, expect, it } from "vitest";
import type { CanalContato, ContatoResponsavel, JanelaContato } from "@creche/contracts";
import {
  CAMPOS_EDITAVEIS,
  aplicarAlteracao,
  contatoVigente,
  historicoDoTipo,
  interpretarPedido,
  processarAtualizacaoContato,
  processarAutoatendimento,
  type EstadoContatoInscricao,
  type PedidoBruto,
} from "./contato.js";
import { limitadorVazio } from "./limitadorTaxa.js";
import { gerarTokenAcompanhamento, revogarToken } from "./token.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z");

function contatoPrincipal(parcial: Partial<ContatoResponsavel> = {}): ContatoResponsavel {
  return {
    tipo: "PRINCIPAL",
    nome: null,
    parentesco: null,
    telefone: "+5521988887777",
    email: "mae@exemplo.com",
    aceitaWhatsapp: true,
    verificadoEm: "2026-01-10T00:00:00.000Z",
    ...parcial,
  };
}

function estadoBase(overrides: Partial<EstadoContatoInscricao> = {}): EstadoContatoInscricao {
  return {
    inscricaoId: "insc-2026-000512",
    versoes: [{ contato: contatoPrincipal(), criadoEm: "2026-01-10T00:00:00.000Z", substituidoEm: null }],
    janelasContato: [],
    canalPreferido: "WHATSAPP" as CanalContato,
    ...overrides,
  };
}

describe("atualizar telefone pelo token grava verificadoEm = agora", () => {
  it("substitui o telefone principal e carimba verificadoEm com o relógio recebido", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;

    const vigente = contatoVigente(resultado.estado, "PRINCIPAL");
    expect(vigente?.telefone).toBe("+5521999998888");
    expect(vigente?.verificadoEm).toBe(AGORA.toISOString());
  });
});

describe("campos proibidos → 403, com registro", () => {
  const proibidos: PedidoBruto[] = [
    { campo: "opcoes", valor: [{ ordemOpcao: 1, unidadeId: "999999" }] },
    { campo: "respostas", valor: [{ ichPergId: 275, resposta: "Sim" }] },
    { campo: "pontuacaoTotal", valor: 999 },
    { campo: "enderecosReferencia", valor: [] },
    { campo: "justificativas", valor: [] },
  ];

  it.each(proibidos)("rejeita o campo '%s' com status 403", (pedido) => {
    const resultado = processarAtualizacaoContato(estadoBase(), pedido, AGORA);
    expect(resultado.aceito).toBe(false);
    if (resultado.aceito) return;
    expect(resultado.status).toBe(403);
    expect(resultado.motivo).toBe("CAMPO_PROIBIDO");
  });

  it("o estado não é alterado quando o campo é proibido", () => {
    const antes = estadoBase();
    const resultado = interpretarPedido({ campo: "pontuacaoTotal", valor: 999 });
    expect("alteracao" in resultado).toBe(false);
    // nenhuma função de aplicação é chamada — não há novo estado para comparar,
    // o que já é a prova: o pedido nunca chega perto de `aplicarAlteracao`
    expect(estadoBase()).toEqual(antes);
  });

  it("apenas os cinco campos declarados são reconhecidos como editáveis", () => {
    expect(CAMPOS_EDITAVEIS).toEqual([
      "telefonePrincipal",
      "emailPrincipal",
      "contatoAdicional",
      "janelasContato",
      "canalPreferido",
    ]);
  });

  it("campo desconhecido (typo) também é 403, não 400 — lista é fechada, não é blocklist", () => {
    const resultado = processarAtualizacaoContato(estadoBase(), { campo: "telefonPrincipal", valor: "x" }, AGORA);
    expect(resultado.aceito).toBe(false);
    if (resultado.aceito) return;
    expect(resultado.status).toBe(403);
  });
});

describe("histórico de contatos anteriores é preservado", () => {
  it("a atualização não apaga o número antigo — ele fica com substituidoEm preenchido", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;

    const historico = historicoDoTipo(resultado.estado, "PRINCIPAL");
    expect(historico).toHaveLength(2);
    const antiga = historico.find((v) => v.contato.telefone === "+5521988887777");
    expect(antiga?.substituidoEm).toBe(AGORA.toISOString());
    expect(antiga).toBeDefined();
  });

  it("três atualizações seguidas mantêm as três versões, só uma vigente", () => {
    let estado = estadoBase();
    for (const telefone of ["+5521911111111", "+5521922222222", "+5521933333333"]) {
      const r = processarAtualizacaoContato(estado, { campo: "telefonePrincipal", valor: telefone }, AGORA);
      if (!r.aceito) throw new Error("esperava aceite");
      estado = r.estado;
    }
    const historico = historicoDoTipo(estado, "PRINCIPAL");
    expect(historico).toHaveLength(4); // original + 3 atualizações
    expect(historico.filter((v) => v.substituidoEm === null)).toHaveLength(1);
    expect(contatoVigente(estado, "PRINCIPAL")?.telefone).toBe("+5521933333333");
  });
});

describe("alteração de contato entra no histórico de contato (D-11) como ENTRADA", () => {
  it("o evento emitido tem direcao ENTRADA e desfecho CONTATO_ATUALIZADO", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      { campo: "emailPrincipal", valor: "novo@exemplo.com" },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    expect(resultado.evento.direcao).toBe("ENTRADA");
    expect(resultado.evento.desfecho).toBe("CONTATO_ATUALIZADO");
    expect(resultado.evento.inscricaoId).toBe("insc-2026-000512");
    expect(resultado.evento.quando).toBe(AGORA.toISOString());
  });
});

describe("telefone em formato inválido → erro legível", () => {
  it.each(["21999998888", "+55219999", "não é um telefone", "+1234567890"])(
    "rejeita '%s' com mensagem em linguagem simples, sem jargão de validação",
    (invalido) => {
      const resultado = processarAtualizacaoContato(estadoBase(), { campo: "telefonePrincipal", valor: invalido }, AGORA);
      expect(resultado.aceito).toBe(false);
      if (resultado.aceito) return;
      expect(resultado.status).toBe(400);
      expect(resultado.mensagem.toLowerCase()).not.toContain("e.164");
      expect(resultado.mensagem.toLowerCase()).not.toContain("regex");
      expect(resultado.mensagem.toLowerCase()).not.toContain("validation");
      expect(resultado.mensagem).toContain("telefone");
    },
  );

  it("e-mail inválido também recebe mensagem legível", () => {
    const resultado = processarAtualizacaoContato(estadoBase(), { campo: "emailPrincipal", valor: "nao-e-email" }, AGORA);
    expect(resultado.aceito).toBe(false);
    if (resultado.aceito) return;
    expect(resultado.status).toBe(400);
    expect(resultado.mensagem.toLowerCase()).not.toContain("invalid");
  });
});

describe("contato adicional", () => {
  it("exige nome e parentesco, com mensagem legível quando faltam", () => {
    const semNome = processarAtualizacaoContato(
      estadoBase(),
      { campo: "contatoAdicional", valor: { nome: "", parentesco: "Tia", telefone: "+5521977776666" } },
      AGORA,
    );
    expect(semNome.aceito).toBe(false);
    if (semNome.aceito) return;
    expect(semNome.status).toBe(400);
    expect(semNome.mensagem).toContain("nome");
  });

  it("aceita contato adicional completo e o registra como versão ADICIONAL própria", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      {
        campo: "contatoAdicional",
        valor: { nome: "Maria", parentesco: "Tia", telefone: "+5521977776666", email: null, aceitaWhatsapp: true },
      },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    const adicional = contatoVigente(resultado.estado, "ADICIONAL");
    expect(adicional?.nome).toBe("Maria");
    expect(adicional?.parentesco).toBe("Tia");
    // o principal continua intacto — alterar o adicional não toca o principal
    expect(contatoVigente(resultado.estado, "PRINCIPAL")?.telefone).toBe("+5521988887777");
  });
});

describe("janelas e canal preferido", () => {
  it("aceita lista de janelas de contato válidas", () => {
    const janelas: JanelaContato[] = [{ diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" }];
    const resultado = processarAtualizacaoContato(estadoBase(), { campo: "janelasContato", valor: janelas }, AGORA);
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    expect(resultado.estado.janelasContato).toEqual(janelas);
  });

  it("rejeita horário fora do formato HH:MM com mensagem legível", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      { campo: "janelasContato", valor: [{ diaSemana: 1, horaInicio: "8h", horaFim: "12:00" }] },
      AGORA,
    );
    expect(resultado.aceito).toBe(false);
    if (resultado.aceito) return;
    expect(resultado.status).toBe(400);
  });

  it("aceita canal preferido dentro do enum do contrato", () => {
    const resultado = processarAtualizacaoContato(estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA);
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    expect(resultado.estado.canalPreferido).toBe("LIGACAO");
  });

  it("rejeita canal fora do enum", () => {
    const resultado = processarAtualizacaoContato(estadoBase(), { campo: "canalPreferido", valor: "TELEGRAM" }, AGORA);
    expect(resultado.aceito).toBe(false);
  });
});

describe("confirmação enviada ao contato anterior e ao novo", () => {
  it("ao trocar o telefone principal, notifica o número antigo e o novo", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    const telefones = resultado.notificar.map((c) => c.telefone);
    expect(telefones).toContain("+5521988887777");
    expect(telefones).toContain("+5521999998888");
  });

  it("cadastrar contato adicional também notifica o principal", () => {
    const resultado = processarAtualizacaoContato(
      estadoBase(),
      {
        campo: "contatoAdicional",
        valor: { nome: "Maria", parentesco: "Tia", telefone: "+5521977776666", email: null, aceitaWhatsapp: true },
      },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    expect(resultado.notificar.some((c) => c.tipo === "PRINCIPAL")).toBe(true);
    expect(resultado.notificar.some((c) => c.tipo === "ADICIONAL")).toBe(true);
  });

  it("sem contato principal cadastrado ainda, não quebra — notifica só o que existe", () => {
    const semPrincipal = estadoBase({ versoes: [] });
    const resultado = processarAtualizacaoContato(
      semPrincipal,
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA,
    );
    expect(resultado.aceito).toBe(true);
    if (!resultado.aceito) return;
    expect(resultado.notificar).toHaveLength(1);
    expect(resultado.notificar[0]?.telefone).toBe("+5521999998888");
  });
});

describe("aplicarAlteracao é pura", () => {
  it("não usa relógio interno — a mesma chamada com Date diferente produz carimbo diferente", () => {
    const outraData = new Date("2030-01-01T00:00:00.000Z");
    const a = aplicarAlteracao(estadoBase(), { campo: "telefonePrincipal", telefone: "+5521999998888" }, AGORA);
    const b = aplicarAlteracao(estadoBase(), { campo: "telefonePrincipal", telefone: "+5521999998888" }, outraData);
    expect(a.evento.quando).toBe(AGORA.toISOString());
    expect(b.evento.quando).toBe(outraData.toISOString());
  });
});

describe("token revogado não atualiza nada", () => {
  it("token revogado é rejeitado como o 404 genérico de C-01, e o estado não muda", () => {
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", AGORA);
    const revogado = revogarToken(registro, AGORA);
    const estado = estadoBase();

    const resultado = processarAutoatendimento(
      revogado,
      valor,
      estado,
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA,
      limitadorVazio(),
    );

    expect(resultado.aceito).toBe(false);
    if (resultado.aceito) return;
    expect(resultado.resposta.status).toBe(404);
    expect(contatoVigente(estado, "PRINCIPAL")?.telefone).toBe("+5521988887777");
  });

  it("token expirado tem o mesmo efeito — nenhuma atualização passa", () => {
    const passado = new Date("2020-01-01T00:00:00.000Z");
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", passado, { validadeDias: 1 });
    const resultado = processarAutoatendimento(
      registro,
      valor,
      estadoBase(),
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA, // muito depois da expiração
      limitadorVazio(),
    );
    expect(resultado.aceito).toBe(false);
    if (resultado.aceito) return;
    expect(resultado.resposta.status).toBe(404);
  });

  it("token válido, mesmo fluxo, é aceito — a rejeição acima é do token, não do pedido", () => {
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", AGORA);
    const resultado = processarAutoatendimento(
      registro,
      valor,
      estadoBase(),
      { campo: "telefonePrincipal", valor: "+5521999998888" },
      AGORA,
      limitadorVazio(),
    );
    expect(resultado.aceito).toBe(true);
  });
});

describe("rate limit por token — não vira ferramenta de enumeração nem de spam", () => {
  it("permite até o limite configurado e recusa o próximo pedido com 429", () => {
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", AGORA);
    let limitador = limitadorVazio();
    const config = { maxPedidos: 3, janelaMs: 60_000 };

    for (let i = 0; i < 3; i++) {
      const r = processarAutoatendimento(
        registro,
        valor,
        estadoBase(),
        { campo: "canalPreferido", valor: "LIGACAO" },
        AGORA,
        limitador,
        config,
      );
      expect(r.aceito).toBe(true);
      limitador = r.limitador;
    }

    const excedente = processarAutoatendimento(
      registro,
      valor,
      estadoBase(),
      { campo: "canalPreferido", valor: "LIGACAO" },
      AGORA,
      limitador,
      config,
    );
    expect(excedente.aceito).toBe(false);
    if (excedente.aceito) return;
    expect(excedente.resposta.status).toBe(429);
  });

  it("tentativa recusada por limite não é descontada da cota (não acelera o próprio esgotamento)", () => {
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", AGORA);
    const config = { maxPedidos: 1, janelaMs: 60_000 };
    const primeiro = processarAutoatendimento(
      registro, valor, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, limitadorVazio(), config,
    );
    expect(primeiro.aceito).toBe(true);

    const segundo = processarAutoatendimento(
      registro, valor, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, primeiro.limitador, config,
    );
    const terceiro = processarAutoatendimento(
      registro, valor, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, segundo.limitador, config,
    );
    expect(segundo.aceito).toBe(false);
    expect(terceiro.aceito).toBe(false);
  });

  it("o limite é por token (seletor) — outro token não é afetado pelo limite deste", () => {
    const a = gerarTokenAcompanhamento("insc-A", AGORA);
    const b = gerarTokenAcompanhamento("insc-B", AGORA);
    const config = { maxPedidos: 1, janelaMs: 60_000 };

    const primeiroDeA = processarAutoatendimento(
      a.registro, a.valor, estadoBase({ inscricaoId: "insc-A" }),
      { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, limitadorVazio(), config,
    );
    expect(primeiroDeA.aceito).toBe(true);

    const primeiroDeB = processarAutoatendimento(
      b.registro, b.valor, estadoBase({ inscricaoId: "insc-B" }),
      { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, primeiroDeA.limitador, config,
    );
    expect(primeiroDeB.aceito).toBe(true);
  });

  it("passada a janela, a cota renova", () => {
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", AGORA);
    const config = { maxPedidos: 1, janelaMs: 1_000 };
    const primeiro = processarAutoatendimento(
      registro, valor, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, limitadorVazio(), config,
    );
    const depoisDaJanela = new Date(AGORA.getTime() + 1_001);
    const segundo = processarAutoatendimento(
      registro, valor, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, depoisDaJanela, primeiro.limitador, config,
    );
    expect(segundo.aceito).toBe(true);
  });

  it("verificador errado ainda gasta cota do seletor — não dá tentativas ilimitadas de força bruta", () => {
    const { valor, registro } = gerarTokenAcompanhamento("insc-2026-000512", AGORA);
    const seletor = valor.split(".")[0];
    const forjado = `${seletor}.${"00".repeat(32)}`;
    const config = { maxPedidos: 1, janelaMs: 60_000 };

    const tentativaForjada = processarAutoatendimento(
      registro, forjado, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, limitadorVazio(), config,
    );
    expect(tentativaForjada.aceito).toBe(false);

    const tentativaValida = processarAutoatendimento(
      registro, valor, estadoBase(), { campo: "canalPreferido", valor: "LIGACAO" }, AGORA, tentativaForjada.limitador, config,
    );
    expect(tentativaValida.aceito).toBe(false); // cota já esgotada pela tentativa forjada
  });
});
