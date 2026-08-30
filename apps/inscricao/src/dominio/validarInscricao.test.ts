import { describe, expect, it } from "vitest";
import {
  MAX_OPCOES,
  PASSO_CRIANCA,
  PASSO_ENDERECOS,
  PASSO_OPCOES,
  PASSO_RESPONSAVEL,
  errosDaInscricao,
  errosDoPasso,
} from "./validarInscricao";
import { clonarExemplo } from "./exemplo";

describe("validação da inscrição (função pura)", () => {
  it("a inscrição de exemplo é 100% válida", () => {
    expect(errosDaInscricao(clonarExemplo())).toEqual([]);
  });

  it("CPF inválido da criança bloqueia o passo 1", () => {
    const dados = clonarExemplo();
    dados.cpfCrianca = "123.456.789-00";
    expect(errosDoPasso(PASSO_CRIANCA, dados)).toContain("CPF da criança inválido.");
  });

  it("criança fora da faixa etária de creche bloqueia o passo 1", () => {
    const dados = clonarExemplo();
    dados.nascimentoCrianca = "2021-01-01";
    expect(errosDoPasso(PASSO_CRIANCA, dados).join(" ")).toContain("fora da faixa");
  });

  it("gemelar sem número de inscrição do primeiro → erro", () => {
    const dados = clonarExemplo();
    dados.gemelar = true;
    dados.inscricaoGemelar = "";
    expect(errosDoPasso(PASSO_CRIANCA, dados).join(" ")).toContain("gemelar");
  });

  it("contato de emergência com o MESMO telefone do principal → erro", () => {
    const dados = clonarExemplo();
    dados.contatoEmergencia.telefone = dados.telefone;
    expect(errosDoPasso(PASSO_RESPONSAVEL, dados).join(" ")).toContain(
      "telefone diferente do principal",
    );
  });

  it("contato de emergência sem nome ou parentesco → erro (regra da A-09)", () => {
    const dados = clonarExemplo();
    dados.contatoEmergencia.parentesco = "";
    expect(errosDoPasso(PASSO_RESPONSAVEL, dados).join(" ")).toContain("emergência");
  });

  it("janela com início depois do fim → erro", () => {
    const dados = clonarExemplo();
    dados.janelas = [{ diaSemana: 1, horaInicio: "15:00", horaFim: "09:00" }];
    expect(errosDoPasso(PASSO_RESPONSAVEL, dados).join(" ")).toContain("janela");
  });

  it("endereço sem CEP válido → erro no passo 3", () => {
    const dados = clonarExemplo();
    const residencia = dados.enderecos[0];
    if (residencia) residencia.cep = "123";
    expect(errosDoPasso(PASSO_ENDERECOS, dados).length).toBeGreaterThan(0);
  });

  it("nenhuma opção de creche → erro", () => {
    const dados = clonarExemplo();
    dados.opcoes = [];
    expect(errosDoPasso(PASSO_OPCOES, dados)).toContain("Escolha ao menos uma creche.");
  });

  it(`mais de ${MAX_OPCOES} opções → erro (Res. 542)`, () => {
    const dados = clonarExemplo();
    const ids = ["0101601", "0101602", "0101603", "0101604", "0101605", "0101606"];
    dados.opcoes = ids.map((unidadeId) => ({
      unidadeId,
      horario: "Integral" as const,
      justificativa: {
        motivo: "RESIDENCIA" as const,
        enderecoReferenciaId: null,
        texto: "",
      },
    }));
    expect(errosDoPasso(PASSO_OPCOES, dados).join(" ")).toContain(`No máximo ${MAX_OPCOES}`);
  });

  it("opção sem justificativa → erro (regra da A-08: uma por opção, obrigatória)", () => {
    const dados = clonarExemplo();
    const primeira = dados.opcoes[0];
    if (primeira) primeira.justificativa.motivo = "";
    expect(errosDoPasso(PASSO_OPCOES, dados).join(" ")).toContain("sem justificativa");
  });

  it("motivos OUTRO e PERICULOSIDADE exigem texto", () => {
    for (const motivo of ["OUTRO", "PERICULOSIDADE"] as const) {
      const dados = clonarExemplo();
      const primeira = dados.opcoes[0];
      if (primeira) {
        primeira.justificativa.motivo = motivo;
        primeira.justificativa.texto = "";
      }
      expect(errosDoPasso(PASSO_OPCOES, dados).join(" ")).toContain("descrição em texto");
    }
  });

  it("motivo TRABALHO sem endereço de trabalho cadastrado → erro com instrução", () => {
    const dados = clonarExemplo();
    dados.enderecos = dados.enderecos.filter((e) => e.tipo !== "TRABALHO");
    expect(errosDoPasso(PASSO_OPCOES, dados).join(" ")).toContain("endereço de trabalho");
  });

  it("mesma unidade duas vezes → erro", () => {
    const dados = clonarExemplo();
    const primeira = dados.opcoes[0];
    const segunda = dados.opcoes[1];
    if (primeira && segunda) segunda.unidadeId = primeira.unidadeId;
    expect(errosDoPasso(PASSO_OPCOES, dados).join(" ")).toContain("repete");
  });
});
