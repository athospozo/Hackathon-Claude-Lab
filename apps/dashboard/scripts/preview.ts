// Prévia visual do dashboard macro (C-11) para inspeção e pitch.
// Não é teste — o aceite numérico é a suíte vitest. Gera dist/preview.html a
// partir das fixtures de S0-04 + linhas de StatusDoProcesso sintéticas
// determinísticas (D-04 ainda não existe; o formato é o do contrato).
//
// Visual segue a skill dataviz: paleta categórica validada (2 slots, ambos os
// modos), barras finas com ponta arredondada no lado do dado, rótulos diretos
// em token de texto, legenda para 2 séries, grade recessiva, modo escuro
// selecionado (não invertido), aviso de anonimização no topo.
//
// Uso: pnpm -F @creche/fixtures exec tsx <raiz>/apps/dashboard/scripts/preview.ts

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { CAMINHOS_FIXTURES } from "@creche/fixtures";
import {
  AVISO_ANONIMIZACAO,
  efetividadeWhatsapp,
  efeitoRemanejamento,
  funilMunicipio,
  mapaJustificativas,
  ociosasVersusFila,
  perdaNaConfirmacaoPorCre,
} from "../src/agregacoes.js";
import {
  StatusDoProcesso,
  lerJson,
  type ItemFilaResumo,
  type JustificativaTerritorial,
  type LinhaStatus,
  type UnidadeTerritorio,
} from "../src/entradas.js";

// ── dados ────────────────────────────────────────────────────────────────────

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface UnidadeGeoFixture {
  unidadeId: string;
  cre: number;
  microarea: string | null;
  bairro: string | null;
}

const comGeo = await lerJson<UnidadeGeoFixture[]>(CAMINHOS_FIXTURES.unidadesComGeo);
const semGeo = await lerJson<string[]>(CAMINHOS_FIXTURES.unidadesSemGeo);
const fila = await lerJson<ItemFilaResumo[]>(CAMINHOS_FIXTURES.filaClassificada);

const unidades: UnidadeTerritorio[] = [
  ...comGeo.map((u) => ({ unidadeId: u.unidadeId, cre: u.cre, microarea: u.microarea, bairro: u.bairro, temGeo: true })),
  ...semGeo.map((unidadeId) => ({ unidadeId, cre: 99, microarea: null, bairro: null, temGeo: false })),
];

// StatusDoProcesso sintético determinístico por unidade — forma do contrato
const linhasStatus: LinhaStatus[] = unidades.map((u) => {
  const h = hash(u.unidadeId);
  const vagasTotais = 20 + (h % 40);
  const matriculados = Math.floor(vagasTotais * (0.5 + ((h >>> 3) % 30) / 100));
  const alocados = (h >>> 7) % 6;
  return StatusDoProcesso.parse({
    escopo: { tipo: "UNIDADE", id: u.unidadeId },
    ciclo: "2026",
    vagasTotais,
    vagasReservadas: 0,
    matriculados,
    alocadosAguardandoResponsavel: alocados,
    vagasOciosas: Math.max(0, vagasTotais - matriculados - alocados),
    sobrealocacao: 0,
    recusas: (h >>> 11) % 4,
    desistencias: (h >>> 13) % 3,
    naoSomavel: ["desistencias"],
    interpretacaoValidada: false,
    calculadoEm: new Date().toISOString(),
  });
});

interface CamposNovosFixture {
  inscricaoId: string;
  justificativas: Array<{ ordemOpcao: number; motivo: string }>;
}
interface InscricaoFixture {
  inscricaoId: string;
  opcoes: Array<{ ordemOpcao: number; unidadeId: string }>;
}
const camposNovos = await lerJson<CamposNovosFixture[]>(CAMINHOS_FIXTURES.camposNovos);
const inscricoes = await lerJson<InscricaoFixture[]>(CAMINHOS_FIXTURES.inscricoes2025);
const opcaoPorInscricao = new Map(inscricoes.map((i) => [i.inscricaoId, i.opcoes]));
const territorioPorUnidade = new Map(unidades.map((u) => [u.unidadeId, u]));

const justificativas: JustificativaTerritorial[] = camposNovos.flatMap((c) =>
  c.justificativas.map((j) => {
    const unidadeId = opcaoPorInscricao.get(c.inscricaoId)?.find((o) => o.ordemOpcao === j.ordemOpcao)?.unidadeId;
    const territorio = unidadeId !== undefined ? territorioPorUnidade.get(unidadeId) : undefined;
    return {
      inscricaoId: c.inscricaoId,
      microarea: territorio?.microarea ?? null,
      cre: territorio?.cre ?? 0,
      motivo: j.motivo,
    };
  }),
);

