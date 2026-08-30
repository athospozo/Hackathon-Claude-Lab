import { describe, expect, it } from "vitest";
import { criarFonteDeFixtures } from "./fakes.js";
import type { EntradaPainel, OpcaoEscolhida } from "./modelo.js";
import { montarChance, montarPainel } from "./painel.js";
import { TEXTOS } from "./textos.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z");

function opcao(parcial: Partial<OpcaoEscolhida> = {}): OpcaoEscolhida {
  return {
    ordemOpcao: 1,
    unidadeId: "209008",
    nomeUnidade: "Escola Municipal Madrid",
    grupamento: "BERCARIO",
    horario: "PARCIAL",
    posicaoNaFila: { posicao: 3, total: 10 },
    probabilidade: null,
    ...parcial,
  };
}

function entrada(parcial: Partial<EntradaPainel> = {}): EntradaPainel {
  return {
    inscricaoId: "insc-1",
    ano: 2025,
    opcoes: [opcao()],
    convocacao: null,
    matriculaEfetivada: false,
    ...parcial,
  };
}

const PROB_BASE = {
  p: 0.7,
  ic80: [0.6, 0.8] as [number, number],
  faixa: "ALTA" as const,
  amostra: 42,
  baseadoEm: "HISTORICO" as const,
  distanciaKm: null,
  enderecoMaisProximoId: null,
  explicacao: "Estimativa baseada nos anos anteriores nesta creche.",
  calculadoEm: "2026-03-01T00:00:00.000Z",
};

describe("renderiza com dados de fixture, sem A nem B implementadas", () => {
  it("monta o painel a partir das fixtures de S0-04", async () => {
    const fonte = await criarFonteDeFixtures();
    const primeira = fonte.inscricoesDisponiveis[0];
    expect(primeira).toBeDefined();

    const dado = fonte.entradaPara(primeira ?? "", AGORA);
    if (dado === null) throw new Error("fixture de inscrição não encontrada");

    const painel = montarPainel(dado, AGORA);
    expect(painel.opcoes.length).toBeGreaterThan(0);
    for (const o of painel.opcoes) {
      expect(o.unidade).not.toBe("");
      expect(o.chance.rotulo).not.toBe("");
      expect(o.chance.faixaTexto).not.toBe("");
      expect(o.chance.explicacao).not.toBe("");
      expect(o.posicao.texto).not.toBe("");
    }
  });

  it("devolve null para inscrição que não existe", async () => {
    const fonte = await criarFonteDeFixtures();
    expect(fonte.entradaPara("nao-existe", AGORA)).toBeNull();
  });
});

describe("aviso de dados anonimizados", () => {
  it("está sempre no painel, em qualquer estado", () => {
    const estados = [
      entrada(),
      entrada({ opcoes: [] }),
      entrada({ matriculaEfetivada: true }),
      entrada({
        convocacao: { unidadeId: "209008", prazoMatriculaAte: "2026-03-05T12:00:00.000Z", documentos: [] },
      }),
    ];
    for (const e of estados) {
      const painel = montarPainel(e, AGORA);
      expect(painel.avisoAnonimizacao).toBe(TEXTOS.avisoAnonimizacao);
      expect(painel.avisoAnonimizacao.toLowerCase()).toContain("anonimizados");
      expect(painel.avisoAnonimizacao.toLowerCase()).toContain("não representam");
    }
  });

  it("nenhum texto do painel promete vaga", () => {
    const painel = montarPainel(
      entrada({
        opcoes: [opcao({ probabilidade: PROB_BASE })],
        convocacao: {
          unidadeId: "209008",
          prazoMatriculaAte: "2026-03-05T12:00:00.000Z",
          documentos: ["Certidão de nascimento"],
        },
      }),
      AGORA,
    );
    const tudo = JSON.stringify(painel).toLowerCase();
    for (const promessa of ["sua vaga", "vaga garantida", "você será chamado", "reservada"]) {
      expect(tudo).not.toContain(promessa);
    }
    expect(painel.avisoSemPromessa.toLowerCase()).toContain("não garante vaga");
  });
});

