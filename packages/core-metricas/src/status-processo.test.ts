import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { StatusDoProcesso } from "@creche/contracts";
import {
  statusDoProcesso,
  type FatosDoCiclo,
  type InfoUnidade,
} from "./status-processo.js";

const AGORA = "2026-02-01T09:00:00.000Z";

const UNIDADES: InfoUnidade[] = [
  { unidadeId: "101601", cre: 1, microarea: "1.1" },
  { unidadeId: "101602", cre: 1, microarea: "1.1" },
  { unidadeId: "208601", cre: 2, microarea: "2.15" },
  { unidadeId: "999999", cre: 2, microarea: null }, // sem microárea (51 casos, §5.6)
];

function fatosBase(parcial?: Partial<FatosDoCiclo>): FatosDoCiclo {
  return {
    ciclo: "2026",
    unidades: UNIDADES,
    ofertas: [
      { unidadeId: "101601", vagasTotais: 20, vagasReservadas: 2 },
      { unidadeId: "101602", vagasTotais: 10, vagasReservadas: 0 },
      { unidadeId: "208601", vagasTotais: 15, vagasReservadas: 1 },
    ],
    opcoes: [
      { inscricaoId: "i1", unidadeId: "101601", estado: "MATRICULADA", prazoVigente: false },
      { inscricaoId: "i2", unidadeId: "101601", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL", prazoVigente: true },
      { inscricaoId: "i3", unidadeId: "101601", estado: "ALOCADA_AGUARDANDO_RESPONSAVEL", prazoVigente: false }, // prazo vencido — NÃO conta
      { inscricaoId: "i4", unidadeId: "101601", estado: "RECUSADA_PELO_RESPONSAVEL", prazoVigente: false },
      { inscricaoId: "i5", unidadeId: "101602", estado: "CLASSIFICADA", prazoVigente: false },
      { inscricaoId: "i6", unidadeId: "208601", estado: "MATRICULADA", prazoVigente: false },
    ],
    inscricoes: [
      { inscricaoId: "i1", estado: "MATRICULADA" },
      { inscricaoId: "i2", estado: "ATIVA" },
      { inscricaoId: "i3", estado: "ATIVA" },
      { inscricaoId: "i4", estado: "ATIVA" },
      { inscricaoId: "i5", estado: "DESISTENCIA" },
      { inscricaoId: "i6", estado: "MATRICULADA" },
    ],
    ...parcial,
  };
}

describe("statusDoProcesso — as 6 métricas canônicas (D-04)", () => {
  it("métricas por unidade batem com contagem direta (teste cruzado obrigatório)", () => {
    const status = statusDoProcesso({ tipo: "UNIDADE", id: "101601" }, fatosBase(), AGORA);
    expect(status.vagasTotais).toBe(20);
    expect(status.vagasReservadas).toBe(2);
    expect(status.matriculados).toBe(1);
    expect(status.alocadosAguardandoResponsavel).toBe(1); // só o prazo VIGENTE
    expect(status.recusas).toBe(1);
    expect(status.vagasOciosas).toBe(20 - 2 - 1 - 1);
    expect(status.sobrealocacao).toBe(0);
  });

  it("o resultado valida contra o schema StatusDoProcesso de @creche/contracts", () => {
    const status = statusDoProcesso({ tipo: "MUNICIPIO", id: "" }, fatosBase(), AGORA);
    expect(StatusDoProcesso.safeParse(status).success).toBe(true);
  });

  it("reserva viva reduz vagasOciosas; prazo expirado devolve a vaga a vagasOciosas", () => {
    const comPrazoVigente = statusDoProcesso({ tipo: "UNIDADE", id: "101601" }, fatosBase(), AGORA);
    const fatosPrazoVencido = fatosBase();
    const opcaoI2 = fatosPrazoVencido.opcoes.find((o) => o.inscricaoId === "i2");
    if (opcaoI2) (opcaoI2 as { prazoVigente: boolean }).prazoVigente = false;
    const semPrazoVigente = statusDoProcesso({ tipo: "UNIDADE", id: "101601" }, fatosPrazoVencido, AGORA);
    expect(semPrazoVigente.vagasOciosas).toBe(comPrazoVigente.vagasOciosas + 1);
  });

  it("overbooking → vagasOciosas 0 e sobrealocacao > 0, nunca ociosas negativas (fixture SOBREALOCACAO)", () => {
    const fatos = fatosBase({
      ofertas: [{ unidadeId: "101601", vagasTotais: 20, vagasReservadas: 0 }],
      opcoes: Array.from({ length: 23 }, (_, i) => ({
        inscricaoId: `m${i}`,
        unidadeId: "101601",
        estado: "MATRICULADA" as const,
        prazoVigente: false,
      })),
      inscricoes: [],
    });
    const status = statusDoProcesso({ tipo: "UNIDADE", id: "101601" }, fatos, AGORA);
    expect(status.vagasOciosas).toBe(0);
    expect(status.sobrealocacao).toBe(3);
  });

  it("desistência de família com opções em N unidades conta 1 na CRE e 1 em cada unidade (naoSomavel)", () => {
    const fatos = fatosBase({
      opcoes: [
        { inscricaoId: "d1", unidadeId: "101601", estado: "ENCERRADA_SEM_VAGA", prazoVigente: false },
        { inscricaoId: "d1", unidadeId: "101602", estado: "ENCERRADA_SEM_VAGA", prazoVigente: false },
      ],
      inscricoes: [{ inscricaoId: "d1", estado: "DESISTENCIA" }],
    });
    const unidadeA = statusDoProcesso({ tipo: "UNIDADE", id: "101601" }, fatos, AGORA);
    const unidadeB = statusDoProcesso({ tipo: "UNIDADE", id: "101602" }, fatos, AGORA);
    const cre1 = statusDoProcesso({ tipo: "CRE", id: "1" }, fatos, AGORA);
    expect(unidadeA.desistencias).toBe(1);
    expect(unidadeB.desistencias).toBe(1);
    expect(cre1.desistencias).toBe(1); // contagem DISTINTA, não 2
    expect(cre1.naoSomavel).toContain("desistencias");
  });

  it("recusa em uma unidade não vaza como recusa nas outras opções da mesma inscrição", () => {
    const fatos = fatosBase({
      opcoes: [
        { inscricaoId: "r1", unidadeId: "101601", estado: "RECUSADA_PELO_RESPONSAVEL", prazoVigente: false },
        { inscricaoId: "r1", unidadeId: "101602", estado: "CLASSIFICADA", prazoVigente: false },
      ],
      inscricoes: [{ inscricaoId: "r1", estado: "ATIVA" }],
    });
    expect(statusDoProcesso({ tipo: "UNIDADE", id: "101601" }, fatos, AGORA).recusas).toBe(1);
    expect(statusDoProcesso({ tipo: "UNIDADE", id: "101602" }, fatos, AGORA).recusas).toBe(0);
  });

  it("agregações métricas somáveis: unidade → CRE → município sem dupla contagem", () => {
    const fatos = fatosBase();
    const municipio = statusDoProcesso({ tipo: "MUNICIPIO", id: "" }, fatos, AGORA);
    const porCre = [1, 2].map((cre) =>
      statusDoProcesso({ tipo: "CRE", id: String(cre) }, fatos, AGORA),
    );
    for (const metrica of ["vagasTotais", "matriculados", "recusas"] as const) {
      const somaCres = porCre.reduce((soma, s) => soma + s[metrica], 0);
      expect(somaCres).toBe(municipio[metrica]);
    }
  });

  it("unidade sem microárea entra na agregação por CRE (não desaparece)", () => {
    const fatos = fatosBase({
      ofertas: [{ unidadeId: "999999", vagasTotais: 5, vagasReservadas: 0 }],
      opcoes: [],
      inscricoes: [],
    });
    const cre2 = statusDoProcesso({ tipo: "CRE", id: "2" }, fatos, AGORA);
    expect(cre2.vagasTotais).toBe(5);
    // ... mas não aparece em nenhuma microárea
    const micro = statusDoProcesso({ tipo: "MICROAREA", id: "2.15" }, fatos, AGORA);
    expect(micro.vagasTotais).toBe(0);
  });

  it("interpretacaoValidada é false por padrão — carimbo do 🟡 D-5", () => {
    const status = statusDoProcesso({ tipo: "MUNICIPIO", id: "" }, fatosBase(), AGORA);
    expect(status.interpretacaoValidada).toBe(false);
  });

  it("property (fast-check): a invariante das vagas vale para qualquer combinação de fatos", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 200 }), // vagasTotais
        fc.integer({ min: 0, max: 50 }), // vagasReservadas
        fc.integer({ min: 0, max: 250 }), // matriculados
        fc.integer({ min: 0, max: 100 }), // aguardando com prazo vigente
        (vagasTotais, vagasReservadas, nMatriculados, nAguardando) => {
          const fatos: FatosDoCiclo = {
            ciclo: "2026",
            unidades: [{ unidadeId: "u1", cre: 1, microarea: "1.1" }],
            ofertas: [{ unidadeId: "u1", vagasTotais, vagasReservadas }],
            opcoes: [
              ...Array.from({ length: nMatriculados }, (_, i) => ({
                inscricaoId: `m${i}`,
                unidadeId: "u1",
                estado: "MATRICULADA" as const,
                prazoVigente: false,
              })),
              ...Array.from({ length: nAguardando }, (_, i) => ({
                inscricaoId: `a${i}`,
                unidadeId: "u1",
                estado: "ALOCADA_AGUARDANDO_RESPONSAVEL" as const,
                prazoVigente: true,
              })),
            ],
            inscricoes: [],
          };
          const s = statusDoProcesso({ tipo: "UNIDADE", id: "u1" }, fatos, AGORA);
          // Invariante de D-04: matriculados + aguardando + ociosas − sobrealocação
          // === totais − reservadas, e nenhum número é negativo.
          expect(
            s.matriculados + s.alocadosAguardandoResponsavel + s.vagasOciosas - s.sobrealocacao,
          ).toBe(s.vagasTotais - s.vagasReservadas);
          expect(s.vagasOciosas).toBeGreaterThanOrEqual(0);
          expect(s.sobrealocacao).toBeGreaterThanOrEqual(0);
        },
      ),
    );
  });
});
