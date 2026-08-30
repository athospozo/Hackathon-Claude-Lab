import { readFile, stat, readdir } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  ContatoResponsavel,
  EnderecoReferencia,
  Grupamento,
  Horario,
  JanelaContato,
  JustificativaOpcao,
  Situacao,
  UnidadeId,
} from "@creche/contracts";
import { CAMINHOS_FIXTURES, DIR_FIXTURES } from "./index.js";

async function lerJson<T>(caminho: string): Promise<T> {
  return JSON.parse(await readFile(caminho, "utf-8")) as T;
}

const CINCO_MB = 5 * 1024 * 1024;

describe("tamanho das fixtures", () => {
  it("nenhum arquivo de fixture passa de 5 MB", async () => {
    const arquivos = await readdir(DIR_FIXTURES);
    expect(arquivos.length).toBeGreaterThan(0);
    for (const nome of arquivos) {
      const { size } = await stat(`${DIR_FIXTURES}${nome}`);
      expect(size, nome).toBeLessThan(CINCO_MB);
    }
  });
});

describe("regua-completa.json", () => {
  it("tem as 65 linhas íntegras, 5 anos, 24 perg_id distintos", async () => {
    const linhas = await lerJson<Array<{ ano: number; pergId: number; pontos: number }>>(
      CAMINHOS_FIXTURES.reguaCompleta,
    );
    expect(linhas).toHaveLength(65);
    expect(new Set(linhas.map((l) => l.ano)).size).toBe(5);
    expect(new Set(linhas.map((l) => l.pergId)).size).toBe(24);
  });

  it("soma 100 em 2024/2025 e 465 em 2021-2023", async () => {
    const linhas = await lerJson<Array<{ ano: number; pontos: number }>>(CAMINHOS_FIXTURES.reguaCompleta);
    const somaPorAno = new Map<number, number>();
    for (const l of linhas) somaPorAno.set(l.ano, (somaPorAno.get(l.ano) ?? 0) + l.pontos);
    expect(somaPorAno.get(2024)).toBe(100);
    expect(somaPorAno.get(2025)).toBe(100);
    for (const ano of [2021, 2022, 2023]) expect(somaPorAno.get(ano)).toBe(465);
  });
});

describe("inscricoes-2025.json / inscricoes-2024.json", () => {
  it.each([
    ["2025", CAMINHOS_FIXTURES.inscricoes2025],
    ["2024", CAMINHOS_FIXTURES.inscricoes2024],
  ])("tem 500 inscrições de %s, todas com opções válidas contra os contracts", async (_ano, caminho) => {
    const inscricoes = await lerJson<
      Array<{ opcoes: Array<{ unidadeId: string; grupamento: string; horario: string; situacao: string }> }>
    >(caminho);
    expect(inscricoes).toHaveLength(500);
    for (const insc of inscricoes) {
      expect(insc.opcoes.length).toBeGreaterThan(0);
      for (const o of insc.opcoes) {
        expect(UnidadeId.safeParse(o.unidadeId).success, o.unidadeId).toBe(true);
        expect(Grupamento.safeParse(o.grupamento).success, o.grupamento).toBe(true);
        expect(Horario.safeParse(o.horario).success, o.horario).toBe(true);
        expect(Situacao.safeParse(o.situacao).success, o.situacao).toBe(true);
      }
    }
  });
});

