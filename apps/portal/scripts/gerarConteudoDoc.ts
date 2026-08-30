// C-04 — Gera docs/conteudo-responsavel.md a partir das fontes.
//
// O documento é derivado do código, nunca editado à mão: cópia manual
// dessincroniza no primeiro ajuste de texto, e aí o documento "oficial" mente.
// Os testes de conteúdo (portal e api) verificam que todo texto em código está
// no documento — se alguém mudar um texto e esquecer de regenerar, a suíte
// fica vermelha.
//
// Uso: pnpm -F @creche/fixtures exec tsx <raiz>/apps/portal/scripts/gerarConteudoDoc.ts
//
// Import relativo cruzando apps (api ↔ portal) é aceitável AQUI e só aqui:
// isto é um gerador de documentação, não código de produto — nenhum bundle
// nem pacote depende deste arquivo.

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { TEXTOS } from "../src/acompanhamento/textos.js";
import { confirmacaoAlteracao, montarFormulario, type CampoEditavelNome } from "../src/acompanhamento/autoatendimento.js";
import {
  MENSAGENS_ERRO,
  MENSAGEM_CAMPO_PROIBIDO,
  MENSAGEM_LIMITE_EXCEDIDO,
} from "../../api/src/acompanhamento/contato.js";
import { MENSAGEM_ACESSO_NEGADO } from "../../api/src/acompanhamento/token.js";

function colherFolhas(no: unknown, caminho: string[] = []): Array<{ caminho: string; texto: string }> {
  if (typeof no === "string") return [{ caminho: caminho.join("."), texto: no }];
  if (typeof no === "function") {
    return []; // funções-template aparecem na seção de exemplos, com placeholder
  }
  if (typeof no === "object" && no !== null) {
    return Object.entries(no).flatMap(([chave, valor]) => colherFolhas(valor, [...caminho, chave]));
  }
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

const linhas: string[] = [
  "# Conteúdo ao responsável — fonte única (C-04)",
  "",
  "> **Gerado por script — não edite à mão.** Fonte: `apps/portal/src/acompanhamento/textos.ts`,",
  "> `autoatendimento.ts` e `apps/api/src/acompanhamento/{contato,token}.ts`.",
  "> Regenerar: `pnpm -F @creche/fixtures exec tsx apps/portal/scripts/gerarConteudoDoc.ts`",
  "> Os testes de conteúdo falham se este arquivo dessincronizar do código.",
  "",
  "## Regras de escrita (valem para todo texto novo)",
  "",
  "1. **Nenhum texto promete vaga.** Nem \"sua vaga\", nem \"você será chamado\", nem \"reservada\".",
  "2. **Sem jargão administrativo:** \"deferimento\", \"indeferido\", \"classificação prévia\", \"pleito\", \"protocolo\" não entram.",
  "3. **Chance em frequência natural** (\"entre X e Y de cada 100 famílias\"), nunca porcentagem seca.",
  "4. Erros técnicos nunca chegam crus: cada validação tem mensagem própria em linguagem simples.",
  "",
  "## Portal — página de acompanhamento",
  "",
];

for (const { caminho, texto } of colherFolhas(TEXTOS)) {
  linhas.push(`- **\`${caminho}\`** — ${texto}`);
}

linhas.push(
  "",
  "### Textos com variável (exemplos)",
  "",
  `- **\`posicaoConhecida(3, 10)\`** — ${TEXTOS.posicaoConhecida(3, 10)}`,
  `- **\`faixaTexto(60, 80)\`** — ${TEXTOS.faixaTexto(60, 80)}`,
  `- **\`turma("Berçário", "integral")\`** — ${TEXTOS.turma("Berçário", "integral")}`,
  `- **\`prazo.convocado("EM Madrid", "05/03/2026")\`** — ${TEXTOS.prazo.convocado("EM Madrid", "05/03/2026")}`,
  `- **\`prazo.expirado("EM Madrid", "05/03/2026")\`** — ${TEXTOS.prazo.expirado("EM Madrid", "05/03/2026")}`,
  `- **\`rotulos.opcao(1)\`** — ${TEXTOS.rotulos.opcao(1)}`,
  "",
  "## Portal — autoatendimento de contato (C-14)",
  "",
  `- **título** — ${formulario.titulo}`,
  `- **aviso** — ${formulario.aviso}`,
  "",
);

for (const campo of formulario.campos) {
  linhas.push(`- **campo \`${campo.nome}\`** — rótulo: ${campo.rotulo}`);
  linhas.push(`  - ajuda: ${campo.ajuda}`);
  for (const sub of campo.subcampos) {
    if (sub.rotulo !== campo.rotulo) linhas.push(`  - subcampo: ${sub.rotulo}`);
  }
}

linhas.push("", "### Confirmações de alteração", "");
for (const campo of CAMPOS) {
  const c = confirmacaoAlteracao(campo);
  linhas.push(`- **\`${campo}\`** — ${c.titulo}: ${c.mensagem}`);
}

linhas.push(
  "",
  "## API — mensagens que chegam ao responsável",
  "",
  `- **acesso negado (404 genérico, C-01)** — ${MENSAGEM_ACESSO_NEGADO}`,
  `- **campo proibido (403, C-14)** — ${MENSAGEM_CAMPO_PROIBIDO}`,
  `- **muitas alterações (429, C-14)** — ${MENSAGEM_LIMITE_EXCEDIDO}`,
  "",
);

for (const [chave, texto] of Object.entries(MENSAGENS_ERRO)) {
  linhas.push(`- **erro \`${chave}\`** — ${texto}`);
}

linhas.push("");

const dirDocs = fileURLToPath(new URL("../../../docs/", import.meta.url));
await mkdir(dirDocs, { recursive: true });
await writeFile(`${dirDocs}conteudo-responsavel.md`, linhas.join("\n"), "utf-8");
process.stdout.write(`gerado: ${dirDocs}conteudo-responsavel.md
`);
