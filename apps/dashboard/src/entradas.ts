// C-11 — Entradas do dashboard macro da SME.
//
// Escopo: visão de MUNICÍPIO e TERRITÓRIO, para planejamento. O operacional
// ("quem eu ligo hoje") é dos painéis de D-12/D-13 — trilha D.
//
// A regra que não pode escorregar: as métricas de vaga vêm PRONTAS no
// `StatusDoProcesso` de packages/core-metricas (D-04). Este app agrega e
// exibe — não define nem recalcula nenhuma. Enquanto D-04 não existe, os
// testes constroem linhas válidas pelo contrato; quando existir, é trocar a
// fonte, e nada aqui muda.

import { readFile } from "node:fs/promises";
import { StatusDoProcesso } from "@creche/contracts";

export type LinhaStatus = StatusDoProcesso;

export { StatusDoProcesso };

/** Cadastro territorial mínimo por unidade (fixtures de S0-04 / geo de B). */
export interface UnidadeTerritorio {
  readonly unidadeId: string;
  readonly cre: number;
  /** 51 unidades reais não têm microárea — agregam por CRE, marcadas. */
  readonly microarea: string | null;
  readonly bairro: string | null;
  /** 20 unidades reais não têm geo — entram nos totais, não no mapa. */
  readonly temGeo: boolean;
}

export interface ItemFilaResumo {
  readonly unidadeId: string;
  readonly grupamento: string;
  readonly horario: string;
}

export interface NascidosVivosBairro {
  readonly bairro: string;
  readonly ano: number;
  readonly nascidos: number;
}

export interface PoligonoMicroarea {
  readonly codTerrit: string;
  readonly cre: number;
}

/** Justificativa já resolvida para o território da unidade escolhida (A-08). */
export interface JustificativaTerritorial {
  readonly inscricaoId: string;
  readonly microarea: string | null;
  readonly cre: number;
  readonly motivo: string;
}

/** Desistência é do processo: contagem DISTINTA por inscrição (naoSomavel, D-04). */
export interface DesistenciaRegistrada {
  readonly inscricaoId: string;
  readonly unidadeId: string;
}

export interface EfetividadeWhatsappEntrada {
  readonly enviadas: number;
  readonly entregues: number;
  readonly lidas: number;
  readonly matriculasAposMensagem: number;
}

export interface RemanejamentoPeriodo {
  readonly periodo: string; // YYYY-MM
  readonly remanejados: number;
  readonly vagasOciosasAntes: number;
  readonly vagasOciosasDepois: number;
}

export async function lerJson<T>(caminho: string): Promise<T> {
  return JSON.parse(await readFile(caminho, "utf-8")) as T;
}
