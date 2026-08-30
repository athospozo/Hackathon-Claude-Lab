import { describe, expect, it } from "vitest";
import { CAMINHOS_FIXTURES } from "@creche/fixtures";
import {
  AVISO_ANONIMIZACAO,
  MINIMO_CELULA,
  coberturaPorBairro,
  efetividadeWhatsapp,
  efeitoRemanejamento,
  exportarCsv,
  filtrarStatus,
  funilMunicipio,
  mapaJustificativas,
  montarCamadasMapa,
  ociosasVersusFila,
  perdaNaConfirmacaoPorCre,
} from "./agregacoes.js";
import {
  StatusDoProcesso,
  lerJson,
  type ItemFilaResumo,
  type JustificativaTerritorial,
  type LinhaStatus,
  type PoligonoMicroarea,
  type UnidadeTerritorio,
} from "./entradas.js";

// ── Fixtures reais de S0-04 ──────────────────────────────────────────────────

interface UnidadeGeoFixture {
  unidadeId: string;
  cre: number;
  microarea: string | null;
  bairro: string | null;
}

async function carregarTerritorio(): Promise<UnidadeTerritorio[]> {
  const comGeo = await lerJson<UnidadeGeoFixture[]>(CAMINHOS_FIXTURES.unidadesComGeo);
  const semGeo = await lerJson<string[]>(CAMINHOS_FIXTURES.unidadesSemGeo);
  return [
    ...comGeo.map((u) => ({
      unidadeId: u.unidadeId,
      cre: u.cre,
      microarea: u.microarea,
      bairro: u.bairro,
      temGeo: true,
    })),
    // as 20 sem geo: sem microárea e sem bairro no cadastro — CRE sintética 99
    ...semGeo.map((unidadeId) => ({ unidadeId, cre: 99, microarea: null, bairro: null, temGeo: false })),
  ];
}

// Linha de status VÁLIDA pelo contrato — a forma exata que D-04 produzirá.
function statusFake(unidadeId: string, valores: Partial<LinhaStatus> = {}): LinhaStatus {
  return StatusDoProcesso.parse({
    escopo: { tipo: "UNIDADE", id: unidadeId },
    ciclo: "2026",
    vagasTotais: 30,
    vagasReservadas: 0,
    matriculados: 20,
    alocadosAguardandoResponsavel: 3,
    vagasOciosas: 7,
    sobrealocacao: 0,
    recusas: 2,
    desistencias: 1,
    naoSomavel: ["desistencias"],
    interpretacaoValidada: false, // 🟡 D-5: padrão honesto até a SME validar
    calculadoEm: "2026-03-02T00:00:00.000Z",
    ...valores,
  });
}

describe("as métricas de vaga vêm de D-04 — o dashboard não recalcula nenhuma", () => {
  it("vagasOciosas na visão é ECO do StatusDoProcesso, não derivação local", async () => {
    const unidades = await carregarTerritorio();
    const alvo = unidades.find((u) => u.microarea !== null && u.temGeo);
    if (alvo === undefined) throw new Error("fixture sem unidade com microárea");
    const linha = statusFake(alvo.unidadeId, { vagasOciosas: 13, vagasTotais: 9, matriculados: 1 });
    // vagasTotais=9 com ociosas=13 é incoerente DE PROPÓSITO: se o dashboard
    // recalculasse (totais - matriculados), sairia 8 — o eco prova que não há
    // segunda definição da métrica aqui
    const visao = ociosasVersusFila([linha], unidades, []);
    expect(visao.find((v) => v.territorio === alvo.microarea)?.vagasOciosas).toBe(13);
  });
});

