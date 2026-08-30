import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { UnidadeId } from "@creche/contracts";
import { normalizarCodigoUnidade } from "./normalizarCodigoUnidade.js";

// Lista exata de FATOS-DOS-DADOS.md §5.1 (já normalizada): as 20 unidades da
// QueryA (872 códigos) que não têm par no arquivo de geolocalização (1.941
// códigos), mesmo depois de normalizar. Reproduzida também em
// etl/src/fatos.ts (FATOS.unidadesSemGeo) — os dois lados não podem divergir.
// A verificação real desta lista contra os arquivos brutos roda em
// `pnpm --filter etl run verify` ("Join unidade: lista exata das sem geo"),
// não aqui: o pacote geo não pode ler os .csv.gz/.xlsx (regra invíolável #7).
const UNIDADES_SEM_GEO_FATOS = [
  "10046",
  "10051",
  "10052",
  "10072",
  "10079",
  "11010",
  "2020",
  "2062",
  "208806",
  "5002",
  "5009",
  "6018",
  "625613",
  "7046",
  "8015",
  "8017",
  "8022",
  "8024",
  "8026",
  "9038",
];

describe("normalizarCodigoUnidade", () => {
  it("remove zeros à esquerda de código de 7 dígitos", () => {
    expect(normalizarCodigoUnidade("0101601")).toBe("101601");
  });
  it("remove zeros à esquerda de código de 5 dígitos", () => {
    expect(normalizarCodigoUnidade("01004")).toBe("1004");
  });
  it("é idempotente sobre código já normalizado", () => {
    expect(normalizarCodigoUnidade("101601")).toBe("101601");
  });
  it("aceita número (célula numérica do Excel)", () => {
    expect(normalizarCodigoUnidade(101601)).toBe("101601");
  });
  it("produz um valor que valida contra UnidadeId", () => {
    expect(UnidadeId.safeParse(normalizarCodigoUnidade("0101601")).success).toBe(true);
    expect(UnidadeId.safeParse(normalizarCodigoUnidade("01004")).success).toBe(true);
  });

  it("a lista de unidades sem geo é exatamente a de FATOS-DOS-DADOS.md §5.1", () => {
    // Já normalizadas: normalizar de novo não deve mudar nada.
    const renormalizadas = UNIDADES_SEM_GEO_FATOS.map(normalizarCodigoUnidade).sort();
    expect(renormalizadas).toEqual([...UNIDADES_SEM_GEO_FATOS].sort());
    expect(UNIDADES_SEM_GEO_FATOS).toHaveLength(20);
  });

  it("código de 5 dígitos (parceira) e de 7 dígitos (pública) normalizam sem se confundir", () => {
    // '01004' (parceira) e '0101004' não existem simultaneamente nas bases reais,
    // mas a função nunca deve produzir o mesmo valor para strings de tamanho bruto
    // diferente quando o valor numérico também é diferente.
    expect(normalizarCodigoUnidade("01004")).not.toBe(normalizarCodigoUnidade("0101601"));
    expect(normalizarCodigoUnidade("01004")).toBe("1004");
    expect(normalizarCodigoUnidade("0101601")).toBe("101601");
  });

  it("property: normalizar(normalizar(x)) === normalizar(x)", () => {
    fc.assert(
      fc.property(fc.stringMatching(/^0{0,3}[1-9]\d{3,6}$/), (bruto) => {
        const uma = normalizarCodigoUnidade(bruto);
        const duas = normalizarCodigoUnidade(uma);
        expect(duas).toBe(uma);
      }),
    );
  });

  it("property: dois códigos com valor numérico diferente nunca colidem após normalizar", () => {
    fc.assert(
      fc.property(
        fc.tuple(
          fc.stringMatching(/^0{0,3}[1-9]\d{3,6}$/),
          fc.stringMatching(/^0{0,3}[1-9]\d{3,6}$/),
        ),
        ([a, b]) => {
          if (BigInt(a) !== BigInt(b)) {
            expect(normalizarCodigoUnidade(a)).not.toBe(normalizarCodigoUnidade(b));
          }
        },
      ),
    );
  });
});
