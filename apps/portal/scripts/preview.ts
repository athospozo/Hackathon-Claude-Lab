// Gera uma prévia estática da página /acompanhar/:token para inspeção visual.
// Não é teste — os testes são a suíte vitest. Isto existe para pitch e revisão
// de conteúdo: abre no navegador o mesmo HTML que a casca de render produz,
// alimentado pelas fixtures determinísticas de S0-04.
//
// Uso: pnpm -F @creche/fixtures exec tsx apps/portal/scripts/preview.ts
// Saída: apps/portal/dist/preview.html (dist/ é gitignored)

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { criarFonteDeFixtures } from "../src/acompanhamento/fakes.js";
import { montarFormulario } from "../src/acompanhamento/autoatendimento.js";
import { montarPainel } from "../src/acompanhamento/painel.js";
import { renderizarPagina } from "../src/acompanhamento/render.js";

const AGORA = new Date();

const fonte = await criarFonteDeFixtures();

// Procura uma inscrição de fixture que tenha posição na fila, para a prévia
// mostrar posição + chance de verdade, não só "ainda não calculada".
const comFila =
  fonte.inscricoesDisponiveis
    .map((id) => fonte.entradaPara(id, AGORA))
    .find((e) => e !== null && e.opcoes.some((o) => o.posicaoNaFila !== null)) ??
  fonte.entradaPara(fonte.inscricoesDisponiveis[0] ?? "", AGORA);

if (comFila === null || comFila === undefined) throw new Error("nenhuma inscrição nas fixtures");

// Convocação de demonstração para exibir o bloco de prazo (a trilha D, dona
// do evento real, ainda não emite candidato.admitido).
const entrada = {
  ...comFila,
  convocacao: {
    unidadeId: comFila.opcoes[0]?.unidadeId ?? "209008",
    prazoMatriculaAte: new Date(AGORA.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    documentos: ["Certidão de nascimento da criança", "Comprovante de residência", "Documento do responsável"],
  },
};

const painel = montarPainel(entrada, AGORA);
const formulario = montarFormulario(
  {
    tipo: "PRINCIPAL",
    nome: null,
    parentesco: null,
    telefone: "+5521988887777",
    email: "responsavel@exemplo.com",
    aceitaWhatsapp: true,
    verificadoEm: AGORA.toISOString(),
  },
  null,
  [{ diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" }],
  "WHATSAPP",
);

const html = renderizarPagina(painel, formulario);
const dirSaida = fileURLToPath(new URL("../dist/", import.meta.url));
await mkdir(dirSaida, { recursive: true });
const caminho = `${dirSaida}preview.html`;
await writeFile(caminho, html, "utf-8");
process.stdout.write(`prévia gerada (inscrição ${entrada.inscricaoId}): ${caminho}
`);
