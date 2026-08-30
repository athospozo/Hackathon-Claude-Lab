import { describe, expect, it } from "vitest";
import { FILA } from "./dados";
import { montarRaioX } from "./raioX";
import {
  derivadosDeContato,
  estaEmJanelaDeContato,
  historicoDeContato,
} from "./contato";

const INSCRICAO = FILA[0]?.inscricaoId ?? "";

describe("raio-X (D-10) — minimização aplicada na montagem do payload", () => {
  it("perfil de unidade NÃO recebe itens da pontuação nem texto de justificativa no payload", () => {
    const resultado = montarRaioX(INSCRICAO, "UNIDADE_SECRETARIA");
    expect(resultado).not.toBeNull();
    if (!resultado) return;
    const json = JSON.stringify(resultado.raioX);
    expect(resultado.raioX).not.toHaveProperty("itensPontuacao");
    expect(resultado.raioX).not.toHaveProperty("justificativaTexto");
    expect(json).not.toContain("itensPontuacao");
    expect(json).not.toContain("pergId");
    // ... mas recebe o que precisa para agir:
    expect(resultado.raioX.pontuacaoTotal).toBeDefined();
    expect(resultado.raioX.posicaoNaFila).toBeDefined();
    expect(resultado.raioX.contatos).toBeDefined();
    expect(resultado.raioX.justificativaCategoria).not.toBeUndefined();
  });

  it("perfil SRE recebe os itens (o acesso seria auditado por D-15)", () => {
    const resultado = montarRaioX(INSCRICAO, "SRE_GESTOR");
    expect(resultado?.raioX.itensPontuacao).toBeDefined();
  });

  it("inscrição inexistente devolve null — o chamador responde 404 genérico", () => {
    expect(montarRaioX("nao-existe", "SRE_GESTOR")).toBeNull();
  });

  it("é determinístico: mesma inscrição e perfil → mesmo payload", () => {
    expect(montarRaioX(INSCRICAO, "UNIDADE_GESTOR")).toEqual(
      montarRaioX(INSCRICAO, "UNIDADE_GESTOR"),
    );
  });

  it("todo raio-X carrega o aviso de dados anonimizados e o carimbo 🟡 D-5", () => {
    const resultado = montarRaioX(INSCRICAO, "UNIDADE_GESTOR");
    expect(resultado?.avisos.some((a) => a.includes("anonimizados"))).toBe(true);
    expect(resultado?.avisos.some((a) => a.includes("D-5"))).toBe(true);
  });

  it("telefones aparecem SEMPRE mascarados no payload", () => {
    const resultado = montarRaioX(INSCRICAO, "SRE_GESTOR");
    if (!resultado) return;
    const json = JSON.stringify(resultado.raioX);
    // padrão de máscara: 4 dígitos + **** + 4 dígitos; nunca 10+ dígitos corridos
    expect(json).not.toMatch(/\d{10,}/);
  });
});

describe("janela de contato (A-09) — relógio injetado, América/São Paulo", () => {
  const janelas = [{ diaSemana: 2, horaInicio: "09:00", horaFim: "12:00" }];

  it("dentro da janela → true; fora → false", () => {
    expect(estaEmJanelaDeContato(2, "10:30", janelas)).toBe(true);
    expect(estaEmJanelaDeContato(2, "12:00", janelas)).toBe(false); // fim exclusivo
    expect(estaEmJanelaDeContato(3, "10:30", janelas)).toBe(false);
  });

  it("sem janela declarada → null ('sem preferência'), nunca janela inventada", () => {
    expect(estaEmJanelaDeContato(2, "10:30", [])).toBeNull();
  });
});

describe("histórico de contato (D-11) — determinístico e sem PII", () => {
  it("mesma inscrição → mesma timeline, ordenada do mais recente", () => {
    const a = historicoDeContato(INSCRICAO, "208601");
    const b = historicoDeContato(INSCRICAO, "208601");
    expect(a).toEqual(b);
    for (let i = 1; i < a.length; i++) {
      expect(a[i]!.quando <= a[i - 1]!.quando).toBe(true);
    }
  });

  it("observação é sempre opcional (null) — obrigatório mata o histórico", () => {
    for (const registro of historicoDeContato(INSCRICAO, "208601")) {
      expect(registro.observacao).toBeNull();
    }
  });

  it("tentativasSemSucesso zera ao primeiro contato bem-sucedido", () => {
    const derivados = derivadosDeContato([
      {
        inscricaoId: "x", unidadeId: null, quando: "2026-01-20T10:00:00.000Z",
        canal: "LIGACAO", direcao: "SAIDA", autor: { tipo: "UNIDADE", id: "s1" },
        desfecho: "NAO_ATENDEU", observacao: null, proximoPasso: null, proximaTentativaEm: null,
      },
      {
        inscricaoId: "x", unidadeId: null, quando: "2026-01-21T10:00:00.000Z",
        canal: "LIGACAO", direcao: "SAIDA", autor: { tipo: "UNIDADE", id: "s1" },
        desfecho: "FALOU_COM_RESPONSAVEL", observacao: null, proximoPasso: null, proximaTentativaEm: null,
      },
      {
        inscricaoId: "x", unidadeId: null, quando: "2026-01-22T10:00:00.000Z",
        canal: "LIGACAO", direcao: "SAIDA", autor: { tipo: "UNIDADE", id: "s1" },
        desfecho: "NAO_ATENDEU", observacao: null, proximoPasso: null, proximaTentativaEm: null,
      },
    ]);
    expect(derivados.tentativasSemSucesso).toBe(1); // zerou no meio, recomeçou
    expect(derivados.escaladaParaSre).toBe(false);
  });

  it("3+ tentativas sem sucesso → escalada para a SRE", () => {
    const base = {
      inscricaoId: "x", unidadeId: null, canal: "LIGACAO" as const, direcao: "SAIDA" as const,
      autor: { tipo: "UNIDADE" as const, id: "s1" }, desfecho: "NAO_ATENDEU" as const,
      observacao: null, proximoPasso: null, proximaTentativaEm: null,
    };
    const derivados = derivadosDeContato([
      { ...base, quando: "2026-01-20T10:00:00.000Z" },
      { ...base, quando: "2026-01-21T10:00:00.000Z" },
      { ...base, quando: "2026-01-22T10:00:00.000Z" },
    ]);
    expect(derivados.escaladaParaSre).toBe(true);
  });

  it("nunca contatado é sinalizado, não escondido", () => {
    expect(derivadosDeContato([]).nuncaContatado).toBe(true);
  });
});