describe("cada agregação bate com contagem direta sobre a fixture", () => {
  it("fila por microárea = contagem direta de fila-classificada.json", async () => {
    const unidades = await carregarTerritorio();
    const fila = await lerJson<ItemFilaResumo[]>(CAMINHOS_FIXTURES.filaClassificada);
    const visao = ociosasVersusFila([], unidades, fila);

    const somaVisao = visao.reduce((s, v) => s + v.naFila, 0);
    expect(somaVisao).toBe(fila.length); // ninguém some, ninguém dobra

    // contagem direta de uma microárea específica
    const porUnidade = new Map(unidades.map((u) => [u.unidadeId, u]));
    const microareaAlvo = unidades.find((u) => u.microarea !== null)?.microarea ?? "";
    const direta = fila.filter((f) => porUnidade.get(f.unidadeId)?.microarea === microareaAlvo).length;
    expect(visao.find((v) => v.territorio === microareaAlvo)?.naFila).toBe(direta);
  });

  it("funil: matriculados agregados = soma direta das linhas", async () => {
    const unidades = await carregarTerritorio();
    const linhas = unidades.slice(0, 10).map((u, i) => statusFake(u.unidadeId, { matriculados: i }));
    const funil = funilMunicipio(linhas, [], []);
    expect(funil.matriculados).toBe(linhas.reduce((s, l) => s + l.matriculados, 0));
  });
});

describe("filtros combinados não produzem dupla contagem", () => {
  it("a soma das partições por CRE é igual ao total sem filtro", async () => {
    const unidades = await carregarTerritorio();
    const linhas = unidades.map((u) => statusFake(u.unidadeId));
    const cres = [...new Set(unidades.map((u) => u.cre))];
    const somaParticoes = cres.reduce(
      (soma, cre) => soma + filtrarStatus(linhas, unidades, { cre }).length,
      0,
    );
    expect(somaParticoes).toBe(linhas.length);
  });

  it("cre + microárea + ano é interseção, não união", async () => {
    const unidades = await carregarTerritorio();
    const alvo = unidades.find((u) => u.microarea !== null);
    if (alvo === undefined || alvo.microarea === null) throw new Error("sem alvo");
    const linhas = unidades.map((u) => statusFake(u.unidadeId));
    const filtrado = filtrarStatus(linhas, unidades, {
      cre: alvo.cre,
      microarea: alvo.microarea,
      ano: "2026",
    });
    for (const linha of filtrado) {
      const u = unidades.find((x) => x.unidadeId === linha.escopo.id);
      expect(u?.cre).toBe(alvo.cre);
      expect(u?.microarea).toBe(alvo.microarea);
    }
    expect(filtrarStatus(linhas, unidades, { ano: "1999" })).toHaveLength(0);
  });
});

describe("desistência usa contagem distinta de inscrição (naoSomavel, D-04)", () => {
  it("a mesma família desistindo listada em 3 unidades conta 1", () => {
    const funil = funilMunicipio(
      [],
      [],
      [
        { inscricaoId: "insc-1", unidadeId: "A" },
        { inscricaoId: "insc-1", unidadeId: "B" },
        { inscricaoId: "insc-1", unidadeId: "C" },
        { inscricaoId: "insc-2", unidadeId: "A" },
      ],
    );
    expect(funil.desistenciasDistintas).toBe(2); // não 4
  });
});

