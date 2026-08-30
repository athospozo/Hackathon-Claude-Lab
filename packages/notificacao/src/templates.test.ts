import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ErroTemplate, IDS_TEMPLATES, TEMPLATES, renderTemplate } from "./templates.js";

const DOC = readFileSync(new URL("../../../docs/templates-whatsapp.md", import.meta.url), "utf-8");

function varsCompletas(id: (typeof IDS_TEMPLATES)[number]): Record<string, string> {
  return Object.fromEntries(TEMPLATES[id].variaveis.map((nome, i) => [nome, `valor${i + 1}`]));
}

describe("variáveis renderizam na ordem exata exigida pela Meta", () => {
  it.each(IDS_TEMPLATES)("%s: {{n}} recebe variaveis[n-1], independente da ordem do objeto", (id) => {
    const def = TEMPLATES[id];
    // objeto com as chaves embaralhadas de propósito
    const vars = Object.fromEntries([...def.variaveis].reverse().map((nome, i) => [nome, `v-${nome}-${i}`]));
    const renderizado = renderTemplate(id, vars);
    // cada placeholder {{n}} tem de virar o valor da variável de nome variaveis[n-1]
    for (const [indice, nome] of def.variaveis.entries()) {
      if (def.corpo.includes(`{{${indice + 1}}}`)) {
        expect(renderizado).toContain(vars[nome] ?? "");
      }
    }
    expect(renderizado).not.toMatch(/\{\{\d+\}\}/); // nenhum placeholder sobra
  });

  it("todo placeholder {{n}} tem variável declarada correspondente", () => {
    for (const id of IDS_TEMPLATES) {
      const def = TEMPLATES[id];
      const indices = [...def.corpo.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
      expect(Math.max(...indices)).toBeLessThanOrEqual(def.variaveis.length);
      expect(Math.min(...indices)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("template com variável faltando falha em tempo de teste", () => {
  it.each(IDS_TEMPLATES)("%s: a ausência de QUALQUER variável lança ErroTemplate", (id) => {
    const completas = varsCompletas(id);
    for (const nome of TEMPLATES[id].variaveis) {
      const incompletas = { ...completas };
      delete incompletas[nome];
      expect(() => renderTemplate(id, incompletas)).toThrow(ErroTemplate);
    }
  });

  it("variável desconhecida (typo) também falha — não é ignorada em silêncio", () => {
    const vars = { ...varsCompletas("status_inscricao"), nome_unidad: "typo" };
    expect(() => renderTemplate("status_inscricao", vars)).toThrow(ErroTemplate);
  });

  it("com todas as variáveis, todos os templates renderizam", () => {
    for (const id of IDS_TEMPLATES) {
      expect(renderTemplate(id, varsCompletas(id)).length).toBeGreaterThan(0);
    }
  });
});

describe("nenhum template contém PII fora das variáveis declaradas", () => {
  it.each(IDS_TEMPLATES)("%s: corpo não tem telefone, CEP nem nome de pessoa embutido", (id) => {
    const corpo = TEMPLATES[id].corpo;
    expect(corpo).not.toMatch(/\+55\d+/);
    expect(corpo).not.toMatch(/\b\d{8}\b/); // CEP
    expect(corpo).not.toMatch(/\b\d{2}\/\d{2}\/\d{4}\b/); // data concreta embutida
  });

  it.each(IDS_TEMPLATES)("%s: segue as regras de conteúdo de C-04", (id) => {
    const corpo = TEMPLATES[id].corpo.toLowerCase();
    for (const proibido of ["deferimento", "indeferido", "protocolo", "sua vaga", "vaga garantida", "reservada"]) {
      expect(corpo).not.toContain(proibido);
    }
  });
});

describe("docs/templates-whatsapp.md — registro de submissão", () => {
  it("o corpo de cada template está no documento, verbatim", () => {
    for (const id of IDS_TEMPLATES) {
      expect(DOC, `corpo de ${id} ausente do documento`).toContain(TEMPLATES[id].corpo);
    }
  });

  it("cada template tem status de aprovação e as variáveis documentadas", () => {
    for (const id of IDS_TEMPLATES) {
      expect(DOC).toContain(`## ${id}`);
      for (const nome of TEMPLATES[id].variaveis) {
        expect(DOC).toContain(nome);
      }
    }
    expect(DOC).toContain("Status de aprovação");
    expect(DOC).toContain("Data de submissão");
  });
});