describe("probabilidade — nunca o número seco", () => {
  it("sempre traz faixa e explicação junto do rótulo", () => {
    const chance = montarChance(PROB_BASE);
    expect(chance.temBase).toBe(true);
    expect(chance.rotulo).toBe(TEXTOS.chance.ALTA);
    expect(chance.faixaTexto).toContain("entre 60 e 80 de cada 100");
    expect(chance.explicacao).toBe(PROB_BASE.explicacao);
  });

  it("não expõe o número da probabilidade em lugar nenhum do painel", () => {
    const painel = montarPainel(entrada({ opcoes: [opcao({ probabilidade: PROB_BASE })] }), AGORA);
    const tudo = JSON.stringify(painel);
    // sem porcentagem, e sem o `p` cru do contrato vazando para a tela
    expect(tudo).not.toContain("%");
    expect(tudo).not.toContain("0.7");
    expect(tudo).not.toContain('"p"');
  });

  it("faixa invertida pelo estimador não produz texto invertido", () => {
    const chance = montarChance({ ...PROB_BASE, ic80: [0.8, 0.6] as [number, number] });
    expect(chance.faixaTexto).toContain("entre 60 e 80 de cada 100");
  });

  it("explicação vazia cai em texto de espera, nunca em vazio", () => {
    const chance = montarChance({ ...PROB_BASE, explicacao: "   " });
    expect(chance.explicacao).toBe(TEXTOS.explicacaoAusente);
  });

  it("traduz cada faixa em rótulo próprio", () => {
    expect(montarChance({ ...PROB_BASE, faixa: "MEDIA" }).rotulo).toBe(TEXTOS.chance.MEDIA);
    expect(montarChance({ ...PROB_BASE, faixa: "BAIXA" }).rotulo).toBe(TEXTOS.chance.BAIXA);
  });
});

describe("amostra = 0 — sem base, não zero por cento", () => {
  it("mostra 'sem base suficiente' quando a amostra é zero", () => {
    const chance = montarChance({ ...PROB_BASE, amostra: 0 });
    expect(chance.temBase).toBe(false);
    expect(chance.rotulo).toBe(TEXTOS.chance.SEM_BASE);
    expect(chance.rotulo).not.toContain("0");
    expect(chance.faixaTexto).toContain("não sabemos");
  });

  it("amostra zero manda mesmo quando a faixa diz ALTA", () => {
    // caso real de estimador com bug: faixa otimista sobre amostra vazia
    const chance = montarChance({ ...PROB_BASE, amostra: 0, faixa: "ALTA" });
    expect(chance.temBase).toBe(false);
  });

  it("baseadoEm SEM_BASE e faixa INSUFICIENTE também caem em sem base", () => {
    expect(montarChance({ ...PROB_BASE, baseadoEm: "SEM_BASE" }).temBase).toBe(false);
    expect(montarChance({ ...PROB_BASE, faixa: "INSUFICIENTE" }).temBase).toBe(false);
  });

  it("probabilidade ausente não vira chance zero", () => {
    const chance = montarChance(null);
    expect(chance.temBase).toBe(false);
    expect(chance.faixaTexto).not.toContain("0 de cada 100");
  });
});

