import { describe, expect, it } from "vitest";
import type { Probabilidade } from "@creche/contracts";
import {
  DDL_REGISTRO_ESTIMATIVA,
  diaCivil,
  diarioVazio,
  oQueEstaFamiliaViu,
  registrarExibicao,
} from "./registroEstimativa.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z");

const PROB: Probabilidade = {
  p: 0.7,
  ic80: [0.6, 0.8],
  faixa: "ALTA",
  amostra: 42,
  baseadoEm: "HISTORICO",
  distanciaKm: null,
  enderecoMaisProximoId: null,
  explicacao: "Estimativa baseada nos anos anteriores nesta creche.",
  calculadoEm: "2026-03-01T00:00:00.000Z",
};

function exibicao(parcial: Partial<Parameters<typeof registrarExibicao>[1]> = {}) {
  return {
    inscricaoId: "insc-1",
    unidadeId: "209008",
    ordemOpcao: 1,
    probabilidade: PROB,
    versaoEstimador: "baseline-2026.1",
    ...parcial,
  };
}

describe("toda exibição grava valor, IC, versão do estimador e timestamp", () => {
  it("o registro carrega os campos exatos do que foi mostrado", () => {
    const diario = registrarExibicao(diarioVazio(), exibicao(), AGORA);
    const r = diario.registros[0];
    expect(r).toBeDefined();
    expect(r?.p).toBe(0.7);
    expect(r?.ic80).toEqual([0.6, 0.8]);
    expect(r?.faixa).toBe("ALTA");
    expect(r?.amostra).toBe(42);
    expect(r?.versaoEstimador).toBe("baseline-2026.1");
    expect(r?.exibidaEm).toBe(AGORA.toISOString());
  });

  it("o valor gravado é uma cópia, não referência que muda se B recalcular", () => {
    const diario = registrarExibicao(diarioVazio(), exibicao(), AGORA);
    // mesmo que o objeto Probabilidade fosse mutado depois (não deveria, mas
    // defesa jurídica não confia em "não deveria"), o registro não muda
    const registrado = diario.registros[0];
    expect(registrado?.ic80).not.toBe(PROB.ic80);
  });
});

describe("o registro é imutável", () => {
  it("cada registro sai congelado — mutação lança em strict mode", () => {
    const diario = registrarExibicao(diarioVazio(), exibicao(), AGORA);
    const r = diario.registros[0];
    expect(Object.isFrozen(r)).toBe(true);
    expect(Object.isFrozen(r?.ic80)).toBe(true);
    expect(() => {
      (r as { p: number }).p = 0.99;
    }).toThrow();
  });

  it("o módulo não exporta nenhuma função de alteração ou remoção", async () => {
    const modulo = await import("./registroEstimativa.js");
    const mutadores = Object.keys(modulo).filter((n) =>
      /atualizar|editar|alterar|remover|apagar|excluir|deletar|limpar/i.test(n),
    );
    expect(mutadores).toEqual([]);
  });

  it("o DDL nega UPDATE e DELETE no banco, com REVOKE e trigger", () => {
    expect(DDL_REGISTRO_ESTIMATIVA).toContain("REVOKE UPDATE, DELETE ON registro_estimativa");
    expect(DDL_REGISTRO_ESTIMATIVA).toMatch(/BEFORE UPDATE OR DELETE ON registro_estimativa/);
    expect(DDL_REGISTRO_ESTIMATIVA).toContain("RAISE EXCEPTION");
    // e o papel da aplicação só pode inserir e ler
    expect(DDL_REGISTRO_ESTIMATIVA).toContain("GRANT INSERT, SELECT ON registro_estimativa");
  });

  it("registrar não muta o diário anterior — é derivação, não alteração", () => {
    const antes = diarioVazio();
    const depois = registrarExibicao(antes, exibicao(), AGORA);
    expect(antes.registros).toHaveLength(0);
    expect(depois.registros).toHaveLength(1);
  });
});

describe("é possível responder 'o que esta família viu no dia X?'", () => {
  it("filtra por inscrição e por dia civil de São Paulo", () => {
    let diario = diarioVazio();
    diario = registrarExibicao(diario, exibicao(), new Date("2026-03-02T14:00:00.000Z"));
    diario = registrarExibicao(diario, exibicao({ ordemOpcao: 2 }), new Date("2026-03-02T18:00:00.000Z"));
    diario = registrarExibicao(diario, exibicao(), new Date("2026-03-05T10:00:00.000Z"));
    diario = registrarExibicao(diario, exibicao({ inscricaoId: "outra" }), new Date("2026-03-02T14:00:00.000Z"));

    const visto = oQueEstaFamiliaViu(diario, "insc-1", "2026-03-02");
    expect(visto).toHaveLength(2);
    expect(visto.map((v) => v.ordemOpcao)).toEqual([1, 2]);
  });

  it("exibição às 01:00 UTC pertence ao dia anterior em São Paulo", () => {
    // 2026-03-03T01:00Z = 2026-03-02 22:00 em São Paulo. A pergunta jurídica é
    // sobre o dia que a família viveu, não sobre o dia UTC do servidor.
    expect(diaCivil("2026-03-03T01:00:00.000Z")).toBe("2026-03-02");
    const diario = registrarExibicao(diarioVazio(), exibicao(), new Date("2026-03-03T01:00:00.000Z"));
    expect(oQueEstaFamiliaViu(diario, "insc-1", "2026-03-02")).toHaveLength(1);
    expect(oQueEstaFamiliaViu(diario, "insc-1", "2026-03-03")).toHaveLength(0);
  });
});