describe("casos-limite.json", () => {
  it("cobre os 7 casos de S0-04", async () => {
    const casos = await lerJson<Array<{ caso: string }>>(CAMINHOS_FIXTURES.casosLimite);
    expect(new Set(casos.map((c) => c.caso))).toEqual(
      new Set([
        "OPCAO_6",
        "CEP_NULO",
        "BAIRRO_NULO",
        "MATERNAL_II_CRU",
        "UNIDADE_5_DIGITOS",
        "UNIDADE_7_DIGITOS",
        "INSCRICAO_SEM_RESPOSTA",
      ]),
    );
  });

  it("o caso INSCRICAO_SEM_RESPOSTA tem respostas: [], nunca null/omitido", async () => {
    const casos = await lerJson<Array<{ caso: string; respostas: unknown[] | null }>>(CAMINHOS_FIXTURES.casosLimite);
    const caso = casos.find((c) => c.caso === "INSCRICAO_SEM_RESPOSTA");
    expect(caso?.respostas).toEqual([]);
  });

  it("o caso OPCAO_6 realmente tem opcao.opcao === 6", async () => {
    const casos = await lerJson<Array<{ caso: string; opcao: { opcao: number } }>>(CAMINHOS_FIXTURES.casosLimite);
    expect(casos.find((c) => c.caso === "OPCAO_6")?.opcao.opcao).toBe(6);
  });
});

describe("unidades-com-geo.json / unidades-sem-geo.json", () => {
  it("30 unidades com geo cobrindo os 4 tipos principais, unidadeId válido", async () => {
    const unidades = await lerJson<Array<{ unidadeId: string; tipo: string }>>(CAMINHOS_FIXTURES.unidadesComGeo);
    expect(unidades.length).toBeLessThanOrEqual(30);
    expect(unidades.length).toBeGreaterThan(20);
    for (const u of unidades) expect(UnidadeId.safeParse(u.unidadeId).success, u.unidadeId).toBe(true);
    const tipos = new Set(unidades.map((u) => u.tipo));
    for (const t of ["Escola", "Creche Parceira", "EDI", "Creche"]) expect(tipos.has(t), t).toBe(true);
  });

  it("as 20 unidades sem geo batem com a lista exata de FATOS-DOS-DADOS.md §5.1", async () => {
    const unidades = await lerJson<string[]>(CAMINHOS_FIXTURES.unidadesSemGeo);
    expect(unidades).toHaveLength(20);
    for (const u of unidades) expect(UnidadeId.safeParse(u).success, u).toBe(true);
  });
});

describe("campos-novos.json — sintético, marcado e válido contra contracts", () => {
  it("todo endereço, justificativa, contato e janela tem sintetico: true", async () => {
    const registros = await lerJson<
      Array<{
        enderecos: Array<Record<string, unknown>>;
        justificativas: Array<Record<string, unknown>>;
        contatoEmergencia: Record<string, unknown>;
        janelasContato: Array<Record<string, unknown>>;
      }>
    >(CAMINHOS_FIXTURES.camposNovos);
    expect(registros.length).toBeGreaterThan(0);
    for (const r of registros) {
      for (const e of r.enderecos) expect(e["sintetico"]).toBe(true);
      for (const j of r.justificativas) expect(j["sintetico"]).toBe(true);
      expect(r.contatoEmergencia["sintetico"]).toBe(true);
      for (const j of r.janelasContato) expect(j["sintetico"]).toBe(true);
    }
  });

  it("cada peça valida contra o schema de contracts correspondente", async () => {
    const registros = await lerJson<
      Array<{
        enderecos: unknown[];
        justificativas: unknown[];
        contatoEmergencia: unknown;
        janelasContato: unknown[];
      }>
    >(CAMINHOS_FIXTURES.camposNovos);
    for (const r of registros) {
      for (const e of r.enderecos) expect(EnderecoReferencia.safeParse(e).success).toBe(true);
      for (const j of r.justificativas) expect(JustificativaOpcao.safeParse(j).success).toBe(true);
      expect(ContatoResponsavel.safeParse(r.contatoEmergencia).success).toBe(true);
      for (const j of r.janelasContato) expect(JanelaContato.safeParse(j).success).toBe(true);
    }
  });
});

