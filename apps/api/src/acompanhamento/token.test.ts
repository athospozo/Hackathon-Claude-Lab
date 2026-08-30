import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BYTES_SELETOR,
  BYTES_VERIFICADOR,
  VALIDADE_PADRAO_DIAS,
  avaliarAcesso,
  gerarTokenAcompanhamento,
  respostaAcessoNegado,
  revogarToken,
  seletorDe,
  type FonteAleatoria,
} from "./token.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z");
const INSCRICAO = "insc-2026-000512";

function emDias(base: Date, dias: number): Date {
  return new Date(base.getTime() + dias * 24 * 60 * 60 * 1000);
}

// Fonte previsível só para os testes que precisam de determinismo. Os testes de
// entropia e de distinção usam a fonte real — gerador falso não prova nada
// sobre aleatoriedade.
function fonteFixa(preenchimento: number): FonteAleatoria {
  return (bytes) => new Uint8Array(bytes).fill(preenchimento);
}

describe("gerarTokenAcompanhamento — opacidade", () => {
  it("o valor não contém o inscricaoId nem derivação reversível dele", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    expect(valor).not.toContain(INSCRICAO);
    expect(valor).not.toContain("insc");
    expect(valor).not.toContain("2026");
    const hex = [...INSCRICAO].map((c) => c.charCodeAt(0).toString(16)).join("");
    expect(valor).not.toContain(hex);
    // o vínculo com a inscrição mora no registro persistido, nunca no valor
    expect(registro.inscricaoId).toBe(INSCRICAO);
  });

  it("dois tokens da mesma inscrição são diferentes (não é derivação determinística)", () => {
    const a = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const b = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    expect(a.valor).not.toBe(b.valor);
    expect(a.registro.seletor).not.toBe(b.registro.seletor);
  });

  it("10.000 tokens gerados são todos distintos", () => {
    const valores = new Set<string>();
    const seletores = new Set<string>();
    for (let i = 0; i < 10_000; i++) {
      const t = gerarTokenAcompanhamento(INSCRICAO, AGORA);
      valores.add(t.valor);
      seletores.add(t.registro.seletor);
    }
    expect(valores.size).toBe(10_000);
    expect(seletores.size).toBe(10_000);
  });

  it("tem no mínimo 128 bits de entropia no segredo", () => {
    expect(BYTES_VERIFICADOR * 8).toBeGreaterThanOrEqual(128);
    expect(BYTES_SELETOR * 8).toBeGreaterThanOrEqual(128);
    const { valor } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const [seletor, verificador] = valor.split(".");
    expect(seletor).toHaveLength(BYTES_SELETOR * 2);
    expect(verificador).toHaveLength(BYTES_VERIFICADOR * 2);
  });

  it("recusa fonte aleatória que devolve menos bytes do que o pedido", () => {
    const curta: FonteAleatoria = () => new Uint8Array(4);
    expect(() => gerarTokenAcompanhamento(INSCRICAO, AGORA, { aleatorio: curta })).toThrow();
  });

  it("expira por padrão em VALIDADE_PADRAO_DIAS, com carimbo ISO em UTC", () => {
    const { registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    expect(registro.criadoEm).toBe("2026-03-02T14:00:00.000Z");
    expect(registro.expiraEm).toBe(emDias(AGORA, VALIDADE_PADRAO_DIAS).toISOString());
    expect(registro.revogadoEm).toBeNull();
  });
});

describe("avaliarAcesso", () => {
  it("autoriza token válido e devolve a inscrição", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const r = avaliarAcesso(registro, valor, emDias(AGORA, 1));
    expect(r.autorizado).toBe(true);
    if (r.autorizado) expect(r.inscricaoId).toBe(INSCRICAO);
  });

  it("nega verificador errado do mesmo tamanho", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA, {
      aleatorio: fonteFixa(0xab),
    });
    const seletor = valor.split(".")[0] ?? "";
    const forjado = `${seletor}.${"cd".repeat(BYTES_VERIFICADOR)}`;
    expect(avaliarAcesso(registro, forjado, AGORA).autorizado).toBe(false);
  });

  it("nega seletor inexistente (registro não encontrado)", () => {
    const { valor } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    expect(avaliarAcesso(null, valor, AGORA).autorizado).toBe(false);
  });

  it("nega valor malformado, sem lançar exceção", () => {
    const { registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    for (const lixo of ["", ".", "abc", "a.b.c", "..", INSCRICAO]) {
      expect(avaliarAcesso(registro, lixo, AGORA).autorizado).toBe(false);
    }
    expect(seletorDe("a.b.c")).toBeNull();
    expect(seletorDe("")).toBeNull();
  });

  it("nega no instante exato da expiração e depois dele", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const noLimite = new Date(registro.expiraEm);
    expect(avaliarAcesso(registro, valor, noLimite).autorizado).toBe(false);
    expect(avaliarAcesso(registro, valor, emDias(noLimite, 1)).autorizado).toBe(false);
    expect(avaliarAcesso(registro, valor, new Date(noLimite.getTime() - 1)).autorizado).toBe(true);
  });
});

