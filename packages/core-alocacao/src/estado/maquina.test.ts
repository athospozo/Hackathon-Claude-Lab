import { describe, expect, it } from "vitest";
import { EstadoOpcao } from "@creche/contracts";
import {
  TRANSICOES_OPCAO,
  TransicaoInvalidaError,
  aplicarDesistencia,
  aplicarMatricula,
  aplicarPrazoExpirado,
  aplicarRecusa,
  estadoOpcaoETerminal,
  podeTransicionarOpcao,
  transicionarOpcao,
  type OpcaoComEstado,
} from "./maquina.js";

const AUTOR = { tipo: "SISTEMA", id: "job-teste" } as const;
const QUANDO = "2026-01-15T12:00:00.000Z";

function opcao(parcial: Partial<OpcaoComEstado> & Pick<OpcaoComEstado, "id">): OpcaoComEstado {
  return {
    inscricaoId: "insc-1",
    estado: "CLASSIFICADA",
    posicaoNaFila: 3,
    ...parcial,
  };
}

describe("transição de opção — tabela como dado", () => {
  it("transição inválida é rejeitada com erro tipado", () => {
    expect(() =>
      transicionarOpcao("MATRICULADA", "ALOCADA_AGUARDANDO_RESPONSAVEL", AUTOR, "x", QUANDO),
    ).toThrow(TransicaoInvalidaError);
  });

  it("toda transição válida registra autor, motivo e quando", () => {
    const t = transicionarOpcao(
      "CLASSIFICADA",
      "ALOCADA_AGUARDANDO_RESPONSAVEL",
      AUTOR,
      "convocação",
      QUANDO,
    );
    expect(t).toMatchObject({ de: "CLASSIFICADA", para: "ALOCADA_AGUARDANDO_RESPONSAVEL", autor: AUTOR, motivo: "convocação", quando: QUANDO });
  });

  it("property: aplicar qualquer transição declarada nunca produz estado fora do enum", () => {
    for (const t of TRANSICOES_OPCAO) {
      expect(EstadoOpcao.safeParse(t.de).success).toBe(true);
      expect(EstadoOpcao.safeParse(t.para).success).toBe(true);
    }
  });

  it("property: nenhum par fora da tabela é aceito", () => {
    const todosOsEstados = EstadoOpcao.options;
    for (const de of todosOsEstados) {
      for (const para of todosOsEstados) {
        const declarada = TRANSICOES_OPCAO.some((t) => t.de === de && t.para === para);
        expect(podeTransicionarOpcao(de, para)).toBe(declarada);
      }
    }
  });

  it("estados terminais não têm nenhuma transição de saída na tabela", () => {
    const terminaisEsperados: EstadoOpcao[] = [
      "MATRICULADA",
      "RECUSADA_PELO_RESPONSAVEL",
      "PRETERIDA",
      "ENCERRADA_SEM_VAGA",
      "REMANEJADA",
    ];
    for (const estado of terminaisEsperados) {
      expect(estadoOpcaoETerminal(estado)).toBe(true);
      expect(TRANSICOES_OPCAO.some((t) => t.de === estado)).toBe(false);
    }
  });
});

describe("recusa vs. desistência (D-05) — o erro mais caro de confundir", () => {
  it("recusa com continuarNaFila mantém as OUTRAS opções em CLASSIFICADA", () => {
    const opcoes = [
      opcao({ id: "a", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL" }),
      opcao({ id: "b", estado: "CLASSIFICADA" }),
      opcao({ id: "c", estado: "CLASSIFICADA" }),
    ];
    const resultado = aplicarRecusa(opcoes, "a", true, AUTOR, QUANDO);
    expect(resultado.estadoInscricao).toBe("ATIVA");
    expect(resultado.opcoes.find((o) => o.id === "a")?.estado).toBe("RECUSADA_PELO_RESPONSAVEL");
    expect(resultado.opcoes.find((o) => o.id === "b")?.estado).toBe("CLASSIFICADA");
    expect(resultado.opcoes.find((o) => o.id === "c")?.estado).toBe("CLASSIFICADA");
  });

  it("recusa sem continuar na fila encerra TODAS as opções da inscrição, em uma transação", () => {
    const opcoes = [
      opcao({ id: "a", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL" }),
      opcao({ id: "b", estado: "CLASSIFICADA" }),
      opcao({ id: "c", inscricaoId: "insc-2", estado: "CLASSIFICADA" }), // outra família — não pode ser tocada
    ];
    const resultado = aplicarRecusa(opcoes, "a", false, AUTOR, QUANDO);
    expect(resultado.estadoInscricao).toBe("DESISTENCIA");
    expect(resultado.opcoes.find((o) => o.id === "a")?.estado).toBe("RECUSADA_PELO_RESPONSAVEL");
    expect(resultado.opcoes.find((o) => o.id === "b")?.estado).toBe("ENCERRADA_SEM_VAGA");
    expect(resultado.opcoes.find((o) => o.id === "c")?.estado).toBe("CLASSIFICADA"); // outra inscrição intocada
  });

  it("desistência direta não sobrescreve opção já em estado terminal", () => {
    const opcoes = [
      opcao({ id: "a", estado: "MATRICULADA" }),
      opcao({ id: "b", estado: "CLASSIFICADA" }),
    ];
    const resultado = aplicarDesistencia(opcoes, "insc-1");
    expect(resultado.find((o) => o.id === "a")?.estado).toBe("MATRICULADA"); // não regride
    expect(resultado.find((o) => o.id === "b")?.estado).toBe("ENCERRADA_SEM_VAGA");
  });
});

describe("matrícula (D-01) — demais opções viram PRETERIDA, nunca RECUSADA", () => {
  it("opção matriculada vira MATRICULADA; as outras da mesma inscrição viram PRETERIDA", () => {
    const opcoes = [
      opcao({ id: "a", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL" }),
      opcao({ id: "b", estado: "CLASSIFICADA" }),
      opcao({ id: "c", inscricaoId: "insc-2", estado: "CLASSIFICADA" }),
    ];
    const resultado = aplicarMatricula(opcoes, "a");
    expect(resultado.estadoInscricao).toBe("MATRICULADA");
    expect(resultado.opcoes.find((o) => o.id === "a")?.estado).toBe("MATRICULADA");
    expect(resultado.opcoes.find((o) => o.id === "b")?.estado).toBe("PRETERIDA");
    expect(resultado.opcoes.find((o) => o.id === "c")?.estado).toBe("CLASSIFICADA");
  });

  it("opção já em estado terminal não é sobrescrita por PRETERIDA", () => {
    const opcoes = [
      opcao({ id: "a", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL" }),
      opcao({ id: "b", estado: "RECUSADA_PELO_RESPONSAVEL" }),
    ];
    const resultado = aplicarMatricula(opcoes, "a");
    expect(resultado.opcoes.find((o) => o.id === "b")?.estado).toBe("RECUSADA_PELO_RESPONSAVEL");
  });
});

describe("prazo expirado — posição original preservada (A-12)", () => {
  it("volta a CLASSIFICADA mantendo a posição original", () => {
    const original = opcao({ id: "a", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL", posicaoNaFila: 7 });
    const resultado = aplicarPrazoExpirado(original);
    expect(resultado.estado).toBe("CLASSIFICADA");
    expect(resultado.posicaoNaFila).toBe(7);
  });

  it("lança se não houver posição original para preservar", () => {
    const semPosicao = opcao({ id: "a", posicaoNaFila: null });
    expect(() => aplicarPrazoExpirado(semPosicao)).toThrow();
  });
});