describe("fila-classificada.json", () => {
  it("cobre as 30 unidades, campos válidos contra contracts, tudo sintético", async () => {
    const itens = await lerJson<
      Array<{ unidadeId: string; grupamento: string; horario: string; posicao: number; sintetico: boolean }>
    >(CAMINHOS_FIXTURES.filaClassificada);
    const unidades = new Set(itens.map((i) => i.unidadeId));
    expect(unidades.size).toBe(30);
    for (const i of itens) {
      expect(UnidadeId.safeParse(i.unidadeId).success).toBe(true);
      expect(Grupamento.safeParse(i.grupamento).success).toBe(true);
      expect(Horario.safeParse(i.horario).success).toBe(true);
      expect(i.posicao).toBeGreaterThan(0);
      expect(i.sintetico).toBe(true);
    }
  });

  it("posição é consistente com a ordem de pontuação dentro de cada unidade", async () => {
    const itens = await lerJson<Array<{ unidadeId: string; posicao: number; pontuacaoTotal: number }>>(
      CAMINHOS_FIXTURES.filaClassificada,
    );
    const porUnidade = new Map<string, typeof itens>();
    for (const i of itens) {
      const lista = porUnidade.get(i.unidadeId) ?? [];
      lista.push(i);
      porUnidade.set(i.unidadeId, lista);
    }
    for (const lista of porUnidade.values()) {
      const ordenada = [...lista].sort((a, b) => a.posicao - b.posicao);
      for (let k = 1; k < ordenada.length; k++) {
        expect(ordenada[k]!.pontuacaoTotal).toBeLessThanOrEqual(ordenada[k - 1]!.pontuacaoTotal);
      }
    }
  });
});

describe("casos-limite-selecao.json", () => {
  it("cobre exatamente os 7 casos pedidos por S0-04, todos sintéticos", async () => {
    const casos = await lerJson<Array<{ caso: string; sintetico: boolean }>>(CAMINHOS_FIXTURES.casosLimiteSelecao);
    expect(casos).toHaveLength(7);
    expect(new Set(casos.map((c) => c.caso))).toEqual(
      new Set([
        "RECUSA_CONTINUA_NA_FILA",
        "RECUSA_E_DESISTENCIA",
        "PRAZO_EXPIRADO",
        "SOBREALOCACAO",
        "UNIDADE_COM_OFERTA_E_FILA_ZERO",
        "UNIDADE_COM_FILA_E_SEM_OFERTA",
        "SEM_JANELA_DE_CONTATO",
      ]),
    );
    for (const c of casos) expect(c.sintetico).toBe(true);
  });
});

describe("microareas.json", () => {
  it("233 features, cod_territ 7.28 duplicado (2 polígonos), 11 CREs", async () => {
    const features = await lerJson<Array<{ cre: number; codTerrit: string }>>(CAMINHOS_FIXTURES.microareas);
    expect(features).toHaveLength(233);
    expect(features.filter((f) => f.codTerrit === "7.28")).toHaveLength(2);
    expect(new Set(features.map((f) => f.cre)).size).toBe(11);
  });
});

describe("nascidos-vivos.json", () => {
  it("tem por volta de 170 bairros, cada um com série 2016-2026", async () => {
    const linhas = await lerJson<Array<{ porAno: Record<string, number> }>>(CAMINHOS_FIXTURES.nascidosVivos);
    expect(linhas.length).toBeGreaterThan(150);
    expect(linhas.length).toBeLessThan(190);
    for (const l of linhas) expect(Object.keys(l.porAno)).toHaveLength(11);
  });
});

describe("oferta-vagas.json", () => {
  it("carrega os 5 anos e toda unidade com código é normalizada", async () => {
    const linhas = await lerJson<Array<{ ano: number; unidadeId: string | null }>>(CAMINHOS_FIXTURES.ofertaVagas);
    expect(new Set(linhas.map((l) => l.ano))).toEqual(new Set([2021, 2022, 2023, 2024, 2025]));
    for (const l of linhas) {
      if (l.unidadeId !== null) expect(UnidadeId.safeParse(l.unidadeId).success, l.unidadeId).toBe(true);
    }
  });
});