const desistencias = linhasStatus
  .filter((l) => l.desistencias > 0)
  .map((l, i) => ({ inscricaoId: `demo-${i % 12}`, unidadeId: l.escopo.id }));

// ── visões ───────────────────────────────────────────────────────────────────

const funil = funilMunicipio(linhasStatus, fila, desistencias);
const ociosasFila = [...ociosasVersusFila(linhasStatus, unidades, fila)]
  .sort((a, b) => b.naFila + b.vagasOciosas - (a.naFila + a.vagasOciosas))
  .slice(0, 10);
const perdaCre = perdaNaConfirmacaoPorCre(linhasStatus, unidades).filter((l) => l.cre !== 99);
const mapaJust = mapaJustificativas(justificativas).slice(0, 12);
const efetividade = efetividadeWhatsapp({ enviadas: 70000, entregues: 64400, lidas: 41300, matriculasAposMensagem: 9800 });
const remanejamento = efeitoRemanejamento([
  { periodo: "2026-01", remanejados: 0, vagasOciosasAntes: 480, vagasOciosasDepois: 480 },
  { periodo: "2026-02", remanejados: 62, vagasOciosasAntes: 470, vagasOciosasDepois: 401 },
  { periodo: "2026-03", remanejados: 118, vagasOciosasAntes: 395, vagasOciosasDepois: 262 },
]);

// ── render ───────────────────────────────────────────────────────────────────

const esc = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Barra horizontal: baseline reta, ponta do dado arredondada (r=4), fina. */
function barra(x: number, y: number, largura: number, altura: number, cor: string, titulo: string): string {
  const r = Math.min(4, largura);
  const caminho = `M ${x} ${y} h ${Math.max(0, largura - r)} a ${r} ${r} 0 0 1 ${r} ${r} v ${altura - 2 * r} a ${r} ${r} 0 0 1 -${r} ${r} h ${-Math.max(0, largura - r)} z`;
  return `<path d="${caminho}" fill="${cor}"><title>${esc(titulo)}</title></path>`;
}

function graficoOciosasFila(): string {
  const larguraRotulo = 190;
  const larguraPlot = 420;
  const alturaBarra = 14;
  const passoCategoria = 44;
  const maximo = Math.max(...ociosasFila.map((l) => Math.max(l.vagasOciosas, l.naFila)), 1);
  const escala = (v: number): number => (v / maximo) * (larguraPlot - 60);
  const altura = ociosasFila.length * passoCategoria + 8;

  const linhas = ociosasFila
    .map((l, i) => {
      const y = i * passoCategoria + 4;
      const rotulo = l.semMicroarea ? `${l.territorio} ⚑` : l.territorio;
      return `
      <text x="${larguraRotulo - 8}" y="${y + 16}" text-anchor="end" class="rotulo">${esc(rotulo)}</text>
      ${barra(larguraRotulo, y, escala(l.vagasOciosas), alturaBarra, "var(--series-1)", `${l.territorio}: ${l.vagasOciosas} vagas ociosas`)}
      <text x="${larguraRotulo + escala(l.vagasOciosas) + 6}" y="${y + 11}" class="valor">${l.vagasOciosas}</text>
      ${barra(larguraRotulo, y + alturaBarra + 2, escala(l.naFila), alturaBarra, "var(--series-2)", `${l.territorio}: ${l.naFila} na fila`)}
      <text x="${larguraRotulo + escala(l.naFila) + 6}" y="${y + alturaBarra + 13}" class="valor">${l.naFila}</text>`;
    })
    .join("");

  return `
  <figure>
    <figcaption>
      <strong>Vagas ociosas × fila por microárea</strong> — onde o desequilíbrio é estrutural (top 10)
      <span class="legenda"><i style="background:var(--series-1)"></i> vagas ociosas
      <i style="background:var(--series-2)"></i> na fila</span>
    </figcaption>
    <svg viewBox="0 0 ${larguraRotulo + larguraPlot} ${altura}" role="img" aria-label="Vagas ociosas e fila por microárea">
      <line x1="${larguraRotulo}" y1="0" x2="${larguraRotulo}" y2="${altura}" class="eixo"/>
      ${linhas}
    </svg>
    <p class="nota">⚑ = unidades sem microárea, agregadas por CRE (não somem do total) · carimbo 🟡 D-5: interpretação de "situacao" não validada — leia como aproximação</p>
  </figure>`;
}

