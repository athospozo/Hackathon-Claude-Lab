import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { gerarExplicacao, type ContextoExplicacao } from "./explicacao.js";

const PALAVRAS_PROIBIDAS = ["garantido", "certo", "vaga assegurada"];

function contexto(parcial: Partial<ContextoExplicacao> = {}): ContextoExplicacao {
  return {
    ano: 2025,
    grupamento: "BERCARIO",
    horario: "INTEGRAL",
    opcoesRecebidas: 180,
    confirmadas: 47,
    notaDeCorte: 53,
    pontuacaoCandidato: 51,
    ...parcial,
  };
}

describe("gerarExplicacao", () => {
  it("nunca é vazia", () => {
    expect(gerarExplicacao(contexto()).length).toBeGreaterThan(0);
    expect(gerarExplicacao(contexto({ opcoesRecebidas: 0, confirmadas: 0, notaDeCorte: null })).length).toBeGreaterThan(0);
  });

  it("com amostra = 0, diz que não há base suficiente e não inventa número", () => {
    const texto = gerarExplicacao(contexto({ opcoesRecebidas: 0, confirmadas: 0, notaDeCorte: null }));
    expect(texto).toContain("base suficiente");
    // O ano é dado conhecido, não estatística inventada; "pedidos"/"admitiu"
    // só apareceriam se o texto citasse números fabricados de opções/admissões.
    expect(texto).not.toMatch(/pedidos?|admiti|%/);
  });

  it("reproduz o exemplo do plano: 180 pedidos, 47 admitidos, corte 53, candidato 51", () => {
    const texto = gerarExplicacao(contexto());
    expect(texto).toContain("180");
    expect(texto).toContain("47");
    expect(texto).toContain("53");
    expect(texto).toContain("51");
  });

  it("nunca contém as palavras que prometem vaga", () => {
    for (const texto of [
      gerarExplicacao(contexto()),
      gerarExplicacao(contexto({ opcoesRecebidas: 0, confirmadas: 0, notaDeCorte: null })),
      gerarExplicacao(contexto({ notaDeCorte: null, pontuacaoCandidato: null })),
    ]) {
      for (const palavra of PALAVRAS_PROIBIDAS) {
        expect(texto.toLowerCase()).not.toContain(palavra);
      }
    }
  });

  it("nenhum dado pessoal aparece no texto (a função só recebe números e enums)", () => {
    // Não há como vazar nome/CEP/telefone: o tipo de entrada não os aceita.
    // Este teste documenta a garantia estrutural, não faz parsing de PII.
    const texto = gerarExplicacao(contexto());
    expect(texto).not.toMatch(/@|CPF|\+55/);
  });

  it("property: números do texto são consistentes com os campos numéricos do objeto", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2000 }),
        fc.integer({ min: 0, max: 2000 }),
        fc.integer({ min: 2021, max: 2025 }),
        (opcoesRecebidas, confirmadasBruta, ano) => {
          const confirmadas = Math.min(confirmadasBruta, opcoesRecebidas);
          const texto = gerarExplicacao(contexto({ opcoesRecebidas, confirmadas, ano, notaDeCorte: null }));
          expect(texto).toContain(String(opcoesRecebidas));
          expect(texto).toContain(String(confirmadas));
          expect(texto).toContain(String(ano));
        },
      ),
    );
  });

  it("sem notaDeCorte, não menciona pontuação de corte", () => {
    const texto = gerarExplicacao(contexto({ notaDeCorte: null, pontuacaoCandidato: null }));
    expect(texto).not.toContain("admitida tinha");
  });
});
