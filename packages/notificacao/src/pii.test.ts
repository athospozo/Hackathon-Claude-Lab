import { describe, expect, it } from "vitest";
import { FalhaProvedor } from "./provedor.js";
import { criarLogSeguro, mascararTexto, mascararValor, sanitizarUrlParaLog } from "./pii.js";

const TELEFONE = "+5521988887777";
const CEP = "23930012";
const TOKEN = `${"ab".repeat(16)}.${"cd".repeat(32)}`;

function capturarLog(): { linhas: string[]; log: ReturnType<typeof criarLogSeguro> } {
  const linhas: string[] = [];
  return { linhas, log: criarLogSeguro((l) => linhas.push(l)) };
}

describe("pii: telefone, CEP, nome, token e aluno_anon nunca aparecem em log, em nenhum nível", () => {
  it("mascara nos dois níveis (info e erro), em objeto aninhado e em string solta", () => {
    const { linhas, log } = capturarLog();
    const dados = {
      inscricaoId: "insc-1",
      contato: { nome: "Maria da Silva", telefone: TELEFONE, email: "maria@exemplo.com" },
      endereco: { cep: CEP, rua: "Rua Maxwell 8" },
      aluno_anon: "aluno_anon_12345",
      detalhe: `retorno cru: ${TELEFONE} cep ${"23930-012"} token ${TOKEN}`,
    };
    log.info("processando", dados);
    log.erro("falhou", dados);

    for (const linha of linhas) {
      expect(linha).not.toContain(TELEFONE);
      expect(linha).not.toContain(CEP);
      expect(linha).not.toContain("23930-012");
      expect(linha).not.toContain("Maria da Silva");
      expect(linha).not.toContain("maria@exemplo.com");
      expect(linha).not.toContain(TOKEN);
      expect(linha).not.toContain("aluno_anon_12345");
      expect(linha).toContain("insc-1"); // o identificador operacional sobrevive
    }
    expect(linhas).toHaveLength(2);
  });

  it("não existe parâmetro que desligue a máscara", () => {
    const { log } = capturarLog();
    // a API do log seguro tem exatamente info e erro, sem modo raw
    expect(Object.keys(log).sort()).toEqual(["erro", "info"]);
  });
});

describe("pii: mensagem de erro do provedor não vaza o número de destino", () => {
  it("FalhaProvedor de C-05 nunca inclui destino; e a máscara segura o resto", () => {
    const falha = new FalhaProvedor("NUMERO_INVALIDO", false, "código 131026");
    expect(falha.message).not.toContain("+55");

    // segunda cinta: mesmo um erro mal construído é mascarado ao logar
    const { linhas, log } = capturarLog();
    log.erro("provedor falhou", { erro: `unsupported number ${TELEFONE}` });
    expect(linhas[0]).not.toContain(TELEFONE);
  });
});

describe("pii: URL com token não é registrada em log de acesso", () => {
  it("o caminho /acompanhar/<token> sai sanitizado", () => {
    const url = `https://portal.exemplo/acompanhar/${TOKEN}?origem=whatsapp`;
    const sanitizada = sanitizarUrlParaLog(url);
    expect(sanitizada).not.toContain(TOKEN);
    expect(sanitizada).toContain("/acompanhar/[token]");
    expect(sanitizada).toContain("origem=whatsapp"); // o resto da URL sobrevive
  });

  it("mesmo token fora do caminho padrão é mascarado pelo padrão de par hex", () => {
    expect(mascararTexto(`GET /outro?t=${TOKEN}`)).not.toContain(TOKEN);
  });
});

describe("pii: os campos novos também são mascarados", () => {
  it("contato de emergência: nome, parentesco e telefone somem inteiros", () => {
    const mascarado = mascararValor({
      contatoEmergencia: { nome: "João", parentesco: "avô", telefone: TELEFONE },
    }) as { contatoEmergencia: Record<string, string> };
    expect(mascarado.contatoEmergencia.nome).toBe("[oculto]");
    expect(mascarado.contatoEmergencia.parentesco).toBe("[oculto]");
    expect(mascarado.contatoEmergencia.telefone).toBe("[oculto]");
  });

  it("endereços de referência (A-08) e texto livre de PERICULOSIDADE somem", () => {
    const mascarado = mascararValor({
      enderecos: [{ cep: CEP, rua: "Rua X" }],
      justificativas: [{ motivo: "PERICULOSIDADE", texto: "relato sensível da família sobre a área" }],
    }) as { enderecos: string; justificativas: Array<{ motivo: string; texto: string }> };
    expect(mascarado.enderecos).toBe("[oculto]");
    expect(mascarado.justificativas[0]?.texto).toBe("[oculto]");
    expect(mascarado.justificativas[0]?.motivo).toBe("PERICULOSIDADE"); // o enum pode aparecer
  });

  it("observação livre do histórico de contato (D-11) nunca vai para log", () => {
    const { linhas, log } = capturarLog();
    log.info("registro de contato", {
      inscricaoId: "insc-1",
      desfecho: "FALOU_COM_RESPONSAVEL",
      observacao: "a mãe disse que mudou para a casa da sogra",
    });
    expect(linhas[0]).not.toContain("casa da sogra");
    expect(linhas[0]).toContain("FALOU_COM_RESPONSAVEL");
  });
});