describe("revogação", () => {
  it("é imediata — vale no mesmo instante em que foi feita", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const revogado = revogarToken(registro, emDias(AGORA, 3));
    expect(revogado.revogadoEm).toBe(emDias(AGORA, 3).toISOString());
    expect(avaliarAcesso(revogado, valor, emDias(AGORA, 3)).autorizado).toBe(false);
  });

  it("é irreversível — revogar de novo não move o carimbo e não há API de reversão", async () => {
    const { registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const primeira = revogarToken(registro, emDias(AGORA, 3));
    const segunda = revogarToken(primeira, emDias(AGORA, 9));
    expect(segunda.revogadoEm).toBe(primeira.revogadoEm);

    const modulo = await import("./token.js");
    const reversores = Object.keys(modulo).filter((n) =>
      /reativar|restaurar|desrevog|limparRevog|reabilitar/i.test(n),
    );
    expect(reversores).toEqual([]);
  });
});

describe("o banco guarda hash, não token", () => {
  it("o registro persistido não contém o verificador em claro", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const verificador = valor.split(".")[1] ?? "";
    expect(verificador).not.toBe("");
    expect(JSON.stringify(registro)).not.toContain(verificador);
    expect(registro.hashVerificador).not.toContain(verificador);
  });

  it("quem tem o dump do banco não forja acesso com os campos do registro", () => {
    const { registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const tentativas = [
      `${registro.seletor}.${registro.hashVerificador}`,
      `${registro.seletor}.${registro.seletor}`,
      registro.hashVerificador,
    ];
    for (const tentativa of tentativas) {
      expect(avaliarAcesso(registro, tentativa, AGORA).autorizado).toBe(false);
    }
  });
});

describe("404 genérico — sem oráculo de enumeração", () => {
  it("a resposta negada é idêntica para inexistente, verificador errado, expirado e revogado", () => {
    const { valor, registro } = gerarTokenAcompanhamento(INSCRICAO, AGORA);
    const expirado = new Date(registro.expiraEm);
    const revogado = revogarToken(registro, AGORA);
    const forjado = `${registro.seletor}.${"00".repeat(BYTES_VERIFICADOR)}`;

    const casos = [
      avaliarAcesso(null, valor, AGORA),
      avaliarAcesso(registro, forjado, AGORA),
      avaliarAcesso(registro, valor, expirado),
      avaliarAcesso(revogado, valor, AGORA),
    ];
    expect(casos.every((c) => !c.autorizado)).toBe(true);

    // o que sai para fora é construído sem parâmetro nenhum: não existe caminho
    // pelo qual o motivo influencie a resposta
    expect(respostaAcessoNegado.length).toBe(0);
    const respostas = casos.map(() => JSON.stringify(respostaAcessoNegado()));
    expect(new Set(respostas).size).toBe(1);
    expect(respostaAcessoNegado().status).toBe(404);
  });

  it("o corpo da resposta não dá pista de motivo nem de existência", () => {
    const corpo = JSON.stringify(respostaAcessoNegado().corpo).toLowerCase();
    for (const pista of ["revogad", "inexistente", "inválido", "seletor", "token"]) {
      expect(corpo).not.toContain(pista);
    }
  });
});

describe("comparação em tempo constante", () => {
  // Assertiva estrutural: tempo medido em teste é métrica ruidosa e produz
  // suíte instável. O que dá para garantir de forma determinística é que a
  // comparação do segredo passa por timingSafeEqual e nunca por === de string.
  const fonte = readFileSync(new URL("./token.ts", import.meta.url), "utf-8");

  it("usa timingSafeEqual para comparar o hash do verificador", () => {
    expect(fonte).toContain("timingSafeEqual");
  });

  it("não compara hash de verificador com === nem com !==", () => {
    expect(fonte).not.toMatch(/hashVerificador\s*(===|!==|==|!=)/);
    expect(fonte).not.toMatch(/digest\w*\s*(===|!==)\s*digest/i);
  });
});
