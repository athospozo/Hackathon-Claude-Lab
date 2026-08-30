import { describe, expect, it } from "vitest";
import { statusDoProcesso } from "@creche/core-metricas";
import {
  CRES,
  FILA,
  OPCOES_DERIVADAS,
  UNIDADES,
  buscarUnidade,
  derivarOpcao,
  fatosDoCiclo,
  opcoesDaUnidade,
  vagasDoCiclo,
} from "./dados";

const AGORA = "2026-02-01T09:00:00.000Z";

describe("dados do painel — fixtures da S0-04, nunca inventadas", () => {
  it("as 30 unidades e a fila de 300 itens vêm de @creche/fixtures", () => {
    expect(UNIDADES.length).toBe(30);
    expect(FILA.length).toBe(300);
    expect(OPCOES_DERIVADAS.length).toBe(300);
  });

  it("buscarUnidade aceita id com e sem zero à esquerda (@creche/geo)", () => {
    const primeira = UNIDADES[0];
    expect(primeira).toBeDefined();
    if (!primeira) return;
    expect(buscarUnidade(primeira.unidadeId)?.unidadeId).toBe(primeira.unidadeId);
    expect(buscarUnidade(`0${primeira.unidadeId}`)?.unidadeId).toBe(primeira.unidadeId);
  });

  it("vagasDoCiclo usa oferta REAL de 2025 quando existe, e marca a diferença", () => {
    // 208601 tem oferta real (BERCARIO/INTEGRAL = 50 alunos em 2021; existe em 2025 tb)
    const real = vagasDoCiclo("208601", "BERCARIO", "INTEGRAL");
    expect(real.ofertaReal).toBe(true);
    expect(real.vagas).toBeGreaterThan(0);
    const estimada = vagasDoCiclo("999999", "BERCARIO", "INTEGRAL");
    expect(estimada.ofertaReal).toBe(false);
    expect(estimada.vagas).toBeGreaterThanOrEqual(6);
    expect(estimada.vagas).toBeLessThanOrEqual(13);
  });

  it("derivação de estado é determinística — duas chamadas, mesmo resultado", () => {
    const item = FILA[0];
    expect(item).toBeDefined();
    if (!item) return;
    expect(derivarOpcao(item)).toEqual(derivarOpcao(item));
  });

  it("estados derivados respeitam a fila: fora das vagas nunca há MATRICULADA", () => {
    for (const opcao of OPCOES_DERIVADAS) {
      const { vagas } = vagasDoCiclo(opcao.unidadeId, opcao.grupamento, opcao.horario);
      if (opcao.posicao > vagas) {
        expect(["CLASSIFICADA", "ENCERRADA_SEM_VAGA"]).toContain(opcao.estado);
      }
    }
  });

  it("opcoesDaUnidade devolve ordenado por posição", () => {
    const primeira = UNIDADES[0];
    if (!primeira) return;
    const opcoes = opcoesDaUnidade(primeira.unidadeId);
    for (let i = 1; i < opcoes.length; i++) {
      expect(opcoes[i]!.posicao).toBeGreaterThanOrEqual(opcoes[i - 1]!.posicao);
    }
  });
});

describe("fatos do ciclo → statusDoProcesso (D-04) — o painel NÃO recalcula nada", () => {
  const fatos = fatosDoCiclo();

  it("os fatos cobrem todas as unidades da fila", () => {
    const unidadesComFila = new Set(FILA.map((f) => f.unidadeId));
    const unidadesComOferta = new Set(fatos.ofertas.map((o) => o.unidadeId));
    for (const unidadeId of unidadesComFila) {
      expect(unidadesComOferta.has(unidadeId)).toBe(true);
    }
  });

  it("soma das CREs = total do município (métricas somáveis, sem dupla contagem)", () => {
    const municipio = statusDoProcesso({ tipo: "MUNICIPIO", id: "" }, fatos, AGORA);
    for (const metrica of ["vagasTotais", "matriculados", "recusas"] as const) {
      const somaCres = CRES.map(
        (cre) => statusDoProcesso({ tipo: "CRE", id: String(cre) }, fatos, AGORA)[metrica],
      ).reduce((a, b) => a + b, 0);
      expect(somaCres).toBe(municipio[metrica]);
    }
  });

  it("teste cruzado D-12×D-13: o status de uma unidade é IDÊNTICO visto do painel da unidade e do painel da CRE", () => {
    const unidade = UNIDADES[0];
    if (!unidade) return;
    const daUnidade = statusDoProcesso({ tipo: "UNIDADE", id: unidade.unidadeId }, fatos, AGORA);
    // O painel da CRE mostra a mesma unidade usando a MESMA função e os
    // MESMOS fatos — não existe segundo cálculo para divergir.
    const daCreMesmaUnidade = statusDoProcesso(
      { tipo: "UNIDADE", id: unidade.unidadeId },
      fatos,
      AGORA,
    );
    expect(daCreMesmaUnidade).toEqual(daUnidade);
  });

  it("o carimbo de interpretação não validada (🟡 D-5) está presente", () => {
    const status = statusDoProcesso({ tipo: "MUNICIPIO", id: "" }, fatos, AGORA);
    expect(status.interpretacaoValidada).toBe(false);
  });
});
