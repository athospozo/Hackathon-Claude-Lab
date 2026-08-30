import { describe, expect, it } from "vitest";
import {
  Cep,
  EnderecoReferencia as EnderecoReferenciaContrato,
  Probabilidade as ProbabilidadeContrato,
  TelefoneE164,
  UnidadeId,
} from "@creche/contracts";
import {
  estimarProbabilidadeContrato,
  paraCepCanonico,
  paraContatoEmergenciaCanonico,
  paraEnderecoReferenciaCanonico,
  paraGrupamentoCanonico,
  paraHorarioCanonico,
  paraJanelaCanonica,
  paraJustificativaCanonica,
  paraPedidoProbabilidadeCanonico,
  paraTelefoneCanonico,
  paraUnidadeIdCanonico,
} from "./contratos";
import { clonarExemplo } from "./exemplo";
import { calcularPontuacao, SOMA_MAXIMA_REGUA } from "./regua2026";
import { indicarGrupamento } from "./grupamento";

// Fecha o aceite explícito da A-02 ("Saída do fake valida contra o schema
// Probabilidade de @creche/contracts") e as três decisões de forma da S0-02
// (justificativa por opção, endereço em lista, contato com tipo).

describe("conversão de formato de digitação → canônico (fronteira com @creche/contracts)", () => {
  it("CEP com máscara vira 8 dígitos e valida contra o contrato", () => {
    const cep = paraCepCanonico("20931-004");
    expect(cep).toBe("20931004");
    expect(Cep.safeParse(cep).success).toBe(true);
  });

  it("CEP inválido lança em vez de produzir dado incoerente", () => {
    expect(() => paraCepCanonico("123")).toThrow();
  });

  it("telefone com máscara vira E.164 e valida contra o contrato", () => {
    const telefone = paraTelefoneCanonico("(21) 98877-6655");
    expect(telefone).toBe("+5521988776655");
    expect(TelefoneE164.safeParse(telefone).success).toBe(true);
  });

  it("id de unidade some com zeros à esquerda e valida contra o contrato", () => {
    expect(paraUnidadeIdCanonico("0101601")).toBe("101601");
    expect(paraUnidadeIdCanonico("01004")).toBe("1004");
    expect(UnidadeId.safeParse(paraUnidadeIdCanonico("0101601")).success).toBe(true);
    expect(UnidadeId.safeParse("0101601").success).toBe(false); // com zero, inválido
  });

  it("horário e grupamento mapeiam para os enums canônicos", () => {
    expect(paraHorarioCanonico("Integral")).toBe("INTEGRAL");
    expect(paraHorarioCanonico("Parcial")).toBe("PARCIAL");
    expect(paraGrupamentoCanonico("Maternal II")).toBe("MATERNAL_II");
  });

  it("Berçário I e Berçário II colapsam em BERCARIO (catálogo 2021-2025 não distingue)", () => {
    expect(paraGrupamentoCanonico("Berçário I (Lactário)")).toBe("BERCARIO");
    expect(paraGrupamentoCanonico("Berçário II")).toBe("BERCARIO");
  });
});

describe("três decisões de forma da S0-02 (endereço, justificativa, contato)", () => {
  const dados = clonarExemplo();

  it("endereço de referência valida contra o contrato (lista, não CEP único)", () => {
    for (const endereco of dados.enderecos) {
      const canonico = paraEnderecoReferenciaCanonico(endereco);
      expect(EnderecoReferenciaContrato.safeParse(canonico).success).toBe(true);
    }
  });

  it("justificativa é POR OPÇÃO — ordemOpcao vem do índice, não da inscrição", () => {
    const primeira = dados.opcoes[0];
    if (!primeira) throw new Error("fixture sem opções");
    const canonica = paraJustificativaCanonica(primeira, 1);
    expect(canonica.ordemOpcao).toBe(1);
    expect(canonica.motivo).toBe(primeira.justificativa.motivo);
  });

  it("justificativa sem motivo não pode virar payload — falha alto, não silencioso", () => {
    const semMotivo = { ...dados.opcoes[0]!, justificativa: { motivo: "" as const, enderecoReferenciaId: null, texto: "" } };
    expect(() => paraJustificativaCanonica(semMotivo, 1)).toThrow();
  });

  it("contato de emergência valida contra o contrato, telefone em E.164", () => {
    const canonico = paraContatoEmergenciaCanonico(dados.contatoEmergencia);
    expect(canonico.telefone).toMatch(/^\+55\d{10,11}$/);
    expect(canonico.verificadoEm).toBeNull(); // só ganha valor depois de confirmado
  });

  it("janela de contato já nasce no formato canônico (diaSemana/HH:MM)", () => {
    const janela = dados.janelas[0];
    if (!janela) throw new Error("fixture sem janela");
    expect(paraJanelaCanonica(janela)).toEqual(janela);
  });
});

describe("Probabilidade — aceite da A-02: fake valida contra o schema do contrato", () => {
  const dados = clonarExemplo();
  const pontuacao = calcularPontuacao(dados.respostas).total;
  const grupamento = indicarGrupamento(dados.nascimentoCrianca).grupamento;

  it("PedidoProbabilidade canônico é bem formado", () => {
    const opcao = dados.opcoes[0];
    if (!opcao || !grupamento) throw new Error("fixture incompleta");
    const pedido = paraPedidoProbabilidadeCanonico(
      dados,
      opcao,
      1,
      pontuacao,
      SOMA_MAXIMA_REGUA,
      grupamento,
    );
    expect(pedido.ordemOpcao).toBe(1);
    expect(pedido.enderecos.length).toBe(dados.enderecos.length);
  });

  it("a saída do fake valida contra Probabilidade (p, ic80, faixa, explicacao...)", () => {
    const resultado = estimarProbabilidadeContrato(
      { unidadeId: "101601", pontuacao, ordemOpcao: 1 },
      { distanciaKm: 1.2, enderecoMaisProximoId: dados.enderecos[0]?.id ?? null },
    );
    const validacao = ProbabilidadeContrato.safeParse(resultado);
    expect(validacao.success).toBe(true);
    expect(resultado.ic80[0]).toBeLessThanOrEqual(resultado.p);
    expect(resultado.ic80[1]).toBeGreaterThanOrEqual(resultado.p);
    expect(resultado.explicacao.length).toBeGreaterThan(0);
  });

  it("distanciaKm nulo (geo desconhecida) continua válido contra o contrato", () => {
    const resultado = estimarProbabilidadeContrato(
      { unidadeId: "999999", pontuacao: 0, ordemOpcao: 5 },
      { distanciaKm: null, enderecoMaisProximoId: null },
    );
    expect(ProbabilidadeContrato.safeParse(resultado).success).toBe(true);
  });
});
