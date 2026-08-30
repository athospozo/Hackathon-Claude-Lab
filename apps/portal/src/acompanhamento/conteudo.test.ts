// C-04 — Trilha de acessibilidade e conteúdo.
//
// Dois contratos que este teste transforma em código:
// 1. docs/conteudo-responsavel.md é a fonte única e está sincronizado com o
//    código — todo texto do portal aparece lá, verbatim.
// 2. Nenhum texto ao responsável promete vaga nem usa jargão administrativo.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { confirmacaoAlteracao, montarFormulario, type CampoEditavelNome } from "./autoatendimento.js";
import { TEXTOS } from "./textos.js";

const DOC = readFileSync(new URL("../../../../docs/conteudo-responsavel.md", import.meta.url), "utf-8");

function folhasDeTexto(no: unknown): string[] {
  if (typeof no === "string") return [no];
  if (typeof no === "object" && no !== null) return Object.values(no).flatMap(folhasDeTexto);
  return [];
}

const CAMPOS: CampoEditavelNome[] = [
  "telefonePrincipal",
  "emailPrincipal",
  "contatoAdicional",
  "janelasContato",
  "canalPreferido",
];

const formulario = montarFormulario(null, null, [], "WHATSAPP");

// Tudo que a família pode ler, estático e com variável de exemplo.
const TODOS_OS_TEXTOS: string[] = [
  ...folhasDeTexto(TEXTOS),
  TEXTOS.posicaoConhecida(3, 10),
  TEXTOS.faixaTexto(60, 80),
  TEXTOS.turma("Berçário", "integral"),
  TEXTOS.prazo.convocado("EM Madrid", "05/03/2026"),
  TEXTOS.prazo.expirado("EM Madrid", "05/03/2026"),
  TEXTOS.rotulos.opcao(1),
  formulario.titulo,
  formulario.aviso,
  ...formulario.campos.flatMap((c) => [c.rotulo, c.ajuda, ...c.subcampos.map((s) => s.rotulo)]),
  ...CAMPOS.flatMap((c) => {
    const conf = confirmacaoAlteracao(c);
    return [conf.titulo, conf.mensagem];
  }),
];

describe("docs/conteudo-responsavel.md é a fonte única, versionada", () => {
  it("todo texto do portal aparece no documento, verbatim", () => {
    const faltando = folhasDeTexto(TEXTOS).filter((t) => !DOC.includes(t));
    expect(faltando).toEqual([]);
  });

  it("os textos do autoatendimento também estão no documento", () => {
    const doForm = [formulario.titulo, formulario.aviso, ...formulario.campos.map((c) => c.ajuda)];
    const faltando = doForm.filter((t) => !DOC.includes(t));
    expect(faltando).toEqual([]);
  });

  it("o documento declara que é gerado e como regenerar", () => {
    expect(DOC).toContain("Gerado por script");
    expect(DOC).toContain("gerarConteudoDoc.ts");
  });
});

describe("leitura simples — sem jargão, sem promessa de vaga", () => {
  const JARGOES = ["deferimento", "indeferido", "classificação prévia", "pleito", "protocolo"];
  const PROMESSAS = ["sua vaga", "vaga garantida", "você será chamado", "reservada", "assegurada"];

  it.each(JARGOES)("nenhum texto usa o jargão '%s'", (jargao) => {
    const ocorrencias = TODOS_OS_TEXTOS.filter((t) => t.toLowerCase().includes(jargao));
    expect(ocorrencias).toEqual([]);
  });

  it.each(PROMESSAS)("nenhum texto contém a promessa '%s'", (promessa) => {
    const ocorrencias = TODOS_OS_TEXTOS.filter((t) => t.toLowerCase().includes(promessa));
    expect(ocorrencias).toEqual([]);
  });

  it("o aviso explícito de que estar na fila não garante vaga existe", () => {
    expect(TEXTOS.avisoSemPromessa.toLowerCase()).toContain("não garante vaga");
  });
});
