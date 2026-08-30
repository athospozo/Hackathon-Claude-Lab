import { describe, expect, it } from "vitest";
import { formatarDataCurtaSaoPaulo } from "@creche/notificacao";
import {
  confirmar,
  contestarRemanejamento,
  diasRestantes,
  escolher,
  iniciarResposta,
  montarVisaoConvite,
  montarVisaoConvocacao,
  montarVisaoRemanejamento,
  responderContinuidade,
  responderConvite,
  type ContextoResposta,
  type EstadoResposta,
} from "./convocacao.js";
import { montarPainel } from "./painel.js";
import { TEXTOS } from "./textos.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z"); // 02/03 em SP
const CONTEXTO: ContextoResposta = { inscricaoId: "insc-1", unidadeId: "209008" };
const CONVOCACAO = {
  unidadeId: "209008",
  prazoMatriculaAte: "2026-03-05T20:59:00.000Z", // 05/03 em SP
  documentos: ["Certidão de nascimento", "Comprovante de residência"],
};

function seq(): () => number {
  let n = 0;
  return () => n++;
}

const codigo = (): string => "COD-TESTE-123";

function atePergunta(): EstadoResposta {
  return escolher(iniciarResposta(), "RECUSAR");
}

describe("convocado vê prazo, contagem regressiva e documentos", () => {
  it("monta a visão completa", () => {
    const visao = montarVisaoConvocacao(CONVOCACAO, "EM Madrid", AGORA);
    expect(visao.unidade).toBe("EM Madrid");
    expect(visao.prazoTexto).toBe("05/03/2026");
    expect(visao.contagemRegressiva).toBe("Faltam 3 dias.");
    expect(visao.documentos).toEqual(CONVOCACAO.documentos);
    expect(visao.expirado).toBe(false);
  });

  it("no dia do prazo diz 'termina hoje'", () => {
    const noDia = new Date("2026-03-05T12:00:00.000Z");
    expect(montarVisaoConvocacao(CONVOCACAO, "EM Madrid", noDia).contagemRegressiva).toBe("O prazo termina hoje.");
  });

  it("prazo expirado mostra o que aconteceu e o que fazer agora", () => {
    const depois = new Date("2026-03-08T12:00:00.000Z");
    const visao = montarVisaoConvocacao(CONVOCACAO, "EM Madrid", depois);
    expect(visao.expirado).toBe(true);
    expect(visao.aposExpirar).toContain("Procure a creche");
  });

  it("diasRestantes conta em dias civis de São Paulo", () => {
    expect(diasRestantes("2026-03-05T20:59:00.000Z", AGORA)).toBe(3);
    expect(diasRestantes("2026-03-02T23:00:00.000Z", AGORA)).toBe(0); // hoje em SP
    expect(diasRestantes("2026-03-01T12:00:00.000Z", AGORA)).toBeLessThan(0);
  });
});

describe("a data no portal e a do WhatsApp são a mesma (teste cruzado com C-09)", () => {
  it("painel e cadência formatam o MESMO ISO com a MESMA função canônica", () => {
    const painel = montarPainel(
      {
        inscricaoId: "insc-1",
        ano: 2026,
        opcoes: [],
        convocacao: CONVOCACAO,
        matriculaEfetivada: false,
      },
      AGORA,
    );
    // a var `prazo` de C-09 é formatarDataCurtaSaoPaulo(prazoMatriculaAte) —
    // igualdade com o texto do portal, ambos vindos da mesma fonte
    expect(painel.prazo?.dataTexto).toBe(formatarDataCurtaSaoPaulo(CONVOCACAO.prazoMatriculaAte));
  });
});

describe("recusar sem responder a pergunta discriminadora é impossível — fluxo, não validação", () => {
  it("recusar leva à pergunta, nunca direto à confirmação", () => {
    const estado = escolher(iniciarResposta(), "RECUSAR");
    expect(estado.etapa).toBe("PERGUNTA_CONTINUIDADE");
    if (estado.etapa === "PERGUNTA_CONTINUIDADE") {
      expect(estado.pergunta).toBe(TEXTOS.convocacao.perguntaContinuidade);
    }
  });

  it("confirmar na etapa de ESCOLHA ou na PERGUNTA não emite nada", () => {
    for (const estado of [iniciarResposta(), atePergunta()]) {
      const r = confirmar(estado, CONTEXTO, seq(), AGORA, codigo);
      expect(r.efeitos).toBeNull();
      expect(r.estado.etapa).toBe(estado.etapa); // não avança
    }
  });

  it("não existe transição que produza vaga.recusada sem resposta de continuidade", () => {
    // caminho completo legítimo:
    const confirmacao = responderContinuidade(atePergunta(), true);
    expect(confirmacao.etapa).toBe("CONFIRMAR_RECUSA");
    const r = confirmar(confirmacao, CONTEXTO, seq(), AGORA, codigo);
    expect(r.efeitos?.eventos[0]?.tipo).toBe("vaga.recusada");
    // e responderContinuidade fora da pergunta é inerte:
    expect(responderContinuidade(iniciarResposta(), true).etapa).toBe("ESCOLHA");
  });
});

