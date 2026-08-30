import { describe, expect, it } from "vitest";
import { PARES_USADOS, razaoDeContraste } from "./cores.js";
import type { EntradaPainel, OpcaoEscolhida } from "./modelo.js";
import { montarPainel } from "./painel.js";
import { escaparHtml, renderizarPagina } from "./render.js";

const AGORA = new Date("2026-03-02T14:00:00.000Z");

const OPCAO: OpcaoEscolhida = {
  ordemOpcao: 1,
  unidadeId: "209008",
  nomeUnidade: "Escola Municipal Madrid",
  grupamento: "BERCARIO",
  horario: "PARCIAL",
  posicaoNaFila: { posicao: 3, total: 10 },
  probabilidade: {
    p: 0.7,
    ic80: [0.6, 0.8],
    faixa: "ALTA",
    amostra: 42,
    baseadoEm: "HISTORICO",
    distanciaKm: null,
    enderecoMaisProximoId: null,
    explicacao: "Estimativa baseada nos anos anteriores nesta creche.",
    calculadoEm: "2026-03-01T00:00:00.000Z",
  },
};

const ENTRADA: EntradaPainel = {
  inscricaoId: "insc-1",
  ano: 2025,
  opcoes: [OPCAO],
  convocacao: {
    unidadeId: "209008",
    prazoMatriculaAte: "2026-03-05T12:00:00.000Z",
    documentos: ["Certidão de nascimento"],
  },
  matriculaEfetivada: false,
};

const HTML = renderizarPagina(montarPainel(ENTRADA, AGORA));

describe("acessibilidade da página", () => {
  it("declara o idioma como pt-BR", () => {
    expect(HTML).toContain('<html lang="pt-BR">');
  });

  it("declara viewport responsiva", () => {
    expect(HTML).toContain('name="viewport"');
    expect(HTML).toContain("width=device-width");
  });

  it("tem um único h1 e hierarquia de títulos sem salto", () => {
    expect(HTML.match(/<h1[ >]/g)?.length).toBe(1);
    // h3 só aparece dentro de seções que têm h2 antes
    const primeiroH2 = HTML.indexOf("<h2");
    const primeiroH3 = HTML.indexOf("<h3");
    expect(primeiroH2).toBeGreaterThan(-1);
    if (primeiroH3 > -1) expect(primeiroH3).toBeGreaterThan(primeiroH2);
  });

  it("usa landmark main e marcação semântica, não div solta", () => {
    expect(HTML).toContain("<main>");
    expect(HTML).toContain("<dl>");
    expect(HTML).toContain("<dt>");
  });

  it("não tem controle inacessível por teclado", () => {
    // sem handler inline, sem role=button em elemento não focável, sem tirar
    // elemento da ordem de tabulação. O `\s` no início é necessário: sem ele
    // o padrão casa com `content=` ("ontent=") e o teste passa a mentir.
    expect(HTML).not.toMatch(/\son[a-z]+=/i);
    expect(HTML).not.toContain('role="button"');
    expect(HTML).not.toContain('tabindex="-1"');
    expect(HTML).not.toMatch(/tabindex="[1-9]/);
  });

  it("todo par de cores usado passa AA (≥ 4,5:1)", () => {
    for (const par of PARES_USADOS) {
      const razao = razaoDeContraste(par.frente, par.fundo);
      expect(razao, `contraste insuficiente em ${par.onde}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("a fórmula de contraste está calibrada nos extremos conhecidos", () => {
    expect(razaoDeContraste("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(razaoDeContraste("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("legível em tela de 360 px", () => {
  it("não fixa largura em px em nenhum lugar", () => {
    expect(HTML).not.toMatch(/width:\s*\d+px/);
    expect(HTML).not.toMatch(/min-width:\s*\d+px/);
  });

  it("limita a largura de leitura em unidade relativa", () => {
    expect(HTML).toMatch(/max-width:\s*[\d.]+rem/);
  });

  it("não reduz o corpo do texto abaixo de 1rem", () => {
    const tamanhos = [...HTML.matchAll(/font-size:\s*([\d.]+)rem/g)].map((m) => Number(m[1]));
    expect(tamanhos.length).toBeGreaterThan(0);
    for (const t of tamanhos) expect(t).toBeGreaterThanOrEqual(1);
  });

  it("não usa tabela de layout", () => {
    expect(HTML).not.toContain("<table");
  });
});

describe("conteúdo obrigatório na tela", () => {
  it("o aviso de dados anonimizados aparece no HTML", () => {
    expect(HTML).toContain("anonimizados");
    expect(HTML).toContain("não representam a situação real");
  });

  it("a chance aparece com rótulo, faixa e explicação, sem número seco", () => {
    expect(HTML).toContain("Chance alta");
    expect(HTML).toContain("entre 60 e 80 de cada 100");
    expect(HTML).toContain("Estimativa baseada nos anos anteriores");
    // "%" pode existir no CSS (largura de input, por exemplo) — a regra é sobre
    // o que a família lê, então a checagem é só no <body>, não no documento inteiro.
    const corpo = HTML.slice(HTML.indexOf("<body>"));
    expect(corpo).not.toContain("%");
  });

  it("o prazo e os documentos aparecem quando há convocação", () => {
    expect(HTML).toContain("05/03/2026");
    expect(HTML).toContain("Certidão de nascimento");
  });

  it("a posição na fila aparece com posição e total", () => {
    expect(HTML).toContain("posição 3 de 10");
  });
});

describe("escape de HTML", () => {
  it("escapa os cinco caracteres perigosos", () => {
    expect(escaparHtml(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;",
    );
  });

  it("nome de unidade com HTML não injeta tag na página", () => {
    const perigosa: EntradaPainel = {
      ...ENTRADA,
      opcoes: [{ ...OPCAO, nomeUnidade: `<img src=x onerror="alert(1)">` }],
    };
    const html = renderizarPagina(montarPainel(perigosa, AGORA));
    // A string "onerror=" continua no documento — como texto. O que importa é
    // que não existe tag: sem `<`, o navegador não tem atributo para executar.
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html).toContain("onerror=&quot;");
  });
});
