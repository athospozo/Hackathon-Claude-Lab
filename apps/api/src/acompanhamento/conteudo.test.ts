// C-04, lado da API — as mensagens de erro que a família lê estão no
// documento único e seguem as regras de linguagem simples.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MENSAGENS_ERRO, MENSAGEM_CAMPO_PROIBIDO, MENSAGEM_LIMITE_EXCEDIDO } from "./contato.js";
import { MENSAGEM_ACESSO_NEGADO } from "./token.js";

const DOC = readFileSync(new URL("../../../../docs/conteudo-responsavel.md", import.meta.url), "utf-8");

const MENSAGENS_DA_API: string[] = [
  MENSAGEM_ACESSO_NEGADO,
  MENSAGEM_CAMPO_PROIBIDO,
  MENSAGEM_LIMITE_EXCEDIDO,
  ...Object.values(MENSAGENS_ERRO),
];

describe("mensagens da API no documento único (C-04)", () => {
  it("toda mensagem que a família pode receber está em docs/conteudo-responsavel.md", () => {
    const faltando = MENSAGENS_DA_API.filter((m) => !DOC.includes(m));
    expect(faltando).toEqual([]);
  });

  it("nenhuma mensagem usa jargão técnico ou administrativo", () => {
    const proibidos = ["deferimento", "indeferido", "e.164", "regex", "validation", "token", "payload", "protocolo"];
    for (const mensagem of MENSAGENS_DA_API) {
      for (const termo of proibidos) {
        expect(mensagem.toLowerCase(), `"${termo}" em: ${mensagem}`).not.toContain(termo);
      }
    }
  });

  it("nenhuma mensagem promete vaga", () => {
    for (const mensagem of MENSAGENS_DA_API) {
      for (const promessa of ["sua vaga", "vaga garantida", "reservada"]) {
        expect(mensagem.toLowerCase()).not.toContain(promessa);
      }
    }
  });
});