describe("território incompleto não some do total", () => {
  it("unidade sem microárea aparece agregada por CRE, marcada", async () => {
    const unidades = await carregarTerritorio();
    const semMicroarea = unidades.find((u) => u.microarea === null);
    if (semMicroarea === undefined) throw new Error("fixture sem unidade sem microárea");
    const visao = ociosasVersusFila([statusFake(semMicroarea.unidadeId, { vagasOciosas: 4 })], unidades, []);
    const linha = visao.find((v) => v.semMicroarea);
    expect(linha?.territorio).toContain("sem microárea");
    expect(linha?.vagasOciosas).toBe(4);
  });

  it("unidade sem geo não some do total, só não aparece no mapa", async () => {
    const unidades = await carregarTerritorio();
    const poligonos = await lerJson<PoligonoMicroarea[]>(CAMINHOS_FIXTURES.microareas);
    const camadas = montarCamadasMapa(poligonos, unidades);
    const semGeo = unidades.filter((u) => !u.temGeo);
    expect(semGeo.length).toBe(20); // as 20 reais de FATOS §5.1
    expect(camadas.unidadesForaDoMapa).toHaveLength(20);
    // e nos totais elas continuam:
    const visao = ociosasVersusFila(
      semGeo.map((u) => statusFake(u.unidadeId, { vagasOciosas: 1 })),
      unidades,
      [],
    );
    expect(visao.reduce((s, v) => s + v.vagasOciosas, 0)).toBe(20);
  });

  it("microárea 7.28 tem dois polígonos e é contada UMA vez na agregação", async () => {
    const poligonos = await lerJson<PoligonoMicroarea[]>(CAMINHOS_FIXTURES.microareas);
    const de728 = poligonos.filter((p) => p.codTerrit === "7.28");
    expect(de728.length).toBe(2); // §5.5
    const camadas = montarCamadasMapa(poligonos, []);
    expect(camadas.totalPoligonos).toBe(poligonos.length); // o mapa desenha os dois
    expect(camadas.microareasUnicas.filter((m) => m === "7.28")).toHaveLength(1); // a conta usa um
  });
});

describe("mapa de justificativa — sem texto livre, sem célula < 5 (C-12)", () => {
  const just = (n: number, motivo: string, microarea: string): JustificativaTerritorial[] =>
    Array.from({ length: n }, (_, i) => ({
      inscricaoId: `insc-${motivo}-${i}`,
      microarea,
      cre: 2,
      motivo,
    }));

  it("célula com menos de 5 casos sai suprimida (casos = null)", () => {
    const mapa = mapaJustificativas([...just(7, "TRABALHO", "2.15"), ...just(3, "PERICULOSIDADE", "2.15")]);
    expect(mapa.find((c) => c.motivo === "TRABALHO")?.casos).toBe(7);
    expect(mapa.find((c) => c.motivo === "PERICULOSIDADE")?.casos).toBeNull();
    expect(MINIMO_CELULA).toBe(5);
  });

  it("a visão só carrega motivo do enum — nunca o texto livre da justificativa", async () => {
    interface CamposNovos {
      inscricaoId: string;
      justificativas: Array<{ ordemOpcao: number; motivo: string; texto: string | null }>;
    }
    const campos = await lerJson<CamposNovos[]>(CAMINHOS_FIXTURES.camposNovos);
    const comTexto = campos.flatMap((c) => c.justificativas).filter((j) => j.texto !== null);
    expect(comTexto.length).toBeGreaterThan(0); // a fixture TEM texto livre

    const territoriais: JustificativaTerritorial[] = campos.flatMap((c) =>
      c.justificativas.map((j) => ({
        inscricaoId: c.inscricaoId,
        microarea: "2.15",
        cre: 2,
        motivo: j.motivo, // só o enum atravessa — o texto morre aqui
      })),
    );
    const serializado = JSON.stringify(mapaJustificativas(territoriais));
    for (const j of comTexto) {
      expect(serializado).not.toContain(j.texto ?? "");
    }
  });
});

describe("carimbo 🟡 D-5 e aviso de anonimização", () => {
  it("linha com interpretacaoValidada=false carimba a visão como proxy", async () => {
    const unidades = await carregarTerritorio();
    const alvo = unidades[0];
    if (alvo === undefined) throw new Error("sem unidades");
    const visao = ociosasVersusFila([statusFake(alvo.unidadeId, { interpretacaoValidada: false })], unidades, []);
    expect(visao.some((v) => v.proxyNaoValidado)).toBe(true);
    const funil = funilMunicipio([statusFake(alvo.unidadeId)], [], []);
    expect(funil.proxyNaoValidado).toBe(true);
  });

  it("o aviso de dados anonimizados abre toda exportação", () => {
    const csv = exportarCsv([{ a: 1 }]);
    expect(csv.startsWith(`# ${AVISO_ANONIMIZACAO}`)).toBe(true);
    expect(exportarCsv([]).startsWith("#")).toBe(true);
  });
});

