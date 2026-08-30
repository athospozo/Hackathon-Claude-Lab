import { describe, expect, it } from "vitest";
import {
  agregarHistorico,
  percentisTaxaBruta,
  taxaConfirmacaoPorAno,
  taxaPorOrdemOpcao,
  type AgregadoUnidade,
  type OpcaoHistorica,
} from "./agregacao.js";

function opcao(o: Partial<OpcaoHistorica> & Pick<OpcaoHistorica, "unidadeId" | "situacao">): OpcaoHistorica {
  return {
    ano: 2025,
    grupamento: "BERCARIO",
    horario: "INTEGRAL",
    ordemOpcao: 1,
    ...o,
  };
}

describe("agregarHistorico", () => {
  it("agrega opcoesRecebidas e confirmadas por (ano, unidade, grupamento, horario)", () => {
    const [agregado] = agregarHistorico([
      opcao({ unidadeId: "1001", situacao: "CONFIRMADO" }),
      opcao({ unidadeId: "1001", situacao: "CANCELADO_NA_CONFIRMACAO" }),
      opcao({ unidadeId: "1001", situacao: "LISTA_DE_ESPERA" }),
    ]);
    expect(agregado).toMatchObject({
      unidadeId: "1001",
      opcoesRecebidas: 3,
      confirmadas: 1,
      taxaBruta: 1 / 3,
    });
  });

  it("não mistura grupamentos, horários ou anos diferentes na mesma unidade", () => {
    const agregados = agregarHistorico([
      opcao({ unidadeId: "1001", grupamento: "BERCARIO", situacao: "CONFIRMADO" }),
      opcao({ unidadeId: "1001", grupamento: "MATERNAL_I", situacao: "CANCELADO" }),
      opcao({ unidadeId: "1001", horario: "PARCIAL", situacao: "CANCELADO" }),
      opcao({ unidadeId: "1001", ano: 2024, situacao: "CANCELADO" }),
    ]);
    expect(agregados).toHaveLength(4);
    expect(new Set(agregados.map((a) => a.opcoesRecebidas))).toEqual(new Set([1]));
  });

  it("compara situacao com o enum canônico, nunca com string acentuada", () => {
    // `Situacao` do contrato não tem acento nem cedilha (FATOS-DOS-DADOS.md §4);
    // se o agregador comparasse com "Cancelado na confirmação" nunca casaria.
    const [agregado] = agregarHistorico([opcao({ unidadeId: "1001", situacao: "CANCELADO_NA_CONFIRMACAO" })]);
    expect(agregado!.confirmadas).toBe(0);
  });

  it("notaDeCorte é a menor pontuação entre as admitidas, quando informada", () => {
    const [agregado] = agregarHistorico([
      opcao({ unidadeId: "1001", situacao: "CONFIRMADO", pontuacaoTotal: 53 }),
      opcao({ unidadeId: "1001", situacao: "CONFIRMADO", pontuacaoTotal: 80 }),
      opcao({ unidadeId: "1001", situacao: "CANCELADO", pontuacaoTotal: 10 }),
    ]);
    expect(agregado!.notaDeCorte).toBe(53);
  });

  it("notaDeCorte é null sem pontuação no histórico (motor de pontuação da Trilha A ainda não existe)", () => {
    const [agregado] = agregarHistorico([opcao({ unidadeId: "1001", situacao: "CONFIRMADO" })]);
    expect(agregado!.notaDeCorte).toBeNull();
  });

  it("lista vazia devolve lista vazia", () => {
    expect(agregarHistorico([])).toEqual([]);
  });
});

describe("taxaPorOrdemOpcao", () => {
  it("calcula taxa por ordem e ordena o resultado por ordem crescente", () => {
    const resultado = taxaPorOrdemOpcao([
      { ordemOpcao: 2, situacao: "CANCELADO" },
      { ordemOpcao: 1, situacao: "CONFIRMADO" },
      { ordemOpcao: 1, situacao: "CANCELADO" },
    ]);
    expect(resultado).toEqual([
      { ordemOpcao: 1, linhas: 2, confirmadas: 1, taxa: 0.5 },
      { ordemOpcao: 2, linhas: 1, confirmadas: 0, taxa: 0 },
    ]);
  });
});

describe("taxaConfirmacaoPorAno", () => {
  it("conta inscrição (não opção) com ao menos uma confirmação", () => {
    const resultado = taxaConfirmacaoPorAno([
      { ano: 2025, inscricaoId: "A", situacao: "CANCELADO" },
      { ano: 2025, inscricaoId: "A", situacao: "CONFIRMADO" }, // 2a opção da mesma inscrição
      { ano: 2025, inscricaoId: "B", situacao: "CANCELADO" },
    ]);
    expect(resultado).toEqual([{ ano: 2025, inscricoes: 2, comAoMenosUmaConfirmada: 1, taxa: 0.5 }]);
  });

  it("separa anos diferentes", () => {
    const resultado = taxaConfirmacaoPorAno([
      { ano: 2024, inscricaoId: "A", situacao: "CONFIRMADO" },
      { ano: 2025, inscricaoId: "B", situacao: "CANCELADO" },
    ]);
    expect(resultado).toEqual([
      { ano: 2024, inscricoes: 1, comAoMenosUmaConfirmada: 1, taxa: 1 },
      { ano: 2025, inscricoes: 1, comAoMenosUmaConfirmada: 0, taxa: 0 },
    ]);
  });
});

describe("percentisTaxaBruta", () => {
  const base: Omit<AgregadoUnidade, "unidadeId" | "taxaBruta" | "opcoesRecebidas" | "confirmadas"> = {
    ano: 2025,
    grupamento: "BERCARIO",
    horario: "INTEGRAL",
    notaDeCorte: null,
  };

  it("exclui unidades abaixo da amostra mínima do cálculo de percentil", () => {
    const agregados: AgregadoUnidade[] = [
      { ...base, unidadeId: "1001", opcoesRecebidas: 5, confirmadas: 1, taxaBruta: 0.2 },
      { ...base, unidadeId: "1002", opcoesRecebidas: 40, confirmadas: 10, taxaBruta: 0.25 },
      { ...base, unidadeId: "1003", opcoesRecebidas: 40, confirmadas: 20, taxaBruta: 0.5 },
    ];
    const resultado = percentisTaxaBruta(agregados, 30);
    expect(resultado.totalUnidades).toBe(3);
    expect(resultado.unidadesComAmostraMinima).toBe(2);
    expect(resultado.mediana).toBeCloseTo((0.25 + 0.5) / 2, 5);
  });

  it("sem nenhuma unidade com amostra mínima, devolve zeros sem lançar", () => {
    const agregados: AgregadoUnidade[] = [
      { ...base, unidadeId: "1001", opcoesRecebidas: 2, confirmadas: 1, taxaBruta: 0.5 },
    ];
    const resultado = percentisTaxaBruta(agregados, 30);
    expect(resultado.unidadesComAmostraMinima).toBe(0);
    expect(resultado.mediana).toBe(0);
  });
});