describe("posição na fila", () => {
  it("mostra posição e total quando a classificação já rodou", () => {
    const painel = montarPainel(entrada(), AGORA);
    expect(painel.opcoes[0]?.posicao.conhecida).toBe(true);
    expect(painel.opcoes[0]?.posicao.texto).toBe(TEXTOS.posicaoConhecida(3, 10));
  });

  it("posição desconhecida não é posição zero", () => {
    const painel = montarPainel(entrada({ opcoes: [opcao({ posicaoNaFila: null })] }), AGORA);
    expect(painel.opcoes[0]?.posicao.conhecida).toBe(false);
    expect(painel.opcoes[0]?.posicao.texto).not.toContain("posição 0");
  });

  it("ordena as opções pela ordem escolhida pela família", () => {
    const painel = montarPainel(
      entrada({
        opcoes: [
          opcao({ ordemOpcao: 3, unidadeId: "3", nomeUnidade: "Creche C" }),
          opcao({ ordemOpcao: 1, unidadeId: "1", nomeUnidade: "Creche A" }),
          opcao({ ordemOpcao: 2, unidadeId: "2", nomeUnidade: "Creche B" }),
        ],
      }),
      AGORA,
    );
    expect(painel.opcoes.map((o) => o.ordem)).toEqual([1, 2, 3]);
  });

  it("unidade sem nome no cadastro aparece pelo código, nunca como undefined", () => {
    const painel = montarPainel(entrada({ opcoes: [opcao({ nomeUnidade: null })] }), AGORA);
    expect(painel.opcoes[0]?.unidade).toBe("Unidade 209008");
    expect(JSON.stringify(painel)).not.toContain("undefined");
  });
});

describe("prazo de convocação e próximos passos", () => {
  const convocacao = {
    unidadeId: "209008",
    prazoMatriculaAte: "2026-03-05T12:00:00.000Z",
    documentos: ["Certidão de nascimento", "Comprovante de residência"],
  };

  it("mostra a data em pt-BR no fuso de São Paulo", () => {
    const painel = montarPainel(entrada({ convocacao }), AGORA);
    expect(painel.prazo?.dataTexto).toBe("05/03/2026");
    expect(painel.prazo?.expirado).toBe(false);
    expect(painel.prazo?.documentos).toEqual(convocacao.documentos);
  });

  it("prazo às 00:30 UTC ainda é o dia anterior em São Paulo", () => {
    // 2026-03-06T00:30Z é 2026-03-05 21:30 em São Paulo — a data que a família
    // lê tem de ser a mesma que o servidor da creche diz no balcão
    const painel = montarPainel(
      entrada({ convocacao: { ...convocacao, prazoMatriculaAte: "2026-03-06T00:30:00.000Z" } }),
      AGORA,
    );
    expect(painel.prazo?.dataTexto).toBe("05/03/2026");
  });

  it("prazo expirado diz o que aconteceu e o que fazer agora", () => {
    const depois = new Date("2026-03-10T12:00:00.000Z");
    const painel = montarPainel(entrada({ convocacao }), depois);
    expect(painel.prazo?.expirado).toBe(true);
    expect(painel.proximosPassos).toContain(TEXTOS.passos.prazoExpirado);
  });

  it("na fila sem convocação não inventa prazo", () => {
    const painel = montarPainel(entrada(), AGORA);
    expect(painel.prazo).toBeNull();
    expect(painel.proximosPassos).toContain(TEXTOS.passos.naFila);
    expect(painel.proximosPassos).toContain(TEXTOS.passos.mantenhaContato);
  });

  it("matrícula efetivada encerra os próximos passos", () => {
    const painel = montarPainel(entrada({ matriculaEfetivada: true, convocacao }), AGORA);
    expect(painel.proximosPassos).toEqual([TEXTOS.passos.matriculado]);
  });

  it("inscrição sem nenhuma opção não deixa a tela vazia", () => {
    const painel = montarPainel(entrada({ opcoes: [] }), AGORA);
    expect(painel.opcoes).toEqual([]);
    expect(painel.proximosPassos).toContain(TEXTOS.passos.semOpcoes);
  });
});

describe("linguagem simples", () => {
  it("não usa jargão administrativo em nenhum texto", () => {
    const painel = montarPainel(
      entrada({
        opcoes: [opcao({ probabilidade: PROB_BASE })],
        convocacao: { unidadeId: "209008", prazoMatriculaAte: "2026-03-05T12:00:00.000Z", documentos: [] },
      }),
      AGORA,
    );
    const tudo = JSON.stringify(painel).toLowerCase();
    for (const jargao of ["deferimento", "indeferido", "classificação prévia", "pleito", "protocolo"]) {
      expect(tudo).not.toContain(jargao);
    }
  });
});