function graficoPerdaCre(): string {
  const larguraRotulo = 90;
  const larguraPlot = 420;
  const alturaBarra = 16;
  const passo = 26;
  const maximo = Math.max(...perdaCre.map((l) => l.perdaPorCem ?? 0), 1);
  const altura = perdaCre.length * passo + 6;
  const linhas = perdaCre
    .map((l, i) => {
      const y = i * passo + 3;
      const largura = ((l.perdaPorCem ?? 0) / maximo) * (larguraPlot - 70);
      return `
      <text x="${larguraRotulo - 8}" y="${y + 12}" text-anchor="end" class="rotulo">CRE ${l.cre}</text>
      ${barra(larguraRotulo, y, largura, alturaBarra, "var(--seq-450)", `CRE ${l.cre}: ${l.perdaPorCem ?? 0}% de perda na confirmação`)}
      <text x="${larguraRotulo + largura + 6}" y="${y + 12}" class="valor">${l.perdaPorCem ?? 0}%</text>`;
    })
    .join("");
  return `
  <figure>
    <figcaption><strong>Perda na confirmação por CRE</strong> — referência histórica do município: 38,2 % (§4)</figcaption>
    <svg viewBox="0 0 ${larguraRotulo + larguraPlot} ${altura}" role="img" aria-label="Perda na confirmação por CRE">
      <line x1="${larguraRotulo}" y1="0" x2="${larguraRotulo}" y2="${altura}" class="eixo"/>
      ${linhas}
    </svg>
  </figure>`;
}

function medidor(rotulo: string, valor: number | null): string {
  const v = valor ?? 0;
  return `
  <div class="medidor" title="${esc(rotulo)}: ${v} de cada 100">
    <span class="rotulo-medidor">${esc(rotulo)}</span>
    <div class="trilha"><div class="preenchimento" style="width:${v}%"></div></div>
    <span class="valor-medidor">${v}<small>/100</small></span>
  </div>`;
}

function tabelaJustificativas(): string {
  const linhas = mapaJust
    .map(
      (c) => `<tr><td>${esc(c.territorio)}</td><td>${esc(c.motivo)}</td>
      <td class="num">${c.casos === null ? "&lt; 5 (suprimido)" : c.casos}</td></tr>`,
    )
    .join("");
  return `
  <figure>
    <figcaption><strong>Mapa de justificativa da opção</strong> — a demanda segue moradia, trabalho ou fuga de área de risco? (célula &lt; 5 é suprimida; texto livre nunca aparece)</figcaption>
    <table><thead><tr><th>Território</th><th>Motivo</th><th class="num">Casos</th></tr></thead><tbody>${linhas}</tbody></table>
  </figure>`;
}

function tabelaRemanejamento(): string {
  const linhas = remanejamento
    .map((p) => `<tr><td>${esc(p.periodo)}</td><td class="num">${p.remanejados}</td><td class="num">${p.reducaoOciosidade}</td></tr>`)
    .join("");
  return `
  <figure>
    <figcaption><strong>Efeito do remanejamento no tempo</strong> — a intervenção está drenando ociosidade? (série de demonstração)</figcaption>
    <table><thead><tr><th>Período</th><th class="num">Remanejados</th><th class="num">Redução de ociosidade</th></tr></thead><tbody>${linhas}</tbody></table>
  </figure>`;
}