describe("exportar CSV produz os mesmos números da tela", () => {
  it("cada linha e coluna da visão reaparece no CSV, byte a byte", async () => {
    const unidades = await carregarTerritorio();
    const fila = await lerJson<ItemFilaResumo[]>(CAMINHOS_FIXTURES.filaClassificada);
    const visao = ociosasVersusFila(
      unidades.slice(0, 5).map((u) => statusFake(u.unidadeId)),
      unidades,
      fila,
    );
    const csv = exportarCsv(visao as unknown as Array<Record<string, unknown>>);
    const linhas = csv.trim().split("\n").slice(2); // pula aviso + cabeçalho
    expect(linhas).toHaveLength(visao.length);
    for (const [i, linhaVisao] of visao.entries()) {
      const colunas = linhas[i]?.split(";") ?? [];
      expect(colunas[0]).toBe(linhaVisao.territorio);
      expect(Number(colunas[2])).toBe(linhaVisao.vagasOciosas);
      expect(Number(colunas[3])).toBe(linhaVisao.naFila);
    }
  });
});

describe("visões complementares", () => {
  it("cobertura por bairro divide matriculados por nascidos, sem divisão por zero", async () => {
    const unidades = await carregarTerritorio();
    const comBairro = unidades.find((u) => u.bairro !== null);
    if (comBairro === undefined) throw new Error("sem bairro");
    const visao = coberturaPorBairro(
      [statusFake(comBairro.unidadeId, { matriculados: 30 })],
      unidades,
      [{ bairro: comBairro.bairro ?? "", ano: 2025, nascidos: 100 }],
      2025,
    );
    expect(visao.find((v) => v.bairro === comBairro.bairro)?.coberturaPorCem).toBe(30);
    const semDenominador = coberturaPorBairro(
      [statusFake(comBairro.unidadeId)],
      unidades,
      [],
      2025,
    );
    expect(semDenominador[0]?.coberturaPorCem).toBeNull();
  });

  it("perda na confirmação por CRE (§4: a referência histórica é 38,2 %)", async () => {
    const unidades = await carregarTerritorio();
    const alvo = unidades.find((u) => u.temGeo);
    if (alvo === undefined) throw new Error("sem alvo");
    // 13 entraram no funil de confirmação (8 matriculados + 3 aguardando + 2 recusas)
    const visao = perdaNaConfirmacaoPorCre(
      [statusFake(alvo.unidadeId, { matriculados: 8, alocadosAguardandoResponsavel: 3, recusas: 2 })],
      unidades,
    );
    const linha = visao.find((v) => v.cre === alvo.cre);
    expect(linha?.perdaPorCem).toBe(Math.round((5 / 13) * 100));
  });

  it("efetividade do WhatsApp calcula taxas e devolve null sem denominador", () => {
    const e = efetividadeWhatsapp({ enviadas: 200, entregues: 180, lidas: 90, matriculasAposMensagem: 45 });
    expect(e.entreguesPorCem).toBe(90);
    expect(e.lidasPorCem).toBe(45);
    expect(e.matriculasPorCemLidas).toBe(50);
    expect(efetividadeWhatsapp({ enviadas: 0, entregues: 0, lidas: 0, matriculasAposMensagem: 0 }).entreguesPorCem).toBeNull();
  });

  it("efeito do remanejamento mostra a redução de ociosidade por período", () => {
    const serie = efeitoRemanejamento([
      { periodo: "2026-01", remanejados: 12, vagasOciosasAntes: 40, vagasOciosasDepois: 25 },
    ]);
    expect(serie[0]?.reducaoOciosidade).toBe(15);
  });
});