describe("consequência explicada ANTES do clique, e o clique é confirmado", () => {
  it("toda etapa de confirmação carrega texto de consequência não vazio", () => {
    const aceite = escolher(iniciarResposta(), "ACEITAR");
    const recusa = responderContinuidade(atePergunta(), true);
    const desistencia = responderContinuidade(atePergunta(), false);
    for (const estado of [aceite, recusa, desistencia]) {
      expect("textoConsequencia" in estado && estado.textoConsequencia.length > 20).toBe(true);
    }
  });

  it("recusa: 'sim, quero continuar' → evento vaga.recusada e a família segue na fila", () => {
    const r = confirmar(responderContinuidade(atePergunta(), true), CONTEXTO, seq(), AGORA, codigo);
    expect(r.estado.etapa).toBe("CONCLUIDO");
    if (r.estado.etapa === "CONCLUIDO") expect(r.estado.desfecho.tipo).toBe("RECUSA_CONTINUA_NA_FILA");
    expect(r.efeitos?.eventos.map((e) => e.tipo)).toEqual(["vaga.recusada"]);
  });

  it("aceite: sem evento de fila, com registro PROMETEU_COMPARECER na timeline", () => {
    const r = confirmar(escolher(iniciarResposta(), "ACEITAR"), CONTEXTO, seq(), AGORA, codigo);
    expect(r.efeitos?.eventos).toEqual([]);
    expect(r.efeitos?.registroContato.desfecho).toBe("PROMETEU_COMPARECER");
  });
});

describe("desistência pelo portal exige duas etapas e envia comprovante", () => {
  it("a primeira confirmação NÃO registra nada — só leva à confirmação final", () => {
    const primeira = confirmar(responderContinuidade(atePergunta(), false), CONTEXTO, seq(), AGORA, codigo);
    expect(primeira.efeitos).toBeNull();
    expect(primeira.estado.etapa).toBe("CONFIRMAR_DESISTENCIA_FINAL");
  });

  it("só a segunda confirmação emite desistencia.registrada, com comprovante", () => {
    const primeira = confirmar(responderContinuidade(atePergunta(), false), CONTEXTO, seq(), AGORA, codigo);
    const segunda = confirmar(primeira.estado, CONTEXTO, seq(), AGORA, codigo);
    expect(segunda.efeitos?.eventos[0]?.tipo).toBe("desistencia.registrada");
    if (segunda.estado.etapa === "CONCLUIDO" && segunda.estado.desfecho.tipo === "DESISTENCIA") {
      expect(segunda.estado.desfecho.comprovante.codigoConfirmacao).toBe("COD-TESTE-123");
      expect(segunda.estado.desfecho.comprovante.mensagem).toContain("Guarde este comprovante");
    } else {
      throw new Error("esperava desfecho DESISTENCIA com comprovante");
    }
  });

  it("desistir não é recusar 5 vezes: o evento é desistencia.registrada, não vaga.recusada", () => {
    const primeira = confirmar(responderContinuidade(atePergunta(), false), CONTEXTO, seq(), AGORA, codigo);
    const segunda = confirmar(primeira.estado, CONTEXTO, seq(), AGORA, codigo);
    expect(segunda.efeitos?.eventos.some((e) => e.tipo === "vaga.recusada")).toBe(false);
  });
});

describe("oferta fora das opções (🟡 D-2) — convite, não convocação", () => {
  const CONVITE = {
    inscricaoId: "insc-1",
    unidadeId: "310002" as const,
    nomeUnidade: "EM Nova",
    prazoRespostaAte: "2026-03-10T12:00:00.000Z",
  };

  it("aparece como convite com prazo e explicação de que recusar não muda a fila", () => {
    const visao = montarVisaoConvite(CONVITE);
    expect(visao.texto).toContain("convite");
    expect(visao.texto).toContain("recusar não muda sua posição");
    expect(visao.prazoTexto).toBe("10/03/2026");
  });

  it("recusar o convite não emite vaga.recusada nem desistencia.registrada", () => {
    const resposta = responderConvite(CONVITE, "RECUSAR", AGORA);
    expect(resposta.eventos).toEqual([]);
    expect(resposta.aceito).toBe(false);
    expect(resposta.registroContato.direcao).toBe("ENTRADA"); // mas fica na timeline
  });
});

describe("remanejamento aplicado (D-14) no portal", () => {
  it("mostra antes/depois e um canal para contestar", () => {
    const nomes = new Map([
      ["209008", "EM Madrid"],
      ["310002", "EM Nova"],
    ]);
    const visao = montarVisaoRemanejamento({ unidadeOrigemId: "209008", unidadeDestinoId: "310002" }, nomes);
    expect(visao.antes).toBe("EM Madrid");
    expect(visao.depois).toBe("EM Nova");
    expect(visao.comoContestar.length).toBeGreaterThan(0);
  });

  it("contestar entra na timeline como ENTRADA com próximo passo para a CRE", () => {
    const registro = contestarRemanejamento(CONTEXTO, AGORA);
    expect(registro.direcao).toBe("ENTRADA");
    expect(registro.proximoPasso).toContain("CRE");
  });
});

describe("toda ação da família pelo portal entra no histórico de contato (D-11) como ENTRADA", () => {
  it("aceite, recusa, desistência e convite geram RegistroContato ENTRADA", () => {
    const acoes = [
      confirmar(escolher(iniciarResposta(), "ACEITAR"), CONTEXTO, seq(), AGORA, codigo).efeitos,
      confirmar(responderContinuidade(atePergunta(), true), CONTEXTO, seq(), AGORA, codigo).efeitos,
      (() => {
        const p = confirmar(responderContinuidade(atePergunta(), false), CONTEXTO, seq(), AGORA, codigo);
        return confirmar(p.estado, CONTEXTO, seq(), AGORA, codigo).efeitos;
      })(),
    ];
    for (const efeitos of acoes) {
      expect(efeitos?.registroContato.direcao).toBe("ENTRADA");
      expect(efeitos?.registroContato.inscricaoId).toBe("insc-1");
    }
    expect(responderConvite({ inscricaoId: "insc-1", unidadeId: "310002", nomeUnidade: null, prazoRespostaAte: AGORA.toISOString() }, "ACEITAR", AGORA).registroContato.direcao).toBe("ENTRADA");
  });
});
