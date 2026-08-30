import { describe, expect, it } from "vitest";
import { REGEX_PROTOCOLO, consultarInscricao, gerarProtocolo } from "./consulta";
import { gerarFila } from "./fila";
import { DADOS_EXEMPLO } from "./exemplo";

describe("protocolo e consulta de inscrição", () => {
  it("gerarProtocolo é determinístico e tem o formato CRE-2026-NNNNNN", () => {
    const a = gerarProtocolo(DADOS_EXEMPLO.cpfCrianca, DADOS_EXEMPLO.nascimentoCrianca);
    const b = gerarProtocolo(DADOS_EXEMPLO.cpfCrianca, DADOS_EXEMPLO.nascimentoCrianca);
    expect(a).toBe(b);
    expect(a).toMatch(REGEX_PROTOCOLO);
  });

  it("CPFs diferentes geram protocolos diferentes", () => {
    const a = gerarProtocolo("529.982.247-25", "2024-06-10");
    const b = gerarProtocolo("111.444.777-35", "2024-06-10");
    expect(a).not.toBe(b);
  });

  it("consulta com protocolo malformado devolve null", () => {
    expect(consultarInscricao("ABC-123", "529.982.247-25")).toBeNull();
    expect(consultarInscricao("CRE-2025-000001", "529.982.247-25")).toBeNull();
    expect(consultarInscricao("", "529.982.247-25")).toBeNull();
  });

  it("consulta válida é determinística e coerente", () => {
    const protocolo = gerarProtocolo(DADOS_EXEMPLO.cpfCrianca, DADOS_EXEMPLO.nascimentoCrianca);
    const a = consultarInscricao(protocolo, DADOS_EXEMPLO.cpfResponsavel);
    const b = consultarInscricao(protocolo, DADOS_EXEMPLO.cpfResponsavel);
    expect(a).toEqual(b);
    expect(a).not.toBeNull();
    if (!a) return;
    expect(a.pontuacao).toBeGreaterThanOrEqual(0);
    expect(a.pontuacao).toBeLessThanOrEqual(100);
    expect(a.opcoes.length).toBeGreaterThanOrEqual(2);
    expect(a.opcoes.length).toBeLessThanOrEqual(4);
    for (const opcao of a.opcoes) {
      if (opcao.situacao === "Lista de espera") {
        expect(opcao.posicaoNaFila).toBeGreaterThan(0);
      } else {
        expect(opcao.posicaoNaFila).toBeNull();
      }
    }
  });
});

describe("fila de convocação (Resultado Creche)", () => {
  it("é determinística: mesma unidade/grupamento/horário → mesma fila", () => {
    const a = gerarFila("0101601", "Berçário II", "Integral");
    const b = gerarFila("0101601", "Berçário II", "Integral");
    expect(a).toEqual(b);
  });

  it("pontuação nunca cresce ao descer na fila (ordenação da A-05)", () => {
    const fila = gerarFila("0101601", "Maternal I", "Integral");
    for (let i = 1; i < fila.itens.length; i++) {
      const anterior = fila.itens[i - 1];
      const atual = fila.itens[i];
      if (!anterior || !atual) continue;
      expect(atual.pontuacao).toBeLessThanOrEqual(anterior.pontuacao);
    }
  });

  it("posições são sequenciais a partir de 1 e há lista de espera após as vagas", () => {
    const fila = gerarFila("01006", "Maternal II", "Parcial");
    fila.itens.forEach((item, indice) => {
      expect(item.posicao).toBe(indice + 1);
      if (item.posicao > fila.vagas) {
        expect(item.situacao).toBe("Lista de espera");
      } else {
        expect(["Confirmado", "Selecionado"]).toContain(item.situacao);
      }
    });
    expect(fila.itens.length).toBeGreaterThan(fila.vagas);
  });

  it("não expõe PII: só código anonimizado, sem nome e sem itens da régua", () => {
    const fila = gerarFila("0101602", "Berçário II", "Integral");
    for (const item of fila.itens) {
      expect(item.codigoAluno).toMatch(/^aluno_\d{7}$/);
      expect(Object.keys(item).sort()).toEqual(
        ["codigoAluno", "dataInscricao", "pontuacao", "posicao", "situacao"].sort(),
      );
    }
  });

  it("horário e grupamento diferentes geram filas diferentes", () => {
    const integral = gerarFila("0101601", "Berçário II", "Integral");
    const parcial = gerarFila("0101601", "Berçário II", "Parcial");
    expect(integral).not.toEqual(parcial);
  });
});