const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dashboard macro da SME — prévia (dados anonimizados)</title>
<style>
  .viz-root {
    color-scheme: light;
    --surface-1: #fcfcfb; --surface-2: #f0efec;
    --text-primary: #0b0b0b; --text-secondary: #52514e;
    --series-1: #2a78d6; --series-2: #eb6834;
    --seq-100: #cde2fb; --seq-450: #2a78d6;
    --borda: #d8d7d3;
  }
  @media (prefers-color-scheme: dark) {
    :root:where(:not([data-theme="light"])) .viz-root {
      color-scheme: dark;
      --surface-1: #1a1a19; --surface-2: #262624;
      --text-primary: #ffffff; --text-secondary: #c3c2b7;
      --series-1: #3987e5; --series-2: #d95926;
      --seq-100: #184f95; --seq-450: #3987e5;
      --borda: #3a3a37;
    }
  }
  body { margin: 0; }
  .viz-root {
    background: var(--surface-1); color: var(--text-primary);
    font-family: system-ui, sans-serif; line-height: 1.45;
    padding: 1.5rem; min-height: 100vh;
  }
  main { max-width: 62rem; margin: 0 auto; }
  h1 { font-size: 1.4rem; margin: 0 0 0.25rem 0; }
  .aviso {
    background: var(--surface-2); color: var(--text-primary);
    border: 1px solid var(--borda); border-radius: 6px;
    padding: 0.6rem 0.9rem; margin: 1rem 0; font-size: 0.95rem;
  }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 0.75rem; margin: 1.25rem 0; }
  .kpi { background: var(--surface-2); border: 1px solid var(--borda); border-radius: 8px; padding: 0.75rem 0.9rem; }
  .kpi .numero { font-size: 2rem; font-weight: 650; display: block; }
  .kpi .nome { color: var(--text-secondary); font-size: 0.85rem; }
  figure { margin: 2rem 0; }
  figcaption { margin-bottom: 0.6rem; }
  figcaption .legenda { margin-left: 1rem; color: var(--text-secondary); font-size: 0.85rem; }
  .legenda i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin: 0 4px 0 10px; }
  svg { width: 100%; height: auto; display: block; }
  svg .rotulo { font: 12px system-ui, sans-serif; fill: var(--text-secondary); }
  svg .valor { font: 11px system-ui, sans-serif; fill: var(--text-primary); }
  svg .eixo { stroke: var(--borda); stroke-width: 1; }
  table { border-collapse: collapse; width: 100%; font-size: 0.9rem; }
  th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--borda); }
  th { color: var(--text-secondary); font-weight: 600; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  .medidores { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 1rem; }
  .medidor .rotulo-medidor { display: block; color: var(--text-secondary); font-size: 0.85rem; margin-bottom: 0.25rem; }
  .trilha { background: var(--seq-100); border-radius: 4px; height: 10px; overflow: hidden; }
  .preenchimento { background: var(--seq-450); height: 100%; border-radius: 0 4px 4px 0; }
  .valor-medidor { font-size: 1.1rem; font-weight: 650; }
  .valor-medidor small { color: var(--text-secondary); font-weight: 400; }
  .nota { color: var(--text-secondary); font-size: 0.8rem; }
</style>
</head>
<body>
<div class="viz-root">
<main>
  <h1>Status do processo — visão de município e território</h1>
  <p class="nota">Prévia da camada C-11 · métricas de vaga ecoadas do formato StatusDoProcesso (D-04) · fixtures S0-04 + valores sintéticos determinísticos</p>
  <p class="aviso" role="note">⚠️ ${esc(AVISO_ANONIMIZACAO)}</p>

  <div class="kpis">
    <div class="kpi"><span class="numero">${funil.naFila.toLocaleString("pt-BR")}</span><span class="nome">na fila</span></div>
    <div class="kpi"><span class="numero">${funil.alocadosAguardando.toLocaleString("pt-BR")}</span><span class="nome">alocados, aguardando responsável</span></div>
    <div class="kpi"><span class="numero">${funil.matriculados.toLocaleString("pt-BR")}</span><span class="nome">matriculados</span></div>
    <div class="kpi"><span class="numero">${funil.recusasDeVaga.toLocaleString("pt-BR")}</span><span class="nome">recusas de vaga</span></div>
    <div class="kpi"><span class="numero">${funil.desistenciasDistintas.toLocaleString("pt-BR")}</span><span class="nome">desistências (inscrições distintas)</span></div>
  </div>

  ${graficoOciosasFila()}
  ${graficoPerdaCre()}

  <figure>
    <figcaption><strong>Efetividade do WhatsApp</strong> — entregue/lido vs. matrícula efetivada (C-08)</figcaption>
    <div class="medidores">
      ${medidor("Entregues por 100 enviadas", efetividade.entreguesPorCem)}
      ${medidor("Lidas por 100 enviadas", efetividade.lidasPorCem)}
      ${medidor("Matrículas por 100 lidas", efetividade.matriculasPorCemLidas)}
    </div>
  </figure>

  ${tabelaJustificativas()}
  ${tabelaRemanejamento()}
</main>
</div>
</body>
</html>`;

const dirSaida = fileURLToPath(new URL("../dist/", import.meta.url));
await mkdir(dirSaida, { recursive: true });
await writeFile(`${dirSaida}preview.html`, html, "utf-8");
process.stdout.write(`prévia do dashboard gerada: ${dirSaida}preview.html\n`);
