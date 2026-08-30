// C-02 — Casca de render da página de acompanhamento.
//
// ⚠️ Provisório, e por um motivo declarado: a stack fixada é React/Vite, mas
// `react` não está no `pnpm-lock.yaml` e este ambiente não tem Node nem pnpm
// para regenerar o lock. Então a página sai como HTML servido, gerado a partir
// do mesmo `PainelAcompanhamento` que um componente React vai consumir depois.
// A troca da casca não muda nenhuma regra — as regras estão em `painel.ts`, e
// os testes delas não tocam em DOM.
//
// O que este arquivo garante e o React vai ter de continuar garantindo:
// `lang="pt-BR"`, viewport responsiva, nenhuma largura fixa em px, marcação
// semântica (landmarks e listas de definição), zero controle não-focável.

import { CORES } from "./cores.js";
import type { PainelAcompanhamento } from "./modelo.js";
import { TEXTOS } from "./textos.js";

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Medidas em rem e ch: a página tem de continuar legível em tela de 360 px e
// quando o responsável aumenta a fonte do navegador. Nenhuma largura em px.
const ESTILO = `
  :root { color-scheme: light; }
  body {
    margin: 0;
    padding: 1rem;
    background: ${CORES.fundo};
    color: ${CORES.texto};
    font-family: system-ui, sans-serif;
    font-size: 1rem;
    line-height: 1.5;
  }
  main { max-width: 42rem; margin: 0 auto; }
  h1 { font-size: 1.5rem; }
  h2 { font-size: 1.25rem; margin-top: 2rem; }
  .aviso {
    background: ${CORES.avisoFundo};
    color: ${CORES.avisoFrente};
    padding: 0.75rem;
    border-radius: 0.25rem;
    margin-bottom: 1rem;
  }
  .prazo {
    background: ${CORES.destaqueFundo};
    color: ${CORES.destaqueFrente};
    padding: 1rem;
    border-radius: 0.25rem;
  }
  .opcao {
    border: 1px solid ${CORES.bordaSuave};
    border-radius: 0.25rem;
    padding: 1rem;
    margin-bottom: 1rem;
  }
  dt { font-weight: 600; margin-top: 0.5rem; }
  dd { margin: 0.25rem 0 0 0; }
  ul { padding-left: 1.5rem; }
`;

function renderOpcoes(painel: PainelAcompanhamento): string {
  if (painel.opcoes.length === 0) return "";
  const itens = painel.opcoes
    .map(
      (o) => `
      <li class="opcao">
        <h3>${escaparHtml(TEXTOS.rotulos.opcao(o.ordem))} — ${escaparHtml(o.unidade)}</h3>
        <p>${escaparHtml(o.turma)}</p>
        <dl>
          <dt>${escaparHtml(TEXTOS.rotulos.posicao)}</dt>
          <dd>${escaparHtml(o.posicao.texto)}</dd>
          <dt>${escaparHtml(TEXTOS.rotulos.chance)}</dt>
          <dd>
            <strong>${escaparHtml(o.chance.rotulo)}</strong>
            <p>${escaparHtml(o.chance.faixaTexto)}</p>
            <p>${escaparHtml(o.chance.explicacao)}</p>
          </dd>
        </dl>
      </li>`,
    )
    .join("");
  return `
    <h2>${escaparHtml(TEXTOS.rotulos.opcoes)}</h2>
    <ul>${itens}</ul>`;
}

function renderPrazo(painel: PainelAcompanhamento): string {
  const prazo = painel.prazo;
  if (prazo === null) return "";
  const chamada = prazo.expirado
    ? TEXTOS.prazo.expirado(prazo.unidade, prazo.dataTexto)
    : TEXTOS.prazo.convocado(prazo.unidade, prazo.dataTexto);
  // h2, não h3: o bloco de prazo vem antes da lista de opções, e h1 → h3 é
  // salto de nível — leitor de tela anuncia estrutura quebrada.
  const documentos =
    prazo.documentos.length === 0
      ? ""
      : `<h2>${escaparHtml(TEXTOS.prazo.documentosTitulo)}</h2>
         <ul>${prazo.documentos.map((d) => `<li>${escaparHtml(d)}</li>`).join("")}</ul>`;
  return `<section class="prazo">
      <p>${escaparHtml(chamada)}</p>
      ${documentos}
    </section>`;
}

export function renderizarPagina(painel: PainelAcompanhamento): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escaparHtml(painel.titulo)}</title>
  <style>${ESTILO}</style>
</head>
<body>
  <main>
    <h1>${escaparHtml(painel.titulo)}</h1>
    <p class="aviso" role="note">${escaparHtml(painel.avisoAnonimizacao)}</p>
    <p>${escaparHtml(painel.avisoSemPromessa)}</p>
    ${renderPrazo(painel)}
    ${renderOpcoes(painel)}
    <h2>${escaparHtml(TEXTOS.rotulos.proximosPassos)}</h2>
    <ul>${painel.proximosPassos.map((p) => `<li>${escaparHtml(p)}</li>`).join("")}</ul>
  </main>
</body>
</html>`;
}
